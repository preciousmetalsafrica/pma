'use strict';
(() => {
  const consentKey = 'pma-consent-v1';
  let choice = null;
  try { choice = localStorage.getItem(consentKey); } catch {}
  const draftKey = 'pma-enquiry-draft-v1';
  const enquiry = document.getElementById('enquiry');
  if (enquiry) {
    const names = ['name', 'email', 'company', 'destination', 'form', 'quantity', 'purpose'];
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.className = 'pma-draft-status';
    const clear = document.createElement('button');
    clear.type = 'button'; clear.textContent = 'Clear saved draft'; clear.className = 'pma-draft-clear';
    enquiry.append(status, clear);
    const read = storage => { try { return JSON.parse(storage.getItem(draftKey) || 'null'); } catch { return null; } };
    let draft = read(sessionStorage);
    if (!draft && choice === 'allow') draft = read(localStorage);
    if (draft && typeof draft === 'object') {
      for (const name of names) if (typeof draft[name] === 'string' && enquiry.elements[name]) enquiry.elements[name].value = draft[name];
      status.textContent = 'Your draft has been restored.';
    }
    const save = () => {
      const data = Object.fromEntries(names.map(name => [name, enquiry.elements[name].value]));
      let saved = false;
      try { sessionStorage.setItem(draftKey, JSON.stringify(data)); saved = true; } catch {}
      if (choice === 'allow') try { localStorage.setItem(draftKey, JSON.stringify(data)); saved = true; } catch {}
      status.textContent = saved ? (choice === 'allow' ? 'Draft saved on this device.' : 'Draft saved for this browser tab.') : 'Draft could not be saved on this device.';
    };
    enquiry.addEventListener('input', save);
    enquiry.addEventListener('change', save);
    clear.addEventListener('click', () => {
      enquiry.reset();
      try { sessionStorage.removeItem(draftKey); localStorage.removeItem(draftKey); } catch {}
      status.textContent = 'Saved draft cleared.';
    });
    window.addEventListener('pma-consent-change', () => { if (choice === 'allow') save(); });
  }
  const back = document.createElement('button');
  const backLabel = document.documentElement.lang === 'ar' ? 'العودة إلى الأعلى' : 'Back to top';
  back.type = 'button'; back.className = 'pma-back-top'; back.textContent = '↑ ' + backLabel;
  back.setAttribute('aria-label', backLabel); back.hidden = true;
  back.addEventListener('click', () => window.scrollTo({top:0, behavior:'smooth'}));
  document.body.append(back);
  const updateBack = () => { back.hidden = window.scrollY < 450; };
  window.addEventListener('scroll', updateBack, {passive:true}); updateBack();
  const contactStrip = document.querySelector('.pma-contact-strip');
  if (contactStrip && 'IntersectionObserver' in window) {
    const measureContact = () => back.style.setProperty('--pma-contact-offset', `${Math.ceil(contactStrip.getBoundingClientRect().height)}px`);
    measureContact();
    window.addEventListener('resize', measureContact);
    new IntersectionObserver(entries => {
      measureContact();
      back.classList.toggle('above-contact', entries[0].isIntersecting);
    }).observe(contactStrip);
  }

  if (!['allow','essential'].includes(choice)) {
    const panel = document.createElement('aside');
    panel.className = 'pma-consent'; panel.setAttribute('aria-label', 'Storage preferences');
    panel.innerHTML = '<h2>Storage preferences</h2><p>Allow preferences to save your enquiry draft and document checklist on this device. Essential-only keeps the enquiry draft in this browser tab.</p><div class="pma-consent-actions"><button type="button" data-choice="allow">Allow preferences</button><button type="button" data-choice="essential">Essential only</button></div>';
    panel.addEventListener('click', e => {
      const button = e.target.closest('[data-choice]'); if (!button) return;
      choice = button.dataset.choice;
      try { localStorage.setItem(consentKey, choice); if (choice === 'essential') { localStorage.removeItem('pma-desk-document-review-v1'); localStorage.removeItem(draftKey); } } catch {}
      window.dispatchEvent(new Event('pma-consent-change'));
      panel.remove();
    });
    const footer = document.body.hasAttribute('data-reference-home') && document.querySelector('footer');
    if (footer) {
      panel.classList.add('pma-consent-inline');
      footer.before(panel);
    } else {
      document.body.append(panel);
    }
  }

  const card = document.getElementById('gold-spot-card');
  if (!card) return;

  const price = card.querySelector('#spot-price');
  const state = card.querySelector('#spot-state');
  const change = card.querySelector('#spot-change');
  const chart = card.querySelector('.spot-chart');
  const svg = card.querySelector('#spot-sparkline');
  const path = card.querySelector('#spot-path');
  const end = card.querySelector('#spot-end');
  const chartPrice = card.querySelector('#spot-chart-price');
  const chartTime = card.querySelector('#spot-chart-time');
  const money = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
  const time = new Intl.DateTimeFormat(undefined, {hour: '2-digit', minute: '2-digit'});
  const day = new Intl.DateTimeFormat(undefined, {month: 'short', day: 'numeric'});
  const samples = new Map();
  const daySeconds = 86400;
  const now = () => Date.now() / 1000;
  let updating = false;

  async function request(endpoint) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch('https://xaus.com/api/v1/' + endpoint, {
        cache: 'no-store', signal: controller.signal
      });
      if (!response.ok) throw new Error('Market data unavailable');
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  function drawHistory() {
    for (const timestamp of samples.keys()) {
      if (timestamp < now() - 2 * daySeconds) samples.delete(timestamp);
    }
    const points = [...samples.entries()].sort((a, b) => a[0] - b[0]);
    chart.hidden = points.length < 2;
    change.textContent = '';
    if (chart.hidden) return;
    const [start, open] = points[0];
    const [finish, close] = points.at(-1);
    const prices = points.map(point => point[1]);
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    const x = t => 2 + 244 * (t - start) / (finish - start);
    const y = p => high === low ? 42 : 80 - 76 * (p - low) / (high - low);
    // Leave gaps in the line wherever the sampler stopped recording.
    path.setAttribute('d', points.map(([t, p], i) => {
      const move = !i || t - points[i - 1][0] > 15 * 60;
      return (move ? 'M' : 'L') + x(t).toFixed(2) + ',' + y(p).toFixed(2);
    }).join(' '));
    end.setAttribute('cx', x(finish));
    end.setAttribute('cy', y(close));
    const from = new Date(start * 1000);
    const to = new Date(finish * 1000);
    const period = from.toLocaleString() + ' – ' + to.toLocaleString();
    const percent = (close / open - 1) * 100;
    change.textContent = (percent >= 0 ? '+' : '') + percent.toFixed(2) + '%';
    change.title = 'Change over the displayed period: ' + period;
    svg.setAttribute('aria-label', 'XAU/USD recorded prices, ' + period + ', ' + money.format(open) + ' to ' + money.format(close));
    chartPrice.textContent = money.format(close).slice(1);
    chartTime.dateTime = to.toISOString();
    chartTime.textContent = to.toDateString() === new Date().toDateString() ? time.format(to) : day.format(to);
    chartTime.title = to.toLocaleString();
  }

  async function refresh() {
    if (updating) return;
    updating = true;
    try {
      await Promise.all([
        request('spot?compact=1').then(data => {
          const stamp = Date.parse(data.price_as_of) / 1000;
          const fresh = t => Number.isFinite(t) && Math.abs(now() - t) <= 300;
          if (!fresh(stamp) || !fresh(Date.parse(data.updated_at) / 1000) || data.stale ||
              data.data_state?.status !== 'fresh' || !Number.isFinite(data.spot_usd_oz) || data.spot_usd_oz <= 0) {
            throw new Error('Quote unavailable');
          }
          price.textContent = money.format(data.spot_usd_oz);
          state.textContent = 'Live';
          state.title = 'Spot quote as of ' + new Date(stamp * 1000).toLocaleString();
          samples.set(stamp, data.spot_usd_oz);
        }).catch(() => {
          price.textContent = '—';
          state.textContent = 'Unavailable';
          state.removeAttribute('title');
        }),
        request('intraday?symbol=xau&hours=24').then(series => {
          if (series.symbol !== 'xau' || series.currency !== 'USD' || series.unit !== 'troy_oz' ||
              !['fresh', 'stale'].includes(series.data_state?.status) || !Array.isArray(series.points)) return;
          for (const {t, p} of series.points) {
            if (Number.isFinite(t) && t >= now() - daySeconds && t <= now() + 60 && Number.isFinite(p) && p > 0) {
              samples.set(t, p);
            }
          }
        }).catch(() => { /* Previously observed quotes still define the available chart. */ })
      ]);
      drawHistory();
      const reference = card.querySelector('.spot-reference');
      if (reference) {
        const live = state.textContent === 'Live';
        card.querySelector('.spot-market').hidden = !live;
        reference.hidden = live;
      }
    } finally {
      updating = false;
    }
  }
  refresh();
  setInterval(() => { if (!document.hidden) refresh(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
