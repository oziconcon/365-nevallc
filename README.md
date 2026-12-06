# 365-nevallc — Lisans Takip

Private PWA for tracking Microsoft 365 license expiry dates — https://365.nevallc.com

- `public/` — the app (single `index.html`), deployed to GitHub Pages by `.github/workflows/pages.yml`.
- Data and the daily Telegram report live in the private repo `365-nevallc-data`.
- Login uses a fine-grained GitHub token with *Contents: read/write* access to that repo only.

See `CLAUDE.md` for architecture and rules.
