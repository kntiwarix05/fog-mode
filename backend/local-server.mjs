// Local stand-in for API Gateway, for development only. It runs the same Lambda handler.
// Usage: npm run api:local   (listens on http://localhost:3001)
import http from "node:http";
import { handler } from "./handler.mjs";

const PORT = Number(process.env.PORT || 3001);
const ALLOWED_ORIGIN = process.env.LOCAL_ALLOWED_ORIGIN || "http://localhost:5173";

const server = http.createServer(async (req, res) => {
  const cors = {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  if (req.method === "OPTIONS") {
    res.writeHead(204, cors).end();
    return;
  }
  if (req.method !== "POST" || req.url !== "/connection") {
    res.writeHead(404, { ...cors, "Content-Type": "application/json" }).end(JSON.stringify({ error: "Not found" }));
    return;
  }

  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const out = await handler({ body: Buffer.concat(chunks).toString("utf8"), isBase64Encoded: false });
  res.writeHead(out.statusCode, { ...cors, ...out.headers }).end(out.body);
});

server.listen(PORT, () => console.log(`Fog Mode local API on http://localhost:${PORT}/connection`));
