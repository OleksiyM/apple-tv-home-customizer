(function () {
  "use strict";

  const cfg = window.ATVC_CONFIG;
  if (!cfg || location.pathname !== "/") {
    return;
  }

  chrome.storage.sync.get(cfg.STORAGE_KEY, (result) => {
    const settings = cfg.normalizeSettings(result && result[cfg.STORAGE_KEY]);
    if (!settings.enabled || !settings.autoRedirectRegion) {
      return;
    }
    if (!/^[a-z]{2}$/.test(settings.regionCode)) {
      return;
    }

    const target = "/" + settings.regionCode + location.search + location.hash;
    if (location.pathname + location.search + location.hash !== target) {
      location.replace(target);
    }
  });
})();
