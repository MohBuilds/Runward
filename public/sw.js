// Who Runs Here service worker: shows push alerts and opens the league when one is tapped. No caching.
self.addEventListener("push", event => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(data.title || "Who Runs Here", {
    body: data.body || "",
    icon: "/pwa-icon/192",
    badge: "/pwa-icon/96",
    data: { url: data.url || "/" },
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(windows => {
    const open = windows.find(w => w.url === url);
    return open ? open.focus() : self.clients.openWindow(url);
  }));
});
