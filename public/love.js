/* =========================================================
   MY LOVE page flow (runs fully in the browser)
   Reveal -> 3 confirmations -> 3·2·1 -> name + details

   The unlocked details arrive from the login popup through
   sessionStorage and are DELETED right away. They only live in
   this page's memory, so a refresh / reopen = log in again.
   ========================================================= */
(() => {
  const $ = (id) => document.getElementById(id);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- no data = not logged in ---------- */
  let data = null;
  try {
    const raw = sessionStorage.getItem('lg_love');
    sessionStorage.removeItem('lg_love');
    data = raw ? JSON.parse(raw) : null;
  } catch (_) { data = null; }

  if (!data || !data.name) { window.location.replace('/#love'); return; }
  document.body.classList.remove('locked');

  // coming back with the browser Back button must not show the page again
  window.addEventListener('pageshow', (e) => { if (e.persisted) window.location.replace('/#love'); });

  const intro     = $('panel-intro');
  const result    = $('panel-result');
  const revealBtn = $('reveal-btn');
  const modal     = $('confirm-modal');
  const card      = $('confirm-card');
  const label     = $('step-label');
  const title     = $('confirm-title');
  const text      = $('confirm-text');
  const noBtn     = $('confirm-no');
  const yesBtn    = $('confirm-yes');
  const dots      = Array.from(document.querySelectorAll('#steps i'));
  const countdown = $('countdown');
  const countNum  = $('count-num');
  const nameEl    = $('reveal-name');
  const infoCard  = $('info-card');
  const toastEl   = $('toast');

  const STEPS = [
    { label: 'CONFIRMATION 1 / 3', title: 'Are you sure?',
      text: 'You are about to reveal something personal.', no: 'No', yes: 'Yes' },
    { label: 'CONFIRMATION 2 / 3', title: 'Really sure?',
      text: 'Once the name is revealed, it cannot be hidden again.', no: 'No', yes: 'Yes' },
    { label: 'CONFIRMATION 3 / 3', title: 'Last chance!',
      text: 'This is the final step. Shall we reveal the name?', no: 'No, go back', yes: 'Yes, reveal' },
  ];

  let step = 0;
  let busy = false;

  /* ---------- helpers ---------- */
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  async function typeText(el, value, speed) {
    el.textContent = '';
    el.classList.add('typing');
    for (const ch of value) {
      el.textContent += ch;
      await wait(reduce ? 20 : speed);
    }
    el.classList.remove('typing');
  }

  /* ---------- confirmation modal ---------- */
  function renderStep(i, animate) {
    const s = STEPS[i];
    card.dataset.step = String(i);
    label.textContent = s.label;
    title.textContent = s.title;
    text.textContent = s.text;
    noBtn.textContent = s.no;
    yesBtn.textContent = s.yes;
    dots.forEach((d, idx) => d.classList.toggle('on', idx <= i));
    if (animate) {
      [label, title, text].forEach((el) => {
        el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
      });
    }
  }

  function openModal() {
    step = 0;
    renderStep(0, false);
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    setTimeout(() => noBtn.focus(), 250);
  }

  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }

  async function onYes() {
    if (busy) return;
    if (step < 2) {
      step += 1;
      renderStep(step, true);
      return;
    }
    busy = true; yesBtn.disabled = true; noBtn.disabled = true;
    closeModal();
    await startReveal();
  }

  async function onNo() {
    if (busy) return;
    busy = true;
    closeModal();
    toast('Okay, taking you back…');
    data = null; // forget everything; next time the password is needed again
    await wait(1000);
    window.location.replace('/');
  }

  /* ---------- the reveal ---------- */
  async function startReveal() {
    intro.classList.add('leaving');
    await wait(550);
    intro.hidden = true;

    countdown.hidden = false;
    for (const n of ['3', '2', '1']) {
      countNum.textContent = n;
      countNum.style.animation = 'none'; void countNum.offsetWidth; countNum.style.animation = '';
      await wait(reduce ? 450 : 900);
    }
    countdown.hidden = true;

    $('v-name').textContent = data.name;
    $('v-father').textContent = data.fatherName || '';
    $('v-mother').textContent = data.motherName || '';

    result.hidden = false;
    await wait(60);
    result.classList.add('show');

    const cx = window.innerWidth / 2;
    const cy = Math.max(160, window.innerHeight * 0.3);
    window.LoveFX && window.LoveFX.burst(cx, cy, 70);

    await typeText(nameEl, data.name, 160);
    window.LoveFX && window.LoveFX.burst(cx, cy, 45);

    infoCard.classList.add('show');
    setTimeout(() => window.LoveFX && window.LoveFX.burst(window.innerWidth * 0.18, window.innerHeight * 0.7, 25), 900);
    setTimeout(() => window.LoveFX && window.LoveFX.burst(window.innerWidth * 0.82, window.innerHeight * 0.7, 25), 1250);
  }

  /* ---------- leaving the page ---------- */
  function leave(e) {
    e.preventDefault();
    data = null;
    window.location.href = '/';
  }

  /* ---------- wiring ---------- */
  revealBtn.addEventListener('click', openModal);
  yesBtn.addEventListener('click', onYes);
  noBtn.addEventListener('click', onNo);
  $('back-home').addEventListener('click', leave);
  $('done-btn').addEventListener('click', leave);

  document.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('open')) return;
    if (e.key === 'Escape') { onNo(); return; }
    if (e.key === 'Tab') {
      const order = [noBtn, yesBtn];
      let i = order.indexOf(document.activeElement);
      i = (i + (e.shiftKey ? -1 : 1) + order.length) % order.length;
      order[i].focus();
      e.preventDefault();
    }
  });
})();
