'use strict';

/* =====================================================================
   JEU SURPRISE — Le tour du monde (Google Maps)
   L'enfant observe une carte Google Maps (vue satellite) et devine le
   monument ou le pays. La carte demande Internet : sans Internet, un
   message le dit et le jeu permet de passer.
   Pour ouvrir ce jeu, l'enfant dépense le nombre de points choisi par
   le parent dans l'espace parent.
   ===================================================================== */

const GM_MONUMENTS = [
  {
    name: 'La Tour Eiffel',
    say: 'la Tour Eiffel',
    country: 'France',
    where: 'en France',
    lat: 48.8584,
    lng: 2.2945,
    zoom: 17,
    emoji: '🗼',
    fact: 'La Tour Eiffel est à Paris. Elle mesure 330 mètres de haut !'
  },
  {
    name: 'Les pyramides de Gizeh',
    say: 'les pyramides de Gizeh',
    plural: true,
    country: 'Égypte',
    where: 'en Égypte',
    lat: 29.9792,
    lng: 31.1342,
    zoom: 17,
    emoji: '🐫',
    fact: 'Les pyramides de Gizeh sont en Égypte. Elles ont plus de 4 500 ans !'
  },
  {
    name: 'Le Colisée',
    say: 'le Colisée',
    country: 'Italie',
    where: 'en Italie',
    lat: 41.8902,
    lng: 12.4922,
    zoom: 17,
    emoji: '🏛️',
    fact: 'Le Colisée est à Rome, en Italie. Les Romains y regardaient des combats de gladiateurs.'
  },
  {
    name: 'La statue de la Liberté',
    say: 'la statue de la Liberté',
    country: 'États-Unis',
    where: 'aux États-Unis',
    lat: 40.6892,
    lng: -74.0445,
    zoom: 17,
    emoji: '🗽',
    fact: 'La statue de la Liberté est à New York. C’est un cadeau de la France !'
  },
  {
    name: 'Le Taj Mahal',
    say: 'le Taj Mahal',
    country: 'Inde',
    where: 'en Inde',
    lat: 27.1751,
    lng: 78.0421,
    zoom: 17,
    emoji: '🕌',
    fact: 'Le Taj Mahal est en Inde. C’est un grand tombeau tout blanc.'
  },
  {
    name: 'L’opéra de Sydney',
    say: 'l’opéra de Sydney',
    country: 'Australie',
    where: 'en Australie',
    lat: -33.8568,
    lng: 151.2153,
    zoom: 17,
    emoji: '🎭',
    fact: 'L’opéra de Sydney est en Australie. Son toit ressemble à des voiles de bateau.'
  },
  {
    name: 'Le Machu Picchu',
    say: 'le Machu Picchu',
    country: 'Pérou',
    where: 'au Pérou',
    lat: -13.1631,
    lng: -72.545,
    zoom: 16,
    emoji: '🏔️',
    fact: 'Le Machu Picchu est une ancienne ville inca, dans les montagnes du Pérou.'
  },
  {
    name: 'Le mont Fuji',
    say: 'le mont Fuji',
    country: 'Japon',
    where: 'au Japon',
    lat: 35.3606,
    lng: 138.7274,
    zoom: 12,
    emoji: '🗻',
    fact: 'Le mont Fuji est un volcan du Japon. Son sommet est couvert de neige.'
  },
  {
    name: 'Stonehenge',
    say: 'Stonehenge',
    country: 'Royaume-Uni',
    where: 'au Royaume-Uni',
    lat: 51.1789,
    lng: -1.8262,
    zoom: 17,
    emoji: '🪨',
    fact: 'Stonehenge est un cercle de grandes pierres, en Angleterre.'
  }
];

/* adresse de la carte intégrée : pas de clé, la vue satellite montre le lieu
   sans écrire son nom (l'enfant doit chercher) */
function gmMapUrl(m) {
  return 'https://maps.google.com/maps?q=' + m.lat + ',' + m.lng +
    '&z=' + m.zoom + '&t=k&hl=fr&output=embed';
}

