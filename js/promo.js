/**
 * 선결제 홍보물 만들기 (deposit.html 의 홍보물 칸): 입력을 읽어 그림을 만들고, 미리 보여 주고, 저장한다.
 * 그림은 promo-picture.js 가 그린다. 미리보기와 저장 파일은 같은 그림이고, 모두 이 브라우저 안에서 만든다.
 */
const DRAW_DELAY_MS = 600; // 입력이 멈춘 뒤 그린다. 느린 포스기는 그림 한 장에 2~3초 걸린다
const SAVE_AGAIN_MS = 1000; // 저장한 뒤 이만큼 지나야 또 저장한다. 두 번 눌러 두 개 받지 않게
const DRAW_FAILED = '홍보물을 만들지 못함. 인터넷 연결 확인';

/** 카톡 안 브라우저. 안드로이드에서는 브라우저가 만든 파일을 내려받지 못한다 (https://devtalk.kakao.com/t/topic/146696) */
const IN_KAKAO = /KAKAOTALK/i.test(navigator.userAgent);

/** 아이폰은 내려받은 파일이 '파일' 앱에 들어가 찾기 어렵다. 공유 창을 띄워 사진 앱에 저장하거나 바로 인쇄하게 한다 */
const IS_IPHONE = /iPhone|iPad|iPod/i.test(navigator.userAgent);

/**
 * 매장명은 '점' 으로 끝나게 맞춘다. '강북번동', '강북번동점', '컴포즈커피 강북번동점' 이 모두 '강북번동점' 이 된다
 */
function storeName(text) {
    const name = text.normalize('NFC').replace(/\s+/g, ' ').trim()
        .replace(/^컴포즈 ?(커피)? ?/, '')
        .replace(/ ?점$/, '');
    return name && name + '점';
}

/** 입력칸 → 그림에 넣을 값. 빈 숫자칸은 0 */
function readPromo(form) {
    const {store, minAmount, cashRate, cardRate} = form.elements;
    return {
        store: storeName(store.value),
        minAmount: Number(minAmount.value),
        cashRate: Number(cashRate.value),
        cardRate: Number(cardRate.value),
    };
}

/**
 * 고칠 칸마다 안내를 달아 둔다. 저장을 누르면 브라우저가 그 칸에 띄워 준다.
 * 숫자가 아닌 글자를 대신 지워 주지는 않는다. 7.5 가 75 가 된다
 */
function markProblems(form) {
    const promo = readPromo(form);
    const {store, minAmount, cashRate, cardRate} = form.elements;
    const notNumber = field => /\D/.test(field.value.trim()) ? '숫자만 입력. 소수점 불가' : '';
    store.setCustomValidity(promo.store ? '' : '매장명 입력 필요');
    minAmount.setCustomValidity(notNumber(minAmount) || (promo.minAmount ? '' : '기준 금액 입력 필요'));
    cashRate.setCustomValidity(notNumber(cashRate) || (promo.cashRate || promo.cardRate ? '' : '현금이나 카드 적립률 입력 필요'));
    cardRate.setCustomValidity(notNumber(cardRate));
}

/** 입력값을 담은 이 칸의 주소. # 뒤라서 서버와 방문 통계로 나가지 않는다 */
function promoAddress(form) {
    return location.href.split('#')[0] + '#promo?' + new URLSearchParams(new FormData(form));
}

/** promoAddress() 주소로 들어왔으면 입력칸을 채우고 true */
function fillFromAddress(form) {
    const [place, query] = location.hash.split('?');
    if (place !== '#promo' || !query) {
        return false;
    }
    const values = new URLSearchParams(query);
    [...form.elements].filter(field => values.has(field.name)).forEach(field => {
        field.value = values.get(field.name).slice(0, field.maxLength); // maxlength 는 직접 칠 때만 막아 준다
    });
    return true;
}

async function savePromo(file) {
    if (IS_IPHONE && navigator.canShare && navigator.canShare({files: [file]})) {
        try {
            await navigator.share({files: [file]});
            return;
        } catch (e) {
            if (e.name === 'AbortError') {
                return; // 공유 창을 그냥 닫음
            }
        }
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60 * 1000); // 내려받는 동안은 남겨 둔다
}

/**
 * 미리보기. 입력이 멈추면 새로 그린다. 저장할 때 쓰도록, 지금 입력값의 PNG 를 주는 함수를 돌려준다
 */
