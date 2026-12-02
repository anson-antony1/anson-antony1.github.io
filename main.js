// Anson Antony · personal site (rev 2). No libraries; every block below is one feature.
(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Storage can throw (private windows, file:// pages), so every read and write goes through these.
  const load = (area, key) => { try { return window[area].getItem(key); } catch { return null; } };
  const save = (area, key, value) => { try { window[area].setItem(key, value); } catch { /* fine: just not remembered */ } };

  // ---------- Goal tracker: the idea behind Backd, run on this page ----------
  // The goals live in the HTML (.proof-list). Other features call prove("id") when the visitor
  // really does the thing. Proved goals are remembered for this tab only (sessionStorage).
  const GOALS = $$(".proof-list li").map((li) => li.dataset.goal);
  const proved = new Set((load("sessionStorage", "proved") || "").split(",").filter((id) => GOALS.includes(id)));
  const panel = $("#proof-panel");
  const proofBtn = $(".dock-proof");
  const toast = $(".toast");
  let toastTimer;

  function renderProof() {
    const n = proved.size;
    $$("[data-goal]").forEach((el) => el.classList.toggle("done", proved.has(el.dataset.goal)));
    $$(".proof-list .status").forEach((el) => (el.textContent = proved.has(el.closest("li").dataset.goal) ? "Proved ✓" : "Due"));
    $$("[data-proof-count]").forEach((el) => (el.textContent = `${n}/${GOALS.length}`));
    proofBtn?.style.setProperty("--p", GOALS.length ? n / GOALS.length : 0);
    const stamp = $(".all-proved");
    if (stamp) stamp.hidden = !GOALS.length || n < GOALS.length;
  }
  function prove(id) {
    if (!GOALS.includes(id) || proved.has(id)) return;
    proved.add(id);
    save("sessionStorage", "proved", [...proved].join(","));
    renderProof();
    if (!toast || (panel && !panel.hidden)) return; // the open panel already shows the change
    const title = $(`.proof-list li[data-goal="${id}"] strong`)?.textContent || id;
    toast.textContent = proved.size === GOALS.length ? `All ${GOALS.length} proved ✓` : `Proved ✓ ${title} · ${proved.size}/${GOALS.length}`;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
  }
  function openPanel(open) {
    if (!panel) return;
    panel.hidden = !open;
    proofBtn?.setAttribute("aria-expanded", String(open));
    if (open) toast?.classList.remove("show");
  }
  proofBtn?.addEventListener("click", () => openPanel(panel.hidden));
  $$("[data-open-proof]").forEach((el) => el.addEventListener("click", () => openPanel(true)));
  $(".proof-close")?.addEventListener("click", () => { openPanel(false); proofBtn?.focus(); });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && panel && !panel.hidden) { openPanel(false); proofBtn?.focus(); }
  });
  document.addEventListener("click", (e) => {
    if (panel && !panel.hidden && !e.target.closest("#proof-panel, .dock-proof, [data-open-proof]")) openPanel(false);
  });
  renderProof();

  // "Location" proof: scrolling far enough that a section is really on screen
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        prove(e.target.dataset.proves);
        seen.unobserve(e.target);
      }
    },
    { threshold: 0.3 }
  );
  $$("[data-proves]").forEach((el) => seen.observe(el));

  // ---------- Header: border once you scroll, and the copper progress trace ----------
  const header = $(".site-header");
  const bar = $(".progress i");
  const onScroll = () => {
    header.classList.toggle("scrolled", scrollY > 8);
    if (bar) {
      const max = root.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    }
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  // ---------- Nav: highlight the section in the middle of the screen ----------
  const navLinks = $$(".nav a");
  const linkFor = new Map(navLinks.map((a) => [a.hash.slice(1), a]));
  const spy = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        navLinks.forEach((a) => a.classList.remove("active"));
        linkFor.get(e.target.id)?.classList.add("active"); // the hero has no link, so it clears them
      }
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  ["top", ...linkFor.keys()].forEach((id) => {
    const s = document.getElementById(id);
    if (s) spy.observe(s);
  });

  // ---------- Reveal on scroll ----------
  $$(".bins .reveal, .cards .reveal").forEach((el, i) => (el.style.transitionDelay = `${(i % 3) * 90}ms`));
  const revealer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("in");
        revealer.unobserve(e.target);
      }
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  $$(".reveal").forEach((el) => revealer.observe(el));

  // the glowing "signal" travels the full height of the experience trace
  const trace = $(".trace");
  const sizeTrace = () => trace && trace.style.setProperty("--trace-h", `${trace.offsetHeight - 40}px`);
  addEventListener("resize", sizeTrace);
  sizeTrace();

  // ---------- LCD readouts count up when they come into view ----------
  const counter = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        counter.unobserve(e.target);
        if (reduceMotion) continue;
        const el = e.target;
        const end = Number(el.dataset.count);
        const t0 = performance.now();
        const tick = (now) => {
          const p = Math.min(1, Math.max(0, (now - t0) / 1200)); // same early-first-frame guard as the volume fade
          el.textContent = Math.round(end * (1 - (1 - p) ** 3)).toLocaleString("en-US");
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    },
    { threshold: 0.6 }
  );
  $$(".lcd .num[data-count]").forEach((el) => counter.observe(el));

  // ---------- Groundwork beacon: its LCD reads the page ----------
  // The real beacon had a light sensor and showed NO LINK when it lost its connection.
  // Here LIGHT follows the lights switch and LINK follows the browser's connection.
  const lcd1 = document.getElementById("lcd1");
  const lcd2 = document.getElementById("lcd2");
  const row = (label, value) => label + " ".repeat(Math.max(1, 11 - label.length - value.length)) + value;
  const beaconScreens = () =>
    navigator.onLine === false
      ? [["NO LINK", "RETRYING..."]]
      : [
          ["GROUNDWORK", "SITE BEACON"],
          [row("LIGHT", root.dataset.lights === "off" ? "LOW" : "OK"), row("LINK", "OK")],
        ];
  let beaconN = 0;
  function showBeacon(n) {
    if (!lcd1 || !lcd2) return;
    const screens = beaconScreens();
    beaconN = n % screens.length;
    [lcd1.textContent, lcd2.textContent] = screens[beaconN];
  }
  if (!reduceMotion) setInterval(() => showBeacon(beaconN + 1), 2600);
  addEventListener("offline", () => showBeacon(0));
  addEventListener("online", () => showBeacon(1));

  // ---------- Lights switch ----------
  const lightsBtn = $(".dock-lights");
  const themeMeta = $('meta[name="theme-color"]');
  function setLights(on, byUser) {
    root.dataset.lights = on ? "on" : "off";
    lightsBtn?.setAttribute("aria-pressed", String(on));
    lightsBtn?.setAttribute("aria-label", on ? "Lights are on. Turn them off" : "Lights are off. Turn them on");
    if (themeMeta) themeMeta.content = on ? "#E6ECE1" : "#0C110E";
    showBeacon(1); // the beacon's light reading
    if (!byUser) return;
    save("localStorage", "lights", on ? "on" : "off");
    prove("lights");
  }
  lightsBtn?.addEventListener("click", () => {
    root.classList.add("theming"); // lets colours fade for a moment (see .theming in styles.css)
    setLights(root.dataset.lights === "off", true);
    setTimeout(() => root.classList.remove("theming"), 500);
  });
  setLights(root.dataset.lights !== "off", false);
  showBeacon(0);

  // ---------- Parts list: point at a row, its part lifts on the desk (and the other way round) ----------
  // One rule decides everything: whichever part number the pointer (or keyboard focus) is on right now.
  // Nothing is remembered, so a highlight can never get stuck after a drag.
  const drawing = $(".drawing");
  if (drawing) {
    const rows = $$(".bom li[data-part]", drawing);
    const parts = $$(".obj[data-part]", drawing);
    let hovered = null; // the row or part under the pointer
    let focused = null; // the row or part holding keyboard focus (kept apart, so losing focus can't clear a hover)
    const point = () => {
      const src = hovered || focused;
      const n = src?.dataset.part;
      const fromRow = Boolean(src?.matches("li"));
      rows.forEach((li) => li.classList.toggle("hl", li.dataset.part === n));
      parts.forEach((o) => o.classList.toggle("hl", fromRow && o.dataset.part === n)); // only a row lifts a part
    };
    drawing.addEventListener("pointerover", (e) => { hovered = e.target.closest("[data-part]"); point(); });
    drawing.addEventListener("pointerleave", () => { hovered = null; point(); });
    // :focus-visible is true for keyboard focus only, so clicking the knob doesn't count as "pointing at" the scope
    drawing.addEventListener("focusin", (e) => { focused = e.target.matches(":focus-visible") ? e.target.closest("[data-part]") : null; point(); });
    drawing.addEventListener("focusout", () => { focused = null; point(); });
  }

  // ---------- Toolkit: pick a part, see where I used it ----------
  $$(".bin").forEach((bin) => {
    const out = $(".bin-out", bin);
    if (!out) return;
    const idle = out.textContent;
    const pick = (li) => {
      $$(".parts li", bin).forEach((x) => x.classList.toggle("picked", x === li));
      out.textContent = li ? `${li.textContent.trim()} → ${li.dataset.used}` : idle;
      out.classList.toggle("has-pick", Boolean(li));
    };
    $$(".parts li[data-used]", bin).forEach((li) => {
      li.tabIndex = 0;
      li.addEventListener("pointerenter", () => pick(li));
      li.addEventListener("focus", () => pick(li));
      li.addEventListener("click", () => pick(li));
    });
    bin.addEventListener("pointerleave", () => pick(null));
  });

  // ---------- Desk: drag things around (mouse/trackpad only, so phones can still scroll) ----------
  const desk = $(".desk");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  let topZ = 10;
  if (desk && finePointer) {
    for (const obj of $$(".obj", desk)) {
      let dragEndedAt = 0;
      obj.addEventListener("dragstart", (e) => e.preventDefault());
      obj.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        const start = {
          x: e.clientX,
          y: e.clientY,
          dx: parseFloat(obj.style.getPropertyValue("--dx")) || 0,
          dy: parseFloat(obj.style.getPropertyValue("--dy")) || 0,
        };
        let dragging = false;
        // Listen on window (not pointer capture) so a plain click still reaches buttons inside.
        const move = (ev) => {
          const mx = ev.clientX - start.x;
          const my = ev.clientY - start.y;
          if (!dragging && Math.hypot(mx, my) < 5) return; // small wobble = a click
          if (!dragging) {
            dragging = true;
            obj.classList.add("dragging");
            obj.style.zIndex = ++topZ;
          }
          obj.style.setProperty("--dx", `${start.dx + mx}px`);
          obj.style.setProperty("--dy", `${start.dy + my}px`);
        };
        const up = () => {
          removeEventListener("pointermove", move);
          removeEventListener("pointerup", up);
          removeEventListener("pointercancel", up);
          if (dragging) {
            obj.classList.remove("dragging");
            dragEndedAt = performance.now();
          }
        };
        addEventListener("pointermove", move);
        addEventListener("pointerup", up);
        addEventListener("pointercancel", up);
      });
      // A drag ends with a click event; swallow it so dropping the phone doesn't open the tracker.
      obj.addEventListener(
        "click",
        (e) => {
          if (performance.now() - dragEndedAt < 300) {
            e.preventDefault();
            e.stopPropagation();
          }
        },
        true
      );
    }
    $(".tidy")?.addEventListener("click", () => {
      for (const obj of $$(".obj", desk)) {
        obj.style.removeProperty("--dx");
        obj.style.removeProperty("--dy");
      }
    });
  }

  // ---------- Oscilloscope music player ----------
  const audio = document.getElementById("song");
  const scope = $(".scope");
  if (audio && scope) {
    const runBtn = $(".run", scope);
    const readout = $(".scope-read", scope);
    const canvas = $("canvas", scope);
    const knob = $(".knob.vol", scope);
    const g = canvas.getContext("2d");
    const START = parseFloat(audio.dataset.start) || 0; // skip the quiet intro
    // Web Audio can only read a song served over http(s). On a file:// page it would read
    // silence AND mute the song, so there we skip it and draw a stand-in wave instead.
    const canAnalyse = location.protocol.startsWith("http") && (window.AudioContext || window.webkitAudioContext);
    let actx, analyser, samples, raf, fade;
    let volume = 0.55;       // what the volume knob is set to
    let armed = false;       // autoplay was blocked; waiting for the visitor's first click or key
    let userStopped = false; // the visitor pressed STOP, so never start again on our own

    const fmt = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "-:--");

    const sizeCanvas = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.max(220, Math.round(canvas.clientWidth * dpr));
      canvas.height = Math.round((canvas.width * 260) / 440);
      draw();
    };

    const connect = () => {
      if (actx || !canAnalyse) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      actx = new AC();
      analyser = actx.createAnalyser();
      analyser.fftSize = 4096; // 4096 samples: room to find a trigger point and still draw 1600 after it
      samples = new Uint8Array(analyser.fftSize);
      actx.createMediaElementSource(audio).connect(analyser);
      analyser.connect(actx.destination);
    };

    const fadeTo = (target, ms, then) => {
      cancelAnimationFrame(fade);
      const from = audio.volume;
      const t0 = performance.now();
      const step = (now) => {
        // The first frame's timestamp can be a hair BEFORE t0, which would make p negative and the
        // volume negative. The browser throws on that and the fade would stop, leaving the song silent.
        const p = Math.min(1, Math.max(0, (now - t0) / ms));
        audio.volume = Math.min(1, Math.max(0, from + (target - from) * p));
        if (p < 1) fade = requestAnimationFrame(step);
        else then?.();
      };
      fade = requestAnimationFrame(step);
    };

    // Only call this during a click or key press: browsers keep an AudioContext
    // suspended until then, and a suspended one would silence the song.
    const unlock = () => {
      connect();
      if (actx?.state === "suspended") actx.resume();
    };

    // fromGesture = false is the autoplay attempt on page load. Returns true if it plays.
    const play = async (fromGesture = true) => {
      if (fromGesture) unlock();
      if (audio.currentTime < START) audio.currentTime = START;
      audio.volume = 0;
      try {
        await audio.play();
      } catch (err) {
        if (fromGesture) {
          readout.textContent = "CH1 · NO SIGNAL";
          console.warn("Could not play the song:", err);
        }
        return false;
      }
      armed = false;
      fadeTo(volume, 700);
      return true;
    };
    const pause = () => {
      userStopped = true;
      fadeTo(0, 250, () => audio.pause());
    };
    const toggle = () => {
      if (!audio.paused) return pause();
      userStopped = false;
      play();
    };

    // RUN on the scope, the scope's screen, the SONG button in the corner, and parts-list row 4
    $$("[data-toggle-song]").forEach((el) => el.addEventListener("click", toggle));
    $(".scope-screen", scope).addEventListener("click", toggle);

    // ---------- Volume knob: drag up or down, or use the arrow keys ----------
    const setVolume = (v) => {
      volume = Math.max(0, Math.min(1, v));
      const pct = Math.round(volume * 100);
      knob.style.setProperty("--turn", `${-135 + volume * 270}deg`);
      knob.setAttribute("aria-valuenow", pct);
      knob.setAttribute("aria-valuetext", `${pct} percent`);
      if (!audio.paused) {
        cancelAnimationFrame(fade); // a fade in progress would fight the knob
        audio.volume = volume;
      }
    };
    if (knob) {
      knob.addEventListener("pointerdown", (e) => {
        e.stopPropagation(); // don't drag the whole scope across the desk
        knob.setPointerCapture(e.pointerId);
        const y0 = e.clientY;
        const v0 = volume;
        const move = (ev) => setVolume(v0 + (y0 - ev.clientY) / 140); // 140px of travel = the full range
        const up = () => {
          knob.removeEventListener("pointermove", move);
          knob.removeEventListener("pointerup", up);
          knob.removeEventListener("pointercancel", up);
        };
        knob.addEventListener("pointermove", move);
        knob.addEventListener("pointerup", up);
        knob.addEventListener("pointercancel", up);
      });
      knob.addEventListener("keydown", (e) => {
        const step = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[e.key];
        if (!step) return;
        e.preventDefault();
        setVolume(volume + step);
      });
      setVolume(volume);
    }

    // ---------- Autoplay ----------
    // Browsers block sound until the visitor has clicked or pressed a key on the page.
    // So: try on load; if blocked, start on the first click or key press anywhere.
    const GESTURES = ["pointerdown", "keydown", "touchend"];
    const stopListening = () => GESTURES.forEach((t) => removeEventListener(t, onFirstGesture, true));
    async function onFirstGesture(e) {
      if (userStopped) return stopListening();
      if (!audio.paused) {
        unlock(); // already playing (autoplay was allowed): connect the real waveform now
        return stopListening();
      }
      // These toggle the song themselves; starting it here too would make that same click stop it again.
      if (e.target.closest?.("[data-toggle-song], .scope-screen")) return stopListening();
      if (await play(true)) stopListening(); // a modifier key (like ⌘) doesn't count; wait for the next one
    }
    GESTURES.forEach((t) => addEventListener(t, onFirstGesture, true));
    play(false).then((ok) => {
      if (ok || audio.paused === false) return;
      armed = true;
      draw();
    });

    // If a browser ignores the early seek, catch it as soon as playback starts.
    audio.addEventListener("playing", () => {
      if (audio.currentTime < START - 0.25) audio.currentTime = START;
      prove("song"); // "Sound" proof
    });
    // Loop from where the song kicks in, not from the intro.
    audio.addEventListener("ended", () => {
      audio.currentTime = START;
      audio.play();
    });
    const showPlaying = (playing) => {
      scope.classList.toggle("on", playing);
      root.classList.toggle("song-on", playing);
      runBtn.textContent = playing ? "STOP" : "RUN";
      runBtn.setAttribute("aria-label", `${playing ? "Pause" : "Play"} Stressed Out (instrumental) by Babyface`);
      $$("[data-toggle-song][aria-pressed]").forEach((el) => el.setAttribute("aria-pressed", String(playing)));
      $(".dock-song")?.setAttribute("aria-label", playing ? "Pause the song" : "Play the song");
      cancelAnimationFrame(raf);
      if (playing) raf = requestAnimationFrame(loop);
      else draw();
    };
    audio.addEventListener("play", () => showPlaying(true));
    audio.addEventListener("pause", () => showPlaying(false));

    function draw(time = 0) {
      const W = canvas.width;
      const H = canvas.height;
      const u = W / 440; // 1 unit = 1px at the base size
      g.fillStyle = "#0E1712";
      g.fillRect(0, 0, W, H);

      // graticule: 10 x 6 divisions, brighter centre lines with ticks
      g.lineWidth = Math.max(1, u);
      g.strokeStyle = "rgba(124, 255, 178, .09)";
      g.beginPath();
      for (let i = 1; i < 10; i++) g.moveTo((W * i) / 10, 0), g.lineTo((W * i) / 10, H);
      for (let i = 1; i < 6; i++) g.moveTo(0, (H * i) / 6), g.lineTo(W, (H * i) / 6);
      g.stroke();
      g.strokeStyle = "rgba(124, 255, 178, .22)";
      g.beginPath();
      g.moveTo(0, H / 2), g.lineTo(W, H / 2), g.moveTo(W / 2, 0), g.lineTo(W / 2, H);
      for (let i = 0; i <= 50; i++) g.moveTo((W * i) / 50, H / 2 - 3 * u), g.lineTo((W * i) / 50, H / 2 + 3 * u);
      g.stroke();

      // the trace
      const playing = !audio.paused;
      const N = 220;
      const ys = new Array(N);
      if (playing && analyser && actx.state === "running") {
        analyser.getByteTimeDomainData(samples);
        // trigger on a rising zero crossing so the wave holds still instead of scrolling
        let t = 0;
        for (let i = 1; i < samples.length - 1600; i++) if (samples[i - 1] < 128 && samples[i] >= 128) { t = i; break; }
        // average a few samples per point (smoother line), and undo the volume knob so
        // the wave fills the screen no matter how loud the song is set
        const span = 1600 / N;
        const gain = 1.4 / Math.max(audio.volume, 0.15);
        for (let i = 0; i < N; i++) {
          let sum = 0;
          for (let k = 0; k < span; k++) sum += samples[t + Math.floor(i * span + k)] - 128;
          ys[i] = Math.tanh((sum / span / 128) * gain) * 0.95; // tanh rounds off loud peaks instead of flattening them
        }
      } else if (playing) {
        const s = time / 1000;
        const amp = 0.35 + 0.25 * Math.sin(s * 2.1) * Math.sin(s * 0.7);
        for (let i = 0; i < N; i++) {
          const x = i / N;
          ys[i] = amp * (Math.sin(x * 18 + s * 9) * 0.7 + Math.sin(x * 47 - s * 13) * 0.3);
        }
      } else {
        for (let i = 0; i < N; i++) ys[i] = (Math.random() - 0.5) * 0.015;
      }
      g.strokeStyle = "#7CFFB2";
      g.lineWidth = 2.2 * u;
      g.shadowColor = "#4BE07F";
      g.shadowBlur = 12 * u;
      g.beginPath();
      for (let i = 0; i < N; i++) {
        const x = (i / (N - 1)) * W;
        const y = H / 2 - ys[i] * H * 0.42;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      g.shadowBlur = 0;

      readout.textContent = playing
        ? `CH1 · ${fmt(audio.currentTime)} / ${fmt(audio.duration)}`
        : armed
          ? "CH1 · ARMED · click anywhere"
          : "CH1 · STOP · press RUN";
    }
    function loop(time) {
      draw(time);
      raf = requestAnimationFrame(loop);
    }

    addEventListener("resize", sizeCanvas);
    sizeCanvas();
  }

  // ---------- Copy email ("A friend" proof) ----------
  const copyBtn = $(".copy");
  const copyStatus = $(".copy-status");
  copyBtn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(copyBtn.dataset.copy);
      copyStatus.textContent = "Copied.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents($(".email"));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      copyStatus.textContent = "Selected. Press ⌘C.";
    }
    prove("hi");
    setTimeout(() => (copyStatus.textContent = ""), 2400);
  });
  $(".email")?.addEventListener("click", () => prove("hi"));

  const year = $(".year");
  if (year) year.textContent = new Date().getFullYear();
})();
