'use strict';

/* =====================================================================
   CONTRÔLE PARENTAL
   - temps de jeu par jour et par semaine
   - horaires de coupure
   - synchronisation entre le téléphone du parent et celui de l'enfant
     (petit serveur partagé, code de famille)
   ===================================================================== */

const PP_KEY = 'pp_parent_v1';
const PP_USAGE = 'pp_usage_v1';
const PP_SYNC = 'pp_sync_v1';

const PP_DEFAULTS = {
  on: false,
  pin: '',
  daily: 60,                         // minutes par jour, 0 = illimité
  weekly: 120,                       // minutes par semaine, 0 = illimité
  rewardSec: 60,                     // secondes gagnées par bonne réponse, 0 = arrêté
  pauseSec: 60,                      // secondes de pause après trop d'erreurs, 0 = pas de pause
  playCost: 20,                      // points nécessaires pour ouvrir un jeu surprise, 0 = gratuit
  windows: [
    { on: true, from: '20:30', to: '07:00' },  // soir + nuit
    { on: false, from: '12:00', to: '13:30' }  // deuxième coupure (repas, sieste…)
  ],
  pausedUntil: 0,                    // autorisation temporaire accordée par le parent
  traceCover: 0.9,                   // part de la lettre à tracer avant « Bravo »
  traceZones: 0.9                    // part des zones de la lettre à toucher
};

const isTime = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const clampMin = (v) => Math.max(0, Math.min(900, Math.round(Number(v) || 0)));
const clampPct = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0.3, Math.round(n * 100) / 100)) : fallback;
};

/* temps gagné par bonne réponse : 30 secondes à 30 minutes, 0 = arrêté */
const REWARD_MIN = 30;
const REWARD_MAX = 1800;
const BONUS_DAY_MAX = 1800;          // 30 minutes gagnées au plus par jour

function clampReward(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.max(REWARD_MIN, Math.min(REWARD_MAX, n));
}

/* pause après trop d'erreurs : 0 = pas de pause, sinon 10 secondes à 2 minutes */
const PAUSE_MIN = 10;
const PAUSE_MAX = 120;
function clampPause(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.max(PAUSE_MIN, Math.min(PAUSE_MAX, n));
}

/* points pour ouvrir un jeu surprise : 0 = gratuit, 5 à 500 points */
const PLAY_COST_MAX = 500;
function clampPlayCost(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return PP_DEFAULTS.playCost;
  return Math.max(0, Math.min(PLAY_COST_MAX, n));
}

/* --------------------------- stockage --------------------------- */

function ppLoad() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(PP_KEY) || '{}') || {}; } catch (e) { raw = {}; }
  return {
    on: !!raw.on,
    pin: typeof raw.pin === 'string' ? raw.pin : '',
    daily: Number.isFinite(raw.daily) ? clampMin(raw.daily) : PP_DEFAULTS.daily,
    weekly: Number.isFinite(raw.weekly) ? clampMin(raw.weekly) : PP_DEFAULTS.weekly,
    rewardSec: raw.rewardSec === undefined ? PP_DEFAULTS.rewardSec : clampReward(raw.rewardSec),
    pauseSec: raw.pauseSec === undefined ? PP_DEFAULTS.pauseSec : clampPause(raw.pauseSec),
    playCost: raw.playCost === undefined ? PP_DEFAULTS.playCost : clampPlayCost(raw.playCost),
    windows: PP_DEFAULTS.windows.map((d, i) => {
      const w = (raw.windows && raw.windows[i]) || {};
      return {
        on: w.on === undefined ? d.on : !!w.on,
        from: isTime(w.from) ? w.from : d.from,
        to: isTime(w.to) ? w.to : d.to
      };
    }),
    pausedUntil: Number(raw.pausedUntil) || 0,
    traceCover: clampPct(raw.traceCover, PP_DEFAULTS.traceCover),
    traceZones: clampPct(raw.traceZones, PP_DEFAULTS.traceZones)
  };
}

let settings = ppLoad();

/* seuils lus par le jeu « Écrire » */
window.ppTraceNeed = () => ({ cover: settings.traceCover, zones: settings.traceZones });
/* pause lue par le jeu en cas d'erreurs */
window.ppPauseSec = () => settings.pauseSec;
/* nombre de points pour ouvrir un jeu surprise, lu par l'accueil */
window.ppPlayCost = () => settings.playCost;

function ppSave() {
  try { localStorage.setItem(PP_KEY, JSON.stringify(settings)); } catch (e) { /* stockage plein */ }
  syncSettingsSoon();
}

