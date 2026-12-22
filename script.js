// sama järjekord mis Colabis: mudeli vastus 0 = 零, 1 = 一 ...
const MARGID = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "百", "千", "万", "亿"];
const ARVUD = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 100, 1000, 10000, 100000000];
const PINYIN = ["líng", "yī", "èr", "sān", "sì", "wǔ", "liù", "qī", "bā", "jiǔ", "shí", "bǎi", "qiān", "wàn", "yì"];

// lehe osad
const tahvel = document.getElementById("board");
const ctx = tahvel.getContext("2d");
const arvaNupp = document.getElementById("guess");
const tulemus = document.getElementById("tulemus");
const ulesanne = document.getElementById("task");
const naide = document.getElementById("example");
const punktidTekst = document.getElementById("punktid");
const opiNupp = document.getElementById("learn");
const mangiNupp = document.getElementById("play");

let mudel = null;
let jooned = [];          // iga joon on punktide nimekiri
let joonistab = false;
let reziim = "opi";       // "opi" või "mangi"
let oige = -1;            // küsitud märgi järjekorranumber
let punktid = 0;
let kordi = 0;            // mitu märki on juba vastatud
let kirjutaja = null;     // Hanzi Writer
let ooteaeg = null;

// 1. joonistamine
function joonistaJooned(kuhu, joonteList, paksus) {
  kuhu.strokeStyle = "white";
  kuhu.lineWidth = paksus;
  kuhu.lineCap = "round";
  kuhu.lineJoin = "round";
  for (const joon of joonteList) {
    kuhu.beginPath();
    kuhu.moveTo(joon[0].x, joon[0].y);
    for (const p of joon) kuhu.lineTo(p.x, p.y);
    kuhu.stroke();
  }
}

function uuendaTahvel() {
  ctx.clearRect(0, 0, tahvel.width, tahvel.height);
  joonistaJooned(ctx, jooned, 12);
}

// hiir alla: algab uus joon
tahvel.addEventListener("pointerdown", (e) => {
  joonistab = true;
  tahvel.setPointerCapture(e.pointerId);   // joon jätkub ka tahvli äärest väljas
  jooned.push([{ x: e.offsetX, y: e.offsetY }]);
  uuendaTahvel();
});

// hiir liigub: lisab joonele punkte
tahvel.addEventListener("pointermove", (e) => {
  if (!joonistab) return;
  jooned[jooned.length - 1].push({ x: e.offsetX, y: e.offsetY });
  uuendaTahvel();
});

tahvel.addEventListener("pointerup", () => (joonistab = false));
tahvel.addEventListener("pointercancel", () => (joonistab = false));

function puhasta() {
  jooned = [];
  uuendaTahvel();
}

document.getElementById("clear").addEventListener("click", puhasta);

// Joonistus mudelile sobivaks 
// teeb joonistusest 64×64 pildi, kus märk on keskel
function teePilt() {
  const koikPunktid = jooned.flat();
  const xid = koikPunktid.map((p) => p.x);
  const yid = koikPunktid.map((p) => p.y);
  const vasak = Math.min(...xid), parem = Math.max(...xid);
  const ulemine = Math.min(...yid), alumine = Math.max(...yid);

  // pikem külg saab 42 pikslit, nii jääb äärtesse ruumi
  const suurus = Math.max(parem - vasak, alumine - ulemine, 1);
  const suhe = 42 / suurus;
  const keskX = (vasak + parem) / 2;
  const keskY = (ulemine + alumine) / 2;

  const vaikesed = jooned.map((joon) =>
    joon.map((p) => ({
      x: (p.x - keskX) * suhe + 32,
      y: (p.y - keskY) * suhe + 32,
    }))
  );

  const pilt = document.createElement("canvas");
  pilt.width = 64;
  pilt.height = 64;
  const piltCtx = pilt.getContext("2d");
  piltCtx.fillStyle = "black";
  piltCtx.fillRect(0, 0, 64, 64);
  joonistaJooned(piltCtx, vaikesed, 2);   // õhuke joon nagu paberil
  return pilt;
}

