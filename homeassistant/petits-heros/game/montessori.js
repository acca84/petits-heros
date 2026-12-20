'use strict';

/* =====================================================================
   JEUX INSPIRÉS DE LA MATERNELLE MONTESSORI
   1. Mon petit œil voit : écouter le début des mots
   2. Les couleurs : mélanger les couleurs
   3. Les perles dorées : dizaines et unités
   4. Les suites : continuer un rythme de couleurs
   ===================================================================== */

/* =====================================================================
   JEU — MON PETIT ŒIL VOIT
   L'enfant écoute un mot, puis trouve un autre mot qui commence par
   le même son. Les mots sont montrés en images et écrits.
   ===================================================================== */

const MONT_SOUNDS = [
  { sound: 'a', words: [{ w: 'avion', e: '✈️' }, { w: 'arbre', e: '🌳' }, { w: 'ananas', e: '🍍' }, { w: 'abeille', e: '🐝' }] },
  { sound: 'b', words: [{ w: 'ballon', e: '🎈' }, { w: 'bateau', e: '⛵' }, { w: 'banane', e: '🍌' }, { w: 'bonbon', e: '🍬' }, { w: 'bébé', e: '👶' }, { w: 'baleine', e: '🐳' }] },
  { sound: 'ch', words: [{ w: 'chat', e: '🐱' }, { w: 'chien', e: '🐶' }, { w: 'chapeau', e: '👒' }, { w: 'chocolat', e: '🍫' }, { w: 'cheval', e: '🐴' }, { w: 'champignon', e: '🍄' }] },
  { sound: 'd', words: [{ w: 'dauphin', e: '🐬' }, { w: 'dragon', e: '🐉' }, { w: 'dent', e: '🦷' }, { w: 'dé', e: '🎲' }, { w: 'dinosaure', e: '🦕' }] },
  { sound: 'e', words: [{ w: 'éléphant', e: '🐘' }, { w: 'étoile', e: '⭐' }, { w: 'école', e: '🏫' }, { w: 'écureuil', e: '🐿️' }] },
  { sound: 'f', words: [{ w: 'fleur', e: '🌸' }, { w: 'fourmi', e: '🐜' }, { w: 'fusée', e: '🚀' }, { w: 'fraise', e: '🍓' }, { w: 'feu', e: '🔥' }, { w: 'fromage', e: '🧀' }] },
  { sound: 'g', words: [{ w: 'gâteau', e: '🎂' }, { w: 'gorille', e: '🦍' }, { w: 'guitare', e: '🎸' }, { w: 'gant', e: '🧤' }, { w: 'gobelet', e: '🥤' }] },
  { sound: 'j', words: [{ w: 'jupe', e: '👗' }, { w: 'jouet', e: '🧸' }, { w: 'journal', e: '📰' }, { w: 'jardin', e: '🏡' }, { w: 'girafe', e: '🦒' }] },
  { sound: 'k', words: [{ w: 'koala', e: '🐨' }, { w: 'kangourou', e: '🦘' }, { w: 'kiwi', e: '🥝' }, { w: 'camion', e: '🚚' }, { w: 'canard', e: '🦆' }, { w: 'cadeau', e: '🎁' }] },
  { sound: 'l', words: [{ w: 'lapin', e: '🐰' }, { w: 'lion', e: '🦁' }, { w: 'lune', e: '🌙' }, { w: 'loup', e: '🐺' }, { w: 'livre', e: '📖' }, { w: 'licorne', e: '🦄' }] },
  { sound: 'm', words: [{ w: 'maison', e: '🏠' }, { w: 'mouton', e: '🐑' }, { w: 'moto', e: '🏍️' }, { w: 'main', e: '✋' }, { w: 'montre', e: '⌚' }, { w: 'mouche', e: '🪰' }] },
  { sound: 'n', words: [{ w: 'nuage', e: '☁️' }, { w: 'nez', e: '👃' }, { w: 'nounours', e: '🧸' }, { w: 'noisette', e: '🌰' }] },
  { sound: 'o', words: [{ w: 'orange', e: '🍊' }, { w: 'oreille', e: '👂' }, { w: 'ordinateur', e: '💻' }] },
  { sound: 'p', words: [{ w: 'poisson', e: '🐟' }, { w: 'pomme', e: '🍎' }, { w: 'papillon', e: '🦋' }, { w: 'panda', e: '🐼' }, { w: 'pizza', e: '🍕' }, { w: 'poule', e: '🐔' }] },
  { sound: 'r', words: [{ w: 'renard', e: '🦊' }, { w: 'robot', e: '🤖' }, { w: 'requin', e: '🦈' }, { w: 'rose', e: '🌹' }, { w: 'rocher', e: '🪨' }] },
  { sound: 's', words: [{ w: 'soleil', e: '☀️' }, { w: 'souris', e: '🐭' }, { w: 'singe', e: '🐵' }, { w: 'sapin', e: '🎄' }, { w: 'serpent', e: '🐍' }, { w: 'sac', e: '👜' }] },
  { sound: 't', words: [{ w: 'tortue', e: '🐢' }, { w: 'tomate', e: '🍅' }, { w: 'train', e: '🚂' }, { w: 'tigre', e: '🐯' }, { w: 'tambour', e: '🥁' }, { w: 'tasse', e: '☕' }] },
  { sound: 'v', words: [{ w: 'vélo', e: '🚲' }, { w: 'vache', e: '🐄' }, { w: 'voiture', e: '🚗' }, { w: 'valise', e: '🧳' }, { w: 'verre', e: '🥛' }, { w: 'violon', e: '🎻' }] },
  { sound: 'z', words: [{ w: 'zèbre', e: '🦓' }, { w: 'zéro', e: '0️⃣' }] }
];

