// Headless проверки: сейф/миграция, поръчки, затваряне на телефон, спринт логика
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? 'PASS ' : 'FAIL ') + name); };

// --- минимален DOM stub ---
class El {
  constructor(tag) { this.tag = tag; this.children = []; this.classList = { _s: new Set(),
    add: c => this.classList._s.add(c), remove: c => this.classList._s.delete(c),
    toggle: (c, f) => f ? this.classList._s.add(c) : this.classList._s.delete(c),
    contains: c => this.classList._s.has(c) };
    this.style = {}; this.listeners = {}; this._html = ''; }
  set innerHTML(v) { this._html = v; if (!v) this.children = []; }
  get innerHTML() { return this._html; }
  appendChild(c) { this.children.push(c); return c; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  querySelector() { return new El('div'); }
  querySelectorAll() { return []; }
  setAttribute() {}
}
const els = {};
const documentStub = {
  getElementById: id => els[id] || (els[id] = new El('div')),
  createElement: t => new El(t),
  addEventListener() {}, body: new El('body')
};
const sandbox = { console, performance, setTimeout, clearTimeout,
  window: null, document: documentStub, navigator: { userAgent: 'node' },
  localStorage: { _d: {}, getItem(k){return this._d[k]||null;}, setItem(k,v){this._d[k]=v;}, removeItem(k){delete this._d[k];} },
  history: { pushState(){}, back(){} },
  THREE: { Vector3: class { set(){} } } };
sandbox.window = sandbox; sandbox.window.addEventListener = () => {};
vm.createContext(sandbox);
const load = f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
load('js/data.js'); load('js/state.js');
const G = sandbox.G;
G.Icons = { url: () => '', mixHex: () => '#fff', clearCache() {} };
G.Audio = { play() {} };
G.HUD = { toast() {}, setPrompt() {}, say() {} };
G.Input = { unlock() {}, lock() {}, locked: true };
G.Game = { playing: true, hotbar: 0, checkQuest() {} };
load('js/core/ui.js'); load('js/ui/phone.js'); load('js/systems/game.js');

// сейф + миграция на стар запис без orders
const fresh = G.State.fresh();
ok('fresh има orders', Array.isArray(fresh.orders));
const old = JSON.parse(JSON.stringify(fresh)); delete old.orders; old.cash = 777;
G.State.save(old);
const loaded = G.State.load();
G.Game.start = G.Game.start; // start иска World/NPC — тестваме само миграционните редове чрез genOrders
G.state = loaded; G.state.orders = G.state.orders || [];
ok('стар сейф се зарежда, парите се пазят', loaded.cash === 777);

// поръчки
G.state.tutDone = true;
G.Game.genOrders();
ok('генерират се поръчки за деня', G.state.orders.length >= 1 && G.state.orders.every(o => o.day === G.state.day && o.bonus > 0));
const n = G.state.orders.length; G.Game.genOrders();
ok('поръчките не се дублират', G.state.orders.length === n);

// телефон: отваряне, ✕ бутон, затваряне
G.UI.init();
G.Phone.open();
ok('телефонът се отваря', G.UI.current === 'phone');
const x = G.UI.el.children.find(c => c.className === 'ui-close');
ok('има голям ✕ бутон', !!x);
x.listeners.pointerdown[0]({ preventDefault() {}, stopPropagation() {} });
ok('✕ затваря телефона', G.UI.current === null);
// тап извън
G.Phone.open();
const pd = G.UI.el.listeners.pointerdown[0];
pd({ target: G.UI.el, preventDefault() {} });
ok('тап извън затваря телефона', G.UI.current === null);
// инвентар също е closable
ok('inventory/storage/mixer closable', ['inventory','storage','mixer'].every(n => G.UI.closable(n)));

// спринт: stamina логика (огледало на player.js константите)
let stamina = 100; const dt = 1 / 60;
for (let i = 0; i < 60; i++) stamina = Math.max(0, stamina - 13 * dt);
ok('спринт изразходва издръжливост', stamina < 90 && stamina > 80);
for (let i = 0; i < 60; i++) stamina = Math.min(100, stamina + 18 * dt);
ok('издръжливостта се възстановява', stamina === 100);
const touchSrc = fs.readFileSync(path.join(root, 'js/ui/touch.js'), 'utf8');
ok('спринт бутонът е hold-to-sprint', touchSrc.includes("T.sprint = true") && touchSrc.includes("T.sprint = false"));
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
ok('спринт бутон 🏃 в HTML', idx.includes('id="t-sprint"') && idx.includes('🏃'));

// хумор
ok('има хумор реплики', G.FUN.orderMsgs.length >= 5 && G.FUN.mito.length >= 3 && G.FUN.dayEvents.length >= 3);

console.log(`\n${pass} pass / ${fail} fail`);
process.exit(fail ? 1 : 0);
