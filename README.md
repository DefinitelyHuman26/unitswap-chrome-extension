# UnitSwap — Inline Page Unit Converter & Toolbar

A lightweight, privacy-first **Manifest V3** Chrome extension that translates Metric and Imperial units **inline on any webpage** (including tables, hyperlinks, and Wikipedia Parsoid split nodes) and includes a **7-category live conversion toolbar**.

![UnitSwap Inline Converter & Toolbar](screenshots/slide1-hero.png)

## Screenshots

| Popup & Quick Converter Toolbar | Hover Tooltip (`Original: ...`) |
| :---: | :---: |
| ![UnitSwap Popup UI](screenshots/popup-ui.png) | ![UnitSwap Hover Tooltip](screenshots/hover-tooltip.png) |

### Table Header & Column Conversion

**Before (`kPa`, `kW`):**
![Table Before Conversion](screenshots/table-before.jpg)

**After (`PSI`, `HP`, plus inline caption temperatures):**
![Table After Conversion](screenshots/table-after.jpg)

## Features

- **Inline Webpage Unit Translator (`To Imperial` / `To Metric`):**
  - **Replace Inline:** Swaps values and units directly on the page while preserving clickable `<a>` hyperlinks and non-breaking spaces.
  - **Annotate (Keep Orig):** Preserves the original value/link and appends the converted value in parentheses.
  - **Hover Original Tooltip:** Hovering any converted value displays a floating tooltip with the exact original text.
  - **1-Click Restore:** Cleanly reverts all converted text nodes, links, spans, table headers, and table cells back to their original DOM state without reloading the tab.
- **Smart Parsing & DOM Safety:**
  - Supports comma-formatted numbers (`2,000 kPa`, `3,200 psi`), hyphen/en-dash/`to` ranges (`1–290 psi`, `100 to 125 psi`), compound heights (`5'10"` → `cm`), US vs. Imperial gallons (`3,500 US gallons`, `2,900 imp gal`), and table column headers (`<th>Power consumption (kW)</th>` + numeric `<td>` cells).
  - Handles split DOM nodes such as hyperlinked units (`1 <a href="#">psi</a>`) and Wikipedia Parsoid `&nbsp;` entity spans (`<span typeof="mw:Entity">&nbsp;</span>`).
  - Avoids false positives on model codes (`R-22 in`), quoted numbers (`'0.880'`), currencies/times (`$5M`, `10 a.m.`), and skips `<script>`, `<style>`, `<noscript>`, `<textarea>`, `<input>`, `<select>`, `<code>`, `<pre>`, `<svg>`, and `contenteditable` elements.
- **Quick Converter Toolbar:**
  - Two-way live converter with unit swap across **Temperature**, **Pressure** (`PSI`, `kPa`, `bar`, `inWC`), **Length**, **Mass / Weight**, **Volume**, **Power** (`W`, `kW`, `HP`, `BTU/hr`), and **Speed** (`km/h`, `mph`, `m/s`, `ft/min`).

## Supported Inline Conversions

- **To Imperial:** `°C` → `°F`, `MPa` / `kPa` / `bar` → `PSI`, `mm` / `cm` → `in`, `meter(s)` → `ft`, `km` → `mi`, `km/h` / `kph` → `mph`, `kg` → `lb`, `gram(s)` → `oz`, `L` / `liter(s)` → `gal`, `kW` → `HP`
- **To Metric:** `°F` → `°C`, `psi` / `psig` / `psia` → `kPa`, `in` / `inch(es)` / `"` → `cm`, `ft` / `foot` / `feet` / `'` → `m`, `5'10"` → `cm`, `mi` / `mile(s)` → `km`, `mph` → `km/h`, `lb` / `lbs` / `pound(s)` → `kg`, `oz` / `ounce(s)` → `g`, `US gal` / `imp gal` / `gallon(s)` → `L`, `HP` → `kW`

## Permissions & Privacy

UnitSwap requests only the minimum permissions required under Manifest V3:

- **`activeTab`**: Grants temporary access to the currently active tab *only* when you click **Convert Page** or **Restore** in the popup. No `<all_urls>` or persistent host permissions are requested.
- **`scripting`**: Injects the self-contained page conversion and restoration functions on demand when triggered from the popup.

UnitSwap runs 100% locally in your browser with **no external CDNs, no analytics, no network requests, and no stored user data**. See [PRIVACY.md](PRIVACY.md) for full details.

## Installation (Load Unpacked)

1. Clone or download this repository.
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the project root directory containing `manifest.json`.

<!-- Once live on the Chrome Web Store, I will add link here:
## Chrome Web Store
[Install UnitSwap from the Chrome Web Store](https://chromewebstore.google.com/...)
-->

## License

[MIT](LICENSE)
