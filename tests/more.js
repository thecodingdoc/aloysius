// Editing, cantus generator, solver and files.
const T = require('../js/theory.js'), E = require('../js/edit.js'), C = require('../js/cantus.js'), F = require('../js/files.js'), X = require('../js/fux-data.js');
module.exports = ok => {
  const is = (a, b, what) => ok(T.format(a) === b, `${what}: ${T.format(a)} should be ${b}`);
  is(E.blank(1, 3), '-/8 -/8 -/8', 'first species');
  is(E.blank(4, 4), 'r/4 -/4~ -/4 -/4~ -/4 -/4 -/8', 'fourth species');
  let e = E.blank(4, 4), r = E.put(e, 4, 'A4', 4, 4);
  is(r.events, 'r/4 A4/4~ A4/4 -/4~ -/4 -/4 -/8', 'a tied pair fills together'); ok(r.next === 12, 'cursor skips the held note');
  r = E.put(r.events, 12, 'D5', 4, 4); is(r.events, 'r/4 A4/4~ A4/4 D5/4~ D5/4 -/4 -/8', 'next pair');
  is(E.put(r.events, 8, 'G4', 4, 4).events, 'r/4 A4/4 G4/4 D5/4~ D5/4 -/4 -/8', 'a new pitch on the downbeat breaks the tie');
  is(E.toggleTie(r.events, 4, 4), 'r/4 A4/4 -/4 D5/4~ D5/4 -/4 -/8', 'untie');
  is(E.toggleTie(E.toggleTie(r.events, 4, 4), 4, 4), T.format(r.events), 'tie again');
  is(E.put(r.events, 4, null, 4, 4).events, 'r/4 -/4~ -/4 D5/4~ D5/4 -/4 -/8', 'clear a pair');
  is(E.put(E.blank(2, 3), 0, 'A4', 4, 2).events, 'A4/4 -/4 -/4 -/4 -/8', 'replace the opening rest');
  is(E.put(E.blank(5, 3), 4, 'A4', 4, 5).events, 'r/4 A4/4 -/8 -/8', 'florid: half');
  let f = E.blank(5, 3); f = E.put(f, 4, 'A4', 6, 5).events; is(f, 'r/4 A4/4~ A4/2 -/2 -/4 -/8', 'florid: over the bar');
  f = E.put(f, 10, 'G4', 1, 5).events; is(f, 'r/4 A4/4~ A4/2 G4/1 -/1 -/4 -/8', 'florid: eighth');
  is(E.resize(f, 10, 2), 'r/4 A4/4~ A4/2 G4/2 -/4 -/8', 'florid: lengthen');
  is(E.resize(f, 4, 4), 'r/4 A4/4 -/2 G4/1 -/1 -/4 -/8', 'florid: shorten');
  is(E.toggleTie(E.put(E.blank(5, 3), 4, 'A4', 4, 5).events, 4, 5, 2), 'r/4 A4/4~ A4/2 -/2 -/4 -/8', 'florid: tie into a gap');
  is(E.put(f, 4, null, 2, 5).events, 'r/4 -/4 -/2 G4/1 -/1 -/4 -/8', 'florid: clear');
  is(E.shift(T.parse('C5/4~ C5/4'), 4, 0, 1, 4), 'C#5/4~ C#5/4', 'raise both halves of a tie');
  // Random typing never changes the length of a line or breaks a measure.
  let seed = 3; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  let sound = true;
  for (let k = 0; k < 4000 && sound; k++) {
    const sp = [0, 1, 2, 3, 4, 5][k % 6], n = 6; let ev = E.blank(sp, n);
    for (let j = 0; j < 25; j++) {
      const t = rnd(n * 8), z = E.slot(ev, t);
      const act = rnd(6), p = 'CDEFGAB'[rnd(7)] + (4 + rnd(2));
      if (act < 3) ev = E.put(ev, act === 2 ? t : z.start, p, [1, 2, 3, 4, 6, 8][rnd(6)], sp).events;
      else if (act === 3) ev = E.put(ev, t, null, 2, sp).events;
      else if (act === 4) ev = E.toggleTie(ev, t, sp, 2);
      else if (!E.fixed(sp)) ev = E.resize(ev, t, [1, 2, 4, 8][rnd(4)]);
      let s = 0;
      for (const x of ev) { if (Math.floor(s / 8) !== Math.floor((s + x.d - 0.1) / 8) || ![1, 2, 3, 4, 6, 8].includes(x.d)) sound = false; s += x.d; }
      if (s !== n * 8) sound = false;
      if (!sound) { console.log(sp, T.format(ev)); break; }
    }
  }
  ok(sound, 'random editing keeps every measure whole');
  // Generator
  let fine = true;
  for (let k = 0; k < 600; k++) { const m = 'DEFGAC'[k % 6], c = C.generate(m, 8 + k % 9); if (c.length !== 8 + k % 9 || c[0][0] !== m || C.problems(c.map(x => T.pitch(x).d)).length) fine = false; }
  ok(fine, 'random cantus firmi obey their rules');
  const midi = F.toMIDI({ voices: [{ role: 'cantus', events: T.parse('D4/8 E4/8') }] }, 60, 0);
  ok(String.fromCharCode(...midi.slice(0, 4)) === 'MThd', 'MIDI header');
  ok(X.every(x => x.score.every(s => T.format(T.parse(s)) === s)), 'compact notation survives a round trip');
};
