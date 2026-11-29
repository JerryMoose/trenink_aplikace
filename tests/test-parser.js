// Spuštění: node tests/test-parser.js
const P = require('../www/js/parser.js');
global.window = {};
require('../www/js/demo-data.js');
const sheets = window.TD.DEMO_SHEETS;
const { athletes, days } = P.parseSheets(sheets);
let fail = 0;
const eq = (a, b, msg) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) { fail++; console.log('FAIL', msg, '\n  got ', JSON.stringify(a), '\n  want', JSON.stringify(b)); } };
eq(athletes, ['Linda', 'Kiki'], 'athletes');
eq(Object.keys(days).length, 37, 'počet dní');
eq(days['2026-11-02'].evals.Linda.values, { unava: 3, bolest: 2, psychika: 2, spanek: 2 }, 'eval Linda 2.11');
eq(days['2026-11-02'].evals.Kiki.values, { unava: 5, bolest: 6, psychika: 4, spanek: 2 }, 'eval Kiki 2.11');
eq(days['2026-11-03'].evals.Linda.filled, false, 'placeholder');
eq(days['2026-11-14'].evals.Linda.other, 'YO pls', 'YO pls');
eq(days['2026-11-13'].trainings.Linda && P.classifyTraining(days['2026-11-13'].trainings.Linda), 'rest', 'Volvo = volno');
eq(P.classifyTraining('Volno?'), 'rest', 'Volno?');
eq(P.classifyTraining(''), 'empty', 'empty');
eq(days['2026-11-02'].notes, [], 'template note filtered');
const f = P.formatEval({ unava: 3, bolest: 2, psychika: 7, spanek: 10 }, 'dobrá technika', 'bolí koleno');
const pe = P.parseEval(f);
eq(pe.values, { unava: 3, bolest: 2, psychika: 7, spanek: 10 }, 'roundtrip values');
eq(pe.positive, 'dobrá technika', 'roundtrip positive');
eq(pe.note, 'bolí koleno', 'roundtrip note');
eq(P.parseEval('unava po treninku - 2, sval. bolest/ztuhlost - 4, psychika - 2, spanek - 2').values, { unava: 2, bolest: 4, psychika: 2, spanek: 2 }, 'format s pomlčkou');

const kinds = (t) => P.findDurations(t).map(d => d.kind + ':' + d.lo + (d.hi !== d.lo ? '-' + d.hi : ''));
eq(kinds('pauzy jsou 1min mezi během v sérii/3min mezi sériema'), ['rest:60', 'restSet:180'], 'pauzy 1/3');
eq(kinds('5x(150+150) pauza 1min mezi během 3min mezi seriema\nna 50-60% (30s-32s)'), ['rest:60', 'restSet:180', 'target:30-32'], '150+150');
eq(kinds('5x(100+100+100)\nmezi 1 minuta mezi serii 3 minuty\n50-60% (18,5-19,5s)'), ['rest:60', 'restSet:180', 'target:18.5-19.5'], 'mezi 1 minuta');
eq(kinds('3 série\n30s práce/30s přesun\n2 minuty mezi seriema'), ['work:30', 'rest:30', 'restSet:120'], 'kruh 30/30');
eq(kinds('PAUZY- mezi saněma a během 20-30s, mezi seriema 3min'), ['rest:20-30', 'restSet:180'], 'saně');
eq(kinds('6x(200+200) na 50-60%\n39-40s\n\npauzy:\n1 mezi\n3 mezi sériema'), ['target:39-40'], 'line only');
eq(kinds('5x300m na 80% (52s-53s)\n4min pauza'), ['target:52-53', 'rest:240'], '300m');
eq(kinds('3 série'), [], 'série není čas');
eq(kinds('- Copenhagen plank 3x30s'), ['work:30'], 'plank');

const plan = (t) => { const p = P.suggestPlan(t); return p && { b: p.blocks.map(b => b.series + 'x[' + b.steps.map(s => s.name + '/' + s.work).join(',') + ']'), rest: p.rest, restSet: p.restSet }; };
eq(plan(days['2026-11-02'].trainings.Linda), { b: ['8x[80 m/0,80 m/0,80 m/0]'], rest: 60, restSet: 180 }, 'plán 8x(3x80)');
eq(plan(days['2026-11-04'].trainings.Linda).b, ['6x[200 m/0,100 m/0,200 m/0]'], 'plán 6x(200+100+200)');

