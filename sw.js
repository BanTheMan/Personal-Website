/* ==========================================================================
   SW.JS: shows phone notifications. Nothing else: it doesn't store or change
   any page, so the site always loads fresh. The writing desk installs it when
   you open the notifications panel. It has to stay in the site's top folder.
   Messages come from supabase/functions/notify.
   ========================================================================== */
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));   // so a tap can reuse the page that's already open
self.addEventListener("push", e => {
  let n = {};
  try { n = e.data.json().notification || {}; } catch (err) {}
  e.waitUntil(self.registration.showNotification(n.title || "Something happened at the nook", {
    body: n.body || "", tag: n.tag || undefined, icon: "assets/icons/icon-192.png", data: { url: n.navigate || self.registration.scope }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = e.notification.data.url;
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window" });
    if (open) try { await open.navigate(url); return await open.focus(); } catch (err) {}   // not every browser lets an open page be moved
    await self.clients.openWindow(url);
  })());
});
