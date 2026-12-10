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

**GMGN · DeBot · BasedBot · Ave · XXYY Palette** (`v1.6.0`) transforms [GMGN.AI](https://gmgn.ai), [DeBot](https://debot.ai), [BasedBot](https://basedbot.app), and [Ave.ai](https://ave.ai) with a cohesive XXYY dark liquid-glass trading terminal aesthetic, instant React/API-driven metrics, and a dockable multi-column live feed sidebar without adding external runtime dependencies.

### Standalone Single-DEX Editions (`v1.6.0`)

Prefer a lightweight extension scoped to just one trading terminal? Each single-platform edition bundles **only** that DEX's scripts, styles, and single-site `manifest.json` (`permissions: ["storage"]`) with zero cross-DEX files:

| Platform | Standalone GitHub Repository | Release Archive |
| :--- | :--- | :--- |
| **GMGN.AI** | [`james-quant/gmgn-xxyy-palette`](https://github.com/james-quant/gmgn-xxyy-palette) | `gmgn-xxyy-palette-v1.6.0.zip` |
| **DeBot.ai** | [`james-quant/debot-xxyy-palette`](https://github.com/james-quant/debot-xxyy-palette) | `debot-xxyy-palette-v1.6.0.zip` |
| **BasedBot.app** | [`james-quant/basedbot-xxyy-palette`](https://github.com/james-quant/basedbot-xxyy-palette) | `basedbot-xxyy-palette-v1.6.0.zip` |
| **Ave.ai** | [`james-quant/ave-xxyy-palette`](https://github.com/james-quant/ave-xxyy-palette) | `ave-xxyy-palette-v1.6.0.zip` |

### Core Features

- **Per-DEX Master Enable/Disable Switch (`v1.6.0`, `enabled`)**: Toggle each terminal (`GMGN`, `DeBot`, `BasedBot`, `Ave`) independently on or off from the popup power bar. Disabling a platform performs a full zero-overhead teardown — disconnecting `MutationObserver`s, stopping timers and IDB polls, short-circuiting `MAIN`-world stream taps, stripping injected `data-xxyy-*` attributes, and unmounting Shadow DOM hosts & sidebars — and re-enabling resumes live without a page reload.
- **BasedBot Real-Time Engine Fixes (`v1.6.0`)**: Fixed dropped `subscribed` worker events, added `\n`-delimited NDJSON multi-frame & binary `ArrayBuffer`/`Blob` UTF-8 decoding, passive `SharedWorker` and streaming `fetch` support, direct WS `tradeRecords` / `monitorRecords` ingestion into Track & Monitor feeds (zero HTTP-poll delay), `POOL_UPDATE`/`SWAP_INSERT` pool-to-token live sync across Watchlist/Trending/Header 24h %, live DOM metric refreshes on `apiCached` tabs, and Track click scroll-jump prevention.
- **Native UI Smoothness & Zero-Idle-Iframe Optimization (`v1.6.0`)**: Eliminated automatic background feeder `<iframe>` spawns on boot/poll across the 4 terminals, replaced `JSON.stringify` size checks on parsed objects with an `O(1)` shallow budget estimator, cached dark-page detection & React/Vue Fiber lookups, batched DOM reads/writes via `requestAnimationFrame`, and patched row metrics in-place without rebuilding cards.
- **Native Rich X / Twitter & Link-Preview Card Relocation (`v1.6.0`)**: Relocates sanitized native social/X cards directly into the docked sidebar and preserves full native push payloads — external **link preview cards** (`linkCard`/`card`/`urls`), multi-image & video poster media, nested `quotedTweet`/`replyTo` cards, translations, verified badges, and token callout pills.
- **4-DEX Track Card 24h % & Single-Row Token Header Far-Right 24h % (`v1.5.2`, `trackToken24h` / `headerToken24h`)**: Displays real 24h change percentages next to **Track (`追踪`)** token pills (with `calc(100% - 62px)` anti-clipping pill layout) and as a single-row far-right badge (`order: 999`) inside each DEX's token detail info bar (including inline `RiskBar` coexistence on GMGN), backed by passive tap, React Fiber, and on-demand API enrichment with zero fabricated fallback data and independent switches across Popup, `Alt+X`, and sidebar `cfg` drawers.
- **BasedBot Native Token Avatars & Launchpad/DEX Badges (`v1.5.2`)**: Preserves BasedBot's native token portraits and launchpad/DEX corner badges across **Watchlist (`自选`)**, **Trending (`热门`)**, **Recent (`最近`)**, QuickNav, and tap pipelines.

- **4-DEX Watchlist Hover Actions, Drag-to-Reorder & Click Anti-Flicker (`v1.5.1`)**: Drag tokens in **Watchlist (`自选`)** across all 4 DEXs with cross-chain `favOrder` persistence and one-click `还原` reset; hover any watchlist row for a translucent quick bar (`24×24px` buttons, `15px` icons, `10px` gap) to **Pin to Top (`⤒`)** or **Unfavorite (`★`)** with native API/storage sync, 45s tombstone protection, and rollback on server error; plus full click stability fixes (no false `GET` mutations, no single-group wipes, preserved `scrollTop` & price).
- **4-DEX Native Bridge & Full Token Name Fixes (`v1.5.1`)**: Fixed DeBot `wallet-position-track` sell-as-buy mapping (`Eo`/`Lo` + `unix_time`), expanded DeBot native chains (`elysium`, `xlayer`, `monad`) with strict chain persistence, aligned BasedBot/Ave/GMGN Track parity & side parsing, and eliminated truncated CJK token names & duplicate leading-emoji avatars.

- **Source-Mapped XXYY Dark Palette & Liquid-Glass UI**: Unified dark theme across token charts, holder tables, wallet panels, subviews, and K-line overlays (`theme.css`, `wallet.css`, `dashboard.css`, `debot.css`, `basedbot.css`, `ave.css`).
- **Docked Multi-Column Live Sidebar**: View **Watchlist (收藏)**, **Wallet Track (追踪)**, **Signal Monitor (监控)**, **X / Twitter Tracker (推特)**, **Trending (热门)**, and **Recent** feeds side-by-side (`sidebar.js`, `debot-sidebar.js`, `basedbot-sidebar.js`, `ave-sidebar.js`), with `0ms` `localStorage` preference hydration and instant SWR cache restore.
- **Custom View Zoom (`1×–20×`), Selective Regions & Trackpad Pinch-to-Zoom (`v1.5.0`)**: Live `viewZoom` slider (`1.0x–20.0x`), quick preset chips (`1x / 2x / 3x / 5x / 10x / 20x`), and reset (`↺`) paired with 4 independent affected-region checkboxes (**K-Line Chart `chart`**, **Below-Chart Dashboard `dashboard`**, **Token & Trade Panels `panels`**, and **Multi-Column Sidebar `sidebar`**). Logarithmic `--xx-view-ui-zoom` scaling (`1.000` at `1x` down to `0.600` at `20x`) applies cleanly across selected regions while TradingView K-lines automatically zoom out (`barSpacing = 6 / viewZoom`, clamped at `minBarSpacing = 0.02`) with gentle axis font sizing, a `320ms` refit guard across symbol switches, and native trackpad pinch-to-zoom (`ctrlKey` + `wheel` via `innerModel.zoomTime`).
- **Token Card Metric Order Toggle (`tokenPriceTop`, `v1.5.0`)**: Switch sidebar token rows across all 4 DEXs between the default **Change top / Price bottom (`涨幅在上 / 价格在下`)** and **Price top / Change bottom (`价格在上 / 涨幅在下`)** from any sidebar `cfg` drawer, the extension popup, or `Alt+X` quick settings panels, keeping solo-badge centering intact.
- **36px Avatar Card Relayout, Launchpad Badges & Subscript USD Prices (`v1.4.4`)**: Token rows across all 4 DEXs feature a `36×36px` avatar with bottom-right launchpad corner badges (Pump.fun, Four.meme, Clanker, LetsBonk, Noxa.fun, etc.), percentage-over-price grid alignment (`24h %` top-right above compact subscript USD prices like `$0.0₄114`), and non-shrinking `content-visibility: auto` virtualized scrolling across `200px–620px` columns.
- **32+ Chain-Colored Native Units (`v1.4.4`)**: Distinct chain-tinted native currency pills across **Track** and **Monitor** inflows (e.g., Base `#4C8DFF`, Ethereum `#8EA2F2`, Arbitrum `#28A0F0`, Optimism `#FF4D5E`, Robinhood `#CCFF00`, BNB `#F0B90B`, Solana `#B07CFF`, and 25+ additional chains).
- **Per-Column Custom Swatches, Adaptive Typography & Quick Font Presets A/B (`v1.4.4`)**: Independent per-column background color swatches (`8` presets + custom `<input type="color">` picker + reset), per-column/per-feed/per-field custom font sizes (`9px–24px`), column-width adaptive font scaling (`0.88×–1.20×`), and one-click **快速设置 A / Preset A** (`12/11/10px`, default on all columns) & **快速设置 B / Preset B** (`13/12/11px`, enlarged preset) with serialized auto-save persistence across rapid concurrent edits, cfg Done / tab / width / bg / chain actions, `sortSessionInit` boot hydration, and page reloads (`sidebar cfg` drawers, extension popup, and `Alt+X` quick settings panels).
- **BasedBot Deep Wallet/Live-Trades Bridging & Stable X Following Sync (`v1.4.4`)**: Native BasedBot wallet avatars (`https` portrait `<img>`, custom emoji, or deterministic SVG fallback) with direct `/wallet/<addr>` SPA navigation, `sessionStorage` `sc:tracker_history:*` + `.footer-bar` / `table-fixed` Live Trades bridging (including Robinhood), and resilient `推特 -> 关注` (`twitter_mine`) sync/recovery across page refresh, early-boot sticky tap replay, and `sc:xtracker:data`.
- **Below-Chart Stats Dashboard, `25×` TradingView K-Line Zoom-Out & Quick Settings (`Alt+X`)**: Multi-period stats dashboard (`dashboard.js`, `chart.js`, `debot-chart.js`, `basedbot-chart.js`, `ave-chart.js`), `25×` wider TradingView K-line zoom-out (`minBarSpacing = 0.02`) across all 4 DEXs, customizable K-line quick labels (`labels.js`), independent per-column sidebar widths (`200px–620px`), and 4-tab popup sync (`popup.html`, `popup.js`).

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

## Roadmap — Grok API On-Chain Signal Synthesis

Planned next-milestone integration with the **xAI Grok API** on top of the existing multi-DEX real-time pipelines (`*-tap.js` + `*-sidebar.js`):

- **Live X-Tracker × Smart-Money Cross-Correlation**: Correlate incoming social posts in the **X / Twitter Tracker** column with concurrent **Wallet Track** and **Signal Monitor** multi-chain inflows via Grok structured outputs, linking CT narrative catalysts directly to on-chain smart-money execution.
- **Inline Catalyst & Narrative Digest**: Surface compact, non-blocking token narrative summaries (launchpad provenance, smart-wallet cluster convergence, and X mention velocity) inside docked sidebar cards and the below-chart stats dashboard.
- **Trench Noise & Ticker-Spam Filtering**: Deduplicate and batch passive `MAIN`-world stream events (`gmgn-tap.js`, `debot-tap.js`, `basedbot-tap.js`, `ave-tap.js`) on the client before structured Grok inference to separate organic momentum from recycled ticker spam across Solana and EVM markets.
- **Isolated BYOK Execution**: User-supplied xAI API key stored strictly in isolated `chrome.storage.local` (or optional local relay) with `manifest.json` host/storage isolation intact and zero access to DEX cookies, request headers, or wallet credentials.

---

## Installation

### Option 1 — Download Pre-Packaged Release (Recommended)
1. Download the latest `gmgn-debot-xxyy-palette-v1.6.0.zip` (or any single-DEX zip `gmgn-xxyy-palette-v1.6.0.zip`, `debot-xxyy-palette-v1.6.0.zip`, `basedbot-xxyy-palette-v1.6.0.zip`, `ave-xxyy-palette-v1.6.0.zip`) from [GitHub Releases](https://github.com/james-quant/gmgn-debot-xxyy-palette/releases).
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
for f in *.js tests/*.mjs; do node --check "$f" || exit 1; done

# 2. Run all automated VM, real-time & standalone packaging checks
node tests/verify_extension.mjs
node tests/rt_basedbot.mjs
node tests/rt_ave_debot.mjs
node tests/build_standalone_editions.mjs --verify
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
│   ├── verify_extension.mjs      # Node VM regression, DOM & security test suite
│   ├── rt_basedbot.mjs           # Standalone BasedBot WS/Worker stream tests
│   ├── rt_ave_debot.mjs          # Standalone Ave & DeBot real-time stream tests
│   ├── build_standalone_editions.mjs # Single-DEX packager & --verify checker
│   └── fixtures/gmgn_schemas.json
└── .github/workflows/ci.yml      # GitHub Actions CI workflow
```

---

## 中文说明

**GMGN · DeBot · BasedBot · Ave · XXYY Palette** (`v1.6.0`) 是一款零第三方依赖的 Chrome Manifest V3 扩展，为 `gmgn.ai`、`debot.ai`、`basedbot.app` 与 `ave.ai` 四大交易终端提供 XXYY 暗黑液态玻璃配色、K 线标签、图下数据仪表盘、多栏侧边栏、自定义视图缩放（`1x–20x`）、独立分栏宽度与背景色调节（`200px–620px`）、字号自定义与快速预设（A/B）以及 `Alt+X` 快捷设置面板。

### 独立单平台精简版仓库（`v1.6.0`）

如果只需要某一个交易终端，可直接安装对应**独立单平台版**（仅打包该平台所需脚本、样式与 `manifest.json`，零跨平台冗余文件）：

- **GMGN 独立版**：[`james-quant/gmgn-xxyy-palette`](https://github.com/james-quant/gmgn-xxyy-palette)（`gmgn-xxyy-palette-v1.6.0.zip`）
- **DeBot 独立版**：[`james-quant/debot-xxyy-palette`](https://github.com/james-quant/debot-xxyy-palette)（`debot-xxyy-palette-v1.6.0.zip`）
- **BasedBot 独立版**：[`james-quant/basedbot-xxyy-palette`](https://github.com/james-quant/basedbot-xxyy-palette)（`basedbot-xxyy-palette-v1.6.0.zip`）
- **Ave 独立版**：[`james-quant/ave-xxyy-palette`](https://github.com/james-quant/ave-xxyy-palette)（`ave-xxyy-palette-v1.6.0.zip`）

### `v1.6.0` 更新要点

- **`v1.6.0` 四平台独立总开关（`enabled`）**：扩展弹窗顶部新增各平台独立启停开关；关闭任一平台后会立即执行零开销彻底卸载（断开所有 `MutationObserver`、停止定时器和 IDB 轮询、短路主世界旁路监听、清理 `data-xxyy-*` 属性并卸载 Shadow DOM 面板与侧边栏），重新开启时无需刷新页面即可实时热恢复。
- **`v1.6.0` BasedBot 实时引擎全面修复**：修复 `subscribed` 事件被丢弃问题，新增 `\n` 多帧 NDJSON 与二进制 `ArrayBuffer`/`Blob` UTF-8 解码、被动 `SharedWorker` 与流式 `fetch` 监听；WS `tradeRecords` / `monitorRecords` 直接实时写入追踪与监控栏（无需等待 HTTP 轮询），`POOL_UPDATE`/`SWAP_INSERT` 通过池-币映射同步更新自选/热门/顶栏 24h 涨跌幅，解除 `apiCached` 状态下对实时 DOM 指标刷新的拦截，并保持追踪点击防跳顶锚定。
- **`v1.6.0` 原生界面流畅度与零空闲 `iframe` 优化**：全面移除四端启动与常规轮询期间的自动后台 feeder `iframe`，将已解析对象的体积检查替换为 `O(1)` 浅层估算，缓存深色检测与 React/Vue Fiber 节点，采用 `requestAnimationFrame` 合并读写并原位更新行指标，显著降低主线程卡顿与重排。
- **`v1.6.0` 原生推特 / 外链富文本卡片无损迁移**：在侧边栏推特监控中支持直接迁移清洗后的原生社交卡片子树，并在 WS/API 实时推送中完整保留多图、视频封面、外链预览卡片（Link Preview）、引用/回复卡片、翻译、认证徽章与代币胶囊。

- **`v1.5.2` 四平台追踪卡片与详情页顶栏最右侧 24h 涨跌幅（含三端独立开关 `trackToken24h` / `headerToken24h`）**：
  - 在四家侧边栏**追踪（`track`）**卡片代币右侧新增真实 24h 涨跌幅角标（默认开启，胶囊限制 `calc(100% - 62px)` 防止长代币名挤压换行），打通实时成交、WebSocket、主世界被动监听与单币按需接口回填，无真实数据时自动隐藏、绝不伪造。
  - 在四家**代币详情页**顶部信息栏最右侧同行单行挂载 `24h` 涨跌幅芯片（`order: 999` 强制单行靠右，修复 GMGN `RiskBar` 共存错位与 BasedBot/DeBot/Ave 窄容器/工具栏误匹配），收起侧边栏时仍可通过持久缓存、React Fiber 与接口自动补全；支持在扩展弹窗、`Alt+X` 面板与侧边栏 `cfg` 抽屉独立切换开关。
- **`v1.5.2` BasedBot 原生代币头像与发射台 / DEX 角标**：在 BasedBot 的自选、热门、最近、快捷导航与旁路捕获管线中完整保留原生代币头像与发射台 / DEX 角标显示。

- **`v1.5.1` 四平台自选（`自选`）悬停置顶/取消收藏、拖动排序与点击防闪烁**：
  - 鼠标悬停四家自选代币卡片右上角浮现加大间隔防误触的半透明操作胶囊（`24×24px` 按钮、`15px` 图标、`10px` 间距），支持一键 **置顶（`⤒`）** 与 **取消收藏星号（`★`）**，同步原生接口/本地存储并带 45 秒墓碑防复活及服务端报错回滚。
  - 支持在四家「自选」列表按住上下拖动手动排序并按链持久化保存（`favOrder`，不打乱其他链顺序），并提供排序条一键「还原」按钮。
  - 彻底修复点击 DeBot 等自选代币时下方列表闪烁/消失与跳顶问题（拦截只读 `GET` 误触发、单分组与顶栏 DOM 残缺覆盖、价格抹零及宿主重排 `scrollTop` 复位）。
- **`v1.5.1` 四平台原生桥接对齐、DeBot 全链支持与完整代币名称显示**：修复 DeBot `wallet-position-track` 卖单被误显示为买单问题，扩展 DeBot 原生支持链（新增 `elysium` / `xlayer` / `monad` 等）并严格锁定所选链防自动跳转篡改，修复 BasedBot / Ave / GMGN 追踪方向与同步偏差，并消除长中文代币名截断及无图开头 Emoji 双重渲染。

- **`v1.5.0` 自定义视图缩放（`1x–20x`）、4 大可控缩放区域与触控板捏合缩放**：弹窗与 `Alt+X` 面板提供实时滑块（`1.0x–20.0x`）、快捷预设（`1x / 2x / 3x / 5x / 10x / 20x`）、一键重置（`↺`）与 4 个独立生效区域复选框（**K 线图表 `chart`**、**图下看板 `dashboard`**、**代币信息与交易面板 `panels`**、**多栏侧边栏 `sidebar`**）；界面按对数公式 `--xx-view-ui-zoom`（`1x = 1.000`、`5x = 0.785`、`20x = 0.600`）缩放所选区域，K 线区自动缩小蜡烛间距（`barSpacing = 6 / viewZoom`，下限 `0.02`）并柔和调整坐标轴字号、在切换代币或 TradingView 重置为 `6` 后自动 `320ms` 重适配，同时支持触控板双指捏合缩放（`ctrlKey` + `wheel` 驱动 `innerModel.zoomTime`）。
- **`v1.5.0` 代币卡片指标顺序切换（`tokenPriceTop`）**：可在侧边栏设置抽屉、扩展弹窗与 `Alt+X` 面板一键切换 **涨幅在上 / 价格在下**（默认）与 **价格在上 / 涨幅在下**，同时保持单指标行居中规则不变。

- **四站严格隔离**：`manifest.json` 仅申请 `storage` 权限，16 组 `content_scripts` 按域名严格隔离脚本、样式与本地存储键（`prefs.js` / `debot-prefs.js` / `basedbot-prefs.js` / `ave-prefs.js`），弹窗与页内面板支持独立设置各分栏宽度、背景色与字号预设。
- **DeBot 全直连与四端原生实时流混合管线**：DeBot 侧边栏 6 大数据源全部采用 JSON API 直连（24 小时 SWR 缓存、HTTP `429` 退避与游标分页）；四端结合 `MAIN` world 无侵入旁路监听（`*-tap.js`，覆盖 WebSocket / Worker / SharedWorker / XHR / fetch），在收藏/分组/备注变更时即时触发免刷新更新。
- **`v1.4.4` 卡片重排、32+ 多链原生单位着色与 `25×` K 线缩放**：四端代币卡片升级 `36px` 头像与右下角发射台角标（Pump.fun、Four.meme、Clanker、LetsBonk、Noxa.fun 等），采用「涨跌幅在上、下标紧凑美元价格（如 `$0.0₄114`）在下」的双行对齐布局；追踪与监控资金流支持 32+ 条公链原生代币单位专属着色（Base、Ethereum、Arbitrum、Optimism、Robinhood、BNB、Solana 等）；四端 TradingView K 线支持 `25×` 超远缩放（`minBarSpacing = 0.02`）。
- **`v1.4.4` 分栏背景色板、自适应字号与快速设置 A / B（串行自动保存防回滚）**：支持每栏独立 8 色预设色板 + 自定义取色器、按分栏/栏目/字段（`9px–24px`）微调字号与随列宽自适应缩放（`0.88×–1.20×`），并在侧边栏设置抽屉、扩展弹窗与 `Alt+X` 面板同步提供一键 **快速设置 A**（`12/11/10px`，全部分栏默认预设）与 **快速设置 B**（`13/12/11px`，放大预设）；通过四端串行队列自动保存与时间戳保护，确保在快速并发修改、点击「完成」/切换标签/调整宽度/背景色/链过滤、`sortSessionInit` 启动及跨页面刷新重载后均稳定持久化。
- **`v1.4.4` BasedBot 原生钱包头像、实时交易桥接与「推特 -> 关注」稳态同步**：BasedBot 追踪卡片支持原生头像/Emoji/确定性 SVG 三态渲染与 `/wallet/<addr>` 备注直达链接，打通 `sc:tracker_history:*` 与 `.footer-bar` / `table-fixed` 实时交易表（含 Robinhood 链），并强化 `推特 -> 关注` 在早期启动粘性队列重放、`sc:xtracker:data` 恢复及刷新异常下的稳定性。
- **主线程性能与工程保障**：`MutationObserver` 过滤扩展自身 DOM 变更、`document.hidden` 自动暂停后台定时器，并配备 96 项 Node.js `vm` 自动化测试与跨平台 GitHub Actions CI。
- **路线图 — 接入 xAI Grok API 实时链上信号归纳**：基于现有四端无侵入实时流（`*-tap.js`）与多栏侧边栏（推特监控、钱包追踪、异动监控），规划接入 Grok API 结构化推理能力，实现实时 X 社媒叙事异动与多链聪明钱流入的交叉归因、催化剂摘要生成及噪音过滤；采用隔离存储的用户自有密钥调用，保持对交易站点 Cookie、请求头与钱包凭证的零触碰。

**本地加载方法**：从 [Releases](https://github.com/james-quant/gmgn-debot-xxyy-palette/releases) 下载 `gmgn-debot-xxyy-palette-v1.6.0.zip`（或任意单平台独立版 zip）解压后，打开 `chrome://extensions` 开启开发者模式，点击「加载已解压的扩展程序」选择目录即可。

---

## License

- Extension code: [MIT License](LICENSE)
- Bundled Inter font license: [SIL Open Font License 1.1](Inter-LICENSE.txt)
