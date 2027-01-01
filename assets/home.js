/* ==========================================================================
   HOME.JS: fills in the homepage (index.html) from assets/content.js
   ========================================================================== */
{
  const N = window.NOOK, esc = Blog.esc;
  const $ = s => document.querySelector(s);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  Blog.count("home");
  Pixel.paintSprites();
  document.querySelectorAll(".wood").forEach(el => { el.style.backgroundImage = `url(${Pixel.wood("#a46a3a", 5)})`; el.style.backgroundSize = "256px 128px"; });
  $("#hello").textContent = N.hello.title;
  $("#intro").textContent = N.hello.intro;

  /* ---------- The TV: one button per channel, newest video first ---------- */
  const PLAY = `<svg width="16" height="20" viewBox="0 0 4 5" shape-rendering="crispEdges" aria-hidden="true"><path d="M0 0h1v1h1v1h1v1h-1v1h-1v1h-1z" fill="#b8503a"/></svg>`;
  Blog.listVideos().then(videos => {
    const name = v => v.channel || v.title, channels = [...new Set(videos.map(name))];
    if (!videos.length) { $(".tv").hidden = true; $("#now").hidden = true; return; }
    function tune(v) {
      const thumb = v.youtube ? `https://i.ytimg.com/vi/${encodeURIComponent(v.youtube)}/hqdefault.jpg` : "";
      $("#screen").innerHTML = `<img ${v.art ? `class="art" ` : ""}src="${esc(v.art || thumb || "assets/tv/cluster.png")}" alt="${esc(v.alt || "")}">`
        + (v.youtube ? `<button type="button" class="play">${PLAY}Play video</button>` : `<span class="play">Not filmed yet</span>`);
      const play = $("#screen button");
      // The YouTube player only loads once someone presses play.
      if (play) play.addEventListener("click", () => { Blog.count("video:" + v.youtube); $("#screen").innerHTML = Blog.player(v.youtube, v.title, true); $("#screen iframe").focus(); });

      const nb = N.notebooks.findIndex(n => n.title === v.notebook), fo = N.folders.findIndex(f => f.title === v.folder);
      const others = videos.filter(o => o !== v && name(o) === name(v));
      $("#now").innerHTML = `<p class="kicker">${v.youtube ? "On screen now" : "Coming up"}</p><h2>${esc(v.title)}</h2><p class="text">${esc(v.text)}</p>
        <div class="acts">${v.post ? `<a href="blog.html?p=${encodeURIComponent(v.post)}">Read the post</a>` : ""}
          ${nb >= 0 ? `<button type="button" data-nb="${nb}">Open the notebook</button>` : ""}
          ${fo >= 0 ? `<button type="button" data-fo="${fo}">Open the research folder</button>` : ""}
          ${v.youtube ? `<a href="https://www.youtube.com/watch?v=${encodeURIComponent(v.youtube)}" target="_blank" rel="noopener">Watch on YouTube</a>` : ""}</div>
        ${others.length ? `<p class="kicker">Also on this channel</p><div class="acts">${others.map(o => `<button type="button" data-v="${videos.indexOf(o)}">${esc(o.title)}</button>`).join("")}</div>` : ""}`;
      document.querySelectorAll("#channels button").forEach(b => b.setAttribute("aria-pressed", String(channels[b.dataset.i] === name(v))));
    }
    if (channels.length > 1) {
      $("#channels").innerHTML = `<span aria-hidden="true">Change the channel</span>` + channels.map((c, i) => `<button type="button" data-i="${i}">${esc(c)}</button>`).join("");
      $("#channels").addEventListener("click", e => { const b = e.target.closest("button"); if (b) tune(videos.find(v => name(v) === channels[b.dataset.i])); });
    }
    $("#now").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (b) tune(videos[b.dataset.v]); });
    tune(videos[0]);
  });

  /* ---------- The blog: newest post by the greeting, six on the board ---------- */
  Blog.listPosts().then(posts => {
    $("#board-demo").hidden = Blog.live;
    $("#notes").innerHTML = posts.slice(0, 6).map(Blog.note).join("") || `<p>Nothing pinned yet. The first post is on its way.</p>`;
    $("#all-posts").textContent = posts.length > 6 ? `All ${posts.length} posts` : "All posts";
    $("#topics").innerHTML = Blog.topics(posts).slice(0, 8).map(t => `<a href="blog.html?topic=${encodeURIComponent(t)}">${esc(t)}</a>`).join("");
    if (posts[0]) {
      const a = $("#newest"); a.hidden = false; a.href = "blog.html?p=" + encodeURIComponent(posts[0].slug);
      a.innerHTML = `<span>Newest post, ${esc(Blog.fmtDate(posts[0].date))}</span><b>${esc(posts[0].title)}</b>`;
    }
  }).catch(err => { console.error(err); $("#notes").innerHTML = `<p>The notes blew off the board. Try refreshing in a minute.</p>`; });

  /* ---------- The desk: research folders and project notebooks ---------- */
  const TABS = ["#e59a7f", "#9cc4c0", "#e3c56b", "#b9c98a"];
  $("#folders").innerHTML = N.folders.map((f, i) => {
    const kind = cap((f.status || "ongoing").split("·").pop().trim());
    const q = f.questions && f.questions[0], note = f.notes && f.notes[0];
    return `<button type="button" class="folder" data-fo="${i}" style="--c:${TABS[i % TABS.length]}"><span class="tab">${esc(kind)}</span>
      <span class="sheet-top"><strong>${esc(f.title)}</strong><span class="sum">${esc(f.summary)}</span>
      ${q || note ? `<span class="stuck"><b>${q ? "Open question:" : "Right now:"}</b> ${esc(q || note)}</span>` : ""}</span></button>`;
  }).join("");
  $("#notebooks").innerHTML = N.notebooks.map((n, i) =>
    `<button type="button" class="nb" data-nb="${i}" style="--c:${esc(n.cover || "#5a6b3a")}"><b>${esc(n.title)}</b><span>${n.entries.length} entr${n.entries.length === 1 ? "y" : "ies"}</span></button>`).join("");

  /* ---------- The shelf: what I'm reading now, then what I've finished ---------- */
  const started = N.books.filter(b => b.status === "started"), done = N.books.filter(b => b.status === "complete");
  const names = started.map(b => `<i>${esc(b.title)}</i>`);
  const list = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0];
  $("#studying").innerHTML = (list ? `I'm partway through ${list}. ` : "") + "The rest of the shelf is in the room, with an honest status on every spine.";
  $("#all-books").textContent = `Browse all ${N.books.length} books`;
  $("#spines").innerHTML = [...started, ...done].slice(0, 7).map(b => {
    const h = Math.round((b.size ? b.size[0] : 9.25) * 25), w = Math.max(44, Math.round((b.pages || 400) * 0.085));
    return `<div class="spine" style="--w:${w}px;--h:${h}px;--c:${esc(b.color)};--a:${esc(b.accent)};--fg:${b.ink === "dark" ? "#2b1d14" : "#fff8ea"}"><span>${esc(b.spine || b.title)}</span></div>`;
  }).join("") + `<img class="pix" data-sprite="plant" data-scale="5" alt="">`;
  Pixel.paintSprites($("#spines"));

  /* ---------- Footer, and everything that opens a sheet ---------- */
  const out = (href, label) => href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${label}</a>` : "";
  $("#elsewhere").innerHTML = out(N.youtube, "YouTube") + out(N.github, "GitHub") + out(N.linkedin, "LinkedIn")
    + `<button type="button" data-open="resume">Résumé</button><button type="button" data-open="tip">Leave a tip</button>`;
  document.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.nb) Sheets.notebook(+b.dataset.nb);
    if (b.dataset.fo) Sheets.folder(+b.dataset.fo);
    if (b.dataset.open === "resume") Sheets.resume();
    if (b.dataset.open === "tip") Sheets.tip();
  });
}
