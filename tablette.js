'use strict';

/* =====================================================================
   TABLETTE — application Android « Petits Héros »
   - applications de la tablette ouvertes avec des points, pour un temps choisi
   - jeux ajoutés depuis l'addon Home Assistant (dossier « jeux »)
   - images choisies par le parent (dossier « images »)
   Dans un navigateur, window.PPN n'existe pas : seuls les jeux ajoutés
   et les images restent actifs.
   ===================================================================== */

const APP_MIN = 5;
const APP_MAX = 120;
const APPS_COUNT_KEY = 'pp_apps_count_v1';   // le temps des applications compte dans le temps de jeu

let rewardApps = [];
let kioskState = {};

function loadRewardApps() {
  if (!NATIVE) return;
  const list = NATIVE.call('apps');
  rewardApps = Array.isArray(list) ? list : [];
}

function appsCount() {
  try { return localStorage.getItem(APPS_COUNT_KEY) === '1'; } catch (e) { return false; }
}

/* secondes possibles avant la prochaine coupure (ou la fin du temps de jeu) */
function secondsBeforeBlock() {
  const DAY = 86400;
  if (!settings.on) return DAY;
  const now = new Date();
  let left = DAY;
  const at = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const paused = Math.max(0, Math.round((settings.pausedUntil - Date.now()) / 1000));
  settings.windows.forEach((w) => {
    if (!w.on || w.from === w.to) return;
    if (inWindow(now, w)) { left = Math.min(left, paused); return; }
    const [h, m] = w.from.split(':').map(Number);
    left = Math.min(left, Math.max((h * 3600 + m * 60 - at + DAY) % DAY, paused));
  });
  if (appsCount()) {
    const u = ppUsage();
    if (settings.daily > 0) left = Math.min(left, Math.max(paused, settings.daily * 60 + u.bonusDay - u.daySec));
    if (settings.weekly > 0) left = Math.min(left, Math.max(paused, settings.weekly * 60 + u.bonusWeek - u.sec));
  }
  return Math.max(0, Math.floor(left));
}

function openRewardApp(a) {
  sfx.tap();
  const limit = secondsBeforeBlock();
  if (limit < 60) {
    toast('C’est bientôt l’heure de la pause. Garde tes points pour plus tard 🌙');
    speak('C’est bientôt l’heure de la pause. Garde tes points pour plus tard.');
    return;
  }
  const resume = a.left >= 5;
  const pts = pointsTotal();
  if (!resume && pts < a.cost) {
    const missing = a.cost - pts;
    toast(`Il te manque ${missing} point${missing > 1 ? 's' : ''} pour ouvrir ${a.label} 🎟️`);
    speak(`Il te manque ${missing} points. Réponds bien aux questions pour en gagner.`, 0.95);
    return;
  }
  if (!resume) setPointsTotal(pts - a.cost);
  stopSpeak();
  const res = NATIVE.call('startApp', { pkg: a.pkg, maxSec: limit });
  if (!res || !res.ok) {
    if (!resume) setPointsTotal(pts);          // rien ne s'est ouvert : points rendus
    toast((res && res.error) || 'Cette application ne s’ouvre pas.');
  }
  loadRewardApps();
  renderHome();
}

/* cartes des applications, à la suite des jeux surprise */
function renderRewardApps(box, pts) {
  rewardApps.forEach((a) => {
    const resume = a.left >= 5;
    const ok = resume || pts >= a.cost;
    box.append(
      el('button', {
        class: 'card fun-card' + (ok ? '' : ' locked'),
        style: '--cardc:#8fd3a8',
        type: 'button',
        onclick: () => openRewardApp(a)
      },
        a.icon ? el('img', { class: 'app-icon', alt: '', src: a.icon }) : el('span', { class: 'card-emoji', text: '📱' }),
        el('span', { class: 'card-title', text: a.label }),
        el('span', { class: 'card-desc', text: resume ? `Il te reste ${ppFormatBonus(a.left)}.` : `Pendant ${formatMin(a.minutes)}.` }),
        el('span', { class: 'card-tag', text: resume ? 'REPRENDRE' : ok ? 'OUVRIR' : '🔒 À DÉBLOQUER' }),
        el('span', { class: 'fun-cost', text: resume ? 'Déjà payé' : a.cost > 0 ? `🎟️ ${a.cost} points` : 'Gratuit' })
      )
    );
  });
}

/* ------------------------ espace parent ------------------------ */

function saveApp(a) {
  NATIVE.call('setApp', { pkg: a.pkg, minutes: a.minutes, cost: a.cost });
  loadRewardApps();
  renderParent();
}

function appStepper(label, value, less, more) {
  return el('div', { class: 'p-stepper' },
    el('button', { class: 'p-step', type: 'button', 'aria-label': 'Moins : ' + label, onclick: less }, '−'),
    el('div', { class: 'p-value', text: value }),
    el('button', { class: 'p-step', type: 'button', 'aria-label': 'Plus : ' + label, onclick: more }, '+')
  );
}

