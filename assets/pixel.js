/* ==========================================================================
   PIXEL.JS: tiny pixel-art helpers
   - Pixel.sprite(name): turns a text map (one character per pixel) into an image
   - Pixel.cover(book):  draws an original pixel book cover from the book's colors
   Images are drawn small on a <canvas> and scaled up in CSS with
   image-rendering: pixelated, which keeps the pixels crisp.
   ========================================================================== */
window.Pixel = (function () {
  // Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour.
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = v => Math.max(0, Math.min(255, Math.round(v + amt * (amt > 0 ? (255 - v) : v) / 100)));
    return "#" + [n >> 16, (n >> 8) & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, "0")).join("");
  }
  // Seeded random numbers, so each book's texture is the same on every visit.
  function rng(seed) {
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

  // A little drawing kit that works one pixel at a time.
  function kit(ctx) {
    const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
    const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const box = (x, y, w, h, c) => { rect(x, y, w, 1, c); rect(x, y + h - 1, w, 1, c); rect(x, y, 1, h, c); rect(x + w - 1, y, 1, h, c); };
    function line(x0, y0, x1, y1, c) { // Bresenham's line
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) { px(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
    }
    function circ(cx, cy, r, c, fill) { // midpoint circle
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        const d = x * x + y * y;
        if (fill ? d <= r * r + r : (d <= r * r + r && d >= r * r - r)) px(cx + x, cy + y, c);
      }
    }
    const dot = (x, y, c) => rect(x - 1, y - 1, 2, 2, c);
    return { px, rect, box, line, circ, dot };
  }

  /* ---------- Cover motifs: each draws a ~22px picture centred on (cx, cy) ---------- */
  const MOTIFS = {
    net(g, cx, cy, A, L) {
      const layers = [[-7, 0, 7], [-9, -3, 3, 9], [-4, 4]];
      const xs = [cx - 9, cx, cx + 9];
      layers.forEach((ys, i) => { if (i < 2) ys.forEach(y => layers[i + 1].forEach(y2 => g.line(xs[i], cy + y, xs[i + 1], cy + y2, L))); });
      layers.forEach((ys, i) => ys.forEach(y => g.rect(xs[i] - 1, cy + y - 1, 3, 3, A)));
    },
    bell(g, cx, cy, A, L) {
      g.line(cx - 11, cy + 7, cx + 11, cy + 7, L);
      let prev = null;
      for (let x = -11; x <= 11; x++) { const y = cy + 6 - Math.round(13 * Math.exp(-x * x / 20)); if (prev) g.line(prev[0], prev[1], cx + x, y, A); prev = [cx + x, y]; }
      for (let x = -3; x <= 3; x += 2) g.line(cx + x, cy + 6, cx + x, cy + 6 - Math.round(13 * Math.exp(-x * x / 20)) + 2, L);
    },
    spark(g, cx, cy, A, L) {
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, len = k % 2 ? 6 : 10; g.line(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3, cx + Math.cos(a) * len, cy + Math.sin(a) * len, k % 2 ? L : A); }
      g.circ(cx, cy, 2, A, true);
    },
    epsilon(g, cx, cy, A, L) {
      g.circ(cx, cy, 9, A); g.dot(cx, cy, A);
      for (let i = 0; i < 9; i += 2) g.px(cx + i, cy - i * 0.3, L);
      g.dot(cx + 5, cy + 4, L);
    },
    hex(g, cx, cy, A, L) {
      const pts = r => [...Array(6)].map((_, k) => [cx + r * Math.cos(k * Math.PI / 3 + Math.PI / 6), cy + r * Math.sin(k * Math.PI / 3 + Math.PI / 6)]);
      const o = pts(10), i = pts(5);
      o.forEach((p, k) => g.line(p[0], p[1], o[(k + 1) % 6][0], o[(k + 1) % 6][1], A));
      i.forEach((p, k) => { g.line(p[0], p[1], o[k][0], o[k][1], L); });
      g.dot(cx, cy, A);
    },
    network(g, cx, cy, A, L) {
      const n = [...Array(6)].map((_, k) => [cx + 9 * Math.cos(k * Math.PI / 3), cy + 9 * Math.sin(k * Math.PI / 3)]);
      n.forEach((p, k) => { g.line(p[0], p[1], n[(k + 1) % 6][0], n[(k + 1) % 6][1], L); if (k < 3) g.line(p[0], p[1], n[k + 3][0], n[k + 3][1], L); });
      n.forEach(p => g.rect(p[0] - 1, p[1] - 1, 3, 3, A));
    },
    chip(g, cx, cy, A, L) {
      g.box(cx - 7, cy - 7, 15, 15, A); g.rect(cx - 3, cy - 3, 7, 7, L);
      for (let k = -5; k <= 5; k += 3) { g.line(cx + k, cy - 8, cx + k, cy - 10, A); g.line(cx + k, cy + 8, cx + k, cy + 10, A); g.line(cx - 8, cy + k, cx - 10, cy + k, A); g.line(cx + 8, cy + k, cx + 10, cy + k, A); }
    },
    bubble(g, cx, cy, A, L) {
      g.rect(cx - 10, cy - 7, 21, 12, A); g.rect(cx - 9, cy - 8, 19, 1, A); g.rect(cx - 9, cy + 5, 19, 1, A);
      g.line(cx - 5, cy + 6, cx - 8, cy + 10, A); g.line(cx - 4, cy + 6, cx - 8, cy + 10, A);
      [-5, 0, 5].forEach(x => g.rect(cx + x - 1, cy - 2, 3, 3, L));
    },
    table(g, cx, cy, A, L) {
      g.rect(cx - 10, cy - 8, 21, 4, A); g.box(cx - 10, cy - 8, 21, 17, A);
      [-1, 3].forEach(y => g.line(cx - 10, cy + y, cx + 10, cy + y, L));
      [-3, 4].forEach(x => g.line(cx + x, cy - 4, cx + x, cy + 8, L));
    },
    palette(g, cx, cy, A, L) {
      g.circ(cx, cy, 10, A, true); g.circ(cx + 4, cy + 4, 2, "#00000000", true);
      [["#e76f51", -5, -4], ["#2a9d8f", 0, -6], [L, 5, -3], ["#e9c46a", -5, 3]].forEach(([c, x, y]) => g.circ(cx + x, cy + y, 2, c, true));
    },
    lock(g, cx, cy, A, L) {
      for (let a = Math.PI; a <= 2 * Math.PI; a += 0.12) g.rect(cx + Math.cos(a) * 6 - 0.5, cy - 2 + Math.sin(a) * 7, 2, 2, L);
      g.rect(cx - 8, cy - 2, 17, 12, A); g.rect(cx - 1, cy + 1, 3, 3, L); g.rect(cx, cy + 4, 1, 3, L);
    },
    dice(g, cx, cy, A, L) {
      g.rect(cx - 10, cy - 8, 11, 11, A); g.rect(cx, cy - 1, 11, 11, L);
      [[-7, -5], [-5, -3], [-3, -1]].forEach(([x, y]) => g.rect(cx + x, cy + y, 2, 2, L));
      [[3, 2], [7, 2], [3, 6], [7, 6]].forEach(([x, y]) => g.rect(cx + x, cy + y, 2, 2, A));
    },
    matrix(g, cx, cy, A, L) {
      g.line(cx - 10, cy - 9, cx - 10, cy + 9, A); g.line(cx - 10, cy - 9, cx - 7, cy - 9, A); g.line(cx - 10, cy + 9, cx - 7, cy + 9, A);
      g.line(cx + 10, cy - 9, cx + 10, cy + 9, A); g.line(cx + 10, cy - 9, cx + 7, cy - 9, A); g.line(cx + 10, cy + 9, cx + 7, cy + 9, A);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) g.rect(cx + j * 5 - 1, cy + i * 5 - 1, 2, 2, i === j ? A : L);
    },
    basis(g, cx, cy, A, L) {
      const ox = cx - 8, oy = cy + 8;
      g.line(ox, oy, ox + 17, oy, A); g.line(ox + 17, oy, ox + 14, oy - 3, A); g.line(ox + 17, oy, ox + 14, oy + 3, A);
      g.line(ox, oy, ox, oy - 17, A); g.line(ox, oy - 17, ox - 3, oy - 14, A); g.line(ox, oy - 17, ox + 3, oy - 14, A);
      g.line(ox, oy, ox + 12, oy - 12, L); g.line(ox + 12, oy - 12, ox + 8, oy - 12, L); g.line(ox + 12, oy - 12, ox + 12, oy - 8, L);
    },
    field(g, cx, cy, A, L) {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const x = cx - 9 + j * 6, y = cy - 9 + i * 6, a = (i - j) * 0.5 + 0.4;
        g.line(x - Math.cos(a) * 2, y - Math.sin(a) * 2, x + Math.cos(a) * 2, y + Math.sin(a) * 2, (i + j) % 2 ? L : A);
        g.px(x + Math.cos(a) * 2, y + Math.sin(a) * 2, A);
      }
    },
    lattice(g, cx, cy, A, L) {
      const N = [[0, -10], [-8, -3], [0, -3], [8, -3], [-8, 4], [0, 4], [8, 4], [0, 11]];
      const E = [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 4], [2, 6], [3, 5], [3, 6], [4, 7], [5, 7], [6, 7]];
      E.forEach(([a, b]) => g.line(cx + N[a][0], cy + N[a][1], cx + N[b][0], cy + N[b][1], L));
      N.forEach(([x, y]) => g.rect(cx + x - 1, cy + y - 1, 3, 3, A));
    },
    robot(g, cx, cy, A, L) {
      g.line(cx, cy - 10, cx, cy - 7, L); g.rect(cx - 1, cy - 11, 3, 2, A);
      g.rect(cx - 8, cy - 6, 17, 13, A); g.rect(cx - 5, cy - 3, 3, 3, L); g.rect(cx + 3, cy - 3, 3, 3, L);
      g.line(cx - 4, cy + 3, cx + 4, cy + 3, L); g.rect(cx - 10, cy - 2, 2, 5, A); g.rect(cx + 9, cy - 2, 2, 5, A);
    },
    controller(g, cx, cy, A, L, B) {
      g.rect(cx - 10, cy - 5, 21, 10, A); g.rect(cx - 11, cy - 3, 23, 9, A); g.rect(cx - 10, cy + 6, 5, 2, A); g.rect(cx + 6, cy + 6, 5, 2, A);
      g.rect(cx - 8, cy - 1, 6, 2, B); g.rect(cx - 6, cy - 3, 2, 6, B);
      g.rect(cx + 4, cy - 2, 2, 2, L); g.rect(cx + 7, cy + 1, 2, 2, L);
    }
  };

  // Draw a book cover at 1/3 of its on-screen size (each art pixel shows as 3x3).
  // book.d and book.h are the cover's width and height in screen pixels.
  const coverCache = new Map();
  function cover(book) {
    const key = [book.title, book.color, book.accent, book.motif, book.d, book.h].join("|");
    if (coverCache.has(key)) return coverCache.get(key);
    const W = Math.round((book.d || 108) / 3), H = Math.round((book.h || 180) / 3);
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d"), g = kit(ctx), r = rng(hash(book.title));
    const B = book.color, A = book.accent, L = shade(book.accent, book.ink === "dark" ? -25 : 35);
    g.rect(0, 0, W, H, B);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (r() < 0.07) g.px(x, y, shade(B, r() < 0.5 ? -12 : 10)); // cloth texture
    g.box(0, 0, W, H, shade(B, -35));                 // outer edge
    g.box(2, 2, W - 4, H - 4, A);                      // gilt frame
    g.rect(4, H - 7, W - 8, 1, A);                     // footer rule
    const motif = MOTIFS[book.motif] || MOTIFS.net;
    motif(g, Math.round(W / 2), Math.round(H * 0.7), A, L, B);
    const url = c.toDataURL();
    coverCache.set(key, url);
    return url;
  }

  /* ---------- Decor sprites: one character per pixel, "." is transparent ---------- */
  const SPRITES = {
    plant: { pal: { g: "#3f6b35", G: "#6fa04c", r: "#c9784a", P: "#8a4527", p: "#b5653a" }, map: [
      ".......g........", "....g..gG...g...", "...gG.gGG..gG...", "..gGG.gGGg.gGg..", "..gGGg.gGg.gGG..",
      ".g.gGGggGgGGg.g.", ".gGgGGGgGgGGgGg.", "..gGGgGGGGGgGg..", "...gGGgGGGgGGg..", "....ggGGGGGgg...",
      "......gGGg......", "...rrrrrrrrrr...", "...PPPPPPPPPP...", "....pppppppp....", "....pppppppp....",
      "....pPpppppp....", "....pppppppp....", ".....pppppp....."] },
    lamp: { pal: { s: "#2f5d3a", S: "#4f8f5a", y: "#ffe9a8", b: "#c99a3b", B: "#8f6a22" }, map: [
      "...ssssssssss...", "..sSSSSSSSSSSs..", ".sSSSSSSSSSSSSs.", ".ssssssssssssss.", "..yyyyyyyyyyyy..",
      ".......bB.......", ".......bB.......", ".......bB.......", ".......bB.......", "......bbBB......",
      "...bbbbbbbbBB...", "..BBBBBBBBBBBB.."] },
    mug: { pal: { s: "#ffffff", m: "#f3e9d7", M: "#cdbba0", c: "#5b3a22" }, map: [
      "...s..s.....", "....s..s....", "...s..s.....", ".mmmmmmmm...", ".mccccccm...", ".mMmmmmmmmm.",
      ".mMmmmmmm.m.", ".mMmmmmmm.m.", ".mMmmmmmmmm.", ".mMmmmmmm...", "..mmmmmm...."] },
    cat: { pal: { o: "#6b3d1e", O: "#e08a3c", l: "#f6c48a", e: "#3b2410" }, map: [
      "..o...o...............", ".oOo.oOo..............", ".oOOOOOOoooooooo......", "oOeOOeOOOOOOOOOOoo....",
      "oOOOOOOOOOlOOOOOOOo...", "oOOlllOOOOOOOOOOOOOo..", ".oOOOOOOOOOOOOOlOOOOo.", "..oooOOOOOOOOOOOOOOOo.",
      ".....ooooooooooooOOOOo", "................oOOOo.", ".................ooo.."] },
    ant: { pal: { a: "#2a1a12" }, map: [
      "..a.....a..", "...a...a...", "aa.aaa.aaa.", "aaaaaaaaaaa", "..a..a..a..", ".a..a..a..."] },
    clock: { pal: { w: "#8a5a2b", f: "#fff7e6", h: "#2b1d14" }, map: [
      "....wwwwww....", "..wwffffffww..", ".wffffhfffffw.", ".wffffhfffffw.", "wfffffhffffffw", "wfffffhffffffw",
      "wfffffhhhhhffw", "wffffffffffffw", "wffffffffffffw", ".wffffffffffw.", ".wffffffffffw.", "..wwffffffww..", "....wwwwww...."] }
  };
  const spriteCache = {};
  function sprite(name) {
    if (spriteCache[name]) return spriteCache[name];
    const s = SPRITES[name], w = Math.max(...s.map.map(r => r.length)), h = s.map.length;
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    s.map.forEach((row, y) => [...row].forEach((ch, x) => { if (s.pal[ch]) { ctx.fillStyle = s.pal[ch]; ctx.fillRect(x, y, 1, 1); } }));
    return (spriteCache[name] = { src: c.toDataURL(), w, h });
  }
  // Fill every <img data-sprite="name" data-scale="4"> on the page.
  function paintSprites(root) {
    (root || document).querySelectorAll("img[data-sprite]").forEach(img => {
      const s = sprite(img.dataset.sprite), k = +(img.dataset.scale || 4);
      img.src = s.src; img.width = s.w * k; img.height = s.h * k;
    });
  }
  // A tileable strip of pixel wood planks, for tabletops and shelves.
  function wood(base, seed) {
    const W = 64, H = 32, c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d"), g = kit(ctx), r = rng(seed || 5);
    g.rect(0, 0, W, H, base);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = Math.sin(x * 0.18 + Math.sin(y * 0.7) * 2 + (y > 15 ? 3 : 0));
      if (v > 0.82) g.px(x, y, shade(base, 10)); else if (r() < 0.05) g.px(x, y, shade(base, -10));
    }
    g.rect(0, 15, W, 1, shade(base, -30)); g.rect(0, 31, W, 1, shade(base, -30));   // plank seams
    g.rect(23, 0, 1, 15, shade(base, -24)); g.rect(49, 16, 1, 15, shade(base, -24));
    g.circ(40, 7, 1, shade(base, -22)); g.circ(12, 24, 1, shade(base, -22));            // knots
    return c.toDataURL();
  }
  // A little ant farm (formicarium) for the shelf: wood frame, sand, tunnels, ants.
  function antFarm() {
    const W = 34, H = 26, c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d"), g = kit(ctx), r = rng(11);
    g.rect(0, 0, W, H, "#6e4426"); g.rect(2, 4, W - 4, H - 6, "#e6c98d"); g.rect(2, 2, W - 4, 2, "#cfe8f2");
    for (let k = 0; k < 90; k++) g.px(2 + r() * (W - 4), 6 + r() * (H - 8), "#d4b277");
    const T = "#5a3a1e";
    [[6, 6, 6, 13], [6, 13, 15, 15], [15, 15, 15, 21], [15, 21, 26, 21], [26, 21, 27, 11], [27, 11, 20, 9], [11, 6, 11, 9], [20, 9, 20, 6]]
      .forEach(([a, b, c2, d]) => { g.line(a, b, c2, d, T); g.line(a + 1, b, c2 + 1, d, T); });
    g.rect(13, 14, 5, 3, T); g.rect(24, 19, 4, 3, T);                   // chambers
    [[7, 9], [16, 18], [25, 15], [21, 9]].forEach(([x, y]) => { g.px(x, y, "#d24b2b"); g.px(x + 1, y, "#d24b2b"); });
    g.rect(0, H - 2, W, 2, "#4a2c18");
    return c.toDataURL();
  }
  return { shade, cover, sprite, paintSprites, wood, antFarm, rng };
})();
