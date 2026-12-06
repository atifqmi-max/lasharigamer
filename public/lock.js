/* =========================================================
   "My Love" password popup — talks to /api/unlock
   ========================================================= */
(() => {
  const modal   = document.getElementById('love-modal');
  const card    = document.getElementById('lock-card');
  const openBtn = document.getElementById('love-open');
  const input   = document.getElementById('love-pass');
  const toggle  = document.getElementById('pass-toggle');
  const msg     = document.getElementById('pass-msg');
  const submit  = document.getElementById('pass-submit');
  const heart   = document.getElementById('lock-heart');
  if (!modal || !openBtn) return;

  let busy = false;

  const setMsg = (text, type) => {
    msg.textContent = text || '';
    msg.className = 'pass-msg' + (type ? ' ' + type : '');
  };

  const open = () => {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    card.classList.remove('success');
    setMsg('');
    input.value = '';
    setTimeout(() => input.focus(), 250);
  };

  const close = () => {
    if (busy) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    if (location.hash === '#love') history.replaceState(null, '', location.pathname);
    openBtn.focus();
  };

  const shake = () => {
    card.classList.remove('shake');
    void card.offsetWidth; // restart the animation
    card.classList.add('shake');
  };

  const burstHearts = () => {
    for (let i = 0; i < 16; i++) {
      const s = document.createElement('i');
      s.className = 'spark';
      const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.4;
      const dist = 90 + Math.random() * 90;
      s.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
      s.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
      s.style.setProperty('--rot', (Math.random() * 120 - 60) + 'deg');
      heart.appendChild(s);
      setTimeout(() => s.remove(), 1000);
    }
  };

  const unlock = async () => {
    if (busy) return;
    const password = input.value.trim();
    if (!password) { setMsg('Please enter the password.', 'error'); shake(); input.focus(); return; }

    busy = true;
    submit.disabled = true;
    setMsg('Checking…');

    try {
      const res = await fetch('/api/unlock', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.ok) {
        card.classList.add('success');
        setMsg('Access granted. Opening…', 'ok');
        burstHearts();
        setTimeout(() => { window.location.href = data.redirect || '/love'; }, 1100);
        return; // stay "busy" while redirecting
      }

      if (res.status === 429) {
        const mins = Math.max(1, Math.ceil((data.retryAfter || 60) / 60));
        setMsg(`Too many wrong attempts. Try again in ${mins} min.`, 'error');
      } else if (res.status === 401 && data.error === 'wrong_password') {
        const left = typeof data.attemptsLeft === 'number' ? ` ${data.attemptsLeft} attempt${data.attemptsLeft === 1 ? '' : 's'} left.` : '';
        setMsg('Wrong password.' + left, 'error');
      } else {
        setMsg(`Server error (${res.status}). The password service is not running.`, 'error');
      }
      shake();
      input.select();
    } catch (_) {
      setMsg('Could not reach the server. Check your connection and try again.', 'error');
      shake();
    }

    busy = false;
    submit.disabled = false;
  };

  openBtn.addEventListener('click', open);
  modal.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', close));
  submit.addEventListener('click', unlock);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') unlock(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('open')) close(); });

  toggle.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    input.focus();
  });

  // /love redirects visitors without a session to /#love -> open the popup automatically
  if (location.hash === '#love') open();
})();
