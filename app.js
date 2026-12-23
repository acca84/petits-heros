'use strict';

/* =======================================================================
   La Patrouille des Petits Héros — jeux éducatifs (lire, écrire, compter)
   ======================================================================= */

/* Numéro affiché dans l'espace parent. À changer à chaque livraison. */
const GAME_VERSION = '1.8.0';

/* ------------------------- héros dessinés ------------------------- */
/* L'équipe des petits héros : des chiots inventés pour ce jeu. Chacun a son
   nom, son pelage, ses oreilles et son accessoire. Le parent peut remplacer
   un dessin par une image depuis l'addon Home Assistant. */
const HEROES = {
  lettres: { name: 'Plume', fur: '#fdf1de', ear: '#6b4a35', ears: 'longues', hat: 'beret', cap: '#3f9bff', scarf: '#2b7fd4' },
  syllabes: { name: 'Tambour', fur: '#d9a066', ear: '#a8713c', ears: 'droites', hat: 'casque', cap: '#38c98a', scarf: '#249e6b' },
  ecrire: { name: 'Gribouille', fur: '#ffffff', ear: '#4a4f5c', ears: 'longues', hat: 'crayon', cap: '#a06bff', scarf: '#7b45e0', patch: '#4a4f5c' },
  compter: { name: 'Pépin', fur: '#f3c98b', ear: '#c98f45', ears: 'rondes', hat: 'paille', cap: '#ffb703', scarf: '#cc8f00' },
  calcul: { name: 'Boulon', fur: '#b8c0cc', ear: '#6f7a89', ears: 'droites', hat: 'lunettes', cap: '#ff6b6b', scarf: '#d94b4b' },
  trier: { name: 'Mosaïque', fur: '#fdf1de', ear: '#d96a1f', ears: 'rondes', hat: 'noeud', cap: '#ff8a3d', scarf: '#d96a1f', patch: '#e9a56b' },
  questions: { name: 'Filou', fur: '#8a6248', ear: '#5e3f2c', ears: 'longues', hat: 'lunettes', cap: '#2bb3c0', scarf: '#178a95' },
  oeil: { name: 'Mirette', fur: '#ffffff', ear: '#e6b8cf', ears: 'droites', hat: 'noeud', cap: '#e056a0', scarf: '#b93c80' },
  couleurs: { name: 'Palette', fur: '#fdf1de', ear: '#3a3a44', ears: 'rondes', hat: 'beret', cap: '#4dd0e1', scarf: '#26a8ba', patch: '#3a3a44' },
  perles: { name: 'Bulle', fur: '#c9dcee', ear: '#7f9fbd', ears: 'longues', hat: 'fleur', cap: '#d9a400', scarf: '#a87c00' },
  suites: { name: 'Boussole', fur: '#d9a066', ear: '#6b4a35', ears: 'longues', hat: 'casque', cap: '#7e57c2', scarf: '#5e3a9e' }
};
/* les autres jeux prennent un héros au hasard, toujours le même */
const heroFor = (id) => HEROES[id] || Object.values(HEROES)[
  Array.from(String(id)).reduce((n, c) => n + c.charCodeAt(0), 0) % Object.keys(HEROES).length];

const HERO_EARS = {
  longues: (c) => `<ellipse cx="24" cy="62" rx="13" ry="28" fill="${c}" transform="rotate(16 24 62)"/><ellipse cx="96" cy="62" rx="13" ry="28" fill="${c}" transform="rotate(-16 96 62)"/>`,
  droites: (c) => `<path d="M24 48 L20 8 L52 28 Z" fill="${c}"/><path d="M96 48 L100 8 L68 28 Z" fill="${c}"/>`,
  rondes: (c) => `<circle cx="27" cy="32" r="16" fill="${c}"/><circle cx="93" cy="32" r="16" fill="${c}"/>`
};

const HERO_HATS = {
  beret: (c) => `<ellipse cx="54" cy="24" rx="34" ry="13" fill="${c}" transform="rotate(-8 54 24)"/><circle cx="50" cy="9" r="4" fill="${c}"/>`,
  casque: (c) => `<path d="M20 52 Q22 12 60 12 Q98 12 100 52" stroke="${c}" stroke-width="7" fill="none"/><rect x="12" y="48" width="14" height="24" rx="7" fill="${c}"/><rect x="94" y="48" width="14" height="24" rx="7" fill="${c}"/>`,
  crayon: (c) => `<g transform="rotate(24 92 34)"><rect x="86" y="10" width="11" height="38" rx="2" fill="${c}"/><path d="M86 48 L97 48 L91.5 58 Z" fill="#f7e4c9"/><rect x="86" y="8" width="11" height="6" rx="2" fill="#ff9eb5"/></g>`,
  paille: (c) => `<ellipse cx="60" cy="30" rx="46" ry="8" fill="${c}"/><path d="M36 29 Q38 8 60 8 Q82 8 84 29 Z" fill="${c}"/><rect x="36" y="22" width="48" height="6" fill="#ffffff" opacity=".7"/>`,
  lunettes: (c) => `<g fill="#e8f7ff" stroke="${c}" stroke-width="5"><circle cx="45" cy="30" r="11"/><circle cx="75" cy="30" r="11"/></g><path d="M56 30 H64 M34 30 L22 36 M86 30 L98 36" stroke="${c}" stroke-width="5"/>`,
  noeud: (c) => `<path d="M60 20 L38 8 L38 32 Z M60 20 L82 8 L82 32 Z" fill="${c}"/><circle cx="60" cy="20" r="6" fill="${c}" stroke="#ffffff" stroke-width="2"/>`,
  fleur: (c) => `<g fill="${c}"><circle cx="84" cy="18" r="7"/><circle cx="94" cy="25" r="7"/><circle cx="90" cy="36" r="7"/><circle cx="78" cy="36" r="7"/><circle cx="74" cy="25" r="7"/></g><circle cx="84" cy="28" r="6" fill="#ffffff"/>`
};

function heroSVG(id) {
  const h = heroFor(id);
  return `<svg class="hero-svg" viewBox="0 0 120 120" role="img" aria-label="${h.name}">
    ${h.ears === 'longues' ? '' : HERO_EARS[h.ears](h.ear)}
    <circle cx="60" cy="62" r="40" fill="${h.fur}" stroke="rgba(23,50,74,.18)" stroke-width="2"/>
    ${h.patch ? `<ellipse cx="76" cy="58" rx="15" ry="18" fill="${h.patch}" opacity=".85"/>` : ''}
    ${h.ears === 'longues' ? HERO_EARS.longues(h.ear) : ''}
    <ellipse cx="60" cy="80" rx="24" ry="16" fill="#ffffff" opacity=".75"/>
    <circle cx="45" cy="60" r="6.5" fill="#22313f"/><circle cx="75" cy="60" r="6.5" fill="#22313f"/>
    <circle cx="47" cy="58" r="2.4" fill="#ffffff"/><circle cx="77" cy="58" r="2.4" fill="#ffffff"/>
    <ellipse cx="60" cy="73" rx="7" ry="5" fill="#22313f"/>
    <path d="M50 82 Q55 88 60 82 Q65 88 70 82" stroke="#22313f" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${HERO_HATS[h.hat](h.cap)}
    <path d="M32 98 Q60 112 88 98" stroke="${h.scarf}" stroke-width="10" fill="none" stroke-linecap="round"/>
  </svg>`;
}