const oeilGame = {
  id: 'oeil',
  title: 'Mon petit œil voit',
  emoji: '👂',
  color: '#e056a0',
  tag: 'LIRE',
  desc: 'Écoute le début d’un mot et trouve un mot qui commence pareil.',
  start() {
    const ROUNDS = 6;
    const groups = sample(MONT_SOUNDS.filter((g) => g.words.length >= 2), ROUNDS);
    const rounds = groups.map((g) => {
      const [anchor, good] = sample(g.words, 2);
      const others = groups.filter((x) => x.sound !== g.sound).concat(
        MONT_SOUNDS.filter((x) => x.sound !== g.sound && !groups.includes(x))
      );
      const wrong = sample(others, 3).map((x) => pick(x.words));
      return { anchor, good, wrong };
    });
    let round = 0;
    let score = 0;
    let locked = false;

    const prompt = el('p', { class: 'prompt' });
    const options = el('div', { class: 'mont-words' });
    stage.body().append(heroEl('oeil', 'mascot hero small'), prompt, options);

    function say() {
      const r = rounds[round];
      speak(`Écoute bien : ${r.anchor.w}. Trouve un autre mot qui commence comme ${r.anchor.w}.`, 0.9);
    }

    function html() {
      const r = rounds[round];
      prompt.innerHTML = `<span>Trouve un mot qui commence comme <b>${r.anchor.w}</b> ${r.anchor.e}</span>`;
    }

    function ask() {
      locked = false;
      stage.progress(round, ROUNDS);
      html();
      options.innerHTML = '';
      const r = rounds[round];
      shuffle([r.good, ...r.wrong]).forEach((item) => {
        const b = el('button', {
          class: 'mont-word',
          type: 'button',
          'aria-label': item.w,
          onclick: () => choose(item, b)
        },
          el('span', { class: 'mw-emoji', 'aria-hidden': 'true', text: item.e }),
          el('span', { class: 'mw-label', text: item.w })
        );
        options.append(b);
      });
      say();
    }

    function choose(item, btn) {
      if (locked) return;
      const r = rounds[round];
      if (item.w !== r.good.w) {
        btn.classList.add('no');
        sfx.bad();
        speak('Non, écoute le début du mot.', 1);
        setTimeout(() => btn.classList.remove('no'), 600);
        return;
      }
      locked = true;
      btn.classList.add('ok');
      sfx.good();
      addStars(1);
      score++;
      stage.progress(round + 1, ROUNDS);
      prompt.innerHTML = `<span><b>${r.anchor.w}</b> ${r.anchor.e} et <b>${r.good.w}</b> ${r.good.e} commencent par le même son !</span>`;
      speak(`${r.anchor.w} et ${r.good.w} commencent par le même son. Bravo !`, 0.9);
      setTimeout(() => {
        if (activeGame !== oeilGame) return;
        round++;
        if (round < ROUNDS) ask(); else endGame(score, ROUNDS);
      }, 1900);
    }

    stage.footer().append(
      el('button', { class: 'btn btn-yellow btn-small', type: 'button', onclick: () => { sfx.tap(); say(); } }, '🔊 Écouter')
    );

    ask();
  }
};

