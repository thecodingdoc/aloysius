/* Random cantus firmi. Rules first, then a few matters of taste. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory(require('./theory.js')); else root.Cantus = factory(root.Theory);
})(this, function (T) {
  'use strict';
  // Where Fux writes each cantus. He also uses F an octave higher.
  const FINALS = { D: 'D4', E: 'E4', F: 'F4', G: 'G3', A: 'A3', C: 'C4' };
  const WEIGHTS = [[1, 12], [2, 4], [3, 2], [4, 1.5], [5, 0.4], [7, 0.3]];
  const UP = new Set([1, 2, 3, 4, 5, 7, 8, 12]), DOWN = new Set([1, 2, 3, 4, 5, 7, 12]);
  const semis = d => T.pitch(T.spell(d, 0)).m;
  const moveOk = (a, b) => { const s = semis(b) - semis(a); return s > 0 ? UP.has(s) : DOWN.has(-s); };
  const pc = d => ((semis(d) % 12) + 12) % 12;
  function triad(a, b, c) {
    const p = [...new Set([pc(a), pc(b), pc(c)])].sort((x, y) => x - y).join();
    return [pc(a), pc(b), pc(c)].some(r => [[0, 4, 7], [0, 3, 7]].some(t => t.map(i => (r + i) % 12).sort((x, y) => x - y).join() === p));
  }

  /** The rules a cantus breaks, as [{ text, at: [note numbers] }]. Empty when it is acceptable. */
  function problems(cf) {
    const bad = [], n = cf.length, mv = cf.slice(1).map((x, i) => x - cf[i]), top = Math.max(...cf), low = Math.min(...cf);
    const say = (text, ...at) => bad.push({ text, at });
    if (cf[0] !== cf[n - 1]) say('It should end on the note it began with, the final.', n - 1);
    if (mv[n - 2] !== -1) say('Reach the last note by step from above.', n - 2, n - 1);
    for (let i = 0; i + 1 < n; i++) if (!moveOk(cf[i], cf[i + 1])) say(mv[i] ? 'This interval is hard to sing in a cantus.' : 'A cantus does not repeat a note straight away.', i, i + 1);
    if (top - low > 7) say('It spans more than an octave.', cf.indexOf(top), cf.indexOf(low));
    const peaks = cf.map((x, i) => i).filter(i => cf[i] === top);
    if (peaks.length > 1) say('The highest note should come only once.', ...peaks);
    for (let i = 0; i + 1 < mv.length; i++) if (mv[i] * mv[i + 1] > 0) {
      if (Math.abs(mv[i]) > 1 && Math.abs(mv[i + 1]) > 1) { if (!triad(cf[i], cf[i + 1], cf[i + 2])) say('Two leaps in one direction should spell a chord.', i, i + 1, i + 2); }
      else if (Math.abs(mv[i]) >= 3) say('After a leap of a fourth or more, turn back.', i, i + 1, i + 2);
    }
    const turn = [0];
    for (let i = 0; i + 1 < mv.length; i++) if (mv[i] * mv[i + 1] < 0) turn.push(i + 1);
    turn.push(n - 1);
    for (let i = 1; i < turn.length; i++) if (Math.abs(semis(cf[turn[i]]) - semis(cf[turn[i - 1]])) === 6) say('This run outlines a tritone.', ...cf.map((x, k) => k).slice(turn[i - 1], turn[i] + 1));
    return bad;
  }
  function shapely(cf) {
    const n = cf.length, mv = cf.slice(1).map((x, i) => x - cf[i]), top = Math.max(...cf);
    const leaps = mv.filter(m => Math.abs(m) > 1).length;
    let run = 1, longest = 1;
    for (let i = 0; i + 1 < mv.length; i++) { run = mv[i] * mv[i + 1] > 0 ? run + 1 : 1; longest = Math.max(longest, run); }
    const at = cf.indexOf(top);
    for (const k of [2, 3]) for (let i = 0; i + 2 * k <= n; i++) if (cf.slice(i, i + k).join() === cf.slice(i + k, i + 2 * k).join()) return false;
    return leaps >= 2 && leaps <= mv.length / 2 && mv.filter(m => Math.abs(m) >= 3).length <= 2 &&
      top - Math.min(...cf) >= 4 && longest <= 5 && at >= 2 && at <= n - 3 &&
      Math.max(...cf.map(x => cf.filter(y => y === x).length)) <= Math.max(3, Math.floor(n / 3));
  }
  /** -> ["D4", "F4", ...] */
  function generate(mode, length, rnd) {
    rnd = rnd || Math.random;
    const f = T.pitch(FINALS[mode]).d;
    for (;;) {
      const cf = [f];
      while (cf.length < length - 2) {
        const x = cf[cf.length - 1], opts = [];
        WEIGHTS.forEach(([d, w]) => [1, -1].forEach(s => { const y = x + s * d; if (moveOk(x, y) && Math.abs(y - f) <= 7) opts.push([y, w]); }));
        let r = rnd() * opts.reduce((s, o) => s + o[1], 0);
        cf.push((opts.find(o => (r -= o[1]) < 0) || opts[0])[0]);
      }
      cf.push(f + 1, f);
      if (!problems(cf).length && shapely(cf)) return cf.map(d => T.spell(d, 0));
    }
  }
  return { FINALS, generate, problems, shapely };
});
