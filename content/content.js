(function () {
  "use strict";

  const cfg = window.ATVC_CONFIG;
  if (!cfg) return;

  const DIVIDER_ATTR = "data-atvc-controls";
  const MENU_FIX_STYLE_ATTR = "data-atvc-menu-fix";
  const MENU_FIX_CSS = [
    "select { color-scheme: dark !important; }",
    "select option, select optgroup { background-color: #1c1c1e !important; color: #f5f5f7 !important; }"
  ].join(" ");
  const BOOTSTRAP_IDLE_MS = 3000;
  const BOOTSTRAP_MAX_MS = 8000;

  let settings = cfg.normalizeSettings(null);
  let othersExpanded = !settings.hideOthersByDefault;
  let lastPath = location.pathname;
  let isBootstrapping = false;
  let bootstrappedContainer = null;
  let seenSpinnerInBootstrap = false;
  let bootstrapMaxTimer = null;
  let bootstrapIdleTimer = null;
  let lastObservedSectionCount = 0;
  let rafScheduled = false;
  let observer = null;
  const observedShadowRoots = new WeakSet();
  const guardedHeroVideos = new WeakSet();

  function clearBootstrapTimers() {
    if (bootstrapMaxTimer !== null) {
      clearTimeout(bootstrapMaxTimer);
      bootstrapMaxTimer = null;
    }
    if (bootstrapIdleTimer !== null) {
      clearTimeout(bootstrapIdleTimer);
      bootstrapIdleTimer = null;
    }
  }

  function stopBootstrapping() {
    if (!isBootstrapping) return;
    isBootstrapping = false;
    clearBootstrapTimers();
    scheduleApply();
  }

  function startBootstrapping() {
    clearBootstrapTimers();
    isBootstrapping = true;
    seenSpinnerInBootstrap = false;
    lastObservedSectionCount = 0;

    bootstrapMaxTimer = setTimeout(() => {
      stopBootstrapping();
    }, BOOTSTRAP_MAX_MS);

    bootstrapIdleTimer = setTimeout(() => {
      stopBootstrapping();
    }, BOOTSTRAP_IDLE_MS);
  }

  function resetIdleBootstrapTimer() {
    if (!isBootstrapping) return;
    if (bootstrapIdleTimer !== null) {
      clearTimeout(bootstrapIdleTimer);
    }
    bootstrapIdleTimer = setTimeout(() => {
      stopBootstrapping();
    }, BOOTSTRAP_IDLE_MS);
  }

  function getEnabledPinnedOrder() {
    return settings.pinnedOrder.filter((id) => settings.enabledShelves[id]);
  }

  /**
   * Classify a direct child of [data-testid="content-container"].
   */
  function classifyChild(el) {
    if (el.hasAttribute(DIVIDER_ATTR)) {
      return { kind: "divider" };
    }
    if (el.getAttribute("data-testid") === "infinite-scroll-spinner") {
      return { kind: "spinner" };
    }
    if (el.querySelector("section.channel-header")) {
      return { kind: "channelHeader" };
    }
    if (el.querySelector('section[data-testid="epic-stage"]')) {
      return { kind: "hero" };
    }
    if (el.querySelector('section[data-testid="devices-module"]')) {
      return { kind: "promoFooter" };
    }

    const titleEl = el.querySelector('[data-testid="header-title"], h2, h3');
    const linkEl = el.querySelector('[data-testid="header-title"] a, h2 a, h3 a');
    const title = titleEl ? titleEl.textContent : "";
    const href = linkEl ? linkEl.getAttribute("href") : "";
    const matchedId = cfg.matchPinnedShelf(title, href);

    if (matchedId && settings.enabledShelves[matchedId]) {
      return { kind: "pinned", shelfId: matchedId };
    }

    return { kind: "other", title: cfg.normalizeText(title) };
  }

  function setChildOrder(el, orderValue) {
    el.setAttribute("data-atvc-order", String(orderValue));
    el.style.setProperty("--atvc-order", String(orderValue));
  }

  function clearChildCustomizations(el) {
    el.removeAttribute("data-atvc-order");
    el.style.removeProperty("--atvc-order");
    el.classList.remove("atvc-hidden");
  }

  function cleanup(container) {
    const target = container || document.querySelector('[data-testid="content-container"]');
    if (!target) return;

    target.classList.remove("atvc-active", "atvc-hero-hidden");
    const children = Array.from(target.children);
    for (const child of children) {
      if (child.hasAttribute(DIVIDER_ATTR)) {
        child.remove();
      } else {
        clearChildCustomizations(child);
      }
    }
  }

  function buildDividerElement() {
    const wrapper = document.createElement("div");
    wrapper.className = "atvc-divider";
    wrapper.setAttribute(DIVIDER_ATTR, "true");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "atvc-toggle-btn";
    btn.setAttribute("aria-expanded", "false");

    const label = document.createElement("span");
    label.className = "atvc-toggle-label";

    const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    chevron.setAttribute("viewBox", "0 0 16 16");
    chevron.setAttribute("aria-hidden", "true");
    chevron.classList.add("atvc-chevron");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("fill", "currentColor");
    path.setAttribute(
      "d",
      "M3.22 5.97a.75.75 0 0 1 1.06 0L8 9.69l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L3.22 7.03a.75.75 0 0 1 0-1.06"
    );
    chevron.appendChild(path);

    btn.appendChild(label);
    btn.appendChild(chevron);
    btn.addEventListener("click", () => {
      othersExpanded = !othersExpanded;
      applyLayout();
    });

    const status = document.createElement("span");
    status.className = "atvc-status";

    wrapper.appendChild(btn);
    wrapper.appendChild(status);
    return wrapper;
  }

  function updateDivider(container, otherCount) {
    let divider = container.querySelector(`:scope > [${DIVIDER_ATTR}="true"]`);
    if (!divider) {
      divider = buildDividerElement();
      container.appendChild(divider);
    }

    const btn = divider.querySelector(".atvc-toggle-btn");
    const label = divider.querySelector(".atvc-toggle-label");
    const status = divider.querySelector(".atvc-status");

    if (btn && label) {
      btn.setAttribute("aria-expanded", othersExpanded ? "true" : "false");
      if (othersExpanded) {
        label.textContent = "Hide other shelves";
      } else if (otherCount > 0) {
        label.textContent = `Show other shelves (${otherCount})`;
      } else {
        label.textContent = "Show other shelves";
      }
    }

    if (status) {
      status.textContent = isBootstrapping ? "Loading shelves..." : "";
    }
  }

  function handleRouteTransitionIfNeeded() {
    if (location.pathname === lastPath) return;
    lastPath = location.pathname;
    bootstrappedContainer = null;
    seenSpinnerInBootstrap = false;

    if (cfg.isHomePath(lastPath)) {
      othersExpanded = !settings.hideOthersByDefault;
      if (settings.enabled) {
        startBootstrapping();
      }
    } else {
      clearBootstrapTimers();
      isBootstrapping = false;
    }
  }

  function isRelevantShadowHost(hostTag, shadowRoot) {
    if (hostTag.startsWith("amp-")) return true;
    return Boolean(shadowRoot.querySelector("select"));
  }

  function shouldInjectMenuStyle(hostTag, shadowRoot) {
    if (
      hostTag === "amp-audio-tracks-control" ||
      hostTag === "amp-captions-control" ||
      hostTag.includes("contextual-menu")
    ) {
      return true;
    }
    return Boolean(shadowRoot.querySelector("select"));
  }

  function observeShadowRoot(shadowRoot) {
    if (observedShadowRoots.has(shadowRoot)) return;
    observedShadowRoots.add(shadowRoot);

    const shadowObserver = new MutationObserver((mutations) => {
      if (!isOwnMutation(mutations)) {
        scheduleApply();
      }
    });
    shadowObserver.observe(shadowRoot, {
      childList: true,
      subtree: true
    });
  }

  function syncShadowRootMenuFix(root, active) {
    if (!root) return;
    const elements = root.querySelectorAll("*");
    for (const el of elements) {
      if (!el.shadowRoot) continue;
      const sr = el.shadowRoot;
      const hostTag = el.tagName ? el.tagName.toLowerCase() : "";

      if (active) {
        if (isRelevantShadowHost(hostTag, sr)) {
          observeShadowRoot(sr);
        }
        if (shouldInjectMenuStyle(hostTag, sr)) {
          if (!sr.querySelector(`style[${MENU_FIX_STYLE_ATTR}="true"]`)) {
            const style = document.createElement("style");
            style.setAttribute(MENU_FIX_STYLE_ATTR, "true");
            style.textContent = MENU_FIX_CSS;
            sr.appendChild(style);
          }
        }
      } else {
        const existing = sr.querySelectorAll(`style[${MENU_FIX_STYLE_ATTR}="true"]`);
        for (const styleEl of existing) {
          styleEl.remove();
        }
      }

      syncShadowRootMenuFix(sr, active);
    }
  }

  function syncPlayerMenuFix() {
    const active = Boolean(settings.enabled && settings.fixPlayerMenus);
    if (document.documentElement) {
      document.documentElement.classList.toggle("atvc-fix-player-menus", active);
    }
    if (document.body) {
      syncShadowRootMenuFix(document, active);
    }
  }

  function collectVideos(root, out) {
    if (!root) return;
    for (const v of root.querySelectorAll("video")) {
      out.push(v);
    }
    for (const el of root.querySelectorAll("*")) {
      if (el.shadowRoot) {
        collectVideos(el.shadowRoot, out);
      }
    }
  }

  function pauseHeroVideosIn(heroContainer) {
    const videos = [];
    collectVideos(heroContainer, videos);
    for (const video of videos) {
      video.muted = true;
      if (!video.paused) {
        video.pause();
      }
      if (!guardedHeroVideos.has(video)) {
        guardedHeroVideos.add(video);
        const guard = () => {
          if (
            settings.enabled &&
            settings.pauseHiddenHeroVideo &&
            heroContainer.classList.contains("atvc-hidden")
          ) {
            video.muted = true;
            if (!video.paused) {
              video.pause();
            }
          }
        };
        video.addEventListener("play", guard);
        video.addEventListener("playing", guard);
      }
    }
  }

  function applyLayout() {
    rafScheduled = false;
    handleRouteTransitionIfNeeded();
    syncPlayerMenuFix();

    const container = document.querySelector('[data-testid="content-container"]');
    if (!container) return;

    if (!settings.enabled || !cfg.isHomePath(location.pathname)) {
      cleanup(container);
      return;
    }

    const children = Array.from(container.children);
    const hasSections = children.some(
      (el) => el.getAttribute("data-testid") === "section-container"
    );
    if (!hasSections) return;

    const containerHasSpinner = children.some(
      (el) => el.getAttribute("data-testid") === "infinite-scroll-spinner"
    );
    if (container !== bootstrappedContainer && containerHasSpinner) {
      bootstrappedContainer = container;
      if (!isBootstrapping) {
        startBootstrapping();
      } else {
        lastObservedSectionCount = 0;
        resetIdleBootstrapTimer();
      }
    }

    container.classList.add("atvc-active");

    const enabledOrder = getEnabledPinnedOrder();
    const foundPinned = new Set();
    let sectionCount = 0;
    let hasSpinner = false;
    let otherCount = 0;
    let heroHidden = false;

    children.forEach((el, domIndex) => {
      const info = classifyChild(el);

      if (info.kind === "divider") {
        return;
      }

      if (info.kind === "channelHeader") {
        setChildOrder(el, 0);
        el.classList.remove("atvc-hidden");
        return;
      }

      if (info.kind === "spinner") {
        hasSpinner = true;
        if (isBootstrapping) {
          setChildOrder(el, 45);
          el.classList.remove("atvc-hidden");
        } else if (!othersExpanded) {
          setChildOrder(el, 9990);
          el.classList.add("atvc-hidden");
        } else {
          setChildOrder(el, 9990);
          el.classList.remove("atvc-hidden");
        }
        return;
      }

      sectionCount += 1;

      if (info.kind === "pinned") {
        foundPinned.add(info.shelfId);
        const rank = enabledOrder.indexOf(info.shelfId);
        setChildOrder(el, 10 + (rank >= 0 ? rank : 9));
        el.classList.remove("atvc-hidden");
        return;
      }

      if (info.kind === "hero") {
        const hideHero = !othersExpanded || isBootstrapping || settings.alwaysHideHero;
        if (!settings.alwaysHideHero) {
          otherCount += 1;
        }
        setChildOrder(el, 100);
        el.classList.toggle("atvc-hidden", hideHero);
        if (hideHero) {
          heroHidden = true;
          if (settings.pauseHiddenHeroVideo) {
            pauseHeroVideosIn(el);
          }
        }
        return;
      }

      // "other" shelf or "promoFooter"
      otherCount += 1;
      const hideOther = !othersExpanded || isBootstrapping;
      setChildOrder(el, 110 + domIndex);
      el.classList.toggle("atvc-hidden", hideOther);
    });

    container.classList.toggle("atvc-hero-hidden", heroHidden);
    updateDivider(container, otherCount);

    if (isBootstrapping) {
      if (hasSpinner) {
        seenSpinnerInBootstrap = true;
      }
      if (sectionCount > lastObservedSectionCount) {
        lastObservedSectionCount = sectionCount;
        resetIdleBootstrapTimer();
      }
      const allFound = enabledOrder.length === 0 || enabledOrder.every((id) => foundPinned.has(id));
      if (allFound || (seenSpinnerInBootstrap && !hasSpinner)) {
        stopBootstrapping();
      }
    }
  }

  function scheduleApply() {
    if (rafScheduled) return;
    rafScheduled = true;
    requestAnimationFrame(applyLayout);
  }

  function isOwnMutation(mutations) {
    for (const m of mutations) {
      const nodes = [...m.addedNodes, ...m.removedNodes];
      for (const node of nodes) {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          !node.hasAttribute(DIVIDER_ATTR) &&
          !node.hasAttribute(MENU_FIX_STYLE_ATTR)
        ) {
          return false;
        }
      }
    }
    return true;
  }

  function startObserver() {
    if (observer || !document.body) return;

    observer = new MutationObserver((mutations) => {
      if (location.pathname !== lastPath || !isOwnMutation(mutations)) {
        scheduleApply();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  window.addEventListener("popstate", scheduleApply);

  // Fallback check for pushState-based SPA transitions that mutate elsewhere or lazily
  setInterval(() => {
    if (location.pathname !== lastPath) {
      scheduleApply();
    }
  }, 400);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync" || !changes[cfg.STORAGE_KEY]) return;
    const prevHideDefault = settings.hideOthersByDefault;
    const prevEnabled = settings.enabled;
    settings = cfg.normalizeSettings(changes[cfg.STORAGE_KEY].newValue);

    if (prevHideDefault !== settings.hideOthersByDefault) {
      othersExpanded = !settings.hideOthersByDefault;
    }
    if (!prevEnabled && settings.enabled && cfg.isHomePath(location.pathname)) {
      startBootstrapping();
    }
    scheduleApply();
  });

  chrome.storage.sync.get(cfg.STORAGE_KEY, (result) => {
    settings = cfg.normalizeSettings(result && result[cfg.STORAGE_KEY]);
    othersExpanded = !settings.hideOthersByDefault;
    lastPath = location.pathname;

    if (settings.enabled && cfg.isHomePath(location.pathname)) {
      startBootstrapping();
    }

    startObserver();
    scheduleApply();
  });
})();
