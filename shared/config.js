(function (global) {
  "use strict";

  const STORAGE_KEY = "atvcSettings";

  const SHELF_DEFINITIONS = {
    watchlist: {
      id: "watchlist",
      label: "Watchlist",
      description: "Movies and shows you added",
      hrefTokens: ["uts.col.Watchlist", "uts.shlf.gen.Watchlist"],
      exactTitles: ["watchlist"],
      prefixTitles: []
    },
    continueWatching: {
      id: "continueWatching",
      label: "Continue Watching",
      description: "Resume where you left off",
      hrefTokens: ["uts.col.ChannelUpNext", "uts.shlf.gen.UpNextMarker"],
      exactTitles: [],
      prefixTitles: ["continue watching"]
    },
    comingSoon: {
      id: "comingSoon",
      label: "Coming to Apple TV",
      description: "Upcoming shows and movies",
      hrefTokens: ["coming-to-appletv"],
      exactTitles: ["coming to apple tv", "coming soon"],
      prefixTitles: []
    },
    forYou: {
      id: "forYou",
      label: "For You",
      description: "Picks based on your past plays",
      hrefTokens: ["uts.col.ForYou", "uts.shlf.gen.GroupForYou"],
      exactTitles: ["for you"],
      prefixTitles: []
    }
  };

  const SHELF_IDS = Object.keys(SHELF_DEFINITIONS);

  const DEFAULT_SETTINGS = {
    enabled: true,
    pinnedOrder: ["watchlist", "continueWatching", "comingSoon", "forYou"],
    enabledShelves: {
      watchlist: true,
      continueWatching: true,
      comingSoon: true,
      forYou: true
    },
    hideOthersByDefault: true,
    alwaysHideHero: true,
    pauseHiddenHeroVideo: true,
    fixPlayerMenus: true,
    autoRedirectRegion: true,
    regionCode: "ua"
  };

  /**
   * Collapse whitespace (including non-breaking spaces like \u00A0) and lowercase.
   */
  function normalizeText(str) {
    if (typeof str !== "string") return "";
    return str.replace(/\s+/g, " ").trim().toLowerCase();
  }

  /**
   * Validate and merge raw stored settings with defaults.
   */
  function normalizeSettings(raw) {
    const src = raw && typeof raw === "object" ? raw : {};

    const rawOrder = Array.isArray(src.pinnedOrder) ? src.pinnedOrder : [];
    const pinnedOrder = [];
    for (const id of rawOrder) {
      if (SHELF_IDS.includes(id) && !pinnedOrder.includes(id)) {
        pinnedOrder.push(id);
      }
    }
    for (const id of SHELF_IDS) {
      if (!pinnedOrder.includes(id)) {
        pinnedOrder.push(id);
      }
    }

    const rawEnabled = src.enabledShelves && typeof src.enabledShelves === "object"
      ? src.enabledShelves
      : {};
    const enabledShelves = {};
    for (const id of SHELF_IDS) {
      enabledShelves[id] = typeof rawEnabled[id] === "boolean"
        ? rawEnabled[id]
        : DEFAULT_SETTINGS.enabledShelves[id];
    }

    const rawRegion = typeof src.regionCode === "string"
      ? src.regionCode.trim().toLowerCase()
      : "";
    const regionCode = /^[a-z]{2}$/.test(rawRegion)
      ? rawRegion
      : DEFAULT_SETTINGS.regionCode;

    return {
      enabled: typeof src.enabled === "boolean" ? src.enabled : DEFAULT_SETTINGS.enabled,
      pinnedOrder,
      enabledShelves,
      hideOthersByDefault: typeof src.hideOthersByDefault === "boolean"
        ? src.hideOthersByDefault
        : DEFAULT_SETTINGS.hideOthersByDefault,
      alwaysHideHero: typeof src.alwaysHideHero === "boolean"
        ? src.alwaysHideHero
        : DEFAULT_SETTINGS.alwaysHideHero,
      pauseHiddenHeroVideo: typeof src.pauseHiddenHeroVideo === "boolean"
        ? src.pauseHiddenHeroVideo
        : DEFAULT_SETTINGS.pauseHiddenHeroVideo,
      fixPlayerMenus: typeof src.fixPlayerMenus === "boolean"
        ? src.fixPlayerMenus
        : DEFAULT_SETTINGS.fixPlayerMenus,
      autoRedirectRegion: typeof src.autoRedirectRegion === "boolean"
        ? src.autoRedirectRegion
        : DEFAULT_SETTINGS.autoRedirectRegion,
      regionCode
    };
  }

  /**
   * True only for tv.apple.com Home routes: "/", "/ua", "/ua/", etc.
   */
  function isHomePath(pathname) {
    if (typeof pathname !== "string") return false;
    return /^\/(?:[a-z]{2}\/?)?$/i.test(pathname);
  }

  /**
   * Match a shelf by its header link href (preferred) or normalized heading text.
   * Returns shelfId or null.
   */
  function matchPinnedShelf(title, href) {
    const hrefStr = typeof href === "string" ? href : "";
    const normTitle = normalizeText(title);

    if (hrefStr) {
      for (const id of SHELF_IDS) {
        const def = SHELF_DEFINITIONS[id];
        if (def.hrefTokens.some((token) => hrefStr.includes(token))) {
          return id;
        }
      }
    }

    if (normTitle) {
      for (const id of SHELF_IDS) {
        const def = SHELF_DEFINITIONS[id];
        if (def.exactTitles.includes(normTitle)) {
          return id;
        }
        if (def.prefixTitles.some((prefix) => normTitle.startsWith(prefix))) {
          return id;
        }
      }
    }

    return null;
  }

  global.ATVC_CONFIG = {
    STORAGE_KEY,
    SHELF_DEFINITIONS,
    SHELF_IDS,
    DEFAULT_SETTINGS,
    normalizeText,
    normalizeSettings,
    isHomePath,
    matchPinnedShelf
  };
})(typeof window !== "undefined" ? window : globalThis);
