/* Puppeteer test #2: endings A/H, locker, mirror, fakeOS, pause, death */
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const URL = 'file://' + path.join(__dirname, 'KOBYLA_HAS_WAKEN_UP_2_3D.html');
const errors = [];
let step = 0;
function log(msg) { console.log('[' + (++step) + '] ' + msg); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function ensurePlaying(page) {
  const p = await page.evaluate(() => document.getElementById('pause').style.display);
  if (p === 'flex') { await page.evaluate(() => document.getElementById('btnResume').click()); await sleep(300); }
}
async function waitFor(page, fn, timeout, what) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const v = await page.evaluate(fn);
    if (v) return v;
    await sleep(120);
  }
  throw new Error('timeout waiting for: ' + what);
}
async function newGame(page, name) {
  await page.goto(URL, { waitUntil: 'load' });
  await sleep(900);
  if (name) await page.type('#nameInput', name);
  await page.click('#btnStart');
  await waitFor(page, () => K.game && K.game.state === 'play', 5000, 'game start');
}
async function quickJournals(page) {
  // briefing
  await page.evaluate(() => { const w = K.map.cellToWorld(5, 4); K.engine.setPos(w.x, w.z); K.engine.setYaw(-Math.PI / 2); });
  await sleep(400);
  await page.keyboard.press('KeyE'); await sleep(300); await page.keyboard.press('KeyE');
  await sleep(800);
  await page.evaluate(() => { const b = document.querySelector('#dialogBtns .btn'); if (b) b.click(); });
  await sleep(500);
  for (const [pc, pr, yaw] of [[20, 6, -Math.PI / 2], [20, 14, -Math.PI / 2], [6, 28, 0]]) {
    await ensurePlaying(page);
    await page.evaluate((a, b, c) => { const w = K.map.cellToWorld(a, b); K.engine.setPos(w.x, w.z); K.engine.setYaw(c); }, pc, pr, yaw);
    await sleep(450);
    await page.keyboard.press('KeyE'); await sleep(300); await page.keyboard.press('KeyE');
    await sleep(900);
    await page.evaluate(() => { const b = document.querySelector('#dialogBtns .btn'); if (b) b.click(); });
    await sleep(600);
  }
  return await page.evaluate(() => K.game.journals);
}
async function gotoCore(page) {
  await ensurePlaying(page);
  await page.evaluate(() => {
    const w = K.map.cellToWorld(8, 23);
    K.engine.setPos(w.x, w.z);
  });
  await waitFor(page, () => K.game.flags.chaseDone === true, 6000, 'chase');
  await page.evaluate(() => { const w = K.map.cellToWorld(30, 23); K.engine.setPos(w.x, w.z); });
  await sleep(400);
  await page.evaluate(() => { const w = K.map.cellToWorld(36, 19); K.engine.setPos(w.x, w.z); K.engine.setYaw(0); });
  await waitFor(page, () => K.game.flags.coreScareDone === true, 6000, 'core scare');
  await sleep(1400);
  await page.evaluate(() => { K.engine.setYaw(0); });
  await waitFor(page, () => { const p = document.getElementById('prompt'); return p.style.display === 'block' && p.textContent.includes('ЯДРО'); }, 4000, 'pedestal prompt');
}
async function openFinale(page) {
  await page.keyboard.press('KeyE'); await sleep(300); await page.keyboard.press('KeyE');
  await waitFor(page, () => document.getElementById('dialog').style.display === 'flex', 6000, 'finale dialog');
  return await page.evaluate(() => document.querySelectorAll('#dialogBtns .btn').length);
}

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-gpu-sandbox', '--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  page.on('console', msg => { if (msg.type() === 'error') errors.push('[console] ' + msg.text()); });
  page.on('pageerror', err => errors.push('[pageerror] ' + err.message));

  // ===== TEST A: AUDIT ending =====
  await newGame(page, 'АУДИТОР');
  log('A: journals=' + (await quickJournals(page)));
  await gotoCore(page);
  const nA = await openFinale(page);
  log('A: finale buttons=' + nA);
  await page.evaluate(() => document.querySelectorAll('#dialogBtns .btn')[0].click()); // АУДИТ
  await waitFor(page, () => document.getElementById('ending').style.display === 'flex', 8000, 'audit ending');
  log('A: ENDING=' + (await page.$eval('#endTitle', el => el.textContent)));

  // ===== TEST B: HACK ending =====
  await newGame(page, 'ХАКЕР');
  await quickJournals(page);
  await gotoCore(page);
  await openFinale(page);
  await page.evaluate(() => document.querySelectorAll('#dialogBtns .btn')[1].click()); // ВЗЛОМ
  await waitFor(page, () => document.getElementById('ending').style.display === 'flex', 8000, 'hack ending');
  log('B: ENDING=' + (await page.$eval('#endTitle', el => el.textContent)));

  // ===== TEST C: locker hide vs mare =====
  await newGame(page, 'ПРЯТКИ');
  // spawn mare chasing, hide in locker at (5,23)
  await page.evaluate(() => {
    K.game.journals = 3; K.game.objective = K.text.objCore; // simulate progress
    K.game.flags.chaseDone = true; K.game.flags.coreScareDone = true; // suppress auto-chase
    const w = K.map.cellToWorld(5, 23);
    K.engine.setPos(w.x, w.z);
  });
  await sleep(300);
  await ensurePlaying(page);
  log('C: state=' + (await page.evaluate(() => K.game.state)));
  // enter locker via interaction (face it)
  await page.evaluate(() => {
    const w = K.map.cellToWorld(4, 23);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(-Math.PI / 2); // face east toward locker at (5,23)
  });
  await waitFor(page, () => { const p = document.getElementById('prompt'); return p.style.display === 'block' && p.textContent.includes('ШКАФ'); }, 4000, 'locker prompt');
  await page.keyboard.press('KeyE'); await sleep(400);
  log('C: hiding=' + (await page.evaluate(() => K.game.hiding)));
  // mare chases toward the locker
  await page.evaluate(() => K.mare.startChase({ c: 2, r: 23 }, { c: 5, r: 23 }, null));
  await sleep(2600);
  log('C: mare state after chase->locker=' + (await page.evaluate(() => K.mare.state)) + ' (expect investigate)');
  // wait until she gets bored and leaves (investigate timer ~8s), dismissing stray pauses
  let left = false;
  for (let i = 0; i < 40; i++) {
    await ensurePlaying(page);
    const ms = await page.evaluate(() => K.mare.state);
    if (ms === 'wander' || ms === 'hidden' || ms === 'patrol') { left = true; break; }
    await sleep(400);
  }
  log('C: mare left=' + left + ' state=' + (await page.evaluate(() => K.mare.state)));
  // now exit safely
  await page.keyboard.press('KeyE'); await sleep(500);
  const c = await page.evaluate(() => ({ hiding: K.game.hiding, state: K.game.state }));
  log('C: exit after leave — hiding=' + c.hiding + ' state=' + c.state + ' (expect false/play)');

  // C2: exit while she's AT the locker -> caught -> Granny-style "next day"
  await page.evaluate(() => {
    K.mare.hide();
    const w = K.map.cellToWorld(5, 23);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(-Math.PI / 2);
  });
  await sleep(400);
  await page.keyboard.press('KeyE'); await sleep(400); // hide in locker
  await page.evaluate(() => K.mare.startChase({ c: 2, r: 23 }, { c: 5, r: 23 }, null));
  await sleep(2800); // she reaches the locker and investigates
  await page.keyboard.press('KeyE'); await sleep(400); // risky exit
  await sleep(2600); // caught barrage
  const caughtShown = await page.evaluate(() => document.getElementById('caught').style.display);
  log('C2: caught screen=' + caughtShown + ' (expect flex)');
  await page.evaluate(() => document.getElementById('btnWake').click()); // wake up
  await sleep(800);
  const c2 = await page.evaluate(() => ({ day: K.game.day, state: K.game.state, hiding: K.game.hiding }));
  log('C2: after wake — day=' + c2.day + ' state=' + c2.state + ' hiding=' + c2.hiding + ' (expect day=2, play)');

  // ===== TEST D: mirror =====
  await newGame(page, 'ЗЕРКАЛО');
  await page.evaluate(() => {
    const w = K.map.cellToWorld(7, 27);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(-Math.PI / 2); // face east toward mirror at (8,27)
  });
  await waitFor(page, () => { const p = document.getElementById('prompt'); return p.style.display === 'block' && p.textContent.includes('ЗЕРКАЛО'); }, 4000, 'mirror prompt');
  await page.keyboard.press('KeyE'); await sleep(500);
  await page.keyboard.press('KeyE');
  await sleep(4600);
  log('D: after mirror scare — scares=' + (await page.evaluate(() => K.scares.count)) + ' state=' + (await page.evaluate(() => K.game.state)));

  // ===== TEST E: fake BSOD =====
  await page.evaluate(() => K.scares.fakeBsod());
  await sleep(800);
  log('E: bsod visible=' + (await page.evaluate(() => document.getElementById('fakeBsod').style.display)));
  await page.evaluate(() => document.getElementById('btnBsodOk').click());
  await sleep(300);
  log('E: bsod closed=' + (await page.evaluate(() => document.getElementById('fakeBsod').style.display)));

  // ===== TEST F: pause =====
  await page.keyboard.press('Escape');
  await sleep(500);
  log('F: pause=' + (await page.evaluate(() => document.getElementById('pause').style.display)));
  await page.evaluate(() => document.getElementById('btnResume').click());
  await sleep(300);
  log('F: state after resume=' + (await page.evaluate(() => K.game.state)));

  // ===== TEST G: death + respawn =====
  await page.evaluate(() => { K.game.sanity = 1; K.game.addSanity(-5); });
  await sleep(600);
  log('G: death screen=' + (await page.evaluate(() => document.getElementById('death').style.display)));
  await page.evaluate(() => document.getElementById('btnDeathRestart').click());
  await sleep(800);
  log('G: state after respawn=' + (await page.evaluate(() => K.game.state)) + ' sanity=' + (await page.evaluate(() => K.game.sanity)));

  console.log('\n=== ERRORS (' + errors.length + ') ===');
  errors.slice(0, 20).forEach(e => console.log(e));
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('TEST2 CRASH:', e.message); process.exit(2); });
