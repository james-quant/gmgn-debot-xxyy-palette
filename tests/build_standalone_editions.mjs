#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STAGING_ROOT = '/tmp/xxyy-standalone-editions';
const DIST_DIR = path.join(ROOT, 'dist');
const UNIFIED_REPO = 'https://github.com/james-quant/gmgn-debot-xxyy-palette';

const SHARED_FILES = [
  'font-faces.css',
  'Inter-LICENSE.txt',
  'LICENSE',
  'popup.css',
  'popup.js'
];

const ALL_PREFS_SCRIPTS = [
  'prefs.js',
  'debot-prefs.js',
  'basedbot-prefs.js',
  'ave-prefs.js'
];

const EDITIONS = {
  gmgn: {
    site: 'gmgn',
    name: 'GMGN · XXYY Palette',
    brand: 'GMGN · XXYY',
    title: 'GMGN · XXYY',
    shortName: 'GMGN',
    displayName: 'GMGN.AI',
    domain: 'https://gmgn.ai',
    matchNeedles: ['gmgn.ai'],
    repoSlug: 'gmgn-xxyy-palette',
    zipPrefix: 'gmgn-xxyy-palette',
    prefsFile: 'prefs.js',
    description:
      'Source-mapped XXYY dark liquid-glass palette, K-line labels, below-chart dashboard, wallet monitor, multi-column sidebar, and Alt+X quick settings for GMGN.AI.',
    files: [
      'gmgn-tap.js',
      'reference.css',
      'theme.css',
      'dashboard.css',
      'wallet-reference.css',
      'wallet.css',
      'subview-reference.css',
      'subviews.css',
      'sidebar.css',
      'prefs.js',
      'contract.js',
      'subview-contract.js',
      'subviews.js',
      'monitor-list.js',
      'dashboard.js',
      'wallet.js',
      'sidebar.js',
      'ui.js',
      'labels.js',
      'chart.js'
    ],
    summaryEn: [
      '**Per-Platform Master Enable/Disable Switch**: Pause all GMGN observers, background IDB polls, passive taps, and injected UI with zero runtime overhead from the extension popup, or resume live without reloading.',
      '**Zero-Idle-Frame Smoothness & Reflow Hygiene**: Eliminates automatic background feeder iframes, caches dark-theme state, uses `O(1)` shallow tap object budgeting, and batches DOM reads/writes with `requestAnimationFrame` + React Fiber caching.',
      '**Native Rich X / Twitter Card Relocation & Push Rendering**: Relocates sanitized native X feed cards (images, video posters, external link preview cards, quoted tweets, translations, and token callouts) directly into the docked sidebar.',
      '**Full GMGN XXYY Terminal Suite**: Below-chart multi-period stats dashboard (`dashboard.js`), floating wallet monitor (`wallet.js`), K-line quick trade marks & labels (`chart.js` + `labels.js`), `1×–20×` selective View Zoom, `25×` TradingView zoom-out, `Alt+X` quick settings, 24h % badges on Track & Token Header, and Watchlist hover pin/unfavorite + drag-to-reorder.'
    ],
    summaryZh: [
      '**独立单平台总开关**：支持在扩展弹窗一键启用或暂停 GMGN 扩展；关闭后立即断开所有 `MutationObserver`、定时轮询、主世界监听与注入 UI，实现零后台开销，重新开启即时热恢复。',
      '**原生界面流畅度与零空闲 iframe 优化**：移除启动与常规轮询中的隐藏后台 feeder `iframe`，缓存深色状态与 React Fiber 节点，采用 `O(1)` 浅层对象体积估算与 `requestAnimationFrame` 批量读写。',
      '**原生富文本推特 / 社媒卡片迁移**：完整保留并无损迁移原生推特卡片中的多图、视频封面、外链预览卡片（Link Preview）、引用/回复卡片、翻译与代币胶囊，WS/API 推送亦同步渲染。',
      '**GMGN 全套 XXYY 终端增强**：涵盖图下多周期统计看板、悬浮钱包监控、K 线买卖标记与快捷标签、`1×–20×` 区域缩放、`25×` K 线超远缩放、`Alt+X` 快捷面板、追踪/顶栏 24h 涨跌幅与自选悬停置顶/拖动排序。'
    ]
  },
  debot: {
    site: 'debot',
    name: 'DeBot · XXYY Palette',
    brand: 'DeBot · XXYY',
    title: 'DeBot · XXYY',
    shortName: 'DeBot',
    displayName: 'DeBot.ai',
    domain: 'https://debot.ai',
    matchNeedles: ['debot.ai'],
    repoSlug: 'debot-xxyy-palette',
    zipPrefix: 'debot-xxyy-palette',
    prefsFile: 'debot-prefs.js',
    description:
      'XXYY dark liquid-glass palette, direct JSON API + passive stream multi-column sidebar, native split-pane styling, K-line zoom & labels, and Alt+X quick settings for DeBot.ai.',
    files: [
      'debot-tap.js',
      'debot.css',
      'debot-sidebar.css',
      'debot-prefs.js',
      'debot-sidebar.js',
      'debot.js',
      'debot-chart.js'
    ],
    summaryEn: [
      '**Per-Platform Master Enable/Disable Switch**: Toggle DeBot integration on/off in one click from the extension popup with full teardown of observers, timers, Shadow DOM hosts, and passive taps (zero idle overhead + live resume).',
      '**Direct JSON API + Passive Stream Engine**: Combines direct DeBot JSON endpoints (24h SWR cache, HTTP `429` cooldown, multi-chain support including `elysium`, `xlayer`, `monad`) with passive WebSocket / SharedWorker / NDJSON / binary frame capture and zero automatic background feeder iframes.',
      '**Native Rich Social / X / Binance Square Card Relocation**: Preserves sanitized native social cards, images, video posters, external link preview cards, quoted tweets, translations, and token callouts across DOM relocation and live push feeds.',
      '**Full DeBot XXYY Terminal Suite**: Native split-pane liquid-glass customization (`nativePane`), `1×–20×` selective View Zoom, `25×` TradingView zoom-out, `Alt+X` quick settings, 24h % badges, and Watchlist hover pin/unfavorite + drag-to-reorder without click flicker.'
    ],
    summaryZh: [
      '**独立单平台总开关**：在扩展弹窗一键开启或关闭 DeBot 增强；关闭后彻底移除所有监听、定时器、Shadow DOM 控件与样式属性，实现零开销待机与免刷新实时恢复。',
      '**JSON API 直连 + 无侵入实时流与零空闲 iframe**：基于 DeBot 直接接口（24 小时 SWR 缓存、`429` 冷却退避、支持 `elysium` / `xlayer` / `monad` 等全链）结合 WebSocket / SharedWorker / NDJSON / 二进制帧旁路监听，彻底取消启动隐藏 `iframe`。',
      '**原生富文本推特 / 币安广场卡片迁移**：完整保留原生社交卡片中的图片、视频封面、外链预览卡片、引用回复、翻译与代币胶囊，并在实时推送时同步保持原生富文本结构。',
      '**DeBot 全套 XXYY 终端增强**：支持原生分栏样式深度自定义（`nativePane`）、`1×–20×` 区域缩放、`25×` K 线超远缩放、`Alt+X` 快捷面板、追踪与详情顶栏 24h 涨跌幅及自选悬停置顶/拖动防闪烁。'
    ]
  },
  basedbot: {
    site: 'basedbot',
    name: 'BasedBot · XXYY Palette',
    brand: 'BasedBot · XXYY',
    title: 'BasedBot · XXYY',
    shortName: 'BasedBot',
    displayName: 'BasedBot.app',
    domain: 'https://basedbot.app',
    matchNeedles: ['basedbot.app'],
    repoSlug: 'basedbot-xxyy-palette',
    zipPrefix: 'basedbot-xxyy-palette',
    prefsFile: 'basedbot-prefs.js',
    description:
      'XXYY dark liquid-glass palette, low-latency WebSocket/Worker multi-column sidebar, native split-pane styling, K-line zoom, and Alt+X quick settings for BasedBot.app.',
    files: [
      'basedbot-tap.js',
      'basedbot.css',
      'basedbot-sidebar.css',
      'basedbot-prefs.js',
      'basedbot-sidebar.js',
      'basedbot.js',
      'basedbot-chart.js'
    ],
    summaryEn: [
      '**BasedBot Real-Time Engine Fixes (`v1.6.0`)**: Fixed `subscribed` worker events being dropped, added `\\n`-delimited multi-frame NDJSON & binary `ArrayBuffer`/`Blob` UTF-8 decoding + passive `SharedWorker` & streaming `fetch` support, directly ingests WS `tradeRecords` & `monitorRecords` without waiting for HTTP polling, resolves `POOL_UPDATE`/`SWAP_INSERT` across Watchlist/Trending/Header 24h % via pool-to-token mapping, and keeps live DOM metric updates flowing on `apiCached` tabs.',
      '**Native UI Smoothness & Zero Background Feeder Iframes**: Eliminates automatic `3200px` background feeder iframes on boot/poll, caches dark-theme & React Fiber lookups, batches DOM reads/writes via `requestAnimationFrame`, patches sidebar cards in-place without scroll resets, and preserves Track click scroll-position anchoring.',
      '**Native Rich X-Tracker Card Relocation & Link Previews**: Relocates sanitized native BasedBot X-Tracker subtrees with full external link preview cards, multi-image/video poster media, quoted/replied tweets, verified badges, translations, and token callouts in both DOM and WS/API push modes.',
      '**Per-Platform Power Switch & Full Terminal Suite**: One-click zero-overhead pause/resume toggle in popup, native split-pane customization (`nativePane`), native token avatars & launchpad badges, `1×–20×` View Zoom, `25×` K-line zoom-out, and `Alt+X` quick settings.'
    ],
    summaryZh: [
      '**BasedBot 实时引擎全面修复（`v1.6.0`）**：修复 `subscribed` 事件被丢弃问题，新增 `\\n` 多帧 NDJSON 与二进制 `ArrayBuffer`/`Blob` UTF-8 解码、被动 `SharedWorker` 及流式 `fetch` 读取；WS `tradeRecords` / `monitorRecords` 直接实时写入追踪与监控栏无需等待轮询，`POOL_UPDATE` / `SWAP_INSERT` 通过池-币映射同步更新自选/热门/顶栏 24h 涨跌幅，并解除 `apiCached` 状态下对实时 DOM 指标刷新的拦截。',
      '**原生界面流畅度优化与取消空闲后台 iframe**：启动及日常轮询不再自动拉起 `3200px` 隐藏后台 `iframe`，缓存深色状态与 React Fiber 节点，采用 `rAF` 批量读写与原位 DOM 刷新，并保留追踪列表点击防跳顶锚定。',
      '**原生富文本 X 推特卡片迁移与外链预览**：支持无损迁移原生 X-Tracker 卡片（含外链预览卡片 Link Preview、多图/视频封面、引用回复、认证标识、翻译与代币胶囊），WS/API 实时推送同样渲染完整富文本卡片。',
      '**单平台总开关与全套终端增强**：弹窗一键启用/暂停（零后台开销+即时热恢复），支持原生分栏样式深度自定义、原生代币头像与发射台角标、`1×–20×` 视图缩放、`25×` K 线超远缩放及 `Alt+X` 快捷面板。'
    ]
  },
  ave: {
    site: 'ave',
    name: 'Ave.ai · XXYY Palette',
    brand: 'Ave.ai · XXYY',
    title: 'Ave.ai · XXYY',
    shortName: 'Ave',
    displayName: 'Ave.ai',
    domain: 'https://ave.ai',
    matchNeedles: ['ave.ai'],
    repoSlug: 'ave-xxyy-palette',
    zipPrefix: 'ave-xxyy-palette',
    prefsFile: 'ave-prefs.js',
    description:
      'XXYY dark liquid-glass palette, low-latency multi-column sidebar, K-line zoom & metrics bridge, and Alt+X quick settings for Ave.ai.',
    files: [
      'ave-tap.js',
      'ave.css',
      'ave-sidebar.css',
      'ave-prefs.js',
      'ave-sidebar.js',
      'ave.js',
      'ave-chart.js'
    ],
    summaryEn: [
      '**Per-Platform Master Enable/Disable Switch**: Toggle Ave.ai integration on/off in one click from the extension popup with full teardown of observers, timers, Shadow DOM hosts, and passive taps (zero idle overhead + live resume).',
      '**Smoothness & Real-Time Stream Support**: Zero background feeder iframes (`ensureAveFeederFrame` disabled), `O(1)` shallow tap object size checks, binary `ArrayBuffer`/`Blob` + multi-frame NDJSON + passive `SharedWorker` + streaming `fetch` decoding, cached dark-page detection, and in-place DOM row patching.',
      '**Native Rich Social / X Card Relocation & Push Rendering**: Relocates sanitized native social cards and preserves multi-images, video posters, external link preview cards, quoted tweets, translations, and token callout pills in live push feeds.',
      '**Full Ave.ai XXYY Terminal Suite**: Multi-column docked sidebar, `1×–20×` selective View Zoom, `25×` TradingView K-line zoom-out, token header far-right 24h % badge, Track 24h % badges, `Alt+X` quick settings, and Watchlist hover pin/unfavorite + drag-to-reorder.'
    ],
    summaryZh: [
      '**独立单平台总开关**：在扩展弹窗一键启用或暂停 Ave.ai 扩展；关闭后立即停止所有观察器、定时器、旁路监听与界面注入，零后台资源占用且支持即时热恢复。',
      '**流畅度优化与完整实时流解码**：坚持零后台 feeder `iframe` 设计，使用 `O(1)` 浅层体积估算、支持二进制 `ArrayBuffer`/`Blob`、多帧 NDJSON、被动 `SharedWorker` 与流式 `fetch` 监听，缓存深色检测并原位更新行指标。',
      '**原生富文本社交 / 推特卡片迁移**：支持无损迁移原生社交卡片并完整渲染多图、视频封面、外链预览卡片、引用回复、翻译与代币胶囊。',
      '**Ave.ai 全套 XXYY 终端增强**：多栏停靠侧边栏、`1×–20×` 区域缩放、`25×` K 线超远缩放、追踪与详情顶栏 24h 涨跌幅、`Alt+X` 快捷面板及自选悬停置顶/拖动排序。'
    ]
  }
};

