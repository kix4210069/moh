{
const $ = id => document.getElementById(id), E = Engine;
const nf = new Intl.NumberFormat('fr-FR'), fmt = n => nf.format(n);
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const KEY = 'casino-cerise', START = 1000;
const fresh = () => ({ balance: START, stats: { rounds: 0, staked: 0, won: 0, best: 0 }, last: [], bj: null, sound: false, bet: { slot: 10, chip: 10, bj: 20 } });
let S = fresh();
let hold = 0;          // gains déjà acquis mais pas encore révélés à l'écran
let bets = {}, trail = [], prev = null; // tapis de roulette
const busy = { slot: false, rou: false };
const COL = ['#c81c3c', '#0b6f8f', '#7a3fa6', '#c4660b', '#23161a'];

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const avail = () => S.balance - hold - (busy.rou ? 0 : sum(bets));

/* Son : quelques notes synthétisées, coupées par défaut */
let ac;
const beep = (notes, len = .09) => {
  if (!S.sound) return;
  try {
    ac ??= new AudioContext(); ac.resume();
    notes.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * len;
      o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + len * 1.6);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len * 1.7);
    });
  } catch {}
};
const WIN = [523, 659, 784, 1047];

const say = (id, text, won = false) => { $(id).textContent = text; $(id).classList.toggle('won', won); };
const stake = n => { S.balance -= n; S.stats.staked += n; };
const pay = (payout, staked) => { S.balance += payout; S.stats.rounds++; S.stats.won += payout; S.stats.best = Math.max(S.stats.best, payout - staked); };

const chipsRow = (id, vals, get, set) => {
  const box = $(id);
  box.innerHTML = vals.map((v, i) => `<button data-v="${v}" style="--c:${COL[i]}">${v}</button>`).join('');
  box.onclick = e => { const b = e.target.closest('button'); if (b) { set(+b.dataset.v); save(); draw(); } };
  return () => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === get()));
};
const rows = [
  chipsRow('slotBets', [5, 10, 25, 50, 100], () => S.bet.slot, v => S.bet.slot = v),
  chipsRow('chips', [5, 10, 25, 50, 100], () => S.bet.chip, v => S.bet.chip = v),
  chipsRow('bjBets', [10, 20, 50, 100, 200], () => S.bet.bj, v => S.bet.bj = v),
];

