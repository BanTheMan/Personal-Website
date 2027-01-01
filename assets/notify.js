/* ==========================================================================
   NOTIFY.JS: the "Phone notifications" panel at the writing desk.
   Turns notifications on for the phone or browser you're holding. The sending
   happens in supabase/functions/notify, and sw.js shows what arrives.
   ========================================================================== */
window.Notify = (function () {
  const esc = Blog.esc, db = Blog.db;
  const KINDS = [["comments", "Comments"], ["reactions", "Reactions"], ["tips", "Ko-fi tips"]];
  const address = Blog.live ? (window.NOOK_CONFIG.supabaseUrl || "").trim().replace(/\/+(rest\/v1\/*)?$/, "") + "/functions/v1/notify" : "";
  const site = new URL(".", location.href).href;
  // iPhones and iPads only allow notifications from the Home Screen app, not from a Safari tab.
  const needsHome = () => "standalone" in navigator && !navigator.standalone && navigator.maxTouchPoints > 1;
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const check = ({ data, error }) => { if (error) throw error; return data; };

  let box, reg, key, sub, prefs;
  const say = t => { const m = box.querySelector("#nmsg"); if (m) m.textContent = t; };
  const paint = html => { box.innerHTML = `<h2>Phone notifications</h2>${html}<p class="msg" id="nmsg" role="status"></p>`; };

  async function panel(el) {
    box = el; box.hidden = false;
    if (needsHome()) return paint(`<p>On an iPhone or iPad, notifications come from the Home Screen app:</p>
      <ol><li>In Safari, open the site's <a href="index.html">homepage</a>.</li><li>Tap Share, then Add to Home Screen. If you see Open as Web App, leave it on.</li><li>Open the new icon, tap Writing desk at the bottom of the page, and sign in.</li><li>Come back to this panel there.</li></ol>`);
    if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) return paint(`<p>This browser can't receive notifications.</p>`);
    paint(`<p>Checking…</p>`);
    try { const r = await fetch(address, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error("notify answered " + r.status); key = (await r.json()).publicKey; if (!key) throw new Error("notify sent no key"); }
    catch (err) {
      console.error(err);
      paint(`<p>The site can't reach its <b>notify</b> function in Supabase. Check that it's deployed under exactly that name, that <b>Verify JWT with legacy secret</b> is off in its settings, and that you ran the “PHONE NOTIFICATIONS” part of schema.sql. README.md has the steps.</p>`);
      return;
    }
    try {
      reg = await navigator.serviceWorker.register("sw.js");
      sub = await reg.pushManager.getSubscription();
      prefs = sub ? check(await db.from("push_devices").select("comments,reactions,tips").eq("endpoint", sub.endpoint).maybeSingle()) : null;
      await draw();
    } catch (err) { console.error(err); paint(`<p>Couldn't load your notification settings: ${esc(err.message)}</p>`); }
  }

  async function draw() {
    const on = !!(sub && prefs), { kofi_token } = check(await db.from("notify_settings").select("kofi_token").eq("id", 1).single());
    paint(`${Notification.permission === "denied" ? `<p>Notifications are blocked for this site. Allow them in your phone's or browser's settings, then reopen this page.</p>`
      : on ? `<p>On for this device. Tell me about:</p><div class="row kinds">${KINDS.map(([k, t]) => `<label><input type="checkbox" data-kind="${k}"${prefs[k] ? " checked" : ""}> ${t}</label>`).join("")}</div>
        <p class="row"><button class="btn pxb" type="button" id="ntest">Send a test</button><button class="btn pxb alt" type="button" id="noff">Turn off here</button></p>`
      : `<p>Get a notification on this device when someone comments, reacts or leaves a tip.</p><p><button class="btn pxb" type="button" id="non">Turn on notifications</button></p>`}
      <details class="opts"${kofi_token ? "" : " open"}><summary>Ko-fi tips: ${kofi_token ? "connected" : "not connected yet"}</summary>
        <ol><li>Open <a href="https://ko-fi.com/manage/webhooks" target="_blank" rel="noopener">Ko-fi's webhooks page ↗</a> and paste this as the webhook URL:<br><code class="id">${esc(address)}</code> <button type="button" class="plainbtn" id="ncopy">Copy</button></li>
        <li>Copy the verification token from that page, paste it here and save.</li><li>Send a test from Ko-fi.</li></ol>
        <form id="nkofi"><label for="ntoken">Verification token</label><input type="text" id="ntoken" maxlength="200" autocomplete="off" value="${esc(kofi_token || "")}">
        <p><button class="btn pxb alt" type="submit">Save token</button></p></form></details>`);
    const click = (id, f) => { const b = box.querySelector(id); if (b) b.addEventListener("click", async () => { b.disabled = true; try { await f(); } catch (err) { console.error(err); say(err.message); } b.disabled = false; }); };
    click("#non", turnOn); click("#noff", turnOff);
    click("#ntest", async () => { check(await db.rpc("notify_test")); say("Sent. It should arrive within a minute."); });
    click("#ncopy", async () => { await navigator.clipboard.writeText(address); say("Copied."); });
    box.querySelectorAll("[data-kind]").forEach(i => i.addEventListener("change", async () => {
      i.disabled = true;                                 // one save at a time, so the last choice wins
      try { check(await db.from("push_devices").update({ [i.dataset.kind]: i.checked }).eq("endpoint", sub.endpoint)); prefs[i.dataset.kind] = i.checked; say("Saved."); }
      catch (err) { console.error(err); i.checked = !i.checked; say("Not saved: " + err.message); }
      i.disabled = false;
    }));
    box.querySelector("#nkofi").addEventListener("submit", async e => {
      e.preventDefault();
      try { check(await db.from("notify_settings").update({ kofi_token: box.querySelector("#ntoken").value.trim() || null }).eq("id", 1)); await draw(); say("Saved."); }
      catch (err) { console.error(err); say("Not saved: " + err.message); }
    });
  }

  async function turnOn() {
    // Asked first thing: phones only show the question straight after a tap.
    if (await Notification.requestPermission() !== "granted") { await draw(); say("Notifications weren't allowed."); return; }
    if (sub) await sub.unsubscribe();                    // left over from an earlier setup
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    const { endpoint, keys } = sub.toJSON();
    prefs = check(await db.from("push_devices").upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, site }).select("comments,reactions,tips").single());
    await draw(); say("On. Send a test to check.");
  }
  async function turnOff() {
    check(await db.from("push_devices").delete().eq("endpoint", sub.endpoint));
    await sub.unsubscribe(); sub = prefs = null;
    await draw(); say("Off for this device.");
  }
  return { panel };
})();
