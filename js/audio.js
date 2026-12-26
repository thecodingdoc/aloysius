/* Sound, made on the spot with the Web Audio API: no samples and no downloads.
 *
 *   Sound.note(midi, seconds)                 one note, now
 *   Sound.chord([midi], seconds)              several together
 *   Sound.play(notes, { tempo, from, onTime, onEnd })   notes: [{ m, start, end, v }] in eighths
 *   Sound.stop()
 */
(function (root) {
  'use strict';
  const S = { instrument: 'piano', a4: 440, volume: 0.8 };
  let ctx = null, master, wet, voices = new Set(), run = null;
  const plucks = new Map();

  function start() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = S.volume;
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -12; lim.ratio.value = 6;
      const rev = ctx.createConvolver(); rev.buffer = room(); wet = ctx.createGain(); wet.gain.value = 0.16;
      master.connect(lim); master.connect(rev); rev.connect(wet); wet.connect(lim); lim.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // A short, dark echo so that the notes do not sound bare.
  function room() {
    const n = Math.floor(ctx.sampleRate * 1.4), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let y = 0;
      for (let i = 0; i < n; i++) { y += 0.25 * ((Math.random() * 2 - 1) - y); d[i] = y * Math.pow(1 - i / n, 3.2); }
    }
    return b;
  }
  const hz = m => S.a4 * Math.pow(2, (m - 69) / 12);

  // Partials: [multiple, level, seconds to fade] for the piano, [multiple, level] for the organ.
  const PIANO = [[1, 1, 2.6], [2, 0.42, 1.7], [3, 0.2, 1.1], [4, 0.11, 0.8], [5, 0.06, 0.55], [6, 0.035, 0.4], [7, 0.02, 0.3]];
  const ORGAN = [[1, 1], [2, 0.55], [3, 0.12], [4, 0.24], [6, 0.06], [8, 0.07]];

  const MAKE = {
    piano(m, t, len, out) {
      const f0 = hz(m), slow = Math.pow(2, (60 - m) / 24), g = ctx.createGain(); g.connect(out);
      const oscs = PIANO.filter(p => f0 * p[0] < 12000).map(([k, a, fade]) => {
        const o = ctx.createOscillator(), e = ctx.createGain();
        o.frequency.value = f0 * k * Math.sqrt(1 + 0.0004 * k * k);
        e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a * 0.3, t + 0.004); e.gain.setTargetAtTime(0, t + 0.004, fade * slow * 0.5);
        o.connect(e); e.connect(g); o.start(t); return o;
      });
      return finish(g, oscs, t + len, 0.09);
    },
    organ(m, t, len, out) {
      const f0 = hz(m), g = ctx.createGain(); g.connect(out);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.035);
      const oscs = ORGAN.filter(p => f0 * p[0] < 9000).map(([k, a]) => {
        const o = ctx.createOscillator(), e = ctx.createGain(); e.gain.value = a * 0.2; o.frequency.value = f0 * k; o.detune.value = ((k - 1) % 3) * 1.5;
        o.connect(e); e.connect(g); o.start(t); return o;
      });
      return finish(g, oscs, t + len, 0.04);
    },
    voices(m, t, len, out) {
      const f0 = hz(m), g = ctx.createGain(), pre = ctx.createGain(); pre.gain.value = 0.16;
      const oscs = [-6, 0, 5].map((cents, i) => {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f0; o.detune.value = cents;
        const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = 4.7 + i * 0.4; depth.gain.value = 7;
        lfo.connect(depth); depth.connect(o.detune); lfo.start(t); o.connect(pre); o.start(t); return [o, lfo];
      }).flat();
      // Vowel "ah": three resonances.
      [[720, 6, 1], [1150, 9, 0.55], [2700, 10, 0.16]].forEach(([fr, q, a]) => { const b = ctx.createBiquadFilter(), e = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = fr; b.Q.value = q; e.gain.value = a * 2.4; pre.connect(b); b.connect(e); e.connect(g); });
      const body = ctx.createBiquadFilter(), e = ctx.createGain(); body.type = 'lowpass'; body.frequency.value = Math.max(500, f0 * 1.6); e.gain.value = 0.75; pre.connect(body); body.connect(e); e.connect(g);
      g.connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.09);
      return finish(g, oscs, t + len, 0.1);
    },
    guitar(m, t, len, out) {
      const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = pluck(m); g.gain.value = 1.35;
      src.connect(g); g.connect(out); src.start(t);
      return finish(g, [src], t + len + 0.25, 0.12);
    },
  };
  // A plucked string: noise going round a loop that dulls it a little each time (Karplus and Strong).
  function pluck(m) {
    const key = m + ':' + S.a4;
    if (plucks.has(key)) return plucks.get(key);
    const sr = ctx.sampleRate, period = sr / hz(m), len = Math.floor(period - 0.5), frac = period - 0.5 - len, n = Math.floor(sr * 3.2);
    const b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), loop = new Float32Array(len + 1);
    let y = 0; const soft = 0.45;
    for (let i = 0; i <= len; i++) { y += soft * ((Math.random() * 2 - 1) - y); loop[i] = 0.6 * y + 0.3 * Math.sin(2 * Math.PI * i / len); }  // the sine keeps every note equally full
    const at = Math.max(1, Math.floor(len * 0.18)), shaped = loop.map((x, i) => x - loop[(i + at) % (len + 1)] * 0.7);
    let p = 0, last = 0, ap = 0, apx = 0; const c = (1 - frac) / (1 + frac), keep = Math.pow(0.001, 1 / (hz(m) * 4.2));
    for (let i = 0; i < n; i++) {
      const x = shaped[p], avg = (x + last) * 0.5 * keep; last = x;
      const z = c * avg + apx - c * ap; apx = avg; ap = z;
      shaped[p] = z; d[i] = x * 0.9; p = (p + 1) % len;
    }
    plucks.set(key, b); return b;
  }
  function finish(g, nodes, end, tail) {
    const v = { g, nodes, stop(t) { try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, tail / 3); nodes.forEach(n => n.stop(t + tail * 2)); } catch (e) { /* already stopped */ } } };
    v.release = end; v.tail = tail;
    g.gain.setTargetAtTime(0, end, tail / 2.5); nodes.forEach(n => n.stop(end + tail * 3));
    voices.add(v); nodes[0].onended = () => { voices.delete(v); try { g.disconnect(); } catch (e) { /* gone */ } };
    return v;
  }
  function sound(m, t, len, pan, level) {
    let out = master;
    const amp = ctx.createGain(); amp.gain.value = level === undefined ? 0.7 : level;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan || 0; amp.connect(p); p.connect(out); } else amp.connect(out);
    return (MAKE[S.instrument] || MAKE.piano)(m, t, len, amp);
  }
  function hush() { if (ctx) [...voices].forEach(v => v.stop(ctx.currentTime)); voices.clear(); }

  S.note = (m, len) => S.chord([m], len);
  S.chord = (ms, len) => {
    if (!start()) return;
    if (!run) hush();
    ms.forEach((m, i) => sound(m, ctx.currentTime + 0.005, len || 0.7, 0, i === 0 ? 0.75 : 0.45));
  };
  /** Tempo is half notes a minute; four eighths make a half. */
  S.play = (notes, opt) => {
    S.stop();
    if (!start()) { if (opt.onEnd) opt.onEnd(); return; }
    const list = notes.slice().sort((a, b) => a.start - b.start), end = Math.max(0, ...list.map(n => n.end));
    let pos = opt.from || 0, clock = ctx.currentTime + 0.08, next = 0;
    const N = 1 + Math.max(0, ...list.map(n => n.v));
    while (next < list.length && list[next].end <= pos) next++;
    const speed = () => 60 / S.tempo / 4;                    // seconds in an eighth
    const base = { pos, clock };
    const now = () => base.pos + (ctx.currentTime - base.clock) / base.sp;
    base.sp = speed();
    const r = run = { stopped: false };
    function pump() {
      if (r.stopped) return;
      if (base.sp !== speed()) { base.pos = now(); base.clock = ctx.currentTime; base.sp = speed(); }
      const horizon = now() + 0.25 / base.sp;
      while (next < list.length && list[next].start < horizon) {
        const n = list[next++], from = Math.max(n.start, pos);
        if (n.end <= pos) continue;
        sound(n.m, Math.max(ctx.currentTime, base.clock + (from - base.pos) * base.sp), (n.end - from) * base.sp - 0.02, N > 1 ? (n.v / (N - 1) - 0.5) * 0.7 : 0, 0.62);
      }
      if (opt.onTime) opt.onTime(Math.max(pos, Math.min(end, now())));
      if (now() >= end + 0.5) { r.stopped = true; run = null; clearInterval(r.timer); if (opt.onEnd) opt.onEnd(); }
    }
    r.timer = setInterval(pump, 25); r.end = opt.onEnd; pump();
  };
  S.stop = () => { if (run) { const r = run; r.stopped = true; clearInterval(r.timer); run = null; hush(); if (r.end) r.end(); } };
  S.playing = () => !!run;
  S.setVolume = x => { S.volume = x; if (master) master.gain.value = x; };
  S.context = () => ctx;
  S.output = () => master;
  S.tempo = 72;
  root.Sound = S;
})(this);
