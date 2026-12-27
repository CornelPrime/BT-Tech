{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const BT = window.BT || {}, ROOFS = window.ROOFS || [];
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  let toastTimer;
  const toast = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 6000); };

  /* header */
  const top = $('.top'), menu = $('.menu');
  const onScroll = () => top.classList.toggle('on', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const setMenu = o => { top.classList.toggle('open', o); menu.setAttribute('aria-expanded', o); };
  menu.onclick = () => setMenu(!top.classList.contains('open'));
  $$('.top nav a').forEach(a => { a.onclick = () => setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* contact details from config.js */
  const wa = String(BT.whatsapp || '').replace(/\D/g, '');
  const waLink = text => `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
  const ways = [];
  if (wa) ways.push(['Chat on WhatsApp', waLink('Hello BT-Tech, I would like to talk about solar.')]);
  if (BT.phone) ways.push([BT.phone, 'tel:' + BT.phone.replace(/[^\d+]/g, '')]);
  if (BT.email) ways.push([BT.email, 'mailto:' + BT.email]);
  for (const k of ['instagram', 'facebook', 'tiktok']) if (BT[k]) ways.push([k === 'tiktok' ? 'TikTok' : k[0].toUpperCase() + k.slice(1), BT[k]]);
  $$('.ways').forEach(u => { ways.forEach(([t, h]) => u.append(el('li', {}, el('a', { href: h, textContent: t })))); if (BT.address) u.append(el('li', { textContent: BT.address })); u.hidden = !u.children.length; });
  if (wa) {
    const chat = el('a', { className: 'btn wa', href: waLink('Hello BT-Tech, I would like to talk about solar.'), textContent: 'WhatsApp us' });
    document.body.append(chat);
    // keep the floating button off the hero controls and the contact form
    const over = new Set(), watch = new IntersectionObserver(es => { es.forEach(e => over[e.isIntersecting ? 'add' : 'delete'](e.target)); chat.hidden = over.size > 0; });
    $$('.dial, #contact').forEach(n => watch.observe(n));
  }
  if (!wa && !BT.email) console.warn('BT-Tech site: add a WhatsApp number or email in assets/js/config.js. Until then the enquiry form can only copy the message.');
  $$('.yr').forEach(n => { n.textContent = new Date().getFullYear(); });

  /* photos and viewer */
  const dlg = $('#viewer'); let list = [], at = 0;
  const show = i => { at = (i + list.length) % list.length; const p = list[at], im = $('img', dlg); im.src = `assets/img/roofs/${p.id}.webp`; im.alt = p.text; $('p', dlg).textContent = p.text + (p.date ? ', ' + p.date : ''); };
  const open = (l, i) => { list = l; show(i); dlg.showModal(); };
  if (dlg) {
    $('.prev', dlg).onclick = () => show(at - 1); $('.next', dlg).onclick = () => show(at + 1); $('.x', dlg).onclick = () => dlg.close();
    dlg.onclick = e => { if (e.target.classList.contains('box')) dlg.close(); };
    dlg.onkeydown = e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); };
  }
  const card = (p, l, i) => {
    const b = el('button', { className: 'shot', type: 'button' }, el('img', { src: `assets/img/roofs/${p.id}-s.webp`, srcset: `assets/img/roofs/${p.id}-s.webp 560w, assets/img/roofs/${p.id}.webp 1200w`, sizes: '(max-width:520px) 90vw, 400px', alt: '', loading: 'lazy', width: 560, height: 747 }), el('b', { textContent: p.text }));
    if (p.date) b.append(el('span', { textContent: p.date }));
    b.onclick = () => open(l, i); return el('li', {}, b);
  };
  const strip = $('#strip');
  if (strip) {
    const pick = ['00', '07', '02', '14', '10', '12', '23', '26', '08', '13', '16', '21'].map(id => ROOFS.find(r => r.id === id)).filter(Boolean);
    pick.forEach((p, i) => strip.append(card(p, pick, i)));
    $$('.arrows button').forEach((b, i) => { b.onclick = () => strip.scrollBy({ left: (i ? 1 : -1) * strip.clientWidth * 0.7, behavior: 'smooth' }); });
  }
  const grid = $('#grid');
  if (grid) {
    const btns = $$('.filter button'), draw = f => { const l = ROOFS.filter(r => f === 'all' || r.roof === f); grid.replaceChildren(...l.map((p, i) => card(p, l, i))); btns.forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f)); };
    btns.forEach(b => { b.append(` (${b.dataset.f === 'all' ? ROOFS.length : ROOFS.filter(r => r.roof === b.dataset.f).length})`); b.onclick = () => { draw(b.dataset.f); if (scrollY > $('.gtop').offsetHeight) scrollTo(0, $('.gtop').offsetHeight - 76); }; }); draw('all');
  }

  /* hero */
  const sky = $('#sky');
  if (sky && window.BTScene) {
    const range = $('#time'), clock = $('#clock'), play = $('#play');
    const paint = { solar: $('#rSolar'), batt: $('#rBatt'), grid: $('#rGrid') };
    const hhmm = t => { const m = Math.floor(t * 60 + 1e-6), h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60 - m % 5).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
    let scene;
    try {
      scene = window.BTScene.start(sky, (t, r) => {
        const s = hhmm(t); if (clock.textContent !== s) { clock.textContent = s; range.setAttribute('aria-valuetext', s); }
        range.value = t; paint.solar.textContent = r.solar.toFixed(1) + ' kW'; paint.batt.textContent = Math.round(r.battery * 100) + '%';
        paint.grid.textContent = r.gridOn ? 'On' : 'Off'; paint.grid.className = r.gridOn ? '' : 'off';
      });
      sky.classList.add('ready');
    } catch (e) { $('.dial').hidden = true; sky.hidden = true; }
    if (scene) {
      const setPlay = p => { scene.play(p); play.setAttribute('aria-label', p ? 'Pause the day' : 'Play the day'); $('path', play).setAttribute('d', p ? 'M4 2h5v16H4zM12 2h5v16h-5z' : 'M5 2l13 8-13 8z'); };
      play.onclick = () => setPlay(!scene.playing);
      range.oninput = () => { setPlay(false); scene.set(+range.value); };
      let from = null;
      sky.onpointerdown = e => { from = [e.clientX, scene.get()]; sky.setPointerCapture(e.pointerId); };
      sky.onpointermove = e => { if (!from) return; const d = e.clientX - from[0]; if (Math.abs(d) < 4) return; setPlay(false); scene.set(from[1] + d / sky.clientWidth * 16); };
      sky.onpointerup = sky.onpointercancel = () => { from = null; };
      setPlay(!matchMedia('(prefers-reduced-motion: reduce)').matches);
      window.__scene = scene;
    }
  }

  /* system sizer */
  const apps = $('#apps'); let summary = '';
  if (apps) {
    // name, watts while running, hours a day, share of use after dark
    const A = [['LED bulbs', 10, 6, .9], ['Standing or ceiling fans', 60, 10, .6], ['Television', 100, 6, .7], ['Internet router', 15, 24, .5], ['Laptops and phones', 65, 5, .5], ['Fridge', 150, 10, .5], ['Chest freezer', 200, 10, .5], ['Air conditioner, 1 HP inverter', 900, 6, .6], ['Water pump, 1 HP', 750, 1, .1], ['Microwave', 1200, .5, .4], ['Pressing iron', 1000, .5, .3], ['Desktop computers', 200, 8, .1]];
    const P = { flat: [6, 2, 1, 1, 2, 1, 0, 0, 0, 0, 0, 0], home: [10, 4, 1, 1, 2, 1, 1, 1, 1, 0, 0, 0], big: [24, 7, 3, 1, 5, 2, 1, 3, 1, 1, 1, 0], shop: [12, 4, 1, 1, 2, 1, 2, 1, 0, 0, 0, 3] };
    const INV = [1.5, 2.5, 3.5, 5, 7.5, 10, 12, 15, 20, 25, 30, 40, 50, 75, 100], PANEL = .55, SUN = 4, LOSS = .75;
    const fresh = k => ({ q: [...P[k]], h: A.map(a => a[2]), night: 12, preset: k });
    let st = store.get('bt-sizer'); if (!st || !Array.isArray(st.q) || st.q.length !== A.length || !Array.isArray(st.h) || st.h.length !== A.length) st = fresh('home');
    const nights = $('#nights');
    A.forEach((a, i) => {
      const out = el('output', { id: 'q' + i }), bt = (t, d, l) => { const b = el('button', { type: 'button', textContent: t }); b.setAttribute('aria-label', l + ' ' + a[0]); b.onclick = () => { st.q[i] = Math.min(99, Math.max(0, st.q[i] + d)); st.preset = ''; draw(); }; return b; };
      const hrs = el('input', { type: 'number', id: 'h' + i, min: 0, max: 24, step: .5, inputMode: 'decimal' }); hrs.setAttribute('aria-label', 'Hours a day, ' + a[0]);
      hrs.oninput = () => { st.h[i] = Math.min(24, Math.max(0, +hrs.value || 0)); draw(true); }; hrs.onblur = () => draw();
      apps.append(el('li', { id: 'a' + i }, el('div', {}, el('b', { textContent: a[0] }), el('small', { textContent: a[1] + ' W each' })), el('div', { className: 'step' }, bt('−', -1, 'Fewer'), out, bt('+', 1, 'More')), el('label', { className: 'hrs' }, hrs, 'hrs a day')));
    });
    $$('#presets button').forEach(b => { b.onclick = () => { st = fresh(b.dataset.p); draw(); }; });
    nights.oninput = () => { st.night = +nights.value; draw(); };
    const draw = typing => {
      let day = 0, dark = 0, peak = 0;
      A.forEach((a, i) => { const wh = a[1] * st.q[i] * st.h[i]; day += wh; dark += wh * a[3] * st.night / 12; if (st.h[i] > 0) peak += a[1] * st.q[i]; $('#q' + i).textContent = st.q[i]; if (!typing) $('#h' + i).value = st.h[i]; $('#a' + i).classList.toggle('zero', !st.q[i]); });
      nights.value = st.night; $('#nightOut').textContent = st.night + ' hours';
      $$('#presets button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === st.preset));
      const need = peak / 800 * 1.25, kva = INV.find(v => v >= need), panels = Math.ceil(day / 1000 / (SUN * LOSS * PANEL)), kwh = Math.ceil(dark / 850 / 2.5) * 2.5;
      const inv = !peak ? '0 kVA' : kva ? kva + ' kVA' : '100+ kVA';
      $('#oInv').textContent = inv; $('#oBat').textContent = kwh + ' kWh'; $('#oPan').textContent = panels; $('#oDay').textContent = (day / 1000).toFixed(1) + ' kWh';
      roof(panels);
      summary = !day ? '' : `System estimate from your website: ${inv} inverter, ${kwh} kWh battery, ${panels} panels of 550 W. Daily use about ${(day / 1000).toFixed(1)} kWh, battery to last ${st.night} hours.\nAppliances: ` + A.map((a, i) => st.q[i] ? `${st.q[i]} x ${a[0]} (${st.h[i]} hrs)` : '').filter(Boolean).join(', ');
      store.set('bt-sizer', st);
    };
    const roof = n => {
      // panels laid on a roof slope; the grid tightens as the count grows
      const shown = Math.min(n, 120); let rows = 1; while (rows < 8 && Math.ceil(shown / rows) * 26 > 250 * (rows * 46 / 130 < 1 ? 1 : rows * 46 / 130)) rows++;
      const cols = Math.max(1, Math.ceil(shown / rows)), k = Math.min(1, 250 / (cols * 26), 128 / (rows * 44)), w = 26 * k, h = 44 * k, x0 = 200 - cols * w / 2, y0 = 118 - rows * h / 2; let s = '';
      for (let i = 0; i < shown; i++) { const r = Math.floor(i / cols), left = Math.min(cols, shown - r * cols), x = x0 + (cols - left) * w / 2 + (i % cols) * w, y = y0 + r * h; s += `<rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${h - 2}" fill="#0f3c96" stroke="#e8f1ff" stroke-width="${1.6 * k}"/><path d="M${x + w / 2} ${y + 2}V${y + h - 2}M${x + 2} ${y + h / 3}H${x + w - 2}M${x + 2} ${y + h * 2 / 3}H${x + w - 2}" stroke="#5f95ea" stroke-width="${.9 * k}"/>`; }
      $('#pv').innerHTML = s; $('#pvT').textContent = `${n} panel${n === 1 ? '' : 's'} on a roof`;
    };
    draw();
  }

  /* enquiry */
  const ask = $('#ask');
  if (ask) {
    const send = $('#send'), msg = $('#msg');
    send.textContent = wa ? 'Send on WhatsApp' : BT.email ? 'Send by email' : 'Copy my message';
    $('#sendNote').textContent = wa ? 'This opens WhatsApp with your message ready to send.' : BT.email ? 'This opens your email app with the message ready to send.' : 'This copies your message so you can paste it into a chat with us.';
    const use = $('#useSize');
    if (use) use.onclick = () => { if (!summary) return toast('Add at least one appliance first.'); msg.value = summary + (msg.value && !msg.value.startsWith('System estimate') ? '\n\n' + msg.value : ''); $('#contact').scrollIntoView(); setTimeout(() => $('#nm').focus({ preventScroll: true }), 700); toast('Your system estimate is in the message.'); };
    ask.onsubmit = async e => {
      e.preventDefault();
      const v = id => $('#' + id).value.trim(), text = [`Hello BT-Tech, my name is ${v('nm')}.`, `Phone: ${v('ph')}`, v('loc') && `Location: ${v('loc')}`, `Building: ${v('kind')}`, v('msg') && '\n' + v('msg')].filter(Boolean).join('\n');
      if (wa) return void window.open(waLink(text), '_blank', 'noopener');
      if (BT.email) { location.href = `mailto:${BT.email}?subject=${encodeURIComponent('Solar enquiry from ' + v('nm'))}&body=${encodeURIComponent(text)}`; return; }
      try { await navigator.clipboard.writeText(text); toast('Message copied.'); } catch { msg.value = text; msg.select(); toast('Your message is selected and ready to copy.'); }
    };
  }
}
