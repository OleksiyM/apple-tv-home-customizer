# Apple TV Home Customizer

**English** | [Русский](README.ru.md)

A lightweight, zero-build Chrome extension (Manifest V3) for customizing `tv.apple.com` (designed for the English web interface).

## Features (Home)

- **Pin and reorder top shelves** on the `tv.apple.com` Home page (default order):
  1. **Watchlist**
  2. **Continue Watching** (`Continue Watching on Apple TV`)
  3. **Coming to Apple TV**
  4. **For You**
- **Hide clutter behind a single toggle**: hides the top hero banner (`epic-stage`), the bottom devices promo section, and all other shelves by default, placing an inline **Show other shelves (N) / Hide other shelves** button right below your pinned shelves.
- **Automatic lazy-shelf loading**: Apple paginates Home shelves in batches of 10. The extension waits for your pinned shelves to load automatically—both on initial page load and when navigating back to Home from a movie or show page.
- **Non-destructive SPA handling**: reorders shelves purely with CSS `order` without moving Svelte DOM nodes, and cleanly strips all Home customizations when navigating to movie, show, or MLS pages.

## Extra Features

- **Storefront Region Auto-Redirect (`tv.apple.com/` → `tv.apple.com/ua`)**  
  Runs at `document_start` on the bare root URL (`https://tv.apple.com/`) and redirects immediately to your configured 2-letter region storefront (default `ua`). Avoids landing on the US storefront where local or purchased titles are hidden behind the location banner.
- **Pause Hidden Hero Promo Video (`Pause hidden hero promo video`)**  
  While the top hero banner is hidden, mutes and pauses any `<video>` inside `epic-stage` and intercepts background autoplay retries so hidden trailers do not waste bandwidth or CPU.
- **Dark Subtitle & Audio Menu Fix (`Fix dark subtitle & audio menus`)**  
  Fixes unreadable black-on-black native `<select>` dropdowns in the Apple TV web player under Chrome dark mode on Linux—including inside open Shadow DOM components (`amp-audio-tracks-control`, `amp-captions-control`, and contextual menus) across all `tv.apple.com/*` pages.

## Popup Controls

Click the extension icon in Chrome to customize everything live (synced via `chrome.storage.sync` with no page reload required):

<p align="center">
  <img src="docs/popup.png" alt="Apple TV Home Customizer popup" width="320">
</p>

- **Master switch** in the header to enable or disable all customizations instantly.
- **Pinned shelves (top of Home)** — toggle each of the 4 shelves and reorder them with `↑` / `↓`.
- **Clutter & Layout** — `Hide other shelves by default`, `Always hide top hero banner`, and `Pause hidden hero promo video`.
- **Player** — `Fix dark subtitle & audio menus`.
- **Storefront Region** — `Auto-redirect '/'` toggle and 2-letter country code input (e.g., `ua`, `us`, `gb`).
- **Reset to defaults** — restore all default settings.

## Installation (Load Unpacked)

1. Clone or download this repository (`apple-tv-home-customizer`).
2. Open `chrome://extensions/` in Chrome.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the `apple-tv-home-customizer` folder.
5. After pulling or editing files later, click **Reload** on the extension card in `chrome://extensions/`.

## Project Structure

```text
apple-tv-home-customizer/
├── manifest.json          # Manifest V3 configuration
├── LICENSE                # MIT License
├── README.md              # English documentation
├── README.ru.md           # Russian documentation
├── .gitignore
├── shared/
│   └── config.js          # Default settings, normalization, shelf matchers
├── content/
│   ├── redirect.js        # Early region redirect from tv.apple.com/
│   ├── content.js         # Shelf ordering/hiding, lazy bootstrap, hero pause, menu fix
│   └── content.css        # Divider, hidden state, and dark select menu styles
├── popup/
│   ├── popup.html         # Extension popup markup
│   ├── popup.css          # Dark theme compact popup styles
│   └── popup.js           # Settings UI & storage sync logic
├── docs/
│   └── popup.png          # Popup screenshot
└── icons/                 # Extension icons (16, 48, 128 px)
```

## Apple TV Watchlist Quirks

- **Watchlist vs. Continue Watching**: on Apple's side, the **Watchlist** shelf only shows titles you have **not started yet**. As soon as playback progress begins, Apple moves the title out of Watchlist and keeps it only in **Continue Watching**.
- **Unreleased ("Coming Soon") titles**: clicking "Add to Watchlist" on an upcoming show saves the checkmark for release day, but the card will only appear on the Watchlist shelf after the show premieres (keep **Coming to Apple TV** pinned to track upcoming releases).

## License

[MIT](LICENSE)
