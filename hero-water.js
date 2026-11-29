/* Glowphase · 1cm cursor water
   A single ring that sits EXACTLY under the pointer: no smoothing, no lerp,
   no trail buffer. Radius is a true 1cm (37.8 CSS px at 96 CSS dpi).
   Works on either the style-frame stage or the live hero.
   Paints synchronously inside pointermove and again each animation frame,
   so the ring can never be one frame behind the cursor. */
(function () {
  'use strict';

  var host = document.querySelector('#stage') ||
             document.querySelector('.hero.hero-editorial');
  if (!host || !window.requestAnimationFrame) return;

  var reduceMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  var RADIUS_PX = 37.8;   // 1cm
  var RIPPLE_MS = 450;    // a click ring dies fast — nothing lingers
  var LEAVE_MS  = 150;    // no fading ghost after the cursor leaves

  var cs = window.getComputedStyle(host);
  if (cs.position === 'static') host.style.position = 'relative';

  var canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'gp-water-cursor';
  canvas.style.position = 'absolute';
  canvas.style.inset = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.zIndex = '6';
  canvas.style.pointerEvents = 'none';
  canvas.style.display = 'block';
  canvas.style.mixBlendMode = 'screen';
  host.appendChild(canvas);

  var ctx = canvas.getContext('2d');
  var dpr = 1, W = 0, H = 0;

  function resize() {
    var r = host.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(host);
  window.addEventListener('resize', resize);

  var mx = 0, my = 0, inside = false, leaveAt = 0;
  var ripples = [];

  function ring(x, y, r, w) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
    ctx.lineWidth = w;
  }

  function drawDent(x, y, a) {
    if (a <= 0) return;
    var r = RADIUS_PX;

    // soft aqua wash filling the 1cm disc
    var wash = ctx.createRadialGradient(x, y, 0, x, y, r);
    wash.addColorStop(0.00, 'rgba(190,244,255,' + (0.34 * a).toFixed(3) + ')');
    wash.addColorStop(0.62, 'rgba(255,255,255,' + (0.20 * a).toFixed(3) + ')');
    wash.addColorStop(1.00, 'rgba(150,232,255,0)');
    ctx.fillStyle = wash;
    ring(x, y, r, 1);
    ctx.fill();

    // crisp rim exactly at 1cm
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.62 * a).toFixed(3) + ')';
    ring(x, y, r * 0.96, 1.3);
    ctx.stroke();

    // refracted highlight, top-left
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * a).toFixed(3) + ')';
    ring(x, y, r * 0.66, 1.7);
    ctx.stroke();

    // specular dot toward the light
    var sx = x - r * 0.28, sy = y - r * 0.32;
    var spec = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 0.24);
    spec.addColorStop(0, 'rgba(255,255,255,' + (0.6 * a).toFixed(3) + ')');
    spec.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = spec;
    ring(sx, sy, r * 0.24, 1);
    ctx.fill();
  }

  function toLocal(e) {
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  host.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var p = toLocal(e);
    if (e.getCoalescedEvents) {
      var list = e.getCoalescedEvents();
      if (list.length) {
        var last = list[list.length - 1];
        var r = canvas.getBoundingClientRect();
        p = { x: last.clientX - r.left, y: last.clientY - r.top };
      }
    }
    mx = p.x; my = p.y; inside = true;
    if (!coarse) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); drawDent(mx, my, 1); }
  });

  host.addEventListener('pointerleave', function () {
    inside = false; leaveAt = performance.now();
  });

  host.addEventListener('pointerdown', function (e) {
    var p = toLocal(e);
    ripples.push({ x: p.x, y: p.y, t0: performance.now() });
    if (ripples.length > 2) ripples.shift();
  });

  function frame(now) {
    requestAnimationFrame(frame);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    var show = inside || (now - leaveAt < LEAVE_MS);
    if (show && !coarse) {
      var fade = inside ? 1 : Math.max(0, 1 - (now - leaveAt) / LEAVE_MS);
      drawDent(mx, my, fade);
    }

    for (var i = ripples.length - 1; i >= 0; i--) {
      var rp = ripples[i];
      var age = (now - rp.t0) / RIPPLE_MS;
      if (age >= 1 || reduceMotion) { ripples.splice(i, 1); continue; }
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * (1 - age)).toFixed(3) + ')';
      ring(rp.x, rp.y, RADIUS_PX * (1 + age * 1.15), 1.5);
      ctx.stroke();
    }
  }
  requestAnimationFrame(frame);
})();
