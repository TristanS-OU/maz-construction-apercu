(function () {
  var d = document, root = d.documentElement;

  /* Menu */
  var burger = d.querySelector('.burger'), libelle = burger.textContent;
  function menu(ouvert) { root.classList.toggle('menu', ouvert); burger.setAttribute('aria-expanded', ouvert); burger.textContent = ouvert ? burger.dataset.ferme : libelle; }
  burger.addEventListener('click', function () { menu(!root.classList.contains('menu')); });
  d.getElementById('nav').addEventListener('click', function (ev) { if (ev.target.closest('a')) menu(false); });
  addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && root.classList.contains('menu')) { menu(false); burger.focus(); } });

  /* Maison : la position de défilement choisit l'image de la vidéo.
     Fluidité : les images proches sont décodées à l'avance hors du fil principal,
     et deux images voisines sont fondues pour que le mouvement soit continu. */
  if (root.classList.contains('anime') && d.getElementById('film')) film();
  function film() {
    var piste = d.getElementById('piste'), toile = d.getElementById('film'), ctx = toile.getContext('2d', { alpha: false });
    var petit = matchMedia('(max-width: 980px)').matches, dossier = petit ? 'p' : 'a', N = 145;
    var parallele = (navigator.hardwareConcurrency || 4) > 2 ? 4 : 2;   /* décodages simultanés */
    var FIN = .92;                       /* la maison finie reste affichée sur les derniers 8 % */
    var debut = d.getElementById('photo-debut'), fin = d.getElementById('photo-fin');
    var textes = [].slice.call(piste.querySelectorAll('[data-de]'));
    var blobs = new Array(N), pret = new Map(), encours = new Set(), haut0 = 0, course = 1, vu = 0, avant = 0, boucle = 0, sens = 1, trace = '', actif = -1;

    function mesurer() {
      var r = piste.getBoundingClientRect(), t = toile.getBoundingClientRect();
      haut0 = r.top + scrollY; course = Math.max(1, r.height - piste.firstElementChild.offsetHeight);
      var l = Math.min(Math.round(t.width * (devicePixelRatio || 1)), 1600), h = Math.round(l * t.height / t.width);
      if (toile.width !== l || toile.height !== h) { toile.width = l; toile.height = h; trace = ''; }
      relancer();
    }
    function cible() { return Math.max(0, Math.min(1, (scrollY - haut0) / course / FIN)) * (N - 1); }
    function poser(im, a) {
      var k = Math.max(toile.width / im.width, toile.height / im.height), l = im.width * k, h = im.height * k;
      ctx.globalAlpha = a; ctx.drawImage(im, (toile.width - l) / 2, (toile.height - h) / 2, l, h);
    }
    function peindre() {
      /* Une seule image à la fois : la maison tourne, un fondu entre deux images la dédoublerait */
      var i = Math.round(vu), A = pret.get(i), k;
      if (!A) for (k = 1; k < N && !A; k++) { A = pret.get(i - k) || pret.get(i + k); if (A) i = pret.get(i - k) === A ? i - k : i + k; }
      if (A && trace !== String(i)) { poser(A, 1); trace = String(i); }
    }
    /* On garde décodées les images autour de la position, plus une sur seize pour les sauts */
    function decoder() {
      var c = Math.round(vu), devant = petit ? 14 : 18, k, n;
      pret.forEach(function (im, i) { if (i % 16 && Math.abs(i - c) > devant + 8) { im.close(); pret.delete(i); } });
      for (k = 0; k <= devant; k++) lancer(c + k * sens);
      for (k = 1; k < 7; k++) lancer(c - k * sens);
      for (n = 0; n < N; n += 16) lancer(n);
    }
    function lancer(n) {
      if (n < 0 || n >= N || !blobs[n] || pret.has(n) || encours.has(n) || encours.size >= parallele) return;
      encours.add(n);
      createImageBitmap(blobs[n]).then(function (im) { pret.set(n, im); }, function () { blobs[n] = null; })
        .then(function () { encours.delete(n); if (!boucle) { peindre(); decoder(); } });
    }
    function pas(t) {
      var c = cible(), dt = avant ? Math.min(t - avant, 64) : 16, ecart; avant = t;
      ecart = c - vu; if (Math.abs(ecart) > .05) sens = ecart > 0 ? 1 : -1;
      vu = Math.abs(ecart) < .02 ? c : vu + ecart * (1 - Math.exp(-dt / 110));
      peindre(); decoder();
      debut.style.opacity = vu < .5 || !trace ? 1 : 0; fin.style.opacity = N - 1 - vu < .5 ? 1 : 0;
      var p = vu / (N - 1), n = -1;
      textes.forEach(function (e, i) { if (p >= +e.dataset.de) n = i; });
      if (n !== actif) { textes.forEach(function (e, i) { e.classList.toggle('ici', i === n); }); actif = n; }
      if (vu === c) { boucle = 0; avant = 0; } else boucle = requestAnimationFrame(pas);
    }
    function relancer() { if (!boucle) boucle = requestAnimationFrame(pas); }

    var file = [], pris = {}, repris = {};
    [16, 4, 2, 1].forEach(function (saut) { for (var i = 0; i < N; i += saut) if (!pris[i]) { pris[i] = 1; file.push(i); } });
    function charger() {
      if (!file.length) return;
      var n = file.shift();
      fetch('/maz-construction-apercu/seq/' + dossier + '/' + ('00' + (n + 1)).slice(-3) + '.jpg').then(function (r) { if (!r.ok) throw 0; return r.blob(); })
        .then(function (b) { blobs[n] = b; if (!boucle) decoder(); }).catch(function () { if (!repris[n]) { repris[n] = 1; file.push(n); } }).then(charger); /* un second essai si le serveur refuse une image */
    }
    for (var i = 0; i < 6; i++) charger();
    addEventListener('scroll', relancer, { passive: true });
    addEventListener('resize', mesurer); addEventListener('load', mesurer);
    mesurer();
  }

  /* Avancée dans la page, sous le menu ; barre de rendez-vous sur téléphone */
  var ouverture = d.querySelector('.ouverture'), rdv = d.getElementById('rendez-vous'), avance = d.querySelector('.avance');
  function etat() {
    var passe = !ouverture || ouverture.getBoundingClientRect().bottom < innerHeight - 24;
    avance.style.transform = 'scaleX(' + Math.min(1, scrollY / Math.max(1, root.scrollHeight - innerHeight)) + ')';
    root.classList.toggle('barre-ici', passe && !!rdv && rdv.getBoundingClientRect().top > innerHeight * .8);
  }
  addEventListener('scroll', etat, { passive: true }); addEventListener('resize', etat); etat();

  /* Avant / après */
  d.querySelectorAll('.compare').forEach(function (c) {
    c.querySelector('input').addEventListener('input', function () { c.style.setProperty('--p', this.value + '%'); c.classList.toggle('tout-apres', this.value < 14); c.classList.toggle('tout-avant', this.value > 86); });
  });

  /* Ouvrir les mentions légales quand un lien y mène */
  function ouvrir() { var c = location.hash && d.getElementById(location.hash.slice(1)); if (c && c.tagName === 'DETAILS') { c.open = true; c.scrollIntoView(); } }
  addEventListener('hashchange', ouvrir); ouvrir();
  d.addEventListener('click', function (ev) { var a = ev.target.closest('a[href^="#"]'); if (a && a.hash === location.hash) ouvrir(); });

  /* Animations : seulement si le visiteur n'a pas demandé moins de mouvement */
  if (root.classList.contains('anime')) {
    /* La poignée bouge une fois toute seule, pour montrer qu'elle se déplace */
    if (window.CSS && CSS.registerProperty) {
      var vus = new IntersectionObserver(function (es) {
        es.forEach(function (x) {
          if (!x.isIntersecting) return;
          vus.unobserve(x.target);
          if (x.target.touche) return;
          var c = x.target, rang = [].indexOf.call(d.querySelectorAll('.compare'), c);
          c.demo = c.animate([{ '--p': '50%' }, { '--p': '78%', offset: .35 }, { '--p': '26%', offset: .75 }, { '--p': '50%' }], { duration: 2200, delay: innerWidth > 760 ? rang * 180 : 0, easing: 'ease-in-out' });
        });
      }, { threshold: .55 });
      d.querySelectorAll('.compare').forEach(function (c) {
        vus.observe(c);
        ['pointerdown', 'keydown'].forEach(function (t) { c.addEventListener(t, function () { c.touche = true; if (c.demo) c.demo.cancel(); }); });
      });
    }
    /* Le trait de chaque étape se trace quand on y arrive ; le mur du bas se monte et se défait */
    var etapes = d.querySelectorAll('#deroulement dl > div'), mur = d.querySelector('.mur'), briques = mur.querySelectorAll('rect'), posees = -1, prevu = 0;
    var chantier = function () {
      prevu = 0;
      etapes.forEach(function (x) { x.classList.toggle('fait', x.getBoundingClientRect().top < innerHeight * .72); });
      var r = mur.getBoundingClientRect(), reste = root.scrollHeight - innerHeight - scrollY;
      var vu = innerHeight - r.top, n = Math.max(0, Math.min(1, (vu - 40) / Math.max(1, Math.min(vu + reste, innerHeight) * .75))) * briques.length;
      n = Math.round(n); if (n === posees) return; posees = n;
      briques.forEach(function (b, i) { b.classList.toggle('posee', i < n); });
    };
    var prevoir = function () { if (!prevu) prevu = requestAnimationFrame(chantier); };
    addEventListener('scroll', prevoir, { passive: true }); addEventListener('resize', prevoir); chantier();
  }

  /* Google Maps, au clic seulement */
  var plan = d.getElementById('plan');
  if (plan) plan.querySelector('button').addEventListener('click', function () {
    var f = d.createElement('iframe'); f.src = plan.dataset.carte; f.title = plan.dataset.titre; f.allowFullscreen = true; f.referrerPolicy = 'no-referrer-when-downgrade';
    plan.querySelector('.carte').replaceWith(f); this.parentNode.remove(); f.focus();
  });

  /* Demande de rendez-vous et formulaire de contact */
  d.querySelectorAll('[data-travaux]').forEach(function (a) { a.addEventListener('click', function () { d.getElementById('travaux-type').value = a.dataset.travaux; }); });
  var jours = d.getElementById('jours');
  if (jours) {
    var j = new Date(), n = 0;
    while (n < 5) {
      j.setDate(j.getDate() + 1);
      if (j.getDay() === 0 || j.getDay() === 6 || /^(1\/1|1\/5|8\/5|14\/7|15\/8|1\/11|11\/11|25\/12)$/.test(j.getDate() + '/' + (j.getMonth() + 1))) continue;
      var nomJour = j.toLocaleDateString('fr-FR', { weekday: 'long' }), date = j.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
      var l = d.createElement('label'), c = d.createElement('input'), s = d.createElement('span');
      c.type = 'radio'; c.name = 'jour'; c.value = nomJour + ' ' + date;
      s.append(nomJour.charAt(0).toUpperCase() + nomJour.slice(1), d.createElement('br'), date);
      l.append(c, s); jours.append(l); n++;
    }
  }
  d.querySelectorAll('form[data-sujet]').forEach(brancher);
  function faute(champ, texte) {
    var p = champ.closest('.champ'), m = p.querySelector('.faute');
    if (!texte) { champ.removeAttribute('aria-invalid'); champ.removeAttribute('aria-describedby'); if (m) m.remove(); return; }
    if (!m) { m = d.createElement('span'); m.className = 'faute'; m.id = champ.id + '-faute'; p.append(m); }
    m.textContent = texte; champ.setAttribute('aria-invalid', 'true'); champ.setAttribute('aria-describedby', m.id);
  }
  function verifier(champ) {
    var v = champ.value.trim(), t = '';
    if (!v) t = champ.dataset.vide;
    else if (champ.type === 'tel' && v.replace(/\D/g, '').length < 10) t = champ.form.dataset.tel;
    else if (champ.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) t = champ.form.dataset.mail;
    faute(champ, t); return !t;
  }
  function brancher(form) {
    var retour = form.querySelector('.retour'), requis = [].slice.call(form.querySelectorAll('[required]'));
    requis.forEach(function (c) { c.addEventListener('input', function () { if (c.getAttribute('aria-invalid')) verifier(c); }); });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault(); retour.textContent = '';
      var mauvais = requis.filter(function (c) { return !verifier(c); });
      if (mauvais.length) { mauvais[0].focus(); return; }
      if (!form.dataset.cle) { retour.textContent = form.dataset.apercu; return; }
      var b = form.querySelector('[type=submit]'), donnees = Object.fromEntries(new FormData(form));
      donnees.access_key = form.dataset.cle; donnees.subject = form.dataset.sujet;
      b.disabled = true; retour.textContent = form.dataset.envoi;
      fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(donnees) })
        .then(function (r) { if (!r.ok) throw 0; form.reset(); retour.textContent = form.dataset.ok; })
        .catch(function () { retour.textContent = form.dataset.echec; })
        .finally(function () { b.disabled = false; });
    });
  }
})();
