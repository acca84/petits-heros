'use strict';

/* =====================================================================
   GOOGLE MAPS — la carte, l'itinéraire et le GPS
   L'enfant ouvre Google Maps avec ses points. Il peut chercher un
   lieu, préparer un itinéraire (voiture, à pied, vélo, transport) et
   lancer le GPS de Google Maps pour être guidé à la voix.
   Ce n'est pas un jeu : pas de question, pas de score.
   Tout demande Internet.
   ===================================================================== */

const GM_START = { query: 'France', zoom: 6 };

const GM_TRAVEL = {
  driving: { label: '🚗 Voiture', flag: 'd', gmaps: 'driving' },
  walking: { label: '🚶 À pied', flag: 'w', gmaps: 'walking' },
  bicycling: { label: '🚲 Vélo', flag: 'b', gmaps: 'bicycling' },
  transit: { label: '🚌 Bus', flag: 'r', gmaps: 'transit' }
};

function gmPlaceUrl(query, zoom) {
  return 'https://maps.google.com/maps?q=' + encodeURIComponent(query) +
    '&z=' + (zoom || 13) + '&hl=fr&output=embed';
}

/* itinéraire affiché dans la carte intégrée */
function gmRouteUrl(route) {
  return 'https://maps.google.com/maps?saddr=' + encodeURIComponent(route.from) +
    '&daddr=' + encodeURIComponent(route.to) +
    '&dirflg=' + GM_TRAVEL[route.travel].flag + '&hl=fr&output=embed';
}

/* adresse de la navigation Google Maps (guidage à la voix) */
function gmNavUrl(route) {
  let url = 'https://www.google.com/maps/dir/?api=1';
  if (!route.useHere) url += '&origin=' + encodeURIComponent(route.from);
  url += '&destination=' + encodeURIComponent(route.to);
  url += '&travelmode=' + GM_TRAVEL[route.travel].gmaps;
  url += '&dir_action=navigate';
  return url;
}

