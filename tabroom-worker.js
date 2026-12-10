// Cloudflare Worker: fetches a judge's Tabroom paradigm and returns it as JSON.
// Usage: GET <worker-url>?first=Lore&last=Dulin   (or ?id=12345 for a Tabroom judge_person_id)
const BASE = "https://www.tabroom.com/index/paradigm.mhtml";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=86400"
};
const out = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: CORS });
const get = async (url) => {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (ballot-tracker)" } });
  if (!r.ok) throw new Error("Tabroom returned HTTP " + r.status);
  return r.text();
};
const clean = (h) => h
  .replace(/<(script|style|nav|header|footer)[\s\S]*?<\/\1>/gi, " ")
  .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, "\n")
  .replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'")
  .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();

export default {
  async fetch(req) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    const u = new URL(req.url);
    const first = (u.searchParams.get("first") || "").trim();
    const last = (u.searchParams.get("last") || "").trim();
    let id = (u.searchParams.get("id") || "").replace(/\D/g, "");
    if (!id && !first && !last) return out({ error: "Provide first and last, or id" }, 400);
    try {
      let html = await get(id
        ? `${BASE}?judge_person_id=${id}`
        : `${BASE}?search_first=${encodeURIComponent(first)}&search_last=${encodeURIComponent(last)}`);
      if (!id) {
        // Search results list matching judges with links containing judge_person_id
        const found = [...html.matchAll(/<a[^>]*href="[^"]*judge_person_id=(\d+)[^"]*"[^>]*>([\s\S]*?)<\/a>/gi)]
          .map(m => ({ id: m[1], name: clean(m[2]) })).filter(m => m.name);
        const uniq = [...new Map(found.map(m => [m.id, m])).values()];
        if (uniq.length > 1) {
          const exact = uniq.filter(m => m.name.toLowerCase().includes(first.toLowerCase()) && m.name.toLowerCase().includes(last.toLowerCase()));
          if (exact.length !== 1) return out({ matches: uniq.slice(0, 10) });
          id = exact[0].id;
        } else if (uniq.length === 1) id = uniq[0].id;
        if (id) html = await get(`${BASE}?judge_person_id=${id}`);
      }
      const text = clean(html).slice(0, 8000);
      return out({ id: id || null, text });
    } catch (e) {
      return out({ error: String(e.message || e) }, 502);
    }
  }
};
