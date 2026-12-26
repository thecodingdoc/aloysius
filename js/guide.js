/* The study guide. One page for each species, plus how to write a cantus and how to use the app. */
(function (root, factory) { if (typeof module === 'object') module.exports = factory(); else root.GUIDE = factory(); })(this, function () {
  'use strict';
  return {
    basics: { title: 'The two ideas behind it all', html: `
      <p>Counterpoint is several melodies that each make sense alone and sound good together. Fux teaches it by fixing one melody, the <b>cantus firmus</b>, and asking you to write another against it. You begin with one note against one, and add freedom a step at a time.</p>
      <h4>Consonance</h4>
      <p><b>Perfect:</b> unison, fifth, octave. Stable, a little bare.<br><b>Imperfect:</b> thirds and sixths. Full and mobile, so use more of these.<br><b>Dissonant:</b> seconds, sevenths, tritones, and the fourth above the lowest voice.</p>
      <h4>Motion</h4>
      <p>Voices can move in <b>contrary</b> motion, in the <b>same direction</b>, or with one standing still (<b>oblique</b>). Everything Fux says about motion comes down to one line: <b>reach a perfect consonance by contrary or oblique motion.</b> An imperfect consonance may be reached in any way.</p>
      <h4>The line itself</h4>
      <p>Mostly steps, some leaps, and a turn back after a big one. Sing it. If it is hard to sing, it is probably wrong.</p>` },
    1: { title: 'First species: note against note', html: `
      <p>Write one whole note against each note of the cantus. Every one must be consonant.</p>
      <h4>Begin and end</h4>
      <p>Start on a unison, fifth or octave. If you are writing below the cantus, start on the final. End on a unison or octave.</p>
      <p>Work out the close first. With the cantus below, the last two intervals are a <b>major sixth, then an octave</b>. With the cantus above, a <b>minor third, then a unison</b>. In D, G and A that calls for a raised leading note.</p>
      <h4>In between</h4>
      <p>Prefer thirds and sixths. Move against the cantus where you can. Keep unisons for the ends. Avoid more than three or four thirds or sixths in a row, or your line becomes a shadow.</p>
      <h4>A way to work</h4>
      <p>Write the last two notes, then the first, then choose where your line reaches its high point, away from the cantus's own. Then join them up.</p>` },
    2: { title: 'Second species: two against one', html: `
      <p>Write two half notes in each measure. You may begin with a half rest, which makes the second voice easier to hear entering.</p>
      <h4>Strong and weak</h4>
      <p>The first half must be consonant. The second may be dissonant, but only as a <b>passing note</b>: it fills in a third, entering and leaving by step in the same direction.</p>
      <h4>Hidden trouble</h4>
      <p>Look at the downbeats alone. Two fifths or octaves on successive downbeats still sound parallel if only a third or a step separates them. A leap of a fourth or more covers them.</p>
      <h4>The close</h4>
      <p>With the cantus below, the measure before last usually goes <b>fifth, then major sixth</b>. With the cantus above, <b>fifth, then minor third</b>.</p>
      <h4>If you are stuck</h4>
      <p>A leap of an octave or a rising minor sixth gives you room when the voices get too close.</p>` },
    3: { title: 'Third species: four against one', html: `
      <p>Write four quarter notes in each measure. This is where a real melody starts to appear.</p>
      <h4>Which notes may be dissonant</h4>
      <p>The first quarter is always consonant. The others may be dissonant when they pass by step. If the third is dissonant, the second and fourth should be consonant.</p>
      <h4>The one licensed leap</h4>
      <p>The <b>nota cambiata</b>: step down to a dissonant second quarter, leap down a third, then step back up. For example C, B, G, A over a C. It is so common in the old style that Fux accepts it on authority.</p>
      <h4>Look out for</h4>
      <p>Circling the same three notes. Give each measure a direction, and aim across the bar line instead of stopping at it.</p>
      <h4>The close</h4>
      <p>Two shapes used by Fux in D, against the cantus note E: with the cantus below, <b>G A B C♯</b> then D. With it above, end the measure on the raised leading note.</p>` },
    4: { title: 'Fourth species: suspensions', html: `
      <p>Write half notes again, but tie each weak half over the bar line. The cantus moves under a note that has not moved yet.</p>
      <h4>Prepare, suspend, resolve</h4>
      <p>The weak half is always consonant. When the cantus moves, your held note may become dissonant. Then it must <b>step down</b> to a consonance on the next half.</p>
      <p><b>Above the cantus:</b> 7-6 and 4-3, and now and then 9-8. In Fux's two-voice exercises 7-6 is by far the most common.<br><b>Below:</b> 2-3, far ahead of 4-5. Avoid 7-8.</p>
      <h4>Consonant ties</h4>
      <p>If the held note is consonant on the downbeat it is free, and you may leap from it.</p>
      <h4>Chains</h4>
      <p>A suspension is a delayed note. Take the delays away and the plain notes left behind must not make parallel octaves. That is why 9-8, 9-8 is wrong.</p>
      <h4>Over a bass that stays put</h4>
      <p>In three or more voices, when the bass holds or repeats one note, Fux lets you tie dissonances as well, as long as each still steps down. He explains this after figure 141.</p>
      <h4>When it will not work</h4>
      <p>Break the tie for a measure and carry on. Fux does so too.</p>
      <h4>The close</h4>
      <p><b>7-6 then octave</b> with the cantus below, <b>2-3 then unison</b> with it above.</p>` },
    5: { title: 'Fifth species: florid counterpoint', html: `
      <p>Mix everything: halves, quarters, ties, and now and then a pair of eighths. Dissonance keeps the rules of the species it comes from.</p>
      <h4>A shape that works</h4>
      <p>Fux's favorite measure, by a wide margin, is <b>two quarters and a half tied over the bar</b>. All twelve of his two-voice exercises begin with a half rest and a half note, and all twelve close with a suspension.</p>
      <h4>Decorated suspensions</h4>
      <p>Between the held note and its resolution you may slip in a quarter, or two eighths that touch the note below. The resolution should still arrive by the third quarter.</p>
      <h4>Eighths</h4>
      <p>At most two together, on the second or fourth quarter, by step.</p>
      <h4>Look out for</h4>
      <p>Two quarters followed by an untied half stop the music. So does repeating one rhythm for three measures.</p>
      <p>Choose a note length first, with the buttons or the keys 1, 2, 4 and 8, then enter the note.</p>` },
    6: { title: 'Several species together', html: `
      <p>Each moving voice keeps the rules of its own species while the cantus holds whole notes. Fux ends both the three-voice and four-voice parts of the book with one of these.</p>
      <p>Write the slowest voice first, then the ties, then the quarters.</p>` },
    many: { title: 'Three and four voices', html: `
      <h4>What changes</h4>
      <p>Consonance is now measured from the <b>lowest voice</b>. A fourth or a tritone between two upper voices is fine if both agree with the bass.</p>
      <h4>Full harmony</h4>
      <p>Aim for a third in every measure, with a fifth or sixth to fill it out. A good line matters more than a full chord.</p>
      <h4>Relaxed rules</h4>
      <p>Direct motion into a fifth or octave is tolerated when there is no better way, and the inner voices have most freedom. Fux breaks the two-voice rule on this in more than a third of his own exercises with three or four voices. Real parallels are still wrong.</p>
      <h4>A way to work</h4>
      <p>Write the lowest voice against the cantus first, as if there were only two. Then add the others.</p>` },
    cantus: { title: 'Writing a cantus firmus', html: `
      <p>A cantus is short, plain and easy to sing. Use whole notes only.</p>
      <ul><li>Begin and end on the final, and reach the last note by step from above.</li>
      <li>Move mostly by step, with two to four leaps.</li>
      <li>Turn back after a leap of a fourth or more.</li>
      <li>Stay within an octave, with one highest note.</li>
      <li>Do not leap or outline a tritone.</li></ul>
      <p>Fux gives his cantus firmi without rules for writing them. These come from later teachers, and nearly every cantus he uses obeys them.</p>` },
    free: { title: 'Free counterpoint', html: `
      <p>Write what you like, in up to eight voices. The checker still points out parallels and unprepared dissonance. Open the Rules tab to decide what it should mind.</p>` },
    keys: [
      ['A to G', 'Enter a note, near the one before it'], ['↑ ↓', 'Move the selected note by step'], ['Shift ↑ ↓', 'Move it by an octave'],
      ['+  −', 'Sharp, flat'], ['← →', 'Go to the previous or next note'], ['Tab', 'Go to the next voice'],
      ['1  2  4  8', 'Whole, half, quarter, eighth (fifth species and free)'], ['.', 'Dotted, on or off'], ['T', 'Tie to the next note, or undo the tie'], ['R', 'Rest'],
      ['Delete', 'Clear the note'], ['Space', 'Play from the selection, or stop'], ['Shift Space', 'Play from the start'], ['Home', 'Go to the beginning'], ['H', 'Show the notes that would work here'], ['Enter', 'Check the exercise'],
      ['Ctrl Z', 'Undo (Command Z on a Mac)'], ['Ctrl Shift Z', 'Redo'],
    ],
  };
});
