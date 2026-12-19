'use strict';
/* Fabrique « petits-heros.html » : un seul fichier qui contient tout le jeu.
   Usage : node tools/build-single.js
   Le fichier produit sert à la tablette (FreeKiosk) et au serveur. */

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const appVersion = (read('app.js').match(/GAME_VERSION\s*=\s*'([^']+)'/) || [])[1];
if (!appVersion) {
  console.error('Version du jeu introuvable dans app.js');
  process.exit(1);
}

let html = read('index.html');

/* les feuilles de style deviennent des blocs <style> */
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, href) => {
  const css = read(href);
  return '<style>\n' + css + '\n</style>';
});

/* les programmes sont réunis dans un seul bloc, dans une fonction.
   Une fonction se relance sans erreur dans la même page : c'est ce qui permet
   de recevoir une nouvelle version et de redémarrer le jeu sans recopier
   de fichier. */
const sources = [];
const MARQUE = '@@PP_BLOC@@';
let premier = true;
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
  const js = read(src);
  if (js.indexOf('</script') !== -1) {
    console.error('Le fichier ' + src + ' contient « </script » : mise en ligne impossible.');
    process.exit(1);
  }
  sources.push({ src: src, js: js });
  if (premier) { premier = false; return MARQUE; }
  return '';
});

const code = sources.map((s) => '/* ---- ' + s.src + ' ---- */\n' + s.js).join('\n\n');
const bloc = '<script>\nif (!window.__PP_SWAPPED) (function () {\n' + code + '\n})();\n</script>';
if (html.indexOf(MARQUE) === -1) {
  console.error('Emplacement des programmes introuvable dans index.html');
  process.exit(1);
}
html = html.replace(MARQUE, bloc);
const scripts = sources.length;

/* le programme de mise à jour passe en premier */
const updater = read('tools/updater.js').replace('__PP_VERSION__', appVersion);
if (updater.indexOf('</script') !== -1) {
  console.error('tools/updater.js contient « </script » : mise en ligne impossible.');
  process.exit(1);
}
html = html.replace('<head>', '<head>\n<script>\n' + updater + '\n</script>');

if (html.indexOf('href="styles.css"') !== -1 || html.indexOf('src="app.js"') !== -1) {
  console.error('Un fichier externe est resté dans la page.');
  process.exit(1);
}

const out = path.join(root, 'petits-heros.html');
fs.writeFileSync(out, html);
console.log('petits-heros.html écrit — version ' + appVersion + ', ' + scripts + ' programmes, ' + Math.round(html.length / 1024) + ' Ko');
