// node --test casino/
const test = require('node:test'), assert = require('node:assert');
const E = require('./engine.js');
const c = (r, s = 0) => (r - 1) + 13 * s; // rang 1..13

test('machine à sous : redistribution exacte de 95,5 %', () => {
  let t = 0, hits = 0;
  for (let a = 0; a < 20; a++) for (let b = 0; b < 20; b++) for (let d = 0; d < 20; d++) {
    const p = E.slotScore(E.windowAt([a, b, d]), 5).payout; t += p; hits += p > 0;
  }
  console.log('part de tours gagnants', hits / 8000);
  assert.equal(t, 0.955 * 8000 * 5); // comparaison sur des jetons entiers
});
test('roulette : chaque mise rend 36/37', () => {
  const keys = ['rouge', 'noir', 'pair', 'impair', 'manque', 'passe', 'd1', 'd2', 'd3', 'c1', 'c2', 'c3', ...Array.from({ length: 37 }, (_, i) => 'n' + i)];
  for (const k of keys) assert.equal(E.WHEEL.reduce((s, n) => s + E.rouletteReturn(k, n), 0), 36, k);
  assert.equal(new Set(E.WHEEL).size, 37);
  assert.equal(E.roulettePayout({ n17: 10, noir: 5, d2: 5 }, 17), 385);
});
test('blackjack : totaux', () => {
  assert.deepEqual(E.total([c(1), c(6)]), { t: 17, soft: true });
  assert.deepEqual(E.total([c(1), c(6), c(10)]), { t: 17, soft: false });
  assert.equal(E.total([c(1), c(1), c(9)]).t, 21);
});
test('blackjack : naturels', () => { // ordre : joueur, croupier, joueur, croupier
  assert.equal(E.deal(10, [c(1), c(9), c(13), c(9)]).payout, 25);
  assert.equal(E.deal(10, [c(1), c(1), c(13), c(12)]).payout, 10);
  assert.equal(E.deal(10, [c(9), c(1), c(9), c(12)]).payout, 0);
});
test('blackjack : dépassement, doublement, égalité', () => {
  assert.equal(E.act(E.deal(10, [c(10), c(9), c(6), c(9), c(10)]), 'hit').payout, 0);
  assert.equal(E.act(E.deal(10, [c(5), c(9), c(6), c(9), c(10)]), 'double').payout, 40);
  assert.equal(E.act(E.deal(10, [c(10), c(9), c(8), c(9)]), 'stand').payout, 10);
});
test('blackjack : séparation des as, 21 payé 1 contre 1', () => {
  const g = E.act(E.deal(10, [c(1), c(9), c(1), c(9), c(10), c(5)]), 'split');
  assert.ok(g.over);
  assert.deepEqual(g.hands.map(h => h.result), ['win', 'lose']);
  assert.equal(g.payout, 20);
});
test('blackjack : simulation, jamais bloqué, retour plausible', () => {
  let staked = 0, back = 0;
  for (let i = 0; i < 40000; i++) {
    const g = E.deal(2);
    while (!g.over) E.act(g, E.total(g.hands[g.cur].cards).t < 17 ? 'hit' : 'stand');
    staked += 2; back += g.payout;
  }
  assert.ok(back / staked > .9 && back / staked < 1, String(back / staked));
});