function draw() {
  rows.forEach(f => f());
  const a = avail(), t = S.stats, playing = S.bj && !S.bj.over, out = sum(bets);
  $('bal').textContent = fmt(a);
  $('sound').textContent = S.sound ? 'Son activé' : 'Son coupé';
  $('sound').setAttribute('aria-pressed', S.sound);
  $('refill').hidden = a >= 50 || busy.slot || busy.rou || playing || out > 0;
  $('slotGo').disabled = $('lever').disabled = busy.slot || a < S.bet.slot;
  $('slotGo').textContent = `Lancer pour ${S.bet.slot}`;
  $('rouGo').disabled = busy.rou || !out;
  $('rouGo').textContent = out && !busy.rou ? `Lancer la bille (${fmt(out)} misés)` : 'Lancer la bille';
  $('undo').disabled = $('clear').disabled = busy.rou || !out;
  $('again').disabled = busy.rou || out > 0 || !prev || a < sum(prev);
  $('table').querySelectorAll('button').forEach(b => {
    b.disabled = busy.rou;
    const v = bets[b.dataset.k]; let i = b.querySelector('i');
    if (!v) i?.remove(); else { if (!i) b.append(i = document.createElement('i')); i.textContent = v; }
  });
  // Pendant un tirage, les gains en attente ne sont pas dévoilés ici non plus
  if (!busy.slot && !busy.rou)
    $('stats').innerHTML = [['Parties jouées', t.rounds], ['Jetons misés', t.staked], ['Jetons rendus', t.won], ['Meilleur coup', t.best]]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${fmt(v)}</dd></div>`).join('');
  $('last').innerHTML = S.last.map(n => `<b class="${E.color(n)}">${n}</b>`).join('');
}

/* ---------- Machine à sous ---------- */
const reels = [...document.querySelectorAll('.reel>div')];
const sym = s => `<svg aria-hidden="true"><use href="#${s}"/></svg>`;
let shown = E.windowAt([6, 14, 1]);
const setReel = (i, list) => { reels[i].innerHTML = list.map(sym).join(''); reels[i].style.height = list.length / 3 * 100 + '%'; };
shown.forEach((w, i) => setReel(i, w));

async function slot() {
  const bet = S.bet.slot;
  if (busy.slot || avail() < bet) return;
  busy.slot = true;
  const r = E.spin(bet);
  stake(bet); pay(r.payout, bet); hold += r.payout; save(); draw();
  $('lines').innerHTML = '';
  say('slotMsg', 'Les rouleaux tournent…'); beep([220, 260], .06);
  $('lever').classList.add('pull'); setTimeout(() => $('lever').classList.remove('pull'), 260);
  await Promise.all(reels.map((el, i) => {
    const mid = Array.from({ length: 14 + i * 7 }, () => E.STRIP[E.rnd(E.STRIP.length)]);
    const list = [...r.win[i], ...mid, ...shown[i]];
    setReel(i, list);
    return el.animate([{ transform: `translateY(${-(list.length - 3) / list.length * 100}%)` }, { transform: 'none' }],
      { duration: calm.matches ? 0 : 1000 + i * 450, easing: 'cubic-bezier(.2,.6,.25,1)' }).finished
      .then(() => { setReel(i, r.win[i]); beep([330 + i * 60]); });
  }));
  shown = r.win; hold -= r.payout; busy.slot = false;
  for (const h of r.hits) h.l.slice(0, h.n).forEach((row, c) => reels[c].children[row].classList.add('hit'));
  $('lines').innerHTML = r.hits.map(h => `<polyline points="${h.l.slice(0, h.n).map((row, c) => `${50 + c * 100},${50 + row * 100}`).join(' ')}"/>`).join('');
  const n = r.hits.length, net = r.payout - bet;
  say('slotMsg', !r.payout ? 'Rien cette fois.'
    : net > 0 ? `${n > 1 ? n + ' lignes gagnantes' : 'Ligne gagnante'} : ${fmt(r.payout)} jetons !`
    : `La machine rend ${fmt(r.payout)} jetons sur ${fmt(bet)} misés.`, net > 0);
  if (net > 0) beep(WIN);
  draw();
}
$('slotGo').onclick = $('lever').onclick = slot;
$('pays').innerHTML = Object.entries(E.PAYS).map(([s, x]) => `<li>${sym(s).repeat(3)}<b>× ${x}</b>la mise de la ligne</li>`).join('')
  + `<li>${sym('cerise').repeat(2)}<b>× ${E.PAIR}</b>deux cerises en partant de la gauche</li>`;

/* ---------- Roulette ---------- */
{
  const step = 360 / 37, fill = { rouge: '#c81c3c', noir: '#23161a', vert: '#1d8a5b' };
  const pt = (r, a) => { a = a * Math.PI / 180; return `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`; };
  $('wheel').innerHTML = `<circle r="108" fill="#4a1a10"/><circle r="104" fill="#7a3418"/><circle r="93" fill="#3a120b"/><g id="disc">`
    + E.WHEEL.map((n, i) => `<path d="M0 0L${pt(86, (i - .5) * step)}A86 86 0 0 1 ${pt(86, (i + .5) * step)}Z" fill="${fill[E.color(n)]}" stroke="#ffc63a" stroke-width=".7"/><text transform="rotate(${i * step}) translate(0 -75)" text-anchor="middle" font-size="9" font-weight="800" fill="#fff" font-family="Figtree,sans-serif">${n}</text>`).join('')
    + `<circle r="70" fill="#0008"/><circle r="52" fill="#7a3418" stroke="#ffc63a" stroke-width="2"/>${[0, 90, 180, 270].map(a => `<path transform="rotate(${a})" d="M-3 0L-2-38a4 4 0 1 1 4 0L3 0Z" fill="#ffc63a"/>`).join('')}<circle r="13" fill="#ffc63a"/><circle r="7" fill="#fff1d6"/></g>`
    + `<g id="ball"><circle cy="-61" r="4.6" fill="#fffaf0" stroke="#2a0710" stroke-width=".8"/></g>`;
}
let disc = 0, ball = 0;
const OUT = { pair: 'Pair', impair: 'Impair', rouge: 'Rouge', noir: 'Noir', manque: '1 à 18', passe: '19 à 36' };
{
  const cell = (k, label, cls, w, t, aria = '') => `<button data-k="${k}" class="${cls}" style="--w:${w};--t:${t}"${aria && ` aria-label="${aria}"`}>${label}</button>`;
  let h = cell('n0', 0, 'vert', '1/1/4/2', '1/3/2/6');
  for (let n = 1; n <= 36; n++) {
    const c = Math.ceil(n / 3), m = (n - 1) % 3;
    h += cell('n' + n, n, E.color(n), `${3 - m}/${c + 1}/${4 - m}/${c + 2}`, `${c + 1}/${m + 3}/${c + 2}/${m + 4}`);
  }
  for (let i = 1; i < 4; i++) {
    h += cell('c' + i, '2:1', 'out', `${4 - i}/14/${5 - i}/15`, `14/${i + 2}/15/${i + 3}`, 'Colonne ' + i);
    h += cell('d' + i, ['1 à 12', '13 à 24', '25 à 36'][i - 1], 'out', `4/${i * 4 - 2}/5/${i * 4 + 2}`, `${i * 4 - 2}/2/${i * 4 + 2}/3`);
  }
  ['manque', 'pair', 'rouge', 'noir', 'impair', 'passe'].forEach((k, i) =>
    h += cell(k, OUT[k], k === 'rouge' || k === 'noir' ? k : 'out', `5/${i * 2 + 2}/6/${i * 2 + 4}`, `${i * 2 + 2}/1/${i * 2 + 4}/2`));
  $('table').innerHTML = h;
}
const clearWin = () => $('table').querySelectorAll('.win').forEach(b => b.classList.remove('win'));
$('table').onclick = e => {
  const b = e.target.closest('button'); if (!b || busy.rou) return;
  const v = S.bet.chip, k = b.dataset.k;
  clearWin();
  if (avail() < v) return say('rouMsg', 'Il ne vous reste pas assez de jetons pour cette mise.');
  bets[k] = (bets[k] || 0) + v; trail.push([k, v]); beep([440], .05);
  say('rouMsg', 'Ajoutez des mises ou lancez la bille.'); draw();
};
$('undo').onclick = () => { const [k, v] = trail.pop(); if (!(bets[k] -= v)) delete bets[k]; draw(); };
$('clear').onclick = () => { bets = {}; trail = []; draw(); };
$('again').onclick = () => { clearWin(); bets = { ...prev }; trail = Object.entries(prev); say('rouMsg', 'Mises précédentes replacées.'); draw(); };
$('rouGo').onclick = async () => {
  const total = sum(bets); if (busy.rou || !total) return;
  const i = E.rnd(37), n = E.WHEEL[i], payout = E.roulettePayout(bets, n);
  busy.rou = true; clearWin();
  stake(total); pay(payout, total); hold += payout; save(); draw();
  say('rouMsg', 'Rien ne va plus.');
  const d0 = disc, b0 = ball, opt = { duration: calm.matches ? 0 : 4600, easing: 'cubic-bezier(.15,.55,.3,1)', fill: 'forwards' };
  disc = d0 + 500 + E.rnd(360);
  // La bille tourne en sens inverse et s'arrête dans la case tirée
  const goal = disc + i * 360 / 37;
  ball = goal - 360 * Math.ceil((goal - b0 + 1500) / 360);
  if (innerWidth < 1000) $('wheel').scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  $('ball').firstChild.animate([{ transform: 'translateY(-37px)', offset: 0 }, { transform: 'translateY(-37px)', offset: .55 }, { transform: 'translateY(-10px)', offset: .75 }, { transform: 'translateY(-17px)', offset: .82 }, { transform: 'none', offset: .95 }, { transform: 'none', offset: 1 }], { duration: opt.duration });
  await Promise.all([[$('disc'), d0, disc], [$('ball'), b0, ball]].map(([el, a, b]) => el.animate([{ transform: `rotate(${a}deg)` }, { transform: `rotate(${b}deg)` }], opt).finished));
  hold -= payout; prev = bets; bets = {}; trail = []; busy.rou = false;
  S.last = [n, ...S.last].slice(0, 8); save();
  $('table').querySelector(`[data-k=n${n}]`).classList.add('win');
  const name = `Le ${n}${n ? ', ' + E.color(n) : ''}.`;
  say('rouMsg', name + (payout > total ? ` Vous recevez ${fmt(payout)} jetons !` : payout ? ` Vous récupérez ${fmt(payout)} jetons sur ${fmt(total)}.` : ' Vos mises sont perdues.'), payout > total);
  beep(payout > total ? WIN : [260, 200]); draw();
};

/* ---------- Blackjack ---------- */
const RANK = ['A', 2, 3, 4, 5, 6, 7, 8, 9, 10, 'V', 'D', 'R'], SUIT = ['♠', '♥', '♣', '♦'], SN = ['pique', 'cœur', 'trèfle', 'carreau'];
const card = c => { const s = c / 13 | 0; return `<div class="card ${s % 2 ? 'r' : ''}" role="img" aria-label="${RANK[c % 13]} de ${SN[s]}"><span>${RANK[c % 13]}<br>${SUIT[s]}&#xFE0E;</span><em>${SUIT[s]}&#xFE0E;</em></div>`; };
const EMPTY = '<div class="slot"></div><div class="slot"></div>';
const RES = { bust: 'dépassé', lose: 'perdu', push: 'égalité', win: 'gagné', blackjack: 'blackjack !' };
function table() {
  const g = S.bj, on = g && !g.over;
  $('bjBet').hidden = !!on; $('bjAct').hidden = !on;
  $('dealer').innerHTML = !g ? EMPTY : on ? card(g.dealer[0]) + '<div class="card back" role="img" aria-label="Carte cachée"></div>' : g.dealer.map(card).join('');
  $('dTot').textContent = !g ? '' : E.total(on ? [g.dealer[0]] : g.dealer).t;
  $('hands').innerHTML = !g ? `<div class="hand"><div class="cards">${EMPTY}</div></div>` : g.hands.map((h, i) =>
    `<div class="hand ${on && g.split && i === g.cur ? 'on' : ''}"><div class="cards">${h.cards.map(card).join('')}</div><h2><b>${E.total(h.cards).t}</b> mise ${fmt(h.bet)}${h.result ? ', ' + RES[h.result] : ''}</h2></div>`).join('');
  $('bjGo').disabled = avail() < S.bet.bj;
  $('bjGo').textContent = `Distribuer pour ${S.bet.bj}`;
  if (on) {
    const ok = E.actions(g), b = g.hands[g.cur].bet;
    $('bjAct').querySelectorAll('button').forEach(x => { const a = x.dataset.a; x.disabled = !ok.includes(a) || ((a === 'double' || a === 'split') && avail() < b); });
  }
}
function afterBj() {
  const g = S.bj;
  if (g.over) {
    const staked = sum(g.hands.map(h => h.bet)), net = g.payout - staked;
    pay(g.payout, staked);
    const d = E.total(g.dealer).t;
    say('bjMsg', (d > 21 ? `Le croupier dépasse avec ${d}. ` : '') + (net > 0 ? `Vous recevez ${fmt(g.payout)} jetons !` : net === 0 ? 'Égalité, votre mise vous revient.' : g.payout ? `Vous récupérez ${fmt(g.payout)} jetons sur ${fmt(staked)}.` : 'Le croupier l’emporte.'), net > 0);
    beep(net > 0 ? WIN : [260, 200]);
  } else say('bjMsg', g.split ? `Main ${g.cur + 1} sur 2 : à vous de jouer.` : 'À vous de jouer.');
  save(); draw(); table();
}
$('bjGo').onclick = () => {
  const b = S.bet.bj; if (avail() < b || (S.bj && !S.bj.over)) return;
  stake(b); S.bj = E.deal(b); beep([400, 480], .07); afterBj();
  if (!S.bj.over) $('bjAct').querySelector('button').focus({ preventScroll: true });
};
$('bjAct').onclick = e => {
  const a = e.target.dataset.a, g = S.bj; if (!a || !g || g.over) return;
  if (a === 'double' || a === 'split') { const b = g.hands[g.cur].bet; if (avail() < b) return; stake(b); }
  E.act(g, a); beep([440], .06); afterBj();
  if (g.over) $('bjGo').focus({ preventScroll: true });
};
$('bjBets').addEventListener('click', table);

/* ---------- Navigation et bourse ---------- */
const GAMES = ['machine', 'roulette', 'blackjack'];
function route() {
  const h = location.hash.slice(1), g = GAMES.includes(h) ? h : 'machine';
  for (const x of GAMES) {
    $('g-' + x).hidden = x !== g;
    document.querySelector(`[data-r=${x}]`).hidden = x !== g;
    const a = document.querySelector(`nav a[href="#${x}"]`);
    x === g ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  }
  table();
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
$('sound').onclick = () => { S.sound = !S.sound; save(); draw(); beep(WIN); };
$('refillBtn').onclick = () => { S.balance += START; save(); draw(); table(); };
$('reset').onclick = () => {
  const b = $('reset');
  if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Confirmer : tout effacer'; setTimeout(() => { delete b.dataset.ok; b.textContent = 'Repartir de zéro'; }, 4000); return; }
  if (busy.slot || busy.rou) return;
  S = { ...fresh(), sound: S.sound }; bets = {}; trail = []; prev = null; save(); draw(); table();
  say('bjMsg', 'Choisissez votre mise pour recevoir vos cartes.');
  delete b.dataset.ok; b.textContent = 'Repartir de zéro';
};

const start = data => {
  let d = data?.balance != null ? data : null;
  if (!d) try { d = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (d && Number.isFinite(d.balance)) { const f = fresh(); S = { ...f, ...d, stats: { ...f.stats, ...d.stats }, bet: { ...f.bet, ...d.bet } }; }
  if (S.bj && !S.bj.over) say('bjMsg', 'Votre donne vous attend : à vous de jouer.');
  draw(); route();
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => S);
hot?.ready ? hot.ready(start) : start(hot?.data);
}
