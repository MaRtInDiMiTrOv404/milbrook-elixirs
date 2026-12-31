/* ============================================================
   Диалози: магазин на доставчик, сделка с клиент, сън, поща,
   пауза и главно меню.
   ============================================================ */
(function (G) {
  'use strict';
  const D = {};
  const hoursTxt = h => `${String(h[0]).padStart(2, '0')}:00 – ${String(h[1] % 24).padStart(2, '0')}:00`;

  /* ---------- Доставчик ---------- */
  D.supplier = function (npc) {
    const st = G.state, def = npc.def;
    const qty = {};
    G.NPC.facePlayer(npc, G.Player.pos);
    const render = () => {
      const stock = st.stock[def.id];
      const rows = Object.keys(stock).map(ing => {
        const d = G.INGREDIENTS[ing], q = qty[ing] || 0;
        const known = st.knownIng[ing];
        return `<div class="item ${stock[ing] <= 0 ? 'locked' : ''}"><img src="${G.Icons.url(d.id)}"><div class="grow"><div class="nm">${d.name} <span class="money">$${d.price}</span></div>
          <div class="ds">${known ? G.UI.pills(d.effects, true) : '<span class="pill" style="background:#5a6070;color:#dfe3ea">???</span>'} · на склад: ${stock[ing]}</div></div>
          <div class="stepper"><button data-q="${ing}|-1" ${q <= 0 ? 'disabled' : ''}>−</button><span>${q}</span><button data-q="${ing}|1" ${q >= stock[ing] ? 'disabled' : ''}>+</button></div>
          <button class="btn small primary" data-buy="${ing}" ${q <= 0 ? 'disabled' : ''}>Купи</button></div>`;
      }).join('');
      G.UI.open('supplier', `<div class="window" id="dialog" style="width:640px">
        <div class="npc-head">${G.UI.avatar(def.shirt, def.name)}<div><div class="nm">${def.name}</div><div class="rl">Доставчик · работи ${hoursTxt(def.hours)}</div></div></div>
        <div class="speech">${def.greeting}</div>
        <div class="list">${rows}</div>
        <div class="actions"><span style="margin-right:auto">Наличност: <span class="money">$${st.cash}</span></span><button class="btn" id="close">Затвори <kbd>E</kbd></button></div>
      </div>`);
      const el = G.UI.el;
      el.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => {
        const [ing, d] = b.getAttribute('data-q').split('|');
        const s = st.stock[def.id], price = G.INGREDIENTS[ing].price;
        let q = (qty[ing] || 0) + (+d);
        if (q < 0) q = 0; if (q > s[ing]) q = s[ing];
        // ограничение по пари
        while (q > 0 && q * price > st.cash) q--;
        qty[ing] = q; G.Audio.play('click'); render();
      }));
      el.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
        const ing = b.getAttribute('data-buy'), q = qty[ing] || 0;
        if (!q) return;
        const price = G.INGREDIENTS[ing].price * q;
        const left = G.Inv.add(st.inv, 'i_' + ing, q);
        const got = q - left;
        if (got <= 0) { G.Audio.play('error'); G.UI.toast('Инвентарът е пълен!', 'bad'); return; }
        if (left) G.Inv.add(st.storage, 'i_' + ing, left);
        st.stock[def.id][ing] -= q; qty[ing] = 0;
        G.Wallet.add(st, -price, `Купих ${G.INGREDIENTS[ing].name} ×${q}`);
        st.stats.bought = (st.stats.bought || 0) + q;
        G.Audio.play('cash');
        G.UI.toast(`Купено: <b>${G.INGREDIENTS[ing].name} ×${q}</b>&nbsp; <span class="money">−$${price}</span>`);
        G.Game.checkQuest(); render();
      }));
      el.querySelector('#close').addEventListener('click', () => D.closeDialog(npc));
    };
    render();
    G.UI.onClose = () => G.NPC.release(npc);
  };

  D.closeDialog = function (npc) { G.UI.close(); if (npc) G.NPC.release(npc); };

  /* ---------- Сделка ---------- */
  D.quote = function (cus, product, rel) {
    const wanted = cus.want, eff = product.effects;
    let match = 0, v = 3;
    for (const w of wanted) { const a = eff[w] || 0; match += Math.min(1, 0.5 + 0.25 * a); }
    for (const k in eff) v += eff[k] * G.EFFECTS[k].value * (wanted.includes(k) ? 1 : 0.25);
    v *= G.TIERS[product.tier].mult;
    const M = match / wanted.length;
    const fair = v * (0.5 + 0.6 * M) * G.Rel.mult(rel);
    return { fair, max: fair * cus.tol, min: fair * 0.6, match: M };
  };

  D.deal = function (npc) {
    const st = G.state, cus = npc.def, cs = st.customers[cus.id];
    G.NPC.facePlayer(npc, G.Player.pos);
    if (cs.boughtDay === st.day) {
      G.UI.open('deal', `<div class="window" id="dialog" style="width:560px">
        <div class="npc-head">${G.UI.avatar(cus.shirt, cus.name)}<div><div class="nm">${cus.name}</div><div class="rl">${G.Rel.tier(cs.rel).name}</div></div></div>
        <div class="speech">Благодаря, но за днес ми стига. Ела утре — ще търся отново ${cus.want.map(w => G.EFFECTS[w].want).join(' и ')}.</div>
        <div class="actions"><button class="btn" id="close">Разбрано</button></div></div>`);
      G.UI.el.querySelector('#close').addEventListener('click', () => D.closeDialog(npc));
      G.UI.onClose = () => G.NPC.release(npc);
      return;
    }
    const S = { productId: null, amount: 1, price: 0, result: null, counter: null };
    const render = () => {
      const products = [];
      for (let i = 0; i < st.inv.length; i++) { const s = st.inv[i]; if (s && s.id.startsWith('p_') && !products.find(p => p.id === s.id)) products.push({ id: s.id, qty: G.Inv.count(st.inv, s.id) }); }
      const tier = G.Rel.tier(cs.rel);
      if (S.productId && G.Inv.count(st.inv, S.productId) <= 0) { S.productId = null; S.price = 0; }
      const def = S.productId ? G.ItemDB.get(S.productId) : null;
      let q = null;
      if (def) { q = D.quote(cus, def, cs.rel); if (!S.price) S.price = Math.round(q.fair); S.price = Math.max(1, Math.min(Math.ceil(q.max * 1.5), S.price)); }
      const maxAmt = def ? Math.min(cus.qty, G.Inv.count(st.inv, S.productId)) : 1;
      S.amount = Math.max(1, Math.min(maxAmt, S.amount));
      const pick = products.length ? products.map(p => `<div class="slot tier-${G.ItemDB.get(p.id).tier}${p.id === S.productId ? ' sel' : ''}" data-p="${p.id}" style="${p.id === S.productId ? 'border-color:#fff;transform:scale(1.06)' : ''}"><img src="${G.Icons.url(p.id)}"><span class="qty">${p.qty}</span></div>`).join('')
        : '<div class="sub">Нямаш еликсири. Смеси нещо в миксера вкъщи.</div>';
      const effHtml = def ? Object.keys(def.effects).map(k => `<span class="pill" style="background:${G.EFFECTS[k].color};${cus.want.includes(k) ? 'outline:2px solid #fff' : 'opacity:0.75'}">${G.EFFECTS[k].name}${def.effects[k] > 1 ? ' ×' + def.effects[k] : ''}${cus.want.includes(k) ? ' ✓' : ''}</span>`).join('') : '';
      const lo = 1, hi = q ? Math.ceil(q.max * 1.5) : 10;
      const pct = x => Math.max(0, Math.min(100, (x - lo) / (hi - lo) * 100));
      const zones = q ? `<div class="slider-zones"><i style="left:0;width:${pct(q.min)}%;background:rgba(255,107,107,0.35)"></i><i style="left:${pct(q.min)}%;width:${pct(q.max) - pct(q.min)}%;background:rgba(111,227,111,0.45)"></i><i style="left:${pct(q.fair * 0.95)}%;width:${pct(q.fair * 1.08) - pct(q.fair * 0.95)}%;background:#f5b942"></i><i style="left:${pct(q.max)}%;width:${100 - pct(q.max)}%;background:rgba(255,107,107,0.5)"></i></div>` : '';
      let resultHtml = '';
      if (S.result === 'ok') resultHtml = `<div class="result ok">${S.resultText}</div>`;
      else if (S.result === 'refuse') resultHtml = `<div class="result bad">${S.resultText}</div>`;
      else if (S.result === 'counter') resultHtml = `<div class="result warn">${S.resultText}<div class="actions" style="margin-top:8px"><button class="btn primary" id="accept-counter">Приеми $${S.counter} за брой</button><button class="btn" id="decline-counter">Откажи</button></div></div>`;
      G.UI.open('deal', `<div class="window" id="dialog" style="width:860px">
        <div class="npc-head">${G.UI.avatar(cus.shirt, cus.name)}<div class="grow"><div class="nm">${cus.name}</div><div class="rl">${tier.name} · отношение ${cs.rel}/100</div><div class="bar" style="width:160px"><i style="width:${cs.rel}%;background:${tier.color}"></i></div></div>
          <div class="ds" style="font-size:12px;color:var(--muted)">Купува до ${cus.qty} броя</div></div>
        <div class="speech">„${cs.met ? 'Здравей отново!' : 'Здравей, аз съм ' + cus.name + '.'} Търся ${cus.want.map(w => G.EFFECTS[w].want).join(', ')}.“<div class="wants">${cus.want.map(w => `<span class="pill" style="background:${G.EFFECTS[w].color}">${G.EFFECTS[w].name}</span>`).join('')}</div></div>
        <div class="row">
          <div class="col" style="width:300px"><div class="grid-label">Твоите еликсири</div><div class="product-pick">${pick}</div></div>
          <div class="col grow"><div class="box"><h3>Сделка</h3>
            ${def ? `<div class="row" style="align-items:center;margin-bottom:8px"><div class="slot tier-${def.tier}" style="width:50px;height:50px"><img src="${G.Icons.url(def.id)}"></div><div><b class="${G.UI.tierClass(def.tier)}">${def.name}</b><div>${effHtml}</div></div></div>
            <div class="kv"><span>Съвпадение с желанията</span><span>${'★'.repeat(Math.max(1, Math.round(q.match * 3)))}${'☆'.repeat(3 - Math.max(1, Math.round(q.match * 3)))}</span></div>
            <div class="kv"><span>Брой</span><div class="stepper"><button id="amt-minus">−</button><span>${S.amount}</span><button id="amt-plus" ${S.amount >= maxAmt ? 'disabled' : ''}>+</button></div></div>
            <div class="kv"><span>Пазарна стойност за брой</span><span class="money">$${def.value}</span></div>
            <div class="kv"><span>Цена за брой</span><span class="price-big" style="font-size:22px">$${S.price}</span></div>
            ${zones}<input type="range" class="zone" id="price" min="${lo}" max="${hi}" value="${S.price}">
            <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-top:2px"><span>Червено: отказ · Зелено: приема · Златно: най-добро отношение</span></div>
            <div class="kv" style="margin-top:6px"><span>Общо</span><span class="money" style="font-size:18px">$${S.price * S.amount}</span></div>
            ${resultHtml}`
            : '<div class="sub">Избери еликсир отляво.</div>'}
          </div></div>
        </div>
        <div class="actions"><button class="btn" id="close">Откажи</button><button class="btn primary" id="offer" ${def && !S.result ? '' : 'disabled'}>Предложи</button></div>
      </div>`);
      const el = G.UI.el;
      el.querySelectorAll('[data-p]').forEach(s => s.addEventListener('click', () => { S.productId = s.getAttribute('data-p'); S.price = 0; S.amount = 1; S.result = null; G.Audio.play('click'); render(); }));
      const slider = el.querySelector('#price');
      if (slider) slider.addEventListener('input', () => { S.price = +slider.value; S.result = null; el.querySelector('.price-big').textContent = '$' + S.price; el.querySelector('.money[style]').textContent = '$' + S.price * S.amount; });
      const am = el.querySelector('#amt-minus'), ap = el.querySelector('#amt-plus');
      if (am) am.addEventListener('click', () => { S.amount = Math.max(1, S.amount - 1); S.result = null; render(); });
      if (ap) ap.addEventListener('click', () => { S.amount = Math.min(maxAmt, S.amount + 1); S.result = null; render(); });
      const offer = el.querySelector('#offer');
      if (offer) offer.addEventListener('click', () => { D.offer(cus, cs, def, S, q); render(); if (S.result === 'ok') G.NPC.refreshTag(npc); });
      el.querySelector('#close').addEventListener('click', () => D.closeDialog(npc));
      const ac = el.querySelector('#accept-counter');
      if (ac) ac.addEventListener('click', () => { S.price = S.counter; D.accept(cus, cs, def, S, q, true); render(); G.NPC.refreshTag(npc); });
      const dc = el.querySelector('#decline-counter');
      if (dc) dc.addEventListener('click', () => D.closeDialog(npc));
    };
    render();
    G.UI.onClose = () => G.NPC.release(npc);
  };

  D.offer = function (cus, cs, def, S, q) {
    const p = S.price;
    if (p > q.max * 1.2) {
      S.result = 'refuse'; S.resultText = G.FUN.pick(G.FUN.dealExpensive) + ` (${cus.name} губи интерес.)`;
      cs.rel = Math.max(0, cs.rel - 3); G.Audio.play('error');
    } else if (p > q.max) {
      S.result = 'counter'; S.counter = Math.round(q.max); S.resultText = `„Толкова не мога да дам. Максимумът ми е $${Math.round(q.max)} за брой.“`;
      G.Audio.play('click');
    } else D.accept(cus, cs, def, S, q, false);
  };

  D.accept = function (cus, cs, def, S, q, wasCounter) {
    const st = G.state, p = S.price, total = p * S.amount;
    const removed = G.Inv.remove(st.inv, def.id, S.amount);
    if (removed < S.amount) { S.result = 'refuse'; S.resultText = 'Нямаш достатъчно бройки.'; return; }
    G.Wallet.add(st, total, `Продадох ${def.name} ×${S.amount} на ${cus.name}`);
    let gain, text;
    const inGold = p >= q.fair * 0.95 && p <= q.fair * 1.08;
    if (wasCounter) { gain = 1; text = `„Добре, договаряме се на $${p}.“ ${cus.name} плаща <span class="money">$${total}</span>. (+1 отношение)`; }
    else if (inGold) { gain = 6; text = `„Честна цена!“ ${cus.name} е доволен и плаща <span class="money">$${total}</span>. (+6 отношение)`; }
    else if (p < q.min) { gain = 4; text = `„Изненадващо изгодно!“ ${cus.name} плаща <span class="money">$${total}</span>. (+4 отношение)`; }
    else { gain = 3; text = `„Ще го взема.“ ${cus.name} плаща <span class="money">$${total}</span>. (+3 отношение)`; }
    cs.rel = Math.min(100, cs.rel + gain); cs.met = true; cs.boughtDay = st.day; cs.deals++;
    if (inGold || gain >= 4) text += ' ' + G.FUN.pick(G.FUN.dealOk);
    // изпълнена телефонна поръчка?
    const ord = (st.orders || []).find(o => o.cust === cus.id && o.day === st.day && !o.done && def.effects[o.want] && S.amount >= o.qty);
    if (ord) { ord.done = true; G.Wallet.add(st, ord.bonus, 'Бонус поръчка: ' + cus.name); text += ` 📱 Поръчка изпълнена! Бонус <span class="money">+$${ord.bonus}</span>.`; if (st.waypoint && st.waypoint.label.includes(cus.name)) st.waypoint = null; }
    st.stats.sold[cus.id] = (st.stats.sold[cus.id] || 0) + S.amount;
    st.stats.soldCount = (st.stats.soldCount || 0) + S.amount;
    st.stats.todayDeals = (st.stats.todayDeals || 0) + 1;
    S.result = 'ok'; S.resultText = text;
    G.Audio.play('cash');
    G.Game.afterSale();
  };

  /* ---------- Сън ---------- */
  D.sleep = function () {
    G.UI.open('sleep', `<div class="window" style="width:420px;text-align:center">
      <h2>Легло</h2><div class="sub">Спиш до 07:00 сутринта. Играта се запазва автоматично.</div>
      <div class="actions" style="justify-content:center"><button class="btn" id="no">Не сега</button><button class="btn primary" id="yes">Спи</button></div></div>`);
    G.UI.el.querySelector('#no').addEventListener('click', () => G.UI.close());
    G.UI.el.querySelector('#yes').addEventListener('click', () => { G.UI.close(); G.Game.sleep(); });
  };

  /* ---------- Поща ---------- */
  D.mailbox = function () {
    const st = G.state;
    const letters = [];
    letters.push({ from: 'Кметство Милбрук', text: 'Добре дошъл в града! Лицензът ти за производство на еликсири е валиден. Успех в бизнеса!' });
    if (st.rank >= 1) letters.push({ from: 'Теди', text: 'Чух, че си се изкачил. Ела в алейта зад центъра — имам по-интересни неща.' });
    if (st.rank >= 2) letters.push({ from: 'Неизвестен подател', text: 'Ако ти трябва нещо екзотично, търси зад склада в промишлената зона след 18:00.' });
    G.UI.open('mailbox', `<div class="window" style="width:480px"><h2>Пощенска кутия</h2>${letters.map(l => `<div class="box" style="margin-bottom:8px"><h3>${l.from}</h3><div style="font-size:14px;line-height:1.45">${l.text}</div></div>`).join('')}<div class="actions"><button class="btn" id="close">Затвори</button></div></div>`);
    G.UI.el.querySelector('#close').addEventListener('click', () => G.UI.close());
  };

  /* ---------- Пауза ---------- */
  D.pause = function () {
    G.UI.open('pause', `<div class="window menu-window">
      <h2 class="center">Пауза</h2>
      <button class="btn primary" id="resume">Продължи</button>
      <button class="btn" id="save">Запази играта</button>
      <button class="btn" id="open-phone">Телефон</button>
      <button class="btn danger" id="new">Нова игра</button>
      <div class="menu-list">
        <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Движение</div><div><kbd>Shift</kbd> Бягане</div>
        <div><kbd>Space</kbd> Скок</div><div><kbd>E</kbd> Взаимодействие</div>
        <div><kbd>Tab</kbd> Инвентар</div><div><kbd>B</kbd> Телефон</div>
        <div><kbd>1</kbd>–<kbd>8</kbd> / колело Лента</div><div><kbd>Esc</kbd> Меню</div>
      </div></div>`);
    const el = G.UI.el;
    el.querySelector('#resume').addEventListener('click', () => G.UI.close());
    el.querySelector('#save').addEventListener('click', () => { if (G.State.save(G.state)) G.HUD.toast('Играта е запазена.', 'info'); else G.HUD.toast('Неуспешно записване.', 'bad'); });
    el.querySelector('#open-phone').addEventListener('click', () => { G.UI.close(); G.Phone.open(); });
    el.querySelector('#new').addEventListener('click', () => {
      el.innerHTML = `<div class="window menu-window"><h2>Нова игра?</h2><div class="sub center">Текущият напредък ще бъде изгубен.</div><div class="actions" style="justify-content:center"><button class="btn" id="no">Отказ</button><button class="btn danger" id="yes">Да, започни наново</button></div></div>`;
      el.querySelector('#no').addEventListener('click', () => D.pause());
      el.querySelector('#yes').addEventListener('click', () => { G.State.clear(); G.Game.start(G.State.fresh()); G.UI.close(); });
    });
  };

  /* ---------- Главно меню ---------- */
  D.menu = function () {
    const has = G.State.hasSave();
    document.getElementById('overlay').innerHTML = `<div class="window menu-window" style="background:rgba(14,16,24,0.9)">
      <div class="title">МИЛБРУК<br><span>ЕЛИКСИРИ</span></div>
      <div class="sub center" style="margin-bottom:14px">Смесвай. Продавай. Изкачи се. — v1.1 · поръчки по телефона 📱</div>
      ${has ? '<button class="btn primary" id="continue">Продължи</button>' : ''}
      <button class="btn ${has ? '' : 'primary'}" id="new">Нова игра</button>
      <div class="menu-list">
        <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Движение</div><div><kbd>Shift</kbd> Бягане</div>
        <div><kbd>Мишка</kbd> Гледане</div><div><kbd>E</kbd> Взаимодействие</div>
        <div><kbd>Tab</kbd> Инвентар</div><div><kbd>B</kbd> Телефон</div>
        <div><kbd>1</kbd>–<kbd>8</kbd> Лента</div><div><kbd>Esc</kbd> Пауза</div>
      </div></div>`;
    document.getElementById('overlay').classList.remove('hidden');
    if (has) document.getElementById('continue').addEventListener('click', () => { const st = G.State.load(); if (st) G.Game.start(st); });
    document.getElementById('new').addEventListener('click', () => { G.State.clear(); G.Game.start(G.State.fresh()); });
  };

  G.Dialogs = D;
})(window.G);
