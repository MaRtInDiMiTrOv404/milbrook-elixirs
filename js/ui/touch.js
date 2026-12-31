/* ============================================================
   Управление за докосване (Android/плошет): виртуален джойстик,
   гледане с плъзгане, бутони за действие, скок, бягане, менюта.
   ============================================================ */
(function (G) {
  'use strict';
  const T = { active: false, move: { x: 0, y: 0 }, sprint: false, jump: false, joyId: null, lookId: null, lookLast: null, joyOrigin: null, R: 56 };

  function el(id) { return document.getElementById(id); }

  T.init = function () {
    if (!G.IsMobile) return;
    T.active = true;
    document.body.classList.add('touch');
    const zone = el('joy-zone'), look = el('look-zone'), base = el('joy-base'), knob = el('joy-knob');
    const SENS = 0.0048;

    const onStart = e => {
      // първи докосване — цял екран и пейзажна ориентация
      if (!T.fsTried) { T.fsTried = true; try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); } catch (err) { /* ignore */ } }
      for (const t of e.changedTouches) {
        if (t.clientX < window.innerWidth * 0.45 && T.joyId === null) {
          T.joyId = t.identifier; T.joyOrigin = { x: t.clientX, y: t.clientY };
          base.style.left = t.clientX + 'px'; base.style.top = t.clientY + 'px'; base.classList.add('on');
          knob.style.transform = 'translate(-50%, -50%)';
          e.preventDefault();
        } else if (T.lookId === null && !t.target.closest('.tbtn')) {
          T.lookId = t.identifier; T.lookLast = { x: t.clientX, y: t.clientY };
          e.preventDefault();
        }
      }
    };
    const onMove = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === T.joyId) {
          let dx = t.clientX - T.joyOrigin.x, dy = t.clientY - T.joyOrigin.y;
          const d = Math.hypot(dx, dy);
          if (d > T.R) { dx *= T.R / d; dy *= T.R / d; }
          T.move.x = dx / T.R; T.move.y = dy / T.R;
          knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
          e.preventDefault();
        } else if (t.identifier === T.lookId) {
          const dx = t.clientX - T.lookLast.x, dy = t.clientY - T.lookLast.y;
          T.lookLast = { x: t.clientX, y: t.clientY };
          G.Player.look(dx * SENS, dy * SENS);
          e.preventDefault();
        }
      }
    };
    const onEnd = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === T.joyId) { T.joyId = null; T.move.x = 0; T.move.y = 0; base.classList.remove('on'); }
        if (t.identifier === T.lookId) T.lookId = null;
      }
    };
    for (const target of [zone, look]) {
      target.addEventListener('touchstart', onStart, { passive: false });
      target.addEventListener('touchmove', onMove, { passive: false });
      target.addEventListener('touchend', onEnd, { passive: false });
      target.addEventListener('touchcancel', onEnd, { passive: false });
    }
    // бутони
    const press = (id, down, up) => {
      const b = el(id);
      b.addEventListener('touchstart', e => { e.preventDefault(); b.classList.add('pressed'); down && down(); }, { passive: false });
      b.addEventListener('touchend', e => { e.preventDefault(); b.classList.remove('pressed'); up && up(); }, { passive: false });
      b.addEventListener('touchcancel', () => { b.classList.remove('pressed'); up && up(); });
    };
    press('t-jump', () => { T.jump = true; });
    press('t-sprint', () => { T.sprint = true; el('t-sprint').classList.add('on'); }, () => { T.sprint = false; el('t-sprint').classList.remove('on'); });
    press('t-action', () => { if (!G.UI.current) G.Player.interact(); else if (G.UI.current === 'supplier') G.UI.close(); });
    press('t-inv', () => { const c = G.UI.current; if (c === 'inventory' || c === 'storage' || c === 'mixer') G.UI.close(); else if (!c) G.Panels.openInventory(); });
    press('t-phone', () => { if (G.UI.current === 'phone') G.UI.close(); else if (!G.UI.current) G.Phone.open(); });
    press('t-menu', () => { if (G.UI.current === 'pause') G.UI.close(); else if (!G.UI.current) G.Dialogs.pause(); });
    // лентата се избира с докосване
    el('hotbar').addEventListener('touchstart', e => {
      const s = e.target.closest('.slot'); if (!s) return;
      const i = [...el('hotbar').children].indexOf(s);
      if (i >= 0) { G.Game.hotbar = i; G.HUD.hotbarSig = ''; G.Audio.play('click'); }
      e.preventDefault();
    }, { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('dblclick', e => e.preventDefault());
  };

  /* Етикет върху бутона за действие според това, което е пред играча */
  T.update = function () {
    if (!T.active) return;
    const f = G.Player.focus;
    const a = el('t-action'), l = el('t-action-label');
    a.classList.toggle('ready', !!f);
    l.textContent = f ? f.label : '';
  };

  G.Touch = T;
})(window.G);
