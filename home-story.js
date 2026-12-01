/* ═══════════════════════════════════════════════════════════════
   HOME STORY — pinned "How it works" scene (Phase 1)

   Pinning is opt-in: #scene-how gets .is-pinned only on a wide viewport
   with motion allowed. Without it the scene is simply the three steps
   stacked and fully visible — phones, reduced motion and no-JS all get
   the same readable fallback, with nothing hidden behind a class.

   The flag lives on the scene, not on <html>: the app rewrites
   documentElement.className for its own needs, which silently wiped a
   root-level flag and dropped the pin back to stacked until the next
   scroll.

   Step selection is computed from geometry, not from "which observer
   point was crossed": a 1px-beat + IntersectionObserver version was
   jump-sensitive (a scrollbar drag or a restored scroll position that
   landed between beats left the wrong step on screen). One passive
   listener with one getBoundingClientRect() per event, and the
   attribute is only written when the value actually changes, so CSS
   still owns every transition.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var scene = document.getElementById('scene-how');
  if (!scene) return;

  var track = scene.querySelector('.story-track');
  var wide = window.matchMedia('(min-width: 900px)');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var step = null;

  function canPin() {
    return wide.matches && !still.matches;
  }

  function setStep(next) {
    if (next === step) return;
    step = next;
    scene.setAttribute('data-step', String(next));
  }

  function sync() {
    if (!canPin() || !track) {
      if (scene.classList.contains('is-pinned')) {
        scene.classList.remove('is-pinned');
        scene.removeAttribute('data-step');
        step = null;
      }
      return;
    }

    if (!scene.classList.contains('is-pinned')) scene.classList.add('is-pinned');

    var rect = track.getBoundingClientRect();
    var travel = rect.height - window.innerHeight;   // how long the pin holds
    if (travel <= 0) { setStep(1); return; }

    var progress = (-rect.top) / travel;             // 0 as the pin starts, 1 as it releases
    if (progress < 0) progress = 0;
    if (progress > 1) progress = 1;

    setStep(progress < 1 / 3 ? 1 : (progress < 2 / 3 ? 2 : 3));
  }

  window.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  window.addEventListener('load', sync);
  document.addEventListener('visibilitychange', sync);

  if (wide.addEventListener) {
    wide.addEventListener('change', sync);
    still.addEventListener('change', sync);
  } else if (wide.addListener) {
    wide.addListener(sync);
    still.addListener(sync);
  }

  sync();
})();
