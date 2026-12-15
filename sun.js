/* Sunwise – Sunrise & sunset tab
 * Data: sunrisesunset.io (https://sunrisesunset.io/api/) – free, no API key, CORS-enabled, needs a visible link back.
 * It covers any month, where the Open-Meteo forecast stops at about two weeks.
 */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const DAY = 864e5, MIN = 6e4;
  const NEXT30 = 'next30';
  const ui = { loc: null, range: null, today: null };
  let turn = 0;

  // ---------- Time zones ----------
  const fmtCache = {};
  function offsetMs(ms, tz) { // local time minus UTC at that moment
    const f = fmtCache[tz] || (fmtCache[tz] = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    }));
    const p = {};
    f.formatToParts(ms).forEach((x) => { p[x.type] = +x.value; });
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
  }

  // ---------- API (sunrisesunset.io) ----------
  // Fetched half a year at a time. Times for a date never change, so they are kept on the device.
  const iso = (day) => new Date(day).toISOString().slice(0, 10);
  const KEEP = 12, STORE = 'sunwise:sunTimes';
  const blocks = new Map(); // key -> Promise<{ tz, days: { '2026-12-15': [sunrise, sunset, length, status, offset] } }>
  const readStore = () => { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; } };

  async function fetchBlock(key, loc, start, end) {
    const saved = readStore().find((x) => x.key === key);
    if (saved) return saved;
    const p = new URLSearchParams({ lat: loc.latitude, lng: loc.longitude, date_start: start, date_end: end, formatted: 0, elevation: 'false' });
    const res = await fetch('https://api.sunrisesunset.io/json?' + p);
    if (!res.ok) throw new Error('Sunrise request failed (' + res.status + ')');
    const json = await res.json();
    if (json.status !== 'OK' || !Array.isArray(json.results) || !json.results.length) throw new Error('Sunrise request failed (' + json.status + ')');
    const block = { key, tz: json.tzid, days: {} };
    json.results.forEach((r) => { block.days[r.date] = [r.sunrise, r.sunset, r.day_length, r.sun_status, r.utc_offset]; });
    try { localStorage.setItem(STORE, JSON.stringify([block, ...readStore().filter((x) => x.key !== key)].slice(0, KEEP))); } catch { /* ignore */ }
    return block;
  }

  function blockFor(loc, day) {
    const d = new Date(day), y = d.getUTCFullYear(), first = d.getUTCMonth() < 6;
    const key = `${loc.latitude},${loc.longitude},${y}${first ? 'a' : 'b'}`;
    if (!blocks.has(key)) {
      const req = fetchBlock(key, loc, first ? `${y}-01-01` : `${y}-07-01`, first ? `${y}-06-30` : `${y}-12-31`);
      req.catch(() => blocks.delete(key)); // let a retry ask again
      blocks.set(key, req);
    }
    return blocks.get(key);
  }

  /** Every day from start to end; day = UTC midnight standing for a calendar date at the place. */
  async function loadDays(loc, start, end) {
    const got = await Promise.all([...new Set([blockFor(loc, start), blockFor(loc, end)])]);
    const all = Object.assign({}, ...got.map((g) => g.days)), out = [];
    for (let day = start; day <= end; day += DAY) out.push(toDay(day, all[iso(day)]));
    return out;
  }

  function toDay(day, row) {
    if (!row) return { day, offset: null, missing: true };
    const [rise, set, length, status, offset] = row;
    const out = { day, offset: offset * MIN };
    if (status === 'midnight_sun' || status === 'polar_night') {
      out.polar = status === 'midnight_sun' ? 'up' : 'down';
      out.length = out.polar === 'up' ? DAY : 0;
      return out;
    }
    if (!rise || !set) { out.missing = true; return out; }
    // Minutes after the date's midnight on the local clock (over 1440 when sunset is after midnight)
    const local = (t) => Math.round((Date.parse(t.slice(0, 19) + 'Z') - day) / MIN);
    return Object.assign(out, { rise: local(rise), set: local(set), length: length * 1000 });
  }

  // ---------- Formatting ----------
  const pad = (n) => String(n).padStart(2, '0');
  const clock = (m) => {
    const w = ((m % 1440) + 1440) % 1440;
    const note = m >= 1440 ? '<small>next day</small>' : m < 0 ? '<small>day before</small>' : '';
    return `${pad(Math.floor(w / 60))}:${pad(w % 60)}${note}`;
  };
  const hm = (ms) => { const m = Math.round(ms / MIN); return `${Math.floor(m / 60)}h ${pad(m % 60)}m`; };
  const mins = (m) => { const a = Math.abs(m); return a === 60 ? '1 hour' : a >= 60 ? `${Math.floor(a / 60)}h ${pad(a % 60)}m` : `${a} min`; };
  const shift = (m) => (m === 0 ? 'no change' : `${mins(m)} ${m < 0 ? 'earlier' : 'later'}`);
  function lengthChange(ms) {
    const s = Math.round(ms / 1000), a = Math.abs(s);
    if (!a) return 'same';
    return `${s > 0 ? '+' : '−'}${a >= 60 ? Math.floor(a / 60) + 'm ' : ''}${pad(a % 60)}s`;
  }
  const date = (day, opts) => new Date(day).toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts });
  const tone = (n) => (n > 0 ? 'gain' : n < 0 ? 'loss' : '');

  // Change between two days with any clock change taken out, so it shows what the sun is doing
  function diff(a, b) {
    if (!a || !b || a.missing || b.missing) return null;
    const clocks = Math.round((b.offset - a.offset) / MIN);
    return {
      clocks,
      rise: a.polar || b.polar ? null : b.rise - a.rise - clocks,
      set: a.polar || b.polar ? null : b.set - a.set - clocks,
      length: b.length - a.length,
    };
  }

  // ---------- Range picker ----------
  const monthKey = (y, m) => { const d = new Date(Date.UTC(y, m, 1)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`; };
  const todayAt = (tz) => { const now = Date.now(); return Math.floor((now + offsetMs(now, tz)) / DAY) * DAY; };

  function fillRange(today) {
    const y = new Date(today).getUTCFullYear(), m = new Date(today).getUTCMonth();
    if (!ui.range) ui.range = monthKey(y, m);
    let html = `<option value="${NEXT30}">Next 30 days</option>`;
    for (let yr = y - 1; yr <= y + 2; yr++) {
      html += `<optgroup label="${yr}">`;
      for (let k = 0; k < 12; k++) html += `<option value="${monthKey(yr, k)}">${date(Date.UTC(yr, k, 1), { month: 'long', year: 'numeric' })}</option>`;
      html += '</optgroup>';
    }
    const sel = $('#sunRange');
    if (sel.dataset.year !== String(y)) { sel.innerHTML = html; sel.dataset.year = y; }
    sel.value = ui.range;
    $('#sunPrev').disabled = ui.range === monthKey(y - 1, 0);
    $('#sunNext').disabled = ui.range === monthKey(y + 2, 11);
  }

  function step(n) {
    if (ui.range === NEXT30) {
      if (!ui.today) return;
      const t = new Date(ui.today);
      ui.range = monthKey(t.getUTCFullYear(), t.getUTCMonth() + (n > 0 ? 1 : 0));
    } else {
      const [y, m] = ui.range.split('-').map(Number);
      ui.range = monthKey(y, m - 1 + n);
    }
    render();
  }

  // ---------- Rendering ----------
  function status(msg, retry) {
    $('#sunStatus').classList.toggle('hidden', !msg);
    $('#sunStatusText').textContent = msg || '';
    $('#sunRetry').classList.toggle('hidden', !retry);
  }

  async function render() {
    const loc = ui.loc, mine = ++turn;
    $('#sunCity').textContent = [loc.name, loc.admin1 !== loc.name && loc.admin1].filter(Boolean).join(', ') + ' ▾';
    fillRange(todayAt(Intl.DateTimeFormat().resolvedOptions().timeZone)); // the phone's date until the place's is known
    const wait = setTimeout(() => { if (mine === turn) { $('#sunBody').classList.add('hidden'); status('Loading sunrise times…'); } }, 150);
    try {
      const { tz } = await blockFor(loc, Date.now());
      const today = todayAt(tz);
      let start = today, count = 30;
      if (ui.range !== NEXT30) {
        const [y, m] = ui.range.split('-').map(Number);
        start = Date.UTC(y, m - 1, 1);
        count = Math.round((Date.UTC(y, m, 1) - start) / DAY);
      }
      const [now, days] = await Promise.all([
        loadDays(loc, today - DAY, today),
        loadDays(loc, start - DAY, start + (count - 1) * DAY), // [0] is the day before
      ]);
      if (mine !== turn) return; // a newer place or month was picked
      ui.today = today;
      draw(today, now, days);
      $('#sunBody').classList.remove('hidden');
      status('');
    } catch (e) {
      console.error(e);
      if (mine !== turn) return;
      $('#sunBody').classList.add('hidden');
      status('Couldn\'t load sunrise times. Check your connection and try again.', true);
    } finally { clearTimeout(wait); }
  }

  const NONE = { clocks: 0, rise: null, set: null, length: null };
  function draw(today, now, days) {
    renderToday(now[1], diff(now[0], now[1]) || NONE);
    renderSummary(days.slice(1));

    $('#sunRows').innerHTML = days.slice(1).map((d, i) => {
      const c = diff(days[i], d) || NONE;
      const clocks = c.clocks ? `<tr class="sun-clocks"><td colspan="4">🕐 Clocks go ${c.clocks > 0 ? 'forward' : 'back'} ${mins(c.clocks)}</td></tr>` : '';
      const name = `<th scope="row">${date(d.day, { weekday: 'short' })} ${date(d.day, { day: 'numeric' })}${ui.range === NEXT30 ? ' ' + date(d.day, { month: 'short' }) : ''}${d.day === today ? '<small>Today</small>' : ''}</th>`;
      const time = (m, ch) => `<td><b>${clock(m)}</b><small>${ch == null ? '&nbsp;' : shift(ch)}</small></td>`;
      if (d.missing) return `<tr>${name}<td colspan="3">No data</td></tr>`;
      const body = d.polar
        ? `<td colspan="2">${d.polar === 'up' ? 'Sun up all day' : 'Sun doesn’t rise'}</td>`
        : time(d.rise, c.rise) + time(d.set, c.set);
      return `${clocks}<tr class="${d.day === today ? 'today' : ''}">${name}${body}<td><b>${hm(d.length)}</b><small class="${tone(Math.round((c.length || 0) / 1000))}">${c.length == null ? '' : lengthChange(c.length)}</small></td></tr>`;
    }).join('');
  }

  function renderToday(d, c) {
    const stat = (k, v, n) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div><div class="k">${n}</div></div>`;
    const stats = d.missing ? '<p class="muted">No data for today.</p>' : d.polar
      ? `<p class="muted">${d.polar === 'up' ? 'The sun is up all day.' : 'The sun doesn’t rise today.'}</p>`
      : `<div class="stats sun-stats">
          ${stat('🌅 Sunrise', clock(d.rise), c.rise == null ? '' : shift(c.rise))}
          ${stat('🌇 Sunset', clock(d.set), c.set == null ? '' : shift(c.set))}
          ${stat('☀️ Daylight', hm(d.length), c.length == null ? '' : lengthChange(c.length))}
        </div>`;
    $('#sunToday').innerHTML = `<h2>Today, ${date(d.day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${stats}`;
  }

  function renderSummary(days) {
    const a = days[0], b = days[days.length - 1], c = diff(a, b);
    $('#sunSummary').classList.toggle('hidden', !c);
    if (!c) return;
    const dm = (d) => date(d.day, { day: 'numeric', month: 'short' });
    const len = Math.round(c.length / MIN);
    const parts = [];
    if (c.rise != null) parts.push(`Sunrise: <b>${shift(c.rise)}</b>`, `Sunset: <b>${shift(c.set)}</b>`);
    parts.push(`Daylight: <b>${len === 0 ? 'no change' : `${mins(len)} ${len > 0 ? 'longer' : 'shorter'}`}</b>`);
    $('#sunSummary').innerHTML = `<div class="sun-span">${dm(a)} to ${dm(b)}</div>${parts.join('<br>')}`
      + (c.clocks ? '<div class="sun-span">Not counting the clock change</div>' : '');
  }

  // ---------- Events ----------
  $('#sunRange').addEventListener('change', (e) => { ui.range = e.target.value; render(); });
  $('#sunPrev').addEventListener('click', () => step(-1));
  $('#sunNext').addEventListener('click', () => step(1));
  $('#sunRetry').addEventListener('click', render);

  window.SunwiseSun = { show(loc) { ui.loc = loc; render(); } };
})();
