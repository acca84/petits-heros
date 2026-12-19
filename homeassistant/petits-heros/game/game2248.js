'use strict';

/* =====================================================================
   JEU SURPRISE — 2248 : assembler les nombres (2 + 2 = 4, 4 + 4 = 8…)
   Pour ouvrir ce jeu, l'enfant dépense le nombre de points choisi par
   le parent dans l'espace parent.
   ===================================================================== */

const G2248_COLORS = {
  2: ['#eee4da', '#776e65'],
  4: ['#ede0c8', '#776e65'],
  8: ['#f2b179', '#ffffff'],
  16: ['#f59563', '#ffffff'],
  32: ['#f67c5f', '#ffffff'],
  64: ['#f65e3b', '#ffffff'],
  128: ['#edcf72', '#ffffff'],
  256: ['#edcc61', '#ffffff'],
  512: ['#edc850', '#ffffff'],
  1024: ['#edc53f', '#ffffff'],
  2048: ['#edc22e', '#ffffff'],
  4096: ['#3c3a32', '#ffffff']
};

/* une ligne de 4 cases, rangée vers la case 0 (le bord choisi) */
function g2248Slide(line) {
  const nums = line.filter((v) => v > 0);
  const out = [];
  let gained = 0;
  for (let i = 0; i < nums.length; i++) {
    if (i + 1 < nums.length && nums[i] === nums[i + 1]) {
      const v = nums[i] * 2;
      out.push(v);
      gained += v;
      i++;
    } else {
      out.push(nums[i]);
    }
  }
  while (out.length < line.length) out.push(0);
  return { out, gained };
}

/* une grille 4 × 4, déplacement dans une des 4 directions */
function g2248Move(grid, dir) {
  const SIZE = 4;
  const next = new Array(SIZE * SIZE).fill(0);
  const merged = new Set();
  let gained = 0;
  const at = (r, c) => grid[r * SIZE + c];
  for (let i = 0; i < SIZE; i++) {
    const line = [];
    const cells = [];
    for (let j = 0; j < SIZE; j++) {
      if (dir === 'left') { line.push(at(i, j)); cells.push(i * SIZE + j); }
      else if (dir === 'right') { line.push(at(i, SIZE - 1 - j)); cells.push(i * SIZE + (SIZE - 1 - j)); }
      else if (dir === 'up') { line.push(at(j, i)); cells.push(j * SIZE + i); }
      else { line.push(at(SIZE - 1 - j, i)); cells.push((SIZE - 1 - j) * SIZE + i); }
    }
    const res = g2248Slide(line);
    gained += res.gained;
    const doubled = line.filter((v) => v > 0);
    let k = 0;
    for (let j = 0; j < SIZE; j++) {
      next[cells[j]] = res.out[j];
      if (res.out[j] > 0) {
        if (res.out[j] !== doubled[k]) merged.add(cells[j]);
        k++;
      }
    }
  }
  return { grid: next, gained, merged };
}

function g2248CanMove(grid) {
  const SIZE = 4;
  for (let i = 0; i < SIZE * SIZE; i++) {
    if (!grid[i]) return true;
  }
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const v = grid[r * SIZE + c];
      if (c + 1 < SIZE && grid[r * SIZE + c + 1] === v) return true;
      if (r + 1 < SIZE && grid[(r + 1) * SIZE + c] === v) return true;
    }
  }
  return false;
}

