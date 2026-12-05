# 💻 Development Environment Setup

This guide covers how to set up, run, and verify the **Notunayon** frontend application locally. For an overview of the project, features, and vision, see [README.md](./README.md).

---

## Prerequisites

- **Node.js:** `^20.19.0` or `>=22.12.0` (required by Vite 8)
- **npm:** Included with Node.js (the repository uses `package-lock.json` for dependency locking)
- **Git:** For cloning and version control

---

## Getting Started

1. **Clone the repository**

   ```bash
   git clone https://github.com/80ALVI54/notunayon.git
   cd notunayon
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Start the development server**

   ```bash
   npm run dev
   ```

   Vite will start the local dev server with Hot Module Replacement (HMR) and print the local URL (typically `http://localhost:5173`) in your terminal.

---

## Available Scripts

All scripts are defined in [package.json](./package.json):

| Command | Script | Description |
|---|---|---|
| `npm run dev` | `vite` | Starts the Vite development server with HMR. |
| `npm run build` | `tsc --noEmit && vite build` | Runs TypeScript type checking, then builds production assets into `dist/`. |
| `npm run lint` | `eslint .` | Lints TypeScript and React files using ESLint. |
| `npm run typecheck` | `tsc --noEmit` | Runs TypeScript compiler checks without emitting output files. |
| `npm run preview` | `vite preview` | Serves the production build from `dist/` locally for verification. |

---

## Environment & Tooling Configuration

- **Environment Variables:** No `.env` file or API keys are required to run the frontend locally. `import.meta.env.DEV` is used only for `i18next` `saveMissing` in development mode (`src/i18n/i18n.ts`). `.env` and `*.local` are ignored via `.gitignore`.
- **Vite (`vite.config.js`):** Configured with `@vitejs/plugin-react` and `@tailwindcss/vite` (Tailwind CSS v4).
- **TypeScript (`tsconfig.json`):** Strict mode enabled (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`) targeting `ES2022` with `react-jsx` and `bundler` module resolution.
- **ESLint (`eslint.config.js`):** ESLint flat config covering `**/*.{ts,tsx}` with `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, and `eslint-plugin-react-refresh` (`dist/` is ignored).
- **Deployment Routing (`vercel.json`):** Rewrites all routes (`/(.*)`) to `/` to support React Router client-side navigation.
- **Fonts:** `index.html` loads `Inter` and `Anek Bangla` from Google Fonts when online.

---

## Project Structure

```text
notunayon/
├── public/                 # Static assets (favicon.svg, icons.svg, product images)
├── src/
│   ├── assets/             # Bundled static assets
│   ├── components/
│   │   ├── block/          # Layout and feature blocks (Navbar, Footer, SupplyMap, ListingCard, etc.)
│   │   ├── dashboard/      # Seller, buyer, and admin dashboard components
│   │   └── ui/             # Reusable UI primitives (Button, Modal, FormFields, etc.)
│   ├── context/            # Application state provider and hooks
│   ├── data/               # Mock marketplace data
│   ├── i18n/               # i18next configuration, DOM observer, and en/bn locale JSON files
│   ├── pages/              # Route page components (Home, Marketplace, Dashboards, etc.)
│   ├── theme/              # Light/dark theme state and helpers
│   ├── types/              # Shared TypeScript definitions
│   ├── utils/              # Marketplace and matching utilities
│   ├── App.tsx             # Route definitions and AppProvider wrapper
│   ├── index.css           # Global styles and Tailwind CSS entry
│   └── main.tsx            # Application entry point
├── eslint.config.js
├── index.html
├── package.json
├── tsconfig.json
├── vercel.json
└── vite.config.js
```

---

## Verification Before Committing

Run the project checks to make sure types, lint rules, and the production bundle all pass:

```bash
npm run typecheck && npm run lint && npm run build
```