// ---- časomíry z celých tréninků ----
const FX = require('./fixtures-treninky.js');
const T = (k) => P.parseTimers(FX[k]).map(t => t.title + ' | ' + t.meta);
eq(T('2.11 Linda'), ['8× (3× 80 m) | pauza 1 min · mezi sériemi 3 min'], 'T 2.11');
eq(T('1.10 Linda'), ['5× (100 + 200 + 100 m) | pauza 1 min · mezi sériemi 3 min · cíl 18,5–19,5 s'], 'T 1.10');
eq(T('4.11 Linda klasika'), ['6× (200 + 100 + 200 m) | pauza 1 min · mezi sériemi 3 min'], 'T klasika');
eq(T('7.10 Linda kontrast'), ['4× kontrast: Saně 20 m + Akcelerace 20 m | pauza 2 min · mezi sériemi 4 min'], 'T kontrast');
eq(T('10.10 Linda kruh 30/30'), ['Kruháč · 6 cviků | 3 série · přesun 30 s · mezi sériemi 2 min'], 'T kruh 30/30');
eq(T('16.10 Linda'), ['5× 300 m | pauza 4 min · cíl 52–53 s'], 'T 300');
eq(T('5.11 Linda poska'), ['Poska | 4 cviky · pauza 3 min'], 'T poska');
eq(T('11.11 Linda izometrie'), ['Poska - izometrie | 5 cviků · pauza 3 min'], 'T izometrie');
eq(T('16.11 Linda tunel').length, 4, 'T tunel 4 časomíry');
eq(T('23.11 Linda saně')[0], '4× kontrast: Saně 20 m + Sprint 30 m | pauza 20 s · mezi sériemi 3 min', 'T saně');
eq(T('27.11 Linda silová'), ['Silová poska | 4 cviky · pauza ručně'], 'T silová');
eq(T('volno'), [], 'T volno');
// fáze: izometrie má uvnitř vlastní 5s pauzy
global.document = { addEventListener() {}, removeEventListener() {} };
global.window.TD = global.window.TD || {}; global.window.TD.parser = P;
require('../www/js/timer.js');
const ph = window.TD.buildPhases(P.parseTimers(FX['11.11 Linda izometrie'])[0].plan);
eq(ph.filter(x => x.type === 'rest' && x.sec === 5).length, 12, 'izometrie 4 série × 3 pauzy po 5 s');
const ph2 = window.TD.buildPhases(P.parseTimers(FX['2.11 Linda'])[0].plan);
eq([ph2.length, ph2.filter(x => x.type === 'work').length, ph2.filter(x => x.type === 'restSet').length], [1 + 24 + 16 + 7, 24, 7], 'fáze 8x(3x80)');

// ---- odrážky a časy v hodnocení ----
const fe = P.formatEval({ unava: 3, bolest: 2, psychika: 4, spanek: 3 }, 'start', 'nic', '300 m: 52,8 · 53,4');
eq(P.parseEval(fe).times, '300 m: 52,8 · 53,4', 'časy roundtrip');
eq(P.parseEval(fe).note, 'nic', 'poznámka po časech');
const g27 = P.parseTimers('Silová poska, vždy 2 opakování v rezervě váha:\n- bench 3x6 40kg\n- přítahy kladky 20kg? 3x8\n- odhody medikem za hlavou v leže 3x6 3kg\n- vyvěšení na hrazde, nohy ze strany na stranu 3x14 celkem\n- kolečko 3x12, klidne ze stoje zkus 3x5');
eq(g27.map(t => t.title + ' | ' + t.meta), ['Silová poska | 5 cviků · pauza ručně'], 'nová odrážka kolečko');
eq(P.parseTimers('kruháček:\n• dřepy 20s\n• kliky 20s\n• plank 30s').map(t => t.title), ['Kruháč · 3 cviky'], 'odrážky s •');
eq(P.parseTimers('kruháček:\n1. dřepy 20s\n2. kliky 20s').map(t => t.title), ['Kruháč · 2 cviky'], 'číslované cviky');
console.log(fail ? fail + ' testů selhalo' : 'Všechny testy OK');
process.exit(fail ? 1 : 0);
