#!/usr/bin/env python3
"""Drive the app in a real browser.   python3 tests/ui.py [folder for screenshots]

Needs Playwright (pip install playwright) and Chrome or Chromium.
"""
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
fails = []


def ok(cond, what):
    print("  ok  " if cond else "  FAIL", what)
    if not cond:
        fails.append(what)


with sync_playwright() as p:
    exe = next((x for x in map(shutil.which, ("google-chrome", "chromium", "chromium-browser", "google-chrome-stable")) if x), None)
    browser = p.chromium.launch(executable_path=exe, args=["--autoplay-policy=no-user-gesture-required"])
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    url = os.environ.get("ALOYSIUS_URL") or (ROOT / "index.html").as_uri()
    pg.goto(url)
    pg.wait_for_selector(".score")

    line = lambda v=0: pg.evaluate(f"Theory.format(Aloysius.state.piece.voices[{v}].events)")
    js = pg.evaluate
    shot = lambda n: SHOTS and pg.screenshot(path=str(SHOTS / f"{n}.png"))
    key = pg.keyboard.press

    def species(name, nth=0):
        d = pg.locator("#library details", has_text=name)
        if d.get_attribute("open") is None:
            d.locator("summary").click()
        d.locator(".row").nth(nth).click()

    print("First species by keyboard")
    pg.keyboard.type("aagabccbdc")
    ok("C♯" in pg.inner_text("#teachBody"), "asks for the raised leading note")
    key("+")
    ok(line().endswith("C#5/8 -/8"), "plus raises the note just written")
    key("d")
    ok(line() == "A4/8 A4/8 G4/8 A4/8 B4/8 C5/8 C5/8 B4/8 D5/8 C#5/8 D5/8", "Fux's own answer typed in: " + line())
    ok("Well done" in pg.inner_text(".verdict"), "no corrections: " + pg.inner_text(".verdict"))
    ok(pg.locator(".row[aria-current=true] .mark.done").count() == 1, "marked as finished in the list")
    shot("01-first-species")
    key("Control+z"); ok(line().endswith("C#5/8 -/8"), "undo")
    key("Control+Shift+z"); ok(line().endswith("D5/8"), "redo")
    key("ArrowUp"); ok(line().endswith("E5/8"), "arrow moves the note")
    ok("Parallel" in pg.inner_text("#teachBody") or "last note" in pg.inner_text("#teachBody"), "wrong ending is caught")
    pg.locator(".issue").first.click()
    ok(pg.locator(".why").count() == 1, "a correction opens its reason")
    shot("02-correction")
    pg.reload(); pg.wait_for_selector(".score")
    ok(line().endswith("E5/8"), "work is there after a reload")

    print("Fux's answer")
    pg.get_by_role("button", name="Fux’s answer").click()
    ok(pg.inner_text("#title") == "Fux’s answer", "shows the answer")
    key("a"); ok(line().endswith("E5/8"), "typing does not change my line while it shows")
    pg.get_by_role("button", name="Back to mine").click()
    ok(pg.inner_text("#title") == "Fux, figure 5", "and back")

    print("Fourth species")
    species("Fourth species")
    ok(line().startswith("r/4 -/4~ -/4"), "ties are laid out")
    pg.keyboard.type("ad"); ok(line().startswith("r/4 A4/4~ A4/4 D5/4~ D5/4 -/4~"), "one letter fills the tied pair: " + line()[:40])
    key("t"); ok(line().startswith("r/4 A4/4~ A4/4 D5/4 -/4 -/4~"), "T breaks the tie: " + line()[:40])
    key("Control+z")
    key("h"); n = pg.locator(".hint").count(); ok(n == 1, f"hints: a seventh has one way out, {n}")
    shot("03-fourth-hints")
    pg.locator(".hint.good").first.click(position={"x": 9, "y": 5}); ok(line().count("~") and "D5/4 -/4~" not in line(), "a hint can be clicked")
    ok(not js("Aloysius.state.result.issues.some(i => i.level === 'error')"), "and is not an error")
    key("h")

    print("Fifth species")
    species("Fifth species")
    pg.keyboard.type("2at")
    ok(line().startswith("r/4 A4/4~ A4/4"), "T ties into the next measure: " + line()[:40])
    key("Control+z"); key("Control+z")
    pg.keyboard.type("2a4td"); key("Shift+ArrowDown"); pg.keyboard.type("efgfeg")
    ok(line().startswith("r/4 A4/4~ A4/2 D4/2 E4/2 F4/2 G4/2 F4/2 E4/2 G4/2"), "quarters after a tie, as in figure 82: " + line()[:70])
    shot("04-fifth-species")
    species("Fifth species", 2)
    pg.keyboard.type("2g4ta8bc4d")
    ok("B4/1 C5/1" in line(), "eighths: " + line()[:60])
    ok(pg.locator(".beam").count() >= 1, "eighths are beamed")

    print("Mouse")
    species("Second species")
    box = pg.locator(".score").bounding_box()
    zoom = js("Aloysius.set.zoom")
    pos = lambda v, t, d: js(f"(() => {{ const D = Aloysius.state.drawing, w = D.where({v}, {t}); return [w.x, D.yOf({v}, Theory.pitch('{d}').d, w.sys)]; }})()")
    def at(v, t, d):
        x, y = pos(v, t, d); b = pg.locator(".score").bounding_box(); return b["x"] + x * zoom, b["y"] + y * zoom
    pg.mouse.click(*at(0, 4, "D5")); ok(line().startswith("r/4 D5/4"), "click writes a note: " + line()[:30])
    pg.mouse.move(*at(0, 4, "D5")); pg.mouse.down(); pg.mouse.move(*at(0, 4, "B4"), steps=6); pg.mouse.up()
    ok(line().startswith("r/4 B4/4"), "drag moves it: " + line()[:30])
    key("Control+z"); ok(line().startswith("r/4 D5/4"), "a drag is one step to undo")
    pg.mouse.click(*at(0, 0, "A4")); ok(line().startswith("A4/4 D5/4"), "the opening rest can be replaced")
    pg.locator("#score .clef").first.click(); ok(js("Aloysius.state.piece.voices[0].clef") == "treble8", "click changes the clef")
    pg.locator("#score .label").nth(1).click(); ok(js("Aloysius.state.muted[1]") is True, "click silences a voice")

    print("Random cantus")
    pg.get_by_role("tab", name="Random cantus").click()
    first = None
    for sp in ("1", "2", "3", "4", "5"):
        pg.select_option("[data-f=species]", sp)
        pg.get_by_role("button", name="New cantus").click()
        cf = js("Aloysius.state.piece.voices.find(v => v.role === 'cantus').events.map(e => e.p).join()")
        ok(cf != first, f"species {sp}: a new cantus, {cf}"); first = cf
        pg.get_by_role("button", name="Example answer").click()
        pg.wait_for_function("Aloysius.state.answer || !Aloysius.state.busy", timeout=60000)
        got = js("Aloysius.state.answer && Aloysius.state.result.issues.filter(i => i.level === 'error').length")
        ok(got in (0, None), f"species {sp}: example answer has {got} errors")
    shot("05-random-example")
    for n in ("3", "4"):
        pg.select_option("[data-f=voices]", n); pg.select_option("[data-f=species]", "2")
        pg.get_by_role("button", name="New cantus").click()
        ok(pg.locator("#score .label").count() == int(n), f"{n} voices drawn")
        ok(js("Aloysius.state.piece.voices.every(v => v.clef !== 'bass')"), "treble clefs only")
    pg.get_by_role("button", name="Example answer").click()
    pg.wait_for_function("Aloysius.state.answer || !Aloysius.state.busy", timeout=90000)
    shot("06-four-voices")

    print("Your own")
    pg.get_by_role("tab", name="Your own").click()
    pg.locator("[data-form=own] [data-f=length]").fill("9")
    pg.get_by_role("button", name="Start a cantus").click()
    pg.keyboard.type("dfedgfaed"); key("ArrowRight")
    pg.get_by_role("tab", name="Corrections").click()
    shot("07-own-cantus")
    ok(pg.locator(".verdict").count() == 1 and js("Aloysius.state.result.complete"), "a cantus can be written: " + pg.inner_text(".verdict"))
    pg.get_by_role("button", name="Write counterpoint to it").click()
    pg.select_option("#dialog [data-f=voices]", "2"); pg.select_option("#dialog [data-f=species]", "1")
    pg.locator("#dialog").get_by_role("button", name="Start").click()
    ok(js("Aloysius.state.piece.voices.length === 2 && Aloysius.state.piece.voices.some(v => v.role === 'cantus' && v.events.length === 9)"), "and set to counterpoint")
    pg.select_option("[data-form=free] [data-f=voices]", "8")
    pg.get_by_role("button", name="Start writing").click()
    pg.keyboard.type("1c2e4gg"); key("Tab"); key("Home"); pg.keyboard.type("1g")
    ok(pg.locator("#score .label").count() == 8 and line(1).startswith("G"), "free counterpoint in eight voices")
    shot("08-free")

    print("Files")
    pg.get_by_role("tab", name="Fux", exact=True).click(); species("Fifth species")
    tmp = Path(tempfile.mkdtemp())
    before = line()
    pg.locator("#more").click()
    with pg.expect_download() as d: pg.get_by_role("button", name="Save as MusicXML").click()
    d.value.save_as(tmp / "x.musicxml"); pg.locator("#more").click()
    with pg.expect_download() as d: pg.get_by_role("button", name="Save as MIDI").click()
    d.value.save_as(tmp / "x.mid"); ok((tmp / "x.mid").read_bytes()[:4] == b"MThd", "MIDI file")
    pg.set_input_files("#filePick", str(tmp / "x.musicxml")); pg.wait_for_function("Aloysius.state.piece.kind === 'set'")
    ok(js("Aloysius.state.piece.species") == 5 and line().startswith("r/4 A4/4~ A4/2 D4/2"), "MusicXML comes back the same: " + line()[:50])
    pg.get_by_role("tab", name="Saved").click()
    count = pg.locator("#library .row").count()
    with pg.expect_download() as d: pg.get_by_role("button", name="Save a backup").click()
    d.value.save_as(tmp / "b.json")
    js("localStorage.clear()"); pg.reload(); pg.wait_for_selector(".score")
    ok(js("Object.keys(Aloysius.pieces).length") == 0, "empty after clearing the browser")
    pg.set_input_files("#filePick", str(tmp / "b.json")); pg.wait_for_function("Object.keys(Aloysius.pieces).length > 0")
    ok(pg.locator("#library .row").count() == count, f"backup brings back {count} exercises")
    (tmp / "bad.musicxml").write_text("<html></html>")
    pg.set_input_files("#filePick", str(tmp / "bad.musicxml")); pg.wait_for_selector("#toast:not([hidden])")
    ok("not a MusicXML" in pg.inner_text("#toast"), "a wrong file is explained: " + pg.inner_text("#toast"))
    if os.environ.get("MXL"):
        pg.set_input_files("#filePick", os.environ["MXL"]); pg.wait_for_function("Aloysius.state.piece.kind === 'set' && Aloysius.state.piece.voices.length > 1")
        ok(True, ".mxl opens: " + js("Aloysius.state.piece.voices.map(v => v.role + v.species).join()"))

    print("Rules")
    pg.get_by_role("tab", name="Fux", exact=True).click(); species("First species")
    pg.keyboard.type("aedcbcdcded")                       # full of trouble
    pg.get_by_role("tab", name="Rules").click(); n0 = js("Aloysius.state.result.issues.length")
    pg.select_option("[data-level=downbeat]", "off"); n1 = js("Aloysius.state.result.issues.length")
    ok(n1 < n0, f"a rule can be switched off: {n0} to {n1}")
    pg.select_option("#preset", "later"); ok(js("Object.keys(Aloysius.set.rules.exercise.levels).length") == 0, "a preset replaces it")
    pg.select_option("#preset", "fux"); shot("09-rules")
    pg.get_by_role("tab", name="Guide").click(); ok("note against note" in pg.inner_text("#teachBody h3"), "the guide follows the species"); shot("10-guide")

    print("Sound")
    js("""() => { Sound.note(69, 0.1); const c = Sound.context(), a = c.createAnalyser(); a.fftSize = 32768; a.smoothingTimeConstant = 0; Sound.output().connect(a); window.__a = a; }""")
    for inst in ("piano", "guitar", "organ", "voices"):
        for midi, hz in ((69, 440.0), (50, 146.83)):
            js(f"() => {{ Sound.instrument = '{inst}'; Sound.note({midi}, 2.2); }}"); pg.wait_for_timeout(1300)
            f = js(f"""() => {{ const a = window.__a, d = new Float32Array(a.frequencyBinCount), r = a.context.sampleRate / a.fftSize; a.getFloatFrequencyData(d);
                let best = 0, lo = Math.floor({hz} * .8 / r), hi = Math.ceil({hz} * 1.25 / r); for (let i = lo; i <= hi; i++) if (!best || d[i] > d[best]) best = i; return [best * r, d[best]]; }}""")
            ok(abs(f[0] - hz) < 3.5 and f[1] > -70, f"{inst}: {hz:.0f} Hz sounds at {f[0]:.1f} Hz, {f[1]:.0f} dB")
    js("() => { Sound.instrument = 'piano'; Sound.stop(); }")
    pg.locator("#sheet").focus(); key("Home"); key(" "); pg.wait_for_timeout(900)
    ok(js("Sound.playing()") and pg.locator("#playhead").is_visible(), "space plays, with a moving line")
    shot("11-playing"); key(" "); pg.wait_for_timeout(100); ok(not js("Sound.playing()") and pg.inner_text("#play") == "Play", "space stops")
    js("() => { const play = Sound.play; Sound.play = (n, o) => { window.__from = o.from; window.__plays = (window.__plays || 0) + 1; return play(n, o); }; }")
    for _ in range(4): key("ArrowRight")
    key(" "); ok(js("__from") > 0, "space plays from the selected note"); pg.wait_for_timeout(150)
    pg.locator("#fromStart").click(); pg.wait_for_timeout(150)
    ok(js("__from") == 0 and js("Sound.playing()") and pg.inner_text("#play") == "Stop", "the button starts again from the first measure while playing")
    ok(js("Aloysius.state.sel.t") > 0, "and leaves the selection alone")
    key(" "); pg.wait_for_timeout(100); ok(not js("Sound.playing()"), "space still stops it")
    js("Aloysius.set.loop = true"); key(" "); pg.wait_for_timeout(150); key("Shift+ "); pg.wait_for_timeout(150); n = js("__plays")
    ok(js("__from") == 0 and js("Sound.playing()"), "Shift Space does the same, also when repeating"); key(" "); pg.wait_for_timeout(400)
    ok(not js("Sound.playing()") and js("__plays") == n, "and nothing keeps playing afterwards"); js("Aloysius.set.loop = false"); key("Home")
    ok(pg.locator("#library .row span[title*=outline]").count() > 0, "the outlines say what they are")
    ok(pg.locator("#library .row").first.bounding_box()["height"] < 60, "each exercise keeps to one row")
    js("Sound.tempo = 1200"); key(" "); pg.wait_for_function("!Sound.playing()", timeout=15000); ok(pg.inner_text("#play") == "Play", "playback ends by itself"); js("Sound.tempo = 72")

    js("Aloysius.set.loop = true; Sound.tempo = 2400"); key("Home"); key(" "); pg.wait_for_timeout(2500)
    ok(js("Sound.playing()") and pg.inner_text("#play") == "Stop", "repeats when asked"); key(" "); pg.wait_for_timeout(300)
    ok(not js("Sound.playing()") and pg.inner_text("#play") == "Play", "and stops when told"); js("Aloysius.set.loop = false; Sound.tempo = 72")

    print("Three voices")
    pg.get_by_role("button", name="3 voices").click(); species("Third species")
    ok(js("Aloysius.state.sel.v") == 0, "starts on the first empty voice"); key("a"); key("Tab")
    ok(js("Aloysius.state.sel.v") == 2, "Tab skips the cantus"); key("Home"); key("d"); ok(line(2).startswith("D"), "and writes there: " + line(2)[:8])
    t = js("""() => { Aloysius.state.piece.voices.forEach(v => { if (v.role !== 'cantus') v.events.forEach(e => { e.p = 'D4'; }); }); const t = performance.now(); for (let i = 0; i < 10; i++) Aloysius.render(); return (performance.now() - t) / 10; }""")
    ok(t < 60, f"redraws in {t:.0f} ms")

    print("Looks")
    pg.evaluate("document.documentElement.dataset.theme = 'dark'"); shot("12-dark"); pg.evaluate("document.documentElement.removeAttribute('data-theme')")
    pg.set_viewport_size({"width": 1024, "height": 720}); pg.wait_for_timeout(200); shot("13-small")
    pg.set_viewport_size({"width": 400, "height": 800}); pg.wait_for_timeout(200); shot("14-phone")
    ok(js("document.documentElement.scrollWidth <= innerWidth"), "nothing spills sideways on a narrow screen")
    if SHOTS:
        pg.set_viewport_size({"width": 1440, "height": 900}); pg.evaluate("dispatchEvent(new Event('beforeprint'))"); pg.pdf(path=str(SHOTS / "print.pdf"), prefer_css_page_size=True)
    ok(not errors, "no script errors " + "; ".join(errors[:3]))
    browser.close()

print("\nAll passed" if not fails else f"\n{len(fails)} failed: " + "; ".join(fails))
sys.exit(bool(fails))
