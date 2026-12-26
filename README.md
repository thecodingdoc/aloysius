# Aloysius

A program for practicing counterpoint the way Fux teaches it in *Gradus ad Parnassum* (1725). It runs on Linux and macOS, offline, and needs nothing but a web browser. Aloysius is the teacher in Fux's dialogue.

## Start

```
./install.sh        # adds it to your applications menu, for you only
aloysius            # or open it from the menu
```

You can also open `index.html` in any browser. On a Mac the installer makes `~/Applications/Aloysius.app`. It opens in Chrome, Chromium, Brave or Edge as a window of its own if you have one of them, and otherwise in Firefox or Safari. Set `ALOYSIUS_BROWSER=firefox` to choose.

It was tested on Linux in Chrome, Firefox and WebKit, the engine Safari uses. It has not yet been run on a Mac.

The installer copies nothing. If you move this folder, run it again. `./install.sh --remove` takes the menu entry away.

## What is in it

- **Fux's exercises**: all 123, in two, three and four voices, sorted by species. Each comes with Fux's own answer to compare and play.
- **Random cantus**: a new cantus firmus each time, in any of six modes and 8 to 16 notes long, set for any species in two to four voices. "Example answer" writes one for you.
- **Your own**: write a cantus and set counterpoint to it, write freely in two to eight voices, or open MusicXML.
- **Corrections** as you write, or only when you ask. Click one to see the reason and whether the rule is from Fux or from later teachers.
- **Rules**: every rule can be an error, a caution or off.
- **Guide**: a page for each species.
- **Sound**: notes sound as you enter them, with the other voices if you like. Piano, guitar, organ or voices, at A 440 or 415.
- **Hint** marks the notes that would work at the cursor.
- Saves MusicXML and MIDI, and prints.

## Entering notes

Type A to G, or click the staff. The arrow keys move a note by step, + and − add a sharp or flat, T ties, Space plays from the selected note, and Shift Space plays from the start. "All keys" at the bottom of the window lists the rest.

In the first four species the rhythm is laid out and you only choose pitches. In the fifth, choose a length first with 1, 2, 4 or 8.

## Your work

Exercises are saved in the browser as you write. Clearing the browser's site data removes them, and each browser keeps its own copy. Use Saved, then Save a backup, to keep a file. Restoring it works on any computer.

## How far to trust the corrections

Fux's own answers were run through the checker. All 46 in two voices pass without an error, and so do 76 of the 77 in three and four voices. The exception is figure 203, where a C sharp is struck against the F of the cantus in measure 9. First species was also compared with a second, separate checker on 20,000 random examples. A checker can tell you that a line breaks no rules. It cannot tell you that the line is good.

## Tests

```
node tests/run.js           # rules, editing, generator (needs Node)
node tests/calibrate.js     # what the checker says about each of Fux's answers
python3 tests/ui.py         # drives the app (needs Playwright and Chrome)
```

## Credits

The exercises are from [Mark Gotham's transcription](https://github.com/MarkGotham/species), released as CC0. Music symbols are from Bravura by Steinberg, and the typefaces are Alegreya and Alegreya Sans by Juan Pablo del Peral, both under the SIL Open Font License. See `assets/LICENSES.md`.

## License

Copyright © 2026 Dario Ghersi.

Aloysius is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It is distributed in the hope that it will be useful, but without any warranty. See `LICENSE` for the full text.

The exercises, music symbols and typefaces keep their own licenses, listed under Credits above.
