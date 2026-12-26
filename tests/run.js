// node tests/run.js
const T = require('../js/theory.js'), R = require('../js/rules.js'), F = require('../js/fux-data.js');
let pass = 0, fail = 0;
const ok = (c, what) => { if (c) pass++; else { fail++; console.log('FAIL', what); } };

/** Two or more voices from the top; "*" marks the cantus. */
function score(final, species, ...lines) {
  return { final, voices: lines.map(l => ({ role: l[0] === '*' ? 'cantus' : 'counterpoint', species, events: T.parse(l.replace('*', '')) })) };
}
const w = s => s.split(' ').map(x => x + '/8').join(' ');
const found = (sc, levels) => R.check(sc, levels || R.PRESETS.fux).issues;
function expect(what, sc, rule, level, levels) {
  const is = found(sc, levels), hit = is.find(i => i.rule === rule && (!level || i.level === level));
  ok(hit, `${what}: wanted ${rule} ${level || ''}, got ${is.map(i => i.rule + ':' + i.level).join(', ') || 'nothing'}`);
}
function refuse(what, sc, rule, levels) {
  ok(!found(sc, levels).some(i => i.rule === rule), `${what}: did not want ${rule}`);
}
const later = R.PRESETS.later;
const D = '*' + w('D4 F4 E4 D4 G4 F4 A4 G4 F4 E4 D4');

// 1. Fux's own two-voice exercises are free of errors; the rest nearly so.
const errors = x => found({ final: x.final, voices: x.score.map((s, i) => ({ role: i === x.cf ? 'cantus' : 'counterpoint', species: x.sp[i], events: T.parse(s) })) }).filter(i => i.level === 'error');
const bad = F.filter(x => errors(x).length).map(x => x.fig);
ok(F.length === 123, '123 exercises');
ok(F.filter(x => x.voices === 2).every(x => !errors(x).length), 'all two-voice exercises pass');
ok(bad.join() === '203', 'only figure 203 is an exception, got ' + bad);

