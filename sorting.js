'use strict';

/* =====================================================================
   JEU — LES FORMES : trier par couleur, par forme et par taille
   ===================================================================== */

const SORT_COLORS = [
  { id: 'rouge', hex: '#ff5a5a', name: 'rouge' },
  { id: 'bleu', hex: '#3f9bff', name: 'bleu' },
  { id: 'jaune', hex: '#ffc107', name: 'jaune' },
  { id: 'vert', hex: '#38c98a', name: 'vert' },
  { id: 'violet', hex: '#a06bff', name: 'violet' },
  { id: 'orange', hex: '#ff8a3d', name: 'orange' }
];

const SORT_SHAPES = [
  { id: 'rond', name: 'rond' },
  { id: 'carre', name: 'carré' },
  { id: 'triangle', name: 'triangle' },
  { id: 'etoile', name: 'étoile' }
];

const SORT_PATHS = {
  rond: '<circle cx="50" cy="50" r="41"/>',
  carre: '<rect x="9" y="9" width="82" height="82" rx="9"/>',
  triangle: '<path d="M50 7 L95 91 L5 91 Z"/>',
  etoile: '<path d="M50 4 L62 37 L97 38 L69 59 L80 93 L50 72 L20 93 L31 59 L3 38 L38 37 Z"/>'
};

/* petite forme en SVG : scale = 0..1 (taille relative dans son cadre) */
function sortShape(shape, hex, scale) {
  const path = SORT_PATHS[shape] || SORT_PATHS.rond;
  const pct = Math.round((scale || 1) * 100);
  return `<svg class="sort-svg" viewBox="0 0 100 100" style="width:${pct}%" aria-hidden="true">` +
    `<g fill="${hex}" stroke="rgba(23,50,74,.18)" stroke-width="3">${path}</g></svg>`;
}

const SORT_NEUTRAL = '#5b7691';

function sortRounds() {
  const colors = sample(SORT_COLORS, 2);
  const shapes = sample(SORT_SHAPES, 2);
  const oneColor = pick(SORT_COLORS);

  const byColor = {
    consigne: 'Trie les formes par couleur.',
    bins: colors.map((c) => ({ key: c.id, label: c.name, icon: c.hex })),
    items: Array.from({ length: 6 }, (_, i) => ({
      group: colors[i % 2].id,
      shape: 'rond',
      hex: colors[i % 2].hex,
      scale: 0.82,
      label: 'rond ' + colors[i % 2].name
    }))
  };

  const byShape = {
    consigne: 'Trie les formes par forme.',
    bins: shapes.map((s) => ({ key: s.id, label: s.name, icon: SORT_NEUTRAL, shape: s.id })),
    items: Array.from({ length: 6 }, (_, i) => ({
      group: shapes[i % 2].id,
      shape: shapes[i % 2].id,
      hex: oneColor.hex,
      scale: 0.82,
      label: shapes[i % 2].name + ' ' + oneColor.name
    }))
  };

  const bySize = {
    consigne: 'Trie les formes par taille : les petites et les grandes.',
    bins: [
      { key: 'petit', label: 'Petits', icon: SORT_NEUTRAL, shape: 'rond', scale: 0.46 },
      { key: 'grand', label: 'Grands', icon: SORT_NEUTRAL, shape: 'rond', scale: 0.95 }
    ],
    items: Array.from({ length: 6 }, (_, i) => ({
      group: i % 2 ? 'petit' : 'grand',
      shape: 'rond',
      hex: oneColor.hex,
      scale: i % 2 ? 0.5 : 0.9,
      label: (i % 2 ? 'petit' : 'grand') + ' rond ' + oneColor.name
    }))
  };

  return [byColor, byShape, bySize].map((r) => ({ ...r, items: shuffle(r.items) }));
}

