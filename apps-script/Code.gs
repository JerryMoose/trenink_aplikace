/**
 * Tréninkový deník – backend (Google Apps Script)
 * ================================================
 * Čte tréninky z tabulky Treninkovy_denik_2026/27 a zapisuje hodnocení
 * svěřenkyň do řádku pod tréninkem (stejný formát jako dosud v tabulce).
 *
 * NASAZENÍ (podrobně v README.md):
 *  1. script.google.com → Nový projekt → vlož tento soubor → zkontroluj UZIVATELE níže.
 *  2. Spusť funkci `nastaveni` (vpravo nahoře ▶) a povol přístup k tabulce.
 *  3. Nasadit → Nové nasazení → Webová aplikace:
 *       Spustit jako: Já   ·   Kdo má přístup: Kdokoli
 *  4. Zkopíruj URL končící /exec do www/config.js (API_URL).
 *
 * Po každé změně tohoto souboru: Nasadit → Spravovat nasazení → ✏️ → Verze: Nová verze → Nasadit
 * (adresa /exec zůstane stejná).
 *
 * Přihlášení je bez hesla – v aplikaci se jen vybere účet. Kdo zná adresu aplikace,
 * může otevřít kterýkoli účet; data mimo tabulku tréninků ale nikdo nevidí.
 */

var NASTAVENI = {
  // ID tabulky (z adresy https://docs.google.com/spreadsheets/d/<ID>/edit)
  SPREADSHEET_ID: '1-0CdLBTdL_wxbIVuRUk27mfYwdhmLzXZhuzYgb-91yY',

  // Listy, ze kterých se berou tréninky (pořadí sezóny).
  LISTY: ['Září', 'Říjen', 'Listopad', 'Prosinec', 'Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen'],

  // Mají svěřenkyně vidět i hodnocení kamarádky? (trénink kamarádky vidí vždy)
  UKAZOVAT_HODNOCENI_KAMARADKY: false,

  // List, kam se navíc zapisuje každé hodnocení jako řádek s čísly (pro grafy). '' = vypnuto.
  LIST_LOG: 'Hodnocení z aplikace',

  // Jak daleko dopředu smí svěřenkyně vyplnit hodnocení (dny). 0 = jen dnes a zpětně.
  HODNOCENI_DOPREDU_DNU: 0,

  // Text, který se zapíše do buňky s hodnocením. Je to šablona „Na zkopírování“ z tabulky,
  // aplikace jen doplní čísla místo {unava}, {bolest}, {psychika}, {spanek}.
  // Pozitivní věc / poznámka (když je holka vyplní) se přidají na další řádek.
  SABLONA_HODNOCENI: 'unava po treninku {unava}, sval. bolest/ztuhlost {bolest}, psychika {psychika}, spanek {spanek}'
};

/**
 * Účty, které se ukážou na úvodní obrazovce aplikace.
 * login = interní jméno (malými písmeny), jmeno = co se zobrazí,
 * sportovkyne = jméno přesně jako v hlavičce sloupce „Trénink <jméno>“.
 * Role: 'athlete' (svěřenkyně) nebo 'coach' (trenér – přehled obou, smí upravit vše).
 * Nová svěřenkyně = nový sloupec „Trénink Jméno“ v tabulce + nový řádek tady.
 */
var UZIVATELE = [
  { login: 'linda', jmeno: 'Linda', role: 'athlete', sportovkyne: 'Linda' },
  { login: 'kiki', jmeno: 'Kiki', role: 'athlete', sportovkyne: 'Kiki' },
  { login: 'trener', jmeno: 'Trenér', role: 'coach', sportovkyne: '' }
];

var VERZE = '1.0';
var MESICE = ['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'];

/* ======================= Vstupní body ======================= */

function doGet() {
  return json_({ ok: true, app: 'treninkovy-denik', verze: VERZE, info: 'API běží. Aplikace komunikuje přes POST.' });
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    switch (body.action) {
      case 'accounts': return json_({ ok: true, accounts: UZIVATELE.map(publicUser_) });
      case 'login': return json_(login_(body));
      case 'data': return json_(data_(body));
      case 'saveEval': return json_(saveEval_(body));
      default: return json_({ ok: false, error: 'Neznámá akce' });
    }
  } catch (err) {
    var auth = err && err.auth;
    return json_({ ok: false, error: String(err && err.message || err), code: auth ? 'auth' : undefined });
  }
}

