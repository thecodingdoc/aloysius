// Run Fux's own solutions through the checker and list what it objects to.
const T = require('../js/theory.js'), R = require('../js/rules.js'), F = require('../js/fux-data.js');
const all = process.argv.includes('--all'), only = process.argv.find(a => a.startsWith('--rule='));
const count = {}, dirty = []; let clean = 0;
for (const x of F) {
  const score = { final: x.final, voices: x.score.map((s, i) => ({ role: i === x.cf ? 'cantus' : 'counterpoint', species: x.sp[i], events: T.parse(s) })) };
  const r = R.check(score, all ? Object.fromEntries(Object.keys(R.INFO).map(k => [k, 'error'])) : R.PRESETS.fux);
  const err = r.issues.filter(i => i.level === 'error');
  r.issues.forEach(i => { const k = i.rule.padEnd(16) + i.level; count[k] = count[k] || { 2: 0, 3: 0, 4: 0 }; count[k][x.voices]++; });
  if (!err.length) clean++; else dirty.push(x);
  const show = only ? r.issues.filter(i => i.rule === only.slice(7)) : err;
  for (const i of show) console.log(`fig ${x.fig} (${x.voices}v sp${x.species} ${x.final} cf${x.cf}) m${Math.floor(i.t / 8) + 1}.${i.t % 8} v${i.v} ${i.rule}: ${i.text}`);
}
console.log(clean, 'of', F.length, 'without errors'); console.table(count);
