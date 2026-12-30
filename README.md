# Qinglong Cards

**Vibed Solana Hackathon entry** (Cards track, White-label Cards API; build/submit/vote by 2027-01-07).

**Live demo:** https://qinglongghw.github.io/qinglong-cards/ (sandbox flow, zero real money)

## What it is
A white-label virtual-card product for Solana communities: a community operator issues
online-shopping cards for members, tops them up in USDC, and tracks purchases and
verification codes through signed webhooks — all under their own brand, with their own
top-up fee (0–3%) set in the Vibed partner panel.

Built on the **Vibed Cards API** (https://vibed.cards/developers/docs):
- `POST /cards` — issue an `online` card (no phone number needed, Apple/Google Pay not required)
- `POST /cards/{id}/topup` — load USD onto the card from the API balance
- `GET /pricing` — live prices, shown in the UI (online card $10.05 to issue at time of writing)
- Webhooks `card.issued` / `card.transaction` / `card.otp` / `topup.completed`,
  verified with the `X-Vibed-Signature` HMAC-SHA256 header

## Safety / zero-cost design
- The API key lives **only on the server** (`VIBED_API_KEY`); the browser never sees it.
- Every POST sends an `Idempotency-Key`.
- Without an API key the app runs in **sandbox mode**: the full issue → top-up → webhook
  flow works with mock cards and zero real money. Add a sandbox/live key to go real.
- No token is issued by this project and no real card is charged in sandbox mode.

## Run it
```bash
node test/vibed.test.mjs     # ALL TESTS PASSED
node src/server.js           # http://localhost:8787
# live/sandbox key: VIBED_API_KEY=... VIBED_WEBHOOK_SECRET=... node src/server.js
```
No dependencies (Node 18+).

## Roadmap
Member dashboard with card details + transactions, Telegram bot front-end,
per-community fee settings, Solana Pay checkout for top-ups.
