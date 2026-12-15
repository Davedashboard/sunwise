/* Sunwise – Sunrise & sunset tab
 * Works out sunrise, sunset and day length on the device (NOAA solar equations), so any month
 * is available, not just the 14 forecast days. Only the place's time zone comes from Open-Meteo.
 */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const DAY = 864e5, MIN = 6e4, RAD = Math.PI / 180;
  const NEXT30 = 'next30';
  const ui = { loc: null, range: null };

  // ---------- Solar maths (NOAA) ----------
  function solar(ms) {
    const t = (ms / DAY + 2440587.5 - 2451545) / 36525; // Julian centuries since J2000
    const L0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360;
    const M = 357.52911 + t * (35999.05029 - 0.0001537 * t);
    const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
    const C = Math.sin(M * RAD) * (1.914602 - t * (0.004817 + 0.000014 * t))
      + Math.sin(2 * M * RAD) * (0.019993 - 0.000101 * t) + Math.sin(3 * M * RAD) * 0.000289;
    const om = 125.04 - 1934.136 * t;
    const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(om * RAD);
    const eps = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(om * RAD);
    const decl = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD));
    const y = Math.tan((eps / 2) * RAD) ** 2;
    const eqTime = 4 / RAD * (y * Math.sin(2 * L0 * RAD) - 2 * e * Math.sin(M * RAD)
      + 4 * e * y * Math.sin(M * RAD) * Math.cos(2 * L0 * RAD)
      - 0.5 * y * y * Math.sin(4 * L0 * RAD) - 1.25 * e * e * Math.sin(2 * M * RAD));
    return { decl, eqTime };
  }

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

  /** day = UTC midnight standing for a calendar date at the place. */
  function sunDay(day, loc, tz) {
    const { latitude: lat, longitude: lon } = loc;
    const midday = day + DAY / 2 - offsetMs(day + DAY / 2, tz); // 12:00 local, as a UTC instant
    // Solar noon nearest to local midday, so places far from their zone's meridian get the right date
    let noon = day + (720 - 4 * lon - solar(midday).eqTime) * MIN;
    noon += Math.round((midday - noon) / DAY) * DAY;

    const event = (sign) => {
      let t = noon;
      for (let i = 0; i < 4; i++) {
        const s = solar(t);
        const c = (Math.cos(90.833 * RAD) - Math.sin(lat * RAD) * Math.sin(s.decl)) / (Math.cos(lat * RAD) * Math.cos(s.decl));
        if (c < -1) return 'up';
        if (c > 1) return 'down';
        const transit = noon + (solar(noon).eqTime - s.eqTime) * MIN;
        t = transit + sign * (Math.acos(c) / RAD) * 4 * MIN;
      }
      return t;
    };
    const rise = event(-1), set = event(1);
    const out = { day, offset: offsetMs(midday, tz) };
    if (typeof rise === 'string' || typeof set === 'string') {
      out.polar = typeof rise === 'string' ? rise : set;
      out.length = out.polar === 'up' ? DAY : 0;
      return out;
    }
    // Minutes after the date's midnight on the local clock (can be < 0 or > 1440 near the Arctic)
    const local = (t) => Math.round((t + offsetMs(t, tz) - day) / MIN);
    return Object.assign(out, { rise: local(rise), set: local(set), length: set - rise });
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
    if (!a || !b) return null;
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
      const t = new Date(todayAt(ui.loc.timezone));
      ui.range = monthKey(t.getUTCFullYear(), t.getUTCMonth() + (n > 0 ? 1 : 0));
    } else {
      const [y, m] = ui.range.split('-').map(Number);
      ui.range = monthKey(y, m - 1 + n);
    }
    render();
  }

  // ---------- Rendering ----------
  function render() {
    const loc = ui.loc, tz = loc && loc.timezone;
    $('#sunCity').textContent = [loc.name, loc.admin1 !== loc.name && loc.admin1].filter(Boolean).join(', ') + ' ▾';
    $('#sunBody').classList.toggle('hidden', !tz);
    if (!tz) return; // the time zone arrives with the forecast, which calls show() again

    const today = todayAt(tz);
    fillRange(today);
    let start = today, count = 30;
    if (ui.range !== NEXT30) {
      const [y, m] = ui.range.split('-').map(Number);
      start = Date.UTC(y, m - 1, 1);
      count = Math.round((Date.UTC(y, m, 1) - start) / DAY);
    }
    const days = Array.from({ length: count + 1 }, (_, i) => sunDay(start + (i - 1) * DAY, loc, tz)); // [0] is the day before

    renderToday(sunDay(today, loc, tz), diff(sunDay(today - DAY, loc, tz), sunDay(today, loc, tz)));
    renderSummary(days.slice(1));

    $('#sunRows').innerHTML = days.slice(1).map((d, i) => {
      const c = diff(days[i], d);
      const clocks = c.clocks ? `<tr class="sun-clocks"><td colspan="4">🕐 Clocks go ${c.clocks > 0 ? 'forward' : 'back'} ${mins(c.clocks)}</td></tr>` : '';
      const name = `<th scope="row">${date(d.day, { weekday: 'short' })} ${date(d.day, { day: 'numeric' })}${ui.range === NEXT30 ? ' ' + date(d.day, { month: 'short' }) : ''}${d.day === today ? '<small>Today</small>' : ''}</th>`;
      const time = (m, ch) => `<td><b>${clock(m)}</b><small>${ch == null ? '&nbsp;' : shift(ch)}</small></td>`;
      const body = d.polar
        ? `<td colspan="2">${d.polar === 'up' ? 'Sun up all day' : 'Sun doesn’t rise'}</td>`
        : time(d.rise, c.rise) + time(d.set, c.set);
      return `${clocks}<tr class="${d.day === today ? 'today' : ''}">${name}${body}<td><b>${hm(d.length)}</b><small class="${tone(Math.round(c.length / 1000))}">${lengthChange(c.length)}</small></td></tr>`;
    }).join('');
  }

  function renderToday(d, c) {
    const stat = (k, v, n) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div><div class="k">${n}</div></div>`;
    const stats = d.polar
      ? `<p class="muted">${d.polar === 'up' ? 'The sun is up all day.' : 'The sun doesn’t rise today.'}</p>`
      : `<div class="stats sun-stats">
          ${stat('🌅 Sunrise', clock(d.rise), c.rise == null ? '' : shift(c.rise))}
          ${stat('🌇 Sunset', clock(d.set), c.set == null ? '' : shift(c.set))}
          ${stat('☀️ Daylight', hm(d.length), lengthChange(c.length))}
        </div>`;
    $('#sunToday').innerHTML = `<h2>Today, ${date(d.day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${stats}`;
  }

  function renderSummary(days) {
    const a = days[0], b = days[days.length - 1], c = diff(a, b);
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

  window.SunwiseSun = { show(loc) { ui.loc = loc; render(); }, sunDay };
})();
