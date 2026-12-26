/**
 * 점주 도구함 공통 스크립트
 *
 * 다운로드 전표: 설치 파일 주소는 항상 최신을 가리키는 고정 주소(<prefix>latest/...)라 그대로 두고,
 * 버전·날짜·크기와 바뀐 점만 GitHub 릴리스 목록에서 읽어 채운다. 읽지 못하면 기본 문구가 남는다.
 *   릴리스 저장소: https://github.com/coffee-manager/deploy (각 프로그램 저장소의 Release 워크플로가 올림)
 */
const RELEASE_API = 'https://api.github.com/repos/coffee-manager/deploy/releases?per_page=100';
const CACHE_KEY = 'releases-v2';
const CACHE_MS = 10 * 60 * 1000;

/** 휴대폰. 설치 파일(.exe)은 못 쓰고, 결제 앱 주소(supertoss:// 등)는 열 수 있다 */
const IS_PHONE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
document.documentElement.classList.toggle('is-phone', IS_PHONE);

/** 이 사이트 첫 화면 주소 (포스기·키오스크 주소창에 직접 칠 주소) */
const SITE_URL = new URL('.', location.href).href.replace(/\/$/, '');

/**
 * 글만 든 요소
 */
function textElement(tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
}

/**
 * 릴리스 목록. 같은 탭에서는 10분 동안 다시 묻지 않는다. (GitHub API 는 IP 당 시간 60회 제한)
 */
async function loadReleases() {
    try {
        const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
        if (cached && Date.now() - cached.at < CACHE_MS) {
            return cached.list;
        }
    } catch (e) {
        // 저장소를 못 쓰는 브라우저는 매번 받는다
    }
    const res = await fetch(RELEASE_API, {headers: {Accept: 'application/vnd.github+json'}});
    if (!res.ok) {
        throw new Error('릴리스 목록 ' + res.status);
    }
    const list = (await res.json()).map(r => ({
        tag: r.tag_name,
        draft: r.draft,
        publishedAt: r.published_at,
        notes: (r.body || '').trim(),
        assets: (r.assets || []).map(a => ({name: a.name, size: a.size})),
    }));
    try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({at: Date.now(), list}));
    } catch (e) {
        // ignore
    }
    return list;
}

/**
 * prefix(apporder- 등) 로 시작하는 버전별 릴리스. 최근 것부터
 */
function versionsOf(list, prefix) {
    return list
        .filter(r => !r.draft && r.publishedAt && r.tag.startsWith(prefix + 'v'))
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
        .map(r => ({...r, version: r.tag.slice(prefix.length)}));
}

function formatDate(iso) {
    const d = new Date(iso);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

function formatMb(bytes) {
    return Math.round(bytes / 1024 / 1024) + 'MB';
}

/**
 * data-release 전표: 최신 버전, 올린 날, 파일 크기
 */
function fillSlip(slip, latest) {
    const setup = latest.assets.find(a => /-setup-.*\.exe$/.test(a.name));
    const set = (key, text) => slip.querySelectorAll(`[data-r="${key}"]`).forEach(el => el.textContent = text);
    set('version', latest.version);
    set('date', formatDate(latest.publishedAt));
    if (setup) set('size', formatMb(setup.size));
}

/**
 * data-changes 칸: 최근 릴리스 글 세 개를 적힌 그대로. 같은 글로 다시 올린 버전은 한 번만 싣는다.
 * 글이 있을 때만 칸과 그리로 가는 링크를 보인다.
 */
function fillChanges(section, versions) {
    const seen = new Set();
    const recent = versions.filter(v => v.notes && !seen.has(v.notes) && seen.add(v.notes)).slice(0, 3);
    if (!recent.length) {
        return;
    }
    section.querySelector('.changes').replaceChildren(...recent.map(v => {
        const item = document.createElement('li');
        item.append(textElement('b', v.version), textElement('time', formatDate(v.publishedAt)), textElement('p', v.notes));
        return item;
    }));
    section.hidden = false;
    document.querySelectorAll('a[href="#changes"]').forEach(a => a.hidden = false);
    if (location.hash === '#' + section.id) location.replace(location.hash); // 이 칸 주소로 들어왔는데 이제야 나타났다. 글꼴이 늦게 와도 브라우저가 자리를 지킨다
}

async function fillReleases() {
    const slips = document.querySelectorAll('[data-release]');
    if (!slips.length) {
        return;
    }
    let list;
    try {
        list = await loadReleases();
    } catch (e) {
        return;
    }
    slips.forEach(slip => {
        const [latest] = versionsOf(list, slip.dataset.release);
        if (latest) fillSlip(slip, latest);
    });
    document.querySelectorAll('[data-changes]').forEach(section => {
        fillChanges(section, versionsOf(list, section.dataset.changes));
    });
}

/**
 * 토스트 메시지
 */
function showToast(message) {
    let toast = document.querySelector('.toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.className = 'toast';
        toast.setAttribute('role', 'status');
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 3000);
}

/**
 * 클립보드에 넣고, 됐는지 알려 준다
 */
async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (e) {
        // 카톡 안 브라우저처럼 클립보드를 막아 둔 곳은 예전 방식으로 한 번 더 해 본다
    }
    const box = document.createElement('textarea');
    box.value = text;
    box.readOnly = true;
    box.style.cssText = 'position: fixed; top: 0; opacity: 0';
    document.body.appendChild(box);
    box.select();
    const copied = document.execCommand('copy');
    box.remove();
    return copied;
}