const game2248 = {
  id: '2248',
  title: '2248',
  emoji: '🔢',
  color: '#2bb3c0',
  desc: 'Glisse les nombres : 2 + 2 = 4, 4 + 4 = 8… jusqu’à 2048 !',
  fun: true,
  cost: 20,
  start() {
    const SIZE = 4;
    const GOAL = 2048;
    const DIRS = [
      { key: 'up', label: '⬆️', name: ' haut' },
      { key: 'left', label: '⬅️', name: ' gauche' },
      { key: 'down', label: '⬇️', name: ' bas' },
      { key: 'right', label: '➡️', name: ' droite' }
    ];
    let grid = new Array(SIZE * SIZE).fill(0);
    let score = 0;
    let done = false;

    const prompt = el('p', { class: 'prompt', text: 'Glisse sur la grille ou touche une flèche.' });
    const scoreBar = el('p', { class: 'g2248-score' });
    const board = el('div', { class: 'g2248-board', 'aria-label': 'Grille du 2248' });
    const pad = el('div', { class: 'g2248-pad' });

    const drawScore = () => {
      scoreBar.textContent = `Score : ${score} · Record : ${Math.max(score, bestScore('2248'))}`;
    };

    function spawn() {
      const empty = [];
      grid.forEach((v, i) => { if (!v) empty.push(i); });
      if (!empty.length) return -1;
      const idx = pick(empty);
      grid[idx] = Math.random() < 0.9 ? 2 : 4;
      return idx;
    }

    function render(newIdx, merged) {
      board.innerHTML = '';
      for (let i = 0; i < SIZE * SIZE; i++) {
        const cell = el('div', { class: 'g2248-cell' });
        const v = grid[i];
        if (v) {
          const colors = G2248_COLORS[v] || G2248_COLORS[4096];
          const tile = el('div', {
            class: 'g2248-tile' + (v >= 1024 ? ' small' : '') +
              (newIdx === i || (merged && merged.has(i)) ? ' pop' : ''),
            text: String(v),
            style: `background:${colors[0]};color:${colors[1]}`
          });
          cell.append(tile);
        }
        board.append(cell);
      }
      drawScore();
    }

    function finish(win) {
      if (done) return;
      done = true;
      const best = saveBest('2248', score);
      sfx.win();
      if (win) confetti();
      stage.progress(1, 1);
      stage.reset();
      stage.body().append(
        el('div', { class: 'result' },
          el('div', { class: 'result-emoji', text: win ? '🏆' : '🎲' }),
          el('h2', { text: win ? 'Bravo, tu as fait 2048 !' : 'Bien joué !' }),
          el('p', { text: `Score : ${score}` }),
          el('p', { text: `Ton record : ${best}` }),
          el('p', { text: 'Rejouer dépense encore des points 🎟️' })
        )
      );
      stage.footer().append(
        el('button', { class: 'btn btn-green', onclick: () => playFun(game2248) }, '↻ Rejouer'),
        el('button', { class: 'btn btn-ghost', onclick: goHome }, '🏠 Autres jeux')
      );
    }

    function move(dir) {
      if (done) return;
      const res = g2248Move(grid, dir);
      let changed = false;
      for (let i = 0; i < grid.length; i++) {
        if (grid[i] !== res.grid[i]) { changed = true; break; }
      }
      if (!changed) {
        sfx.tap();
        return;
      }
      grid = res.grid;
      score += res.gained;
      if (res.gained > 0) beep(660, 0.08);
      else sfx.tap();
      const newIdx = spawn();
      render(newIdx, res.merged);

      if (grid.some((v) => v >= GOAL)) {
        setTimeout(() => finish(true), 450);
        return;
      }
      if (!g2248CanMove(grid)) {
        setTimeout(() => finish(false), 450);
      }
    }

    /* au départ, toutes les cases ont un nombre */
    function fillStart() {
      for (let tries = 0; tries < 40; tries++) {
        for (let i = 0; i < SIZE * SIZE; i++) grid[i] = Math.random() < 0.86 ? 2 : 4;
        if (g2248CanMove(grid)) return;
      }
      for (let i = 0; i < SIZE * SIZE; i++) grid[i] = 2;
    }

    /* glisser sur la grille : doigt ou souris */
    let swipe = null;
    board.addEventListener('pointerdown', (e) => {
      if (done) return;
      audio();
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { board.setPointerCapture(e.pointerId); } catch (err) { /* pointeur synthétique */ }
    });
    const swipeEnd = (e, cancelled) => {
      if (!swipe || e.pointerId !== swipe.id) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      swipe = null;
      if (cancelled) return;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
      else move(dy > 0 ? 'down' : 'up');
    };
    board.addEventListener('pointerup', (e) => swipeEnd(e, false));
    board.addEventListener('pointercancel', (e) => swipeEnd(e, true));

    /* flèches pour celles et ceux qui préfèrent toucher */
    const mkDir = (d) => el('button', {
      class: 'g2248-arrow',
      type: 'button',
      'aria-label': 'Déplacer vers' + d.name,
      onclick: () => move(d.key)
    }, d.label);
    pad.append(
      el('span'),
      mkDir(DIRS[0]),
      el('span'),
      mkDir(DIRS[1]),
      mkDir(DIRS[2]),
      mkDir(DIRS[3])
    );

    stage.body().append(prompt, scoreBar, el('div', { class: 'g2248-wrap' }, board, pad));
    stage.progress(0, 1);
    fillStart();
    render(-1, null);
    speak('2248. Assemble les nombres : deux et deux font quatre.', 0.95);

    stage.footer().append(
      el('button', { class: 'btn btn-ghost btn-small', onclick: goHome }, '🏠 Autres jeux')
    );
  }
};

HEROES['2248'] = { cap: '#2bb3c0', scarf: '#178a95' };

FUN_GAMES.push(game2248);
renderHome();