function hashPin(v) {
  let h = 5381;
  for (let i = 0; i < v.length; i++) h = ((h * 33) ^ v.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/* ------------------------- temps utilisé ------------------------- */

const pad2 = (n) => String(n).padStart(2, '0');

function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function mondayKey(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dayKey(d);
}

function ppUsage() {
  let u = {};
  try { u = JSON.parse(localStorage.getItem(PP_USAGE) || '{}') || {}; } catch (e) { u = {}; }
  const week = mondayKey();
  const day = dayKey();
  if (u.week !== week) { u.week = week; u.sec = 0; u.bonusWeek = 0; }
  if (u.day !== day) { u.day = day; u.daySec = 0; u.bonusDay = 0; }
  u.sec = Number(u.sec) || 0;
  u.daySec = Number(u.daySec) || 0;
  u.bonusDay = Number(u.bonusDay) || 0;
  u.bonusWeek = Number(u.bonusWeek) || 0;
  return { week: u.week, sec: u.sec, day: u.day, daySec: u.daySec, bonusDay: u.bonusDay, bonusWeek: u.bonusWeek };
}

function ppAddUsage(sec) {
  const u = ppUsage();
  u.sec += sec;
  u.daySec += sec;
  try { localStorage.setItem(PP_USAGE, JSON.stringify(u)); } catch (e) { /* ignore */ }
}

function ppResetWeek() {
  try { localStorage.removeItem(PP_USAGE); } catch (e) { /* ignore */ }
}

const usedMinutes = () => Math.floor(ppUsage().sec / 60);
const usedToday = () => Math.floor(ppUsage().daySec / 60);

/* ---------------------- temps gagné par bonne réponse ---------------------- */
/* Chaque bonne réponse ajoute le temps choisi par le parent. Ce temps
   s'ajoute à la limite du jour et de la semaine, 30 minutes au plus par jour. */

function ppFormatBonus(sec) {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return s + ' s';
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m < 60) return r ? `${m} min ${r} s` : `${m} min`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return rm ? `${h} h ${pad2(rm)}` : `${h} h`;
}

function ppAddReward() {
  if (!settings.on || !settings.rewardSec) return 0;
  if (document.hidden) return 0;
  const u = ppUsage();
  const room = BONUS_DAY_MAX - u.bonusDay;
  if (room <= 0) return 0;
  const add = Math.min(settings.rewardSec, room);
  u.bonusDay += add;
  u.bonusWeek += add;
  try { localStorage.setItem(PP_USAGE, JSON.stringify(u)); } catch (e) { /* ignore */ }
  toast(`Bravo ! +${ppFormatBonus(add)} de jeu ⏳`);
  updateInfo();
  tick();
  return add;
}

window.ppReward = ppAddReward;

function formatMin(m) {
  const n = Math.max(0, Math.round(m));
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  const r = n % 60;
  return r ? `${h} h ${pad2(r)}` : `${h} h`;
}

function ago(ts) {
  if (!ts) return 'jamais';
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return 'à l’instant';
  const m = Math.round(s / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  return `il y a ${h} h`;
}

/* --------------------------- horaires --------------------------- */

function inWindow(date, w) {
  const [fh, fm] = w.from.split(':').map(Number);
  const [th, tm] = w.to.split(':').map(Number);
  const a = fh * 60 + fm;
  const b = th * 60 + tm;
  const now = date.getHours() * 60 + date.getMinutes();
  if (a === b) return false;
  return a < b ? now >= a && now < b : now >= a || now < b;
}

/* ---------------------------- contrôle ---------------------------- */

let locked = false;
let lockReason = '';
let lastTick = Date.now();

function nowBlocked() {
  if (!settings.on) return '';
  if (Date.now() < settings.pausedUntil) return '';
  const now = new Date();
  for (const w of settings.windows) if (w.on && inWindow(now, w)) return 'hours';
  const u = ppUsage();
  if (settings.daily > 0 && u.daySec >= settings.daily * 60 + u.bonusDay) return 'day';
  if (settings.weekly > 0 && u.sec >= settings.weekly * 60 + u.bonusWeek) return 'week';
  return '';
}

function fillLock(reason) {
  const map = {
    hours: ["C'est l'heure de dormir 🌙", 'Le jeu est en pause jusqu’à la fin de la coupure. À bientôt, petit héros !'],
    day: ['Le temps du jour est fini 🌟', 'Reviens demain, petit héros ! Ton temps de jeu revient chaque matin.'],
    week: ['Le temps de jeu est fini 🌟', 'Tu as utilisé tout ton temps pour cette semaine. On recommence lundi !']
  };
  const m = map[reason] || map.hours;
  $('#lockTitle').textContent = m[0];
  $('#lockText').textContent = m[1];
}

function showLock(reason) {
  if (locked && lockReason === reason) return;
  locked = true;
  lockReason = reason;
  stopSpeak();
  fillLock(reason);
  $('#lockScreen').hidden = false;
  document.body.classList.add('is-locked');
  if (activeGame) goHome();
}

function hideLock() {
  if (!locked) return;
  locked = false;
  lockReason = '';
  $('#lockScreen').hidden = true;
  document.body.classList.remove('is-locked');
}

function tick() {
  const now = Date.now();
  const dt = Math.min(30, Math.max(0, Math.round((now - lastTick) / 1000)));
  lastTick = now;

  const onParent = $('#screen-parent').classList.contains('is-active');
  if (onParent) { hideLock(); syncTick(); return; }

  const reason = nowBlocked();
  if (reason) { showLock(reason); syncTick(); return; }
  hideLock();

  if (settings.on && !document.hidden) ppAddUsage(dt);
  updateInfo();
  syncTick();
}

/* -------------------------- bandeau accueil -------------------------- */

function updateInfo() {
  const pill = $('#timeInfo');
  if (!pill) return;
  if (!settings.on) { pill.hidden = true; return; }

  const u = ppUsage();
  const parts = [];
  if (settings.daily > 0) {
    const left = Math.max(0, Math.ceil((settings.daily * 60 + u.bonusDay - u.daySec) / 60));
    parts.push(left > 0 ? `aujourd’hui ${formatMin(left)}` : 'aujourd’hui terminé');
  }
  if (settings.weekly > 0) {
    const left = Math.max(0, Math.ceil((settings.weekly * 60 + u.bonusWeek - u.sec) / 60));
    parts.push(left > 0 ? `cette semaine ${formatMin(left)}` : 'semaine terminée');
  }
  if (settings.rewardSec && u.bonusDay > 0) parts.push(`+${ppFormatBonus(u.bonusDay)} gagnées`);
  if (!parts.length) {
    pill.hidden = false;
    pill.textContent = '⏳ Temps de jeu : illimité';
    return;
  }
  pill.hidden = false;
  pill.textContent = '⏳ Temps de jeu : ' + parts.join(' · ');
}

window.ppAfterHome = () => { updateInfo(); tick(); };

/* =====================================================================
   SYNCHRONISATION — petit serveur partagé, code de famille
   ===================================================================== */

let sync = (() => {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(PP_SYNC) || '{}') || {}; } catch (e) { s = {}; }
  return {
    code: typeof s.code === 'string' ? s.code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) : '',
    serverUrl: typeof s.serverUrl === 'string' ? s.serverUrl : '',
    appliedAt: Number(s.appliedAt) || 0,
    lastPullAt: Number(s.lastPullAt) || 0,
    lastPushAt: Number(s.lastPushAt) || 0,
    remoteUsage: s.remoteUsage && typeof s.remoteUsage === 'object' ? s.remoteUsage : null,
    status: 'idle'
  };
})();

function saveSync() {
  try {
    localStorage.setItem(PP_SYNC, JSON.stringify({
      code: sync.code,
      serverUrl: sync.serverUrl,
      appliedAt: sync.appliedAt,
      lastPullAt: sync.lastPullAt,
      lastPushAt: sync.lastPushAt,
      remoteUsage: sync.remoteUsage
    }));
  } catch (e) { /* ignore */ }
}