function cleanDirPreservingGit(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of fs.readdirSync(dir)) {
    if (entry === '.git') continue;
    fs.rmSync(path.join(dir, entry), { recursive: true, force: true });
  }
}

function copyFileClean(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function copyIcons(dstDir) {
  const srcIcons = path.join(ROOT, 'icons');
  const dstIcons = path.join(dstDir, 'icons');
  fs.mkdirSync(dstIcons, { recursive: true });
  for (const entry of fs.readdirSync(srcIcons)) {
    if (entry === '.DS_Store') continue;
    copyFileClean(path.join(srcIcons, entry), path.join(dstIcons, entry));
  }
}

function buildStandaloneManifest(rootManifest, edition) {
  const filteredScripts = (rootManifest.content_scripts || []).filter(cs => {
    const matches = cs.matches || [];
    return matches.some(m => edition.matchNeedles.some(needle => m.includes(needle)));
  });
  assert.equal(filteredScripts.length, 4, `Expected 4 content_scripts for ${edition.site}, got ${filteredScripts.length}`);

  return {
    manifest_version: 3,
    name: edition.name,
    description: edition.description,
    version: rootManifest.version,
    icons: structuredClone(rootManifest.icons),
    permissions: ['storage'],
    action: {
      default_title: `${edition.name} v${rootManifest.version}`,
      default_icon: structuredClone(rootManifest.action.default_icon),
      default_popup: rootManifest.action.default_popup || 'popup.html'
    },
    content_scripts: filteredScripts
  };
}

function buildStandalonePopupHtml(rootPopupHtml, edition) {
  let html = rootPopupHtml.replace(/\r\n/g, '\n');

  html = html.replace(/<html\b[^>]*>/i, `<html lang="en" data-standalone-site="${edition.site}">`);
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${edition.title}</title>`);
  html = html.replace(
    /(<strong\s+class="brand"[^>]*>.*?<img[^>]*>)<span>[^<]*<\/span>(<\/strong>)/i,
    `$1<span>${edition.brand}</span>$2`
  );
  html = html.replace(/<div\s+id="site-switch"([^>]*)>/i, (full, attrs) => {
    if (/\bhidden\b/i.test(attrs)) return full;
    return `<div id="site-switch"${attrs} hidden>`;
  });
  html = html.replace(/Enable on GMGN/g, `Enable on ${edition.shortName}`);
  html = html.replace(/GMGN original/g, `${edition.shortName} original`);

  const keepPrefs = edition.prefsFile;
  for (const prefsScript of ALL_PREFS_SCRIPTS) {
    if (prefsScript === keepPrefs) continue;
    const lineRe = new RegExp(`^\\s*<script\\s+src="${prefsScript.replace('.', '\\.')}"><\\/script>\\s*\\n?`, 'gm');
    html = html.replace(lineRe, '');
  }

  return html;
}

function buildStandaloneReadme(edition, version) {
  const repoUrl = `https://github.com/james-quant/${edition.repoSlug}`;
  const zipName = `${edition.zipPrefix}-v${version}.zip`;
  const siblings = Object.values(EDITIONS)
    .filter(e => e.site !== edition.site)
    .map(e => `- **${e.displayName}**: [\`james-quant/${e.repoSlug}\`](https://github.com/james-quant/${e.repoSlug})`)
    .join('\n');

  return `<div align="center">
  <img src="icons/icon-128.png" width="72" alt="${edition.name}" />
  <h1>${edition.name}</h1>
  <p><strong>Standalone single-platform Chrome Manifest V3 XXYY dark liquid-glass trading terminal palette &amp; docked multi-column sidebar for <code>${edition.domain.replace('https://', '')}</code></strong></p>

  <p>
    <img src="https://img.shields.io/badge/Version-v${version}-25ad75" alt="Version v${version}" />
    <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome Manifest V3" />
    <img src="https://img.shields.io/badge/Dependencies-Zero%20(Vanilla%20JS%2FCSS)-2ea44f" alt="Zero Dependencies" />
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" />
    </a>
  </p>
</div>

---

## Overview (v${version})

**${edition.name}** is the lightweight single-DEX standalone edition of [GMGN · DeBot · BasedBot · Ave · XXYY Palette](${UNIFIED_REPO}), scoped strictly to **${edition.displayName}** (\`${edition.domain}\`) with zero files, rules, or background code from any other DEX.

### Key Features

${edition.summaryEn.map(item => `- ${item}`).join('\n')}

### Isolation & Security

- **Strict Single-Site MV3 Manifest**: \`permissions: ["storage"]\` only — zero \`host_permissions\`, zero cross-site matches, and zero external runtime dependencies.
- **Passive Read-Only Stream Tap**: Never modifies request headers, never accesses \`document.cookie\`, \`localStorage\`, or wallet credentials, and mirrors parsed payloads only to \`location.origin\`.
- **Single-DEX Popup**: Opens directly to **${edition.shortName}** controls with a dedicated per-platform Enable/Disable power switch and instant \`Alt+X\` in-page quick settings.

### Installation

#### Option 1 — Download Release Archive (Recommended)
1. Download \`${zipName}\` from [Releases](${repoUrl}/releases).
2. Extract the archive to a local folder.
3. Open \`chrome://extensions\`, enable **Developer mode**, click **Load unpacked**, and select the extracted folder.

#### Option 2 — Clone from Source
\`\`\`bash
git clone ${repoUrl}.git
\`\`\`
Load the cloned directory directly via **chrome://extensions → Load unpacked**.

---

## 中文说明（v${version}）

**${edition.name}** 是 [GMGN · DeBot · BasedBot · Ave · XXYY Palette](${UNIFIED_REPO}) 的**${edition.displayName} 专属单平台精简版**，仅包含 \`${edition.domain.replace('https://', '')}\` 所需的脚本、样式与配置（零跨平台文件、零第三方依赖）。

### 核心特性

${edition.summaryZh.map(item => `- ${item}`).join('\n')}

### 本地安装方法

1. 从本仓库 [Releases](${repoUrl}/releases) 下载 \`${zipName}\` 并解压到任意目录，或直接 \`git clone ${repoUrl}.git\`。
2. 打开 Chrome 扩展管理页 \`chrome://extensions\`，开启右上角 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择解压或克隆后的目录即可生效。

---

## Other Editions & Unified 4-in-1 Repo

- **4-in-1 Unified Edition (GMGN + DeBot + BasedBot + Ave)**: [\`james-quant/gmgn-debot-xxyy-palette\`](${UNIFIED_REPO})
${siblings}

---

## License

- Extension code: [MIT License](LICENSE)
- Bundled Inter font license: [SIL Open Font License 1.1](Inter-LICENSE.txt)
`;
}

function createZipFromDir(sourceDir, outZipPath, excludes = []) {
  fs.mkdirSync(path.dirname(outZipPath), { recursive: true });
  if (fs.existsSync(outZipPath)) fs.unlinkSync(outZipPath);
  const args = ['-r', '-q', outZipPath, '.'];
  if (excludes.length > 0) {
    args.push('-x', ...excludes);
  }
  execFileSync('zip', args, { cwd: sourceDir, stdio: 'pipe' });
}

function buildAll() {
  const rootManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const rootPopupHtml = fs.readFileSync(path.join(ROOT, 'popup.html'), 'utf8');
  const version = rootManifest.version;
  assert.ok(version, 'Root manifest.json must have a version');

  fs.mkdirSync(STAGING_ROOT, { recursive: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const built = {};

  for (const edition of Object.values(EDITIONS)) {
    const outDir = path.join(STAGING_ROOT, edition.site);
    cleanDirPreservingGit(outDir);

    for (const rel of [...SHARED_FILES, ...edition.files]) {
      const src = path.join(ROOT, rel);
      assert.ok(fs.existsSync(src), `Missing workspace file for ${edition.site}: ${rel}`);
      copyFileClean(src, path.join(outDir, rel));
    }
    copyIcons(outDir);

    const standaloneManifest = buildStandaloneManifest(rootManifest, edition);
    fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(standaloneManifest, null, 2) + '\n');

    const standalonePopup = buildStandalonePopupHtml(rootPopupHtml, edition);
    fs.writeFileSync(path.join(outDir, 'popup.html'), standalonePopup);

    const standaloneReadme = buildStandaloneReadme(edition, version);
    fs.writeFileSync(path.join(outDir, 'README.md'), standaloneReadme);

    const zipPath = path.join(DIST_DIR, `${edition.zipPrefix}-v${version}.zip`);
    createZipFromDir(outDir, zipPath, ['.git/*', '.git', '.DS_Store', '*/.DS_Store']);

    built[edition.site] = { outDir, zipPath, edition, manifest: standaloneManifest };
  }

  const unifiedZipPath = path.join(DIST_DIR, `gmgn-debot-xxyy-palette-v${version}.zip`);
  createZipFromDir(ROOT, unifiedZipPath, [
    '.git/*',
    '.git',
    '.github/*',
    '.github',
    '.gitignore',
    '.gitattributes',
    'tests/*',
    'tests',
    'dist/*',
    'dist',
    'node_modules/*',
    'node_modules',
    '*.bak*',
    '*/*.bak*',
    '*.log',
    '*.zip',
    '.DS_Store',
    '*/.DS_Store'
  ]);

  return { version, built, unifiedZipPath };
}

function listZipEntries(zipPath) {
  const out = execFileSync('unzip', ['-Z1', zipPath], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return out.split(/\r?\n/).filter(Boolean);
}

function verifyAll({ version, built, unifiedZipPath }) {
  const allSitePrefixes = ['gmgn', 'debot', 'basedbot', 'ave'];
  const gmgnOnlyFiles = new Set(EDITIONS.gmgn.files);

  for (const [site, info] of Object.entries(built)) {
    const { outDir, zipPath, edition, manifest } = info;
    assert.equal(manifest.manifest_version, 3, `${site}: manifest_version must be 3`);
    assert.equal(manifest.version, version, `${site}: version mismatch`);
    assert.deepEqual(manifest.permissions, ['storage'], `${site}: permissions must be ["storage"]`);
    assert.equal(manifest.host_permissions, undefined, `${site}: host_permissions must be absent`);
    assert.equal(manifest.content_scripts.length, 4, `${site}: must have exactly 4 content_scripts`);
    assert.ok(!manifest.name.includes('GMGN · DeBot'), `${site}: manifest.name must be single-platform`);
    assert.ok(String(manifest.action?.default_title || '').includes(version), `${site}: default_title must include ${version}`);

    const expectedTopEntries = new Set([
      'manifest.json',
      'popup.html',
      'README.md',
      'icons',
      ...SHARED_FILES,
      ...edition.files
    ]);

    const actualEntries = fs.readdirSync(outDir).filter(e => e !== '.git' && e !== '.DS_Store');
    for (const entry of actualEntries) {
      assert.ok(expectedTopEntries.has(entry), `${site}: unexpected/cross-DEX entry in ${outDir}: ${entry}`);
    }
    for (const expected of expectedTopEntries) {
      assert.ok(fs.existsSync(path.join(outDir, expected)), `${site}: missing expected entry ${expected}`);
    }

    for (const otherSite of allSitePrefixes) {
      if (otherSite === site) continue;
      for (const entry of actualEntries) {
        assert.equal(entry.startsWith(`${otherSite}-`), false, `${site}: cross-DEX file found: ${entry}`);
      }
      if (site !== 'gmgn') {
        for (const gf of gmgnOnlyFiles) {
          assert.equal(actualEntries.includes(gf), false, `${site}: GMGN-only file leaked: ${gf}`);
        }
      }
    }

    for (const cs of manifest.content_scripts) {
      for (const asset of [...(cs.css || []), ...(cs.js || [])]) {
        const full = path.join(outDir, asset);
        assert.ok(fs.existsSync(full), `${site}: manifest references missing asset ${asset}`);
        assert.ok(fs.statSync(full).size > 0, `${site}: manifest asset empty ${asset}`);
      }
    }

    const popupHtml = fs.readFileSync(path.join(outDir, 'popup.html'), 'utf8');
    assert.ok(
      new RegExp(`<html\\b[^>]*\\bdata-standalone-site="${site}"`, 'i').test(popupHtml),
      `${site}: popup.html must declare data-standalone-site="${site}"`
    );

    const scriptSrcs = [...popupHtml.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>([\s\S]*?)<\/script>/gi)].map(m => {
      assert.equal(m[2].trim(), '', `${site}: popup.html script tag must not have inline body`);
      return m[1];
    });
    const allScriptsCount = (popupHtml.match(/<script\b/gi) || []).length;
    assert.equal(scriptSrcs.length, allScriptsCount, `${site}: popup.html must contain zero inline scripts`);
    assert.deepEqual(scriptSrcs, [edition.prefsFile, 'popup.js'], `${site}: popup.html scripts mismatch`);

    for (const href of [...popupHtml.matchAll(/<(?:link|img|script)\b[^>]*\b(?:href|src)="([^"]+)"/gi)].map(m => m[1])) {
      const full = path.join(outDir, href);
      assert.ok(fs.existsSync(full), `${site}: popup.html asset missing: ${href}`);
      assert.ok(fs.statSync(full).size > 0, `${site}: popup.html asset empty: ${href}`);
    }

    const jsFiles = actualEntries.filter(f => f.endsWith('.js'));
    assert.ok(jsFiles.length >= 4, `${site}: expected JS files`);
    for (const jsFile of jsFiles) {
      execFileSync(process.execPath, ['--check', path.join(outDir, jsFile)], { stdio: 'pipe' });
    }

    assert.ok(fs.existsSync(zipPath) && fs.statSync(zipPath).size > 10000, `${site}: missing or empty zip ${zipPath}`);
    execFileSync('unzip', ['-t', '-q', zipPath], { stdio: 'pipe' });
    const zipEntries = listZipEntries(zipPath);
    assert.ok(zipEntries.includes('manifest.json'), `${site}: zip missing manifest.json`);
    for (const ze of zipEntries) {
      assert.equal(ze.startsWith('.git/'), false, `${site}: zip must not include .git`);
      assert.equal(ze.endsWith('.DS_Store'), false, `${site}: zip must not include .DS_Store`);
      assert.equal(/\.bak/.test(ze), false, `${site}: zip must not include backup files`);
    }
  }

  assert.ok(fs.existsSync(unifiedZipPath) && fs.statSync(unifiedZipPath).size > 10000, `Missing unified zip: ${unifiedZipPath}`);
  execFileSync('unzip', ['-t', '-q', unifiedZipPath], { stdio: 'pipe' });
  const unifiedEntries = listZipEntries(unifiedZipPath);
  assert.ok(unifiedEntries.includes('manifest.json'), 'Unified zip missing manifest.json');
  for (const ue of unifiedEntries) {
    assert.equal(ue.startsWith('.git/'), false, 'Unified zip must exclude .git');
    assert.equal(ue.startsWith('tests/'), false, 'Unified zip must exclude tests/');
    assert.equal(ue.startsWith('dist/'), false, 'Unified zip must exclude dist/');
    assert.equal(/\.bak/.test(ue), false, 'Unified zip must exclude *.bak*');
    assert.equal(ue.endsWith('.DS_Store'), false, 'Unified zip must exclude .DS_Store');
  }

  console.log('STANDALONE_EDITIONS_VERIFIED_OK');
}

const args = new Set(process.argv.slice(2));
const result = buildAll();
if (args.has('--verify')) {
  verifyAll(result);
} else {
  console.log(`Built 4 standalone editions in ${STAGING_ROOT} and 5 archives in ${DIST_DIR} (v${result.version}).`);
}
