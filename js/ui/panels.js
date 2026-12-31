/* ============================================================
   Панели: инвентар, склад и миксер.
   ============================================================ */
(function (G) {
  'use strict';
  const P = {};

  /* ---------- Инвентар ---------- */
  P.sel = null;
  P.detailHTML = function () {
    const st = G.state;
    const slot = P.sel !== null ? st.inv[P.sel] : null;
    if (!slot) return '<div class="inv-detail-empty">🎒<br>Избери предмет,<br>за да видиш детайли.</div>';
    const def = G.ItemDB.get(slot.id);
    if (!def) return '<div class="inv-detail-empty">?</div>';
    const known = def.type !== 'ingredient' || st.knownIng[slot.id.slice(2)];
    return `<div class="inv-detail-icon tier-${def.tier || 0}"><img src="${G.Icons.url(slot.id)}"></div>
      <div class="inv-detail-name ${def.type === 'product' ? G.UI.tierClass(def.tier) : ''}">${def.name}</div>
      <div class="inv-detail-type">${def.type === 'product' ? G.TIERS[def.tier].name + ' еликсир' : 'Съставка'} · ×${slot.qty}</div>
      <div>${G.UI.pills(def.effects, known)}</div>
      <div class="kv"><span>${def.type === 'product' ? 'Пазарна стойност' : 'Цена при доставчик'}</span><span class="money">$${def.type === 'product' ? def.value : def.price}</span></div>
      ${def.type === 'product' ? `<div class="kv"><span>Себестойност</span><span>$${def.cost}</span></div>` : ''}
      <div class="inv-detail-desc">${def.desc || ''}</div>`;
  };
  P.openInventory = function () {
    const st = G.state;
    const html = `<div class="window inv-window" id="inv">
      <div class="inv-head"><span>🎒 ИНВЕНТАР</span><span class="inv-cash">$${st.cash.toLocaleString('bg-BG')}</span></div>
      <div class="inv-body">
        <div class="inv-main">
          <div class="grid">${G.UI.gridHTML(st.inv, 8, 40)}</div>
          <div class="grid-label">⚡ Бърза лента (1–8)</div>
          <div class="grid">${G.UI.gridHTML(st.inv, 0, 8, true)}</div>
          <div class="sub" style="margin:8px 0 0">Тап: избери · Клик: вземи/пуснии · Десен клик: половина</div>
        </div>
        <div class="inv-detail">${P.detailHTML()}</div>
      </div>
    </div>`;
    G.UI.open('inventory', html);
    G.UI.el.querySelectorAll('.slot').forEach(s => {
      s.addEventListener('mousedown', e => { e.preventDefault(); P.sel = +s.getAttribute('data-i'); P.invClick(P.sel, e.button === 2); });
      if (+s.getAttribute('data-i') === P.sel) s.classList.add('sel');
    });
  };

  P.invClick = function (i, right) {
    const st = G.state, inv = st.inv;
    if (!G.UI.held) {
      if (!inv[i]) return;
      if (right) { const half = Math.ceil(inv[i].qty / 2); G.UI.pickup(inv[i].id, half); inv[i].qty -= half; if (inv[i].qty <= 0) inv[i] = null; }
      else { G.UI.pickup(inv[i].id, inv[i].qty); inv[i] = null; }
    } else {
      const h = G.UI.held, def = G.ItemDB.get(h.id), stack = def ? def.stack : 20;
      if (right) {
        if (!inv[i]) { inv[i] = { id: h.id, qty: 1 }; h.qty--; }
        else if (inv[i].id === h.id && inv[i].qty < stack) { inv[i].qty++; h.qty--; }
        if (h.qty <= 0) { G.UI.held = null; G.UI.cursorEl.classList.add('hidden'); }
        G.Audio.play('drop');
      } else {
        if (!inv[i]) { inv[i] = { id: h.id, qty: h.qty }; G.UI.held = null; G.UI.cursorEl.classList.add('hidden'); G.Audio.play('drop'); }
        else if (inv[i].id === h.id) { const n = Math.min(stack - inv[i].qty, h.qty); inv[i].qty += n; h.qty -= n; if (h.qty <= 0) { G.UI.held = null; G.UI.cursorEl.classList.add('hidden'); } G.Audio.play('drop'); }
        else { const t = inv[i]; inv[i] = { id: h.id, qty: h.qty }; G.UI.held = { id: t.id, qty: t.qty }; G.UI.cursorEl.querySelector('img').src = G.Icons.url(t.id); G.UI.cursorEl.querySelector('.qty').textContent = t.qty > 1 ? t.qty : ''; G.Audio.play('pickup'); }
      }
    }
    P.openInventory();
    if (G.UI.held) G.UI.cursorEl.classList.remove('hidden');
  };

  /* ---------- Склад ---------- */
  P.openStorage = function () {
    const st = G.state;
    const html = `<div class="window">
      <div class="row">
        <div class="col"><h2>Инвентар</h2><div class="grid">${G.UI.gridHTML(st.inv, 8, 40)}</div><div class="grid-label">Лента</div><div class="grid">${G.UI.gridHTML(st.inv, 0, 8, true)}</div></div>
        <div class="col"><h2>Склад</h2><div class="sub">Клик: премести целия стек · Десен клик: премести един</div><div class="grid">${G.UI.gridHTML(st.storage, 0, 24)}</div></div>
      </div>
    </div>`;
    G.UI.open('storage', html);
    G.UI.el.querySelectorAll('.slot').forEach(s => {
      s.addEventListener('mousedown', e => { e.preventDefault(); const i = +s.getAttribute('data-i'); const fromStorage = i < 24 && s.closest('.col').querySelector('h2').textContent === 'Склад'; P.move(i, fromStorage, e.button === 2); });
    });
  };

  P.move = function (i, fromStorage, one) {
    const st = G.state, src = fromStorage ? st.storage : st.inv, dst = fromStorage ? st.inv : st.storage;
    const s = src[i];
    if (!s) return;
    const n = one ? 1 : s.qty;
    const left = G.Inv.add(dst, s.id, n);
    const moved = n - left;
    if (moved <= 0) { G.Audio.play('error'); G.UI.toast('Няма място!', 'bad'); return; }
    s.qty -= moved; if (s.qty <= 0) src[i] = null;
    G.Audio.play('drop');
    P.openStorage();
  };

  /* ---------- Миксер ---------- */
  const M = { ing: {}, total: 0, product: null, busy: false, progress: 0 };
  G.Mixer = M;

  P.openMixer = function () {
    const st = G.state;
    const mods = Object.keys(G.MODULES).map(k => {
      const m = G.MODULES[k], owned = st.modules[k], okRank = st.rank >= m.rank;
      if (owned) return `<label class="toggle"><input type="checkbox" data-mod="${k}" ${st.modsOn[k] ? 'checked' : ''}><span><b>${m.name}</b><span class="ds">${m.desc}</span></span></label>`;
      return `<div class="toggle locked"><span><b>${m.name}</b> <span class="money">$${m.price}</span><span class="ds">${m.desc} ${okRank ? '' : '· изисква ранг ' + G.RANKS[m.rank].name}</span></span><span class="grow"></span><button class="btn small gold" data-buy="${k}" ${okRank ? '' : 'disabled'}>Купи</button></div>`;
    }).join('');
    const rows = Object.keys(M.ing).map(id => {
      const d = G.ItemDB.get(id);
      return `<div class="mix-slot"><img src="${G.Icons.url(id)}"><span class="nm">${d.name} <span class="muted">×${M.ing[id]}</span></span><span class="x" data-del="${id}">×</span></div>`;
    }).join('') || '<div class="sub">Празно. Добави съставки от инвентара.</div>';
    const preview = M.total ? `<div>${G.UI.pills(G.Craft.computeEffects(M.ing, st.modsOn), true)}</div>` : '';
    const prod = M.product ? (() => { const d = G.ItemDB.get(M.product); return `<div class="row"><div class="slot tier-${d.tier}" style="width:50px;height:50px"><img src="${G.Icons.url(M.product)}"></div><div><div class="nm ${G.UI.tierClass(d.tier)}"><b>${d.name}</b></div><div>${G.UI.pills(d.effects, true)}</div><div class="sub">Стойност <span class="money">$${d.value}</span> · съставки $${d.cost}</div></div></div><div class="actions"><button class="btn primary" id="take">Вземи в инвентара</button></div>`; })()
      : (M.busy ? `<div class="progress"><i style="width:${M.progress * 100}%"></i></div><div class="sub">Смесване…</div>` : '<div class="sub">Продуктът ще се появи тук.</div>');
    const html = `<div class="window">
      <div class="row">
        <div class="col"><h2>Инвентар</h2><div class="sub">Кликни съставка, за да я добавиш (1 брой)</div><div class="grid">${G.UI.gridHTML(st.inv, 8, 40)}</div><div class="grid-label">Лента</div><div class="grid">${G.UI.gridHTML(st.inv, 0, 8, true)}</div></div>
        <div class="col" style="width:360px"><h2>Миксер за еликсири</h2>
          <div class="box"><h3>Съставки · ${M.total}/8</h3><div class="list" id="mix-list">${rows}</div><div style="margin-top:8px">${preview}</div></div>
          <div class="box"><h3>Продукт</h3>${prod}</div>
          <div class="box"><h3>Подобрения</h3><div class="list">${mods}</div></div>
          <div class="actions"><button class="btn primary" id="mix" ${M.total === 0 || M.busy || M.product ? 'disabled' : ''}>Смеси</button><button class="btn" id="clear" ${M.total === 0 || M.busy ? 'disabled' : ''}>Изчисти</button></div>
        </div>
      </div>
    </div>`;
    G.UI.open('mixer', html);
    const el = G.UI.el;
    el.querySelectorAll('.slot').forEach(s => {
      s.addEventListener('mousedown', e => {
        e.preventDefault();
        const i = +s.getAttribute('data-i'), slot = G.state.inv[i];
        if (!slot) return;
        const def = G.ItemDB.get(slot.id);
        if (def.type !== 'ingredient') { G.UI.toast('Само съставки могат да се слагат в миксера.', 'warn'); return; }
        if (M.product) { G.UI.toast('Първо вземи продукта.', 'warn'); return; }
        if (M.total >= 8) { G.UI.toast('Миксерът побира максимум 8 съставки.', 'warn'); return; }
        G.Inv.remove(G.state.inv, slot.id, 1);
        M.ing[slot.id] = (M.ing[slot.id] || 0) + 1; M.total++;
        G.Audio.play('pickup');
        P.openMixer();
      });
    });
    el.querySelectorAll('[data-del]').forEach(x => x.addEventListener('click', () => {
      const id = x.getAttribute('data-del');
      M.ing[id]--; M.total--; if (M.ing[id] <= 0) delete M.ing[id];
      G.Inv.add(G.state.inv, id, 1);
      G.Audio.play('drop'); P.openMixer();
    }));
    el.querySelectorAll('[data-mod]').forEach(c => c.addEventListener('change', () => { G.state.modsOn[c.getAttribute('data-mod')] = c.checked; P.openMixer(); }));
    el.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
      const k = b.getAttribute('data-buy'), m = G.MODULES[k];
      if (G.state.cash < m.price) { G.Audio.play('error'); G.UI.toast('Нямаш достатъчно пари.', 'bad'); return; }
      G.Wallet.add(G.state, -m.price, 'Подобрение: ' + m.name);
      G.state.modules[k] = true; G.state.modsOn[k] = true;
      G.Audio.play('success'); G.UI.toast(`Купено подобрение: <b>${m.name}</b>`);
      P.openMixer();
    }));
    const mixBtn = el.querySelector('#mix'); if (mixBtn) mixBtn.addEventListener('click', P.mix);
    const clearBtn = el.querySelector('#clear'); if (clearBtn) clearBtn.addEventListener('click', () => {
      for (const id in M.ing) G.Inv.add(G.state.inv, id, M.ing[id]);
      M.ing = {}; M.total = 0; G.Audio.play('drop'); P.openMixer();
    });
    const take = el.querySelector('#take'); if (take) take.addEventListener('click', () => {
      const left = G.Inv.add(G.state.inv, M.product, 1);
      if (left) { G.Audio.play('error'); G.UI.toast('Инвентарът е пълен!', 'bad'); return; }
      M.product = null; G.Audio.play('pickup'); P.openMixer();
    });
  };

  P.mix = function () {
    if (M.total === 0 || M.busy) return;
    M.busy = true; M.progress = 0; M.startAt = performance.now();
    G.Audio.play('mix');
    P.openMixer();
  };

  M.update = function (dt) {
    const W = G.World;
    if (W.potMat) {
      if (M.busy) {
        const tt = performance.now() / 1000;
        W.potMat.emissiveIntensity = 0.45 + Math.sin(tt * 10) * 0.3;
        W.steam.visible = true;
        const p = W.steam.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * (0.5 + (i % 3) * 0.2); if (y > 3.0) y = 1.7; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(tt * 2 + i) * 0.002); }
        p.needsUpdate = true;
      } else { W.potMat.emissiveIntensity *= 0.9; W.steam.visible = false; }
    }
    if (!M.busy) return;
    M.progress = (performance.now() - M.startAt) / 3000;
    if (M.progress >= 1) {
      M.busy = false; M.progress = 0;
      const ing = M.ing;
      const def = G.Craft.buildProduct(ing, G.state.modsOn);
      const st = G.state;
      for (const id in ing) st.knownIng[id.slice(2)] = true;
      if (Object.keys(ing).length >= 4) st.stats.bigMix++;
      st.stats.mixed = (st.stats.mixed || 0) + 1;
      M.product = def.id; M.ing = {}; M.total = 0;
      G.Audio.play('success');
      G.UI.toast(`Готово: <b class="${G.UI.tierClass(def.tier)}">${def.name}</b> · стойност <span class="money">$${def.value}</span>`);
      G.Icons.clearCache();
      if (G.UI.current === 'mixer') P.openMixer();
      G.Game.checkQuest();
    } else if (G.UI.current === 'mixer') {
      const bar = G.UI.el.querySelector('.progress i'); if (bar) bar.style.width = (M.progress * 100) + '%';
    }
  };

  G.Panels = P;
})(window.G);