const gameMaps = {
  id: 'carte',
  title: 'Le tour du monde',
  emoji: '🗺️',
  color: '#4285f4',
  desc: 'Explore la carte et devine où tu es !',
  fun: true,
  cost: 20,
  start() {
    const ROUNDS = 6;
    const targets = sample(GM_MONUMENTS, ROUNDS);
    const startType = pick(['monument', 'pays']);
    const baseType = startType === 'pays' ? 1 : 0;
    const COUNTRIES = GM_MONUMENTS.map((m) => m.country);
    const NAMES = GM_MONUMENTS.map((m) => m.name);

    let round = 0;
    let score = 0;
    let qType = 'monument';
    let current = null;
    let locked = false;
    let wrong = false;
    let answered = false;
    let done = false;
    let internetOff = false;
    let mapLoaded = false;
    let mapToken = 0;
    let loadTimer = 0;

    const prompt = el('p', { class: 'prompt' });
    const hint = el('p', { class: 'gm-hint', text: '🖐️ Déplace la carte pour explorer.' });
    const frame = el('iframe', {
      class: 'gm-frame',
      title: 'Carte Google Maps à explorer',
      allowfullscreen: true,
      referrerpolicy: 'no-referrer-when-downgrade'
    });
    const loading = el('div', { class: 'gm-loading' });
    const mapWrap = el('div', { class: 'gm-map-wrap' }, frame, loading);
    const fact = el('p', { class: 'gm-fact', hidden: true });
    const options = el('div', { class: 'options g2' });
    const listenBtn = el('button', {
      class: 'btn btn-yellow btn-small',
      type: 'button',
      onclick: () => { sfx.tap(); say(); }
    }, '🔊 Écouter');
    const nextBtn = el('button', {
      class: 'btn btn-green btn-small',
      type: 'button',
      hidden: true,
      onclick: () => { sfx.tap(); nextRound(); }
    }, '➡️ Suivant');

    stage.body().append(prompt, mapWrap, hint, fact, options);
    stage.footer().append(
      listenBtn,
      nextBtn,
      el('button', { class: 'btn btn-ghost btn-small', onclick: goHome }, '🏠 Autres jeux')
    );

    frame.addEventListener('load', () => {
      if (activeGame !== gameMaps || done || internetOff) return;
      mapLoaded = true;
      clearTimeout(loadTimer);
      mapWrap.classList.add('loaded');
    });

    function questionText() {
      return qType === 'pays' ? 'Dans quel pays se trouve ce monument ?' : 'Quel monument est-ce ?';
    }

    function bravoText() {
      return (current.plural ? 'Ce sont bien ' : 'C’est bien ') + current.say;
    }

    function say() {
      if (done) return;
      if (answered) {
        speak(`${bravoText()}, ${current.where}. ${current.fact}`, 0.92);
      } else {
        speak(questionText(), 0.92);
      }
    }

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
        el('span', { text: 'La carte ne se charge pas. Il faut Internet pour jouer.' }),
        el('div', { class: 'gm-offline-actions' },
          el('button', {
            class: 'btn btn-ghost btn-small',
            type: 'button',
            onclick: () => { sfx.tap(); retryMap(); }
          }, '↻ Réessayer'),
          el('button', {
            class: 'btn btn-ghost btn-small',
            type: 'button',
            onclick: () => { sfx.tap(); skipRound(); }
          }, '➡️ Passer')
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

    function showMap(m) {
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
        frame.src = gmMapUrl(m);
        loadTimer = setTimeout(() => {
          if (activeGame !== gameMaps || done || token !== mapToken || mapLoaded) return;
          internetOff = true;
          mapWrap.classList.remove('loaded');
          showOffline();
        }, 12000);
      });
    }

    function retryMap() {
      if (done || answered || locked) return;
      internetOff = false;
      showMap(current);
    }

    function ask() {
      clearTimeout(loadTimer);
      locked = false;
      wrong = false;
      answered = false;
      nextBtn.hidden = true;
      fact.hidden = true;
      fact.textContent = '';
      current = targets[round];
      qType = ((round + baseType) % 2 === 0) ? 'monument' : 'pays';
      stage.progress(round, ROUNDS);
      prompt.textContent = questionText();

      const want = qType === 'pays' ? current.country : current.name;
      const pool = (qType === 'pays' ? COUNTRIES : NAMES).filter((v) => v !== want);
      options.innerHTML = '';
      shuffle([want, ...sample(pool, 3)]).forEach((val) => {
        const b = el('button', {
          class: 'opt word gm-opt',
          type: 'button',
          onclick: () => choose(b, val)
        }, val);
        options.append(b);
      });

      showMap(current);
      speak(questionText(), 0.92);
    }

    function choose(btn, val) {
      if (locked || answered || done) return;
      audio();
      const want = qType === 'pays' ? current.country : current.name;
      if (val !== want) {
        wrong = true;
        btn.classList.add('no');
        sfx.bad();
        speak('Essaie encore.', 1);
        setTimeout(() => btn.classList.remove('no'), 600);
        return;
      }
      locked = true;
      answered = true;
      btn.classList.add('ok');
      Array.from(options.children).forEach((b) => { if (b !== btn) b.classList.add('dim'); });
      sfx.good();
      if (!wrong) score++;
      stage.progress(round + 1, ROUNDS);
      prompt.innerHTML = `<span>✅ Bravo ! ${bravoText()}.</span>`;
      fact.textContent = `${current.emoji} ${current.fact}`;
      fact.hidden = false;
      nextBtn.hidden = false;
      speak(`Oui ! ${bravoText()}, ${current.where}. ${current.fact}`, 0.92);
    }

    function nextRound() {
      if (done || activeGame !== gameMaps || !answered) return;
      round++;
      if (round >= ROUNDS) finish();
      else ask();
    }

    function skipRound() {
      if (done || answered || locked) return;
      locked = true;
      round++;
      if (round >= ROUNDS) finish();
      else ask();
    }

    function finish() {
      if (done) return;
      done = true;
      clearTimeout(loadTimer);
      stopSpeak();
      const best = saveBest('carte', score);
      sfx.win();
      if (score >= ROUNDS) confetti();
      stage.progress(1, 1);
      stage.reset();
      stage.body().append(
        el('div', { class: 'result' },
          el('div', { class: 'result-emoji', text: score >= ROUNDS ? '🏆' : '🌍' }),
          el('h2', { text: score >= ROUNDS ? 'Bravo, explorateur !' : 'Bien joué !' }),
          el('p', { text: `Bonnes réponses du premier coup : ${score} sur ${ROUNDS}` }),
          el('p', { text: `Ton record : ${best} sur ${ROUNDS}` }),
          el('p', { text: 'Rejouer dépense encore des points 🎟️' })
        )
      );
      stage.footer().append(
        el('button', { class: 'btn btn-green', onclick: () => playFun(gameMaps) }, '↻ Rejouer'),
        el('button', { class: 'btn btn-ghost', onclick: goHome }, '🏠 Autres jeux')
      );
    }

    ask();
  }
};

HEROES['carte'] = { cap: '#4285f4', scarf: '#2b6fd6' };

FUN_GAMES.push(gameMaps);
renderHome();
