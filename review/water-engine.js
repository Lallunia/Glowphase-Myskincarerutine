/* Glowphase · shared water engine
   ONE copy of the simulation, mounted by review/hero-water-live.html and driven
   by review/ab.html. Adapted verbatim from the inline engine that was duplicated
   in approved-design.html / hero-water-live.html.

   Tokens (the whole tuning surface):
     depth   0-150  how deep the water looks     → canvas opacity + ripple/brightness
     drag    0-200  how much the cursor smears it → wake strength + trailing offset
     follow  0-100  how tightly the wake keeps up on a fast swipe → trailing offset
                    + how densely the path between two stamps is stitched
                    + how often the wake is stamped (70 ms down to 25 ms)
     glow    0-1    specular only
     size    0-3    extra ripple/trail radius in centimetres (default 1)
     paintRate ms   33 = 30fps (original), 16 = 60fps
   Splitting depth from drag is the point: one number used to do both jobs, so
   "more like water" always cost "follows me worse". */
(function () {
  'use strict';

  const SPEEDS = [0.55, 1.0, 1.55];
  const BLOBS = [
    { c:[122,214,242], x:.28, y:.24, r:.60, ax:.20, ay:.16, sx:.07, sy:.05, ph:0.0 },
    { c:[148,236,212], x:.76, y:.36, r:.56, ax:.18, ay:.20, sx:.05, sy:.08, ph:2.1 },
    { c:[170,150,245], x:.52, y:.82, r:.52, ax:.22, ay:.14, sx:.06, sy:.04, ph:4.3 },
    { c:[104,178,208], x:.12, y:.72, r:.48, ax:.16, ay:.18, sx:.04, sy:.07, ph:5.6 },
    { c:[176,232,250], x:.90, y:.84, r:.46, ax:.12, ay:.12, sx:.03, sy:.03, ph:1.4 }
  ];

  function mount(o) {
    const stage = o.stage, cv = o.canvas;
    if (!stage || !cv) throw new Error('GlowWater.mount needs {stage, canvas}');

    let W = 320, H = 180;
    let ctx, img, px, FIELDS = [], DROPS = [];
    /* buffer cells per CSS centimetre, so "size" can be asked for in cm */
    let cellPerCm = 9;

    const tokens = {
      depth: 100, drag: 100, glow: 0.28, follow: 100, size: 1,
      paintRate: 33, water: true, running: true
    };

    /* ── buffers ───────────────────────────────────────────── */
    function makeField(speed) {
      return {
        speed,
        prev: new Float32Array(W*H), cur: new Float32Array(W*H),
        next: new Float32Array(W*H), tmp: new Float32Array(W*H)
      };
    }
    function resizeBuffers() {
      const ratio = Math.min(1.45, Math.max(0.55, window.innerHeight / Math.max(1, window.innerWidth)));
      W = 320;
      H = Math.max(110, Math.min(240, Math.round(W * ratio)));
      cv.width = W; cv.height = H;
      ctx = cv.getContext('2d');
      img = ctx.createImageData(W, H);
      px = new Uint32Array(img.data.buffer);
      FIELDS = SPEEDS.map(makeField);
      DROPS = [];
    }

    /* ── the water layer is clipped to the stage box, by geometry ── */
    function syncClip() {
      const r = stage.getBoundingClientRect();
      const top = Math.max(0, r.top);
      const bottom = Math.min(window.innerHeight, r.bottom);
      cv.style.top = top + 'px';
      cv.style.height = Math.max(1, bottom - top) + 'px';
      cv.style.left = Math.max(0, r.left) + 'px';
      cv.style.width = Math.max(1, Math.min(window.innerWidth, r.right) - Math.max(0, r.left)) + 'px';
      cv.style.borderRadius = stage.classList.contains('is-mobile') ? '26px' : '0';
      const cssW = parseFloat(cv.style.width) || cv.clientWidth || W;
      cellPerCm = (W / Math.max(1, cssW)) * 37.795; /* 1cm @ 96dpi */
    }
    function radiusCells(base){
      const extra = Math.max(0, Math.min(3, tokens.size)) * cellPerCm;
      return Math.max(base, Math.min(44, Math.round(base + extra)));
    }
    let clipQueued = false;
    function queueClip() {
      if (clipQueued) return;
      clipQueued = true;
      requestAnimationFrame(() => { clipQueued = false; syncClip(); });
    }

    /* ── impulses ──────────────────────────────────────────── */
    function addDrop(fx, fy, strength) {
      const cx = Math.round(fx * (W-1)), cy = Math.round(fy * (H-1));
      const rad = radiusCells(3);
      for (const f of FIELDS) {
        const cur = f.cur;
        const amp = strength * (f.speed === 1 ? 1 : 0.85);
        for (let dy=-rad; dy<=rad; dy++) {
          const y = cy + dy; if (y<1 || y>=H-1) continue;
          for (let dx=-rad; dx<=rad; dx++) {
            const x = cx + dx; if (x<1 || x>=W-1) continue;
            const d = Math.hypot(dx,dy); if (d>rad) continue;
            cur[y*W+x] += amp * (1 - d/rad);
          }
        }
      }
      DROPS.push({ x:fx*W, y:fy*H, t:performance.now() });
      if (DROPS.length > 5) DROPS.shift();
    }
    function addPress(fx, fy, strength) {
      const cx = Math.round(fx * (W-1)), cy = Math.round(fy * (H-1));
      const rad = radiusCells(7);
      for (const f of FIELDS) {
        const cur = f.cur;
        const amp = strength * (f.speed === 1 ? 1 : 0.85);
        for (let dy=-rad; dy<=rad; dy++) {
          const y = cy + dy; if (y<1 || y>=H-1) continue;
          for (let dx=-rad; dx<=rad; dx++) {
            const x = cx + dx; if (x<1 || x>=W-1) continue;
            const d = Math.hypot(dx,dy); if (d>rad) continue;
            cur[y*W+x] += amp * (1 - d/rad);
          }
        }
      }
    }
    const ripple = addDrop;

    /* ── propagation: two-pass wave, then high-pass damping ── */
    function stepField() {
      const damp = 0.99985;
      for (const f of FIELDS) {
        const { cur, prev, next } = f;
        for (let y=1; y<H-1; y++) {
          const row = y*W;
          for (let x=1; x<W-1; x++) {
            const i = row+x;
            const lap = cur[i-1] + cur[i+1] + cur[i-W] + cur[i+W] - 4*cur[i];
            let nv = (2*cur[i] - prev[i] + 0.17*f.speed*lap) * damp;
            nv = nv*0.988 + ((cur[i-1]+cur[i+1]+cur[i-W]+cur[i+W])*0.25)*0.012;
            if (nv > 0.4) nv = 0.4; else if (nv < -0.4) nv = -0.4;
            next[i] = nv;
          }
        }
        const t = f.prev; f.prev = f.cur; f.cur = f.next; f.next = t;
        const c = f.cur, tmp = f.tmp;
        for (let y=1; y<H-1; y++) {
          const row = y*W;
          for (let x=1; x<W-1; x++) {
            const i = row+x;
            const avg = (c[i] + c[i-1] + c[i+1] + c[i-W] + c[i+W]) / 5;
            tmp[i] = c[i] - (c[i]-avg) * 0.004;
          }
        }
        for (let y=1; y<H-1; y++) {
          const row = y*W;
          for (let x=1; x<W-1; x++) c[row+x] = tmp[row+x];
        }
      }
    }

    /* ── surface shader ────────────────────────────────────── */
    let glowAmt = 0.28;
    let hoverHX = -1e9, hoverHY = -1e9, hoverTX = -1e9, hoverTY = -1e9, hoverA = 0;
    let hoverDX = 1, hoverDY = 0, hoverSN = 0;
    let perfFrames = 0, perfT0 = performance.now(), perfFps = 0, perfPaint = 0;
    let t0 = performance.now();

    function paint(now) {
      const t = (now - t0) / 1000;
      const bx = [], by = [];
      for (let k=0;k<BLOBS.length;k++) {
        const b = BLOBS[k];
        bx.push((b.x + Math.cos(t*b.sx*5.0 + b.ph)*b.ax) * W);
        by.push((b.y + Math.sin(t*b.sy*5.0 + b.ph)*b.ay) * H);
      }
      const SLOPE = 20, REFR = 9;
      const LX = -0.42, LY = -0.52, LZ = 0.74;

      const nowMs = performance.now();
      for (let k=DROPS.length-1; k>=0; k--) { if (nowMs - DROPS[k].t > 4000) DROPS.splice(k,1); }

      for (let y=0; y<H; y++) {
        const row = y*W;
        const gy = y / H, gx = 1 - gy;
        const baseR = 118*gx + 158*gy;
        const baseG = 192*gx + 221*gy;
        const baseB = 222*gx + 206*gy;

        for (let x=0; x<W; x++) {
          const i = row + x;
          let h = FIELDS[0].cur[i]*0.55 + FIELDS[1].cur[i]*0.80 + FIELDS[2].cur[i]*0.50;

          const cxn = x / W, cyn = y / H;
          h += 0.0030*Math.sin((cxn*0.34 + cyn*0.94)*46.0 + t*1.10*6.283)
             + 0.0026*Math.sin((cxn*0.87 - cyn*0.49)*58.0 - t*1.35*6.283)
             + 0.0021*Math.sin((cxn*-0.62 + cyn*0.78)*71.0 + t*1.80*6.283)
             + 0.0017*Math.sin((cxn*0.98 + cyn*0.20)*89.0 - t*2.20*6.283)
             + 0.0013*Math.sin((cxn*-0.86 - cyn*0.51)*103.0 + t*2.60*6.283)
             + 0.0010*Math.sin((cxn*0.31 - cyn*0.95)*127.0 - t*2.95*6.283)
             + 0.0008*Math.sin((cxn*0.99 + cyn*0.13)*151.0 + t*3.30*6.283);

          let dhx = 0, dhy = 0;
          if (x>0 && x<W-1 && y>0 && y<H-1) {
            dhx = (FIELDS[1].cur[i+1] - FIELDS[1].cur[i-1]) * 0.5;
            dhy = (FIELDS[1].cur[i+W] - FIELDS[1].cur[i-W]) * 0.5;
          }

          let radial = 1;
          if (DROPS.length) {
            let best = 1e9;
            for (let k=0;k<DROPS.length;k++) {
              const ddx = x - DROPS[k].x, ddy = y - DROPS[k].y;
              const q = ddx*ddx + ddy*ddy;
              if (q < best) best = q;
            }
            radial = Math.max(0.45, 1 / Math.sqrt(1 + Math.sqrt(best) / (W*0.16)));
          }

          let nx = -dhx * SLOPE, ny = -dhy * SLOPE, nz = 1;
          const inv = 1 / Math.sqrt(nx*nx + ny*ny + 1);
          nx *= inv; ny *= inv; nz *= inv;

          const sx = x + nx * REFR, sy = y + ny * REFR;
          let R = 0, G = 0, B = 0, acc = 0;
          for (let k=0;k<BLOBS.length;k++) {
            const ddx = sx - bx[k], ddy = sy - by[k];
            const d = Math.sqrt(ddx*ddx + ddy*ddy) / (BLOBS[k].r * W);
            if (d >= 1) continue;
            let w = 1 - d; w *= w;
            R += BLOBS[k].c[0]*w; G += BLOBS[k].c[1]*w; B += BLOBS[k].c[2]*w; acc += w;
          }
          if (acc > 0.0001) {
            const cov = Math.min(.92, acc * 1.15);
            R = baseR*(1-cov) + (R/acc)*cov;
            G = baseG*(1-cov) + (G/acc)*cov;
            B = baseB*(1-cov) + (B/acc)*cov;
          } else { R = baseR; G = baseG; B = baseB; }

          const dif = 1 + Math.tanh(h*4.0) * 0.30 * radial;
          R *= dif; G *= dif; B *= dif;

          const bend = Math.abs(dhx) + Math.abs(dhy);
          if (bend > 0.012) {
            const caust = Math.min(1, (bend - 0.012) * 11.0) * radial;
            R += caust * 20; G += caust * 27; B += caust * 34;
          }

          let s = nx*LX + ny*LY + nz*LZ;
          if (s > 0) {
            const s2 = s*s, s4 = s2*s2;
            const sp = s4 * s * glowAmt * 140;
            R += sp; G += sp; B += sp * 1.04;
          }

          if (hoverA > 0.01) {
            const hdx = x - hoverHX, hdy = y - hoverHY;
            const adx = hdx < 0 ? -hdx : hdx, ady = hdy < 0 ? -hdy : hdy;
            if (adx < 140 && ady < 140) {
              const along = hdx * hoverDX + hdy * hoverDY;
              const across = -hdx * hoverDY + hdy * hoverDX;
              const L = 1 + 1.5 * hoverSN, Wn = 1 + 0.5 * hoverSN;
              const ed2 = (along / L) * (along / L) + (across * Wn) * (across * Wn);
              if (ed2 < 2800) {
                const hg = hoverA * (0.6 + 0.4 * hoverSN) / (1 + ed2 * 0.0032);
                R += hg * 9; G += hg * 12; B += hg * 14;
              }
            }
          }

          const fr = (1 - nz) * (1 - nz) * 0.30;
          R += (246 - R) * fr; G += (252 - G) * fr; B += (255 - B) * fr;

          if (R>255) R=255; if (G>255) G=255; if (B>255) B=255;
          if (R<0) R=0; if (G<0) G=0; if (B<0) B=0;
          px[i] = (255 << 24) | ((B|0) << 16) | ((G|0) << 8) | (R|0);
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    /* ── pointer state ─────────────────────────────────────── */
    let pointer = null;
    let lastPaint = 0, lastFrame = 0, lastDropAt = 0;
    let lastAmbient = 0, ambientGap = 320;
    let lastPressX = 0, lastPressY = 0, lagPx = 0, hasPress = false;
    /* client px of the last stamp, so the next one can be stitched from there */
    let stampCx = null, stampCy = null;
    let presses = 0, lastSS = 0, lastGate = '', wakePx = 0;

    function move(fx, fy) {
      const r = stage.getBoundingClientRect();
      const cx = r.left + fx * r.width;
      const cy = r.top + fy * r.height;
      const nowT = performance.now();
      if (!pointer) pointer = { x:fx, y:fy, dx:1, dy:0, ss:0, cx, cy, ct:nowT, active:true, moved:true };
      else {
        const dt = Math.max(1, nowT - pointer.ct) / 1000;
        const dcx = cx - pointer.cx, dcy = cy - pointer.cy;
        pointer.ss = Math.hypot(dcx, dcy) / dt;
        const dsp = Math.hypot(dcx, dcy);
        if (dsp > 0.5) { pointer.dx = dcx/dsp; pointer.dy = dcy/dsp; }
        pointer.x = fx; pointer.y = fy; pointer.cx = cx; pointer.cy = cy; pointer.ct = nowT;
        pointer.active = true; pointer.moved = true;
      }
      hoverTX = fx * W; hoverTY = fy * H;
      stage.style.setProperty('--mx', (fx*100) + '%');
      stage.style.setProperty('--my', (fy*100) + '%');
      const pl = document.getElementById('plight');
      if (pl) {
        pl.style.setProperty('--mx', (fx * r.width) + 'px');
        pl.style.setProperty('--my', (fy * r.height) + 'px');
      }
      /* live distance between the pointer and where it last pushed the water */
      if (hasPress) lagPx = Math.hypot(pointer.x - lastPressX, pointer.y - lastPressY) * r.width;
    }
    function leave() {
      hoverTX = -1e9; hoverTY = -1e9;
      pointer = null;
      stampCx = null; stampCy = null;
    }
    function click(fx, fy) { ripple(fx, fy, 0.32); }

    /* ── loop ──────────────────────────────────────────────── */
    let raf = 0;
    function loop(now) {
      if (!tokens.running) return;
      raf = requestAnimationFrame(loop);
      if (document.hidden) { lastFrame = now; return; }
      if (now - lastFrame < 16) return;
      lastFrame = now;

      const amp  = tokens.depth / 100;
      const drag = tokens.drag / 100;
      glowAmt = tokens.glow;
      hoverHX += (hoverTX - hoverHX) * 0.18;
      hoverHY += (hoverTY - hoverHY) * 0.18;
      hoverA += (((pointer && pointer.active) ? 1 : 0) - hoverA) * 0.12;
      const wantSN = (pointer && pointer.active && pointer.moved) ? Math.min(1, (pointer.ss || 0) / 3000) : 0;
      hoverSN += (wantSN - hoverSN) * 0.2;
      if (pointer && pointer.active && pointer.moved && (pointer.ss || 0) > 50) {
        hoverDX += (pointer.dx - hoverDX) * 0.2;
        hoverDY += (pointer.dy - hoverDY) * 0.2;
      }

      if (now - lastAmbient > ambientGap) {
        lastAmbient = now;
        ambientGap = 1200 + Math.random() * 1600;
        ripple(0.08 + Math.random()*0.84, 0.08 + Math.random()*0.84, (0.04 + Math.random()*0.04) * amp);
      }

      if (pointer && pointer.active) {
        /* A fast swipe used to be scrapped outright (above 900 px/s the wake was
           "light only") and the 70 ms stamp gate left a dotted line of isolated
           pushes. Now the stretch travelled since the previous stamp is stitched
           with smaller pushes, so speed no longer eats the wake. */
        const ss = pointer.ss || 0;
        const spdN = Math.min(1, ss / 900);
        /* follow: 0 = the old trailing push, 100 = the wake rides the pointer */
        const follow = tokens.follow / 100;
        /* a higher follow also stamps more often, so the leading tip of the wake
           cannot sit a whole 70 ms of travel behind a fast pointer */
        const gateMs = 70 - 45 * follow * spdN;
        if (pointer.moved && now - lastDropAt > gateMs) {
          lastSS = Math.round(ss);
          pointer.moved = false;
          lastDropAt = now;
          if (ss > 40) {
            /* smaller pushes when the wake is stamped more often, so the energy
               laid down per pixel travelled stays the same */
            const total = (0.015 + 0.075 * spdN) * amp * drag * (gateMs / 70);
            const back = 1 - 0.8 * follow;
            const near = (5 + 4 * spdN) * drag * back;
            const far  = (11 + 6 * spdN) * drag * back;
            const r = stage.getBoundingClientRect();
            const fromX = (stampCx == null) ? pointer.cx : stampCx;
            const fromY = (stampCy == null) ? pointer.cy : stampCy;
            let dx = pointer.cx - fromX, dy = pointer.cy - fromY;
            const len = Math.hypot(dx, dy);
            if (len > 0.5) { dx /= len; dy /= len; }
            else { dx = pointer.dx; dy = pointer.dy; }
            const steps = Math.max(1, Math.min(12, 1 + Math.round(follow * len / 22)));
            const each = total / steps;
            for (let s = 1; s <= steps; s++) {
              const f = s / steps;
              const fx = (fromX + (pointer.cx - fromX) * f - r.left) / r.width;
              const fy = (fromY + (pointer.cy - fromY) * f - r.top) / r.height;
              const pnx = fx - dx * near / W, pny = fy - dy * near / H;
              addPress(pnx, pny, each * 0.65);
              addPress(fx - dx * far / W, fy - dy * far / H, each * 0.35);
              if (s === steps) { lastPressX = pnx; lastPressY = pny; }
            }
            /* record where the water was actually pushed, not where the cursor
               was — otherwise this measures sampling delay, not wake lag */
            hasPress = true; presses += steps; lastGate = 'press';
            /* how far behind the cursor the push was placed, in CSS px */
            wakePx = Math.hypot(lastPressX - pointer.x, lastPressY - pointer.y) * r.width;
            stampCx = pointer.cx; stampCy = pointer.cy;
          }
        }
        /* no ring bloom at a resting pointer: the water only answers to motion,
           so nothing is drawn stacked under the cursor itself */
      }

      stepField();
      if (now - lastPaint > tokens.paintRate) {
        const p0 = performance.now();
        paint(now);
        perfPaint += ((performance.now() - p0) - perfPaint) * 0.1;
        lastPaint = now;
      }
      perfFrames++;
      if (now - perfT0 > 500) {
        perfFps = Math.round(perfFrames * 1000 / (now - perfT0));
        perfFrames = 0; perfT0 = now;
      }
    }

    /* ── api ───────────────────────────────────────────────── */
    function applyTokens(partial) {
      if (partial) {
        if (partial.depth != null) tokens.depth = Math.max(0, Math.min(200, +partial.depth));
        if (partial.drag != null) tokens.drag = Math.max(0, Math.min(250, +partial.drag));
        if (partial.glow != null) tokens.glow = Math.max(0, Math.min(1, +partial.glow));
        if (partial.follow != null) tokens.follow = Math.max(0, Math.min(100, +partial.follow));
        if (partial.size != null) tokens.size = Math.max(0, Math.min(3, +partial.size));
        if (partial.paintRate != null) tokens.paintRate = +partial.paintRate >= 60 ? 16 : 33;
        if (partial.water != null) tokens.water = !!partial.water;
        if (partial.running != null) tokens.running = !!partial.running;
      }
      cv.style.display = tokens.water ? '' : 'none';
      stage.classList.toggle('water-off', !tokens.water);
      stage.style.setProperty('--water-op', tokens.water ? (tokens.depth/100)*0.86 : 0);
      stage.style.setProperty('--motion', tokens.running ? tokens.depth/100 : 0);
      return tokens;
    }

    function start() {
      cancelAnimationFrame(raf);
      lastFrame = 0; lastPaint = 0;
      if (tokens.running) raf = requestAnimationFrame(loop);
    }
    function stop() { tokens.running = false; cancelAnimationFrame(raf); }

    resizeBuffers();
    syncClip();
    applyTokens();

    window.addEventListener('scroll', queueClip, { passive: true });
    window.addEventListener('resize', () => { resizeBuffers(); queueClip(); });
    if (tokens.running) raf = requestAnimationFrame(loop);

    return {
      tokens,
      setTokens: applyTokens,
      move, leave, click,
      start, stop, resize: resizeBuffers, syncClip,
      stats: () => ({
        fps: perfFps,
        paintMs: +perfPaint.toFixed(2),
        lagPx: Math.round(lagPx),
        presses, ss: lastSS, gate: lastGate, wakePx: Math.round(wakePx),
        depth: tokens.depth,
        drag: tokens.drag,
        follow: tokens.follow,
        paintRate: tokens.paintRate
      }),
      debug: () => ({ fields: FIELDS, drops: DROPS, size: [W, H] })
    };
  }

  window.GlowWater = { mount };
})();