function appRow(a) {
  const minutes = (v) => { a.minutes = Math.max(APP_MIN, Math.min(APP_MAX, v)); saveApp(a); };
  const cost = (v) => { a.cost = Math.max(0, Math.min(PLAY_COST_MAX, v)); saveApp(a); };
  return el('div', { class: 'p-time-row' },
    el('div', { class: 'p-row' },
      el('div', { class: 'app-name' },
        a.icon ? el('img', { class: 'app-icon small', alt: '', src: a.icon }) : null,
        el('span', { class: 'p-label', text: a.label })
      ),
      el('button', {
        class: 'btn btn-ghost btn-small',
        type: 'button',
        onclick: () => {
          if (!window.confirm(`Retirer « ${a.label} » des applications à débloquer ?`)) return;
          NATIVE.call('removeApp', { pkg: a.pkg });
          loadRewardApps();
          renderParent();
        }
      }, 'Retirer')
    ),
    appStepper('durée', formatMin(a.minutes), () => minutes(a.minutes - 5), () => minutes(a.minutes + 5)),
    appStepper('points', a.cost ? a.cost + ' points' : 'Gratuit', () => cost(a.cost - 5), () => cost(a.cost + 5))
  );
}

function appPicker() {
  const list = el('div', { class: 'app-list' });
  const btn = el('button', {
    class: 'btn btn-green btn-small',
    type: 'button',
    onclick: () => {
      list.textContent = 'Lecture des applications…';
      setTimeout(() => {
        const known = rewardApps.map((a) => a.pkg);
        const all = (NATIVE.call('listApps') || []).filter((a) => known.indexOf(a.pkg) < 0);
        list.innerHTML = '';
        if (!all.length) list.textContent = 'Aucune autre application trouvée.';
        all.forEach((a) => list.append(
          el('button', {
            class: 'app-pick',
            type: 'button',
            onclick: () => {
              saveApp({ pkg: a.pkg, minutes: 15, cost: 20 });
              toast(a.label + ' ajoutée.');
            }
          }, a.icon ? el('img', { class: 'app-icon small', alt: '', src: a.icon }) : null, el('span', { text: a.label }))
        ));
      }, 30);
    }
  }, '➕ Ajouter une application');
  return el('div', {}, btn, list);
}

function renderTabletCards(box) {
  if (!NATIVE) return;
  kioskState = NATIVE.call('state') || {};
  box.append(pCard(
    el('div', {},
      el('div', { class: 'p-label', text: 'Tablette' }),
      el('p', { class: 'p-sub', text: kioskState.lock || '' }),
      el('p', { class: 'p-sub', text: `Application v${kioskState.appVersion || '?'}. ${kioskState.sync || ''}` })
    ),
    el('div', { class: 'p-actions' },
      el('button', { class: 'btn btn-small', type: 'button', onclick: () => NATIVE.call('openSetup') }, '⚙️ Verrouillage et réglages'),
      el('button', {
        class: 'btn btn-green btn-small',
        type: 'button',
        onclick: () => { toast('Recherche en cours…'); NATIVE.call('syncNow'); }
      }, '⬇️ Chercher les mises à jour')
    )
  ));

  box.append(pCard(
    el('div', {},
      el('div', { class: 'p-label', text: 'Applications à débloquer' }),
      el('p', { class: 'p-sub', text: 'L’enfant ouvre ces applications avec ses points, pour la durée choisie. À la fin du temps, la tablette revient au jeu. S’il revient plus tôt, le temps restant est gardé.' })
    ),
    ...rewardApps.map(appRow),
    appPicker(),
    el('div', { class: 'p-row' },
      el('div', {},
        el('div', { class: 'p-label', text: 'Compter ce temps dans le temps de jeu' }),
        el('p', { class: 'p-sub', text: appsCount() ? 'Oui : il est retiré du temps du jour et de la semaine.' : 'Non : c’est un temps en plus. Les horaires de coupure restent appliqués.' })
      ),
      pSwitch(appsCount(), (v) => {
        try { localStorage.setItem(APPS_COUNT_KEY, v ? '1' : '0'); } catch (e) { /* ignore */ }
        renderParent();
      }, 'Compter le temps des applications')
    )
  ));
}

/* ------------------- jeux et images du serveur ------------------- */

const EXTRA_POINTS_MAX = 20;       // points gagnés au plus dans une partie
const extraGames = [];

