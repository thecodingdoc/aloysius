/* The page: exercises on the left, the score in the middle, corrections on the right.
 * Everything musical lives in the other files; this one holds the state and the controls. */
(function () {
  'use strict';
  const T = Theory, M = T.MEASURE;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const copy = x => JSON.parse(JSON.stringify(x));
  const MODE_KEYS = ['D', 'E', 'F', 'G', 'A', 'C'];
  const COUNT = ['', 'one voice', 'two voices', 'three voices', 'four voices', 'five voices', 'six voices', 'seven voices', 'eight voices'];
  const PLACE = { 2: ['below', 'above'], 3: ['lowest', 'in the middle', 'highest'], 4: ['lowest', 'voice 3 of 4', 'voice 2 of 4', 'highest'] };
  /** Where the cantus is, in words: n voices, the cantus being voice c from the top (0 is highest). */
  const placed = (n, c) => (n === 4 && c > 0 && c < 3 ? 'in voice ' + (c + 1) : PLACE[n] ? PLACE[n][n - 1 - c] : 'given');
  const SPECIES_NAME = n => (n === 6 ? 'Several species together' : T.SPECIES[n]);

  /* ---- Storage. The page works without it; it just forgets. ---- */
  const Store = {
    get(k, or) { try { const v = localStorage.getItem('aloysius:' + k); return v === null ? or : JSON.parse(v); } catch (e) { return or; } },
    set(k, v) { try { localStorage.setItem('aloysius:' + k, JSON.stringify(v)); return true; } catch (e) { if (!Store.warned) { Store.warned = true; toast('This browser is not keeping your work. Use More, then Save a backup.'); } return false; } },
    del(k) { try { localStorage.removeItem('aloysius:' + k); } catch (e) { /* nothing to remove */ } },
    pieces() { const out = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('aloysius:piece:')) { const p = JSON.parse(localStorage.getItem(k)); out[p.id] = p; } } } catch (e) { /* unreadable */ } return out; },
  };

  const DEFAULTS = { live: true, intervals: false, zoom: 1.15, strip: false, clefs: 'treble', theme: 'system', instrument: 'piano', volume: 0.8, a4: 440, tempo: 72, context: true, audition: true, loop: false,
    lib: 'fux', tab: 'check', parts: 2, open: [1], last: null,
    rules: { exercise: { preset: 'fux', levels: {} }, free: { preset: 'free', levels: {} } },
    form: { mode: 'any', length: 11, species: 1, voices: 2, place: 0, moving: 0 }, own: { mode: 'D', length: 11 }, free: { mode: 'D', length: 12, voices: 2 } };
  const set = Object.assign({}, DEFAULTS, Store.get('settings', {}));
  ['form', 'own', 'free', 'rules'].forEach(k => { set[k] = Object.assign({}, DEFAULTS[k], set[k]); });
  const saveSettings = () => Store.set('settings', set);
  /** Exercises and free writing each remember their own rules. */
  const ruleSet = p => set.rules[p.kind === 'free' ? 'free' : 'exercise'];
  const levels = p => { const q = ruleSet(p); return Object.assign({}, Rules.PRESETS[q.preset] || Rules.PRESETS.fux, q.levels); };

  const pieces = Store.pieces();
  const undoOf = new Map();
  const state = { piece: null, answer: null, sel: { v: 0, t: 0 }, last: null, dur: 4, dot: false, hint: false, result: null, checked: false, openIssue: null, page: null, muted: {}, drawing: null, busy: null };

  /* ---- Making pieces ---- */
  const allowed = () => (set.clefs === 'treble' ? ['treble', 'treble8'] : ['treble', 'treble8', 'bass'].slice(0, 1).concat('bass'));
  const pitches = ev => ev.filter(e => e.p && e.p !== 'r').map(e => T.pitch(e.p).d);
  function guessRange(voices, v) {
    const c = voices.findIndex(x => x.role === 'cantus');
    if (c < 0) { const N = voices.length; const mid = T.pitch('C4').d + Math.round((N - 1) * 1.9) - v * 4 + (N < 4 ? 2 : 0); return [mid - 4, mid, mid + 4]; }
    const cp = pitches(voices[c].events), N = voices.length, gap = [0, 0, 5, 4.5, 3.5][Math.min(4, N)];
    const mid = Math.round((Math.max(...cp) + Math.min(...cp)) / 2 + gap * (c - v));
    return [mid - 4, mid, mid + 4];
  }
  function giveClefs(voices, model) {
    voices.forEach((x, v) => { const ds = pitches(model ? model[v] : x.events); x.clef = Engrave.bestClef(ds.length ? ds : guessRange(voices, v), allowed()); });
    return voices;
  }
  function fuxPiece(x) {
    const solution = x.score.map(T.parse), measures = T.length(solution[0]) / M;
    const voices = solution.map((ev, i) => (i === x.cf ? { role: 'cantus', species: 0, events: ev } : { role: 'counterpoint', species: x.sp[i], events: Edit.blank(x.sp[i], measures) }));
    giveClefs(voices, solution);
    return { id: 'fux:' + x.fig, kind: 'fux', fig: x.fig, title: 'Fux, figure ' + x.fig, final: x.final, species: x.species, voices };
  }
  function setPiece(cantus, final, f, title) {
    const N = f.voices, cf = N - 1 - Math.min(f.place, N - 1), len = cantus.length;
    const mine = [...Array(N).keys()].filter(i => i !== cf), moving = mine[Math.min(f.moving, mine.length - 1)];
    const voices = [...Array(N).keys()].map(i => (i === cf ? { role: 'cantus', species: 0, events: cantus.map(p => ({ p, d: M })) } : { role: 'counterpoint', species: i === moving ? f.species : 1, events: Edit.blank(i === moving ? f.species : 1, len) }));
    giveClefs(voices);
    return { id: 'set:' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), kind: 'set', title, final, species: f.species, voices };
  }
  /** Move a cantus to an octave that leaves room for the other voices. */
  function place(cantus, f) {
    const top = f.place === f.voices - 1, bottom = f.place === 0, d0 = T.pitch(cantus[0]).d; let by = 0;
    if (f.voices > 2 && bottom && d0 >= T.pitch('C4').d) by = -7;
    if (f.voices > 2 && top && d0 < T.pitch('C4').d) by = 7;
    if (f.voices === 2 && bottom && d0 >= T.pitch('F4').d) by = -7;
    return by ? cantus.map(p => { const q = T.pitch(p); return T.spell(q.d + by, q.a); }) : cantus;
  }
  function describe(p) {
    const n = p.voices.length, mode = T.MODES[p.final], c = p.voices.findIndex(v => v.role === 'cantus');
    if (p.kind === 'cantus') return `Your own cantus firmus. ${mode}.`;
    if (p.kind === 'free') return `Free counterpoint in ${COUNT[n]}. ${mode}.`;
    const where = c < 0 ? '' : `, cantus ${placed(n, c)}`;
    return `${SPECIES_NAME(p.species)}${p.species === 6 ? '' : ' in ' + COUNT[n]}. ${mode}${where}.`;
  }
  const blankLine = v => v.events.every(e => !e.p || e.p === 'r');
  function progress(p) {
    const mine = p.voices.filter(v => v.role !== 'cantus');
    if (mine.every(blankLine)) return '';
    if (p.kind === 'cantus') return mine[0].events.every(e => e.p) ? 'done' : 'some';
    return Rules.check(p, levels(p)).clean ? 'done' : 'some';
  }

  /* ---- Opening and saving ---- */
  function open(p, keepTab) {
    Sound.stop(); stopSolver();
    state.piece = p; state.answer = null; state.last = null; state.muted = {}; state.checked = false; state.openIssue = null; state.hint = false; state.page = null; state.dot = false;
    state.dur = 4;
    state.sel = firstGap(p) || { v: Math.max(0, p.voices.findIndex(v => v.role !== 'cantus')), t: 0 };
    set.last = p.id; saveSettings();
    if (!keepTab && set.tab === 'rules') set.tab = 'check';
    render(); drawLibrary(); $('#sheet').scrollTo(0, 0);
    const row = document.querySelector('.row[aria-current="true"]'); if (row) row.scrollIntoView({ block: 'nearest' });
  }
  function openId(id) {
    if (pieces[id]) return open(copy(pieces[id]));
    if (id && id.startsWith('fux:')) { const x = FUX.find(q => 'fux:' + q.fig === id); if (x) return open(fuxPiece(x)); }
    open(fuxPiece(FUX[0]));
  }
  function firstGap(p) {
    let best = null;
    // One voice at a time: finish the first unfinished line.
    p.voices.forEach((v, i) => { if (v.role === 'cantus' || best) return; const k = v.events.findIndex(e => e.p === null); if (k >= 0) best = { v: i, t: Edit.startOf(v.events, k) }; });
    return best;
  }
  function keep() {
    const p = state.piece, was = pieces[p.id] ? pieces[p.id].status : '';
    p.status = progress(p); p.updated = Date.now();
    if (!p.status && p.kind === 'fux') { delete pieces[p.id]; Store.del('piece:' + p.id); } else { pieces[p.id] = copy(p); Store.set('piece:' + p.id, p); }
    if (p.status !== was || set.lib === 'saved') drawLibrary();
  }
  function change(v, events, next) {
    const p = state.piece;
    if (T.format(events) === T.format(p.voices[v].events)) return false;
    pushUndo(); p.voices[v].events = events;
    if (next !== undefined) state.sel = { v, t: next };
    state.checked = false; keep(); return true;
  }
  function pushUndo() {
    const p = state.piece; if (!undoOf.has(p.id)) undoOf.set(p.id, { past: [], future: [] });
    const u = undoOf.get(p.id); u.past.push(snapshot()); if (u.past.length > 300) u.past.shift(); u.future = [];
  }
  const snapshot = () => JSON.stringify({ voices: state.piece.voices, sel: state.sel });
  function travel(from, to) {
    const u = undoOf.get(state.piece.id); if (state.answer || !u || !u[from].length) return;
    u[to].push(snapshot()); const s = JSON.parse(u[from].pop());
    state.piece.voices = s.voices; state.sel = s.sel; state.last = null; state.checked = false; keep(); render();
  }

  /* ---- Entering notes ---- */
  const voice = () => state.piece.voices[state.sel.v];
  const length = () => (state.dot && state.dur > 1 ? state.dur * 1.5 : state.dur);
  const flexible = v => !Edit.fixed(v.species);
  const shown = () => state.answer || state.piece;
  const total = () => T.length(state.piece.voices[0].events);

  function nearPitch(letter, v, t) {
    const ev = state.piece.voices[v].events, before = T.notes(ev, v).filter(n => n.start < t).pop();
    const ref = before ? before.p.d : guessRange(state.piece.voices, v)[1];
    const l = T.LETTERS.indexOf(letter); let best = null;
    for (let o = 1; o <= 7; o++) { const d = 7 * o + l; if (best === null || Math.abs(d - ref) < Math.abs(best - ref)) best = d; }
    return T.spell(best, 0);
  }
  /** Write a pitch, a rest or a gap at the cursor. */
  function enter(p, at) {
    const v = at ? at.v : state.sel.v, t = at ? at.t : state.sel.t, line = state.piece.voices[v];
    if (!line || line.role === 'cantus' || state.answer) return;
    const z = Edit.slot(line.events, t), when = flexible(line) ? t : z.start;
    let d = length();
    if (flexible(line) && t >= total() - M && state.piece.kind !== 'free') d = M;             // the last measure is one whole note
    const r = Edit.put(line.events, flexible(line) && t >= total() - M && d === M ? total() - M : t, p, d, line.species);
    const nx = Edit.slot(r.events, r.next), go = p !== null && nx.p === null && r.next !== when;
    change(v, r.events, go ? r.next : when);
    state.last = p && p !== 'r' ? { v, t: when } : null;
    if (!go) state.last = null;
    render();
    if (p && p !== 'r') hear(v, when);
    reveal();
  }
  /** The note that arrows, accidentals and ties act on: the selected one, or the one just written. */
  function target() {
    const z = Edit.slot(voice().events, state.sel.t);
    if (z.p && z.p !== 'r') return state.sel;
    if (state.last && state.last.v === state.sel.v) return state.last;
    return null;
  }
  function nudge(steps, alter) {
    if (state.answer) return;
    const at = target();
    if (!at) { if (steps) enter(T.spell(refPitch(), 0)); return; }
    const line = state.piece.voices[at.v]; if (line.role === 'cantus') return;
    const next = Edit.shift(line.events, at.t, steps, alter, line.species), sel = state.sel, last = state.last;
    if (change(at.v, next)) { state.sel = sel; state.last = last; render(); hear(at.v, at.t); }
  }
  const refPitch = () => { const ev = voice().events, b = T.notes(ev, 0).filter(n => n.start < state.sel.t).pop(); return b ? b.p.d : guessRange(state.piece.voices, state.sel.v)[1]; };
  function accidental(a) {
    const at = target(); if (!at || state.answer) return;
    const p = T.pitch(Edit.slot(state.piece.voices[at.v].events, at.t).p); if (p.a !== a) nudge(0, a - p.a);
  }
  function setLength(d) {
    if (state.answer || !flexible(voice())) return;
    const z = Edit.slot(voice().events, state.sel.t);
    if (d === 'dot') state.dot = !state.dot; else { state.dur = d; state.dot = false; }
    if (z.p && z.p !== 'r') change(state.sel.v, Edit.resize(voice().events, z.start, length()), z.start);
    render();
  }
  function tie() {
    const at = target(); if (!at || state.answer) return;
    const line = state.piece.voices[at.v], ev = Edit.toggleTie(line.events, at.t, line.species, length());
    if (change(at.v, ev)) {
      const z = Edit.slot(ev, at.t), after = z.start + z.d;
      state.sel = { v: at.v, t: after < total() && Edit.slot(ev, after).p === null ? after : z.start }; render(); hear(at.v, at.t);
    }
  }
  function clear() {
    if (state.answer) return;
    const z = Edit.slot(voice().events, state.sel.t);
    if (z.p === null) { const at = state.last || prevSlot(); if (at) { state.sel = { v: at.v, t: at.t }; if (Edit.slot(voice().events, at.t).p !== null) enter(null); else render(); } } else enter(null);
  }
  const starts = v => { const ev = shown().voices[v].events, out = []; let t = 0; ev.forEach((e, i) => { const held = i && ev[i - 1].tie && ev[i - 1].p === e.p; if (!held) out.push(t); t += e.d; }); return out; };
  const prevSlot = () => { const s = starts(state.sel.v).filter(t => t < state.sel.t).pop(); return s === undefined ? null : { v: state.sel.v, t: s }; };
  function move(by) {
    const list = starts(state.sel.v), t = by > 0 ? list.find(x => x > state.sel.t) : list.filter(x => x < state.sel.t).pop();
    if (t === undefined) return;
    select(state.sel.v, t, true);
  }
  function changeVoice(by) {
    const vs = shown().voices, ok = vs.map((_, i) => i).filter(i => state.answer || vs[i].role !== 'cantus');
    const k = ok.indexOf(state.sel.v), v = ok[(k + by + ok.length) % ok.length];
    select(v, Edit.slot(vs[v].events, state.sel.t).start, false);
  }
  function select(v, t, play) {
    state.sel = { v, t }; state.last = null; render();
    const z = Edit.slot(shown().voices[v].events, t);
    if (play && set.audition && z.p && z.p !== 'r') hear(v, z.start, true);
    reveal();
  }

  /* ---- Sound ---- */
  function hear(v, t) {
    if (Sound.playing()) return;
    const s = shown(), z = Edit.slot(s.voices[v].events, t); if (!z.p || z.p === 'r') return;
    const ms = [T.pitch(z.p).m];
    if (set.context) s.voices.forEach((x, i) => { if (i !== v && !state.muted[i]) { const n = Edit.slot(x.events, t); if (n.p && n.p !== 'r') ms.push(T.pitch(n.p).m); } });
    Sound.chord(ms, 0.75);
  }
  /** Play or stop. With fromStart, begin at the first measure, also when it is already playing. */
  function togglePlay(fromStart) {
    if (Sound.playing()) { if (togglePlay.halt) togglePlay.halt(); Sound.stop(); if (!fromStart) return; }
    const s = shown(), notes = s.voices.flatMap((x, i) => (state.muted[i] ? [] : T.notes(x.events, i).map(n => ({ m: n.p.m, start: n.start, end: n.end, v: i }))));
    if (!notes.length) { toast('There is nothing to play yet.'); return; }
    const z = Edit.slot(s.voices[state.sel.v].events, state.sel.t), from = !fromStart && z.p && z.p !== 'r' && z.start < total() - M ? z.start : 0;
    let done = false;
    const go = start => Sound.play(notes, { from: start, onTime: showHead, onEnd() { if (done) return; const stopped = !Sound.playing() && set.loop && !go.stop; if (stopped) { setTimeout(() => { if (!go.stop && state.playing) go(from); }, 0); } else end(); } });
    const end = () => { done = true; state.playing = false; $('#playhead').hidden = true; drawPlay(); };
    togglePlay.halt = () => { go.stop = true; };
    state.playing = true; go(from); drawPlay();
  }
  /** Where the drawing starts inside the scrolling sheet. */
  function origin() { const a = $('#score .score').getBoundingClientRect(), sheet = $('#sheet'), b = sheet.getBoundingClientRect(); return { x: a.left - b.left + sheet.scrollLeft, y: a.top - b.top - sheet.clientTop + sheet.scrollTop }; }
  function showHead(t) {
    const d = state.drawing; if (!d) return;
    const at = d.where(0, t), k = set.zoom, box = origin(), head = $('#playhead'), sheet = $('#sheet');
    head.hidden = false; const x = box.x + at.x * k, y = box.y + at.top * k;
    head.style.transform = `translate(${x}px, ${y}px)`; head.style.height = (at.bottom - at.top) * k + 'px';
    if (y + (at.bottom - at.top) * k > sheet.scrollTop + sheet.clientHeight || y < sheet.scrollTop) sheet.scrollTo({ top: Math.max(0, y - 20) });
    if (set.strip && (x > sheet.scrollLeft + sheet.clientWidth - 60 || x < sheet.scrollLeft)) sheet.scrollTo({ left: Math.max(0, x - 120) });
  }
  function drawPlay() { const b = $('#play'); b.textContent = state.playing ? 'Stop' : 'Play'; }

  /* ---- Drawing ---- */
  function render(printing) {
    const s = shown(), p = state.piece, sheet = $('#sheet');
    const lv = levels(p), own = p.kind === 'cantus';
    state.result = own ? checkCantus(s) : (set.live || state.checked || state.answer) ? Rules.check(s, lv) : null;
    const marks = {};
    if (state.result) state.result.issues.forEach(i => i.notes.forEach((n, k) => {
      const open = state.openIssue === issueKey(i);
      if (k && !open) return;
      n.ev.forEach(e => { const key = n.v + ':' + e, was = marks[key]; if (!was || (i.level === 'error' && !was.startsWith('error')) || open) marks[key] = i.level + (open ? ' lit' : ''); });
    }));
    const line = s.voices[state.sel.v], z = Edit.slot(line.events, state.sel.t);
    const sel = { v: state.sel.v, t: z.p === null && flexible(line) ? state.sel.t : z.own, d: z.p === null && flexible(line) ? Math.min(length(), z.own + z.ownD - state.sel.t) : z.ownD };
    const room = printing ? 760 : Math.max(420, (sheet.clientWidth - 38) / set.zoom);
    const hints = state.hint && !state.answer && !own ? { v: state.sel.v, t: sel.t, list: suggestions() } : null;
    state.drawing = Engrave.draw({ ...s, title: '' }, { width: room, zoom: printing ? 1 : set.zoom, strip: set.strip && !printing, intervals: set.intervals, marks: printing ? {} : marks, sel: printing ? null : sel, active: state.sel.v, hints, muted: state.muted, printed: printing });
    $('#score').innerHTML = state.drawing.svg;
    $('#score .score').classList.toggle('fixed', !!state.answer);
    drawHead(); drawTools(); drawTeacher(); drawReadout();
  }
  function checkCantus(s) {
    const ev = s.voices[0].events, missing = ev.filter(e => e.p === null).length;
    const list = missing ? [] : Cantus.problems(ev.map(e => T.pitch(e.p === 'r' ? 'C4' : e.p).d));
    const odd = ev.map((e, i) => [e, i]).filter(([e]) => e.p && e.p !== 'r' && T.pitch(e.p).a).map(([e, i]) => ({ rule: 'accidental', level: 'caution', t: i * M, v: 0, notes: [{ v: 0, ev: [i] }], text: `${T.pretty(e.p)} is outside the mode.` }));
    return { issues: odd.concat(list.map(q => ({ rule: null, level: 'error', t: q.at[0] * M, v: 0, notes: q.at.map(i => ({ v: 0, ev: [i] })), text: q.text }))).sort((a, b) => a.t - b.t), missing, complete: !missing, clean: !missing && !list.length };
  }
  function reveal() {
    const d = state.drawing, sheet = $('#sheet'); if (!d) return; const box = origin();
    const at = d.where(state.sel.v, state.sel.t), k = set.zoom, y0 = box.y + at.top * k, y1 = box.y + at.bottom * k, x = box.x + at.x * k;
    if (y1 > sheet.scrollTop + sheet.clientHeight) sheet.scrollTop = y1 - sheet.clientHeight + 16; if (y0 < sheet.scrollTop) sheet.scrollTop = Math.max(0, y0 - 16);
    if (x > sheet.scrollLeft + sheet.clientWidth - 50) sheet.scrollLeft = x - sheet.clientWidth / 2; if (x < sheet.scrollLeft + 40) sheet.scrollLeft = Math.max(0, x - 160);
  }

  /** Every pitch the checker would accept at the cursor. */
  function suggestions() {
    const p = state.piece, v = state.sel.v, line = p.voices[v]; if (line.role === 'cantus') return [];
    const t = state.sel.t, lv = levels(p), d0 = refPitch(), out = [], end = total();
    const lead = (T.LETTERS.indexOf(p.final) + 6) % 7, bottom = Engrave.CLEFS[line.clef].bottom;
    // An entry can also spoil what came before it, so compare with the corrections already there.
    const old = new Set(Rules.check(p, lv).issues.map(issueKey));
    const lo = Math.max(d0 - 7, bottom - 5), hi = Math.min(d0 + 7, bottom + 13);
    for (let d = lo; d <= hi; d++) {
      const alts = d % 7 === lead && 'DGA'.includes(p.final) && t >= end - 2 * M && t < end - M ? [0, 1] : d % 7 === 6 && 'DF'.includes(p.final) ? [0, -1] : [0];
      for (const a of alts) {
        const s = T.spell(d, a), r = Edit.put(line.events, t, s, flexible(line) && t >= end - M ? M : length(), line.species), voices = p.voices.slice(); voices[v] = { ...line, events: r.events };
        const z = Edit.slot(r.events, t), mine = Rules.check({ ...p, voices }, lv).issues.filter(i => !old.has(issueKey(i)) || i.notes.some(n => n.v === v && n.ev.some(e => e >= z.a && e <= z.b)));
        if (mine.some(i => i.level === 'error')) continue;
        out.push({ p: s, level: mine.length ? 'caution' : 'good', text: mine.map(i => i.text).join(' ') });
      }
    }
    return out;
  }

  function drawHead() {
    const p = state.piece, box = $('#pieceButtons');
    $('#title').textContent = state.answer ? state.answer.heading : p.title; $('#subtitle').textContent = state.answer ? state.answer.note : describe(p);
    document.title = p.title + ' - Aloysius';
    const b = [];
    if (state.busy) b.push('<button data-do="cancel">Stop looking</button>');
    else if (state.answer) { if (!state.answer.fux) b.push('<button data-do="example">Another example</button>'); b.push('<button data-do="mine">Back to mine</button>'); }
    else if (p.kind === 'fux') b.push('<button data-do="fux">Fux’s answer</button>');
    else if (p.kind === 'set') b.push('<button data-do="example">Example answer</button>');
    else if (p.kind === 'cantus') b.push(`<button data-do="use" ${p.voices[0].events.every(e => e.p) ? '' : 'disabled'}>Write counterpoint to it</button>`);
    if (!state.answer && !state.busy) b.push(`<button data-do="restart" ${p.voices.some(v => v.role !== 'cantus' && !blankLine(v)) ? '' : 'disabled'}>Start over</button>`);
    box.innerHTML = b.join('');
  }
  const noteIcon = (g, stem, flag) => `<svg viewBox="-9 -33 ${flag ? 27 : 18} 40"><g transform="translate(${-GLYPHS[g].w / 2} 0)"><path d="${GLYPHS[g].d}"/></g>${stem ? `<path class="st" d="M5.2 -1V-30"/>` : ''}${flag ? `<path transform="translate(4.6 -30)" d="${GLYPHS.flagUp.d}"/>` : ''}</svg>`;
  const signIcon = g => `<svg viewBox="-3 -16 ${GLYPHS[g].w + 6} 27"><path d="${GLYPHS[g].d}"/></svg>`;
  function drawTools() {
    const flex = !state.answer && flexible(voice()), off = state.answer ? 'disabled' : '', L = $('#lengths');
    L.hidden = !flex;
    if (flex) L.innerHTML = [[8, 'whole', 0, 0, 'Whole note (1)'], [4, 'half', 1, 0, 'Half note (2)'], [2, 'black', 1, 0, 'Quarter note (4)'], [1, 'black', 1, 1, 'Eighth note (8)']].map(([d, g, s, f, n]) => `<button data-len="${d}" aria-pressed="${state.dur === d}" title="${n}" aria-label="${n}">${noteIcon(g, s, f)}</button>`).join('') + `<button data-len="dot" aria-pressed="${state.dot}" title="Dotted (.)" aria-label="Dotted"><svg viewBox="-9 -33 18 40"><circle r="3.4" cy="-3"/></svg></button>`;
    $('#edits').innerHTML = `<button data-acc="-1" ${off} title="Flat (−)" aria-label="Flat">${signIcon('flat')}</button><button data-acc="0" ${off} title="Natural" aria-label="Natural">${signIcon('natural')}</button><button data-acc="1" ${off} title="Sharp (+)" aria-label="Sharp">${signIcon('sharp')}</button><button data-act="tie" ${off} title="Tie to the next note (T)">Tie</button><button data-act="rest" ${off} title="Rest (R)">Rest</button><button data-act="clear" ${off} title="Clear the note (Delete)">Clear</button>`;
    const u = undoOf.get(state.piece.id) || { past: [], future: [] };
    $('#undo').disabled = !!state.answer || !u.past.length; $('#redo').disabled = !!state.answer || !u.future.length;
    $('#hint').disabled = !!state.answer || state.piece.kind === 'cantus'; $('#hint').setAttribute('aria-pressed', state.hint); $('#intervals').setAttribute('aria-pressed', set.intervals);
    $('#tempo').value = set.tempo; $('#tempoOut').textContent = set.tempo; drawPlay();
  }
  function drawReadout() {
    const s = shown(), v = state.sel.v, at = state.last && !state.answer ? state.last : state.sel, z = Edit.slot(s.voices[v].events, at.t), m = Math.floor(z.own / M) + 1;
    let text = `Measure ${m}. `;
    if (z.p === null) text += 'Empty. Type A to G, or click the staff.';
    else if (z.p === 'r') text += 'Rest.';
    else {
      text = `Measure ${Math.floor(z.start / M) + 1}. ${T.pretty(z.p)}`;
      const other = s.voices.length === 2 ? 1 - v : v === s.voices.length - 1 ? -1 : s.voices.length - 1;
      if (s.voices.length > 1 && other >= 0) {
        const o = Edit.slot(s.voices[other].events, z.start);
        if (o.p && o.p !== 'r') { const a = T.pitch(z.p), b = T.pitch(o.p), iv = T.interval(a, b), name = T.intervalName(iv); text += `, ${/^(aug|oct|ele)/.test(name) ? 'an' : 'a'} ${name}${iv.s === 0 ? ' with' : a.m > b.m ? ' above' : ' below'} the ${s.voices[other].role === 'cantus' ? 'cantus' : other === s.voices.length - 1 ? 'lowest voice' : 'other voice'}`; }
      }
      text += '.';
    }
    $('#readout').textContent = text;
  }

  /* ---- Corrections, guide and rules ---- */
  const issueKey = i => i.rule + '|' + i.t + '|' + i.v + '|' + i.text;
  function drawTeacher() {
    document.querySelectorAll('#teachTabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === set.tab));
    const box = $('#teachBody'), top = box.dataset.tab === set.tab ? box.scrollTop : 0; box.dataset.tab = set.tab;
    box.innerHTML = set.tab === 'guide' ? guideHTML() : set.tab === 'rules' ? rulesHTML() : checkHTML();
    box.scrollTop = top;
  }
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  function checkHTML() {
    const r = state.result, p = state.piece;
    const live = state.answer || p.kind === 'cantus' ? '' : `<label class="tick"><input type="checkbox" id="live" ${set.live ? 'checked' : ''}> Check while I write</label>`;
    if (!r) return live + `<p class="verdict">Ready when you are</p><p class="sub">Write your line, then ask for a check.</p><p style="margin-top:14px"><button class="btn" data-do="check">Check my work</button></p>`;
    const err = r.issues.filter(i => i.level === 'error').length, cau = r.issues.length - err;
    let head;
    if (state.answer) head = `<p class="verdict">${err || cau ? 'What the checker says about it' : 'The checker finds nothing to correct'}</p><p class="sub">${err || cau ? `${plural(err, 'error')}, ${plural(cau, 'caution')}.${state.answer.fux ? ' Fux bends his own rules when a line needs it.' : ''}` : ''}</p>`;
    else if (r.complete && !err) head = `<p class="verdict good">${cau ? 'No errors' : 'Well done. Nothing to correct.'}</p><p class="sub">${cau ? `${plural(cau, 'thing')} worth a second look.` : p.kind === 'fux' ? 'Compare it with Fux’s answer, or try the next figure.' : 'Play it through and listen to each voice.'}</p>`;
    else head = `<p class="verdict">${err ? plural(err, 'error') : r.missing === p.voices.reduce((s, v) => s + v.events.filter(e => e.p === null).length, 0) && p.voices.every(v => v.role === 'cantus' || blankLine(v)) ? 'Your turn' : 'Good so far'}</p><p class="sub">${r.missing ? 'Fill in the open circles.' : ''}${cau ? ` ${plural(cau, 'caution')}.` : ''}</p>`;
    const list = r.issues.map(i => {
      const key = issueKey(i), open = state.openIssue === key, info = i.rule && Rules.INFO[i.rule];
      return `<li><button class="issue ${i.level}" data-issue="${esc(key)}" aria-expanded="${open}"><span class="m" title="Measure">${i.t === null ? '' : Math.floor(i.t / M) + 1}</span><span class="t">${esc(i.text)}</span></button>${open && info ? `<div class="why"><b>${esc(info.name)}</b><p>${esc(info.why)}</p><p class="origin">${info.fux ? 'From Fux.' : 'From later teachers.'} <button class="link" data-rule="${i.rule}">Change this rule</button></p></div>` : ''}</li>`;
    }).join('');
    return live + head + (list ? `<ul class="issues">${list}</ul>` : '');
  }
  function guideHTML() {
    const p = state.piece, natural = p.kind === 'cantus' ? 'cantus' : p.kind === 'free' ? 'free' : String(p.species), page = state.page || natural;
    const pages = [['basics', 'Basics'], ['1', 'First'], ['2', 'Second'], ['3', 'Third'], ['4', 'Fourth'], ['5', 'Fifth'], ['many', '3 and 4 voices'], ['cantus', 'Cantus'], ['free', 'Free']];
    return `<div class="pages">${pages.map(([k, n]) => `<button data-page="${k}" aria-current="${k === page}">${n}</button>`).join('')}</div><h3>${GUIDE[page].title}</h3><div class="prose">${GUIDE[page].html}</div>`;
  }
  function rulesHTML() {
    const lv = levels(state.piece), q = ruleSet(state.piece), custom = Object.keys(q.levels).length;
    return `<label class="preset"><span class="sub">Start from</span><select id="preset"><option value="fux" ${q.preset === 'fux' ? 'selected' : ''}>Fux</option><option value="later" ${q.preset === 'later' ? 'selected' : ''}>Later textbooks (stricter on melody)</option><option value="free" ${q.preset === 'free' ? 'selected' : ''}>Free counterpoint</option></select></label>` +
      `<p class="sub">${custom ? `${plural(custom, 'rule')} changed. <button class="link" data-do="resetRules">Undo my changes</button>` : state.piece.kind === 'free' ? 'These rules are for free counterpoint only.' : 'Change any rule below. An exercise counts as finished when no errors are left.'}</p>` +
      Rules.CATALOG.map(g => `<h4>${g.group}</h4>` + g.rules.map(r => `<div class="rule" id="rule-${r.id}"><b>${esc(r.name)}</b><select data-level="${r.id}" class="${lv[r.id]}" aria-label="${esc(r.name)}">${['error', 'caution', 'off'].map(x => `<option value="${x}" ${lv[r.id] === x ? 'selected' : ''}>${{ error: 'Error', caution: 'Caution', off: 'Off' }[x]}</option>`).join('')}</select><p>${esc(r.why)} ${r.fux ? '' : '<i>Later practice.</i>'}</p></div>`).join('')).join('');
  }

  /* ---- The library ---- */
  /** The outline of a melody, drawn small. */
  function shape(ev, of = 'The outline of the cantus firmus') {
    const ds = pitches(ev), lo = Math.min(...ds), hi = Math.max(...ds), n = ds.length;
    return `<span title="${of}"><svg width="50" height="20" viewBox="0 0 50 20" aria-hidden="true"><path class="shape" d="${ds.map((d, i) => `${i ? 'L' : 'M'}${(1 + i * 48 / (n - 1)).toFixed(1)} ${(18 - (d - lo) / Math.max(1, hi - lo) * 16).toFixed(1)}`).join('')}"/></svg></span>`;
  }
  const mark = s => `<span class="mark ${s || ''}" title="${s === 'done' ? 'Finished' : s === 'some' ? 'Started' : 'Not started'}"></span>`;
  const options = (list, now) => list.map(([v, n]) => `<option value="${v}" ${String(v) === String(now) ? 'selected' : ''}>${n}</option>`).join('');
  const modeOptions = (now, any) => options([...(any ? [['any', 'Any mode']] : []), ...MODE_KEYS.map(k => [k, `${T.MODES[k]} (${k})`])], now);
  function drawLibrary() {
    document.querySelectorAll('#libTabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.lib === set.lib));
    const box = $('#libBody'), top = box.dataset.lib === set.lib ? box.scrollTop : 0; box.dataset.lib = set.lib;
    box.innerHTML = { fux: libFux, random: libRandom, own: libOwn, saved: libSaved }[set.lib](); box.scrollTop = top;
  }
  function libFux() {
    const here = FUX.filter(x => x.voices === set.parts);
    return `<div class="choice" role="group" aria-label="Number of voices">${[2, 3, 4].map(n => `<button data-parts="${n}" aria-pressed="${set.parts === n}">${n} voices</button>`).join('')}</div>` +
      [1, 2, 3, 4, 5, 6].map(sp => {
        const list = here.filter(x => x.species === sp); if (!list.length) return '';
        const done = list.filter(x => (pieces['fux:' + x.fig] || {}).status === 'done').length;
        return `<details data-sp="${sp}" ${set.open.includes(sp) ? 'open' : ''}><summary><b>${SPECIES_NAME(sp)}</b><span>${done ? `${done} of ${list.length}` : list.length}</span></summary>${list.map(x => {
          const id = 'fux:' + x.fig;
          return `<button class="row" data-open="${id}" aria-current="${state.piece && state.piece.id === id}">${shape(T.parse(x.score[x.cf]))}<span>${T.MODES[x.final]}<small>cantus ${placed(x.voices, x.cf)}</small></span><span class="fig">${x.fig}${mark((pieces[id] || {}).status)}</span></button>`;
        }).join('')}</details>`;
      }).join('');
  }
  function formHTML(f, withCantus) {
    const mine = f.voices - 1;
    return `${withCantus ? `<label class="f"><span>Mode</span><select data-f="mode">${modeOptions(f.mode, true)}</select></label><label class="f"><span>Length: <b data-show="length">${f.length}</b> notes</span><input type="range" data-f="length" min="8" max="16" value="${f.length}"></label>` : ''}
      <label class="f"><span>Species</span><select data-f="species">${options([1, 2, 3, 4, 5].map(n => [n, `${T.SPECIES[n]}: ${T.SPECIES_HINT[n]}`]), f.species)}</select></label>
      <label class="f"><span>Voices</span><select data-f="voices">${options([[2, 'Two'], [3, 'Three'], [4, 'Four']], f.voices)}</select></label>
      <label class="f"><span>The cantus is</span><select data-f="place">${options(PLACE[f.voices].map((n, i) => [i, f.voices === 2 ? (i ? 'above, and you write below' : 'below, and you write above') : n]), Math.min(f.place, f.voices - 1))}</select></label>
      ${mine > 1 && f.species > 1 ? `<label class="f"><span>The moving voice is</span><select data-f="moving">${options((mine === 2 ? ['your upper voice', 'your lower voice'] : ['your highest voice', 'your middle voice', 'your lowest voice']).map((n, i) => [i, n]), Math.min(f.moving, mine - 1))}</select></label>` : ''}`;
  }
  function libRandom() {
    const has = state.piece && state.piece.voices.some(v => v.role === 'cantus');
    return `<p class="lead">A new cantus firmus every time, built to the usual rules.</p><div class="form" data-form="form">${formHTML(set.form, true)}<button class="go" data-do="random">New cantus</button>${has ? '<button class="plain" data-do="same">Keep the cantus on screen</button>' : ''}</div>`;
  }
  function libOwn() {
    return `<h3>Write a cantus firmus</h3><div class="form" data-form="own"><label class="f"><span>Mode</span><select data-f="mode">${modeOptions(set.own.mode)}</select></label><label class="f"><span>Length: <b data-show="length">${set.own.length}</b> notes</span><input type="range" data-f="length" min="8" max="16" value="${set.own.length}"></label><button class="go" data-do="newCantus">Start a cantus</button></div>
      <h3>Free counterpoint</h3><div class="form" data-form="free"><label class="f"><span>Mode</span><select data-f="mode">${modeOptions(set.free.mode)}</select></label><label class="f"><span>Voices</span><select data-f="voices">${options([2, 3, 4, 5, 6, 7, 8].map(n => [n, n]), set.free.voices)}</select></label><label class="f"><span>Length: <b data-show="length">${set.free.length}</b> measures</span><input type="range" data-f="length" min="4" max="40" value="${set.free.length}"></label><button class="go" data-do="newFree">Start writing</button></div>
      <h3>Open a file</h3><p class="lead">MusicXML from MuseScore, Sibelius or Finale, in 2/2 or 4/4.</p><div class="form"><button class="plain" data-do="openFile">Choose a file</button></div>`;
  }
  function libSaved() {
    const list = Object.values(pieces).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    return `${list.length ? '' : '<p class="lead">Exercises appear here once you have written something in them. They are kept in this browser.</p>'}${list.map(p => { const c = p.voices.find(v => v.role === 'cantus') || p.voices[0], ok = pitches(c.events).length > 1; return `<button class="row" data-open="${p.id}" aria-current="${state.piece.id === p.id}">${ok ? shape(c.events, p.kind === 'free' ? 'The outline of the top voice' : undefined) : '<span></span>'}<span>${esc(p.title)}<small>${esc(p.kind === 'fux' || p.kind === 'set' ? `${SPECIES_NAME(p.species)}, ${p.voices.length} voices` : describe(p))}</small></span><span class="fig">${mark(p.status)}</span></button>`; }).join('')}
      <h3>Keep a copy</h3><div class="form"><button class="plain" data-do="backup" ${list.length ? '' : 'disabled'}>Save a backup</button><button class="plain" data-do="openFile">Restore a backup</button></div>`;
  }

  /* ---- Example answers ---- */
  function stopSolver() { if (state.busy) { state.busy.stop = true; state.busy = null; } }
  async function example() {
    const p = state.piece, job = { stop: false }; stopSolver(); state.busy = job; state.answer = null; render(); toast('Looking for an answer…', true);
    const r = await Solver.solve(p, { cancelled: () => job.stop });
    if (state.busy !== job) return; state.busy = null; hideToast();
    if (!r) { render(); if (!job.stop) toast('No answer found this time. Try again, or try another cantus.'); return; }
    showAnswer({ ...r, heading: 'Example answer', note: 'Written by the computer, as one way of doing it.' });
  }
  function fuxAnswer() {
    const p = state.piece, x = FUX.find(q => q.fig === p.fig);
    showAnswer({ ...p, voices: p.voices.map((v, i) => ({ ...v, events: T.parse(x.score[i]) })), heading: 'Fux’s answer', note: `Figure ${p.fig} in Gradus ad Parnassum, 1725.`, fux: true });
  }
  function showAnswer(a) { Sound.stop(); state.answer = a; state.hint = false; state.openIssue = null; state.back = state.sel; state.sel = { v: state.sel.v, t: 0 }; set.tab = 'check'; render(); }
  function mine() { Sound.stop(); state.answer = null; state.sel = state.back || state.sel; state.openIssue = null; render(); }

  /* ---- Files ---- */
  function download(name, data, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const fileName = ext => (state.piece.title + (state.answer ? ' answer' : '')).replace(/[^\w\d]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '.' + ext;
  async function openFile(file) {
    try {
      if (/\.json$/i.test(file.name)) {
        const data = JSON.parse(await file.text()); if (!data || data.app !== 'aloysius' || !Array.isArray(data.pieces)) throw new Error('This is not an Aloysius backup.');
        const good = data.pieces.filter(validPiece); good.forEach(p => { if (!pieces[p.id] || (p.updated || 0) >= (pieces[p.id].updated || 0)) { pieces[p.id] = p; Store.set('piece:' + p.id, p); } });
        set.lib = 'saved'; saveSettings(); drawLibrary(); toast(`${plural(good.length, 'exercise')} restored.`); return;
      }
      const text = /\.mxl$/i.test(file.name) ? await Files.unzip(await file.arrayBuffer()) : await file.text();
      const got = Files.fromMusicXML(text), n = got.voices.length;
      if (n > 8) throw new Error(`This score has ${n} parts. Aloysius can open up to eight.`);
      const len = Math.max(...got.voices.map(v => T.length(v.events))); got.voices.forEach(v => { while (T.length(v.events) < len) v.events.push({ p: null, d: M }); });
      // The cantus is the part with that name, or one of Fux's, or the only one all in whole notes.
      const named = got.voices.findIndex(v => /cantus|c\.\s*f/i.test(v.name) && whole(v)), contour = v => { const d = pitches(v.events); return d.map(x => x - d[0]).join(); };
      const known = new Set(FUX.map(x => contour({ events: T.parse(x.score[x.cf]) }))), fux = got.voices.findIndex(v => whole(v) && known.has(contour(v)));
      const wholes = got.voices.filter(whole), cf = n === 1 ? -1 : named >= 0 ? named : fux >= 0 ? fux : wholes.length === 1 ? got.voices.indexOf(wholes[0]) : -1;
      const voices = got.voices.map((v, i) => ({ role: i === cf ? 'cantus' : 'counterpoint', species: i === cf ? 0 : cf < 0 ? (n === 1 ? 1 : 0) : guessSpecies(v.events), events: v.events }));
      const ref = pitches(voices[cf >= 0 ? cf : n - 1].events), end = ref.length ? T.LETTERS[ref[ref.length - 1] % 7] : 'D';
      giveClefs(voices);
      const p = { id: 'set:' + Date.now().toString(36), kind: n === 1 ? 'cantus' : cf < 0 ? 'free' : 'set', title: got.title.replace(/\s+/g, ' ').slice(0, 60) || file.name.replace(/\.\w+$/, ''), final: T.MODES[end] ? end : 'D', species: Math.max(...voices.map(v => v.species)), voices };
      open(p); keep(); toast(cf >= 0 ? `Opened as ${T.SPECIES[p.species].toLowerCase()}. To change that, use More, then Voices and clefs.` : n > 1 ? 'Opened as free counterpoint. To name a cantus, use More, then Voices and clefs.' : 'Opened.');
    } catch (e) { toast(e instanceof SyntaxError ? 'This file could not be read.' : e.message); }
  }
  const whole = v => v.events.every(e => e.d === M && e.p && e.p !== 'r');
  function validPiece(p) { try { return typeof p.id === 'string' && ['fux', 'set', 'cantus', 'free'].includes(p.kind) && T.MODES[p.final] && Array.isArray(p.voices) && p.voices.length > 0 && p.voices.length <= 8 && p.voices.every(v => ['cantus', 'counterpoint'].includes(v.role) && Engrave.CLEFS[v.clef] && v.species >= 0 && v.species <= 5 && v.events.every(e => (e.p === null || e.p === 'r' || T.pitch(e.p)) && [1, 2, 3, 4, 6, 8].includes(e.d))); } catch (e) { return false; } }
  function guessSpecies(ev) {
    const d = ev.slice(0, -1).filter(e => e.p && e.p !== 'r').map(e => e.d), share = n => d.filter(x => x === n).length / Math.max(1, d.length);
    if (share(8) > 0.5) return 1; if (d.includes(1) || (share(2) > 0.1 && share(4) > 0.1)) return 5; if (share(2) > 0.8) return 3;
    return ev.filter(e => e.tie).length > d.length / 4 ? 4 : 2;
  }

  /* ---- Little windows ---- */
  let popFrom = null;
  function pop(button, html) {
    const box = $('#pop'); if (popFrom === button) return closePop(); closePop();
    popFrom = button; button.setAttribute('aria-expanded', 'true'); box.innerHTML = html; box.hidden = false;
    const r = button.getBoundingClientRect(), w = box.offsetWidth; box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px'; box.style.top = Math.min(innerHeight - box.offsetHeight - 8, r.bottom + 6) + 'px';
    const f = box.querySelector('button, select, input'); if (f) f.focus();
  }
  function closePop() { $('#pop').hidden = true; if (popFrom) popFrom.setAttribute('aria-expanded', 'false'); popFrom = null; }
  function dialog(html) { const d = $('#dialog'); d.innerHTML = html; if (d.showModal) d.showModal(); else d.setAttribute('open', ''); return d; }
  function closeDialog() { const d = $('#dialog'); if (d.close) d.close(); else d.removeAttribute('open'); $('#sheet').focus(); }
  let toastTimer;
  function toast(text, stay) { const t = $('#toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); if (!stay) toastTimer = setTimeout(hideToast, 5200); }
  function hideToast() { $('#toast').hidden = true; }

  const soundHTML = () => `<label><span class="sub">Instrument</span><select data-s="instrument">${options([['piano', 'Piano'], ['guitar', 'Guitar'], ['organ', 'Organ'], ['voices', 'Voices']], set.instrument)}</select></label>
    <label><span class="sub">Volume</span><input type="range" data-s="volume" min="0" max="1" step="0.05" value="${set.volume}"></label>
    <label><span class="sub">Tuning</span><select data-s="a4">${options([[440, 'A = 440'], [415, 'A = 415, baroque pitch']], set.a4)}</select></label>
    <label class="tick"><input type="checkbox" data-s="context" ${set.context ? 'checked' : ''}> Sound the other voices with each note</label>
    <label class="tick"><input type="checkbox" data-s="audition" ${set.audition ? 'checked' : ''}> Sound a note when I select it</label>
    <label class="tick"><input type="checkbox" data-s="loop" ${set.loop ? 'checked' : ''}> Repeat until I stop it</label>
    <p class="sub" style="max-width:270px">Click a voice's name in the score to silence it in playback.</p>${navigator.requestMIDIAccess ? '<button class="btn" data-do="midiIn" style="text-align:center">Use a MIDI keyboard</button>' : ''}`;
  const moreHTML = () => `<div class="menu"><button data-do="xml">Save as MusicXML</button><button data-do="midi">Save as MIDI</button><button data-do="print">Print</button><button data-do="openFile">Open a file</button><hr><button data-do="voices" ${state.answer ? 'disabled' : ''}>Voices and clefs</button><button data-do="strip">${set.strip ? 'Show as a page' : 'Show on one long line'}</button><button data-do="keys">Keyboard shortcuts</button><hr></div>
    <label><span class="sub">Clefs for new exercises</span><select data-s="clefs">${options([['treble', 'Treble only'], ['bass', 'Treble and bass']], set.clefs)}</select></label>
    <label><span class="sub">Appearance</span><select data-s="theme">${options([['system', 'Same as the system'], ['light', 'Light'], ['dark', 'Dark']], set.theme)}</select></label>`;
  function voicesDialog() {
    const p = state.piece;
    const can = p.kind === 'fux' || p.voices.length < 2 ? [] : p.voices.map((v, i) => i).filter(i => whole(p.voices[i])), now = p.voices.findIndex(v => v.role === 'cantus');
    dialog(`<h3>Voices and clefs</h3>${can.length ? `<label style="display:grid;grid-template-columns:74px 1fr;gap:8px;align-items:center;margin-bottom:14px"><span class="sub">Cantus</span><select data-cantus>${options([[-1, 'None'], ...can.map(i => [i, 'Voice ' + (i + 1)])], now)}</select></label>` : ''}<div style="display:grid;gap:9px">${p.voices.map((v, i) => `<div style="display:grid;grid-template-columns:74px 1fr 1fr;gap:8px;align-items:center"><b>${v.role === 'cantus' ? 'Cantus' : 'Voice ' + (i + 1)}</b>${v.role === 'cantus' || p.kind === 'fux' || p.kind === 'cantus' ? `<span class="sub">${v.role === 'cantus' ? 'given' : T.SPECIES[v.species]}</span>` : `<select data-vsp="${i}" aria-label="Species">${options([0, 1, 2, 3, 4, 5].map(n => [n, T.SPECIES[n]]), v.species)}</select>`}<select data-vcl="${i}" aria-label="Clef">${options([['treble', 'Treble'], ['treble8', 'Treble, octave lower'], ['bass', 'Bass']], v.clef)}</select></div>`).join('')}</div><div class="buttons"><button class="btn main" data-do="close">Done</button></div>`);
  }

  /* ---- MIDI keyboard ---- */
  const SPELL = { 1: ['C', '#'], 3: ['E', 'b'], 6: ['F', '#'], 8: ['G', '#'], 10: ['B', 'b'] }, WHITE = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' };
  function fromMidi(m) { const k = m % 12, o = Math.floor(m / 12) - 1; return WHITE[k] ? WHITE[k] + o : SPELL[k].join('') + o; }
  async function midiIn() {
    try {
      const access = await navigator.requestMIDIAccess(); const listen = () => access.inputs.forEach(i => { i.onmidimessage = e => { if ((e.data[0] & 240) === 144 && e.data[2] > 0 && e.data[1] >= 28 && e.data[1] <= 96) enter(fromMidi(e.data[1])); }; });
      listen(); access.onstatechange = listen; toast(access.inputs.size ? 'MIDI keyboard ready. Play a note to enter it.' : 'No MIDI keyboard found. Plug one in and it will be picked up.');
    } catch (e) { toast('This browser did not allow the MIDI keyboard.'); }
  }

  /* ---- Actions behind buttons ---- */
  const ACT = {
    fux: fuxAnswer, example, mine, cancel() { stopSolver(); hideToast(); render(); },
    check() { state.checked = true; set.tab = 'check'; render(); },
    restart() { const p = state.piece; pushUndo(); p.voices.forEach(v => { if (v.role !== 'cantus') v.events = Edit.blank(p.kind === 'free' ? 0 : v.species, T.length(v.events) / M); }); state.last = null; state.sel = firstGap(p); keep(); render(); toast('Cleared. Undo brings it back.'); },
    random() { const f = set.form, m = f.mode === 'any' ? MODE_KEYS[Math.floor(Math.random() * 6)] : f.mode; open(setPiece(place(Cantus.generate(m, +f.length), f), m, f, `${T.MODES[m]} cantus`)); $('#sheet').focus(); },
    same() { const p = state.piece, c = p.voices.find(v => v.role === 'cantus'); open(setPiece(place(c.events.map(e => e.p), set.form), p.final, set.form, p.kind === 'fux' ? `Fux’s ${T.MODES[p.final]} cantus` : p.title)); },
    newCantus() { const f = set.own; open({ id: 'set:' + Date.now().toString(36), kind: 'cantus', title: `My ${T.MODES[f.mode]} cantus`, final: f.mode, species: 1, voices: [{ role: 'counterpoint', species: 1, clef: 'GA'.includes(f.mode) ? 'treble8' : 'treble', events: Edit.blank(1, +f.length) }] }); set.tab = 'guide'; render(); $('#sheet').focus(); },
    newFree() { const f = set.free, n = +f.voices, voices = [...Array(n)].map(() => ({ role: 'counterpoint', species: 0, events: Edit.blank(0, +f.length) })); giveClefs(voices); open({ id: 'set:' + Date.now().toString(36), kind: 'free', title: 'Free counterpoint', final: f.mode, species: 0, voices }); $('#sheet').focus(); },
    use() { dialog(`<h3>Write counterpoint to your cantus</h3><div class="form" data-form="form" style="--wrap-soft:var(--soft)">${formHTML(set.form, false)}</div><div class="buttons"><button class="btn" data-do="close">Cancel</button><button class="btn main" data-do="useNow">Start</button></div>`); },
    useNow() { const p = state.piece, c = p.voices[0].events.map(e => e.p); closeDialog(); open(setPiece(place(c, set.form), p.final, set.form, p.title)); keep(); },
    openFile() { closePop(); $('#filePick').value = ''; $('#filePick').click(); },
    backup() { download('aloysius-backup.json', JSON.stringify({ app: 'aloysius', version: 1, pieces: Object.values(pieces) }), 'application/json'); },
    xml() { closePop(); download(fileName('musicxml'), Files.toMusicXML({ ...shown(), title: state.piece.title }), 'application/vnd.recordare.musicxml+xml'); },
    midi() { closePop(); download(fileName('mid'), Files.toMIDI(shown(), set.tempo, { piano: 0, guitar: 24, organ: 19, voices: 52 }[set.instrument]), 'audio/midi'); },
    print() { closePop(); window.print(); }, strip() { set.strip = !set.strip; saveSettings(); closePop(); render(); reveal(); },
    voices() { closePop(); voicesDialog(); }, close: closeDialog, midiIn() { closePop(); midiIn(); },
    keys() { closePop(); dialog(`<h3>Keyboard shortcuts</h3><dl class="keys">${GUIDE.keys.map(([k, n]) => `<dt>${k}</dt><dd>${n}</dd>`).join('')}</dl><div class="buttons"><button class="btn main" data-do="close">Done</button></div>`); },
    resetRules() { ruleSet(state.piece).levels = {}; saveSettings(); refreshStatus(); render(); },
  };
  function refreshStatus() { Object.values(pieces).forEach(p => { p.status = progress(p); Store.set('piece:' + p.id, p); }); drawLibrary(); }

  document.addEventListener('click', e => {
    const b = e.target.closest('button'), d = b && b.dataset;
    if (!e.target.closest('#pop') && !(b && (b.id === 'more' || b.id === 'soundBtn'))) closePop();
    if (!b || b.disabled) return;
    if (d.do) ACT[d.do]();
    else if (d.open) openId(d.open);
    else if (d.parts) { set.parts = +d.parts; saveSettings(); drawLibrary(); }
    else if (d.lib) { set.lib = d.lib; saveSettings(); drawLibrary(); }
    else if (d.tab) { set.tab = d.tab; saveSettings(); drawTeacher(); }
    else if (d.page) { state.page = d.page; drawTeacher(); $('#teachBody').scrollTop = 0; }
    else if (d.len) setLength(d.len === 'dot' ? 'dot' : +d.len);
    else if (d.acc) accidental(+d.acc);
    else if (d.act) ({ tie, clear, rest: () => enter('r') })[d.act]();
    else if (d.issue) { const i = state.result.issues.find(x => issueKey(x) === d.issue); if (i) { state.openIssue = state.openIssue === d.issue ? null : d.issue; if (i.notes.length) { const n = i.notes[0]; state.sel = { v: n.v, t: Edit.startOf(shown().voices[n.v].events, n.ev[0]) }; state.last = null; } render(); reveal(); } return; }
    else if (d.rule) { set.tab = 'rules'; drawTeacher(); const el = $('#rule-' + d.rule); el.scrollIntoView({ block: 'center' }); el.querySelector('select').focus(); return; }
    else switch (b.id) {
      case 'play': togglePlay(); break; case 'fromStart': togglePlay(true); break;
      case 'undo': travel('past', 'future'); break; case 'redo': travel('future', 'past'); break;
      case 'hint': state.hint = !state.hint; render(); break;
      case 'intervals': set.intervals = !set.intervals; saveSettings(); render(); break;
      case 'zoomIn': case 'zoomOut': set.zoom = Math.max(0.7, Math.min(2.2, set.zoom + (b.id === 'zoomIn' ? 0.15 : -0.15))); saveSettings(); render(); break;
      case 'soundBtn': pop(b, soundHTML()); return; case 'more': pop(b, moreHTML()); return; case 'keysBtn': ACT.keys(); return;
    }
    // After a mouse click, typing should go to the score again.
    if (e.detail && b.closest('#tools, #pieceHead, .row')) $('#sheet').focus({ preventScroll: true });
  });

  document.addEventListener('toggle', e => { const sp = e.target.dataset && +e.target.dataset.sp; if (!sp) return; const has = set.open.includes(sp); if (e.target.open !== has) { set.open = e.target.open ? [...set.open, sp] : set.open.filter(x => x !== sp); saveSettings(); } }, true);

  document.addEventListener('input', e => {
    const x = e.target, d = x.dataset, form = x.closest('[data-form]');
    if (x.id === 'tempo') { set.tempo = Sound.tempo = +x.value; $('#tempoOut').textContent = x.value; saveSettings(); }
    else if (x.id === 'live') { set.live = x.checked; state.checked = false; saveSettings(); render(); }
    else if (x.id === 'preset') { const q = ruleSet(state.piece); q.preset = x.value; q.levels = {}; saveSettings(); refreshStatus(); render(); }
    else if (d.level) { const q = ruleSet(state.piece); if (Rules.PRESETS[q.preset][d.level] === x.value) delete q.levels[d.level]; else q.levels[d.level] = x.value; saveSettings(); refreshStatus(); render(); }
    else if (d.s) {
      set[d.s] = x.type === 'checkbox' ? x.checked : ['volume', 'a4'].includes(d.s) ? +x.value : x.value; saveSettings(); applySound();
      if (d.s === 'theme') applyTheme(); if (d.s === 'instrument' || d.s === 'a4') Sound.chord([62, 69, 74], 1);
    } else if (form && d.f) {
      const f = set[form.dataset.form]; f[d.f] = d.f === 'mode' ? x.value : +x.value; saveSettings();
      const show = form.querySelector(`[data-show="${d.f}"]`); if (show) show.textContent = x.value;
      if (form.dataset.form === 'form' && (d.f === 'voices' || d.f === 'species')) {
        if (d.f === 'voices') { f.place = Math.min(f.place, f.voices - 1); f.moving = Math.min(f.moving, f.voices - 2); }
        if (form.closest('#dialog')) { form.innerHTML = formHTML(f, false); } else drawLibrary();
        const again = (form.isConnected ? form : $('#libBody')).querySelector(`[data-f="${d.f}"]`); if (again) again.focus();
      }
    } else if (d.vsp !== undefined) { const p = state.piece, v = p.voices[+d.vsp]; pushUndo(); v.species = +x.value; if (blankLine(v)) v.events = Edit.blank(v.species, T.length(v.events) / M); p.species = Math.max(...p.voices.map(q => q.species)); if (p.kind === 'set' && new Set(p.voices.map(q => q.species).filter(s => s > 1)).size > 1) p.species = 6; keep(); render(); }
    else if (d.cantus !== undefined) {
      const p = state.piece, c = +x.value; pushUndo();
      p.voices.forEach((v, i) => { const was = v.role; v.role = i === c ? 'cantus' : 'counterpoint'; if (i === c) v.species = 0; else if (c < 0) v.species = 0; else if (was === 'cantus' || p.kind === 'free') v.species = guessSpecies(v.events); });
      p.kind = c < 0 ? 'free' : 'set'; p.species = Math.max(...p.voices.map(v => v.species)); if (state.sel.v === c) state.sel = { v: c ? 0 : 1, t: 0 };
      keep(); render(); $('#dialog').close(); voicesDialog();
    } else if (d.vcl !== undefined) { state.piece.voices[+d.vcl].clef = x.value; keep(); render(); }
  });
  $('#filePick').addEventListener('change', e => { if (e.target.files[0]) openFile(e.target.files[0]); });
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]); });

  /* ---- Mouse and touch on the score ---- */
  const scoreBox = $('#score');
  function point(e) { const r = $('#score .score').getBoundingClientRect(); return state.drawing.at((e.clientX - r.left) / set.zoom, (e.clientY - r.top) / set.zoom); }
  let drag = null;
  scoreBox.addEventListener('pointerdown', e => {
    if (e.button || !e.target.closest('.score')) return;
    const label = e.target.closest('.label'), clef = e.target.closest('.clef'), hint = e.target.closest('.hint');
    if (label) { const v = +label.dataset.voice; state.muted[v] = !state.muted[v]; render(); return; }
    if (clef && !state.answer) { const v = state.piece.voices[+clef.dataset.clef], order = ['treble', 'treble8', 'bass']; v.clef = order[(order.indexOf(v.clef) + 1) % 3]; if (pieces[state.piece.id]) keep(); render(); return; }
    $('#sheet').focus({ preventScroll: true });
    if (hint) { e.preventDefault(); enter(hint.dataset.hint); return; }
    const at = point(e); if (at.t === null) return;
    const line = shown().voices[at.v], z = Edit.slot(line.events, at.t);
    if (state.answer || line.role === 'cantus') { if (state.answer) select(at.v, z.start, true); else hear(at.v, z.start); return; }
    e.preventDefault();
    // On an empty stretch of a florid line, the note lands on the nearest place its length allows.
    let t = z.start;
    if (z.p === null && flexible(line)) { const step = Math.max(1, Math.min(length() >= 4 ? 4 : length() >= 2 ? 2 : 1, 4)); t = Math.floor(at.t / step) * step; if (t < z.own) t = z.own; }
    else if (z.p === null) t = z.own;
    const now = z.p && z.p !== 'r' ? T.pitch(z.p) : null;
    drag = { v: at.v, t, d: at.d, id: e.pointerId, fresh: false, from: snapshot(), moved: false };
    if (now && Math.abs(now.d - at.d) <= 1) { drag.d = now.d; drag.off = now.d - at.d; select(at.v, z.start, true); } else {
      drag.off = 0; drag.fresh = true; if (at.d < 9 || at.d > 50) { drag = null; return; }
      state.sel = { v: at.v, t };
      const keepLen = now && flexible(line);
      if (keepLen) { change(at.v, Edit.setPitch(line.events, t, T.spell(at.d, 0)), t); render(); hear(at.v, t); } else enter(T.spell(at.d, 0), { v: at.v, t });
      drag.sel = state.sel; drag.last = state.last;
    }
    scoreBox.setPointerCapture(e.pointerId);
  });
  scoreBox.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const r = $('#score .score').getBoundingClientRect(), y = (e.clientY - r.top) / set.zoom, sys = state.drawing.where(drag.v, drag.t).sys;
    const d = Engrave.CLEFS[state.piece.voices[drag.v].clef].bottom + Math.round((sys.staves[drag.v] + 40 - y) / 5) + drag.off;
    if (d === drag.d || d < 9 || d > 50) return;
    const line = state.piece.voices[drag.v];
    if (!drag.moved && !drag.fresh) pushUndo();
    drag.moved = true; drag.d = d; line.events = Edit.setPitch(line.events, drag.t, T.spell(d, 0)); state.checked = false;
    render(); hear(drag.v, drag.t);
  });
  const drop = () => { if (drag && drag.moved) keep(); drag = null; };
  scoreBox.addEventListener('pointerup', drop); scoreBox.addEventListener('pointercancel', drop);

  /* ---- Keyboard ---- */
  document.addEventListener('keydown', e => {
    if ($('#dialog').open) return;
    if (e.key === 'Escape') { if (!$('#pop').hidden) { const b = popFrom; closePop(); if (b) b.focus(); } else if (state.playing) { togglePlay.halt(); Sound.stop(); } else if (state.answer) mine(); return; }
    const x = e.target; if (x.matches('input:not([type="range"]):not([type="checkbox"]), select, textarea') || x.closest('#pop')) return;
    const k = e.key, cmd = e.ctrlKey || e.metaKey;
    if (cmd) { if (k.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) travel('future', 'past'); else travel('past', 'future'); } else if (k.toLowerCase() === 'y') { e.preventDefault(); travel('future', 'past'); } return; }
    if (e.altKey) return;
    const onScore = x === document.body || x.closest('#sheet');
    if (!onScore && (['Tab', 'Enter', ' '].includes(k) || k.startsWith('Arrow') || k === 'Home')) return;    // leave buttons and lists alone
    const L = k.toUpperCase();
    const run = f => { e.preventDefault(); f(); };
    if (/^[A-G]$/.test(L) && k.length === 1) return run(() => { if (!state.answer) enter(nearPitch(L, state.sel.v, state.sel.t)); });
    switch (k) {
      case 'ArrowUp': return run(() => nudge(e.shiftKey ? 7 : 1, 0)); case 'ArrowDown': return run(() => nudge(e.shiftKey ? -7 : -1, 0));
      case 'ArrowLeft': return run(() => move(-1)); case 'ArrowRight': return run(() => move(1));
      case '+': case '=': case '#': return run(() => nudge(0, 1)); case '-': case '_': return run(() => nudge(0, -1));
      case '1': return run(() => setLength(8)); case '2': return run(() => setLength(4)); case '4': return run(() => setLength(2)); case '8': return run(() => setLength(1)); case '.': return run(() => setLength('dot'));
      case 't': case 'T': return run(tie); case 'r': case 'R': return run(() => enter('r')); case '0': return run(() => enter('r'));
      case 'Delete': case 'Backspace': return run(clear); case ' ': return run(() => togglePlay(e.shiftKey));
      case 'h': case 'H': return run(() => { if (!state.answer && state.piece.kind !== 'cantus') { state.hint = !state.hint; render(); } });
      case 'Enter': return run(ACT.check); case 'Home': return run(() => select(state.sel.v, 0, false)); case '?': return run(ACT.keys);
      case 'Tab': if (shown().voices.filter(v => state.answer || v.role !== 'cantus').length > 1) return run(() => changeVoice(e.shiftKey ? -1 : 1));
    }
  });

  /* ---- Start ---- */
  function applySound() { Sound.instrument = set.instrument; Sound.a4 = set.a4; Sound.tempo = set.tempo; Sound.setVolume(set.volume); }
  function applyTheme() { if (set.theme === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = set.theme; }
  let wide = 0; new ResizeObserver(() => { const w = $('#sheet').clientWidth; if (Math.abs(w - wide) > 2) { wide = w; if (state.piece) render(); } }).observe($('#sheet'));
  addEventListener('beforeprint', () => render(true)); addEventListener('afterprint', () => render());
  applySound(); applyTheme(); openId(set.last);
  window.Aloysius = { state, set, pieces, open, render };
})();
