const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Small DOM harness exercises the public module, with a fake RPC and no network.
function harness(username = 'ab', overrides = {}) {
  class Element {
    constructor(tag = 'div') {
      this.tag = tag; this.children = []; this.events = {}; this.className = '';
      this.style = { setProperty() {} }; this.textContent = '';
      this.classList = {
        add: (...names) => { this.className += ' ' + names.join(' '); },
        remove: (...names) => { this.className = this.className.split(' ').filter(x => !names.includes(x)).join(' '); }
      };
    }
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children = items; }
    setAttribute(name, value) { this[name] = value; }
    addEventListener(name, fn) { this.events[name] = fn; }
    click() { if (!this.disabled) return this.events.click?.(); }
    querySelector(selector) { return all(this).find(n => matches(n, selector)); }
    querySelectorAll(selector) { return all(this).filter(n => matches(n, selector)); }
  }
  const all = node => node.children.flatMap(n => [n, ...all(n)]);
  const matches = (node, selector) => selector.split('.').filter(Boolean)
    .every(name => node.className.split(' ').includes(name));
  const root = new Element();
  for (const id of ['tabChallenge', 'panelChallenge', 'challengeCards', 'challengeStatus', 'challengeCelebration']) {
    const node = new Element(); node.id = id; root.append(node);
  }
  const byId = id => all(root).find(n => n.id === id);
  const document = {
    getElementById: byId, createElement: tag => new Element(tag),
    createTextNode: text => { const node = new Element(); node.textContent = text; return node; },
    addEventListener() {}, querySelector: selector => root.querySelector(selector),
    querySelectorAll: selector => root.querySelectorAll(selector), hidden: false
  };
  const window = { addEventListener() {}, matchMedia: () => ({ matches: true }) };
  const calls = [];
  let server = {
    starts_on: '2026-12-24', today: '2026-12-31',
    participants: [
      { username: 'ab', days: ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-28', '2026-12-29', '2026-12-30'] },
      { username: 'moaad', days: ['2026-12-31'] }
    ], ...overrides
  };
  let refreshSignal;
  const client = {
    async rpc(name, args) {
      calls.push({ name, ...args });
      if (args.p_validate) {
        server.starts_on ||= server.today;
        const participant = server.participants.find(p => p.username === args.p_username);
        server.new_validation = !participant.days.includes(server.today);
        if (server.new_validation) participant.days.push(server.today);
      } else server.new_validation = false;
      return { data: structuredClone(server) };
    },
    channel() { return { on(event, options, fn) { refreshSignal = fn; return this; }, subscribe() { return this; } }; },
    removeChannel: async () => {}
  };
  const context = vm.createContext({ window, document, console, Date, Set, Math,
    setInterval: () => 1, clearInterval() {}, setTimeout });
  vm.runInContext(fs.readFileSync(require.resolve('../challenge-avatars.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(require.resolve('../challenge.js'), 'utf8'), context);
  const api = window.ReadingChallenge;
  api.connect(client, { id: username, username }, 'test-password');
  api.open();
  const settle = () => new Promise(resolve => setImmediate(resolve));
  return { api, avatars: window.ChallengeAvatars, root, byId, calls, settle, server, signal: () => refreshSignal?.() };
}

test('only the two participants can open the challenge', async () => {
  const h = harness('someone-else');
  await h.settle();
  assert.equal(h.byId('tabChallenge').hidden, true);
  assert.equal(h.calls.length, 0);
});

test('two 30-day maps, missed days, and pending-day streak', async () => {
  const h = harness(); await h.settle();
  const cards = h.byId('challengeCards').children;
  assert.equal(cards.length, 2);
  assert.equal(cards[0].querySelectorAll('.challenge-cell').length, 30);
  assert.equal(cards[1].querySelectorAll('.challenge-cell').length, 30);
  assert.equal(cards[0].querySelectorAll('.missed').length, 1);
  assert.equal(cards[0].querySelector('.challenge-streak').textContent, 'Streak : 3 jours');
  assert.equal(h.root.querySelectorAll('.challenge-validate').length, 1);
});

test('validation only writes for the signed-in user and cannot be repeated', async () => {
  const h = harness(); await h.settle();
  await h.byId('btnValidateReading').click();
  const writes = h.calls.filter(c => c.p_validate);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].p_username, 'ab');
  assert.equal(h.byId('btnValidateReading').disabled, true);
  await h.byId('btnValidateReading').click();
  assert.equal(h.calls.filter(c => c.p_validate).length, 1);
  assert.equal(h.server.participants[1].days.length, 1);
});

test('avatar evolves on the first and thirtieth validation and no test controls are exposed', async () => {
  for (const day of [1, 30]) {
    const today = '2027-01-29';
    const start = new Date(today + 'T00:00:00Z'); start.setUTCDate(start.getUTCDate() - day + 1);
    const days = Array.from({ length: day - 1 }, (_, i) => {
      const date = new Date(start); date.setUTCDate(date.getUTCDate() + i); return date.toISOString().slice(0, 10);
    });
    const h = harness('ab', { starts_on: day === 1 ? null : start.toISOString().slice(0, 10), today,
      participants: [{ username: 'ab', days }, { username: 'moaad', days: [] }] });
    await h.settle();
    const before = h.root.querySelector('.challenge-card-mine').querySelector('.challenge-avatar')['data-level'];
    await h.byId('btnValidateReading').click();
    const card = h.root.querySelector('.challenge-card-mine');
    assert.equal(card.querySelectorAll('.challenge-cell.done').length, day);
    assert.equal(card.querySelector('.challenge-streak').textContent, `Streak : ${day} jour${day > 1 ? 's' : ''}`);
    assert.equal(card.querySelector('.challenge-avatar')['data-level'], String(day));
    assert.notEqual(card.querySelector('.challenge-avatar')['data-level'], before);
    assert.equal(h.byId('btnValidateReading').disabled, true);
    assert.equal(h.byId('btnChallengeTest'), undefined);
  }
});

test('both mages have 31 distinct frames, outfits and increasing energy levels', async () => {
  const h = harness(); await h.settle();
  for (const username of ['ab', 'moaad']) {
    const stages = Array.from({ length: 31 }, (_, i) => h.avatars.describe(username, i));
    assert.equal(new Set(stages.map(s => `${s.image}|${s.column}|${s.row}`)).size, 31);
    assert.equal(new Set(stages.map(s => s.outfit)).size, 31);
    for (let i = 0; i < stages.length; i++) {
      assert.equal(stages[i].level, i);
      assert.ok(stages[i].column >= 0 && stages[i].column < 4);
      assert.ok(stages[i].row >= 0 && stages[i].row < 3);
      assert.ok(fs.existsSync(require('node:path').join(__dirname, '..', stages[i].image.split('?')[0])));
      if (i) assert.ok(stages[i].energy > stages[i - 1].energy);
    }
  }
  assert.match(h.avatars.describe('ab', 0).hair, /afro/i);
  assert.match(h.avatars.describe('ab', 30).hair, /locks/i);
  assert.equal(new Set(Array.from({ length: 31 }, (_, i) => h.avatars.describe('ab', i).hair)).size, 31);
  assert.equal(h.avatars.describe('ab', -10).level, 0);
  assert.equal(h.avatars.describe('ab', 100).level, 30);
  assert.throws(() => h.avatars.describe('other', 0), /Unknown challenge participant/);
});

test('atlas boundaries use valid occupied cells', async () => {
  const h = harness(); await h.settle();
  for (const [level, suffix, frame] of [[0,'00-10',0],[10,'00-10',10],[11,'11-20',0],[20,'11-20',9],[21,'21-30',0],[30,'21-30',9]]) {
    const d = h.avatars.describe('ab', level);
    assert.ok(d.image.includes(suffix)); assert.equal(d.frame, frame);
  }
});

test('unchanged realtime refresh preserves the continuously levitating DOM', async () => {
  const h = harness(); await h.settle();
  const firstCard = h.byId('challengeCards').children[0];
  h.signal(); await h.settle();
  assert.equal(h.byId('challengeCards').children[0], firstCard);
});

test('peer refresh and account switches do not expose a second validation button', async () => {
  const h = harness('moaad'); await h.settle();
  assert.equal(h.byId('btnValidateReading').disabled, true);
  h.server.participants[0].days.push('2026-12-31');
  h.signal(); await h.settle();
  assert.equal(h.byId('challengeCards').children[0].querySelectorAll('.challenge-cell.done').length, 7);
  h.api.disconnect();
  assert.equal(h.byId('tabChallenge').hidden, true);
  assert.equal(h.byId('challengeCards').children.length, 0);
});

test('future days and duplicate records do not inflate statistics', async () => {
  const h = harness('ab', {
    starts_on: '2026-12-31', today: '2026-12-31',
    participants: [{ username: 'ab', days: ['2026-12-31', '2026-12-31', '2027-01-01'] }, { username: 'moaad', days: [] }]
  });
  await h.settle();
  const card = h.root.querySelector('.challenge-card-mine');
  assert.equal(card.querySelector('.challenge-counters').children[0].children[0].textContent, '1/30');
  assert.equal(card.querySelector('.challenge-streak').textContent, 'Streak : 1 jour');
});

