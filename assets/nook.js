/* ==========================================================================
   NOOK.JS: everything that moves on index.html
   Reads all content from window.NOOK (assets/content.js).
   ========================================================================== */
{
  const N = window.NOOK, esc = Blog.esc;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => motion.matches;
  let toastT;
  const toast = msg => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 3000); };

  Pixel.paintSprites();
  // Pixel wood for the floors and the desk.
  const floorWood = `url(${Pixel.wood("#8f5a30", 9)})`;
  $$(".floor").forEach(f => f.style.backgroundImage = floorWood);

  /* ------------------------------------------------------------------
     MOVING AROUND THE ROOM: areas sit side by side; the desk can be wider
     than the screen. Scroll wheel, arrow keys, swipes and tabs all pan.
     ------------------------------------------------------------------ */
  const room = $("#room"), areas = $$(".area", room);
  const areaIndex = id => Math.max(0, areas.findIndex(a => a.id === id));
  let current = 0;
  function go(i, smooth = true) {
    i = Math.max(0, Math.min(areas.length - 1, i));
    room.scrollTo({ left: areas[i].offsetLeft, behavior: smooth && !still() ? "smooth" : "auto" });
    setCurrent(i);
  }
  function setCurrent(i) {
    current = i;
    $$(".tabs button").forEach(b => b.setAttribute("aria-current", String(b.dataset.go === areas[i].id)));
    $("#prev").disabled = room.scrollLeft < 4 && i === 0;
    $("#next").disabled = room.scrollLeft + room.clientWidth >= room.scrollWidth - 4;
    history.replaceState(null, "", "#" + areas[i].id);
  }
  // Which area is on screen: the last one whose left edge has passed a third of the way in.
  const areaAtScroll = () => { let k = 0; areas.forEach((a, j) => { if (a.offsetLeft <= room.scrollLeft + room.clientWidth * 0.35) k = j; }); return k; };
  let scrollT;
  room.addEventListener("scroll", () => { clearTimeout(scrollT); scrollT = setTimeout(() => setCurrent(areaAtScroll()), 80); }, { passive: true });
  // A vertical mouse wheel pans sideways, unless the area under it still has room to scroll down/up.
  room.addEventListener("wheel", e => {
    if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const area = e.target.closest(".area");
    if (area && area.scrollHeight > area.clientHeight + 2) {
      const atTop = area.scrollTop <= 0, atEnd = area.scrollTop + area.clientHeight >= area.scrollHeight - 2;
      if ((e.deltaY > 0 && !atEnd) || (e.deltaY < 0 && !atTop)) return;
    }
    e.preventDefault(); room.scrollLeft += e.deltaY; hideHint();
  }, { passive: false });
  $$(".tabs button").forEach(b => b.addEventListener("click", () => { go(areaIndex(b.dataset.go)); hideHint(); }));
  // ◀ ▶ move one screen (so you can walk along the long desk), snapping to areas where they start.
  $("#prev").addEventListener("click", () => { room.scrollBy({ left: -room.clientWidth * 0.9, behavior: still() ? "auto" : "smooth" }); hideHint(); });
  $("#next").addEventListener("click", () => { room.scrollBy({ left: room.clientWidth * 0.9, behavior: still() ? "auto" : "smooth" }); hideHint(); });
  $(".bar .name").addEventListener("click", e => { e.preventDefault(); go(0); });
  addEventListener("keydown", e => {
    const ae = document.activeElement;
    if ($("#sheet").open || (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName))) return;
    if (e.key === "ArrowRight") { e.preventDefault(); $("#next").click(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); $("#prev").click(); }
  });
  const hint = $("#walk-hint");
  function hideHint() { hint.classList.add("hide"); }
  setTimeout(hideHint, 5000);

  // A few specks of dust floating in each sunbeam.
  if (!still()) $$(".beam").forEach(beam => {
    for (let k = 0; k < 9; k++) {
      const m = document.createElement("span"); m.className = "mote"; m.setAttribute("aria-hidden", "true");
      m.style.left = `calc(${beam.style.left || "auto"} + ${40 + Math.random() * 380}px)`;
      if (!beam.style.left) m.style.right = (8 + Math.random() * 30) + "%";
      m.style.top = (80 + Math.random() * 320) + "px"; m.style.animationDelay = (-Math.random() * 9) + "s";
      beam.parentElement.appendChild(m);
    }
  });

  /* ------------------------------------------------------------------
     THE SHEET (dialog) used by everything clickable
     ------------------------------------------------------------------ */
  const sheet = $("#sheet");
  function openSheet(title, html) {
    $("#sheet-title").textContent = title; $("#sheet-body").innerHTML = html; $("#sheet-body").scrollTop = 0;
    sheet.showModal();
  }
  $("#sheet-close").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", e => { if (e.target === sheet) sheet.close(); });
  const link = (href, label) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`;

  /* ------------------------------------------------------------------
     THE SHELF: each book is a 3D box (spine, top, covers) at its real
     proportions. Status shows three ways: the stamp on the front cover,
     the progress bar on the spine, and a ribbon or tabs sticking out.
     ------------------------------------------------------------------ */
  const STATUS = {
    complete:   { label: "Complete", cells: 4, pc: "#55b24a" },
    sufficient: { label: "Sufficiently complete", cells: 3, pc: "#3fa39f" },
    started:    { label: "Started", cells: 1, pc: "#e0a43a" },
    reference:  { label: "Reference copy", cells: 0, pc: "#d0503a" },
    owned:      { label: "Owned · unread", cells: 0, pc: "#9a8f7a" },
    wishlist:   { label: "Wishlist", cells: 0, pc: "#c46a8a" }
  };
  const prog = (n, pc) => `<span class="prog" style="--pc:${pc}" aria-hidden="true">${[0, 1, 2, 3].map(k => `<i class="${k < n ? "on" : ""}"></i>`).join("")}</span>`;
  const surname = a => a.split(/,|&| and /)[0].trim().split(" ").pop();
  const IN = 24;   // screen pixels per inch
  const books = N.books.map(b => {
    const [hIn, wIn] = b.size || [9.25, 7];
    const hard = b.binding === "hard";
    // Thickness from page count (~0.0021 in per page, plus boards), a little exaggerated so titles fit.
    const t = Math.max(24, Math.round(((b.pages || 400) * 0.0021 + (hard ? 0.22 : 0.08)) * IN * 1.3));
    return { ...b, hard, t, h: Math.round(hIn * IN), d: Math.round(wIn * IN) };
  });
  function bookHTML(b, i) {
    const s = STATUS[b.status] || STATUS.owned, fg = b.ink === "dark" ? "#2b1d14" : "#fff6e2";
    const fs = b.t < 26 ? 11 : b.t < 36 ? 12 : 13;
    const extras = b.status === "started" ? `<span class="ribbon" aria-hidden="true"></span>`
      : b.status === "reference" ? `<span class="tabs-ref" aria-hidden="true"><i style="left:18%;background:#ff6b6b"></i><i style="left:46%;background:#ffd93d;height:8px;top:2px"></i><i style="left:70%;background:#6bc5ff"></i></span>` : "";
    return `<div class="slot">
      <button type="button" class="book${b.status === "wishlist" ? " wish" : ""}" data-i="${i}"
        style="--t:${b.t}px;--h:${b.h}px;--d:${b.d}px;--c:${esc(b.color)};--a:${esc(b.accent)};--cdk:${Pixel.shade(b.color, -35)};--fg:${fg};--pc:${s.pc};--fs:${fs}px"
        aria-label="${esc(b.title)} by ${esc(b.author)}. ${esc(s.label)}.">
        <span class="face top" aria-hidden="true"></span>
        <span class="face back" aria-hidden="true"></span>
        <span class="face spine ${b.hard ? "hard" : "soft"}${b.t < 26 ? " thin" : ""}" aria-hidden="true">
          <span class="band"></span>${b.hard ? `<span class="band"></span>` : ""}
          <span class="txt"><span class="st">${esc(b.spine || b.title)}</span></span>
          <span class="sa">${esc(surname(b.author))}</span>${prog(s.cells, s.pc)}${b.hard ? `<span class="band" style="margin-top:6px"></span>` : ""}
        </span>
        ${extras}
        <span class="face cover${b.ink === "dark" ? " dark" : ""}" aria-hidden="true" style="background-image:url(${Pixel.cover(b)})">
          <span class="ct">${esc(b.title)}</span><span class="ca">${esc(b.author)}</span>
          <span class="stamp" style="--pc:${s.pc}">${prog(s.cells, s.pc)}${esc(s.label)}</span>
        </span>
      </button></div>`;
  }
  const SHELVES = [
    { key: "math", label: "Mathematics & theory", before: `<img class="pix" src="${Pixel.antFarm()}" width="136" height="104" alt="">`, after: `<img class="pix" data-sprite="plant" data-scale="4" alt="">` },
    { key: "ml", label: "Machine learning & systems", before: "", after: `<img class="pix" data-sprite="mug" data-scale="4" alt="">` }
  ];
  $("#books").innerHTML = SHELVES.map(sh => `<div class="shelf">
      <div class="books">${sh.before ? `<div class="slot deco-slot" aria-hidden="true">${sh.before}</div>` : ""}${books.map((b, i) => b.shelf === sh.key || (sh.key === "ml" && b.shelf !== "math") ? bookHTML(b, i) : "").join("")}
        ${sh.after ? `<div class="slot deco-slot" aria-hidden="true">${sh.after}</div>` : ""}</div>
      <div class="plank" aria-hidden="true"><span class="shelf-label">${esc(sh.label)}</span></div></div>`).join("");
  Pixel.paintSprites($("#books"));

  const reading = $("#reading");
  const summary = () => `<b>${books.length} books on the shelf</b><span class="meta">Hover a book to read its label.</span>
    <ul class="counts">${Object.entries(STATUS).map(([k, s]) => { const n = books.filter(b => b.status === k).length; return n ? `<li>${prog(s.cells, s.pc)}<span>${n} · ${esc(s.label.toLowerCase())}</span></li>` : ""; }).join("")}</ul>`;
  reading.innerHTML = summary();
  function showBook(i) {
    const b = books[i], s = STATUS[b.status] || STATUS.owned;
    reading.innerHTML = `<b>${esc(b.title)}</b><span class="meta">${esc(b.author)}</span>
      <span class="meta">${b.pages ? esc(b.pages) + " pages · " : ""}${b.hard ? "hardcover" : "paperback"}</span>
      <div class="bigprog" style="color:${s.pc === "#9a8f7a" ? "var(--ink-soft)" : "var(--ink)"}">${prog(s.cells, s.pc)}${esc(s.label)}</div>`;
  }
  $("#books").addEventListener("click", e => {
    const btn = e.target.closest(".book"); if (!btn) return;
    const slot = btn.parentElement, wasOpen = slot.classList.contains("open");
    $$(".slot.open").forEach(s => s.classList.remove("open"));
    if (!wasOpen) { slot.classList.add("open"); showBook(+btn.dataset.i); } else reading.innerHTML = summary();
  });
  $("#books").addEventListener("mouseover", e => { const btn = e.target.closest(".book"); if (btn) showBook(+btn.dataset.i); });
  $("#books").addEventListener("focusin", e => { const btn = e.target.closest(".book"); if (btn) showBook(+btn.dataset.i); });

  /* ------------------------------------------------------------------
     THE FLYER WALL + DROP-OFF BOX
     ------------------------------------------------------------------ */
  const PAPER = { cream: "#fff3d6", white: "#ffffff", yellow: "#fff1a8", blue: "#d6ecff", pink: "#ffd9e2" };
  const PIN = { red: "#c4452f", blue: "#3a6fb0", green: "#3f8a4a", brass: "#d9a441" };
  const TILT = [-2.5, 1.8, -1.2, 2.4, -1.8, 1.2];
  $("#flyer-list").innerHTML = N.flyers.map((f, i) => {
    const inner = `<span class="pin" aria-hidden="true"></span><span class="hl">${esc(f.headline)}</span><span class="sb">${esc(f.sub || "")}</span><span class="bl">${esc(f.blurb || "")}</span>
      <span class="go">${f.kind === "link" ? "Open ↗" : "Read it"}</span>
      ${f.tabs ? `<span class="tabs-tear" aria-hidden="true">${"<span>email me</span>".repeat(5)}</span>` : ""}`;
    const style = `--pp:${PAPER[f.paper] || PAPER.cream};--pc:${PIN[f.pin] || PIN.red};--r:${TILT[i % TILT.length]}deg`;
    return f.kind === "link"
      ? `<a class="flyer" style="${style}" href="${esc(f.href)}" target="_blank" rel="noopener">${inner}</a>`
      : `<button type="button" class="flyer${f.kind === "resume" ? " resume" : ""}" style="${style}" data-i="${i}">${inner}</button>`;
  }).join("");
  $("#flyer-list").addEventListener("click", e => {
    const b = e.target.closest("button.flyer"); if (!b) return;
    const f = N.flyers[+b.dataset.i];
    if (f.kind === "resume") openResume();
    else openSheet(f.headline, (f.sub ? `<p class="meta">${esc(f.sub)}</p>` : "") + (f.body || [f.blurb]).map(p => `<p>${esc(p)}</p>`).join(""));
  });
  function openResume() {
    const R = N.resume;
    const sec = (t, inner) => `<div class="resume-sec"><h3>${t}</h3>${inner}</div>`;
    openSheet("Brandon Gomes · Résumé",
      `<p class="links">${link("mailto:" + N.email, N.email)}${link(N.linkedin, "LinkedIn")}${link(N.github, "GitHub")}${R.pdf ? link(R.pdf, "PDF copy") : ""}</p>` +
      sec("Education", R.education.map(e => `<div class="row"><b>${esc(e.what)}</b><span class="meta">${esc(e.when)}</span></div><p class="meta">${esc(e.where)}${e.note ? " · " + esc(e.note) : ""}</p>`).join("")) +
      sec("Experience", R.experience.map(x => `<div class="row"><b>${esc(x.org)} · ${esc(x.role)}</b><span class="meta">${esc(x.when)}</span></div><p class="meta">${esc(x.where)}</p><ul>${x.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>`).join("")) +
      sec("Projects", `<ul>${R.projects.map(p => `<li>${esc(p)}</li>`).join("")}</ul>`) +
      sec("Skills", R.skills.map(([k, v]) => `<p><b>${esc(k)}:</b> ${esc(v)}</p>`).join("")) +
      sec("Activities", `<p>${esc(R.activities)}</p>`));
  }
  $("#dropbox").addEventListener("click", () => openSheet("The drop-off box",
    `<p>If something in the nook helped you, made you laugh, or you'd just like to keep the GPUs warm and the coffee hot, you can leave a tip on Ko-fi.</p>
     <p>It's completely optional. A comment on one of the board's posts makes my day too.</p>
     <p><a class="btn pxb" href="${esc(N.kofi)}" target="_blank" rel="noopener">Leave a tip on Ko-fi ↗</a></p>`));

  /* ------------------------------------------------------------------
     THE DISCUSSION BOARD: a wide whiteboard. Sticky notes (blog posts)
     land in a loose grid of cells, nudged and tilted so it looks hand-placed;
     a few marker doodles fill some of the empty cells.
     ------------------------------------------------------------------ */
  const wb = $("#wb");
  let posts = [];
  const NOTE_CELL = 176;
  const DOODLES = [
    `<svg width="140" height="104" viewBox="0 0 140 104" shape-rendering="crispEdges" fill="none" stroke="#c0392b" stroke-width="4" stroke-linecap="square"><path d="M10 6 V92 H134"/><path d="M16 14 L30 52 L44 70 L62 80 L86 86 L120 88" stroke="#2f5fb3"/><text x="70" y="40" fill="#2f5fb3" stroke="none" font-family="VT323, monospace" font-size="24">loss ↓</text></svg>`,
    `<svg width="130" height="80" viewBox="0 0 130 80" fill="none" stroke="#2e8b57" stroke-width="4" stroke-linecap="round"><circle cx="26" cy="44" r="14"/><circle cx="52" cy="44" r="9"/><circle cx="74" cy="42" r="12"/><path d="M84 32 L96 14 M84 34 L104 22 M40 52 L30 74 M52 54 L52 76 M62 52 L74 74 M40 36 L30 14 M52 34 L52 12 M62 34 L72 12"/><text x="92" y="70" fill="#2e8b57" stroke="none" font-family="VT323, monospace" font-size="22">hi!</text></svg>`,
    `<svg width="150" height="60" viewBox="0 0 150 60"><text x="4" y="40" fill="#2f5fb3" font-family="VT323, monospace" font-size="34">∀ε &gt; 0 ∃δ…</text></svg>`,
    `<svg width="150" height="90" viewBox="0 0 150 90"><text x="4" y="26" fill="#444" font-family="VT323, monospace" font-size="24">TODO:</text><text x="4" y="52" fill="#444" font-family="VT323, monospace" font-size="22">☐ write more</text><text x="4" y="76" fill="#444" font-family="VT323, monospace" font-size="22">☑ coffee</text></svg>`
  ];
  const NOTE_COLORS = { ...Blog.COLORS, purple: "#dccbff" };
  function layoutBoard() {
    const W = wb.clientWidth, cols = Math.max(2, Math.floor((W - 40) / NOTE_CELL));
    const items = [...posts.map((p, i) => ({ post: p, i })), { all: true }];
    const reserved = new Set(["0,0", "1,0", "2,0"].slice(0, Math.min(3, cols - 1)));   // header corner
    wb.style.height = "";
    const baseH = wb.clientHeight;
    let rows = Math.max(2, Math.floor((baseH - 30) / NOTE_CELL));
    const free = () => { const c = []; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (!reserved.has(x + "," + y)) c.push([x, y]); return c; };
    while (free().length < items.length + 2) rows++;                                       // grow the board if it fills up
    if (rows * NOTE_CELL + 40 > baseH) wb.style.height = rows * NOTE_CELL + 40 + "px";
    const r = Pixel.rng(17), cells = free();
    for (let k = cells.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [cells[k], cells[j]] = [cells[j], cells[k]]; }   // shuffle
    const ox = (W - cols * NOTE_CELL) / 2 + 10, pos = ([x, y]) => [ox + x * NOTE_CELL + (r() - .5) * 30, 26 + y * NOTE_CELL + (r() - .5) * 26];
    const html = items.map((it, k) => {
      const [x, y] = pos(cells[k]), rot = ((r() - .5) * 12).toFixed(1);
      if (it.all) return `<a class="sticky all" href="blog.html" style="left:${x}px;top:${y}px;--r:${rot}deg;--nc:transparent"><b>All posts →</b><span class="meta" style="margin:6px 0 0">the whole archive</span></a>`;
      const p = it.post, c = NOTE_COLORS[p.note_color] || Object.values(NOTE_COLORS)[it.i % 6];
      return `<a class="sticky" href="blog.html?p=${encodeURIComponent(p.slug)}" style="left:${x}px;top:${y}px;--r:${rot}deg;--nc:${c}">
        <b>${esc(p.title)}</b><span class="meta">${esc(Blog.fmtDate(p.created_at))} · ${p.comment_count || 0} comment${p.comment_count === 1 ? "" : "s"}</span></a>`;
    });
    // marker doodles in some of the leftover cells
    const left = cells.slice(items.length);
    const doodles = DOODLES.slice(0, Math.min(DOODLES.length, left.length)).map((d, k) => { const [x, y] = pos(left[k]); return `<div class="doodle" aria-hidden="true" style="left:${x}px;top:${y + 16}px">${d}</div>`; });
    $$(".sticky, .doodle:not(.h)", wb).forEach(n => n.remove());
    wb.insertAdjacentHTML("beforeend", doodles.join("") + html.join(""));
  }
  Blog.listPosts().then(list => {
    posts = list;
    $("#post-count").textContent = posts.length ? `${posts.length} note${posts.length === 1 ? "" : "s"} pinned` : "nothing pinned yet";
    $("#board-demo").hidden = Blog.live;
    layoutBoard();
    new ResizeObserver(() => layoutBoard()).observe(wb.parentElement);
  }).catch(err => {
    console.error(err);
    wb.insertAdjacentHTML("beforeend", `<p class="sticky" style="left:40px;top:120px;--nc:#ffe98a;--r:-3deg"><b>The notes blew off the board. Try again in a bit.</b></p>`);
  });

  /* ------------------------------------------------------------------
     THE RESEARCH DESK: one long tabletop in perspective. Each group
     (folders, course papers, notebooks) gets its own stretch of table,
     items scattered in two loose rows; the table grows with what's on it.
     ------------------------------------------------------------------ */
  const papers = Object.fromEntries((N.readingList || []).map(p => [p.id, p]));
  const cite = p => `<li class="cite">${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener"><b>${esc(p.title)}</b></a>` : `<b>${esc(p.title)}</b>`}
      <span class="meta">${esc(p.authors)} · ${esc(p.venue || "")} ${esc(p.year || "")}</span>${p.note ? `<small>${esc(p.note)}</small>` : ""}${p.example ? ` <span class="tag ex">example</span>` : ""}</li>`;
  const citeBlock = ids => { const list = (ids || []).map(id => papers[id]).filter(Boolean); return list.length ? `<h3>Papers behind this</h3><ul class="cites">${list.map(cite).join("")}</ul>` : ""; };
  const linkRow = links => links && links.length ? `<p class="links">${links.map(l => link(l.href, l.label + " ↗")).join("")}</p>` : "";

  const KIND = {            // footprint w × depth, and height (thickness) in px
    folder: { w: 210, dp: 150, hz: 8 },
    course: { w: 160, dp: 205, hz: 3 },
    nb:     { w: 142, dp: 192, hz: 20 },
    pile:   { w: 172, dp: 214, hz: 16 }
  };
  const box = (kind, top, style, label, data) => `<button type="button" class="thing ${kind}" style="${style};--w:${KIND[kind].w}px;--dp:${KIND[kind].dp}px;--hz:${KIND[kind].hz}px" aria-label="${esc(label)}" ${data}>
      <span class="shadow" aria-hidden="true"></span>${kind === "pile" ? `<span class="loose" style="transform:translateZ(5px) rotate(-6deg) translate(-10px,6px)"></span><span class="loose" style="transform:translateZ(10px) rotate(5deg) translate(8px,-4px)"></span>` : ""}
      <span class="f3 bk" aria-hidden="true"></span><span class="f3 lf" aria-hidden="true"></span><span class="f3 rt" aria-hidden="true"></span><span class="f3 fr" aria-hidden="true"></span>
      ${top}</button>`;
  const nPapers = (N.readingList || []).length;
  const GROUPS = [
    { label: "Ongoing research", kind: "folder", items: N.folders.map((f, i) => ({ html: s => box("folder", `<span class="f3 t" data-tab="${esc(f.tab || "")}"><b>${esc(f.title)}</b><span class="meta">${esc(f.status || "")}</span></span>`, s, "Research folder: " + f.title, `data-k="folder" data-i="${i}"`) })) },
    { label: "Courses", kind: "course", items: N.courses.map((c, i) => ({ html: s => box("course", `<span class="f3 t"><b>${esc(c.title)}</b><span class="meta">${esc(c.where)}</span><span class="seal" aria-hidden="true"></span></span>`, s, "Course: " + c.title, `data-k="course" data-i="${i}"`) })) },
    { label: "Field notebooks", kind: "nb", items: [
      ...N.notebooks.map((n, i) => ({ html: s => box("nb", `<span class="f3 t" style="--nbc:${esc(n.cover || "#5a6b3a")}"><b class="lab">${esc(n.title)}</b><span class="meta">${n.entries.length} entr${n.entries.length === 1 ? "y" : "ies"}</span></span>`, s + `;--nbc:${esc(n.cover || "#5a6b3a")}`, "Field notebook: " + n.title, `data-k="nb" data-i="${i}"`) })),
      ...(nPapers ? [{ kind: "pile", html: s => box("pile", `<span class="f3 t"><b>Paper pile</b><span class="meta">${nPapers} papers I've read</span></span>`, s, "Paper pile: every paper I've read", `data-k="pile"`) }] : [])] }
  ];
  function layoutDesk() {
    const r = Pixel.rng(23), D = 540, things = [], stands = [];
    let mugX = null;
    let x = 60;
    GROUPS.forEach(g => {
      stands.push({ x: x, y: 268, html: `<div class="tent">${esc(g.label)}</div>`, h: 36 });
      x += 30;
      g.items.forEach((it, i) => {
        const k = KIND[it.kind || g.kind], col = Math.floor(i / 2), row = i % 2;
        const ix = x + col * (k.w + 46) + (row ? 34 : 0) + (r() - .5) * 26;
        const iy = row ? D - k.dp - 26 - r() * 24 : 26 + r() * 28;
        const rot = ((r() - .5) * 26).toFixed(1);
        things.push(it.html(`--x:${ix.toFixed(0)}px;--y:${iy.toFixed(0)}px;--r:${rot}deg`));
      });
      const maxW = Math.max(...g.items.map(it => KIND[it.kind || g.kind].w));
      x += Math.ceil(g.items.length / 2) * (maxW + 46) + 70;
      if (mugX === null) { mugX = x - 60; x += 40; }       // leave a gap for the mug after the first group
    });
    // decor: the lamp at the back, a mug between groups, the cat asleep at the far end
    const spr = (name, k) => { const s = Pixel.sprite(name); return { w: s.w * k, h: s.h * k, src: s.src }; };
    const lamp = spr("lamp", 10), mug = spr("mug", 7), cat = spr("cat", 8);
    stands.push({ x: x - 10, y: 150, html: `<img class="pix" src="${lamp.src}" width="${lamp.w}" height="${lamp.h}" alt="">`, h: lamp.h });
    stands.push({ x: x + 10, y: 500, html: `<img class="pix" src="${cat.src}" width="${cat.w}" height="${cat.h}" alt="">`, h: cat.h });
    stands.push({ x: mugX, y: 300, html: `<img class="pix" src="${mug.src}" width="${mug.w}" height="${mug.h}" alt="">`, h: mug.h });
    const tableW = Math.max(x + cat.w + 80, room.clientWidth - 80);
    const top = $("#tabletop");
    top.style.width = tableW + "px";
    top.style.backgroundImage = `url(${Pixel.wood("#a86f3d", 4)})`;
    $$(".thing, .stand", top).forEach(n => n.remove());
    top.insertAdjacentHTML("beforeend", things.join("") + stands.map(s => `<div class="stand" aria-hidden="true" style="--x:${s.x}px;--y:${s.y - s.h}px">${s.html}</div>`).join(""));
    // the desk area is as wide as the table (plus margins), never narrower than the screen
    $("#desk").style.flexBasis = Math.max(room.clientWidth, tableW + 2 * Math.max(20, innerWidth * 0.04)) + "px";
  }
  layoutDesk();
  addEventListener("resize", () => { layoutDesk(); });

  $("#tabletop").addEventListener("click", e => {
    const b = e.target.closest(".thing"); if (!b) return;
    const i = +b.dataset.i;
    if (b.dataset.k === "folder") { const f = N.folders[i];
      openSheet(f.title, `<p><span class="tag">${esc(f.status || "ongoing")}</span></p><p>${esc(f.summary || "")}</p>`
        + (f.notes && f.notes.length ? `<h3>Notes</h3><ul>${f.notes.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "")
        + (f.questions && f.questions.length ? `<h3>Open questions</h3><ul>${f.questions.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "")
        + citeBlock(f.reads) + linkRow(f.links)); }
    if (b.dataset.k === "course") { const c = N.courses[i];
      openSheet(c.title, `<p class="meta">${esc(c.where)} · ${esc(c.when || "")}</p><p>${esc(c.note || "")}</p>${c.link ? `<p class="links">${link(c.link, "Credential ↗")}</p>` : ""}`); }
    if (b.dataset.k === "nb") { const n = N.notebooks[i];
      openSheet(n.title, n.entries.map(en => `<div class="entry"><p class="meta">${esc(en.date || "")}</p><p>${esc(en.text)}</p>
        ${en.media && en.media.length ? `<div class="media">${en.media.map(media).join("")}</div>` : ""}${linkRow(en.links)}</div>`).join("") + citeBlock(n.reads)); }
    if (b.dataset.k === "pile") openPile();
  });
  const media = m => m.type === "image" ? `<img src="${esc(m.src)}" alt="${esc(m.alt || "")}" loading="lazy">`
    : m.type === "video" ? `<video src="${esc(m.src)}" controls preload="metadata" playsinline></video>`
    : m.type === "youtube" ? `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(m.id)}" title="${esc(m.title || "Video")}" allowfullscreen loading="lazy"></iframe>` : "";
  function openPile() {
    const used = {};
    [...N.folders, ...N.notebooks].forEach(x => (x.reads || []).forEach(id => (used[id] = used[id] || []).push(x.title)));
    openSheet("The paper pile", `<p>Papers I've read, and which projects they fed into.</p><ul class="cites">${(N.readingList || []).map(p =>
      cite(p).replace("</li>", used[p.id] ? `<small>Used in: ${used[p.id].map(esc).join(", ")}</small></li>` : "</li>")).join("")}</ul>`);
  }

  // Start where the link points (index.html#board from the blog), else at the shelf.
  const start = location.hash && areas.some(a => "#" + a.id === location.hash) ? areaIndex(location.hash.slice(1)) : 0;
  requestAnimationFrame(() => go(start, false));
}
