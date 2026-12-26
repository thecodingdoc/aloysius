/* Pitches, intervals, modes and the note list used by everything else.
 *
 * A score is plain data, so it can be saved as JSON:
 *   { title, final, voices: [ { role, species, clef, events } ] }
 *   role    "cantus" or "counterpoint"
 *   species 1-5, or 0 for free writing (ignored for a cantus)
 *   events  [ { p, d, tie } ]   p: "C#4", "r" for a rest, null for a gap still to fill
 *                               d: length in eighths; tie: held into the next event
 * Voices run from the top down. Every measure is 2/2, so it lasts 8 eighths.
 */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory(); else root.Theory = factory();
})(this, function () {
  'use strict';
  const MEASURE = 8;
  const LETTERS = 'CDEFGAB';
  const BASE = [0, 2, 4, 5, 7, 9, 11];
  const ACC = { '': 0, '#': 1, 'b': -1 };
  const MODES = { D: 'Dorian', E: 'Phrygian', F: 'Lydian', G: 'Mixolydian', A: 'Aeolian', C: 'Ionian' };
  const SPECIES = ['Free', 'First species', 'Second species', 'Third species', 'Fourth species', 'Fifth species'];
  const SPECIES_HINT = ['any rhythm', 'note against note', 'two notes against one', 'four notes against one',
    'tied across the bar', 'florid, all mixed'];

  const cache = new Map();
  /** "C#4" -> { d: white-note number, a: alteration, m: MIDI number, s: "C#4" } */
  function pitch(s) {
    let p = cache.get(s);
    if (!p) {
      const m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
      if (!m) throw new Error('Not a pitch: ' + s);
      const l = LETTERS.indexOf(m[1]), o = +m[3], a = ACC[m[2]];
      p = Object.freeze({ d: 7 * o + l, a, m: 12 * (o + 1) + BASE[l] + a, s });
      cache.set(s, p);
    }
    return p;
  }
  /** White-note number plus alteration -> "C#4" */
  function spell(d, a) {
    return LETTERS[((d % 7) + 7) % 7] + (a > 0 ? '#' : a < 0 ? 'b' : '') + Math.floor(d / 7);
  }
  const pretty = s => s.replace('#', '♯').replace('b', '♭').replace(/-?\d+$/, '');

  /** Interval between two pitches, whichever way up they are. */
  function interval(x, y) {
    let lo = x, hi = y;
    if (hi.d < lo.d || (hi.d === lo.d && hi.m < lo.m)) { lo = y; hi = x; }
    const g = hi.d - lo.d, s = hi.m - lo.m, k = g % 7;
    const diff = s - (12 * Math.floor(g / 7) + BASE[k]);
    const perfect = k === 0 || k === 3 || k === 4;
    const q = perfect ? (diff === 0 ? 'P' : diff > 0 ? 'A' : 'd')
      : diff === 0 ? 'M' : diff === -1 ? 'm' : diff > 0 ? 'A' : 'd';
    return { g, s, k, q, num: g + 1, name: q + (g + 1) };
  }
  const QUAL = { P: 'perfect', M: 'major', m: 'minor', A: 'augmented', d: 'diminished' };
  const NUMS = ['unison', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'octave', 'ninth', 'tenth',
    'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth'];
  function intervalName(iv) {
    const n = NUMS[iv.g] || NUMS[(iv.g - 1) % 7 + 1] + ', wide';
    if (iv.q === 'P' && iv.k === 0) return n;
    return QUAL[iv.q] + ' ' + n;
  }
  const isPerfect = iv => iv.q === 'P' && (iv.k === 0 || iv.k === 4);
  const isImperfect = iv => (iv.q === 'M' || iv.q === 'm') && (iv.k === 2 || iv.k === 5);
  /** Consonant when one of the two is the lowest voice. */
  const isConsonant = iv => isPerfect(iv) || isImperfect(iv);
  /** Between two upper voices a fourth or a tritone is no dissonance. */
  const isConsonantAbove = iv => isConsonant(iv) || iv.k === 3 && iv.q !== 'd' || iv.k === 4 && iv.q !== 'A';

  const length = events => events.reduce((s, e) => s + e.d, 0);

  /** Join tied events into sounding notes. Rests and gaps leave holes. */
  function notes(events, v) {
    const out = [];
    let t = 0, open = null;
    events.forEach((e, i) => {
      if (e.p && e.p !== 'r') {
        if (open && open.p.s === e.p) { open.end = t + e.d; open.ev.push(i); }
        else { open = { v, p: pitch(e.p), start: t, end: t + e.d, ev: [i] }; out.push(open); }
        if (!e.tie) open = null;
      } else open = null;
      t += e.d;
    });
    out.forEach((n, i) => { n.i = i; });
    return out;
  }

  /** "A4/8 r/4 A4/4~" -> events */
  function parse(text) {
    return text.trim().split(/\s+/).map(tok => {
      const m = /^([^/]+)\/(\d+)(~?)$/.exec(tok);
      const e = { p: m[1] === '-' ? null : m[1], d: +m[2] };
      if (m[3]) e.tie = true;
      return e;
    });
  }
  const format = events => events.map(e => `${e.p || '-'}/${e.d}${e.tie ? '~' : ''}`).join(' ');

  return { MEASURE, LETTERS, MODES, SPECIES, SPECIES_HINT, pitch, spell, pretty, interval, intervalName, isPerfect,
    isImperfect, isConsonant, isConsonantAbove, length, notes, parse, format };
});
