'use strict';

/* =====================================================================
   JEU 8 — LES QUESTIONS : lire la question, regarder l'image,
   puis associer le mot, la marque, la couleur, ce qu'il y a à côté
   et dedans.
   ===================================================================== */

/* dessins des objets : une couleur de fond, la plaque de la marque,
   et ce qu'il y a dedans. Coordonnées : 320 × 210. */
const Q_SHAPES = {
  car: {
    svg:
      '<path d="M44 138 L44 112 Q44 104 54 104 L94 104 L112 78 Q117 71 128 71 L186 71 ' +
      'Q197 71 202 78 L220 104 L238 104 Q248 104 248 114 L248 138 Q248 146 240 146 ' +
      'L52 146 Q44 146 44 138 Z"/>' +
      '<rect x="118" y="80" width="80" height="22" rx="7" fill="#dff2ff"/>' +
      '<circle cx="84" cy="146" r="18" fill="#33475c"/>' +
      '<circle cx="208" cy="146" r="18" fill="#33475c"/>',
    inside: [158, 91]
  },
  truck: {
    svg:
      '<rect x="36" y="92" width="176" height="54" rx="10"/>' +
      '<rect x="150" y="70" width="62" height="76" rx="12"/>' +
      '<rect x="166" y="82" width="34" height="26" rx="6" fill="#dff2ff"/>' +
      '<circle cx="76" cy="146" r="16" fill="#33475c"/>' +
      '<circle cx="188" cy="146" r="16" fill="#33475c"/>',
    inside: [183, 95]
  },
  bus: {
    svg:
      '<rect x="36" y="70" width="208" height="76" rx="16"/>' +
      '<rect x="52" y="84" width="36" height="26" rx="6" fill="#dff2ff"/>' +
      '<rect x="98" y="84" width="36" height="26" rx="6" fill="#dff2ff"/>' +
      '<rect x="144" y="84" width="36" height="26" rx="6" fill="#dff2ff"/>' +
      '<rect x="190" y="84" width="36" height="26" rx="6" fill="#dff2ff"/>' +
      '<circle cx="84" cy="146" r="16" fill="#33475c"/>' +
      '<circle cx="196" cy="146" r="16" fill="#33475c"/>',
    inside: [70, 97]
  },
  boat: {
    svg:
      '<path d="M40 126 L252 126 L216 158 L76 158 Z"/>' +
      '<rect x="112" y="84" width="72" height="42" rx="10"/>' +
      '<rect x="118" y="90" width="60" height="24" rx="6" fill="#dff2ff"/>' +
      '<rect x="158" y="44" width="6" height="40" rx="3"/>' +
      '<path d="M164 48 L204 62 L164 76 Z"/>',
    inside: [148, 102]
  },
  plane: {
    svg:
      '<rect x="52" y="94" width="196" height="46" rx="23"/>' +
      '<path d="M112 106 L136 62 L166 62 L154 106 Z"/>' +
      '<path d="M196 100 L236 66 L240 100 Z"/>' +
      '<rect x="184" y="104" width="44" height="24" rx="10" fill="#dff2ff"/>' +
      '<circle cx="96" cy="142" r="10" fill="#33475c"/>' +
      '<circle cx="176" cy="142" r="10" fill="#33475c"/>',
    inside: [206, 116]
  },
  train: {
    svg:
      '<rect x="48" y="88" width="152" height="54" rx="10"/>' +
      '<rect x="140" y="58" width="66" height="36" rx="8"/>' +
      '<rect x="62" y="62" width="20" height="28" rx="4"/>' +
      '<rect x="72" y="98" width="36" height="26" rx="6" fill="#dff2ff"/>' +
      '<rect x="152" y="68" width="42" height="22" rx="6" fill="#dff2ff"/>' +
      '<circle cx="78" cy="146" r="14" fill="#33475c"/>' +
      '<circle cx="128" cy="146" r="14" fill="#33475c"/>' +
      '<circle cx="182" cy="146" r="14" fill="#33475c"/>',
    inside: [173, 79]
  },
  bike: {
    svg:
      '<circle cx="92" cy="132" r="30" fill="none" stroke="#33475c" stroke-width="10"/>' +
      '<circle cx="228" cy="132" r="30" fill="none" stroke="#33475c" stroke-width="10"/>' +
      '<path d="M92 132 L138 80 L176 132 Z M138 80 L210 78 L228 132 M176 132 L210 78 M138 80 L132 60 M210 78 L220 56" fill="none" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<rect x="104" y="48" width="50" height="14" rx="7" fill="#33475c"/>' +
      '<rect x="198" y="42" width="46" height="14" rx="7" fill="#33475c"/>' +
      '<circle cx="92" cy="132" r="9" fill="#33475c"/><circle cx="228" cy="132" r="9" fill="#33475c"/>',
    inside: [156, 106]
  },
  moto: {
    svg:
      '<circle cx="84" cy="136" r="28" fill="#33475c"/><circle cx="238" cy="136" r="28" fill="#33475c"/>' +
      '<path d="M84 136 L114 102 L202 102 L238 136 L190 136 L172 116 L128 116 L108 136 Z"/>' +
      '<rect x="132" y="84" width="82" height="22" rx="11"/>' +
      '<path d="M210 102 L226 72 L248 70" fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="84" cy="136" r="8" fill="#dff2ff"/><circle cx="238" cy="136" r="8" fill="#dff2ff"/>',
    inside: [172, 95]
  },
  rocket: {
    svg:
      '<path d="M160 18 Q198 62 198 108 L198 138 L122 138 L122 108 Q122 62 160 18 Z"/>' +
      '<path d="M122 106 L96 146 L122 138 Z M198 106 L224 146 L198 138 Z"/>' +
      '<circle cx="160" cy="88" r="22" fill="#dff2ff"/>' +
      '<rect x="142" y="138" width="36" height="12" rx="4" fill="#33475c"/>',
    inside: [160, 88]
  },
  heli: {
    svg:
      '<path d="M76 50 L256 50" fill="none" stroke-width="8" stroke-linecap="round"/>' +
      '<rect x="160" y="50" width="10" height="24" rx="4"/>' +
      '<ellipse cx="148" cy="112" rx="66" ry="32"/>' +
      '<rect x="204" y="98" width="82" height="14" rx="7"/>' +
      '<path d="M270 82 L294 104 L278 104 L268 94 Z"/>' +
      '<circle cx="138" cy="108" r="22" fill="#dff2ff"/>' +
      '<path d="M94 146 L208 146" fill="none" stroke="#33475c" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M112 144 L112 132 M190 144 L190 132" fill="none" stroke="#33475c" stroke-width="7"/>' +
      '<path d="M62 52 L54 64 M268 52 L276 64" fill="none" stroke="#33475c" stroke-width="6" stroke-linecap="round"/>',
    inside: [138, 108]
  },
  tractor: {
    svg:
      '<circle cx="104" cy="124" r="38" fill="#33475c"/><circle cx="104" cy="124" r="17" fill="#dff2ff"/>' +
      '<circle cx="236" cy="138" r="22" fill="#33475c"/><circle cx="236" cy="138" r="9" fill="#dff2ff"/>' +
      '<rect x="70" y="76" width="118" height="42" rx="8"/>' +
      '<rect x="118" y="38" width="64" height="46" rx="8"/>' +
      '<rect x="130" y="48" width="40" height="26" rx="5" fill="#dff2ff"/>' +
      '<rect x="74" y="48" width="12" height="28" rx="5"/>',
    inside: [150, 61]
  }
};

