/* =========================================================================
   Panther Pare-Brise — interactions du site (version statique)
   Menu mobile, sous-menus, apparitions au défilement, recherche de ville,
   vérification de plaque, formatage plaque/téléphone, formulaires.
   Aucun traceur, aucune donnée envoyée : les formulaires valident la saisie
   puis affichent leur confirmation (mode démonstration).
   ========================================================================= */
(function () {
  'use strict';

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  // Racine du site, déduite de l'emplacement de ce script (…/assets/js/main.js)
  var script = document.currentScript || $('script[src$="assets/js/main.js"]');
  var RACINE = new URL('../../', script.src);
  var lienSite = function (chemin) {
    var url = new URL(chemin.replace(/^\//, ''), RACINE);
    if (/\/$/.test(url.pathname)) url.pathname += 'index.html';
    return url.href;
  };

  /* -------------------------------------------------------- Menu mobile */
  var nav = $('#menu');
  var burger = $('.burger');
  var voile = $('.voile');
  if (nav && burger) {
    var basculer = function (ouvert) {
      nav.dataset.ouvert = ouvert;
      burger.setAttribute('aria-expanded', ouvert);
      burger.setAttribute('aria-label', ouvert === 'true' ? 'Fermer le menu' : 'Ouvrir le menu');
      if (voile) voile.dataset.ouvert = ouvert;
      document.documentElement.style.overflow = ouvert === 'true' ? 'hidden' : '';
    };
    burger.addEventListener('click', function () {
      basculer(nav.dataset.ouvert === 'true' ? 'false' : 'true');
    });
    if (voile) voile.addEventListener('click', function () { basculer('false'); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape') basculer('false'); });
    $$('a', nav).forEach(function (a) {
      a.addEventListener('click', function () { basculer('false'); });
    });
    addEventListener('resize', function () {
      if (innerWidth > 1080 && nav.dataset.ouvert === 'true') basculer('false');
    });
  }

  /* ------------------------------------------------------- Sous-menus */
  var fermerSousMenus = function (sauf) {
    $$('.nav__parent').forEach(function (p) {
      if (p === sauf) return;
      p.dataset.ouvert = 'false';
      var b = $('button', p);
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  };
  $$('.nav__parent').forEach(function (parent) {
    var bouton = $('button', parent);
    if (!bouton) return;
    bouton.addEventListener('click', function (e) {
      e.stopPropagation();
      var ouvert = parent.dataset.ouvert === 'true';
      fermerSousMenus(parent);
      parent.dataset.ouvert = String(!ouvert);
      bouton.setAttribute('aria-expanded', String(!ouvert));
    });
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.nav__parent')) fermerSousMenus();
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') fermerSousMenus(); });

  /* ------------------------------------------ Révélation au défilement */
  var cibles = $$('.apparait');
  if (cibles.length) {
    if ('IntersectionObserver' in window) {
      var obs = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('vu'); obs.unobserve(e.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      cibles.forEach(function (c, i) { c.style.transitionDelay = Math.min(i % 4, 3) * 70 + 'ms'; obs.observe(c); });
    } else {
      cibles.forEach(function (c) { c.classList.add('vu'); });
    }
  }

  /* ------------------------------------------------ Recherche de ville */
  var villes = null, chargement = null;
  var chargerVilles = function () {
    if (villes) return Promise.resolve(villes);
    if (chargement) return chargement;
    chargement = new Promise(function (ok) {
      // villes.js fonctionne aussi en ouvrant le site depuis le disque (file://)
      var s = document.createElement('script');
      s.src = new URL('assets/js/villes.js', RACINE).href;
      s.onload = function () { villes = window.PANTHER_VILLES || []; ok(villes); };
      s.onerror = function () { villes = []; ok(villes); };
      document.head.appendChild(s);
    });
    return chargement;
  };
  var DIACRITIQUES = new RegExp('[\\u0300-\\u036f]', 'g');
  var normaliser = function (s) {
    return s.toLowerCase().normalize('NFD').replace(DIACRITIQUES, '').replace(/[^a-z0-9]/g, '');
  };

  $$('[data-recherche-ville]').forEach(function (champ) {
    var conteneur = champ.closest('.recherche') || champ.parentNode;
    var boite = document.createElement('div');
    boite.className = 'resultats-villes';
    boite.setAttribute('role', 'listbox');
    conteneur.appendChild(boite);

    var trouver = function (q) {
      var n = normaliser(q);
      if (n.length < 2 || !villes) return [];
      var res = villes.filter(function (v) {
        return normaliser(v.n).indexOf(n) === 0 || v.c.indexOf(q.trim()) === 0;
      });
      villes.forEach(function (v) {
        if (res.length < 8 && res.indexOf(v) === -1 && normaliser(v.n).indexOf(n) > -1) res.push(v);
      });
      return res.slice(0, 8);
    };
    var rendre = function () {
      var q = champ.value;
      boite.innerHTML = '';
      if (normaliser(q).length < 2 || !villes) return;
      var res = trouver(q);
      res.forEach(function (v) {
        var a = document.createElement('a');
        a.href = lienSite(v.u);
        a.setAttribute('role', 'option');
        a.innerHTML = '<span></span><small></small>';
        a.firstChild.textContent = 'Pare-brise ' + v.n;
        a.lastChild.textContent = v.c + ' · ' + v.d;
        boite.appendChild(a);
      });
      if (!res.length) {
        var vide = document.createElement('a');
        vide.href = lienSite('/contact/');
        vide.innerHTML = '<span>Votre ville n’est pas listée&nbsp;?</span><small>Nous intervenons partout — contactez-nous</small>';
        boite.appendChild(vide);
      }
    };
    champ.addEventListener('focus', function () { chargerVilles().then(rendre); });
    champ.addEventListener('input', function () { chargerVilles().then(rendre); });
    champ.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { var p = $('a', boite); if (p) { e.preventDefault(); p.focus(); } }
      if (e.key === 'Enter') {
        e.preventDefault();
        chargerVilles().then(function () {
          var p = $('a', boite);
          if (p) location.href = p.href;
        });
      }
    });
    boite.addEventListener('keydown', function (e) {
      var a = e.target.closest('a');
      if (!a) return;
      if (e.key === 'ArrowDown' && a.nextElementSibling) { e.preventDefault(); a.nextElementSibling.focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); (a.previousElementSibling || champ).focus(); }
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.recherche') && e.target !== champ) boite.innerHTML = '';
    });

    // Le bouton « Trouver une agence » voisin emmène vers la ville tapée
    var bloc = champ.closest('.bande-cta__corps, .pile, section');
    var bouton = bloc && $('a.btn[href*="agences"]', bloc);
    if (bouton) {
      bouton.addEventListener('click', function (e) {
        if (normaliser(champ.value).length < 2) return;
        e.preventDefault();
        chargerVilles().then(function () {
          var res = trouver(champ.value);
          location.href = res.length ? lienSite(res[0].u) : bouton.href;
        });
      });
    }
  });

  /* ------------------------------- Vérification d'éligibilité (plaque) */
  $$('[data-verif]').forEach(function (bloc) {
    var form = $('[data-verif-form]', bloc);
    var analyse = $('[data-verif-analyse]', bloc);
    var resultat = $('[data-verif-resultat]', bloc);
    var barre = $('[data-verif-barre]', bloc);
    var plaqueEl = $('[data-verif-plaque]', bloc);
    var refaire = $('[data-verif-refaire]', bloc);
    var etapes = $$('.verif__etapes li', bloc);
    if (!form || !analyse || !resultat) return;

    var minuteries = [];
    var nettoyer = function () { minuteries.forEach(clearTimeout); minuteries = []; };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var champ = $('input', form);
      var plaque = (champ.value || '').toUpperCase().trim();
      if (!/^[A-Z]{2}-\d{3}-[A-Z]{2}$/.test(plaque) && plaque.replace(/-/g, '').length < 5) {
        champ.setCustomValidity('Saisissez une immatriculation au format AA-123-BB.');
        champ.reportValidity();
        return;
      }
      champ.setCustomValidity('');
      nettoyer();
      if (plaqueEl) plaqueEl.textContent = plaque;
      etapes.forEach(function (li) { li.removeAttribute('data-fait'); li.removeAttribute('data-actif'); });
      form.hidden = true;
      resultat.hidden = true;
      analyse.hidden = false;
      if (barre) { barre.style.transition = 'none'; barre.style.width = '0%'; }
      minuteries.push(setTimeout(function () {
        if (barre) { barre.style.transition = 'width 2.4s cubic-bezier(.4,.1,.3,1)'; barre.style.width = '100%'; }
      }, 40));
      [180, 950, 1750].forEach(function (t, i) {
        minuteries.push(setTimeout(function () {
          etapes.forEach(function (x, j) { if (j < i) { x.setAttribute('data-fait', ''); x.removeAttribute('data-actif'); } });
          if (etapes[i]) etapes[i].setAttribute('data-actif', '');
        }, t));
      });
      minuteries.push(setTimeout(function () {
        etapes.forEach(function (x) { x.setAttribute('data-fait', ''); x.removeAttribute('data-actif'); });
      }, 2450));
      minuteries.push(setTimeout(function () {
        analyse.hidden = true;
        resultat.hidden = false;
        resultat.focus();
      }, 2650));
    });
    $('input', form).addEventListener('input', function () { this.setCustomValidity(''); });

    if (refaire) {
      refaire.addEventListener('click', function () {
        nettoyer();
        resultat.hidden = true;
        analyse.hidden = true;
        form.hidden = false;
        var champ = $('input', form);
        champ.value = '';
        champ.focus();
      });
    }
  });

  /* ------------------------------ Immatriculation : format automatique */
  $$('input[data-plaque]').forEach(function (input) {
    input.addEventListener('input', function () {
      var v = this.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
      if (v.length > 2) v = v.slice(0, 2) + '-' + v.slice(2);
      if (v.length > 6) v = v.slice(0, 6) + '-' + v.slice(6);
      this.value = v;
    });
  });

  /* ------------------------------------- Téléphone : saisie bornée */
  var nettoyerTel = function (valeur) {
    var n = String(valeur || '').replace(/[^\d+]/g, '');
    if (n.indexOf('+33') === 0) n = '0' + n.slice(3);
    else if (n.indexOf('0033') === 0) n = '0' + n.slice(4);
    else if (n.indexOf('33') === 0 && n.length === 11) n = '0' + n.slice(2);
    return n.replace(/\D/g, '').slice(0, 10);
  };
  var formaterTel = function (chiffres) { return chiffres.replace(/(\d{2})(?=\d)/g, '$1 ').trim(); };
  $$('input[type="tel"], input[name="tel"]').forEach(function (champ) {
    champ.setAttribute('inputmode', 'numeric');
    champ.setAttribute('maxlength', '14');
    champ.addEventListener('input', function () {
      var pos = this.selectionStart, avant = this.value.length;
      this.value = formaterTel(nettoyerTel(this.value));
      if (pos !== null && pos < avant) {
        var p = Math.max(0, pos + this.value.length - avant);
        try { this.setSelectionRange(p, p); } catch (err) { /* type non pris en charge */ }
      }
    });
  });

  /* -------------------------------------------------------- Formulaires */
  var erreurChamp = function (champ, message) {
    champ.setAttribute('aria-invalid', 'true');
    var note = champ.parentNode.querySelector('.champ__erreur');
    if (!note) {
      note = document.createElement('small');
      note.className = 'champ__erreur';
      note.setAttribute('role', 'alert');
      note.style.cssText = 'color:#b42318;font-weight:600';
      champ.parentNode.appendChild(note);
    }
    note.textContent = message;
    note.hidden = false;
    champ.focus();
  };
  var effacerErreur = function (champ) {
    champ.removeAttribute('aria-invalid');
    var note = champ.parentNode.querySelector('.champ__erreur');
    if (note) note.hidden = true;
  };

  $$('form[data-formulaire]').forEach(function (form) {
    var etat = (form.parentNode && form.parentNode.querySelector('[data-etat]')) ||
               form.querySelector('[data-etat]') ||
               (form.closest('.carte-verre, .carte-rdv, .carte') || document).querySelector('[data-etat]');

    $$('input, select, textarea', form).forEach(function (c) {
      c.addEventListener('input', function () { effacerErreur(c); });
    });

    form.setAttribute('novalidate', '');
    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var champs = $$('input, select, textarea', form).filter(function (c) {
        return c.type !== 'hidden' && !c.disabled && c.offsetParent !== null;
      });
      for (var i = 0; i < champs.length; i++) {
        var c = champs[i];
        var v = (c.value || '').trim();
        if (c.type === 'checkbox' || c.type === 'radio') {
          if (c.required && !$$('input[name="' + c.name + '"]', form).some(function (x) { return x.checked; })) {
            erreurChamp(c, 'Ce choix est requis.'); return;
          }
          continue;
        }
        if (c.required && !v) { erreurChamp(c, 'Ce champ est requis.'); return; }
        if (!v) continue;
        if (c.type === 'tel' || c.name === 'tel') {
          var n = nettoyerTel(v);
          if (!/^0[1-9]\d{8}$/.test(n)) { erreurChamp(c, 'Le numéro doit comporter 10 chiffres et commencer par 0.'); return; }
        } else if (c.type === 'email' || c.name === 'email') {
          if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)) { erreurChamp(c, 'Indiquez une adresse e-mail valide, par exemple prenom.nom@exemple.fr'); return; }
        } else if (c.hasAttribute('data-plaque')) {
          if (v.replace(/-/g, '').length < 5) { erreurChamp(c, 'Saisissez une immatriculation au format AA-123-BB.'); return; }
        } else if (c.pattern && !new RegExp('^(?:' + c.pattern + ')$').test(v)) {
          erreurChamp(c, c.name === 'cp' ? 'Le code postal comporte 5 chiffres.' : 'Format invalide.'); return;
        }
      }

      var bouton = $('button[type=submit], button:not([type])', form);
      if (bouton) {
        bouton.disabled = true;
        bouton.dataset.libelle = bouton.innerHTML;
        bouton.textContent = 'Envoi en cours…';
      }
      setTimeout(function () {
        if (etat) {
          form.hidden = true;
          etat.hidden = false;
          etat.focus();
          if (etat.scrollIntoView) etat.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } else if (bouton) {
          bouton.disabled = false;
          bouton.textContent = 'Demande envoyée ✓';
        }
      }, 700);
    });
  });

  /* ------------------------------------------------------ Divers */
  $$('[data-annee]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