/* images choisies par le parent : { <jeu>: 'images/heros/<jeu>.png' } */
let HERO_IMAGES = {};

function heroEl(id, cls = 'mascot hero') {
  const box = el('div', { class: cls });
  if (HERO_IMAGES[id]) {
    box.append(el('img', {
      class: 'hero-img',
      alt: '',
      src: HERO_IMAGES[id],
      onerror: () => { box.innerHTML = heroSVG(id); }
    }));
  } else {
    box.innerHTML = heroSVG(id);
  }
  return box;
}


/* application Android (absente dans un navigateur) */
const NATIVE = window.PPN || null;

/* ----------------------------- outils ----------------------------- */

const $ = (sel, root = document) => root.querySelector(sel);

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) node.setAttribute(k, '');
    else node.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined) continue;
    node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

const rand = (n) => Math.floor(Math.random() * n);
const pick = (arr) => arr[rand(arr.length)];
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const sample = (arr, n) => shuffle(arr).slice(0, n);

/* ----------------------------- sons ----------------------------- */

let actx = null;
function audio() {
  if (!actx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (C) { try { actx = new C(); } catch (e) { actx = null; } }
  }
  if (actx && actx.state === 'suspended') actx.resume();
  return actx;
}

function beep(freq, dur = 0.12, type = 'sine', delay = 0, vol = 0.16) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

const sfx = {
  good() { beep(660, 0.1); beep(990, 0.16, 'sine', 0.1); focusRight(); },
  bad() { beep(210, 0.18, 'triangle', 0, 0.14); focusWrong(); },
  tap() { beep(520, 0.05, 'sine', 0, 0.08); },
  win() { [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.18, 'sine', i * 0.12)); }
};

let frVoice;
function voiceFR() {
  if (!('speechSynthesis' in window)) return null;
  if (frVoice) return frVoice;
  const list = speechSynthesis.getVoices() || [];
  const fr = list.filter((v) => /^fr/i.test(v.lang));
  frVoice = fr.find((v) => /fr[-_]FR/i.test(v.lang)) || fr[0] || null;
  return frVoice;
}
if ('speechSynthesis' in window) {
  speechSynthesis.onvoiceschanged = () => { frVoice = undefined; voiceFR(); };
}

function speak(text, rate = 0.95) {
  if (!('speechSynthesis' in window) || !text) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    u.rate = rate;
    u.pitch = 1.15;
    const v = voiceFR();
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) { /* pas de voix : le jeu continue */ }
}
function stopSpeak() {
  if ('speechSynthesis' in window) { try { speechSynthesis.cancel(); } catch (e) {} }
}

/* =======================================================================
   CONCENTRATION — trop de mauvaises réponses : avertissement puis pause
   Chaque erreur ajoute des points, chaque réussite en retire un.
   En dessous de 4 points : rien. À 4 : la voix prévient.
   À 7 : pause d'une minute.
   ======================================================================= */

const FOCUS_KEY = 'pp_focus_v1';
const FOCUS = { points: 0, warned: false, lastWrong: 0, pausedUntil: 0, busy: false };
let focusTimer = null;

function focusSave() {
  try {
    localStorage.setItem(FOCUS_KEY, JSON.stringify({
      points: FOCUS.points,
      warned: FOCUS.warned,
      pausedUntil: FOCUS.pausedUntil
    }));
  } catch (e) { /* pas grave */ }
}

/* durée de la pause en cas d'erreurs : réglée dans l'espace parent, de 10 s à 2 min */
function focusPauseSeconds() {
  const v = typeof window.ppPauseSec === 'function' ? Number(window.ppPauseSec()) : 60;
  if (!Number.isFinite(v) || v < 0) return 60;
  if (v === 0) return 0;
  return Math.max(10, Math.min(120, Math.round(v)));
}

function focusPause(seconds, text) {
  const box = $('#focusPause');
  if (!box) return;
  FOCUS.pausedUntil = Date.now() + seconds * 1000;
  FOCUS.busy = true;
  focusSave();
  $('#focusWhy').textContent = text;
  box.hidden = false;
  document.body.classList.add('is-focus-pause');

  const draw = () => {
    const left = Math.ceil((FOCUS.pausedUntil - Date.now()) / 1000);
    if (left > 0) {
      $('#focusCount').textContent = left >= 60
        ? Math.ceil(left / 60) + ' min'
        : left + ' s';
      return;
    }
    clearInterval(focusTimer);
    focusTimer = null;
    FOCUS.pausedUntil = 0;
    FOCUS.busy = false;
    focusSave();
    box.hidden = true;
    document.body.classList.remove('is-focus-pause');
    speak('C’est reparti. Prends ton temps.', 0.95);
  };

  draw();
  clearInterval(focusTimer);
  focusTimer = setInterval(draw, 250);
}

function focusRight() {
  if (FOCUS.pausedUntil || FOCUS.busy) return;
  FOCUS.points = Math.max(0, FOCUS.points - 1);
  if (FOCUS.points < 3) FOCUS.warned = false;
  focusSave();
}

function focusWrong() {
  if (FOCUS.pausedUntil || FOCUS.busy) return;
  const now = Date.now();
  const quick = now - FOCUS.lastWrong < 3500; // réponses en rafale : plus lourd
  FOCUS.lastWrong = now;
  FOCUS.points = Math.min(9, FOCUS.points + (quick ? 2 : 1));

  if (FOCUS.points >= 7) {
    FOCUS.points = 1;
    FOCUS.warned = false;
    const pause = focusPauseSeconds();
    if (pause <= 0) {
      FOCUS.busy = false;
      focusSave();
      return;
    }
    FOCUS.busy = true;
    focusSave();
    setTimeout(() => {
      speak('Le jeu s’arrête. Respire, compte jusqu’à dix, puis recommence doucement.', 0.9);
      const duree = typeof ppFormatBonus === 'function' ? ppFormatBonus(pause) : pause + ' s';
      focusPause(pause, `On fait une pause de ${duree}. Assieds-toi bien, respire, et compte jusqu’à dix.`);
    }, 1200);
    return;
  }

  if (FOCUS.points >= 4 && !FOCUS.warned) {
    FOCUS.warned = true;
    FOCUS.busy = true;
    focusSave();
    setTimeout(() => {
      speak('Attention, concentre-toi. Regarde bien la question et prends ton temps. Si tu continues, le jeu s’arrête.', 0.9);
      focusPause(6, 'Concentre-toi. Regarde bien la question, puis réponds doucement.');
    }, 1200);
    return;
  }

  focusSave();
}

function focusInit() {
  try {
    const raw = localStorage.getItem(FOCUS_KEY);
    if (raw) {
      const d = JSON.parse(raw) || {};
      FOCUS.points = Math.max(0, Math.min(9, Number(d.points) || 0));
      FOCUS.warned = !!d.warned;
      FOCUS.pausedUntil = Number(d.pausedUntil) || 0;
    }
  } catch (e) { /* pas grave */ }

  if (FOCUS.pausedUntil > Date.now()) {
    focusPause(Math.ceil((FOCUS.pausedUntil - Date.now()) / 1000), 'La pause continue. Respire et prends ton temps.');
  } else {
    FOCUS.pausedUntil = 0;
  }
}

focusInit();

/* --------------------------- étoiles --------------------------- */

const KEY_TOTAL = 'pp_stars_v1';