function makeExtraGame(x) {
  const id = 'ext-' + x.id;
  const fun = x.type !== 'educatif';
  let frame = null;
  let points = 0;
  let lastPoint = 0;

  function onMessage(e) {
    if (!frame || e.source !== frame.contentWindow) return;
    const d = e.data || {};
    if (d.petitsHeros === 'point' && !fun) {
      if (points >= EXTRA_POINTS_MAX || Date.now() - lastPoint < 800) return;
      points++;
      lastPoint = Date.now();
      sfx.good();
      addStars(1);
    } else if (d.petitsHeros === 'erreur' && !fun) {
      sfx.bad();
    } else if (d.petitsHeros === 'fin') {
      const total = Math.max(1, Math.min(10, Math.round(Number(d.total) || 5)));
      const score = Math.max(0, Math.round(Number(d.score) || 0));
      if (fun) { saveBest(id, score); return; }
      game.stop();
      endGame(Math.min(total, score), total);
    } else if (d.petitsHeros === 'parler') {
      speak(String(d.texte || '').slice(0, 300));
    } else if (d.petitsHeros === 'quitter') {
      goHome();
    }
  }

  const game = {
    id,
    title: x.titre,
    emoji: x.emoji || '🎮',
    color: /^#[0-9a-f]{6}$/i.test(x.couleur || '') ? x.couleur : '#4dd0e1',
    desc: x.description || '',
    tag: 'JOUER',
    start() {
      points = 0;
      const base = NATIVE ? NATIVE.gamesBase : './';
      frame = el('iframe', {
        class: 'ext-frame',
        title: x.titre,
        sandbox: 'allow-scripts allow-same-origin',
        allow: 'autoplay',
        src: `${base}jeux/${encodeURIComponent(x.id)}/index.html?v=${encodeURIComponent(x.version || '')}`
      });
      window.addEventListener('message', onMessage);
      stage.body().append(frame);
      stage.footer().append(el('button', { class: 'btn btn-ghost btn-small', onclick: goHome }, '🏠 Autres jeux'));
    },
    stop() {
      window.removeEventListener('message', onMessage);
      if (frame) frame.remove();
      frame = null;
    }
  };
  return { game, fun };
}

async function loadExtras() {
  if (!NATIVE && isLocalPage()) return;
  let x = null;
  try {
    const res = await fetch('extras.json', { cache: 'no-store' });
    if (res.ok) x = await res.json();
  } catch (e) { return; }
  if (!x) return;

  extraGames.splice(0).forEach((g) => {
    [GAMES, FUN_GAMES].forEach((l) => { const i = l.indexOf(g); if (i >= 0) l.splice(i, 1); });
  });
  (Array.isArray(x.jeux) ? x.jeux : []).forEach((j) => {
    if (!j || !/^[a-z0-9-]{1,40}$/.test(j.id || '') || !j.titre) return;
    const { game, fun } = makeExtraGame(j);
    extraGames.push(game);
    (fun ? FUN_GAMES : GAMES).push(game);
  });

  HERO_IMAGES = x.heros && typeof x.heros === 'object' ? x.heros : {};
  if (typeof x.fond === 'string' && x.fond) {
    document.body.style.background = `url("${encodeURI(x.fond)}") center / cover fixed no-repeat`;
    $('.sky').hidden = true;
    $('.sky').style.display = 'none';
  }
  $('#lockMascot').innerHTML = '';
  $('#lockMascot').append(heroEl('lettres'));
  if (!activeGame) renderHome();
}

/* ------------------- échanges avec l'application ------------------- */

let reloadWanted = false;

function reloadIfIdle() {
  if (!reloadWanted || activeGame || isParentOpen() || !$('#pinModal').hidden) return;
  location.reload();
}

function takeAppUsage() {
  const sec = Number(NATIVE.call('takeUsage')) || 0;
  if (sec > 0 && settings.on && appsCount()) ppAddUsage(sec);
}

if (NATIVE) {
  document.body.classList.add('is-native');

  /* un seul code parent pour le jeu et pour l'application */
  const pin = NATIVE.call('getPin');
  if (pin && pin !== settings.pin) { settings.pin = pin; ppSave(); }
  else if (!pin && settings.pin) { settings.pin = ''; ppSave(); }

  window.ppNativeEvent = (type, data) => {
    if (type === 'appEnded') {
      takeAppUsage();
      loadRewardApps();
      if (activeGame) return;
      renderHome();
      updateInfo();
      tick();
      if (data && data.timeUp) {
        toast('Le temps est fini. Bravo, petit héros ! 🌟');
        speak('Le temps est fini. On revient jouer avec les petits héros !');
      }
    } else if (type === 'updated') {
      reloadWanted = true;
      reloadIfIdle();
    } else if (type === 'pin') {
      settings.pin = NATIVE.call('getPin') || '';
      ppSave();
    } else if (type === 'back') {
      if (!$('#pinModal').hidden) closePin();
      else if (activeGame || isParentOpen()) goHome();
    } else if (type === 'syncDone') {
      if (isParentOpen()) { toast(data.message); renderParent(); }
    }
  };

  takeAppUsage();
  loadRewardApps();
  setInterval(reloadIfIdle, 5000);
}

renderHome();
loadExtras().catch(() => {}).then(() => { if (NATIVE) NATIVE.call('ready'); });
