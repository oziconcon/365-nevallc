# CLAUDE.md — Project Instructions

> This file is read automatically by Claude Code at the start of every session.

## Project Info

- **Project name:** 365-nevallc — "Lisans Takip" (Microsoft 365 license expiry tracker)
- **Live URL:** https://365.nevallc.com
- **What it is:** Private internal PWA for one owner. NOT a public marketing site. Tracks tenant license expiry dates; a Telegram report is sent 3× a day when something expires within 10 days.
- **Stack (GitHub + Telegram, with cron-job.org only as the clock):**
  - App: static `public/` (single `index.html` with inline CSS + vanilla JS, `sw.js`, `manifest.json`, icons) → **GitHub Pages** via `.github/workflows/pages.yml`
  - Data: `licenses.json` in the **private** repo `oziconcon/365-nevallc-data`, read/written by the app through the GitHub Contents API
  - Scheduler: **cron-job.org** calls the GitHub API (`workflow_dispatch`, body `{"ref":"main"}`) at 09:00, 13:00, 18:00 TR → **GitHub Actions** in the data repo (`.github/workflows/check-licenses.yml`) runs `scripts/check-licenses.js`. No GitHub `schedule:` trigger on purpose (see Known limitations)
  - Notifications: Telegram Bot API only (Web Push was removed on purpose)
- **Languages:** TR only (UI text, Telegram messages).
- **Deploy:** `git push` to `main` → Pages workflow publishes `public/`. No build step.
- **Repos:** `github.com/oziconcon/365-nevallc` (app, public) · `github.com/oziconcon/365-nevallc-data` (data + cron, private)
- **Owner preference:** no paid/traditional hosting, no extra platforms. Keep everything on GitHub (+ Telegram); cron-job.org was accepted only as the trigger clock.

## Architecture map (keep updated)

| File | Role |
|---|---|
| `public/index.html` | Whole app. Login = fine-grained GitHub token (Contents read/write on the data repo only), stored in `localStorage` (`gh_token`). Loads/saves `licenses.json` with `sha`-based optimistic locking (409/422 → reload). |
| `public/vault.json` | Passkey login vault (public, fully encrypted). `{v:1, iv, data, tokenWrap:{iv,data}, passkeys:[{id, iv, wrapped, created}]}` (one fixed PRF input `PRF_SALT` for all passkeys). Token is encrypted with a random DEK; each passkey wraps the DEK via its WebAuthn **PRF** output (HKDF → AES-GCM, AAD `v1|<credId>`); `tokenWrap` wraps the DEK with a key derived from the token so a token-logged-in device can add a passkey without dropping others. The app never writes it: it shows the new JSON, the owner pastes it to Claude, Claude commits it. |
| `public/sw.js` | Network-first cache for same-origin GETs only; never touches `api.github.com`. `CACHE_NAME = 'lisans-takip-vN'`. |
| `public/manifest.json` | PWA manifest (name "Lisans Takip", theme `#16213e`, bg `#1a1a2e`). |
| `.github/workflows/pages.yml` | Deploys `public/` to GitHub Pages on push. Custom domain is set in repo Pages settings (not a CNAME file). |
| data repo `licenses.json` | `{ "licenses": [ ... ] }`, sorted by `expiry_date`. Each app edit = one commit ("Lisans eklendi/düzenlendi/silindi: X"). |
| data repo `scripts/check-licenses.js` | Node 20, no deps. Computes "today" in `Europe/Istanbul`, sends one Telegram message. Exits 1 on failure (GitHub emails the owner). Manual run with the `test` input (`FORCE_REPORT=true`) sends a connection-test message even when nothing is due. |

### Data model (`licenses.json`)
`id` (int, max+1), `tenant_name`, `license_type`, `expiry_date` (`YYYY-MM-DD`), `snoozed_until` (`YYYY-MM-DD` or null), `notes` (or null), `created_at` (ISO).

### Business rules
- Day count = whole calendar days between today and `expiry_date` (`Math.round` on midnight dates, DST-safe). Same result in app and script.
- Telegram window: 0–10 days, snoozed (`snoozed_until >= today`) skipped, expired (< 0) NOT reported. Levels: 🔴 0–3, 🟠 4–6, 🟡 7–10.
- UI card colors: red ≤ 3 (incl. expired), orange ≤ 10, green > 10.
- Snooze is set in the edit modal ("Ertele" date).
- Changing thresholds → update both `public/index.html` and data repo `scripts/check-licenses.js`.

### Secrets
- Data repo Actions secrets: `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID`.
- The cron-job.org job sends its own fine-grained token (meant to be data repo only, Actions read/write only) in its `Authorization` header. It is separate from the app token.
- The app repo is public: it must contain **no** secrets, tokens, passwords or customer data. Customer data lives only in the private data repo.
- Git history of the app repo still contains old Supabase/VAPID keys and the old password. All are dead: Supabase project, Netlify site and the old cron-job.org job were deleted on 2026-12-06.