function starsTotal() {
  return Number(localStorage.getItem(KEY_TOTAL) || 0) || 0;
}
function setStarsTotal(n) {
  localStorage.setItem(KEY_TOTAL, String(n));
  $('#starTotal').textContent = String(n);
}
function addStars(n) {
  setStarsTotal(starsTotal() + n);
  sfx.tap();
  if (n > 0) {
    /* une bonne réponse donne aussi des points pour les jeux surprise */
    addPoints(n);
    /* et du temps de jeu, quand le parent l'a choisi */
    if (typeof window.ppReward === 'function') window.ppReward();
  }
}

/* --------------------------- points --------------------------- */
/* Points gagnés par bonne réponse. Ils servent à ouvrir un jeu surprise
   (« 2248 » pour commencer) à partir d'un nombre de points choisi par le
   parent. Les points restent sur l'appareil. */

const KEY_POINTS = 'pp_points_v1';

function pointsTotal() {
  return Math.max(0, Number(localStorage.getItem(KEY_POINTS) || 0) || 0);
}
function setPointsTotal(n) {
  const v = Math.max(0, Math.round(Number(n) || 0));
  try { localStorage.setItem(KEY_POINTS, String(v)); } catch (e) { /* ignore */ }
  const badge = $('#pointTotal');
  if (badge) badge.textContent = String(v);
  return v;
}
function addPoints(n) {
  return setPointsTotal(pointsTotal() + n);
}

/* jeux surprise : ils s'affichent sur l'accueil quand l'enfant a assez de points */
const FUN_GAMES = [];

function funCost(game) {
  return typeof window.ppPlayCost === 'function' ? window.ppPlayCost() : (game.cost || 20);
}

/* un jeu surprise ouvert avec des points : si l'enfant le quitte
   avant 10 secondes, ses points lui sont rendus pour ouvrir un autre jeu */
const FUN_REFUND_MS = 10000;
let paidSession = null;

function playFun(game) {
  const cost = funCost(game);
  const pts = pointsTotal();
  if (pts < cost) {
    sfx.tap();
    const missing = cost - pts;
    toast(`Il te manque ${missing} point${missing > 1 ? 's' : ''} pour ouvrir ce jeu 🎟️`);
    speak(`Il te manque ${missing} points. Réponds bien aux questions pour en gagner.`, 0.95);
    return false;
  }
  setPointsTotal(pts - cost);
  paidSession = { game, cost, at: Date.now(), done: false };
  sfx.tap();
  openGame(game);
  return true;
}
function bestScore(id) {
  return Number(localStorage.getItem('pp_best_' + id) || 0) || 0;
}
function saveBest(id, n) {
  if (paidSession && paidSession.game && paidSession.game.id === id) paidSession.done = true;
  if (n > bestScore(id)) localStorage.setItem('pp_best_' + id, String(n));
  return Math.max(n, bestScore(id));
}

/* --------------------------- interface --------------------------- */

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 1100);
}

function confetti() {
  const box = $('#confetti');
  const colors = ['#ffb703', '#3f9bff', '#38c98a', '#ff6b6b', '#a06bff'];
  for (let i = 0; i < 26; i++) {
    const s = el('span');
    s.style.left = rand(100) + 'vw';
    s.style.background = pick(colors);
    s.style.animationDelay = (Math.random() * 0.35).toFixed(2) + 's';
    s.style.transform = `rotate(${rand(180)}deg)`;
    box.append(s);
  }
  setTimeout(() => { box.innerHTML = ''; }, 2100);
}

const stage = {
  body: () => $('#gameBody'),
  footer: () => $('#gameFooter'),
  bar: () => $('#gameBar'),
  progress(done, total) {
    const pct = total ? Math.max(0, Math.min(1, done / total)) * 100 : 0;
    stage.bar().style.width = pct.toFixed(1) + '%';
  },
  reset() {
    stage.body().innerHTML = '';
    stage.footer().innerHTML = '';
  }
};

let activeGame = null;

function goHome() {
  stopSpeak();
  if (paidSession && activeGame === paidSession.game && !paidSession.done &&
      Date.now() - paidSession.at < FUN_REFUND_MS) {
    if (paidSession.cost > 0) {
      addPoints(paidSession.cost);
      toast('Tes points sont rendus 🎟️');
    }
  }
  if (activeGame && typeof activeGame.stop === 'function') activeGame.stop();
  paidSession = null;
  activeGame = null;
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('is-active'));
  $('#screen-home').classList.add('is-active');
  $('#btnHome').hidden = true;
  stage.bar().style.width = '0%';
  window.scrollTo(0, 0);
  renderHome();
  if (typeof window.ppAfterHome === 'function') window.ppAfterHome();
}

function openGame(game) {
  activeGame = game;
  stopSpeak();
  $('#screen-home').classList.remove('is-active');
  $('#screen-game').classList.add('is-active');
  $('#btnHome').hidden = false;
  $('#gameEmoji').innerHTML = '';
  $('#gameEmoji').append(heroEl(game.id, 'hero-mini'));
  $('#gameTitle').textContent = game.title;
  stage.progress(0, 1);
  stage.reset();
  window.scrollTo(0, 0);
  game.start();
}

function endGame(score, total) {
  const game = activeGame;
  if (!game) return;
  const best = saveBest(game.id, score);
  sfx.win();
  confetti();
  stage.progress(1, 1);
  stage.reset();
  stage.body().append(
    el('div', { class: 'result' },
      el('div', { class: 'result-emoji', text: score >= total ? '🏆' : '🐾' }),
      el('h2', { text: score >= total ? 'Super, petit héros !' : 'Bien joué !' }),
      el('div', { class: 'result-stars', text: '⭐'.repeat(score) + '☆'.repeat(Math.max(0, total - score)) }),
      el('p', { text: `${score} étoile${score > 1 ? 's' : ''} sur ${total}` }),
      el('p', { text: `Ton record : ${best} ⭐` })
    )
  );
  stage.footer().append(
    el('button', { class: 'btn btn-green', onclick: () => openGame(game) }, '↻ Rejouer'),
    el('button', { class: 'btn btn-ghost', onclick: goHome }, '🏠 Autres jeux')
  );
  if (score >= total) toast('Bravo ! Tout est juste ! 🎉');
}

/* =====================================================================
   JEU 1 — LIRE : les lettres
   ===================================================================== */

const ALPHABET = [
  { l: 'A', name: 'a', word: 'avion', emoji: '✈️' },
  { l: 'B', name: 'bé', word: 'ballon', emoji: '🎈' },
  { l: 'C', name: 'cé', word: 'chat', emoji: '🐱' },
  { l: 'D', name: 'dé', word: 'dauphin', emoji: '🐬' },
  { l: 'E', name: 'e', word: 'éléphant', emoji: '🐘' },
  { l: 'F', name: 'effe', word: 'fleur', emoji: '🌸' },
  { l: 'G', name: 'gé', word: 'girafe', emoji: '🦒' },
  { l: 'H', name: 'ache', word: 'hibou', emoji: '🦉' },
  { l: 'I', name: 'i', word: 'île', emoji: '🏝️' },
  { l: 'J', name: 'ji', word: 'jupe', emoji: '👗' },
  { l: 'K', name: 'ka', word: 'koala', emoji: '🐨' },
  { l: 'L', name: 'elle', word: 'lune', emoji: '🌙' },
  { l: 'M', name: 'emme', word: 'maison', emoji: '🏠' },
  { l: 'N', name: 'enne', word: 'nuage', emoji: '☁️' },
  { l: 'O', name: 'o', word: 'ours', emoji: '🐻' },
  { l: 'P', name: 'pé', word: 'poisson', emoji: '🐟' },
  { l: 'Q', name: 'cu', word: 'quatre', emoji: '4️⃣' },
  { l: 'R', name: 'erre', word: 'renard', emoji: '🦊' },
  { l: 'S', name: 'esse', word: 'soleil', emoji: '☀️' },
  { l: 'T', name: 'té', word: 'tortue', emoji: '🐢' },
  { l: 'U', name: 'u', word: 'un', emoji: '1️⃣' },
  { l: 'V', name: 'vé', word: 'vélo', emoji: '🚲' },
  { l: 'W', name: 'double vé', word: 'wagon', emoji: '🚃' },
  { l: 'X', name: 'ixe', word: 'xylophone', emoji: '🎹' },
  { l: 'Y', name: 'i grec', word: 'yeux', emoji: '👀' },
  { l: 'Z', name: 'zède', word: 'zèbre', emoji: '🦓' }
];

