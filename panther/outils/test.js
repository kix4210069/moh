// Interaction tests against the local copy served at BASE.
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = process.argv[3] || '.';
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) fails++; };

(async () => {
  const b = await chromium.launch();
  const errors = [];

  // ---------- Desktop
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errors.push(e.message));
  p.on('requestfailed', r => errors.push('requestfailed ' + r.url()));
  p.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  await p.goto(BASE, { waitUntil: 'networkidle' });

  // dropdowns
  for (const label of ['Prestations', 'Où nous intervenons', 'En savoir plus']) {
    await p.click(`.nav__parent > button:has-text("${label}")`);
    const open = await p.locator(`.nav__parent:has(> button:has-text("${label}")) .sous-menu`).isVisible();
    ok(open, `dropdown "${label}" opens`);
  }
  await p.mouse.click(10, 600);
  ok(!(await p.locator('.sous-menu').first().isVisible()), 'dropdown closes on outside click');

  // rdv express: invalid then valid
  await p.fill('#rdv-x-tel', '12');
  await p.fill('#rdv-x-ville', 'Marseille');
  await p.click('.carte-rdv button[type=submit]');
  ok(await p.locator('.carte-rdv .champ__erreur').isVisible(), 'rdv-express rejects bad phone');
  await p.fill('#rdv-x-tel', '0612345678');
  await p.click('.carte-rdv button[type=submit]');
  await p.waitForTimeout(1000);
  ok(await p.locator('.carte-rdv [data-etat]').isVisible(), 'rdv-express shows confirmation');

  // devis form
  await p.fill('#plaque-heros', 'ab123cd');
  ok((await p.inputValue('#plaque-heros')) === 'AB-123-CD', 'plate auto-format');
  await p.fill('#cp-heros', '13006');
  await p.fill('#tel-heros', '0712345678');
  ok((await p.inputValue('#tel-heros')) === '07 12 34 56 78', 'phone auto-format');
  await p.click('.carte-verre:not(.parrainage__carte) button[type=submit]');
  await p.waitForTimeout(1000);
  ok(await p.locator('.carte-verre:not(.parrainage__carte) [data-etat]').isVisible(), 'devis form shows confirmation');

  // verifier
  await p.fill('#verif-plaque', 'GH456JK');
  await p.click('[data-verif-form] button');
  await p.waitForTimeout(3000);
  ok(await p.locator('[data-verif-resultat]').isVisible(), 'plate verifier shows result');
  await p.click('[data-verif-refaire]');
  ok(await p.locator('[data-verif-form]').isVisible(), 'verifier reset');

  // city search
  await p.fill('[data-recherche-ville]', 'mars');
  await p.waitForTimeout(500);
  const n = await p.locator('.resultats-villes a').count();
  ok(n > 0, `city search suggests (${n})`);
  const href = await p.locator('.resultats-villes a').first().getAttribute('href');
  await p.locator('.resultats-villes a').first().click();
  await p.waitForLoadState('load');
  ok(/marseille\/index\.html$/.test(p.url()), 'city suggestion navigates: ' + p.url());
  await p.goto(BASE, { waitUntil: 'networkidle' });

  // FAQ
  await p.locator('#faq summary').first().click();
  ok(await p.locator('#faq .reponse').first().isVisible(), 'FAQ item opens');

  // every visible link/button on home resolves
  const links = await p.$$eval('a[href]', as => as.filter(a => a.getClientRects().length).map(a => new URL(a.getAttribute('href'), location.href).href));
  const uniq = [...new Set(links.map(h => h.split('#')[0]))].filter(h => h.startsWith('http://127'));
  let bad = [];
  for (const u of uniq) { const r = await p.request.get(u); if (r.status() !== 200) bad.push(u); }
  ok(bad.length === 0, `${uniq.length} visible internal links on home return 200 ${bad.join(' ')}`);
  const tels = links.filter(h => h.startsWith('tel:'));
  ok(tels.every(h => h === 'tel:+33677125762'), `${tels.length} tel: links OK`);

  // header CTA
  await p.click('.entete__actions .btn');
  await p.waitForLoadState('load');
  ok(/rendez-vous\/index\.html$/.test(p.url()), 'header "Prendre RDV" -> rendez-vous');
  await p.screenshot({ path: OUT + '/rdv.png', fullPage: false });
  // rendez-vous form
  const f = p.locator('form[data-formulaire="rendez-vous"]');
  ok(await f.count() === 1, 'rendez-vous form present');

  // ---------- Mobile
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  m.on('pageerror', e => errors.push('mobile ' + e.message));
  await m.goto(BASE, { waitUntil: 'networkidle' });
  const sw = await m.evaluate(() => document.documentElement.scrollWidth);
  ok(sw <= 390, 'no horizontal scroll on mobile (scrollWidth ' + sw + ')');
  await m.click('.burger');
  await m.waitForTimeout(400);
  ok((await m.locator('#menu').boundingBox()).height > 400 && await m.locator('#menu').isVisible() && (await m.getAttribute('#menu', 'data-ouvert')) === 'true', 'burger opens menu');
  await m.screenshot({ path: OUT + '/mob-menu.png' });
  await m.click('.nav__parent > button:has-text("Prestations")');
  await m.waitForTimeout(300);
  ok(await m.locator('#sm-prestations a').first().isVisible(), 'mobile submenu opens');
  await m.locator('#sm-prestations a').first().click();
  await m.waitForLoadState('load');
  ok(/remplacement-pare-brise\/index\.html$/.test(m.url()), 'mobile submenu link navigates');

  ok(errors.length === 0, 'no JS errors / failed requests ' + errors.join(' | '));
  console.log(fails ? `${fails} FAILURE(S)` : 'ALL PASS');
  await b.close();
  process.exit(fails ? 1 : 0);
})();