/* adresse du serveur : nécessaire quand le jeu est copié sur la tablette */
function normalizeServer(raw) {
  let v = String(raw || '').trim();
  if (!v) return '';
  if (!/^https?:\/\//i.test(v)) v = 'http://' + v;
  try {
    const u = new URL(v);
    if (!u.hostname) return '';
    return u.origin + u.pathname.replace(/\/+$/, '');
  } catch (e) { return ''; }
}

/* dans l'application Android, l'adresse est gardée par l'application */
if (NATIVE) sync.serverUrl = '';
const shownServer = () => (NATIVE ? NATIVE.call('getServer') || '' : sync.serverUrl);
const serverBase = () => (sync.serverUrl || '').replace(/\/+$/, '');
const isLocalPage = () => /^file:|^content:/.test(location.protocol);
const apiUrl = (pathname) => (serverBase() ? serverBase() + pathname : '.' + pathname);
const canSync = () => !!sync.code && (!!serverBase() || !isLocalPage());
const canGetContent = () => !!serverBase() || !isLocalPage();

function saveServer(raw) {
  const url = normalizeServer(raw);
  if (String(raw || '').trim() && !url) return false;
  if (url !== shownServer()) sync.appliedAt = 0;
  if (NATIVE) NATIVE.call('setServer', { url });
  else sync.serverUrl = url;
  sync.status = 'idle';
  saveSync();
  return true;
}

async function testServer() {
  if (!serverBase() && isLocalPage()) {
    sync.status = 'error';
    toast('Indique d’abord l’adresse du serveur, puis Enregistrer.');
    if (isParentOpen()) renderParent();
    return false;
  }
  const where = shownServer() || (NATIVE ? 'adresse à remplir' : location.origin);
  try {
    await apiFetch(apiUrl('/api/ping'));
    sync.status = 'ok';
    toast('Serveur joint : ' + where + ' ✅');
    return true;
  } catch (e) {
    sync.status = 'error';
    toast('Serveur non joint : ' + where + '. Vérifie le wifi et l’adresse.');
    return false;
  } finally {
    if (isParentOpen()) renderParent();
  }
}

function publicSettings() {
  return {
    on: settings.on,
    daily: settings.daily,
    weekly: settings.weekly,
    rewardSec: settings.rewardSec,
    pauseSec: settings.pauseSec,
    playCost: settings.playCost,
    traceCover: settings.traceCover,
    traceZones: settings.traceZones,
    windows: settings.windows.map((w) => ({ on: w.on, from: w.from, to: w.to }))
  };
}

async function apiFetch(pathname, opts) {
  const o = Object.assign({ cache: 'no-store' }, opts);
  /* l'en-tête JSON seulement quand il y a un corps : la lecture reste simple
     (aucune demande d'autorisation préalable) depuis la copie sur la tablette */
  o.headers = Object.assign({}, o.headers);
  if (o.body) o.headers['Content-Type'] = 'application/json';
  const res = NATIVE ? await NATIVE.fetch(pathname, o) : await fetch(pathname, o);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

let pushTimer = null;
let lastUsagePush = 0;

function syncSettingsSoon() {
  if (!sync.code || applyingRemote) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushSettings(); }, 600);
}

async function pushSettings() {
  if (!canSync()) return false;
  try {
    const at = Date.now();
    await apiFetch(apiUrl('/api/family/' + sync.code), {
      method: 'PATCH',
      body: JSON.stringify({ settings: publicSettings(), settingsAt: at })
    });
    sync.appliedAt = Math.max(sync.appliedAt, at);
    sync.lastPushAt = Date.now();
    sync.status = 'ok';
    saveSync();
    if (isParentOpen()) renderParent();
    return true;
  } catch (e) {
    sync.status = 'error';
    if (isParentOpen()) renderParent();
    return false;
  }
}

async function pushUsage(force) {
  if (!canSync()) return false;
  if (!force && Date.now() - lastUsagePush < 45000) return false;
  lastUsagePush = Date.now();
  try {
    await apiFetch(apiUrl('/api/family/' + sync.code), {
      method: 'PATCH',
      body: JSON.stringify({ usage: ppUsage(), usageAt: Date.now() })
    });
    sync.status = 'ok';
    saveSync();
    return true;
  } catch (e) {
    sync.status = 'error';
    return false;
  }
}

let applyingRemote = false;

function applyRemoteSettings(doc) {
  if (!doc || !doc.settings) return false;
  const at = Number(doc.settingsAt) || 0;
  if (at <= sync.appliedAt) return false;

  const r = doc.settings;
  applyingRemote = true;
  settings.on = !!r.on;
  settings.daily = clampMin(r.daily);
  settings.weekly = clampMin(r.weekly);
  if (r.rewardSec !== undefined) settings.rewardSec = clampReward(r.rewardSec);
  if (r.pauseSec !== undefined) settings.pauseSec = clampPause(r.pauseSec);
  if (r.playCost !== undefined) settings.playCost = clampPlayCost(r.playCost);
  settings.traceCover = clampPct(r.traceCover, settings.traceCover);
  settings.traceZones = clampPct(r.traceZones, settings.traceZones);
  if (Array.isArray(r.windows) && r.windows.length) {
    settings.windows = settings.windows.map((w, i) => {
      const n = r.windows[i];
      if (!n) return w;
      return {
        on: !!n.on,
        from: isTime(n.from) ? n.from : w.from,
        to: isTime(n.to) ? n.to : w.to
      };
    });
  }
  ppSave();
  applyingRemote = false;

  sync.appliedAt = at;
  saveSync();
  updateInfo();
  if (isParentOpen()) renderParent();
  tick();
  return true;
}

/* le temps gagné sur un téléphone arrive aussi sur le second téléphone :
   on garde le plus grand des deux, comme le fait le serveur. */
function applyRemoteBonus(remote) {
  if (!remote || typeof remote !== 'object') return false;
  const u = ppUsage();
  let changed = false;
  if (remote.day === u.day) {
    const b = Math.min(BONUS_DAY_MAX, Math.max(0, Math.round(Number(remote.bonusDay) || 0)));
    if (b > u.bonusDay) { u.bonusDay = b; changed = true; }
  }
  if (remote.week === u.week) {
    const b = Math.max(0, Math.round(Number(remote.bonusWeek) || 0));
    if (b > u.bonusWeek) { u.bonusWeek = b; changed = true; }
  }
  if (!changed) return false;
  try { localStorage.setItem(PP_USAGE, JSON.stringify(u)); } catch (e) { /* ignore */ }
  updateInfo();
  tick();
  return true;
}

