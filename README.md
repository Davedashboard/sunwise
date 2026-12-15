# ☀️ Sunwise – Weather & UV

A lightweight, mobile-first web app with:

- **Weather**: current conditions, a 14-day forecast strip, and hour-by-hour detail for any day
- **UV index**: peak UV per day, an hourly UV chart (actual vs clear-sky), and the time window when protection is needed
- **Sun safety**: pick your skin type (Fitzpatrick I–VI) to get an estimated time-to-burn and what to do about it
- **Sunrise & sunset**: pick a place and a month (or the next 30 days) to see sunrise, sunset and day length for every day, with the change from the day before
- **Map**: scroll and zoom around a map with weather pins on major cities (zoom in for smaller cities and towns). Pick a day along the top to see that day's weather on every pin. Tap a pin, or anywhere on the map, for a 7-day forecast, then jump to the full 14-day forecast and UV for that place
- **History**: pick a city and a start date to see what the weather actually was for that day and the 9 days after, with an illustrated picture of each day (sun, cloud, rain, storm, snow or fog)

Location search, your chosen location and your skin type are remembered in the browser (`localStorage`).

## Data source

There's no public BBC Weather API (it was retired years ago). This app uses **[Open-Meteo](https://open-meteo.com/)**:

- Free, **no API key**, CORS-enabled, so it runs as a static site with no backend
- Up to 16-day forecasts (the app uses 14)
- `uv_index` / `uv_index_clear_sky` hourly, `uv_index_max` daily
- Geocoding API for place search
- [Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api) (ERA5 reanalysis) for the History tab — 1940 to about 5 days ago

The Sunrise tab uses the [SunriseSunset.io API](https://sunrisesunset.io/api/): free, no key, up to 365 days per request. It requires a visible link back, shown under the table.

The Map tab uses [Leaflet](https://leafletjs.com/) (loaded from cdnjs the first time the tab opens) with the standard OpenStreetMap tiles (no API key; darkened with a CSS filter in dark mode). Pins that would overlap are hidden, keeping the bigger place. Weather for all visible pins is fetched in one Open-Meteo request and cached for 30 minutes.

Licence: CC BY 4.0. Attribution is shown in the footer. The free tier is for **non-commercial** use. Commercial use needs a paid Open-Meteo plan.

> Forecasts beyond about 7 days, especially UV, are much less reliable. The app flags this.

## Run locally

No build step. Serve the folder with any static server:

```bash
python3 -m http.server 8000
# or
npx serve .
```

Then open http://localhost:8000.

## Deploy

Works as-is on **GitHub Pages**, **Azure Static Web Apps**, Netlify, etc.

GitHub Pages: push to `main` → Settings → Pages → Deploy from branch → `main` / root.

On a phone, use "Add to Home Screen" to get it as an app (there's a `manifest.json`).

## How time-to-burn is calculated

```
minutes = MED / (UVI × 0.025 W/m²) / 60
```

- **UVI × 0.025** converts the UV index to erythemally weighted irradiance (W/m²)
- **MED** (minimal erythemal dose) is the typical UV dose that causes reddening for each skin type:

| Type | Description | MED (J/m²) |
|---|---|---|
| I | Very fair, always burns | 200 |
| II | Fair, usually burns | 250 |
| III | Medium, sometimes burns | 350 |
| IV | Olive / light brown, rarely burns | 450 |
| V | Brown, very rarely burns | 600 |
| VI | Dark brown / black, almost never burns | 1000 |

Example: Type II at UV 6 → 250 / 0.15 / 60 ≈ **28 minutes**.

These are rough estimates for adults with unprotected skin. Advice follows WHO UV-index bands and NHS sunscreen guidance (SPF 30+, 4–5 star UVA, reapply every 2 hours).

## Files

```
index.html     – layout and the three views
styles.css     – styling (light and dark mode)
app.js         – API calls, rendering, burn-time calculation
map.js         – Map tab: Leaflet map, built-in list of cities/towns, batched weather for visible pins
sun.js         – Sunrise tab: sunrise, sunset and day length for any month, from the sunrisesunset.io API (cached on the device)
manifest.json  – PWA manifest
icon.svg       – app icon
```

## Ideas for later

- Service worker for offline caching
- Hourly burn-time timeline
- SPF selector
- Notifications when UV goes over a threshold

## Android APK

Every push to `main` builds an Android APK with GitHub Actions (`.github/workflows/android-apk.yml`) and publishes it as a release.

Download the latest: https://github.com/Davedashboard/sunwise/releases/latest/download/sunwise.apk

The `android/` folder is a small WebView wrapper. The web files are copied into it at build time, so the app and the website stay identical. It's signed with a fixed key that's committed to the repo, so new builds install over old ones. That's fine for sideloading but not for the Play Store.


## Top spots

The **Top spots** tab ranks a fixed list of cities and holiday spots by **best weather** (sunshine, no rain, warmth), **hottest** or **highest UV**, for **Europe** (including the Canaries, Madeira, the Balearics, Cyprus, Malta and the Turkish coast), **North Africa**, both together, or **UK & Ireland**. You can rank for any of the next 7 days or the 7-day average. It is a plain ranking from Open-Meteo forecasts, with no AI. Tap a result to open its full forecast.
