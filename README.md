# ✦ LifeOS (Autobiography)

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS-lightgrey.svg)
![Status](https://img.shields.io/badge/status-Stable-green.svg)

**LifeOS** is an offline-first, privacy-centric "Quantified Self" application built with React Native and Expo. Unlike generic habit trackers, LifeOS treats your life as a database, allowing for complex data logging, visualization, and automation without sending a single byte of data to the cloud.

---

## 📱 Screenshots

| **Dashboard** | **Interactive Stats** | **History Timeline** | **Deep Insights** |
|:---:|:---:|:---:|:---:|
| <img src="./assets/screenshots/home.png" width="200" /> | <img src="./assets/screenshots/stats.png" width="200" /> | <img src="./assets/screenshots/history.png" width="200" /> | <img src="./assets/screenshots/insights.png" width="200" /> |

*(Note: Replace these paths with your actual screenshot files)*

---

## ✨ Key Features

### 🔒 **Privacy First**
- **100% Offline:** All data is stored locally in an SQLite database (`expo-sqlite`).
- **Data Sovereignty:** Full JSON Export and Import capabilities. You own your data.

### 📊 **Advanced Visualization**
- **Dynamic Charts:** Interactive Line and Area charts using `react-native-gifted-charts`.
- **Calendar Heatmaps:** GitHub-style consistency tracking.
- **Auto-Scaling:** Graphs automatically adjust based on data range (Month view vs Rolling window).

### ⚡ **Frictionless Logging (Automation)**
- **NFC & Shortcuts Support:** Log habits without opening the app via Deep Linking.
- **Smart Sliders:** Drag-to-rate interactions with debounced database writes to prevent log clutter.

### 🛠 **Flexible Trackers**
- **Boolean:** (Done / Not Done)
- **Counter:** (Water, Reps, Pages Read)
- **Scalar:** (1-10 Ratings for Mood, Energy, Sleep)

---

## 🛠 Tech Stack

- **Framework:** [React Native](https://reactnative.dev/) (Expo SDK 52)
- **Language:** TypeScript
- **Database:** SQLite (`expo-sqlite`)
- **Navigation:** Expo Router (File-based routing)
- **UI Components:** React Native Paper & Custom Reanimated Components
- **Charts:** React Native Gifted Charts
- **File System:** `expo-file-system` (Legacy) & `expo-sharing`

---
g