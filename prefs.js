/* Extension-local preferences. No server, GMGN storage or account state. */
globalThis.xxPrefs = (() => {
  const parts = ['surface', 'chart', 'dashboard', 'wallet', 'sidebar'];
  const feeds = ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'];
  const defaults = {
    enabled: true,
    forceDark: false,
    chartMarks: true,
    chartDensity: true,
    chartWatermark: true,
    walletCompact: false,
    sidebarCollapsed: false,
    sidebarNewTab: false,
    tokenPriceTop: false,
    trackToken24h: true,
    headerToken24h: true
  };
  const optKeys = Object.keys(defaults);
  const ZOOM_KEY = 'viewZoom';
  const SCOPES_KEY = 'viewZoomScopes';
  const FAV_ORDER_KEY = 'favOrder';
  const MAX_FAV_ORDER = 500;
  const FAV_NOTES_KEY = 'favNotes';
  const MAX_FAV_NOTES = 500;
  const MAX_FAV_NOTE_LEN = 120;
  const keys = ['mode', 'language', ...parts, ...optKeys, ZOOM_KEY, SCOPES_KEY, FAV_ORDER_KEY, FAV_NOTES_KEY, 'sidebarCols', 'sidebarColsVer', 'sidebarColsTs'];
  const LS_COLS_KEY = 'xxyy_gmgn_sidebar_cols_v1';
  const LS_PREFS_KEY = 'xxyy_gmgn_prefs_v1';
  const cleanMode = v => (v === 'gmgn' ? 'gmgn' : 'xxyy');
  const defaultLang = () => (/^zh\b/i.test(globalThis.navigator?.language || '') ? 'zh' : 'en');
  const cleanLang = v => (v === 'zh' ? 'zh' : v === 'en' ? 'en' : defaultLang());
  const cleanOpt = (k, v) => (typeof v === 'boolean' ? v : defaults[k]);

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

  function computeUiZoom(rawZoom) {
    const z = cleanViewZoom(rawZoom);
    if (z <= 1) return 1;
    return Math.round((1 - 0.40 * (Math.log(z) / Math.log(20))) * 1000) / 1000;
  }

  function cleanWidth(raw) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return DEFAULT_COL_WIDTH;
    const n = Number(raw);
    if (!Number.isFinite(n)) return DEFAULT_COL_WIDTH;
    return Math.min(MAX_COL_WIDTH, Math.max(MIN_COL_WIDTH, Math.round(n)));
  }

  const SORT_PERIODS = ['5m', '1h', '24h'];
  const SORT_DIRS = ['none', 'desc', 'asc'];
  const TR_SIDES = ['buy', 'sell', 'transfer_in', 'transfer_out'];
  const CHAIN_FILTERS = ['auto', 'all', 'sol', 'bsc', 'base', 'eth', 'arb', 'tron', 'sui', 'ton'];
  const CHAIN_ALIASES = {
    solana: 'sol',
    bnb: 'bsc',
    ethereum: 'eth',
    arbitrum: 'arb',
    trx: 'tron'
  };

  function cleanChainFilter(raw) {
    const s = String(raw || '').trim().toLowerCase();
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
    const amtRaw = raw?.minAmt != null ? String(raw.minAmt).trim() : '';
    let minAmt = '';
    if (amtRaw !== '') {
      const num = Number(amtRaw);
      if (Number.isFinite(num) && num >= 0) minAmt = amtRaw;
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
      { id: 'c1', tabs: [...feeds], active: 'monitor', collapsed: false, width: DEFAULT_COL_WIDTH, bg: DEFAULT_COL_BG, fonts: {}, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: cleanTrFilter(null), tokSort: { period: '24h', dir: 'none' } }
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
      const validTabs = tabs.length ? [...new Set(tabs)] : ['monitor'];
      const active = validTabs.includes(c?.active) ? c.active : validTabs[0];
      return {
        id: typeof c?.id === 'string' && c.id ? c.id : 'c' + (idx + 1),
        tabs: validTabs,
        active,
        collapsed: Boolean(c?.collapsed),
        width: cleanWidth(c?.width),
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

  function cleanFavOrder(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    const seen = new Set();
    for (let i = 0; i < raw.length && out.length < MAX_FAV_ORDER; i++) {
      const k = typeof raw[i] === 'string' ? raw[i].trim() : '';
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(k);
    }
    return out;
  }

  function cleanFavNoteText(raw) {
    if (typeof raw !== 'string') return '';
    return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_FAV_NOTE_LEN);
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
      if (++count >= MAX_FAV_NOTES) break;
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

  function readLsColsMeta() {
    const ls = getLs();
    if (!ls) return null;
    try {
      const raw = ls.getItem(LS_COLS_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      const cols = Array.isArray(data) ? data : (Array.isArray(data.cols) ? data.cols : null);
      if (!cols || !cols.length) return null;
      const t = Number(data.t) || 0;
      observeColsTs(t);
      return { t, cols: cleanCols(cols) };
    } catch {
      return null;
    }
  }

  function writeLsCols(cols, ts = nextColsTs()) {
    const ls = getLs();
    if (!ls) return;
    observeColsTs(ts);
    try {
      ls.setItem(LS_COLS_KEY, JSON.stringify({ v: 1, t: ts, cols }));
    } catch {}
  }

  function readLsPrefs() {
    const ls = getLs();
    if (!ls) return null;
    try {
      const raw = ls.getItem(LS_PREFS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  const watchers = new Set();
  let latestEnabled = (() => {
    const ls = readLsPrefs();
    return typeof ls?.enabled === 'boolean' ? ls.enabled : defaults.enabled;
  })();

  function syncEnabledState(val) {
    const next = typeof val === 'boolean' ? val : defaults.enabled;
    const changed = latestEnabled !== next;
    latestEnabled = next;
    if (changed) globalThis.xxWalletRemarks?.syncEnabled?.(next);
    return next;
  }

  function writeLsPrefsPatch(patch) {
    if (!patch || typeof patch !== 'object') return;
    let cleanedCols = null;
    let colsTs = 0;
    if (Object.hasOwn(patch, 'sidebarCols') && Array.isArray(patch.sidebarCols)) {
      cleanedCols = cleanCols(patch.sidebarCols);
      colsTs = Number(patch.sidebarColsTs) || nextColsTs();
      updateLatestColsSnapshot(cleanedCols, colsTs);
    }
    const ls = getLs();
    if (!ls) return;
    try {
      const cur = readLsPrefs() || {};
      const next = { ...cur, ...patch };
      ls.setItem(LS_PREFS_KEY, JSON.stringify(next));
      if (cleanedCols) {
        writeLsCols(cleanedCols, colsTs);
      }
    } catch {}
  }

  function persistColsPatch(patch) {
    if (!patch || typeof patch !== 'object') return Promise.resolve();
    writeLsPrefsPatch(patch);
    if (Object.hasOwn(patch, 'sidebarCols') && Array.isArray(patch.sidebarCols)) {
      updateLatestColsSnapshot(patch.sidebarCols, Number(patch.sidebarColsTs) || nextColsTs());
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

  function hasChromeStorage() {
    return typeof chrome !== 'undefined' && Boolean(chrome?.storage?.local?.get && chrome?.storage?.local?.set);
  }

  async function storageGet(reqKeys) {
    const lsPrefs = readLsPrefs();
    const base = {};
    if (lsPrefs && typeof lsPrefs === 'object') {
      for (const k of reqKeys) {
        if (k in lsPrefs) base[k] = lsPrefs[k];
      }
    }
    let loaded = {};
    let hadChrome = false;
    if (hasChromeStorage()) {
      hadChrome = true;
      try {
        loaded = (await chrome.storage.local.get(reqKeys)) || {};
      } catch {
        loaded = {};
        hadChrome = false;
      }
    }
    const merged = { ...base, ...loaded };
    const lsCols = readLsColsMeta();
    if (lsCols) {
      const storeHasCols = Array.isArray(loaded.sidebarCols) && loaded.sidebarCols.length > 0;
      const storeTs = Number(loaded.sidebarColsTs) || 0;
      if ((!hadChrome || !storeHasCols) || (lsCols.t > storeTs && lsCols.t > 0)) {
        merged.sidebarCols = lsCols.cols;
        merged.sidebarColsTs = lsCols.t;
      }
    }
    const mergedHasCols = Array.isArray(merged.sidebarCols) && merged.sidebarCols.length > 0;
    if (latestColsSnapshot && (!mergedHasCols || latestColsSnapshot.t > (Number(merged.sidebarColsTs) || 0))) {
      merged.sidebarCols = latestColsSnapshot.cols;
      merged.sidebarColsTs = latestColsSnapshot.t;
    }
    observeColsTs(merged.sidebarColsTs);
    if (latestScopesSnapshot && reqKeys.includes(SCOPES_KEY)) {
      merged[SCOPES_KEY] = { ...latestScopesSnapshot };
    }
    if (latestFavOrderSnapshot !== null && reqKeys.includes(FAV_ORDER_KEY)) {
      merged[FAV_ORDER_KEY] = [...latestFavOrderSnapshot];
    }
    if (latestFavNotesSnapshot !== null && reqKeys.includes(FAV_NOTES_KEY)) {
      merged[FAV_NOTES_KEY] = { ...latestFavNotesSnapshot };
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

  function buildEmitPayload(srcState) {
    const lang = cleanLang(srcState.language);
    const modes = Object.fromEntries(parts.map(k => [k, cleanMode(srcState[k] ?? srcState.mode)]));
    const opts = Object.fromEntries(optKeys.map(k => [k, cleanOpt(k, srcState[k])]));
    opts.viewZoom = cleanViewZoom(srcState[ZOOM_KEY]);
    opts.viewZoomScopes = cleanViewZoomScopes(srcState[SCOPES_KEY]);
    opts.favOrder = cleanFavOrder(srcState[FAV_ORDER_KEY]);
    opts.favNotes = cleanFavNotes(srcState[FAV_NOTES_KEY]);
    opts.sidebarCols = cleanCols(srcState.sidebarCols, srcState.sidebarCollapsed);
    opts.sidebarCollapsed = opts.sidebarCols.every(c => c.collapsed);
    const set = new Set(Object.values(modes));
    const overall = set.size === 1 ? modes[parts[0]] : 'mixed';
    return { overall, lang, modes, opts };
  }

  async function watch(fn) {
    let state = {};
    let liveUpdates = {};
    let ready = false;
    let migrationEcho = '';
    let lastEmitSig = '';
    function emit(force = false) {
      const payload = buildEmitPayload(state);
      syncEnabledState(payload.opts.enabled);
      const sig = JSON.stringify(payload);
      if (!force && sig === lastEmitSig) return;
      lastEmitSig = sig;
      fn(payload.overall, payload.lang, payload.modes, payload.opts);
    }
    function applyChanges(ch) {
      let hit = false;
      const patchForLs = {};
      const hasIncomingTs = 'sidebarColsTs' in ch;
      const rawTs = hasIncomingTs
        ? (ch.sidebarColsTs && typeof ch.sidebarColsTs === 'object' && 'newValue' in ch.sidebarColsTs
          ? ch.sidebarColsTs.newValue
          : ch.sidebarColsTs)
        : 0;
      const incomingTs = Number(rawTs) || 0;
      const staleColsUpdate = hasIncomingTs && latestColsSnapshot && incomingTs > 0 && incomingTs < latestColsSnapshot.t;
      if ('sidebarColsVer' in ch && !staleColsUpdate) {
        const verVal = ch.sidebarColsVer && typeof ch.sidebarColsVer === 'object' && 'newValue' in ch.sidebarColsVer
          ? ch.sidebarColsVer.newValue
          : ch.sidebarColsVer;
        state.sidebarColsVer = verVal;
        liveUpdates.sidebarColsVer = verVal;
        patchForLs.sidebarColsVer = verVal;
      }
      if ('sidebarColsTs' in ch && !staleColsUpdate) {
        observeColsTs(rawTs);
        state.sidebarColsTs = rawTs;
        liveUpdates.sidebarColsTs = rawTs;
        patchForLs.sidebarColsTs = rawTs;
      }
      for (const key of keys) {
        if (key in ch) {
          const nextVal = ch[key] && typeof ch[key] === 'object' && 'newValue' in ch[key] ? ch[key].newValue : ch[key];
          if (key === 'sidebarColsVer' || key === 'sidebarColsTs') continue;
          if (staleColsUpdate && (key === 'sidebarCols' || key === 'sidebarCollapsed' || key === 'sidebar')) continue;
          if (key === 'sidebarCols' && migrationEcho && JSON.stringify(nextVal) === migrationEcho) {
            migrationEcho = '';
            state[key] = nextVal;
            liveUpdates[key] = nextVal;
            patchForLs[key] = nextVal;
            updateLatestColsSnapshot(nextVal, Number(state.sidebarColsTs) || nextColsTs());
            continue;
          }
          if (key === 'sidebarCols' && Array.isArray(nextVal)) {
            const snapTs = hasIncomingTs ? (Number(state.sidebarColsTs) || nextColsTs()) : nextColsTs();
            writeLsCols(cleanCols(nextVal), snapTs);
            updateLatestColsSnapshot(nextVal, snapTs);
          }
          if (key === SCOPES_KEY) {
            const cleanedScopes = cleanViewZoomScopes(nextVal);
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
            const cleanedOrder = cleanFavOrder(nextVal);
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
            const cleanedNotes = cleanFavNotes(nextVal);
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
          state[key] = nextVal;
          liveUpdates[key] = nextVal;
          patchForLs[key] = nextVal;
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

    const lsPrefs = readLsPrefs();
    const lsCols = readLsColsMeta();
    let hadSyncEmit = false;
    if ((lsPrefs && Object.keys(lsPrefs).length > 0) || lsCols || latestColsSnapshot || latestScopesSnapshot || latestFavOrderSnapshot !== null || latestFavNotesSnapshot !== null) {
      if (lsPrefs) state = { ...lsPrefs };
      if (latestScopesSnapshot) state[SCOPES_KEY] = { ...latestScopesSnapshot };
      if (latestFavOrderSnapshot !== null) state[FAV_ORDER_KEY] = [...latestFavOrderSnapshot];
      if (latestFavNotesSnapshot !== null) state[FAV_NOTES_KEY] = { ...latestFavNotesSnapshot };
      if (lsCols) {
        const stateTs = Number(state.sidebarColsTs) || 0;
        const hasCols = Array.isArray(state.sidebarCols) && state.sidebarCols.length > 0;
        if (!hasCols || (lsCols.t > stateTs && lsCols.t > 0)) {
          state.sidebarCols = lsCols.cols;
          state.sidebarColsTs = lsCols.t;
          state.sidebarColsVer = 3;
        }
      }
      if (latestColsSnapshot) {
        const stateTs = Number(state.sidebarColsTs) || 0;
        const hasCols = Array.isArray(state.sidebarCols) && state.sidebarCols.length > 0;
        if (!hasCols || latestColsSnapshot.t > stateTs) {
          state.sidebarCols = latestColsSnapshot.cols;
          state.sidebarColsTs = latestColsSnapshot.t;
          state.sidebarColsVer = 3;
        }
      }
      observeColsTs(state.sidebarColsTs);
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
    const lsPrefsAfter = readLsPrefs();
    const lsColsAfter = readLsColsMeta();
    const baseLoaded = { ...(lsPrefsAfter || {}), ...loaded };
    if (lsColsAfter) {
      const storeHasCols = Array.isArray(loaded.sidebarCols) && loaded.sidebarCols.length > 0;
      const storeTs = Number(loaded.sidebarColsTs) || 0;
      if (!hadChrome || !storeHasCols || (lsColsAfter.t > storeTs && lsColsAfter.t > 0)) {
        baseLoaded.sidebarCols = lsColsAfter.cols;
        baseLoaded.sidebarColsTs = lsColsAfter.t;
        baseLoaded.sidebarColsVer = 3;
      }
    }
    {
      const baseHasCols = Array.isArray(baseLoaded.sidebarCols) && baseLoaded.sidebarCols.length > 0;
      if (latestColsSnapshot && (!baseHasCols || latestColsSnapshot.t > (Number(baseLoaded.sidebarColsTs) || 0))) {
        baseLoaded.sidebarCols = latestColsSnapshot.cols;
        baseLoaded.sidebarColsTs = latestColsSnapshot.t;
        baseLoaded.sidebarColsVer = 3;
      }
    }
    observeColsTs(baseLoaded.sidebarColsTs);
    if (latestScopesSnapshot) baseLoaded[SCOPES_KEY] = { ...latestScopesSnapshot };
    if (latestFavOrderSnapshot !== null) baseLoaded[FAV_ORDER_KEY] = [...latestFavOrderSnapshot];
    if (latestFavNotesSnapshot !== null) baseLoaded[FAV_NOTES_KEY] = { ...latestFavNotesSnapshot };
    // Preserve any newer storage changes or in-session edits that landed while get() was awaiting
    const mergedState = { ...baseLoaded, ...liveUpdates };
    const liveHasCols = Array.isArray(liveUpdates.sidebarCols) && liveUpdates.sidebarCols.length > 0;
    const baseHasCols = Array.isArray(baseLoaded.sidebarCols) && baseLoaded.sidebarCols.length > 0;
    const liveColsTs = Number(liveUpdates.sidebarColsTs) || 0;
    const baseColsTs = Number(baseLoaded.sidebarColsTs) || 0;
    if (liveHasCols && liveColsTs >= baseColsTs) {
      mergedState.sidebarCols = liveUpdates.sidebarCols;
      mergedState.sidebarColsTs = liveUpdates.sidebarColsTs;
      if ('sidebarColsVer' in liveUpdates) mergedState.sidebarColsVer = liveUpdates.sidebarColsVer;
    } else if (baseHasCols) {
      mergedState.sidebarCols = baseLoaded.sidebarCols;
      mergedState.sidebarColsTs = baseLoaded.sidebarColsTs;
      if ('sidebarColsVer' in baseLoaded) mergedState.sidebarColsVer = baseLoaded.sidebarColsVer;
    } else if (Array.isArray(state.sidebarCols) && state.sidebarCols.length > 0) {
      mergedState.sidebarCols = state.sidebarCols;
      mergedState.sidebarColsTs = state.sidebarColsTs;
      if ('sidebarColsVer' in state) mergedState.sidebarColsVer = state.sidebarColsVer || 3;
    }
    state = mergedState;
    if (state.sidebarColsVer !== 3 && Array.isArray(state.sidebarCols) && state.sidebarCols.length) {
      const t0 = state.sidebarCols[0]?.tabs;
      const isLegacy3 = Array.isArray(t0) && t0.length === 3 && t0[0] === 'monitor' && t0[1] === 'track' && t0[2] === 'fav';
      const isLegacy4 = Array.isArray(t0) && t0.length === 4 && t0[0] === 'monitor' && t0[1] === 'track' && t0[2] === 'fav' && t0[3] === 'trending';
      if (isLegacy3 || isLegacy4) {
        const upgraded = state.sidebarCols.map((c, idx) => (idx === 0 ? { ...c, tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'] } : c));
        const prevTs = Number(state.sidebarColsTs) || 0;
        const ts = nextColsTs(prevTs ? prevTs + 1 : 0);
        state.sidebarCols = upgraded;
        state.sidebarColsVer = 3;
        state.sidebarColsTs = ts;
        migrationEcho = JSON.stringify(upgraded);
        writeLsCols(upgraded, ts);
        updateLatestColsSnapshot(upgraded, ts);
        try {
          await chrome.storage.local.set({ sidebarCols: upgraded, sidebarColsVer: 3, sidebarColsTs: ts });
        } catch {}
      }
    }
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

  async function readColsState() {
    const s = await storageGet(['sidebarCols', 'sidebarCollapsed', 'sidebarColsTs']);
    const prevTs = Number(s.sidebarColsTs) || 0;
    observeColsTs(prevTs);
    return {
      cols: cleanCols(s.sidebarCols, s.sidebarCollapsed),
      prevTs
    };
  }

  function getCols() {
    return colOpChain.then(
      () => readColsState().then(s => s.cols),
      () => readColsState().then(s => s.cols)
    );
  }

  function setOpt(k, v) {
    if (!Object.hasOwn(defaults, k)) return Promise.resolve();
    const val = Boolean(v);
    if (k === 'enabled') syncEnabledState(val);
    if (k === 'sidebarCollapsed') {
      return enqueueColMutation(async () => {
        const { cols, prevTs } = await readColsState();
        const nextCols = cols.map(c => ({ ...c, collapsed: val }));
        const ts = nextColsTs(prevTs ? prevTs + 1 : 0);
        return {
          sidebarCollapsed: val,
          sidebarCols: nextCols,
          sidebarColsTs: ts
        };
      });
    }
    return storageSet({ [k]: val });
  }

  function buildColsPatch(cols, floorTs = 0, extra = null) {
    const cleaned = cleanCols(cols);
    const ts = nextColsTs(floorTs);
    return {
      sidebar: 'xxyy',
      sidebarCollapsed: cleaned.every(c => c.collapsed),
      sidebarCols: cleaned,
      sidebarColsVer: 3,
      sidebarColsTs: ts,
      ...(extra && typeof extra === 'object' ? extra : null)
    };
  }

  function setCols(cols) {
    const syncPatch = buildColsPatch(cols);
    writeLsPrefsPatch(syncPatch);
    return enqueueColMutation(async () => {
      const { prevTs } = await readColsState();
      return buildColsPatch(cols, prevTs ? prevTs + 1 : 0);
    });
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
        width: cols[0]?.width || DEFAULT_COL_WIDTH,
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
    return updateCol(colIdOrIndex, { width: cleanWidth(width) });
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
    const seed = cleanFavNotes(latestFavNotesSnapshot ?? (readLsPrefs()?.[FAV_NOTES_KEY]) ?? {});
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

  function setTokenPriceTop(enabled) {
    return setOpt('tokenPriceTop', Boolean(enabled));
  }

  function setTrackToken24h(enabled) {
    return setOpt('trackToken24h', Boolean(enabled));
  }

  function setHeaderToken24h(enabled) {
    return setOpt('headerToken24h', Boolean(enabled));
  }

  function setEnabled(enabled) {
    return setOpt('enabled', Boolean(enabled));
  }

  function isEnabled() {
    return latestEnabled;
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

  return {
    watch,
    parts,
    feeds,
    defaults,
    MIN_COL_WIDTH,
    MAX_COL_WIDTH,
    DEFAULT_COL_WIDTH,
    DEFAULT_COL_BG,
    BG_SWATCHES,
    cleanCols,
    cleanWidth,
    clampWidth: cleanWidth,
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
    TR_SIDES,
    CHAIN_FILTERS,
    cleanChainFilter,
    cleanTrFilter,
    cleanTokSort,
    VIEW_ZOOM_MIN,
    VIEW_ZOOM_MAX,
    VIEW_ZOOM_DEFAULT,
    VIEW_ZOOM_PRESETS,
    VIEW_ZOOM_SCOPE_KEYS,
    DEFAULT_VIEW_ZOOM_SCOPES,
    cleanViewZoom,
    cleanViewZoomScopes,
    cleanFavOrder,
    setFavOrder,
    cleanFavNotes,
    setFavNotes,
    setFavNote,
    computeUiZoom,
    setViewZoom,
    setViewZoomScope,
    setViewZoomScopes,
    setTokenPriceTop,
    setTrackToken24h,
    setHeaderToken24h,
    setEnabled,
    isEnabled,
    part: (k, v) => {
      if (!parts.includes(k)) return false;
      return storageSet({ [k]: cleanMode(v) });
    },
    mode: v => {
      const patch = Object.fromEntries(['mode', ...parts].map(k => [k, cleanMode(v)]));
      return storageSet(patch);
    },
    opt: setOpt,
    getCols,
    setCols,
    addCol,
    removeCol,
    updateCol,
    setColWidth,
    setColBg,
    setColFont,
    resetColFonts,
    lang: v => storageSet({ language: v === 'zh' ? 'zh' : 'en' }),
    reset: () => enqueueColMutation(() => {
      syncEnabledState(true);
      latestColsSnapshot = null;
      lastColsTs = 0;
      latestScopesSnapshot = null;
      scopeOpChain = Promise.resolve();
      pendingLocalScopeSigs.length = 0;
      latestFavOrderSnapshot = [];
      favOrderOpChain = Promise.resolve();
      pendingLocalFavOrderSigs.length = 0;
      latestFavNotesSnapshot = {};
      favNotesOpChain = Promise.resolve();
      pendingLocalFavNotesSigs.length = 0;
      return buildColsPatch(defaultCols(), 0, {
        mode: 'xxyy',
        language: defaultLang(),
        ...Object.fromEntries(parts.map(k => [k, 'xxyy'])),
        ...defaults,
        [ZOOM_KEY]: VIEW_ZOOM_DEFAULT,
        [SCOPES_KEY]: { ...DEFAULT_VIEW_ZOOM_SCOPES },
        [FAV_ORDER_KEY]: [],
        [FAV_NOTES_KEY]: {}
      });
    })
  };
})();

/* Read-only GMGN IndexedDB wallet remark hydrator (active only on gmgn.ai). */
globalThis.xxWalletRemarks = (() => {
  const map = new Map();
  const KEY_RE = /^(?:mark_wallet_v1_|go_remark)/i;
  let inflight = null;

  function isGmgnHost() {
    return typeof indexedDB !== 'undefined'
      && typeof location !== 'undefined'
      && /(?:^|\.)gmgn\.ai$/i.test(location.hostname || '');
  }

  function extractAddr(input) {
    if (typeof input !== 'string') return '';
    const clean = input.split(/[?#]/)[0].trim();
    if (!clean) return '';
    const m = clean.match(/\/(?:address|wallet)\/([^/?#]+)/i);
    if (m && m[1]) return m[1];
    if (clean.length >= 20 && /^[^/\s?#:]+$/.test(clean)) return clean;
    return '';
  }

  function ingestMap(rawObj, targetMap = map) {
    if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) return 0;
    let changed = 0;
    for (const [rawKey, rawVal] of Object.entries(rawObj)) {
      const trimmedKey = String(rawKey || '').trim();
      const addr = extractAddr(trimmedKey) || (/^[^/\s?#:]+$/.test(trimmedKey) ? trimmedKey : '');
      if (!addr) continue;
      let mark = '';
      let color = '';
      if (typeof rawVal === 'string') {
        mark = rawVal.trim();
      } else if (rawVal && typeof rawVal === 'object') {
        if (typeof rawVal.mark === 'string') mark = rawVal.mark.trim();
        if (typeof rawVal.color === 'string') color = rawVal.color.trim();
      }
      if (!mark) continue;
      const lower = addr.toLowerCase();
      const prevExact = targetMap.get(addr);
      const prevLower = lower !== addr ? targetMap.get(lower) : prevExact;
      const sameExact = prevExact && prevExact.mark === mark && prevExact.color === color;
      const sameLower = prevLower && prevLower.mark === mark && prevLower.color === color;
      if (!sameExact || !sameLower) {
        const entry = { mark, color };
        targetMap.set(addr, entry);
        if (lower !== addr) targetMap.set(lower, entry);
        changed++;
      }
    }
    return changed;
  }

  function getEntry(addrOrHref) {
    const addr = extractAddr(addrOrHref);
    if (!addr) return null;
    const hit = map.get(addr) || map.get(addr.toLowerCase());
    return hit ? { mark: hit.mark, color: hit.color } : null;
  }

  function get(addrOrHref) {
    return getEntry(addrOrHref)?.mark || '';
  }

  function normalizeStoreVal(val, key) {
    if (typeof val === 'string') {
      try { val = JSON.parse(val); } catch { return null; }
    }
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      if ((val.key === key || val.id === key || val.name === key) && val.value != null) {
        return normalizeStoreVal(val.value, key);
      }
    }
    return val;
  }

  function openExistingGmgnDb() {
    return new Promise(resolve => {
      let req;
      let upgraded = false;
      try {
        req = indexedDB.open('gmgn');
      } catch {
        resolve(null);
        return;
      }
      req.onupgradeneeded = () => {
        upgraded = true;
        try { req.transaction?.abort(); } catch {}
        try { req.result?.close(); } catch {}
        resolve(null);
      };
      req.onsuccess = () => {
        const db = req.result;
        if (upgraded) {
          try { db?.close(); } catch {}
          resolve(null);
          return;
        }
        resolve(db || null);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    });
  }

  function readMatchingKeys(store, targetMap = map) {
    return new Promise(resolve => {
      let changed = 0;
      if (typeof store.getAllKeys === 'function') {
        let keysReq;
        try {
          keysReq = store.getAllKeys();
        } catch {
          resolve(-1);
          return;
        }
        keysReq.onsuccess = () => {
          const keys = (keysReq.result || []).filter(k => typeof k === 'string' && KEY_RE.test(k));
          if (!keys.length) { resolve(0); return; }
          let pending = keys.length;
          for (const key of keys) {
            let getReq;
            try {
              getReq = store.get(key);
            } catch {
              if (--pending === 0) resolve(changed);
              continue;
            }
            getReq.onsuccess = () => {
              const parsed = normalizeStoreVal(getReq.result, key);
              if (parsed) changed += ingestMap(parsed, targetMap);
              if (--pending === 0) resolve(changed);
            };
            getReq.onerror = () => {
              if (--pending === 0) resolve(changed);
            };
          }
        };
        keysReq.onerror = () => resolve(-1);
        return;
      }
      if (typeof store.openCursor === 'function') {
        let curReq;
        try {
          curReq = store.openCursor();
        } catch {
          resolve(-1);
          return;
        }
        curReq.onsuccess = () => {
          const cur = curReq.result;
          if (!cur) { resolve(changed); return; }
          if (typeof cur.key === 'string' && KEY_RE.test(cur.key)) {
            const parsed = normalizeStoreVal(cur.value, cur.key);
            if (parsed) changed += ingestMap(parsed, targetMap);
          }
          cur.continue();
        };
        curReq.onerror = () => resolve(-1);
        return;
      }
      resolve(-1);
    });
  }

  const isSiteEnabled = () => globalThis.xxPrefs?.isEnabled?.() !== false;
  let syncEnabled = () => {};

  function refresh() {
    if (!isGmgnHost() || !isSiteEnabled()) return Promise.resolve(0);
    if (inflight) return inflight;
    inflight = (async () => {
      const db = await openExistingGmgnDb();
      if (!db) return 0;
      let changed = 0;
      try {
        if (!db.objectStoreNames?.contains('app_state')) return 0;
        const tx = db.transaction('app_state', 'readonly');
        const store = tx.objectStore('app_state');
        const nextMap = new Map();
        const readStatus = await readMatchingKeys(store, nextMap);
        if (readStatus < 0) return 0;
        for (const [k, v] of nextMap.entries()) {
          const prev = map.get(k);
          if (!prev || prev.mark !== v.mark || prev.color !== v.color) changed++;
        }
        for (const k of map.keys()) {
          if (!nextMap.has(k)) changed++;
        }
        if (changed > 0) {
          map.clear();
          for (const [k, v] of nextMap.entries()) map.set(k, v);
        }
      } catch {
        return 0;
      } finally {
        try { db.close(); } catch {}
      }
      if (changed > 0 && typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('xxyy:remarks-updated'));
      }
      return changed;
    })().finally(() => {
      inflight = null;
    });
    return inflight;
  }

  if (isGmgnHost()) {
    const isHidden = () => typeof document !== 'undefined' && document.hidden === true;
    let refreshTimer = 0;
    const stopTimer = () => {
      if (refreshTimer && typeof clearInterval === 'function') {
        clearInterval(refreshTimer);
      }
      refreshTimer = 0;
    };
    const startTimer = () => {
      if (!refreshTimer && isSiteEnabled() && !isHidden() && typeof setInterval === 'function') {
        refreshTimer = setInterval(() => {
          if (!isSiteEnabled()) { stopTimer(); return; }
          if (typeof document === 'undefined' || !document.hidden) refresh();
        }, 15000);
      }
    };
    syncEnabled = enabled => {
      if (enabled === false) {
        stopTimer();
      } else {
        refresh();
        startTimer();
      }
    };
    if (isSiteEnabled()) {
      refresh();
      startTimer();
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('focus', () => {
        if (isSiteEnabled() && !isHidden()) refresh();
      });
      window.addEventListener('pagehide', stopTimer);
      window.addEventListener('pageshow', () => {
        if (isSiteEnabled() && !isHidden()) { refresh(); startTimer(); }
      });
    }
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (isHidden() || !isSiteEnabled()) stopTimer();
        else { refresh(); startTimer(); }
      });
    }
  }

  return { refresh, get, getEntry, ingestMap, extractAddr, syncEnabled: next => syncEnabled(next) };
})();