/** Spusť jednou ručně z editoru – ověří přístup k tabulce a připraví tajný klíč. */
function nastaveni() {
  secret_();
  var ss = SpreadsheetApp.openById(NASTAVENI.SPREADSHEET_ID);
  var nalezene = NASTAVENI.LISTY.filter(function (n) { return ss.getSheetByName(n); });
  if (NASTAVENI.LIST_LOG) logSheet_(ss);
  Logger.log('Tabulka: %s', ss.getName());
  Logger.log('Nalezené listy: %s', nalezene.join(', '));
  Logger.log('Sportovkyně v listopadu: %s', athleteCols_(ss.getSheetByName('Listopad') || ss.getSheets()[0]).map(function (c) { return c.name; }).join(', '));
  Logger.log('Hotovo. Teď Nasadit → Nové nasazení → Webová aplikace.');
}

/** Odhlásí všechna zařízení (vygeneruje nový klíč) – při příštím otevření vyberou účet znovu. */
function odhlasitVsechny() {
  PropertiesService.getScriptProperties().setProperty('TOKEN_SECRET', Utilities.getUuid() + Utilities.getUuid());
  Logger.log('Všechna zařízení si při příštím otevření vyberou účet znovu.');
}

/* ======================= Přihlášení ======================= */

function login_(body) {
  var u = findUser_(String(body.login || '').trim().toLowerCase());
  if (!u) throw new Error('Účet nenalezen');
  return { ok: true, token: makeToken_(u), user: publicUser_(u) };
}

function findUser_(login) {
  for (var i = 0; i < UZIVATELE.length; i++) if (UZIVATELE[i].login.toLowerCase() === login) return UZIVATELE[i];
  return null;
}
function publicUser_(u) {
  return { login: u.login, name: u.jmeno || u.login, role: u.role === 'coach' ? 'coach' : 'athlete', athlete: u.role === 'coach' ? null : u.sportovkyne };
}
function secret_() {
  var p = PropertiesService.getScriptProperties();
  var s = p.getProperty('TOKEN_SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('TOKEN_SECRET', s); }
  return s;
}
function sign_(text) {
  var raw = Utilities.computeHmacSha256Signature(text, secret_());
  return Utilities.base64EncodeWebSafe(raw).replace(/=+$/, '');
}
// token = login.vydano.podpis (podepsaný tajným klíčem skriptu)
function makeToken_(u) {
  var issued = String(Date.now());
  return u.login + '.' + issued + '.' + sign_(u.login + '.' + issued);
}
function auth_(token) {
  var parts = String(token || '').split('.');
  var u = parts.length === 3 && findUser_(parts[0]);
  if (!u || sign_(parts[0] + '.' + parts[1]) !== parts[2]) {
    var e = new Error('Přihlášení vypršelo, přihlas se znovu'); e.auth = true; throw e;
  }
  return u;
}

/* ======================= Čtení ======================= */

function data_(body) {
  var u = auth_(body.token);
  var ss = SpreadsheetApp.openById(NASTAVENI.SPREADSHEET_ID);
  var tz = ss.getSpreadsheetTimeZone();
  var isCoach = u.role === 'coach';
  var sheets = [];
  NASTAVENI.LISTY.forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 1) return;
    var range = sh.getRange(1, 1, sh.getLastRow(), Math.max(1, sh.getLastColumn()));
    var rows = range.getDisplayValues();
    var raw = range.getValues();
    // sloupec A: skutečná data převedu na „d. M. yyyy“
    for (var r = 1; r < rows.length; r++) {
      if (raw[r][0] instanceof Date) rows[r][0] = Utilities.formatDate(raw[r][0], tz, 'd. M. yyyy');
    }
    // svěřenkyně nevidí hodnocení ostatních
    if (!isCoach && !NASTAVENI.UKAZOVAT_HODNOCENI_KAMARADKY) {
      var cols = athleteColsFromHeader_(rows[0]);
      for (var i = 1; i < rows.length - 1; i++) {
        if (!dateFromCell_(rows[i][0]) || dateFromCell_(rows[i + 1][0])) continue;
        cols.forEach(function (c) { if (c.name !== u.sportovkyne) rows[i + 1][c.col] = null; });
      }
    }
    // ořízni prázdné konce řádků (menší přenos)
    rows = rows.map(function (row) {
      var end = row.length;
      while (end > 0 && (row[end - 1] === '' )) end--;
      return row.slice(0, end);
    });
    sheets.push({ name: name, rows: rows });
  });
  return { ok: true, user: publicUser_(u), sheets: sheets, evalTemplate: NASTAVENI.SABLONA_HODNOCENI, fetchedAt: new Date().toISOString() };
}

/* ======================= Zápis hodnocení ======================= */

