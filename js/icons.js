/* ============================================================
   Процедурни икони (canvas → dataURL) и малък синтезатор за звук.
   ============================================================ */
(function (G) {
  'use strict';
  const cache = {};

  function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgbToHex(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }

  const draw = {
    fruit(ctx, c) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(32, 36, 19, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(25, 30, 6, 4, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(32, 20); ctx.lineTo(35, 12); ctx.stroke();
      ctx.fillStyle = '#4caf50'; ctx.beginPath(); ctx.ellipse(40, 14, 8, 4, 0.4, 0, Math.PI * 2); ctx.fill();
    },
    leaf(ctx, c) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(14, 50); ctx.quadraticCurveTo(10, 18, 50, 12); ctx.quadraticCurveTo(54, 46, 14, 50); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(16, 48); ctx.lineTo(48, 14); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.moveTo(16, 48); ctx.quadraticCurveTo(14, 26, 46, 14); ctx.quadraticCurveTo(30, 22, 16, 48); ctx.fill();
    },
    powder(ctx, c) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(32, 30, 16, 9, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#8a8f99'; ctx.beginPath(); ctx.moveTo(12, 30); ctx.lineTo(52, 30); ctx.lineTo(46, 50); ctx.lineTo(18, 50); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b9bec7'; ctx.fillRect(12, 28, 40, 4);
    },
    bean(ctx, c) {
      const pos = [[22, 26, -0.5], [42, 22, 0.6], [32, 42, 0.1]];
      for (const [x, y, r] of pos) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(r);
        ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, 7, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.stroke();
        ctx.restore();
      }
    },
    root(ctx, c) {
      ctx.fillStyle = c; ctx.beginPath();
      ctx.moveTo(16, 44); ctx.quadraticCurveTo(8, 30, 22, 24); ctx.quadraticCurveTo(30, 10, 42, 18); ctx.quadraticCurveTo(58, 22, 50, 36);
      ctx.quadraticCurveTo(46, 52, 32, 46); ctx.quadraticCurveTo(24, 54, 16, 44); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.ellipse(30, 28, 8, 4, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(20, 36); ctx.lineTo(44, 30); ctx.stroke();
    },
    flower(ctx, c) {
      ctx.fillStyle = c;
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.ellipse(32 + Math.cos(a) * 13, 32 + Math.sin(a) * 13, 8, 5, a, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#f2b632'; ctx.beginPath(); ctx.arc(32, 32, 7, 0, Math.PI * 2); ctx.fill();
    },
    jar(ctx, c) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(16, 20, 32, 34, 6); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.roundRect(20, 24, 6, 26, 3); ctx.fill();
      ctx.fillStyle = '#6d4a2b'; ctx.beginPath(); ctx.roundRect(14, 12, 36, 10, 3); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(22, 34, 20, 12); ctx.fillStyle = '#444'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('MED', 32, 44);
    },
    bottle(ctx, c, tier) {
      // тяло
      const g = ctx.createLinearGradient(0, 10, 0, 58);
      g.addColorStop(0, c); g.addColorStop(1, '#00000030');
      ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(18, 24, 28, 32, 7); ctx.fill();
      ctx.fillStyle = c; ctx.fillRect(26, 14, 12, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.roundRect(22, 28, 5, 22, 3); ctx.fill();
      ctx.fillStyle = '#2c313a'; ctx.beginPath(); ctx.roundRect(24, 8, 16, 8, 2); ctx.fill();
      ctx.strokeStyle = tier ? G.TIERS[tier].color : 'rgba(0,0,0,0.3)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(18, 24, 28, 32, 7); ctx.stroke();
      // етикет
      ctx.fillStyle = '#fbf7ea'; ctx.fillRect(22, 38, 20, 10);
      ctx.fillStyle = '#333'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('ELIXIR', 32, 46);
    }
  };

  G.Icons = {
    mixHex(a, b, t) {
      const A = hexToRgb(a), B = hexToRgb(b);
      return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
    },
    url(id) {
      const def = G.ItemDB.get(id);
      if (!def) return '';
      const key = id;
      if (cache[key]) return cache[key];
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const ctx = cv.getContext('2d');
      try { draw[def.icon](ctx, def.color, def.tier); } catch (e) { /* fallback */ }
      if (!def.icon || !draw[def.icon]) { ctx.fillStyle = def.color || '#888'; ctx.beginPath(); ctx.arc(32, 32, 18, 0, Math.PI * 2); ctx.fill(); }
      const url = cv.toDataURL();
      cache[key] = url;
      return url;
    },
    clearCache() { for (const k in cache) delete cache[k]; }
  };

  /* ---------- Звук ---------- */
  G.Audio = (function () {
    let ctx = null;
    function ensure() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; } } if (ctx && ctx.state === 'suspended') ctx.resume(); }
    function tone(freq, dur, type, vol, when, slide) {
      if (!ctx) return;
      const t = ctx.currentTime + (when || 0);
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || 0.15, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
    }
    const sfx = {
      click() { tone(600, 0.06, 'triangle', 0.08); },
      pickup() { tone(500, 0.08, 'square', 0.05, 0, 800); },
      drop() { tone(800, 0.08, 'square', 0.05, 0, 500); },
      cash() { tone(880, 0.1, 'triangle', 0.12); tone(1320, 0.18, 'triangle', 0.12, 0.09); tone(1760, 0.3, 'sine', 0.1, 0.18); },
      error() { tone(220, 0.2, 'sawtooth', 0.08, 0, 160); },
      success() { tone(523, 0.12, 'triangle', 0.1); tone(659, 0.12, 'triangle', 0.1, 0.1); tone(784, 0.3, 'triangle', 0.1, 0.2); },
      mix() { for (let i = 0; i < 6; i++) tone(200 + i * 60, 0.15, 'sine', 0.06, i * 0.3); },
      levelup() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, i * 0.12)); },
      sleep() { tone(440, 0.6, 'sine', 0.08, 0, 220); }
    };
    return {
      ensure,
      play(name) { ensure(); if (sfx[name]) sfx[name](); }
    };
  })();
})(window.G);