const lettersGame = {
  id: 'lettres',
  title: 'Les lettres',
  emoji: '🐶',
  color: '#ffb703',
  desc: 'Écoute la lettre et trouve-la.',
  start() {
    const ROUNDS = 6;
    const targets = sample(ALPHABET, ROUNDS);
    let round = 0;
    let score = 0;
    let locked = false;

    const prompt = el('p', { class: 'prompt' });
    const options = el('div', { class: 'options g2' });
    const hear = el('button', { class: 'btn btn-yellow btn-small', onclick: () => { sfx.tap(); speak(targets[round].name); } }, '🔊 Écouter');

    stage.body().append(
      heroEl('lettres'),
      prompt,
      hear,
      options
    );

    function ask() {
      stage.progress(round, ROUNDS);
      prompt.textContent = 'Écoute bien et trouve la lettre.';
      options.innerHTML = '';
      const t = targets[round];
      const others = sample(ALPHABET.filter((x) => x.l !== t.l), 3);
      shuffle([t, ...others]).forEach((c) => {
        const b = el('button', { class: 'opt', onclick: () => choose(c, b) }, c.l);
        options.append(b);
      });
      speak(t.name);
    }

    function choose(c, btn) {
      if (locked) return;
      const t = targets[round];
      if (c.l === t.l) {
        locked = true;
        btn.classList.add('ok');
        sfx.good();
        addStars(1);
        score++;
        prompt.innerHTML = `<span>${t.l} comme <b>${t.word}</b> ${t.emoji}</span>`;
        speak(`${t.name}. ${t.word}`);
        stage.progress(round + 1, ROUNDS);
        setTimeout(() => {
          round++;
          locked = false;
          if (round < ROUNDS) ask(); else endGame(score, ROUNDS);
        }, 1700);
      } else {
        btn.classList.add('no');
        sfx.bad();
        speak('Non, écoute encore.');
        setTimeout(() => btn.classList.remove('no'), 700);
      }
    }

    ask();
  }
};

/* =====================================================================
   JEU 2 — LIRE : les syllabes
   ===================================================================== */

const SYLLABLE_WORDS = [
  { w: 'BATEAU', parts: ['BA', 'TEAU'], emoji: '⛵' },
  { w: 'MAISON', parts: ['MAI', 'SON'], emoji: '🏠' },
  { w: 'SOLEIL', parts: ['SO', 'LEIL'], emoji: '☀️' },
  { w: 'BANANE', parts: ['BA', 'NANE'], emoji: '🍌' },
  { w: 'VOITURE', parts: ['VOI', 'TURE'], emoji: '🚗' },
  { w: 'LAPIN', parts: ['LA', 'PIN'], emoji: '🐰' },
  { w: 'POISSON', parts: ['POIS', 'SON'], emoji: '🐟' },
  { w: 'DRAGON', parts: ['DRA', 'GON'], emoji: '🐉' },
  { w: 'GÂTEAU', parts: ['GÂ', 'TEAU'], emoji: '🎂' },
  { w: 'RENARD', parts: ['RE', 'NARD'], emoji: '🦊' },
  { w: 'PAPILLON', parts: ['PA', 'PIL', 'LON'], emoji: '🦋' },
  { w: 'CROCODILE', parts: ['CRO', 'CO', 'DILE'], emoji: '🐊' },
  { w: 'CHOCOLAT', parts: ['CHO', 'CO', 'LAT'], emoji: '🍫' },
  { w: 'TORTUE', parts: ['TOR', 'TUE'], emoji: '🐢' },
  { w: 'CHATON', parts: ['CHA', 'TON'], emoji: '🐱' },
  { w: 'LION', parts: ['LI', 'ON'], emoji: '🦁' },
  { w: 'CANARD', parts: ['CA', 'NARD'], emoji: '🦆' },
  { w: 'MOUTON', parts: ['MOU', 'TON'], emoji: '🐑' },
  { w: 'CHEVAL', parts: ['CHE', 'VAL'], emoji: '🐴' },
  { w: 'SOURIS', parts: ['SOU', 'RIS'], emoji: '🐭' },
  { w: 'PINGOUIN', parts: ['PIN', 'GOUIN'], emoji: '🐧' },
  { w: 'ÉLÉPHANT', parts: ['É', 'LÉ', 'PHANT'], emoji: '🐘' },
  { w: 'GIRAFE', parts: ['GI', 'RAFE'], emoji: '🦒' },
  { w: 'PANDA', parts: ['PAN', 'DA'], emoji: '🐼' },
  { w: 'CERISE', parts: ['CE', 'RISE'], emoji: '🍒' },
  { w: 'CITRON', parts: ['CI', 'TRON'], emoji: '🍋' },
  { w: 'TOMATE', parts: ['TO', 'MATE'], emoji: '🍅' },
  { w: 'CAROTTE', parts: ['CA', 'ROTTE'], emoji: '🥕' },
  { w: 'BISCUIT', parts: ['BIS', 'CUIT'], emoji: '🍪' },
  { w: 'FROMAGE', parts: ['FRO', 'MAGE'], emoji: '🧀' },
  { w: 'BALLON', parts: ['BAL', 'LON'], emoji: '🎈' },
  { w: 'CADEAU', parts: ['CA', 'DEAU'], emoji: '🎁' },
  { w: 'ROBOT', parts: ['RO', 'BOT'], emoji: '🤖' },
  { w: 'FUSÉE', parts: ['FU', 'SÉE'], emoji: '🚀' },
  { w: 'MOTO', parts: ['MO', 'TO'], emoji: '🏍️' },
  { w: 'VÉLO', parts: ['VÉ', 'LO'], emoji: '🚲' },
  { w: 'AVION', parts: ['A', 'VION'], emoji: '✈️' },
  { w: 'ÉTOILE', parts: ['É', 'TOILE'], emoji: '⭐' },
  { w: 'NUAGE', parts: ['NU', 'AGE'], emoji: '☁️' },
  { w: 'ARBRE', parts: ['AR', 'BRE'], emoji: '🌳' },
  { w: 'JARDIN', parts: ['JAR', 'DIN'], emoji: '🌷' },
  { w: 'CHÂTEAU', parts: ['CHÂ', 'TEAU'], emoji: '🏰' },
  { w: 'LICORNE', parts: ['LI', 'CORNE'], emoji: '🦄' },
  { w: 'SIRÈNE', parts: ['SI', 'RÈNE'], emoji: '🧜‍♀️' },
  { w: 'MONTAGNE', parts: ['MON', 'TAGNE'], emoji: '⛰️' },
  { w: 'ABEILLE', parts: ['A', 'BEILLE'], emoji: '🐝' },
  { w: 'ANANAS', parts: ['A', 'NA', 'NAS'], emoji: '🍍' },
  { w: 'ÉCOLE', parts: ['É', 'COLE'], emoji: '🏫' },
  { w: 'CHAPEAU', parts: ['CHA', 'PEAU'], emoji: '👒' },
  { w: 'MANTEAU', parts: ['MAN', 'TEAU'], emoji: '🧥' },
  { w: 'LUNETTES', parts: ['LU', 'NETTES'], emoji: '👓' },
  { w: 'MUSIQUE', parts: ['MU', 'SIQUE'], emoji: '🎵' }
];

