import assert from "node:assert";
import { createHmac } from "node:crypto";
import { VibedClient, verifyWebhookSignature } from "../src/vibed.js";

// webhook signature
const secret = "test-secret";
const raw = Buffer.from(JSON.stringify({ type: "topup.completed", data: { card_id: "c1", amount_usd: 10 } }));
const sig = createHmac("sha256", secret).update(raw).digest("hex");
assert.equal(verifyWebhookSignature(raw, sig, secret), true);
assert.equal(verifyWebhookSignature(raw, "deadbeef", secret), false);
assert.equal(verifyWebhookSignature(raw, sig, "wrong"), false);

// sandbox flow: issue -> top up -> webhook
const client = new VibedClient({ apiKey: "" });
assert.equal(client.sandbox, true);
const card = await client.issueCard({ name: "Qing Long", email: "a@b.c", clientRef: "member-001" });
assert.equal(card.status, "active");
assert.equal(card.type, "online");
const topped = await client.topUp(card.id, 10);
assert.equal(topped.balance_usd, 10);
await assert.rejects(() => client.topUp(card.id, 1), /minimum/);

const store = new Map();
const applied = client.applyWebhook({ type: "topup.completed", data: { card_id: card.id, amount_usd: 10 } }, store);
assert.equal(applied.applied, true);
assert.equal(store.get(card.id).last_topup, 10);

// live pricing shape (mocked fetch, same shape as GET /api/v1/pricing)
const priced = new VibedClient({ apiKey: "x", fetchFn: async () => ({ ok: true, json: async () => ({ card_issue_usd: 20.1 }) }) });
assert.equal((await priced.pricing()).card_issue_usd, 20.1);

console.log("ALL TESTS PASSED");
