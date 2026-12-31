/* ============================================================
   Вход: клавиатура, мишка, pointer lock.
   ============================================================ */
(function (G) {
  'use strict';
  const I = { keys: {}, locked: false, lockChange: null, keyHandlers: [], wheelHandlers: [], mouseHandlers: [], enabled: true };

  I.init = function (canvas) {
    I.canvas = canvas;
    window.addEventListener('keydown', e => {
      if (e.repeat) { return; }
      I.keys[e.code] = true;
      for (const h of I.keyHandlers) h(e);
    });
    window.addEventListener('keyup', e => { I.keys[e.code] = false; });
    window.addEventListener('blur', () => { I.keys = {}; });
    document.addEventListener('pointerlockchange', () => {
      I.locked = document.pointerLockElement === canvas;
    if (I.locked) document.getElementById('lock-hint').classList.add('hidden');
      if (I.lockChange) I.lockChange(I.locked);
    });
    let dragging = false;
    canvas.addEventListener('mousedown', e => { if (e.button === 0) dragging = true; });
    window.addEventListener('mouseup', () => { dragging = false; });
    document.addEventListener('mousemove', e => {
      if (!I.locked && !(dragging && I.enabled && G.Game && G.Game.playing)) return;
      for (const h of I.mouseHandlers) h(e.movementX, e.movementY);
    });
    window.addEventListener('wheel', e => { for (const h of I.wheelHandlers) h(e.deltaY); }, { passive: true });
    canvas.addEventListener('click', () => { if (I.enabled && !I.locked && !I.suppressLock) I.lock(); });
  };
  I.lock = function () { try { const p = I.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } };
  I.unlock = function () { if (document.pointerLockElement) document.exitPointerLock(); };
  I.down = code => !!I.keys[code];
  I.any = codes => codes.some(c => I.keys[c]);

  G.Input = I;
})(window.G);
