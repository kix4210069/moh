/* Règles des jeux : fonctions pures, sans affichage. Testées par engine.test.js */
const Engine = (() => {
  // Entier uniforme dans [0, n[ (tirage cryptographique, sans biais de modulo)
  const pool = new Uint32Array(256);
  let at = pool.length;
  const next32 = () => { if (at === pool.length) { crypto.getRandomValues(pool); at = 0; } return pool[at++]; };
  const rnd = n => {
    const max = Math.floor(2 ** 32 / n) * n;
    let x; do x = next32(); while (x >= max);
    return x % n;
  };

  /* ---------- Machine à sous ---------- */
  // Bande identique sur les 3 rouleaux : 6 cerises, 5 citrons, 4 prunes, 3 cloches, 2 sept
  const STRIP = 'cerise citron prune cerise cloche citron cerise sept prune citron cerise cloche prune cerise citron sept cerise prune cloche citron'.split(' ');
  // Gains en multiples de la mise par ligne
  const PAYS = { sept: 150, cloche: 50, prune: 24, citron: 10, cerise: 6 };
  const PAIR = 2; // deux cerises en partant de la gauche
  const LINES = [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]];
  const windowAt = stops => stops.map(s => [0, 1, 2].map(r => STRIP[(s + r) % STRIP.length]));
  const linePay = ([a, b, c]) => a === b && b === c ? PAYS[a] : a === 'cerise' && b === 'cerise' ? PAIR : 0;
  const slotScore = (win, bet) => {
    const hits = LINES.map((l, i) => ({ line: i, x: linePay(l.map((r, c) => win[c][r])), l }))
      .filter(h => h.x).map(h => ({ ...h, n: h.x === PAIR ? 2 : 3 }));
    return { hits, payout: hits.reduce((t, h) => t + h.x, 0) * bet / LINES.length };
  };
  const spin = bet => {
    const win = windowAt([0, 0, 0].map(() => rnd(STRIP.length)));
    return { win, ...slotScore(win, bet) };
  };

  /* ---------- Roulette européenne ---------- */
  const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const color = n => n === 0 ? 'vert' : RED.has(n) ? 'rouge' : 'noir';
  // Montant total rendu (mise comprise) pour 1 jeton misé sur `key`
  const rouletteReturn = (key, n) => {
    if (key[0] === 'n' && key !== 'noir') return +key.slice(1) === n ? 36 : 0;
    if (n === 0) return 0;
    if (/^d\d$/.test(key)) return Math.ceil(n / 12) === +key[1] ? 3 : 0;
    if (/^c\d$/.test(key)) return (n - 1) % 3 + 1 === +key[1] ? 3 : 0;
    const ok = { rouge: RED.has(n), noir: !RED.has(n), pair: n % 2 === 0, impair: n % 2 === 1, manque: n <= 18, passe: n > 18 }[key];
    return ok ? 2 : 0;
  };
  const roulettePayout = (bets, n) => Object.entries(bets).reduce((t, [k, v]) => t + v * rouletteReturn(k, n), 0);

  /* ---------- Blackjack ---------- */
  // 6 jeux remélangés à chaque donne. Carte = 0..51 ; rang = c % 13 (0 = as), couleur = c / 13
  const shoe = () => {
    const d = Array.from({ length: 312 }, (_, i) => i % 52);
    // Mélange partiel : seules les 60 premières cartes peuvent servir dans une donne
    for (let i = 0; i < 60; i++) { const j = i + rnd(312 - i); [d[i], d[j]] = [d[j], d[i]]; }
    return d.slice(0, 60);
  };
  const val = c => Math.min(c % 13 + 1, 10);
  const total = cards => {
    let t = cards.reduce((s, c) => s + val(c), 0);
    const soft = cards.some(c => c % 13 === 0) && t <= 11;
    return { t: soft ? t + 10 : t, soft };
  };
  const natural = cards => cards.length === 2 && total(cards).t === 21;

  const deal = (bet, deck = shoe()) => {
    const g = { deck: [...deck], dealer: [], hands: [{ cards: [], bet, done: false }], cur: 0, split: false, over: false };
    const h = g.hands[0];
    h.cards.push(g.deck.shift()); g.dealer.push(g.deck.shift());
    h.cards.push(g.deck.shift()); g.dealer.push(g.deck.shift());
    if (natural(h.cards) || natural(g.dealer)) { h.done = true; settle(g); }
    return g;
  };
  const actions = g => {
    if (g.over) return [];
    const h = g.hands[g.cur], a = ['hit', 'stand'];
    if (h.cards.length === 2) a.push('double');
    if (!g.split && h.cards.length === 2 && val(h.cards[0]) === val(h.cards[1])) a.push('split');
    return a;
  };
  // Modifie g ; l'appelant débite la mise supplémentaire pour double / split
  const act = (g, a) => {
    if (!actions(g).includes(a)) throw new Error('Action impossible : ' + a);
    const h = g.hands[g.cur];
    if (a === 'stand') h.done = true;
    if (a === 'hit') h.cards.push(g.deck.shift());
    if (a === 'double') { h.bet *= 2; h.cards.push(g.deck.shift()); h.done = true; }
    if (a === 'split') {
      const aces = h.cards[0] % 13 === 0;
      g.hands = h.cards.map(c => ({ cards: [c, g.deck.shift()], bet: h.bet, done: aces }));
      g.split = true;
    }
    for (const x of g.hands) if (total(x.cards).t >= 21) x.done = true;
    const next = g.hands.findIndex(x => !x.done);
    if (next >= 0) g.cur = next; else settle(g);
    return g;
  };
  const settle = g => {
    const alive = g.hands.some(h => total(h.cards).t <= 21);
    const bj = !g.split && natural(g.hands[0].cards);
    if (alive && !bj) while (total(g.dealer).t < 17) g.dealer.push(g.deck.shift());
    const d = total(g.dealer).t, dbj = natural(g.dealer);
    for (const h of g.hands) {
      const p = total(h.cards).t;
      const r = p > 21 ? 'bust' : bj && !dbj ? 'blackjack' : dbj && !bj ? 'lose' : d > 21 || p > d ? 'win' : p === d ? 'push' : 'lose';
      h.result = r;
      h.payout = h.bet * { bust: 0, lose: 0, push: 1, win: 2, blackjack: 2.5 }[r];
    }
    g.over = true;
    g.payout = g.hands.reduce((s, h) => s + h.payout, 0);
  };

  return { rnd, STRIP, PAYS, PAIR, LINES, windowAt, slotScore, spin, WHEEL, color, rouletteReturn, roulettePayout, shoe, total, natural, deal, actions, act };
})();
if (typeof module !== 'undefined') module.exports = Engine;
