/* Essai du jeu dans Chromium, avec une fausse tablette. node tests/essai_jeu.js [dossier des images] */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.join(__dirname, '..');
const out = process.argv[2] || require('os').tmpdir();
const game = fs.readFileSync(root + '/homeassistant/petits-heros/www/petits-heros.html', 'utf8');
const pre = fs.readFileSync(root + '/android/app/src/main/assets/pre.js', 'utf8')
  .replace('%TOKEN%', 'jeton').replace('%JEUX%', 'https://jeux.petits-heros.invalid/');

const fake = () => {
  if (location.host !== 'petits-heros.invalid') return;
  const db = JSON.parse(localStorage.getItem('fake') || '{"pin":"","server":"","apps":[],"usage":0}');
  const save = () => localStorage.setItem('fake', JSON.stringify(db));
  const all = { 'maps': 'Maps', 'g2248': '2248' };
  window.calls = [];
  window.fakeDb = db; window.fakeSave = save;
  window.PPNative = {
    call(token, m, raw) {
      const a = JSON.parse(raw);
      window.calls.push([m, a]);
      if (token !== 'jeton') return 'null';
      const r = {
        apps: () => db.apps, listApps: () => Object.keys(all).map((p) => ({ pkg: p, label: all[p] })),
        setApp: () => { const o = db.apps.find((x) => x.pkg === a.pkg); if (o) Object.assign(o, a); else db.apps.push({ ...a, label: all[a.pkg], left: 0 }); save(); return true; },
        startApp: () => { const o = db.apps.find((x) => x.pkg === a.pkg); if (window.failStart) return { ok: false, error: 'non' }; o.left = o.left || o.minutes * 60; save(); return { ok: true }; },
        getPin: () => db.pin, setPin: () => { db.pin = a.hash; save(); return true; },
        getServer: () => db.server, setServer: () => { db.server = a.url; save(); return true; },
        takeUsage: () => { const u = db.usage; db.usage = 0; save(); return u; },
        state: () => ({ lock: '🔒 Verrouillage complet.', appVersion: '1.0.0', sync: 'À jour.' }),
        http: () => { setTimeout(() => __ppHttp(a.id, a.path === '/api/ping' ? 200 : 0, '{"ok":true}'), 5); return true; }
      }[m];
      return JSON.stringify(r ? r() : m === 'contentInfo' ? null : true);
    }
  };
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 }, locale: 'fr-FR' });
  const errors = [];
  await ctx.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (!/petits-heros\.invalid$/.test(u.host)) return r.abort();
    if (u.pathname === '/petits-heros.html') return r.fulfill({ contentType: 'text/html', body: game.replace('<head>', '<head><script>' + pre + '</script>') });
    if (u.pathname === '/extras.json') return r.fulfill({ json: { jeux: [
      { id: 'memory', titre: 'Memory', emoji: '🃏', couleur: '#4dd0e1', description: 'Trouve les paires', type: 'educatif', version: '1' }], heros: {}, fond: '' } });
    if (u.pathname === '/jeux/memory/index.html') return r.fulfill({ path: root + '/exemples/memory.html' });
    return r.fulfill({ status: 404, body: '' });
  });
  await ctx.addInitScript(fake);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto('https://petits-heros.invalid/petits-heros.html');
  await p.waitForFunction(() => calls.some((c) => c[0] === 'ready'));
  const pts = () => p.textContent('#pointTotal');
  await p.screenshot({ path: out + '/accueil.png', fullPage: true });

  // code parent puis applications
  const pin = async (v) => { await p.waitForTimeout(250); await p.fill('#pinInput', v); await p.click('#pinOk'); };
  await p.click('#btnParentTop'); await pin('1234'); await pin('1234');
  await p.waitForSelector('#screen-parent.is-active');
  assert.ok(await p.evaluate(() => fakeDb.pin));
  for (const n of ['Maps', '2248']) {
    await p.click('text=➕ Ajouter une application');
    await p.click(`.app-pick:has-text("${n}")`);
  }
  await p.click('[aria-label="Moins : durée"] >> nth=0');
  assert.equal(await p.evaluate(() => fakeDb.apps[0].minutes), 10);
  await p.screenshot({ path: out + '/parent.png', fullPage: true });
  await p.click('#btnHome');

  // pas assez de points, puis assez
  const maps = p.locator('.fun-card', { hasText: 'Pendant 10 min' });
  await maps.click();
  assert.ok(!(await p.evaluate(() => calls.some((c) => c[0] === 'startApp'))));
  await p.evaluate(() => localStorage.setItem('pp_points_v1', '45')); await p.reload();
  await p.waitForFunction(() => calls.some((c) => c[0] === 'ready'));
  await p.evaluate(() => { window.failStart = true; });
  await maps.click(); assert.equal(await pts(), '45');           // ouverture ratée : points rendus
  await p.evaluate(() => { window.failStart = false; });
  await maps.click(); assert.equal(await pts(), '25');
  const again = p.locator('.fun-card', { hasText: 'REPRENDRE' });
  await again.click(); assert.equal(await pts(), '25');          // reprise gratuite
  await p.screenshot({ path: out + '/applications.png', fullPage: true });
  await p.evaluate(() => { fakeDb.apps[0].left = 0; ppNativeEvent('appEnded', { timeUp: true }); });
  assert.equal(await again.count(), 0);

  // coupure proche : la durée est limitée ; coupure en cours : rien ne s'ouvre
  await p.evaluate(() => {
    const t = (m) => new Date(Date.now() + m * 60000).toTimeString().slice(0, 5);
    const s = JSON.parse(localStorage.getItem('pp_parent_v1'));
    s.on = true; s.windows = [{ on: true, from: t(5), to: t(60) }, { on: false, from: '12:00', to: '13:00' }];
    localStorage.setItem('pp_parent_v1', JSON.stringify(s));
  });
  await p.reload(); await p.waitForFunction(() => calls.some((c) => c[0] === 'ready'));
  await maps.click();
  const max = await p.evaluate(() => calls.filter((c) => c[0] === 'startApp').pop()[1].maxSec);
  assert.ok(max > 200 && max <= 300, 'maxSec ' + max);

  // jeu ajouté : points, voix, fin de partie
  const before = Number(await pts());
  await p.click('.card:has-text("Memory")');
  const f = p.frameLocator('.ext-frame');
  const cards = await f.locator('#grille button').allTextContents();
  const pairs = {}; cards.forEach((c, i) => (pairs[c] = pairs[c] || []).push(i));
  assert.ok(await p.evaluate(() => calls.some((c) => c[0] === 'speak' && /paires/.test(c[1].text))));
  // le cadre ne connaît pas le jeton
  const frame = p.frames().find((x) => x.url().includes('/jeux/'));
  assert.ok(await frame.evaluate(() => { try { return !parent.PPN; } catch (e) { return true; } }));
  for (const [i, j] of Object.values(pairs)) {
    await f.locator('#grille button').nth(i).click(); await f.locator('#grille button').nth(j).click();
    await p.waitForTimeout(900);
  }
  await p.waitForSelector('.result', { timeout: 5000 });
  assert.equal(Number(await pts()), before + 6);
  await p.click('text=Autres jeux');

  // chaque jeu s'ouvre sans erreur
  const n = await p.locator('#gameCards .card').count();
  for (let i = 0; i < n; i++) {
    await p.locator('#gameCards .card').nth(i).click(); await p.waitForTimeout(150);
    if (i === 0) await p.screenshot({ path: out + '/jeu.png' });
    await p.click('#btnHome');
  }
  // cinq mauvais codes : attente
  await p.click('#btnParentTop'); await p.waitForTimeout(200);
  for (let i = 0; i < 5; i++) { await p.fill('#pinInput', '0000'); await p.click('#pinOk'); }
  await p.fill('#pinInput', '1234'); await p.click('#pinOk');
  assert.match(await p.textContent('#pinError'), /Trop d’essais/);
  // code effacé par l'addon
  await p.evaluate(() => { fakeDb.pin = ''; ppNativeEvent('pin'); });
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('pp_parent_v1')).pin), '');

  // même jeu dans un navigateur ordinaire
  const web = await b.newPage(); web.on('pageerror', (e) => errors.push('web: ' + e.message));
  await web.goto('file://' + root + '/homeassistant/petits-heros/www/petits-heros.html'); await web.waitForTimeout(500);
  assert.ok(await web.locator('#gameCards .card').count() >= 11);
  assert.deepEqual(errors, []);
  await b.close();
  console.log('Tous les essais du jeu passent.');
})().catch((e) => { console.error(e); process.exit(1); });
