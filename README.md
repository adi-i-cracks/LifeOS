# LifeOS

**LifeOS** is an offline-first, privacy-centric "Quantified Self" web application built with **React**, **TypeScript**, **Vite**, and **Tailwind CSS** (migrated from the original Expo / React Native mobile app). All trackers, daily logs, and reminder preferences live locally in your browser via `localStorage`, with full JSON backup portability and statistical correlation insights.

---

## Key Features

- **Flexible Trackers**:
  - **Boolean**: One-tap completion toggle (`Done` / `Tap to complete`).
  - **Counter**: Daily tally with `+` / `-` increments and per-tap history timestamps.
  - **1–10 Scalar Slider**: Continuous mood, energy, or sleep rating persisted on release.
  - **Journal (`text`)**: Daily written reflections with automatic word-count analytics.
  - **Custom Styling**: 16 Material accent colors and 30 mapped icons with duplicate-name validation.
- **Chronological History**: Multi-year grouped timeline (`Today`, `Yesterday`, `MMM d`, `MMM d, yyyy`) with safe confirmation-guarded log deletion.
- **Interactive Stats**:
  - Consistency rate, total tally, or monthly average summary cards.
  - Scrollable SVG area/line charts with hover tooltips for **Scalar**, **Counter**, and **Journal** word-count trends.
  - Interactive monthly `M–S` completion heatmaps for **Boolean** and **Journal** trackers, plus Peak Performance day-of-week detection.
- **Insights & SoulOrb**:
  - **SoulOrb**: Animated orb reacting to your last 3 days of well-being (`Mood`, `Energy`, `Sleep`) and counter activity cadence.
  - **LifeOS Intelligence**: Narrative weekly summary (`Thriving`, `Balanced`, `Rollercoaster`, `Survival Mode`) once 5+ days are logged.
  - **Pearson Correlations**: Discovers strong same-day (`lag = 0`) and next-day (`lag = 1`) relationships across all tracker types (treating unlogged boolean days on active dates as `0`).
- **Privacy, Reminders & Quick-Log URLs**:
  - **JSON Export / Import**: Download or restore `lifeos_backup.json` (`version: "1.0.0"`) with strict schema validation, compatible with mobile LifeOS backups.
  - **Active Browser Reminders**: Configurable daily reminder time with daily deduplication, browser `Notification` dispatch (in-app toast fallback), and a test trigger.
  - **URL Quick-Logging**: Bookmarkable or NFC-writable URLs (`/?log=1&tracker=<name>&value=<val>`).

---

## Architecture

```
src/
├── App.tsx                  # Responsive shell, desktop/mobile nav, URL quick-log, reminder loop
├── components/              # Reusable UI (TrackerCard, TrackerFormModal, AreaLineChart, SoulOrb, ConfirmDialog)
├── constants/               # Tracker colors and icon keys
├── services/
│   ├── database.ts          # localStorage persistence, upsert/append log rules, backup validation
│   ├── analysis.ts          # Pearson correlation engine, SoulOrb state, weekly story generator
│   └── reminders.ts         # Browser notification permissions, scheduling, and test dispatch
├── test/                    # Vitest localStorage test environment setup
├── types/                   # Shared TypeScript interfaces
├── utils/                   # Lucide icon mapper
└── views/                   # Trackers, History, Stats, Insights, Settings screens
```

---

## Quick-Log URL Reference

Automate logging by opening or bookmarking:

```text
/?log=1&tracker=Water&value=1
/?log=1&tracker=Mood&value=8
/?log=1&tracker=Exercise&value=0        # Clears today's boolean completion
/?log=1&tracker=Journal&value=Great+day # Saves a journal text entry
```

---

## Development & Verification

```bash
# Install dependencies
npm install

# Start development server (http://0.0.0.0:3000)
npm run dev

# Run unit tests
npm test

# Typecheck & lint
npm run typecheck
npm run lint

# Check or apply Prettier formatting
npm run format:check
npm run format

# Production build
npm run build
```

---

## License

Licensed under the [MIT License](./LICENSE).