/**
 * data-site-url: 포스기에서 칠 주소. / 에서만 줄이 바뀌게 토막 내고, data-copy-site 버튼에도 같은 주소를 넣는다
 */
function showSiteUrl() {
    const parts = SITE_URL.replace(/^https?:\/\//, '').match(/[^/]+\/?/g);
    document.querySelectorAll('[data-site-url]').forEach(place => place.replaceChildren(...parts.map(part => textElement('span', part))));
    document.querySelectorAll('[data-copy-site]').forEach(btn => btn.dataset.copy = SITE_URL);
}

/**
 * data-copy 버튼: 값을 클립보드로
 */
function bindCopy() {
    document.querySelectorAll('[data-copy]').forEach(btn => {
        btn.addEventListener('click', async () => {
            showToast(await copyText(btn.dataset.copy) ? btn.dataset.copyDone || '복사됨' : btn.dataset.copyFail || '복사 실패. 직접 입력 필요');
        });
    });
}

/**
 * data-share 버튼: 휴대폰의 공유 창으로 이 페이지를 보낸다. 공유 창이 없는 브라우저(카톡 안)는 주소를 복사한다
 */
function bindShare() {
    const url = location.href.split('#')[0];
    document.querySelectorAll('[data-share]').forEach(btn => {
        btn.addEventListener('click', async () => {
            try {
                await navigator.share({title: document.title, url});
            } catch (e) {
                if (e.name === 'AbortError') {
                    return; // 공유 창을 그냥 닫음
                }
                showToast(await copyText(url) ? '주소 복사됨. 대화방에 붙여넣기' : '복사 실패. 주소창에서 직접 복사');
            }
        });
    });
}

/**
 * data-mobile-only 링크: 휴대폰 앱에서만 열린다. PC 에서는 대신 안내하고 값을 복사해 둔다.
 * 후원 페이지에서만 쓰므로 알림도 친절한 말투로 쓴다
 */
function bindMobileOnly() {
    if (IS_PHONE) {
        return;
    }
    document.querySelectorAll('[data-mobile-only]').forEach(a => {
        a.addEventListener('click', async e => {
            e.preventDefault();
            const copied = await copyText(a.dataset.mobileCopy);
            showToast(`${a.dataset.mobileOnly} ${copied ? '계좌번호를 복사해 두었어요.' : '계좌번호를 직접 적어 주세요.'}`);
        });
    });
}

/**
 * data-zoom 링크: 사진을 크게 띄운다. 창을 못 띄우는 옛 브라우저는 링크대로 사진 파일이 열린다.
 * 휴대폰의 뒤로 가기로도 닫히게 방문 기록을 한 칸 넣는다. (안 넣으면 카톡 안에서는 페이지가 통째로 닫힌다)
 */
function bindZoom() {
    const links = document.querySelectorAll('a[data-zoom]');
    if (!links.length || !window.HTMLDialogElement) {
        return;
    }
    const dialog = document.createElement('dialog');
    dialog.className = 'zoom';
    const picture = document.createElement('img');
    const close = textElement('button', '닫기');
    close.type = 'button';
    close.className = 'btn';
    dialog.append(picture, close);
    document.body.appendChild(dialog);

    links.forEach(link => link.addEventListener('click', e => {
        e.preventDefault();
        const shown = link.querySelector('img');
        picture.src = shown.currentSrc || link.href;
        picture.alt = shown.alt;
        history.pushState({zoom: true}, '');
        dialog.showModal();
        dialog.scrollTo(0, 0);
    }));
    picture.addEventListener('load', () => {
        // 화면 사진은 두 배로 찍어 두었다. 그림(svg)은 적힌 크기 그대로다
        const width = picture.src.endsWith('.svg') ? picture.naturalWidth : picture.naturalWidth / 2;
        dialog.style.setProperty('--zoom-width', width + 'px');
    });
    dialog.addEventListener('click', e => {
        if (e.target !== picture) dialog.close();
    });
    dialog.addEventListener('close', () => {
        if (history.state && history.state.zoom) history.back();
    });
    window.addEventListener('popstate', () => {
        if (dialog.open) dialog.close();
    });
}

/**
 * 질문마다 주소(#id)가 있다. 그 주소로 들어오면 질문을 펴고, 질문을 펴면 주소창에 남겨 복사해 보낼 수 있게 한다
 */
function bindQuestions() {
    const openLinked = () => {
        const question = document.getElementById(location.hash.slice(1));
        if (question && question.matches('.faq details')) {
            question.open = true;
            question.scrollIntoView();
        }
    };
    document.querySelectorAll('.faq details[id]').forEach(question => {
        question.addEventListener('toggle', () => {
            if (question.open) history.replaceState(history.state, '', '#' + question.id);
        });
    });
    window.addEventListener('hashchange', openLinked);
    openLinked();
}

fillReleases();
showSiteUrl();
bindCopy();
bindShare();
bindMobileOnly();
bindZoom();
bindQuestions();
