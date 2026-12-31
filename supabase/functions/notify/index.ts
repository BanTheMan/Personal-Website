/* ===========================================================================
   NOTIFY: sends Brandon's phone a notification.
   Paste this whole file into Supabase → Edge Functions → Deploy a new function →
   Via Editor, name it "notify", deploy, then turn OFF "Verify JWT with legacy
   secret" in its settings. (Ko-fi can't sign in, so this file checks callers itself.)

   Who may call it:
     GET                 anyone: returns the public key a phone needs to sign up
     POST (JSON)         only the database, using a secret it shares with this file
     POST (Ko-fi form)   only Ko-fi, using the verification token saved at the desk
   There are no keys to copy: it makes its own the first time it runs and keeps them
   in the notify_settings table, which visitors can't read.
   =========================================================================== */
const env = (k: string) => Deno.env.get(k) || "";
const HOME = env("SUPABASE_URL");
const secretKeys = JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}");
const KEY: string = secretKeys.default || Object.values(secretKeys)[0] || env("SUPABASE_SERVICE_ROLE_KEY");

type Bytes = Uint8Array<ArrayBuffer>;
type Settings = { url: string | null; secret: string; vapid: JsonWebKey | null; kofi_token: string | null };
type Device = { endpoint: string; p256dh: string; auth: string; site: string };
type Note = { title: string; body: string; page: string; tag?: string };

