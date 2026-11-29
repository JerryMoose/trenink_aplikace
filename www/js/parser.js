/*
 * Tréninkový deník – čtení tabulky
 * ---------------------------------
 * Převádí řádky měsíčních listů (Září, Říjen, …) na dny s tréninky a hodnoceními
 * a z textu tréninku vytahuje časy pro časomíru.
 *
 * Struktura listu (jak ji používáš teď):
 *   řádek 1:  Datum | Den v týdnu | Trénink Linda | Trénink Kiki | (poznámky…)
 *   řádek N:  2. 11. 2026 | pondělí | text tréninku | text tréninku
 *   řádek N+1: (prázdné) | (poznámka) | hodnocení Lindy | hodnocení Kiki
 * Nová svěřenkyně = nový sloupec "Trénink Jméno".
 */
(function (root) {
  'use strict';

  var MONTHS = ['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'];
  var WEEKDAYS = ['neděle', 'pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota'];

  var DATE_RE = /^\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s*$/;
  var ISO_RE = /^\s*(\d{4})-(\d{2})-(\d{2})/;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }

  function parseDateCell(v) {
    if (v === null || v === undefined || v === '') return null;
    var s = String(v);
    var m = DATE_RE.exec(s);
    if (m) return iso(+m[3], +m[2], +m[1]);
    m = ISO_RE.exec(s);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    return null;
  }

  function athleteColumns(header) {
    var out = [];
    (header || []).forEach(function (h, i) {
      var m = /^\s*tr[eé]nink\s+(.+?)\s*$/i.exec(h || '');
      if (m) out.push({ name: m[1], col: i });
    });
    return out;
  }

  /* ---------- Hodnocení ---------- */

  var METRICS = [
    { key: 'unava', label: 'Únava po tréninku', short: 'Únava', re: /[uú]nava[^\d\n,]*?(\d{1,2})(?!\d)/i },
    { key: 'bolest', label: 'Svalová bolest / ztuhlost', short: 'Bolest', re: /bolest[^\d\n,]*?(\d{1,2})(?!\d)/i },
    { key: 'psychika', label: 'Psychika', short: 'Psychika', re: /psychik\S*?[^\d\n,]*?(\d{1,2})(?!\d)/i },
    { key: 'spanek', label: 'Spánek', short: 'Spánek', re: /sp[aá]nek[^\d\n,]*?(\d{1,2})(?!\d)/i }
  ];

  function isTemplate(s) {
    return /na zkop[ií]rov[aá]n[ií]/i.test(s) || /[uú]nava po tr[eé]ninku\s*-\s*,/i.test(s);
  }

  function isPlaceholder(s) {
    return /^\s*hodnocen[ií]\s*\+\s*pozitivn[ií]\s*v[eě]c\s*$/i.test(s || '');
  }

  function parseEval(raw) {
    raw = raw == null ? '' : String(raw);
    var values = {};
    var count = 0;
    METRICS.forEach(function (m) {
      var r = m.re.exec(raw);
      var n = r ? parseInt(r[1], 10) : NaN;
      if (!isNaN(n) && n >= 0 && n <= 10) { values[m.key] = n; count++; }
      else values[m.key] = null;
    });
    var pos = /pozitivn[ií](?:\s+v[eě]c)?\s*[:\-–]\s*(.+)/i.exec(raw);
    var note = /pozn[aá]mka\s*:\s*([\s\S]+)/i.exec(raw);
    var times = /(?:^|\n)\s*(?:[čc]asy|v[ýy]kony)[^:\n]*:\s*(.+)/i.exec(raw);
    var filled = count >= 2;
    var trimmed = raw.trim();
    return {
      raw: raw,
      filled: filled,
      values: values,
      positive: pos ? pos[1].trim() : '',
      note: note ? note[1].trim() : '',
      times: times ? times[1].trim() : '',
      // text v buňce, který není hodnocení (např. "YO pls" od trenéra)
      other: (!filled && trimmed && !isPlaceholder(trimmed)) ? trimmed : ''
    };
  }

  /**
   * Šablona hodnocení – přesně text „Na zkopírování“ z tabulky, čísla se doplní místo {…}.
   * Na serveru ji nastavuje Code.gs (SABLONA_HODNOCENI) a posílá ji aplikaci.
   */
  var DEFAULT_TEMPLATE = 'unava po treninku {unava}, sval. bolest/ztuhlost {bolest}, psychika {psychika}, spanek {spanek}';
  var template = null;
  function setTemplate(t) { if (t) template = t; }
  function getTemplate() {
    return template || (root.TD && root.TD.CONFIG && root.TD.CONFIG.EVAL_TEMPLATE) || DEFAULT_TEMPLATE;
  }
  /** Text, který se zapíše do buňky: šablona + čísla (+ pozitivní věc a poznámka, jsou-li). */
  function formatEval(values, positive, note, times) {
    var t = getTemplate().replace(/\{(\w+)\}/g, function (m, k) { return values[k] != null ? values[k] : '-'; });
    if (positive && positive.trim()) t += '\nPozitivní věc: ' + positive.trim();
    if (times && times.trim()) t += '\nČasy: ' + times.trim();
    if (note && note.trim()) t += '\nPoznámka: ' + note.trim();
    return t;
  }

  /* ---------- Trénink ---------- */

  function classifyTraining(text) {
    var t = (text || '').trim();
    if (!t || /^zat[ií]m nic/i.test(t)) return 'empty';
    if (/^(volno|volvo)\b/i.test(t)) return 'rest';
    return 'training';
  }

  /* ---------- Listy → dny ---------- */

  function parseSheets(sheets) {
    var days = {};
    var athletes = [];
    (sheets || []).forEach(function (sheet) {
      var rows = sheet.rows || [];
      if (!rows.length) return;
      var cols = athleteColumns(rows[0]);
      cols.forEach(function (c) { if (athletes.indexOf(c.name) < 0) athletes.push(c.name); });
      var athleteIdx = cols.map(function (c) { return c.col; });

      for (var i = 1; i < rows.length; i++) {
        var row = rows[i] || [];
        var date = parseDateCell(row[0]);
        if (!date) continue;
        var next = rows[i + 1] || [];
        var hasEvalRow = (i + 1 < rows.length) && !parseDateCell(next[0]);
        var day = days[date] || { date: date, weekday: '', trainings: {}, evals: {}, notes: [], sheet: sheet.name, row: i + 1 };
        day.weekday = (row[1] || '').trim() || WEEKDAYS[new Date(date + 'T12:00:00').getDay()];
        cols.forEach(function (c) {
          day.trainings[c.name] = (row[c.col] || '').replace(/^\s*\n+/, '').replace(/\s+$/, '');
          if (hasEvalRow) {
            var ev = next[c.col];
            if (ev === null) day.evals[c.name] = { hidden: true }; // skryto (cizí hodnocení)
            else day.evals[c.name] = parseEval(ev);
          } else {
            day.evals[c.name] = parseEval('');
          }
        });
        // poznámky: ostatní sloupce (mimo datum, den a sportovkyně)
        var addNote = function (v) {
          v = (v || '').trim();
          if (v && !isTemplate(v) && day.notes.indexOf(v) < 0) day.notes.push(v);
        };
        for (var c1 = 2; c1 < row.length; c1++) if (athleteIdx.indexOf(c1) < 0) addNote(row[c1]);
        if (hasEvalRow) {
          addNote(next[1]);
          for (var c2 = 2; c2 < next.length; c2++) if (athleteIdx.indexOf(c2) < 0) addNote(next[c2]);
        }
        days[date] = day;
      }
    });
    return { athletes: athletes, days: days };
  }

  /** Najde buňku s hodnocením (pro demo režim / testy). Vrací {row, col} – 0-based. */
  function findEvalCell(rows, date, athlete) {
    var cols = athleteColumns(rows[0]);
    var c = cols.filter(function (x) { return x.name === athlete; })[0];
    if (!c) return null;
    for (var i = 1; i < rows.length; i++) {
      if (parseDateCell((rows[i] || [])[0]) === date) {
        var next = rows[i + 1];
        if (next && !parseDateCell(next[0])) return { row: i + 1, col: c.col, insert: false };
        return { row: i + 1, col: c.col, insert: true };
      }
    }
    return null;
  }

  /* ---------- Časy v textu tréninku ---------- */

  var DUR_RE = /(\d+(?:[.,]\d+)?)\s*(?:(?:s|min)\s*)?(?:[-–]\s*(\d+(?:[.,]\d+)?)\s*)?(sekund\p{L}*|sek|sec|s|vteřin\p{L}*|minut\p{L}*|min)(?!\p{L})/giu;
  var DELIMS = '\n/,;()[]';
  var KW_SET = /mezi\s+s[eé]ri/i;
  var KW_REST = /pauz|puaz|mezi|odpo[cč]|p[řr]esun|k?klid|v\s+s[eé]rii|oddech|sejd|dojd/i;
  var KW_WORK = /pr[aá]ce|v[ýy]dr[žz]|naplno|dr[žz][ií]m/i;
  var END_KW = /(pauz\p{L}*|puaz\p{L}*|mezi|p[řr]esun|odpo[cč]inek|s[eé]ri\p{L}*|klidn[ěe]|alespo[ňn]|cca)[\s:\-–]*$/iu;
  var START_KW = /^[\s\-–]*(pauz|puaz|mezi|p[řr]esun|pr[aá]ce|v[ýy]dr[žz]|naplno|k?klid|odpo[cč])/i;

  function num(s) { return parseFloat(String(s).replace(',', '.')); }

  function cls(s) {
    if (KW_SET.test(s)) return 'restSet';
    if (KW_REST.test(s)) return 'rest';
    if (KW_WORK.test(s)) return 'work';
    return null;
  }

  function findDurations(text) {
    text = text || '';
    var out = [];
    var m;
    DUR_RE.lastIndex = 0;
    while ((m = DUR_RE.exec(text))) {
      var unitMin = /^m/i.test(m[3]);
      var mult = unitMin ? 60 : 1;
      var lo = num(m[1]) * mult;
      var hi = m[2] ? num(m[2]) * mult : lo;
      if (!(lo > 0) || lo > 3600) continue;
      out.push({ start: m.index, end: m.index + m[0].length, text: m[0].trim(), lo: lo, hi: hi, decimal: /[.,]/.test(m[1] + (m[2] || '')) });
    }
    // kontext a druh
    out.forEach(function (d, k) {
      var prevBound = k > 0 ? out[k - 1].end : 0;
      var nextBound = k < out.length - 1 ? out[k + 1].start : text.length;
      var a = d.start;
      while (a > prevBound && DELIMS.indexOf(text[a - 1]) < 0) a--;
      var b = d.end;
      while (b < nextBound && DELIMS.indexOf(text[b]) < 0) b++;
      var prev = text.slice(a, d.start);
      var next = text.slice(d.end, b);
      var lineStart = text.lastIndexOf('\n', d.start - 1) + 1;
      var lineEnd = text.indexOf('\n', d.end); if (lineEnd < 0) lineEnd = text.length;
      var line = text.slice(lineStart, lineEnd);
      var before = text.slice(lineStart, d.start);
      var inBrackets = (before.split('(').length - before.split(')').length) > 0 ||
        (before.split('[').length - before.split(']').length) > 0;
      var lineOnlyTime = line.replace(d.text, '').replace(/[\s\-–()\[\];:.,]/g, '') === '';
      var multM = /(\d+)\s*[x×*]\s*$/.exec(prev);
      d.mult = multM ? parseInt(multM[1], 10) : 1;
      d.context = (prev + d.text + next).trim();

      var kind = null;
      if ((d.decimal || inBrackets || lineOnlyTime) && !cls(prev + next) && d.lo < 300) kind = 'target';
      if (!kind && END_KW.test(prev)) kind = cls(prev);
      if (!kind && START_KW.test(next)) kind = cls(next);
      if (!kind) kind = cls(prev) || cls(next) || 'work';
      d.kind = kind;
    });
    return out;
  }

  function fmtSec(s) {
    s = Math.round(s);
    if (s < 60) return s + ' s';
    var m = Math.floor(s / 60), r = s % 60;
    return r ? (m + ':' + pad(r) + ' min') : (m + ' min');
  }
  function fmtRange(lo, hi) {
    if (hi && hi !== lo) {
      if (lo >= 60 && hi >= 60 && lo % 60 === 0 && hi % 60 === 0) return (lo / 60) + '–' + (hi / 60) + ' min';
      if (hi <= 120) return String(lo).replace('.', ',') + '–' + String(hi).replace('.', ',') + ' s';
      return fmtSec(lo) + '–' + fmtSec(hi);
    }
    return lo < 60 ? String(lo).replace('.', ',') + ' s' : fmtSec(lo);
  }

  var KIND_LABEL = { work: 'Práce', rest: 'Pauza', restSet: 'Mezi sériemi', target: 'Cílový čas' };
  var KIND_ORDER = { work: 0, rest: 1, restSet: 2, target: 3 };

  function timerChips(text) {
    var seen = {};
    var chips = [];
    findDurations(text).forEach(function (d) {
      var key = d.kind + ':' + d.lo + ':' + d.hi;
      if (seen[key]) return;
      seen[key] = 1;
      chips.push({ kind: d.kind, lo: d.lo, hi: d.hi, label: KIND_LABEL[d.kind], value: fmtRange(d.lo, d.hi), context: d.context });
    });
    chips.sort(function (a, b) { return KIND_ORDER[a.kind] - KIND_ORDER[b.kind]; });
    return chips.slice(0, 10);
  }

  function shorten(s, n) { s = s.replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  /* ---------- Časomíry z textu tréninku ---------- */
  /*
   * parseTimers(text) přečte celý trénink a vrátí seznam hotových časomír:
   *   [{ type, title, meta, plan: { blocks:[{series, steps:[{name, work, target}], rest?}], rest, restSet } }]
   * Rozpozná:
   *   kruh   – „kruháček (3série):“ + cviky v odrážkách nebo řádcích
   *   serie  – 8x(3x80m), 5x(150+150), 6x(3xpo dvou schodech) – po sobě jdoucí se spojí do jedné
   *   kontrast – 4xkontrast saně … saně 20m, sprint 30m
   *   opak   – 5x300m, 4–5x 150 metrů, 20x50m
   *   gym    – posilovna: bench 3x6, Copenhagen plank 3x30s, 4x(4x(5tlak + 5volno)) → jedna časomíra s pauzami mezi sériemi
   * Pauzy se berou z řádku struktury, pak z textu za ní, pak před ní (do další struktury).
   * work = 0 → ruční úsek (Hotovo), rest/restSet: >0 čas, 0 ručně, -1 bez pauzy.
   */
  var CLASSIC = { rest: 60, restSet: 180 };   // „pauzy klasika“
  var BULLET_RE = /^\s*(?:[-–—•*·▪►](?!>)|\+(?=\s)|\d{1,2}[.)](?=\s))\s*/;
  var INFO_RE = /s[eé]ri|pauz|puaz|mezi|p[řr]esun|pr[aá]ce\s*\//i;

  function linesOf(text) {
    var out = [], s = 0;
    text.split('\n').forEach(function (t) { out.push({ t: t, s: s, e: s + t.length }); s += t.length + 1; });
    return out;
  }
  function lineAt(L, pos) { for (var i = 0; i < L.length; i++) if (pos <= L[i].e) return i; return L.length - 1; }
  function isHeader(t) {
    if (BULLET_RE.test(t)) return false;
    var m = /^\s*([\p{L}\d][\p{L}\d .\-]{1,28}):(.*)$/u.exec(t);
    return !!m && m[1].trim().split(/\s+/).length <= 3;
  }
  function cleanName(s) { return shorten(s.replace(BULLET_RE, '').replace(/[\s\-–:,;]+$/, '').replace(/^[\s\-–:,;]+/, ''), 44); }
  function plural(n, one, few, many) { return n === 1 ? one : (n >= 2 && n <= 4 ? few : many); }

  function parseTimers(text) {
    text = (text || '').replace(/\r/g, '');
    if (!text.trim()) return [];
    var L = linesOf(text);
    var claimed = L.map(function () { return false; });
    var structs = [];
    var gymItems = [];
    var DUR = findDurations(text);
    DUR.forEach(function (d) { d.line = lineAt(L, d.start); });

    // 1) kruh
    L.forEach(function (ln, i) {
      if (claimed[i] || !/kruh/i.test(ln.t)) return;
      var ex = [], started = false, j;
      for (j = i + 1; j < L.length; j++) {
        var t = L[j].t.trim();
        if (BULLET_RE.test(L[j].t) && t.replace(BULLET_RE, '')) {
          if (/^[-–•]\s*(pauz|puaz|mezi|pokud|vždy)/i.test(t)) { if (started) break; continue; }
          ex.push(j); started = true;
        } else if (!t) { continue; }
        else if (started) break;
        else if (isHeader(L[j].t) && !INFO_RE.test(t)) break;
      }
      if (ex.length < 2) {
        ex = [];
        for (j = i + 1; j < L.length && L[j].t.trim(); j++) {
          var tt = L[j].t.trim();
          if (INFO_RE.test(tt) || tt.replace(DUR_RE, '').replace(/[\s\/,.]/g, '') === '') continue;
          ex.push(j);
        }
      }
      if (ex.length < 2) return;
      var b = ex[ex.length - 1];
      for (var k = i; k <= b; k++) claimed[k] = true;
      structs.push({ type: 'kruh', a: i, b: b, ex: ex });
    });

    // 2) izometrie 4x(4x(5tlak + 5volno)) – patří do posilovny
    var IZO = /(\d+)\s*[x×*]\s*\(\s*(\d+)\s*[x×*]\s*\(\s*(\d+)\s*s?\s*(\p{L}*)\s*\+\s*(\d+)\s*s?\s*(\p{L}*)\s*\)\s*\)/gu;
    var im;
    while ((im = IZO.exec(text))) {
      var li = lineAt(L, im.index);
      if (claimed[li]) continue;
      claimed[li] = true;
      var izSteps = [];
      for (var q = 0; q < +im[2]; q++) izSteps.push({ name: (im[4] || 'Výdrž'), work: +im[3] });
      gymItems.push({ line: li, block: { name: cleanName(text.slice(L[li].s, im.index)) || 'Izometrie', series: +im[1], steps: izSteps, rest: +im[5] } });
    }

    // 3) série v závorce
    var PAREN = /(\d+)\s*(?:[-–]\s*\d+\s*)?[x×*]\s*\(((?:[^()]|\([^()]*\))*)\)/g;
    var pm, serie = [];
    while ((pm = PAREN.exec(text))) {
      var a = lineAt(L, pm.index), bb = lineAt(L, pm.index + pm[0].length - 1);
      var busy = false;
      for (var c = a; c <= bb; c++) if (claimed[c]) busy = true;
      if (busy) continue;
      var inside = pm[2].trim();
      var st = null;
      var rm = /^(\d+)\s*[x×*]\s*(?:cca\s*)?(\d+)\s*m(?!\p{L})/iu.exec(inside);
      var gm = /^(\d+)\s*[x×*]\s*(.+)$/i.exec(inside.replace(/\s+/g, ' '));
      if (rm) {
        st = []; for (var r = 0; r < +rm[1]; r++) st.push({ name: rm[2] + ' m', work: 0 });
      } else if (/[+;]/.test(inside)) {
        var parts = inside.split(/[+;]/).map(function (p) {
          var noBr = p.replace(/\[[^\]]*\]|\([^)]*\)/g, '');
          var x = /(\d+)/.exec(noBr);
          var tg = findDurations(p)[0];
          return { n: x ? +x[1] : 0, target: tg ? [tg.lo, tg.hi] : null };
        }).filter(function (p) { return p.n; });
        if (parts.length >= 2 && parts.every(function (p) { return p.n >= 20; })) {
          st = parts.map(function (p) { return { name: p.n + ' m', work: 0, target: p.target }; });
        }
      } else if (gm && /schod|\dm\b|\d\s*m\b/i.test(gm[2])) {
        st = []; for (var r2 = 0; r2 < +gm[1]; r2++) st.push({ name: shorten(gm[2].replace(/^cca\s*/i, ''), 30), work: 0 });
      }
      if (!st) continue;
      for (var c2 = a; c2 <= bb; c2++) claimed[c2] = true;
      serie.push({ type: 'serie', a: a, b: bb, blocks: [{ series: +pm[1], steps: st }] });
    }
    // spoj série, mezi kterými je jen pár řádků bez nadpisu
    serie.forEach(function (s) {
      var prev = structs.filter(function (x) { return x.type === 'serie'; }).slice(-1)[0];
      if (prev && s.a - prev.b <= 4) {
        var gap = L.slice(prev.b + 1, s.a).filter(function (l) { return l.t.trim(); });
        if (gap.length <= 2 && !gap.some(function (l) { return isHeader(l.t) || /\d+\s*[x×]/.test(l.t); })) {
          prev.blocks = prev.blocks.concat(s.blocks); prev.b = s.b; return;
        }
      }
      structs.push(s);
    });

    // 4) kontrast (saně + sprint)
    L.forEach(function (ln, i) {
      if (claimed[i]) return;
      var km = /(\d+)(?:\s*[-–]\s*\d+)?\s*[x×*]\s*kontrast/i.exec(ln.t);
      if (!km) return;
      var b = i;
      while (b + 1 < L.length && L[b + 1].t.trim() && !claimed[b + 1]) b++;
      var para = L.slice(i, b + 1).map(function (l) { return l.t; }).join('\n');
      var s1 = /san[ěe]\s*(\d+)\s*m/i.exec(para) || /(\d+)\s*m\s*san/i.exec(para);
      var s2 = /(sprint|akcelerac\p{L}*|b[ěe]h)\s*(\d+)\s*m/iu.exec(para);
      var s3 = /(\d+)\s*m\s*(sprint|akcelerac\p{L}*)/iu.exec(para);
      var sprint = s2 ? { w: s2[1], d: s2[2] } : s3 ? { w: s3[2], d: s3[1] } : null;
      var steps = [{ name: 'Saně' + (s1 ? ' ' + s1[1] + ' m' : ''), work: 0 },
        { name: (sprint ? cap1(sprint.w) + ' ' + sprint.d + ' m' : 'Sprint'), work: 0 }];
      for (var k = i; k <= b; k++) claimed[k] = true;
      structs.push({ type: 'kontrast', a: i, b: b, blocks: [{ series: +km[1], steps: steps }] });
    });

    // 5) řádky: opakování na vzdálenost, výdrže, posilovna
    var OPAK = /(\d+)(?:\s*[-–]\s*\d+)?\s*[x×*]\s*(?:cca\s*)?(\d+)\s*m(?:etr\p{L}*)?(?!\p{L})/u;
    var HOLD = /(\d+)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(s|sec|sek|min|minut\p{L}*)(?!\p{L})/u;
    var SETS = /(?:^|[^\d(\-–])(\d+)\s*[x×*]\s*(\d+)(?:\s*[-–]\s*\d+)?(?!\d|[.,]\d|\s*(?:m(?!\p{L})|metr|s(?!\p{L})|sec|sek|min|cm|kg))/u;
    L.forEach(function (ln, i) {
      if (claimed[i] || !ln.t.trim()) return;
      var m;
      if ((m = OPAK.exec(ln.t)) && +m[1] >= 2 && +m[1] <= 40) {
        var steps = []; for (var k = 0; k < +m[1]; k++) steps.push({ name: m[2] + ' m', work: 0 });
        claimed[i] = true;
        structs.push({ type: 'opak', a: i, b: i, blocks: [{ series: 1, steps: steps }] });
      } else if ((m = HOLD.exec(ln.t)) && +m[1] >= 1 && +m[1] <= 12) {
        var sec = num(m[2]) * (/^m/i.test(m[3]) ? 60 : 1);
        var nm = cleanName(ln.t.slice(0, m.index)) || cleanName(ln.t.slice(m.index + m[0].length)) || 'Výdrž';
        claimed[i] = true;
        gymItems.push({ line: i, block: { name: nm, series: +m[1], steps: [{ name: nm, work: Math.round(sec) }] } });
      } else if ((m = SETS.exec(ln.t)) && +m[1] >= 2 && +m[1] <= 10) {
        var idx = m.index + m[0].indexOf(m[1]);
        var endIdx = m.index + m[0].length;
        var nm2 = cleanName((ln.t.slice(0, idx) + ' ' + ln.t.slice(endIdx).split(/[;(]/)[0]).replace(/\s+/g, ' ')) || 'Cvik';
        claimed[i] = true;
        gymItems.push({ line: i, block: { name: nm2, series: +m[1], steps: [{ name: nm2 + ' · ' + m[2] + '×', work: 0 }] } });
      }
    });

    // posilovna: seskup cviky, dokud je nepřeruší nadpis nebo jiná struktura
    gymItems.sort(function (x, y) { return x.line - y.line; });
    var groups = [];
    gymItems.forEach(function (g) {
      var cur = groups[groups.length - 1];
      var broken = !cur;
      if (cur) {
        for (var k = cur.b + 1; k < g.line; k++) {
          if (isHeader(L[k].t) && !/pauz|puaz/i.test(L[k].t)) broken = true;
        }
        if (structs.some(function (s) { return s.a > cur.b && s.a < g.line; })) broken = true;
      }
      if (broken) { cur = { type: 'gym', a: g.line, b: g.line, blocks: [] }; groups.push(cur); }
      cur.blocks.push(g.block); cur.b = g.line;
    });
    groups.forEach(function (g) {
      var head = '';
      for (var k = g.a - 1; k >= 0; k--) {
        if (structs.some(function (s) { return k >= s.a && k <= s.b; })) break;
        if (isHeader(L[k].t) && !/pauz|puaz/i.test(L[k].t)) { head = L[k].t.trim().replace(/:\s*$/, ''); break; }
      }
      if (!head && /posk|posil|silov|core|izometr/i.test(L[0].t)) head = L[0].t.split(/[,:(]/)[0];
      g.title = shorten(head || 'Posilovna', 40);
      structs.push(g);
    });

    structs.sort(function (x, y) { return x.a - y.a; });

    // pauzy a cílové časy
    var lastB = structs.length ? structs[structs.length - 1].b : -1;
    structs.forEach(function (s, k) {
      var prev = structs[k - 1], next = structs[k + 1];
      var regions = [[s.a, s.b], [s.b + 1, next ? next.a - 1 : L.length - 1], [prev ? prev.b + 1 : 0, s.a - 1], [lastB + 1, L.length - 1]];
      var inR = function (d, r) { return d.line >= r[0] && d.line <= r[1]; };
      var pick = function (kind, regs) {
        for (var q = 0; q < regs.length; q++) {
          var f = DUR.filter(function (d) { return d.kind === kind && inR(d, regs[q]); })[0];
          if (f) return Math.round(f.lo);
        }
        return null;
      };
      var rest = pick('rest', regions), restSet = pick('restSet', regions);
      var near = L.slice(regions[2][0], regions[1][1] + 1).map(function (l) { return l.t; }).join('\n');
      if (rest == null && restSet == null && /pauz\p{L}*[\s:]*(?:jsou\s*)?klasik|klasika\s+\d|^\s*klasika/imu.test(near)) {
        rest = CLASSIC.rest; restSet = CLASSIC.restSet;
      }
      var series = 1;
      if (s.type === 'kruh') {
        var sm = /(\d+)\s*s[eé]ri/i.exec(L.slice(regions[2][0], regions[1][1] + 1).map(function (l) { return l.t; }).join('\n'));
        series = sm ? +sm[1] : 1;
        var defWork = pick('work', [[regions[2][0], s.a], [s.b + 1, regions[1][1]]]);
        // výchozí čas práce jen z řádků mimo cviky
        var exSet = {}; s.ex.forEach(function (e) { exSet[e] = 1; });
        var dw = DUR.filter(function (d) { return d.kind === 'work' && !exSet[d.line] && d.line >= regions[2][0] && d.line <= regions[1][1]; })[0];
        defWork = dw ? Math.round(dw.lo) : 0;
        var steps = s.ex.map(function (e) {
          var w = findDurations(L[e].t).filter(function (d) { return d.kind === 'work' && d.mult === 1; })[0];
          return { name: cleanName(L[e].t), work: w ? Math.round(w.lo) : defWork };
        });
        s.blocks = [{ series: series, steps: steps }];
        s.rest = rest != null ? rest : -1;
        s.restSet = restSet != null ? restSet : (series > 1 ? 0 : -1);
      } else if (s.type === 'opak') {
        s.rest = rest != null ? rest : (restSet != null ? restSet : 0);
        s.restSet = -1;
      } else if (s.type === 'gym') {
        s.rest = -1;
        s.restSet = restSet != null ? restSet : (rest != null ? rest : 0);
      } else {
        s.rest = rest != null ? rest : 0;
        s.restSet = restSet != null ? restSet : 0;
      }
      // cílové časy (např. „(52s-53s)“) – pro běžecké úseky
      if (s.type === 'opak' || s.type === 'serie') {
        var tg = DUR.filter(function (d) { return d.kind === 'target' && (inR(d, [s.a, s.b]) || inR(d, regions[1])); })[0];
        if (tg) s.blocks.forEach(function (bl) { bl.steps.forEach(function (st) { if (!st.target) st.target = [tg.lo, tg.hi]; }); });
      }
    });

    return structs.map(function (s) {
      var plan = { blocks: s.blocks, rest: s.rest, restSet: s.restSet, prep: 10 };
      return { type: s.type, title: timerTitle(s), meta: timerMeta(s), line: s.a, plan: plan };
    });
  }

  function cap1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function stepsLabel(steps) {
    var same = steps.every(function (x) { return x.name === steps[0].name; });
    if (same && steps.length > 1) return steps.length + '× ' + steps[0].name;
    if (steps.every(function (x) { return / m$/.test(x.name); })) return steps.map(function (x) { return x.name.replace(/ m$/, ''); }).join(' + ') + ' m';
    return steps.map(function (x) { return x.name; }).join(' + ');
  }
  function timerTitle(s) {
    var b0 = s.blocks[0];
    switch (s.type) {
      case 'kruh': return 'Kruháč · ' + b0.steps.length + ' ' + plural(b0.steps.length, 'cvik', 'cviky', 'cviků');
      case 'opak': return b0.steps.length + '× ' + b0.steps[0].name;
      case 'kontrast': return b0.series + '× kontrast: ' + b0.steps.map(function (x) { return x.name; }).join(' + ');
      case 'gym': return s.title;
      default: return s.blocks.map(function (b) { return b.series + '× (' + stepsLabel(b.steps) + ')'; }).join(' + ');
    }
  }
  function pauseText(v) { return v > 0 ? fmtSec(v) : v === 0 ? 'ručně' : 'bez pauzy'; }
  function timerMeta(s) {
    var parts = [];
    var b0 = s.blocks[0];
    if (s.type === 'kruh') {
      if (b0.series > 1) parts.push(b0.series + ' ' + plural(b0.series, 'série', 'série', 'sérií'));
      if (s.rest > 0) parts.push('přesun ' + fmtSec(s.rest));
      if (b0.series > 1) parts.push('mezi sériemi ' + pauseText(s.restSet));
    } else if (s.type === 'gym') {
      parts.push(s.blocks.length + ' ' + plural(s.blocks.length, 'cvik', 'cviky', 'cviků'));
      parts.push('pauza ' + pauseText(s.restSet));
    } else if (s.type === 'opak') {
      parts.push('pauza ' + pauseText(s.rest));
    } else {
      parts.push('pauza ' + pauseText(s.rest));
      parts.push('mezi sériemi ' + pauseText(s.restSet));
    }
    var t = null;
    s.blocks.forEach(function (b) { b.steps.forEach(function (st) { if (!t && st.target) t = st.target; }); });
    if (t) parts.push('cíl ' + fmtRange(t[0], t[1]));
    return parts.join(' · ');
  }

  /** Zpětná kompatibilita: první časomíra z tréninku. */
  function suggestPlan(text) {
    var t = parseTimers(text)[0];
    return t ? t.plan : null;
  }


  var api = {
    MONTHS: MONTHS,
    WEEKDAYS: WEEKDAYS,
    METRICS: METRICS,
    iso: iso,
    pad: pad,
    parseDateCell: parseDateCell,
    athleteColumns: athleteColumns,
    parseEval: parseEval,
    formatEval: formatEval,
    setTemplate: setTemplate,
    getTemplate: getTemplate,
    DEFAULT_TEMPLATE: DEFAULT_TEMPLATE,
    isPlaceholder: isPlaceholder,
    classifyTraining: classifyTraining,
    parseSheets: parseSheets,
    findEvalCell: findEvalCell,
    findDurations: findDurations,
    timerChips: timerChips,
    suggestPlan: suggestPlan,
    parseTimers: parseTimers,
    CLASSIC: CLASSIC,
    fmtSec: fmtSec,
    fmtRange: fmtRange
  };
  root.TD = root.TD || {};
  root.TD.parser = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
