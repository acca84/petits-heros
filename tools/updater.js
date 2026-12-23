'use strict';
/* Mise à jour du jeu depuis le serveur de la maison.
   Ce programme passe en premier dans « petits-heros.html ». Il garde la page
   reçue du serveur, puis la remet en place au démarrage suivant : aucun
   fichier à recopier sur la tablette.
   Si la copie reçue ne démarre pas, l'espace parent revient au fichier
   d'origine avec window.ppUpdate.reset(). */

(function () {
  var VERSION = '__PP_VERSION__';
  var KEY = 'pp_self_v1';      // copie reçue du serveur
  var SKIP = 'pp_self_skip';   // version refusée : on ne la reprend pas
  var BOOT = 'pp_self_boot';   // nombre de remplacements depuis l'ouverture
  var MAX_BOOT = 2;            // au-delà : retour au fichier d'origine
  var FIRST_CHECK = 4000;      // premier contrôle après l'ouverture
  var EVERY = 30 * 60 * 1000;  // la tablette reste souvent allumée

  var fileOrigin = /^(file|content):/.test(location.protocol);

  function readJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }

  function serverBase() {
    var s = readJson('pp_sync_v1') || {};
    return String(s.serverUrl || '').replace(/\/+$/, '');
  }

  function url(pathname) {
    var base = serverBase();
    if (base) return base + pathname;
    return fileOrigin ? '' : '.' + pathname;
  }

  function readCopy() {
    var c = readJson(KEY);
    return c && typeof c.html === 'string' && typeof c.version === 'string' ? c : null;
  }

  function skipped() {
    try { return String(localStorage.getItem(SKIP) || ''); } catch (e) { return ''; }
  }

  function boots() {
    try { return Number(sessionStorage.getItem(BOOT) || 0) || 0; } catch (e) { return 0; }
  }

  function setBoots(n) {
    try {
      if (n > 0) sessionStorage.setItem(BOOT, String(n));
      else sessionStorage.removeItem(BOOT);
    } catch (e) { /* ignore */ }
  }

  /* la version reçue est-elle plus récente que le fichier ? */
  function newer(v) {
    var a = String(v).split('.');
    var b = String(VERSION).split('.');
    for (var i = 0; i < 3; i++) {
      var d = (Number(a[i]) || 0) - (Number(b[i]) || 0);
      if (d) return d > 0;
    }
    return false;
  }

  /* une page utilisable : le jeu complet, pas une erreur du serveur */
  function pageOk(html) {
    return typeof html === 'string' && html.length > 20000 &&
      html.indexOf('</html>') > 0 &&
      html.indexOf('#screen-home') > 0 &&
      html.indexOf('id="gameCards"') > 0;
  }

  /* retour au fichier d'origine : la copie reçue est effacée */
  function reset() {
    var c = readCopy();
    if (c) {
      try { localStorage.setItem(SKIP, c.version); } catch (e) { /* ignore */ }
    }
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    setBoots(0);
    location.reload();
  }

  window.ppUpdate = {
    version: VERSION,
    copy: function () {
      var c = readCopy();
      return c ? { version: c.version, at: Number(c.at) || 0 } : null;
    },
    skipped: skipped,
    reset: reset
  };

  function onReady(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  }

  /* l'application Android range elle-même les versions du jeu */
  if (window.PPN) {
    window.__PP_SWAPPED = false;
    window.ppUpdate = {
      version: VERSION,
      copy: function () { return window.PPN.call('contentInfo'); },
      skipped: function () { return ''; },
      reset: function () { window.PPN.call('resetContent'); }
    };
    return;
  }

  var copy = readCopy();

  /* une copie plus récente est sur l'appareil : elle remplace la page */
  if (copy && newer(copy.version)) {
    if (boots() < MAX_BOOT) {
      window.__PP_SWAPPED = true; // les programmes du fichier ne démarrent pas
      onReady(function () { swap(copy.html); });
    } else {
      reset(); // la copie ne démarre pas : retour au fichier d'origine
    }
    return;
  }

  window.__PP_SWAPPED = false;
  onReady(function () {
    setTimeout(function () { setBoots(0); }, 20000);
    setTimeout(check, FIRST_CHECK);
    setInterval(check, EVERY);
  });

  /* la copie reçue remplace la page, puis ses programmes repartent */
  function swap(html) {
    var doc = null;
    try { doc = new DOMParser().parseFromString(html, 'text/html'); } catch (e) { doc = null; }
    if (!doc || !doc.body || !doc.querySelector('#screen-home') || !doc.querySelector('#gameCards')) {
      reset();
      return;
    }
    setBoots(boots() + 1);

    var codes = [];
    Array.prototype.slice.call(doc.querySelectorAll('script')).forEach(function (old) {
      codes.push(old.textContent || '');
      if (old.parentNode) old.parentNode.removeChild(old);
    });

    if (doc.title) document.title = doc.title;
    document.head.innerHTML = doc.head.innerHTML;
    document.body.innerHTML = doc.body.innerHTML;
    document.body.className = doc.body.className || '';
    window.__PP_SWAPPED = false;

    codes.forEach(function (code) {
      if (!code.trim()) return;
      var s = document.createElement('script');
      s.textContent = code;
      document.head.appendChild(s);
    });
  }

  var busy = false;

  function check() {
    var vUrl = url('/api/version');
    if (busy || !vUrl) return;
    busy = true;

    fetch(vUrl, { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (info) {
        var v = info && typeof info.version === 'string' ? info.version : '';
        var known = readCopy();
        if (!v || v === skipped() || !newer(v)) return null;
        if (known && known.version === v) return null;
        return fetch(url('/petits-heros.html?t=' + Date.now()), { cache: 'no-store' })
          .then(function (res) { return res.ok ? res.text() : ''; })
          .then(function (html) {
            if (!pageOk(html)) return null;
            try {
              localStorage.setItem(KEY, JSON.stringify({ version: v, at: Date.now(), html: html }));
            } catch (e) {
              return null; // pas de place : le jeu continue avec la version actuelle
            }
            location.reload();
            return null;
          });
      })
      .catch(function () { /* serveur absent : le jeu continue */ })
      .then(function () { busy = false; });
  }
})();
