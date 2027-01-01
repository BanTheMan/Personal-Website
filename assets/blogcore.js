/* ==========================================================================
   BLOGCORE.JS: one place that talks to the blog's storage.
   - LIVE mode: Supabase is configured in assets/config.js and its library loaded.
   - DEMO mode: no Supabase yet. Starts from NOOK.demoPosts, and keeps posts,
     comments and reactions in this browser only, so you can try everything out.
   Every page (index, blog, write) uses window.Blog.
   ========================================================================== */
window.Blog = (function () {
  const cfg = window.NOOK_CONFIG || {};
  const url = (cfg.supabaseUrl || "").trim().replace(/\/+(rest\/v1\/*)?$/, ""), key = (cfg.supabaseKey || cfg.supabaseAnonKey || "").trim();
  const live = !!(url && key && window.supabase && window.supabase.createClient);
  const db = live ? window.supabase.createClient(url, key) : null;
  const REACTIONS = ["👍", "❤️", "🤯", "💡", "🐜"];
  const COLORS = { yellow: "#ffe98a", pink: "#ffc4d6", blue: "#bfe3ff", green: "#c9f0b8", orange: "#ffd29a" };

  // Browser storage can be missing or blocked; never let that break the page.
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  // A random id for this browser, so one visitor can't stack the same reaction.
  function clientId() {
    let id = store.get("nook-client", null);
    if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); store.set("nook-client", id); }
    return id;
  }
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const httpUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch (e) { return ""; } };

  /* ---------- YouTube ---------- */
  const youtubeId = u => { const m = /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/.exec(String(u).trim()); return m ? m[1] : ""; };
  const player = (id, title, autoplay) => `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}${autoplay ? "?autoplay=1" : ""}" title="${esc(title || "Video")}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="lazy"></iframe>`;

  /* ---------- Math and code in posts ---------- */
  // $x^2$ in a sentence, $$…$$ for an equation of its own. Prices like "$5 to $10" stay text:
  // no space just inside the dollar signs, and no digit right after the closing one.
  const MATH_LINE = /^\$\$((?:(?!\n[ \t]*\n)[^$])+)\$\$/, MATH_WORD = /^\$(?![\s$])((?:\\[^\n]|[^\\$\n])*(?:\\[^\n]|[^\\$\s]))\$(?!\d)/;
  const mathHtml = (tex, big) => `<span class="math${big ? " big" : ""}">${esc(big ? `$$${tex}$$` : `$${tex}$`)}</span>`;
  if (window.marked) window.marked.use({ extensions: [
    { name: "mathBlock", level: "block",
      start(src) { const m = /(?:^|\n)\$\$/.exec(src); return m ? m.index + m[0].length - 2 : undefined; },
      tokenizer(src) { const m = MATH_LINE.exec(src), end = m && /^[ \t]*(?:\n+|$)/.exec(src.slice(m[0].length)); if (end) return { type: "mathBlock", raw: m[0] + end[0], tex: m[1] }; },
      renderer: t => `<p>${mathHtml(t.tex, true)}</p>\n` },
    { name: "math", level: "inline",
      start(src) { const i = src.indexOf("$"); return i < 0 ? undefined : i; },
      tokenizer(src) { const b = MATH_LINE.exec(src), m = b || MATH_WORD.exec(src); if (m) return { type: "math", raw: m[0], tex: m[1], big: !!b }; },
      renderer: t => mathHtml(t.tex, t.big) }
  ] });
  // Rewrites the math in a post's Markdown, leaving code alone (for sites with their own math format).
  function mapMath(md, fn) {
    return md.split(/(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|`[^`\n]*`)/).map((part, i) => {
      if (i % 2) return part;
      let out = "";
      while (part) {
        const b = MATH_LINE.exec(part), m = b || MATH_WORD.exec(part);
        if (m) { out += fn(m[1].trim(), !!b); part = part.slice(m[0].length); continue; }
        const skip = part[0] === "\\" ? 2 : part.startsWith("$$") ? 2 : 1; out += part.slice(0, skip); part = part.slice(skip);
      }
      return out;
    }).join("");
  }
  // Draws the math and colours the code inside an element that holds a rendered post. The two
  // libraries only load when a post needs them. If one can't load, the plain text stays.
  const CDN = "https://cdn.jsdelivr.net/npm/", loading = {};
  const script = src => loading[src] || (loading[src] = new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = CDN + src; s.onload = ok;
    s.onerror = () => { delete loading[src]; s.remove(); no(new Error("Couldn't load " + src)); }; document.head.append(s);
  }));
  function drawMath(el) {
    el.querySelectorAll(".math:not([data-done])").forEach(m => {
      const big = m.classList.contains("big"), n = big ? 2 : 1, tex = m.textContent.slice(n, -n);
      m.dataset.done = "1"; window.katex.render(tex, m, { displayMode: big, throwOnError: false });
    });
  }
  function drawCode(el) {
    el.querySelectorAll('pre code[class*="language-"]:not([data-highlighted])').forEach(c => {
      const lang = (/language-(\S+)/.exec(c.className) || [])[1];
      if (window.hljs.getLanguage(lang)) window.hljs.highlightElement(c);
    });
  }
  async function enrich(el) {
    const jobs = [];
    if (el.querySelector(".math")) {
      if (window.katex) drawMath(el);
      else {
        if (!document.getElementById("katex-css")) { const l = document.createElement("link"); l.id = "katex-css"; l.rel = "stylesheet"; l.href = CDN + "katex@0.19.6/dist/katex.min.css"; document.head.append(l); }
        jobs.push(script("katex@0.19.6/dist/katex.min.js").then(() => drawMath(el)));
      }
    }
    if (el.querySelector('pre code[class*="language-"]')) {
      if (window.hljs) drawCode(el);
      else jobs.push(script("@highlightjs/cdn-assets@11.13.0/highlight.min.js").then(() => { window.hljs.registerAliases(["cuda", "hip"], { languageName: "cpp" }); drawCode(el); }));
    }
    (await Promise.allSettled(jobs)).forEach(j => { if (j.status === "rejected") console.error(j.reason); });
  }

  /* ---------- Reading a post's text ---------- */
  // Markdown → safe HTML. Falls back to plain paragraphs if the libraries didn't load.
  // A YouTube address alone on its line becomes a player. With videos: "label" it becomes
  // a placeholder (for the preview), and with videos: "link" it stays an address (for reposts).
  function render(md, { videos = "player" } = {}) {
    const html = window.marked && window.DOMPurify ? DOMPurify.sanitize(marked.parse(md || ""))
      : (md || "").split(/\n{2,}/).filter(p => p.trim()).map(p => `<p>${esc(p)}</p>`).join("");
    const t = document.createElement("template"); t.innerHTML = html;
    t.content.querySelectorAll("p").forEach(p => {
      const id = !/\s/.test(p.textContent.trim()) && youtubeId(p.textContent);
      if (!id || videos === "link") return;
      const box = document.createElement("div"); box.className = "yt";
      box.innerHTML = videos === "player" ? player(id) : "▶ This YouTube video plays here";
      p.replaceWith(box);
    });
    return t.innerHTML;
  }
  const paragraphs = md => (md || "").split(/\n{2,}/).map(p => p.trim());
  const plain = md => md.replace(/<[^>]+>/g, "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*`]/g, "").replace(/\s+/g, " ").trim();
  // The first real paragraph as plain text. Skips headings, pictures, videos and the "sample post" line.
  function excerpt(md, max = 180) {
    const text = plain(paragraphs(md).find(p => p && !/^(#|```|\$\$|!\[|[-*] |>|\*Sample post)/.test(p) && !youtubeId(p)) || "");
    return text.length > max ? text.slice(0, max).replace(/\s\S*$/, "") + "…" : text;
  }
  const minutes = md => Math.max(1, Math.round((md || "").split(/\s+/).length / 220));

  /* ---------- Where a post lives, here and elsewhere ---------- */
  const N = window.NOOK;
  // p/post-name/ is the address to share: a copy of blog.html with the post's own title and picture
  // for link previews, made by scripts/previews.mjs. Until it exists, 404.html forwards to the post.
  const postUrl = slug => new URL(live ? `p/${encodeURIComponent(slug)}/` : "blog.html?p=" + encodeURIComponent(slug), N.siteUrl || location.href).href;
  // "https://medium.com/@me/x" → "Medium"; a site that isn't in repostSites goes by its address.
  function siteName(url) {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const known = (N.repostSites || []).find(s => host === s.host || host.endsWith("." + s.host));
    return known ? known.name : host;
  }
  const reposts = p => (Array.isArray(p.reposts) ? p.reposts : []).filter(r => r && httpUrl(r.url));
  const alsoOn = p => reposts(p).map(r => `<a href="${esc(httpUrl(r.url))}" target="_blank" rel="noopener">${esc(r.site || siteName(r.url))} ↗</a>`).join("");

  // One post as a sticky note (homepage and blog page).
  const TILT = [-1.5, 1.2, -0.8, 1, -1.2, 0.7];
  function note(p, i) {
    const n = p.comment_count || 0, filmed = !!p.video;
    const also = reposts(p).map(r => r.site || siteName(r.url));
    return `<a class="note" href="blog.html?p=${encodeURIComponent(p.slug)}" style="--nc:${COLORS[p.note_color] || COLORS.yellow};--r:${TILT[i % TILT.length]}deg">
      <b>${esc(p.title)}</b><span class="ex">${esc(excerpt(p.body_md))}</span>
      <span class="when">${esc(fmtDate(p.date))} · ${minutes(p.body_md)} min read${filmed ? " · has a video" : ""}${n ? ` · ${n} comment${n === 1 ? "" : "s"}` : ""}${also.length ? `<br>Also on ${esc(also.join(", "))}` : ""}</span></a>`;
  }

  /* ---------- Posts ---------- */
  // Every post gets a `date`: when it was published, or started if it's a draft.
  const tidy = p => ({ ...p, topics: p.topics || [], reposts: p.reposts || [], date: p.published_at || p.created_at });
  const byDate = (a, b) => new Date(b.date) - new Date(a.date);
  const DEMO = "nook-demo-posts";
  const demoAll = () => store.get(DEMO, null) || (N.demoPosts || []).map(p => ({ id: p.slug, slug: p.slug, title: p.title, note_color: p.color || "yellow", body_md: p.body, topics: p.topics || [], reposts: p.reposts || [], published: true, created_at: p.date, published_at: p.date }));

  // Each post also gets `video`: the one on the TV that goes with it, if any.
  async function listPosts() {
    const [posts, videos] = await Promise.all([publishedPosts(), listVideos()]);
    return posts.map(p => ({ ...p, video: videos.find(v => v.post === p.slug && v.youtube) }));
  }
  async function publishedPosts() {
    if (!live) return demoAll().filter(p => p.published).map(p => ({ ...tidy(p), comment_count: store.get("nook-demo-c-" + p.id, []).length })).sort(byDate);
    const { data, error } = await db.from("posts").select("id,slug,title,note_color,body_md,topics,reposts,created_at,published_at,comments(count)").eq("published", true);
    if (error) throw error;
    return data.map(p => ({ ...tidy(p), comment_count: p.comments && p.comments[0] ? p.comments[0].count : 0 })).sort(byDate);
  }

  /* ---------- Videos on the TV ---------- */
  // Your published videos, newest first, then the ones written in content.js. A published
  // video takes over a "Not filmed yet" entry on its channel and keeps that entry's links.
  const DEMOV = "nook-demo-videos";
  let videoList;
  const listVideos = () => videoList || (videoList = loadVideos());
  async function loadVideos() {
    const base = N.videos || [], same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
    let rows = [];
    try { rows = (await allVideos()).filter(v => v.published); } catch (err) { console.error("Couldn't load the videos:", err); }
    const mine = rows.map(v => {
      const plan = base.find(b => !b.youtube && same(b.channel || b.title, v.channel)) || {};
      return { channel: plan.channel || v.channel, title: v.title, text: v.about || plan.text || "", youtube: v.youtube, post: v.post || plan.post, notebook: plan.notebook, folder: plan.folder };
    });
    return [...mine, ...base.filter(b => b.youtube ? !mine.some(v => v.youtube === b.youtube) : !mine.some(v => same(v.channel, b.channel || b.title)))];
  }
  async function allVideos() {         // drafts too, when you're signed in
    let rows;
    if (live) {
      const { data, error } = await db.from("videos").select("*,posts(slug,published)");
      if (error) throw error;
      rows = data;
    } else rows = store.get(DEMOV, []).map(v => ({ ...v, posts: demoAll().find(p => p.id === v.post_id) }));
    return rows.map(v => ({ ...v, post: v.posts && v.posts.published ? v.posts.slug : "", date: v.published_at || v.created_at })).sort(byDate);
  }
  async function saveVideo(id, row) {  // id is null for a new video
    videoList = null;
    const twice = () => new Error("That video is already on your list.");
    if (!live) {
      const all = store.get(DEMOV, []);
      if (all.some(v => v.youtube === row.youtube && v.id !== id)) throw twice();
      const old = all.find(v => v.id === id), v = old ? Object.assign(old, row) : { id: "local-" + Date.now(), created_at: new Date().toISOString(), published_at: null, ...row };
      if (!old) all.push(v);
      try { localStorage.setItem(DEMOV, JSON.stringify(all)); } catch (e) { throw new Error("This browser wouldn't store the video."); }
      return v;
    }
    const q = id ? db.from("videos").update(row).eq("id", id) : db.from("videos").insert(row);
    const { data, error } = await q.select().single();
    if (error) throw error.code === "23505" ? twice() : error;
    return data;
  }
  async function deleteVideo(id) {
    videoList = null;
    if (!live) { store.set(DEMOV, store.get(DEMOV, []).filter(v => v.id !== id)); return; }
    const { error } = await db.from("videos").delete().eq("id", id);
    if (error) throw error;
  }

  // Topics in use, most used first.
  function topics(posts) {
    const n = {}; posts.forEach(p => p.topics.forEach(t => n[t] = (n[t] || 0) + 1));
    return Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b));
  }

  /* ---------- Writing (only works for you: the database checks) ---------- */
  async function isAdmin() {
    if (!live) return false;
    const { data } = await db.auth.getSession(), user = data && data.session && data.session.user;
    if (!user) return false;
    const { data: row } = await db.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    return !!row;
  }
  async function allPosts() {          // drafts too
    if (!live) return demoAll().map(tidy).sort(byDate);
    const { data, error } = await db.from("posts").select("*");
    if (error) throw error;
    return data.map(tidy).sort(byDate);
  }
  async function savePost(id, row) {   // id is null for a new post
    if (!live) {
      const all = demoAll();
      if (all.some(p => p.slug === row.slug && p.id !== id)) throw new Error("Another post already uses that link name.");
      const old = all.find(p => p.id === id), p = old ? Object.assign(old, row) : { id: "local-" + Date.now(), created_at: new Date().toISOString(), published_at: null, ...row };
      if (!old) all.push(p);
      try { localStorage.setItem(DEMO, JSON.stringify(all)); } catch (e) { throw new Error("This browser wouldn't store the post."); }
      return tidy(p);
    }
    const q = id ? db.from("posts").update(row).eq("id", id) : db.from("posts").insert(row);
    const { data, error } = await q.select().single();
    if (error) throw error.code === "23505" ? new Error("Another post already uses that link name.") : error;
    return tidy(data);
  }
  async function deletePost(id) {
    if (!live) { store.set(DEMO, demoAll().filter(p => p.id !== id)); return; }
    const { error } = await db.from("posts").delete().eq("id", id);
    if (error) throw error;
  }
  // Stores a picture and returns its address. Big photos are shrunk first.
  async function uploadImage(file) {
    if (!live) throw new Error("Pictures can be added once the blog is connected.");
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new Error("Use a JPEG, PNG, WebP or GIF picture.");
    let blob = file;
    if (file.type !== "image/gif") {
      const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      if (k < 1 || file.size > 1e6) {
        const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        blob = await new Promise(r => c.toBlob(r, "image/webp", .86)) || file;   // Safari gives a PNG here; that's fine
      }
    }
    if (blob.size > 5242880) throw new Error("That picture is over 5 MB. Try a smaller one.");
    const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${blob.type.split("/")[1]}`;
    const { error } = await db.storage.from("post-images").upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
    if (error) throw error;
    return db.storage.from("post-images").getPublicUrl(path).data.publicUrl;
  }

  async function reactionCounts(postId) {
    const counts = Object.fromEntries(REACTIONS.map(r => [r, 0]));
    if (!live) { Object.assign(counts, store.get("nook-demo-r-" + postId, {})); return counts; }
    const { data, error } = await db.from("reactions").select("emoji").eq("post_id", postId);
    if (error) throw error;
    data.forEach(r => { if (r.emoji in counts) counts[r.emoji]++; });
    return counts;
  }
  const mine = postId => store.get("nook-mine-" + postId, []);
  // Returns true if the reaction was added, false if this browser had already given it.
  async function react(postId, emoji) {
    const already = mine(postId);
    if (already.includes(emoji)) return false;
    if (!live) { const c = store.get("nook-demo-r-" + postId, {}); c[emoji] = (c[emoji] || 0) + 1; store.set("nook-demo-r-" + postId, c); }
    else {
      const { error } = await db.from("reactions").insert({ post_id: postId, emoji, client_id: clientId() });
      if (error && error.code !== "23505") throw error;   // 23505 = this browser already reacted
      if (error) { store.set("nook-mine-" + postId, [...already, emoji]); return false; }
    }
    store.set("nook-mine-" + postId, [...already, emoji]);
    return true;
  }
  async function comments(postId) {
    if (!live) return store.get("nook-demo-c-" + postId, []);
    const { data, error } = await db.from("comments").select("id,name,body,created_at").eq("post_id", postId).order("created_at", { ascending: true });
    if (error) throw error;
    return data;
  }
  async function addComment(postId, name, body) {
    name = name.trim().slice(0, 60); body = body.trim().slice(0, 2000);
    if (!name || !body) throw new Error("Please add a name and a comment.");
    if (!live) { const list = store.get("nook-demo-c-" + postId, []); list.push({ id: Date.now(), name, body, created_at: new Date().toISOString() }); store.set("nook-demo-c-" + postId, list); return; }
    const { error } = await db.from("comments").insert({ post_id: postId, name, body });
    if (error) throw error;
  }

  /* ---------- Visitor counts ---------- */
  // Adds one to today's total for a page, at most once a day per browser. Only the page's name is
  // sent: no id, no cookie, nothing about the visitor. The database skips you while you're signed in.
  function count(page) {
    if (!live || navigator.webdriver) return;
    const day = new Date().toISOString().slice(0, 10), old = store.get("nook-seen", null), seen = old && old.day === day ? old.pages : [];
    const pages = ["site", page].filter(p => !seen.includes(p));
    if (!pages.length) return;
    store.set("nook-seen", { day, pages: [...seen, ...pages] });
    db.rpc("count_visit", { pages }).then(({ error }) => { 
      if (!error) return;
      console.warn("Visit not counted:", error.message);            // so the next page view tries again
      const now = store.get("nook-seen", null); if (now) store.set("nook-seen", { ...now, pages: now.pages.filter(p => !pages.includes(p)) });
    });
  }
  const fmtDate = d => { const t = new Date(String(d).length === 10 ? d + "T12:00:00" : d); return isNaN(t) ? "" : t.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }); };

  return { live, db, REACTIONS, COLORS, esc, httpUrl, youtubeId, player, render, enrich, mapMath, count, excerpt, minutes, postUrl, siteName, reposts, alsoOn, note, topics,
    listPosts, listVideos, allVideos, saveVideo, deleteVideo, isAdmin, allPosts, savePost, deletePost, uploadImage, reactionCounts, react, mine, comments, addComment, fmtDate, store };
})();
