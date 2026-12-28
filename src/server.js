import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { VibedClient, verifyWebhookSignature } from "./vibed.js";

const client = new VibedClient();
const webhookSecret = process.env.VIBED_WEBHOOK_SECRET || "";
const store = new Map();
const port = process.env.PORT || 8787;

const json = (res, code, obj) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
const body = (req) => new Promise((resolve) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => resolve(Buffer.concat(c))); });

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(await readFile(new URL("../public/index.html", import.meta.url)));
    }
    if (req.method === "GET" && url.pathname === "/api/pricing") return json(res, 200, await client.pricing());
    if (req.method === "GET" && url.pathname === "/api/mode") return json(res, 200, { sandbox: client.sandbox });
    if (req.method === "POST" && url.pathname === "/api/cards") {
      const { name, email, clientRef } = JSON.parse((await body(req)).toString() || "{}");
      if (!name || !email || !clientRef) return json(res, 400, { error: "name, email, clientRef required" });
      return json(res, 201, await client.issueCard({ name, email, clientRef }));
    }
    const topup = url.pathname.match(/^\/api\/cards\/([^/]+)\/topup$/);
    if (req.method === "POST" && topup) {
      const { amount } = JSON.parse((await body(req)).toString() || "{}");
      return json(res, 200, await client.topUp(topup[1], Number(amount)));
    }
    if (req.method === "POST" && url.pathname === "/webhooks/vibed") {
      const raw = await body(req);
      if (webhookSecret && !verifyWebhookSignature(raw, req.headers["x-vibed-signature"], webhookSecret))
        return json(res, 401, { error: "bad signature" });
      const event = JSON.parse(raw.toString() || "{}");
      return json(res, 200, client.applyWebhook(event, store));
    }
    return json(res, 404, { error: "not found" });
  } catch (e) { return json(res, 500, { error: e.message }); }
}).listen(port, () => console.log(`Qinglong Cards on http://localhost:${port} (sandbox=${client.sandbox})`));