const gameMaps = {
  id: 'carte',
  title: 'Google Maps',
  emoji: '🗺️',
  color: '#4285f4',
  desc: 'La carte, l’itinéraire et le GPS pour te repérer.',
  fun: true,
  cost: 20,
  start() {
    const ASK_CARTE = 'Où veux-tu aller ?';
    const ASK_ROUTE = 'D’où part-on ? Où va-t-on ?';
    const HINT_CARTE = '🖐️ Déplace la carte avec ton doigt.';
    const HINT_ROUTE = 'Choisis un départ, une arrivée et un moyen de transport.';
    const HINT_GPS = '▶️ Lancer le GPS ouvre Google Maps pour la navigation à la voix.';

    let done = false;
    let internetOff = false;
    let mapLoaded = false;
    let mapToken = 0;
    let loadTimer = 0;
    let mode = 'carte';
    let travel = 'driving';
    let currentReq = null;
    let shownRoute = null;

    const prompt = el('p', { class: 'prompt', text: ASK_CARTE });

    /* onglets Carte / Itinéraire */
    const tabCarte = el('button', { class: 'on', type: 'button', onclick: () => setMode('carte') }, '🗺️ Carte');
    const tabRoute = el('button', { type: 'button', onclick: () => setMode('itineraire') }, '🧭 Itinéraire');
    const tabs = el('div', { class: 'tabs gm-tabs', role: 'tablist' }, tabCarte, tabRoute);

    /* carte : chercher un lieu */
    const input = el('input', {
      class: 'gm-input',
      type: 'search',
      placeholder: 'Un lieu, une ville, une adresse…',
      'aria-label': 'Chercher un lieu, une ville ou une adresse',
      enterkeyhint: 'search',
      autocomplete: 'off',
      spellcheck: 'false'
    });
    const searchForm = el('form', { class: 'gm-search' },
      input,
      el('button', { class: 'btn btn-green btn-small', type: 'submit' }, '🔍 Aller')
    );

    /* itinéraire : départ, arrivée, moyen de transport */
    const fromInput = el('input', {
      class: 'gm-input',
      type: 'search',
      placeholder: 'Départ (vide = ma position)',
      'aria-label': 'Lieu de départ',
      enterkeyhint: 'next',
      autocomplete: 'off',
      spellcheck: 'false'
    });
    const toInput = el('input', {
      class: 'gm-input',
      type: 'search',
      placeholder: 'Arrivée : un lieu, une adresse…',
      'aria-label': 'Lieu d’arrivée',
      enterkeyhint: 'search',
      autocomplete: 'off',
      spellcheck: 'false'
    });
    const routeForm = el('form', { class: 'gm-route', hidden: true },
      fromInput,
      el('div', { class: 'gm-row' },
        toInput,
        el('button', { class: 'btn btn-green btn-small', type: 'submit' }, '🧭 Voir')
      )
    );
    const modesRow = el('div', { class: 'gm-modes', hidden: true, role: 'group', 'aria-label': 'Moyen de transport' });
    const modeBtns = {};
    Object.keys(GM_TRAVEL).forEach((key) => {
      const b = el('button', {
        class: 'gm-mode' + (key === travel ? ' on' : ''),
        type: 'button',
        onclick: () => setTravel(key)
      }, GM_TRAVEL[key].label);
      modeBtns[key] = b;
      modesRow.append(b);
    });

    const frame = el('iframe', {
      class: 'gm-frame',
      title: 'Carte Google Maps',
      allowfullscreen: true,
      referrerpolicy: 'no-referrer-when-downgrade'
    });
    const loading = el('div', { class: 'gm-loading' });
    const mapWrap = el('div', { class: 'gm-map-wrap' }, frame, loading);
    const gpsBtn = el('a', {
      class: 'btn btn-yellow gm-gps-btn',
      target: '_blank',
      rel: 'noopener',
      hidden: true
    }, '▶️ Lancer le GPS');
    const hint = el('p', { class: 'gm-hint', text: HINT_CARTE });
    const hereBtn = el('button', {
      class: 'btn btn-yellow btn-small',
      type: 'button',
      onclick: () => { sfx.tap(); locate(); }
    }, '📍 Ma position');

    stage.body().append(prompt, tabs, searchForm, routeForm, modesRow, mapWrap, gpsBtn, hint);
    stage.footer().append(
      hereBtn,
      el('button', { class: 'btn btn-ghost btn-small', onclick: goHome }, '🏠 Autres jeux')
    );

    frame.addEventListener('load', () => {
      if (activeGame !== gameMaps || done || internetOff) return;
      if (!frame.getAttribute('src')) return;
      mapLoaded = true;
      clearTimeout(loadTimer);
      mapWrap.classList.add('loaded');
      if (currentReq && currentReq.kind === 'route') {
        shownRoute = currentReq.route;
        gpsBtn.href = gmNavUrl(shownRoute);
        gpsBtn.hidden = mode !== 'itineraire';
        prompt.textContent = 'Itinéraire prêt !';
        hint.textContent = HINT_GPS;
      } else if (currentReq && currentReq.kind === 'place') {
        shownRoute = null;
        gpsBtn.hidden = true;
        hint.textContent = HINT_CARTE;
      }
    });

    function setLoading(emoji, text) {
      loading.innerHTML = '';
      loading.append(
        el('span', { class: 'gm-loading-emoji', text: emoji }),
        el('span', { text })
      );
    }

    function showOffline() {
      loading.innerHTML = '';
      loading.append(
        el('span', { class: 'gm-loading-emoji', text: '📡' }),
        el('span', { text: 'La carte ne se charge pas. Il faut Internet pour l’utiliser.' }),
        el('div', { class: 'gm-offline-actions' },
          el('button', {
            class: 'btn btn-ghost btn-small',
            type: 'button',
            onclick: () => { sfx.tap(); retryMap(); }
          }, '↻ Réessayer')
        )
      );
    }

    /* vérifie qu'Internet répond avant d'afficher la carte */
    function checkInternet() {
      if (navigator.onLine === false) return Promise.resolve(false);
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, 7000);
      return fetch('https://maps.google.com/favicon.ico?_=' + Date.now(), {
        mode: 'no-cors',
        cache: 'no-store',
        signal: ctrl ? ctrl.signal : undefined
      }).then(() => true).catch(() => false).then((ok) => {
        clearTimeout(timer);
        return ok;
      });
    }

    function load(req) {
      currentReq = req;
      mapLoaded = false;
      mapWrap.classList.remove('loaded');
      clearTimeout(loadTimer);
      gpsBtn.hidden = true;
      const token = ++mapToken;
      if (internetOff) {
        showOffline();
        return;
      }
      setLoading('🗺️', 'Chargement de la carte…');
      checkInternet().then((ok) => {
        if (activeGame !== gameMaps || done || token !== mapToken) return;
        if (!ok) {
          internetOff = true;
          showOffline();
          return;
        }
        frame.src = req.url;
        loadTimer = setTimeout(() => {
          if (activeGame !== gameMaps || done || token !== mapToken || mapLoaded) return;
          internetOff = true;
          mapWrap.classList.remove('loaded');
          showOffline();
        }, 12000);
      });
    }

    function retryMap() {
      if (done || !currentReq) return;
      internetOff = false;
      load(currentReq);
    }

    function search(text) {
      const q = String(text || '').trim();
      if (!q) {
        sfx.tap();
        prompt.textContent = 'Écris un lieu, une ville ou une adresse.';
        input.focus();
        return;
      }
      audio();
      sfx.tap();
      input.blur();
      prompt.textContent = ASK_CARTE;
      hint.textContent = HINT_CARTE;
      load({ kind: 'place', url: gmPlaceUrl(q, 13) });
    }

    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      search(input.value);
    });

    /* GPS : demander la position de la tablette */
    function locate() {
      if (done) return;
      if (!navigator.geolocation) {
        prompt.textContent = 'La position n’est pas disponible ici. Écris un lieu ou une adresse.';
        return;
      }
      prompt.textContent = 'Recherche de ta position…';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (activeGame !== gameMaps || done) return;
          const lat = pos.coords.latitude.toFixed(5);
          const lng = pos.coords.longitude.toFixed(5);
          prompt.textContent = '📍 Tu es ici !';
          hint.textContent = HINT_CARTE;
          load({ kind: 'place', url: gmPlaceUrl(lat + ',' + lng, 16) });
        },
        () => {
          if (activeGame !== gameMaps || done) return;
          prompt.textContent = 'Position introuvable. Écris un lieu ou une adresse.';
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
      );
    }

    function startRoute(route) {
      audio();
      sfx.tap();
      fromInput.blur();
      toInput.blur();
      prompt.textContent = 'Recherche de l’itinéraire…';
      hint.textContent = HINT_ROUTE;
      load({ kind: 'route', url: gmRouteUrl(route), route });
    }

    function askRoute() {
      const from = fromInput.value.trim();
      const to = toInput.value.trim();
      if (!to) {
        sfx.tap();
        prompt.textContent = 'Écris une arrivée.';
        toInput.focus();
        return;
      }
      if (from) {
        startRoute({ from, to, travel, useHere: false });
        return;
      }
      if (!navigator.geolocation) {
        prompt.textContent = 'Écris un départ : la position n’est pas disponible ici.';
        fromInput.focus();
        return;
      }
      sfx.tap();
      prompt.textContent = 'Recherche de ta position…';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (activeGame !== gameMaps || done) return;
          const coords = pos.coords.latitude.toFixed(5) + ',' + pos.coords.longitude.toFixed(5);
          startRoute({ from: coords, to, travel, useHere: true });
        },
        () => {
          if (activeGame !== gameMaps || done) return;
          prompt.textContent = 'Position introuvable. Écris un départ.';
          fromInput.focus();
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
      );
    }

    routeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      askRoute();
    });

    function setTravel(key) {
      if (done || !GM_TRAVEL[key]) return;
      travel = key;
      Object.keys(modeBtns).forEach((k) => modeBtns[k].classList.toggle('on', k === key));
      sfx.tap();
      if (shownRoute) {
        startRoute({ from: shownRoute.from, to: shownRoute.to, travel: key, useHere: shownRoute.useHere });
      }
    }

    function setMode(m) {
      if (done || mode === m) return;
      mode = m;
      sfx.tap();
      tabCarte.classList.toggle('on', m === 'carte');
      tabRoute.classList.toggle('on', m === 'itineraire');
      searchForm.hidden = m !== 'carte';
      routeForm.hidden = m !== 'itineraire';
      modesRow.hidden = m !== 'itineraire';
      hereBtn.hidden = m !== 'carte';
      if (m === 'carte') {
        prompt.textContent = ASK_CARTE;
        hint.textContent = HINT_CARTE;
        gpsBtn.hidden = true;
      } else {
        prompt.textContent = ASK_ROUTE;
        hint.textContent = shownRoute ? HINT_GPS : HINT_ROUTE;
        if (shownRoute) gpsBtn.hidden = false;
      }
    }

    load({ kind: 'place', url: gmPlaceUrl(GM_START.query, GM_START.zoom) });
  }
};

HEROES['carte'] = { cap: '#4285f4', scarf: '#2b6fd6' };

FUN_GAMES.push(gameMaps);
renderHome();
