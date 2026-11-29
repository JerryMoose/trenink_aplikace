/*
 * Tréninkový deník – komunikace s Google Apps Scriptem (nebo demo režim).
 * Všechny akce jdou přes POST s text/plain tělem (Apps Script tak nepotřebuje CORS preflight).
 */
(function (root) {
  'use strict';
  var P = root.TD.parser;
  var CFG = root.TD.CONFIG || {};

  function isDemo() { return !CFG.API_URL; }

  /* V Android aplikaci jde požadavek přes telefon (most NativeHttp) – žádné potíže s CORS. */
  var nhSeq = 0, nhPending = {};
  root.__nhCb = function (id, status, text) {
    var p = nhPending[id];
    if (!p) return;
    delete nhPending[id];
    if (!status) return p.reject(netErr('Nejde se připojit – jsi online?'));
    if (status >= 400) return p.reject(netErr('Server odpověděl chybou ' + status));
    try { p.resolve(JSON.parse(text)); } catch (e) { p.reject(new Error('Server vrátil nečitelnou odpověď. Je Apps Script nasazený pro „Kdokoli“?')); }
  };
  function nativeCall(body) {
    return new Promise(function (resolve, reject) {
      var id = ++nhSeq;
      nhPending[id] = { resolve: resolve, reject: reject };
      setTimeout(function () { if (nhPending[id]) { delete nhPending[id]; reject(netErr('Server neodpověděl včas')); } }, 45000);
      root.NativeHttp.request(id, 'POST', CFG.API_URL, JSON.stringify(body));
    });
  }

  function call(action, payload) {
    var body = Object.assign({ action: action }, payload || {});
    var req = (root.NativeHttp && root.NativeHttp.request) ? nativeCall(body) : fetch(CFG.API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    }).then(function (r) {
      if (!r.ok) throw netErr('Server odpověděl chybou ' + r.status);
      return r.json();
    }, function () {
      throw netErr('Nejde se připojit – jsi online?');
    });
    return req.then(function (res) {
      if (!res || res.ok === false) {
        var e = new Error((res && res.error) || 'Neznámá chyba');
        e.code = res && res.code;
        throw e;
      }
      return res;
    });
  }
  function netErr(msg) { var e = new Error(msg); e.network = true; return e; }

  /* ---------- Demo režim ---------- */
  var DEMO_USERS = {
    linda: { login: 'linda', name: 'Linda', role: 'athlete', athlete: 'Linda' },
    kiki: { login: 'kiki', name: 'Kiki', role: 'athlete', athlete: 'Kiki' },
    trener: { login: 'trener', name: 'Trenér', role: 'coach', athlete: null }
  };
  var DEMO_ORDER = ['linda', 'kiki', 'trener'];
  function demoStore() { try { return JSON.parse(localStorage.getItem('td.demo.evals') || '{}'); } catch (e) { return {}; } }
  function demoUserFromToken(token) { return DEMO_USERS[(token || '').replace('demo.', '')]; }
  function delay(v) { return new Promise(function (res) { setTimeout(function () { res(v); }, 250); }); }

  function demoData(user) {
    var overrides = demoStore();
    var sheets = JSON.parse(JSON.stringify(root.TD.DEMO_SHEETS));
    Object.keys(overrides).forEach(function (k) {
      var parts = k.split('|');
      sheets.forEach(function (sh) {
        var cell = P.findEvalCell(sh.rows, parts[0], parts[1]);
        if (!cell) return;
        if (cell.insert) sh.rows.splice(cell.row, 0, []);
        var row = sh.rows[cell.row];
        while (row.length <= cell.col) row.push('');
        row[cell.col] = overrides[k];
      });
    });
    maskFriends(sheets, user, !!CFG.DEMO_SHOW_FRIEND_EVALUATIONS);
    return { user: user, sheets: sheets, demo: true, fetchedAt: new Date().toISOString() };
  }

  /** Stejné skrývání jako na serveru: svěřenkyně nevidí hodnocení ostatních. */
  function maskFriends(sheets, user, showFriends) {
    if (user.role === 'coach' || showFriends) return;
    sheets.forEach(function (sh) {
      var cols = P.athleteColumns(sh.rows[0]);
      for (var i = 1; i < sh.rows.length; i++) {
        if (!P.parseDateCell((sh.rows[i] || [])[0])) continue;
        var next = sh.rows[i + 1];
        if (!next || P.parseDateCell(next[0])) continue;
        cols.forEach(function (c) { if (c.name !== user.athlete) next[c.col] = null; });
      }
    });
  }

  var api = {
    isDemo: isDemo,
    /** Seznam účtů pro výběr na úvodní obrazovce (bez hesel). */
    accounts: function () {
      if (isDemo()) return delay({ ok: true, accounts: DEMO_ORDER.map(function (k) { return DEMO_USERS[k]; }) });
      return call('accounts', {});
    },
    login: function (login) {
      if (isDemo()) {
        var u = DEMO_USERS[(login || '').trim().toLowerCase()];
        if (!u) return Promise.reject(new Error('Účet nenalezen'));
        return delay({ ok: true, token: 'demo.' + u.login, user: u });
      }
      return call('login', { login: login });
    },
    data: function (token) {
      if (isDemo()) {
        var u = demoUserFromToken(token);
        if (!u) { var e = new Error('Přihlášení vypršelo'); e.code = 'auth'; return Promise.reject(e); }
        return delay(Object.assign({ ok: true }, demoData(u)));
      }
      return call('data', { token: token });
    },
    saveEval: function (token, payload) {
      if (isDemo()) {
        var u = demoUserFromToken(token);
        var athlete = u.role === 'coach' ? payload.athlete : u.athlete;
        var text = P.formatEval(payload.values, payload.positive, payload.note, payload.times);
        var st = demoStore();
        st[payload.date + '|' + athlete] = text;
        try { localStorage.setItem('td.demo.evals', JSON.stringify(st)); } catch (e) { }
        var cellInfo = 'demo';
        root.TD.DEMO_SHEETS.forEach(function (sh) {
          var c = P.findEvalCell(sh.rows, payload.date, athlete);
          if (c) cellInfo = sh.name + '!' + String.fromCharCode(65 + c.col) + (c.row + 1);
        });
        return delay({ ok: true, text: text, athlete: athlete, cell: cellInfo });
      }
      return call('saveEval', Object.assign({ token: token }, payload));
    }
  };

  root.TD.api = api;
})(window);