const sortingGame = {
  id: 'trier',
  title: 'Les formes',
  emoji: '🧩',
  color: '#ff8a3d',
  desc: 'Trie les formes par couleur, par forme et par taille.',
  start() {
    const TOTAL = 18;
    const rounds = sortRounds();
    let round = 0;
    let placed = 0;
    let score = 0;
    let selected = null;
    let locked = false;

    const prompt = el('p', { class: 'prompt' });
    const help = el('p', { class: 'sort-help', text: 'Glisse une forme dans un panier, ou touche une forme puis un panier.' });
    const pool = el('div', { class: 'sort-pool' });
    const binsBox = el('div', { class: 'sort-bins' });

    stage.body().append(heroEl('trier', 'mascot hero small'), prompt, help, pool, binsBox);

    function startRound() {
      const r = rounds[round];
      selected = null;
      active = null;
      placed = 0;
      locked = false;
      prompt.textContent = r.consigne;
      stage.progress(round * 6, TOTAL);
      pool.innerHTML = '';
      binsBox.innerHTML = '';
      binsBox.classList.remove('ready');
      setOverBin(null);
      speak(r.consigne, 0.92);

      r.items.forEach((obj) => {
        const btn = el('button', { class: 'sort-item', type: 'button', 'aria-label': obj.label });
        btn.dataset.group = obj.group;
        btn.innerHTML = sortShape(obj.shape, obj.hex, obj.scale);
        makeDraggable(btn);
        pool.append(btn);
      });

      r.bins.forEach((bin) => {
        const items = el('div', { class: 'sort-bin-items' });
        const btn = el('button', { class: 'sort-bin', type: 'button', 'aria-label': 'Panier ' + bin.label },
          el('span', { class: 'sort-bin-icon', html: sortShape(bin.shape || 'rond', bin.icon, bin.scale || 0.72) }),
          el('span', { class: 'sort-bin-label', text: bin.label }),
          items
        );
        btn.dataset.group = bin.key;
        btn._items = items;
        btn.addEventListener('click', () => drop(btn));
        binsBox.append(btn);
      });
    }

    function select(btn) {
      if (locked || !btn || !btn.isConnected || btn.classList.contains('gone')) return;
      sfx.tap();
      if (selected === btn) {
        btn.classList.remove('sel');
        selected = null;
        binsBox.classList.remove('ready');
        return;
      }
      if (selected) selected.classList.remove('sel');
      selected = btn;
      btn.classList.add('sel');
      binsBox.classList.add('ready');
    }

    /* ---- glisser-déposer : doigt ou souris ----
       Les écoutes sont sur le document : le dépôt arrive toujours, même si
       le doigt sort de la forme ou si le navigateur lâche la capture. */
    let active = null;
    let overBin = null;
    let suppressClick = false;

    function binUnder(x, y) {
      const node = document.elementFromPoint(x, y);
      const hit = node ? node.closest('.sort-bin') : null;
      if (hit) return hit;
      /* un peu de marge autour du panier : le doigt peut viser à côté */
      let best = null;
      let bestD = 30;
      binsBox.querySelectorAll('.sort-bin').forEach((bin) => {
        const r = bin.getBoundingClientRect();
        const dx = Math.max(r.left - x, 0, x - r.right);
        const dy = Math.max(r.top - y, 0, y - r.bottom);
        const d = Math.hypot(dx, dy);
        if (d < bestD) { bestD = d; best = bin; }
      });
      return best;
    }

    function setOverBin(bin) {
      if (overBin === bin) return;
      if (overBin) overBin.classList.remove('over');
      overBin = bin;
      if (overBin) overBin.classList.add('over');
    }

    function removeGhost(d) {
      if (d && d.ghost) {
        d.ghost.remove();
        d.btn.classList.remove('dragging');
        d.ghost = null;
      }
      document.querySelectorAll('.sort-drag').forEach((g) => g.remove());
    }

    function cancelDrag() {
      if (!active) return;
      removeGhost(active);
      active = null;
      setOverBin(null);
    }

    function moveGhost(e) {
      if (!active || e.pointerId !== active.id) return;
      active.lastX = e.clientX;
      active.lastY = e.clientY;
      if (!active.ghost) {
        if (Math.hypot(e.clientX - active.x, e.clientY - active.y) < 8) return;
        const box = active.btn.getBoundingClientRect();
        const ghost = active.btn.cloneNode(true);
        ghost.removeAttribute('aria-label');
        ghost.classList.remove('sel');
        ghost.classList.add('sort-drag');
        ghost.style.width = box.width + 'px';
        ghost.style.height = box.height + 'px';
        document.body.append(ghost);
        active.ghost = ghost;
        active.w = box.width;
        active.h = box.height;
        active.btn.classList.add('dragging');
        if (selected && selected !== active.btn) {
          selected.classList.remove('sel');
          selected = null;
          binsBox.classList.remove('ready');
        }
        sfx.tap();
      }
      active.ghost.style.left = (e.clientX - active.w / 2) + 'px';
      active.ghost.style.top = (e.clientY - active.h / 2) + 'px';
      setOverBin(binUnder(e.clientX, e.clientY));
    }

    function endDrag(e, cancelled) {
      if (!active) return;
      if (e && e.pointerId !== undefined && e.pointerId !== active.id) return;
      const d = active;
      active = null;
      const x = e && Number.isFinite(e.clientX) ? e.clientX : d.lastX;
      const y = e && Number.isFinite(e.clientY) ? e.clientY : d.lastY;
      const hadGhost = !!d.ghost;
      removeGhost(d);
      setOverBin(null);
      if (!hadGhost) {
        if (!cancelled) select(d.btn);
        return;
      }
      /* après un glisser, on ne veut pas un clic de sélection en plus */
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 60);
      if (cancelled) return;
      const bin = binUnder(x, y);
      if (bin) drop(bin, d.btn);
    }

    const alive = () => document.body.contains(pool);
    const onMove = (e) => {
      if (!alive()) { detachDrag(); return; }
      moveGhost(e);
    };
    const onUp = (e) => endDrag(e, false);
    const onCancel = (e) => endDrag(e, true);
    const onBlur = () => cancelDrag();

    function detachDrag() {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onBlur);
      cancelDrag();
    }

    /* si un ancien jeu est encore là, on enlève ses écoutes */
    if (window.__sortDetach) {
      try { window.__sortDetach(); } catch (err) { /* ignore */ }
    }
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onBlur);
    window.__sortDetach = detachDrag;

    function makeDraggable(btn) {
      btn.addEventListener('pointerdown', (e) => {
        if (locked || btn.classList.contains('gone') || !btn.isConnected) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (active) return;
        audio();
        active = {
          id: e.pointerId,
          btn: btn,
          x: e.clientX,
          y: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          ghost: null,
          w: 0,
          h: 0
        };
        /* pas de capture : les écoutes sur le document voient tout le geste */
        e.preventDefault();
      });

      // clavier seulement (Entrée / Espace) : le pointeur passe par endDrag
      btn.addEventListener('click', (e) => {
        if (suppressClick) return;
        if (e.detail === 0) select(btn);
      });
    }

    function drop(bin, picked) {
      if (locked) return;
      const item = picked || selected;
      if (!item || !item.isConnected || item.classList.contains('gone')) {
        toast('Glisse une forme dans un panier.');
        return;
      }
      if (item.dataset.group !== bin.dataset.group) {
        sfx.bad();
        bin.classList.add('no');
        setTimeout(() => bin.classList.remove('no'), 500);
        return;
      }

      if (selected && selected !== item) selected.classList.remove('sel');
      selected = null;
      binsBox.classList.remove('ready');
      item.classList.remove('sel');
      /* la forme quitte le jeu tout de suite : plus d'image coincée à l'écran */
      item.classList.add('gone');
      item.style.pointerEvents = 'none';
      document.querySelectorAll('.sort-drag').forEach((g) => g.remove());
      bin.classList.add('take');
      setTimeout(() => bin.classList.remove('take'), 320);
      sfx.good();
      addStars(1);
      score++;
      placed++;
      stage.progress(round * 6 + placed, TOTAL);
      bin._items.append(el('span', { class: 'sort-mini', html: item.innerHTML }));

      setTimeout(() => {
        item.remove();
        if (bin._items.children.length > 8) bin._items.firstChild.remove();
      }, 230);

      if (placed >= 6) nextRound();
    }

    function nextRound() {
      locked = true;
      cancelDrag();
      round++;
      if (round >= rounds.length) {
        setTimeout(() => {
          detachDrag();
          endGame(score, TOTAL);
        }, 450);
        return;
      }
      prompt.textContent = 'Bravo ! On continue 🐾';
      speak('Bravo !', 1);
      setTimeout(startRound, 1000);
    }

    stage.footer().append(
      el('button', {
        class: 'btn btn-ghost btn-small',
        onclick: () => {
          sfx.tap();
          speak(rounds[round].consigne, 0.92);
        }
      }, '🔊 Écouter')
    );

    startRound();
  }
};

HEROES.trier = { cap: '#ff8a3d', scarf: '#d96a1f' };

GAMES.push(sortingGame);
renderHome();
