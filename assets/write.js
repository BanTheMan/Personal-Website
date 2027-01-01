/* ==========================================================================
   WRITE.JS: the writing desk (write.html)
   Write, publish, then repost. Or put a YouTube video on the homepage TV. Once Supabase is connected you sign in first;
   until then the desk runs in practice mode and saves in this browser only.
   write.html?new starts a new post, write.html?edit=post-name opens one, and
   write.html?video starts a new video.
   ========================================================================== */
{
  const esc = Blog.esc, db = Blog.db, N = window.NOOK, main = document.getElementById("main");
  const $ = s => document.querySelector(s);
  const slugify = t => t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "") || "post";

  let lastUser;
  async function route(session) {
    const user = session && session.user;
    if (user && lastUser === user.id) return;
    lastUser = user ? user.id : null;
    $("#signout").hidden = !user; $("#tonotify").hidden = $("#tovisits").hidden = true;
    if (!user) return signIn();
    if (await Blog.isAdmin()) return desk();
    main.innerHTML = `<div class="paper narrow"><h2>Almost there</h2><p>You're signed in, but this account isn't an admin yet. In Supabase's SQL editor, run:</p>
      <p><code class="id">insert into admins (user_id) values ('${esc(user.id)}');</code></p><p>Then refresh this page.</p></div>`;
  }

  /* ---------- Sign in ---------- */
  function signIn() {
    main.innerHTML = `<form class="paper narrow" id="login"><h2>Sign in to write</h2>
      <label for="em">Email</label><input type="email" id="em" autocomplete="username" required>
      <label for="pw">Password</label><input type="password" id="pw" autocomplete="current-password" required>
      <p style="margin-top:16px"><button class="btn pxb" type="submit">Sit down at the desk</button></p><p class="msg" id="lmsg" role="status"></p></form>`;
    $("#login").addEventListener("submit", async e => {
      e.preventDefault(); $("#lmsg").textContent = "Checking…";
      const { error } = await db.auth.signInWithPassword({ email: $("#em").value.trim(), password: $("#pw").value });
      if (error) $("#lmsg").textContent = error.message;
    });
  }

  /* ---------- The desk ---------- */
  const PRACTICE = `<details class="paper practice"><summary>Practice mode: what you publish here is only visible in this browser. How to go live</summary>
    <p>Posts need somewhere to be stored before visitors can see them. It takes about ten minutes, once:</p>
    <ol><li>Create a free project at supabase.com.</li><li>In its SQL Editor, paste and run <code>supabase/schema.sql</code>.</li>
    <li>Copy the project URL and publishable key into <code>assets/config.js</code>.</li><li>Add yourself as a user, sign in on this page, and follow the last step it shows you.</li></ol>
    <p>README.md has each step in detail.</p></details>`;
  const TOOLS = [["Heading", "Heading", "h"], ["<b>B</b>", "Bold (Ctrl or ⌘ B)", "b"], ["<i>I</i>", "Italic (Ctrl or ⌘ I)", "i"], ["Link", "Link (Ctrl or ⌘ K)", "k"], ["List", "Bulleted list", "l"],
    ["Quote", "Quote", "q"], ["Code", "Code", "c"], ["Math", "Math, written in LaTeX", "m"], ["Picture", "Add a picture", "img"], ["Video", "Add a YouTube video", "yt"]];
  const VIDEO_FORM = `<form class="paper" id="ved" novalidate hidden>
          <label for="vlink" style="margin-top:0">YouTube link</label><input type="text" inputmode="url" id="vlink" autocomplete="off" placeholder="https://youtu.be/…">
          <div class="panes">
            <div><label for="vchan" style="margin-top:0">TV channel</label><input type="text" id="vchan" maxlength="24" autocomplete="off" placeholder="Pick one, or type a new name">
              <div class="sugg" id="vsugg"></div>
              <label for="vtitle">Title</label><input type="text" id="vtitle" maxlength="140" autocomplete="off">
              <label for="vabout">What it's about (optional)</label><textarea id="vabout" maxlength="600"></textarea>
              <label for="vpost">Blog post that goes with it (optional)</label><select id="vpost"></select></div>
            <div><span class="lbl">On the TV</span><div class="tvprev" id="vprev"></div>
              <div class="row" id="vdone"><a class="btn pxb alt" href="index.html" target="_blank">See it on the TV</a><button class="btn pxb alt" type="button" id="vdesc">Copy text for the YouTube description</button></div></div>
          </div>
          <p class="row" id="vdanger"><button class="btn pxb alt" type="button" id="vunpub">Take it off the TV</button><button class="btn pxb danger" type="button" id="vdel">Delete</button></p>
          <div class="row save"><button class="btn pxb" type="submit" id="vpub">Publish</button><button class="btn pxb alt" type="button" id="vdraft">Save draft</button><p class="msg" id="vmsg" role="status"></p></div>
        </form>`;
  let posts = [], editing = null, confirmDel = false;

  async function desk() {
    main.innerHTML = `${Blog.live ? "" : PRACTICE}<div class="layout">
      <aside class="paper"><button class="btn pxb" type="button" id="new">+ New post</button><ul class="posts" id="plist"></ul>
        <button class="btn pxb" type="button" id="vnew">+ New video</button><ul class="posts" id="vlist"></ul></aside>
      <section>
        <form class="paper" id="ed" novalidate>
          <label for="title" style="margin-top:0">Title</label><input type="text" id="title" maxlength="140" autocomplete="off">
          <div class="panes">
            <div><div class="tools" role="toolbar" aria-label="Formatting">${TOOLS.map(([t, l, k]) => `<button type="button" data-k="${k}" title="${l}" aria-label="${l}">${t}</button>`).join("")}</div>
              <label for="body" class="sr-only">Post</label><textarea id="body" spellcheck="true" placeholder="Write here. Paste or drop a picture, or put a YouTube link on its own line."></textarea>
              <input type="file" id="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden></div>
            <div><span class="lbl">Preview</span><div class="preview" id="prev"></div></div>
          </div>
          <label for="topics">Topics, separated by commas</label><input type="text" id="topics" autocomplete="off" placeholder="HPC, Math">
          <div class="sugg" id="sugg"></div>
          <details class="opts"><summary>More options</summary>
            <span class="lbl" id="clbl">Sticky-note colour</span>
            <div class="swatches" role="radiogroup" aria-labelledby="clbl">${Object.entries(Blog.COLORS).map(([k, c]) =>
              `<label><input type="radio" name="color" value="${k}" aria-label="${k}"><span style="--c:${c}"></span></label>`).join("")}</div>
            <label for="slug">Link name (the end of the post's address)</label><input type="text" id="slug" maxlength="80" autocomplete="off">
            <p class="row" id="danger"><button class="btn pxb alt" type="button" id="unpub">Take it off the blog</button><button class="btn pxb danger" type="button" id="del">Delete</button></p>
          </details>
          <div class="row save"><button class="btn pxb" type="submit" id="pub">Publish</button><button class="btn pxb alt" type="button" id="draft">Save draft</button><p class="msg" id="emsg" role="status"></p></div>
        </form>
        <div class="paper" id="share" hidden></div>
        ${VIDEO_FORM}
        <div class="paper mod" id="mod" hidden><h2>Recent comments</h2><ul id="mlist"></ul></div>
        <div class="paper" id="visits" hidden></div>
        <div class="paper" id="notify" hidden></div>
      </section></div>`;
    $("#new").addEventListener("click", () => { load(null); $("#title").focus(); });
    $("#title").addEventListener("input", () => { if (!$("#slug").dataset.touched) $("#slug").value = slugify($("#title").value); keep(); });
    $("#slug").addEventListener("input", () => { $("#slug").dataset.touched = "1"; });
    $("#topics").addEventListener("input", () => { suggest(); keep(); });
    $("#body").addEventListener("input", () => { clearTimeout(prevT); prevT = setTimeout(preview, 150); keep(); });
    $("#ed").addEventListener("submit", e => { e.preventDefault(); save(true); });
    $("#draft").addEventListener("click", () => save(false));
    $("#unpub").addEventListener("click", () => save(false));
    $("#del").addEventListener("click", del);
    $("#title").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#body").focus(); } });
    ["#slug", "#topics"].forEach(s => $(s).addEventListener("keydown", e => { if (e.key === "Enter") e.preventDefault(); }));   // Enter never publishes by accident
    editorTools(); videoDesk();
    if (!await refresh()) return;
    await refreshVideos();
    const want = new URLSearchParams(location.search);
    load(want.has("new") ? null : posts.find(p => p.slug === want.get("edit")) || null);
    if (want.has("video")) loadVideo(null);
    if (Blog.live) { loadComments(); loadVisits(7); $("#tonotify").hidden = $("#tovisits").hidden = false; await Notify.panel($("#notify")); if (location.hash === "#notify") $("#notify").scrollIntoView(); }
  }
  let prevT;
  const say = t => { $("#emsg").textContent = t; };

  async function refresh() {
    try { posts = await Blog.allPosts(); } catch (err) { console.error(err); say("Couldn't load your posts: " + err.message); return false; }
    $("#plist").innerHTML = posts.map(p => `<li><button type="button" data-id="${esc(p.id)}" style="--nc:${Blog.COLORS[p.note_color] || Blog.COLORS.yellow}">${esc(p.title)}<small>${p.published ? "published" : "draft"} · ${esc(Blog.fmtDate(p.date))}</small></button></li>`).join("") || `<li class="meta">No posts yet.</li>`;
    $("#plist").onclick = e => { const b = e.target.closest("button"); if (b) { load(posts.find(p => p.id === b.dataset.id)); scrollTo({ top: 0 }); } };
    return true;
  }

  // Everything you type is kept in this browser until it's saved.
  const FIELDS = ["title", "body", "topics"];
  const draftKey = () => "nook-draft-" + (editing ? editing.id : "new");
  const fields = () => Object.fromEntries(FIELDS.map(f => [f, $("#" + f).value]));
  const keep = () => Blog.store.set(draftKey(), fields());
  function load(p) {
    $("#ed").hidden = false; $("#ved").hidden = true; document.querySelectorAll("#vlist button").forEach(b => b.setAttribute("aria-current", "false"));
    editing = p; confirmDel = false; $("#del").textContent = "Delete"; say("");
    const saved = { title: p ? p.title : "", body: p ? p.body_md : "", topics: p ? p.topics.join(", ") : "" };
    const d = Blog.store.get(draftKey(), null), use = d && FIELDS.some(f => (d[f] || "") !== saved[f]) && (d.title || d.body);
    FIELDS.forEach(f => { $("#" + f).value = (use ? d[f] : saved[f]) || ""; });
    if (use) say("Restored what you hadn't saved.");
    $("#slug").value = p ? p.slug : use ? slugify(d.title) : ""; $("#slug").dataset.touched = p ? "1" : "";
    const colors = Object.keys(Blog.COLORS), color = p ? p.note_color : colors[posts.length % colors.length];
    document.querySelectorAll("[name=color]").forEach(r => { r.checked = r.value === color; });
    $("#pub").textContent = p && p.published ? "Save changes" : "Publish";
    $("#draft").hidden = !!(p && p.published); $("#danger").hidden = !p; $("#unpub").hidden = !(p && p.published);
    document.querySelectorAll("#plist button").forEach(b => b.setAttribute("aria-current", String(!!p && b.dataset.id === p.id)));
    preview(); suggest(); share();
  }
  function preview() { $("#prev").innerHTML = Blog.render($("#body").value, { videos: "label" }) || `<p class="meta">Your post appears here as you write.</p>`; Blog.enrich($("#prev")); }
  function topicList() {
    const seen = new Set();
    return $("#topics").value.split(",").map(t => t.trim().replace(/^#/, "").slice(0, 40)).filter(t => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())).slice(0, 8)
      .map(t => Blog.topics(posts).find(k => k.toLowerCase() === t.toLowerCase()) || t);          // reuse the spelling you used before
  }
  function suggest() {
    const have = topicList().map(t => t.toLowerCase()), rest = Blog.topics(posts).filter(t => !have.includes(t.toLowerCase())).slice(0, 10);
    $("#sugg").innerHTML = rest.map(t => `<button type="button" data-t="${esc(t)}">+ ${esc(t)}</button>`).join("");
    $("#sugg").onclick = e => { const b = e.target.closest("button"); if (b) { $("#topics").value = [...topicList(), b.dataset.t].join(", "); suggest(); keep(); } };
  }

  let busy = false;
  async function save(published) {
    if (busy) return;
    const title = $("#title").value.trim(), first = published && !(editing && editing.published);
    if (!title) { say("Give it a title first."); $("#title").focus(); return; }
    if (published && !$("#body").value.trim()) { say("There's nothing to publish yet."); $("#body").focus(); return; }
    if (/!\[Uploading /.test($("#body").value)) { say("A picture is still uploading. Try again in a moment."); return; }
    const now = new Date().toISOString();
    const row = { title, slug: slugify($("#slug").value || title), body_md: $("#body").value, topics: topicList(), published, updated_at: now,
      note_color: (document.querySelector("[name=color]:checked") || {}).value || "yellow" };
    if (published && !(editing && editing.published_at)) row.published_at = now;
    busy = true; $("#pub").disabled = $("#draft").disabled = true; say(published ? "Publishing…" : "Saving…");
    try {
      const key = draftKey(), p = await Blog.savePost(editing && editing.id, row);
      Blog.store.set(key, null);
      if (await refresh()) {
        load(posts.find(x => x.id === p.id) || p);
        say(first ? "Published." : published ? "Changes saved." : "Saved as a draft. Only you can see it.");
        if (first) $("#share").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
    } catch (err) { console.error(err); say("Not saved: " + err.message); }
    busy = false; $("#pub").disabled = $("#draft").disabled = false;
  }
  async function del() {
    if (!confirmDel) { confirmDel = true; $("#del").textContent = "Click again to delete for good"; return; }
    try { await Blog.deletePost(editing.id); } catch (err) { say("Not deleted: " + err.message); return; }
    Blog.store.set(draftKey(), null); await refresh(); load(null); say("Deleted."); if (Blog.live) loadComments();
  }

  /* ---------- Videos for the TV ---------- */
  let videos = [], video = null, confirmVDel = false, vbusy = false;
  const vsay = t => { $("#vmsg").textContent = t; };
  // Takes a link in any of YouTube's shapes, with or without https:// in front.
  const videoId = () => Blog.youtubeId($("#vlink").value.trim().replace(/^(?!https?:\/\/)/i, "https://"));
  function videoDesk() {
    $("#vnew").addEventListener("click", () => { loadVideo(null); $("#vlink").focus(); });
    $("#vlink").addEventListener("input", () => { videoPreview(); fetchTitle(); });
    $("#vtitle").addEventListener("input", () => { $("#vtitle").dataset.auto = ""; videoPreview(); });
    $("#vchan").addEventListener("input", channels);
    $("#vsugg").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { $("#vchan").value = b.dataset.c; channels(); } });
    $("#ved").addEventListener("submit", e => { e.preventDefault(); saveVideo(true); });
    ["#vlink", "#vchan", "#vtitle"].forEach(s => $(s).addEventListener("keydown", e => { if (e.key === "Enter") e.preventDefault(); }));
    $("#ved").addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); saveVideo(!!(video && video.published)); } });
    $("#vdraft").addEventListener("click", () => saveVideo(false));
    $("#vunpub").addEventListener("click", () => saveVideo(false));
    $("#vdel").addEventListener("click", async () => {
      if (!confirmVDel) { confirmVDel = true; $("#vdel").textContent = "Click again to delete for good"; return; }
      try { await Blog.deleteVideo(video.id); } catch (err) { vsay("Not deleted: " + err.message); return; }
      await refreshVideos(); loadVideo(null); vsay("Deleted here. It's still on YouTube.");
    });
    $("#vdesc").addEventListener("click", async () => {
      const p = posts.find(x => x.id === video.post_id && x.published);
      const text = [video.about, p && `Read the write-up: ${Blog.postUrl(p.slug)}`, N.siteUrl && `More of what I'm working on: ${N.siteUrl}`].filter(Boolean).join("\n\n");
      try { await copy({ text }); vsay("Copied. Paste it into the video's description on YouTube."); } catch (err) { console.error(err); vsay("Your browser blocked copying. Allow clipboard access and try again."); }
    });
  }
  async function refreshVideos() {
    try { videos = await Blog.allVideos(); } catch (err) { console.error(err); $("#vlist").innerHTML = `<li class="meta">Couldn't load your videos: ${esc(err.message)}</li>`; return; }
    $("#vlist").innerHTML = videos.map(v => `<li><button type="button" data-id="${esc(v.id)}">${esc(v.title)}<small>${v.published ? esc(v.channel) : "draft"} · ${esc(Blog.fmtDate(v.date))}</small></button></li>`).join("") || `<li class="meta">No videos yet.</li>`;
    $("#vlist").onclick = e => { const b = e.target.closest("button"); if (b) { loadVideo(videos.find(v => v.id === b.dataset.id)); scrollTo({ top: 0 }); } };
  }
  function loadVideo(v) {
    video = v; confirmVDel = false; $("#vdel").textContent = "Delete"; vsay("");
    $("#ed").hidden = $("#share").hidden = true; $("#ved").hidden = false;
    document.querySelectorAll("#plist button").forEach(b => b.setAttribute("aria-current", "false"));
    document.querySelectorAll("#vlist button").forEach(b => b.setAttribute("aria-current", String(!!v && b.dataset.id === v.id)));
    $("#vlink").value = v ? "https://youtu.be/" + v.youtube : ""; $("#vchan").value = v ? v.channel : "";
    $("#vtitle").value = v ? v.title : ""; $("#vtitle").dataset.auto = v ? "" : "1"; $("#vabout").value = v ? v.about : "";
    $("#vpost").innerHTML = `<option value="">None</option>` + posts.map(p => `<option value="${esc(p.id)}">${esc(p.title)}${p.published ? "" : " (draft)"}</option>`).join("");
    $("#vpost").value = v && posts.some(p => p.id === v.post_id) ? v.post_id : "";
    const on = !!(v && v.published);
    $("#vpub").textContent = on ? "Save changes" : "Publish"; $("#vdraft").hidden = on;
    $("#vdanger").hidden = !v; $("#vunpub").hidden = $("#vdone").hidden = !on;
    channels(); videoPreview();
  }
  function channels() {
    const seen = new Set([$("#vchan").value.trim().toLowerCase()]);
    $("#vsugg").innerHTML = [...videos.map(v => v.channel), ...(N.videos || []).map(v => v.channel || "")].filter(c => c && !seen.has(c.toLowerCase()) && seen.add(c.toLowerCase()))
      .map(c => `<button type="button" data-c="${esc(c)}">${esc(c)}</button>`).join("");
  }
  function videoPreview() {
    const id = videoId(), raw = $("#vlink").value.trim();
    $("#vprev").innerHTML = id ? `<img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt=""><b>${esc($("#vtitle").value || "Untitled")}</b>`
      : `<p>${raw ? "That isn't a YouTube video link yet." : "Paste a link and the video's picture shows up here."}</p>`;
  }
  // Fills in the title from YouTube when it will tell us. If not, you type it.
  async function fetchTitle() {
    const id = videoId(); if (!id || !($("#vtitle").dataset.auto || !$("#vtitle").value)) return;
    try {
      const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + id)), t = r.ok && (await r.json()).title;
      if (t && videoId() === id && ($("#vtitle").dataset.auto || !$("#vtitle").value)) { $("#vtitle").value = String(t).slice(0, 140); $("#vtitle").dataset.auto = "1"; videoPreview(); }
    } catch (e) {}
  }
  async function saveVideo(published) {
    if (vbusy) return;
    const youtube = videoId(), title = $("#vtitle").value.trim(), typed = $("#vchan").value.trim();
    if (!youtube) { vsay("Paste the video's YouTube link first."); $("#vlink").focus(); return; }
    if (!typed) { vsay("Pick a channel, or type a new one."); $("#vchan").focus(); return; }
    if (!title) { vsay("Give it a title."); $("#vtitle").focus(); return; }
    const channel = [...videos, ...(N.videos || [])].map(v => v.channel || "").find(c => c.toLowerCase() === typed.toLowerCase()) || typed;   // reuse the spelling you used before
    const now = new Date().toISOString(), first = published && !(video && video.published);
    const row = { youtube, title, channel, about: $("#vabout").value.trim(), post_id: $("#vpost").value || null, published, updated_at: now };
    if (published && !(video && video.published_at)) row.published_at = now;
    vbusy = true; $("#vpub").disabled = $("#vdraft").disabled = true; vsay(published ? "Publishing…" : "Saving…");
    try {
      const v = await Blog.saveVideo(video && video.id, row);
      await refreshVideos(); loadVideo(videos.find(x => x.id === v.id) || v);
      vsay(first ? "Published. It's on the homepage TV." : published ? "Changes saved." : "Saved as a draft. Only you can see it.");
    } catch (err) { console.error(err); vsay("Not saved: " + err.message); }
    vbusy = false; $("#vpub").disabled = $("#vdraft").disabled = false;
  }

  /* ---------- Formatting, pictures and videos ---------- */
  function editorTools() {
    const ta = $("#body");
    // Replaces the selection in a way that Ctrl+Z can undo, then selects part of the new text.
    function put(text, from = text.length, to = from) {
      ta.focus(); const at = ta.selectionStart;
      if (!document.execCommand("insertText", false, text)) { ta.setRangeText(text, at, ta.selectionEnd, "end"); ta.dispatchEvent(new Event("input")); }
      ta.setSelectionRange(at + from, at + to);
    }
    const sel = () => ta.value.slice(ta.selectionStart, ta.selectionEnd);
    const wrap = (a, b, hint) => { const t = sel() || hint; put(a + t + b, a.length, a.length + t.length); };
    // Blank lines around a block, only where they're missing.
    const block = (text, from, to) => {
      const before = ta.value.slice(0, ta.selectionStart), after = ta.value.slice(ta.selectionEnd);
      const a = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n", b = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
      put(a + text + b, a.length + from, a.length + to);
    };
    const lines = (mark, hint) => { const t = (sel() || hint).split("\n").map(l => mark + l).join("\n"); block(t, mark.length, t.length); };
    const link = () => { const t = sel(); if (Blog.httpUrl(t)) put(`[link text](${t})`, 1, 10); else { const x = t || "link text"; put(`[${x}](https://)`, x.length + 3, x.length + 11); } };
    const DO = { h: () => lines("## ", "Heading"), b: () => wrap("**", "**", "bold"), i: () => wrap("*", "*", "italic"), k: link, l: () => lines("- ", "item"), q: () => lines("> ", "quote"),
      c: () => { const t = sel(); if (t.includes("\n")) { block("```python\n" + t + "\n```", 3, 9); say("Python colours are on. For another language, type its name over the highlighted word."); } else wrap("`", "`", "code"); },
      m: () => { if (sel()) wrap("$", "$", ""); else { const x = "\\hat{\\theta} = \\arg\\min_\\theta L(\\theta)"; block(`$$\n${x}\n$$`, 3, 3 + x.length); say("Write LaTeX between the $$ lines. Inside a sentence, use single signs: $x^2$"); } },
      img: () => $("#file").click(),
      yt: () => { const u = "https://www.youtube.com/watch?v=VIDEO_ID"; block(u, 0, u.length); say("Replace the highlighted line with your video's link."); } };
    $(".tools").addEventListener("mousedown", e => e.preventDefault());                            // keep the selection
    $(".tools").addEventListener("click", e => { const b = e.target.closest("button"); if (b) DO[b.dataset.k](); });
    $("#ed").addEventListener("keydown", e => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      const k = e.key.toLowerCase();
      if (k === "s") { e.preventDefault(); save(!!(editing && editing.published)); }
      else if (e.target === ta && "bik".includes(k)) { e.preventDefault(); DO[k](); }
    });

    let nth = 0;
    async function picture(file) {
      const post = editing, mark = `![Uploading picture ${++nth}…]()`;
      block(mark, 0, mark.length); ta.setSelectionRange(ta.selectionEnd, ta.selectionEnd);
      let text = "", err;
      try { text = `![Describe this picture](${await Blog.uploadImage(file)})`; } catch (e) { console.error(e); err = e; }
      if (editing !== post) { say("The picture didn't go in, because you opened another post while it was uploading."); return; }
      const at = ta.value.indexOf(mark); if (at < 0) return;
      ta.setRangeText(text, at, at + mark.length, "end"); ta.dispatchEvent(new Event("input"));
      if (err) say(err.message); else { ta.focus(); ta.setSelectionRange(at + 2, at + 2 + "Describe this picture".length); say("Picture added. Type over the highlighted words to describe it."); }
    }
    const pictures = async files => { for (const f of files) if (f.type.startsWith("image/")) await picture(f); };
    $("#file").addEventListener("change", e => { const f = [...e.target.files]; e.target.value = ""; pictures(f); });
    ta.addEventListener("paste", e => { const f = [...e.clipboardData.files].filter(x => x.type.startsWith("image/")); if (f.length && !e.clipboardData.getData("text/plain")) { e.preventDefault(); pictures(f); } });
    ta.addEventListener("dragover", e => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); ta.classList.add("drop"); } });
    ta.addEventListener("dragleave", () => ta.classList.remove("drop"));
    ta.addEventListener("drop", e => { ta.classList.remove("drop"); if (e.dataTransfer.files.length) { e.preventDefault(); pictures([...e.dataTransfer.files]); } });
  }

  /* ---------- After publishing: the link, and copies for other sites ---------- */
  const absolute = u => { try { return new URL(u, N.siteUrl || location.href).href; } catch (e) { return u; } };
  const markdown = p => p.body_md.replace(/(\]\()(?![a-z][a-z0-9+.-]*:|#|\/\/)([^)\s]+)/gi, (_, a, u) => a + absolute(u));   // assets/x.png → full address
  const COPY = {
    link: p => ({ text: `${p.title}\n${Blog.postUrl(p.slug)}` }),
    markdown: p => ({ text: `# ${p.title}\n\n${markdown(p)}\n\n*Originally posted at [${Blog.postUrl(p.slug)}](${Blog.postUrl(p.slug)})*\n` }),
    dev: p => ({ text: `---\ntitle: ${JSON.stringify(p.title)}\npublished: false\ntags: ${p.topics.map(t => t.toLowerCase().replace(/[^a-z0-9]/g, "")).filter(Boolean).slice(0, 4).join(", ")}\ncanonical_url: ${Blog.postUrl(p.slug)}\n---\n\n`
      + Blog.mapMath(markdown(p), (tex, big) => big ? `\n{% katex %}\n${tex}\n{% endkatex %}\n` : `{% katex inline %}${tex}{% endkatex %}`).split("\n").map(l => Blog.youtubeId(l) && !/\s/.test(l.trim()) ? `{% embed ${l.trim()} %}` : l).join("\n") + "\n" }),
    formatted: p => {
      const t = document.createElement("template"), url = Blog.postUrl(p.slug);
      t.innerHTML = `<h1>${esc(p.title)}</h1>${Blog.render(p.body_md, { videos: "link" })}<p><em>Originally posted at <a href="${esc(url)}">${esc(url)}</a></em></p>`;
      t.content.querySelectorAll("a[href]").forEach(a => a.setAttribute("href", absolute(a.getAttribute("href"))));
      t.content.querySelectorAll("img[src]").forEach(i => i.setAttribute("src", absolute(i.getAttribute("src"))));
      return { html: t.innerHTML, text: COPY.markdown(p).text };
    }
  };
  async function copy({ text, html }) {
    if (html && window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
    else await navigator.clipboard.writeText(text);
  }
  function share() {
    const box = $("#share"), p = editing;
    box.hidden = !(p && p.published); if (box.hidden) return;
    const sites = N.repostSites || [], links = Blog.reposts(p).map(r => ({ url: r.url, site: r.site || Blog.siteName(r.url) }));
    const url = Blog.postUrl(p.slug);
    const linked = r => `<div class="done"><a href="${esc(Blog.httpUrl(r.url))}" target="_blank" rel="noopener">Linked from your post ↗</a><button type="button" class="plainbtn" data-drop="${esc(r.url)}">Remove link</button></div>`;
    const input = (id, name) => `<input class="url" type="url" id="${id}" data-site="${esc(name)}" placeholder="${name ? "Once it's up, paste its link here" : "Paste the link to any other copy"}" aria-label="${name ? "Link to the copy on " + esc(name) : "Link to a copy on another site"}">`;
    box.innerHTML = `<h2>It's on the blog</h2>
      <p class="row live"><a href="blog.html?p=${encodeURIComponent(p.slug)}" target="_blank">${esc(url)}</a><button type="button" class="btn pxb alt" data-copy="link">Copy link</button></p>
      <p class="hint" id="pready" role="status"></p>
      <h2 style="margin-top:26px">Repost it elsewhere</h2>
      ${sites.map((s, i) => { const r = links.find(x => x.site === s.name);
        return `<div class="site"><b>${esc(s.name)}</b><div class="row"><button type="button" class="btn pxb alt" data-copy="${i}">Copy for ${esc(s.name)}</button><a href="${esc(s.open.replace("{url}", encodeURIComponent(url)))}" target="_blank" rel="noopener">Open ${esc(s.name)} ↗</a></div>
          ${r ? linked(r) : input("rp" + i, s.name)}${s.tip ? `<p class="hint">${esc(s.tip)}</p>` : ""}</div>`; }).join("")}
      ${links.filter(r => !sites.some(s => s.name === r.site)).map(r => `<div class="site"><b>${esc(r.site)}</b>${linked(r)}</div>`).join("")}
      <div class="site other"><b>Other</b>${input("rpx", "")}</div><p class="msg" id="smsg" role="status"></p>`;
    checkPreview(p);
  }
  // Link previews are made on GitHub a little after you publish (scripts/previews.mjs). Says when this one is there.
  let checkT;
  async function checkPreview(p) {
    clearTimeout(checkT); if (!Blog.live) return;
    let html = "";
    try { const r = await fetch(`p/${encodeURIComponent(p.slug)}/`, { cache: "no-store" }); if (r.ok) html = await r.text(); } catch (e) {}
    const el = $("#pready"); if (editing !== p || !el) return;
    const made = new DOMParser().parseFromString(html, "text/html").querySelector('meta[name="nook:updated"]');
    if (made && made.content === p.updated_at) { el.textContent = "Link preview ready. Shared links show this post's title and picture."; return; }
    el.innerHTML = `Link preview on its way, usually within half an hour. The link already works, but some sites remember the first preview they see, so wait for this to say ready before you repost.`
      + (N.repo ? ` In a hurry? <a href="${esc(N.repo)}/actions/workflows/previews.yml" target="_blank" rel="noopener">Open this page ↗</a> and press Run workflow.` : "");
    checkT = setTimeout(() => checkPreview(p), 60000);
  }
  async function setReposts(list, done) {
    const post = editing;
    try {
      const p = await Blog.savePost(post.id, { reposts: list });
      posts = posts.map(x => x.id === p.id ? p : x);
      if (editing === post) { editing = p; share(); $("#smsg").textContent = done; }
    } catch (err) { console.error(err); $("#smsg").textContent = "Not saved: " + err.message; }
  }
  main.addEventListener("change", e => {
    const i = e.target.closest("#share input.url"); if (!i || !i.value.trim()) return;
    const url = Blog.httpUrl(i.value.trim().replace(/^(?!https?:\/\/)(?=[\w-]+\.)/i, "https://"));
    if (!url) { $("#smsg").textContent = "That doesn't look like a web address."; return; }
    const site = i.dataset.site || Blog.siteName(url);
    setReposts([...Blog.reposts(editing).filter(r => r.site !== site), { site, url }], `Your post now links to its copy on ${site}.`);
  });
  main.addEventListener("click", async e => {
    const c = e.target.closest("#share [data-copy]"), d = e.target.closest("#share [data-drop]");
    if (d) return setReposts(Blog.reposts(editing).filter(r => r.url !== d.dataset.drop), "Link removed.");
    if (!c) return;
    const s = c.dataset.copy === "link" ? null : N.repostSites[+c.dataset.copy];
    try { await copy((COPY[s ? s.copy : "link"] || COPY.markdown)(editing)); $("#smsg").textContent = s ? `Copied. Now open ${s.name} and paste.` : "Link copied."; }
    catch (err) { console.error(err); $("#smsg").textContent = "Your browser blocked copying. Allow clipboard access and try again."; }
  });

  /* ---------- Comment moderation ---------- */
  async function loadComments() {
    $("#mod").hidden = false;
    const { data, error } = await db.from("comments").select("id,name,body,hidden,created_at,posts(title)").order("created_at", { ascending: false }).limit(40);
    if (error) { $("#mlist").innerHTML = `<li>${esc(error.message)}</li>`; return; }
    $("#mlist").innerHTML = data.length ? data.map(c => `<li class="${c.hidden ? "hidden" : ""}"><div><b>${esc(c.name)}</b> <span class="meta">on “${esc(c.posts ? c.posts.title : "?")}” · ${esc(Blog.fmtDate(c.created_at))}</span><p>${esc(c.body)}</p></div>
      <div class="row"><button class="btn pxb alt" type="button" data-hide="${c.id}" data-h="${c.hidden}">${c.hidden ? "Show" : "Hide"}</button><button class="btn pxb danger" type="button" data-del="${c.id}">Delete</button></div></li>`).join("")
      : `<li>No comments yet.</li>`;
    $("#mlist").onclick = async e => {
      const h = e.target.closest("[data-hide]"), d = e.target.closest("[data-del]");
      if (h) { await db.from("comments").update({ hidden: h.dataset.h !== "true" }).eq("id", h.dataset.hide); loadComments(); }
      if (d) { if (d.dataset.sure) { await db.from("comments").delete().eq("id", d.dataset.del); loadComments(); } else { d.dataset.sure = "1"; d.textContent = "Sure?"; } }
    };
  }

  /* ---------- Visitor counts ---------- */
  const PAGES = { home: "Homepage", blog: "Blog list", room: "The room" };
  let asked = 0;
  async function loadVisits(days) {
    const box = $("#visits"), turn = ++asked; box.hidden = false;
    const { data, error } = await db.rpc("visit_totals", { days });
    if (turn !== asked) return;                                     // another period was picked meanwhile
    if (error) {
      console.error(error);
      box.innerHTML = `<h2>Visitors</h2><p>${error.code === "PGRST202" ? "To start counting, run the “VISITOR COUNTS” part of schema.sql in Supabase's SQL Editor, then refresh." : "Couldn't load the counts: " + esc(error.message)}</p>`;
      return;
    }
    const num = n => Number(n).toLocaleString(), site = data.find(r => r.page === "site");
    const rows = (kind, name) => data.filter(r => kind ? r.page.startsWith(kind) : PAGES[r.page]).map(r => `<tr><td>${esc(name(r.page.slice(kind.length)))}</td><td>${num(r.total)}</td></tr>`).join("");
    const table = (title, body, none) => `<h3>${title}</h3>${body ? `<table>${body}</table>` : `<p>${none}</p>`}`;
    const find = (list, k, v) => (list.find(x => x[k] === v) || { title: "Deleted" }).title;
    box.innerHTML = `<h2>Visitors</h2>
      <div class="row" role="group" aria-label="Period">${[[7, "7 days"], [30, "30 days"], [0, "All time"]].map(([d, t]) => `<button type="button" class="btn pxb alt" data-days="${d}" aria-pressed="${d === days}">${t}</button>`).join("")}</div>
      <p class="total"><b>${num(site ? site.total : 0)}</b> visits</p>
      ${table("Posts", rows("post:", id => find(posts, "id", id)), "No post has been opened in this period.")}
      ${table("Videos played on the TV", rows("video:", id => find(videos, "youtube", id)), "No video has been played in this period.")}
      ${table("Pages", rows("", p => PAGES[p]), "No visits in this period.")}
      <p class="hint">Each browser counts once a day per page, and nothing about the visitor is stored. You aren't counted where you're signed in.</p>`;
    box.onclick = async e => { const b = e.target.closest("[data-days]"); if (b) { await loadVisits(+b.dataset.days); const n = box.querySelector(`[data-days="${b.dataset.days}"]`); if (n) n.focus(); } };
  }

  /* ---------- Start ---------- */
  if (Blog.live) db.auth.onAuthStateChange((_e, session) => { setTimeout(() => route(session), 0); });
  else desk();
  $("#signout").addEventListener("click", () => db.auth.signOut());
}