async function pull(manual) {
  if (!canSync()) return false;
  try {
    const doc = await apiFetch(apiUrl('/api/family/' + sync.code));
    sync.lastPullAt = Date.now();
    sync.status = 'ok';
    if (doc.usage && isDate(doc.usage.day)) {
      sync.remoteUsage = doc.usage;
      applyRemoteBonus(doc.usage);
    }
    saveSync();
    const changed = applyRemoteSettings(doc);
    if (changed) toast('Réglages mis à jour par le parent.');
    if (manual) {
      if (isParentOpen()) renderParent();
      toast(changed ? 'Nouveaux réglages reçus.' : 'Réglages déjà à jour.');
    }
    return true;
  } catch (e) {
    sync.status = 'error';
    if (manual) toast('Serveur injoignable.');
    if (isParentOpen()) renderParent();
    return false;
  }
}

/* ------------------------ contenu du serveur ------------------------ */
/* Le fichier content.json du serveur remplace les listes du jeu. La copie
   reçue reste sur l'appareil et sert quand le wifi est coupé. */

const PP_CONTENT = 'pp_content_v1';
let lastContentPull = 0;
let contentBusy = false;

function readContentCache() {
  let c = {};
  try { c = JSON.parse(localStorage.getItem(PP_CONTENT) || '{}') || {}; } catch (e) { c = {}; }
  return { at: Number(c.at) || 0, pack: c.pack && typeof c.pack === 'object' ? c.pack : null };
}

function saveContentCache(pack) {
  try { localStorage.setItem(PP_CONTENT, JSON.stringify({ at: Date.now(), pack })); } catch (e) { /* ignore */ }
}

