/* DeBot XXYY palette coordinator, activity row classifier, structural tagger, and Shadow DOM quick-settings UI. */
(() => {
  const BUY_TEXT_RE = /^(?:买入|建仓|加仓|buy|bought|open_position|increase_position)$/i;
  const SELL_TEXT_RE = /^(?:卖出|减仓|清仓|销毁|sell|sold|reduce(?:_position)?|clear(?:_position)?|close|burn)$/i;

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

  function classifyActivityRow(rowEl) {
    if (!rowEl || typeof rowEl !== 'object') return '';
    const chip = rowEl.querySelector?.('.MuiChip-root') || null;
    const tds = rowEl.querySelectorAll?.('td');
    const cell2 = rowEl.cells?.[1]
      || (tds && tds.length > 1 ? tds[1] : null)
      || rowEl.querySelector?.('td:nth-child(2)')
      || rowEl.children?.[1]
      || null;

    const candidates = [chip, cell2];
    if (!chip && !cell2) candidates.push(rowEl);

    for (const el of candidates) {
      if (!el) continue;
      const text = String(el.textContent ?? el.innerText ?? '').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      if (BUY_TEXT_RE.test(text)) return 'buy';
      if (SELL_TEXT_RE.test(text)) return 'sell';
    }

    for (const el of [chip, chip?.querySelector?.('.MuiChip-label, span'), cell2, (!chip && !cell2 ? rowEl : null)]) {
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
  let darkPageCache = null;

  function invalidateDarkPageCache() {
    if (darkPageCache) darkPageCache.valid = false;
  }

  function readThemeAttrSig(rootEl, bodyEl) {
    const rCls = typeof rootEl?.className === 'string' ? rootEl.className : '';
    const bCls = typeof bodyEl?.className === 'string' ? bodyEl.className : '';
    const rTheme = rootEl?.dataset?.theme || rootEl?.getAttribute?.('data-theme') || rootEl?.dataset?.colorMode || rootEl?.getAttribute?.('data-color-mode') || '';
    const bTheme = bodyEl?.dataset?.theme || bodyEl?.getAttribute?.('data-theme') || bodyEl?.dataset?.colorMode || bodyEl?.getAttribute?.('data-color-mode') || '';
    return `${rTheme}|${bTheme}|${rCls}|${bCls}`;
  }

  function isElConnected(el) {
    if (!el) return false;
    if (typeof el.isConnected === 'boolean') return el.isConnected;
    return Boolean(el.parentElement);
  }

  function isDeBotDarkPage(forceDark = false) {
    if (forceDark) return true;
    if (typeof document === 'undefined') return false;
    const root = document.documentElement;
    if (!root) return false;
    const body = document.body;
    const sig = readThemeAttrSig(root, body);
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
      darkPageCache = { valid: true, sig, value: false };
      return false;
    }
    if (root.classList?.contains('dark') || body?.classList?.contains('dark') || /dark|night|black|dusk|obsidian/.test(themeAttr)) {
      lastConfirmedDark = true;
      darkPageCache = { valid: true, sig, value: true };
      return true;
    }
    if (darkPageCache && darkPageCache.valid && darkPageCache.sig === sig) {
      return darkPageCache.value;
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
          darkPageCache = { valid: true, sig, value: false };
          return false;
        }
        if (/\bdark\b/i.test(scheme)) {
          lastConfirmedDark = true;
          darkPageCache = { valid: true, sig, value: true };
          return true;
        }
        const probe = body || root;
        const rgb = parseRgbColor(csFn(probe).backgroundColor || '');
        if (rgb) {
          const luma = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
          if (luma < 128) {
            lastConfirmedDark = true;
            darkPageCache = { valid: true, sig, value: true };
            return true;
          }
          lastConfirmedDark = false;
          darkPageCache = { valid: true, sig, value: false };
          return false;
        }
        const bgVar = (
          rootCss.getPropertyValue?.('--dt-bg-primary')
          || rootCss.getPropertyValue?.('--bg-base')
          || rootCss.getPropertyValue?.('--bg-surface')
          || ''
        ).trim();
        if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(bgVar)) {
          const hex = bgVar.slice(1);
          const n = hex.length === 3
            ? hex.split('').map(ch => parseInt(ch + ch, 16))
            : [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
          const varDark = (n[0] * 0.299 + n[1] * 0.587 + n[2] * 0.114) < 128;
          lastConfirmedDark = varDark;
          darkPageCache = { valid: true, sig, value: varDark };
          return varDark;
        }
      } catch {}
    }
    darkPageCache = { valid: true, sig, value: lastConfirmedDark };
    return lastConfirmedDark;
  }

  function formatCompactUsd(n) {
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(n / 1e9 >= 100 ? 0 : 2).replace(/\.?0+$/, '') + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(n / 1e6 >= 100 ? 0 : 2).replace(/\.?0+$/, '') + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(n / 1e3 >= 100 ? 0 : 1).replace(/\.0$/, '') + 'K';
    if (n >= 1) return '$' + n.toFixed(2).replace(/\.?0+$/, '');
    return '$' + Number(n.toPrecision(3));
  }

  function parseRecentPct(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return null;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const s = String(raw).trim();
    if (!s || /^(?:--|—|-|null|undefined|nan|infinity)$/i.test(s)) return null;
    const clean = s.endsWith('%') ? s.slice(0, -1).trim() : s;
    const n = Number(clean.replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }

  function extractRecentPct24h(item) {
    if (!item || typeof item !== 'object') return { pct: '', pctDown: false };
    const keys = [
      'price_change_24h', 'priceChange24h', 'change_24h', 'change24h',
      'pct_24h', 'pct24h', 'percent_24h', 'percent24h',
      'price_change_percentage_24h', 'change_pct_24h', 'rate_24h',
      'rose_24h', 'increase_24h', 'price_24h_change', 'h24_change',
      'chg24h', 'percent_change_24h'
    ];
    let n = null;
    for (const k of keys) {
      if (!Object.hasOwn(item, k)) continue;
      n = parseRecentPct(item[k]);
      if (n !== null) break;
    }
    if (n === null) {
      const rawP24 = item.price_24h ?? item.price24h;
      if (typeof rawP24 === 'string' && rawP24.trim().endsWith('%')) {
        n = parseRecentPct(rawP24);
      } else {
        const price = Number(item.price);
        const p24 = parseRecentPct(rawP24);
        if (Number.isFinite(price) && price > 0 && p24 !== null && p24 > 0) {
          n = ((price - p24) / p24) * 100;
        }
      }
    }
    if (n === null || !Number.isFinite(n)) return { pct: '', pctDown: false };
    const rounded = Math.abs(n) >= 100 ? n.toFixed(1) : n.toFixed(2);
    const clean = rounded.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
    const pct = (clean === '-0' || clean === '+0') ? '0%' : ((n > 0 ? '+' : '') + clean + '%');
    return { pct, pctDown: n < 0 };
  }

  function readDeBotRecentHistory(storage, currentPathname = '') {
    let raw = null;
    try {
      const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (!store) return [];
      if (typeof store.getItem === 'function') raw = store.getItem('history_bar');
      else if (typeof store === 'object') raw = store.history_bar;
    } catch {
      return [];
    }
    if (!raw) return [];
    let list;
    try {
      list = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch {
      return [];
    }
    if (!Array.isArray(list)) return [];

    const pm = String(currentPathname || '').match(/\/token\/[^/]+\/(\d+_)/i);
    const acctPrefix = pm ? pm[1] : '';
    const seen = new Set();
    const out = [];

    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const chain = String(item.chain || '').trim().toLowerCase();
      const rawAddr = String(item.address || '').trim();
      if (!chain || !rawAddr) continue;
      const key = chain + ':' + rawAddr.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const symbol = String(item.symbol || item.name || '').trim() || rawAddr.slice(0, 6);
      const name = String(item.name || '').trim();
      const rawLogo = typeof item.logo === 'string' ? item.logo.trim() : '';
      const logo = /^(?:https?:\/\/|\/)/i.test(rawLogo) ? rawLogo : '';
      const price = Number(item.price);
      const rawSupply = Number(item.total_supply);
      const decimals = Number(item.decimals);

      let mcNum = 0;
      if (Number.isFinite(price) && price > 0 && Number.isFinite(rawSupply) && rawSupply > 0) {
        const supply = (rawSupply > 1e15 && Number.isFinite(decimals) && decimals > 0)
          ? (rawSupply / Math.pow(10, decimals))
          : rawSupply;
        if (Number.isFinite(supply) && supply > 0) mcNum = price * supply;
      }

      const fullAddr = (acctPrefix && !/^\d+_/.test(rawAddr)) ? (acctPrefix + rawAddr) : rawAddr;
      const href = '/token/' + encodeURIComponent(chain) + '/' + encodeURIComponent(fullAddr);
      const { pct, pctDown } = extractRecentPct24h(item);

      out.push({
        chain,
        address: rawAddr,
        symbol,
        name,
        logo,
        price: Number.isFinite(price) ? price : 0,
        mcNum,
        mc: formatCompactUsd(mcNum),
        pct,
        pctDown,
        href,
        timestamp: Number(item.creation_timestamp) || 0
      });
      if (out.length >= 30) break;
    }
    return out;
  }

  function isMainWorkspaceCandidate(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.matches?.('[data-xxdb-sb-dock], [data-xxdb-dashboard], [data-xxdb-trade-pane]')) return true;
    return Boolean(
      el.querySelector?.('[data-xxdb-sb-dock], [data-xxdb-sb], [data-xxdb-dashboard], [data-xxdb-trade-pane], iframe[id^="tradingview_"], iframe[src*="tradingview"], table.MuiTable-root, main')
    );
  }

  function findSecondaryTopStrip(docOrWrapper) {
    const isWrapperEl = Boolean(docOrWrapper && docOrWrapper.nodeType === 1 && docOrWrapper.classList?.contains?.('page-wrapper'));
    const doc = (!isWrapperEl && docOrWrapper && typeof docOrWrapper.querySelector === 'function')
      ? docOrWrapper
      : (typeof document !== 'undefined' ? document : null);
    const wrapper = isWrapperEl
      ? docOrWrapper
      : (doc?.querySelector?.('.page-wrapper') || null);
    if (!wrapper) return null;

    const children = [...(wrapper.children || [])];
    const header = children.find(c => c?.tagName === 'HEADER' || c?.matches?.('header.MuiAppBar-root')) || null;
    const scroller = wrapper.querySelector?.('.favorite-bar-virtual-scroller')
      || wrapper.querySelector?.('[aria-label="最近"], [aria-label="持有"], [aria-label="观察代币"], [aria-label="自选"], [aria-label="Recent"], [aria-label="Watchlist"]');
    let markerStrip = scroller ? scroller.closest?.('.page-wrapper > *') : null;
    if (!markerStrip && scroller) {
      let cur = scroller;
      while (cur && cur.parentElement && cur.parentElement !== wrapper) cur = cur.parentElement;
      if (cur?.parentElement === wrapper) markerStrip = cur;
    }

    const candidate = markerStrip || header?.nextElementSibling || null;
    if (!candidate || candidate === header || candidate.tagName === 'HEADER') return null;
    if (candidate.matches?.('[data-xxdb-footer]')) return null;
    if (isMainWorkspaceCandidate(candidate)) return null;

    const hasOtherWorkspace = children.some(sib => (
      sib !== header
      && sib !== candidate
      && sib.tagName !== 'HEADER'
      && !sib.matches?.('[data-xxdb-footer]')
    ));
    if (!hasOtherWorkspace) return null;

    if (candidate.getAttribute?.('data-xxdb-topstrip-hidden') === 'true') return candidate;
    if (markerStrip === candidate) return candidate;

    const inlineH = parseFloat(candidate.style?.height || candidate.style?.minHeight || '');
    if (Number.isFinite(inlineH) && inlineH > 0 && inlineH <= 44) return candidate;
    if (typeof candidate.getBoundingClientRect === 'function') {
      try {
        const r = candidate.getBoundingClientRect();
        if (r && r.height > 0 && r.height <= 44) return candidate;
      } catch {}
    }
    return null;
  }

  function syncTopStrip(doc, shouldHide, targetOverride) {
    const scope = doc || (typeof document !== 'undefined' ? document : null);
    if (!scope?.querySelectorAll) return null;
    const target = shouldHide
      ? (targetOverride !== undefined ? targetOverride : findSecondaryTopStrip(scope))
      : null;
    for (const el of scope.querySelectorAll('[data-xxdb-topstrip-hidden]') || []) {
      if (el !== target) el.removeAttribute('data-xxdb-topstrip-hidden');
    }
    if (target && target.tagName !== 'HEADER') {
      if (target.getAttribute('data-xxdb-topstrip-hidden') !== 'true') {
        target.setAttribute('data-xxdb-topstrip-hidden', 'true');
      }
    }
    return target;
  }

  const NP_TRACK_WIDTHS = Object.freeze(['auto', 'compact', 'normal', 'wide', 'custom']);
  const NP_TRACK_FIELDS = Object.freeze(['pct24h', 'mc', 'amount', 'time', 'wallet', 'quickBuy']);
  const DEFAULT_NP_OPTS = Object.freeze({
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
    favMcPriceSwap: true,
    dividers: true,
    navDrawer: true
  });
  const NP_XXYY_PRESET = Object.freeze({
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
  const NP_HEX_KEYS = Object.freeze(['bg', 'cardBg', 'textColor', 'mutedColor', 'trackTextColor', 'remarkColor', 'greenColor', 'redColor']);
  const NP_METRICS_CACHE_KEY = 'xxdb_tok_metrics_v1';
  const NP_METRICS_TTL_MS = 25000;
  const NP_CHAIN_ALIASES = Object.freeze({
    sol: 'solana', bnb: 'bsc', ethereum: 'eth', ely: 'elysium', lava: 'elysium',
    hype: 'hyperevm', hyperliquid: 'hyperevm', hyper_evm: 'hyperevm', 'hyper-evm': 'hyperevm',
    arb: 'arbitrum', okb: 'xlayer', 'x-layer': 'xlayer', x_layer: 'xlayer',
    rbh: 'robinhood', mon: 'monad', pros: 'pharos', op: 'optimism',
    matic: 'polygon', pol: 'polygon', avax: 'avalanche', trx: 'tron',
    berachain: 'bera', mnt: 'mantle', zk: 'zksync'
  });

  function normNpChain(raw = '') {
    const s = String(raw || '').trim().toLowerCase();
    if (!s) return '';
    return NP_CHAIN_ALIASES[s] || s;
  }

  function cleanNpHex(raw, fallback = '') {
    if (typeof raw !== 'string') return fallback;
    const s = raw.trim();
    if (!s) return '';
    return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : fallback;
  }

  function clampNpTrackBoxPx(raw, fallback = DEFAULT_NP_OPTS.trackBoxPx) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return fallback;
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(120, Math.min(420, n));
  }

  function localCleanDeBotNativePane(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const rawFields = src.trackFields && typeof src.trackFields === 'object' && !Array.isArray(src.trackFields) ? src.trackFields : {};
    const trackFields = {};
    for (const k of NP_TRACK_FIELDS) {
      trackFields[k] = typeof rawFields[k] === 'boolean' ? rawFields[k] : DEFAULT_NP_OPTS.trackFields[k];
    }
    const rawW = typeof src.trackBoxWidth === 'string' ? src.trackBoxWidth.trim() : '';
    return {
      enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_NP_OPTS.enabled,
      bg: Object.hasOwn(src, 'bg') ? cleanNpHex(src.bg, DEFAULT_NP_OPTS.bg) : DEFAULT_NP_OPTS.bg,
      cardBg: Object.hasOwn(src, 'cardBg') ? cleanNpHex(src.cardBg, DEFAULT_NP_OPTS.cardBg) : DEFAULT_NP_OPTS.cardBg,
      textColor: Object.hasOwn(src, 'textColor') ? cleanNpHex(src.textColor, DEFAULT_NP_OPTS.textColor) : DEFAULT_NP_OPTS.textColor,
      mutedColor: Object.hasOwn(src, 'mutedColor') ? cleanNpHex(src.mutedColor, DEFAULT_NP_OPTS.mutedColor) : DEFAULT_NP_OPTS.mutedColor,
      trackTextColor: Object.hasOwn(src, 'trackTextColor') ? cleanNpHex(src.trackTextColor, DEFAULT_NP_OPTS.trackTextColor) : DEFAULT_NP_OPTS.trackTextColor,
      remarkColor: Object.hasOwn(src, 'remarkColor') ? cleanNpHex(src.remarkColor, DEFAULT_NP_OPTS.remarkColor) : DEFAULT_NP_OPTS.remarkColor,
      remarkBold: typeof src.remarkBold === 'boolean' ? src.remarkBold : DEFAULT_NP_OPTS.remarkBold,
      greenColor: Object.hasOwn(src, 'greenColor') ? cleanNpHex(src.greenColor, DEFAULT_NP_OPTS.greenColor) : DEFAULT_NP_OPTS.greenColor,
      greenBold: typeof src.greenBold === 'boolean' ? src.greenBold : DEFAULT_NP_OPTS.greenBold,
      redColor: Object.hasOwn(src, 'redColor') ? cleanNpHex(src.redColor, DEFAULT_NP_OPTS.redColor) : DEFAULT_NP_OPTS.redColor,
      show24h: typeof src.show24h === 'boolean' ? src.show24h : DEFAULT_NP_OPTS.show24h,
      trackBoxWidth: NP_TRACK_WIDTHS.includes(rawW) ? rawW : DEFAULT_NP_OPTS.trackBoxWidth,
      trackBoxPx: clampNpTrackBoxPx(src.trackBoxPx, DEFAULT_NP_OPTS.trackBoxPx),
      trackFields,
      favPctTop: typeof src.favPctTop === 'boolean' ? src.favPctTop : DEFAULT_NP_OPTS.favPctTop,
      favPctBold: typeof src.favPctBold === 'boolean' ? src.favPctBold : DEFAULT_NP_OPTS.favPctBold,
      favMcPriceSwap: typeof src.favMcPriceSwap === 'boolean' ? src.favMcPriceSwap : DEFAULT_NP_OPTS.favMcPriceSwap,
      dividers: typeof src.dividers === 'boolean' ? src.dividers : DEFAULT_NP_OPTS.dividers,
      navDrawer: typeof src.navDrawer === 'boolean' ? src.navDrawer : DEFAULT_NP_OPTS.navDrawer
    };
  }

  function resolveCleanDeBotNativePane(raw) {
    const fn = globalThis.xxDebotPrefs?.cleanNativePane;
    return typeof fn === 'function' ? fn(raw) : localCleanDeBotNativePane(raw);
  }

  function setNpAttrDiff(el, k, v) {
    if (!el) return;
    if (v === null || v === undefined || v === false) {
      if (el.hasAttribute?.(k)) el.removeAttribute(k);
      return;
    }
    const sv = String(v);
    if (el.getAttribute?.(k) !== sv) el.setAttribute?.(k, sv);
  }

  function setNpStyleProp(el, prop, val) {
    if (!el?.style) return;
    if (val) {
      if (typeof el.style.getPropertyValue !== 'function' || el.style.getPropertyValue(prop) !== val) {
        el.style.setProperty?.(prop, val);
      }
    } else if (typeof el.style.getPropertyValue !== 'function' || el.style.getPropertyValue(prop)) {
      el.style.removeProperty?.(prop);
    }
  }

  function resolveDeBotNpTrackBoxWidth(np) {
    switch (np?.trackBoxWidth) {
      case 'compact': return '168px';
      case 'normal': return '220px';
      case 'wide': return '280px';
      case 'custom': return clampNpTrackBoxPx(np.trackBoxPx) + 'px';
      default: return '';
    }
  }

  let lastAppliedDbNpCtx = { np: DEFAULT_NP_OPTS, active: true, lang: 'zh' };
  let lastMatchedDbNpCount = 0;
  const dbNpDrawerOpenMap = new WeakMap();
  let cachedNativeSplitPanes = null;
  let nativePaneDirty = true;

  function invalidateNativeSplitPaneCache() {
    cachedNativeSplitPanes = null;
    nativePaneDirty = true;
  }

  function applyDeBotNativePaneStyles(npOpt, activeOpt, langOpt) {
    const docRoot = typeof document !== 'undefined' ? document.documentElement : null;
    if (!docRoot) return lastAppliedDbNpCtx;
    const np = resolveCleanDeBotNativePane(npOpt);
    const active = activeOpt === undefined ? (np.enabled !== false) : Boolean(activeOpt && np.enabled !== false);
    const lang = langOpt === 'en' ? 'en' : 'zh';
    lastAppliedDbNpCtx = { np, active, lang };

    setNpAttrDiff(docRoot, 'data-xxyy-debot-native-pane', active ? 'on' : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-dividers', active ? (np.dividers ? 'on' : 'off') : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-pct-top', active ? (np.favPctTop ? 'on' : 'off') : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-pct-bold', active ? (np.favPctBold ? 'on' : 'off') : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-mc-price-swap', active ? (np.favMcPriceSwap ? 'on' : 'off') : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-green-bold', active ? (np.greenBold ? 'on' : 'off') : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-remark-bold', active ? (np.remarkBold ? 'on' : 'off') : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-show-24h', active ? (np.show24h ? 'on' : 'off') : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-nav-drawer', active ? (np.navDrawer ? 'on' : 'off') : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-track-w', active ? np.trackBoxWidth : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-hide-pct24h', active && np.trackFields?.pct24h === false ? 'on' : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-hide-mc', active && np.trackFields?.mc === false ? 'on' : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-hide-amt', active && np.trackFields?.amount === false ? 'on' : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-hide-time', active && np.trackFields?.time === false ? 'on' : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-hide-wallet', active && np.trackFields?.wallet === false ? 'on' : null);
    setNpAttrDiff(docRoot, 'data-xxdb-np-hide-quickbuy', active && np.trackFields?.quickBuy === false ? 'on' : null);

    setNpStyleProp(docRoot, '--xxdb-np-bg', active ? np.bg : '');
    setNpStyleProp(docRoot, '--xxdb-np-card-bg', active ? np.cardBg : '');
    setNpStyleProp(docRoot, '--xxdb-np-text', active ? np.textColor : '');
    setNpStyleProp(docRoot, '--xxdb-np-muted', active ? np.mutedColor : '');
    setNpStyleProp(docRoot, '--xxdb-np-track-text', active ? np.trackTextColor : '');
    setNpStyleProp(docRoot, '--xxdb-np-remark-color', active ? np.remarkColor : '');
    setNpStyleProp(docRoot, '--xxdb-np-green', active ? np.greenColor : '');
    setNpStyleProp(docRoot, '--xxdb-np-red', active ? np.redColor : '');
    setNpStyleProp(docRoot, '--xxdb-np-divider', active && np.dividers ? 'rgba(255, 255, 255, 0.08)' : '');
    setNpStyleProp(docRoot, '--xxdb-np-track-box-w', active ? resolveDeBotNpTrackBoxWidth(np) : '');
    return lastAppliedDbNpCtx;
  }

  const DB_NP_EXCLUDE_SEL = '[data-xxdb-sb-dock], [data-xxdb-sb], [data-xxdb-dashboard], [data-xxdb-trade-pane], [data-xxdb-footer], header, header.MuiAppBar-root, footer, .favorite-bar-virtual-scroller, [role="dialog"], [aria-modal="true"], [data-xxdb-quicknav], [data-xxdb-quicknav-pop], [data-xxyy-debot-popover-host], [data-xxyy-debot-trigger], [data-xxyy-debot-chart-bar], .MuiDrawer-paper, .MuiDialog-paper, .MuiPopover-paper';
  const DB_NP_BOUNDARY_SEL = 'iframe, #global-tv-chart-container, [data-xxdb-sb-dock], [data-xxdb-sb], [data-xxdb-dashboard], [data-xxdb-trade-pane], [data-xxdb-footer], header.MuiAppBar-root';
  const DB_NP_TAB_RE = [
    ['fav', /^(?:自选|观察|观察代币|watchlist|watch|favorites?)$/i],
    ['trending', /^(?:热门|趋势|榜单|hot|trending)$/i],
    ['holdings', /^(?:持仓|持有|holdings?|positions?)$/i],
    ['track', /^(?:追踪|钱包追踪|track|tracker)$/i],
    ['ai', /^(?:ai\s*信号|ai\s*signals?|signals?|信号)$/i]
  ];

  function isDbNpVisible(el) {
    if (!el || el.nodeType !== 1 || el.hidden) return false;
    if (el.style?.display === 'none' || el.style?.visibility === 'hidden') return false;
    if (typeof getComputedStyle === 'function') {
      try {
        const cs = getComputedStyle(el);
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
      } catch {}
    }
    if (typeof el.getClientRects === 'function') {
      try {
        if (el.getClientRects().length === 0) return false;
      } catch {}
    }
    return true;
  }

  function matchDbNpTabKey(el) {
    if (!el) return '';
    const id = String(el.getAttribute?.('id') || el.getAttribute?.('aria-controls') || '').toLowerCase();
    if (/-favorite\b|fav$/i.test(id)) return 'fav';
    if (/-trending\b|hot$/i.test(id)) return 'trending';
    if (/-holding\b/i.test(id)) return 'holdings';
    if (/-track\b/i.test(id)) return 'track';
    const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!txt || txt.length > 24) return '';
    for (const [k, re] of DB_NP_TAB_RE) {
      if (re.test(txt)) return k;
    }
    return '';
  }

  function isDbNpActiveTab(el) {
    return el?.getAttribute?.('aria-selected') === 'true'
      || el?.getAttribute?.('data-state') === 'active'
      || el?.getAttribute?.('data-active') === 'true';
  }

  function isDbNpListContainer(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.matches?.('[data-testid="virtuoso-scroller"], .dt-market-card-table, [class*="_compact-table_"], table')) return true;
    return Boolean(el.querySelector?.('[data-testid="virtuoso-scroller"], .dt-market-card-table, [class*="_compact-table_"], [class*="_card_"], [data-token-detail-press="true"], a[href*="/token/"], div[href*="/token/"], [class*="_row-content_"], .MuiTableBody-root'));
  }

  function looksLikeDbNpLoginWall(el) {
    const txt = String(el?.textContent || '').trim();
    if (!txt || txt.length > 200) return false;
    return /(?:尚未登录|请先登录|sign\s*in|log\s*in)/i.test(txt) && Boolean(el.querySelector?.('button'));
  }

  function isDbNpToolbarNode(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.hasAttribute?.('data-xxdb-np-tabbar') || el.querySelector?.('[data-xxdb-np-tabbar="true"]')) return false;
    if (el.matches?.('[data-testid="virtuoso-scroller"], .dt-market-card-table, [class*="_compact-table_"], table')) return false;
    const styleAttr = String(el.getAttribute?.('style') || '');
    if (/track-header/i.test(styleAttr) || el.style?.containerName === 'track-header') return true;
    if (el.querySelector?.('[style*="track-header"]')) {
      const scroller = el.querySelector?.('[data-testid="virtuoso-scroller"]');
      if (!scroller || !el.contains(scroller)) return true;
    }
    if (el.querySelector?.('a[href*="/token/"], div[href*="/token/"], [class*="_card_"], [data-token-detail-press="true"], [data-testid="virtuoso-item-list"], .dt-protable-row')) return false;
    if (el.querySelector?.('button[aria-label="筛选"], button[aria-label="自定义"], button[aria-label="选择链"], button[aria-label="声音"], button[aria-label="卡片"], button[aria-label="Filter"], button[aria-label="Custom"]')) return true;
    const periodBtns = [...(el.querySelectorAll?.('button, [role="tab"]') || [])];
    const hasPeriod = periodBtns.some(b => /^(?:1m|5m|1h|6h|24h)$/i.test(String(b.textContent || '').trim()));
    if (hasPeriod && periodBtns.length >= 2) return true;
    return false;
  }

  function collectDbNpToolbars(pane, tabBar) {
    const out = [];
    const pushUnique = el => {
      if (!el || el === pane || el === tabBar || tabBar?.contains?.(el) || el.contains?.(tabBar)) return;
      if (out.some(x => x === el || x.contains(el) || el.contains(x))) return;
      out.push(el);
    };
    const trackHdr = pane.querySelector?.('[style*="track-header"]') || null;
    if (trackHdr && !trackHdr.querySelector?.('[data-testid="virtuoso-scroller"], a[href*="/token/"], [class*="_card_"]')) {
      pushUnique(trackHdr);
    }
    const contentSibling = tabBar
      ? ([...(pane.children || [])].find(ch => ch !== tabBar && !ch.contains?.(tabBar)) || pane)
      : pane;
    const stack = contentSibling ? [contentSibling] : [];
    let steps = 0;
    while (stack.length && steps++ < 12) {
      const cur = stack.shift();
      const kids = [...(cur?.children || [])].filter(c => c && c.nodeType === 1);
      if (kids.length >= 2) {
        const listIdx = kids.findIndex(k => isDbNpListContainer(k) || looksLikeDbNpLoginWall(k) || Boolean(k.querySelector?.('[data-testid="virtuoso-scroller"], .dt-market-card-table, [class*="_compact-table_"]')));
        if (listIdx > 0) {
          for (let i = 0; i < listIdx; i++) {
            if (isDbNpToolbarNode(kids[i])) pushUnique(kids[i]);
          }
          break;
        }
        for (const k of kids) {
          if (isDbNpToolbarNode(k)) pushUnique(k);
        }
        if (out.length) break;
      }
      if (kids.length === 1 && !isDbNpToolbarNode(kids[0])) {
        stack.push(kids[0]);
      }
    }
    return out;
  }

  function findDeBotNativeSplitPanes(docOverride, opts = null) {
    const doc = docOverride || (typeof document !== 'undefined' ? document : null);
    const rootEl = doc?.documentElement || null;
    const bodyEl = doc?.body || null;
    const host = bodyEl || rootEl;
    if (!host?.querySelectorAll) return [];
    const curPath = String(doc?.location?.pathname ?? (typeof location !== 'undefined' ? location.pathname : '') ?? '');
    if (
      opts?.useCache
      && cachedNativeSplitPanes
      && cachedNativeSplitPanes.doc === doc
      && cachedNativeSplitPanes.pathname === curPath
      && cachedNativeSplitPanes.items.length > 0
      && cachedNativeSplitPanes.items.every(item => (
        isElConnected(item.pane)
        && !item.pane.hidden
        && (!item.tabBar || isElConnected(item.tabBar))
      ))
    ) {
      for (const item of cachedNativeSplitPanes.items) {
        if (Array.isArray(item.tabs) && item.tabs.length) {
          const detectedTab = item.tabs.find(tab => isDbNpActiveTab(tab.el))?.key;
          if (detectedTab) item.activeTab = detectedTab;
        }
      }
      return cachedNativeSplitPanes.items;
    }
    const vw = (typeof window !== 'undefined' && Number(window.innerWidth) > 0) ? Number(window.innerWidth) : 1440;

    const results = [];
    const seenPanes = new Set();

    // Strategy A: Tablist with >=2 native split-pane tabs (自选/热门/持仓/追踪)
    const tabLists = [...(host.querySelectorAll('[role="tablist"]') || [])];
    const groups = [];
    for (const tl of tabLists) {
      if (!tl || tl.closest?.(DB_NP_EXCLUDE_SEL) || !isDbNpVisible(tl)) continue;
      const tabEls = [...(tl.querySelectorAll?.('[role="tab"], button') || [])];
      const matched = [];
      const keys = new Set();
      for (const tab of tabEls) {
        const k = matchDbNpTabKey(tab);
        if (k) {
          matched.push({ el: tab, key: k });
          keys.add(k);
        }
      }
      if (keys.size >= 2) {
        groups.push({ tl, matched });
      }
    }

    for (const { tl, matched } of groups) {
      // Skip small period sub-tablists (1m/5m/1h/24h matched none anyway, extra safety if nested)
      let tabBar = tl;
      let cur = tl.parentElement;
      let pane = null;
      let depth = 0;
      while (cur && depth < 6 && cur !== bodyEl && cur !== rootEl) {
        if (cur.closest?.(DB_NP_EXCLUDE_SEL)) break;
        if (cur.querySelector?.(DB_NP_BOUNDARY_SEL)) break;
        const multiTabGroups = groups.filter(g => cur.contains?.(g.tl)).length;
        if (multiTabGroups > 1) break;
        const siblings = [...(cur.children || [])].filter(c => c && c.nodeType === 1);
        const listSib = siblings.find(c => c !== tabBar && !c.contains?.(tabBar) && (isDbNpListContainer(c) || looksLikeDbNpLoginWall(c) || isDbNpToolbarNode(c)));
        if (listSib) {
          const rect = cur.getBoundingClientRect?.();
          if (!rect || !rect.width || rect.width < vw * 0.72) {
            pane = cur;
            break;
          }
        }
        tabBar = cur;
        cur = cur.parentElement;
        depth++;
      }
      if (!pane || seenPanes.has(pane) || !isDbNpVisible(pane)) continue;
      if ([...seenPanes].some(p => p.contains?.(pane) || pane.contains?.(p))) continue;
      seenPanes.add(pane);

      let activeTab = matched.find(t => isDbNpActiveTab(t.el))?.key || '';
      if (!activeTab) {
        if (pane.querySelector?.('[data-testid="virtuoso-scroller"], [class*="_card_"], [data-token-detail-press="true"], [style*="track-header"]')) activeTab = 'track';
        else if (pane.querySelector?.('.dt-market-card-table')) activeTab = 'trending';
        else if (pane.querySelector?.('[class*="_compact-table_"]')) activeTab = 'fav';
      }
      const toolbars = collectDbNpToolbars(pane, tabBar);
      results.push({ pane, tabBar, toolbars, activeTab, tabs: matched });
    }

    // Strategy B: Detached / popout native Track, Trending, or Watchlist pane without multi-tab header
    for (const marker of host.querySelectorAll?.('[style*="track-header"], .dt-market-card-table, [class*="_compact-table_"]') || []) {
      if (!marker || marker.closest?.(DB_NP_EXCLUDE_SEL) || !isDbNpVisible(marker)) continue;
      if ([...seenPanes].some(p => p.contains?.(marker))) continue;
      let cur = marker.parentElement;
      let pane = marker;
      let depth = 0;
      while (cur && depth < 4 && cur !== bodyEl && cur !== rootEl) {
        if (cur.closest?.(DB_NP_EXCLUDE_SEL) || cur.querySelector?.(DB_NP_BOUNDARY_SEL)) break;
        if ([...seenPanes].some(p => p.contains?.(cur) || cur.contains?.(p))) break;
        const rect = cur.getBoundingClientRect?.();
        if (rect && rect.width && rect.width >= vw * 0.72) break;
        pane = cur;
        if (cur.querySelector?.('[data-testid="virtuoso-scroller"], .dt-market-card-table, [class*="_compact-table_"]') && cur.querySelector?.('[style*="track-header"], button[aria-label="筛选"]')) {
          break;
        }
        cur = cur.parentElement;
        depth++;
      }
      if (!pane || seenPanes.has(pane) || pane.querySelector?.(DB_NP_BOUNDARY_SEL) || !isDbNpVisible(pane)) continue;
      const rect = pane.getBoundingClientRect?.();
      if (rect && rect.width && rect.width >= vw * 0.72) continue;
      seenPanes.add(pane);
      let activeTab = 'trending';
      if (pane.querySelector?.('[data-testid="virtuoso-scroller"], [class*="_card_"], [data-token-detail-press="true"], [style*="track-header"]')) activeTab = 'track';
      else if (pane.querySelector?.('[class*="_compact-table_"]')) activeTab = 'fav';
      const toolbars = collectDbNpToolbars(pane, null);
      results.push({ pane, tabBar: null, toolbars, activeTab, tabs: [] });
    }

    if (results.length > 0) {
      cachedNativeSplitPanes = { doc, pathname: curPath, items: results, ts: Date.now() };
      nativePaneDirty = false;
    } else {
      cachedNativeSplitPanes = null;
    }
    return results;
  }

  function hasDbNpActiveFilterIndicator(toolbars) {
    for (const tb of toolbars || []) {
      for (const inp of tb.querySelectorAll?.('input') || []) {
        if (String(inp.value || '').trim()) return true;
      }
      const filterBtn = tb.querySelector?.('button[aria-label="筛选"], button[aria-label="Filter"]');
      if (filterBtn) {
        for (const ch of filterBtn.querySelectorAll?.('div, span, i') || []) {
          if (ch.tagName !== 'SVG') return true;
        }
      }
      for (const el of tb.querySelectorAll?.('button, [role="button"], div, span') || []) {
        const aria = String(el.getAttribute?.('aria-label') || '');
        if (/^(?:卡片|列表|card|list)$/i.test(aria)) continue;
        if (el.getAttribute?.('aria-pressed') === 'true' || el.getAttribute?.('data-active') === 'true') return true;
        const st = String(el.getAttribute?.('style') || '');
        const cls = typeof el.className === 'string' ? el.className : '';
        if (/--yellow|#f9df43|#f59e0b|\b(?:bg-yellow|bg-amber|text-yellow)\b/i.test(st + ' ' + cls)) return true;
      }
    }
    return false;
  }

  function syncDeBotNativePaneDrawer(pane, tabBar, toolbars, np, active, lang) {
    const doc = pane?.ownerDocument || (typeof document !== 'undefined' ? document : null);
    const existingToggle = (tabBar?.querySelector?.('[data-xxdb-np-drawer-toggle="true"]'))
      || (pane?.querySelector?.('[data-xxdb-np-drawer-toggle="true"]'))
      || null;
    if (!active || np.navDrawer === false || !toolbars || toolbars.length === 0 || !tabBar) {
      if (existingToggle) existingToggle.remove?.();
      setNpAttrDiff(pane, 'data-xxdb-np-drawer', null);
      return;
    }
    if (!dbNpDrawerOpenMap.has(pane)) {
      dbNpDrawerOpenMap.set(pane, false);
    }
    const isOpen = Boolean(dbNpDrawerOpenMap.get(pane));
    setNpAttrDiff(pane, 'data-xxdb-np-drawer', isOpen ? 'open' : 'collapsed');

    let btn = existingToggle;
    if (!btn && doc?.createElement) {
      btn = doc.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-xxdb-np-drawer-toggle', 'true');
      btn.addEventListener('click', e => {
        if (e?.isTrusted === false) return;
        e.preventDefault?.();
        e.stopPropagation?.();
        const cur = Boolean(dbNpDrawerOpenMap.get(pane));
        dbNpDrawerOpenMap.set(pane, !cur);
        syncDeBotNativePaneDrawer(pane, tabBar, toolbars, lastAppliedDbNpCtx.np, lastAppliedDbNpCtx.active, lastAppliedDbNpCtx.lang);
      });
    }
    if (!btn) return;

    const plusBtn = tabBar.querySelector?.('button[aria-label="新增"], button[aria-label="Add"]') || null;
    const plusWrap = plusBtn && plusBtn.parentElement && plusBtn.parentElement !== tabBar && tabBar.contains(plusBtn.parentElement)
      ? plusBtn.parentElement
      : plusBtn;
    if (btn.parentElement !== tabBar) {
      if (plusWrap && plusWrap.parentElement === tabBar) {
        tabBar.insertBefore(btn, plusWrap);
      } else {
        tabBar.append?.(btn);
      }
    }
    const zh = lang !== 'en';
    const label = zh ? (isOpen ? '筛选 ▴' : '筛选 ▾') : (isOpen ? 'Filters ▴' : 'Filters ▾');
    if (btn.textContent !== label) btn.textContent = label;
    setNpAttrDiff(btn, 'aria-expanded', String(isOpen));
    setNpAttrDiff(btn, 'data-active-filters', hasDbNpActiveFilterIndicator(toolbars) ? 'true' : null);
  }

  function findDeBotNpRows(pane, tabBar, toolbars) {
    const excludeSet = new Set([tabBar, ...(toolbars || [])].filter(Boolean));
    const inHeader = el => {
      if (!el) return false;
      for (const h of excludeSet) {
        if (el === h || h.contains?.(el) || el.contains?.(h)) return true;
      }
      return Boolean(el.closest?.('[data-xxdb-np-tabbar="true"], [data-xxdb-np-toolbar="true"], thead'));
    };
    const rows = [];
    const seen = new Set();
    const addRow = el => {
      if (!el || seen.has(el) || inHeader(el)) return;
      if (el.querySelector?.('[role="tablist"]')) return;
      const txt = String(el.textContent || '').trim();
      if (!txt) return;
      seen.add(el);
      rows.push(el);
    };
    for (const card of pane.querySelectorAll?.('[data-token-detail-press="true"], [class*="_card_"]') || []) {
      addRow(card);
    }
    for (const tr of pane.querySelectorAll?.('tr.dt-protable-row, .MuiTableBody-root > tr.MuiTableRow-root, [class*="_compact-table_"] .MuiTableBody-root > tr') || []) {
      addRow(tr);
    }
    if (rows.length === 0) {
      for (const rowEl of pane.querySelectorAll?.('[class*="_row-content_"], div[href*="/token/"]') || []) {
        if (!rows.some(r => r.contains?.(rowEl) || rowEl.contains?.(r))) addRow(rowEl);
      }
    }
    const vList = pane.querySelector?.('[data-testid="virtuoso-item-list"]');
    if (vList && rows.length === 0) {
      for (const item of vList.children || []) {
        if (item.nodeType === 1) addRow(item);
      }
    }
    return rows;
  }

  function parseDbCssRgb(str) {
    if (typeof str !== 'string' || !str) return null;
    const rgb = str.match(/rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i);
    if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    const hexM = str.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!hexM) return null;
    const h = hexM[1];
    return h.length === 3
      ? [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)]
      : [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function isDbYellowishColor(colorStr) {
    if (!colorStr) return false;
    if (/var\(--(?:text-brand|yellow|brand|amber|warning)\)/i.test(colorStr)) return true;
    const c = parseDbCssRgb(colorStr);
    if (!c) return false;
    return c[0] >= 180 && c[1] >= 130 && c[2] <= 125;
  }

  function classifyDeBotNpGreenRed(el) {
    if (!el || el.nodeType !== 1) return '';
    const cls = typeof el.className === 'string' ? el.className : (el.getAttribute?.('class') || '');
    const st = String(el.getAttribute?.('style') || '');
    const inlineColor = String(el.style?.color || '');
    if (/--success-10|--dt-buy-base-ink|\btext-success\b|\bbuy\b/i.test(inlineColor + ' ' + st + ' ' + cls)) return 'green';
    if (/--error-10|--dt-sell-base-ink|\btext-error\b|\bsell\b/i.test(inlineColor + ' ' + st + ' ' + cls)) return 'red';
    const rgb = parseDbCssRgb(inlineColor);
    if (rgb) {
      if (rgb[1] > rgb[0] + 20 && rgb[1] > rgb[2] + 10) return 'green';
      if (rgb[0] > rgb[1] + 20 && rgb[0] > rgb[2] + 10) return 'red';
    }
    if ((el.children?.length || 0) === 0) {
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt && txt.length <= 32) {
        if (/^(?:\+[\d.,]+%|买入|加仓|建仓|buy(?:\s*more)?|bought)$/i.test(txt)) return 'green';
        if (/^(?:-[\d.,]+%|卖出|减仓|清仓|sell(?:\s*all)?|sold)$/i.test(txt)) return 'red';
      }
    }
    return '';
  }

  function extractDbNpRowToken(row) {
    const candidates = [row, ...(row.querySelectorAll?.('a[href*="/token/"], [href*="/token/"]') || [])];
    for (const el of candidates) {
      const href = el?.getAttribute?.('href') || '';
      const m = href.match(/\/token\/([a-z0-9_-]{2,20})\/([^/?#]+)/i) || href.match(/^\/([a-z0-9_-]{2,20})\/token\/([^/?#]+)/i);
      if (m) {
        try {
          const chain = normNpChain(decodeURIComponent(m[1]));
          const addr = decodeURIComponent(m[2]).trim().replace(/^\d+_/, '');
          if (chain && addr) return { chain, addr };
        } catch {}
      }
    }
    const img = row.querySelector?.('img[src*="/token/"], img[src*="solana"], img[src*="bsc"], img[src*="base"], img[src*="eth"]') || null;
    const src = img?.getAttribute?.('src') || '';
    const im = src.match(/\/(?:solana|bsc|base|eth|arbitrum|hyperevm|xlayer)\/([A-Za-z0-9]{20,64})/i);
    if (im) {
      const chMatch = src.match(/\/(solana|bsc|base|eth|arbitrum|hyperevm|xlayer)\//i);
      if (chMatch) return { chain: normNpChain(chMatch[1]), addr: im[1] };
    }
    const ch = normNpChain(row?.getAttribute?.('data-chain') || row?.dataset?.chain || '');
    const addr = String(row?.getAttribute?.('data-token') || row?.getAttribute?.('data-address') || row?.dataset?.token || row?.dataset?.address || '').trim().replace(/^\d+_/, '');
    return addr && ch ? { chain: ch, addr } : null;
  }

  const debotTokenQuoteMap = new Map();

  function expandDbNpSubscript(raw) {
    return String(raw || '').replace(/0\.0([\u2080-\u2089]+)(\d+)/g, (_, sub, tail) => {
      const n = Number(sub.replace(/[\u2080-\u2089]/g, ch => String(ch.charCodeAt(0) - 0x2080)));
      return Number.isFinite(n) && n >= 0 && n <= 30 ? ('0.' + '0'.repeat(n) + tail) : ('0.0' + sub + tail);
    });
  }

  function parseDbNpPositiveNum(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return null;
    if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? raw : null;
    const s = expandDbNpSubscript(String(raw)).replace(/^\$/, '').replace(/,/g, '').trim();
    if (!s || /^(?:--|—|-|null|undefined|nan|infinity)$/i.test(s)) return null;
    const m = s.match(/^([\d.]+)\s*([KMBT])$/i);
    if (m) {
      const base = Number(m[1]);
      if (!Number.isFinite(base) || base <= 0) return null;
      const mult = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[m[2].toUpperCase()] || 1;
      return base * mult;
    }
    const n = Number(s);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function toDbNpPlainDecimal(n) {
    const s = String(n);
    if (!/[eE]/.test(s)) return s;
    const m = s.match(/^(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);
    if (!m) return n.toFixed(18);
    const intPart = m[1];
    const fracPart = m[2] || '';
    const exp = Number(m[3]);
    const digits = intPart + fracPart;
    if (exp < 0) {
      const zeros = -exp - intPart.length;
      if (zeros >= 0) return '0.' + '0'.repeat(zeros) + digits;
      const pos = intPart.length + exp;
      return digits.slice(0, pos) + '.' + digits.slice(pos);
    }
    const pad = exp - fracPart.length;
    if (pad >= 0) return digits + '0'.repeat(pad);
    const pos = intPart.length + exp;
    return digits.slice(0, pos) + '.' + digits.slice(pos);
  }

  function formatDbNpCompactPriceUsd(val) {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return '';
      if (/^\$0\.0[\u2080-\u2089]+\d+$/.test(trimmed) || /^\$[\d.,]+\s*[KMBT]$/i.test(trimmed)) return trimmed;
    }
    const n = parseDbNpPositiveNum(val);
    if (n === null) return '';
    const trim = s => s.replace(/(\.\d*[1-9])0+$/, '$1').replace(/\.0+$/, '');
    if (n >= 1e3) return formatDbNpCompactUsd(n);
    if (n >= 1) return '$' + n.toFixed(2).replace(/\.00$/, '');
    if (n >= 0.01) return '$' + trim(n.toFixed(4));
    const sigNum = Number(n.toPrecision(3));
    const dec = trim(toDbNpPlainDecimal(sigNum));
    const m = dec.match(/^0\.(0*)([1-9]\d*)$/);
    if (!m) return '$' + dec;
    const zeros = m[1].length;
    const sigDigits = m[2].replace(/0+$/, '') || m[2];
    if (zeros >= 3) {
      const sub = String(zeros).replace(/\d/g, d => String.fromCharCode(0x2080 + Number(d)));
      return '$0.0' + sub + sigDigits;
    }
    return '$' + dec;
  }

  function formatDbNpCompactUsd(val) {
    const n = parseDbNpPositiveNum(val);
    if (n === null) return '';
    const trim = s => s.replace(/(\.\d*[1-9])0+$/, '$1').replace(/\.0+$/, '');
    if (n >= 1e12) return '$' + trim((n / 1e12).toFixed(n / 1e12 >= 100 ? 0 : 2)) + 'T';
    if (n >= 1e9) return '$' + trim((n / 1e9).toFixed(n / 1e9 >= 100 ? 0 : 2)) + 'B';
    if (n >= 1e6) return '$' + trim((n / 1e6).toFixed(n / 1e6 >= 100 ? 0 : 2)) + 'M';
    if (n >= 1e3) return '$' + trim((n / 1e3).toFixed(n / 1e3 >= 100 ? 0 : 1)) + 'K';
    if (n >= 1) return '$' + trim(n.toFixed(2));
    return formatDbNpCompactPriceUsd(n);
  }

  function normalizeDbNpQuoteRecord(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const priceNum = parseDbNpPositiveNum(raw.priceNum ?? raw.price ?? raw.priceText) || 0;
    const rawPriceStr = typeof raw.priceText === 'string' && raw.priceText.trim()
      ? raw.priceText.trim()
      : (typeof raw.price === 'string' && /^\$/.test(raw.price.trim()) ? raw.price.trim() : '');
    const price = priceNum > 0 ? formatDbNpCompactPriceUsd(priceNum) : (rawPriceStr ? formatDbNpCompactPriceUsd(rawPriceStr) : '');
    const mcNum = parseDbNpPositiveNum(raw.mcNum ?? raw.mc ?? raw.mkt_cap ?? raw.market_cap) || 0;
    const rawMcStr = typeof raw.mc === 'string' && /^\$/.test(raw.mc.trim()) ? raw.mc.trim() : '';
    const mc = mcNum > 0 ? formatDbNpCompactUsd(mcNum) : (rawMcStr ? formatDbNpCompactUsd(rawMcStr) : '');
    if (!(priceNum > 0 || mcNum > 0 || price || mc)) return null;
    return { price, priceNum, mc, mcNum };
  }

  function readDeBotNpTokenQuote(chain, addr) {
    const uihFn = globalThis.xxDebotUiHelpers?.readDeBotNpTokenQuote;
    if (typeof uihFn === 'function' && uihFn !== readDeBotNpTokenQuote) {
      const uihHit = normalizeDbNpQuoteRecord(uihFn(chain, addr));
      if (uihHit) return uihHit;
    }
    const normCh = normNpChain(chain);
    const cleanAddr = String(addr || '').trim().replace(/^\d+_/, '');
    if (!normCh || !cleanAddr) return null;
    const key = normCh + ':' + (/^0x/i.test(cleanAddr) ? cleanAddr.toLowerCase() : cleanAddr);
    const now = Date.now();
    const memHit = debotTokenQuoteMap.get(key);
    if (memHit && (!memHit.ts || now - (Number(memHit.ts) || 0) < NP_METRICS_TTL_MS)) {
      const normMem = normalizeDbNpQuoteRecord(memHit);
      if (normMem) return normMem;
    }
    for (const st of [
      typeof localStorage !== 'undefined' ? localStorage : null,
      typeof sessionStorage !== 'undefined' ? sessionStorage : null
    ]) {
      if (!st || typeof st.getItem !== 'function') continue;
      try {
        const raw = st.getItem(NP_METRICS_CACHE_KEY);
        if (!raw) continue;
        const hit = JSON.parse(raw)?.[key];
        if (!hit || typeof hit !== 'object') continue;
        if (hit.ts && now - (Number(hit.ts) || 0) >= NP_METRICS_TTL_MS) continue;
        const normLs = normalizeDbNpQuoteRecord(hit);
        if (normLs) return normLs;
      } catch {}
    }
    const sbh = globalThis.xxDebotSidebarHelpers;
    const sbRaw = sbh?.getTokenQuote?.(chain, addr) || sbh?.getCachedTokenMetrics?.(chain, addr) || sbh?.getTokenMetrics?.(chain, addr);
    return normalizeDbNpQuoteRecord(sbRaw);
  }

  function readDeBotNpCached24h(chain, addr) {
    const uih = globalThis.xxDebotUiHelpers?.readDeBotToken24hPct?.(chain, addr);
    if (uih && typeof uih.pct === 'string' && uih.pct && Number.isFinite(uih.pctNum)) {
      return {
        pct: uih.pct,
        pctNum: uih.pctNum,
        dir: uih.pctNum > 0 ? 'up' : (uih.pctNum < 0 ? 'down' : 'flat'),
        down: Boolean(uih.down)
      };
    }
    const helperHit = globalThis.xxDebotSidebarHelpers?.getToken24hPct?.(chain, addr);
    if (helperHit && typeof helperHit.pct === 'string' && helperHit.pct && Number.isFinite(helperHit.pctNum)) {
      return {
        pct: helperHit.pct,
        pctNum: helperHit.pctNum,
        dir: helperHit.pctNum > 0 ? 'up' : (helperHit.pctNum < 0 ? 'down' : 'flat'),
        down: Boolean(helperHit.down)
      };
    }
    const normCh = normNpChain(chain);
    const cleanAddr = String(addr || '').trim().replace(/^\d+_/, '');
    if (!normCh || !cleanAddr) return null;
    const key = normCh + ':' + (/^0x/i.test(cleanAddr) ? cleanAddr.toLowerCase() : cleanAddr);
    const now = Date.now();
    for (const st of [
      typeof localStorage !== 'undefined' ? localStorage : null,
      typeof sessionStorage !== 'undefined' ? sessionStorage : null
    ]) {
      if (!st || typeof st.getItem !== 'function') continue;
      try {
        const raw = st.getItem(NP_METRICS_CACHE_KEY);
        if (!raw) continue;
        const hit = JSON.parse(raw)?.[key];
        if (!hit || typeof hit !== 'object') continue;
        if (hit.ts && now - (Number(hit.ts) || 0) >= NP_METRICS_TTL_MS) continue;
        const num = Number.isFinite(hit.pct24hNum) ? hit.pct24hNum : Number(String(hit.pct24h || '').replace(/%/g, ''));
        if (!Number.isFinite(num)) continue;
        const pct = (typeof hit.pct24h === 'string' && hit.pct24h.trim())
          ? hit.pct24h.trim()
          : ((num > 0 ? '+' : '') + num.toFixed(2).replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1') + '%');
        return { pct, pctNum: num, dir: num > 0 ? 'up' : (num < 0 ? 'down' : 'flat'), down: num < 0 };
      } catch {}
    }
    return null;
  }

  function findDeBotTrackBox(row) {
    const sym = row.querySelector?.('[class*="_symbol_"]') || null;
    if (sym) {
      const grow = sym.closest?.('[class*="_grow_"]') || sym.parentElement;
      if (grow && grow !== row) return grow;
    }
    const detailLink = row.querySelector?.('[class*="_detail-link_"], a[href*="/token/"]') || null;
    if (detailLink && detailLink !== row) {
      const grow = detailLink.closest?.('[class*="_grow_"]');
      if (grow && grow !== row) return grow;
      return detailLink;
    }
    const betweens = [...(row.querySelectorAll?.('[class*="_between_"]') || [])];
    if (betweens.length >= 2) {
      const g2 = betweens[1].querySelector?.('[class*="_grow_"]');
      if (g2) return g2;
    }
    return null;
  }

  function tagDeBotTrackRowDetails(row, trackBox, tagged) {
    // 1. Wallet remark & wallet container
    const walletWrap = row.querySelector?.('[class*="_wallet_"]') || null;
    if (walletWrap && (!trackBox || !trackBox.contains?.(walletWrap))) {
      tagged.fields.set(walletWrap, 'wallet');
    }
    const remarkNodes = [
      ...(row.querySelectorAll?.('[class*="_wallet-name_"], [class*="_wallet-address_"], [data-testid*="remark"], [data-testid*="alias"], .remark, .alias') || [])
    ].filter(el => !trackBox || trackBox === row || !trackBox.contains?.(el));
    if (remarkNodes.length === 0) {
      const searchScope = walletWrap || row;
      for (const el of searchScope.querySelectorAll?.('a[href*="/address/"], a[href*="/wallet/"], span, div, a, p') || []) {
        if (el.hasAttribute?.('data-xxdb-np-24h') || (trackBox && trackBox !== row && trackBox.contains?.(el))) continue;
        if ((el.children?.length || 0) > 0 && ![...(el.children || [])].every(ch => ch.tagName === 'SVG')) continue;
        const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt || txt.length > 42) continue;
        if (/^(?:买入|卖出|加仓|减仓|建仓|清仓|平仓|buy|sell|mc|市值)$/i.test(txt)) continue;
        const inlineC = String(el.style?.color || el.getAttribute?.('style') || '');
        let csColor = '';
        if (typeof getComputedStyle === 'function') {
          try { csColor = getComputedStyle(el)?.color || ''; } catch {}
        }
        if (walletWrap || el.matches?.('a[href*="/address/"], a[href*="/wallet/"]') || isDbYellowishColor(inlineC) || isDbYellowishColor(csColor)) {
          remarkNodes.push(el);
          if (!walletWrap) break;
        }
      }
    }
    for (const r of remarkNodes) tagged.remarks.add(r);

    // 2. Market cap, amount, quickBuy, time
    for (const mcNode of row.querySelectorAll?.('[class*="_market-cap_"]') || []) {
      tagged.fields.set(mcNode, 'mc');
    }
    for (const amtNode of row.querySelectorAll?.('[class*="_amount_"], [class*="_table-amount_"], [class*="_native-amount_"]') || []) {
      if (!tagged.fields.has(amtNode)) tagged.fields.set(amtNode, 'amount');
    }
    for (const qbNode of row.querySelectorAll?.('[class*="_fastbuy_"], .favorite-fastbuy-button-box') || []) {
      tagged.fields.set(qbNode, 'quickBuy');
    }
    for (const el of row.querySelectorAll?.('button, time, span, div, a') || []) {
      if (el === row || el === trackBox || el.hasAttribute?.('data-xxdb-np-24h') || tagged.remarks.has(el) || tagged.fields.has(el)) continue;
      if (el.closest?.('.favorite-fastbuy-button-box, [class*="_fastbuy_"]')) continue;
      const aria = String(el.getAttribute?.('aria-label') || '') + ' ' + String(el.getAttribute?.('title') || '');
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (el.tagName === 'BUTTON' && /快买|quick\s*buy|⚡/i.test(txt + ' ' + aria)) {
        tagged.fields.set(el, 'quickBuy');
        continue;
      }
      if ((el.children?.length || 0) > 0 && el.tagName !== 'TIME') continue;
      if (!txt || txt.length > 40) continue;
      if (el.tagName === 'TIME' || (/^(?:\d+\s*(?:s|sec|m|min|h|hr|d|w|秒|分|小时|天)(?:前|ago)?|just\s*now|刚刚)$/i.test(txt) && (!trackBox || !trackBox.contains?.(el) || el.closest?.('[class*="_fixed_"]')))) {
        tagged.fields.set(el, 'time');
      } else if (!tagged.fields.has(el) && /^(?:MC\s*:?\s*)?\$[\d.,₀₁₂₃₄₅₆₇₈₉]+\s*[KMBT]?$/i.test(txt)) {
        if (![...tagged.fields.keys()].some(k => tagged.fields.get(k) === 'mc' && k.contains?.(el))) {
          tagged.fields.set(el, 'mc');
        }
      } else if (!tagged.fields.has(el) && /^[+-]?\s*\$?[\d.,₀₁₂₃₄₅₆₇₈₉]+\s*(?:SOL|ETH|BNB|USDC|USDT|OKB|HYPE)$/i.test(txt)) {
        if (![...tagged.fields.keys()].some(k => tagged.fields.get(k) === 'amount' && k.contains?.(el))) {
          tagged.fields.set(el, 'amount');
        }
      }
    }
  }

  function findDbLca(a, b, boundary) {
    if (!a || !b || !boundary) return null;
    const ancA = [];
    let cur = a;
    while (cur && cur !== boundary.parentElement) {
      ancA.push(cur);
      if (cur === boundary) break;
      cur = cur.parentElement;
    }
    cur = b;
    while (cur && cur !== boundary.parentElement) {
      if (ancA.includes(cur)) return cur;
      if (cur === boundary) break;
      cur = cur.parentElement;
    }
    return null;
  }

  function hasDbNpAncestor(el, boundary, reClass, reTag, attrCheck) {
    let cur = el;
    while (cur && cur !== boundary) {
      const cls = typeof cur.className === 'string' ? cur.className : '';
      if (reClass && reClass.test(cls)) return true;
      if (reTag && reTag.test(String(cur.tagName || ''))) return true;
      if (attrCheck && attrCheck(cur)) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  function tagDeBotMetricRowDetails(row, tagged) {
    const colCand = row.querySelector?.('[class*="_valueCell_"], [class*="_price_"]') || null;
    const scope = colCand || row;
    const pctCands = [];
    const mcCands = [];
    for (const el of scope.querySelectorAll?.('span, div, p, b, strong') || []) {
      if ((el.children?.length || 0) > 0) continue;
      if (
        el.hasAttribute?.('data-xxdb-np-24h')
        || el.hasAttribute?.('data-xxdb-np-price')
        || el.hasAttribute?.('data-xxdb-np-mc-sub')
        || hasDbNpAncestor(el, scope, /(?:favorite-fastbuy-button-box|_fastbuy_)/)
      ) continue;
      if (!colCand && hasDbNpAncestor(el, row, /(?:_tokenVolume_|_volume_|_volume-row_|_left-cell_|_token-text_)/, null, c => c.tagName === 'TD' && c.getAttribute?.('data-column') === 'tokenAddress')) continue;
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 32) continue;
      if (/^[+-]?\s*\d+(?:\.\d+)?%$/.test(txt)) pctCands.push(el);
      else if (/^(?:(?:MC|Mkt\s*Cap|市值|Price|价格)\s*:?\s*)?\$[\d.,₀₁₂₃₄₅₆₇₈₉]+\s*[KMBT]?$/i.test(txt)) mcCands.push(el);
    }
    const pctEl = pctCands[0] || null;
    const mcEl = mcCands[0] || null;
    let metricCol = colCand;
    if (!metricCol && pctEl && mcEl) {
      const lca = findDbLca(pctEl, mcEl, row);
      if (lca && lca !== row && !lca.querySelector?.('img, [class*="_symbol_"], [class*="_tokenTitle_"]')) {
        metricCol = lca;
      }
    }
    if (!metricCol && mcEl) {
      const td = mcEl.closest?.('td:not([data-column="tokenAddress"])');
      if (td && td !== row && !td.querySelector?.('img, [class*="_symbol_"], [class*="_tokenTitle_"]')) {
        metricCol = td;
      }
    }
    if (metricCol) tagged.metricCols.add(metricCol);
    if (pctEl) tagged.pcts.add(pctEl);
    if (mcEl) tagged.mcs.add(mcEl);
    return { metricCol, pctEl, mcEl };
  }

  function syncDeBotNp24hBadgeForRow(row, targetHost, metric, showBadge) {
    const existing = row.querySelector?.('[data-xxdb-np-24h="true"]') || null;
    if (!showBadge || !metric) {
      if (existing) existing.remove?.();
      return;
    }
    const doc = row.ownerDocument || (typeof document !== 'undefined' ? document : null);
    const host = targetHost || row;
    let badge = existing;
    if (!badge && doc?.createElement) {
      badge = doc.createElement('span');
      badge.setAttribute('data-xxdb-np-24h', 'true');
      badge.className = 'xxdb-np-24h';
    }
    if (!badge) return;
    setNpAttrDiff(badge, 'data-dir', metric.dir);
    setNpAttrDiff(badge, 'data-down', String(metric.down));
    if (badge.textContent !== metric.pct) badge.textContent = metric.pct;
    if (badge.parentElement !== host) {
      const qb = host.querySelector?.('[data-xxdb-np-field="quickBuy"], [class*="_fastbuy_"], .favorite-fastbuy-button-box');
      if (qb && qb.parentElement === host) host.insertBefore(badge, qb);
      else host.append?.(badge);
    }
  }

  function syncDeBotSetManagedAttr(doc, attrName, targetSet, attrVal = 'true') {
    for (const el of doc.querySelectorAll?.('[' + attrName + ']') || []) {
      if (!targetSet.has(el)) el.removeAttribute(attrName);
    }
    for (const el of targetSet) {
      setNpAttrDiff(el, attrName, attrVal);
    }
  }

  function findDbNpRowVolumeEl(row, metricCol, mcEl) {
    const tokenVol = row.querySelector?.('[class*="_tokenVolume_"]');
    if (tokenVol) {
      for (const ch of tokenVol.children || []) {
        if (ch.nodeType !== 1) continue;
        const tag = String(ch.tagName || '').toUpperCase();
        if (tag !== 'DIV' && tag !== 'SPAN') continue;
        if (ch.hasAttribute?.('data-xxdb-np-mc-sub')) continue;
        if (ch.matches?.('.MuiStack-root, [class*="_root_"]')) continue;
        if (ch.querySelector?.('svg, img')) continue;
        return ch;
      }
      if ((tokenVol.children?.length || 0) === 0 && !tokenVol.hasAttribute?.('data-xxdb-np-mc-sub')) {
        const vt = String(tokenVol.textContent || '').replace(/\s+/g, ' ').trim();
        if (/^\$?[\d.,]+\s*[KMBT]?$/i.test(vt)) return tokenVol;
      }
    }
    const volRow = row.querySelector?.('[class*="_volume-row_"]');
    const volCand = (volRow ? volRow.querySelector?.('[class*="_volume_"]') : null)
      || row.querySelector?.('[class*="_volume_"]');
    if (
      volCand
      && !volCand.hasAttribute?.('data-xxdb-np-mc-sub')
      && !volCand.querySelector?.('svg, img')
      && (!metricCol || !metricCol.contains?.(volCand))
    ) {
      return volCand;
    }
    const leftScopes = [...(row.querySelectorAll?.('td[data-column="tokenAddress"], [class*="_left-cell_"], [class*="_token-text_"]') || [])];
    const scopes = leftScopes.length ? leftScopes : [row];
    let bareCand = null;
    for (const sc of scopes) {
      for (const el of sc.querySelectorAll?.('span, div, p, b, strong') || []) {
        if (el === row || el === mcEl || (el.children?.length || 0) > 0) continue;
        if (metricCol && (el === metricCol || metricCol.contains?.(el))) continue;
        if (
          el.hasAttribute?.('data-xxdb-np-mc-sub')
          || el.hasAttribute?.('data-xxdb-np-price')
          || el.hasAttribute?.('data-xxdb-np-24h')
          || hasDbNpAncestor(el, sc, /(?:favorite-fastbuy-button-box|_fastbuy_|_symbol_|_tokenTitle_)/, /^(?:TIME|BUTTON)$/i)
        ) continue;
        const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt || txt.length > 24) continue;
        if (/^\$[\d.,]+\s*[KMBT]?$/i.test(txt)) return el;
        if (!bareCand && /^\$?[\d.,]+\s*[KMBT]?$/i.test(txt)) bareCand = el;
      }
    }
    return bareCand;
  }

  function syncDeBotFavHotMcPriceSwap(row, metricCol, mcEl, tok, swapOn, tagged, missingTokens) {
    if (!row) return;
    if (!swapOn) {
      for (const el of row.querySelectorAll?.('[data-xxdb-np-mc-sub], [data-xxdb-np-price]') || []) {
        el.remove?.();
      }
      return;
    }
    const doc = row.ownerDocument || (typeof document !== 'undefined' ? document : null);
    const quote = (tok && tok.chain && tok.addr) ? readDeBotNpTokenQuote(tok.chain, tok.addr) : null;

    let mcText = quote?.mcNum > 0
      ? formatDbNpCompactUsd(quote.mcNum)
      : (quote?.mc ? formatDbNpCompactUsd(quote.mc) : '');
    if (!mcText && mcEl) {
      const rawMc = String(mcEl.textContent || '').replace(/\s+/g, ' ').trim();
      const stripped = rawMc.replace(/^(?:MC|Mkt\s*Cap|市值)\s*:?\s*/i, '').trim();
      if (/\$[\d.,]+\s*[KMBT]\b/i.test(stripped)) {
        mcText = formatDbNpCompactUsd(stripped);
      } else if (/^\$/.test(stripped)) {
        const mcNum = parseDbNpPositiveNum(stripped);
        if (mcNum !== null && mcNum >= 100) mcText = formatDbNpCompactUsd(mcNum);
      }
    }

    const volEl = findDbNpRowVolumeEl(row, metricCol, mcEl);
    const volParent = volEl?.parentElement || null;
    if (volEl && volParent && mcText) {
      tagged.volHidden.add(volEl);
      let mcSub = row.querySelector?.('[data-xxdb-np-mc-sub="true"]') || null;
      if (!mcSub && doc?.createElement) {
        mcSub = doc.createElement('span');
        mcSub.className = 'xxdb-np-mc-sub';
        mcSub.setAttribute('data-xxdb-np-mc-sub', 'true');
      }
      if (mcSub) {
        if (mcSub.textContent !== mcText) mcSub.textContent = mcText;
        const ch = volParent.children;
        const idxMc = ch ? Array.prototype.indexOf.call(ch, mcSub) : -1;
        const idxVol = ch ? Array.prototype.indexOf.call(ch, volEl) : -1;
        if (mcSub.parentElement !== volParent || idxMc < 0 || idxVol < 0 || idxMc !== idxVol - 1) {
          volParent.insertBefore(mcSub, volEl);
        }
      }
    } else {
      for (const stale of row.querySelectorAll?.('[data-xxdb-np-mc-sub]') || []) {
        stale.remove?.();
      }
    }

    const priceRaw = quote?.priceNum > 0 ? quote.priceNum : quote?.price;
    const priceText = priceRaw ? formatDbNpCompactPriceUsd(priceRaw) : '';
    if (!priceText && tok && tok.chain && tok.addr) {
      missingTokens.push(tok);
    }
    if (metricCol && priceText) {
      if (mcEl) tagged.mcReplaced.add(mcEl);
      let priceEl = metricCol.querySelector?.('[data-xxdb-np-price="true"]')
        || row.querySelector?.('[data-xxdb-np-price="true"]');
      if (!priceEl && doc?.createElement) {
        priceEl = doc.createElement('span');
        priceEl.className = 'xxdb-np-price';
        priceEl.setAttribute('data-xxdb-np-price', 'true');
      }
      if (priceEl) {
        if (priceEl.textContent !== priceText) priceEl.textContent = priceText;
        if (priceEl.parentElement !== metricCol) {
          if (mcEl && mcEl.parentElement === metricCol) {
            metricCol.insertBefore(priceEl, mcEl.nextSibling || null);
          } else {
            metricCol.append?.(priceEl);
          }
        }
      }
    } else {
      for (const stale of row.querySelectorAll?.('[data-xxdb-np-price]') || []) {
        stale.remove?.();
      }
    }
  }

  function clearDeBotNativePaneState(docOverride) {
    const doc = docOverride || (typeof document !== 'undefined' ? document : null);
    if (!doc) return;
    for (const b of doc.querySelectorAll?.('[data-xxdb-np-24h], [data-xxdb-np-drawer-toggle], [data-xxdb-np-mc-sub], [data-xxdb-np-price]') || []) {
      b.remove?.();
    }
    for (const attr of [
      'data-xxdb-native-pane', 'data-xxdb-np-tab', 'data-xxdb-np-drawer',
      'data-xxdb-np-tabbar', 'data-xxdb-np-toolbar', 'data-xxdb-np-row',
      'data-xxdb-np-green', 'data-xxdb-np-red', 'data-xxdb-np-metric-col',
      'data-xxdb-np-pct', 'data-xxdb-np-mc', 'data-xxdb-np-remark',
      'data-xxdb-np-track-box', 'data-xxdb-np-field',
      'data-xxdb-np-vol-hidden', 'data-xxdb-np-mc-replaced'
    ]) {
      for (const el of doc.querySelectorAll?.('[' + attr + ']') || []) {
        el.removeAttribute(attr);
      }
    }
  }

  function syncDeBotNativeSplitPanes(optsArg) {
    const doc = optsArg?.doc || (typeof document !== 'undefined' ? document : null);
    if (!doc?.querySelectorAll) return [];
    const np = optsArg?.np ? resolveCleanDeBotNativePane(optsArg.np) : lastAppliedDbNpCtx.np;
    const active = optsArg && 'active' in optsArg ? Boolean(optsArg.active && np.enabled !== false) : lastAppliedDbNpCtx.active;
    const lang = optsArg?.lang || lastAppliedDbNpCtx.lang || 'zh';

    const tagged = {
      panes: new Map(),
      tabBars: new Set(),
      toolbars: new Set(),
      rows: new Set(),
      greens: new Set(),
      reds: new Set(),
      metricCols: new Set(),
      pcts: new Set(),
      mcs: new Set(),
      remarks: new Set(),
      trackBoxes: new Set(),
      fields: new Map(),
      volHidden: new Set(),
      mcReplaced: new Set()
    };

    const detected = active ? findDeBotNativeSplitPanes(doc, { useCache: Boolean(optsArg?.useCache && !nativePaneDirty) }) : [];
    lastMatchedDbNpCount = detected.length;
    const missingTokens = [];

    if (!active) {
      clearDeBotNativePaneState(doc);
      return detected;
    }

    for (const item of detected) {
      const { pane, tabBar, toolbars, activeTab } = item;
      tagged.panes.set(pane, activeTab);
      if (tabBar) tagged.tabBars.add(tabBar);
      for (const tb of toolbars) tagged.toolbars.add(tb);
      syncDeBotNativePaneDrawer(pane, tabBar, toolbars, np, active, lang);

      const rows = findDeBotNpRows(pane, tabBar, toolbars);
      for (const row of rows) {
        tagged.rows.add(row);
        const trackBox = activeTab === 'track'
          ? findDeBotTrackBox(row)
          : (row.matches?.('[data-token-detail-press="true"], [class*="_card_"]') ? findDeBotTrackBox(row) : null);
        const isTrackRow = activeTab === 'track' || Boolean(trackBox);

        let metricRes = null;
        if (isTrackRow) {
          if (trackBox) tagged.trackBoxes.add(trackBox);
          tagDeBotTrackRowDetails(row, trackBox, tagged);
        } else {
          metricRes = tagDeBotMetricRowDetails(row, tagged);
        }

        for (const el of row.querySelectorAll?.('span, div, p, b, strong, em, a') || []) {
          if (
            el.hasAttribute?.('data-xxdb-np-24h')
            || el.hasAttribute?.('data-xxdb-np-price')
            || el.hasAttribute?.('data-xxdb-np-mc-sub')
            || tagged.remarks.has(el)
            || [...tagged.remarks].some(r => r.contains?.(el))
          ) continue;
          if (el.closest?.('.favorite-fastbuy-button-box, [class*="_fastbuy_"]')) continue;
          const kind = classifyDeBotNpGreenRed(el);
          if (kind === 'green') tagged.greens.add(el);
          else if (kind === 'red') tagged.reds.add(el);
        }
        for (const el of [...tagged.greens]) {
          if ([...tagged.greens].some(other => other !== el && el.contains?.(other))) tagged.greens.delete(el);
        }
        for (const el of [...tagged.reds]) {
          if ([...tagged.reds].some(other => other !== el && el.contains?.(other))) tagged.reds.delete(el);
        }

        const tok = extractDbNpRowToken(row);
        const allowRow24h = np.show24h !== false && (!isTrackRow || np.trackFields?.pct24h !== false);
        const hasExistingPct = !isTrackRow && (
          [...tagged.pcts].some(p => row.contains?.(p))
          || [...(row.querySelectorAll?.('span, div, p, b, strong') || [])].some(el => (
            !el.hasAttribute?.('data-xxdb-np-24h')
            && !el.hasAttribute?.('data-xxdb-np-price')
            && !el.hasAttribute?.('data-xxdb-np-mc-sub')
            && (el.children?.length || 0) === 0
            && /^[+-]?\s*\d+(?:\.\d+)?%$/.test(String(el.textContent || '').trim())
          ))
        );
        if (!allowRow24h || hasExistingPct) {
          syncDeBotNp24hBadgeForRow(row, null, null, false);
        } else {
          const metric = tok ? readDeBotNpCached24h(tok.chain, tok.addr) : null;
          if (metric) {
            const targetHost = isTrackRow
              ? (trackBox || row)
              : ([...tagged.metricCols].find(mc => row.contains?.(mc)) || row);
            syncDeBotNp24hBadgeForRow(row, targetHost, metric, true);
          } else {
            syncDeBotNp24hBadgeForRow(row, null, null, false);
            if (tok && tok.chain && tok.addr) missingTokens.push(tok);
          }
        }

        if (!isTrackRow) {
          syncDeBotFavHotMcPriceSwap(
            row,
            metricRes?.metricCol || null,
            metricRes?.mcEl || null,
            tok,
            np.favMcPriceSwap !== false,
            tagged,
            missingTokens
          );
        } else {
          for (const el of row.querySelectorAll?.('[data-xxdb-np-mc-sub], [data-xxdb-np-price]') || []) {
            el.remove?.();
          }
        }
      }
    }

    for (const el of doc.querySelectorAll?.('[data-xxdb-native-pane]') || []) {
      if (!tagged.panes.has(el)) {
        el.removeAttribute('data-xxdb-native-pane');
        el.removeAttribute('data-xxdb-np-tab');
        el.removeAttribute('data-xxdb-np-drawer');
      }
    }
    for (const [pane, tab] of tagged.panes.entries()) {
      setNpAttrDiff(pane, 'data-xxdb-native-pane', 'true');
      setNpAttrDiff(pane, 'data-xxdb-np-tab', tab || null);
    }
    syncDeBotSetManagedAttr(doc, 'data-xxdb-np-tabbar', tagged.tabBars);
    syncDeBotSetManagedAttr(doc, 'data-xxdb-np-toolbar', tagged.toolbars);
    syncDeBotSetManagedAttr(doc, 'data-xxdb-np-row', tagged.rows);
    syncDeBotSetManagedAttr(doc, 'data-xxdb-np-green', tagged.greens);
    syncDeBotSetManagedAttr(doc, 'data-xxdb-np-red', tagged.reds);
    syncDeBotSetManagedAttr(doc, 'data-xxdb-np-metric-col', tagged.metricCols);
    syncDeBotSetManagedAttr(doc, 'data-xxdb-np-pct', tagged.pcts);
    syncDeBotSetManagedAttr(doc, 'data-xxdb-np-mc', tagged.mcs);
    syncDeBotSetManagedAttr(doc, 'data-xxdb-np-remark', tagged.remarks);
    syncDeBotSetManagedAttr(doc, 'data-xxdb-np-track-box', tagged.trackBoxes);
    syncDeBotSetManagedAttr(doc, 'data-xxdb-np-vol-hidden', tagged.volHidden);
    syncDeBotSetManagedAttr(doc, 'data-xxdb-np-mc-replaced', tagged.mcReplaced);

    for (const el of doc.querySelectorAll?.('[data-xxdb-np-field]') || []) {
      if (!tagged.fields.has(el)) el.removeAttribute('data-xxdb-np-field');
    }
    for (const [el, fType] of tagged.fields.entries()) {
      setNpAttrDiff(el, 'data-xxdb-np-field', fType);
    }

    if (active && missingTokens.length > 0 && typeof globalThis.xxDebotUiHelpers?.scheduleDeBotNativePane24hFetch === 'function') {
      globalThis.xxDebotUiHelpers.scheduleDeBotNativePane24hFetch(missingTokens);
    }
    return detected;
  }

  globalThis.xxDebotHelpers = {
    classifyActivityRow,
    isDeBotDarkPage,
    readDeBotRecentHistory,
    findSecondaryTopStrip,
    syncTopStrip,
    DEFAULT_NATIVE_PANE: DEFAULT_NP_OPTS,
    NATIVE_PANE_XXYY_PRESET: NP_XXYY_PRESET,
    NATIVE_PANE_TRACK_WIDTHS: NP_TRACK_WIDTHS,
    NATIVE_PANE_TRACK_FIELDS: NP_TRACK_FIELDS,
    cleanNativePane: localCleanDeBotNativePane,
    applyDeBotNativePaneStyles,
    findDeBotNativeSplitPanes,
    syncDeBotNativeSplitPanes,
    clearDeBotNativePaneState,
    formatDbNpCompactUsd,
    formatDbNpCompactPriceUsd,
    readDeBotNpTokenQuote
  };

  const isDebotHost = typeof location !== 'undefined'
    && typeof document !== 'undefined'
    && /(?:^|\.)debot\.ai$/i.test(location.hostname || '');
  if (!isDebotHost || globalThis.xxDebotSync) return;

  const root = document.documentElement;
  const version = typeof chrome !== 'undefined' && chrome.runtime?.getManifest ? chrome.runtime.getManifest().version : '1.6.0';
  const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform || '');
  const KEY_X = IS_MAC ? '⌥+X' : 'Alt+X';
  const KEY_SHIFT_X = IS_MAC ? '⌥+⇧+X' : 'Alt+Shift+X';
  const FONT_UI = '"XXYY Inter",-apple-system,BlinkMacSystemFont,"Segoe UI Variable Text","Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif';
  const FONT_MONO = '"IBM Plex Mono","Cascadia Mono",Consolas,ui-monospace,SFMono-Regular,Menlo,monospace';
  const forced = typeof matchMedia === 'function'
    ? matchMedia('(forced-colors: active)')
    : { matches: false, addEventListener: () => {} };

  const COPY = {
    zh: {
      brand: 'DeBot · XXYY',
      xxyy: 'XXYY 外观',
      native: 'DeBot 原版',
      mixed: '已自定义',
      lightWarn: '检测到 DeBot 处于浅色模式，请切换至深色模式或点击强制启用',
      toggleTip: `一键切换 XXYY / DeBot 原版 (${KEY_SHIFT_X})`,
      openTip: `打开 DeBot XXYY 快捷设置面板 (${KEY_X})`,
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
        sidebarNewTab: '新标签打开',
        trackToken24h: '追踪 24h 涨跌',
        headerToken24h: '代币栏 24h 涨跌'
      },
      badgesTitle: '24h 涨跌显示',
      addCol: '+ 新增分栏',
      navTitle: '快捷导航栏',
      navItems: {
        recent: '最近',
        hold: '持有',
        fav: '自选',
        hot: '热门',
        track: '追踪',
        social: '社媒',
        ai: 'AI'
      },
      recentTitle: '最近浏览',
      recentEmpty: '暂无最近浏览代币',
      pickNavTitle: '选择快捷按钮',
      forceBtn: '强制启用',
      diagTitle: '当前页状态',
      preset1m: '1m 视图',
      presetTip: '切换 1 分钟 / 每屏约 68 根 K 线 (再点还原)',
      hint: `${KEY_X} 设置 · ${KEY_SHIFT_X} 切换`,
      reset: '恢复默认',
      close: '关闭',
      langBtn: 'EN',
      shortOn: 'XXYY',
      shortOff: 'DeBot'
    },
    en: {
      brand: 'DeBot · XXYY',
      xxyy: 'XXYY',
      native: 'DeBot original',
      mixed: 'Mixed',
      lightWarn: 'DeBot is in Light Mode. Switch DeBot to Dark Mode or force enable.',
      toggleTip: `Toggle XXYY / DeBot original (${KEY_SHIFT_X})`,
      openTip: `Open DeBot XXYY quick settings (${KEY_X})`,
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
        sidebarNewTab: 'New tab',
        trackToken24h: 'Track 24h %',
        headerToken24h: 'Header 24h %'
      },
      badgesTitle: '24h change badges',
      addCol: '+ Add column',
      navTitle: 'Quick navigation',
      navItems: {
        recent: 'Recent',
        hold: 'Hold',
        fav: 'Watch',
        hot: 'Hot',
        track: 'Track',
        social: 'Social',
        ai: 'AI'
      },
      recentTitle: 'Recent History',
      recentEmpty: 'No recent tokens yet',
      pickNavTitle: 'Pick QuickNav pills',
      forceBtn: 'Force enable',
      diagTitle: 'Page status',
      preset1m: '1m View',
      presetTip: 'Match screenshot: 1m, ~68 bars per screen (click again to restore)',
      hint: `${KEY_X} Settings · ${KEY_SHIFT_X} Toggle`,
      reset: 'Reset',
      close: 'Close',
      langBtn: '中文',
      shortOn: 'XXYY',
      shortOff: 'DeBot'
    }
  };

  let state = {
    mode: 'xxyy',
    language: 'zh',
    parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' },
    opts: { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, nativePane: resolveCleanDeBotNativePane(globalThis.xxDebotPrefs?.DEFAULT_NATIVE_PANE), ...(globalThis.xxDebotPrefs?.defaults || { enabled: true, forceDark: false, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false, trackToken24h: true, headerToken24h: true }) },
    allowed: true
  };
  function getDeBotNativePanePrefs() {
    return resolveCleanDeBotNativePane(state.opts?.nativePane);
  }
  function isDeBotNativePaneActive(np = getDeBotNativePanePrefs()) {
    return Boolean(state.allowed && state.mode !== 'native' && np.enabled !== false);
  }
  function commitNativePane(patch) {
    if (!patch || typeof patch !== 'object') return;
    const p = globalThis.xxDebotPrefs;
    const cur = getDeBotNativePanePrefs();
    const merged = resolveCleanDeBotNativePane({
      ...cur,
      ...patch,
      trackFields: patch.trackFields ? { ...cur.trackFields, ...patch.trackFields } : cur.trackFields
    });
    state.opts = { ...(state.opts || {}), nativePane: merged };
    const active = isDeBotNativePaneActive(merged);
    applyDeBotNativePaneStyles(merged, active, state.language);
    if (typeof root.getAttribute === 'function') lastAppliedRootStyleAttr = root.getAttribute('style') || '';
    syncDeBotNativeSplitPanes({ np: merged, active, lang: state.language });
    if (typeof p?.setNativePane === 'function') return p.setNativePane(patch);
  }
  function commitNativePaneXxyyPreset() {
    const p = globalThis.xxDebotPrefs;
    const cur = getDeBotNativePanePrefs();
    const merged = resolveCleanDeBotNativePane({
      ...cur,
      ...NP_XXYY_PRESET,
      trackBoxWidth: cur.trackBoxWidth,
      trackBoxPx: cur.trackBoxPx,
      trackFields: cur.trackFields
    });
    state.opts = { ...(state.opts || {}), nativePane: merged };
    const active = isDeBotNativePaneActive(merged);
    applyDeBotNativePaneStyles(merged, active, state.language);
    if (typeof root.getAttribute === 'function') lastAppliedRootStyleAttr = root.getAttribute('style') || '';
    syncDeBotNativeSplitPanes({ np: merged, active, lang: state.language });
    if (typeof p?.applyNativePaneXxyyPreset === 'function') return p.applyNativePaneXxyyPreset();
    if (typeof p?.setNativePane === 'function') return p.setNativePane(merged);
  }
  function commitNativePaneReset() {
    const p = globalThis.xxDebotPrefs;
    const defNp = resolveCleanDeBotNativePane(p?.DEFAULT_NATIVE_PANE || DEFAULT_NP_OPTS);
    state.opts = { ...(state.opts || {}), nativePane: defNp };
    const active = isDeBotNativePaneActive(defNp);
    applyDeBotNativePaneStyles(defNp, active, state.language);
    if (typeof root.getAttribute === 'function') lastAppliedRootStyleAttr = root.getAttribute('style') || '';
    syncDeBotNativeSplitPanes({ np: defNp, active, lang: state.language });
    if (typeof p?.resetNativePane === 'function') return p.resetNativePane();
    if (typeof p?.setNativePane === 'function') return p.setNativePane(defNp);
  }
  let ready = false;
  let lastHref = location.href;
  let scanTimer = 0;
  let scanRafId = 0;
  let lastScanRunAt = 0;
  let presetSyncTimer = 0;
  let dbNpBatchTimer = 0;
  let observedBody = null;
  let observersConnected = false;
  let isDisabledState = false;
  let lastTapEnabledEmitted = null;
  let lastAppliedRootStyleAttr = '';
  let cachedTokenHeaderBar = null;
  let structureCache = null;
  let structureCacheDirty = true;
  let triggerHeaderDirty = true;
  let chartLayoutDirty = true;
  let chartParentPosCache = new WeakMap();

  function invalidateTokenHeaderBarCache() {
    cachedTokenHeaderBar = null;
  }

  function invalidateStructureCaches(markNativeDirty = true) {
    structureCacheDirty = true;
    triggerHeaderDirty = true;
    chartLayoutDirty = true;
    invalidateTokenHeaderBarCache();
    if (markNativeDirty) invalidateNativeSplitPaneCache();
  }

  let triggerHost, triggerRefs, floatingMode = false, floatBottom = 52, rejectedHeader = null;
  let popoverHost, popoverShadow, popoverBox, popoverOpen = false, lastAnchor = null, lastPopoverHtml = '', pointerDownInPopover = false;
  let chartBarHost, chartBarRefs, chartFrameRef = null;
  let chartWatchMut = null, chartPollTimer = 0;
  let quickNavHost = null, quickNavSig = '', quickNavPopHost = null, quickNavPopKind = '', quickNavPopAnchor = null;
  let activeStripKey = '';
  let activeFooterKey = '';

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
    const p = globalThis.xxDebotPrefs;
    return typeof p?.cleanViewZoom === 'function' ? p.cleanViewZoom(raw) : localCleanViewZoom(raw);
  }
  function resolveCleanViewZoomScopes(raw) {
    const p = globalThis.xxDebotPrefs;
    return typeof p?.cleanViewZoomScopes === 'function' ? p.cleanViewZoomScopes(raw) : localCleanViewZoomScopes(raw);
  }
  function resolveComputeUiZoom(rawZoom) {
    const p = globalThis.xxDebotPrefs;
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
    const p = globalThis.xxDebotPrefs;
    const vz = resolveCleanViewZoom(rawZoom);
    state.opts = { ...(state.opts || {}), viewZoom: vz };
    if (!p) return;
    if (typeof p.setViewZoom === 'function') return p.setViewZoom(vz);
    if (typeof p.opt === 'function') return p.opt('viewZoom', vz);
  }
  function commitViewZoomScope(scopeKey, enabled) {
    if (!VIEW_ZOOM_SCOPE_KEYS.includes(scopeKey)) return;
    const p = globalThis.xxDebotPrefs;
    const curScopes = resolveCleanViewZoomScopes(state.opts?.viewZoomScopes);
    const nextScopes = { ...curScopes, [scopeKey]: Boolean(enabled) };
    state.opts = { ...(state.opts || {}), viewZoomScopes: nextScopes };
    if (!p) return;
    if (typeof p.setViewZoomScope === 'function') return p.setViewZoomScope(scopeKey, Boolean(enabled));
    if (typeof p.setViewZoomScopes === 'function') return p.setViewZoomScopes(nextScopes);
  }
  function commitTokenPriceTop(rawVal) {
    const val = Boolean(rawVal);
    const p = globalThis.xxDebotPrefs;
    state.opts = { ...(state.opts || {}), tokenPriceTop: val };
    if (!p) return;
    if (typeof p.setTokenPriceTop === 'function') return p.setTokenPriceTop(val);
    if (typeof p.opt === 'function') return p.opt('tokenPriceTop', val);
  }
  function commitTrackToken24h(rawVal) {
    const val = rawVal !== false;
    const p = globalThis.xxDebotPrefs;
    state.opts = { ...(state.opts || {}), trackToken24h: val };
    if (!p) return;
    if (typeof p.setTrackToken24h === 'function') return p.setTrackToken24h(val);
    if (typeof p.opt === 'function') return p.opt('trackToken24h', val);
  }
  function commitHeaderToken24h(rawVal) {
    const val = rawVal !== false;
    const p = globalThis.xxDebotPrefs;
    state.opts = { ...(state.opts || {}), headerToken24h: val };
    syncHeaderToken24h();
    if (!p) return;
    if (typeof p.setHeaderToken24h === 'function') return p.setHeaderToken24h(val);
    if (typeof p.opt === 'function') return p.opt('headerToken24h', val);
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
    const p = globalThis.xxDebotPrefs;
    if (!p) return;
    const w = clampColWidth(rawWidth, p.DEFAULT_COL_WIDTH || DEFAULT_COL_WIDTH);
    const nextCols = patchSidebarColOpts(colId, { width: w });
    if (typeof p.setColWidth === 'function') return p.setColWidth(colId, w);
    if (typeof p.setCols === 'function') return p.setCols(nextCols);
    if (typeof p.updateCol === 'function') return p.updateCol(colId, { width: w });
  }
  function commitColBg(colId, rawBg) {
    const p = globalThis.xxDebotPrefs;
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
    return globalThis.xxDebotPrefs?.getColFontPreset?.(col) ?? localDetectColFontPreset(col);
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
    const p = globalThis.xxDebotPrefs;
    if (!p) return;
    const key = String(rawPreset || '').trim().toLowerCase();
    const fonts = buildColPresetFonts(key);
    if (!fonts) return;
    const nextCols = patchSidebarColOpts(colId, { fonts });
    if (typeof p.applyColFontPreset === 'function') return p.applyColFontPreset(colId, key);
    if (typeof p.updateCol === 'function') return p.updateCol(colId, { fonts });
    if (typeof p.setCols === 'function') return p.setCols(nextCols);
  }

  const OWN_MUT_SEL = '[data-xxyy-debot-trigger],[data-xxyy-debot-popover-host],[data-xxyy-debot-chart-bar],[data-xxdb-quicknav],[data-xxdb-quicknav-pop],[data-xxdb-sb-dock],[data-xxdb-sb],[data-xxdb-sb-frame],[data-xxdb-spa-temp],[data-xxdb-header-24h],[data-xxdb-np-drawer-toggle],[data-xxdb-np-24h],[data-xxdb-np-mc-sub],[data-xxdb-np-price]';
  const isHidden = () => typeof document !== 'undefined' && document.hidden === true;
  const setText = (el, v) => { if (el && el.textContent !== v) el.textContent = v; };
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

  const escHtml = s => String(s ?? '').replace(/[&<>"']/g, ch => (
    ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;'
  ));

  const NAV_NATIVE = {
    recent: { kind: 'strip', labels: ['最近', 'Recent'] },
    hold: { kind: 'strip', labels: ['持有', 'Hold', 'Holding', 'Holdings'] },
    fav: { kind: 'strip', labels: ['观察代币', '自选', 'Watchlist', 'Watch'] },
    hot: { kind: 'footer', labels: ['热门', 'Hot', 'Trending'] },
    track: { kind: 'footer', labels: ['钱包追踪', 'Wallet Track', 'Track'] },
    social: { kind: 'footer', labels: ['社媒监控', 'Social Monitor', 'Social'] },
    ai: { kind: 'footer', labels: ['AI 信号', 'AI Signal', 'AI Signals'] }
  };

  function toggleNavItem(key) {
    const pool = globalThis.xxDebotPrefs?.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social', 'ai'];
    const cur = Array.isArray(state.opts.navItems) ? state.opts.navItems : ['recent', 'hold', 'fav', 'hot', 'track', 'social'];
    let next;
    if (cur.includes(key)) {
      if (cur.length <= 1) return;
      next = cur.filter(k => k !== key);
    } else {
      const set = new Set([...cur, key]);
      next = pool.filter(k => set.has(k));
    }
    globalThis.xxDebotPrefs?.setNavItems(next);
  }

  function findTopStripEl() {
    const anchor = document.querySelector('.favorite-bar-virtual-scroller')
      || document.querySelector('[aria-label="最近"], [aria-label="持有"], [aria-label="观察代币"]');
    return anchor?.closest('.page-wrapper > *') || null;
  }

  function findStripNativeBtn(labels) {
    const strip = findTopStripEl() || document;
    const roots = strip !== document ? [strip, document] : [document];
    const esc = s => (typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'));
    for (const scope of roots) {
      for (const lbl of labels) {
        const hit = scope.querySelector('[aria-label="' + esc(lbl) + '"]');
        if (hit && !hit.closest('[data-xxdb-quicknav],[data-xxdb-quicknav-pop]')) {
          return hit.closest('button, [role="button"]') || hit;
        }
      }
    }
    return null;
  }

  function detectActiveStripKey() {
    for (const k of ['recent', 'hold', 'fav']) {
      const btn = findStripNativeBtn(NAV_NATIVE[k].labels);
      if (!btn || typeof getComputedStyle !== 'function') continue;
      const svg = btn.querySelector('svg') || btn;
      const rgb = parseRgbColor(getComputedStyle(svg).color) || parseRgbColor(getComputedStyle(btn).color);
      if (rgb && (rgb[0] + rgb[1] + rgb[2]) / 3 > 190) return k;
    }
    return '';
  }

  function findFooterNativeBtn(labels) {
    const wrapper = findPageWrapper();
    const footer = document.querySelector('[data-xxdb-footer]') || findFooterBar(wrapper);
    const scopes = footer ? [footer, wrapper] : [wrapper];
    const norm = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const wanted = labels.map(norm);
    for (const scope of scopes) {
      if (!scope) continue;
      const btns = [...scope.querySelectorAll('button, a')].filter(
        el => !el.closest('header, [data-xxdb-quicknav], [data-xxdb-quicknav-pop], .favorite-bar-virtual-scroller')
      );
      for (const w of wanted) {
        const exact = btns.find(el => norm(el.textContent) === w || norm(el.getAttribute('aria-label')) === w);
        if (exact) return exact;
      }
      for (const w of wanted) {
        const partial = btns.find(el => norm(el.textContent).includes(w));
        if (partial) return partial;
      }
    }
    return null;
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
    const vw = window.innerWidth, vh = window.innerHeight, margin = 8;
    const rect = anchor?.isConnected ? anchor.getBoundingClientRect() : null;
    const pw = pop.offsetWidth || 256;
    const ph = pop.offsetHeight || 220;
    let left = rect ? rect.left : 14;
    left = Math.max(margin, Math.min(vw - pw - margin, left));
    let top = rect ? rect.bottom + 6 : 86;
    if (top + ph > vh - margin && rect && rect.top - ph - 6 >= margin) {
      top = rect.top - ph - 6;
    }
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function renderQuickNavPop() {
    if (!quickNavPopHost) return;
    const c = t();
    if (quickNavPopKind === 'recent') {
      const items = readDeBotRecentHistory(globalThis.localStorage, location.pathname);
      const recentAvFallback = sym => {
        const s = String(sym || '').trim();
        if (!s) return '·';
        const m = s.match(/^(?:[\u{1F1E6}-\u{1F1FF}]{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/u);
        if (m) {
          const rest = s.slice(m[0].length).replace(/^[\s\-_.:/]+/, '');
          if (rest) return rest.slice(0, 2).toUpperCase();
          return m[0];
        }
        return s.slice(0, 2).toUpperCase();
      };
      const rowsHtml = items.length
        ? items.map(item => `
            <a class="xxdb-rec-item" href="${escHtml(item.href)}" title="${escHtml(item.symbol)}">
              <span class="xxdb-rec-av">${item.logo ? `<img src="${escHtml(item.logo)}" alt="" referrerpolicy="no-referrer">` : escHtml(recentAvFallback(item.symbol))}</span>
              <span class="xxdb-rec-sym" title="${escHtml(item.symbol)}">${escHtml(item.symbol)}</span>
              <span class="xxdb-rec-chain">${escHtml(item.chain)}</span>
              ${item.mc ? `<span class="xxdb-rec-mc">${escHtml(item.mc)}</span>` : ''}
              ${item.pct ? `<span class="xxdb-rec-mc" style="margin-left:4px;color:${item.pctDown ? '#F0616D' : '#25AD75'}">${escHtml(item.pct)}</span>` : ''}
            </a>`).join('')
        : `<div class="xxdb-rec-empty">${escHtml(c.recentEmpty)}</div>`;
      quickNavPopHost.innerHTML = `
        <div class="xxdb-pop-head"><span>${escHtml(c.recentTitle)}</span><span>${items.length}</span></div>
        <div class="xxdb-rec-list">${rowsHtml}</div>
      `;
      for (const img of quickNavPopHost.querySelectorAll('img')) {
        img.addEventListener('error', () => {
          const av = img.parentElement;
          const sym = av?.nextElementSibling?.textContent || '?';
          if (av) av.textContent = recentAvFallback(sym);
        }, { once: true });
      }
    } else if (quickNavPopKind === 'config') {
      const pool = globalThis.xxDebotPrefs?.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social', 'ai'];
      const cur = Array.isArray(state.opts.navItems) ? state.opts.navItems : ['recent', 'hold', 'fav', 'hot', 'track', 'social'];
      quickNavPopHost.innerHTML = `
        <div class="xxdb-pop-head"><span>${escHtml(c.pickNavTitle)}</span></div>
        <div class="xxdb-pop-chips">
          ${pool.map(k => `<button type="button" class="xxdb-pop-chip" data-qn-pick="${escHtml(k)}" aria-pressed="${cur.includes(k)}">${escHtml(c.navItems[k] || k)}</button>`).join('')}
        </div>
      `;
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
    quickNavPopHost.setAttribute('data-xxdb-quicknav-pop', kind);
    quickNavPopHost.addEventListener('click', e => {
      const chip = e.target.closest('[data-qn-pick]');
      if (chip && e.isTrusted) {
        e.stopPropagation();
        toggleNavItem(chip.dataset.qnPick);
        return;
      }
      const link = e.target.closest('a.xxdb-rec-item');
      if (link) {
        const href = link.getAttribute('href') || '';
        const plainLeft = !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && (e.button == null || e.button === 0);
        if (plainLeft && /\/token\//i.test(href)) {
          e.preventDefault();
          e.stopPropagation();
          root.setAttribute('data-xxdb-spa-nav', href);
          try {
            root.dispatchEvent(new CustomEvent('xxdb:spa-nav', { detail: { href } }));
          } catch {}
        }
        closeQuickNavPop();
      }
    });
    root.append(quickNavPopHost);
    renderQuickNavPop();
  }

  function handleQuickNavAction(key, btnEl, forcePop = false) {
    const spec = NAV_NATIVE[key];
    if (!spec) return;
    if (key === 'recent' && forcePop) {
      openQuickNavPop('recent', btnEl);
      return;
    }
    if (spec.kind === 'strip') {
      const nativeBtn = findStripNativeBtn(spec.labels);
      const wasActive = activeStripKey === key;
      activeStripKey = key;
      if (nativeBtn) nativeBtn.click();
      if (key === 'recent' && (wasActive || !nativeBtn)) {
        openQuickNavPop('recent', btnEl);
      } else {
        closeQuickNavPop();
      }
    } else {
      closeQuickNavPop();
      activeFooterKey = key;
      const nativeBtn = findFooterNativeBtn(spec.labels);
      if (nativeBtn) nativeBtn.click();
    }
    ensureQuickNav();
  }

  function findQuickNavMount() {
    const stripRoot = findTopStripEl();
    const scroller = document.querySelector('.favorite-bar-virtual-scroller');
    const controlsBtn = document.querySelector('[aria-label="最近"], [aria-label="持有"], [aria-label="观察代币"]');

    if (stripRoot) {
      const anchor = controlsBtn || scroller;
      let direct = anchor;
      while (direct && direct.parentElement !== stripRoot) direct = direct.parentElement;
      const stripCs = direct ? getComputedStyle(stripRoot) : null;
      if (direct && stripCs?.display.includes('flex') && stripCs.flexDirection !== 'column') {
        if (controlsBtn && direct.contains(controlsBtn)) {
          let next = direct.nextElementSibling;
          while (next && next.hasAttribute?.('data-xxdb-quicknav')) next = next.nextElementSibling;
          return { parent: stripRoot, before: next || null };
        }
        return { parent: stripRoot, before: direct };
      }
    }

    if (scroller) {
      let child = scroller;
      let parent = scroller.parentElement;
      while (parent && parent !== document.body && parent !== root) {
        const cs = getComputedStyle(parent);
        if (cs.display.includes('flex') && cs.flexDirection !== 'column') {
          return { parent, before: child };
        }
        if (parent === stripRoot) break;
        child = parent;
        parent = parent.parentElement;
      }
      if (scroller.parentElement) return { parent: scroller.parentElement, before: scroller };
    }
    const header = document.querySelector('header.MuiAppBar-root') || document.querySelector('header');
    const toolbar = header?.querySelector('.MuiToolbar-root') || header;
    if (toolbar) return { parent: toolbar, before: toolbar.lastElementChild || null };
    return null;
  }

  function ensureQuickNav() {
    const show = Boolean(
      state.allowed
      && state.mode !== 'native'
      && state.parts.sidebar !== 'xxyy'
      && state.opts.quickNav === true
    );
    if (!show) {
      quickNavHost?.remove();
      quickNavHost = null;
      quickNavSig = '';
      closeQuickNavPop();
      for (const stale of document.querySelectorAll?.('[data-xxdb-quicknav], [data-xxdb-quicknav-pop]') || []) {
        stale.remove();
      }
      return;
    }
    const mount = findQuickNavMount();
    if (!mount || !mount.parent) return;

    const detected = detectActiveStripKey();
    if (detected) activeStripKey = detected;

    const c = t();
    const items = Array.isArray(state.opts.navItems) && state.opts.navItems.length
      ? state.opts.navItems
      : ['recent', 'hold', 'fav', 'hot', 'track', 'social'];

    if (!quickNavHost) {
      quickNavHost = document.createElement('nav');
      quickNavHost.setAttribute('data-xxdb-quicknav', '');
      quickNavHost.addEventListener('click', e => {
        const btn = e.target.closest('button');
        if (!btn || !e.isTrusted) return;
        e.stopPropagation();
        if (btn.dataset.qnDrop) {
          handleQuickNavAction('recent', btn, true);
        } else if (btn.dataset.qnCfg) {
          openQuickNavPop('config', btn);
        } else if (btn.dataset.qnKey) {
          handleQuickNavAction(btn.dataset.qnKey, btn, false);
        }
      });
    }

    const beforeEl = (mount.before && mount.before !== quickNavHost && mount.before.parentElement === mount.parent)
      ? mount.before
      : null;
    if (quickNavHost.parentElement !== mount.parent || (beforeEl ? quickNavHost.nextElementSibling !== beforeEl : quickNavHost.nextElementSibling !== null)) {
      if (beforeEl) mount.parent.insertBefore(quickNavHost, beforeEl);
      else mount.parent.append(quickNavHost);
    }

    const sig = state.language + '|' + items.join(',') + '|' + activeStripKey + '|' + activeFooterKey;
    if (sig !== quickNavSig) {
      quickNavSig = sig;
      quickNavHost.setAttribute('aria-label', c.navTitle);
      const html = items.map(k => {
        const label = escHtml(c.navItems[k] || k);
        const active = (NAV_NATIVE[k]?.kind === 'strip' ? activeStripKey === k : activeFooterKey === k);
        if (k === 'recent') {
          return `<span class="xxdb-qn-group"><button type="button" data-qn-key="recent" aria-pressed="${active}">${label}</button><button type="button" class="xxdb-qn-drop" data-qn-drop="recent" aria-label="${escHtml(c.recentTitle)}" title="${escHtml(c.recentTitle)}">▾</button></span>`;
        }
        return `<button type="button" data-qn-key="${escHtml(k)}" aria-pressed="${active}">${label}</button>`;
      }).join('') + `<button type="button" class="xxdb-qn-cfg" data-qn-cfg="1" aria-label="${escHtml(c.pickNavTitle)}" title="${escHtml(c.pickNavTitle)}">⚙</button>`;
      quickNavHost.innerHTML = html;
    }

    if (quickNavPopHost) renderQuickNavPop();
  }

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

  function findPageWrapper() {
    return document.querySelector('.page-wrapper') || document.querySelector('#root > div') || document.body;
  }

  function findChartFrame() {
    return document.querySelector('iframe[data-xxdb-chart="xxyy"]')
      || document.querySelector('iframe[id^="tradingview_"], iframe[title="Financial Chart"], iframe[src*="tradingview"], #global-tv-chart-container iframe');
  }

  function findTradePane(wrapper) {
    if (!wrapper) return null;
    const TRADE_TAB_RE = /^(?:买入|卖出|自动|buy|sell|auto|limit)$/i;
    const minLeft = (typeof window !== 'undefined' ? window.innerWidth : 1440) * 0.42;
    for (const tablist of wrapper.querySelectorAll('[role="tablist"]')) {
      if (tablist.closest('header, [data-xxdb-footer], [data-xxdb-sb-dock], [data-xxdb-sb], .MuiDrawer-paper, .MuiDialog-paper, .MuiPopover-paper')) continue;
      const tabs = [...tablist.querySelectorAll('[role="tab"]')];
      const hits = tabs.filter(tab => TRADE_TAB_RE.test((tab.textContent || '').trim())).length;
      if (hits < 2) continue;
      let cur = tablist.parentElement;
      let best = null;
      while (cur && cur !== wrapper && cur !== document.body && cur !== root) {
        if (cur.querySelector('iframe[id^="tradingview_"], iframe[src*="tradingview"], table.MuiTable-root, [data-xxdb-sb-dock]')) break;
        const r = cur.getBoundingClientRect();
        if (r.width >= 220 && r.width <= 580 && r.height >= 240 && r.left > minLeft) {
          best = cur;
        }
        cur = cur.parentElement;
      }
      if (best) return best;
    }
    return null;
  }

  function findFooterBar(wrapper) {
    if (!wrapper) return null;
    const FOOTER_TEXT_RE = /(?:战壕|钱包追踪|社媒监控|进阶监控|钱包动向|AI\s*信号|代币喊单|Trenches|Wallet\s*Track)/i;
    const candidates = wrapper === document.body
      ? [...document.body.children]
      : [...wrapper.children, ...document.querySelectorAll('footer')];
    for (const el of candidates) {
      if (!el || el.tagName === 'HEADER') continue;
      if (el.querySelector('iframe[id^="tradingview_"], table.MuiTable-root, .favorite-bar-virtual-scroller, [data-xxdb-sb-dock]')) continue;
      const r = el.getBoundingClientRect();
      if (r.height < 24 || r.height > 68 || r.width < 300) continue;
      if (r.top < window.innerHeight * 0.55) continue;
      const btnCount = el.querySelectorAll('button, a').length;
      if (btnCount >= 3 || FOOTER_TEXT_RE.test(el.textContent || '')) return el;
    }
    return null;
  }

  function findDashboardContainer(wrapper, tradePane) {
    if (!wrapper) return null;
    const DASH_TAB_RE = /^(?:活动|持仓分析|交易分析|开发者|追踪|我的持仓|订单|activity|holders|traders|dev|track|tracking|positions|orders)$/i;
    for (const tablist of wrapper.querySelectorAll('[role="tablist"]')) {
      if (tablist.closest('header, [data-xxdb-footer], [data-xxdb-sb-dock], [data-xxdb-sb], .MuiDrawer-paper, .MuiDialog-paper, .MuiPopover-paper')) continue;
      if (tradePane && tradePane.contains(tablist)) continue;
      const tabs = [...tablist.querySelectorAll('[role="tab"]')];
      const hits = tabs.filter(tab => DASH_TAB_RE.test((tab.textContent || '').trim())).length;
      if (hits < 2) continue;
      let cur = tablist.parentElement;
      let best = tablist.parentElement;
      while (cur && cur !== wrapper && cur !== document.body && cur !== root) {
        if (cur.querySelector('iframe[id^="tradingview_"], iframe[src*="tradingview"], [data-xxdb-sb-dock]')) break;
        if (tradePane && cur.contains(tradePane)) break;
        best = cur;
        if (cur.querySelector('table.MuiTable-root')) break;
        cur = cur.parentElement;
      }
      if (best) return best;
    }
    const tbl = wrapper.querySelector('table.MuiTable-root');
    if (tbl && (!tradePane || !tradePane.contains(tbl)) && !tbl.closest('[data-xxdb-sb-dock], [data-xxdb-sb]')) {
      let cur = tbl.parentElement;
      let best = cur;
      while (cur && cur !== wrapper && cur !== document.body && cur !== root) {
        if (cur.querySelector('iframe[id^="tradingview_"], iframe[src*="tradingview"], [data-xxdb-sb-dock]')) break;
        if (tradePane && cur.contains(tradePane)) break;
        best = cur;
        cur = cur.parentElement;
      }
      return best;
    }
    return null;
  }

  let lastFooterEl;
  let lastTradePaneEl;
  let lastDashEl;
  let lastWantSurface;

  function syncStructureAttr(attrName, targetEl, prevEl) {
    if (targetEl) {
      if (prevEl !== targetEl) clearAttrEverywhere(attrName, targetEl);
      attr(targetEl, attrName, 'true');
      return targetEl;
    }
    if (prevEl !== null) clearAttrEverywhere(attrName);
    return null;
  }

  function tagStructure() {
    const curPath = typeof location !== 'undefined' ? (location.pathname || '') : '';
    const wantSurface = state.allowed && state.parts.surface === 'xxyy';
    const wantDashboard = state.allowed && state.parts.dashboard === 'xxyy';
    const wantPanels = state.allowed && state.parts.panels === 'xxyy';
    const shouldHideTopStrip = Boolean(
      state.allowed
      && state.mode !== 'native'
      && (state.parts.sidebar === 'xxyy' || !state.opts.quickNav)
    );

    const canUseStructureCache = Boolean(
      !structureCacheDirty
      && structureCache
      && structureCache.pathname === curPath
      && structureCache.wantPanels === wantPanels
      && structureCache.wantDashboard === wantDashboard
      && structureCache.shouldHideTopStrip === shouldHideTopStrip
      && (!structureCache.tradePane || isElConnected(structureCache.tradePane))
      && (!structureCache.footerBar || isElConnected(structureCache.footerBar))
      && (!structureCache.dash || isElConnected(structureCache.dash))
      && (!structureCache.topStripTarget || isElConnected(structureCache.topStripTarget))
    );

    let tradePane;
    let footerBar;
    let dash;
    let topStripTarget;
    if (canUseStructureCache) {
      tradePane = structureCache.tradePane;
      footerBar = structureCache.footerBar;
      dash = structureCache.dash;
      topStripTarget = structureCache.topStripTarget;
    } else {
      const wrapper = findPageWrapper();
      tradePane = findTradePane(wrapper);
      footerBar = wantPanels ? findFooterBar(wrapper) : null;
      dash = wantDashboard ? findDashboardContainer(wrapper, tradePane) : null;
      topStripTarget = shouldHideTopStrip ? findSecondaryTopStrip(document) : null;
      if (topStripTarget && (topStripTarget === tradePane || topStripTarget === dash)) {
        topStripTarget = null;
      }
      structureCache = {
        pathname: curPath,
        wantPanels,
        wantDashboard,
        shouldHideTopStrip,
        tradePane,
        footerBar,
        dash,
        topStripTarget
      };
      structureCacheDirty = false;
    }

    lastFooterEl = syncStructureAttr('data-xxdb-footer', wantPanels ? footerBar : null, lastFooterEl);
    lastTradePaneEl = syncStructureAttr('data-xxdb-trade-pane', wantPanels ? tradePane : null, lastTradePaneEl);
    lastDashEl = syncStructureAttr('data-xxdb-dashboard', wantDashboard ? dash : null, lastDashEl);

    if (!wantSurface && lastWantSurface !== false) {
      clearAttrEverywhere('data-xxdb-token-bar');
    }
    lastWantSurface = wantSurface;

    syncTopStrip(document, shouldHideTopStrip, topStripTarget);
    const np = getDeBotNativePanePrefs();
    syncDeBotNativeSplitPanes({ np, active: isDeBotNativePaneActive(np), lang: state.language, useCache: !nativePaneDirty });
  }

  function statusTone() {
    if (state.mode === 'native') return 'off';
    if (!state.allowed || state.mode === 'mixed') return 'warn';
    return 'on';
  }

  function triggerPreset() {
    if (state.opts?.enabled === false) return;
    root.dataset.xxyyDebotTriggerPreset = String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6);
    if (presetSyncTimer) clearTimeout(presetSyncTimer);
    presetSyncTimer = setTimeout(() => {
      presetSyncTimer = 0;
      if (state.opts?.enabled !== false) syncChartStateUI();
    }, 90);
  }

  const HEADER_METRICS_CACHE_KEY = 'xxdb_tok_metrics_v1';
  const HEADER_METRICS_TTL_MS = 25000;
  const HEADER_CHAIN_ALIASES = Object.freeze({
    sol: 'solana',
    bnb: 'bsc',
    ethereum: 'eth',
    ely: 'elysium',
    lava: 'elysium',
    hype: 'hyperevm',
    hyperliquid: 'hyperevm',
    hyper_evm: 'hyperevm',
    'hyper-evm': 'hyperevm',
    arb: 'arbitrum',
    okb: 'xlayer',
    'x-layer': 'xlayer',
    x_layer: 'xlayer',
    rbh: 'robinhood',
    mon: 'monad',
    pros: 'pharos',
    op: 'optimism',
    matic: 'polygon',
    pol: 'polygon',
    avax: 'avalanche',
    trx: 'tron',
    berachain: 'bera',
    mnt: 'mantle',
    zk: 'zksync'
  });
  const HEADER_EXCLUDED_SEL = 'header, header.MuiAppBar-root, nav, footer, .favorite-bar-virtual-scroller, [data-xxdb-sb-dock], [data-xxdb-sb], [data-xxdb-footer], [data-xxdb-trade-pane], [data-xxdb-dashboard], [data-xxdb-quicknav], [data-xxdb-quicknav-pop], [data-xxyy-debot-trigger], [data-xxyy-debot-popover-host], [data-xxyy-debot-chart-bar], .MuiDrawer-paper, .MuiDialog-paper, .MuiPopover-paper, [role="dialog"], [aria-modal="true"], iframe, table';

  function normalizeHeaderChain(raw = '') {
    const s = String(raw || '').trim().toLowerCase();
    if (!s) return '';
    return HEADER_CHAIN_ALIASES[s] || s;
  }

  function parseDeBotTokenPage(pathnameOverride) {
    const rawPath = String(
      pathnameOverride !== undefined
        ? pathnameOverride
        : (typeof location !== 'undefined' ? (location.pathname || '') : '')
    ).trim();
    if (!rawPath) return null;
    let m = rawPath.match(/\/token\/([a-z0-9_-]{2,20})\/([^/?#]+)/i);
    if (!m) m = rawPath.match(/^\/([a-z0-9_-]{2,20})\/token\/([^/?#]+)/i);
    if (!m) return null;
    const chain = normalizeHeaderChain(m[1]);
    let rawId = m[2];
    try { rawId = decodeURIComponent(rawId); } catch {}
    const addr = String(rawId || '').trim().replace(/^\d+_/, '');
    if (!chain || !addr) return null;
    const key = chain + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
    return { chain, addr, key };
  }

  function parseHeaderPctNum(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return null;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const s = String(raw).trim();
    if (!s || /^(?:--|—|-|null|undefined|nan|infinity)$/i.test(s)) return null;
    const cleaned = s.endsWith('%') ? s.slice(0, -1).trim() : s;
    const n = Number(cleaned.replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }

  function formatHeaderPct24h(num) {
    if (!Number.isFinite(num)) return '';
    const rounded = Math.abs(num) >= 100 ? num.toFixed(1) : num.toFixed(2);
    const clean = rounded.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
    if (clean === '-0' || clean === '+0') return '0%';
    return (num > 0 ? '+' : '') + clean + '%';
  }

  const header24hMemMap = new Map();
  const header24hFetchCooldown = new Map();
  const header24hFetchInFlight = new Set();

  function writeDeBotMetricsStorage(key, patchFields, now) {
    if (!key || !patchFields || typeof patchFields !== 'object') return;
    for (const st of [
      typeof localStorage !== 'undefined' ? localStorage : null,
      typeof sessionStorage !== 'undefined' ? sessionStorage : null
    ]) {
      if (!st || typeof st.getItem !== 'function' || typeof st.setItem !== 'function') continue;
      try {
        let map = JSON.parse(st.getItem(HEADER_METRICS_CACHE_KEY) || '{}');
        if (!map || typeof map !== 'object' || Array.isArray(map)) map = {};
        map[key] = { ...(map[key] || {}), ...patchFields, ts: now };
        const entries = Object.entries(map);
        if (entries.length > 260) {
          entries.sort((a, b) => (Number(b[1]?.ts) || 0) - (Number(a[1]?.ts) || 0));
          map = Object.fromEntries(entries.slice(0, 260));
        }
        st.setItem(HEADER_METRICS_CACHE_KEY, JSON.stringify(map));
      } catch {}
    }
  }

  function rememberDeBotHeader24h(chain, addr, pctNum, persistLs = true) {
    const normCh = normalizeHeaderChain(chain);
    const cleanAddr = String(addr || '').trim().replace(/^\d+_/, '');
    if (!normCh || !cleanAddr || !Number.isFinite(pctNum)) return null;
    const pct = formatHeaderPct24h(pctNum);
    if (!pct) return null;
    const key = normCh + ':' + (/^0x/i.test(cleanAddr) ? cleanAddr.toLowerCase() : cleanAddr);
    const now = Date.now();
    const rec = { pct, pctNum, down: pctNum < 0, ts: now };
    header24hMemMap.set(key, rec);
    if (persistLs) {
      writeDeBotMetricsStorage(key, { pct24h: pct, pct24hNum: pctNum }, now);
    }
    return rec;
  }

  function rememberDeBotHeaderQuote(chain, addr, quote, persistLs = true) {
    const normCh = normalizeHeaderChain(chain);
    const cleanAddr = String(addr || '').trim().replace(/^\d+_/, '');
    if (!normCh || !cleanAddr) return null;
    const normQuote = normalizeDbNpQuoteRecord(quote);
    if (!normQuote) return null;
    const key = normCh + ':' + (/^0x/i.test(cleanAddr) ? cleanAddr.toLowerCase() : cleanAddr);
    const now = Date.now();
    const prev = debotTokenQuoteMap.get(key);
    const freshPrev = (prev && (!prev.ts || now - (Number(prev.ts) || 0) < HEADER_METRICS_TTL_MS)) ? prev : null;
    const priceNum = normQuote.priceNum > 0 ? normQuote.priceNum : (freshPrev?.priceNum || 0);
    const price = normQuote.price ? normQuote.price : (freshPrev?.price || '');
    const mcNum = normQuote.mcNum > 0 ? normQuote.mcNum : (freshPrev?.mcNum || 0);
    const mc = normQuote.mc ? normQuote.mc : (freshPrev?.mc || '');
    if (!(priceNum > 0 || mcNum > 0 || price || mc)) return null;
    const rec = { price, priceNum, mc, mcNum, ts: now };
    debotTokenQuoteMap.set(key, rec);
    if (persistLs) {
      const patch = {};
      if (priceNum > 0 && price) {
        patch.price = priceNum;
        patch.priceNum = priceNum;
        patch.priceText = price;
      } else if (price) {
        patch.priceText = price;
      }
      if (mcNum > 0 && mc) {
        patch.mc = mc;
        patch.mcNum = mcNum;
      } else if (mc) {
        patch.mc = mc;
      }
      if (Object.keys(patch).length > 0) writeDeBotMetricsStorage(key, patch, now);
    }
    return rec;
  }

  function readDeBotToken24hPct(chain, addr) {
    const helperHit = globalThis.xxDebotSidebarHelpers?.getToken24hPct?.(chain, addr);
    if (helperHit && typeof helperHit.pct === 'string' && helperHit.pct && Number.isFinite(helperHit.pctNum)) {
      return helperHit;
    }
    const normCh = normalizeHeaderChain(chain);
    const cleanAddr = String(addr || '').trim().replace(/^\d+_/, '');
    if (!normCh || !cleanAddr) return null;
    const key = normCh + ':' + (/^0x/i.test(cleanAddr) ? cleanAddr.toLowerCase() : cleanAddr);
    const now = Date.now();
    const memHit = header24hMemMap.get(key);
    if (memHit && (!memHit.ts || now - memHit.ts < HEADER_METRICS_TTL_MS)) {
      return { pct: memHit.pct, pctNum: memHit.pctNum, down: memHit.down };
    }
    for (const st of [
      typeof localStorage !== 'undefined' ? localStorage : null,
      typeof sessionStorage !== 'undefined' ? sessionStorage : null
    ]) {
      if (!st || typeof st.getItem !== 'function') continue;
      try {
        const raw = st.getItem(HEADER_METRICS_CACHE_KEY);
        if (!raw) continue;
        const map = JSON.parse(raw);
        const hit = map?.[key];
        if (!hit || typeof hit !== 'object') continue;
        if (hit.ts && now - (Number(hit.ts) || 0) >= HEADER_METRICS_TTL_MS) continue;
        const num = Number.isFinite(hit.pct24hNum) ? hit.pct24hNum : parseHeaderPctNum(hit.pct24h);
        if (num === null || !Number.isFinite(num)) continue;
        const pct = (typeof hit.pct24h === 'string' && hit.pct24h.trim()) ? hit.pct24h.trim() : formatHeaderPct24h(num);
        if (!pct) continue;
        return { pct, pctNum: num, down: num < 0 };
      } catch {}
    }
    return null;
  }

  function extractDeBot24hPctNumFromNode(node) {
    if (!node || typeof node !== 'object') return null;
    const sources = [node];
    for (const sub of ['token', 'baseToken', 'base_token', 'token_info', 'tokenInfo', 'market_info', 'marketInfo', 'pair', 'stats', 'metrics']) {
      if (node[sub] && typeof node[sub] === 'object' && !Array.isArray(node[sub])) sources.push(node[sub]);
    }
    for (const s of sources) {
      const m24 = s.metrics?.['24h'] ?? (s === node.metrics ? s['24h'] : undefined);
      if (m24 !== undefined) {
        const rawR = (m24 && typeof m24 === 'object') ? m24.percent : m24;
        const rNum = parseHeaderPctNum(rawR);
        if (rNum !== null) {
          const isStrPct = typeof rawR === 'string' && rawR.trim().endsWith('%');
          return isStrPct ? rNum : (rNum * 100);
        }
      }
      for (const rk of ['percent_24h', 'percent24h']) {
        if (s[rk] !== undefined && s[rk] !== null && s[rk] !== '') {
          const rNum = parseHeaderPctNum(s[rk]);
          if (rNum !== null) {
            const isStrPct = typeof s[rk] === 'string' && s[rk].trim().endsWith('%');
            return isStrPct ? rNum : (rNum * 100);
          }
        }
      }
      for (const pk of ['pct24hNum', 'pct24h', 'price_change_24h', 'priceChange24h', 'price_change_percent_24h', 'priceChangePercent24h', 'pct_24h', 'change_24h', 'change24h']) {
        if (s[pk] !== undefined && s[pk] !== null && s[pk] !== '') {
          const pNum = parseHeaderPctNum(s[pk]);
          if (pNum !== null) return pNum;
        }
      }
    }
    return null;
  }

  function extractDeBotQuoteFromNode(node) {
    if (!node || typeof node !== 'object') return null;
    const sources = [node];
    for (const sub of ['token', 'baseToken', 'base_token', 'token_info', 'tokenInfo', 'market_info', 'marketInfo', 'pair', 'stats', 'metrics']) {
      if (node[sub] && typeof node[sub] === 'object' && !Array.isArray(node[sub])) sources.push(node[sub]);
    }
    let priceNum = 0;
    let mcNum = 0;
    for (const s of sources) {
      if (priceNum <= 0) {
        for (const pk of ['price', 'price_usd', 'priceUsd', 'uprice', 'token_price', 'current_price_usd', 'usd_price']) {
          if (s[pk] !== undefined && s[pk] !== null && s[pk] !== '') {
            const p = parseDbNpPositiveNum(s[pk]);
            if (p !== null) {
              priceNum = p;
              break;
            }
          }
        }
      }
      if (mcNum <= 0) {
        for (const mk of ['mkt_cap', 'market_cap', 'mc', 'fdv', 'marketCap']) {
          if (s[mk] !== undefined && s[mk] !== null && s[mk] !== '') {
            const m = parseDbNpPositiveNum(s[mk]);
            if (m !== null) {
              mcNum = m;
              break;
            }
          }
        }
      }
      if (priceNum > 0 && mcNum > 0) break;
    }
    if (priceNum <= 0 && mcNum <= 0) return null;
    return { priceNum, mcNum };
  }

  function ingestDeBotHeaderTapPayload(body, chainHint = '', targetAddr = '') {
    if (!body || typeof body !== 'object') return false;
    const normChainHint = normalizeHeaderChain(chainHint);
    const cleanTarget = String(targetAddr || '').trim().replace(/^\d+_/, '');
    const normTarget = cleanTarget ? (/^0x/i.test(cleanTarget) ? cleanTarget.toLowerCase() : cleanTarget) : '';
    let matched = false;
    const seen = new Set();
    const stack = [body];
    let steps = 0;
    while (stack.length && steps++ < 500) {
      const node = stack.pop();
      if (!node || typeof node !== 'object' || seen.has(node)) continue;
      seen.add(node);
      if (Array.isArray(node)) {
        for (let i = node.length - 1; i >= 0 && i >= node.length - 120; i--) stack.push(node[i]);
        continue;
      }
      const rawAddr = String(
        node.address || node.token_address || node.tokenAddress || node.base_address || node.mint
        || (typeof node.token === 'string' ? node.token : (node.token?.address || node.token_info?.address || ''))
        || ''
      ).trim().replace(/^\d+_/, '');
      const addr = rawAddr || ((node === body || node === body.data) && cleanTarget ? cleanTarget : '');
      if (addr) {
        const normA = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
        const ch = normalizeHeaderChain(
          node.chain || node.chain_id || node.chainId
          || node.token?.chain || node.token_info?.chain || node.market_info?.chain || node.pair?.chain
          || normChainHint
        );
        const persistLs = !normTarget || normA === normTarget;
        const pctNum = extractDeBot24hPctNumFromNode(node);
        if (pctNum !== null && Number.isFinite(pctNum)) {
          if (ch) rememberDeBotHeader24h(ch, addr, pctNum, persistLs);
          if (persistLs) matched = true;
        }
        const quote = extractDeBotQuoteFromNode(node);
        if (quote && (quote.priceNum > 0 || quote.mcNum > 0)) {
          if (ch) rememberDeBotHeaderQuote(ch, addr, quote, persistLs);
          if (persistLs) matched = true;
        }
      }
      for (const k of ['data', 'token', 'token_info', 'market_info', 'tokens', 'list', 'items', 'rows', 'rank', 'result', 'args']) {
        if (node[k] && typeof node[k] === 'object') stack.push(node[k]);
      }
    }
    return matched;
  }

  let lastDbFiberNudgeAt = 0;

  function nudgeDeBotFiberSync() {
    const now = Date.now();
    if (now - lastDbFiberNudgeAt < 1200) return;
    lastDbFiberNudgeAt = now;
    if (root?.dataset) root.dataset.xxyyDbSyncMetrics = String(now);
  }

  function discoverDeBotPairHint() {
    try {
      const sp = new URLSearchParams(typeof location !== 'undefined' ? (location.search || '') : '');
      const fromQs = String(sp.get('pair') || sp.get('pool') || sp.get('pool_address') || '').trim();
      if (fromQs) return fromQs;
      if (typeof document !== 'undefined' && document.querySelector) {
        const pairEl = document.querySelector('[data-pair], [data-pool], a[href*="pair="]');
        const attrPair = pairEl?.getAttribute?.('data-pair') || pairEl?.getAttribute?.('data-pool') || '';
        if (attrPair) return String(attrPair).trim();
        const href = pairEl?.getAttribute?.('href') || '';
        if (href) {
          const u = new URL(href, 'https://debot.ai');
          const hp = u.searchParams.get('pair') || u.searchParams.get('pool') || '';
          if (hp) return hp.trim();
        }
      }
    } catch {}
    return '';
  }

  function scheduleDeBotHeader24hFetch(chain, addr, onFound) {
    if (typeof fetch !== 'function' || isHidden() || state.opts?.enabled === false) return;
    const normCh = normalizeHeaderChain(chain);
    const cleanAddr = String(addr || '').trim().replace(/^\d+_/, '');
    if (!normCh || !cleanAddr) return;
    const key = normCh + ':' + (/^0x/i.test(cleanAddr) ? cleanAddr.toLowerCase() : cleanAddr);
    if (header24hFetchInFlight.has(key)) return;
    const now = Date.now();
    if (now - (header24hFetchCooldown.get(key) || 0) < 15000) return;
    header24hFetchCooldown.set(key, now);
    header24hFetchInFlight.add(key);
    nudgeDeBotFiberSync();

    const pairHint = discoverDeBotPairHint();
    const qsMetrics = new URLSearchParams({ chain: normCh, token: cleanAddr, pair: pairHint });
    const qsBasic = new URLSearchParams({ chain: normCh, token: cleanAddr });
    const endpoints = [
      '/api/dashboard/token/market/metrics?' + qsMetrics.toString(),
      '/api/dashboard/token/detail?' + qsBasic.toString(),
      '/api/market/token/info?' + qsBasic.toString(),
      '/api/dashboard/token/info?' + qsBasic.toString(),
      '/api/dashboard/token/pool/info?' + qsBasic.toString()
    ];

    Promise.resolve().then(async () => {
      try {
        for (const ep of endpoints) {
          try {
            const res = await fetch(ep, {
              method: 'GET',
              credentials: 'include',
              headers: { accept: 'application/json' }
            });
            if (!res || !res.ok) continue;
            const json = await res.json();
            if (json && typeof json.code === 'number' && json.code !== 0) continue;
            if (ingestDeBotHeaderTapPayload(json, normCh, cleanAddr)) {
              if (!isHidden()) {
                syncHeaderToken24h();
                if (typeof onFound === 'function') onFound();
              }
              return;
            }
          } catch {}
        }
      } catch {}
    }).finally(() => {
      header24hFetchInFlight.delete(key);
    });
  }

  let dbNpBatchScheduled = false;
  const dbNpPendingTokens = new Map();

  function scheduleDeBotNativePane24hFetch(tokens) {
    if (!Array.isArray(tokens) || !tokens.length || isHidden() || state.opts?.enabled === false) return;
    for (const item of tokens) {
      const ch = normalizeHeaderChain(item?.chain);
      const addr = String(item?.addr || '').trim().replace(/^\d+_/, '');
      if (!ch || !addr) continue;
      const key = ch + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
      if (!dbNpPendingTokens.has(key)) dbNpPendingTokens.set(key, { chain: ch, addr });
    }
    if (dbNpBatchScheduled || !dbNpPendingTokens.size) return;
    dbNpBatchScheduled = true;
    dbNpBatchTimer = setTimeout(() => {
      dbNpBatchTimer = 0;
      dbNpBatchScheduled = false;
      if (isHidden() || state.opts?.enabled === false) return;
      const batch = [...dbNpPendingTokens.values()].slice(0, 6);
      dbNpPendingTokens.clear();
      for (const tok of batch) {
        scheduleDeBotHeader24hFetch(tok.chain, tok.addr, () => {
          syncDeBotNativeSplitPanes({ useCache: true });
        });
      }
    }, 25);
  }

  function isHeaderBarCandidateValid(el, scope, hasLayout, chartRect, allowColumn = false) {
    if (!el || el === scope || el === document.body || el === root) return false;
    if (el.closest?.(HEADER_EXCLUDED_SEL)) return false;
    if (el.querySelector?.('iframe, table.MuiTable-root, [data-xxdb-sb-dock], [data-xxdb-dashboard], [data-xxdb-trade-pane], .favorite-bar-virtual-scroller')) return false;
    if (el.hidden) return false;
    const cls = String(el.className || '');
    if (!allowColumn && /\bflex-col\b/.test(cls) && !/\b(?:md:|lg:)?flex-row\b/.test(cls)) return false;
    if (typeof getComputedStyle === 'function') {
      try {
        const cs = getComputedStyle(el);
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0')) return false;
        if (!allowColumn && cs && cs.flexDirection && cs.flexDirection.startsWith('column')) return false;
      } catch {}
    }
    if (hasLayout && typeof el.getBoundingClientRect === 'function') {
      try {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.width < 160) return false;
        if (r.height > 0 && (r.height < 20 || (!allowColumn && r.height > 128) || (allowColumn && r.height > 260))) return false;
        if (chartRect && chartRect.height > 0 && r.bottom > chartRect.top + 16) return false;
      } catch {}
    }
    const cloneTxt = String(el.textContent || '').trim();
    if (!cloneTxt && el.getAttribute?.('data-xxdb-token-bar') !== 'true') return false;
    return true;
  }

  function findDeBotTokenHeaderBar(doc = document) {
    if (!doc?.querySelector) return null;
    const curPath = String(doc.location?.pathname ?? (typeof location !== 'undefined' ? location.pathname : '') ?? '');
    if (
      cachedTokenHeaderBar
      && cachedTokenHeaderBar.doc === doc
      && cachedTokenHeaderBar.pathname === curPath
      && isElConnected(cachedTokenHeaderBar.el)
      && !cachedTokenHeaderBar.el.hidden
    ) {
      return cachedTokenHeaderBar.el;
    }
    const scope = doc.querySelector('.page-wrapper') || doc.querySelector('main') || doc.body || doc;
    if (!scope) return null;
    let bodyRect = null;
    try { bodyRect = doc.body?.getBoundingClientRect?.() || null; } catch {}
    const hasLayout = Boolean(bodyRect && bodyRect.width > 0 && bodyRect.height > 0);
    const chartFrame = scope.querySelector('iframe[data-xxdb-chart="xxyy"], iframe[id^="tradingview_"], iframe[title="Financial Chart"], iframe[src*="tradingview"], #global-tv-chart-container iframe')
      || doc.querySelector?.('#global-tv-chart-container iframe');
    const chartAnchor = scope.querySelector('#chart_anchor_container_main') || doc.getElementById?.('chart_anchor_container_main') || null;
    let chartRect = null;
    const rectEl = (chartFrame && typeof chartFrame.getBoundingClientRect === 'function') ? chartFrame : chartAnchor;
    if (rectEl && hasLayout && typeof rectEl.getBoundingClientRect === 'function') {
      try { chartRect = rectEl.getBoundingClientRect(); } catch {}
    }

    const TOKEN_BAR_STRONG_RE = /(?:\$[\d.,]|MC|Mcap|Market\s*Cap|市值|Liq|池子|流动性)/i;
    const TOKEN_BAR_TEXT_RE = /(?:\$[\d.,]|MC|Mcap|Market\s*Cap|市值|价格|Price|Liq|池子|流动性|24h)/i;
    const CHART_TOOLBAR_RE = /(?:\bIndicators\b|气泡|线条|\bBubbles\b|\bLines\b)/i;
    const MULTI_TF_RE = /\b(?:1s|5s|15s|30s)\b[\s\S]{0,40}\b(?:1m|5m|15m|1h)\b/i;
    const isChartToolbar = el => {
      const txt = String(el?.textContent || '').trim();
      return Boolean(txt && (CHART_TOOLBAR_RE.test(txt) || MULTI_TF_RE.test(txt)));
    };
    const csFn = typeof getComputedStyle === 'function' ? getComputedStyle : null;
    const isFlexRow = node => {
      const cls = String(node?.className || '');
      if (csFn) {
        try {
          const cs = csFn(node);
          if (cs?.display && cs.display.includes('flex')) return !cs.flexDirection || !cs.flexDirection.startsWith('column');
        } catch {}
      }
      if (/\bflex-col\b/.test(cls) && !/\b(?:md:|lg:)?flex-row\b/.test(cls)) return false;
      return /\bflex\b/.test(cls) || /\bflex-row\b/.test(cls);
    };
    const scoreCand = (el, baseBoost = 0) => {
      if (!isHeaderBarCandidateValid(el, scope, hasLayout, chartRect, false)) return -1;
      if (isChartToolbar(el)) return -1;
      if (el.querySelector?.('[role="tablist"]')) return -1;
      const txt = String(el.textContent || '').trim();
      if (txt.length > 720) return -1;
      const hasStrong = TOKEN_BAR_STRONG_RE.test(txt);
      const hasText = hasStrong || TOKEN_BAR_TEXT_RE.test(txt);
      const hasH1 = Boolean(el.querySelector?.('h1, .token-name, [class*="token-symbol"]'));
      if (!hasText && !hasH1 && el.getAttribute?.('data-xxdb-token-bar') !== 'true') return -1;
      const r = el.getBoundingClientRect?.();
      let sc = baseBoost;
      if (el.getAttribute?.('data-xxdb-token-bar') === 'true') sc += 90;
      if (isFlexRow(el)) sc += 160;
      else sc -= 60;
      if (hasStrong) sc += 110;
      else if (hasText) sc += 50;
      if (hasH1) sc += 80;
      if (hasH1 && hasStrong) sc += 50;
      if ((el.children?.length || 0) >= 2) sc += 30;
      if (r && r.width >= 360) sc += 35;
      if (r && r.width >= 600) sc += 30;
      if (r && r.height > 0 && r.height <= 96) sc += 20;
      return sc;
    };
    const pickHorizontalInner = el => {
      if (!el || el.getAttribute?.('data-xxdb-token-bar') === 'true') return el;
      const elIsValidRow = isHeaderBarCandidateValid(el, scope, hasLayout, chartRect, false) && !isChartToolbar(el);
      const elW = el.getBoundingClientRect?.()?.width || 0;
      let bestInner = elIsValidRow ? el : null;
      let bestScore = elIsValidRow ? scoreCand(el, 20) : -1;
      let inspected = 0;
      for (const inner of el.querySelectorAll?.('div') || []) {
        if (++inspected > 80) break;
        const innerW = inner.getBoundingClientRect?.()?.width || 0;
        const spansFull = !elW || !innerW || innerW >= elW * 0.82;
        const boost = (!elIsValidRow || spansFull) ? 30 : 0;
        const sc = scoreCand(inner, boost);
        if (sc > bestScore) { bestScore = sc; bestInner = inner; }
      }
      return bestInner;
    };

    const walkChartSibs = startEl => {
      if (!startEl) return null;
      let cur = startEl;
      let bestSib = null;
      let bestScore = -1;
      for (let depth = 0; depth < 12 && cur && cur !== scope && cur !== doc.body && cur !== root; depth++) {
        const parent = cur.parentElement;
        if (!parent) break;
        const siblings = [...(parent.children || [])];
        const idx = siblings.indexOf(cur);
        for (let i = idx - 1; i >= 0; i--) {
          const sib = siblings[i];
          const nested = sib.querySelector?.('[data-xxdb-token-bar="true"]');
          if (nested && isHeaderBarCandidateValid(nested, scope, hasLayout, chartRect, false)) return nested;
          if (!isHeaderBarCandidateValid(sib, scope, hasLayout, chartRect, true)) continue;
          const picked = pickHorizontalInner(sib);
          if (!picked) continue;
          const sc = scoreCand(picked, 100 - depth * 4);
          if (sc > bestScore) { bestScore = sc; bestSib = picked; }
        }
        cur = parent;
      }
      return (bestSib && bestScore > 0) ? bestSib : null;
    };

    const fromAnchor = chartAnchor ? walkChartSibs(chartAnchor) : null;
    if (fromAnchor) {
      cachedTokenHeaderBar = { doc, pathname: curPath, el: fromAnchor };
      return fromAnchor;
    }
    const fromFrame = chartFrame ? walkChartSibs(chartFrame) : null;
    if (fromFrame) {
      cachedTokenHeaderBar = { doc, pathname: curPath, el: fromFrame };
      return fromFrame;
    }

    const explicitBar = scope.querySelector('[data-xxdb-token-bar="true"]');
    if (explicitBar && isHeaderBarCandidateValid(explicitBar, scope, hasLayout, chartRect, false)) {
      cachedTokenHeaderBar = { doc, pathname: curPath, el: explicitBar };
      return explicitBar;
    }

    const candPool = new Set();
    for (const h1El of scope.querySelectorAll?.('h1, .token-name, [class*="token-symbol"]') || []) {
      let p = h1El.parentElement;
      for (let d = 0; d < 10 && p && p !== scope && p !== doc.body && p !== root; d++, p = p.parentElement) candPool.add(p);
    }
    let inspected = 0;
    for (const el of scope.querySelectorAll?.('div, section') || []) {
      if (++inspected > 300) break;
      candPool.add(el);
    }
    let bestCand = null;
    let bestCandScore = -1;
    for (const el of candPool) {
      let sc = scoreCand(el, 40);
      if (sc <= 0) continue;
      const candW = el.getBoundingClientRect?.()?.width || 0;
      let anc = el.parentElement;
      for (let up = 0; up < 3 && anc && anc !== scope && anc !== doc.body && anc !== root; up++, anc = anc.parentElement) {
        if (scoreCand(anc, 40) > 0 && isFlexRow(anc)) {
          const ancW = anc.getBoundingClientRect?.()?.width || 0;
          if (ancW && candW && ancW > candW * 1.15) {
            sc -= 60;
            break;
          }
        }
      }
      if (sc > bestCandScore) {
        bestCandScore = sc;
        bestCand = el;
      }
    }
    if (bestCand) {
      cachedTokenHeaderBar = { doc, pathname: curPath, el: bestCand };
    }
    return bestCand;
  }

  function removeAllHeaderToken24hBadges(doc = document, keepEl = null, keepHost = null) {
    if (!doc?.querySelectorAll) return;
    for (const el of doc.querySelectorAll('[data-xxdb-header-24h]')) {
      if (el !== keepEl) el.remove();
    }
    for (const hostEl of doc.querySelectorAll('[data-xxdb-header-24h-host]')) {
      if (hostEl !== keepHost) {
        hostEl.removeAttribute('data-xxdb-header-24h-host');
        hostEl.removeAttribute('data-xxdb-header-24h-sb');
        hostEl.removeAttribute('data-xxdb-header-24h-scroll');
      }
    }
  }

  function syncHeaderToken24h(docOverride) {
    const doc = docOverride || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    const on = state.allowed && state.mode !== 'native' && state.opts?.headerToken24h !== false;
    if (!on) {
      removeAllHeaderToken24hBadges(doc);
      return null;
    }
    const pageTok = parseDeBotTokenPage(doc.location?.pathname ?? (typeof location !== 'undefined' ? location.pathname : ''));
    if (!pageTok) {
      removeAllHeaderToken24hBadges(doc);
      return null;
    }
    const metric = readDeBotToken24hPct(pageTok.chain, pageTok.addr);
    if (!metric) {
      removeAllHeaderToken24hBadges(doc);
      scheduleDeBotHeader24hFetch(pageTok.chain, pageTok.addr);
      return null;
    }
    const bar = findDeBotTokenHeaderBar(doc);
    if (!bar) {
      removeAllHeaderToken24hBadges(doc);
      return null;
    }
    // Batch all DOM/style reads before any attribute or child mutations
    let badge = bar.querySelector('[data-xxdb-header-24h="true"]');
    const nonBadgeChildren = [...(bar.children || [])].filter(c => c !== badge).length;
    let isSpaceBetween = false;
    let isScrollHost = false;
    if (
      cachedTokenHeaderBar
      && cachedTokenHeaderBar.el === bar
      && typeof cachedTokenHeaderBar.isSpaceBetween === 'boolean'
      && typeof cachedTokenHeaderBar.isScrollHost === 'boolean'
    ) {
      isSpaceBetween = cachedTokenHeaderBar.isSpaceBetween;
      isScrollHost = cachedTokenHeaderBar.isScrollHost;
    } else if (typeof getComputedStyle === 'function') {
      try {
        const barCs = getComputedStyle(bar);
        isSpaceBetween = nonBadgeChildren >= 2 && barCs?.justifyContent === 'space-between';
        const pCs = bar.parentElement ? getComputedStyle(bar.parentElement) : null;
        isScrollHost = Boolean(pCs && (pCs.overflowX === 'auto' || pCs.overflowX === 'scroll'));
        if (cachedTokenHeaderBar && cachedTokenHeaderBar.el === bar) {
          cachedTokenHeaderBar.isSpaceBetween = isSpaceBetween;
          cachedTokenHeaderBar.isScrollHost = isScrollHost;
        }
      } catch {}
    }

    removeAllHeaderToken24hBadges(doc, badge, bar);
    if (bar.getAttribute?.('data-xxdb-header-24h-host') !== 'true') {
      bar.setAttribute?.('data-xxdb-header-24h-host', 'true');
    }
    attr(bar, 'data-xxdb-header-24h-sb', isSpaceBetween ? 'true' : null);
    attr(bar, 'data-xxdb-header-24h-scroll', isScrollHost ? 'true' : null);
    if (!badge) {
      badge = doc.createElement('span');
      badge.className = 'xxdb-header-24h';
      badge.setAttribute('data-xxdb-header-24h', 'true');
      if (badge.dataset) badge.dataset.xxdbHeader24h = 'true';
      const lbl = doc.createElement('span');
      lbl.className = 'xxdb-header-24h-lbl';
      lbl.textContent = '24h';
      const val = doc.createElement('em');
      val.className = 'xxdb-header-24h-val';
      badge.append(lbl, val);
    }
    const trend = metric.pctNum > 0 ? 'up' : (metric.pctNum < 0 ? 'down' : 'flat');
    if (badge.getAttribute('data-chain') !== pageTok.chain) badge.setAttribute('data-chain', pageTok.chain);
    if (badge.getAttribute('data-token') !== pageTok.addr) badge.setAttribute('data-token', pageTok.addr);
    if (badge.getAttribute('data-trend') !== trend) badge.setAttribute('data-trend', trend);
    if (badge.getAttribute('data-down') !== String(metric.down)) badge.setAttribute('data-down', String(metric.down));
    const valEl = badge.querySelector('.xxdb-header-24h-val');
    if (valEl && valEl.textContent !== metric.pct) valEl.textContent = metric.pct;
    const wantTitle = (state.language === 'zh' ? '24h 涨跌幅: ' : '24h change: ') + metric.pct;
    if (badge.title !== wantTitle) badge.title = wantTitle;
    if (bar.lastElementChild !== badge) bar.append(badge);
    return badge;
  }

  globalThis.xxDebotUiHelpers = {
    ...(globalThis.xxDebotUiHelpers || {}),
    syncHeaderToken24h,
    findDeBotTokenHeaderBar,
    parseDeBotTokenPage,
    readDeBotToken24hPct,
    rememberDeBotHeaderQuote,
    readDeBotNpTokenQuote,
    formatDbNpCompactUsd,
    formatDbNpCompactPriceUsd,
    scheduleDeBotNativePane24hFetch,
    findDeBotNativeSplitPanes,
    syncDeBotNativeSplitPanes,
    applyDeBotNativePaneStyles
  };

  function syncChartStateUI() {
    const f = findChartFrame();
    const hasChart = Boolean(f && f.dataset.xxdbChart === 'xxyy');
    const presetActive = f?.dataset.xxdbPresetActive === 'true';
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

  function ensureTrigger() {
    if (state.opts?.enabled === false) return;
    let header = null;
    let toolbar = null;
    let lastChild = null;
    let targetParent = root;
    let wantFloating = true;

    const alreadyMounted = Boolean(triggerHost && isElConnected(triggerHost) && triggerHost.parentElement);
    if (!triggerHeaderDirty && alreadyMounted) {
      wantFloating = floatingMode;
      targetParent = triggerHost.parentElement;
    } else {
      for (const h of document.querySelectorAll('header.MuiAppBar-root, header')) {
        if (h === rejectedHeader) continue;
        const r = h.getBoundingClientRect();
        if (r.height >= 24 && r.width >= 200) { header = h; break; }
      }
      toolbar = header?.querySelector('.MuiToolbar-root') || header;
      lastChild = toolbar?.lastElementChild;
      targetParent = toolbar
        ? (lastChild && String(getComputedStyle(lastChild)?.display || '').includes('flex') ? lastChild : toolbar)
        : root;
      wantFloating = !header;
      triggerHeaderDirty = false;
    }

    if (!triggerHost) {
      triggerHost = document.createElement('div');
      triggerHost.setAttribute('data-xxyy-debot-trigger', '');
      const shadow = triggerHost.attachShadow ? triggerHost.attachShadow({ mode: 'open' }) : triggerHost;
      const style = document.createElement('style');
      style.textContent = `
        :host{display:inline-flex;align-items:center;flex:none;line-height:normal;font-family:${FONT_UI};z-index:2147483640}
        .pill{display:inline-flex;align-items:center;height:26px;padding:2px;gap:2px;border-radius:7px;background:linear-gradient(180deg,rgba(32,33,40,.84),rgba(19,20,24,.88));backdrop-filter:blur(18px) saturate(170%);-webkit-backdrop-filter:blur(18px) saturate(170%);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 14px rgba(0,0,0,.42);user-select:none}
        .pill[data-floating="true"]{cursor:grab;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 8px 24px rgba(0,0,0,.58);border-color:rgba(255,255,255,.18)}
        button{appearance:none;border:0;border-radius:5px;height:20px;display:inline-flex;align-items:center;gap:5px;padding:0 7px;background:transparent;color:#fdfbfc;font:600 11px/1 ${FONT_UI};cursor:pointer;white-space:nowrap}
        button:hover{background:rgba(255,255,255,.09)}
        button:focus-visible{outline:2px solid #568afa;outline-offset:1px}
        .dot{width:7px;height:7px;border-radius:50%;flex:none;background:#6e7180}
        .pill[data-tone="on"] .dot{background:#25ad75;box-shadow:0 0 6px rgba(37,173,117,.65)}
        .pill[data-tone="warn"] .dot{background:#f0b95d}
        .caret{font-size:9px;color:#8d8f9e;margin-left:1px}
        .swap{padding:0 6px;color:#a5a7b1;border-left:1px solid rgba(255,255,255,.1);border-radius:0 5px 5px 0;font-size:11px}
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
          floatBottom = Math.max(12, Math.min(window.innerHeight - 48, startBottom + dy));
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
        if (e.isTrusted) globalThis.xxDebotPrefs?.mode(state.mode === 'native' ? 'xxyy' : 'native');
      });

      triggerRefs = { pill, mainBtn, swapBtn, txt: txtEl };
    }

    if (floatingMode !== wantFloating || triggerHost.parentElement !== targetParent) {
      floatingMode = wantFloating;
      if (wantFloating) {
        triggerHost.style.cssText = `position:fixed;right:16px;bottom:${floatBottom}px;z-index:2147483646;display:inline-flex`;
        if (triggerHost.parentElement !== root) root.append(triggerHost);
      } else {
        triggerHost.style.cssText = 'position:static;display:inline-flex;align-items:center;flex:none;margin-inline:4px;z-index:auto';
        if (lastChild && targetParent === lastChild) targetParent.insertBefore(triggerHost, targetParent.firstElementChild);
        else targetParent.append(triggerHost);
        const tr = triggerHost.getBoundingClientRect();
        const vis = getComputedStyle(triggerHost)?.visibility !== 'hidden';
        if (!vis || tr.width < 36 || tr.height < 16 || (tr.top !== undefined && tr.top < -2) || (tr.right !== undefined && tr.right > (window.innerWidth || 1440) + 8)) {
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

  function ensureChartBar() {
    const show = Boolean(state.opts?.enabled !== false && state.allowed && state.parts.chart === 'xxyy');
    let f = null;
    let parent = null;
    let canMount = false;

    if (show) {
      const reusedFrame = !chartLayoutDirty
        && chartFrameRef
        && isElConnected(chartFrameRef)
        && chartBarHost
        && isElConnected(chartBarHost)
        && chartBarHost.parentElement === chartFrameRef.parentElement;
      if (reusedFrame) {
        f = chartFrameRef;
        parent = f.parentElement;
        canMount = true;
      } else {
        f = findChartFrame();
        parent = f?.parentElement || null;
        if (f && parent) {
          const box = f.getBoundingClientRect();
          let parentPositioned = chartParentPosCache.get(parent);
          if (parentPositioned === undefined) {
            parentPositioned = getComputedStyle(parent).position !== 'static';
            chartParentPosCache.set(parent, parentPositioned);
          }
          canMount = Boolean(box && box.width >= 260 && box.height >= 160 && parentPositioned);
          chartLayoutDirty = false;
        }
      }
    }

    if (!canMount) {
      chartBarHost?.remove();
      chartWatchMut?.disconnect();
      chartWatchMut = null;
      chartFrameRef = null;
      return;
    }

    if (!chartBarHost) {
      chartBarHost = document.createElement('div');
      chartBarHost.setAttribute('data-xxyy-debot-chart-bar', '');
      chartBarHost.style.cssText = 'position:absolute;right:58px;top:6px;z-index:6;pointer-events:auto';
      const shadow = chartBarHost.attachShadow ? chartBarHost.attachShadow({ mode: 'open' }) : chartBarHost;
      const style = document.createElement('style');
      style.textContent = `
        .bar{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:6px;background:rgba(17,17,20,.82);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 12px rgba(0,0,0,.45);backdrop-filter:blur(18px) saturate(170%);-webkit-backdrop-filter:blur(18px) saturate(170%);font-family:${FONT_UI}}
        button{appearance:none;border:0;border-radius:4px;height:20px;padding:0 6px;background:transparent;color:#a5a7b1;font:600 11px/1 ${FONT_UI};cursor:pointer;white-space:nowrap}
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
      chartWatchMut?.disconnect();
      chartWatchMut = new MutationObserver(syncChartStateUI);
      chartWatchMut.observe(f, { attributes: true, attributeFilter: ['data-xxdb-chart', 'data-xxdb-preset-active'] });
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
    popoverHost.setAttribute('data-xxyy-debot-popover-host', '');
    popoverHost.style.cssText = 'position:fixed;inset:0;z-index:2147483645;pointer-events:none;display:none';
    const shadow = popoverHost.attachShadow ? popoverHost.attachShadow({ mode: 'open' }) : popoverHost;
    popoverShadow = shadow;
    const style = document.createElement('style');
    style.textContent = `
      *{box-sizing:border-box}
      .panel{position:fixed;width:308px;max-height:calc(100vh - 16px);overflow:auto;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.16) transparent;pointer-events:auto;background:linear-gradient(180deg,rgba(24,25,30,.92),rgba(14,15,18,.95));backdrop-filter:blur(22px) saturate(180%);-webkit-backdrop-filter:blur(22px) saturate(180%);color:#fdfbfc;border:1px solid rgba(255,255,255,.12);border-radius:12px;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 18px 44px rgba(0,0,0,.68);padding:12px;font:12px/1.45 ${FONT_UI}}
      .panel::-webkit-scrollbar{width:5px;height:5px}
      .panel::-webkit-scrollbar-track{background:transparent}
      .panel::-webkit-scrollbar-thumb{background:rgba(255,255,255,.16);border-radius:999px}
      .panel::-webkit-scrollbar-thumb:hover{background:rgba(255,255,255,.28)}
      .head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,.08)}
      .brand{display:flex;align-items:center;gap:6px;font-weight:700;font-size:12px;letter-spacing:.04em;color:#fdfbfc}
      .ver{font-weight:500;color:#8d8f9e;font-size:11px;font-family:${FONT_MONO}}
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
      .seg{display:flex;gap:2px;padding:2px;background:#18181a;border:1px solid #27272b;border-radius:5px;width:116px;flex:none}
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
      .np-mod{display:flex;flex-direction:column;gap:6px}
      .np-mod[data-disabled="true"] .np-body{opacity:.52}
      .np-head{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .np-head-left{display:inline-flex;align-items:center;gap:5px;min-width:0}
      .np-count{padding:1px 5px;border-radius:4px;border:1px solid rgba(86,138,250,.35);background:rgba(86,138,250,.14);color:#cbd5ff;font:500 10px/14px ${FONT_MONO};white-space:nowrap}
      .np-count[data-zero="true"]{border-color:#2c2d35;background:#18181a;color:#8d8f9e}
      .np-hint{padding:4px 7px;border-radius:5px;background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.35);color:#f5ce82;font-size:10.5px;line-height:1.35}
      .np-actions{display:grid;grid-template-columns:1fr auto;gap:4px}
      .np-actions .chip{font-size:10.5px;padding:3px 7px;text-align:center}
      .np-colors{display:flex;flex-direction:column;gap:5px;padding-top:5px;border-top:1px dashed rgba(255,255,255,.08)}
      .np-color-row{display:flex;align-items:center;justify-content:space-between;gap:5px;min-height:20px}
      .np-color-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10.5px;color:#a5a7b1}
      .np-color-ctrl{display:inline-flex;align-items:center;gap:3px;flex:none}
      .np-swatch{width:13px;height:13px;padding:0;border-radius:50%;border:1.5px solid rgba(255,255,255,.22);flex:none}
      .np-swatch[aria-pressed="true"]{border-color:#568afa;box-shadow:0 0 0 1.5px rgba(86,138,250,.48)}
      .np-swatch:disabled{opacity:.42;cursor:not-allowed}
      .np-color-picker{width:20px;height:18px;padding:0;border-radius:4px;border:1px solid #2c2d35;background:#18181a;cursor:pointer;-webkit-appearance:none;appearance:none}
      .np-color-picker::-webkit-color-swatch-wrapper{padding:2px}
      .np-color-picker::-webkit-color-swatch{border:0;border-radius:2px}
      .np-color-picker:disabled{opacity:.45;cursor:not-allowed}
      .np-bold-btn{padding:1px 5px;font-size:10px;line-height:15px;font-weight:700}
      .np-sub-label{font-size:10.5px;color:#a5a7b1;margin-top:2px}
      .np-width-pills{display:grid;grid-template-columns:repeat(5,1fr);gap:3px}
      .np-width-pills .chip{font-size:10px;padding:2px 0;text-align:center}
      .np-px-row{display:flex;align-items:center;gap:5px}
      .np-px-row[hidden]{display:none}
      .np-fields-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px 6px}
      .foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;color:#8d8f9e;font-size:11px}
    `;
    popoverBox = document.createElement('section');
    popoverBox.className = 'panel';
    popoverBox.setAttribute('role', 'dialog');
    popoverBox.setAttribute('aria-label', 'DeBot · XXYY');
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
      else if (action === 'lang') globalThis.xxDebotPrefs?.lang(state.language === 'zh' ? 'en' : 'zh');
      else if (action === 'mode') globalThis.xxDebotPrefs?.mode(val);
      else if (action === 'part') globalThis.xxDebotPrefs?.part(part, val);
      else if (action === 'opt') {
        if (opt === 'trackToken24h') {
          const nextVal = state.opts.trackToken24h === false;
          commitTrackToken24h(nextVal);
          syncPopover24hControlsInPlace(state.parts.sidebar === 'xxyy');
        } else if (opt === 'headerToken24h') {
          const nextVal = state.opts.headerToken24h === false;
          commitHeaderToken24h(nextVal);
          syncPopover24hControlsInPlace(state.parts.sidebar === 'xxyy');
        } else {
          globalThis.xxDebotPrefs?.opt(opt, !state.opts[opt]);
        }
      }
      else if (action === 'navItem') toggleNavItem(btn.dataset.nav);
      else if (action === 'addCol') globalThis.xxDebotPrefs?.addCol();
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
      else if (action === 'npXxyyPreset') {
        commitNativePaneXxyyPreset();
      }
      else if (action === 'npReset') {
        commitNativePaneReset();
      }
      else if (action === 'npToggle') {
        const key = btn.dataset.npKey;
        if (key) {
          const cur = getDeBotNativePanePrefs();
          if (Object.hasOwn(DEFAULT_NP_OPTS, key) && typeof DEFAULT_NP_OPTS[key] === 'boolean') {
            commitNativePane({ [key]: !cur[key] });
          }
        }
      }
      else if (action === 'npColorSwatch') {
        const key = btn.dataset.npKey;
        const hex = cleanNpHex(btn.dataset.hex ?? btn.getAttribute?.('data-hex') ?? '', '');
        if (key && NP_HEX_KEYS.includes(key)) {
          syncPopoverNpColorControls(key, hex);
          commitNativePane({ [key]: hex });
        }
      }
      else if (action === 'npColorClear') {
        const key = btn.dataset.npKey;
        if (key && NP_HEX_KEYS.includes(key)) {
          syncPopoverNpColorControls(key, '');
          commitNativePane({ [key]: '' });
        }
      }
      else if (action === 'npTrackWidth') {
        const w = String(btn.dataset.npTrackW || '').trim();
        if (NP_TRACK_WIDTHS.includes(w)) {
          commitNativePane({ trackBoxWidth: w });
        }
      }
      else if (action === 'forceDark') globalThis.xxDebotPrefs?.opt('forceDark', true);
      else if (action === 'preset1m') triggerPreset();
      else if (action === 'reset') globalThis.xxDebotPrefs?.reset();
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
      const npPxRange = e.target?.closest?.('[data-np-track-px-range]');
      if (npPxRange) {
        const px = clampNpTrackBoxPx(npPxRange.value);
        syncPopoverNpPxInputs(px, npPxRange);
        commitNativePane({ trackBoxWidth: 'custom', trackBoxPx: px });
        return;
      }
      const npColorPicker = e.target?.closest?.('[data-np-color]');
      if (npColorPicker) {
        const key = npColorPicker.dataset.npColor || npColorPicker.getAttribute?.('data-np-color');
        if (key && NP_HEX_KEYS.includes(key)) {
          const hex = cleanNpHex(npColorPicker.value, '');
          syncPopoverNpColorControls(key, hex, npColorPicker);
          commitNativePane({ [key]: hex });
        }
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
      const npPxRange = e.target?.closest?.('[data-np-track-px-range]');
      if (npPxRange) {
        const px = clampNpTrackBoxPx(npPxRange.value);
        syncPopoverNpPxInputs(px, npPxRange);
        commitNativePane({ trackBoxWidth: 'custom', trackBoxPx: px });
        return;
      }
      const npPxNum = e.target?.closest?.('[data-np-track-px-num]');
      if (npPxNum) {
        const px = clampNpTrackBoxPx(npPxNum.value);
        npPxNum.value = String(px);
        syncPopoverNpPxInputs(px, npPxNum);
        commitNativePane({ trackBoxWidth: 'custom', trackBoxPx: px });
        return;
      }
      const npFieldCb = e.target?.closest?.('[data-np-track-field]');
      if (npFieldCb) {
        const fk = npFieldCb.dataset?.npTrackField ?? npFieldCb.getAttribute?.('data-np-track-field') ?? '';
        if (NP_TRACK_FIELDS.includes(fk)) {
          const cur = getDeBotNativePanePrefs();
          commitNativePane({ trackFields: { ...cur.trackFields, [fk]: Boolean(npFieldCb.checked) } });
        }
        return;
      }
      const npColorPicker = e.target?.closest?.('[data-np-color]');
      if (npColorPicker) {
        const key = npColorPicker.dataset.npColor || npColorPicker.getAttribute?.('data-np-color');
        if (key && NP_HEX_KEYS.includes(key)) {
          const hex = cleanNpHex(npColorPicker.value, '');
          syncPopoverNpColorControls(key, hex, npColorPicker);
          commitNativePane({ [key]: hex });
        }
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
      if (num) {
        e.preventDefault?.();
        commitPopoverNumberInput(num);
        return;
      }
      const npPxNum = e.target?.closest?.('[data-np-track-px-num]');
      if (npPxNum) {
        e.preventDefault?.();
        const px = clampNpTrackBoxPx(npPxNum.value);
        npPxNum.value = String(px);
        syncPopoverNpPxInputs(px, npPxNum);
        commitNativePane({ trackBoxWidth: 'custom', trackBoxPx: px });
      }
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
      const npPxNum = e.target?.closest?.('[data-np-track-px-num]');
      if (npPxNum && e.isTrusted) {
        const px = clampNpTrackBoxPx(npPxNum.value);
        npPxNum.value = String(px);
        syncPopoverNpPxInputs(px, npPxNum);
        commitNativePane({ trackBoxWidth: 'custom', trackBoxPx: px });
      }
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
    for (const el of popoverBox.querySelectorAll('[data-col-width-range],[data-col-width-num],[data-col-width-reset]')) {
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

  function syncPopover24hControlsInPlace(sidebarOn) {
    if (!popoverBox?.querySelectorAll) return;
    const trBtn = popoverBox.querySelector('[data-opt="trackToken24h"]');
    if (trBtn) {
      trBtn.disabled = !sidebarOn;
      trBtn.setAttribute?.('aria-pressed', String(state.opts?.trackToken24h !== false));
    }
    const hdrBtn = popoverBox.querySelector('[data-opt="headerToken24h"]');
    if (hdrBtn) {
      hdrBtn.disabled = state.mode === 'native';
      hdrBtn.setAttribute?.('aria-pressed', String(state.opts?.headerToken24h !== false));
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

  function getDeBotNativePaneMatchedCount() {
    if (typeof document !== 'undefined' && document.querySelectorAll) {
      const tagged = document.querySelectorAll('[data-xxdb-native-pane="true"]').length;
      if (tagged > 0) return tagged;
    }
    return lastMatchedDbNpCount || 0;
  }

  function syncPopoverNpColorControls(key, hex, sourceEl = null) {
    if (!popoverBox?.querySelectorAll) return;
    const meta = DB_NP_COLOR_META.find(m => m.key === key);
    const fb = meta?.fallback || '#18181a';
    for (const el of popoverBox.querySelectorAll('[data-np-color="' + key + '"]') || []) {
      if (el !== sourceEl) el.value = hex || fb;
    }
    for (const el of popoverBox.querySelectorAll('[data-action="npColorSwatch"][data-np-key="' + key + '"]') || []) {
      const swHex = cleanNpHex(el.dataset?.hex ?? el.getAttribute?.('data-hex') ?? '', '');
      el.setAttribute?.('aria-pressed', String(swHex === hex));
    }
  }

  function syncPopoverNpPxInputs(px, sourceEl = null) {
    if (!popoverBox?.querySelectorAll) return;
    for (const el of popoverBox.querySelectorAll('[data-np-track-px-range],[data-np-track-px-num]') || []) {
      if (el !== sourceEl) el.value = String(px);
    }
  }

  function syncPopoverNativePaneControlsInPlace(activeInput) {
    if (!popoverBox?.querySelectorAll) return;
    const np = getDeBotNativePanePrefs();
    const masterOn = state.mode !== 'native';
    const npActive = masterOn && np.enabled !== false;
    const wrap = popoverBox.querySelector?.('[data-part="native-pane"]');
    if (wrap) {
      if (wrap.dataset) wrap.dataset.disabled = String(!npActive);
      wrap.setAttribute?.('data-disabled', String(!npActive));
    }
    const countEl = popoverBox.querySelector?.('[data-np-count="true"]');
    if (countEl) {
      const zh = state.language === 'zh';
      const cnt = getDeBotNativePaneMatchedCount();
      countEl.textContent = zh ? `已命中 ${cnt} 个` : `Matched ${cnt}`;
      countEl.setAttribute?.('data-zero', String(cnt === 0));
    }
    for (const k of NP_HEX_KEYS) {
      const picker = popoverBox.querySelector?.('[data-np-color="' + k + '"]');
      if (picker) {
        picker.disabled = !npActive;
        if (picker !== activeInput && np[k]) picker.value = np[k];
      }
    }
    syncPopoverNpPxInputs(clampNpTrackBoxPx(np.trackBoxPx), activeInput);
    for (const el of popoverBox.querySelectorAll('[data-np-track-px-range],[data-np-track-px-num]') || []) {
      el.disabled = !npActive;
    }
    for (const el of popoverBox.querySelectorAll('[data-np-track-field]') || []) {
      const fk = el.dataset?.npTrackField ?? el.getAttribute?.('data-np-track-field') ?? '';
      el.disabled = !npActive;
      if (el !== activeInput && NP_TRACK_FIELDS.includes(fk)) {
        el.checked = np.trackFields?.[fk] !== false;
      }
    }
  }

  const DB_NP_COLOR_META = Object.freeze([
    { key: 'bg', zh: '背景色', en: 'Background', fallback: '#111114', swatches: ['', '#111114', '#09090b', '#0d1520'] },
    { key: 'cardBg', zh: '卡片底色', en: 'Card bg', fallback: '#18181a', swatches: ['', '#18181a', '#141519', '#1e1f26'] },
    { key: 'textColor', zh: '常规字色', en: 'Text', fallback: '#fdfbfc', swatches: ['', '#fdfbfc', '#e4e4e7'] },
    { key: 'mutedColor', zh: '次要字色', en: 'Muted', fallback: '#8d8f9e', swatches: ['', '#8d8f9e', '#a1a1aa'] },
    { key: 'trackTextColor', zh: '追踪字色', en: 'Track text', fallback: '#fdfbfc', swatches: ['', '#fdfbfc', '#d4d4d8'] },
    { key: 'remarkColor', zh: '地址备注色', en: 'Remark', fallback: '#ffffff', swatches: ['', '#ffffff', '#f5ce82', '#93c5fd'], boldKey: 'remarkBold' },
    { key: 'greenColor', zh: '绿色涨色', en: 'Green', fallback: '#25ad75', swatches: ['', '#25ad75', '#22c55e', '#10b981'], boldKey: 'greenBold' },
    { key: 'redColor', zh: '红色跌色', en: 'Red', fallback: '#f0616d', swatches: ['', '#f0616d', '#ef4444', '#f43f5e'] }
  ]);
  const DB_NP_WIDTH_META = Object.freeze([
    { key: 'auto', zh: '自动', en: 'Auto' },
    { key: 'compact', zh: '紧凑', en: 'Compact' },
    { key: 'normal', zh: '标准', en: 'Normal' },
    { key: 'wide', zh: '宽', en: 'Wide' },
    { key: 'custom', zh: '自定义', en: 'Custom' }
  ]);
  const DB_NP_FIELD_META = Object.freeze([
    { key: 'pct24h', zh: '24h涨幅', en: '24h%' },
    { key: 'mc', zh: '市值', en: 'MC' },
    { key: 'amount', zh: '金额', en: 'Amount' },
    { key: 'time', zh: '时间', en: 'Time' },
    { key: 'wallet', zh: '钱包', en: 'Wallet' },
    { key: 'quickBuy', zh: '快买', en: 'Buy' }
  ]);

  function buildNativePanePopoverHtml(zh) {
    const np = getDeBotNativePanePrefs();
    const masterOn = state.mode !== 'native';
    const npActive = masterOn && np.enabled !== false;
    const npCount = getDeBotNativePaneMatchedCount();
    const title = escHtml(zh ? '原生分栏增强' : 'Native Split Panel');
    const countLabel = escHtml(zh ? `已命中 ${npCount} 个` : `Matched ${npCount}`);
    const enableLabel = escHtml(zh ? '已启用' : 'Enabled');
    const alignLabel = escHtml(zh ? '一键对齐 XXYY 配色' : 'Align XXYY Colors');
    const resetLabel = escHtml(zh ? '恢复默认' : 'Reset');
    const nativeHintHtml = !masterOn
      ? `<div class="np-hint" data-np-hint="master-native">${escHtml(zh ? '总开关为原版时不会生效；请将总开关切为 XXYY（并可保留 侧边栏: DeBot）以启用原生分栏增强。' : 'Master mode is Native — switch master to XXYY (with Sidebar: DeBot) to enable.')}</div>`
      : '';
    const colorsHtml = DB_NP_COLOR_META.map(item => {
      const curHex = cleanNpHex(np[item.key], '');
      const pickerVal = curHex || item.fallback;
      const lbl = escHtml(zh ? item.zh : item.en);
      const swHtml = item.swatches.map(sw => {
        const bgStyle = sw || 'linear-gradient(135deg,#27272b 45%,#52525b 55%)';
        const tip = sw || (zh ? '默认' : 'Default');
        return `<button type="button" class="np-swatch" data-action="npColorSwatch" data-np-key="${item.key}" data-hex="${sw}" aria-pressed="${curHex === sw}" title="${escHtml(tip)}" aria-label="${lbl} ${escHtml(tip)}" style="background:${bgStyle}" ${npActive ? '' : 'disabled'}></button>`;
      }).join('');
      const boldHtml = item.boldKey
        ? `<button type="button" class="chip np-bold-btn" data-action="npToggle" data-np-key="${item.boldKey}" aria-pressed="${Boolean(np[item.boldKey])}" title="${escHtml(zh ? '加粗' : 'Bold')}" ${npActive ? '' : 'disabled'}>B</button>`
        : '';
      return `<div class="np-color-row"><span class="np-color-label">${lbl}</span><div class="np-color-ctrl">${swHtml}<input type="color" class="np-color-picker" data-np-color="${item.key}" value="${pickerVal}" aria-label="${lbl}" ${npActive ? '' : 'disabled'}>${boldHtml}<button type="button" class="col-bg-reset" data-action="npColorClear" data-np-key="${item.key}" title="${resetLabel}" aria-label="${lbl} ${resetLabel}" ${npActive ? '' : 'disabled'}>↺</button></div></div>`;
    }).join('');
    const toggles = [
      ['show24h', zh ? '显示 24h 涨幅' : 'Show 24h %'],
      ['favPctTop', zh ? '自选/热门涨幅在上' : 'Pct on top'],
      ['favPctBold', zh ? '涨幅字体加粗' : 'Bold pct'],
      ['favMcPriceSwap', zh ? '自选/热门: 交易量→市值·市值→价格' : 'Watch/Hot: Vol→MC · MC→Price'],
      ['dividers', zh ? '行间分割线' : 'Dividers'],
      ['navDrawer', zh ? '原生导航抽屉' : 'Nav drawer']
    ].map(([k, txt]) => `<button type="button" class="chip" data-action="npToggle" data-np-key="${k}" aria-pressed="${Boolean(np[k])}" ${npActive ? '' : 'disabled'}>${escHtml(txt)}</button>`).join('');
    const widthPillsHtml = DB_NP_WIDTH_META.map(w => `<button type="button" class="chip" data-action="npTrackWidth" data-np-track-w="${w.key}" aria-pressed="${np.trackBoxWidth === w.key}" ${npActive ? '' : 'disabled'}>${escHtml(zh ? w.zh : w.en)}</button>`).join('');
    const px = clampNpTrackBoxPx(np.trackBoxPx);
    const fieldsHtml = DB_NP_FIELD_META.map(f => `<label class="view-zoom-scope"><input type="checkbox" data-np-track-field="${f.key}" ${np.trackFields?.[f.key] !== false ? 'checked' : ''} ${npActive ? '' : 'disabled'}><span>${escHtml(zh ? f.zh : f.en)}</span></label>`).join('');
    return `<div class="mod np-mod" data-part="native-pane" data-disabled="${!npActive}"><div class="np-head"><span class="np-head-left"><span class="mod-name">${title}</span><span class="np-count" data-np-count="true" data-zero="${npCount === 0}">${countLabel}</span></span><button type="button" class="chip" data-action="npToggle" data-np-key="enabled" aria-pressed="${np.enabled !== false}" ${masterOn ? '' : 'disabled'}>${enableLabel}</button></div>${nativeHintHtml}<div class="np-actions"><button type="button" class="chip" data-action="npXxyyPreset" ${masterOn ? '' : 'disabled'}>${alignLabel}</button><button type="button" class="chip" data-action="npReset" ${masterOn ? '' : 'disabled'}>${resetLabel}</button></div><div class="np-body"><div class="np-colors">${colorsHtml}</div><div class="chips">${toggles}</div><div class="np-sub-label">${escHtml(zh ? 'Track 信息框宽度' : 'Track box width')}</div><div class="np-width-pills" role="group">${widthPillsHtml}</div><div class="np-px-row" ${np.trackBoxWidth === 'custom' ? '' : 'hidden'}><input type="range" class="col-width-range" style="flex:1" data-np-track-px-range="true" min="120" max="420" step="4" value="${px}" ${npActive ? '' : 'disabled'}><input type="number" class="col-width-num" data-np-track-px-num="true" min="120" max="420" step="4" value="${px}" ${npActive ? '' : 'disabled'}><span class="col-width-unit">px</span></div><div class="np-sub-label">${escHtml(zh ? 'Track 显示字段' : 'Track fields')}</div><div class="np-fields-grid">${fieldsHtml}</div></div></div>`;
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
      syncPopover24hControlsInPlace(sidebarOn);
      syncPopoverViewZoomControlsInPlace(activeInput);
      syncPopoverNativePaneControlsInPlace(activeInput);
      syncChartStateUI();
      return false;
    }

    const colCount = Array.isArray(state.opts.sidebarCols) ? state.opts.sidebarCols.length : 1;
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
    const npDiagCount = getDeBotNativePaneMatchedCount();
    const diagItems = [
      [zh ? '底色' : 'Surface', root.hasAttribute('data-xxyy-debot-surface') ? 'yes' : 'no', root.hasAttribute('data-xxyy-debot-surface') ? '✓' : '—'],
      [zh ? 'K线' : 'Chart', document.querySelector('iframe[data-xxdb-chart="xxyy"]') ? 'yes' : 'no', document.querySelector('iframe[data-xxdb-chart="xxyy"]') ? '✓' : (rawChart ? '…' : '—')],
      [zh ? '看板' : 'Board', document.querySelector('[data-xxdb-dashboard]') ? 'yes' : 'no', document.querySelector('[data-xxdb-dashboard]') ? '✓' : '—'],
      [zh ? '面板' : 'Panels', document.querySelector('[data-xxdb-footer],[data-xxdb-trade-pane]') ? 'yes' : 'no', document.querySelector('[data-xxdb-footer],[data-xxdb-trade-pane]') ? '✓' : '—'],
      [zh ? '边栏' : 'Sidebar', document.querySelector('[data-xxdb-sb-dock]') ? 'yes' : 'no', document.querySelector('[data-xxdb-sb-dock]') ? '✓' : '—'],
      [zh ? '原生分栏' : 'Split', npDiagCount > 0 ? 'yes' : 'no', npDiagCount > 0 ? String(npDiagCount) : '—']
    ];

    const segHtml = (k, cur) => `
      <div class="seg" role="group" aria-label="${c.parts[k]}">
        <button type="button" data-action="part" data-part="${k}" data-val="xxyy" aria-pressed="${cur === 'xxyy'}">XXYY</button>
        <button type="button" data-action="part" data-part="${k}" data-val="native" aria-pressed="${cur === 'native'}">DeBot</button>
      </div>`;

    const chipHtml = (opt, active = true) => {
      const pressed = (opt === 'trackToken24h' || opt === 'headerToken24h')
        ? state.opts[opt] !== false
        : Boolean(state.opts[opt]);
      return `<button type="button" class="chip" data-action="opt" data-opt="${opt}" aria-pressed="${pressed}" ${active ? '' : 'disabled'}>${c.opts[opt]}</button>`;
    };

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
            ${chipHtml('trackToken24h', sidebarOn)}
            <button type="button" class="chip" data-action="addCol" ${sidebarOn && colCount < 3 ? '' : 'disabled'}>${c.addCol} (${colCount}/3)</button>
          </div>
          ${colWidthsHtml}
          ${colBgsHtml}
          ${colFontPresetsHtml}
          ${tokenOrderHtml}
        </div>
        ${buildNativePanePopoverHtml(zh)}
        <div class="mod">
          <div class="mod-main"><span class="mod-name">${c.badgesTitle}</span></div>
          <div class="chips">${chipHtml('headerToken24h', state.mode !== 'native')}</div>
        </div>
        <div class="mod">
          <div class="mod-main"><span class="mod-name">${c.navTitle}</span>${chipHtml('quickNav', state.mode !== 'native' && !sidebarOn)}</div>
          <div class="chips">
            ${(globalThis.xxDebotPrefs?.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social', 'ai']).map(k => {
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
    const vw = window.innerWidth, vh = window.innerHeight, margin = 8;
    const rect = anchor?.isConnected ? anchor.getBoundingClientRect() : null;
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
      top = 52;
    }
    top = Math.max(margin, Math.min(vh - ph - margin, top));

    popoverBox.style.left = Math.round(left) + 'px';
    popoverBox.style.top = Math.round(top) + 'px';
  }

  function openPopover(anchor) {
    buildPopover();
    lastAnchor = anchor || triggerHost || null;
    popoverOpen = true;
    popoverHost.style.display = 'block';
    renderPopover();
    positionPopover(lastAnchor);
    ensureTrigger();
  }

  function closePopover() {
    if (!popoverOpen) return;
    popoverOpen = false;
    if (popoverHost) popoverHost.style.display = 'none';
    ensureTrigger();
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
    const needed = Boolean(ready && state.opts?.enabled !== false && state.allowed && state.parts.chart === 'xxyy' && !isHidden());
    if (!needed) {
      stopChartPoll();
      return;
    }
    if (!chartPollTimer) {
      chartPollTimer = setInterval(() => {
        if (isHidden() || state.opts?.enabled === false) return;
        ensureChartBar();
      }, 1500);
    }
  }

  function syncUI() {
    if (state.opts?.enabled === false) return;
    ensureTrigger();
    ensureQuickNav();
    ensureChartBar();
    syncHeaderToken24h();
    if (popoverOpen && renderPopover()) {
      positionPopover(lastAnchor);
    }
    syncChartPollTimer();
  }

  function watchBody() {
    if (state.opts?.enabled === false) return;
    if (document.body && observedBody !== document.body) {
      observedBody = document.body;
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-color-mode'] });
    }
  }

  function emitTapEnabled(enabled) {
    const val = Boolean(enabled);
    if (lastTapEnabledEmitted === val) return;
    lastTapEnabledEmitted = val;
    try {
      if (typeof document?.dispatchEvent === 'function') {
        const ev = typeof CustomEvent === 'function'
          ? new CustomEvent('xxyy:tap-enabled', { detail: { enabled: val } })
          : { type: 'xxyy:tap-enabled', detail: { enabled: val } };
        document.dispatchEvent(ev);
      }
    } catch {}
  }

  function clearAllTimers() {
    stopChartPoll();
    if (scanTimer) {
      clearTimeout(scanTimer);
      scanTimer = 0;
    }
    if (scanRafId) {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(scanRafId);
      scanRafId = 0;
    }
    if (presetSyncTimer) {
      clearTimeout(presetSyncTimer);
      presetSyncTimer = 0;
    }
    if (dbNpBatchTimer) {
      clearTimeout(dbNpBatchTimer);
      dbNpBatchTimer = 0;
    }
    dbNpBatchScheduled = false;
    dbNpPendingTokens.clear();
  }

  function disconnectObservers() {
    bodyObserver.disconnect();
    observedBody = null;
    rootAttrObserver.disconnect();
    subtreeObserver.disconnect();
    chartWatchMut?.disconnect();
    chartWatchMut = null;
    chartFrameRef = null;
    observersConnected = false;
  }

  function connectObservers() {
    if (state.opts?.enabled === false) return;
    if (!observersConnected) {
      rootAttrObserver.observe(root, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode'] });
      subtreeObserver.observe(root, { subtree: true, childList: true });
      observersConnected = true;
    }
    watchBody();
  }

  function stripAllDeBotAttributes() {
    const partNames = globalThis.xxDebotPrefs?.parts || ['surface', 'chart', 'dashboard', 'panels', 'sidebar'];
    const knownAttrs = [
      'data-xxyy-debot-mode',
      'data-xxyy-debot-lang',
      ...partNames.map(k => 'data-xxyy-debot-' + k),
      'data-xxyy-debot-chart-density',
      'data-xxyy-debot-sidebar-collapsed',
      'data-xxyy-debot-view-zoom',
      'data-xxyy-debot-view-zoom-chart',
      'data-xxyy-debot-view-zoom-dashboard',
      'data-xxyy-debot-view-zoom-panels',
      'data-xxyy-debot-view-zoom-sidebar',
      'data-xxyy-debot-token-price-top',
      'data-xxyy-debot-native-pane',
      'data-xxyy-debot-trigger-preset',
      'data-xxdb-spa-nav',
      'data-xxyy-db-sync-metrics'
    ];
    for (const k of knownAttrs) attr(root, k, null);
    if (root.attributes && typeof root.attributes[Symbol.iterator] === 'function') {
      for (const a of [...root.attributes]) {
        if (a?.name?.startsWith('data-xxyy-debot-') && a.name !== 'data-xxyy-debot-disabled') {
          root.removeAttribute?.(a.name);
        }
      }
    }
    if (typeof root.style?.getPropertyValue !== 'function' || root.style.getPropertyValue('--xx-view-ui-zoom')) {
      root.style?.removeProperty?.('--xx-view-ui-zoom');
    }
  }

  function disableDeBot() {
    isDisabledState = true;
    state.allowed = false;
    clearAllTimers();
    disconnectObservers();

    attr(root, 'data-xxyy-tap-disabled', 'true');
    attr(root, 'data-xxyy-debot-disabled', 'true');
    emitTapEnabled(false);

    stripAllDeBotAttributes();
    const np = getDeBotNativePanePrefs();
    applyDeBotNativePaneStyles(np, false, state.language);
    syncDeBotNativeSplitPanes({ np, active: false, lang: state.language });

    clearAttrEverywhere('data-xxdb-footer');
    clearAttrEverywhere('data-xxdb-trade-pane');
    clearAttrEverywhere('data-xxdb-dashboard');
    clearAttrEverywhere('data-xxdb-token-bar');
    clearAttrEverywhere('data-xxdb-topstrip-hidden');
    lastFooterEl = null;
    lastTradePaneEl = null;
    lastDashEl = null;
    lastWantSurface = false;
    removeAllHeaderToken24hBadges(document);

    closePopover();
    popoverHost?.remove?.();
    popoverHost = null;
    popoverShadow = null;
    popoverBox = null;
    popoverOpen = false;
    lastAnchor = null;
    lastPopoverHtml = '';
    pointerDownInPopover = false;

    triggerHost?.remove?.();
    triggerHost = null;
    triggerRefs = null;
    floatingMode = false;
    rejectedHeader = null;

    chartBarHost?.remove?.();
    chartBarHost = null;
    chartBarRefs = null;

    quickNavHost?.remove?.();
    quickNavHost = null;
    quickNavSig = '';
    closeQuickNavPop();
    for (const stale of document.querySelectorAll?.('[data-xxdb-quicknav], [data-xxdb-quicknav-pop], [data-xxyy-debot-trigger], [data-xxyy-debot-chart-bar], [data-xxyy-debot-popover-host]') || []) {
      stale.remove?.();
    }

    globalThis.xxDebotSidebarSync?.(false, state.language, { ...(state.opts || {}), enabled: false });
    invalidateDarkPageCache();
    invalidateStructureCaches(true);
    chartParentPosCache = new WeakMap();
    if (typeof root.getAttribute === 'function') {
      lastAppliedRootStyleAttr = root.getAttribute('style') || '';
    }
  }

  function apply() {
    if (!ready) return;
    if (state.opts?.enabled === false) {
      disableDeBot();
      return;
    }
    const wasDisabled = isDisabledState
      || root.getAttribute?.('data-xxyy-debot-disabled') === 'true'
      || root.getAttribute?.('data-xxyy-tap-disabled') === 'true';
    if (wasDisabled) {
      isDisabledState = false;
      attr(root, 'data-xxyy-tap-disabled', null);
      attr(root, 'data-xxyy-debot-disabled', null);
      invalidateDarkPageCache();
      invalidateStructureCaches(true);
      chartParentPosCache = new WeakMap();
    }
    emitTapEnabled(true);
    connectObservers();
    watchBody();
    const allowed = isDeBotDarkPage(Boolean(state.opts.forceDark)) && !forced.matches;
    const on = allowed && state.mode !== 'native';
    state.allowed = allowed;

    attr(root, 'data-xxyy-debot-mode', on ? 'xxyy' : null);
    attr(root, 'data-xxyy-debot-lang', state.language);
    for (const k of globalThis.xxDebotPrefs.parts) {
      attr(root, 'data-xxyy-debot-' + k, allowed && state.parts[k] === 'xxyy' ? 'xxyy' : null);
    }
    attr(root, 'data-xxyy-debot-chart-density', allowed && state.parts.chart === 'xxyy' && state.opts.chartDensity ? 'on' : null);
    attr(root, 'data-xxyy-debot-sidebar-collapsed', allowed && state.parts.sidebar === 'xxyy' && state.opts.sidebarCollapsed ? 'on' : null);
    const vz = resolveCleanViewZoom(state.opts.viewZoom);
    const sc = resolveCleanViewZoomScopes(state.opts.viewZoomScopes);
    const uiZoom = resolveComputeUiZoom(vz);
    const zoomActive = allowed && vz > 1;
    attr(root, 'data-xxyy-debot-view-zoom', zoomActive ? String(vz) : null);
    attr(root, 'data-xxyy-debot-view-zoom-chart', zoomActive && sc.chart ? 'on' : null);
    attr(root, 'data-xxyy-debot-view-zoom-dashboard', zoomActive && sc.dashboard ? 'on' : null);
    attr(root, 'data-xxyy-debot-view-zoom-panels', zoomActive && sc.panels ? 'on' : null);
    attr(root, 'data-xxyy-debot-view-zoom-sidebar', zoomActive && sc.sidebar ? 'on' : null);
    attr(root, 'data-xxyy-debot-token-price-top', allowed && state.opts.tokenPriceTop ? 'true' : null);
    if (zoomActive) {
      const nextZoomStr = String(uiZoom);
      if (typeof root.style?.getPropertyValue !== 'function' || root.style.getPropertyValue('--xx-view-ui-zoom') !== nextZoomStr) {
        root.style?.setProperty?.('--xx-view-ui-zoom', nextZoomStr);
      }
    } else if (typeof root.style?.getPropertyValue !== 'function' || root.style.getPropertyValue('--xx-view-ui-zoom')) {
      root.style?.removeProperty?.('--xx-view-ui-zoom');
    }

    const np = getDeBotNativePanePrefs();
    applyDeBotNativePaneStyles(np, isDeBotNativePaneActive(np), state.language);
    if (typeof root.getAttribute === 'function') {
      lastAppliedRootStyleAttr = root.getAttribute('style') || '';
    }
    tagStructure();
    globalThis.xxDebotSidebarSync?.(root.hasAttribute('data-xxyy-debot-sidebar'), state.language, state.opts);
    syncUI();
  }

  const SCAN_THROTTLE_MS = 100;

  function runScanCycle() {
    if (!ready || state.opts?.enabled === false || isHidden()) return;
    lastScanRunAt = Date.now();
    tagStructure();
    globalThis.xxDebotSidebarSync?.(root.hasAttribute('data-xxyy-debot-sidebar'), state.language, state.opts);
    syncUI();
  }

  function scheduleScan(delay = 140) {
    if (state.opts?.enabled === false) return;
    const now = Date.now();
    const minWait = delay <= 16 ? delay : Math.max(delay, lastScanRunAt ? Math.max(0, SCAN_THROTTLE_MS - (now - lastScanRunAt)) : delay);
    if (scanTimer) {
      if (minWait >= 140) return;
      clearTimeout(scanTimer);
    }
    scanTimer = setTimeout(() => {
      scanTimer = 0;
      if (!ready || state.opts?.enabled === false || isHidden()) return;
      if (typeof requestAnimationFrame === 'function') {
        if (scanRafId) return;
        scanRafId = requestAnimationFrame(() => {
          scanRafId = 0;
          runScanCycle();
        });
      } else {
        runScanCycle();
      }
    }, minWait);
  }

  const bodyObserver = new MutationObserver(() => {
    if (state.opts?.enabled === false) return;
    invalidateDarkPageCache();
    apply();
  });
  const rootAttrObserver = new MutationObserver(records => {
    if (state.opts?.enabled === false) return;
    const arr = Array.isArray(records) ? records : [];
    const onlySelfStyle = arr.length > 0 && arr.every(r => r?.attributeName === 'style')
      && typeof root.getAttribute === 'function'
      && (root.getAttribute('style') || '') === lastAppliedRootStyleAttr;
    if (onlySelfStyle) return;
    if (!arr.length || arr.some(r => r?.attributeName !== 'style')) {
      invalidateDarkPageCache();
    }
    apply();
  });
  const subtreeObserver = new MutationObserver(records => {
    if (state.opts?.enabled === false) return;
    if (location.href !== lastHref) {
      lastHref = location.href;
      invalidateStructureCaches(true);
      if (!isHidden()) scheduleScan(16);
      return;
    }
    if (isHidden()) return;
    if (!Array.isArray(records) || records.length === 0 || records.some(r => !isOwnMutRecord(r))) {
      invalidateStructureCaches(true);
      scheduleScan(root.hasAttribute('data-xxyy-debot-sidebar') && !document.querySelector('[data-xxdb-sb-dock]') ? 16 : 90);
    }
  });
  if (typeof globalThis.xxDebotPrefs?.isEnabled !== 'function' || globalThis.xxDebotPrefs.isEnabled() !== false) {
    connectObservers();
  }
  root.addEventListener?.('xxdb:spa-nav', () => {
    if (state.opts?.enabled === false) return;
    invalidateStructureCaches(true);
    scheduleScan(16);
  });

  document.addEventListener?.('pointerdown', e => {
    if (state.opts?.enabled === false) return;
    const path = e.composedPath?.() || [];
    if (quickNavPopHost && !path.includes(quickNavPopHost) && (!quickNavHost || !path.includes(quickNavHost))) {
      closeQuickNavPop();
    }
    if (!popoverOpen) return;
    if (
      (popoverHost && path.includes(popoverHost))
      || (triggerHost && path.includes(triggerHost))
      || (chartBarHost && path.includes(chartBarHost))
    ) return;
    closePopover();
  }, true);

  document.addEventListener?.('keydown', e => {
    if (state.opts?.enabled === false) return;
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
        globalThis.xxDebotPrefs?.mode(state.mode === 'native' ? 'xxyy' : 'native');
      } else {
        togglePopover(triggerHost);
      }
    }
  }, true);

  window.addEventListener?.('resize', () => {
    if (!ready || state.opts?.enabled === false) return;
    rejectedHeader = null;
    invalidateStructureCaches(true);
    chartParentPosCache = new WeakMap();
    if (popoverOpen) positionPopover(lastAnchor);
    if (quickNavPopHost) positionQuickNavPop(quickNavPopHost, quickNavPopAnchor);
    ensureTrigger();
    ensureQuickNav();
    ensureChartBar();
  });
  window.addEventListener?.('popstate', () => {
    if (state.opts?.enabled === false) return;
    lastHref = location.href;
    invalidateStructureCaches(true);
    scheduleScan(60);
  });
  window.addEventListener?.('hashchange', () => {
    if (state.opts?.enabled === false) return;
    lastHref = location.href;
    invalidateStructureCaches(true);
    scheduleScan(60);
  });
  window.addEventListener?.('xxdb:tok-metrics-updated', () => {
    if (ready && state.opts?.enabled !== false && !isHidden()) {
      syncHeaderToken24h();
      syncDeBotNativeSplitPanes({ useCache: true });
    }
  });
  window.addEventListener?.('storage', ev => {
    if (!ev || !ev.key || ev.key === HEADER_METRICS_CACHE_KEY) {
      if (ready && state.opts?.enabled !== false && !isHidden()) {
        syncHeaderToken24h();
        syncDeBotNativeSplitPanes({ useCache: true });
      }
    }
  });
  window.addEventListener?.('message', ev => {
    try {
      if (state.opts?.enabled === false) return;
      const expectedOrigin = typeof location !== 'undefined' ? location.origin : '';
      if (!expectedOrigin || expectedOrigin === 'null' || ev?.origin !== expectedOrigin) return;
      const d = ev?.data;
      if (!d || typeof d !== 'object' || d.__xxdbTap !== 1 || d.v !== 1 || d.status !== 200 || !d.body) return;
      const p = String(d.path || '');
      if (
        d.transport !== 'ws' && d.transport !== 'sse'
        && !p.startsWith('/api/dashboard/token/')
        && !p.startsWith('/api/market/token/info')
        && !p.startsWith('/api/dashboard/chain/')
        && !p.startsWith('/api/token/')
        && !p.startsWith('/api/self-select/token/')
      ) return;
      const pageTok = parseDeBotTokenPage();
      const isFeedMsg = d.transport === 'ws' || d.transport === 'sse' || p.startsWith('/api/dashboard/chain/') || p.startsWith('/api/self-select/token/');
      if (ingestDeBotHeaderTapPayload(d.body, pageTok?.chain || '', isFeedMsg ? '' : (pageTok?.addr || '')) && ready && !isHidden()) {
        if (pageTok) syncHeaderToken24h();
        syncDeBotNativeSplitPanes({ useCache: true });
      }
    } catch {}
  });
  function markActiveTerminalSite() {
    try {
      if (state.opts?.enabled !== false && !isHidden() && typeof chrome !== 'undefined' && chrome.storage?.local?.set) {
        chrome.storage.local.set({ active_terminal_site: 'debot', active_terminal_ts: Date.now() });
      }
    } catch {}
  }

  window.addEventListener?.('focus', markActiveTerminalSite);
  document.addEventListener?.('visibilitychange', () => {
    if (state.opts?.enabled === false) return;
    if (isHidden()) {
      stopChartPoll();
      if (scanTimer) {
        clearTimeout(scanTimer);
        scanTimer = 0;
      }
      if (scanRafId) {
        if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(scanRafId);
        scanRafId = 0;
      }
    } else if (ready) {
      markActiveTerminalSite();
      apply();
    }
  });
  window.addEventListener?.('pagehide', () => {
    clearAllTimers();
    disconnectObservers();
  });
  window.addEventListener?.('pageshow', () => {
    if (ready && state.opts?.enabled !== false && !isHidden()) apply();
  });
  forced.addEventListener?.('change', () => {
    if (ready && state.opts?.enabled !== false) apply();
  });

  globalThis.xxDebotSync = () => apply();

  globalThis.xxDebotPrefs?.watch((m, l, choices, options) => {
    const prevForceDark = Boolean(state.opts?.forceDark);
    state.mode = m;
    state.language = l;
    state.parts = choices;
    state.opts = options || { enabled: true, viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...globalThis.xxDebotPrefs.defaults };
    if (Boolean(state.opts?.forceDark) !== prevForceDark) invalidateDarkPageCache();
    ready = true;
    apply();
  });
})();
