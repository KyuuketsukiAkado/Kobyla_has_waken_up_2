/* KOBYLA HAS WAKEN UP 2 — UI (HUD, menus, dialogs, endings) */
(function () {
  var K = (typeof window !== 'undefined' && window.K) || globalThis.K || {};

  function $(id) { return document.getElementById(id); }

  var ui = {
    // ---------- boot ----------
    showBoot: function () {
      $('boot').style.display = 'flex';
      $('hud').style.display = 'none';
      $('pause').style.display = 'none';
      $('scareFace').style.display = 'none';
      $('scareCaption').style.display = 'none';
      $('subtitle').style.display = 'none';
      $('toast').style.display = 'none';
      $('fakeBsod').style.display = 'none';
      $('fakeCam').style.display = 'none';
      $('fakeDl').style.display = 'none';
      $('dialog').style.display = 'none';
      $('death').style.display = 'none';
      $('caught').style.display = 'none';
      $('ending').style.display = 'none';
      $('zoneLabel').style.opacity = '0';
    },

    hideBoot: function () {
      $('boot').style.display = 'none';
    },

    // ---------- HUD ----------
    updateHud: function () {
      if (!$('hud') || $('hud').style.display === 'none') return;
      var g = K.game;
      $('sanityFill').style.width = Math.max(0, g.sanity) + '%';
      $('sanityFill').style.background = g.sanity > 55 ? '#3ddc6e' : g.sanity > 25 ? '#e8c13a' : '#e83a3a';
      $('fearFill').style.width = Math.max(0, Math.min(100, g.fear)) + '%';
      $('fearFill').style.background = g.fear > 60 ? '#e83a3a' : '#c96a2a';
      $('journals').textContent = K.text.hudJournals.replace('{n}', g.journals);
      $('objText').textContent = g.objective;
      var db = $('dayBox');
      if (db) db.textContent = 'ДЕНЬ ' + g.day;
      var st = $('stamina');
      if (g.sprinting) {
        st.style.display = 'block';
        st.style.width = (g.stamina / g.maxStamina * 100) + '%';
      } else st.style.display = 'none';
    },

    setPrompt: function (text) {
      var el = $('prompt');
      if (text) {
        el.textContent = text;
        el.style.display = 'block';
      } else {
        el.style.display = 'none';
      }
    },

    showZone: function (name) {
      var el = $('zoneLabel');
      el.textContent = name;
      el.style.opacity = '1';
      clearTimeout(el._t);
      el._t = setTimeout(function () { el.style.opacity = '0'; }, 2600);
    },

    // ---------- interstitials ----------
    toast: function (text, dur) {
      var el = $('toast');
      el.textContent = text;
      el.style.display = 'block';
      el.style.opacity = '1';
      el.style.transform = 'translateX(-50%)';
      clearTimeout(el._t);
      el._t = setTimeout(function () {
        el.style.opacity = '0';
        setTimeout(function () { el.style.display = 'none'; }, 400);
      }, dur || 3800);
    },

    subtitle: function (text, who, dur) {
      var el = $('subtitle');
      el.innerHTML = '';
      if (who === 'mare') {
        var sp = document.createElement('span');
        sp.className = 'subMare';
        sp.textContent = 'КОБЫЛА-99: ';
        el.appendChild(sp);
      }
      var tn = document.createElement('span');
      tn.textContent = text;
      el.appendChild(tn);
      el.style.display = 'block';
      el.style.opacity = '1';
      clearTimeout(el._t);
      el._t = setTimeout(function () {
        el.style.opacity = '0';
        setTimeout(function () { el.style.display = 'none'; }, 500);
      }, dur || 3200);
    },

    // ---------- dialogs ----------
    showDialog: function (opts) {
      // opts: {title, lines:[], accept:{label, cb}, choices:[{label, cb}], type}
      $('dialogTitle').textContent = opts.title || '';
      var body = $('dialogBody');
      body.innerHTML = '';
      (opts.lines || []).forEach(function (ln) {
        var d = document.createElement('div');
        d.className = 'dlgLine';
        d.textContent = ln;
        body.appendChild(d);
      });
      var btns = $('dialogBtns');
      btns.innerHTML = '';
      if (opts.accept) {
        var b = document.createElement('button');
        b.className = 'btn';
        b.textContent = opts.accept.label;
        b.onclick = function () { ui.hideDialog(); opts.accept.cb(); };
        btns.appendChild(b);
      }
      (opts.choices || []).forEach(function (ch) {
        var b2 = document.createElement('button');
        b2.className = 'btn btnChoice';
        b2.textContent = ch.label;
        b2.onclick = function () { ui.hideDialog(); ch.cb(); };
        btns.appendChild(b2);
      });
      $('dialog').style.display = 'flex';
      K.engine.clearE();
      // typewriter effect on lines
      var els = body.querySelectorAll('.dlgLine');
      els.forEach(function (el, i) {
        el.style.opacity = '0';
        setTimeout(function () { el.style.opacity = '1'; }, 250 + i * 220);
      });
    },

    hideDialog: function () {
      $('dialog').style.display = 'none';
      K.engine.clearE();
    },

    // ---------- pause ----------
    showPause: function () {
      $('pause').style.display = 'flex';
      var h = document.getElementById('lockHint');
      if (h) h.style.display = 'none';
    },
    hidePause: function () {
      $('pause').style.display = 'none';
    },

    // ---------- death ----------
    showDeath: function (title, sub) {
      K.engine.exitLock();
      $('deathTitle').textContent = title;
      $('deathSub').textContent = sub;
      $('death').style.display = 'flex';
      K.engine.setStatic(0.5);
      K.engine.setRedTint(0.4);
    },
    hideDeath: function () {
      $('death').style.display = 'none';
      $('caught').style.display = 'none';
    },

    showCaught: function (day) {
      $('caughtDay').textContent = 'ДЕНЬ ' + day;
      $('caught').style.display = 'flex';
      K.engine.setStatic(0.5);
      K.engine.setRedTint(0.35);
    },
    hideCaught: function () {
      $('caught').style.display = 'none';
      K.engine.setStatic(0);
      K.engine.setRedTint(0);
    },

    // ---------- ending ----------
    showEnding: function (title, lines, mareLine, stats, color) {
      K.engine.exitLock();
      $('endTitle').textContent = title;
      var body = $('endBody');
      body.innerHTML = '';
      (lines || []).forEach(function (ln) {
        var d = document.createElement('div');
        d.textContent = ln;
        body.appendChild(d);
      });
      var ml = document.createElement('div');
      ml.className = 'endMareLine';
      ml.textContent = 'КОБЫЛА-99: «' + mareLine + '»';
      body.appendChild(ml);
      var st = document.createElement('div');
      st.className = 'endStats';
      st.textContent = stats;
      body.appendChild(st);
      $('endTitle').style.color = color || '#39e6ff';
      $('ending').style.display = 'flex';
      if (K.scares.enabled) K.audio.speak(mareLine);
      K.audio.duckMusic(0.08);
    },

    showFinaleDialog: function () {
      var g = K.game;
      var lines = K.text.finaleIntro.map(function (l) { return l.replace('{name}', g.name || 'стажёр'); });
      ui.showDialog({
        title: 'ЯДРО · К-99 · ФИНАЛЬНЫЙ ДИАЛОГ',
        lines: lines,
        choices: [
          { label: K.text.finaleAudit, cb: function () { K.game.doEnding('audit'); } },
          { label: K.text.finaleHack, cb: function () { K.game.doEnding('hack'); } },
          { label: K.text.finalePurge, cb: function () { K.game.doEnding('purge'); } }
        ]
      });
    },

    bindButtons: function () {
      $('btnStart').onclick = function () { K.main.startGame(); };
      $('btnScares').onclick = function () {
        K.scares.setEnabled(!K.scares.enabled);
      };
      $('btnSound').onclick = function () {
        var a = K.audio;
        a._enabled = !(a._enabled !== false);
        a.setEnabled(a._enabled);
        $('btnSound').textContent = a._enabled ? K.text.bootSndOn : K.text.bootSndOff;
      };
      $('btnResume').onclick = function () { K.main.togglePause(); };
      $('btnRestartPause').onclick = function () { location.reload(); };
      $('btnDeathRestart').onclick = function () { K.game.respawn(); };
      $('btnWake').onclick = function () { K.game.continueAfterCaught(); };
      $('btnEndAgain').onclick = function () { location.reload(); };
      $('btnBsodOk').onclick = function () { K.scares.closeBsod(); };
      $('btnCamYes').onclick = function () { K.scares.fakeCamResult(true); };
      $('btnCamNo').onclick = function () { K.scares.fakeCamResult(false); };
      // volume toggles in pause
      $('btnPauseScares').onclick = function () {
        K.scares.setEnabled(!K.scares.enabled);
        $('btnPauseScares').textContent = K.scares.enabled ? K.text.bootScareOn : K.text.bootScareOff;
      };
      $('btnPauseSound').onclick = function () {
        var a = K.audio;
        a._enabled = !(a._enabled !== false);
        a.setEnabled(a._enabled);
        $('btnPauseSound').textContent = a._enabled ? K.text.bootSndOn : K.text.bootSndOff;
      };
    }
  };

  K.ui = ui;
  if (typeof globalThis !== 'undefined') globalThis.K = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})();
