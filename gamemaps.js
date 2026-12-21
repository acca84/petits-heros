'use strict';

/* =====================================================================
   GOOGLE MAPS — la carte, comme un GPS
   L'enfant ouvre la carte avec ses points. Il peut chercher un lieu,
   une ville ou une adresse, déplacer la carte et demander sa position.
   Ce n'est pas un jeu : pas de question, pas de score.
   La carte demande Internet.
   ===================================================================== */

const GM_START = { query: 'France', zoom: 6 };

function gmMapUrl(query, zoom) {
  return 'https://maps.google.com/maps?q=' + encodeURIComponent(query) +
    '&z=' + (zoom || 13) + '&hl=fr&output=embed';
}

const gameMaps = {
  id: 'carte',
  title: 'Google Maps',
  emoji: '🗺️',
  color: '#4285f4',
  desc: 'La carte pour chercher un lieu et te repérer.',
  fun: true,
  cost: 20,
  start() {
    const ASK = 'Où veux-tu aller ?';
    let done = false;
    let internetOff = false;
    let mapLoaded = false;
    let mapToken = 0;
    let loadTimer = 0;
    let lastQuery = GM_START.query;
    let lastZoom = GM_START.zoom;

    const prompt = el('p', { class: 'prompt', text: ASK });
    const input = el('input', {
      class: 'gm-input',
      type: 'search',
      placeholder: 'Un lieu, une ville, une adresse…',
      'aria-label': 'Chercher un lieu, une ville ou une adresse',
      enterkeyhint: 'search',
      autocomplete: 'off',
      spellcheck: 'false'
    });
    const form = el('form', { class: 'gm-search' },
      input,
      el('button', { class: 'btn btn-green btn-small', type: 'submit' }, '🔍 Aller')
    );
    const frame = el('iframe', {
      class: 'gm-frame',
      title: 'Carte Google Maps',
      allowfullscreen: true,
      referrerpolicy: 'no-referrer-when-downgrade'
    });
    const loading = el('div', { class: 'gm-loading' });
    const mapWrap = el('div', { class: 'gm-map-wrap' }, frame, loading);
    const hint = el('p', { class: 'gm-hint', text: '🖐️ Déplace la carte avec ton doigt.' });
    const hereBtn = el('button', {
      class: 'btn btn-yellow btn-small',
      type: 'button',
      onclick: () => { sfx.tap(); locate(); }
    }, '📍 Ma position');

    stage.body().append(prompt, form, mapWrap, hint);
    stage.footer().append(
      hereBtn,
      el('button', { class: 'btn btn-ghost btn-small', onclick: goHome }, '🏠 Autres jeux')
    );

    frame.addEventListener('load', () => {
      if (activeGame !== gameMaps || done || internetOff) return;
      mapLoaded = true;
      clearTimeout(loadTimer);
      mapWrap.classList.add('loaded');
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

    function showMap(query, zoom) {
      lastQuery = query;
      lastZoom = zoom;
      mapLoaded = false;
      mapWrap.classList.remove('loaded');
      clearTimeout(loadTimer);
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
        frame.src = gmMapUrl(query, zoom);
        loadTimer = setTimeout(() => {
          if (activeGame !== gameMaps || done || token !== mapToken || mapLoaded) return;
          internetOff = true;
          mapWrap.classList.remove('loaded');
          showOffline();
        }, 12000);
      });
    }

    function retryMap() {
      if (done) return;
      internetOff = false;
      showMap(lastQuery, lastZoom);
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
      prompt.textContent = ASK;
      showMap(q, 13);
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      search(input.value);
    });

    /* GPS : demander la position de la tablette */
    function locate() {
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
          showMap(lat + ',' + lng, 16);
        },
        () => {
          if (activeGame !== gameMaps || done) return;
          prompt.textContent = 'Position introuvable. Écris un lieu ou une adresse.';
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
      );
    }

    showMap(GM_START.query, GM_START.zoom);
  }
};

HEROES['carte'] = { cap: '#4285f4', scarf: '#2b6fd6' };

FUN_GAMES.push(gameMaps);
renderHome();
