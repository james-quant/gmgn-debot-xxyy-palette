<div align="center">
  <img src="icons/icon-128.png" width="72" alt="GMGN · DeBot · BasedBot · Ave · XXYY Palette" />
  <h1>GMGN · DeBot · BasedBot · Ave · XXYY Palette</h1>
  <p><strong>Low-latency Chrome Manifest V3 trading terminal palette, below-chart dashboard, and docked multi-column sidebar for <code>gmgn.ai</code>, <code>debot.ai</code>, <code>basedbot.app</code> &amp; <code>ave.ai</code></strong></p>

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

**GMGN · DeBot · BasedBot · Ave · XXYY Palette** (`v1.4.2`) transforms [GMGN.AI](https://gmgn.ai), [DeBot](https://debot.ai), [BasedBot](https://basedbot.app), and [Ave.ai](https://ave.ai) with a cohesive XXYY dark liquid-glass trading terminal aesthetic, instant React/API-driven metrics, and a dockable multi-column live feed sidebar without adding external runtime dependencies.

### Core Features

- **Source-Mapped XXYY Dark Palette & Liquid-Glass UI**: Unified dark theme across token charts, holder tables, wallet panels, subviews, and K-line overlays (`theme.css`, `wallet.css`, `dashboard.css`, `debot.css`, `basedbot.css`, `ave.css`).
- **Docked Multi-Column Live Sidebar**: View **Watchlist (收藏)**, **Wallet Track (追踪)**, **Signal Monitor (监控)**, **X / Twitter Tracker (推特)**, **Trending (热门)**, and **Recent** feeds side-by-side (`sidebar.js`, `debot-sidebar.js`, `basedbot-sidebar.js`, `ave-sidebar.js`), with `0ms` `localStorage` preference hydration and instant SWR cache restore.
- **Adaptive Single-Row Cards (`200px–620px`)**: CSS `@container` layout with horizontal-scroll density modes (`sidebar.css`, `debot-sidebar.css`, `basedbot-sidebar.css`, `ave-sidebar.css`) designed to stay compact alongside charts.
- **Below-Chart Stats Dashboard, Quick Settings (`Alt+X`) & Per-Column Width Controls (`200px–620px`)**: Multi-period stats dashboard (`dashboard.js`, `chart.js`, `debot-chart.js`, `basedbot-chart.js`, `ave-chart.js`), customizable K-line quick labels (`labels.js`), independent per-column sidebar width sliders/inputs across all 4 DEXs, and an in-page floating settings panel (`ui.js`, `debot.js`, `basedbot.js`, `ave.js`) synced with the 4-tab extension popup (`popup.html`, `popup.js`).
- **Real-Time Mutation Sync, Native Default Wallet Avatars & Strict Following Isolation (`v1.4.2`)**: Instant mutation-driven feed refresh without page reload across all 4 DEXs (covering DeBot rank/self-select endpoints, GMGN Worker/SharedWorker object frames & remark refresh, Ave SharedWorker & empty-watchlist clearing, and BasedBot mid-flight rerun chaining), deterministic inline SVG default wallet avatars in **Wallet Track (追踪)** when an address/remark has no custom image, and strict **Following (关注)** isolation in BasedBot X Tracker without global feed fallbacks.

---

## Architecture & Engineering Highlights

1. **Strict Multi-Site MV3 Isolation**
   - Configured via `manifest.json` (`manifest_version: 3`, `permissions: ["storage"]`) with 16 scoped `content_scripts` blocks isolating `https://gmgn.ai/*`, `https://*.debot.ai/*`, `https://*.basedbot.app/*`, and `https://*.ave.ai/*` scripts, stylesheets, and storage keys (`prefs.js`, `debot-prefs.js`, `basedbot-prefs.js`, `ave-prefs.js`).
2. **DeBot Direct JSON API Layer (`debot-sidebar.js`)**
   - Replaces heavy hidden iframes across all 6 DeBot sidebar feeds with direct JSON API calls, 24h stale-while-revalidate caching, HTTP `429` cooldown backoff, cursor pagination, and Binance Square feed support.
3. **GMGN, DeBot, BasedBot & Ave Hybrid Low-Latency Real-Time Pipelines (`*-tap.js` + `*-sidebar.js`)**
   - Combines direct JSON endpoints with **MAIN-world passive WebSocket / Worker / SharedWorker / XHR / fetch taps** (`gmgn-tap.js`, `debot-tap.js`, `basedbot-tap.js`, `ave-tap.js`, injected at `document_start` across `all_frames: true`) that mirror parsed read-only feed payloads to each content script via `window.postMessage` pinned strictly to `location.origin`.
   - Zero request mutation or credential access: never calls `setRequestHeader`, never reads response headers, `document.cookie`, `localStorage`, or `sessionStorage`, and automatically falls back to DOM scraping outside the freshness window.
4. **In-Page Chart & Fiber Metrics Bridges (`chart.js`, `debot-chart.js`, `basedbot-chart.js`, `ave-chart.js`)**
   - Reads multi-period token metrics cleanly from in-memory page state (`document_idle`, `MAIN` world) without fragile table DOM scraping.
5. **Main-Thread Performance Hygiene**
   - Filters extension-owned DOM mutations early inside `MutationObserver` callbacks and pauses polling/animation timers when `document.hidden` is true.
6. **Zero-Dependency Test Harness (`tests/verify_extension.mjs`)**
   - Runs automated unit, security, DOM/VM integration, and schema-parser regression checks purely on built-in Node.js modules (`node:vm`, `node:assert/strict`) in GitHub Actions CI.

---

## Installation

### Option 1 — Download Pre-Packaged Release (Recommended)
1. Download the latest `gmgn-debot-xxyy-palette-v1.4.2.zip` from [GitHub Releases](https://github.com/james-quant/gmgn-debot-xxyy-palette/releases).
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

# 2. Run all automated VM & regression checks
node tests/verify_extension.mjs
```

---

## Project Structure

```text
.
├── manifest.json                 # Chrome MV3 manifest (16 scoped content_scripts entries)
├── gmgn-tap.js                   # GMGN MAIN-world passive XHR/fetch tap
├── prefs.js / ui.js              # GMGN preferences store & Alt+X quick settings overlay
├── sidebar.js / sidebar.css      # GMGN multi-column sidebar (API + tap + DOM fallback)
├── dashboard.js / dashboard.css  # Below-chart stats dashboard & layout overrides
├── chart.js / labels.js          # MAIN-world React Fiber metrics bridge & K-line labels
├── wallet.js / wallet.css        # Wallet tracker styling & interactions
├── subviews.js / subviews.css    # Modal / subview styling & contract adapters
├── monitor-list.js               # Monitor column list rendering helpers
├── contract.js / subview-contract.js
├── debot-tap.js / debot-prefs.js / debot.js / debot.css
├── debot-sidebar.js / debot-sidebar.css
├── debot-chart.js
├── basedbot-tap.js / basedbot-prefs.js / basedbot.js / basedbot.css
├── basedbot-sidebar.js / basedbot-sidebar.css / basedbot-chart.js
├── ave-tap.js / ave-prefs.js / ave.js / ave.css
├── ave-sidebar.js / ave-sidebar.css / ave-chart.js
├── popup.html / popup.js / popup.css
├── theme.css / font-faces.css / *reference.css
├── icons/                        # Extension icons (16..128px)
├── tests/
│   ├── verify_extension.mjs      # Node VM regression & security test suite (73 checks)
│   ├── rt_basedbot.mjs           # Standalone BasedBot WS/Worker stream tests
│   ├── rt_ave_debot.mjs          # Standalone Ave & DeBot real-time stream tests
│   └── fixtures/gmgn_schemas.json
└── .github/workflows/ci.yml      # GitHub Actions CI workflow
```

---

## 中文说明

**GMGN · DeBot · BasedBot · Ave · XXYY Palette** (`v1.4.2`) 是一款零第三方依赖的 Chrome Manifest V3 扩展，为 `gmgn.ai`、`debot.ai`、`basedbot.app` 与 `ave.ai` 四大交易终端提供 XXYY 暗黑液态玻璃配色、K 线标签、图下数据仪表盘、多栏侧边栏、独立分栏宽度调节（`200px–620px`）与 `Alt+X` 快捷设置面板。

- **四站严格隔离**：`manifest.json` 仅申请 `storage` 权限，16 组 `content_scripts` 按域名严格隔离脚本、样式与本地存储键（`prefs.js` / `debot-prefs.js` / `basedbot-prefs.js` / `ave-prefs.js`），弹窗与页内面板支持独立设置各分栏宽度。
- **DeBot 全直连架构**：侧边栏 6 大数据源全部切换为 JSON API 直连，移除隐藏 iframe，内置 24 小时 SWR 本地缓存、HTTP `429` 退避冷却与游标分页。
- **四端原生实时流混合管线与无刷新同步**：直连公共接口结合 `MAIN` world 无侵入旁路响应监听（`*-tap.js`，覆盖 WebSocket / Worker / SharedWorker / XHR / fetch），通过严格校验 `location.origin` 的 `postMessage` 推送至侧边栏，并在收藏/取消收藏/分组/备注变更时即时触发免刷新更新（修复 DeBot TDZ 与读写接口区分、GMGN Worker 对象帧与备注刷新、Ave SharedWorker 与空收藏清理、BasedBot 并发重拉与空自选清理）。
- **四端追踪默认头像与 BasedBot 推特关注严格隔离**：四端「追踪」分栏在地址或备注无自定义头像时统一渲染原生风格确定性 SVG 钱包头像；BasedBot 推特「关注」分栏严格按原生已关注账号/钱包过滤（移除全局 `fomo` 回退，隔离 API / WS / DOM / 本地缓存）。
- **主线程性能与工程保障**：`MutationObserver` 过滤扩展自身 DOM 变更、`document.hidden` 自动暂停后台定时器，并配备 73 项 Node.js `vm` 自动化测试与跨平台 GitHub Actions CI。

**本地加载方法**：从 [Releases](https://github.com/james-quant/gmgn-debot-xxyy-palette/releases) 下载 `gmgn-debot-xxyy-palette-v1.4.2.zip` 解压后，打开 `chrome://extensions` 开启开发者模式，点击「加载已解压的扩展程序」选择目录即可。

---

## License

- Extension code: [MIT License](LICENSE)
- Bundled Inter font license: [SIL Open Font License 1.1](Inter-LICENSE.txt)