/* =====================================================================
   JEU — LES COULEURS
   Découvrir les couleurs primaires et secondaires en mélangeant deux
   couleurs : rouge + jaune = orange, bleu + jaune = vert…
   ===================================================================== */

const MONT_COLORS = {
  rouge: '#ff5252',
  jaune: '#ffd21f',
  bleu: '#3f9bff',
  blanc: '#ffffff',
  noir: '#33475c',
  orange: '#ff8a3d',
  vert: '#38c98a',
  violet: '#a06bff',
  rose: '#ff8fbf',
  gris: '#9aa7b4'
};

const MONT_MIXES = [
  { a: 'rouge', b: 'jaune', result: 'orange' },
  { a: 'bleu', b: 'jaune', result: 'vert' },
  { a: 'rouge', b: 'bleu', result: 'violet' },
  { a: 'rouge', b: 'blanc', result: 'rose' },
  { a: 'noir', b: 'blanc', result: 'gris' }
];

const MONT_COLOR_NAMES = Object.keys(MONT_COLORS);

const couleursGame = {
  id: 'couleurs',
  title: 'Les couleurs',
  emoji: '🎨',
  color: '#4dd0e1',
  tag: 'ARTS',
  desc: 'Mélange deux couleurs et trouve la nouvelle couleur.',
  start() {
    const ROUNDS = MONT_MIXES.length;
    const mixes = shuffle(MONT_MIXES);
    let round = 0;
    let score = 0;
    let locked = false;

    const prompt = el('p', { class: 'prompt' });
    const mixBox = el('div', { class: 'mont-mix', 'aria-label': 'Couleurs à mélanger' });
    const options = el('div', { class: 'options g2' });
    stage.body().append(heroEl('couleurs', 'mascot hero small'), prompt, mixBox, options);

    function drop(name) {
      const wrap = el('div', { class: 'mont-drop-wrap' },
        el('span', { class: 'mont-drop', style: `background:${MONT_COLORS[name]}`, 'aria-hidden': 'true' }),
        el('span', { class: 'mont-drop-name', text: name })
      );
      return wrap;
    }

    function say() {
      const m = mixes[round];
      speak(`${m.a} et ${m.b} mélangés, ça donne quelle couleur ?`, 0.9);
    }

    function ask() {
      locked = false;
      stage.progress(round, ROUNDS);
      const m = mixes[round];
      prompt.textContent = `Mélange ${m.a} et ${m.b}. Quelle couleur obtiens-tu ?`;
      mixBox.innerHTML = '';
      mixBox.append(
        drop(m.a),
        el('span', { class: 'mont-plus', 'aria-hidden': 'true', text: '+' }),
        drop(m.b),
        el('span', { class: 'mont-plus', 'aria-hidden': 'true', text: '=' }),
        el('span', { class: 'mont-question', 'aria-hidden': 'true', text: '?' })
      );
      options.innerHTML = '';
      const others = MONT_COLOR_NAMES.filter((c) => c !== m.result);
      shuffle([m.result, ...sample(others, 3)]).forEach((name) => {
        const b = el('button', {
          class: 'opt mont-color-opt',
          type: 'button',
          'aria-label': name,
          onclick: () => choose(name, b)
        },
          el('span', { class: 'mont-swatch', style: `background:${MONT_COLORS[name]}`, 'aria-hidden': 'true' }),
          el('span', { class: 'mont-color-name', text: name })
        );
        options.append(b);
      });
      say();
    }

    function choose(name, btn) {
      if (locked) return;
      const m = mixes[round];
      if (name !== m.result) {
        btn.classList.add('no');
        sfx.bad();
        speak(`Non, essaie une autre couleur.`, 1);
        setTimeout(() => btn.classList.remove('no'), 600);
        return;
      }
      locked = true;
      btn.classList.add('ok');
      sfx.good();
      addStars(1);
      score++;
      stage.progress(round + 1, ROUNDS);
      const q = mixBox.querySelector('.mont-question');
      if (q) {
        const res = el('span', {
          class: 'mont-drop mont-result-pop',
          style: `background:${MONT_COLORS[m.result]}`,
          'aria-hidden': 'true'
        });
        q.replaceWith(res);
      }
      prompt.innerHTML = `<span><b>${m.a}</b> et <b>${m.b}</b> font <b>${m.result}</b> !</span>`;
      speak(`Oui ! ${m.a} et ${m.b} font ${m.result}. Bravo !`, 0.9);
      setTimeout(() => {
        if (activeGame !== couleursGame) return;
        round++;
        if (round < ROUNDS) ask(); else endGame(score, ROUNDS);
      }, 1900);
    }

    stage.footer().append(
      el('button', { class: 'btn btn-yellow btn-small', type: 'button', onclick: () => { sfx.tap(); say(); } }, '🔊 Écouter')
    );

    ask();
  }
};

