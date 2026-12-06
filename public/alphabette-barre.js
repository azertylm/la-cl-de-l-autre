/**
 * Alphabette — Double Barre de navigation écosystème & accessibilité
 * Script autonome chargé via :
 * <script src="/alphabette-barre.js" data-accent="#b8862b" data-app="La clé de l’autre — 5e porte"></script>
 * Synchronise data-ab-theme ("light" | "dark"), data-ab-big ("true" | "false") et .dark / .ab-big sur <html>.
 */
(function () {
  if (window.__ALPHABETTE_BARRE_LOADED__) return;
  window.__ALPHABETTE_BARRE_LOADED__ = true;

  var scriptEl =
    document.currentScript ||
    document.querySelector('script[src*="alphabette-barre.js"]');

  var accent = (scriptEl && scriptEl.getAttribute('data-accent')) || '#b8862b';
  var rawAppName =
    (scriptEl && scriptEl.getAttribute('data-app')) || 'La clé de l’autre — 5e porte';
  var parts = rawAppName.split('—');
  var appTitle = (parts[0] || rawAppName).trim();
  var appSubtitle = (parts[1] ? parts[1].trim() : 'CYCLE DU CAILLOU BLEU').toUpperCase();

  var STORAGE_THEME = 'ab_theme';
  var STORAGE_BIG = 'ab_big';
  var STORAGE_FAVS = 'ab_favorites';
  var STORAGE_PINNED = 'ab_pinned_' + appTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_');

  var SUITE_APPS = [
    { id: 'la-cle-de-lautre', name: 'La clé de l’autre', desc: 'Tome 3 · Inventez votre 5e fin', url: 'https://alphabette.fr/la-cle-de-lautre' },
    { id: 'info-perso', name: 'Info Perso', desc: 'Carnet personnel hors-ligne sécurisé', url: 'https://alphabette.fr' },
    { id: 'mots-sages', name: 'Mots Sages', desc: 'Jeux de lettres doux et lisibles', url: 'https://alphabette.fr' },
    { id: 'memo-jour', name: 'Mémo Jour', desc: 'Rappels quotidiens simples', url: 'https://alphabette.fr' },
    { id: 'recettes-maison', name: 'Recettes Maison', desc: 'Carnet de cuisine sans publicité', url: 'https://alphabette.fr' },
    { id: 'lecture-claire', name: 'Lecture Claire', desc: 'Aide à la lecture et synthèse vocale', url: 'https://alphabette.fr' }
  ];

  var NEW_APPS = [
    { id: 'la-cle-de-lautre', name: 'La clé de l’autre — 5e porte', desc: 'Compagnon interactif du Cycle du Caillou Bleu.', url: 'https://alphabette.fr/la-cle-de-lautre' },
    { id: 'lecture-claire', name: 'Lecture Claire', desc: 'Écoutez vos textes avec une voix posée en français.', url: 'https://alphabette.fr' },
    { id: 'memo-jour', name: 'Mémo Jour', desc: 'Organisez votre journée sans surcharge visuelle.', url: 'https://alphabette.fr' }
  ];

  function safeGet(key, fallback) {
    try {
      var val = window.localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeSet(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch (_) {}
  }

  function getFavs() {
    try {
      var parsed = JSON.parse(safeGet(STORAGE_FAVS, '[]'));
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function toggleFav(id) {
    var favs = getFavs();
    var idx = favs.indexOf(id);
    if (idx === -1) favs.push(id);
    else favs.splice(idx, 1);
    safeSet(STORAGE_FAVS, JSON.stringify(favs));
    return favs;
  }

  var state = {
    theme: safeGet(STORAGE_THEME, 'light') === 'dark' ? 'dark' : 'light',
    big: safeGet(STORAGE_BIG, 'false') === 'true',
    pinned: safeGet(STORAGE_PINNED, 'false') === 'true',
    speaking: false,
    simple: false,
    lang: 'FR',
    menuOpen: false,
    modal: null
  };

  function applyRootAttributes() {
    var html = document.documentElement;
    html.setAttribute('data-ab-theme', state.theme);
    html.setAttribute('data-ab-big', state.big ? 'true' : 'false');
    html.style.setProperty('--ab-accent', accent);
    if (state.theme === 'dark') html.classList.add('dark');
    else html.classList.remove('dark');
    if (state.big) html.classList.add('ab-big');
    else html.classList.remove('ab-big');
  }

  applyRootAttributes();

  // Inject fixed-px scoped CSS so BIG mode never breaks or overflows the double bar
  var style = document.createElement('style');
  style.id = 'alphabette-barre-styles';
  style.textContent =
    '.ab-header{position:sticky;top:0;z-index:1000;width:100%;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.2;-webkit-text-size-adjust:100%;}' +
    '.ab-header *{box-sizing:border-box;}' +
    '.ab-top{background:#182334;color:#ffffff;height:46px;padding:0 10px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:nowrap;}' +
    'html[data-ab-theme="dark"] .ab-top{background:#0b1220;}' +
    '.ab-top-left{display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:nowrap;}' +
    '.ab-brand{display:inline-flex;align-items:center;gap:6px;color:#ffffff;text-decoration:none;flex-shrink:0;white-space:nowrap;border-radius:8px;padding:2px 4px 2px 0;}' +
    '.ab-brand:focus-visible,.ab-btn:focus-visible,.ab-menu-item:focus-visible,.ab-close:focus-visible{outline:2px solid #f59e0b;outline-offset:2px;}' +
    '.ab-logo{width:26px;height:26px;border-radius:9999px;background:#3355d1;color:#ffffff;font-weight:800;font-size:15px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;}' +
    '.ab-brand-name{font-size:15px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;}' +
    '.ab-top-pill{height:34px;min-width:34px;padding:0;border-radius:9999px;border:none;background:rgba(255,255,255,0.10);color:#ffffff;display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;text-decoration:none;font-size:12px;font-weight:600;flex-shrink:0;transition:background 0.15s ease;}' +
    '.ab-top-pill:hover{background:rgba(255,255,255,0.18);}' +
    '.ab-apps-label{display:none;font-size:12.5px;font-weight:600;white-space:nowrap;}' +
    '.ab-new-badge{display:inline-flex;align-items:center;justify-content:center;padding:2px 4px;border-radius:4px;background:linear-gradient(135deg,#bae6fd,#38bdf8);color:#0f172a;font-size:9px;font-weight:800;letter-spacing:0.03em;line-height:1;}' +
    '.ab-sub-btn{height:34px;padding:0 10px;border-radius:9999px;border:1.5px solid #f59e0b;background:rgba(255,255,255,0.10);color:#fbbf24;display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-size:12.5px;font-weight:700;white-space:nowrap;flex-shrink:0;transition:background 0.15s ease;}' +
    '.ab-sub-btn:hover{background:rgba(245,158,11,0.18);}' +
    '.ab-bottom{background:#ffffff;color:#0f172a;border-bottom:1px solid #e2e8f0;height:54px;padding:0 10px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:nowrap;}' +
    'html[data-ab-theme="dark"] .ab-bottom{background:#0f172a;color:#f8fafc;border-bottom-color:#252e40;}' +
    '.ab-app-info{min-width:0;flex:1;display:flex;flex-direction:column;justify-content:center;gap:1px;}' +
    '.ab-app-title-row{display:flex;align-items:center;gap:4px;min-width:0;}' +
    '.ab-app-title{font-size:14.5px;font-weight:800;letter-spacing:-0.015em;color:#3f51b5;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    'html[data-ab-theme="dark"] .ab-app-title{color:#ffffff;}' +
    '.ab-pin-star{font-size:13px;color:#f59e0b;flex-shrink:0;}' +
    '.ab-app-sub{font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    'html[data-ab-theme="dark"] .ab-app-sub{color:#94a3b8;}' +
    '.ab-actions{display:flex;align-items:center;gap:4px;flex-shrink:0;position:relative;}' +
    '.ab-don-btn{width:34px;height:34px;border-radius:10px;border:none;background:#db2777;color:#ffffff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:opacity 0.15s ease;}' +
    '.ab-don-btn:hover{opacity:0.9;}' +
    '.ab-big-btn{height:34px;padding:0 8px;border-radius:10px;border:none;background:#4338ca;color:#ffffff;display:inline-flex;align-items:center;gap:4px;cursor:pointer;font-size:12px;font-weight:800;flex-shrink:0;transition:background 0.15s ease;}' +
    '.ab-big-btn[aria-pressed="true"]{background:#312e81;box-shadow:inset 0 0 0 2px #c7d2fe;}' +
    '.ab-round-btn{width:34px;height:34px;border-radius:9999px;border:1px solid #e2e8f0;background:#f1f5f9;color:#334155;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:background 0.15s ease;}' +
    'html[data-ab-theme="dark"] .ab-round-btn{background:#1e293b;border-color:#334155;color:#e2e8f0;}' +
    '.ab-round-btn:hover{background:#e2e8f0;}' +
    'html[data-ab-theme="dark"] .ab-round-btn:hover{background:#334155;}' +
    '.ab-round-btn.ab-speaking{background:#047857;border-color:#047857;color:#ffffff;}' +
    '.ab-dropdown{position:absolute;top:44px;right:0;width:260px;background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 16px 40px rgba(15,23,42,0.18);padding:6px;z-index:1100;display:none;}' +
    'html[data-ab-theme="dark"] .ab-dropdown{background:#141a26;color:#f1f5f9;border-color:#2c364a;box-shadow:0 16px 40px rgba(0,0,0,0.45);}' +
    '.ab-dropdown.open{display:block;}' +
    '.ab-menu-item{width:100%;min-height:42px;padding:8px 12px;border:none;background:transparent;color:inherit;font-size:14px;font-weight:500;text-align:left;border-radius:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;}' +
    '.ab-menu-item:hover{background:#f1f5f9;}' +
    'html[data-ab-theme="dark"] .ab-menu-item:hover{background:#1e293b;}' +
    '.ab-backdrop{position:fixed;inset:0;background:rgba(10,14,24,0.62);z-index:1200;display:none;align-items:center;justify-content:center;padding:16px;}' +
    '.ab-backdrop.open{display:flex;}' +
    '.ab-modal{width:100%;max-width:440px;max-height:85vh;overflow-y:auto;background:#ffffff;color:#0f172a;border-radius:18px;border:1px solid #e2e8f0;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,0.28);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;}' +
    'html[data-ab-theme="dark"] .ab-modal{background:#141a26;color:#f3eee4;border-color:#2a3448;}' +
    '.ab-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;}' +
    '.ab-modal-title{margin:0;font-size:18px;font-weight:800;}' +
    '.ab-close{min-height:38px;padding:0 14px;border-radius:10px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f172a;font-size:13.5px;font-weight:600;cursor:pointer;}' +
    'html[data-ab-theme="dark"] .ab-close{background:#1e293b;border-color:#334155;color:#f1f5f9;}' +
    '.ab-app-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid #e2e8f0;}' +
    'html[data-ab-theme="dark"] .ab-app-row{border-bottom-color:#252e40;}' +
    '.ab-app-row:last-child{border-bottom:none;}' +
    '.ab-app-link{text-decoration:none;color:inherit;display:block;min-width:0;flex:1;}' +
    '.ab-app-link strong{display:block;font-size:14.5px;font-weight:700;}' +
    '.ab-app-link span{display:block;font-size:12.5px;color:#64748b;margin-top:2px;}' +
    'html[data-ab-theme="dark"] .ab-app-link span{color:#94a3b8;}' +
    '.ab-fav-btn{width:40px;height:40px;border-radius:10px;border:1px solid #e2e8f0;background:transparent;font-size:18px;cursor:pointer;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;}' +
    'html[data-ab-theme="dark"] .ab-fav-btn{border-color:#334155;}' +
    '.ab-toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:#182334;color:#ffffff;padding:10px 16px;border-radius:12px;font-size:13.5px;font-weight:600;z-index:1300;box-shadow:0 10px 30px rgba(0,0,0,0.25);display:none;}' +
    '.ab-toast.show{display:block;}' +
    '@media (min-width:640px){' +
    '.ab-top{height:50px;padding:0 16px;}' +
    '.ab-top-left{gap:10px;}' +
    '.ab-logo{width:28px;height:28px;font-size:16px;}' +
    '.ab-brand-name{font-size:17px;}' +
    '.ab-top-pill{height:36px;min-width:36px;}' +
    '.ab-apps-btn{padding:0 12px;}' +
    '.ab-apps-label{display:inline;}' +
    '.ab-sub-btn{height:36px;padding:0 14px;font-size:13.5px;}' +
    '.ab-bottom{height:58px;padding:0 16px;}' +
    '.ab-app-title{font-size:19px;}' +
    '.ab-app-sub{font-size:10.5px;}' +
    '.ab-actions{gap:7px;}' +
    '.ab-don-btn,.ab-round-btn{width:38px;height:38px;}' +
    '.ab-big-btn{height:38px;padding:0 11px;font-size:14px;}' +
    '}' +
    '@media print{.ab-header,.ab-backdrop,.ab-toast{display:none !important;}}';
  document.head.appendChild(style);

  var header = document.createElement('header');
  header.className = 'ab-header no-print';
  header.setAttribute('aria-label', 'Navigation Alphabette');

  var backdrop = document.createElement('div');
  backdrop.className = 'ab-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');

  var toast = document.createElement('div');
  toast.className = 'ab-toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');

  var toastTimer = null;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('show');
    }, 2800);
  }

  function svgIcon(name) {
    if (name === 'grid') {
      return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>';
    }
    if (name === 'crown') {
      return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 18h20L20 7l-5 4-3-6-3 6-5-4-2 11z"/></svg>';
    }
    if (name === 'heart') {
      return '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
    }
    if (name === 'bars') {
      return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><line x1="6" y1="20" x2="6" y2="14"/><line x1="12" y1="20" x2="12" y2="9"/><line x1="18" y1="20" x2="18" y2="4"/></svg>';
    }
    if (name === 'moon') {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    }
    if (name === 'sun') {
      return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
    }
    if (name === 'vol') {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
    }
    if (name === 'volx') {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
    }
    return '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
  }

  function renderHeader() {
    header.innerHTML =
      '<div class="ab-top">' +
        '<div class="ab-top-left">' +
          '<a class="ab-brand" href="https://alphabette.fr" target="_blank" rel="noopener noreferrer" aria-label="Accueil Alphabette">' +
            '<span class="ab-logo" aria-hidden="true">a</span>' +
            '<span class="ab-brand-name">alphabette</span>' +
          '</a>' +
          '<a class="ab-top-pill ab-btn" href="https://alphabette.eu" target="_blank" rel="noopener noreferrer" aria-label="Laboratoire alphabette.eu">.eu</a>' +
          '<button type="button" class="ab-top-pill ab-apps-btn ab-btn" data-ab-action="apps" aria-label="Toutes les applis de la suite Alphabette">' +
            svgIcon('grid') +
            '<span class="ab-apps-label">Toutes les applis</span>' +
          '</button>' +
          '<button type="button" class="ab-top-pill ab-btn" data-ab-action="new" aria-label="Nouveautés Alphabette">' +
            '<span class="ab-new-badge">NEW</span>' +
          '</button>' +
        '</div>' +
        '<button type="button" class="ab-sub-btn ab-btn" data-ab-action="sub" aria-label="Informations sur l’abonnement Alphabette">' +
          svgIcon('crown') +
          '<span>Abonnement</span>' +
        '</button>' +
      '</div>' +
      '<div class="ab-bottom">' +
        '<div class="ab-app-info">' +
          '<div class="ab-app-title-row">' +
            '<a class="ab-app-title" href="#top" aria-label="' + appTitle + '">' + appTitle + '</a>' +
            (state.pinned ? '<span class="ab-pin-star" aria-label="Application épinglée">★</span>' : '') +
          '</div>' +
          '<div class="ab-app-sub">' + appSubtitle + '</div>' +
        '</div>' +
        '<div class="ab-actions">' +
          '<button type="button" class="ab-don-btn ab-btn" data-ab-action="don" aria-label="Soutenir Alphabette">' +
            svgIcon('heart') +
          '</button>' +
          '<button type="button" class="ab-big-btn ab-btn" data-ab-action="big" aria-pressed="' + (state.big ? 'true' : 'false') + '" aria-label="Activer le mode grand texte BIG">' +
            '<span>BIG</span>' + svgIcon('bars') +
          '</button>' +
          '<button type="button" class="ab-round-btn ab-btn" data-ab-action="theme" aria-label="' + (state.theme === 'dark' ? 'Passer en mode jour' : 'Passer en mode nuit') + '">' +
            svgIcon(state.theme === 'dark' ? 'sun' : 'moon') +
          '</button>' +
          '<button type="button" class="ab-round-btn ab-btn' + (state.speaking ? ' ab-speaking' : '') + '" data-ab-action="speak" aria-label="' + (state.speaking ? 'Arrêter la lecture vocale' : 'Lire la page à haute voix') + '">' +
            svgIcon(state.speaking ? 'volx' : 'vol') +
          '</button>' +
          '<button type="button" class="ab-round-btn ab-btn" data-ab-action="more" aria-expanded="' + (state.menuOpen ? 'true' : 'false') + '" aria-haspopup="menu" aria-label="Plus d’options">' +
            svgIcon('more') +
          '</button>' +
          '<div class="ab-dropdown' + (state.menuOpen ? ' open' : '') + '" role="menu">' +
            '<button type="button" class="ab-menu-item" role="menuitem" data-ab-menu="pin"><span>⭐ ' + (state.pinned ? 'Désépingler cette appli' : 'Épingler cette appli') + '</span></button>' +
            '<button type="button" class="ab-menu-item" role="menuitem" data-ab-menu="account"><span>👤 Mon inscription</span></button>' +
            '<button type="button" class="ab-menu-item" role="menuitem" data-ab-menu="simple"><span>🧘 Mode simple</span><span>' + (state.simple ? 'Actif' : '') + '</span></button>' +
            '<button type="button" class="ab-menu-item" role="menuitem" data-ab-menu="install"><span>📱 Installer sur mon téléphone</span></button>' +
            '<button type="button" class="ab-menu-item" role="menuitem" data-ab-menu="feedback"><span>💬 Donner mon avis</span></button>' +
            '<button type="button" class="ab-menu-item" role="menuitem" data-ab-menu="print"><span>🖨️ Imprimer</span></button>' +
            '<button type="button" class="ab-menu-item" role="menuitem" data-ab-menu="lang"><span>🌐 Langue</span><strong>' + state.lang + '</strong></button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function openModal(type) {
    state.modal = type;
    state.menuOpen = false;
    renderHeader();
    renderModal();
  }

  function closeModal() {
    state.modal = null;
    backdrop.classList.remove('open');
    backdrop.innerHTML = '';
  }

  function renderAppList(list) {
    var favs = getFavs();
    return list
      .map(function (item) {
        var isFav = favs.indexOf(item.id) !== -1;
        return (
          '<div class="ab-app-row">' +
            '<a class="ab-app-link" href="' + item.url + '" target="_blank" rel="noopener noreferrer">' +
              '<strong>' + item.name + '</strong>' +
              '<span>' + item.desc + '</span>' +
            '</a>' +
            '<button type="button" class="ab-fav-btn" data-ab-fav="' + item.id + '" aria-label="Mettre ' + item.name + ' en favori">' +
              (isFav ? '⭐' : '☆') +
            '</button>' +
          '</div>'
        );
      })
      .join('');
  }

  function renderModal() {
    if (!state.modal) return;
    var title = '';
    var body = '';

    if (state.modal === 'apps') {
      title = 'Toutes les applis Alphabette';
      body = renderAppList(SUITE_APPS);
    } else if (state.modal === 'new') {
      title = 'Nouveautés Alphabette';
      body = renderAppList(NEW_APPS);
    } else if (state.modal === 'sub') {
      title = 'Abonnement Alphabette';
      body =
        '<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Lancement de l’abonnement payant le <strong>7 mai</strong> :</p>' +
        '<ul style="margin:0 0 14px;padding-left:20px;font-size:15px;line-height:1.7;">' +
          '<li><strong>15 € / an</strong> pour une application au choix</li>' +
          '<li><strong>40 € / an</strong> pour toutes les applications de la suite Alphabette</li>' +
        '</ul>' +
        '<p style="margin:0;font-size:13.5px;opacity:0.8;">Sans publicité, sans traceur, conçu pour durer.</p>';
    } else if (state.modal === 'don') {
      title = 'Soutenir Alphabette';
      body =
        '<p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Alphabette est un projet indépendant conçu sans publicité et respectueux de votre vie privée.</p>' +
        '<p style="margin:0;font-size:14px;opacity:0.85;">Rendez-vous sur <a href="https://alphabette.fr" target="_blank" rel="noopener noreferrer" style="color:' + accent + ';font-weight:700;">alphabette.fr</a> pour soutenir le développement de la suite.</p>';
    } else if (state.modal === 'install') {
      title = 'Installer sur mon téléphone';
      body =
        '<p style="margin:0 0 10px;font-size:14.5px;line-height:1.6;">Ajoutez cette page sur votre écran d’accueil pour la retrouver en un geste :</p>' +
        '<ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.7;">' +
          '<li><strong>Sur iPhone (Safari) :</strong> appuyez sur Partager puis « Sur l’écran d’accueil ».</li>' +
          '<li><strong>Sur Android (Chrome) :</strong> ouvrez le menu ⋮ puis « Ajouter à l’écran d’accueil ».</li>' +
        '</ul>';
    } else if (state.modal === 'feedback') {
      title = 'Donner mon avis';
      body =
        '<p style="margin:0 0 12px;font-size:14.5px;line-height:1.6;">Votre retour aide à rendre Alphabette encore plus clair et agréable.</p>' +
        '<textarea id="ab-fb-text" rows="4" placeholder="Écrivez votre remarque ici…" style="width:100%;padding:10px;border-radius:10px;border:1px solid #cbd5e1;font:inherit;font-size:14.5px;margin-bottom:10px;background:transparent;color:inherit;"></textarea>' +
        '<button type="button" class="ab-close" data-ab-send-fb="1" style="background:' + accent + ';color:#16120c;border-color:transparent;">Enregistrer mon retour localement</button>';
    } else if (state.modal === 'lang') {
      title = 'Langue de l’interface';
      body =
        '<p style="margin:0 0 10px;font-size:14.5px;line-height:1.6;">Cette œuvre et sa clé de dialogue sont proposées en <strong>Français (FR)</strong>.</p>';
    }

    backdrop.innerHTML =
      '<div class="ab-modal">' +
        '<div class="ab-modal-head">' +
          '<h2 class="ab-modal-title">' + title + '</h2>' +
          '<button type="button" class="ab-close" data-ab-close="1">Fermer</button>' +
        '</div>' +
        '<div>' + body + '</div>' +
      '</div>';
    backdrop.classList.add('open');
  }

  function toggleSpeakPage() {
    if (!('speechSynthesis' in window)) {
      showToast('Lecture vocale non disponible sur ce navigateur.');
      return;
    }
    if (state.speaking) {
      window.speechSynthesis.cancel();
      state.speaking = false;
      renderHeader();
      return;
    }
    var mainEl = document.querySelector('main') || document.body;
    var text = (mainEl.innerText || '').trim();
    if (!text) return;
    window.speechSynthesis.cancel();
    var utter = new SpeechSynthesisUtterance(text.slice(0, 4500));
    utter.lang = 'fr-FR';
    utter.rate = 0.96;
    utter.onend = function () {
      state.speaking = false;
      renderHeader();
    };
    utter.onerror = function () {
      state.speaking = false;
      renderHeader();
    };
    state.speaking = true;
    renderHeader();
    window.speechSynthesis.speak(utter);
  }

  header.addEventListener('click', function (e) {
    var actionBtn = e.target.closest('[data-ab-action]');
    if (actionBtn) {
      var act = actionBtn.getAttribute('data-ab-action');
      if (act === 'apps') openModal('apps');
      else if (act === 'new') openModal('new');
      else if (act === 'sub') openModal('sub');
      else if (act === 'don') openModal('don');
      else if (act === 'big') {
        state.big = !state.big;
        safeSet(STORAGE_BIG, state.big ? 'true' : 'false');
        applyRootAttributes();
        renderHeader();
      } else if (act === 'theme') {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        safeSet(STORAGE_THEME, state.theme);
        applyRootAttributes();
        renderHeader();
      } else if (act === 'speak') {
        toggleSpeakPage();
      } else if (act === 'more') {
        state.menuOpen = !state.menuOpen;
        renderHeader();
      }
      return;
    }

    var menuBtn = e.target.closest('[data-ab-menu]');
    if (menuBtn) {
      var m = menuBtn.getAttribute('data-ab-menu');
      state.menuOpen = false;
      if (m === 'pin') {
        state.pinned = !state.pinned;
        safeSet(STORAGE_PINNED, state.pinned ? 'true' : 'false');
        renderHeader();
        showToast(state.pinned ? 'Application épinglée.' : 'Épingle retirée.');
      } else if (m === 'account') {
        openModal('sub');
      } else if (m === 'simple') {
        state.simple = !state.simple;
        if (state.simple && !state.big) {
          state.big = true;
          safeSet(STORAGE_BIG, 'true');
          applyRootAttributes();
        }
        renderHeader();
        showToast(state.simple ? 'Mode simple activé (confort de lecture agrandi).' : 'Mode simple désactivé.');
      } else if (m === 'install') {
        openModal('install');
      } else if (m === 'feedback') {
        openModal('feedback');
      } else if (m === 'print') {
        renderHeader();
        window.print();
      } else if (m === 'lang') {
        openModal('lang');
      }
    }
  });

  backdrop.addEventListener('click', function (e) {
    if (e.target === backdrop || e.target.closest('[data-ab-close]')) {
      closeModal();
      return;
    }
    var favBtn = e.target.closest('[data-ab-fav]');
    if (favBtn) {
      toggleFav(favBtn.getAttribute('data-ab-fav'));
      renderModal();
      return;
    }
    if (e.target.closest('[data-ab-send-fb]')) {
      var ta = document.getElementById('ab-fb-text');
      if (ta && ta.value.trim()) {
        safeSet('ab_last_feedback', ta.value.trim());
        closeModal();
        showToast('Merci ! Votre note a été enregistrée sur cet appareil.');
      }
    }
  });

  document.addEventListener('click', function (e) {
    if (state.menuOpen && !header.contains(e.target)) {
      state.menuOpen = false;
      renderHeader();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (state.modal) closeModal();
      if (state.menuOpen) {
        state.menuOpen = false;
        renderHeader();
      }
    }
  });

  function mount() {
    renderHeader();
    if (document.body.firstChild) {
      document.body.insertBefore(header, document.body.firstChild);
    } else {
      document.body.appendChild(header);
    }
    document.body.appendChild(backdrop);
    document.body.appendChild(toast);
  }

  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);
})();
