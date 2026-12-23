# StudentKit — The All-in-One Student Super App

> ### 🌐 Live Demo → **https://studentkit-mu.vercel.app/**

[![Build, Test & Deploy](https://github.com/shivathota1323/studentkit/actions/workflows/deploy.yml/badge.svg)](https://github.com/shivathota1323/studentkit/actions/workflows/deploy.yml)
[![PWA Ready](https://img.shields.io/badge/PWA-Ready-0d9488?logo=pwa&logoColor=white)](https://studentkit-mu.vercel.app/)
[![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL-049ef4?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Study smarter. Achieve more.**

StudentKit is a privacy-first, offline-capable Progressive Web App (PWA) combining **Explore Mode** (an interactive 3D study environment) and **Productivity Mode** (a fast daily workspace) with **10 integrated student tools** backed by IndexedDB.

<p align="center">
  <img src=".github/screenshots/explore-light.png" alt="StudentKit Explore Mode — interactive 3D study desk" width="100%" />
</p>

## Highlights

- **Premium “Aurora Glass” UI** — gradient-mesh backdrop, glassmorphism panels, animated shine buttons, and a full light/dark design system built with Tailwind CSS v4.
- **Professional 3D & funky motion** — pointer-tilted cards with spotlight glow, a rotating orbit sticker, an infinite tool ticker, flowing gradient headlines, and floating sparkle doodles.
- **Real-time 3D** — a single shared WebGL scene with procedural models, ambient starfield, pointer parallax, and accent lighting that re-tints per tool chapter (with graceful battery-saver/SVG fallbacks).
- **10 tools, one shell** — command palette (Ctrl+K), quick add, favorites, global focus-timer pill, and instant offline navigation.
- **100% local** — no account required, IndexedDB storage, JSON backup/restore, and a transparent 2-month inactivity retention policy.

## Screenshots

| Explore Mode (Light) | Explore Mode (Dark) |
| :---: | :---: |
| <img src=".github/screenshots/explore-light.png" alt="Explore light" /> | <img src=".github/screenshots/explore-dark.png" alt="Explore dark" /> |

| Dashboard (Dark) | All Tools (Light) |
| :---: | :---: |
| <img src=".github/screenshots/dashboard-dark.png" alt="Dashboard dark" /> | <img src=".github/screenshots/tools-light.png" alt="Tools light" /> |

## All 10 Applications

1. **Smart Study Planner** — Shared subjects, priorities, subtasks, recurring tasks, class timetable, daily/weekly/monthly views, smart auto-scheduling across available study hours, and `.ics` calendar export.
2. **Exam Countdown & Revision Planner** — Live countdowns, syllabus topic tracking, difficulty weighting, and duplicate-safe daily revision plan generation pushed directly to the Study Planner.
3. **Focus Timer** — Timestamp-accurate Pomodoro timer (25/5/15 or custom), full-screen focus mode, subject/task tracking, completion sounds, notifications, and daily/weekly streaks.
4. **Attendance Calculator** — Safe-bunk & recovery math (`ceil((R*T - P)/(1-R))` and `floor(P/R - T)`), one-tap Present/Absent with Undo, custom targets, and What-If predictions.
5. **GPA & CGPA Calculator** — Credit-weighted SGPA & true cumulative CGPA across semesters, 10-point / 4-point / custom scales, university percentage conversion rules, target GPA feasibility predictor, and PDF summary export.
6. **Quiz & Flashcard Maker** — 3D flip cards, MCQs, True/False, local structured-note parser, CSV import/export, SM-2 spaced repetition, timed quiz mode, retry incorrect, and weak-topic planner sync.
7. **Math Toolkit** — Safe `mathjs` expression parser (zero `eval`), DEG/RAD trig, memory keys, persistent history, 10-category unit converter, and percentage/average/ratio/marks/interest calculators.
8. **PDF Toolkit** — 100% client-side PDF merge, split, extract, delete, rotate, reorder, page previews (`pdfjs-dist`), and JPG/PNG-to-PDF conversion via `pdf-lib`.
9. **Professional Resume Builder** — Minimal Professional, Modern Academic, and Clean Single-Column templates, live preview, section ordering/hiding, A4/Letter, print, and selectable-text ATS PDF export.
10. **Student Expense Tracker** — Integer minor-unit precision, income/expenses, monthly & category budgets, savings goals, 11+ categories, multi-currency formatting, analytics charts, and CSV export.

## Technology Stack

- **Frontend:** React 19, TypeScript (strict), Vite 6, Tailwind CSS v4, React Router v7, Lucide Icons
- **Design System:** Custom “Aurora Glass” tokens — gradient mesh background, glassmorphism, accent-glow cards, animated entrances (all reduced-motion aware)
- **3D & Visuals:** Three.js (single shared WebGL context for Explore Mode + starfield & accent lighting + lightweight Battery Saver/SVG fallbacks)
- **Local Storage:** Dexie.js (IndexedDB with versioned migrations & 2-month inactivity check)
- **Domain Engines:** `mathjs`, `pdf-lib`, `pdfjs-dist`, `date-fns`
- **PWA:** `vite-plugin-pwa` (Workbox offline precaching & update prompt)
- **Optional Cloud Sync:** Supabase template (`supabase/schema.sql` with RLS & 2-month pg_cron cleanup)
- **Testing:** Vitest, Testing Library, Playwright

## Local Development

```bash
npm install
npm run dev
```

## Verification & Testing Commands

```bash
npm run typecheck   # Strict TypeScript check
npm run lint        # ESLint
npm test            # Vitest unit tests
npm run build       # Production build + PWA service worker generation
npm run test:e2e    # Playwright end-to-end & responsive checks
```

## PWA Installation

- **Android (Chrome/Edge):** Open browser menu (`⋮`) → **Install App** or **Add to Home Screen**.
- **iPhone & iPad (Safari):** Tap **Share** → **Add to Home Screen**.
- **Desktop (Chrome/Edge):** Click the **Install StudentKit** icon in the address bar or use the in-app **Install App** button.

## Data Storage, Backup & 2-Month Inactivity Policy

- **Guest Mode:** All data stays locally in IndexedDB. Export full `.json` backups from **Settings** to transfer between devices.
- **Retention Policy:** Saved data automatically expires after **two calendar months** of inactivity (checked locally on launch for guests, and enforced via `supabase/schema.sql` for optional cloud accounts).

## Deployment

The repo ships with ready-to-use configs for:

- **Vercel (live):** [`vercel.json`](./vercel.json) — the production site runs at **https://studentkit-mu.vercel.app/**
- **GitHub Pages:** `.github/workflows/deploy.yml` — every push to `main` builds, tests, and deploys automatically. One-time setup: **Settings → Pages → Source: GitHub Actions**.
- **Netlify:** `netlify.toml`
- **Optional Supabase Backend:** `supabase/schema.sql` & `supabase/README.md`

## Adding Future Tools

1. Add the tool metadata to `src/constants/tools.ts` (`TOOLS_META`) and `ToolId` in `src/types/index.ts`.
2. Add its procedural 3D model in `src/components/three/proceduralModels.ts` and icon in `AppShell.tsx`.
3. Create the page in `src/pages/tools/` and register its lazy route in `src/App.tsx`.