/* =====================================================================
   JEU — LES PERLES DORÉES
   Compter les dizaines (barres de dix perles) et les unités (perles
   seules), comme avec le matériel des perles dorées de Montessori.
   ===================================================================== */

const perlesGame = {
  id: 'perles',
  title: 'Les perles dorées',
  emoji: '📿',
  color: '#d9a400',
  tag: 'COMPTER',
  desc: 'Compte les barres de dix et les perles seules.',
  start() {
    const ROUNDS = 6;
    let round = 0;
    let score = 0;
    let locked = false;
    let tens = 0;
    let units = 0;

    const prompt = el('p', { class: 'prompt' });
    const zone = el('div', { class: 'mont-beads', 'aria-label': 'Perles dorées à compter' });
    const options = el('div', { class: 'options g2' });
    stage.body().append(heroEl('perles', 'mascot hero small'), prompt, zone, options);

    function drawBeads() {
      zone.innerHTML = '';
      const tBox = el('div', { class: 'mont-tens', 'aria-hidden': 'true' });
      for (let i = 0; i < tens; i++) {
        const bar = el('div', { class: 'mont-bar' });
        for (let j = 0; j < 10; j++) bar.append(el('i'));
        tBox.append(bar);
      }
      const uBox = el('div', { class: 'mont-units', 'aria-hidden': 'true' });
      for (let i = 0; i < units; i++) uBox.append(el('i', { class: 'mont-unit' }));
      zone.append(tBox);
      if (units > 0) {
        zone.append(el('span', { class: 'mont-plus', 'aria-hidden': 'true', text: '+' }), uBox);
      }
    }

    function say() {
      speak(`${tens} dizaine${tens > 1 ? 's' : ''} et ${units} perle${units > 1 ? 's' : ''}. Combien de perles en tout ?`, 0.9);
    }

    function ask() {
      locked = false;
      stage.progress(round, ROUNDS);
      if (round < 2) {
        tens = 1 + rand(3);
        units = 1 + rand(6);
      } else if (round < 4) {
        tens = 1 + rand(5);
        units = 1 + rand(9);
      } else {
        tens = 2 + rand(6);
        units = 1 + rand(9);
      }
      const correct = tens * 10 + units;
      drawBeads();
      prompt.textContent = 'Combien de perles en tout ?';
      options.innerHTML = '';
      const cand = new Set();
      const rev = units * 10 + tens;
      [rev, correct - 10, correct + 10, correct - 1, correct + 1, correct + units, correct - units, rev + 1, rev - 1, correct + 9].forEach((n) => {
        if (n >= 10 && n <= 99 && n !== correct) cand.add(n);
      });
      const wrongs = sample([...cand], 3);
      while (wrongs.length < 3) {
        const n = 10 + rand(90);
        if (n !== correct && !wrongs.includes(n)) wrongs.push(n);
      }
      shuffle([correct, ...wrongs]).forEach((num) => {
        const b = el('button', { class: 'opt', type: 'button', onclick: () => choose(num, b) }, String(num));
        options.append(b);
      });
      say();
    }

    function choose(num, btn) {
      if (locked) return;
      const correct = tens * 10 + units;
      if (num !== correct) {
        btn.classList.add('no');
        sfx.bad();
        speak('Compte encore. Une barre de dix fait dix.', 1);
        setTimeout(() => btn.classList.remove('no'), 600);
        return;
      }
      locked = true;
      btn.classList.add('ok');
      sfx.good();
      addStars(1);
      score++;
      stage.progress(round + 1, ROUNDS);
      prompt.innerHTML = `<span><b>${tens}</b> dizaine${tens > 1 ? 's' : ''} et <b>${units}</b> unité${units > 1 ? 's' : ''} = <b>${correct}</b></span>`;
      speak(`${tens} dizaines et ${units} unités, ça fait ${correct}. Bravo !`, 0.9);
      setTimeout(() => {
        if (activeGame !== perlesGame) return;
        round++;
        if (round < ROUNDS) ask(); else endGame(score, ROUNDS);
      }, 1900);
    }

    stage.footer().append(
      el('button', { class: 'btn btn-yellow btn-small', type: 'button', onclick: () => { sfx.tap(); say(); } }, '🔊 Écouter')
    );

    ask();
  }
};

