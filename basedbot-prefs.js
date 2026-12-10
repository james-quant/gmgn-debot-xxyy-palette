/* Extension-local BasedBot preferences. Isolated basedbot_* storage keys + shared language + localStorage fallback. */
globalThis.xxBasedbotPrefs = (() => {
  const parts = ['surface', 'chart', 'dashboard', 'panels', 'sidebar'];
  const feeds = ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'];
  const navPool = ['recent', 'hold', 'fav', 'hot', 'track', 'social'];
  const defaultNavItems = ['recent', 'hold', 'fav', 'hot', 'track', 'social'];
  const defaults = {
    enabled: true,
    forceDark: false,
    chartDensity: true,
    quickNav: false,
    sidebarCollapsed: false,
    sidebarNewTab: false,
    tokenPriceTop: false,
    trackToken24h: true,
    headerToken24h: true
  };
  const optKeys = Object.keys(defaults);
  const storageKeyFor = k => (k === 'language' ? 'language' : 'basedbot_' + k);
  const ZOOM_KEY = 'basedbot_viewZoom';
  const SCOPES_KEY = 'basedbot_viewZoomScopes';
  const FAV_ORDER_KEY = 'basedbot_favOrder';
  const FAV_ORDER_MAX = 500;
  const FAV_NOTES_KEY = 'basedbot_favNotes';
  const FAV_NOTES_MAX = 500;
  const FAV_NOTE_MAX_LEN = 120;
  const NATIVE_PANE_KEY = 'basedbot_nativePane';
  const keys = ['mode', 'language', ...parts, ...optKeys, 'navItems', 'favOrder', 'favNotes', 'viewZoom', 'viewZoomScopes', 'nativePane', 'sidebarCols', 'sidebarColsVer', 'sidebarColsTs'].map(storageKeyFor);
  const LS_COLS_KEY = 'xxyy_basedbot_sidebar_cols_v1';
  const LS_PREFS_KEY = 'xxyy_basedbot_prefs_v1';

  const cleanMode = v => (v === 'native' ? 'native' : 'xxyy');
  const defaultLang = () => (/^zh\b/i.test(globalThis.navigator?.language || '') ? 'zh' : 'en');
  const cleanLang = v => (v === 'zh' ? 'zh' : v === 'en' ? 'en' : defaultLang());
  const cleanOpt = (k, v) => (typeof v === 'boolean' ? v : defaults[k]);
  const watchers = new Set();

  const MIN_COL_WIDTH = 200;
  const MAX_COL_WIDTH = 620;
  const DEFAULT_COL_WIDTH = 288;
  const DEFAULT_COL_BG = '';
  const BG_SWATCHES = ['', '#09090b', '#0d1520', '#161224', '#0e1a16', '#1c1510', '#1f1116', '#181c24'];

  function cleanBg(raw) {
    if (typeof raw !== 'string') return DEFAULT_COL_BG;
    const s = raw.trim();
    return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : DEFAULT_COL_BG;
  }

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
  const FONT_DEFAULTS = FONT_PRESET_A;
  const FONT_PRESETS = Object.freeze({ a: FONT_PRESET_A, b: FONT_PRESET_B });

  function cleanFontPx(raw) {
    if (typeof raw === 'string' ? raw.trim() === '' : typeof raw !== 'number') return null;
    const n = Number(raw);
    if (!Number.isFinite(n)) return null;
    return Math.min(FONT_MAX, Math.max(FONT_MIN, Math.round(n)));
  }

  function cleanFonts(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const feed of Object.keys(FONT_FIELDS)) {
      const src = raw[feed];
      if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
      const fields = {};
      for (const field of FONT_FIELDS[feed]) {
        const px = cleanFontPx(src[field]);
        if (px !== null) fields[field] = px;
      }
      if (Object.keys(fields).length) out[feed] = fields;
    }
    return out;
  }

  const VIEW_ZOOM_MIN = 1;
  const VIEW_ZOOM_MAX = 20;
  const VIEW_ZOOM_DEFAULT = 1;
  const VIEW_ZOOM_PRESETS = Object.freeze([1, 2, 3, 5, 10, 20]);
  const VIEW_ZOOM_SCOPE_KEYS = Object.freeze(['chart', 'dashboard', 'panels', 'sidebar']);
  const DEFAULT_VIEW_ZOOM_SCOPES = Object.freeze({ chart: true, dashboard: true, panels: false, sidebar: false });

  function cleanViewZoom(raw) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return VIEW_ZOOM_DEFAULT;
    if (typeof raw === 'string' && raw.trim() === '') return VIEW_ZOOM_DEFAULT;
    const n = Number(raw);
    if (!Number.isFinite(n)) return VIEW_ZOOM_DEFAULT;
    return Math.round(Math.min(VIEW_ZOOM_MAX, Math.max(VIEW_ZOOM_MIN, n)) * 10) / 10;
  }

  function cleanViewZoomScopes(raw) {
    const out = {};
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
    for (const k of VIEW_ZOOM_SCOPE_KEYS) {
      out[k] = src && typeof src[k] === 'boolean' ? src[k] : DEFAULT_VIEW_ZOOM_SCOPES[k];
    }
    return out;
  }

  const NATIVE_PANE_TRACK_PX_MIN = 120;
  const NATIVE_PANE_TRACK_PX_MAX = 420;
  const NATIVE_PANE_TRACK_WIDTHS = Object.freeze(['auto', 'compact', 'normal', 'wide', 'custom']);
  const NATIVE_PANE_TRACK_FIELDS = Object.freeze(['pct24h', 'mc', 'amount', 'time', 'wallet', 'quickBuy']);
  const DEFAULT_NATIVE_PANE = Object.freeze({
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
    trackBoxPx: 220,
    trackFields: Object.freeze({ pct24h: true, mc: true, amount: true, time: true, wallet: true, quickBuy: true }),
    favPctTop: true,
    favPctBold: true,
    dividers: true,
    navDrawer: true
  });
  const NATIVE_PANE_XXYY_PRESET = Object.freeze({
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
    dividers: true,
    navDrawer: true
  });
  const NATIVE_PANE_HEX_KEYS = Object.freeze(['bg', 'cardBg', 'textColor', 'mutedColor', 'trackTextColor', 'remarkColor', 'greenColor', 'redColor']);
  const NATIVE_PANE_BOOL_KEYS = Object.freeze(['enabled', 'remarkBold', 'greenBold', 'show24h', 'favPctTop', 'favPctBold', 'dividers', 'navDrawer']);

  function cleanNativeHex(raw, fallback = '') {
    if (typeof raw !== 'string') return fallback;
    const s = raw.trim();
    if (s === '') return '';
    return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : fallback;
  }

  function cleanNativeTrackBoxPx(raw) {
    if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') {
      return DEFAULT_NATIVE_PANE.trackBoxPx;
    }
    if (typeof raw === 'string' && raw.trim() === '') {
      return DEFAULT_NATIVE_PANE.trackBoxPx;
    }
    const n = Number(raw);
    if (!Number.isFinite(n)) return DEFAULT_NATIVE_PANE.trackBoxPx;
    return Math.max(NATIVE_PANE_TRACK_PX_MIN, Math.min(NATIVE_PANE_TRACK_PX_MAX, Math.round(n)));
  }

  function cleanNativePane(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
    const out = {};
    for (const k of NATIVE_PANE_BOOL_KEYS) {
      out[k] = src && typeof src[k] === 'boolean' ? src[k] : DEFAULT_NATIVE_PANE[k];
    }
    for (const k of NATIVE_PANE_HEX_KEYS) {
      out[k] = src ? cleanNativeHex(src[k], DEFAULT_NATIVE_PANE[k]) : DEFAULT_NATIVE_PANE[k];
    }
    out.trackBoxWidth = (src && typeof src.trackBoxWidth === 'string' && NATIVE_PANE_TRACK_WIDTHS.includes(src.trackBoxWidth))
      ? src.trackBoxWidth
      : DEFAULT_NATIVE_PANE.trackBoxWidth;
    out.trackBoxPx = cleanNativeTrackBoxPx(src?.trackBoxPx);
    const rawFields = (src && src.trackFields && typeof src.trackFields === 'object' && !Array.isArray(src.trackFields))
      ? src.trackFields
      : null;
    const trackFields = {};
    for (const field of NATIVE_PANE_TRACK_FIELDS) {
      trackFields[field] = rawFields && typeof rawFields[field] === 'boolean'
        ? rawFields[field]
        : DEFAULT_NATIVE_PANE.trackFields[field];
    }
    out.trackFields = trackFields;
    return out;
  }

  function computeUiZoom(rawZoom) {
    const z = cleanViewZoom(rawZoom);
    if (z <= 1) return 1;
    return Math.round((1 - 0.40 * (Math.log(z) / Math.log(20))) * 1000) / 1000;
  }

  function clampWidth(w, fallback = DEFAULT_COL_WIDTH) {
    if (w === undefined || w === null || w === '' || typeof w === 'boolean') return fallback;
    const n = Math.round(Number(w));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(MIN_COL_WIDTH, Math.min(MAX_COL_WIDTH, n));
  }

  const SORT_PERIODS = ['5m', '1h', '24h'];
  const SORT_DIRS = ['none', 'desc', 'asc'];
  const TR_SIDES = ['buy', 'sell', 'transfer_in', 'transfer_out'];
  const CHAIN_FILTERS = [
    'auto', 'all', 'solana', 'bsc', 'base', 'eth', 'elysium',
    'robinhood', 'arc', 'hyperevm', 'stable', 'monad', 'tempo',
    'avalanche', 'abstract', 'megaeth', 'arbitrum', 'ink',
    'unichain', 'story', 'plasma', 'xlayer'
  ];

  const CHAIN_ID_SLUG_MAP = Object.freeze({
    '-1': 'solana', '1': 'eth', '56': 'bsc', '130': 'unichain', '143': 'monad',
    '196': 'xlayer', '988': 'stable', '1514': 'story', '2741': 'abstract', '4217': 'tempo',
    '4326': 'megaeth', '4663': 'robinhood', '5042': 'arc', '8453': 'base', '9745': 'plasma',
    '42161': 'arbitrum', '43114': 'avalanche', '57073': 'ink', '99901': 'elysium', '645749': 'hyperevm'
  });

  function cleanChainFilter(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return 'auto';
    const s = String(raw).trim().toLowerCase().replace(/[\s_-]+/g, '');
    if (!s || s === 'auto' || s === 'follow' || s === 'page') return 'auto';
    if (s === 'all') return 'all';
    if (s === 'sol' || s === 'solana') return 'solana';
    if (s === 'bnb' || s === 'bnbchain' || s === 'bsc') return 'bsc';
    if (s === 'ethereum' || s === 'eth') return 'eth';
    if (s === 'ely' || s === 'lava' || s === 'elysium') return 'elysium';
    if (s === 'rbh' || s === 'robinhood') return 'robinhood';
    if (s === 'uni' || s === 'unichain') return 'unichain';
    if (s === 'abs' || s === 'abstract') return 'abstract';
    if (s === 'avax' || s === 'avalanche') return 'avalanche';
    if (s === 'arb' || s === 'arbitrum') return 'arbitrum';
    if (s === 'hyper' || s === 'hype' || s === 'hyperevm') return 'hyperevm';
    if (s === 'xlayer' || s === 'okb') return 'xlayer';
    const eipM = s.match(/^eip155:(-?\d+)$/);
    if (eipM && Object.hasOwn(CHAIN_ID_SLUG_MAP, eipM[1])) return CHAIN_ID_SLUG_MAP[eipM[1]];
    if (/^-?\d+$/.test(s) && Object.hasOwn(CHAIN_ID_SLUG_MAP, s)) return CHAIN_ID_SLUG_MAP[s];
    return CHAIN_FILTERS.includes(s) ? s : 'auto';
  }

  function cleanTrFilter(raw) {
    let sides;
    if (Array.isArray(raw?.sides)) {
      const set = new Set(raw.sides.filter(s => TR_SIDES.includes(s)));
      sides = TR_SIDES.filter(s => set.has(s));
    } else if (raw?.side === 'buy' || raw?.side === 'sell' || raw?.side === 'transfer_in' || raw?.side === 'transfer_out') {
      sides = [raw.side];
    } else if (raw?.side === 'transfer') {
      sides = ['transfer_in', 'transfer_out'];
    } else {
      sides = [...TR_SIDES];
    }
    let minAmt = '';
    if (raw?.minAmt !== undefined && raw?.minAmt !== null) {
      const s = String(raw.minAmt).trim();
      if (s !== '') {
        const n = Number(s);
        if (Number.isFinite(n) && n >= 0) minAmt = s;
      }
    }
    const amtOn = typeof raw?.amtOn === 'boolean'
      ? raw.amtOn
      : Boolean(minAmt !== '' && Number(minAmt) > 0);
    return { sides, amtOn, minAmt };
  }

  function cleanTokSort(raw) {
    const period = SORT_PERIODS.includes(raw?.period) ? raw.period : '24h';
    const dir = SORT_DIRS.includes(raw?.dir) ? raw.dir : 'none';
    return { period, dir };
  }

  function defaultCols() {
    return [
      {
        id: 'c1',
        tabs: [...feeds],
        active: 'monitor',
        collapsed: false,
        width: 288,
        bg: DEFAULT_COL_BG,
        fonts: {},
        xSub: 'all',
        cfg: false,
        chainFilter: 'auto',
        trFilter: cleanTrFilter(null),
        tokSort: { period: '24h', dir: 'none' }
      }
    ];
  }

  function cleanCols(raw, legacyCollapsed) {
    if (!Array.isArray(raw) || !raw.length) {
      const d = defaultCols();
      if (typeof legacyCollapsed === 'boolean') d[0].collapsed = legacyCollapsed;
      return d;
    }
    return raw.slice(0, 3).map((c, idx) => {
      const tabs = Array.isArray(c?.tabs) ? c.tabs.filter(t => feeds.includes(t)) : [];
      const validTabs = tabs.length ? [...new Set(tabs)] : [...feeds];
      const active = validTabs.includes(c?.active) ? c.active : validTabs[0];
      return {
        id: typeof c?.id === 'string' && c.id ? c.id : 'c' + (idx + 1),
        tabs: validTabs,
        active,
        collapsed: Boolean(c?.collapsed),
        width: clampWidth(c?.width, 288),
        bg: cleanBg(c?.bg),
        fonts: cleanFonts(c?.fonts),
        xSub: c?.xSub === 'mine' ? 'mine' : (c?.xSub === 'rec' ? 'rec' : 'all'),
        cfg: Boolean(c?.cfg),
        chainFilter: cleanChainFilter(c?.chainFilter),
        trFilter: cleanTrFilter(c?.trFilter),
        tokSort: cleanTokSort(c?.tokSort)
      };
    });
  }

  function cleanNavItems(raw) {
    if (!Array.isArray(raw)) return [...defaultNavItems];
    const valid = [...new Set(raw.filter(k => navPool.includes(k)))];
    return valid.length ? valid : ['recent'];
  }

  function cleanFavOrder(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    const seen = new Set();
    for (const entry of raw) {
      if (typeof entry !== 'string') continue;
      const s = entry.trim();
      if (!s || seen.has(s)) continue;
      seen.add(s);
      out.push(s);
      if (out.length >= FAV_ORDER_MAX) break;
    }
    return out;
  }

  function cleanFavNoteText(raw) {
    if (typeof raw !== 'string') return '';
    return raw.replace(/\s+/g, ' ').trim().slice(0, FAV_NOTE_MAX_LEN);
  }

  function cleanFavNotes(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out = {};
    let count = 0;
    for (const [rawKey, rawVal] of Object.entries(raw)) {
      const k = typeof rawKey === 'string' ? rawKey.trim().slice(0, 128) : '';
      if (!k) continue;
      const v = cleanFavNoteText(rawVal);
      if (!v) continue;
      out[k] = v;
      if (++count >= FAV_NOTES_MAX) break;
    }
    return out;
  }

  function getLs() {
    try {
      if (typeof location !== 'undefined' && location?.protocol === 'chrome-extension:') return null;
      const ls = globalThis.localStorage;
      if (ls && typeof ls.getItem === 'function' && typeof ls.setItem === 'function') return ls;
    } catch {}
    return null;
  }

  function readLsJson(key) {
    const ls = getLs();
    if (!ls) return null;
    try {
      const raw = ls.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  let lastColsTs = 0;
  function nextColsTs(floor = 0) {
    const now = Date.now();
    lastColsTs = Math.max(now, lastColsTs + 1, Number(floor) || 0);
    return lastColsTs;
  }
  function observeColsTs(ts) {
    const n = Number(ts);
    if (Number.isFinite(n) && n > lastColsTs && n < Number.MAX_SAFE_INTEGER) {
      lastColsTs = n;
    }
  }

  let colOpChain = Promise.resolve();
  let chromeColsWriteChain = Promise.resolve();
  let latestColsSnapshot = null;
  let scopeOpChain = Promise.resolve();
  let chromeScopesWriteChain = Promise.resolve();
  let latestScopesSnapshot = null;
  const pendingLocalScopeSigs = [];
  let favOrderOpChain = Promise.resolve();
  let chromeFavOrderWriteChain = Promise.resolve();
  let latestFavOrderSnapshot = null;
  const pendingLocalFavOrderSigs = [];
  let favNotesOpChain = Promise.resolve();
  let chromeFavNotesWriteChain = Promise.resolve();
  let latestFavNotesSnapshot = null;
  const pendingLocalFavNotesSigs = [];
  let nativePaneOpChain = Promise.resolve();
  let chromeNativePaneWriteChain = Promise.resolve();
  let latestNativePaneSnapshot = null;
  const pendingLocalNativePaneSigs = [];
  let latestEnabledSnapshot = null;

  function updateLatestColsSnapshot(cols, ts) {
    if (!Array.isArray(cols) || !cols.length) return;
    const t = Number(ts) || nextColsTs();
    observeColsTs(t);
    if (!latestColsSnapshot || t >= latestColsSnapshot.t) {
      latestColsSnapshot = { t, cols: cleanCols(cols) };
    }
  }

  function enqueueColMutation(fn) {
    let writePromise = Promise.resolve();
    const stateDone = colOpChain.then(async () => {
      const patch = await fn();
      if (patch) writePromise = persistColsPatch(patch);
    }, async () => {
      const patch = await fn();
      if (patch) writePromise = persistColsPatch(patch);
    });
    colOpChain = stateDone.catch(() => {});
    return stateDone.then(() => writePromise);
  }

  function enqueueScopeMutation(fn) {
    let writePromise = Promise.resolve();
    const stateDone = scopeOpChain.then(async () => {
      const patch = await fn();
      if (patch) writePromise = persistScopesPatch(patch);
    }, async () => {
      const patch = await fn();
      if (patch) writePromise = persistScopesPatch(patch);
    });
    scopeOpChain = stateDone.catch(() => {});
    return stateDone.then(() => writePromise);
  }

  function enqueueFavOrderMutation(fn) {
    let writePromise = Promise.resolve();
    const stateDone = favOrderOpChain.then(async () => {
      const patch = await fn();
      if (patch) writePromise = persistFavOrderPatch(patch);
    }, async () => {
      const patch = await fn();
      if (patch) writePromise = persistFavOrderPatch(patch);
    });
    favOrderOpChain = stateDone.catch(() => {});
    return stateDone.then(() => writePromise);
  }

  function enqueueFavNotesMutation(fn) {
    let writePromise = Promise.resolve();
    const stateDone = favNotesOpChain.then(async () => {
      const patch = await fn();
      if (patch) writePromise = persistFavNotesPatch(patch);
    }, async () => {
      const patch = await fn();
      if (patch) writePromise = persistFavNotesPatch(patch);
    });
    favNotesOpChain = stateDone.catch(() => {});
    return stateDone.then(() => writePromise);
  }

  function enqueueNativePaneMutation(fn) {
    let writePromise = Promise.resolve();
    const stateDone = nativePaneOpChain.then(async () => {
      const patch = await fn();
      if (patch) writePromise = persistNativePanePatch(patch);
    }, async () => {
      const patch = await fn();
      if (patch) writePromise = persistNativePanePatch(patch);
    });
    nativePaneOpChain = stateDone.catch(() => {});
    return stateDone.then(() => writePromise);
  }

  function writeLsCols(cols, ts = nextColsTs()) {
    const ls = getLs();
    if (!ls) return;
    observeColsTs(ts);
    try {
      ls.setItem(LS_COLS_KEY, JSON.stringify({ v: 1, t: ts, cols }));
    } catch {}
  }

  function readLsColsMeta() {
    const data = readLsJson(LS_COLS_KEY);
    if (!data || typeof data !== 'object') return null;
    const cols = Array.isArray(data) ? data : (Array.isArray(data.cols) ? data.cols : null);
    if (!cols || !cols.length) return null;
    const t = Number(data.t) || 0;
    observeColsTs(t);
    return { t, cols: cleanCols(cols) };
  }

  function writeLsPrefsPatch(patch) {
    if (!patch || typeof patch !== 'object') return;
    if (Object.hasOwn(patch, 'basedbot_enabled') && typeof patch.basedbot_enabled === 'boolean') {
      latestEnabledSnapshot = patch.basedbot_enabled;
    }
    let cleanedCols = null;
    let colsTs = 0;
    if (Object.hasOwn(patch, 'basedbot_sidebarCols') && Array.isArray(patch.basedbot_sidebarCols)) {
      cleanedCols = cleanCols(patch.basedbot_sidebarCols);
      colsTs = Number(patch.basedbot_sidebarColsTs) || nextColsTs();
      updateLatestColsSnapshot(cleanedCols, colsTs);
    }
    const ls = getLs();
    if (!ls) return;
    try {
      const cur = readLsJson(LS_PREFS_KEY);
      const next = { ...(cur && typeof cur === 'object' ? cur : {}), ...patch };
      ls.setItem(LS_PREFS_KEY, JSON.stringify(next));
      if (cleanedCols) {
        writeLsCols(cleanedCols, colsTs);
      }
    } catch {}
  }

  function persistColsPatch(patch) {
    if (!patch || typeof patch !== 'object') return Promise.resolve();
    writeLsPrefsPatch(patch);
    if (Object.hasOwn(patch, 'basedbot_sidebarCols') && Array.isArray(patch.basedbot_sidebarCols)) {
      updateLatestColsSnapshot(patch.basedbot_sidebarCols, Number(patch.basedbot_sidebarColsTs) || nextColsTs());
    }
    if (hasChromeStorage()) {
      const runWrite = async () => {
        try {
          await chrome.storage.local.set(patch);
          if (chrome.storage.onChanged?.addListener) return;
        } catch {}
        for (const w of watchers) w(patch);
      };
      const writeTask = chromeColsWriteChain.then(runWrite, runWrite);
      chromeColsWriteChain = writeTask;
      return writeTask;
    }
    for (const w of watchers) w(patch);
    return Promise.resolve();
  }

  function persistScopesPatch(patch) {
    if (!patch || typeof patch !== 'object') return Promise.resolve();
    const hasScopes = Object.hasOwn(patch, SCOPES_KEY);
    const cleanedScopes = hasScopes ? cleanViewZoomScopes(patch[SCOPES_KEY]) : null;
    if (cleanedScopes) {
      latestScopesSnapshot = cleanedScopes;
      patch = { ...patch, [SCOPES_KEY]: cleanedScopes };
    }
    writeLsPrefsPatch(patch);
    if (hasChromeStorage()) {
      const trackEcho = Boolean(cleanedScopes && chrome.storage.onChanged?.addListener);
      const sig = trackEcho ? JSON.stringify(cleanedScopes) : '';
      if (trackEcho) pendingLocalScopeSigs.push(sig);
      const runWrite = async () => {
        let wrote = false;
        try {
          await chrome.storage.local.set(patch);
          wrote = true;
          if (trackEcho && pendingLocalScopeSigs.includes(sig)) {
            const t = setTimeout(() => {
              const idx = pendingLocalScopeSigs.indexOf(sig);
              if (idx !== -1) pendingLocalScopeSigs.splice(idx, 1);
            }, 500);
            t?.unref?.();
          }
          if (chrome.storage.onChanged?.addListener) return;
        } catch {}
        if (trackEcho && !wrote) {
          const idx = pendingLocalScopeSigs.lastIndexOf(sig);
          if (idx !== -1) pendingLocalScopeSigs.splice(idx, 1);
        }
        for (const w of watchers) w(patch);
      };
      const writeTask = chromeScopesWriteChain.then(runWrite, runWrite);
      chromeScopesWriteChain = writeTask;
      return writeTask;
    }
    for (const w of watchers) w(patch);
    return Promise.resolve();
  }

  function persistFavOrderPatch(patch) {
    if (!patch || typeof patch !== 'object') return Promise.resolve();
    const hasFavOrder = Object.hasOwn(patch, FAV_ORDER_KEY);
    const cleanedOrder = hasFavOrder ? cleanFavOrder(patch[FAV_ORDER_KEY]) : null;
    if (cleanedOrder) {
      latestFavOrderSnapshot = cleanedOrder;
      patch = { ...patch, [FAV_ORDER_KEY]: cleanedOrder };
    }
    writeLsPrefsPatch(patch);
    if (hasChromeStorage()) {
      const trackEcho = Boolean(cleanedOrder && chrome.storage.onChanged?.addListener);
      const sig = trackEcho ? JSON.stringify(cleanedOrder) : '';
      if (trackEcho) pendingLocalFavOrderSigs.push(sig);
      const runWrite = async () => {
        let wrote = false;
        try {
          await chrome.storage.local.set(patch);
          wrote = true;
          if (trackEcho && pendingLocalFavOrderSigs.includes(sig)) {
            const t = setTimeout(() => {
              const idx = pendingLocalFavOrderSigs.indexOf(sig);
              if (idx !== -1) pendingLocalFavOrderSigs.splice(idx, 1);
            }, 500);
            t?.unref?.();
          }
          if (chrome.storage.onChanged?.addListener) return;
        } catch {}
        if (trackEcho && !wrote) {
          const idx = pendingLocalFavOrderSigs.lastIndexOf(sig);
          if (idx !== -1) pendingLocalFavOrderSigs.splice(idx, 1);
        }
        for (const w of watchers) w(patch);
      };
      const writeTask = chromeFavOrderWriteChain.then(runWrite, runWrite);
      chromeFavOrderWriteChain = writeTask;
      return writeTask;
    }
    for (const w of watchers) w(patch);
    return Promise.resolve();
  }

  function persistFavNotesPatch(patch) {
    if (!patch || typeof patch !== 'object') return Promise.resolve();
    const hasFavNotes = Object.hasOwn(patch, FAV_NOTES_KEY);
    const cleanedNotes = hasFavNotes ? cleanFavNotes(patch[FAV_NOTES_KEY]) : null;
    if (cleanedNotes) {
      latestFavNotesSnapshot = cleanedNotes;
      patch = { ...patch, [FAV_NOTES_KEY]: cleanedNotes };
    }
    writeLsPrefsPatch(patch);
    if (hasChromeStorage()) {
      const trackEcho = Boolean(cleanedNotes && chrome.storage.onChanged?.addListener);
      const sig = trackEcho ? JSON.stringify(cleanedNotes) : '';
      if (trackEcho) pendingLocalFavNotesSigs.push(sig);
      const runWrite = async () => {
        let wrote = false;
        try {
          await chrome.storage.local.set(patch);
          wrote = true;
          if (trackEcho && pendingLocalFavNotesSigs.includes(sig)) {
            const t = setTimeout(() => {
              const idx = pendingLocalFavNotesSigs.indexOf(sig);
              if (idx !== -1) pendingLocalFavNotesSigs.splice(idx, 1);
            }, 500);
            t?.unref?.();
          }
          if (chrome.storage.onChanged?.addListener) return;
        } catch {}
        if (trackEcho && !wrote) {
          const idx = pendingLocalFavNotesSigs.lastIndexOf(sig);
          if (idx !== -1) pendingLocalFavNotesSigs.splice(idx, 1);
        }
        for (const w of watchers) w(patch);
      };
      const writeTask = chromeFavNotesWriteChain.then(runWrite, runWrite);
      chromeFavNotesWriteChain = writeTask;
      return writeTask;
    }
    for (const w of watchers) w(patch);
    return Promise.resolve();
  }

  function persistNativePanePatch(patch) {
    if (!patch || typeof patch !== 'object') return Promise.resolve();
    const hasNativePane = Object.hasOwn(patch, NATIVE_PANE_KEY);
    const cleanedPane = hasNativePane ? cleanNativePane(patch[NATIVE_PANE_KEY]) : null;
    if (cleanedPane) {
      latestNativePaneSnapshot = cleanedPane;
      patch = { ...patch, [NATIVE_PANE_KEY]: cleanedPane };
    }
    writeLsPrefsPatch(patch);
    if (hasChromeStorage()) {
      const trackEcho = Boolean(cleanedPane && chrome.storage.onChanged?.addListener);
      const sig = trackEcho ? JSON.stringify(cleanedPane) : '';
      if (trackEcho) pendingLocalNativePaneSigs.push(sig);
      const runWrite = async () => {
        let wrote = false;
        try {
          await chrome.storage.local.set(patch);
          wrote = true;
          if (trackEcho && pendingLocalNativePaneSigs.includes(sig)) {
            const t = setTimeout(() => {
              const idx = pendingLocalNativePaneSigs.indexOf(sig);
              if (idx !== -1) pendingLocalNativePaneSigs.splice(idx, 1);
            }, 500);
            t?.unref?.();
          }
          if (chrome.storage.onChanged?.addListener) return;
        } catch {}
        if (trackEcho && !wrote) {
          const idx = pendingLocalNativePaneSigs.lastIndexOf(sig);
          if (idx !== -1) pendingLocalNativePaneSigs.splice(idx, 1);
        }
        for (const w of watchers) w(patch);
      };
      const writeTask = chromeNativePaneWriteChain.then(runWrite, runWrite);
      chromeNativePaneWriteChain = writeTask;
      return writeTask;
    }
    for (const w of watchers) w(patch);
    return Promise.resolve();
  }

  function hasChromeStorage() {
    return typeof chrome !== 'undefined' && Boolean(chrome?.storage?.local?.get && chrome?.storage?.local?.set);
  }

  async function storageGet(reqKeys) {
    const lsAll = readLsJson(LS_PREFS_KEY);
    const base = {};
    if (lsAll && typeof lsAll === 'object') {
      for (const k of reqKeys) {
        if (k in lsAll) base[k] = lsAll[k];
      }
    }
    let loaded = {};
    let hadChrome = false;
    if (hasChromeStorage()) {
      hadChrome = true;
      try {
        loaded = await chrome.storage.local.get(reqKeys) || {};
      } catch {
        loaded = {};
        hadChrome = false;
      }
    }
    const merged = { ...base, ...loaded };
    const lsCols = readLsColsMeta();
    if (lsCols) {
      const storeHasCols = Array.isArray(loaded.basedbot_sidebarCols) && loaded.basedbot_sidebarCols.length > 0;
      const storeTs = Number(loaded.basedbot_sidebarColsTs) || 0;
      if ((!hadChrome || !storeHasCols) || (lsCols.t > storeTs && lsCols.t > 0)) {
        merged.basedbot_sidebarCols = lsCols.cols;
        merged.basedbot_sidebarColsTs = lsCols.t;
      }
    }
    const mergedHasCols = Array.isArray(merged.basedbot_sidebarCols) && merged.basedbot_sidebarCols.length > 0;
    if (latestColsSnapshot && (!mergedHasCols || latestColsSnapshot.t > (Number(merged.basedbot_sidebarColsTs) || 0))) {
      merged.basedbot_sidebarCols = latestColsSnapshot.cols;
      merged.basedbot_sidebarColsTs = latestColsSnapshot.t;
    }
    observeColsTs(merged.basedbot_sidebarColsTs);
    if (latestScopesSnapshot && reqKeys.includes(SCOPES_KEY)) {
      merged[SCOPES_KEY] = { ...latestScopesSnapshot };
    }
    if (latestFavOrderSnapshot && reqKeys.includes(FAV_ORDER_KEY)) {
      merged[FAV_ORDER_KEY] = [...latestFavOrderSnapshot];
    }
    if (latestFavNotesSnapshot !== null && reqKeys.includes(FAV_NOTES_KEY)) {
      merged[FAV_NOTES_KEY] = { ...latestFavNotesSnapshot };
    }
    if (reqKeys.includes(NATIVE_PANE_KEY)) {
      merged[NATIVE_PANE_KEY] = latestNativePaneSnapshot !== null
        ? cleanNativePane(latestNativePaneSnapshot)
        : cleanNativePane(merged[NATIVE_PANE_KEY]);
    }
    if (reqKeys.includes('basedbot_enabled') && typeof merged.basedbot_enabled === 'boolean') {
      latestEnabledSnapshot = merged.basedbot_enabled;
    }
    return merged;
  }

  async function storageSet(patch) {
    writeLsPrefsPatch(patch);
    if (hasChromeStorage()) {
      try {
        await chrome.storage.local.set(patch);
        if (chrome.storage.onChanged?.addListener) return;
      } catch {}
    }
    for (const w of watchers) w(patch);
  }

  async function watch(fn) {
    let state = {};
    let liveUpdates = {};
    let ready = false;
    let lastEmitSig = '';

    function buildEmitPayload(srcState) {
      const lang = cleanLang(srcState.language);
      const baseMode = srcState.basedbot_mode;
      const modes = Object.fromEntries(parts.map(k => [k, cleanMode(srcState['basedbot_' + k] ?? baseMode)]));
      const opts = Object.fromEntries(optKeys.map(k => [k, cleanOpt(k, srcState['basedbot_' + k])]));
      latestEnabledSnapshot = opts.enabled;
      opts.navItems = cleanNavItems(srcState.basedbot_navItems);
      opts.favOrder = cleanFavOrder(srcState[FAV_ORDER_KEY]);
      opts.favNotes = cleanFavNotes(srcState[FAV_NOTES_KEY]);
      opts.viewZoom = cleanViewZoom(srcState[ZOOM_KEY]);
      opts.viewZoomScopes = cleanViewZoomScopes(srcState[SCOPES_KEY]);
      opts.nativePane = cleanNativePane(srcState[NATIVE_PANE_KEY]);
      opts.sidebarCols = cleanCols(srcState.basedbot_sidebarCols, srcState.basedbot_sidebarCollapsed);
      opts.sidebarCollapsed = opts.sidebarCols.every(c => c.collapsed);
      const set = new Set(Object.values(modes));
      const overall = set.size === 1 ? modes[parts[0]] : 'mixed';
      return { overall, lang, modes, opts };
    }

    function emit(force = false) {
      const payload = buildEmitPayload(state);
      const sig = JSON.stringify(payload);
      if (!force && sig === lastEmitSig) return;
      lastEmitSig = sig;
      fn(payload.overall, payload.lang, payload.modes, payload.opts);
    }

    function applyChanges(ch) {
      let hit = false;
      const patchForLs = {};
      const hasIncomingTs = 'basedbot_sidebarColsTs' in ch;
      const rawTs = hasIncomingTs
        ? (ch.basedbot_sidebarColsTs && typeof ch.basedbot_sidebarColsTs === 'object' && 'newValue' in ch.basedbot_sidebarColsTs
          ? ch.basedbot_sidebarColsTs.newValue
          : ch.basedbot_sidebarColsTs)
        : 0;
      const incomingTs = Number(rawTs) || 0;
      const staleColsUpdate = hasIncomingTs && latestColsSnapshot && incomingTs > 0 && incomingTs < latestColsSnapshot.t;
      if ('basedbot_sidebarColsVer' in ch && !staleColsUpdate) {
        const verVal = ch.basedbot_sidebarColsVer && typeof ch.basedbot_sidebarColsVer === 'object' && 'newValue' in ch.basedbot_sidebarColsVer
          ? ch.basedbot_sidebarColsVer.newValue
          : ch.basedbot_sidebarColsVer;
        state.basedbot_sidebarColsVer = verVal;
        liveUpdates.basedbot_sidebarColsVer = verVal;
        patchForLs.basedbot_sidebarColsVer = verVal;
      }
      if ('basedbot_sidebarColsTs' in ch && !staleColsUpdate) {
        observeColsTs(rawTs);
        state.basedbot_sidebarColsTs = rawTs;
        liveUpdates.basedbot_sidebarColsTs = rawTs;
        patchForLs.basedbot_sidebarColsTs = rawTs;
      }
      for (const key of keys) {
        if (key in ch) {
          const val = ch[key] && typeof ch[key] === 'object' && 'newValue' in ch[key] ? ch[key].newValue : ch[key];
          if (key === 'basedbot_sidebarColsVer' || key === 'basedbot_sidebarColsTs') continue;
          if (staleColsUpdate && (key === 'basedbot_sidebarCols' || key === 'basedbot_sidebarCollapsed' || key === 'basedbot_sidebar')) continue;
          if (key === 'basedbot_sidebarCols' && Array.isArray(val)) {
            const snapTs = hasIncomingTs ? (Number(state.basedbot_sidebarColsTs) || nextColsTs()) : nextColsTs();
            writeLsCols(cleanCols(val), snapTs);
            updateLatestColsSnapshot(val, snapTs);
          }
          if (key === SCOPES_KEY) {
            const cleanedScopes = cleanViewZoomScopes(val);
            const incomingSig = JSON.stringify(cleanedScopes);
            const matchIdx = pendingLocalScopeSigs.indexOf(incomingSig);
            if (matchIdx !== -1) {
              pendingLocalScopeSigs.splice(0, matchIdx + 1);
              if (pendingLocalScopeSigs.length > 0) continue;
            } else {
              pendingLocalScopeSigs.length = 0;
            }
            latestScopesSnapshot = cleanedScopes;
          }
          if (key === FAV_ORDER_KEY) {
            const cleanedOrder = cleanFavOrder(val);
            const incomingSig = JSON.stringify(cleanedOrder);
            const matchIdx = pendingLocalFavOrderSigs.indexOf(incomingSig);
            if (matchIdx !== -1) {
              pendingLocalFavOrderSigs.splice(0, matchIdx + 1);
              if (pendingLocalFavOrderSigs.length > 0) continue;
            } else {
              pendingLocalFavOrderSigs.length = 0;
            }
            latestFavOrderSnapshot = cleanedOrder;
          }
          if (key === FAV_NOTES_KEY) {
            const cleanedNotes = cleanFavNotes(val);
            const incomingSig = JSON.stringify(cleanedNotes);
            const matchIdx = pendingLocalFavNotesSigs.indexOf(incomingSig);
            if (matchIdx !== -1) {
              pendingLocalFavNotesSigs.splice(0, matchIdx + 1);
              if (pendingLocalFavNotesSigs.length > 0) continue;
            } else {
              pendingLocalFavNotesSigs.length = 0;
            }
            latestFavNotesSnapshot = cleanedNotes;
          }
          if (key === NATIVE_PANE_KEY) {
            const cleanedPane = cleanNativePane(val);
            const incomingSig = JSON.stringify(cleanedPane);
            const matchIdx = pendingLocalNativePaneSigs.indexOf(incomingSig);
            if (matchIdx !== -1) {
              pendingLocalNativePaneSigs.splice(0, matchIdx + 1);
              if (pendingLocalNativePaneSigs.length > 0) continue;
            } else {
              pendingLocalNativePaneSigs.length = 0;
            }
            latestNativePaneSnapshot = cleanedPane;
          }
          state[key] = val;
          liveUpdates[key] = val;
          patchForLs[key] = val;
          hit = true;
        }
      }
      if (Object.keys(patchForLs).length) writeLsPrefsPatch(patchForLs);
      if (ready && hit) emit(true);
    }

    function changed(ch, area) {
      if (area !== 'local') return;
      applyChanges(ch);
    }

    const fallbackListener = patch => applyChanges(patch);
    watchers.add(fallbackListener);
    if (hasChromeStorage() && chrome.storage.onChanged?.addListener) {
      chrome.storage.onChanged.addListener(changed);
    }

    const lsAll = readLsJson(LS_PREFS_KEY);
    const lsCols = readLsColsMeta();
    let hadSyncEmit = false;
    if ((lsAll && typeof lsAll === 'object' && Object.keys(lsAll).length > 0) || lsCols || latestColsSnapshot || latestScopesSnapshot || latestFavOrderSnapshot || latestFavNotesSnapshot !== null || latestNativePaneSnapshot !== null) {
      if (lsAll && typeof lsAll === 'object') {
        for (const k of keys) {
          if (k in lsAll) state[k] = lsAll[k];
        }
      }
      if (latestScopesSnapshot) state[SCOPES_KEY] = { ...latestScopesSnapshot };
      if (latestFavOrderSnapshot) state[FAV_ORDER_KEY] = [...latestFavOrderSnapshot];
      if (latestFavNotesSnapshot !== null) state[FAV_NOTES_KEY] = { ...latestFavNotesSnapshot };
      if (latestNativePaneSnapshot !== null) state[NATIVE_PANE_KEY] = cleanNativePane(latestNativePaneSnapshot);
      if (lsCols) {
        const curTs = Number(state.basedbot_sidebarColsTs) || 0;
        const hasCols = Array.isArray(state.basedbot_sidebarCols) && state.basedbot_sidebarCols.length > 0;
        if (!hasCols || (lsCols.t > curTs && lsCols.t > 0)) {
          state.basedbot_sidebarCols = lsCols.cols;
          state.basedbot_sidebarColsTs = lsCols.t;
        }
      }
      if (latestColsSnapshot) {
        const curTs = Number(state.basedbot_sidebarColsTs) || 0;
        const hasCols = Array.isArray(state.basedbot_sidebarCols) && state.basedbot_sidebarCols.length > 0;
        if (!hasCols || latestColsSnapshot.t > curTs) {
          state.basedbot_sidebarCols = latestColsSnapshot.cols;
          state.basedbot_sidebarColsTs = latestColsSnapshot.t;
        }
      }
      observeColsTs(state.basedbot_sidebarColsTs);
      ready = true;
      hadSyncEmit = true;
      emit(true);
    }

    let loaded = {};
    let hadChrome = false;
    if (hasChromeStorage()) {
      hadChrome = true;
      try {
        loaded = (await chrome.storage.local.get(keys)) || {};
      } catch {
        loaded = {};
        hadChrome = false;
      }
    }
    const lsAllAfter = readLsJson(LS_PREFS_KEY);
    const lsColsAfter = readLsColsMeta();
    const baseLoaded = { ...(lsAllAfter && typeof lsAllAfter === 'object' ? lsAllAfter : {}), ...loaded };
    if (lsColsAfter) {
      const storeHasCols = Array.isArray(loaded.basedbot_sidebarCols) && loaded.basedbot_sidebarCols.length > 0;
      const storeTs = Number(loaded.basedbot_sidebarColsTs) || 0;
      if (!hadChrome || !storeHasCols || (lsColsAfter.t > storeTs && lsColsAfter.t > 0)) {
        baseLoaded.basedbot_sidebarCols = lsColsAfter.cols;
        baseLoaded.basedbot_sidebarColsTs = lsColsAfter.t;
      }
    }
    {
      const baseHasCols = Array.isArray(baseLoaded.basedbot_sidebarCols) && baseLoaded.basedbot_sidebarCols.length > 0;
      if (latestColsSnapshot && (!baseHasCols || latestColsSnapshot.t > (Number(baseLoaded.basedbot_sidebarColsTs) || 0))) {
        baseLoaded.basedbot_sidebarCols = latestColsSnapshot.cols;
        baseLoaded.basedbot_sidebarColsTs = latestColsSnapshot.t;
      }
    }
    observeColsTs(baseLoaded.basedbot_sidebarColsTs);
    if (latestScopesSnapshot) baseLoaded[SCOPES_KEY] = { ...latestScopesSnapshot };
    if (latestFavNotesSnapshot !== null) baseLoaded[FAV_NOTES_KEY] = { ...latestFavNotesSnapshot };
    if (latestNativePaneSnapshot !== null) baseLoaded[NATIVE_PANE_KEY] = cleanNativePane(latestNativePaneSnapshot);
    const mergedState = { ...baseLoaded, ...liveUpdates };
    const liveHasCols = Array.isArray(liveUpdates.basedbot_sidebarCols) && liveUpdates.basedbot_sidebarCols.length > 0;
    const baseHasCols = Array.isArray(baseLoaded.basedbot_sidebarCols) && baseLoaded.basedbot_sidebarCols.length > 0;
    const liveColsTs = Number(liveUpdates.basedbot_sidebarColsTs) || 0;
    const baseColsTs = Number(baseLoaded.basedbot_sidebarColsTs) || 0;
    if (liveHasCols && liveColsTs >= baseColsTs) {
      mergedState.basedbot_sidebarCols = liveUpdates.basedbot_sidebarCols;
      mergedState.basedbot_sidebarColsTs = liveUpdates.basedbot_sidebarColsTs;
      if ('basedbot_sidebarColsVer' in liveUpdates) mergedState.basedbot_sidebarColsVer = liveUpdates.basedbot_sidebarColsVer;
    } else if (baseHasCols) {
      mergedState.basedbot_sidebarCols = baseLoaded.basedbot_sidebarCols;
      mergedState.basedbot_sidebarColsTs = baseLoaded.basedbot_sidebarColsTs;
      if ('basedbot_sidebarColsVer' in baseLoaded) mergedState.basedbot_sidebarColsVer = baseLoaded.basedbot_sidebarColsVer;
    } else if (Array.isArray(state.basedbot_sidebarCols) && state.basedbot_sidebarCols.length > 0) {
      mergedState.basedbot_sidebarCols = state.basedbot_sidebarCols;
      mergedState.basedbot_sidebarColsTs = state.basedbot_sidebarColsTs;
    }
    state = mergedState;
    if (Object.keys(state).length) writeLsPrefsPatch(state);
    ready = true;
    emit(!hadSyncEmit);

    return () => {
      watchers.delete(fallbackListener);
      if (hasChromeStorage() && chrome.storage.onChanged?.removeListener) {
        chrome.storage.onChanged.removeListener(changed);
      }
    };
  }

  async function setPart(k, v) {
    if (!parts.includes(k)) return;
    return storageSet({ ['basedbot_' + k]: cleanMode(v) });
  }

  async function setMode(v) {
    const m = cleanMode(v);
    return storageSet(Object.fromEntries(['mode', ...parts].map(k => ['basedbot_' + k, m])));
  }

  async function readColsState() {
    const s = await storageGet(['basedbot_sidebarCols', 'basedbot_sidebarCollapsed', 'basedbot_sidebarColsTs']);
    const prevTs = Number(s.basedbot_sidebarColsTs) || 0;
    observeColsTs(prevTs);
    return {
      cols: cleanCols(s.basedbot_sidebarCols, s.basedbot_sidebarCollapsed),
      prevTs
    };
  }

  function setOpt(k, v) {
    if (!Object.hasOwn(defaults, k)) return Promise.resolve();
    const val = Boolean(v);
    if (k === 'sidebarCollapsed') {
      return enqueueColMutation(async () => {
        const { cols, prevTs } = await readColsState();
        const nextCols = cols.map(c => ({ ...c, collapsed: val }));
        const ts = nextColsTs(prevTs ? prevTs + 1 : 0);
        return {
          basedbot_sidebarCollapsed: val,
          basedbot_sidebarCols: nextCols,
          basedbot_sidebarColsVer: 1,
          basedbot_sidebarColsTs: ts
        };
      });
    }
    return storageSet({ ['basedbot_' + k]: val });
  }

  function getCols() {
    return colOpChain.then(
      () => readColsState().then(s => s.cols),
      () => readColsState().then(s => s.cols)
    );
  }

  function buildColsPatch(cols, floorTs = 0, extra = null) {
    const cleaned = cleanCols(cols);
    const ts = nextColsTs(floorTs);
    return {
      basedbot_sidebar: 'xxyy',
      basedbot_sidebarCollapsed: cleaned.every(c => c.collapsed),
      basedbot_sidebarCols: cleaned,
      basedbot_sidebarColsVer: 1,
      basedbot_sidebarColsTs: ts,
      ...(extra && typeof extra === 'object' ? extra : null)
    };
  }

  function setCols(cols) {
    const patch = buildColsPatch(cols);
    return persistColsPatch(patch);
  }

  function addCol(preferredFeed) {
    return enqueueColMutation(async () => {
      const { cols, prevTs } = await readColsState();
      if (cols.length >= 3) return;
      const used = new Set(cols.map(c => c.active));
      const feed = (preferredFeed && feeds.includes(preferredFeed))
        ? preferredFeed
        : (['twitter', 'track', 'monitor', 'fav', 'trending', 'recent'].find(f => !used.has(f)) || 'twitter');
      cols.push({
        id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4),
        tabs: [...feeds],
        active: feed,
        collapsed: false,
        width: cols[0]?.width || 288,
        bg: DEFAULT_COL_BG,
        fonts: {},
        xSub: 'all',
        cfg: false,
        chainFilter: 'auto',
        trFilter: cleanTrFilter(null),
        tokSort: { period: '24h', dir: 'none' }
      });
      return buildColsPatch(cols, prevTs ? prevTs + 1 : 0);
    });
  }

  function removeCol(colIdOrIndex) {
    return enqueueColMutation(async () => {
      const { cols, prevTs } = await readColsState();
      if (cols.length <= 1) return;
      const next = typeof colIdOrIndex === 'number'
        ? cols.filter((_, idx) => idx !== colIdOrIndex)
        : cols.filter(c => c.id !== colIdOrIndex);
      if (next.length === cols.length || !next.length) return;
      return buildColsPatch(next, prevTs ? prevTs + 1 : 0);
    });
  }

  function updateCol(colIdOrIndex, patch) {
    if (!patch || (typeof patch !== 'object' && typeof patch !== 'function')) return Promise.resolve();
    return enqueueColMutation(async () => {
      const { cols, prevTs } = await readColsState();
      let changed = false;
      const next = cols.map((c, idx) => {
        const hit = typeof colIdOrIndex === 'number' ? idx === colIdOrIndex : c.id === colIdOrIndex;
        if (!hit) return c;
        const upd = typeof patch === 'function' ? patch({ ...c }) : patch;
        if (!upd || typeof upd !== 'object') return c;
        changed = true;
        const nextCol = { ...c, ...upd, id: c.id };
        if ('bg' in upd) nextCol.bg = cleanBg(upd.bg);
        if ('fonts' in upd) nextCol.fonts = cleanFonts(upd.fonts);
        return nextCol;
      });
      if (!changed) return;
      return buildColsPatch(next, prevTs ? prevTs + 1 : 0);
    });
  }

  function setColWidth(colIdOrIndex, width) {
    return updateCol(colIdOrIndex, { width: clampWidth(width, DEFAULT_COL_WIDTH) });
  }

  function setColBg(colIdOrIndex, bg) {
    return updateCol(colIdOrIndex, { bg: cleanBg(bg) });
  }

  function setColFont(colIdOrIndex, feed, field, px) {
    if (!Object.hasOwn(FONT_FIELDS, feed) || !FONT_FIELDS[feed].includes(field)) return Promise.resolve();
    const remove = px === null || px === undefined || px === '';
    const val = remove ? null : cleanFontPx(px);
    if (!remove && val === null) return Promise.resolve();
    return updateCol(colIdOrIndex, c => {
      const fonts = cleanFonts(c.fonts);
      const fields = { ...(fonts[feed] || {}) };
      if (remove) delete fields[field];
      else fields[field] = val;
      if (Object.keys(fields).length) fonts[feed] = fields;
      else delete fonts[feed];
      return { fonts };
    });
  }

  function resetColFonts(colIdOrIndex, feed) {
    if (feed === undefined || feed === null || feed === '') return updateCol(colIdOrIndex, { fonts: {} });
    if (!Object.hasOwn(FONT_FIELDS, feed)) return Promise.resolve();
    return updateCol(colIdOrIndex, c => {
      const fonts = cleanFonts(c.fonts);
      delete fonts[feed];
      return { fonts };
    });
  }

  function buildFeedPresetB(feed) {
    const fields = {};
    for (const field of FONT_FIELDS[feed]) fields[field] = FONT_PRESET_B[field];
    return fields;
  }

  function getColFontPreset(colOrFonts, feed) {
    const rawFonts = (colOrFonts && typeof colOrFonts === 'object' && !Array.isArray(colOrFonts) && 'fonts' in colOrFonts)
      ? colOrFonts.fonts
      : colOrFonts;
    const cleaned = cleanFonts(rawFonts);
    let targetFeeds;
    if (feed === undefined || feed === null || feed === '' || feed === 'all') {
      targetFeeds = Object.keys(FONT_FIELDS);
    } else if (typeof feed === 'string' && Object.hasOwn(FONT_FIELDS, feed)) {
      targetFeeds = [feed];
    } else {
      return '';
    }
    let allB = true;
    let allA = true;
    for (const f of targetFeeds) {
      const feedFonts = cleaned[f] || {};
      for (const field of FONT_FIELDS[f]) {
        const px = Object.hasOwn(feedFonts, field) ? feedFonts[field] : FONT_DEFAULTS[field];
        if (px !== FONT_PRESET_B[field]) allB = false;
        if (px !== FONT_PRESET_A[field]) allA = false;
      }
    }
    if (allB) return 'b';
    if (allA) return 'a';
    return '';
  }

  function applyColFontPreset(colIdOrIndex, presetKey, feed) {
    const key = String(presetKey || '').trim().toLowerCase();
    if (key !== 'a' && key !== 'b') return Promise.resolve();
    if (feed === undefined || feed === null || feed === '' || feed === 'all') {
      if (key === 'a') return updateCol(colIdOrIndex, { fonts: {} });
      const nextFonts = {};
      for (const f of Object.keys(FONT_FIELDS)) nextFonts[f] = buildFeedPresetB(f);
      return updateCol(colIdOrIndex, { fonts: nextFonts });
    }
    if (typeof feed !== 'string' || !Object.hasOwn(FONT_FIELDS, feed)) return Promise.resolve();
    return updateCol(colIdOrIndex, c => {
      const nextFonts = cleanFonts(c.fonts);
      if (key === 'a') delete nextFonts[feed];
      else nextFonts[feed] = buildFeedPresetB(feed);
      return { fonts: nextFonts };
    });
  }

  async function readScopesState() {
    const s = await storageGet([SCOPES_KEY]);
    return cleanViewZoomScopes(s[SCOPES_KEY]);
  }

  function setViewZoom(zoom) {
    return storageSet({ [ZOOM_KEY]: cleanViewZoom(zoom) });
  }

  function setViewZoomScope(scopeKey, enabled) {
    if (!VIEW_ZOOM_SCOPE_KEYS.includes(scopeKey)) return Promise.resolve();
    const val = Boolean(enabled);
    return enqueueScopeMutation(async () => {
      const cur = await readScopesState();
      return { [SCOPES_KEY]: { ...cur, [scopeKey]: val } };
    });
  }

  function setViewZoomScopes(scopes) {
    const next = cleanViewZoomScopes(scopes);
    latestScopesSnapshot = next;
    writeLsPrefsPatch({ [SCOPES_KEY]: next });
    return enqueueScopeMutation(() => ({ [SCOPES_KEY]: next }));
  }

  function setEnabled(enabled) {
    const val = Boolean(enabled);
    latestEnabledSnapshot = val;
    return setOpt('enabled', val);
  }

  function isEnabled() {
    if (typeof latestEnabledSnapshot === 'boolean') return latestEnabledSnapshot;
    const lsAll = readLsJson(LS_PREFS_KEY);
    if (lsAll && typeof lsAll === 'object' && typeof lsAll.basedbot_enabled === 'boolean') {
      latestEnabledSnapshot = lsAll.basedbot_enabled;
      return lsAll.basedbot_enabled;
    }
    return defaults.enabled;
  }

  function setTokenPriceTop(enabled) {
    return setOpt('tokenPriceTop', Boolean(enabled));
  }

  function setTrackToken24h(enabled) {
    return setOpt('trackToken24h', Boolean(enabled));
  }

  function setHeaderToken24h(enabled) {
    return setOpt('headerToken24h', Boolean(enabled));
  }

  function setFavOrder(nextOrder) {
    const cleaned = cleanFavOrder(nextOrder);
    latestFavOrderSnapshot = cleaned;
    writeLsPrefsPatch({ [FAV_ORDER_KEY]: cleaned });
    return enqueueFavOrderMutation(() => ({ [FAV_ORDER_KEY]: cleaned }));
  }

  function setFavNotes(nextNotes) {
    const cleaned = cleanFavNotes(nextNotes);
    latestFavNotesSnapshot = cleaned;
    writeLsPrefsPatch({ [FAV_NOTES_KEY]: cleaned });
    return enqueueFavNotesMutation(() => ({ [FAV_NOTES_KEY]: cleaned }));
  }

  function setFavNote(key, note) {
    const cleanKey = typeof key === 'string' ? key.trim().slice(0, 128) : '';
    if (!cleanKey) return Promise.resolve();
    const seed = cleanFavNotes(latestFavNotesSnapshot ?? (readLsJson(LS_PREFS_KEY)?.[FAV_NOTES_KEY]) ?? {});
    const cleanVal = cleanFavNoteText(note == null ? '' : String(note));
    if (cleanVal) seed[cleanKey] = cleanVal;
    else delete seed[cleanKey];
    const next = cleanFavNotes(seed);
    latestFavNotesSnapshot = next;
    writeLsPrefsPatch({ [FAV_NOTES_KEY]: next });
    return enqueueFavNotesMutation(() => {
      const cur = cleanFavNotes(latestFavNotesSnapshot ?? next);
      if (cleanVal) cur[cleanKey] = cleanVal;
      else delete cur[cleanKey];
      const finalMap = cleanFavNotes(cur);
      latestFavNotesSnapshot = finalMap;
      return { [FAV_NOTES_KEY]: finalMap };
    });
  }

  async function readNativePaneState() {
    const s = await storageGet([NATIVE_PANE_KEY]);
    return cleanNativePane(s[NATIVE_PANE_KEY]);
  }

  function setNativePane(patchOrFull) {
    if (!patchOrFull || typeof patchOrFull !== 'object' || Array.isArray(patchOrFull)) {
      return Promise.resolve();
    }
    return enqueueNativePaneMutation(async () => {
      const cur = await readNativePaneState();
      const nextTrackFields = Object.hasOwn(patchOrFull, 'trackFields')
        ? (patchOrFull.trackFields && typeof patchOrFull.trackFields === 'object' && !Array.isArray(patchOrFull.trackFields)
          ? { ...cur.trackFields, ...patchOrFull.trackFields }
          : patchOrFull.trackFields)
        : { ...cur.trackFields };
      const next = cleanNativePane({
        ...cur,
        ...patchOrFull,
        trackFields: nextTrackFields
      });
      return { [NATIVE_PANE_KEY]: next };
    });
  }

  function applyNativePaneXxyyPreset() {
    return enqueueNativePaneMutation(async () => {
      const cur = await readNativePaneState();
      const next = cleanNativePane({
        ...cur,
        ...NATIVE_PANE_XXYY_PRESET,
        trackBoxWidth: cur.trackBoxWidth,
        trackBoxPx: cur.trackBoxPx,
        trackFields: { ...cur.trackFields }
      });
      return { [NATIVE_PANE_KEY]: next };
    });
  }

  function resetNativePane() {
    return enqueueNativePaneMutation(() => ({
      [NATIVE_PANE_KEY]: cleanNativePane(DEFAULT_NATIVE_PANE)
    }));
  }

  function setLanguage(v) {
    return storageSet({ language: v === 'zh' ? 'zh' : 'en' });
  }

  function reset() {
    return enqueueColMutation(async () => {
      try { await favOrderOpChain; } catch {}
      try { await chromeFavOrderWriteChain; } catch {}
      try { await favNotesOpChain; } catch {}
      try { await chromeFavNotesWriteChain; } catch {}
      try { await nativePaneOpChain; } catch {}
      try { await chromeNativePaneWriteChain; } catch {}
      latestColsSnapshot = null;
      lastColsTs = 0;
      latestScopesSnapshot = null;
      scopeOpChain = Promise.resolve();
      pendingLocalScopeSigs.length = 0;
      latestFavOrderSnapshot = null;
      favOrderOpChain = Promise.resolve();
      pendingLocalFavOrderSigs.length = 0;
      latestFavNotesSnapshot = {};
      favNotesOpChain = Promise.resolve();
      pendingLocalFavNotesSigs.length = 0;
      latestNativePaneSnapshot = cleanNativePane(DEFAULT_NATIVE_PANE);
      nativePaneOpChain = Promise.resolve();
      pendingLocalNativePaneSigs.length = 0;
      latestEnabledSnapshot = defaults.enabled;
      return buildColsPatch(defaultCols(), 0, {
        basedbot_mode: 'xxyy',
        language: defaultLang(),
        ...Object.fromEntries(parts.map(k => ['basedbot_' + k, 'xxyy'])),
        ...Object.fromEntries(optKeys.map(k => ['basedbot_' + k, defaults[k]])),
        basedbot_navItems: [...defaultNavItems],
        [FAV_ORDER_KEY]: [],
        [FAV_NOTES_KEY]: {},
        [ZOOM_KEY]: VIEW_ZOOM_DEFAULT,
        [SCOPES_KEY]: { ...DEFAULT_VIEW_ZOOM_SCOPES },
        [NATIVE_PANE_KEY]: cleanNativePane(DEFAULT_NATIVE_PANE)
      });
    });
  }

  return {
    watch,
    subscribe: watch,
    parts,
    feeds,
    navPool,
    defaultNavItems,
    defaults,
    MIN_COL_WIDTH,
    MAX_COL_WIDTH,
    DEFAULT_COL_WIDTH,
    DEFAULT_COL_BG,
    BG_SWATCHES,
    cleanNavItems,
    cleanFavOrder,
    cleanFavNotes,
    cleanCols,
    CHAIN_FILTERS,
    cleanChainFilter,
    TR_SIDES,
    cleanTrFilter,
    cleanTokSort,
    cleanWidth: clampWidth,
    clampWidth,
    cleanBg,
    FONT_MIN,
    FONT_MAX,
    FONT_FIELDS,
    FONT_DEFAULTS,
    FONT_PRESET_A,
    FONT_PRESET_B,
    FONT_PRESETS,
    cleanFonts,
    getColFontPreset,
    applyColFontPreset,
    VIEW_ZOOM_MIN,
    VIEW_ZOOM_MAX,
    VIEW_ZOOM_DEFAULT,
    VIEW_ZOOM_PRESETS,
    VIEW_ZOOM_SCOPE_KEYS,
    DEFAULT_VIEW_ZOOM_SCOPES,
    cleanViewZoom,
    cleanViewZoomScopes,
    computeUiZoom,
    setViewZoom,
    setViewZoomScope,
    setViewZoomScopes,
    NATIVE_PANE_TRACK_PX_MIN,
    NATIVE_PANE_TRACK_PX_MAX,
    NATIVE_PANE_TRACK_WIDTHS,
    NATIVE_PANE_TRACK_FIELDS,
    DEFAULT_NATIVE_PANE,
    NATIVE_PANE_XXYY_PRESET,
    cleanNativePane,
    setNativePane,
    applyNativePaneXxyyPreset,
    resetNativePane,
    setTokenPriceTop,
    setTrackToken24h,
    setHeaderToken24h,
    setEnabled,
    isEnabled,
    setFavOrder,
    setFavNotes,
    setFavNote,
    part: setPart,
    setPart,
    mode: setMode,
    setMode,
    opt: setOpt,
    setOpt,
    getCols,
    setCols,
    addCol,
    removeCol,
    updateCol,
    setColWidth,
    setColBg,
    setColFont,
    resetColFonts,
    setNavItems: arr => storageSet({ basedbot_navItems: cleanNavItems(arr) }),
    lang: setLanguage,
    setLanguage,
    reset
  };
})();
