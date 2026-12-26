/* The counterpoint checker.
 *
 *   Rules.check(score, levels) -> { issues, missing, complete }
 *
 * issues:  [ { rule, level, v, u, t, notes: [ {v, ev} ], text } ]
 * levels:  { ruleId: "error" | "caution" | "off" }, see PRESETS
 *
 * CATALOG describes every rule for the Rules panel. "fux" marks rules taken from Gradus
 * ad Parnassum; the others are habits of later teachers.
 */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory(require('./theory.js'));
  else root.Rules = factory(root.Theory);
})(this, function (T) {
  'use strict';
  const M = T.MEASURE;

  const CATALOG = [
    { group: 'Beginning and ending', rules: [
      { id: 'start', fux: 1, name: 'Begin on a perfect consonance', why: 'The opening should sound settled: a unison, fifth or octave. If your voice is the lowest it must begin on the final, or the mode is unclear.' },
      { id: 'end', fux: 1, name: 'End on the final', why: 'Two voices close on a unison or octave. With more voices the lowest takes the final, and the others may add its fifth or major third.' },
      { id: 'cadence', fux: 1, name: 'Close with a proper cadence', why: 'In two voices the last step is a major sixth opening to the octave (cantus below), or a minor third closing to the unison (cantus above). In D, G and A that means raising the leading note.' },
      { id: 'doubleLead', fux: 0, name: 'Do not double the leading note', why: 'Two voices on the raised seventh would both have to move to the final, in octaves.' },
    ] },
    { group: 'How two voices move', rules: [
      { id: 'parallel', fux: 1, name: 'No parallel fifths or octaves', why: 'Two voices moving together from one perfect consonance to another of the same size stop sounding like two voices.' },
      { id: 'antiparallel', fux: 0, name: 'No fifths or octaves by contrary motion', why: 'Going from a fifth to a twelfth, or a unison to an octave, is the same pair of notes in a different register.' },
      { id: 'beats', fux: 1, name: 'No fifths or octaves from bar to bar', why: 'When two downbeats in a row are fifths or octaves, one short note between them does not hide it. A skip of a fourth or more does.' },
      { id: 'hidden', fux: 1, name: 'No direct motion to a fifth or octave', why: 'Reach a perfect consonance by contrary or oblique motion. This is the central rule of first species.' },
      { id: 'hiddenMany', fux: 1, name: 'Direct fifths and octaves in three or more voices', why: 'The same rule holds with more voices, but Fux allows many exceptions. Only the outer voices, where it is easiest to hear, are checked.' },
      { id: 'unison', fux: 1, name: 'No unison inside the exercise', why: 'With only two voices, a unison on a downbeat makes one of them vanish. Keep it for the first and last measures.' },
      { id: 'crossing', fux: 0, name: 'Voices should not cross', why: 'Crossing is allowed when a line needs it, and Fux does it himself, but it makes the parts harder to follow.' },
      { id: 'spacing', fux: 0, name: 'Keep the voices within reach', why: 'Upper neighbors more than an octave apart, or two voices more than a twelfth apart, stop blending.' },
      { id: 'manyParallel', fux: 0, name: 'No long chains of thirds or sixths', why: 'After four in a row the second voice is only shadowing the first.' },
      { id: 'bothLeap', fux: 0, name: 'Voices should not leap together', why: 'Two leaps of a fourth or more in the same direction weaken both lines.' },
    ] },
    { group: 'Consonance and dissonance', rules: [
      { id: 'downbeat', fux: 1, name: 'The downbeat is consonant', why: 'Only a tied note, a suspension, may be dissonant on the first beat.' },
      { id: 'passing', fux: 1, name: 'Dissonance off the beat moves by step', why: 'A dissonant note between the beats must fill in a third: enter by step and leave by step in the same direction.' },
      { id: 'neighbor', fux: 0, name: 'Dissonant neighbor notes', why: 'Stepping to a dissonance and straight back is common in later practice. Fux keeps it almost entirely to the eighths that decorate a suspension.' },
      { id: 'thirdQuarter', fux: 0, name: 'Dissonance on the third quarter', why: 'Fux allows a passing dissonance here when the second and fourth quarters are consonant. It is a strong place for it, so use it sparingly.' },
      { id: 'suspension', fux: 1, name: 'Suspensions resolve down by step', why: 'Prepare the note as a consonance, hold it over the bar, then step down to a consonance. The exception is a bass that stays on one note: over it, Fux allows dissonant preparations too.' },
      { id: 'badSuspension', fux: 1, name: 'No suspension resolving to an octave from below', why: 'When the lower voice is held as a seventh (or a second) and falls to an octave (or a unison), the resolution sounds empty.' },
      { id: 'suspensionChain', fux: 1, name: 'No chain of ninths resolving to octaves', why: 'A suspension only delays a note. Take the delay away from 9-8, 9-8 and parallel octaves are left.' },
      { id: 'fourth', fux: 0, name: 'Fourth above the bass', why: 'Against the lowest voice a fourth counts as a dissonance, even though it is a perfect interval.' },
      { id: 'harmony', fux: 1, name: 'Use a full harmony on the downbeat', why: 'In three or more voices, aim for the third plus a fifth or sixth above the bass in every measure, unless a better line prevents it.' },
      { id: 'crossRelation', fux: 0, name: 'No cross relation', why: 'A natural note in one voice right beside its sharp or flat in another sounds like a mistake.' },
    ] },
    { group: 'Your melody', rules: [
      { id: 'leap', fux: 1, name: 'Sing only good intervals', why: 'Steps, thirds, perfect fourths and fifths, the minor sixth upwards, and the octave. No sevenths, tritones or major sixths.' },
      { id: 'chromatic', fux: 1, name: 'No chromatic steps', why: 'Do not move from a note to its own sharp or flat, as from F to F sharp.' },
      { id: 'tritone', fux: 1, name: 'Do not outline a tritone', why: 'A run whose lowest and highest notes form a tritone, such as F-G-A-B, sounds as harsh as the leap.' },
      { id: 'accidental', fux: 1, name: 'Use accidentals only where needed', why: 'B flat softens a tritone, and F, C or G sharp serves as a leading note at the close. Others disturb the mode.' },
      { id: 'recover', fux: 0, name: 'Turn back after a wide leap', why: 'After a leap of a sixth or octave, move the other way, preferably by step.' },
      { id: 'twoLeaps', fux: 0, name: 'Two leaps should spell a chord', why: 'Two leaps in one direction should outline a triad and stay within an octave.' },
      { id: 'repeat', fux: 1, name: 'Do not repeat notes', why: 'In first species a note may be repeated now and then. In the faster species the line must keep moving.' },
      { id: 'range', fux: 1, name: 'Keep a singable range', why: 'A line that spans more than a tenth no longer fits one voice or one staff.' },
      { id: 'climax', fux: 0, name: 'One high point', why: 'A line has more shape when its highest note comes only once.' },
      { id: 'pattern', fux: 0, name: 'Avoid repeating a figure', why: 'Repeating the same few notes straight away makes the line sound stuck.' },
    ] },
    { group: 'Rhythm of the species', rules: [
      { id: 'rhythm', fux: 1, name: 'Keep to the rhythm of the species', why: 'First: whole notes. Second: halves. Third: quarters. Fourth: halves tied over the bar. The last measure is always one whole note.' },
      { id: 'ties', fux: 1, name: 'Tie whenever you can in fourth species', why: 'Break the tie only when it forces a mistake.' },
      { id: 'eighths', fux: 1, name: 'Eighths come in pairs, by step', why: 'At most two eighths together, on the second or fourth quarter of the measure, moving by step.' },
      { id: 'stall', fux: 1, name: 'Do not stop after two quarters', why: 'Two quarters followed by a half note in the same measure halt the motion, unless the half note is tied into the next measure.' },
      { id: 'florid', fux: 0, name: 'Mix the note values', why: 'Fifth species should not settle into one of the simpler species for long. Vary the rhythm every measure or two.' },
    ] },
  ];
  const INFO = {};
  CATALOG.forEach(g => g.rules.forEach(r => { INFO[r.id] = r; }));

  const strict = { };
  Object.keys(INFO).forEach(id => { strict[id] = 'error'; });
  Object.assign(strict, {
    antiparallel: 'caution', hiddenMany: 'caution', crossing: 'caution', spacing: 'off', manyParallel: 'off', bothLeap: 'off',
    doubleLead: 'caution', neighbor: 'caution', thirdQuarter: 'off', harmony: 'off', crossRelation: 'caution', tritone: 'caution',
    accidental: 'caution', recover: 'off', twoLeaps: 'off', range: 'caution', climax: 'off', pattern: 'off',
    ties: 'caution', stall: 'caution', florid: 'off',
  });
  const later = Object.assign({}, strict, {
    antiparallel: 'error', spacing: 'caution', manyParallel: 'caution', bothLeap: 'caution', neighbor: 'off',
    recover: 'caution', twoLeaps: 'caution', climax: 'caution', pattern: 'caution', florid: 'caution', harmony: 'caution',
    tritone: 'error', thirdQuarter: 'caution',
  });
  const free = Object.assign({}, later, {
    start: 'off', end: 'off', cadence: 'off', unison: 'caution', hidden: 'caution', hiddenMany: 'off', beats: 'caution',
    neighbor: 'off', thirdQuarter: 'off', downbeat: 'error', accidental: 'off', rhythm: 'off', ties: 'off', stall: 'off',
    florid: 'off', repeat: 'off', eighths: 'off', leap: 'caution', climax: 'off', harmony: 'off', chromatic: 'caution',
  });
  const PRESETS = { fux: strict, later, free };

  const low = s => T.pretty(s);
  const step = (a, b) => Math.abs(a.p.d - b.p.d) === 1;
  const dir = (a, b) => Math.sign(b.p.d - a.p.d || b.p.m - a.p.m);

  function check(score, levels) {
    levels = levels || strict;
    const issues = [], seen = new Set();
    const V = score.voices, N = V.length;
    const end = Math.max(...V.map(v => T.length(v.events)));
    const last = end - M;                                 // start of the final measure
    const lines = V.map((v, i) => T.notes(v.events, i));
    const isCantus = V.map(v => v.role === 'cantus');
    const many = N > 2;

    // "soft" softens an error to a caution, for cases where Fux himself bends the rule.
    function add(rule, t, notes, text, soft) {
      let level = levels[rule] || 'error';
      if (level === 'off') return;
      if (soft && level === 'error') level = 'caution';
      const key = rule + '|' + t + '|' + notes.map(n => n.v + ':' + n.ev[0]).sort().join(',');
      if (seen.has(key)) return;
      seen.add(key);
      issues.push({ rule, level, t, text, v: notes[0].v, notes: notes.map(n => ({ v: n.v, ev: n.ev.slice() })) });
    }

    // Look-up of the note sounding in a voice at a moment.
    const grid = lines.map(line => {
      const g = new Array(end).fill(null);
      line.forEach(n => { for (let t = n.start; t < n.end; t++) g[t] = n; });
      return g;
    });
    const prev = n => { const p = lines[n.v][n.i - 1]; return p && p.end === n.start ? p : null; };
    const next = n => { const q = lines[n.v][n.i + 1]; return q && q.start === n.end ? q : null; };
    const attacks = [...new Set(lines.flatMap(l => l.map(n => n.start)))].sort((a, b) => a - b);
    const bassAt = t => {
      let b = null;
      for (let v = 0; v < N; v++) { const n = grid[v][t]; if (n && (!b || n.p.m < b.p.m)) b = n; }
      return b;
    };
    const full = t => { for (let v = 0; v < N; v++) if (!grid[v][t]) return false; return true; };
    const consonantAt = (n, k, t) => {
      const iv = T.interval(n.p, k.p);
      if (!many) return T.isConsonant(iv);
      const b = bassAt(t);
      return n === b || k === b || n.p.m === b.p.m || k.p.m === b.p.m ? T.isConsonant(iv) : T.isConsonantAbove(iv);
    };

    const ctx = { score, V, N, M, end, last, lines, grid, isCantus, many, add, prev, next, attacks, bassAt, full, consonantAt };
    for (let v = 0; v < N; v++) if (!isCantus[v]) { melody(ctx, v); rhythm(ctx, v); }
    dissonance(ctx);
    for (let v = 0; v < N; v++) for (let u = v + 1; u < N; u++) if (!(isCantus[v] && isCantus[u])) motion(ctx, v, u);
    edges(ctx);
    if (many) harmony(ctx);

    let missing = 0;
    V.forEach(v => v.events.forEach(e => { if (e.p === null) missing++; }));
    const rank = { error: 0, caution: 1 };
    issues.sort((a, b) => a.t - b.t || rank[a.level] - rank[b.level]);
    return { issues, missing, complete: missing === 0, clean: missing === 0 && !issues.some(i => i.level === 'error') };
  }

  /* ---- One line on its own ---- */
  function melody(c, v) {
    const { lines, add, V } = c, line = lines[v], sp = V[v].species;
    for (const n of line) {
      const q = c.next(n);
      if (n.p.a) {
        const flat = n.p.a < 0 && n.p.d % 7 === 6;
        const lead = n.p.a > 0 && [0, 3, 4].includes(n.p.d % 7) && (n.start >= c.last - c.M || (q && q.p.d === n.p.d + 1 && T.LETTERS[q.p.d % 7] === c.score.final));
        const picardy = c.score.final === 'E' && n.p.a > 0 && n.p.d % 7 === 4 && n.start < c.M;
        if (!flat && !lead && !picardy) add('accidental', n.start, [n], `${low(n.p.s)} is outside the mode here.`);
      }
      if (!q) continue;
      const iv = T.interval(n.p, q.p), up = q.p.m > n.p.m;
      if (iv.g === 0 && iv.s === 0) {
        const p = c.prev(n);
        // In florid writing a quarter may anticipate the resolution of a suspension.
        const anticipates = sp === 5 && n.end - n.start === 2 && q.start % c.M === 4;
        if (sp >= 2 && sp <= 5 && !anticipates) add('repeat', q.start, [q, n], `${low(q.p.s)} is repeated. The line should keep moving.`, sp === 5 || (c.many && q.start === c.last));
        else if (sp === 1 && p && p.p.s === n.p.s) {
          const o = c.prev(p);
          if (!c.many || (o && o.p.s === n.p.s)) add('repeat', q.start, [q, n], `${low(q.p.s)} sounds ${c.many ? 'four' : 'three'} times in a row.`, true);
        }
        continue;
      }
      if (iv.k === 0 && iv.q !== 'P' && iv.g === 0) { add('chromatic', q.start, [n, q], `${low(n.p.s)} to ${low(q.p.s)} is a chromatic step.`, c.many); continue; }
      const ok = iv.g === 1 ? iv.q === 'm' || iv.q === 'M'
        : iv.g === 2 ? iv.q === 'm' || iv.q === 'M'
        : iv.g === 3 || iv.g === 4 || iv.g === 7 ? iv.q === 'P'
        : iv.g === 5 ? iv.q === 'm' : false;
      const fallingSixth = ok && iv.g === 5 && !up;
      if (!ok) add('leap', q.start, [n, q], `The line moves ${up ? 'up' : 'down'} by ${article(T.intervalName(iv))}, ${low(n.p.s)} to ${low(q.p.s)}.`);
      if (fallingSixth) add('leap', q.start, [n, q], `The line falls a minor sixth, ${low(n.p.s)} to ${low(q.p.s)}. Fux advises it only upwards.`, true);
      const r = c.next(q);
      if (r) {
        const jv = T.interval(q.p, r.p), same = dir(n, q) === dir(q, r);
        if (iv.g >= 5 && jv.g > 0 && same) add('recover', r.start, [q, r], `After the wide leap to ${low(q.p.s)}, turn back instead of continuing ${up ? 'up' : 'down'}.`);
        if (iv.g > 1 && jv.g > 1 && same) {
          const span = T.interval(n.p, r.p);
          if (span.g > 7 || !(T.isConsonant(span) || span.k === 3 && span.q === 'P') || !triad(n, q, r)) add('twoLeaps', r.start, [n, q, r], `The two leaps ${low(n.p.s)}-${low(q.p.s)}-${low(r.p.s)} do not spell a chord.`);
        }
      }
    }
    // Runs between turning points.
    let from = 0;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], d = c.next(b);
      const broken = a.end !== b.start;
      if (broken) { from = i; continue; }
      if (!d || dir(a, b) !== dir(b, d)) {
        const iv = T.interval(line[from].p, b.p);
        if (i - from > 1 && (iv.g === 3 && iv.q === 'A' || iv.g === 4 && iv.q === 'd')) {
          add('tritone', line[from].start, line.slice(from, i + 1), `The run from ${low(line[from].p.s)} to ${low(b.p.s)} outlines a tritone.`);
        }
        from = i;
      }
    }
    if (line.length > 2) {
      let hi = line[0], lo = line[0];
      line.forEach(n => { if (n.p.m > hi.p.m) hi = n; if (n.p.m < lo.p.m) lo = n; });
      const iv = T.interval(lo.p, hi.p);
      if (iv.g > 9) add('range', Math.max(hi.start, lo.start), [hi, lo], `The line spans ${article(T.intervalName(iv))}.`);
      const tops = line.filter(n => n.p.m === hi.p.m);
      if (tops.length > 1 && V[v].events.every(e => e.p !== null)) add('climax', tops[1].start, tops, `The highest note, ${low(hi.p.s)}, comes ${tops.length} times.`);
    }
    for (let i = 0; i < line.length; i++) for (const k of [2, 3, 4]) {
      const a = line.slice(i, i + k), b = line.slice(i + k, i + 2 * k);
      if (b.length === k && a.every((n, j) => n.p.s === b[j].p.s && n.end - n.start === b[j].end - b[j].start)) {
        add('pattern', b[0].start, a.concat(b), `The figure ${a.map(n => low(n.p.s)).join('-')} is repeated straight away.`);
      }
    }
  }
  function article(s) { return (/^(aug|oct|ele|uni)/.test(s) && !/^uni/.test(s) ? 'an ' : 'a ') + s; }
  function triad(a, b, d) {
    const pcs = [...new Set([a, b, d].map(n => ((n.p.d % 7) + 7) % 7))];
    if (pcs.length < 3) return true;
    return pcs.some(r => pcs.every(x => [0, 2, 4].includes((x - r + 7) % 7)));
  }

  function rhythm(c, v) {
    const { V, add, M, last, many } = c, sp = V[v].species, ev = V[v].events;
    if (!sp) return;
    let t = 0;
    const at = ev.map((e, i) => { const o = { e, i, t, v, ev: [i] }; t += e.d; return o; });
    const sounding = at.filter(o => o.e.p !== null);
    const say = (rule, o, text, soft) => add(rule, o.t, [o], text, soft);
    for (const o of sounding) {
      const { e, i } = o, rest = e.p === 'r', beat = o.t % M;
      if (o.t >= last) {
        if (e.d !== M) say('rhythm', o, 'The last measure should be one whole note.');
        continue;
      }
      if (rest) {
        const opening = ev.slice(0, i).every(x => x.p === 'r');
        const ok = opening && (sp === 2 || sp === 4 || sp === 5 ? o.t === 0 && e.d === 4 : sp === 3 ? o.t === 0 && e.d === 2 : false);
        if (!ok) say('rhythm', o, opening ? 'This species does not begin with a rest of that length.' : 'Rests belong only at the very beginning.', many);
        continue;
      }
      // With three or more voices the measure before last may slow to a whole note, or tie into it.
      const broad = many && o.t === last - M && e.d === M, link = many && o.t + e.d === last - M;
      if (sp === 1 && e.d !== 8) say('rhythm', o, 'First species uses only whole notes.', many);
      if (sp === 2 && e.d !== 4 && !broad) say('rhythm', o, 'Second species uses half notes.');
      if (sp === 2 && e.tie && !link) say('rhythm', o, 'Second species has no ties.');
      if (sp === 3 && e.d !== 2 && !broad) say('rhythm', o, 'Third species uses quarter notes.');
      if (sp === 3 && e.tie) say('rhythm', o, 'Third species has no ties.');
      if (sp === 4) {
        if (e.d !== 4) say('rhythm', o, 'Fourth species uses half notes, tied over the bar.');
        else if (beat === 4 && !e.tie && o.t + 4 < last && ev[i + 1] && ev[i + 1].p !== null) say('ties', o, 'This note is not tied into the next measure.');
      }
      if (sp === 5) {
        if (e.d === 1) {
          const a = beat % 2 === 0 ? o : at[i - 1], b = beat % 2 === 0 ? at[i + 1] : o;
          if (beat !== 2 && beat !== 3 && beat !== 6 && beat !== 7) say('eighths', o, 'Eighth notes belong on the second or fourth quarter.');
          else if (!a || !b || a.e.d !== 1 || b.e.d !== 1) { if (!b || b.e.p !== null) say('eighths', o, 'Eighth notes come in pairs.'); }
          else if (o === b) {
            const near = [at[i - 2], a, b, at[i + 1]].filter(x => x && x.e.p && x.e.p !== 'r').map(x => T.pitch(x.e.p));
            for (let j = 1; j < near.length; j++) if (Math.abs(near[j].d - near[j - 1].d) > 1) { say('eighths', o, 'Move to, between and from eighth notes by step.', true); break; }
          }
        }
        if (beat === 4 && e.d === 4 && !e.tie && at[i - 1] && at[i - 2] && at[i - 1].e.d === 2 && at[i - 2].e.d === 2 && at[i - 2].t === o.t - 4 && !at[i - 2].e.tie && !(at[i - 3] && at[i - 3].e.tie) && o.t + 4 < last && ev[i + 1] && ev[i + 1].p !== null) {
          say('stall', o, 'Two quarters then a half note stop the motion. Tie the half note over the bar.');
        }
      }
    }
    if (sp === 5) {
      const sig = [];
      for (let b = 0; b < last / M; b++) sig.push(at.filter(o => o.t >= b * M && o.t < (b + 1) * M).map(o => (o.e.p === null ? '?' : o.e.d + (o.e.tie ? '~' : ''))).join());
      for (let b = 2; b < sig.length; b++) if (!sig[b].includes('?') && sig[b] === sig[b - 1] && sig[b] === sig[b - 2]) {
        const o = at.find(x => x.t === b * M);
        if (o) say('florid', o, 'Three measures in a row have the same rhythm.');
      }
    }
  }

  /* ---- Dissonance ---- */
  function dissonance(c) {
    const { N, M, grid, add, attacks, isCantus, consonantAt, prev, next } = c;
    const label = (n, k) => T.intervalName(T.interval(n.p, k.p));

    // Is n, struck at n.start, an ornament? Returns the kind, or null.
    function ornament(n) {
      const p = prev(n), q = next(n), beat = n.start % M, d = n.end - n.start;
      if (beat === 0 || d > 4 || (d > 2 && beat !== 4)) return null;
      if (!p) return null;
      if (!q) return step(p, n) ? 'open' : null;               // the next note is not written yet
      if (step(p, n) && step(n, q)) return dir(p, n) === dir(n, q) ? 'passing' : 'neighbor';
      // Nota cambiata: step down to the dissonance, down a third, then back up by step.
      if (d <= 2 && step(p, n) && dir(p, n) < 0 && n.p.d - q.p.d === 2) {
        const r = next(q);
        if (!r || r.p.d - q.p.d === 1) return 'cambiata';
      }
      return null;
    }
    const unwritten = n => n.end < c.end && !grid[n.v][n.end];  // the next note is still a gap
    // Does the bass sit on one note across the bar line at t? Fux: the rule that a suspension is prepared by a
    // consonance holds where the bass moves in every measure. Over a bass that stays, dissonances may be tied too.
    function staying(t) {
      const a = c.bassAt(t - 1), b = t < c.end && c.bassAt(t);
      return c.many && t % M === 0 && a && b && a.p.s === b.p.s;
    }
    // Is n, struck off the beat against the bass, about to be tied over such a bass and then step down?
    function overPedal(n, k) {
      const bar = (Math.floor(n.start / M) + 1) * M, q = next(n);
      return n.start % M === 4 && n.end > bar && k === c.bassAt(n.start) && staying(bar) && (q ? n.p.d - q.p.d === 1 : unwritten(n));
    }
    // Is n, struck on the downbeat, passing by step over such a bass? Fux does this in the same illustration.
    function glides(n, k, t) {
      const p = prev(n), q = next(n);
      return !isCantus[n.v] && k === c.bassAt(t) && staying(t) && p && step(p, n) && (q ? step(n, q) && dir(p, n) === dir(n, q) : unwritten(n));
    }
    // Is n, held at time t while k is struck, a suspension that resolves?
    function suspended(n, k, t) {
      if (n.start >= t || t % 4 !== 0) return { ok: false };
      const before = grid[k.v][t - 1];
      if (before && !consonantAt(n, before, t - 1) && !(before === c.bassAt(t - 1) && staying(t))) return { ok: false, text: `${low(n.p.s)} was already dissonant before it was held.` };
      let q = next(n), first = q;
      if (!q) return { ok: true, open: true };
      for (; q && q.start <= t + 4; q = next(q)) {
        if (n.p.d - q.p.d === 1) {
          const under = grid[k.v][q.start];
          // In three or more voices the leading note in the bass may carry a diminished fifth.
          const dim = under && c.many && q.p.m < under.p.m && T.interval(q.p, under.p).k === 4;
          // A note that is only passing by does not spoil the resolution.
          const passer = under && c.many && under.start === q.start && !isCantus[under.v] && ornament(under);
          if (under && !dim && !passer && !consonantAt(q, under, q.start)) return { ok: false, text: `The held ${low(n.p.s)} resolves to ${low(q.p.s)}, which is still dissonant.` };
          return { ok: true, by: q };
        }
        if (q === first && q.start >= t + 4) break;
      }
      if (!q && grid[n.v].length > t + 4 && !grid[n.v][t + 4]) return { ok: true, open: true };
      return { ok: false, text: `The held ${low(n.p.s)} must step down to ${low(T.spell(n.p.d - 1, 0))} to resolve.` };
    }

    let resolved = [];
    const hanging = [];                                       // suspensions, with the time each one ends
    // While a suspension waits to resolve, another voice may double the note it is held against, in any octave.
    const waiting = (held, moving, t) => c.many && hanging.some(h => h.n === held && h.t < t && t < h.until && (h.k.p.d - moving.p.d) % 7 === 0 && h.k.p.a === moving.p.a);
    for (const t of attacks) {
      for (let v = 0; v < N; v++) for (let u = v + 1; u < N; u++) {
        const a = grid[v][t], b = grid[u][t];
        if (!a || !b || (a.start < t && b.start < t)) continue;
        if (consonantAt(a, b, t)) continue;
        const iv = T.interval(a.p, b.p), what = label(a, b);
        const bass = c.bassAt(t);
        const isFourth = iv.k === 3 && iv.q === 'P' && c.many && (a === bass || b === bass);
        if (a.start === t && b.start === t) {
          if (glides(a, b, t) || glides(b, a, t)) continue;
          // Struck together: fine only between the beats, when one of them is passing.
          const free = [a, b].filter(n => !isCantus[n.v]).map(n => [n, ornament(n)]).find(x => x[1]);
          if (free && t % M !== 0) note(free[0], free[1], t, what);
          else {
            const n = isCantus[a.v] ? b : isCantus[b.v] ? a : (a.end - a.start <= b.end - b.start ? a : b), k = n === a ? b : a;
            const rule = isFourth ? 'fourth' : t % M === 0 ? 'downbeat' : 'passing';
            add(rule, t, [n, k], `${cap(article(what))} is struck ${t % M === 0 ? 'on the downbeat' : 'here'}, ${low(n.p.s)} against ${low(k.p.s)}.`);
          }
          continue;
        }
        const moving = a.start === t ? a : b, held = moving === a ? b : a;
        const kind = isCantus[moving.v] ? null : ornament(moving);
        if (kind && !(t % M === 0)) { note(moving, kind, t, what); continue; }
        if (glides(moving, held, t)) continue;
        if (waiting(held, moving, t) || (!isCantus[moving.v] && overPedal(moving, held))) continue;
        if (!isCantus[held.v] && t % 4 === 0) {
          const s = suspended(held, moving, t);
          if (s.ok) {
            hanging.push({ n: held, k: moving, t, until: s.by ? s.by.start : held.end });
            if (s.by) resolved.push({ n: held, k: moving, by: s.by, t, iv });
            continue;
          }
          if (t % M === 0) { add('suspension', t, [held, moving], s.text || `${low(held.p.s)} is not a proper suspension.`); continue; }
        }
        const n = isCantus[moving.v] ? held : moving, k = n === a ? b : a;
        if (t % M === 0) add(isFourth ? 'fourth' : 'downbeat', t, [n, k], `${cap(article(what))} sounds on the downbeat, ${low(n.p.s)} against ${low(k.p.s)}.`);
        else add('passing', t, [n, k], `${low(n.p.s)} makes ${article(what)} with ${low(k.p.s)}, but it is not a passing note.`, c.many && n !== bass && k !== bass);
      }
    }
    function note(n, kind, t, what) {
      const closing = t >= c.last - 4 && n.p.d % 7 === (T.LETTERS.indexOf(c.score.final) + 6) % 7;
      const quick = n.end - n.start === 1;               // eighths decorating a suspension
      if (kind === 'neighbor' && !closing && !quick) add('neighbor', t, [n], `${low(n.p.s)} is a dissonant neighbor note, ${article(what)}.`);
      else if (t % M === 4 && n.end - n.start <= 2) add('thirdQuarter', t, [n], `The third quarter, ${low(n.p.s)}, is dissonant: ${article(what)}.`);
    }

    // What the suspensions resolve to.
    for (const s of resolved) {
      const under = grid[s.k.v][s.by.start] || s.k;
      const to = T.interval(s.by.p, under.p);
      s.to = to;
      if (s.n.p.m < s.k.p.m && to.k === 0 && to.q === 'P') add('badSuspension', s.t, [s.n, s.by, s.k], `The held ${low(s.n.p.s)} below resolves to ${to.g === 0 ? 'a unison' : 'an octave'}.`);
    }
    for (const s of resolved) for (const r of resolved) {
      if (r.n.v === s.n.v && r.k.v === s.k.v && r.t === s.t + M && s.to.k === 0 && r.to.k === 0 && s.to.q === 'P' && r.to.q === 'P') {
        add('suspensionChain', r.t, [s.n, s.by, r.n, r.by], 'Two suspensions in a row resolve to octaves.');
      }
    }
  }
  const cap = s => s[0].toUpperCase() + s.slice(1);

  /* ---- Two voices against each other ---- */
  function motion(c, v, u) {
    const { grid, add, attacks, M, last, many, isCantus, V } = c;
    const pc = iv => (T.isPerfect(iv) ? (iv.k === 4 ? 5 : 8) : 0);
    const size = { 5: 'fifths', 8: 'octaves' };
    const own = (a, b) => (isCantus[a.v] ? [b, a] : [a, b]);
    const reported = new Set();
    let chain = [];

    for (const t of attacks) {
      const a = grid[v][t], b = grid[u][t];
      if (!a || !b || t === 0) continue;
      const a0 = grid[v][t - 1], b0 = grid[u][t - 1];
      if (a.start !== t && b.start !== t) continue;
      const iv = T.interval(a.p, b.p), now = pc(iv);
      if (a0 && b0) {
        const was = pc(T.interval(a0.p, b0.p));
        const am = a.p.m - a0.p.m, bm = b.p.m - b0.p.m;
        if (now && am && bm) {
          if (now === was) {
            if (Math.sign(am) === Math.sign(bm)) add('parallel', t, [...own(a, b), a0, b0], `Parallel ${size[now]} with the ${name(c, v, u)}.`);
            else add('antiparallel', t, [...own(a, b), a0, b0], `Consecutive ${size[now]} by contrary motion with the ${name(c, v, u)}.`);
            reported.add(t);
          } else if (Math.sign(am) === Math.sign(bm)) {
            const text = `Both voices move ${am > 0 ? 'up' : 'down'} into ${article(T.intervalName(iv))}.`;
            if (!many) add('hidden', t, own(a, b), text);
            else if (v === 0 && u === V.length - 1) add('hiddenMany', t, own(a, b), text.replace('Both', 'Both outer'));
          }
        }
        if (Math.sign(am) === Math.sign(bm) && Math.abs(a.p.d - a0.p.d) >= 3 && Math.abs(b.p.d - b0.p.d) >= 3) add('bothLeap', t, own(a, b), 'Both voices leap in the same direction.');
      }
    }

    // Downbeat to downbeat.
    for (let t = M; t <= last; t += M) {
      const a0 = grid[v][t - M], b0 = grid[u][t - M], a = grid[v][t], b = grid[u][t];
      if (!a || !b) continue;
      const iv = T.interval(a.p, b.p);
      if (!many && t > 0 && t < last && iv.s === 0 && a.start === t && b.start === t) add('unison', t, own(a, b), 'The two voices meet on a unison.');
      if (a0 && b0 && a0 !== a && b0 !== b && !reported.has(t) && a0.end - a0.start < M + (b0.end - b0.start < M ? M : 0)) {
        const was = pc(T.interval(a0.p, b0.p)), now = pc(iv);
        if (was && was === now && a.p.m !== a0.p.m && b.p.m !== b0.p.m && a.start === t && b.start === t) {
          // A skip of a fourth or more in between is enough to break the succession.
          const skip = [v, u].some(x => { for (let s = t - M + 1; s <= t; s++) { const n = grid[x][s], m = grid[x][s - 1]; if (n && m && n !== m && Math.abs(n.p.d - m.p.d) >= 3) return true; } return false; });
          const gentle = many || Math.max(V[v].species, V[u].species) !== 2;
          if (!skip) add('beats', t, [...own(a, b), a0, b0], `${cap(size[now])} on two downbeats in a row.`, gentle);
        }
      }
      if (T.isImperfect(iv)) {
        const back = chain[chain.length - 1];
        if (back && back.k === iv.k && back.t === t - M) chain.push({ t, k: iv.k }); else chain = [{ t, k: iv.k }];
        if (chain.length === 5) add('manyParallel', t, own(a, b), `Five ${iv.k === 2 ? 'thirds' : 'sixths'} in a row on the downbeats.`);
      } else chain = [];
    }

    // Crossing and spacing, once per stretch.
    let crossed = false, wide = false;
    for (const t of attacks) {
      const a = grid[v][t], b = grid[u][t];
      if (!a || !b) continue;
      const x = a.p.m < b.p.m;
      if (x && !crossed) add('crossing', t, own(a, b), c.N === 2 ? 'The two voices cross here.' : `Voices ${v + 1} and ${u + 1} cross here.`);
      crossed = x;
      const limit = many ? 7 : 11, w = a.p.d - b.p.d > limit && (!many || (u === v + 1 && u < V.length - 1));
      if (w && !wide) add('spacing', t, own(a, b), `The voices are ${article(T.intervalName(T.interval(a.p, b.p)))} apart.`);
      wide = w;
    }
  }
  /** The voice that the counterpoint is measured against. */
  function name(c, v, u) {
    const other = c.isCantus[v] ? v : u;
    return c.isCantus[other] ? 'cantus' : c.N === 2 ? 'lower voice' : 'voice ' + (other + 1);
  }

  /* ---- First and last measures ---- */
  function edges(c) {
    const { score, V, N, lines, grid, add, last, M, many, isCantus } = c;
    const final = T.LETTERS.indexOf(score.final);
    const deg = n => ((n.p.d % 7) - final + 7) % 7;
    const cantus = isCantus.indexOf(true);
    const lowest = c.lines.map((l, i) => i).filter(i => lines[i].length).pop();

    // Beginning
    for (let v = 0; v < N; v++) {
      if (isCantus[v]) continue;
      const n = lines[v][0];
      if (!n || n.start >= M) continue;
      const bass = grid[N - 1][n.start] || c.bassAt(n.start);
      if (v === N - 1) {
        if (deg(n) !== 0) add('start', n.start, [n], `The lowest voice should begin on ${score.final}, not ${low(n.p.s)}.`);
      } else if (!many) {
        const iv = T.interval(n.p, bass.p);
        if (!T.isPerfect(iv)) add('start', n.start, [n, bass], `The opening is ${article(T.intervalName(iv))}, not a perfect consonance.`);
      } else if (![0, 2, 4].includes(deg(n))) add('start', n.start, [n], `${low(n.p.s)} does not belong to the opening harmony on ${score.final}.`);
    }
    // Ending
    for (let v = 0; v < N; v++) {
      if (isCantus[v]) continue;
      const n = grid[v][last];
      if (!n) continue;
      if (v === N - 1 || !many) { if (deg(n) !== 0) add('end', last, [n], `The last note should be ${score.final}, not ${low(n.p.s)}.`); }
      else if (![0, 2, 4].includes(deg(n))) add('end', last, [n], `${low(n.p.s)} does not belong to the closing harmony.`);
      else if (deg(n) === 2 && grid[N - 1][last]) {
        const iv = T.interval(n.p, grid[N - 1][last].p);
        if (iv.k === 2 && iv.q === 'm') add('end', last, [n], 'A closing third should be major. Raise it, or use the fifth or octave.');
      }
    }
    // Cadence
    if (last < M) return;
    if (!many) {
      const up = grid[0][last - 1], dn = grid[1][last - 1], own = isCantus[0] ? dn : up;
      if (up && dn && own) {
        const iv = T.interval(up.p, dn.p), cf = cantus >= 0 ? grid[cantus][last - 1] : null;
        if (!cf || deg(cf) === 1) {
          const good = up.p.m >= dn.p.m && (iv.k === 5 && iv.q === 'M' || iv.k === 2 && iv.q === 'm');
          if (!good) {
            const want = cantus === 0 ? 'minor third (or tenth)' : 'major sixth';
            const need = T.LETTERS[(final + 6) % 7] + ('DGA'.includes(score.final) ? '♯' : '');
            add('cadence', last - 1, [own], cf ? `Before the last note use a ${want}: ${need} against the cantus.` : 'The close needs a major sixth opening to an octave, or a minor third closing to a unison.');
          }
        }
      }
    } else if (score.final !== 'E') {
      const lead = (final + 6) % 7;
      let any = false, all = true, wrong = null;
      for (let v = 0; v < N; v++) for (let t = last - 4; t < last; t++) {
        const n = grid[v][t];
        if (!n) { all = false; continue; }
        if (n.p.d % 7 === lead) { any = true; if ((n.p.m - T.pitch(score.final + '4').m + 144) % 12 !== 11 && t === last - 1) wrong = n; }
      }
      if (wrong && !isCantus[wrong.v]) add('cadence', wrong.start, [wrong], `Raise ${low(wrong.p.s)} so that it leads into ${score.final}.`);
      else if (all && !any) {
        const n = grid.map(g => g[last - 1]).find(x => x && !isCantus[x.v]);
        if (n) add('cadence', last - 1, [n], `The close has no leading note (${T.LETTERS[lead]}${'DGA'.includes(score.final) ? '♯' : ''}).`);
      }
    }
  }

  function harmony(c) {
    const { M, last, grid, full, add, bassAt, N, isCantus, attacks } = c;
    const lead = (T.LETTERS.indexOf(c.score.final) + 6) % 7;
    if (last >= M && c.score.final !== 'E') {
      const t = last - 1, on = grid.map(g => g[t]).filter(n => n && n.p.d % 7 === lead && n.p.a === ('DGA'.includes(c.score.final) ? 1 : 0));
      if (on.length > 1) add('doubleLead', t, on.sort((a, b) => isCantus[a.v] - isCantus[b.v]), `${low(on[0].p.s)} is doubled just before the end.`);
    }
    for (let t = 0; t < last; t += M) {
      if (!full(t)) continue;
      const b = bassAt(t), ks = new Set();
      for (let v = 0; v < N; v++) ks.add(T.interval(grid[v][t].p, b.p).k);
      if (!ks.has(2)) {
        const n = grid.map(g => g[t]).find(x => !isCantus[x.v]);
        add('harmony', t, [n], 'No third above the bass on this downbeat.');
      }
    }
    for (const t of attacks) for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) {
      if (v === u || t === 0) continue;
      const a = grid[v][t], z = grid[u][t - 1];
      if (!a || !z || a.start !== t) continue;
      const same = grid[v][t - 1];
      if (((a.p.d - z.p.d) % 7) === 0 && a.p.a !== z.p.a && !(same && same.p.d % 7 === a.p.d % 7)) {
        const n = isCantus[v] ? z : a;
        if (!isCantus[n.v]) add('crossRelation', t, [n, n === a ? z : a], `${low(z.p.s)} in one voice, then ${low(a.p.s)} in another.`);
      }
    }
  }

  return { CATALOG, INFO, PRESETS, check };
});