/* =====================================================================
   JEU — LES SUITES
   Continuer une suite de perles colorées qui se répète (rouge, bleu,
   rouge, bleu…) : premiers pas vers les rythmes et la logique.
   ===================================================================== */

const MONT_BEADS = [
  { name: 'rouge', hex: '#ff5a5a' },
  { name: 'bleu', hex: '#3f9bff' },
  { name: 'jaune', hex: '#ffc107' },
  { name: 'vert', hex: '#38c98a' },
  { name: 'violet', hex: '#a06bff' },
  { name: 'orange', hex: '#ff8a3d' }
];

const MONT_SUITE_KINDS = [
  { kind: 'AB', len: 5 },
  { kind: 'AB', len: 6 },
  { kind: 'AABB', len: 6 },
  { kind: 'ABB', len: 6 },
  { kind: 'ABC', len: 6 },
  { kind: 'ABC', len: 6 }
];

function montMakeSuite(spec) {
  const need = spec.kind === 'ABC' ? 3 : 2;
  const cols = sample(MONT_BEADS, need);
  let base;
  if (spec.kind === 'AABB') base = [cols[0], cols[0], cols[1], cols[1]];
  else if (spec.kind === 'ABB') base = [cols[0], cols[1], cols[1]];
  else if (spec.kind === 'ABC') base = [cols[0], cols[1], cols[2]];
  else base = [cols[0], cols[1]];
  const shown = [];
  for (let i = 0; i < spec.len; i++) shown.push(base[i % base.length]);
  const answer = base[spec.len % base.length];
  return { shown, answer, base };
}

