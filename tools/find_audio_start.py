#!/usr/bin/env python3
"""Find where a song's audio actually starts, so the site skips the silent lead-in.

Usage:
  python3 tools/find_audio_start.py audio/stressed-out.mp3   # start time + loudness of the first 30 s
  python3 tools/find_audio_start.py --check                  # self-test on a generated file

Needs ffmpeg. Copy the printed start time into data-start on the <audio> tag in index.html.
"""
import array
import math
import os
import subprocess
import sys
import tempfile

RATE = 8000          # decode to 8 kHz mono; plenty for a loudness envelope
WINDOW = 0.05        # seconds per loudness sample
SILENCE_DB = -50.0   # anything quieter than this counts as silence


def decode(path, seconds=None):
    cmd = ["ffmpeg", "-v", "error", "-i", path]
    if seconds:
        cmd += ["-t", str(seconds)]
    cmd += ["-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    samples = array.array("h")
    samples.frombytes(raw[: len(raw) // 2 * 2])
    return samples


def levels_db(samples, window=WINDOW):
    n = int(RATE * window)
    out = []
    for i in range(0, len(samples) - n + 1, n):
        chunk = samples[i : i + n]
        rms = math.sqrt(sum(s * s for s in chunk) / n) / 32768
        out.append(20 * math.log10(rms) if rms > 0 else -120.0)
    return out


def audio_start(path):
    """Seconds until the first window louder than SILENCE_DB."""
    for i, db in enumerate(levels_db(decode(path, seconds=60))):
        if db > SILENCE_DB:
            return round(i * WINDOW, 2)
    return 0.0


def kick_in(path, within_db=10.0):
    """Seconds until the song reaches its normal loudness, skipping a quiet intro.

    "Normal" is the median level of the 1-second blocks in the first 60 s. Short spikes in
    an intro can't fool a whole second, so we first find the first loud *second*, then
    look for the exact 50 ms window inside it. We start 0.05 s early so the first hit
    isn't clipped.
    """
    samples = decode(path, seconds=60)
    blocks = levels_db(samples, window=1.0)
    loud = sorted(d for d in blocks if d > SILENCE_DB)
    if not loud:
        return 0.0
    target = loud[len(loud) // 2] - within_db
    first = next((i for i, d in enumerate(blocks) if d >= target), 0)
    fine = levels_db(samples)
    per_sec = round(1 / WINDOW)
    for j in range(max(0, (first - 1) * per_sec), min(len(fine), (first + 1) * per_sec)):
        if fine[j] >= target:
            return round(max(0.0, j * WINDOW - 0.05), 2)
    return float(first)


def report(path):
    start = audio_start(path)
    print(f"audio starts at {start:.2f} s (first moment louder than {SILENCE_DB:.0f} dBFS)")
    print(f"song kicks in at {kick_in(path):.2f} s (first moment near its normal loudness)")
    print("loudness, first 30 s (1 row = 1 s, louder = longer bar):")
    per_sec = levels_db(decode(path, seconds=30), window=1.0)
    for sec, db in enumerate(per_sec):
        bar = "#" * max(0, int((db + 60) / 2))
        print(f"  {sec:>2}s {db:6.1f} dB {bar}")


def check():
    """Generated files: silence then a tone, and a quiet intro then a loud tone."""
    failures = 0
    with tempfile.TemporaryDirectory() as tmp:
        silent = os.path.join(tmp, "silent.mp3")
        subprocess.run(
            ["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono",
             "-f", "lavfi", "-i", "sine=frequency=440:duration=2",
             "-filter_complex", "[0]atrim=duration=1.5[s];[s][1]concat=n=2:v=0:a=1",
             silent], check=True)
        quiet = os.path.join(tmp, "quiet.mp3")
        subprocess.run(
            ["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=330:duration=3",
             "-f", "lavfi", "-i", "sine=frequency=440:duration=6",
             "-filter_complex", "[0]volume=-30dB[q];[q][1]concat=n=2:v=0:a=1",
             quiet], check=True)
        for name, got, want in [
            ("silent lead-in, audio_start", audio_start(silent), 1.5),
            ("quiet intro, kick_in", kick_in(quiet), 3.0),
        ]:
            ok = abs(got - want) <= 0.15
            failures += not ok
            print(f"check {name}: expected ~{want:.2f} s, got {got:.2f} s -> {'PASS' if ok else 'FAIL'}")
    return 1 if failures else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    if sys.argv[1] == "--check":
        sys.exit(check())
    report(sys.argv[1])
