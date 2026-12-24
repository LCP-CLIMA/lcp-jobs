var PAGE_CACHE = "lcp-jobs-v24.4.1-pages";
var NAV_TIMEOUT_MS = 2500;

function appBasePath() {
  var path = new URL("./", self.location.href).pathname;
  return path.endsWith("/") ? path : path + "/";
}

function indexUrl() {
  return new URL("index.html", self.location.href).href;
}

function isAppNavigation(request) {
  if (!request || request.mode !== "navigate") return false;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  var base = appBasePath();
  var root = base.slice(0, -1) || "/";
  return url.pathname === root || url.pathname.indexOf(base) === 0;
}

function cachedPage(request) {
  var index = indexUrl();
  return caches.open(PAGE_CACHE).then(function (cache) {
    return cache.match(index);
  }).then(function (page) {
    if (page) return page;
    return caches.match(index).then(function (precached) {
      if (precached) return precached;
      return caches.match(request, { ignoreSearch: true });
    });
  });
}

function networkPage(request) {
  var url = new URL(request.url);
  url.searchParams.set("lcp-nav", String(Date.now()));
  return fetch(url.toString(), { cache: "no-store", credentials: "same-origin", redirect: "follow" }).then(function (response) {
    if (!response || !response.ok) throw new Error("network");
    var copy = response.clone();
    caches.open(PAGE_CACHE).then(function (cache) { return cache.put(indexUrl(), copy); });
    return response;
  });
}

self.addEventListener("fetch", function (event) {
  if (!isAppNavigation(event.request)) return;
  event.respondWith(new Promise(function (resolve, reject) {
    var settled = false;
    var timer = setTimeout(function () {
      if (settled) return;
      cachedPage(event.request).then(function (cached) {
        if (settled) return;
        if (cached) {
          settled = true;
          resolve(cached);
        }
      });
    }, NAV_TIMEOUT_MS);
    networkPage(event.request).then(function (response) {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      resolve(response);
    }).catch(function () {
      clearTimeout(timer);
      if (settled) return;
      cachedPage(event.request).then(function (cached) {
        if (settled) return;
        settled = true;
        if (cached) resolve(cached);
        else reject(new Error("offline"));
      });
    });
  }));
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key.indexOf("lcp-jobs-v24.4.1") === -1 && key.indexOf("lcp-ocr") === -1;
      }).map(function (key) { return caches.delete(key); }));
    }),
  );
});
