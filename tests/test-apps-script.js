// Test backendu s napodobeným Google Sheets. Spuštění: node tests/test-apps-script.js
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
global.window = {}; require('../www/js/demo-data.js');
const P = require('../www/js/parser.js');
const sheetsData = {};
window.TD.DEMO_SHEETS.forEach(s => { const w = Math.max(...s.rows.map(r => r.length)); sheetsData[s.name] = s.rows.map(r => { const x = r.slice(); while (x.length < w) x.push(''); return x; }); });
const props = {}, cache = {};
function mkSheet(name) {
  const rows = sheetsData[name];
  const S = {
    getName: () => name, getLastRow: () => rows.length, getLastColumn: () => Math.max(...rows.map(r => r.length)),
    getRange(a, b, c, d) {
      if (typeof a === 'string') return { setNumberFormat() { } };
      const r0 = a - 1, c0 = b - 1, nr = c || 1, nc = d || 1;
      return {
        getDisplayValues: () => rows.slice(r0, r0 + nr).map(r => { const x = r.slice(c0, c0 + nc); while (x.length < nc) x.push(''); return x; }),
        getValues() { return this.getDisplayValues(); },
        setValue(v) { while (rows[r0].length <= c0) rows[r0].push(''); rows[r0][c0] = v; },
        getA1Notation: () => String.fromCharCode(65 + c0) + (r0 + 1)
      };
    },
    insertRowAfter(r) { rows.splice(r, 0, new Array(rows[0].length).fill('')); },
    appendRow(r) { rows.push(r); }, setFrozenRows() { }
  };
  return S;
}
const ctx = {
  SpreadsheetApp: { openById: () => ({ getName: () => 'test', getSpreadsheetTimeZone: () => 'Europe/Prague', getSheetByName: n => sheetsData[n] ? mkSheet(n) : null, insertSheet: n => { sheetsData[n] = []; return mkSheet(n); }, getSheets: () => [] }) },
  Utilities: {
    computeHmacSha256Signature: (t, k) => crypto.createHmac('sha256', k).update(t).digest(),
    base64EncodeWebSafe: b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
    getUuid: () => crypto.randomUUID(), sleep() { },
    formatDate: (d, tz, f) => d.toISOString().slice(0, 10)
  },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k], setProperty: (k, v) => props[k] = v }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k], put: (k, v) => cache[k] = v, remove: k => delete cache[k] }) },
  LockService: { getScriptLock: () => ({ waitLock() { }, releaseLock() { } }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
  Logger: { log() { } }, Date, JSON, Math, String, Number, Error
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../apps-script/Code.gs', 'utf8'), ctx);
const call = b => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(b) } }).t);
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };

const A = call({ action: 'accounts' });
ok(A.ok && A.accounts.length === 3 && !JSON.stringify(A).includes('heslo'), 'seznam účtů');
ok(call({ action: 'login', login: 'nikdo' }).ok === false, 'neexistující účet');
const L = call({ action: 'login', login: 'Linda' });
ok(L.ok && L.user.athlete === 'Linda', 'login linda');
const C = call({ action: 'login', login: 'trener' });
ok(C.ok && C.user.role === 'coach', 'login trenér');
ok(call({ action: 'data', token: L.token.replace(/.$/, 'x') }).code === 'auth', 'podvržený token');

let d = call({ action: 'data', token: L.token });
let parsed = P.parseSheets(d.sheets);
ok(parsed.days['2026-11-02'].evals.Kiki.hidden === true, 'Linda nevidí hodnocení Kiki');
ok(parsed.days['2026-11-02'].evals.Linda.filled, 'Linda vidí své');
ok(parsed.days['2026-11-02'].trainings.Kiki.includes('padákem'), 'Linda vidí trénink Kiki');
d = call({ action: 'data', token: C.token });
ok(!P.parseSheets(d.sheets).days['2026-11-02'].evals.Kiki.hidden, 'trenér vidí vše');

let s = call({ action: 'saveEval', token: L.token, date: '2026-11-27', values: { unava: 3, bolest: 2, psychika: 4, spanek: 3 }, positive: 'Bench šel' });
const exp = P.findEvalCell(window.TD.DEMO_SHEETS[0].rows, '2026-11-27', 'Linda');
ok(s.ok && s.cell === 'Listopad!C' + (exp.row + 1), 'zápis buňka ' + s.cell);
ok(sheetsData.Listopad[exp.row][2] === 'unava po treninku 3, sval. bolest/ztuhlost 2, psychika 4, spanek 3\nPozitivní věc: Bench šel', 'text v buňce podle šablony: ' + JSON.stringify(sheetsData.Listopad[exp.row][2]));
ok(sheetsData['Hodnocení z aplikace'].length === 2, 'log');
let st = call({ action: 'saveEval', token: L.token, date: '2026-11-27', values: { unava: 3, bolest: 2, psychika: 4, spanek: 3 }, times: '300 m: 52,8' });
ok(st.ok && st.text.includes('\nČasy: 300 m: 52,8'), 'časy v buňce');
s = call({ action: 'saveEval', token: L.token, athlete: 'Kiki', date: '2026-11-27', values: { unava: 3, bolest: 2, psychika: 4, spanek: 3 } });
ok(!s.ok, 'Linda nesmí za Kiki');
s = call({ action: 'saveEval', token: L.token, date: '2026-11-27', values: { unava: 11, bolest: 2, psychika: 4, spanek: 3 } });
ok(!s.ok, 'hodnota 11');
s = call({ action: 'saveEval', token: L.token, date: '2099-01-01', values: { unava: 1, bolest: 2, psychika: 4, spanek: 3 } });
ok(!s.ok, 'budoucnost');
// den bez řádku hodnocení (poslední řádek prosince v demu je hodnocení; vytvořím situaci)
sheetsData.Prosinec.splice(2, 1); // smaže řádek hodnocení pod 1. 12.
const before = sheetsData.Prosinec.length;
s = call({ action: 'saveEval', token: C.token, athlete: 'Kiki', date: '2026-11-30', values: { unava: 2, bolest: 2, psychika: 2, spanek: 2 } });
const exp2 = P.findEvalCell(window.TD.DEMO_SHEETS[0].rows, '2026-11-30', 'Kiki');
ok(s.ok && s.cell === 'Listopad!D' + (exp2.row + 1), 'trenér za Kiki ' + s.cell);
// den, pod kterým chybí řádek hodnocení → vloží se nový řádek
s = call({ action: 'saveEval', token: C.token, athlete: 'Linda', date: '2026-12-01', values: { unava: 2, bolest: 2, psychika: 2, spanek: 2 } });
ok(s.ok && sheetsData.Prosinec.length === before + 1 && sheetsData.Prosinec[2][2].startsWith('unava po treninku 2') && sheetsData.Prosinec[3][0] === '2. 12. 2026', 'vložení řádku');
console.log(fail ? fail + ' testů selhalo' : 'Backend testy OK');
process.exit(fail ? 1 : 0);
