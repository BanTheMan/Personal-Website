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
  const wait = ms => new Promise(r => setTimeout(r, still() ? 0 : ms));
  let toastT;
  const toast = msg => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 3000); };

  Pixel.paintSprites();

  /* ------------------------------------------------------------------
     THE DOOR: open/closed sign follows the visitor's clock
     ------------------------------------------------------------------ */
  const h = new Date().getHours(), { open: o, close: c } = N.hours;
  const isOpen = o <= c ? (h >= o && h < c) : (h >= o || h < c);
  $("#status").classList.toggle("closed", !isOpen);
  $("#status span").textContent = isOpen ? "Open now · come on in" : "Technically closed · the door's unlocked anyway";

  const scene = $("#door-scene"), doors = $("#enter"), nook = $("#nook"), room = $("#room");
  const areas = $$(".area", room);
  const areaIndex = id => Math.max(0, areas.findIndex(a => a.id === id));
  let inside = false;

  async function enter(targetId, instant) {
    if (inside) return;
    inside = true;
    if (!instant) { doors.classList.add("open"); await wait(950); }
    nook.hidden = false;
    go(areaIndex(targetId || "shelf"), false);
    scene.classList.add("gone");
    await wait(instant ? 0 : 650);
    scene.hidden = true;
    $(".plaque", areas[current]).setAttribute("tabindex", "-1");
    $(".plaque", areas[current]).focus({ preventScroll: true });
    showHint();
  }
  async function leave() {
    inside = false;
    scene.hidden = false; void scene.offsetWidth;
    scene.classList.remove("gone");
    await wait(300);
    nook.hidden = true; doors.classList.remove("open");
    history.replaceState(null, "", location.pathname + location.search);
    doors.focus();
  }
  doors.addEventListener("click", () => enter("shelf"));
  $("#leave").addEventListener("click", leave);

  /* ------------------------------------------------------------------
     MOVING AROUND THE ROOM: one wide room, one area per screen width
     ------------------------------------------------------------------ */
  let current = 0;
  function go(i, smooth = true) {
    i = Math.max(0, Math.min(areas.length - 1, i));
    room.scrollTo({ left: areas[i].offsetLeft, behavior: smooth && !still() ? "smooth" : "auto" });
    setCurrent(i);
  }
  function setCurrent(i) {
    current = i;
    $$(".tabs button").forEach(b => b.setAttribute("aria-current", String(b.dataset.go === areas[i].id)));
    $("#prev").disabled = i === 0; $("#next").disabled = i === areas.length - 1;
    if (inside) history.replaceState(null, "", "#" + areas[i].id);
  }
  let scrollT;
  room.addEventListener("scroll", () => { clearTimeout(scrollT); scrollT = setTimeout(() => {
    const i = Math.round(room.scrollLeft / room.clientWidth); if (i !== current) setCurrent(i); }, 80); }, { passive: true });
  addEventListener("resize", () => go(current, false));
  $$(".tabs button").forEach(b => b.addEventListener("click", () => { go(areaIndex(b.dataset.go)); hideHint(); }));
  $("#prev").addEventListener("click", () => { go(current - 1); hideHint(); });
  $("#next").addEventListener("click", () => { go(current + 1); hideHint(); });
  $(".bar .name").addEventListener("click", e => { e.preventDefault(); go(0); });
  addEventListener("keydown", e => {
    const ae = document.activeElement, typing = ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName);
    if ($("#sheet").open || typing) return;
    if (!inside && e.key === "Enter" && ae === document.body) { e.preventDefault(); enter("shelf"); return; }
    if (inside && e.key === "ArrowRight") { e.preventDefault(); go(current + 1); hideHint(); }
    if (inside && e.key === "ArrowLeft") { e.preventDefault(); go(current - 1); hideHint(); }
  });
  function showHint() { const w = $("#walk-hint"); w.classList.remove("hide"); setTimeout(hideHint, 4500); }
  function hideHint() { $("#walk-hint").classList.add("hide"); }

  // Coming back from the blog (index.html#board) skips the door.
  if (location.hash && areas.some(a => "#" + a.id === location.hash)) enter(location.hash.slice(1), true);
  else { scene.hidden = false; doors.focus({ preventScroll: true }); }

  // A few specks of dust floating in each sunbeam.
  if (!still()) $$(".beam").forEach(beam => {
    const area = beam.parentElement;
    for (let k = 0; k < 9; k++) {
      const m = document.createElement("span"); m.className = "mote"; m.setAttribute("aria-hidden", "true");
      m.style.left = (parseFloat(beam.style.left || "40") + 6 + Math.random() * 30) + "%";
      m.style.top = (80 + Math.random() * 320) + "px"; m.style.animationDelay = (-Math.random() * 9) + "s";
      area.appendChild(m);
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
     THE SHELF
     ------------------------------------------------------------------ */
  const STATUS = {
    complete: { label: "Complete", rb: "#4f9f45" },
    sufficient: { label: "Sufficiently complete", rb: "#3f8a87" },
    started: { label: "Started", rb: "#e0a43a" },
    reference: { label: "Kept for reference", rb: "#b8503a" },
    owned: { label: "Owned, not started", rb: "" },
    wishlist: { label: "Wishlist (faded copy)", rb: "" }
  };
  const surname = a => a.split(/,|&| and /)[0].trim().split(" ").pop();
  const books = N.books;
  // Books go onto three shelves, each with a little something at the end.
  const SHELF_DECO = ["plant", "mug", "ant"];
  const perShelf = Math.ceil(books.length / 3);
  const bookHTML = (b, i) => {
    const s = STATUS[b.status] || STATUS.owned, fg = b.ink === "dark" ? "#2b1d14" : "#fff6e2";
    return `<div class="slot" style="--t:${b.thick || 32}px">
      <button type="button" class="book${b.status === "wishlist" ? " wish" : ""}" data-i="${i}"
        style="--t:${b.thick || 32}px;--h:${b.tall || 180}px;--c:${esc(b.color)};--a:${esc(b.accent)};--fg:${fg};--rb:${s.rb || "transparent"}"
        aria-label="${esc(b.title)} by ${esc(b.author)}. ${esc(s.label)}.">
        <span class="face spine" aria-hidden="true">${s.rb ? `<span class="ribbon"></span>` : ""}<span class="st">${esc(b.spine || b.title)}</span><span class="sa">${esc(surname(b.author))}</span></span>
        <span class="face cover${b.ink === "dark" ? " dark" : ""}" aria-hidden="true" style="background-image:url(${Pixel.cover(b)})"><span class="ct">${esc(b.title)}</span><span class="ca">${esc(b.author)}</span></span>
      </button></div>`;
  };
  $("#books").innerHTML = [0, 1, 2].map(k => `<div class="books">${books.slice(k * perShelf, (k + 1) * perShelf).map((b, j) => bookHTML(b, k * perShelf + j)).join("")}
      <div class="slot deco-slot" aria-hidden="true"><img class="pix" data-sprite="${SHELF_DECO[k]}" data-scale="4" alt=""></div></div>`).join("");
  Pixel.paintSprites($("#books"));
  const counts = Object.keys(STATUS).map(k => [k, books.filter(b => b.status === k).length]).filter(x => x[1]);
  const summary = `<b>${books.length} books on the shelf</b><span class="meta">${counts.map(([k, n]) => `${n} ${STATUS[k].label.split(" (")[0].toLowerCase()}`).join(" · ")}</span>`;
  const reading = $("#reading");
  reading.innerHTML = summary;
  function showBook(i) {
    const b = books[i], s = STATUS[b.status] || STATUS.owned;
    reading.innerHTML = `<b>${esc(b.title)}</b><span class="meta">${esc(b.author)}</span><span class="tag" style="margin-top:8px">${esc(s.label)}</span>`;
  }
  $("#books").addEventListener("click", e => {
    const btn = e.target.closest(".book"); if (!btn) return;
    const slot = btn.parentElement, wasOpen = slot.classList.contains("open");
    $$(".slot.open").forEach(s => s.classList.remove("open"));
    if (!wasOpen) { slot.classList.add("open"); showBook(+btn.dataset.i); } else reading.innerHTML = summary;
  });
  $("#books").addEventListener("mouseover", e => { const btn = e.target.closest(".book"); if (btn) showBook(+btn.dataset.i); });
  $("#books").addEventListener("focusin", e => { const btn = e.target.closest(".book"); if (btn) showBook(+btn.dataset.i); });
  $("#legend").innerHTML = Object.values(STATUS).map(s => `<li><i class="${s.rb ? "" : "none"}" style="--rb:${s.rb}"></i>${esc(s.label)}</li>`).join("");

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
     THE DISCUSSION BOARD: sticky notes are blog posts
     ------------------------------------------------------------------ */
  const NOTE_TILT = [-3, 2, -1.5, 3, -2.5, 1.5, -1, 2.5];
  Blog.listPosts().then(posts => {
    $("#post-count").textContent = posts.length ? `${posts.length} pinned` : "";
    $("#board-demo").hidden = Blog.live;
    $("#notes").innerHTML = posts.map((p, i) => `
      <a class="note" href="blog.html?p=${encodeURIComponent(p.slug)}" style="--nc:${Blog.COLORS[p.note_color] || Blog.COLORS.yellow};--r:${NOTE_TILT[i % NOTE_TILT.length]}deg">
        <b>${esc(p.title)}</b><span class="meta">${esc(Blog.fmtDate(p.created_at))} · ${p.comment_count || 0} comment${p.comment_count === 1 ? "" : "s"}</span></a>`).join("")
      + `<a class="note all" href="blog.html"><b>All posts →</b><span class="meta">the whole archive</span></a>`;
  }).catch(err => {
    console.error(err);
    $("#notes").innerHTML = `<p class="meta" style="color:#e9f3e4">The notes blew off the board (couldn't load posts). Try again in a bit.</p>`;
  });

  /* ------------------------------------------------------------------
     THE RESEARCH DESK: folders, course papers, field notebooks, paper pile
     ------------------------------------------------------------------ */
  const papers = Object.fromEntries((N.readingList || []).map(p => [p.id, p]));
  const cite = p => `<li class="cite">${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener"><b>${esc(p.title)}</b></a>` : `<b>${esc(p.title)}</b>`}
      <span class="meta">${esc(p.authors)} · ${esc(p.venue || "")} ${esc(p.year || "")}</span>${p.note ? `<small>${esc(p.note)}</small>` : ""}${p.example ? ` <span class="tag ex">example</span>` : ""}</li>`;
  const citeBlock = ids => { const list = (ids || []).map(id => papers[id]).filter(Boolean); return list.length ? `<h3>Papers behind this</h3><ul class="cites">${list.map(cite).join("")}</ul>` : ""; };
  const linkRow = links => links && links.length ? `<p class="links">${links.map(l => link(l.href, l.label + " ↗")).join("")}</p>` : "";

  const TILTS = [-2, 1.5, -1, 2, -1.5];
  $("#folder-list").innerHTML = N.folders.map((f, i) => `<button type="button" class="item folder" data-i="${i}" style="--r:${TILTS[i % 5]}deg">
      <span class="ftab">${esc(f.tab || "")}</span><b>${esc(f.title)}</b><span class="meta">${esc(f.status || "")}</span></button>`).join("");
  $("#course-list").innerHTML = N.courses.map((c, i) => `<button type="button" class="item course" data-i="${i}" style="--r:${TILTS[(i + 2) % 5]}deg">
      <b>${esc(c.title)}</b><span class="meta">${esc(c.where)}</span><span class="seal" aria-hidden="true"></span></button>`).join("");
  const nPapers = (N.readingList || []).length;
  $("#notebook-list").innerHTML = N.notebooks.map((n, i) => `<button type="button" class="item nb" data-i="${i}" style="--nbc:${esc(n.cover || "#5a6b3a")};--r:${TILTS[(i + 1) % 5]}deg">
      <b class="lab">${esc(n.title)}</b><span class="meta">${n.entries.length} entr${n.entries.length === 1 ? "y" : "ies"}</span></button>`).join("")
    + (nPapers ? `<button type="button" class="item pile" id="pile" style="--r:2deg"><span></span><span></span><span><b>Paper pile</b><span class="meta">${nPapers} papers I've read</span></span></button>` : "");

  $("#folder-list").addEventListener("click", e => {
    const b = e.target.closest(".folder"); if (!b) return; const f = N.folders[+b.dataset.i];
    openSheet(f.title, `<p><span class="tag">${esc(f.status || "ongoing")}</span></p><p>${esc(f.summary || "")}</p>`
      + (f.notes && f.notes.length ? `<h3>Notes</h3><ul>${f.notes.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "")
      + (f.questions && f.questions.length ? `<h3>Open questions</h3><ul>${f.questions.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "")
      + citeBlock(f.reads) + linkRow(f.links));
  });
  $("#course-list").addEventListener("click", e => {
    const b = e.target.closest(".course"); if (!b) return; const c = N.courses[+b.dataset.i];
    openSheet(c.title, `<p class="meta">${esc(c.where)} · ${esc(c.when || "")}</p><p>${esc(c.note || "")}</p>${c.link ? `<p class="links">${link(c.link, "Credential ↗")}</p>` : ""}`);
  });
  const media = m => m.type === "image" ? `<img src="${esc(m.src)}" alt="${esc(m.alt || "")}" loading="lazy">`
    : m.type === "video" ? `<video src="${esc(m.src)}" controls preload="metadata" playsinline></video>`
    : m.type === "youtube" ? `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(m.id)}" title="${esc(m.title || "Video")}" allowfullscreen loading="lazy"></iframe>` : "";
  $("#notebook-list").addEventListener("click", e => {
    if (e.target.closest("#pile")) return openPile();
    const b = e.target.closest(".nb"); if (!b) return; const n = N.notebooks[+b.dataset.i];
    openSheet(n.title, n.entries.map(en => `<div class="entry"><p class="meta">${esc(en.date || "")}</p><p>${esc(en.text)}</p>
        ${en.media && en.media.length ? `<div class="media">${en.media.map(media).join("")}</div>` : ""}${linkRow(en.links)}</div>`).join("")
      + citeBlock(n.reads));
  });
  function openPile() {
    const used = {};
    [...N.folders, ...N.notebooks].forEach(x => (x.reads || []).forEach(id => (used[id] = used[id] || []).push(x.title)));
    openSheet("The paper pile", `<p>Papers I've read, and which projects they fed into.</p><ul class="cites">${(N.readingList || []).map(p =>
      cite(p).replace("</li>", used[p.id] ? `<small>Used in: ${used[p.id].map(esc).join(", ")}</small></li>` : "</li>")).join("")}</ul>`);
  }
}
