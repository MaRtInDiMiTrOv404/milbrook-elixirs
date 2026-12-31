/* ============================================================
   Играч: first-person управление, физика, държан предмет,
   откриване на обекти за взаимодействие.
   ============================================================ */
(function (G) {
  'use strict';
  const P = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0, onGround: true, stamina: 100, sprinting: false,
              focus: null, held: null, heldId: null, bobT: 0, fov: 72, landDip: 0, heldPop: 0 };

  P.bindInput = function () {
    if (P.bound) return; P.bound = true;
    G.Input.mouseHandlers.push((dx, dy) => P.look(dx * 0.0022, dy * 0.0022));
  };
  P.init = function () {
    P.bindInput();
    const sp = G.World.spawn;
    P.pos.set(sp.x, G.World.groundAt(sp.x, sp.z), sp.z);
    P.vel.set(0, 0, 0);
    P.yaw = sp.yaw; P.pitch = 0; P.heldId = undefined;
  };

  P.look = function (dx, dy) {
    if (!G.UI.canMove()) return;
    P.targetYaw -= dx; P.targetPitch -= dy;
    P.targetPitch = Math.max(-1.45, Math.min(1.45, P.targetPitch));
  };
  P.canControl = function () { return G.UI.canMove() && G.Game.playing; };

  P.update = function (dt) {
    const cam = G.Engine.camera();
    const control = P.canControl();
    let fwd = (control ? (G.Input.down('KeyW') || G.Input.down('ArrowUp') ? 1 : 0) - (G.Input.down('KeyS') || G.Input.down('ArrowDown') ? 1 : 0) : 0);
    let side = (control ? (G.Input.down('KeyD') || G.Input.down('ArrowRight') ? 1 : 0) - (G.Input.down('KeyA') || G.Input.down('ArrowLeft') ? 1 : 0) : 0);
    const tm = G.Touch ? G.Touch.move : null;
    if (control && tm && (tm.x || tm.y)) { fwd = -tm.y; side = tm.x; }
    const moving = Math.abs(fwd) > 0.01 || Math.abs(side) > 0.01;
    // издръжливост
    const wantSprint = control && (G.Input.down('ShiftLeft') || G.Input.down('ShiftRight') || (G.Touch && G.Touch.sprint)) && moving;
    if (wantSprint && P.stamina > 0.5) { P.stamina = Math.max(0, P.stamina - 13 * dt); P.sprinting = true; }
    else { P.sprinting = false; P.stamina = Math.min(100, P.stamina + 18 * dt); }
    const speed = P.sprinting ? 8.6 : 4.8 * Math.min(1, Math.hypot(fwd, side) > 0 ? 1 : 1);
    const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    // напред = (−sin, 0, −cos), надясно = (cos, 0, −sin)
    let mx = (-sy * fwd + cy * side), mz = (-cy * fwd - sy * side);
    const ml = Math.hypot(mx, mz);
    if (ml > 0) { mx /= ml; mz /= ml; }
    const accel = P.onGround ? 14 : 3;
    P.vel.x += (mx * speed - P.vel.x) * Math.min(1, accel * dt);
    P.vel.z += (mz * speed - P.vel.z) * Math.min(1, accel * dt);
    // гравитация и скок
    P.vel.y -= 22 * dt;
    if (control && (G.Input.down('Space') || (G.Touch && G.Touch.jump)) && P.onGround) { P.vel.y = 6.8; P.onGround = false; if (G.Touch) G.Touch.jump = false; }
    P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt; P.pos.y += P.vel.y * dt;
    const ground = G.World.groundAt(P.pos.x, P.pos.z);
    if (P.pos.y <= ground) {
      if (!P.onGround && P.vel.y < -5) P.landDip = Math.min(0.28, -P.vel.y * 0.028);   // меко приземяване
      P.pos.y = ground; P.vel.y = 0; P.onGround = true;
    } else P.onGround = false;
    G.World.collide(P.pos, 0.36, 1.75);
    // плавно гледане (премахва трептенето на мишката)
    const lk = 1 - Math.exp(-dt * 28);
    P.yaw += (P.targetYaw - P.yaw) * lk; P.pitch += (P.targetPitch - P.pitch) * lk;
    P.landDip *= Math.exp(-dt * 7);

    // камера
    const hSpeed = Math.hypot(P.vel.x, P.vel.z);
    if (hSpeed > 0.5 && P.onGround) P.bobT += dt * (P.sprinting ? 13 : 9); else P.bobT += dt * 1.2;
    const bob = (Math.sin(P.bobT) * 0.028 + Math.abs(Math.cos(P.bobT)) * 0.012) * Math.min(1, hSpeed / 4);
    const landCurve = Math.sin(Math.min(1, P.landDip / 0.28) * Math.PI) * P.landDip;
    cam.position.set(P.pos.x, P.pos.y + 1.62 + bob - landCurve, P.pos.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.y = P.yaw; cam.rotation.x = P.pitch; cam.rotation.z = 0;
    const targetFov = P.sprinting ? 80 : 72;
    P.fov += (targetFov - P.fov) * Math.min(1, dt * 6);
    if (Math.abs(P.fov - cam.fov) > 0.05) { cam.fov = P.fov; cam.updateProjectionMatrix(); }

    // държан предмет
    const slot = G.state.inv[G.Game.hotbar];
    const id = slot ? slot.id : null;
    if (id !== P.heldId) P.setHeld(id);
    if (P.held) {
      P.heldPop += (1 - P.heldPop) * Math.min(1, dt * 10);   // изскачане при смяна на предмета
      P.held.scale.setScalar(0.7 * (0.75 + 0.25 * P.heldPop));
      P.held.position.set(0.38, -0.42 + Math.sin(P.bobT) * 0.012 * Math.min(1, hSpeed / 4) - (1 - P.heldPop) * 0.12, -0.8);
      P.held.rotation.set(0.15 + Math.cos(P.bobT * 0.5) * 0.02, -0.35, 0.1);
    }
    P.findFocus();
  };

  /* Предмет в ръка (прикачен към камерата) */
  P.setHeld = function (id) {
    if (P.held) { G.Engine.camera().remove(P.held); P.held = null; }
    P.heldId = id;
    if (!id) return;
    const def = G.ItemDB.get(id);
    if (!def) return;
    const g = new THREE.Group();
    const col = new THREE.Color(def.color).convertSRGBToLinear();
    const m = new THREE.MeshLambertMaterial({ color: col });
    if (def.type === 'product') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.26, 12), m); body.position.y = 0.0; g.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.08, 10), m); neck.position.y = 0.17; g.add(neck);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 10), new THREE.MeshLambertMaterial({ color: 0x222222 })); cap.position.y = 0.23; g.add(cap);
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.1, 12, 1, true), new THREE.MeshLambertMaterial({ color: new THREE.Color('#fbf7ea').convertSRGBToLinear() })); label.position.y = -0.02; g.add(label);
    } else {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), m); g.add(box);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.17), new THREE.MeshLambertMaterial({ color: 0x333333 })); lid.position.y = 0.085; g.add(lid);
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    g.scale.setScalar(0.5);
    g.position.set(0.38, -0.42, -0.8); g.rotation.set(0.15, -0.35, 0.1);
    G.Engine.camera().add(g);
    P.held = g; P.heldPop = 0;
  };

  /* Търси обект пред играча за взаимодействие */
  const fwdV = new THREE.Vector3(), toV = new THREE.Vector3();
  P.findFocus = function () {
    const cam = G.Engine.camera();
    let best = null, bestScore = Infinity;
    cam.getWorldDirection(fwdV);
    for (const it of G.World.interactables) {
      if (it.hidden) continue;
      const p = it.pos;
      const dx = p.x - cam.position.x, dy = (it.npc ? p.y + 1.2 : p.y) - cam.position.y, dz = p.z - cam.position.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > (it.radius || 3) + 0.6) continue;
      toV.set(dx, dy, dz).normalize();
      const ang = Math.acos(Math.max(-1, Math.min(1, fwdV.dot(toV))));
      if (ang > (d < 1.4 ? 1.2 : 0.62)) continue;
      const score = ang + d * 0.15;
      if (score < bestScore) { bestScore = score; best = it; }
    }
    if (best !== P.focus) { P.focus = best; if (G.HUD) G.HUD.setPrompt(best); }
  };

  P.interact = function () {
    if (!P.focus || !P.canControl()) return;
    const it = P.focus;
    G.Audio.play('click');
    if (it.npc) {
      if (it.npc.kind === 'supplier') G.Dialogs.supplier(it.npc);
      else if (it.npc.kind === 'static') { if (it.npc.def.onInteract) it.npc.def.onInteract(it.npc); }
      else G.Dialogs.deal(it.npc);
    } else if (it.id === 'mixer') G.Panels.openMixer();
    else if (it.id === 'rack') G.Panels.openStorage();
    else if (it.id === 'bed') G.Dialogs.sleep();
    else if (it.id === 'mailbox') G.Dialogs.mailbox();
  };

  P.teleport = function (x, z) { P.pos.set(x, G.World.groundAt(x, z), z); P.vel.set(0, 0, 0); };

  G.Player = P;
})(window.G);
