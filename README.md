<div align="center">
  <img src="icons/icon-128.png" width="72" alt="GMGN & DeBot · XXYY Palette" />
  <h1>GMGN &amp; DeBot · XXYY Palette</h1>
  <p><strong>Low-latency Chrome Manifest V3 trading terminal palette, below-chart dashboard, and docked multi-column sidebar for <code>gmgn.ai</code> &amp; <code>debot.ai</code></strong></p>

  <p>
    <a href="https://github.com/james-quant/gmgn-debot-xxyy-palette/actions/workflows/ci.yml">
      <img src="https://github.com/james-quant/gmgn-debot-xxyy-palette/actions/workflows/ci.yml/badge.svg" alt="CI" />
    </a>
    <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome Manifest V3" />
    <img src="https://img.shields.io/badge/Dependencies-Zero%20(Vanilla%20JS%2FCSS)-2ea44f" alt="Zero Dependencies" />
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" />
    </a>
  </p>
</div>

---

## Overview

**GMGN & DeBot · XXYY Palette** (`v1.3.0`) transforms [GMGN.AI](https://gmgn.ai) and [DeBot](https://debot.ai) with a cohesive XXYY dark liquid-glass trading terminal aesthetic, instant React/API-driven metrics, and a dockable multi-column live feed sidebar without adding external runtime dependencies.

### Core Features

- **Source-Mapped XXYY Dark Palette & Liquid-Glass UI**: Unified dark theme across token charts, holder tables, wallet panels, subviews, and K-line overlays (`theme.css`, `wallet.css`, `dashboard.css`, `debot.css`).
- **Docked Multi-Column Live Sidebar**: View **Watchlist (收藏)**, **Wallet Track (追踪)**, **Signal Monitor (监控)**, **X / Twitter Tracker (推特)**, **Trending (热门)**, and **Recent** feeds side-by-side (`sidebar.js`, `debot-sidebar.js`), with `0ms` `localStorage` preference hydration and instant SWR cache restore.
- **Adaptive Single-Row Cards (`200px–620px`)**: CSS `@container` layout with horizontal-scroll density modes (`sidebar.css`, `debot-sidebar.css`) designed to stay compact alongside charts.
- **Below-Chart Stats Dashboard & Quick Settings (`Alt+X`)**: Multi-period stats dashboard (`dashboard.js`, `chart.js`, `debot-chart.js`), customizable K-line quick labels (`labels.js`), and an in-page floating settings panel (`ui.js`) synced with the extension popup (`popup.html`, `popup.js`).

---

## Architecture & Engineering Highlights

1. **Strict Dual-Site MV3 Isolation**
   - Configured via `manifest.json` (`manifest_version: 3`, `permissions: ["storage"]`) with 7 scoped `content_scripts` blocks separating `https://gmgn.ai/*` and `https://*.debot.ai/*` scripts, stylesheets, and storage keys (`prefs.js` vs `debot-prefs.js`).
2. **DeBot Direct JSON API Layer (`debot-sidebar.js`)**
   - Replaces heavy hidden iframes across all 6 DeBot sidebar feeds with direct JSON API calls, 24h stale-while-revalidate caching, HTTP `429` cooldown backoff, cursor pagination, and Binance Square feed support.
3. **GMGN Hybrid Low-Latency Pipeline (`gmgn-tap.js` + `sidebar.js`)**
   - Uses direct public JSON endpoints for `trending` and `twitter_all` feeds, combined with a **MAIN-world passive XHR/fetch response tap** (`gmgn-tap.js`, injected at `document_start` across `all_frames: true`) that mirrors parsed read-only JSON feed payloads to the content script via `window.postMessage` pinned strictly to `location.origin`.
   - Zero request mutation or credential access: never calls `setRequestHeader`, never reads response headers, `document.cookie`, or `localStorage`, and automatically falls back to DOM scraping outside a 20s freshness window.
4. **React Fiber Metrics Bridge (`chart.js`)**
   - Reads multi-period token metrics cleanly from in-memory component state (`document_idle`, `MAIN` world) without fragile table DOM scraping.
5. **Main-Thread Performance Hygiene**
   - Filters extension-owned DOM mutations early inside `MutationObserver` callbacks and pauses polling/animation timers when `document.hidden` is true.
6. **Zero-Dependency Test Harness (`tests/verify_extension.mjs`)**
   - Runs 48 automated unit, security, DOM/VM integration, and schema-parser regression checks purely on built-in Node.js modules (`node:vm`, `node:assert/strict`) in GitHub Actions CI.

---

## Installation

### Option 1 — Download Pre-Packaged Release (Recommended)
1. Download the latest `gmgn-debot-xxyy-palette-v1.3.0.zip` from [GitHub Releases](https://github.com/james-quant/gmgn-debot-xxyy-palette/releases).
2. Extract the archive to a local folder.
3. Open `chrome://extensions` in Chrome (or Chromium-based browser), enable **Developer mode**, click **Load unpacked**, and select the extracted folder.

### Option 2 — Clone from Source
```bash
git clone https://github.com/james-quant/gmgn-debot-xxyy-palette.git
```
Load the cloned directory directly via **chrome://extensions → Load unpacked**.

---

## Development & Verification

Requires **Node.js 20+** (tested on Node 22 in CI) with zero `npm install` needed:

```bash
# 1. Syntax check every extension script
for f in *.js; do node --check "$f" || exit 1; done

# 2. Run all 48 automated VM & regression checks
node tests/verify_extension.mjs
```

---

## Project Structure

```text
.
├── manifest.json                 # Chrome MV3 manifest (7 scoped content_scripts entries)
├── gmgn-tap.js                   # MAIN-world passive XHR/fetch tap (origin-pinned postMessage)
├── prefs.js / ui.js              # GMGN preferences store & Alt+X quick settings overlay
├── sidebar.js / sidebar.css      # GMGN multi-column sidebar (API + tap + DOM fallback)
├── dashboard.js / dashboard.css  # Below-chart stats dashboard & layout overrides
├── chart.js / labels.js          # MAIN-world React Fiber metrics bridge & K-line labels
├── wallet.js / wallet.css        # Wallet tracker styling & interactions
├── subviews.js / subviews.css    # Modal / subview styling & contract adapters
├── monitor-list.js               # Monitor column list rendering helpers
├── contract.js / subview-contract.js
├── debot-prefs.js / debot.js / debot.css
├── debot-sidebar.js / debot-sidebar.css
├── debot-chart.js
├── popup.html / popup.js / popup.css
├── theme.css / font-faces.css / *reference.css
├── icons/                        # Extension icons (16..128px)
├── tests/
│   ├── verify_extension.mjs      # 48-check Node VM test suite
│   └── fixtures/gmgn_schemas.json
└── .github/workflows/ci.yml      # GitHub Actions CI workflow
```

---

## 中文说明

**GMGN & DeBot · XXYY Palette** (`v1.3.0`) 是一款零第三方依赖的 Chrome Manifest V3 扩展，为 `gmgn.ai` 与 `debot.ai` 提供 XXYY 暗黑液态玻璃交易终端配色、K 线标签、图下数据仪表盘、多栏侧边栏与 `Alt+X` 快捷设置面板。

- **DeBot 全直连架构**：侧边栏 6 大数据源全部切换为 JSON API 直连，移除隐藏 iframe，内置 24 小时 SWR 本地缓存、HTTP `429` 退避冷却与游标分页。
- **GMGN 低延迟混合管线**：`trending` 与 `twitter_all` 走直连 API；`track` / `monitor` / `fav` / `twitter` 通过 `MAIN` world 无侵入旁路响应监听（`gmgn-tap.js`）实时捕获页面原生 JSON 响应并通过严格校验 `location.origin` 的 `postMessage` 推送至侧边栏，零 Cookie/Header 读取，20 秒过期自动回退 DOM。
- **主线程性能与工程保障**：`MutationObserver` 过滤扩展自身 DOM 变更、`document.hidden` 自动暂停后台定时器，并配备基于 Node.js `vm` 的 48 项自动化测试套件与 GitHub Actions CI。

**本地加载方法**：从 [Releases](https://github.com/james-quant/gmgn-debot-xxyy-palette/releases) 下载 `gmgn-debot-xxyy-palette-v1.3.0.zip` 解压后，打开 `chrome://extensions` 开启开发者模式，点击「加载已解压的扩展程序」选择目录即可。

---

## License

- Extension code: [MIT License](LICENSE)
- Bundled Inter font license: [SIL Open Font License 1.1](Inter-LICENSE.txt)
