/* eslint-disable no-restricted-globals */
import { clientsClaim } from "workbox-core";
import { ExpirationPlugin } from "workbox-expiration";
import { precacheAndRoute, createHandlerBoundToURL } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { CacheFirst, StaleWhileRevalidate } from "workbox-strategies";

clientsClaim();

precacheAndRoute(self.__WB_MANIFEST || []);

// API URLs opened directly in the browser must reach the server, not the app shell.
const API_PATH = /^\/(_|(users|game|prediction|teams|cricapi|stats|rsvp|duel|health)(\/|$))/;

registerRoute(
  ({ request, url }) => request.mode === "navigate" && !API_PATH.test(url.pathname),
  createHandlerBoundToURL("/index.html")
);

registerRoute(
  ({ request }) => request.destination === "image",
  new CacheFirst({
    cacheName: "images",
    plugins: [new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 })],
  })
);

registerRoute(
  ({ request, url }) =>
    url.origin === self.location.origin &&
    (request.destination === "script" ||
      request.destination === "style" ||
      url.pathname.startsWith("/static/")),
  new StaleWhileRevalidate({ cacheName: "static-resources" })
);

// The app is a single bundle, so a new version can take over straight away.
self.skipWaiting();
