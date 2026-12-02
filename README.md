# anson-antony1.github.io

My personal site. Plain HTML, CSS and JavaScript: no build step, no dependencies.

- **Preview locally:** `python3 tools/serve.py`, then open http://127.0.0.1:4173.
  Use this instead of `python3 -m http.server`: the song needs byte-range requests to skip its intro.
- **Check the page:** `python3 tools/check_site.py` (broken links, missing files, phone numbers). `--check` runs its self-test.
- **Song start time:** `data-start` on the `<audio>` tag in `index.html`. Find it for a new song with
  `python3 tools/find_audio_start.py audio/<song>.mp3`.
- **Photo:** put `photo.jpg` next to `index.html` and it shows up in the polaroid.
- **Resume:** `resume.pdf` is the public "Website" variant (no phone number).

## Where things live (rev 2)

- **Desk parts:** each `.obj` in `index.html` sets its own place and size (`--x --y --w`, plus `--mx --my --mw` for phones).
  The parts list under the desk (`.bom`) matches parts by `data-part`.
- **Goal tracker:** the five goals are the `<li>`s in `.proof-list`. Anything in `main.js` can mark one done with `prove("id")`.
- **Lights switch:** the page opens with the lights off (`data-lights="off"` on `<html>` in `index.html`) and remembers
  a visitor's choice. `[data-lights="off"]` at the top of `styles.css` holds the lights-off colours.
- **Signal paths on project cards:** an `<ol class="path">`; give a step `class="mine"` if I built it.
- **Stylesheet or script changed?** Bump `?v=2` on both links in `index.html`, so returning visitors don't mix new HTML with a cached old file.
