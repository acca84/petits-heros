'use strict';

/* =====================================================================
   JEU SURPRISE — Casse-briques : la balle rebondit sur la raquette et
   casse toutes les briques.
   Pour ouvrir ce jeu, l'enfant dépense le nombre de points choisi par
   le parent dans l'espace parent.
   ===================================================================== */

const gameBriques = {
  id: 'briques',
  title: 'Casse-briques',
  emoji: '🧱',
  color: '#ff8a3d',
  desc: 'Fais rebondir la balle et casse toutes les briques !',
  fun: true,
  cost: 20,
  start() {
    const W = 360;
    const H = 460;
    const COLS = 5;
    const ROWS = 4;
    const MARGIN = 14;
    const GAP = 6;
    const BRICK_H = 24;
    const BRICK_TOP = 46;
    const BRICK_W = (W - MARGIN * 2 - GAP * (COLS - 1)) / COLS;
    const PAD_W = 88;
    const PAD_H = 16;
    const PAD_Y = H - 34;
    const BALL_R = 8;
    const MAX_SPEED = 420;
    const ROW_COLORS = ['#ff6b6b', '#ffb703', '#38c98a', '#3f9bff'];

    let bricks = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        bricks.push({
          x: MARGIN + c * (BRICK_W + GAP),
          y: BRICK_TOP + r * (BRICK_H + GAP),
          w: BRICK_W,
          h: BRICK_H,
          color: ROW_COLORS[r % ROW_COLORS.length],
          alive: true
        });
      }
    }
    const total = bricks.length;
    let broken = 0;
    let score = 0;
    let lives = 3;
    let paddleX = (W - PAD_W) / 2;
    const ball = { x: W / 2, y: PAD_Y - BALL_R - 1, vx: 0, vy: 0 };
    let launched = false;
    let done = false;
    let raf = 0;
    let last = 0;

    const prompt = el('p', { class: 'prompt', text: 'Bouge la raquette et casse les briques !' });
    const scoreBar = el('p', { class: 'gb-score' });
    const canvas = el('canvas', { class: 'gb-canvas', 'aria-label': 'Jeu de casse-briques' });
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
      const best = Math.max(score, bestScore('briques'));
      scoreBar.textContent = `Briques : ${broken}/${total} · ${'❤️'.repeat(Math.max(0, lives))} · Record : ${best}`;
    }

    function draw() {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#dff1ff');
      g.addColorStop(1, '#f6fbff');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      bricks.forEach((b) => {
        if (!b.alive) return;
        ctx.fillStyle = 'rgba(23,50,74,.15)';
        rrect(b.x, b.y + 3, b.w, b.h, 7);
        ctx.fill();
        ctx.fillStyle = b.color;
        rrect(b.x, b.y, b.w, b.h, 7);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        rrect(b.x + 5, b.y + 4, b.w - 10, 5, 3);
        ctx.fill();
      });

      /* raquette */
      ctx.fillStyle = 'rgba(23,50,74,.18)';
      rrect(paddleX, PAD_Y + 4, PAD_W, PAD_H, 8);
      ctx.fill();
      ctx.fillStyle = '#2b5b7f';
      rrect(paddleX, PAD_Y, PAD_W, PAD_H, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      rrect(paddleX + 8, PAD_Y + 4, PAD_W - 16, 4, 2);
      ctx.fill();

      /* balle */
      ctx.fillStyle = 'rgba(23,50,74,.18)';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y + 3, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff8a3d';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.beginPath();
      ctx.arc(ball.x - 2.5, ball.y - 2.5, 2.6, 0, Math.PI * 2);
      ctx.fill();

      if (!launched) {
        ctx.fillStyle = '#24527a';
        ctx.font = '800 19px "Baloo 2", "Nunito", "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Touche l’écran pour lancer !', W / 2, H * 0.62);
        ctx.textAlign = 'start';
      }
    }

    function launch() {
      launched = true;
      const speed = 250;
      const a = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.35);
      ball.vx = speed * Math.sin(a);
      ball.vy = -speed * Math.cos(a);
    }

    function resetBall() {
      launched = false;
      ball.vx = 0;
      ball.vy = 0;
      ball.x = paddleX + PAD_W / 2;
      ball.y = PAD_Y - BALL_R - 1;
    }

    function finish(win) {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      stopHold();
      window.removeEventListener('keydown', onKey);
      const best = saveBest('briques', score);
      sfx.win();
      if (win) confetti();
      stage.progress(win ? 1 : 0, 1);
      stage.reset();
      stage.body().append(
        el('div', { class: 'result' },
          el('div', { class: 'result-emoji', text: win ? '🏆' : '🧱' }),
          el('h2', { text: win ? 'Bravo, toutes les briques sont cassées !' : 'Bien joué !' }),
          el('p', { text: `Score : ${score}` }),
          el('p', { text: `Ton record : ${best}` }),
          el('p', { text: 'Rejouer dépense encore des points 🎟️' })
        )
      );
      stage.footer().append(
        el('button', { class: 'btn btn-green', onclick: () => playFun(gameBriques) }, '↻ Rejouer'),
        el('button', { class: 'btn btn-ghost', onclick: goHome }, '🏠 Autres jeux')
      );
    }

    function clampSpeed() {
      const sp = Math.hypot(ball.vx, ball.vy);
      if (sp > MAX_SPEED) {
        ball.vx *= MAX_SPEED / sp;
        ball.vy *= MAX_SPEED / sp;
      }
    }

    function step(dt) {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      /* murs */
      if (ball.x - BALL_R < 0) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); beep(880, 0.03, 'sine', 0, 0.05); }
      if (ball.x + BALL_R > W) { ball.x = W - BALL_R; ball.vx = -Math.abs(ball.vx); beep(880, 0.03, 'sine', 0, 0.05); }
      if (ball.y - BALL_R < 0) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); beep(880, 0.03, 'sine', 0, 0.05); }

      /* raquette */
      if (ball.vy > 0 && ball.y + BALL_R >= PAD_Y && ball.y - BALL_R <= PAD_Y + PAD_H &&
          ball.x >= paddleX - BALL_R && ball.x <= paddleX + PAD_W + BALL_R) {
        ball.y = PAD_Y - BALL_R;
        const rel = Math.max(-1, Math.min(1, (ball.x - (paddleX + PAD_W / 2)) / (PAD_W / 2)));
        const sp = Math.min(MAX_SPEED, Math.max(250, Math.hypot(ball.vx, ball.vy) * 1.02));
        const a = rel * 1.05;
        ball.vx = sp * Math.sin(a);
        ball.vy = -sp * Math.cos(a);
        beep(520, 0.05, 'sine', 0, 0.1);
      }

      /* briques */
      for (let i = 0; i < bricks.length; i++) {
        const b = bricks[i];
        if (!b.alive) continue;
        const cx = Math.max(b.x, Math.min(ball.x, b.x + b.w));
        const cy = Math.max(b.y, Math.min(ball.y, b.y + b.h));
        const dx = ball.x - cx;
        const dy = ball.y - cy;
        if (dx * dx + dy * dy > BALL_R * BALL_R) continue;
        b.alive = false;
        broken++;
        score += 10;
        const insideX = ball.x > b.x && ball.x < b.x + b.w;
        const insideY = ball.y > b.y && ball.y < b.y + b.h;
        if (insideX && !insideY) ball.vy = -ball.vy;
        else if (insideY && !insideX) ball.vx = -ball.vx;
        else { ball.vx = -ball.vx; ball.vy = -ball.vy; }
        ball.vx *= 1.01;
        ball.vy *= 1.01;
        clampSpeed();
        beep(620 + (ROWS - 1 - Math.floor((b.y - BRICK_TOP) / (BRICK_H + GAP))) * 70, 0.06, 'sine', 0, 0.12);
        drawScore();
        if (broken >= total) {
          finish(true);
          return;
        }
        break;
      }

      /* balle tombée */
      if (ball.y - BALL_R > H) {
        lives--;
        drawScore();
        beep(180, 0.24, 'triangle', 0, 0.14);
        if (lives <= 0) {
          finish(false);
          return;
        }
        resetBall();
      }
    }

    function tick(now) {
      if (done || activeGame !== gameBriques) { stopHold(); return; }
      const dt = Math.min(0.032, last ? (now - last) / 1000 : 0.016);
      last = now;
      if (!launched) {
        ball.x = paddleX + PAD_W / 2;
        ball.y = PAD_Y - BALL_R - 1;
      } else {
        const dist = Math.hypot(ball.vx, ball.vy) * dt;
        const steps = Math.max(1, Math.ceil(dist / 3));
        for (let s = 0; s < steps && !done; s++) step(dt / steps);
      }
      if (done) return;
      draw();
      raf = requestAnimationFrame(tick);
    }

    function setPaddle(clientX) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      const x = (clientX - rect.left) * (W / rect.width);
      paddleX = Math.max(0, Math.min(W - PAD_W, x - PAD_W / 2));
    }
    function nudge(dir) {
      paddleX = Math.max(0, Math.min(W - PAD_W, paddleX + dir * 26));
    }

    let holdTimer = 0;
    function stopHold() {
      if (holdTimer) { clearInterval(holdTimer); holdTimer = 0; }
    }
    function startHold(dir) {
      if (done) return;
      audio();
      stopHold();
      nudge(dir);
      if (!launched) launch();
      holdTimer = setInterval(() => {
        if (done || activeGame !== gameBriques) { stopHold(); return; }
        nudge(dir);
      }, 45);
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (done) return;
      audio();
      setPaddle(e.clientX);
      if (!launched) launch();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (done) return;
      if (e.pointerType !== 'mouse' || e.buttons) setPaddle(e.clientX);
    });

    function mkArrow(dir, label, name) {
      const b = el('button', { class: 'gb-arrow', type: 'button', 'aria-label': 'Déplacer la raquette vers ' + name }, label);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); startHold(dir); });
      b.addEventListener('pointerup', stopHold);
      b.addEventListener('pointercancel', stopHold);
      b.addEventListener('pointerleave', stopHold);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      return b;
    }
    const pad = el('div', { class: 'gb-pad' },
      mkArrow(-1, '⬅️', 'la gauche'),
      mkArrow(1, '➡️', 'la droite')
    );

    function onKey(e) {
      if (activeGame !== gameBriques) {
        window.removeEventListener('keydown', onKey);
        return;
      }
      if (e.key === 'ArrowLeft') { nudge(-1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { nudge(1); e.preventDefault(); }
      else if ((e.key === ' ' || e.key === 'ArrowUp') && !launched && !done) { audio(); launch(); e.preventDefault(); }
    }
    window.addEventListener('keydown', onKey);

    stage.body().append(prompt, scoreBar, el('div', { class: 'gb-wrap' }, canvas, pad));
    stage.progress(0, 1);
    drawScore();
    resetBall();
    draw();
    raf = requestAnimationFrame(tick);
    speak('Casse-briques. Bouge la raquette avec ton doigt, puis casse toutes les briques.', 0.95);

    stage.footer().append(
      el('button', { class: 'btn btn-ghost btn-small', onclick: goHome }, '🏠 Autres jeux')
    );
  }
};

HEROES['briques'] = { cap: '#ff8a3d', scarf: '#d96a1f' };

FUN_GAMES.push(gameBriques);
renderHome();
