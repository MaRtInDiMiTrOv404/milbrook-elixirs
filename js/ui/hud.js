/* ============================================================
   HUD: пари, час, ранг, лента, издръжливост, мини-карта,
   маркер за цел, известия, подсказка за взаимодействие.
   ============================================================ */
(function (G) {
  'use strict';
  const H = { lastCash: null, hotbarSig: '', lastMinimap: 0, questText: '' };
  const $ = id => document.getElementById(id);
  const TYPE_COLORS = { sub: '#3b5a33', hide: '#3b5a33', park: '#2f6a35', dt: '#4a4a55', ind: '#55524c', factory: '#55524c', parking: '#3a3d44' };

  H.init = function () {
    H.el = { cash: $('cash'), cashVal: $('cash-val'), day: $('day'), time: $('time'), rank: $('rank'), hotbar: $('hotbar'), stamina: $('stamina'),
             prompt: $('prompt'), promptText: $('prompt-text'), toasts: $('toasts'), waypoint: $('waypoint'), quest: $('quest'), crosshair: $('crosshair'),
             minimap: $('minimap'), subtitle: $('subtitle'), mmLabel: $('minimap-label') };
    H.mm = H.el.minimap.getContext('2d');
  };

  H.show = on => { $('hud').classList.toggle('hidden', !on); };

  H.toast = function (html, kind) {
    if (H._lastToast === html) return; H._lastToast = html;
    const d = document.createElement('div');
    d.className = 'toast ' + (kind || '');
    d.innerHTML = html;
    H.el.toasts.appendChild(d);
    while (H.el.toasts.children.length > 3) H.el.toasts.firstChild.remove();
    setTimeout(() => { d.style.transition = 'opacity 0.5s'; d.style.opacity = '0'; setTimeout(() => d.remove(), 500); }, 4200);
  };

  H.setPrompt = function (inter) {
    if (!inter) { H.el.prompt.classList.add('hidden'); H.el.crosshair.classList.remove('on'); return; }
    H.el.promptText.textContent = inter.label;
    H.el.prompt.classList.remove('hidden');
    H.el.crosshair.classList.add('on');
  };

  H.setQuest = function (html) {
    if (html === H.questText) return;
    H.questText = html;
    if (!html) { H.el.quest.classList.add('hidden'); return; }
    H.el.quest.innerHTML = html; H.el.quest.classList.remove('hidden');
  };

  H.say = function (text, seconds) {
    H.el.subtitle.textContent = text; H.el.subtitle.classList.remove('hidden');
    clearTimeout(H.sayT);
    H.sayT = setTimeout(() => H.el.subtitle.classList.add('hidden'), (seconds || 4) * 1000);
  };

  H.update = function (dt) {
    const st = G.state;
    if (st.cash !== H.lastCash) {
      H.el.cashVal.textContent = st.cash.toLocaleString('bg-BG');
      if (H.lastCash !== null) { H.el.cash.classList.remove('bump'); void H.el.cash.offsetWidth; H.el.cash.classList.add('bump'); }
      H.lastCash = st.cash;
    }
    const wd = (st.day) % 7;
    H.el.day.textContent = G.DAYS_BG[wd];
    H.el.time.textContent = G.Time.fmt(st.time);
    // ранг
    const p = G.Rank.progress(st);
    const done = p.reqs.filter(r => r.done).length;
    H.el.rank.querySelector('.rname').textContent = p.name;
    H.el.rank.querySelector('.rbar i').style.width = (p.max ? 100 : done / p.reqs.length * 100) + '%';
    H.el.rank.querySelector('.rsub').textContent = p.max ? 'Максимален ранг' : 'Следва: ' + G.RANKS[st.rank + 1].name;
    // лента
    const sig = G.Game.hotbar + '|' + st.inv.slice(0, 8).map(s => s ? s.id + ':' + s.qty : '').join(',');
    if (sig !== H.hotbarSig) { H.hotbarSig = sig; H.renderHotbar(); }
    H.el.stamina.querySelector('i').style.width = G.Player.stamina + '%';
    H.el.stamina.style.opacity = G.Player.stamina < 99 ? '1' : '0.35';
    // карта и маркер
    H.lastMinimap -= dt;
    if (H.lastMinimap <= 0) { H.lastMinimap = 0.1; if (!G.IsMobile) H.drawMinimap(); H.updateWaypoint(); }
    if (G.Touch) G.Touch.update();
  };

  H.renderHotbar = function () {
    const st = G.state;
    let h = '';
    for (let i = 0; i < 8; i++) {
      const slot = st.inv[i];
      if (!slot) h += `<div class="slot"><span class="num">${i + 1}</span></div>`;
      else {
        const def = G.ItemDB.get(slot.id);
        const tier = def && def.type === 'product' ? ' tier-' + def.tier : '';
        h += `<div class="slot${tier}${i === G.Game.hotbar ? ' sel' : ''}"><span class="num">${i + 1}</span><img src="${G.Icons.url(slot.id)}" alt=""><span class="qty">${slot.qty > 1 ? slot.qty : ''}</span></div>`;
      }
    }
    H.el.hotbar.innerHTML = h;
  };

  /* ---------- Мини-карта (север горе) ---------- */
  H.drawMinimap = function () {
    const c = H.mm, S = 380, scale = 2.0, px = G.Player.pos.x, pz = G.Player.pos.z;
    c.clearRect(0, 0, S, S);
    c.fillStyle = '#263a22'; c.fillRect(0, 0, S, S);
    const tx = x => (x - px) * scale + S / 2, tz = z => (z - pz) * scale + S / 2;
    // вода
    c.fillStyle = '#2a5f8f'; c.fillRect(0, tz(150), S, S);
    for (const b of G.World.blocks) { c.fillStyle = TYPE_COLORS[b.type] || '#444'; c.fillRect(tx(b.x1), tz(b.z1), (b.x2 - b.x1) * scale, (b.z2 - b.z1) * scale); }
    c.fillStyle = '#4a4e55';
    for (const r of G.World.roads) c.fillRect(tx(r.x - r.w / 2), tz(r.z - r.h / 2), r.w * scale, r.h * scale);
    c.fillStyle = '#6e6a60'; c.fillRect(tx(-150), tz(117), 300 * scale, 34 * scale);  // кей
    for (const p of G.World.piers) { c.fillStyle = '#8a6a45'; c.fillRect(tx(p.x - 2.5), tz(p.z - 17), 5 * scale, 34 * scale); }
    // дом
    c.fillStyle = '#f5b942'; c.fillRect(tx(-104), tz(-48), 40 * scale, 40 * scale);
    // NPC
    const st = G.state;
    for (const n of G.NPC.list) {
      if (!n.group.visible) continue;
      const x = tx(n.group.position.x), y = tz(n.group.position.z);
      if (x < -10 || y < -10 || x > S + 10 || y > S + 10) continue;
      c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2);
      c.fillStyle = n.kind === 'supplier' ? '#ffd54a' : (st.customers[n.def.id] && st.customers[n.def.id].boughtDay === st.day ? '#8a8f98' : '#ffffff');
      c.fill();
      if (n.kind === 'supplier') { c.lineWidth = 2; c.strokeStyle = '#0008'; c.stroke(); }
    }
    // маркер
    if (st.waypoint) {
      let x = tx(st.waypoint.x), y = tz(st.waypoint.z);
      x = Math.max(10, Math.min(S - 10, x)); y = Math.max(10, Math.min(S - 10, y));
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = '#f5b942'; c.fillRect(-7, -7, 14, 14); c.strokeStyle = '#000'; c.lineWidth = 2; c.strokeRect(-7, -7, 14, 14); c.restore();
    }
    // играч
    c.save(); c.translate(S / 2, S / 2); c.rotate(-G.Player.yaw);
    c.beginPath(); c.moveTo(0, -12); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath();
    c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#000'; c.stroke(); c.restore();
    // легенда — най-близката забележителност
    let bestL = null;
    for (const l of G.World.landmarks) { const d = Math.hypot(l.x - px, l.z - pz); if (!bestL || d < bestL.d) bestL = { d, name: l.name }; }
    H.el.mmLabel.textContent = bestL ? bestL.name : '';
  };

  /* ---------- Маркер за цел на екрана ---------- */
  const v = new THREE.Vector3();
  H.updateWaypoint = function () {
    const wp = G.state.waypoint;
    if (!wp) { H.el.waypoint.classList.add('hidden'); return; }
    const cam = G.Engine.camera();
    v.set(wp.x, (wp.y || G.World.groundAt(wp.x, wp.z)) + 2.6, wp.z);
    const dist = Math.hypot(wp.x - G.Player.pos.x, wp.z - G.Player.pos.z);
    v.project(cam);
    let x = (v.x + 1) / 2 * window.innerWidth, y = (1 - v.y) / 2 * window.innerHeight;
    const behind = v.z > 1;
    if (behind) { x = window.innerWidth - x; y = window.innerHeight - y; }
    const m = 60;
    x = Math.max(m, Math.min(window.innerWidth - m, x)); y = Math.max(m + 40, Math.min(window.innerHeight - m - 60, y));
    H.el.waypoint.style.left = x + 'px'; H.el.waypoint.style.top = y + 'px';
    H.el.waypoint.querySelector('span').textContent = `${wp.label} · ${Math.round(dist)} м`;
    H.el.waypoint.classList.remove('hidden');
  };

  G.HUD = H;
})(window.G);
