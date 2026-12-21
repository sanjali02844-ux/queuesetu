# QueueSetu

Mobile-first web app showing live wait times and counter/server status for Indian government offices (Aadhaar Kendra, RTO, Tehsil, hospital OPD, public bank) across the Rajpura–Banur–Chandigarh corridor.

> **Sample Data:** The 12 seeded centers and 4 weeks of `hourly_stats` are sample data for demonstration.

## Tech Stack (Bolt WebContainer compatible)
- **Frontend:** React (Vite) + Tailwind CSS + standard `leaflet` (OSM tiles, colored `L.circleMarker` pins)
- **Backend:** Node.js + Express proxied at `/api`
- **Database:** `sql.js` (WASM SQLite, zero native addons) persisted to `data/queuesetu.sqlite` with automatic in-memory fallback

## Features
- **Live Map & Bottom Sheet:** Filter chips (`All`, `Aadhaar`, `RTO`, `Tehsil`, `Hospital`, `Bank`), `Near me` geolocation, 15s polling, color-coded pins (green `<15m`, amber `15–45m`, red `>45m`, grey down/lunch/closed).
- **Center Detail Sheet:** `StatusBadge`, `WaitBadge`, `ConfidenceBar`, `"Updated X min ago"`, 4-week best-hours bar chart, nearby faster alternatives, and Report button.
- **3-Step ReportModal:** Wait bucket → counter/server status → confirm & submit with 300m Haversine geofence notice and **"Demo GPS Override (At Center)"** toggle.
- **"Where Should I Go?" (`Recommend`):** `score = est_wait + travel_min (distance_km / 25 * 60) + 60 (server down/closed) + 30 (lunch within 20 min)`.
- **Demo / Simulator (`/demo`):** Trigger `Rush hour`, `Server down`, `Lunch break`, `Spam burst` (50 fake far/outlier reports demonstrating geofence rejection, outlier flagging, trust drop, and shadow-ignoring), `Reset demo data`, live `Event log`, and Telegram bot preview card.

## Running Locally

```bash
npm install
npm run dev      # Runs Express API (port 3001) + Vite dev server (port 5173)
```

For production build (single port `3001` serving API + static frontend + `/demo` fallback):

```bash
npm run build
npm start
```

## API Endpoints
- `GET /api/health`
- `GET /api/centers?type=&lat=&lng=`
- `GET /api/centers/:id`
- `POST /api/reports`
- `GET /api/recommend?lat=&lng=&type=`
- `POST /api/sim/rush` | `/api/sim/down` | `/api/sim/lunch` | `/api/sim/spam` | `/api/sim/reset`
- `GET /api/sim/events`
