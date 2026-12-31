/* ============================================================
   Процедурни текстури (canvas) в сиви тонове — оцветяват се от
   материала. UV-тата са в световни координати (плитки при сливането).
   ============================================================ */
(function (G) {
  'use strict';
  const cache = {};
  let maxAniso = 4;

  function canvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* Базов шум: връща ImageData с гранични стойности около base */
  function noise(ctx, size, base, amp, blotch) {
    const img = ctx.createImageData(size, size), d = img.data;
    for (let i = 0; i < size * size; i++) {
      let v = base + (Math.random() - 0.5) * amp;
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v * 255; d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    if (blotch) {
      for (let i = 0; i < blotch; i++) {
        ctx.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${rnd(0.03, 0.08)})`;
        ctx.beginPath(); ctx.ellipse(rnd(0, size), rnd(0, size), rnd(size * 0.05, size * 0.25), rnd(size * 0.03, size * 0.15), rnd(0, 3), 0, 6.3); ctx.fill();
      }
    }
  }

  const gen = {
    grass(ctx, S) {
      noise(ctx, S, 0.92, 0.22, 40);
      for (let i = 0; i < 1800; i++) { ctx.strokeStyle = `rgba(${rnd(0, 80)},${rnd(120, 200)},${rnd(0, 60)},${rnd(0.15, 0.4)})`; const x = rnd(0, S), y = rnd(0, S); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rnd(-2, 2), y - rnd(2, 6)); ctx.stroke(); }
    },
    asphalt(ctx, S) {
      noise(ctx, S, 0.9, 0.3, 10);
      for (let i = 0; i < 2500; i++) { ctx.fillStyle = `rgba(255,255,255,${rnd(0.05, 0.18)})`; ctx.fillRect(rnd(0, S), rnd(0, S), 1.5, 1.5); }
      for (let i = 0; i < 6; i++) { ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = rnd(1, 2); ctx.beginPath(); let x = rnd(0, S), y = rnd(0, S); ctx.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rnd(-30, 30); y += rnd(-30, 30); ctx.lineTo(x, y); } ctx.stroke(); }
    },
    slabs(ctx, S) {
      noise(ctx, S, 0.93, 0.14, 0);
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 3;
      for (const t of [0, S / 2]) { ctx.beginPath(); ctx.moveTo(0, t); ctx.lineTo(S, t); ctx.moveTo(t, 0); ctx.lineTo(t, S); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1;
      for (const t of [2, S / 2 + 2]) { ctx.beginPath(); ctx.moveTo(0, t); ctx.lineTo(S, t); ctx.moveTo(t, 0); ctx.lineTo(t, S); ctx.stroke(); }
    },
    concrete(ctx, S) { noise(ctx, S, 0.93, 0.16, 24); },
    brick(ctx, S) {
      noise(ctx, S, 0.95, 0.1, 0);
      const rows = 8, bh = S / rows, bw = S / 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.42)'; ctx.lineWidth = 3;
      for (let r = 0; r <= rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * bh); ctx.lineTo(S, r * bh); ctx.stroke(); }
      for (let r = 0; r < rows; r++) { const off = (r % 2) * bw / 2; for (let c = 0; c <= 4; c++) { ctx.beginPath(); ctx.moveTo(c * bw + off, r * bh); ctx.lineTo(c * bw + off, (r + 1) * bh); ctx.stroke(); } }
      for (let r = 0; r < rows; r++) for (let c = 0; c < 4; c++) { const off = (r % 2) * bw / 2; ctx.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${rnd(0.03, 0.1)})`; ctx.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4); }
    },
    planks(ctx, S) {
      noise(ctx, S, 0.94, 0.08, 0);
      const rows = 8, ph = S / rows;
      for (let r = 0; r < rows; r++) { ctx.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${rnd(0.02, 0.07)})`; ctx.fillRect(0, r * ph, S, ph); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(0, r * ph, S, 3); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(0, r * ph + 3, S, 2); }
    },
    shingles(ctx, S) {
      noise(ctx, S, 0.95, 0.08, 0);
      const rows = 10, sh = S / rows, sw = S / 6;
      for (let r = 0; r < rows; r++) { const off = (r % 2) * sw / 2; ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(0, r * sh, S, 3); for (let c = 0; c <= 6; c++) { ctx.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${rnd(0.03, 0.09)})`; ctx.fillRect(c * sw + off, r * sh + 3, sw, sh - 3); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(c * sw + off, r * sh, 2, sh); } }
    },
    corrugated(ctx, S) {
      ctx.fillStyle = 'rgb(232,232,232)'; ctx.fillRect(0, 0, S, S);
      const w = S / 16;
      for (let i = 0; i < 16; i++) { const g = ctx.createLinearGradient(i * w, 0, (i + 1) * w, 0); g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(0.5, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0.35)'); ctx.fillStyle = g; ctx.fillRect(i * w, 0, w, S); }
      for (let i = 0; i < 30; i++) { ctx.fillStyle = `rgba(90,60,30,${rnd(0.05, 0.2)})`; ctx.beginPath(); ctx.ellipse(rnd(0, S), rnd(0, S), rnd(2, 14), rnd(2, 8), rnd(0, 3), 0, 6.3); ctx.fill(); }
    },
    wood(ctx, S) {
      noise(ctx, S, 0.94, 0.08, 0);
      for (let i = 0; i < 70; i++) { ctx.strokeStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},${rnd(0.04, 0.12)})`; ctx.lineWidth = rnd(1, 3); const x = rnd(0, S); ctx.beginPath(); ctx.moveTo(x, 0); ctx.bezierCurveTo(x + rnd(-8, 8), S / 3, x + rnd(-8, 8), S * 2 / 3, x + rnd(-8, 8), S); ctx.stroke(); }
    },
    metal(ctx, S) { noise(ctx, S, 0.95, 0.06, 0); for (let i = 0; i < 20; i++) { ctx.fillStyle = `rgba(0,0,0,${rnd(0.03, 0.1)})`; ctx.fillRect(rnd(0, S), rnd(0, S), rnd(10, 60), rnd(4, 20)); } }
  };

  /* Големина на плочката в метри за всяка текстура */
  const TILES = { grass: 7, asphalt: 6, slabs: 4, concrete: 6, brick: 2.6, planks: 3.2, shingles: 3, corrugated: 1.6, wood: 2, metal: 4 };
  const TEX_COLORS = {
    '#6b8e4c': 'grass', '#729a52': 'grass', '#5f8a45': 'grass', '#3b3e44': 'asphalt', '#45484d': 'asphalt', '#aaa79d': 'slabs',
    '#8e8a80': 'concrete', '#7c7a74': 'concrete', '#cfc7b4': 'concrete', '#9a958a': 'concrete', '#8a8578': 'concrete',
    '#9a4a3a': 'brick', '#b06a4a': 'brick', '#7a5a4a': 'brick', '#8a6a5a': 'brick', '#a07a6a': 'brick', '#6a6a72': 'brick', '#b8a888': 'brick', '#8f6f5f': 'brick',
    '#d9c7a7': 'planks', '#c9a98a': 'planks', '#b9b2a3': 'planks', '#d7d2c4': 'planks', '#a8b5bf': 'planks', '#c48b7a': 'planks', '#9aa7a0': 'planks', '#e0d0b0': 'planks', '#e6dcc6': 'planks',
    '#7a4a3a': 'shingles', '#5a4a44': 'shingles', '#4a5a6a': 'shingles', '#6a5a4a': 'shingles', '#8a5a4a': 'shingles', '#6a4a3a': 'shingles',
    '#8a6a45': 'wood', '#5a4530': 'wood', '#8a5a36': 'wood', '#6b4a2e': 'wood', '#9c7a52': 'wood', '#c7b89c': 'wood', '#7f8a94': 'metal', '#8a7a6a': 'metal', '#7a8a8f': 'metal', '#8a7f6f': 'metal', '#6a6f78': 'metal', '#8a8f98': 'metal', '#5a5f68': 'metal', '#3b3f47': 'metal', '#4a4f57': 'metal', '#2b2f36': 'metal'
  };

  G.Tex = {
    tile(name) { return TILES[name] || 4; },
    forColor(color) { return TEX_COLORS[color] || null; },
    get(name) {
      if (cache[name]) return cache[name];
      const S = 256, cv = canvas(S), ctx = cv.getContext('2d');
      gen[name](ctx, S);
      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = maxAniso;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      cache[name] = tex;
      return tex;
    },
    setAniso(v) { maxAniso = v; }
  };
})(window.G);
