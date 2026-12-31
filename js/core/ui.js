/* ============================================================
   Управление на отворените панели, курсор-предмет, tooltip-и,
   споделени HTMLBuilder-и за слотове и ефекти.
   ============================================================ */
(function (G) {
  'use strict';
  const UI = { current: null, held: null, onClose: null, el: null, cursorEl: null, tipEl: null, mouseX: 0, mouseY: 0 };

  UI.init = function () {
    UI.el = document.getElementById('overlay');
    UI.cursorEl = document.getElementById('cursor-item');
    UI.tipEl = document.getElementById('tooltip');
    document.addEventListener('mousemove', e => {
      UI.mouseX = e.clientX; UI.mouseY = e.clientY;
      if (UI.held) { UI.cursorEl.style.left = e.clientX + 'px'; UI.cursorEl.style.top = e.clientY + 'px'; }
      if (!UI.tipEl.classList.contains('hidden')) UI.placeTip();
    });
    UI.el.addEventListener('mouseover', e => {
      const s = e.target.closest('.slot[data-id]');
      if (s) { UI.showTip(s.getAttribute('data-id')); }
    });
    UI.el.addEventListener('mouseout', e => {
      if (e.target.closest && e.target.closest('.slot[data-id]')) UI.hideTip();
    });
    UI.el.addEventListener('mousedown', e => { if (e.button === 2) e.preventDefault(); });
    // Тап/клик извън панела го затваря (телефон, инвентар и др.)
    UI.el.addEventListener('pointerdown', e => {
      if (e.target === UI.el && UI.closable(UI.current)) { e.preventDefault(); UI.close(); }
    });
    // Android бутон „назад“ затваря панела, вместо да излиза от играта
    window.addEventListener('popstate', () => { if (UI._hist && UI.closable(UI.current)) { UI._fromBack = true; UI.close(); UI._fromBack = false; } });
    UI.el.addEventListener('contextmenu', e => e.preventDefault());
    G.Input.lockChange = locked => {
      document.getElementById('lock-hint').classList.add('hidden');
      if (!locked && G.Game.playing && !UI.current) G.Dialogs.pause();
    };
  };

  UI.canMove = function () { return !UI.current && G.Game.playing; };

  UI.closable = function (name) { return ['phone','inventory','storage','mixer','supplier','deal','mailbox','sleep'].includes(name); };
  UI.open = function (name, html) {
    const was = UI.current;
    if (UI.current !== name) UI.dropHeld();
    UI.el.innerHTML = html;
    // Голям видим ✕ за затваряне (особено на телефон, където тъч бутоните се крият)
    if (UI.closable(name)) {
      const x = document.createElement('button');
      x.className = 'ui-close'; x.textContent = '✕'; x.setAttribute('aria-label', 'Затвори');
      x.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); UI.close(); });
      UI.el.appendChild(x);
      if (was !== name && !UI._hist) { try { history.pushState({ ui: name }, ''); UI._hist = true; } catch (e) {} }
    }
    UI.el.classList.toggle('phone-mode', name === 'phone');
    UI.el.classList.remove('hidden');
    document.body.classList.add('ui-open');
    UI.current = name;
    if (name === 'inventory' && G.state && !G.state.tutDone && G.state.tut === 2) G.state.tutInv = true;   // обучение: стъпка „отвори инвентара“
    G.Input.unlock();
    G.HUD.setPrompt(null);
    return UI.el;
  };
  UI.close = function () {
    if (UI._hist && !UI._fromBack) { UI._hist = false; try { history.back(); } catch (e) {} }
    UI._hist = false;
    const cb = UI.onClose; UI.onClose = null;
    UI.dropHeld();
    UI.hideTip();
    UI.el.classList.add('hidden'); UI.el.innerHTML = '';
    document.body.classList.remove('ui-open');
    UI.current = null;
    if (cb) cb();
    if (G.Game.playing) {
      G.Input.lock();
      setTimeout(() => { if (!G.Input.locked && G.Game.playing && !UI.current) document.getElementById('lock-hint').classList.remove('hidden'); }, 350);
    }
  };
  UI.isOpen = function () { return !!UI.current; };

  /* Курсор-предмет (вземане/пускане) */
  UI.pickup = function (id, qty) {
    UI.held = { id, qty };
    UI.cursorEl.classList.remove('hidden');
    UI.cursorEl.querySelector('img').src = G.Icons.url(id);
    UI.cursorEl.querySelector('.qty').textContent = qty > 1 ? qty : '';
    UI.cursorEl.style.left = UI.mouseX + 'px'; UI.cursorEl.style.top = UI.mouseY + 'px';
    G.Audio.play('pickup');
  };
  UI.dropHeld = function () {
    if (!UI.held) return;
    const left = G.Inv.add(G.state.inv, UI.held.id, UI.held.qty);
    if (left > 0) G.Inv.add(G.state.storage, UI.held.id, left);
    UI.held = null;
    UI.cursorEl.classList.add('hidden');
  };

  /* Tooltip */
  UI.showTip = function (id) {
    const html = UI.tipHTML(id);
    if (!html) return;
    UI.tipEl.innerHTML = html; UI.tipEl.classList.remove('hidden'); UI.placeTip();
  };
  UI.placeTip = function () {
    const w = UI.tipEl.offsetWidth, h = UI.tipEl.offsetHeight;
    let x = UI.mouseX + 18, y = UI.mouseY + 12;
    if (x + w > window.innerWidth) x = UI.mouseX - w - 18;
    if (y + h > window.innerHeight) y = window.innerHeight - h - 10;
    UI.tipEl.style.left = x + 'px'; UI.tipEl.style.top = y + 'px';
  };
  UI.hideTip = function () { UI.tipEl.classList.add('hidden'); };

  /* ---------- HTMLBuilder-и ---------- */
  UI.tierClass = t => 'tier-' + (t || 0) + 'c';
  UI.pills = function (effects, known) {
    let h = '';
    for (const k in effects) {
      const e = G.EFFECTS[k];
      if (!e) continue;
      if (known === false) h += `<span class="pill" style="background:#5a6070;color:#dfe3ea">???</span>`;
      else h += `<span class="pill" style="background:${e.color}">${e.name}${effects[k] > 1 ? ' ×' + effects[k] : ''}</span>`;
    }
    return h;
  };
  UI.tipHTML = function (id) {
    const def = G.ItemDB.get(id);
    if (!def) return '';
    const st = G.state;
    let h = `<div class="t-name ${def.type === 'product' ? UI.tierClass(def.tier) : ''}">${def.name}</div>`;
    if (def.type === 'ingredient') {
      h += `<div class="t-type">Съставка · купува се за $${def.price}</div>`;
      h += `<div>${UI.pills(def.effects, !!st.knownIng[id.slice(2)])}</div>`;
      h += `<div class="t-desc">${def.desc || ''} Смесвай с други съставки, за да направиш еликсир.</div>`;
    } else {
      h += `<div class="t-type">${G.TIERS[def.tier].name} еликсир</div>`;
      h += `<div>${UI.pills(def.effects, true)}</div>`;
      h += `<div class="t-val t-type" style="margin-top:8px">Пазарна стойност <span class="money">$${def.value}</span> за брой</div>`;
      h += `<div class="t-desc">Съставки: ${Object.keys(def.ingredients).map(k => G.INGREDIENTS[G.Craft.ingKey(k)].name).join(', ')}</div>`;
    }
    return h;
  };
  UI.slotHTML = function (slot, index, extra) {
    if (!slot) return `<div class="slot" data-i="${index}"></div>`;
    const def = G.ItemDB.get(slot.id);
    if (!def) return `<div class="slot" data-i="${index}"></div>`;
    const tier = def.type === 'product' ? ' tier-' + def.tier : '';
    return `<div class="slot${tier}${extra || ''}" data-i="${index}" data-id="${slot.id}"><img src="${G.Icons.url(slot.id)}" alt=""><span class="qty">${slot.qty > 1 ? slot.qty : ''}</span></div>`;
  };
  UI.gridHTML = function (list, from, to, hot) {
    let h = '';
    for (let i = from; i < to; i++) h += UI.slotHTML(list[i], i, hot ? ' hot' : '');
    return h;
  };
  UI.avatar = function (color, name) {
    return `<div class="avatar" style="background:${color}">${name.slice(0, 1)}</div>`;
  };

  UI.toast = function (html, kind) { if (G.HUD) G.HUD.toast(html, kind); };

  G.UI = UI;
})(window.G);
