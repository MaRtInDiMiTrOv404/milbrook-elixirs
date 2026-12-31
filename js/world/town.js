/* ============================================================
   Град Милбрук: мрежа от улици, 16 квартала (предградия, център,
   парк, паркинг, промишлена зона), пристанище. Генерира колизии,
   платформи, точки за ходене на NPC-та и данни за картата.
   ============================================================ */
(function (G) {
  'use strict';
  const W = {
    colliders: [], platforms: [], interactables: [], walkPoints: [],
    roads: [], blocks: [], water: null, piers: [], landmarks: [],
    R: [-112, -56, 0, 56, 112],
    spawn: { x: -66, z: -28, yaw: Math.PI / 2 },
    hideout: { house: { x: -94, z: -38, w: 13, d: 10 }, workshop: { x: -86, z: -18, w: 16, d: 10 } }
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[(Math.random() * arr.length) | 0];

  const PALETTE = {
    grass: '#77a855', lotGrass: '#82b45e', asphalt: '#3b3e44', sidewalk: '#aaa79d', concrete: '#8e8a80',
    industrial: '#7c7a74', parking: '#45484d', path: '#cfc7b4', water: '#2e6f9f',
    walls: ['#f0d9ae', '#e8b48f', '#cfd8dc', '#f5eeda', '#a9cbe8', '#e89a7d', '#a8c8a8', '#f7e3b0', '#e8c8d8'],
    roofs: ['#a8543a', '#6a5a52', '#4a6a8a', '#7a6248', '#b56a42', '#5a7a5a'],
    brick: ['#9a4a3a', '#b06a4a', '#7a5a4a', '#8a6a5a', '#a07a6a', '#6a6a72', '#b8a888', '#8f6f5f'],
    awning: ['#b53a3a', '#2f7a4a', '#2f5a9a', '#d9a020', '#7a3a8a'],
    containers: ['#b5462f', '#2f6fa8', '#3f8a4f', '#d99a2a', '#7a7a7a', '#8a3a7a'],
    cars: ['#b53a3a', '#2f5a9a', '#d9d9d9', '#2b2b2b', '#e0b030', '#4a7a4a', '#8a8f98', '#f0f0f0']
  };

  function lot(c, r) {
    const R = W.R;
    return { x1: R[c] + 8, z1: R[r] + 8, x2: R[c + 1] - 8, z2: R[r + 1] - 8, cx: (R[c] + R[c + 1]) / 2, cz: (R[r] + R[r + 1]) / 2 };
  }

  W.build = function (scene) {
    const B = G.Build;
    const treeBag = { trunk: new B.Bag(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6), new THREE.MeshLambertMaterial({ color: new THREE.Color('#5a3f2a').convertSRGBToLinear() })),
                      canopy: new B.Bag(new THREE.IcosahedronGeometry(1.7, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })),
                      canopyColors: ['#4f7f3a', '#5f8f3f', '#3f6f35', '#6f9a45'].map(c => new THREE.Color(c).convertSRGBToLinear()),
                      pine: new B.Bag(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })),
                      pineColors: ['#2f5a33', '#35663a', '#2a5230'].map(c => new THREE.Color(c).convertSRGBToLinear()) };
    const lampPoleMat = new THREE.MeshLambertMaterial({ color: new THREE.Color('#3a3f46').convertSRGBToLinear() });
    W.lampHeadMat = new THREE.MeshLambertMaterial({ color: new THREE.Color('#ffe9b0').convertSRGBToLinear(), emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0 });
    W.poolMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    W._treeBag = treeBag;
    W._pots = [];   // отделни мрежи до миксера (тенджера, пара)
    W.coneMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const lampBag = { pole: new B.Bag(new THREE.CylinderGeometry(0.07, 0.1, 5.5, 6), lampPoleMat),
                      head: new B.Bag(new THREE.BoxGeometry(0.5, 0.22, 1.1), W.lampHeadMat),
                      pool: new B.Bag(new THREE.CircleGeometry(5.5, 20).rotateX(-Math.PI / 2), W.poolMat),
                      cone: new B.Bag(new THREE.ConeGeometry(2.4, 5.2, 14, 1, true).translate(0, -2.6, 0), W.coneMat) };
    W._lampBag = lampBag;

    /* ---------- Земя, пътища, тротоари ---------- */
    B.box(900, 0.1, 900, 0, -0.1, 0, PALETTE.grass);
    const R = W.R, EXT = 150;
    for (const x of R) { B.box(10, 0.05, EXT * 2, x, 0, 0, PALETTE.asphalt); W.roads.push({ x, z: 0, w: 10, h: EXT * 2 }); }
    for (const z of R) { B.box(EXT * 2, 0.05, 10, 0, 0, z, PALETTE.asphalt); W.roads.push({ x: 0, z, w: EXT * 2, h: 10 }); }
    // маркировка: прекъсната средна линия
    for (const x of R) for (let z = -EXT + 2; z < EXT; z += 6) { if (R.some(zz => Math.abs(z - zz) < 7)) continue; B.box(0.25, 0.02, 3, x, 0.05, z, '#d8b43a'); }
    for (const z of R) for (let x = -EXT + 2; x < EXT; x += 6) { if (R.some(xx => Math.abs(x - xx) < 7)) continue; B.box(3, 0.02, 0.25, x, 0.05, z, '#d8b43a'); }
    // шахти по пътищата
    for (let i = 0; i < 40; i++) { const onX = Math.random() < 0.5; const line = R[(Math.random() * 5) | 0]; B.manhole(onX ? -140 + Math.random() * 280 : line + (Math.random() < 0.5 ? -2 : 2), onX ? line + (Math.random() < 0.5 ? -2 : 2) : -140 + Math.random() * 280); }
    // пешеходни пътеки по кръстовищата
    for (const x of R) for (const z of R) {
      for (let i = -2; i <= 2; i++) {
        B.box(0.5, 0.02, 2.4, x + i * 1.1, 0.05, z + 7.2, '#d9d9d0'); B.box(0.5, 0.02, 2.4, x + i * 1.1, 0.05, z - 7.2, '#d9d9d0');
        B.box(2.4, 0.02, 0.5, x + 7.2, 0.05, z + i * 1.1, '#d9d9d0'); B.box(2.4, 0.02, 0.5, x - 7.2, 0.05, z + i * 1.1, '#d9d9d0');
      }
    }
    // тротоари (целият квартал е платформа 0.15)
    const TYPES = [['sub', 'sub', 'dt', 'dt'], ['hide', 'park', 'dt', 'dt'], ['dt', 'dt', 'dt', 'ind'], ['sub', 'parking', 'ind', 'factory']];
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      const x1 = R[c] + 5, z1 = R[r] + 5, x2 = R[c + 1] - 5, z2 = R[r + 1] - 5;
      B.box(x2 - x1, 0.15, z2 - z1, (x1 + x2) / 2, 0, (z1 + z2) / 2, PALETTE.sidewalk);
      B.platform(x1, z1, x2, z2, 0.15);
      const L = lot(c, r), type = TYPES[r][c];
      const col = { sub: PALETTE.lotGrass, hide: PALETTE.lotGrass, park: PALETTE.lotGrass, dt: PALETTE.concrete, ind: PALETTE.industrial, factory: PALETTE.industrial, parking: PALETTE.parking }[type];
      B.box(L.x2 - L.x1, 0.03, L.z2 - L.z1, L.cx, 0.15, L.cz, col);
      W.blocks.push({ x1, z1, x2, z2, type, cx: L.cx, cz: L.cz });
      // точки за ходене по тротоарния пръстен
      const y = 1.5;
      for (let x = x1 + y; x < x2; x += 4) { W.walkPoints.push([x, z1 + y]); W.walkPoints.push([x, z2 - y]); }
      for (let z = z1 + y + 4; z < z2 - 4; z += 4) { W.walkPoints.push([x1 + y, z]); W.walkPoints.push([x2 - y, z]); }
      // бордюри по ръба на тротоара
      B.box(x2 - x1, 0.17, 0.3, (x1 + x2) / 2, 0, z1 + 0.15, '#cfccc2'); B.box(x2 - x1, 0.17, 0.3, (x1 + x2) / 2, 0, z2 - 0.15, '#cfccc2');
      B.box(0.3, 0.17, z2 - z1, x1 + 0.15, 0, (z1 + z2) / 2, '#cfccc2'); B.box(0.3, 0.17, z2 - z1, x2 - 0.15, 0, (z1 + z2) / 2, '#cfccc2');
      // улични детайли: кошчета, хидранти, каси, цветя (сливат се, почти без цена)
      B.bin(x1 + 2.2, z2 - 1.2); B.hydrant(x2 - 1.4, z1 + 1.4);
      B.box(0.7, 0.7, 0.7, x2 - 2.4, 0.15, z2 - 2.2, '#a07a36'); B.box(0.55, 0.55, 0.55, x2 - 2.3, 0.85, z2 - 2.1, '#8a6a45');
      for (let fx = x1 + 5; fx < x2 - 4; fx += 11) { B.box(1.4, 0.35, 0.5, fx, 0.15, z1 + 0.85, '#7a5a3a'); B.sphere(0.32, fx - 0.35, 0.62, z1 + 0.85, '#e06a8a', 0); B.sphere(0.3, fx + 0.35, 0.6, z1 + 0.85, '#f0c030', 0); B.sphere(0.34, fx, 0.72, z1 + 0.85, '#5f9a45', 0); }
      // светофар на северозападния ъгъл на всеки квартал
      if ((c + r) % 2 === 0) B.trafficLight(x1 + 0.9, z1 + 0.9, Math.PI / 4);
      // улични лампи по двата края на квартала
      for (let x = x1 + 6; x < x2 - 3; x += 17) {
        B.lamp(x, z1 + 0.6, Math.PI, lampBag); B.lamp(x + 8, z2 - 0.6, 0, lampBag);
      }
      for (let z = z1 + 10; z < z2 - 3; z += 17) {
        B.lamp(x1 + 0.6, z, Math.PI / 2, lampBag); B.lamp(x2 - 0.6, z + 8, -Math.PI / 2, lampBag);
      }
    }

    /* ---------- Квартали ---------- */
    const build = { sub, hide: hideout, park, dt, ind, parking, factory };
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) build[TYPES[r][c]](c, r);

    /* ---------- Пристанище ---------- */
    docks();

    /* ---------- Окраини: дървета и хълмове ---------- */
    outskirts();

    W._pots.forEach(m => scene.add(m));
    // Автобусът на началото — на спирката до дома
    W.busPos = { x: -80, z: -57.5 };
    W.bus = B.busGroup(); W.bus.position.set(W.busPos.x, 0, W.busPos.z); scene.add(W.bus);
    W.busColliders = B.BUS_COLLIDERS.map(c => ({ x1: c[0] + W.busPos.x, z1: c[1] + W.busPos.z, x2: c[2] + W.busPos.x, z2: c[3] + W.busPos.z, y1: 0, y2: 3 }));
    W.busPlatform = { x1: W.busPos.x - 5.3, z1: W.busPos.z - 1.05, x2: W.busPos.x + 5.3, z2: W.busPos.z + 1.05, y: 0.42 };
    B.colliders.push(...W.busColliders); B.platforms.push(W.busPlatform);
    B.box(1.6, 0.2, 0.8, W.busPos.x + 1.65, 0, W.busPos.z + 1.65, '#8a8f98');   // стъпало при вратата
    B.box(4, 0.04, 1.4, W.busPos.x + 2, 0.15, -62.6, PALETTE.path);
    B.box(0.15, 2.6, 0.15, W.busPos.x + 0.4, 0.15, -63.2, '#3a3f46'); B.box(0.15, 2.6, 0.15, W.busPos.x + 3.6, 0.15, -63.2, '#3a3f46');
    B.box(4.6, 0.15, 2, W.busPos.x + 2, 2.75, -63.2, '#b53a3a'); B.box(4.2, 1.4, 0.08, W.busPos.x + 2, 0.9, -63.4, '#9ec5e8');
    B.box(0.12, 2.4, 0.12, W.busPos.x - 2, 0.15, -62.6, '#3a3f46'); B.box(0.5, 0.5, 0.08, W.busPos.x - 2, 1.9, -62.6, '#d9a020');
    W.doorPos = { x: W.busPos.x + 1.65, z: W.busPos.z + 2.2 };
    W.landmarks.push({ id: 'bus', name: 'Автобусна спирка', x: W.busPos.x, z: -62 });

    // колизии и платформи от строителя
    W.colliders = B.colliders; W.platforms = B.platforms;
    B.finalize(scene);
    treeBag.trunk.build(scene); treeBag.canopy.build(scene);
    lampBag.pole.build(scene); lampBag.head.build(scene, false); lampBag.pool.build(scene, false); lampBag.cone.build(scene, false);
    treeBag.pine.build(scene);
    W.treeCount = treeBag.canopy.items.length;

    // вода — анимирана равнина
    const wg = new THREE.PlaneGeometry(1400, 600, 60, 24); wg.rotateX(-Math.PI / 2);
    W.water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: new THREE.Color(PALETTE.water).convertSRGBToLinear().multiplyScalar(1.15), transparent: true, opacity: 0.93, roughness: 0.25, metalness: 0.15 }));
    W.water.position.set(0, -0.1, 150 + 300);
    W.water.receiveShadow = true;
    scene.add(W.water);
    W.waterBase = wg.attributes.position.array.slice();
    W.piers.forEach(p => W.walkPoints.push([p.x, p.z]));

    movingCars(scene);
    return W;
  };

  /* ---------- Предградия ---------- */
  function sub(c, r) {
    const B = G.Build, L = lot(c, r);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const hx = L.x1 + 10 + i * 20, hz = L.z1 + 10 + j * 20;
      const door = (i === 0) ? 'w' : 'e';
      B.house(hx, hz + (j === 0 ? -2 : 2), 9, 7.5, { wall: pick(PALETTE.walls), roof: pick(PALETTE.roofs), door, porch: true });
      B.box(4, 0.04, 1.2, hx + (i === 0 ? -6.5 : 6.5), 0.15, hz + (j === 0 ? -2 : 2), PALETTE.path);
      B.tree(hx + (i === 0 ? 5 : -5), hz + (j === 0 ? 5 : -5), rnd(0.8, 1.1), W._treeBag);
      B.fenceLine(hx - 9.5, j === 0 ? hz - 10 : hz + 10, hx + 9.5, j === 0 ? hz - 10 : hz + 10, '#e9e4d8', true);
    }
    for (let k = 0; k < 3; k++) B.tree(L.x1 + 6 + k * 14, L.z2 - 2, rnd(0.9, 1.2), W._treeBag);
  }

  /* ---------- Скривалището ---------- */
  function hideout() {
    const B = G.Build, H = W.hideout;
    const L = { x1: -104, z1: -48, x2: -64, z2: -8 };
    // ограда с порта на изток
    B.fenceLine(L.x1 + 0.5, L.z1 + 0.5, L.x2 - 0.5, L.z1 + 0.5, '#d8d2c4');
    B.fenceLine(L.x1 + 0.5, L.z2 - 0.5, L.x2 - 0.5, L.z2 - 0.5, '#d8d2c4');
    B.fenceLine(L.x1 + 0.5, L.z1 + 0.5, L.x1 + 0.5, L.z2 - 0.5, '#d8d2c4');
    B.fenceLine(L.x2 - 0.5, L.z1 + 0.5, L.x2 - 0.5, L.z2 - 0.5, '#d8d2c4', true);
    B.box(12, 0.04, 3, -72, 0.15, -28, PALETTE.path);
    // къща с интериор
    const h = H.house;
    B.house(h.x, h.z, h.w, h.d, { wall: '#e6dcc6', roof: '#6a4a3a', door: 'e', interior: true, floor: '#9c7a52' });
    B.bed(h.x - 5.5, h.z - 3, 0);
    B.sofa(h.x - 5, h.z + 3.2, 0);
    B.tv(h.x - 2.2, h.z + 3.2, Math.PI / 2);
    B.table(h.x + 2, h.z - 2.5, 0);
    B.box(2.4, 0.95, 0.7, h.x + 4.6, 0.15, h.z - 4.3, '#b9b3a6');  // кухненски плот
    B.box(0.7, 1.8, 0.7, h.x + 5.4, 0.15, h.z - 2.8, '#d9d9d9', { col: true });    // хладник
    B.box(3, 0.03, 2, h.x - 2, 0.21, h.z - 1, '#8f3f4a');                        // килим
    B.cyl(0.2, 0.25, 1.5, 8, h.x + 4.5, 0.15, h.z + 3.6, '#3a3f46'); B.cyl(0.45, 0.3, 0.4, 8, h.x + 4.5, 1.65, h.z + 3.6, '#f5e3b0'); // лампа
    B.box(1.2, 0.5, 0.5, h.x - 4.5, 0.15, h.z + 0.2, '#5a3b26', { col: true });     // шкафче
    B.box(0.9, 0.5, 0.06, h.x - 4.5, 2.0, h.z - 4.6, '#d8c8a8'); B.box(0.7, 0.35, 0.08, h.x - 4.5, 2.07, h.z - 4.55, '#6a8fb3'); // картина
    // работилница: отворена на изток
    const w = H.workshop;
    B.box(0.25, 3.4, w.d, w.x - w.w / 2 + 0.125, 0.15, w.z, '#8a8f98', { col: true });
    B.box(w.w, 3.4, 0.25, w.x, 0.15, w.z - w.d / 2 + 0.125, '#8a8f98', { col: true });
    B.box(w.w, 3.4, 0.25, w.x, 0.15, w.z + w.d / 2 - 0.125, '#8a8f98', { col: true });
    B.box(w.w + 0.6, 0.3, w.d + 0.6, w.x, 3.55, w.z, '#4a4f57');
    B.box(0.3, 3.4, 0.3, w.x + w.w / 2 - 0.15, 0.15, w.z - w.d / 2 + 0.15, '#8a8f98', { col: true });
    B.box(0.3, 3.4, 0.3, w.x + w.w / 2 - 0.15, 0.15, w.z + w.d / 2 - 0.15, '#8a8f98', { col: true });
    B.box(w.w - 0.5, 0.06, w.d - 0.5, w.x, 0.15, w.z, '#6f6a62');
    B.box(0.3, 0.3, 0.3, w.x + w.w / 2 - 0.15, 3.3, w.z, '#4a4f57');
    // табела
    B.box(3, 0.9, 0.15, w.x + 1.5, 2.6, w.z + w.d / 2 + 0.1, '#e0b030');
    B.mixer(w.x - 4.5, w.z - 1.5, 0);
    // тенджерата е отделна мрежа — свети и „кипва“ при смесване
    W.potMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#9aa3ad').convertSRGBToLinear(), roughness: 0.4, metalness: 0.5, emissive: new THREE.Color('#ff8a2a'), emissiveIntensity: 0 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.6, 16), W.potMat); pot.position.set(w.x - 4.5, 1.35, w.z - 1.5); pot.castShadow = true; W._pots.push(pot);
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 16), new THREE.MeshStandardMaterial({ color: new THREE.Color('#f08a2a').convertSRGBToLinear(), emissive: new THREE.Color('#f08a2a'), emissiveIntensity: 0.3, roughness: 0.2 }));
    liquid.position.set(w.x - 4.5, 1.62, w.z - 1.5); W._pots.push(liquid); W.potLiquid = liquid;
    const sp = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) { sp[i * 3] = w.x - 4.5 + (Math.random() - 0.5) * 0.6; sp[i * 3 + 1] = 1.7 + Math.random() * 1.2; sp[i * 3 + 2] = w.z - 1.5 + (Math.random() - 0.5) * 0.6; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    W.steam = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.5, depthWrite: false }));
    W.steam.visible = false; W._pots.push(W.steam);
    B.rack(w.x + 1.5, w.z - 4.2, 0);
    B.table(w.x + 3, w.z + 2.5, 0);
    B.cyl(0.45, 0.45, 0.9, 10, w.x - 6.5, 0.15, w.z + 3, '#2f6fa8'); B.cyl(0.45, 0.45, 0.9, 10, w.x - 5.4, 0.15, w.z + 3.4, '#b5462f');
    B.box(0.8, 0.8, 0.8, w.x + 5.5, 0.15, w.z - 3.5, '#8a6a45', { col: true }); B.box(0.7, 0.7, 0.7, w.x + 5.6, 0.95, w.z - 3.4, '#a07a36');
    B.box(0.6, 0.1, 0.6, w.x, 3.3, w.z, '#f5e3b0'); B.box(0.05, 0.25, 0.05, w.x, 3.4, w.z, '#333');   // висяща лампа
    B.box(2.4, 1.2, 0.4, w.x - 2, 1.9, w.z - 4.3, '#d9d9d9'); B.box(2.5, 0.1, 0.5, w.x - 2, 1.8, w.z - 4.3, '#8a8f98'); // табло с инструменти
    // гаражна кола и дървета
    B.car(-74, -42, 0, '#6b8fb3');
    B.tree(-98, -14, 1.1, W._treeBag); B.tree(-68, -14, 0.9, W._treeBag);
    B.mailbox(-62.5, -26);
    // входове
    W.interactables.push({ id: 'mixer', pos: { x: w.x - 4.5, y: 1.2, z: w.z - 1.5 }, label: 'Ползвай миксера', radius: 2.6 });
    W.interactables.push({ id: 'rack', pos: { x: w.x + 1.5, y: 1.2, z: w.z - 4.2 }, label: 'Отвори склада', radius: 2.6 });
    W.interactables.push({ id: 'bed', pos: { x: h.x - 5.5, y: 0.8, z: h.z - 3 }, label: 'Спи до утре', radius: 2.4 });
    W.interactables.push({ id: 'mailbox', pos: { x: -62.5, y: 1.2, z: -26 }, label: 'Провери пощата', radius: 2.2 });
    W.landmarks.push({ id: 'home', name: 'Твоят дом', x: -84, z: -28 });
  }

  /* ---------- Парк ---------- */
  function park(c, r) {
    const B = G.Build, L = lot(c, r);
    B.box(L.x2 - L.x1, 0.04, 3, L.cx, 0.15, L.cz, PALETTE.path);
    B.box(3, 0.04, L.z2 - L.z1, L.cx, 0.15, L.cz, PALETTE.path);
    B.fountain(L.cx, L.cz);
    [[0, -6.5], [0, 6.5], [-6.5, 0], [6.5, 0]].forEach(([dx, dz]) => B.bench(L.cx + dx, L.cz + dz, dx === 0 ? 0 : Math.PI / 2));
    for (let i = 0; i < 16; i++) {
      const x = rnd(L.x1 + 3, L.x2 - 3), z = rnd(L.z1 + 3, L.z2 - 3);
      if (Math.abs(x - L.cx) < 3.5 || Math.abs(z - L.cz) < 3.5 || Math.hypot(x - L.cx, z - L.cz) < 6) continue;
      B.tree(x, z, rnd(0.9, 1.4), W._treeBag);
    }
    for (let i = 0; i < 6; i++) { const x = rnd(L.x1 + 4, L.x2 - 4), z = rnd(L.z1 + 4, L.z2 - 4); B.box(1.2, 0.12, 1.2, x, 0.15, z, pick(['#e06a8a', '#f0c030', '#f0f0f0'])); }
    B.bin(L.cx - 3, L.cz + 8); B.bin(L.cx + 3, L.cz - 8);
    // щандът на Мартин
    B.van(-3.7, -40, Math.PI / 2, '#e9e4d8');
    B.table(-9.5, -44, 0);
    B.box(0.5, 0.4, 0.5, -10, 1.03, -44, '#f7d13e'); B.box(0.5, 0.4, 0.5, -9.3, 1.03, -44.3, '#3fbf6a');
    for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) W.walkPoints.push([L.cx + dx, L.cz + dz]);
    for (let t = -16; t <= 16; t += 4) { W.walkPoints.push([L.cx + t, L.cz]); W.walkPoints.push([L.cx, L.cz + t]); }
    W.landmarks.push({ id: 'park', name: 'Парк', x: L.cx, z: L.cz });
  }

  /* ---------- Център ---------- */
  function dt(c, r) {
    const B = G.Build, L = lot(c, r);
    if (c === 3 && r === 1) { // алейта на Теди
      B.shopBuilding(74, L.cz - 2, 16, 28, 3, '#9a4a3a', { awning: '#2f5a9a' });
      B.shopBuilding(94, L.cz - 2, 16, 28, 2, '#b8a888', { awning: '#b53a3a' });
      B.box(0.7, 0.6, 0.7, 83.2, 0.15, -20, '#8a6a45'); B.box(0.7, 0.6, 0.7, 84.6, 0.15, -19.4, '#8a6a45'); B.box(0.7, 0.6, 0.7, 83.9, 0.75, -19.8, '#6f5a3a');
      B.bin(84.8, -14); B.box(1.1, 2, 0.6, 82.6, 0.15, -30, '#2b2f36');
      W.landmarks.push({ id: 'alley', name: 'Алеята', x: 84, z: -22 });
      return;
    }
    const split = Math.random() < 0.5;
    if (split) {
      B.shopBuilding(L.cx - 9.5, L.cz, 17, 30, 2 + ((Math.random() * 2) | 0), pick(PALETTE.brick), { awning: pick(PALETTE.awning) });
      B.shopBuilding(L.cx + 9.5, L.cz, 17, 30, 2 + ((Math.random() * 3) | 0), pick(PALETTE.brick), { awning: pick(PALETTE.awning) });
    } else {
      B.shopBuilding(L.cx, L.cz - 9.5, 34, 19, 2 + ((Math.random() * 3) | 0), pick(PALETTE.brick), { awning: pick(PALETTE.awning) });
      B.shopBuilding(L.cx - 9, L.cz + 10, 15, 16, 1 + ((Math.random() * 2) | 0), pick(PALETTE.brick), { awning: pick(PALETTE.awning) });
      B.shopBuilding(L.cx + 9, L.cz + 10, 15, 16, 1 + ((Math.random() * 2) | 0), pick(PALETTE.brick), { awning: pick(PALETTE.awning) });
    }
    B.tree(L.x1 + 1.5, L.z2 - 1.5, 0.8, W._treeBag); B.tree(L.x2 - 1.5, L.z2 - 1.5, 0.8, W._treeBag);
    B.hydrant(L.x1 + 1.5, L.z1 + 1.5);
    // паркирани коли по юг, до бордюра
    for (let k = 0; k < 2; k++) B.car(L.x1 + 10 + k * 16, L.z2 + 11.7, 0, pick(PALETTE.cars));
  }

  /* ---------- Промишлена зона ---------- */
  function ind(c, r) {
    const B = G.Build, L = lot(c, r);
    if (c === 3 && r === 2) {
      B.warehouse(84, 20, 34, 18, '#7f8a94', { sign: '#e0b030' });
      B.container(70, 38, 0, pick(PALETTE.containers)); B.container(70, 41, 0, pick(PALETTE.containers)); B.container(70, 41, 0, pick(PALETTE.containers), 2.75);
      B.container(76, 40, Math.PI / 2, pick(PALETTE.containers));
      // ъгълът на Д-р Петров
      B.box(3, 2.2, 3, 96, 0.15, 40, '#2f3a48', { col: true }); B.box(3.4, 0.2, 3.4, 96, 2.35, 40, '#4a5a6a');
      B.table(70, 36.5, 0); B.box(0.4, 0.5, 0.4, 70.4, 1.03, 36.5, '#4aa3d8'); B.box(0.3, 0.3, 0.3, 69.6, 1.03, 36.4, '#f08a1d');
      B.box(1, 1, 1, 68.5, 0.15, 38, '#8a6a45', { col: true }); B.box(1, 1, 1, 68.6, 1.15, 38.1, '#7a5a36');
      B.car(98, 36, Math.PI / 2, '#2b2b2b');
      W.landmarks.push({ id: 'petrov', name: 'Зад склада', x: 70, z: 38 });
    } else {
      B.warehouse(28, 80, 30, 16, '#8a7a6a', { sign: '#4aa3d8' });
      for (let i = 0; i < 3; i++) { B.container(16 + i * 6.5, 98, 0, pick(PALETTE.containers)); B.container(16 + i * 6.5, 101, 0, pick(PALETTE.containers)); }
      B.container(44, 92, Math.PI / 2, pick(PALETTE.containers)); B.container(44, 92, Math.PI / 2, pick(PALETTE.containers), 2.75);
      B.car(12, 70, 0, '#d9d9d9');
      for (let k = 0; k < 3; k++) B.bin(14 + k * 12, 66);
    }
    for (let k = 0; k < 2; k++) B.tree(L.x1 + 3 + k * 34, L.z1 + 3, 0.9, W._treeBag);
  }

  /* ---------- Паркинг със закусвалня ---------- */
  function parking(c, r) {
    const B = G.Build, L = lot(c, r);
    B.shopBuilding(L.cx - 2, L.z1 + 7, 22, 12, 1, '#e8d8b0', { awning: '#d9a020', sign: '#d8302a' });
    for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) {
      const x = L.x1 + 5 + i * 6, z = L.z1 + 20 + row * 14;
      B.box(0.12, 0.02, 5, x - 2.5, 0.19, z, '#d9d9d0'); B.box(0.12, 0.02, 5, x + 2.5, 0.19, z, '#d9d9d0');
      if (Math.random() < 0.7) B.car(x, z, Math.PI / 2, pick(PALETTE.cars));
    }
    for (let i = 0; i < 6; i++) W.walkPoints.push([L.x1 + 5 + i * 6, L.z1 + 27]);
    B.bin(L.x1 + 2, L.z1 + 16); B.tree(L.x2 - 3, L.z2 - 3, 1, W._treeBag); B.tree(L.x1 + 3, L.z2 - 3, 1, W._treeBag);
    W.landmarks.push({ id: 'parking', name: 'Паркингът', x: L.cx, z: L.cz });
  }

  /* ---------- Фабрика ---------- */
  function factory(c, r) {
    const B = G.Build, L = lot(c, r);
    B.box(34, 12, 24, L.cx, 0.15, L.z1 + 13, '#6a6f78', { col: true });
    B.box(34.6, 0.6, 24.6, L.cx, 12.15, L.z1 + 13, '#4a4f57');
    for (let i = 0; i < 5; i++) B.box(3, 1.4, 3, L.cx - 12 + i * 6, 12.75, L.z1 + 13, '#8a8f98');
    for (let i = 0; i < 6; i++) B.window(L.cx - 12 + i * 5, 8, L.z1 + 25.1, 1.8, 1.4, 0, 0.3);
    B.box(8, 7, 0.3, L.cx, 0.15, L.z1 + 25.1, '#2b2f36');
    B.smokestack(L.cx - 12, L.z1 + 4, 30); B.smokestack(L.cx + 12, L.z1 + 4, 26);
    B.box(0.6, 0.6, 20, L.cx, 3.5, L.z1 + 4, '#8a8f98');
    B.container(L.x1 + 4, L.z2 - 4, 0, pick(PALETTE.containers));
    B.car(L.x1 + 4, L.z1 + 30, 0, '#b53a3a');
    W.landmarks.push({ id: 'factory', name: 'Фабриката', x: L.cx, z: L.z1 + 13 });
  }

  /* ---------- Пристанище ---------- */
  function docks() {
    const B = G.Build;
    // кей
    B.box(300, 0.15, 34, 0, 0, 134, '#9a958a');
    B.platform(-150, 117, 150, 151, 0.15);
    for (let x = -140; x <= 140; x += 8) B.box(0.4, 0.8, 0.4, x, 0.15, 150, '#5a5248');
    for (let x = -130; x <= 130; x += 26) B.lamp(x, 124, Math.PI, W._lampBag);
    for (let x = -146; x < 146; x += 6) W.walkPoints.push([x, 146]); // крайната част на кея
    for (const px of [-40, 10, 40, 90]) { B.pier(px, 167, 5, 34); W.piers.push({ x: px, z: 167 }); }
    // складове и контейнери на кея
    B.warehouse(-96, 132, 30, 16, '#7a8a8f', { sign: '#e0b030' });
    B.warehouse(110, 132, 24, 14, '#8a7f6f', { sign: '#4aa3d8' });
    for (let i = 0; i < 4; i++) { B.container(-60 + i * 7, 124, 0, pick(PALETTE.containers)); }
    B.container(-53, 124, 0, pick(PALETTE.containers), 2.75);
    for (let i = 0; i < 3; i++) B.box(1.2, 1.2, 1.2, 30 + i * 1.6, 0.15, 140, '#8a6a45', { col: true });
    for (let i = 0; i < 3; i++) B.box(1.2, 1.2, 1.2, 31 + i * 1.6, 1.35, 140, '#7a5a36');
    B.van(60, 128, 0, '#ffffff'); B.car(-20, 128, Math.PI / 2, '#2f5a9a');
    // кран на кея
    B.box(2.2, 22, 2.2, -20, 0.15, 146, '#d9a020', { col: true });
    B.box(2.6, 0.6, 2.6, -20, 22.15, 146, '#8a6a10');
    B.box(1.2, 1.2, 26, -20, 20, 146 - 11, '#d9a020');
    B.box(0.3, 8, 0.3, -20, 12, 146 - 22, '#333');
    B.box(1.4, 1.2, 1.4, -20, 11, 146 - 22, '#555');
    B.box(2.6, 2, 2.6, -24, 0.15, 146, '#8a8f98', { col: true });
    // котви (боларди) по ръба на кея
    for (let x = -140; x <= 140; x += 20) { B.cyl(0.3, 0.35, 0.7, 8, x, 0.15, 149, '#3a3f46'); }
    // лодки
    boat(12, 180, '#d9d9d9'); boat(-38, 182, '#b53a3a'); boat(88, 186, '#2f5a9a');
    // товарен кораб
    B.box(34, 6, 12, 40, -1, 250, '#2f3a48'); B.box(30, 2.2, 10, 40, 5, 250, '#b5462f'); B.box(30, 2.2, 10, 40, 7.2, 250, '#2f6fa8');
    B.box(8, 10, 9, 54, 5, 250, '#e9e4d8'); B.box(8.2, 1.2, 9.2, 54, 13, 250, '#2b3a4a');
    for (let i = 0; i < 4; i++) B.container(26 + i * 6.5, 250, 0, pick(PALETTE.containers), 5);
    W.landmarks.push({ id: 'docks', name: 'Пристанището', x: 40, z: 134 });
    W.landmarks.push({ id: 'victor', name: 'Кей 3', x: 40, z: 138 });
  }
  function boat(x, z, color) {
    const B = G.Build;
    B.box(4.5, 1.1, 2, x, -0.4, z, color); B.box(1.6, 0.9, 1.7, x - 0.8, 0.7, z, '#f1ece2'); B.box(0.15, 2.2, 0.15, x + 1.6, 0.7, z, '#5a5248');
  }

  /* ---------- Окраини ---------- */
  function outskirts() {
    const B = G.Build, R = W.R;
    for (let i = 0; i < 90; i++) {
      const side = (Math.random() * 3) | 0;
      let x, z;
      if (side === 0) { x = rnd(-220, 220); z = rnd(-220, -160); }
      else if (side === 1) { x = rnd(-230, -160); z = rnd(-160, 140); }
      else { x = rnd(160, 230); z = rnd(-160, 140); }
      if (Math.random() < 0.45) B.pine(x, z, rnd(1.0, 1.8), W._treeBag); else B.tree(x, z, rnd(0.9, 1.8), W._treeBag);
    }
    // ниски хълмове на север
    for (let i = 0; i < 6; i++) B.sphere(rnd(30, 60), -180 + i * 70, -8, -230 - rnd(0, 40), '#5f8a45', 1, 0.35);
    void R;
  }

  /* ---------- Движещи се коли ---------- */
  function movingCars(scene) {
    W.cars = [];
    const colors = ['#b53a3a', '#2f5a9a', '#d9d9d9', '#2b2b2b', '#e0b030', '#4a7a4a'];
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.65, 1.9), new THREE.MeshLambertMaterial({ color: new THREE.Color(colors[i % colors.length]).convertSRGBToLinear() }));
      body.position.y = 0.7; body.castShadow = true; g.add(body);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 1.7), new THREE.MeshLambertMaterial({ color: 0x223040 }));
      cab.position.set(0.2, 1.32, 0); cab.castShadow = true; g.add(cab);
      const light = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 1.5), new THREE.MeshBasicMaterial({ color: 0xfff3c0 }));
      light.position.set(2.1, 0.9, 0); g.add(light);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 1.5), new THREE.MeshBasicMaterial({ color: 0xff3020 }));
      tail.position.set(-2.1, 0.9, 0); g.add(tail);
      [[1.35, 0.95], [1.35, -0.95], [-1.35, 0.95], [-1.35, -0.95]].forEach(([wx, wz]) => {
        const wm = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 10), new THREE.MeshLambertMaterial({ color: 0x111111 }));
        wm.rotation.x = Math.PI / 2; wm.position.set(wx, 0.36, wz); g.add(wm);
      });
      scene.add(g);
      const axis = Math.random() < 0.5 ? 'x' : 'z', line = W.R[(Math.random() * 5) | 0] + (Math.random() < 0.5 ? -1.5 : 1.5);
      const dir = axis === 'x' ? Math.sign(line) : -Math.sign(line);   // дясно движение
      W.cars.push({ g, axis, line, dir, pos: rnd(-140, 140), speed: rnd(8, 11) });
    }
  }

  W.resetBus = function () {
    W.busGone = false; W.bus.visible = true; W.bus.position.set(W.busPos.x, 0, W.busPos.z); W.busSpeed = 0;
    if (!W.colliders.includes(W.busColliders[0])) { W.colliders.push(...W.busColliders); W.platforms.push(W.busPlatform); }
  };
  W.departBus = function () {
    if (W.busGone) return; W.busGone = true;
    W.colliders = W.colliders.filter(c => !W.busColliders.includes(c));
    W.platforms = W.platforms.filter(p => p !== W.busPlatform);
    W.busSpeed = 0;
  };
  W.updateBus = function (dt) {
    if (!W.busGone || !W.bus.visible) return;
    W.busSpeed = Math.min(14, (W.busSpeed || 0) + dt * 4);
    W.bus.position.x += W.busSpeed * dt;
    W.bus.position.y = Math.sin(performance.now() * 0.02) * 0.01;
    if (W.bus.position.x > 220) W.bus.visible = false;
  };

  W.updateCars = function (dt) {
    for (const c of W.cars) {
      c.pos += c.speed * c.dir * dt;
      if (c.pos > 150) c.pos = -150; if (c.pos < -150) c.pos = 150;
      if (c.axis === 'x') { c.g.position.set(c.pos, 0, c.line); c.g.rotation.y = c.dir > 0 ? 0 : Math.PI; }
      else { c.g.position.set(c.line, 0, c.pos); c.g.rotation.y = c.dir > 0 ? -Math.PI / 2 : Math.PI / 2; }
    }
  };

  W.updateWater = function (t) {
    const p = W.water.geometry.attributes.position, base = W.waterBase;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3], z = base[i * 3 + 2];
      p.array[i * 3 + 1] = Math.sin(x * 0.05 + t * 1.2) * 0.18 + Math.cos(z * 0.04 + t * 0.9) * 0.14;
    }
    p.needsUpdate = true;
    W.water.geometry.computeVertexNormals();
  };

  /* ---------- Нощ: лампи и прозорци ---------- */
  let lastNight = -1;
  const col = new THREE.Color();
  W.setNight = function (n) {
    if (Math.abs(n - lastNight) < 0.02) return;
    lastNight = n;
    W.lampHeadMat.emissiveIntensity = n * 1.6;
    W.poolMat.opacity = n * 0.35;
    W.coneMat.opacity = n * 0.07;
    if (G.Build.setNightGlow) G.Build.setNightGlow(n);
    const im = G.Build.windowMesh;
    if (im) {
      for (let i = 0; i < G.Build.windowMeta.length; i++) {
        const lit = G.Build.windowMeta[i];
        if (lit) col.setRGB(0.30 + 0.7 * n, 0.38 + 0.44 * n, 0.48 + 0.02 * n);
        else col.setRGB(0.30 - 0.22 * n, 0.38 - 0.3 * n, 0.48 - 0.37 * n);
        im.setColorAt(i, col);
      }
      im.instanceColor.needsUpdate = true;
    }
  };

  /* ---------- Колизии и земя ---------- */
  W.groundAt = function (x, z) {
    let y = 0;
    for (const p of W.platforms) if (x >= p.x1 && x <= p.x2 && z >= p.z1 && z <= p.z2 && p.y > y) y = p.y;
    return y;
  };
  /* Изтласква кръг с радиус r от колизиите (по оста X и Z поотделно) */
  W.collide = function (pos, r, height) {
    for (const c of W.colliders) {
      if (c.y1 > pos.y + height || c.y2 < pos.y + 0.3) continue;
      const nx = Math.max(c.x1, Math.min(pos.x, c.x2)), nz = Math.max(c.z1, Math.min(pos.z, c.z2));
      const dx = pos.x - nx, dz = pos.z - nz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-6) { const d = Math.sqrt(d2); pos.x += dx / d * (r - d); pos.z += dz / d * (r - d); }
        else {
          // вътре в кутията: изтласкваме по най-близката стена
          const l = pos.x - c.x1, rr = c.x2 - pos.x, t = pos.z - c.z1, b = c.z2 - pos.z, m = Math.min(l, rr, t, b);
          if (m === l) pos.x = c.x1 - r; else if (m === rr) pos.x = c.x2 + r; else if (m === t) pos.z = c.z1 - r; else pos.z = c.z2 + r;
        }
      }
    }
    pos.x = Math.max(-260, Math.min(260, pos.x)); pos.z = Math.max(-260, Math.min(290, pos.z));
  };
  /* Има ли стена между две точки (за NPC) */
  W.lineBlocked = function (x1, z1, x2, z2) {
    for (const c of W.colliders) {
      if (c.y1 > 1.8) continue;
      const dx = x2 - x1, dz = z2 - z1;
      let tmin = 0, tmax = 1;
      for (const [p, d, lo, hi] of [[x1, dx, c.x1, c.x2], [z1, dz, c.z1, c.z2]]) {
        if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) { tmin = 2; break; } }
        else { let t1 = (lo - p) / d, t2 = (hi - p) / d; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); }
      }
      if (tmin <= tmax && tmax >= 0 && tmin <= 1) return true;
    }
    return false;
  };

  G.World = W;
})(window.G);
