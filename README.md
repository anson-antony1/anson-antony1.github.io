# anson-antony1.github.io

My personal site. Plain HTML, CSS and JavaScript: no build step, no dependencies.

- **Preview locally:** `python3 tools/serve.py`, then open http://127.0.0.1:4173.
  Use this instead of `python3 -m http.server`: the song needs byte-range requests to skip its intro.
- **Check the page:** `python3 tools/check_site.py` (broken links, missing files, phone numbers). `--check` runs its self-test.
- **Song start time:** `data-start` on the `<audio>` tag in `index.html`. Find it for a new song with
  `python3 tools/find_audio_start.py audio/<song>.mp3`.
- **Photo:** put `photo.jpg` next to `index.html` and it shows up in the polaroid.
- **Resume:** `resume.pdf` is the public "Website" variant (no phone number).
