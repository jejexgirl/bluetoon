// Reads what can be read about non-YouTube videos (Google Drive, Vimeo) on the server / in GitHub Actions:
// the title and a cover image. Only fixed hosts are contacted, only with validated ids, and every image is
// checked by its first bytes before it is kept. Failures are normal (private files, blocked requests): the
// dashboard then lets you type the title and upload a cover by hand.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const MAX_TEXT = 2 * 1024 * 1024, MAX_IMG = 4 * 1024 * 1024;
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const okImageHost = (h) => h === "drive.google.com" || h === "i.vimeocdn.com" || h.endsWith(".googleusercontent.com") || h === "lh3.google.com";

export function createMedia({ fetchImpl = globalThis.fetch } = {}) {
  async function get(url, { max = MAX_TEXT, binary = false } = {}) {
    const res = await fetchImpl(url, { headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" }, signal: AbortSignal.timeout(12000), redirect: "follow" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (Number(res.headers.get("content-length") || 0) > max) throw new Error("response too large");
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > max) throw new Error("response too large");
    return { buf, text: binary ? "" : buf.toString("utf8"), url: res.url || url };
  }
  const image = async (url) => {
    const r = await get(url, { max: MAX_IMG, binary: true });
    if (!okImageHost(new URL(r.url).hostname)) throw new Error("image came from an unexpected host");
    return r.buf;
  };

  // Public Drive file: title from the file page, cover from Drive's own thumbnail service.
  async function drive(id) {
    const out = {};
    try {
      const { text } = await get(`https://drive.google.com/file/d/${encodeURIComponent(id)}/view`);
      const t = /<title>([^<]{1,300})<\/title>/i.exec(text);
      if (t) { const name = decode(t[1]).replace(/\s*-\s*Google Drive\s*$/i, "").replace(/\.(mp4|mov|m4v|webm|mkv)$/i, "").trim(); if (name && !/^sign in/i.test(name)) out.title = name; }
    } catch { /* title stays empty */ }
    try { out.cover = await image(`https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1280`); } catch { /* upload one by hand */ }
    return out;
  }

  // Vimeo: oEmbed gives title, duration and thumbnail (works for public and unlisted links).
  async function vimeo(ref) {
    const out = {};
    const { text } = await get(`https://vimeo.com/api/oembed.json?width=1280&url=${encodeURIComponent("https://vimeo.com/" + ref)}`);
    const j = JSON.parse(text);
    if (typeof j.title === "string") out.title = j.title.slice(0, 200);
    if (Number.isFinite(j.duration)) out.duration = j.duration;
    if (typeof j.thumbnail_url === "string") {
      try { const u = new URL(j.thumbnail_url.replace(/_\d+x\d+/, "_1280")); if (u.hostname === "i.vimeocdn.com") out.cover = await image(u.href); } catch { /* cover optional */ }
    }
    return out;
  }

  async function info(source, ref) {
    if (source === "drive") return drive(ref);
    if (source === "vimeo") return vimeo(ref);
    return {}; // direct files: the site shows a frame of the video itself
  }
  return { info };
}
