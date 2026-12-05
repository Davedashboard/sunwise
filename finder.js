/* Sunwise – Top spots tab
 * Plain ranking (no AI): pick what you want (highest UV, hottest, best weather), a region and a day,
 * and Sunwise ranks a fixed list of holiday spots and cities using the Open-Meteo forecast.
 */
(() => {
  'use strict';

  const DAYS = 7;
  const CHUNK = 100;
  const CACHE_MS = 60 * 60 * 1000;
  const SHOW = 25;

  // [name, area, lat, lon]
  const EUROPE = [
    // Canaries, Madeira, Azores
    ['Santa Cruz', 'Tenerife', 28.4636, -16.2518], ['Los Cristianos', 'Tenerife', 28.0520, -16.7160],
    ['Costa Adeje', 'Tenerife', 28.0833, -16.7300], ['Puerto de la Cruz', 'Tenerife', 28.4140, -16.5480],
    ['Las Palmas', 'Gran Canaria', 28.1235, -15.4363], ['Maspalomas', 'Gran Canaria', 27.7600, -15.5860],
    ['Puerto Rico', 'Gran Canaria', 27.7880, -15.7120], ['Arrecife', 'Lanzarote', 28.9630, -13.5477],
    ['Playa Blanca', 'Lanzarote', 28.8640, -13.8290], ['Puerto del Carmen', 'Lanzarote', 28.9230, -13.6650],
    ['Corralejo', 'Fuerteventura', 28.7300, -13.8670], ['Morro Jable', 'Fuerteventura', 28.0520, -14.3530],
    ['Caleta de Fuste', 'Fuerteventura', 28.3940, -13.8570], ['San Sebastián', 'La Gomera', 28.0910, -17.1100],
    ['Santa Cruz de La Palma', 'La Palma', 28.6830, -17.7650], ['Valverde', 'El Hierro', 27.8090, -17.9150],
    ['Funchal', 'Madeira', 32.6669, -16.9241], ['Porto Santo', 'Madeira', 33.0600, -16.3350],
    ['Ponta Delgada', 'Azores', 37.7412, -25.6756],
    // Portugal
    ['Lisbon', 'Portugal', 38.7223, -9.1393], ['Porto', 'Portugal', 41.1579, -8.6291],
    ['Faro', 'Algarve', 37.0194, -7.9322], ['Albufeira', 'Algarve', 37.0880, -8.2500],
    ['Lagos', 'Algarve', 37.1020, -8.6740], ['Tavira', 'Algarve', 37.1270, -7.6480],
    ['Cascais', 'Portugal', 38.6970, -9.4210], ['Évora', 'Portugal', 38.5710, -7.9090],
    // Spain mainland
    ['Madrid', 'Spain', 40.4168, -3.7038], ['Barcelona', 'Spain', 41.3874, 2.1686],
    ['Valencia', 'Spain', 39.4699, -0.3763], ['Seville', 'Spain', 37.3891, -5.9845],
    ['Córdoba', 'Spain', 37.8882, -4.7794], ['Granada', 'Spain', 37.1773, -3.5986],
    ['Málaga', 'Costa del Sol', 36.7213, -4.4214], ['Marbella', 'Costa del Sol', 36.5100, -4.8820],
    ['Torremolinos', 'Costa del Sol', 36.6200, -4.5000], ['Nerja', 'Costa del Sol', 36.7580, -3.8740],
    ['Almería', 'Spain', 36.8340, -2.4637], ['Cádiz', 'Spain', 36.5271, -6.2886],
    ['Tarifa', 'Spain', 36.0140, -5.6040], ['Gibraltar', 'Gibraltar', 36.1408, -5.3536],
    ['Murcia', 'Spain', 37.9922, -1.1307], ['Cartagena', 'Spain', 37.6257, -0.9966],
    ['Alicante', 'Costa Blanca', 38.3452, -0.4810], ['Benidorm', 'Costa Blanca', 38.5411, -0.1225],
    ['Torrevieja', 'Costa Blanca', 37.9787, -0.6822], ['Salou', 'Costa Dorada', 41.0760, 1.1400],
    ['Lloret de Mar', 'Costa Brava', 41.6990, 2.8460], ['Bilbao', 'Spain', 43.2630, -2.9350],
    ['San Sebastián', 'Spain', 43.3183, -1.9812], ['Santiago de Compostela', 'Spain', 42.8782, -8.5448],
    ['Zaragoza', 'Spain', 41.6488, -0.8891], ['Badajoz', 'Spain', 38.8794, -6.9707],
    // Balearics
    ['Palma', 'Mallorca', 39.5696, 2.6502], ['Alcúdia', 'Mallorca', 39.8530, 3.1210],
    ['Ibiza Town', 'Ibiza', 38.9067, 1.4206], ['San Antonio', 'Ibiza', 38.9810, 1.3030],
    ['Mahón', 'Menorca', 39.8885, 4.2658],
    // France & Corsica
    ['Paris', 'France', 48.8566, 2.3522], ['Nice', 'France', 43.7102, 7.2620],
    ['Cannes', 'France', 43.5528, 7.0174], ['Marseille', 'France', 43.2965, 5.3698],
    ['Montpellier', 'France', 43.6108, 3.8767], ['Perpignan', 'France', 42.6887, 2.8948],
    ['Biarritz', 'France', 43.4832, -1.5586], ['Bordeaux', 'France', 44.8378, -0.5792],
    ['Toulouse', 'France', 43.6047, 1.4442], ['Lyon', 'France', 45.7640, 4.8357],
    ['Avignon', 'France', 43.9493, 4.8055], ['Ajaccio', 'Corsica', 41.9192, 8.7386],
    ['Bastia', 'Corsica', 42.6970, 9.4500], ['Monaco', 'Monaco', 43.7384, 7.4246],
    // Italy, Sicily, Sardinia, Malta
    ['Rome', 'Italy', 41.9028, 12.4964], ['Naples', 'Italy', 40.8518, 14.2681],
    ['Sorrento', 'Italy', 40.6263, 14.3758], ['Amalfi', 'Italy', 40.6340, 14.6027],
    ['Florence', 'Italy', 43.7696, 11.2558], ['Pisa', 'Italy', 43.7228, 10.4017],
    ['Venice', 'Italy', 45.4408, 12.3155], ['Milan', 'Italy', 45.4642, 9.1900],
    ['Lake Garda', 'Italy', 45.6000, 10.6500], ['Rimini', 'Italy', 44.0678, 12.5695],
    ['Bari', 'Italy', 41.1171, 16.8719], ['Lecce', 'Italy', 40.3515, 18.1750],
    ['Reggio Calabria', 'Italy', 38.1113, 15.6473], ['Palermo', 'Sicily', 38.1157, 13.3615],
    ['Catania', 'Sicily', 37.5079, 15.0830], ['Taormina', 'Sicily', 37.8526, 15.2866],
    ['Syracuse', 'Sicily', 37.0755, 15.2866], ['Lampedusa', 'Italy', 35.5070, 12.6040],
    ['Cagliari', 'Sardinia', 39.2238, 9.1217], ['Olbia', 'Sardinia', 40.9236, 9.4964],
    ['Alghero', 'Sardinia', 40.5580, 8.3190], ['Valletta', 'Malta', 35.8989, 14.5146],
    ['Gozo', 'Malta', 36.0440, 14.2510],
    // Croatia, Balkans
    ['Dubrovnik', 'Croatia', 42.6507, 18.0944], ['Split', 'Croatia', 43.5081, 16.4402],
    ['Hvar', 'Croatia', 43.1729, 16.4411], ['Zadar', 'Croatia', 44.1194, 15.2314],
    ['Pula', 'Croatia', 44.8666, 13.8496], ['Kotor', 'Montenegro', 42.4247, 18.7712],
    ['Budva', 'Montenegro', 42.2911, 18.8403], ['Sarandë', 'Albania', 39.8756, 20.0053],
    ['Tirana', 'Albania', 41.3275, 19.8187], ['Ohrid', 'North Macedonia', 41.1231, 20.8016],
    // Greece & islands
    ['Athens', 'Greece', 37.9838, 23.7275], ['Thessaloniki', 'Greece', 40.6401, 22.9444],
    ['Heraklion', 'Crete', 35.3387, 25.1442], ['Chania', 'Crete', 35.5138, 24.0180],
    ['Rethymno', 'Crete', 35.3660, 24.4820], ['Ierapetra', 'Crete', 35.0100, 25.7400],
    ['Rhodes', 'Greece', 36.4341, 28.2176], ['Lindos', 'Rhodes', 36.0920, 28.0880],
    ['Kos', 'Greece', 36.8932, 27.2877], ['Santorini', 'Greece', 36.4166, 25.4324],
    ['Mykonos', 'Greece', 37.4467, 25.3289], ['Naxos', 'Greece', 37.1036, 25.3766],
    ['Paros', 'Greece', 37.0850, 25.1500], ['Corfu', 'Greece', 39.6243, 19.9217],
    ['Zakynthos', 'Greece', 37.7870, 20.8999], ['Kefalonia', 'Greece', 38.1750, 20.4900],
    ['Lefkada', 'Greece', 38.8300, 20.7060], ['Skiathos', 'Greece', 39.1620, 23.4900],
    ['Halkidiki', 'Greece', 40.2500, 23.4000], ['Kalamata', 'Greece', 37.0389, 22.1142],
    ['Nafplio', 'Greece', 37.5673, 22.8016], ['Karpathos', 'Greece', 35.5070, 27.2130],
    // Cyprus & Turkish coast
    ['Paphos', 'Cyprus', 34.7720, 32.4297], ['Larnaca', 'Cyprus', 34.9003, 33.6232],
    ['Limassol', 'Cyprus', 34.7071, 33.0226], ['Ayia Napa', 'Cyprus', 34.9890, 34.0000],
    ['Protaras', 'Cyprus', 35.0120, 34.0580], ['Kyrenia', 'Cyprus', 35.3400, 33.3190],
    ['Antalya', 'Turkey', 36.8969, 30.7133], ['Alanya', 'Turkey', 36.5440, 31.9990],
    ['Side', 'Turkey', 36.7670, 31.3890], ['Kemer', 'Turkey', 36.6000, 30.5600],
    ['Bodrum', 'Turkey', 37.0344, 27.4305], ['Marmaris', 'Turkey', 36.8550, 28.2740],
    ['Dalaman', 'Turkey', 36.7650, 28.8030], ['Fethiye', 'Turkey', 36.6210, 29.1160],
    ['Kuşadası', 'Turkey', 37.8570, 27.2610], ['Istanbul', 'Turkey', 41.0082, 28.9784],
    // Bulgaria, Romania
    ['Sunny Beach', 'Bulgaria', 42.6950, 27.7100], ['Varna', 'Bulgaria', 43.2141, 27.9147],
    ['Sofia', 'Bulgaria', 42.6977, 23.3219], ['Bucharest', 'Romania', 44.4268, 26.1025],
    ['Constanța', 'Romania', 44.1598, 28.6348],
    // Central & northern Europe (so the whole continent is covered)
    ['Berlin', 'Germany', 52.5200, 13.4050], ['Munich', 'Germany', 48.1351, 11.5820],
    ['Hamburg', 'Germany', 53.5511, 9.9937], ['Frankfurt', 'Germany', 50.1109, 8.6821],
    ['Amsterdam', 'Netherlands', 52.3676, 4.9041], ['Brussels', 'Belgium', 50.8503, 4.3517],
    ['Luxembourg', 'Luxembourg', 49.6116, 6.1319], ['Zurich', 'Switzerland', 47.3769, 8.5417],
    ['Geneva', 'Switzerland', 46.2044, 6.1432], ['Lugano', 'Switzerland', 46.0037, 8.9511],
    ['Vienna', 'Austria', 48.2082, 16.3738], ['Innsbruck', 'Austria', 47.2692, 11.4041],
    ['Prague', 'Czechia', 50.0755, 14.4378], ['Budapest', 'Hungary', 47.4979, 19.0402],
    ['Lake Balaton', 'Hungary', 46.9100, 17.8900], ['Warsaw', 'Poland', 52.2297, 21.0122],
    ['Kraków', 'Poland', 50.0647, 19.9450], ['Ljubljana', 'Slovenia', 46.0569, 14.5058],
    ['Zagreb', 'Croatia', 45.8150, 15.9819], ['Belgrade', 'Serbia', 44.7866, 20.4489],
    ['Copenhagen', 'Denmark', 55.6761, 12.5683], ['Stockholm', 'Sweden', 59.3293, 18.0686],
    ['Oslo', 'Norway', 59.9139, 10.7522], ['Bergen', 'Norway', 60.3913, 5.3221],
    ['Helsinki', 'Finland', 60.1699, 24.9384], ['Tallinn', 'Estonia', 59.4370, 24.7536],
    ['Riga', 'Latvia', 56.9496, 24.1052], ['Vilnius', 'Lithuania', 54.6872, 25.2797],
    ['Reykjavik', 'Iceland', 64.1466, -21.9426], ['Kyiv', 'Ukraine', 50.4501, 30.5234],
  ];

  const UK_IRELAND = [
    ['Glasgow', 'Scotland', 55.8651, -4.2576], ['Edinburgh', 'Scotland', 55.9533, -3.1883],
    ['Aberdeen', 'Scotland', 57.1497, -2.0943], ['Inverness', 'Scotland', 57.4778, -4.2247],
    ['Oban', 'Scotland', 56.4153, -5.4718], ['Portree', 'Isle of Skye', 57.4125, -6.1960],
    ['St Andrews', 'Scotland', 56.3398, -2.7967], ['Ayr', 'Scotland', 55.4586, -4.6292],
    ['Stornoway', 'Scotland', 58.2090, -6.3866], ['Kirkwall', 'Orkney', 58.9810, -2.9605],
    ['London', 'England', 51.5072, -0.1276], ['Manchester', 'England', 53.4808, -2.2426],
    ['Birmingham', 'England', 52.4862, -1.8904], ['Newcastle', 'England', 54.9783, -1.6178],
    ['York', 'England', 53.9600, -1.0873], ['Keswick', 'Lake District', 54.6013, -3.1347],
    ['Blackpool', 'England', 53.8175, -3.0357], ['Scarborough', 'England', 54.2831, -0.3998],
    ['Norwich', 'England', 52.6309, 1.2974], ['Wells-next-the-Sea', 'Norfolk', 52.9530, 0.8510],
    ['Southwold', 'Suffolk', 52.3270, 1.6800], ['Brighton', 'England', 50.8225, -0.1372],
    ['Bournemouth', 'England', 50.7192, -1.8808], ['Weymouth', 'England', 50.6144, -2.4576],
    ['Torquay', 'Devon', 50.4619, -3.5253], ['Newquay', 'Cornwall', 50.4155, -5.0731],
    ['Penzance', 'Cornwall', 50.1186, -5.5371], ['Isles of Scilly', 'Cornwall', 49.9140, -6.3150],
    ['Bristol', 'England', 51.4545, -2.5879], ['Cardiff', 'Wales', 51.4816, -3.1791],
    ['Tenby', 'Wales', 51.6730, -4.7030], ['Llandudno', 'Wales', 53.3241, -3.8276],
    ['Belfast', 'Northern Ireland', 54.5973, -5.9301], ['Douglas', 'Isle of Man', 54.1500, -4.4820],
    ['St Helier', 'Jersey', 49.1860, -2.1100], ['St Peter Port', 'Guernsey', 49.4550, -2.5360],
    ['Dublin', 'Ireland', 53.3498, -6.2603], ['Cork', 'Ireland', 51.8985, -8.4756],
    ['Galway', 'Ireland', 53.2707, -9.0568], ['Killarney', 'Ireland', 52.0599, -9.5044],
  ];

  const NORTH_AFRICA = [
    ['Marrakech', 'Morocco', 31.6295, -7.9811], ['Agadir', 'Morocco', 30.4278, -9.5981],
    ['Essaouira', 'Morocco', 31.5085, -9.7595], ['Casablanca', 'Morocco', 33.5731, -7.5898],
    ['Tangier', 'Morocco', 35.7595, -5.8340], ['Fez', 'Morocco', 34.0181, -5.0078],
    ['Taghazout', 'Morocco', 30.5430, -9.7090], ['Dakhla', 'Western Sahara', 23.6848, -15.9580],
    ['Tunis', 'Tunisia', 36.8065, 10.1815], ['Hammamet', 'Tunisia', 36.4000, 10.6167],
    ['Sousse', 'Tunisia', 35.8256, 10.6360], ['Monastir', 'Tunisia', 35.7643, 10.8113],
    ['Djerba', 'Tunisia', 33.8076, 10.8451], ['Algiers', 'Algeria', 36.7538, 3.0588],
    ['Cairo', 'Egypt', 30.0444, 31.2357], ['Alexandria', 'Egypt', 31.2001, 29.9187],
    ['Hurghada', 'Egypt', 27.2579, 33.8116], ['Sharm El Sheikh', 'Egypt', 27.9158, 34.3299],
    ['Marsa Alam', 'Egypt', 25.0676, 34.8790], ['Luxor', 'Egypt', 25.6872, 32.6396],
    ['Aswan', 'Egypt', 24.0889, 32.8998], ['Dahab', 'Egypt', 28.5091, 34.5136],
    ['Tripoli', 'Libya', 32.8872, 13.1913], ['Sal', 'Cape Verde', 16.7500, -22.9330],
    ['Boa Vista', 'Cape Verde', 16.1300, -22.8000],
  ];

  const toPlaces = (arr) => arr.map(([name, area, latitude, longitude]) => ({ name, area, latitude, longitude }));
  const REGIONS = {
    europe: { label: 'Europe', places: () => toPlaces(EUROPE) },
    sun: { label: 'Europe + N. Africa', places: () => toPlaces([...EUROPE, ...NORTH_AFRICA]) },
    nafrica: { label: 'North Africa', places: () => toPlaces(NORTH_AFRICA) },
    uk: { label: 'UK & Ireland', places: () => toPlaces(UK_IRELAND) },
  };

  const MODES = {
    best: { label: 'Best weather' },
    hot: { label: 'Hottest' },
    uv: { label: 'Highest UV' },
  };

  const $ = (s) => document.querySelector(s);
  const S = () => window.SunwiseShared;
  const store = {
    get(k, f) { try { const v = localStorage.getItem('sunwise:' + k); return v ? JSON.parse(v) : f; } catch { return f; } },
    set(k, v) { try { localStorage.setItem('sunwise:' + k, JSON.stringify(v)); } catch { /* ignore */ } },
  };

  const opts = store.get('topOpts', { mode: 'best', region: 'europe', day: 0 });
  const cache = new Map(); // "lat,lon" -> { t, daily }
  let seq = 0;

  const pkey = (p) => `${p.latitude.toFixed(3)},${p.longitude.toFixed(3)}`;
  const fresh = (p) => { const c = cache.get(pkey(p)); return c && Date.now() - c.t < CACHE_MS ? c.daily : null; };

  async function fetchChunk(places) {
    const p = new URLSearchParams({
      latitude: places.map((x) => x.latitude.toFixed(4)).join(','),
      longitude: places.map((x) => x.longitude.toFixed(4)).join(','),
      timezone: 'auto', forecast_days: DAYS,
      daily: 'weather_code,temperature_2m_max,precipitation_sum,precipitation_probability_max,uv_index_max,sunshine_duration,daylight_duration',
    });
    const res = await fetch('https://api.open-meteo.com/v1/forecast?' + p);
    if (!res.ok) {
      let reason = '';
      try { reason = (await res.json()).reason || ''; } catch { /* ignore */ }
      throw new Error(reason || 'Forecast request failed (' + res.status + ')');
    }
    const json = await res.json();
    const arr = Array.isArray(json) ? json : [json];
    arr.forEach((d, i) => cache.set(pkey(places[i]), { t: Date.now(), daily: d.daily }));
  }

  // ---------- Scoring ----------
  const num = (v) => (v == null || Number.isNaN(v) ? null : v);

  function dayStats(dl, i) {
    const tmax = num(dl.temperature_2m_max[i]);
    if (tmax == null) return null;
    const rain = num(dl.precipitation_sum[i]) ?? 0;
    const prob = num(dl.precipitation_probability_max[i]) ?? 0;
    const uv = num(dl.uv_index_max[i]) ?? 0;
    const sunH = (num(dl.sunshine_duration[i]) ?? 0) / 3600;
    const dayH = (num(dl.daylight_duration[i]) ?? 0) / 3600;
    const sunFrac = dayH > 0 ? Math.min(1, sunH / dayH) : 0;
    // Best weather: sunshine, no rain, and warm-but-not-scorching (peaks at 27°C)
    const warmth = Math.max(0, 30 - Math.abs(tmax - 27) * 1.5);
    const best = Math.max(0, Math.min(100, sunFrac * 45 + (1 - prob / 100) * 25 + warmth - Math.min(rain, 10) * 3));
    return { tmax, rain, prob, uv, sunH, best, code: dl.weather_code[i], dry: rain < 0.2 && prob <= 20 };
  }

  function placeStats(p, day) {
    const dl = fresh(p); if (!dl) return null;
    if (day !== 'week') return dayStats(dl, +day);
    const all = dl.time.map((_, i) => dayStats(dl, i)).filter(Boolean);
    if (!all.length) return null;
    const avg = (k) => all.reduce((s, x) => s + x[k], 0) / all.length;
    // Most common weather code for the week's icon
    const counts = {}; all.forEach((x) => { counts[x.code] = (counts[x.code] || 0) + 1; });
    const code = +Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    return {
      tmax: avg('tmax'), rain: all.reduce((s, x) => s + x.rain, 0), prob: avg('prob'), uv: avg('uv'),
      sunH: avg('sunH'), best: avg('best'), code, dryDays: all.filter((x) => x.dry).length, days: all.length, week: true,
    };
  }

  const scoreOf = (st, mode) => (mode === 'uv' ? st.uv : mode === 'hot' ? st.tmax : st.best);

  // ---------- UI ----------
  function dayOptions() {
    const today = new Date();
    const out = Array.from({ length: DAYS }, (_, i) => {
      const d = new Date(today); d.setDate(today.getDate() + i);
      const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
      return [String(i), label];
    });
    out.push(['week', `Next ${DAYS} days (average)`]);
    return out;
  }

  function renderControls() {
    const sel = (id, entries, val) => {
      $(id).innerHTML = entries.map(([v, l]) => `<option value="${v}" ${String(val) === String(v) ? 'selected' : ''}>${S().esc(l)}</option>`).join('');
    };
    sel('#topMode', Object.entries(MODES).map(([k, m]) => [k, m.label]), opts.mode);
    sel('#topRegion', Object.entries(REGIONS).map(([k, r]) => [k, r.label]), opts.region);
    sel('#topDay', dayOptions(), opts.day);
  }

  function setStatus(msg) {
    const el = $('#topStatus');
    el.textContent = msg || '';
    el.classList.toggle('hidden', !msg);
  }

  function renderResults(places) {
    const { wx, round, esc, uvBand } = S();
    const rows = places
      .map((p) => ({ p, st: placeStats(p, opts.day) }))
      .filter((r) => r.st)
      .sort((a, b) => scoreOf(b.st, opts.mode) - scoreOf(a.st, opts.mode) || b.st.best - a.st.best)
      .slice(0, SHOW);
    if (!rows.length) { $('#topList').innerHTML = ''; return; }

    $('#topList').innerHTML = rows.map(({ p, st }, i) => {
      const w = wx(st.code), b = uvBand(st.uv);
      let big;
      if (opts.mode === 'uv') big = `<span class="top-uv ${b.key}">UV ${st.week ? st.uv.toFixed(1) : Math.round(st.uv)}</span>`;
      else if (opts.mode === 'hot') big = `<span class="top-big">${round(st.tmax)}°</span>`;
      else big = `<span class="top-big">${Math.round(st.best)}<small>/100</small></span>`;
      const rain = st.week
        ? `✅ ${st.dryDays}/${st.days} dry days`
        : (st.dry ? '✅ Dry' : `💧 ${round(st.prob)}% · ${st.rain.toFixed(1)} mm`);
      const details = [
        opts.mode !== 'hot' ? `🌡️ ${round(st.tmax)}°` : null,
        opts.mode !== 'uv' ? `🔆 UV ${Math.round(st.uv)}` : null,
        `☀️ ${st.sunH.toFixed(st.sunH < 10 ? 1 : 0)}h sun`,
        rain,
      ].filter(Boolean).join(' · ');
      return `<li><button class="top-row" data-i="${i}">
        <span class="top-rank">${i + 1}</span>
        <span class="top-ico" title="${esc(w.desc)}">${w.icon}</span>
        <span class="top-name"><b>${esc(p.name)}</b><small>${esc(p.area)}</small><small class="top-det">${esc(details)}</small></span>
        ${big}
      </button></li>`;
    }).join('');
    $('#topList').dataset.places = JSON.stringify(rows.map((r) => r.p));
  }

  async function run() {
    const my = ++seq;
    const places = REGIONS[opts.region].places();
    const missing = places.filter((p) => !fresh(p));
    if (missing.length) {
      setStatus(`Checking the forecast for ${places.length} places…`);
      $('#topList').innerHTML = '';
      try {
        const chunks = [];
        for (let i = 0; i < missing.length; i += CHUNK) chunks.push(missing.slice(i, i + CHUNK));
        await Promise.all(chunks.map(fetchChunk));
      } catch (e) {
        console.error(e);
        if (my === seq) setStatus('Couldn\'t load the forecast: ' + e.message);
        return;
      }
    }
    if (my !== seq) return;
    setStatus('');
    renderResults(places);
  }

  function onChange() {
    opts.mode = $('#topMode').value;
    opts.region = $('#topRegion').value;
    opts.day = $('#topDay').value;
    store.set('topOpts', opts);
    run();
  }

  function show() {
    // "Today" may have rolled over, and a saved day can drift past the forecast window
    if (opts.day !== 'week' && !(+opts.day >= 0 && +opts.day < DAYS)) opts.day = 0;
    renderControls();
    run();
  }

  ['#topMode', '#topRegion', '#topDay'].forEach((id) => $(id).addEventListener('change', onChange));
  $('#topList').addEventListener('click', (e) => {
    const btn = e.target.closest('.top-row'); if (!btn) return;
    const p = JSON.parse($('#topList').dataset.places || '[]')[+btn.dataset.i];
    if (p) window.sunwiseSetLocation({ name: p.name, admin1: p.area, latitude: p.latitude, longitude: p.longitude });
  });

  window.SunwiseTop = { show };
})();
