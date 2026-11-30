/* Glowphase · hero water band
   Mounts the shared water engine (review/water-engine.js) behind the editorial
   hero as a full-bleed band; the faded top/bottom edges are a CSS mask on the
   canvas. Crystal Max tokens: depth 150 · drag 200 · follow 100 · glow .80.
   Off for prefers-reduced-motion and touch pointers, stopped while the hero is
   offscreen (and while the tab is hidden, which the engine handles itself). */
(function () {
  'use strict';

  var hero = document.querySelector('.hero.hero-editorial');
  var band = document.getElementById('heroWaterBand');
  var cv = document.getElementById('heroWaterCanvas');
  if (!hero || !band || !cv || !window.GlowWater) return;

  var TOKENS = {
    depth: 150, drag: 200, follow: 100, glow: 0.80, size: 1,
    paintRate: 33, water: true, running: true
  };

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var coarse = window.matchMedia('(pointer: coarse)');
  var engine = null, live = false;

  function allowed() { return !reduce.matches && !coarse.matches; }

  function build() {
    if (!engine) {
      engine = window.GlowWater.mount({ stage: band, canvas: cv });
      engine.setTokens(TOKENS);
    }
    return engine;
  }

  function start() {
    if (!allowed()) { stop(); return; }
    build();
    live = true;
    band.classList.add('is-live');
    engine.setTokens({ running: true });
    engine.start();
    engine.syncClip();
  }

  function stop() {
    live = false;
    band.classList.remove('is-live');
    if (engine) engine.stop();
  }

  /* only simulate while the hero is on screen */
  var io = ('IntersectionObserver' in window)
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) start(); else stop();
        });
      }, { threshold: 0 })
    : null;
  if (io) io.observe(hero); else if (allowed()) start();

  /* one pointer drives the band; outside the hero the water is left alone */
  function local(e) {
    var r = band.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom) return null;
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  }

  window.addEventListener('pointermove', function (e) {
    if (!live || !engine) return;
    var p = local(e);
    if (p) engine.move(p[0], p[1]); else engine.leave();
  }, { passive: true });

  window.addEventListener('pointerdown', function (e) {
    if (!live || !engine) return;
    var p = local(e);
    if (p) engine.click(p[0], p[1]);
  }, { passive: true });

  var resync = function () { if (allowed()) start(); else stop(); };
  if (reduce.addEventListener) reduce.addEventListener('change', resync);
  if (coarse.addEventListener) coarse.addEventListener('change', resync);

  window.addEventListener('load', function () { if (engine) engine.syncClip(); });
})();
