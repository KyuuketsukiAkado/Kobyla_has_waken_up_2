/* Test #3: WASD fix, prop collision, compass, stalk episode */
const puppeteer = require('puppeteer');
const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-gpu-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.resolve('KOBYLA_HAS_WAKEN_UP_2_3D.html'), { waitUntil: 'load' });
  await sleep(900);
  await page.type('#nameInput', 'ТЕСТ3');
  await page.click('#btnStart');
  await sleep(1600);

  // 1. compass visible with target
  const compass = await page.evaluate(() => ({
    wrap: document.getElementById('compassWrap').style.display,
    obj: document.getElementById('objBig').textContent
  }));
  console.log('compass:', JSON.stringify(compass));

  // 2. W moves forward (z decreases at yaw=0), S moves backward
  const z0 = await page.evaluate(() => K.engine.getPos().z);
  await page.keyboard.down('KeyW'); await sleep(400); await page.keyboard.up('KeyW');
  const zW = await page.evaluate(() => K.engine.getPos().z);
  await page.keyboard.down('KeyS'); await sleep(400); await page.keyboard.up('KeyS');
  const zS = await page.evaluate(() => K.engine.getPos().z);
  console.log('WASD: z0=' + z0.toFixed(1) + ' W→' + zW.toFixed(1) + ' (forward=' + (zW < z0 - 0.3) + ') S→' + zS.toFixed(1) + ' (back=' + (zS > zW + 0.3) + ')');

  // 3. prop collision: crate at (16,27); stand at (15,27) facing east, walk W
  await page.evaluate(() => {
    const w = K.map.cellToWorld(15, 27);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(-Math.PI / 2); // face east (+x)
  });
  await sleep(300);
  const c0 = await page.evaluate(() => K.engine.getPos().x);
  await page.keyboard.down('KeyW'); await sleep(1200); await page.keyboard.up('KeyW');
  const c1 = await page.evaluate(() => K.engine.getPos().x);
  console.log('prop collision: x ' + c0.toFixed(2) + ' -> ' + c1.toFixed(2) + ' (blocked=' + (c1 < 32.5) + ', crate center=33)');

  // 4. stalk episode: grab journal 1 then walk into corridor A
  await page.evaluate(() => {
    const w = K.map.cellToWorld(5, 4);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(-Math.PI / 2);
  });
  await sleep(400);
  await page.keyboard.press('KeyE'); await sleep(250); await page.keyboard.press('KeyE');
  await sleep(900);
  await page.evaluate(() => { const b = document.querySelector('#dialogBtns .btn'); if (b) b.click(); });
  await sleep(500);
  // journal 1
  await page.evaluate(() => {
    const w = K.map.cellToWorld(20, 6);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(-Math.PI / 2);
  });
  await sleep(400);
  await page.keyboard.press('KeyE'); await sleep(250); await page.keyboard.press('KeyE');
  await sleep(900);
  await page.evaluate(() => { const b = document.querySelector('#dialogBtns .btn'); if (b) b.click(); });
  await sleep(700);
  // walk into corridor A (journal done)
  await page.evaluate(() => {
    const w = K.map.cellToWorld(12, 4);
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(-Math.PI / 2);
  });
  await sleep(3200);
  const stalk = await page.evaluate(() => ({
    mareState: K.mare.state,
    visible: K.mare.visible,
    stalkDone: K.game.flags.stalkDone,
    subtitle: document.getElementById('subtitle').textContent.slice(0, 60)
  }));
  console.log('stalk episode:', JSON.stringify(stalk));
  // get closer, stare at her -> warning chase
  await page.evaluate(() => {
    const w = K.map.cellToWorld(11, 15); // 3 cells from her (10,18)
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(Math.PI); // face south toward her
  });
  await sleep(4000);
  const afterStare = await page.evaluate(() => ({ mareState: K.mare.state, stareTime: +K.game.stareTime.toFixed(1), visible: K.mare.visible }));
  console.log('after stare:', JSON.stringify(afterStare), '(expect chase — she charges)');
  // standing still she catches you -> CAUGHT screen -> wake up
  await sleep(6000);
  const after = await page.evaluate(() => ({
    day: K.game.day, state: K.game.state, mareState: K.mare.state,
    caughtShown: document.getElementById('caught').style.display
  }));
  console.log('after catch:', JSON.stringify(after), '(expect day=2, caughtShown=flex)');
  await page.evaluate(() => document.getElementById('btnWake').click());
  await sleep(800);
  const woke = await page.evaluate(() => ({ day: K.game.day, state: K.game.state }));
  console.log('after wake:', JSON.stringify(woke), '(expect day=2, play)');

  console.log('ERRORS:', errors.length);
  errors.slice(0, 10).forEach(e => console.log('  ', e));
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('CRASH:', e.message); process.exit(2); });