### Login
- Primary: "🔑 Parmak izi ile giriş" (passkey + PRF). Enrol from inside the app with "🔑 Parmak izi" → copy JSON → commit as `public/vault.json` (validate `v === 1` and shape before committing; never edit entries by hand).
- Fallback: paste the token ("Token ile giriş"). Must always remain available.
- The owner's app token is set to **no expiration**. Replacement is only needed if it is revoked/regenerated (e.g. lost device, leak): passkey login → app says token invalid → paste new token → app outputs a new vault (same passkeys) → commit it.
- Passkeys are bound to `365.nevallc.com` (rpId = hostname). Changing the domain invalidates all passkeys.
- Support: Android/Chrome with Google Password Manager, iOS/macOS 18+. Windows Hello mostly lacks PRF (use phone QR). iCloud and Google passkeys are separate → enrol once per ecosystem.

### Known limitations
1. GitHub's own `schedule:` proved unreliable here (2026-12-06: runs hours late, one at 01:15 TR; 2026-12-07: morning and noon runs had not started by 13:57 TR) → replaced by cron-job.org. If reports stop: check the cron-job.org job history (expect HTTP 204; 401 = token/header problem), then the Actions runs.
2. App token has no expiration. If it is ever revoked, the app shows "Anahtar geçersiz veya süresi dolmuş" → owner creates a new token (see Login).
3. Two devices editing at the same moment → second save gets a conflict message and must retry.
4. `actions/deploy-pages` sometimes fails with "Deployment failed, try again later" (seen twice on 2026-12-06): just `gh run rerun <id>`.

## Role: Orchestrator

You are the orchestrator. Plan, decompose, synthesize — don't do volume work yourself.

- Before non-trivial work, show a short plan first.
- Route work by type:
  - **Reasoning-heavy** (auth/token model, data format changes, Actions scheduling, GitHub API edge cases, SW caching) → `deep-reasoner`.
  - **Mechanical** (UI text, CSS tweaks, adding a field end-to-end, repetitive edits) → `fast-worker`.
  - **Pre-delivery checks** → `web-reviewer` before declaring done.
- High-stakes decisions (data format change, deleting data, repo visibility, token model) → run `deep-reasoner` twice with different framings and merge.
- Small project: reading files yourself is fine; delegate when the work is substantial.

## Working Style (owner's standing preferences)

- Edit files in place in the repo. List every changed file with its path when summarizing.
- If the owner asks for files to paste manually, deliver them **complete**, never fragments.
- Summaries in **Turkish**; code and comments in English; UI strings in Turkish.
- Commit/push only when the owner asks. Commit messages in Turkish, short (match history style).
- No build step, no bundler, no framework, no npm dependencies, no CDN libraries without asking.

## Standards for this project

### Frontend (`public/`)
- `lang="tr"`, charset, viewport, `theme-color`, manifest link, `robots: noindex, nofollow` stay present.
- Mobile-first (installed PWA on a phone). Check 360px and 768px; container max-width 900px.
- Touch targets ≥ 44px; visible focus states; real `<button>`/`<form>` elements; labels on inputs.
- Escape every value from `licenses.json` before inserting into HTML (`escapeHtml`).
- No inline event handlers; use `addEventListener`. No `console.log`.
- Colors via the CSS custom properties in `:root`.
- **Whenever `index.html` or `sw.js` changes, bump `CACHE_NAME` in `sw.js`.**

### Data repo script / workflows
- Node built-ins only (`fetch`, `fs`, `Intl`). Secrets from `process.env`.
- Telegram `parse_mode: 'HTML'` → escape `& < >` in user text.
- Keep `workflow_dispatch` on every workflow so it can be run by hand.

### SEO
- Not applicable: private app. Do NOT add sitemap, OG, JSON-LD, hreflang.

## Safety Rails

- Never edit or delete files outside the project folder (the data repo is edited via its own clone or the GitHub API, only when asked).
- **Never print, log, commit, or paste secrets** (GitHub tokens, Telegram token) anywhere. Refer to them by name.
- Never commit customer data (tenant names etc.) to the public app repo.
- `licenses.json` is live data: no test entries, no bulk rewrites, no deletions without explicit approval.
- Don't trigger the Telegram workflow to test without asking (it pings the owner).
- This machine has a global `post-commit` hook (`/root/.git-hooks`) that auto-pushes: a commit is a push.
- Don't change repo visibility, Pages settings, or secrets without asking.

## Definition of Done

1. All changed files listed with paths (complete files if the owner will paste them manually).
2. `web-reviewer` has checked the result (or explain why skipped).
3. `CACHE_NAME` bumped if frontend changed.
4. Short Turkish summary: what changed, what to push, any GitHub setting/secret the owner must change.
