(() => {
  const $ = id => document.getElementById(id);
  const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform || '');
  const KEY_X = IS_MAC ? '⌥+X' : 'Alt+X';
  const KEY_SHIFT_X = IS_MAC ? '⌥+⇧+X' : 'Alt+Shift+X';
  const ALL_SITES = ['gmgn', 'debot', 'basedbot', 'ave'];
  const PREF_GLOBALS = {
    gmgn: () => globalThis.xxPrefs,
    debot: () => globalThis.xxDebotPrefs,
    basedbot: () => globalThis.xxBasedbotPrefs,
    ave: () => globalThis.xxAvePrefs
  };
  const RAW_STANDALONE_SITE = String(
    globalThis.XXYY_STANDALONE_SITE
    || (typeof document !== 'undefined' ? document.documentElement?.getAttribute?.('data-standalone-site') : '')
    || ''
  ).trim().toLowerCase();
  const LOADED_PREF_SITES = ALL_SITES.filter(s => Boolean(PREF_GLOBALS[s]?.()));
  const STANDALONE_SITE = ALL_SITES.includes(RAW_STANDALONE_SITE)
    ? RAW_STANDALONE_SITE
    : (LOADED_PREF_SITES.length === 1 ? LOADED_PREF_SITES[0] : '');
  const SITE_ORDER = STANDALONE_SITE ? [STANDALONE_SITE] : ALL_SITES;
  const SITES = SITE_ORDER;
  let activeSite = SITES[0];
  let renderedSite = '';
  let lang = /^zh\b/i.test(globalThis.navigator?.language || '') ? 'zh' : 'en';

  const states = {
    gmgn: {
      mode: 'xxyy',
      lang,
      parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', wallet: 'xxyy', sidebar: 'xxyy' },
      opts: { enabled: true, viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...(globalThis.xxPrefs?.defaults || { forceDark: false, chartMarks: true, chartDensity: true, chartWatermark: true, walletCompact: false, sidebarCollapsed: false, sidebarNewTab: false }) }
    },
    debot: {
      mode: 'xxyy',
      lang,
      parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' },
      opts: { enabled: true, viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, nativePane: globalThis.xxDebotPrefs?.DEFAULT_NATIVE_PANE ? { ...globalThis.xxDebotPrefs.DEFAULT_NATIVE_PANE, trackFields: { ...(globalThis.xxDebotPrefs.DEFAULT_NATIVE_PANE.trackFields || {}) } } : { enabled: true, bg: '', cardBg: '', textColor: '', mutedColor: '', trackTextColor: '', remarkColor: '#ffffff', remarkBold: true, greenColor: '#25ad75', greenBold: true, redColor: '', show24h: true, trackBoxWidth: 'auto', trackBoxPx: 220, trackFields: { pct24h: true, mc: true, amount: true, time: true, wallet: true, quickBuy: true }, favPctTop: true, favPctBold: true, favMcPriceSwap: true, dividers: true, navDrawer: true }, ...(globalThis.xxDebotPrefs?.defaults || { forceDark: false, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false }), navItems: [...(globalThis.xxDebotPrefs?.defaultNavItems || ['recent', 'hold', 'fav', 'hot', 'track', 'social'])] }
    },
    basedbot: {
      mode: 'xxyy',
      lang,
      parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' },
      opts: { enabled: true, viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, nativePane: globalThis.xxBasedbotPrefs?.DEFAULT_NATIVE_PANE ? { ...globalThis.xxBasedbotPrefs.DEFAULT_NATIVE_PANE, trackFields: { ...(globalThis.xxBasedbotPrefs.DEFAULT_NATIVE_PANE.trackFields || {}) } } : { enabled: true, bg: '', cardBg: '', textColor: '', mutedColor: '', trackTextColor: '', remarkColor: '#ffffff', remarkBold: true, greenColor: '#25ad75', greenBold: true, redColor: '', show24h: true, trackBoxWidth: 'auto', trackBoxPx: 220, trackFields: { pct24h: true, mc: true, amount: true, time: true, wallet: true, quickBuy: true }, favPctTop: true, favPctBold: true, dividers: true, navDrawer: true }, ...(globalThis.xxBasedbotPrefs?.defaults || { forceDark: false, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false }), navItems: [...(globalThis.xxBasedbotPrefs?.defaultNavItems || ['recent', 'hold', 'fav', 'hot', 'track', 'social'])] }
    },
    ave: {
      mode: 'xxyy',
      lang,
      parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' },
      opts: { enabled: true, viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...(globalThis.xxAvePrefs?.defaults || { forceDark: false, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false }), navItems: [...(globalThis.xxAvePrefs?.defaultNavItems || ['recent', 'hold', 'fav', 'hot', 'track', 'social'])] }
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

  const NATIVE_PANE_BOX_MIN = 120;
  const NATIVE_PANE_BOX_MAX = 420;
  const NATIVE_PANE_BOX_DEFAULT = 220;
  const NATIVE_PANE_WIDTH_MODES = Object.freeze(['auto', 'compact', 'normal', 'wide', 'custom']);
  const NATIVE_PANE_TRACK_FIELD_KEYS = Object.freeze(['pct24h', 'mc', 'amount', 'time', 'wallet', 'quickBuy']);
  const LOCAL_DEFAULT_NATIVE_PANE = Object.freeze({
    enabled: true,
    bg: '',
    cardBg: '',
    textColor: '',
    mutedColor: '',
    trackTextColor: '',
    remarkColor: '#ffffff',
    remarkBold: true,
    greenColor: '#25ad75',
    greenBold: true,
    redColor: '',
    show24h: true,
    trackBoxWidth: 'auto',
    trackBoxPx: NATIVE_PANE_BOX_DEFAULT,
    trackFields: Object.freeze({
      pct24h: true,
      mc: true,
      amount: true,
      time: true,
      wallet: true,
      quickBuy: true
    }),
    favPctTop: true,
    favPctBold: true,
    favMcPriceSwap: true,
    dividers: true,
    navDrawer: true
  });
  const LOCAL_NATIVE_PANE_XXYY_PRESET = Object.freeze({
    enabled: true,
    bg: '#111114',
    cardBg: '#18181a',
    textColor: '#fdfbfc',
    mutedColor: '#8d8f9e',
    trackTextColor: '#fdfbfc',
    remarkColor: '#ffffff',
    remarkBold: true,
    greenColor: '#25ad75',
    greenBold: true,
    redColor: '#f0616d',
    show24h: true,
    favPctTop: true,
    favPctBold: true,
    favMcPriceSwap: true,
    dividers: true,
    navDrawer: true
  });
  const NATIVE_PANE_COLOR_ITEMS = Object.freeze([
    { key: 'bg', zh: '背景底色', en: 'Background', defaultHex: '#111114', swatches: ['#111114', '#09090b', '#0d1520', '#181c24'] },
    { key: 'cardBg', zh: '卡片底色', en: 'Card bg', defaultHex: '#18181a', swatches: ['#18181a', '#141418', '#1f2028', '#161b26'] },
    { key: 'textColor', zh: '常规字体', en: 'Text color', defaultHex: '#fdfbfc', swatches: ['#fdfbfc', '#ffffff', '#e4e4e7', '#cbd5e1'] },
    { key: 'mutedColor', zh: '次要字体', en: 'Muted text', defaultHex: '#8d8f9e', swatches: ['#8d8f9e', '#a1a1aa', '#71717a', '#94a3b8'] },
    { key: 'trackTextColor', zh: '追踪字体', en: 'Track text', defaultHex: '#fdfbfc', swatches: ['#fdfbfc', '#ffffff', '#e4e4e7', '#d4d4d8'] },
    { key: 'remarkColor', zh: '地址备注', en: 'Remark', defaultHex: '#ffffff', swatches: ['#ffffff', '#fdfbfc', '#facc15', '#60a5fa'], boldKey: 'remarkBold' },
    { key: 'greenColor', zh: '绿色样式', en: 'Green', defaultHex: '#25ad75', swatches: ['#25ad75', '#22c55e', '#10b981', '#4ade80'], boldKey: 'greenBold' },
    { key: 'redColor', zh: '红色样式', en: 'Red', defaultHex: '#f0616d', swatches: ['#f0616d', '#ef4444', '#fb7185', '#f87171'] }
  ]);
  const NATIVE_PANE_LAYOUT_TOGGLES = Object.freeze([
    { key: 'show24h', zh: '原生显示 24h 涨幅', en: 'Show 24h %' },
    { key: 'favPctTop', zh: '自选/热门涨幅在上·市值在下', en: 'Watch/Hot % top · MC bottom' },
    { key: 'favPctBold', zh: '自选/热门涨幅加粗', en: 'Watch/Hot % bold' },
    { key: 'favMcPriceSwap', zh: '自选/热门: 交易量→市值·市值→价格', en: 'Watch/Hot: Vol→MC · MC→Price', sites: ['debot'] },
    { key: 'dividers', zh: '行间分割线', en: 'Row dividers' },
    { key: 'navDrawer', zh: '原生导航栏抽屉折叠', en: 'Collapse nav filters' }
  ]);
  const NATIVE_PANE_WIDTH_LABELS = Object.freeze({
    zh: { auto: '自动', compact: '紧凑', normal: '标准', wide: '宽', custom: '自定义' },
    en: { auto: 'Auto', compact: 'Compact', normal: 'Normal', wide: 'Wide', custom: 'Custom' }
  });
  const NATIVE_PANE_TRACK_FIELD_LABELS = Object.freeze({
    zh: { pct24h: '24h涨幅', mc: '市值', amount: '金额', time: '时间', wallet: '钱包', quickBuy: '快买' },
    en: { pct24h: '24h %', mc: 'MC', amount: 'Amount', time: 'Time', wallet: 'Wallet', quickBuy: 'Quick buy' }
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
  let npUi = null;

  function cleanNativeHex(raw) {
    if (typeof raw !== 'string') return '';
    const v = raw.trim();
    return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '';
  }

  function clampNativeBoxPx(raw, fallback = NATIVE_PANE_BOX_DEFAULT) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return fallback;
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(NATIVE_PANE_BOX_MIN, Math.min(NATIVE_PANE_BOX_MAX, n));
  }

  const NATIVE_PANE_SITES = new Set(['basedbot', 'debot']);

  function localCleanNativePane(raw, site = activeSite) {
    const base = SITE_CONFIG[site]?.prefs?.()?.DEFAULT_NATIVE_PANE || LOCAL_DEFAULT_NATIVE_PANE;
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const tfSrc = src.trackFields && typeof src.trackFields === 'object' && !Array.isArray(src.trackFields) ? src.trackFields : {};
    const trackFields = {};
    for (const fk of NATIVE_PANE_TRACK_FIELD_KEYS) {
      trackFields[fk] = typeof tfSrc[fk] === 'boolean' ? tfSrc[fk] : Boolean(base.trackFields?.[fk] ?? true);
    }
    return {
      enabled: typeof src.enabled === 'boolean' ? src.enabled : Boolean(base.enabled),
      bg: cleanNativeHex(src.bg),
      cardBg: cleanNativeHex(src.cardBg),
      textColor: cleanNativeHex(src.textColor),
      mutedColor: cleanNativeHex(src.mutedColor),
      trackTextColor: cleanNativeHex(src.trackTextColor),
      remarkColor: cleanNativeHex(src.remarkColor),
      remarkBold: typeof src.remarkBold === 'boolean' ? src.remarkBold : Boolean(base.remarkBold),
      greenColor: cleanNativeHex(src.greenColor),
      greenBold: typeof src.greenBold === 'boolean' ? src.greenBold : Boolean(base.greenBold),
      redColor: cleanNativeHex(src.redColor),
      show24h: typeof src.show24h === 'boolean' ? src.show24h : Boolean(base.show24h),
      trackBoxWidth: NATIVE_PANE_WIDTH_MODES.includes(src.trackBoxWidth) ? src.trackBoxWidth : (base.trackBoxWidth || 'auto'),
      trackBoxPx: clampNativeBoxPx(src.trackBoxPx, base.trackBoxPx || NATIVE_PANE_BOX_DEFAULT),
      trackFields,
      favPctTop: typeof src.favPctTop === 'boolean' ? src.favPctTop : Boolean(base.favPctTop),
      favPctBold: typeof src.favPctBold === 'boolean' ? src.favPctBold : Boolean(base.favPctBold),
      favMcPriceSwap: typeof src.favMcPriceSwap === 'boolean' ? src.favMcPriceSwap : Boolean(base.favMcPriceSwap),
      dividers: typeof src.dividers === 'boolean' ? src.dividers : Boolean(base.dividers),
      navDrawer: typeof src.navDrawer === 'boolean' ? src.navDrawer : Boolean(base.navDrawer)
    };
  }

  function resolveNativePane(st, site = activeSite) {
    const prefs = SITE_CONFIG[site]?.prefs?.();
    const raw = st?.opts?.nativePane;
    return typeof prefs?.cleanNativePane === 'function' ? prefs.cleanNativePane(raw) : localCleanNativePane(raw, site);
  }

  function commitNativePanePatch(patch, site = activeSite) {
    const targetSite = NATIVE_PANE_SITES.has(site) ? site : activeSite;
    const prefs = SITE_CONFIG[targetSite]?.prefs?.();
    const st = states[targetSite];
    const cur = resolveNativePane(st, targetSite);
    const mergedRaw = {
      ...cur,
      ...(patch || {}),
      trackFields: {
        ...cur.trackFields,
        ...(patch?.trackFields || {})
      }
    };
    const nextNp = typeof prefs?.cleanNativePane === 'function' ? prefs.cleanNativePane(mergedRaw) : localCleanNativePane(mergedRaw, targetSite);
    if (st) {
      st.opts = { ...(st.opts || {}), nativePane: nextNp };
    }
    if (activeSite === targetSite) applyNativePaneVisuals(nextNp, lang === 'zh');
    if (typeof prefs?.setNativePane === 'function') return prefs.setNativePane(patch);
  }

  function commitNativePaneXxyyPreset(site = activeSite) {
    const targetSite = NATIVE_PANE_SITES.has(site) ? site : activeSite;
    const prefs = SITE_CONFIG[targetSite]?.prefs?.();
    const st = states[targetSite];
    const cur = resolveNativePane(st, targetSite);
    const preset = prefs?.NATIVE_PANE_XXYY_PRESET || LOCAL_NATIVE_PANE_XXYY_PRESET;
    const mergedRaw = { ...cur, ...preset, enabled: true };
    const nextNp = typeof prefs?.cleanNativePane === 'function' ? prefs.cleanNativePane(mergedRaw) : localCleanNativePane(mergedRaw, targetSite);
    if (st) {
      st.opts = { ...(st.opts || {}), nativePane: nextNp };
    }
    if (activeSite === targetSite) applyNativePaneVisuals(nextNp, lang === 'zh');
    if (typeof prefs?.applyNativePaneXxyyPreset === 'function') return prefs.applyNativePaneXxyyPreset();
    if (typeof prefs?.setNativePane === 'function') return prefs.setNativePane({ ...preset, enabled: true });
  }

  function commitNativePaneReset(site = activeSite) {
    const targetSite = NATIVE_PANE_SITES.has(site) ? site : activeSite;
    const prefs = SITE_CONFIG[targetSite]?.prefs?.();
    const st = states[targetSite];
    const defRaw = prefs?.DEFAULT_NATIVE_PANE || LOCAL_DEFAULT_NATIVE_PANE;
    const nextNp = typeof prefs?.cleanNativePane === 'function' ? prefs.cleanNativePane(defRaw) : localCleanNativePane(defRaw, targetSite);
    if (st) {
      st.opts = { ...(st.opts || {}), nativePane: nextNp };
    }
    if (activeSite === targetSite) applyNativePaneVisuals(nextNp, lang === 'zh');
    if (typeof prefs?.resetNativePane === 'function') return prefs.resetNativePane();
    if (typeof prefs?.setNativePane === 'function') return prefs.setNativePane(nextNp);
  }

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
    npUi = null;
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
        if (NATIVE_PANE_SITES.has(site)) {
          buildNativePaneSection(block, site);
        }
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
    if (states[site]?.opts?.enabled === false) return 'disabled';
    const cfg = SITE_CONFIG[site];
    const mode = states[site].mode;
    if (mode === cfg.nativeKey) return 'off';
    if (mode === 'mixed') return 'warn';
    return 'on';
  }

  function applyStandaloneChrome(cfg) {
    const siteSwitchEl = $('site-switch');
    if (siteSwitchEl) {
      if (STANDALONE_SITE) {
        siteSwitchEl.hidden = true;
        siteSwitchEl.setAttribute('hidden', '');
        if (siteSwitchEl.style) siteSwitchEl.style.display = 'none';
      } else if (siteSwitchEl.hidden) {
        siteSwitchEl.hidden = false;
        siteSwitchEl.removeAttribute?.('hidden');
        if (siteSwitchEl.style) siteSwitchEl.style.display = '';
      }
    }
    const brandSpan = typeof document !== 'undefined' ? document.querySelector?.('.brand span') : null;
    if (brandSpan) {
      brandSpan.textContent = STANDALONE_SITE ? `${cfg.nativeShort} · XXYY` : 'GMGN · DeBot · BasedBot · Ave';
    }
    if (typeof document !== 'undefined' && STANDALONE_SITE) {
      document.title = `${cfg.nativeShort} · XXYY`;
    }
  }

  function render() {
    if (renderedSite !== activeSite) buildModules(activeSite);
    const cfg = SITE_CONFIG[activeSite];
    const st = states[activeSite];
    const zh = lang === 'zh';
    const c = cfg.copy[zh ? 'zh' : 'en'];
    const siteEnabled = st.opts?.enabled !== false;

    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    const siteSwitchEl = $('site-switch');
    if (siteSwitchEl) siteSwitchEl.setAttribute('aria-label', zh ? '目标站点' : 'Target site');
    applyStandaloneChrome(cfg);
    for (const s of SITES) {
      const tab = $('site-' + s);
      if (!tab) continue;
      const tabEnabled = states[s]?.opts?.enabled !== false;
      const tone = siteTone(s);
      tab.setAttribute('aria-selected', String(s === activeSite));
      tab.dataset.tone = tone;
      tab.setAttribute('data-tone', tone);
      tab.dataset.enabled = String(tabEnabled);
      tab.setAttribute('data-enabled', String(tabEnabled));
    }

    const mainEl = typeof document !== 'undefined' ? document.querySelector?.('main') : null;
    if (mainEl) {
      mainEl.dataset.siteDisabled = String(!siteEnabled);
      mainEl.setAttribute('data-site-disabled', String(!siteEnabled));
    }
    const powerBarEl = $('site-power-bar');
    if (powerBarEl) {
      powerBarEl.dataset.enabled = String(siteEnabled);
      powerBarEl.setAttribute('data-enabled', String(siteEnabled));
    }
    const powerLabelEl = $('site-power-label');
    if (powerLabelEl) {
      powerLabelEl.textContent = zh ? `在 ${cfg.nativeShort} 启用插件` : `Enable on ${cfg.nativeShort}`;
    }
    const powerStatusEl = $('site-power-status');
    if (powerStatusEl) {
      powerStatusEl.textContent = zh
        ? (siteEnabled ? '已启用 · 实时运行' : '已关闭 · 零后台占用')
        : (siteEnabled ? 'Active' : 'Paused · 0 overhead');
      powerStatusEl.dataset.enabled = String(siteEnabled);
      powerStatusEl.setAttribute('data-enabled', String(siteEnabled));
    }
    const powerToggleEl = $('site-enabled-toggle');
    if (powerToggleEl) {
      powerToggleEl.setAttribute('aria-checked', String(siteEnabled));
      powerToggleEl.disabled = false;
    }

    $('language').textContent = zh ? 'English' : '中文';
    $('label').textContent = zh ? '全部板块' : 'All panels';
    $('xxyy').textContent = c.xxyy;
    $('original').textContent = c.nativeLong;

    $('xxyy').disabled = !siteEnabled;
    $('original').disabled = !siteEnabled;
    $('xxyy').setAttribute('aria-pressed', String(st.mode === 'xxyy'));
    $('original').setAttribute('aria-pressed', String(st.mode === cfg.nativeKey));

    for (const [k, [label, g]] of Object.entries(groups)) {
      label.textContent = c.parts[k];
      for (const b of g.children) {
        b.disabled = !siteEnabled;
        b.setAttribute('aria-pressed', String(b.dataset.value === st.parts[k]));
      }
    }

    for (const [optKey, { btn, parentPart }] of Object.entries(chipBtns)) {
      btn.textContent = c.opts[optKey];
      btn.disabled = !siteEnabled || (optKey === 'headerToken24h'
        ? (st.mode === cfg.nativeKey)
        : (st.parts[parentPart] !== 'xxyy'));
      btn.setAttribute('aria-pressed', String(Boolean(st.opts[optKey])));
    }

    if ((activeSite === 'debot' || activeSite === 'basedbot' || activeSite === 'ave') && navLabelEl && quickNavBtn) {
      const notNative = st.mode !== cfg.nativeKey;
      const sidebarOn = st.parts.sidebar === 'xxyy';
      const qnOn = Boolean(st.opts.quickNav) && !sidebarOn;
      const curNav = Array.isArray(st.opts.navItems) ? st.opts.navItems : [];
      navLabelEl.textContent = c.navTitle;
      quickNavBtn.textContent = c.opts.quickNav;
      quickNavBtn.disabled = !siteEnabled || !notNative || sidebarOn;
      quickNavBtn.setAttribute('aria-pressed', String(qnOn));
      for (const [navKey, nb] of Object.entries(navItemBtns)) {
        nb.textContent = c.navItems[navKey] || navKey;
        nb.disabled = !siteEnabled || !notNative || !qnOn;
        nb.setAttribute('aria-pressed', String(curNav.includes(navKey)));
      }
    }

    const addBtn = $('addCol');
    if (addBtn) {
      const colCount = Array.isArray(st.opts.sidebarCols) ? st.opts.sidebarCols.length : 1;
      addBtn.textContent = (zh ? '+ 新增分栏' : '+ Add column') + ` (${colCount}/3)`;
      addBtn.disabled = !siteEnabled || st.parts.sidebar !== 'xxyy' || colCount >= 3;
    }

    renderColWidths(activeSite, st, zh);
    renderColBgs(activeSite, st, zh);
    renderColFontPresets(activeSite, st, zh);
    renderTokenMetricOrder(activeSite, st, zh);
    renderViewZoom(activeSite, st, zh);
    renderNativePane(activeSite, st, zh);

    $('modules').setAttribute('aria-label', zh ? '分板块外观' : 'Panel appearance');
    $('detail').textContent = !siteEnabled
      ? (zh ? `${cfg.nativeShort} 插件已暂停：不注入页面样式、脚本与监听，零额外开销。` : `Paused on ${cfg.nativeShort}: zero observers, taps or UI injection.`)
      : st.mode === 'mixed'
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
    const disabled = st.opts?.enabled === false || st.parts.sidebar !== 'xxyy';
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
    const disabled = st.opts?.enabled === false || st.parts.sidebar !== 'xxyy';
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
    const disabled = st.opts?.enabled === false || st.parts.sidebar !== 'xxyy';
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
    const disabled = st.opts?.enabled === false || st.parts.sidebar !== 'xxyy';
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
      viewZoomResetEl.disabled = (states[site]?.opts?.enabled === false) || (cleanVz <= VIEW_ZOOM_MIN);
    }
    for (const presetVal of VIEW_ZOOM_PRESETS) {
      const pb = viewZoomPresetBtns[presetVal];
      if (pb) pb.setAttribute('aria-pressed', String(cleanVz === presetVal));
    }
  }

  function renderViewZoom(site, st, zh) {
    if (!viewZoomEl) return;
    const disabled = st.opts?.enabled === false;
    const vz = resolveCleanViewZoom(site, st.opts?.viewZoom);
    const sc = resolveCleanViewZoomScopes(site, st.opts?.viewZoomScopes);
    const title = zh ? '视图缩放' : 'View zoom';
    const resetTip = zh ? '恢复默认 1.0x' : 'Reset to 1.0x';
    const presetsLabel = zh ? '快捷缩放预设' : 'Zoom presets';
    const scopesLabel = zh ? '缩放区域' : 'Zoom regions';
    const scopeDict = VIEW_ZOOM_SCOPE_LABELS[zh ? 'zh' : 'en'];

    viewZoomEl.dataset.disabled = String(disabled);
    viewZoomEl.setAttribute('data-disabled', String(disabled));
    if (viewZoomTitleEl && viewZoomTitleEl.textContent !== title) viewZoomTitleEl.textContent = title;
    if (viewZoomRangeEl) viewZoomRangeEl.disabled = disabled;
    viewZoomRangeEl?.setAttribute('aria-label', title);
    viewZoomResetEl?.setAttribute('title', resetTip);
    viewZoomResetEl?.setAttribute('aria-label', resetTip);
    viewZoomPresetsEl?.setAttribute('aria-label', presetsLabel);
    viewZoomScopesEl?.setAttribute('aria-label', scopesLabel);

    applyViewZoomVisuals(site, vz, zh);
    for (const presetVal of VIEW_ZOOM_PRESETS) {
      const pb = viewZoomPresetBtns[presetVal];
      if (pb) pb.disabled = disabled;
    }
    for (const sk of VIEW_ZOOM_SCOPE_KEYS) {
      const cb = viewZoomScopeInputs[sk];
      const lbl = viewZoomScopeLabels[sk];
      const text = scopeDict[sk] || sk;
      if (lbl && lbl.textContent !== text) lbl.textContent = text;
      if (cb) {
        cb.checked = Boolean(sc[sk]);
        cb.disabled = disabled;
        cb.setAttribute('aria-label', text);
      }
    }
  }

  function buildNativePaneSection(container, site = activeSite) {
    const targetSite = NATIVE_PANE_SITES.has(site) ? site : 'basedbot';
    const root = document.createElement('div');
    root.className = 'native-pane-block';
    root.dataset.part = 'native-pane';
    root.setAttribute('data-part', 'native-pane');

    const head = document.createElement('div');
    head.className = 'np-head';
    const titleEl = document.createElement('span');
    titleEl.className = 'np-title';
    const enableBtn = document.createElement('button');
    enableBtn.type = 'button';
    enableBtn.className = 'chip np-enable-btn';
    enableBtn.dataset.npToggle = 'enabled';
    enableBtn.setAttribute('data-np-toggle', 'enabled');
    enableBtn.setAttribute('aria-pressed', 'false');
    bindEv(enableBtn, 'click', () => {
      const cur = resolveNativePane(states[targetSite], targetSite);
      return commitNativePanePatch({ enabled: !cur.enabled }, targetSite);
    });
    head.append(titleEl, enableBtn);

    const actions = document.createElement('div');
    actions.className = 'np-actions';
    const hintEl = document.createElement('div');
    hintEl.className = 'np-hint';
    hintEl.dataset.npHint = 'master-native';
    hintEl.setAttribute('data-np-hint', 'master-native');
    hintEl.hidden = true;
    const xxyyBtn = document.createElement('button');
    xxyyBtn.type = 'button';
    xxyyBtn.className = 'np-action-btn np-action-primary';
    xxyyBtn.dataset.npAction = 'xxyy-preset';
    xxyyBtn.setAttribute('data-np-action', 'xxyy-preset');
    bindEv(xxyyBtn, 'click', () => commitNativePaneXxyyPreset(targetSite));

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'np-action-btn';
    resetBtn.dataset.npAction = 'reset';
    resetBtn.setAttribute('data-np-action', 'reset');
    bindEv(resetBtn, 'click', () => commitNativePaneReset(targetSite));
    actions.append(xxyyBtn, resetBtn);

    const colorsGroup = document.createElement('div');
    colorsGroup.className = 'np-subblock np-colors';
    colorsGroup.dataset.npSection = 'colors';
    colorsGroup.setAttribute('data-np-section', 'colors');
    const colorsTitleEl = document.createElement('div');
    colorsTitleEl.className = 'np-subhead';
    colorsGroup.append(colorsTitleEl);

    const colorRows = [];
    const boldBtns = {};
    for (const item of NATIVE_PANE_COLOR_ITEMS) {
      const row = document.createElement('div');
      row.className = 'np-color-row';
      row.dataset.npColorRow = item.key;
      row.setAttribute('data-np-color-row', item.key);

      const labelEl = document.createElement('span');
      labelEl.className = 'np-color-label';

      const ctrlEl = document.createElement('div');
      ctrlEl.className = 'np-color-ctrl';

      const swatchesEl = document.createElement('div');
      swatchesEl.className = 'np-swatches';
      const swatches = [];
      for (const hex of item.swatches) {
        const sb = document.createElement('button');
        sb.type = 'button';
        sb.className = 'np-swatch';
        sb.dataset.npColorSwatch = item.key;
        sb.setAttribute('data-np-color-swatch', item.key);
        sb.dataset.color = hex;
        sb.setAttribute('data-color', hex);
        sb.setAttribute('aria-pressed', 'false');
        if (sb.style) sb.style.background = hex;
        else sb.setAttribute('style', `background:${hex}`);
        bindEv(sb, 'click', () => commitNativePanePatch({ [item.key]: hex }, targetSite));
        swatchesEl.append(sb);
        swatches.push({ btn: sb, hex });
      }

      let boldBtn = null;
      if (item.boldKey) {
        boldBtn = document.createElement('button');
        boldBtn.type = 'button';
        boldBtn.className = 'chip np-bold-btn';
        boldBtn.dataset.npToggle = item.boldKey;
        boldBtn.setAttribute('data-np-toggle', item.boldKey);
        boldBtn.setAttribute('aria-pressed', 'false');
        bindEv(boldBtn, 'click', () => {
          const cur = resolveNativePane(states[targetSite], targetSite);
          return commitNativePanePatch({ [item.boldKey]: !cur[item.boldKey] }, targetSite);
        });
        boldBtns[item.boldKey] = boldBtn;
      }

      const pickerEl = document.createElement('input');
      pickerEl.type = 'color';
      pickerEl.className = 'np-color-picker';
      pickerEl.dataset.npColorPicker = item.key;
      pickerEl.setAttribute('data-np-color-picker', item.key);
      const syncColorPicker = () => {
        const hex = cleanNativeHex(pickerEl.value);
        if (!hex) return;
        return commitNativePanePatch({ [item.key]: hex }, targetSite);
      };
      bindEv(pickerEl, 'input', syncColorPicker);
      bindEv(pickerEl, 'change', syncColorPicker);

      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'np-color-clear';
      clearBtn.dataset.npColorClear = item.key;
      clearBtn.setAttribute('data-np-color-clear', item.key);
      clearBtn.textContent = '↺';
      bindEv(clearBtn, 'click', () => commitNativePanePatch({ [item.key]: '' }, targetSite));

      ctrlEl.append(swatchesEl);
      if (boldBtn) ctrlEl.append(boldBtn);
      ctrlEl.append(pickerEl, clearBtn);
      row.append(labelEl, ctrlEl);
      colorsGroup.append(row);
      colorRows.push({ item, row, labelEl, swatches, boldBtn, pickerEl, clearBtn });
    }

    const layoutGroup = document.createElement('div');
    layoutGroup.className = 'np-subblock np-layout';
    layoutGroup.dataset.npSection = 'layout';
    layoutGroup.setAttribute('data-np-section', 'layout');
    const layoutTitleEl = document.createElement('div');
    layoutTitleEl.className = 'np-subhead';
    const layoutChipsEl = document.createElement('div');
    layoutChipsEl.className = 'chips np-chips';
    const layoutBtns = {};
    for (const item of NATIVE_PANE_LAYOUT_TOGGLES) {
      if (item.sites && !item.sites.includes(targetSite)) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.dataset.npToggle = item.key;
      btn.setAttribute('data-np-toggle', item.key);
      btn.setAttribute('aria-pressed', 'false');
      bindEv(btn, 'click', () => {
        const cur = resolveNativePane(states[targetSite], targetSite);
        return commitNativePanePatch({ [item.key]: !cur[item.key] }, targetSite);
      });
      layoutChipsEl.append(btn);
      layoutBtns[item.key] = { btn, item };
    }
    layoutGroup.append(layoutTitleEl, layoutChipsEl);

    const trackGroup = document.createElement('div');
    trackGroup.className = 'np-subblock np-track';
    trackGroup.dataset.npSection = 'track';
    trackGroup.setAttribute('data-np-section', 'track');
    const trackTitleEl = document.createElement('div');
    trackTitleEl.className = 'np-subhead';

    const widthCtrlEl = document.createElement('div');
    widthCtrlEl.className = 'np-width-modes';
    widthCtrlEl.setAttribute('role', 'group');
    const widthBtns = {};
    for (const modeKey of NATIVE_PANE_WIDTH_MODES) {
      const wb = document.createElement('button');
      wb.type = 'button';
      wb.className = 'np-width-btn';
      wb.dataset.npBoxWidth = modeKey;
      wb.setAttribute('data-np-box-width', modeKey);
      wb.setAttribute('aria-pressed', 'false');
      bindEv(wb, 'click', () => commitNativePanePatch({ trackBoxWidth: modeKey }, targetSite));
      widthCtrlEl.append(wb);
      widthBtns[modeKey] = wb;
    }

    const customPxRow = document.createElement('div');
    customPxRow.className = 'np-custom-px';
    customPxRow.dataset.npCustomPx = 'true';
    customPxRow.setAttribute('data-np-custom-px', 'true');
    const pxRangeEl = document.createElement('input');
    pxRangeEl.type = 'range';
    pxRangeEl.className = 'col-width-range np-px-range';
    pxRangeEl.min = String(NATIVE_PANE_BOX_MIN);
    pxRangeEl.max = String(NATIVE_PANE_BOX_MAX);
    pxRangeEl.step = '1';
    pxRangeEl.setAttribute('min', String(NATIVE_PANE_BOX_MIN));
    pxRangeEl.setAttribute('max', String(NATIVE_PANE_BOX_MAX));
    pxRangeEl.setAttribute('step', '1');
    pxRangeEl.dataset.npBoxPxRange = 'true';
    pxRangeEl.setAttribute('data-np-box-px-range', 'true');

    const pxNumEl = document.createElement('input');
    pxNumEl.type = 'number';
    pxNumEl.className = 'col-width-num np-px-num';
    pxNumEl.min = String(NATIVE_PANE_BOX_MIN);
    pxNumEl.max = String(NATIVE_PANE_BOX_MAX);
    pxNumEl.step = '1';
    pxNumEl.setAttribute('min', String(NATIVE_PANE_BOX_MIN));
    pxNumEl.setAttribute('max', String(NATIVE_PANE_BOX_MAX));
    pxNumEl.setAttribute('step', '1');
    pxNumEl.dataset.npBoxPxNum = 'true';
    pxNumEl.setAttribute('data-np-box-px-num', 'true');

    const pxUnitEl = document.createElement('span');
    pxUnitEl.className = 'col-width-unit';
    pxUnitEl.textContent = 'px';

    const syncBoxPxFromRange = () => {
      const px = clampNativeBoxPx(pxRangeEl.value);
      pxNumEl.value = String(px);
      return commitNativePanePatch({ trackBoxPx: px }, targetSite);
    };
    bindEv(pxRangeEl, 'input', syncBoxPxFromRange);
    bindEv(pxRangeEl, 'change', syncBoxPxFromRange);

    const commitBoxPxNum = () => {
      const raw = pxNumEl.value;
      if (raw === '' || raw === null || raw === undefined) {
        const curPx = resolveNativePane(states[targetSite], targetSite).trackBoxPx;
        pxNumEl.value = String(curPx);
        pxRangeEl.value = String(curPx);
        return;
      }
      const px = clampNativeBoxPx(raw);
      pxNumEl.value = String(px);
      pxRangeEl.value = String(px);
      return commitNativePanePatch({ trackBoxPx: px }, targetSite);
    };
    bindEv(pxNumEl, 'change', commitBoxPxNum);
    bindEv(pxNumEl, 'blur', commitBoxPxNum);
    bindEv(pxNumEl, 'keydown', e => {
      if (e?.key === 'Enter') {
        e.preventDefault?.();
        return commitBoxPxNum();
      }
    });
    customPxRow.append(pxRangeEl, pxNumEl, pxUnitEl);

    const fieldsEl = document.createElement('div');
    fieldsEl.className = 'np-track-fields';
    fieldsEl.dataset.npTrackFields = 'true';
    fieldsEl.setAttribute('data-np-track-fields', 'true');
    fieldsEl.setAttribute('role', 'group');
    const fieldInputs = {};
    const fieldLabels = {};
    for (const fk of NATIVE_PANE_TRACK_FIELD_KEYS) {
      const lbl = document.createElement('label');
      lbl.className = 'view-zoom-scope np-field-check';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.dataset.npTrackField = fk;
      cb.setAttribute('data-np-track-field', fk);
      bindEv(cb, 'change', () => {
        const cur = resolveNativePane(states[targetSite], targetSite);
        return commitNativePanePatch({ trackFields: { ...cur.trackFields, [fk]: Boolean(cb.checked) } }, targetSite);
      });
      const txt = document.createElement('span');
      lbl.append(cb, txt);
      fieldsEl.append(lbl);
      fieldInputs[fk] = cb;
      fieldLabels[fk] = txt;
    }

    trackGroup.append(trackTitleEl, widthCtrlEl, customPxRow, fieldsEl);
    root.append(head, hintEl, actions, colorsGroup, layoutGroup, trackGroup);
    container.append(root);

    npUi = {
      root,
      titleEl,
      enableBtn,
      hintEl,
      xxyyBtn,
      resetBtn,
      colorsTitleEl,
      colorRows,
      boldBtns,
      layoutTitleEl,
      layoutBtns,
      trackTitleEl,
      widthCtrlEl,
      widthBtns,
      customPxRow,
      pxRangeEl,
      pxNumEl,
      fieldsEl,
      fieldInputs,
      fieldLabels
    };
  }

  function applyNativePaneVisuals(np, zh) {
    if (!npUi) return;
    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    npUi.root.dataset.enabled = String(Boolean(np.enabled));
    npUi.root.setAttribute('data-enabled', String(Boolean(np.enabled)));
    npUi.enableBtn.setAttribute('aria-pressed', String(Boolean(np.enabled)));
    npUi.enableBtn.textContent = zh ? (np.enabled ? '已开启' : '未开启') : (np.enabled ? 'Enabled' : 'Disabled');

    for (const row of npUi.colorRows) {
      const curHex = cleanNativeHex(np[row.item.key]);
      for (const { btn, hex } of row.swatches) {
        btn.setAttribute('aria-pressed', String(curHex === hex));
      }
      if (activeEl !== row.pickerEl) {
        row.pickerEl.value = curHex || row.item.defaultHex;
      }
      row.pickerEl.dataset.custom = String(Boolean(curHex));
      row.pickerEl.setAttribute('data-custom', String(Boolean(curHex)));
      row.clearBtn.disabled = !curHex;
      if (row.boldBtn && row.item.boldKey) {
        row.boldBtn.setAttribute('aria-pressed', String(Boolean(np[row.item.boldKey])));
      }
    }

    for (const [k, { btn }] of Object.entries(npUi.layoutBtns)) {
      btn.setAttribute('aria-pressed', String(Boolean(np[k])));
    }

    for (const modeKey of NATIVE_PANE_WIDTH_MODES) {
      const wb = npUi.widthBtns[modeKey];
      if (wb) wb.setAttribute('aria-pressed', String(np.trackBoxWidth === modeKey));
    }

    const isCustom = np.trackBoxWidth === 'custom';
    npUi.customPxRow.hidden = !isCustom;
    npUi.customPxRow.dataset.visible = String(isCustom);
    npUi.customPxRow.setAttribute('data-visible', String(isCustom));
    if (npUi.customPxRow.style) npUi.customPxRow.style.display = isCustom ? '' : 'none';
    const px = clampNativeBoxPx(np.trackBoxPx);
    if (activeEl !== npUi.pxRangeEl) npUi.pxRangeEl.value = String(px);
    if (activeEl !== npUi.pxNumEl && activeEl !== npUi.pxRangeEl) npUi.pxNumEl.value = String(px);

    for (const fk of NATIVE_PANE_TRACK_FIELD_KEYS) {
      const cb = npUi.fieldInputs[fk];
      if (cb) cb.checked = Boolean(np.trackFields?.[fk]);
    }
  }

  function renderNativePane(site, st, zh) {
    if (!NATIVE_PANE_SITES.has(site) || !npUi) return;
    const np = resolveNativePane(st, site);
    const nativeShort = SITE_CONFIG[site]?.nativeShort || (site === 'debot' ? 'DeBot' : 'BasedBot');
    const masterNative = st.mode === 'native';
    const title = zh ? '原生分栏增强' : 'Native Split Panel';
    const hintText = zh
      ? `总开关为原版时不会生效；请将总开关切为 XXYY（可保留 侧边栏: ${nativeShort}）以启用。`
      : `Master mode is Native — switch master to XXYY (with Sidebar: ${nativeShort}) to enable.`;
    const xxyyText = zh ? '一键对齐 XXYY 配色' : 'Align XXYY colors';
    const resetText = zh ? '恢复默认' : 'Reset';
    const colorsTitle = zh ? '配色与字体' : 'Colors & Typography';
    const layoutTitle = zh ? '原生布局与显示' : 'Native Layout & Display';
    const trackTitle = zh ? '追踪信息框宽度 & 字段' : 'Track Box Width & Fields';
    const boldText = zh ? '加粗' : 'Bold';
    const clearTip = zh ? '恢复原生默认' : 'Reset to default';
    const pickerTip = zh ? '自定义颜色' : 'Custom color';
    const widthDict = NATIVE_PANE_WIDTH_LABELS[zh ? 'zh' : 'en'];
    const fieldDict = NATIVE_PANE_TRACK_FIELD_LABELS[zh ? 'zh' : 'en'];

    if (npUi.titleEl.textContent !== title) npUi.titleEl.textContent = title;
    if (npUi.hintEl) {
      npUi.hintEl.hidden = !masterNative;
      if (npUi.hintEl.style) npUi.hintEl.style.display = masterNative ? '' : 'none';
      if (npUi.hintEl.textContent !== hintText) npUi.hintEl.textContent = hintText;
    }
    if (npUi.xxyyBtn.textContent !== xxyyText) npUi.xxyyBtn.textContent = xxyyText;
    if (npUi.resetBtn.textContent !== resetText) npUi.resetBtn.textContent = resetText;
    if (npUi.colorsTitleEl.textContent !== colorsTitle) npUi.colorsTitleEl.textContent = colorsTitle;
    if (npUi.layoutTitleEl.textContent !== layoutTitle) npUi.layoutTitleEl.textContent = layoutTitle;
    if (npUi.trackTitleEl.textContent !== trackTitle) npUi.trackTitleEl.textContent = trackTitle;

    for (const row of npUi.colorRows) {
      const label = zh ? row.item.zh : row.item.en;
      if (row.labelEl.textContent !== label) row.labelEl.textContent = label;
      for (const { btn, hex } of row.swatches) {
        const swLabel = `${label} · ${hex}`;
        btn.setAttribute('title', swLabel);
        btn.setAttribute('aria-label', swLabel);
      }
      row.pickerEl.setAttribute('title', `${label} · ${pickerTip}`);
      row.pickerEl.setAttribute('aria-label', `${label} · ${pickerTip}`);
      row.clearBtn.setAttribute('title', `${label} · ${clearTip}`);
      row.clearBtn.setAttribute('aria-label', `${label} · ${clearTip}`);
      if (row.boldBtn) {
        if (row.boldBtn.textContent !== boldText) row.boldBtn.textContent = boldText;
        row.boldBtn.setAttribute('aria-label', `${label} · ${boldText}`);
      }
    }

    for (const { btn, item } of Object.values(npUi.layoutBtns)) {
      const txt = zh ? item.zh : item.en;
      if (btn.textContent !== txt) btn.textContent = txt;
    }

    npUi.widthCtrlEl.setAttribute('aria-label', trackTitle);
    for (const modeKey of NATIVE_PANE_WIDTH_MODES) {
      const wb = npUi.widthBtns[modeKey];
      const txt = widthDict[modeKey] || modeKey;
      if (wb && wb.textContent !== txt) wb.textContent = txt;
    }
    const pxAria = zh ? '追踪信息框自定义宽度 (px)' : 'Track box custom width (px)';
    npUi.pxRangeEl.setAttribute('aria-label', pxAria);
    npUi.pxNumEl.setAttribute('aria-label', pxAria);
    npUi.fieldsEl.setAttribute('aria-label', zh ? '追踪信息框字段' : 'Track box fields');
    for (const fk of NATIVE_PANE_TRACK_FIELD_KEYS) {
      const lbl = npUi.fieldLabels[fk];
      const cb = npUi.fieldInputs[fk];
      const txt = fieldDict[fk] || fk;
      if (lbl && lbl.textContent !== txt) lbl.textContent = txt;
      cb?.setAttribute('aria-label', txt);
    }

    applyNativePaneVisuals(np, zh);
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

  const powerToggleEl = $('site-enabled-toggle');
  if (powerToggleEl) {
    powerToggleEl.onclick = () => {
      const cfg = SITE_CONFIG[activeSite];
      const prefs = cfg?.prefs?.();
      const curEnabled = states[activeSite]?.opts?.enabled !== false;
      const nextEnabled = !curEnabled;
      if (states[activeSite]) {
        states[activeSite].opts = { ...(states[activeSite].opts || {}), enabled: nextEnabled };
      }
      render();
      if (!prefs) return;
      if (typeof prefs.setEnabled === 'function') return prefs.setEnabled(nextEnabled);
      if (typeof prefs.opt === 'function') return prefs.opt('enabled', nextEnabled);
    };
  }

  applyStandaloneChrome(SITE_CONFIG[activeSite]);
  $('version').textContent = 'v' + (chrome.runtime?.getManifest?.()?.version || '1.6.0');
  $('language').onclick = () => SITE_CONFIG[activeSite].prefs()?.lang(lang === 'zh' ? 'en' : 'zh');
  $('reset').onclick = () => SITE_CONFIG[activeSite].prefs()?.reset();
  $('xxyy').onclick = () => SITE_CONFIG[activeSite].prefs()?.mode('xxyy');
  $('original').onclick = () => {
    const cfg = SITE_CONFIG[activeSite];
    cfg.prefs()?.mode(cfg.nativeKey);
  };

  chrome.storage?.local?.get?.(['popup_site', 'popup_site_ts', 'active_terminal_site', 'active_terminal_ts']).then?.(res => {
    if (STANDALONE_SITE) {
      activeSite = STANDALONE_SITE;
      render();
      return;
    }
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

  if (globalThis.xxPrefs) {
    globalThis.xxPrefs.watch((mode, language, parts, opts) => {
      lang = language;
      states.gmgn = { mode, lang: language, parts, opts: opts || { enabled: true, viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...(globalThis.xxPrefs?.defaults || {}) } };
      render();
    });
  }

  if (globalThis.xxDebotPrefs) {
    globalThis.xxDebotPrefs.watch((mode, language, parts, opts) => {
      lang = language;
      states.debot = { mode, lang: language, parts, opts: opts || { enabled: true, viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, nativePane: { ...LOCAL_DEFAULT_NATIVE_PANE, trackFields: { ...LOCAL_DEFAULT_NATIVE_PANE.trackFields } }, ...(globalThis.xxDebotPrefs?.defaults || {}) } };
      render();
    });
  }

  if (globalThis.xxBasedbotPrefs) {
    globalThis.xxBasedbotPrefs.watch((mode, language, parts, opts) => {
      lang = language;
      states.basedbot = { mode, lang: language, parts, opts: opts || { enabled: true, viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, nativePane: { ...LOCAL_DEFAULT_NATIVE_PANE, trackFields: { ...LOCAL_DEFAULT_NATIVE_PANE.trackFields } }, ...(globalThis.xxBasedbotPrefs?.defaults || {}) } };
      render();
    });
  }

  if (globalThis.xxAvePrefs) {
    globalThis.xxAvePrefs.watch((mode, language, parts, opts) => {
      lang = language;
      states.ave = { mode, lang: language, parts, opts: opts || { enabled: true, viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...(globalThis.xxAvePrefs?.defaults || {}) } };
      render();
    });
  }
})();
