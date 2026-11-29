/*
 * Tréninkový deník – aplikace
 */
(function () {
  'use strict';
  var P = TD.parser, api = TD.api, CFG = TD.CONFIG;
  var $app = document.getElementById('app');
  var $overlay = document.getElementById('overlay');
  var $toast = document.getElementById('toast');

  /* ================= Pomocné funkce ================= */
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function todayIso() { var d = new Date(); return P.iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
  function toDate(iso) { var p = iso.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +(p[2] || 1))); }
  function fromDate(d) { return P.iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  function addDays(iso, n) { var d = toDate(iso); d.setUTCDate(d.getUTCDate() + n); return fromDate(d); }
  function wd(iso) { return toDate(iso).getUTCDay(); }
  function mondayOf(iso) { return addDays(iso, -((wd(iso) + 6) % 7)); }
  var WD_LONG = ['neděle', 'pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota'];
  var WD_SHORT = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];
  var MONTHS = ['leden', 'únor', 'březen', 'duben', 'květen', 'červen', 'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec'];
  function dm(iso) { var d = toDate(iso); return d.getUTCDate() + '. ' + (d.getUTCMonth() + 1) + '.'; }
  function dmy(iso) { return dm(iso) + ' ' + toDate(iso).getUTCFullYear(); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function relLabel(iso) {
    var t = todayIso();
    if (iso === t) return 'Dnes';
    if (iso === addDays(t, 1)) return 'Zítra';
    if (iso === addDays(t, -1)) return 'Včera';
    return '';
  }
  function mmss(sec) { sec = Math.max(0, Math.ceil(sec)); var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + P.pad(s); }
  function mmssUp(sec) { sec = Math.max(0, Math.floor(sec)); var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + P.pad(s); }

  var LS = {
    get: function (k, def) { try { var v = localStorage.getItem(k); if (v == null) v = sessionStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set: function (k, v, sessionOnly) { try { (sessionOnly ? sessionStorage : localStorage).setItem(k, JSON.stringify(v)); } catch (e) { } },
    del: function (k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) { } }
  };

  var ICON = {
    day: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.6" class="fill"/></svg>',
    week: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M7 14h10M7 17h6"/></svg>',
    month: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M7.5 13.5h1M11.5 13.5h1M15.5 13.5h1M7.5 16.5h1M11.5 16.5h1" stroke-width="2.4"/></svg>',
    coach: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    prev: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    refresh: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/></svg>',
    logout: '<svg viewBox="0 0 24 24"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 8l-4 4 4 4M5 12h10"/></svg>',
    timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5M19 6l1.5-1.5"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" class="fill"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="3.4"/></svg>',
    skip: '<svg viewBox="0 0 24 24"><path d="M6 5l9 7-9 7z" class="fill"/><path d="M18 5v14" stroke-width="2.6"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M18 5l-9 7 9 7z" class="fill"/><path d="M6 5v14" stroke-width="2.6"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" class="fill"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" class="fill"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    voice: '<svg viewBox="0 0 24 24"><path d="M5 18.5V17a5 5 0 0 1 5-5h0a5 5 0 0 1 5 5v1.5"/><circle cx="10" cy="7" r="3.2"/><path d="M18 6.5a4 4 0 0 1 0 5M20.5 4.5a7 7 0 0 1 0 9"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2A4.5 4.5 0 0 1 21 18.5"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" class="fill"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" class="fill"/></svg>',
    leaf: '<svg viewBox="0 0 24 24"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/></svg>'
  };

  /* ================= Stav ================= */
  var S = {
    session: LS.get('td.session', null),
    store: null,
    loading: false,
    error: '',
    prefs: Object.assign({ sound: true, voice: false, theme: 'auto', ignoreOld: false,
      chart: { metrics: ['unava', 'bolest', 'psychika', 'spanek'], days: 28, who: 'all' },
      evalF: { who: 'all', days: 28, show: 'all', metrics: ['unava', 'bolest', 'psychika', 'spanek'] } }, LS.get('td.prefs', {})),
    evalLimit: 30,
    _migr: 0,
    accounts: LS.get('td.accounts', null),
    overlay: null,     // 'eval' | 'builder' | 'run'
    form: null,
    builder: null,
    run: null,
    missingOpen: false
  };

  function savePrefs() { LS.set('td.prefs', S.prefs); }
  function user() { return S.store ? S.store.user : (S.session && S.session.user); }
  function isCoach() { var u = user(); return u && u.role === 'coach'; }
  function canEdit(athlete) { var u = user(); return u && (u.role === 'coach' || u.athlete === athlete); }
  function athletes() {
    var all = (S.store && S.store.athletes) || [];
    var u = user();
    if (!u || u.role === 'coach') return all.slice();
    var rest = all.filter(function (a) { return a !== u.athlete; });
    return all.indexOf(u.athlete) >= 0 ? [u.athlete].concat(rest) : all.slice();
  }
  function defaultAthlete() { var u = user(); return (u && u.athlete) || athletes()[0] || ''; }
  function getDay(date) { return (S.store && S.store.days[date]) || null; }
  function training(day, a) { return day ? (day.trainings[a] || '') : ''; }
  function evalOf(day, a) { return day && day.evals[a]; }

  /* ================= Outbox (offline) ================= */
  function outbox() { return LS.get('td.outbox', []); }
  function setOutbox(v) { LS.set('td.outbox', v); }
  function applyOutbox(parsed) {
    outbox().forEach(function (it) {
      var d = parsed.days[it.date];
      if (!d) return;
      d.evals[it.athlete] = Object.assign(P.parseEval(P.formatEval(it.values, it.positive, it.note, it.times)), { pending: true });
    });
  }
  /**
   * Odešle hodnocení uložená bez internetu. Volá se při startu, při každém stažení dat,
   * po připojení k internetu, při návratu do aplikace a každých 30 s, dokud něco čeká.
   */
  var flushing = null;
  function flushOutbox() {
    if (flushing) return flushing;
    var items = outbox();
    if (!items.length || !S.session) return Promise.resolve(0);
    var sent = 0, offline = false, token = S.session.token;
    flushing = items.reduce(function (p, it) {
      return p.then(function () {
        if (offline) return;
        return api.saveEval(token, it).then(function () {
          sent++;
          setOutbox(outbox().filter(function (x) { return !(x.date === it.date && x.athlete === it.athlete); }));
        }, function (e) {
          if (e.network) { offline = true; return; }      // pořád bez internetu – zkusíme později
          // server hodnocení odmítl (např. neplatné datum) – nevracet ho do fronty donekonečna
          setOutbox(outbox().filter(function (x) { return !(x.date === it.date && x.athlete === it.athlete); }));
          toast('Hodnocení z ' + it.date + ' se nepodařilo zapsat: ' + e.message, 5000);
        });
      });
    }, Promise.resolve()).then(function () {
      flushing = null;
      if (sent) { toast(sent === 1 ? 'Uložené hodnocení jsem odeslala do tabulky ✓' : 'Uložená hodnocení jsem odeslala do tabulky ✓'); }
      if (S.store) render();
      return sent;
    });
    return flushing;
  }
  function pendingBanner() {
    return outbox().length ? '<div class="banner pend">⏳ Máš hodnocení, které ještě není v tabulce. Odešle se samo, jakmile budeš online.</div>' : '';
  }

  /* ================= Data ================= */
  function buildStore(payload) {
    if (payload.evalTemplate) P.setTemplate(payload.evalTemplate);
    var parsed = P.parseSheets(payload.sheets || []);
    applyOutbox(parsed);
    return { athletes: parsed.athletes, days: parsed.days, user: payload.user || S.session.user, fetchedAt: payload.fetchedAt, demo: !!payload.demo };
  }

  function loadCache() {
    var c = LS.get('td.cache', null);
    if (c && S.session && c.login === S.session.user.login && c.payload) {
      try { S.store = buildStore(c.payload); } catch (e) { S.store = null; }
    }
  }

  function refresh(silent) {
    if (!S.session) return Promise.resolve();
    if (S.loading) { S.refreshAgain = true; return Promise.resolve(); }
    S.loading = true; S.error = '';
    if (!silent) renderHeaderOnly();
    var sess = S.session;   // když se mezitím přepne účet, starou odpověď zahodíme
    return flushOutbox().then(function () {
      if (S.session !== sess) throw { stale: true };
      return api.data(sess.token);
    }).then(function (res) {
      S.loading = false;
      if (S.session !== sess) return;
      LS.set('td.cache', { login: S.session.user.login, payload: { sheets: res.sheets, user: res.user, fetchedAt: res.fetchedAt, demo: res.demo, evalTemplate: res.evalTemplate } });
      S.store = buildStore(res);
      if (res.user) { S.session.user = res.user; saveSession(); }
      render();
      if (S.refreshAgain) { S.refreshAgain = false; refresh(true); }
    }, function (e) {
      S.loading = false;
      if (S.session !== sess || (e && e.stale)) return;
      if (e.code === 'auth') { toast('Přihlášení vypršelo, přihlas se znovu'); logout(true); return; }
      S.error = e.network ? 'Jsi offline – zobrazuji naposledy stažená data.' : e.message;
      render();
    });
  }

  function saveSession() {
    if (!S.session) return;
    LS.set('td.session', S.session, !S.session.remember);
  }

  function logout(force) {
    if (!force && outbox().length) { toast('Máš neodeslané hodnocení – počkej, až budeš online'); return; }
    LS.del('td.session'); LS.del('td.cache'); setOutbox([]);
    S.session = null; S.store = null; S.overlay = null; S.loading = false; S.refreshAgain = false;
    if (S.run) { S.run.stop(); S.run = null; }
    location.hash = '';
    render();
    loadAccounts();
  }

  /* ================= Routování ================= */
  function route() {
    var h = decodeURIComponent((location.hash || '').replace(/^#\/?/, ''));
    var p = h.split('/');
    var view = p[0];
    var r = { view: view, date: p[1], athlete: p[2] };
    if (['den', 'tyden', 'mesic', 'prehled'].indexOf(view) < 0) {
      r = isCoach() ? { view: 'prehled' } : { view: 'den' };
    }
    if (!r.date || !/^\d{4}-\d{2}(-\d{2})?$/.test(r.date)) r.date = todayIso();
    if (r.view === 'mesic') r.date = r.date.slice(0, 7);
    else if (r.date.length === 7) r.date = r.date + '-01';
    var list = athletes();
    if (!r.athlete || list.indexOf(r.athlete) < 0) r.athlete = defaultAthlete();
    return r;
  }
  function go(view, date, athlete) {
    var r = route();
    var parts = [view, date || r.date];
    if (view !== 'prehled') parts.push(athlete || r.athlete);
    var h = '#' + parts.map(encodeURIComponent).join('/');
    if (location.hash === h) render(); else location.hash = h;
  }

  /* ================= Vykreslení ================= */
  function render() {
    applyTheme();
    if (!S.session) { $app.innerHTML = loginView(); renderOverlay(); return; }
    if (!S.store) {
      $app.innerHTML = '<div class="splash"><div class="spinner"></div><p>Načítám tréninky…</p>' + (S.error ? '<p class="err">' + esc(S.error) + '</p><button class="btn" data-action="refresh">Zkusit znovu</button>' : '') + '</div>';
      return;
    }
    var r = route();
    var body = r.view === 'prehled' ? (isCoach() ? coachView(r) : myView(r)) : r.view === 'tyden' ? weekView(r) : r.view === 'mesic' ? monthView(r) : dayView(r);
    $app.innerHTML =
      '<header class="top" id="top">' + headerInner() + '</header>' +
      (r.view !== 'prehled' && athletes().length > 1 ? athleteTabs(r) : '') +
      (S.error ? '<div class="banner warn">' + esc(S.error) + '</div>' : (navigator.onLine === false ? '<div class="banner warn">Jsi offline – vidíš naposledy stažená data.</div>' : '')) +
      pendingBanner() +
      '<main id="view" class="view view-' + r.view + '">' + body + '</main>' +
      navBar(r);
    renderOverlay();
  }

  var THEME_ICON = {
    auto: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 0 0 16z" class="fill"/></svg>',
    light: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>',
    dark: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>'
  };
  var THEME_NAME = { auto: 'podle telefonu', light: 'světlý', dark: 'tmavý' };
  function applyTheme() {
    var t = S.prefs.theme || 'auto';
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
    var dark = t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    var mt = document.querySelector('meta[name=theme-color]');
    if (mt) mt.setAttribute('content', dark ? '#15171c' : '#fbf6ef');
  }
  function themeBtn() {
    var t = S.prefs.theme || 'auto';
    return '<button class="icon-btn" data-action="theme" aria-label="Vzhled: ' + THEME_NAME[t] + '" title="Vzhled: ' + THEME_NAME[t] + '">' + THEME_ICON[t] + '</button>';
  }

  function headerInner() {
    var u = user();
    return '<div class="brand-sm"><span class="mark">' + markSvg() + '</span><div><b>' + esc(CFG.APP_NAME) + '</b><small>' + esc(u.name || u.login) + (S.store && S.store.demo ? ' · <span class="demo-tag">DEMO</span>' : '') + (S.store && S.store.fetchedAt ? ' · <span title="Data z tabulky naposledy stažena">' + (S.loading ? 'stahuji…' : '⟳ ' + timeLabel(S.store.fetchedAt)) + '</span>' : '') + '</small></div></div>' +
      '<div class="top-actions">' + themeBtn() + '<button class="icon-btn' + (S.loading ? ' spin' : '') + '" data-action="refresh" aria-label="Obnovit">' + ICON.refresh + '</button>' +
      '<button class="icon-btn" data-action="logout" aria-label="Změnit účet" title="Změnit účet">' + ICON.users + '</button></div>';
  }
  function timeLabel(iso) {
    var d = new Date(iso), t = new Date();
    var hm = d.getHours() + ':' + P.pad(d.getMinutes());
    return d.toDateString() === t.toDateString() ? hm : d.getDate() + '. ' + (d.getMonth() + 1) + '. ' + hm;
  }
  function renderHeaderOnly() { var t = document.getElementById('top'); if (t) t.innerHTML = headerInner(); }

  /* ikona: deníček s běžcem */
  function markSvg() { return TD.ICON_SVG; }

  function athleteTabs(r) {
    var u = user();
    return '<div class="tabs" role="tablist">' + athletes().map(function (a) {
      var own = u.athlete === a;
      return '<button role="tab" class="tab' + (a === r.athlete ? ' on' : '') + '" style="--av:' + avColor(a) + '" data-action="athlete" data-name="' + esc(a) + '"><span class="av sm" style="--av:' + avColor(a) + '">' + esc(a.charAt(0)) + '</span>' + esc(a) + (own ? '<small>já</small>' : '') + '</button>';
    }).join('') + '</div>';
  }

  function navBar(r) {
    var items = isCoach()
      ? [['prehled', 'Přehled', ICON.coach], ['den', 'Den', ICON.day], ['tyden', 'Týden', ICON.week], ['mesic', 'Měsíc', ICON.month]]
      : [['den', 'Den', ICON.day], ['tyden', 'Týden', ICON.week], ['mesic', 'Měsíc', ICON.month], ['prehled', 'Můj přehled', ICON.coach]];
    return '<nav class="nav">' + items.map(function (it) {
      return '<button class="' + (r.view === it[0] ? 'on' : '') + '" data-action="nav" data-view="' + it[0] + '">' + it[2] + '<span>' + it[1] + '</span></button>';
    }).join('') + '</nav>';
  }

  /* ---------- Pozitivní nálada ---------- */
  var AV_COLORS = ['#ff5b3a', '#6a5cff', '#12b39a', '#ff9f1c', '#ff4f9a', '#2d8cff'];
  function avColor(name) {
    var all = (S.store && S.store.athletes) || [];
    var i = all.indexOf(name);
    if (i < 0) { i = 0; for (var k = 0; k < name.length; k++) i += name.charCodeAt(k); }
    return AV_COLORS[i % AV_COLORS.length];
  }
  function vocative(n) {
    if (/a$/i.test(n)) return n.slice(0, -1) + 'o';
    return n;
  }
  function greeting() {
    var h = new Date().getHours();
    return h < 10 ? 'Dobré ráno' : h < 18 ? 'Ahoj' : 'Dobrý večer';
  }
  var SAVE_VIBES = ['Díky! Skvělá práce 💪', 'Jsi super ✨', 'Paráda, díky za hodnocení 🙌', 'Hotovo! Trenér to uvidí 👏'];
  function pickByDate(list, d) { var n = 0; for (var i = 0; i < d.length; i++) n += d.charCodeAt(i) * (i + 1); return list[n % list.length]; }

  function celebrate() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var box = document.createElement('div');
    box.className = 'confetti';
    var cols = ['#ff5b3a', '#ffc93c', '#12b39a', '#6a5cff', '#ff4f9a', '#2d8cff'];
    for (var i = 0; i < 46; i++) {
      var c = document.createElement('i');
      c.style.left = (Math.random() * 100) + '%';
      c.style.background = cols[i % cols.length];
      c.style.animationDelay = (Math.random() * 0.25) + 's';
      c.style.animationDuration = (0.9 + Math.random() * 0.8) + 's';
      c.style.setProperty('--x', (Math.random() * 120 - 60) + 'px');
      c.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      box.appendChild(c);
    }
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 2000);
  }

  /* ---------- Formátování textu tréninku ---------- */
  var HL_DUR = /(\d+(?:[.,]\d+)?\s*(?:[-–]\s*\d+(?:[.,]\d+)?\s*)?(?:s|sec|sek|min|minut\p{L}*|vteřin\p{L}*)(?!\p{L}))/gu;
  var HL_PCT = /(\d+(?:\s*[-–]\s*\d+)?\s*%)/g;
  function hl(s) { return esc(s).replace(HL_DUR, '<span class="dur">$1</span>').replace(HL_PCT, '<span class="pct">$1</span>'); }
  function formatTraining(text) {
    var lines = text.replace(/\r/g, '').split('\n');
    var out = '', inList = false, para = [];
    function flushPara() { if (para.length) { out += '<p>' + para.join('<br>') + '</p>'; para = []; } }
    lines.forEach(function (ln) {
      // odrážky: - – — • * · ▪ ►, „+ něco“ a číslování „1.“ / „1)“ (ne šipka „->“)
      var m = /^(\s*)([-–—•*·▪►](?!>)|\+(?=\s)|\d{1,2}[.)](?=\s))\s*(.*)$/.exec(ln);
      if (m && m[3].trim()) {
        flushPara();
        if (!inList) { out += '<ul>'; inList = true; }
        var mk = /^\d/.test(m[2]) ? ' data-n="' + esc(m[2]) + '"' : m[2] === '+' ? ' data-n="+"' : '';
        out += '<li' + (m[1].length >= 2 ? ' class="sub"' : '') + mk + '>' + hl(m[3]) + '</li>';
      } else if (!ln.trim()) {
        if (inList) { out += '</ul>'; inList = false; }
        flushPara();
      } else {
        if (inList) { out += '</ul>'; inList = false; }
        para.push(hl(ln.trim()));
      }
    });
    if (inList) out += '</ul>';
    flushPara();
    return out;
  }
  function firstLines(text, n) {
    return text.split('\n').map(function (l) { return l.replace(/^\s*(?:[-–—•*·▪►]+(?!>)|\+(?=\s)|\d{1,2}[.)](?=\s))\s*/, '').trim(); }).filter(Boolean).slice(0, n).join(' · ');
  }

  /* ---------- Chybějící hodnocení ---------- */
  function missingFor(a) {
    var t = todayIso(), out = [];
    var days = S.prefs.ignoreOld ? 7 : (CFG.MISSING_DAYS || 30);
    for (var i = 1; i <= days; i++) {
      var d = addDays(t, -i), day = getDay(d);
      if (!day) continue;
      var ev = evalOf(day, a);
      if (P.classifyTraining(training(day, a)) === 'training' && ev && !ev.hidden && !ev.filled) out.push(d);
    }
    return out;
  }
  /** Upozornění na nevyplněná hodnocení – bez počítání, jen data k proklikání. */
  function missingNotice(a, own, compact) {
    var miss = missingFor(a);
    if (compact) {
      if (!miss.length) return '';
      return '<div class="notice compact"><button class="notice-t" data-action="toggleMissing" aria-expanded="' + !!S.missingOpen + '">' + ICON.pen + '<span>Nemáš vyplněné hodnocení u některých tréninků</span><i class="chev">' + (S.missingOpen ? '▴' : '▾') + '</i></button>' +
        (S.missingOpen ? '<div class="chips">' + miss.map(function (x) {
          return '<button class="chip sm" data-action="openEval" data-date="' + x + '" data-name="' + esc(a) + '">' + WD_SHORT[wd(x)] + ' ' + dm(x) + '</button>';
        }).join('') + '</div><button class="link sm" data-action="toggleOld">' + (S.prefs.ignoreOld ? 'Zobrazit i starší' : 'Ignorovat tréninky starší než týden') + '</button>' : '') + '</div>';
    }
    var toggle = '<button class="link sm" data-action="toggleOld">' + (S.prefs.ignoreOld ? 'Zobrazit i starší' : 'Ignorovat tréninky starší než týden') + '</button>';
    if (!miss.length) return S.prefs.ignoreOld && own ? '' : '';
    return '<div class="notice"><div class="notice-t">' + ICON.pen + '<span>' + (own ? 'Nemáš vyplněné hodnocení u některých tréninků' : esc(a) + ' nemá vyplněná všechna hodnocení') + '</span></div>' +
      '<div class="chips">' + miss.map(function (x) {
        return '<button class="chip sm" data-action="' + (own ? 'openEval' : 'openDay') + '" data-date="' + x + '" data-name="' + esc(a) + '">' + WD_SHORT[wd(x)] + ' ' + dm(x) + '</button>';
      }).join('') + '</div>' + toggle + '</div>';
  }

  /* ---------- DEN ---------- */
  function dayView(r) {
    var a = r.athlete, d = r.date, day = getDay(d), t = todayIso();
    var text = training(day, a);
    var kind = P.classifyTraining(text);
    var rel = relLabel(d);
    var html = '';

    var u = user();
    if (u.athlete === a) html += missingNotice(a, true, true);

    html += '<div class="datebar">' +
      '<button class="icon-btn" data-action="shift" data-n="-1" aria-label="Předchozí den">' + ICON.prev + '</button>' +
      '<div class="date-title"><b>' + cap(WD_LONG[wd(d)]) + '</b><span>' + dmy(d) + (rel ? ' <em class="rel">' + rel + '</em>' : '') + '</span></div>' +
      '<button class="icon-btn" data-action="shift" data-n="1" aria-label="Další den">' + ICON.next + '</button></div>';
    if (d !== t) html += '<div class="center"><button class="btn ghost sm" data-action="today">Skočit na dnešek</button></div>';

    if (!day) {
      html += '<div class="card empty-card"><p>Pro tento den v tabulce není řádek.</p></div>';
      return html;
    }

    if (kind === 'rest') {
      html += '<div class="card rest-card"><div class="rest-ico">' + ICON.leaf + '</div><h2>' + esc(text.split('\n')[0]) + '</h2><p>Užij si odpočinek 🌿</p></div>';
    } else if (kind === 'empty') {
      html += '<div class="card empty-card"><h2>Trénink zatím není zapsaný</h2><p>' + (text ? esc(text) : 'Trenér ho ještě doplní.') + '</p></div>';
    } else if (/^#(ERROR!|NAME\?|VALUE!|REF!|N\/A|DIV\/0!)/.test(text.trim())) {
      html += '<div class="card empty-card warn-card"><h2>V tabulce je u tréninku chyba</h2><p>Buňka ukazuje <b>' + esc(text.trim()) + '</b>. Nejspíš začíná pomlčkou nebo „+“ a Google ji bere jako vzorec. Napiš na začátek apostrof <b>\'</b> nebo nejdřív nadpis a odrážky až na další řádek.</p></div>';
    } else {
      html += '<article class="card training"><div class="card-head"><span class="who">' + esc(a) + '</span><span class="tag">Trénink</span></div><div class="ttext">' + formatTraining(text) + '</div></article>';
    }

    if (day.notes && day.notes.length) {
      html += '<div class="card note"><div class="card-head"><span class="tag">Poznámka</span></div>' + day.notes.map(function (n) { return '<p>' + esc(n).replace(/\n/g, '<br>') + '</p>'; }).join('') + '</div>';
    }

    if (kind === 'training') {
      var timers = P.parseTimers(text);
      var chips = P.timerChips(text);
      html += '<div class="card timer-card"><div class="card-head"><span class="tag">' + ICON.timer + ' Časomíry z tréninku</span></div>';
      if (timers.length) {
        html += '<div class="tlist">' + timers.map(function (tm, i) {
          return '<div class="titem t-' + tm.type + '"><button class="tplay" data-action="runTimer" data-i="' + i + '" aria-label="Spustit ' + esc(tm.title) + '">' + ICON.play + '</button>' +
            '<button class="tinfo" data-action="runTimer" data-i="' + i + '"><b>' + esc(tm.title) + '</b><small>' + esc(tm.meta) + '</small></button>' +
            '<button class="icon-btn" data-action="editTimer" data-i="' + i + '" aria-label="Upravit časomíru">' + ICON.pen + '</button></div>';
        }).join('') + '</div>';
        if (timers.length > 1) html += '<button class="btn ghost block" data-action="runAll">' + ICON.play + ' Celý trénink za sebou</button>';
      } else {
        html += '<p class="muted">V tréninku jsem nenašla série ani intervaly.</p>';
      }
      if (chips.length) {
        html += '<div class="sub-h">Jednotlivé časy</div><div class="chips">' + chips.map(function (c, i) {
          return '<button class="chip k-' + c.kind + '" data-action="quick" data-i="' + i + '"><small>' + c.label + '</small>' + esc(c.value) + '</button>';
        }).join('') + '</div>';
      }
      html += '<button class="link" data-action="builder">+ vlastní časomíra</button></div>';
    }

    html += evalCard(day, a);

    if (kind === 'training' && u.athlete === a && d === t) {
      var tm1 = addDays(t, 1), tt = training(getDay(tm1), a), tk = P.classifyTraining(tt);
      if (tk !== 'empty') html += '<button class="card next-card" data-action="openDay" data-date="' + tm1 + '"><small>Zítra · ' + WD_LONG[wd(tm1)] + ' ' + dm(tm1) + '</small><span>' + (tk === 'rest' ? '🌿 volno' : esc(firstLines(tt, 2))) + '</span></button>';
    }
    if (kind !== 'training' && u.athlete === a) {
      var nx = nextTraining(a, d);
      if (nx) html += '<button class="card next-card" data-action="openDay" data-date="' + nx + '"><small>Další trénink · ' + WD_LONG[wd(nx)] + ' ' + dm(nx) + '</small><span>' + esc(firstLines(training(getDay(nx), a), 2)) + '</span></button>';
    }
    return html;
  }

  function nextTraining(a, from) {
    for (var i = 1; i <= 14; i++) {
      var d = addDays(from, i), day = getDay(d);
      if (day && P.classifyTraining(training(day, a)) === 'training') return d;
    }
    return null;
  }

  function scaleBar(v) {
    var s = '';
    for (var i = 1; i <= 10; i++) s += '<i class="' + (i <= v ? 'on' : '') + '"></i>';
    return '<span class="bar">' + s + '</span>';
  }

  function evalCard(day, a) {
    var ev = evalOf(day, a);
    if (!ev || ev.hidden) return '';
    // na volno (a dny bez zapsaného tréninku) se hodnocení nenabízí – jen se ukáže, pokud už v tabulce je
    if (!ev.filled && P.classifyTraining(training(day, a)) !== 'training') return '';
    var d = day.date, past = d <= todayIso(), edit = canEdit(a);
    var head = '<div class="card-head"><span class="tag">Hodnocení</span>' + (ev.pending ? '<span class="pending">čeká na odeslání</span>' : '') + '</div>';
    if (ev.filled) {
      return '<div class="card eval">' + head + '<div class="metrics">' + P.METRICS.map(function (m) {
        var v = ev.values[m.key];
        return '<div class="metric m-' + m.key + (v != null && v >= CFG.HIGH_ALERT ? ' high' : '') + '"><span class="ml">' + m.label + '</span><b>' + (v == null ? '–' : v) + '</b>' + (v == null ? '' : scaleBar(v)) + '</div>';
      }).join('') + '</div>' +
        (ev.positive ? '<p class="positive">✨ ' + esc(ev.positive) + '</p>' : '') +
        (ev.times ? '<p class="positive">⏱ ' + esc(ev.times) + '</p>' : '') +
        (ev.note ? '<p class="evnote">💬 ' + esc(ev.note) + '</p>' : '') +
        (edit ? '<button class="btn ghost sm" data-action="openEval" data-date="' + d + '" data-name="' + esc(a) + '">' + ICON.pen + ' Upravit</button>' : '') + '</div>';
    }
    var other = ev.other ? '<p class="evnote">Trenér: „' + esc(ev.other) + '“</p>' : '';
    if (!edit) return '<div class="card eval muted-card">' + head + '<p class="muted">Zatím nevyplněno.</p>' + other + '</div>';
    if (!past) return '<div class="card eval muted-card">' + head + '<p class="muted">Hodnocení vyplníš po tréninku.</p></div>';
    var isTraining = P.classifyTraining(training(day, a)) === 'training';
    return '<div class="card eval cta' + (isTraining ? '' : ' soft') + '">' + head + other +
      '<p>' + (isTraining ? 'Jak se trénink povedl?' : 'Chceš zapsat, jak se cítíš?') + '</p>' +
      '<button class="btn primary block" data-action="openEval" data-date="' + d + '" data-name="' + esc(a) + '">' + ICON.pen + ' Vyplnit hodnocení</button></div>';
  }

  /* ---------- TÝDEN ---------- */
  function weekView(r) {
    var a = r.athlete, mon = mondayOf(r.date), sun = addDays(mon, 6), t = todayIso();
    var html = '<div class="datebar"><button class="icon-btn" data-action="shift" data-n="-7">' + ICON.prev + '</button>' +
      '<div class="date-title"><b>Týden</b><span>' + dm(mon) + ' – ' + dmy(sun) + '</span></div>' +
      '<button class="icon-btn" data-action="shift" data-n="7">' + ICON.next + '</button></div>';
    if (mondayOf(t) !== mon) html += '<div class="center"><button class="btn ghost sm" data-action="today">Tento týden</button></div>';
    html += '<div class="week">';
    for (var i = 0; i < 7; i++) {
      var d = addDays(mon, i), day = getDay(d), text = training(day, a), kind = P.classifyTraining(text), ev = evalOf(day, a);
      var status = '';
      if (ev && !ev.hidden) {
        if (ev.filled) status = '<span class="st ok" title="Hodnocení vyplněno">' + ICON.check + '</span>';
        else if (kind === 'training' && d < t) status = '<span class="st miss" title="Chybí hodnocení">!</span>';
      }
      var vals = ev && ev.filled ? '<span class="minivals">' + P.METRICS.map(function (m) { return '<i class="m-' + m.key + '">' + (ev.values[m.key] == null ? '–' : ev.values[m.key]) + '</i>'; }).join('') + '</span>' : '';
      html += '<button class="wrow k-' + kind + (d === t ? ' today' : '') + '" data-action="openDay" data-date="' + d + '">' +
        '<span class="wd"><b>' + WD_SHORT[wd(d)] + '</b><small>' + dm(d) + '</small></span>' +
        '<span class="wt">' + (kind === 'empty' ? '<em>nezapsáno</em>' : esc(firstLines(text, 3))) + vals + '</span>' + status + '</button>';
    }
    html += '</div>';
    return html;
  }

  /* ---------- MĚSÍC ---------- */
  function monthView(r) {
    var a = r.athlete, ym = r.date, y = +ym.slice(0, 4), m = +ym.slice(5, 7), t = todayIso();
    var first = ym + '-01', start = mondayOf(first);
    var html = '<div class="datebar"><button class="icon-btn" data-action="shiftMonth" data-n="-1">' + ICON.prev + '</button>' +
      '<div class="date-title"><b>' + cap(MONTHS[m - 1]) + '</b><span>' + y + '</span></div>' +
      '<button class="icon-btn" data-action="shiftMonth" data-n="1">' + ICON.next + '</button></div>';
    if (t.slice(0, 7) !== ym) html += '<div class="center"><button class="btn ghost sm" data-action="today">Tento měsíc</button></div>';
    html += '<div class="cal"><div class="cal-h">' + ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="cal-g">';
    var stats = { training: 0, rest: 0, filled: 0, evalable: 0, sums: {}, counts: {} };
    var points = {};
    P.METRICS.forEach(function (mm) { stats.sums[mm.key] = 0; stats.counts[mm.key] = 0; points[mm.key] = []; });
    var visibleEvals = false;
    for (var i = 0; i < 42; i++) {
      var d = addDays(start, i);
      var inMonth = d.slice(0, 7) === ym;
      if (!inMonth && i >= 35) break;
      var day = getDay(d), text = training(day, a), kind = P.classifyTraining(text), ev = evalOf(day, a);
      if (inMonth && day) {
        if (kind === 'training') stats.training++;
        if (kind === 'rest') stats.rest++;
        if (ev && !ev.hidden) {
          visibleEvals = true;
          if (kind === 'training' && d <= t) stats.evalable++;
          if (ev.filled) {
            if (kind === 'training') stats.filled++;
            P.METRICS.forEach(function (mm) { var v = ev.values[mm.key]; if (v != null) { stats.sums[mm.key] += v; stats.counts[mm.key]++; points[mm.key].push({ x: d, y: v }); } });
          }
        }
      }
      var mark = ev && !ev.hidden && ev.filled ? '<i class="ok">' + ICON.check + '</i>' : (ev && !ev.hidden && kind === 'training' && d < t ? '<i class="miss">!</i>' : '');
      html += '<button class="cell' + (inMonth ? '' : ' out') + ' k-' + kind + (d === t ? ' today' : '') + '" data-action="openDay" data-date="' + d + '"><span class="n">' + toDate(d).getUTCDate() + '</span><span class="dot"></span>' + mark + '</button>';
    }
    html += '</div><div class="legend"><span><i class="dot k-training"></i>trénink</span><span><i class="dot k-rest"></i>volno</span>' + (visibleEvals ? '<span><i class="ok sm">' + ICON.check + '</i>hodnocení</span>' : '') + '</div></div>';

    html += '<div class="stats"><div class="stat"><b>' + stats.training + '</b><span>tréninků</span></div><div class="stat"><b>' + stats.rest + '</b><span>dní volna</span></div>' +
'</div>';
    if (visibleEvals && stats.filled) {
      html += '<div class="card"><div class="card-head"><span class="tag">Průměr za měsíc</span></div><div class="metrics">' + P.METRICS.map(function (mm) {
        var avg = stats.counts[mm.key] ? stats.sums[mm.key] / stats.counts[mm.key] : null;
        return '<div class="metric m-' + mm.key + '"><span class="ml">' + mm.label + '</span><b>' + (avg == null ? '–' : avg.toFixed(1).replace('.', ',')) + '</b>' + (avg == null ? '' : scaleBar(Math.round(avg))) + '</div>';
      }).join('') + '</div>' +
        (stats.filled >= 2 ? lineChart(P.METRICS.map(function (mm) { return { label: mm.label, color: MCOL[mm.key], points: points[mm.key] }; }), ym + '-01', fromDate(new Date(Date.UTC(y, m, 0)))) : '') + '</div>';
    }
    return html;
  }

  /* ---------- Graf ---------- */
  var MCOL = { unava: 'var(--m-unava)', bolest: 'var(--m-bolest)', psychika: 'var(--m-psychika)', spanek: 'var(--m-spanek)' };
  /** series: [{ label, color, points: [{x: iso, y}] }] */
  function lineChart(series, from, to) {
    var W = 340, H = 160, L = 22, R = 8, T = 8, B = 22;
    var span = Math.max(1, (toDate(to) - toDate(from)) / 864e5);
    var x = function (d) { return L + (W - L - R) * ((toDate(d) - toDate(from)) / 864e5) / span; };
    var y = function (v) { return T + (H - T - B) * (1 - v / 10); };
    var g = '';
    [0, 2, 4, 6, 8, 10].forEach(function (v) { g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="grid"/><text x="' + (L - 6) + '" y="' + (y(v) + 3) + '" class="ax" text-anchor="end">' + v + '</text>'; });
    for (var k = 0; k <= 4; k++) { var dd = addDays(from, Math.round(span * k / 4)); g += '<text x="' + x(dd) + '" y="' + (H - 6) + '" class="ax" text-anchor="' + (k === 0 ? 'start' : k === 4 ? 'end' : 'middle') + '">' + dm(dd) + '</text>'; }
    var r = span > 60 ? 1.8 : 2.8;
    series.forEach(function (s) {
      var pts = (s.points || []).slice().sort(function (a, b) { return a.x < b.x ? -1 : 1; });
      if (!pts.length) return;
      g += '<polyline fill="none" stroke="' + s.color + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="' + pts.map(function (p) { return x(p.x).toFixed(1) + ',' + y(p.y).toFixed(1); }).join(' ') + '"/>';
      pts.forEach(function (p) { g += '<circle cx="' + x(p.x).toFixed(1) + '" cy="' + y(p.y).toFixed(1) + '" r="' + r + '" fill="' + s.color + '"><title>' + esc(s.label) + ' ' + dm(p.x) + ': ' + p.y + '</title></circle>'; });
    });
    return '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Vývoj hodnocení">' + g + '</svg><div class="chart-legend">' +
      series.map(function (s) { return '<span><i style="background:' + s.color + '"></i>' + esc(s.label) + '</span>'; }).join('') + '</div></div>';
  }

  /* ---------- Filtry ---------- */
  var PERIODS = [[14, '2 týdny'], [28, '4 týdny'], [91, '3 měsíce'], [0, 'Celá sezóna']];
  function seasonStart() { var k = Object.keys(S.store.days).sort(); return k[0] || addDays(todayIso(), -28); }
  function periodFrom(days) { return days ? addDays(todayIso(), -(days - 1)) : seasonStart(); }
  function seg(group, items, isOn, extraClass) {
    return '<div class="seg' + (extraClass ? ' ' + extraClass : '') + '">' + items.map(function (it) {
      return '<button class="' + (isOn(it[0]) ? 'on' : '') + '" data-action="' + group.action + '" data-k="' + group.key + '" data-v="' + esc(String(it[0])) + '"' + (it[2] ? ' style="--c:' + it[2] + '"' : '') + '>' + esc(it[1]) + '</button>';
    }).join('') + '</div>';
  }
  function chartFilters(withWho) {
    var c = S.prefs.chart;
    var html = '<div class="filters">' +
      seg({ action: 'fChart', key: 'metric' }, P.METRICS.map(function (m) { return [m.key, m.label, MCOL[m.key]]; }), function (k) { return c.metrics.indexOf(k) >= 0; }, 'metrics') +
      seg({ action: 'fChart', key: 'days' }, PERIODS, function (d) { return +d === +c.days; });
    if (withWho) html += seg({ action: 'fChart', key: 'who' }, [['all', 'Obě']].concat(athletes().map(function (a) { return [a, a, avColor(a)]; })), function (w) { return w === c.who; }, 'people');
    return html + '</div>';
  }
  function collect(a, from, to) {
    var pts = {}, sums = {}, cnt = {}, any = false;
    P.METRICS.forEach(function (m) { pts[m.key] = []; sums[m.key] = 0; cnt[m.key] = 0; });
    for (var d = from; d <= to; d = addDays(d, 1)) {
      var ev = evalOf(getDay(d), a);
      if (ev && ev.filled) {
        any = true;
        P.METRICS.forEach(function (m) { var v = ev.values[m.key]; if (v != null) { pts[m.key].push({ x: d, y: v }); sums[m.key] += v; cnt[m.key]++; } });
      }
    }
    return { pts: pts, sums: sums, cnt: cnt, any: any };
  }
  function avgsRow(c, keys) {
    return '<div class="avgs">' + P.METRICS.filter(function (m) { return keys.indexOf(m.key) >= 0; }).map(function (m) {
      var avg = c.cnt[m.key] ? c.sums[m.key] / c.cnt[m.key] : null;
      return '<span class="avg m-' + m.key + '"><i></i>' + m.label + ' – průměr <b>' + (avg == null ? '–' : avg.toFixed(1).replace('.', ',')) + '</b></span>';
    }).join('') + '</div>';
  }
  /** Grafy podle filtru. Jedna vybraná hodnota + obě holky = jeden společný graf pro porovnání. */
  function chartsBlock(list) {
    var c = S.prefs.chart, t = todayIso(), from = periodFrom(c.days);
    var keys = P.METRICS.map(function (m) { return m.key; }).filter(function (k) { return c.metrics.indexOf(k) >= 0; });
    if (!keys.length) return '<p class="muted">Vyber aspoň jednu hodnotu.</p>';
    var who = list.length > 1 && c.who !== 'all' && list.indexOf(c.who) >= 0 ? [c.who] : list;
    if (who.length > 1 && keys.length === 1) {
      var m = P.METRICS.filter(function (x) { return x.key === keys[0]; })[0];
      var series = who.map(function (a) { return { label: a, color: avColor(a), points: collect(a, from, t).pts[m.key] }; });
      if (!series.some(function (s) { return s.points.length; })) return '<div class="card"><p class="muted">Pro toto období zatím nejsou hodnocení.</p></div>';
      return '<div class="card"><div class="card-head"><span class="tag">' + m.label + ' – porovnání</span></div>' + lineChart(series, from, t) +
        '<div class="avgs">' + who.map(function (a) { var cc = collect(a, from, t); var avg = cc.cnt[m.key] ? cc.sums[m.key] / cc.cnt[m.key] : null; return '<span class="avg"><i style="background:' + avColor(a) + '"></i>' + esc(a) + ' – průměr <b>' + (avg == null ? '–' : avg.toFixed(1).replace('.', ',')) + '</b></span>'; }).join('') + '</div></div>';
    }
    return '<div class="' + (who.length > 1 ? 'two' : '') + '">' + who.map(function (a) {
      var cc = collect(a, from, t);
      var head = list.length > 1 ? '<div class="card-head"><span class="av sm" style="--av:' + avColor(a) + '">' + esc(a.charAt(0)) + '</span><span class="who">' + esc(a) + '</span></div>' : '';
      if (!cc.any) return '<div class="card">' + head + '<p class="muted">Pro toto období zatím nejsou hodnocení.</p></div>';
      var series = keys.map(function (k) { var mm = P.METRICS.filter(function (x) { return x.key === k; })[0]; return { label: mm.label, color: MCOL[k], points: cc.pts[k] }; });
      return '<div class="card">' + head + lineChart(series, from, t) + avgsRow(cc, keys) + '</div>';
    }).join('') + '</div>' + (list.length > 1 && keys.length > 1 && who.length > 1 ? '<p class="hint">Tip: vyber jen jednu hodnotu a uvidíš obě v jednom grafu.</p>' : '');
  }

  /* ---------- Tabulka hodnocení s filtry (holky i trenér) ---------- */
  function evalF() {
    var f = S.prefs.evalF;
    if (!f.metrics || !f.metrics.length) f.metrics = P.METRICS.map(function (m) { return m.key; });
    return f;
  }
  function evalFilters(withWho) {
    var f = evalF();
    return '<div class="filters">' +
      seg({ action: 'fEval', key: 'metric' }, P.METRICS.map(function (m) { return [m.key, m.label, MCOL[m.key]]; }), function (k) { return f.metrics.indexOf(k) >= 0; }, 'metrics') +
      seg({ action: 'fEval', key: 'days' }, [[7, 'Týden']].concat(PERIODS.slice(1)), function (d) { return +d === +f.days; }) +
      seg({ action: 'fEval', key: 'show' }, [['all', 'Vše'], ['high', 'Vysoké hodnoty (od ' + CFG.HIGH_ALERT + ')'], ['text', 'S textem (pozitivní věc, časy, poznámka)'], ['missing', 'Nevyplněné']], function (v) { return v === f.show; }) +
      (withWho ? seg({ action: 'fEval', key: 'who' }, [['all', 'Obě']].concat(athletes().map(function (a) { return [a, a, avColor(a)]; })), function (w) { return w === f.who; }, 'people') : '') +
      '</div>';
  }
  function evalTable(list) {
    var f = evalF(), t = todayIso(), from = periodFrom(+f.days);
    var who = list.length > 1 && f.who !== 'all' && list.indexOf(f.who) >= 0 ? [f.who] : list;
    var mets = P.METRICS.filter(function (m) { return f.metrics.indexOf(m.key) >= 0; });
    var rows = [];
    for (var d = t; d >= from; d = addDays(d, -1)) {
      who.forEach(function (a) {
        var day = getDay(d), ev = evalOf(day, a);
        if (!ev || ev.hidden) return;
        if (f.show === 'missing') {
          if (!ev.filled && P.classifyTraining(training(day, a)) === 'training' && d < t) rows.push({ d: d, a: a, ev: ev, missing: true });
          return;
        }
        if (!ev.filled) return;
        if (f.show === 'high' && !mets.some(function (m) { return ev.values[m.key] >= CFG.HIGH_ALERT; })) return;
        if (f.show === 'text' && !ev.positive && !ev.note && !ev.times) return;
        rows.push({ d: d, a: a, ev: ev });
      });
    }
    if (!rows.length) return '<div class="card"><p class="muted">Nic neodpovídá filtru.</p></div>';
    var shown = rows.slice(0, S.evalLimit), multi = who.length > 1;
    var head = '<tr><th>Den</th>' + (multi ? '<th>Kdo</th>' : '') + mets.map(function (m) { return '<th class="mh" style="--c:' + MCOL[m.key] + '">' + m.label + '</th>'; }).join('') + '<th>Pozitivní věc · časy · poznámka</th></tr>';
    var body = shown.map(function (x) {
      var cells = x.missing ? '<td colspan="' + mets.length + '" class="miss-cell">nevyplněno – ' + esc(firstLines(training(getDay(x.d), x.a), 1)) + '</td>'
        : mets.map(function (m) { var v = x.ev.values[m.key]; return '<td class="num' + (v >= CFG.HIGH_ALERT ? ' high' : '') + '">' + (v == null ? '–' : v) + '</td>'; }).join('');
      var txt = x.missing ? '' : [x.ev.positive ? '✨ ' + esc(x.ev.positive) : '', x.ev.times ? '⏱ ' + esc(x.ev.times) : '', x.ev.note ? '💬 ' + esc(x.ev.note) : ''].filter(Boolean).join('<br>');
      return '<tr class="arow" style="--av:' + avColor(x.a) + '" data-action="openDay" data-date="' + x.d + '" data-name="' + esc(x.a) + '"><td class="dcell">' + WD_SHORT[wd(x.d)] + ' ' + dm(x.d) + '</td>' +
        (multi ? '<td class="who-cell"><span class="av sm" style="--av:' + avColor(x.a) + '">' + esc(x.a.charAt(0)) + '</span>' + esc(x.a) + '</td>' : '') + cells + '<td class="pos">' + txt + '</td></tr>';
    }).join('');
    var foot = '';
    if (f.show !== 'missing') {
      foot = '<tfoot>' + who.map(function (a) {
        var mine = rows.filter(function (x) { return x.a === a; });
        if (!mine.length) return '';
        return '<tr class="arow" style="--av:' + avColor(a) + '"><td class="dcell">Průměr</td>' + (multi ? '<td class="who-cell"><span class="av sm" style="--av:' + avColor(a) + '">' + esc(a.charAt(0)) + '</span>' + esc(a) + '</td>' : '') + mets.map(function (m) {
          var vals = mine.map(function (x) { return x.ev.values[m.key]; }).filter(function (v) { return v != null; });
          return '<td class="num">' + (vals.length ? (vals.reduce(function (p, q) { return p + q; }, 0) / vals.length).toFixed(1).replace('.', ',') : '–') + '</td>';
        }).join('') + '<td></td></tr>';
      }).join('') + '</tfoot>';
    }
    return '<div class="table-wrap"><table class="tbl evtbl"><thead>' + head + '</thead><tbody>' + body + '</tbody>' + foot + '</table></div>' +
      (rows.length > shown.length ? '<div class="center"><button class="btn ghost sm" data-action="moreEvals">Zobrazit další</button></div>' : '');
  }

  function positivesList(list) {
    var t = todayIso(), out = [];
    Object.keys(S.store.days).sort().reverse().forEach(function (d) {
      if (d > t || out.length >= 8) return;
      list.forEach(function (a) { var ev = evalOf(getDay(d), a); if (ev && ev.filled && ev.positive && out.length < 8) out.push({ d: d, a: a, text: ev.positive }); });
    });
    if (!out.length) return '';
    return '<div class="pos-list">' + out.map(function (x) {
      return '<button class="pos-item" data-action="openDay" data-date="' + x.d + '" data-name="' + esc(x.a) + '"><span class="pos-star">' + ICON.spark + '</span><span><b>' + esc(x.text) + '</b><small>' + (list.length > 1 ? esc(x.a) + ' · ' : '') + WD_SHORT[wd(x.d)] + ' ' + dm(x.d) + '</small></span></button>';
    }).join('') + '</div>';
  }
  function evalPill(ev) {
    if (!ev || ev.hidden || !ev.filled) return '';
    return '<span class="minivals">' + P.METRICS.map(function (m) { return '<i class="m-' + m.key + '" title="' + m.label + '">' + (ev.values[m.key] == null ? '–' : ev.values[m.key]) + '</i>'; }).join('') + '</span>';
  }

  /** Trend: průměr posledních 3 hodnocení je o ≥ 1,5 vyšší než průměr všech předchozích (aspoň 5). */
  function trendAlerts(list) {
    var t = todayIso(), out = [];
    list.forEach(function (a) {
      var evs = Object.keys(S.store.days).sort().filter(function (d) { var ev = evalOf(getDay(d), a); return d <= t && ev && ev.filled; });
      if (evs.length < 8) return;
      var recentD = evs.slice(-3), baseD = evs.slice(0, -3);
      if (recentD[recentD.length - 1] < addDays(t, -10)) return; // jen čerstvé
      P.METRICS.forEach(function (m) {
        var avg = function (ds) { var v = ds.map(function (d) { return evalOf(getDay(d), a).values[m.key]; }).filter(function (x) { return x != null; }); return v.length ? v.reduce(function (p, q) { return p + q; }, 0) / v.length : null; };
        var r = avg(recentD), b = avg(baseD);
        if (r != null && b != null && r - b >= 1.5) out.push({ a: a, m: m, recent: r, base: b, d: recentD[recentD.length - 1] });
      });
    });
    return out;
  }

  /* ---------- MŮJ PŘEHLED (svěřenkyně) ---------- */
  function myView(r) {
    var u = user(), a = u.athlete, t = todayIso();
    var html = '<div class="page-head"><span class="av lg" style="--av:' + avColor(a) + '">' + esc(a.charAt(0)) + '</span><div><h1 class="h1">Můj přehled</h1><p class="muted">' + greeting() + ', ' + esc(vocative(u.name || a)) + '!</p></div></div>';
    var mn = missingNotice(a, true);
    html += mn || '<div class="notice ok"><div class="notice-t">' + ICON.check + '<span>Všechna hodnocení máš vyplněná. Super! 🙌</span></div></div>';

    // nejbližší tréninky
    var next = [];
    for (var i = 0; i < 10 && next.length < 3; i++) {
      var d = addDays(t, i);
      if (P.classifyTraining(training(getDay(d), a)) === 'training') next.push(d);
    }
    if (next.length) {
      html += '<section class="sec"><h2>Nejbližší tréninky</h2>' + next.map(function (d) {
        return '<button class="wrow k-training' + (d === t ? ' today' : '') + '" data-action="openDay" data-date="' + d + '" data-name="' + esc(a) + '"><span class="wd"><b>' + WD_SHORT[wd(d)] + '</b><small>' + dm(d) + '</small></span><span class="wt">' + esc(firstLines(training(getDay(d), a), 3)) + '</span></button>';
      }).join('') + '</section>';
    }
    html += '<section class="sec"><h2>Jak se cítíš</h2>' + chartFilters(false) + chartsBlock([a]) + '</section>';
    var pos = positivesList([a]);
    if (pos) html += '<section class="sec"><h2>Co se ti povedlo</h2>' + pos + '</section>';
    html += '<section class="sec" id="hodnoceni"><h2>Moje hodnocení</h2>' + evalFilters(false) + evalTable([a]) + '</section>';
    return html;
  }

  /* ---------- PŘEHLED TRENÉRA ---------- */
  function coachView(r) {
    var t = todayIso(), list = athletes();
    var html = '<div class="page-head"><div><h1 class="h1">Přehled</h1><p class="muted">' + cap(WD_LONG[wd(t)]) + ' ' + dmy(t) + '</p></div></div>';

    // dnes – obě vedle sebe
    html += '<section class="sec"><h2>Dnes</h2><div class="ath-grid">' + list.map(function (a) {
      var day = getDay(t), text = training(day, a), kind = P.classifyTraining(text), ev = evalOf(day, a);
      return '<button class="ath-card k-' + kind + '" data-action="openDay" data-date="' + t + '" data-name="' + esc(a) + '"><span class="ath-name"><span class="av sm" style="--av:' + avColor(a) + '">' + esc(a.charAt(0)) + '</span>' + esc(a) + '</span><span class="clamp">' +
        (kind === 'empty' ? '<em>nezapsáno</em>' : kind === 'rest' ? '🌿 ' + esc(text.split('\n')[0]) : esc(firstLines(text, 4))) + '</span>' + evalPill(ev) + '</button>';
    }).join('') + '</div></section>';

    // týden obou
    var mon = mondayOf(r.date);
    html += '<section class="sec"><div class="sec-head"><h2>Týden <small>' + dm(mon) + ' – ' + dm(addDays(mon, 6)) + '</small></h2><span><button class="icon-btn sm" data-action="shiftOv" data-n="-7" aria-label="Předchozí týden">' + ICON.prev + '</button>' +
      (mondayOf(t) !== mon ? '<button class="btn ghost sm" data-action="ovToday">Teď</button>' : '') +
      '<button class="icon-btn sm" data-action="shiftOv" data-n="7" aria-label="Další týden">' + ICON.next + '</button></span></div>' +
      '<div class="board" style="--cols:' + list.length + '"><div class="bh"></div>' + list.map(function (a) { return '<div class="bh"><span class="av xs" style="--av:' + avColor(a) + '">' + esc(a.charAt(0)) + '</span>' + esc(a) + '</div>'; }).join('');
    for (var i = 0; i < 7; i++) {
      var d = addDays(mon, i), day = getDay(d);
      html += '<div class="bd' + (d === t ? ' today' : '') + '"><b>' + WD_SHORT[wd(d)] + '</b><small>' + dm(d) + '</small></div>';
      list.forEach(function (a) {
        var text = training(day, a), kind = P.classifyTraining(text), ev = evalOf(day, a);
        var st = ev && ev.filled ? '<i class="st-dot ok">' + ICON.check + '</i>' : (kind === 'training' && d < t ? '<i class="st-dot miss"></i>' : '');
        html += '<button class="bc k-' + kind + (d === t ? ' today' : '') + '" data-action="openDay" data-date="' + d + '" data-name="' + esc(a) + '"><span>' + (kind === 'empty' ? '–' : kind === 'rest' ? 'volno' : esc(firstLines(text, 2))) + '</span>' + st + '</button>';
      });
    }
    html += '</div><p class="legend-s"><i class="st-dot ok">' + ICON.check + '</i> hodnocení vyplněno <i class="st-dot miss"></i> chybí</p></section>';

    // chybějící hodnocení – jen upozornění
    var notices = list.map(function (a) { return missingNotice(a, false); }).join('');
    html += '<section class="sec"><h2>Chybějící hodnocení</h2>' + (notices || '<div class="notice ok"><div class="notice-t">' + ICON.check + '<span>Obě mají všechno vyplněné 👏</span></div>' + (S.prefs.ignoreOld ? '<button class="link sm" data-action="toggleOld">Zobrazit i starší</button>' : '') + '</div>') + '</section>';

    // vysoké hodnoty
    var highs = [];
    list.forEach(function (a) {
      for (var k = 0; k <= 14; k++) {
        var dd = addDays(t, -k), ev = evalOf(getDay(dd), a);
        if (ev && ev.filled) P.METRICS.forEach(function (m) { var v = ev.values[m.key]; if (v != null && v >= CFG.HIGH_ALERT) highs.push({ a: a, d: dd, m: m, v: v }); });
      }
    });
    var trends = trendAlerts(list);
    if (highs.length || trends.length) {
      html += '<section class="sec"><h2>Pozor na</h2>' + trends.map(function (tr) {
        return '<button class="hi-row trend" style="--av:' + avColor(tr.a) + '" data-action="openDay" data-date="' + tr.d + '" data-name="' + esc(tr.a) + '"><span class="av sm" style="--av:' + avColor(tr.a) + '">' + esc(tr.a.charAt(0)) + '</span><span><b>' + esc(tr.a) + '</b> – ' + tr.m.label.toLowerCase() + ' poslední dobou výš než obvykle</span><span class="m-' + tr.m.key + '">' + tr.recent.toFixed(1).replace('.', ',') + ' <small>(běžně ' + tr.base.toFixed(1).replace('.', ',') + ')</small></span></button>';
      }).join('') + highs.map(function (h) {
        return '<button class="hi-row" data-action="openDay" data-date="' + h.d + '" data-name="' + esc(h.a) + '"><b>' + esc(h.a) + '</b><span>' + WD_SHORT[wd(h.d)] + ' ' + dm(h.d) + '</span><span class="m-' + h.m.key + '">' + h.m.label + ' ' + h.v + '</span></button>';
      }).join('') + '</section>';
    }

    html += '<section class="sec"><h2>Grafy</h2>' + chartFilters(true) + chartsBlock(list) + '</section>';
    var pos = positivesList(list);
    if (pos) html += '<section class="sec"><h2>Co se jim povedlo</h2>' + pos + '</section>';
    html += '<section class="sec" id="hodnoceni"><h2>Hodnocení</h2>' + evalFilters(true) + evalTable(list) + '</section>';
    return html;
  }

  /* ---------- VÝBĚR ÚČTU ---------- */
  function loadAccounts() {
    api.accounts().then(function (res) {
      S.accounts = res.accounts; LS.set('td.accounts', res.accounts); S.error = '';
      if (!S.session) render();
    }, function (e) {
      S.error = e.network ? 'Nejde se připojit. Jsi online?' : e.message;
      if (!S.session) render();
    });
  }
  function loginView() {
    var acc = S.accounts;
    var html = '<div class="login"><div class="login-top">' + themeBtn() + '</div><div class="login-brand"><span class="mark big">' + markSvg() + '</span><h1>' + esc(CFG.APP_NAME) + '</h1><p>Kdo jsi?</p></div>';
    if (!acc) {
      html += S.error ? '<p class="err center">' + esc(S.error) + '</p><div class="center"><button class="btn" data-action="reloadAccounts">Zkusit znovu</button></div>' : '<div class="center"><div class="spinner"></div></div>';
    } else {
      var aths = acc.filter(function (x) { return x.role !== 'coach'; }), coaches = acc.filter(function (x) { return x.role === 'coach'; });
      html += '<div class="acc-grid">' + aths.map(function (x, i) {
        return '<button class="acc" data-action="pick" data-login="' + esc(x.login) + '"' + (S.loading ? ' disabled' : '') + '><span class="av lg" style="--av:' + AV_COLORS[i % AV_COLORS.length] + '">' + esc((x.name || x.login).charAt(0)) + '</span><b>' + esc(x.name || x.login) + '</b><small>svěřenkyně</small></button>';
      }).join('') + '</div>' +
        coaches.map(function (x) {
          return '<button class="acc coach" data-action="pick" data-login="' + esc(x.login) + '"' + (S.loading ? ' disabled' : '') + '><span class="acc-ico">' + ICON.coach + '</span><span><b>' + esc(x.name || 'Trenér') + '</b><small>přehled obou</small></span>' + ICON.next + '</button>';
        }).join('');
      if (S.error) html += '<p class="err center">' + esc(S.error) + '</p>';
    }
    if (api.isDemo()) html += '<p class="demo-note"><span class="demo-tag">DEMO</span> Ukázková data z listopadu, hodnocení se ukládá jen v tomto prohlížeči.</p>';
    return html + '</div>';
  }
  function doLogin(login) {
    S.loading = true; S.error = ''; render();
    api.login(login).then(function (res) {
      S.loading = false;
      S.session = { token: res.token, user: res.user, remember: true };
      saveSession();
      S.store = null;
      location.hash = '';
      render();
      refresh(true);
    }, function (e) {
      S.loading = false;
      S.error = e.network ? 'Nejde se připojit k serveru. Jsi online?' : e.message;
      render();
    });
  }

  /* ================= Překryvy ================= */
  function renderOverlay() {
    if (!S.overlay) { $overlay.innerHTML = ''; $overlay.className = ''; document.body.classList.remove('locked'); return; }
    document.body.classList.add('locked');
    $overlay.className = 'show ov-' + S.overlay;
    if (S.overlay === 'eval') $overlay.innerHTML = evalForm();
    else if (S.overlay === 'builder') $overlay.innerHTML = builderView();
    else if (S.overlay === 'run') { $overlay.innerHTML = runView(); updateRun(); }
  }
  function closeOverlay() {
    if (S.run) { S.run.stop(); S.run = null; }
    S.overlay = null; S.form = null;
    renderOverlay();
  }

  /* ---------- Formulář hodnocení ---------- */
  function openEval(date, athlete) {
    var day = getDay(date);
    if (!day) return;
    var ev = evalOf(day, athlete) || {};
    S.form = {
      date: date, athlete: athlete,
      values: ev.filled ? Object.assign({}, ev.values) : { unava: null, bolest: null, psychika: null, spanek: null },
      positive: ev.positive || '', note: ev.note || '', times: ev.times || '', saving: false, error: ''
    };
    S.overlay = 'eval';
    renderOverlay();
  }
  function formReady() { var v = S.form.values; return P.METRICS.every(function (m) { return v[m.key] != null; }); }
  function evalForm() {
    var f = S.form;
    var preview = P.formatEval(f.values, f.positive, f.note, f.times);
    return '<div class="sheet" role="dialog" aria-label="Hodnocení tréninku"><div class="sheet-head"><div><b>Hodnocení tréninku</b><small>' + esc(f.athlete) + ' · ' + WD_LONG[wd(f.date)] + ' ' + dm(f.date) + '</small></div><button class="icon-btn" data-action="close" aria-label="Zavřít">' + ICON.close + '</button></div>' +
      '<div class="sheet-body">' + (CFG.SCALE_HINT ? '<p class="hint">' + esc(CFG.SCALE_HINT) + '</p>' : '') +
      P.METRICS.map(function (m) {
        var cur = f.values[m.key], btns = '';
        for (var i = 1; i <= 10; i++) btns += '<button type="button" class="sc' + (cur === i ? ' on' : '') + '" data-action="setVal" data-k="' + m.key + '" data-v="' + i + '" aria-pressed="' + (cur === i) + '">' + i + '</button>';
        return '<fieldset class="mfield m-' + m.key + '"><legend>' + m.label + (cur != null ? ' <b>' + cur + '</b>' : '') + '</legend><div class="scale">' + btns + '</div></fieldset>';
      }).join('') +
      '<label class="field">Pozitivní věc z tréninku <small>(nepovinné)</small><input data-bind="positive" value="' + esc(f.positive) + '" placeholder="Co se dnes povedlo?" maxlength="300"></label>' +
      '<label class="field">Časy / výkony <small>(nepovinné)</small><input data-bind="times" value="' + esc(f.times) + '" placeholder="např. 300 m: 52,8 · 53,4 · 53,1" maxlength="300"></label>' +
      '<label class="field">Poznámka pro trenéra <small>(nepovinné)</small><textarea data-bind="note" rows="2" maxlength="600" placeholder="Bolí něco? Něco navíc?">' + esc(f.note) + '</textarea></label>' +
      '<div class="preview" id="ev-preview"><small>Do tabulky se zapíše (šablona + tvoje čísla):</small><pre>' + esc(preview) + '</pre></div>' +
      (f.error ? '<p class="err">' + esc(f.error) + '</p>' : '') +
      '</div><div class="sheet-foot"><button class="btn primary block" data-action="saveEval"' + (formReady() && !f.saving ? '' : ' disabled') + '>' + (f.saving ? 'Ukládám…' : 'Uložit do tabulky') + '</button></div></div>';
  }
  function saveEval() {
    var f = S.form;
    if (!f || !formReady() || f.saving) return;
    f.saving = true; f.error = ''; renderOverlay();
    var payload = { date: f.date, athlete: f.athlete, values: f.values, positive: f.positive, note: f.note, times: f.times };
    var attempt = navigator.onLine === false ? Promise.reject({ network: true }) : api.saveEval(S.session.token, payload);
    attempt.then(function (res) {
      var day = getDay(f.date);
      if (day) day.evals[f.athlete] = P.parseEval(res.text || P.formatEval(f.values, f.positive, f.note, f.times));
      closeOverlay(); render();
      celebrate();
      toast(pickByDate(SAVE_VIBES, String(Date.now())) + (res.cell && res.cell !== 'demo' ? ' · zapsáno do tabulky (' + res.cell.replace('!', ', buňka ') + ')' : ''), 3800);
      refresh(true);   // hned stáhne tabulku znovu, ať je vidět přesně to, co je na Disku
    }, function (e) {
      if (e.network) {
        var ob = outbox().filter(function (x) { return !(x.date === f.date && x.athlete === f.athlete); });
        ob.push(payload); setOutbox(ob);
        var day = getDay(f.date);
        if (day) day.evals[f.athlete] = Object.assign(P.parseEval(P.formatEval(f.values, f.positive, f.note, f.times)), { pending: true });
        closeOverlay(); render();
        toast('Jsi offline – uložila jsem to v telefonu a odešlu, až budeš online');
      } else {
        f.saving = false; f.error = e.message; renderOverlay();
      }
    });
  }

  /* ---------- Nastavení časomíry ---------- */
  function clonePlan(p) { return JSON.parse(JSON.stringify(p)); }
  function openBuilder(date, athlete, timerIndex) {
    var text = training(getDay(date), athlete);
    var timers = P.parseTimers(text);
    var tm = timerIndex != null ? timers[timerIndex] : null;
    var plan = tm ? clonePlan(tm.plan) : { blocks: [{ series: 3, steps: [{ name: 'Úsek 1', work: 0 }] }], rest: 60, restSet: 180 };
    plan.prep = plan.prep == null ? 10 : plan.prep;
    S.builder = { date: date, athlete: athlete, plan: plan, title: tm ? tm.title : 'Vlastní časomíra', detected: !!tm, chips: P.timerChips(text), customMin: 1, customSec: 0 };
    S.overlay = 'builder';
    renderOverlay();
  }
  function runTimer(date, athlete, i) {
    var tm = P.parseTimers(training(getDay(date), athlete))[i];
    if (!tm) return;
    S.builder = { date: date, athlete: athlete };
    startTimer(TD.buildPhases(clonePlan(tm.plan)), tm.title);
  }
  function runAll(date, athlete) {
    var timers = P.parseTimers(training(getDay(date), athlete));
    var phases = [];
    timers.forEach(function (tm, i) {
      var plan = clonePlan(tm.plan);
      if (i > 0) {
        plan.prep = 0;
        phases.push({ type: 'restSet', sec: 0, manual: true, label: 'Další část', name: tm.title });
      }
      phases = phases.concat(TD.buildPhases(plan));
    });
    S.builder = { date: date, athlete: athlete };
    startTimer(phases, 'Celý trénink');
  }
  function pauseSelect(key, val) {
    var mode = val > 0 ? 'time' : val === 0 ? 'manual' : 'none';
    return '<div class="pause-ctl"><select data-pmode="' + key + '"><option value="time"' + (mode === 'time' ? ' selected' : '') + '>čas</option><option value="manual"' + (mode === 'manual' ? ' selected' : '') + '>ručně</option><option value="none"' + (mode === 'none' ? ' selected' : '') + '>bez pauzy</option></select>' +
      '<input type="number" inputmode="numeric" min="1" max="3600" data-pval="' + key + '" value="' + (val > 0 ? val : '') + '"' + (mode === 'time' ? '' : ' disabled') + '><span>s</span></div>';
  }
  function planSummary(plan) {
    var phases = TD.buildPhases(plan);
    var tot = 0, manual = 0, steps = 0;
    phases.forEach(function (p) { if (p.manual) { if (p.type === 'work') manual++; } else tot += p.sec; if (p.type === 'work') steps++; });
    return steps + ' úseků · měřený čas ' + mmss(tot) + (manual ? ' + ' + manual + '× ručně' : '');
  }
  function builderView() {
    var b = S.builder, plan = b.plan;
    var html = '<div class="sheet" role="dialog" aria-label="Časomíra"><div class="sheet-head"><div><b>Časomíra</b><small>' + esc(b.athlete) + ' · ' + WD_LONG[wd(b.date)] + ' ' + dm(b.date) + '</small></div><button class="icon-btn" data-action="close" aria-label="Zavřít">' + ICON.close + '</button></div><div class="sheet-body">';
    if (b.chips.length) {
      html += '<h3>Rychlý odpočet z tréninku</h3><div class="chips">' + b.chips.map(function (c, i) {
        return '<button class="chip k-' + c.kind + '" data-action="quick" data-i="' + i + '"><small>' + c.label + '</small>' + esc(c.value) + '</button>';
      }).join('') + '</div>';
    }
    html += '<h3>' + esc(b.title) + (b.detected ? ' <small class="ok-t">podle tréninku</small>' : '') + '</h3>';
    plan.blocks.forEach(function (bl, bi) {
      html += '<div class="block"><div class="block-head"><label>Série <input type="number" inputmode="numeric" min="1" max="50" data-series="' + bi + '" value="' + bl.series + '"></label><span class="x">×</span><span class="muted">' + bl.steps.length + ' úsek' + (bl.steps.length === 1 ? '' : bl.steps.length < 5 ? 'y' : 'ů') + '</span>' +
        (bl.rest != null && bl.rest >= 0 ? '<span class="muted">pauza ' + (bl.rest > 0 ? bl.rest + ' s' : 'ručně') + '</span>' : '') +
        (plan.blocks.length > 1 ? '<button class="link" data-action="rmBlock" data-b="' + bi + '">odebrat</button>' : '') + '</div>' + (bl.name ? '<div class="block-name">' + esc(bl.name) + '</div>' : '') + '<ol class="steps">' +
        bl.steps.map(function (st, si) {
          return '<li><input class="sname" data-sname="' + bi + ':' + si + '" value="' + esc(st.name) + '" aria-label="Název úseku"><span class="sw"><input type="number" inputmode="numeric" min="0" max="3600" data-swork="' + bi + ':' + si + '" value="' + (st.work > 0 ? st.work : '') + '" placeholder="ručně" aria-label="Čas práce v sekundách"><span>s</span></span>' +
            (bl.steps.length > 1 ? '<button class="icon-btn xs" data-action="rmStep" data-b="' + bi + '" data-s="' + si + '" aria-label="Odebrat">' + ICON.close + '</button>' : '') + '</li>';
        }).join('') + '</ol><button class="link" data-action="addStep" data-b="' + bi + '">+ přidat úsek</button></div>';
    });
    html += '<button class="link" data-action="addBlock">+ přidat blok</button>' +
      '<div class="grid2"><label>Pauza mezi úseky' + pauseSelect('rest', plan.rest) + '</label>' +
      '<label>Pauza mezi sériemi' + pauseSelect('restSet', plan.restSet) + '</label>' +
      '<label>Příprava na začátku<div class="pause-ctl"><input type="number" inputmode="numeric" min="0" max="120" data-prep value="' + plan.prep + '"><span>s</span></div></label></div>' +
      '<p class="hint">Prázdný čas u úseku = <b>ručně</b>: běžíš a pak klepneš na „Hotovo“, pauza se rozjede sama. 3 s před koncem pípne.</p>' +
      '<p class="summary" id="plan-sum">' + planSummary(plan) + '</p>';
    html += '<h3>Vlastní odpočet</h3><div class="custom"><input type="number" inputmode="numeric" min="0" max="99" data-cmin value="' + b.customMin + '"><span>min</span><input type="number" inputmode="numeric" min="0" max="59" data-csec value="' + b.customSec + '"><span>s</span><button class="btn ghost sm" data-action="customStart">Start</button></div>';
    html += '</div><div class="sheet-foot"><button class="btn primary block" data-action="startPlan">' + ICON.play + ' Spustit intervaly</button></div></div>';
    return html;
  }
  function updatePlanSummary() { var el = document.getElementById('plan-sum'); if (el && S.builder) el.textContent = planSummary(S.builder.plan); }

  /* ---------- Běžící časomíra ---------- */
  function startTimer(phases, title) {
    if (S.run) S.run.stop();
    S.run = new TD.Timer(phases, {
      sound: function () { return S.prefs.sound; },
      voice: function () { return S.prefs.voice; },
      onPhase: function () { if (S.overlay === 'run') { $overlay.innerHTML = runView(); } },
      onTick: function () { updateRun(); },
      onDone: function () { if (S.overlay === 'run') { $overlay.innerHTML = runView(); celebrate(); } }
    });
    S.run.title = title || '';
    S.run.startedTotal = Date.now();
    S.overlay = 'run';
    renderOverlay();
    S.run.start();
  }
  function startQuick(chip) {
    var date = S.builder ? S.builder.date : route().date, athlete = S.builder ? S.builder.athlete : route().athlete;
    var phases;
    if (chip.kind === 'target') phases = [{ type: 'prep', sec: 5, label: 'Připrav se', name: '' }, { type: 'work', sec: 0, manual: true, label: 'Stopky', name: 'Cíl ' + chip.value, target: [chip.lo, chip.hi] }];
    else phases = [{ type: chip.kind === 'work' ? 'work' : chip.kind, sec: Math.round(chip.lo), manual: false, label: chip.label, name: chip.value }];
    S.builder = S.builder || { date: date, athlete: athlete };
    startTimer(phases, chip.label + ' ' + chip.value);
  }
  function phaseName(p) {
    if (!p) return '';
    if (p.type === 'work') return (p.name || 'Práce') + (p.seriesTotal ? ' · série ' + p.series + '/' + p.seriesTotal : '');
    return p.label + (p.manual ? '' : ' ' + mmss(p.sec));
  }
  function runView() {
    var r = S.run;
    var top = '<div class="run-top"><button class="icon-btn light" data-action="stopRun" id="stop-btn" aria-label="Ukončit">' + ICON.close + '</button><span class="run-title">' + esc(r.title || '') + '</span>' +
      '<button class="icon-btn light' + (S.prefs.sound ? ' on' : '') + '" data-action="toggleSound" aria-label="Zvuk">' + (S.prefs.sound ? ICON.sound : ICON.mute) + '</button>' +
      (TD.canSpeak() ? '<button class="icon-btn light' + (S.prefs.voice ? ' on' : '') + '" data-action="toggleVoice" aria-label="Hlasové pokyny">' + ICON.voice + '</button>' : '') + '</div>';
    var p = r.phase();
    if (!p) {
      var total = Math.round((Date.now() - r.startedTotal) / 1000);
      var day = S.builder && getDay(S.builder.date);
      var ev = day && evalOf(day, S.builder.athlete);
      var offerEval = S.builder && canEdit(S.builder.athlete) && S.builder.date <= todayIso() && ev && !ev.filled;
      return '<div class="run ph-done">' + top + '<div class="run-mid"><div class="big-emoji">💪</div><h2>Hotovo!</h2><p>Celkem ' + mmssUp(total) + '</p>' + '</div><div class="run-ctl col">' +
        (offerEval ? '<button class="btn white block" data-action="evalAfterRun">' + ICON.pen + ' Vyplnit hodnocení</button>' : '') +
        '<button class="btn outline-white block" data-action="close">Zavřít</button></div></div>';
    }
    var next = r.phases[r.i + 1];
    var counter = p.seriesTotal ? (p.blockTotal > 1 ? '<span>Část <b>' + p.block + '/' + p.blockTotal + '</b></span>' : '') + '<span>Série <b>' + p.series + '/' + p.seriesTotal + '</b></span>' + (p.stepTotal > 1 ? '<span>Úsek <b>' + p.step + '/' + p.stepTotal + '</b></span>' : '') : '';
    var phaseLabel = p.type === 'work' ? (p.manual ? (/ m$/.test(p.name || '') ? 'BĚŽ' : 'TEĎ') : 'PRÁCE') : p.type === 'prep' ? 'PŘIPRAV SE' : p.label === 'Další část' ? 'DALŠÍ ČÁST' : p.type === 'restSet' ? (p.label === 'Pauza před dalším blokem' ? 'PAUZA PŘED DALŠÍ ČÁSTÍ' : 'PAUZA MEZI SÉRIEMI') : 'PAUZA';
    return '<div class="run ph-' + p.type + (p.manual ? ' manual' : '') + '">' + top +
      '<div class="run-mid"><div class="ph-label">' + phaseLabel + '</div>' + (p.name && p.type !== 'prep' ? '<div class="ph-name">' + esc(p.name) + '</div>' : '') + (p.target ? '<div class="ph-target">Cíl ' + P.fmtRange(p.target[0], p.target[1]) + '</div>' : '') +
      '<div class="ring-wrap"><svg class="ring" viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" class="ring-bg"/><circle cx="100" cy="100" r="88" class="ring-fg" id="ring-fg" stroke-dasharray="552.9" stroke-dashoffset="0"/></svg>' +
      '<div class="time" id="run-time">0:00</div>' + (p.manual ? '<div class="time-sub">' + (p.type === 'work' ? 'až budeš hotová, klepni na Hotovo' : 'pokračuj, až budeš připravená') + '</div>' : '') + '</div>' +
      '<div class="counter">' + counter + '</div>' +
      (next ? '<div class="next">Další: ' + esc(phaseName(next)) + '</div>' : '<div class="next">Poslední úsek</div>') + '</div>' +
      '<div class="run-ctl">' +
      (p.manual ? '<button class="btn white xl block" data-action="runNext">' + (p.type === 'work' ? ICON.check + ' Hotovo' : ICON.play + ' Pokračovat') + '</button>' : '') +
      '<div class="ctl-row"><button class="icon-btn light lg" data-action="runPrev" aria-label="Zpět">' + ICON.back + '</button>' +
      '<button class="icon-btn light xl" data-action="runPause" id="pause-btn" aria-label="Pauza">' + (r.paused ? ICON.play : ICON.pause) + '</button>' +
      '<button class="icon-btn light lg" data-action="runNext" aria-label="Přeskočit">' + ICON.skip + '</button></div>' +
      (!p.manual ? '<button class="link light" data-action="runAdd">+15 s</button>' : '') + '</div></div>';
  }
  function updateRun() {
    var r = S.run;
    if (!r || S.overlay !== 'run') return;
    var p = r.phase();
    var el = document.getElementById('run-time');
    if (!p || !el) return;
    var ring = document.getElementById('ring-fg');
    if (p.manual) {
      var e = r.elapsed();
      el.textContent = (p.target && e < 600) ? e.toFixed(1).replace('.', ',') : mmssUp(e);
      if (ring) ring.setAttribute('stroke-dashoffset', '0');
    } else {
      var rem = r.remaining();
      el.textContent = mmss(rem);
      var frac = (p.sec + r.extra) > 0 ? rem / (p.sec + r.extra) : 0;
      if (ring) ring.setAttribute('stroke-dashoffset', (552.9 * (1 - frac)).toFixed(1));
      el.classList.toggle('last', rem <= 3.05);
    }
    var pb = document.getElementById('pause-btn');
    if (pb) pb.innerHTML = r.paused ? ICON.play : ICON.pause;
    var root = $overlay.querySelector('.run');
    if (root) root.classList.toggle('paused', !!r.paused);
  }

  /* ================= Události ================= */
  var stopArmed = 0;
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-action]');
    if (!el) return;
    var act = el.getAttribute('data-action');
    var r = route();
    switch (act) {
      case 'nav': go(el.dataset.view, el.dataset.view === 'mesic' ? r.date.slice(0, 7) : r.date.length === 7 ? (r.date === todayIso().slice(0, 7) ? todayIso() : r.date + '-01') : r.date); break;
      case 'athlete': go(r.view, r.date, el.dataset.name); break;
      case 'shift': go(r.view, addDays(r.date, +el.dataset.n)); break;
      case 'shiftMonth': {
        var y = +r.date.slice(0, 4), m = +r.date.slice(5, 7) + (+el.dataset.n);
        if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
        go('mesic', y + '-' + P.pad(m)); break;
      }
      case 'today': go(r.view, r.view === 'mesic' ? todayIso().slice(0, 7) : todayIso()); break;
      case 'openDay': go('den', el.dataset.date, el.dataset.name || (r.view === 'prehled' ? defaultAthlete() : r.athlete)); break;
      case 'refresh':
        if (api.isDemo()) toast('Ukázka používá kopii tabulky. Živá data se stahují po napojení na Apps Script (README, krok 1).', 4500);
        refresh(); break;
      case 'logout': logout(); break;
      case 'pick': doLogin(el.dataset.login); break;
      case 'reloadAccounts': S.error = ''; S.accounts = null; render(); loadAccounts(); break;
      case 'fChart': {
        var c = S.prefs.chart, v = el.dataset.v;
        if (el.dataset.k === 'metric') {
          var i = c.metrics.indexOf(v);
          if (i >= 0) { if (c.metrics.length > 1) c.metrics.splice(i, 1); } else c.metrics.push(v);
        } else if (el.dataset.k === 'days') c.days = +v; else c.who = v;
        savePrefs(); keepScroll(render); break;
      }
      case 'fEval': {
        var fe = evalF(), k2 = el.dataset.k, v2 = el.dataset.v;
        if (k2 === 'metric') {
          var j2 = fe.metrics.indexOf(v2);
          if (j2 >= 0) { if (fe.metrics.length > 1) fe.metrics.splice(j2, 1); } else fe.metrics.push(v2);
        } else fe[k2] = k2 === 'days' ? +v2 : v2;
        S.evalLimit = 30; savePrefs(); keepScroll(render); break;
      }
      case 'moreEvals': S.evalLimit += 30; keepScroll(render); break;
      case 'toggleMissing': S.missingOpen = !S.missingOpen; render(); break;
      case 'toggleOld': S.prefs.ignoreOld = !S.prefs.ignoreOld; savePrefs(); render(); break;
      case 'theme': {
        var order = ['auto', 'light', 'dark'];
        S.prefs.theme = order[(order.indexOf(S.prefs.theme || 'auto') + 1) % 3]; savePrefs();
        render(); toast('Vzhled: ' + THEME_NAME[S.prefs.theme]); break;
      }
      case 'shiftOv': go('prehled', addDays(r.date, +el.dataset.n)); break;
      case 'ovToday': go('prehled', todayIso()); break;
      case 'openEval': openEval(el.dataset.date, el.dataset.name); break;
      case 'close': closeOverlay(); break;
      case 'setVal': S.form.values[el.dataset.k] = +el.dataset.v; renderOverlay(); break;
      case 'saveEval': saveEval(); break;
      case 'builder': openBuilder(r.date, r.athlete); break;
      case 'runTimer': runTimer(r.date, r.athlete, +el.dataset.i); break;
      case 'runAll': runAll(r.date, r.athlete); break;
      case 'editTimer': openBuilder(r.date, r.athlete, +el.dataset.i); break;
      case 'quick': {
        var chips = S.builder && S.overlay === 'builder' ? S.builder.chips : P.timerChips(training(getDay(r.date), r.athlete));
        if (S.overlay !== 'builder') S.builder = { date: r.date, athlete: r.athlete };
        startQuick(chips[+el.dataset.i]); break;
      }
      case 'addStep': { var bl = S.builder.plan.blocks[+el.dataset.b]; bl.steps.push({ name: 'Úsek ' + (bl.steps.length + 1), work: bl.steps.length ? bl.steps[bl.steps.length - 1].work : 0 }); renderOverlay(); break; }
      case 'rmStep': S.builder.plan.blocks[+el.dataset.b].steps.splice(+el.dataset.s, 1); renderOverlay(); break;
      case 'addBlock': S.builder.plan.blocks.push({ series: 1, steps: [{ name: 'Úsek 1', work: 0 }] }); if (S.builder.plan.restSet < 0) S.builder.plan.restSet = 0; renderOverlay(); break;
      case 'rmBlock': S.builder.plan.blocks.splice(+el.dataset.b, 1); renderOverlay(); break;
      case 'startPlan': {
        var phases = TD.buildPhases(S.builder.plan);
        if (!phases.some(function (p) { return p.type === 'work'; })) { toast('Přidej aspoň jeden úsek'); break; }
        startTimer(phases, firstLines(training(getDay(S.builder.date), S.builder.athlete), 1).slice(0, 40));
        break;
      }
      case 'customStart': {
        var sec = (+S.builder.customMin || 0) * 60 + (+S.builder.customSec || 0);
        if (sec <= 0) { toast('Zadej čas'); break; }
        startTimer([{ type: 'rest', sec: sec, manual: false, label: 'Odpočet', name: '' }], 'Odpočet ' + mmss(sec));
        break;
      }
      case 'runPause': S.run && S.run.togglePause(); break;
      case 'runNext': if (S.run) { var cur = S.run.phase(); if (cur && cur.manual && cur.type === 'work') S.run.lastLap = (cur.target ? S.run.elapsed().toFixed(1).replace('.', ',') + ' s' : mmssUp(S.run.elapsed())); S.run.next(); } break;
      case 'runPrev': S.run && S.run.prev(); break;
      case 'runAdd': S.run && S.run.add(15); break;
      case 'stopRun':
        if (!S.run || !S.run.running || Date.now() - stopArmed < 3000) { stopArmed = 0; closeOverlay(); }
        else { stopArmed = Date.now(); toast('Klepni znovu pro ukončení časomíry'); }
        break;
      case 'toggleSound': S.prefs.sound = !S.prefs.sound; savePrefs(); if (S.prefs.sound) TD.sounds.tick(); $overlay.innerHTML = runView(); updateRun(); break;
      case 'toggleVoice': S.prefs.voice = !S.prefs.voice; savePrefs(); toast(S.prefs.voice ? 'Hlasové pokyny zapnuté' : 'Hlasové pokyny vypnuté'); $overlay.innerHTML = runView(); updateRun(); break;
      case 'evalAfterRun': { var bd = S.builder; closeOverlay(); openEval(bd.date, bd.athlete); break; }
    }
  });

  document.addEventListener('input', function (ev) {
    var el = ev.target;
    if (S.overlay === 'eval' && el.dataset.bind) {
      S.form[el.dataset.bind] = el.value;
      var pv = document.getElementById('ev-preview');
      if (pv) pv.querySelector('pre').textContent = P.formatEval(S.form.values, S.form.positive, S.form.note, S.form.times);
      return;
    }
    if (S.overlay !== 'builder' || !S.builder) return;
    var plan = S.builder.plan;
    if (el.dataset.series != null) plan.blocks[+el.dataset.series].series = Math.max(1, Math.min(50, parseInt(el.value, 10) || 1));
    else if (el.dataset.swork != null) { var a = el.dataset.swork.split(':'); plan.blocks[+a[0]].steps[+a[1]].work = Math.max(0, parseInt(el.value, 10) || 0); }
    else if (el.dataset.sname != null) { var b = el.dataset.sname.split(':'); plan.blocks[+b[0]].steps[+b[1]].name = el.value; }
    else if (el.dataset.pval != null) plan[el.dataset.pval] = Math.max(1, parseInt(el.value, 10) || 1);
    else if (el.hasAttribute('data-prep')) plan.prep = Math.max(0, parseInt(el.value, 10) || 0);
    else if (el.hasAttribute('data-cmin')) S.builder.customMin = el.value;
    else if (el.hasAttribute('data-csec')) S.builder.customSec = el.value;
    updatePlanSummary();
  });
  document.addEventListener('change', function (ev) {
    var el = ev.target;
    if (S.overlay !== 'builder' || el.dataset.pmode == null) return;
    var key = el.dataset.pmode, plan = S.builder.plan;
    var input = $overlay.querySelector('[data-pval="' + key + '"]');
    if (el.value === 'time') { plan[key] = parseInt(input.value, 10) || (key === 'rest' ? 60 : 180); input.disabled = false; input.value = plan[key]; input.focus(); }
    else { plan[key] = el.value === 'manual' ? 0 : -1; input.disabled = true; input.value = ''; }
    updatePlanSummary();
  });

  document.addEventListener('keydown', function (ev) {
    if (S.overlay === 'run' && S.run && ev.code === 'Space' && ev.target === document.body) { ev.preventDefault(); S.run.togglePause(); }
    if (ev.key === 'Escape' && S.overlay && S.overlay !== 'run') closeOverlay();
  });

  // přejetí prstem doleva/doprava = další/předchozí den (týden, měsíc)
  var touch = null;
  document.addEventListener('touchstart', function (e) {
    if (S.overlay || !e.target.closest('#view')) { touch = null; return; }
    touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!touch) return;
    var dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
    var ok = Math.abs(dx) > 70 && Math.abs(dy) < 50 && Date.now() - touch.t < 600;
    touch = null;
    if (!ok) return;
    var r = route(), dir = dx < 0 ? 1 : -1;
    if (r.view === 'den') go('den', addDays(r.date, dir));
    else if (r.view === 'tyden') go('tyden', addDays(r.date, 7 * dir));
    else if (r.view === 'mesic') { var y = +r.date.slice(0, 4), m = +r.date.slice(5, 7) + dir; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } go('mesic', y + '-' + P.pad(m)); }
  }, { passive: true });

  window.addEventListener('hashchange', function () { if (S.overlay && S.overlay !== 'run') { S.overlay = null; S.form = null; } render(); window.scrollTo(0, 0); });
  window.addEventListener('online', function () { refresh(true); });
  setInterval(function () {
    if (S.session && outbox().length && navigator.onLine !== false) flushOutbox().then(function (n) { if (n) refresh(true); });
  }, 30000);
  window.addEventListener('offline', function () { if (S.store) render(); });

  // stažení prstem dolů nahoře na stránce = obnovit data
  var pull = null;
  document.addEventListener('touchstart', function (e) {
    pull = (!S.overlay && window.scrollY <= 0 && S.session) ? { y: e.touches[0].clientY } : null;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!pull) return;
    var dy = e.touches[0].clientY - pull.y;
    var ind = document.getElementById('pull');
    if (dy > 20 && !ind) { ind = document.createElement('div'); ind.id = 'pull'; ind.innerHTML = ICON.refresh; document.body.appendChild(ind); }
    if (ind) { ind.style.transform = 'translate(-50%,' + Math.min(dy, 110) * 0.6 + 'px) rotate(' + dy * 2 + 'deg)'; ind.classList.toggle('ready', dy > 90); }
  }, { passive: true });
  document.addEventListener('touchend', function () {
    var ind = document.getElementById('pull');
    if (ind) { if (ind.classList.contains('ready')) { refresh(); toast('Stahuji tabulku…'); } ind.remove(); }
    pull = null;
  }, { passive: true });
  // Automatická aktualizace z tabulky: při otevření vždy, při návratu do aplikace
  // a během používání podle CFG.REFRESH_MINUTES (výchozí 120 min).
  function dataAge() { return S.store && S.store.fetchedAt ? Date.now() - new Date(S.store.fetchedAt).getTime() : Infinity; }
  function maybeRefresh(minutes) { if (S.session && !S.loading && dataAge() > minutes * 60000) refresh(true); }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    if (outbox().length) refresh(true); else maybeRefresh(CFG.RESUME_REFRESH_MINUTES || 15);
  });
  setInterval(function () { if (document.visibilityState === 'visible') maybeRefresh(CFG.REFRESH_MINUTES || 120); }, 60000);

  function keepScroll(fn) { var y = window.scrollY; fn(); window.scrollTo(0, y); }
  var toastTimer;
  function toast(msg, ms) {
    $toast.textContent = msg;
    $toast.className = 'show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $toast.className = ''; }, ms || 2800);
  }

  /* ================= Start ================= */
  if (S.session) loadCache();
  if (!S.session) loadAccounts();
  render();
  if (window.matchMedia) { try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); } catch (e) { } }
  if (S.session) refresh(true);

  // Tlačítko Zpět v Android aplikaci: nejdřív zavře otevřené okno
  window.tdBack = function () {
    if (S.overlay === 'run' && S.run && S.run.running) { toast('Časomíru ukončíš křížkem vlevo nahoře'); return true; }
    if (S.overlay) { closeOverlay(); return true; }
    return false;
  };

  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol) && !window.NativeApp) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { }); });
  }

  TD.app = { state: S, render: render, refresh: refresh };
})();