const Q_ITEMS = [
  {
    word: 'voiture', article: 'une', emoji: '🚗', shape: 'car',
    brand: 'TURBO', color: 'rouge', hex: '#e8433f',
    beside: 'un arbre', besideEmoji: '🌳',
    inside: 'un chat', insideEmoji: '🐱'
  },
  {
    word: 'camion', article: 'un', emoji: '🚚', shape: 'truck',
    brand: 'PICO', color: 'bleu', hex: '#3f9bff',
    beside: 'un ballon', besideEmoji: '⚽',
    inside: 'un chien', insideEmoji: '🐶'
  },
  {
    word: 'bus', article: 'un', emoji: '🚌', shape: 'bus',
    brand: 'ÉTOILE', color: 'jaune', hex: '#ffc107',
    beside: 'un banc', besideEmoji: '🪑',
    inside: 'une fille', insideEmoji: '👧'
  },
  {
    word: 'bateau', article: 'un', emoji: '⛵', shape: 'boat',
    brand: 'MARIN', color: 'vert', hex: '#38c98a',
    beside: 'une vague', besideEmoji: '🌊',
    inside: 'un poisson', insideEmoji: '🐟'
  },
  {
    word: 'avion', article: 'un', emoji: '✈️', shape: 'plane',
    brand: 'AZUR', color: 'blanc', hex: '#eaf2f8',
    beside: 'un nuage', besideEmoji: '☁️',
    inside: 'un pilote', insideEmoji: '🧑‍✈️'
  },
  {
    word: 'train', article: 'un', emoji: '🚂', shape: 'train',
    brand: 'FLÈCHE', color: 'orange', hex: '#ff8a3d',
    beside: 'une étoile', besideEmoji: '⭐',
    inside: 'un ours', insideEmoji: '🐻'
  },
  {
    word: 'vélo', article: 'un', emoji: '🚲', shape: 'bike',
    brand: 'SPORT', color: 'rouge', hex: '#e8433f',
    beside: 'une fleur', besideEmoji: '🌸',
    inside: 'un panier', insideEmoji: '🧺'
  },
  {
    word: 'moto', article: 'une', emoji: '🏍️', shape: 'moto',
    brand: 'FLASH', color: 'noire', hex: '#33475c',
    beside: 'un cône', besideEmoji: '🚧',
    inside: 'une souris', insideEmoji: '🐭'
  },
  {
    word: 'fusée', article: 'une', emoji: '🚀', shape: 'rocket',
    brand: 'COSMO', color: 'blanche', hex: '#eaf2f8',
    beside: 'une planète', besideEmoji: '🪐',
    inside: 'un robot', insideEmoji: '🤖'
  },
  {
    word: 'hélicoptère', article: 'un', emoji: '🚁', shape: 'heli',
    brand: 'AÉRO', color: 'violet', hex: '#a06bff',
    beside: 'une montagne', besideEmoji: '⛰️',
    inside: 'un lapin', insideEmoji: '🐰'
  },
  {
    word: 'tracteur', article: 'un', emoji: '🚜', shape: 'tractor',
    brand: 'FERME', color: 'vert', hex: '#38c98a',
    beside: 'un mouton', besideEmoji: '🐑',
    inside: 'un fermier', insideEmoji: '👨‍🌾'
  }
];

