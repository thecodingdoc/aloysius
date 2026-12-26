/* Draws a score as SVG and answers "what is at this point?".
 *
 *   Engrave.draw(score, opt) -> { svg, width, height, at(x, y), where(v, t), systems }
 *
 * One staff space is 10 units; the page scales the whole drawing for zoom. Time runs evenly inside
 * a measure, so notes that sound together always line up. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory(require('./theory.js'), require('./glyphs.js'));
  else root.Engrave = factory(root.Theory, root.GLYPHS);
})(this, function (T, G) {
  'use strict';
  const SP = 10, M = T.MEASURE;
  // bottom: white-note number of the lowest line. line: where the clef glyph sits, in spaces from the top.
  const CLEFS = {
    treble: { name: 'Treble clef', bottom: T.pitch('E4').d, glyph: 'gClef', line: 3 },
    treble8: { name: 'Treble clef, sounding an octave lower', bottom: T.pitch('E3').d, glyph: 'gClef8vb', line: 3 },
    bass: { name: 'Bass clef', bottom: T.pitch('G2').d, glyph: 'fClef', line: 1 },
  };
  const f = n => (Math.round(n * 10) / 10).toString();
  const glyph = (name, x, y, cls) => `<path class="${cls || 'g'}" transform="translate(${f(x)} ${f(y)})" d="${G[name].d}"/>`;

  /** The clef that needs the fewest ledger lines, leaning towards the first one allowed. */
  function bestClef(ds, allowed) {
    let best = allowed[0], least = Infinity;
    for (const c of allowed) {
      const b = CLEFS[c].bottom, cost = ds.reduce((s, d) => s + Math.max(0, b - 1 - d, d - b - 9) + 0.02 * Math.abs(d - b - 4), 0) + (c === allowed[0] ? 0 : 0.7 * ds.length);
      if (cost < least - 1e-9) { least = cost; best = c; }
    }
    return best;
  }

  const finest = (score, m) => {
    let d = M;
    for (const v of score.voices) {
      if (v.role !== 'cantus') d = Math.min(d, [4, M, 4, 2, 4, 2][v.species]);
      let t = 0;
      for (const e of v.events) { if (t < (m + 1) * M && t + e.d > m * M) d = Math.min(d, e.d % 2 ? 1 : e.d === 6 ? 2 : e.d); t += e.d; if (t >= (m + 1) * M) break; }
    }
    return d;
  };
  const MEASURE_WIDTH = { 8: 66, 4: 104, 2: 164, 1: 222 };

  function draw(score, opt) {
    opt = Object.assign({ width: 900, strip: false, intervals: false, marks: {}, sel: null, hints: null, title: '' }, opt);
    const N = score.voices.length, total = Math.max(M, ...score.voices.map(v => T.length(v.events))), measures = Math.ceil(total / M);
    const left = opt.labels === false ? 16 : 92, right = 14;

    // Break into systems.
    const need = Array.from({ length: measures }, (_, m) => MEASURE_WIDTH[finest(score, m)]);
    const lines = [];
    for (let m = 0; m < measures;) {
      const head = lines.length ? 34 : 54;
      let room = opt.strip ? Infinity : opt.width - left - right - head, n = 0, used = 0;
      while (m + n < measures && (n === 0 || used + need[m + n] <= room)) used += need[m + n++];
      lines.push({ from: m, n, used, room, head }); m += n;
    }
    // Do not leave one or two measures alone on the last line.
    if (!opt.strip && lines.length > 1) {
      const z = lines[lines.length - 1], y = lines[lines.length - 2];
      while (z.n + 1 < y.n) { y.n--; z.n++; z.from--; y.used -= need[z.from]; z.used += need[z.from]; }
    }

    // Vertical room each staff needs.
    const clef = score.voices.map(v => CLEFS[v.clef] || CLEFS.treble);
    const yOf = (v, d) => 4 * SP - (d - clef[v].bottom) * SP / 2;
    const parts = [], systems = [];
    let y = opt.title ? 20 : 10, width = 0;

    const items = score.voices.map((v, i) => prepare(v, i, clef[i]));
    for (const L of lines) {
      const t0 = L.from * M, t1 = (L.from + L.n) * M;
      const stretch = opt.strip ? 1.12 : Math.min(L === lines[lines.length - 1] && lines.length > 1 ? 1.35 : 1.7, L.room / L.used);
      const ms = []; let x = left + L.head;
      for (let m = L.from; m < L.from + L.n; m++) { const w = need[m] * stretch; ms.push({ m, x, w }); x += w; }
      const xEnd = x; width = Math.max(width, xEnd + right);
      const above = [], below = [];
      for (let v = 0; v < N; v++) {
        let hi = -24, lo = 4 * SP + 24;
        items[v].forEach(o => { if (o.t < t1 && o.t >= t0 && o.pitch) { const q = yOf(v, o.pitch.d); hi = Math.min(hi, q - (o.up && o.d < 8 ? 38 : 12)); lo = Math.max(lo, q + (!o.up && o.d < 8 ? 38 : 12)); } });
        (opt.hints && opt.hints.v === v ? opt.hints.list : []).forEach(h => { const q = yOf(v, T.pitch(h.p).d); hi = Math.min(hi, q - 10); lo = Math.max(lo, q + 10); });
        above.push(-hi); below.push(lo - 4 * SP);
      }
      const staves = [];
      y += above[0];
      for (let v = 0; v < N; v++) {
        staves.push(y);
        if (v < N - 1) y += 4 * SP + Math.max(48, below[v] + (opt.intervals ? 18 : 0) + above[v + 1] - 10);
      }
      const sys = { t0, t1, ms, staves, x0: left, xEnd, top: staves[0] - above[0], bottom: y + 4 * SP + below[N - 1], head: L.head, lowRoom: below };
      systems.push(sys);
      y = sys.bottom + 22;
    }
    const height = y;

    const xAt = (sys, t) => {
      const q = sys.ms[Math.min(sys.ms.length - 1, Math.max(0, Math.floor(t / M) - sys.ms[0].m))];
      return q.x + 24 + (t - q.m * M) / M * (q.w - 30);
    };

    systems.forEach((sys, s) => {
      const { staves, xEnd, ms } = sys, bot = staves[N - 1] + 4 * SP;
      // Selected slot, behind everything.
      if (opt.sel && opt.sel.t >= sys.t0 && opt.sel.t < sys.t1) {
        const { v, t, d } = opt.sel, a = xAt(sys, t) - 13, m = ms[Math.floor(t / M) - ms[0].m];
        const b = Math.min(m.x + m.w - 3, xAt(sys, Math.min(t + d, (m.m + 1) * M - 0.001)) - 13);
        parts.push(`<rect class="slot" x="${f(a)}" y="${f(staves[v] - 14)}" width="${f(Math.max(24, b - a))}" height="${4 * SP + 28}" rx="3"/>`);
      }
      for (let v = 0; v < N; v++) {
        const top = staves[v], role = score.voices[v].role;
        parts.push(`<g class="staff ${role}${opt.active === v ? ' active' : ''}">`);
        for (let i = 0; i < 5; i++) parts.push(`<path class="line" d="M${sys.x0} ${f(top + i * SP)}H${f(xEnd)}"/>`);
        parts.push(`<g class="clef" data-clef="${v}"><title>${clef[v].name}. Click to change.</title><rect x="${sys.x0}" y="${f(top - 14)}" width="36" height="70" fill="transparent"/>${glyph(clef[v].glyph, sys.x0 + 6, top + clef[v].line * SP)}</g>`);
        if (s === 0) parts.push(glyph('cut', sys.x0 + 36, top + 2 * SP));
        if (opt.labels !== false && s === 0) parts.push(label(score, v, top, opt));
        parts.push('</g>');
      }
      // Bar lines run through every staff, so the ear and eye read down the page.
      const vline = (x, c) => `<path class="${c || 'bar'}" d="M${f(x)} ${f(staves[0])}V${f(bot)}"/>`;
      parts.push(vline(sys.x0));
      if (N > 1) parts.push(`<path class="thick" d="M${f(sys.x0 - 5)} ${f(staves[0] - 0.5)}V${f(bot + 0.5)}"/>`);
      ms.forEach((m, i) => {
        const end = m.x + m.w;
        if (s === systems.length - 1 && i === ms.length - 1) parts.push(vline(end - 7), `<path class="thick" d="M${f(end - 2)} ${f(staves[0])}V${f(bot)}"/>`);
        else parts.push(vline(end));
        if (i === 0 && s > 0) parts.push(`<text class="mno" x="${sys.x0}" y="${f(staves[0] - 10)}">${m.m + 1}</text>`);
      });
    });

    // Notes.
    score.voices.forEach((voice, v) => {
      const list = items[v];
      list.forEach((o, i) => {
        const sys = systems.find(q => o.t >= q.t0 && o.t < q.t1);
        if (!sys) return;
        const top = sys.staves[v], x = xAt(sys, o.t), key = v + ':' + o.i, mark = opt.marks[key];
        const cls = ['ev', voice.role, mark || '', opt.sel && opt.sel.v === v && o.t >= opt.sel.t && o.t < opt.sel.t + opt.sel.d ? 'sel' : ''].join(' ').trim();
        o.x = x;
        parts.push(`<g class="${cls}" data-v="${v}" data-i="${o.i}">`);
        if (o.e.p === null) {
          const grid = voice.species === 5 || voice.species === 0 ? 2 : o.d;
          for (let k = 0; k < o.d; k += grid) parts.push(`<circle class="gap" cx="${f(xAt(sys, o.t + k))}" cy="${f(top + 2 * SP)}" r="2.6"/>`);
        } else if (o.e.p === 'r') {
          const cx = o.d === 8 && o.t % M === 0 ? (xAt(sys, o.t) + xAt(sys, o.t + 7.9)) / 2 : x;
          const g = o.d >= 8 ? 'restWhole' : o.d >= 4 ? 'restHalf' : o.d >= 2 ? 'restQuarter' : 'restEighth';
          parts.push(glyph(g, cx - G[g].w / 2, top + (o.d >= 8 ? 1 : 2) * SP));
          if (o.d === 6 || o.d === 3) parts.push(glyph('dot', cx + 9, top + 1.5 * SP));
        } else {
          const yy = top + yOf(v, o.pitch.d), h = o.d >= 8 ? 'whole' : o.d >= 4 ? 'half' : 'black', hw = G[h].w / 2;
          // Ledger lines
          for (let q = top - SP; q >= yy - 0.1; q -= SP) parts.push(`<path class="ledger" d="M${f(x - hw - 4)} ${f(q)}h${f(2 * hw + 8)}"/>`);
          for (let q = top + 5 * SP; q <= yy + 0.1; q += SP) parts.push(`<path class="ledger" d="M${f(x - hw - 4)} ${f(q)}h${f(2 * hw + 8)}"/>`);
          if (mark) parts.push(`<circle class="halo" cx="${f(x)}" cy="${f(yy)}" r="13"/>`);
          parts.push(glyph(h, x - hw, yy));
          if (o.acc) parts.push(glyph(o.acc, x - hw - G[o.acc].w - 3, yy));
          if (o.d === 6 || o.d === 3 || o.d === 12) parts.push(glyph('dot', x + hw + 4, yy - (((o.pitch.d - clef[v].bottom) % 2 + 2) % 2 === 0 ? SP / 2 : 0)));
          if (o.d < 8) {
            const sx = o.up ? x + hw - 0.7 : x - hw + 0.7;
            let tip = o.up ? Math.min(yy - 35, top + 2 * SP) : Math.max(yy + 35, top + 2 * SP);
            if (o.beam) {
              const b = list[o.beam === 'start' ? i + 1 : i - 1], by = top + yOf(v, b.pitch.d);
              tip = o.up ? Math.min(yy, by, top + 5 * SP) - 32 : Math.max(yy, by, top - SP) + 32;
              if (o.beam === 'start') { const bx = xAt(sys, b.t) + (o.up ? hw - 0.7 : -hw + 0.7); parts.push(`<path class="beam" d="M${f(sx - 0.6)} ${f(tip)}H${f(bx + 0.6)}v${o.up ? 5 : -5}H${f(sx - 0.6)}z"/>`); }
            } else if (o.d === 1) parts.push(glyph(o.up ? 'flagUp' : 'flagDown', sx - 0.6, tip));
            parts.push(`<path class="stem" d="M${f(sx)} ${f(yy + (o.up ? -1.5 : 1.5))}V${f(tip)}"/>`);
          }
        }
        parts.push('</g>');
        // Tie to the next event.
        const q = list[i + 1];
        if (o.e.tie && o.pitch) {
          const yy = top + yOf(v, o.pitch.d), side = o.up && o.d < 8 || o.d >= 8 && o.pitch.d < clef[v].bottom + 4 ? 1 : -1, x1 = x + 8;
          const arc = (a, b, yv) => { const k = Math.min(9, 4 + (b - a) / 14) * side, c = (b - a) * 0.22, yo = yv + side * 6.5; return `<path class="tie ${voice.role}" d="M${f(a)} ${f(yo)}C${f(a + c)} ${f(yo + k)} ${f(b - c)} ${f(yo + k)} ${f(b)} ${f(yo)}C${f(b - c)} ${f(yo + k + 2 * side)} ${f(a + c)} ${f(yo + k + 2 * side)} ${f(a)} ${f(yo)}z"/>`; };
          if (q && q.pitch && q.pitch.s === o.pitch.s) {
            const sys2 = systems.find(z => q.t >= z.t0 && q.t < z.t1);
            if (sys2 === sys) parts.push(arc(x1, xAt(sys, q.t) - 8, yy));
            else parts.push(arc(x1, sys.xEnd - 2, yy), arc(sys2.x0 + sys2.head - 4, xAt(sys2, q.t) - 8, sys2.staves[v] + yOf(v, o.pitch.d)));
          } else if (q) parts.push(arc(x1, Math.min(sys.xEnd - 2, x1 + 24), yy));
        }
      });
    });

    // Interval of each voice above the lowest one.
    if (opt.intervals && N > 1) {
      const lineOf = score.voices.map((v, i) => T.notes(v.events, i));
      const at = (i, t) => lineOf[i].find(n => n.start <= t && t < n.end);
      for (let v = 0; v < N - 1; v++) {
        const times = [...new Set([...lineOf[v].map(n => n.start), ...lineOf[N - 1].map(n => n.start)])].sort((a, b) => a - b);
        for (const t of times) {
          const a = at(v, t), b = at(N - 1, t), sys = systems.find(z => t >= z.t0 && t < z.t1);
          if (!a || !b || !sys) continue;
          const iv = T.interval(a.p, b.p), under = a.p.m < b.p.m;
          let n = iv.num; while (n > 10 && N > 2) n -= 7;
          parts.push(`<text class="iv${T.isConsonant(iv) ? T.isPerfect(iv) ? ' perfect' : '' : ' dis'}" x="${f(xAt(sys, t))}" y="${f(sys.staves[v] + 4 * SP + sys.lowRoom[v] + 8)}">${under ? '-' : ''}${n}<title>${T.intervalName(iv)}</title></text>`);
        }
      }
    }
    // Hints: every pitch that would be accepted in the selected slot.
    if (opt.hints && opt.hints.list.length) {
      const { v, t, list } = opt.hints, sys = systems.find(z => t >= z.t0 && t < z.t1);
      if (sys) list.forEach(h => {
        const p = T.pitch(h.p), yy = sys.staves[v] + yOf(v, p.d), x = xAt(sys, t);
        parts.push(`<g class="hint ${h.level}" data-hint="${h.p}"><rect x="${f(x - 9)}" y="${f(yy - 5)}" width="18" height="10" fill="transparent"/><ellipse cx="${f(x)}" cy="${f(yy)}" rx="6.4" ry="4.3"/>${p.a ? `<text x="${f(x + 10)}" y="${f(yy + 4)}">${p.a > 0 ? '♯' : '♭'}</text>` : ''}<title>${T.pretty(h.p)}${h.text ? ': ' + esc(h.text) : ''}</title></g>`);
      });
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="score" viewBox="0 0 ${f(width)} ${f(height)}" width="${f(width * (opt.zoom || 1))}" height="${f(height * (opt.zoom || 1))}">${parts.join('')}</svg>`;

    /** Screen point (in drawing units) -> voice, time and white-note number. */
    function at(x, yy) {
      let sys = systems[0];
      for (const z of systems) if (yy > z.top - 11) sys = z;
      let v = 0;
      for (let i = 1; i < N; i++) if (Math.abs(yy - sys.staves[i] - 20) < Math.abs(yy - sys.staves[v] - 20)) v = i;
      const d = clef[v].bottom + Math.round((sys.staves[v] + 4 * SP - yy) / (SP / 2));
      if (x < sys.ms[0].x - 6 || x > sys.xEnd + 4) return { v, t: null, d, sys };
      const m = [...sys.ms].reverse().find(q => x >= q.x) || sys.ms[0];
      const t = m.m * M + Math.max(0, Math.min(M - 0.01, (x - m.x - 24 + 11) / (m.w - 30) * M));
      return { v, t, d, sys };
    }
    function where(v, t) {
      const sys = systems.find(z => t >= z.t0 && t < z.t1) || systems[systems.length - 1];
      return { x: t >= sys.t1 ? sys.xEnd : xAt(sys, t), top: sys.staves[0] - 14, bottom: sys.staves[N - 1] + 54, staff: sys.staves[v || 0], sys };
    }
    return { svg, width, height, at, where, systems, yOf: (v, d, sys) => sys.staves[v] + yOf(v, d) };
  }

  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  function label(score, v, top, opt) {
    const voice = score.voices[v], alone = score.voices.length === 1, name = alone || voice.role === 'cantus' ? 'Cantus' : score.voices.length === 2 && score.voices.some(x => x.role === 'cantus') ? 'Your line' : 'Voice ' + (v + 1);
    const muted = opt.muted && opt.muted[v];
    return `<g class="label" data-voice="${v}"><title>${muted ? 'Silent in playback. Click to hear it.' : 'Heard in playback. Click to silence it.'}</title><rect x="0" y="${f(top - 6)}" width="78" height="52" fill="transparent"/><text x="78" y="${f(top + 18)}">${name}</text><text class="sub" x="78" y="${f(top + 34)}">${muted ? 'silent' : alone || voice.role === 'cantus' || opt.printed ? '' : ['', '1st species', '2nd species', '3rd species', '4th species', '5th species'][voice.species] || ''}</text></g>`;
  }

  /** Stem direction, accidentals and beams for one voice. */
  function prepare(voice, v, clef) {
    const out = [], mid = clef.bottom + 4;
    let t = 0;
    voice.events.forEach((e, i) => { out.push({ e, i, t, d: e.d, pitch: e.p && e.p !== 'r' ? T.pitch(e.p) : null }); t += e.d; });
    let bar = -1, now = {}, before = {};
    out.forEach((o, i) => {
      const b = Math.floor(o.t / M);
      if (b !== bar) { before = b === bar + 1 ? now : {}; now = {}; bar = b; }
      if (!o.pitch) return;
      o.up = o.pitch.d < mid;
      const back = out[i - 1], held = back && back.e.tie && back.pitch && back.pitch.s === o.pitch.s;
      const state = o.pitch.d in now ? now[o.pitch.d] : 0;
      if (!held && (o.pitch.a !== state || (o.pitch.a === 0 && !(o.pitch.d in now) && before[o.pitch.d]))) o.acc = o.pitch.a > 0 ? 'sharp' : o.pitch.a < 0 ? 'flat' : 'natural';
      if (!held || o.pitch.a) now[o.pitch.d] = held ? (now[o.pitch.d] || 0) : o.pitch.a;
    });
    for (let i = 0; i + 1 < out.length; i++) {
      const a = out[i], b = out[i + 1];
      if (a.d === 1 && b.d === 1 && a.pitch && b.pitch && a.t % 2 === 0) {
        a.beam = 'start'; b.beam = 'end';
        a.up = b.up = a.pitch.d + b.pitch.d < 2 * mid;
      }
    }
    return out;
  }

  return { draw, CLEFS, bestClef };
});
