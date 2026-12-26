/* Reading and writing files: MusicXML (.musicxml, .xml, .mxl) and MIDI. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory(require('./theory.js')); else root.Files = factory(root.Theory);
})(this, function (T) {
  'use strict';
  const M = T.MEASURE;
  const TYPE = { 1: 'eighth', 2: 'quarter', 4: 'half', 8: 'whole' };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const CLEF = { treble: ['G', 2, 0], treble8: ['G', 2, -1], bass: ['F', 4, 0] };

  const partName = (score, i) => (score.voices[i].role === 'cantus' ? 'Cantus firmus' : score.voices.length === 2 ? 'Counterpoint' : 'Voice ' + (i + 1));

  function toMusicXML(score) {
    const parts = score.voices.map((v, i) => {
      const bars = []; let t = 0, held = false;
      v.events.forEach(e => {
        const b = Math.floor(t / M); (bars[b] = bars[b] || []);
        const base = [8, 4, 2, 1].find(x => e.d === x || e.d === x * 1.5), dot = e.d !== base ? '<dot/>' : '';
        const len = `<duration>${e.d}</duration><voice>1</voice>`, type = `<type>${TYPE[base]}</type>${dot}`;
        if (!e.p || e.p === 'r') bars[b].push(`<note><rest${e.d === M ? ' measure="yes"' : ''}/>${len}${type}</note>`);
        else {
          const p = T.pitch(e.p), stop = held, start = !!e.tie;
          bars[b].push(`<note><pitch><step>${e.p[0]}</step>${p.a ? `<alter>${p.a}</alter>` : ''}<octave>${Math.floor(p.d / 7)}</octave></pitch>` +
            `<duration>${e.d}</duration>${stop ? '<tie type="stop"/>' : ''}${start ? '<tie type="start"/>' : ''}<voice>1</voice>${type}` +
            (stop || start ? `<notations>${stop ? '<tied type="stop"/>' : ''}${start ? '<tied type="start"/>' : ''}</notations>` : '') + '</note>');
        }
        held = !!(e.tie && e.p && e.p !== 'r'); t += e.d;
      });
      const [sign, line, oct] = CLEF[v.clef] || CLEF.treble;
      return `  <part id="P${i + 1}">\n` + bars.map((b, k) => `    <measure number="${k + 1}">` +
        (k ? '' : `<attributes><divisions>2</divisions><key><fifths>0</fifths></key><time symbol="cut"><beats>2</beats><beat-type>2</beat-type></time><clef><sign>${sign}</sign><line>${line}</line>${oct ? `<clef-octave-change>${oct}</clef-octave-change>` : ''}</clef></attributes>`) +
        b.join('') + (k === bars.length - 1 ? '<barline location="right"><bar-style>light-heavy</bar-style></barline>' : '') + '</measure>').join('\n') + '\n  </part>';
    });
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>${esc(score.title || 'Counterpoint')}</work-title></work>
  <identification><encoding><software>Aloysius</software></encoding></identification>
  <part-list>
${score.voices.map((v, i) => `    <score-part id="P${i + 1}"><part-name>${partName(score, i)}</part-name></score-part>`).join('\n')}
  </part-list>
${parts.join('\n')}
</score-partwise>
`;
  }

  /** Read MusicXML text. Each part's first voice becomes one line. */
  function fromMusicXML(text, Parser) {
    const doc = new (Parser || DOMParser)().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length || !doc.getElementsByTagName('score-partwise').length) throw new Error('This is not a MusicXML score that Aloysius can read.');
    const kid = (n, name) => [...n.childNodes].find(c => c.nodeName === name), val = (n, name) => { const c = n && kid(n, name); return c ? c.textContent.trim() : null; };
    const names = {};
    [...doc.getElementsByTagName('score-part')].forEach(p => { names[p.getAttribute('id')] = val(p, 'part-name') || ''; });
    const voices = [...doc.getElementsByTagName('part')].map(part => {
      let div = 1, events = [], first = null;
      [...part.childNodes].filter(n => n.nodeName === 'measure').forEach((m, mi) => {
        let sum = 0;
        for (const n of m.childNodes) {
          if (n.nodeName === 'attributes') {
            if (val(n, 'divisions')) div = +val(n, 'divisions');
            const time = kid(n, 'time');
            if (time && +val(time, 'beats') * 8 / +val(time, 'beat-type') !== M) throw new Error(`Only 2/2 and 4/4 can be opened. This file has ${val(time, 'beats')}/${val(time, 'beat-type')}.`);
          }
          if (n.nodeName !== 'note' || kid(n, 'grace') || kid(n, 'chord')) continue;
          const voice = val(n, 'voice') || '1'; if (first === null) first = voice; if (voice !== first) continue;
          const d = +val(n, 'duration') * 2 / div;
          if (!Number.isInteger(d)) throw new Error(`Measure ${mi + 1} has notes shorter than an eighth, or tuplets, which species counterpoint does not use.`);
          const p = kid(n, 'pitch'), rest = kid(n, 'rest');
          const alter = p ? Math.round(+(val(p, 'alter') || 0)) : 0;
          if (Math.abs(alter) > 1) throw new Error(`Measure ${mi + 1} has a double sharp or flat.`);
          const e = { p: p ? val(p, 'step') + (alter > 0 ? '#' : alter < 0 ? 'b' : '') + val(p, 'octave') : rest ? 'r' : null, d };
          if ([...n.childNodes].some(c => c.nodeName === 'tie' && c.getAttribute('type') === 'start')) e.tie = true;
          if (e.p === 'r' && d === M && mi > 0) e.p = null;              // an empty measure is one still to write
          split(d, sum).forEach((x, i, a) => events.push({ p: e.p, d: x, ...(p && (i < a.length - 1 || e.tie) ? { tie: true } : {}) }));
          sum += d;
        }
        if (sum === 0) events.push({ p: null, d: M });
        else if (sum !== M) throw new Error(`Measure ${mi + 1} is not a full 2/2 measure.`);
      });
      return { name: names[part.getAttribute('id')] || '', events };
    });
    if (!voices.length) throw new Error('The file has no parts.');
    const title = (doc.getElementsByTagName('work-title')[0] || doc.getElementsByTagName('movement-title')[0] || {}).textContent;
    return { title: (title || '').trim(), voices };
  }
  /** Cut a length into plain note values. */
  function split(d) {
    const out = [];
    while (d > 0) { const x = [8, 6, 4, 3, 2, 1].find(q => q <= d); out.push(x); d -= x; }
    return out;
  }

  /** .mxl is a zip archive; take the score out of it. */
  async function unzip(buffer) {
    const b = new DataView(buffer), u = new Uint8Array(buffer);
    let e = u.length - 22; while (e >= 0 && b.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('This .mxl file is damaged.');
    let p = b.getUint32(e + 16, true); const files = {};
    for (let i = 0; i < b.getUint16(e + 10, true); i++) {
      const method = b.getUint16(p + 10, true), size = b.getUint32(p + 20, true), n = b.getUint16(p + 28, true), at = b.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + n)), from = at + 30 + b.getUint16(at + 26, true) + b.getUint16(at + 28, true);
      files[name] = async () => {
        const raw = u.subarray(from, from + size);
        return new TextDecoder().decode(method === 0 ? raw : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      };
      p += 46 + n + b.getUint16(p + 30, true) + b.getUint16(p + 32, true);
    }
    const box = files['META-INF/container.xml'] ? /full-path="([^"]+)"/.exec(await files['META-INF/container.xml']()) : null;
    const name = box ? box[1] : Object.keys(files).find(k => /\.(musicxml|xml)$/.test(k) && !k.startsWith('META-INF'));
    if (!name || !files[name]) throw new Error('This .mxl file holds no score.');
    return files[name]();
  }

  /** A standard MIDI file, one track to a voice. Tempo is half notes a minute. */
  function toMIDI(score, tempo, program) {
    const TPQ = 480, EIGHTH = TPQ / 2, bytes = [];
    const vlq = n => { const o = [n & 127]; while ((n >>= 7)) o.unshift(n & 127 | 128); return o; };
    const u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], str = s => [...s].map(c => c.charCodeAt(0) & 127);
    const track = d => bytes.push(...str('MTrk'), ...u32(d.length + 4), ...d, 0, 255, 47, 0);
    bytes.push(...str('MThd'), 0, 0, 0, 6, 0, 1, 0, score.voices.length + 1, TPQ >> 8, TPQ & 255);
    const us = Math.round(60e6 / (tempo * 2));
    track([0, 255, 81, 3, us >> 16 & 255, us >> 8 & 255, us & 255, 0, 255, 88, 4, 2, 1, 24, 8]);
    score.voices.forEach((v, i) => {
      const name = str(partName(score, i)), ch = i >= 9 ? i + 1 : i, ev = [];
      T.notes(v.events, i).forEach(n => { ev.push([n.end * EIGHTH, 0, n.p.m], [n.start * EIGHTH, 1, n.p.m]); });
      ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const d = [0, 255, 3, ...vlq(name.length), ...name, 0, 192 | ch, program || 0]; let t = 0;
      ev.forEach(([at, on, m]) => { d.push(...vlq(at - t), (on ? 144 : 128) | ch, m, on ? 84 : 0); t = at; });
      track(d);
    });
    return new Uint8Array(bytes);
  }

  return { toMusicXML, fromMusicXML, unzip, toMIDI, split };
});
