/* ============================================================
   Игрови цикъл: време, дни, сън, поръчки (tutorial), рангове.
   ============================================================ */
(function (G) {
  'use strict';
  const Game = { playing: false, hotbar: 0, questTimer: 0, timeScale: 1 };

  Game.start = function (state) {
    // съвместимост със стари записи
    state.stats = Object.assign({ earned: 0, sold: {}, bigMix: 0, todayEarned: 0, yesterdayEarned: 0 }, state.stats);
    state.modsOn = state.modsOn || { filter: false, conv1: false, conv2: false, boost: false };
    state.modules = state.modules || { filter: false, conv1: false, conv2: false, boost: false };
    state.log = state.log || []; state.orders = state.orders || [];
    G.state = state;
    if (state.tutDone === undefined) state.tutDone = true;   // стари записи без обучение
    G.Icons.clearCache();
    G.UI.el.classList.add('hidden'); G.UI.el.innerHTML = ''; G.UI.current = null;
    G.HUD.show(true); G.HUD.lastCash = null; G.HUD.hotbarSig = '';
    G.Player.init();
    Game.playing = true;
    G.Input.lock();
    for (const n of G.NPC.list) if (n.kind === 'customer') G.NPC.refreshTag(n);
    if (!state.tutDone) G.Tutorial.begin(state);
    else {
      G.HUD.toast('<b>Добре дошъл в Милбрук!</b> Следвай задачата в горния ляв ъгъл.', 'info');
      G.HUD.say(G.IsMobile ? 'Джойстик вляво за движение, плъзгане вдясно за гледане, E за действие.' : 'WASD за движение, мишка за гледане, E за взаимодействие.', 6);
    }
    Game.genOrders(); Game.checkQuest();
  };

  Game.update = function (dt, t) {
    if (G.UI.current === 'pause') return;
    const st = G.state;
    st.time += dt * Game.timeScale; st.playtime = (st.playtime || 0) + dt;
    if (st.time >= 1440) { st.time -= 1440; Game.newDay(); }
    G.NPC.update(dt, t, G.Player.pos);
    G.World.updateCars(dt);
    G.World.updateBus(dt);
    G.World.updateWater(t);
    G.Mixer.update(dt);
    G.Tutorial.update(dt);
    Game.questTimer -= dt;
    if (Game.questTimer <= 0) { Game.questTimer = 0.5; Game.checkQuest(); }
  };

  Game.restock = function () {
    for (const id in G.SUPPLIERS) {
      const base = G.SUPPLIERS[id].stock, s = G.state.stock[id];
      for (const ing in base) s[ing] = Math.max(s[ing] || 0, Math.round(base[ing] * (0.6 + Math.random() * 0.4)));
    }
  };

  /* Поръчки от клиенти по телефона (Schedule-стил loop) */
  Game.genOrders = function () {
    const st = G.state;
    st.orders = (st.orders || []).filter(o => o.day === st.day);
    if (st.orders.length) return;
    const pool = G.CUSTOMERS.filter(c => c.rank <= st.rank && st.customers[c.id] && st.customers[c.id].met);
    const src = pool.length ? pool : G.CUSTOMERS.filter(c => c.rank <= st.rank);
    const shuffled = src.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    st.orders = shuffled.map((c, i) => ({
      id: 'o' + st.day + '_' + c.id, cust: c.id, day: st.day,
      want: c.want[(Math.random() * c.want.length) | 0],
      qty: 1 + ((Math.random() * Math.min(3, c.qty)) | 0),
      bonus: 15 + st.rank * 10 + ((Math.random() * 20) | 0),
      msg: G.FUN.pick(G.FUN.orderMsgs), accepted: false, done: false
    }));
    if (st.orders.length && st.tutDone) G.HUD.toast(`📱 <b>${st.orders.length} нови поръчки</b> в телефона (бутон ☎ → Поръчки).`, 'info');
  };

  Game.newDay = function () {
    const st = G.state;
    st.day++;
    st.stats.yesterdayEarned = st.stats.todayEarned || 0; st.stats.todayEarned = 0;
    st.stats.todayDeals = 0;
    Game.restock();
    Game.genOrders();
    G.HUD.toast(`<b>Нов ден</b> — ${G.DAYS_BG[st.day % 7]}. ${G.FUN.pick(G.FUN.dayEvents)}`, 'info');
    if (Math.random() < 0.5) setTimeout(() => G.HUD.say(G.FUN.pick(G.FUN.mito), 6), 6000);
  };

  Game.sleep = function () {
    const fade = document.getElementById('fade');
    fade.classList.add('on');
    G.Audio.play('sleep');
    const st = G.state;
    const earned = st.stats.todayEarned || 0, deals = st.stats.todayDeals || 0;
    setTimeout(() => {
      st.time = 7 * 60;
      Game.newDay();
      st.sleptOnce = true;
      G.State.save(st);
      setTimeout(() => {
        fade.classList.remove('on');
        G.HUD.toast(`Сънуваш дълбоко. <b>Ден ${st.day + 1}</b> · Вчера печалба <span class="money">$${earned}</span> от ${deals} сделки. Играта е запазена.`, 'ok');
        Game.checkQuest();
      }, 600);
    }, 900);
  };

  Game.afterSale = function () {
    const st = G.state;
    const newRank = G.Rank.check(st);
    if (newRank) {
      G.Audio.play('levelup');
      G.HUD.toast(`<b>Нов ранг: ${newRank.name}!</b> ${G.RANKS[st.rank - 1].unlock}`, 'ok');
      for (const n of G.NPC.list) if (n.kind === 'customer') G.NPC.refreshTag(n);
    }
    Game.checkQuest();
  };

  /* Задача в горния ляв ъгъл: обучение или следващ ранг */
  Game.checkQuest = function () {
    const st = G.state, H = G.HUD;
    if (!st.tutDone) { H.setQuest(G.Tutorial.questText()); st.waypoint = G.Tutorial.waypoint(); return; }
    const p = G.Rank.progress(st);
    if (p.max) H.setQuest('<b>Свободна игра</b>Ти си Магнат! Събирай отношения с клиентите и прави ексклузивни еликсири.');
    else {
      const next = p.reqs.find(r => !r.done);
      H.setQuest(`<b>Следващ ранг: ${G.RANKS[st.rank + 1].name}</b>${next ? next.label + ` (<b>${Math.min(next.current, next.target)}/${next.target}</b>)` : ''}`);
    }
  };

  G.Game = Game;
})(window.G);