// 2. One deliberate mistake per rule.
expect('parallel fifths', score('D', 1, w('A4 C5 B4'), '*' + w('D4 F4 E4')), 'parallel', 'error');
expect('parallel octaves', score('D', 1, w('D5 F5'), '*' + w('D4 F4')), 'parallel', 'error');
expect('fifth to twelfth', score('D', 1, w('A4 G5'), '*' + w('D4 C4')), 'antiparallel', 'caution');
refuse('oblique fifths', score('D', 1, w('A4 A4'), '*' + w('D4 D4')), 'parallel');
expect('direct octave', score('D', 1, w('F4 D5'), '*' + w('C4 D4')), 'hidden', 'error');
refuse('contrary octave', score('D', 1, w('C5 D5'), '*' + w('E4 D4')), 'hidden');
expect('start on a sixth', score('D', 1, w('B4 A4'), '*' + w('D4 F4')), 'start', 'error');
expect('lowest voice starts on the fifth', score('D', 1, '*' + w('D4 F4'), w('G3 D3')), 'start', 'error');
expect('ends on a fifth', score('D', 1, w('A4 C5 A4'), '*' + w('D4 E4 D4')), 'end', 'error');
expect('no raised leading note', score('D', 1, w('A4 C5 D5'), '*' + w('F4 E4 D4')), 'cadence', 'error');
refuse('good cadence', score('D', 1, w('A4 C#5 D5'), '*' + w('F4 E4 D4')), 'cadence');
refuse('good cadence below', score('D', 1, '*' + w('F4 E4 D4'), w('D4 C#4 D4')), 'cadence');
expect('unison inside', score('D', 1, w('A4 F4 G4 D5'), '*' + w('D4 F4 E4 D4')), 'unison', 'error');
expect('crossing', score('D', 1, w('A4 D4 G4 A4'), '*' + w('D4 F4 E4 D4')), 'crossing', 'caution');
expect('second on the downbeat', score('D', 1, w('A4 G4'), '*' + w('D4 F4')), 'downbeat', 'error');
expect('fourth on the downbeat', score('D', 1, w('A4 B4'), '*' + w('D4 F4')), 'downbeat', 'error');
expect('perfect fourth in two voices', score('D', 1, w('A4 A4'), '*' + w('D4 E4')), 'downbeat', 'error');
expect('fourth above the bass, three voices', score('C', 1, w('E4 A4'), w('G4 F4'), '*' + w('C4 C4')), 'fourth', 'error');
refuse('fourth between upper voices', score('C', 1, w('C5 C5'), w('G4 A4'), '*' + w('C4 F3')), 'downbeat');
expect('leap of a seventh', score('D', 1, w('D4 C5'), '*' + w('D3 A3')), 'leap', 'error');
expect('leap of a tritone', score('D', 1, w('F4 B4'), '*' + w('D4 D4')), 'leap', 'error');
expect('leap of a major sixth', score('D', 1, w('D4 B4'), '*' + w('D3 G3')), 'leap', 'error');
expect('falling minor sixth', score('D', 1, w('C5 E4'), '*' + w('A3 C4')), 'leap', 'caution');
refuse('rising minor sixth', score('D', 1, w('E4 C5'), '*' + w('C4 A3')), 'leap');
expect('chromatic step', score('D', 1, w('F4 F#4'), '*' + w('D4 D4')), 'chromatic', 'error');
expect('outlined tritone', score('F', 1, w('F4 G4 A4 B4 A4'), '*' + w('F3 E3 F3 G3 F3')), 'tritone', 'caution');
expect('stray sharp', score('D', 1, w('A4 G#4 A4 D5'), '*' + w('D4 E4 F4 D4')), 'accidental', 'caution');
expect('range', score('D', 1, w('D4 D5 G5'), '*' + w('D3 B3 B3')), 'range', 'caution');
expect('repeated note, second species', score('D', 2, 'A4/4 A4/4 D5/4 C5/4 A4/8', '*' + w('D4 F4 D4')), 'repeat', 'error');
// Second species
expect('leap from a dissonance', score('D', 2, 'A4/4 G4/4 C5/4 A4/4 G4/8', '*' + w('D4 F4 E4')), 'passing', 'error');
refuse('passing note', score('D', 2, 'A4/4 G4/4 F4/4 A4/4 G4/8', '*' + w('D4 D4 E4')), 'passing');
expect('neighbor', score('D', 2, 'A4/4 G4/4 A4/4 B4/4 A4/8', '*' + w('D4 D4 F4')), 'neighbor', 'caution');
expect('fifths a third apart', score('D', 2, 'A4/4 D5/4 B4/4 G4/4 A4/8', '*' + w('D4 E4 D4')), 'beats', 'error');
refuse('fifths a fourth apart', score('D', 2, 'A4/4 E5/4 B4/4 G4/4 F4/8', '*' + w('D4 E4 D4')), 'beats');
expect('parallel into the bar', score('D', 2, 'D5/4 A4/4 C5/8', '*' + w('D4 F4')), 'parallel', 'error');
expect('quarter in second species', score('D', 2, 'A4/2 G4/2 F4/4 A4/8', '*' + w('D4 F4')), 'rhythm', 'error');
// Third species
expect('dissonance by leap', score('D', 3, 'A4/2 E4/2 F4/2 G4/2 A4/8', '*' + w('D4 F4')), 'passing', 'error');
refuse('cambiata', score('D', 3, 'D5/2 C5/2 A4/2 B4/2 C5/8', '*' + w('D4 F4')), 'passing');
expect('false cambiata', score('D', 3, 'D5/2 C5/2 A4/2 D5/2 C5/8', '*' + w('D4 F4')), 'passing', 'error');
// Fourth species
const susp = (a, b, x) => score('D', 4, `r/4 ${a}/4~ ${a}/4 ${b}/4~ ${b}/8`, '*' + w(x));
refuse('7-6', susp('A4', 'G4', 'F4 B3 E4'), 'suspension');
expect('7 leaping away', susp('A4', 'E4', 'F4 B3 C4'), 'suspension', 'error');
expect('7 moving up', susp('A4', 'B4', 'F4 B3 G3'), 'suspension', 'error');
expect('unprepared', score('D', 4, 'r/4 G4/4~ G4/4 F4/4 E4/8', '*' + w('D4 D4 C4')), 'passing', 'error');
expect('resolves to a fourth', score('D', 4, 'r/4 F4/4~ F4/4 E4/4 D4/8', '*' + w('D4 B3 D4')), 'suspension', 'error');
expect('7-8 below', score('D', 4, '*' + w('D5 C5 D5'), 'r/4 D4/4~ D4/4 C4/4 D4/8'), 'badSuspension', 'error');
expect('9-8 9-8', score('D', 4, 'r/4 F4/4~ F4/4 E4/4~ E4/4 D4/4 C4/8', '*' + w('D4 E3 D3 C3')), 'suspensionChain', 'error');
expect('untied', score('D', 4, 'r/4 A4/4 A4/4 B4/4 A4/4 G4/4 A4/8', '*' + w('D4 F4 F4 D4')), 'ties', 'caution');
// Three voices. Fux's own illustration (1725, p. 107): over a bass that stays, dissonances may be tied.
const pedal = (...b) => score('G', 4, 'r/4 D5/4~ D5/4 C5/4~ C5/4 B4/4~ B4/4 A4/4~ A4/4 G4/4', w('B3 E4 D4 C4 B3'), w(b.join(' ')));
const wrong = sc => found(sc).filter(i => i.level === 'error' && ['passing', 'suspension', 'downbeat', 'fourth'].includes(i.rule));
ok(!wrong(pedal('G3', 'G3', 'G3', 'G3', 'G3')).length, 'ties over a held bass: ' + wrong(pedal('G3', 'G3', 'G3', 'G3', 'G3')).map(i => i.text));
ok(wrong(pedal('G3', 'G3', 'F3', 'G3', 'G3')).length > 0, 'the same fourth is wrong when the bass moves');
const leap = score('G', 4, 'r/4 D5/4~ D5/4 C5/4~ C5/4 G4/4 G4/8', w('B3 E4 D4 B3'), w('G3 G3 G3 G3'));
ok(wrong(leap).length > 0, 'and wrong over a held bass when it does not step down');
// A held seventh against a voice that doubles the bass, and a resolution against a passing note (figure 204).
const mixed = b => score('D', 0, 'F4/4 D4/4 D4/4 C#4/4 D4/8'.replace('D4/4 D4/4', 'D4/4~ D4/4'), b, '*' + w('D3 E3 D3'));
ok(!wrong(mixed('A3/8 E3/2 E3/2 F3/2 G3/2 A3/8')).length, 'other voices may move under a suspension: ' + wrong(mixed('A3/8 E3/2 E3/2 F3/2 G3/2 A3/8')).map(i => i.text));
ok(found(mixed('A3/8 G3/2 C4/2 E3/2 G3/2 A3/8')).some(i => i.rule === 'passing'), 'but new clashes are still pointed out');
// Fifth species
expect('lone eighth', score('D', 5, 'A4/2 G4/1 F4/3 G4/2 A4/8', '*' + w('D4 F4')), 'eighths', 'error');
expect('eighths on the beat', score('D', 5, 'A4/1 G4/1 F4/2 A4/4 A4/8', '*' + w('D4 F4')), 'eighths', 'error');
refuse('proper eighths', score('D', 5, 'A4/2 G4/1 F4/1 G4/2 A4/2 A4/8', '*' + w('D4 F4')), 'eighths');
expect('stall', score('D', 5, 'A4/2 G4/2 F4/4 A4/4 G4/4 F4/8', '*' + w('D4 F4 D4')), 'stall', 'caution');
// Later practice
expect('leap not recovered', score('D', 1, w('D4 D5 E5'), '*' + w('D3 B3 C4')), 'recover', 'caution', later);
expect('two leaps', score('D', 1, w('D4 G4 C5'), '*' + w('D3 E3 A3')), 'twoLeaps', 'caution', later);
expect('climax', score('D', 1, w('A4 C5 C5 A4'), '*' + w('D4 F4 A4 D4')), 'climax', 'caution', later);
expect('many sixths', score('D', 1, w('B4 C5 D5 C5 B4 A4'), '*' + w('D4 E4 F4 E4 D4 C4')), 'manyParallel', 'caution', later);
// Unfinished work is not punished
const part = R.check(score('D', 1, 'A4/8 A4/8 -/8 -/8 -/8 -/8 -/8 -/8 -/8 -/8 -/8', D), R.PRESETS.fux);
ok(part.issues.length === 0 && part.missing === 9 && !part.clean, 'gaps are left alone');

