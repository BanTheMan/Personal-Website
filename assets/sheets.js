/* ==========================================================================
   SHEETS.JS: the sheet of paper that opens when you click a folder, notebook,
   course, flyer or the résumé. Shared by index.html and room.html; both pages
   need the <dialog id="sheet"> markup.
   ========================================================================== */
window.Sheets = (function () {
  const N = window.NOOK, esc = Blog.esc;
  const sheet = document.getElementById("sheet"), titleEl = document.getElementById("sheet-title"), bodyEl = document.getElementById("sheet-body");
  function open(title, html) {
    titleEl.textContent = title; bodyEl.innerHTML = html;
    sheet.showModal(); bodyEl.scrollTop = 0;
  }
  document.getElementById("sheet-close").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", e => { if (e.target === sheet) sheet.close(); });
  sheet.addEventListener("close", () => { if (!sheet.open) bodyEl.innerHTML = ""; });   // stops any video that was playing
  const link = (href, label) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`;

  const papers = Object.fromEntries((N.readingList || []).map(p => [p.id, p]));
  const cite = p => `<li class="cite">${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener"><b>${esc(p.title)}</b></a>` : `<b>${esc(p.title)}</b>`}
      <span class="meta">${esc(p.authors)} · ${esc(p.venue || "")} ${esc(p.year || "")}</span>${p.note ? `<small>${esc(p.note)}</small>` : ""}${p.example ? ` <span class="tag ex">example</span>` : ""}</li>`;
  const citeBlock = ids => { const list = (ids || []).map(id => papers[id]).filter(Boolean); return list.length ? `<h3>Papers behind this</h3><ul class="cites">${list.map(cite).join("")}</ul>` : ""; };
  const linkRow = links => links && links.length ? `<p class="links">${links.map(l => link(l.href, l.label + " ↗")).join("")}</p>` : "";

  const player = (id, title, autoplay) => `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}${autoplay ? "?autoplay=1" : ""}" title="${esc(title || "Video")}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="lazy"></iframe>`;
  const media = m => m.type === "image" ? `<img src="${esc(m.src)}" alt="${esc(m.alt || "")}" loading="lazy">`
    : m.type === "video" ? `<video src="${esc(m.src)}" controls preload="metadata" playsinline></video>`
    : m.type === "youtube" ? player(m.id, m.title) : "";

  function resume() {
    const R = N.resume;
    const sec = (t, inner) => `<div class="resume-sec"><h3>${t}</h3>${inner}</div>`;
    open("Brandon Gomes · Résumé",
      `<p class="links">${link("mailto:" + N.email, N.email)}${link(N.linkedin, "LinkedIn")}${link(N.github, "GitHub")}${R.pdf ? link(R.pdf, "PDF copy") : ""}</p>` +
      sec("Education", R.education.map(e => `<div class="row"><b>${esc(e.what)}</b><span class="meta">${esc(e.when)}</span></div><p class="meta">${esc(e.where)}${e.note ? " · " + esc(e.note) : ""}</p>`).join("")) +
      sec("Experience", R.experience.map(x => `<div class="row"><b>${esc(x.org)} · ${esc(x.role)}</b><span class="meta">${esc(x.when)}</span></div><p class="meta">${esc(x.where)}</p><ul>${x.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>`).join("")) +
      sec("Projects", `<ul>${R.projects.map(p => `<li>${esc(p)}</li>`).join("")}</ul>`) +
      sec("Skills", R.skills.map(([k, v]) => `<p><b>${esc(k)}:</b> ${esc(v)}</p>`).join("")) +
      sec("Activities", `<p>${esc(R.activities)}</p>`));
  }
  function folder(i) {
    const f = N.folders[i];
    open(f.title, `<p><span class="tag">${esc(f.status || "ongoing")}</span></p><p>${esc(f.summary || "")}</p>`
      + (f.notes && f.notes.length ? `<h3>Notes</h3><ul>${f.notes.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "")
      + (f.questions && f.questions.length ? `<h3>Open questions</h3><ul>${f.questions.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "")
      + citeBlock(f.reads) + linkRow(f.links));
  }
  function course(i) {
    const c = N.courses[i];
    open(c.title, `<p class="meta">${esc(c.where)} · ${esc(c.when || "")}</p><p>${esc(c.note || "")}</p>${c.link ? `<p class="links">${link(c.link, "Credential ↗")}</p>` : ""}`);
  }
  function notebook(i) {
    const n = N.notebooks[i];
    open(n.title, n.entries.map(en => `<div class="entry"><p class="meta">${esc(en.date || "")}</p><p>${esc(en.text)}</p>
      ${en.media && en.media.length ? `<div class="media">${en.media.map(media).join("")}</div>` : ""}${linkRow(en.links)}</div>`).join("") + citeBlock(n.reads));
  }
  function pile() {
    const used = {};
    [...N.folders, ...N.notebooks].forEach(x => (x.reads || []).forEach(id => (used[id] = used[id] || []).push(x.title)));
    open("The paper pile", `<p>Papers I've read, and which projects they fed into.</p><ul class="cites">${(N.readingList || []).map(p =>
      cite(p).replace("</li>", used[p.id] ? `<small>Used in: ${used[p.id].map(esc).join(", ")}</small></li>` : "</li>")).join("")}</ul>`);
  }
  const tip = () => open("The drop-off box",
    `<p>If something in the nook helped you, made you laugh, or you'd just like to keep the GPUs warm and the coffee hot, you can leave a tip on Ko-fi.</p>
     <p>It's completely optional. A comment on one of the board's posts makes my day too.</p>
     <p><a class="btn pxb" href="${esc(N.kofi)}" target="_blank" rel="noopener">Leave a tip on Ko-fi ↗</a></p>`);

  return { open, player, resume, folder, course, notebook, pile, tip };
})();
