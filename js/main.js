/* ============================================================
   Cheddar — cheddarcam.com
   Progressive enhancement only. The site is fully readable
   with JS disabled; this adds audio demos + gentle motion.
   ============================================================ */
(function () {
  "use strict";

  var prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  /* --------------------------------------------------------
     Animated mascots: each [data-mascot-video] swaps its still
     for a transparent loop. Safari/iOS only render alpha from
     HEVC (.mov); everyone else gets VP9 (.webm). Nothing loads
     until the page has finished and the mascot is near the
     viewport and actually displayed (the footer one is hidden
     on phones). A [data-mascot-eager] stage (the hero) attaches
     at once and shows the video from the start, no crossfade:
     the still is only a fallback for when playback is refused.
     Reduced-motion users keep the stills.
     -------------------------------------------------------- */
  (function () {
    var stages = document.querySelectorAll("[data-mascot-video]");
    if (!stages.length || prefersReduced || !("IntersectionObserver" in window)) return;
    var ua = navigator.userAgent;
    var isWebKit = /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg|Android/.test(ua);

    function play(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } // refused: still stays

    // Playback refused or the file failed: drop the video and put the still back.
    function fallback(stage, v) {
      if (stage._mascotVideo !== v) return;
      stage._mascotVideo = null;
      stage.classList.remove("has-video", "is-playing");
      if (v.parentNode) v.parentNode.removeChild(v);
    }

    function attach(stage) {
      var eager = stage.hasAttribute("data-mascot-eager");
      var v = document.createElement("video");
      v.className = "mascot-video";
      v.muted = true;
      v.loop = true;
      v.autoplay = true;
      v.playsInline = true;
      v.preload = eager ? "auto" : "metadata";
      v.setAttribute("muted", "");
      v.setAttribute("playsinline", "");
      v.setAttribute("aria-hidden", "true");
      v.addEventListener("playing", function () { stage.classList.add("is-playing"); });
      v.addEventListener("error", function () { fallback(stage, v); });
      v.src = stage.getAttribute(isWebKit ? "data-mov" : "data-webm");
      stage.appendChild(v);
      stage._mascotVideo = v;
      if (eager) stage.classList.add("has-video"); // hide the still now; no fade
      var p = v.play();
      if (p && p.catch) p.catch(function (err) {
        // Only a genuine refusal (autoplay policy, unsupported file) brings the still
        // back. An AbortError just means the browser paused us mid-start, e.g. a
        // background tab: the video is fine and resumes with the tab.
        if (eager && err && (err.name === "NotAllowedError" || err.name === "NotSupportedError")) fallback(stage, v);
      });
      return v;
    }

    function init() {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          var stage = e.target;
          if (e.isIntersecting) {
            if (!stage._mascotVideo) {
              if (!stage.offsetWidth) return; // display:none (e.g. footer on phones)
              attach(stage);
            } else play(stage._mascotVideo);
          } else if (stage._mascotVideo) {
            stage._mascotVideo.pause(); // don't burn battery looping off-screen
          }
        });
      }, { rootMargin: "300px 0px" });
      Array.prototype.forEach.call(stages, function (s) { io.observe(s); });
    }

    // Browsers pause silent videos in background tabs; pick them back up on return.
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) return;
      Array.prototype.forEach.call(stages, function (s) { if (s._mascotVideo) play(s._mascotVideo); });
    });

    // The hero doesn't wait for window load — that delay is what made the swap visible.
    Array.prototype.forEach.call(stages, function (s) {
      if (s.hasAttribute("data-mascot-eager") && s.offsetWidth) attach(s);
    });
    if (document.readyState === "complete") init();
    else window.addEventListener("load", init);
  })();

  /* --------------------------------------------------------
     Store links — single source of truth. The HTML carries the same
     URLs as a no-JS fallback; change both when a listing moves.
     -------------------------------------------------------- */
  var STORE_URLS = {
    "[data-app-store]": "https://apps.apple.com/us/app/cheddar-creative-kids-camera/id6837011205", // live since 2026-12-03
    "[data-play-store]": "https://play.google.com/store/apps/details?id=com.cheddarcam.android" // live since 2026-10-26
  };
  Object.keys(STORE_URLS).forEach(function (selector) {
    Array.prototype.forEach.call(
      document.querySelectorAll(selector),
      function (a) {
        a.setAttribute("href", STORE_URLS[selector]);
        a.setAttribute("rel", "noopener");
      }
    );
  });

  /* --------------------------------------------------------
     Mobile nav: hamburger toggles the nav pill into a dropdown.
     Closes on link click, Escape, or an outside click.
     -------------------------------------------------------- */
  (function () {
    var header = document.querySelector(".site-header");
    var toggle = document.querySelector("[data-nav-toggle]");
    var menu = document.getElementById("primary-nav");
    if (!header || !toggle || !menu) return;

    function setOpen(open) {
      header.classList.toggle("nav-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    }
    toggle.addEventListener("click", function (e) {
      e.stopPropagation();
      setOpen(!header.classList.contains("nav-open"));
    });
    Array.prototype.forEach.call(menu.querySelectorAll("a"), function (a) {
      a.addEventListener("click", function () { setOpen(false); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setOpen(false);
    });
    document.addEventListener("click", function (e) {
      if (header.classList.contains("nav-open") && !header.contains(e.target)) {
        setOpen(false);
      }
    });
  })();

  /* --------------------------------------------------------
     Audio: one clip at a time. Shared across voice chips and
     ContentCards. Any element with [data-audio] participates.
     -------------------------------------------------------- */
  var current = null;        // currently playing <audio>
  var currentEl = null;      // its trigger element

  function stopCurrent() {
    if (current) {
      current.pause();
      current.currentTime = 0;
    }
    if (currentEl) {
      currentEl.classList.remove("is-playing");
      currentEl.setAttribute("aria-pressed", "false");
    }
    current = null;
    currentEl = null;
  }

  function wireAudio(el) {
    var src = el.getAttribute("data-audio");
    if (!src) return;

    var audio = new Audio();
    audio.preload = "none";
    audio.src = src;
    el._audio = audio;            // the Tell Me line reads this clip's clock

    el.setAttribute("aria-pressed", "false");

    audio.addEventListener("ended", function () {
      el.classList.remove("is-playing");
      el.setAttribute("aria-pressed", "false");
      if (current === audio) { current = null; currentEl = null; }
    });

    audio.addEventListener("error", function () {
      // Missing/unsupported clip: fail quietly, don't leave it "playing".
      el.classList.remove("is-playing");
      el.setAttribute("aria-pressed", "false");
      el.classList.add("is-unavailable");
    });

    el.addEventListener("click", function () {
      var isThis = current === audio;
      stopCurrent();
      if (isThis) return;           // second click on same = stop

      var playPromise = audio.play();
      current = audio;
      currentEl = el;
      el.classList.add("is-playing");
      el.setAttribute("aria-pressed", "true");

      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(function () {
          el.classList.remove("is-playing");
          el.setAttribute("aria-pressed", "false");
          if (current === audio) { current = null; currentEl = null; }
        });
      }
    });
  }

  Array.prototype.forEach.call(
    document.querySelectorAll("[data-audio]"),
    wireAudio
  );

  /* --------------------------------------------------------
     Tell Me: the chosen character's line lights up word by
     word while his clip plays, paced by the clip's own clock.
     The cast buttons are ordinary [data-audio] triggers, so
     the shared player above does the playing; this listener
     is added after it and so runs once it has started or
     stopped the clip.
     -------------------------------------------------------- */
  (function () {
    var says = document.querySelector("[data-talk-says]");
    var voices = document.querySelectorAll(".cast-voice[data-says]");
    if (!says || !voices.length) return;

    var active = null;   // the button whose clip is playing
    var spans = [];
    var frame = 0;

    // Put the line on the page one word per span, so each can light in turn.
    function setLine(text) {
      while (says.firstChild) says.removeChild(says.firstChild);
      var words = text.split(" ");
      spans = words.map(function (word, i) {
        var span = document.createElement("span");
        span.className = "w";
        span.textContent = word;
        says.appendChild(span);
        if (i < words.length - 1) says.appendChild(document.createTextNode(" "));
        return span;
      });
    }

    function rest() {
      cancelAnimationFrame(frame);
      active = null;
      says.classList.remove("is-speaking");
    }

    function tick() {
      if (!active || !active.classList.contains("is-playing")) { rest(); return; }
      var audio = active._audio;
      var length = audio && audio.duration;
      if (length && isFinite(length)) {
        // The clips end on a short tail of quiet, so the words finish a little before the clip.
        var said = Math.ceil((audio.currentTime / (length * 0.86)) * spans.length);
        for (var i = 0; i < spans.length && i < said; i++) spans[i].classList.add("is-said");
      }
      frame = requestAnimationFrame(tick);
    }

    Array.prototype.forEach.call(voices, function (button) {
      button.addEventListener("click", function () {
        cancelAnimationFrame(frame);
        if (!button.classList.contains("is-playing")) { rest(); return; }   // second tap: stopped
        active = button;
        setLine(button.getAttribute("data-says"));
        says.classList.add("is-speaking");
        frame = requestAnimationFrame(tick);
      });
    });
  })();


  // Stop audio when the tab is hidden (kids wander off).
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stopCurrent();
  });

  /* --------------------------------------------------------
     Graceful screenshots: any element with data-shot may
     reference a real screenshot. If it loads, swap it in and
     hide the placeholder. If it 404s, the placeholder stays.
     -------------------------------------------------------- */
  Array.prototype.forEach.call(
    document.querySelectorAll("[data-shot]"),
    function (host) {
      var src = host.getAttribute("data-shot");
      if (!src) return;
      var probe = new Image();
      probe.onload = function () {
        var img = document.createElement("img");
        img.src = src;
        img.alt = host.getAttribute("data-shot-alt") || "";
        img.decoding = "async";
        img.loading = "lazy";
        host.insertBefore(img, host.firstChild);
        host.classList.add("has-shot");
      };
      probe.src = src;   // if it 404s, onload never fires; placeholder stays
    }
  );

  /* --------------------------------------------------------
     Full-width photo band: swap in the real lifestyle photo
     as a background once it loads; otherwise keep the gradient
     placeholder. (Setting .style is CSSOM, allowed under CSP.)
     -------------------------------------------------------- */
  Array.prototype.forEach.call(
    document.querySelectorAll("[data-photo]"),
    function (band) {
      var src = band.getAttribute("data-photo");
      if (!src) return;
      var probe = new Image();
      probe.onload = function () {
        band.style.backgroundImage = "url(" + JSON.stringify(src) + ")";
        band.classList.add("has-photo");
      };
      probe.src = src;
    }
  );

  /* --------------------------------------------------------
     Storytime cards: each card's data-kb (seconds, roughly the
     clip length) becomes the --kb-dur CSS variable that paces
     the Ken Burns zoom while its story plays. Set via CSSOM
     because our CSP blocks inline style attributes.
     -------------------------------------------------------- */
  Array.prototype.forEach.call(
    document.querySelectorAll(".story-card[data-kb]"),
    function (card) {
      card.style.setProperty("--kb-dur", card.getAttribute("data-kb") + "s");
    }
  );

  /* --------------------------------------------------------
     Camera demo: pressing the shutter flashes the viewfinder white
     and moves on to the next photo. The photo just taken lands on
     the gallery button, as the newest photo does in the app.
     -------------------------------------------------------- */
  (function () {
    var cam = document.querySelector("[data-hero-cam]");
    if (!cam) return;
    var frames = Array.prototype.slice.call(cam.querySelectorAll(".hcam-frame"));
    var shutter = cam.querySelector("[data-hero-shutter]");
    var flash = cam.querySelector("[data-hero-flash]");
    var roll = cam.querySelector("[data-hero-roll]");
    var thumbs = Array.prototype.slice.call(cam.querySelectorAll(".appcam-thumb"));
    if (frames.length < 2 || !shutter) return;
    var idx = 0;

    var view = cam.querySelector(".appcam-view");

    // The disc shows the photo just taken and pops, as the newest photo does in the app.
    function land(taken) {
      thumbs.forEach(function (t, i) { t.classList.toggle("is-current", i === taken); });
      if (roll) {
        roll.classList.remove("is-catch");
        void roll.offsetWidth; // restart the catch pop
        roll.classList.add("is-catch");
      }
    }

    // The photo just taken shrinks out of the viewfinder and drops into the gallery
    // disc, then the disc takes it. Positions come from offsets (both share .appcam as
    // their offsetParent), so the phone's hover tilt doesn't throw them off.
    function fly(taken) {
      var match = frames[taken].className.match(/\bhf-\d+\b/);
      if (prefersReduced || !view || !roll || !match || typeof view.animate !== "function") { land(taken); return; }
      var w = view.offsetWidth, h = view.offsetHeight, g = roll.offsetWidth;
      var dx = (roll.offsetLeft + g / 2) - (view.offsetLeft + w / 2);
      var dy = (roll.offsetTop + roll.offsetHeight / 2) - (view.offsetTop + h / 2);
      var crop = Math.max(0, (h - w) / 2);
      var radius = window.getComputedStyle(view).borderTopLeftRadius;
      var ghost = document.createElement("div");
      ghost.className = "appcam-fly " + match[0];
      ghost.setAttribute("aria-hidden", "true");
      ghost.style.left = view.offsetLeft + "px";
      ghost.style.top = view.offsetTop + "px";
      ghost.style.width = w + "px";
      ghost.style.height = h + "px";
      cam.appendChild(ghost);
      var anim = ghost.animate([
        { transform: "translate(0px, 0px) scale(1)", clipPath: "inset(0px 0px round " + radius + ")" },
        { transform: "translate(" + dx + "px, " + dy + "px) scale(" + (g / w) + ")", clipPath: "inset(" + crop + "px 0px round " + (w / 2) + "px)" }
      ], { duration: 480, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "forwards" });
      anim.onfinish = function () {
        land(taken);
        if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
      };
    }

    shutter.addEventListener("click", function () {
      if (flash) {
        flash.classList.remove("is-flash");
        void flash.offsetWidth; // restart the flash animation
        flash.classList.add("is-flash");
      }
      // Swap the photo at the peak of the flash so the change is hidden.
      window.setTimeout(function () {
        var taken = idx;
        idx = (idx + 1) % frames.length;
        frames[taken].classList.remove("is-current");
        frames[idx].classList.add("is-current");
        fly(taken);
      }, prefersReduced ? 0 : 120);
    });

    // The "tap me" ring only loops while the camera is on screen.
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { cam.classList.toggle("is-onscreen", e.isIntersecting); });
      }).observe(cam);
    } else {
      cam.classList.add("is-onscreen");
    }
  })();

  /* --------------------------------------------------------
     Mouse-tilt on showcase phones. The phone lifts slightly and
     tilts toward the cursor, pivoting from its base. Purely an
     enhancement — to roll it back, delete this whole block (the
     CSS :hover lift stays as a graceful fallback).
     -------------------------------------------------------- */
  (function () {
    if (prefersReduced) return;
    var MAX_TILT = 2; // degrees at the far left/right edge
    Array.prototype.forEach.call(
      document.querySelectorAll(".fpanel-media .phone, .hero-phone"),
      function (el) {
        el.addEventListener("mousemove", function (e) {
          var r = el.getBoundingClientRect();
          var x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); // 0=left, 1=right
          var tilt = (x - 0.5) * 2 * MAX_TILT;
          el.style.transform = "translateY(-2px) rotate(" + tilt.toFixed(2) + "deg)";
        });
        el.addEventListener("mouseleave", function () {
          el.style.transform = "";
        });
      }
    );
  })();

  /* --------------------------------------------------------
     Parents section: a working copy of the app's Settings screen.
     Mirrors SettingsScreen.kt: a switch opens its card's extra rows,
     and the pickers reword the description the way the app does.
     Nothing is stored; it resets on reload.
     -------------------------------------------------------- */
  (function () {
    var demo = document.querySelector("[data-settings-demo]");
    if (!demo) return;
    var picked = { limit: 10, session: 5, rest: 10 };
    function isOn(key) {
      var s = demo.querySelector('[data-sw="' + key + '"]');
      return !!s && s.getAttribute("aria-checked") === "true";
    }
    function setText(sel, text) {
      var el = demo.querySelector(sel);
      if (el) el.textContent = text;
    }
    function describe() {
      setText("[data-limit-desc]", "Limits photos to " + picked.limit + " per hour.");
      setText("[data-timer-desc]", isOn("timer")
        ? "After " + picked.session + " minutes, a " + picked.rest + "-minute break."
        : "A break after a set time of play.");
    }
    Array.prototype.forEach.call(demo.querySelectorAll("[data-sw]"), function (s) {
      s.addEventListener("click", function () {
        var on = s.getAttribute("aria-checked") !== "true";
        s.setAttribute("aria-checked", on ? "true" : "false");
        if (s.hasAttribute("data-opens")) {
          var card = s.closest ? s.closest(".as-card") : null;
          if (card) card.classList.toggle("is-on", on);
        }
        describe();
      });
    });
    Array.prototype.forEach.call(demo.querySelectorAll("[data-pick]"), function (group) {
      var buttons = group.querySelectorAll("button");
      Array.prototype.forEach.call(buttons, function (b) {
        b.addEventListener("click", function () {
          Array.prototype.forEach.call(buttons, function (x) {
            x.setAttribute("aria-pressed", x === b ? "true" : "false");
          });
          picked[group.getAttribute("data-pick")] = parseInt(b.getAttribute("data-v"), 10);
          describe();
        });
      });
    });
  })();

  /* --------------------------------------------------------
     Games shelf: the Explorer demo. Mirrors the app's pick-a-hunt
     carousel: settling on a mission makes Cheddar say it. The cards
     are ordinary [data-audio] triggers, so the shared player above
     does the playing; this only moves the carousel (by setting --i,
     which the stylesheet turns into the track's position) and shows
     the words he is saying.
     -------------------------------------------------------- */
  (function () {
    var demo = document.querySelector("[data-explorer-demo]");
    if (!demo) return;
    var track = demo.querySelector("[data-explorer-track]");
    var view = demo.querySelector("[data-explorer-view]");
    var cards = demo.querySelectorAll(".ex-card");
    var says = document.querySelector("[data-explorer-says]");
    var index = 3;
    if (!track || !cards.length) return;

    // Every line he can say sits, hidden, in the same grid cell as the
    // visible one, so the box is always as tall as the longest line and
    // the arrows below it stay put while the missions change.
    if (says) {
      Array.prototype.forEach.call(cards, function (card) {
        var ghost = document.createElement("q");
        ghost.className = "shelf-says-ghost";
        ghost.setAttribute("aria-hidden", "true");
        ghost.textContent = card.getAttribute("data-says");
        says.parentNode.appendChild(ghost);
      });
    }

    var swapTimer = null;
    // The old line fades out, the words change, the new line fades in.
    function say(text) {
      if (!says || says.textContent === text) return;
      window.clearTimeout(swapTimer);
      says.classList.add("is-swapping");
      swapTimer = window.setTimeout(function () {
        says.textContent = text;
        says.classList.remove("is-swapping");
      }, 120);
    }
    function focusCard(n) {
      index = (n + cards.length) % cards.length;
      track.style.setProperty("--i", index);
      Array.prototype.forEach.call(cards, function (card, i) {
        card.classList.toggle("is-focus", i === index);
      });
      say(cards[index].getAttribute("data-says"));
    }
    function speak(n) {
      focusCard(n);
      // Start over rather than toggle off if he is already saying this one.
      if (cards[index].classList.contains("is-playing")) stopCurrent();
      cards[index].click();
    }
    Array.prototype.forEach.call(cards, function (card, n) {
      card.addEventListener("click", function () { focusCard(n); });
      card.addEventListener("focus", function () { focusCard(n); view.scrollLeft = 0; });
    });
    function bind(sel, fn) {
      var el = document.querySelector(sel);
      if (el) el.addEventListener("click", fn);
    }
    bind("[data-explorer-prev]", function () { speak(index - 1); });
    bind("[data-explorer-next]", function () { speak(index + 1); });
    bind("[data-explorer-start]", function () { speak(index); });

    // Swipe: the track follows the finger, then settles on the nearest card.
    // A fling (over 0.11px per ms) or a drag past 60px moves one card.
    var CARD = 186, FLING = 0.11, DISTANCE = 60;
    var drag = null;
    var justDragged = false;
    function endDrag() {
      track.classList.remove("is-dragging");
      track.style.setProperty("--drag", "0px");
    }
    view.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      drag = { startX: e.clientX, x: e.clientX, t: e.timeStamp, prevX: e.clientX, prevT: e.timeStamp, moved: false, id: e.pointerId };
    });
    view.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.startX;
      if (!drag.moved) {
        if (Math.abs(dx) < 6) return;
        drag.moved = true;
        // Capture can throw if the pointer already ended; the drag works without it.
        try { if (view.setPointerCapture) view.setPointerCapture(e.pointerId); } catch (err) {}
        track.classList.add("is-dragging");
      }
      var far = Math.abs(dx) - CARD;
      var offset = far > 0 ? (dx > 0 ? 1 : -1) * (CARD + far * 0.25) : dx;
      track.style.setProperty("--drag", offset + "px");
      drag.prevX = drag.x; drag.prevT = drag.t;
      drag.x = e.clientX; drag.t = e.timeStamp;
    });
    view.addEventListener("pointerup", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag;
      drag = null;
      if (!d.moved) return;
      endDrag();
      justDragged = true;
      window.setTimeout(function () { justDragged = false; }, 0);
      var dx = e.clientX - d.startX;
      var v = (e.clientX - d.prevX) / Math.max(1, e.timeStamp - d.prevT);
      var fling = Math.abs(v) > FLING;
      if (fling || Math.abs(dx) > DISTANCE) speak(index + ((fling ? v : dx) < 0 ? 1 : -1));
    });
    view.addEventListener("pointercancel", function () {
      if (drag && drag.moved) endDrag();
      drag = null;
    });
    // A drag must not also count as a tap on the card under the finger.
    view.addEventListener("click", function (e) {
      if (!justDragged) return;
      e.stopPropagation();
      e.preventDefault();
      justDragged = false;
    }, true);
  })();

  /* --------------------------------------------------------
     Scroll-in reveal (skipped entirely under reduced motion).
     -------------------------------------------------------- */
  var reveals = document.querySelectorAll(".reveal, [data-reveal]");
  if (prefersReduced || !("IntersectionObserver" in window)) {
    Array.prototype.forEach.call(reveals, function (el) {
      el.classList.add("is-in");
    });
  } else {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    Array.prototype.forEach.call(reveals, function (el) {
      io.observe(el);
    });
  }
})();
