/* Puppeteer smoke test for KOBYLA_HAS_WAKEN_UP_2_3D.html — v2 (robust) */
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const URL = 'file://' + path.join(__dirname, 'KOBYLA_HAS_WAKEN_UP_2_3D.html');
const SHOTS = path.join(__dirname, 'test_shots');
fs.mkdirSync(SHOTS, { recursive: true });

const errors = [];
let step = 0;
function log(msg) { console.log('[' + (++step) + '] ' + msg); }
function shot(page, name) { return page.screenshot({ path: path.join(SHOTS, name + '.png') }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function ensurePlaying(page) {
  // dismiss stray pause (headless pointer-lock flake)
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

async function pressE(page) {
  await page.keyboard.press('KeyE');
  await sleep(250);
  await page.keyboard.press('KeyE'); // safety: consumeE edge may need fresh press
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

  await page.goto(URL, { waitUntil: 'load' });
  await sleep(1200);

  // 1. boot
  log('boot visible: ' + (await page.$eval('#boot', el => el.style.display !== 'none')));
  await shot(page, '01_boot');

  // 2. start
  await page.type('#nameInput', 'ТЕСТ');
  await page.click('#btnStart');
  await waitFor(page, () => K.game && K.game.state === 'play', 5000, 'game start');
  log('game started, state=play');
  await shot(page, '02_reception');

  // 3. walk
  const z0 = await page.evaluate(() => K.engine.getPos().z);
  await page.keyboard.down('KeyW');
  await sleep(700);
  await page.keyboard.up('KeyW');
  const z1 = await page.evaluate(() => K.engine.getPos().z);
  log('walk: z ' + z0.toFixed(1) + ' -> ' + z1.toFixed(1) + ' (moved=' + (Math.abs(z1 - z0) > 0.5) + ')');

  // 4. briefing
  await page.evaluate(() => {
    const w = K.map.cellToWorld(5, 4);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(-Math.PI / 2);
  });
  await waitFor(page, () => { const p = document.getElementById('prompt'); return p.style.display === 'block' && p.textContent.includes('БРИФИНГ'); }, 4000, 'briefing prompt');
  log('briefing prompt visible');
  await pressE(page);
  await waitFor(page, () => document.getElementById('dialog').style.display === 'flex', 4000, 'briefing dialog');
  log('briefing dialog open');
  await shot(page, '03_briefing');
  await page.evaluate(() => document.querySelector('#dialogBtns .btn').click());
  await waitFor(page, () => document.getElementById('dialog').style.display === 'none', 4000, 'briefing close');
  log('briefing accepted, objective=' + (await page.evaluate(() => K.game.objective)));

  // 5. intro scare on corridor A
  await page.evaluate(() => {
    const w = K.map.cellToWorld(10, 4);
    K.engine.setPos(w.x, w.z);
  });
  await waitFor(page, () => K.game && K.game.introDone === true, 6000, 'intro scare trigger');
  await sleep(2200);
  log('intro scare fired, scares count=' + (await page.evaluate(() => K.scares.count)));
  await shot(page, '04_intro');

  // 6. journal 1 (lab)
  await page.evaluate(() => { K.mare.hide(); });
  await page.evaluate(() => {
    const w = K.map.cellToWorld(20, 6);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(-Math.PI / 2);
  });
  await waitFor(page, () => { const p = document.getElementById('prompt'); return p.style.display === 'block' && p.textContent.includes('ЖУРНАЛ'); }, 4000, 'journal1 prompt');
  await pressE(page);
  await waitFor(page, () => document.getElementById('dialog').style.display === 'flex', 4000, 'journal1 dialog');
  await page.evaluate(() => document.querySelector('#dialogBtns .btn').click());
  await waitFor(page, () => K.game.journals === 1, 5000, 'journal1 collected');
  log('journal1 collected, scares=' + (await page.evaluate(() => K.scares.count)));
  await sleep(2200);
  await shot(page, '05_lab');

  // 7. journal 2 (server)
  await page.evaluate(() => { K.mare.hide(); });
  await page.evaluate(() => {
    const w = K.map.cellToWorld(20, 14);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(-Math.PI / 2);
  });
  await waitFor(page, () => { const p = document.getElementById('prompt'); return p.style.display === 'block' && p.textContent.includes('ЖУРНАЛ'); }, 4000, 'journal2 prompt');
  await pressE(page);
  await waitFor(page, () => document.getElementById('dialog').style.display === 'flex', 4000, 'journal2 dialog');
  await page.evaluate(() => document.querySelector('#dialogBtns .btn').click());
  await waitFor(page, () => K.game.journals === 2, 5000, 'journal2 collected');
  log('journal2 collected');

  // 8. journal 3 (canteen) — also test teddy + mirror
  await page.evaluate(() => { K.mare.hide(); });
  await page.evaluate(() => {
    const w = K.map.cellToWorld(6, 28);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(0);
  });
  await waitFor(page, () => { const p = document.getElementById('prompt'); return p.style.display === 'block' && p.textContent.includes('ЖУРНАЛ'); }, 4000, 'journal3 prompt');
  await pressE(page);
  await waitFor(page, () => document.getElementById('dialog').style.display === 'flex', 4000, 'journal3 dialog');
  await page.evaluate(() => document.querySelector('#dialogBtns .btn').click());
  await waitFor(page, () => K.game.journals === 3, 5000, 'journal3 collected');
  log('journal3 collected, objective=' + (await page.evaluate(() => K.game.objective)));
  await shot(page, '06_canteen');

  // teddy
  await page.evaluate(() => { K.mare.hide(); });
  await page.evaluate(() => {
    const w = K.map.cellToWorld(4, 27);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(Math.PI / 2);
  });
  await sleep(500);
  const sanBefore = await page.evaluate(() => K.game.sanity);
  await pressE(page);
  await sleep(500);
  const sanAfter = await page.evaluate(() => K.game.sanity);
  log('teddy hug: sanity ' + sanBefore + ' -> ' + sanAfter);

  // 9. scripted chase in corridor B
  await page.evaluate(() => {
    const w = K.map.cellToWorld(8, 23);
    K.engine.setPos(w.x, w.z);
  });
  await sleep(600);
  console.log('DBG3:', JSON.stringify(await page.evaluate(() => ({
    state: K.game.state,
    journals: K.game.journals,
    cell: (() => { const c = K.game.playerCell(); return c.c + ',' + c.r; })(),
    chaseDone: K.game.flags.chaseDone,
    pause: document.getElementById('pause').style.display,
    dialog: document.getElementById('dialog').style.display,
    everLocked: K.engine.everLocked,
    locked: K.engine.isLocked()
  }))));
  await ensurePlaying(page);
  await waitFor(page, () => K.game.flags.chaseDone === true, 6000, 'chase trigger');
  // immediately "run" east so the standing-still player isn't caught
  await page.evaluate(() => {
    const w = K.map.cellToWorld(20, 23);
    K.engine.setPos(w.x, w.z);
  });
  await sleep(1200);
  log('chase: mare state=' + (await page.evaluate(() => K.mare.state)) + ' visible=' + (await page.evaluate(() => K.mare.visible)));
  await shot(page, '07_chase');
  await page.evaluate(() => {
    const w = K.map.cellToWorld(30, 23);
    K.engine.setPos(w.x, w.z);
  });
  await sleep(500);
  const alive1 = await page.evaluate(() => K.game.state);
  log('alive mid-run: ' + alive1);
  await page.evaluate(() => {
    const w = K.map.cellToWorld(36, 19);
    K.engine.setPos(w.x, w.z);
  });
  await ensurePlaying(page);
  await waitFor(page, () => K.game.flags.coreScareDone === true, 6000, 'core scare');
  await sleep(1200);
  log('core reached, state=' + (await page.evaluate(() => K.game.state)));
  await shot(page, '08_core');

  // 10. finale — pedestal
  await page.evaluate(() => { K.engine.setYaw(0); });
  await sleep(600);
  console.log('DBG:', JSON.stringify(await page.evaluate(() => ({
    state: K.game.state,
    pos: (() => { const p = K.engine.getPos(); return { x: +p.x.toFixed(1), z: +p.z.toFixed(1) }; })(),
    hit: (() => { const h = K.engine.scanInteract(2.4); return h ? h.userData.kind : null; })(),
    promptDisplay: document.getElementById('prompt').style.display,
    promptText: document.getElementById('prompt').textContent,
    mareState: K.mare.state,
    death: document.getElementById('death').style.display,
    ending: document.getElementById('ending').style.display
  }))));
  await waitFor(page, () => { const p = document.getElementById('prompt'); return p.style.display === 'block' && p.textContent.includes('ЯДРО'); }, 4000, 'pedestal prompt');
  await pressE(page);
  await waitFor(page, () => document.getElementById('dialog').style.display === 'flex', 6000, 'finale dialog');
  const btnCount = await page.evaluate(() => document.querySelectorAll('#dialogBtns .btn').length);
  log('finale dialog open, buttons=' + btnCount);
  await shot(page, '09_finale');

  // 11. PURGE ending
  await page.evaluate(() => {
    const btns = document.querySelectorAll('#dialogBtns .btn');
    btns[btns.length - 1].click();
  });
  await waitFor(page, () => K.game.purgeActive === true, 5000, 'purge start');
  log('purge active, timer=' + (await page.evaluate(() => K.game.purgeTimer)));
  await shot(page, '10_purge');
  // run to exit (auto-trigger on reaching the door)
  await page.evaluate(() => {
    const w = K.map.cellToWorld(33, 2);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(0);
  });
  await sleep(700);
  console.log('DBG2:', JSON.stringify(await page.evaluate(() => ({
    state: K.game.state,
    pos: (() => { const p = K.engine.getPos(); return { x: +p.x.toFixed(1), z: +p.z.toFixed(1) }; })(),
    cell: (() => { const c = K.game.playerCell(); return c.c + ',' + c.r; })(),
    purgeActive: K.game.purgeActive,
    mareState: K.mare.state,
    ending: document.getElementById('ending').style.display,
    death: document.getElementById('death').style.display
  }))));
  await waitFor(page, () => document.getElementById('ending').style.display === 'flex', 8000, 'ending screen');
  log('ENDING: ' + (await page.$eval('#endTitle', el => el.textContent)));
  await shot(page, '11_ending_purge');

  // stats sanity
  log('stats: scares=' + (await page.evaluate(() => K.game.stats.scares)) + ' hides=' + (await page.evaluate(() => K.game.stats.hides)) + ' deaths=' + (await page.evaluate(() => K.game.deaths)));

  console.log('\n=== ERRORS (' + errors.length + ') ===');
  errors.slice(0, 30).forEach(e => console.log(e));
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('TEST CRASH:', e.message); process.exit(2); });
