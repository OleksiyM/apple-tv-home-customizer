(function () {
  "use strict";

  const cfg = window.ATVC_CONFIG;
  if (!cfg) return;

  const enabledToggle = document.getElementById("enabledToggle");
  const controlsBody = document.getElementById("controlsBody");
  const shelfList = document.getElementById("shelfList");
  const hideOthersToggle = document.getElementById("hideOthersToggle");
  const hideHeroToggle = document.getElementById("hideHeroToggle");
  const pauseHeroVideoToggle = document.getElementById("pauseHeroVideoToggle");
  const fixPlayerMenusToggle = document.getElementById("fixPlayerMenusToggle");
  const autoRedirectToggle = document.getElementById("autoRedirectToggle");
  const regionInput = document.getElementById("regionInput");
  const regionWrap = regionInput.closest(".region-input-wrap");
  const resetBtn = document.getElementById("resetBtn");
  const saveStatus = document.getElementById("saveStatus");

  let settings = cfg.normalizeSettings(null);
  let statusTimer = null;

  function showSavedStatus(text) {
    saveStatus.textContent = text;
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      saveStatus.textContent = "";
    }, 1200);
  }

  function saveSettings(next) {
    settings = cfg.normalizeSettings(next);
    chrome.storage.sync.set({ [cfg.STORAGE_KEY]: settings }, () => {
      showSavedStatus("Saved");
    });
  }

  function moveShelf(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= settings.pinnedOrder.length) return;
    const nextOrder = settings.pinnedOrder.slice();
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(target, 0, moved);
    saveSettings({ ...settings, pinnedOrder: nextOrder });
    render();
  }

  function renderShelfList() {
    shelfList.textContent = "";

    settings.pinnedOrder.forEach((id, idx) => {
      const def = cfg.SHELF_DEFINITIONS[id];
      if (!def) return;

      const li = document.createElement("li");
      li.className = "shelf-item";

      const label = document.createElement("label");
      label.className = "shelf-check";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = Boolean(settings.enabledShelves[id]);
      checkbox.addEventListener("change", () => {
        saveSettings({
          ...settings,
          enabledShelves: {
            ...settings.enabledShelves,
            [id]: checkbox.checked
          }
        });
      });

      const name = document.createElement("span");
      name.className = "shelf-name";
      name.textContent = def.label;

      label.appendChild(checkbox);
      label.appendChild(name);

      const actions = document.createElement("div");
      actions.className = "shelf-actions";

      const upBtn = document.createElement("button");
      upBtn.type = "button";
      upBtn.className = "move-btn";
      upBtn.textContent = "↑";
      upBtn.title = "Move up";
      upBtn.disabled = idx === 0;
      upBtn.addEventListener("click", () => moveShelf(idx, -1));

      const downBtn = document.createElement("button");
      downBtn.type = "button";
      downBtn.className = "move-btn";
      downBtn.textContent = "↓";
      downBtn.title = "Move down";
      downBtn.disabled = idx === settings.pinnedOrder.length - 1;
      downBtn.addEventListener("click", () => moveShelf(idx, 1));

      actions.appendChild(upBtn);
      actions.appendChild(downBtn);

      li.appendChild(label);
      li.appendChild(actions);
      shelfList.appendChild(li);
    });
  }

  function render() {
    enabledToggle.checked = settings.enabled;
    controlsBody.classList.toggle("is-disabled", !settings.enabled);
    hideOthersToggle.checked = settings.hideOthersByDefault;
    hideHeroToggle.checked = settings.alwaysHideHero;
    pauseHeroVideoToggle.checked = settings.pauseHiddenHeroVideo;
    fixPlayerMenusToggle.checked = settings.fixPlayerMenus;
    autoRedirectToggle.checked = settings.autoRedirectRegion;
    if (document.activeElement !== regionInput) {
      regionInput.value = settings.regionCode;
    }
    regionWrap.classList.remove("is-invalid");
    renderShelfList();
  }

  enabledToggle.addEventListener("change", () => {
    saveSettings({ ...settings, enabled: enabledToggle.checked });
    render();
  });

  hideOthersToggle.addEventListener("change", () => {
    saveSettings({ ...settings, hideOthersByDefault: hideOthersToggle.checked });
  });

  hideHeroToggle.addEventListener("change", () => {
    saveSettings({ ...settings, alwaysHideHero: hideHeroToggle.checked });
  });

  pauseHeroVideoToggle.addEventListener("change", () => {
    saveSettings({ ...settings, pauseHiddenHeroVideo: pauseHeroVideoToggle.checked });
  });

  fixPlayerMenusToggle.addEventListener("change", () => {
    saveSettings({ ...settings, fixPlayerMenus: fixPlayerMenusToggle.checked });
  });

  autoRedirectToggle.addEventListener("change", () => {
    saveSettings({ ...settings, autoRedirectRegion: autoRedirectToggle.checked });
  });

  regionInput.addEventListener("input", () => {
    const val = regionInput.value.trim().toLowerCase();
    const valid = /^[a-z]{2}$/.test(val);
    regionWrap.classList.toggle("is-invalid", !valid);
    if (valid) {
      saveSettings({ ...settings, regionCode: val });
    }
  });

  regionInput.addEventListener("blur", () => {
    const val = regionInput.value.trim().toLowerCase();
    if (!/^[a-z]{2}$/.test(val)) {
      regionInput.value = settings.regionCode;
      regionWrap.classList.remove("is-invalid");
    }
  });

  resetBtn.addEventListener("click", () => {
    saveSettings(cfg.DEFAULT_SETTINGS);
    render();
  });

  chrome.storage.sync.get(cfg.STORAGE_KEY, (result) => {
    settings = cfg.normalizeSettings(result && result[cfg.STORAGE_KEY]);
    render();
  });
})();
