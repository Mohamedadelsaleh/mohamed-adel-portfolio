/* Progressive enhancement only. With this file missing or broken, every
   section is still visible and every link works. */
(function () {
  'use strict';

  var doc = document;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var raf = window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };

  /* ---------- scroll progress ---------- */
  var bar = doc.getElementById('bar');
  function progress() {
    if (!bar) return;
    var max = doc.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) * 100 : 0).toFixed(2) + '%';
  }

  /* ---------- reveal: visible by default, hidden only when JS confirms
       the element starts below the fold ---------- */
  var revealables = [].slice.call(doc.querySelectorAll('.reveal'));
  var pending = [];

  function below(el) { return el.getBoundingClientRect().top > window.innerHeight * 0.94; }
  function show(el) {
    el.classList.remove('is-below');
    var i = pending.indexOf(el);
    if (i > -1) pending.splice(i, 1);
  }

  if (!reduce.matches && 'IntersectionObserver' in window && revealables.length) {
    revealables.forEach(function (el) {
      if (below(el)) { el.classList.add('is-below'); pending.push(el); }
    });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });

    pending.forEach(function (el) { io.observe(el); });

    var clearAll = function () { pending.slice().forEach(show); };
    window.addEventListener('scroll', function () {
      pending.slice().forEach(function (el) { if (!below(el)) show(el); });
    }, { passive: true });
    window.addEventListener('resize', function () {
      pending.slice().forEach(function (el) { if (!below(el)) show(el); });
    });
    window.addEventListener('touchstart', clearAll, { passive: true, once: true });
    window.addEventListener('pointerdown', clearAll, { passive: true, once: true });
    setTimeout(clearAll, 6000);
  }

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    raf(function () { progress(); ticking = false; });
  }, { passive: true });
  progress();

  /* ---------- ambient sound: on as soon as the page can, off on request ---------- */
  var soundBtn = doc.getElementById('sound');
  if (soundBtn) {
    var audio = null;
    var on = false;
    var starting = false;
    var armed = false;
    var fadeTimer = 0;
    var attempt = 0;
    var TARGET = 0.55;                 // sits under the page, never over it
    var FADE = 1500;                   // it arrives while someone is reading
    var KEY = 'ma-ambient';
    var label = soundBtn.querySelector('.sound__label');

    var paint = function (state) {
      on = state;
      soundBtn.setAttribute('aria-pressed', state ? 'true' : 'false');
      if (label) label.textContent = state ? 'Sound on' : 'Sound off';
    };
    var remember = function (v) { try { sessionStorage.setItem(KEY, v); } catch (e) {} };

    // The element is built the first time the page decides to play, so the file
    // is never fetched before that and nothing waits on it.
    var ensure = function () {
      if (audio) return audio;
      audio = new Audio();
      audio.loop = true;
      audio.preload = 'auto';
      audio.src = 'assets/ambient-loop.mp3';
      audio.volume = 0;
      return audio;
    };

    var fadeIn = function () {
      clearInterval(fadeTimer);
      audio.volume = 0;
      var t0 = Date.now();
      fadeTimer = setInterval(function () {
        var k = Math.min(1, (Date.now() - t0) / FADE);
        audio.volume = TARGET * k;
        if (k === 1) clearInterval(fadeTimer);
      }, 50);
    };

    // Browsers only hand out playback after a gesture, so the first one anywhere
    // on the page finishes what the autoplay attempt could not start.
    var first = function (e) {
      if (e && e.target && soundBtn.contains(e.target)) return;  // the button starts itself
      start();
    };
    // Scrolling is not a user activation everywhere, so it gets one attempt a
    // second rather than one per event; the press and key listeners are exact.
    var lastNudge = 0;
    var nudge = function (e) {
      if (e && e.target && soundBtn.contains(e.target)) return;
      var now = Date.now();
      if (now - lastNudge < 1000) return;
      lastNudge = now;
      start();
    };
    var arm = function () {
      if (armed) return;
      armed = true;
      window.addEventListener('pointerdown', first, { passive: true });
      window.addEventListener('touchstart', first, { passive: true });
      window.addEventListener('keydown', first);
      window.addEventListener('wheel', nudge, { passive: true });
      window.addEventListener('scroll', nudge, { passive: true });
    };
    var disarm = function () {
      if (!armed) return;
      armed = false;
      window.removeEventListener('pointerdown', first);
      window.removeEventListener('touchstart', first);
      window.removeEventListener('keydown', first);
      window.removeEventListener('wheel', first);
      window.removeEventListener('scroll', first);
    };

    var start = function () {
      if (on || starting) return;      // many gestures, one start
      starting = true;
      var mine = ++attempt;
      var a = ensure();
      var p = a.play();
      var ok = function () {
        if (mine !== attempt) return;
        starting = false;
        disarm();
        fadeIn();
        paint(true);
        remember('on');
      };
      var no = function () {
        if (mine !== attempt) return;
        starting = false;
        clearInterval(fadeTimer);
        a.volume = 0;
        paint(false);                  // nothing is playing, so it says off
        arm();                         // a real gesture will do it
      };
      if (p && p.then) { p.then(ok, no); } else { ok(); }
    };

    var stop = function () {
      attempt++;
      starting = false;
      disarm();
      clearInterval(fadeTimer);
      if (audio) { audio.pause(); audio.currentTime = 0; audio.volume = 0; }
      paint(false);
      remember('off');
    };

    soundBtn.addEventListener('click', function () { if (on) { stop(); } else { start(); } });

    // Try immediately, but only once the first paint is out of the way. A stored
    // "off" wins: someone who turned it off is not fought on their next page.
    var boot = function () {
      var stored = null;
      try { stored = sessionStorage.getItem(KEY); } catch (e) {}
      if (stored === 'off') { paint(false); return; }
      start();
    };
    if (doc.readyState === 'complete') setTimeout(boot, 0);
    else raf(function () { setTimeout(boot, 0); });
  }
})();