let ALL_PARTS = [...new Set(SYLLABLE_WORDS.flatMap((x) => x.parts))];

const syllablesGame = {
  id: 'syllabes',
  title: 'Les syllabes',
  emoji: '📖',
  color: '#38c98a',
  desc: 'Assemble les syllabes pour écrire un mot.',
  start() {
    const ROUNDS = 6;
    const words = sample(SYLLABLE_WORDS, ROUNDS);
    let round = 0;
    let score = 0;

    const prompt = el('p', { class: 'prompt' });
    const emoji = el('div', { class: 'mascot' });
    const slots = el('div', { class: 'options g2', style: 'grid-template-columns:repeat(3,1fr);gap:.5rem' });
    const pool = el('div', { class: 'options g2', style: 'grid-template-columns:repeat(3,1fr)' });

    stage.body().append(emoji, prompt, slots, pool);

    function ask() {
      stage.progress(round, ROUNDS);
      const item = words[round];
      let step = 0;
      emoji.textContent = item.emoji;
      prompt.textContent = 'Touche les syllabes dans l’ordre.';
      slots.innerHTML = '';
      pool.innerHTML = '';

      const slotEls = item.parts.map((p) => {
        const s = el('div', { class: 'opt dim', style: 'opacity:.45;box-shadow:inset 0 0 0 3px #dbeaf6;background:#f6fbff' }, '?');
        slots.append(s);
        return s;
      });

      const distractors = sample(ALL_PARTS.filter((p) => !item.parts.includes(p)), 2);
      const tiles = shuffle([...item.parts, ...distractors]);

      tiles.forEach((part) => {
        const b = el('button', { class: 'opt word', onclick: () => tapTile(part, b) }, part);
        pool.append(b);
      });

      speak(item.parts[0], 0.9);

      function tapTile(part, btn) {
        if (btn.disabled) return;
        if (part === item.parts[step]) {
          sfx.good();
          speak(part, 0.85);
          btn.disabled = true;
          btn.classList.add('ok');
          btn.classList.add('dim');
          setTimeout(() => btn.remove(), 180);
          const slot = slotEls[step];
          slot.textContent = part;
          slot.classList.remove('dim');
          slot.style.opacity = '1';
          slot.style.background = '#dcfbea';
          slot.style.boxShadow = '0 6px 0 #249e6b, inset 0 0 0 3px #8fe6bd';
          step++;
          if (step === item.parts.length) {
            addStars(1);
            score++;
            prompt.innerHTML = `<span><b>${item.w}</b> ${item.emoji}</span>`;
            stage.progress(round + 1, ROUNDS);
            speak(item.w.toLowerCase(), 0.85);
            confetti();
            setTimeout(() => {
              round++;
              if (round < ROUNDS) ask(); else endGame(score, ROUNDS);
            }, 1900);
          }
        } else {
          sfx.bad();
          btn.classList.add('no');
          setTimeout(() => btn.classList.remove('no'), 600);
          speak('Essaie une autre syllabe.', 1);
        }
      }
    }

    ask();
  }
};

/* =====================================================================
   JEU 3 — ÉCRIRE : le tracé
   ===================================================================== */

