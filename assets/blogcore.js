/* ==========================================================================
   BLOGCORE.JS: one place that talks to the blog's storage.
   - LIVE mode: Supabase is configured in assets/config.js and its library loaded.
   - DEMO mode: no Supabase yet. Uses NOOK.demoPosts, and keeps comments and
     reactions in this browser only, so you can try everything out.
   Every page (index, blog, write) uses window.Blog.
   ========================================================================== */
window.Blog = (function () {
  const cfg = window.NOOK_CONFIG || {};
  const live = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase && window.supabase.createClient);
  const db = live ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;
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
  // Markdown → safe HTML. Falls back to plain paragraphs if the libraries didn't load.
  function render(md) {
    if (window.marked && window.DOMPurify) return DOMPurify.sanitize(marked.parse(md || ""));
    return (md || "").split(/\n{2,}/).map(p => `<p>${esc(p)}</p>`).join("");
  }
  const demoPost = p => ({ id: p.slug, slug: p.slug, title: p.title, note_color: p.color || "yellow", body_md: p.body, created_at: p.date, comment_count: (store.get("nook-demo-c-" + p.slug, [])).length });

  // { bodies: true } also fetches each post's text, for previews.
  async function listPosts({ bodies = false } = {}) {
    if (!live) return (window.NOOK.demoPosts || []).map(demoPost);
    const { data, error } = await db.from("posts").select("id,slug,title,note_color,created_at,comments(count)" + (bodies ? ",body_md" : "")).eq("published", true).order("created_at", { ascending: false });
    if (error) throw error;
    return data.map(p => ({ ...p, comment_count: p.comments && p.comments[0] ? p.comments[0].count : 0 }));
  }
  async function getPost(slug) {
    if (!live) { const p = (window.NOOK.demoPosts || []).find(x => x.slug === slug); return p ? demoPost(p) : null; }
    const { data, error } = await db.from("posts").select("*").eq("slug", slug).maybeSingle();
    if (error) throw error;
    return data;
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
  const fmtDate = d => { const t = new Date(String(d).length === 10 ? d + "T12:00:00" : d); return isNaN(t) ? "" : t.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }); };

  return { live, db, REACTIONS, COLORS, esc, render, listPosts, getPost, reactionCounts, react, mine, comments, addComment, fmtDate, store };
})();
