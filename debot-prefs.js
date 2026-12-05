/* Extension-local DeBot preferences. Isolated debot_* storage keys + shared language + localStorage fallback. */
globalThis.xxDebotPrefs = (() => {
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
  const storageKeyFor = k => (k === 'language' ? 'language' : 'debot_' + k);
  const keys = ['mode', 'language', ...parts, ...optKeys, 'navItems', 'sidebarCols', 'sidebarColsVer', 'sidebarColsTs'].map(storageKeyFor);
  const LS_COLS_KEY = 'xxyy_debot_sidebar_cols_v1';
  const LS_PREFS_KEY = 'xxyy_debot_prefs_v1';

  const cleanMode = v => (v === 'native' ? 'native' : 'xxyy');
  const defaultLang = () => (/^zh\b/i.test(globalThis.navigator?.language || '') ? 'zh' : 'en');
  const cleanLang = v => (v === 'zh' ? 'zh' : v === 'en' ? 'en' : defaultLang());
  const cleanOpt = (k, v) => (typeof v === 'boolean' ? v : defaults[k]);
  const watchers = new Set();

  const MIN_COL_WIDTH = 200;
  const MAX_COL_WIDTH = 620;
  const DEFAULT_COL_WIDTH = 288;

  function clampWidth(w, fallback = DEFAULT_COL_WIDTH) {
    if (w === undefined || w === null || w === '' || typeof w === 'boolean') return fallback;
    const n = Math.round(Number(w));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(MIN_COL_WIDTH, Math.min(MAX_COL_WIDTH, n));
  }

  const SORT_PERIODS = ['5m', '1h', '24h'];
  const SORT_DIRS = ['none', 'desc', 'asc'];
  const TR_SIDES = ['buy', 'sell', 'transfer_in', 'transfer_out'];
  const CHAIN_FILTERS = ['auto', 'all', 'solana', 'bsc', 'base', 'eth', 'robinhood', 'xlayer', 'monad', 'arc', 'stable'];

  function cleanChainFilter(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return 'auto';
    const s = String(raw).trim().toLowerCase();
    if (!s || s === 'auto' || s === 'follow' || s === 'page') return 'auto';
    if (s === 'all') return 'all';
    if (s === 'sol' || s === 'solana') return 'solana';
    if (s === 'bnb' || s === 'bsc') return 'bsc';
    if (s === 'ethereum' || s === 'eth') return 'eth';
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
    if (!ls) return;
    try {
      const cur = readLsJson(LS_PREFS_KEY);
      const next = { ...(cur && typeof cur === 'object' ? cur : {}), ...patch };
      ls.setItem(LS_PREFS_KEY, JSON.stringify(next));
      if (Object.hasOwn(patch, 'debot_sidebarCols') && Array.isArray(patch.debot_sidebarCols)) {
        writeLsCols(cleanCols(patch.debot_sidebarCols), Number(patch.debot_sidebarColsTs) || Date.now());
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
    if (hasChromeStorage()) {
      try {
        loaded = await chrome.storage.local.get(reqKeys) || {};
      } catch {
        loaded = {};
      }
    }
    const merged = { ...base, ...loaded };
    const lsCols = readLsColsMeta();
    if (lsCols) {
      const storeHasCols = Array.isArray(loaded.debot_sidebarCols) && loaded.debot_sidebarCols.length > 0;
      const storeTs = Number(loaded.debot_sidebarColsTs) || 0;
      if (!storeHasCols || (lsCols.t > storeTs && lsCols.t > 0)) {
        merged.debot_sidebarCols = lsCols.cols;
        merged.debot_sidebarColsTs = lsCols.t;
      }
    }
    return merged;
  }

  async function storageSet(patch) {
    writeLsPrefsPatch(patch);
    if (hasChromeStorage()) {
      try {
        await chrome.storage.local.set(patch);
        return;
      } catch {}
    }
    for (const w of watchers) w(patch);
  }

  async function watch(fn) {
    let state = {};
    let ready = false;
    let lastEmitSig = '';

    function buildEmitPayload(srcState) {
      const lang = cleanLang(srcState.language);
      const baseMode = srcState.debot_mode;
      const modes = Object.fromEntries(parts.map(k => [k, cleanMode(srcState['debot_' + k] ?? baseMode)]));
      const opts = Object.fromEntries(optKeys.map(k => [k, cleanOpt(k, srcState['debot_' + k])]));
      opts.navItems = cleanNavItems(srcState.debot_navItems);
      opts.sidebarCols = cleanCols(srcState.debot_sidebarCols, srcState.debot_sidebarCollapsed);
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
      if ('debot_sidebarColsVer' in ch) {
        const verVal = ch.debot_sidebarColsVer && typeof ch.debot_sidebarColsVer === 'object' && 'newValue' in ch.debot_sidebarColsVer
          ? ch.debot_sidebarColsVer.newValue
          : ch.debot_sidebarColsVer;
        state.debot_sidebarColsVer = verVal;
        patchForLs.debot_sidebarColsVer = verVal;
      }
      if ('debot_sidebarColsTs' in ch) {
        const tsVal = ch.debot_sidebarColsTs && typeof ch.debot_sidebarColsTs === 'object' && 'newValue' in ch.debot_sidebarColsTs
          ? ch.debot_sidebarColsTs.newValue
          : ch.debot_sidebarColsTs;
        state.debot_sidebarColsTs = tsVal;
        patchForLs.debot_sidebarColsTs = tsVal;
      }
      for (const key of keys) {
        if (key in ch) {
          const val = ch[key] && typeof ch[key] === 'object' && 'newValue' in ch[key] ? ch[key].newValue : ch[key];
          if (key === 'debot_sidebarColsVer' || key === 'debot_sidebarColsTs') continue;
          if (key === 'debot_sidebarCols' && Array.isArray(val)) {
            writeLsCols(cleanCols(val), Number(state.debot_sidebarColsTs) || Date.now());
          }
          state[key] = val;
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
    if ((lsAll && typeof lsAll === 'object' && Object.keys(lsAll).length > 0) || lsCols) {
      if (lsAll && typeof lsAll === 'object') {
        for (const k of keys) {
          if (k in lsAll) state[k] = lsAll[k];
        }
      }
      if (lsCols) {
        const curTs = Number(state.debot_sidebarColsTs) || 0;
        const hasCols = Array.isArray(state.debot_sidebarCols) && state.debot_sidebarCols.length > 0;
        if (!hasCols || (lsCols.t > curTs && lsCols.t > 0)) {
          state.debot_sidebarCols = lsCols.cols;
          state.debot_sidebarColsTs = lsCols.t;
        }
      }
      ready = true;
      hadSyncEmit = true;
      emit(true);
    }

    const loaded = await storageGet(keys);
    const mergedState = { ...loaded, ...state };
    if ((Number(loaded.debot_sidebarColsTs) || 0) >= (Number(state.debot_sidebarColsTs) || 0) && Array.isArray(loaded.debot_sidebarCols) && loaded.debot_sidebarCols.length) {
      mergedState.debot_sidebarCols = loaded.debot_sidebarCols;
      mergedState.debot_sidebarColsTs = loaded.debot_sidebarColsTs;
    }
    for (const k of keys) {
      if (k in loaded && !Object.hasOwn(state, k)) mergedState[k] = loaded[k];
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

  async function setOpt(k, v) {
    if (!Object.hasOwn(defaults, k)) return;
    const val = Boolean(v);
    if (k === 'sidebarCollapsed') {
      const s = await storageGet(['debot_sidebarCols', 'debot_sidebarCollapsed', 'debot_sidebarColsTs']);
      const cols = cleanCols(s.debot_sidebarCols, s.debot_sidebarCollapsed).map(c => ({ ...c, collapsed: val }));
      const ts = Date.now();
      return storageSet({
        debot_sidebarCollapsed: val,
        debot_sidebarCols: cols,
        debot_sidebarColsVer: 1,
        debot_sidebarColsTs: ts
      });
    }
    return storageSet({ ['debot_' + k]: val });
  }

  async function getCols() {
    const s = await storageGet(['debot_sidebarCols', 'debot_sidebarCollapsed', 'debot_sidebarColsTs']);
    return cleanCols(s.debot_sidebarCols, s.debot_sidebarCollapsed);
  }

  async function setCols(cols) {
    const cleaned = cleanCols(cols);
    const ts = Date.now();
    return storageSet({
      debot_sidebar: 'xxyy',
      debot_sidebarCollapsed: cleaned.every(c => c.collapsed),
      debot_sidebarCols: cleaned,
      debot_sidebarColsVer: 1,
      debot_sidebarColsTs: ts
    });
  }

  async function addCol(preferredFeed) {
    const s = await storageGet(['debot_sidebarCols', 'debot_sidebarCollapsed', 'debot_sidebarColsTs']);
    const cols = cleanCols(s.debot_sidebarCols, s.debot_sidebarCollapsed);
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
      xSub: 'all',
      cfg: false,
      chainFilter: 'auto',
      trFilter: cleanTrFilter(null),
      tokSort: { period: '24h', dir: 'none' }
    });
    return setCols(cols);
  }

  async function removeCol(colIdOrIndex) {
    const cols = await getCols();
    if (cols.length <= 1) return;
    const next = typeof colIdOrIndex === 'number'
      ? cols.filter((_, idx) => idx !== colIdOrIndex)
      : cols.filter(c => c.id !== colIdOrIndex);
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
      return { ...c, ...upd, id: c.id };
    });
    if (!changed) return;
    return setCols(next);
  }

  function setColWidth(colIdOrIndex, width) {
    return updateCol(colIdOrIndex, { width: clampWidth(width, DEFAULT_COL_WIDTH) });
  }

  return {
    watch,
    parts,
    feeds,
    navPool,
    defaultNavItems,
    defaults,
    MIN_COL_WIDTH,
    MAX_COL_WIDTH,
    DEFAULT_COL_WIDTH,
    cleanNavItems,
    cleanCols,
    CHAIN_FILTERS,
    cleanChainFilter,
    TR_SIDES,
    cleanTrFilter,
    cleanTokSort,
    cleanWidth: clampWidth,
    clampWidth,
    part: (k, v) => parts.includes(k) && storageSet({ ['debot_' + k]: cleanMode(v) }),
    mode: v => storageSet(Object.fromEntries(['mode', ...parts].map(k => ['debot_' + k, cleanMode(v)]))),
    opt: setOpt,
    getCols,
    setCols,
    addCol,
    removeCol,
    updateCol,
    setColWidth,
    setNavItems: arr => storageSet({ debot_navItems: cleanNavItems(arr) }),
    lang: v => storageSet({ language: v === 'zh' ? 'zh' : 'en' }),
    reset: () => {
      const cols = defaultCols();
      const ts = Date.now();
      return storageSet({
        debot_mode: 'xxyy',
        language: defaultLang(),
        ...Object.fromEntries(parts.map(k => ['debot_' + k, 'xxyy'])),
        ...Object.fromEntries(optKeys.map(k => ['debot_' + k, defaults[k]])),
        debot_navItems: [...defaultNavItems],
        debot_sidebarCols: cols,
        debot_sidebarColsVer: 1,
        debot_sidebarColsTs: ts
      });
    }
  };
})();
