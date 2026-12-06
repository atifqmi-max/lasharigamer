/* =========================================================
   LASHARI GAMER — site interactions
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {

  /* ---------- footer year ---------- */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- nav scroll state ---------- */
  const nav = document.getElementById('nav');
  const onScroll = () => {
    if (window.scrollY > 20) nav.classList.add('scrolled');
    else nav.classList.remove('scrolled');
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- mobile burger menu ---------- */
  const burger = document.getElementById('burger');
  const navLinks = document.getElementById('nav-links');
  burger.addEventListener('click', () => {
    navLinks.classList.toggle('open');
  });
  navLinks.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => navLinks.classList.remove('open'));
  });

  /* ---------- reveal on scroll ---------- */
  const revealTargets = document.querySelectorAll(
    '.section-head, .about-text, .stat-row, .service-card, .server-row, .cta-box'
  );
  revealTargets.forEach(el => el.classList.add('reveal'));

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        setTimeout(() => entry.target.classList.add('in'), i % 6 * 60);
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  revealTargets.forEach(el => io.observe(el));

  /* ---------- animated stat counters ---------- */
  const statNums = document.querySelectorAll('.stat-num');
  const countUp = (el) => {
    const target = parseInt(el.dataset.count, 10);
    const duration = 900;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(eased * target);
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const statIO = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        countUp(entry.target);
        statIO.unobserve(entry.target);
      }
    });
  }, { threshold: 0.4 });
  statNums.forEach(el => statIO.observe(el));

  /* ---------- terminal boot sequence ---------- */
  const termBody = document.getElementById('terminal-body');
  const bootLines = [
    { text: '&gt; initializing lasharigamer.host', cls: 'muted' },
    { text: '&gt; loading services: minecraft-hosting, vps-hosting, web-dev', cls: 'muted' },
    { text: '&gt; region: Pakistan', cls: 'muted' },
    { text: '&gt; status: <span class="ok">ONLINE</span>', cls: '' },
    { text: '&gt; uptime: 99% target &nbsp;|&nbsp; monitoring: 24/7', cls: 'ok' },
    { text: '&gt; ready for connections_', cls: 'ok' },
  ];

  const typeBoot = () => {
    termBody.innerHTML = '';
    let delay = 150;
    bootLines.forEach((line, i) => {
      const span = document.createElement('span');
      span.className = 'ln ' + line.cls;
      span.style.animationDelay = delay + 'ms';
      span.innerHTML = line.text + (i === bootLines.length - 1 ? ' <span class="cursor"></span>' : '');
      termBody.appendChild(span);
      delay += 420;
    });
  };

  const termIO = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        typeBoot();
        termIO.unobserve(entry.target);
      }
    });
  }, { threshold: 0.4 });
  if (termBody) termIO.observe(termBody);

  /* ---------- ambient pixel field (canvas) ---------- */
  const canvas = document.getElementById('pixel-field');
  const ctx = canvas.getContext('2d');
  let particles = [];
  let w, h;

  const resize = () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = Math.max(window.innerHeight, document.body.scrollHeight);
  };

  const initParticles = () => {
    const count = Math.min(70, Math.floor((w * h) / 26000));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      size: Math.random() * 3 + 1,
      speed: Math.random() * 0.3 + 0.05,
      drift: (Math.random() - 0.5) * 0.15,
      alpha: Math.random() * 0.5 + 0.15,
      hue: Math.random() > 0.85 ? 'cyan' : 'lime',
    }));
  };

  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    particles.forEach(p => {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.hue === 'cyan' ? '#4de8ff' : '#8CFF3D';
      ctx.fillRect(p.x, p.y, p.size, p.size);
      p.y -= p.speed;
      p.x += p.drift;
      if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
      if (p.x < -10) p.x = w + 10;
      if (p.x > w + 10) p.x = -10;
    });
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  resize();
  initParticles();
  if (!reduceMotion) requestAnimationFrame(draw);
  else draw();

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { resize(); initParticles(); }, 200);
  });

});
