# Portfolio site — Ümit Altınöz

Static 4-page portfolio: `index.html`, `work.html`, `about.html`, `contact.html` + `styles.css`, `script.js`, `assets/`.
Stack: plain HTML/CSS/JS; hosting: **GitHub Pages**; contact form endpoint: **Cloudflare Worker** (`worker/contact-worker.js`).

## 1) Deploy to GitHub Pages

Option A — user site repo:
1. Create a public GitHub repo named `umitaltinozzz.github.io` under `umitaltinozzz`.
2. Copy the contents of this `portfolio-site/` folder to the repo root (keep `index.html` at root).
3. Push to `main`. GitHub Pages serves it automatically at `https://umitaltinozzz.github.io/`.
4. Open the URL on your phone, logged out, to confirm.

Option B — project repo: push these files to any repo, then Settings → Pages → Deploy from branch `main` / root.

## 2) Contact form Worker

```bash
cd worker
npx wrangler deploy
npx wrangler secret put WEBHOOK_URL      # Discord/Slack incoming webhook URL (easiest)
# optional email delivery: npx wrangler secret put RESEND_API_KEY + TO_EMAIL
```

After deploy, copy the Worker URL (ends with `/contact`) into:
- `script.js` → `window.CONTACT_ENDPOINT = "https://<worker>.workers.dev/contact";`
- `contact.html` → `<form ... data-endpoint="https://<worker>.workers.dev/contact">`

Push the site again. Submit a real test message; confirm it arrives in Discord (or email) — screenshot that as the assignment evidence.

## 3) Files / notes

- `assets/logo.svg` — ÜA monogram from the identity kit
- `assets/secmon-demo.gif` — recorded with sample data, not a real scan
- `assets/elphisia-home.png`, `assets/elphisia-roles.png` — real dashboard screenshots
- No CV file/link, no About photo, no booking link (per Ümit's preference); primary CTA is `mailto:umitaltinozz@gmail.com`.
