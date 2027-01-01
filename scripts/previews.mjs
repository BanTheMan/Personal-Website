/* ==========================================================================
   PREVIEWS.MJS: a link preview for every published post
   LinkedIn, chat apps and some search engines read a page without running its
   code, so on blog.html?p=… they can't see which post it is. This makes
   p/post-name/index.html for each post: blog.html with the post's own title,
   summary and picture written in, plus sitemap.xml for search engines.
   .github/workflows/previews.yml runs it. You never need to edit p/ by hand.

   node scripts/previews.mjs          make the previews (needs Google Chrome for the pictures)
   node scripts/previews.mjs --site   redraw assets/card.png, the picture for the other pages
   ========================================================================== */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";

const root = join(import.meta.dirname, ".."), read = f => readFileSync(join(root, f), "utf8");
// The site's own files, so settings, summaries and colours match what visitors see.
const box = vm.createContext({ window: {}, URL, console });
for (const f of ["assets/config.js", "assets/content.js", "assets/blogcore.js"]) vm.runInContext(read(f), box, { filename: f });
const { NOOK: N, NOOK_CONFIG: cfg, Blog } = box.window, esc = Blog.esc;
const site = N.siteUrl, tmp = mkdtempSync(join(tmpdir(), "nook-"));
process.on("exit", () => rmSync(tmp, { recursive: true, force: true }));

/* ---------- The picture: the title on a sticky note, 1200 × 630 ---------- */
function cardHtml({ title, sub, color, image }) {
  const size = title.length > 90 ? 44 : title.length > 50 ? 54 : 68;
  return `<!DOCTYPE html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=DotGothic16&family=Silkscreen:wght@700&family=VT323&display=block" rel="stylesheet">
<style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;background:repeating-linear-gradient(90deg,#f4e2bd 0 60px,#ecd3a4 60px 68px);color:#2b1d14}
.board{position:absolute;inset:36px;display:flex;gap:44px;align-items:center;padding:44px 48px;background:#3f6b4e;border:20px solid #9a6537;outline:8px solid #2b1d14}
.note{flex:1;min-width:0;height:400px;display:flex;flex-direction:column;padding:38px 40px 28px;background:${color};transform:rotate(-1.2deg);box-shadow:12px 12px 0 rgba(0,0,0,.28)}
.note b{flex:1;overflow:hidden;font:700 ${size}px/1.16 DotGothic16,monospace;overflow-wrap:anywhere}
.note span{font:36px/1.1 VT323,monospace}
img{width:420px;height:360px;object-fit:cover;border:10px solid #fff8ea;transform:rotate(1.6deg);box-shadow:12px 12px 0 rgba(0,0,0,.28)}</style>
<div class="board"><div class="note"><b>${esc(title)}</b><span>${esc(sub)}</span></div>${image ? `<img src="${esc(image)}" alt="" onerror="this.remove()">` : ""}</div>`;
}
function draw(html, file) {
  const page = join(tmp, "card.html"), shot = join(tmp, "card.png");
  writeFileSync(page, html); rmSync(shot, { force: true });
  execFileSync(process.env.CHROME || "google-chrome", ["--headless", "--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1200,630",
    "--virtual-time-budget=15000", "--user-data-dir=" + join(tmp, "chrome"), "--screenshot=" + shot, "file://" + page], { stdio: "ignore", timeout: 60000 });
  writeFileSync(file, readFileSync(shot));
}

if (process.argv.includes("--site")) {
  draw(cardHtml({ title: "Brandon's Nook", sub: "Videos and write-ups on ML, math and hardware", color: Blog.COLORS.yellow, image: "file://" + join(root, "assets/tv/cluster.png") }), join(root, "assets/card.png"));
  process.exit();
}

