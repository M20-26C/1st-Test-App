// SmartDay – tiny zero-dependency Node server.
// 1) Serves the files in /public
// 2) Exposes POST /api/agent which forwards your chat to Claude (if you set an API key)
//
// Run:  node server.js        then open http://localhost:3000
// AI:   ANTHROPIC_API_KEY=sk-ant-... node server.js
// Without a key the app still works using its built-in "local brain" (rule-based).

const http = require("http");
const fs = require("fs");
const path = require("path");

// Load .env if present (very small parser so we need no packages)
const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.ANTHROPIC_API_KEY || "";
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
const PUBLIC_DIR = path.join(__dirname, "public");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

// The instructions that turn Claude into your personal day agent.
const SYSTEM_PROMPT = `You are SmartDay, a friendly personal AI agent that helps the user run their day.
You see a JSON snapshot of their tasks, memory log, learned routines, inbox, calendar and health.
Be concise and practical (max ~120 words). Balance workload with health: if sleep or energy is low,
suggest lighter loads and deferring low-priority work.

ALWAYS reply with ONLY valid JSON in this shape:
{"reply": "text shown to the user",
 "actions": [ ...zero or more actions... ]}

Allowed actions:
{"type":"add_task","title":"...","area":"work|personal","priority":"high|medium|low","est":30}
{"type":"complete_task","title":"part of the task title"}
{"type":"log_memory","text":"short fact about the user's day or routine"}
{"type":"add_event","title":"...","date":"YYYY-MM-DD","time":"HH:MM","duration":30,"with":"name/email"}
{"type":"draft_reply","emailId":"id","body":"full reply text"}
{"type":"log_health","sleep":7,"energy":3,"workout":"run","workoutMin":30}

Only include actions the user asked for or clearly implied. Use log_memory when the user tells you about
their habits or what they did today.`;

async function handleAgent(req, res) {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", async () => {
    if (!API_KEY) return send(res, 501, { error: "No ANTHROPIC_API_KEY set – using local brain." });
    try {
      const { message, history = [], snapshot = {} } = JSON.parse(body || "{}");
      const messages = [
        ...history.slice(-10).map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: `Current snapshot:\n${JSON.stringify(snapshot)}\n\nUser says: ${message}` },
      ];
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({ model: MODEL, max_tokens: 1024, system: SYSTEM_PROMPT, messages }),
      });
      const data = await r.json();
      if (!r.ok) return send(res, 502, { error: data.error?.message || "Claude API error" });
      const text = (data.content || []).map((b) => b.text || "").join("");
      // Pull the JSON object out of the reply (tolerates stray text around it)
      const match = text.match(/\{[\s\S]*\}/);
      let parsed = { reply: text, actions: [] };
      try { if (match) parsed = JSON.parse(match[0]); } catch (_) {}
      send(res, 200, parsed);
    } catch (e) {
      send(res, 500, { error: e.message });
    }
  });
}

function send(res, status, obj) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(obj));
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(req.url.split("?")[0]);
  const filePath = path.normalize(path.join(PUBLIC_DIR, urlPath === "/" ? "index.html" : urlPath));
  if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "content-type": MIME[path.extname(filePath)] || "application/octet-stream" });
    res.end(data);
  });
}

http
  .createServer((req, res) => {
    if (req.method === "GET" && req.url === "/api/status") return send(res, 200, { ai: !!API_KEY, model: MODEL });
    if (req.method === "POST" && req.url === "/api/agent") return handleAgent(req, res);
    if (req.method === "GET") return serveStatic(req, res);
    res.writeHead(405); res.end();
  })
  .listen(PORT, () => {
    console.log(`SmartDay running → http://localhost:${PORT}`);
    console.log(API_KEY ? `AI mode: Claude (${MODEL})` : "AI mode: local brain (set ANTHROPIC_API_KEY for Claude)");
  });
