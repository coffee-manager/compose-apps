/**
 * 선결제 홍보물 그림: 값을 받아 인쇄용 PNG 로 그린다. 입력칸과 저장은 promo.js 가 맡는다.
 *
 * 값 promo = {store: '강북번동점', minAmount: 5, cashRate: 10, cardRate: 7}   금액은 만원, 적립률은 %
 * 글자 크기와 자리는 원본 그림(img/deposit/promo-print.png, 1414×2000)에서 잰 값이고, 글꼴도 원본과 같다.
 */
const PROMO_WIDTH = 1414;
const PROMO_PRINT = {width: 2480, height: 3508}; // A4 를 300dpi 로 인쇄하는 크기
const PROMO_CUPS = {src: 'img/deposit/promo-cups.webp', y: 1180}; // 원본의 1180 줄부터 아래만 자른 컵 사진
const PROMO_FONT = 'PromoLatin, PromoKorean, sans-serif'; // 영문 글꼴에 없는 글자는 한글 글꼴에서 찾는다
const PROMO_FONT_FILES = {
    PromoLatin: 'https://cdn.jsdelivr.net/npm/@fontsource/black-han-sans@5.3.1/files/black-han-sans-latin-400-normal.woff2',
    PromoKorean: 'https://cdn.jsdelivr.net/npm/@fontsource/black-han-sans@5.3.1/files/black-han-sans-korean-400-normal.woff2',
};
const PROMO_WAIT_MS = 20 * 1000; // 이 안에 다 못 받은 파일은 못 받은 것으로 본다

/**
 * 그림에 들어가는 글자 줄. runs 는 [글, 크기] 묶음, y 는 밑선, tracking 은 글자 사이(글자 크기에 대한 비율).
 * 적립률이 0 인 결제 수단은 싣지 않는다.
 */
function promoLines({store, minAmount, cashRate, cardRate}) {
    const rates = [['현금', cashRate], ['카드', cardRate]].filter(([, rate]) => rate > 0);
    const headline = [
        [[String(minAmount), 190], ['만원 이상', 138], [' ', 210], ['선', 153.5], ['결제시', 138]],
        ...rates.map(([how, rate]) => [[`${how} ${rate}%`, 159]]),
        [['추가 적립', 159]],
    ];
    const headlineEnd = 262 + 149 * (headline.length - 1);
    return [
        ...headline.map((runs, i) => ({runs, x: 165, y: 262 + 149 * i, maxWidth: 1084, tracking: -.05})),
        {runs: [['**스탬프 적립 불가', 64]], x: 165, y: headlineEnd + 96, maxWidth: 1084, tracking: 0},
        {runs: [['**타매장 사용 불가', 64]], x: 165, y: headlineEnd + 166, maxWidth: 1084, tracking: 0},
        // 두 줄 사이 띠. 길어서 줄일 때도 띠 가운데(1069.5)에 남게 밑선을 가운데에서 잰다
        {runs: [[`only 컴포즈 ${store}에서만`, 64]], x: 718, y: 1069.5, baseline: 24.5, maxWidth: 876, tracking: -.05, centered: true},
    ];
}

/**
 * 한 줄. maxWidth 를 넘으면 줄 전체를 같은 비율로 줄인다.
 * 글자 사이는 한 자씩 놓아 맞춘다. 캔버스의 letterSpacing 은 옛 사파리에 없다.
 */
function drawPromoLine(ctx, {runs, x, y, baseline = 0, maxWidth, tracking, centered = false}) {
    const letters = [];
    let width = 0;
    runs.forEach(([text, size]) => {
        const font = `${size}px ${PROMO_FONT}`;
        ctx.font = font;
        for (const letter of text) {
            letters.push({letter, font, left: width});
            width += ctx.measureText(letter).width + size * tracking;
        }
    });
    const scale = Math.min(1, maxWidth / width);
    ctx.save();
    ctx.translate(centered ? x - width * scale / 2 : x, y);
    ctx.scale(scale, scale);
    letters.forEach(({letter, font, left}) => {
        ctx.font = font;
        ctx.fillText(letter, left, baseline);
    });
    ctx.restore();
}

function drawPromo(canvas, lines, cups) {
    canvas.width = PROMO_PRINT.width;
    canvas.height = PROMO_PRINT.height;
    const scale = canvas.width / PROMO_WIDTH;
    const height = canvas.height / scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffbf00';
    ctx.fillRect(0, 0, PROMO_WIDTH, height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cups, 0, PROMO_CUPS.y, PROMO_WIDTH, height - PROMO_CUPS.y);
    ctx.fillStyle = '#000';
    ctx.fillRect(244, 999, 948, 7.5);
    ctx.fillRect(244, 1129, 948, 7);
    lines.forEach(line => drawPromoLine(ctx, line));
}

/**
 * 파일 하나 (Blob). 답 없이 멈춘 연결은 끊는다. 끊어야 다음 번에 새로 받는다.
 */
async function fetchPromoFile(url) {
    const stop = new AbortController();
    setTimeout(() => stop.abort(), PROMO_WAIT_MS); // 다 받은 뒤라면 아무 일도 없다
    const res = await fetch(url, {signal: stop.signal});
    if (!res.ok) {
        throw new Error(`${res.status} ${url}`);
    }
    return res.blob();
}

/**
 * 글꼴은 파일을 직접 받아 넣는다. document.fonts.load() 에 맡기면 사파리는 못 받았을 때 아무 답도 주지 않는다.
 */
async function loadPromoFont([family, url]) {
    const file = await fetchPromoFile(url);
    const font = new FontFace(family, await file.arrayBuffer());
    document.fonts.add(await font.load());
}

async function loadPromoCups() {
    const cups = new Image();
    cups.src = URL.createObjectURL(await fetchPromoFile(PROMO_CUPS.src));
    await cups.decode();
    return cups;
}

let promoMaterials = null;

/**
 * 컵 사진을 돌려준다. 글꼴과 사진은 처음 그릴 때 한 번 받고, 하나라도 못 받으면 다음 번에 다시 받는다.
 */
async function loadPromoMaterials() {
    promoMaterials = promoMaterials || Promise.all([loadPromoCups(), ...Object.entries(PROMO_FONT_FILES).map(loadPromoFont)])
        .catch(e => {
            promoMaterials = null;
            throw e;
        });
    const [cups] = await promoMaterials;
    return cups;
}

const promoCanvas = document.createElement('canvas'); // 하나를 돌려쓴다. 인쇄 크기라 메모리를 35MB 쓴다

/**
 * 인쇄용 PNG (Blob)
 */
async function makePromoPicture(promo) {
    const cups = await loadPromoMaterials();
    drawPromo(promoCanvas, promoLines(promo), cups);
    return new Promise((resolve, reject) => {
        promoCanvas.toBlob(png => png ? resolve(png) : reject(new Error('PNG 변환 실패')), 'image/png');
    });
}