function makeTracer(canvas, onProgress, onDone) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  let glyph = 'A';
  let pts = [];
  let hits = 0;
  let stroke = [];
  let drawing = false;
  let finished = false;
  let waitingUp = false;
  let drawScheduled = false;

  // zones 3x3 de la lettre : il faut passer sur toute la lettre, pas sur une moitié
  let bbox = null;
  const zoneOn = new Set();
  const zones = new Set();

  const FONT = '"Trebuchet MS", "Arial Rounded MT Bold", system-ui, sans-serif';

  function glyphFont(size) { return `900 ${size}px ${FONT}`; }

  function sampleGlyph() {
    pts = [];
    hits = 0;
    zones.clear();
    zoneOn.clear();
    bbox = null;
    if (!W || !H) return;
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const c = off.getContext('2d');
    const size = Math.floor(H * 0.66);
    c.font = glyphFont(size);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#000';
    c.fillText(glyph, W / 2, H / 2 + size * 0.03);
    let data;
    try { data = c.getImageData(0, 0, W, H).data; } catch (e) { return; }

    // On garde le contour de la lettre : c'est ce que l'enfant trace.
    const step = Math.max(3, Math.round(5 * dpr));
    const cols = Math.ceil(W / step);
    const rows = Math.ceil(H / step);
    const mask = new Uint8Array(cols * rows);
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        const x = Math.min(W - 1, gx * step);
        const y = Math.min(H - 1, gy * step);
        if (data[(y * W + x) * 4 + 3] > 120) mask[gy * cols + gx] = 1;
      }
    }
    // Toute la lettre compte, pas seulement son bord : l'enfant peut suivre
    // le contour ou passer au milieu du trait, mais il doit aller partout.
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        if (!mask[gy * cols + gx]) continue;
        pts.push({ x: gx * step, y: gy * step, hit: false });
      }
    }

    if (!pts.length) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    bbox = { x0: minX, y0: minY, x1: maxX, y1: maxY };
    for (const p of pts) zoneOn.add(zoneOf(p.x, p.y));
  }

  function zoneOf(x, y) {
    if (!bbox) return -1;
    const w = Math.max(1, bbox.x1 - bbox.x0);
    const h = Math.max(1, bbox.y1 - bbox.y0);
    const cx = Math.min(2, Math.max(0, Math.floor((x - bbox.x0) / w * 3)));
    const cy = Math.min(2, Math.max(0, Math.floor((y - bbox.y0) / h * 3)));
    return cy * 3 + cx;
  }

  function zoneRatio() {
    if (!zoneOn.size) return 1;
    let done = 0;
    for (const z of zones) if (zoneOn.has(z)) done++;
    return done / zoneOn.size;
  }

  /* seuils réglés dans l'espace parent (90 % par défaut) */
  function traceTargets() {
    const t = typeof window.ppTraceNeed === 'function' ? window.ppTraceNeed() : null;
    const cover = t && Number.isFinite(t.cover) ? t.cover : 0.9;
    const zones = t && Number.isFinite(t.zones) ? t.zones : 0.9;
    return { cover, zones };
  }

  function reached() {
    const t = traceTargets();
    return coverage() >= t.cover && zoneRatio() >= t.zones;
  }

  function coverage() {
    if (!pts.length) return 0;
    return hits / pts.length;
  }

  function redraw() {
    if (drawScheduled) return;
    drawScheduled = true;
    requestAnimationFrame(() => { drawScheduled = false; paint(); });
  }

  function paint() {
    ctx.clearRect(0, 0, W, H);
    if (!W) return;
    const size = Math.floor(H * 0.66);
    ctx.font = glyphFont(size);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d3e7f6';
    ctx.fillText(glyph, W / 2, H / 2 + size * 0.03);
    ctx.strokeStyle = '#84c2e8';
    ctx.lineWidth = Math.max(2, 3 * dpr);
    ctx.setLineDash([7 * dpr, 7 * dpr]);
    ctx.strokeText(glyph, W / 2, H / 2 + size * 0.03);
    ctx.setLineDash([]);

    if (stroke.length > 1) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#ff8f3d';
      ctx.lineWidth = Math.max(6, 15 * dpr);
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      for (let i = 1; i < stroke.length - 1; i++) {
        const mx = (stroke[i].x + stroke[i + 1].x) / 2;
        const my = (stroke[i].y + stroke[i + 1].y) / 2;
        ctx.quadraticCurveTo(stroke[i].x, stroke[i].y, mx, my);
      }
      const last = stroke[stroke.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
    // pastille de départ
    if (!stroke.length) {
      ctx.beginPath();
      ctx.fillStyle = 'rgba(63,155,255,.25)';
      ctx.arc(W / 2, H * 0.9, 16 * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(63,155,255,.6)';
      ctx.font = `700 ${Math.round(11 * dpr)}px ${FONT}`;
      ctx.fillText('pose ton doigt', W / 2, H * 0.9 + 4 * dpr);
    }
  }

  function stamp(x, y) {
    if (!pts.length) return;
    const R = 26 * dpr;
    const R2 = R * R;
    const zone = zoneOf(x, y);
    let changed = false;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.hit) continue;
      const dx = p.x - x, dy = p.y - y;
      if (dx * dx + dy * dy <= R2) {
        p.hit = true;
        hits++;
        changed = true;
      }
    }
    // la zone est cochée même si ses points étaient déjà touchés :
    // sinon un grand tampon marque une voisine et celle-ci reste vide.
    let zoneNew = false;
    if (zoneOn.has(zone) && !zones.has(zone)) {
      zones.add(zone);
      zoneNew = true;
    }
    if (changed || zoneNew) {
      // la barre suit la vraie part de lettre tracée
      onProgress(coverage());
      if (!finished && reached()) {
        finished = true;
        onProgress(1);
        onDone();
      }
    }
  }

  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width * W,
      y: (e.clientY - r.top) / r.height * H
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    waitingUp = false;
    if (finished) return;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointeur synthétique */ }
    drawing = true;
    stroke = [];
    const p = pos(e);
    stroke.push(p);
    stamp(p.x, p.y);
    redraw();
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing || finished || waitingUp) return;
    const p = pos(e);
    const prev = stroke[stroke.length - 1];
    if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < 1.5 * dpr) return;
    stroke.push(p);
    // interpolation pour ne pas rater de points
    if (prev) {
      const dist = Math.hypot(p.x - prev.x, p.y - prev.y);
      const steps = Math.min(24, Math.max(1, Math.floor(dist / (6 * dpr))));
      for (let i = 1; i <= steps; i++) {
        stamp(prev.x + (p.x - prev.x) * i / steps, prev.y + (p.y - prev.y) * i / steps);
      }
    } else {
      stamp(p.x, p.y);
    }
    redraw();
    e.preventDefault();
  });
  const stop = (e) => {
    drawing = false;
    if (e) e.preventDefault();
  };
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);
  canvas.addEventListener('pointerleave', stop);

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    W = Math.round(r.width * dpr);
    H = Math.round(r.height * dpr);
    canvas.width = W;
    canvas.height = H;
    sampleGlyph();
    redraw();
  }

  const ro = new ResizeObserver(() => {
    if (canvas.width !== Math.round(canvas.getBoundingClientRect().width * dpr)) resize();
  });
  ro.observe(canvas.parentElement);

  return {
    setGlyph(g) {
      glyph = g;
      finished = false;
      waitingUp = true;
      stroke = [];
      resize();
      onProgress(0);
    },
    getCoverage: coverage,
    finish() {
      if (finished) return;
      finished = true;
      onDone();
    },
    clear() {
      finished = false;
      stroke = [];
      sampleGlyph();
      redraw();
      onProgress(0);
    },
    resize
  };
}

const writingGame = {
  id: 'ecrire',
  title: 'Écrire',
  emoji: '✏️',
  color: '#a06bff',
  desc: 'Trace les lettres et les chiffres avec ton doigt.',
  start() {
    const SETS = {
      lettres: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
      chiffres: '0123456789'.split('')
    };
    let mode = 'lettres';
    let index = 0;
    let earned = 0;
    const done = new Set();

    const tabs = el('div', { class: 'tabs' });
    const mkTab = (key, label) => el('button', {
      class: key === mode ? 'on' : '',
      onclick: () => {
        if (mode === key) return;
        mode = key;
        index = 0;
        sfx.tap();
        [...tabs.children].forEach((b) => b.classList.remove('on'));
        tabs.children[key === 'lettres' ? 0 : 1].classList.add('on');
        load();
      }
    }, label);
    tabs.append(mkTab('lettres', 'Lettres'), mkTab('chiffres', 'Chiffres'));

    const prompt = el('p', { class: 'prompt', text: 'Trace la lettre avec ton doigt.' });
    const wrap = el('div', { class: 'trace-wrap' });
    const canvas = el('canvas', { 'aria-label': 'Zone de tracé' });
    wrap.append(canvas);
    const meterFill = el('i');
    const pct = el('span', { text: '0%' });
    const meter = el('div', { class: 'trace-info' }, el('span', { text: '🐾' }), el('div', { class: 'trace-meter' }, meterFill), pct);

    stage.body().append(heroEl('ecrire', 'mascot hero small'), tabs, prompt, wrap, meter);

    let currentChar = 'A';

    const tracer = makeTracer(canvas, (c) => {
      meterFill.style.width = Math.round(c * 100) + '%';
      pct.textContent = Math.round(c * 100) + '%';
    }, () => {
      sfx.good();
      addStars(1);
      if (!done.has(currentChar)) { done.add(currentChar); earned++; }
      confetti();
      prompt.innerHTML = `<span>Bravo ! Tu as écrit <b>${currentChar}</b> 🐾</span>`;
      speak(currentChar === '0' ? 'zéro' : currentChar, 0.85);
      setTimeout(() => { next(); }, 1500);
    });

    function load() {
      currentChar = SETS[mode][index];
      prompt.textContent = mode === 'lettres'
        ? `Suis le contour de la lettre ${currentChar} avec ton doigt.`
        : `Suis le contour du chiffre ${currentChar} avec ton doigt.`;
      stage.progress(index, SETS[mode].length);
      tracer.setGlyph(currentChar);
      meterFill.style.width = '0%';
      pct.textContent = '0%';
      speak(currentChar === '0' ? 'zéro' : currentChar, 0.85);
    }

    function next() {
      index = (index + 1) % SETS[mode].length;
      if (index === 0) {
        // tour complet : petite fête
        endGame(earned, Math.min(earned, SETS[mode].length));
        return;
      }
      load();
    }

    stage.footer().append(
      el('button', { class: 'btn btn-ghost btn-small', onclick: () => { sfx.tap(); tracer.clear(); } }, '🧽 Effacer'),
      el('button', {
        class: 'btn btn-green btn-small',
        onclick: () => {
          if (tracer.getCoverage() > 0.15) tracer.finish();
          else toast('Trace encore un peu !');
        }
      }, '✅ J’ai fini'),
      el('button', { class: 'btn btn-yellow btn-small', onclick: () => { sfx.tap(); next(); } }, 'Suivant →')
    );

    requestAnimationFrame(() => { tracer.resize(); load(); });
  }
};

