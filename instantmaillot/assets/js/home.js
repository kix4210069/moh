/* Instant Maillot — scripts de la page d'accueil */
(function () {
  'use strict';
  const { DATA, BY_ID, $, $$, cardHTML, scroller, fmt, productName, PROD } = window.IM;
  const S = DATA.sections;

  /* ---------- Grilles produits ---------- */
  $$('[data-section]').forEach(el => { el.innerHTML = (S[el.dataset.section] || []).map(id => cardHTML(BY_ID[id])).join(''); });

  /* ---------- Nouveau en stock (2 rangées défilantes) ---------- */
  const news = $('#im-news');
  news.innerHTML = (S.nouveautes || []).map(id => cardHTML(BY_ID[id])).join('');
  scroller(news, $('#im-news-bar'));

  /* ---------- Championnats ---------- */
  scroller($('#im-champ'), $('#im-champ-bar'), $('#im-champ-prev'), $('#im-champ-next'));

  /* ---------- Manches longues ---------- */
  const ml = $('#im-ml');
  ml.insertAdjacentHTML('beforeend', (S.manchesLongues || []).map(id => cardHTML(BY_ID[id], { small: true })).join(''));
  scroller(ml);

  /* ---------- Concept / Pink / Black ---------- */
  const CONCEPT = {
    conceptDefault: { pc: 'im-concept-pc.jpg', mob: 'im-concept-mob.jpg', link: 'maillot-concept' },
    conceptPink: { pc: 'im-pink-edition.jpg', mob: 'im-pink-edition-mob.jpg', link: 'pink-edition' },
    conceptBlack: { pc: 'im-black-edition.jpg', mob: 'im-black-edition-mob.jpg', link: 'black-edition' }
  };
  const cgrid = $('#im-concept-grid');
  function setConcept(key) {
    const c = CONCEPT[key];
    cgrid.classList.add('is-fading');
    setTimeout(() => {
      cgrid.innerHTML = (S[key] || []).map(id => cardHTML(BY_ID[id])).join('');
      cgrid.classList.remove('is-fading');
    }, 180);
    $('#im-concept-img').src = 'assets/img/' + c.pc;
    $('#im-concept-src').srcset = 'assets/img/' + c.mob;
    $('#im-concept-btn').href = 'collection.html?c=' + c.link;
    $$('[data-ctab]').forEach(b => { const on = b.dataset.ctab === key; b.classList.toggle('is-on', on); if (b.getAttribute('role') === 'tab') b.setAttribute('aria-selected', on); });
  }
  $$('[data-ctab]').forEach(b => b.addEventListener('click', () => setConcept(b.dataset.ctab)));
  cgrid.innerHTML = (S.conceptDefault || []).map(id => cardHTML(BY_ID[id])).join('');

  /* ---------- Vestes : sélecteur de coloris ---------- */
  const jk = $('#im-jk');
  const order = [1, 2, 3, 4, 0, 5, 6, 7]; // ordre des vignettes sur le site d'origine
  const vestes = (S.vestes || []).map(id => BY_ID[id]);
  jk.insertAdjacentHTML('beforeend', order.map((k, n) => {
    const p = vestes[k]; if (!p) return '';
    return `<button type="button" class="jk__th jk__th--${n}${k === 0 ? ' is-on' : ''}" data-jk="${k}" aria-label="${p.color}"><img src="${p.img}" alt="" loading="lazy"></button>`;
  }).join(''));
  function setJacket(k) {
    const p = vestes[k]; if (!p) return;
    const img = $('#im-jk-img');
    img.classList.add('is-swap');
    setTimeout(() => { img.src = p.img; img.alt = productName(p); img.classList.remove('is-swap'); }, 150);
    $('#im-jk-color').textContent = p.color.toUpperCase();
    $('#im-jk-main').href = PROD(p.id);
    $$('.jk__th').forEach(b => b.classList.toggle('is-on', +b.dataset.jk === k));
  }
  $$('.jk__th').forEach(b => b.addEventListener('click', () => setJacket(+b.dataset.jk)));
  setJacket(0);

})();