const suitesGame = {
  id: 'suites',
  title: 'Les suites',
  emoji: '🌈',
  color: '#7e57c2',
  tag: 'LOGIQUE',
  desc: 'Trouve la couleur qui continue la suite.',
  start() {
    const ROUNDS = MONT_SUITE_KINDS.length;
    const suites = shuffle(MONT_SUITE_KINDS).map(montMakeSuite);
    let round = 0;
    let score = 0;
    let locked = false;

    const prompt = el('p', { class: 'prompt', text: 'Trouve la perle qui vient après.' });
    const row = el('div', { class: 'mont-suite', 'aria-label': 'Suite de perles colorées' });
    const options = el('div', { class: 'mont-suite-opts' });
    stage.body().append(heroEl('suites', 'mascot hero small'), prompt, row, options);

    function beadEl(col) {
      return el('span', {
        class: 'mont-seq-bead',
        style: `background:${col.hex}`,
        'aria-label': col.name,
        title: col.name
      });
    }

    function say() {
      const s = suites[round];
      const names = s.shown.map((c) => c.name);
      speak(`Écoute la suite : ${names.join(', ')}. Et après ?`, 0.88);
    }

    function ask() {
      locked = false;
      stage.progress(round, ROUNDS);
      const s = suites[round];
      prompt.textContent = 'Trouve la perle qui vient après.';
      row.innerHTML = '';
      s.shown.forEach((c) => row.append(beadEl(c)));
      const q = el('span', { class: 'mont-seq-bead mont-seq-q', 'aria-hidden': 'true', text: '?' });
      row.append(q);
      options.innerHTML = '';
      const others = MONT_BEADS.filter((c) => c.name !== s.answer.name);
      shuffle([s.answer, ...sample(others, 3)]).forEach((col) => {
        const b = el('button', {
          class: 'mont-bead-opt',
          type: 'button',
          style: `background:${col.hex}`,
          'aria-label': col.name,
          title: col.name,
          onclick: () => choose(col, b, q)
        });
        options.append(b);
      });
      say();
    }

    function choose(col, btn, q) {
      if (locked) return;
      const s = suites[round];
      if (col.name !== s.answer.name) {
        btn.classList.add('no');
        sfx.bad();
        speak('Regarde bien les couleurs qui se répètent.', 1);
        setTimeout(() => btn.classList.remove('no'), 600);
        return;
      }
      locked = true;
      btn.classList.add('ok');
      sfx.good();
      addStars(1);
      score++;
      stage.progress(round + 1, ROUNDS);
      q.classList.remove('mont-seq-q');
      q.textContent = '';
      q.style.background = s.answer.hex;
      q.classList.add('mont-seq-pop');
      prompt.innerHTML = `<span>Oui ! C’est la perle <b>${s.answer.name}</b> 🐾</span>`;
      speak(`Oui ! C'est la perle ${s.answer.name}.`, 0.9);
      setTimeout(() => {
        if (activeGame !== suitesGame) return;
        round++;
        if (round < ROUNDS) ask(); else endGame(score, ROUNDS);
      }, 1600);
    }

    stage.footer().append(
      el('button', { class: 'btn btn-yellow btn-small', type: 'button', onclick: () => { sfx.tap(); say(); } }, '🔊 Écouter')
    );

    ask();
  }
};

HEROES.oeil = { cap: '#e056a0', scarf: '#b93c80' };
HEROES.couleurs = { cap: '#4dd0e1', scarf: '#26a8ba' };
HEROES.perles = { cap: '#d9a400', scarf: '#a87c00' };
HEROES.suites = { cap: '#7e57c2', scarf: '#5e3a9e' };

GAMES.push(oeilGame, couleursGame, perlesGame, suitesGame);
renderHome();
