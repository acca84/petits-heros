'use strict';

/* =====================================================================
   JEU SURPRISE — La grenouille : elle doit traverser la route sans se
   faire toucher par les voitures, jusqu'à l'herbe du haut.
   Pour ouvrir ce jeu, l'enfant dépense le nombre de points choisi par
   le parent dans l'espace parent.
   ===================================================================== */

const gameFrog = {
  id: 'frog',
  title: 'La grenouille',
  emoji: '🐸',
  color: '#43b85a',
  desc: 'Traverse la route sans toucher les voitures !',
  fun: true,
  cost: 20,
  start() {
    const W = 360;
    const H = 486;
    const COLS = 9;
    const ROWS = 9;
    const COL_W = W / COLS;
    const ROW_H = H / ROWS;
    const START_COL = 4;
    const START_ROW = 8;
    const GOAL = 3;

    const LANE_DEFS = [
      { dir: -1, speed: 52, n: 3, w: 72, colors: ['#ff6b6b', '#ffb703'] },
      { dir: 1, speed: 42, n: 2, w: 98, colors: ['#3f9bff', '#38c98a'] },
      { dir: -1, speed: 62, n: 3, w: 68, colors: ['#a06bff', '#ff8a3d'] },
      { dir: 1, speed: 54, n: 2, w: 104, colors: ['#ffb703', '#2bb3c0'] },
      { dir: -1, speed: 46, n: 3, w: 74, colors: ['#38c98a', '#ff6b6b'] },
      { dir: 1, speed: 66, n: 3, w: 68, colors: ['#3f9bff', '#a06bff'] }
    ];

    const lanes = LANE_DEFS.map((d, i) => {
      const row = i + 1;
      const gap = 110;
      const cycle = W + d.w + gap;
      const spacing = cycle / d.n;
      const offset = 40 + row * 53;
      const wrap = (x) => {
        const L = cycle;
        return (((x + d.w + gap) % L) + L) % L - d.w - gap;
      };
      const cars = [];
      for (let k = 0; k < d.n; k++) {
        cars.push({
          x: wrap(k * spacing + offset),
          w: d.w,
          color: d.colors[k % d.colors.length],
          wrap
        });
      }
      return { row, dir: d.dir, speed: d.speed, cars };
    });

    let col = START_COL;
    let row = START_ROW;
    let vis = { x: (START_COL + 0.5) * COL_W, y: (START_ROW + 0.5) * ROW_H };
    let tween = null;
    let crossings = 0;
    let score = 0;
    let lives = 3;
    let mul = 1;
    let done = false;
    let raf = 0;
    let last = 0;
    let hurtUntil = 0;
    let safeUntil = 0;

    const prompt = el('p', { class: 'prompt', text: 'Traverse la route jusqu’à l’herbe !' });
    const scoreBar = el('p', { class: 'gf-score' });
    const canvas = el('canvas', { class: 'gf-canvas', 'aria-label': 'La grenouille traverse la route' });
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    function rrect(x, y, w, h, rad) {
      const r = Math.min(rad, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function drawScore() {
      const best = Math.max(score, bestScore('frog'));
      scoreBar.textContent = `Traversées : ${crossings}/${GOAL} · ${'🐸'.repeat(Math.max(0, lives))} · Record : ${best}`;
    }

    function drawFrog(x, y) {
      /* pattes */
      ctx.fillStyle = '#2f9a48';
      ctx.beginPath();
      ctx.ellipse(x - 12, y + 10, 7, 4.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + 12, y + 10, 7, 4.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      /* corps */
      ctx.fillStyle = '#43b85a';
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 15, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      /* ventre */
      ctx.fillStyle = '#c9f0a8';
      ctx.beginPath();
      ctx.ellipse(x, y + 7, 9, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      /* yeux */
      ctx.fillStyle = '#43b85a';
      ctx.beginPath();
      ctx.arc(x - 8, y - 9, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 8, y - 9, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - 8, y - 10, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 8, y - 10, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22313f';
      ctx.beginPath();
      ctx.arc(x - 7, y - 10, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 9, y - 10, 2, 0, Math.PI * 2);
      ctx.fill();
      /* sourire */
      ctx.strokeStyle = '#1f6d32';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y + 3, 6, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    function drawCar(x, y, w, color) {
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      rrect(x + 2, y + 5, w, 30, 10);
      ctx.fill();
      /* roues */
      ctx.fillStyle = '#22313f';
      ctx.beginPath();
      ctx.arc(x + 18, y + 33, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + w - 18, y + 33, 6, 0, Math.PI * 2);
      ctx.fill();
      /* carrosserie */
      ctx.fillStyle = color;
      rrect(x, y, w, 30, 10);
      ctx.fill();
      /* toit et vitres */
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      rrect(x + w * 0.24, y + 5, w * 0.52, 11, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      rrect(x + 5, y + 3, w - 10, 4, 2);
      ctx.fill();
    }

    function draw() {
      /* herbe */
      ctx.fillStyle = '#8fd46a';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#a7e07f';
      ctx.fillRect(0, 0, W, ROW_H);
      for (let r = 7; r <= 8; r++) {
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.fillRect(0, r * ROW_H + ROW_H - 6, W, 6);
      }
      /* petites fleurs sur l'herbe du haut */
      const flowers = ['#ff6b6b', '#ffb703', '#ffffff'];
      for (let i = 0; i < 6; i++) {
        const fx = 26 + i * 62;
        const fy = 16 + (i % 2) * 20;
        ctx.fillStyle = '#2f9a48';
        ctx.fillRect(fx - 1, fy, 2, 10);
        ctx.fillStyle = flowers[i % flowers.length];
        ctx.beginPath();
        ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      /* route */
      ctx.fillStyle = '#5c6673';
      ctx.fillRect(0, ROW_H, W, 6 * ROW_H);
      for (let r = 1; r <= 6; r++) {
        if (r >= 2) {
          ctx.strokeStyle = 'rgba(255,255,255,.35)';
          ctx.lineWidth = 2;
          ctx.setLineDash([16, 14]);
          ctx.beginPath();
          ctx.moveTo(0, r * ROW_H);
          ctx.lineTo(W, r * ROW_H);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
      /* voitures */
      lanes.forEach((lane) => {
        const y = lane.row * ROW_H + 9;
        lane.cars.forEach((car) => drawCar(car.x, y, car.w, car.color));
      });
      /* grenouille */
      const now = performance.now();
      const blink = now < hurtUntil && Math.floor(now / 80) % 2 === 0;
      if (!blink) drawFrog(vis.x, vis.y);
    }

    function resetFrog() {
      col = START_COL;
      row = START_ROW;
      vis.x = (col + 0.5) * COL_W;
      vis.y = (row + 0.5) * ROW_H;
      tween = null;
    }

    function finish(win) {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      const best = saveBest('frog', score);
      sfx.win();
      if (win) confetti();
      stage.progress(win ? 1 : 0, 1);
      stage.reset();
      stage.body().append(
        el('div', { class: 'result' },
          el('div', { class: 'result-emoji', text: win ? '🏆' : '🐸' }),
          el('h2', { text: win ? 'Bravo, la grenouille a traversé !' : 'Bien joué !' }),
          el('p', { text: `Traversées : ${crossings}` }),
          el('p', { text: `Score : ${score}` }),
          el('p', { text: `Ton record : ${best}` }),
          el('p', { text: 'Rejouer dépense encore des points 🎟️' })
        )
      );
      stage.footer().append(
        el('button', { class: 'btn btn-green', onclick: () => playFun(gameFrog) }, '↻ Rejouer'),
        el('button', { class: 'btn btn-ghost', onclick: goHome }, '🏠 Autres jeux')
      );
    }

    function arriveHome() {
      crossings++;
      score += 100;
      stage.progress(crossings, GOAL);
      drawScore();
      beep(660, 0.09);
      beep(880, 0.12, 'sine', 0.09);
      beep(1175, 0.16, 'sine', 0.2);
      if (crossings >= GOAL) {
        finish(true);
        return;
      }
      mul = Math.min(1.6, mul * 1.12);
      resetFrog();
      safeUntil = performance.now() + 500;
      speak(`Traversée ${crossings} sur ${GOAL}. Les voitures vont un peu plus vite !`, 0.95);
    }

    function hitFrog() {
      const now = performance.now();
      if (now < safeUntil || done) return;
      lives--;
      drawScore();
      beep(180, 0.22, 'triangle', 0, 0.14);
      hurtUntil = now + 300;
      if (lives <= 0) {
        finish(false);
        return;
      }
      resetFrog();
      safeUntil = now + 900;
    }

    function move(dc, dr) {
      if (done) return;
      audio();
      const nc = col + dc;
      const nr = row + dr;
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) {
        sfx.tap();
        return;
      }
      col = nc;
      row = nr;
      tween = {
        fromX: vis.x,
        fromY: vis.y,
        toX: (col + 0.5) * COL_W,
        toY: (row + 0.5) * ROW_H,
        t: 0
      };
      beep(440, 0.04, 'sine', 0, 0.06);
    }

    function hitsCar() {
      for (let i = 0; i < lanes.length; i++) {
        const lane = lanes[i];
        const cy = lane.row * ROW_H + 9;
        if (vis.y + 13 < cy + 4 || vis.y - 13 > cy + 32) continue;
        for (let k = 0; k < lane.cars.length; k++) {
          const car = lane.cars[k];
          if (vis.x + 11 > car.x + 4 && vis.x - 11 < car.x + car.w - 4) return true;
        }
      }
      return false;
    }

    function tick(now) {
      if (done || activeGame !== gameFrog) return;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;

      lanes.forEach((lane) => {
        lane.cars.forEach((car) => {
          car.x = car.wrap(car.x + lane.dir * lane.speed * mul * dt);
        });
      });

      if (tween) {
        tween.t += dt / 0.12;
        if (tween.t >= 1) {
          vis.x = tween.toX;
          vis.y = tween.toY;
          tween = null;
        } else {
          vis.x = tween.fromX + (tween.toX - tween.fromX) * tween.t;
          vis.y = tween.fromY + (tween.toY - tween.fromY) * tween.t;
        }
      }

      if (!tween && row === 0) {
        arriveHome();
        if (done) return;
      } else if (hitsCar()) {
        hitFrog();
        if (done) return;
      }

      draw();
      raf = requestAnimationFrame(tick);
    }

    /* glisser sur l'image : doigt ou souris */
    let swipe = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (done) return;
      audio();
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointeur synthétique */ }
    });
    const swipeEnd = (e, cancelled) => {
      if (!swipe || e.pointerId !== swipe.id) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      swipe = null;
      if (cancelled) return;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1, 0);
      else move(0, dy > 0 ? 1 : -1);
    };
    canvas.addEventListener('pointerup', (e) => swipeEnd(e, false));
    canvas.addEventListener('pointercancel', (e) => swipeEnd(e, true));

    /* flèches pour celles et ceux qui préfèrent toucher */
    const mkArrow = (label, dc, dr, name) => el('button', {
      class: 'gf-arrow',
      type: 'button',
      'aria-label': 'Sauter vers ' + name,
      onclick: () => move(dc, dr)
    }, label);
    const pad = el('div', { class: 'gf-pad' },
      el('span'),
      mkArrow('⬆️', 0, -1, 'le haut'),
      el('span'),
      mkArrow('⬅️', -1, 0, 'la gauche'),
      mkArrow('⬇️', 0, 1, 'le bas'),
      mkArrow('➡️', 1, 0, 'la droite')
    );

    function onKey(e) {
      if (activeGame !== gameFrog) {
        window.removeEventListener('keydown', onKey);
        return;
      }
      if (e.key === 'ArrowUp') { move(0, -1); e.preventDefault(); }
      else if (e.key === 'ArrowDown') { move(0, 1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { move(-1, 0); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { move(1, 0); e.preventDefault(); }
    }
    window.addEventListener('keydown', onKey);

    stage.body().append(prompt, scoreBar, el('div', { class: 'gf-wrap' }, canvas, pad));
    stage.progress(0, GOAL);
    drawScore();
    draw();
    raf = requestAnimationFrame(tick);
    speak('La grenouille traverse la route. Saute jusqu’à l’herbe, sans toucher les voitures.', 0.95);

    stage.footer().append(
      el('button', { class: 'btn btn-ghost btn-small', onclick: goHome }, '🏠 Autres jeux')
    );
  }
};

HEROES['frog'] = { cap: '#43b85a', scarf: '#2c8c3f' };

FUN_GAMES.push(gameFrog);
renderHome();