// 3. First species against a separate, plain implementation of the rules.
let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
const WHITE = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const midi = s => ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[s[0]] + 12 * (+s[1] + 1));
let agree = 0, trials = 20000, flagged = 0;
for (let i = 0; i < trials; i++) {
  const n = 4, cf = [], cp = [];
  for (let k = 0; k < n; k++) { cf.push(WHITE[rnd(7)] + '3'); cp.push(WHITE[rnd(7)] + '4'); }
  const a = cp.map(midi), b = cf.map(midi);
  let plain = false;
  for (let k = 0; k < n; k++) if (![0, 3, 4, 7, 8, 9].includes((a[k] - b[k]) % 12)) plain = true;
  for (let k = 1; k < n; k++) {
    const x = (a[k - 1] - b[k - 1]) % 12, y = (a[k] - b[k]) % 12, da = a[k] - a[k - 1], db = b[k] - b[k - 1];
    if ((y === 0 || y === 7) && da * db > 0) plain = true;
    if ([6, 9, 10, 11].includes(Math.abs(da))) plain = true;
  }
  const iss = found(score('D', 1, w(cp.join(' ')), '*' + w(cf.join(' ')))).filter(x => x.level === 'error' && ['parallel', 'hidden', 'downbeat', 'leap'].includes(x.rule));
  if (plain) flagged++;
  if (plain === iss.length > 0) agree++; else if (trials - agree < 3) console.log(cp, cf, plain, iss.map(x => x.text));
}
ok(agree === trials, `agrees with the plain checker on ${agree} of ${trials}`);
console.log(`plain checker: ${agree}/${trials} agree, ${flagged} of them faulty`);

if (require.main === module) { require('./more.js')(ok); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); }