/* ---------- Small helpers ---------- */
const utf8 = (s: string) => new TextEncoder().encode(s) as Bytes;
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)) as Bytes;
const join = (...parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out as Bytes; };
const clip = (s: unknown, max: number) => { const c = [...String(s ?? "").replace(/\s+/g, " ").trim()]; return c.length > max ? c.slice(0, max - 1).join("") + "…" : c.join(""); };
// Compares every character, so the time taken doesn't hint at how much was right.
function same(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0; for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function db(path: string, method = "GET", body?: unknown) {
  const headers: Record<string, string> = { apikey: KEY, "Content-Type": "application/json", Prefer: "return=representation" };
  if (KEY.startsWith("ey")) headers.Authorization = "Bearer " + KEY;      // only the older style of key goes here too
  const r = await fetch(`${HOME}/rest/v1/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`Database said ${r.status}: ${await r.text()}`);
  return await r.json();
}

/* ---------- Settings: made on the first run ---------- */
async function settings(): Promise<Settings> {
  const read = async () => (await db("notify_settings?id=eq.1&select=url,secret,vapid,kofi_token"))[0] as Settings;
  let s = await read();
  const url = `${HOME}/functions/v1/notify`;
  if (!s.vapid) {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    // "is.null" means that if two calls race, the first key wins and both then use it.
    await db("notify_settings?id=eq.1&vapid=is.null", "PATCH", { vapid: await crypto.subtle.exportKey("jwk", pair.privateKey) });
    s = await read();
  }
  if (s.url !== url) await db("notify_settings?id=eq.1", "PATCH", { url });
  return s;
}
const publicKey = (k: JsonWebKey) => join(new Uint8Array([4]), unb64(k.x!), unb64(k.y!));

/* ---------- Web push: the message is encrypted so only the phone can read it ---------- */
async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, bytes: number) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, bytes * 8)) as Bytes;
}
// RFC 8291. The last two arguments exist so the published example can be checked.
export async function encrypt(text: string, p256dh: string, auth: string, salt = crypto.getRandomValues(new Uint8Array(16)) as Bytes, pair?: CryptoKeyPair) {
  const ours = pair || await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const theirs = unb64(p256dh), pub = new Uint8Array(await crypto.subtle.exportKey("raw", ours.publicKey));
  const theirKey = await crypto.subtle.importKey("raw", theirs, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: theirKey }, ours.privateKey, 256));
  const ikm = await hkdf(unb64(auth), shared, join(utf8("WebPush: info\0"), theirs, pub), 32);
  const key = await crypto.subtle.importKey("raw", await hkdf(salt, ikm, utf8("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const iv = await hkdf(salt, ikm, utf8("Content-Encoding: nonce\0"), 12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, join(utf8(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, sealed);
}
// Proves to Apple's or Google's push service who is sending. Reused, because Apple
// asks senders not to make a new one more than once an hour.
const passes = new Map<string, { pass: string; until: number }>();
async function pass(endpoint: string, site: string, vapid: JsonWebKey) {
  const aud = new URL(endpoint).origin, now = Math.floor(Date.now() / 1000), old = passes.get(aud);
  if (old && old.until > now) return old.pass;
  const key = await crypto.subtle.importKey("jwk", vapid, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const text = [{ typ: "JWT", alg: "ES256" }, { aud, exp: now + 12 * 3600, sub: site }].map((x) => b64(utf8(JSON.stringify(x)))).join(".");
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, utf8(text)));
  const made = `vapid t=${text}.${b64(sig)}, k=${b64(publicKey(vapid))}`;
  passes.set(aud, { pass: made, until: now + 6 * 3600 });
  return made;
}

async function send(d: Device, note: Note, vapid: JsonWebKey) {
  // This shape is Apple's "declarative" format: newer iPhones show it by themselves,
  // and sw.js reads the same thing everywhere else.
  const notification = { title: note.title, body: note.body, navigate: new URL(note.page, d.site).href, ...(note.tag ? { tag: note.tag } : {}) };
  const post = async () => fetch(d.endpoint, {
    method: "POST",
    headers: { Authorization: await pass(d.endpoint, d.site, vapid), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "259200", Urgency: "high" },
    body: await encrypt(JSON.stringify({ web_push: 8030, notification }), d.p256dh, d.auth),
    signal: AbortSignal.timeout(10000),
  });
  let r = await post();
  if (r.status === 429 || r.status >= 500) { await r.body?.cancel(); await new Promise((ok) => setTimeout(ok, 2000)); r = await post(); }   // busy: one more try
  if (r.status === 404 || r.status === 410) { await db("push_devices?endpoint=eq." + encodeURIComponent(d.endpoint), "DELETE"); return; }   // turned off on that phone
  if (!r.ok) throw new Error(`${new URL(d.endpoint).host} said ${r.status}: ${await r.text()}`);
  await r.body?.cancel();
}

/* ---------- What each notification says ---------- */
type Row = Record<string, unknown>;
export function fromSite(e: Row): Note | null {
  const page = "blog.html?p=" + encodeURIComponent(String(e.slug ?? "")), post = clip(e.title, 80);
  if (e.kind === "comment") return { title: `${clip(e.name, 60)} commented`, body: `On “${post}”: ${clip(e.body, 280)}`, page };
  if (e.kind === "reaction") return { title: `${clip(e.emoji, 8)} on “${post}”`, body: "Someone reacted to your post.", page };
  if (e.kind === "test") return { title: "Notifications work", body: "You'll hear about new activity on your site here.", page: "write.html" };
  return null;
}
export function fromKofi(k: Row): Note {
  let money = `${k.amount} ${k.currency}`;
  try { money = new Intl.NumberFormat("en-US", { style: "currency", currency: String(k.currency) }).format(Number(k.amount)); } catch { /* a currency code it doesn't know */ }
  const who = clip(k.from_name, 60) || "Someone";
  const what = k.type === "Subscription" ? `${who} sent ${clip(money, 30)} in monthly support` : k.type === "Shop Order" ? `${who} spent ${clip(money, 30)} in your shop`
    : k.type === "Commission" ? `${who} ordered a commission for ${clip(money, 30)}` : `${who} tipped you ${clip(money, 30)}`;
  // Ko-fi repeats a message it thinks was missed. The same tag replaces the first copy.
  return { title: what, body: clip(k.message, 280) || "Sent through Ko-fi.", page: "index.html", tag: "kofi-" + clip(k.message_id, 60) };
}

/* ---------- Answering calls ---------- */
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" };
const say = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    const s = await settings();
    if (req.method === "GET") return say(200, { publicKey: b64(publicKey(s.vapid!)) });
    if (req.method !== "POST") return say(405, { error: "Use GET or POST." });

    let note: Note | null, want: string;
    if ((req.headers.get("content-type") || "").includes("json")) {
      if (!same(req.headers.get("x-notify-secret") || "", s.secret)) return say(403, { error: "Not allowed." });
      const e = await req.json();
      note = fromSite(e); want = ({ comment: "&comments=is.true", reaction: "&reactions=is.true" } as Record<string, string>)[e.kind] || "";
    } else {
      let k: Row = {};
      try { k = JSON.parse(String(new URLSearchParams(await req.text()).get("data"))) || {}; } catch { /* not from Ko-fi */ }
      if (!same(String(k.verification_token ?? ""), s.kofi_token || "")) return say(403, { error: "Not allowed." });
      note = fromKofi(k); want = "&tips=is.true";
    }
    if (!note) return say(400, { error: "Unknown kind of notification." });

    const devices = await db("push_devices?select=endpoint,p256dh,auth,site" + want) as Device[];
    const results = await Promise.allSettled(devices.map((d) => send(d, note!, s.vapid!)));
    const failed = results.filter((r) => r.status === "rejected");
    failed.forEach((f) => console.error("Not sent:", (f as PromiseRejectedResult).reason));
    // An error status makes Ko-fi try again later. Only when no device got it, so none hears twice.
    return say(failed.length && failed.length === devices.length ? 502 : 200, { sent: devices.length - failed.length, failed: failed.length });
  } catch (err) {
    console.error(err);
    return say(500, { error: "Something went wrong. The function's logs in Supabase say what." });
  }
}
Deno.serve(handle);
