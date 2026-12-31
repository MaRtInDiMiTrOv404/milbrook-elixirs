/* ============================================================
   Стартиране, главен цикъл, клавишни команди, меню-камера.
   ============================================================ */
(function (G) {
  'use strict';
  let t = 0, last = 0;

  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
    last = now; t += dt;
    const cam = G.Engine.camera();
    if (G.Game.playing) {
      G.Game.update(dt, t);
      G.Player.update(dt);
      const hour = G.state.time / 60;
      const night = G.Engine.update(hour, G.Player.pos, cam.position);
      G.World.setNight(night);
      G.Engine.updateClouds(dt, cam.position);
      G.HUD.update(dt);
    } else {
      // камера за главното меню — бавно кръгообразно движение над града
      cam.position.set(Math.cos(t * 0.08) * 95, 38, Math.sin(t * 0.08) * 95 + 20);
      cam.lookAt(0, 0, 0);
      const hour = G.state ? G.state.time / 60 : 10;
      const night = G.Engine.update(hour, G.Player.pos, cam.position);
      G.World.setNight(night);
      G.Engine.updateClouds(dt, cam.position);
      G.World.updateWater(t);
      G.World.updateCars(dt);
      G.NPC.update(dt, t, G.Player.pos);
    }
    G.Engine.adapt(dt);
    G.Engine.render(G.Engine.nightFactor || 0);
    requestAnimationFrame(loop);
  }

  function bindKeys() {
    G.Input.keyHandlers.push(e => {
      if (!G.Game.playing) return;
      const UI = G.UI, cur = UI.current;
      switch (e.code) {
        case 'Tab':
          e.preventDefault();
          if (cur === 'inventory' || cur === 'storage' || cur === 'mixer') UI.close();
          else if (!cur) G.Panels.openInventory();
          break;
        case 'KeyB':
          if (cur === 'phone') UI.close(); else if (!cur) G.Phone.open();
          break;
        case 'Escape':
          if (cur && cur !== 'pause') UI.close();
          break;
        case 'KeyE':
          if (!cur) G.Player.interact();
          else if (cur === 'supplier') UI.close();
          break;
        case 'Space': if (!cur) e.preventDefault(); break;
        default:
          if (/^Digit[1-8]$/.test(e.code) && !cur) { G.Game.hotbar = +e.code.slice(5) - 1; G.HUD.hotbarSig = ''; G.Audio.play('click'); }
      }
    });
    G.Input.wheelHandlers.push(dy => {
      if (!G.UI.canMove()) return;
      G.Game.hotbar = (G.Game.hotbar + (dy > 0 ? 1 : -1) + 8) % 8;
      G.HUD.hotbarSig = '';
    });
    window.addEventListener('beforeunload', () => { if (G.Game.playing && G.state) G.State.save(G.state); });
  }

  window.addEventListener('load', () => {
    const canvas = document.getElementById('game');
    G.IsMobile = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    G.Engine.init(canvas);
    G.Post.init(G.Engine.renderer, G.IsMobile);
    G.Input.init(canvas);
    G.UI.init();
    G.HUD.init();
    G.Touch.init();
    G.state = G.State.fresh();
    G.World.build(G.Engine.scene());
    G.NPC.init(G.Engine.scene());
    G.Tutorial.init();
    G.Player.init();
    G.HUD.show(false);
    bindKeys();
    G.Dialogs.menu();
    window.__game = G;

    // Параметри за бърз тест: ?autostart=1&hour=21&x=0&z=0
    const q = new URLSearchParams(location.search);
    if (q.get('autostart') === '1') {
      const st = G.State.fresh();
      if (q.has('hour')) st.time = +q.get('hour') * 60;
      if (q.has('cash')) st.cash = +q.get('cash');
      st.tutDone = q.get('tut') !== '0';
      if (q.has('rank')) st.rank = +q.get('rank');
      G.Game.start(st);
      if (q.has('x')) G.Player.teleport(+q.get('x'), +(q.get('z') || 0));
      if (q.has('yaw')) G.Player.yaw = +q.get('yaw');
      if (q.has('pitch')) G.Player.pitch = +q.get('pitch');
    }
    requestAnimationFrame(loop);
  });
})(window.G);