function saveEval_(body) {
  var u = auth_(body.token);
  var athlete = u.role === 'coach' ? String(body.athlete || '') : u.sportovkyne;
  if (!athlete) throw new Error('Chybí jméno sportovkyně');
  if (u.role !== 'coach' && body.athlete && body.athlete !== u.sportovkyne) throw new Error('Můžeš vyplnit jen své hodnocení');

  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(body.date || ''));
  if (!m) throw new Error('Neplatné datum');
  var iso = m[0];

  var v = body.values || {};
  ['unava', 'bolest', 'psychika', 'spanek'].forEach(function (k) {
    var n = Number(v[k]);
    if (!(n >= 1 && n <= 10) || Math.round(n) !== n) throw new Error('Hodnoty musí být 1–10');
  });

  var ss = SpreadsheetApp.openById(NASTAVENI.SPREADSHEET_ID);
  var tz = ss.getSpreadsheetTimeZone();
  if (u.role !== 'coach') {
    var limit = Utilities.formatDate(new Date(Date.now() + NASTAVENI.HODNOCENI_DOPREDU_DNU * 864e5), tz, 'yyyy-MM-dd');
    if (iso > limit) throw new Error('Hodnocení se vyplňuje až po tréninku');
  }

  var sheet = ss.getSheetByName(MESICE[+m[2] - 1]);
  if (!sheet) throw new Error('V tabulce chybí list ' + MESICE[+m[2] - 1]);
  var col = null;
  athleteCols_(sheet).forEach(function (c) { if (c.name === athlete) col = c.col + 1; });
  if (!col) throw new Error('V listu ' + sheet.getName() + ' není sloupec „Trénink ' + athlete + '“');

  var text = formatEval_(v, body.positive, body.note, body.times);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  var cellA1;
  try {
    var last = sheet.getLastRow();
    var disp = sheet.getRange(1, 1, last, 1).getDisplayValues();
    var raw = sheet.getRange(1, 1, last, 1).getValues();
    var dateRow = -1;
    for (var r = 1; r < last; r++) {
      var d = raw[r][0] instanceof Date ? Utilities.formatDate(raw[r][0], tz, 'yyyy-MM-dd') : dateFromCell_(disp[r][0]);
      if (d === iso) { dateRow = r + 1; break; }
    }
    if (dateRow < 0) throw new Error('Den ' + iso + ' jsem v listu ' + sheet.getName() + ' nenašla');
    var evalRow = dateRow + 1;
    var nextIsDate = evalRow <= last && (raw[evalRow - 1][0] instanceof Date || dateFromCell_(disp[evalRow - 1][0]));
    if (evalRow > last || nextIsDate) sheet.insertRowAfter(dateRow); // chybí řádek na hodnocení
    var cell = sheet.getRange(evalRow, col);
    cell.setValue(text);
    cellA1 = sheet.getName() + '!' + cell.getA1Notation();

    if (NASTAVENI.LIST_LOG) {
      logSheet_(ss).appendRow([new Date(), iso, athlete, +v.unava, +v.bolest, +v.psychika, +v.spanek, body.positive || '', body.note || '', u.login, body.times || '']);
    }
  } finally {
    lock.releaseLock();
  }
  return { ok: true, text: text, athlete: athlete, cell: cellA1 };
}

function formatEval_(v, positive, note, times) {
  var t = NASTAVENI.SABLONA_HODNOCENI.replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : '-'; });
  if (positive && String(positive).trim()) t += '\nPozitivní věc: ' + String(positive).trim().slice(0, 300);
  if (times && String(times).trim()) t += '\nČasy: ' + String(times).trim().slice(0, 300);
  if (note && String(note).trim()) t += '\nPoznámka: ' + String(note).trim().slice(0, 600);
  return t;
}

/* ======================= Pomocné ======================= */

function logSheet_(ss) {
  var sh = ss.getSheetByName(NASTAVENI.LIST_LOG);
  if (!sh) {
    sh = ss.insertSheet(NASTAVENI.LIST_LOG);
    sh.appendRow(['Zapsáno', 'Den tréninku', 'Sportovkyně', 'Únava', 'Sval. bolest', 'Psychika', 'Spánek', 'Pozitivní věc', 'Poznámka', 'Zapsal(a)', 'Časy / výkony']);
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('d. M. yyyy H:mm');
  }
  return sh;
}

function athleteCols_(sheet) {
  var header = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getDisplayValues()[0];
  return athleteColsFromHeader_(header);
}
function athleteColsFromHeader_(header) {
  var out = [];
  (header || []).forEach(function (h, i) {
    var m = /^\s*tr[eé]nink\s+(.+?)\s*$/i.exec(h || '');
    if (m) out.push({ name: m[1], col: i });
  });
  return out;
}
function dateFromCell_(s) {
  var m = /^\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s*$/.exec(String(s || ''));
  if (!m) return null;
  return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
