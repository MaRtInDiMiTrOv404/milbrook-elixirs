/* ============================================================
   NPC-та: доставки и клиенти. Low-poly човечета с етикети,
   разходка из квартала, работно време, взаимодействие.
   ============================================================ */
(function (G) {
  'use strict';
  const N = { list: [], mats: new Map() };
  const SKINS = ['#f1c9a5', '#e8b58f', '#c98a62', '#b87a52', '#8a5a3a', '#f5d6b8'];
  const HAIR = ['#2b1d14', '#5a3a1a', '#8a6a3a', '#d9b36a', '#1a1a1a', '#a04a2a', '#777'];
  const PANTS = ['#2f3a52', '#3a3a3a', '#5a4a3a', '#1f3a5a', '#4a4a52', '#6b5a3a'];

  function mat(hex) {
    let m = N.mats.get(hex);
    if (!m) { m = new THREE.MeshLambertMaterial({ color: new THREE.Color(hex).convertSRGBToLinear() }); N.mats.set(hex, m); }
    return m;
  }
  function box(w, h, d, color) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)); m.castShadow = true; return m; }

  function makeTag(name, sub, color) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 80;
    const ctx = cv.getContext('2d');
    ctx.font = 'bold 34px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(15,17,25,0.78)';
    const w = Math.min(250, ctx.measureText(name).width + 36);
    ctx.beginPath(); ctx.roundRect(128 - w / 2, 6, w, 44, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(name, 128, 29);
    if (sub) {
      ctx.font = 'bold 22px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = color || '#9aa3ad';
      ctx.beginPath(); ctx.roundRect(128 - (ctx.measureText(sub).width + 24) / 2, 50, ctx.measureText(sub).width + 24, 26, 9); ctx.fill();
      ctx.fillStyle = '#10131a'; ctx.fillText(sub, 128, 64);
    }
    const tex = new THREE.CanvasTexture(cv); tex.minFilter = THREE.LinearFilter;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set(1.8, 0.56, 1);
    sp.position.y = 2.25;
    return sp;
  }

  function buildHuman(def, kind) {
    const g = new THREE.Group();
    const skin = def.skin || SKINS[(Math.random() * SKINS.length) | 0];
    const hair = HAIR[(Math.random() * HAIR.length) | 0];
    const pants = PANTS[(Math.random() * PANTS.length) | 0];
    const shirt = def.shirt || '#c44';
    const parts = {};
    parts.legL = new THREE.Group(); parts.legL.position.set(-0.14, 0.85, 0);
    parts.legR = new THREE.Group(); parts.legR.position.set(0.14, 0.85, 0);
    const legL = box(0.22, 0.82, 0.25, pants); legL.position.y = -0.41; parts.legL.add(legL);
    const legR = box(0.22, 0.82, 0.25, pants); legR.position.y = -0.41; parts.legR.add(legR);
    const shoeL = box(0.24, 0.1, 0.32, '#222'); shoeL.position.set(0, -0.8, 0.03); parts.legL.add(shoeL);
    const shoeR = box(0.24, 0.1, 0.32, '#222'); shoeR.position.set(0, -0.8, 0.03); parts.legR.add(shoeR);
    const torso = box(0.56, 0.62, 0.3, shirt); torso.position.y = 1.16;
    const shoulders = box(0.62, 0.14, 0.32, shirt); shoulders.position.y = 1.44;
    const neck = box(0.14, 0.1, 0.14, skin); neck.position.y = 1.5;
    parts.armL = new THREE.Group(); parts.armL.position.set(-0.36, 1.42, 0);
    parts.armR = new THREE.Group(); parts.armR.position.set(0.36, 1.42, 0);
    const armL = box(0.16, 0.6, 0.16, shirt); armL.position.y = -0.3; parts.armL.add(armL);
    const armR = box(0.16, 0.6, 0.16, shirt); armR.position.y = -0.3; parts.armR.add(armR);
    const handL = box(0.15, 0.14, 0.15, skin); handL.position.y = -0.66; parts.armL.add(handL);
    const handR = box(0.15, 0.14, 0.15, skin); handR.position.y = -0.66; parts.armR.add(handR);
    const head = box(0.34, 0.36, 0.34, skin); head.position.y = 1.66;
    const hairM = box(0.36, 0.13, 0.36, hair); hairM.position.y = 1.86;
    const hairB = box(0.36, 0.2, 0.08, hair); hairB.position.set(0, 1.72, -0.16);
    const eyeL = box(0.05, 0.05, 0.02, '#222'); eyeL.position.set(-0.08, 1.7, 0.18);
    const eyeR = box(0.05, 0.05, 0.02, '#222'); eyeR.position.set(0.08, 1.7, 0.18);
    const mouth = box(0.09, 0.025, 0.02, '#8a3a3a'); mouth.position.set(0, 1.58, 0.18);
    const browL = box(0.08, 0.025, 0.02, hair); browL.position.set(-0.08, 1.77, 0.18);
    const browR = box(0.08, 0.025, 0.02, hair); browR.position.set(0.08, 1.77, 0.18);
    parts.headGroup = new THREE.Group(); parts.headGroup.position.y = 1.47;
    [head, hairM, hairB, eyeL, eyeR, mouth, browL, browR].forEach(m => { m.position.y -= 1.47; parts.headGroup.add(m); });
    parts.torso = torso; parts.shoulders = shoulders;
    g.add(parts.legL, parts.legR, torso, shoulders, neck, parts.armL, parts.armR, parts.headGroup);
    if (def.hat) { const hat = box(0.4, 0.12, 0.4, def.hat); hat.position.y = 0.45; parts.headGroup.add(hat); const brim = box(0.42, 0.03, 0.22, def.hat); brim.position.set(0, 0.41, 0.28); parts.headGroup.add(brim); }
    const acc = Math.random();
    if (acc < 0.3) { const gl = box(0.3, 0.05, 0.03, '#1a1a1a'); gl.position.set(0, 0.23, 0.18); parts.headGroup.add(gl); }
    else if (acc < 0.55) { const bp = box(0.42, 0.52, 0.2, ['#b53a3a','#2f5a9a','#2f8f5b','#e0b030'][(Math.random()*4)|0]); bp.position.set(0, 1.18, -0.26); g.add(bp); }
    else if (acc < 0.75) { const sc = box(0.4, 0.12, 0.36, ['#e06a8a','#4fd8ff','#ffd23f'][(Math.random()*3)|0]); sc.position.y = 1.47; g.add(sc); }
    if (kind === 'supplier') { const apron = box(0.5, 0.55, 0.06, '#f1ece2'); apron.position.set(0, 0.95, 0.17); g.add(apron); }
    return { group: g, parts };
  }

  N.init = function (scene) {
    // Доставчици
    for (const id in G.SUPPLIERS) {
      const def = G.SUPPLIERS[id];
      const h = buildHuman(def, 'supplier');
      h.group.position.set(def.pos[0], G.World.groundAt(def.pos[0], def.pos[1]), def.pos[1]);
      h.group.rotation.y = def.face; h.group.userData.faceTarget = def.face;
      const npc = { id: 'sup_' + id, def, kind: 'supplier', group: h.group, parts: h.parts, tag: null, state: 'idle', timer: 0, target: null, talking: false, walkT: 0, faceTarget: def.face };
      scene.add(h.group);
      const inter = { id: npc.id, npc, label: 'Говори с ' + def.name, radius: 3.2, pos: h.group.position };
      npc.inter = inter; G.World.interactables.push(inter);
      N.list.push(npc);
      N.refreshTag(npc);
    }
    // Клиенти
    for (const def of G.CUSTOMERS) {
      const h = buildHuman(def, 'customer');
      const x = def.home[0], z = def.home[1];
      h.group.position.set(x, G.World.groundAt(x, z), z);
      h.group.visible = false;
      const npc = { id: 'cus_' + def.id, def, kind: 'customer', group: h.group, parts: h.parts, tag: null, state: 'idle', timer: Math.random() * 3, target: null, talking: false, walkT: 0 };
      scene.add(h.group);
      const inter = { id: npc.id, npc, label: 'Продай на ' + def.name, radius: 3.0, pos: h.group.position, hidden: true };
      npc.inter = inter; G.World.interactables.push(inter);
      N.list.push(npc);
    }
    N.scene = scene;
  };

  /* Статичен персонаж (напр. чичо Мито в обучението) */
  N.createStatic = function (def, pos, face) {
    const h = buildHuman(def, 'static');
    h.group.position.set(pos[0], G.World.groundAt(pos[0], pos[1]), pos[1]);
    h.group.rotation.y = face || 0;
    const npc = { id: 'st_' + def.id, def: Object.assign({ rank: 0, hours: [0, 24] }, def), kind: 'static', group: h.group, parts: h.parts, tag: null, state: 'idle', timer: 0, target: null, talking: false, walkT: 0, faceTarget: face || 0 };
    G.Engine.scene().add(h.group);
    const inter = { id: npc.id, npc, label: def.label || ('Говори с ' + def.name), radius: 3.2, pos: h.group.position, hidden: false };
    npc.inter = inter; G.World.interactables.push(inter);
    N.list.push(npc);
    N.refreshTag(npc);
    return npc;
  };
  N.remove = function (npc) { npc.inter.hidden = true; npc.group.visible = false; const i = N.list.indexOf(npc); if (i >= 0) N.list.splice(i, 1); const j = G.World.interactables.indexOf(npc.inter); if (j >= 0) G.World.interactables.splice(j, 1); };

  N.byId = id => N.list.find(n => n.id === id);
  N.customer = id => N.byId('cus_' + id);

  N.refreshTag = function (npc) {
    if (!npc.tag) {
      npc.tag = makeTag(npc.def.name, '', '#9aa3ad');
      npc.group.add(npc.tag);
    }
    const st = G.state;
    let name = npc.def.name, sub = '', color = '#9aa3ad';
    if (npc.kind === 'supplier') { sub = 'Доставчик'; color = '#f0c030'; }
    else if (npc.kind === 'static') { sub = npc.def.sub || ''; color = npc.def.subColor || '#f0c030'; }
    else {
      const cs = st.customers[npc.def.id];
      const tier = G.Rel.tier(cs.rel);
      sub = cs.met ? tier.name : 'Клиент';
      color = tier.color;
      if (cs.boughtDay === st.day) { sub = 'Доволен за днес'; color = '#8a8f98'; }
      if (!cs.met) { name = '???'; }
    }
    const t = makeTag(npc.kind === 'static' ? npc.def.name : name, sub, color);
    if (npc.tag) npc.group.remove(npc.tag);
    npc.tag = t; npc.group.add(t);
  };

  N.update = function (dt, t, playerPos) {
    const st = G.state, time = st.time;
    for (const npc of N.list) {
      const def = npc.def;
      const unlocked = st.rank >= def.rank;
      const active = unlocked && G.Time.isBetween(def.hours, time);
      if (npc.talking) { npc.group.visible = true; }
      else npc.group.visible = active;
      npc.inter.hidden = !npc.group.visible || npc.talking;
      if (!npc.group.visible) continue;
      const gp = npc.group.position;
      const distP = Math.hypot(gp.x - playerPos.x, gp.z - playerPos.z);
      if (npc.tag) npc.tag.visible = distP < 28;
      if (npc.kind === 'customer' && !npc.talking) {
        if (npc.state === 'idle') {
          npc.timer -= dt;
          if (npc.timer <= 0) {
            let ok = false;
            for (let k = 0; k < 10 && !ok; k++) {
              const p = G.World.walkPoints[(Math.random() * G.World.walkPoints.length) | 0];
              const dh = Math.hypot(p[0] - def.home[0], p[1] - def.home[1]);
              const dc = Math.hypot(p[0] - gp.x, p[1] - gp.z);
              if (dh > 32 || dc < 4) continue;
              if (G.World.lineBlocked(gp.x, gp.z, p[0], p[1])) continue;
              npc.target = p; ok = true;
            }
            if (ok) npc.state = 'walk'; else npc.timer = 1.5;
          }
        } else if (npc.state === 'walk') {
          const tx = npc.target[0], tz = npc.target[1];
          const dx = tx - gp.x, dz = tz - gp.z, d = Math.hypot(dx, dz);
          const sp = 1.5;
          if (d < 0.3) { npc.state = 'idle'; npc.timer = 2 + Math.random() * 6; }
          else {
            gp.x += dx / d * sp * dt; gp.z += dz / d * sp * dt;
            npc.faceTarget = Math.atan2(dx, dz);
            npc.walkT += dt * 7;
          }
        }
        gp.y = G.World.groundAt(gp.x, gp.z);
      }
      // плавно обръщане към целевата посока
      const cur = npc.group.rotation.y, tgt = npc.faceTarget === undefined ? cur : npc.faceTarget;
      let diff = ((tgt - cur + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      npc.group.rotation.y = cur + diff * Math.min(1, dt * 9);
      // анимация
      if (npc.leaving) {
        const tx = npc.leaveTarget[0], tz = npc.leaveTarget[1], dx = tx - gp.x, dz = tz - gp.z, d = Math.hypot(dx, dz);
        if (d < 0.5) { npc.arrived = true; npc.leaving = false; N.remove(npc); continue; }
        gp.x += dx / d * 1.7 * dt; gp.z += dz / d * 1.7 * dt; gp.y = G.World.groundAt(gp.x, gp.z);
        npc.faceTarget = Math.atan2(dx, dz); npc.walkT += dt * 7;
      }
      const walking = (npc.kind === 'customer' && npc.state === 'walk' && !npc.talking) || npc.leaving;
      const k = Math.min(1, dt * 10);
      npc.animW = (npc.animW || 0) + ((walking ? 1 : 0) - (npc.animW || 0)) * k;   // плавен преход ходене/стояне
      const sw = Math.sin(npc.walkT) * 0.55 * npc.animW;
      npc.parts.legL.rotation.x = sw; npc.parts.legR.rotation.x = -sw;
      const breathe = Math.sin(t * 2 + gp.x) * 0.012;
      npc.parts.armL.rotation.x = -sw * 0.8 + Math.sin(t * 1.5 + gp.x) * 0.05;
      npc.parts.armR.rotation.x = sw * 0.8 + Math.sin(t * 1.5 + gp.z) * 0.05 + (npc.wave || 0) * (-2.6 + Math.sin(t * 9) * 0.4);
      npc.parts.torso.scale.y = 1 + breathe; npc.parts.shoulders.position.y = 1.44 + breathe * 0.5;
      npc.group.position.y = gp.y + Math.abs(Math.sin(npc.walkT)) * 0.05 * npc.animW;
      // глава: гледа играча при разговор, иначе леко се оглежда
      const hTarget = npc.talking ? Math.atan2(playerPos.x - gp.x, playerPos.z - gp.z) - npc.group.rotation.y : Math.sin(t * 0.4 + gp.z * 0.1) * 0.35 * (1 - npc.animW);
      let hd = ((hTarget + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      hd = Math.max(-0.9, Math.min(0.9, hd));
      npc.parts.headGroup.rotation.y += (hd - npc.parts.headGroup.rotation.y) * Math.min(1, dt * 6);
    }
  };

  /* Обръща NPC към играча и го спира */
  N.facePlayer = function (npc, playerPos) {
    npc.talking = true;
    const dx = playerPos.x - npc.group.position.x, dz = playerPos.z - npc.group.position.z;
    npc.faceTarget = Math.atan2(dx, dz);
    npc.state = 'idle'; npc.timer = 2;
  };
  N.lookAt = function (npc, x, z) { npc.faceTarget = Math.atan2(x - npc.group.position.x, z - npc.group.position.z); };
  N.release = function (npc) { if (npc) npc.talking = false; };

  G.NPC = N;
})(window.G);