/* =====================================================================
   JEU 4 — COMPTER
   ===================================================================== */

const COUNT_THINGS = [
  { emoji: '🐶', one: 'chien', many: 'chiens' },
  { emoji: '🦴', one: 'os', many: 'os' },
  { emoji: '🐱', one: 'chat', many: 'chats' },
  { emoji: '🐰', one: 'lapin', many: 'lapins' },
  { emoji: '⭐', one: 'étoile', many: 'étoiles' },
  { emoji: '🌸', one: 'fleur', many: 'fleurs' },
  { emoji: '🚗', one: 'voiture', many: 'voitures' },
  { emoji: '🎈', one: 'ballon', many: 'ballons' },
  { emoji: '🐟', one: 'poisson', many: 'poissons' },
  { emoji: '🍎', one: 'pomme', many: 'pommes' }
];

/* --------------------- contenu venu du serveur --------------------- */
/* Le fichier content.json du serveur remplace les listes du jeu.
   Une liste vide ou trop courte garde la liste d'origine. */

function applyGameContent(pack) {
  if (!pack || typeof pack !== 'object') return false;
  let changed = false;

  if (Array.isArray(pack.lettres) && pack.lettres.length >= 6) {
    ALPHABET.length = 0;
    pack.lettres.forEach((x) => ALPHABET.push(x));
    changed = true;
  }
  if (Array.isArray(pack.mots) && pack.mots.length >= 6) {
    SYLLABLE_WORDS.length = 0;
    pack.mots.forEach((x) => SYLLABLE_WORDS.push(x));
    ALL_PARTS = [...new Set(SYLLABLE_WORDS.flatMap((x) => x.parts))];
    changed = true;
  }
  if (Array.isArray(pack.objets) && pack.objets.length >= 1) {
    COUNT_THINGS.length = 0;
    pack.objets.forEach((x) => COUNT_THINGS.push(x));
    changed = true;
  }
  /* les objets du jeu « Les questions » sont dans questions.js */
  if (Array.isArray(pack.questions) && typeof window.ppSetQuestions === 'function') {
    if (window.ppSetQuestions(pack.questions)) changed = true;
  }
  return changed;
}

window.applyGameContent = applyGameContent;

function numberChoices(answer) {
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => n !== answer);
  const near = shuffle(pool.filter((n) => Math.abs(n - answer) <= 2)).slice(0, 2);
  const other = shuffle(pool.filter((n) => !near.includes(n))).slice(0, 1);
  return shuffle([answer, ...near, ...other]);
}

/* --------------------- objets à compter --------------------- */
/* Tous les objets sont alignés sur une seule ligne. L'enfant touche un
   objet : il est marqué et son numéro s'affiche dans l'ordre du comptage.
   Un second appui enlève la marque. */

const FR_COUNT = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
const deWord = (w) => (/^[aeiouyàâäéèêëîïôöûü]/i.test(w) ? 'd’' : 'de ') + w;

function countRowController(isLocked) {
  let picked = [];

  function toggle(item) {
    if (isLocked()) return;
    const badge = item.querySelector('.count-badge');
    const at = picked.indexOf(item);
    if (at >= 0) {
      picked.splice(at, 1);
      item.classList.remove('counted');
      item.setAttribute('aria-pressed', 'false');
      badge.textContent = '';
    } else {
      picked.push(item);
      item.classList.add('counted');
      item.setAttribute('aria-pressed', 'true');
      badge.textContent = String(picked.length);
      speak(FR_COUNT[picked.length] || String(picked.length), 1.05);
    }
    picked.forEach((it, i) => { it.querySelector('.count-badge').textContent = String(i + 1); });
    sfx.tap();
  }

  function clear() {
    picked.forEach((it) => {
      it.classList.remove('counted');
      const b = it.querySelector('.count-badge');
      if (b) b.textContent = '';
    });
    picked = [];
  }

  return { toggle, clear };
}

function countItem(emoji, ctrl) {
  const btn = el('button', { class: 'count-item', type: 'button', 'aria-pressed': 'false' },
    el('span', { class: 'count-emoji', 'aria-hidden': 'true', text: emoji }),
    el('span', { class: 'count-badge', 'aria-hidden': 'true' })
  );
  btn.addEventListener('click', () => ctrl.toggle(btn));
  return btn;
}

function fitCountRow(row) {
  if (!row || !row.isConnected) return;
  const items = row.querySelectorAll('.count-item');
  if (!items.length) return;
  const cs = getComputedStyle(row);
  const max = parseFloat(cs.getPropertyValue('--count-max')) || 30;
  const key = row.clientWidth + ':' + max;
  if (row.dataset.fit === key) return;
  row.dataset.fit = key;
  const inner = row.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
  const gap = (parseFloat(cs.columnGap) || 0) * (row.children.length - 1);
  let fixed = 0;
  row.querySelectorAll('.count-fixed').forEach((f) => { fixed += f.getBoundingClientRect().width; });
  const slot = Math.max(14, (inner - fixed - gap) / items.length);
  const cell = Math.min(max * 1.25, slot);
  const font = Math.min(max, slot * 0.82);
  row.style.setProperty('--cell', cell.toFixed(1) + 'px');
  row.style.setProperty('--count-font', font.toFixed(1) + 'px');
}

const countRowObserver = typeof ResizeObserver !== 'undefined'
  ? new ResizeObserver((entries) => { entries.forEach((e) => fitCountRow(e.target)); })
  : null;

function watchCountRow(row) {
  fitCountRow(row);
  if (countRowObserver) countRowObserver.observe(row);
}

const countingGame = {
  id: 'compter',
  title: 'Compter',
  emoji: '🔢',
  color: '#3f9bff',
  desc: 'Compte les objets et trouve le bon nombre.',
  start() {
    const ROUNDS = 6;
    let round = 0;
    let score = 0;
    let locked = false;

    const prompt = el('p', { class: 'prompt' });
    const zone = el('div', { class: 'count-zone', 'aria-label': 'Objets à compter' });
    const options = el('div', { class: 'options g2' });
    const counter = countRowController(() => locked);
    stage.body().append(heroEl('compter', 'mascot hero small'), prompt, zone, options);

    function ask() {
      locked = false;
      stage.progress(round, ROUNDS);
      const thing = pick(COUNT_THINGS);
      const n = 1 + rand(10);
      counter.clear();
      zone.innerHTML = '';
      options.innerHTML = '';
      for (let i = 0; i < n; i++) {
        zone.append(countItem(thing.emoji, counter));
      }
      watchCountRow(zone);
      const what = deWord(n > 1 ? thing.many : thing.one);
      prompt.textContent = `Combien ${what} ?`;
      speak(`Combien ${what} ?`, 0.9);
      numberChoices(n).forEach((num) => {
        const b = el('button', { class: 'opt', onclick: () => answer(num, b) }, String(num));
        options.append(b);
      });
    }

    function answer(num, btn) {
      if (locked) return;
      const correct = zone.children.length;
      if (num === correct) {
        locked = true;
        btn.classList.add('ok');
        sfx.good();
        addStars(1);
        score++;
        stage.progress(round + 1, ROUNDS);
        speak(`${correct}. Bien joué !`, 0.9);
        // mise en évidence un par un
        [...zone.children].forEach((c, i) => {
          setTimeout(() => { c.classList.add('ok'); }, i * 90);
        });
        setTimeout(() => {
          round++;
          if (round < ROUNDS) ask(); else endGame(score, ROUNDS);
        }, 1300 + correct * 90);
      } else {
        btn.classList.add('no');
        sfx.bad();
        speak('Compte encore.', 1);
        setTimeout(() => btn.classList.remove('no'), 600);
      }
    }

    ask();
  }
};

