/* Glowphase · 1cm cursor water
   A single 1cm ring that sits EXACTLY under the pointer (no smoothing, no lerp,
   no trail buffer) and fades as the pointer speeds up, so it melts into the
   wake instead of reading as a sticker on top of the surface.
   Radius is a true 1cm (37.8 CSS px at 96 CSS dpi). */
(function () {
  'use strict';

  var host = document.querySelector('#stage') ||
             document.querySelector('.hero.hero-editorial');
  if (!host || !window.requestAnimationFrame) return;

  var reduceMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  var RADIUS_PX = 37.8;   // 1cm
  var RIPPLE_MS = 450;
  var LEAVE_MS  = 150;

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
  var prevX = 0, prevY = 0, prevT = 0, speed = 0;
  var ripples = [];

  function ring(x, y, r, w) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
    ctx.lineWidth = w;
  }

  /* a = presence (0..1), k = 1 when still → 0.55 at speed, so the ring
     dissolves into the wake on fast moves instead of chasing the cursor */
  function drawDent(x, y, a, k) {
    if (a <= 0) return;
    var r = RADIUS_PX;
    var A = a * k;

    var wash = ctx.createRadialGradient(x, y, 0, x, y, r);
    wash.addColorStop(0.00, 'rgba(190,244,255,' + (0.26 * A).toFixed(3) + ')');
    wash.addColorStop(0.62, 'rgba(255,255,255,' + (0.16 * A).toFixed(3) + ')');
    wash.addColorStop(1.00, 'rgba(150,232,255,0)');
    ctx.fillStyle = wash;
    ring(x, y, r, 1);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,' + (0.46 * A).toFixed(3) + ')';
    ring(x, y, r * 0.96, 1.2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,' + (0.62 * A).toFixed(3) + ')';
    ring(x, y, r * 0.66, 1.5);
    ctx.stroke();

    var sx = x - r * 0.28, sy = y - r * 0.32;
    var spec = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 0.24);
    spec.addColorStop(0, 'rgba(255,255,255,' + (0.44 * A).toFixed(3) + ')');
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
        var cr = canvas.getBoundingClientRect();
        p = { x: last.clientX - cr.left, y: last.clientY - cr.top };
      }
    }
    var t = performance.now();
    if (prevT) {
      var dt = Math.max(1, t - prevT);
      var d = Math.hypot(p.x - prevX, p.y - prevY);
      speed = speed * 0.6 + Math.min(3, (d / dt) * 0.9) * 0.4;   // px per ms, eased
    }
    prevX = p.x; prevY = p.y; prevT = t;
    mx = p.x; my = p.y; inside = true;
    if (!coarse) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawDent(mx, my, 1, 1 - 0.45 * Math.min(1, speed / 2));
    }
  });

  host.addEventListener('pointerleave', function () {
    inside = false; leaveAt = performance.now(); speed = 0;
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

    // pointer stopped moving → the ring settles back to full presence
    speed *= 0.94;

    var show = inside || (now - leaveAt < LEAVE_MS);
    if (show && !coarse) {
      var fade = inside ? 1 : Math.max(0, 1 - (now - leaveAt) / LEAVE_MS);
      drawDent(mx, my, fade, 1 - 0.45 * Math.min(1, speed / 2));
    }

    for (var i = ripples.length - 1; i >= 0; i--) {
      var rp = ripples[i];
      var age = (now - rp.t0) / RIPPLE_MS;
      if (age >= 1 || reduceMotion) { ripples.splice(i, 1); continue; }
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - age)).toFixed(3) + ')';
      ring(rp.x, rp.y, RADIUS_PX * (1 + age * 1.15), 1.4);
      ctx.stroke();
    }
  }
  requestAnimationFrame(frame);
})();
