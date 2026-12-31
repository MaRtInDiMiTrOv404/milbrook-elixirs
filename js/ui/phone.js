/* ============================================================
   Телефон: карта, ранг, банка, клиенти, доставчици, помощ.
   ============================================================ */
(function (G) {
  'use strict';
  const Ph = { app: 'home' };
  const LOC = { martin: 'Паркът, източен вход', teddy: 'Алеята зад центъра', petrov: 'Зад склада (промишлена зона)', victor: 'Кей 3, пристанището' };
  const APPS = [
    { id: 'map', name: 'Карта', icon: '🗺', color: '#6fc3ff' },
    { id: 'rank', name: 'Ранг', icon: '★', color: '#f5b942' },
    { id: 'bank', name: 'Банка', icon: '$', color: '#6fe36f' },
    { id: 'orders', name: 'Поръчки', icon: '✉', color: '#ff6f91' },
    { id: 'customers', name: 'Клиенти', icon: '☺', color: '#ff9ac2' },
    { id: 'suppliers', name: 'Доставчици', icon: '▦', color: '#ffb347' },
    { id: 'help', name: 'Помощ', icon: '?', color: '#c9d1dc' }
  ];
  const hoursTxt = h => `${String(h[0]).padStart(2, '0')}:00–${String(h[1] % 24).padStart(2, '0')}:00`;

  Ph.open = function () {
    if (G.UI.current === 'phone') { G.UI.close(); return; }
    if (G.UI.current) return;
    Ph.app = 'home';
    Ph.render();
  };
  Ph.close = function () { if (G.UI.current === 'phone') G.UI.close(); };

  Ph.render = function () {
    const st = G.state;
    const wd = G.DAYS_BG[st.day % 7];
    const body = Ph.app === 'home'
      ? `<div class="apps">${APPS.map(a => `<div class="app" data-app="${a.id}"><div class="ic" style="background:${a.color}">${a.icon}</div>${a.name}</div>`).join('')}</div>`
      : `<div class="topbar"><div class="back" id="back">‹</div><div class="ttl">${APPS.find(a => a.id === Ph.app).name}</div></div><div class="screen">${Ph.screen(Ph.app)}</div>`;
    G.UI.open('phone', `<div id="phone"><div class="status"><span>${G.Time.fmt(st.time)}</span><span>${wd}</span><span>▮▮▮ ${70 + (st.day * 7) % 30}%</span></div>${body}</div>`);
    G.UI.el.classList.add('phone-mode');
    const el = G.UI.el;
    el.querySelectorAll('[data-app]').forEach(a => a.addEventListener('click', () => { Ph.app = a.getAttribute('data-app'); G.Audio.play('click'); Ph.render(); }));
    const back = el.querySelector('#back'); if (back) back.addEventListener('click', () => { Ph.app = 'home'; Ph.render(); });
    Ph.bind(Ph.app, el);
  };

  Ph.screen = function (app) {
    const st = G.state;
    if (app === 'rank') {
      const p = G.Rank.progress(st);
      return `<h2 style="font-size:22px;color:#f5b942">${p.name}</h2>
        <div class="sub">${p.max ? G.RANKS[st.rank].unlock : 'За да станеш <b>' + G.RANKS[st.rank + 1].name + '</b>:'}</div>
        ${p.reqs.map(r => `<div class="req ${r.done ? 'done' : ''}"><div class="chk">${r.done ? '✓' : ''}</div><span>${r.label}</span><span class="cur">${Math.min(r.current, r.target)}/${r.target}</span></div>`).join('')}
        ${p.max ? '' : `<div class="box" style="margin-top:10px"><h3>Отключва</h3><div style="font-size:13px">${G.RANKS[st.rank].unlock}</div></div>`}`;
    }
    if (app === 'bank') {
      return `<div class="price-big">$${st.cash.toLocaleString('bg-BG')}</div>
        <div class="kv"><span>Спечелено днес</span><span class="money">$${st.stats.todayEarned || 0}</span></div>
        <div class="kv"><span>Вчера</span><span>$${st.stats.yesterdayEarned || 0}</span></div>
        <div class="kv"><span>Общо от продажби</span><span>$${st.stats.earned || 0}</span></div>
        <div class="grid-label">Движения</div><div class="log">${st.log.map(l => `<div class="li"><span>${l.text}<div class="t">${l.t}</div></span><span class="${l.amt >= 0 ? 'money' : ''}" style="${l.amt < 0 ? 'color:#ff8a8a' : ''}">${l.amt >= 0 ? '+' : ''}$${l.amt}</span></div>`).join('') || '<div class="sub">Още няма движения.</div>'}</div>`;
    }
    if (app === 'orders') {
      const ords = (st.orders || []).filter(o => o.day === st.day);
      if (!ords.length) return '<div class="sub">Няма поръчки днес. Клиентите още пият кафе и се чудят на живота. ☕</div>';
      return ords.map(o => {
        const c = G.CUSTOMERS.find(x => x.id === o.cust);
        return `<div class="contact"><div class="dot" style="background:${c.shirt}">${c.name[0]}</div><div class="grow"><div class="nm">${c.name} ${o.done ? '✓' : ''}</div>
          <div class="ds">„${o.msg}“</div>
          <div class="ds">Иска: <b>${G.EFFECTS[o.want].name}</b> ×${o.qty} · бонус <span class="money">+$${o.bonus}</span>${o.done ? ' · изпълнена 🎉' : ''}</div></div>
          ${o.done ? '' : `<button class="btn small" data-order="${o.id}">Приеми</button>`}</div>`;
      }).join('') + '<div class="sub" style="margin-top:8px">Приеми, отиди при клиента и му продай еликсир с искания ефект. Бонусът идва веднага след сделката.</div>';
    }
    if (app === 'customers') {
      return G.CUSTOMERS.filter(c => c.rank <= st.rank).map(c => {
        const cs = st.customers[c.id], tier = G.Rel.tier(cs.rel);
        const active = G.Time.isBetween(c.hours, st.time);
        return `<div class="contact"><div class="dot" style="background:${c.shirt}">${c.name[0]}</div><div class="grow"><div class="nm">${cs.met ? c.name : '??? ' + c.name}</div>
          <div class="ds" style="color:${tier.color}">${tier.name} · ${cs.rel}/100 · ${active ? 'на улицата' : 'спи'}</div>
          <div class="ds">${cs.met ? c.want.map(w => G.EFFECTS[w].name).join(', ') : 'Желания: още не познаваш'}</div></div>
          <button class="btn small" data-wp="${c.home[0]},${c.home[1]},${c.name}">Маркирай</button></div>`;
      }).join('') + '<div class="sub" style="margin-top:8px">Още клиенти се появяват с по-висок ранг.</div>';
    }
    if (app === 'suppliers') {
      return Object.values(G.SUPPLIERS).map(s => {
        const ok = st.rank >= s.rank, open = G.Time.isBetween(s.hours, st.time);
        const stock = ok ? Object.keys(st.stock[s.id]).map(k => `${G.INGREDIENTS[k].name}: ${st.stock[s.id][k]}`).join(' · ') : '';
        return `<div class="contact ${ok ? '' : 'locked'}"><div class="dot" style="background:${s.shirt}">${s.name[0]}</div><div class="grow"><div class="nm">${s.name}</div>
          <div class="ds">${ok ? LOC[s.id] + ' · ' + hoursTxt(s.hours) + (open ? ' · <b style="color:#6fe36f">работи</b>' : ' · затворено') : 'Изисква ранг ' + G.RANKS[s.rank].name}</div>${ok ? `<div class="ds">${stock}</div>` : ''}</div>
          ${ok ? `<button class="btn small" data-wp="${s.pos[0]},${s.pos[1]},${s.name}">Маркирай</button>` : ''}</div>`;
      }).join('');
    }
    if (app === 'map') {
      return `<canvas id="mapc" width="660" height="660"></canvas><div class="sub" style="margin-top:6px">Кликни върху маркер, за да отбележиш цел. <a href="#" id="clearwp" style="color:#f5b942">Изчисти</a></div>`;
    }
    return `<div class="box"><h3>Управление</h3><div style="font-size:13px;line-height:1.6">
      <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> движение · <kbd>Shift</kbd> бягане · <kbd>Space</kbd> скок<br><kbd>E</kbd> говори / ползвай · <kbd>Tab</kbd> инвентар · <kbd>B</kbd> телефон · <kbd>1</kbd>–<kbd>8</kbd> лента</div></div>
      <div class="box" style="margin-top:8px"><h3>Съвети</h3><div style="font-size:13px;line-height:1.6">1. Купи съставки от доставчици (жълти точки).<br>2. Смеси ги в миксера вкъщи — различни съставки дават различни ефекти.<br>3. Продай на клиенти, като гледаш какво искат. Златната зона на цената дава най-много отношение.<br>4. По-добро отношение = по-високи цени. Спи в леглото, за да мине денят.</div></div>`;
  };

  Ph.bind = function (app, el) {
    el.querySelectorAll('[data-order]').forEach(b => b.addEventListener('click', () => {
      const o = (G.state.orders || []).find(x => x.id === b.getAttribute('data-order'));
      if (!o) return;
      o.accepted = true;
      const c = G.CUSTOMERS.find(x => x.id === o.cust);
      G.state.waypoint = { x: c.home[0], z: c.home[1], label: c.name + ' (поръчка)' };
      G.Audio.play('success'); G.HUD.toast(`Поръчка приета: <b>${c.name}</b> чака ${G.EFFECTS[o.want].name} ×${o.qty}. Не го карай да чака като за автобус. 🚌`, 'info');
      Ph.render();
    }));
    el.querySelectorAll('[data-wp]').forEach(b => b.addEventListener('click', () => {
      const [x, z, name] = b.getAttribute('data-wp').split(',');
      G.state.waypoint = { x: +x, z: +z, label: name };
      G.Audio.play('success'); G.HUD.toast(`Цел отбелязана: <b>${name}</b>`, 'info');
    }));
    if (app === 'map') {
      const c = el.querySelector('#clearwp'); if (c) c.addEventListener('click', e => { e.preventDefault(); G.state.waypoint = null; G.Audio.play('click'); Ph.render(); });
      const cv = el.querySelector('#mapc'); if (!cv) return;
      Ph.drawMap(cv);
      cv.addEventListener('click', e => {
        const r = cv.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width * 660, y = (e.clientY - r.top) / r.height * 660;
        let best = null;
        const consider = (mx, mz, label) => { const [px, pz] = Ph.mapPt(mx, mz); const d = Math.hypot(px - x, pz - y); if (d < 22 && (!best || d < best.d)) best = { d, x: mx, z: mz, label }; };
        for (const s in G.SUPPLIERS) if (G.state.rank >= G.SUPPLIERS[s].rank) consider(G.SUPPLIERS[s].pos[0], G.SUPPLIERS[s].pos[1], G.SUPPLIERS[s].name);
        for (const c of G.CUSTOMERS) if (G.state.customers[c.id].met) consider(c.home[0], c.home[1], c.name);
        consider(-84, -28, 'Твоят дом');
        if (best) { G.state.waypoint = { x: best.x, z: best.z, label: best.label }; G.Audio.play('success'); G.HUD.toast(`Цел отбелязана: <b>${best.label}</b>`, 'info'); Ph.drawMap(cv); }
      });
    }
  };

  /* Карта: светът (−180..180 по X, −170..190 по Z) → 660 px */
  Ph.mapPt = (x, z) => [(x + 180) / 360 * 660, (z + 170) / 360 * 660];
  Ph.drawMap = function (c) {
    const ctx = c.getContext('2d'), st = G.state;
    const [px, pz] = [x => (x + 180) / 360 * 660, z => (z + 170) / 360 * 660];
    ctx.fillStyle = '#2b4a2a'; ctx.fillRect(0, 0, 660, 660);
    ctx.fillStyle = '#2a5f8f'; ctx.fillRect(0, pz(150), 660, 660);
    ctx.fillStyle = '#8a8578'; ctx.fillRect(px(-150), pz(117), px(150) - px(-150), pz(151) - pz(117));
    const colors = { sub: '#3f6a36', hide: '#3f6a36', park: '#2f7a3a', dt: '#5a5a66', ind: '#63605a', factory: '#63605a', parking: '#4a4d55' };
    for (const b of G.World.blocks) { ctx.fillStyle = colors[b.type]; ctx.fillRect(px(b.x1), pz(b.z1), px(b.x2) - px(b.x1), pz(b.z2) - pz(b.z1)); }
    ctx.fillStyle = '#4a4e55';
    for (const r of G.World.roads) ctx.fillRect(px(r.x - r.w / 2), pz(r.z - r.h / 2), px(r.x + r.w / 2) - px(r.x - r.w / 2), pz(r.z + r.h / 2) - pz(r.z - r.h / 2));
    for (const p of G.World.piers) { ctx.fillStyle = '#8a6a45'; ctx.fillRect(px(p.x - 2.5), pz(p.z - 17), px(p.x + 2.5) - px(p.x - 2.5), pz(p.z + 17) - pz(p.z - 17)); }
    ctx.fillStyle = '#f5b942'; ctx.fillRect(px(-104), pz(-48), px(-64) - px(-104), pz(-8) - pz(-48));
    ctx.font = 'bold 15px "Trebuchet MS", Arial'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
    ctx.fillText('ПРЕДГРАДИЯ', px(-84), pz(-84)); ctx.fillText('ЦЕНТЪР', px(56), pz(-28)); ctx.fillText('ПАРК', px(-28), pz(-28));
    ctx.fillText('ПРОМИШЛЕНА ЗОНА', px(84), pz(84)); ctx.fillText('ПРИСТАНИЩЕ', px(0), pz(143));
    ctx.shadowBlur = 0;
    // доставчици
    for (const s in G.SUPPLIERS) { const d = G.SUPPLIERS[s]; if (st.rank < d.rank) continue; ctx.beginPath(); ctx.arc(px(d.pos[0]), pz(d.pos[1]), 7, 0, 6.3); ctx.fillStyle = '#ffd54a'; ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke(); ctx.font = 'bold 13px Arial'; ctx.fillStyle = '#ffd54a'; ctx.fillText(d.name, px(d.pos[0]), pz(d.pos[1]) - 12); }
    for (const c of G.CUSTOMERS) if (st.customers[c.id].met) { ctx.beginPath(); ctx.arc(px(c.home[0]), pz(c.home[1]), 4, 0, 6.3); ctx.fillStyle = '#fff'; ctx.fill(); }
    if (st.waypoint) { ctx.save(); ctx.translate(px(st.waypoint.x), pz(st.waypoint.z)); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#f5b942'; ctx.fillRect(-9, -9, 18, 18); ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(-9, -9, 18, 18); ctx.restore(); }
    ctx.save(); ctx.translate(px(G.Player.pos.x), pz(G.Player.pos.z)); ctx.rotate(-G.Player.yaw);
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fillStyle = '#4fa3ff'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
  };

  G.Phone = Ph;
})(window.G);
