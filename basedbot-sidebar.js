/* Multi-column customizable Liquid Glass sidebar for BasedBot (https://basedbot.app).
   Supports Monitor, Track (buy/sell/transfer + native chain-unit filters),
   Watchlist/Favorites, X/Social, Hot/Trending (/api/tokens), and Recent (xxyy_basedbot_recent_v1). */
(() => {
  const compact = s => (s || '').replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, '').replace(/\s+/g, ' ').trim();
  const escapeRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const clampColWidth = (w, fallback = 288) => {
    if (w === undefined || w === null || w === '' || typeof w === 'boolean') return fallback;
    const n = Math.round(Number(w));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(200, Math.min(620, n));
  };

  const BASEDBOT_ORIGIN = 'https://basedbot.app';
  const WARM_CACHE_KEY = 'xxyy_basedbot_warm_v1';
  const CACHE_KEY = 'xxyy_basedbot_sb_cache_v1';
  const RECENT_CACHE_KEY = 'xxyy_basedbot_recent_v1';
  const CHAIN_IDS_CACHE_KEY = 'xxyy_basedbot_chain_ids_v1';
  const WARM_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
  const AGE_REFRESH_MS = 15000;

  const OWN_MUT_SEL = '[data-xxbb-sb-dock],[data-xxbb-sb-root],[data-xxbb-sb],[data-xxbb-sb-frame],[data-xxbb-spa-temp],[data-xxyy-basedbot-trigger],[data-xxyy-basedbot-popover-host],[data-xxyy-basedbot-ui]';

  function isOwnMutRecord(r) {
    if (!r) return false;
    const isOwnNode = n => Boolean(n && n.nodeType === 1 && (n.matches?.(OWN_MUT_SEL) || n.closest?.(OWN_MUT_SEL)));
    if (isOwnNode(r.target)) return true;
    for (const n of r.addedNodes || []) {
      if (isOwnNode(n)) return true;
    }
    for (const n of r.removedNodes || []) {
      if (isOwnNode(n)) return true;
    }
    return false;
  }

  // Verified BasedBot chains & native units from live module 328 on https://basedbot.app
  const BASEDBOT_CHAIN_UNITS = {
    robinhood: 'ETH',
    solana: 'SOL',
    sol: 'SOL',
    elysium: 'HYPE',
    ely: 'LAVA',
    lava: 'LAVA',
    base: 'ETH',
    bsc: 'BNB',
    bnb: 'BNB',
    eth: 'ETH',
    ethereum: 'ETH',
    arc: 'USDC',
    hyperevm: 'HYPE',
    hype: 'HYPE',
    stable: 'USDT',
    monad: 'MON',
    tempo: 'USDC',
    avalanche: 'AVAX',
    avax: 'AVAX',
    abstract: 'ETH',
    megaeth: 'ETH',
    arbitrum: 'ETH',
    arb: 'ETH',
    ink: 'ETH',
    unichain: 'ETH',
    story: 'IP',
    plasma: 'XPL',
    xlayer: 'OKB',
    okb: 'OKB'
  };

  const BASEDBOT_SUPPORTED_CHAINS = [
    'solana', 'base', 'bsc', 'eth', 'elysium', 'robinhood', 'arbitrum', 'avalanche',
    'monad', 'arc', 'stable', 'hyperevm', 'tempo', 'abstract', 'megaeth', 'ink',
    'unichain', 'story', 'plasma', 'xlayer'
  ];

  const BASEDBOT_CHAIN_LABELS = {
    auto: { zh: '随页', en: 'Auto', badge: 'Auto' },
    all: { zh: '全链', en: 'All', badge: 'All' },
    robinhood: { zh: 'Robinhood', en: 'Robinhood', badge: 'RBH' },
    solana: { zh: 'Solana', en: 'Solana', badge: 'SOL' },
    elysium: { zh: 'Elysium', en: 'Elysium', badge: 'ELY' },
    base: { zh: 'Base', en: 'Base', badge: 'Base' },
    bsc: { zh: 'BNB Chain', en: 'BNB Chain', badge: 'BSC' },
    eth: { zh: 'Ethereum', en: 'Ethereum', badge: 'ETH' },
    arc: { zh: 'Arc', en: 'Arc', badge: 'Arc' },
    hyperevm: { zh: 'HyperEVM', en: 'HyperEVM', badge: 'HYPE' },
    stable: { zh: 'Stable', en: 'Stable', badge: 'Stable' },
    monad: { zh: 'Monad', en: 'Monad', badge: 'Monad' },
    tempo: { zh: 'Tempo', en: 'Tempo', badge: 'Tempo' },
    avalanche: { zh: 'Avalanche', en: 'Avalanche', badge: 'AVAX' },
    abstract: { zh: 'Abstract', en: 'Abstract', badge: 'ABS' },
    megaeth: { zh: 'MegaETH', en: 'MegaETH', badge: 'MEGA' },
    arbitrum: { zh: 'Arbitrum', en: 'Arbitrum', badge: 'ARB' },
    ink: { zh: 'Ink', en: 'Ink', badge: 'Ink' },
    unichain: { zh: 'UniChain', en: 'UniChain', badge: 'Uni' },
    story: { zh: 'Story', en: 'Story', badge: 'Story' },
    plasma: { zh: 'Plasma', en: 'Plasma', badge: 'Plasma' },
    xlayer: { zh: 'X Layer', en: 'X Layer', badge: 'XLayer' }
  };

  // All 20 canonical BasedBot chain IDs verified from live BasedBot frontend module 328
  const BASEDBOT_CHAIN_ID_KNOWN = Object.freeze({
    solana: -1,
    eth: 1,
    bsc: 56,
    unichain: 130,
    monad: 143,
    xlayer: 196,
    stable: 988,
    story: 1514,
    abstract: 2741,
    tempo: 4217,
    megaeth: 4326,
    robinhood: 4663,
    arc: 5042,
    base: 8453,
    plasma: 9745,
    arbitrum: 42161,
    avalanche: 43114,
    ink: 57073,
    elysium: 99901,
    hyperevm: 645749
  });
  const discoveredChainIds = new Map(Object.entries(BASEDBOT_CHAIN_ID_KNOWN));
  const chainIdToSlug = new Map(Object.entries(BASEDBOT_CHAIN_ID_KNOWN).map(([slug, id]) => [String(id), slug]));

  function normalizeBasedbotChainKey(raw = '') {
    const s = String(raw ?? '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return '';
    if (s === 'auto' || s === 'follow' || s === 'page') return 'auto';
    if (s === 'all') return 'all';
    if (s === 'sol' || s === 'solana') return 'solana';
    if (s === 'bnb' || s === 'bsc' || s === 'bnbchain') return 'bsc';
    if (s === 'ethereum' || s === 'eth') return 'eth';
    if (s === 'ely' || s === 'lava' || s === 'elysium') return 'elysium';
    if (s === 'arb' || s === 'arbitrum') return 'arbitrum';
    if (s === 'avax' || s === 'avalanche') return 'avalanche';
    if (s === 'rbh' || s === 'robinhood') return 'robinhood';
    if (s === 'uni' || s === 'unichain') return 'unichain';
    if (s === 'abs' || s === 'abstract') return 'abstract';
    if (s === 'hype' || s === 'hyperevm') return 'hyperevm';
    if (s === 'x_layer' || s === 'x-layer' || s === 'xlayer' || s === 'okb') return 'xlayer';
    if (/^-?\d+$/.test(s) && chainIdToSlug.has(s)) return chainIdToSlug.get(s);
    return s;
  }

  try {
    if (typeof localStorage !== 'undefined') {
      const savedIds = JSON.parse(localStorage.getItem(CHAIN_IDS_CACHE_KEY) || '{}');
      let healNeeded = false;
      if (savedIds && typeof savedIds === 'object') {
        for (const [k, v] of Object.entries(savedIds)) {
          const slug = normalizeBasedbotChainKey(k);
          const idNum = Number(v);
          if (!slug || !Number.isFinite(idNum) || idNum === 0) continue;
          // Never overwrite canonical known chainIds (prevents poisoned 9745->elysium entries)
          if (Object.hasOwn(BASEDBOT_CHAIN_ID_KNOWN, slug)) {
            if (idNum !== BASEDBOT_CHAIN_ID_KNOWN[slug]) healNeeded = true;
            continue;
          }
          discoveredChainIds.set(slug, idNum);
          chainIdToSlug.set(String(idNum), slug);
        }
      }
      if (healNeeded) {
        localStorage.setItem(CHAIN_IDS_CACHE_KEY, JSON.stringify(Object.fromEntries(discoveredChainIds)));
      }
    }
  } catch {}

  function recordDiscoveredChainId(chainSlug, chainId) {
    const slug = normalizeBasedbotChainKey(chainSlug);
    const idNum = Number(chainId);
    if (!slug || slug === 'auto' || slug === 'all' || !Number.isFinite(idNum) || idNum === 0) return;
    if (Object.hasOwn(BASEDBOT_CHAIN_ID_KNOWN, slug)) return;
    const prev = discoveredChainIds.get(slug);
    discoveredChainIds.set(slug, idNum);
    chainIdToSlug.set(String(idNum), slug);
    if (prev !== idNum) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(CHAIN_IDS_CACHE_KEY, JSON.stringify(Object.fromEntries(discoveredChainIds)));
        }
      } catch {}
    }
  }

  function detectBasedbotChain(pathname = '', search = '') {
    const p = String(pathname || '');
    const mTok = p.match(/\/token\/([a-z0-9_-]{2,24})\//i);
    if (mTok) return normalizeBasedbotChainKey(mTok[1]);
    const mPulse = p.match(/\/pulse\/([a-z0-9_-]{2,24})/i);
    if (mPulse) return normalizeBasedbotChainKey(mPulse[1]);
    try {
      const qChain = new URLSearchParams(String(search || '')).get('chain');
      if (qChain) {
        if (/^-?\d+$/.test(qChain) && chainIdToSlug.has(qChain)) return chainIdToSlug.get(qChain);
        const normQ = normalizeBasedbotChainKey(qChain);
        if (normQ && Object.hasOwn(BASEDBOT_CHAIN_UNITS, normQ)) return normQ;
      }
    } catch {}
    for (const rawSeg of p.split('/')) {
      const norm = normalizeBasedbotChainKey(rawSeg);
      if (norm && Object.hasOwn(BASEDBOT_CHAIN_UNITS, norm)) return norm;
    }
    return '';
  }

  function unitForBasedbotChain(chainOrPath = '', search = '') {
    const raw = String(chainOrPath || '').trim();
    if (!raw) return '';
    if (/^(?:ely|lava)(?:\/eth)?$/i.test(raw)) return 'LAVA';
    const isPath = raw.startsWith('/') || raw.includes('?') || Boolean(search) || /^https?:\/\//i.test(raw);
    const chain = isPath ? detectBasedbotChain(raw, search) : normalizeBasedbotChainKey(raw);
    if (!chain) return '';
    return BASEDBOT_CHAIN_UNITS[chain] || chain.toUpperCase();
  }

  function acceptedUnitsForBasedbotChain(chainOrPath = '', search = '') {
    const u = unitForBasedbotChain(chainOrPath, search);
    if (!u) return null;
    if (u === 'LAVA' || u === 'ELY') return new Set(['LAVA', 'ELY', 'HYPE', 'KNTQ', 'ETH', 'WETH']);
    if (u === 'HYPE') return new Set(['HYPE', 'WHYPE', 'LAVA', 'ELY', 'ETH', 'WETH', 'KNTQ']);
    if (u === 'SOL') return new Set(['SOL', 'WSOL']);
    if (u === 'BNB') return new Set(['BNB', 'WBNB']);
    if (u === 'ETH') return new Set(['ETH', 'WETH']);
    if (u === 'OKB') return new Set(['OKB', 'WOKB']);
    if (u === 'MON') return new Set(['MON', 'WMON']);
    if (u === 'USDT0' || u === 'USDT') return new Set(['USDT0', 'USDT']);
    if (u === 'USDC') return new Set(['USDC', 'USDC.E']);
    return new Set([u]);
  }

  function filterItemsByBasedbotChain(items, chain) {
    const list = Array.isArray(items) ? items : [];
    const target = normalizeBasedbotChainKey(chain || '');
    if (!target || target === 'all') return list;
    return list.filter(item => {
      if (!item || typeof item !== 'object') return false;
      const ic = normalizeBasedbotChainKey(item.chain || detectBasedbotChain(item.href || ''));
      if (!ic) return true;
      return ic === target;
    });
  }

  function sanitizeUrl(rawUrl, baseOrigin = '') {
    const s = String(rawUrl || '').trim();
    if (!s || /^(?:data|blob|javascript|vbscript):/i.test(s)) return '';
    try {
      const origin = baseOrigin || (typeof location !== 'undefined' && location.origin && location.origin !== 'null' ? location.origin : BASEDBOT_ORIGIN);
      const u = new URL(s, origin);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
      return u.href;
    } catch {
      return '';
    }
  }

  function parseTokenHref(href = '', chainHint = '') {
    const s = String(href || '').trim();
    const m = s.match(/\/token\/([a-z0-9_-]{2,24})\/([^/?#]+)/i);
    if (m) {
      const chain = normalizeBasedbotChainKey(m[1]);
      const addr = m[2];
      return { chain, addr, key: chain + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr) };
    }
    const ch = normalizeBasedbotChainKey(chainHint);
    return { chain: ch, addr: '', key: s.split(/[?#]/)[0].toLowerCase() };
  }

  function shortAddr(addr) {
    const s = String(addr || '').trim();
    if (s.length <= 12) return s;
    return s.slice(0, 6) + '…' + s.slice(-4);
  }

  function extractWalletAddr(input) {
    if (typeof input !== 'string') return '';
    const clean = input.split(/[?#]/)[0].trim();
    if (!clean) return '';
    const mEvm = clean.match(/\b(0x[0-9a-f]{40})\b/i);
    if (mEvm) return mEvm[1];
    const mSol = clean.match(/\b([1-9A-HJ-NP-Za-km-z]{32,44})\b/);
    if (mSol) return mSol[1];
    return '';
  }

  function formatCompactUsd(val) {
    if (typeof val === 'string' && /^\$/.test(val.trim())) return val.trim();
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return '';
    const trim = s => s.replace(/(\.\d*[1-9])0+$/, '$1').replace(/\.0+$/, '');
    if (n >= 1e9) return '$' + trim((n / 1e9).toFixed(2)) + 'B';
    if (n >= 1e6) return '$' + trim((n / 1e6).toFixed(2)) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    if (n >= 1) return '$' + trim(n.toFixed(2));
    return '$' + Number(n.toPrecision(3));
  }

  function parsePctValue(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return null;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const s = String(raw).trim();
    if (!s || /^(?:--|—|-|null|undefined|nan|infinity)$/i.test(s)) return null;
    const cleaned = s.endsWith('%') ? s.slice(0, -1).trim() : s;
    const n = Number(cleaned.replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }

  function formatPct(num) {
    if (num === null || num === undefined || !Number.isFinite(num)) return '';
    if (num === 0) return '0%';
    const sign = num > 0 ? '+' : '';
    const abs = Math.abs(num);
    if (abs >= 1000) return sign + Math.round(num) + '%';
    if (abs >= 100) return sign + num.toFixed(1).replace(/\.0$/, '') + '%';
    return sign + num.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1') + '%';
  }

  function formatAgeFromTimestamp(ts, nowSec = Math.floor(Date.now() / 1000)) {
    const n = Number(ts);
    if (!Number.isFinite(n) || n <= 0) return '';
    const tsSec = n > 1e12 ? Math.floor(n / 1000) : Math.floor(n);
    const diff = Math.max(0, nowSec - tsSec);
    if (diff < 60) return diff + 's';
    if (diff < 3600) return Math.floor(diff / 60) + 'm';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h';
    if (diff < 86400 * 365) return Math.floor(diff / 86400) + 'd';
    return Math.floor(diff / (86400 * 365)) + 'y';
  }

  function parseTimestampMs(raw) {
    if (raw === null || raw === undefined || raw === '') return 0;
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw) || raw <= 0) return 0;
      return raw > 1e12 ? Math.floor(raw) : Math.floor(raw * 1000);
    }
    const s = String(raw).trim();
    if (!s) return 0;
    if (/^\d+(?:\.\d+)?$/.test(s)) {
      const n = Number(s);
      if (!Number.isFinite(n) || n <= 0) return 0;
      return n > 1e12 ? Math.floor(n) : Math.floor(n * 1000);
    }
    const parsed = Date.parse(/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(s) ? (s.replace(/\s+/, 'T') + 'Z') : s);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }

  function resolveItemDisplayAge(item, nowMs = Date.now()) {
    if (!item || typeof item !== 'object') return '';
    const tsMs = Number(item.tsMs) || parseTimestampMs(item.ts || item.createdAt || item.timestamp || 0);
    if (tsMs > 0) return formatAgeFromTimestamp(tsMs, Math.floor(nowMs / 1000));
    return String(item.age || item.ago || '').trim();
  }

  // Track action & amount parsing
  const TR_SIDES = ['buy', 'sell', 'transfer_in', 'transfer_out'];

  function resolveTrackActionKey(itemOrSide) {
    if (!itemOrSide) return '';
    if (typeof itemOrSide === 'object') {
      const fromText = resolveTrackActionKey(compact(itemOrSide.sideText || itemOrSide.action || ''));
      if (fromText) return fromText;
      const d = String(itemOrSide.side || itemOrSide.dir || '').trim().toLowerCase();
      if (d === 'buy' || d === 'sell' || d === 'transfer_in' || d === 'transfer_out' || d === 'transfer') return d;
      return '';
    }
    const s = compact(String(itemOrSide));
    if (!s) return '';
    if (/(?:卖出|卖单|减仓|清仓|\bsell\b|\bsold\b)/i.test(s) || /^卖$/.test(s)) return 'sell';
    if (/(?:转入|接收|收款|transfer[\s_-]*in|receive[d]?|deposit)/i.test(s)) return 'transfer_in';
    if (/(?:转出|发送|transfer[\s_-]*out|\bsend\b|\bsent\b|withdraw)/i.test(s)) return 'transfer_out';
    if (/(?:转账|\btransfer\b)/i.test(s)) return 'transfer';
    if (/(?:买入|买单|建仓|加仓|\bbuy\b|\bbought\b)/i.test(s) || /^买$/.test(s)) return 'buy';
    return '';
  }

  function normalizeTrackSide(itemOrSide) {
    const k = resolveTrackActionKey(itemOrSide);
    if (k === 'transfer_in' || k === 'transfer_out' || k === 'transfer') return 'transfer';
    return k;
  }

  function parseTrackNativeAmount(amountText, expectedUnit = '') {
    const raw = compact(String(amountText ?? ''));
    if (!raw) return null;
    const allowed = expectedUnit
      ? (acceptedUnitsForBasedbotChain(expectedUnit) || new Set([String(expectedUnit).trim().toUpperCase()]))
      : null;
    const re = /([+-]?\d[\d,]*(?:\.\d+)?)\s*([KMB])?\s*(WSOL|SOL|WBNB|BNB|WETH|ETH|WOKB|OKB|WMON|USDC|USDT0|USDT|ELY|LAVA|HYPE|AVAX|MON|USD|IP|XPL)\b/gi;
    let match;
    while ((match = re.exec(raw)) !== null) {
      const prefix = raw.slice(Math.max(0, match.index - 2), match.index);
      if (/[$¥€]/.test(prefix)) continue;
      const unit = match[3].toUpperCase();
      if (allowed && !allowed.has(unit)) continue;
      const num = Number(match[1].replace(/,/g, ''));
      if (!Number.isFinite(num) || num < 0) continue;
      const mult = match[2] ? ({ K: 1e3, M: 1e6, B: 1e9 }[match[2].toUpperCase()] || 1) : 1;
      return num * mult;
    }
    return null;
  }

  function filterTrackItems(items, trFilter, expectedUnit = '') {
    const list = Array.isArray(items) ? items : [];
    if (!trFilter || typeof trFilter !== 'object') return list;
    let sidesSet;
    let allSidesSelected = false;
    if (Array.isArray(trFilter.sides)) {
      sidesSet = new Set(trFilter.sides.filter(s => TR_SIDES.includes(s)));
      if (sidesSet.size === 0) return [];
      allSidesSelected = sidesSet.size === TR_SIDES.length;
    } else {
      allSidesSelected = true;
      sidesSet = new Set(TR_SIDES);
    }
    const amtActive = typeof trFilter.amtOn === 'boolean' ? trFilter.amtOn : true;
    const minStr = String(trFilter.minAmt ?? '').trim();
    const minNum = minStr === '' ? NaN : Number(minStr);
    const hasMin = amtActive && minStr !== '' && Number.isFinite(minNum) && minNum > 0;
    if (allSidesSelected && !hasMin) return list;

    return list.filter(item => {
      if (!item || typeof item !== 'object') return false;
      if (!allSidesSelected) {
        const actKey = resolveTrackActionKey(item);
        if (actKey === 'transfer') {
          if (!sidesSet.has('transfer_in') && !sidesSet.has('transfer_out')) return false;
        } else if (!actKey || !sidesSet.has(actKey)) {
          return false;
        }
      }
      if (hasMin) {
        let amt = parseTrackNativeAmount(item.amount, expectedUnit);
        if (amt === null && Number.isFinite(item.nativeAmount) && item.nativeAmount >= 0) {
          const itemUnit = String(item.nativeUnit || '').toUpperCase();
          const allowed = expectedUnit ? (acceptedUnitsForBasedbotChain(expectedUnit) || new Set([String(expectedUnit).toUpperCase()])) : null;
          if (!allowed || !itemUnit || allowed.has(itemUnit)) amt = item.nativeAmount;
        }
        if (amt === null || !Number.isFinite(amt) || amt < minNum) return false;
      }
      return true;
    });
  }

  // Token period sorting (5m / 1h / 24h)
  const TOKEN_SORT_PERIODS = ['5m', '1h', '24h'];
  const TOKEN_SORT_DIRS = ['none', 'desc', 'asc'];
  const TOKEN_FEED_SET = new Set(['monitor', 'fav', 'trending', 'recent']);

  function normalizeTokSortSpec(raw) {
    const period = TOKEN_SORT_PERIODS.includes(raw?.period) ? raw.period : '24h';
    const dir = TOKEN_SORT_DIRS.includes(raw?.dir) ? raw.dir : 'none';
    return { period, dir };
  }

  function readNativeDiscoverTimeframe() {
    try {
      if (typeof localStorage === 'undefined') return '24h';
      const raw = localStorage.getItem('discover_panel_timeframe');
      if (!raw) return '24h';
      let v = raw;
      try { v = JSON.parse(raw); } catch {}
      v = String(v || '').trim();
      return TOKEN_SORT_PERIODS.includes(v) ? v : '24h';
    } catch {
      return '24h';
    }
  }

  function nativeDefaultTokSort(feedKey) {
    return { period: feedKey === 'trending' ? readNativeDiscoverTimeframe() : '24h', dir: 'none' };
  }

  function resolveTokenDisplayPct(item, period = '24h') {
    const p = TOKEN_SORT_PERIODS.includes(period) ? period : '24h';
    const empty = { text: '', pct: '', value: '', num: NaN, down: false, pctDown: false, missing: true, period: p, toString() { return ''; } };
    if (!item || typeof item !== 'object') return empty;

    let rawVal;
    if (p === '5m') rawVal = item.pct5m ?? item.pcts?.['5m'] ?? item.priceChange5m ?? item.change5m;
    else if (p === '1h') rawVal = item.pct1h ?? item.pcts?.['1h'] ?? item.priceChange1h ?? item.change1h;
    else rawVal = item.pct24h ?? item.pcts?.['24h'] ?? item.priceChange24h ?? item.change24h;

    if ((rawVal === undefined || rawVal === null || rawVal === '') && p === '24h') {
      if (typeof item.pct === 'string' && item.pct.trim()) rawVal = item.pct;
      else if (typeof item.value === 'string' && item.value.trim().endsWith('%')) rawVal = item.value;
    }

    const num = parsePctValue(rawVal);
    if (num === null || !Number.isFinite(num)) return empty;
    const text = formatPct(num);
    const down = num < 0 || text.startsWith('-');
    return { text, pct: text, value: text, num, down, pctDown: down, missing: false, period: p, toString() { return text; } };
  }

  function sortTokenItems(items, tokSort) {
    const list = Array.isArray(items) ? items.slice() : [];
    const { period, dir } = normalizeTokSortSpec(tokSort);
    if (dir === 'none' || list.length <= 1) return list;
    return list
      .map((item, idx) => {
        const res = resolveTokenDisplayPct(item, period);
        return { item, idx, num: (!res.missing && Number.isFinite(res.num)) ? res.num : NaN };
      })
      .sort((a, b) => {
        const aMissing = Number.isNaN(a.num);
        const bMissing = Number.isNaN(b.num);
        if (aMissing && bMissing) return a.idx - b.idx;
        if (aMissing) return 1;
        if (bMissing) return -1;
        const diff = dir === 'asc' ? (a.num - b.num) : (b.num - a.num);
        return diff !== 0 ? diff : (a.idx - b.idx);
      })
      .map(entry => entry.item);
  }

  // Stream merging
  function getStreamItemKey(item) {
    if (!item || typeof item !== 'object') return '';
    if (item.id) return String(item.id);
    if (item.txHash || item.tx_hash || item.hash) return 'tx:' + String(item.txHash || item.tx_hash || item.hash);
    if (item.kind === 'track') {
      return ['tr', item.chain || '', item.walletAddress || item.maker || '', item.side || '', item.symbol || '', item.amount || '', item.tsMs || item.time || ''].join('|');
    }
    if (item.kind === 'twitter') {
      return ['tw', item.tweetUrl || '', item.handle || item.author || '', item.tsMs || '', (item.body || '').slice(0, 48)].join('|');
    }
    const parsed = parseTokenHref(item.href || '', item.chain || '');
    return parsed.key || String(item.title || '');
  }

  function mergeStreamItems(prevItems, incomingItems, maxLen = 300, opts = {}) {
    const scopeChain = normalizeBasedbotChainKey(opts?.chain || '');
    const shouldFilterChain = Boolean(scopeChain && scopeChain !== 'all');
    const rawPrev = Array.isArray(prevItems) ? prevItems : [];
    const rawIncoming = Array.isArray(incomingItems) ? incomingItems : [];
    const prev = shouldFilterChain ? filterItemsByBasedbotChain(rawPrev, scopeChain) : rawPrev;
    const incoming = shouldFilterChain ? filterItemsByBasedbotChain(rawIncoming, scopeChain) : rawIncoming;
    const cap = maxLen == null ? 300 : Math.max(0, Number(maxLen) || 0);
    if (!cap) return { items: [], newKeys: [] };

    const items = [];
    const seen = new Set();
    if (opts && opts.appendOlder) {
      for (const it of [...prev, ...incoming]) {
        if (!it) continue;
        const k = getStreamItemKey(it);
        if (k && seen.has(k)) continue;
        if (k) seen.add(k);
        items.push(it);
        if (items.length >= cap) break;
      }
      return { items, newKeys: [] };
    }

    const prevKeySet = new Set();
    for (const it of prev) {
      const k = getStreamItemKey(it);
      if (k) prevKeySet.add(k);
    }
    const newKeys = [];
    for (const it of incoming) {
      if (!it) continue;
      const k = getStreamItemKey(it);
      if (k && seen.has(k)) continue;
      if (k) seen.add(k);
      items.push(it);
      if (prev.length > 0 && k && !prevKeySet.has(k)) newKeys.push(k);
      if (items.length >= cap) break;
    }
    if (items.length < cap) {
      for (const it of prev) {
        if (!it) continue;
        const k = getStreamItemKey(it);
        if (k && seen.has(k)) continue;
        if (k) seen.add(k);
        items.push(it);
        if (items.length >= cap) break;
      }
    }
    return { items, newKeys };
  }

  // Defensive BasedBot API payload parsers
  function extractArrayFromPayload(body) {
    if (!body) return null;
    if (Array.isArray(body)) return body;
    if (typeof body !== 'object') return null;
    if (Array.isArray(body.data)) return body.data;
    if (body.data && typeof body.data === 'object') {
      for (const k of ['tokens', 'list', 'items', 'rows', 'records', 'trades', 'posts', 'tweets', 'signals']) {
        if (Array.isArray(body.data[k])) return body.data[k];
      }
    }
    for (const k of ['tokens', 'trades', 'items', 'posts', 'list', 'rows', 'records', 'signals']) {
      if (Array.isArray(body[k])) return body[k];
    }
    return null;
  }

  function resolveBasedbotTokenIcon(raw) {
    if (!raw || typeof raw !== 'object') return '';
    const direct = sanitizeUrl(raw.icon_url || raw.iconUrl || raw.logo || raw.logoURI || raw.image || raw.avatar || raw.icon || raw.tokenLogo || raw.imageUrl || raw.token_image || '');
    if (direct) return direct;
    const uuid = String(raw.uuid || raw.tokenUuid || raw.token_uuid || '').trim();
    if (uuid && /^[a-z0-9_-]{8,}$/i.test(uuid)) {
      const mv = String(raw.media_version || raw.mediaVersion || '').trim();
      return `https://storage.basedbot.app/token/${encodeURIComponent(uuid)}/icon${mv ? ('?v=' + encodeURIComponent(mv)) : ''}`;
    }
    return '';
  }

  function cleanBasedbotDocTitle(rawTitle = '') {
    let s = compact(String(rawTitle || '').split('|')[0] || '');
    s = s.replace(/\s*[↑↓].*$/, '').trim();
    s = s.replace(/^\$[\d.,]+[KMBT]?\s*/i, '').trim();
    return s;
  }

  const TRACKED_WALLETS_CACHE_TTL_MS = 1500;
  let trackedWalletsCache = null;
  let trackedWalletsCacheAt = 0;
  let trackedWalletsCacheLen = -1;

  function invalidateTrackedWalletsCache() {
    trackedWalletsCache = null;
    trackedWalletsCacheAt = 0;
    trackedWalletsCacheLen = -1;
  }

  function readBasedbotTrackedWallets() {
    try {
      if (typeof localStorage === 'undefined' || typeof localStorage.length !== 'number') {
        return { addresses: [], walletMap: new Map() };
      }
      const now = Date.now();
      const lsLen = localStorage.length;
      if (trackedWalletsCache && (now - trackedWalletsCacheAt) < TRACKED_WALLETS_CACHE_TTL_MS && trackedWalletsCacheLen === lsLen) {
        return trackedWalletsCache;
      }
      const addresses = [];
      const seen = new Set();
      const walletMap = new Map();
      for (let i = 0; i < lsLen; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('trackerBoot:w:')) continue;
        try {
          const parsed = JSON.parse(localStorage.getItem(k) || 'null');
          const rows = Array.isArray(parsed?.d) ? parsed.d : (Array.isArray(parsed) ? parsed : []);
          for (const w of rows) {
            if (!w || typeof w !== 'object') continue;
            const addrs = Array.isArray(w.addresses) && w.addresses.length ? w.addresses : (w.address ? [w.address] : []);
            const label = compact((w.emoji ? (w.emoji + ' ') : '') + (w.label || w.name || w.remark || '')) || shortAddr(addrs[0] || '');
            const avatar = sanitizeUrl(w.image_url || w.avatar || '');
            for (const a of addrs) {
              const cleanA = String(a || '').trim();
              if (!cleanA) continue;
              const normA = /^0x/i.test(cleanA) ? cleanA.toLowerCase() : cleanA;
              if (!seen.has(normA)) {
                seen.add(normA);
                addresses.push(cleanA);
              }
              walletMap.set(normA, { address: cleanA, label, avatar });
            }
          }
        } catch {}
      }
      const res = { addresses, walletMap };
      trackedWalletsCache = res;
      trackedWalletsCacheAt = now;
      trackedWalletsCacheLen = lsLen;
      return res;
    } catch {}
    return { addresses: [], walletMap: new Map() };
  }

  const X_HANDLE_NON_KEYS = new Set([
    'version', 'v', 'updatedat', 'updated_at', 'enabled', 'paused', 'filters', 'mode',
    'view', 'quickbuy', 'quick_buy', 'quickbuymode', 'quick_buy_mode', 'handles',
    'followedhandles', 'followinghandles', 'accounts', 'socials', 'followedaccounts',
    'xhandles', 'default', 'defaults', 'settings', 'prefs', 'config'
  ]);
  const X_HANDLE_ARRAY_FIELDS = ['handles', 'followedHandles', 'followingHandles', 'accounts', 'socials', 'followedAccounts', 'xHandles'];
  const runtimeFollowedXHandles = new Set();
  let runtimeFollowedXHandlesKnown = false;
  let runtimeFollowedXHandlesAuthoritative = false;

  function normalizeXHandle(raw) {
    let s = '';
    if (raw && typeof raw === 'object') {
      s = String(raw.handle || raw.username || raw.screenName || raw.screen_name || raw.account || raw.xHandle || '');
    } else if (typeof raw === 'string') {
      s = raw;
    }
    s = s.trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) {
      const m = s.match(/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,30})(?:\/|$|\?)/i);
      s = m ? m[1] : '';
    }
    s = s.replace(/^@+/, '').trim().toLowerCase();
    if (!s || s.length > 30) return '';
    if (!/^[a-z0-9_.-]+$/i.test(s)) return '';
    if (/^0x[0-9a-f]{16,}$/i.test(s) || /^[1-9a-hj-np-za-km-z]{31,}$/i.test(s)) return '';
    return s;
  }

  function extractNormalizedItemHandle(item) {
    if (!item || typeof item !== 'object') return '';
    const direct = normalizeXHandle(item.handle || item.username || item.screenName || item.screen_name || '');
    if (direct) return direct;
    if (item.tweetUrl) return normalizeXHandle(item.tweetUrl);
    return '';
  }

  function extractFollowedXHandlesFromBody(body) {
    if (!body || typeof body !== 'object') return null;
    const sources = [body, body.data, body.result, body.payload].filter(x => x && typeof x === 'object');
    for (const src of sources) {
      if (Array.isArray(src)) continue;
      for (const field of X_HANDLE_ARRAY_FIELDS) {
        if (Array.isArray(src[field])) {
          return src[field].map(normalizeXHandle).filter(Boolean);
        }
      }
    }
    return null;
  }

  function recordFollowedXHandles(list, opts = {}) {
    const replace = Boolean(opts?.replace);
    const known = opts?.known !== false;
    if (replace) {
      runtimeFollowedXHandles.clear();
      runtimeFollowedXHandlesAuthoritative = true;
    }
    if (Array.isArray(list)) {
      for (const entry of list) {
        const h = normalizeXHandle(entry);
        if (h) runtimeFollowedXHandles.add(h);
      }
    }
    if (known) runtimeFollowedXHandlesKnown = true;
    return [...runtimeFollowedXHandles];
  }

  function readBasedbotFollowedXHandles() {
    if (runtimeFollowedXHandlesAuthoritative) {
      return {
        handles: [...runtimeFollowedXHandles],
        handleSet: new Set(runtimeFollowedXHandles),
        hasKnown: true
      };
    }
    const handleSet = new Set(runtimeFollowedXHandles);
    let hasStorageList = false;
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
        const prefsRaw = localStorage.getItem('x_tracker_handle_prefs');
        if (prefsRaw) {
          const parsed = JSON.parse(prefsRaw);
          if (Array.isArray(parsed)) {
            hasStorageList = true;
            for (const entry of parsed) {
              const h = normalizeXHandle(entry);
              if (h) handleSet.add(h);
            }
          } else if (parsed && typeof parsed === 'object') {
            let foundExplicitArr = false;
            for (const field of X_HANDLE_ARRAY_FIELDS) {
              if (Array.isArray(parsed[field])) {
                foundExplicitArr = true;
                hasStorageList = true;
                for (const entry of parsed[field]) {
                  const h = normalizeXHandle(entry);
                  if (h) handleSet.add(h);
                }
              }
            }
            if (!foundExplicitArr) {
              for (const [k, v] of Object.entries(parsed)) {
                const h = normalizeXHandle(k);
                if (!h || X_HANDLE_NON_KEYS.has(h)) continue;
                if (v && typeof v === 'object' && (v.followed === false || v.following === false || v.unfollowed === true || v.hidden === true || v.muted === true)) {
                  continue;
                }
                if (v === false) continue;
                hasStorageList = true;
                handleSet.add(h);
              }
            }
          }
        }
        const filtersRaw = localStorage.getItem('x_tracker_filters_v2');
        if (filtersRaw) {
          const parsedFilters = JSON.parse(filtersRaw);
          if (parsedFilters && typeof parsedFilters === 'object' && !Array.isArray(parsedFilters)) {
            for (const field of X_HANDLE_ARRAY_FIELDS) {
              if (Array.isArray(parsedFilters[field])) {
                hasStorageList = true;
                for (const entry of parsedFilters[field]) {
                  const h = normalizeXHandle(entry);
                  if (h) handleSet.add(h);
                }
              }
            }
          }
        }
      }
    } catch {}
    return {
      handles: [...handleSet],
      handleSet,
      hasKnown: Boolean(runtimeFollowedXHandlesKnown || hasStorageList || handleSet.size > 0)
    };
  }

  function filterTwitterMineItems(items, handleSetOverride = null) {
    if (!Array.isArray(items) || !items.length) return [];
    const hSet = handleSetOverride || readBasedbotFollowedXHandles().handleSet;
    const hasHandles = Boolean(hSet && hSet.size > 0);
    return items.filter(it => {
      if (!it || typeof it !== 'object' || it.kind !== 'twitter') return false;
      const h = extractNormalizedItemHandle(it);
      if (hasHandles && h && hSet.has(h)) return true;
      const src = String(it.followedSource || '');
      if (it.mineVerified === true && (src === 'wallets' || src === 'dom' || src === 'followed_api')) return true;
      return false;
    });
  }

  const LIVE_META_FRESH_MS = 20000;
  const basedbotTokenMeta = new Map();
  const basedbotPoolToToken = new Map();
  const lastDomHeaderByKey = new Map();
  const lastDomBarByKey = new Map();
  const pendingWsTouchedTokens = new Set();
  let wsRefreshRafId = 0;
  let persistTimer = 0;
  let lastPersistAt = 0;
  let cacheDirty = false;

  function recordPoolTokenMapping(chain, poolAddr, tokenAddr) {
    const p = String(poolAddr || '').trim();
    let t = String(tokenAddr || '').trim();
    if (!p || !t) return;
    const ch = normalizeBasedbotChainKey(chain || '');
    const tMapped = resolvePoolTokenMapping(ch, t);
    if (tMapped) t = tMapped.addr;
    if (p.toLowerCase() === t.toLowerCase()) return;
    const normP = /^0x/i.test(p) ? p.toLowerCase() : p;
    const cleanCh = (ch && ch !== 'all' && ch !== 'auto') ? ch : '';
    const entry = { chain: cleanCh, addr: t };
    if (cleanCh) basedbotPoolToToken.set(cleanCh + ':' + normP, entry);
    basedbotPoolToToken.set('*:' + normP, entry);
    if (cleanCh) basedbotTokenMeta.delete(cleanCh + ':' + normP);
    basedbotTokenMeta.delete('*:' + normP);
  }

  function seedPoolsFromTokenMeta(chain, tokenAddr, pools) {
    const t = String(tokenAddr || '').trim();
    if (!t || !Array.isArray(pools) || !pools.length) return;
    for (const p of pools) {
      let poolAddr = '';
      if (typeof p === 'string') {
        poolAddr = p.trim();
      } else if (p && typeof p === 'object') {
        poolAddr = String(p.pool_address || p.poolAddress || p.pair_address || p.pairAddress || p.address || '').trim();
      }
      if (poolAddr) recordPoolTokenMapping(chain, poolAddr, t);
    }
  }

  function resolvePoolTokenMapping(chain, addr) {
    const a = String(addr || '').trim();
    if (!a) return null;
    const normA = /^0x/i.test(a) ? a.toLowerCase() : a;
    const ch = normalizeBasedbotChainKey(chain || '');
    if (ch && ch !== 'all' && ch !== 'auto') {
      const hit = basedbotPoolToToken.get(ch + ':' + normA);
      if (hit) return hit;
    }
    return basedbotPoolToToken.get('*:' + normA) || null;
  }

  function normalizeMetaKey(chain, addr) {
    const cleanAddr = String(addr || '').trim();
    if (!cleanAddr) return '';
    const normAddr = /^0x/i.test(cleanAddr) ? cleanAddr.toLowerCase() : cleanAddr;
    const ch = normalizeBasedbotChainKey(chain || '');
    return ch && ch !== 'all' && ch !== 'auto' ? (ch + ':' + normAddr) : ('*:' + normAddr);
  }

  function isNonEmptyVal(v) {
    return v !== undefined && v !== null && String(v).trim() !== '';
  }

  function getTokenMetaFor(item) {
    if (!item || typeof item !== 'object') return null;
    const rawAddr = String(item.addr || item.address || '').trim();
    if (!rawAddr) return null;
    const mapped = resolvePoolTokenMapping(item.chain, rawAddr);
    const addr = mapped ? mapped.addr : rawAddr;
    return basedbotTokenMeta.get(normalizeMetaKey(item.chain, addr))
      || basedbotTokenMeta.get(normalizeMetaKey('', addr))
      || null;
  }

  function isTokenMetaFresh(item, now = Date.now()) {
    const meta = getTokenMetaFor(item);
    const mcAt = Number(meta?.mcAt) || 0;
    const pctAt = Number(meta?.pctAt) || 0;
    const freshest = Math.max(mcAt, pctAt);
    return freshest > 0 && (now - freshest) < LIVE_META_FRESH_MS;
  }

  function enrichTokenItem(item) {
    if (!item || typeof item !== 'object') return item;
    const addr = String(item.addr || item.address || '').trim();
    if (!addr) return item;
    const meta = getTokenMetaFor(item);
    if (!meta) return item;
    const next = { ...item };
    const isTrackKind = next.kind === 'track';
    const isMonitorKind = next.kind === 'monitor' || (Array.isArray(next.wallets) && next.wallets.length > 0);
    const short = shortAddr(addr);
    if (!isTrackKind && (!isNonEmptyVal(next.title) || next.title === short) && isNonEmptyVal(meta.title)) next.title = meta.title;
    if (isTrackKind && !isNonEmptyVal(next.tokenAvatar) && isNonEmptyVal(meta.avatar)) next.tokenAvatar = meta.avatar;
    if (!isTrackKind && !isNonEmptyVal(next.avatar) && isNonEmptyVal(meta.avatar)) next.avatar = meta.avatar;

    if (!isTrackKind) {
      const metaMcAt = Number(meta.mcAt) || 0;
      const itemMcAt = Number(next.mcAt) || 0;
      if (isNonEmptyVal(meta.mc) && (!isNonEmptyVal(next.mc) || metaMcAt > itemMcAt)) {
        next.mc = meta.mc;
        if (metaMcAt > itemMcAt) next.mcAt = metaMcAt;
      }
    }

    if (!isTrackKind) {
      const metaPctAt = Number(meta.pctAt) || 0;
      const itemPctAt = Number(next.pctAt) || 0;
      const pctCanOverride = metaPctAt > itemPctAt;
      if (isNonEmptyVal(meta.pct5m) && (!isNonEmptyVal(next.pct5m) || pctCanOverride)) next.pct5m = meta.pct5m;
      if (isNonEmptyVal(meta.pct1h) && (!isNonEmptyVal(next.pct1h) || pctCanOverride)) next.pct1h = meta.pct1h;
      if (isNonEmptyVal(meta.pct24h) && (!isNonEmptyVal(next.pct24h) || pctCanOverride)) next.pct24h = meta.pct24h;
      const rawVal = String(next.value || '').trim();
      const hasInflowVal = Boolean(isMonitorKind && rawVal && !rawVal.endsWith('%'));
      if (!hasInflowVal && isNonEmptyVal(meta.pct) && (!isNonEmptyVal(next.pct) || pctCanOverride)) {
        next.pct = meta.pct;
        next.down = String(next.pct).startsWith('-');
      }
      if (pctCanOverride) next.pctAt = metaPctAt;
    }
    return next;
  }

  function extractEntriesFromMetaPayload(body, chainHint = '') {
    const out = [];
    const container = (body && typeof body === 'object' && body.data && typeof body.data === 'object' && !Array.isArray(body.data))
      ? body.data
      : body;
    if (Array.isArray(container)) {
      for (const raw of container) {
        if (raw && typeof raw === 'object') out.push({ addrHint: '', raw });
      }
      return out;
    }
    if (!container || typeof container !== 'object') return out;
    for (const [k, v] of Object.entries(container)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        out.push({ addrHint: k, raw: v, chainHint });
      }
    }
    return out;
  }

  function isTokenItemTouched(item, touchedSet) {
    if (!item || typeof item !== 'object' || !(touchedSet instanceof Set) || !touchedSet.size) return false;
    const addr = String(item.addr || item.address || '').trim();
    if (!addr) return false;
    const kItem = normalizeMetaKey(item.chain, addr);
    const kWild = normalizeMetaKey('', addr);
    if (touchedSet.has(kItem) || touchedSet.has(kWild)) return true;
    if (kItem === kWild) {
      const suffix = kWild.slice(1);
      for (const tk of touchedSet) {
        if (tk.endsWith(suffix)) return true;
      }
    }
    return false;
  }

  function ingestBasedbotTokenMeta(body, chainHint = '', opts = {}) {
    const entries = extractEntriesFromMetaPayload(body, chainHint);
    if (!entries.length) return 0;
    const now = Date.now();
    const touchedCollector = opts?.touched instanceof Set ? opts.touched : new Set();
    let count = 0;
    for (const entry of entries) {
      const raw = entry.raw;
      const explicitTok = String(raw._resolvedTokenAddr || raw.tokenAddress || raw.token_address || raw.baseAddress || raw.base_address || raw.base_mint || raw.baseMint || raw.mint || raw.ca || raw.token?.address || raw.baseToken?.address || raw.base_token?.address || '').trim();
      const rawPool = String(raw.pool_address || raw.poolAddress || raw.pair_address || raw.pairAddress || raw.main_pool_address || raw.pair?.address || '').trim();
      let addr = explicitTok || String(raw.address || entry.addrHint || '').trim();
      if (!addr) continue;
      let ch = normalizeBasedbotChainKey(raw.chain || raw.chainId || raw.chain_id || chainHint);
      if (explicitTok && raw.address && raw.address !== explicitTok) {
        recordPoolTokenMapping(ch, raw.address, explicitTok);
      }
      const mapped = resolvePoolTokenMapping(ch, addr);
      if (mapped) {
        addr = mapped.addr;
        if (!ch && mapped.chain) ch = mapped.chain;
      }
      if (addr && rawPool) {
        recordPoolTokenMapping(ch, rawPool, addr);
      }
      if (Array.isArray(raw.pools) && addr && !resolvePoolTokenMapping(ch, addr)) {
        seedPoolsFromTokenMeta(ch, addr, raw.pools);
      }
      const k1 = normalizeMetaKey(ch, addr);
      const k2 = normalizeMetaKey('', addr);
      const prevMeta = (k1 && basedbotTokenMeta.get(k1)) || (k2 && basedbotTokenMeta.get(k2)) || {};

      const mcRaw = raw.mc ?? raw.marketCap ?? raw.market_cap ?? raw.market_cap_usd ?? raw.marketCapUsd ?? raw.fdv ?? raw.mcap;
      const mcNum = (mcRaw !== undefined && mcRaw !== null && typeof mcRaw !== 'boolean' && !/^\$/.test(String(mcRaw).trim()))
        ? Number(mcRaw)
        : NaN;
      const priceNum = Number(raw.price_usd ?? raw.priceUsd ?? raw.uprice ?? raw.price ?? NaN);
      const supplyNum = Number(raw.total_supply ?? raw.totalSupply ?? raw.token_total_supply ?? raw.circulating_supply ?? raw.supply ?? NaN);
      const effectiveSupply = (Number.isFinite(supplyNum) && supplyNum > 0)
        ? supplyNum
        : ((Number.isFinite(mcNum) && mcNum > 0 && Number.isFinite(priceNum) && priceNum > 0)
          ? (mcNum / priceNum)
          : (Number(prevMeta.supply) || 0));

      let mc = typeof mcRaw === 'string' && /^\$/.test(mcRaw.trim()) ? mcRaw.trim() : formatCompactUsd(mcRaw);
      if (!isNonEmptyVal(mc) && Number.isFinite(priceNum) && priceNum > 0 && effectiveSupply > 0) {
        mc = formatCompactUsd(priceNum * effectiveSupply);
      }
      const p5 = parsePctValue(raw.pct5m ?? raw.priceChange5m ?? raw.price_change_5m ?? raw.change5m ?? raw.m5);
      const p1h = parsePctValue(raw.pct1h ?? raw.priceChange1h ?? raw.price_change_1h ?? raw.change1h ?? raw.h1);
      const p24 = parsePctValue(raw.pct24h ?? raw.priceChange24h ?? raw.price_change_24h ?? raw.change24h ?? raw.h24 ?? raw.price_change ?? raw.change);
      const pct5m = p5 !== null ? formatPct(p5) : '';
      const pct1h = p1h !== null ? formatPct(p1h) : '';
      const pct24h = p24 !== null ? formatPct(p24) : '';
      const metaObj = {
        chain: ch,
        addr,
        title: compact(raw.symbol || raw.ticker || raw.name || raw.tokenSymbol || raw.token_symbol || raw.token_name || ''),
        avatar: resolveBasedbotTokenIcon(raw),
        mc,
        pct5m,
        pct1h,
        pct24h,
        pct: pct24h
      };
      const prevMcAt = Number(prevMeta.mcAt) || 0;
      const prevPctAt = Number(prevMeta.pctAt) || 0;
      if (Number.isFinite(priceNum) && priceNum > 0) metaObj.priceNum = priceNum;
      if (effectiveSupply > 0) metaObj.supply = effectiveSupply;
      if (isNonEmptyVal(mc)) metaObj.mcAt = (mc !== prevMeta.mc) ? Math.max(now, prevMcAt + 1) : Math.max(now, prevMcAt);
      if (isNonEmptyVal(pct5m) || isNonEmptyVal(pct1h) || isNonEmptyVal(pct24h)) {
        const pctChanged = (pct5m && pct5m !== prevMeta.pct5m) || (pct1h && pct1h !== prevMeta.pct1h) || (pct24h && pct24h !== prevMeta.pct24h);
        metaObj.pctAt = pctChanged ? Math.max(now, prevPctAt + 1) : Math.max(now, prevPctAt);
      }
      const cleanMeta = Object.fromEntries(Object.entries(metaObj).filter(([, v]) => v !== undefined && v !== null && v !== ''));
      if (k1) basedbotTokenMeta.set(k1, { ...(basedbotTokenMeta.get(k1) || {}), ...cleanMeta });
      if (k2) basedbotTokenMeta.set(k2, { ...(basedbotTokenMeta.get(k2) || {}), ...cleanMeta });
      if (k1) touchedCollector.add(k1);
      count++;
    }
    if (count > 0) {
      let updatedCache = false;
      for (const [ck, arr] of memCache.entries()) {
        if (!Array.isArray(arr) || !arr.length) continue;
        if (ck.endsWith(':track') || ck.includes(':twitter')) continue;
        let arrTouched = false;
        const nextArr = arr.map(it => {
          if (!isTokenItemTouched(it, touchedCollector)) return it;
          arrTouched = true;
          return enrichTokenItem(it);
        });
        if (arrTouched) {
          memCache.set(ck, nextArr);
          updatedCache = true;
        }
      }
      if (updatedCache) persistMemCache(Boolean(opts?.immediate));
    }
    return count;
  }

  function parseBasedbotTokensPayload(body, chainHint = '', timeframe = '24h') {
    const arr = extractArrayFromPayload(body);
    if (!arr) return null;
    const tf = TOKEN_SORT_PERIODS.includes(timeframe) ? timeframe : '24h';
    const out = [];
    const seen = new Set();
    for (const raw of arr) {
      if (!raw || typeof raw !== 'object') continue;
      const tok = (raw.token && typeof raw.token === 'object') ? { ...raw, ...raw.token } : raw;
      const chainRaw = tok.chain || tok.chainSlug || tok.chain_slug || tok.network || tok.chainId || tok.chain_id || chainHint;
      const chain = normalizeBasedbotChainKey(chainRaw) || normalizeBasedbotChainKey(chainHint);
      if (chain && tok.chainId && Number.isFinite(Number(tok.chainId))) {
        recordDiscoveredChainId(chain, tok.chainId);
      }
      let addr = String(tok.address || tok.tokenAddress || tok.token_address || tok.mint || tok.ca || tok.contract || '').trim();
      const poolAddr = String(tok.pool_address || tok.poolAddress || tok.pair_address || tok.pairAddress || tok.main_pool_address || tok.pair?.address || '').trim();
      const mappedTok = addr ? resolvePoolTokenMapping(chain, addr) : null;
      if (mappedTok) addr = mappedTok.addr;
      if (addr && poolAddr) recordPoolTokenMapping(chain, poolAddr, addr);
      if (addr && Array.isArray(tok.pools)) seedPoolsFromTokenMeta(chain, addr, tok.pools);
      const title = compact(tok.symbol || tok.ticker || tok.name || tok.tokenSymbol || (addr ? shortAddr(addr) : ''));
      if (!title && !addr) continue;
      const href = addr && chain ? `/token/${encodeURIComponent(chain)}/${encodeURIComponent(addr)}` : (sanitizeUrl(tok.href || tok.url) || '');
      const key = (chain || 'all') + ':' + (addr || title).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const mcRaw = tok.market_cap_usd ?? tok.mc ?? tok.marketCap ?? tok.market_cap ?? tok.fdv ?? tok.mcap;
      const mc = typeof mcRaw === 'string' && /^\$/.test(mcRaw.trim()) ? mcRaw.trim() : formatCompactUsd(mcRaw);

      let p5 = parsePctValue(tok.pct5m ?? tok.priceChange5m ?? tok.price_change_5m ?? tok.change5m ?? tok.m5);
      let p1h = parsePctValue(tok.pct1h ?? tok.priceChange1h ?? tok.price_change_1h ?? tok.change1h ?? tok.h1);
      let p24 = parsePctValue(tok.pct24h ?? tok.priceChange24h ?? tok.change24h ?? tok.h24);
      const activeApiPct = parsePctValue(tok.price_change_24h ?? tok.change);
      if (tf === '5m') {
        if (p5 === null) p5 = activeApiPct;
        else if (p24 === null) p24 = activeApiPct;
      } else if (tf === '1h') {
        if (p1h === null) p1h = activeApiPct;
        else if (p24 === null) p24 = activeApiPct;
      } else if (p24 === null) {
        p24 = activeApiPct;
      }
      if (tf === '24h' && p1h === null && Array.isArray(tok.sparkline_data) && tok.sparkline_data.length >= 2) {
        const sp = tok.sparkline_data.map(Number).filter(n => Number.isFinite(n) && n > 0);
        if (sp.length >= 2) {
          const prev = sp[sp.length - 2];
          const cur = Number(tok.price_native) || sp[sp.length - 1];
          if (Number.isFinite(cur) && prev > 0) p1h = ((cur - prev) / prev) * 100;
        }
      }

      const pct5m = p5 !== null ? formatPct(p5) : '';
      const pct1h = p1h !== null ? formatPct(p1h) : '';
      const pct24h = p24 !== null ? formatPct(p24) : '';
      const pct = pct24h;
      const activePct = tf === '5m' ? pct5m : (tf === '1h' ? pct1h : pct24h);
      const tsMs = parseTimestampMs(tok.createdAt ?? tok.created_at ?? tok.createTime ?? tok.pairCreatedAt ?? tok.ts);
      const avatar = resolveBasedbotTokenIcon(tok);
      const parsedAt = Date.now();

      out.push(enrichTokenItem({
        kind: 'token',
        id: key,
        chain,
        addr,
        title: title || shortAddr(addr),
        href,
        avatar,
        mc,
        mcAt: mc ? parsedAt : 0,
        pct5m,
        pct1h,
        pct24h,
        pct,
        pctAt: (pct5m || pct1h || pct24h) ? parsedAt : 0,
        down: (pct24h || activePct || pct1h || pct5m).startsWith('-'),
        tsMs,
        age: tsMs ? formatAgeFromTimestamp(tsMs) : ''
      }));
    }
    return out;
  }

  function parseBasedbotMonitorPayload(body, chainHint = '', walletMap = null) {
    const arr = Array.isArray(body?.tokens) ? body.tokens : extractArrayFromPayload(body);
    if (!arr) return null;
    const wMap = walletMap || readBasedbotTrackedWallets().walletMap;
    const out = [];
    const seen = new Set();
    for (const raw of arr) {
      if (!raw || typeof raw !== 'object') continue;
      const chain = normalizeBasedbotChainKey(raw.chain || raw.chainId || raw.chain_id || chainHint) || normalizeBasedbotChainKey(chainHint);
      let addr = String(raw.address || raw.tokenAddress || raw.token_address || raw.mint || '').trim();
      const mappedMon = addr ? resolvePoolTokenMapping(chain, addr) : null;
      if (mappedMon) addr = mappedMon.addr;
      const title = compact(raw.symbol || raw.name || (addr ? shortAddr(addr) : ''));
      if (!addr && !title) continue;
      const key = (chain || 'all') + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : (addr || title));
      if (seen.has(key)) continue;
      seen.add(key);

      const buyUsd = Number(raw.buyTotalUsd ?? raw.buy_total_usd ?? 0) || 0;
      const sellUsd = Number(raw.sellTotalUsd ?? raw.sell_total_usd ?? 0) || 0;
      const netUsd = buyUsd - sellUsd;
      const netStr = (buyUsd > 0 || sellUsd > 0)
        ? ((netUsd < 0 ? '-' : '+') + (formatCompactUsd(Math.abs(netUsd)) || '$0'))
        : '';

      const wallets = [];
      for (const w of (Array.isArray(raw.wallets) ? raw.wallets : []).slice(0, 5)) {
        if (!w || typeof w !== 'object') continue;
        const wAddr = String(w.address || w.walletAddress || '').trim();
        const normW = /^0x/i.test(wAddr) ? wAddr.toLowerCase() : wAddr;
        const known = wMap.get(normW);
        const wBuy = Number(w.buyTotalUsd || 0) || 0;
        const wSell = Number(w.sellTotalUsd || 0) || 0;
        const wLastTs = parseTimestampMs(w.lastTradeTimestamp || w.firstTradeTimestamp || 0);
        const wDiff = wBuy - wSell;
        wallets.push({
          address: wAddr,
          remark: known?.label || shortAddr(wAddr) || 'Wallet',
          avatar: known?.avatar || '',
          action: wSell > wBuy ? 'Sell' : 'Buy',
          inflow: (wBuy > 0 || wSell > 0) ? ((wDiff < 0 ? '-' : '+') + (formatCompactUsd(Math.abs(wDiff)) || '$0')) : '',
          tsMs: wLastTs,
          age: wLastTs ? formatAgeFromTimestamp(wLastTs) : ''
        });
      }

      const tsMs = parseTimestampMs(raw.lastTradeTimestamp ?? raw.created_at ?? raw.createdAt ?? raw.ts ?? 0);
      const mc = formatCompactUsd(raw.marketCap ?? raw.market_cap_usd ?? raw.market_cap ?? raw.mc);
      out.push(enrichTokenItem({
        kind: wallets.length ? 'monitor' : 'token',
        id: key,
        chain,
        addr,
        title: title || shortAddr(addr),
        href: addr && chain ? `/token/${encodeURIComponent(chain)}/${encodeURIComponent(addr)}` : '',
        avatar: resolveBasedbotTokenIcon(raw),
        mc,
        value: netStr,
        pct: netStr,
        pct24h: '',
        down: netUsd < 0,
        tsMs,
        age: tsMs ? formatAgeFromTimestamp(tsMs) : '',
        wallets
      }));
    }
    return out;
  }

  function parseBasedbotTrackPayload(body, chainHint = '', walletMap = null) {
    const arr = Array.isArray(body?.trades) ? body.trades : extractArrayFromPayload(body);
    if (!arr) return null;
    const wMap = walletMap || readBasedbotTrackedWallets().walletMap;
    const out = [];
    for (const raw of arr) {
      if (!raw || typeof raw !== 'object') continue;
      const chain = normalizeBasedbotChainKey(raw.chainId || raw.chain_id || raw.chain || chainHint) || normalizeBasedbotChainKey(chainHint);
      const explicitTok = String(raw._resolvedTokenAddr || raw.tokenAddress || raw.token_address || raw.baseAddress || raw.base_address || raw.mint || raw.ca || '').trim();
      const rawPool = String(raw.pool_address || raw.poolAddress || raw.pair_address || raw.pairAddress || '').trim();
      const mappedExplicit = explicitTok ? resolvePoolTokenMapping(chain, explicitTok) : null;
      const cleanExplicit = mappedExplicit ? mappedExplicit.addr : explicitTok;
      if (cleanExplicit && rawPool) recordPoolTokenMapping(chain, rawPool, cleanExplicit);
      const mappedPool = !cleanExplicit
        ? (resolvePoolTokenMapping(chain, raw.address) || (rawPool ? resolvePoolTokenMapping(chain, rawPool) : null))
        : null;
      const addr = cleanExplicit || mappedPool?.addr || String(raw.address || '').trim();
      const symbol = compact(raw.tokenSymbol || raw.symbol || raw.token_symbol || raw.tokenName || raw.token_name || (addr ? shortAddr(addr) : ''));
      const directWallet = String(raw.walletAddress || raw.wallet_address || raw.wallet || raw.maker || raw.trader || '').trim();
      const swapCandidates = [raw.from_address, raw.fromAddress, raw.recipient, raw.sender, raw.signer]
        .map(x => String(x || '').trim())
        .filter(Boolean);
      const trackedSwapActor = swapCandidates.find(a => wMap.has(/^0x/i.test(a) ? a.toLowerCase() : a)) || '';
      const walletAddr = directWallet || trackedSwapActor || swapCandidates[0] || '';
      const normW = /^0x/i.test(walletAddr) ? walletAddr.toLowerCase() : walletAddr;
      const known = wMap.get(normW);
      const maker = known?.label || compact(raw.walletName || raw.remark || raw.label || (walletAddr ? shortAddr(walletAddr) : ''));
      if (!symbol && !addr) continue;
      const sideRaw = raw.side || raw.direction || raw.action || raw.trade_type
        || (typeof raw.is_buy === 'boolean' ? (raw.is_buy ? 'buy' : 'sell') : '')
        || (typeof raw.isBuy === 'boolean' ? (raw.isBuy ? 'buy' : 'sell') : '')
        || raw.type || '';
      const actionKey = resolveTrackActionKey(sideRaw) || (String(sideRaw).toLowerCase().includes('sell') ? 'sell' : 'buy');
      const side = actionKey === 'transfer_in' || actionKey === 'transfer_out' ? 'transfer' : actionKey;
      const lblRaw = String(raw.actionLabel || '').toLowerCase();
      const sideText = raw.sideText || (
        lblRaw === 'buy_more' ? '加仓'
          : lblRaw === 'new_buy' || lblRaw === 'first_buy' ? '建仓'
          : lblRaw === 'sell_all' ? '清仓'
          : lblRaw === 'sell_partial' ? '减仓'
          : (actionKey === 'sell' ? '卖出' : (actionKey === 'transfer_in' ? '转入' : (actionKey === 'transfer_out' ? '转出' : '买入')))
      );
      const nativeAmt = Number(raw.volumeNative ?? raw.volume_native ?? raw.nativeAmount ?? raw.quoteAmount ?? raw.solAmount ?? raw.ethAmount ?? raw.amountNative);
      const unit = String(raw.nativeUnit || raw.quoteSymbol || unitForBasedbotChain(chain) || '').toUpperCase();
      const usdVal = formatCompactUsd(raw.valueUsd ?? raw.usdAmount ?? raw.amountUsd);
      const nativeStr = Number.isFinite(nativeAmt) && nativeAmt > 0 ? `${nativeAmt.toFixed(nativeAmt >= 10 ? 2 : 3).replace(/\.?0+$/, '')} ${unit}`.trim() : '';
      const amount = compact(raw.amountText || nativeStr || usdVal);
      const tsMs = parseTimestampMs(raw.timestamp || raw.ts || raw.createdAt || raw.blockTime);
      const timeStr = tsMs ? new Date(tsMs).toTimeString().slice(0, 8) : '';
      out.push({
        kind: 'track',
        id: String(raw.id || raw.transactionHash || raw.transaction_hash || raw.txHash || raw.hash || `${chain}:${walletAddr}:${addr}:${tsMs}`),
        txHash: String(raw.transactionHash || raw.transaction_hash || raw.txHash || raw.hash || ''),
        chain,
        addr,
        symbol: symbol || shortAddr(addr),
        href: addr && chain ? `/token/${encodeURIComponent(chain)}/${encodeURIComponent(addr)}` : '',
        walletAddress: walletAddr,
        maker: maker || shortAddr(walletAddr) || 'Wallet',
        walletAvatar: sanitizeUrl(raw.walletAvatar || known?.avatar || ''),
        tokenAvatar: resolveBasedbotTokenIcon(raw),
        side,
        sideText,
        down: side === 'sell',
        amount: amount || '—',
        nativeAmount: Number.isFinite(nativeAmt) ? nativeAmt : undefined,
        nativeUnit: unit,
        mc: formatCompactUsd(raw.marketCap ?? raw.mc ?? raw.market_cap),
        tsMs,
        time: timeStr,
        age: tsMs ? formatAgeFromTimestamp(tsMs) : ''
      });
    }
    return out;
  }

  function parseBasedbotTwitterPayload(body) {
    const arr = extractArrayFromPayload(body);
    if (!arr) return null;
    const out = [];
    for (const raw of arr) {
      if (!raw || typeof raw !== 'object') continue;
      const authorObj = (raw.author && typeof raw.author === 'object') ? raw.author : null;
      const userObj = (raw.user && typeof raw.user === 'object') ? raw.user : null;
      const author = compact(authorObj?.displayName || raw.authorName || (typeof raw.author === 'string' ? raw.author : '') || raw.name || userObj?.name || authorObj?.handle || raw.handle || '');
      const handle = compact(authorObj?.handle || raw.handle || raw.username || raw.screenName || userObj?.screenName || '');
      const text = compact(raw.text || raw.body || raw.content || raw.tweetText || '');
      if (!author && !text) continue;
      const tsMs = parseTimestampMs(raw.postedAt || raw.ts || raw.createdAt || raw.timestamp || raw.publishedAt);
      const tweetUrl = sanitizeUrl(raw.tweetUrl || raw.url || raw.link || (handle && raw.platform === 'twitter' ? `https://x.com/${handle.replace(/^@/, '')}` : ''));
      const tokArr = [];
      const rawToks = Array.isArray(raw.tokens) ? raw.tokens : (raw.token && typeof raw.token === 'object' ? [raw.token] : []);
      for (const t of rawToks) {
        if (!t || typeof t !== 'object') continue;
        const ch = normalizeBasedbotChainKey(t.chain || t.chainId || '');
        const ad = String(t.address || t.addr || '').trim();
        if (ch && ad) {
          tokArr.push({
            symbol: compact(t.symbol || shortAddr(ad)),
            href: `/token/${encodeURIComponent(ch)}/${encodeURIComponent(ad)}`,
            avatar: resolveBasedbotTokenIcon(t)
          });
        }
      }
      out.push({
        kind: 'twitter',
        id: String(raw.id || tweetUrl || `${handle}:${tsMs}:${text.slice(0, 24)}`),
        author: author || handle || 'Fomo',
        handle: handle && !handle.startsWith('@') ? ('@' + handle) : handle,
        authorAvatar: sanitizeUrl(authorObj?.avatarUrl || raw.avatar || raw.authorAvatar || userObj?.avatar || ''),
        action: compact(raw.action || raw.type || (raw.positionUsdAtPost > 0 ? `$${Math.round(raw.positionUsdAtPost)}` : '') || ''),
        body: text,
        translation: compact(raw.textEn || raw.translation || ''),
        mediaUrl: sanitizeUrl(raw.mediaUrl || raw.image || ''),
        tweetUrl,
        tokens: tokArr,
        featured: Boolean(raw.featured || authorObj?.verified || Number(raw.positionUsdAtPost) > 0),
        tsMs,
        age: tsMs ? formatAgeFromTimestamp(tsMs) : ''
      });
    }
    return out;
  }

  // 24h SWR Cache + sessionStorage mirror + Recent token history
  const memCache = new Map();
  const warmCacheTs = new Map();

  function sanitizeCachedItems(items, cacheKey = '') {
    if (!Array.isArray(items)) return [];
    const cleaned = items.filter(it => {
      if (!it || typeof it !== 'object') return false;
      if (String(it.id || '').startsWith('dom:') && it.maker === 'Tracker') return false;
      return true;
    }).map(it => {
      const next = { ...it };
      if (next.avatar) next.avatar = sanitizeUrl(next.avatar);
      if (next.tokenAvatar) next.tokenAvatar = sanitizeUrl(next.tokenAvatar);
      if (next.walletAvatar) next.walletAvatar = sanitizeUrl(next.walletAvatar);
      if (next.authorAvatar) next.authorAvatar = sanitizeUrl(next.authorAvatar);
      if (next.mediaUrl) next.mediaUrl = sanitizeUrl(next.mediaUrl);
      if (next.tweetUrl) next.tweetUrl = sanitizeUrl(next.tweetUrl);
      return next;
    });
    const ck = String(cacheKey || '');
    if (ck.endsWith(':twitter_mine') || ck.endsWith(':twitter:mine') || ck === 'twitter_mine') {
      return filterTwitterMineItems(cleaned);
    }
    return cleaned;
  }

  try {
    const warmSaved = typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem(WARM_CACHE_KEY) || '{}') : {};
    const now = Date.now();
    for (const [k, entry] of Object.entries(warmSaved || {})) {
      if (entry && typeof entry === 'object' && Array.isArray(entry.items) && entry.items.length) {
        const ts = Number(entry.ts) || 0;
        if (!ts || now - ts < WARM_CACHE_TTL_MS) {
          const cleanItems = sanitizeCachedItems(entry.items, k);
          if (cleanItems.length) {
            memCache.set(k, cleanItems);
            if (ts) warmCacheTs.set(k, ts);
          }
        }
      }
    }
  } catch {}

  try {
    const saved = typeof sessionStorage !== 'undefined' ? JSON.parse(sessionStorage.getItem(CACHE_KEY) || '{}') : {};
    for (const [k, v] of Object.entries(saved || {})) {
      if (Array.isArray(v)) {
        const cleanItems = sanitizeCachedItems(v, k);
        if (cleanItems.length) memCache.set(k, cleanItems);
      }
    }
  } catch {}

  const cacheId = (chain, fk) => (chain || 'all') + ':' + fk;
  const feedBaseKey = fk => {
    const s = String(fk || '');
    return (s === 'twitter' || s.startsWith('twitter_') || s.startsWith('twitter:')) ? 'twitter' : s;
  };
  const isChainDependentFeed = fk => feedBaseKey(fk) !== 'twitter';
  const cacheCapForFeed = fk => {
    const base = feedBaseKey(fk);
    if (base === 'twitter' || base === 'track') return 300;
    if (base === 'monitor' || base === 'fav' || base === 'trending') return 240;
    return 60;
  };

  function getCache(chain, fk) {
    const altFk = String(fk || '').replace('_', ':');
    if (!isChainDependentFeed(fk)) {
      const isMineTw = fk === 'twitter_mine' || fk === 'twitter:mine';
      const hitKey = memCache.has('all:' + fk)
        ? ('all:' + fk)
        : (memCache.has('all:' + altFk) ? ('all:' + altFk) : (memCache.has(cacheId(chain, fk)) ? cacheId(chain, fk) : ''));
      const globalHit = hitKey ? memCache.get(hitKey) : null;
      if (globalHit) {
        if (isMineTw) {
          const cleanMine = filterTwitterMineItems(globalHit);
          if (!cleanMine.length) {
            memCache.delete(hitKey);
            warmCacheTs.delete(hitKey);
            return null;
          }
          if (cleanMine.length !== globalHit.length) memCache.set(hitKey, cleanMine);
          return cleanMine;
        }
        return globalHit;
      }
      for (const [k, v] of memCache.entries()) {
        if ((k.endsWith(':' + fk) || k.endsWith(':' + altFk)) && Array.isArray(v) && v.length) {
          if (isMineTw) {
            const cleanMine = filterTwitterMineItems(v);
            if (!cleanMine.length) {
              memCache.delete(k);
              warmCacheTs.delete(k);
              continue;
            }
            if (cleanMine.length !== v.length) memCache.set(k, cleanMine);
            return cleanMine;
          }
          return v;
        }
      }
      return null;
    }
    const norm = normalizeBasedbotChainKey(chain);
    const raw = memCache.get(cacheId(chain, fk))
      || (norm && norm !== chain ? memCache.get(cacheId(norm, fk)) : null)
      || (!chain ? memCache.get('all:' + fk) : null)
      || null;
    if (norm && norm !== chain) {
      const alt = memCache.get(cacheId(norm, fk));
      if (Array.isArray(alt) && alt.length) return alt;
    }
    const base = feedBaseKey(fk);
    if (base !== 'trending') {
      const allRaw = memCache.get('all:' + fk);
      if (Array.isArray(allRaw) && allRaw.length) {
        const targetChain = normalizeBasedbotChainKey(chain || 'all') || 'all';
        if (targetChain === 'all') return allRaw;
        const filtered = filterItemsByBasedbotChain(allRaw, targetChain);
        return filtered.length ? filtered : null;
      }
    }
    if (!Array.isArray(raw) || !raw.length) return null;
    const targetChain = normalizeBasedbotChainKey(chain || 'all') || 'all';
    if (targetChain !== 'all') {
      const filtered = filterItemsByBasedbotChain(raw, targetChain);
      return filtered.length ? filtered : null;
    }
    return raw;
  }

  function flushMemCacheNow() {
    cacheDirty = false;
    lastPersistAt = Date.now();
    if (persistTimer) {
      clearTimeout(persistTimer);
      persistTimer = 0;
    }
    const sortedEntries = [...memCache.entries()]
      .sort((a, b) => (warmCacheTs.get(b[0]) || 0) - (warmCacheTs.get(a[0]) || 0));
    try {
      if (typeof sessionStorage !== 'undefined') {
        const entries = sortedEntries.slice(0, 28).map(([k, v]) => [k, Array.isArray(v) ? v.slice(0, 200) : v]);
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
      }
    } catch {}
    try {
      if (typeof localStorage !== 'undefined') {
        const now = Date.now();
        const warmOut = {};
        const entries = sortedEntries.slice(0, 24);
        for (const [k, v] of entries) {
          if (!Array.isArray(v) || !v.length) continue;
          warmOut[k] = { ts: warmCacheTs.get(k) || now, items: v.slice(0, 200) };
        }
        try {
          localStorage.setItem(WARM_CACHE_KEY, JSON.stringify(warmOut));
        } catch {
          const compactOut = {};
          for (const [k, v] of entries) {
            if (!Array.isArray(v) || !v.length) continue;
            compactOut[k] = { ts: warmCacheTs.get(k) || now, items: v.slice(0, 48) };
          }
          localStorage.setItem(WARM_CACHE_KEY, JSON.stringify(compactOut));
        }
      }
    } catch {}
  }

  function persistMemCache(immediate = true) {
    cacheDirty = true;
    const now = Date.now();
    if (immediate || now - lastPersistAt >= 300 || typeof setTimeout !== 'function') {
      flushMemCacheNow();
      return;
    }
    if (!persistTimer) {
      persistTimer = setTimeout(() => {
        persistTimer = 0;
        if (cacheDirty) flushMemCacheNow();
      }, 250);
      if (typeof persistTimer?.unref === 'function') persistTimer.unref();
    }
  }

  function saveCache(chain, fk, items, opts = {}) {
    if (!Array.isArray(items) || !items.length) return;
    const isChainDep = isChainDependentFeed(fk);
    const targetChain = isChainDep ? (normalizeBasedbotChainKey(chain || 'all') || 'all') : 'all';
    const scopedItems = (isChainDep && targetChain !== 'all')
      ? filterItemsByBasedbotChain(items, targetChain)
      : items;
    if (!scopedItems.length) return;
    const key = isChainDep ? cacheId(targetChain, fk) : ('all:' + fk);
    const sliced = sanitizeCachedItems(scopedItems.slice(0, cacheCapForFeed(fk)), key);
    if (!sliced.length) {
      clearCache(targetChain, fk);
      return;
    }
    const now = Date.now();
    memCache.set(key, sliced);
    warmCacheTs.set(key, now);
    persistMemCache(opts?.immediate !== false);
  }

  function purgeUnfollowedFromTwitterMineCache(handleSetOverride = null) {
    let changed = false;
    for (const k of ['all:twitter_mine', 'all:twitter:mine']) {
      const prev = memCache.get(k);
      if (!Array.isArray(prev) || !prev.length) continue;
      const cleaned = filterTwitterMineItems(prev, handleSetOverride);
      if (cleaned.length !== prev.length) {
        changed = true;
        if (cleaned.length) {
          memCache.set(k, cleaned);
          warmCacheTs.set(k, Date.now());
        } else {
          memCache.delete(k);
          warmCacheTs.delete(k);
        }
      }
    }
    if (changed) persistMemCache(false);
    return changed;
  }

  function clearCache(chain, fk) {
    if (!isChainDependentFeed(fk)) {
      memCache.delete('all:' + fk);
      warmCacheTs.delete('all:' + fk);
    } else {
      const targetChain = normalizeBasedbotChainKey(chain || 'all') || 'all';
      memCache.delete(cacheId(targetChain, fk));
      warmCacheTs.delete(cacheId(targetChain, fk));
    }
    persistMemCache();
  }

  // Extension-local recent token history (xxyy_basedbot_recent_v1)
  function readRecentListRaw() {
    try {
      const own = (typeof localStorage !== 'undefined')
        ? JSON.parse(localStorage.getItem(RECENT_CACHE_KEY) || '[]')
        : [];
      return Array.isArray(own) ? sanitizeCachedItems(own) : [];
    } catch {
      return [];
    }
  }

  function lookupBasedbotSnapshot(chainId, addr) {
    if (typeof localStorage === 'undefined' || !addr) return null;
    const cid = chainId != null ? String(chainId) : '';
    const rawAddr = String(addr).trim();
    const candidates = [
      cid ? `tsnap:v1:${cid}:${rawAddr}` : '',
      cid && /^0x/i.test(rawAddr) ? `tsnap:v1:${cid}:${rawAddr.toLowerCase()}` : ''
    ].filter(Boolean);
    for (const k of candidates) {
      try {
        const parsed = JSON.parse(localStorage.getItem(k) || 'null');
        if (parsed?.d && typeof parsed.d === 'object') return parsed.d;
      } catch {}
    }
    return null;
  }

  function readNativeBasedbotRecent() {
    if (typeof localStorage === 'undefined') return [];
    const out = [];
    try {
      const raw = JSON.parse(localStorage.getItem('basedbot_recently_viewed') || '[]');
      if (!Array.isArray(raw)) return [];
      for (const row of raw) {
        const addr = String(row?.address || '').trim();
        const cidNum = row?.chain;
        const ch = normalizeBasedbotChainKey(cidNum);
        if (!addr || !ch) continue;
        const rawCid = row?.chainId ?? row?.chain_id ?? cidNum;
        if (rawCid !== null && rawCid !== undefined && typeof rawCid !== 'boolean' && String(rawCid).trim() !== '' && Number.isFinite(Number(rawCid))) {
          recordDiscoveredChainId(ch, Number(rawCid));
        }
        const snap = lookupBasedbotSnapshot(cidNum, addr);
        const sym = compact(snap?.symbol || snap?.name || shortAddr(addr));
        const mcNum = Number(snap?.market_cap_usd);
        const mc = Number.isFinite(mcNum) && mcNum > 0 ? formatCompactUsd(mcNum) : '';
        const p24 = parsePctValue(snap?.price_change_24h);
        const pct24h = p24 !== null ? formatPct(p24) : '';
        const tsMs = parseTimestampMs(row?.viewedAt || snap?.created_at || 0);
        const id = ch + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
        out.push({
          kind: 'token',
          id,
          chain: ch,
          addr,
          title: sym || shortAddr(addr),
          href: `/token/${encodeURIComponent(ch)}/${encodeURIComponent(addr)}`,
          avatar: snap ? resolveBasedbotTokenIcon(snap) : '',
          mc,
          pct5m: '',
          pct1h: '',
          pct24h,
          pct: pct24h,
          down: pct24h.startsWith('-'),
          tsMs,
          age: tsMs ? formatAgeFromTimestamp(tsMs) : ''
        });
      }
    } catch {}
    return out;
  }

  function writeRecentListRaw(list) {
    try {
      if (typeof localStorage === 'undefined') return;
      const clean = sanitizeCachedItems(Array.isArray(list) ? list : []).slice(0, 60);
      try {
        localStorage.setItem(RECENT_CACHE_KEY, JSON.stringify(clean));
      } catch {
        localStorage.setItem(RECENT_CACHE_KEY, JSON.stringify(clean.slice(0, 24)));
      }
    } catch {}
  }

  function recordBasedbotRecentVisit(entryOrPath, extra = {}) {
    let chain = '';
    let addr = '';
    let href = '';
    if (typeof entryOrPath === 'string') {
      const parsed = parseTokenHref(entryOrPath);
      if (!parsed.chain || !parsed.addr) return null;
      chain = parsed.chain;
      addr = parsed.addr;
      href = `/token/${encodeURIComponent(chain)}/${encodeURIComponent(addr)}`;
    } else if (entryOrPath && typeof entryOrPath === 'object') {
      const parsed = parseTokenHref(entryOrPath.href || '', entryOrPath.chain || '');
      chain = normalizeBasedbotChainKey(entryOrPath.chain || parsed.chain);
      addr = String(entryOrPath.addr || parsed.addr || '').trim();
      if (!chain || !addr) return null;
      href = `/token/${encodeURIComponent(chain)}/${encodeURIComponent(addr)}`;
    } else {
      return null;
    }

    const key = chain + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
    const list = readRecentListRaw();
    const existing = list.find(it => (it.id || it.key) === key) || {};
    const mergedTitle = compact(extra.title || entryOrPath?.title || existing.title || shortAddr(addr));
    const now = Date.now();
    const item = {
      kind: 'token',
      id: key,
      chain,
      addr,
      title: mergedTitle,
      href,
      avatar: sanitizeUrl(extra.avatar || entryOrPath?.avatar || existing.avatar || ''),
      mc: extra.mc || entryOrPath?.mc || existing.mc || '',
      pct5m: extra.pct5m || entryOrPath?.pct5m || existing.pct5m || '',
      pct1h: extra.pct1h || entryOrPath?.pct1h || existing.pct1h || '',
      pct24h: extra.pct24h || entryOrPath?.pct24h || existing.pct24h || '',
      pct: extra.pct || entryOrPath?.pct || existing.pct || '',
      down: Boolean((extra.pct || entryOrPath?.pct || existing.pct || '').startsWith('-')),
      tsMs: now,
      age: formatAgeFromTimestamp(now)
    };
    const next = [item, ...list.filter(it => (it.id || it.key) !== key)].slice(0, 60);
    writeRecentListRaw(next);
    return item;
  }

  function mergeTokenRecordFields(prev, cur) {
    const prevTs = Number(prev?.tsMs) || 0;
    const curTs = Number(cur?.tsMs) || 0;
    const newer = curTs > prevTs ? cur : prev;
    const older = curTs > prevTs ? prev : cur;
    const bestTs = Math.max(prevTs, curTs);
    const addr = newer.addr || older.addr || '';
    const short = addr ? shortAddr(addr) : '';
    const pick = (a, b) => (isNonEmptyVal(a) ? a : (isNonEmptyVal(b) ? b : ''));
    const newerTitle = cleanBasedbotDocTitle(newer.title || '');
    const olderTitle = cleanBasedbotDocTitle(older.title || '');
    const bestTitle = (newerTitle && newerTitle !== short)
      ? newerTitle
      : ((olderTitle && olderTitle !== short) ? olderTitle : (newerTitle || olderTitle || short));
    const bestPct5m = pick(newer.pct5m, older.pct5m);
    const bestPct1h = pick(newer.pct1h, older.pct1h);
    const bestPct24h = pick(newer.pct24h, older.pct24h);
    const bestPct = pick(newer.pct, older.pct) || bestPct24h;
    return {
      ...older,
      ...newer,
      title: bestTitle,
      avatar: pick(newer.avatar, older.avatar),
      mc: pick(newer.mc, older.mc),
      pct5m: bestPct5m,
      pct1h: bestPct1h,
      pct24h: bestPct24h,
      pct: bestPct,
      down: bestPct ? String(bestPct).startsWith('-') : Boolean(newer.down),
      tsMs: bestTs,
      age: bestTs ? formatAgeFromTimestamp(bestTs) : (newer.age || older.age || '')
    };
  }

  function readBasedbotRecent(colChain = 'all') {
    const own = readRecentListRaw();
    const native = readNativeBasedbotRecent();
    const byKey = new Map();
    let idx = 0;
    for (const it of [...own, ...native]) {
      if (!it || typeof it !== 'object') continue;
      const k = String(it.id || it.href || '').toLowerCase();
      if (!k) continue;
      const cleanT = cleanBasedbotDocTitle(it.title || '') || shortAddr(it.addr || '');
      const normalized = { ...it, title: cleanT };
      const existing = byKey.get(k);
      if (existing) {
        existing.item = mergeTokenRecordFields(existing.item, normalized);
      } else {
        byKey.set(k, { item: normalized, idx: idx++ });
      }
    }
    const entries = [...byKey.values()];
    entries.sort((a, b) => ((Number(b.item.tsMs) || 0) - (Number(a.item.tsMs) || 0)) || (a.idx - b.idx));
    const merged = entries.map(e => enrichTokenItem(e.item));
    const target = normalizeBasedbotChainKey(colChain || 'all') || 'all';
    if (target === 'all') return merged;
    return filterItemsByBasedbotChain(merged, target);
  }

  function readNativeBasedbotWatchlist() {
    if (typeof localStorage === 'undefined') return [];
    const out = [];
    const seen = new Set();
    try {
      const raw = JSON.parse(localStorage.getItem('axiom_watchlist') || '[]');
      if (!Array.isArray(raw)) return [];
      for (const row of raw) {
        const addr = String(row?.address || '').trim();
        const cid = row?.chain;
        const ch = normalizeBasedbotChainKey(cid);
        if (!addr || !ch) continue;
        const rawCid = row?.chainId ?? row?.chain_id ?? cid;
        if (rawCid !== null && rawCid !== undefined && typeof rawCid !== 'boolean' && String(rawCid).trim() !== '' && Number.isFinite(Number(rawCid))) {
          recordDiscoveredChainId(ch, Number(rawCid));
        }
        const key = ch + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
        if (seen.has(key)) continue;
        seen.add(key);
        const snap = lookupBasedbotSnapshot(cid, addr);
        const sym = compact(row?.symbol || snap?.symbol || snap?.name || shortAddr(addr));
        const mc = snap ? formatCompactUsd(snap.market_cap_usd) : '';
        const p24 = snap ? parsePctValue(snap.price_change_24h) : null;
        const pct24h = p24 !== null ? formatPct(p24) : '';
        const tsMs = parseTimestampMs(row?.addedAt || snap?.created_at || 0);
        out.push(enrichTokenItem({
          kind: 'token',
          id: key,
          chain: ch,
          addr,
          title: sym || shortAddr(addr),
          href: `/token/${encodeURIComponent(ch)}/${encodeURIComponent(addr)}`,
          avatar: snap ? resolveBasedbotTokenIcon(snap) : '',
          mc,
          pct5m: '',
          pct1h: '',
          pct24h,
          pct: pct24h,
          down: pct24h.startsWith('-'),
          tsMs,
          age: tsMs ? formatAgeFromTimestamp(tsMs) : ''
        }));
      }
    } catch {}
    return out;
  }

  // DOM fallback readers (Watchlist sub-bar, /base, /pulse/<chain>, /trackers)
  function isExcludedChromeEl(el, allowSubBar = false) {
    if (!el?.closest) return false;
    if (el.closest('header, nav, footer, .footer-bar, [data-xxbb-sb-dock], [data-xxbb-sb-root], [data-xxbb-sb], [data-xxyy-basedbot-trigger], [data-xxyy-basedbot-popover-host]')) {
      return true;
    }
    if (!allowSubBar && el.closest('#__next > div > div:nth-child(2)')) return true;
    return false;
  }

  function isBasedbotUnauthenticated(doc) {
    if (!doc?.querySelectorAll) return false;
    const hdr = doc.querySelector('header') || doc;
    for (const btn of hdr.querySelectorAll('button, a') || []) {
      const t = compact(btn.textContent || '');
      if (/^(?:连接|connect(?:\s+wallet)?)$/i.test(t)) return true;
    }
    return false;
  }

  function pickBasedbotMcFromText(txtAll) {
    const raw = String(txtAll || '');
    const explicit = raw.match(/(?:\bMC|Mkt\s*Cap|Market\s*Cap|MCap|市值|流通市值)\s*[:：]?\s*(\$[\d.,]+\s*[KMBT]?)/i);
    if (explicit) return explicit[1].replace(/\s+/g, '');
    const suffixed = raw.match(/\$[\d.,]+\s*[KMBT](?![a-zA-Z])/i);
    if (suffixed) return suffixed[0].replace(/\s+/g, '');
    const large = raw.match(/\$[1-9]\d{2,}(?:,\d{3})*(?:\.\d+)?/);
    return large ? large[0] : '';
  }

  function scrapeTokenLinksFromRoot(root, chainHint = '', allowSubBar = false) {
    if (!root?.querySelectorAll) return [];
    const out = [];
    const seen = new Set();
    const now = Date.now();
    for (const a of root.querySelectorAll('a[href*="/token/"]') || []) {
      if (isExcludedChromeEl(a, allowSubBar)) continue;
      const href = a.getAttribute('href') || '';
      const parsed = parseTokenHref(href, chainHint);
      if (!parsed.addr || !parsed.chain || seen.has(parsed.key)) continue;
      seen.add(parsed.key);
      const card = a.closest('tr, [role="row"], [data-index], article, li') || a;
      const txtAll = compact(card.textContent || a.textContent || '');
      const mcVal = pickBasedbotMcFromText(txtAll);
      const pctMatch = txtAll.match(/[+-]?\d+(?:\.\d+)?%/);
      const img = card.querySelector?.('img');
      const avatar = img ? sanitizeUrl(img.getAttribute('src') || img.src || '') : '';
      const rawTitle = compact(a.textContent || '').split(/\s+/)[0] || shortAddr(parsed.addr);
      const pctVal = pctMatch ? pctMatch[0] : '';
      out.push({
        kind: 'token',
        id: parsed.key,
        chain: parsed.chain,
        addr: parsed.addr,
        title: rawTitle.slice(0, 20),
        href: `/token/${encodeURIComponent(parsed.chain)}/${encodeURIComponent(parsed.addr)}`,
        avatar,
        mc: mcVal,
        mcAt: mcVal ? now : 0,
        pct24h: pctVal,
        pct: pctVal,
        pctAt: pctVal ? now : 0,
        down: Boolean(pctVal && pctVal.startsWith('-')),
        tsMs: 0,
        age: ''
      });
    }
    return out;
  }

  function readCurrentBasedbotTokenDomMeta(doc, fallbackAddr = '', fallbackChain = '') {
    if (!doc?.querySelectorAll) return null;
    const p = typeof location !== 'undefined' ? String(location.pathname || '') : '';
    const parsedPath = parseTokenHref(p, fallbackChain);
    const addr = String(fallbackAddr || parsedPath.addr || '').trim();
    const chain = normalizeBasedbotChainKey(fallbackChain || parsedPath.chain || '');
    if (!addr || !chain) return null;

    const isIgnoredTokenHeaderEl = el => Boolean(
      !el
      || el.closest?.('header, nav, footer, .footer-bar, [data-xxbb-sb-dock], [data-xxbb-sb-root], [data-xxbb-sb], [data-xxbb-watchlist-bar], [data-xxbb-dashboard], [data-xxbb-trade-pane], table.w-full.table-fixed, #__next > div > div:nth-child(2), iframe')
    );

    let mc = '';
    let pct5m = '';
    let pct1h = '';
    let pct24h = '';
    let title = '';
    let avatar = '';

    const mainRoot = doc.querySelector?.('main') || doc.querySelector?.('#__next') || doc.body || doc;
    if (mainRoot) {
      const h1 = mainRoot.querySelector?.('h1');
      if (h1 && !isIgnoredTokenHeaderEl(h1)) {
        const t = compact(h1.textContent || '').split(/\s+/)[0];
        if (t && t.length <= 24) title = t;
      }
      for (const img of mainRoot.querySelectorAll?.('img[src*="token"], img[src*="storage.basedbot"], h1 img') || []) {
        if (isIgnoredTokenHeaderEl(img)) continue;
        const src = sanitizeUrl(img.getAttribute?.('src') || img.src || '');
        if (src) { avatar = src; break; }
      }
      const nodes = mainRoot.querySelectorAll?.('div, span, p, dt, dd, strong') || [];
      let checked = 0;
      for (const el of nodes) {
        if (++checked > 360) break;
        if (isIgnoredTokenHeaderEl(el)) continue;
        const t = compact(el.textContent || '');
        if (!t || t.length > 96) continue;
        if (!mc) {
          const mLabel = t.match(/^(?:MC|Mkt\s*Cap|Market\s*Cap|MCap|市值|流通市值)\s*[:：]?\s*(\$[\d.,]+\s*[KMBT]?)$/i);
          if (mLabel) {
            mc = mLabel[1].replace(/\s+/g, '');
          } else if (/^(?:MC|Mkt\s*Cap|Market\s*Cap|MCap|市值|流通市值)$/i.test(t)) {
            const sib = el.nextElementSibling || el.parentElement?.nextElementSibling || el.parentElement;
            const sibTxt = compact(sib?.textContent || '');
            const hitMc = pickBasedbotMcFromText(sibTxt);
            if (hitMc) mc = hitMc;
          }
        }
        const assignPct = (labelRe, curVal) => {
          if (curVal) return curVal;
          const mInline = t.match(new RegExp(`^(?:${labelRe})\\s*[:：]?\\s*([+-]?\\d[\\d,]*(?:\\.\\d+)?\\s*%)$`, 'i'));
          if (mInline) {
            const num = parsePctValue(mInline[1]);
            return num !== null ? formatPct(num) : '';
          }
          if (new RegExp(`^(?:${labelRe})$`, 'i').test(t)) {
            const sib = el.nextElementSibling || el.parentElement?.nextElementSibling || el.parentElement;
            const sibTxt = compact(sib?.textContent || '');
            const mSib = sibTxt.match(/[+-]?\d[\d,]*(?:\.\d+)?\s*%/);
            if (mSib) {
              const num = parsePctValue(mSib[0]);
              return num !== null ? formatPct(num) : '';
            }
          }
          return '';
        };
        pct5m = assignPct('5m|5分', pct5m);
        pct1h = assignPct('1h|1小时', pct1h);
        pct24h = assignPct('24h|24小时|涨跌幅?', pct24h);
        if (mc && pct5m && pct1h && pct24h) break;
      }
    }

    if (!mc && typeof doc.title === 'string') {
      const mTitleMc = doc.title.match(/(\$[\d.,]+[KMBT])\b/i);
      if (mTitleMc) mc = mTitleMc[1].replace(/\s+/g, '');
    }
    if (!title && typeof doc.title === 'string') {
      title = cleanBasedbotDocTitle(doc.title).split(/\s+/)[0] || '';
    }
    if (!mc && !pct5m && !pct1h && !pct24h) return null;

    const now = Date.now();
    const pct = pct24h || '';
    return {
      kind: 'token',
      id: chain + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr),
      chain,
      addr,
      title: title || shortAddr(addr),
      href: `/token/${encodeURIComponent(chain)}/${encodeURIComponent(addr)}`,
      avatar,
      mc,
      mcAt: mc ? now : 0,
      pct5m,
      pct1h,
      pct24h,
      pct,
      pctAt: (pct5m || pct1h || pct24h) ? now : 0,
      down: pct.startsWith('-')
    };
  }

  function mergeDomScrapedItemsToMeta(rawItems, sourcePrefix = 'bar') {
    if (!Array.isArray(rawItems) || !rawItems.length) return;
    const changedItems = [];
    for (const it of rawItems) {
      if (!it || !it.addr) continue;
      const key = sourcePrefix + ':' + (it.id || (it.chain + ':' + it.addr)).toLowerCase();
      const prev = lastDomBarByKey.get(key);
      const curMc = it.mc || '';
      const curPct = it.pct24h || it.pct || '';
      const hasAnyExistingMeta = Boolean(getTokenMetaFor(it)?.mc || getTokenMetaFor(it)?.pct24h);
      if (!prev) {
        lastDomBarByKey.set(key, { mc: curMc, pct: curPct });
        if (!hasAnyExistingMeta && (curMc || curPct)) changedItems.push(it);
        continue;
      }
      if ((curMc && curMc !== prev.mc) || (curPct && curPct !== prev.pct)) {
        lastDomBarByKey.set(key, { mc: curMc || prev.mc, pct: curPct || prev.pct });
        changedItems.push({
          ...it,
          mc: curMc !== prev.mc ? curMc : '',
          mcAt: curMc !== prev.mc ? it.mcAt : 0,
          pct24h: curPct !== prev.pct ? curPct : '',
          pct: curPct !== prev.pct ? curPct : '',
          pctAt: curPct !== prev.pct ? it.pctAt : 0
        });
      }
    }
    if (changedItems.length) mergeParsedIntoTokenMeta(changedItems, { includePct: true });
  }

  function readBasedbotFavDom(doc, colChain) {
    if (!doc?.querySelector) return [];
    const subBar = doc.querySelector('#__next > div > div:nth-child(2)');
    const rawItems = subBar ? scrapeTokenLinksFromRoot(subBar, colChain, true) : [];
    if (rawItems.length) mergeDomScrapedItemsToMeta(rawItems, 'favbar');
    const items = rawItems.map(it => enrichTokenItem(it));
    return colChain && colChain !== 'all' ? filterItemsByBasedbotChain(items, colChain) : items;
  }

  function readBasedbotTrendingDom(doc, colChain) {
    if (!doc) return [];
    const p = doc?.location?.pathname ? String(doc.location.pathname) : (typeof location !== 'undefined' ? String(location.pathname || '') : '');
    if (!/^\/(?:base|pulse\b|$)/i.test(p) && !doc.querySelector?.('[data-xxbb-trending-dom]')) return [];
    const mainArea = doc.querySelector?.('main') || doc.querySelector?.('#__next') || doc.body || doc;
    const rawItems = scrapeTokenLinksFromRoot(mainArea, colChain, false);
    if (rawItems.length) mergeDomScrapedItemsToMeta(rawItems, 'trenddom');
    const items = rawItems.map(it => enrichTokenItem(it));
    return colChain && colChain !== 'all' ? filterItemsByBasedbotChain(items, colChain) : items;
  }

  function readBasedbotTrackDom(doc, colChain) {
    if (!doc) return [];
    const p = doc?.location?.pathname ? String(doc.location.pathname) : (typeof location !== 'undefined' ? String(location.pathname || '') : '');
    if (!/^\/trackers\b/i.test(p)) return [];
    const root = doc.body || doc;
    if (!root?.querySelectorAll) return [];
    const links = root.querySelectorAll('a[href*="/token/"]') || [];
    if (!links.length) return [];
    const { walletMap } = readBasedbotTrackedWallets();
    const out = [];
    const seen = new Set();
    for (const a of links) {
      if (isExcludedChromeEl(a, false)) continue;
      const parsed = parseTokenHref(a.getAttribute('href') || '', colChain);
      if (!parsed.addr || !parsed.chain) continue;
      const card = a.closest('tr, [role="row"], [data-index], article, li') || null;
      if (!card) continue;
      const walletEl = card.querySelector?.('a[href*="/wallet/"], a[href*="/address/"], a[href*="/portfolio/"]');
      const walletHref = walletEl ? (walletEl.getAttribute('href') || '') : '';
      const walletAddrMatch = walletHref.match(/(0x[a-fA-F0-9]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})/);
      const rawWalletAddr = walletAddrMatch ? walletAddrMatch[1] : '';
      const normWallet = rawWalletAddr ? (/^0x/i.test(rawWalletAddr) ? rawWalletAddr.toLowerCase() : rawWalletAddr) : '';
      const mappedWallet = normWallet ? walletMap.get(normWallet) : null;
      const makerTxt = compact(mappedWallet?.label || walletEl?.textContent || '');
      if (!makerTxt) continue;
      const txtAll = compact(card.textContent || '');
      const isSell = /\b(?:sell|sold)\b|卖出|减仓|清仓/i.test(txtAll);
      const isBuy = !isSell && /\b(?:buy|bought)\b|买入|加仓|建仓/i.test(txtAll);
      if (!isSell && !isBuy) continue;
      const mcVal = pickBasedbotMcFromText(txtAll);
      const stripped = mcVal ? txtAll.replace(mcVal, ' ') : txtAll;
      const amtMatch = stripped.match(/\$[\d.,]+\s*[KMB]?|\b\d+(?:\.\d+)?\s*(?:SOL|ETH|BNB|USDC|USDT)\b/i);
      if (!amtMatch) continue;
      const dedupeId = `${parsed.key}:${normWallet || makerTxt}:${isSell ? 'sell' : 'buy'}:${amtMatch[0]}`;
      if (seen.has(dedupeId)) continue;
      seen.add(dedupeId);
      out.push({
        kind: 'track',
        id: 'domtr:' + dedupeId,
        chain: parsed.chain,
        addr: parsed.addr,
        symbol: (compact(a.textContent || '').split(/\s+/)[0] || shortAddr(parsed.addr)).slice(0, 20),
        href: `/token/${encodeURIComponent(parsed.chain)}/${encodeURIComponent(parsed.addr)}`,
        walletAddress: rawWalletAddr || mappedWallet?.address || '',
        maker: makerTxt,
        side: isSell ? 'sell' : 'buy',
        sideText: isSell ? '卖出' : '买入',
        down: isSell,
        amount: amtMatch[0].replace(/\s+/g, ' ').trim(),
        mc: mcVal || '—',
        tsMs: 0,
        age: ''
      });
    }
    return out;
  }

  function readBasedbotMonitorDom(doc, colChain) {
    if (!doc) return [];
    const p = doc?.location?.pathname ? String(doc.location.pathname) : (typeof location !== 'undefined' ? String(location.pathname || '') : '');
    if (!/^\/(?:trackers|pulse)\b/i.test(p)) return [];
    const rawItems = scrapeTokenLinksFromRoot(doc.body || doc, colChain, false);
    if (rawItems.length) mergeDomScrapedItemsToMeta(rawItems, 'mondom');
    return rawItems.map(it => enrichTokenItem(it));
  }

  const X_RESERVED_PATHS = new Set(['i', 'home', 'search', 'explore', 'intent', 'hashtag', 'settings', 'notifications', 'messages', 'compose', 'tos', 'privacy']);

  function findNativeXTrackerRoot(doc) {
    if (!doc?.querySelectorAll) return null;
    const explicit = doc.querySelectorAll('[data-testid*="x-tracker"], [data-x-tracker], [aria-label*="X 追踪"], [aria-label*="X Tracker"]') || [];
    for (const el of explicit) {
      if (!isExcludedChromeEl(el, false)) return el;
    }
    const candidates = doc.querySelectorAll('h1, h2, h3, h4, span, div, p') || [];
    for (const el of candidates) {
      if (isExcludedChromeEl(el, false)) continue;
      const t = compact(el.textContent || '');
      if (!/^(?:X\s*追踪器|X\s*Tracker)$/i.test(t)) continue;
      let cur = el.parentElement;
      for (let depth = 0; cur && depth < 5; depth++, cur = cur.parentElement) {
        if (isExcludedChromeEl(cur, false)) break;
        if (cur === doc.body || cur === doc.documentElement || cur.id === '__next') break;
        if (cur.querySelector?.('[data-xxbb-sb-dock]')) break;
        const txt = compact(cur.textContent || '');
        const hasTrackerChrome = /你关注的\s*X\s*账号|Tweets\s+from\s+X\s+accounts\s+you\s+follow|x\.com\/|twitter\.com\//i.test(txt)
          || Boolean(cur.querySelector?.('article, [data-tweet-id], [data-post-id], a[href*="x.com/"], a[href*="twitter.com/"]'));
        if (hasTrackerChrome) return cur;
      }
      if (el.parentElement && !isExcludedChromeEl(el.parentElement, false)) return el.parentElement;
    }
    return null;
  }

  function readBasedbotTwitterDom(doc, fk = '') {
    if (!doc) return [];
    const p = doc?.location?.pathname ? String(doc.location.pathname) : (typeof location !== 'undefined' ? String(location.pathname || '') : '');
    if (!/^\/trackers\b/i.test(p)) return [];
    if (fk && fk !== 'twitter_mine') return [];
    const root = findNativeXTrackerRoot(doc);
    if (!root || !root.querySelectorAll) return [];

    const cards = [];
    const seenEl = new Set();
    const structured = root.querySelectorAll('article, [data-tweet-id], [data-post-id], [data-index], li') || [];
    for (const el of structured) {
      if (!el || isExcludedChromeEl(el, false) || seenEl.has(el)) continue;
      if (el.querySelector?.('article, [data-tweet-id], [data-post-id]')) continue;
      seenEl.add(el);
      cards.push(el);
    }
    if (!cards.length) {
      const xLinks = root.querySelectorAll('a[href*="x.com/"], a[href*="twitter.com/"]') || [];
      for (const a of xLinks) {
        if (!a || isExcludedChromeEl(a, false)) continue;
        const card = a.closest?.('article, [data-tweet-id], [data-post-id], [data-index], li, div') || null;
        if (!card || card === root || isExcludedChromeEl(card, false) || seenEl.has(card)) continue;
        if (card.querySelector?.('[data-xxbb-sb-dock]')) continue;
        seenEl.add(card);
        cards.push(card);
      }
    }
    if (!cards.length) return [];

    const out = [];
    const seenKeys = new Set();
    const learnedHandles = [];
    for (const card of cards) {
      const links = card.querySelectorAll?.('a[href*="x.com/"], a[href*="twitter.com/"]') || [];
      let tweetUrl = '';
      let handle = '';
      for (const a of links) {
        const href = sanitizeUrl(a.getAttribute?.('href') || '');
        if (!href) continue;
        const hm = href.match(/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,30})(?:\/status\/(\d+)|\/|$)/i);
        if (!hm) continue;
        const candidateH = hm[1];
        if (X_RESERVED_PATHS.has(candidateH.toLowerCase())) continue;
        if (!handle) handle = candidateH;
        if (hm[2] && !tweetUrl) tweetUrl = href;
        else if (!tweetUrl) tweetUrl = href;
      }
      const rawCardTxt = compact(card.textContent || '');
      if (!rawCardTxt || /^(?:X\s*追踪器|X\s*Tracker|连接|Connect|切换\s*X\s*追踪面板)$/i.test(rawCardTxt)) continue;
      if (!handle) {
        const atM = rawCardTxt.match(/(?:^|\s)@([A-Za-z0-9_]{1,30})\b/);
        if (atM) handle = atM[1];
      }
      const normH = normalizeXHandle(handle);
      if (!normH) continue;

      const textEl = card.querySelector?.('[data-testid="tweetText"], [data-tweet-text], p') || null;
      let body = compact(textEl?.textContent || '');
      if (!body) {
        body = rawCardTxt
          .replace(new RegExp('@' + normH.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ')
          .trim();
      }
      body = compact(body);
      if (!body || body.length < 2) continue;
      if (/^(?:连接|Connect|关注|Following|X\s*追踪器|X\s*Tracker)$/i.test(body)) continue;

      const authorEl = card.querySelector?.('[data-testid="User-Name"] span, strong, b') || null;
      let author = compact(authorEl?.textContent || '');
      if (!author || /^@/.test(author) || /^0x[0-9a-f]{12,}$/i.test(author) || /^[1-9A-HJ-NP-Za-km-z]{31,}$/.test(author)) {
        author = normH;
      }

      const tokens = [];
      const seenTok = new Set();
      for (const ta of card.querySelectorAll?.('a[href*="/token/"]') || []) {
        const parsed = parseTokenHref(ta.getAttribute?.('href') || '', '');
        if (!parsed.chain || !parsed.addr || seenTok.has(parsed.key)) continue;
        seenTok.add(parsed.key);
        tokens.push({
          symbol: compact(ta.textContent || '').split(/\s+/)[0] || shortAddr(parsed.addr),
          href: `/token/${encodeURIComponent(parsed.chain)}/${encodeURIComponent(parsed.addr)}`,
          avatar: ''
        });
      }

      const imgs = card.querySelectorAll?.('img') || [];
      const authorAvatar = imgs[0] ? sanitizeUrl(imgs[0].getAttribute?.('src') || imgs[0].src || '') : '';
      const mediaUrl = imgs[1] ? sanitizeUrl(imgs[1].getAttribute?.('src') || imgs[1].src || '') : '';
      const timeEl = card.querySelector?.('time') || null;
      const tsMs = parseTimestampMs(timeEl?.getAttribute?.('datetime') || timeEl?.textContent || '');
      const dedupeKey = tweetUrl || `${normH}:${body.slice(0, 40)}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      learnedHandles.push(normH);

      out.push({
        kind: 'twitter',
        id: 'domtw:' + dedupeKey,
        author,
        handle: '@' + normH,
        authorAvatar,
        action: '',
        body,
        translation: '',
        mediaUrl,
        tweetUrl: tweetUrl || `https://x.com/${normH}`,
        tokens,
        featured: false,
        tsMs,
        age: tsMs ? formatAgeFromTimestamp(tsMs) : '',
        mineVerified: true,
        followedSource: 'dom'
      });
    }
    if (learnedHandles.length) {
      recordFollowedXHandles(learnedHandles, { replace: false, known: true });
    }
    return out;
  }

  // Adaptive chainId discovery from explicit DOM [data-chain-id][data-chain] attributes only
  function discoverChainIdsFromPage(doc) {
    try {
      if (doc?.querySelectorAll) {
        for (const el of doc.querySelectorAll('[data-chain-id][data-chain], [data-chain-id][href]') || []) {
          const cid = el.getAttribute('data-chain-id');
          const slug = el.getAttribute('data-chain') || detectBasedbotChain(el.getAttribute('href') || '');
          if (cid && slug) recordDiscoveredChainId(slug, cid);
        }
      }
    } catch {}
  }

  // Direct API fetchers for BasedBot Trending, Monitor, Track, Fav, and Social
  const apiInFlight = new Map();
  const apiPendingRerun = new Set();
  const lastApiPollAt = new Map();
  const lastLiveFeedAt = new Map();
  const lastEnrichAt = new Map();
  const loadingFeeds = new Set();
  const feedEmptyMsg = new Map();
  const loadMoreState = new Map();
  const framesByUrl = new Map();
  const frameObservers = new Map();
  let liveMainSyncTimer = 0;

  function getLoadMoreState(scopeKey) {
    let st = loadMoreState.get(scopeKey);
    if (!st) {
      st = { page: 1, cursor: '', before: '', loading: false, ended: false, lastTriggerAt: 0 };
      loadMoreState.set(scopeKey, st);
    }
    return st;
  }

  function mergeParsedIntoTokenMeta(parsed, { includePct = true } = {}) {
    if (!Array.isArray(parsed) || !parsed.length) return 0;
    const now = Date.now();
    let count = 0;
    for (const p of parsed) {
      if (!p || !p.addr) continue;
      const k1 = normalizeMetaKey(p.chain, p.addr);
      const k2 = normalizeMetaKey('', p.addr);
      const metaObj = {
        title: (p.title && p.title !== shortAddr(p.addr)) ? p.title : '',
        avatar: p.avatar,
        mc: p.mc
      };
      if (isNonEmptyVal(p.mc)) metaObj.mcAt = now;
      if (includePct) {
        metaObj.pct5m = p.pct5m;
        metaObj.pct1h = p.pct1h;
        metaObj.pct24h = p.pct24h;
        metaObj.pct = p.pct;
        if (isNonEmptyVal(p.pct5m) || isNonEmptyVal(p.pct1h) || isNonEmptyVal(p.pct24h) || isNonEmptyVal(p.pct)) {
          metaObj.pctAt = now;
        }
      }
      const cleanMeta = Object.fromEntries(
        Object.entries(metaObj).filter(([, v]) => isNonEmptyVal(v))
      );
      if (!Object.keys(cleanMeta).length) continue;
      if (k1) basedbotTokenMeta.set(k1, { ...(basedbotTokenMeta.get(k1) || {}), ...cleanMeta });
      if (k2) basedbotTokenMeta.set(k2, { ...(basedbotTokenMeta.get(k2) || {}), ...cleanMeta });
      count++;
    }
    return count;
  }

  async function enrichTokensPostApi(items, timeframe = '24h') {
    if (typeof fetch !== 'function' || !Array.isArray(items) || !items.length) return items;
    const tf = TOKEN_SORT_PERIODS.includes(timeframe) ? timeframe : '24h';
    const now = Date.now();
    const byCid = new Map();
    const seenByCid = new Map();
    for (const it of items) {
      if (!it?.addr || !it?.chain) continue;
      const addrStr = String(it.addr).trim();
      if (!addrStr) continue;
      const hasTitle = isNonEmptyVal(it.title) && it.title !== shortAddr(addrStr);
      const hasTfPct = !resolveTokenDisplayPct(it, tf).missing;
      if (isNonEmptyVal(it.mc) && isNonEmptyVal(it.avatar) && hasTitle && hasTfPct && isTokenMetaFresh(it, now)) continue;
      const cid = discoveredChainIds.get(normalizeBasedbotChainKey(it.chain));
      if (cid === undefined || cid === null) continue;
      const key = String(cid);
      if (!byCid.has(key)) {
        byCid.set(key, []);
        seenByCid.set(key, new Set());
      }
      const normAddr = /^0x/i.test(addrStr) ? addrStr.toLowerCase() : addrStr;
      const addrSeen = seenByCid.get(key);
      if (!addrSeen.has(normAddr)) {
        addrSeen.add(normAddr);
        byCid.get(key).push(addrStr);
      }
    }
    if (!byCid.size) return items;
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    for (const [cidStr, addrs] of byCid.entries()) {
      for (let i = 0; i < addrs.length; i += 30) {
        const chunk = addrs.slice(i, i + 30);
        try {
          const res = await fetch(`${origin}/api/tokens`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ addresses: chunk, chains: cidStr, timeframe: tf })
          });
          if (!res || !res.ok) continue;
          const json = await res.json();
          const parsed = parseBasedbotTokensPayload(json, chainIdToSlug.get(cidStr) || '', tf);
          mergeParsedIntoTokenMeta(parsed, { includePct: true });
        } catch {}
      }
    }
    return items.map(it => enrichTokenItem(it));
  }

  async function fetchBasedbotTrendingApi(colChain = 'solana', period = '24h', page = 1) {
    discoverChainIdsFromPage(typeof document !== 'undefined' ? document : null);
    if (typeof fetch !== 'function') return { ok: false, items: [] };
    const normChain = normalizeBasedbotChainKey(colChain || 'solana') || 'solana';
    const knownId = discoveredChainIds.get(normChain);
    const tf = TOKEN_SORT_PERIODS.includes(period) ? period : '24h';
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    let items = [];
    let status = 0;
    let lastOk = false;

    for (const tabName of ['top', 'trending']) {
      const params = new URLSearchParams({ limit: '50', timeframe: tf, tab: tabName });
      if (knownId !== undefined && knownId !== null) params.set('chain', String(knownId));
      if (page > 1) params.set('page', String(page));
      try {
        const res = await fetch(`${origin}/api/tokens?${params.toString()}`, { credentials: 'include' });
        status = res?.status || status;
        if (res && res.ok) {
          lastOk = true;
          const json = await res.json();
          const parsed = parseBasedbotTokensPayload(json, knownId !== undefined ? normChain : '', tf);
          if (parsed && parsed.length) {
            const scoped = normChain !== 'all' ? filterItemsByBasedbotChain(parsed, normChain) : parsed;
            items = (scoped.length || knownId !== undefined) ? scoped : parsed;
            if (items.length) break;
          }
        }
      } catch {}
    }

    if (!items.length && knownId !== undefined && page === 1 && normChain !== 'all') {
      try {
        const fbParams = new URLSearchParams({ limit: '50', timeframe: tf, tab: 'top' });
        const fbRes = await fetch(`${origin}/api/tokens?${fbParams.toString()}`, { credentials: 'include' });
        if (fbRes && fbRes.ok) {
          lastOk = true;
          status = fbRes.status;
          const fbJson = await fbRes.json();
          const fbParsed = parseBasedbotTokensPayload(fbJson, '', tf);
          if (fbParsed) {
            const scopedFb = filterItemsByBasedbotChain(fbParsed, normChain);
            items = scopedFb.length ? scopedFb : fbParsed;
          }
        }
      } catch {}
    }

    if (!items.length && !lastOk) return { ok: false, status, items: [] };
    return { ok: Boolean(items.length || lastOk), status, items };
  }

  async function fetchBasedbotMonitorApi(colChain = 'all') {
    const { addresses, walletMap } = readBasedbotTrackedWallets();
    if (!addresses.length || typeof fetch !== 'function') return { ok: false, items: [], hasWallets: false };
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    const payload = { wallets: addresses.slice(0, 80) };
    const cid = colChain && colChain !== 'all' ? discoveredChainIds.get(normalizeBasedbotChainKey(colChain)) : null;
    if (cid !== undefined && cid !== null) payload.chains = String(cid);
    try {
      let res = await fetch(`${origin}/api/tracker/monitor`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      let json = res && res.ok ? await res.json() : null;
      let parsed = json ? parseBasedbotMonitorPayload(json, colChain !== 'all' ? colChain : '', walletMap) : null;
      // If chain-scoped query returned empty, also fetch unfiltered multi-chain so 'all' cache is populated
      if ((!parsed || !parsed.length) && payload.chains) {
        const allRes = await fetch(`${origin}/api/tracker/monitor`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ wallets: addresses.slice(0, 80) })
        });
        if (allRes && allRes.ok) {
          const allJson = await allRes.json();
          const allParsed = parseBasedbotMonitorPayload(allJson, '', walletMap) || [];
          if (allParsed.length) {
            saveCache('all', 'monitor', allParsed);
            return { ok: true, items: allParsed, allItems: allParsed, hasWallets: true };
          }
        }
      }
      return { ok: Boolean(res && res.ok), items: parsed || [], allItems: payload.chains ? [] : (parsed || []), hasWallets: true };
    } catch {
      return { ok: false, items: [], hasWallets: true };
    }
  }

  async function fetchBasedbotTrackApi(colChain = 'all', beforeCursor = '') {
    const { addresses, walletMap } = readBasedbotTrackedWallets();
    if (!addresses.length || typeof fetch !== 'function') return { ok: false, items: [], hasWallets: false };
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    const payload = { wallets: addresses.slice(0, 80), limit: 80 };
    if (beforeCursor) payload.before = beforeCursor;
    const cid = colChain && colChain !== 'all' ? discoveredChainIds.get(normalizeBasedbotChainKey(colChain)) : null;
    if (cid !== undefined && cid !== null) payload.chains = String(cid);
    try {
      let res = await fetch(`${origin}/api/tracker/trades`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      let json = res && res.ok ? await res.json() : null;
      let parsed = json ? parseBasedbotTrackPayload(json, colChain !== 'all' ? colChain : '', walletMap) : null;
      if ((!parsed || !parsed.length) && payload.chains && !beforeCursor) {
        const allRes = await fetch(`${origin}/api/tracker/trades`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ wallets: addresses.slice(0, 80), limit: 80 })
        });
        if (allRes && allRes.ok) {
          const allJson = await allRes.json();
          const allParsed = parseBasedbotTrackPayload(allJson, '', walletMap) || [];
          if (allParsed.length) {
            saveCache('all', 'track', allParsed);
            return { ok: true, items: allParsed, allItems: allParsed, hasWallets: true, hasMore: Boolean(allJson?.hasMore) };
          }
        }
      }
      return { ok: Boolean(res && res.ok), items: parsed || [], allItems: payload.chains ? [] : (parsed || []), hasWallets: true, hasMore: Boolean(json?.hasMore) };
    } catch {
      return { ok: false, items: [], hasWallets: true };
    }
  }

  async function fetchBasedbotTwitterApi(subKey = 'all', cursor = '') {
    if (typeof fetch !== 'function') return { ok: false, items: [], nextCursor: '', hasFollowed: false };
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    try {
      if (subKey === 'mine') {
        const { addresses } = readBasedbotTrackedWallets();
        const { handles } = readBasedbotFollowedXHandles();
        const hasFollowed = addresses.length > 0 || handles.length > 0;
        if (!addresses.length) {
          return {
            ok: true,
            items: [],
            nextCursor: '',
            confirmedEmpty: handles.length === 0,
            hasFollowed,
            noWalletApi: true
          };
        }
        const res = await fetch(`${origin}/api/social-posts/wallets`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ wallets: addresses.slice(0, 80), platform: 'fomo', limit: 40, cursor: cursor || null })
        });
        if (!res || !res.ok) {
          return { ok: false, items: [], nextCursor: '', confirmedEmpty: false, hasFollowed };
        }
        const json = await res.json();
        const parsed = (parseBasedbotTwitterPayload(json) || [])
          .map(it => ({ ...it, mineVerified: true, followedSource: 'wallets' }));
        return {
          ok: true,
          items: parsed,
          nextCursor: String(json?.nextCursor || ''),
          confirmedEmpty: parsed.length === 0 && handles.length === 0,
          hasFollowed
        };
      }
      const sp = new URLSearchParams({ platform: 'fomo', limit: '40' });
      if (cursor) sp.set('cursor', cursor);
      const res = await fetch(`${origin}/api/social-posts/feed?${sp.toString()}`, { credentials: 'include' });
      if (!res || !res.ok) return { ok: false, items: [], nextCursor: '' };
      const json = await res.json();
      const parsed = parseBasedbotTwitterPayload(json) || [];
      if (subKey === 'rec') {
        const featured = parsed.filter(it => it.featured || (it.tokens && it.tokens.length));
        return { ok: true, items: featured.length ? featured : parsed, nextCursor: String(json?.nextCursor || '') };
      }
      return { ok: true, items: parsed, nextCursor: String(json?.nextCursor || '') };
    } catch {
      return { ok: false, items: [], nextCursor: '' };
    }
  }

  function detachBasedbotFrameObserver(frameKey) {
    const prev = frameObservers.get(frameKey);
    if (!prev) return;
    try { prev.obs?.disconnect?.(); } catch {}
    if (prev.timer) {
      try { clearTimeout(prev.timer); } catch {}
    }
    frameObservers.delete(frameKey);
  }

  function readAndSyncBasedbotFeederFrame(frameKey, baseFeed, colChain, fDoc) {
    if (!fDoc) return false;
    const scraped = FEEDS[baseFeed]?.read?.(fDoc, colChain, baseFeed) || [];
    if (!scraped.length) return false;
    const scopeKey = scopeIdFor(colChain, baseFeed);
    lastLiveFeedAt.set(scopeKey, Date.now());
    feedEmptyMsg.delete(scopeKey);
    if (baseFeed === 'track' || baseFeed === 'twitter') {
      const prev = getCache(colChain, baseFeed) || [];
      const { items: merged, newKeys } = mergeStreamItems(prev, scraped, cacheCapForFeed(baseFeed), colChain !== 'all' ? { chain: colChain } : {});
      saveCache(colChain, baseFeed, merged, { immediate: false });
      if (isDomConnected(dock)) syncViewsForScope(baseFeed, colChain, merged, '', newKeys);
    } else {
      saveCache(colChain, baseFeed, scraped, { immediate: false });
      if (isDomConnected(dock)) syncViewsForScope(baseFeed, colChain, scraped);
    }
    return true;
  }

  function attachBasedbotFrameObserver(frameKey, frame, baseFeed, colChain) {
    if (!frameKey || !frame || typeof MutationObserver !== 'function') return;
    let doc = null;
    try { doc = frame.contentDocument; } catch { doc = null; }
    if (!doc || String(doc.location?.href || '') === 'about:blank') return;
    const root = doc.body || doc.documentElement;
    if (!root) return;
    const prev = frameObservers.get(frameKey);
    if (prev && prev.root === root) return;
    if (prev) detachBasedbotFrameObserver(frameKey);
    let timer = 0;
    const triggerSoon = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = 0;
        const cur = frameObservers.get(frameKey);
        if (cur) cur.timer = 0;
        if (typeof document === 'undefined' || document.hidden || !isDomConnected(dock)) return;
        try {
          if (frame.contentDocument) readAndSyncBasedbotFeederFrame(frameKey, baseFeed, colChain, frame.contentDocument);
        } catch {}
      }, 24);
      if (typeof timer?.unref === 'function') timer.unref();
      const cur = frameObservers.get(frameKey);
      if (cur) cur.timer = timer;
    };
    try {
      const obs = new MutationObserver(() => triggerSoon());
      obs.observe(root, { childList: true, subtree: true, characterData: true });
      frameObservers.set(frameKey, { obs, root, timer: 0, baseFeed, colChain });
    } catch {}
  }

  function cleanupFeederFrames() {
    for (const k of [...frameObservers.keys()]) detachBasedbotFrameObserver(k);
    for (const [key, frame] of [...framesByUrl.entries()]) {
      try { frame?.remove?.(); } catch {}
      framesByUrl.delete(key);
    }
  }

  function ensureBasedbotFeederFrame(baseFeed, colChain = 'solana', force = false) {
    if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') return null;
    if (document.hidden) return null;
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    const feedMeta = FEEDS[baseFeed];
    if (!feedMeta || feedMeta.localOnly || typeof feedMeta.buildUrl !== 'function') return null;
    const targetPath = feedMeta.buildUrl(colChain);
    const frameKey = baseFeed + ':' + (colChain || 'all');
    const existing = framesByUrl.get(frameKey);
    if (existing && isDomConnected(existing)) {
      if (force) {
        try { existing.src = origin + targetPath; } catch {}
      }
      attachBasedbotFrameObserver(frameKey, existing, baseFeed, colChain);
      return existing;
    }
    if (framesByUrl.size >= 5) {
      const oldestKey = framesByUrl.keys().next().value;
      const oldestFrame = framesByUrl.get(oldestKey);
      detachBasedbotFrameObserver(oldestKey);
      try { oldestFrame?.remove?.(); } catch {}
      framesByUrl.delete(oldestKey);
    }
    const frame = document.createElement('iframe');
    frame.setAttribute('data-xxbb-sb-frame', baseFeed);
    frame.setAttribute('data-xxbb-sb-chain', colChain || 'all');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    if (frame.style) {
      frame.style.position = 'fixed';
      frame.style.left = '-9999px';
      frame.style.top = '0';
      frame.style.width = '420px';
      frame.style.height = '3200px';
      frame.style.opacity = '0';
      frame.style.pointerEvents = 'none';
      frame.style.border = '0';
      frame.style.zIndex = '-1';
    }
    frame.src = origin + targetPath;
    frame.addEventListener?.('load', () => {
      try {
        const fDoc = frame.contentDocument;
        attachBasedbotFrameObserver(frameKey, frame, baseFeed, colChain);
        if (fDoc) readAndSyncBasedbotFeederFrame(frameKey, baseFeed, colChain, fDoc);
      } catch {}
    });
    document.body.append(frame);
    framesByUrl.set(frameKey, frame);
    return frame;
  }

  function isMainRouteCoveringFeed(baseFeed, colChain) {
    const p = typeof location !== 'undefined' ? String(location.pathname || '').toLowerCase() : '';
    if (baseFeed === 'recent') return true;
    if (baseFeed === 'fav') {
      const subBar = typeof document !== 'undefined' ? document.querySelector?.('#__next > div > div:nth-child(2)') : null;
      return Boolean(subBar?.querySelector?.('a[href*="/token/"]') || /^\/base\b/.test(p));
    }
    if (baseFeed === 'trending') {
      if (/^\/(?:base|$)/.test(p)) return colChain === 'solana' || colChain === 'all' || !colChain;
      const mPulse = p.match(/^\/pulse\/([a-z0-9_-]+)/);
      return Boolean(mPulse && normalizeBasedbotChainKey(mPulse[1]) === normalizeBasedbotChainKey(colChain));
    }
    if (baseFeed === 'track' || baseFeed === 'monitor' || baseFeed === 'twitter') {
      return /^\/trackers\b/.test(p);
    }
    return false;
  }

  function syncBasedbotFeederFrames(cols = getCols()) {
    if (typeof document === 'undefined' || document.hidden || !isDomConnected(dock)) return;
    if (typeof location !== 'undefined' && typeof location.hostname === 'string' && !location.hostname) return;
    const wanted = new Map();
    for (const col of cols) {
      if (col.collapsed) continue;
      const fk = feedKeyForCol(col);
      const base = feedBaseKey(fk);
      if (base === 'recent' || base === 'fav') continue;
      const colChain = resolveColEffectiveChain(col);
      if (isMainRouteCoveringFeed(base, colChain)) continue;
      const frameKey = base + ':' + (colChain || 'all');
      if (!wanted.has(frameKey)) wanted.set(frameKey, { base, colChain });
    }
    for (const [frameKey, frame] of [...framesByUrl.entries()]) {
      if (!wanted.has(frameKey)) {
        detachBasedbotFrameObserver(frameKey);
        try { frame?.remove?.(); } catch {}
        framesByUrl.delete(frameKey);
      }
    }
    for (const { base, colChain } of wanted.values()) {
      ensureBasedbotFeederFrame(base, colChain, false);
    }
  }

  function refreshAllOpenTokenViews(touchedKeys = null) {
    if (!isDomConnected(dock)) return;
    const hasFilter = touchedKeys instanceof Set;
    if (hasFilter && !touchedKeys.size) return;
    const refreshedScopes = new Set();
    for (const col of getCols()) {
      if (col.collapsed) continue;
      const cfk = feedKeyForCol(col);
      const base = feedBaseKey(cfk);
      if (base === 'twitter' || base === 'track') continue;
      const cch = resolveColEffectiveChain(col);
      const scopes = cch !== 'all' ? [cch, 'all'] : ['all'];
      for (const sc of scopes) {
        const cached = getCache(sc, cfk);
        if (cached?.length) {
          const scopeTag = sc + ':' + cfk;
          if (refreshedScopes.has(scopeTag)) break;
          if (hasFilter) {
            if (!cached.some(it => isTokenItemTouched(it, touchedKeys))) break;
            let changed = false;
            const enriched = cached.map(it => {
              if (!isTokenItemTouched(it, touchedKeys)) return it;
              changed = true;
              return enrichTokenItem(it);
            });
            if (changed) {
              refreshedScopes.add(scopeTag);
              saveCache(sc, cfk, enriched, { immediate: false });
              syncViewsForScope(cfk, sc, enriched);
            }
          } else {
            refreshedScopes.add(scopeTag);
            const enriched = cached.map(it => enrichTokenItem(it));
            saveCache(sc, cfk, enriched, { immediate: false });
            syncViewsForScope(cfk, sc, enriched);
          }
          break;
        }
      }
    }
  }

  function flushPendingWsTokenViews() {
    wsRefreshRafId = 0;
    if (!pendingWsTouchedTokens.size) return;
    const batchTouched = new Set(pendingWsTouchedTokens);
    pendingWsTouchedTokens.clear();
    refreshAllOpenTokenViews(batchTouched);
  }

  function scheduleWsTokenViewsRefresh(touchedSet) {
    if (!(touchedSet instanceof Set) || !touchedSet.size) return;
    for (const k of touchedSet) pendingWsTouchedTokens.add(k);
    if (typeof requestAnimationFrame === 'function') {
      if (!wsRefreshRafId) {
        wsRefreshRafId = requestAnimationFrame(flushPendingWsTokenViews);
      }
    } else {
      flushPendingWsTokenViews();
    }
  }

  const WS_BATCH_ENTRY_CAP = 5000;
  const WS_BATCH_ENTRY_NODE_BUDGET = 48;
  const WS_DEFAULT_NODE_BUDGET = 220;
  const WS_DEFAULT_ARRAY_LIMIT = 80;
  const WS_CHILD_KEYS = [
    'data', 'payload', 'batch', 'args', 'result', 'token', 'tokens', 'pool',
    'metrics', 'metadata', 'tokenMetadata', 'token_metadata', 'trade', 'trades',
    'swap', 'swaps', 'post', 'posts', 'item', 'items', 'list', 'rows', 'signals', 'message'
  ];

  function walkWsSubtree(rootNode, maxNodes, arrayLimit, trackedWalletMap, out) {
    const seen = new Set();
    const stack = [{ node: rootNode, envType: '' }];
    let visited = 0;

    while (stack.length && visited < maxNodes) {
      const item = stack.pop();
      const node = item?.node;
      const envType = item?.envType || '';
      if (!node || typeof node !== 'object') continue;
      if (seen.has(node)) continue;
      seen.add(node);
      visited++;
      if (Array.isArray(node)) {
        const minIdx = arrayLimit > 0 ? Math.max(0, node.length - arrayLimit) : 0;
        for (let i = node.length - 1; i >= minIdx; i--) {
          stack.push({ node: node[i], envType });
        }
        continue;
      }

      const ownType = String(node.type || node.event || envType || '').toUpperCase();
      const isPoolEvent = ownType === 'POOL_UPDATE' || ownType === 'POOL_INSERT' || ownType === 'POOL';
      const isSwapEvent = ownType === 'SWAP_INSERT' || ownType === 'SWAP_BATCH_INSERT' || ownType === 'SWAP' || ownType === 'TX';
      const isTokenMetaEvent = ownType === 'TOKEN_METADATA_UPDATE' || ownType === 'TOKEN_UPDATE';
      const isSocialEvent = ownType.includes('SOCIAL') || ownType.includes('TWEET') || ownType === 'POST_INSERT';

      const explicitTokRaw = String(node.tokenAddress || node.token_address || node.baseAddress || node.base_address || node.base_mint || node.baseMint || node.mint || node.ca || node.token?.address || node.baseToken?.address || node.base_token?.address || '').trim();
      const chHint = normalizeBasedbotChainKey(node.chain || node.chainId || node.chain_id || '');
      const mappedExplicit = explicitTokRaw ? resolvePoolTokenMapping(chHint, explicitTokRaw) : null;
      const explicitTok = mappedExplicit ? mappedExplicit.addr : explicitTokRaw;
      const poolCandidate = String(node.pool_address || node.poolAddress || node.pair_address || node.pairAddress || ((isPoolEvent && explicitTok) ? node.address : '') || '').trim();
      if (explicitTok && poolCandidate && chHint) {
        recordPoolTokenMapping(chHint, poolCandidate, explicitTok);
      }
      const mapped = (!explicitTok && node.address)
        ? resolvePoolTokenMapping(chHint, node.address)
        : (poolCandidate ? resolvePoolTokenMapping(chHint, poolCandidate) : null);
      if (explicitTok && poolCandidate && !chHint) {
        recordPoolTokenMapping(mapped?.chain || '', poolCandidate, explicitTok);
      }
      const addr = explicitTok || mapped?.addr || String(node.address || '').trim();
      const inferredChain = !chHint && (mapped?.chain || mappedExplicit?.chain) ? (mapped?.chain || mappedExplicit?.chain) : '';
      const effChain = chHint || inferredChain;
      if (Array.isArray(node.pools) && addr && !resolvePoolTokenMapping(effChain, addr)) {
        seedPoolsFromTokenMeta(effChain, addr, node.pools);
      }
      const recordNode = (mapped || mappedExplicit || (explicitTok && node.address && node.address !== explicitTok) || inferredChain)
        ? { ...node, _resolvedTokenAddr: addr, ...(inferredChain ? { chain: inferredChain } : {}) }
        : node;

      const hasMc = node.market_cap_usd != null || node.marketCapUsd != null || node.marketCap != null || node.market_cap != null || node.mc != null || node.fdv != null || node.mcap != null;
      const hasPct = node.price_change_24h != null || node.priceChange24h != null || node.price_change_5m != null || node.priceChange5m != null || node.price_change_1h != null || node.priceChange1h != null || node.pct24h != null || node.pct5m != null || node.pct1h != null || node.change24h != null || node.change1h != null || node.change5m != null || node.price_change != null || node.change != null || node.h24 != null || node.h1 != null || node.m5 != null;
      const hasMeta = isTokenMetaEvent && Boolean(node.symbol || node.ticker || node.name || node.icon_url || node.iconUrl || node.logo || node.uuid);
      const hasPrice = node.price_usd != null || node.priceUsd != null || node.uprice != null || node.price != null;

      const explicitTrackerWallet = isSwapEvent
        ? Boolean(node.walletAddress || node.wallet_address || node.walletName || node.actionLabel)
        : Boolean(node.walletAddress || node.wallet_address || node.maker || node.trader || node.walletName || node.actionLabel);
      const swapActors = [node.walletAddress, node.wallet_address, node.wallet, node.maker, node.trader, node.from_address, node.fromAddress, node.recipient, node.sender, node.signer]
        .map(x => String(x || '').trim())
        .filter(Boolean);
      const matchedTrackedActor = swapActors.find(a => trackedWalletMap.has(/^0x/i.test(a) ? a.toLowerCase() : a)) || '';
      const hasWallet = Boolean(explicitTrackerWallet || matchedTrackedActor);
      const hasSide = Boolean(node.side || node.direction || node.actionLabel || node.action || typeof node.is_buy === 'boolean' || typeof node.isBuy === 'boolean' || resolveTrackActionKey(node.type || ''));

      if (addr && hasWallet && hasSide) {
        out.tradeRecords.push(matchedTrackedActor ? { ...recordNode, walletAddress: matchedTrackedActor } : recordNode);
      }
      if (addr && Array.isArray(node.wallets) && node.wallets.length) {
        out.monitorRecords.push(recordNode);
      }
      if (addr && (hasMc || hasPct || hasMeta || hasPrice)) {
        out.tokenRecords.push(recordNode);
      }
      if ((isSocialEvent || node.tweetUrl || node.tweetText || node.platform === 'twitter' || node.platform === 'fomo' || node.platform === 'x' || node.postedAt || (node.author && (node.text || node.content || node.body))) && (node.text || node.body || node.content || node.tweetText)) {
        out.socialRecords.push(node);
      }
      if (Array.isArray(node.socials) && (ownType.includes('SUBSCRIBED') || typeof node.social_all === 'boolean' || typeof node.socialAll === 'boolean' || node.event === 'bb:subscribed' || node.type === 'bb:subscribed')) {
        out.hasSubscribedSocials = true;
        for (const s of node.socials) out.subscribedSocials.push(s);
      }

      const nextEnvType = (node.type || node.event) ? ownType : envType;
      for (const k of WS_CHILD_KEYS) {
        if (node[k] && typeof node[k] === 'object') stack.push({ node: node[k], envType: nextEnvType });
      }
    }
  }

  function extractWsRecordsFromBody(body) {
    const out = {
      tokenRecords: [],
      tradeRecords: [],
      monitorRecords: [],
      socialRecords: [],
      subscribedSocials: [],
      hasSubscribedSocials: false
    };
    const trackedWalletMap = readBasedbotTrackedWallets().walletMap;
    if (body && typeof body === 'object' && body.t === 'messages' && Array.isArray(body.batch)) {
      const batch = body.batch;
      const startIdx = batch.length > WS_BATCH_ENTRY_CAP ? (batch.length - WS_BATCH_ENTRY_CAP) : 0;
      for (let i = startIdx; i < batch.length; i++) {
        const entry = batch[i];
        if (entry && typeof entry === 'object') {
          const entryType = String(entry.type || entry.event || '').toUpperCase();
          const entryBudget = (entryType === 'SWAP_BATCH_INSERT' && Array.isArray(entry.data))
            ? Math.min(500, Math.max(WS_BATCH_ENTRY_NODE_BUDGET, entry.data.length * 2 + 8))
            : WS_BATCH_ENTRY_NODE_BUDGET;
          walkWsSubtree(entry, entryBudget, WS_DEFAULT_ARRAY_LIMIT, trackedWalletMap, out);
        }
      }
      return out;
    }
    walkWsSubtree(body, WS_DEFAULT_NODE_BUDGET, WS_DEFAULT_ARRAY_LIMIT, trackedWalletMap, out);
    return out;
  }

  function isValidWsTwitterItem(item) {
    if (!item || typeof item !== 'object') return false;
    const author = compact(item.author || '');
    const text = compact(item.body || item.text || item.translation || '');
    if (!author || !text) return false;
    if (/^0x[0-9a-f]{3,}(?:[0-9a-f]{5,}|(?:\.\.\.|…)[0-9a-f]*)$/i.test(author)) return false;
    if (/^[1-9A-HJ-NP-Za-km-z]{31,}$/.test(author)) return false;
    return true;
  }

  const NATIVE_POLL_DEBOUNCE_MS = 300;
  const WS_LAG_RETRY_MS = 450;
  const bbNativePollState = new Map();

  function cancelBasedbotNativePoll() {
    for (const st of bbNativePollState.values()) {
      if (st.timer && typeof clearTimeout === 'function') {
        try { clearTimeout(st.timer); } catch {}
      }
      if (st.retryTimer && typeof clearTimeout === 'function') {
        try { clearTimeout(st.retryTimer); } catch {}
      }
      st.timer = 0;
      st.retryTimer = 0;
      st.pending = false;
    }
    bbNativePollState.clear();
  }

  function scheduleBasedbotNativePoll(base) {
    if (base !== 'track' && base !== 'monitor') return false;
    if (!isDomConnected(dock) || (typeof document !== 'undefined' && document.hidden)) return false;
    const cols = getCols();
    const hasOpenCol = cols.some(col => !col.collapsed && feedBaseKey(feedKeyForCol(col)) === base);
    if (!hasOpenCol) return false;

    let st = bbNativePollState.get(base);
    if (!st) {
      st = { lastAt: 0, pending: false, timer: 0, retryTimer: 0 };
      bbNativePollState.set(base, st);
    }

    const sigForList = list => {
      if (!Array.isArray(list) || !list.length) return '0';
      const top = list[0];
      return `${list.length}:${top?.id || top?.txHash || top?.href || top?.symbol || ''}:${top?.tsMs || top?.ts || ''}`;
    };

    const captureBaseSigs = () => {
      const snaps = [];
      for (const col of getCols()) {
        if (col.collapsed) continue;
        const fk = feedKeyForCol(col);
        if (feedBaseKey(fk) !== base) continue;
        const colChain = resolveColEffectiveChain(col);
        snaps.push({ fk, colChain, sig: sigForList(getCache(colChain, fk) || getCache('all', fk)) });
      }
      return snaps;
    };

    const firePoll = (isRetry = false) => {
      if (st.timer && typeof clearTimeout === 'function') {
        try { clearTimeout(st.timer); } catch {}
      }
      if (st.retryTimer && typeof clearTimeout === 'function') {
        try { clearTimeout(st.retryTimer); } catch {}
      }
      st.timer = 0;
      st.retryTimer = 0;
      st.pending = false;
      if (!isDomConnected(dock) || (typeof document !== 'undefined' && document.hidden)) return;
      st.lastAt = Date.now();
      const beforeSnaps = isRetry ? [] : captureBaseSigs();
      for (const col of getCols()) {
        if (col.collapsed) continue;
        const fk = feedKeyForCol(col);
        if (feedBaseKey(fk) !== base) continue;
        const scKey = scopeIdFor(resolveColEffectiveChain(col), fk);
        const apiKey = (base === 'monitor' ? 'mon:' : 'tr:') + scKey;
        if (apiInFlight.has(apiKey)) apiPendingRerun.add(apiKey);
        lastApiPollAt.delete(scKey);
        lastLiveFeedAt.delete(scKey);
      }
      pollAll();
      if (!isRetry && typeof setTimeout === 'function') {
        const inflight = [...apiInFlight.values()];
        const checkRetry = () => {
          if (st.pending || st.timer || st.retryTimer || !isDomConnected(dock) || (typeof document !== 'undefined' && document.hidden)) return;
          const unchanged = beforeSnaps.length > 0 && beforeSnaps.every(s => sigForList(getCache(s.colChain, s.fk) || getCache('all', s.fk)) === s.sig);
          if (!unchanged) return;
          st.retryTimer = setTimeout(() => {
            st.retryTimer = 0;
            if (!st.pending && !st.timer && isDomConnected(dock)) firePoll(true);
          }, WS_LAG_RETRY_MS);
          if (typeof st.retryTimer?.unref === 'function') st.retryTimer.unref();
        };
        if (inflight.length) {
          Promise.allSettled(inflight).then(checkRetry);
        } else {
          checkRetry();
        }
      }
    };

    const now = Date.now();
    if (!st.lastAt || (now - st.lastAt) >= NATIVE_POLL_DEBOUNCE_MS) {
      firePoll(false);
      return true;
    }
    st.pending = true;
    if (!st.timer && typeof setTimeout === 'function') {
      const wait = Math.max(1, NATIVE_POLL_DEBOUNCE_MS - (now - st.lastAt));
      st.timer = setTimeout(() => {
        st.timer = 0;
        if (st.pending && isDomConnected(dock)) firePoll(false);
      }, wait);
      if (typeof st.timer?.unref === 'function') st.timer.unref();
    }
    return true;
  }

  // Live __xxbbTap receiver (HTTP + WebSocket/SSE)
  function handleBasedbotTapMessage(data, source = null, origin = undefined) {
    try {
      const expectedOrigin = (typeof location !== 'undefined' && location.origin) ? location.origin : '';
      if (origin !== undefined) {
        if (!expectedOrigin || expectedOrigin === 'null' || origin !== expectedOrigin) return false;
      }
      if (!data || typeof data !== 'object') return false;
      if (data.__xxbbTap !== 1 || data.v !== 1 || data.status !== 200) return false;
      if (typeof data.path !== 'string' || !data.path) return false;
      if (!data.body || typeof data.body !== 'object') return false;

      let srcFrameChain = '';
      if (source !== null && source !== undefined) {
        const isSelf = Boolean(typeof window !== 'undefined' && window && (source === window || source === window.top));
        const isGlobal = Boolean(typeof globalThis !== 'undefined' && globalThis && source === globalThis);
        let srcFrame = null;
        for (const [fKey, f] of framesByUrl.entries()) {
          if (f && f.contentWindow && f.contentWindow === source) {
            srcFrame = f;
            const colon = fKey.indexOf(':');
            const chPart = colon >= 0 ? fKey.slice(colon + 1) : '';
            if (chPart && chPart !== 'all') srcFrameChain = chPart;
            break;
          }
        }
        if (!srcFrameChain && srcFrame?.getAttribute) {
          const attrCh = srcFrame.getAttribute('data-xxbb-sb-chain') || '';
          if (attrCh && attrCh !== 'all') srcFrameChain = attrCh;
        }
        if (!isSelf && !isGlobal && !srcFrame) return false;
      }

      const path = data.path;
      let sp = null;
      try { sp = new URLSearchParams(String(data.search || '')); } catch {}
      const pageChain = typeof location !== 'undefined' ? (detectBasedbotChain(location.pathname, location.search) || 'solana') : 'solana';
      const qChain = sp ? (sp.get('chain') || sp.get('chains') || '') : '';
      const tapTf = sp?.get('timeframe') || '24h';
      const targetChain = normalizeBasedbotChainKey(qChain || srcFrameChain || pageChain) || pageChain;

      if (data.transport === 'ws' || data.transport === 'sse') {
        const { tokenRecords, tradeRecords, monitorRecords, socialRecords, subscribedSocials, hasSubscribedSocials } = extractWsRecordsFromBody(data.body);
        let handled = false;
        const now = Date.now();
        if (hasSubscribedSocials) {
          recordFollowedXHandles(subscribedSocials, { replace: true, known: true });
          const purged = purgeUnfollowedFromTwitterMineCache();
          if (purged && isDomConnected(dock)) {
            const cleanedMine = getCache('all', 'twitter_mine') || [];
            syncViewsForScope('twitter_mine', 'all', cleanedMine, cleanedMine.length ? '' : (isZh() ? '暂无已关注的推特动态' : 'No followed X posts'));
          }
          handled = true;
        }
        if (tokenRecords.length) {
          const touched = new Set();
          const updated = ingestBasedbotTokenMeta(tokenRecords, targetChain, { immediate: false, touched });
          if (updated > 0) {
            scheduleWsTokenViewsRefresh(touched);
            handled = true;
          }
        }
        if (tradeRecords.length) {
          scheduleBasedbotNativePoll('track');
          handled = true;
        }
        if (monitorRecords.length) {
          scheduleBasedbotNativePoll('monitor');
          handled = true;
        }
        if (socialRecords.length) {
          const twItems = (parseBasedbotTwitterPayload({ posts: socialRecords }) || [])
            .filter(isValidWsTwitterItem);
          if (twItems.length) {
            lastLiveFeedAt.set(scopeIdFor('all', 'twitter_all'), now);
            feedEmptyMsg.delete(scopeIdFor('all', 'twitter_all'));
            const prevAll = getCache('all', 'twitter_all') || [];
            const { items: mergedAll, newKeys: newAllKeys } = mergeStreamItems(prevAll, twItems, cacheCapForFeed('twitter_all'), {});
            saveCache('all', 'twitter_all', mergedAll, { immediate: false });
            if (isDomConnected(dock)) syncViewsForScope('twitter_all', 'all', mergedAll, '', newAllKeys);

            const { handleSet } = readBasedbotFollowedXHandles();
            if (handleSet.size > 0) {
              const mineItems = twItems
                .filter(it => {
                  const h = extractNormalizedItemHandle(it);
                  return Boolean(h && handleSet.has(h));
                })
                .map(it => ({ ...it, mineVerified: true, followedSource: 'handle' }));
              if (mineItems.length) {
                lastLiveFeedAt.set(scopeIdFor('all', 'twitter_mine'), now);
                feedEmptyMsg.delete(scopeIdFor('all', 'twitter_mine'));
                const prevMine = getCache('all', 'twitter_mine') || [];
                const { items: mergedMine, newKeys: newMineKeys } = mergeStreamItems(prevMine, mineItems, cacheCapForFeed('twitter_mine'), {});
                saveCache('all', 'twitter_mine', mergedMine, { immediate: false });
                if (isDomConnected(dock)) syncViewsForScope('twitter_mine', 'all', mergedMine, '', newMineKeys);
              }
            }
            handled = true;
          }
        }
        return handled;
      }

      if (data.event === 'mutation') {
        if (path.startsWith('/api/watchlist')) {
          for (const k of lastApiPollAt.keys()) {
            if (String(k).endsWith(':fav')) lastApiPollAt.delete(k);
          }
          if (isDomConnected(dock) && !(typeof document !== 'undefined' && document.hidden)) {
            for (const col of getCols()) {
              if (!col.collapsed && feedBaseKey(feedKeyForCol(col)) === 'fav') {
                triggerColFeedLoad(col, true);
              }
            }
          }
          return true;
        }
        if (path.startsWith('/api/tracker/') || path.startsWith('/api/track') || path.startsWith('/api/wallet')) {
          invalidateTrackedWalletsCache();
          for (const k of lastApiPollAt.keys()) {
            if (String(k).endsWith(':track') || String(k).endsWith(':monitor')) lastApiPollAt.delete(k);
          }
          if (isDomConnected(dock) && !(typeof document !== 'undefined' && document.hidden)) {
            scheduleBasedbotNativePoll('track');
            scheduleBasedbotNativePoll('monitor');
          }
          return true;
        }
      }

      if (path.startsWith('/api/tokens/metadata') || path.startsWith('/api/tokens/metrics') || path.startsWith('/api/token/')) {
        const updated = ingestBasedbotTokenMeta(data.body, targetChain);
        if (updated > 0) refreshAllOpenTokenViews();
        return updated > 0;
      }

      if (path === '/api/tokens' || path === '/api/tokens/') {
        const tapTab = sp?.get('tab') || '';
        const items = parseBasedbotTokensPayload(data.body, targetChain, tapTf);
        if (!items) return false;
        const wantsList = tapTab === 'top' && getCols().some(c => !c.collapsed && c.active === 'trending'
          && resolveColEffectiveChain(c) === targetChain && normalizeTokSortSpec(c.tokSort).period === tapTf);
        if (!wantsList) {
          if (items.length) {
            mergeParsedIntoTokenMeta(items, { includePct: Boolean(tapTab) });
            if (isDomConnected(dock)) {
              for (const col of getCols()) {
                if (col.collapsed) continue;
                const cfk = feedKeyForCol(col);
                if (feedBaseKey(cfk) === 'track' || feedBaseKey(cfk) === 'twitter') continue;
                const cch = resolveColEffectiveChain(col);
                const scopesToCheck = cch !== 'all' ? [cch, 'all'] : ['all'];
                for (const sc of scopesToCheck) {
                  const cached = getCache(sc, cfk);
                  if (cached?.length) {
                    const enriched = cached.map(it => enrichTokenItem(it));
                    saveCache(sc, cfk, enriched, { immediate: false });
                    syncViewsForScope(cfk, sc, enriched);
                    break;
                  }
                }
              }
            }
          }
          return true;
        }
        loadingFeeds.delete(scopeIdFor(targetChain, 'trending'));
        if (items.length > 0) {
          feedEmptyMsg.delete(scopeIdFor(targetChain, 'trending'));
          saveCache(targetChain, 'trending', items, { immediate: false });
          if (isDomConnected(dock)) syncViewsForScope('trending', targetChain, items);
        }
        return true;
      }

      if (path.startsWith('/api/watchlist')) {
        const items = parseBasedbotTokensPayload(data.body, targetChain, tapTf);
        if (!items) {
          if (isDomConnected(dock) && !(typeof document !== 'undefined' && document.hidden)) {
            for (const col of getCols()) {
              if (!col.collapsed && feedBaseKey(feedKeyForCol(col)) === 'fav') triggerColFeedLoad(col, true);
            }
          }
          return true;
        }
        loadingFeeds.delete(scopeIdFor(targetChain, 'fav'));
        loadingFeeds.delete(scopeIdFor('all', 'fav'));
        if (items.length > 0) {
          feedEmptyMsg.delete(scopeIdFor(targetChain, 'fav'));
          feedEmptyMsg.delete(scopeIdFor('all', 'fav'));
          saveCache(targetChain, 'fav', items, { immediate: false });
          if (isDomConnected(dock)) syncViewsForScope('fav', targetChain, items);
        } else {
          clearCache(targetChain, 'fav');
          clearCache('all', 'fav');
          const msg = isZh() ? '暂无自选代币（可在页面收藏按钮添加）' : 'Watchlist is empty';
          feedEmptyMsg.set(scopeIdFor('all', 'fav'), msg);
          if (isDomConnected(dock)) syncViewsForScope('fav', 'all', [], msg);
        }
        return true;
      }

      if (path.startsWith('/api/tracker/monitor') || path.startsWith('/api/monitor') || path.startsWith('/api/v1/thesis/')) {
        const isMon = path.startsWith('/api/tracker/monitor');
        const items = isMon ? parseBasedbotMonitorPayload(data.body, '') : parseBasedbotTokensPayload(data.body, targetChain, tapTf);
        if (!items) return false;
        const scChain = isMon ? 'all' : targetChain;
        loadingFeeds.delete(scopeIdFor(scChain, 'monitor'));
        if (items.length > 0) {
          feedEmptyMsg.delete(scopeIdFor(scChain, 'monitor'));
          saveCache(scChain, 'monitor', items, { immediate: false });
          if (isDomConnected(dock)) {
            syncViewsForScope('monitor', scChain, items);
            if (isMon) syncViewsForScope('monitor', pageChain, items);
          }
          return true;
        }
      }

      if (path.startsWith('/api/tracker/trades') || path.startsWith('/api/track') || path.startsWith('/api/wallet')) {
        const isTr = path.startsWith('/api/tracker/trades');
        const items = parseBasedbotTrackPayload(data.body, isTr ? '' : targetChain);
        if (items && items.length > 0) {
          const scChain = isTr ? 'all' : (targetChain || 'all');
          loadingFeeds.delete(scopeIdFor(scChain, 'track'));
          feedEmptyMsg.delete(scopeIdFor(scChain, 'track'));
          const prev = getCache(scChain, 'track') || [];
          const { items: merged, newKeys } = mergeStreamItems(prev, items, cacheCapForFeed('track'), scChain !== 'all' ? { chain: scChain } : {});
          saveCache(scChain, 'track', merged, { immediate: false });
          if (isDomConnected(dock)) syncViewsForScope('track', scChain, merged, '', newKeys);
          return true;
        }
        invalidateTrackedWalletsCache();
        for (const k of lastApiPollAt.keys()) {
          if (String(k).endsWith(':track') || String(k).endsWith(':monitor')) lastApiPollAt.delete(k);
        }
        if (isDomConnected(dock) && !(typeof document !== 'undefined' && document.hidden)) {
          scheduleBasedbotNativePoll('track');
          scheduleBasedbotNativePoll('monitor');
        }
        return true;
      }

      if (path.startsWith('/api/x-tracker/')) {
        const twItems = parseBasedbotTwitterPayload(data.body);
        if (twItems) {
          const isFollowedXPath = /\/(?:following|followed|subscribed|handles|mine)\b/i.test(path);
          if (isFollowedXPath) {
            const tagged = twItems.map(it => ({ ...it, mineVerified: true, followedSource: 'followed_api' }));
            loadingFeeds.delete(scopeIdFor('all', 'twitter_mine'));
            if (tagged.length > 0) {
              feedEmptyMsg.delete(scopeIdFor('all', 'twitter_mine'));
              const prev = getCache('all', 'twitter_mine') || [];
              const { items: merged, newKeys } = mergeStreamItems(prev, tagged, cacheCapForFeed('twitter_mine'), {});
              saveCache('all', 'twitter_mine', merged, { immediate: false });
              if (isDomConnected(dock)) syncViewsForScope('twitter_mine', 'all', merged, '', newKeys);
            }
          } else {
            loadingFeeds.delete(scopeIdFor('all', 'twitter_all'));
            if (twItems.length > 0) {
              feedEmptyMsg.delete(scopeIdFor('all', 'twitter_all'));
              const prevAll = getCache('all', 'twitter_all') || [];
              const { items: mergedAll, newKeys: newAllKeys } = mergeStreamItems(prevAll, twItems, cacheCapForFeed('twitter_all'), {});
              saveCache('all', 'twitter_all', mergedAll, { immediate: false });
              if (isDomConnected(dock)) syncViewsForScope('twitter_all', 'all', mergedAll, '', newAllKeys);

              const { handleSet } = readBasedbotFollowedXHandles();
              if (handleSet.size > 0) {
                const mineItems = twItems
                  .filter(it => {
                    const h = extractNormalizedItemHandle(it);
                    return Boolean(h && handleSet.has(h));
                  })
                  .map(it => ({ ...it, mineVerified: true, followedSource: 'handle' }));
                if (mineItems.length) {
                  feedEmptyMsg.delete(scopeIdFor('all', 'twitter_mine'));
                  const prevMine = getCache('all', 'twitter_mine') || [];
                  const { items: mergedMine, newKeys: newMineKeys } = mergeStreamItems(prevMine, mineItems, cacheCapForFeed('twitter_mine'), {});
                  saveCache('all', 'twitter_mine', mergedMine, { immediate: false });
                  if (isDomConnected(dock)) syncViewsForScope('twitter_mine', 'all', mergedMine, '', newMineKeys);
                }
              }
            }
          }
          return true;
        }
        const rawHandles = extractFollowedXHandlesFromBody(data.body);
        if (rawHandles !== null) {
          recordFollowedXHandles(rawHandles, { replace: true, known: true });
          const purged = purgeUnfollowedFromTwitterMineCache();
          if (purged && isDomConnected(dock)) {
            const cleanedMine = getCache('all', 'twitter_mine') || [];
            syncViewsForScope('twitter_mine', 'all', cleanedMine, cleanedMine.length ? '' : (isZh() ? '暂无已关注的推特动态' : 'No followed X posts'));
          }
          return true;
        }
        const updatedMeta = ingestBasedbotTokenMeta(data.body, targetChain);
        if (updatedMeta > 0) refreshAllOpenTokenViews();
        return updatedMeta > 0;
      }

      if (path.startsWith('/api/twitter') || path.startsWith('/api/social') || /\/social-posts\b/.test(path)) {
        const items = parseBasedbotTwitterPayload(data.body);
        if (!items) return false;
        const isWalletsFeed = path.includes('/social-posts/wallets') && !path.includes('/counts');
        const isGlobalFeed = path.includes('/social-posts/feed');
        if (isWalletsFeed) {
          const tagged = items.map(it => ({ ...it, mineVerified: true, followedSource: 'wallets' }));
          loadingFeeds.delete(scopeIdFor('all', 'twitter_mine'));
          if (tagged.length > 0) {
            feedEmptyMsg.delete(scopeIdFor('all', 'twitter_mine'));
            const prev = getCache('all', 'twitter_mine') || [];
            const { items: merged, newKeys } = mergeStreamItems(prev, tagged, cacheCapForFeed('twitter_mine'), {});
            saveCache('all', 'twitter_mine', merged, { immediate: false });
            if (isDomConnected(dock)) syncViewsForScope('twitter_mine', 'all', merged, '', newKeys);
          } else if (readBasedbotFollowedXHandles().handles.length === 0) {
            clearCache('all', 'twitter_mine');
            const msg = isZh() ? '暂无已关注的推特动态' : 'No followed X posts';
            feedEmptyMsg.set(scopeIdFor('all', 'twitter_mine'), msg);
            if (isDomConnected(dock)) syncViewsForScope('twitter_mine', 'all', [], msg);
          }
          return true;
        }
        loadingFeeds.delete(scopeIdFor('all', 'twitter_all'));
        if (items.length > 0) {
          feedEmptyMsg.delete(scopeIdFor('all', 'twitter_all'));
          const prev = getCache('all', 'twitter_all') || [];
          const { items: merged, newKeys } = mergeStreamItems(prev, items, cacheCapForFeed('twitter_all'), {});
          saveCache('all', 'twitter_all', merged, { immediate: false });
          if (isDomConnected(dock)) syncViewsForScope('twitter_all', 'all', merged, '', newKeys);

          if (!isGlobalFeed) {
            const { handleSet } = readBasedbotFollowedXHandles();
            if (handleSet.size > 0) {
              const mineItems = items
                .filter(it => {
                  const h = extractNormalizedItemHandle(it);
                  return Boolean(h && handleSet.has(h));
                })
                .map(it => ({ ...it, mineVerified: true, followedSource: 'handle' }));
              if (mineItems.length) {
                feedEmptyMsg.delete(scopeIdFor('all', 'twitter_mine'));
                const prevMine = getCache('all', 'twitter_mine') || [];
                const { items: mergedMine, newKeys: newMineKeys } = mergeStreamItems(prevMine, mineItems, cacheCapForFeed('twitter_mine'), {});
                saveCache('all', 'twitter_mine', mergedMine, { immediate: false });
                if (isDomConnected(dock)) syncViewsForScope('twitter_mine', 'all', mergedMine, '', newMineKeys);
              }
            }
          }
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  const FEEDS = {
    monitor: {
      key: 'monitor', zh: '监控', en: 'Monitor', titleZh: '监控', titleEn: 'Monitor',
      buildUrl: () => '/trackers',
      read: (doc, ch) => readBasedbotMonitorDom(doc, ch)
    },
    track: {
      key: 'track', zh: '追踪', en: 'Track', titleZh: '追踪', titleEn: 'Track',
      buildUrl: () => '/trackers',
      read: (doc, ch) => readBasedbotTrackDom(doc, ch)
    },
    fav: {
      key: 'fav', zh: '自选', en: 'Watch', titleZh: '自选', titleEn: 'Watch',
      buildUrl: () => '/base',
      read: (doc, ch) => readBasedbotFavDom(doc, ch)
    },
    twitter: {
      key: 'twitter', zh: '推特', en: 'X Feed', titleZh: '推特', titleEn: 'X Feed',
      buildUrl: () => '/trackers',
      read: (doc, _ch, fk) => readBasedbotTwitterDom(doc, fk)
    },
    trending: {
      key: 'trending', zh: '热门', en: 'Hot', titleZh: '热门', titleEn: 'Hot',
      buildUrl: chain => (chain && chain !== 'all' ? `/pulse/${encodeURIComponent(chain)}` : '/base'),
      read: (doc, ch) => readBasedbotTrendingDom(doc, ch)
    },
    recent: {
      key: 'recent', zh: '最近', en: 'Recent', titleZh: '最近浏览', titleEn: 'Recent History',
      buildUrl: () => '/',
      localOnly: true,
      read: (_doc, ch) => readBasedbotRecent(ch)
    }
  };
  const FEED_ORDER = ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'];

  // Sidebar State & Prefs Integration
  const colViews = new Map();
  let dock = null;
  let activeChain = '';
  let currentLang = 'zh';
  let currentOpts = {};
  let clock = 0;
  let pollRate = 0;
  let ageClock = 0;
  let lastObservedPath = '';
  let routeObserver = null;

  const isZh = () => currentLang === 'zh';
  const isDomConnected = el => Boolean(el && (typeof el.isConnected === 'boolean' ? el.isConnected : el.parentElement));
  const feedKeyForCol = col => {
    if (col.active !== 'twitter') return col.active;
    if (col.xSub === 'mine') return 'twitter_mine';
    if (col.xSub === 'rec') return 'twitter_rec';
    return 'twitter_all';
  };
  const cleanColChainFilter = raw => (globalThis.xxBasedbotPrefs?.cleanChainFilter
    ? globalThis.xxBasedbotPrefs.cleanChainFilter(raw)
    : (() => {
      if (raw === null || raw === undefined || typeof raw === 'boolean') return 'auto';
      const norm = normalizeBasedbotChainKey(raw);
      if (!norm || norm === 'auto') return 'auto';
      if (norm === 'all') return 'all';
      return BASEDBOT_SUPPORTED_CHAINS.includes(norm) ? norm : 'auto';
    })());

  function resolveColChain(col, fallbackChain = activeChain) {
    const cf = cleanColChainFilter(col?.chainFilter);
    if (cf === 'auto') return normalizeBasedbotChainKey(fallbackChain || 'solana') || 'solana';
    return cf;
  }

  function resolveColEffectiveChain(col, fallbackChain = activeChain) {
    const fk = feedKeyForCol(col);
    if (!isChainDependentFeed(fk)) return 'all';
    const raw = resolveColChain(col, fallbackChain);
    if (raw === 'all' && feedBaseKey(fk) === 'trending') {
      return normalizeBasedbotChainKey(fallbackChain || 'solana') || 'solana';
    }
    return raw;
  }

  function getColDisplayCache(col) {
    if (!col) return [];
    const fk = feedKeyForCol(col);
    const colChain = resolveColEffectiveChain(col);
    const scoped = getCache(colChain, fk);
    if (scoped && scoped.length) return scoped;
    if (cleanColChainFilter(col.chainFilter) === 'auto' && feedBaseKey(fk) !== 'trending' && colChain !== 'all') {
      const allCached = getCache('all', fk);
      if (allCached && allCached.length) return allCached;
    }
    return null;
  }

  const scopeIdFor = (chain, fk) => (isChainDependentFeed(fk) ? (chain || 'solana') : 'all') + ':' + fk;
  const cleanColTrFilter = raw => (globalThis.xxBasedbotPrefs?.cleanTrFilter
    ? globalThis.xxBasedbotPrefs.cleanTrFilter(raw)
    : (() => {
      let sides;
      if (Array.isArray(raw?.sides)) {
        const set = new Set(raw.sides.filter(s => TR_SIDES.includes(s)));
        sides = TR_SIDES.filter(s => set.has(s));
      } else {
        sides = [...TR_SIDES];
      }
      const s = raw?.minAmt != null ? String(raw.minAmt).trim() : '';
      let minAmt = '';
      if (s !== '') {
        const n = Number(s);
        if (Number.isFinite(n) && n >= 0) minAmt = s;
      }
      const amtOn = typeof raw?.amtOn === 'boolean' ? raw.amtOn : Boolean(minAmt !== '' && Number(minAmt) > 0);
      return { sides, amtOn, minAmt };
    })());

  const getCols = () => {
    const raw = (Array.isArray(currentOpts.sidebarCols) && currentOpts.sidebarCols.length)
      ? currentOpts.sidebarCols
      : (globalThis.xxBasedbotPrefs?.getCols?.() || globalThis.xxBasedbotPrefs?.cleanCols?.(null, currentOpts.sidebarCollapsed));
    if (Array.isArray(raw) && raw.length) return raw;
    return [{
      id: 'c1',
      tabs: [...FEED_ORDER],
      active: 'trending',
      collapsed: false,
      width: 288,
      xSub: 'all',
      cfg: false,
      chainFilter: 'auto',
      trFilter: cleanColTrFilter(null),
      tokSort: { period: '24h', dir: 'none' }
    }];
  };

  function mutateCol(colId, mutator) {
    const cols = getCols().map(c => ({
      ...c,
      tabs: [...c.tabs],
      trFilter: cleanColTrFilter(c.trFilter),
      tokSort: normalizeTokSortSpec(c.tokSort)
    }));
    const target = cols.find(c => c.id === colId);
    if (!target) return;
    mutator(target, cols);
    const prefs = globalThis.xxBasedbotPrefs;
    const cleaned = prefs?.cleanCols ? prefs.cleanCols(cols) : cols;
    currentOpts = { ...currentOpts, sidebarCols: cleaned };
    if (typeof prefs?.setCols === 'function') {
      prefs.setCols(cleaned);
    } else if (typeof prefs?.updateCol === 'function') {
      const updated = cleaned.find(c => c.id === colId);
      if (updated) prefs.updateCol(colId, updated);
    }
  }

  function part(tag, name) {
    const el = document.createElement(tag);
    el.setAttribute('data-xxbb-sb-part', name);
    el.dataset.xxbbSbPart = name;
    return el;
  }

  function makeAvatarBox(cls, url, fallbackText) {
    const box = document.createElement('span');
    box.className = cls;
    const safeUrl = sanitizeUrl(url);
    if (safeUrl) {
      const img = document.createElement('img');
      img.src = safeUrl;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        img.remove();
        const i = document.createElement('i');
        i.textContent = Array.from(fallbackText || '·')[0];
        box.append(i);
      };
      box.append(img);
    } else {
      const i = document.createElement('i');
      i.textContent = Array.from(fallbackText || '·')[0];
      box.append(i);
    }
    return box;
  }

  function hashWalletSeed(raw) {
    const s = String(raw || '').trim() || 'wallet';
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeSvgEl(tag, attrs) {
    const el = typeof document.createElementNS === 'function'
      ? document.createElementNS('http://www.w3.org/2000/svg', tag)
      : document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
      }
    }
    return el;
  }

  function makeBasedbotDefaultWalletSvg(seed) {
    const h = hashWalletSeed(seed);
    const palette = ['#2dd4bf', '#38bdf8', '#a78bfa', '#fb923c', '#4ade80', '#f472b6', '#facc15', '#818cf8'];
    const c1 = palette[h % palette.length];
    const c2 = palette[(h + 3) % palette.length];
    const rot = ((h >>> 6) % 4) * 45 + 15;
    const svg = makeSvgEl('svg', {
      viewBox: '0 0 24 24',
      width: '16',
      height: '16',
      'aria-hidden': 'true',
      class: 'xxbb-sb-av-default'
    });
    svg.append(makeSvgEl('circle', { cx: '12', cy: '12', r: '12', fill: '#111827' }));
    svg.append(makeSvgEl('circle', { cx: '12', cy: '12', r: '11', fill: 'none', stroke: c1, 'stroke-opacity': '0.35', 'stroke-width': '1.2' }));
    svg.append(makeSvgEl('rect', {
      x: '5', y: '5', width: '14', height: '14', rx: '3.2', fill: c1, 'fill-opacity': '0.88',
      transform: `rotate(${rot} 12 12)`
    }));
    svg.append(makeSvgEl('rect', {
      x: '7.5', y: '7.5', width: '9', height: '9', rx: '2', fill: c2,
      transform: `rotate(${rot + 45} 12 12)`
    }));
    svg.append(makeSvgEl('circle', { cx: '12', cy: '12', r: '2.2', fill: '#0b0f17' }));
    return svg;
  }

  function makeWalletAvatarBox(url, seed = '') {
    const box = document.createElement('span');
    box.className = 'xxbb-sb-av-wallet';
    const attachDefault = () => {
      delete box.dataset.empty;
      box.dataset.default = 'true';
      box.append(makeBasedbotDefaultWalletSvg(seed));
    };
    const safeUrl = sanitizeUrl(url);
    if (safeUrl) {
      const img = document.createElement('img');
      img.src = safeUrl;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        img.remove();
        attachDefault();
      };
      box.append(img);
    } else {
      attachDefault();
    }
    return box;
  }

  function normPath(href) {
    if (!href) return '';
    const base = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    try { return new URL(href, base).pathname.toLowerCase(); } catch { return ''; }
  }

  function syncCurrentMarkers(listEl, curPath) {
    if (!listEl?.children) return;
    for (const node of listEl.children) {
      const hp = node?.dataset?.xxbbSbHref || '';
      if (hp && hp === curPath) node.setAttribute('data-xxbb-sb-current', 'true');
      else node.removeAttribute('data-xxbb-sb-current');
    }
  }

  // Next.js SPA Navigation (router / MAIN-world xxbb:spa-nav / deferred history.pushState fallback)
  function triggerBasedbotSpaNav(href) {
    if (!href) return false;
    const base = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    let u;
    try {
      u = new URL(href, base);
      if (u.origin !== base) return false;
    } catch {
      return false;
    }
    const targetPath = u.pathname + u.search + u.hash;
    const lowerPath = u.pathname.toLowerCase();
    for (const view of colViews.values()) {
      if (view.list) syncCurrentMarkers(view.list, lowerPath);
    }
    recordBasedbotRecentVisit(targetPath);

    const rootEl = typeof document !== 'undefined' ? document.documentElement : null;
    if (rootEl) {
      rootEl.removeAttribute?.('data-xxbb-spa-nav-ack');
      if (rootEl.dataset) delete rootEl.dataset.xxbbSpaNavAck;
      rootEl.setAttribute?.('data-xxbb-spa-nav', targetPath);
      if (rootEl.dataset) rootEl.dataset.xxbbSpaNav = targetPath;
      try {
        const ev = typeof CustomEvent === 'function'
          ? new CustomEvent('xxbb:spa-nav', { detail: { href: targetPath }, bubbles: false, cancelable: true })
          : { type: 'xxbb:spa-nav', detail: { href: targetPath } };
        rootEl.dispatchEvent?.(ev);
      } catch {}
    }

    // 1) Try same-realm Next.js router or chart helper if exposed (e.g. VM tests)
    try {
      const nextRouter = (typeof window !== 'undefined' && (window.next?.router || window.__NEXT_ROUTER__)) || null;
      if (nextRouter && typeof nextRouter.push === 'function') {
        nextRouter.push(targetPath);
        return true;
      }
      if (typeof globalThis.xxBasedbotChartHelpers?.spaNavigateBasedbot === 'function') {
        if (globalThis.xxBasedbotChartHelpers.spaNavigateBasedbot(targetPath)) return true;
      }
    } catch {}

    // 2) Deferred fallback ONLY if MAIN-world basedbot-chart.js did not ack
    const fallbackFn = () => {
      try {
        const ack = rootEl?.getAttribute?.('data-xxbb-spa-nav-ack') || rootEl?.dataset?.xxbbSpaNavAck || '';
        const cur = typeof location !== 'undefined' ? ((location.pathname || '') + (location.search || '') + (location.hash || '')) : '';
        if (ack === targetPath || cur === targetPath) return;
        const hasNextApp = typeof document !== 'undefined' && Boolean(document.getElementById?.('__next'));
        if (hasNextApp && typeof location?.assign === 'function') {
          location.assign(targetPath);
          return;
        }
        if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
          history.pushState({}, '', targetPath);
          const popEv = typeof PopStateEvent === 'function'
            ? new PopStateEvent('popstate', { state: {} })
            : { type: 'popstate', state: {} };
          window?.dispatchEvent?.(popEv);
        }
      } catch {}
    };
    if (typeof setTimeout === 'function') setTimeout(fallbackFn, 180);
    else Promise.resolve().then(fallbackFn);
    return true;
  }

  function navigateHref(href, e, item = null) {
    if (!href) return;
    const base = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    let u;
    try {
      u = new URL(href, base);
      if (u.origin !== base) return;
    } catch {
      return;
    }
    if (item && /\/token\//i.test(u.pathname)) recordBasedbotRecentVisit(u.pathname, item);

    const hasMod = Boolean(e?.metaKey || e?.ctrlKey || e?.shiftKey || e?.altKey || e?.button === 1);
    const openNew = Boolean(currentOpts.sidebarNewTab || hasMod);
    if (openNew) {
      if (e?.currentTarget?.tagName !== 'A') {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        window.open?.(u.href, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    if (e && typeof e.button === 'number' && e.button !== 0) return;
    e?.preventDefault?.();
    e?.stopPropagation?.();
    triggerBasedbotSpaNav(u.pathname + u.search + u.hash);
  }

  // Card DOM builders & incremental updaters
  function buildTokenLinkNode(item, zh, newTab, curPath, period = '24h') {
    const row = part('a', 'row');
    row._xxItem = item;
    row.setAttribute('data-xxbb-sb-kind', 'token');
    row.dataset.xxbbSbKind = 'token';
    const hp = normPath(item.href);
    if (hp) row.dataset.xxbbSbHref = hp;
    if (hp && hp === curPath) row.setAttribute('data-xxbb-sb-current', 'true');
    if (item.href) {
      row.href = item.href;
      if (newTab) { row.target = '_blank'; row.rel = 'noopener noreferrer'; }
      row.addEventListener('click', e => navigateHref(row._xxItem?.href || item.href, e, row._xxItem || item));
    }

    const av = makeAvatarBox('xxbb-sb-tok-av', item.avatar, item.title);
    const top = document.createElement('div');
    top.className = 'xxbb-sb-tok-top';
    const title = part('span', 'title');
    title.textContent = item.title;
    title.title = item.title || '';
    top.append(title);
    const liveAge = resolveItemDisplayAge(item);
    if (liveAge) {
      const age = document.createElement('span');
      age.className = 'xxbb-sb-tok-age';
      age.textContent = liveAge;
      top.append(age);
    }

    const rawValue = String(item.value || '').trim();
    const hasInflowValue = Boolean(rawValue && !rawValue.endsWith('%'));
    const dispPct = resolveTokenDisplayPct(item, period);

    const val = part('span', 'value');
    val.className = 'xxbb-sb-tok-val';
    val.dataset.down = String(Boolean(item.down));
    val.textContent = hasInflowValue ? rawValue : '';

    const sub = part('span', 'sub');
    sub.className = 'xxbb-sb-tok-sub';
    sub.textContent = item.mc ? ((zh ? '市值: ' : 'MC: ') + item.mc) : (liveAge || '—');

    const pct = part('span', 'pct');
    pct.className = 'xxbb-sb-tok-pct';
    pct.dataset.period = period;
    pct.dataset.pctDown = String(Boolean(dispPct.down));
    pct.dataset.missing = dispPct.missing ? 'true' : 'false';
    if (!hasInflowValue) pct.dataset.solo = 'true';
    pct.textContent = dispPct.missing ? '--' : (dispPct.text || '');

    row.append(av, top, val, sub, pct);
    return row;
  }

  function buildMonitorWalletsDom(wallets, _zh) {
    const wBox = document.createElement('div');
    wBox.className = 'xxbb-sb-mon-wallets';
    for (const w of wallets.slice(0, 5)) {
      if (!w || typeof w !== 'object') continue;
      const wRow = document.createElement('div');
      wRow.className = 'xxbb-sb-mon-wrow';
      const cleanWav = sanitizeUrl(w.avatar || '');
      if (cleanWav) {
        const av = document.createElement('img');
        av.className = 'xxbb-sb-mon-wav';
        av.src = cleanWav;
        av.alt = '';
        av.loading = 'lazy';
        av.referrerPolicy = 'no-referrer';
        const dot = document.createElement('span');
        dot.className = 'xxbb-sb-mon-wdot';
        av.onerror = () => { if (av.parentElement) av.replaceWith(dot); };
        wRow.append(av);
      } else {
        const dot = document.createElement('span');
        dot.className = 'xxbb-sb-mon-wdot';
        wRow.append(dot);
      }
      const nameEl = document.createElement('span');
      nameEl.className = 'xxbb-sb-mon-wname';
      nameEl.textContent = w.remark || shortAddr(w.address) || 'Wallet';
      wRow.append(nameEl);
      const wAge = w.tsMs ? formatAgeFromTimestamp(w.tsMs) : (w.age || '');
      if (w.action || wAge) {
        const act = document.createElement('span');
        act.className = 'xxbb-sb-mon-wact';
        act.textContent = [w.action, wAge].filter(Boolean).join(' · ');
        wRow.append(act);
      }
      if (w.inflow) {
        const inf = document.createElement('span');
        inf.className = 'xxbb-sb-mon-inflow';
        inf.dataset.down = String(w.inflow.includes('-'));
        inf.textContent = w.inflow;
        wRow.append(inf);
      }
      wBox.append(wRow);
    }
    return wBox;
  }

  function buildItemNode(item, zh, newTab, curPath, period = '24h', itemKeyOverride = '') {
    if (item.kind === 'monitor') {
      const wrap = document.createElement('div');
      wrap._xxItem = item;
      wrap.setAttribute('data-xxbb-sb-part', 'row');
      wrap.setAttribute('data-xxbb-sb-kind', 'monitor');
      wrap.dataset.xxbbSbPart = 'row';
      wrap.dataset.xxbbSbKind = 'monitor';
      if (itemKeyOverride) wrap.dataset.xxbbSbItemId = itemKeyOverride;
      const link = buildTokenLinkNode(item, zh, newTab, curPath, period);
      wrap.append(link);
      if (Array.isArray(item.wallets) && item.wallets.length) {
        wrap.append(buildMonitorWalletsDom(item.wallets, zh));
      }
      return wrap;
    }

    if (item.kind === 'track') {
      const resolvedSide = item.side || item.dir || normalizeTrackSide(item);
      const actionSide = resolveTrackActionKey(item) || resolvedSide;
      const isDown = resolvedSide === 'sell' || Boolean(item.down);
      const card = document.createElement('div');
      card._xxItem = item;
      card.setAttribute('data-xxbb-sb-part', 'row');
      card.setAttribute('data-xxbb-sb-kind', 'track');
      card.dataset.xxbbSbPart = 'row';
      card.dataset.xxbbSbKind = 'track';
      card.dataset.side = resolvedSide;
      card.dataset.down = String(isDown);
      if (itemKeyOverride) card.dataset.xxbbSbItemId = itemKeyOverride;
      card.tabIndex = 0;
      const hp = normPath(item.href);
      if (hp) card.dataset.xxbbSbHref = hp;
      if (hp && hp === curPath) card.setAttribute('data-xxbb-sb-current', 'true');
      card.addEventListener('click', e => navigateHref(card._xxItem?.href, e, card._xxItem));
      card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') navigateHref(card._xxItem?.href, e, card._xxItem); });

      const r1 = document.createElement('div');
      r1.className = 'xxbb-sb-tr-time';
      const tEl = document.createElement('time');
      tEl.textContent = item.time || (zh ? '实时' : 'Live');
      const agoEl = document.createElement('span');
      agoEl.textContent = resolveItemDisplayAge(item);
      r1.append(tEl, agoEl);

      const r2 = document.createElement('div');
      r2.className = 'xxbb-sb-tr-maker';
      const avSeed = String(item.walletAddress || item.makerHref || item.maker || '').trim();
      const avW = makeWalletAvatarBox(item.walletAvatar, avSeed);
      const wBtn = document.createElement('button');
      wBtn.type = 'button';
      wBtn.className = 'xxbb-sb-wallet-btn';
      const wb = document.createElement('b');
      wb.textContent = item.maker || 'Wallet';
      wBtn.append(wb);
      wBtn.disabled = !item.makerHref;
      r2.append(avW, wBtn);

      const r3 = document.createElement('div');
      r3.className = 'xxbb-sb-tr-trade';
      const dot = document.createElement('i');
      dot.className = 'xxbb-sb-dot';
      dot.dataset.side = actionSide;
      const side = document.createElement('span');
      side.className = 'xxbb-sb-side';
      side.dataset.side = actionSide;
      side.dataset.down = String(isDown);
      side.textContent = item.sideText || '—';
      const amt = document.createElement('em');
      amt.className = 'xxbb-sb-amt';
      amt.textContent = item.amount || '—';
      const pill = document.createElement('span');
      pill.className = 'xxbb-sb-tok-pill';
      const avT = makeAvatarBox('xxbb-sb-av-tok', item.tokenAvatar, item.symbol);
      const sym = document.createElement('em');
      sym.textContent = item.symbol || '—';
      pill.append(avT, sym);
      r3.append(dot, side, amt, pill);

      const r4 = document.createElement('div');
      r4.className = 'xxbb-sb-tr-foot';
      r4.textContent = (zh ? '市值: ' : 'MC: ') + (item.mc || '—');

      card.append(r1, r2, r3, r4);
      return card;
    }

    if (item.kind === 'twitter') {
      const card = document.createElement('div');
      card._xxItem = item;
      card.setAttribute('data-xxbb-sb-part', 'row');
      card.setAttribute('data-xxbb-sb-kind', 'twitter');
      card.dataset.xxbbSbPart = 'row';
      card.dataset.xxbbSbKind = 'twitter';

      const head = document.createElement('div');
      head.className = 'xxbb-sb-tw-head';
      head.append(makeAvatarBox('xxbb-sb-tw-av', item.authorAvatar, item.author));
      const who = document.createElement('div');
      who.className = 'xxbb-sb-tw-who';
      const name = document.createElement('span');
      name.className = 'xxbb-sb-tw-name';
      name.textContent = item.author || 'X';
      who.append(name);
      if (item.handle) {
        const h = document.createElement('span');
        h.className = 'xxbb-sb-tw-handle';
        h.textContent = item.handle;
        who.append(h);
      }
      head.append(who);
      const ago = resolveItemDisplayAge(item);
      if (ago) {
        const agoEl = document.createElement('span');
        agoEl.className = 'xxbb-sb-tw-ago';
        agoEl.textContent = ago;
        head.append(agoEl);
      }
      const safeTweet = sanitizeUrl(item.tweetUrl);
      if (safeTweet) {
        const ext = document.createElement('a');
        ext.className = 'xxbb-sb-tw-ext';
        ext.href = safeTweet;
        ext.target = '_blank';
        ext.rel = 'noopener noreferrer';
        ext.textContent = '↗';
        ext.addEventListener('click', e => e.stopPropagation());
        head.append(ext);
      }
      card.append(head);

      if (item.body) {
        const p = document.createElement('p');
        p.className = 'xxbb-sb-tw-body';
        p.textContent = item.body;
        card.append(p);
      }
      if (item.tokens?.length) {
        const tokRow = document.createElement('div');
        tokRow.className = 'xxbb-sb-tw-tokens';
        for (const tok of item.tokens) {
          const btn = document.createElement('a');
          btn.className = 'xxbb-sb-tw-ca';
          btn.href = tok.href;
          if (newTab) { btn.target = '_blank'; btn.rel = 'noopener noreferrer'; }
          const safeTokAv = sanitizeUrl(tok.avatar);
          if (safeTokAv) {
            const img = document.createElement('img');
            img.src = safeTokAv;
            img.alt = '';
            img.loading = 'lazy';
            img.referrerPolicy = 'no-referrer';
            img.onerror = () => img.remove();
            btn.append(img);
          }
          const ts = document.createElement('span');
          ts.textContent = (tok.symbol || 'Token') + ' ↗';
          btn.append(ts);
          btn.addEventListener('click', e => navigateHref(tok.href, e, tok));
          tokRow.append(btn);
        }
        card.append(tokRow);
      }
      return card;
    }

    return buildTokenLinkNode(item, zh, newTab, curPath, period);
  }

  function refreshNodeAges(node, itemOverride = null, nowMs = Date.now()) {
    if (!node) return;
    const item = itemOverride || node._xxItem;
    if (!item || typeof item !== 'object') return;
    const kind = node.dataset?.xxbbSbKind || item.kind || 'token';
    if (kind === 'track') {
      const agoEl = node.querySelector?.('.xxbb-sb-tr-time span');
      if (agoEl) {
        const next = resolveItemDisplayAge(item, nowMs);
        if (agoEl.textContent !== next) agoEl.textContent = next;
      }
    } else if (kind === 'twitter') {
      const agoEl = node.querySelector?.('.xxbb-sb-tw-ago');
      if (agoEl) {
        const next = resolveItemDisplayAge(item, nowMs);
        if (next && agoEl.textContent !== next) agoEl.textContent = next;
      }
    } else {
      const liveAge = resolveItemDisplayAge(item, nowMs);
      const ageEl = node.querySelector?.('.xxbb-sb-tok-age');
      if (ageEl && liveAge && ageEl.textContent !== liveAge) ageEl.textContent = liveAge;
    }
  }

  function refreshVisibleAges() {
    const nowMs = Date.now();
    for (const view of colViews.values()) {
      if (!view?.list?.children) continue;
      for (const node of view.list.children) {
        if (node?.dataset?.xxbbSbPart === 'row') refreshNodeAges(node, null, nowMs);
      }
    }
  }

  function renderItemsIntoView(view, col, items, emptyOverride = '', newKeys = []) {
    const newTab = Boolean(currentOpts.sidebarNewTab);
    const curPath = (typeof location !== 'undefined' ? location.pathname : '').toLowerCase();
    const fk = feedKeyForCol(col);
    const colChain = resolveColEffectiveChain(col);
    const isStream = feedBaseKey(fk) === 'twitter' || fk === 'track';
    const isTokenFeed = TOKEN_FEED_SET.has(col.active);
    const tokSort = isTokenFeed ? normalizeTokSortSpec(col.tokSort) : null;
    const displayPeriod = tokSort ? tokSort.period : '24h';
    const expectedUnit = colChain === 'all' ? '' : unitForBasedbotChain(colChain);

    let displayItems = Array.isArray(items) ? items : [];
    let filterChanged = false;
    if (fk === 'track') {
      const tf = cleanColTrFilter(col.trFilter);
      const rawMin = String(tf.minAmt ?? '').trim();
      const filterSig = JSON.stringify([tf.sides, Boolean(tf.amtOn), rawMin, rawMin ? expectedUnit : '', colChain]);
      filterChanged = Boolean(view.lastFilterSig && view.lastFilterSig !== filterSig);
      view.lastFilterSig = filterSig;
      displayItems = filterTrackItems(displayItems, tf, expectedUnit);
    } else {
      view.lastFilterSig = '';
      if (fk === 'twitter_mine') {
        const rawLen = displayItems.length;
        displayItems = filterTwitterMineItems(displayItems);
        if (displayItems.length < rawLen) {
          if (displayItems.length) saveCache('all', 'twitter_mine', displayItems, { immediate: false });
          else clearCache('all', 'twitter_mine');
        }
      }
      if (isTokenFeed) displayItems = sortTokenItems(displayItems, tokSort);
    }

    const scope = scopeIdFor(colChain, fk);
    const zh = isZh();
    const renderPrefs = zh + ':' + newTab;
    let effectiveEmpty = emptyOverride;
    if (!displayItems.length && Array.isArray(items) && items.length && fk === 'track') {
      effectiveEmpty = zh
        ? `当前过滤无匹配交易（共 ${items.length} 条缓存，可调整方向或最小金额）`
        : `No trades match filter (${items.length} buffered)`;
    } else if (!displayItems.length && fk === 'twitter_mine' && (!effectiveEmpty || /正在读取|Loading/i.test(effectiveEmpty))) {
      effectiveEmpty = zh ? '暂无已关注的推特动态' : 'No followed X posts';
    }

    const sig = JSON.stringify([scope, displayPeriod, tokSort?.dir || 'none', displayItems, newTab, currentLang, effectiveEmpty]);
    if (sig === view.lastSig && view.streamScope === scope) {
      syncCurrentMarkers(view.list, curPath);
      refreshVisibleAges();
      return;
    }
    const scopeChanged = view.streamScope !== scope || view.renderPrefs !== renderPrefs;
    view.lastSig = sig;
    view.streamScope = scope;
    view.renderPrefs = renderPrefs;

    if (!displayItems.length) {
      view.unreadCount = 0;
      if (view.newPill) view.newPill.hidden = true;
      view.rowMap?.clear();
      if (view.footer) view.footer.hidden = true;
      const note = part('div', 'empty');
      const noteText = document.createElement('span');
      noteText.className = 'xxbb-sb-empty-text';
      const baseFk = feedBaseKey(fk);
      const rawCf = cleanColChainFilter(col.chainFilter);
      const allCount = (baseFk !== 'trending' && colChain !== 'all') ? (getCache('all', fk)?.length || 0) : 0;
      if (allCount > 0) {
        const badge = BASEDBOT_CHAIN_LABELS[colChain]?.badge || colChain.toUpperCase();
        noteText.textContent = zh
          ? `当前链 (${badge}) 暂无数据（全部链共 ${allCount} 条）`
          : `No data on ${badge} (${allCount} across all chains)`;
      } else {
        noteText.textContent = effectiveEmpty || (zh ? 'BasedBot 当前暂无可显示数据' : 'No data available from BasedBot');
      }
      note.append(noteText);
      const showAllBtn = allCount > 0 && baseFk !== 'trending';
      const showAutoBtn = rawCf !== 'auto' && isChainDependentFeed(fk);
      const showHotBtn = baseFk !== 'trending' && baseFk !== 'recent' && (isBasedbotUnauthenticated(typeof document !== 'undefined' ? document : null) || allCount === 0);
      if (showAllBtn || showAutoBtn || showHotBtn) {
        const acts = document.createElement('div');
        acts.className = 'xxbb-sb-empty-actions';
        if (showAllBtn) {
          const allBtn = document.createElement('button');
          allBtn.type = 'button';
          allBtn.className = 'xxbb-sb-empty-btn';
          allBtn.textContent = zh ? `查看全部链 (${allCount})` : `View all (${allCount})`;
          allBtn.addEventListener('click', e => {
            e.stopPropagation();
            applyColChainSwitch(view, col.id, 'all');
          });
          acts.append(allBtn);
        }
        if (showAutoBtn) {
          const autoBadge = BASEDBOT_CHAIN_LABELS[activeChain]?.badge || String(activeChain || 'SOL').toUpperCase();
          const autoBtn = document.createElement('button');
          autoBtn.type = 'button';
          autoBtn.className = 'xxbb-sb-empty-btn';
          autoBtn.textContent = zh ? `切回跟随 (${autoBadge})` : `Follow (${autoBadge})`;
          autoBtn.addEventListener('click', e => {
            e.stopPropagation();
            applyColChainSwitch(view, col.id, 'auto');
          });
          acts.append(autoBtn);
        }
        if (showHotBtn) {
          const hotBtn = document.createElement('button');
          hotBtn.type = 'button';
          hotBtn.className = 'xxbb-sb-empty-btn';
          hotBtn.textContent = zh ? '切换至「热门」' : 'Switch to Hot';
          hotBtn.addEventListener('click', e => {
            e.stopPropagation();
            view.lastSig = '';
            view.streamScope = '';
            mutateCol(col.id, c => {
              c.active = 'trending';
              c.tokSort = nativeDefaultTokSort('trending');
            });
            const updated = getCols().find(c => c.id === col.id);
            if (updated) {
              paintColumnView(view, updated, getCols().length);
              triggerColFeedLoad(updated, false);
            }
          });
          acts.append(hotBtn);
        }
        note.append(acts);
      }
      view.list.replaceChildren(note);
      return;
    }

    if (!view.rowMap) view.rowMap = new Map();
    if (scopeChanged) {
      view.rowMap.clear();
      view.unreadCount = 0;
      if (view.newPill) view.newPill.hidden = true;
    }

    const suppressUnread = scopeChanged || filterChanged || !isStream;
    const newKeySet = (!suppressUnread && Array.isArray(newKeys) && newKeys.length) ? new Set(newKeys) : null;
    const prevScrollTop = Number(view.list.scrollTop) || 0;
    const nextMap = new Map();
    const desiredNodes = [];
    const seenKeys = new Map();
    let newlyAddedCount = 0;

  function patchTokenLinkNode(row, item, zh, curPath, period = '24h') {
    if (!row || !item) return false;
    row._xxItem = item;
    const hp = normPath(item.href);
    if (hp) {
      row.dataset.xxbbSbHref = hp;
      if (hp === curPath) row.setAttribute('data-xxbb-sb-current', 'true');
      else row.removeAttribute('data-xxbb-sb-current');
    }
    const titleEl = row.querySelector?.('[data-xxbb-sb-part="title"]');
    if (titleEl && item.title && titleEl.textContent !== item.title) {
      titleEl.textContent = item.title;
      titleEl.title = item.title;
    }
    const rawValue = String(item.value || '').trim();
    const hasInflowValue = Boolean(rawValue && !rawValue.endsWith('%'));
    const dispPct = resolveTokenDisplayPct(item, period);
    const valEl = row.querySelector?.('[data-xxbb-sb-part="value"]');
    if (valEl) {
      valEl.dataset.down = String(Boolean(item.down));
      const nextVal = hasInflowValue ? rawValue : '';
      if (valEl.textContent !== nextVal) valEl.textContent = nextVal;
    }
    const liveAge = resolveItemDisplayAge(item);
    const ageEl = row.querySelector?.('.xxbb-sb-tok-age');
    if (ageEl && liveAge && ageEl.textContent !== liveAge) ageEl.textContent = liveAge;
    const subEl = row.querySelector?.('[data-xxbb-sb-part="sub"]');
    if (subEl) {
      const nextSub = item.mc ? ((zh ? '市值: ' : 'MC: ') + item.mc) : (liveAge || '—');
      if (subEl.textContent !== nextSub) subEl.textContent = nextSub;
    }
    const pctEl = row.querySelector?.('[data-xxbb-sb-part="pct"]');
    if (pctEl) {
      pctEl.dataset.period = period;
      pctEl.dataset.pctDown = String(Boolean(dispPct.down));
      pctEl.dataset.missing = dispPct.missing ? 'true' : 'false';
      if (!hasInflowValue) pctEl.dataset.solo = 'true';
      else delete pctEl.dataset.solo;
      const nextPct = dispPct.missing ? '--' : (dispPct.text || '');
      if (pctEl.textContent !== nextPct) pctEl.textContent = nextPct;
    }
    return true;
  }

    for (let i = 0; i < displayItems.length; i++) {
      const item = displayItems[i];
      const baseKey = getStreamItemKey(item) || ('idx:' + i);
      const dupCount = seenKeys.get(baseKey) || 0;
      seenKeys.set(baseKey, dupCount + 1);
      const rowKey = dupCount === 0 ? baseKey : (baseKey + '#' + dupCount);
      const itemSig = JSON.stringify([
        item.kind, item.title, item.mc, item.pct5m, item.pct1h, item.pct24h, item.pct, item.value, item.down,
        item.symbol, item.amount, item.sideText, item.maker, item.walletAvatar, item.walletAddress, item.makerHref,
        item.body, item.wallets, zh, newTab, displayPeriod
      ]);
      const prevEntry = view.rowMap.get(rowKey);
      const isNewItem = Boolean(newKeySet && newKeySet.has(baseKey));
      let node = null;
      if (prevEntry && prevEntry.node) {
        if (!isNewItem) prevEntry.node.classList?.remove?.('xxbb-sb-stream-enter');
        if (prevEntry.sig === itemSig) {
          node = prevEntry.node;
          refreshNodeAges(node, item);
          const hp = node.dataset?.xxbbSbHref || '';
          if (hp) {
            if (hp === curPath) node.setAttribute('data-xxbb-sb-current', 'true');
            else node.removeAttribute('data-xxbb-sb-current');
          }
        } else if ((item.kind === 'token' || !item.kind) && prevEntry.node.dataset?.xxbbSbKind === 'token') {
          node = prevEntry.node;
          patchTokenLinkNode(node, item, zh, curPath, displayPeriod);
        } else if (item.kind === 'monitor' && prevEntry.node.dataset?.xxbbSbKind === 'monitor'
          && JSON.stringify(prevEntry.node._xxItem?.wallets || []) === JSON.stringify(item.wallets || [])) {
          node = prevEntry.node;
          node._xxItem = item;
          const linkEl = node.querySelector?.('a[data-xxbb-sb-kind="token"]');
          if (linkEl) patchTokenLinkNode(linkEl, item, zh, curPath, displayPeriod);
        }
      }
      if (!node) {
        node = buildItemNode(item, zh, newTab, curPath, displayPeriod, rowKey);
        if (isNewItem) {
          node.classList.add('xxbb-sb-stream-enter');
          newlyAddedCount++;
        }
      }
      nextMap.set(rowKey, { node, sig: itemSig });
      desiredNodes.push(node);
    }

    const frag = document.createDocumentFragment();
    for (const n of desiredNodes) frag.append(n);
    if (view.footer) frag.append(view.footer);
    view.list.replaceChildren(frag);
    view.rowMap = nextMap;

    if (scopeChanged || (isStream && prevScrollTop <= 20)) view.list.scrollTop = 0;
    else view.list.scrollTop = prevScrollTop;

    if (!suppressUnread && newlyAddedCount > 0 && prevScrollTop > 20 && view.newPill) {
      view.unreadCount = (view.unreadCount || 0) + newlyAddedCount;
      view.newPill.textContent = zh ? `↑ ${view.unreadCount} 条新动态` : `↑ ${view.unreadCount} new`;
      view.newPill.hidden = false;
    }
  }

  // Option A Header, Controls & Resizer
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ICON_PATHS = {
    add: ['M2.5 3.5h11v9h-11z', 'M7.5 3.5v9', 'M10.5 6.8v2.4', 'M9.3 8h2.4'],
    cfg: ['M2.5 5h11', 'M2.5 11h11', 'M6 3.5v3', 'M10 9.5v3'],
    refresh: ['M13 8a5 5 0 1 1-1.35-3.42', 'M10.8 4.6H13V2.4'],
    open: ['M9.5 3H13v3.5', 'M13 3 7.5 8.5', 'M7 3.5H4a1 1 0 0 0-1 1V12a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V9'],
    collapse: ['M9.5 4.5 6 8l3.5 3.5', 'M5.5 4.5 2 8l3.5 3.5'],
    expand: ['M6.5 4.5 10 8l-3.5 3.5', 'M10.5 4.5 14 8l-3.5 3.5'],
    close: ['M4.5 4.5l7 7', 'M11.5 4.5l-7 7'],
    filter: ['M2.5 3.5h11l-4.2 5v4l-2.6 1.2V8.5z'],
    chevronDown: ['M3 4.5 6 7.5 9 4.5']
  };

  function makeSvgIcon(paths, size = 13, viewBox = '0 0 16 16') {
    const create = tag => (typeof document?.createElementNS === 'function' ? document.createElementNS(SVG_NS, tag) : document.createElement(tag));
    const svg = create('svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of paths || []) {
      const p = create('path');
      p.setAttribute('d', d);
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-width', '1.5');
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
      svg.append(p);
    }
    return svg;
  }

  function closeAllTrDrawers(exceptView = null) {
    for (const v of colViews.values()) {
      if (exceptView && v === exceptView) continue;
      if (v.trDrawerOpen) {
        v.trDrawerOpen = false;
        if (v.trbar) v.trbar.hidden = true;
        if (v.trToggleBtn) v.trToggleBtn.setAttribute('aria-expanded', 'false');
      }
    }
  }

  function attachResizer(view, colId) {
    const resizer = document.createElement('div');
    resizer.setAttribute('data-xxbb-sb-resizer', 'true');
    resizer.setAttribute('role', 'separator');
    resizer.setAttribute('aria-orientation', 'vertical');

    let dragging = false;
    let startX = 0;
    let startWidth = 288;
    let lastW = 288;

    const onMove = ev => {
      if (!dragging) return;
      const nextW = clampColWidth(startWidth + (ev.clientX - startX), startWidth);
      lastW = nextW;
      view.aside.style.setProperty('--xxbb-sb-w', nextW + 'px');
      const pxBadge = view.configBox?.querySelector?.('.xxbb-sb-cfg-px');
      if (pxBadge) pxBadge.textContent = nextW + 'px';
    };

    const onEnd = () => {
      if (!dragging) return;
      dragging = false;
      view.aside.removeAttribute('data-xxbb-sb-resizing');
      if (typeof document !== 'undefined') document.documentElement?.removeAttribute?.('data-xxbb-sb-resizing');
      if (typeof window !== 'undefined') {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
      }
      mutateCol(colId, c => { c.width = lastW; });
    };

    resizer.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 || view.aside.dataset.xxbbSbCollapsed === 'true') return;
      ev.preventDefault();
      ev.stopPropagation();
      const curCol = getCols().find(c => c.id === colId);
      startWidth = clampColWidth(curCol?.width ?? view.aside.getBoundingClientRect?.().width, 288);
      lastW = startWidth;
      startX = ev.clientX;
      dragging = true;
      view.aside.dataset.xxbbSbResizing = 'true';
      if (typeof document !== 'undefined') document.documentElement?.setAttribute?.('data-xxbb-sb-resizing', 'true');
      resizer.setPointerCapture?.(ev.pointerId);
      if (typeof window !== 'undefined') {
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onEnd);
        window.addEventListener('pointercancel', onEnd);
      }
    });

    view.resizer = resizer;
    view.aside.append(resizer);
  }

  function createColView(col) {
    const aside = document.createElement('aside');
    aside.setAttribute('data-xxbb-sb', '');
    aside.setAttribute('data-col-id', col.id);
    aside.dataset.xxbbSb = '';
    aside.dataset.colId = col.id;

    const head = part('div', 'head');
    const headTop = document.createElement('div');
    headTop.className = 'xxbb-sb-head-top';
    const colLabel = document.createElement('span');
    colLabel.className = 'xxbb-sb-head-tag';

    const tabsRow = part('div', 'tabs-row');
    const tabsWrap = part('div', 'tabs');
    const trToggleBtn = part('button', 'tr-toggle');
    trToggleBtn.type = 'button';
    trToggleBtn.className = 'xxbb-tr-toggle';
    trToggleBtn.hidden = true;
    trToggleBtn.setAttribute('aria-haspopup', 'true');
    trToggleBtn.setAttribute('aria-expanded', 'false');
    const trToggleIco = makeSvgIcon(ICON_PATHS.filter, 11);
    trToggleIco.setAttribute('class', 'xxbb-sb-tr-toggle-ico');
    const trToggleLbl = document.createElement('span');
    trToggleLbl.className = 'xxbb-sb-tr-toggle-lbl';
    const trToggleDot = document.createElement('i');
    trToggleDot.className = 'xxbb-sb-tr-toggle-dot';
    trToggleDot.setAttribute('aria-hidden', 'true');
    trToggleBtn.append(trToggleIco, trToggleLbl, trToggleDot);
    trToggleBtn._lbl = trToggleLbl;
    tabsRow.append(tabsWrap, trToggleBtn);

    const actionsWrap = part('div', 'actions');
    const makeAct = (act, iconPaths, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.xxbbSbAct = act;
      b.append(makeSvgIcon(iconPaths, 13));
      b.addEventListener('click', e => { e.stopPropagation(); fn(); });
      return b;
    };

    const cfgBtn = makeAct('cfg', ICON_PATHS.cfg, () => mutateCol(col.id, c => { c.cfg = !c.cfg; }));
    const addBtn = makeAct('add', ICON_PATHS.add, () => globalThis.xxBasedbotPrefs?.addCol?.());
    const refreshBtn = makeAct('refresh', ICON_PATHS.refresh, () => {
      const cur = getCols().find(c => c.id === col.id);
      if (cur) triggerColFeedLoad(cur, true);
    });
    const openLink = document.createElement('a');
    openLink.dataset.xxbbSbAct = 'open';
    openLink.target = '_blank';
    openLink.rel = 'noopener noreferrer';
    openLink.append(makeSvgIcon(ICON_PATHS.open, 13));
    const collapseBtn = makeAct('collapse', ICON_PATHS.collapse, () => {
      closeAllTrDrawers();
      mutateCol(col.id, c => { c.collapsed = true; });
    });
    const closeBtn = makeAct('close', ICON_PATHS.close, () => {
      closeAllTrDrawers();
      const prefs = globalThis.xxBasedbotPrefs;
      const all = getCols();
      if (all.length > 1) {
        if (typeof prefs?.removeCol === 'function') prefs.removeCol(col.id);
        else prefs?.setCols?.(all.filter(c => c.id !== col.id));
      } else {
        if (typeof prefs?.setPart === 'function') prefs.setPart('sidebar', 'native');
        else prefs?.part?.('sidebar', 'native');
      }
    });
    actionsWrap.append(cfgBtn, addBtn, refreshBtn, openLink, collapseBtn, closeBtn);

    const chainBtn = part('button', 'chain-btn');
    chainBtn.type = 'button';
    chainBtn.className = 'xxbb-chain-btn';
    chainBtn.setAttribute('aria-haspopup', 'true');
    chainBtn.setAttribute('aria-expanded', 'false');
    const chainDot = document.createElement('i');
    chainDot.className = 'xxbb-sb-chain-dot';
    chainDot.setAttribute('aria-hidden', 'true');
    const chainLbl = document.createElement('span');
    chainLbl.className = 'xxbb-sb-chain-lbl';
    const chainChev = makeSvgIcon(ICON_PATHS.chevronDown, 10, '0 0 12 12');
    chainChev.setAttribute('class', 'xxbb-sb-chain-chev');
    chainBtn.append(chainDot, chainLbl, chainChev);
    chainBtn._lbl = chainLbl;

    const chainMenu = part('div', 'chain-menu');
    chainMenu.hidden = true;
    chainMenu.setAttribute('role', 'menu');

    const expandBtn = makeAct('expand', ICON_PATHS.expand, () => mutateCol(col.id, c => { c.collapsed = false; }));
    expandBtn.hidden = true;

    const configBox = part('div', 'config');
    configBox.hidden = true;
    const trbar = part('div', 'trbar');
    trbar.className = 'xxbb-trbar';
    trbar.hidden = true;
    trbar.addEventListener('click', e => e.stopPropagation());
    headTop.append(colLabel, chainBtn, actionsWrap, expandBtn);
    head.append(headTop, tabsRow, trbar);

    const sortbar = part('div', 'sortbar');
    sortbar.hidden = true;
    const xbar = part('div', 'xbar');
    xbar.hidden = true;
    const body = part('div', 'body');
    const list = part('div', 'list');
    const footer = part('div', 'footer');
    footer.hidden = true;
    const newPill = part('button', 'newpill');
    newPill.type = 'button';
    newPill.hidden = true;
    body.append(list, newPill);
    const railLabel = part('div', 'rail');
    railLabel.textContent = 'BASEDBOT';

    aside.append(head, chainMenu, configBox, sortbar, xbar, body, railLabel);
    const view = {
      id: col.id, aside, headTop, colLabel, chainBtn, chainMenu, chainMenuOpen: false, chainMenuSig: '',
      tabsRow, tabsWrap, trToggleBtn, trDrawerOpen: false, actionsWrap, cfgBtn, addBtn, refreshBtn, openLink,
      collapseBtn, closeBtn, expandBtn, configBox, trbar, sortbar, xbar, xbarStat: null, body, list, footer, newPill,
      rowMap: new Map(), lastSig: '', streamScope: '', unreadCount: 0
    };

    trToggleBtn.addEventListener('click', e => {
      e.stopPropagation();
      for (const v of colViews.values()) {
        if (v.chainMenuOpen) {
          v.chainMenuOpen = false;
          if (v.chainMenu) v.chainMenu.hidden = true;
          v.chainBtn?.setAttribute?.('aria-expanded', 'false');
        }
      }
      const cur = getCols().find(c => c.id === col.id);
      if (!cur || cur.collapsed || cur.active !== 'track') {
        closeAllTrDrawers();
        return;
      }
      closeAllTrDrawers(view);
      const nextOpen = !view.trDrawerOpen;
      view.trDrawerOpen = nextOpen;
      view.trbar.hidden = !nextOpen;
      trToggleBtn.setAttribute('aria-expanded', String(nextOpen));
    });

    chainBtn.addEventListener('click', e => {
      e.stopPropagation();
      closeAllTrDrawers();
      const nextOpen = !view.chainMenuOpen;
      for (const v of colViews.values()) {
        if (v !== view && v.chainMenuOpen) {
          v.chainMenuOpen = false;
          if (v.chainMenu) v.chainMenu.hidden = true;
          v.chainBtn?.setAttribute?.('aria-expanded', 'false');
        }
      }
      view.chainMenuOpen = nextOpen;
      view.chainMenu.hidden = !nextOpen;
      chainBtn.setAttribute('aria-expanded', String(nextOpen));
    });
    chainMenu.addEventListener('click', e => e.stopPropagation());
    attachResizer(view, col.id);

    newPill.addEventListener('click', e => {
      e.stopPropagation();
      view.unreadCount = 0;
      newPill.hidden = true;
      try { list.scrollTo({ top: 0, behavior: 'smooth' }); } catch { list.scrollTop = 0; }
    });
    list.addEventListener('scroll', () => {
      if (list.scrollTop <= 18 && view.unreadCount > 0) {
        view.unreadCount = 0;
        newPill.hidden = true;
      }
      const sh = Number(list.scrollHeight) || 0;
      const ch = Number(list.clientHeight) || 0;
      const stTop = Number(list.scrollTop) || 0;
      if (sh > ch && (sh - stTop - ch <= 80)) {
        const curCol = getCols().find(c => c.id === col.id);
        if (curCol && !curCol.collapsed) {
          if (curCol.active === 'trending') loadMoreTrending(view, curCol);
          else if (curCol.active === 'track' || curCol.active === 'twitter') loadMoreFeed(view, curCol);
        }
      }
    }, { passive: true });

    colViews.set(col.id, view);
    return view;
  }

  function applyColChainSwitch(view, colId, optKey) {
    const nextFilter = cleanColChainFilter(optKey);
    const curCol = getCols().find(c => c.id === colId);
    if (curCol) {
      const oldChain = resolveColEffectiveChain(curCol);
      loadMoreState.delete(scopeIdFor(oldChain, feedKeyForCol(curCol)));
    }
    view.chainMenuOpen = false;
    if (view.chainMenu) view.chainMenu.hidden = true;
    view.chainBtn?.setAttribute?.('aria-expanded', 'false');
    view.lastSig = '';
    view.lastFilterSig = '';
    view.streamScope = '';
    view.unreadCount = 0;
    view.rowMap?.clear();
    if (view.newPill) view.newPill.hidden = true;
    mutateCol(colId, c => { c.chainFilter = nextFilter; });
    const colsNow = getCols();
    const updated = colsNow.find(c => c.id === colId);
    if (updated) {
      paintColumnView(view, updated, colsNow.length);
      triggerColFeedLoad(updated, false);
    }
  }

  function paintTokenSortBar(view, col, zh) {
    const curSort = normalizeTokSortSpec(col.tokSort);
    if (!view.sortbarBuilt) {
      view.sortbarBuilt = true;
      const group = document.createElement('div');
      group.className = 'xxbb-sb-sort-periods';
      group.setAttribute('role', 'group');
      view.sortPeriodBtns = {};

      for (const p of TOKEN_SORT_PERIODS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'xxbb-sb-sort-btn';
        b.dataset.sortPeriod = p;
        b.dataset.xxbbSortPeriod = p;
        b.addEventListener('click', e => {
          e.stopPropagation();
          let periodChanged = false;
          mutateCol(col.id, c => {
            const prev = normalizeTokSortSpec(c.tokSort);
            periodChanged = prev.period !== p;
            const nextDir = (periodChanged || prev.dir === 'none')
              ? 'desc'
              : (prev.dir === 'desc' ? 'asc' : 'none');
            c.tokSort = { period: p, dir: nextDir };
          });
          const updated = getCols().find(c => c.id === col.id);
          if (updated) {
            paintColumnView(view, updated, getCols().length);
            if (periodChanged) triggerColFeedLoad(updated, true);
          }
        });
        group.append(b);
        view.sortPeriodBtns[p] = b;
      }

      const defBtn = document.createElement('button');
      defBtn.type = 'button';
      defBtn.className = 'xxbb-sb-sort-def';
      defBtn.dataset.sortDefault = 'true';
      defBtn.addEventListener('click', e => {
        e.stopPropagation();
        mutateCol(col.id, c => {
          const prev = normalizeTokSortSpec(c.tokSort);
          c.tokSort = { period: prev.period, dir: 'none' };
        });
        const updated = getCols().find(c => c.id === col.id);
        if (updated) paintColumnView(view, updated, getCols().length);
      });
      view.sortbar.append(group, defBtn);
      view.sortDefBtn = defBtn;
    }

    for (const p of TOKEN_SORT_PERIODS) {
      const btn = view.sortPeriodBtns[p];
      const isSelected = curSort.period === p;
      const dirForBtn = isSelected ? curSort.dir : 'none';
      const arrow = dirForBtn === 'desc' ? ' ↓' : (dirForBtn === 'asc' ? ' ↑' : '');
      btn.textContent = p + arrow;
      btn.dataset.sortDir = dirForBtn;
      btn.setAttribute('aria-pressed', String(isSelected));
    }
    view.sortDefBtn.textContent = zh ? '默认' : 'Default';
    view.sortDefBtn.setAttribute('aria-pressed', String(curSort.dir === 'none'));
  }

  function paintTrackFilterBar(view, col, zh) {
    const colChain = resolveColEffectiveChain(col);
    const unit = colChain === 'all' ? (zh ? '全链' : 'ALL') : (unitForBasedbotChain(colChain) || 'SOL');
    const tf = cleanColTrFilter(col.trFilter);
    const curMin = String(tf.minAmt ?? '');

    if (!view.trbarBuilt) {
      view.trbarBuilt = true;
      const sides = document.createElement('div');
      sides.className = 'xxbb-sb-tr-sides';
      sides.setAttribute('role', 'group');
      view.trSideBtns = {};
      const makeCheckBtn = (sKey, cls = 'xxbb-sb-tr-side') => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = cls;
        if (sKey) b.dataset.side = sKey;
        b.setAttribute('role', 'checkbox');
        b.setAttribute('aria-checked', 'false');
        const box = document.createElement('span');
        box.className = 'xxbb-sb-tr-chkbox';
        box.setAttribute('aria-hidden', 'true');
        const lbl = document.createElement('span');
        b.append(box, lbl);
        b._lbl = lbl;
        return b;
      };

      for (const sKey of ['all', 'buy', 'sell', 'transfer_in', 'transfer_out']) {
        const b = makeCheckBtn(sKey);
        b.addEventListener('click', e => {
          e.stopPropagation();
          mutateCol(col.id, c => {
            const curTf = cleanColTrFilter(c.trFilter);
            let nextSides;
            if (sKey === 'all') nextSides = curTf.sides.length === TR_SIDES.length ? [] : [...TR_SIDES];
            else {
              const set = new Set(curTf.sides);
              if (set.has(sKey)) set.delete(sKey);
              else set.add(sKey);
              nextSides = TR_SIDES.filter(s => set.has(s));
            }
            c.trFilter = { ...curTf, sides: nextSides };
          });
          const updated = getCols().find(c => c.id === col.id);
          if (updated) paintColumnView(view, updated, getCols().length);
        });
        sides.append(b);
        view.trSideBtns[sKey] = b;
      }

      const amtRow = document.createElement('div');
      amtRow.className = 'xxbb-sb-tr-amtrow';
      const amtChk = makeCheckBtn('', 'xxbb-sb-tr-side xxbb-sb-tr-amt-chk');
      amtChk.addEventListener('click', e => {
        e.stopPropagation();
        mutateCol(col.id, c => {
          const curTf = cleanColTrFilter(c.trFilter);
          c.trFilter = { ...curTf, amtOn: !curTf.amtOn };
        });
        const updated = getCols().find(c => c.id === col.id);
        if (updated) paintColumnView(view, updated, getCols().length);
      });

      const amtBox = document.createElement('div');
      amtBox.className = 'xxbb-sb-tr-amtbox';
      const ge = document.createElement('span');
      ge.className = 'xxbb-sb-tr-ge';
      ge.textContent = '≥';
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'xxbb-sb-tr-min';
      input.setAttribute('inputmode', 'decimal');
      input.placeholder = '0';
      const applyMinInput = () => {
        const raw = String(input.value ?? '').trim();
        if (raw === '') {
          mutateCol(col.id, c => {
            const curTf = cleanColTrFilter(c.trFilter);
            c.trFilter = { ...curTf, amtOn: false, minAmt: '' };
          });
          const updated = getCols().find(c => c.id === col.id);
          if (updated) paintColumnView(view, updated, getCols().length);
          return;
        }
        const num = Number(raw);
        if (Number.isFinite(num) && num >= 0) {
          mutateCol(col.id, c => {
            const curTf = cleanColTrFilter(c.trFilter);
            c.trFilter = { ...curTf, amtOn: num > 0 ? true : curTf.amtOn, minAmt: raw };
          });
          const updated = getCols().find(c => c.id === col.id);
          if (updated) paintColumnView(view, updated, getCols().length);
        }
      };
      input.addEventListener('click', e => e.stopPropagation());
      input.addEventListener('input', applyMinInput);
      input.addEventListener('change', applyMinInput);
      const unitLbl = document.createElement('span');
      unitLbl.className = 'xxbb-sb-tr-unit';
      const clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'xxbb-sb-tr-clr';
      clr.textContent = '×';
      clr.addEventListener('click', e => {
        e.stopPropagation();
        input.value = '';
        mutateCol(col.id, c => {
          const curTf = cleanColTrFilter(c.trFilter);
          c.trFilter = { ...curTf, amtOn: false, minAmt: '' };
        });
        const updated = getCols().find(c => c.id === col.id);
        if (updated) paintColumnView(view, updated, getCols().length);
      });
      amtBox.append(ge, input, unitLbl, clr);
      amtRow.append(amtChk, amtBox);
      view.trbar.append(sides, amtRow);
      view.trAmtChk = amtChk;
      view.trAmtBox = amtBox;
      view.trInput = input;
      view.trUnit = unitLbl;
      view.trClr = clr;
    }

    const sideLabels = zh
      ? { all: '全部', buy: '买入', sell: '卖出', transfer_in: '转入', transfer_out: '转出' }
      : { all: 'All', buy: 'Buy', sell: 'Sell', transfer_in: 'In', transfer_out: 'Out' };
    const allChecked = tf.sides.length === TR_SIDES.length;
    const mixed = tf.sides.length > 0 && tf.sides.length < TR_SIDES.length;
    view.trSideBtns.all._lbl.textContent = sideLabels.all;
    view.trSideBtns.all.setAttribute('aria-checked', allChecked ? 'true' : (mixed ? 'mixed' : 'false'));
    view.trSideBtns.all.dataset.mixed = String(mixed);
    for (const sKey of TR_SIDES) {
      const btn = view.trSideBtns[sKey];
      btn._lbl.textContent = sideLabels[sKey];
      btn.setAttribute('aria-checked', String(tf.sides.includes(sKey)));
    }
    view.trAmtChk._lbl.textContent = zh ? '金额' : 'Min';
    view.trAmtChk.setAttribute('aria-checked', String(Boolean(tf.amtOn)));
    view.trAmtBox.dataset.active = String(Boolean(tf.amtOn && curMin !== '' && Number(curMin) > 0));
    view.trUnit.textContent = unit;
    view.trClr.hidden = curMin === '';
    if (view.trInput && document?.activeElement !== view.trInput && view.trInput.value !== curMin) {
      view.trInput.value = curMin;
    }
  }

  function isTrackFilterActive(tf) {
    if (!tf) return false;
    if (Array.isArray(tf.sides) && tf.sides.length !== TR_SIDES.length) return true;
    const num = Number(String(tf.minAmt ?? '').trim() || '0');
    return Boolean(tf.amtOn && Number.isFinite(num) && num > 0);
  }

  function paintColumnView(view, col, totalCols) {
    if (!view.sortSessionInit) {
      view.sortSessionInit = true;
      if (col.active === 'recent' || col.active === 'trending') {
        const targetSort = nativeDefaultTokSort(col.active);
        if (col.tokSort?.dir !== targetSort.dir || col.tokSort?.period !== targetSort.period) {
          mutateCol(col.id, c => { c.tokSort = targetSort; });
          col = { ...col, tokSort: targetSort };
        }
      }
    }
    const zh = isZh();
    const collapsed = Boolean(col.collapsed);
    const width = clampColWidth(col.width, 288);
    view.aside.dataset.xxbbSbCollapsed = String(collapsed);
    if (view.aside.dataset.xxbbSbResizing !== 'true') {
      view.aside.style.setProperty('--xxbb-sb-w', width + 'px');
    }

    const fk = feedKeyForCol(col);
    const colChain = resolveColEffectiveChain(col);
    const rawChainFilter = cleanColChainFilter(col.chainFilter);
    const scopeKey = scopeIdFor(colChain, fk);
    if (loadingFeeds.has(scopeKey) && !collapsed) view.aside.dataset.xxbbSbLoading = 'true';
    else view.aside.removeAttribute('data-xxbb-sb-loading');

    const showChainBtn = !collapsed && isChainDependentFeed(col.active);
    view.tabsRow.hidden = collapsed;
    view.tabsWrap.hidden = collapsed;
    view.actionsWrap.hidden = collapsed;
    view.colLabel.hidden = collapsed || showChainBtn;
    view.chainBtn.hidden = !showChainBtn;
    view.expandBtn.hidden = !collapsed;
    view.expandBtn.title = zh ? '展开侧栏' : 'Expand sidebar';
    view.expandBtn.setAttribute('aria-label', view.expandBtn.title);
    view.addBtn.hidden = totalCols >= 3;
    view.addBtn.title = zh ? '在右侧新增一列侧边栏' : 'Add sidebar column';
    view.cfgBtn.title = zh ? '勾选本栏显示内容与宽度' : 'Select feeds & column width';
    view.cfgBtn.setAttribute('aria-pressed', String(Boolean(col.cfg)));
    view.refreshBtn.title = zh ? '刷新' : 'Refresh';
    view.collapseBtn.title = zh ? '折叠此栏' : 'Collapse column';
    view.closeBtn.title = totalCols > 1 ? (zh ? '移除此列' : 'Remove column') : (zh ? '关闭侧栏' : 'Close sidebar');

    const activeFeed = FEEDS[col.active] || FEEDS.trending;
    view.colLabel.textContent = zh ? (activeFeed.titleZh || activeFeed.zh) : (activeFeed.titleEn || activeFeed.en);
    view.openLink.href = activeFeed.buildUrl(colChain);
    view.openLink.title = zh ? '在新标签页打开原页' : 'Open native page';

    if (!showChainBtn) {
      view.chainMenuOpen = false;
      view.chainMenu.hidden = true;
      view.chainBtn.setAttribute('aria-expanded', 'false');
    } else {
      const isPinned = rawChainFilter !== 'auto';
      view.chainBtn.dataset.pinned = String(isPinned);
      view.chainBtn.dataset.chain = colChain;
      view.chainBtn.dataset.chainFilter = rawChainFilter;
      view.chainBtn.setAttribute('aria-expanded', String(Boolean(view.chainMenuOpen)));
      if (rawChainFilter === 'auto') {
        const badge = BASEDBOT_CHAIN_LABELS[colChain]?.badge || colChain.toUpperCase();
        view.chainBtn._lbl.textContent = (zh ? '随·' : 'Auto·') + badge;
      } else if (rawChainFilter === 'all') {
        view.chainBtn._lbl.textContent = zh ? '全链' : 'All';
      } else {
        const badge = BASEDBOT_CHAIN_LABELS[rawChainFilter]?.badge || rawChainFilter.toUpperCase();
        view.chainBtn._lbl.textContent = badge;
      }

      const menuSig = JSON.stringify([rawChainFilter, col.active, colChain, zh]);
      if (view.chainMenuSig !== menuSig) {
        view.chainMenuSig = menuSig;
        view.chainMenu.replaceChildren();
        const supportsAll = col.active !== 'trending';
        const menuKeys = ['auto', ...(supportsAll ? ['all'] : []), ...BASEDBOT_SUPPORTED_CHAINS];
        for (const optKey of menuKeys) {
          const optBtn = document.createElement('button');
          optBtn.type = 'button';
          optBtn.className = 'xxbb-sb-chain-opt';
          optBtn.dataset.xxbbChainOpt = optKey;
          optBtn.setAttribute('role', 'menuitemradio');
          optBtn.setAttribute('aria-pressed', String(rawChainFilter === optKey));
          const lblInfo = BASEDBOT_CHAIN_LABELS[optKey] || { zh: optKey.toUpperCase(), en: optKey.toUpperCase() };
          const nameSpan = document.createElement('span');
          nameSpan.textContent = zh ? lblInfo.zh : lblInfo.en;
          const unitEm = document.createElement('em');
          if (optKey === 'auto') {
            const pageNorm = normalizeBasedbotChainKey(activeChain || 'solana') || 'solana';
            unitEm.textContent = BASEDBOT_CHAIN_LABELS[pageNorm]?.badge || pageNorm.toUpperCase();
          } else if (optKey === 'all') {
            unitEm.textContent = zh ? '多链' : 'Multi';
          } else {
            unitEm.textContent = unitForBasedbotChain(optKey) || '';
          }
          optBtn.append(nameSpan, unitEm);
          optBtn.addEventListener('click', e => {
            e.stopPropagation();
            applyColChainSwitch(view, col.id, optKey);
          });
          view.chainMenu.append(optBtn);
        }
      }
      view.chainMenu.hidden = !view.chainMenuOpen;
    }

    const tabCount = Math.max(1, col.tabs.filter(k => Boolean(FEEDS[k])).length);
    view.tabsWrap.style.setProperty('--xxbb-tab-cols', String(tabCount));
    const tabSig = JSON.stringify([col.tabs, col.active, zh]);
    if (view.tabSig !== tabSig) {
      view.tabSig = tabSig;
      view.tabsWrap.replaceChildren();
      for (const key of col.tabs) {
        const f = FEEDS[key];
        if (!f) continue;
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.xxbbSbKey = key;
        b.textContent = zh ? f.zh : f.en;
        b.setAttribute('aria-pressed', String(key === col.active));
        b.addEventListener('click', () => {
          view.chainMenuOpen = false;
          view.chainMenu.hidden = true;
          if (key !== 'track') view.trDrawerOpen = false;
          mutateCol(col.id, c => {
            if (c.active !== key || key === 'recent' || key === 'trending') {
              c.tokSort = nativeDefaultTokSort(key);
            }
            c.active = key;
          });
          const colsNow = getCols();
          const updated = colsNow.find(c => c.id === col.id);
          if (updated) {
            view.lastSig = '';
            view.streamScope = '';
            view.lastFilterSig = '';
            view.rowMap?.clear();
            paintColumnView(view, updated, colsNow.length);
            triggerColFeedLoad(updated, false);
          }
        });
        view.tabsWrap.append(b);
      }
    }

    view.configBox.hidden = collapsed || !col.cfg;
    if (!view.configBox.hidden) {
      const cfgSig = JSON.stringify([col.tabs, width, zh]);
      if (view.cfgSig !== cfgSig) {
        view.cfgSig = cfgSig;
        view.configBox.replaceChildren();
        const titleRow = document.createElement('div');
        titleRow.className = 'xxbb-sb-cfg-title';
        titleRow.textContent = zh ? '勾选本栏显示内容：' : 'Show feeds in this column:';
        const checks = document.createElement('div');
        checks.className = 'xxbb-sb-cfg-checks';
        for (const fKey of FEED_ORDER) {
          const f = FEEDS[fKey];
          const checked = col.tabs.includes(fKey);
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'xxbb-sb-cfg-chip';
          chip.setAttribute('role', 'checkbox');
          chip.setAttribute('aria-checked', String(checked));
          const checkBox = document.createElement('span');
          checkBox.className = 'xxbb-sb-cfg-check';
          checkBox.setAttribute('aria-hidden', 'true');
          const labelSpan = document.createElement('span');
          labelSpan.textContent = zh ? f.zh : f.en;
          chip.append(checkBox, labelSpan);
          chip.addEventListener('click', () => {
            mutateCol(col.id, c => {
              const prevActive = c.active;
              if (c.tabs.includes(fKey)) {
                if (c.tabs.length <= 1) return;
                c.tabs = c.tabs.filter(x => x !== fKey);
                if (!c.tabs.includes(c.active)) c.active = c.tabs[0];
              } else {
                c.tabs.push(fKey);
                c.active = fKey;
              }
              if (c.active !== prevActive || c.active === 'recent' || c.active === 'trending') {
                c.tokSort = nativeDefaultTokSort(c.active);
              }
            });
          });
          checks.append(chip);
        }

        const widthRow = document.createElement('div');
        widthRow.className = 'xxbb-sb-cfg-widths';
        const wLabel = document.createElement('span');
        wLabel.textContent = zh ? '列宽：' : 'Width:';
        const widthSeg = document.createElement('div');
        widthSeg.className = 'xxbb-sb-cfg-seg';
        for (const [w, label] of [[240, zh ? '窄' : 'S'], [288, zh ? '标准' : 'M'], [360, zh ? '宽' : 'L']]) {
          const wb = document.createElement('button');
          wb.type = 'button';
          wb.className = 'xxbb-sb-cfg-w';
          wb.textContent = label;
          wb.setAttribute('aria-pressed', String(width === w));
          wb.addEventListener('click', () => mutateCol(col.id, c => { c.width = w; }));
          widthSeg.append(wb);
        }
        const pxBadge = document.createElement('span');
        pxBadge.className = 'xxbb-sb-cfg-px';
        pxBadge.textContent = width + 'px';
        const doneBtn = document.createElement('button');
        doneBtn.type = 'button';
        doneBtn.className = 'xxbb-sb-cfg-done';
        doneBtn.textContent = zh ? '完成' : 'Done';
        doneBtn.addEventListener('click', () => mutateCol(col.id, c => { c.cfg = false; }));
        widthRow.append(wLabel, widthSeg, pxBadge, doneBtn);
        view.configBox.append(titleRow, checks, widthRow);
      }
    }

    const isTrackActive = !collapsed && col.active === 'track';
    if (!isTrackActive && view.trDrawerOpen) view.trDrawerOpen = false;
    const showTrDrawer = Boolean(isTrackActive && view.trDrawerOpen);
    view.trToggleBtn.hidden = !isTrackActive;
    view.trbar.hidden = !showTrDrawer;
    if (isTrackActive) {
      paintTrackFilterBar(view, col, zh);
      const tf = cleanColTrFilter(col.trFilter);
      view.trToggleBtn._lbl.textContent = zh ? '筛选' : 'Filter';
      view.trToggleBtn.setAttribute('aria-expanded', String(showTrDrawer));
      view.trToggleBtn.dataset.filtered = String(isTrackFilterActive(tf));
    } else {
      view.trToggleBtn.setAttribute('aria-expanded', 'false');
      view.trToggleBtn.dataset.filtered = 'false';
    }

    view.sortbar.hidden = collapsed || !TOKEN_FEED_SET.has(col.active);
    if (!view.sortbar.hidden) paintTokenSortBar(view, col, zh);

    view.xbar.hidden = collapsed || col.active !== 'twitter';
    view.body.hidden = collapsed;
    if (!view.xbar.hidden) {
      const curSub = col.xSub === 'mine' ? 'mine' : (col.xSub === 'rec' ? 'rec' : 'all');
      const xSig = JSON.stringify([curSub, zh]);
      if (view.xSig !== xSig) {
        view.xSig = xSig;
        view.xbar.replaceChildren();
        for (const [subKey, label] of [['all', zh ? '全部' : 'All'], ['rec', zh ? '精选' : 'Featured'], ['mine', zh ? '关注' : 'Following']]) {
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.xxbbXsub = subKey;
          b.textContent = label;
          b.setAttribute('aria-pressed', String(curSub === subKey));
          b.addEventListener('click', e => {
            e.stopPropagation();
            mutateCol(col.id, c => { c.xSub = subKey; });
            const updated = getCols().find(c => c.id === col.id);
            if (updated) {
              paintColumnView(view, updated, getCols().length);
              triggerColFeedLoad(updated, false);
            }
          });
          view.xbar.append(b);
        }
        const stat = document.createElement('span');
        stat.className = 'xxbb-sb-xbar-stat';
        const dot = document.createElement('i');
        dot.setAttribute('aria-hidden', 'true');
        const txtSpan = document.createElement('span');
        stat.append(dot, txtSpan);
        view.xbarStat = stat;
        const manage = document.createElement('a');
        manage.href = FEEDS.twitter.buildUrl();
        manage.target = '_blank';
        manage.rel = 'noopener noreferrer';
        manage.textContent = zh ? '查看原页 ↗' : 'Open ↗';
        view.xbar.append(stat, manage);
      }
      const xCount = getCache('all', fk)?.length || 0;
      const statSpan = view.xbarStat?.querySelector('span');
      if (statSpan) statSpan.textContent = xCount > 0 ? (zh ? xCount + ' 条' : String(xCount)) : (zh ? '实时' : 'Live');
      if (view.xbarStat) view.xbarStat.dataset.live = xCount > 0 ? 'true' : 'false';
    }

    if (!collapsed) {
      const cached = getColDisplayCache(col);
      if (cached && cached.length) {
        renderItemsIntoView(view, col, cached);
      } else {
        const unauth = isBasedbotUnauthenticated(typeof document !== 'undefined' ? document : null);
        const hasFollowedMine = fk === 'twitter_mine'
          ? (readBasedbotTrackedWallets().addresses.length > 0 || readBasedbotFollowedXHandles().handles.length > 0)
          : false;
        const defaultEmpty = (fk === 'twitter_mine' && !hasFollowedMine)
          ? (zh ? '暂无已关注的推特动态' : 'No followed X posts')
          : ((fk !== 'trending' && fk !== 'recent' && fk !== 'twitter' && unauth)
            ? (zh ? '请先点击页面右上角「连接」登录钱包以加载实时数据' : 'Connect wallet ("连接" / Connect) to load feed')
            : (zh ? ('正在读取 BasedBot ' + activeFeed.zh + '…') : ('Loading BasedBot ' + activeFeed.en + '…')));
        renderItemsIntoView(view, col, [], feedEmptyMsg.get(scopeKey) || defaultEmpty);
      }
    }
  }

  function syncViewsForScope(feedKey, colChain, items, emptyMsg = '', newKeys = []) {
    const base = feedBaseKey(feedKey);
    const scopeKey = scopeIdFor(colChain, feedKey);
    for (const col of getCols()) {
      if (col.collapsed) continue;
      const cfk = feedKeyForCol(col);
      if (cfk !== feedKey) continue;
      const cch = resolveColEffectiveChain(col);
      const exactMatch = scopeIdFor(cch, cfk) === scopeKey;
      const autoAllMatch = colChain === 'all' && base !== 'trending' && cleanColChainFilter(col.chainFilter) === 'auto';
      if (!exactMatch && !autoAllMatch) continue;
      const view = colViews.get(col.id);
      if (view) {
        const scopedItems = (cch !== 'all' && colChain === 'all') ? filterItemsByBasedbotChain(items, cch) : items;
        const renderList = (scopedItems.length || !autoAllMatch) ? scopedItems : items;
        renderItemsIntoView(view, col, renderList, emptyMsg, newKeys);
        if (loadingFeeds.has(scopeKey) || loadingFeeds.has(scopeIdFor(cch, cfk))) view.aside.dataset.xxbbSbLoading = 'true';
        else view.aside.removeAttribute('data-xxbb-sb-loading');
      }
    }
  }

  function loadMoreFeed(view, col) {
    if (!col) return;
    const fk = feedKeyForCol(col);
    const base = feedBaseKey(fk);
    if (base !== 'track' && base !== 'twitter') return;
    const colChain = base === 'twitter' ? 'all' : resolveColEffectiveChain(col);
    const scopeKey = scopeIdFor(colChain, fk);
    const st = getLoadMoreState(scopeKey);
    const now = Date.now();
    if (st.loading || st.ended || now - (st.lastTriggerAt || 0) < 900) return;

    if (base === 'twitter') {
      if (!st.cursor) { st.ended = true; return; }
      st.loading = true;
      st.lastTriggerAt = now;
      fetchBasedbotTwitterApi(col.xSub || 'all', st.cursor).then(res => {
        st.loading = false;
        if (!res.ok || !res.items.length) { st.ended = true; return; }
        st.cursor = res.nextCursor || '';
        if (!st.cursor) st.ended = true;
        const prev = getCache('all', fk) || [];
        const { items: merged } = mergeStreamItems(prev, res.items, cacheCapForFeed(fk), { appendOlder: true });
        saveCache('all', fk, merged);
        if (isDomConnected(dock)) syncViewsForScope(fk, 'all', merged);
      }).catch(() => { st.loading = false; });
      return;
    }

    const prev = getCache(colChain, fk) || getCache('all', fk) || [];
    const lastTs = prev.length ? (prev[prev.length - 1].tsMs || 0) : 0;
    const beforeStr = lastTs ? new Date(lastTs).toISOString() : '';
    if (!beforeStr) { st.ended = true; return; }
    st.loading = true;
    st.lastTriggerAt = now;
    fetchBasedbotTrackApi(colChain, beforeStr).then(res => {
      st.loading = false;
      if (!res.ok || !res.items.length) { st.ended = true; return; }
      const { items: merged } = mergeStreamItems(prev, res.items, cacheCapForFeed(fk), { appendOlder: true, chain: colChain });
      if (merged.length <= prev.length) st.ended = true;
      saveCache(colChain, fk, merged);
      if (isDomConnected(dock)) syncViewsForScope(fk, colChain, merged);
    }).catch(() => { st.loading = false; });
  }

  function loadMoreTrending(view, col) {
    if (!col || col.active !== 'trending') return;
    const colChain = resolveColEffectiveChain(col);
    const fk = feedKeyForCol(col);
    const scopeKey = scopeIdFor(colChain, fk);
    const st = getLoadMoreState(scopeKey);
    const now = Date.now();
    if (st.loading || st.ended || now - (st.lastTriggerAt || 0) < 900) return;
    st.loading = true;
    st.lastTriggerAt = now;
    const nextPage = (st.page || 1) + 1;
    fetchBasedbotTrendingApi(colChain, col?.tokSort?.period || '24h', nextPage).then(res => {
      st.loading = false;
      if (!res.ok || !res.items.length) {
        st.ended = true;
        return;
      }
      st.page = nextPage;
      const prev = getCache(colChain, fk) || [];
      const { items: merged } = mergeStreamItems(prev, res.items, cacheCapForFeed(fk), { appendOlder: true, chain: colChain });
      if (merged.length <= prev.length || res.items.length < 10) st.ended = true;
      saveCache(colChain, fk, merged);
      if (isDomConnected(dock)) syncViewsForScope(fk, colChain, merged);
    }).catch(() => {
      st.loading = false;
    });
  }

  function mergeFavItems(nativeFav, domFav) {
    const byKey = new Map();
    for (const it of [...(Array.isArray(nativeFav) ? nativeFav : []), ...(Array.isArray(domFav) ? domFav : [])]) {
      if (!it || typeof it !== 'object') continue;
      const k = String(it.id || it.href || '').toLowerCase();
      if (!k) continue;
      const prev = byKey.get(k);
      if (!prev) {
        byKey.set(k, enrichTokenItem(it));
      } else {
        byKey.set(k, enrichTokenItem(mergeTokenRecordFields(prev, it)));
      }
    }
    return [...byKey.values()];
  }

  async function triggerColFeedLoad(colOrKey, force = false, explicitChain = '') {
    const col = typeof colOrKey === 'object' ? colOrKey : null;
    const fk = col ? feedKeyForCol(col) : String(colOrKey || 'trending');
    const base = feedBaseKey(fk);
    const colChain = col ? resolveColEffectiveChain(col) : (explicitChain || activeChain || 'solana');
    const scopeKey = scopeIdFor(colChain, fk);
    const tf = normalizeTokSortSpec(col?.tokSort).period;
    const zh = isZh();
    if (force) loadMoreState.delete(scopeKey);
    lastApiPollAt.set(scopeKey, Date.now());

    if (base === 'recent') {
      const rec = readBasedbotRecent(colChain);
      if (rec.length) {
        feedEmptyMsg.delete(scopeKey);
        saveCache(colChain, fk, rec);
        syncViewsForScope(fk, colChain, rec);
        lastEnrichAt.set(scopeKey + ':' + tf, Date.now());
        enrichTokensPostApi(rec, tf).then(enriched => {
          saveCache(colChain, fk, enriched);
          if (isDomConnected(dock)) syncViewsForScope(fk, colChain, enriched);
        }).catch(() => {});
      } else {
        const allRec = colChain !== 'all' ? readBasedbotRecent('all') : [];
        if (allRec.length && col && cleanColChainFilter(col.chainFilter) === 'auto') {
          saveCache('all', fk, allRec);
          syncViewsForScope(fk, 'all', allRec);
          lastEnrichAt.set(scopeIdFor('all', fk) + ':' + tf, Date.now());
          enrichTokensPostApi(allRec, tf).then(enriched => {
            saveCache('all', fk, enriched);
            if (isDomConnected(dock)) syncViewsForScope(fk, 'all', enriched);
          }).catch(() => {});
        } else {
          const msg = zh ? '暂无最近浏览代币' : 'No recently viewed tokens yet';
          feedEmptyMsg.set(scopeKey, msg);
          syncViewsForScope(fk, colChain, [], msg);
        }
      }
      return;
    }

    if (base === 'trending') {
      const apiKey = scopeKey + ':' + tf;
      if (apiInFlight.has(apiKey) && !force) return;
      loadingFeeds.add(scopeKey);
      const p = fetchBasedbotTrendingApi(colChain, tf, 1).then(res => {
        loadingFeeds.delete(scopeKey);
        const cur = col ? getCols().find(c => c.id === col.id) : null;
        if (cur && normalizeTokSortSpec(cur.tokSort).period !== tf) {
          if (res.ok && res.items.length) mergeParsedIntoTokenMeta(res.items, { includePct: true });
          return;
        }
        if (res.ok && res.items.length) {
          feedEmptyMsg.delete(scopeKey);
          saveCache(colChain, fk, res.items);
          if (isDomConnected(dock)) syncViewsForScope(fk, colChain, res.items);
          return;
        }
        const domItems = readBasedbotTrendingDom(typeof document !== 'undefined' ? document : null, colChain);
        if (domItems.length) {
          feedEmptyMsg.delete(scopeKey);
          saveCache(colChain, fk, domItems);
          if (isDomConnected(dock)) syncViewsForScope(fk, colChain, domItems);
          return;
        }
        const cached = getCache(colChain, fk);
        if (!cached?.length) {
          const msg = zh ? '当前链暂无热门代币' : 'No trending tokens returned';
          feedEmptyMsg.set(scopeKey, msg);
          if (isDomConnected(dock)) syncViewsForScope(fk, colChain, [], msg);
        }
      }).finally(() => {
        apiInFlight.delete(apiKey);
      });
      apiInFlight.set(apiKey, p);
      return;
    }

    if (base === 'monitor') {
      const apiKey = 'mon:' + scopeKey;
      if (apiInFlight.has(apiKey)) {
        if (force) apiPendingRerun.add(apiKey);
        return;
      }
      loadingFeeds.add(scopeKey);
      const p = fetchBasedbotMonitorApi(colChain).then(res => {
        loadingFeeds.delete(scopeKey);
        if (res.ok && res.items.length) {
          feedEmptyMsg.delete(scopeKey);
          const saveChain = res.allItems?.length ? 'all' : colChain;
          saveCache(saveChain, fk, res.items);
          if (isDomConnected(dock)) syncViewsForScope(fk, saveChain, res.items);
          enrichTokensPostApi(res.items, tf).then(enriched => {
            saveCache(saveChain, fk, enriched);
            if (isDomConnected(dock)) syncViewsForScope(fk, saveChain, enriched);
          }).catch(() => {});
          return;
        }
        const domItems = readBasedbotMonitorDom(typeof document !== 'undefined' ? document : null, colChain);
        if (domItems.length) {
          feedEmptyMsg.delete(scopeKey);
          saveCache(colChain, fk, domItems);
          if (isDomConnected(dock)) syncViewsForScope(fk, colChain, domItems);
          enrichTokensPostApi(domItems, tf).then(enriched => {
            saveCache(colChain, fk, enriched);
            if (isDomConnected(dock)) syncViewsForScope(fk, colChain, enriched);
          }).catch(() => {});
          return;
        }
        const cachedMon = getCache(colChain, fk) || (colChain !== 'all' ? getCache('all', fk) : null);
        if (cachedMon?.length) {
          const cacheChain = getCache(colChain, fk)?.length ? colChain : 'all';
          enrichTokensPostApi(cachedMon, tf).then(enriched => {
            saveCache(cacheChain, fk, enriched);
            if (isDomConnected(dock)) syncViewsForScope(fk, cacheChain, enriched);
          }).catch(() => {});
          return;
        }
        if (isDomConnected(dock)) {
          const hasWarm = Boolean(getCache(colChain, fk)?.length || (colChain !== 'all' && getCache('all', fk)?.length));
          if (!hasWarm) {
            const msg = !res.hasWallets
              ? (isBasedbotUnauthenticated(document) ? (zh ? '请先登录或切换至「热门」查看实时行情' : 'Connect wallet or switch to Hot') : (zh ? '暂未添加监控钱包' : 'No tracked wallets configured'))
              : (zh ? '监控列表暂无代币信号' : 'No monitor signals yet');
            if (feedEmptyMsg.get(scopeKey) !== msg) {
              feedEmptyMsg.set(scopeKey, msg);
              syncViewsForScope(fk, colChain, [], msg);
            }
          }
        }
      }).finally(() => {
        apiInFlight.delete(apiKey);
        if (apiPendingRerun.delete(apiKey) && isDomConnected(dock) && !(typeof document !== 'undefined' && document.hidden)) {
          triggerColFeedLoad(colOrKey, true, explicitChain);
        }
      });
      apiInFlight.set(apiKey, p);
      return;
    }

    if (base === 'track') {
      const apiKey = 'tr:' + scopeKey;
      if (apiInFlight.has(apiKey)) {
        if (force) apiPendingRerun.add(apiKey);
        return;
      }
      loadingFeeds.add(scopeKey);
      const p = fetchBasedbotTrackApi(colChain, '').then(res => {
        loadingFeeds.delete(scopeKey);
        if (res.ok && res.items.length) {
          feedEmptyMsg.delete(scopeKey);
          const saveChain = res.allItems?.length ? 'all' : colChain;
          const prev = getCache(saveChain, fk) || [];
          const { items: merged, newKeys } = mergeStreamItems(prev, res.items, cacheCapForFeed(fk), saveChain !== 'all' ? { chain: saveChain } : {});
          saveCache(saveChain, fk, merged);
          if (isDomConnected(dock)) syncViewsForScope(fk, saveChain, merged, '', newKeys);
          return;
        }
        const domItems = readBasedbotTrackDom(typeof document !== 'undefined' ? document : null, colChain);
        if (domItems.length) {
          feedEmptyMsg.delete(scopeKey);
          saveCache(colChain, fk, domItems);
          if (isDomConnected(dock)) syncViewsForScope(fk, colChain, domItems);
          return;
        }
        if (isDomConnected(dock)) {
          const hasWarm = Boolean(getCache(colChain, fk)?.length || (colChain !== 'all' && getCache('all', fk)?.length));
          if (!hasWarm) {
            const msg = !res.hasWallets
              ? (isBasedbotUnauthenticated(document) ? (zh ? '请点击右上角「连接」登录钱包以加载数据' : 'Click "Connect" wallet to load feed') : (zh ? '暂未配置追踪钱包' : 'No tracked wallets yet'))
              : (zh ? '暂无钱包追踪交易' : 'No wallet trades found');
            if (feedEmptyMsg.get(scopeKey) !== msg) {
              feedEmptyMsg.set(scopeKey, msg);
              syncViewsForScope(fk, colChain, [], msg);
            }
          }
        }
      }).finally(() => {
        apiInFlight.delete(apiKey);
        if (apiPendingRerun.delete(apiKey) && isDomConnected(dock) && !(typeof document !== 'undefined' && document.hidden)) {
          triggerColFeedLoad(colOrKey, true, explicitChain);
        }
      });
      apiInFlight.set(apiKey, p);
      return;
    }

    if (base === 'fav') {
      const nativeFav = readNativeBasedbotWatchlist();
      const domFav = readBasedbotFavDom(typeof document !== 'undefined' ? document : null, 'all');
      const combined = mergeFavItems(nativeFav, domFav);
      if (combined.length) {
        feedEmptyMsg.delete(scopeKey);
        saveCache('all', fk, combined);
        if (isDomConnected(dock)) syncViewsForScope(fk, 'all', combined);
        lastEnrichAt.set(scopeKey + ':' + tf, Date.now());
        enrichTokensPostApi(combined, tf).then(enriched => {
          saveCache('all', fk, enriched);
          if (isDomConnected(dock)) syncViewsForScope(fk, 'all', enriched);
        }).catch(() => {});
      } else if (isDomConnected(dock)) {
        const hasWarm = Boolean(getCache('all', fk)?.length || getCache(colChain, fk)?.length);
        if (!hasWarm) {
          const msg = zh ? '暂无自选代币（可在页面收藏按钮添加）' : 'Watchlist is empty';
          if (feedEmptyMsg.get(scopeKey) !== msg) {
            feedEmptyMsg.set(scopeKey, msg);
            syncViewsForScope(fk, colChain, [], msg);
          }
        }
      }
      return;
    }

    if (base === 'twitter') {
      const subKey = col?.xSub === 'mine' ? 'mine' : (col?.xSub === 'rec' ? 'rec' : 'all');
      const apiKey = 'tw:' + fk;
      if (apiInFlight.has(apiKey) && !force) return;
      const twScope = scopeIdFor('all', fk);
      loadingFeeds.add(twScope);
      const p = fetchBasedbotTwitterApi(subKey, '').then(res => {
        loadingFeeds.delete(twScope);
        if (res.ok && res.items.length) {
          feedEmptyMsg.delete(twScope);
          const st = getLoadMoreState(twScope);
          st.cursor = res.nextCursor || '';
          st.ended = !st.cursor;
          const prev = getCache('all', fk) || [];
          const { items: merged, newKeys } = mergeStreamItems(prev, res.items, cacheCapForFeed(fk), {});
          saveCache('all', fk, merged);
          if (isDomConnected(dock)) syncViewsForScope(fk, 'all', merged, '', newKeys);
          return;
        }
        if (subKey === 'mine') {
          const domTw = readBasedbotTwitterDom(typeof document !== 'undefined' ? document : null, 'twitter_mine');
          if (domTw.length) {
            feedEmptyMsg.delete(twScope);
            const prev = getCache('all', fk) || [];
            const { items: merged, newKeys } = mergeStreamItems(prev, domTw, cacheCapForFeed(fk), {});
            saveCache('all', fk, merged);
            if (isDomConnected(dock)) syncViewsForScope(fk, 'all', merged, '', newKeys);
            return;
          }
          if (res.confirmedEmpty) {
            clearCache('all', fk);
            const st = getLoadMoreState(twScope);
            st.cursor = '';
            st.ended = true;
          }
          if (isDomConnected(dock)) {
            const remaining = filterTwitterMineItems(getCache('all', fk) || []);
            if (!remaining.length) {
              clearCache('all', fk);
              const msg = zh ? '暂无已关注的推特动态' : 'No followed X posts';
              if (feedEmptyMsg.get(twScope) !== msg) {
                feedEmptyMsg.set(twScope, msg);
                syncViewsForScope(fk, 'all', [], msg);
              }
            } else {
              syncViewsForScope(fk, 'all', remaining);
            }
          }
          return;
        }
        if (isDomConnected(dock)) {
          const hasWarm = Boolean(getCache('all', fk)?.length);
          if (!hasWarm) {
            const msg = zh ? '暂无社媒动态' : 'No social feed items';
            if (feedEmptyMsg.get(twScope) !== msg) {
              feedEmptyMsg.set(twScope, msg);
              syncViewsForScope(fk, 'all', [], msg);
            }
          }
        }
      }).finally(() => apiInFlight.delete(apiKey));
      apiInFlight.set(apiKey, p);
      return;
    }
  }

  function syncDomHeaderMetaIfChanged(doc) {
    const liveHeaderTok = readCurrentBasedbotTokenDomMeta(doc);
    if (!liveHeaderTok) return false;
    const hKey = String(liveHeaderTok.id || (liveHeaderTok.chain + ':' + liveHeaderTok.addr)).toLowerCase();
    const prevDom = lastDomHeaderByKey.get(hKey);
    const existingMeta = getTokenMetaFor(liveHeaderTok);
    const hasExistingMc = Boolean(existingMeta?.mc);
    const hasExistingPct = Boolean(existingMeta?.pct24h || existingMeta?.pct1h || existingMeta?.pct5m);
    if (!prevDom) {
      lastDomHeaderByKey.set(hKey, {
        mc: liveHeaderTok.mc || '',
        pct5m: liveHeaderTok.pct5m || '',
        pct1h: liveHeaderTok.pct1h || '',
        pct24h: liveHeaderTok.pct24h || ''
      });
      const fillTok = {
        ...liveHeaderTok,
        mc: !hasExistingMc ? liveHeaderTok.mc : '',
        mcAt: (!hasExistingMc && liveHeaderTok.mc) ? liveHeaderTok.mcAt : 0,
        pct5m: !hasExistingPct ? liveHeaderTok.pct5m : '',
        pct1h: !hasExistingPct ? liveHeaderTok.pct1h : '',
        pct24h: !hasExistingPct ? liveHeaderTok.pct24h : '',
        pct: !hasExistingPct ? liveHeaderTok.pct : '',
        pctAt: (!hasExistingPct && (liveHeaderTok.pct5m || liveHeaderTok.pct1h || liveHeaderTok.pct24h)) ? liveHeaderTok.pctAt : 0
      };
      if (!fillTok.mc && !fillTok.pct5m && !fillTok.pct1h && !fillTok.pct24h) return false;
      mergeParsedIntoTokenMeta([fillTok], { includePct: true });
      return true;
    }
    const mcChanged = Boolean(liveHeaderTok.mc && liveHeaderTok.mc !== prevDom.mc);
    const p5Changed = Boolean(liveHeaderTok.pct5m && liveHeaderTok.pct5m !== prevDom.pct5m);
    const p1Changed = Boolean(liveHeaderTok.pct1h && liveHeaderTok.pct1h !== prevDom.pct1h);
    const p24Changed = Boolean(liveHeaderTok.pct24h && liveHeaderTok.pct24h !== prevDom.pct24h);
    if (!mcChanged && !p5Changed && !p1Changed && !p24Changed) return false;
    lastDomHeaderByKey.set(hKey, {
      mc: liveHeaderTok.mc || prevDom.mc || '',
      pct5m: liveHeaderTok.pct5m || prevDom.pct5m || '',
      pct1h: liveHeaderTok.pct1h || prevDom.pct1h || '',
      pct24h: liveHeaderTok.pct24h || prevDom.pct24h || ''
    });
    const deltaTok = {
      ...liveHeaderTok,
      mc: mcChanged ? liveHeaderTok.mc : '',
      mcAt: mcChanged ? liveHeaderTok.mcAt : 0,
      pct5m: p5Changed ? liveHeaderTok.pct5m : '',
      pct1h: p1Changed ? liveHeaderTok.pct1h : '',
      pct24h: p24Changed ? liveHeaderTok.pct24h : '',
      pct: p24Changed ? liveHeaderTok.pct : '',
      pctAt: (p5Changed || p1Changed || p24Changed) ? liveHeaderTok.pctAt : 0
    };
    mergeParsedIntoTokenMeta([deltaTok], { includePct: true });
    return true;
  }

  function syncFromLiveMainDom() {
    if (typeof document === 'undefined' || document.hidden || !isDomConnected(dock)) return false;
    const doc = document;
    let changed = false;

    if (syncDomHeaderMetaIfChanged(doc)) {
      refreshAllOpenTokenViews();
      changed = true;
    }

    const cols = getCols();
    const hasOpenFav = cols.some(c => !c.collapsed && feedBaseKey(feedKeyForCol(c)) === 'fav');
    if (hasOpenFav) {
      const domFav = readBasedbotFavDom(doc, 'all');
      if (domFav.length) {
        const combined = mergeFavItems(readNativeBasedbotWatchlist(), domFav);
        if (combined.length) {
          saveCache('all', 'fav', combined, { immediate: false });
          syncViewsForScope('fav', 'all', combined);
          changed = true;
        }
      }
    }

    for (const col of cols) {
      if (col.collapsed) continue;
      const fk = feedKeyForCol(col);
      const base = feedBaseKey(fk);
      if (base === 'recent' || base === 'fav') continue;
      const colChain = resolveColEffectiveChain(col);
      const scopeKey = scopeIdFor(colChain, fk);
      if (base !== 'track' && base !== 'twitter' && (lastApiPollAt.get(scopeKey) || 0) > 0 && getCache(colChain, fk)?.length) {
        continue;
      }
      const domItems = FEEDS[base]?.read?.(doc, colChain, fk) || [];
      if (domItems.length) {
        if (base === 'track' || base === 'twitter') {
          const prev = getCache(colChain, fk) || [];
          const { items: merged, newKeys } = mergeStreamItems(prev, domItems, cacheCapForFeed(fk), colChain !== 'all' ? { chain: colChain } : {});
          saveCache(colChain, fk, merged, { immediate: false });
          syncViewsForScope(fk, colChain, merged, '', newKeys);
        } else {
          saveCache(colChain, fk, domItems, { immediate: false });
          syncViewsForScope(fk, colChain, domItems);
        }
        changed = true;
      }
    }
    return changed;
  }

  function scheduleLiveMainDomSync() {
    if (liveMainSyncTimer || typeof setTimeout !== 'function') return;
    liveMainSyncTimer = setTimeout(() => {
      liveMainSyncTimer = 0;
      syncFromLiveMainDom();
    }, 24);
    if (typeof liveMainSyncTimer?.unref === 'function') liveMainSyncTimer.unref();
  }

  function pollAll() {
    if (typeof document === 'undefined' || document.hidden || !isDomConnected(dock)) return;
    const doc = document;
    const now = Date.now();
    syncBasedbotFeederFrames(getCols());

    if (syncDomHeaderMetaIfChanged(doc)) {
      refreshAllOpenTokenViews();
    }

    for (const col of getCols()) {
      if (col.collapsed) continue;
      const fk = feedKeyForCol(col);
      const base = feedBaseKey(fk);
      const colChain = resolveColEffectiveChain(col);
      const scopeKey = scopeIdFor(colChain, fk);
      if (base === 'recent' || base === 'fav') {
        const tf = normalizeTokSortSpec(col?.tokSort).period;
        const items = base === 'recent'
          ? readBasedbotRecent(colChain)
          : mergeFavItems(readNativeBasedbotWatchlist(), readBasedbotFavDom(doc, 'all'));
        const cacheChain = base === 'fav' ? 'all' : colChain;
        if (items.length) {
          saveCache(cacheChain, fk, items);
          syncViewsForScope(fk, cacheChain, items);
          const enrichKey = scopeKey + ':' + tf;
          const needsRefresh = items.some(it => resolveTokenDisplayPct(it, tf).missing || !isTokenMetaFresh(it, now));
          if (needsRefresh && (now - (lastEnrichAt.get(enrichKey) || 0) >= 15000)) {
            lastEnrichAt.set(enrichKey, now);
            enrichTokensPostApi(items, tf).then(enriched => {
              saveCache(cacheChain, fk, enriched);
              if (isDomConnected(dock)) syncViewsForScope(fk, cacheChain, enriched);
            }).catch(() => {});
          }
        }
      } else {
        const lastAt = lastApiPollAt.get(scopeKey) || 0;
        const preserveApiRows = base !== 'track' && base !== 'twitter' && lastAt > 0 && Boolean(getCache(colChain, fk)?.length);
        let domItems = preserveApiRows ? [] : (FEEDS[base]?.read?.(doc, colChain, fk) || []);
        if (!domItems.length && !preserveApiRows) {
          const frameKey = base + ':' + (colChain || 'all');
          const f = framesByUrl.get(frameKey);
          try {
            if (f?.contentDocument) domItems = FEEDS[base]?.read?.(f.contentDocument, colChain, fk) || [];
          } catch {}
        }
        if (domItems.length) {
          if (base === 'track' || base === 'twitter') {
            const prev = getCache(colChain, fk) || [];
            const { items: merged, newKeys } = mergeStreamItems(prev, domItems, cacheCapForFeed(fk), colChain !== 'all' ? { chain: colChain } : {});
            saveCache(colChain, fk, merged, { immediate: false });
            syncViewsForScope(fk, colChain, merged, '', newKeys);
          } else {
            saveCache(colChain, fk, domItems, { immediate: false });
            syncViewsForScope(fk, colChain, domItems);
          }
        }
        const pollInterval = base === 'track' ? 2500 : (base === 'monitor' ? 3000 : (base === 'twitter' ? 4000 : 5000));
        if (now - lastAt >= pollInterval) {
          triggerColFeedLoad(col, false);
        }
      }
    }
  }

  function stopAgeTimer() {
    if (ageClock) { clearInterval(ageClock); ageClock = 0; }
  }
  function startAgeTimer() {
    if (ageClock || typeof setInterval !== 'function') return;
    ageClock = setInterval(() => {
      if (typeof document === 'undefined' || document.hidden || !isDomConnected(dock)) return;
      refreshVisibleAges();
    }, AGE_REFRESH_MS);
    if (typeof ageClock?.unref === 'function') ageClock.unref();
  }
  function stopTimer() {
    clearInterval(clock);
    clock = 0;
    pollRate = 0;
    stopAgeTimer();
  }
  function setTimer(ms) {
    startAgeTimer();
    if (clock && pollRate === ms) return;
    clearInterval(clock);
    clock = setInterval(pollAll, ms);
    pollRate = ms;
    if (typeof clock?.unref === 'function') clock.unref();
  }

  function isBasedbotDockableRoute(pathname = typeof location !== 'undefined' ? location.pathname : '') {
    const raw = String(pathname || '').trim().toLowerCase();
    if (!raw || raw === '/') return true;
    const clean = raw.replace(/\/+$/, '') || '/';
    if (clean === '/') return true;
    return /^\/(?:token|base|pulse|trackers|trenches|discover)(?:\/|$)/i.test(clean);
  }

  // Dock Target (#120): horizontal flex-row on /token/ or grid host on list/tracker routes (/base, /pulse, /trackers)
  function findDockHost(doc = typeof document !== 'undefined' ? document : null) {
    if (!doc) return null;
    const rawPath = (doc.location?.pathname ?? (typeof location !== 'undefined' ? location.pathname : '')) || '';
    if (typeof document !== 'undefined' && doc === document && typeof location !== 'undefined' && !isBasedbotDockableRoute(location.pathname)) {
      return null;
    }
    const cleanPath = String(rawPath || '').trim().toLowerCase().replace(/\/+$/, '') || '/';
    const isTokenRoute = /^\/token(?:\/|$)/i.test(cleanPath);
    const isTrackersRoute = /^\/trackers(?:\/|$)/i.test(cleanPath);
    const isListRoute = !isTokenRoute && (cleanPath === '/' || /^\/(?:base|pulse|trackers|trenches|discover)(?:\/|$)/i.test(cleanPath));

    const findFlexRowWorkspace = () => {
      try {
        const exact = doc.querySelector?.('div.flex.flex-col.md\\:flex-row.md\\:flex-1');
        if (exact && !isExcludedChromeEl(exact, true)) return exact;
      } catch {}
      for (const el of doc.querySelectorAll?.('div.flex.flex-col') || []) {
        if (isExcludedChromeEl(el, true)) continue;
        const cls = String(el.className || '');
        if (/\bmd:flex-row\b/.test(cls) && /\bmd:flex-1\b/.test(cls)) return el;
      }
      return null;
    };

    if (!isListRoute) {
      const tokenHost = findFlexRowWorkspace();
      if (tokenHost) return tokenHost;
    }

    const grid = doc.querySelector?.('div.relative.grid.flex-1.min-h-0');
    if (grid && !isExcludedChromeEl(grid, true)) {
      if (!isListRoute) {
        for (const ch of grid.children || []) {
          const cls = String(ch.className || '');
          if (/\bflex\b/.test(cls) && /\b(?:md:|lg:)?flex-row\b/.test(cls)) return ch;
        }
      }
      const gridText = String(grid.textContent || '').slice(0, 400);
      const explicitListOrTrackerRoute = /^\/(?:base|pulse|trackers|trenches|discover)(?:\/|$)/i.test(cleanPath);
      const looksNonWorkspace = !explicitListOrTrackerRoute && Boolean(
        grid.querySelector?.('[data-testid*="portfolio"], [data-testid*="settings"], [data-testid*="rewards"], [data-testid*="referral"]')
        || /\b(?:portfolio|total balance|net worth|unrealized pnl|referral|settings|leaderboard)\b/i.test(gridText)
      );
      const hasWorkspaceSignal = Boolean(
        grid.querySelector?.('[class*="chart-pane"], [data-xxbb-chart-wrap], iframe[id^="tradingview_"], iframe[title="Financial Chart"], a[href*="/token/"], [data-testid*="discover"], [data-testid*="pulse"], [data-testid*="trenches"], [data-testid*="trackers"]')
        || /\b(?:discover|pulse|trenches|trackers?|wallet\s*tracker|x\s*tracker)\b|发现|战壕|追踪器|钱包追踪|X\s*追踪|关注列表/i.test(gridText)
        || (explicitListOrTrackerRoute && (grid.children?.length || 0) > 0)
      );
      if (hasWorkspaceSignal && !looksNonWorkspace) return grid;
    }

    if (isListRoute && !isTrackersRoute) {
      const fallbackHost = findFlexRowWorkspace();
      if (fallbackHost) return fallbackHost;
    }
    return null;
  }

  let dockedHostEl = null;

  function clearDockHostMarkers() {
    if (dockedHostEl) {
      dockedHostEl.removeAttribute?.('data-xxbb-grid-host');
      dockedHostEl.removeAttribute?.('data-xxbb-row-host');
      dockedHostEl = null;
    }
    if (typeof document !== 'undefined' && document.querySelectorAll) {
      for (const el of document.querySelectorAll('[data-xxbb-grid-host], [data-xxbb-row-host]') || []) {
        el.removeAttribute?.('data-xxbb-grid-host');
        el.removeAttribute?.('data-xxbb-row-host');
      }
    }
  }

  function ensureDock() {
    if (!isBasedbotDockableRoute()) return false;
    const host = findDockHost();
    if (!host) return false;
    const w = host.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1200) || 1200;
    if (w > 0 && w < 720) return false;
    if (dockedHostEl && dockedHostEl !== host) clearDockHostMarkers();
    const hostCls = String(host.className || '');
    const isGridHost = /\bgrid\b/.test(hostCls) && !/\b(?:md:|lg:)?flex-row\b/.test(hostCls);
    host.setAttribute?.(isGridHost ? 'data-xxbb-grid-host' : 'data-xxbb-row-host', 'true');
    host.removeAttribute?.(isGridHost ? 'data-xxbb-row-host' : 'data-xxbb-grid-host');
    dockedHostEl = host;

    for (const n of document.querySelectorAll?.('[data-xxbb-sb-dock]') || []) {
      if (n !== dock) n.remove();
    }
    if (!dock) {
      dock = document.createElement('div');
      dock.setAttribute('data-xxbb-sb-dock', '');
      dock.setAttribute('data-xxbb-sb-root', '');
      dock.dataset.xxbbSbDock = '';
      dock.dataset.xxbbSbRoot = '';
    }
    if (dock.parentElement !== host || host.firstElementChild !== dock) {
      host.insertBefore(dock, host.firstChild);
    }
    return true;
  }

  function detachDock() {
    stopTimer();
    cancelBasedbotNativePoll();
    if (liveMainSyncTimer) { clearTimeout(liveMainSyncTimer); liveMainSyncTimer = 0; }
    if (wsRefreshRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(wsRefreshRafId);
    }
    wsRefreshRafId = 0;
    pendingWsTouchedTokens.clear();
    if (cacheDirty) flushMemCacheNow();
    cleanupFeederFrames();
    closeAllTrDrawers();
    clearDockHostMarkers();
    dock?.remove();
    dock = null;
    colViews.clear();
    activeChain = '';
  }

  function unmount() {
    detachDock();
    if (typeof document !== 'undefined' && document.documentElement?.hasAttribute?.('data-xxyy-basedbot-sidebar')) {
      document.documentElement.removeAttribute('data-xxyy-basedbot-sidebar');
    }
  }

  function ensureRouteObserver() {
    if (routeObserver || typeof MutationObserver !== 'function' || typeof document === 'undefined') return;
    const rootTarget = document.getElementById?.('__next') || document.body || document.documentElement;
    if (!rootTarget) return;
    routeObserver = new MutationObserver(records => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const curPath = typeof location !== 'undefined' ? (location.pathname + location.search) : '';
      const pathChanged = curPath !== lastObservedPath;
      if (!pathChanged && Array.isArray(records) && records.length > 0 && records.every(r => isOwnMutRecord(r))) {
        return;
      }
      if (pathChanged) {
        lastObservedPath = curPath;
        if (typeof location !== 'undefined' && /\/token\/[^/]+\/[^/]+/i.test(location.pathname)) {
          recordBasedbotRecentVisit(location.pathname);
        }
      }
      if (document.documentElement?.hasAttribute?.('data-xxyy-basedbot-sidebar')) {
        if (pathChanged || !isDomConnected(dock)) {
          renderBasedbotSidebar(true, currentLang, currentOpts);
        } else {
          scheduleLiveMainDomSync();
        }
      }
    });
    routeObserver.observe(rootTarget, { childList: true, subtree: true, characterData: true });
  }

  function renderBasedbotSidebar(on, lang = 'zh', opts = {}) {
    const isTop = typeof window === 'undefined' || typeof top === 'undefined' || top === window;
    if (!isTop) {
      unmount();
      return;
    }
    currentLang = lang === 'en' ? 'en' : 'zh';
    currentOpts = opts || {};

    if (!on) {
      unmount();
      return;
    }

    if (typeof document !== 'undefined' && document.documentElement) {
      if (document.documentElement.getAttribute?.('data-xxyy-basedbot-sidebar') !== 'xxyy') {
        document.documentElement.setAttribute?.('data-xxyy-basedbot-sidebar', 'xxyy');
      }
    }

    const path = typeof location !== 'undefined' ? String(location.pathname || '') : '';
    const search = typeof location !== 'undefined' ? String(location.search || '') : '';
    lastObservedPath = path + search;
    if (!isBasedbotDockableRoute(path)) {
      detachDock();
      ensureRouteObserver();
      return;
    }
    if (/\/token\/[^/]+\/[^/]+/i.test(path)) {
      recordBasedbotRecentVisit(path, {
        title: typeof document !== 'undefined' ? cleanBasedbotDocTitle(document.title || '') : ''
      });
    }

    const chain = normalizeBasedbotChainKey(detectBasedbotChain(path, search) || 'solana') || 'solana';
    const chainChanged = Boolean(activeChain && chain !== activeChain);
    const cols = getCols();
    if (chainChanged) {
      for (const col of cols) {
        const fk = feedKeyForCol(col);
        if (!isChainDependentFeed(fk) || cleanColChainFilter(col.chainFilter) !== 'auto') continue;
        const view = colViews.get(col.id);
        if (!view) continue;
        view.lastSig = '';
        view.lastFilterSig = '';
        view.streamScope = '';
        view.unreadCount = 0;
        view.rowMap?.clear();
        if (view.newPill) view.newPill.hidden = true;
      }
    }

    ensureRouteObserver();
    if (!ensureDock()) return;
    activeChain = chain;

    const keepIds = new Set(cols.map(c => c.id));
    for (const [id, view] of colViews) {
      if (!keepIds.has(id)) {
        view.aside.remove();
        colViews.delete(id);
      }
    }

    for (const col of cols) {
      let view = colViews.get(col.id);
      if (!view) view = createColView(col);
      if (view.aside.parentElement !== dock) dock.append(view.aside);
      paintColumnView(view, col, cols.length);
      const latestCol = getCols().find(c => c.id === col.id) || col;
      if (!latestCol.collapsed) {
        const fk = feedKeyForCol(latestCol);
        const colChain = resolveColEffectiveChain(latestCol);
        if (!getCache(colChain, fk)?.length || chainChanged) {
          triggerColFeedLoad(latestCol, false);
        }
      }
    }
    // Prewarm trending in background for instant tab switching
    if (!getCache(chain, 'trending')?.length && !apiInFlight.has(scopeIdFor(chain, 'trending') + ':24h')) {
      triggerColFeedLoad('trending', false, chain);
    }

    ensureRouteObserver();
    syncDomHeaderMetaIfChanged(typeof document !== 'undefined' ? document : null);
    syncBasedbotFeederFrames(cols);
    startAgeTimer();
    if (!clock) setTimer(2500);
  }

  globalThis.xxBasedbotSidebarSync = renderBasedbotSidebar;
  globalThis.renderBasedbotSidebar = renderBasedbotSidebar;
  globalThis.xxBasedbotSidebarHelpers = {
    BASEDBOT_ORIGIN,
    WARM_CACHE_KEY,
    CACHE_KEY,
    RECENT_CACHE_KEY,
    CHAIN_IDS_CACHE_KEY,
    WARM_CACHE_TTL_MS,
    OWN_MUT_SEL,
    isOwnMutRecord,
    BASEDBOT_CHAIN_UNITS,
    BASEDBOT_SUPPORTED_CHAINS,
    BASEDBOT_CHAIN_LABELS,
    BASEDBOT_CHAIN_ID_KNOWN,
    FEED_ORDER,
    FEEDS,
    TR_SIDES,
    clampColWidth,
    normalizeBasedbotChainKey,
    detectBasedbotChain,
    unitForBasedbotChain,
    acceptedUnitsForBasedbotChain,
    filterItemsByBasedbotChain,
    recordDiscoveredChainId,
    sanitizeUrl,
    parseTokenHref,
    resolveTrackActionKey,
    normalizeTrackSide,
    parseTrackNativeAmount,
    filterTrackItems,
    normalizeTokSortSpec,
    resolveTokenDisplayPct,
    sortTokenItems,
    formatAgeFromTimestamp,
    getStreamItemKey,
    mergeStreamItems,
    parseBasedbotTokensPayload,
    parseBasedbotMonitorPayload,
    parseBasedbotTrackPayload,
    parseBasedbotTwitterPayload,
    normalizeXHandle,
    readBasedbotFollowedXHandles,
    recordFollowedXHandles,
    filterTwitterMineItems,
    purgeUnfollowedFromTwitterMineCache,
    fetchBasedbotTwitterApi,
    readBasedbotTwitterDom,
    readBasedbotTrackedWallets,
    readNativeBasedbotWatchlist,
    resolveBasedbotTokenIcon,
    cleanBasedbotDocTitle,
    basedbotTokenMeta,
    ingestBasedbotTokenMeta,
    enrichTokenItem,
    enrichTokensPostApi,
    fetchBasedbotTrendingApi,
    readCurrentBasedbotTokenDomMeta,
    syncFromLiveMainDom,
    ensureBasedbotFeederFrame,
    handleBasedbotTapMessage,
    recordBasedbotRecentVisit,
    readBasedbotRecent,
    triggerBasedbotSpaNav,
    isBasedbotDockableRoute,
    findDockHost,
    ensureDock,
    getLoadMoreState,
    getCache,
    saveCache,
    clearCache,
    pollAll,
    unmount,
    renderBasedbotSidebar
  };

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('message', ev => {
      const expectedOrigin = (typeof location !== 'undefined' && location.origin) ? location.origin : '';
      if (!expectedOrigin || expectedOrigin === 'null' || !ev || !ev.origin || ev.origin !== expectedOrigin) return;
      handleBasedbotTapMessage(ev.data, ev.source, ev.origin);
    });
    window.addEventListener('popstate', () => {
      if (typeof document !== 'undefined' && document.documentElement?.hasAttribute?.('data-xxyy-basedbot-sidebar')) {
        renderBasedbotSidebar(true, currentLang, currentOpts);
      }
    });
    window.addEventListener('hashchange', () => {
      if (typeof document !== 'undefined' && document.documentElement?.hasAttribute?.('data-xxyy-basedbot-sidebar')) {
        renderBasedbotSidebar(true, currentLang, currentOpts);
      }
    });
    window.addEventListener('pagehide', unmount);
    window.addEventListener('storage', ev => {
      if (!ev || ev.key === null || (typeof ev.key === 'string' && ev.key.startsWith('trackerBoot:w:'))) {
        invalidateTrackedWalletsCache();
      }
      if (!ev || ev.key === null || (typeof ev.key === 'string' && ev.key.startsWith('x_tracker_'))) {
        if (purgeUnfollowedFromTwitterMineCache() && isDomConnected(dock)) {
          const cleanedMine = getCache('all', 'twitter_mine') || [];
          syncViewsForScope('twitter_mine', 'all', cleanedMine, cleanedMine.length ? '' : (isZh() ? '暂无已关注的推特动态' : 'No followed X posts'));
        }
      }
    });
    window.addEventListener('pageshow', () => {
      if (typeof document !== 'undefined' && !document.hidden && document.documentElement?.hasAttribute?.('data-xxyy-basedbot-sidebar')) {
        renderBasedbotSidebar(true, currentLang, currentOpts);
      }
    });
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('click', e => {
      for (const v of colViews.values()) {
        if (v.chainMenuOpen) {
          v.chainMenuOpen = false;
          if (v.chainMenu) v.chainMenu.hidden = true;
          v.chainBtn?.setAttribute?.('aria-expanded', 'false');
        }
        if (v.trDrawerOpen && (!e?.target || (!v.trToggleBtn?.contains?.(e.target) && !v.trbar?.contains?.(e.target)))) {
          v.trDrawerOpen = false;
          if (v.trbar) v.trbar.hidden = true;
          v.trToggleBtn?.setAttribute?.('aria-expanded', 'false');
        }
      }
    });
    document.addEventListener('keydown', e => {
      if (e?.key !== 'Escape') return;
      for (const v of colViews.values()) {
        if (v.chainMenuOpen) {
          v.chainMenuOpen = false;
          if (v.chainMenu) v.chainMenu.hidden = true;
          v.chainBtn?.setAttribute?.('aria-expanded', 'false');
        }
        if (v.trDrawerOpen) {
          v.trDrawerOpen = false;
          if (v.trbar) v.trbar.hidden = true;
          v.trToggleBtn?.setAttribute?.('aria-expanded', 'false');
        }
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopTimer();
        cleanupFeederFrames();
      } else if (isDomConnected(dock)) {
        refreshVisibleAges();
        pollAll();
        if (!clock) setTimer(2500);
        else startAgeTimer();
      }
    });
  }
})();