/* ---------- The published posts ---------- */
const db = (cfg.supabaseUrl || "").trim().replace(/\/+(rest\/v1\/*)?$/, ""), key = (cfg.supabaseKey || "").trim();
if (!db || !key) { console.log("The blog isn't connected to Supabase yet (assets/config.js), so there are no posts to preview."); process.exit(); }
async function rows(query) {
  // In batches, because Supabase cuts long answers short, and a post missing here would lose its preview.
  for (let all = [], size = 500; ;) {
    const r = await fetch(`${db}/rest/v1/${query}&limit=${size}&offset=${all.length}`, { headers: { apikey: key }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`Supabase answered ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const some = await r.json(); all.push(...some);
    if (some.length < size) return all;
  }
}
let posts, videos;
try {
  posts = await rows("posts?select=id,slug,title,note_color,body_md,published_at,created_at,updated_at&published=eq.true&order=published_at.desc,id");
  videos = await rows("videos?select=youtube,post_id&published=eq.true&order=published_at.desc,id");
} catch (err) {
  // A paused database shouldn't send a failure email every 15 minutes. What's already there stays.
  console.log(`::warning::Couldn't read the posts, so nothing was changed. ${err.message}`);
  process.exit();
}

/* ---------- One page each ---------- */
// Swaps one piece of blog.html, and stops if it isn't there, so a redesign can't quietly break this.
function swap(html, pattern, text) {
  if (!pattern.test(html)) throw new Error(`blog.html no longer contains ${pattern}. Update scripts/previews.mjs to match.`);
  return html.replace(pattern, () => text);
}
const blog = read("blog.html"), folder = join(root, "p");
mkdirSync(folder, { recursive: true });
for (const post of posts) {
  const { slug, title } = post, dir = join(folder, slug), url = new URL(`p/${slug}/`, site).href;
  const date = post.published_at || post.created_at, about = Blog.excerpt(post.body_md, 200) || `A post on ${N.owner}'s blog.`;
  const prose = post.body_md.replace(/```[\s\S]*?(```|$)/g, ""), video = (videos.find(v => v.post_id === post.id) || {}).youtube;
  const first = (/!\[[^\]]*\]\(\s*<?([^)\s>]+)/.exec(prose) || [])[1];
  let image = video ? `https://i.ytimg.com/vi/${video}/hqdefault.jpg` : "";
  if (first) try { image = Blog.httpUrl(new URL(first, site).href) || image; } catch {}
  const html = cardHtml({ title, sub: "Brandon's Nook", color: Blog.COLORS[post.note_color] || Blog.COLORS.yellow, image });
  // Named after what's on it: unchanged cards aren't redrawn, and changed ones get past other sites' caches.
  const card = `card-${createHash("sha256").update(html).digest("hex").slice(0, 10)}.png`;
  mkdirSync(dir, { recursive: true });
  let picture = new URL(card, url).href;
  if (!existsSync(join(dir, card))) try { draw(html, join(dir, card)); } catch (err) {
    console.log(`::warning::Couldn't draw the picture for ${slug}, so it gets the site's for now. ${err.message}`);
    picture = new URL("assets/card.png", site).href;
  }
  for (const f of readdirSync(dir)) if (f !== card && f !== "index.html") rmSync(join(dir, f));

  let page = swap(blog, /<title>[^<]*<\/title>/, `<base href="../../">\n<title>${esc(title)} · Brandon's Nook</title>`);
  page = swap(page, /<!-- Link previews[\s\S]*?<!-- \/Link previews -->/, `<!-- Made by scripts/previews.mjs from blog.html. Changes here get overwritten. -->
<meta name="nook:post" content="${esc(slug)}">
<meta name="nook:updated" content="${esc(post.updated_at)}">
<link rel="canonical" href="${esc(url)}">
<meta name="description" content="${esc(about)}">
<meta name="author" content="${esc(N.owner)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Brandon's Nook">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(about)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(picture)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="article:published_time" content="${esc(date)}">
<meta name="twitter:card" content="summary_large_image">`);
  page = swap(page, /<meta name="claude:search"[^>]*>\n/, "");
  page = swap(page, /<p class="meta">Unpinning…<\/p>/, `<article class="paper"><h1>${esc(title)}</h1><p>${esc(about)}</p></article>`);
  writeFileSync(join(dir, "index.html"), page);
}
const slugs = new Set(posts.map(p => p.slug));
for (const d of readdirSync(folder)) if (!slugs.has(d)) rmSync(join(folder, d), { recursive: true });   // unpublished, renamed or deleted

const entry = (path, when) => `  <url><loc>${esc(new URL(path, site).href)}</loc>${when ? `<lastmod>${esc(when.slice(0, 10))}</lastmod>` : ""}</url>`;
writeFileSync(join(root, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[entry(""), entry("blog.html"), entry("room.html"), ...posts.map(p => entry(`p/${p.slug}/`, p.updated_at))].join("\n")}
</urlset>
`);
console.log(`${posts.length} post${posts.length === 1 ? "" : "s"} checked.`);
