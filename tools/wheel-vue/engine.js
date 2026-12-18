/* 画布引擎:球的物理、绘制、抽取动画。与 Vue 解耦,仅通过回调通信。
   用法:const eng = WheelEngine.create(canvas, movies, { onShakeEnd, onPicked })
   eng.start() 开始摇晃;eng.resize() 尺寸变化时调用;eng.redrawPoster(m) 图片加载后重绘 */
(function () {
  const { imgReady } = window.WheelData;
  const COLORS = [['#ff5cd6', '#f2f2ff'], ['#38b6ff', '#ff4fd0'], ['#b6d12a', '#2b7a3a'], ['#ff4fa8', '#f4d6ff'], ['#8a3cff', '#f0f0ff'], ['#2cc7c0', '#2c5aa0'], ['#ff8a3c', '#fff0d8']];
  const BALL_COUNT = 12, TAU = Math.PI * 2, GLOW_PAD = 1.3, SHAKE_MS = 2200;
  const SHOW_BALL_POSTER = false; // 球上是否显示迷你海报
  const GLOW_STYLES = {
    classic: { inner: .85, outer: 1.3, stops: [[0, '88'], [1, '00']] },
    soft: { inner: .7, outer: 1.3, stops: [[0, '55'], [.35, '33'], [.7, '14'], [1, '00']] }
  };
  const GLOW_STYLE = 'soft';
  const rand = Math.random;

  function create(cv, movies, cb) {
    cb = cb || {};
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, R = 0, FLOOR = 0, K = 1, balls = [], mode = 'idle', shakeT = 0, picked = null;
    let sleeping = true, dirty = true, calm = 0, lastIdx = -1, rafId = 0, alive = true, acc = 0, lastT = 0;
    let lightCache = {}, glowCache = {}, posterCache = new Map(), shadowCv = null;
    const DT = 1000 / 60;

    /* ---------- 适配 ---------- */
    // scale:舞台缩放系数,用于决定画布分辨率
    function fit(scale) {
      W = cv.clientWidth; H = cv.clientHeight;
      K = Math.max(.5, Math.min(2, scale * (window.devicePixelRatio || 1)));
      cv.width = Math.round(W * K); cv.height = Math.round(H * K);
      R = W * 0.105; FLOOR = H * 0.97;
      lightCache = {}; glowCache = {}; posterCache = new Map(); dirty = true;
    }

    /* ---------- 精灵缓存 ---------- */
    function makeCanvas(w, h) {
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * K)); c.height = Math.max(1, Math.round((h || w) * K));
      const g = c.getContext('2d'); g.scale(K, K); return c;
    }
    function paintLight(c, r) {
      const g = c.getContext('2d'); g.translate(r * 1.3, r * 1.3);
      g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip();
      let gr = g.createRadialGradient(-.3 * r, -.35 * r, 0, 0, 0, r);
      gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(.35, 'rgba(255,255,255,0)'); gr.addColorStop(.75, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,.65)');
      g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r);
      gr = g.createRadialGradient(.2 * r, 1.05 * r, 0, .2 * r, 1.05 * r, r * .9);
      gr.addColorStop(0, 'rgba(190,140,255,.45)'); gr.addColorStop(1, 'rgba(190,140,255,0)');
      g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r);
      gr = g.createRadialGradient(0, 0, .82 * r, 0, 0, r);
      gr.addColorStop(0, 'rgba(200,220,255,0)'); gr.addColorStop(1, 'rgba(200,220,255,.28)');
      g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r);
      g.restore();
      g.save(); g.translate(-.38 * r, -.45 * r); g.rotate(-.7); g.scale(1, .55);
      gr = g.createRadialGradient(0, 0, 0, 0, 0, .3 * r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, .3 * r, 0, TAU); g.fill(); g.restore();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(.45 * r, .5 * r, .08 * r, .05 * r, .7, 0, TAU); g.fill();
    }
    function paintGlow(c, r, color) {
      const st = GLOW_STYLES[GLOW_STYLE] || GLOW_STYLES.classic;
      const g = c.getContext('2d'); g.translate(r * GLOW_PAD, r * GLOW_PAD);
      const gr = g.createRadialGradient(0, 0, st.inner * r, 0, 0, st.outer * r);
      st.stops.forEach(s => gr.addColorStop(s[0], color + s[1]));
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, st.outer * r, 0, TAU); g.fill();
    }
    function lightSprite(r) { const k = Math.round(r); if (!lightCache[k]) { const c = makeCanvas(k * 2.6); paintLight(c, k); lightCache[k] = c; } return lightCache[k]; }
    function glowSprite(r, color) { const k = Math.round(r) + color; if (!glowCache[k]) { const c = makeCanvas(Math.round(r) * GLOW_PAD * 2); paintGlow(c, Math.round(r), color); glowCache[k] = c; } return glowCache[k]; }
    function posterSprite(m) {
      let c = posterCache.get(m); if (c) return c;
      const w = 240, h = 176; c = makeCanvas(w, h); const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, m.colors[0]); gr.addColorStop(1, m.colors[1]);
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      if (imgReady(m)) {
        const iw = m.img.naturalWidth, ih = m.img.naturalHeight, sh = Math.min(ih, iw * h / w), sy = Math.max(0, (ih - sh) * .3);
        g.drawImage(m.img, 0, sy, iw, sh, 0, 0, w, h);
      } else {
        g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, h - 34, w, 34);
        g.font = '80px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(m.emoji, w / 2, h / 2 - 14);
      }
      posterCache.set(m, c); return c;
    }
    function shadowSprite() {
      if (shadowCv) return shadowCv;
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return shadowCv = c;
    }

    /* ---------- 球 ---------- */
    function randAxis() {
      const z = (rand() * 2 - 1) * .8, t = rand() * TAU, s = Math.sqrt(1 - z * z);
      return [Math.cos(t) * s, Math.sin(t) * s, z];
    }
    function setTarget(b) { b.tx = R + rand() * (W - 2 * R); b.ty = R + rand() * (FLOOR - 2 * R); b.tt = 20 + Math.floor(rand() * 50); }
    function initBalls() {
      balls = [];
      for (let i = 0; i < BALL_COUNT; i++) {
        const a = randAxis();
        const b = {
          x: R + rand() * (W - 2 * R), y: H * .4 + rand() * H * .4, vx: 0, vy: 0, r: R, c1: COLORS[i % 7][0], c2: COLORS[i % 7][1], ax: a[0], ay: a[1], az: a[2], vr: 0,
          pic: SHOW_BALL_POSTER && movies.length > 0 && i % 3 === 0, movie: movies.length ? movies[i % movies.length] : null, showMovie: null, tx: 0, ty: 0, tt: 0
        };
        setTarget(b); balls.push(b);
      }
      mode = 'idle'; picked = null;
      for (let i = 0; i < 800; i++) step();
      balls.forEach(b => { b.vx = b.vy = b.vr = 0; });
      sleeping = true; dirty = true;
    }
    function roll(b, ry, rx, rz) {
      let x = b.ax, y = b.ay, z = b.az, c, s, t;
      c = Math.cos(ry); s = Math.sin(ry); t = x * c + z * s; z = -x * s + z * c; x = t;
      c = Math.cos(rx); s = Math.sin(rx); t = y * c - z * s; z = y * s + z * c; y = t;
      c = Math.cos(rz); s = Math.sin(rz); t = x * c - y * s; y = x * s + y * c; x = t;
      const l = Math.hypot(x, y, z) || 1; b.ax = x / l; b.ay = y / l; b.az = z / l;
    }
    function step() {
      const g = .5, sub = 2, sc = W / 600; let maxMove = 0;
      for (let s = 0; s < sub; s++) {
        for (const b of balls) {
          if (b === picked) continue;
          if (mode === 'shake') {
            b.vy += g * .12 * sc;
            const dx = b.tx - b.x, dy = b.ty - b.y;
            b.vx += .0025 * dx; b.vy += .0025 * dy;
            b.vx += (rand() - .5) * 1.2 * sc; b.vy += (rand() - .5) * 1.2 * sc;
            const sp = Math.hypot(b.vx, b.vy), mx = 9 * sc; if (sp > mx) { b.vx *= mx / sp; b.vy *= mx / sp; }
            b.vr += (rand() - .5) * .04;
            if (--b.tt <= 0 || Math.hypot(dx, dy) < R * .5) setTarget(b);
          } else {
            b.vy += g * .5 * sc; b.vx *= .9; b.vr *= .8;
            if (Math.abs(b.vr) < .005) b.vr = 0;
            if (Math.abs(b.vx) < .05) b.vx = 0;
          }
          const ox = b.x, oy = b.y;
          b.x += b.vx * .5; b.y += b.vy * .5;
          if (mode === 'shake') roll(b, b.vx * .5 / b.r, -b.vy * .5 / b.r, b.vr);
          b.vr *= .98; b.vx *= .995; b.vy *= .995;
          if (b.y > FLOOR - b.r) { b.y = FLOOR - b.r; b.vy *= -.35; b.vx *= .9; }
          if (b.y < b.r) { b.y = b.r; b.vy *= -.5; }
          if (b.x < b.r) { b.x = b.r; b.vx *= -.5; }
          if (b.x > W - b.r) { b.x = W - b.r; b.vx *= -.5; }
          const mv = Math.abs(b.x - ox) + Math.abs(b.y - oy); if (mv > maxMove) maxMove = mv;
        }
        for (let i = 0; i < balls.length; i++) {
          const a = balls[i]; if (a === picked) continue;
          for (let j = i + 1; j < balls.length; j++) {
            const b = balls[j]; if (b === picked) continue;
            const rr = a.r + b.r, dx = b.x - a.x, dy = b.y - a.y;
            if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
            const d = Math.hypot(dx, dy); if (d >= rr || d === 0) continue;
            const nx = dx / d, ny = dy / d, ov = (rr - d) / 2;
            a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
            const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
            if (rv < 0) { const imp = -rv * .7; a.vx -= nx * imp; a.vy -= ny * imp; b.vx += nx * imp; b.vy += ny * imp; a.vr -= ny * .02; b.vr += ny * .02; }
          }
        }
      }
      return maxMove;
    }

    /* ---------- 绘制 ---------- */
    function drawShadow(b) {
      const h = FLOOR - (b.y + b.r), k = Math.max(0, 1 - h / (H * .5)); if (k <= 0) return;
      const w = 2.2 * b.r, hh = .22 * w;
      ctx.globalAlpha = .55 * k; ctx.drawImage(shadowSprite(), b.x - w / 2, FLOOR - hh / 2, w, hh); ctx.globalAlpha = 1;
    }
    const spriteRadius = b => b === picked ? Math.round(Math.min(W, H) * .35) : Math.round(b.r);
    function hemiPath(r, rx, az) {
      ctx.beginPath();
      ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
      if (az >= 0) ctx.ellipse(0, 0, rx, r, 0, Math.PI / 2, Math.PI * 1.5, false);
      else ctx.ellipse(0, 0, rx, r, 0, Math.PI / 2, -Math.PI / 2, true);
      ctx.closePath();
    }
    function drawBall(b) {
      const r = b.r, m = b.showMovie || b.movie, sr = spriteRadius(b), s = r * 2.6, gs = r * GLOW_PAD * 2;
      ctx.drawImage(glowSprite(sr, b.c1), b.x - gs / 2, b.y - gs / 2, gs, gs);
      ctx.save(); ctx.translate(b.x, b.y);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.clip();
      ctx.rotate(Math.atan2(b.ay, b.ax));
      ctx.fillStyle = b.c2; ctx.fillRect(-r, -r, 2 * r, 2 * r);
      const rx = Math.max(r * Math.abs(b.az), .5);
      hemiPath(r, rx, b.az);
      if (b.pic && m) {
        ctx.save(); ctx.clip(); ctx.fillStyle = '#1a1030'; ctx.fillRect(-r, -r, 2 * r, 2 * r);
        const pw = .95 * r, ph = .7 * r; ctx.drawImage(posterSprite(m), .02 * r, -ph / 2, pw, ph);
        ctx.globalAlpha = .38; ctx.fillStyle = b.c1; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.globalAlpha = 1; ctx.restore();
      } else { ctx.fillStyle = b.c1; ctx.fill(); }
      ctx.beginPath();
      if (b.az >= 0) ctx.ellipse(0, 0, rx, r, 0, -Math.PI / 2, Math.PI / 2, false);
      else ctx.ellipse(0, 0, rx, r, 0, Math.PI / 2, Math.PI * 1.5, false);
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = .06 * r; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = .02 * r; ctx.stroke();
      ctx.restore();
      ctx.drawImage(lightSprite(sr), b.x - s / 2, b.y - s / 2, s, s);
    }
    const order = [];
    const byY = (a, b) => a.y - b.y;
    function render() {
      ctx.setTransform(K, 0, 0, K, 0, 0); ctx.clearRect(0, 0, W, H);
      order.length = 0;
      for (let i = 0; i < balls.length; i++) if (balls[i] !== picked) order.push(balls[i]);
      for (let i = 0; i < order.length; i++) drawShadow(order[i]);
      order.sort(byY);
      for (let i = 0; i < order.length; i++) drawBall(order[i]);
      if (picked) drawBall(picked);
    }

    /* ---------- 主循环 ---------- */
    function loop(now) {
      if (!alive) return;
      const dt = lastT ? now - lastT : DT; lastT = now; acc += Math.min(dt, 100);
      if (mode === 'shake' && now > shakeT) finishShake();
      const active = mode === 'shake' || !!picked;
      if (active || !sleeping) {
        let moved = 0;
        while (acc >= DT) { acc -= DT; moved = Math.max(moved, step()); }
        if (active) { calm = 0; sleeping = false; }
        else { if (moved < .05) { if (++calm > 40) sleeping = true; } else calm = 0; }
        render();
      } else { acc = 0; if (dirty) render(); }
      dirty = false;
      rafId = requestAnimationFrame(loop);
    }

    /* ---------- 抽取流程 ---------- */
    function start() {
      const sc = W / 600;
      balls.forEach(b => { setTarget(b); const a = rand() * TAU, v = (3 + rand() * 5) * sc; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; });
      mode = 'shake'; shakeT = performance.now() + SHAKE_MS; sleeping = false;
    }
    function finishShake() {
      mode = 'idle';
      cb.onShakeEnd && cb.onShakeEnd();
      let i; do { i = Math.floor(rand() * movies.length); } while (movies.length > 1 && i === lastIdx); lastIdx = i;
      const b = balls[Math.floor(rand() * balls.length)]; picked = b;
      const sx = b.x, sy = b.y, sr = b.r, sp = b.pic, sa = [b.ax, b.ay, b.az];
      b.pic = SHOW_BALL_POSTER; b.showMovie = movies[i]; b.vx = b.vy = b.vr = 0;
      const tr = Math.min(W, H) * .35, ta = [.55, -.15, .82], t0 = performance.now(), D = 800;
      (function anim(now) {
        if (!alive) return;
        const t = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - t, 3);
        b.x = sx + (W / 2 - sx) * e; b.y = sy + (H / 2 - sy) * e; b.r = sr + (tr - sr) * e;
        const x = sa[0] + (ta[0] - sa[0]) * e, y = sa[1] + (ta[1] - sa[1]) * e, z = sa[2] + (ta[2] - sa[2]) * e, l = Math.hypot(x, y, z) || 1;
        b.ax = x / l; b.ay = y / l; b.az = z / l;
        if (t < 1) { requestAnimationFrame(anim); return; }
        cb.onPicked && cb.onPicked(movies[i]);
        setTimeout(() => {
          b.r = sr; b.pic = sp; b.showMovie = null; b.x = R + rand() * (W - 2 * R); b.y = b.r; b.vx = b.vy = 0;
          picked = null; sleeping = false;
        }, 300);
      })(t0);
    }

    /* ---------- 对外接口 ---------- */
    function resize(scale) {
      const ow = W, oh = H; fit(scale);
      if (W !== ow || H !== oh) initBalls();
    }
    function redrawPoster(m) { posterCache.delete(m); dirty = true; }
    function destroy() { alive = false; cancelAnimationFrame(rafId); }

    fit(1);
    initBalls();
    rafId = requestAnimationFrame(loop);
    return { start, resize, redrawPoster, destroy, fit };
  }

  window.WheelEngine = { create };
})();
