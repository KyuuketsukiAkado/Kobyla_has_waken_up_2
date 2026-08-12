/* Test #4: Granny mechanics — patrol, hearing, bed hide, exit locks, escape ending */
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
  await page.type('#nameInput', 'ГРЭННИ');
  await page.click('#btnStart');
  await sleep(1500);

  // 1. briefing -> patrol starts
  await page.evaluate(() => { const w = K.map.cellToWorld(5, 4); K.engine.setPos(w.x, w.z); K.engine.setYaw(-Math.PI / 2); });
  await sleep(400);
  await page.keyboard.press('KeyE'); await sleep(250); await page.keyboard.press('KeyE');
  await sleep(900);
  await page.evaluate(() => { const b = document.querySelector('#dialogBtns .btn'); if (b) b.click(); });
  await sleep(2600);
  const patrol = await page.evaluate(() => ({ state: K.mare.state, visible: K.mare.visible, briefed: K.game.flags.briefingDone, day: K.game.day }));
  console.log('patrol after briefing:', JSON.stringify(patrol), '(expect patrol/true/true)');

  // 2. hearing: make noise far from her -> she investigates
  await page.evaluate(() => {
    K.mare.hide();
    // place mare near corridor B, player in canteen, make noise there
    const wm = K.map.cellToWorld(11, 23);
    K.mare.show(11, 23, { state: 'patrol' });
    const wp = K.map.cellToWorld(6, 27);
    K.engine.setPos(wp.x, wp.z);
  });
  await sleep(300);
  await page.evaluate(() => {
    const c = K.game.playerCell();
    K.game.emitNoise(c, 13); // loud noise (like a journal pickup)
  });
  await sleep(2200);
  const heard = await page.evaluate(() => ({ state: K.mare.state }));
  console.log('hearing:', JSON.stringify(heard), '(expect investigate)');

  // 3. bed hiding
  await page.evaluate(() => {
    K.mare.hide();
    const w = K.map.cellToWorld(15, 23); // next to bed at (16,23)
    K.engine.setPos(w.x, w.z);
    K.engine.setYaw(-Math.PI / 2);
  });
  await sleep(500);
  const bedPrompt = await page.evaluate(() => document.getElementById('prompt').textContent);
  await page.keyboard.press('KeyE'); await sleep(500);
  const bedHiding = await page.evaluate(() => K.game.hiding);
  console.log('bed hide:', JSON.stringify({ prompt: bedPrompt, hiding: bedHiding }), '(expect кровать prompt, hiding=true)');
  // get out from under the bed
  await page.keyboard.press('KeyE'); await sleep(400);

  // 4. exit locks: padlocks visible; journal1 removes one
  await page.evaluate(() => {
    const exitProp = K.map.props.find(p => p.type === 'exitdoor');
    K.engine.setPos(exitProp.mesh.position.x, exitProp.mesh.position.z + 2);
  });
  const locksBefore = await page.evaluate(() => K.game.exitLocks);
  const visibleLocks = await page.evaluate(() => {
    const exitProp = K.map.props.find(p => p.type === 'exitdoor');
    return exitProp.mesh.userData.locks.filter(l => l.visible).length;
  });
  console.log('locks:', JSON.stringify({ exitLocks: locksBefore, visibleLocks }));
  await page.evaluate(() => { K.game.collectJournal(1); });
  await sleep(400);
  const locksAfter = await page.evaluate(() => K.game.exitLocks);
  const visibleLocksAfter = await page.evaluate(() => {
    const exitProp = K.map.props.find(p => p.type === 'exitdoor');
    return exitProp.mesh.userData.locks.filter(l => l.visible).length;
  });
  console.log('after journal1:', JSON.stringify({ exitLocks: locksAfter, visibleLocks: visibleLocksAfter }), '(expect 2/2)');

  // 5. escape ending: collect all 3 -> exit open -> escape
  await page.evaluate(() => {
    K.game.collectJournal(2);
    K.game.collectJournal(3);
    K.mare.hide();
    K.game.flags.chaseDone = true;
  });
  await sleep(500);
  const locksFinal = await page.evaluate(() => K.game.exitLocks);
  // stand right in front of the exit door and interact
  await page.evaluate(() => {
    const exitProp = K.map.props.find(p => p.type === 'exitdoor');
    K.engine.setPos(exitProp.mesh.position.x, exitProp.mesh.position.z + 1);
    K.engine.setYaw(0); // face north toward the door
  });
  await sleep(500);
  const prompt = await page.evaluate(() => {
    const el = document.getElementById('prompt');
    return { shown: el.style.display === 'block', text: el.textContent };
  });
  await page.keyboard.press('KeyE'); await sleep(400);
  await page.keyboard.press('KeyE');
  await sleep(3200);
  const end = await page.evaluate(() => ({
    ending: document.getElementById('ending').style.display,
    title: document.getElementById('endTitle').textContent
  }));
  console.log('escape:', JSON.stringify({ locksFinal, prompt, end }), '(expect 0, СБЕЖАТЬ, ПОБЕГ)');

  console.log('ERRORS:', errors.length);
  errors.slice(0, 8).forEach(e => console.log('  ', e));
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('CRASH:', e.message); process.exit(2); });
