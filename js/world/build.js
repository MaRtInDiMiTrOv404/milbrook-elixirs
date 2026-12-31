/* ============================================================
   Помощници за изграждане на света: сливане на геометрия по цвят,
   инстанцирани мрежи, low-poly модели (къщи, камиони, дървета...).
   ============================================================ */
(function (G) {
  'use strict';
  const B = { buckets: new Map(), colliders: [], platforms: [], windows: [], windowMeta: [] };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
  const matCache = new Map();
  const GLOW = { '#ff3b30': 1.0, '#ffcc00': 0.7, '#35d05a': 1.0, '#ff4fa3': 0.9, '#4fd8ff': 0.9, '#ffd23f': 0.9, '#9b6cff': 0.9, '#ff7a2a': 0.9 };
  B.nightMats = [];   // материали, които светят по-силно нощем

  function matFor(color, flat, tex) {
    const key = color + (flat ? '|f' : '') + '|' + (tex || '');
    let m = matCache.get(key);
    if (!m) {
      const col = new THREE.Color(color).convertSRGBToLinear();
      if (tex) col.multiplyScalar(1.1);
      const glow = GLOW[color];
      m = new THREE.MeshStandardMaterial({ color: col, map: tex ? G.Tex.get(tex) : null, roughness: glow ? 0.5 : 0.92, metalness: 0, flatShading: !!flat });
      if (glow) { m.emissive = new THREE.Color(color).convertSRGBToLinear(); m.emissiveIntensity = 0.15; m.userData.glow = glow; B.nightMats.push(m); }
      matCache.set(key, m);
    }
    return m;
  }
  function bucket(color, flat, tex) {
    if (!tex && G.Tex) tex = G.Tex.forColor(color);
    const key = color + (flat ? '|f' : '') + '|' + (tex || '');
    let b = B.buckets.get(key);
    if (!b) { b = { color, flat, tex, geoms: [] }; B.buckets.set(key, b); }
    return b;
  }
  B.setNightGlow = function (n) { for (const m of B.nightMats) m.emissiveIntensity = 0.15 + n * m.userData.glow; };
  function place(g, x, y, z, rx, ry, rz) {
    _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e); _p.set(x, y, z);
    _m.compose(_p, _q, _s); g.applyMatrix4(_m); return g;
  }
  const isQuarter = ry => ry && Math.abs(Math.sin(ry)) > 0.7;

  /* ---------- Примитиви ---------- */
  B.box = function (w, h, d, x, y, z, color, o) {
    o = o || {};
    const g = new THREE.BoxGeometry(w, h, d);
    place(g, x, y + h / 2, z, 0, o.ry || 0, 0);
    bucket(color, o.flat).geoms.push(g);
    if (o.col) {
      const sw = isQuarter(o.ry) ? d : w, sd = isQuarter(o.ry) ? w : d;
      B.collider(x - sw / 2, z - sd / 2, x + sw / 2, z + sd / 2, y, y + h);
    }
    return g;
  };
  B.cyl = function (rt, rb, h, seg, x, y, z, color, o) {
    o = o || {};
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    const upright = !(o.rx || o.rz);
    place(g, x, upright ? y + h / 2 : y, z, o.rx || 0, o.ry || 0, o.rz || 0);
    bucket(color, o.flat).geoms.push(g);
    if (o.col) { const r = Math.max(rt, rb); B.collider(x - r, z - r, x + r, z + r, y, y + h); }
    return g;
  };
  /* Цилиндър, легнал по оста X (за колела, релси, клони) */
  B.cylX = function (r, len, x, y, z, color, seg, flat) {
    const g = new THREE.CylinderGeometry(r, r, len, seg || 8);
    place(g, x, y, z, 0, 0, Math.PI / 2);
    bucket(color, flat).geoms.push(g);
  };
  B.cylZ = function (r, len, x, y, z, color, seg, flat) {
    const g = new THREE.CylinderGeometry(r, r, len, seg || 8);
    place(g, x, y, z, Math.PI / 2, 0, 0);
    bucket(color, flat).geoms.push(g);
  };
  B.sphere = function (r, x, y, z, color, detail, sy) {
    const g = new THREE.IcosahedronGeometry(r, detail === undefined ? 1 : detail);
    if (sy) g.scale(1, sy, 1);
    place(g, x, y, z);
    bucket(color, true).geoms.push(g);
  };
  B.geo = function (g, color, flat) { bucket(color, flat).geoms.push(g); };
  B.collider = function (x1, z1, x2, z2, y1, y2) { B.colliders.push({ x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2), y1: y1 || 0, y2: y2 === undefined ? 3 : y2 }); };
  B.platform = function (x1, z1, x2, z2, y) { B.platforms.push({ x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2), y }); };

  /* Двускатен покрив с било по оста X */
  B.roof = function (w, d, h, x, y, z, color, ry) {
    const hw = w / 2, hd = d / 2;
    const A = [-hw, 0, -hd], Bv = [hw, 0, -hd], Cv = [hw, 0, hd], D = [-hw, 0, hd], E = [-hw, h, 0], F = [hw, h, 0];
    const tris = [A, F, Bv, A, E, F, Cv, E, D, Cv, F, E, D, E, A, Bv, F, Cv];
    const pos = new Float32Array(tris.length * 3);
    tris.forEach((v, i) => { pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2]; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeVertexNormals();
    place(g, x, y, z, 0, ry || 0, 0);
    bucket(color, true).geoms.push(g);
  };

  /* ---------- Прозорци (инстанцирани, светят нощем) ---------- */
  B.window = function (x, y, z, w, h, ry, litProb) {
    // рамка зад стъклото
    const fg = new THREE.BoxGeometry(w + 0.24, h + 0.24, 0.1);
    place(fg, x, y, z, 0, ry || 0, 0);
    fg.translate(-(ry ? Math.sin(ry) : 0) * 0.04, 0, -(ry ? Math.cos(ry) : 1) * 0.04);
    bucket('#2b2d33').geoms.push(fg);
    B.windows.push({ x, y, z, w, h, ry });
    B.windowMeta.push(Math.random() < (litProb === undefined ? 0.55 : litProb));
  };

  /* ---------- Инстанции (дървета, стълбове...) ---------- */
  class Bag {
    constructor(geom, material) { this.geom = geom; this.material = material; this.items = []; this.colors = []; }
    add(x, y, z, ry, sx, sy, sz, color) { this.items.push([x, y, z, ry || 0, sx || 1, sy || 1, sz || 1]); if (color) this.colors.push(color); else this.colors.push(null); }
    build(scene, shadows) {
      if (!this.items.length) return null;
      const im = new THREE.InstancedMesh(this.geom, this.material, this.items.length);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
      this.items.forEach((it, i) => {
        q.setFromEuler(new THREE.Euler(0, it[3], 0)); p.set(it[0], it[1], it[2]); s.set(it[4], it[5], it[6]);
        m.compose(p, q, s); im.setMatrixAt(i, m);
      });
      im.instanceMatrix.needsUpdate = true;
      if (this.colors.some(c => c)) {
        const col = new THREE.Color();
        this.colors.forEach((c, i) => im.setColorAt(i, c || col.set(0xffffff)));
        im.instanceColor.needsUpdate = true;
      }
      im.castShadow = shadows !== false; im.receiveShadow = true;
      scene.add(im);
      return im;
    }
  }
  B.Bag = Bag;

  /* ---------- Финализиране: сливане по цвят ---------- */
  function merge(geoms, tile) {
    let vc = 0, ic = 0;
    for (const g of geoms) { vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = tile ? new Float32Array(vc * 2) : null;
    const idx = vc > 65535 ? new Uint32Array(ic) : new Uint16Array(ic);
    let vo = 0, io = 0;
    for (const g of geoms) {
      const p = g.attributes.position, n = g.attributes.normal;
      pos.set(p.array.subarray(0, p.count * 3), vo * 3);
      if (n) nor.set(n.array.subarray(0, n.count * 3), vo * 3);
      if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[io++] = a[i] + vo; }
      else for (let i = 0; i < p.count; i++) idx[io++] = i + vo;
      vo += p.count;
    }
    if (uv) {
      // световни UV: равнината се избира по доминиращата ос на нормалата
      for (let i = 0; i < vc; i++) {
        const nx = Math.abs(nor[i * 3]), ny = Math.abs(nor[i * 3 + 1]), nz = Math.abs(nor[i * 3 + 2]);
        let u, v;
        if (ny >= nx && ny >= nz) { u = pos[i * 3]; v = pos[i * 3 + 2]; }
        else if (nx >= nz) { u = pos[i * 3 + 2]; v = pos[i * 3 + 1]; }
        else { u = pos[i * 3]; v = pos[i * 3 + 1]; }
        uv[i * 2] = u / tile; uv[i * 2 + 1] = v / tile;
      }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    return out;
  }
  B.finalize = function (scene) {
    const meshes = [];
    for (const [, b] of B.buckets) {
      if (!b.geoms.length) continue;
      const mesh = new THREE.Mesh(merge(b.geoms, b.tex ? G.Tex.tile(b.tex) : 0), matFor(b.color, b.flat, b.tex));
      mesh.castShadow = true; mesh.receiveShadow = true;
      scene.add(mesh); meshes.push(mesh);
      b.geoms.length = 0;
    }
    // Прозорци
    if (B.windows.length) {
      const g = new THREE.BoxGeometry(1, 1, 1);
      const m = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const im = new THREE.InstancedMesh(g, m, B.windows.length);
      const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
      B.windows.forEach((wd, i) => {
        q.setFromEuler(new THREE.Euler(0, wd.ry || 0, 0)); p.set(wd.x, wd.y, wd.z); s.set(wd.w, wd.h, 0.12);
        mm.compose(p, q, s); im.setMatrixAt(i, mm);
        im.setColorAt(i, col.setRGB(0.30, 0.38, 0.48));
      });
      im.instanceMatrix.needsUpdate = true;
      im.receiveShadow = false; im.castShadow = false;
      scene.add(im);
      B.windowMesh = im;
    }
    return meshes;
  };

  /* ---------- Модели ---------- */
  const B_ = B;

  B.house = function (x, z, w, d, o) {
    o = o || {};
    const wall = o.wall || '#e8dcc4', roofC = o.roof || '#8a4a3a', trim = o.trim || '#f4efe6';
    const hWall = 3.2, door = o.door || 's';
    if (o.interior) {
      // Четири стени с отвор за врата, под, за обозрим интериор
      const t = 0.25;
      B.box(w, hWall, t, x, 0, z - d / 2 + t / 2, wall, { col: true });
      B.box(w, hWall, t, x, 0, z + d / 2 - t / 2, wall, { col: true });
      B.box(t, hWall, d, x - w / 2 + t / 2, 0, z, wall, { col: true });
      B.box(t, hWall, d, x + w / 2 - t / 2, 0, z, wall, { col: true });
      const dw = 1.3, lintel = 2.2;
      if (door === 's' || door === 'n') {
        const zz = door === 's' ? z + d / 2 - t / 2 : z - d / 2 + t / 2;
        const segW = (w - dw) / 2;
        B.box(segW, hWall, t, x - dw / 2 - segW / 2, 0, zz, wall, { col: true });
        B.box(segW, hWall, t, x + dw / 2 + segW / 2, 0, zz, wall, { col: true });
        B.box(dw, hWall - lintel, t, x, lintel, zz, wall);
        B.box(dw + 0.3, 0.12, t + 0.3, x, lintel, zz, trim);
        // отвор за прозорци на другата страна
      } else {
        const xx = door === 'e' ? x + w / 2 - t / 2 : x - w / 2 + t / 2;
        const segD = (d - dw) / 2;
        B.box(t, hWall, segD, xx, 0, z - dw / 2 - segD / 2, wall, { col: true });
        B.box(t, hWall, segD, xx, 0, z + dw / 2 + segD / 2, wall, { col: true });
        B.box(t, hWall - lintel, dw, xx, lintel, z, wall);
        B.box(t + 0.3, 0.12, dw + 0.3, xx, lintel, z, trim);
      }
      B.box(w - 2 * t, 0.06, d - 2 * t, x, 0.15, z, o.floor || '#9c7a52'); // под
      // таван
      B.box(w - 2 * t, 0.1, d - 2 * t, x, hWall - 0.1, z, '#f1ece2');
      B.platform(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0.21);
    } else {
      B.box(w, hWall, d, x, 0, z, wall, { col: true });
    }
    B.roof(w + 0.8, d + 0.8, 2.4, x, hWall, z, roofC);
    B.box(0.9, 1.8, 0.9, x + w / 2 - 1.2, hWall + 0.6, z - d / 4, '#7a5a4a'); // комин
    // врата и прозорци
    const doorC = '#5a3b26';
    const off = 0.14;
    if (!o.interior) {
      if (door === 's') B.box(1.3, 2.2, 0.12, x, 0, z + d / 2 + off, doorC);
      if (door === 'n') B.box(1.3, 2.2, 0.12, x, 0, z - d / 2 - off, doorC);
      if (door === 'e') B.box(0.12, 2.2, 1.3, x + w / 2 + off, 0, z, doorC);
      if (door === 'w') B.box(0.12, 2.2, 1.3, x - w / 2 - off, 0, z, doorC);
    }
    // саксии с цветя под прозорците
    B.box(1.5, 0.28, 0.4, x, 0.92, z + d / 2 + 0.25, '#7a5a3a'); B.sphere(0.3, x - 0.4, 1.25, z + d / 2 + 0.25, '#e06a8a', 0); B.sphere(0.28, x + 0.4, 1.22, z + d / 2 + 0.25, '#f0c030', 0);
    // стъпало
    if (door === 's') B.box(1.8, 0.18, 0.9, x, 0, z + d / 2 + 0.5, '#b9b3a6');
    if (door === 'n') B.box(1.8, 0.18, 0.9, x, 0, z - d / 2 - 0.5, '#b9b3a6');
    if (door === 'e') B.box(0.9, 0.18, 1.8, x + w / 2 + 0.5, 0, z, '#b9b3a6');
    if (door === 'w') B.box(0.9, 0.18, 1.8, x - w / 2 - 0.5, 0, z, '#b9b3a6');
    // прозорци — по стените без вратата + два до вратата
    const wy = 1.6;
    if (door !== 'n') B.window(x, wy, z - d / 2 - off, 1.6, 1.2, 0);
    if (door !== 's') B.window(x, wy, z + d / 2 + off, 1.6, 1.2, 0);
    if (door !== 'w') B.window(x - w / 2 - off, wy, z, 1.3, 1.2, Math.PI / 2);
    if (door !== 'e') B.window(x + w / 2 + off, wy, z, 1.3, 1.2, Math.PI / 2);
    if (door === 's' || door === 'n') {
      const zz = (door === 's' ? z + d / 2 : z - d / 2) + (door === 's' ? off : -off);
      B.window(x - w / 2 + 1.6, wy, zz, 1.2, 1.2, 0);
      B.window(x + w / 2 - 1.6, wy, zz, 1.2, 1.2, 0);
    } else {
      const xx = (door === 'e' ? x + w / 2 : x - w / 2) + (door === 'e' ? off : -off);
      B.window(xx, wy, z - d / 2 + 1.5, 1.2, 1.2, Math.PI / 2);
      B.window(xx, wy, z + d / 2 - 1.5, 1.2, 1.2, Math.PI / 2);
    }
    if (o.porch) {
      const pz = door === 's' ? z + d / 2 + 1.1 : z - d / 2 - 1.1;
      B.box(w * 0.6, 0.2, 1.8, x, 0, pz, '#c7b89c');
      B.box(w * 0.6 + 0.4, 0.15, 2.2, x, 2.6, pz, roofC);
      B.box(0.15, 2.6, 0.15, x - w * 0.3, 0, pz + 0.8, trim);
      B.box(0.15, 2.6, 0.15, x + w * 0.3, 0, pz + 0.8, trim);
    }
  };

  B.shopBuilding = function (x, z, w, d, floors, wall, o) {
    o = o || {};
    const h = floors * 3.2 + 0.6;
    B.box(w, h, d, x, 0, z, wall, { col: true });
    B.box(w + 0.5, 0.5, d + 0.5, x, h, z, o.trim || '#3b3f47');           // корниз
    B.box(w * 0.3, 1.4, d * 0.3, x + w * 0.2, h + 0.5, z - d * 0.2, '#8a8f98'); // климатик на покрива
    // приземен етаж: витрина и врата откъм юг (към пътя)
    const front = o.front || 's';
    const fz = front === 's' ? z + d / 2 + 0.08 : z - d / 2 - 0.08, sgn = front === 's' ? 1 : -1;
    B.box(w * 0.8, 2.4, 0.16, x, 0.3, fz, '#2f3a48');
    B.box(1.3, 2.4, 0.2, x - w * 0.3, 0.3, fz + sgn * 0.02, '#1f2630');
    for (let ai = 0; ai < 8; ai++) B.box(w * 0.9 / 8, 0.2, 1.6, x - w * 0.45 + (ai + 0.5) * w * 0.9 / 8, 2.9, fz + sgn * 0.8, ai % 2 ? '#f4efe6' : (o.awning || '#b53a3a')); // раиран навес
    B.box(w * 0.7, 0.7, 0.3, x, 3.2, fz + sgn * 0.2, o.sign || '#ffd23f');         // светеща табела
    // прозорци на горните етажи
    const nx = Math.max(1, Math.floor((w - 2) / 2.6)), nz = Math.max(1, Math.floor((d - 2) / 2.6));
    for (let f = 1; f < floors; f++) {
      const wy = f * 3.2 + 1.7;
      for (let i = 0; i < nx; i++) {
        const wx = x - (nx - 1) * 1.3 + i * 2.6;
        B.window(wx, wy, z + d / 2 + 0.08, 1.4, 1.7, 0);
        B.window(wx, wy, z - d / 2 - 0.08, 1.4, 1.7, 0);
      }
      for (let i = 0; i < nz; i++) {
        const wz = z - (nz - 1) * 1.3 + i * 2.6;
        B.window(x + w / 2 + 0.08, wy, wz, 1.4, 1.7, Math.PI / 2);
        B.window(x - w / 2 - 0.08, wy, wz, 1.4, 1.7, Math.PI / 2);
      }
    }
  };

  B.warehouse = function (x, z, w, d, wall, o) {
    o = o || {};
    const h = 9;
    B.box(w, h, d, x, 0, z, wall, { col: true });
    B.box(w + 0.6, 0.6, d + 0.6, x, h, z, o.roof || '#4a4f57');
    B.box(w + 0.6, 0.6, d + 0.6, x, h + 0.6, z, o.roof || '#4a4f57');
    const fz = z + d / 2 + 0.08;
    B.box(7, 6, 0.2, x - w * 0.25, 0, fz, '#2b2f36');     // голяма врата
    B.box(7.4, 0.4, 0.3, x - w * 0.25, 6, fz, '#8a8f98');
    B.box(1.4, 2.3, 0.2, x + w * 0.3, 0, fz, '#3a3f48');     // служебна врата
    B.box(w * 0.6, 1.2, 0.3, x, 7.2, fz, o.sign || '#e0b030');
    for (let i = 0; i < Math.floor(w / 4); i++) B.window(x - w / 2 + 2 + i * 4, 6, z - d / 2 - 0.08, 1.6, 1.0, 0, 0.3);
  };

  B.container = function (x, z, ry, color, y) {
    y = y || 0.15;
    const w = 6, d = 2.4, h = 2.6;
    B.box(w, h, d, x, y, z, color, { ry, col: y < 1 });
    B.box(w + 0.1, 0.12, d + 0.1, x, y + h - 0.12, z, '#2b2b2b', { ry });
    B.box(0.1, h * 0.8, 0.3, x, y + 0.2, z, '#2b2b2b', { ry });
  };

  B.tree = function (x, z, s, bag) {
    s = s || 1;
    const c = bag.canopyColors[(Math.random() * bag.canopyColors.length) | 0], a = Math.random() * 6.28;
    bag.trunk.add(x, 0.15 + 1.1 * s, z, 0, 1, s, 1);
    bag.canopy.add(x, 0.15 + 2.7 * s, z, a, s * 1.05, s * 0.95, s * 1.05, c);
    bag.canopy.add(x + Math.cos(a) * 0.9 * s, 0.15 + 2.2 * s, z + Math.sin(a) * 0.9 * s, a + 1, s * 0.7, s * 0.6, s * 0.7, c);
    bag.canopy.add(x - Math.cos(a) * 0.8 * s, 0.15 + 3.1 * s, z - Math.sin(a) * 0.8 * s, a + 2, s * 0.65, s * 0.55, s * 0.65, c);
    B.collider(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, 3);
  };
  B.pine = function (x, z, s, bag) {
    s = s || 1;
    bag.trunk.add(x, 0.15 + 0.9 * s, z, 0, 1, s * 0.8, 1);
    for (let i = 0; i < 3; i++) bag.pine.add(x, 0.15 + (1.6 + i * 1.25) * s, z, 0, s * (1.5 - i * 0.38), s * (1.9 - i * 0.3), s * (1.5 - i * 0.38), bag.pineColors[(Math.random() * bag.pineColors.length) | 0]);
    B.collider(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, 3);
  };
  B.trafficLight = function (x, z, ry) {
    B.cyl(0.08, 0.1, 4.6, 6, x, 0.15, z, '#3a3f46');
    B.box(0.12, 0.12, 3.2, x, 4.6, z, '#3a3f46', { ry });
    const hx = x + Math.sin(ry) * 1.5, hz = z + Math.cos(ry) * 1.5;
    B.box(0.4, 1.15, 0.4, hx, 3.6, hz, '#22252a');
    B.box(0.22, 0.22, 0.1, hx, 4.35, hz + Math.cos(ry) * 0.2, '#ff3b30', { ry });
    B.box(0.22, 0.22, 0.1, hx, 3.98, hz + Math.cos(ry) * 0.2, '#ffcc00', { ry });
    B.box(0.22, 0.22, 0.1, hx, 3.61, hz + Math.cos(ry) * 0.2, '#35d05a', { ry });
    B.collider(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 0, 4);
  };
  B.manhole = function (x, z) { const g = new THREE.CircleGeometry(0.5, 14); g.rotateX(-Math.PI / 2); place(g, x, 0.065, z); bucket('#2a2c30').geoms.push(g); };

  B.lamp = function (x, z, ry, bag) {
    bag.pole.add(x, 0.15 + 2.75, z);
    bag.head.add(x, 0.15 + 5.6, z, ry);
    bag.pool.add(x, 0.2, z, 0, 1, 1, 1);
  };

  B.fenceLine = function (x1, z1, x2, z2, color, gate) {
    // само успоредни на осите
    const len = Math.abs(x2 - x1) + Math.abs(z2 - z1);
    const n = Math.max(1, Math.round(len / 2.5));
    for (let i = 0; i <= n; i++) {
      const t = i / n, px = x1 + (x2 - x1) * t, pz = z1 + (z2 - z1) * t;
      B.box(0.14, 1.3, 0.14, px, 0.15, pz, color);
    }
    const horiz = Math.abs(x2 - x1) > 0.01;
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    B.box(horiz ? len : 0.08, 0.1, horiz ? 0.08 : len, cx, 0.75, cz, color);
    B.box(horiz ? len : 0.08, 0.1, horiz ? 0.08 : len, cx, 1.15, cz, color);
    if (!gate) B.collider(Math.min(x1, x2) - 0.1, Math.min(z1, z2) - 0.1, Math.max(x1, x2) + 0.1, Math.max(z1, z2) + 0.1, 0, 1.4);
    else { // пората в средата — оставяме 4 м отвор
      const half = len / 2;
      if (horiz) { B.collider(x1, z1 - 0.1, cx - 2, z1 + 0.1, 0, 1.4); B.collider(cx + 2, z1 - 0.1, x2, z1 + 0.1, 0, 1.4); }
      else { B.collider(x1 - 0.1, z1, x1 + 0.1, cz - 2, 0, 1.4); B.collider(x1 - 0.1, cz + 2, x1 + 0.1, z2, 0, 1.4); }
      void half;
    }
  };

  B.car = function (x, z, ry, color, o) {
    o = o || {};
    const y = o.y || 0, q = isQuarter(ry), dx = q ? 0 : 1, dz = q ? 1 : 0;
    // корпус от профилна форма (капак, предно стъкло, покрив, багажник)
    const shape = new THREE.Shape();
    shape.moveTo(-2.1, 0.35); shape.lineTo(-2.1, 0.82); shape.lineTo(-1.45, 0.9); shape.lineTo(-0.95, 1.38);
    shape.lineTo(0.55, 1.42); shape.lineTo(1.1, 0.95); shape.lineTo(2.1, 0.82); shape.lineTo(2.1, 0.35); shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 1.86, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 });
    g.translate(0, y, -0.93);
    place(g, x, 0, z, 0, ry, 0);
    bucket(color, true).geoms.push(g);
    // стъкла
    const glass = '#232c38';
    B.box(0.08, 0.62, 1.7, x + 0.83 * dx, y + 1.1, z + 0.83 * dz, glass, { ry, rz: 0, flat: true });
    B.box(0.08, 0.6, 1.7, x - 1.2 * dx, y + 1.1, z - 1.2 * dz, glass, { ry });
    B.box(1.45, 0.42, 1.92, x - 0.2 * dx, y + 1.0, z - 0.2 * dz, glass, { ry });
    // броня и решетка
    B.box(0.14, 0.3, 1.95, x + 2.12 * dx, y + 0.38, z + 2.12 * dz, '#2a2d33', { ry });
    B.box(0.14, 0.3, 1.95, x - 2.12 * dx, y + 0.38, z - 2.12 * dz, '#2a2d33', { ry });
    B.box(0.06, 0.22, 1.1, x + 2.13 * dx, y + 0.6, z + 2.13 * dz, '#3a3d44', { ry });
    // колела с джанти
    const ox = q ? 0.98 : 1.32, oz = q ? 1.32 : 0.98;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
      const wx = x + sx * ox, wz = z + sz * oz;
      if (q) { B.cylZ(0.37, 0.3, wx, y + 0.37, wz, '#161616', 12); B.cylZ(0.18, 0.32, wx, y + 0.37, wz, '#9aa0a8', 8); }
      else { B.cylX(0.37, 0.3, wx, y + 0.37, wz, '#161616', 12); B.cylX(0.18, 0.32, wx, y + 0.37, wz, '#9aa0a8', 8); }
    });
    // фарове (отпред +) и стопове (отзад −)
    const fx = q ? 0 : 2.14, fz = q ? 2.14 : 0, lx = q ? 0.14 : 0.1, lz = q ? 0.1 : 0.14;
    [[-0.6], [0.6]].forEach(([w]) => B.box(lx, 0.18, lz, x + fx + (q ? w : 0), y + 0.68, z + fz + (q ? 0 : w), '#fff3c0', { ry }));
    [[-0.6], [0.6]].forEach(([w]) => B.box(lx, 0.18, lz, x - fx + (q ? w : 0), y + 0.68, z - fz + (q ? 0 : w), '#ff3b30', { ry }));
    if (o.col !== false) {
      const sw = q ? 2.0 : 4.4, sd = q ? 4.4 : 2.0;
      B.collider(x - sw / 2, z - sd / 2, x + sw / 2, z + sd / 2, y, y + 1.6);
    }
  };

  B.van = function (x, z, ry, color) {
    const q = isQuarter(ry), dx = q ? 0 : 1, dz = q ? 1 : 0;
    B.box(5, 2.1, 2.1, x, 0.4, z, color, { ry });
    B.box(1.6, 0.9, 2.0, x + 1.7 * dx, 0.9, z + 1.7 * dz, '#2b3a4a', { ry });
    B.box(5.1, 0.2, 2.1, x, 1.3, z, '#c9a23a', { ry });
    const ox = q ? 1.05 : 1.6, oz = q ? 1.6 : 1.05;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
      if (q) B.cylZ(0.4, 0.32, x + sx * ox, 0.4, z + sz * oz, '#1a1a1a', 10);
      else B.cylX(0.4, 0.32, x + sx * ox, 0.4, z + sz * oz, '#1a1a1a', 10);
    });
    const sw = q ? 2.1 : 5.1, sd = q ? 5.1 : 2.1;
    B.collider(x - sw / 2, z - sd / 2, x + sw / 2, z + sd / 2, 0, 2.5);
  };

  B.bench = function (x, z, ry) {
    B.box(1.8, 0.08, 0.5, x, 0.6, z, '#8a5a36', { ry });
    B.box(1.8, 0.5, 0.08, x, 0.75, z + (isQuarter(ry) ? 0 : 0.25), '#8a5a36', { ry });
    B.box(0.1, 0.6, 0.5, x - 0.8, 0, z, '#3a3a3a', { ry });
    B.box(0.1, 0.6, 0.5, x + 0.8, 0, z, '#3a3a3a', { ry });
    B.collider(x - 0.9, z - 0.4, x + 0.9, z + 0.4, 0, 1.2);
  };
  B.bin = function (x, z) {
    B.cyl(0.36, 0.3, 0.95, 8, x, 0.15, z, '#2f5a3a');
    B.cyl(0.4, 0.4, 0.1, 8, x, 1.1, z, '#222');
    B.collider(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 0, 1.2);
  };
  B.hydrant = function (x, z) {
    B.cyl(0.17, 0.2, 0.75, 8, x, 0.15, z, '#d8302a');
    B.sphere(0.2, x, 1.0, z, '#d8302a', 0);
    B.collider(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 0, 1);
  };
  B.mailbox = function (x, z) {
    B.box(0.12, 1.1, 0.12, x, 0.15, z, '#5a4030');
    B.box(0.55, 0.4, 0.35, x, 1.25, z, '#2d5fb8');
    B.box(0.08, 0.3, 0.05, x + 0.3, 1.35, z, '#e03030');
    B.collider(x - 0.3, z - 0.2, x + 0.3, z + 0.2, 0, 1.7);
  };
  B.fountain = function (x, z) {
    B.cyl(3.2, 3.4, 0.7, 16, x, 0.15, z, '#b8b2a4');
    B.cyl(2.8, 2.8, 0.3, 16, x, 0.55, z, '#4aa3d8');
    B.cyl(0.45, 0.6, 1.6, 10, x, 0.6, z, '#b8b2a4');
    B.cyl(1.1, 0.9, 0.3, 12, x, 2.1, z, '#b8b2a4');
    B.cyl(0.9, 0.9, 0.1, 12, x, 2.35, z, '#4aa3d8');
    B.collider(x - 3.2, z - 3.2, x + 3.2, z + 3.2, 0, 2.6);
  };
  B.smokestack = function (x, z, h) {
    B.cyl(1.3, 1.8, h, 12, x, 0, z, '#8a5a4a', { col: true });
    B.cyl(1.5, 1.4, 1.2, 12, x, h, z, '#5a4a44');
  };
  B.pier = function (x, z, w, len) {
    B.box(w, 0.35, len, x, 0.35, z, '#8a6a45');
    for (let i = 0; i <= Math.floor(len / 4); i++) {
      const pz = z - len / 2 + i * 4;
      B.cyl(0.18, 0.18, 2.4, 6, x - w / 2 + 0.3, -0.9, pz, '#5a4530');
      B.cyl(0.18, 0.18, 2.4, 6, x + w / 2 - 0.3, -0.9, pz, '#5a4530');
    }
    B.platform(x - w / 2, z - len / 2, x + w / 2, z + len / 2, 0.7);
  };

  /* Мебели и уреди (в бункерите, без колизии освен ако е указано) */
  B.mixer = function (x, z, ry) {
    B.box(1.6, 0.9, 1.0, x, 0.15, z, '#5a5f68', { ry, col: true });
    B.box(0.3, 0.5, 0.3, x, 1.7, z, '#3a3f48', { ry });
    B.box(1.2, 0.08, 0.5, x, 1.2, z + (isQuarter(ry) ? 0 : 0.45), '#2b2f36', { ry });
  };
  B.rack = function (x, z, ry) {
    B.box(2.4, 2.2, 0.6, x, 0.15, z, '#8a6a45', { ry, col: true });
    B.box(2.5, 0.08, 0.7, x, 0.9, z, '#5a4530', { ry });
    B.box(2.5, 0.08, 0.7, x, 1.6, z, '#5a4530', { ry });
    B.box(0.4, 0.4, 0.4, x - 0.7, 0.98, z, '#c9a23a', { ry });
    B.box(0.4, 0.4, 0.4, x + 0.6, 1.68, z, '#4aa3d8', { ry });
  };
  B.bed = function (x, z, ry) {
    B.box(1.6, 0.45, 2.3, x, 0.15, z, '#6b4a2e', { ry, col: true });
    B.box(1.5, 0.25, 2.1, x, 0.6, z, '#f1ece2', { ry });
    B.box(1.5, 0.15, 0.6, x, 0.85, z + (isQuarter(ry) ? 0 : -0.7), '#e63946', { ry });
    B.box(1.5, 0.12, 0.5, x, 0.85, z + (isQuarter(ry) ? -0.7 : 0.7), '#ffffff', { ry });
    B.box(1.6, 0.9, 0.12, x, 0.15, z - (isQuarter(ry) ? 0 : 1.15), '#5a3b26', { ry });
  };
  B.sofa = function (x, z, ry) {
    B.box(2.0, 0.5, 0.9, x, 0.15, z, '#3a5a8a', { ry, col: true });
    B.box(2.0, 0.5, 0.25, x, 0.65, z - (isQuarter(ry) ? 0 : 0.33), '#3a5a8a', { ry });
    B.box(0.25, 0.5, 0.9, x - 0.9, 0.65, z, '#3a5a8a', { ry });
    B.box(0.25, 0.5, 0.9, x + 0.9, 0.65, z, '#3a5a8a', { ry });
  };
  B.tv = function (x, z, ry) {
    B.box(1.2, 0.6, 0.5, x, 0.15, z, '#5a4030', { ry });
    B.box(1.4, 0.85, 0.1, x, 0.75, z, '#1a1a1a', { ry });
    B.box(1.25, 0.7, 0.02, x, 0.82, z + (isQuarter(ry) ? 0 : 0.06), '#3a6aa8', { ry });
  };
  B.table = function (x, z, ry) {
    B.box(1.2, 0.08, 0.8, x, 0.95, z, '#8a6a45', { ry });
    [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]].forEach(([dx, dz]) => B.box(0.08, 0.8, 0.08, x + dx, 0.15, z + dz, '#5a4530'));
    B.collider(x - 0.6, z - 0.4, x + 0.6, z + 0.4, 0, 1.1);
  };

  /* ---------- Автобус (отделна група, за да може да потегли) ---------- */
  B.busGroup = function () {
    const g = new THREE.Group(), mats = {};
    const m = c => mats[c] || (mats[c] = new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), roughness: 0.6, metalness: 0.15 }));
    const add = (w, h, d, x, y, z, c, glass) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glass ? new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.55 }) : m(c)); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh; };
    const L = 11, Wd = 2.5, y0 = 0.42, H = 2.5;
    add(L, 0.35, Wd, 0, y0 - 0.175, 0, '#2a2d33');                       // под и шаси
    add(L, H, 0.12, 0, y0 + H / 2, -Wd / 2 + 0.06, '#e9e4d8');             // лява стена
    add(6.5, H, 0.12, -2.25, y0 + H / 2, Wd / 2 - 0.06, '#e9e4d8');       // дясна стена (зад вратата)
    add(3.2, H, 0.12, 3.9, y0 + H / 2, Wd / 2 - 0.06, '#e9e4d8');          // дясна стена (пред вратата)
    add(1.3, H - 1.0, 0.12, 1.65, y0 + 1.0 + (H - 1.0) / 2, Wd / 2 - 0.06, '#e9e4d8'); // над вратата
    add(L, 0.14, Wd, 0, y0 + H, 0, '#d8d2c4');                             // таван
    add(0.12, H, Wd, -L / 2 + 0.06, y0 + H / 2, 0, '#e9e4d8');             // задна стена
    add(0.12, 0.9, Wd, L / 2 - 0.06, y0 + 0.45, 0, '#e9e4d8');             // предна стена долу
    add(0.12, 0.9, Wd, L / 2 - 0.06, y0 + H - 0.45, 0, '#e9e4d8');         // предна стена горе
    add(0.1, 1.0, Wd - 0.3, L / 2 - 0.06, y0 + 1.4, 0, '#232c38', true);   // предно стъкло
    add(L + 0.2, 0.28, 0.06, 0, y0 + 0.65, Wd / 2 + 0.03, '#d9a020'); add(L + 0.2, 0.28, 0.06, 0, y0 + 0.65, -Wd / 2 - 0.03, '#d9a020'); // жълти ленти по стените
    add(L - 0.3, 0.04, Wd - 0.3, 0, y0 + 0.02, 0, '#4a4e55');              // под
    // прозорци
    for (let i = 0; i < 6; i++) { add(1.3, 0.9, 0.1, -4.2 + i * 1.7, y0 + 1.75, -Wd / 2 + 0.02, '#232c38', true); if (i < 2) add(1.3, 0.9, 0.1, -4.2 + i * 1.7, y0 + 1.75, Wd / 2 - 0.02, '#232c38', true); }
    add(1.3, 0.9, 0.1, 4.4, y0 + 1.75, Wd / 2 - 0.02, '#232c38', true);
    // седалки 2+2 с пасарел
    for (let i = 0; i < 5; i++) {
      const x = -4.4 + i * 1.7;
      for (const sx of [-0.75, 0.75]) { add(0.5, 0.12, 0.9, x, y0 + 0.45, sx, '#2f6fa8'); add(0.5, 0.5, 0.12, x - 0.25, y0 + 0.72, sx, '#2f6fa8'); }
    }
    add(0.5, 0.12, 0.9, 3.9, y0 + 0.45, -0.75, '#b53a3a'); add(0.5, 0.5, 0.12, 3.65, y0 + 0.72, -0.75, '#b53a3a'); // стол на шофьора
    add(0.3, 0.3, 0.6, 4.9, y0 + 1.0, -0.75, '#22252a');                 // волан
    for (const px of [-3, 0, 3]) add(0.05, H, 0.05, px, y0 + H / 2, 0, '#d9d9d9'); // дръжки
    // колела
    for (const [wx, wz] of [[-3.6, -1.2], [-3.6, 1.2], [3.6, -1.2], [3.6, 1.2]]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 14), m('#161616')); wh.rotation.x = Math.PI / 2; wh.position.set(wx, 0.5, wz); g.add(wh); }
    add(0.2, 0.3, 0.4, L / 2 + 0.02, y0 + 0.3, 0.8, '#fff3c0'); add(0.2, 0.3, 0.4, L / 2 + 0.02, y0 + 0.3, -0.8, '#fff3c0');
    add(3, 0.5, 0.1, 0, y0 + H - 0.2, Wd / 2 + 0.02, '#d9a020');          // табел
    return g;
  };
  B.BUS_COLLIDERS = [[-5.5, -1.25, 5.5, -1.05], [-5.5, 1.05, 1.0, 1.25], [2.3, 1.05, 5.5, 1.25], [-5.5, -1.25, -5.3, 1.25], [5.3, -1.25, 5.5, 1.25]]; // относителни (x1,z1,x2,z2)

  G.Build = B;
})(window.G);