/* mots faux pour la première question */
const Q_OTHER_WORDS = ['grue', 'scooter', 'brouette', 'pédalo', 'tramway', 'charrette', 'renard', 'canard'];

/* trois mauvaises réponses, jamais deux fois le même mot */
function qDistractors(list, good) {
  const words = [...new Set(list)].filter((v) => v && v !== good);
  return sample(words, 3);
}

const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const qPct = (v, total) => (v / total * 100).toFixed(2) + '%';

/* une photo du serveur remplace le dessin quand elle est indiquée */
function qImageUrl(path) {
  const p = String(path || '').trim();
  if (!p) return '';
  if (/^https?:\/\//i.test(p)) return p;
  let base = '';
  try {
    const s = JSON.parse(localStorage.getItem('pp_sync_v1') || '{}') || {};
    base = String(s.serverUrl || '').replace(/\/+$/, '');
  } catch (e) { base = ''; }
  if (!base) return /^(file|content):/.test(location.protocol) ? '' : p;
  return base + '/' + p.replace(/^\/+/, '');
}

function qPicture(item) {
  const box = el('div', { class: 'q-scene' });
  const src = qImageUrl(item.image);
  if (src) {
    box.append(el('img', { class: 'q-photo', alt: item.word, src }));
    return box;
  }

  const shape = Q_SHAPES[item.shape] || Q_SHAPES.car;
  box.innerHTML =
    `<svg viewBox="0 0 320 210" role="img" aria-label="${esc(item.word)}">` +
      '<rect width="320" height="210" fill="#f4fbff"/>' +
      '<line x1="0" y1="164" x2="320" y2="164" stroke="#cfe6f7" stroke-width="5"/>' +
      `<g fill="${esc(item.hex)}" stroke="rgba(23,50,74,.22)" stroke-width="3" stroke-linejoin="round">${shape.svg}</g>` +
      '<rect x="100" y="172" width="120" height="28" rx="8" fill="#fff" stroke="#cfe0ef" stroke-width="3"/>' +
      `<text x="160" y="192" text-anchor="middle" font-size="15" font-weight="900" letter-spacing="1" fill="#17324a">${esc(item.brand)}</text>` +
    '</svg>';

  box.append(el('span', {
    class: 'q-side',
    style: `left:${qPct(286, 320)};top:${qPct(150, 210)}`,
    text: item.besideEmoji
  }));
  box.append(el('span', {
    class: 'q-inside',
    style: `left:${qPct(shape.inside[0], 320)};top:${qPct(shape.inside[1], 210)}`,
    text: item.insideEmoji
  }));
  return box;
}

/* le contenu du serveur peut remplacer ces objets */
function setQuestions(list) {
  if (!Array.isArray(list)) return false;
  const next = [];
  list.forEach((x) => {
    if (!x || !x.word || !x.brand || !x.color || !x.beside || !x.inside) return;
    next.push({
      word: String(x.word),
      article: x.article === 'une' ? 'une' : 'un',
      emoji: String(x.emoji || ''),
      shape: String(x.shape || ''),
      image: String(x.image || ''),
      brand: String(x.brand),
      color: String(x.color),
      hex: /^#[0-9a-f]{6}$/i.test(String(x.hex || '')) ? x.hex : '#3f9bff',
      beside: String(x.beside),
      besideEmoji: String(x.besideEmoji || ''),
      inside: String(x.inside),
      insideEmoji: String(x.insideEmoji || '')
    });
  });
  if (next.length < 4) return false;
  Q_ITEMS.length = 0;
  next.forEach((x) => Q_ITEMS.push(x));
  return true;
}
window.ppSetQuestions = setQuestions;

const questionsGame = {
  id: 'questions',
  title: 'Les questions',
  emoji: '🔍',
  color: '#2bb3c0',
  desc: 'Regarde l’image et lis la question pour trouver le mot.',
  start() {
    const ITEMS = 3;
    const STEPS = 5;
    const TOTAL = ITEMS * STEPS;
    const items = sample(Q_ITEMS, Math.min(ITEMS, Q_ITEMS.length));
    let itemIndex = 0;
    let step = 0;
    let score = 0;
    let answered = 0;
    let locked = false;

    const picture = el('div', { class: 'q-picture' });
    const prompt = el('p', { class: 'prompt' });
    const options = el('div', { class: 'options g2' });

    stage.body().append(picture, prompt, options);

    /* la question du moment : texte, bonne réponse, mauvaises réponses */
    function current() {
      const it = items[itemIndex];
      const others = Q_ITEMS.filter((x) => x.word !== it.word);
      const pick3 = (key) => qDistractors(others.map((x) => x[key]), it[key]);
      if (step === 0) {
        return {
          ask: `Sur l’image, on voit ${it.article === 'une' ? 'une' : 'un'} :`,
          good: it.word,
          pool: qDistractors([...others.map((x) => x.word), ...Q_OTHER_WORDS], it.word)
        };
      }
      if (step === 1) return { ask: 'Quelle marque est écrite sur la plaque ?', good: it.brand, pool: pick3('brand') };
      if (step === 2) {
        const art = it.article === 'une' ? 'la ' : (/^[aeiouyàâäéèêëîïôöûüh]/i.test(it.word) ? 'l’' : 'le ');
        return { ask: `De quelle couleur est ${art}${it.word} ?`, good: it.color, pool: pick3('color') };
      }
      if (step === 3) return { ask: 'Qu’est-ce qu’il y a à côté ?', good: it.beside, pool: pick3('beside') };
      return { ask: 'Qu’est-ce qu’il y a dedans ?', good: it.inside, pool: pick3('inside') };
    }

    function ask() {
      const q = current();
      locked = false;
      stage.progress(answered, TOTAL);
      prompt.textContent = q.ask;
      options.innerHTML = '';
      shuffle([...new Set([q.good, ...q.pool])]).forEach((v) => {
        const b = el('button', {
          class: 'opt word' + (v.length > 10 ? ' wrap' : ''),
          type: 'button',
          onclick: () => choose(v, b)
        }, v);
        options.append(b);
      });
    }

    function choose(v, btn) {
      if (locked) return;
      const q = current();
      if (v !== q.good) {
        btn.classList.add('no');
        sfx.bad();
        speak('Regarde bien l’image et relis la question.', 1);
        setTimeout(() => btn.classList.remove('no'), 600);
        return;
      }

      locked = true;
      btn.classList.add('ok');
      sfx.good();
      addStars(1);
      score++;
      answered++;
      stage.progress(answered, TOTAL);
      speak(q.good, 0.9);

      setTimeout(() => {
        step++;
        if (step >= STEPS) {
          step = 0;
          itemIndex++;
          if (itemIndex >= items.length) {
            endGame(score, TOTAL);
            return;
          }
          picture.innerHTML = '';
          picture.append(qPicture(items[itemIndex]));
        }
        ask();
      }, 1300);
    }

    picture.append(qPicture(items[0]));
    ask();

    stage.footer().append(
      el('button', {
        class: 'btn btn-ghost btn-small',
        type: 'button',
        onclick: () => { sfx.tap(); speak(current().ask, 0.92); }
      }, '🔊 Écouter')
    );
  }
};

HEROES.questions = { cap: '#2bb3c0', scarf: '#178a95' };

GAMES.push(questionsGame);
renderHome();
