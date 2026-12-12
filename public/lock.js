/* =========================================================
   "My Love" password popup — runs fully in the browser.
   The details sit encrypted inside index.html (#love-vault).
   The right password decrypts them; a wrong one cannot.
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
  const vaultEl = document.getElementById('love-vault');
  if (!modal || !openBtn) return;

  const MAX_TRIES = 5;
  const COOLDOWN = 30 * 1000;
  let busy = false;
  let tries = 0;
  let lockedUntil = 0;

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

  /* ---------- decrypt the vault with the typed password ---------- */
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  async function openVault(password) {
    const vault = JSON.parse(vaultEl.textContent);
    if (!vault || !vault.ct) throw new Error('empty-vault');
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: fromB64(vault.salt), iterations: vault.iter, hash: 'SHA-256' },
      baseKey, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(vault.iv) }, key, fromB64(vault.ct));
    return JSON.parse(new TextDecoder().decode(plain));
  }

  const unlock = async () => {
    if (busy) return;

    const wait = lockedUntil - Date.now();
    if (wait > 0) {
      setMsg(`Too many wrong attempts. Wait ${Math.ceil(wait / 1000)}s.`, 'error');
      shake();
      return;
    }

    const password = input.value.trim();
    if (!password) { setMsg('Please enter the password.', 'error'); shake(); input.focus(); return; }

    if (!window.crypto || !crypto.subtle) {
      setMsg('Your browser blocked secure checks. Open the site with https://', 'error');
      shake();
      return;
    }

    busy = true;
    submit.disabled = true;
    setMsg('Checking…');

    try {
      const data = await openVault(password);
      if (!data || !data.name) throw new Error('bad-data');

      // hand the data to the private page; it reads and deletes it immediately,
      // so a refresh there means "log in again"
      sessionStorage.setItem('lg_love', JSON.stringify(data));

      card.classList.add('success');
      setMsg('Access granted. Opening…', 'ok');
      burstHearts();
      setTimeout(() => { window.location.href = '/love.html'; }, 1100);
      return; // stay "busy" while redirecting
    } catch (err) {
      if (err && err.name === 'OperationError') {
        tries += 1;
        if (tries >= MAX_TRIES) {
          tries = 0;
          lockedUntil = Date.now() + COOLDOWN;
          setMsg('Too many wrong attempts. Wait 30s.', 'error');
        } else {
          const left = MAX_TRIES - tries;
          setMsg(`Wrong password. ${left} attempt${left === 1 ? '' : 's'} left.`, 'error');
        }
      } else if (err && err.name === 'QuotaExceededError') {
        setMsg('Please allow site storage in your browser and try again.', 'error');
      } else {
        setMsg('Could not open the private page. Please try again.', 'error');
      }
      shake();
      input.select();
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

  // visitors sent back here (refresh on the private page) get the login popup again
  if (location.hash === '#love') open();
})();
