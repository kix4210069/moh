/* =========================================================
   MaxiKits — logique du site (vanilla JS, sans dépendance)
   Header / footer partagés, panier (localStorage), recherche,
   devises, slider, carrousels et pages (boutique, produit,
   panier, commande, compte, pages d'information).
   ========================================================= */
(function () {
  "use strict";

  var PRODUCTS = window.MK_PRODUCTS || [];
  var MENU = window.MK_MENU || { football: [], nba: [], nhl: [] };
  var FREE_SHIPPING = 74.99;
  var SHIPPING_FEE = 6.99;
  var EXPRESS_FEE = 12.99;

  /* ---------- Utilitaires ---------- */
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); };
  var qs = function (k) { return new URLSearchParams(location.search).get(k); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var byId = function (id) { return PRODUCTS.filter(function (p) { return p.id === id; })[0]; };

  /* ---------- Devises ---------- */
  var CURRENCIES = {
    EUR: { label: "Euro (€) - EUR", rate: 1, fmt: function (v) { return v.toFixed(2).replace(".", ",") + "€"; } },
    USD: { label: "United States dollar ($) - USD", rate: 1.087, fmt: function (v) { return "$" + v.toFixed(2).replace(".", ","); } },
    GBP: { label: "Pound sterling (£) - GBP", rate: 0.855, fmt: function (v) { return "£" + v.toFixed(2); } },
    INR: { label: "Indian rupee (₹) - INR", rate: 90.4, fmt: function (v) { return "₹" + v.toFixed(2); } },
    QAR: { label: "Qatari riyal (ر.ق) - QAR", rate: 3.93, fmt: function (v) { return v.toFixed(2).replace(".", ",") + " ر.ق"; } },
    SAR: { label: "Saudi riyal (ر.س) - SAR", rate: 4.07, fmt: function (v) { return v.toFixed(2) + " ر.س"; } }
  };
  var currency = store.get("mk_currency", "EUR");
  if (!CURRENCIES[currency]) currency = "EUR";
  function money(eur) { var c = CURRENCIES[currency]; return c.fmt(eur * c.rate); }

  /* ---------- Icônes ---------- */
  var ICON = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7.5"/><path d="m20.5 20.5-4.2-4.2" stroke-linecap="round"/></svg>',
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 7h14l-1 14H6L5 7Z" stroke-linejoin="round"/><path d="M9 7V5.5a3 3 0 0 1 6 0V7"/><path d="M5.5 11h13"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="4.2"/><path d="M3.8 21c.9-4.2 4.2-6.5 8.2-6.5s7.3 2.3 8.2 6.5" stroke-linecap="round"/></svg>',
    burger: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    fb: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-1.6 19.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0 0 12 2Z"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M17.8 3h3.1l-6.8 7.7 8 10.3h-6.2l-4.9-6.3L5.4 21H2.3l7.2-8.3L1.8 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z"/></svg>',
    tg: '<svg viewBox="0 0 24 24"><path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.5 13.2 1.8 11.7c-1-.3-1-1 .2-1.5L20.6 3c.9-.3 1.6.2 1.3 1.3Z"/></svg>',
    ig: '<svg viewBox="0 0 24 24"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4ZM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4ZM21.9 7c-.1-1.6-.4-3-1.6-4.2C19.1 1.6 17.6 1.2 16 1.1 14.4 1 9.6 1 8 1.1 6.4 1.2 5 1.5 3.7 2.7 2.5 3.9 2.2 5.4 2.1 7 2 8.6 2 13.4 2.1 15c.1 1.6.4 3 1.6 4.2 1.2 1.2 2.7 1.6 4.3 1.6 1.6.1 6.4.1 8 0 1.6-.1 3-.4 4.2-1.6 1.2-1.2 1.6-2.7 1.6-4.2.1-1.6.1-6.4 0-8Z"/></svg>'
  };

  /* ---------- Libellés catégories ---------- */
  var CAT_NAMES = {
    "coupe-du-monde-2026": "Coupe du Monde 2026", "rugby": "Rugby", "accessoires": "Accessoires",
    "coupe-vent": "Vestes & Coupe-vent", "survetement": "Collection Training", "retro": "Rétro / Vintage",
    "enfant": "Enfant", "cadeau": "Cartes cadeaux", "nba": "NBA", "nhl": "NHL", "football": "Football",
    "france": "France", "portugal": "Portugal", "colombie": "Colombie", "nouveautes": "Nouveautés", "best": "Les plus vendus"
  };
  ["football", "nba", "nhl"].forEach(function (k) {
    (MENU[k] || []).forEach(function (col) {
      col.items.forEach(function (it) { if (!CAT_NAMES[it[1]]) CAT_NAMES[it[1]] = it[0]; });
    });
  });
  // Équipes rattachées aux grandes catégories (NBA / NHL / Football)
  var GROUP_OF = {};
  ["football", "nba", "nhl"].forEach(function (k) {
    (MENU[k] || []).forEach(function (col) { col.items.forEach(function (it) { GROUP_OF[it[1]] = k; }); });
  });
  function catName(slug) { return CAT_NAMES[slug] || slug.replace(/-/g, " ").replace(/\b\w/g, function (m) { return m.toUpperCase(); }); }
  function inCat(p, slug) {
    if (!slug) return true;
    if (slug === "nouveautes") return p.section === "new";
    if (slug === "best") return p.section === "best";
    if (slug === "football") return p.kind !== "cadeau";
    return p.cats.indexOf(slug) > -1;
  }

  /* =========================================================
     PANIER
     ========================================================= */
  var cart = store.get("mk_cart", []);
  function saveCart() { store.set("mk_cart", cart); renderCartUI(); }
  function cartCount() { return cart.reduce(function (s, i) { return s + i.qty; }, 0); }
  function cartSubtotal() { return cart.reduce(function (s, i) { return s + i.unit * i.qty; }, 0); }
  // Offre : 3 maillots achetés = +1 offert (4 au panier), 4 achetés = +2 offerts (6 au panier)
  function cartDiscount() {
    var units = [];
    cart.forEach(function (i) { var p = byId(i.id); if (p && p.kind === "maillot") for (var n = 0; n < i.qty; n++) units.push(p.price); });
    var n = units.length; var free = Math.floor(n / 6) * 2 + (n % 6 >= 4 ? 1 : 0);
    units.sort(function (a, b) { return a - b; });
    var d = 0; for (var k = 0; k < free; k++) d += units[k];
    return { free: free, amount: d };
  }
  function addToCart(item) {
    var key = [item.id, item.size, item.nameTop, item.number, item.nameBottom, (item.badges || []).join("|")].join("::");
    var found = cart.filter(function (i) { return i.key === key; })[0];
    if (found) found.qty += item.qty; else { item.key = key; cart.push(item); }
    saveCart();
  }
  function setQty(key, q) {
    cart = cart.map(function (i) { if (i.key === key) i.qty = Math.max(1, Math.min(99, q)); return i; });
    saveCart();
  }
  function removeItem(key) { cart = cart.filter(function (i) { return i.key !== key; }); saveCart(); }
  function itemMeta(i) {
    var m = [];
    if (i.size) m.push((i.sizeLabel || "Taille") + " : " + i.size);
    if (i.nameTop) m.push("Nom (haut) : " + i.nameTop);
    if (i.number) m.push("Numéro : " + i.number);
    if (i.nameBottom) m.push("Nom (bas) : " + i.nameBottom);
    if (i.badges && i.badges.length) m.push("Badges : " + i.badges.join(", "));
    return m.map(esc).join("<br>");
  }

  /* =========================================================
     HEADER & FOOTER
     ========================================================= */
  function megaHTML(cols, two) {
    return '<div class="mega"><div class="mega__inner' + (two ? " mega__inner--2" : "") + '">' +
      cols.map(function (c) {
        return '<div class="mega__col"><div class="mega__title">' + esc(c.title) + "</div>" +
          c.items.map(function (it) { return '<a href="boutique.html?cat=' + encodeURIComponent(it[1]) + '">' + esc(it[0]) + "</a>"; }).join("") + "</div>";
      }).join("") + "</div></div>";
  }
  function buildHeader() {
    var el = $("#site-header"); if (!el) return;
    var cat = qs("cat"); var page = document.body.dataset.page;
    var act = function (c) { return c ? " is-active" : ""; };
    var grp = cat && GROUP_OF[cat];
    el.className = "header";
    el.innerHTML =
      '<div class="header__inner">' +
      '<a class="header__logo" href="index.html" aria-label="Maxi Kits — accueil"><img src="images/cropped-3d_Mockup_2-removebg-preview.png" alt="Maxi Kits" width="150" height="67"></a>' +
      '<button class="icon-btn burger" id="burger" aria-label="Ouvrir le menu">' + ICON.burger + "</button>" +
      '<nav class="nav" aria-label="Menu principal"><ul class="nav__list">' +
      '<li class="nav__item"><a class="nav__link' + act(page === "shop" && !cat) + '" href="boutique.html">Boutique</a></li>' +
      '<li class="nav__item"><a class="nav__link' + act(cat === "coupe-du-monde-2026") + '" href="boutique.html?cat=coupe-du-monde-2026">Coupe du Monde 2026</a></li>' +
      '<li class="nav__item"><a class="nav__link' + act(grp === "football" || cat === "football") + '" href="boutique.html?cat=football" aria-haspopup="true">Football</a>' + megaHTML(MENU.football) + "</li>" +
      '<li class="nav__item"><a class="nav__link' + act(grp === "nba" || cat === "nba") + '" href="boutique.html?cat=nba" aria-haspopup="true">NBA</a>' + megaHTML(MENU.nba, true) + "</li>" +
      '<li class="nav__item"><a class="nav__link' + act(grp === "nhl" || cat === "nhl") + '" href="boutique.html?cat=nhl" aria-haspopup="true">NHL</a>' + megaHTML(MENU.nhl, true) + "</li>" +
      '<li class="nav__item"><a class="nav__link' + act(cat === "rugby") + '" href="boutique.html?cat=rugby">Rugby</a></li>' +
      '<li class="nav__item"><a class="nav__link' + act(cat === "accessoires") + '" href="boutique.html?cat=accessoires" aria-haspopup="true">Accessoires</a>' +
      megaHTML([{ title: "Accessoires", items: [["Chaussettes", "accessoires"], ["Carte cadeau", "cadeau"]] }], true) + "</li>" +
      "</ul></nav>" +
      '<div class="header__actions">' +
      '<button class="icon-btn" id="openSearch" aria-label="Rechercher">' + ICON.search + "</button>" +
      '<button class="icon-btn" id="openCart" aria-label="Panier">' + ICON.bag + '<span class="cart-count" id="cartCount">0</span></button>' +
      '<a class="icon-btn header__account-icon" href="compte.html" aria-label="Compte">' + ICON.user + "</a>" +
      '<a class="header__account" href="compte.html">Compte</a>' +
      "</div></div>";

    // Calques : overlay, panier, menu mobile, recherche, toast, retour haut
    var layer = document.createElement("div");
    layer.innerHTML =
      '<div class="overlay" id="overlay"></div>' +
      '<aside class="drawer drawer--right" id="cartDrawer" aria-label="Panier" aria-hidden="true">' +
      '<div class="drawer__head"><span class="drawer__title">Panier</span><button class="drawer__close" data-close aria-label="Fermer">×</button></div>' +
      '<div class="drawer__body" id="miniCart"></div><div class="drawer__foot" id="miniCartFoot"></div></aside>' +
      '<aside class="drawer drawer--left" id="menuDrawer" aria-label="Menu" aria-hidden="true">' +
      '<div class="drawer__head"><span class="drawer__title">Menu</span><button class="drawer__close" data-close aria-label="Fermer">×</button></div>' +
      '<div class="drawer__body"><nav class="mnav">' + mobileNavHTML() + "</nav></div></aside>" +
      '<div class="search-panel" id="searchPanel" aria-hidden="true"><div class="search-panel__inner">' +
      '<form class="search-form" id="searchForm" action="boutique.html" role="search">' +
      '<input type="search" name="q" id="searchInput" placeholder="Rechercher un maillot, une équipe…" autocomplete="off" aria-label="Rechercher">' +
      '<button type="submit" aria-label="Lancer la recherche">' + ICON.search + '</button><button type="button" class="search-close" data-close aria-label="Fermer">×</button></form>' +
      '<div class="search-hint" id="searchHint">Recherches populaires : <a href="boutique.html?q=France">France</a><a href="boutique.html?q=Paris SG">Paris SG</a><a href="boutique.html?q=Tottenham">Tottenham</a><a href="boutique.html?q=Player">Version Player</a><a href="boutique.html?q=Survêtement">Survêtement</a></div>' +
      '<div class="search-results" id="searchResults"></div></div></div>' +
      '<div class="toast" id="toast" role="status" aria-live="polite"></div>' +
      '<button class="to-top" id="toTop" aria-label="Retour en haut">↑</button>';
    document.body.appendChild(layer);
  }
  function mobileNavHTML() {
    var group = function (label, cols) {
      return '<div class="mnav__group"><button class="mnav__toggle" type="button">' + esc(label) + '</button><div class="mnav__sub">' +
        cols.map(function (c) {
          return '<div class="mnav__group"><button class="mnav__toggle" type="button">' + esc(c.title) + '</button><div class="mnav__sub">' +
            c.items.map(function (it) { return '<a href="boutique.html?cat=' + encodeURIComponent(it[1]) + '">' + esc(it[0]) + "</a>"; }).join("") + "</div></div>";
        }).join("") + "</div></div>";
    };
    return '<a href="boutique.html">Boutique</a><a href="boutique.html?cat=coupe-du-monde-2026">Coupe du Monde 2026</a>' +
      group("Football", MENU.football) + group("NBA", MENU.nba) + group("NHL", MENU.nhl) +
      '<a href="boutique.html?cat=rugby">Rugby</a><a href="boutique.html?cat=accessoires">Accessoires</a>' +
      '<a href="compte.html">Mon compte</a><a href="panier.html">Panier</a>';
  }

  function buildFooter() {
    var el = $("#site-footer"); if (!el) return;
    var lang = store.get("mk_lang", "fr");
    el.innerHTML =
      '<div class="footer"><div class="footer__grid">' +
      '<div class="footer__brand"><a class="footer__logo" href="index.html"><img src="images/LOGO-MAXIKITS-ALLONGER-RETOUCHE-1024x192.png" alt="Maxi Kits" width="129" height="24"></a>' +
      '<p class="footer__warning"><b>Attention</b> :<br>Visitez uniquement le site officiel <b>MaxiKits.com</b>.<br>Faites attention aux URLs similaires qui pourraient compromettre votre sécurité personnelle.</p>' +
      '<a class="footer__mail" href="mailto:contact@maxikits.com">contact@maxikits.com</a>' +
      '<div class="socials"><a href="https://www.facebook.com/profile.php?id=100086729644069" target="_blank" rel="noopener" aria-label="Facebook">' + ICON.fb + '</a>' +
      '<a href="https://x.com/maxiikits" target="_blank" rel="noopener" aria-label="Twitter">' + ICON.x + '</a>' +
      '<a href="https://t.me/+Ba3u8-HTXYVhODc0" target="_blank" rel="noopener" aria-label="Telegram">' + ICON.tg + "</a></div></div>" +
      '<div><h4>Information</h4><div class="footer__links">' +
      '<a href="page.html?p=faq">FAQ’s</a><a href="page.html?p=suivi">Suivre ma commande</a><a href="page.html?p=affiliation">Affiliation</a>' +
      '<a href="page.html?p=confidentialite">Politique de confidentialité</a><a href="page.html?p=cgv">Conditions Générales de Vente</a>' +
      '<a href="page.html?p=livraison">Politique de Livraison</a><a href="page.html?p=mentions">Mentions légales</a><a href="page.html?p=remboursement">Refund policy</a></div></div>' +
      '<div><h4>Compte</h4><div class="footer__account"><a class="btn btn--blue" href="compte.html?tab=login">Se connecter</a><a class="btn btn--dark" href="compte.html?tab=register">S\'inscrire</a></div></div>' +
      '<div class="footer__lang"><h4>Langue</h4><label class="select-pill"><span class="sr-only">Langue</span><select id="langSelect">' +
      '<option value="fr"' + (lang === "fr" ? " selected" : "") + '>🇫🇷 Français</option><option value="es"' + (lang === "es" ? " selected" : "") + '>🇪🇸 Español</option><option value="en"' + (lang === "en" ? " selected" : "") + ">🇺🇸 English</option></select></label>" +
      '<h4>Devise</h4><label class="select-pill select-pill--light"><span class="sr-only">Devise</span><select id="currencySelect">' +
      Object.keys(CURRENCIES).map(function (k) { return '<option value="' + k + '"' + (k === currency ? " selected" : "") + ">" + CURRENCIES[k].label + "</option>"; }).join("") +
      "</select></label></div></div></div>" +
      '<div class="footer-bar"><div class="footer-bar__inner"><p>© Maxi Kits ' + new Date().getFullYear() + '. Tous droits réservés.</p>' +
      '<div class="payments"><span>Paiements sécurisés</span>' +
      '<img src="images/master-card-logo65bb1d78967cc.png" alt="Mastercard"><img src="images/visa-pay-logo65bb1d77adada.png" alt="Visa">' +
      '<img src="images/american-express-logo65bb1d798e695.png" alt="American Express"><img src="images/applepay-240x112.png" alt="Apple Pay"><img src="images/gpay-logo.png" alt="Google Pay"></div></div></div>';
  }

  /* ---------- Ouverture / fermeture des panneaux ---------- */
  var openPanel = null;
  function open(id) {
    close();
    var p = document.getElementById(id); if (!p) return;
    p.classList.add("is-open"); p.setAttribute("aria-hidden", "false");
    $("#overlay").classList.add("is-open"); document.body.classList.add("no-scroll");
    openPanel = p;
    if (id === "searchPanel") setTimeout(function () { $("#searchInput").focus(); }, 300);
  }
  function close() {
    $$(".drawer.is-open, .search-panel.is-open, .modal.is-open").forEach(function (p) { p.classList.remove("is-open"); p.setAttribute("aria-hidden", "true"); });
    var o = $("#overlay"); if (o) o.classList.remove("is-open");
    document.body.classList.remove("no-scroll"); openPanel = null;
  }
  function toast(html, ms) {
    var t = $("#toast"); t.innerHTML = html; t.classList.add("is-show");
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove("is-show"); }, ms || 3200);
  }

  function bindGlobal() {
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (t.closest("#openCart")) { e.preventDefault(); open("cartDrawer"); return; }
      if (t.closest("#openSearch")) { e.preventDefault(); open("searchPanel"); return; }
      if (t.closest("#burger")) { e.preventDefault(); open("menuDrawer"); return; }
      if (t.closest("[data-close]") || t.id === "overlay" || t.classList.contains("modal")) { close(); return; }
      var tg = t.closest(".mnav__toggle");
      if (tg) { tg.parentNode.classList.toggle("is-open"); return; }
      var rm = t.closest("[data-remove]");
      if (rm) { removeItem(rm.dataset.remove); return; }
      var q = t.closest("[data-qty]");
      if (q) { var it = cart.filter(function (i) { return i.key === q.dataset.key; })[0]; if (it) setQty(it.key, it.qty + Number(q.dataset.qty)); return; }
      if (t.closest("#toTop")) { window.scrollTo({ top: 0, behavior: "smooth" }); }
    });
    document.addEventListener("change", function (e) {
      var t = e.target;
      if (t.matches("[data-qty-input]")) { setQty(t.dataset.key, parseInt(t.value, 10) || 1); }
      if (t.id === "currencySelect") {
        currency = t.value; store.set("mk_currency", currency);
        toast("Devise : " + esc(CURRENCIES[currency].label)); refreshPrices();
      }
      if (t.id === "langSelect") {
        store.set("mk_lang", t.value);
        var n = { fr: "Français", es: "Español", en: "English" }[t.value];
        toast("Langue sélectionnée : " + n + (t.value !== "fr" ? " — traduction bientôt disponible" : ""));
      }
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    window.addEventListener("scroll", function () { var b = $("#toTop"); if (b) b.classList.toggle("is-show", window.scrollY > 600); }, { passive: true });

    // Recherche instantanée
    var input = $("#searchInput");
    input.addEventListener("input", function () {
      var q = input.value.trim();
      var res = q.length < 2 ? [] : searchProducts(q).slice(0, 10);
      $("#searchHint").style.display = q.length < 2 ? "" : "none";
      $("#searchResults").innerHTML = q.length < 2 ? "" : (res.length ? res.map(cardHTML).join("") :
        '<p style="grid-column:1/-1">Aucun produit trouvé pour « ' + esc(q) + " ».</p>");
    });
  }
  function norm(s) { return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function searchProducts(q) {
    var words = norm(q).split(/\s+/).filter(Boolean);
    return PRODUCTS.filter(function (p) {
      var hay = norm(p.name + " " + p.team + " " + p.kind + " " + p.cats.map(catName).join(" "));
      return words.every(function (w) { return hay.indexOf(w) > -1; });
    });
  }

  /* ---------- Rendu panier (compteur + mini-panier) ---------- */
  function shipBarHTML(sub) {
    var left = FREE_SHIPPING - sub; var pct = Math.min(100, (sub / FREE_SHIPPING) * 100);
    return '<div class="ship-bar">' + (left > 0 ? "Plus que <strong>" + money(left) + "</strong> pour la livraison gratuite !" : "🎉 Vous bénéficiez de la <strong>livraison gratuite</strong> !") +
      '<div class="ship-bar__track"><div class="ship-bar__fill" style="width:' + pct + '%"></div></div></div>';
  }
  function renderCartUI() {
    var c = $("#cartCount"); if (c) c.textContent = cartCount();
    var body = $("#miniCart"), foot = $("#miniCartFoot");
    if (body) {
      if (!cart.length) {
        body.innerHTML = '<div class="cart-empty">' + ICON.bag + '<p>Votre panier est vide.</p><a class="btn btn--black" href="boutique.html">Retour à la boutique</a></div>';
        foot.style.display = "none";
      } else {
        body.innerHTML = cart.map(function (i) {
          return '<div class="mini-item"><a href="produit.html?id=' + encodeURIComponent(i.id) + '"><img src="' + esc(i.img) + '" alt=""></a>' +
            '<div><a class="mini-item__name" href="produit.html?id=' + encodeURIComponent(i.id) + '">' + esc(i.name) + "</a>" +
            '<div class="mini-item__meta">' + itemMeta(i) + "</div>" +
            '<div class="qty"><button type="button" data-qty="-1" data-key="' + esc(i.key) + '" aria-label="Diminuer">−</button><input type="number" min="1" value="' + i.qty + '" data-qty-input data-key="' + esc(i.key) + '" aria-label="Quantité"><button type="button" data-qty="1" data-key="' + esc(i.key) + '" aria-label="Augmenter">+</button></div></div>' +
            '<div style="display:grid;justify-items:end;gap:6px"><button class="mini-item__remove" data-remove="' + esc(i.key) + '" aria-label="Retirer">×</button><span class="mini-item__price">' + money(i.unit * i.qty) + "</span></div></div>";
        }).join("");
        var sub = cartSubtotal(), d = cartDiscount();
        foot.style.display = "";
        foot.innerHTML = shipBarHTML(sub - d.amount) +
          (d.free ? '<div class="subtotal-row" style="color:#0a8a3a"><span>Offre maillots (' + d.free + " offert" + (d.free > 1 ? "s" : "") + ")</span><span>−" + money(d.amount) + "</span></div>" : "") +
          '<div class="subtotal-row"><span>Sous-total</span><strong>' + money(sub - d.amount) + "</strong></div>" +
          '<a class="btn btn--outline btn--block" href="panier.html">Voir le panier</a><a class="btn btn--blue btn--block" href="commande.html">Commander</a>';
      }
    }
    if (document.body.dataset.page === "cart") renderCartPage();
  }
  function refreshPrices() {
    $$("[data-price]").forEach(function (el) { el.textContent = money(Number(el.dataset.price)); });
    renderCartUI();
    if (typeof refreshPrices.hook === "function") refreshPrices.hook();
  }

  /* =========================================================
     CARTES PRODUIT & CARROUSELS
     ========================================================= */
  function cardHTML(p) {
    var url = "produit.html?id=" + encodeURIComponent(p.id);
    var badge = p.badge ? '<span class="card__badge' + (p.badge === "SÉLECTION" ? " card__badge--top" : "") + '">' + esc(p.badge) + "</span>" : "";
    var img2 = p.imgs[1] ? '<img class="card__img2" src="' + esc(p.imgs[1]) + '" alt="' + esc(p.name) + '" loading="lazy">' : "";
    return '<article class="card"><a class="card__media" href="' + url + '">' + badge +
      '<img src="' + esc(p.imgs[0]) + '" alt="' + esc(p.name) + '" loading="lazy">' + img2 +
      '</a><button class="card__quick" type="button" data-quick="' + esc(p.id) + '">Aperçu rapide</button>' +
      '<div class="card__body"><a class="card__name" href="' + url + '">' + esc(p.name) + "</a>" +
      '<div class="card__price" data-price="' + p.price + '">' + money(p.price) + "</div>" +
      '<a class="card__cta" href="' + url + '">' + (p.variable ? "Choix des options" : "Select options") + "</a></div></article>";
  }
  function initCarousel(root) {
    var vp = $(".carousel__viewport", root), track = $(".carousel__track", root);
    var prev = $(".carousel__btn--prev", root), next = $(".carousel__btn--next", root);
    var idx = 0;
    function perView() { var w = window.innerWidth; return w <= 767 ? 2 : w <= 1024 ? 4 : 6; }
    function update() {
      var n = track.children.length, pv = perView(), max = Math.max(0, n - pv);
      idx = Math.max(0, Math.min(idx, max));
      if (window.innerWidth <= 767) { track.style.transform = ""; return; }
      var item = track.children[0]; if (!item) return;
      var gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 0;
      track.style.transform = "translateX(" + (-idx * (item.getBoundingClientRect().width + gap)) + "px)";
      prev.disabled = idx === 0; next.disabled = idx >= max;
    }
    prev.addEventListener("click", function () { idx -= 1; update(); });
    next.addEventListener("click", function () { idx += 1; update(); });
    // Glisser à la souris / au doigt (desktop & tablette)
    var sx = null;
    vp.addEventListener("pointerdown", function (e) { if (window.innerWidth > 767) sx = e.clientX; });
    vp.addEventListener("pointerup", function (e) { if (sx == null) return; var dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) { idx += dx < 0 ? 1 : -1; update(); } });
    window.addEventListener("resize", update);
    update();
  }
  function carouselHTML(list) {
    return '<div class="carousel"><button class="carousel__btn carousel__btn--prev" type="button" aria-label="Précédent">‹</button>' +
      '<div class="carousel__viewport"><div class="carousel__track">' + list.map(cardHTML).join("") + "</div></div>" +
      '<button class="carousel__btn carousel__btn--next" type="button" aria-label="Suivant">›</button></div>';
  }
  function mountCarousels() {
    $$("[data-carousel]").forEach(function (el) {
      var key = el.dataset.carousel;
      var list = PRODUCTS.filter(function (p) { return p.section === key; });
      el.innerHTML = carouselHTML(list);
      initCarousel($(".carousel", el));
    });
  }

  /* ---------- Aperçu rapide (modale) ---------- */
  function quickView(id) {
    var p = byId(id); if (!p) return;
    var m = $("#quickModal");
    if (!m) { m = document.createElement("div"); m.className = "modal"; m.id = "quickModal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal__box" style="max-width:820px"><button class="modal__close" data-close aria-label="Fermer">×</button>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:28px;align-items:center">' +
      '<img src="' + esc(p.imgs[0]) + '" alt="' + esc(p.name) + '" style="background:#000;aspect-ratio:1;object-fit:cover;width:100%">' +
      '<div><p class="product__cat">' + esc(p.team) + '</p><h3 style="font-size:26px;font-weight:400">' + esc(p.name) + "</h3>" +
      '<p class="product__price" data-price="' + p.price + '">' + money(p.price) + "</p><p>" + esc(shortDesc(p)) + "</p>" +
      '<a class="btn btn--blue btn--block" href="produit.html?id=' + encodeURIComponent(p.id) + '">' + (p.variable ? "Choix des options" : "Select options") + "</a></div></div></div>";
    open("quickModal");
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-quick]"); if (b) { e.preventDefault(); quickView(b.dataset.quick); }
  });

  /* =========================================================
     PAGE D'ACCUEIL : slider
     ========================================================= */
  function initHero() {
    var hero = $(".hero"); if (!hero) return;
    var track = $(".hero__track", hero), slides = $$(".hero__slide", hero), dots = $(".hero__dots", hero);
    var i = 0, timer;
    dots.innerHTML = slides.map(function (_, k) { return '<button class="hero__dot" type="button" aria-label="Diapositive ' + (k + 1) + '"></button>'; }).join("");
    var dotEls = $$(".hero__dot", dots);
    function go(n) {
      i = (n + slides.length) % slides.length;
      track.style.transform = "translateX(" + (-i * 100) + "%)";
      dotEls.forEach(function (d, k) { d.classList.toggle("is-active", k === i); });
    }
    function auto() { clearInterval(timer); timer = setInterval(function () { go(i + 1); }, 5000); }
    dotEls.forEach(function (d, k) { d.addEventListener("click", function () { go(k); auto(); }); });
    $(".hero__arrow--prev", hero).addEventListener("click", function () { go(i - 1); auto(); });
    $(".hero__arrow--next", hero).addEventListener("click", function () { go(i + 1); auto(); });
    var sx = null, moved = false;
    hero.addEventListener("pointerdown", function (e) { sx = e.clientX; moved = false; });
    hero.addEventListener("pointerup", function (e) { if (sx == null) return; var dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) { moved = true; go(i + (dx < 0 ? 1 : -1)); auto(); } });
    hero.addEventListener("click", function (e) { if (moved) { e.preventDefault(); moved = false; } }, true);
    $$("img", hero).forEach(function (im) { im.draggable = false; });
    hero.addEventListener("mouseenter", function () { clearInterval(timer); });
    hero.addEventListener("mouseleave", auto);
    go(0); auto();
  }

  /* =========================================================
     BOUTIQUE
     ========================================================= */
  function initShop() {
    var cat = qs("cat") || "", q = qs("q") || "", sort = qs("sort") || "menu";
    var title = q ? "Résultats : « " + q + " »" : cat ? catName(cat) : "Boutique";
    $("#pageTitle").textContent = title;
    document.title = title + " – Maxi Kits";
    $("#crumb").innerHTML = '<a href="index.html">Accueil</a> / ' + (cat || q ? '<a href="boutique.html">Boutique</a> / ' + esc(title) : "Boutique");

    var list = q ? searchProducts(q) : PRODUCTS.filter(function (p) { return inCat(p, cat); });
    var notice = "";
    if (!list.length) {
      notice = '<div class="notice">Aucun produit ne correspond à ' + (q ? "votre recherche" : "la catégorie <strong>" + esc(title) + "</strong>") +
        " pour le moment. Découvrez nos autres articles ci-dessous ou contactez-nous à <a href=\"mailto:contact@maxikits.com\"><strong>contact@maxikits.com</strong></a>.</div>";
      list = PRODUCTS.slice();
    }
    var sorters = {
      menu: function () { return 0; },
      "price-asc": function (a, b) { return a.price - b.price; },
      "price-desc": function (a, b) { return b.price - a.price; },
      "new": function (a, b) { return (b.section === "new") - (a.section === "new"); },
      "name": function (a, b) { return a.name.localeCompare(b.name, "fr"); }
    };
    list = list.slice().sort(sorters[sort] || sorters.menu);

    var link = function (params) {
      var u = new URLSearchParams(); Object.keys(params).forEach(function (k) { if (params[k]) u.set(k, params[k]); });
      var s = u.toString(); return "boutique.html" + (s ? "?" + s : "");
    };
    var count = function (slug) { return PRODUCTS.filter(function (p) { return inCat(p, slug); }).length; };
    var cats = [["", "Tous les produits"], ["nouveautes", "Nouveautés"], ["best", "Les plus vendus"], ["coupe-du-monde-2026", "Coupe du Monde 2026"],
      ["coupe-vent", "Vestes & Coupe-vent"], ["survetement", "Collection Training"], ["retro", "Rétro / Vintage"], ["enfant", "Enfant"], ["accessoires", "Accessoires"], ["cadeau", "Cartes cadeaux"]];
    var teams = {}; PRODUCTS.forEach(function (p) { if (p.kind !== "cadeau") teams[p.cats[0]] = p.team; });
    $("#filters").innerHTML = "<h3>Catégories</h3><ul>" + cats.map(function (c) {
      return '<li><a href="' + link({ cat: c[0], sort: sort !== "menu" ? sort : "" }) + '"' + (c[0] === cat && !q ? ' class="is-active"' : "") + "><span>" + c[1] + "</span><span>(" + count(c[0]) + ")</span></a></li>";
    }).join("") + "</ul><h3>Équipes</h3><ul>" + Object.keys(teams).map(function (s) {
      return '<li><a href="' + link({ cat: s }) + '"' + (s === cat ? ' class="is-active"' : "") + "><span>" + esc(teams[s]) + "</span><span>(" + count(s) + ")</span></a></li>";
    }).join("") + '</ul><h3>Ligues</h3><ul><li><a href="' + link({ cat: "football" }) + '"><span>Football</span></a></li><li><a href="' + link({ cat: "nba" }) + '"><span>NBA</span></a></li><li><a href="' + link({ cat: "nhl" }) + '"><span>NHL</span></a></li><li><a href="' + link({ cat: "rugby" }) + '"><span>Rugby</span></a></li></ul>';

    $("#resultCount").textContent = "Affichage de 1–" + list.length + " sur " + list.length + " résultat" + (list.length > 1 ? "s" : "");
    var sel = $("#sortSelect"); sel.value = sort;
    sel.addEventListener("change", function () { location.href = link({ cat: cat, q: q, sort: sel.value !== "menu" ? sel.value : "" }); });
    $("#filterToggle").addEventListener("click", function () { $("#filters").classList.toggle("is-open"); });
    $("#shopGrid").innerHTML = notice + '<div class="grid">' + list.map(cardHTML).join("") + "</div>";
  }

  /* =========================================================
     PRODUIT
     ========================================================= */
  var BADGES = [["UEFA Nations League 2026-27 + Foundation", 4], ["2026 World Cup", 2], ["Debut", 2], ["Qualifs EURO 2028 + Foundation", 6]];
  var CUSTOM = { top: 3, number: 2, bottom: 3 };
  function sizesFor(p) {
    if (p.kind === "cadeau") return { label: "Montant", list: ["25€", "50€", "75€", "100€", "150€"] };
    if (p.kind === "chaussettes") return { label: "Pointure", list: ["38-41", "42-46"] };
    if (p.kids) return { label: "Taille", list: ["4-5 ans", "6-7 ans", "8-9 ans", "10-11 ans", "12-13 ans"] };
    return { label: "Taille", list: ["S", "M", "L", "XL", "XXL"] };
  }
  function shortDesc(p) {
    if (p.kind === "cadeau") return "Offrez la carte cadeau MaxiKits : valable sur tout le site, envoyée par e-mail.";
    var s = sizesFor(p); return p.name + ". " + (p.kind === "chaussettes" ? "Pointures 38 à 46." : p.kids ? "Tailles 4 à 13 ans." : "Tailles " + s.list[0] + " à " + s.list[s.list.length - 1] + ".");
  }
  function longDesc(p) {
    if (p.kind === "cadeau") return "<p>La carte cadeau MaxiKits est le cadeau idéal pour tous les passionnés de sport. Choisissez le montant, nous l'envoyons par e-mail avec un code utilisable sur l'ensemble du site.</p><ul><li>Valable 12 mois</li><li>Utilisable en une ou plusieurs fois</li><li>Envoi immédiat par e-mail</li></ul>";
    var type = { maillot: "maillot", survetement: "survêtement", "coupe-vent": "coupe-vent", chaussettes: "paire de chaussettes" }[p.kind] || "article";
    var pts = {
      maillot: ["Manches courtes, col soigné", "Tissu léger et respirant", "Écusson et logos sur la poitrine"],
      survetement: ["Veste zippée + pantalon assorti", "Tissu technique confortable", "Poches zippées"],
      "coupe-vent": ["Coupe-vent léger et déperlant", "Capuche ajustable", "Zip intégral"],
      chaussettes: ["Maille respirante", "Renforts talon et pointe", "Bande élastique de maintien"]
    }[p.kind] || [];
    pts.push(shortDesc(p).replace(p.name + ". ", "").replace(".", "").replace("Tailles", "Tailles disponibles :").replace("Pointures", "Pointures disponibles :"));
    var col = p.cats.indexOf("coupe-du-monde-2026") > -1 ? "Coupe du Monde 2026" : p.team;
    return "<p><strong>" + esc(p.name) + "</strong></p><p>Soutenez " + esc(col) + " avec style grâce à ce" + (type === "paire de chaussettes" ? "tte " : " ") + type + " " + esc(p.name) +
      ". Coupe confortable, tissu léger et respirant, finitions soignées.</p><h4>Points forts</h4><ul>" + pts.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") +
      "</ul><p>Retrouvez toute la collection " + esc(col) + " sur Maxi Kits : maillots, shorts, chaussettes, vestes et survêtements de la saison.</p>";
  }
  function initProduct() {
    var p = byId(qs("id")) || PRODUCTS[0];
    var idx = PRODUCTS.indexOf(p);
    var prev = PRODUCTS[(idx - 1 + PRODUCTS.length) % PRODUCTS.length], next = PRODUCTS[(idx + 1) % PRODUCTS.length];
    var s = sizesFor(p), isJersey = p.kind === "maillot";
    document.title = p.name + " – Maxi Kits";
    var giftPrice = function (v) { return parseFloat(v) || p.price; };

    $("#product").innerHTML =
      '<div class="gallery"><div class="gallery__thumbs">' + p.imgs.map(function (src, k) {
        return '<button type="button" class="' + (k === 0 ? "is-active" : "") + '" data-img="' + esc(src) + '" aria-label="Image ' + (k + 1) + '"><img src="' + esc(src) + '" alt=""></button>';
      }).join("") + '</div><div class="gallery__main" id="mainImg"><img src="' + esc(p.imgs[0]) + '" alt="' + esc(p.name) + '"></div></div>' +
      '<div class="product__info"><div class="product__top"><a class="product__cat" href="boutique.html?cat=' + encodeURIComponent(p.cats[0]) + '">' + esc(p.team) + "</a>" +
      '<div class="product__nav"><a href="produit.html?id=' + encodeURIComponent(prev.id) + '" title="' + esc(prev.name) + '" aria-label="Produit précédent">⟵</a><a href="produit.html?id=' + encodeURIComponent(next.id) + '" title="' + esc(next.name) + '" aria-label="Produit suivant">⟶</a></div></div>' +
      '<h1 class="product__title">' + esc(p.name) + "</h1>" +
      '<p class="product__price" id="basePrice" data-price="' + p.price + '">' + money(p.price) + "</p>" +
      '<p class="product__short">' + esc(shortDesc(p)) + "</p>" +
      '<form id="addForm" novalidate>' +
      '<div class="opt-row"><label for="optSize">' + s.label + '</label><select id="optSize" required><option value="">Choisir une option</option>' +
      s.list.map(function (v) { return "<option>" + v + "</option>"; }).join("") + "</select></div>" +
      (p.kind !== "cadeau" ? '<button type="button" class="btn btn--blue size-guide-btn" id="sizeGuideBtn">Guide des tailles</button>' : "") +
      (isJersey ?
        '<div class="field"><label for="nameTop">Nom (HAUT) <small>(+<span data-price="' + CUSTOM.top + '">' + money(CUSTOM.top) + "</span>)</small></label><input class=\"input\" id=\"nameTop\" maxlength=\"14\"></div>" +
        '<div class="field"><label for="number">Numéro <small>(+<span data-price="' + CUSTOM.number + '">' + money(CUSTOM.number) + "</span>)</small></label><input class=\"input\" id=\"number\" type=\"number\" min=\"0\" max=\"99\"></div>" +
        '<div class="field"><label for="nameBottom">Nom (BAS) <small>(+<span data-price="' + CUSTOM.bottom + '">' + money(CUSTOM.bottom) + "</span>)</small></label><input class=\"input\" id=\"nameBottom\" maxlength=\"14\"></div>" +
        '<div class="field"><span class="field__label">Badges</span><div class="checks">' + BADGES.map(function (b, k) {
          return '<label><input type="checkbox" name="badge" value="' + k + '"> ' + esc(b[0]) + ' <small>(+<span data-price="' + b[1] + '">' + money(b[1]) + "</span>)</small></label>";
        }).join("") + "</div></div>" : "") +
      '<p class="product__total" id="totalLine"></p>' +
      '<div class="addtocart"><div class="qty qty--lg"><button type="button" id="qMinus" aria-label="Diminuer">−</button><input type="number" id="qty" value="1" min="1" max="99" aria-label="Quantité de ' + esc(p.name) + '"><button type="button" id="qPlus" aria-label="Augmenter">+</button></div>' +
      '<button class="btn btn--black" type="submit">Ajouter au panier</button></div></form>' +
      '<div class="product__metas"><p>Catégories : ' + p.cats.map(function (c) { return '<a href="boutique.html?cat=' + encodeURIComponent(c) + '">' + esc(catName(c)) + "</a>"; }).join(", ") + "</p>" +
      '<p style="display:flex;gap:14px;align-items:center;margin:0"><strong style="font-weight:600;font-size:12px">SHARE</strong>' +
      '<a target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(location.href) + '">Facebook</a>' +
      '<a target="_blank" rel="noopener" href="https://x.com/intent/tweet?url=' + encodeURIComponent(location.href) + "&text=" + encodeURIComponent(p.name) + '">X</a>' +
      '<a target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=' + encodeURIComponent(p.name + " " + location.href) + '">WhatsApp</a>' +
      '<button type="button" id="copyLink" style="text-decoration:underline">Copier le lien</button></p></div></div>';

    $("#tabs").innerHTML = '<div class="tabs__nav" role="tablist"><button class="is-active" data-tab="0" role="tab">Description</button><button data-tab="1" role="tab">Livraison &amp; retours</button></div>' +
      '<div class="tabs__panel" data-panel="0">' + longDesc(p) + "</div>" +
      '<div class="tabs__panel" data-panel="1" hidden><p>Expédition à domicile avec numéro de suivi. Réception estimée entre 8 et 15 jours ouvrés selon la destination.</p><ul><li>Livraison gratuite à partir de ' + money(FREE_SHIPPING) + " TTC</li><li>Livraison standard : " + money(SHIPPING_FEE) + "</li><li>Retours acceptés sous 14 jours (hors articles personnalisés)</li></ul><p>Plus d'informations : <a href=\"page.html?p=livraison\"><u>Politique de livraison</u></a> · <a href=\"page.html?p=remboursement\"><u>Refund policy</u></a></p></div>";
    $$("#tabs [data-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        $$("#tabs [data-tab]").forEach(function (x) { x.classList.toggle("is-active", x === b); });
        $$("#tabs [data-panel]").forEach(function (x) { x.hidden = x.dataset.panel !== b.dataset.tab; });
      });
    });

    var related = PRODUCTS.filter(function (x) { return x !== p && x.kind !== "cadeau" && (x.team === p.team || x.kind === p.kind); }).slice(0, 10);
    if (related.length < 6) related = related.concat(PRODUCTS.filter(function (x) { return x !== p && related.indexOf(x) < 0 && x.kind !== "cadeau"; })).slice(0, 10);
    $("#related").innerHTML = carouselHTML(related); initCarousel($("#related .carousel"));

    // Galerie
    var main = $("#mainImg");
    $$(".gallery__thumbs button").forEach(function (b) {
      b.addEventListener("click", function () {
        $$(".gallery__thumbs button").forEach(function (x) { x.classList.toggle("is-active", x === b); });
        $("img", main).src = b.dataset.img;
      });
    });
    main.addEventListener("click", function () { main.classList.toggle("is-zoom"); });
    main.addEventListener("mousemove", function (e) {
      var r = main.getBoundingClientRect();
      $("img", main).style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + "% " + ((e.clientY - r.top) / r.height * 100) + "%";
    });
    main.addEventListener("mouseleave", function () { main.classList.remove("is-zoom"); });

    // Calcul du prix
    var form = $("#addForm"), qty = $("#qty");
    function unitPrice() {
      var u = p.kind === "cadeau" ? giftPrice($("#optSize").value) : p.price;
      if (isJersey) {
        if ($("#nameTop").value.trim()) u += CUSTOM.top;
        if ($("#number").value.trim()) u += CUSTOM.number;
        if ($("#nameBottom").value.trim()) u += CUSTOM.bottom;
        $$("input[name=badge]:checked").forEach(function (c) { u += BADGES[c.value][1]; });
      }
      return u;
    }
    function updateTotal() {
      var q = Math.max(1, parseInt(qty.value, 10) || 1), u = unitPrice();
      $("#totalLine").innerHTML = (u !== p.price || q > 1) ? "Total : <strong>" + money(u * q) + "</strong>" : "";
      if (p.kind === "cadeau") $("#basePrice").textContent = money(u);
    }
    refreshPrices.hook = updateTotal;
    form.addEventListener("input", updateTotal); form.addEventListener("change", updateTotal);
    $("#qMinus").addEventListener("click", function () { qty.value = Math.max(1, (parseInt(qty.value, 10) || 1) - 1); updateTotal(); });
    $("#qPlus").addEventListener("click", function () { qty.value = Math.min(99, (parseInt(qty.value, 10) || 1) + 1); updateTotal(); });
    var sg = $("#sizeGuideBtn"); if (sg) sg.addEventListener("click", function () { open("sizeModal"); });
    $("#copyLink").addEventListener("click", function () {
      var done = function () { toast("Lien copié dans le presse-papiers"); };
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, done); else done();
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var size = $("#optSize");
      if (!size.value) {
        size.classList.remove("is-error"); void size.offsetWidth; size.classList.add("is-error");
        size.focus(); toast("Veuillez choisir une option (" + s.label.toLowerCase() + ") avant d'ajouter au panier."); return;
      }
      size.classList.remove("is-error");
      addToCart({
        id: p.id, name: p.name, img: p.imgs[0], size: size.value, sizeLabel: s.label,
        nameTop: isJersey ? $("#nameTop").value.trim() : "", number: isJersey ? $("#number").value.trim() : "",
        nameBottom: isJersey ? $("#nameBottom").value.trim() : "",
        badges: isJersey ? $$("input[name=badge]:checked").map(function (c) { return BADGES[c.value][0]; }) : [],
        qty: Math.max(1, parseInt(qty.value, 10) || 1), unit: unitPrice()
      });
      toast("« " + esc(p.name) + " » a été ajouté à votre panier. <a href=\"panier.html\">Voir le panier</a>");
      open("cartDrawer");
    });
    updateTotal();
  }

  /* =========================================================
     PANIER (page)
     ========================================================= */
  var coupon = store.get("mk_coupon", "");
  var COUPONS = { MAXI10: 0.10, BIENVENUE: 0.05 };
  function totals(shipMode) {
    var sub = cartSubtotal(), d = cartDiscount(), base = sub - d.amount;
    var cp = COUPONS[coupon] ? Math.round(base * COUPONS[coupon] * 100) / 100 : 0;
    var after = base - cp;
    var ship = !cart.length ? 0 : shipMode === "express" ? EXPRESS_FEE : (after >= FREE_SHIPPING ? 0 : SHIPPING_FEE);
    return { sub: sub, offer: d, coupon: cp, ship: ship, total: after + ship };
  }
  function summaryHTML(t, withBtn) {
    return '<div class="summary-box"><h3>Total panier</h3>' +
      '<div class="row"><span>Sous-total</span><span>' + money(t.sub) + "</span></div>" +
      (t.offer.free ? '<div class="row row--offer"><span>Offre maillots (' + t.offer.free + " offert" + (t.offer.free > 1 ? "s" : "") + ")</span><span>−" + money(t.offer.amount) + "</span></div>" : "") +
      (t.coupon ? '<div class="row row--offer"><span>Code ' + esc(coupon) + ' <button type="button" id="rmCoupon" style="text-decoration:underline;font-size:12px">retirer</button></span><span>−' + money(t.coupon) + "</span></div>" : "") +
      '<div class="row"><span>Expédition</span><span>' + (t.ship ? money(t.ship) : "Gratuite") + "</span></div>" +
      '<div class="row row--total"><span>Total</span><span>' + money(t.total) + "</span></div>" +
      (withBtn ? '<form class="coupon" id="couponForm"><input class="input" id="couponInput" placeholder="Code promo" aria-label="Code promo"><button class="btn btn--dark" type="submit">OK</button></form>' +
        '<a class="btn btn--blue btn--block" href="commande.html">Valider la commande</a>' : "") + "</div>";
  }
  function bindCoupon(rerender) {
    var f = $("#couponForm");
    if (f) f.addEventListener("submit", function (e) {
      e.preventDefault(); var v = $("#couponInput").value.trim().toUpperCase();
      if (COUPONS[v]) { coupon = v; store.set("mk_coupon", v); toast("Code promo « " + v + " » appliqué."); rerender(); }
      else toast("Ce code promo n'est pas valide.");
    });
    var r = $("#rmCoupon"); if (r) r.addEventListener("click", function () { coupon = ""; store.set("mk_coupon", ""); rerender(); });
  }
  function renderCartPage() {
    var root = $("#cartPage"); if (!root) return;
    if (!cart.length) {
      root.innerHTML = '<div class="cart-empty">' + ICON.bag + '<p style="font-size:18px">Votre panier est actuellement vide.</p><a class="btn btn--black" href="boutique.html">Retour à la boutique</a></div>';
      return;
    }
    root.innerHTML = '<div class="cart-layout"><div>' +
      '<div class="notice">🔥 Offre en cours : <strong>3 maillots achetés = +1 offert</strong>, <strong>4 achetés = +2 offerts</strong> (appliquée automatiquement sur les moins chers).</div>' +
      '<table class="cart-table"><thead><tr><th>Produit</th><th>Prix</th><th>Quantité</th><th>Sous-total</th><th></th></tr></thead><tbody>' +
      cart.map(function (i) {
        return "<tr><td><div class=\"c-prod\"><img src=\"" + esc(i.img) + '" alt=""><div><a href="produit.html?id=' + encodeURIComponent(i.id) + '">' + esc(i.name) + '</a><div class="mini-item__meta">' + itemMeta(i) + "</div></div></div></td>" +
          '<td class="c-price">' + money(i.unit) + "</td>" +
          '<td><div class="qty"><button type="button" data-qty="-1" data-key="' + esc(i.key) + '" aria-label="Diminuer">−</button><input type="number" min="1" value="' + i.qty + '" data-qty-input data-key="' + esc(i.key) + '" aria-label="Quantité"><button type="button" data-qty="1" data-key="' + esc(i.key) + '" aria-label="Augmenter">+</button></div></td>' +
          "<td><strong>" + money(i.unit * i.qty) + '</strong></td><td><button class="mini-item__remove" data-remove="' + esc(i.key) + '" aria-label="Retirer">×</button></td></tr>';
      }).join("") + '</tbody></table><p style="margin-top:20px"><a class="link-underline" href="boutique.html">← Continuer mes achats</a></p></div>' +
      "<div>" + shipBarHTML(cartSubtotal() - cartDiscount().amount) + summaryHTML(totals(), true) + "</div></div>";
    bindCoupon(renderCartUI);
  }

  /* =========================================================
     COMMANDE
     ========================================================= */
  function initCheckout() {
    var root = $("#checkout");
    if (!cart.length) { root.innerHTML = '<div class="cart-empty">' + ICON.bag + '<p>Votre panier est vide.</p><a class="btn btn--black" href="boutique.html">Retour à la boutique</a></div>'; return; }
    var user = store.get("mk_user", null) || {};
    var mode = "standard";
    root.innerHTML = '<form id="coForm" class="cart-layout" novalidate><div>' +
      '<h2 style="font-size:22px;margin-bottom:20px">Détails de facturation</h2><div class="form-grid">' +
      '<div><label for="fn">Prénom *</label><input class="input" id="fn" required value="' + esc(user.first || "") + '"></div>' +
      '<div><label for="ln">Nom *</label><input class="input" id="ln" required value="' + esc(user.last || "") + '"></div>' +
      '<div class="full"><label for="em">Adresse e-mail *</label><input class="input" id="em" type="email" required value="' + esc(user.email || "") + '"></div>' +
      '<div class="full"><label for="ph">Téléphone *</label><input class="input" id="ph" type="tel" required></div>' +
      '<div class="full"><label for="ad">Adresse *</label><input class="input" id="ad" required placeholder="N° et nom de rue"></div>' +
      '<div><label for="zp">Code postal *</label><input class="input" id="zp" required></div>' +
      '<div><label for="ct">Ville *</label><input class="input" id="ct" required></div>' +
      '<div class="full"><label for="co">Pays *</label><select class="input" id="co"><option>France</option><option>Belgique</option><option>Suisse</option><option>Luxembourg</option><option>Canada</option><option>Espagne</option><option>Maroc</option><option>Algérie</option><option>Tunisie</option></select></div>' +
      '<div class="full"><label for="nt">Notes de commande (facultatif)</label><textarea class="input" id="nt" rows="3"></textarea></div></div>' +
      '<h2 style="font-size:22px;margin:30px 0 14px">Livraison</h2><div class="pay-methods">' +
      '<label><input type="radio" name="ship" value="standard" checked> Livraison standard avec suivi (8 à 15 jours) — gratuite dès ' + money(FREE_SHIPPING) + "</label>" +
      '<label><input type="radio" name="ship" value="express"> Livraison express (5 à 8 jours) — ' + money(EXPRESS_FEE) + "</label></div>" +
      '<h2 style="font-size:22px;margin:30px 0 14px">Paiement</h2><div class="pay-methods">' +
      '<label><input type="radio" name="pay" value="Carte bancaire" checked> Carte bancaire (Visa, Mastercard, American Express)</label>' +
      '<label><input type="radio" name="pay" value="Apple Pay / Google Pay"> Apple Pay / Google Pay</label></div>' +
      '<p style="font-size:13px;color:var(--muted)">Vos données bancaires sont traitées en externe par notre prestataire de paiement sécurisé.</p>' +
      '<label style="display:flex;gap:10px;align-items:flex-start;font-size:14px;margin-top:10px"><input type="checkbox" id="cgv" required style="margin-top:5px;accent-color:var(--blue)"> J\'ai lu et j\'accepte les <a href="page.html?p=cgv" target="_blank"><u>conditions générales de vente</u></a> *</label></div>' +
      '<div><h2 style="font-size:22px;margin-bottom:20px">Votre commande</h2><div id="coItems"></div><div id="coSummary"></div>' +
      '<button class="btn btn--blue btn--block" type="submit" style="margin-top:16px;min-height:50px">Commander</button></div></form>';
    function draw() {
      $("#coItems").innerHTML = cart.map(function (i) {
        return '<div class="mini-item" style="grid-template-columns:60px 1fr auto"><img src="' + esc(i.img) + '" alt="" style="width:60px;height:60px"><div><span class="mini-item__name">' + esc(i.name) + " × " + i.qty + '</span><div class="mini-item__meta">' + itemMeta(i) + '</div></div><span class="mini-item__price">' + money(i.unit * i.qty) + "</span></div>";
      }).join("");
      $("#coSummary").innerHTML = summaryHTML(totals(mode), false);
      var r = $("#rmCoupon"); if (r) r.addEventListener("click", function () { coupon = ""; store.set("mk_coupon", ""); draw(); });
    }
    refreshPrices.hook = draw;
    $$("input[name=ship]").forEach(function (r) { r.addEventListener("change", function () { mode = r.value; draw(); }); });
    draw();
    $("#coForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = $$("#coForm [required]").filter(function (f) {
        var ok = f.type === "checkbox" ? f.checked : f.type === "email" ? /^\S+@\S+\.\S+$/.test(f.value) : f.value.trim();
        f.classList.toggle("is-error", !ok); return !ok;
      });
      if (bad.length) { bad[0].focus(); toast("Merci de compléter les champs obligatoires."); return; }
      var t = totals(mode);
      var order = { id: "MK" + Date.now().toString().slice(-7), date: new Date().toLocaleDateString("fr-FR"), items: cart, total: t.total, email: $("#em").value, status: "En cours de préparation", pay: ($("input[name=pay]:checked") || {}).value };
      var orders = store.get("mk_orders", []); orders.unshift(order); store.set("mk_orders", orders);
      cart = []; saveCart(); coupon = ""; store.set("mk_coupon", "");
      root.innerHTML = '<div class="success-box"><div class="check">✓</div><h2 style="font-size:28px;margin-bottom:12px">Merci pour votre commande !</h2>' +
        "<p>Votre commande <strong>n° " + order.id + "</strong> d'un montant de <strong>" + money(order.total) + "</strong> a bien été enregistrée.<br>Un e-mail de confirmation sera envoyé à <strong>" + esc(order.email) + "</strong>.</p>" +
        '<p><a class="btn btn--black" href="page.html?p=suivi&order=' + order.id + '">Suivre ma commande</a> <a class="btn btn--outline" href="index.html">Retour à l\'accueil</a></p></div>';
      window.scrollTo(0, 0);
    });
  }

  /* =========================================================
     COMPTE
     ========================================================= */
  function initAccount() {
    var root = $("#account"), user = store.get("mk_user", null);
    if (user && user.logged) {
      var orders = store.get("mk_orders", []);
      root.innerHTML = '<div class="content" style="max-width:none"><p style="font-size:18px">Bonjour <strong>' + esc(user.first || user.email) + "</strong> (vous n'êtes pas " + esc(user.first || user.email) + ' ? <button type="button" id="logout" style="text-decoration:underline">Se déconnecter</button>)</p>' +
        "<h2>Mes commandes</h2>" + (orders.length ? '<table class="cart-table"><thead><tr><th>Commande</th><th>Date</th><th>Statut</th><th>Total</th><th></th></tr></thead><tbody>' +
          orders.map(function (o) { return "<tr><td>#" + o.id + "</td><td>" + o.date + "</td><td>" + o.status + "</td><td>" + money(o.total) + '</td><td><a class="link-underline" href="page.html?p=suivi&order=' + o.id + '">Suivre</a></td></tr>'; }).join("") + "</tbody></table>"
          : '<p>Aucune commande pour le moment. <a class="link-underline" href="boutique.html">Découvrir la boutique</a></p>') +
        "<h2>Mes informations</h2><p>" + esc((user.first || "") + " " + (user.last || "")) + "<br>" + esc(user.email) + "</p></div>";
      $("#logout").addEventListener("click", function () { user.logged = false; store.set("mk_user", user); toast("Vous êtes déconnecté."); initAccount(); });
      return;
    }
    root.innerHTML = '<div class="auth"><div id="loginBox"><h2>Se connecter</h2><form id="loginForm" novalidate>' +
      '<div><label for="lEmail">Adresse e-mail *</label><input class="input" id="lEmail" type="email" required></div>' +
      '<div><label for="lPass">Mot de passe *</label><input class="input" id="lPass" type="password" required></div>' +
      '<label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" style="accent-color:var(--blue)"> Se souvenir de moi</label>' +
      '<button class="btn btn--blue" type="submit">Se connecter</button><button type="button" id="lostPass" style="font-size:14px;text-decoration:underline;justify-self:start">Mot de passe perdu ?</button></form></div>' +
      '<div id="registerBox"><h2>S\'inscrire</h2><form id="regForm" novalidate>' +
      '<div><label for="rFirst">Prénom</label><input class="input" id="rFirst"></div>' +
      '<div><label for="rEmail">Adresse e-mail *</label><input class="input" id="rEmail" type="email" required></div>' +
      '<div><label for="rPass">Mot de passe *</label><input class="input" id="rPass" type="password" required minlength="6"></div>' +
      '<p style="font-size:13px;margin:0">Vos données personnelles seront utilisées pour vous accompagner au cours de votre visite, gérer l\'accès à votre compte et pour d\'autres raisons décrites dans notre <a href="page.html?p=confidentialite"><u>politique de confidentialité</u></a>.</p>' +
      '<button class="btn btn--dark" type="submit">S\'inscrire</button></form></div></div>';
    var check = function (form) {
      var bad = $$("[required]", form).filter(function (f) { var ok = f.type === "email" ? /^\S+@\S+\.\S+$/.test(f.value) : f.value.length >= (f.minLength > 0 ? f.minLength : 1); f.classList.toggle("is-error", !ok); return !ok; });
      if (bad.length) { bad[0].focus(); toast("Merci de vérifier les champs obligatoires."); }
      return !bad.length;
    };
    $("#loginForm").addEventListener("submit", function (e) {
      e.preventDefault(); if (!check(this)) return;
      var u = store.get("mk_user", null), email = $("#lEmail").value.trim();
      if (!u || u.email !== email) { toast("Aucun compte trouvé avec cet e-mail. Inscrivez-vous !"); return; }
      u.logged = true; store.set("mk_user", u); toast("Connexion réussie. Bienvenue !"); initAccount();
    });
    $("#regForm").addEventListener("submit", function (e) {
      e.preventDefault(); if (!check(this)) return;
      store.set("mk_user", { first: $("#rFirst").value.trim(), email: $("#rEmail").value.trim(), logged: true });
      toast("Votre compte a été créé."); initAccount();
    });
    $("#lostPass").addEventListener("click", function (e) { e.preventDefault(); toast("Un lien de réinitialisation sera envoyé à votre adresse e-mail."); });
    var tab = qs("tab"); if (tab === "register") setTimeout(function () { $("#registerBox").scrollIntoView({ behavior: "smooth" }); $("#rEmail").focus({ preventScroll: true }); }, 100);
    if (tab === "login") $("#lEmail").focus();
  }

  /* =========================================================
     PAGES D'INFORMATION
     ========================================================= */
  var PAGES = {
    faq: { t: "FAQ’s", faq: [
      ["Quels sont les délais de livraison ?", "Les commandes sont expédiées avec numéro de suivi. Comptez en moyenne 8 à 15 jours ouvrés selon la destination, 5 à 8 jours en express."],
      ["La livraison est-elle gratuite ?", "Oui, la livraison standard est offerte à partir de 74,99€ TTC d'achat selon destination."],
      ["Comment fonctionne l'offre 3 achetés = 1 offert ?", "Ajoutez 4 maillots au panier : le moins cher est offert. Avec 6 maillots, les 2 moins chers sont offerts. La remise s'applique automatiquement."],
      ["Puis-je personnaliser mon maillot ?", "Oui : nom (haut), numéro, nom (bas) et badges officiels sont disponibles sur la fiche de chaque maillot."],
      ["Comment choisir ma taille ?", "Consultez le guide des tailles disponible sur chaque fiche produit. En cas de doute, nous conseillons de prendre une taille au-dessus pour les versions Player."],
      ["Quels moyens de paiement acceptez-vous ?", "Carte bancaire (Visa, Mastercard, American Express), Apple Pay et Google Pay. Les paiements sont 100% sécurisés et traités en externe."],
      ["Comment contacter le service client ?", "Notre chatbot répond 24/7 et notre support par e-mail (contact@maxikits.com) répond en quelques heures."]
    ] },
    suivi: { t: "Suivre ma commande", track: true },
    affiliation: { t: "Affiliation", html: "<p>Rejoignez le programme d'affiliation Maxi Kits et gagnez une commission sur chaque vente générée grâce à vos liens.</p><h2>Comment ça marche ?</h2><ul style=\"list-style:disc;padding-left:20px\"><li>Inscrivez-vous gratuitement</li><li>Partagez vos liens et codes promo personnalisés</li><li>Recevez une commission sur chaque commande validée</li></ul><p>Pour candidater, écrivez-nous à <a href=\"mailto:contact@maxikits.com?subject=Affiliation\"><strong>contact@maxikits.com</strong></a>.</p>" },
    confidentialite: { t: "Politique de confidentialité", html: "<p>Maxi Kits accorde une grande importance à la protection de vos données personnelles.</p><h2>Données collectées</h2><p>Nous collectons uniquement les informations nécessaires au traitement de vos commandes : nom, adresse, e-mail, téléphone.</p><h2>Paiement</h2><p>Vos données bancaires sont traitées en externe par nos prestataires de paiement sécurisés et ne sont jamais stockées sur nos serveurs.</p><h2>Vos droits</h2><p>Vous disposez d'un droit d'accès, de rectification et de suppression de vos données en écrivant à contact@maxikits.com.</p>" },
    cgv: { t: "Conditions Générales de Vente", html: "<h2>Article 1 – Objet</h2><p>Les présentes conditions régissent les ventes réalisées sur le site MaxiKits.com.</p><h2>Article 2 – Prix</h2><p>Les prix sont indiqués en euros toutes taxes comprises, hors frais de livraison.</p><h2>Article 3 – Commande</h2><p>La commande est validée après confirmation du paiement. Un e-mail récapitulatif est envoyé au client.</p><h2>Article 4 – Livraison</h2><p>Les délais et conditions de livraison sont détaillés dans notre politique de livraison.</p><h2>Article 5 – Rétractation</h2><p>Le client dispose de 14 jours à compter de la réception pour exercer son droit de rétractation, hors articles personnalisés.</p>" },
    livraison: { t: "Politique de Livraison", html: "<p>Toutes nos commandes sont expédiées à domicile avec un numéro de suivi pour suivre votre colis en temps réel.</p><h2>Délais</h2><ul style=\"list-style:disc;padding-left:20px\"><li>Standard : 8 à 15 jours ouvrés</li><li>Express : 5 à 8 jours ouvrés</li></ul><h2>Frais</h2><p>Livraison gratuite à partir de 74,99€ TTC selon destination. En dessous : 6,99€ (standard) ou 12,99€ (express).</p>" },
    mentions: { t: "Mentions légales", html: "<h2>Éditeur du site</h2><p>Maxi Kits – MaxiKits.com<br>Contact : contact@maxikits.com</p><h2>Propriété intellectuelle</h2><p>L'ensemble des contenus de ce site (textes, visuels, logos) est protégé. Toute reproduction sans autorisation est interdite.</p>" },
    remboursement: { t: "Refund policy", html: "<p>Vous disposez de 14 jours après réception pour demander un retour ou un échange.</p><h2>Conditions</h2><ul style=\"list-style:disc;padding-left:20px\"><li>Article neuf, non porté, avec étiquettes</li><li>Les articles personnalisés (nom, numéro, badges) ne sont ni repris ni échangés</li></ul><h2>Procédure</h2><p>Contactez-nous à contact@maxikits.com avec votre numéro de commande. Le remboursement est effectué sous 14 jours après réception du retour.</p>" }
  };
  function initPage() {
    var key = qs("p") || "faq", pg = PAGES[key] || PAGES.faq, root = $("#pageContent");
    $("#pageTitle").textContent = pg.t; document.title = pg.t + " – Maxi Kits";
    $("#crumb").innerHTML = '<a href="index.html">Accueil</a> / ' + esc(pg.t);
    if (pg.faq) {
      root.innerHTML = pg.faq.map(function (f, k) { return '<div class="faq-item' + (k === 0 ? " is-open" : "") + '"><button type="button" aria-expanded="' + (k === 0) + '">' + esc(f[0]) + "</button><div>" + esc(f[1]) + "</div></div>"; }).join("");
      $$(".faq-item button", root).forEach(function (b) { b.addEventListener("click", function () { var o = b.parentNode.classList.toggle("is-open"); b.setAttribute("aria-expanded", o); }); });
    } else if (pg.track) {
      root.innerHTML = '<p>Pour suivre votre commande, saisissez votre numéro de commande et l\'adresse e-mail utilisée lors de l\'achat.</p>' +
        '<form id="trackForm" class="form-grid" style="max-width:640px" novalidate><div><label for="tOrder">Numéro de commande *</label><input class="input" id="tOrder" required placeholder="MK1234567" value="' + esc(qs("order") || "") + '"></div>' +
        '<div><label for="tMail">E-mail de facturation</label><input class="input" id="tMail" type="email"></div><div class="full"><button class="btn btn--blue" type="submit">Suivre</button></div></form><div id="trackRes" style="margin-top:26px"></div>';
      var run = function () {
        var id = $("#tOrder").value.trim().toUpperCase().replace("#", "");
        if (!id) { $("#tOrder").classList.add("is-error"); return; }
        var o = store.get("mk_orders", []).filter(function (x) { return x.id === id; })[0];
        $("#trackRes").innerHTML = o ? '<div class="notice">Commande <strong>#' + o.id + "</strong> du " + o.date + " — statut : <strong>" + o.status + "</strong>. Total : " + money(o.total) + ". Vous recevrez votre numéro de suivi par e-mail dès l'expédition.</div>"
          : '<div class="notice">Aucune commande trouvée avec ce numéro. Vérifiez votre saisie ou contactez <a href="mailto:contact@maxikits.com"><strong>contact@maxikits.com</strong></a>.</div>';
      };
      $("#trackForm").addEventListener("submit", function (e) { e.preventDefault(); run(); });
      if (qs("order")) run();
    } else root.innerHTML = pg.html;
  }

  /* =========================================================
     DÉMARRAGE
     ========================================================= */
  function sizeModal() {
    var m = document.createElement("div"); m.className = "modal"; m.id = "sizeModal"; m.setAttribute("aria-hidden", "true");
    m.innerHTML = '<div class="modal__box"><button class="modal__close" data-close aria-label="Fermer">×</button><h3>Guide des tailles</h3>' +
      '<table class="size-table"><thead><tr><th>Taille</th><th>Longueur (cm)</th><th>Largeur (cm)</th><th>Taille (cm)</th></tr></thead><tbody>' +
      "<tr><td>S</td><td>69-71</td><td>53-55</td><td>162-170</td></tr><tr><td>M</td><td>71-73</td><td>55-57</td><td>170-176</td></tr><tr><td>L</td><td>73-75</td><td>57-58</td><td>176-182</td></tr><tr><td>XL</td><td>75-78</td><td>58-60</td><td>182-190</td></tr><tr><td>XXL</td><td>78-81</td><td>60-62</td><td>190-195</td></tr></tbody></table>" +
      '<p style="font-size:14px;margin-top:14px">Les versions <strong>Player</strong> taillent plus près du corps : nous conseillons de prendre une taille au-dessus. Enfant : 4-5 ans (104-110 cm) à 12-13 ans (146-152 cm).</p></div>';
    document.body.appendChild(m);
  }
  document.addEventListener("DOMContentLoaded", function () {
    buildHeader(); buildFooter(); bindGlobal(); sizeModal();
    var page = document.body.dataset.page;
    if (page === "home") { initHero(); mountCarousels(); }
    if (page === "shop") initShop();
    if (page === "product") initProduct();
    if (page === "checkout") initCheckout();
    if (page === "account") initAccount();
    if (page === "page") initPage();
    renderCartUI();
  });
})();