function arva() {
  if (jooned.length === 0) {
    tulemus.textContent = "Joonista enne märk";
    return;
  }
  // tidy vabastab mälu, kui arvutus on tehtud
  const toenaosused = tf.tidy(() => {
    const sisend = tf.browser.fromPixels(teePilt(), 1)  // 1 = halltoonid
      .toFloat()
      .div(255)          // 0–255 → 0–1 nagu Colabis
      .expandDims(0);    // üks pilt korraga
    return mudel.predict(sisend).dataSync();
  });

  // kõige suurem tõenäosus võidab
  const parim = toenaosused.indexOf(Math.max(...toenaosused));
  const protsent = Math.round(toenaosused[parim] * 100);
  hinda(parim, protsent);
}

arvaNupp.addEventListener("click", arva);


// Mäng
// näitab märki ja kordab joonte järjekorda
function naitaEtte(mark) {
  naide.hidden = false;
  if (!kirjutaja) {
    kirjutaja = HanziWriter.create("example", mark, { width: 318, height: 318, padding: 20 });
  } else {
    kirjutaja.setCharacter(mark);
  }
  kirjutaja.loopCharacterAnimation();
}


function uusUlesanne() {
  clearTimeout(ooteaeg);   // kui vajutad ise Järgmine, siis märk kaks korda ei vahetu
  // valib juhusliku märgi, aga mitte sama mis enne
  let uus;
  do {
    uus = Math.floor(Math.random() * MARGID.length);
  } while (uus === oige);
  oige = uus;

  puhasta();
  arvaNupp.disabled = mudel === null;   // ilma mudelita ei saa kontrollida
  tulemus.textContent = "";

  if (reziim === "opi") {
    ulesanne.textContent = `${MARGID[oige]} – ${PINYIN[oige]} – ${ARVUD[oige]}`;
    naitaEtte(MARGID[oige]);
  } else {
    ulesanne.textContent = `Joonista number ${ARVUD[oige]}`;
    naide.hidden = true;
  }
}

function hinda(parim, protsent) {
  if (protsent < 60) {   // mudel pole kindel, see ei lähe arvesse
    tulemus.textContent = "Ei tundnud ära, proovi uuesti";
    return;
  }

  const onOige = parim === oige;

  if (reziim === "mangi") {
    kordi++;
    if (onOige) punktid++;
    punktidTekst.textContent = `Punktid: ${punktid} / ${kordi}`;
  }

  if (onOige) {
    tulemus.textContent = `Õige! ${MARGID[oige]} (${protsent}% kindel)`;
    arvaNupp.disabled = true;
    ooteaeg = setTimeout(uusUlesanne, 1500);   // 1,5 s pärast uus märk
  } else if (reziim === "mangi") {
    tulemus.textContent = `Mudel nägi ${MARGID[parim]} (${protsent}%), õige on ${MARGID[oige]}. Vajuta Järgmine`;
    arvaNupp.disabled = true;
    naitaEtte(MARGID[oige]);                   // näitab õiget märki
    } else {
    let vihje = "Puhasta ja proovi uuesti";
    if (jooned.length !== JOONI[oige]) {
      vihje = `Sul on jooni ${jooned.length}, peaks olema ${JOONI[oige]}`;
    }
    tulemus.textContent = `Mudel nägi ${MARGID[parim]} (${protsent}%). ${vihje}`;
  }
}

function vahetaReziim(uus) {
  reziim = uus;
  punktid = 0;
  kordi = 0;
  punktidTekst.textContent = uus === "mangi" ? "Punktid: 0 / 0" : "";
  opiNupp.classList.toggle("valitud", uus === "opi");
  mangiNupp.classList.toggle("valitud", uus === "mangi");
  uusUlesanne();
}

document.getElementById("next").addEventListener("click", uusUlesanne);
opiNupp.addEventListener("click", () => vahetaReziim("opi"));
mangiNupp.addEventListener("click", () => vahetaReziim("mangi"));

// Mudeli laadimine
async function laeMudel() {
  try {
    mudel = await tf.loadLayersModel("model/model.json");
    vahetaReziim("opi");
  } catch (viga) {
    console.error(viga);
    tulemus.textContent = "Mudelit ei saanud laadida. Kas Live Server töötab?";
  }
}

laeMudel();