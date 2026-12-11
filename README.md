# LifeOS

**LifeOS** is an offline-first, privacy-centric "Quantified Self" web application (migrated from Expo / React Native to Vite + React + TypeScript). All tracker definitions, daily logs, and reminder preferences are stored locally in your browser via `localStorage` with full JSON backup export/import compatibility.

## Features

- **Flexible Trackers**: Boolean (Done / Not Done), Counter (daily tally), 1–10 Scalar Slider, and Journal (text entries) with 16 colors and 30 icons.
- **History Timeline**: Chronological log stream grouped by day with entry deletion.
- **Interactive Stats**: Monthly consistency/average/total cards, SVG area/line charts with hover tooltips, and interactive calendar heatmaps.
- **Insights & SoulOrb**: Animated SoulOrb reflecting recent mood/energy/activity state, weekly intelligence summary, and same-day / next-day Pearson correlation discovery.
- **Data Management & Quick Log**: JSON export/import compatible with LifeOS backups, reminder preferences, and quick-log URL shortcuts (`?log=1&tracker=...&value=...`).

## Development

```bash
npm install
npm run dev
```
