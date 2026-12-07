/* BasedBot XXYY palette coordinator, activity row classifier, structural tagger, and Shadow DOM quick-settings UI. */
(() => {
  const BUY_TEXT_RE = /^(?:买入|建仓|加仓|增持|buy(?:\s*more)?|new\s*buy|first\s*buy|bought|open(?:\s*position)?|add(?:\s*position)?|increase(?:\s*position)?)$/i;
  const SELL_TEXT_RE = /^(?:卖出|减仓|减持|清仓|平仓|sell(?:\s*all|\s*partial)?|sold|reduce(?:\s*position)?|close(?:\s*position)?|clear(?:\s*position)?)$/i;

  function parseRgbColor(colorStr) {
    if (typeof colorStr !== 'string' || !colorStr) return null;
    const m = colorStr.match(/rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d+(?:\.\d+)?))?/i);
    if (!m) return null;
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
    const a = m[4] === undefined ? 1 : Number(m[4]);
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b) || a <= 0.05) return null;
    return [r, g, b, a];
  }

  function hasClassToken(el, kind) {
    if (!el) return false;
    const cls = typeof el.className === 'string'
      ? el.className
      : (typeof el.getAttribute === 'function' ? (el.getAttribute('class') || '') : '');
    if (!cls) return false;
    if (kind === 'buy') return /--buy|text-buy\b|bg-buy\b/i.test(cls);
    return /--sell|text-sell\b|bg-sell\b/i.test(cls);
  }

  function classifyActivityRow(rowEl) {
    if (!rowEl || typeof rowEl !== 'object') return '';
    const tds = rowEl.querySelectorAll?.('td');
    const cell1 = rowEl.cells?.[0]
      || (tds && tds.length > 0 ? tds[0] : null)
      || rowEl.querySelector?.('td:nth-child(1)')
      || rowEl.children?.[0]
      || null;
    const cell2 = rowEl.cells?.[1]
      || (tds && tds.length > 1 ? tds[1] : null)
      || rowEl.querySelector?.('td:nth-child(2)')
      || rowEl.children?.[1]
      || null;

    const candidates = [
      cell2,
      cell2?.querySelector?.('span, div, b, strong') || null,
      cell1,
      cell1?.querySelector?.('span, div, b, strong') || null
    ];
    if (!cell1 && !cell2) candidates.push(rowEl);

    for (const el of candidates) {
      if (!el) continue;
      const text = String(el.textContent ?? el.innerText ?? '').replace(/\s+/g, ' ').trim();
      if (text) {
        if (BUY_TEXT_RE.test(text)) return 'buy';
        if (SELL_TEXT_RE.test(text)) return 'sell';
      }
      if (hasClassToken(el, 'buy')) return 'buy';
      if (hasClassToken(el, 'sell')) return 'sell';
    }

    for (const el of candidates) {
      if (!el) continue;
      let colorStr = el.style?.color || '';
      if (!colorStr && typeof getComputedStyle === 'function') {
        try { colorStr = getComputedStyle(el)?.color || ''; } catch {}
      }
      const rgb = parseRgbColor(colorStr);
      if (rgb) {
        const [r, g] = rgb;
        if (g > r + 20) return 'buy';
        if (r > g + 20) return 'sell';
      }
    }
    return '';
  }

  let lastConfirmedDark = false;

  function isBasedBotDarkPage(forceDark = false) {
    if (forceDark) return true;
    if (typeof document === 'undefined') return false;
    const root = document.documentElement;
    if (!root) return false;
    const body = document.body;
    const themeAttr = (
      root.dataset?.theme
      || root.getAttribute?.('data-theme')
      || root.dataset?.colorMode
      || body?.dataset?.theme
      || body?.getAttribute?.('data-theme')
      || ''
    ).toLowerCase();

    if (root.classList?.contains('light') || body?.classList?.contains('light') || /^(light|day)$/.test(themeAttr)) {
      lastConfirmedDark = false;
      return false;
    }
    if (root.classList?.contains('dark') || body?.classList?.contains('dark') || /dark|night|black|dusk|obsidian/.test(themeAttr)) {
      lastConfirmedDark = true;
      return true;
    }
    const csFn = typeof getComputedStyle === 'function'
      ? getComputedStyle
      : (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function' ? window.getComputedStyle.bind(window) : null);
    if (csFn) {
      try {
        const rootCss = csFn(root);
        const scheme = rootCss.colorScheme || '';
        if (/\blight\b/i.test(scheme) && !/\bdark\b/i.test(scheme)) {
          lastConfirmedDark = false;
          return false;
        }
        if (/\bdark\b/i.test(scheme)) {
          lastConfirmedDark = true;
          return true;
        }
        const probe = body || root;
        const rgb = parseRgbColor(csFn(probe).backgroundColor || '');
        if (rgb) {
          const luma = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
          if (luma < 128) {
            lastConfirmedDark = true;
            return true;
          }
          lastConfirmedDark = false;
          return false;
        }
        const bgVar = (
          rootCss.getPropertyValue?.('--background')
          || rootCss.getPropertyValue?.('--chart-background')
          || rootCss.getPropertyValue?.('--card')
          || ''
        ).trim();
        if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(bgVar)) {
          const hex = bgVar.slice(1);
          const n = hex.length === 3
            ? hex.split('').map(ch => parseInt(ch + ch, 16))
            : [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
          const varDark = (n[0] * 0.299 + n[1] * 0.587 + n[2] * 0.114) < 128;
          lastConfirmedDark = varDark;
          return varDark;
        }
      } catch {}
    }
    return lastConfirmedDark;
  }

  function tagActivityRows(scope, enable = true) {
    const doc = scope || (typeof document !== 'undefined' ? document : null);
    if (!doc?.querySelectorAll) return;
    const rows = doc.querySelectorAll('table.w-full.table-fixed tbody tr');
    for (const row of rows) {
      if (row.closest?.('[data-xxbb-sb-dock], [data-xxbb-sb]')) continue;
      if (!enable) {
        if (row.hasAttribute?.('data-xxbb-side')) row.removeAttribute('data-xxbb-side');
        row._xxbbSideSig = '';
        row._xxbbSideVal = '';
        continue;
      }
      const tds = row.querySelectorAll?.('td');
      const c1 = row.cells?.[0] || (tds && tds.length > 0 ? tds[0] : null) || row.children?.[0] || null;
      const c2 = row.cells?.[1] || (tds && tds.length > 1 ? tds[1] : null) || row.children?.[1] || null;
      const sig = [
        row.className || '',
        c1 ? (c1.textContent || '') + '|' + (c1.className || '') + '|' + (c1.style?.color || '') : '',
        c2 ? (c2.textContent || '') + '|' + (c2.className || '') + '|' + (c2.style?.color || '') : ''
      ].join('\u0001');
      const curAttr = row.getAttribute?.('data-xxbb-side') || '';
      if (row._xxbbSideSig === sig && curAttr === (row._xxbbSideVal || '')) {
        continue;
      }
      const side = classifyActivityRow(row);
      row._xxbbSideSig = sig;
      row._xxbbSideVal = side;
      if (side) {
        if (curAttr !== side) row.setAttribute?.('data-xxbb-side', side);
      } else if (row.hasAttribute?.('data-xxbb-side')) {
        row.removeAttribute('data-xxbb-side');
      }
    }
  }

  globalThis.xxBasedbotHelpers = {
    classifyActivityRow,
    isBasedBotDarkPage,
    tagActivityRows
  };

  const isTopFrame = typeof window === 'undefined' || typeof top === 'undefined' || top === window;
  const isBasedBotHost = typeof location !== 'undefined'
    && typeof document !== 'undefined'
    && /(?:^|\.)basedbot\.app$/i.test(location.hostname || '');
  if (!isTopFrame || !isBasedBotHost || globalThis.xxBasedbotSync) return;

  const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform || '');
  const UI_FONT = '"XXYY Inter","Inter",system-ui,-apple-system,"Segoe UI Variable Text","Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
  const FONT_MONO = '"IBM Plex Mono","Cascadia Mono",Consolas,ui-monospace,SFMono-Regular,Menlo,monospace';
  const MIN_COL_WIDTH = 200;
  const MAX_COL_WIDTH = 620;
  const DEFAULT_COL_WIDTH = 288;
  const DEFAULT_COL_BG = '#111114';
  const BG_SWATCHES = [
    { key: 'default', hex: '', zh: '默认', en: 'Default', preview: '#111114' },
    { key: 'obsidian', hex: '#09090b', zh: '极夜黑', en: 'Obsidian', preview: '#09090b' },
    { key: 'navy', hex: '#0d1520', zh: '深海蓝', en: 'Navy', preview: '#0d1520' },
    { key: 'violet', hex: '#161224', zh: '暗夜紫', en: 'Violet', preview: '#161224' },
    { key: 'emerald', hex: '#0e1a16', zh: '墨玉绿', en: 'Emerald', preview: '#0e1a16' },
    { key: 'amber', hex: '#1c1510', zh: '暖焦糖', en: 'Amber', preview: '#1c1510' },
    { key: 'crimson', hex: '#1f1116', zh: '暗酒红', en: 'Crimson', preview: '#1f1116' },
    { key: 'slate', hex: '#181c24', zh: '石板灰', en: 'Slate', preview: '#181c24' }
  ];
  const FEED_LABELS = {
    zh: { monitor: '监控', track: '追踪', fav: '自选', twitter: '推特', trending: '热门', recent: '最近' },
    en: { monitor: 'Monitor', track: 'Track', fav: 'Watch', twitter: 'X Feed', trending: 'Hot', recent: 'Recent' }
  };
  const FONT_MIN = 9;
  const FONT_MAX = 24;
  const FONT_FIELDS = Object.freeze({
    monitor: Object.freeze(['title', 'mc', 'price', 'pct', 'age', 'value']),
    fav: Object.freeze(['title', 'mc', 'price', 'pct', 'age']),
    trending: Object.freeze(['title', 'mc', 'price', 'pct', 'age']),
    recent: Object.freeze(['title', 'mc', 'price', 'pct', 'age']),
    track: Object.freeze(['maker', 'side', 'amount', 'symbol', 'mc', 'time']),
    twitter: Object.freeze(['author', 'body', 'meta'])
  });
  const FONT_PRESET_A = Object.freeze({ title: 12, mc: 11, price: 11, pct: 11, age: 10, value: 12, maker: 12, side: 11, amount: 12, symbol: 12, time: 10, author: 12, body: 12, meta: 10 });
  const FONT_PRESET_B = Object.freeze({ title: 13, mc: 12, price: 12, pct: 12, age: 11, value: 13, maker: 13, side: 12, amount: 13, symbol: 13, time: 11, author: 13, body: 13, meta: 11 });
  const FONT_PRESET_ITEMS = Object.freeze([
    { key: 'a', zh: '快速设置 A', en: 'Preset A', tipZh: '快速设置 A (默认 12/11/10px)', tipEn: 'Preset A (Default 12/11/10px)' },
    { key: 'b', zh: '快速设置 B', en: 'Preset B', tipZh: '快速设置 B (放大 13/12/11px)', tipEn: 'Preset B (Large 13/12/11px)' }
  ]);
  const VIEW_ZOOM_MIN = 1;
  const VIEW_ZOOM_MAX = 20;
  const VIEW_ZOOM_DEFAULT = 1;
  const VIEW_ZOOM_PRESETS = Object.freeze([1, 2, 3, 5, 10, 20]);
  const VIEW_ZOOM_SCOPE_KEYS = Object.freeze(['chart', 'dashboard', 'panels', 'sidebar']);
  const DEFAULT_VIEW_ZOOM_SCOPES = Object.freeze({ chart: true, dashboard: true, panels: false, sidebar: false });
  const VIEW_ZOOM_SCOPE_LABELS = Object.freeze({
    zh: { chart: 'K 线图', dashboard: '成交/活动看板', panels: '信息与交易区', sidebar: '侧边监控分栏' },
    en: { chart: 'K-line chart', dashboard: 'Trades & tabs', panels: 'Info & trade pane', sidebar: 'Sidebars' }
  });
  function localCleanViewZoom(raw) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return VIEW_ZOOM_DEFAULT;
    const n = Number(raw);
    if (!Number.isFinite(n)) return VIEW_ZOOM_DEFAULT;
    return Math.round(Math.min(VIEW_ZOOM_MAX, Math.max(VIEW_ZOOM_MIN, n)) * 10) / 10;
  }
  function localCleanViewZoomScopes(raw) {
    const out = {};
    for (const k of VIEW_ZOOM_SCOPE_KEYS) {
      out[k] = typeof raw?.[k] === 'boolean' ? raw[k] : DEFAULT_VIEW_ZOOM_SCOPES[k];
    }
    return out;
  }
  function localComputeUiZoom(rawZoom) {
    const z = localCleanViewZoom(rawZoom);
    if (z <= 1) return 1;
    return Math.round((1 - 0.40 * (Math.log(z) / Math.log(20))) * 1000) / 1000;
  }
  function resolveCleanViewZoom(raw) {
    const p = globalThis.xxBasedbotPrefs;
    return typeof p?.cleanViewZoom === 'function' ? p.cleanViewZoom(raw) : localCleanViewZoom(raw);
  }
  function resolveCleanViewZoomScopes(raw) {
    const p = globalThis.xxBasedbotPrefs;
    return typeof p?.cleanViewZoomScopes === 'function' ? p.cleanViewZoomScopes(raw) : localCleanViewZoomScopes(raw);
  }
  function resolveComputeUiZoom(rawZoom) {
    const p = globalThis.xxBasedbotPrefs;
    return typeof p?.computeUiZoom === 'function' ? p.computeUiZoom(rawZoom) : localComputeUiZoom(rawZoom);
  }
  function formatViewZoomVal(vz, zh) {
    const z = resolveCleanViewZoom(vz);
    const zText = z.toFixed(1) + 'x';
    if (z <= 1) return zText + (zh ? ' · 原生' : ' · Native');
    const pct = Math.round(resolveComputeUiZoom(z) * 100);
    return zText + (zh ? ` · 列表 ${pct}%` : ` · UI ${pct}%`);
  }
  function commitViewZoom(rawZoom) {
    const p = globalThis.xxBasedbotPrefs;
    const vz = resolveCleanViewZoom(rawZoom);
    state.opts = { ...(state.opts || {}), viewZoom: vz };
    if (!p) return;
    if (typeof p.setViewZoom === 'function') return p.setViewZoom(vz);
    if (typeof p.opt === 'function') return p.opt('viewZoom', vz);
  }
  function commitViewZoomScope(scopeKey, enabled) {
    if (!VIEW_ZOOM_SCOPE_KEYS.includes(scopeKey)) return;
    const p = globalThis.xxBasedbotPrefs;
    const curScopes = resolveCleanViewZoomScopes(state.opts?.viewZoomScopes);
    const nextScopes = { ...curScopes, [scopeKey]: Boolean(enabled) };
    state.opts = { ...(state.opts || {}), viewZoomScopes: nextScopes };
    if (!p) return;
    if (typeof p.setViewZoomScope === 'function') return p.setViewZoomScope(scopeKey, Boolean(enabled));
    if (typeof p.setViewZoomScopes === 'function') return p.setViewZoomScopes(nextScopes);
  }
  function commitTokenPriceTop(rawVal) {
    const val = Boolean(rawVal);
    const p = globalThis.xxBasedbotPrefs;
    state.opts = { ...(state.opts || {}), tokenPriceTop: val };
    if (!p) return;
    if (typeof p.setTokenPriceTop === 'function') return p.setTokenPriceTop(val);
    if (typeof p.opt === 'function') return p.opt('tokenPriceTop', val);
  }
  function cleanColBg(raw) {
    if (typeof raw !== 'string') return '';
    const v = raw.trim();
    return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '';
  }
  const root = document.documentElement;
  const version = typeof chrome !== 'undefined' && chrome.runtime?.getManifest ? chrome.runtime.getManifest().version : '1.5.1';
  const forced = typeof matchMedia === 'function'
    ? matchMedia('(forced-colors: active)')
    : { matches: false, addEventListener: () => {} };

  const COPY = {
    zh: {
      brand: 'BasedBot · XXYY',
      xxyy: 'XXYY 外观',
      native: 'BasedBot 原版',
      mixed: '已自定义',
      lightWarn: '检测到 BasedBot 处于浅色模式，请切换至深色模式或点击强制启用',
      toggleTip: `一键切换 XXYY / BasedBot 原版 (${IS_MAC ? '⌥+⇧+X' : 'Alt+Shift+X'})`,
      openTip: `打开 BasedBot XXYY 快捷设置面板 (${IS_MAC ? '⌥+X' : 'Alt+X'})`,
      parts: {
        surface: '全局底色',
        chart: 'K 线图表',
        dashboard: '下方活动看板',
        panels: '交易与悬浮面板',
        sidebar: '左侧监控边栏'
      },
      opts: {
        forceDark: '强制深色',
        chartDensity: '自动宽距',
        quickNav: '快捷导航',
        sidebarCollapsed: '收起边栏',
        sidebarNewTab: '新标签打开'
      },
      navTitle: '顶栏快捷导航',
      navItems: {
        recent: '最近',
        hold: '持有',
        fav: '自选',
        hot: '热门',
        track: '追踪',
        social: '社媒'
      },
      pickNavTitle: '选择快捷按钮（开关在 ⚙ 内）',
      recentTitle: '最近浏览',
      recentEmpty: '暂无最近浏览代币',
      addCol: '+ 新增分栏',
      forceBtn: '强制启用',
      diagTitle: '当前页状态',
      preset1m: '1m 视图',
      presetTip: '切换 1 分钟 / 每屏约 68 根 K 线 (再点还原)',
      hint: IS_MAC ? '⌥+X 设置 · ⌥+⇧+X 切换' : 'Alt+X 设置 · Alt+Shift+X 切换',
      reset: '恢复默认',
      close: '关闭',
      langBtn: 'EN',
      shortOn: 'XXYY',
      shortOff: 'BasedBot'
    },
    en: {
      brand: 'BasedBot · XXYY',
      xxyy: 'XXYY',
      native: 'BasedBot original',
      mixed: 'Mixed',
      lightWarn: 'BasedBot is in Light Mode. Switch to Dark Mode or force enable.',
      toggleTip: `Toggle XXYY / BasedBot original (${IS_MAC ? '⌥+⇧+X' : 'Alt+Shift+X'})`,
      openTip: `Open BasedBot XXYY quick settings (${IS_MAC ? '⌥+X' : 'Alt+X'})`,
      parts: {
        surface: 'Global surface',
        chart: 'Chart',
        dashboard: 'Below chart',
        panels: 'Trade & panels',
        sidebar: 'Left sidebar'
      },
      opts: {
        forceDark: 'Force dark',
        chartDensity: 'Auto spacing',
        quickNav: 'Quick nav',
        sidebarCollapsed: 'Collapsed',
        sidebarNewTab: 'New tab'
      },
      navTitle: 'Topbar quick nav',
      navItems: {
        recent: 'Recent',
        hold: 'Hold',
        fav: 'Watch',
        hot: 'Hot',
        track: 'Track',
        social: 'Social'
      },
      pickNavTitle: 'Pick quick nav buttons',
      recentTitle: 'Recently viewed',
      recentEmpty: 'No recently viewed tokens yet',
      addCol: '+ Add column',
      forceBtn: 'Force enable',
      diagTitle: 'Page status',
      preset1m: '1m View',
      presetTip: 'Match screenshot: 1m, ~68 bars per screen (click again to restore)',
      hint: IS_MAC ? '⌥+X Settings · ⌥+⇧+X Toggle' : 'Alt+X Settings · Alt+Shift+X Toggle',
      reset: 'Reset',
      close: 'Close',
      langBtn: '中文',
      shortOn: 'XXYY',
      shortOff: 'BasedBot'
    }
  };

  let state = {
    mode: 'xxyy',
    language: 'zh',
    parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' },
    opts: { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, ...(globalThis.xxBasedbotPrefs?.defaults || { forceDark: false, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false }), navItems: [...(globalThis.xxBasedbotPrefs?.defaultNavItems || ['recent', 'hold', 'fav', 'hot', 'track', 'social'])] },
    allowed: true
  };
  let ready = false;
  let lastHref = location.href;
  let scanTimer = 0;
  let observedBody = null;

  let triggerHost, triggerRefs, floatingMode = false, floatBottom = 52, rejectedHeader = null;
  let footerHost, footerRefs;
  let popoverHost, popoverShadow, popoverBox, popoverOpen = false, lastAnchor = null, lastPopoverHtml = '', pointerDownInPopover = false;

  function clampColWidth(raw, fallback = DEFAULT_COL_WIDTH) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return fallback;
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(MIN_COL_WIDTH, Math.min(MAX_COL_WIDTH, n));
  }
  function getSidebarCols() {
    const raw = state.opts?.sidebarCols;
    return (Array.isArray(raw) && raw.length ? raw : [{ id: 'c1', active: 'monitor', width: DEFAULT_COL_WIDTH, fonts: {} }]).slice(0, 3);
  }
  function getColId(col, idx) {
    return (typeof col?.id === 'string' && col.id) ? col.id : ('c' + (idx + 1));
  }
  function patchSidebarColOpts(colId, patch) {
    const nextCols = getSidebarCols().map((c, idx) => (getColId(c, idx) === colId ? { ...c, id: colId, ...patch } : c));
    state.opts = { ...(state.opts || {}), sidebarCols: nextCols };
    return nextCols;
  }
  function commitColWidth(colId, rawWidth) {
    const p = globalThis.xxBasedbotPrefs;
    if (!p) return;
    const w = clampColWidth(rawWidth, p.DEFAULT_COL_WIDTH || DEFAULT_COL_WIDTH);
    const nextCols = patchSidebarColOpts(colId, { width: w });
    if (typeof p.setColWidth === 'function') return p.setColWidth(colId, w);
    if (typeof p.setCols === 'function') return p.setCols(nextCols);
    if (typeof p.updateCol === 'function') return p.updateCol(colId, { width: w });
  }
  function commitColBg(colId, rawBg) {
    const p = globalThis.xxBasedbotPrefs;
    if (!p) return;
    const bg = cleanColBg(rawBg);
    const nextCols = patchSidebarColOpts(colId, { bg });
    if (typeof p.setColBg === 'function') return p.setColBg(colId, bg);
    if (typeof p.updateCol === 'function') return p.updateCol(colId, { bg });
    if (typeof p.setCols === 'function') return p.setCols(nextCols);
  }
  function cleanColFontPx(raw) {
    if (typeof raw === 'string' ? raw.trim() === '' : typeof raw !== 'number') return null;
    const n = Number(raw);
    if (!Number.isFinite(n)) return null;
    return Math.min(FONT_MAX, Math.max(FONT_MIN, Math.round(n)));
  }
  function cleanColFonts(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const feed of Object.keys(FONT_FIELDS)) {
      const src = raw[feed];
      if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
      const fields = {};
      for (const field of FONT_FIELDS[feed]) {
        const px = cleanColFontPx(src[field]);
        if (px !== null) fields[field] = px;
      }
      if (Object.keys(fields).length) out[feed] = fields;
    }
    return out;
  }
  function localDetectColFontPreset(colOrFonts) {
    const raw = colOrFonts && typeof colOrFonts === 'object' && !Array.isArray(colOrFonts)
      && ('fonts' in colOrFonts || 'id' in colOrFonts || 'active' in colOrFonts || 'tabs' in colOrFonts)
      ? colOrFonts.fonts
      : colOrFonts;
    const cleaned = cleanColFonts(raw);
    let allB = true;
    let allA = true;
    for (const feed of Object.keys(FONT_FIELDS)) {
      const fMap = cleaned[feed] || {};
      for (const field of FONT_FIELDS[feed]) {
        const eff = Object.hasOwn(fMap, field) ? fMap[field] : FONT_PRESET_A[field];
        if (eff !== FONT_PRESET_B[field]) allB = false;
        if (eff !== FONT_PRESET_A[field]) allA = false;
      }
    }
    if (allB) return 'b';
    if (allA) return 'a';
    return '';
  }
  function resolveColFontPreset(col) {
    return globalThis.xxBasedbotPrefs?.getColFontPreset?.(col) ?? localDetectColFontPreset(col);
  }
  function buildColPresetFonts(presetKey) {
    const key = String(presetKey || '').trim().toLowerCase();
    if (key === 'a') return {};
    if (key !== 'b') return null;
    const out = {};
    for (const feed of Object.keys(FONT_FIELDS)) {
      const fields = {};
      for (const field of FONT_FIELDS[feed]) {
        fields[field] = FONT_PRESET_B[field];
      }
      out[feed] = fields;
    }
    return out;
  }
  function commitColFontPreset(colId, rawPreset) {
    const p = globalThis.xxBasedbotPrefs;
    if (!p) return;
    const key = String(rawPreset || '').trim().toLowerCase();
    const fonts = buildColPresetFonts(key);
    if (!fonts) return;
    const nextCols = patchSidebarColOpts(colId, { fonts });
    if (typeof p.applyColFontPreset === 'function') return p.applyColFontPreset(colId, key);
    if (typeof p.updateCol === 'function') return p.updateCol(colId, { fonts });
    if (typeof p.setCols === 'function') return p.setCols(nextCols);
  }
  let chartBarHost, chartBarRefs, chartFrameRef = null;
  let chartWatchMut = null, chartPollTimer = 0;
  let quickNavHost = null, quickNavSig = '', quickNavPopHost = null, quickNavPopKind = '', quickNavPopAnchor = null;
  let activeQuickNavKey = '';

  const OWN_MUT_SEL = '[data-xxbb-sb-dock],[data-xxbb-sb],[data-xxbb-frame],[data-xxbb-sb-frame],[data-xxyy-basedbot-trigger],[data-xxyy-basedbot-ui],[data-xxbb-footer-switch],[data-xxbb-quicknav],[data-xxbb-quicknav-pop],[data-xxbb-spa-temp]';
  const isHidden = () => typeof document !== 'undefined' && document.hidden === true;
  const setText = (el, v) => { if (el && el.textContent !== v) el.textContent = v; };
  const escHtml = s => String(s ?? '').replace(/[&<>"']/g, ch => (
    ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;'
  ));

  function isOwnEl(n) {
    if (!n) return false;
    const el = n.nodeType === 1 ? n : n.parentElement;
    return Boolean(el?.closest?.(OWN_MUT_SEL));
  }

  function isOwnMutRecord(r) {
    if (!r) return false;
    if (isOwnEl(r.target)) return true;
    if (r.type === 'childList') {
      const added = r.addedNodes ? [...r.addedNodes] : [];
      const removed = r.removedNodes ? [...r.removedNodes] : [];
      const changed = [...added, ...removed];
      if (changed.length > 0 && changed.every(isOwnEl)) return true;
    }
    return false;
  }

  const t = () => COPY[state.language === 'zh' ? 'zh' : 'en'];

  function attr(el, k, v) {
    if (!el) return;
    if (v == null || v === '') {
      if (el.hasAttribute(k)) el.removeAttribute(k);
    } else if (el.getAttribute(k) !== v) {
      el.setAttribute(k, v);
    }
  }

  function clearAttrEverywhere(name, keepEl = null) {
    for (const el of document.querySelectorAll('[' + name + ']')) {
      if (el !== keepEl) el.removeAttribute(name);
    }
  }

  function findPageRoot() {
    return document.getElementById('__next') || document.body || root;
  }

  function findChartFrame() {
    return document.querySelector('iframe[data-xxbb-chart="xxyy"]')
      || document.querySelector('iframe[id^="tradingview_"][title="Financial Chart"], iframe[id^="tradingview_"], iframe[title="Financial Chart"], iframe[src*="tradingview"]');
  }

  function findTradePane(scope) {
    const host = scope || findPageRoot();
    if (!host) return null;
    const explicit = host.querySelector('.border-l.md\\:w-\\[320px\\].lg\\:w-\\[340px\\]');
    if (explicit && !explicit.closest('[data-xxbb-sb-dock], [data-xxbb-sb]')) return explicit;

    const TRADE_TAB_RE = /^(?:买入|卖出|自动|buy|sell|auto|limit)$/i;
    const minLeft = (typeof window !== 'undefined' ? window.innerWidth : 1440) * 0.42;
    for (const container of host.querySelectorAll('[role="tablist"], div')) {
      if (container.closest('header, .footer-bar, [data-xxbb-sb-dock], [data-xxbb-sb], [role="dialog"]')) continue;
      const btns = [...container.querySelectorAll(':scope > button, :scope > [role="tab"]')];
      if (btns.length < 2 || btns.length > 5) continue;
      const hits = btns.filter(b => TRADE_TAB_RE.test((b.textContent || '').trim())).length;
      if (hits < 2) continue;
      let cur = container.parentElement;
      let best = null;
      while (cur && cur !== host && cur !== document.body && cur !== root) {
        if (cur.querySelector('iframe[id^="tradingview_"], iframe[title="Financial Chart"], table.w-full.table-fixed, [data-xxbb-sb-dock]')) break;
        const r = cur.getBoundingClientRect();
        if (r.width >= 240 && r.width <= 480 && r.height >= 240 && r.left > minLeft) {
          best = cur;
        }
        cur = cur.parentElement;
      }
      if (best) return best;
    }
    return null;
  }

  const lastTagged = { header: undefined, watchBar: undefined, chartWrap: undefined, tradePane: undefined, dash: undefined };

  function syncStructAttr(key, attrName, targetEl, active) {
    const nextEl = active ? (targetEl || null) : null;
    if (lastTagged[key] !== nextEl) {
      clearAttrEverywhere(attrName, nextEl);
      lastTagged[key] = nextEl;
    }
    if (nextEl) attr(nextEl, attrName, 'true');
  }

  function findDashboardContainer(scope, tradePane) {
    const host = scope || findPageRoot();
    if (!host) return null;
    const DASH_TAB_RE = /^(?:交易|持仓|订单|顶级交易者|持有者|观点|开发者代币|trades|activity|positions|orders|top traders|holders|dev tokens)$/i;
    for (const tabRow of host.querySelectorAll('div.flex.w-max.gap-4.text-sm, [role="tablist"]')) {
      if (tabRow.closest('header, .footer-bar, [data-xxbb-sb-dock], [data-xxbb-sb], [role="dialog"]')) continue;
      if (tradePane && tradePane.contains(tabRow)) continue;
      const tabs = [...tabRow.querySelectorAll('button, [role="tab"]')];
      const hits = tabs.filter(tab => DASH_TAB_RE.test((tab.textContent || '').trim())).length;
      if (hits < 2) continue;
      let cur = tabRow.parentElement;
      let best = cur;
      while (cur && cur !== host && cur !== document.body && cur !== root) {
        if (cur.querySelector('iframe[id^="tradingview_"], iframe[title="Financial Chart"], [data-xxbb-sb-dock]')) break;
        if (tradePane && cur.contains(tradePane)) break;
        best = cur;
        if (cur.querySelector('table.w-full.table-fixed')) break;
        cur = cur.parentElement;
      }
      if (best) return best;
    }
    const isTokenRoute = typeof location !== 'undefined' && /\/token\//i.test(location.pathname || '');
    if (!isTokenRoute) return null;
    const tbl = host.querySelector('table.w-full.table-fixed');
    if (tbl && (!tradePane || !tradePane.contains(tbl)) && !tbl.closest('[data-xxbb-sb-dock], [data-xxbb-sb]')) {
      let cur = tbl.parentElement;
      let best = cur;
      while (cur && cur !== host && cur !== document.body && cur !== root) {
        if (cur.querySelector('iframe[id^="tradingview_"], iframe[title="Financial Chart"], [data-xxbb-sb-dock]')) break;
        if (tradePane && cur.contains(tradePane)) break;
        best = cur;
        cur = cur.parentElement;
      }
      return best;
    }
    return null;
  }

  function tagStructure() {
    const host = findPageRoot();
    const wantSurface = state.allowed && state.parts.surface === 'xxyy';
    const wantChart = state.allowed && state.parts.chart === 'xxyy';
    const wantDashboard = state.allowed && state.parts.dashboard === 'xxyy';
    const wantPanels = state.allowed && state.parts.panels === 'xxyy';

    const header = document.querySelector('header');
    const topStrip = document.querySelector('#__next > div > div:nth-child(2)');
    let watchBar = null;
    if (topStrip && !topStrip.querySelector('iframe[id^="tradingview_"], table.w-full.table-fixed, [data-xxbb-sb-dock], [data-xxbb-dashboard]')) {
      const rect = topStrip.getBoundingClientRect?.();
      const h = rect ? Number(rect.height) : 0;
      const isThinStrip = Number.isFinite(h) && h > 0 && h <= 48;
      const hasExplicitWatchlist = Boolean(
        topStrip.matches?.('[data-xxbb-watchlist-bar], [data-testid*="watchlist"]')
        || topStrip.querySelector?.('[data-testid*="watchlist"]')
      );
      if (isThinStrip || hasExplicitWatchlist) {
        watchBar = topStrip;
      }
    }

    syncStructAttr('header', 'data-xxbb-header', header, wantSurface || wantPanels);
    syncStructAttr('watchBar', 'data-xxbb-watchlist-bar', watchBar, wantSurface);

    const chartFrame = wantChart ? findChartFrame() : null;
    const chartWrap = chartFrame?.parentElement || null;
    syncStructAttr('chartWrap', 'data-xxbb-chart-wrap', chartWrap, Boolean(wantChart && chartWrap));

    const tradePane = findTradePane(host);
    const dash = wantDashboard ? findDashboardContainer(host, tradePane) : null;

    syncStructAttr('tradePane', 'data-xxbb-trade-pane', tradePane, wantPanels);
    syncStructAttr('dash', 'data-xxbb-dashboard', dash, Boolean(wantDashboard && dash));
    if (wantDashboard && dash) {
      tagActivityRows(dash, true);
    } else {
      tagActivityRows(document, false);
    }
  }

  function statusTone() {
    if (state.mode === 'native') return 'off';
    if (!state.allowed || state.mode === 'mixed') return 'warn';
    return 'on';
  }

  function triggerPreset() {
    root.dataset.xxyyBasedbotTriggerPreset = String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6);
    setTimeout(syncChartStateUI, 90);
  }

  function syncChartStateUI() {
    const f = findChartFrame();
    const hasChart = Boolean(f && f.dataset.xxbbChart === 'xxyy');
    const presetActive = f?.dataset.xxbbPresetActive === 'true';
    if (chartBarRefs) {
      attr(chartBarRefs.preset, 'aria-pressed', String(presetActive));
    }
    if (popoverBox) {
      const btn = popoverBox.querySelector('[data-action="preset1m"]');
      if (btn) {
        if (btn.disabled !== !hasChart) btn.disabled = !hasChart;
        attr(btn, 'aria-pressed', String(presetActive));
      }
    }
  }

  function isVisibleHeaderEl(el, headerRect) {
    if (!el || el.nodeType !== 1) return false;
    const cls = typeof el.className === 'string' ? el.className : '';
    const csFn = typeof getComputedStyle === 'function' ? getComputedStyle : null;
    if (csFn) {
      try {
        const cs = csFn(el);
        if (cs?.display === 'none' || cs?.visibility === 'hidden') return false;
      } catch {}
    } else if (/\bhidden\b/.test(cls) && !/\b(?:md|lg|xl):(?:flex|block|inline-flex)\b/.test(cls)) {
      return false;
    }
    const r = el.getBoundingClientRect?.();
    if (headerRect && headerRect.width > 0 && r) {
      if (r.width <= 0 && r.height <= 0) return false;
    }
    return true;
  }

  function findHeaderMount(header) {
    if (!header) return { parent: null, before: null };
    const csFn = typeof getComputedStyle === 'function' ? getComputedStyle : null;
    const headerRect = header.getBoundingClientRect?.();
    const children = [...(header.children || [])].filter(el => (
      el && el.nodeType === 1 && !el.hasAttribute?.('data-xxyy-basedbot-trigger') && !el.hasAttribute?.('data-xxbb-quicknav')
    ));
    // 1. Prefer a visible non-spacer flex container on the right cluster (e.g. unit test mocks or nested wrappers)
    for (let i = children.length - 1; i >= 0; i--) {
      const child = children[i];
      if (child.tagName !== 'DIV') continue;
      if (!isVisibleHeaderEl(child, headerRect)) continue;
      const cls = typeof child.className === 'string' ? child.className : '';
      if (/\bflex-1\b/.test(cls) && (child.children?.length || 0) === 0) continue;
      const disp = csFn ? String(csFn(child)?.display || '') : '';
      const rect = child.getBoundingClientRect?.();
      const isFlex = disp.includes('flex') || /\bflex\b/.test(cls);
      if (isFlex && (!rect || !headerRect?.width || rect.left >= 500 || i === children.length - 1)) {
        return { parent: child, before: child.firstElementChild || null };
      }
    }
    // 2. Real BasedBot <header> puts items directly inside <header> after a `div.flex-1` spacer
    const spacerIdx = children.findIndex(ch => typeof ch.className === 'string' && /\bflex-1\b/.test(ch.className) && (ch.children?.length || 0) === 0 && isVisibleHeaderEl(ch, headerRect));
    if (spacerIdx >= 0) {
      for (let i = spacerIdx + 1; i < children.length; i++) {
        if (isVisibleHeaderEl(children[i], headerRect)) {
          return { parent: header, before: children[i] };
        }
      }
    }
    // 3. Fallback: insert before the first visible right-side interactive element, or last visible child
    for (let i = 0; i < children.length; i++) {
      const ch = children[i];
      if (!isVisibleHeaderEl(ch, headerRect)) continue;
      const rect = ch.getBoundingClientRect?.();
      if (rect && headerRect?.width && rect.left >= headerRect.left + headerRect.width * 0.45) {
        return { parent: header, before: ch };
      }
    }
    for (let i = children.length - 1; i >= 0; i--) {
      if (isVisibleHeaderEl(children[i], headerRect)) {
        return { parent: header, before: children[i] };
      }
    }
    return { parent: header, before: null };
  }

  function ensureTrigger() {
    let header = null;
    for (const h of document.querySelectorAll('header')) {
      if (h === rejectedHeader) continue;
      const r = h.getBoundingClientRect?.();
      if (!r || (r.height >= 24 && r.width >= 200)) { header = h; break; }
    }
    const mount = header ? findHeaderMount(header) : { parent: root, before: null };
    const targetParent = mount.parent || root;
    const beforeNode = mount.before && mount.before !== triggerHost && mount.before.parentElement === targetParent ? mount.before : null;
    const wantFloating = !header;

    if (!triggerHost) {
      triggerHost = document.createElement('div');
      triggerHost.setAttribute('data-xxyy-basedbot-trigger', '');
      const shadow = triggerHost.attachShadow ? triggerHost.attachShadow({ mode: 'open' }) : triggerHost;
      const style = document.createElement('style');
      style.textContent = `
        :host{display:inline-flex;align-items:center;flex:none;line-height:normal;font-family:${UI_FONT};z-index:2147483640}
        .pill{display:inline-flex;align-items:center;height:32px;padding:2px;gap:2px;border-radius:8px;background:var(--card,#18181A);backdrop-filter:blur(18px) saturate(170%);-webkit-backdrop-filter:blur(18px) saturate(170%);border:1px solid var(--border,#27272B);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 2px 10px rgba(0,0,0,.32);user-select:none;box-sizing:border-box}
        .pill[data-floating="true"]{height:28px;cursor:grab;background:linear-gradient(180deg,rgba(32,33,40,.86),rgba(19,20,24,.90));box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 8px 24px rgba(0,0,0,.58);border-color:rgba(255,255,255,.18)}
        button{appearance:none;border:0;border-radius:6px;height:26px;display:inline-flex;align-items:center;gap:5px;padding:0 8px;background:transparent;color:#fdfbfc;font:600 11.5px/1 ${UI_FONT};cursor:pointer;white-space:nowrap}
        .pill[data-floating="true"] button{height:22px;padding:0 7px;font-size:11px}
        button:hover{background:rgba(255,255,255,.08)}
        button:focus-visible{outline:2px solid #568afa;outline-offset:1px}
        .dot{width:7px;height:7px;border-radius:50%;flex:none;background:#6e7180}
        .pill[data-tone="on"] .dot{background:#25ad75;box-shadow:0 0 6px rgba(37,173,117,.65)}
        .pill[data-tone="warn"] .dot{background:#f0b95d}
        .caret{font-size:9px;color:#8d8f9e;margin-left:1px}
        .swap{padding:0 7px;color:#a5a7b1;border-left:1px solid rgba(255,255,255,.1);border-radius:0 6px 6px 0;font-size:11px}
        .swap[data-active="false"]{color:#8d8f9e}
      `;
      const pill = document.createElement('div');
      pill.className = 'pill';
      const mainBtn = document.createElement('button');
      mainBtn.type = 'button';
      const dotEl = document.createElement('i');
      dotEl.className = 'dot';
      dotEl.setAttribute('aria-hidden', 'true');
      const txtEl = document.createElement('span');
      txtEl.className = 'txt';
      txtEl.textContent = 'XXYY';
      const caretEl = document.createElement('span');
      caretEl.className = 'caret';
      caretEl.setAttribute('aria-hidden', 'true');
      caretEl.textContent = '▾';
      mainBtn.append(dotEl, txtEl, caretEl);
      const swapBtn = document.createElement('button');
      swapBtn.type = 'button';
      swapBtn.className = 'swap';
      swapBtn.textContent = '⇄';
      pill.append(mainBtn, swapBtn);
      shadow.append(style, pill);

      let dragging = false, moved = false, startY = 0, startBottom = floatBottom;
      pill.addEventListener('pointerdown', e => {
        if (!floatingMode || e.button !== 0) return;
        dragging = true; moved = false; startY = e.clientY; startBottom = floatBottom;
        pill.setPointerCapture?.(e.pointerId);
      });
      pill.addEventListener('pointermove', e => {
        if (!dragging) return;
        const dy = startY - e.clientY;
        if (Math.abs(dy) > 4) moved = true;
        if (moved) {
          floatBottom = Math.max(12, Math.min((window.innerHeight || 900) - 48, startBottom + dy));
          triggerHost.style.bottom = floatBottom + 'px';
        }
      });
      pill.addEventListener('pointerup', () => { dragging = false; });

      mainBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (moved) { moved = false; return; }
        if (e.isTrusted) togglePopover(triggerHost);
      });
      swapBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (moved) { moved = false; return; }
        if (e.isTrusted) globalThis.xxBasedbotPrefs?.mode(state.mode === 'native' ? 'xxyy' : 'native');
      });

      triggerRefs = { pill, mainBtn, swapBtn, txt: txtEl };
    }

    const needReattach = floatingMode !== wantFloating
      || triggerHost.parentElement !== targetParent
      || (!wantFloating && beforeNode && triggerHost.nextElementSibling !== beforeNode);
    if (needReattach) {
      floatingMode = wantFloating;
      if (wantFloating) {
        triggerHost.style.cssText = `position:fixed;right:16px;bottom:${floatBottom}px;z-index:2147483646;display:inline-flex`;
        if (triggerHost.parentElement !== root) root.append(triggerHost);
      } else {
        triggerHost.style.cssText = 'position:static;display:inline-flex;align-items:center;flex:none;margin-inline:4px;z-index:auto';
        if (beforeNode) {
          targetParent.insertBefore(triggerHost, beforeNode);
        } else {
          targetParent.append(triggerHost);
        }
        const tr = triggerHost.getBoundingClientRect?.();
        const vis = typeof getComputedStyle === 'function' ? getComputedStyle(triggerHost)?.visibility !== 'hidden' : true;
        const disp = typeof getComputedStyle === 'function' ? getComputedStyle(triggerHost)?.display !== 'none' : true;
        if (!vis || !disp || (tr && (tr.width < 36 || tr.height < 16 || tr.top < -2 || tr.right > (window.innerWidth || 1440) + 8))) {
          rejectedHeader = header;
          floatingMode = true;
          triggerHost.style.cssText = `position:fixed;right:16px;bottom:${floatBottom}px;z-index:2147483646;display:inline-flex`;
          root.append(triggerHost);
        }
      }
      triggerRefs.pill.dataset.floating = String(floatingMode);
    }

    const c = t();
    const tone = statusTone();
    if (triggerRefs.pill.dataset.tone !== tone) triggerRefs.pill.dataset.tone = tone;
    setText(triggerRefs.txt, state.mode === 'native' ? c.shortOff : c.shortOn);
    if (triggerRefs.mainBtn.title !== c.openTip) triggerRefs.mainBtn.title = c.openTip;
    attr(triggerRefs.mainBtn, 'aria-expanded', String(popoverOpen));
    if (triggerRefs.swapBtn.title !== c.toggleTip) triggerRefs.swapBtn.title = c.toggleTip;
    attr(triggerRefs.swapBtn, 'aria-label', c.toggleTip);
    const activeStr = String(state.mode !== 'native');
    if (triggerRefs.swapBtn.dataset.active !== activeStr) triggerRefs.swapBtn.dataset.active = activeStr;
  }

  function ensureFooter() {
    const footer = document.querySelector('.footer-bar') || document.querySelector('footer');
    if (!footer) return;
    if (typeof getComputedStyle === 'function') {
      try {
        const cs = getComputedStyle(footer);
        if (cs?.display === 'none' || cs?.visibility === 'hidden') return;
      } catch {}
    }

    if (!footerHost) {
      footerHost = document.createElement('div');
      footerHost.setAttribute('data-xxyy-basedbot-ui', 'footer-switch');
      footerHost.setAttribute('data-xxbb-footer-switch', '');
      footerHost.style.cssText = 'display:inline-flex;align-items:center;align-self:center;flex:none;line-height:normal;margin-inline:2px';
      const shadow = footerHost.attachShadow ? footerHost.attachShadow({ mode: 'open' }) : footerHost;
      const style = document.createElement('style');
      style.textContent = `
        :host{color-scheme:light dark}
        div{display:flex;align-items:center;padding:2px;gap:1px;border:1px solid #43444d;border-radius:4px;background:#17171a}
        button{appearance:none;box-sizing:border-box;cursor:pointer;font:600 10px/16px ${UI_FONT};padding:0 5px;border:0;border-radius:2px;color:#aaacb8;background:transparent;white-space:nowrap}
        button:hover{color:#fff}
        button[aria-pressed=true]{background:#37383f;color:#fff}
        button.gear{border-left:1px solid #2e2f36;margin-left:1px;padding:0 5px}
        button:focus-visible{outline:2px solid #91adff;outline-offset:1px}
      `;
      const group = document.createElement('div');
      group.setAttribute('role', 'group');
      const btns = {};
      for (const [key, label] of [['xxyy', 'XXYY'], ['native', 'BasedBot']]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.dataset.mode = key;
        b.addEventListener('click', e => {
          e.stopPropagation();
          if (e.isTrusted !== false && key !== state.mode) globalThis.xxBasedbotPrefs?.mode(key);
        });
        group.append(b);
        btns[key] = b;
      }
      const gear = document.createElement('button');
      gear.type = 'button';
      gear.className = 'gear';
      gear.textContent = '⚙';
      gear.addEventListener('click', e => {
        e.stopPropagation();
        if (e.isTrusted !== false) togglePopover(footerHost);
      });
      group.append(gear);
      shadow.append(style, group);
      footerRefs = { group, btns, gear };
    }

    const anchor = footer.querySelector('.footer-prices-strip') || footer.lastElementChild;
    if (!footerHost.isConnected || footerHost.parentElement !== footer) {
      if (anchor && anchor.parentElement === footer) footer.insertBefore(footerHost, anchor);
      else footer.append(footerHost);
    }

    const c = t();
    attr(footerRefs.group, 'aria-label', state.language === 'zh' ? '工作台外观' : 'Workspace appearance');
    attr(footerRefs.btns.xxyy, 'aria-pressed', String(state.mode === 'xxyy' || state.mode === 'mixed'));
    if (footerRefs.btns.xxyy.title !== c.xxyy) footerRefs.btns.xxyy.title = c.xxyy;
    attr(footerRefs.btns.native, 'aria-pressed', String(state.mode === 'native'));
    if (footerRefs.btns.native.title !== c.native) footerRefs.btns.native.title = c.native;
    if (footerRefs.gear.title !== c.openTip) footerRefs.gear.title = c.openTip;
    attr(footerRefs.gear, 'aria-label', c.openTip);
    attr(footerRefs.gear, 'aria-pressed', String(popoverOpen));
  }

  const QUICKNAV_NATIVE = {
    fav: { labels: ['自选', 'Watchlist', 'Watch'], href: '/base' },
    hot: { labels: ['发现', '战壕', 'Discover', 'Trenches'], href: '/base' },
    track: { labels: ['追踪', '追踪器', 'Wallet Tracker', 'Trackers'], href: '/trackers' },
    social: { labels: ['追踪追踪', '投资观点', 'X Tracker', 'Thesis'], href: '/trackers' },
    hold: { labels: ['代币', '盈亏', 'Portfolio', 'PnL'], href: '/portfolio' }
  };

  function dispatchBasedbotSpaNav(href) {
    if (!href) return false;
    if (typeof globalThis.xxBasedbotSidebarHelpers?.triggerBasedbotSpaNav === 'function') {
      return globalThis.xxBasedbotSidebarHelpers.triggerBasedbotSpaNav(href);
    }
    try {
      const u = new URL(href, location.href);
      if (u.origin !== location.origin) return false;
      const targetPath = u.pathname + u.search + u.hash;
      root.removeAttribute?.('data-xxbb-spa-nav-ack');
      if (root.dataset) delete root.dataset.xxbbSpaNavAck;
      root.setAttribute?.('data-xxbb-spa-nav', targetPath);
      if (root.dataset) root.dataset.xxbbSpaNav = targetPath;
      const ev = typeof CustomEvent === 'function'
        ? new CustomEvent('xxbb:spa-nav', { detail: { href: targetPath }, bubbles: false, cancelable: true })
        : { type: 'xxbb:spa-nav', detail: { href: targetPath } };
      root.dispatchEvent?.(ev);
      return true;
    } catch {
      return false;
    }
  }

  function toggleNavItem(key) {
    const pool = globalThis.xxBasedbotPrefs?.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social'];
    const cur = Array.isArray(state.opts.navItems) ? state.opts.navItems : pool;
    let next;
    if (cur.includes(key)) {
      if (cur.length <= 1) return;
      next = cur.filter(k => k !== key);
    } else {
      const set = new Set([...cur, key]);
      next = pool.filter(k => set.has(k));
    }
    globalThis.xxBasedbotPrefs?.setNavItems?.(next);
  }

  function readBasedbotQuickRecent() {
    try {
      const out = [];
      const seen = new Set();
      const chainMap = { '-1': 'solana', '1': 'eth', '56': 'bsc', '130': 'unichain', '143': 'monad', '196': 'xlayer', '988': 'stable', '1514': 'story', '2741': 'abstract', '4217': 'tempo', '4326': 'megaeth', '4663': 'robinhood', '5042': 'arc', '8453': 'base', '9745': 'plasma', '42161': 'arbitrum', '43114': 'avalanche', '57073': 'ink', '99901': 'elysium', '645749': 'hyperevm' };
      const saved = JSON.parse(localStorage.getItem('xxyy_basedbot_recent_v1') || '[]');
      if (Array.isArray(saved)) {
        for (const it of saved) {
          if (!it?.href || seen.has(it.href.toLowerCase())) continue;
          seen.add(it.href.toLowerCase());
          out.push(it);
        }
      }
      const rawRecent = JSON.parse(localStorage.getItem('basedbot_recently_viewed') || '[]');
      if (Array.isArray(rawRecent)) {
        for (const row of rawRecent) {
          const addr = String(row?.address || '').trim();
          const cid = String(row?.chain ?? '').trim();
          const ch = chainMap[cid] || 'elysium';
          if (!addr) continue;
          const href = `/token/${ch}/${addr}`;
          if (seen.has(href.toLowerCase())) continue;
          seen.add(href.toLowerCase());
          let sym = addr.slice(0, 6) + '…' + addr.slice(-4);
          let avatar = '';
          let mc = '';
          try {
            const snap = JSON.parse(localStorage.getItem(`tsnap:v1:${cid}:${addr}`) || 'null')?.d;
            if (snap) {
              sym = snap.symbol || snap.name || sym;
              if (snap.uuid) avatar = `https://storage.basedbot.app/token/${snap.uuid}/icon${snap.media_version ? '?v=' + snap.media_version : ''}`;
              const mcNum = Number(snap.market_cap_usd);
              if (Number.isFinite(mcNum) && mcNum > 0) {
                mc = mcNum >= 1e6 ? ('$' + (mcNum / 1e6).toFixed(2).replace(/\.00$/, '') + 'M')
                  : mcNum >= 1e3 ? ('$' + (mcNum / 1e3).toFixed(1).replace(/\.0$/, '') + 'K')
                  : ('$' + Math.round(mcNum));
              }
            }
          } catch {}
          out.push({ title: sym, symbol: sym, chain: ch, href, avatar, mc, pct: '' });
        }
      }
      return out.slice(0, 20);
    } catch {
      return [];
    }
  }

  function closeQuickNavPop() {
    if (quickNavPopHost) {
      quickNavPopHost.remove();
      quickNavPopHost = null;
    }
    quickNavPopKind = '';
    quickNavPopAnchor = null;
  }

  function positionQuickNavPop(pop, anchor) {
    if (!pop) return;
    const vw = window.innerWidth || 1440, vh = window.innerHeight || 900, margin = 8;
    const rect = anchor?.isConnected ? anchor.getBoundingClientRect?.() : null;
    const pw = pop.offsetWidth || 256;
    const ph = pop.offsetHeight || 220;
    let left = rect ? rect.left : 14;
    left = Math.max(margin, Math.min(vw - pw - margin, left));
    let top = rect ? rect.bottom + 6 : 86;
    if (top + ph > vh - margin && rect && rect.top - ph - 6 >= margin) top = rect.top - ph - 6;
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function renderQuickNavPop() {
    if (!quickNavPopHost) return;
    const c = t();
    if (quickNavPopKind === 'recent') {
      const items = readBasedbotQuickRecent();
      const rowsHtml = items.length
        ? items.map(item => `
            <a class="xxbb-rec-item" href="${escHtml(item.href)}">
              <span class="xxbb-rec-av">${item.avatar ? `<img src="${escHtml(item.avatar)}" alt="" referrerpolicy="no-referrer">` : escHtml(String(item.symbol || item.title || '?').slice(0, 2).toUpperCase())}</span>
              <span class="xxbb-rec-sym">${escHtml(item.symbol || item.title || '')}</span>
              <span class="xxbb-rec-chain">${escHtml(item.chain || '')}</span>
              ${item.mc ? `<span class="xxbb-rec-mc">${escHtml(item.mc)}</span>` : ''}
            </a>`).join('')
        : `<div class="xxbb-rec-empty">${escHtml(c.recentEmpty)}</div>`;
      quickNavPopHost.innerHTML = `<div class="xxbb-pop-head"><span>${escHtml(c.recentTitle)}</span><span>${items.length}</span></div><div class="xxbb-rec-list">${rowsHtml}</div>`;
    } else if (quickNavPopKind === 'config') {
      const pool = globalThis.xxBasedbotPrefs?.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social'];
      const cur = Array.isArray(state.opts.navItems) ? state.opts.navItems : pool;
      quickNavPopHost.innerHTML = `
        <div class="xxbb-pop-head"><span>${escHtml(c.pickNavTitle)}</span></div>
        <div class="xxbb-pop-chips">
          ${pool.map(k => `<button type="button" class="xxbb-pop-chip" data-qn-pick="${escHtml(k)}" aria-pressed="${cur.includes(k)}">${escHtml(c.navItems[k] || k)}</button>`).join('')}
        </div>`;
    }
    positionQuickNavPop(quickNavPopHost, quickNavPopAnchor);
  }

  function openQuickNavPop(kind, anchor) {
    if (quickNavPopHost && quickNavPopKind === kind && quickNavPopAnchor === anchor) {
      closeQuickNavPop();
      return;
    }
    closeQuickNavPop();
    quickNavPopKind = kind;
    quickNavPopAnchor = anchor;
    quickNavPopHost = document.createElement('div');
    quickNavPopHost.setAttribute('data-xxbb-quicknav-pop', kind);
    quickNavPopHost.addEventListener('click', e => {
      const chip = e.target.closest?.('[data-qn-pick]');
      if (chip && e.isTrusted !== false) {
        e.stopPropagation();
        toggleNavItem(chip.dataset.qnPick);
        return;
      }
      const link = e.target.closest?.('a.xxbb-rec-item');
      if (link) {
        const href = link.getAttribute('href') || '';
        if (href) {
          e.preventDefault();
          e.stopPropagation();
          dispatchBasedbotSpaNav(href);
        }
        closeQuickNavPop();
      }
    });
    root.append(quickNavPopHost);
    renderQuickNavPop();
  }

  function findQuickNavMount() {
    const watchBar = document.querySelector('[data-xxbb-watchlist-bar="true"]');
    if (watchBar) {
      return { parent: watchBar, before: watchBar.lastElementChild || null };
    }
    const header = document.querySelector('header');
    if (header) {
      const hm = findHeaderMount(header);
      if (hm?.parent) return hm;
    }
    return null;
  }

  function handleQuickNavAction(key, btnEl, forcePop = false) {
    if (key === 'recent') {
      openQuickNavPop('recent', btnEl);
      activeQuickNavKey = key;
      ensureQuickNav();
      return;
    }
    closeQuickNavPop();
    activeQuickNavKey = key;
    const spec = QUICKNAV_NATIVE[key];
    if (spec) {
      const footer = document.querySelector('.footer-bar');
      const btns = footer ? [...footer.querySelectorAll('button, a')] : [];
      const norm = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
      let hit = null;
      for (const lbl of spec.labels) {
        hit = btns.find(b => norm(b.textContent) === norm(lbl));
        if (hit) break;
      }
      if (hit && hit.tagName === 'A' && hit.getAttribute?.('href')) {
        dispatchBasedbotSpaNav(hit.getAttribute('href'));
      } else if (hit) {
        hit.click();
      } else if (spec.href) {
        dispatchBasedbotSpaNav(spec.href);
      }
    }
    ensureQuickNav();
  }

  function ensureQuickNav() {
    const show = Boolean(
      state.allowed
      && state.mode !== 'native'
      && state.parts.sidebar !== 'xxyy'
      && state.opts.quickNav === true
    );
    if (!show) {
      quickNavHost?.remove?.();
      quickNavHost = null;
      quickNavSig = '';
      closeQuickNavPop();
      for (const stale of document.querySelectorAll?.('[data-xxbb-quicknav], [data-xxbb-quicknav-pop]') || []) {
        stale.remove();
      }
      return;
    }
    const mount = findQuickNavMount();
    if (!mount || !mount.parent) return;

    const c = t();
    const items = Array.isArray(state.opts.navItems) && state.opts.navItems.length
      ? state.opts.navItems
      : ['recent', 'hold', 'fav', 'hot', 'track', 'social'];

    if (!quickNavHost) {
      quickNavHost = document.createElement('nav');
      quickNavHost.setAttribute('data-xxbb-quicknav', '');
      quickNavHost.addEventListener('click', e => {
        const btn = e.target.closest?.('button');
        if (!btn || e.isTrusted === false) return;
        e.stopPropagation();
        if (btn.dataset.qnDrop) handleQuickNavAction('recent', btn, true);
        else if (btn.dataset.qnCfg) openQuickNavPop('config', btn);
        else if (btn.dataset.qnKey) handleQuickNavAction(btn.dataset.qnKey, btn, false);
      });
    }

    const beforeEl = (mount.before && mount.before !== quickNavHost && mount.before !== triggerHost && mount.before.parentElement === mount.parent)
      ? mount.before
      : null;
    if (quickNavHost.parentElement !== mount.parent || (beforeEl ? quickNavHost.nextElementSibling !== beforeEl : quickNavHost.nextElementSibling !== null)) {
      if (beforeEl) mount.parent.insertBefore(quickNavHost, beforeEl);
      else mount.parent.append(quickNavHost);
    }

    const sig = state.language + '|' + items.join(',') + '|' + activeQuickNavKey;
    if (sig !== quickNavSig) {
      quickNavSig = sig;
      quickNavHost.setAttribute('aria-label', c.navTitle);
      quickNavHost.innerHTML = items.map(k => {
        const label = escHtml(c.navItems[k] || k);
        const active = activeQuickNavKey === k;
        if (k === 'recent') {
          return `<span class="xxbb-qn-group"><button type="button" data-qn-key="recent" aria-pressed="${active}">${label}</button><button type="button" class="xxbb-qn-drop" data-qn-drop="recent" aria-label="${escHtml(c.recentTitle)}" title="${escHtml(c.recentTitle)}">▾</button></span>`;
        }
        return `<button type="button" data-qn-key="${escHtml(k)}" aria-pressed="${active}">${label}</button>`;
      }).join('') + `<button type="button" class="xxbb-qn-cfg" data-qn-cfg="1" aria-label="${escHtml(c.pickNavTitle)}" title="${escHtml(c.pickNavTitle)}">⚙</button>`;
    }
    if (quickNavPopHost) renderQuickNavPop();
  }

  function ensureChartBar() {
    const show = Boolean(state.allowed && state.parts.chart === 'xxyy');
    const f = show ? findChartFrame() : null;
    const parent = f?.parentElement;
    const box = (show && f && parent) ? f.getBoundingClientRect?.() : null;
    const parentPos = (parent && typeof getComputedStyle === 'function') ? getComputedStyle(parent)?.position : 'relative';
    const canMount = Boolean(
      box && box.width >= 260 && box.height >= 160
      && parentPos !== 'static'
    );

    if (!canMount) {
      chartBarHost?.remove?.();
      chartWatchMut?.disconnect?.();
      chartWatchMut = null;
      chartFrameRef = null;
      return;
    }

    if (!chartBarHost) {
      chartBarHost = document.createElement('div');
      chartBarHost.setAttribute('data-xxyy-basedbot-ui', 'chart-bar');
      chartBarHost.style.cssText = 'position:absolute;right:58px;top:6px;z-index:6;pointer-events:auto';
      const shadow = chartBarHost.attachShadow ? chartBarHost.attachShadow({ mode: 'open' }) : chartBarHost;
      const style = document.createElement('style');
      style.textContent = `
        .bar{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:6px;background:rgba(17,17,20,.82);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 12px rgba(0,0,0,.45);backdrop-filter:blur(18px) saturate(170%);-webkit-backdrop-filter:blur(18px) saturate(170%);font-family:${UI_FONT}}
        button{appearance:none;border:0;border-radius:4px;height:20px;padding:0 6px;background:transparent;color:#a5a7b1;font:600 11px/1 ${UI_FONT};cursor:pointer;white-space:nowrap}
        button:hover{background:rgba(255,255,255,.09);color:#fdfbfc}
        button[aria-pressed=true]{background:#33343c;color:#fdfbfc}
        button:focus-visible{outline:2px solid #568afa;outline-offset:1px}
      `;
      const bar = document.createElement('div');
      bar.className = 'bar';
      const preset = document.createElement('button');
      preset.type = 'button';
      const gear = document.createElement('button');
      gear.type = 'button';
      gear.textContent = '⚙';
      bar.append(preset, gear);
      shadow.append(style, bar);

      preset.addEventListener('click', e => {
        e.stopPropagation();
        if (e.isTrusted) triggerPreset();
      });
      gear.addEventListener('click', e => {
        e.stopPropagation();
        if (e.isTrusted) togglePopover(chartBarHost);
      });
      chartBarRefs = { preset, gear };
    }

    if (chartBarHost.parentElement !== parent) {
      parent.append(chartBarHost);
    }

    if (chartFrameRef !== f) {
      chartFrameRef = f;
      chartWatchMut?.disconnect?.();
      chartWatchMut = new MutationObserver(syncChartStateUI);
      chartWatchMut.observe(f, { attributes: true, attributeFilter: ['data-xxbb-chart', 'data-xxbb-preset-active'] });
    }

    const c = t();
    setText(chartBarRefs.preset, c.preset1m);
    if (chartBarRefs.preset.title !== c.presetTip) chartBarRefs.preset.title = c.presetTip;
    if (chartBarRefs.gear.title !== c.openTip) chartBarRefs.gear.title = c.openTip;
    syncChartStateUI();
  }

  function buildPopover() {
    if (popoverHost) return;
    popoverHost = document.createElement('div');
    popoverHost.setAttribute('data-xxyy-basedbot-ui', 'popover');
    popoverHost.style.cssText = 'position:fixed;inset:0;z-index:2147483645;pointer-events:none;display:none';
    const shadow = popoverHost.attachShadow ? popoverHost.attachShadow({ mode: 'open' }) : popoverHost;
    popoverShadow = shadow;
    const style = document.createElement('style');
    style.textContent = `
      *{box-sizing:border-box}
      .panel{position:fixed;width:308px;max-height:calc(100vh - 16px);overflow:auto;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.16) transparent;pointer-events:auto;background:linear-gradient(180deg,rgba(24,25,30,.92),rgba(14,15,18,.95));backdrop-filter:blur(22px) saturate(180%);-webkit-backdrop-filter:blur(22px) saturate(180%);color:#fdfbfc;border:1px solid rgba(255,255,255,.12);border-radius:12px;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 18px 44px rgba(0,0,0,.68);padding:12px;font:12px/1.45 ${UI_FONT}}
      .panel::-webkit-scrollbar{width:5px;height:5px}
      .panel::-webkit-scrollbar-track{background:transparent}
      .panel::-webkit-scrollbar-thumb{background:rgba(255,255,255,.16);border-radius:999px}
      .panel::-webkit-scrollbar-thumb:hover{background:rgba(255,255,255,.28)}
      .head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,.08)}
      .brand{display:flex;align-items:center;gap:6px;font-weight:700;font-size:12px;letter-spacing:.04em;color:#fdfbfc}
      .ver{font-weight:500;color:#8d8f9e;font-size:11px}
      .head-actions{display:flex;align-items:center;gap:6px}
      button{appearance:none;border:0;border-radius:5px;font:inherit;cursor:pointer;color:inherit;background:transparent}
      button:focus-visible{outline:2px solid #568afa;outline-offset:1px}
      .ghost{border:1px solid #353640;padding:2px 7px;color:#ccced6;font-size:11px;line-height:18px}
      .ghost:hover{background:#27272b;color:#fff}
      .warn{margin-top:9px;padding:7px 9px;border-radius:6px;background:rgba(240,185,93,.12);border:1px solid rgba(240,185,93,.42);color:#f5ce82;font-size:11px;line-height:1.4;display:flex;align-items:center;justify-content:space-between;gap:8px}
      .warn button{flex:none;padding:2px 7px;border:1px solid rgba(240,185,93,.55);border-radius:4px;background:rgba(240,185,93,.18);color:#ffe4a8;font-size:11px;font-weight:600}
      .warn button:hover{background:rgba(240,185,93,.3)}
      .diag{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:9px;padding:5px 8px;border-radius:6px;background:#18181a;border:1px solid #27272b;font-size:11px;color:#8d8f9e}
      .diag-item{display:inline-flex;align-items:center;gap:2px}
      .diag-item[data-ok="yes"] i{color:#25ad75;font-style:normal;font-weight:700}
      .diag-item[data-ok="no"] i{color:#8d8f9e;font-style:normal}
      .master{display:flex;gap:4px;padding:3px;margin-top:10px;border-radius:7px;background:#18181a;border:1px solid #27272b}
      .master button{flex:1;padding:6px 0;color:#8d8f9e;font-weight:600;border-radius:5px}
      .master button[aria-pressed=true]{background:#33343c;color:#fff}
      .rows{margin-top:10px;border-top:1px solid #27272b}
      .mod{padding:7px 0;border-bottom:1px solid #202026}
      .mod-main{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .mod-name{font-size:12px;font-weight:500;color:#fdfbfc}
      .seg{display:flex;gap:2px;padding:2px;background:#18181a;border:1px solid #27272b;border-radius:5px;width:128px;flex:none}
      .seg button{flex:1;padding:2px 0;font-size:11px;font-weight:600;color:#8d8f9e;border-radius:3px}
      .seg button[aria-pressed=true]{background:#33343c;color:#fff}
      .chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
      .chip{padding:2px 7px;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#8d8f9e;font-size:11px;line-height:17px}
      .chip:hover:not(:disabled){border-color:#444654;color:#fdfbfc}
      .chip[aria-pressed=true]{background:rgba(86,138,250,.18);border-color:#568afa;color:#dce6ff;font-weight:600}
      .chip:disabled{opacity:.42;cursor:not-allowed}
      .col-widths{display:flex;flex-direction:column;gap:5px;margin-top:7px;padding-top:6px;border-top:1px dashed rgba(255,255,255,.08)}
      .col-widths[data-disabled="true"]{opacity:.52}
      .col-width-row{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:22px}
      .col-width-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#a5a7b1}
      .col-width-ctrl{display:inline-flex;align-items:center;gap:4px;flex:none}
      .col-width-range{width:82px;height:14px;margin:0;accent-color:#568afa;cursor:pointer}
      .col-width-range:disabled{cursor:not-allowed}
      .col-width-num{width:44px;height:20px;padding:0 4px;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#fdfbfc;font:500 11px/18px ${FONT_MONO};text-align:right;font-variant-numeric:tabular-nums}
      .col-width-num:focus-visible{outline:none;border-color:#568afa}
      .col-width-num:disabled{opacity:.55;cursor:not-allowed}
      .col-width-num::-webkit-outer-spin-button,.col-width-num::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
      .col-width-unit{font-size:10px;color:#7c7f8e;font-family:${FONT_MONO}}
      .col-width-reset{width:18px;height:18px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#8d8f9e;font-size:11px;line-height:1}
      .col-width-reset:hover:not(:disabled){border-color:#444654;color:#fdfbfc}
      .col-width-reset:disabled{opacity:.42;cursor:not-allowed}
      .col-bgs{display:flex;flex-direction:column;gap:6px;margin-top:7px;padding-top:6px;border-top:1px dashed rgba(255,255,255,.08)}
      .col-bgs[data-disabled="true"]{opacity:.52}
      .col-bg-row{display:flex;flex-direction:column;gap:4px}
      .col-bg-head{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:18px}
      .col-bg-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#a5a7b1}
      .col-bg-hex{flex:none;padding:0 5px;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#8d8f9e;font:500 10px/16px ${FONT_MONO};letter-spacing:.02em}
      .col-bg-hex[data-custom="true"]{color:#dce6ff;border-color:rgba(86,138,250,.5)}
      .col-bg-ctrl{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .col-bg-swatches{display:inline-flex;align-items:center;gap:4px;flex:none}
      .col-bg-swatch{width:15px;height:15px;padding:0;border-radius:50%;border:1.5px solid rgba(255,255,255,.22);flex:none;transition:transform .12s ease,border-color .12s ease,box-shadow .12s ease}
      .col-bg-swatch[data-bg=""]{box-shadow:inset 0 0 0 1px rgba(255,255,255,.24)}
      .col-bg-swatch:hover:not(:disabled){transform:scale(1.12);border-color:rgba(255,255,255,.58)}
      .col-bg-swatch[aria-pressed="true"]{border-color:#568afa;box-shadow:0 0 0 1.5px rgba(86,138,250,.48)}
      .col-bg-swatch:disabled{cursor:not-allowed}
      .col-bg-tools{display:inline-flex;align-items:center;gap:4px;flex:none}
      .col-bg-picker{width:22px;height:18px;padding:0;border-radius:4px;border:1px solid #2c2d35;background:#18181a;cursor:pointer;-webkit-appearance:none;appearance:none}
      .col-bg-picker::-webkit-color-swatch-wrapper{padding:2px}
      .col-bg-picker::-webkit-color-swatch{border:0;border-radius:2px}
      .col-bg-picker:focus-visible{outline:none;border-color:#568afa}
      .col-bg-picker:disabled{opacity:.55;cursor:not-allowed}
      .col-bg-reset{width:18px;height:18px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#8d8f9e;font-size:11px;line-height:1}
      .col-bg-reset:hover:not(:disabled){border-color:#444654;color:#fdfbfc}
      .col-bg-reset:disabled{opacity:.42;cursor:not-allowed}
      .col-font-presets{display:flex;flex-direction:column;gap:5px;margin-top:7px;padding-top:6px;border-top:1px dashed rgba(255,255,255,.08)}
      .col-font-presets[data-disabled="true"]{opacity:.52}
      .col-font-preset-row{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:22px}
      .col-font-preset-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#a5a7b1}
      .col-font-preset-ctrl{display:inline-flex;align-items:center;gap:4px;flex:none}
      .col-font-preset-btn{padding:2px 7px;border-radius:999px;border:1px solid #2c2d35;background:#18181a;color:#8d8f9e;font-size:11px;line-height:16px;white-space:nowrap}
      .col-font-preset-btn:hover:not(:disabled){border-color:#444654;color:#fdfbfc}
      .col-font-preset-btn[aria-pressed="true"]{background:rgba(86,138,250,.18);border-color:#568afa;color:#dce6ff;font-weight:600}
      .col-font-preset-btn:disabled{opacity:.42;cursor:not-allowed}
      .token-order{display:flex;flex-direction:column;gap:5px;margin-top:7px;padding-top:6px;border-top:1px dashed rgba(255,255,255,.08)}
      .token-order[data-disabled="true"]{opacity:.52}
      .token-order-label{font-size:11px;color:#a5a7b1}
      .token-order-ctrl{display:grid;grid-template-columns:1fr 1fr;gap:4px}
      .token-order-btn{padding:3px 5px;border-radius:5px;border:1px solid #2c2d35;background:#18181a;color:#8d8f9e;font-size:10px;line-height:14px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .token-order-btn:hover:not(:disabled){border-color:#444654;color:#fdfbfc}
      .token-order-btn[aria-pressed="true"]{background:rgba(86,138,250,.18);border-color:#568afa;color:#dce6ff;font-weight:600}
      .token-order-btn:disabled{opacity:.42;cursor:not-allowed}
      .view-zoom-mod{display:flex;flex-direction:column;gap:6px}
      .view-zoom-head{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .view-zoom-meta{display:inline-flex;align-items:center;gap:4px;flex:none}
      .view-zoom-val{padding:1px 5px;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#ccced6;font:500 10px/15px ${FONT_MONO};font-variant-numeric:tabular-nums}
      .view-zoom-reset{width:18px;height:18px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#8d8f9e;font-size:11px;line-height:1}
      .view-zoom-reset:hover:not(:disabled){border-color:#444654;color:#fdfbfc}
      .view-zoom-reset:disabled{opacity:.42;cursor:not-allowed}
      .view-zoom-range{width:100%;height:14px;margin:0;accent-color:#568afa;cursor:pointer}
      .view-zoom-presets{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}
      .view-zoom-preset{padding:2px 0;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#8d8f9e;font:500 10px/15px ${FONT_MONO};text-align:center}
      .view-zoom-preset:hover:not(:disabled){border-color:#444654;color:#fdfbfc}
      .view-zoom-preset[aria-pressed="true"]{background:rgba(86,138,250,.18);border-color:#568afa;color:#dce6ff;font-weight:600}
      .view-zoom-scopes{display:grid;grid-template-columns:1fr 1fr;gap:4px 8px}
      .view-zoom-scope{display:inline-flex;align-items:center;gap:5px;min-width:0;font-size:11px;color:#a5a7b1;cursor:pointer;user-select:none}
      .view-zoom-scope input[type="checkbox"]{margin:0;width:13px;height:13px;accent-color:#568afa;cursor:pointer;flex:none}
      .view-zoom-scope span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;color:#8d8f9e;font-size:11px}
    `;
    popoverBox = document.createElement('section');
    popoverBox.className = 'panel';
    popoverBox.setAttribute('role', 'dialog');
    popoverBox.setAttribute('aria-label', 'BasedBot · XXYY');
    shadow.append(style, popoverBox);

    popoverBox.addEventListener('pointerdown', () => { pointerDownInPopover = true; });
    window.addEventListener?.('pointerup', () => {
      if (!pointerDownInPopover) return;
      pointerDownInPopover = false;
      setTimeout(() => {
        if (popoverOpen && !getActivePopoverInput() && renderPopover()) positionPopover(lastAnchor);
      }, 0);
    });
    window.addEventListener?.('pointercancel', () => { pointerDownInPopover = false; });

    popoverBox.addEventListener('click', e => {
      const btn = e.target.closest?.('button');
      if (!btn || !e.isTrusted) return;
      const { action, part, val, opt } = btn.dataset;
      if (action === 'close') closePopover();
      else if (action === 'lang') globalThis.xxBasedbotPrefs?.lang(state.language === 'zh' ? 'en' : 'zh');
      else if (action === 'mode') globalThis.xxBasedbotPrefs?.mode(val);
      else if (action === 'part') globalThis.xxBasedbotPrefs?.part(part, val);
      else if (action === 'opt') globalThis.xxBasedbotPrefs?.opt(opt, !state.opts[opt]);
      else if (action === 'navItem') toggleNavItem(btn.dataset.nav);
      else if (action === 'addCol') globalThis.xxBasedbotPrefs?.addCol();
      else if (action === 'colWidthReset') {
        const colId = btn.dataset.colId || btn.dataset.colWidthReset;
        if (colId) {
          syncPopoverWidthInputs(colId, DEFAULT_COL_WIDTH);
          commitColWidth(colId, DEFAULT_COL_WIDTH);
        }
      }
      else if (action === 'colBgSwatch' || btn.dataset.colBgSwatch) {
        const colId = btn.dataset.colId || btn.dataset.colBgSwatch;
        if (colId) {
          const bg = cleanColBg(btn.dataset.bg ?? btn.getAttribute?.('data-bg') ?? '');
          syncPopoverBgControls(colId, bg);
          commitColBg(colId, bg);
        }
      }
      else if (action === 'colBgReset' || btn.dataset.colBgReset) {
        const colId = btn.dataset.colId || btn.dataset.colBgReset;
        if (colId) {
          syncPopoverBgControls(colId, '');
          commitColBg(colId, '');
        }
      }
      else if (action === 'colFontPreset' || btn.dataset.fontPreset || btn.dataset.colFontPreset) {
        const colId = btn.dataset.colId || btn.dataset.colFontPreset || btn.getAttribute?.('data-col-id') || btn.getAttribute?.('data-col-font-preset');
        const presetKey = String(btn.dataset.fontPreset ?? btn.getAttribute?.('data-font-preset') ?? '').trim().toLowerCase();
        if (colId && (presetKey === 'a' || presetKey === 'b')) {
          syncPopoverFontPresetControls(colId, presetKey);
          commitColFontPreset(colId, presetKey);
        }
      }
      else if (action === 'viewZoomReset' || btn.dataset.viewZoomReset !== undefined) {
        syncPopoverViewZoomControls(VIEW_ZOOM_DEFAULT);
        commitViewZoom(VIEW_ZOOM_DEFAULT);
      }
      else if (action === 'viewZoomPreset' || btn.dataset.viewZoomPreset !== undefined) {
        const vz = resolveCleanViewZoom(btn.dataset.viewZoomPreset ?? btn.getAttribute?.('data-view-zoom-preset'));
        syncPopoverViewZoomControls(vz);
        commitViewZoom(vz);
      }
      else if (action === 'tokenPriceTop' || btn.dataset.tokenPriceTop !== undefined) {
        const raw = btn.dataset.tokenPriceTop ?? btn.getAttribute?.('data-token-price-top');
        const next = raw === 'true' || raw === true;
        syncPopoverMetricOrderControls(next);
        commitTokenPriceTop(next);
      }
      else if (action === 'forceDark') globalThis.xxBasedbotPrefs?.opt('forceDark', true);
      else if (action === 'preset1m') triggerPreset();
      else if (action === 'reset') globalThis.xxBasedbotPrefs?.reset();
    });

    popoverBox.addEventListener('input', e => {
      if (!e.isTrusted) return;
      const zoomRange = e.target?.closest?.('[data-view-zoom-range]');
      if (zoomRange) {
        const vz = resolveCleanViewZoom(zoomRange.value);
        syncPopoverViewZoomControls(vz, zoomRange);
        commitViewZoom(vz);
        return;
      }
      const range = e.target?.closest?.('[data-col-width-range]');
      if (range) {
        const colId = range.dataset.colId || range.dataset.colWidthRange;
        if (!colId) return;
        const w = clampColWidth(range.value);
        syncPopoverWidthInputs(colId, w, range);
        commitColWidth(colId, w);
        return;
      }
      const picker = e.target?.closest?.('[data-col-bg-picker]');
      if (!picker) return;
      const colId = picker.dataset.colId || picker.dataset.colBgPicker;
      if (!colId) return;
      const bg = cleanColBg(picker.value);
      syncPopoverBgControls(colId, bg, picker);
      commitColBg(colId, bg);
    });

    popoverBox.addEventListener('change', e => {
      if (!e.isTrusted) return;
      const zoomRange = e.target?.closest?.('[data-view-zoom-range]');
      if (zoomRange) {
        const vz = resolveCleanViewZoom(zoomRange.value);
        syncPopoverViewZoomControls(vz, zoomRange);
        commitViewZoom(vz);
        return;
      }
      const zoomScope = e.target?.closest?.('[data-view-zoom-scope]');
      if (zoomScope) {
        const scopeKey = zoomScope.dataset?.viewZoomScope ?? zoomScope.getAttribute?.('data-view-zoom-scope') ?? '';
        if (VIEW_ZOOM_SCOPE_KEYS.includes(scopeKey)) {
          const checked = Boolean(zoomScope.checked);
          syncPopoverViewZoomScopeControl(scopeKey, checked, zoomScope);
          commitViewZoomScope(scopeKey, checked);
        }
        return;
      }
      const range = e.target?.closest?.('[data-col-width-range]');
      if (range) {
        const colId = range.dataset.colId || range.dataset.colWidthRange;
        if (!colId) return;
        const w = clampColWidth(range.value);
        syncPopoverWidthInputs(colId, w, range);
        commitColWidth(colId, w);
        return;
      }
      const num = e.target?.closest?.('[data-col-width-num]');
      if (num) {
        commitPopoverNumberInput(num);
        return;
      }
      const picker = e.target?.closest?.('[data-col-bg-picker]');
      if (picker) {
        const colId = picker.dataset.colId || picker.dataset.colBgPicker;
        if (!colId) return;
        const bg = cleanColBg(picker.value);
        syncPopoverBgControls(colId, bg, picker);
        commitColBg(colId, bg);
      }
    });

    popoverBox.addEventListener('keydown', e => {
      if (!e.isTrusted || e.key !== 'Enter') return;
      const num = e.target?.closest?.('[data-col-width-num]');
      if (!num) return;
      e.preventDefault?.();
      commitPopoverNumberInput(num);
    });

    popoverBox.addEventListener('dblclick', e => {
      if (!e.isTrusted) return;
      const zoomRange = e.target?.closest?.('[data-view-zoom-range]');
      if (zoomRange) {
        syncPopoverViewZoomControls(VIEW_ZOOM_DEFAULT);
        commitViewZoom(VIEW_ZOOM_DEFAULT);
        return;
      }
      const range = e.target?.closest?.('[data-col-width-range]');
      if (!range) return;
      const colId = range.dataset.colId || range.dataset.colWidthRange;
      if (!colId) return;
      syncPopoverWidthInputs(colId, DEFAULT_COL_WIDTH);
      commitColWidth(colId, DEFAULT_COL_WIDTH);
    });

    popoverBox.addEventListener('focusout', e => {
      const num = e.target?.closest?.('[data-col-width-num]');
      if (num && e.isTrusted) commitPopoverNumberInput(num);
      if (popoverOpen && !pointerDownInPopover) {
        setTimeout(() => {
          if (popoverOpen && !pointerDownInPopover && !getActivePopoverInput() && renderPopover()) {
            positionPopover(lastAnchor);
          }
        }, 0);
      }
    });

    root.append(popoverHost);
  }

  function getActivePopoverInput() {
    if (!popoverBox) return null;
    const activeEl = popoverShadow?.activeElement || document.activeElement;
    if (!activeEl || activeEl === popoverHost) return null;
    if (popoverBox.contains?.(activeEl) && activeEl.tagName === 'INPUT') return activeEl;
    return null;
  }

  function syncPopoverWidthInputs(colId, w, sourceEl = null) {
    const list = popoverBox?.querySelectorAll?.('[data-col-width-range],[data-col-width-num]') || [];
    for (const el of list) {
      if (el === sourceEl) continue;
      const id = el.dataset?.colId || el.dataset?.colWidthRange || el.dataset?.colWidthNum;
      if (id === colId) el.value = String(w);
    }
  }

  function syncPopoverWidthInputsInPlace(cols, sidebarOn, activeInput) {
    if (!popoverBox?.querySelectorAll) return;
    const byId = new Map(cols.map((c, idx) => [getColId(c, idx), clampColWidth(c?.width)]));
    for (const el of popoverBox.querySelectorAll('[data-col-width-range],[data-col-width-num],[data-col-width-reset]') || []) {
      const id = el.dataset?.colId || el.dataset?.colWidthRange || el.dataset?.colWidthNum || el.dataset?.colWidthReset;
      if (!id || !byId.has(id)) continue;
      el.disabled = !sidebarOn;
      if (el !== activeInput && (el.dataset?.colWidthRange || el.dataset?.colWidthNum)) {
        el.value = String(byId.get(id));
      }
    }
  }

  function syncPopoverBgControls(colId, bg, sourceEl = null) {
    if (!popoverBox?.querySelectorAll) return;
    const pickerHex = bg || DEFAULT_COL_BG;
    for (const el of popoverBox.querySelectorAll('[data-col-bg-swatch],[data-col-bg-picker],[data-col-bg-hex]') || []) {
      const id = el.dataset?.colId || el.dataset?.colBgSwatch || el.dataset?.colBgPicker || el.dataset?.colBgHex;
      if (id !== colId) continue;
      if (el.dataset?.colBgSwatch) {
        const swBg = el.dataset?.bg ?? el.getAttribute?.('data-bg') ?? '';
        el.setAttribute?.('aria-pressed', String(swBg === bg));
      } else if (el.dataset?.colBgPicker) {
        if (el !== sourceEl) el.value = pickerHex;
      } else if (el.dataset?.colBgHex) {
        el.textContent = pickerHex;
        el.dataset.custom = String(Boolean(bg));
        el.setAttribute?.('data-custom', String(Boolean(bg)));
      }
    }
  }

  function syncPopoverBgControlsInPlace(cols, sidebarOn, activeInput) {
    if (!popoverBox?.querySelectorAll) return;
    const wrap = popoverBox.querySelector?.('[data-part="col-bgs"]');
    if (wrap) {
      if (wrap.dataset) wrap.dataset.disabled = String(!sidebarOn);
      wrap.setAttribute?.('data-disabled', String(!sidebarOn));
    }
    const byId = new Map(cols.map((c, idx) => [getColId(c, idx), cleanColBg(c?.bg)]));
    for (const el of popoverBox.querySelectorAll('[data-col-bg-swatch],[data-col-bg-picker],[data-col-bg-hex],[data-col-bg-reset]') || []) {
      const id = el.dataset?.colId || el.dataset?.colBgSwatch || el.dataset?.colBgPicker || el.dataset?.colBgHex || el.dataset?.colBgReset;
      if (!id || !byId.has(id)) continue;
      const bg = byId.get(id);
      const pickerHex = bg || DEFAULT_COL_BG;
      if (el.dataset?.colBgSwatch) {
        el.disabled = !sidebarOn;
        const swBg = el.dataset?.bg ?? el.getAttribute?.('data-bg') ?? '';
        el.setAttribute?.('aria-pressed', String(swBg === bg));
      } else if (el.dataset?.colBgPicker) {
        el.disabled = !sidebarOn;
        if (el !== activeInput) el.value = pickerHex;
      } else if (el.dataset?.colBgHex) {
        el.textContent = pickerHex;
        el.dataset.custom = String(Boolean(bg));
        el.setAttribute?.('data-custom', String(Boolean(bg)));
      } else if (el.dataset?.colBgReset) {
        el.disabled = !sidebarOn;
      }
    }
  }

  function syncPopoverFontPresetControls(colId, presetKey) {
    if (!popoverBox?.querySelectorAll) return;
    for (const el of popoverBox.querySelectorAll('[data-col-font-preset],[data-font-preset]') || []) {
      const id = el.dataset?.colId || el.dataset?.colFontPreset || el.getAttribute?.('data-col-id') || el.getAttribute?.('data-col-font-preset');
      if (id !== colId) continue;
      const key = el.dataset?.fontPreset ?? el.getAttribute?.('data-font-preset') ?? '';
      el.setAttribute?.('aria-pressed', String(key === presetKey));
    }
  }

  function syncPopoverFontPresetControlsInPlace(cols, sidebarOn) {
    if (!popoverBox?.querySelectorAll) return;
    const wrap = popoverBox.querySelector?.('[data-part="col-font-presets"]');
    if (wrap) {
      if (wrap.dataset) wrap.dataset.disabled = String(!sidebarOn);
      wrap.setAttribute?.('data-disabled', String(!sidebarOn));
    }
    const byId = new Map(cols.map((c, idx) => [getColId(c, idx), resolveColFontPreset(c)]));
    for (const el of popoverBox.querySelectorAll('[data-col-font-preset],[data-font-preset]') || []) {
      const id = el.dataset?.colId || el.dataset?.colFontPreset || el.getAttribute?.('data-col-id') || el.getAttribute?.('data-col-font-preset');
      if (!id || !byId.has(id)) continue;
      const activePreset = byId.get(id);
      const key = el.dataset?.fontPreset ?? el.getAttribute?.('data-font-preset') ?? '';
      el.disabled = !sidebarOn;
      el.setAttribute?.('aria-pressed', String(key === activePreset));
    }
  }

  function syncPopoverViewZoomControls(vz, sourceEl = null) {
    if (!popoverBox?.querySelectorAll) return;
    const cleanVz = resolveCleanViewZoom(vz);
    const zh = state.language === 'zh';
    const valText = formatViewZoomVal(cleanVz, zh);
    for (const el of popoverBox.querySelectorAll('[data-view-zoom-range]') || []) {
      if (el !== sourceEl) el.value = String(cleanVz);
    }
    for (const el of popoverBox.querySelectorAll('[data-view-zoom-val]') || []) {
      el.textContent = valText;
    }
    for (const el of popoverBox.querySelectorAll('[data-view-zoom-reset]') || []) {
      el.disabled = cleanVz <= VIEW_ZOOM_MIN;
    }
    for (const el of popoverBox.querySelectorAll('[data-view-zoom-preset]') || []) {
      const pv = resolveCleanViewZoom(el.dataset?.viewZoomPreset ?? el.getAttribute?.('data-view-zoom-preset'));
      el.setAttribute?.('aria-pressed', String(cleanVz === pv));
    }
  }

  function syncPopoverViewZoomScopeControl(scopeKey, checked, sourceEl = null) {
    if (!popoverBox?.querySelectorAll) return;
    for (const el of popoverBox.querySelectorAll('[data-view-zoom-scope]') || []) {
      const k = el.dataset?.viewZoomScope ?? el.getAttribute?.('data-view-zoom-scope') ?? '';
      if (k === scopeKey && el !== sourceEl) el.checked = Boolean(checked);
    }
  }

  function syncPopoverViewZoomControlsInPlace(activeInput) {
    if (!popoverBox?.querySelectorAll) return;
    const vz = resolveCleanViewZoom(state.opts?.viewZoom);
    const sc = resolveCleanViewZoomScopes(state.opts?.viewZoomScopes);
    syncPopoverViewZoomControls(vz, activeInput);
    for (const el of popoverBox.querySelectorAll('[data-view-zoom-scope]') || []) {
      if (el === activeInput) continue;
      const k = el.dataset?.viewZoomScope ?? el.getAttribute?.('data-view-zoom-scope') ?? '';
      if (VIEW_ZOOM_SCOPE_KEYS.includes(k)) el.checked = Boolean(sc[k]);
    }
  }

  function syncPopoverMetricOrderControls(priceTop) {
    if (!popoverBox?.querySelectorAll) return;
    const next = Boolean(priceTop);
    for (const el of popoverBox.querySelectorAll('[data-token-price-top]') || []) {
      const raw = el.dataset?.tokenPriceTop ?? el.getAttribute?.('data-token-price-top');
      const btnVal = raw === 'true';
      el.setAttribute?.('aria-pressed', String(next === btnVal));
    }
  }

  function syncPopoverMetricOrderControlsInPlace(sidebarOn) {
    if (!popoverBox?.querySelectorAll) return;
    const wrap = popoverBox.querySelector?.('[data-part="token-metric-order"]');
    if (wrap) {
      if (wrap.dataset) wrap.dataset.disabled = String(!sidebarOn);
      wrap.setAttribute?.('data-disabled', String(!sidebarOn));
    }
    const priceTop = Boolean(state.opts?.tokenPriceTop);
    for (const el of popoverBox.querySelectorAll('[data-token-price-top]') || []) {
      const raw = el.dataset?.tokenPriceTop ?? el.getAttribute?.('data-token-price-top');
      const btnVal = raw === 'true';
      el.disabled = !sidebarOn;
      el.setAttribute?.('aria-pressed', String(priceTop === btnVal));
    }
  }

  function commitPopoverNumberInput(numEl) {
    const colId = numEl?.dataset?.colId || numEl?.dataset?.colWidthNum;
    if (!colId) return;
    const raw = numEl.value;
    if (raw === '' || raw === null || raw === undefined) {
      const curCol = getSidebarCols().find((c, idx) => getColId(c, idx) === colId);
      const curW = clampColWidth(curCol?.width);
      numEl.value = String(curW);
      syncPopoverWidthInputs(colId, curW, numEl);
      return;
    }
    const w = clampColWidth(raw);
    numEl.value = String(w);
    syncPopoverWidthInputs(colId, w, numEl);
    commitColWidth(colId, w);
  }

  function renderPopover() {
    if (!popoverBox) return false;
    const c = t();
    const zh = state.language === 'zh';
    const showLightWarn = !state.allowed && state.mode !== 'native';
    const surfaceOn = state.parts.surface === 'xxyy';
    const chartOn = state.parts.chart === 'xxyy';
    const sidebarOn = state.parts.sidebar === 'xxyy';
    const cols = getSidebarCols();
    const activeInput = getActivePopoverInput();
    if (activeInput) {
      syncPopoverWidthInputsInPlace(cols, sidebarOn, activeInput);
      syncPopoverBgControlsInPlace(cols, sidebarOn, activeInput);
      syncPopoverFontPresetControlsInPlace(cols, sidebarOn);
      syncPopoverMetricOrderControlsInPlace(sidebarOn);
      syncPopoverViewZoomControlsInPlace(activeInput);
      syncChartStateUI();
      return false;
    }
    const colCount = cols.length;
    const feedDict = FEED_LABELS[zh ? 'zh' : 'en'];
    const resetTip = zh ? '恢复默认 288px' : 'Reset to 288px';
    const colWidthsHtml = `<div class="col-widths" data-part="col-widths" data-disabled="${!sidebarOn}">${cols.map((col, idx) => {
      const colId = getColId(col, idx);
      const safeId = escHtml(colId);
      const w = clampColWidth(col?.width);
      const feedKey = col?.active || 'monitor';
      const feedName = escHtml(feedDict[feedKey] || feedKey);
      const label = escHtml(zh ? `分栏 ${idx + 1} · ` : `Col ${idx + 1} · `) + feedName;
      return `<div class="col-width-row" data-col-id="${safeId}"><span class="col-width-label">${label}</span><div class="col-width-ctrl"><input type="range" class="col-width-range" data-action="colWidth" data-col-width-range="${safeId}" data-col-id="${safeId}" min="${MIN_COL_WIDTH}" max="${MAX_COL_WIDTH}" step="4" value="${w}" ${sidebarOn ? '' : 'disabled'} aria-label="${label}"><input type="number" class="col-width-num" data-action="colWidth" data-col-width-num="${safeId}" data-col-id="${safeId}" min="${MIN_COL_WIDTH}" max="${MAX_COL_WIDTH}" step="4" value="${w}" ${sidebarOn ? '' : 'disabled'} aria-label="${label}"><span class="col-width-unit">px</span><button type="button" class="col-width-reset" data-action="colWidthReset" data-col-width-reset="${safeId}" data-col-id="${safeId}" title="${resetTip}" aria-label="${resetTip}" ${sidebarOn ? '' : 'disabled'}>↺</button></div></div>`;
    }).join('')}</div>`;
    const bgPickerTip = zh ? '自定义背景颜色' : 'Custom background color';
    const bgResetTip = zh ? '恢复默认背景' : 'Reset background';
    const colBgsHtml = `<div class="col-bgs" data-part="col-bgs" data-disabled="${!sidebarOn}">${cols.map((col, idx) => {
      const colId = getColId(col, idx);
      const safeId = escHtml(colId);
      const bg = cleanColBg(col?.bg);
      const pickerHex = bg || DEFAULT_COL_BG;
      const feedKey = col?.active || 'monitor';
      const feedName = escHtml(feedDict[feedKey] || feedKey);
      const label = escHtml(zh ? `分栏 ${idx + 1} · ` : `Col ${idx + 1} · `) + feedName;
      const swatchesHtml = BG_SWATCHES.map(sw => {
        const swTip = `${label} · ${escHtml(zh ? sw.zh : sw.en)}`;
        return `<button type="button" class="col-bg-swatch" data-action="colBgSwatch" data-col-bg-swatch="${safeId}" data-col-id="${safeId}" data-bg="${sw.hex}" aria-pressed="${bg === sw.hex}" title="${swTip}" aria-label="${swTip}" style="background:${sw.preview}" ${sidebarOn ? '' : 'disabled'}></button>`;
      }).join('');
      return `<div class="col-bg-row" data-col-id="${safeId}"><div class="col-bg-head"><span class="col-bg-label">${label}</span><span class="col-bg-hex" data-col-bg-hex="${safeId}" data-col-id="${safeId}" data-custom="${Boolean(bg)}">${pickerHex}</span></div><div class="col-bg-ctrl"><div class="col-bg-swatches">${swatchesHtml}</div><div class="col-bg-tools"><input type="color" class="col-bg-picker" data-action="colBgPicker" data-col-bg-picker="${safeId}" data-col-id="${safeId}" value="${pickerHex}" title="${escHtml(bgPickerTip)}" aria-label="${label} · ${escHtml(bgPickerTip)}" ${sidebarOn ? '' : 'disabled'}><button type="button" class="col-bg-reset" data-action="colBgReset" data-col-bg-reset="${safeId}" data-col-id="${safeId}" title="${escHtml(bgResetTip)}" aria-label="${escHtml(bgResetTip)}" ${sidebarOn ? '' : 'disabled'}>↺</button></div></div></div>`;
    }).join('')}</div>`;
    const fontGroupSuffix = escHtml(zh ? '字号预设' : 'Font preset');
    const colFontPresetsHtml = `<div class="col-font-presets" data-part="col-font-presets" data-disabled="${!sidebarOn}">${cols.map((col, idx) => {
      const colId = getColId(col, idx);
      const safeId = escHtml(colId);
      const activePreset = resolveColFontPreset(col);
      const feedKey = col?.active || 'monitor';
      const feedName = escHtml(feedDict[feedKey] || feedKey);
      const label = escHtml(zh ? `分栏 ${idx + 1} · ` : `Col ${idx + 1} · `) + feedName;
      const pillsHtml = FONT_PRESET_ITEMS.map(item => {
        const text = escHtml(zh ? item.zh : item.en);
        const tip = `${label} · ${escHtml(zh ? item.tipZh : item.tipEn)}`;
        return `<button type="button" class="col-font-preset-btn" data-action="colFontPreset" data-col-font-preset="${safeId}" data-col-id="${safeId}" data-font-preset="${item.key}" aria-pressed="${activePreset === item.key}" title="${tip}" aria-label="${tip}" ${sidebarOn ? '' : 'disabled'}>${text}</button>`;
      }).join('');
      return `<div class="col-font-preset-row" data-col-id="${safeId}"><span class="col-font-preset-label">${label}</span><div class="col-font-preset-ctrl" role="group" aria-label="${label} · ${fontGroupSuffix}">${pillsHtml}</div></div>`;
    }).join('')}</div>`;
    const priceTop = Boolean(state.opts?.tokenPriceTop);
    const orderTitle = escHtml(zh ? '代币卡片指标顺序' : 'Token metric order');
    const orderChangeTop = escHtml(zh ? '涨幅在上 / 价格在下' : 'Change top / Price bottom');
    const orderPriceTop = escHtml(zh ? '价格在上 / 涨幅在下' : 'Price top / Change bottom');
    const tokenOrderHtml = `<div class="token-order" data-part="token-metric-order" data-disabled="${!sidebarOn}"><span class="token-order-label">${orderTitle}</span><div class="token-order-ctrl" role="group" aria-label="${orderTitle}"><button type="button" class="token-order-btn" data-action="tokenPriceTop" data-token-price-top="false" aria-pressed="${!priceTop}" ${sidebarOn ? '' : 'disabled'}>${orderChangeTop}</button><button type="button" class="token-order-btn" data-action="tokenPriceTop" data-token-price-top="true" aria-pressed="${priceTop}" ${sidebarOn ? '' : 'disabled'}>${orderPriceTop}</button></div></div>`;
    const vz = resolveCleanViewZoom(state.opts?.viewZoom);
    const sc = resolveCleanViewZoomScopes(state.opts?.viewZoomScopes);
    const zoomTitle = escHtml(zh ? '视图缩放' : 'View zoom');
    const zoomResetTip = escHtml(zh ? '恢复默认 1.0x' : 'Reset to 1.0x');
    const zoomPresetsLabel = escHtml(zh ? '快捷缩放预设' : 'Zoom presets');
    const zoomScopesLabel = escHtml(zh ? '缩放区域' : 'Zoom regions');
    const scopeDict = VIEW_ZOOM_SCOPE_LABELS[zh ? 'zh' : 'en'];
    const viewZoomHtml = `<div class="mod view-zoom-mod" data-part="view-zoom"><div class="view-zoom-head"><span class="mod-name">${zoomTitle}</span><div class="view-zoom-meta"><span class="view-zoom-val" data-view-zoom-val="true">${escHtml(formatViewZoomVal(vz, zh))}</span><button type="button" class="view-zoom-reset" data-action="viewZoomReset" data-view-zoom-reset="true" title="${zoomResetTip}" aria-label="${zoomResetTip}" ${vz <= VIEW_ZOOM_MIN ? 'disabled' : ''}>↺</button></div></div><input type="range" class="view-zoom-range" data-action="viewZoom" data-view-zoom-range="true" min="${VIEW_ZOOM_MIN}" max="${VIEW_ZOOM_MAX}" step="0.5" value="${vz}" aria-label="${zoomTitle}"><div class="view-zoom-presets" data-part="view-zoom-presets" role="group" aria-label="${zoomPresetsLabel}">${VIEW_ZOOM_PRESETS.map(p => `<button type="button" class="view-zoom-preset" data-action="viewZoomPreset" data-view-zoom-preset="${p}" aria-pressed="${vz === p}">${p}x</button>`).join('')}</div><div class="view-zoom-scopes" data-part="view-zoom-scopes" role="group" aria-label="${zoomScopesLabel}">${VIEW_ZOOM_SCOPE_KEYS.map(k => `<label class="view-zoom-scope"><input type="checkbox" data-view-zoom-scope="${k}" ${sc[k] ? 'checked' : ''} aria-label="${escHtml(scopeDict[k])}"><span>${escHtml(scopeDict[k])}</span></label>`).join('')}</div></div>`;
    const rawChart = findChartFrame();
    const diagItems = [
      [zh ? '底色' : 'Surface', root.hasAttribute('data-xxyy-basedbot-surface') ? 'yes' : 'no', root.hasAttribute('data-xxyy-basedbot-surface') ? '✓' : '—'],
      [zh ? 'K线' : 'Chart', document.querySelector('iframe[data-xxbb-chart="xxyy"]') ? 'yes' : 'no', document.querySelector('iframe[data-xxbb-chart="xxyy"]') ? '✓' : (rawChart ? '…' : '—')],
      [zh ? '看板' : 'Board', document.querySelector('[data-xxbb-dashboard]') ? 'yes' : 'no', document.querySelector('[data-xxbb-dashboard]') ? '✓' : '—'],
      [zh ? '面板' : 'Panels', document.querySelector('.footer-bar,[data-xxbb-trade-pane]') ? 'yes' : 'no', document.querySelector('.footer-bar,[data-xxbb-trade-pane]') ? '✓' : '—'],
      [zh ? '边栏' : 'Sidebar', document.querySelector('[data-xxbb-sb-dock]') ? 'yes' : 'no', document.querySelector('[data-xxbb-sb-dock]') ? '✓' : '—']
    ];

    const segHtml = (k, cur) => `
      <div class="seg" role="group" aria-label="${c.parts[k]}">
        <button type="button" data-action="part" data-part="${k}" data-val="xxyy" aria-pressed="${cur === 'xxyy'}">XXYY</button>
        <button type="button" data-action="part" data-part="${k}" data-val="native" aria-pressed="${cur === 'native'}">BasedBot</button>
      </div>`;

    const chipHtml = (opt, active = true) =>
      `<button type="button" class="chip" data-action="opt" data-opt="${opt}" aria-pressed="${Boolean(state.opts[opt])}" ${active ? '' : 'disabled'}>${c.opts[opt]}</button>`;

    const nextHtml = `
      <div class="head">
        <span class="brand">${c.brand} <span class="ver">v${version}</span></span>
        <div class="head-actions">
          <button type="button" class="ghost" data-action="lang">${c.langBtn}</button>
          <button type="button" class="ghost" data-action="close" aria-label="${c.close}">✕</button>
        </div>
      </div>
      ${showLightWarn ? `<div class="warn" role="alert"><span>${c.lightWarn}</span><button type="button" data-action="forceDark">${c.forceBtn}</button></div>` : ''}
      <div class="master" role="group" aria-label="${c.brand}">
        <button type="button" data-action="mode" data-val="xxyy" aria-pressed="${state.mode === 'xxyy'}">${c.xxyy}</button>
        <button type="button" data-action="mode" data-val="native" aria-pressed="${state.mode === 'native'}">${c.native}</button>
      </div>
      <div class="rows">
        <div class="mod">
          <div class="mod-main"><span class="mod-name">${c.parts.surface}</span>${segHtml('surface', state.parts.surface)}</div>
          <div class="chips">${chipHtml('forceDark', surfaceOn)}</div>
        </div>
        <div class="mod">
          <div class="mod-main"><span class="mod-name">${c.parts.chart}</span>${segHtml('chart', state.parts.chart)}</div>
          <div class="chips">
            ${chipHtml('chartDensity', chartOn)}
            <button type="button" class="chip" data-action="preset1m" title="${c.presetTip}" aria-pressed="false">${c.preset1m}</button>
          </div>
        </div>
        <div class="mod"><div class="mod-main"><span class="mod-name">${c.parts.dashboard}</span>${segHtml('dashboard', state.parts.dashboard)}</div></div>
        <div class="mod"><div class="mod-main"><span class="mod-name">${c.parts.panels}</span>${segHtml('panels', state.parts.panels)}</div></div>
        <div class="mod">
          <div class="mod-main"><span class="mod-name">${c.parts.sidebar}</span>${segHtml('sidebar', state.parts.sidebar)}</div>
          <div class="chips">
            ${chipHtml('sidebarCollapsed', sidebarOn)}
            ${chipHtml('sidebarNewTab', sidebarOn)}
            <button type="button" class="chip" data-action="addCol" ${sidebarOn && colCount < 3 ? '' : 'disabled'}>${c.addCol} (${colCount}/3)</button>
          </div>
          ${colWidthsHtml}
          ${colBgsHtml}
          ${colFontPresetsHtml}
          ${tokenOrderHtml}
        </div>
        <div class="mod">
          <div class="mod-main"><span class="mod-name">${c.navTitle}</span>${chipHtml('quickNav', state.mode !== 'native' && !sidebarOn)}</div>
          <div class="chips">
            ${(globalThis.xxBasedbotPrefs?.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social']).map(k => {
              const curNav = Array.isArray(state.opts.navItems) ? state.opts.navItems : [];
              const enabled = state.mode !== 'native' && !sidebarOn && Boolean(state.opts.quickNav);
              return `<button type="button" class="chip" data-action="navItem" data-nav="${k}" aria-pressed="${curNav.includes(k)}" ${enabled ? '' : 'disabled'}>${c.navItems[k] || k}</button>`;
            }).join('')}
          </div>
        </div>
        ${viewZoomHtml}
      </div>
      <div class="diag" aria-label="${c.diagTitle}">
        <span>${c.diagTitle}:</span>
        ${diagItems.map(([label, ok, mark]) => `<span class="diag-item" data-ok="${ok}">${label}<i>${mark}</i></span>`).join('')}
      </div>
      <div class="foot">
        <span>${c.hint}</span>
        <button type="button" class="ghost" data-action="reset">${c.reset}</button>
      </div>
    `;
    const changed = nextHtml !== lastPopoverHtml;
    if (changed) {
      lastPopoverHtml = nextHtml;
      popoverBox.innerHTML = nextHtml;
    }
    syncChartStateUI();
    return changed;
  }

  function positionPopover(anchor) {
    if (!popoverBox || !popoverOpen) return;
    const vw = window.innerWidth || 1440, vh = window.innerHeight || 900, margin = 8;
    const rect = anchor?.isConnected ? anchor.getBoundingClientRect?.() : null;
    const pw = 308;
    const ph = popoverBox.offsetHeight || 340;

    let left = rect ? rect.right - pw : vw - pw - 14;
    if (left < margin) left = rect ? rect.left : margin;
    left = Math.max(margin, Math.min(vw - pw - margin, left));

    let top;
    if (rect) {
      const belowSpace = vh - rect.bottom - margin;
      const aboveSpace = rect.top - margin;
      top = (belowSpace >= ph || belowSpace >= aboveSpace) ? rect.bottom + 6 : rect.top - ph - 6;
    } else {
      top = 56;
    }
    top = Math.max(margin, Math.min(vh - ph - margin, top));

    popoverBox.style.left = Math.round(left) + 'px';
    popoverBox.style.top = Math.round(top) + 'px';
  }

  function openPopover(anchor) {
    buildPopover();
    lastAnchor = anchor || triggerHost || footerHost || null;
    popoverOpen = true;
    popoverHost.style.display = 'block';
    renderPopover();
    positionPopover(lastAnchor);
    ensureTrigger();
    ensureFooter();
  }

  function closePopover() {
    if (!popoverOpen) return;
    popoverOpen = false;
    if (popoverHost) popoverHost.style.display = 'none';
    ensureTrigger();
    ensureFooter();
  }

  function togglePopover(anchor) {
    if (popoverOpen) closePopover();
    else openPopover(anchor);
  }

  function stopChartPoll() {
    if (chartPollTimer) {
      clearInterval(chartPollTimer);
      chartPollTimer = 0;
    }
  }

  function syncChartPollTimer() {
    const needed = Boolean(ready && state.allowed && state.parts.chart === 'xxyy' && !isHidden());
    if (!needed) {
      stopChartPoll();
      return;
    }
    if (!chartPollTimer) {
      chartPollTimer = setInterval(() => {
        if (isHidden()) return;
        ensureChartBar();
      }, 1500);
    }
  }

  function syncUI() {
    ensureTrigger();
    ensureFooter();
    ensureQuickNav();
    ensureChartBar();
    if (popoverOpen && renderPopover()) {
      positionPopover(lastAnchor);
    }
    syncChartPollTimer();
  }

  function watchBody() {
    if (document.body && observedBody !== document.body) {
      observedBody = document.body;
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-color-mode'] });
    }
  }

  function apply() {
    if (!ready) return;
    watchBody();
    const allowed = isBasedBotDarkPage(Boolean(state.opts.forceDark)) && !forced.matches;
    const on = allowed && state.mode !== 'native';
    state.allowed = allowed;

    attr(root, 'data-xxyy-basedbot-mode', on ? 'xxyy' : null);
    attr(root, 'data-xxyy-basedbot-lang', state.language);
    const partsList = globalThis.xxBasedbotPrefs?.parts || ['surface', 'chart', 'dashboard', 'panels', 'sidebar'];
    for (const k of partsList) {
      attr(root, 'data-xxyy-basedbot-' + k, allowed && state.parts[k] === 'xxyy' ? 'xxyy' : null);
    }
    attr(root, 'data-xxyy-basedbot-chart-density', allowed && state.parts.chart === 'xxyy' && state.opts.chartDensity ? 'on' : null);
    attr(root, 'data-xxyy-basedbot-sidebar-collapsed', allowed && state.parts.sidebar === 'xxyy' && state.opts.sidebarCollapsed ? 'on' : null);
    const vz = resolveCleanViewZoom(state.opts.viewZoom);
    const sc = resolveCleanViewZoomScopes(state.opts.viewZoomScopes);
    const uiZoom = resolveComputeUiZoom(vz);
    const zoomActive = allowed && vz > 1;
    attr(root, 'data-xxyy-basedbot-view-zoom', zoomActive ? String(vz) : null);
    attr(root, 'data-xxyy-basedbot-view-zoom-chart', zoomActive && sc.chart ? 'on' : null);
    attr(root, 'data-xxyy-basedbot-view-zoom-dashboard', zoomActive && sc.dashboard ? 'on' : null);
    attr(root, 'data-xxyy-basedbot-view-zoom-panels', zoomActive && sc.panels ? 'on' : null);
    attr(root, 'data-xxyy-basedbot-view-zoom-sidebar', zoomActive && sc.sidebar ? 'on' : null);
    attr(root, 'data-xxyy-basedbot-token-price-top', allowed && state.opts.tokenPriceTop ? 'true' : null);
    if (zoomActive) {
      const nextZoomStr = String(uiZoom);
      if (typeof root.style?.getPropertyValue !== 'function' || root.style.getPropertyValue('--xx-view-ui-zoom') !== nextZoomStr) {
        root.style?.setProperty?.('--xx-view-ui-zoom', nextZoomStr);
      }
    } else if (typeof root.style?.getPropertyValue !== 'function' || root.style.getPropertyValue('--xx-view-ui-zoom')) {
      root.style?.removeProperty?.('--xx-view-ui-zoom');
    }

    tagStructure();
    globalThis.xxBasedbotSidebarSync?.(root.hasAttribute('data-xxyy-basedbot-sidebar'), state.language, state.opts);
    syncUI();
  }

  function scheduleScan(delay = 140) {
    if (scanTimer) {
      if (delay >= 140) return;
      clearTimeout(scanTimer);
    }
    scanTimer = setTimeout(() => {
      scanTimer = 0;
      if (ready && !isHidden()) {
        tagStructure();
        globalThis.xxBasedbotSidebarSync?.(root.hasAttribute('data-xxyy-basedbot-sidebar'), state.language, state.opts);
        syncUI();
      }
    }, delay);
  }

  const bodyObserver = new MutationObserver(apply);
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode'] });
  new MutationObserver(records => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      if (!isHidden()) scheduleScan(16);
      return;
    }
    if (isHidden()) return;
    if (!Array.isArray(records) || records.length === 0 || records.some(r => !isOwnMutRecord(r))) {
      scheduleScan(root.hasAttribute('data-xxyy-basedbot-sidebar') && !document.querySelector('[data-xxbb-sb-dock]') ? 16 : 90);
    }
  }).observe(root, { subtree: true, childList: true });
  root.addEventListener?.('xxbb:spa-nav', () => {
    if (!isHidden()) scheduleScan(16);
  });

  document.addEventListener?.('pointerdown', e => {
    const path = e.composedPath?.() || [];
    if (quickNavPopHost && !path.includes(quickNavPopHost) && (!quickNavHost || !path.includes(quickNavHost))) {
      closeQuickNavPop();
    }
    if (!popoverOpen) return;
    if (
      (popoverHost && path.includes(popoverHost))
      || (triggerHost && path.includes(triggerHost))
      || (footerHost && path.includes(footerHost))
      || (chartBarHost && path.includes(chartBarHost))
    ) return;
    closePopover();
  }, true);

  document.addEventListener?.('keydown', e => {
    if (e.key === 'Escape') {
      if (quickNavPopHost) closeQuickNavPop();
      if (popoverOpen) closePopover();
      if (quickNavPopHost || popoverOpen) return;
    }
    if (e.code === 'KeyX' && e.altKey && !e.ctrlKey && !e.metaKey) {
      const editable = (e.composedPath?.() || []).some(n => n?.matches?.('input,textarea,select,[contenteditable=""],[contenteditable="true"]'));
      if (editable) return;
      e.preventDefault();
      if (e.shiftKey) {
        globalThis.xxBasedbotPrefs?.mode(state.mode === 'native' ? 'xxyy' : 'native');
      } else {
        togglePopover(triggerHost);
      }
    }
  }, true);

  window.addEventListener?.('resize', () => {
    rejectedHeader = null;
    if (popoverOpen) positionPopover(lastAnchor);
    if (quickNavPopHost) positionQuickNavPop(quickNavPopHost, quickNavPopAnchor);
    ensureTrigger();
    ensureFooter();
    ensureQuickNav();
    ensureChartBar();
  });
  window.addEventListener?.('popstate', () => { lastHref = location.href; if (!isHidden()) scheduleScan(60); });
  window.addEventListener?.('hashchange', () => { lastHref = location.href; if (!isHidden()) scheduleScan(60); });
  function markActiveTerminalSite() {
    try {
      if (!isHidden() && typeof chrome !== 'undefined' && chrome.storage?.local?.set) {
        chrome.storage.local.set({ active_terminal_site: 'basedbot', active_terminal_ts: Date.now() });
      }
    } catch {}
  }

  window.addEventListener?.('focus', markActiveTerminalSite);
  document.addEventListener?.('visibilitychange', () => {
    if (isHidden()) {
      stopChartPoll();
      clearTimeout(scanTimer);
      scanTimer = 0;
    } else if (ready) {
      markActiveTerminalSite();
      apply();
    }
  });
  window.addEventListener?.('pagehide', () => {
    stopChartPoll();
    clearTimeout(scanTimer);
    scanTimer = 0;
    chartWatchMut?.disconnect?.();
    chartWatchMut = null;
    chartFrameRef = null;
  });
  window.addEventListener?.('pageshow', () => {
    if (ready && !isHidden()) apply();
  });
  forced.addEventListener?.('change', apply);

  globalThis.xxBasedbotSync = () => apply();

  globalThis.xxBasedbotPrefs?.watch((m, l, choices, options) => {
    state.mode = m;
    state.language = l;
    state.parts = choices;
    state.opts = options || { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, ...globalThis.xxBasedbotPrefs.defaults };
    ready = true;
    apply();
  });
})();
