/* ============================================================
   Въведение и обучение: пристигане с автобуса, чичо Мито води
   играча стъпка по стъпка (инвентар → миксер → купуване → продажба → сън).
   ============================================================ */
(function (G) {
  'use strict';
  const T = { mito: null, pending: null, typing: null };
  const MITO_POS = [-74, -18];
  const MIXER = { x: -90.5, z: -19.5 };

  const L = {
    l1: 'Ето те! Добре дошъл в Милбрук, момче. Аз съм чичо Мито — братовчед на баща ти. Дойдох с първия автобус, за да те срещна.',
    l2: 'Баща ти ми писа, че имаш лиценз за еликсири, но нямаш работа. Затова подредих нещата тук: тази къща и работилницата отсреща са твои от днес.',
    l3: 'В работилницата има миксер и склад. Ето ти и първите съставки — 4 лимона и 2 захар. С тях се започва.',
    l4: 'Първи урок: отвори инвентара. На компютър — Tab, на телефон — бутона ▦ горе вдясно. Разгледай го и го затвори.',
    l5: 'Браво! Втори урок: застань пред миксера (сивата машина с тенджерата) и натисни E. Кликни върху лимон и захар, за да ги сложиш вътре, и натисни „Смеси“.',
    l6: 'Трети урок: натисни „Вземи в инвентара“. Еликсирът ще се появи в лентата долу.',
    l7: 'Четвърти урок: в парка отсреща работи Мартин — продава съставки. Отиди при него (жълтия маркер) и купи нещо. Ето ти $60 за начало.',
    l8: 'Пети урок: потърси клиент по улицата — името му е над главата. Натисни E и му предложи еликсир. Пазарувай цената в зелената зона; златната носи най-много отношение!',
    l9: 'И последно: когато свършиш работа, спи в леглото в къщата. Така минава денят, а играта се запазва.',
    l10: 'Браво! Това е всичко от мен. Изкачи ранговете, отключи нови доставчици и направи най-добрите еликсири в Милбрук. Успех!'
  };

  const STEPS = [
    { quest: 'Слез от автобуса през вратата отпред вдясно (WASD или джойстика).' },
    { quest: 'Отиди при <b>чичо Мито</b> в двора на къщата отсреща.' },
    { quest: 'Отвори <b>инвентара</b> (Tab / бутона ▦) и го затвори.' },
    { quest: 'Смеси <b>лимон и захар</b> в миксера (E пред миксера в работилницата).' },
    { quest: 'Вземи готовия <b>еликсир</b> от миксера.' },
    { quest: 'Купи съставки от <b>Мартин</b> в парка.' },
    { quest: 'Продай еликсир на <b>клиент</b> по улицата.' },
    { quest: 'Спи в <b>леглото</b> вкъщи, за да мине денят.' }
  ];

  T.init = function () {
    T.mito = G.NPC.createStatic({ id: 'mito', name: 'Чичо Мито', shirt: '#5f8f3f', hat: '#8a6a45', skin: '#e8b58f', label: 'Говори с чичо Мито', sub: 'Твой братовчед', onInteract: () => T.onMito() }, MITO_POS, Math.PI / 2);
    if (G.state && G.state.tutDone) G.NPC.remove(T.mito);
  };

  T.begin = function (st) {
    st.tut = 0; st.tutDone = false; st.tutInv = false; st.tutItems = false; st.tutCash = false;
    G.World.resetBus();
    if (!G.NPC.list.includes(T.mito)) T.mito = G.NPC.createStatic({ id: 'mito', name: 'Чичо Мито', shirt: '#5f8f3f', hat: '#8a6a45', skin: '#e8b58f', label: 'Говори с чичо Мито', sub: 'Твой братовчед', onInteract: () => T.onMito() }, MITO_POS, Math.PI / 2);
    else { T.mito.leaving = false; T.mito.inter.hidden = false; T.mito.group.visible = true; T.mito.group.position.set(MITO_POS[0], G.World.groundAt(MITO_POS[0], MITO_POS[1]), MITO_POS[1]); }
    const fade = document.getElementById('fade');
    fade.classList.add('on');
    setTimeout(() => fade.classList.remove('on'), 500);
    G.Player.teleport(-81.6, G.World.busPos.z); G.Player.yaw = G.Player.targetYaw = -Math.PI / 2; G.Player.pitch = G.Player.targetPitch = 0;
    setTimeout(() => G.HUD.say('„Крайна спирка — Милбрук! Всички слизат.“ — казва шофьорът.', 5), 900);
    setTimeout(() => G.HUD.say(G.IsMobile ? 'Движи се с джойстика вляво. Излез през вратата отпред вдясно.' : 'Движи се с W A S D. Излез през вратата отпред вдясно.', 7), 6500);
    if (G.IsMobile) setTimeout(() => G.HUD.toast('Съвет: гледай с плъзгане вдясно, действай с бутона <b>E</b>.', 'info'), 8000);
  };

  /* Диалог с Мито: текст се появява буква по буква */
  T.say = function (text, btnLabel, onDone, modal) {
    if (!modal) { G.HUD.say('Чичо Мито: ' + text, 9); G.UI.toast('<b>Чичо Мито:</b> ' + text, 'info'); if (onDone) onDone(); return; }
    T.pending = { text, btnLabel, onDone };
    T.flush();
  };
  T.flush = function () {
    if (!T.pending || G.UI.current) return;
    const p = T.pending; T.pending = null;
    const el = G.UI.open('tutorial', `<div class="window" id="dialog" style="width:620px">
      <div class="npc-head">${G.UI.avatar('#5f8f3f', 'М')}<div><div class="nm">Чичо Мито</div><div class="rl">Твой братовчед · обучение</div></div></div>
      <div class="speech" id="t-speech" style="min-height:96px;font-size:16px"><span id="t-typed"></span><span class="caret">▍</span></div>
      <div class="actions"><a href="#" id="t-skip" style="color:var(--muted);font-size:13px;margin-right:auto">Пропусни обучението</a><button class="btn primary" id="t-next" disabled>${p.btnLabel || 'Продължи ▶'}</button></div>
    </div>`);
    if (T.mito) { T.mito.talking = true; G.NPC.facePlayer(T.mito, G.Player.pos); }
    G.UI.onClose = () => { if (T.mito) G.NPC.release(T.mito); };
    const typed = el.querySelector('#t-typed'), next = el.querySelector('#t-next'), caret = el.querySelector('.caret');
    let i = 0; clearInterval(T.typing);
    const done = () => { clearInterval(T.typing); typed.textContent = p.text; next.disabled = false; caret.style.display = 'none'; };
    T.typing = setInterval(() => { i += 1; typed.textContent = p.text.slice(0, i); if (i >= p.text.length) done(); }, 14);
    el.querySelector('#t-speech').addEventListener('click', () => { if (next.disabled) done(); });
    next.addEventListener('click', () => { G.Audio.play('click'); G.UI.close(); if (p.onDone) p.onDone(); });
    el.querySelector('#t-skip').addEventListener('click', e => { e.preventDefault(); T.skip(); });
  };

  T.giveItems = function () { const st = G.state; if (st.tutItems) return; st.tutItems = true; G.Inv.add(st.inv, 'i_lemon', 4); G.Inv.add(st.inv, 'i_sugar', 2); };
  T.giveCash = function () { const st = G.state; if (st.tutCash) return; st.tutCash = true; G.Wallet.add(st, 60, 'От чичо Мито за начало'); G.Audio.play('cash'); G.UI.toast('Чичо Мито ти дава <span class="money">$60</span> за начало.'); };

  T.startTalk = function () {
    const st = G.state;
    st.tut = 2;
    const l3done = () => { T.giveItems(); G.UI.toast('Получени: <b>Лимон ×4</b>, <b>Захар ×2</b>'); };
    const l2done = () => T.say(L.l3, 'Към инвентара ▶', l3done, true);
    const l1done = () => T.say(L.l2, 'Продължи ▶', l2done, true);
    T.say(L.l1, 'Продължи ▶', l1done, true);
  };

  T.onMito = function () {
    const st = G.state;
    if (st.tutDone) return;
    if (st.tut <= 1) { T.startTalk(); return; }
    const hints = { 2: L.l4, 3: L.l5, 4: L.l6, 5: L.l7, 6: L.l8, 7: L.l9 };
    T.say(hints[st.tut] || L.l10, 'Ясно ▶', null, true);
  };

  T.skip = function () {
    const st = G.state;
    T.giveItems(); T.giveCash();
    st.tutDone = true; st.tut = 8; T.pending = null;
    G.UI.close();
    T.leave();
    G.UI.toast('Обучението е пропуснато. Задачите за следващ ранг са в горния ляв ъгъл.', 'info');
    G.Game.checkQuest();
  };

  T.leave = function () {
    if (!T.mito || T.mito.leaving) return;
    T.mito.talking = false; T.mito.inter.hidden = true;
    T.mito.leaving = true; T.mito.leaveTarget = [-30, -28];
  };

  T.outsideBus = function () {
    const p = G.Player.pos, b = G.World.busPos;
    return p.z > b.z + 1.4 || p.z < b.z - 1.4 || p.x < b.x - 5.6 || p.x > b.x + 5.6;
  };

  T.update = function (dt) {
    const st = G.state;
    if (!st || st.tutDone) return;
    T.flush();
    const W = G.World;
    switch (st.tut) {
      case 0:
        if (T.outsideBus()) { st.tut = 1; W.departBus(); if (T.mito) T.mito.wave = 1; setTimeout(() => G.HUD.say('„Това е моята къща! Чичо Мито ми чака в двора…“', 5), 1500); }
        break;
      case 1: {
        const m = T.mito.group.position, d = Math.hypot(m.x - G.Player.pos.x, m.z - G.Player.pos.z);
        if (d < 3.4 && !G.UI.current) { G.NPC.facePlayer(T.mito, G.Player.pos); T.startTalk(); }
        break;
      }
      case 2:
        if (G.UI.current === 'inventory') st.tutInv = true;
        else if (st.tutInv && !G.UI.current) { st.tut = 3; T.say(L.l4.replace('Първи урок: ', 'Браво! '), 'Продължи ▶', () => T.say(L.l5, 'Към миксера ▶', null, true), true); }
        break;
      case 3:
        if (G.Mixer.product) { st.tut = 4; T.say(L.l6, null, null, false); }
        break;
      case 4:
        if (Object.keys(st.products).some(id => G.Inv.count(st.inv, id) > 0)) { st.tut = 5; T.giveCash(); T.say(L.l7, 'Към Мартина ▶', null, true); }
        break;
      case 5:
        if (st.stats.bought) { st.tut = 6; T.say(L.l8, 'Към клиентите ▶', null, true); }
        break;
      case 6:
        if (st.stats.soldCount) { st.tut = 7; T.say(L.l9, 'Ще спя ▶', null, true); }
        break;
      case 7:
        if (st.sleptOnce) { st.tut = 8; T.say(L.l10, 'Благодаря, чичо! ▶', () => { st.tutDone = true; T.leave(); G.UI.toast('<b>Обучението завърши!</b> Виж следващия ранг в горния ляв ъгъл.', 'ok'); }, true); }
        break;
      default: break;
    }
  };

  T.questText = function () {
    const st = G.state, i = Math.min(st.tut, STEPS.length - 1);
    return `<b>Обучение · стъпка ${i + 1}/${STEPS.length}</b>${STEPS[i].quest}`;
  };
  T.waypoint = function () {
    const st = G.state, W = G.World;
    switch (Math.min(st.tut, 7)) {
      case 0: return { x: W.doorPos.x, z: W.doorPos.z, label: 'Изход от автобуса' };
      case 1: return { x: MITO_POS[0], z: MITO_POS[1], label: 'Чичо Мито' };
      case 2: return null;
      case 3: case 4: return { x: MIXER.x, z: MIXER.z, label: 'Миксер' };
      case 5: return { x: G.SUPPLIERS.martin.pos[0], z: G.SUPPLIERS.martin.pos[1], label: 'Мартин' };
      case 6: {
        let best = null;
        for (const n of G.NPC.list) if (n.kind === 'customer' && n.group.visible) { const d = Math.hypot(n.group.position.x - G.Player.pos.x, n.group.position.z - G.Player.pos.z); if (!best || d < best.d) best = { d, n }; }
        return best ? { x: best.n.group.position.x, z: best.n.group.position.z, label: best.n.def.name } : { x: -62.5, z: -14, label: 'Лили' };
      }
      default: return { x: -99.5, z: -41, label: 'Легло' };
    }
  };

  G.Tutorial = T;
})(window.G);
