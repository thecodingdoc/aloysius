/* Writes an example answer: lays out a rhythm, then searches for pitches the checker accepts.
 * Used for cantus firmi that Fux never set. The search keeps the best few dozen openings and
 * extends them note by note, so it is quick but its lines are correct rather than inspired. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory(require('./theory.js'), require('./rules.js'));
  else root.Solver = factory(root.Theory, root.Rules);
})(this, function (T, R) {
  'use strict';
  const M = T.MEASURE;
  // Measure rhythms from Fux's fifth-species exercises, with how often he uses each.
  // [starts tied, rhythm, weight]; a trailing ~ ties into the next measure.
  const FLORID = [[0, '2 2 4~', 22], [1, '2 2 4~', 22], [1, '2 2 2 2', 10], [1, '4 2 2', 8], [0, '4 4~', 7], [0, '2 2 2 2', 6],
    [1, '2 1 1 4~', 5], [1, '2 1 1 2 2', 5], [0, '4 2 2', 4], [1, '4 4~', 3]];
  const read = s => s.split(' ').map(x => ({ p: null, d: parseInt(x, 10), ...(x.endsWith('~') ? { tie: true } : {}) }));

  /** Empty events in the rhythm of a species. */
  function rhythm(species, measures, rnd, loose) {
    const out = [], body = measures - 1;
    if (species === 1) for (let i = 0; i < body; i++) out.push(...read('8'));
    if (species === 2) { out.push({ p: 'r', d: 4 }, { p: null, d: 4 }); for (let i = 1; i < body; i++) out.push(...read('4 4')); }
    if (species === 3) for (let i = 0; i < body; i++) out.push(...read('2 2 2 2'));
    if (species === 4) { out.push({ p: 'r', d: 4 }, { p: null, d: 4, tie: true }); for (let i = 1; i < body; i++) out.push(...read(i < body - 1 ? '4 4~' : '4 4')); }
    if (species === 5) {
      out.push({ p: 'r', d: 4 }, { p: null, d: 4, tie: true });
      let tied = 1, was = '';
      for (let i = 1; i < body - 1; i++) {
        let opts = FLORID.filter(f => f[0] === tied && f[1] !== was);
        if (i === body - 2) opts = opts.filter(f => f[1].endsWith('~'));       // reach the cadence with a suspension
        if (!opts.length) opts = FLORID.filter(f => f[0] === tied && f[1].endsWith('~'));
        let r = rnd() * opts.reduce((s, o) => s + o[2], 0);
        const pick = opts.find(o => (r -= o[2]) < 0) || opts[0];
        out.push(...read(pick[1])); was = pick[1]; tied = pick[1].endsWith('~') ? 1 : 0;
      }
      out.push(...read('4 4'));
    }
    // Some cantus firmi cannot be syncopated throughout, so later tries break a tie or two, as Fux does.
    if (species === 4 && loose) {
      const tied = out.filter(e => e.tie).slice(1, -1);
      for (let i = 0; i < loose && tied.length; i++) delete tied[Math.floor(rnd() * tied.length)].tie;
    }
    out.push({ p: null, d: M });
    return out;
  }

  /** Fill the gaps in one voice. Yields now and then so that a page stays responsive. */
  async function fillVoice(score, v, opt) {
    const rnd = opt.rnd, width = opt.width || 36;
    const ev = score.voices[v].events, slots = [];
    let t = 0;
    ev.forEach((e, i) => {
      if (e.p === null) {
        const back = ev[i - 1];
        if (back && back.tie && slots.length) slots[slots.length - 1].ev.push(i); else slots.push({ t, ev: [i] });
      }
      t += e.d;
    });
    const last = t - M, cf = score.voices.findIndex(x => x.role === 'cantus');
    const cp = T.notes(score.voices[cf].events, cf).map(n => n.p.d);
    const mid = (Math.max(...cp) + Math.min(...cp)) / 2 + [0, 0, 5, 4.5, 3.5][Math.min(4, score.voices.length)] * (cf - v) - (v === score.voices.length - 1 && score.voices.length > 2 ? 1 : 0);
    const lead = (T.LETTERS.indexOf(score.final) + 6) % 7, raised = 'DGA'.includes(score.final);
    const lvl = Object.assign({}, R.PRESETS.later, { climax: 'off', manyParallel: 'caution', harmony: 'caution', florid: 'off', cadence: 'error', neighbor: 'caution', hiddenMany: 'off' });

    let beam = [{ ps: [], cost: 0 }], tick = Date.now();
    for (let s = 0; s < slots.length; s++) {
      const slot = slots[s], grown = [];
      for (const b of beam) {
        const x = b.ps.length ? T.pitch(b.ps[b.ps.length - 1]) : null;
        const from = x ? x.d - 7 : Math.ceil(mid - 5), to = x ? x.d + 7 : Math.floor(mid + 5);
        for (let d = from; d <= to; d++) {
          if (Math.abs(d - mid) > 6) continue;
          const alts = raised && d % 7 === lead && slot.t >= last - M ? [1, 0] : d % 7 === 6 && 'DF'.includes(score.final) ? [0, -1] : [0];
          for (const a of alts) {
            const p = T.pitch(T.spell(d, a));
            const jump = x ? Math.abs(d - x.d) : 0;
            if (x && jump === 6) continue;
            const ps = b.ps.concat(p.s);
            const trial = ev.map(e => ({ ...e }));
            ps.forEach((q, i) => slots[i].ev.forEach(j => { trial[j].p = q; }));
            const voices = score.voices.slice(); voices[v] = { ...voices[v], events: trial };
            const res = R.check({ ...score, voices }, lvl);
            if (res.issues.some(i => i.level === 'error')) continue;
            let c = res.issues.reduce((q, i) => q + (['passing', 'downbeat', 'suspension', 'beats'].includes(i.rule) ? 4 : 1.6), 0);
            const over = x ? b.move + [0.8, 0, 0.5, 1, 1.4, 3, 9, 3][jump] : 0;
            const bass = score.voices.map((o, i) => (i === v ? null : at(o.events, slot.t))).filter(Boolean);
            let flat = b.flat || 0;
            bass.forEach(o => { const iv = T.interval(o, p); if (iv.g === 0) flat += 2; else if (T.isPerfect(iv) && slot.t && slot.t < last) flat += 0.5; });
            c += over + flat + Math.abs(d - mid) * 0.08 + (a < 0 ? 1.2 : 0) + rnd() * 1.2;
            grown.push({ ps, cost: c, move: over || 0, flat });
          }
        }
        if (Date.now() - tick > 25) { await new Promise(r => setTimeout(r, 0)); tick = Date.now(); if (opt.cancelled && opt.cancelled()) return false; if (opt.progress) opt.progress(s / slots.length); }
      }
      if (!grown.length) return false;
      // Keep the cheapest, but not only variations on one ending.
      grown.sort((a, b) => a.cost - b.cost);
      const tails = {}; beam = [];
      for (const g of grown) {
        const k = g.ps.slice(-2).join();
        if ((tails[k] = (tails[k] || 0) + 1) <= 3) beam.push(g);
        if (beam.length >= width) break;
      }
    }
    beam[0].ps.forEach((q, i) => slots[i].ev.forEach(j => { ev[j].p = q; }));
    return true;
  }
  function at(events, t) {
    let s = 0;
    for (const e of events) { if (t < s + e.d) return e.p && e.p !== 'r' ? T.pitch(e.p) : null; s += e.d; }
    return null;
  }

  /** score: the cantus in place, other voices with a species. Returns a filled copy, or null. */
  async function solve(score, opt) {
    opt = Object.assign({ rnd: Math.random, tries: 8 }, opt);
    const N = score.voices.length, cf = score.voices.findIndex(x => x.role === 'cantus');
    const measures = T.length(score.voices[cf].events) / M;
    for (let k = 0; k < opt.tries; k++) {
      const out = { ...score, voices: score.voices.map(x => ({ ...x, events: x.role === 'cantus' ? x.events : rhythm(x.species || 1, measures, opt.rnd, Math.max(0, k - 1)) })) };
      // Lowest voice first, then the whole-note voices, then the moving one.
      const order = out.voices.map((_, i) => i).filter(i => i !== cf).sort((a, b) => (b === N - 1) - (a === N - 1) || out.voices[a].species - out.voices[b].species);
      let good = true;
      for (const v of order) { good = await fillVoice(out, v, { ...opt, width: (opt.width || 36) + k * 12 }); if (!good) break; }
      if (good) return out;
      if (opt.cancelled && opt.cancelled()) return null;
    }
    return null;
  }
  return { solve, rhythm };
});
