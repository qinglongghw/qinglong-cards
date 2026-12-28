// Qinglong Cards — white-label virtual cards for Solana communities,
// built on the Vibed Cards API (https://vibed.cards/developers/docs).
// Server-only: the API key never reaches the browser.
// Without VIBED_API_KEY the app runs in sandbox/mock mode so the full
// flow (issue -> top up -> webhook) can be demoed with zero real money.
import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";

export const VIBED_BASE = "https://vibed.cards/api/v1";

export function verifyWebhookSignature(rawBody, signatureHex, secret) {
  if (!signatureHex || !secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(String(signatureHex));
  return a.length === b.length && timingSafeEqual(a, b);
}

export class VibedClient {
  constructor({ apiKey = process.env.VIBED_API_KEY || "", fetchFn = fetch } = {}) {
    this.apiKey = apiKey;
    this.fetchFn = fetchFn;
    this.sandbox = !apiKey;
    this.mockCards = new Map();
  }
  async pricing() {
    const res = await this.fetchFn(`${VIBED_BASE}/pricing`);
    if (!res.ok) throw new Error(`pricing ${res.status}`);
    return res.json();
  }
  async #post(path, body) {
    const res = await this.fetchFn(`${VIBED_BASE}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
        "Idempotency-Key": randomUUID(),
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Vibed ${path} ${res.status}: ${JSON.stringify(data).slice(0, 200)}`);
    return data;
  }
  /** Issue an online-shopping card (no phone number needed) for one of our users. */
  async issueCard({ name, email, clientRef }) {
    if (this.sandbox) {
      const card = { id: `sandbox_${randomUUID().slice(0, 8)}`, name, email, client_ref: clientRef,
        type: "online", status: "active", last4: "4242", balance_usd: 0, sandbox: true };
      this.mockCards.set(card.id, card);
      return card;
    }
    return this.#post("/cards", { name, email, client_ref: clientRef, type: "online" });
  }
  async topUp(cardId, amountUsd) {
    if (!(amountUsd >= 5)) throw new Error("online card top-up minimum is 5 USD");
    if (this.sandbox) {
      const card = this.mockCards.get(cardId);
      if (!card) throw new Error("unknown sandbox card");
      card.balance_usd += amountUsd;
      return { status: "completed", sandbox: true, card_id: cardId, balance_usd: card.balance_usd };
    }
    return this.#post(`/cards/${cardId}/topup`, { amount: amountUsd });
  }
  /** Apply a verified Vibed webhook event to local state. */
  applyWebhook(event, store) {
    const cardId = event?.data?.card_id || event?.card_id;
    if (!cardId) return { applied: false, reason: "no card_id" };
    const entry = store.get(cardId) || { card_id: cardId, events: [] };
    entry.events.push({ type: event.type, at: new Date().toISOString() });
    if (event.type === "topup.completed") entry.last_topup = event.data?.amount_usd ?? null;
    if (event.type === "card.transaction") entry.last_transaction = event.data ?? null;
    store.set(cardId, entry);
    return { applied: true, card_id: cardId, type: event.type };
  }
}
