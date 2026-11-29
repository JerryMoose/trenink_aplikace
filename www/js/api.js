/*
 * Tréninkový deník – komunikace s Google Apps Scriptem (Google tabulka).
 * Všechny akce jdou přes POST s text/plain tělem (Apps Script tak nepotřebuje CORS preflight).
 */
(function (root) {
  'use strict';
  var P = root.TD.parser;
  var CFG = root.TD.CONFIG || {};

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

  function noApi() {
    var e = new Error('V config.js chybí API_URL (adresa Apps Scriptu).');
    return Promise.reject(e);
  }

  var api = {
    isDemo: function () { return false; },
    /** Seznam účtů pro výběr na úvodní obrazovce. */
    accounts: function () { return CFG.API_URL ? call('accounts', {}) : noApi(); },
    login: function (login) { return CFG.API_URL ? call('login', { login: login }) : noApi(); },
    data: function (token) { return CFG.API_URL ? call('data', { token: token }) : noApi(); },
    saveEval: function (token, payload) { return CFG.API_URL ? call('saveEval', Object.assign({ token: token }, payload)) : noApi(); }
  };

  root.TD.api = api;
})(window);
