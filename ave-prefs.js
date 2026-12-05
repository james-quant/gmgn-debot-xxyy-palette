/* Extension-local Ave.ai preferences. Isolated ave_* storage keys + shared language + localStorage fallback. */
globalThis.xxAvePrefs = (() => {
  const parts = ['surface', 'chart', 'dashboard', 'panels', 'sidebar'];
  const feeds = ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'];
  const navPool = ['recent', 'hold', 'fav', 'hot', 'track', 'social', 'ai'];
  const defaultNavItems = ['recent', 'hold', 'fav', 'hot', 'track', 'social'];
  const defaults = {
    forceDark: false,
    chartDensity: true,
    quickNav: false,
    sidebarCollapsed: false,
    sidebarNewTab: false
  };
  const optKeys = Object.keys(defaults);
  const storageKeyFor = k => (k === 'language' ? 'language' : 'ave_' + k);
  const keys = ['mode', 'language', ...parts, ...optKeys, 'navItems', 'sidebarCols', 'sidebarColsVer', 'sidebarColsTs'].map(storageKeyFor);
  const LS_COLS_KEY = 'xxyy_ave_sidebar_cols_v1';
  const LS_PREFS_KEY = 'xxyy_ave_prefs_v1';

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
  const FONT_DEFAULTS = Object.freeze({ title: 13, mc: 12, price: 12, pct: 12, age: 11, value: 13, maker: 13, side: 12, amount: 13, symbol: 13, time: 11, author: 13, body: 13, meta: 11 });
  const FONT_PRESET_A = Object.freeze({ title: 12, mc: 11, price: 11, pct: 11, age: 10, value: 12, maker: 12, side: 11, amount: 12, symbol: 12, time: 10, author: 12, body: 12, meta: 10 });
  const FONT_PRESET_B = FONT_DEFAULTS;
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
    'auto', 'all', 'solana', 'bsc', 'base', 'eth', 'tron', 'ton',
    'arbitrum', 'polygon', 'avalanche', 'optimism', 'sui', 'xlayer',
    'linea', 'scroll', 'zksync', 'blast', 'mantle', 'sonic', 'bera',
    'monad', 'abstract', 'hyperevm', 'ink', 'unichain', 'cronos',
    'aptos', 'near', 'sei', 'fantom', 'celo', 'pulsechain', 'gnosis',
    'core', 'ronin', 'starknet', 'merlin', 'manta', 'boba', 'metis',
    'kava', 'klaytn', 'zircuit', 'story', 'worldchain', 'soneium',
    'plasma', 'arc', 'stable', 'robinhood', 'osmosis', 'heco'
  ];
  const CHAIN_ALIASES = {
    follow: 'auto',
    page: 'auto',
    sol: 'solana',
    bnb: 'bsc',
    ethereum: 'eth',
    trx: 'tron',
    arb: 'arbitrum',
    op: 'optimism',
    matic: 'polygon',
    avax: 'avalanche',
    okb: 'xlayer'
  };

  function cleanChainFilter(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return 'auto';
    const s = String(raw).trim().toLowerCase();
    if (!s) return 'auto';
    const mapped = CHAIN_ALIASES[s] || s;
    return CHAIN_FILTERS.includes(mapped) ? mapped : 'auto';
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

  function writeLsCols(cols, ts = Date.now()) {
    const ls = getLs();
    if (!ls) return;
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
    return { t, cols: cleanCols(cols) };
  }

  function writeLsPrefsPatch(patch) {
    const ls = getLs();
    if (!ls || !patch || typeof patch !== 'object') return;
    try {
      const cur = readLsJson(LS_PREFS_KEY);
      const next = { ...(cur && typeof cur === 'object' ? cur : {}), ...patch };
      ls.setItem(LS_PREFS_KEY, JSON.stringify(next));
      if (Object.hasOwn(patch, 'ave_sidebarCols') && Array.isArray(patch.ave_sidebarCols)) {
        writeLsCols(cleanCols(patch.ave_sidebarCols), Number(patch.ave_sidebarColsTs) || Date.now());
      }
    } catch {}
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
      const storeHasCols = Array.isArray(loaded.ave_sidebarCols) && loaded.ave_sidebarCols.length > 0;
      const storeTs = Number(loaded.ave_sidebarColsTs) || 0;
      if ((!hadChrome || !storeHasCols) || (lsCols.t > storeTs && lsCols.t > 0)) {
        merged.ave_sidebarCols = lsCols.cols;
        merged.ave_sidebarColsTs = lsCols.t;
      }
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
      const baseMode = srcState.ave_mode;
      const modes = Object.fromEntries(parts.map(k => [k, cleanMode(srcState['ave_' + k] ?? baseMode)]));
      const opts = Object.fromEntries(optKeys.map(k => [k, cleanOpt(k, srcState['ave_' + k])]));
      opts.navItems = cleanNavItems(srcState.ave_navItems);
      opts.sidebarCols = cleanCols(srcState.ave_sidebarCols, srcState.ave_sidebarCollapsed);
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
      if ('ave_sidebarColsVer' in ch) {
        const verVal = ch.ave_sidebarColsVer && typeof ch.ave_sidebarColsVer === 'object' && 'newValue' in ch.ave_sidebarColsVer
          ? ch.ave_sidebarColsVer.newValue
          : ch.ave_sidebarColsVer;
        state.ave_sidebarColsVer = verVal;
        liveUpdates.ave_sidebarColsVer = verVal;
        patchForLs.ave_sidebarColsVer = verVal;
      }
      if ('ave_sidebarColsTs' in ch) {
        const tsVal = ch.ave_sidebarColsTs && typeof ch.ave_sidebarColsTs === 'object' && 'newValue' in ch.ave_sidebarColsTs
          ? ch.ave_sidebarColsTs.newValue
          : ch.ave_sidebarColsTs;
        state.ave_sidebarColsTs = tsVal;
        liveUpdates.ave_sidebarColsTs = tsVal;
        patchForLs.ave_sidebarColsTs = tsVal;
      }
      for (const key of keys) {
        if (key in ch) {
          const val = ch[key] && typeof ch[key] === 'object' && 'newValue' in ch[key] ? ch[key].newValue : ch[key];
          if (key === 'ave_sidebarColsVer' || key === 'ave_sidebarColsTs') continue;
          if (key === 'ave_sidebarCols' && Array.isArray(val)) {
            writeLsCols(cleanCols(val), Number(state.ave_sidebarColsTs) || Date.now());
          }
          state[key] = val;
          liveUpdates[key] = val;
          patchForLs[key] = val;
          hit = true;
        }
      }
      if (Object.keys(patchForLs).length) writeLsPrefsPatch(patchForLs);
      if (ready && hit) emit(false);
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
    if ((lsAll && typeof lsAll === 'object' && Object.keys(lsAll).length > 0) || lsCols) {
      if (lsAll && typeof lsAll === 'object') {
        for (const k of keys) {
          if (k in lsAll) state[k] = lsAll[k];
        }
      }
      if (lsCols) {
        const curTs = Number(state.ave_sidebarColsTs) || 0;
        const hasCols = Array.isArray(state.ave_sidebarCols) && state.ave_sidebarCols.length > 0;
        if (!hasCols || (lsCols.t > curTs && lsCols.t > 0)) {
          state.ave_sidebarCols = lsCols.cols;
          state.ave_sidebarColsTs = lsCols.t;
        }
      }
      ready = true;
      hadSyncEmit = true;
      emit(true);
    }

    const loaded = await storageGet(keys);
    const mergedState = { ...loaded, ...liveUpdates };
    if ((Number(liveUpdates.ave_sidebarColsTs) || 0) >= (Number(loaded.ave_sidebarColsTs) || 0)
      && Array.isArray(liveUpdates.ave_sidebarCols)
      && liveUpdates.ave_sidebarCols.length) {
      mergedState.ave_sidebarCols = liveUpdates.ave_sidebarCols;
      mergedState.ave_sidebarColsTs = liveUpdates.ave_sidebarColsTs;
    } else if (!Array.isArray(mergedState.ave_sidebarCols) && Array.isArray(state.ave_sidebarCols)) {
      mergedState.ave_sidebarCols = state.ave_sidebarCols;
      mergedState.ave_sidebarColsTs = state.ave_sidebarColsTs;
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

  async function getCols() {
    const s = await storageGet(['ave_sidebarCols', 'ave_sidebarCollapsed', 'ave_sidebarColsTs']);
    return cleanCols(s.ave_sidebarCols, s.ave_sidebarCollapsed);
  }

  async function setOpt(k, v) {
    if (!Object.hasOwn(defaults, k)) return;
    const val = Boolean(v);
    if (k === 'sidebarCollapsed') {
      const cols = (await getCols()).map(c => ({ ...c, collapsed: val }));
      const ts = Date.now();
      return storageSet({
        ave_sidebarCollapsed: val,
        ave_sidebarCols: cols,
        ave_sidebarColsVer: 1,
        ave_sidebarColsTs: ts
      });
    }
    return storageSet({ ['ave_' + k]: val });
  }

  async function setCols(cols) {
    const cleaned = cleanCols(cols);
    const ts = Date.now();
    return storageSet({
      ave_sidebar: 'xxyy',
      ave_sidebarCollapsed: cleaned.every(c => c.collapsed),
      ave_sidebarCols: cleaned,
      ave_sidebarColsVer: 1,
      ave_sidebarColsTs: ts
    });
  }

  async function addCol(preferredFeed) {
    const cols = await getCols();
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
    return setCols(cols);
  }

  async function removeCol(colId) {
    const cols = await getCols();
    if (cols.length <= 1) return;
    const next = typeof colId === 'number'
      ? cols.filter((_, idx) => idx !== colId)
      : cols.filter(c => c.id !== colId);
    if (next.length === cols.length || !next.length) return;
    return setCols(next);
  }

  async function updateCol(colIdOrIndex, patch) {
    if (!patch || (typeof patch !== 'object' && typeof patch !== 'function')) return;
    const cols = await getCols();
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
    return setCols(next);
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

  function buildFeedPresetA(feed) {
    const fields = {};
    for (const field of FONT_FIELDS[feed]) fields[field] = FONT_PRESET_A[field];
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
      if (key === 'b') return updateCol(colIdOrIndex, { fonts: {} });
      const nextFonts = {};
      for (const f of Object.keys(FONT_FIELDS)) nextFonts[f] = buildFeedPresetA(f);
      return updateCol(colIdOrIndex, { fonts: nextFonts });
    }
    if (typeof feed !== 'string' || !Object.hasOwn(FONT_FIELDS, feed)) return Promise.resolve();
    return updateCol(colIdOrIndex, c => {
      const nextFonts = cleanFonts(c.fonts);
      if (key === 'b') delete nextFonts[feed];
      else nextFonts[feed] = buildFeedPresetA(feed);
      return { fonts: nextFonts };
    });
  }

  const setPart = (k, v) => parts.includes(k) && storageSet({ ['ave_' + k]: cleanMode(v) });
  const setMode = v => storageSet(Object.fromEntries(['mode', ...parts].map(k => ['ave_' + k, cleanMode(v)])));
  const setLanguage = v => storageSet({ language: v === 'zh' ? 'zh' : 'en' });
  const reset = () => {
    const cols = defaultCols();
    const ts = Date.now();
    return storageSet({
      ave_mode: 'xxyy',
      language: defaultLang(),
      ...Object.fromEntries(parts.map(k => ['ave_' + k, 'xxyy'])),
      ...Object.fromEntries(optKeys.map(k => ['ave_' + k, defaults[k]])),
      ave_navItems: [...defaultNavItems],
      ave_sidebarCols: cols,
      ave_sidebarColsVer: 1,
      ave_sidebarColsTs: ts
    });
  };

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
    cleanCols,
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
    CHAIN_FILTERS,
    cleanChainFilter,
    TR_SIDES,
    cleanTrFilter,
    cleanTokSort,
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
    setNavItems: arr => storageSet({ ave_navItems: cleanNavItems(arr) }),
    lang: setLanguage,
    setLanguage,
    reset
  };
})();
