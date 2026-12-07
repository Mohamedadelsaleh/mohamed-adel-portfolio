/* Progressive enhancement only. With this file missing or broken, every
   section is still visible, every link works, and the sound stays off. */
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

  /* ---------- ambient sound: off by default, fetched only on demand ---------- */
  var soundBtn = doc.getElementById('sound');
  if (soundBtn) {
    var audio = null;
    var on = false;
    var KEY = 'ma-ambient';
    var label = soundBtn.querySelector('.sound__label');

    var paint = function (state) {
      on = state;
      soundBtn.setAttribute('aria-pressed', state ? 'true' : 'false');
      if (label) label.textContent = state ? 'Sound on' : 'Sound off';
    };
    var remember = function (v) { try { sessionStorage.setItem(KEY, v); } catch (e) {} };

    var start = function () {
      if (!audio) {
        audio = new Audio();
        audio.loop = true;
        audio.volume = 0.55;      // sits under the page, never over it
        audio.preload = 'auto';   // fetched on first press only
        audio.src = 'assets/ambient-loop.mp3';   // nothing is fetched before this line runs
      }
      var p = audio.play();
      if (p && p.then) {
        p.then(function () { paint(true); remember('on'); })
         .catch(function () { paint(false); remember('off'); });
      } else {
        paint(true);
      }
    };

    var stop = function () {
      if (audio) { audio.pause(); audio.currentTime = 0; }
      paint(false);
      remember('off');
    };

    soundBtn.addEventListener('click', function () { if (on) { stop(); } else { start(); } });

    // A returning visitor in the same session gets their choice back, but the
    // browser still needs a gesture: resume on the first one, then forget it.
    try {
      if (sessionStorage.getItem(KEY) === 'on') {
        var resume = function (e) {
          if (e && e.target && soundBtn.contains(e.target)) return;
          window.removeEventListener('pointerdown', resume);
          window.removeEventListener('keydown', resume);
          if (!on) start();
        };
        window.addEventListener('pointerdown', resume, { passive: true });
        window.addEventListener('keydown', resume);
      }
    } catch (e) {}
  }
})();
