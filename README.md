# CP & DSA Arena — Zero-Cost GitHub + Vercel Leaderboard

A zero-database, zero-verification Competitive Programming & DSA leaderboard built with **Next.js 15 (App Router, TypeScript, Tailwind CSS)**, **Three.js 3D WebGL telemetry**, **Zod validation**, **GitHub REST API backend**, **GitHub Actions** automation, and **Vercel** hosting.

All daily, weekly (Mon–Sun), monthly, streak, POTD, diminishing-return, and daily bonus-cap windows are anchored strictly to **IST (`Asia/Kolkata`, UTC+05:30)**.

---

## Backend Architecture (Zero-Database, Zero-Verification)

Anyone can click **Add Your ID** (or press `J`), enter their Name, Year, and Codeforces / LeetCode handle with **zero verification**, and appear live on the leaderboard in 1–3 seconds.

### API Endpoints
- `GET /api/leaderboard` — Live leaderboard payload + active storage mode (`github` or `local`)
- `GET /api/members` — List all registered members
- `POST /api/members` — Add a new member with **no verification** + immediate live CF/LC sync
- `PATCH /api/members/[id]` — Edit a member's name, year, or handles + immediate live re-sync
- `DELETE /api/members/[id]` — Remove a member and recompute rankings
- `POST /api/sync` — Live sync all members (or `{ "memberId": "..." }` for a single member)
- `POST /api/potd` — Update today's Problem of the Day (`data/potd.json`)

### Dual Storage Driver (`src/lib/backend/storage.ts`)
- **Local Mode (default in dev)**: Reads and atomically writes `data/*.json` directly on disk.
- **GitHub Mode (Vercel zero-cost production)**: When `GITHUB_TOKEN`, `GITHUB_OWNER`, and `GITHUB_REPO` are set in Vercel Environment Variables, every member join, handle edit, or live sync commits all updated `data/*.json` files in a **single atomic Git commit** directly to your GitHub repo!

---

## Connecting to GitHub + Vercel (3-Minute Zero-Cost Setup)

1. **Push this repo to GitHub** (e.g. `your-username/cp-leaderboard`).
2. **Create a Fine-Grained GitHub Personal Access Token**:
   - GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token.
   - Repository access: **Only select repositories** → pick your `cp-leaderboard` repo.
   - Repository permissions: **Contents → Read and write**.
3. **Import into Vercel** ([vercel.com/new](https://vercel.com/new)):
   - Add these 4 Environment Variables (see `.env.example`):
     - `GITHUB_TOKEN` = your fine-grained token
     - `GITHUB_OWNER` = your GitHub username
     - `GITHUB_REPO` = your repo name
     - `GITHUB_BRANCH` = `main`
   - Click **Deploy**.
4. **Enable GitHub Actions auto-sync**:
   - In your GitHub repo → **Settings → Actions → General → Workflow permissions** → choose **Read and write permissions** → Save.
   - `.github/workflows/sync-stats.yml` automatically syncs every 3 hours and at 10:00 PM IST.

---

## Local Quick Start

```bash
npm install
npm run sync      # Syncs Codeforces + LeetCode stats into data/*.json
npm run dev       # Starts app + live API backend at http://localhost:3000
npm run typecheck # TypeScript check
npm run build     # Production build verification
```
