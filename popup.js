(() => {
  const $ = id => document.getElementById(id);
  const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform || '');
  const KEY_X = IS_MAC ? '⌥+X' : 'Alt+X';
  const KEY_SHIFT_X = IS_MAC ? '⌥+⇧+X' : 'Alt+Shift+X';
  const SITES = ['gmgn', 'debot', 'basedbot', 'ave'];
  let activeSite = 'gmgn';
  let renderedSite = '';
  let lang = /^zh\b/i.test(globalThis.navigator?.language || '') ? 'zh' : 'en';

  const states = {
    gmgn: {
      mode: 'xxyy',
      lang,
      parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', wallet: 'xxyy', sidebar: 'xxyy' },
      opts: { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...xxPrefs.defaults }
    },
    debot: {
      mode: 'xxyy',
      lang,
      parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' },
      opts: { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...(globalThis.xxDebotPrefs?.defaults || { forceDark: false, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false }), navItems: [...(globalThis.xxDebotPrefs?.defaultNavItems || ['recent', 'hold', 'fav', 'hot', 'track', 'social'])] }
    },
    basedbot: {
      mode: 'xxyy',
      lang,
      parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' },
      opts: { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...(globalThis.xxBasedbotPrefs?.defaults || { forceDark: false, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false }), navItems: [...(globalThis.xxBasedbotPrefs?.defaultNavItems || ['recent', 'hold', 'fav', 'hot', 'track', 'social'])] }
    },
    ave: {
      mode: 'xxyy',
      lang,
      parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' },
      opts: { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...(globalThis.xxAvePrefs?.defaults || { forceDark: false, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false }), navItems: [...(globalThis.xxAvePrefs?.defaultNavItems || ['recent', 'hold', 'fav', 'hot', 'track', 'social'])] }
    }
  };

  const SITE_CONFIG = {
    gmgn: {
      prefs: () => globalThis.xxPrefs,
      nativeKey: 'gmgn',
      nativeShort: 'GMGN',
      partChips: {
        surface: ['forceDark'],
        chart: ['chartMarks', 'chartDensity', 'chartWatermark'],
        wallet: ['walletCompact'],
        sidebar: ['sidebarCollapsed', 'sidebarNewTab', 'trackToken24h', 'headerToken24h']
      },
      copy: {
        zh: {
          xxyy: 'XXYY 外观',
          nativeLong: 'GMGN 原版',
          parts: { surface: '全局底色', chart: 'K 线图表', dashboard: 'K 线下方看板', wallet: '悬浮钱包监控', sidebar: '左侧监控边栏' },
          opts: {
            forceDark: '强制深色',
            chartMarks: '买卖标签',
            chartDensity: '自动宽距',
            chartWatermark: '去水印',
            walletCompact: '精简头部',
            sidebarCollapsed: '收起边栏',
            sidebarNewTab: '新标签打开',
            trackToken24h: '追踪 24h 涨跌',
            headerToken24h: '代币栏 24h 涨跌'
          },
          detailMixed: '已按板块分别设置。',
          detailNative: '当前使用 GMGN 原生界面。',
          detailXxyy: '已选 XXYY 外观（在 GMGN 深色模式下生效）。',
          tip: `提示：在 GMGN 顶栏点击 XXYY 或按 ${KEY_X} 可直接调出页内设置面板（${KEY_SHIFT_X} 一键切换）。`
        },
        en: {
          xxyy: 'XXYY',
          nativeLong: 'GMGN original',
          parts: { surface: 'Global surface', chart: 'Chart', dashboard: 'Below chart', wallet: 'Wallet monitor', sidebar: 'Left sidebar' },
          opts: {
            forceDark: 'Force dark',
            chartMarks: 'Trade marks',
            chartDensity: 'Auto spacing',
            chartWatermark: 'No watermark',
            walletCompact: 'Compact header',
            sidebarCollapsed: 'Collapsed',
            sidebarNewTab: 'New tab',
            trackToken24h: 'Track 24h %',
            headerToken24h: 'Header 24h %'
          },
          detailMixed: 'Custom appearance by panel.',
          detailNative: 'GMGN’s native interface is active.',
          detailXxyy: 'XXYY appearance active in GMGN dark mode.',
          tip: `Tip: Click XXYY in GMGN topbar or press ${KEY_X} in page (${KEY_SHIFT_X} toggles mode).`
        }
      }
    },
    debot: {
      prefs: () => globalThis.xxDebotPrefs,
      nativeKey: 'native',
      nativeShort: 'DeBot',
      partChips: {
        surface: ['forceDark'],
        chart: ['chartDensity'],
        sidebar: ['sidebarCollapsed', 'sidebarNewTab', 'trackToken24h', 'headerToken24h']
      },
      copy: {
        zh: {
          xxyy: 'XXYY 外观',
          nativeLong: 'DeBot 原版',
          parts: { surface: '全局底色', chart: 'K 线图表', dashboard: '下方活动看板', panels: '交易与悬浮面板', sidebar: '左侧监控边栏' },
          opts: {
            forceDark: '强制深色',
            chartDensity: '自动宽距',
            quickNav: '快捷导航',
            sidebarCollapsed: '收起边栏',
            sidebarNewTab: '新标签打开',
            trackToken24h: '追踪 24h 涨跌',
            headerToken24h: '代币栏 24h 涨跌'
          },
          navTitle: '快捷导航栏',
          navItems: { recent: '最近', hold: '持有', fav: '自选', hot: '热门', track: '追踪', social: '社媒', ai: 'AI' },
          detailMixed: '已按板块分别设置。',
          detailNative: '当前使用 DeBot 原生界面。',
          detailXxyy: '已选 XXYY 外观（在 DeBot 深色模式下生效）。',
          tip: `提示：在 DeBot 顶栏点击 XXYY 或按 ${KEY_X} 可调出页内设置面板（${KEY_SHIFT_X} 一键切换）。`
        },
        en: {
          xxyy: 'XXYY',
          nativeLong: 'DeBot original',
          parts: { surface: 'Global surface', chart: 'Chart', dashboard: 'Below chart', panels: 'Trade & panels', sidebar: 'Left sidebar' },
          opts: {
            forceDark: 'Force dark',
            chartDensity: 'Auto spacing',
            quickNav: 'Quick nav',
            sidebarCollapsed: 'Collapsed',
            sidebarNewTab: 'New tab',
            trackToken24h: 'Track 24h %',
            headerToken24h: 'Header 24h %'
          },
          navTitle: 'Quick navigation',
          navItems: { recent: 'Recent', hold: 'Hold', fav: 'Watch', hot: 'Hot', track: 'Track', social: 'Social', ai: 'AI' },
          detailMixed: 'Custom appearance by panel.',
          detailNative: 'DeBot’s native interface is active.',
          detailXxyy: 'XXYY appearance active in DeBot dark mode.',
          tip: `Tip: Click XXYY in DeBot topbar or press ${KEY_X} in page (${KEY_SHIFT_X} toggles mode).`
        }
      }
    },
    basedbot: {
      prefs: () => globalThis.xxBasedbotPrefs,
      nativeKey: 'native',
      nativeShort: 'BasedBot',
      partChips: {
        surface: ['forceDark'],
        chart: ['chartDensity'],
        sidebar: ['sidebarCollapsed', 'sidebarNewTab', 'trackToken24h', 'headerToken24h']
      },
      copy: {
        zh: {
          xxyy: 'XXYY 外观',
          nativeLong: 'BasedBot 原版',
          parts: { surface: '全局底色', chart: 'K 线图表', dashboard: '下方活动看板', panels: '交易与悬浮面板', sidebar: '左侧监控边栏' },
          opts: {
            forceDark: '强制深色',
            chartDensity: '自动宽距',
            quickNav: '快捷导航',
            sidebarCollapsed: '收起边栏',
            sidebarNewTab: '新标签打开',
            trackToken24h: '追踪 24h 涨跌',
            headerToken24h: '代币栏 24h 涨跌'
          },
          navTitle: '快捷导航栏',
          navItems: { recent: '最近', hold: '持有', fav: '自选', hot: '热门', track: '追踪', social: '社媒' },
          detailMixed: '已按板块分别设置。',
          detailNative: '当前使用 BasedBot 原生界面。',
          detailXxyy: '已选 XXYY 外观（在 BasedBot 深色模式下生效）。',
          tip: `提示：在 BasedBot 顶栏点击 XXYY 或按 ${KEY_X} 可调出页内设置面板（${KEY_SHIFT_X} 一键切换）。`
        },
        en: {
          xxyy: 'XXYY',
          nativeLong: 'BasedBot original',
          parts: { surface: 'Global surface', chart: 'Chart', dashboard: 'Below chart', panels: 'Trade & panels', sidebar: 'Left sidebar' },
          opts: {
            forceDark: 'Force dark',
            chartDensity: 'Auto spacing',
            quickNav: 'Quick nav',
            sidebarCollapsed: 'Collapsed',
            sidebarNewTab: 'New tab',
            trackToken24h: 'Track 24h %',
            headerToken24h: 'Header 24h %'
          },
          navTitle: 'Quick navigation',
          navItems: { recent: 'Recent', hold: 'Hold', fav: 'Watch', hot: 'Hot', track: 'Track', social: 'Social' },
          detailMixed: 'Custom appearance by panel.',
          detailNative: 'BasedBot’s native interface is active.',
          detailXxyy: 'XXYY appearance active in BasedBot dark mode.',
          tip: `Tip: Click XXYY in BasedBot topbar or press ${KEY_X} in page (${KEY_SHIFT_X} toggles mode).`
        }
      }
    },
    ave: {
      prefs: () => globalThis.xxAvePrefs,
      nativeKey: 'native',
      nativeShort: 'Ave',
      partChips: {
        surface: ['forceDark'],
        chart: ['chartDensity'],
        sidebar: ['sidebarCollapsed', 'sidebarNewTab', 'trackToken24h', 'headerToken24h']
      },
      copy: {
        zh: {
          xxyy: 'XXYY 外观',
          nativeLong: 'Ave 原版',
          parts: { surface: '全局底色', chart: 'K 线图表', dashboard: '下方活动看板', panels: '交易与悬浮面板', sidebar: '左侧监控边栏' },
          opts: {
            forceDark: '强制深色',
            chartDensity: '自动宽距',
            quickNav: '快捷导航',
            sidebarCollapsed: '收起边栏',
            sidebarNewTab: '新标签打开',
            trackToken24h: '追踪 24h 涨跌',
            headerToken24h: '代币栏 24h 涨跌'
          },
          navTitle: '快捷导航栏',
          navItems: { recent: '最近', hold: '持有', fav: '自选', hot: '热门', track: '追踪', social: '社媒', ai: 'AI' },
          detailMixed: '已按板块分别设置。',
          detailNative: '当前使用 Ave 原生界面。',
          detailXxyy: '已选 XXYY 外观（在 Ave 深色模式下生效）。',
          tip: `提示：在 Ave 顶栏点击 XXYY 或按 ${KEY_X} 可调出页内设置面板（${KEY_SHIFT_X} 一键切换）。`
        },
        en: {
          xxyy: 'XXYY',
          nativeLong: 'Ave original',
          parts: { surface: 'Global surface', chart: 'Chart', dashboard: 'Below chart', panels: 'Trade & panels', sidebar: 'Left sidebar' },
          opts: {
            forceDark: 'Force dark',
            chartDensity: 'Auto spacing',
            quickNav: 'Quick nav',
            sidebarCollapsed: 'Collapsed',
            sidebarNewTab: 'New tab',
            trackToken24h: 'Track 24h %',
            headerToken24h: 'Header 24h %'
          },
          navTitle: 'Quick navigation',
          navItems: { recent: 'Recent', hold: 'Hold', fav: 'Watch', hot: 'Hot', track: 'Track', social: 'Social', ai: 'AI' },
          detailMixed: 'Custom appearance by panel.',
          detailNative: 'Ave’s native interface is active.',
          detailXxyy: 'XXYY appearance active in Ave dark mode.',
          tip: `Tip: Click XXYY in Ave topbar or press ${KEY_X} in page (${KEY_SHIFT_X} toggles mode).`
        }
      }
    }
  };

  const DEFAULT_COL_WIDTH = 288;
  const MIN_COL_WIDTH = 200;
  const MAX_COL_WIDTH = 620;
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
    zh: { monitor: '监控', track: '追踪', fav: '收藏', twitter: '推特', trending: '热门', recent: '最近' },
    en: { monitor: 'Monitor', track: 'Track', fav: 'Watch', twitter: 'Twitter', trending: 'Hot', recent: 'Recent' }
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

  let groups = {};
  let chipBtns = {};
  let navLabelEl = null;
  let quickNavBtn = null;
  let navItemBtns = {};
  let colWidthsEl = null;
  let colWidthRows = [];
  let colBgsEl = null;
  let colBgRows = [];
  let colFontPresetsEl = null;
  let colFontPresetRows = [];
  let tokenOrderEl = null;
  let tokenOrderLabelEl = null;
  let tokenOrderCtrlEl = null;
  let tokenOrderBtns = {};
  let viewZoomEl = null;
  let viewZoomTitleEl = null;
  let viewZoomValEl = null;
  let viewZoomResetEl = null;
  let viewZoomRangeEl = null;
  let viewZoomPresetsEl = null;
  let viewZoomPresetBtns = {};
  let viewZoomScopesEl = null;
  let viewZoomScopeLabels = {};
  let viewZoomScopeInputs = {};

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

  function resolveCleanViewZoom(site, raw) {
    const prefs = SITE_CONFIG[site]?.prefs?.();
    return typeof prefs?.cleanViewZoom === 'function' ? prefs.cleanViewZoom(raw) : localCleanViewZoom(raw);
  }

  function resolveCleanViewZoomScopes(site, raw) {
    const prefs = SITE_CONFIG[site]?.prefs?.();
    return typeof prefs?.cleanViewZoomScopes === 'function' ? prefs.cleanViewZoomScopes(raw) : localCleanViewZoomScopes(raw);
  }

  function resolveComputeUiZoom(site, rawZoom) {
    const prefs = SITE_CONFIG[site]?.prefs?.();
    return typeof prefs?.computeUiZoom === 'function' ? prefs.computeUiZoom(rawZoom) : localComputeUiZoom(rawZoom);
  }

  function formatViewZoomVal(site, vz, zh) {
    const z = resolveCleanViewZoom(site, vz);
    const zText = z.toFixed(1) + 'x';
    if (z <= 1) return zText + (zh ? ' · 原生' : ' · Native');
    const pct = Math.round(resolveComputeUiZoom(site, z) * 100);
    return zText + (zh ? ` · 列表 ${pct}%` : ` · UI ${pct}%`);
  }

  function commitViewZoom(site, rawZoom) {
    const prefs = SITE_CONFIG[site]?.prefs?.();
    const vz = resolveCleanViewZoom(site, rawZoom);
    if (states[site]) {
      states[site].opts = { ...(states[site].opts || {}), viewZoom: vz };
    }
    if (!prefs) return;
    if (typeof prefs.setViewZoom === 'function') return prefs.setViewZoom(vz);
    if (typeof prefs.opt === 'function') return prefs.opt('viewZoom', vz);
  }

  function commitViewZoomScope(site, scopeKey, enabled) {
    if (!VIEW_ZOOM_SCOPE_KEYS.includes(scopeKey)) return;
    const prefs = SITE_CONFIG[site]?.prefs?.();
    const curScopes = resolveCleanViewZoomScopes(site, states[site]?.opts?.viewZoomScopes);
    const nextScopes = { ...curScopes, [scopeKey]: Boolean(enabled) };
    if (states[site]) {
      states[site].opts = { ...(states[site].opts || {}), viewZoomScopes: nextScopes };
    }
    if (!prefs) return;
    if (typeof prefs.setViewZoomScope === 'function') return prefs.setViewZoomScope(scopeKey, Boolean(enabled));
    if (typeof prefs.setViewZoomScopes === 'function') return prefs.setViewZoomScopes(nextScopes);
  }

  function commitTokenPriceTop(site, rawVal) {
    const val = Boolean(rawVal);
    const prefs = SITE_CONFIG[site]?.prefs?.();
    if (states[site]) {
      states[site].opts = { ...(states[site].opts || {}), tokenPriceTop: val };
    }
    if (!prefs) return;
    if (typeof prefs.setTokenPriceTop === 'function') return prefs.setTokenPriceTop(val);
    if (typeof prefs.opt === 'function') return prefs.opt('tokenPriceTop', val);
  }

  function cleanColBg(raw) {
    if (typeof raw !== 'string') return '';
    const v = raw.trim();
    return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '';
  }

  function clampColWidth(raw, fallback = DEFAULT_COL_WIDTH) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return fallback;
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(MIN_COL_WIDTH, Math.min(MAX_COL_WIDTH, n));
  }

  function getSiteCols(site) {
    const raw = states[site]?.opts?.sidebarCols;
    if (!Array.isArray(raw) || !raw.length) {
      return [{ id: 'c1', active: 'monitor', width: DEFAULT_COL_WIDTH, bg: '', fonts: {} }];
    }
    return raw.slice(0, 3);
  }

  function patchSiteColOpts(site, colId, patch) {
    const nextCols = getSiteCols(site).map((c, idx) => {
      const id = (typeof c?.id === 'string' && c.id) ? c.id : ('c' + (idx + 1));
      return id === colId ? { ...c, id, ...patch } : c;
    });
    if (states[site]) {
      states[site].opts = { ...(states[site].opts || {}), sidebarCols: nextCols };
    }
    return nextCols;
  }

  function commitColWidth(site, colId, rawWidth) {
    const prefs = SITE_CONFIG[site]?.prefs?.();
    if (!prefs) return;
    const w = clampColWidth(rawWidth, prefs.DEFAULT_COL_WIDTH || DEFAULT_COL_WIDTH);
    const nextCols = patchSiteColOpts(site, colId, { width: w });
    if (typeof prefs.setColWidth === 'function') {
      return prefs.setColWidth(colId, w);
    }
    if (typeof prefs.setCols === 'function') {
      return prefs.setCols(nextCols);
    }
    if (typeof prefs.updateCol === 'function') {
      return prefs.updateCol(colId, { width: w });
    }
  }

  function commitColBg(site, colId, rawBg) {
    const prefs = SITE_CONFIG[site]?.prefs?.();
    if (!prefs) return;
    const bg = cleanColBg(rawBg);
    const nextCols = patchSiteColOpts(site, colId, { bg });
    if (typeof prefs.setColBg === 'function') {
      return prefs.setColBg(colId, bg);
    }
    if (typeof prefs.updateCol === 'function') {
      return prefs.updateCol(colId, { bg });
    }
    if (typeof prefs.setCols === 'function') {
      return prefs.setCols(nextCols);
    }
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

  function resolveColFontPreset(site, col) {
    const prefs = SITE_CONFIG[site]?.prefs?.();
    return prefs?.getColFontPreset?.(col) ?? localDetectColFontPreset(col);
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

  function commitColFontPreset(site, colId, rawPreset) {
    const prefs = SITE_CONFIG[site]?.prefs?.();
    if (!prefs) return;
    const key = String(rawPreset || '').trim().toLowerCase();
    const fonts = buildColPresetFonts(key);
    if (!fonts) return;
    const nextCols = patchSiteColOpts(site, colId, { fonts });
    if (typeof prefs.applyColFontPreset === 'function') {
      return prefs.applyColFontPreset(colId, key);
    }
    if (typeof prefs.updateCol === 'function') {
      return prefs.updateCol(colId, { fonts });
    }
    if (typeof prefs.setCols === 'function') {
      return prefs.setCols(nextCols);
    }
  }

  function bindEv(el, ev, fn) {
    el['on' + ev] = fn;
    if (typeof el.addEventListener === 'function' && !el.ownerDocument) {
      el.addEventListener(ev, fn);
    }
  }

  function toggleSiteNavItem(site, key) {
    const prefs = SITE_CONFIG[site]?.prefs?.();
    if (!prefs?.setNavItems) return;
    const pool = prefs.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social'];
    const cur = Array.isArray(states[site]?.opts?.navItems) ? states[site].opts.navItems : pool;
    let next;
    if (cur.includes(key)) {
      if (cur.length <= 1) return;
      next = cur.filter(k => k !== key);
    } else {
      const set = new Set([...cur, key]);
      next = pool.filter(k => set.has(k));
    }
    prefs.setNavItems(next);
  }

  function buildModules(site) {
    const cfg = SITE_CONFIG[site];
    const prefs = cfg.prefs();
    const container = $('modules');
    container.textContent = '';
    groups = {};
    chipBtns = {};
    navLabelEl = null;
    quickNavBtn = null;
    navItemBtns = {};
    colWidthsEl = null;
    colWidthRows = [];
    colBgsEl = null;
    colBgRows = [];
    colFontPresetsEl = null;
    colFontPresetRows = [];
    tokenOrderEl = null;
    tokenOrderLabelEl = null;
    tokenOrderCtrlEl = null;
    tokenOrderBtns = {};
    viewZoomEl = null;
    viewZoomTitleEl = null;
    viewZoomValEl = null;
    viewZoomResetEl = null;
    viewZoomRangeEl = null;
    viewZoomPresetsEl = null;
    viewZoomPresetBtns = {};
    viewZoomScopesEl = null;
    viewZoomScopeLabels = {};
    viewZoomScopeInputs = {};
    if (!prefs) return;

    for (const key of prefs.parts) {
      const block = document.createElement('div');
      block.className = 'panel-block';

      const row = document.createElement('div');
      row.className = 'panel-row';
      const label = document.createElement('span');
      label.id = 'part-' + site + '-' + key;
      const group = document.createElement('div');
      group.className = 'choices';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-labelledby', label.id);
      for (const [val, text] of [['xxyy', 'XXYY'], [cfg.nativeKey, cfg.nativeShort]]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.disabled = true;
        b.dataset.part = key;
        b.dataset.value = val;
        b.textContent = text;
        b.onclick = () => prefs.part(key, val);
        group.append(b);
      }
      row.append(label, group);
      block.append(row);

      const optList = cfg.partChips[key];
      if (optList?.length) {
        const chips = document.createElement('div');
        chips.className = 'chips';
        for (const optKey of optList) {
          const cb = document.createElement('button');
          cb.type = 'button';
          cb.className = 'chip';
          cb.dataset.opt = optKey;
          cb.setAttribute('aria-pressed', 'false');
          cb.onclick = () => {
            const nextVal = !states[site].opts[optKey];
            states[site].opts = { ...(states[site].opts || {}), [optKey]: nextVal };
            cb.setAttribute('aria-pressed', String(nextVal));
            return prefs.opt(optKey, nextVal);
          };
          chips.append(cb);
          chipBtns[optKey] = { btn: cb, parentPart: key };
        }
        if (key === 'sidebar') {
          const addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.className = 'chip';
          addBtn.id = 'addCol';
          addBtn.onclick = () => (site === 'gmgn' ? prefs.addCol('twitter') : prefs.addCol());
          chips.append(addBtn);
        }
        block.append(chips);
      }
      if (key === 'sidebar') {
        colWidthsEl = document.createElement('div');
        colWidthsEl.className = 'col-widths';
        colWidthsEl.dataset.part = 'col-widths';
        colWidthsEl.setAttribute('data-part', 'col-widths');
        block.append(colWidthsEl);

        colBgsEl = document.createElement('div');
        colBgsEl.className = 'col-bgs';
        colBgsEl.dataset.part = 'col-bgs';
        colBgsEl.setAttribute('data-part', 'col-bgs');
        block.append(colBgsEl);

        colFontPresetsEl = document.createElement('div');
        colFontPresetsEl.className = 'col-font-presets';
        colFontPresetsEl.dataset.part = 'col-font-presets';
        colFontPresetsEl.setAttribute('data-part', 'col-font-presets');
        block.append(colFontPresetsEl);

        tokenOrderEl = document.createElement('div');
        tokenOrderEl.className = 'token-order';
        tokenOrderEl.dataset.part = 'token-metric-order';
        tokenOrderEl.setAttribute('data-part', 'token-metric-order');
        tokenOrderLabelEl = document.createElement('span');
        tokenOrderLabelEl.className = 'token-order-label';
        tokenOrderCtrlEl = document.createElement('div');
        tokenOrderCtrlEl.className = 'token-order-ctrl';
        tokenOrderCtrlEl.setAttribute('role', 'group');
        for (const val of [false, true]) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'token-order-btn';
          btn.dataset.tokenPriceTop = String(val);
          btn.setAttribute('data-token-price-top', String(val));
          btn.setAttribute('aria-pressed', 'false');
          bindEv(btn, 'click', () => {
            if (tokenOrderEl?.dataset?.disabled === 'true') return;
            applyTokenOrderVisuals(val, false);
            return commitTokenPriceTop(site, val);
          });
          tokenOrderCtrlEl.append(btn);
          tokenOrderBtns[String(val)] = btn;
        }
        tokenOrderEl.append(tokenOrderLabelEl, tokenOrderCtrlEl);
        block.append(tokenOrderEl);
      }

      container.append(block);
      groups[key] = [label, group];
    }

    viewZoomEl = document.createElement('div');
    viewZoomEl.className = 'panel-block view-zoom-block';
    viewZoomEl.dataset.part = 'view-zoom';
    viewZoomEl.setAttribute('data-part', 'view-zoom');

    const vzHead = document.createElement('div');
    vzHead.className = 'view-zoom-head';
    viewZoomTitleEl = document.createElement('span');
    viewZoomTitleEl.className = 'view-zoom-title';
    const vzMeta = document.createElement('div');
    vzMeta.className = 'view-zoom-meta';
    viewZoomValEl = document.createElement('span');
    viewZoomValEl.className = 'view-zoom-val';
    viewZoomValEl.dataset.viewZoomVal = 'true';
    viewZoomValEl.setAttribute('data-view-zoom-val', 'true');
    viewZoomResetEl = document.createElement('button');
    viewZoomResetEl.type = 'button';
    viewZoomResetEl.className = 'view-zoom-reset';
    viewZoomResetEl.dataset.viewZoomReset = 'true';
    viewZoomResetEl.setAttribute('data-view-zoom-reset', 'true');
    viewZoomResetEl.textContent = '↺';
    vzMeta.append(viewZoomValEl, viewZoomResetEl);
    vzHead.append(viewZoomTitleEl, vzMeta);

    viewZoomRangeEl = document.createElement('input');
    viewZoomRangeEl.type = 'range';
    viewZoomRangeEl.className = 'view-zoom-range';
    viewZoomRangeEl.min = String(VIEW_ZOOM_MIN);
    viewZoomRangeEl.max = String(VIEW_ZOOM_MAX);
    viewZoomRangeEl.step = '0.5';
    viewZoomRangeEl.setAttribute('min', String(VIEW_ZOOM_MIN));
    viewZoomRangeEl.setAttribute('max', String(VIEW_ZOOM_MAX));
    viewZoomRangeEl.setAttribute('step', '0.5');
    viewZoomRangeEl.dataset.viewZoomRange = 'true';
    viewZoomRangeEl.setAttribute('data-view-zoom-range', 'true');

    const syncZoomFromRange = () => {
      const vz = resolveCleanViewZoom(site, viewZoomRangeEl.value);
      applyViewZoomVisuals(site, vz, lang === 'zh', viewZoomRangeEl);
      return commitViewZoom(site, vz);
    };
    bindEv(viewZoomRangeEl, 'input', syncZoomFromRange);
    bindEv(viewZoomRangeEl, 'change', syncZoomFromRange);
    bindEv(viewZoomRangeEl, 'dblclick', () => {
      viewZoomRangeEl.value = String(VIEW_ZOOM_DEFAULT);
      applyViewZoomVisuals(site, VIEW_ZOOM_DEFAULT, lang === 'zh');
      return commitViewZoom(site, VIEW_ZOOM_DEFAULT);
    });
    bindEv(viewZoomResetEl, 'click', () => {
      viewZoomRangeEl.value = String(VIEW_ZOOM_DEFAULT);
      applyViewZoomVisuals(site, VIEW_ZOOM_DEFAULT, lang === 'zh');
      return commitViewZoom(site, VIEW_ZOOM_DEFAULT);
    });

    viewZoomPresetsEl = document.createElement('div');
    viewZoomPresetsEl.className = 'view-zoom-presets';
    viewZoomPresetsEl.dataset.part = 'view-zoom-presets';
    viewZoomPresetsEl.setAttribute('data-part', 'view-zoom-presets');
    viewZoomPresetsEl.setAttribute('role', 'group');
    for (const presetVal of VIEW_ZOOM_PRESETS) {
      const pb = document.createElement('button');
      pb.type = 'button';
      pb.className = 'view-zoom-preset';
      pb.dataset.viewZoomPreset = String(presetVal);
      pb.setAttribute('data-view-zoom-preset', String(presetVal));
      pb.setAttribute('aria-pressed', 'false');
      pb.textContent = `${presetVal}x`;
      bindEv(pb, 'click', () => {
        viewZoomRangeEl.value = String(presetVal);
        applyViewZoomVisuals(site, presetVal, lang === 'zh');
        return commitViewZoom(site, presetVal);
      });
      viewZoomPresetsEl.append(pb);
      viewZoomPresetBtns[presetVal] = pb;
    }

    viewZoomScopesEl = document.createElement('div');
    viewZoomScopesEl.className = 'view-zoom-scopes';
    viewZoomScopesEl.dataset.part = 'view-zoom-scopes';
    viewZoomScopesEl.setAttribute('data-part', 'view-zoom-scopes');
    viewZoomScopesEl.setAttribute('role', 'group');
    for (const sk of VIEW_ZOOM_SCOPE_KEYS) {
      const lbl = document.createElement('label');
      lbl.className = 'view-zoom-scope';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.dataset.viewZoomScope = sk;
      cb.setAttribute('data-view-zoom-scope', sk);
      bindEv(cb, 'change', () => commitViewZoomScope(site, sk, Boolean(cb.checked)));
      const txt = document.createElement('span');
      lbl.append(cb, txt);
      viewZoomScopesEl.append(lbl);
      viewZoomScopeInputs[sk] = cb;
      viewZoomScopeLabels[sk] = txt;
    }

    viewZoomEl.append(vzHead, viewZoomRangeEl, viewZoomPresetsEl, viewZoomScopesEl);
    container.append(viewZoomEl);

    if (site === 'debot' || site === 'basedbot' || site === 'ave') {
      const navBlock = document.createElement('div');
      navBlock.className = 'panel-block';
      const navRow = document.createElement('div');
      navRow.className = 'panel-row';
      navLabelEl = document.createElement('span');
      quickNavBtn = document.createElement('button');
      quickNavBtn.type = 'button';
      quickNavBtn.className = 'chip';
      quickNavBtn.setAttribute('aria-pressed', 'false');
      quickNavBtn.onclick = () => prefs.opt('quickNav', !states[site].opts.quickNav);
      navRow.append(navLabelEl, quickNavBtn);
      navBlock.append(navRow);

      const navChips = document.createElement('div');
      navChips.className = 'chips';
      for (const navKey of prefs.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social']) {
        const nb = document.createElement('button');
        nb.type = 'button';
        nb.className = 'chip';
        nb.dataset.nav = navKey;
        nb.setAttribute('aria-pressed', 'false');
        nb.onclick = () => toggleSiteNavItem(site, navKey);
        navChips.append(nb);
        navItemBtns[navKey] = nb;
      }
      navBlock.append(navChips);
      container.append(navBlock);
    }

    renderedSite = site;
  }

  function siteTone(site) {
    const cfg = SITE_CONFIG[site];
    const mode = states[site].mode;
    if (mode === cfg.nativeKey) return 'off';
    if (mode === 'mixed') return 'warn';
    return 'on';
  }

  function render() {
    if (renderedSite !== activeSite) buildModules(activeSite);
    const cfg = SITE_CONFIG[activeSite];
    const st = states[activeSite];
    const zh = lang === 'zh';
    const c = cfg.copy[zh ? 'zh' : 'en'];

    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    $('site-switch').setAttribute('aria-label', zh ? '目标站点' : 'Target site');
    for (const s of SITES) {
      const tab = $('site-' + s);
      if (!tab) continue;
      tab.setAttribute('aria-selected', String(s === activeSite));
      tab.dataset.tone = siteTone(s);
    }

    $('language').textContent = zh ? 'English' : '中文';
    $('label').textContent = zh ? '全部板块' : 'All panels';
    $('xxyy').textContent = c.xxyy;
    $('original').textContent = c.nativeLong;

    $('xxyy').disabled = false;
    $('original').disabled = false;
    $('xxyy').setAttribute('aria-pressed', String(st.mode === 'xxyy'));
    $('original').setAttribute('aria-pressed', String(st.mode === cfg.nativeKey));

    for (const [k, [label, g]] of Object.entries(groups)) {
      label.textContent = c.parts[k];
      for (const b of g.children) {
        b.disabled = false;
        b.setAttribute('aria-pressed', String(b.dataset.value === st.parts[k]));
      }
    }

    for (const [optKey, { btn, parentPart }] of Object.entries(chipBtns)) {
      btn.textContent = c.opts[optKey];
      btn.disabled = optKey === 'headerToken24h'
        ? (st.mode === cfg.nativeKey)
        : (st.parts[parentPart] !== 'xxyy');
      btn.setAttribute('aria-pressed', String(Boolean(st.opts[optKey])));
    }

    if ((activeSite === 'debot' || activeSite === 'basedbot' || activeSite === 'ave') && navLabelEl && quickNavBtn) {
      const notNative = st.mode !== cfg.nativeKey;
      const sidebarOn = st.parts.sidebar === 'xxyy';
      const qnOn = Boolean(st.opts.quickNav) && !sidebarOn;
      const curNav = Array.isArray(st.opts.navItems) ? st.opts.navItems : [];
      navLabelEl.textContent = c.navTitle;
      quickNavBtn.textContent = c.opts.quickNav;
      quickNavBtn.disabled = !notNative || sidebarOn;
      quickNavBtn.setAttribute('aria-pressed', String(qnOn));
      for (const [navKey, nb] of Object.entries(navItemBtns)) {
        nb.textContent = c.navItems[navKey] || navKey;
        nb.disabled = !notNative || !qnOn;
        nb.setAttribute('aria-pressed', String(curNav.includes(navKey)));
      }
    }

    const addBtn = $('addCol');
    if (addBtn) {
      const colCount = Array.isArray(st.opts.sidebarCols) ? st.opts.sidebarCols.length : 1;
      addBtn.textContent = (zh ? '+ 新增分栏' : '+ Add column') + ` (${colCount}/3)`;
      addBtn.disabled = st.parts.sidebar !== 'xxyy' || colCount >= 3;
    }

    renderColWidths(activeSite, st, zh);
    renderColBgs(activeSite, st, zh);
    renderColFontPresets(activeSite, st, zh);
    renderTokenMetricOrder(activeSite, st, zh);
    renderViewZoom(activeSite, st, zh);

    $('modules').setAttribute('aria-label', zh ? '分板块外观' : 'Panel appearance');
    $('detail').textContent = st.mode === 'mixed'
      ? c.detailMixed
      : st.mode === cfg.nativeKey
        ? c.detailNative
        : c.detailXxyy;
    $('tip').textContent = c.tip;
    $('reset').textContent = zh ? '恢复默认' : 'Reset';
  }

  function renderColWidths(site, st, zh) {
    if (!colWidthsEl) return;
    const cols = getSiteCols(site);
    const disabled = st.parts.sidebar !== 'xxyy';
    colWidthsEl.dataset.disabled = String(disabled);
    colWidthsEl.setAttribute('data-disabled', String(disabled));

    const ids = cols.map((c, idx) => ((typeof c?.id === 'string' && c.id) ? c.id : ('c' + (idx + 1))));
    const sameShape = colWidthRows.length === ids.length && colWidthRows.every((r, i) => r.id === ids[i]);
    if (!sameShape) {
      colWidthsEl.textContent = '';
      colWidthRows = [];
      for (let i = 0; i < cols.length; i++) {
        const colId = ids[i];
        const rowEl = document.createElement('div');
        rowEl.className = 'col-width-row';
        rowEl.dataset.colId = colId;
        rowEl.setAttribute('data-col-id', colId);

        const labelEl = document.createElement('span');
        labelEl.className = 'col-width-label';

        const ctrlEl = document.createElement('div');
        ctrlEl.className = 'col-width-ctrl';

        const rangeEl = document.createElement('input');
        rangeEl.type = 'range';
        rangeEl.className = 'col-width-range';
        rangeEl.min = String(MIN_COL_WIDTH);
        rangeEl.max = String(MAX_COL_WIDTH);
        rangeEl.step = '4';
        rangeEl.setAttribute('min', String(MIN_COL_WIDTH));
        rangeEl.setAttribute('max', String(MAX_COL_WIDTH));
        rangeEl.setAttribute('step', '4');
        rangeEl.dataset.colWidthRange = colId;
        rangeEl.setAttribute('data-col-width-range', colId);

        const numEl = document.createElement('input');
        numEl.type = 'number';
        numEl.className = 'col-width-num';
        numEl.min = String(MIN_COL_WIDTH);
        numEl.max = String(MAX_COL_WIDTH);
        numEl.step = '4';
        numEl.setAttribute('min', String(MIN_COL_WIDTH));
        numEl.setAttribute('max', String(MAX_COL_WIDTH));
        numEl.setAttribute('step', '4');
        numEl.dataset.colWidthNum = colId;
        numEl.setAttribute('data-col-width-num', colId);

        const unitEl = document.createElement('span');
        unitEl.className = 'col-width-unit';
        unitEl.textContent = 'px';

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'col-width-reset';
        resetBtn.dataset.colWidthReset = colId;
        resetBtn.setAttribute('data-col-width-reset', colId);
        resetBtn.textContent = '↺';

        const syncFromRange = () => {
          const w = clampColWidth(rangeEl.value);
          numEl.value = String(w);
          return commitColWidth(site, colId, w);
        };
        bindEv(rangeEl, 'input', syncFromRange);
        bindEv(rangeEl, 'change', syncFromRange);
        bindEv(rangeEl, 'dblclick', () => {
          rangeEl.value = String(DEFAULT_COL_WIDTH);
          numEl.value = String(DEFAULT_COL_WIDTH);
          return commitColWidth(site, colId, DEFAULT_COL_WIDTH);
        });

        const commitNum = () => {
          const raw = numEl.value;
          if (raw === '' || raw === null || raw === undefined) {
            const cur = getSiteCols(site).find((c, idx) => ((typeof c?.id === 'string' && c.id) ? c.id : ('c' + (idx + 1))) === colId);
            const curW = clampColWidth(cur?.width);
            numEl.value = String(curW);
            rangeEl.value = String(curW);
            return;
          }
          const w = clampColWidth(raw);
          numEl.value = String(w);
          rangeEl.value = String(w);
          return commitColWidth(site, colId, w);
        };
        bindEv(numEl, 'change', commitNum);
        bindEv(numEl, 'blur', commitNum);
        bindEv(numEl, 'keydown', e => {
          if (e?.key === 'Enter') {
            e.preventDefault?.();
            return commitNum();
          }
        });

        bindEv(resetBtn, 'click', () => {
          rangeEl.value = String(DEFAULT_COL_WIDTH);
          numEl.value = String(DEFAULT_COL_WIDTH);
          return commitColWidth(site, colId, DEFAULT_COL_WIDTH);
        });

        ctrlEl.append(rangeEl, numEl, unitEl, resetBtn);
        rowEl.append(labelEl, ctrlEl);
        colWidthsEl.append(rowEl);
        colWidthRows.push({ id: colId, rowEl, labelEl, rangeEl, numEl, resetBtn });
      }
    }

    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    const feedDict = FEED_LABELS[zh ? 'zh' : 'en'];
    for (let i = 0; i < cols.length; i++) {
      const col = cols[i];
      const r = colWidthRows[i];
      const w = clampColWidth(col?.width);
      const feedKey = col?.active || 'monitor';
      const feedName = feedDict[feedKey] || feedKey;
      const labelText = (zh ? `分栏 ${i + 1}` : `Col ${i + 1}`) + ` · ${feedName}`;
      const resetTip = zh ? '恢复默认 288px' : 'Reset to 288px';

      if (r.labelEl.textContent !== labelText) r.labelEl.textContent = labelText;
      if (activeEl !== r.rangeEl) r.rangeEl.value = String(w);
      if (activeEl !== r.numEl && activeEl !== r.rangeEl) r.numEl.value = String(w);
      r.rangeEl.disabled = disabled;
      r.numEl.disabled = disabled;
      r.resetBtn.disabled = disabled;
      r.rangeEl.setAttribute('aria-label', labelText);
      r.numEl.setAttribute('aria-label', labelText);
      r.resetBtn.setAttribute('title', resetTip);
      r.resetBtn.setAttribute('aria-label', resetTip);
    }
  }

  function applyColBgRowVisuals(r, bg, disabled) {
    const pickerHex = bg || DEFAULT_COL_BG;
    for (const { btn, hex } of r.swatches) {
      btn.setAttribute('aria-pressed', String(bg === hex));
      btn.disabled = disabled;
    }
    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    if (activeEl !== r.pickerEl) r.pickerEl.value = pickerHex;
    r.pickerEl.disabled = disabled;
    r.hexEl.textContent = pickerHex;
    r.hexEl.dataset.custom = String(Boolean(bg));
    r.hexEl.setAttribute('data-custom', String(Boolean(bg)));
    r.resetBtn.disabled = disabled;
  }

  function renderColBgs(site, st, zh) {
    if (!colBgsEl) return;
    const cols = getSiteCols(site);
    const disabled = st.parts.sidebar !== 'xxyy';
    colBgsEl.dataset.disabled = String(disabled);
    colBgsEl.setAttribute('data-disabled', String(disabled));

    const ids = cols.map((c, idx) => ((typeof c?.id === 'string' && c.id) ? c.id : ('c' + (idx + 1))));
    const sameShape = colBgRows.length === ids.length && colBgRows.every((r, i) => r.id === ids[i]);
    if (!sameShape) {
      colBgsEl.textContent = '';
      colBgRows = [];
      for (let i = 0; i < cols.length; i++) {
        const colId = ids[i];
        const rowEl = document.createElement('div');
        rowEl.className = 'col-bg-row';
        rowEl.dataset.colId = colId;
        rowEl.setAttribute('data-col-id', colId);

        const headEl = document.createElement('div');
        headEl.className = 'col-bg-head';

        const labelEl = document.createElement('span');
        labelEl.className = 'col-bg-label';

        const hexEl = document.createElement('span');
        hexEl.className = 'col-bg-hex';
        hexEl.dataset.colBgHex = colId;
        hexEl.setAttribute('data-col-bg-hex', colId);
        hexEl.dataset.colId = colId;
        hexEl.setAttribute('data-col-id', colId);

        headEl.append(labelEl, hexEl);

        const ctrlEl = document.createElement('div');
        ctrlEl.className = 'col-bg-ctrl';

        const swatchesEl = document.createElement('div');
        swatchesEl.className = 'col-bg-swatches';

        const toolsEl = document.createElement('div');
        toolsEl.className = 'col-bg-tools';

        const pickerEl = document.createElement('input');
        pickerEl.type = 'color';
        pickerEl.className = 'col-bg-picker';
        pickerEl.dataset.colBgPicker = colId;
        pickerEl.setAttribute('data-col-bg-picker', colId);
        pickerEl.dataset.colId = colId;
        pickerEl.setAttribute('data-col-id', colId);

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'col-bg-reset';
        resetBtn.dataset.colBgReset = colId;
        resetBtn.setAttribute('data-col-bg-reset', colId);
        resetBtn.dataset.colId = colId;
        resetBtn.setAttribute('data-col-id', colId);
        resetBtn.textContent = '↺';

        const rowRec = { id: colId, rowEl, labelEl, hexEl, swatches: [], pickerEl, resetBtn };

        for (const sw of BG_SWATCHES) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'col-bg-swatch';
          btn.dataset.colBgSwatch = colId;
          btn.setAttribute('data-col-bg-swatch', colId);
          btn.dataset.colId = colId;
          btn.setAttribute('data-col-id', colId);
          btn.dataset.bg = sw.hex;
          btn.setAttribute('data-bg', sw.hex);
          btn.setAttribute('aria-pressed', 'false');
          if (btn.style) btn.style.background = sw.preview;
          else btn.setAttribute('style', `background:${sw.preview}`);
          bindEv(btn, 'click', () => {
            const curDisabled = colBgsEl?.dataset?.disabled === 'true';
            applyColBgRowVisuals(rowRec, sw.hex, curDisabled);
            return commitColBg(site, colId, sw.hex);
          });
          swatchesEl.append(btn);
          rowRec.swatches.push({ btn, sw, hex: sw.hex });
        }

        const syncFromPicker = () => {
          const nextBg = cleanColBg(pickerEl.value);
          const curDisabled = colBgsEl?.dataset?.disabled === 'true';
          applyColBgRowVisuals(rowRec, nextBg, curDisabled);
          return commitColBg(site, colId, nextBg);
        };
        bindEv(pickerEl, 'input', syncFromPicker);
        bindEv(pickerEl, 'change', syncFromPicker);

        bindEv(resetBtn, 'click', () => {
          const curDisabled = colBgsEl?.dataset?.disabled === 'true';
          applyColBgRowVisuals(rowRec, '', curDisabled);
          return commitColBg(site, colId, '');
        });

        toolsEl.append(pickerEl, resetBtn);
        ctrlEl.append(swatchesEl, toolsEl);
        rowEl.append(headEl, ctrlEl);
        colBgsEl.append(rowEl);
        colBgRows.push(rowRec);
      }
    }

    const feedDict = FEED_LABELS[zh ? 'zh' : 'en'];
    const pickerTip = zh ? '自定义背景颜色' : 'Custom background color';
    const resetTip = zh ? '恢复默认背景' : 'Reset background';
    for (let i = 0; i < cols.length; i++) {
      const col = cols[i];
      const r = colBgRows[i];
      const bg = cleanColBg(col?.bg);
      const feedKey = col?.active || 'monitor';
      const feedName = feedDict[feedKey] || feedKey;
      const labelText = (zh ? `分栏 ${i + 1}` : `Col ${i + 1}`) + ` · ${feedName}`;

      if (r.labelEl.textContent !== labelText) r.labelEl.textContent = labelText;
      for (const { btn, sw } of r.swatches) {
        const swLabel = `${labelText} · ${zh ? sw.zh : sw.en}`;
        btn.setAttribute('title', swLabel);
        btn.setAttribute('aria-label', swLabel);
      }
      r.pickerEl.setAttribute('title', pickerTip);
      r.pickerEl.setAttribute('aria-label', `${labelText} · ${pickerTip}`);
      r.resetBtn.setAttribute('title', resetTip);
      r.resetBtn.setAttribute('aria-label', resetTip);
      applyColBgRowVisuals(r, bg, disabled);
    }
  }

  function applyColFontPresetRowVisuals(r, activePreset, disabled) {
    for (const { btn, key } of r.pills) {
      btn.setAttribute('aria-pressed', String(activePreset === key));
      btn.disabled = disabled;
    }
  }

  function renderColFontPresets(site, st, zh) {
    if (!colFontPresetsEl) return;
    const cols = getSiteCols(site);
    const disabled = st.parts.sidebar !== 'xxyy';
    colFontPresetsEl.dataset.disabled = String(disabled);
    colFontPresetsEl.setAttribute('data-disabled', String(disabled));

    const ids = cols.map((c, idx) => ((typeof c?.id === 'string' && c.id) ? c.id : ('c' + (idx + 1))));
    const sameShape = colFontPresetRows.length === ids.length && colFontPresetRows.every((r, i) => r.id === ids[i]);
    if (!sameShape) {
      colFontPresetsEl.textContent = '';
      colFontPresetRows = [];
      for (let i = 0; i < cols.length; i++) {
        const colId = ids[i];
        const rowEl = document.createElement('div');
        rowEl.className = 'col-font-preset-row';
        rowEl.dataset.colId = colId;
        rowEl.setAttribute('data-col-id', colId);

        const labelEl = document.createElement('span');
        labelEl.className = 'col-font-preset-label';

        const ctrlEl = document.createElement('div');
        ctrlEl.className = 'col-font-preset-ctrl';
        ctrlEl.setAttribute('role', 'group');

        const rowRec = { id: colId, rowEl, labelEl, ctrlEl, pills: [] };

        for (const item of FONT_PRESET_ITEMS) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'col-font-preset-btn';
          btn.dataset.fontPreset = item.key;
          btn.setAttribute('data-font-preset', item.key);
          btn.dataset.colFontPreset = colId;
          btn.setAttribute('data-col-font-preset', colId);
          btn.dataset.colId = colId;
          btn.setAttribute('data-col-id', colId);
          btn.setAttribute('aria-pressed', 'false');
          bindEv(btn, 'click', () => {
            const curDisabled = colFontPresetsEl?.dataset?.disabled === 'true';
            applyColFontPresetRowVisuals(rowRec, item.key, curDisabled);
            return commitColFontPreset(site, colId, item.key);
          });
          ctrlEl.append(btn);
          rowRec.pills.push({ btn, item, key: item.key });
        }

        rowEl.append(labelEl, ctrlEl);
        colFontPresetsEl.append(rowEl);
        colFontPresetRows.push(rowRec);
      }
    }

    const feedDict = FEED_LABELS[zh ? 'zh' : 'en'];
    const groupSuffix = zh ? '字号预设' : 'Font preset';
    for (let i = 0; i < cols.length; i++) {
      const col = cols[i];
      const r = colFontPresetRows[i];
      const activePreset = resolveColFontPreset(site, col);
      const feedKey = col?.active || 'monitor';
      const feedName = feedDict[feedKey] || feedKey;
      const labelText = (zh ? `分栏 ${i + 1}` : `Col ${i + 1}`) + ` · ${feedName}`;

      if (r.labelEl.textContent !== labelText) r.labelEl.textContent = labelText;
      r.ctrlEl.setAttribute('aria-label', `${labelText} · ${groupSuffix}`);
      for (const { btn, item } of r.pills) {
        const btnText = zh ? item.zh : item.en;
        const tipText = `${labelText} · ${zh ? item.tipZh : item.tipEn}`;
        if (btn.textContent !== btnText) btn.textContent = btnText;
        btn.setAttribute('title', tipText);
        btn.setAttribute('aria-label', tipText);
      }
      applyColFontPresetRowVisuals(r, activePreset, disabled);
    }
  }

  function applyTokenOrderVisuals(priceTop, disabled) {
    if (tokenOrderEl) {
      tokenOrderEl.dataset.disabled = String(disabled);
      tokenOrderEl.setAttribute('data-disabled', String(disabled));
    }
    for (const val of [false, true]) {
      const btn = tokenOrderBtns[String(val)];
      if (!btn) continue;
      btn.setAttribute('aria-pressed', String(Boolean(priceTop) === val));
      btn.disabled = disabled;
    }
  }

  function renderTokenMetricOrder(site, st, zh) {
    if (!tokenOrderEl) return;
    const disabled = st.parts.sidebar !== 'xxyy';
    const priceTop = Boolean(st.opts?.tokenPriceTop);
    const title = zh ? '代币卡片指标顺序' : 'Token metric order';
    const changeTopText = zh ? '涨幅在上 / 价格在下' : 'Change top / Price bottom';
    const priceTopText = zh ? '价格在上 / 涨幅在下' : 'Price top / Change bottom';

    if (tokenOrderLabelEl && tokenOrderLabelEl.textContent !== title) tokenOrderLabelEl.textContent = title;
    tokenOrderCtrlEl?.setAttribute('aria-label', title);
    const btnFalse = tokenOrderBtns['false'];
    const btnTrue = tokenOrderBtns['true'];
    if (btnFalse && btnFalse.textContent !== changeTopText) btnFalse.textContent = changeTopText;
    if (btnTrue && btnTrue.textContent !== priceTopText) btnTrue.textContent = priceTopText;
    applyTokenOrderVisuals(priceTop, disabled);
  }

  function applyViewZoomVisuals(site, vz, zh, sourceEl = null) {
    const cleanVz = resolveCleanViewZoom(site, vz);
    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    if (viewZoomRangeEl && sourceEl !== viewZoomRangeEl && activeEl !== viewZoomRangeEl) {
      viewZoomRangeEl.value = String(cleanVz);
    }
    if (viewZoomValEl) {
      const valText = formatViewZoomVal(site, cleanVz, zh);
      if (viewZoomValEl.textContent !== valText) viewZoomValEl.textContent = valText;
    }
    if (viewZoomResetEl) {
      viewZoomResetEl.disabled = cleanVz <= VIEW_ZOOM_MIN;
    }
    for (const presetVal of VIEW_ZOOM_PRESETS) {
      const pb = viewZoomPresetBtns[presetVal];
      if (pb) pb.setAttribute('aria-pressed', String(cleanVz === presetVal));
    }
  }

  function renderViewZoom(site, st, zh) {
    if (!viewZoomEl) return;
    const vz = resolveCleanViewZoom(site, st.opts?.viewZoom);
    const sc = resolveCleanViewZoomScopes(site, st.opts?.viewZoomScopes);
    const title = zh ? '视图缩放' : 'View zoom';
    const resetTip = zh ? '恢复默认 1.0x' : 'Reset to 1.0x';
    const presetsLabel = zh ? '快捷缩放预设' : 'Zoom presets';
    const scopesLabel = zh ? '缩放区域' : 'Zoom regions';
    const scopeDict = VIEW_ZOOM_SCOPE_LABELS[zh ? 'zh' : 'en'];

    if (viewZoomTitleEl && viewZoomTitleEl.textContent !== title) viewZoomTitleEl.textContent = title;
    viewZoomRangeEl?.setAttribute('aria-label', title);
    viewZoomResetEl?.setAttribute('title', resetTip);
    viewZoomResetEl?.setAttribute('aria-label', resetTip);
    viewZoomPresetsEl?.setAttribute('aria-label', presetsLabel);
    viewZoomScopesEl?.setAttribute('aria-label', scopesLabel);

    applyViewZoomVisuals(site, vz, zh);
    for (const sk of VIEW_ZOOM_SCOPE_KEYS) {
      const cb = viewZoomScopeInputs[sk];
      const lbl = viewZoomScopeLabels[sk];
      const text = scopeDict[sk] || sk;
      if (lbl && lbl.textContent !== text) lbl.textContent = text;
      if (cb) {
        cb.checked = Boolean(sc[sk]);
        cb.setAttribute('aria-label', text);
      }
    }
  }

  function selectSite(next) {
    if (!SITES.includes(next)) return;
    activeSite = next;
    chrome.storage?.local?.set?.({ popup_site: next, popup_site_ts: Date.now() });
    render();
  }

  for (const s of SITES) {
    const tab = $('site-' + s);
    if (tab) tab.onclick = () => selectSite(s);
  }

  $('version').textContent = 'v' + (chrome.runtime?.getManifest?.()?.version || '1.5.2');
  $('language').onclick = () => SITE_CONFIG[activeSite].prefs()?.lang(lang === 'zh' ? 'en' : 'zh');
  $('reset').onclick = () => SITE_CONFIG[activeSite].prefs()?.reset();
  $('xxyy').onclick = () => SITE_CONFIG[activeSite].prefs()?.mode('xxyy');
  $('original').onclick = () => {
    const cfg = SITE_CONFIG[activeSite];
    cfg.prefs()?.mode(cfg.nativeKey);
  };

  chrome.storage?.local?.get?.(['popup_site', 'popup_site_ts', 'active_terminal_site', 'active_terminal_ts']).then?.(res => {
    const manualTs = Number(res?.popup_site_ts) || 0;
    const activeTs = Number(res?.active_terminal_ts) || 0;
    if (SITES.includes(res?.active_terminal_site) && activeTs > manualTs) {
      activeSite = res.active_terminal_site;
      render();
      return;
    }
    if (SITES.includes(res?.popup_site)) {
      activeSite = res.popup_site;
      render();
    }
  }).catch?.(() => {});

  xxPrefs.watch((mode, language, parts, opts) => {
    lang = language;
    states.gmgn = { mode, lang: language, parts, opts: opts || { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...xxPrefs.defaults } };
    render();
  });

  if (globalThis.xxDebotPrefs) {
    globalThis.xxDebotPrefs.watch((mode, language, parts, opts) => {
      lang = language;
      states.debot = { mode, lang: language, parts, opts: opts || { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...xxDebotPrefs.defaults } };
      render();
    });
  }

  if (globalThis.xxBasedbotPrefs) {
    globalThis.xxBasedbotPrefs.watch((mode, language, parts, opts) => {
      lang = language;
      states.basedbot = { mode, lang: language, parts, opts: opts || { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...xxBasedbotPrefs.defaults } };
      render();
    });
  }

  if (globalThis.xxAvePrefs) {
    globalThis.xxAvePrefs.watch((mode, language, parts, opts) => {
      lang = language;
      states.ave = { mode, lang: language, parts, opts: opts || { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...xxAvePrefs.defaults } };
      render();
    });
  }
})();