/* =====================================================================
   JEU 5 — CALCUL
   ===================================================================== */

const mathGame = {
  id: 'calcul',
  title: 'Calculer',
  emoji: '➕',
  color: '#ff6b6b',
  desc: 'Ajoute et enlève les os de la patrouille.',
  start() {
    const ROUNDS = 6;
    let round = 0;
    let score = 0;
    let locked = false;

    const prompt = el('p', { class: 'prompt' });
    const equation = el('div', { class: 'equation' });
    const groups = el('div', { class: 'groups', 'aria-label': 'Os à compter' });
    const options = el('div', { class: 'options g3' });
    const counter = countRowController(() => locked);
    stage.body().append(heroEl('calcul', 'mascot hero small'), prompt, equation, groups, options);

    function ask() {
      locked = false;
      stage.progress(round, ROUNDS);
      options.innerHTML = '';
      const max = round < 2 ? 5 : 10;
      const plus = Math.random() < 0.7 || round < 2;
      let a, b, result;
      if (plus) {
        a = 1 + rand(max - 1);
        b = 1 + rand(max - a);
        result = a + b;
      } else {
        a = 2 + rand(max - 1);
        b = 1 + rand(a - 1);
        result = a - b;
      }
      const sign = plus ? '+' : '−';
      prompt.textContent = plus ? 'Combien d’os en tout ?' : 'Combien d’os restent ?';
      equation.innerHTML = '';
      equation.append(
        el('span', { class: 'num', text: String(a) }),
        el('span', { class: 'op-sign', text: sign }),
        el('span', { class: 'num', text: String(b) }),
        el('span', { class: 'op-sign', text: '=' }),
        el('span', { class: 'num', text: '?' })
      );
      counter.clear();
      groups.innerHTML = '';
      for (let i = 0; i < a; i++) groups.append(countItem('🦴', counter));
      groups.append(el('span', { class: 'op-sign count-fixed', text: sign }));
      if (plus) {
        for (let i = 0; i < b; i++) groups.append(countItem('🦴', counter));
      } else {
        groups.append(el('span', { class: 'group-q count-fixed', text: '❓' }));
      }
      watchCountRow(groups);
      speak(plus ? `${a} plus ${b}, combien ?` : `${a} moins ${b}, combien ?`, 0.9);

      const pool = [];
      for (let n = Math.max(0, result - 2); n <= result + 2; n++) if (n !== result) pool.push(n);
      const opts = shuffle([result, ...sample(shuffle(pool), 2)]).filter((v) => v >= 0);
      opts.forEach((num) => {
        const btn = el('button', { class: 'opt', onclick: () => answer(num, btn) }, String(num));
        options.append(btn);
      });
    }

    function answer(num, btn) {
      if (locked) return;
      const t = equation.children;
      const a = Number(t[0].textContent);
      const b = Number(t[2].textContent);
      const plus = t[1].textContent === '+';
      const result = plus ? a + b : a - b;
      if (num === result) {
        locked = true;
        btn.classList.add('ok');
        sfx.good();
        addStars(1);
        score++;
        stage.progress(round + 1, ROUNDS);
        equation.children[4].textContent = String(result);
        [...groups.querySelectorAll('.count-item')].forEach((c) => c.classList.add('ok'));
        speak(`${plus ? `${a} plus ${b}` : `${a} moins ${b}`}, ${result}. Bravo !`, 0.9);
        setTimeout(() => {
          round++;
          if (round < ROUNDS) ask(); else endGame(score, ROUNDS);
        }, 1600);
      } else {
        btn.classList.add('no');
        sfx.bad();
        speak('Non, compte les os.', 1);
        setTimeout(() => btn.classList.remove('no'), 600);
      }
    }

    ask();
  }
};

/* =====================================================================
   ACCUEIL
   ===================================================================== */

const GAMES = [lettersGame, syllablesGame, writingGame, countingGame, mathGame];

/* les applications arrivent à la fin du programme (tablette.js) */
function hasRewardApps() {
  try { return rewardApps.length > 0; } catch (e) { return false; }
}

function renderHome() {
  const box = $('#gameCards');
  box.innerHTML = '';
  const pts = pointsTotal();
  const badge = $('#pointTotal');
  if (badge) badge.textContent = String(pts);

  const funSection = $('#funSection');
  const funCards = $('#funCards');
  if (funSection && funCards) {
    funCards.innerHTML = '';
    funSection.hidden = FUN_GAMES.length === 0 && !hasRewardApps();
    const label = $('#funPoints');
    if (label) label.textContent = `🎟️ ${pts} point${pts > 1 ? 's' : ''}`;
    FUN_GAMES.forEach((g) => {
      const cost = funCost(g);
      const ok = pts >= cost;
      funCards.append(
        el('button', {
          class: 'card fun-card' + (ok ? '' : ' locked'),
          style: `--cardc:${g.color}`,
          type: 'button',
          onclick: () => { sfx.tap(); playFun(g); }
        },
          el('span', { class: 'card-emoji', text: g.emoji }),
          el('span', { class: 'card-title', text: g.title }),
          el('span', { class: 'card-desc', text: g.desc }),
          el('span', { class: 'card-tag', text: ok ? 'OUVRIR' : '🔒 À DÉBLOQUER' }),
          el('span', { class: 'fun-cost', text: cost > 0 ? `🎟️ ${cost} points` : 'Gratuit' })
        )
      );
    });
    if (hasRewardApps()) renderRewardApps(funCards, pts);
  }

  GAMES.forEach((g) => {
    const best = bestScore(g.id);
    box.append(
      el('button', {
        class: 'card',
        style: `--cardc:${g.color}`,
        onclick: () => { sfx.tap(); openGame(g); }
      },
        el('span', { class: 'card-top' },
          el('span', { class: 'card-emoji', text: g.emoji }),
          heroEl(g.id, 'card-hero')
        ),
        el('span', { class: 'card-title', text: g.title }),
        el('span', { class: 'card-desc', text: g.desc }),
        HEROES[g.id] ? el('span', { class: 'card-heroname', text: 'avec ' + HEROES[g.id].name }) : null,
        el('span', { class: 'card-tag', text: g.tag || (g.id === 'ecrire' ? 'ÉCRIRE' : g.id === 'compter' || g.id === 'calcul' ? 'COMPTER' : 'LIRE') }),
        best ? el('span', { class: 'card-best', text: `⭐ ${best}` }) : null
      )
    );
  });
}

$('#btnHome').addEventListener('click', goHome);
document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeak(); });

setStarsTotal(starsTotal());
setPointsTotal(pointsTotal());
renderHome();

if (!NATIVE && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
