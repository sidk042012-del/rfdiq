import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;

const BLOCKED_PREFIXES = [
  "/supabase",
  "/node_modules",
  "/.git",
];
const BLOCKED_FILES = new Set([
  "/server.js",
  "/package.json",
  "/package-lock.json",
  "/metadata.json",
  "/wrangler.jsonc",
  "/tabroom-worker.js",
  "/.assetsignore",
  "/.env",
  "/.env.example",
]);

app.use((req, res, next) => {
  const reqPath = req.path.toLowerCase();
  if (
    reqPath.startsWith("/.") ||
    BLOCKED_FILES.has(reqPath) ||
    BLOCKED_PREFIXES.some((prefix) => reqPath === prefix || reqPath.startsWith(prefix + "/"))
  ) {
    return res.status(404).end();
  }
  next();
});

app.use(express.static(__dirname, { dotfiles: "deny", index: "index.html" }));

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Offflow server running at http://0.0.0.0:${PORT}`);
});