function bindPreview(form) {
    const preview = form.querySelector('[data-zoom]');
    const picture = preview.querySelector('img');
    const note = form.querySelector('[data-promo-note]'); // 미리보기를 못 바꾼 까닭. 화면 아래 뜨는 알림은 휴대폰 자판에 가린다
    let drawing = {values: '', png: null}; // 마지막으로 그리기 시작한 값과 그림(Promise). 같은 값은 다시 그리지 않는다
    let shown = null;
    let timer;

    function show(png, {store}) {
        if (png === shown) {
            return;
        }
        shown = png;
        const before = picture.src;
        preview.href = URL.createObjectURL(png);
        [...document.images].filter(image => image.src === before).forEach(image => { // 크게 보는 창에 떠 있으면 거기도 바꾼다
            image.src = preview.href;
            image.alt = `선결제 안내 홍보물 미리보기. ${store}`;
        });
        URL.revokeObjectURL(before);
    }

    /** 지금 입력값으로 그려 미리보기를 바꾸고 PNG 를 돌려준다. 고칠 칸이 있거나 못 그렸으면 칸 밑에 적고 null */
    async function draw() {
        clearTimeout(timer);
        const {minAmount, cashRate, cardRate} = form.elements;
        const wrong = [minAmount, cashRate, cardRate].find(field => !field.validity.valid);
        note.textContent = wrong ? wrong.validationMessage : '';
        if (wrong) {
            return null;
        }
        const promo = readPromo(form);
        promo.store = promo.store || 'ㅇㅇㅇ점'; // 매장명을 넣기 전에도 다른 값은 미리 볼 수 있다
        const values = JSON.stringify(promo);
        if (drawing.values !== values) {
            drawing = {values, png: makePromoPicture(promo)};
        }
        const mine = drawing;
        preview.setAttribute('aria-busy', 'true');
        const png = await mine.png.catch(() => null);
        if (mine !== drawing) {
            return png; // 그리는 사이 값이 바뀌었다. 미리보기는 나중 그림이 바꾼다
        }
        preview.removeAttribute('aria-busy');
        if (png) {
            show(png, promo);
        } else {
            drawing = {values: '', png: null};
            note.textContent = DRAW_FAILED;
        }
        return png;
    }

    form.addEventListener('input', () => {
        markProblems(form);
        clearTimeout(timer);
        timer = setTimeout(draw, DRAW_DELAY_MS);
    });
    form.addEventListener('keydown', e => {
        if (e.key === 'Enter' && e.target.matches('input')) {
            e.target.blur(); // 자판을 내려 미리보기가 보이게
        }
    });
    return draw;
}

function bindSave(form, draw) {
    const save = form.querySelector('[data-promo-save]');
    save.addEventListener('click', async () => {
        if (!form.reportValidity()) {
            return;
        }
        const {store} = readPromo(form);
        save.disabled = true;
        const png = await draw();
        if (png) {
            savePromo(new File([png], `선결제_홍보물_${store}.png`, {type: png.type}));
        } else {
            showToast(DRAW_FAILED); // 저장 버튼에서는 칸 밑 안내가 멀다
        }
        setTimeout(() => {
            save.disabled = false;
        }, SAVE_AGAIN_MS);
    });
}

/**
 * 카톡 안에서는 저장 대신, 입력한 그대로 다른 브라우저에서 연다
 */
function bindKakao(form) {
    form.querySelector('[data-promo-here]').hidden = IN_KAKAO;
    form.querySelector('[data-promo-kakao]').hidden = !IN_KAKAO;
    form.querySelector('[data-promo-open]').addEventListener('click', () => {
        // 링크로 두지 않는다. 방문 통계(gtag)가 누른 링크의 주소를 기록해 입력값이 밖으로 나간다
        location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(promoAddress(form));
    });
    form.querySelector('[data-promo-copy]').addEventListener('click', async () => {
        showToast(await copyText(promoAddress(form)) ? '주소 복사됨. 크롬·사파리 주소창에 붙여넣기' : '복사 실패. 카톡 메뉴에서 다른 브라우저로 열기');
    });
}

function bindPromo(form) {
    const draw = bindPreview(form);
    bindSave(form, draw);
    bindKakao(form);

    const openLinked = () => {
        const filled = fillFromAddress(form);
        markProblems(form);
        if (filled) {
            location.replace('#promo'); // 바로 가기 링크처럼 이 칸으로 옮긴다. 글꼴이 늦게 와서 화면이 밀려도 브라우저가 자리를 지킨다
            draw();
        }
    };
    window.addEventListener('hashchange', openLinked); // 이미 열린 페이지에 주소를 붙여 넣으면 다시 열리지 않고 # 뒤만 바뀐다
    openLinked();
}

bindPromo(document.querySelector('.promo'));
