/*
 * Tréninkový deník – časomíra
 * Fáze: příprava → práce/úsek → pauza → … → pauza mezi sériemi → …
 * Práce s časem 0 = ruční úsek (běžíš a pak klepneš „Hotovo“).
 * Pauza 0 = ruční pauza (pokračuješ tlačítkem, čas se počítá nahoru), -1 = bez pauzy.
 */
(function (root) {
  'use strict';

  /* ---------- Zvuk ---------- */
  var ctx = null;
  function audio() {
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function beep(freq, dur, when, vol) {
    var a = audio();
    if (!a) return;
    var t = a.currentTime + (when || 0);
    var o = a.createOscillator();
    var g = a.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  var sounds = {
    tick: function () { beep(880, 0.12); },
    go: function () { beep(1320, 0.18); beep(1760, 0.35, 0.2); },
    end: function () { beep(660, 0.5, 0, 0.3); },
    done: function () { beep(880, 0.15); beep(1100, 0.15, 0.18); beep(1320, 0.5, 0.36); },
    unlock: function () { var a = audio(); if (a) beep(20, 0.01, 0, 0.0002); }
  };

  var NA = root.NativeApp;
  function canSpeak() {
    try { if (NA && NA.canSpeak) return !!NA.canSpeak(); } catch (e) { }
    return !!root.speechSynthesis;
  }
  function speak(text) {
    try {
      if (NA && NA.speak && NA.canSpeak && NA.canSpeak()) { NA.speak(text); return; }
      if (!root.speechSynthesis) return;
      root.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'cs-CZ';
      u.rate = 1.05;
      root.speechSynthesis.speak(u);
    } catch (e) { /* bez hlasu */ }
  }
  function vibrate(p) {
    try {
      if (NA && NA.vibrate) { NA.vibrate(Array.isArray(p) ? p.filter(function (x, i) { return i % 2 === 0; }).reduce(function (a, b) { return a + b; }, 0) : p); return; }
      if (navigator.vibrate) navigator.vibrate(p);
    } catch (e) { }
  }
  /* Displej nesmí zhasnout, dokud běží časomíra: v APK přes Android, v prohlížeči přes Wake Lock. */
  function keepAwake(on) { try { if (NA && NA.keepAwake) NA.keepAwake(!!on); } catch (e) { } }

  /* ---------- Plán → fáze ---------- */
  function buildPhases(plan) {
    var phases = [];
    var prep = plan.prep == null ? 10 : plan.prep;
    if (prep > 0) phases.push({ type: 'prep', sec: prep, label: 'Připrav se', name: '' });
    var blocks = plan.blocks || [];
    blocks.forEach(function (b, bi) {
      for (var s = 1; s <= b.series; s++) {
        b.steps.forEach(function (st, si) {
          var w = st.work > 0 ? st.work : (plan.defaultWork > 0 ? plan.defaultWork : 0);
          phases.push({ type: 'work', sec: w, manual: !(w > 0), label: w > 0 ? 'Práce' : 'Úsek', name: st.name || ('Úsek ' + (si + 1)), target: st.target || null, series: s, seriesTotal: b.series, step: si + 1, stepTotal: b.steps.length, block: bi + 1, blockTotal: blocks.length, blockName: b.name || '' });
          var lastStep = si === b.steps.length - 1;
          var rest = b.rest != null ? b.rest : plan.rest;
          if (!lastStep && rest >= 0) {
            phases.push({ type: 'rest', sec: rest, manual: rest === 0, label: 'Pauza', name: '' });
          }
        });
        var lastSeries = s === b.series && bi === blocks.length - 1;
        if (!lastSeries && plan.restSet >= 0) {
          phases.push({ type: 'restSet', sec: plan.restSet, manual: plan.restSet === 0, label: s === b.series ? 'Pauza před dalším blokem' : 'Pauza mezi sériemi', name: '' });
        }
      }
    });
    return phases;
  }

  /* ---------- Engine ---------- */
  function Timer(phases, opts) {
    this.phases = phases;
    this.opts = opts || {};
    this.i = 0;
    this.running = false;
    this.paused = false;
    this.elapsedBefore = 0;   // ms odběhnuté před pauzou
    this.startedAt = 0;
    this.extra = 0;           // přidaný čas (s)
    this.lastWhole = null;
    this.handle = null;
    this.wakeLock = null;
  }
  Timer.prototype.phase = function () { return this.phases[this.i]; };
  Timer.prototype.elapsed = function () {
    return (this.elapsedBefore + (this.paused || !this.running ? 0 : Date.now() - this.startedAt)) / 1000;
  };
  Timer.prototype.remaining = function () {
    var p = this.phase();
    if (!p || p.manual) return null;
    return Math.max(0, p.sec + this.extra - this.elapsed());
  };
  Timer.prototype.start = function () {
    sounds.unlock();
    this.running = true;
    this.paused = false;
    this.enterPhase(0);
    var self = this;
    this.handle = setInterval(function () { self.tick(); }, 100);
    this.lock();
    this._vis = function () { if (document.visibilityState === 'visible' && self.running) self.lock(); };
    document.addEventListener('visibilitychange', this._vis);
  };
  Timer.prototype.lock = function () {
    var self = this;
    keepAwake(true);
    try {
      if (navigator.wakeLock && navigator.wakeLock.request) {
        navigator.wakeLock.request('screen').then(function (l) { self.wakeLock = l; }).catch(function () { });
      }
    } catch (e) { }
  };
  Timer.prototype.enterPhase = function (i) {
    this.i = i;
    this.elapsedBefore = 0;
    this.extra = 0;
    this.startedAt = Date.now();
    this.lastWhole = null;
    var p = this.phase();
    if (!p) return this.finish();
    var o = this.opts;
    if (i > 0 || p.type !== 'prep') {
      if (o.sound()) (p.type === 'work' ? sounds.go : sounds.end)();
      vibrate(p.type === 'work' ? [120, 60, 120] : 250);
    }
    if (o.voice()) {
      var say = p.type === 'prep' ? 'Připrav se' :
        p.type === 'work' ? (p.manual ? 'Běž. ' + (p.name || '') : (p.name ? p.name : 'Práce')) :
        p.type === 'rest' ? 'Pauza' + (p.sec ? ' ' + TD.parser.fmtSec(p.sec).replace(' s', ' sekund').replace(' min', ' minut') : '') :
        'Pauza mezi sériemi';
      speak(say);
    }
    if (o.onPhase) o.onPhase(p, i);
    this.render();
  };
  Timer.prototype.tick = function () {
    if (!this.running || this.paused) return;
    var p = this.phase();
    if (!p) return;
    if (!p.manual) {
      var rem = this.remaining();
      var whole = Math.ceil(rem);
      if (whole !== this.lastWhole) {
        this.lastWhole = whole;
        if (whole <= 3 && whole >= 1 && this.opts.sound()) sounds.tick();
        if (whole === 10 && p.sec > 20 && p.type !== 'work' && this.opts.voice()) speak('Deset sekund');
      }
      if (rem <= 0) { this.next(); return; }
    }
    this.render();
  };
  Timer.prototype.render = function () { if (this.opts.onTick) this.opts.onTick(this); };
  Timer.prototype.next = function () { if (this.i + 1 >= this.phases.length) return this.finish(); this.enterPhase(this.i + 1); };
  Timer.prototype.prev = function () { if (this.elapsed() > 3 || this.i === 0) this.enterPhase(this.i); else this.enterPhase(this.i - 1); };
  Timer.prototype.togglePause = function () {
    if (!this.running) return;
    if (this.paused) { this.paused = false; this.startedAt = Date.now(); }
    else { this.elapsedBefore += Date.now() - this.startedAt; this.paused = true; }
    this.render();
  };
  Timer.prototype.add = function (s) { this.extra += s; this.render(); };
  Timer.prototype.finish = function () {
    this.running = false;
    this.i = this.phases.length;
    clearInterval(this.handle);
    if (this.opts.sound()) sounds.done();
    vibrate([200, 100, 200, 100, 400]);
    if (this.opts.voice()) speak('Hotovo, skvělá práce');
    this.release();
    if (this.opts.onDone) this.opts.onDone(this);
  };
  Timer.prototype.stop = function () {
    this.running = false;
    clearInterval(this.handle);
    this.release();
    try { if (NA && NA.stopSpeaking) NA.stopSpeaking(); else if (root.speechSynthesis) root.speechSynthesis.cancel(); } catch (e) { }
  };
  Timer.prototype.release = function () {
    keepAwake(false);
    try { if (this.wakeLock) this.wakeLock.release(); } catch (e) { }
    this.wakeLock = null;
    if (this._vis) document.removeEventListener('visibilitychange', this._vis);
  };
  Timer.prototype.totalSeconds = function () {
    return this.phases.reduce(function (a, p) { return a + (p.manual ? 0 : p.sec); }, 0);
  };

  root.TD = root.TD || {};
  root.TD.Timer = Timer;
  root.TD.buildPhases = buildPhases;
  root.TD.sounds = sounds;
  root.TD.canSpeak = canSpeak;
})(window);
