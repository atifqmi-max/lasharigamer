/* =========================================================
   Floating hearts background + heart bursts (canvas)
   exposes: window.LoveFX.burst(x, y, count)
   ========================================================= */
(() => {
  const canvas = document.getElementById('hearts-bg');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const COLORS = [
    [255, 77, 141], [255, 77, 141], [255, 120, 170], [214, 31, 92],
    [255, 255, 255], [140, 255, 61],
  ];

  let W = 0, H = 0;
  const floaters = [];
  const bursts = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function heartPath(x, y, w) {
    const t = w / 2;
    ctx.beginPath();
    ctx.moveTo(x, y + t * 0.35);
    ctx.bezierCurveTo(x, y - t * 0.3, x - t, y - t * 0.3, x - t, y + t * 0.35);
    ctx.bezierCurveTo(x - t, y + t * 0.9, x - t * 0.2, y + t * 1.15, x, y + t * 1.4);
    ctx.bezierCurveTo(x + t * 0.2, y + t * 1.15, x + t, y + t * 0.9, x + t, y + t * 0.35);
    ctx.bezierCurveTo(x + t, y - t * 0.3, x, y - t * 0.3, x, y + t * 0.35);
    ctx.closePath();
  }

  function drawHeart(p, alpha) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = `rgb(${p.c[0]},${p.c[1]},${p.c[2]})`;
    heartPath(0, -p.s * 0.45, p.s);
    ctx.fill();
    ctx.restore();
  }

  function spawnFloater(fromBottom) {
    return {
      x: Math.random() * W,
      y: fromBottom ? H + 30 + Math.random() * 80 : Math.random() * H,
      s: 8 + Math.random() * 22,
      vy: 0.25 + Math.random() * 0.7,
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 0.006 + Math.random() * 0.01,
      swayAmp: 0.2 + Math.random() * 0.5,
      rot: (Math.random() - 0.5) * 0.6,
      c: COLORS[Math.floor(Math.random() * COLORS.length)],
      a: 0.12 + Math.random() * 0.35,
    };
  }

  function init() {
    resize();
    floaters.length = 0;
    const count = Math.min(46, Math.round((W * H) / 30000));
    for (let i = 0; i < count; i++) floaters.push(spawnFloater(false));
  }

  function burst(x, y, count = 50) {
    if (reduce) count = Math.min(count, 12);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 7;
      bursts.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5,
        s: 10 + Math.random() * 20,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 0.2,
        c: COLORS[Math.floor(Math.random() * COLORS.length)],
        life: 1,
        decay: 0.006 + Math.random() * 0.008,
      });
    }
  }

  function frame() {
    ctx.clearRect(0, 0, W, H);

    for (const p of floaters) {
      p.y -= p.vy;
      p.sway += p.swaySpeed;
      p.x += Math.sin(p.sway) * p.swayAmp;
      if (p.y < -40) Object.assign(p, spawnFloater(true));
      drawHeart(p, p.a);
    }

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.x += b.vx; b.y += b.vy;
      b.vy += 0.09;          // gravity
      b.vx *= 0.99;
      b.rot += b.vr;
      b.life -= b.decay;
      if (b.life <= 0) { bursts.splice(i, 1); continue; }
      drawHeart(b, Math.min(1, b.life * 1.4));
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }

  init();
  window.addEventListener('resize', init);
  window.LoveFX = { burst };
  if (reduce) { frame(); } else { requestAnimationFrame(frame); }
})();
