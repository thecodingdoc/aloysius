/* Changes to one voice. Every function takes a list of events and returns a new one.
 * In species 1 to 4 the rhythm is laid out in advance and only pitches change ("fixed").
 * In fifth species and free writing a note takes the length it is given. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory(require('./theory.js')); else root.Edit = factory(root.Theory);
})(this, function (T) {
  'use strict';
  const M = T.MEASURE;
  const gap = (d, tie) => (tie ? { p: null, d, tie: true } : { p: null, d });

  /** An empty line in the rhythm of a species. */
  function blank(species, measures) {
    const out = [], body = measures - 1;
    for (let m = 0; m < body; m++) {
      if (species === 2) out.push(m ? gap(4) : { p: 'r', d: 4 }, gap(4));
      else if (species === 3) out.push(gap(2), gap(2), gap(2), gap(2));
      else if (species === 4) out.push(m ? gap(4) : { p: 'r', d: 4 }, gap(4, m < body - 1));
      else if (species === 5 && m === 0) out.push({ p: 'r', d: 4 }, gap(4));
      else out.push(gap(8));
    }
    out.push(gap(8));
    return out;
  }
  const fixed = species => species >= 1 && species <= 4;

  function indexAt(ev, t) { let s = 0; for (let i = 0; i < ev.length; i++) { if (t < s + ev[i].d) return i; s += ev[i].d; } return ev.length - 1; }
  const startOf = (ev, i) => { let s = 0; for (let k = 0; k < i; k++) s += ev[k].d; return s; };

  /** First and last event of the tied group that holds event i. */
  function group(ev, i) {
    let a = i, b = i;
    while (a > 0 && ev[a - 1].tie && ev[a - 1].p === ev[i].p && ev[i].p !== 'r') a--;
    while (ev[b].tie && ev[b + 1] && ev[b + 1].p === ev[i].p) b++;
    return [a, b];
  }
  /** What is at time t: { start, d, p, i, a, b }. */
  function slot(ev, t) {
    const i = indexAt(ev, t), [a, b] = group(ev, i), start = startOf(ev, a);
    return { i, a, b, p: ev[i].p, start, d: ev.slice(a, b + 1).reduce((s, e) => s + e.d, 0), own: startOf(ev, i), ownD: ev[i].d };
  }

  /** Cut a stretch into note values that respect the beats. */
  function cut(at, d, isGap) {
    const out = [];
    while (d > 0) {
      const o = at % M, room = M - o;
      let x = [8, 6, 4, 3, 2, 1].find(q => q <= d && q <= room && (o === 0 || (o % 4 === 0 && q <= 4) || (o === 2 && q <= 6 && !isGap) || (o % 2 === 0 && q <= 3) || q === 1));
      if (isGap) x = o % 2 ? 1 : o % 4 ? Math.min(d, 2) : Math.min(d, room, d >= 8 && o === 0 ? 8 : 4);
      if (isGap && x === 3) x = 2;
      out.push(x); at += x; d -= x;
    }
    return out;
  }
  function spans(ev) {
    const out = []; let t = 0;
    ev.forEach((e, i) => {
      const back = out[out.length - 1], prev = ev[i - 1];
      if (back && prev.tie && e.p && e.p !== 'r' && prev.p === e.p) back.e += e.d;
      else if (back && e.p === null && back.p === null) back.e += e.d;
      else out.push({ s: t, e: t + e.d, p: e.p });
      t += e.d;
    });
    return out;
  }
  function build(list) {
    const out = [];
    list.forEach(z => { const c = cut(z.s, z.e - z.s, z.p === null); let t = z.s; c.forEach((d, i) => { out.push(z.p && z.p !== 'r' && i < c.length - 1 ? { p: z.p, d, tie: true } : { p: z.p, d }); t += d; }); });
    return out;
  }
  function overwrite(ev, t, p, d) {
    const total = T.length(ev), end = Math.min(total, t + d), out = [];
    for (const z of spans(ev)) {
      if (z.s < t) out.push({ s: z.s, e: Math.min(z.e, t), p: z.p });
      if (z.s <= t && t < z.e) out.push({ s: t, e: end, p });
      if (z.e > end) out.push({ s: Math.max(z.s, end), e: z.e, p: z.s >= end ? z.p : null });
    }
    // Join neighboring gaps before cutting them up again.
    const merged = [];
    out.forEach(z => { const b = merged[merged.length - 1]; if (b && b.p === null && z.p === null) b.e = z.e; else merged.push(z); });
    return build(merged);
  }

  /** Put pitch p (or "r", or null to clear) at time t. Returns { events, next }. */
  function put(ev, t, p, d, species) {
    if (!fixed(species)) {
      if (p === null) { const z = slot(ev, t); return { events: overwrite(ev, z.start, null, z.d), next: z.start }; }
      return { events: overwrite(ev, t, p, d), next: Math.min(t + d, T.length(ev) - 1) };
    }
    const out = ev.map(e => ({ ...e })), i = indexAt(out, t);
    let [a, b] = group(out, i);
    if (p !== null && out[i].p !== null && i > a && out[i].p !== p) { delete out[i - 1].tie; a = i; }
    if (p === 'r') { out[i].p = 'r'; delete out[i].tie; b = i; } else for (let k = a; k <= b; k++) out[k].p = p;
    const after = startOf(out, b) + out[b].d;
    return { events: out, next: p === null ? startOf(out, a) : Math.min(after, T.length(out) - 1) };
  }

  /** Give the note at t another length (fifth species and free writing). */
  function resize(ev, t, d) {
    const z = slot(ev, t);
    return z.p === null ? ev : overwrite(overwrite(ev, z.start, null, z.d), z.start, z.p, d);
  }

  /** Tie the note at t to the next one, or undo the tie. */
  function toggleTie(ev, t, species, d) {
    const out = ev.map(e => ({ ...e })), z = slot(out, t);
    if (!z.p || z.p === 'r') return ev;
    if (fixed(species)) {
      const i = z.i > z.a && !out[z.i].tie ? z.i - 1 : z.i;                // standing on the held half of a tie
      if (out[i].tie) { delete out[i].tie; if (out[i + 1]) for (let k = i + 1, [, b] = group(out, i + 1); k <= b; k++) out[k].p = null; }
      else if (out[i + 1] && out[i + 1].d + startOf(out, i + 1) < T.length(out)) { out[i].tie = true; out[i + 1].p = out[i].p; if (out[i + 1].tie && out[i + 2]) delete out[i + 1].tie; }
      return out;
    }
    const end = z.start + z.d, next = out[z.b + 1];
    if (!next) return ev;
    if (z.b > z.a) return overwrite(ev, startOf(out, z.b), null, out[z.b].d); // drop the held part
    return overwrite(ev, z.start, z.p, z.d + (next.p === null ? Math.min(d || 2, 4) : next.d));
  }

  /** Move the note at t by white notes, or by a sharp or flat. */
  function shift(ev, t, steps, alter, species) {
    const z = slot(ev, t);
    if (!z.p || z.p === 'r') return ev;
    const p = T.pitch(z.p);
    let q;
    if (steps) q = T.spell(p.d + steps, 0);
    else { const a = p.a + alter; if (Math.abs(a) > 1) return ev; q = T.spell(p.d, a); }
    if (T.pitch(q).m < 28 || T.pitch(q).m > 96) return ev;
    return ev.map((e, k) => (k >= z.a && k <= z.b ? { ...e, p: q } : e));
  }
  const setPitch = (ev, t, q) => { const z = slot(ev, t); return ev.map((e, k) => (k >= z.a && k <= z.b ? { ...e, p: q } : e)); };

  return { blank, fixed, slot, put, resize, toggleTie, shift, setPitch, indexAt, startOf, overwrite };
});