const cleanText = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function uniqBy(list, key) {
  const seen = new Set();
  return list.filter((x) => {
    const k = key(x);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function cleanContent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  if (Array.isArray(raw.lettres)) {
    out.lettres = uniqBy(raw.lettres.slice(0, 64).map((x) => ({
      l: cleanText(x && x.l, 2),
      name: cleanText(x && x.name, 20),
      word: cleanText(x && x.word, 30),
      emoji: cleanText(x && x.emoji, 8)
    })).filter((x) => x.l && x.name && x.word), (x) => x.l);
  }
  if (Array.isArray(raw.mots)) {
    out.mots = uniqBy(raw.mots.slice(0, 200).map((x) => ({
      w: cleanText(x && x.w, 20),
      parts: Array.isArray(x && x.parts) ? x.parts.slice(0, 6).map((p) => cleanText(p, 6)).filter(Boolean) : [],
      emoji: cleanText(x && x.emoji, 8)
    })).filter((x) => x.w && x.parts.length >= 2), (x) => x.w);
  }
  if (Array.isArray(raw.objets)) {
    out.objets = uniqBy(raw.objets.slice(0, 60).map((x) => ({
      emoji: cleanText(x && x.emoji, 8),
      one: cleanText(x && x.one, 20),
      many: cleanText(x && x.many, 20)
    })).filter((x) => x.emoji && x.one && x.many), (x) => x.emoji);
  }
  if (Array.isArray(raw.questions)) {
    out.questions = uniqBy(raw.questions.slice(0, 40).map((x) => ({
      word: cleanText(x && x.word, 20),
      article: cleanText(x && x.article, 4) === 'une' ? 'une' : 'un',
      emoji: cleanText(x && x.emoji, 8),
      image: cleanText(x && x.image, 200),
      shape: cleanText(x && x.shape, 10),
      brand: cleanText(x && x.brand, 12),
      color: cleanText(x && x.color, 12),
      hex: /^#[0-9a-f]{6}$/i.test(String((x && x.hex) || '')) ? x.hex : '#3f9bff',
      beside: cleanText(x && x.beside, 20),
      besideEmoji: cleanText(x && x.besideEmoji, 8),
      inside: cleanText(x && x.inside, 20),
      insideEmoji: cleanText(x && x.insideEmoji, 8)
    })).filter((x) => x.word && x.brand && x.color && x.beside && x.inside), (x) => x.word);
  }
  return out;
}

async function pullContent(manual) {
  if (contentBusy) return false;
  if (!canGetContent()) {
    if (manual) toast('Indique d’abord l’adresse du serveur.');
    return false;
  }
  if (navigator.onLine === false) {
    if (manual) toast('Pas de wifi. Le jeu garde le contenu déjà reçu.');
    return false;
  }
  contentBusy = true;
  try {
    const res = NATIVE
      ? await NATIVE.fetch(apiUrl('/content.json'), {})
      : await fetch(apiUrl('/content.json'), { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const pack = cleanContent(await res.json());
    if (!pack) throw new Error('contenu illisible');
    saveContentCache(pack);
    lastContentPull = Date.now();
    if (typeof window.applyGameContent === 'function') window.applyGameContent(pack);
    if (manual) toast('Contenu reçu.');
    return true;
  } catch (e) {
    if (manual) toast('Contenu non reçu. Vérifie l’adresse du serveur et le wifi.');
    return false;
  } finally {
    contentBusy = false;
    if (isParentOpen()) renderParent();
  }
}

function syncTick() {
  if (!document.hidden && canGetContent() && Date.now() - lastContentPull > 600000) pullContent(false);
  if (!canSync()) return;
  if (!document.hidden) {
    if (Date.now() - sync.lastPullAt > 60000) pull(false);
    if (settings.on && Date.now() - lastUsagePush > 60000) pushUsage();
  }
}

async function createFamily() {
  try {
    const doc = await apiFetch(apiUrl('/api/family'), { method: 'POST', body: '{}' });
    sync.code = doc.code;
    sync.appliedAt = 0;
    sync.lastPullAt = 0;
    sync.lastPushAt = 0;
    saveSync();
    await pushSettings();
    await pushUsage(true);
    renderParent();
    toast('Famille créée. Code : ' + doc.code);
  } catch (e) {
    toast('Serveur injoignable. Vérifie l’adresse et le wifi.');
  }
}

async function joinFamily(rawCode) {
  const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (code.length !== 6) { toast('Le code doit avoir 6 caractères.'); return; }
  try {
    const doc = await apiFetch(apiUrl('/api/family/' + code));
    sync.code = code;
    sync.appliedAt = 0;
    saveSync();
    const applied = applyRemoteSettings(doc);
    if (!applied) await pushSettings();
    await pushUsage(true);
    renderParent();
    toast(applied ? 'Code accepté. Réglages reçus.' : 'Code accepté.');
  } catch (e) {
    toast('Code inconnu ou serveur injoignable.');
  }
}

function leaveFamily() {
  if (!window.confirm('Déconnecter ce téléphone de la famille ? Les réglages restent sur ce téléphone.')) return;
  sync.code = '';
  sync.appliedAt = 0;
  sync.remoteUsage = null;
  saveSync();
  renderParent();
  toast('Famille déconnectée.');
}

const isParentOpen = () => $('#screen-parent').classList.contains('is-active');

/* ----------------------------- code PIN ----------------------------- */

let pinSubmit = null;
let pinErrors = 0;        // cinq erreurs : une minute d'attente
let pinWaitUntil = 0;

function openPin(title, msg, onSubmit) {
  $('#pinTitle').textContent = title;
  $('#pinMsg').textContent = msg;
  $('#pinError').textContent = '';
  $('#pinInput').value = '';
  $('#pinModal').hidden = false;
  pinSubmit = onSubmit;
  setTimeout(() => { try { $('#pinInput').focus(); } catch (e) {} }, 60);
}

function closePin() {
  $('#pinModal').hidden = true;
  pinSubmit = null;
  $('#pinInput').value = '';
  $('#pinError').textContent = '';
}

function submitPin() {
  const v = $('#pinInput').value.replace(/\D/g, '');
  if (v.length !== 4) {
    $('#pinError').textContent = 'Le code doit avoir 4 chiffres.';
    return;
  }
  if (typeof pinSubmit !== 'function') { closePin(); return; }
  const res = pinSubmit(v);
  if (res === false) return;
  closePin();
}

function requirePin(then) {
  if (!settings.pin) { then(); return; }
  openPin('Espace parent', 'Entre ton code à 4 chiffres.', (v) => {
    if (Date.now() < pinWaitUntil) {
      $('#pinError').textContent = `Trop d’essais. Attends ${Math.ceil((pinWaitUntil - Date.now()) / 1000)} s.`;
      return false;
    }
    if (hashPin(v) !== settings.pin) {
      pinErrors++;
      if (pinErrors >= 5) { pinErrors = 0; pinWaitUntil = Date.now() + 60000; }
      $('#pinError').textContent = 'Code incorrect.';
      $('#pinInput').value = '';
      return false;
    }
    pinErrors = 0;
    then();
  });
}

function createPinFlow(done) {
  let first = '';
  openPin('Espace parent', 'Choisis un code à 4 chiffres. Note-le bien.', (v) => {
    first = v;
    closePin();
    setTimeout(() => {
      openPin('Espace parent', 'Répète le même code.', (v2) => {
        if (v2 !== first) {
          closePin();
          setTimeout(() => {
            toast('Les deux codes ne sont pas pareils. Recommence.');
            createPinFlow(done);
          }, 80);
          return false;
        }
        settings.pin = hashPin(v2);
        ppSave();
        if (NATIVE) NATIVE.call('setPin', { hash: settings.pin });
        toast('Code parent enregistré. 🔒');
        done();
      });
    }, 120);
    return false;
  });
}

/* -------------------------- espace parent -------------------------- */

function showParent() {
  hideLock();
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('is-active'));
  $('#screen-parent').classList.add('is-active');
  $('#btnHome').hidden = false;
  renderParent();
  window.scrollTo(0, 0);
}

function openParent() {
  if (!settings.pin) {
    createPinFlow(showParent);
    return;
  }
  requirePin(showParent);
}

function pCard(...kids) {
  return el('div', { class: 'p-card' }, ...kids);
}

function pSwitch(on, onChange, label) {
  const b = el('button', {
    class: 'p-switch' + (on ? ' on' : ''),
    type: 'button',
    role: 'switch',
    'aria-checked': on ? 'true' : 'false',
    'aria-label': label || 'Activer'
  });
  b.addEventListener('click', () => {
    audio();
    sfx.tap();
    onChange(!on);
  });
  return b;
}

function minutesRow(label, sub, value, onChange) {
  return pCard(
    el('div', {},
      el('div', { class: 'p-label', text: label }),
      el('p', { class: 'p-sub', text: sub })
    ),
    el('div', { class: 'p-stepper' },
      el('button', { class: 'p-step', type: 'button', 'aria-label': 'Moins 15 minutes', onclick: () => onChange(clampMin(value() - 15)) }, '−'),
      el('div', { class: 'p-value', text: value() > 0 ? formatMin(value()) : 'Illimité' }),
      el('button', { class: 'p-step', type: 'button', 'aria-label': 'Plus 15 minutes', onclick: () => onChange(clampMin(value() + 15)) }, '+')
    ),
    el('div', { class: 'p-chips' },
      ...[0, 15, 30, 45, 60, 120].map((m) => el('button', {
        class: 'p-chip' + (value() === m ? ' on' : ''),
        type: 'button',
        onclick: () => onChange(m)
      }, m ? formatMin(m) : 'Illimité'))
    )
  );
}

function rewardRow(refresh) {
  const values = [0, 30, 60, 300, 600, 1800];
  const set = (v) => { settings.rewardSec = clampReward(v); refresh(); };
  const gained = ppUsage().bonusDay;

  return pCard(
    el('div', {},
      el('div', { class: 'p-label', text: 'Temps gagné par bonne réponse' }),
      el('p', { class: 'p-sub', text: 'Chaque bonne réponse ajoute ce temps au temps du jour. L’enfant peut gagner 30 minutes au plus par jour.' })
    ),
    el('div', { class: 'p-stepper' },
      el('button', { class: 'p-step', type: 'button', 'aria-label': 'Moins 30 secondes', onclick: () => set(settings.rewardSec - 30) }, '−'),
      el('div', { class: 'p-value', text: settings.rewardSec ? ppFormatBonus(settings.rewardSec) : 'Arrêté' }),
      el('button', { class: 'p-step', type: 'button', 'aria-label': 'Plus 30 secondes', onclick: () => set(settings.rewardSec + 30) }, '+')
    ),
    el('div', { class: 'p-chips' },
      ...values.map((s) => el('button', {
        class: 'p-chip' + (settings.rewardSec === s ? ' on' : ''),
        type: 'button',
        onclick: () => set(s)
      }, s ? ppFormatBonus(s) : 'Arrêté'))
    ),
    el('p', {
      class: 'p-note',
      text: gained > 0
        ? `Temps gagné aujourd’hui : ${ppFormatBonus(gained)} sur 30 min.`
        : 'Temps gagné aujourd’hui : rien pour le moment. Il faut activer le contrôle parental.'
    })
  );
}

function pctBlock(label, sub, value, onChange) {
  return el('div', { class: 'p-time-row' },
    el('div', {},
      el('div', { class: 'p-label', text: label }),
      el('p', { class: 'p-sub', text: sub })
    ),
    el('div', { class: 'p-stepper' },
      el('button', { class: 'p-step', type: 'button', 'aria-label': 'Moins 10 pour cent', onclick: () => onChange(clampPct(value() - 0.1, value())) }, '−'),
      el('div', { class: 'p-value', text: Math.round(value() * 100) + ' %' }),
      el('button', { class: 'p-step', type: 'button', 'aria-label': 'Plus 10 pour cent', onclick: () => onChange(clampPct(value() + 0.1, value())) }, '+')
    ),
    el('div', { class: 'p-chips' },
      ...[0.5, 0.7, 0.9, 1].map((m) => el('button', {
        class: 'p-chip' + (Math.abs(value() - m) < 0.001 ? ' on' : ''),
        type: 'button',
        onclick: () => onChange(m)
      }, Math.round(m * 100) + ' %'))
    )
  );
}

function pauseRow(refresh) {
  const values = [0, 10, 30, 60, 120];
  const set = (v) => { settings.pauseSec = clampPause(v); refresh(); };
  return pCard(
    el('div', {},
      el('div', { class: 'p-label', text: 'Pause après des erreurs' }),
      el('p', { class: 'p-sub', text: 'Quand l’enfant enchaîne les erreurs, le jeu s’arrête un moment. Choisis la durée de la pause : de 10 secondes à 2 minutes. Arrêtée : pas de pause.' })
    ),
    el('div', { class: 'p-stepper' },
      el('button', { class: 'p-step', type: 'button', 'aria-label': 'Pause plus courte', onclick: () => set(settings.pauseSec - 10) }, '−'),
      el('div', { class: 'p-value', text: settings.pauseSec ? ppFormatBonus(settings.pauseSec) : 'Arrêtée' }),
      el('button', { class: 'p-step', type: 'button', 'aria-label': 'Pause plus longue', onclick: () => set(settings.pauseSec + 10) }, '+')
    ),
    el('div', { class: 'p-chips' },
      ...values.map((s) => el('button', {
        class: 'p-chip' + (settings.pauseSec === s ? ' on' : ''),
        type: 'button',
        onclick: () => set(s)
      }, s ? ppFormatBonus(s) : 'Arrêtée'))
    )
  );
}

function playCostRow(refresh) {
  const values = [0, 10, 20, 30, 50, 100];
  const set = (v) => { settings.playCost = clampPlayCost(v); refresh(); };
  const pts = typeof pointsTotal === 'function' ? pointsTotal() : 0;
  return pCard(
    el('div', {},
      el('div', { class: 'p-label', text: 'Points pour un jeu surprise' }),
      el('p', { class: 'p-sub', text: 'L’enfant gagne 1 point par bonne réponse. Avec assez de points, il peut ouvrir un jeu surprise (2248, casse-briques, grenouille). Choisis le nombre de points nécessaires. 0 : gratuit.' })
    ),
    el('div', { class: 'p-stepper' },
      el('button', { class: 'p-step', type: 'button', 'aria-label': 'Moins 5 points', onclick: () => set(settings.playCost - 5) }, '−'),
      el('div', { class: 'p-value', text: settings.playCost ? settings.playCost + ' points' : 'Gratuit' }),
      el('button', { class: 'p-step', type: 'button', 'aria-label': 'Plus 5 points', onclick: () => set(settings.playCost + 5) }, '+')
    ),
    el('div', { class: 'p-chips' },
      ...values.map((s) => el('button', {
        class: 'p-chip' + (settings.playCost === s ? ' on' : ''),
        type: 'button',
        onclick: () => set(s)
      }, s ? s + ' pts' : 'Gratuit'))
    ),
    el('p', { class: 'p-note', text: `Points de l’enfant sur cet appareil : ${pts} 🎟️.` })
  );
}

/* revient au fichier d'origine quand une mise à jour reçue ne démarre pas */
function resetUpdate() {
  if (!window.ppUpdate || typeof window.ppUpdate.reset !== 'function') {
    toast('Le jeu tourne déjà sur le fichier d’origine.');
    return;
  }
  if (!window.confirm('Revenir au fichier d’origine ? La copie reçue du serveur sera effacée et le jeu va redémarrer.')) return;
  window.ppUpdate.reset();
}

function renderParent() {
  const box = $('#parentBody');
  box.innerHTML = '';

  const refresh = () => {
    ppSave();
    renderParent();
    updateInfo();
    tick();
  };

  /* 1 — interrupteur principal */
  box.append(pCard(
    el('div', { class: 'p-row' },
      el('div', {},
        el('div', { class: 'p-label', text: 'Contrôle parental' }),
        el('p', {
          class: 'p-sub',
          text: settings.on
            ? 'Activé. Le temps de jeu et les horaires sont appliqués.'
            : 'Désactivé. Le jeu reste ouvert sans limite.'
        })
      ),
      pSwitch(settings.on, (v) => { settings.on = v; refresh(); }, 'Activer le contrôle parental')
    )
  ));

  /* 2 — temps par jour */
  box.append(minutesRow(
    'Temps de jeu par jour',
    `Déjà utilisé aujourd’hui : ${formatMin(usedToday())}.`,
    () => settings.daily,
    (m) => { settings.daily = m; refresh(); }
  ));

  /* 3 — temps par semaine */
  box.append(minutesRow(
    'Temps de jeu par semaine',
    `Déjà utilisé cette semaine : ${formatMin(usedMinutes())}.`,
    () => settings.weekly,
    (m) => { settings.weekly = m; refresh(); }
  ));

  /* 3 bis — temps gagné par bonne réponse */
  box.append(rewardRow(refresh));

  /* 3 ter — pause après des erreurs */
  box.append(pauseRow(refresh));

  /* 3 quater — points pour un jeu surprise */
  box.append(playCostRow(refresh));

  /* 3 quinquies — tablette et applications à débloquer */
  renderTabletCards(box);

  /* 4 — horaires de coupure */
  const rows = settings.windows.map((w, i) => {
    const row = el('div', { class: 'p-time-row' });

    row.append(el('div', { class: 'p-row' },
      el('div', { class: 'p-label', text: i === 0 ? 'Coupure du soir et de la nuit' : 'Deuxième coupure (facultatif)' }),
      pSwitch(w.on, (v) => { w.on = v; refresh(); }, 'Activer la coupure')
    ));

    const fromIn = el('input', { type: 'time', value: w.from, 'aria-label': 'Début de la coupure' });
    const toIn = el('input', { type: 'time', value: w.to, 'aria-label': 'Fin de la coupure' });
    fromIn.addEventListener('change', () => {
      if (isTime(fromIn.value)) { w.from = fromIn.value; ppSave(); tick(); }
    });
    toIn.addEventListener('change', () => {
      if (isTime(toIn.value)) { w.to = toIn.value; ppSave(); tick(); }
    });

    row.append(el('div', { class: 'p-times' },
      el('label', { class: 'p-time' }, 'De', fromIn),
      el('label', { class: 'p-time' }, 'à', toIn)
    ));
    return row;
  });

  box.append(pCard(
    el('div', {},
      el('div', { class: 'p-label', text: 'Horaires de coupure' }),
      el('p', { class: 'p-sub', text: 'Le jeu se bloque pendant ces plages, chaque jour.' })
    ),
    el('div', { class: 'p-times' }, ...rows),
    el('p', { class: 'p-note', text: 'Exemple : de 20 h 30 à 7 h 00 bloque la soirée et la nuit. Une plage peut passer minuit.' })
  ));

  /* 5 — réglages du tracé des lettres */
  box.append(pCard(
    el('div', {},
      el('div', { class: 'p-label', text: 'Tracé des lettres' }),
      el('p', { class: 'p-sub', text: 'Réglages du jeu « Écrire ». Monte ces chiffres si le jeu valide trop tôt, baisse-les s’il est trop dur. Ils se copient sur le téléphone de l’enfant par le code de famille.' })
    ),
    pctBlock('Part de la lettre', 'Part de la lettre à toucher avant le « Bravo ».', () => settings.traceCover, (v) => { settings.traceCover = v; refresh(); }),
    pctBlock('Zones de la lettre', 'Part des zones de la lettre à toucher (découpage en 3 × 3).', () => settings.traceZones, (v) => { settings.traceZones = v; refresh(); })
  ));

  /* 6 — synchronisation */
  box.append(syncCard());
  box.append(contentCard());

  /* 7 — version du jeu et retour au fichier d'origine */
  const update = window.ppUpdate && typeof window.ppUpdate.reset === 'function' ? window.ppUpdate : null;
  const copyInfo = update && typeof update.copy === 'function' ? update.copy() : null;
  const skipped = update && typeof update.skipped === 'function' ? update.skipped() : '';

  box.append(pCard(
    el('div', { class: 'p-label', text: 'Version du jeu' }),
    el('p', {
      class: 'p-sub',
      text: 'Compare ce numéro sur les deux téléphones. S’il ne change pas après une mise à jour, ferme et rouvre le jeu.'
    }),
    el('div', { class: 'p-version', text: 'v' + (typeof GAME_VERSION === 'string' ? GAME_VERSION : '?') }),
    el('p', {
      class: 'p-sub',
      text: copyInfo
        ? `Mise à jour reçue du serveur : v${copyInfo.version}, ${ago(copyInfo.at)}.`
        : 'Aucune mise à jour reçue : le jeu tourne sur le fichier d’origine.'
    }),
    skipped
      ? el('p', { class: 'p-sub', text: `La version ${skipped} n’a pas été gardée : le jeu est revenu au fichier d’origine. Il la reprendra seulement si le serveur en propose une plus récente.` })
      : null,
    el('button', {
      class: 'btn btn-ghost btn-small',
      type: 'button',
      onclick: resetUpdate
    }, '↩️ Revenir au fichier d’origine')
  ));

  /* 8 — actions */
  box.append(pCard(
    el('div', { class: 'p-actions' },
      el('button', {
        class: 'btn btn-yellow btn-small',
        type: 'button',
        onclick: () => {
          if (!window.confirm('Remettre à zéro le temps utilisé aujourd’hui et cette semaine ?')) return;
          ppResetWeek();
          pushUsage(true);
          renderParent();
          updateInfo();
          tick();
          toast('Temps remis à zéro.');
        }
      }, '♻️ Remettre le temps à zéro'),
      el('button', {
        class: 'btn btn-green btn-small',
        type: 'button',
        onclick: () => {
          settings.pausedUntil = Date.now() + 10 * 60 * 1000;
          ppSave();
          hideLock();
          renderParent();
          toast('Jeu autorisé pendant 10 minutes.');
        }
      }, '▶️ Autoriser 10 minutes'),
      el('button', {
        class: 'btn btn-ghost btn-small',
        type: 'button',
        onclick: () => createPinFlow(renderParent)
      }, settings.pin ? '🔑 Changer le code' : '🔑 Créer un code'),
      el('button', {
        class: 'btn btn-ghost btn-small',
        type: 'button',
        onclick: goHome
      }, '✅ Terminé')
    ),
    el('p', { class: 'p-note', text: NATIVE
      ? 'Le code parent protège cet espace et le verrouillage. Si tu l’oublies, efface-le depuis l’addon Home Assistant (page « Tablettes »).'
      : 'Le code parent protège cet espace. Si tu l’oublies, il faut effacer les données du site dans Chrome (les étoiles sont effacées aussi).' })
  ));
}

function serverRow() {
  const input = el('input', {
    class: 'p-input',
    type: 'url',
    inputmode: 'url',
    autocomplete: 'off',
    placeholder: 'http://192.168.1.10:3100',
    'aria-label': 'Adresse du serveur',
    value: shownServer()
  });
  return el('div', {},
    el('div', { class: 'p-label', text: 'Serveur de la maison' }),
    el('p', { class: 'p-sub', text: 'Adresse de Home Assistant, par exemple http://192.168.1.10:3100. À remplir quand le jeu est copié sur la tablette. Laisse vide si le jeu s’ouvre depuis cette adresse.' }),
    el('div', { class: 'p-join' },
      input,
      el('button', {
        class: 'btn btn-ghost btn-small',
        type: 'button',
        onclick: () => {
          const ok = saveServer(input.value);
          renderParent();
          toast(ok
            ? (shownServer() ? 'Adresse enregistrée : ' + shownServer() : 'Adresse effacée.')
            : 'Adresse non valide. Exemple : http://192.168.1.10:3100');
        }
      }, 'Enregistrer')
    ),
    el('div', { class: 'p-actions' },
      el('button', {
        class: 'btn btn-green btn-small',
        type: 'button',
        onclick: () => {
          const raw = input.value.trim();
          if (raw && !saveServer(raw)) {
            toast('Adresse non valide. Exemple : http://192.168.1.10:3100');
            return;
          }
          testServer();
        }
      }, '🔌 Tester le serveur')
    )
  );
}

function contentCard() {
  const c = readContentCache();
  return pCard(
    el('div', {},
      el('div', { class: 'p-label', text: 'Contenu du jeu' }),
      el('p', { class: 'p-sub', text: 'Les lettres, les mots et les objets à compter viennent du fichier content.json du serveur. Le jeu les garde quand le wifi est coupé.' })
    ),
    el('p', { class: 'p-sub', text: c.at ? `Contenu reçu ${ago(c.at)}.` : 'Contenu d’origine du jeu : rien reçu pour l’instant.' }),
    el('div', { class: 'p-actions' },
      el('button', { class: 'btn btn-green btn-small', type: 'button', onclick: () => pullContent(true) }, '⬇️ Recevoir le contenu')
    )
  );
}

function syncCard() {
  if (!sync.code) {
    const input = el('input', {
      class: 'p-input',
      type: 'text',
      inputmode: 'text',
      autocapitalize: 'characters',
      autocomplete: 'off',
      maxlength: '6',
      placeholder: 'Code à 6 signes',
      'aria-label': 'Code de famille'
    });
    input.addEventListener('input', () => {
      input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    });

    return pCard(
      serverRow(),
      el('div', {},
        el('div', { class: 'p-label', text: 'Contrôler depuis mon téléphone' }),
        el('p', { class: 'p-sub', text: 'Crée une famille sur un téléphone. Entre le code sur le second téléphone. Les limites et les horaires se copient tout seuls.' })
      ),
      el('button', {
        class: 'btn btn-small',
        type: 'button',
        onclick: createFamily
      }, '👨‍👩‍👧 Créer une famille'),
      el('div', { class: 'p-join' },
        input,
        el('button', {
          class: 'btn btn-ghost btn-small',
          type: 'button',
          onclick: () => joinFamily(input.value)
        }, 'Rejoindre')
      ),
      el('p', { class: 'p-note', text: 'Le code relie les deux téléphones. Ne le montre pas à ton enfant. Le code parent (4 chiffres) reste sur chaque téléphone.' })
    );
  }

  const statusText = navigator.onLine === false
    ? '📴 Pas de wifi. Le jeu marche avec les réglages de ce téléphone.'
    : sync.status === 'error'
      ? '⚠️ Serveur injoignable. Les réglages de ce téléphone restent actifs.'
      : `✅ Dernier échange ${ago(sync.lastPullAt || sync.lastPushAt)}.`;

  const remote = sync.remoteUsage;
  const remoteBonus = remote ? Math.max(0, Math.round(Number(remote.bonusDay) || 0)) : 0;
  const remoteText = remote && isDate(remote.day)
    ? `Téléphone de l’enfant : ${formatMin(Math.floor(remote.daySec / 60))} aujourd’hui` +
      (remoteBonus > 0 ? ` (dont ${ppFormatBonus(remoteBonus)} gagnées)` : '') +
      `, ${formatMin(Math.floor(remote.sec / 60))} cette semaine.`
    : 'Temps de l’enfant : pas encore reçu.';

  return pCard(
    serverRow(),
    el('div', {},
      el('div', { class: 'p-label', text: 'Code de famille' }),
      el('div', { class: 'p-code', text: sync.code })
    ),
    el('p', { class: 'p-sub', text: statusText }),
    el('p', { class: 'p-sub', text: remoteText }),
    el('div', { class: 'p-actions' },
      el('button', {
        class: 'btn btn-green btn-small',
        type: 'button',
        onclick: async () => {
          const ok = await pushSettings();
          await pushUsage(true);
          renderParent();
          toast(ok ? 'Réglages envoyés.' : 'Envoi impossible.');
        }
      }, '🔄 Envoyer les réglages'),
      el('button', {
        class: 'btn btn-ghost btn-small',
        type: 'button',
        onclick: () => pull(true)
      }, '⬇️ Recevoir'),
      el('button', {
        class: 'btn btn-ghost btn-small',
        type: 'button',
        onclick: leaveFamily
      }, 'Quitter la famille')
    ),
    el('p', { class: 'p-note', text: 'Les deux téléphones doivent joindre le même serveur : indique son adresse ci-dessus quand le jeu est copié sur la tablette.' })
  );
}

/* ---------------------------- démarrage ---------------------------- */

$('#btnParent').addEventListener('click', openParent);
$('#btnParentTop').addEventListener('click', openParent);
$('#lockParentBtn').addEventListener('click', openParent);
$('#pinCancel').addEventListener('click', closePin);
$('#pinOk').addEventListener('click', submitPin);
$('#pinInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') submitPin(); });
$('#pinInput').addEventListener('input', () => {
  const i = $('#pinInput');
  i.value = i.value.replace(/\D/g, '').slice(0, 4);
});

$('#lockMascot').append(heroEl('lettres'));

document.addEventListener('visibilitychange', () => {
  lastTick = Date.now();
  if (!document.hidden) {
    tick();
    if (canSync()) pull(false);
    if (canGetContent()) pullContent(false);
  }
});

window.addEventListener('online', () => {
  if (canSync()) { pull(false); pushUsage(true); }
  if (canGetContent()) pullContent(false);
  if (isParentOpen()) renderParent();
});

window.addEventListener('offline', () => {
  sync.status = 'idle';
  if (isParentOpen()) renderParent();
});

/* le contenu reçu la dernière fois sert tout de suite, même sans wifi */
const cachedContent = readContentCache();
if (cachedContent.pack && typeof window.applyGameContent === 'function') {
  window.applyGameContent(cachedContent.pack);
}

updateInfo();
tick();
setInterval(tick, 5000);

if (canSync()) pull(false);
if (canGetContent()) pullContent(false);
