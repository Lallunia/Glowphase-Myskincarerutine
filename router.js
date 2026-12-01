/* ═══════════════════════════════════════════════════════════════
   ROUTER — hash ⇄ showPage bridge (Phase 0)

   script.js owns showPage() and is deliberately left untouched (Thai
   strings, 10k lines). This file wraps the global instead, so every
   existing onclick="showPage('library', this)" keeps working while the
   URL, back/forward and deep links stay in sync.

   Classic script: no modules, no build step, no scroll listeners.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var PAGES = ['home', 'library', 'ingredients', 'builder', 'myroutine',
               'device', 'conflict', 'skinknowledge'];
  var base = window.showPage;

  if (typeof base !== 'function') return;   // script.js missing — stay inert

  var current = null;      // page id currently shown
  var offsets = {};        // page id -> last scrollY, restored on back/forward
  var html = document.documentElement;

  // We manage scroll positions ourselves; the browser's own restore fights
  // the offsets above on back/forward.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  function fromHash() {
    var h = String(location.hash || '').replace(/^#\/?/, '');
    return PAGES.indexOf(h) > -1 ? h : null;
  }

  // showPage() ends in window.scrollTo(0, 0). The stylesheet sets
  // html { scroll-behavior: smooth }, so that reset — and any restore we
  // run right after it — would animate. Turn it off for the duration.
  function instant(fn) {
    var prev = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    try { fn(); } finally { html.style.scrollBehavior = prev; }
  }

  function route(id, opts) {
    opts = opts || {};
    if (PAGES.indexOf(id) < 0) id = 'home';
    if (id === current) return;

    if (current) offsets[current] = window.scrollY;

    instant(function () { base(id, opts.btn || null); });
    current = id;

    if (opts.restore && offsets[id]) {
      instant(function () { window.scrollTo(0, offsets[id]); });
    }

    var url = '#/' + id;
    if (location.hash === url) return;
    try {
      if (opts.replace) history.replaceState(null, '', url);
      else history.pushState(null, '', url);
    } catch (e) {
      location.hash = url;   // file:// — hashchange handler no-ops on same page
    }
  }

  // Inline handlers resolve window.showPage at click time, so replacing the
  // global is enough — no markup changes anywhere in index.html.
  window.showPage = function (id, btn) {
    route(id, { btn: btn });
  };
  /* The app installs its own showPage wrapper once script.js boots (after
     this file), replacing the function object — so any property hung on it
     would disappear. The hook therefore lives on its own global. */
  window.gpRoute = route;

  function onHistory() {
    var id = fromHash() || 'home';
    if (id === current) return;
    route(id, { restore: true, replace: true });
  }

  window.addEventListener('popstate', onHistory);
  window.addEventListener('hashchange', onHistory);

  // The app boots on #page-home without touching the URL. Adopt whatever
  // hash the visitor arrived with once the initial render has settled.
  window.addEventListener('load', function () {
    var id = fromHash();

    if (!id || id === 'home') {
      current = 'home';
      try { history.replaceState(null, '', '#/home'); } catch (e) {}
      return;
    }

    route(id, { replace: true });
  });
})();
