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
  let cachedDarkThemeSig = '';
  let hasCachedDarkResult = false;
  let cachedDarkResult = false;
  let isExtensionDisabled = false;

  function invalidateDarkPageCache() {
    hasCachedDarkResult = false;
    cachedDarkThemeSig = '';
  }

  function getThemeAttrSig(rootEl, bodyEl) {
    if (!rootEl) return '';
    return [
      rootEl.className || '',
      rootEl.getAttribute?.('data-theme') || rootEl.dataset?.theme || '',
      rootEl.getAttribute?.('data-color-mode') || rootEl.dataset?.colorMode || '',
      rootEl.getAttribute?.('style') || '',
      bodyEl ? (bodyEl.className || '') : '',
      bodyEl ? (bodyEl.getAttribute?.('data-theme') || bodyEl.dataset?.theme || '') : '',
      bodyEl ? (bodyEl.getAttribute?.('data-color-mode') || bodyEl.dataset?.colorMode || '') : ''
    ].join('\u0001');
  }

  function isBasedBotDarkPage(forceDark = false) {
    if (forceDark) return true;
    if (typeof document === 'undefined') return false;
    const root = document.documentElement;
    if (!root) return false;
    const body = document.body;
    const sig = getThemeAttrSig(root, body);
    if (hasCachedDarkResult && cachedDarkThemeSig === sig) {
      return cachedDarkResult;
    }
    const cacheAndReturn = val => {
      cachedDarkThemeSig = sig;
      cachedDarkResult = Boolean(val);
      hasCachedDarkResult = true;
      return cachedDarkResult;
    };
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
      return cacheAndReturn(false);
    }
    if (root.classList?.contains('dark') || body?.classList?.contains('dark') || /dark|night|black|dusk|obsidian/.test(themeAttr)) {
      lastConfirmedDark = true;
      return cacheAndReturn(true);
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
          return cacheAndReturn(false);
        }
        if (/\bdark\b/i.test(scheme)) {
          lastConfirmedDark = true;
          return cacheAndReturn(true);
        }
        const probe = body || root;
        const rgb = parseRgbColor(csFn(probe).backgroundColor || '');
        if (rgb) {
          const luma = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
          if (luma < 128) {
            lastConfirmedDark = true;
            return cacheAndReturn(true);
          }
          lastConfirmedDark = false;
          return cacheAndReturn(false);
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
          return cacheAndReturn(varDark);
        }
      } catch {}
    }
    return cacheAndReturn(lastConfirmedDark);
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
  const NATIVE_PANE_COLOR_KEYS = Object.freeze(['bg', 'cardBg', 'textColor', 'mutedColor', 'trackTextColor', 'remarkColor', 'greenColor', 'redColor']);

  function cleanHexColor(raw, fallback = '') {
    if (typeof raw !== 'string') return fallback;
    const v = raw.trim();
    if (!v) return '';
    return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : fallback;
  }

  function clampTrackBoxPx(raw, fallback = DEFAULT_NATIVE_PANE.trackBoxPx) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return fallback;
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(120, Math.min(420, n));
  }

  function localCleanNativePane(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const fieldsSrc = src.trackFields && typeof src.trackFields === 'object' && !Array.isArray(src.trackFields) ? src.trackFields : {};
    const trackFields = {};
    for (const k of NATIVE_PANE_TRACK_FIELDS) {
      trackFields[k] = typeof fieldsSrc[k] === 'boolean' ? fieldsSrc[k] : DEFAULT_NATIVE_PANE.trackFields[k];
    }
    const rawW = typeof src.trackBoxWidth === 'string' ? src.trackBoxWidth.trim() : '';
    return {
      enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_NATIVE_PANE.enabled,
      bg: Object.hasOwn(src, 'bg') ? cleanHexColor(src.bg, DEFAULT_NATIVE_PANE.bg) : DEFAULT_NATIVE_PANE.bg,
      cardBg: Object.hasOwn(src, 'cardBg') ? cleanHexColor(src.cardBg, DEFAULT_NATIVE_PANE.cardBg) : DEFAULT_NATIVE_PANE.cardBg,
      textColor: Object.hasOwn(src, 'textColor') ? cleanHexColor(src.textColor, DEFAULT_NATIVE_PANE.textColor) : DEFAULT_NATIVE_PANE.textColor,
      mutedColor: Object.hasOwn(src, 'mutedColor') ? cleanHexColor(src.mutedColor, DEFAULT_NATIVE_PANE.mutedColor) : DEFAULT_NATIVE_PANE.mutedColor,
      trackTextColor: Object.hasOwn(src, 'trackTextColor') ? cleanHexColor(src.trackTextColor, DEFAULT_NATIVE_PANE.trackTextColor) : DEFAULT_NATIVE_PANE.trackTextColor,
      remarkColor: Object.hasOwn(src, 'remarkColor') ? cleanHexColor(src.remarkColor, DEFAULT_NATIVE_PANE.remarkColor) : DEFAULT_NATIVE_PANE.remarkColor,
      remarkBold: typeof src.remarkBold === 'boolean' ? src.remarkBold : DEFAULT_NATIVE_PANE.remarkBold,
      greenColor: Object.hasOwn(src, 'greenColor') ? cleanHexColor(src.greenColor, DEFAULT_NATIVE_PANE.greenColor) : DEFAULT_NATIVE_PANE.greenColor,
      greenBold: typeof src.greenBold === 'boolean' ? src.greenBold : DEFAULT_NATIVE_PANE.greenBold,
      redColor: Object.hasOwn(src, 'redColor') ? cleanHexColor(src.redColor, DEFAULT_NATIVE_PANE.redColor) : DEFAULT_NATIVE_PANE.redColor,
      show24h: typeof src.show24h === 'boolean' ? src.show24h : DEFAULT_NATIVE_PANE.show24h,
      trackBoxWidth: NATIVE_PANE_TRACK_WIDTHS.includes(rawW) ? rawW : DEFAULT_NATIVE_PANE.trackBoxWidth,
      trackBoxPx: clampTrackBoxPx(src.trackBoxPx, DEFAULT_NATIVE_PANE.trackBoxPx),
      trackFields,
      favPctTop: typeof src.favPctTop === 'boolean' ? src.favPctTop : DEFAULT_NATIVE_PANE.favPctTop,
      favPctBold: typeof src.favPctBold === 'boolean' ? src.favPctBold : DEFAULT_NATIVE_PANE.favPctBold,
      dividers: typeof src.dividers === 'boolean' ? src.dividers : DEFAULT_NATIVE_PANE.dividers,
      navDrawer: typeof src.navDrawer === 'boolean' ? src.navDrawer : DEFAULT_NATIVE_PANE.navDrawer
    };
  }

  function resolveCleanNativePaneHelper(raw) {
    const fn = globalThis.xxBasedbotPrefs?.cleanNativePane;
    return typeof fn === 'function' ? fn(raw) : localCleanNativePane(raw);
  }

  const HEADER_24H_CHAIN_IDS = Object.freeze({
    solana: ['-1', 'solana', 'sol', '501'],
    eth: ['1', 'eth', 'ethereum'],
    bsc: ['56', 'bsc', 'bnb'],
    unichain: ['130', 'unichain'],
    monad: ['143', 'monad'],
    xlayer: ['196', 'xlayer', 'okb'],
    stable: ['988', 'stable'],
    story: ['1514', 'story'],
    abstract: ['2741', 'abstract'],
    tempo: ['4217', 'tempo'],
    megaeth: ['4326', 'megaeth'],
    robinhood: ['4663', 'robinhood'],
    arc: ['5042', 'arc'],
    base: ['8453', 'base'],
    plasma: ['9745', 'plasma'],
    arbitrum: ['42161', 'arbitrum', 'arb'],
    avalanche: ['43114', 'avalanche', 'avax'],
    ink: ['57073', 'ink'],
    elysium: ['99901', 'elysium'],
    hyperevm: ['645749', 'hyperevm', 'hype', '999']
  });

  const HEADER_24H_ID_TO_SLUG = Object.freeze({
    '-1': 'solana', '501': 'solana', '1': 'eth', '56': 'bsc', '130': 'unichain',
    '143': 'monad', '196': 'xlayer', '988': 'stable', '1514': 'story', '2741': 'abstract',
    '4217': 'tempo', '4326': 'megaeth', '4663': 'robinhood', '5042': 'arc', '8453': 'base',
    '9745': 'plasma', '42161': 'arbitrum', '43114': 'avalanche', '57073': 'ink',
    '99901': 'elysium', '645749': 'hyperevm', '999': 'hyperevm'
  });

  function normalizeHeaderChainKey(raw = '') {
    const s = String(raw || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return '';
    if (HEADER_24H_ID_TO_SLUG[s]) return HEADER_24H_ID_TO_SLUG[s];
    const eip = s.match(/^eip155:(-?\d+)$/);
    if (eip && HEADER_24H_ID_TO_SLUG[eip[1]]) return HEADER_24H_ID_TO_SLUG[eip[1]];
    if (s === 'sol' || s === 'solana') return 'solana';
    if (s === 'ethereum' || s === 'eth') return 'eth';
    if (s === 'bnb' || s === 'bnbchain' || s === 'bsc') return 'bsc';
    if (s === 'arb' || s === 'arbitrum') return 'arbitrum';
    if (s === 'avax' || s === 'avalanche') return 'avalanche';
    if (s === 'hype' || s === 'hyperevm') return 'hyperevm';
    if (s === 'rbh' || s === 'robinhood') return 'robinhood';
    if (s === 'uni' || s === 'unichain') return 'unichain';
    if (s === 'abs' || s === 'abstract') return 'abstract';
    if (s === 'ely' || s === 'lava' || s === 'elysium') return 'elysium';
    if (s === 'okb' || s === 'x_layer' || s === 'x-layer' || s === 'xlayer') return 'xlayer';
    return s;
  }

  function parseHeader24hPctSpec(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return null;
    if (typeof raw === 'object') {
      const inner = raw.percent ?? raw.pct ?? raw.value ?? raw.change ?? raw['24h'];
      if (inner !== undefined && inner !== null && typeof inner !== 'object') return parseHeader24hPctSpec(inner);
      return null;
    }
    let num;
    if (typeof raw === 'number') {
      num = raw;
    } else {
      const s = String(raw).trim();
      if (!s || /^(?:--|—|-|null|undefined|nan|infinity)$/i.test(s)) return null;
      num = Number((s.endsWith('%') ? s.slice(0, -1).trim() : s).replace(/,/g, ''));
    }
    if (!Number.isFinite(num)) return null;
    const text = num === 0
      ? '0.00%'
      : ((num > 0 ? '+' : '-') + (Math.abs(num) >= 1000 ? Math.round(Math.abs(num)) : (Math.abs(num) >= 100 ? Math.abs(num).toFixed(1) : Math.abs(num).toFixed(2))) + '%');
    return { num, text, dir: num > 0 ? 'up' : (num < 0 ? 'down' : 'flat'), down: num < 0 };
  }

  function extractHeader24hPctFromObj(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const sources = [obj];
    for (const sub of ['token', 'baseToken', 'base_token', 'tokenInfo', 'token_info', 'pair', 'stats', 'metrics', 'market', 'marketData', 'summary']) {
      if (obj[sub] && typeof obj[sub] === 'object' && !Array.isArray(obj[sub])) sources.push(obj[sub]);
    }
    if (Array.isArray(obj.pools) && obj.pools[0] && typeof obj.pools[0] === 'object') {
      sources.push(obj.pools[0]);
      if (obj.pools[0].stats && typeof obj.pools[0].stats === 'object') sources.push(obj.pools[0].stats);
    }
    for (const s of sources) {
      for (const k of [
        'pct24hNum', 'pct24h', 'price_change_24h', 'priceChange24h', 'priceChange24H',
        'price_change_percent_24h', 'priceChangePercent24h', 'price_change_percentage_24h',
        'percent_24h', 'pct_24h', 'change24h', 'change_24h', 'change24H', 'h24', 'chg24h',
        'change_pct_24h', 'price_24h_change', 'price_change_24h_percent', 'changePercent24h',
        'pctChange24h', 'dailyChange', '24h', 'price_change', 'priceChange'
      ]) {
        if (s[k] !== undefined && s[k] !== null && s[k] !== '') {
          const spec = parseHeader24hPctSpec(s[k]);
          if (spec) return spec;
        }
      }
      const p24 = Number(s.price_24h ?? s.price24h);
      const curP = Number(s.price_usd ?? s.priceUsd ?? s.uprice ?? s.price ?? s.current_price_usd);
      if (Number.isFinite(p24) && p24 > 0 && Number.isFinite(curP) && curP > 0) {
        const spec = parseHeader24hPctSpec(((curP - p24) / p24) * 100);
        if (spec) return spec;
      }
    }
    return null;
  }

  const header24hMemMap = new Map();
  const header24hSymbolMap = new Map();
  const header24hFetchCooldown = new Map();
  const header24hFetchInFlight = new Set();

  let header24hMemUpdateSeq = 0;

  function normNpSymbolKey(raw) {
    const s = String(raw || '').replace(/^\$/, '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (!s || s.length > 24) return '';
    if (!/[A-Z\u4e00-\u9fff]/i.test(s)) return '';
    if (/^\d+(?:\.\d+)?$/.test(s)) return '';
    return s;
  }

  function rememberHeader24hSpec(chain, addr, spec, persistLs = true, symbol = '') {
    const rawAddr = String(addr || '').trim();
    if (!rawAddr || !spec) return false;
    const normChain = normalizeHeaderChainKey(chain);
    const normAddr = /^0x/i.test(rawAddr) ? rawAddr.toLowerCase() : rawAddr;
    const key = (normChain || '*') + ':' + normAddr;
    const now = Date.now();
    const prev = header24hMemMap.get(key);
    header24hMemMap.set(key, { ...spec, ts: now });
    header24hMemMap.set('*:' + normAddr, { ...spec, ts: now });
    const symKey = normNpSymbolKey(symbol);
    if (symKey) {
      if (normChain) header24hSymbolMap.set(normChain + ':' + symKey, { ...spec, ts: now });
      header24hSymbolMap.set('*:' + symKey, { ...spec, ts: now });
    }
    const changed = !prev || prev.text !== spec.text || prev.num !== spec.num;
    if (changed) header24hMemUpdateSeq++;
    if (persistLs && typeof localStorage !== 'undefined') {
      try {
        let mMap = JSON.parse(localStorage.getItem('xxyy_basedbot_metrics') || '{}');
        if (!mMap || typeof mMap !== 'object' || Array.isArray(mMap)) mMap = {};
        const cur = mMap[key];
        if (!cur || cur.pct24h !== spec.text || cur.pct24hNum !== spec.num || (symKey && !cur.symbol)) {
          mMap[key] = { pct24h: spec.text, pct24hNum: spec.num, ...(symKey ? { symbol: symKey } : {}), ts: now };
          const entries = Object.entries(mMap);
          if (entries.length > 200) {
            entries.sort((a, b) => (Number(b[1]?.ts) || 0) - (Number(a[1]?.ts) || 0));
            mMap = Object.fromEntries(entries.slice(0, 200));
          }
          localStorage.setItem('xxyy_basedbot_metrics', JSON.stringify(mMap));
        }
      } catch {}
    }
    return changed;
  }

  function ingestHeader24hPayload(body, chainHint = '', targetAddr = '') {
    if (!body || typeof body !== 'object') return false;
    let matched = false;
    const normTarget = targetAddr ? (/^0x/i.test(targetAddr) ? targetAddr.toLowerCase() : targetAddr) : '';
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
      const addr = String(
        node.tokenAddress || node.token_address || node.baseAddress || node.base_address
        || node.baseMint || node.base_mint || node.mint || node.ca || node.address || node.addr
        || node.token?.address || node.baseToken?.address || ''
      ).trim();
      if (addr) {
        const normA = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
        const spec = extractHeader24hPctFromObj(node);
        if (spec) {
          const ch = normalizeHeaderChainKey(node.chain || node.chainSlug || node.chain_slug || node.chainId || node.chain_id || chainHint);
          const sym = String(node.symbol || node.ticker || node.token?.symbol || node.baseToken?.symbol || '').trim();
          rememberHeader24hSpec(ch, addr, spec, !normTarget || normA === normTarget, sym);
          if (!normTarget || normA === normTarget) matched = true;
        }
      }
      for (const k of ['data', 'tokens', 'token', 'list', 'items', 'rows', 'records', 'batch', 'args', 'payload', 'result']) {
        if (node[k] && typeof node[k] === 'object') stack.push(node[k]);
      }
      if (!addr && body === node) {
        for (const [k, v] of Object.entries(node)) {
          if (v && typeof v === 'object' && !Array.isArray(v) && k.length >= 16) {
            const spec = extractHeader24hPctFromObj(v);
            if (spec) {
              const ch = normalizeHeaderChainKey(v.chain || v.chainId || chainHint);
              const sym = String(v.symbol || v.ticker || v.token?.symbol || '').trim();
              rememberHeader24hSpec(ch, k, spec, !normTarget || k.toLowerCase() === normTarget.toLowerCase(), sym);
              const normK = /^0x/i.test(k) ? k.toLowerCase() : k;
              if (!normTarget || normK === normTarget) matched = true;
            }
          }
        }
      }
    }
    return matched;
  }

  function readToken24hPctSpec(chain, addr) {
    const rawAddr = String(addr || '').trim();
    if (!rawAddr) return null;
    const normChain = normalizeHeaderChainKey(chain);
    const normAddr = /^0x/i.test(rawAddr) ? rawAddr.toLowerCase() : rawAddr;
    try {
      const fromSidebar = globalThis.xxBasedbotSidebarHelpers?.getToken24hPct?.(normChain, rawAddr);
      if (fromSidebar && (Number.isFinite(fromSidebar.num) || fromSidebar.pct)) {
        const spec = parseHeader24hPctSpec(fromSidebar.num ?? fromSidebar.pct);
        if (spec) return spec;
      }
    } catch {}
    let bestSpec = null;
    let bestTs = -1;
    const memHit = (normChain ? header24hMemMap.get(normChain + ':' + normAddr) : null) || header24hMemMap.get('*:' + normAddr) || null;
    if (memHit && Number.isFinite(memHit.num)) {
      bestSpec = { num: memHit.num, text: memHit.text, dir: memHit.dir, down: memHit.down };
      bestTs = Number(memHit.ts) || 0;
    }
    if (typeof localStorage !== 'undefined') {
      try {
        const mMap = JSON.parse(localStorage.getItem('xxyy_basedbot_metrics') || '{}');
        if (mMap && typeof mMap === 'object') {
          const entry = (normChain ? mMap[normChain + ':' + normAddr] : null) || mMap['*:' + normAddr] || null;
          if (entry) {
            const spec = parseHeader24hPctSpec(entry.pct24hNum ?? entry.pct24h);
            const eTs = Number(entry.ts) || 0;
            if (spec && (!bestSpec || eTs >= bestTs)) {
              bestSpec = spec;
              bestTs = eTs;
            }
          }
        }
      } catch {}
      const addrCands = /^0x/i.test(rawAddr) ? [...new Set([rawAddr, rawAddr.toLowerCase()])] : [rawAddr];
      const cidList = [...new Set([...(HEADER_24H_CHAIN_IDS[normChain] || []), normChain].filter(Boolean))];
      let hitSnap = false;
      for (const cid of cidList) {
        for (const aCand of addrCands) {
          try {
            const parsed = JSON.parse(localStorage.getItem(`tsnap:v1:${cid}:${aCand}`) || 'null');
            const snap = parsed?.d || parsed?.data || (parsed && typeof parsed === 'object' ? parsed : null);
            if (snap && typeof snap === 'object') {
              const spec = extractHeader24hPctFromObj(snap);
              const sTs = Number(parsed?.ts ?? snap.ts) || 0;
              if (spec && (!bestSpec || sTs > bestTs)) {
                bestSpec = spec;
                bestTs = sTs;
                hitSnap = true;
              }
            }
          } catch {}
        }
      }
      if (!hitSnap && typeof localStorage.length === 'number' && typeof localStorage.key === 'function') {
        const tailLower = ':' + normAddr.toLowerCase();
        for (let i = 0; i < localStorage.length && i < 600; i++) {
          const lk = localStorage.key(i);
          if (!lk || !lk.startsWith('tsnap:v1:')) continue;
          if (!lk.toLowerCase().endsWith(tailLower)) continue;
          try {
            const parsed = JSON.parse(localStorage.getItem(lk) || 'null');
            const snap = parsed?.d || parsed?.data || (parsed && typeof parsed === 'object' ? parsed : null);
            if (snap && typeof snap === 'object') {
              const spec = extractHeader24hPctFromObj(snap);
              const sTs = Number(parsed?.ts ?? snap.ts) || 0;
              if (spec && (!bestSpec || sTs > bestTs)) {
                bestSpec = spec;
                bestTs = sTs;
              }
            }
          } catch {}
        }
      }
    }
    return bestSpec;
  }

  function readToken24hPctSpecBySymbol(symbol, chainHint = '') {
    const symKey = normNpSymbolKey(symbol);
    if (!symKey) return null;
    const normChain = normalizeHeaderChainKey(chainHint || '');
    const memHit = (normChain ? header24hSymbolMap.get(normChain + ':' + symKey) : null) || header24hSymbolMap.get('*:' + symKey) || null;
    if (memHit && Number.isFinite(memHit.num)) {
      return { num: memHit.num, text: memHit.text, dir: memHit.dir, down: memHit.down };
    }
    try {
      const sb = globalThis.xxBasedbotSidebarHelpers;
      if (sb && typeof sb.getCache === 'function') {
        const chains = [...new Set([normChain, sb.getActiveChain?.() || '', 'all', 'solana', 'eth', 'bsc', 'base'].filter(Boolean))];
        const scopes = ['trending', 'fav', 'track', 'monitor', 'recent'];
        for (const ch of chains) {
          for (const sc of scopes) {
            const arr = sb.getCache(ch, sc);
            if (!Array.isArray(arr)) continue;
            for (const it of arr) {
              if (!it || typeof it !== 'object') continue;
              const itSym = normNpSymbolKey(it.symbol || it.title || '');
              if (itSym !== symKey) continue;
              const itCh = normalizeHeaderChainKey(it.chain || '');
              if (normChain && itCh && itCh !== normChain) continue;
              if (it.addr && typeof sb.getToken24hPct === 'function') {
                const sbSpec = sb.getToken24hPct(itCh || normChain, it.addr);
                if (sbSpec && (Number.isFinite(sbSpec.num) || sbSpec.pct)) {
                  const spec = parseHeader24hPctSpec(sbSpec.num ?? sbSpec.pct);
                  if (spec) return spec;
                }
              }
              const rawPct = it.pct24hNum ?? it.pct24h ?? (it.kind !== 'track' ? it.pct : null);
              const spec = parseHeader24hPctSpec(rawPct);
              if (spec) return spec;
            }
          }
        }
      }
    } catch {}
    if (typeof localStorage !== 'undefined') {
      try {
        const mMap = JSON.parse(localStorage.getItem('xxyy_basedbot_metrics') || '{}');
        if (mMap && typeof mMap === 'object') {
          let bestSpec = null;
          let bestTs = -1;
          for (const [k, entry] of Object.entries(mMap)) {
            if (!entry || typeof entry !== 'object') continue;
            const eSym = normNpSymbolKey(entry.symbol || '');
            if (eSym !== symKey) continue;
            const kCh = normalizeHeaderChainKey(k.split(':')[0] || '');
            if (normChain && kCh && kCh !== '*' && kCh !== normChain) continue;
            const spec = parseHeader24hPctSpec(entry.pct24hNum ?? entry.pct24h);
            const eTs = Number(entry.ts) || 0;
            if (spec && (!bestSpec || eTs >= bestTs)) {
              bestSpec = spec;
              bestTs = eTs;
            }
          }
          if (bestSpec) return bestSpec;
        }
      } catch {}
      if (typeof localStorage.length === 'number' && typeof localStorage.key === 'function') {
        for (let i = 0; i < localStorage.length && i < 600; i++) {
          const lk = localStorage.key(i);
          if (!lk || !lk.startsWith('tsnap:v1:')) continue;
          try {
            const parsed = JSON.parse(localStorage.getItem(lk) || 'null');
            const snap = parsed?.d || parsed?.data || (parsed && typeof parsed === 'object' ? parsed : null);
            if (!snap || typeof snap !== 'object') continue;
            const sSym = normNpSymbolKey(snap.symbol || snap.ticker || '');
            if (sSym !== symKey) continue;
            const spec = extractHeader24hPctFromObj(snap);
            if (spec) return spec;
          } catch {}
        }
      }
    }
    return null;
  }

  function setElAttrDiff(el, k, v) {
    if (!el) return;
    if (v == null || v === '') {
      if (el.hasAttribute?.(k)) el.removeAttribute(k);
    } else if (el.getAttribute?.(k) !== v) {
      el.setAttribute?.(k, v);
    }
  }

  function setElStyleProp(el, prop, val) {
    if (!el?.style) return;
    if (val) {
      if (typeof el.style.getPropertyValue !== 'function' || el.style.getPropertyValue(prop) !== val) {
        el.style.setProperty?.(prop, val);
      }
    } else {
      const cur = typeof el.style.getPropertyValue === 'function' ? el.style.getPropertyValue(prop) : (el.style[prop] || '');
      if (cur) {
        if (typeof el.style.removeProperty === 'function') el.style.removeProperty(prop);
        else delete el.style[prop];
      }
    }
  }

  function resolveNpTrackWidthVal(np) {
    if (np.trackBoxWidth === 'compact') return '168px';
    if (np.trackBoxWidth === 'normal') return '220px';
    if (np.trackBoxWidth === 'wide') return '280px';
    if (np.trackBoxWidth === 'custom') return `${clampTrackBoxPx(np.trackBoxPx)}px`;
    return '';
  }

  let lastAppliedNpCtx = { np: DEFAULT_NATIVE_PANE, active: true, lang: 'zh' };

  function applyNativePaneStyles(npOpt, activeOpt, langOpt) {
    const docRoot = typeof document !== 'undefined' ? document.documentElement : null;
    if (!docRoot) return lastAppliedNpCtx;
    const np = resolveCleanNativePaneHelper(npOpt);
    const active = activeOpt === undefined ? (np.enabled !== false) : Boolean(activeOpt && np.enabled !== false);
    const lang = langOpt === 'en' ? 'en' : 'zh';
    lastAppliedNpCtx = { np, active, lang };

    setElAttrDiff(docRoot, 'data-xxyy-basedbot-native-pane', active ? 'on' : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-dividers', active ? (np.dividers ? 'on' : 'off') : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-pct-top', active ? (np.favPctTop ? 'on' : 'off') : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-pct-bold', active ? (np.favPctBold ? 'on' : 'off') : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-green-bold', active ? (np.greenBold ? 'on' : 'off') : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-remark-bold', active ? (np.remarkBold ? 'on' : 'off') : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-show-24h', active ? (np.show24h ? 'on' : 'off') : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-nav-drawer', active ? (np.navDrawer ? 'on' : 'off') : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-track-w', active ? np.trackBoxWidth : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-hide-pct24h', active && np.trackFields?.pct24h === false ? 'on' : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-hide-mc', active && np.trackFields?.mc === false ? 'on' : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-hide-amt', active && np.trackFields?.amount === false ? 'on' : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-hide-time', active && np.trackFields?.time === false ? 'on' : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-hide-wallet', active && np.trackFields?.wallet === false ? 'on' : null);
    setElAttrDiff(docRoot, 'data-xxbb-np-hide-quickbuy', active && np.trackFields?.quickBuy === false ? 'on' : null);

    setElStyleProp(docRoot, '--xxbb-np-bg', active ? np.bg : '');
    setElStyleProp(docRoot, '--xxbb-np-card-bg', active ? np.cardBg : '');
    setElStyleProp(docRoot, '--xxbb-np-text', active ? np.textColor : '');
    setElStyleProp(docRoot, '--xxbb-np-muted', active ? np.mutedColor : '');
    setElStyleProp(docRoot, '--xxbb-np-track-text', active ? np.trackTextColor : '');
    setElStyleProp(docRoot, '--xxbb-np-remark-color', active ? np.remarkColor : '');
    setElStyleProp(docRoot, '--xxbb-np-green', active ? np.greenColor : '');
    setElStyleProp(docRoot, '--xxbb-np-red', active ? np.redColor : '');
    setElStyleProp(docRoot, '--xxbb-np-divider', active && np.dividers ? 'rgba(255, 255, 255, 0.08)' : '');
    setElStyleProp(docRoot, '--xxbb-np-track-box-w', active ? resolveNpTrackWidthVal(np) : '');
    return lastAppliedNpCtx;
  }

  const NP_EXCLUDE_ANCESTOR_SEL = '[data-xxbb-sb-dock], [data-xxbb-sb], [data-xxbb-dashboard], [data-xxbb-trade-pane], header, .footer-bar, [role="dialog"], [aria-modal="true"], [data-xxbb-quicknav], [data-xxbb-quicknav-pop], [data-xxyy-basedbot-ui], [data-xxyy-basedbot-trigger]';
  const NP_OUTER_BOUNDARY_SEL = 'iframe[id^="tradingview_"], iframe[title="Financial Chart"], [data-xxbb-sb-dock], [data-xxbb-sb], [data-xxbb-dashboard], [data-xxbb-trade-pane], header, .footer-bar';
  const NP_TAB_INFO_MAP = [
    ['fav', 'fav', /^(?:自选|watchlist|watch|favorites?)$/i],
    ['fav', 'watching', /^(?:关注|watching)$/i],
    ['trending', 'top', /^(?:热门|hot|top)$/i],
    ['trending', 'trending', /^(?:趋势|trending)$/i],
    ['trending', 'most-viewed', /^(?:最多浏览|most\s*viewed)$/i],
    ['trending', 'surge', /^(?:飙升|surge)$/i],
    ['trending', 'dexscreener', /^(?:dexpaid|dexscreener)$/i],
    ['trending', 'new', /^(?:新创建|new\s*pairs?|new)$/i],
    ['trending', 'migrating', /^(?:即将打满|final\s*stretch|migrating)$/i],
    ['trending', 'migrated', /^(?:已开盘|migrated)$/i],
    ['trending', 'monitor', /^(?:监控|monitor)$/i],
    ['holdings', 'holdings', /^(?:持仓|持有|holdings?|positions?)$/i],
    ['track', 'track', /^(?:追踪|track|tracker)$/i],
    ['track', 'live-trades', /^(?:实时交易|live\s*trades?)$/i],
    ['track', 'wallet', /^(?:钱包|钱包追踪器?|wallet(?:\s*tracker)?)$/i]
  ];
  const NP_TAB_ID_MAP = Object.freeze({
    top: ['trending', 'top'],
    trending: ['trending', 'trending'],
    'most-viewed': ['trending', 'most-viewed'],
    surge: ['trending', 'surge'],
    dexscreener: ['trending', 'dexscreener'],
    dexpaid: ['trending', 'dexscreener'],
    watching: ['fav', 'watching'],
    watch: ['fav', 'fav'],
    watchlist: ['fav', 'fav'],
    fav: ['fav', 'fav'],
    holdings: ['holdings', 'holdings'],
    positions: ['holdings', 'holdings'],
    track: ['track', 'track'],
    tracker: ['track', 'track'],
    'live-trades': ['track', 'live-trades'],
    wallet: ['track', 'wallet'],
    'wallet-tracker': ['track', 'wallet'],
    monitor: ['trending', 'monitor'],
    new: ['trending', 'new'],
    migrating: ['trending', 'migrating'],
    migrated: ['trending', 'migrated']
  });
  const npDrawerOpenMap = new WeakMap();
  let lastMatchedNpCount = 0;

  function isNpElVisible(el) {
    if (!el || el.nodeType !== 1 || el.hidden) return false;
    if (el.style?.display === 'none' || el.style?.visibility === 'hidden') return false;
    if (typeof getComputedStyle === 'function') {
      try {
        const cs = getComputedStyle(el);
        if (cs?.display === 'none' || cs?.visibility === 'hidden') return false;
      } catch {}
    }
    if (typeof el.getClientRects === 'function') {
      try {
        if (el.getClientRects().length === 0) return false;
      } catch {}
    }
    return true;
  }

  function hasOverflowXAutoClass(el) {
    if (!el) return false;
    const cls = typeof el.className === 'string' ? el.className : (el.getAttribute?.('class') || '');
    return /\boverflow-x-(?:auto|scroll)\b/.test(cls);
  }

  function matchNpTabInfo(text, el = null) {
    const tabId = String(el?.getAttribute?.('data-tab-id') || el?.getAttribute?.('data-stack-section') || '').trim().toLowerCase();
    if (tabId && Object.hasOwn(NP_TAB_ID_MAP, tabId)) {
      const [key, rawKey] = NP_TAB_ID_MAP[tabId];
      return { key, rawKey };
    }
    const s = String(text || '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\s*(?:[\(\[（]\d+[\)\]）]|\s+\d+)\s*$/, '')
      .trim();
    if (!s || s.length > 28) return null;
    for (const [key, rawKey, re] of NP_TAB_INFO_MAP) {
      if (re.test(s)) return { key, rawKey };
    }
    return null;
  }

  function isClickableDivOrSpanTab(el, container) {
    if (!el || (el.tagName !== 'DIV' && el.tagName !== 'SPAN')) return false;
    if (el.querySelector?.('button, [role="tab"], a, input, table')) return false;
    if ((el.children?.length || 0) > 2) return false;
    const cls = typeof el.className === 'string' ? el.className : (el.getAttribute?.('class') || '');
    const cCls = typeof container?.className === 'string' ? container.className : (container?.getAttribute?.('class') || '');
    if (
      el.getAttribute?.('role') === 'button'
      || el.hasAttribute?.('tabindex')
      || typeof el.onclick === 'function'
      || el.hasAttribute?.('data-tab-id')
      || el.hasAttribute?.('data-stack-section')
      || el.hasAttribute?.('data-state')
      || el.hasAttribute?.('data-active')
      || /\bcursor-pointer\b/i.test(cls)
      || container?.getAttribute?.('role') === 'tablist'
    ) return true;
    if (typeof getComputedStyle === 'function') {
      try {
        if (getComputedStyle(el)?.cursor === 'pointer') return true;
      } catch {}
    }
    return (/\b(?:flex|inline-flex)\b/.test(cCls) && !/\bflex-col\b/.test(cCls) && (container?.children?.length || 0) <= 10);
  }

  function getNpTabButtonsInGroup(container) {
    const out = [];
    const seen = new Set();
    if (!container || container.querySelector?.('a[href*="/token/"]')) return out;
    const r = container.getBoundingClientRect?.();
    if (r && Number(r.height) > 72) return out;
    for (const child of container.children || []) {
      if (!child || child.nodeType !== 1) continue;
      if (child.matches?.('button, [role="tab"], a, [data-tab-id], [data-stack-section]')) {
        const info = matchNpTabInfo(child.textContent, child);
        if (info && !seen.has(child)) {
          seen.add(child);
          out.push({ el: child, key: info.key, rawKey: info.rawKey });
        }
      } else if ((child.children?.length || 0) <= 2) {
        const btn = child.querySelector?.('button, [role="tab"], a, [data-tab-id], [data-stack-section]');
        if (btn) {
          const info = matchNpTabInfo(btn.textContent, btn);
          if (info && !seen.has(btn)) {
            seen.add(btn);
            out.push({ el: btn, key: info.key, rawKey: info.rawKey });
          }
        } else if (isClickableDivOrSpanTab(child, container)) {
          const info = matchNpTabInfo(child.textContent, child);
          if (info && !seen.has(child)) {
            seen.add(child);
            out.push({ el: child, key: info.key, rawKey: info.rawKey });
          }
        }
      }
    }
    return out;
  }

  function isNpPlusButton(el, tabEls = []) {
    if (!el || el.nodeType !== 1 || !el.matches?.('button, [role="button"]')) return false;
    if (el.hasAttribute?.('data-xxbb-np-drawer-toggle')) return false;
    if (tabEls.some(t => t === el || el.contains?.(t))) return false;
    const txt = String(el.textContent || '').replace(/\s+/g, '').trim();
    if (txt === '+') return true;
    const meta = [
      el.getAttribute?.('aria-label') || '',
      el.getAttribute?.('title') || '',
      el.getAttribute?.('data-testid') || ''
    ].join(' ');
    if (/\b(?:add|plus|new|create)\b|添加|新增|\+/i.test(meta)) return true;
    if (!txt && el.querySelector?.('svg')) {
      const svg = el.querySelector('svg');
      const sCls = typeof svg.className === 'string' ? svg.className : (svg.getAttribute?.('class') || '');
      const sHtml = String(svg.innerHTML || '');
      if (/plus/i.test(sCls) || /M12\s*5v14|M5\s*12h14/i.test(sHtml)) return true;
      if (tabEls.length > 0) return true;
    }
    return false;
  }

  function scoreNpTabActive(btn) {
    if (!btn) return 0;
    let score = 0;
    const ariaSel = btn.getAttribute?.('aria-selected');
    const dataState = btn.getAttribute?.('data-state');
    const ariaCur = btn.getAttribute?.('aria-current');
    const dataActive = btn.getAttribute?.('data-active');
    if (ariaSel === 'true' || dataState === 'active' || ariaCur === 'page' || ariaCur === 'true' || dataActive === 'true') {
      score += 100;
    }
    const cls = typeof btn.className === 'string' ? btn.className : (btn.getAttribute?.('class') || '');
    const isMutedCls = /\b(?:text-muted|text-gray-|text-zinc-400|text-zinc-500)\b|text-\[var\(--muted-foreground\)\]/i.test(cls);
    if (!isMutedCls && /text-\[var\(--foreground\)\]/i.test(cls)) score += 25;
    if (/\b(?:text-foreground|text-white|bg-secondary|bg-accent|border-b-2|font-semibold|font-bold|active)\b/i.test(cls)) {
      score += 20;
    }
    if (/\b(?:border-primary|border-white|border-foreground)\b/i.test(cls)) score += 15;
    if (!isMutedCls) score += 4;
    if (btn.querySelector?.('.bg-primary, .bg-white, [data-active="true"]')) score += 20;
    for (const ind of btn.querySelectorAll?.('span, div') || []) {
      const iCls = typeof ind.className === 'string' ? ind.className : (ind.getAttribute?.('class') || '');
      if ((/h-\[2px\]|h-0\.5/i.test(iCls) && /bg-\[var\(--foreground\)\]|bg-primary|bg-white/i.test(iCls))
        || (/bg-\[var\(--foreground\)\]/i.test(iCls) && /bottom-0|inset-x/i.test(iCls))) {
        score += 35;
        break;
      }
    }
    return score;
  }

  function isNpListBodyCandidate(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.hasAttribute?.('data-xxbb-np-row') || el.hasAttribute?.('data-xxbb-np-tabbar') || el.hasAttribute?.('data-xxbb-np-toolbar') || el.hasAttribute?.('data-xxbb-np-header')) return false;
    if (el.querySelector?.('a[href*="/token/"], [role="list"], [role="listitem"], [data-index], table')) return true;
    const cls = typeof el.className === 'string' ? el.className : (el.getAttribute?.('class') || '');
    const r = el.getBoundingClientRect?.();
    if (!/\b(?:overflow-y-auto|overflow-auto)\b/.test(cls) && (!r || Number(r.height) <= 145) && el.querySelector?.('button, input, select, [role="combobox"], [role="switch"], [role="button"]')) {
      return false;
    }
    if (/\b(?:overflow-y-auto|overflow-auto|flex-1)\b/.test(cls) && !el.querySelector?.('input, select')) return true;
    if (r && Number(r.height) > 145) return true;
    return false;
  }

  function isNpToolbarRowCandidate(el, tabBar, headerEl = null) {
    if (!el || el.nodeType !== 1 || el === tabBar || el === headerEl) return false;
    if (el.hasAttribute?.('data-xxbb-np-drawer-toggle') || el.hasAttribute?.('data-xxbb-np-24h')) return false;
    if (el.matches?.('a, [data-xxbb-np-row="true"], [role="list"], [role="listitem"], [data-index], table, tr')) return false;
    if (el.querySelector?.('[data-panel-grip], [data-tab-id], [role="tablist"]')) return false;
    if (el.querySelector?.('a[href*="/token/"], [data-xxbb-np-row="true"], [role="list"], [role="listitem"], [data-index], table')) return false;
    const cls = typeof el.className === 'string' ? el.className : (el.getAttribute?.('class') || '');
    if (/\b(?:overflow-y-auto|overflow-auto)\b/.test(cls)) return false;
    const r = el.getBoundingClientRect?.();
    if (r && Number(r.height) > 145) return false;
    if (/\bflex-1\b/.test(cls) && !/\bflex-none\b|\bshrink-0\b/.test(cls) && (!r || Number(r.height) === 0 || Number(r.height) > 145)) return false;
    if (el.querySelector?.('button, input, select, svg, [role="combobox"], [role="switch"], [role="button"]')) return true;
    const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
    return txt.length > 0 && txt.length <= 120 && /\b(?:P1|P2|P3|13|\d+)\b|⚡/.test(txt);
  }

  function isNpScrollOrListContainer(el) {
    if (!el || el.nodeType !== 1) return false;
    const cls = typeof el.className === 'string' ? el.className : (el.getAttribute?.('class') || '');
    if (/\b(?:overflow-y-auto|overflow-auto)\b/.test(cls)) return true;
    for (const ch of el.children || []) {
      if (ch.matches?.('a[href*="/token/"], [role="listitem"], [data-index], tr')) return true;
    }
    return false;
  }

  function collectNpToolbars(pane, startRefEl, tabBar, headerEl = null) {
    const toolbars = [];
    const seen = new Set();
    const pushTb = el => {
      if (!el || seen.has(el)) return;
      seen.add(el);
      toolbars.push(el);
    };
    const descendForToolbars = (node, depth) => {
      if (!node || depth > 2 || toolbars.length >= 2 || isNpScrollOrListContainer(node)) return;
      for (const ch of node.children || []) {
        if (toolbars.length >= 2) break;
        if (!ch || ch.nodeType !== 1 || ch === tabBar || ch === headerEl) continue;
        if (tabBar && ch.contains?.(tabBar)) continue;
        if (headerEl && ch.contains?.(headerEl)) continue;
        if (isNpToolbarRowCandidate(ch, tabBar, headerEl)) {
          pushTb(ch);
          continue;
        }
        if (isNpScrollOrListContainer(ch)) break;
        if (depth < 1 && !ch.matches?.('a, table, [role="list"], [data-index]') && (ch.children?.length || 0) > 0) {
          descendForToolbars(ch, depth + 1);
          if (toolbars.length > 0) continue;
        }
        if (isNpListBodyCandidate(ch)) break;
      }
    };
    let cursor = startRefEl || tabBar || headerEl;
    while (cursor && cursor !== pane && toolbars.length < 2) {
      let sib = cursor.nextElementSibling;
      while (sib && toolbars.length < 2) {
        if (sib === tabBar || sib === headerEl || (tabBar && sib.contains?.(tabBar)) || (headerEl && sib.contains?.(headerEl))) {
          sib = sib.nextElementSibling;
          continue;
        }
        if (isNpToolbarRowCandidate(sib, tabBar, headerEl)) {
          pushTb(sib);
        } else if (isNpScrollOrListContainer(sib)) {
          break;
        } else if (sib.children?.length && !sib.matches?.('a, table')) {
          const before = toolbars.length;
          descendForToolbars(sib, 0);
          if (toolbars.length === before || isNpListBodyCandidate(sib)) break;
        } else {
          break;
        }
        sib = sib.nextElementSibling;
      }
      if (toolbars.length > 0 || !cursor.parentElement || cursor.parentElement === pane) break;
      cursor = cursor.parentElement;
    }
    return toolbars;
  }

  function resolveNpTabKeyFromTitleOrSection(text, sectionAttr = '') {
    const raw = (String(sectionAttr || '') + ' ' + String(text || '')).replace(/\s+/g, ' ').trim();
    if (!raw) return '';
    if (/x\s*追踪|x\s*tracker|twitter/i.test(raw)) return 'social';
    if (/钱包追踪|wallet\s*tracker|实时交易|live\s*trades|追踪|tracker/i.test(raw)) return 'track';
    if (/自选|watchlist|关注|watching/i.test(raw)) return 'fav';
    if (/持仓|holdings?|positions?/i.test(raw)) return 'holdings';
    if (/发现|discover|热门|trending|战壕|trenches|pulse/i.test(raw)) return 'trending';
    return '';
  }

  function promoteNpTabBarWrapper(container, paneBoundary, host, nextEl, bodyEl, rootEl, otherGroupContainers = []) {
    let tabBar = container;
    const curTabs = getNpTabButtonsInGroup(container).map(t => t.el);
    const hasPlusInside = [...(container.querySelectorAll?.('button, [role="button"]') || [])]
      .some(b => isNpPlusButton(b, curTabs));
    const parent = container.parentElement;
    if (
      parent
      && parent !== paneBoundary
      && parent !== host
      && parent !== nextEl
      && parent !== bodyEl
      && parent !== rootEl
      && !parent.querySelector?.('a[href*="/token/"]')
      && !otherGroupContainers.some(c => c !== container && parent.contains(c))
    ) {
      const pCls = typeof parent.className === 'string' ? parent.className : (parent.getAttribute?.('class') || '');
      const isCol = /\bflex-col\b/.test(pCls) && !/\bflex-row\b/.test(pCls);
      const siblingPlus = [...(parent.querySelectorAll?.('button, [role="button"]') || [])]
        .some(b => isNpPlusButton(b, curTabs));
      const unwrapOverflow = hasOverflowXAutoClass(container) && !hasOverflowXAutoClass(parent) && (parent.children?.length || 0) <= 3;
      if ((!isCol && !hasPlusInside && siblingPlus) || unwrapOverflow) {
        tabBar = parent;
      }
    }
    return tabBar;
  }

  function findNativeSplitPanes(scope) {
    const doc = typeof document !== 'undefined' ? document : null;
    const host = scope || (doc ? (doc.getElementById('__next') || doc.body || doc.documentElement) : null);
    if (!host?.querySelectorAll) return [];
    const rootEl = doc?.documentElement || null;
    const bodyEl = doc?.body || null;
    const nextEl = doc?.getElementById?.('__next') || null;

    const results = [];
    const seenPanes = new Set();

    // Strategy A: Direct [data-panel-lift] / [data-panel-grip] split panels on live basedbot.app
    const liftGrips = [...(host.querySelectorAll('[data-panel-lift], [data-panel-grip]') || [])];
    for (const marker of liftGrips) {
      if (!marker || marker.closest?.(NP_EXCLUDE_ANCESTOR_SEL) || !isNpElVisible(marker)) continue;
      let liftEl = marker.hasAttribute?.('data-panel-lift') ? marker : marker.closest?.('[data-panel-lift]');
      let pane = null;
      if (liftEl) {
        if (liftEl.closest?.(NP_EXCLUDE_ANCESTOR_SEL) || liftEl.querySelector?.(NP_OUTER_BOUNDARY_SEL)) continue;
        const kids = [...(liftEl.children || [])].filter(ch => ch && ch.nodeType === 1);
        if (kids.length === 1 && !kids[0].matches?.('a, button, table') && (kids[0].children?.length || 0) >= 2) {
          pane = kids[0];
        } else {
          pane = liftEl;
        }
      } else {
        let cur = marker.parentElement;
        let depth = 0;
        while (cur && depth < 4 && cur !== host && cur !== nextEl && cur !== bodyEl && cur !== rootEl) {
          if (cur.closest?.(NP_EXCLUDE_ANCESTOR_SEL) || cur.querySelector?.(NP_OUTER_BOUNDARY_SEL)) break;
          if ((cur.querySelectorAll?.('[data-panel-grip]')?.length || 0) > 1) break;
          pane = cur;
          if ((cur.children?.length || 0) >= 2 && cur.querySelector?.('[data-tab-id], a[href*="/token/"], button[aria-label]')) break;
          cur = cur.parentElement;
          depth++;
        }
      }
      if (!pane || seenPanes.has(pane) || pane.closest?.(NP_EXCLUDE_ANCESTOR_SEL) || !isNpElVisible(pane)) continue;
      if (pane.querySelector?.(NP_OUTER_BOUNDARY_SEL)) continue;
      if ([...seenPanes].some(p => p.contains(pane) || pane.contains(p))) continue;
      seenPanes.add(pane);

      const grip = pane.querySelector?.('[data-panel-grip]') || null;
      let headerEl = null;
      if (grip) {
        let hc = grip.parentElement;
        while (hc && hc !== pane && hc.parentElement !== pane) hc = hc.parentElement;
        headerEl = (hc && hc !== pane) ? hc : (grip.parentElement !== pane ? grip.parentElement : null);
      }
      if (!headerEl) {
        headerEl = [...(pane.children || [])].find(ch => ch && ch.nodeType === 1 && !ch.querySelector?.('[data-tab-id], a[href*="/token/"]') && Boolean(ch.querySelector?.('.ml-auto'))) || null;
      }

      let tabBar = null;
      let tabs = [];
      for (const cand of pane.querySelectorAll('[role="tablist"], div, nav') || []) {
        if (cand === headerEl || (headerEl && headerEl.contains(cand)) || cand.closest?.(NP_EXCLUDE_ANCESTOR_SEL)) continue;
        const foundTabs = getNpTabButtonsInGroup(cand);
        const distinct = new Set(foundTabs.map(t => t.rawKey));
        if (distinct.size >= 2) {
          tabBar = cand;
          tabs = foundTabs;
          break;
        }
      }
      if (tabBar) {
        tabBar = promoteNpTabBarWrapper(tabBar, pane, host, nextEl, bodyEl, rootEl, []);
      }

      let activeTab = '';
      if (tabs.length) {
        let bestScore = -1;
        for (const item of tabs) {
          const sc = scoreNpTabActive(item.el);
          if (sc > bestScore) {
            bestScore = sc;
            activeTab = item.key;
          }
        }
      }
      if (!activeTab) {
        const stackNode = pane.matches?.('[data-stack-section]') ? pane : pane.querySelector?.('[data-stack-section]');
        const headerCloneTxt = headerEl ? [...(headerEl.children || [])].filter(ch => !ch.classList?.contains?.('ml-auto') && !ch.hasAttribute?.('data-panel-grip')).map(ch => ch.textContent || '').join(' ') : '';
        activeTab = resolveNpTabKeyFromTitleOrSection(headerCloneTxt, stackNode?.getAttribute?.('data-stack-section') || '');
      }

      const toolbars = collectNpToolbars(pane, tabBar || headerEl, tabBar, headerEl);
      results.push({ pane, headerEl, tabBar, toolbars, activeTab, tabs });
    }

    // Strategy B: Relaxed unified multi-tab matching (outside Strategy A panes)
    const rawGroups = [];
    for (const container of host.querySelectorAll('[role="tablist"], div, nav')) {
      if (container.closest?.(NP_EXCLUDE_ANCESTOR_SEL)) continue;
      if ([...seenPanes].some(p => p.contains(container))) continue;
      const tabs = getNpTabButtonsInGroup(container);
      if (tabs.length < 2) continue;
      const distinct = new Set(tabs.map(item => item.rawKey));
      if (distinct.size < 2) continue;
      if (!isNpElVisible(container)) continue;
      rawGroups.push({ container, tabs });
    }

    // Keep innermost matching tab group if nested
    const tabGroups = rawGroups.filter(g => !rawGroups.some(other => other !== g && g.container.contains(other.container)));
    const groupContainers = tabGroups.map(g => g.container);

    const promoted = tabGroups.map(({ container, tabs }) => {
      const tabBar = promoteNpTabBarWrapper(container, null, host, nextEl, bodyEl, rootEl, groupContainers);
      return { tabBar, tabs };
    });

    for (const { tabBar, tabs } of promoted) {
      let cur = tabBar.parentElement;
      let validListCandidate = null;
      let validOuterCandidate = null;
      while (cur && cur !== host && cur !== nextEl && cur !== bodyEl && cur !== rootEl) {
        if (cur.closest?.(NP_EXCLUDE_ANCESTOR_SEL)) break;
        if (cur.querySelector?.(NP_OUTER_BOUNDARY_SEL)) break;
        if ([...seenPanes].some(p => p === cur || p.contains(cur) || cur.contains(p))) break;
        const multiTabs = promoted.filter(p => cur.contains(p.tabBar)).length;
        if (multiTabs > 1) break;
        validOuterCandidate = cur;
        if (!validListCandidate && cur.children && cur.children.length >= 2) {
          const hasBodyChild = [...cur.children].some(ch => ch !== tabBar && !ch.contains(tabBar) && isNpListBodyCandidate(ch));
          if (hasBodyChild || cur.querySelector?.('a[href*="/token/"]')) {
            validListCandidate = cur;
          }
        }
        cur = cur.parentElement;
      }
      const pane = validListCandidate || validOuterCandidate;
      if (!pane || seenPanes.has(pane)) continue;
      if (pane.closest?.(NP_EXCLUDE_ANCESTOR_SEL)) continue;
      if (!isNpElVisible(pane)) continue;
      seenPanes.add(pane);

      let activeTab = '';
      let bestScore = -1;
      for (const item of tabs) {
        const sc = scoreNpTabActive(item.el);
        if (sc > bestScore) {
          bestScore = sc;
          activeTab = item.key;
        }
      }
      if (!activeTab) {
        const stackNode = pane.matches?.('[data-stack-section]') ? pane : pane.querySelector?.('[data-stack-section]');
        activeTab = resolveNpTabKeyFromTitleOrSection('', stackNode?.getAttribute?.('data-stack-section') || '');
      }

      const toolbars = collectNpToolbars(pane, tabBar, tabBar, null);
      results.push({ pane, headerEl: null, tabBar, toolbars, activeTab, tabs });
    }
    return results;
  }

  function hasNpActiveFilterIndicator(toolbars) {
    for (const tb of toolbars || []) {
      for (const inp of tb.querySelectorAll?.('input') || []) {
        if (String(inp.value || '').trim()) return true;
      }
      for (const el of tb.querySelectorAll?.('button, [role="button"], span, i, div, svg, circle, path') || []) {
        if (el.getAttribute?.('data-active') === 'true' || el.getAttribute?.('data-state') === 'on') return true;
        if (el.getAttribute?.('aria-pressed') === 'true') return true;
        const cls = typeof el.className === 'string' ? el.className : (el.getAttribute?.('class') || '');
        if (/\b(?:bg-yellow|bg-amber|bg-orange|text-yellow|text-amber|fill-yellow)\b/i.test(cls)
          || /bg-\[#(?:f59e0b|eab308|fbbf24|facc15)/i.test(cls)) return true;
      }
    }
    return false;
  }

  function syncNativePaneDrawer(pane, tabBar, toolbars, np, active, lang, headerEl = null) {
    const existingToggle = tabBar?.querySelector?.('[data-xxbb-np-drawer-toggle="true"]')
      || headerEl?.querySelector?.('[data-xxbb-np-drawer-toggle="true"]')
      || pane?.querySelector?.('[data-xxbb-np-drawer-toggle="true"]')
      || null;
    if (!active || np.navDrawer === false || !toolbars || toolbars.length === 0) {
      if (existingToggle) existingToggle.remove?.();
      setElAttrDiff(pane, 'data-xxbb-np-drawer', null);
      return;
    }
    if (!npDrawerOpenMap.has(pane)) {
      npDrawerOpenMap.set(pane, false);
    }
    const isOpen = Boolean(npDrawerOpenMap.get(pane));
    setElAttrDiff(pane, 'data-xxbb-np-drawer', isOpen ? 'open' : 'collapsed');

    let btn = existingToggle;
    if (!btn && typeof document !== 'undefined') {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-xxbb-np-drawer-toggle', 'true');
      btn.addEventListener('click', e => {
        if (e?.isTrusted === false) return;
        e.preventDefault?.();
        e.stopPropagation?.();
        const cur = Boolean(npDrawerOpenMap.get(pane));
        npDrawerOpenMap.set(pane, !cur);
        syncNativePaneDrawer(pane, tabBar, toolbars, lastAppliedNpCtx.np, lastAppliedNpCtx.active, lastAppliedNpCtx.lang, headerEl);
      });
    }
    if (!btn) return;

    const tabBtns = tabBar ? getNpTabButtonsInGroup(tabBar).map(t => t.el) : [];
    const plusBtn = tabBar
      ? ([...(tabBar.querySelectorAll?.('button, [role="button"]') || [])].find(b => b !== btn && isNpPlusButton(b, tabBtns)) || null)
      : null;
    const plusOutsideOverflow = Boolean(plusBtn && !plusBtn.closest?.('[class*="overflow-x-auto"], [class*="overflow-x-scroll"]'));
    const headerRight = headerEl?.querySelector?.('.ml-auto') || null;
    let mountParent = null;
    let insertBeforeNode = null;
    if (headerRight && !plusOutsideOverflow) {
      mountParent = headerRight;
    } else if (tabBar && !hasOverflowXAutoClass(tabBar)) {
      if (plusBtn && plusOutsideOverflow && plusBtn.parentElement && tabBar.contains(plusBtn.parentElement)) {
        mountParent = plusBtn.parentElement;
        insertBeforeNode = plusBtn.nextElementSibling || null;
      } else {
        mountParent = tabBar;
      }
    } else if (headerEl) {
      mountParent = headerRight || headerEl;
    } else if (tabBar) {
      mountParent = (tabBar.parentElement && tabBar.parentElement !== pane && pane.contains(tabBar.parentElement) && !tabBar.parentElement.querySelector?.('a[href*="/token/"]'))
        ? tabBar.parentElement
        : tabBar;
    }
    if (!mountParent) return;
    if (btn.parentElement !== mountParent || (insertBeforeNode && insertBeforeNode !== btn && btn.nextElementSibling !== insertBeforeNode)) {
      mountParent.insertBefore(btn, insertBeforeNode === btn ? null : insertBeforeNode);
    }
    const zh = lang !== 'en';
    const label = zh ? (isOpen ? '筛选 ▴' : '筛选 ▾') : (isOpen ? 'Filters ▴' : 'Filters ▾');
    if (btn.textContent !== label) btn.textContent = label;
    setElAttrDiff(btn, 'aria-expanded', String(isOpen));
    setElAttrDiff(btn, 'data-active-filters', hasNpActiveFilterIndicator(toolbars) ? 'true' : null);
  }

  function parseCssColorRgb(str) {
    if (typeof str !== 'string' || !str) return null;
    const rgb = parseRgbColor(str);
    if (rgb) return rgb;
    const hexM = str.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!hexM) return null;
    const h = hexM[1];
    return h.length === 3
      ? [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16), 1]
      : [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
  }

  function classifyNpGreenRed(el) {
    if (!el || el.nodeType !== 1) return '';
    const cls = typeof el.className === 'string' ? el.className : (el.getAttribute?.('class') || '');
    if (/\btext-(?:green|emerald|lime|teal)-\d+|\bbg-(?:green|emerald)-\d+|\btext-buy\b|\btext-success\b|--buy\b|--success\b|text-\[var\(--(?:success|buy)\)\]/i.test(cls)
      || /text-\[#(?:0?a9982|25ad75|16a34a|22c55e|4ade80|10b981|34d399|00[a-f0-9]{4})\]/i.test(cls)) {
      return 'green';
    }
    if (/\btext-(?:red|rose|crimson)-\d+|\bbg-(?:red|rose)-\d+|\btext-sell\b|\btext-destructive\b|--sell\b|--destructive\b|text-\[var\(--(?:destructive|sell)\)\]/i.test(cls)
      || /text-\[#(?:f0616d|f33546|ef4444|f87171|dc2626|e11d48|f43f5e)\]/i.test(cls)) {
      return 'red';
    }
    const inlineColor = String(el.style?.color || '');
    if (/var\(--(?:success|buy)\)/i.test(inlineColor)) return 'green';
    if (/var\(--(?:destructive|sell)\)/i.test(inlineColor)) return 'red';
    const rgb = parseCssColorRgb(inlineColor);
    if (rgb) {
      if (rgb[1] > rgb[0] + 20 && rgb[1] > rgb[2] + 10) return 'green';
      if (rgb[0] > rgb[1] + 20 && rgb[0] > rgb[2] + 10) return 'red';
    }
    if ((el.children?.length || 0) === 0) {
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt && txt.length <= 32) {
        if (/^(?:\+\s*\$?[\d.,₀₁₂₃₄₅₆₇₈₉]+|\+[\d.,]+%|买入|加仓|建仓|增持|buy(?:\s*more)?|new\s*buy|first\s*buy|bought)$/i.test(txt)) return 'green';
        if (/^(?:-\s*\$?[\d.,₀₁₂₃₄₅₆₇₈₉]+|-[\d.,]+%|卖出|减仓|减持|清仓|平仓|sell(?:\s*all)?|sold)$/i.test(txt)) return 'red';
        if (typeof getComputedStyle === 'function' && /^(?:[+-]?\s*\$?[\d.,₀₁₂₃₄₅₆₇₈₉]+\s*[KMBT%]?|买入|卖出|加仓|减仓|建仓|清仓|平仓|buy|sell|bought|sold)$/i.test(txt)) {
          try {
            const csColor = getComputedStyle(el)?.color || '';
            const cRgb = parseCssColorRgb(csColor);
            if (cRgb) {
              if (cRgb[1] > cRgb[0] + 20 && cRgb[1] > cRgb[2] + 10) return 'green';
              if (cRgb[0] > cRgb[1] + 20 && cRgb[0] > cRgb[2] + 10) return 'red';
            }
          } catch {}
        }
      }
    }
    return '';
  }

  function findNpRowsInPane(pane, tabBar, toolbars, headerEl = null) {
    const toolbarSet = new Set([headerEl, tabBar, ...(toolbars || [])].filter(Boolean));
    const isHeaderNode = el => {
      if (!el) return false;
      if (toolbarSet.has(el)) return true;
      if (el.hasAttribute?.('data-xxbb-np-header') || el.hasAttribute?.('data-xxbb-np-toolbar') || el.hasAttribute?.('data-xxbb-np-tabbar')) return true;
      for (const tb of toolbarSet) {
        if (el.contains?.(tb)) return true;
      }
      return false;
    };
    const rows = [];
    const seen = new Set();
    const tokenLinks = [...(pane.querySelectorAll?.('a[href*="/token/"]') || [])];
    for (const link of tokenLinks) {
      if (link.closest?.('[data-xxbb-np-toolbar="true"], [data-xxbb-np-tabbar="true"], [data-xxbb-np-header="true"]')) continue;
      let cur = link;
      let best = link;
      while (cur && cur !== pane && cur.parentElement && cur.parentElement !== pane) {
        const p = cur.parentElement;
        if (isHeaderNode(p)) break;
        const pCls = typeof p.className === 'string' ? p.className : (p.getAttribute?.('class') || '');
        if (/\b(?:overflow-y-auto|overflow-auto)\b/.test(pCls) || p.matches?.('[role="list"], table, tbody')) {
          best = cur;
          break;
        }
        const pLinks = p.querySelectorAll?.('a[href*="/token/"]');
        if (pLinks && pLinks.length > 1) {
          best = cur;
          break;
        }
        best = p;
        cur = p;
      }
      if (cur && cur.parentElement === pane && !isHeaderNode(cur)) {
        const curCls = typeof cur.className === 'string' ? cur.className : (cur.getAttribute?.('class') || '');
        const pLinks = cur.querySelectorAll?.('a[href*="/token/"]');
        if (!/\b(?:overflow-y-auto|overflow-auto)\b/.test(curCls) && !cur.matches?.('[role="list"], table, tbody') && (!pLinks || pLinks.length <= 1)) {
          best = cur;
        }
      }
      if (best && !seen.has(best) && !isHeaderNode(best)) {
        seen.add(best);
        rows.push(best);
      }
    }
    for (const el of pane.querySelectorAll?.('[role="listitem"], [role="row"], [data-index], li, tr, div[class*="border-b"]') || []) {
      if (isHeaderNode(el) || el.closest?.('[data-xxbb-np-toolbar="true"], [data-xxbb-np-tabbar="true"], [data-xxbb-np-header="true"], thead')) continue;
      if (el.querySelector?.('[data-panel-grip], [role="tablist"], [data-tab-id]')) continue;
      if (rows.some(r => r === el || r.contains?.(el) || el.contains?.(r))) continue;
      const nestedRowCount = el.querySelectorAll?.('[role="listitem"], [role="row"], [data-index], tr, div[class*="border-b"]')?.length || 0;
      if (nestedRowCount >= 2) continue;
      const txt = String(el.textContent || '').trim();
      if (!txt) continue;
      const r = el.getBoundingClientRect?.();
      if (r && Number(r.height) > 220) continue;
      if (!seen.has(el)) {
        seen.add(el);
        rows.push(el);
      }
    }
    return rows;
  }

  function extractRowTokenChainAddr(row) {
    const link = row?.matches?.('a[href*="/token/"]') ? row : row?.querySelector?.('a[href*="/token/"]');
    const href = link?.getAttribute?.('href') || '';
    const m = href.match(/\/token\/([^/]+)\/([^/?#]+)/i);
    if (m) {
      try {
        return {
          chain: normalizeHeaderChainKey(decodeURIComponent(m[1])),
          addr: decodeURIComponent(m[2]).trim()
        };
      } catch {}
    }
    const ch = normalizeHeaderChainKey(row?.getAttribute?.('data-chain') || row?.dataset?.chain || '');
    const addr = String(row?.getAttribute?.('data-address') || row?.dataset?.address || row?.dataset?.tokenAddress || '').trim();
    return addr ? { chain: ch, addr } : null;
  }

  function findLowestCommonAncestorWithin(a, b, boundary) {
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

  function findNpTrackBox(row) {
    const link = row.matches?.('a[href*="/token/"]') ? row : row.querySelector?.('a[href*="/token/"]');
    if (link) {
      if (link === row) return null;
      const linkText = String(link.textContent || '').replace(/\s+/g, ' ').trim();
      if (/\$[\d.,₀₁₂₃₄₅₆₇₈₉]+|\b(?:MC|市值)\b/i.test(linkText)) return link;
      const parent = link.parentElement;
      if (parent && parent !== row) {
        const pText = String(parent.textContent || '').replace(/\s+/g, ' ').trim();
        const hasRemarkSibling = Boolean(parent.querySelector?.('[data-testid*="remark"], .remark, .alias'));
        if (!hasRemarkSibling && pText.length <= 160 && /\$[\d.,₀₁₂₃₄₅₆₇₈₉]+|\b(?:MC|市值)\b|⚡/.test(pText)) {
          return parent;
        }
      }
      return link;
    }
    for (const el of row.querySelectorAll?.('div, span') || []) {
      if (el === row || el.querySelector?.('a[href*="/wallet/"], a[href*="/address/"], a[href*="/profile/"]')) continue;
      if (el.querySelector?.('[data-testid*="remark"], .remark, .alias')) continue;
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt && txt.length <= 160 && /\$[\d.,₀₁₂₃₄₅₆₇₈₉]+|\b(?:MC|市值)\b|⚡/.test(txt) && /[A-Za-z\u4e00-\u9fff]/.test(txt)) {
        if ((el.children?.length || 0) >= 2) return el;
      }
    }
    return null;
  }

  function tagTrackRowDetails(row, trackBox, tagged) {
    // 1. Wallet remark outside trackBox (explicit class/testid, wallet/profile link, or pre-action label)
    let remarkEl = row.querySelector?.('[data-testid*="remark"], [data-testid*="alias"], .remark, .alias') || null;
    if (remarkEl && trackBox && trackBox.contains(remarkEl) && trackBox !== row) remarkEl = null;
    if (!remarkEl) {
      for (const wl of row.querySelectorAll?.('a[href*="/wallet/"], a[href*="/address/"], a[href*="/profile/"], a[href*="/portfolio/"]') || []) {
        if (trackBox && (wl === trackBox || trackBox.contains(wl))) continue;
        const wTxt = String(wl.textContent || '').replace(/\s+/g, ' ').trim();
        if (wTxt && wTxt.length <= 40 && !/[$%]|^(?:买入|卖出|加仓|减仓|建仓|清仓|buy|sell|mc|市值|⚡)$/i.test(wTxt)) {
          remarkEl = wl;
          break;
        }
      }
    }
    if (!remarkEl) {
      const actionRe = /^(?:买入|卖出|加仓|减仓|建仓|清仓|平仓|buy(?:\s*more)?|new\s*buy|first\s*buy|bought|sell(?:\s*all)?|sold)$/i;
      const leaves = [...(row.querySelectorAll?.('span, div, a, p, strong, b') || [])];
      const actEl = leaves.find(el => {
        if (trackBox && (el === trackBox || trackBox.contains(el))) return false;
        if ((el.children?.length || 0) > 0) return false;
        return actionRe.test(String(el.textContent || '').replace(/\s+/g, ' ').trim());
      });
      if (actEl) {
        for (const el of leaves) {
          if (el === actEl) break;
          if (el.hasAttribute?.('data-xxbb-np-24h')) continue;
          if (trackBox && (el === trackBox || trackBox.contains(el))) continue;
          if ((el.children?.length || 0) > 0 && ![...(el.children || [])].every(ch => ch.tagName === 'SVG')) continue;
          const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!txt || txt.length > 40) continue;
          if (/[$%]|^(?:mc|市值|⚡)$/i.test(txt)) continue;
          if (/^\d+(?:\.\d+)?\s*(?:SOL|ETH|BNB|USDC|USDT|OKB|AVAX|MON|HYPE|s|m|h|d|w)$/i.test(txt)) continue;
          remarkEl = el;
          break;
        }
      }
    }
    if (!remarkEl) {
      for (const el of row.querySelectorAll?.('span, div, a, p, strong, b') || []) {
        if (el.hasAttribute?.('data-xxbb-np-24h')) continue;
        if (trackBox && (el === trackBox || trackBox.contains(el))) continue;
        if ((el.children?.length || 0) > 0 && ![...(el.children || [])].every(ch => ch.tagName === 'SVG')) continue;
        const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt || txt.length > 40) continue;
        if (/[$%]|^(?:买入|卖出|加仓|减仓|建仓|清仓|buy|sell|mc|市值|⚡)$/i.test(txt)) continue;
        if (/^\d+(?:\.\d+)?\s*(?:SOL|ETH|BNB|USDC|USDT|OKB|AVAX|MON|HYPE|s|m|h|d|w)$/i.test(txt)) continue;
        remarkEl = el;
        break;
      }
    }
    if (remarkEl) tagged.remarks.add(remarkEl);

    // 2. Track sub-fields: quickBuy, mc, amount, time, wallet
    const fieldScope = trackBox || row;
    const scanNodes = [...(row.querySelectorAll?.('button, a, span, div, p') || [])];
    for (const el of scanNodes) {
      if (el === row || el === trackBox || el === remarkEl || el.hasAttribute?.('data-xxbb-np-24h')) continue;
      if (remarkEl && remarkEl.contains?.(el)) continue;
      const cls = typeof el.className === 'string' ? el.className : (el.getAttribute?.('class') || '');
      const testId = String(el.getAttribute?.('data-testid') || '');
      const aria = String(el.getAttribute?.('aria-label') || '') + ' ' + String(el.getAttribute?.('title') || '');
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      const isLeaf = (el.children?.length || 0) === 0 || el.tagName === 'BUTTON';

      if (el.tagName === 'BUTTON' && (/⚡|快买|quick\s*buy/i.test(txt + ' ' + aria) || /quick.?buy/i.test(testId + ' ' + cls))) {
        tagged.fields.set(el, 'quickBuy');
        continue;
      }
      if (!isLeaf || !txt || txt.length > 48) continue;

      if (/^(?:\d+\s*(?:s|sec|secs|m|min|mins|h|hr|hrs|d|day|days|w|wk|mo|秒|分钟|小时|天)|just\s*now|刚刚)$/i.test(txt)) {
        tagged.fields.set(el, 'time');
      } else if (/^(?:(?:MC|Mkt\s*Cap|市值)\s*:?\s*)?\$[\d.,₀₁₂₃₄₅₆₇₈₉]+\s*[KMBT]?$/i.test(txt) && fieldScope.contains(el)) {
        tagged.fields.set(el, 'mc');
      } else if (/^[+-]?\s*\$?[\d.,₀₁₂₃₄₅₆₇₈₉]+\s*(?:SOL|ETH|BNB|USDC|USDT|OKB|AVAX|MON|HYPE)$/i.test(txt) || /^[+-]\$[\d.,₀₁₂₃₄₅₆₇₈₉]+[KMB]?$/i.test(txt)) {
        tagged.fields.set(el, 'amount');
      } else if (/wallet/i.test(testId + ' ' + cls) || /👛/.test(txt) || /^(?:0x[a-f0-9]{2,6}(?:\.\.\.|…)[a-f0-9]{2,6}|[1-9A-HJ-NP-Za-km-z]{3,6}(?:\.\.\.|…)[1-9A-HJ-NP-Za-km-z]{3,6})$/i.test(txt)) {
        tagged.fields.set(el, 'wallet');
      }
    }
    return remarkEl;
  }

  function extractTrackRowSymbolFallback(row, trackBox, tagged) {
    const scope = trackBox || row;
    if (!scope?.querySelectorAll) return '';
    for (const el of scope.querySelectorAll('span, div, a, p, b, strong') || []) {
      if (el.hasAttribute?.('data-xxbb-np-24h') || tagged.remarks.has(el) || tagged.fields.has(el)) continue;
      if ((el.children?.length || 0) > 0) continue;
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 24) continue;
      if (/[$%]|^(?:买入|卖出|加仓|减仓|建仓|清仓|平仓|buy|sell|bought|sold|mc|市值|⚡)$/i.test(txt)) continue;
      if (/^(?:\d+\s*(?:s|m|h|d|w)|just\s*now|刚刚)$/i.test(txt)) continue;
      if (/^(?:0x[a-f0-9]{2,6}(?:\.\.\.|…)[a-f0-9]{2,6}|[1-9A-HJ-NP-Za-km-z]{3,6}(?:\.\.\.|…)[1-9A-HJ-NP-Za-km-z]{3,6})$/i.test(txt)) continue;
      const sym = normNpSymbolKey(txt);
      if (sym) return sym;
    }
    return '';
  }

  function tagMetricRowDetails(row, tagged) {
    const pctCands = [];
    const mcCands = [];
    for (const el of row.querySelectorAll?.('span, div, p, b, strong') || []) {
      if (el.hasAttribute?.('data-xxbb-np-24h') || (el.children?.length || 0) > 0) continue;
      const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 32) continue;
      if (/^[+-]?\s*\d+(?:\.\d+)?%$/.test(txt)) {
        pctCands.push(el);
      } else if (/^(?:(?:MC|Mkt\s*Cap|市值|Price|价格)\s*:?\s*)?\$[\d.,₀₁₂₃₄₅₆₇₈₉]+\s*[KMBT]?$/i.test(txt)) {
        mcCands.push(el);
      }
    }
    const pctEl = pctCands[0] || null;
    let mcEl = mcCands[0] || null;
    let bestCol = null;
    if (pctEl && mcCands.length > 0) {
      let bestDist = Infinity;
      const distFromPct = target => {
        let d = 0;
        let cur = pctEl;
        while (cur && cur !== row.parentElement) {
          if (cur === target) return d;
          cur = cur.parentElement;
          d++;
        }
        return Infinity;
      };
      for (const cand of mcCands) {
        const lca = findLowestCommonAncestorWithin(pctEl, cand, row);
        if (lca && lca !== row) {
          const d = distFromPct(lca);
          if (d < bestDist) {
            bestDist = d;
            mcEl = cand;
            bestCol = lca;
          }
        }
      }
      if (!bestCol) {
        const lca = findLowestCommonAncestorWithin(pctEl, mcEl, row);
        if (lca === row && !row.querySelector?.('a[href*="/token/"], img')) {
          bestCol = lca;
        }
      }
    }
    if (pctEl) tagged.pcts.add(pctEl);
    if (mcEl) tagged.mcs.add(mcEl);
    if (bestCol) tagged.metricCols.add(bestCol);
    return { mcEl, pctEl };
  }

  function syncNp24hBadgeForRow(row, targetHost, spec, showBadge) {
    const existing = row.querySelector?.('[data-xxbb-np-24h="true"]') || null;
    if (!showBadge || !spec) {
      if (existing) existing.remove?.();
      return;
    }
    const host = targetHost || row;
    let badge = existing;
    if (!badge && typeof document !== 'undefined') {
      badge = document.createElement('span');
      badge.setAttribute('data-xxbb-np-24h', 'true');
      badge.className = 'xxbb-np-24h';
    }
    if (!badge) return;
    setElAttrDiff(badge, 'data-dir', spec.dir);
    setElAttrDiff(badge, 'data-down', String(spec.down));
    if (badge.textContent !== spec.text) badge.textContent = spec.text;
    if (badge.parentElement !== host) {
      const quickBuy = host.querySelector?.('[data-xxbb-np-field="quickBuy"]');
      if (quickBuy && quickBuy.parentElement === host) {
        host.insertBefore(badge, quickBuy);
      } else {
        host.append?.(badge);
      }
    }
  }

  function scheduleNativePane24hBatchFetch(tokens, onUpdated) {
    if (typeof fetch !== 'function' || !Array.isArray(tokens) || !tokens.length) return;
    if (typeof document !== 'undefined' && document.hidden === true) return;
    const now = Date.now();
    const byChain = new Map();
    for (const item of tokens) {
      const normChain = normalizeHeaderChainKey(item?.chain);
      const rawAddr = String(item?.addr || '').trim();
      if (!normChain || !rawAddr) continue;
      if (!HEADER_24H_CHAIN_IDS[normChain]?.length) continue;
      const normAddr = /^0x/i.test(rawAddr) ? rawAddr.toLowerCase() : rawAddr;
      const key = normChain + ':' + normAddr;
      if (header24hFetchInFlight.has(key)) continue;
      if (now - (header24hFetchCooldown.get(key) || 0) < 15000) continue;
      header24hFetchCooldown.set(key, now);
      header24hFetchInFlight.add(key);
      if (!byChain.has(normChain)) byChain.set(normChain, []);
      byChain.get(normChain).push({ rawAddr, key });
    }
    if (!byChain.size) return;

    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://basedbot.app';
    const origins = origin !== 'https://api.basedbot.app' ? [origin, 'https://api.basedbot.app'] : [origin];

    Promise.resolve().then(async () => {
      let anyHit = false;
      try {
        for (const [normChain, entries] of byChain.entries()) {
          const cidList = HEADER_24H_CHAIN_IDS[normChain] || [];
          const cid = cidList[0];
          const addresses = entries.slice(0, 30).map(e => e.rawAddr);
          let batchHit = false;
          for (const baseOrigin of origins) {
            try {
              const res = await fetch(`${baseOrigin}/api/tokens`, {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ addresses, chains: String(cid), timeframe: '24h' })
              });
              if (res && res.ok) {
                const json = await res.json();
                if (ingestHeader24hPayload(json, normChain, '')) {
                  batchHit = true;
                  anyHit = true;
                }
                break;
              }
            } catch {}
          }
          if (!batchHit) {
            let fallbackCount = 0;
            for (const { rawAddr } of entries) {
              if (readToken24hPctSpec(normChain, rawAddr)) continue;
              if (++fallbackCount > 5) break;
              for (const baseOrigin of origins) {
                try {
                  const res = await fetch(`${baseOrigin}/api/token/${encodeURIComponent(String(cid))}/${encodeURIComponent(rawAddr)}`, {
                    method: 'GET',
                    credentials: 'include'
                  });
                  if (res && res.ok) {
                    const json = await res.json();
                    if (ingestHeader24hPayload(json, normChain, rawAddr)) anyHit = true;
                    break;
                  }
                } catch {}
              }
            }
          }
        }
      } finally {
        for (const entries of byChain.values()) {
          for (const { key } of entries) header24hFetchInFlight.delete(key);
        }
        if (anyHit && (typeof document === 'undefined' || document.hidden !== true)) {
          onUpdated?.();
        }
      }
    });
  }

  const prevNpManagedSets = new Map();
  let prevNpFields = new Map();
  const NP_MANAGED_ATTRS = [
    'data-xxbb-np-header', 'data-xxbb-np-tabbar', 'data-xxbb-np-toolbar',
    'data-xxbb-np-row', 'data-xxbb-np-green', 'data-xxbb-np-red',
    'data-xxbb-np-metric-col', 'data-xxbb-np-pct', 'data-xxbb-np-mc',
    'data-xxbb-np-remark', 'data-xxbb-np-track-box'
  ];

  function syncSetManagedAttr(attrName, targetSet, attrVal = 'true') {
    const prevSet = prevNpManagedSets.get(attrName);
    if (prevSet) {
      for (const el of prevSet) {
        if (!targetSet.has(el)) el.removeAttribute?.(attrName);
      }
    } else if (typeof document !== 'undefined' && document.querySelectorAll) {
      for (const el of document.querySelectorAll('[' + attrName + ']')) {
        if (!targetSet.has(el)) el.removeAttribute(attrName);
      }
    }
    const nextSet = new Set();
    for (const el of targetSet) {
      setElAttrDiff(el, attrName, attrVal);
      nextSet.add(el);
    }
    prevNpManagedSets.set(attrName, nextSet);
  }

  function clearAllNpManagedAttrs() {
    for (const attrName of NP_MANAGED_ATTRS) {
      const prevSet = prevNpManagedSets.get(attrName);
      if (prevSet) {
        for (const el of prevSet) el.removeAttribute?.(attrName);
        prevNpManagedSets.delete(attrName);
      }
      if (typeof document !== 'undefined' && document.querySelectorAll) {
        for (const el of document.querySelectorAll('[' + attrName + ']')) {
          el.removeAttribute(attrName);
        }
      }
    }
    for (const el of prevNpFields.keys()) {
      el.removeAttribute?.('data-xxbb-np-field');
    }
    prevNpFields.clear();
    if (typeof document !== 'undefined' && document.querySelectorAll) {
      for (const el of document.querySelectorAll('[data-xxbb-np-field]')) {
        el.removeAttribute('data-xxbb-np-field');
      }
    }
  }

  const npTrackScrollState = new WeakMap();
  const activeNpScrollGuards = new Set();
  const NP_TRACK_SCROLLER_SELECTOR = '[class*="overflow-y-auto"], [class*="overflow-auto"]';

  function clearAllNpTrackScrollGuards() {
    for (const entry of activeNpScrollGuards) {
      entry.clearScheduled();
      if (!entry.scroller?.isConnected) activeNpScrollGuards.delete(entry);
    }
  }

  function getNpTrackScrollers(pane) {
    if (!pane) return [];
    const scrollers = [];
    if (pane.matches?.(NP_TRACK_SCROLLER_SELECTOR)) scrollers.push(pane);
    for (const el of pane.querySelectorAll?.(NP_TRACK_SCROLLER_SELECTOR) || []) {
      if (!scrollers.includes(el)) scrollers.push(el);
    }
    return scrollers;
  }

  function ensureNpTrackScrollGuard(pane) {
    const scrollers = getNpTrackScrollers(pane);
    for (const scroller of scrollers) {
      if (npTrackScrollState.has(scroller)) continue;
      const st = {
        savedTop: Number(scroller.scrollTop) || 0,
        lastClickAt: 0,
        lastWheelAt: 0,
        rafId: 0,
        timerId: 0
      };
      npTrackScrollState.set(scroller, st);

      const clearScheduled = () => {
        if (st.rafId && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(st.rafId);
        }
        st.rafId = 0;
        if (st.timerId) {
          clearTimeout(st.timerId);
          st.timerId = 0;
        }
      };
      activeNpScrollGuards.add({ scroller, clearScheduled });

      const restoreIfReset = () => {
        if (isExtensionDisabled) return;
        if (
          st.savedTop > 20
          && (Number(scroller.scrollTop) || 0) === 0
          && Number(scroller.scrollHeight) > Number(scroller.clientHeight)
          && Date.now() - st.lastWheelAt > 250
        ) {
          scroller.scrollTop = st.savedTop;
        }
      };

      scroller.addEventListener?.('wheel', () => {
        if (isExtensionDisabled) return;
        st.lastWheelAt = Date.now();
        clearScheduled();
      }, { passive: true });

      scroller.addEventListener?.('scroll', () => {
        if (isExtensionDisabled) return;
        const cur = Number(scroller.scrollTop) || 0;
        const sh = Number(scroller.scrollHeight) || 0;
        const ch = Number(scroller.clientHeight) || 0;
        const now = Date.now();
        if (
          cur === 0
          && st.savedTop > 20
          && sh > ch
          && now - st.lastClickAt < 1000
          && now - st.lastWheelAt > 250
        ) {
          scroller.scrollTop = st.savedTop;
          return;
        }
        if (
          cur > 0
          || (now - st.lastClickAt > 1200 && now - st.lastWheelAt < 300)
          || (cur === 0 && now - st.lastWheelAt < 300)
        ) {
          st.savedTop = cur;
        }
      }, { passive: true });

      const onRowInteract = e => {
        if (isExtensionDisabled) return;
        if (!e?.target?.closest?.('[data-xxbb-np-row="true"]')) return;
        const curTop = Number(scroller.scrollTop) || 0;
        if (curTop > 0) st.savedTop = curTop;
        st.lastClickAt = Date.now();
        clearScheduled();
        if (typeof requestAnimationFrame === 'function') {
          st.rafId = requestAnimationFrame(() => {
            st.rafId = 0;
            restoreIfReset();
          });
        }
        if (typeof setTimeout === 'function') {
          st.timerId = setTimeout(() => {
            st.timerId = 0;
            restoreIfReset();
          }, 120);
        }
      };

      scroller.addEventListener?.('pointerdown', onRowInteract, { capture: true, passive: true });
      scroller.addEventListener?.('click', onRowInteract, { capture: true, passive: true });
    }
    return scrollers;
  }

  let cachedNpPanes = null;
  let cachedNpPathname = '';
  let cachedNpScanAt = 0;
  let cachedNpLiftCount = -1;
  let npStructureDirty = true;

  function invalidateNpPaneCache() {
    cachedNpPanes = null;
    cachedNpPathname = '';
    cachedNpScanAt = 0;
    cachedNpLiftCount = -1;
    npStructureDirty = true;
  }

  function resolveCachedSplitPanes(forceRescan = false) {
    const doc = typeof document !== 'undefined' ? document : null;
    const host = doc ? (doc.getElementById('__next') || doc.body || doc.documentElement) : null;
    const curPath = typeof location !== 'undefined' ? String(location.pathname || '') : '';
    const now = Date.now();
    const liftCount = host?.querySelectorAll?.('[data-panel-lift], [data-panel-grip]')?.length || 0;

    if (
      !forceRescan
      && !npStructureDirty
      && cachedNpPanes
      && cachedNpPathname === curPath
      && cachedNpLiftCount === liftCount
      && now - cachedNpScanAt < 1200
      && cachedNpPanes.every(it => (
        it.pane?.isConnected !== false
        && (!it.tabBar || it.tabBar.isConnected !== false)
        && (!it.headerEl || it.headerEl.isConnected !== false)
      ))
    ) {
      for (const item of cachedNpPanes) {
        let nextTab = '';
        if (item.tabs?.length) {
          let bestScore = -1;
          for (const tItem of item.tabs) {
            const sc = scoreNpTabActive(tItem.el);
            if (sc > bestScore) {
              bestScore = sc;
              nextTab = tItem.key;
            }
          }
        }
        if (!nextTab) {
          const stackNode = item.pane.matches?.('[data-stack-section]') ? item.pane : item.pane.querySelector?.('[data-stack-section]');
          const headerCloneTxt = item.headerEl
            ? [...(item.headerEl.children || [])].filter(ch => !ch.classList?.contains?.('ml-auto') && !ch.hasAttribute?.('data-panel-grip')).map(ch => ch.textContent || '').join(' ')
            : '';
          nextTab = resolveNpTabKeyFromTitleOrSection(headerCloneTxt, stackNode?.getAttribute?.('data-stack-section') || '');
        }
        const tabChanged = nextTab !== item.activeTab;
        item.activeTab = nextTab;
        if (tabChanged || !Array.isArray(item.toolbars) || item.toolbars.some(tb => tb?.isConnected === false)) {
          item.toolbars = collectNpToolbars(item.pane, item.tabBar || item.headerEl, item.tabBar, item.headerEl);
        }
      }
      return cachedNpPanes;
    }

    const fresh = findNativeSplitPanes(host);
    cachedNpPanes = fresh;
    cachedNpPathname = curPath;
    cachedNpScanAt = now;
    cachedNpLiftCount = liftCount;
    npStructureDirty = false;
    return fresh;
  }

  function syncNativeSplitPanes(optsArg) {
    if (typeof document === 'undefined') return [];
    const np = optsArg?.np ? resolveCleanNativePaneHelper(optsArg.np) : lastAppliedNpCtx.np;
    const active = optsArg && 'active' in optsArg ? Boolean(optsArg.active && np.enabled !== false) : lastAppliedNpCtx.active;
    const lang = optsArg?.lang || lastAppliedNpCtx.lang || 'zh';

    const tagged = {
      panes: new Map(),
      headers: new Set(),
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
      fields: new Map()
    };

    if (!active) {
      lastMatchedNpCount = 0;
      invalidateNpPaneCache();
      for (const b of document.querySelectorAll?.('[data-xxbb-np-24h], [data-xxbb-np-drawer-toggle]') || []) {
        b.remove?.();
      }
      for (const el of document.querySelectorAll?.('[data-xxbb-native-pane], [data-xxbb-np-tab], [data-xxbb-np-drawer], [data-xxbb-np-header]') || []) {
        el.removeAttribute('data-xxbb-native-pane');
        el.removeAttribute('data-xxbb-np-tab');
        el.removeAttribute('data-xxbb-np-drawer');
        el.removeAttribute('data-xxbb-np-header');
      }
      clearAllNpManagedAttrs();
      return [];
    }

    // Phase 1: Batch DOM reads before writes
    const detected = optsArg?.useCache ? resolveCachedSplitPanes(false) : resolveCachedSplitPanes(Boolean(optsArg?.forceRescan));
    lastMatchedNpCount = detected.length;
    const missingTokens = [];
    const savedTrackScrolls = new Map();
    const drawerOps = [];
    const badgeOps = [];

    for (const item of detected) {
      const { pane, headerEl, tabBar, toolbars, activeTab } = item;
      if (activeTab === 'track') {
        const scrollers = ensureNpTrackScrollGuard(pane);
        const now = Date.now();
        for (const scroller of scrollers) {
          const curTop = Number(scroller.scrollTop) || 0;
          const st = npTrackScrollState.get(scroller);
          if (curTop > 0) {
            savedTrackScrolls.set(scroller, curTop);
            if (st) st.savedTop = curTop;
          } else if (
            st
            && st.savedTop > 20
            && now - st.lastClickAt < 1000
            && now - st.lastWheelAt > 250
          ) {
            savedTrackScrolls.set(scroller, st.savedTop);
          }
        }
      }
      tagged.panes.set(pane, activeTab);
      if (headerEl) tagged.headers.add(headerEl);
      if (tabBar) tagged.tabBars.add(tabBar);
      for (const tb of toolbars) tagged.toolbars.add(tb);
      drawerOps.push({ pane, tabBar, toolbars, headerEl });

      const rows = findNpRowsInPane(pane, tabBar, toolbars, headerEl);
      for (const row of rows) {
        tagged.rows.add(row);
        if (activeTab === 'social' && !row.querySelector?.('a[href*="/token/"]')) {
          badgeOps.push({ row, host: null, spec: null, show: false });
          continue;
        }
        const trackBox = activeTab === 'track' ? findNpTrackBox(row) : (row !== row.querySelector?.('a[href*="/token/"]') && /买入|卖出|加仓|减仓|buy|sell/i.test(String(row.textContent || '')) ? findNpTrackBox(row) : null);
        const isTrackRow = activeTab === 'track' || Boolean(trackBox);

        if (isTrackRow) {
          if (trackBox) tagged.trackBoxes.add(trackBox);
          tagTrackRowDetails(row, trackBox, tagged);
        } else {
          tagMetricRowDetails(row, tagged);
        }

        // Green/Red leaf tagging inside row (excluding remarks and injected 24h badges)
        for (const el of row.querySelectorAll?.('span, div, p, b, strong, em, a') || []) {
          if (el.hasAttribute?.('data-xxbb-np-24h') || tagged.remarks.has(el)) continue;
          const kind = classifyNpGreenRed(el);
          if (kind === 'green') tagged.greens.add(el);
          else if (kind === 'red') tagged.reds.add(el);
        }

        // Remove parent green/red if a child inside it is also tagged
        for (const el of [...tagged.greens]) {
          if ([...tagged.greens].some(other => other !== el && el.contains?.(other))) tagged.greens.delete(el);
        }
        for (const el of [...tagged.reds]) {
          if ([...tagged.reds].some(other => other !== el && el.contains?.(other))) tagged.reds.delete(el);
        }

        // Native 24h% inspection
        const allowRow24h = np.show24h !== false && (!isTrackRow || np.trackFields?.pct24h !== false);
        const hasExistingPct = !isTrackRow && (
          [...tagged.pcts].some(p => row.contains?.(p))
          || [...(row.querySelectorAll?.('span, div, p, b, strong') || [])].some(el => (
            !el.hasAttribute?.('data-xxbb-np-24h') && (el.children?.length || 0) === 0 && /^[+-]?\s*\d+(?:\.\d+)?%$/.test(String(el.textContent || '').trim())
          ))
        );
        if (!allowRow24h || hasExistingPct) {
          badgeOps.push({ row, host: null, spec: null, show: false });
        } else {
          const tok = extractRowTokenChainAddr(row);
          let spec = tok ? readToken24hPctSpec(tok.chain, tok.addr) : null;
          if (!spec && isTrackRow && !tok) {
            const symFallback = extractTrackRowSymbolFallback(row, trackBox, tagged);
            if (symFallback) spec = readToken24hPctSpecBySymbol(symFallback);
          }
          if (spec) {
            const targetHost = isTrackRow
              ? (trackBox || row)
              : ([...tagged.metricCols].find(mc => row.contains?.(mc)) || row);
            badgeOps.push({ row, host: targetHost, spec, show: true });
          } else {
            badgeOps.push({ row, host: null, spec: null, show: false });
            if (tok && tok.chain && tok.addr) missingTokens.push(tok);
          }
        }
      }
    }

    // Phase 2: Batch DOM writes after all reads
    for (const el of document.querySelectorAll?.('[data-xxbb-native-pane]') || []) {
      if (!tagged.panes.has(el)) {
        el.removeAttribute('data-xxbb-native-pane');
        el.removeAttribute('data-xxbb-np-tab');
        el.removeAttribute('data-xxbb-np-drawer');
      }
    }
    for (const [pane, tab] of tagged.panes.entries()) {
      setElAttrDiff(pane, 'data-xxbb-native-pane', 'true');
      setElAttrDiff(pane, 'data-xxbb-np-tab', tab || null);
    }
    syncSetManagedAttr('data-xxbb-np-header', tagged.headers);
    syncSetManagedAttr('data-xxbb-np-tabbar', tagged.tabBars);
    syncSetManagedAttr('data-xxbb-np-toolbar', tagged.toolbars);
    syncSetManagedAttr('data-xxbb-np-row', tagged.rows);
    syncSetManagedAttr('data-xxbb-np-green', tagged.greens);
    syncSetManagedAttr('data-xxbb-np-red', tagged.reds);
    syncSetManagedAttr('data-xxbb-np-metric-col', tagged.metricCols);
    syncSetManagedAttr('data-xxbb-np-pct', tagged.pcts);
    syncSetManagedAttr('data-xxbb-np-mc', tagged.mcs);
    syncSetManagedAttr('data-xxbb-np-remark', tagged.remarks);
    syncSetManagedAttr('data-xxbb-np-track-box', tagged.trackBoxes);

    for (const el of prevNpFields.keys()) {
      if (!tagged.fields.has(el)) el.removeAttribute?.('data-xxbb-np-field');
    }
    const nextFields = new Map();
    for (const [el, fType] of tagged.fields.entries()) {
      setElAttrDiff(el, 'data-xxbb-np-field', fType);
      nextFields.set(el, fType);
    }
    prevNpFields = nextFields;

    for (const op of drawerOps) {
      syncNativePaneDrawer(op.pane, op.tabBar, op.toolbars, np, active, lang, op.headerEl);
    }
    for (const op of badgeOps) {
      syncNp24hBadgeForRow(op.row, op.host, op.spec, op.show);
    }

    for (const [scroller, targetTop] of savedTrackScrolls.entries()) {
      const st = npTrackScrollState.get(scroller);
      const recentWheel = st && (Date.now() - st.lastWheelAt <= 250);
      if (
        !recentWheel
        && targetTop > 0
        && (Number(scroller.scrollTop) || 0) === 0
        && Number(scroller.scrollHeight) > Number(scroller.clientHeight)
      ) {
        scroller.scrollTop = targetTop;
      }
    }

    if (active && np.show24h !== false && missingTokens.length > 0) {
      scheduleNativePane24hBatchFetch(missingTokens, () => {
        if (isExtensionDisabled) return;
        syncNativeSplitPanes({ useCache: true });
        globalThis.xxBasedbotUiHelpers?.syncHeaderToken24h?.();
      });
    }
    return detected;
  }

  globalThis.xxBasedbotHelpers = {
    classifyActivityRow,
    isBasedBotDarkPage,
    tagActivityRows,
    DEFAULT_NATIVE_PANE,
    NATIVE_PANE_XXYY_PRESET,
    NATIVE_PANE_TRACK_WIDTHS,
    NATIVE_PANE_TRACK_FIELDS,
    cleanNativePane: localCleanNativePane,
    findNativeSplitPanes,
    syncNativeSplitPanes: optsArg => syncNativeSplitPanes({ ...(optsArg || {}), forceRescan: true }),
    applyNativePaneStyles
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
  function commitTrackToken24h(rawVal) {
    const val = Boolean(rawVal);
    const p = globalThis.xxBasedbotPrefs;
    state.opts = { ...(state.opts || {}), trackToken24h: val };
    if (!p) return;
    if (typeof p.setTrackToken24h === 'function') return p.setTrackToken24h(val);
    if (typeof p.opt === 'function') return p.opt('trackToken24h', val);
  }
  function commitHeaderToken24h(rawVal) {
    const val = Boolean(rawVal);
    const p = globalThis.xxBasedbotPrefs;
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
  const root = document.documentElement;
  const version = typeof chrome !== 'undefined' && chrome.runtime?.getManifest ? chrome.runtime.getManifest().version : '1.6.0';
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
        sidebarNewTab: '新标签打开',
        trackToken24h: '追踪 24h 涨跌',
        headerToken24h: '代币栏 24h 涨跌'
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
        sidebarNewTab: 'New tab',
        trackToken24h: 'Track 24h %',
        headerToken24h: 'Header 24h %'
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
    opts: { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, nativePane: resolveCleanNativePaneHelper(globalThis.xxBasedbotPrefs?.DEFAULT_NATIVE_PANE), ...(globalThis.xxBasedbotPrefs?.defaults || { forceDark: false, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false }), navItems: [...(globalThis.xxBasedbotPrefs?.defaultNavItems || ['recent', 'hold', 'fav', 'hot', 'track', 'social'])] },
    allowed: true
  };
  function getNativePanePrefs() {
    return resolveCleanNativePaneHelper(state.opts?.nativePane);
  }
  function isNativePaneActive(np = getNativePanePrefs()) {
    return Boolean(state.allowed && state.mode !== 'native' && np.enabled !== false);
  }
  function commitNativePane(patch) {
    if (!patch || typeof patch !== 'object') return;
    const p = globalThis.xxBasedbotPrefs;
    const cur = getNativePanePrefs();
    const merged = resolveCleanNativePaneHelper({
      ...cur,
      ...patch,
      trackFields: patch.trackFields ? { ...cur.trackFields, ...patch.trackFields } : cur.trackFields
    });
    state.opts = { ...(state.opts || {}), nativePane: merged };
    const active = isNativePaneActive(merged);
    applyNativePaneStyles(merged, active, state.language);
    syncNativeSplitPanes({ np: merged, active, lang: state.language });
    if (typeof p?.setNativePane === 'function') return p.setNativePane(patch);
  }
  function commitNativePaneXxyyPreset() {
    const p = globalThis.xxBasedbotPrefs;
    const cur = getNativePanePrefs();
    const merged = resolveCleanNativePaneHelper({
      ...cur,
      ...NATIVE_PANE_XXYY_PRESET,
      trackBoxWidth: cur.trackBoxWidth,
      trackBoxPx: cur.trackBoxPx,
      trackFields: cur.trackFields
    });
    state.opts = { ...(state.opts || {}), nativePane: merged };
    const active = isNativePaneActive(merged);
    applyNativePaneStyles(merged, active, state.language);
    syncNativeSplitPanes({ np: merged, active, lang: state.language });
    if (typeof p?.applyNativePaneXxyyPreset === 'function') return p.applyNativePaneXxyyPreset();
    if (typeof p?.setNativePane === 'function') return p.setNativePane(merged);
  }
  function commitNativePaneReset() {
    const p = globalThis.xxBasedbotPrefs;
    const defNp = resolveCleanNativePaneHelper(p?.DEFAULT_NATIVE_PANE || DEFAULT_NATIVE_PANE);
    state.opts = { ...(state.opts || {}), nativePane: defNp };
    const active = isNativePaneActive(defNp);
    applyNativePaneStyles(defNp, active, state.language);
    syncNativeSplitPanes({ np: defNp, active, lang: state.language });
    if (typeof p?.resetNativePane === 'function') return p.resetNativePane();
    if (typeof p?.setNativePane === 'function') return p.setNativePane(defNp);
  }
  let ready = false;
  let lastHref = location.href;
  let scanTimer = 0;
  let scanRafId = 0;
  let observedBody = null;
  let observersConnected = false;
  let lastTapEnabledEmitted = null;
  let chartLayoutDirty = true;
  let cachedTriggerHeader = null;
  let cachedTriggerParent = null;
  let cachedTriggerBefore = null;
  let cachedFooterEl = null;
  let cachedInfoBar = null;
  let cachedInfoBarPathname = '';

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

  const OWN_MUT_SEL = '[data-xxbb-sb-dock],[data-xxbb-sb],[data-xxbb-frame],[data-xxbb-sb-frame],[data-xxyy-basedbot-trigger],[data-xxyy-basedbot-ui],[data-xxbb-footer-switch],[data-xxbb-quicknav],[data-xxbb-quicknav-pop],[data-xxbb-spa-temp],[data-xxbb-header-24h],[data-xxbb-np-drawer-toggle],[data-xxbb-np-24h]';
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
    if (r.type === 'attributes' && /^data-(?:xxbb|xxyy)-/.test(String(r.attributeName || ''))) return true;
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
      let best = null;
      while (cur && cur !== host && cur !== document.body && cur !== root) {
        if (cur.querySelector('iframe[id^="tradingview_"], iframe[title="Financial Chart"], [data-xxbb-sb-dock], [data-panel-lift], [data-panel-grip], [data-xxbb-native-pane]')) break;
        if (tradePane && cur.contains(tradePane)) break;
        best = cur;
        if (cur.querySelector('table.w-full.table-fixed')) break;
        cur = cur.parentElement;
      }
      if (best && best !== host && best !== document.body && best !== root) return best;
    }
    const isTokenRoute = typeof location !== 'undefined' && /\/token\//i.test(location.pathname || '');
    if (!isTokenRoute) return null;
    const tbl = host.querySelector('table.w-full.table-fixed');
    if (tbl && (!tradePane || !tradePane.contains(tbl)) && !tbl.closest('[data-xxbb-sb-dock], [data-xxbb-sb], [data-panel-lift], [data-panel-grip], [data-xxbb-native-pane]')) {
      let cur = tbl.parentElement;
      let best = null;
      while (cur && cur !== host && cur !== document.body && cur !== root) {
        if (cur.querySelector('iframe[id^="tradingview_"], iframe[title="Financial Chart"], [data-xxbb-sb-dock], [data-panel-lift], [data-panel-grip], [data-xxbb-native-pane]')) break;
        if (tradePane && cur.contains(tradePane)) break;
        best = cur;
        cur = cur.parentElement;
      }
      if (best && best !== host && best !== document.body && best !== root) return best;
      return tbl;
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

    const chartFrame = wantChart ? findChartFrame() : null;
    const chartWrap = chartFrame?.parentElement || null;
    const tradePane = findTradePane(host);
    const dash = wantDashboard ? findDashboardContainer(host, tradePane) : null;

    // Phase 2: Batch DOM writes
    syncStructAttr('header', 'data-xxbb-header', header, wantSurface || wantPanels);
    syncStructAttr('watchBar', 'data-xxbb-watchlist-bar', watchBar, wantSurface);
    syncStructAttr('chartWrap', 'data-xxbb-chart-wrap', chartWrap, Boolean(wantChart && chartWrap));
    syncStructAttr('tradePane', 'data-xxbb-trade-pane', tradePane, wantPanels);
    syncStructAttr('dash', 'data-xxbb-dashboard', dash, Boolean(wantDashboard && dash));
    if (wantDashboard && dash) {
      tagActivityRows(dash, true);
    } else {
      tagActivityRows(document, false);
    }
    const np = getNativePanePrefs();
    syncNativeSplitPanes({ np, active: isNativePaneActive(np), lang: state.language, useCache: true });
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
    if (state.opts?.enabled === false) return;
    if (triggerHost && triggerHost.isConnected && triggerRefs) {
      const stillAttached = floatingMode
        ? (triggerHost.parentElement === root && !document.querySelector('header'))
        : (
          cachedTriggerHeader
          && cachedTriggerHeader !== rejectedHeader
          && cachedTriggerHeader.isConnected !== false
          && cachedTriggerParent
          && triggerHost.parentElement === cachedTriggerParent
          && (!cachedTriggerBefore || (cachedTriggerBefore.parentElement === cachedTriggerParent && triggerHost.nextElementSibling === cachedTriggerBefore))
        );
      if (stillAttached) {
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
        return;
      }
    }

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
    cachedTriggerHeader = header;
    cachedTriggerParent = targetParent;
    cachedTriggerBefore = beforeNode;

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
        const verifyTriggerFit = () => {
          if (isExtensionDisabled || !triggerHost || !triggerHost.isConnected || floatingMode) return;
          const tr = triggerHost.getBoundingClientRect?.();
          const vis = typeof getComputedStyle === 'function' ? getComputedStyle(triggerHost)?.visibility !== 'hidden' : true;
          const disp = typeof getComputedStyle === 'function' ? getComputedStyle(triggerHost)?.display !== 'none' : true;
          if (!vis || !disp || (tr && (tr.width < 36 || tr.height < 16 || tr.top < -2 || tr.right > (window.innerWidth || 1440) + 8))) {
            rejectedHeader = header;
            cachedTriggerHeader = null;
            cachedTriggerParent = root;
            cachedTriggerBefore = null;
            floatingMode = true;
            triggerHost.style.cssText = `position:fixed;right:16px;bottom:${floatBottom}px;z-index:2147483646;display:inline-flex`;
            root.append(triggerHost);
            if (triggerRefs?.pill) triggerRefs.pill.dataset.floating = 'true';
          }
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(verifyTriggerFit);
        else verifyTriggerFit();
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
    if (state.opts?.enabled === false) return;
    let footer = cachedFooterEl && cachedFooterEl.isConnected !== false ? cachedFooterEl : null;
    if (!footer) {
      footer = document.querySelector('.footer-bar') || document.querySelector('footer');
      if (!footer) return;
      if (footer.hidden || footer.style?.display === 'none' || footer.style?.visibility === 'hidden') return;
      if (typeof getComputedStyle === 'function') {
        try {
          const cs = getComputedStyle(footer);
          if (cs?.display === 'none' || cs?.visibility === 'hidden') return;
        } catch {}
      }
      cachedFooterEl = footer;
    } else if (!footerHost || !footerHost.isConnected || footerHost.parentElement !== footer) {
      if (typeof getComputedStyle === 'function') {
        try {
          const cs = getComputedStyle(footer);
          if (cs?.display === 'none' || cs?.visibility === 'hidden') return;
        } catch {}
      }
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
      const byHref = new Map();
      const chainMap = { '-1': 'solana', '1': 'eth', '56': 'bsc', '130': 'unichain', '143': 'monad', '196': 'xlayer', '988': 'stable', '1514': 'story', '2741': 'abstract', '4217': 'tempo', '4326': 'megaeth', '4663': 'robinhood', '5042': 'arc', '8453': 'base', '9745': 'plasma', '42161': 'arbitrum', '43114': 'avalanche', '57073': 'ink', '99901': 'elysium', '645749': 'hyperevm' };
      const safeImgUrl = rawUrl => {
        const s = String(rawUrl || '').trim();
        if (!s || /^(?:data|blob|javascript|vbscript):/i.test(s)) return '';
        if (/^(?:https?:)?\/\//i.test(s) || s.startsWith('/')) return s;
        return '';
      };
      const resolveStorageOrUrl = rawVal => {
        const s = String(rawVal || '').trim();
        if (!s) return '';
        const u = safeImgUrl(s);
        if (u) return u;
        if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
        return 'https://storage.basedbot.app/' + s.replace(/^\/+/, '');
      };
      const isUuidIcon = url => /^https:\/\/storage\.basedbot\.app\/token\/[^/?#]+\/icon(?:[?#].*)?$/i.test(String(url || '').trim());
      const lookupRegistryLogo = slug => {
        const rawSlug = String(slug || '').trim();
        if (!rawSlug) return '';
        const regRaw = JSON.parse(localStorage.getItem('factory_registry_delta') || 'null');
        if (!regRaw || typeof regRaw !== 'object') return '';
        const norm = rawSlug.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
        const bare = rawSlug.toUpperCase().replace(/[^A-Z0-9]/g, '');
        const stripped = norm.replace(/(?:_V\d+(?:_\d+)?|_CLMM|_CPMM|_AMM|_DLMM|_DAMM(?:_V\d+)?|_DYN\d*|_SLIPSTREAM|_WHIRLPOOL|_PRO)$/, '');
        const keysToTry = [...new Set([rawSlug, rawSlug.toUpperCase(), norm, bare, stripped].filter(Boolean))];
        const regMaps = [
          regRaw?.patch?.p?.factories?.s, regRaw?.patch?.p?.dexes?.s, regRaw?.patch?.p?.protocols?.s,
          regRaw?.p?.factories?.s, regRaw?.p?.dexes?.s, regRaw?.p?.protocols?.s,
          regRaw?.factories?.s, regRaw?.dexes?.s, regRaw?.protocols?.s,
          regRaw?.factories, regRaw?.dexes, regRaw?.protocols, regRaw?.s
        ].filter(m => m && typeof m === 'object');
        let entry = null;
        for (const rm of regMaps) {
          if (Array.isArray(rm)) {
            entry = rm.find(el => {
              if (!el || typeof el !== 'object') return false;
              const ek = String(el.key || el.factory || el.dex || el.slug || el.id || '').trim();
              const ekNorm = ek.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
              return keysToTry.includes(ek) || keysToTry.includes(ekNorm);
            }) || null;
          } else {
            for (const k of keysToTry) {
              if (rm[k]) { entry = rm[k]; break; }
            }
            if (!entry) {
              for (const [mk, mv] of Object.entries(rm)) {
                const mkNorm = mk.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
                if (keysToTry.includes(mkNorm)) { entry = mv; break; }
              }
            }
          }
          if (entry) break;
        }
        const cdn = String(entry?.logo_cdn || entry?.logoCdn || entry?.icon_cdn || entry?.iconCdn || entry?.logo || entry?.logo_url || entry?.logoUrl || entry?.icon || entry?.icon_url || '').trim();
        return resolveStorageOrUrl(cdn);
      };
      const extractSnapVisuals = (snap, rowObj = null) => {
        let sym = '';
        let avatar = '';
        let launchpadIcon = '';
        let mc = '';
        for (const srcObj of [snap, snap?.token, snap?.baseToken, rowObj].filter(o => o && typeof o === 'object')) {
          if (!sym) sym = srcObj.symbol || srcObj.name || '';
          if (!avatar) {
            for (const f of [srcObj.icon_url, srcObj.iconUrl, srcObj.logo, srcObj.logoURI, srcObj.logo_url, srcObj.logoUrl, srcObj.image, srcObj.image_url, srcObj.imageUrl, srcObj.avatar, srcObj.icon]) {
              const u = safeImgUrl(f);
              if (u) { avatar = u; break; }
            }
            if (!avatar) {
              for (const cf of [srcObj.icon_cdn, srcObj.iconCdn, srcObj.logo_cdn, srcObj.logoCdn]) {
                const u = resolveStorageOrUrl(cf);
                if (u) { avatar = u; break; }
              }
            }
          }
          if (!launchpadIcon) {
            for (const lf of [srcObj.launchpad_icon, srcObj.launchpadIcon, srcObj.launchpad_logo, srcObj.factory_logo, srcObj.factoryIcon, srcObj.dex_logo, srcObj.dexLogo, srcObj.dex_icon, srcObj.dexIcon, srcObj.protocol_logo]) {
              const u = resolveStorageOrUrl(lf);
              if (u) { launchpadIcon = u; break; }
            }
          }
        }
        if (!avatar && snap?.uuid) {
          avatar = `https://storage.basedbot.app/token/${encodeURIComponent(snap.uuid)}/icon${snap.media_version ? '?v=' + encodeURIComponent(snap.media_version) : ''}`;
        }
        if (!launchpadIcon) {
          for (const slugCand of [
            snap?.factory, snap?.launchpad, snap?.launchpad_platform, snap?.dex, snap?.dex_id, snap?.main_pool_dex, snap?.protocol,
            snap?.token?.factory, snap?.token?.launchpad, snap?.token?.dex, snap?.pools?.[0]?.dex,
            rowObj?.factory, rowObj?.launchpad, rowObj?.dex, rowObj?.protocol
          ]) {
            const s = typeof slugCand === 'string' ? slugCand.trim() : String(slugCand?.key || slugCand?.slug || slugCand?.id || '').trim();
            if (!s) continue;
            const logo = lookupRegistryLogo(s);
            if (logo) { launchpadIcon = logo; break; }
          }
        }
        const mcNum = Number(snap?.market_cap_usd);
        if (Number.isFinite(mcNum) && mcNum > 0) {
          mc = mcNum >= 1e6 ? ('$' + (mcNum / 1e6).toFixed(2).replace(/\.00$/, '') + 'M')
            : mcNum >= 1e3 ? ('$' + (mcNum / 1e3).toFixed(1).replace(/\.0$/, '') + 'K')
            : ('$' + Math.round(mcNum));
        }
        return { sym, avatar, launchpadIcon, mc };
      };

      const saved = JSON.parse(localStorage.getItem('xxyy_basedbot_recent_v1') || '[]');
      if (Array.isArray(saved)) {
        for (const it of saved) {
          if (!it?.href) continue;
          const hk = it.href.toLowerCase();
          if (byHref.has(hk)) continue;
          const cleanIt = {
            ...it,
            avatar: safeImgUrl(it.avatar),
            fallbackAvatar: safeImgUrl(it.fallbackAvatar),
            launchpadIcon: safeImgUrl(it.launchpadIcon)
          };
          if (!cleanIt.launchpadIcon && cleanIt.launchpad) {
            cleanIt.launchpadIcon = lookupRegistryLogo(cleanIt.launchpad);
          }
          if ((!cleanIt.avatar || !cleanIt.launchpadIcon || isUuidIcon(cleanIt.avatar)) && cleanIt.addr && cleanIt.chain) {
            const cidEntry = Object.entries(chainMap).find(([, slug]) => slug === cleanIt.chain)?.[0] || '';
            const addrCands = /^0x/i.test(cleanIt.addr) ? [...new Set([cleanIt.addr, cleanIt.addr.toLowerCase()])] : [cleanIt.addr];
            let foundSnap = false;
            for (const cidKey of [cidEntry, cleanIt.chain].filter(Boolean)) {
              for (const aCand of addrCands) {
                try {
                  const snap = JSON.parse(localStorage.getItem(`tsnap:v1:${cidKey}:${aCand}`) || 'null')?.d;
                  if (snap) {
                    const vis = extractSnapVisuals(snap, null);
                    if (!cleanIt.avatar && vis.avatar) cleanIt.avatar = vis.avatar;
                    else if (isUuidIcon(cleanIt.avatar) && vis.avatar && !isUuidIcon(vis.avatar)) {
                      cleanIt.fallbackAvatar = cleanIt.avatar;
                      cleanIt.avatar = vis.avatar;
                    }
                    if (!cleanIt.launchpadIcon && vis.launchpadIcon) cleanIt.launchpadIcon = vis.launchpadIcon;
                    if (!cleanIt.mc && vis.mc) cleanIt.mc = vis.mc;
                    foundSnap = true;
                    break;
                  }
                } catch {}
              }
              if (foundSnap) break;
            }
          }
          byHref.set(hk, cleanIt);
          out.push(cleanIt);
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
          const hk = href.toLowerCase();
          let sym = addr.slice(0, 6) + '…' + addr.slice(-4);
          let avatar = '';
          let launchpadIcon = '';
          let mc = '';
          try {
            const snap = JSON.parse(localStorage.getItem(`tsnap:v1:${cid}:${addr}`) || 'null')?.d;
            const vis = extractSnapVisuals(snap, row);
            if (vis.sym) sym = vis.sym;
            avatar = vis.avatar;
            launchpadIcon = vis.launchpadIcon;
            mc = vis.mc;
          } catch {}
          const existing = byHref.get(hk);
          if (existing) {
            if (!existing.avatar && avatar) existing.avatar = avatar;
            else if (isUuidIcon(existing.avatar) && avatar && !isUuidIcon(avatar)) {
              existing.fallbackAvatar = existing.avatar;
              existing.avatar = avatar;
            }
            if (!existing.launchpadIcon && launchpadIcon) existing.launchpadIcon = launchpadIcon;
            if (!existing.mc && mc) existing.mc = mc;
            continue;
          }
          const rec = { title: sym, symbol: sym, chain: ch, href, avatar, launchpadIcon, mc, pct: '' };
          byHref.set(hk, rec);
          out.push(rec);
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
              <span class="xxbb-rec-av"><span class="xxbb-rec-av-inner" data-rec-fb="${escHtml(String(item.symbol || item.title || '?').slice(0, 2).toUpperCase())}">${item.avatar ? `<img src="${escHtml(item.avatar)}" alt="" referrerpolicy="no-referrer"${item.fallbackAvatar ? ` data-fb-src="${escHtml(item.fallbackAvatar)}"` : ''}>` : escHtml(String(item.symbol || item.title || '?').slice(0, 2).toUpperCase())}</span>${item.launchpadIcon ? `<span class="xxbb-rec-lp"><img src="${escHtml(item.launchpadIcon)}" alt="" referrerpolicy="no-referrer"></span>` : ''}</span>
              <span class="xxbb-rec-sym">${escHtml(item.symbol || item.title || '')}</span>
              <span class="xxbb-rec-chain">${escHtml(item.chain || '')}</span>
              ${item.mc ? `<span class="xxbb-rec-mc">${escHtml(item.mc)}</span>` : ''}
            </a>`).join('')
        : `<div class="xxbb-rec-empty">${escHtml(c.recentEmpty)}</div>`;
      quickNavPopHost.innerHTML = `<div class="xxbb-pop-head"><span>${escHtml(c.recentTitle)}</span><span>${items.length}</span></div><div class="xxbb-rec-list">${rowsHtml}</div>`;
      for (const avImg of quickNavPopHost.querySelectorAll?.('.xxbb-rec-av-inner img') || []) {
        avImg.onerror = () => {
          const fb = avImg.getAttribute?.('data-fb-src') || '';
          if (fb && fb !== avImg.src) {
            avImg.removeAttribute?.('data-fb-src');
            avImg.src = fb;
            return;
          }
          const wrap = avImg.parentElement;
          const glyph = wrap?.getAttribute?.('data-rec-fb') || '?';
          avImg.remove();
          if (wrap) wrap.textContent = glyph;
        };
      }
      for (const lpImg of quickNavPopHost.querySelectorAll?.('.xxbb-rec-lp img') || []) {
        lpImg.onerror = () => {
          lpImg.parentElement?.remove();
        };
      }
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
    const show = Boolean(state.opts?.enabled !== false && state.allowed && state.parts.chart === 'xxyy');
    if (!show) {
      chartBarHost?.remove?.();
      chartWatchMut?.disconnect?.();
      chartWatchMut = null;
      chartFrameRef = null;
      return;
    }
    const cachedOk = Boolean(
      chartBarHost
      && chartBarHost.isConnected
      && chartFrameRef
      && chartFrameRef.isConnected
      && chartBarHost.parentElement === chartFrameRef.parentElement
      && !chartLayoutDirty
    );
    let f = cachedOk ? chartFrameRef : findChartFrame();
    let parent = f?.parentElement;
    if (!cachedOk) {
      const box = (f && parent) ? f.getBoundingClientRect?.() : null;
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
    }
    chartLayoutDirty = false;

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
      .token-24h-opts{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px}
      .token-24h-opts .chip{font-size:10px;padding:3px 6px;text-align:center}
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
      else if (action === 'opt') {
        if (e?.isTrusted === false) return;
        if (opt === 'trackToken24h') {
          const next = state.opts?.trackToken24h === false;
          btn.setAttribute('aria-pressed', String(next));
          commitTrackToken24h(next);
        } else if (opt === 'headerToken24h') {
          const next = state.opts?.headerToken24h === false;
          btn.setAttribute('aria-pressed', String(next));
          commitHeaderToken24h(next);
        } else {
          globalThis.xxBasedbotPrefs?.opt(opt, !state.opts[opt]);
        }
      }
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
      else if (action === 'npXxyyPreset') {
        commitNativePaneXxyyPreset();
      }
      else if (action === 'npReset') {
        commitNativePaneReset();
      }
      else if (action === 'npToggle') {
        const key = btn.dataset.npKey;
        if (key) {
          const cur = getNativePanePrefs();
          if (Object.hasOwn(DEFAULT_NATIVE_PANE, key) && typeof DEFAULT_NATIVE_PANE[key] === 'boolean') {
            commitNativePane({ [key]: !cur[key] });
          }
        }
      }
      else if (action === 'npColorSwatch') {
        const key = btn.dataset.npKey;
        const hex = cleanHexColor(btn.dataset.hex ?? btn.getAttribute?.('data-hex') ?? '', '');
        if (key && NATIVE_PANE_COLOR_KEYS.includes(key)) {
          syncPopoverNpColorControls(key, hex);
          commitNativePane({ [key]: hex });
        }
      }
      else if (action === 'npColorClear') {
        const key = btn.dataset.npKey;
        if (key && NATIVE_PANE_COLOR_KEYS.includes(key)) {
          syncPopoverNpColorControls(key, '');
          commitNativePane({ [key]: '' });
        }
      }
      else if (action === 'npTrackWidth') {
        const w = String(btn.dataset.npTrackW || '').trim();
        if (NATIVE_PANE_TRACK_WIDTHS.includes(w)) {
          commitNativePane({ trackBoxWidth: w });
        }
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
      const npPxRange = e.target?.closest?.('[data-np-track-px-range]');
      if (npPxRange) {
        const px = clampTrackBoxPx(npPxRange.value);
        syncPopoverNpPxInputs(px, npPxRange);
        commitNativePane({ trackBoxWidth: 'custom', trackBoxPx: px });
        return;
      }
      const npColorPicker = e.target?.closest?.('[data-np-color]');
      if (npColorPicker) {
        const key = npColorPicker.dataset.npColor || npColorPicker.getAttribute?.('data-np-color');
        if (key && NATIVE_PANE_COLOR_KEYS.includes(key)) {
          const hex = cleanHexColor(npColorPicker.value, '');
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
        const px = clampTrackBoxPx(npPxRange.value);
        syncPopoverNpPxInputs(px, npPxRange);
        commitNativePane({ trackBoxWidth: 'custom', trackBoxPx: px });
        return;
      }
      const npPxNum = e.target?.closest?.('[data-np-track-px-num]');
      if (npPxNum) {
        const px = clampTrackBoxPx(npPxNum.value);
        npPxNum.value = String(px);
        syncPopoverNpPxInputs(px, npPxNum);
        commitNativePane({ trackBoxWidth: 'custom', trackBoxPx: px });
        return;
      }
      const npFieldCb = e.target?.closest?.('[data-np-track-field]');
      if (npFieldCb) {
        const fk = npFieldCb.dataset?.npTrackField ?? npFieldCb.getAttribute?.('data-np-track-field') ?? '';
        if (NATIVE_PANE_TRACK_FIELDS.includes(fk)) {
          const cur = getNativePanePrefs();
          commitNativePane({ trackFields: { ...cur.trackFields, [fk]: Boolean(npFieldCb.checked) } });
        }
        return;
      }
      const npColorPicker = e.target?.closest?.('[data-np-color]');
      if (npColorPicker) {
        const key = npColorPicker.dataset.npColor || npColorPicker.getAttribute?.('data-np-color');
        if (key && NATIVE_PANE_COLOR_KEYS.includes(key)) {
          const hex = cleanHexColor(npColorPicker.value, '');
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
        const px = clampTrackBoxPx(npPxNum.value);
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
        const px = clampTrackBoxPx(npPxNum.value);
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

  function getNativePaneMatchedCount() {
    if (typeof document !== 'undefined' && document.querySelectorAll) {
      const tagged = document.querySelectorAll('[data-xxbb-native-pane="true"]').length;
      if (tagged > 0) return tagged;
    }
    return lastMatchedNpCount || 0;
  }

  function syncPopoverNpColorControls(key, hex, sourceEl = null) {
    if (!popoverBox?.querySelectorAll) return;
    const meta = NP_COLOR_META.find(m => m.key === key);
    const fb = meta?.fallback || '#18181a';
    for (const el of popoverBox.querySelectorAll('[data-np-color="' + key + '"]') || []) {
      if (el !== sourceEl) el.value = hex || fb;
    }
    for (const el of popoverBox.querySelectorAll('[data-action="npColorSwatch"][data-np-key="' + key + '"]') || []) {
      const swHex = cleanHexColor(el.dataset?.hex ?? el.getAttribute?.('data-hex') ?? '', '');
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
    const np = getNativePanePrefs();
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
      const cnt = getNativePaneMatchedCount();
      countEl.textContent = zh ? `已命中 ${cnt} 个` : `Matched ${cnt}`;
      countEl.setAttribute?.('data-zero', String(cnt === 0));
    }
    for (const k of NATIVE_PANE_COLOR_KEYS) {
      const picker = popoverBox.querySelector?.('[data-np-color="' + k + '"]');
      if (picker) {
        picker.disabled = !npActive;
        if (picker !== activeInput && np[k]) picker.value = np[k];
      }
    }
    syncPopoverNpPxInputs(clampTrackBoxPx(np.trackBoxPx), activeInput);
    for (const el of popoverBox.querySelectorAll('[data-np-track-px-range],[data-np-track-px-num]') || []) {
      el.disabled = !npActive;
    }
    for (const el of popoverBox.querySelectorAll('[data-np-track-field]') || []) {
      const fk = el.dataset?.npTrackField ?? el.getAttribute?.('data-np-track-field') ?? '';
      el.disabled = !npActive;
      if (el !== activeInput && NATIVE_PANE_TRACK_FIELDS.includes(fk)) {
        el.checked = np.trackFields?.[fk] !== false;
      }
    }
  }

  const NP_COLOR_META = Object.freeze([
    { key: 'bg', zh: '背景色', en: 'Background', fallback: '#111114', swatches: ['', '#111114', '#09090b', '#0d1520'] },
    { key: 'cardBg', zh: '卡片底色', en: 'Card bg', fallback: '#18181a', swatches: ['', '#18181a', '#141519', '#1e1f26'] },
    { key: 'textColor', zh: '常规字色', en: 'Text', fallback: '#fdfbfc', swatches: ['', '#fdfbfc', '#e4e4e7'] },
    { key: 'trackTextColor', zh: '追踪字色', en: 'Track text', fallback: '#fdfbfc', swatches: ['', '#fdfbfc', '#d4d4d8'] },
    { key: 'remarkColor', zh: '地址备注色', en: 'Remark', fallback: '#ffffff', swatches: ['', '#ffffff', '#f5ce82', '#93c5fd'], boldKey: 'remarkBold' },
    { key: 'greenColor', zh: '绿色涨色', en: 'Green', fallback: '#25ad75', swatches: ['', '#25ad75', '#22c55e', '#10b981'], boldKey: 'greenBold' },
    { key: 'redColor', zh: '红色跌色', en: 'Red', fallback: '#f0616d', swatches: ['', '#f0616d', '#ef4444', '#f43f5e'] }
  ]);
  const NP_WIDTH_META = Object.freeze([
    { key: 'auto', zh: '自动', en: 'Auto' },
    { key: 'compact', zh: '紧凑', en: 'Compact' },
    { key: 'normal', zh: '标准', en: 'Normal' },
    { key: 'wide', zh: '宽', en: 'Wide' },
    { key: 'custom', zh: '自定义', en: 'Custom' }
  ]);
  const NP_FIELD_META = Object.freeze([
    { key: 'pct24h', zh: '24h涨幅', en: '24h%' },
    { key: 'mc', zh: '市值', en: 'MC' },
    { key: 'amount', zh: '金额', en: 'Amount' },
    { key: 'time', zh: '时间', en: 'Time' },
    { key: 'wallet', zh: '钱包', en: 'Wallet' },
    { key: 'quickBuy', zh: '快买', en: 'Buy' }
  ]);

  function buildNativePanePopoverHtml(zh) {
    const np = getNativePanePrefs();
    const masterOn = state.mode !== 'native';
    const npActive = masterOn && np.enabled !== false;
    const npCount = getNativePaneMatchedCount();
    const title = escHtml(zh ? '原生分栏增强' : 'Native Split Panel');
    const countLabel = escHtml(zh ? `已命中 ${npCount} 个` : `Matched ${npCount}`);
    const enableLabel = escHtml(zh ? '已启用' : 'Enabled');
    const alignLabel = escHtml(zh ? '一键对齐 XXYY 配色' : 'Align XXYY Colors');
    const resetLabel = escHtml(zh ? '恢复默认' : 'Reset');
    const nativeHintHtml = !masterOn
      ? `<div class="np-hint" data-np-hint="master-native">${escHtml(zh ? '总开关为原版时不会生效；请将总开关切为 XXYY（并可保留 侧边栏: BasedBot）以启用原生分栏增强。' : 'Master mode is Native — switch master to XXYY (with Sidebar: BasedBot) to enable.')}</div>`
      : '';
    const colorsHtml = NP_COLOR_META.map(item => {
      const curHex = cleanHexColor(np[item.key], '');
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
      ['dividers', zh ? '行间分割线' : 'Dividers'],
      ['navDrawer', zh ? '原生导航抽屉' : 'Nav drawer']
    ].map(([k, txt]) => `<button type="button" class="chip" data-action="npToggle" data-np-key="${k}" aria-pressed="${Boolean(np[k])}" ${npActive ? '' : 'disabled'}>${escHtml(txt)}</button>`).join('');
    const widthPillsHtml = NP_WIDTH_META.map(w => `<button type="button" class="chip" data-action="npTrackWidth" data-np-track-w="${w.key}" aria-pressed="${np.trackBoxWidth === w.key}" ${npActive ? '' : 'disabled'}>${escHtml(zh ? w.zh : w.en)}</button>`).join('');
    const px = clampTrackBoxPx(np.trackBoxPx);
    const fieldsHtml = NP_FIELD_META.map(f => `<label class="view-zoom-scope"><input type="checkbox" data-np-track-field="${f.key}" ${np.trackFields?.[f.key] !== false ? 'checked' : ''} ${npActive ? '' : 'disabled'}><span>${escHtml(zh ? f.zh : f.en)}</span></label>`).join('');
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
      syncPopoverViewZoomControlsInPlace(activeInput);
      syncPopoverNativePaneControlsInPlace(activeInput);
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
    const track24On = state.opts?.trackToken24h !== false;
    const header24On = state.opts?.headerToken24h !== false;
    const toggle24hHtml = `<div class="token-24h-opts" data-part="token-24h-opts"><button type="button" class="chip" data-action="opt" data-opt="trackToken24h" aria-pressed="${track24On}" ${state.mode !== 'native' ? '' : 'disabled'}>${c.opts.trackToken24h}</button><button type="button" class="chip" data-action="opt" data-opt="headerToken24h" aria-pressed="${header24On}" ${state.mode !== 'native' ? '' : 'disabled'}>${c.opts.headerToken24h}</button></div>`;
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
    const npDiagCount = getNativePaneMatchedCount();
    const diagItems = [
      [zh ? '底色' : 'Surface', root.hasAttribute('data-xxyy-basedbot-surface') ? 'yes' : 'no', root.hasAttribute('data-xxyy-basedbot-surface') ? '✓' : '—'],
      [zh ? 'K线' : 'Chart', document.querySelector('iframe[data-xxbb-chart="xxyy"]') ? 'yes' : 'no', document.querySelector('iframe[data-xxbb-chart="xxyy"]') ? '✓' : (rawChart ? '…' : '—')],
      [zh ? '看板' : 'Board', document.querySelector('[data-xxbb-dashboard]') ? 'yes' : 'no', document.querySelector('[data-xxbb-dashboard]') ? '✓' : '—'],
      [zh ? '面板' : 'Panels', document.querySelector('.footer-bar,[data-xxbb-trade-pane]') ? 'yes' : 'no', document.querySelector('.footer-bar,[data-xxbb-trade-pane]') ? '✓' : '—'],
      [zh ? '边栏' : 'Sidebar', document.querySelector('[data-xxbb-sb-dock]') ? 'yes' : 'no', document.querySelector('[data-xxbb-sb-dock]') ? '✓' : '—'],
      [zh ? '原生分栏' : 'Split', npDiagCount > 0 ? 'yes' : 'no', npDiagCount > 0 ? String(npDiagCount) : '—']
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
          ${toggle24hHtml}
        </div>
        ${buildNativePanePopoverHtml(zh)}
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

  function closePopover(skipSync = false) {
    if (popoverOpen) {
      popoverOpen = false;
      if (popoverHost) popoverHost.style.display = 'none';
    }
    if (!skipSync && state.opts?.enabled !== false) {
      ensureTrigger();
      ensureFooter();
    }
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

  let lastFiberNudgeAt = 0;

  function nudgeHeaderFiberSync() {
    const now = Date.now();
    if (now - lastFiberNudgeAt < 1200) return;
    lastFiberNudgeAt = now;
    if (root?.dataset) root.dataset.xxyyBbSyncMetrics = String(now);
  }

  function scheduleHeaderToken24hFetch(chain, addr) {
    if (typeof fetch !== 'function' || isHidden()) return;
    const normChain = normalizeHeaderChainKey(chain);
    const rawAddr = String(addr || '').trim();
    if (!normChain || !rawAddr) return;
    const normAddr = /^0x/i.test(rawAddr) ? rawAddr.toLowerCase() : rawAddr;
    const key = normChain + ':' + normAddr;
    if (header24hFetchInFlight.has(key)) return;
    const now = Date.now();
    if (now - (header24hFetchCooldown.get(key) || 0) < 15000) return;
    const cidList = HEADER_24H_CHAIN_IDS[normChain];
    if (!cidList || !cidList.length) return;
    const cid = cidList[0];
    header24hFetchCooldown.set(key, now);
    header24hFetchInFlight.add(key);

    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://basedbot.app';
    const tryPost = async (baseOrigin, chainParam) => {
      try {
        const res = await fetch(`${baseOrigin}/api/tokens`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ addresses: [rawAddr], chains: String(chainParam), timeframe: '24h' })
        });
        if (!res || !res.ok) return { ok: false, status: res?.status || 0, hit: false };
        const json = await res.json();
        const hit = ingestHeader24hPayload(json, normChain, rawAddr);
        return { ok: true, status: res.status, hit };
      } catch {
        return { ok: false, status: 0, hit: false };
      }
    };
    const tryGetDetail = async (baseOrigin, chainParam) => {
      try {
        const res = await fetch(`${baseOrigin}/api/token/${encodeURIComponent(String(chainParam))}/${encodeURIComponent(rawAddr)}`, {
          method: 'GET',
          credentials: 'include'
        });
        if (!res || !res.ok) return { ok: false, status: res?.status || 0, hit: false };
        const json = await res.json();
        const hit = ingestHeader24hPayload(json, normChain, rawAddr);
        return { ok: true, status: res.status, hit };
      } catch {
        return { ok: false, status: 0, hit: false };
      }
    };

    Promise.resolve().then(async () => {
      try {
        const origins = origin !== 'https://api.basedbot.app' ? [origin, 'https://api.basedbot.app'] : [origin];
        const postCids = [...new Set([cid, ...cidList.filter(c => /^-?\d+$/.test(String(c)))])];
        let r = { ok: false, status: 0, hit: false };
        for (const postCid of postCids) {
          for (const baseOrigin of origins) {
            r = await tryPost(baseOrigin, postCid);
            if (r.hit) break;
          }
          if (r.hit) break;
        }
        if (!r.hit) {
          const getCids = [...new Set([...cidList, normChain].filter(Boolean).map(String))];
          for (const getCid of getCids) {
            for (const baseOrigin of origins) {
              r = await tryGetDetail(baseOrigin, getCid);
              if (r.hit) break;
            }
            if (r.hit) break;
          }
        }
        if (r.hit && !isHidden()) {
          syncHeaderToken24h();
        }
      } finally {
        header24hFetchInFlight.delete(key);
      }
    });
  }

  function clearHeaderToken24hBadges(keepEl = null, keepHost = null) {
    for (const el of document.querySelectorAll?.('[data-xxbb-header-24h]') || []) {
      if (el !== keepEl) el.remove();
    }
    for (const hostEl of document.querySelectorAll?.('[data-xxbb-header-24h-host]') || []) {
      if (hostEl !== keepHost) hostEl.removeAttribute('data-xxbb-header-24h-host');
    }
  }

  function findTokenDetailInfoBar() {
    const curPath = typeof location !== 'undefined' ? String(location.pathname || '') : '';
    if (
      cachedInfoBar
      && cachedInfoBarPathname === curPath
      && cachedInfoBar.isConnected !== false
      && (cachedInfoBar.isConnected === true || (typeof document !== 'undefined' && document.body?.contains?.(cachedInfoBar)))
      && !cachedInfoBar.hidden
      && cachedInfoBar.style?.display !== 'none'
    ) {
      return cachedInfoBar;
    }
    const EXCLUDE_SEL = 'header, .footer-bar, [data-xxbb-sb-dock], [data-xxbb-sb], [data-xxbb-watchlist-bar], [data-xxbb-trade-pane], [data-xxbb-dashboard], [role="dialog"], [aria-modal="true"]';
    const CHART_TOOLBAR_RE = /(?:\bIndicators\b|气泡|线条|\bBubbles\b|\bLines\b)/i;
    const MULTI_TF_RE = /\b(?:1s|5s|15s|30s)\b[\s\S]{0,40}\b(?:1m|5m|15m|1h)\b/i;
    const isExcluded = el => Boolean(!el || el.closest?.(EXCLUDE_SEL));
    const csFn = typeof getComputedStyle === 'function' ? getComputedStyle : null;
    const isHorizontalFlex = el => {
      const cls = String(el?.className || '');
      if (csFn) {
        try {
          const cs = csFn(el);
          if (cs?.display === 'none' || cs?.visibility === 'hidden') return false;
          if (cs?.display && cs.display.includes('flex')) {
            if (cs.flexDirection && cs.flexDirection.startsWith('column')) return false;
            return true;
          }
          if (cs?.display && cs.display !== 'flex' && cs.display !== 'inline-flex') {
            if (!/\bflex\b/.test(cls)) return false;
          }
        } catch {}
      }
      if (/\bflex-col\b/.test(cls) && !/\b(?:md:|lg:)?flex-row\b/.test(cls)) return false;
      return /\bflex\b/.test(cls) || /\bflex-row\b/.test(cls);
    };
    const scoreInfoBar = (el, baseBoost = 0) => {
      if (!el || isExcluded(el)) return -1;
      if (el.querySelector?.('iframe[id^="tradingview_"], iframe[title="Financial Chart"], iframe[src*="tradingview"], table.w-full.table-fixed, [data-xxbb-sb-dock]')) return -1;
      const cls = String(el.className || '');
      if (/\bflex-col\b/.test(cls) && !/\b(?:md:|lg:)?flex-row\b/.test(cls)) return -1;
      const txt = String(el.textContent || '').trim();
      if (!txt || txt.length > 720) return -1;
      if (CHART_TOOLBAR_RE.test(txt) || MULTI_TF_RE.test(txt)) return -1;
      const hasStrongMetrics = /(?:MC|Mkt\s*Cap|Market\s*Cap|Liq|Liquidity|Tax|Fee|流动性|税费|手续费|\$[\d.,]+)/i.test(txt);
      const hasMetricsText = hasStrongMetrics || /(?:Vol|Volume|Price|市值|价格|成交)/i.test(txt);
      const hasH1 = Boolean(el.querySelector?.('h1'));
      if (!hasMetricsText && !hasH1) return -1;
      const r = el.getBoundingClientRect?.();
      if (r && ((r.height > 0 && r.height > 140) || (r.width > 0 && r.width < 180))) return -1;
      const flexRow = isHorizontalFlex(el);
      if (csFn) {
        try {
          const cs = csFn(el);
          if (cs?.display === 'none' || cs?.visibility === 'hidden') return -1;
          if (cs?.flexDirection && cs.flexDirection.startsWith('column')) return -1;
        } catch {}
      }
      let score = baseBoost;
      if (flexRow) score += 200;
      else score -= 80;
      if (hasStrongMetrics) score += 130;
      else if (hasMetricsText) score += 60;
      if (hasH1) score += 90;
      if (hasH1 && hasStrongMetrics) score += 60;
      if ((el.children?.length || 0) >= 2) score += 30;
      if (r && r.width >= 360) score += 30;
      if (r && r.width >= 600) score += 25;
      if (r && r.height > 0 && r.height <= 96) score += 25;
      if (!/\bflex-wrap\b/.test(cls)) score += 10;
      if (el.getAttribute?.('data-xxbb-token-bar') === 'true') score += 80;
      return score;
    };

    const chartFrame = findChartFrame();
    if (chartFrame) {
      let bestAll = null;
      let bestAllScore = -1;
      let cur = chartFrame.parentElement;
      for (let depth = 0; cur && cur !== document.body && cur !== root && depth < 8; depth++, cur = cur.parentElement) {
        let sib = cur.previousElementSibling;
        while (sib) {
          const s0 = scoreInfoBar(sib, 100 - depth * 6);
          if (s0 > bestAllScore) { bestAllScore = s0; bestAll = sib; }
          const sibFlex = isHorizontalFlex(sib);
          const sibRect = sib.getBoundingClientRect?.();
          const sibW = sibRect && Number.isFinite(sibRect.width) ? sibRect.width : 0;
          const innerBars = sib.querySelectorAll?.('div') || [];
          let inspected = 0;
          for (const inner of innerBars) {
            if (++inspected > 80) break;
            const innerRect = inner.getBoundingClientRect?.();
            const innerW = innerRect && Number.isFinite(innerRect.width) ? innerRect.width : 0;
            // Only boost inner over outer if outer is non-flex OR inner spans almost full width of outer
            const innerSpansFull = !sibW || !innerW || innerW >= sibW * 0.85;
            const innerBoost = (!sibFlex || innerSpansFull) ? (115 - depth * 6) : (85 - depth * 6);
            const s1 = scoreInfoBar(inner, innerBoost);
            if (s1 > bestAllScore) { bestAllScore = s1; bestAll = inner; }
          }
          sib = sib.previousElementSibling;
        }
      }
      if (bestAll && bestAllScore > 0) {
        cachedInfoBar = bestAll;
        cachedInfoBarPathname = curPath;
        return bestAll;
      }
    }

    const host = document.querySelector?.('main') || findPageRoot();
    const candPool = new Set();
    for (const h1El of host?.querySelectorAll?.('h1') || []) {
      let p = h1El.parentElement;
      for (let d = 0; d < 4 && p && p !== document.body && p !== root; d++, p = p.parentElement) candPool.add(p);
    }
    let inspected = 0;
    for (const cand of host?.querySelectorAll?.('div') || []) {
      if (++inspected > 400) break;
      candPool.add(cand);
    }
    let bestCand = null;
    let bestScore = -1;
    for (const cand of candPool) {
      let sc = scoreInfoBar(cand, 40);
      if (sc <= 0) continue;
      const candW = cand.getBoundingClientRect?.()?.width || 0;
      let anc = cand.parentElement;
      for (let up = 0; up < 3 && anc && anc !== host && anc !== document.body && anc !== root; up++, anc = anc.parentElement) {
        if (scoreInfoBar(anc, 40) > 0 && isHorizontalFlex(anc)) {
          const ancW = anc.getBoundingClientRect?.()?.width || 0;
          if (ancW && candW && ancW > candW * 1.15) {
            sc -= 50;
            break;
          }
        }
      }
      if (sc > bestScore) {
        bestScore = sc;
        bestCand = cand;
      }
    }
    cachedInfoBar = bestCand || null;
    cachedInfoBarPathname = curPath;
    return bestCand;
  }

  function syncHeaderToken24h() {
    const pathname = typeof location !== 'undefined' ? String(location.pathname || '') : '';
    const m = pathname.match(/\/token\/([^/]+)\/([^/?#]+)/i);
    if (!m || !state.allowed || state.mode === 'native' || state.opts?.headerToken24h === false) {
      clearHeaderToken24hBadges();
      return null;
    }
    let ch = '';
    let addr = '';
    try {
      ch = normalizeHeaderChainKey(decodeURIComponent(m[1]));
      addr = decodeURIComponent(m[2]).trim();
    } catch {
      clearHeaderToken24hBadges();
      return null;
    }
    const spec = readToken24hPctSpec(ch, addr);
    if (!spec) {
      clearHeaderToken24hBadges();
      nudgeHeaderFiberSync();
      scheduleHeaderToken24hFetch(ch, addr);
      return null;
    }
    const infoBar = findTokenDetailInfoBar();
    if (!infoBar) {
      clearHeaderToken24hBadges();
      return null;
    }
    let badge = infoBar.querySelector?.('[data-xxbb-header-24h="true"]') || null;
    clearHeaderToken24hBadges(badge, infoBar);
    if (infoBar.getAttribute?.('data-xxbb-header-24h-host') !== 'true') {
      infoBar.setAttribute?.('data-xxbb-header-24h-host', 'true');
    }
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'xxbb-header-24h';
      badge.setAttribute('data-xxbb-header-24h', 'true');
      badge.dataset.xxbbHeader24h = 'true';
      const lbl = document.createElement('span');
      lbl.className = 'xxbb-header-24h-lbl';
      lbl.textContent = '24h';
      const val = document.createElement('span');
      val.className = 'xxbb-header-24h-val';
      badge.append(lbl, val);
    }
    badge.dataset.dir = spec.dir;
    badge.dataset.down = String(spec.down);
    const valEl = badge.querySelector?.('.xxbb-header-24h-val');
    if (valEl && valEl.textContent !== spec.text) valEl.textContent = spec.text;
    if (badge.parentElement !== infoBar || infoBar.lastElementChild !== badge) {
      infoBar.append(badge);
    }
    return badge;
  }

  function syncUI() {
    ensureTrigger();
    ensureFooter();
    ensureQuickNav();
    ensureChartBar();
    syncHeaderToken24h();
    if (popoverOpen && renderPopover()) {
      positionPopover(lastAnchor);
    }
    syncChartPollTimer();
  }

  function dispatchTapEnabledEvent(enabled) {
    try {
      if (typeof document !== 'undefined' && typeof document.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        document.dispatchEvent(new CustomEvent('xxyy:tap-enabled', { detail: { enabled: Boolean(enabled) } }));
      }
    } catch {}
  }

  const ROOT_BASEDBOT_ATTRS = [
    'data-xxyy-basedbot-mode',
    'data-xxyy-basedbot-lang',
    'data-xxyy-basedbot-surface',
    'data-xxyy-basedbot-chart',
    'data-xxyy-basedbot-dashboard',
    'data-xxyy-basedbot-panels',
    'data-xxyy-basedbot-sidebar',
    'data-xxyy-basedbot-chart-density',
    'data-xxyy-basedbot-sidebar-collapsed',
    'data-xxyy-basedbot-view-zoom',
    'data-xxyy-basedbot-view-zoom-chart',
    'data-xxyy-basedbot-view-zoom-dashboard',
    'data-xxyy-basedbot-view-zoom-panels',
    'data-xxyy-basedbot-view-zoom-sidebar',
    'data-xxyy-basedbot-token-price-top',
    'data-xxyy-basedbot-native-pane',
    'data-xxyy-basedbot-trigger-preset'
  ];

  function watchBody() {
    if (!observersConnected) return;
    if (document.body && observedBody !== document.body) {
      observedBody = document.body;
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-color-mode'] });
    }
  }

  function connectObservers() {
    if (observersConnected) {
      watchBody();
      return;
    }
    observersConnected = true;
    rootAttrObserver.observe(root, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode'] });
    rootSubtreeObserver.observe(root, { subtree: true, childList: true });
    watchBody();
  }

  function disconnectObservers() {
    observersConnected = false;
    observedBody = null;
    bodyObserver?.disconnect?.();
    rootAttrObserver?.disconnect?.();
    rootSubtreeObserver?.disconnect?.();
    chartWatchMut?.disconnect?.();
    chartWatchMut = null;
    chartFrameRef = null;
  }

  function teardownDisabled() {
    isExtensionDisabled = true;
    state.allowed = false;
    stopChartPoll();
    clearTimeout(scanTimer);
    scanTimer = 0;
    if (scanRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(scanRafId);
    }
    scanRafId = 0;
    clearAllNpTrackScrollGuards();
    disconnectObservers();

    cachedInfoBar = null;
    cachedInfoBarPathname = '';
    cachedTriggerHeader = null;
    cachedTriggerParent = null;
    cachedTriggerBefore = null;
    cachedFooterEl = null;
    chartLayoutDirty = true;
    invalidateNpPaneCache();

    syncStructAttr('header', 'data-xxbb-header', null, false);
    syncStructAttr('watchBar', 'data-xxbb-watchlist-bar', null, false);
    syncStructAttr('chartWrap', 'data-xxbb-chart-wrap', null, false);
    syncStructAttr('tradePane', 'data-xxbb-trade-pane', null, false);
    syncStructAttr('dash', 'data-xxbb-dashboard', null, false);
    tagActivityRows(document, false);
    clearHeaderToken24hBadges();

    const np = getNativePanePrefs();
    applyNativePaneStyles(np, false, state.language);
    syncNativeSplitPanes({ np, active: false, lang: state.language });
    if (typeof document !== 'undefined') {
      document.getElementById?.('xxbb-native-pane-style')?.remove?.();
    }

    closePopover(true);
    popoverHost?.remove?.();
    popoverHost = null;
    popoverShadow = null;
    popoverBox = null;
    lastAnchor = null;
    lastPopoverHtml = '';
    triggerHost?.remove?.();
    triggerHost = null;
    triggerRefs = null;
    floatingMode = false;
    rejectedHeader = null;
    footerHost?.remove?.();
    footerHost = null;
    footerRefs = null;
    quickNavHost?.remove?.();
    quickNavHost = null;
    quickNavSig = '';
    activeQuickNavKey = '';
    closeQuickNavPop();
    chartBarHost?.remove?.();
    chartBarHost = null;
    chartBarRefs = null;
    for (const stale of document.querySelectorAll?.('[data-xxyy-basedbot-trigger], [data-xxyy-basedbot-ui], [data-xxbb-footer-switch], [data-xxbb-quicknav], [data-xxbb-quicknav-pop]') || []) {
      stale.remove?.();
    }

    globalThis.xxBasedbotSidebarSync?.(false, state.language, state.opts);

    for (const aName of ROOT_BASEDBOT_ATTRS) {
      attr(root, aName, null);
    }
    if (root.attributes) {
      for (const a of [...root.attributes]) {
        const n = a?.name || '';
        if (n !== 'data-xxyy-basedbot-disabled' && (n.startsWith('data-xxyy-basedbot-') || n.startsWith('data-xxbb-np-'))) {
          root.removeAttribute?.(n);
        }
      }
    }
    if (root.dataset) {
      delete root.dataset.xxyyBasedbotTriggerPreset;
      delete root.dataset.xxyyBbSyncMetrics;
    }
    setElStyleProp(root, '--xx-view-ui-zoom', '');

    attr(root, 'data-xxyy-tap-disabled', 'true');
    attr(root, 'data-xxyy-basedbot-disabled', 'true');
    if (lastTapEnabledEmitted !== false) {
      lastTapEnabledEmitted = false;
      dispatchTapEnabledEvent(false);
    }
  }

  function apply() {
    if (!ready) return;
    if (state.opts?.enabled === false) {
      teardownDisabled();
      return;
    }
    isExtensionDisabled = false;
    const wasTapDisabled = lastTapEnabledEmitted === false
      || root.hasAttribute?.('data-xxyy-tap-disabled')
      || root.hasAttribute?.('data-xxyy-basedbot-disabled');
    attr(root, 'data-xxyy-tap-disabled', null);
    attr(root, 'data-xxyy-basedbot-disabled', null);
    if (wasTapDisabled) {
      lastTapEnabledEmitted = true;
      dispatchTapEnabledEvent(true);
    }
    connectObservers();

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
    setElStyleProp(root, '--xx-view-ui-zoom', zoomActive ? String(uiZoom) : '');

    const np = getNativePanePrefs();
    applyNativePaneStyles(np, isNativePaneActive(np), state.language);
    tagStructure();
    globalThis.xxBasedbotSidebarSync?.(root.hasAttribute('data-xxyy-basedbot-sidebar'), state.language, state.opts);
    syncUI();
  }

  function runScheduledScan() {
    if (!ready || isHidden() || state.opts?.enabled === false) return;
    tagStructure();
    globalThis.xxBasedbotSidebarSync?.(root.hasAttribute('data-xxyy-basedbot-sidebar'), state.language, state.opts);
    syncUI();
  }

  function scheduleScan(delay = 140) {
    if (state.opts?.enabled === false) return;
    if (scanTimer) {
      if (delay >= 140) return;
      clearTimeout(scanTimer);
    }
    scanTimer = setTimeout(() => {
      scanTimer = 0;
      if (!ready || isHidden() || state.opts?.enabled === false) return;
      if (typeof requestAnimationFrame === 'function') {
        if (!scanRafId) {
          scanRafId = requestAnimationFrame(() => {
            scanRafId = 0;
            runScheduledScan();
          });
        }
      } else {
        runScheduledScan();
      }
    }, delay);
  }

  const bodyObserver = new MutationObserver(() => {
    if (state.opts?.enabled === false) return;
    invalidateDarkPageCache();
    apply();
  });
  const rootAttrObserver = new MutationObserver(() => {
    if (state.opts?.enabled === false) return;
    invalidateDarkPageCache();
    apply();
  });
  const rootSubtreeObserver = new MutationObserver(records => {
    if (state.opts?.enabled === false) return;
    if (location.href !== lastHref) {
      lastHref = location.href;
      cachedInfoBar = null;
      cachedInfoBarPathname = '';
      cachedTriggerHeader = null;
      cachedTriggerParent = null;
      cachedTriggerBefore = null;
      cachedFooterEl = null;
      chartLayoutDirty = true;
      invalidateNpPaneCache();
      if (!isHidden()) scheduleScan(16);
      return;
    }
    if (isHidden()) return;
    if (!Array.isArray(records) || records.length === 0 || records.some(r => !isOwnMutRecord(r))) {
      if (!Array.isArray(records) || records.length === 0 || records.some(r => !isOwnMutRecord(r) && !r.target?.closest?.('[data-xxbb-np-row="true"], tbody'))) {
        npStructureDirty = true;
      }
      scheduleScan(root.hasAttribute('data-xxyy-basedbot-sidebar') && !document.querySelector('[data-xxbb-sb-dock]') ? 16 : 90);
    }
  });
  if (globalThis.xxBasedbotPrefs?.isEnabled?.() !== false) {
    connectObservers();
  }
  root.addEventListener?.('xxbb:spa-nav', () => {
    if (state.opts?.enabled === false) return;
    cachedInfoBar = null;
    cachedInfoBarPathname = '';
    chartLayoutDirty = true;
    invalidateNpPaneCache();
    if (!isHidden()) scheduleScan(16);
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
      || (footerHost && path.includes(footerHost))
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
        globalThis.xxBasedbotPrefs?.mode(state.mode === 'native' ? 'xxyy' : 'native');
      } else {
        togglePopover(triggerHost);
      }
    }
  }, true);

  window.addEventListener?.('resize', () => {
    if (state.opts?.enabled === false) return;
    rejectedHeader = null;
    cachedTriggerHeader = null;
    cachedTriggerParent = null;
    cachedTriggerBefore = null;
    chartLayoutDirty = true;
    if (popoverOpen) positionPopover(lastAnchor);
    if (quickNavPopHost) positionQuickNavPop(quickNavPopHost, quickNavPopAnchor);
    ensureTrigger();
    ensureFooter();
    ensureQuickNav();
    ensureChartBar();
  });
  window.addEventListener?.('popstate', () => {
    if (state.opts?.enabled === false) return;
    lastHref = location.href;
    cachedInfoBar = null;
    cachedInfoBarPathname = '';
    chartLayoutDirty = true;
    invalidateNpPaneCache();
    if (!isHidden()) scheduleScan(60);
  });
  window.addEventListener?.('hashchange', () => {
    if (state.opts?.enabled === false) return;
    lastHref = location.href;
    cachedInfoBar = null;
    cachedInfoBarPathname = '';
    chartLayoutDirty = true;
    invalidateNpPaneCache();
    if (!isHidden()) scheduleScan(60);
  });
  window.addEventListener?.('xxbb:tok-metrics-updated', () => {
    if (state.opts?.enabled === false) return;
    if (!isHidden()) {
      syncHeaderToken24h();
      syncNativeSplitPanes({ useCache: true });
    }
  });
  window.addEventListener?.('storage', ev => {
    if (state.opts?.enabled === false) return;
    if (!ev || !ev.key || ev.key === 'xxyy_basedbot_metrics' || ev.key.startsWith('tsnap:v1:')) {
      if (!isHidden()) {
        syncHeaderToken24h();
        syncNativeSplitPanes({ useCache: true });
      }
    }
  });
  window.addEventListener?.('message', ev => {
    if (state.opts?.enabled === false) return;
    try {
      const expectedOrigin = typeof location !== 'undefined' ? location.origin : '';
      if (!expectedOrigin || expectedOrigin === 'null' || ev?.origin !== expectedOrigin) return;
      const d = ev?.data;
      if (!d || typeof d !== 'object' || d.__xxbbTap !== 1 || d.v !== 1 || d.status !== 200 || !d.body) return;
      const p = String(d.path || '');
      if (
        d.transport !== 'ws' && d.transport !== 'sse'
        && !p.startsWith('/api/token') && !p.startsWith('/api/pulse/')
        && !p.startsWith('/api/watchlist') && !p.startsWith('/api/tracker/')
        && !p.startsWith('/api/monitor')
      ) return;
      const pathname = typeof location !== 'undefined' ? String(location.pathname || '') : '';
      const tm = pathname.match(/\/token\/([^/]+)\/([^/?#]+)/i);
      const curCh = tm ? normalizeHeaderChainKey(decodeURIComponent(tm[1])) : '';
      const curAddr = tm ? decodeURIComponent(tm[2]).trim() : '';
      const prevSeq = header24hMemUpdateSeq;
      const hitCur = ingestHeader24hPayload(d.body, curCh, curAddr);
      if (!isHidden()) {
        if (hitCur && curAddr) syncHeaderToken24h();
        if (header24hMemUpdateSeq !== prevSeq) syncNativeSplitPanes({ useCache: true });
      }
    } catch {}
  });
  function markActiveTerminalSite() {
    if (state.opts?.enabled === false) return;
    try {
      if (!isHidden() && typeof chrome !== 'undefined' && chrome.storage?.local?.set) {
        chrome.storage.local.set({ active_terminal_site: 'basedbot', active_terminal_ts: Date.now() });
      }
    } catch {}
  }

  window.addEventListener?.('focus', markActiveTerminalSite);
  document.addEventListener?.('visibilitychange', () => {
    if (state.opts?.enabled === false) return;
    if (isHidden()) {
      stopChartPoll();
      clearTimeout(scanTimer);
      scanTimer = 0;
      if (scanRafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(scanRafId);
      scanRafId = 0;
    } else if (ready) {
      markActiveTerminalSite();
      apply();
    }
  });
  window.addEventListener?.('pagehide', () => {
    stopChartPoll();
    clearTimeout(scanTimer);
    scanTimer = 0;
    if (scanRafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(scanRafId);
    scanRafId = 0;
    clearAllNpTrackScrollGuards();
    chartWatchMut?.disconnect?.();
    chartWatchMut = null;
    chartFrameRef = null;
  });
  window.addEventListener?.('pageshow', () => {
    if (state.opts?.enabled === false) return;
    if (ready && !isHidden()) apply();
  });
  forced.addEventListener?.('change', () => {
    if (state.opts?.enabled === false) return;
    apply();
  });

  globalThis.xxBasedbotSync = () => apply();
  globalThis.xxBasedbotUiHelpers = { ...(globalThis.xxBasedbotUiHelpers || {}), syncHeaderToken24h };

  globalThis.xxBasedbotPrefs?.watch((m, l, choices, options) => {
    state.mode = m;
    state.language = l;
    state.parts = choices;
    state.opts = options || { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, nativePane: resolveCleanNativePaneHelper(globalThis.xxBasedbotPrefs.DEFAULT_NATIVE_PANE), ...globalThis.xxBasedbotPrefs.defaults };
    ready = true;
    apply();
  });
})();
