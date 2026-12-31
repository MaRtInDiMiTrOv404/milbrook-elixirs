/* ============================================================
   Състояние на играта, инвентар, база предмети, продукти, рангове.
   Чиста логика без DOM — може да се тества отделно.
   ============================================================ */
(function (G) {
  'use strict';
  const SAVE_KEY = 'millbrook_elixirs_save_v1';

  /* ---------- Състояние ---------- */
  G.State = {
    fresh() {
      const stock = {};
      for (const s in G.SUPPLIERS) { stock[s] = Object.assign({}, G.SUPPLIERS[s].stock); }
      const customers = {};
      for (const c of G.CUSTOMERS) customers[c.id] = { rel: 0, met: false, boughtDay: -1, deals: 0 };
      const st = {
        version: 2, cash: 0, day: 0, time: 7 * 60, rank: 0, tut: 0, tutDone: false,
        inv: new Array(40).fill(null), storage: new Array(24).fill(null),
        knownIng: {}, products: {}, customers, stock,
        modules: { filter: false, conv1: false, conv2: false, boost: false },
        modsOn: { filter: false, conv1: false, conv2: false, boost: false },
        stats: { earned: 0, sold: {}, bigMix: 0, todayEarned: 0, yesterdayEarned: 0 },
        quest: 0, waypoint: null, log: [], playtime: 0, orders: []
      };
      return st;
    },
    save(st) {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(st)); return true; } catch (e) { return false; }
    },
    hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } },
    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        const st = JSON.parse(raw);
        if (!st || typeof st.cash !== 'number' || !Array.isArray(st.inv)) return null;
        return st;
      } catch (e) { return null; }
    },
    clear() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }
  };

  /* ---------- Инвентар ---------- */
  G.Inv = {
    add(list, id, qty) {
      let left = qty;
      const def = G.ItemDB.get(id);
      if (!def) return left;
      const stack = def.stack || 20;
      for (let i = 0; i < list.length && left > 0; i++) {
        const s = list[i];
        if (s && s.id === id && s.qty < stack) { const n = Math.min(stack - s.qty, left); s.qty += n; left -= n; }
      }
      for (let i = 0; i < list.length && left > 0; i++) {
        if (!list[i]) { const n = Math.min(stack, left); list[i] = { id, qty: n }; left -= n; }
      }
      return left;
    },
    remove(list, id, qty) {
      let left = qty;
      for (let i = list.length - 1; i >= 0 && left > 0; i--) {
        const s = list[i];
        if (s && s.id === id) { const n = Math.min(s.qty, left); s.qty -= n; left -= n; if (s.qty <= 0) list[i] = null; }
      }
      return qty - left;
    },
    count(list, id) { let n = 0; for (const s of list) if (s && s.id === id) n += s.qty; return n; },
    has(list, id, qty) { return G.Inv.count(list, id) >= qty; },
    find(list, id) { return list.findIndex(s => s && s.id === id); },
    firstEmpty(list) { return list.findIndex(s => !s); },
    isFull(list) { return list.every(s => s); },
    swap(a, i, b, j) { const t = a[i]; a[i] = b[j]; b[j] = t; }
  };

  /* ---------- База предмети ---------- */
  G.ItemDB = {
    get(id) {
      if (!id) return null;
      if (id.startsWith('i_')) {
        const d = G.INGREDIENTS[id.slice(2)];
        if (!d) return null;
        return { id, type: 'ingredient', name: d.name, effects: d.effects, price: d.price, icon: d.icon, color: d.color, stack: 20, desc: d.desc, supplier: d.supplier };
      }
      if (id.startsWith('p_')) {
        const st = G.state;
        const d = st && st.products ? st.products[id] : null;
        return d || null;
      }
      return null;
    }
  };

  /* ---------- Продукти (миксове) ---------- */
  G.Craft = {
    tierFor(distinct) { return distinct >= 6 ? 3 : distinct >= 4 ? 2 : distinct >= 2 ? 1 : 0; },

    ingKey(id) { return id.startsWith('i_') ? id.slice(2) : id; },

    computeEffects(ingCounts, mods) {
      const eff = {};
      for (const ing in ingCounts) {
        const d = G.INGREDIENTS[G.Craft.ingKey(ing)];
        if (!d) continue;
        const n = ingCounts[ing];
        for (const k in d.effects) eff[k] = (eff[k] || 0) + d.effects[k] * n;
      }
      if (mods.filter) {
        const keys = Object.keys(eff);
        if (keys.length >= 2) {
          let minK = keys[0];
          for (const k of keys) if (eff[k] < eff[minK]) minK = k;
          delete eff[minK];
        }
      }
      if (mods.conv1 && eff.energizing) { eff.focusing = (eff.focusing || 0) + eff.energizing; delete eff.energizing; }
      if (mods.conv2 && eff.relaxing) { eff.recovering = (eff.recovering || 0) + eff.relaxing; delete eff.relaxing; }
      if (mods.boost) { for (const k in eff) eff[k] = Math.round(eff[k] * 1.5); }
      return eff;
    },

    makeId(ingCounts, mods) {
      const parts = Object.keys(ingCounts).sort().map(k => k + ingCounts[k]);
      const m = ['filter', 'conv1', 'conv2', 'boost'].filter(k => mods && mods[k]).map(k => k[0] + k.slice(-1));
      return 'p_' + parts.join('-') + (m.length ? '_' + m.join('') : '');
    },

    /* Връща def на продукт (и го регистрира в state.products, ако е нов) */
    buildProduct(ingCounts, mods) {
      const st = G.state;
      const id = G.Craft.makeId(ingCounts, mods);
      if (st.products[id]) return st.products[id];
      const effects = G.Craft.computeEffects(ingCounts, mods || {});
      const distinct = Object.keys(ingCounts).length;
      const tier = G.Craft.tierFor(distinct);
      let raw = 3, cost = 0;
      const keys = Object.keys(effects);
      for (const k of keys) raw += effects[k] * G.EFFECTS[k].value;
      for (const ing in ingCounts) { const d = G.INGREDIENTS[G.Craft.ingKey(ing)]; if (d) cost += d.price * ingCounts[ing]; }
      keys.sort((a, b) => effects[b] - effects[a]);
      const dom = keys[0] || 'refreshing';
      const sec = keys[1];
      let color = G.EFFECTS[dom].color;
      if (sec) color = G.Icons.mixHex(G.EFFECTS[dom].color, G.EFFECTS[sec].color, 0.35);
      const tierName = tier > 0 ? G.TIERS[tier].name + ' ' : '';
      const name = tierName + G.EFFECTS[dom].adj + ' еликсир' + (tier >= 2 && G.FUN ? ' ' + G.FUN.elixirSuffix[(id.length * 7) % G.FUN.elixirSuffix.length] : '');
      const def = {
        id, type: 'product', name, effects, tier, cost,
        value: Math.max(1, Math.round(raw * G.TIERS[tier].mult)),
        color, icon: 'bottle', stack: 10, ingredients: Object.assign({}, ingCounts),
        desc: G.TIERS[tier].name + ' · ' + distinct + ' съставк' + (distinct === 1 ? 'а' : 'и')
      };
      st.products[id] = def;
      return def;
    }
  };

  /* ---------- Отношения ---------- */
  G.Rel = {
    tier(rel) { for (const t of G.REL_TIERS) if (rel >= t.min) return t; return G.REL_TIERS[G.REL_TIERS.length - 1]; },
    mult(rel) { return 0.9 + 0.5 * Math.max(0, Math.min(100, rel)) / 100; }
  };

  /* ---------- Рангове ---------- */
  G.Rank = {
    progress(st) {
      const r = G.RANKS[st.rank];
      if (!r || !r.reqs) return { reqs: [], allDone: false, max: true, name: r ? r.name : '' };
      const reqs = r.reqs.map(q => {
        const [key, target, extra] = q;
        let cur = 0;
        if (key === 'soldDistinct') cur = Object.keys(st.stats.sold).length;
        else if (key === 'earned') cur = st.stats.earned;
        else if (key === 'relAtLeast') { for (const c in st.customers) if (st.customers[c].rel >= extra) cur++; }
        else if (key === 'bigMix') cur = st.stats.bigMix;
        return { key, target, extra, current: cur, done: cur >= target, label: G.REQ_LABELS[key](target, extra) };
      });
      return { reqs, allDone: reqs.every(x => x.done), max: false, name: r.name };
    },
    check(st) {
      const p = G.Rank.progress(st);
      if (p.max || !p.allDone) return false;
      st.rank++;
      return G.RANKS[st.rank];
    }
  };

  /* ---------- Парично движение с дневник ---------- */
  G.Wallet = {
    add(st, amount, text) {
      st.cash += amount;
      if (amount > 0) { st.stats.earned += amount; st.stats.todayEarned += amount; }
      st.log.unshift({ t: G.DAYS_SHORT[st.day] + ' ' + G.Time.fmt(st.time), text, amt: amount });
      if (st.log.length > 30) st.log.length = 30;
    }
  };

  /* ---------- Часовник ---------- */
  G.Time = {
    fmt(min) {
      const m = Math.floor(min) % (24 * 60);
      const h = Math.floor(m / 60), mm = m % 60;
      return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
    },
    isBetween(hours, time) {
      // hours: [start, end]; end > 24 означава през полунощ
      let [a, b] = hours;
      const h = (time / 60) % 24;
      if (b > 24) { return h >= a || h < (b - 24); }
      return h >= a && h < b;
    }
  };
})(window.G);
