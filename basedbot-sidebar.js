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
  const FOLLOWED_X_HANDLES_KEY = 'xxyy_basedbot_x_handles_v1';
  const METRICS_LS_KEY = 'xxyy_basedbot_metrics';
  const SB_SCROLL_SESSION_KEY = 'xxyy_basedbot_sb_scroll_v1';
  const WARM_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
  const AGE_REFRESH_MS = 15000;

  const OWN_MUT_SEL = '[data-xxbb-sb-dock],[data-xxbb-sb-root],[data-xxbb-sb],[data-xxbb-sb-frame],[data-xxbb-spa-temp],[data-xxyy-basedbot-trigger],[data-xxyy-basedbot-popover-host],[data-xxyy-basedbot-ui],[data-xxbb-header-24h],[data-xxbb-np-drawer-toggle],[data-xxbb-np-24h]';

  function isOwnMutRecord(r) {
    if (!r) return false;
    if (r.type === 'attributes' && /^data-(?:xxbb|xxyy)-/.test(String(r.attributeName || ''))) return true;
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
    const eipM = s.match(/^eip155:(-?\d+)$/);
    if (eipM && chainIdToSlug.has(eipM[1])) return chainIdToSlug.get(eipM[1]);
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

  function resolveBasedbotWalletHref(item) {
    if (!item || typeof item !== 'object') return '';
    const rawHref = String(item.makerHref || '').trim();
    if (rawHref && !/[\u0000-\u001f\u007f]/.test(rawHref) && !/^(?:data|blob|javascript|vbscript):/i.test(rawHref) && !rawHref.startsWith('//')) {
      const base = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
      try {
        const u = new URL(rawHref, base);
        if (u.origin === base && (u.protocol === 'https:' || u.protocol === 'http:') && /^\/wallet\/[^/?#]+/i.test(u.pathname)) {
          return u.pathname + u.search + u.hash;
        }
      } catch {}
    }
    const addr = String(item.walletAddress || '').trim();
    if (addr) return `/wallet/${encodeURIComponent(addr)}`;
    return '';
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

  const SUBSCRIPT_DIGITS = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
  function toSubscriptDigits(num) {
    return String(num).split('').map(ch => SUBSCRIPT_DIGITS[Number(ch)] ?? ch).join('');
  }

  function parseUsdPriceNumber(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return NaN;
    if (typeof raw === 'number') return (Number.isFinite(raw) && raw > 0) ? raw : NaN;
    const s = String(raw).trim();
    if (!s || /^(?:--|—|-|null|undefined|nan|infinity)$/i.test(s)) return NaN;
    const subM = s.match(/^\$?0\.0([₀₁₂₃₄₅₆₇₈₉]+)(\d+)$/);
    if (subM) {
      const zeroCount = Number(subM[1].split('').map(c => {
        const idx = SUBSCRIPT_DIGITS.indexOf(c);
        return idx >= 0 ? String(idx) : '';
      }).join(''));
      if (Number.isFinite(zeroCount) && zeroCount >= 1 && zeroCount <= 24) {
        const n = Number('0.' + '0'.repeat(zeroCount) + subM[2]);
        return (Number.isFinite(n) && n > 0) ? n : NaN;
      }
    }
    const cleaned = s.replace(/^\$/, '').replace(/,/g, '').trim();
    const multM = cleaned.match(/^([\d.]+)\s*([KMBT])$/i);
    if (multM) {
      const base = Number(multM[1]);
      const scale = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[multM[2].toUpperCase()] || 1;
      const n = base * scale;
      return (Number.isFinite(n) && n > 0) ? n : NaN;
    }
    const n = Number(cleaned);
    return (Number.isFinite(n) && n > 0) ? n : NaN;
  }

  function formatCompactPriceUsd(val) {
    if (typeof val === 'string') {
      const s = val.trim();
      if (!s) return '';
      if (/^\$0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+$/.test(s)) return s;
    }
    const n = parseUsdPriceNumber(val);
    if (!Number.isFinite(n) || n <= 0) return '';
    const trim = s => s.replace(/(\.\d*[1-9])0+$/, '$1').replace(/\.0+$/, '');
    if (n >= 1e9) return '$' + trim((n / 1e9).toFixed(2)) + 'B';
    if (n >= 1e6) return '$' + trim((n / 1e6).toFixed(2)) + 'M';
    if (n >= 1e3) return '$' + trim((n / 1e3).toFixed(2)) + 'K';
    if (n >= 1) return '$' + trim(n.toFixed(n >= 100 ? 2 : 3));
    const rounded4 = Number(n.toPrecision(4));
    const expStr = rounded4.toExponential();
    const expM = expStr.match(/^(\d+(?:\.\d+)?)e([+-]\d+)$/i);
    if (expM) {
      const exp = Number(expM[2]);
      if (exp <= -4) {
        const rounded3 = Number(n.toPrecision(3));
        const expStr3 = rounded3.toExponential();
        const expM3 = expStr3.match(/^(\d+(?:\.\d+)?)e([+-]\d+)$/i);
        if (expM3) {
          const exp3 = Number(expM3[2]);
          const zeros3 = Math.abs(exp3) - 1;
          if (zeros3 >= 3) {
            const sig = expM3[1].replace('.', '').replace(/0+$/, '') || '1';
            return '$0.0' + toSubscriptDigits(zeros3) + sig;
          }
          return '$' + trim(rounded3.toFixed(Math.min(8, Math.abs(exp3) + 3)));
        }
      }
      return '$' + trim(rounded4.toFixed(Math.min(8, Math.abs(exp) + 4)));
    }
    return '$' + trim(String(rounded4));
  }

  function extractPriceUsdFromRecord(raw) {
    if (!raw || typeof raw !== 'object') return NaN;
    const candidates = [
      raw.price_usd,
      raw.priceUsd,
      raw.current_price_usd,
      raw.currentPriceUsd,
      raw.price,
      raw.uprice,
      raw.token?.price_usd,
      raw.token?.priceUsd,
      raw.token?.current_price_usd,
      raw.token?.price
    ];
    for (const c of candidates) {
      const n = parseUsdPriceNumber(c);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return NaN;
  }

  function parsePctValue(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return null;
    if (typeof raw === 'object') {
      const inner = raw.percent ?? raw.pct ?? raw.value ?? raw.change ?? raw['24h'];
      return (inner !== undefined && inner !== null && typeof inner !== 'object') ? parsePctValue(inner) : null;
    }
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const s = String(raw).trim();
    if (!s || /^(?:--|—|-|null|undefined|nan|infinity)$/i.test(s)) return null;
    const cleaned = s.endsWith('%') ? s.slice(0, -1).trim() : s;
    const n = Number(cleaned.replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }

  function format24hPctBadge(num) {
    if (num === null || num === undefined || !Number.isFinite(num)) return '';
    if (num === 0) return '0.00%';
    const sign = num > 0 ? '+' : '-';
    const abs = Math.abs(num);
    if (abs >= 1000) return sign + Math.round(abs) + '%';
    if (abs >= 100) return sign + abs.toFixed(1) + '%';
    return sign + abs.toFixed(2) + '%';
  }

  function resolveReal24hPctSpec(raw) {
    const num = parsePctValue(raw);
    if (num === null || !Number.isFinite(num)) return null;
    const text = format24hPctBadge(num);
    if (!text) return null;
    const dir = num > 0 ? 'up' : (num < 0 ? 'down' : 'flat');
    return { num, pct: text, text, dir, down: num < 0 };
  }

  function readPersistedMetricsMap() {
    if (typeof localStorage === 'undefined') return {};
    try {
      const parsed = JSON.parse(localStorage.getItem(METRICS_LS_KEY) || '{}');
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch {
      return {};
    }
  }

  let metricsEmitTimer = 0;
  let metricsEmitLastAt = 0;
  const metricsEmitPendingKeys = new Set();

  function dispatchTokMetricsUpdatedNow() {
    metricsEmitTimer = 0;
    metricsEmitLastAt = Date.now();
    const keys = [...metricsEmitPendingKeys];
    metricsEmitPendingKeys.clear();
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
    try {
      const ev = typeof CustomEvent === 'function'
        ? new CustomEvent('xxbb:tok-metrics-updated', { detail: { keys } })
        : Object.assign(new Event('xxbb:tok-metrics-updated'), { detail: { keys } });
      window.dispatchEvent(ev);
    } catch {
      try { window.dispatchEvent({ type: 'xxbb:tok-metrics-updated', detail: { keys } }); } catch {}
    }
  }

  function scheduleTokMetricsUpdated(keys = null) {
    if (keys) {
      for (const k of keys) {
        if (k) metricsEmitPendingKeys.add(k);
      }
    }
    const now = Date.now();
    const elapsed = now - metricsEmitLastAt;
    if (elapsed >= 120 || typeof setTimeout !== 'function') {
      if (metricsEmitTimer && typeof clearTimeout === 'function') {
        clearTimeout(metricsEmitTimer);
        metricsEmitTimer = 0;
      }
      dispatchTokMetricsUpdatedNow();
      return;
    }
    if (!metricsEmitTimer) {
      metricsEmitTimer = setTimeout(dispatchTokMetricsUpdatedNow, Math.max(16, 120 - elapsed));
      metricsEmitTimer?.unref?.();
    }
  }

  function persistMetrics24hBatch(entries) {
    if (!Array.isArray(entries) || !entries.length) return;
    const touched = [];
    let map = readPersistedMetricsMap();
    let changed = false;
    const now = Date.now();
    for (const e of entries) {
      if (!e || !e.addr) continue;
      const ch = normalizeBasedbotChainKey(e.chain || '');
      const rawAddr = String(e.addr || '').trim();
      const normAddr = /^0x/i.test(rawAddr) ? rawAddr.toLowerCase() : rawAddr;
      const spec = resolveReal24hPctSpec(e.pct24hNum ?? e.pct24h);
      if (!spec) continue;
      const key = (ch || '*') + ':' + normAddr;
      const prev = map[key];
      if (!prev || prev.pct24h !== spec.text || prev.pct24hNum !== spec.num) {
        changed = true;
        map[key] = { pct24h: spec.text, pct24hNum: spec.num, ts: now };
        touched.push(key);
      }
    }
    if (changed && typeof localStorage !== 'undefined') {
      try {
        const allEntries = Object.entries(map);
        if (allEntries.length > 200) {
          allEntries.sort((a, b) => (Number(b[1]?.ts) || 0) - (Number(a[1]?.ts) || 0));
          map = Object.fromEntries(allEntries.slice(0, 200));
        }
        localStorage.setItem(METRICS_LS_KEY, JSON.stringify(map));
      } catch {}
    }
    if (changed && touched.length) scheduleTokMetricsUpdated(touched);
  }

  function getToken24hPct(chain = '', addr = '') {
    const rawAddr = String(addr || '').trim();
    if (!rawAddr) return null;
    const normChain = normalizeBasedbotChainKey(chain || '');
    const normAddr = /^0x/i.test(rawAddr) ? rawAddr.toLowerCase() : rawAddr;

    const meta = getTokenMetaFor({ chain: normChain, addr: rawAddr });
    const metaSpec = meta ? resolveReal24hPctSpec(meta.pct24hNum ?? meta.pct24h) : null;
    if (metaSpec) return metaSpec;

    const extraCid = normChain === 'solana' ? '501' : '';
    const snap = lookupBasedbotSnapshot(discoveredChainIds.get(normChain) ?? normChain, rawAddr)
      || (extraCid ? lookupBasedbotSnapshot(extraCid, rawAddr) : null);
    const snapSpec = snap ? resolveReal24hPctSpec(snap.price_change_24h ?? snap.priceChange24h ?? snap.pct24h ?? snap.change24h) : null;
    if (snapSpec) return snapSpec;

    const lsMap = readPersistedMetricsMap();
    const lsEntry = (normChain ? lsMap[normChain + ':' + normAddr] : null) || lsMap['*:' + normAddr] || null;
    const lsSpec = lsEntry ? resolveReal24hPctSpec(lsEntry.pct24hNum ?? lsEntry.pct24h) : null;
    if (lsSpec) return lsSpec;

    for (const [ck, arr] of memCache.entries()) {
      if (!Array.isArray(arr) || !arr.length) continue;
      if (ck.includes(':twitter')) continue;
      for (const it of arr) {
        if (!it || typeof it !== 'object') continue;
        const itAddrRaw = String(it.addr || it.address || '').trim();
        if (!itAddrRaw) continue;
        const itNormAddr = /^0x/i.test(itAddrRaw) ? itAddrRaw.toLowerCase() : itAddrRaw;
        if (itNormAddr !== normAddr) continue;
        const itCh = normalizeBasedbotChainKey(it.chain || '');
        if (normChain && itCh && itCh !== normChain) continue;
        const cacheSpec = resolveReal24hPctSpec(it.pct24hNum ?? it.pct24h ?? (it.kind !== 'track' ? it.pct : null));
        if (cacheSpec) return cacheSpec;
      }
    }
    return null;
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
    const normEpochNum = n => {
      if (!Number.isFinite(n) || n <= 0) return 0;
      if (n > 1e17) return Math.floor(n / 1e6);
      if (n > 1e14) return Math.floor(n / 1e3);
      return n > 1e12 ? Math.floor(n) : Math.floor(n * 1000);
    };
    if (typeof raw === 'number') return normEpochNum(raw);
    const s = String(raw).trim();
    if (!s) return 0;
    if (/^\d+(?:\.\d+)?$/.test(s)) return normEpochNum(Number(s));
    let normTs = s;
    const pgSpace = normTs.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2}(?:\.\d+)?)(.*)$/);
    if (pgSpace) {
      let tz = (pgSpace[3] || '').trim();
      if (!tz) tz = 'Z';
      else if (/^[+-]\d{2}$/.test(tz)) tz += ':00';
      normTs = pgSpace[1] + 'T' + pgSpace[2] + tz;
    }
    const parsed = Date.parse(normTs);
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
      return d ? resolveTrackActionKey(d) : '';
    }
    const s = compact(String(itemOrSide));
    if (!s) return '';
    if (/(?:卖出|卖单|减仓|减持|清仓|平仓|销毁)|(?:^|[^a-z])(?:sell(?:[\s_-]*(?:all|partial|token))?|sold|reduce(?:[\s_-]*position)?|clear(?:[\s_-]*position)?|close(?:[\s_-]*position)?|burn|exit)(?=[^a-z]|$)/i.test(s) || /^卖$/.test(s)) return 'sell';
    if (/(?:转入|接收|收款)|(?:^|[^a-z])(?:transfer[\s_-]*in|receive[d]?|deposit)(?=[^a-z]|$)/i.test(s)) return 'transfer_in';
    if (/(?:转出|发送|提现)|(?:^|[^a-z])(?:transfer[\s_-]*out|send|sent|withdraw)(?=[^a-z]|$)/i.test(s)) return 'transfer_out';
    if (/(?:转账)|(?:^|[^a-z])transfer(?=[^a-z]|$)/i.test(s)) return 'transfer';
    if (/(?:买入|买单|建仓|加仓|增持)|(?:^|[^a-z])(?:buy(?:[\s_-]*more)?|new[\s_-]*buy|first[\s_-]*buy|bought|open(?:[\s_-]*position)?|increase(?:[\s_-]*position)?|add(?:[\s_-]*position)?)(?=[^a-z]|$)/i.test(s) || /^买$/.test(s)) return 'buy';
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
    const re = /([+-]?(?:0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+|\d[\d,]*(?:\.\d+)?))\s*([KMB])?\s*(WSOL|SOL|WBNB|BNB|WETH|ETH|WOKB|OKB|WMON|USDC|USDT0|USDT|ELY|LAVA|HYPE|AVAX|MON|USD|IP|XPL)\b/gi;
    let match;
    while ((match = re.exec(raw)) !== null) {
      const prefix = raw.slice(Math.max(0, match.index - 2), match.index);
      if (/[$¥€]/.test(prefix)) continue;
      const unit = match[3].toUpperCase();
      if (allowed && !allowed.has(unit)) continue;
      const numStr = match[1];
      const num = /[₀₁₂₃₄₅₆₇₈₉]/.test(numStr)
        ? parseUsdPriceNumber(numStr)
        : Number(numStr.replace(/,/g, ''));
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

  const FAV_ORDER_MAX = 500;

  function normalizeFavOrderKeyStr(raw) {
    if (typeof raw !== 'string') return '';
    const s = raw.trim();
    if (!s) return '';
    const colonIdx = s.indexOf(':');
    if (colonIdx <= 0) return s;
    const ch = normalizeBasedbotChainKey(s.slice(0, colonIdx)) || s.slice(0, colonIdx).toLowerCase();
    const addr = s.slice(colonIdx + 1);
    return ch + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
  }

  function buildPinnedTopFavOrder(prevFavOrder, visibleItems, targetItem, fallbackChain = '') {
    const targetKey = typeof targetItem === 'string'
      ? normalizeFavOrderKeyStr(targetItem)
      : getFavOrderKey(targetItem, fallbackChain);
    if (!targetKey) {
      return (Array.isArray(prevFavOrder) ? prevFavOrder : [])
        .map(normalizeFavOrderKeyStr)
        .filter(Boolean)
        .slice(0, FAV_ORDER_MAX);
    }
    const out = [targetKey];
    const seen = new Set(out);
    for (const raw of (Array.isArray(prevFavOrder) ? prevFavOrder : [])) {
      const k = normalizeFavOrderKeyStr(raw);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(k);
      if (out.length >= FAV_ORDER_MAX) return out;
    }
    for (const it of (Array.isArray(visibleItems) ? visibleItems : [])) {
      const k = getFavOrderKey(it, fallbackChain);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(k);
      if (out.length >= FAV_ORDER_MAX) break;
    }
    return out.slice(0, FAV_ORDER_MAX);
  }

  function getFavOrderKey(item, fallbackChain = '') {
    if (!item || typeof item !== 'object') return '';
    let ch = normalizeBasedbotChainKey(item.chain || '');
    let addr = String(item.addr || '').trim();
    if ((!ch || !addr) && item.href) {
      const parsed = parseTokenHref(item.href, ch || fallbackChain);
      if (!ch && parsed.chain) ch = normalizeBasedbotChainKey(parsed.chain);
      if (!addr && parsed.addr) addr = String(parsed.addr || '').trim();
    }
    if ((!ch || !addr) && typeof item.id === 'string') {
      const m = item.id.match(/^([a-z0-9_-]+):(.+)$/i);
      if (m) {
        if (!ch) ch = normalizeBasedbotChainKey(m[1]);
        if (!addr) addr = String(m[2] || '').trim();
      }
    }
    if (!ch && fallbackChain) {
      const fb = normalizeBasedbotChainKey(fallbackChain);
      if (fb && fb !== 'all') ch = fb;
    }
    if (!ch || !addr) return '';
    const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
    return ch + ':' + normAddr;
  }

  function applyFavManualOrder(items, favOrder, fallbackChain = '') {
    const list = Array.isArray(items) ? items.slice() : [];
    if (list.length <= 1 || !Array.isArray(favOrder) || !favOrder.length) return list;
    const rank = new Map();
    for (let i = 0; i < favOrder.length; i++) {
      const raw = typeof favOrder[i] === 'string' ? favOrder[i].trim() : '';
      if (!raw) continue;
      const colonIdx = raw.indexOf(':');
      const norm = colonIdx > 0
        ? (normalizeBasedbotChainKey(raw.slice(0, colonIdx)) || raw.slice(0, colonIdx).toLowerCase()) + ':' + (/^0x/i.test(raw.slice(colonIdx + 1)) ? raw.slice(colonIdx + 1).toLowerCase() : raw.slice(colonIdx + 1))
        : raw;
      if (!rank.has(norm)) rank.set(norm, rank.size);
    }
    if (!rank.size) return list;
    const matchedIndices = [];
    const matchedEntries = [];
    for (let i = 0; i < list.length; i++) {
      const key = getFavOrderKey(list[i], fallbackChain);
      if (key && rank.has(key)) {
        matchedIndices.push(i);
        matchedEntries.push({ item: list[i], r: rank.get(key), origIdx: i });
      }
    }
    if (matchedEntries.length <= 1) return list;
    matchedEntries.sort((a, b) => (a.r - b.r) || (a.origIdx - b.origIdx));
    for (let j = 0; j < matchedIndices.length; j++) {
      list[matchedIndices[j]] = matchedEntries[j].item;
    }
    return list;
  }

  function mergeFavOrderAfterDrag(prevFavOrder, preDragDisplayItems, postDragDisplayItems, fallbackChain = '') {
    const normalizeKey = raw => {
      if (typeof raw !== 'string') return '';
      const s = raw.trim();
      if (!s) return '';
      const colonIdx = s.indexOf(':');
      if (colonIdx <= 0) return s;
      const ch = normalizeBasedbotChainKey(s.slice(0, colonIdx)) || s.slice(0, colonIdx).toLowerCase();
      const addr = s.slice(colonIdx + 1);
      return ch + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
    };
    const prevClean = [];
    const prevSeen = new Set();
    for (const raw of (Array.isArray(prevFavOrder) ? prevFavOrder : [])) {
      const k = normalizeKey(raw);
      if (!k || prevSeen.has(k)) continue;
      prevSeen.add(k);
      prevClean.push(k);
    }
    const postKeys = [];
    const postSeen = new Set();
    for (const it of (Array.isArray(postDragDisplayItems) ? postDragDisplayItems : [])) {
      const k = getFavOrderKey(it, fallbackChain);
      if (!k || postSeen.has(k)) continue;
      postSeen.add(k);
      postKeys.push(k);
    }
    for (const it of (Array.isArray(preDragDisplayItems) ? preDragDisplayItems : [])) {
      const k = getFavOrderKey(it, fallbackChain);
      if (!k || postSeen.has(k)) continue;
      postSeen.add(k);
      postKeys.push(k);
    }
    if (!postKeys.length) return prevClean.slice(0, FAV_ORDER_MAX);

    const matchedSlots = [];
    for (let i = 0; i < prevClean.length; i++) {
      if (postSeen.has(prevClean[i])) matchedSlots.push(i);
    }
    if (!matchedSlots.length) {
      return [...postKeys, ...prevClean].slice(0, FAV_ORDER_MAX);
    }

    const segments = [];
    let cursor = 0;
    const totalExistingMatches = postKeys.filter(k => prevSeen.has(k)).length;
    let remainingSlots = totalExistingMatches;
    for (let s = 0; s < matchedSlots.length; s++) {
      const seg = [];
      if (s === matchedSlots.length - 1) {
        while (cursor < postKeys.length) seg.push(postKeys[cursor++]);
      } else {
        while (cursor < postKeys.length) {
          const k = postKeys[cursor++];
          seg.push(k);
          if (prevSeen.has(k)) {
            remainingSlots--;
            if (remainingSlots >= 0) break;
          }
        }
      }
      segments.push(seg);
    }

    const out = [];
    const outSeen = new Set();
    let segIdx = 0;
    for (let i = 0; i < prevClean.length; i++) {
      const k = prevClean[i];
      if (postSeen.has(k)) {
        const seg = segments[segIdx++] || [];
        for (const sk of seg) {
          if (!outSeen.has(sk)) {
            outSeen.add(sk);
            out.push(sk);
          }
        }
      } else if (!outSeen.has(k)) {
        outSeen.add(k);
        out.push(k);
      }
    }
    return out.slice(0, FAV_ORDER_MAX);
  }

  // Stream merging
  function getStreamItemKey(item) {
    if (!item || typeof item !== 'object') return '';
    if (item.id) return String(item.id);
    if (item.txHash || item.tx_hash || item.hash) {
      const rawTx = String(item.txHash || item.tx_hash || item.hash || '').trim();
      const normTx = /^0x/i.test(rawTx) ? rawTx.toLowerCase() : rawTx;
      if (item.kind === 'track') {
        const rawW = String(item.walletAddress || item.maker || '').trim();
        const normW = /^0x/i.test(rawW) ? rawW.toLowerCase() : rawW;
        const rawA = String(item.addr || item.symbol || '').trim();
        const normA = /^0x/i.test(rawA) ? rawA.toLowerCase() : rawA;
        return 'tx:' + [normTx, normW, normA].join(':');
      }
      return 'tx:' + normTx;
    }
    if (item.kind === 'track') {
      return ['tr', item.chain || '', item.walletAddress || item.maker || '', item.side || '', item.symbol || '', item.amount || '', item.tsMs || item.time || ''].join('|');
    }
    if (item.kind === 'twitter') {
      return ['tw', item.tweetUrl || '', item.handle || item.author || '', item.tsMs || '', (item.body || '').slice(0, 48)].join('|');
    }
    const parsed = parseTokenHref(item.href || '', item.chain || '');
    return parsed.key || String(item.title || '');
  }

  function getTrackSemanticKey(item) {
    if (!item || typeof item !== 'object' || item.kind !== 'track') return '';
    const ch = normalizeBasedbotChainKey(item.chain || detectBasedbotChain(item.href || ''));
    const addrRaw = String(item.addr || parseTokenHref(item.href || '', ch).addr || '').trim();
    const addr = /^0x/i.test(addrRaw) ? addrRaw.toLowerCase() : addrRaw;
    const side = item.side || normalizeTrackSide(item) || '';
    const wAddr = String(item.walletAddress || '').trim();
    const normW = wAddr ? (/^0x/i.test(wAddr) ? wAddr.toLowerCase() : wAddr) : '';
    const normMaker = normW || compact(item.maker || '').toLowerCase();
    const amt = compact(item.amount || '').toLowerCase();
    if (!addr || !side || !normMaker) return '';
    return [ch, addr, normMaker, side, amt].join('|');
  }

  function extractTrackSemParts(item) {
    if (!item || typeof item !== 'object' || item.kind !== 'track') return null;
    const ch = normalizeBasedbotChainKey(item.chain || detectBasedbotChain(item.href || ''));
    const addrRaw = String(item.addr || parseTokenHref(item.href || '', ch).addr || '').trim();
    const addr = /^0x/i.test(addrRaw) ? addrRaw.toLowerCase() : addrRaw;
    const side = item.side || normalizeTrackSide(item) || '';
    if (!addr || !side) return null;
    const wAddr = String(item.walletAddress || '').trim();
    const normW = wAddr ? (/^0x/i.test(wAddr) ? wAddr.toLowerCase() : wAddr) : '';
    const makerName = compact(item.maker || '').toLowerCase();
    if (!normW && !makerName) return null;
    const amtRawTrim = String(item.amount || '').trim();
    const isUsdPrefixedAmt = amtRawTrim.startsWith('$');
    const amtStr = compact(item.amount || '').toLowerCase();
    let amtNum = (Number.isFinite(Number(item.nativeAmount)) && Number(item.nativeAmount) > 0)
      ? Number(item.nativeAmount)
      : (!isUsdPrefixedAmt ? parseTrackNativeAmount(item.amount || '', ch) : null);
    if ((amtNum === null || !Number.isFinite(amtNum) || amtNum <= 0) && item.amount && !isUsdPrefixedAmt) {
      const sub = parseUsdPriceNumber(String(item.amount).replace(/[a-zA-Z\s]+$/g, '').trim());
      if (Number.isFinite(sub) && sub > 0) amtNum = sub;
    }
    const usdNum = (Number.isFinite(Number(item.usdAmount)) && Number(item.usdAmount) > 0)
      ? Number(item.usdAmount)
      : (isUsdPrefixedAmt ? parseUsdPriceNumber(amtRawTrim) : NaN);
    const unit = String(item.nativeUnit || unitForBasedbotChain(ch) || '').toUpperCase();
    const txHash = String(item.txHash || item.tx_hash || item.hash || '').trim().toLowerCase();
    return {
      item,
      tokenSideKey: [ch, addr, side].join('|'),
      normW,
      makerName,
      amtStr,
      amtNum: (amtNum !== null && Number.isFinite(amtNum) && amtNum > 0) ? amtNum : NaN,
      usdNum: (Number.isFinite(usdNum) && usdNum > 0) ? usdNum : NaN,
      unit,
      txHash,
      isDom: String(item.id || '').startsWith('domtr:')
    };
  }

  function trackSemMatches(a, b) {
    if (!a || !b) return false;
    if (a.tokenSideKey !== b.tokenSideKey) return false;
    if (a.txHash && b.txHash) {
      if (a.txHash !== b.txHash) return false;
    }
    if (a.normW && b.normW) {
      if (a.normW !== b.normW) return false;
    } else if (a.makerName && b.makerName) {
      if (a.makerName !== b.makerName) {
        const shorter = a.makerName.length <= b.makerName.length ? a.makerName : b.makerName;
        const longer = a.makerName.length <= b.makerName.length ? b.makerName : a.makerName;
        if (shorter.length < 4 || !longer.startsWith(shorter)) return false;
      }
    } else {
      return false;
    }
    if (a.txHash && b.txHash && a.txHash === b.txHash) return true;
    if (a.amtStr && b.amtStr && a.amtStr === b.amtStr) return true;
    if (Number.isFinite(a.amtNum) && Number.isFinite(b.amtNum) && (!a.unit || !b.unit || a.unit === b.unit)) {
      const hi = Math.max(a.amtNum, b.amtNum);
      if (hi > 0 && (Math.abs(a.amtNum - b.amtNum) / hi) <= 0.025) return true;
    }
    if (Number.isFinite(a.usdNum) && a.usdNum > 0 && Number.isFinite(b.usdNum) && b.usdNum > 0) {
      const hiUsd = Math.max(a.usdNum, b.usdNum);
      if (hiUsd > 0 && (Math.abs(a.usdNum - b.usdNum) / hiUsd) <= 0.03) return true;
    }
    return false;
  }

  function enrichTrackItemFromDomMatch(apiItem, domItem) {
    if (!apiItem || !domItem) return apiItem;
    const short = apiItem.addr ? shortAddr(apiItem.addr) : '';
    const needSym = domItem.symbol && (!apiItem.symbol || (short && apiItem.symbol === short));
    const needMc = domItem.mc && domItem.mc !== '—' && (!apiItem.mc || apiItem.mc === '—');
    if (!needSym && !needMc) return apiItem;
    return {
      ...apiItem,
      ...(needSym ? { symbol: domItem.symbol } : {}),
      ...(needMc ? { mc: domItem.mc } : {})
    };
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
    const seenTx = new Set();
    const seenSemByTokenSide = new Map();
    const addSem = parts => {
      if (!parts) return;
      let arr = seenSemByTokenSide.get(parts.tokenSideKey);
      if (!arr) { arr = []; seenSemByTokenSide.set(parts.tokenSideKey, arr); }
      arr.push(parts);
    };
    const findSemMatch = (parts, bucketMap = seenSemByTokenSide, filterFn = null) => {
      if (!parts) return null;
      const arr = bucketMap.get(parts.tokenSideKey);
      if (!arr) return null;
      for (const cand of arr) {
        if (filterFn && !filterFn(cand)) continue;
        if (trackSemMatches(parts, cand)) return cand;
      }
      return null;
    };

    if (opts && opts.appendOlder) {
      for (const it of [...prev, ...incoming]) {
        if (!it) continue;
        const k = getStreamItemKey(it);
        if (k && seen.has(k)) continue;
        const parts = it.kind === 'track' ? extractTrackSemParts(it) : null;
        if (parts?.txHash && seenTx.has(parts.txHash + '|' + parts.tokenSideKey + '|' + (parts.normW || parts.makerName))) continue;
        if (parts && findSemMatch(parts)) continue;
        if (k) seen.add(k);
        if (parts?.txHash) seenTx.add(parts.txHash + '|' + parts.tokenSideKey + '|' + (parts.normW || parts.makerName));
        if (parts) addSem(parts);
        items.push(it);
        if (items.length >= cap) break;
      }
      return { items, newKeys: [] };
    }

    const prevKeySet = new Set();
    const prevByKey = new Map();
    const prevNonDomByTokenSide = new Map();
    const prevDomByTokenSide = new Map();
    const prevEnrichedMap = new Map();
    for (const it of prev) {
      const k = getStreamItemKey(it);
      if (k) {
        prevKeySet.add(k);
        if (!prevByKey.has(k)) prevByKey.set(k, it);
      }
      if (it?.kind === 'track') {
        const parts = extractTrackSemParts(it);
        if (parts) {
          const targetMap = parts.isDom ? prevDomByTokenSide : prevNonDomByTokenSide;
          let arr = targetMap.get(parts.tokenSideKey);
          if (!arr) { arr = []; targetMap.set(parts.tokenSideKey, arr); }
          arr.push(parts);
        }
      }
    }
    const isTrackBatch = (incoming.length > 0 && incoming.every(it => !it || it.kind === 'track'))
      && (prev.length === 0 || prev.every(it => !it || it.kind === 'track'));
    const newKeys = [];
    for (const it of incoming) {
      if (!it) continue;
      const parts = it.kind === 'track' ? extractTrackSemParts(it) : null;
      if (parts && parts.isDom) {
        const matchedPrevNonDom = findSemMatch(parts, prevNonDomByTokenSide);
        if (matchedPrevNonDom) {
          const basePrev = prevEnrichedMap.get(matchedPrevNonDom.item) || matchedPrevNonDom.item;
          const enrichedPrev = enrichTrackItemFromDomMatch(basePrev, it);
          if (enrichedPrev !== basePrev) prevEnrichedMap.set(matchedPrevNonDom.item, enrichedPrev);
          continue;
        }
      }
      const k = getStreamItemKey(it);
      if (k && seen.has(k)) continue;
      if (parts?.txHash && seenTx.has(parts.txHash + '|' + parts.tokenSideKey + '|' + (parts.normW || parts.makerName))) continue;
      if (parts) {
        const seenHit = findSemMatch(parts);
        if (seenHit) {
          if (parts.isDom && !seenHit.isDom) {
            const enriched = enrichTrackItemFromDomMatch(seenHit.item, it);
            if (enriched !== seenHit.item) {
              const idx = items.indexOf(seenHit.item);
              if (idx >= 0) items[idx] = enriched;
              seenHit.item = enriched;
            }
          }
          continue;
        }
      }
      let stored = it;
      let matchedPrevDom = null;
      if (parts && !parts.isDom) {
        matchedPrevDom = findSemMatch(parts, prevDomByTokenSide);
        if (matchedPrevDom) stored = enrichTrackItemFromDomMatch(stored, matchedPrevDom.item);
      } else if (parts && parts.isDom) {
        const existingDom = (k ? prevByKey.get(k) : null) || findSemMatch(parts, prevDomByTokenSide)?.item || null;
        if (existingDom && Number(existingDom.tsMs) > 0) {
          stored = { ...stored, tsMs: existingDom.tsMs };
        }
      }
      if (k) seen.add(k);
      if (parts?.txHash) seenTx.add(parts.txHash + '|' + parts.tokenSideKey + '|' + (parts.normW || parts.makerName));
      if (parts) addSem({ ...parts, item: stored });
      items.push(stored);
      if (prev.length > 0 && k && !prevKeySet.has(k) && !matchedPrevDom) newKeys.push(k);
      if (!isTrackBatch && items.length >= cap) break;
    }
    if (isTrackBatch || items.length < cap) {
      for (const origIt of prev) {
        if (!origIt) continue;
        const it = prevEnrichedMap.get(origIt) || origIt;
        const k = getStreamItemKey(it);
        if (k && seen.has(k)) continue;
        const parts = it.kind === 'track' ? extractTrackSemParts(it) : null;
        if (parts?.txHash && seenTx.has(parts.txHash + '|' + parts.tokenSideKey + '|' + (parts.normW || parts.makerName))) continue;
        if (parts) {
          const hit = findSemMatch(parts);
          if (hit) {
            if (parts.isDom && !hit.isDom) {
              const enriched = enrichTrackItemFromDomMatch(hit.item, it);
              if (enriched !== hit.item) {
                const idx = items.indexOf(hit.item);
                if (idx >= 0) items[idx] = enriched;
                hit.item = enriched;
              }
            }
            continue;
          }
        }
        if (k) seen.add(k);
        if (parts?.txHash) seenTx.add(parts.txHash + '|' + parts.tokenSideKey + '|' + (parts.normW || parts.makerName));
        if (parts) addSem(parts);
        items.push(it);
        if (!isTrackBatch && items.length >= cap) break;
      }
    }
    if (items.length > 1 && items.every(it => it?.kind === 'track') && items.some(it => Number(it.tsMs) > 0)) {
      const timed = [];
      const untimed = [];
      for (let i = 0; i < items.length; i++) {
        if (Number(items[i].tsMs) > 0) timed.push({ it: items[i], idx: i });
        else untimed.push(items[i]);
      }
      timed.sort((a, b) => ((Number(b.it.tsMs) || 0) - (Number(a.it.tsMs) || 0)) || (a.idx - b.idx));
      let j = 0;
      for (const entry of timed) items[j++] = entry.it;
      for (const it of untimed) items[j++] = it;
    }
    if (items.length > cap) {
      const trimmed = items.slice(0, cap);
      const keptKeys = new Set(trimmed.map(it => getStreamItemKey(it)).filter(Boolean));
      return { items: trimmed, newKeys: newKeys.filter(k => keptKeys.has(k)) };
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
      for (const k of ['tokens', 'list', 'items', 'rows', 'records', 'trades', 'posts', 'tweets', 'signals', 'watchlist', 'favorites']) {
        if (Array.isArray(body.data[k])) return body.data[k];
      }
    }
    for (const k of ['tokens', 'trades', 'items', 'posts', 'list', 'rows', 'records', 'signals', 'watchlist', 'favorites']) {
      if (Array.isArray(body[k])) return body[k];
    }
    return null;
  }

  function resolveBasedbotStorageOrUrl(rawVal) {
    const s = String(rawVal || '').trim();
    if (!s) return '';
    if (/^(?:https?:)?\/\//i.test(s) || s.startsWith('/')) {
      return sanitizeUrl(s);
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
    return sanitizeUrl('https://storage.basedbot.app/' + s.replace(/^\/+/, ''));
  }

  function resolveBasedbotTokenIcon(raw) {
    if (!raw || typeof raw !== 'object') return '';
    const sources = [raw];
    for (const k of ['token', 'baseToken', 'base_token', 'metadata', 'info', 'media']) {
      if (raw[k] && typeof raw[k] === 'object') sources.push(raw[k]);
    }
    for (const srcObj of sources) {
      for (const field of [
        srcObj.icon_url, srcObj.iconUrl, srcObj.logo, srcObj.logoURI, srcObj.logo_url, srcObj.logoUrl,
        srcObj.image, srcObj.image_url, srcObj.imageUrl, srcObj.avatar, srcObj.icon,
        srcObj.tokenLogo, srcObj.token_logo, srcObj.token_icon, srcObj.tokenIcon, srcObj.token_image,
        srcObj.img, srcObj.pfp
      ]) {
        const u = sanitizeUrl(field || '');
        if (u) return u;
      }
      for (const cdnField of [srcObj.icon_cdn, srcObj.iconCdn, srcObj.logo_cdn, srcObj.logoCdn]) {
        const u = resolveBasedbotStorageOrUrl(cdnField);
        if (u) return u;
      }
    }
    for (const srcObj of sources) {
      const uuid = String(srcObj.uuid || srcObj.tokenUuid || srcObj.token_uuid || '').trim();
      if (uuid && /^[a-z0-9_-]{8,}$/i.test(uuid)) {
        const mv = String(srcObj.media_version || srcObj.mediaVersion || '').trim();
        return `https://storage.basedbot.app/token/${encodeURIComponent(uuid)}/icon${mv ? ('?v=' + encodeURIComponent(mv)) : ''}`;
      }
    }
    return '';
  }

  function isSynthesizedBasedbotUuidIcon(url = '') {
    return /^https:\/\/storage\.basedbot\.app\/token\/[^/?#]+\/icon(?:[?#].*)?$/i.test(String(url || '').trim());
  }

  const LAUNCHPAD_ALIAS_MAP = Object.freeze({
    pump: 'PUMP_FUN',
    pumpfun: 'PUMP_FUN',
    pump_fun: 'PUMP_FUN',
    'pump.fun': 'PUMP_FUN',
    four: 'FOUR_MEME',
    fourmeme: 'FOUR_MEME',
    four_meme: 'FOUR_MEME',
    'four.meme': 'FOUR_MEME',
    noxa: 'NOXA_FUN',
    noxafun: 'NOXA_FUN',
    noxa_fun: 'NOXA_FUN',
    'noxa.fun': 'NOXA_FUN',
    clanker: 'CLANKER',
    basemint: 'BASEMINT',
    base_mint: 'BASEMINT',
    nad: 'NAD_FUN',
    nadfun: 'NAD_FUN',
    nad_fun: 'NAD_FUN',
    'nad.fun': 'NAD_FUN',
    launchlab: 'LAUNCHLAB',
    raydium_launchlab: 'LAUNCHLAB',
    raydiumlaunchlab: 'LAUNCHLAB',
    bags: 'BAGS',
    bagsfm: 'BAGS',
    'bags.fm': 'BAGS',
    moonshot: 'MOONSHOT',
    believe: 'BELIEVE',
    bonk: 'BONK',
    letsbonk: 'BONK',
    'letsbonk.fun': 'BONK',
    torch: 'TORCH',
    zora: 'ZORA',
    boop: 'BOOP',
    virtuals: 'VIRTUALS'
  });

  const LAUNCHPAD_BADGE_SPECS = Object.freeze({
    PUMP_FUN: { bg: '#103524', fg: '#34D399', shape: 'pill', label: 'Pump.fun' },
    FOUR_MEME: { bg: '#2B220B', fg: '#FACC15', shape: 'diamond', label: 'Four.meme' },
    NOXA_FUN: { bg: '#1E1633', fg: '#A78BFA', shape: 'bolt', label: 'Noxa.fun' },
    CLANKER: { bg: '#181E38', fg: '#818CF8', shape: 'bot', label: 'Clanker' },
    BASEMINT: { bg: '#0E2142', fg: '#3B82F6', shape: 'ring', label: 'BaseMint' },
    NAD_FUN: { bg: '#28163B', fg: '#C084FC', shape: 'spark', label: 'Nad.fun' },
    LAUNCHLAB: { bg: '#0E2438', fg: '#38BDF8', shape: 'rocket', label: 'LaunchLab' },
    BAGS: { bg: '#122E1E', fg: '#4ADE80', shape: 'bag', label: 'Bags' },
    MOONSHOT: { bg: '#2B250C', fg: '#FDE047', shape: 'moon', label: 'Moonshot' },
    BELIEVE: { bg: '#0F2E22', fg: '#2DD4BF', shape: 'leaf', label: 'Believe' },
    BONK: { bg: '#331A0A', fg: '#FB923C', shape: 'flame', label: 'Bonk' },
    TORCH: { bg: '#38160E', fg: '#F97316', shape: 'flame', label: 'Torch' },
    ZORA: { bg: '#1A1C2E', fg: '#93C5FD', shape: 'orb', label: 'Zora' },
    BOOP: { bg: '#102938', fg: '#38BDF8', shape: 'orb', label: 'Boop' },
    VIRTUALS: { bg: '#0E262E', fg: '#22D3EE', shape: 'diamond', label: 'Virtuals' }
  });

  const factoryRegistryMap = new Map();
  const FACTORY_REGISTRY_CACHE_TTL_MS = 1500;
  let factoryStorageCheckedAt = 0;
  let factoryStorageCheckedLen = -1;
  let factoryStorageRawSig = '';
  let factoryApiFetchInFlight = null;
  let lastFactoryApiFetchAt = 0;

  function invalidateFactoryRegistryCache() {
    factoryStorageCheckedAt = 0;
    factoryStorageCheckedLen = -1;
  }

  function normalizeLaunchpadSlug(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return '';
    const s = String(raw).trim();
    if (!s || /^(?:null|undefined|none|false|unknown)$/i.test(s)) return '';
    const compactKey = s.toLowerCase().replace(/[\s-]+/g, '_');
    if (Object.hasOwn(LAUNCHPAD_ALIAS_MAP, compactKey)) return LAUNCHPAD_ALIAS_MAP[compactKey];
    const bare = compactKey.replace(/[._]/g, '');
    if (Object.hasOwn(LAUNCHPAD_ALIAS_MAP, bare)) return LAUNCHPAD_ALIAS_MAP[bare];
    const noVer = compactKey.replace(/_v\d+$/, '');
    if (Object.hasOwn(LAUNCHPAD_ALIAS_MAP, noVer)) return LAUNCHPAD_ALIAS_MAP[noVer];
    return s.toUpperCase().replace(/[^A-Z0-9_.-]/g, '_');
  }

  function factoryLookupKeys(rawKey) {
    const s = String(rawKey || '').trim();
    if (!s || /^(?:null|undefined|none|false|unknown)$/i.test(s)) return [];
    const upper = s.toUpperCase();
    const rawUpper = upper.replace(/[^A-Z0-9_.-]/g, '_');
    const underscored = upper.replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    const bare = upper.replace(/[^A-Z0-9]/g, '');
    const norm = normalizeLaunchpadSlug(s);
    return [...new Set([rawUpper, underscored, norm, bare].filter(Boolean))];
  }

  const DEX_VARIANT_SUFFIX_RE = /(?:_V\d+(?:_\d+)?|_CLMM|_CPMM|_AMM|_DLMM|_DAMM(?:_V\d+)?|_DYN\d*|_SLIPSTREAM|_WHIRLPOOL|_PRO)$/;

  function lookupFactoryRegistry(rawKey) {
    const exactKeys = factoryLookupKeys(rawKey);
    for (const k of exactKeys) {
      const hit = factoryRegistryMap.get(k);
      if (hit) return hit;
    }
    const baseKey = exactKeys.find(k => DEX_VARIANT_SUFFIX_RE.test(k));
    if (baseKey) {
      const stripped = baseKey.replace(DEX_VARIANT_SUFFIX_RE, '');
      if (stripped && stripped.length >= 3) {
        for (const k of factoryLookupKeys(stripped)) {
          const hit = factoryRegistryMap.get(k);
          if (hit) return hit;
        }
      }
    }
    return null;
  }

  function resolveFactoryLogoUrl(entry) {
    if (!entry || typeof entry !== 'object') return '';
    for (const rawCdn of [entry.logo_cdn, entry.logoCdn, entry.icon_cdn, entry.iconCdn]) {
      const u = resolveBasedbotStorageOrUrl(rawCdn);
      if (u) return u;
    }
    return sanitizeUrl(
      entry.logo || entry.logo_url || entry.logoUrl || entry.icon || entry.icon_url || entry.iconUrl
      || entry.image || entry.image_url || entry.imageUrl || ''
    );
  }

  function ingestFactoryRegistry(payload) {
    if (!payload || typeof payload !== 'object') return 0;
    if (Array.isArray(payload)) {
      let total = 0;
      const looksLikePatchArr = payload.some(el => el && typeof el === 'object' && (el.p || el.factories || el.dexes || el.s));
      if (looksLikePatchArr) {
        for (const el of payload) total += ingestFactoryRegistry(el);
        return total;
      }
    }
    const namedCandidates = [
      payload?.p?.factories?.s,
      payload?.p?.dexes?.s,
      payload?.p?.protocols?.s,
      payload?.patch?.p?.factories?.s,
      payload?.patch?.p?.dexes?.s,
      payload?.patch?.p?.protocols?.s,
      payload?.factories?.s,
      payload?.dexes?.s,
      payload?.protocols?.s,
      payload?.data?.p?.factories?.s,
      payload?.data?.p?.dexes?.s,
      payload?.data?.factories?.s,
      payload?.data?.dexes?.s,
      payload?.data?.factories,
      payload?.data?.dexes,
      payload?.data?.protocols,
      payload?.factories,
      payload?.dexes,
      payload?.protocols,
      payload?.launchpads,
      payload?.data?.s,
      payload?.s
    ];
    const fallbackCandidates = [payload?.data, payload];
    let count = 0;
    const seenCands = new Set();
    const isNumericOrUuid = s => /^(?:\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(s);
    const addEntry = (rawKey, val) => {
      if (!val || typeof val !== 'object') return;
      const rawId = val.id != null ? String(val.id).trim() : '';
      const rawK = String(rawKey || '').trim();
      const nonIdKeys = [rawK, val.key, val.factory, val.dex, val.slug, val.name]
        .map(x => String(x || '').trim())
        .filter(Boolean);
      const keySrc = nonIdKeys[0] || rawId;
      if (!keySrc) return;
      const norm = normalizeLaunchpadSlug(keySrc);
      const logoUrl = resolveFactoryLogoUrl(val);
      const name = compact(val.name || val.displayName || val.label || keySrc);
      const underscored = keySrc.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      const rec = { key: norm || underscored || keySrc.toUpperCase(), rawKey: keySrc, name, logoUrl };
      const aliasSources = [...new Set([
        keySrc,
        val.key,
        val.factory,
        val.dex,
        val.slug,
        (!isNumericOrUuid(rawId) ? rawId : '')
      ].map(x => String(x || '').trim()).filter(Boolean))];
      for (const aliasSrc of aliasSources) {
        const aliasUnderscored = aliasSrc.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
        const aliasNorm = normalizeLaunchpadSlug(aliasSrc);
        for (const k of factoryLookupKeys(aliasSrc)) {
          if (k === aliasNorm && aliasNorm !== aliasUnderscored && factoryRegistryMap.has(k)) continue;
          const prev = factoryRegistryMap.get(k);
          factoryRegistryMap.set(k, { ...(prev || {}), ...rec, logoUrl: logoUrl || prev?.logoUrl || '', name: name || prev?.name || '' });
        }
      }
      count++;
    };
    const processCandidate = cand => {
      if (!cand || typeof cand !== 'object' || seenCands.has(cand)) return 0;
      seenCands.add(cand);
      let added = 0;
      if (Array.isArray(cand)) {
        for (const item of cand) {
          const before = count;
          addEntry('', item);
          if (count > before) added++;
        }
      } else {
        const entries = Object.entries(cand);
        const looksLikeFactoryMap = entries.some(([, v]) => v && typeof v === 'object' && !Array.isArray(v)
          && ('logo_cdn' in v || 'logoCdn' in v || 'icon_cdn' in v || 'iconCdn' in v || 'logo' in v || 'logo_url' in v || 'logoUrl' in v || 'icon' in v || 'icon_url' in v || 'iconUrl' in v || 'image' in v || 'image_url' in v || 'imageUrl' in v || 'name' in v || 'slug' in v || 'id' in v));
        if (looksLikeFactoryMap) {
          for (const [k, v] of entries) {
            const before = count;
            addEntry(k, v);
            if (count > before) added++;
          }
        }
      }
      return added;
    };
    for (const cand of namedCandidates) processCandidate(cand);
    if (count === 0) {
      for (const cand of fallbackCandidates) {
        if (processCandidate(cand) > 0) break;
      }
    }
    return count;
  }

  function ensureFactoryRegistryFromStorage(force = false) {
    try {
      if (typeof localStorage === 'undefined' || typeof localStorage.length !== 'number') return 0;
      const now = Date.now();
      const lsLen = localStorage.length;
      if (!force && factoryStorageCheckedAt && (now - factoryStorageCheckedAt) < FACTORY_REGISTRY_CACHE_TTL_MS && factoryStorageCheckedLen === lsLen) {
        return 0;
      }
      factoryStorageCheckedAt = now;
      factoryStorageCheckedLen = lsLen;
      let total = 0;
      const raw = localStorage.getItem('factory_registry_delta');
      if (raw && (force || raw !== factoryStorageRawSig)) {
        factoryStorageRawSig = raw;
        const parsed = JSON.parse(raw);
        total += ingestFactoryRegistry(parsed);
      }
      return total;
    } catch {
      return 0;
    }
  }
  ensureFactoryRegistryFromStorage();

  function ensureFactoryRegistryFromApi() {
    if (typeof fetch !== 'function' || !isDomConnected(dock)) return Promise.resolve(0);
    if (factoryApiFetchInFlight) return factoryApiFetchInFlight;
    const now = Date.now();
    if (lastFactoryApiFetchAt && (now - lastFactoryApiFetchAt) < 60000) return Promise.resolve(0);
    lastFactoryApiFetchAt = now;
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    factoryApiFetchInFlight = fetch(`${origin}/api/registry/factories`, { credentials: 'include' })
      .then(res => (res && res.ok ? res.json() : null))
      .then(json => {
        const ingested = json ? ingestFactoryRegistry(json) : 0;
        if (ingested > 0 && isDomConnected(dock)) {
          refreshAllOpenTokenViews();
          pollAll('fav');
          pollAll('recent');
        }
        return ingested;
      })
      .catch(() => 0)
      .finally(() => {
        factoryApiFetchInFlight = null;
      });
    return factoryApiFetchInFlight;
  }

  function decodeImageSrcHint(rawSrc = '') {
    const s = String(rawSrc || '').trim();
    if (!s) return '';
    try {
      if (s.includes('/_next/image')) {
        const u = new URL(s, BASEDBOT_ORIGIN);
        const inner = u.searchParams.get('url');
        if (inner) return decodeURIComponent(inner);
      }
    } catch {}
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  }

  function inferLaunchpadFromIconUrl(url) {
    const s = decodeImageSrcHint(url).toLowerCase();
    if (!s) return '';
    for (const [alias, canonical] of Object.entries(LAUNCHPAD_ALIAS_MAP)) {
      const cleanAlias = alias.replace(/\./g, '');
      if (new RegExp(`(?:^|[/._-])${escapeRe(cleanAlias)}(?:[/._-]|\\.(?:png|svg|webp|jpg|jpeg)|$)`, 'i').test(s)) {
        return canonical;
      }
    }
    const dexFile = s.match(/\/(?:logos\/)?dex\/([a-z0-9_.-]+?)\.(?:png|svg|webp|jpg|jpeg)(?:[?#].*)?$/i);
    if (dexFile && dexFile[1]) {
      return normalizeLaunchpadSlug(dexFile[1]);
    }
    return '';
  }

  function resolveBasedbotLaunchpad(raw) {
    if (!raw || typeof raw !== 'object') return { launchpad: '', launchpadIcon: '' };
    ensureFactoryRegistryFromStorage();

    const nestedTok = (raw.token && typeof raw.token === 'object')
      ? raw.token
      : ((raw.baseToken && typeof raw.baseToken === 'object') ? raw.baseToken : null);
    const firstPool = (Array.isArray(raw.pools) && raw.pools.length && typeof raw.pools[0] === 'object') ? raw.pools[0] : null;
    const isLaunchpadTrue = Boolean(raw.is_launchpad === true || raw.isLaunchpad === true || nestedTok?.is_launchpad === true || nestedTok?.isLaunchpad === true);
    const isLaunchpadFalse = raw.is_launchpad === false || raw.isLaunchpad === false;

    const pickStrOrObj = v => {
      if (!v) return { slug: '', icon: '' };
      if (typeof v === 'string') return { slug: v.trim(), icon: '' };
      if (typeof v === 'object') {
        return {
          slug: String(v.id || v.slug || v.key || v.name || '').trim(),
          icon: resolveFactoryLogoUrl(v)
        };
      }
      return { slug: '', icon: '' };
    };

    let rawSlug = '';
    let hasExplicitFactory = false;
    let directIcon = '';
    for (const iconCand of [
      raw.launchpad_icon, raw.launchpadIcon, raw.launchpad_logo, raw.launchpadLogo,
      raw.factory_logo, raw.factoryLogo, raw.factory_icon, raw.factoryIcon,
      raw.dex_logo, raw.dexLogo, raw.dex_icon, raw.dexIcon,
      raw.protocol_logo, raw.protocolLogo, raw.protocol_icon, raw.protocolIcon,
      nestedTok?.launchpad_icon, nestedTok?.launchpadIcon, nestedTok?.factory_logo, nestedTok?.factoryLogo,
      nestedTok?.dex_logo, nestedTok?.dexLogo, nestedTok?.dex_icon, nestedTok?.dexIcon,
      firstPool?.dex_logo, firstPool?.dexLogo, firstPool?.logo, firstPool?.icon
    ]) {
      const resolved = resolveBasedbotStorageOrUrl(iconCand);
      if (resolved) { directIcon = resolved; break; }
    }

    for (const field of [
      raw.factory, raw.factory_id, raw.factoryId, raw.factory_name, raw.factoryName,
      raw.launchpad, raw.launchpad_id, raw.launchpadId, raw.launchpad_platform, raw.launchpadPlatform, raw.launch_platform, raw.launchPlatform,
      nestedTok?.factory, nestedTok?.factory_id, nestedTok?.factoryId, nestedTok?.launchpad, nestedTok?.launchpad_platform, nestedTok?.launchpadPlatform, nestedTok?.launch_platform,
      firstPool?.factory
    ]) {
      const got = pickStrOrObj(field);
      if (got.slug && !rawSlug) {
        rawSlug = got.slug;
        hasExplicitFactory = true;
      }
      if (got.icon && !directIcon) directIcon = got.icon;
    }

    if (!rawSlug && !isLaunchpadFalse) {
      const poolType = String(raw.pool_type || raw.poolType || nestedTok?.pool_type || nestedTok?.poolType || firstPool?.pool_type || firstPool?.poolType || '').trim();
      if (poolType) {
        const normPool = normalizeLaunchpadSlug(poolType);
        if (Object.hasOwn(LAUNCHPAD_BADGE_SPECS, normPool) || Boolean(lookupFactoryRegistry(poolType)?.logoUrl)
          || /(?:launchpad|meme|pump|clanker|four|noxa|nad|bags|moonshot|believe|bonk|torch|zora|basemint)/i.test(poolType)) {
          rawSlug = poolType;
          hasExplicitFactory = true;
        }
      }
    }

    if (!rawSlug) {
      for (const field of [
        raw.dex, raw.dex_id, raw.dexId, raw.dex_name, raw.dexName, raw.main_pool_dex, raw.mainPoolDex, raw.pool_dex, raw.poolDex,
        raw.protocol, raw.protocol_id, raw.protocolId, raw.platform, raw.source, raw.exchange, raw.amm,
        nestedTok?.dex, nestedTok?.dex_id, nestedTok?.dexId, nestedTok?.protocol, nestedTok?.main_pool_dex,
        firstPool?.dex, firstPool?.dex_id, firstPool?.protocol
      ]) {
        const got = pickStrOrObj(field);
        if (!got.slug && !got.icon) continue;
        if (got.icon && !directIcon) directIcon = got.icon;
        const regHit = got.slug ? lookupFactoryRegistry(got.slug) : null;
        const normCand = got.slug ? normalizeLaunchpadSlug(got.slug) : '';
        if (directIcon || (regHit && regHit.logoUrl)) {
          rawSlug = got.slug;
          break;
        }
        if (isLaunchpadTrue && normCand && Object.hasOwn(LAUNCHPAD_BADGE_SPECS, normCand)) {
          rawSlug = got.slug;
          break;
        }
      }
    }

    if (!rawSlug && directIcon) {
      rawSlug = inferLaunchpadFromIconUrl(directIcon);
    }

    const regEntry = rawSlug ? lookupFactoryRegistry(rawSlug) : null;
    const launchpad = rawSlug ? (regEntry?.key || normalizeLaunchpadSlug(rawSlug)) : '';
    const launchpadIcon = directIcon || regEntry?.logoUrl || '';
    if (isLaunchpadFalse && !hasExplicitFactory && !launchpadIcon) {
      return { launchpad: '', launchpadIcon: '' };
    }
    return { launchpad, launchpadIcon };
  }

  function extractBasedbotDexHint(raw) {
    if (!raw || typeof raw !== 'object') return '';
    const nestedTok = (raw.token && typeof raw.token === 'object')
      ? raw.token
      : ((raw.baseToken && typeof raw.baseToken === 'object') ? raw.baseToken : null);
    const firstPool = (Array.isArray(raw.pools) && raw.pools.length && typeof raw.pools[0] === 'object') ? raw.pools[0] : null;
    for (const v of [
      raw.factory, raw.factory_id, raw.factoryId, raw.launchpad, raw.launchpad_platform, raw.launch_platform,
      raw.dex, raw.dex_id, raw.dexId, raw.dex_name, raw.dexName, raw.main_pool_dex, raw.mainPoolDex, raw.pool_dex, raw.poolDex,
      raw.protocol, raw.protocol_id, raw.protocolId, raw.platform, raw.exchange, raw.amm,
      nestedTok?.factory, nestedTok?.launchpad, nestedTok?.dex, nestedTok?.dex_id, nestedTok?.main_pool_dex, nestedTok?.protocol,
      firstPool?.factory, firstPool?.dex, firstPool?.dex_id, firstPool?.protocol
    ]) {
      const s = typeof v === 'string'
        ? v.trim()
        : (v && typeof v === 'object' ? String(v.id || v.key || v.slug || v.name || '').trim() : '');
      if (s && !/^(?:null|undefined|none|false|unknown)$/i.test(s)) return s;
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

  // BasedBot native wallet avatar: https image_url first, then native emoji (trackerBoot:w:<uid>)
  function sanitizeWalletImageUrl(raw) {
    const safe = sanitizeUrl(raw);
    return /^https:\/\//i.test(safe) ? safe : '';
  }

  function cleanWalletEmoji(raw) {
    if (typeof raw !== 'string') return '';
    const s = raw.trim();
    if (!s || s.length > 16 || /[A-Za-z0-9<>&"'`\\/\s]/.test(s)) return '';
    return s;
  }

  function stripLeadingWalletEmoji(text, emoji, fallback = '') {
    const str = String(text || '');
    if (!emoji || !str.startsWith(emoji)) return str;
    const rest = str.slice(emoji.length).replace(/^\s+/, '');
    return rest || fallback || str;
  }

  function invalidateTrackedWalletsCache() {
    trackedWalletsCache = null;
    trackedWalletsCacheAt = 0;
    trackedWalletsCacheLen = -1;
  }

  function readBasedbotTrackedWallets() {
    try {
      if (typeof localStorage === 'undefined' || typeof localStorage.length !== 'number') {
        return { addresses: [], walletMap: new Map(), groupNames: new Set() };
      }
      const now = Date.now();
      const lsLen = localStorage.length;
      if (trackedWalletsCache && (now - trackedWalletsCacheAt) < TRACKED_WALLETS_CACHE_TTL_MS && trackedWalletsCacheLen === lsLen) {
        return trackedWalletsCache;
      }
      const addresses = [];
      const seen = new Set();
      const walletMap = new Map();
      const groupNames = new Set();
      const collectGroups = list => {
        if (!Array.isArray(list)) return;
        for (const g of list) {
          if (!g || typeof g !== 'object') continue;
          const gn = compact(g.name || g.label || g.title || g.groupName || '').toLowerCase();
          if (gn) groupNames.add(gn);
        }
      };
      for (let i = 0; i < lsLen; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (k.startsWith('trackerBoot:g:')) {
          try {
            const parsedG = JSON.parse(localStorage.getItem(k) || 'null');
            const gRows = Array.isArray(parsedG?.d)
              ? parsedG.d
              : (Array.isArray(parsedG?.d?.groups)
                ? parsedG.d.groups
                : (Array.isArray(parsedG?.groups) ? parsedG.groups : (Array.isArray(parsedG) ? parsedG : [])));
            collectGroups(gRows);
          } catch {}
          continue;
        }
        if (!k.startsWith('trackerBoot:w:')) continue;
        try {
          const parsed = JSON.parse(localStorage.getItem(k) || 'null');
          if (Array.isArray(parsed?.d?.groups)) collectGroups(parsed.d.groups);
          if (Array.isArray(parsed?.groups)) collectGroups(parsed.groups);
          const rows = Array.isArray(parsed?.d)
            ? parsed.d
            : (Array.isArray(parsed?.d?.wallets)
              ? parsed.d.wallets
              : (Array.isArray(parsed?.d?.items)
                ? parsed.d.items
                : (Array.isArray(parsed?.wallets)
                  ? parsed.wallets
                  : (Array.isArray(parsed) ? parsed : []))));
          for (const w of rows) {
            if (!w || typeof w !== 'object') continue;
            const gName = compact(w.groupName || w.group_name || w.group?.name || '').toLowerCase();
            if (gName) groupNames.add(gName);
            const singleAddr = w.address || w.walletAddress || w.wallet_address || '';
            const addrs = Array.isArray(w.addresses) && w.addresses.length ? w.addresses : (singleAddr ? [singleAddr] : []);
            const emoji = cleanWalletEmoji(w.emoji);
            const rawName = compact(w.label || w.name || w.remark || '');
            const hasCustomLabel = Boolean(rawName);
            const label = compact((emoji ? (emoji + ' ') : '') + rawName) || shortAddr(addrs[0] || '');
            const avatar = sanitizeWalletImageUrl(w.image_url || w.imageUrl || w.avatar || '');
            for (const a of addrs) {
              const cleanA = String(a || '').trim();
              if (!cleanA) continue;
              const normA = /^0x/i.test(cleanA) ? cleanA.toLowerCase() : cleanA;
              if (!seen.has(normA)) {
                seen.add(normA);
                addresses.push(cleanA);
              }
              walletMap.set(normA, { address: cleanA, label, avatar, emoji, hasCustomLabel });
            }
          }
        } catch {}
      }
      const res = { addresses, walletMap, groupNames };
      trackedWalletsCache = res;
      trackedWalletsCacheAt = now;
      trackedWalletsCacheLen = lsLen;
      return res;
    } catch {}
    return { addresses: [], walletMap: new Map(), groupNames: new Set() };
  }

  const X_HANDLE_NON_KEYS = new Set([
    'version', 'v', 'updatedat', 'updated_at', 'enabled', 'paused', 'filters', 'mode',
    'view', 'quickbuy', 'quick_buy', 'quickbuymode', 'quick_buy_mode', 'handles',
    'followedhandles', 'followinghandles', 'accounts', 'socials', 'followedaccounts',
    'xhandles', 'default', 'defaults', 'settings', 'prefs', 'config'
  ]);
  const X_HANDLE_ARRAY_FIELDS = ['handles', 'followedHandles', 'followingHandles', 'accounts', 'socials', 'followedAccounts', 'xHandles', 'verified', 'usernames', 'following', 'subscriptions', 'items', 'list', 'records'];
  const FOLLOWED_X_HANDLES_TTL_MS = 7 * 24 * 60 * 60 * 1000;
  const runtimeFollowedXHandles = new Set();
  let runtimeFollowedXHandlesKnown = false;
  let runtimeFollowedXHandlesAuthoritative = false;
  let lastEmptyScXtrackerRaw = '';
  let lastFollowedMeSyncAt = 0;
  let lastAuthoritativeEmptyAt = 0;
  let lastFollowedMeSyncFailed = false;

  function normalizeXHandle(raw) {
    let s = '';
    if (raw && typeof raw === 'object') {
      const t = String(raw.type || '').trim().toLowerCase();
      if (t && t !== 'x' && t !== 'twitter') return '';
      s = String(raw.arobase || raw.handle || raw.username || raw.x_username || raw.x_handle || raw.twitterHandle || raw.screenName || raw.screen_name || raw.account || raw.xHandle || '');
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
    const extractFromArr = arr => {
      if (arr.length === 0) return [];
      const first = arr[0];
      if (typeof first === 'string') return arr.map(normalizeXHandle).filter(Boolean);
      if (!first || typeof first !== 'object') return null;
      const hasHandleKey = 'arobase' in first || 'tracker_only' in first
        || 'x_username' in first || 'x_handle' in first || 'twitterHandle' in first || 'xHandle' in first
        || (('username' in first || 'handle' in first || 'screenName' in first || 'screen_name' in first || 'account' in first)
          && !('text' in first) && !('tweetUrl' in first) && !('author' in first) && !('body' in first));
      if (!hasHandleKey) {
        return null;
      }
      return arr.map(normalizeXHandle).filter(Boolean);
    };
    if (Array.isArray(body)) return extractFromArr(body);
    const sources = [body, body.data, body.result, body.payload, body.data?.user, body.user, body.me, body.profile].filter(x => x && typeof x === 'object');
    for (const src of sources) {
      if (Array.isArray(src)) {
        const arrOut = extractFromArr(src);
        if (arrOut !== null) return arrOut;
        continue;
      }
      if (Array.isArray(src.verified) || Array.isArray(src.unseen)) {
        const merged = [...(Array.isArray(src.verified) ? src.verified : []), ...(Array.isArray(src.unseen) ? src.unseen : [])];
        return merged.map(normalizeXHandle).filter(Boolean);
      }
      for (const field of X_HANDLE_ARRAY_FIELDS) {
        if (Array.isArray(src[field])) {
          return src[field].map(normalizeXHandle).filter(Boolean);
        }
      }
    }
    return null;
  }

  function persistFollowedXHandles(list) {
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
        localStorage.setItem(FOLLOWED_X_HANDLES_KEY, JSON.stringify({ ts: Date.now(), handles: Array.isArray(list) ? list : [] }));
      }
    } catch {}
  }

  function readScXtrackerSnapshot() {
    const out = [];
    let raw = '';
    try {
      if (typeof sessionStorage !== 'undefined' && typeof sessionStorage.getItem === 'function') {
        raw = sessionStorage.getItem('sc:xtracker:data') || '';
        if (raw) {
          const parsedSc = JSON.parse(raw);
          const scData = parsedSc?.d && typeof parsedSc.d === 'object' ? parsedSc.d : parsedSc;
          const dHandles = scData?.handles || scData?.followedHandles || scData?.accounts || scData?.verified || scData?.following || scData?.xHandles || scData?.usernames;
          if (Array.isArray(dHandles) && dHandles.length > 0) {
            for (const entry of dHandles) {
              const h = normalizeXHandle(entry);
              if (h) out.push(h);
            }
          }
          if (Array.isArray(scData?.followedTweets) && scData.followedTweets.length) {
            for (const tw of scData.followedTweets) {
              const h = normalizeXHandle(tw?.handle || tw?.author || tw?.username || '');
              if (h) out.push(h);
            }
          }
        }
      }
    } catch {}
    return { raw, handles: out };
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
    if (replace) {
      if (runtimeFollowedXHandles.size === 0) {
        lastEmptyScXtrackerRaw = readScXtrackerSnapshot().raw;
      } else {
        lastEmptyScXtrackerRaw = '';
      }
    } else if (runtimeFollowedXHandles.size > 0) {
      lastEmptyScXtrackerRaw = '';
    }
    if (known) {
      runtimeFollowedXHandlesKnown = true;
      if (replace || runtimeFollowedXHandles.size > 0) {
        persistFollowedXHandles([...runtimeFollowedXHandles]);
      }
    }
    return [...runtimeFollowedXHandles];
  }

  function readBasedbotFollowedXHandles() {
    if (runtimeFollowedXHandlesAuthoritative) {
      if (runtimeFollowedXHandles.size === 0) {
        const scSnap = readScXtrackerSnapshot();
        if (scSnap.raw && scSnap.raw !== lastEmptyScXtrackerRaw && scSnap.handles.length > 0) {
          for (const h of scSnap.handles) runtimeFollowedXHandles.add(h);
          lastEmptyScXtrackerRaw = '';
          lastAuthoritativeEmptyAt = 0;
          persistFollowedXHandles([...runtimeFollowedXHandles]);
        }
      }
      return {
        handles: [...runtimeFollowedXHandles],
        handleSet: new Set(runtimeFollowedXHandles),
        hasKnown: true
      };
    }
    const handleSet = new Set(runtimeFollowedXHandles);
    let hasStorageList = false;
    const scSnap = readScXtrackerSnapshot();
    if (scSnap.handles.length > 0) {
      hasStorageList = true;
      for (const h of scSnap.handles) handleSet.add(h);
    }
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
        const cachedRaw = localStorage.getItem(FOLLOWED_X_HANDLES_KEY);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          const ts = Number(cached?.ts) || 0;
          if (cached && Array.isArray(cached.handles) && cached.handles.length > 0 && (!ts || Date.now() - ts < FOLLOWED_X_HANDLES_TTL_MS)) {
            for (const entry of cached.handles) {
              const h = normalizeXHandle(entry);
              if (h) {
                hasStorageList = true;
                handleSet.add(h);
              }
            }
          }
        }
        const prefsRaw = localStorage.getItem('x_tracker_handle_prefs');
        if (prefsRaw) {
          const parsed = JSON.parse(prefsRaw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            for (const entry of parsed) {
              const h = normalizeXHandle(entry);
              if (h) {
                hasStorageList = true;
                handleSet.add(h);
              }
            }
          } else if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            let foundExplicitArr = false;
            for (const field of X_HANDLE_ARRAY_FIELDS) {
              if (Array.isArray(parsed[field])) {
                foundExplicitArr = true;
                for (const entry of parsed[field]) {
                  const h = normalizeXHandle(entry);
                  if (h) {
                    hasStorageList = true;
                    handleSet.add(h);
                  }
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
                for (const entry of parsedFilters[field]) {
                  const h = normalizeXHandle(entry);
                  if (h) {
                    hasStorageList = true;
                    handleSet.add(h);
                  }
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
    const followed = handleSetOverride ? { handleSet: handleSetOverride, hasKnown: true } : readBasedbotFollowedXHandles();
    const hSet = followed.handleSet;
    const hasHandles = Boolean(hSet && hSet.size > 0);
    return items.filter(it => {
      if (!it || typeof it !== 'object' || it.kind !== 'twitter') return false;
      const h = extractNormalizedItemHandle(it);
      if (hasHandles) return Boolean(h && hSet.has(h));
      if (followed.hasKnown) return false;
      const src = String(it.followedSource || '');
      return it.mineVerified === true && (src === 'x_tracker' || src === 'followed_api' || src === 'dom');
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
    if (!t) return;
    const list = Array.isArray(pools) ? pools : (pools && typeof pools === 'object' ? [pools] : []);
    if (!list.length) return;
    for (const p of list) {
      let poolAddr = '';
      if (typeof p === 'string') {
        poolAddr = p.trim();
      } else if (p && typeof p === 'object') {
        poolAddr = String(p.pool_address || p.poolAddress || p.pair_address || p.pairAddress || p.poolId || p.pool_id || p.pairId || p.address || p.id || '').trim();
      }
      if (poolAddr) recordPoolTokenMapping(chain, poolAddr, t);
    }
  }

  function seedPoolsFromRecord(chain, tokenAddr, rec) {
    const t = String(tokenAddr || '').trim();
    if (!t || !rec || typeof rec !== 'object') return;
    const singlePool = String(
      rec.pool_address || rec.poolAddress || rec.pair_address || rec.pairAddress
      || rec.main_pool_address || rec.mainPoolAddress
      || rec.pool?.address || rec.pool?.pool_address || rec.pool?.poolAddress
      || rec.pair?.address || rec.pair?.pair_address || rec.pair?.pairAddress || ''
    ).trim();
    if (singlePool) recordPoolTokenMapping(chain, singlePool, t);
    if (rec.pools) seedPoolsFromTokenMeta(chain, t, rec.pools);
    if (rec.pairs) seedPoolsFromTokenMeta(chain, t, rec.pairs);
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
    const isTrackKind = item.kind === 'track';
    if (!meta) {
      if (!isTrackKind && !isNonEmptyVal(item.launchpadIcon) && (isNonEmptyVal(item.launchpad) || isNonEmptyVal(item.dexHint))) {
        const regLp = resolveBasedbotLaunchpad({
          ...(isNonEmptyVal(item.launchpad) ? { launchpad: item.launchpad } : {}),
          ...(isNonEmptyVal(item.dexHint) ? { dex: item.dexHint } : {})
        });
        if (regLp.launchpadIcon) {
          return {
            ...item,
            launchpad: item.launchpad || regLp.launchpad,
            launchpadIcon: regLp.launchpadIcon
          };
        }
      }
      return item;
    }
    const next = { ...item };
    const isMonitorKind = next.kind === 'monitor' || (Array.isArray(next.wallets) && next.wallets.length > 0);
    const short = shortAddr(addr);
    if (!isTrackKind && (!isNonEmptyVal(next.title) || next.title === short) && isNonEmptyVal(meta.title)) next.title = meta.title;
    if (isTrackKind && (!isNonEmptyVal(next.symbol) || next.symbol === short) && isNonEmptyVal(meta.title)) next.symbol = meta.title;
    if (isTrackKind && (!isNonEmptyVal(next.mc) || next.mc === '—') && isNonEmptyVal(meta.mc)) next.mc = meta.mc;
    if (isTrackKind && !isNonEmptyVal(next.tokenAvatar) && isNonEmptyVal(meta.avatar)) next.tokenAvatar = meta.avatar;
    if (!isTrackKind) {
      if (!isNonEmptyVal(next.avatar) && isNonEmptyVal(meta.avatar)) {
        next.avatar = meta.avatar;
      } else if (
        isNonEmptyVal(meta.domAvatar)
        && isSynthesizedBasedbotUuidIcon(next.avatar)
        && decodeImageSrcHint(meta.domAvatar) !== decodeImageSrcHint(next.avatar)
      ) {
        if (!isNonEmptyVal(next.fallbackAvatar)) next.fallbackAvatar = next.avatar;
        next.avatar = meta.domAvatar;
      } else if (
        isNonEmptyVal(meta.avatar)
        && meta.avatar !== next.avatar
        && !isNonEmptyVal(next.fallbackAvatar)
      ) {
        next.fallbackAvatar = meta.avatar;
      }
      if (!isNonEmptyVal(next.fallbackAvatar) && isNonEmptyVal(meta.fallbackAvatar) && meta.fallbackAvatar !== next.avatar) {
        next.fallbackAvatar = meta.fallbackAvatar;
      }
    }

    if (!isTrackKind) {
      const metaMcAt = Number(meta.mcAt) || 0;
      const itemMcAt = Number(next.mcAt) || 0;
      if (isNonEmptyVal(meta.mc) && (!isNonEmptyVal(next.mc) || metaMcAt > itemMcAt)) {
        next.mc = meta.mc;
        if (metaMcAt > itemMcAt) next.mcAt = metaMcAt;
      }
      const metaPriceAt = Number(meta.priceAt) || 0;
      const itemPriceAt = Number(next.priceAt) || 0;
      const metaPriceStr = isNonEmptyVal(meta.price)
        ? meta.price
        : ((Number.isFinite(Number(meta.priceNum)) && Number(meta.priceNum) > 0) ? formatCompactPriceUsd(Number(meta.priceNum)) : '');
      if (isNonEmptyVal(metaPriceStr) && (!isNonEmptyVal(next.price) || metaPriceAt > itemPriceAt)) {
        next.price = metaPriceStr;
        if (Number.isFinite(Number(meta.priceNum)) && Number(meta.priceNum) > 0) next.priceNum = Number(meta.priceNum);
        if (metaPriceAt > itemPriceAt) next.priceAt = metaPriceAt;
      } else if (!isNonEmptyVal(next.price) && Number.isFinite(Number(next.priceNum)) && Number(next.priceNum) > 0) {
        next.price = formatCompactPriceUsd(Number(next.priceNum));
      }
      if (!isNonEmptyVal(next.dexHint) && isNonEmptyVal(meta.dexHint)) next.dexHint = meta.dexHint;
      if (!isNonEmptyVal(next.launchpad) && isNonEmptyVal(meta.launchpad)) next.launchpad = meta.launchpad;
      if (!isNonEmptyVal(next.launchpadIcon) && isNonEmptyVal(meta.launchpadIcon)) next.launchpadIcon = meta.launchpadIcon;
      if (!isNonEmptyVal(next.launchpadIcon) && (isNonEmptyVal(next.launchpad) || isNonEmptyVal(next.dexHint))) {
        const regLp = resolveBasedbotLaunchpad({
          ...(isNonEmptyVal(next.launchpad) ? { launchpad: next.launchpad } : {}),
          ...(isNonEmptyVal(next.dexHint) ? { dex: next.dexHint } : {})
        });
        if (regLp.launchpad && !isNonEmptyVal(next.launchpad)) next.launchpad = regLp.launchpad;
        if (regLp.launchpadIcon) next.launchpadIcon = regLp.launchpadIcon;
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
    } else {
      const metaPctAt = Number(meta.pctAt) || 0;
      const itemPctAt = Number(next.pctAt) || 0;
      const pctCanOverride = metaPctAt > itemPctAt;
      if (isNonEmptyVal(meta.pct24h) && (!isNonEmptyVal(next.pct24h) || pctCanOverride)) {
        const spec24 = resolveReal24hPctSpec(meta.pct24hNum ?? meta.pct24h);
        if (spec24) {
          next.pct24h = spec24.text;
          next.pct24hNum = spec24.num;
          if (pctCanOverride) next.pctAt = metaPctAt;
        }
      }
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
    const singleTok = container.token && typeof container.token === 'object' && !Array.isArray(container.token)
      ? container.token
      : null;
    const directAddr = String(
      container.address || container.tokenAddress || container.token_address
      || container.baseAddress || container.base_address || container.mint || container.ca
      || singleTok?.address || singleTok?.tokenAddress || singleTok?.token_address || ''
    ).trim();
    if (directAddr) {
      out.push({ addrHint: directAddr, raw: singleTok ? { ...container, ...singleTok } : container, chainHint });
      return out;
    }
    for (const [k, v] of Object.entries(container)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        const hasOwnAddr = Boolean(v.address || v.tokenAddress || v.token_address || v.baseAddress || v.base_address || v.mint || v.ca || v.addr);
        if (hasOwnAddr || !/^(?:stats|metrics|market|market_info|marketInfo|token|token_info|tokenInfo|pair|pools|summary|data|meta|links|socials|audit|security)$/i.test(String(k || ''))) {
          out.push({ addrHint: k, raw: v, chainHint });
        }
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

  let lastMetaStamp = 0;
  function nextMetaStamp() {
    const n = Date.now();
    lastMetaStamp = n > lastMetaStamp ? n : (lastMetaStamp + 1);
    return lastMetaStamp;
  }

  function ingestBasedbotTokenMeta(body, chainHint = '', opts = {}) {
    const entries = extractEntriesFromMetaPayload(body, chainHint);
    if (!entries.length) return 0;
    const now = nextMetaStamp();
    const touchedCollector = opts?.touched instanceof Set ? opts.touched : new Set();
    let count = 0;
    const persistBatch = [];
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
      if (addr) seedPoolsFromRecord(ch, addr, raw);
      const k1 = normalizeMetaKey(ch, addr);
      const k2 = normalizeMetaKey('', addr);
      const prevMeta = (k1 && basedbotTokenMeta.get(k1)) || (k2 && basedbotTokenMeta.get(k2)) || {};

      const mcRaw = raw.mc ?? raw.marketCap ?? raw.market_cap ?? raw.market_cap_usd ?? raw.marketCapUsd ?? raw.fdv ?? raw.mcap;
      const mcNum = (mcRaw !== undefined && mcRaw !== null && typeof mcRaw !== 'boolean' && !/^\$/.test(String(mcRaw).trim()))
        ? Number(mcRaw)
        : NaN;
      const priceNum = extractPriceUsdFromRecord(raw);
      const price = (Number.isFinite(priceNum) && priceNum > 0) ? formatCompactPriceUsd(priceNum) : '';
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
      let p24 = parsePctValue(
        raw.pct24h ?? raw.priceChange24h ?? raw.price_change_24h
        ?? raw.price_change_percent_24h ?? raw.priceChangePercent24h ?? raw.price_change_percentage_24h
        ?? raw.percent_24h ?? raw.pct_24h ?? raw.change24h ?? raw.change_24h ?? raw.h24 ?? raw.chg24h
        ?? raw.change_pct_24h ?? raw.price_24h_change
        ?? raw.metrics?.['24h'] ?? raw.stats?.priceChange24h ?? raw.stats?.price_change_24h
        ?? (Array.isArray(raw.pools) ? raw.pools[0]?.price_change_24h : undefined)
        ?? raw.price_change ?? raw.change
      );
      if (p24 === null) {
        const rawP24 = Number(raw.price_24h ?? raw.price24h);
        if (Number.isFinite(rawP24) && rawP24 > 0 && Number.isFinite(priceNum) && priceNum > 0) {
          p24 = ((priceNum - rawP24) / rawP24) * 100;
        }
      }
      const pct5m = p5 !== null ? formatPct(p5) : '';
      const pct1h = p1h !== null ? formatPct(p1h) : '';
      const pct24h = p24 !== null ? formatPct(p24) : '';
      const { launchpad, launchpadIcon } = resolveBasedbotLaunchpad(raw);
      const dexHint = !launchpadIcon ? extractBasedbotDexHint(raw) : '';
      let resolvedAv = resolveBasedbotTokenIcon(raw);
      let fallbackAv = '';
      if (resolvedAv && isSynthesizedBasedbotUuidIcon(resolvedAv) && isNonEmptyVal(prevMeta.avatar) && !isSynthesizedBasedbotUuidIcon(prevMeta.avatar)) {
        fallbackAv = resolvedAv;
        resolvedAv = prevMeta.avatar;
      } else if (resolvedAv && isNonEmptyVal(prevMeta.avatar) && prevMeta.avatar !== resolvedAv && !isSynthesizedBasedbotUuidIcon(prevMeta.avatar)) {
        fallbackAv = prevMeta.avatar;
      }
      const metaObj = {
        chain: ch,
        addr,
        title: compact(raw.symbol || raw.ticker || raw.name || raw.tokenSymbol || raw.token_symbol || raw.token_name || ''),
        avatar: resolvedAv,
        fallbackAvatar: fallbackAv,
        launchpad,
        launchpadIcon,
        dexHint,
        fromDomOnly: false,
        mc,
        price,
        pct5m,
        pct1h,
        pct24h,
        ...(p24 !== null ? { pct24hNum: p24 } : {}),
        pct: pct24h
      };
      const prevMcAt = Number(prevMeta.mcAt) || 0;
      const prevPriceAt = Number(prevMeta.priceAt) || 0;
      const prevPctAt = Number(prevMeta.pctAt) || 0;
      if (Number.isFinite(priceNum) && priceNum > 0) metaObj.priceNum = priceNum;
      if (isNonEmptyVal(price)) {
        const priceChanged = price !== prevMeta.price || (Number.isFinite(priceNum) && priceNum !== prevMeta.priceNum);
        metaObj.priceAt = priceChanged ? Math.max(now, prevPriceAt + 1) : Math.max(now, prevPriceAt);
      }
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
      if (isNonEmptyVal(metaObj.pct24h)) {
        persistBatch.push({ chain: ch, addr, pct24h: metaObj.pct24h, pct24hNum: p24 });
      }
      count++;
    }
    if (persistBatch.length) persistMetrics24hBatch(persistBatch);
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
      if (!opts?.touched && isDomConnected(dock) && touchedCollector.size > 0) {
        if (opts?.immediate) refreshAllOpenTokenViews(touchedCollector);
        else scheduleWsTokenViewsRefresh(touchedCollector);
      }
    }
    return count;
  }

  function parseBasedbotTokensPayload(body, chainHint = '', timeframe = '24h') {
    let arr = extractArrayFromPayload(body);
    if (!arr) {
      const mapEntries = extractEntriesFromMetaPayload(body, chainHint);
      if (mapEntries.length) {
        arr = mapEntries.map(e => (e.addrHint && !e.raw.address && !e.raw.tokenAddress && !e.raw.token_address
          ? { ...e.raw, address: e.addrHint }
          : e.raw));
      }
    }
    if (!arr) return null;
    const tf = TOKEN_SORT_PERIODS.includes(timeframe) ? timeframe : '24h';
    const out = [];
    const seen = new Set();
    for (const raw of arr) {
      if (!raw || typeof raw !== 'object') continue;
      let tok = raw;
      if (raw.token && typeof raw.token === 'object') {
        tok = { ...raw };
        for (const [tk, tv] of Object.entries(raw.token)) {
          if (tv !== null && tv !== undefined && tv !== '') tok[tk] = tv;
        }
        tok.token = raw.token;
      }
      const chainRaw = tok.chain || tok.chainSlug || tok.chain_slug || tok.network || tok.chainId || tok.chain_id || chainHint;
      const chain = normalizeBasedbotChainKey(chainRaw) || normalizeBasedbotChainKey(chainHint);
      if (chain && tok.chainId && Number.isFinite(Number(tok.chainId))) {
        recordDiscoveredChainId(chain, tok.chainId);
      }
      let addr = String(tok.address || tok.tokenAddress || tok.token_address || tok.baseAddress || tok.base_address || tok.mint || tok.ca || tok.contract || tok.addr || tok.pair?.baseToken?.address || '').trim();
      const poolAddr = String(tok.pool_address || tok.poolAddress || tok.pair_address || tok.pairAddress || tok.main_pool_address || tok.pair?.address || '').trim();
      const mappedTok = addr ? resolvePoolTokenMapping(chain, addr) : null;
      if (mappedTok) addr = mappedTok.addr;
      if (addr) seedPoolsFromRecord(chain, addr, tok);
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
      let p24 = parsePctValue(
        tok.pct24h ?? tok.priceChange24h
        ?? tok.price_change_percent_24h ?? tok.priceChangePercent24h ?? tok.price_change_percentage_24h
        ?? tok.percent_24h ?? tok.pct_24h ?? tok.change24h ?? tok.change_24h ?? tok.h24 ?? tok.chg24h
        ?? tok.change_pct_24h ?? tok.price_24h_change
        ?? tok.metrics?.['24h'] ?? tok.stats?.priceChange24h ?? tok.stats?.price_change_24h
        ?? (Array.isArray(tok.pools) ? tok.pools[0]?.price_change_24h : undefined)
      );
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
      if (p24 === null) {
        const rawP24 = Number(tok.price_24h ?? tok.price24h);
        const curP = extractPriceUsdFromRecord(tok);
        if (Number.isFinite(rawP24) && rawP24 > 0 && Number.isFinite(curP) && curP > 0) {
          p24 = ((curP - rawP24) / rawP24) * 100;
        }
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
      const { launchpad, launchpadIcon } = resolveBasedbotLaunchpad(tok);
      const dexHint = !launchpadIcon ? extractBasedbotDexHint(tok) : '';
      const priceNum = extractPriceUsdFromRecord(tok);
      const price = (Number.isFinite(priceNum) && priceNum > 0) ? formatCompactPriceUsd(priceNum) : '';
      const parsedAt = nextMetaStamp();

      out.push(enrichTokenItem({
        kind: 'token',
        id: key,
        chain,
        addr,
        title: title || shortAddr(addr),
        href,
        avatar,
        launchpad,
        launchpadIcon,
        ...(dexHint ? { dexHint } : {}),
        mc,
        mcAt: mc ? parsedAt : 0,
        price,
        ...(Number.isFinite(priceNum) && priceNum > 0 ? { priceNum, priceAt: parsedAt } : {}),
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
      const chain = normalizeBasedbotChainKey(raw.chain || raw.chainSlug || raw.chain_slug || raw.network || raw.chainId || raw.chain_id || raw.token?.chain || raw.token?.chainId || chainHint) || normalizeBasedbotChainKey(chainHint);
      let addr = String(raw.address || raw.tokenAddress || raw.token_address || raw.baseAddress || raw.base_address || raw.mint || raw.ca || raw.token?.address || '').trim();
      const mappedMon = addr ? resolvePoolTokenMapping(chain, addr) : null;
      if (mappedMon) addr = mappedMon.addr;
      if (addr) {
        seedPoolsFromRecord(chain, addr, raw);
        if (raw.token && typeof raw.token === 'object') seedPoolsFromRecord(chain, addr, raw.token);
      }
      const title = compact(raw.symbol || raw.ticker || raw.tokenSymbol || raw.token_symbol || raw.token?.symbol || raw.name || (addr ? shortAddr(addr) : ''));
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
        const wAddr = String(w.address || w.walletAddress || w.wallet_address || '').trim();
        const normW = /^0x/i.test(wAddr) ? wAddr.toLowerCase() : wAddr;
        const known = wMap.get(normW);
        const wBuy = Number(w.buyTotalUsd ?? w.buy_total_usd ?? 0) || 0;
        const wSell = Number(w.sellTotalUsd ?? w.sell_total_usd ?? 0) || 0;
        const wLastTs = parseTimestampMs(w.lastTradeTimestamp ?? w.last_trade_timestamp ?? w.lastTradeTs ?? w.last_trade_ts ?? w.firstTradeTimestamp ?? w.timestamp ?? 0);
        const wDiff = wBuy - wSell;
        wallets.push({
          address: wAddr,
          remark: (known?.hasCustomLabel ? known.label : '') || compact(w.label || w.name || w.remark || '') || known?.label || shortAddr(wAddr) || 'Wallet',
          avatar: sanitizeWalletImageUrl(w.image_url || w.imageUrl || w.avatar || '') || known?.avatar || '',
          emoji: cleanWalletEmoji(w.emoji) || known?.emoji || '',
          action: wSell > wBuy ? 'Sell' : 'Buy',
          inflow: (wBuy > 0 || wSell > 0) ? ((wDiff < 0 ? '-' : '+') + (formatCompactUsd(Math.abs(wDiff)) || '$0')) : '',
          tsMs: wLastTs,
          age: wLastTs ? formatAgeFromTimestamp(wLastTs) : ''
        });
      }

      const tsMs = parseTimestampMs(raw.lastTradeTimestamp ?? raw.last_trade_timestamp ?? raw.lastTradeTs ?? raw.last_trade_ts ?? raw.created_at ?? raw.createdAt ?? raw.timestamp ?? raw.ts ?? 0);
      const mc = formatCompactUsd(raw.marketCap ?? raw.market_cap_usd ?? raw.market_cap ?? raw.mc);
      const priceNum = extractPriceUsdFromRecord(raw);
      const price = (Number.isFinite(priceNum) && priceNum > 0) ? formatCompactPriceUsd(priceNum) : '';
      const { launchpad, launchpadIcon } = resolveBasedbotLaunchpad(raw);
      const dexHint = !launchpadIcon ? extractBasedbotDexHint(raw) : '';
      const monAt = nextMetaStamp();
      out.push(enrichTokenItem({
        kind: wallets.length ? 'monitor' : 'token',
        id: key,
        chain,
        addr,
        title: title || shortAddr(addr),
        href: addr && chain ? `/token/${encodeURIComponent(chain)}/${encodeURIComponent(addr)}` : '',
        avatar: resolveBasedbotTokenIcon(raw),
        launchpad,
        launchpadIcon,
        ...(dexHint ? { dexHint } : {}),
        mc,
        ...(price ? { price, priceNum, priceAt: monAt } : {}),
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

  function formatCompactNativeAmount(num) {
    if (!Number.isFinite(num) || num <= 0) return '';
    if (num >= 10) return num.toFixed(2).replace(/\.?0+$/, '');
    if (num >= 0.01) return num.toFixed(3).replace(/\.?0+$/, '');
    if (num >= 0.0001) return num.toFixed(5).replace(/\.?0+$/, '');
    const rounded3 = Number(num.toPrecision(3));
    const expStr = rounded3.toExponential();
    const expM = expStr.match(/^(\d+(?:\.\d+)?)e([+-]\d+)$/i);
    if (expM) {
      const exp = Number(expM[2]);
      const zeros = Math.abs(exp) - 1;
      if (zeros >= 3) {
        const sig = expM[1].replace('.', '').replace(/0+$/, '') || '1';
        return '0.0' + toSubscriptDigits(zeros) + sig;
      }
    }
    return String(rounded3);
  }

  function resolveTrackPayloadAction(raw) {
    if (!raw || typeof raw !== 'object') return '';
    const strCandidates = [
      raw.side, raw.dir, raw.direction, raw.op,
      raw.trade_type, raw.tradeType, raw.txType, raw.tx_type,
      raw.actionLabel, raw.action_label, raw.action,
      raw.position_action, raw.positionAction, raw.sideText,
      raw.event_type, raw.eventType
    ];
    for (const c of strCandidates) {
      if (c === undefined || c === null || c === '') continue;
      const act = resolveTrackActionKey(c);
      if (act) return act;
    }
    if (typeof raw.is_buy === 'boolean') return raw.is_buy ? 'buy' : 'sell';
    if (typeof raw.isBuy === 'boolean') return raw.isBuy ? 'buy' : 'sell';
    if (typeof raw.is_sell === 'boolean') return raw.is_sell ? 'sell' : 'buy';
    if (typeof raw.isSell === 'boolean') return raw.isSell ? 'sell' : 'buy';
    if (raw.is_buy === 1 || raw.is_buy === 0) return raw.is_buy === 1 ? 'buy' : 'sell';
    if (raw.isBuy === 1 || raw.isBuy === 0) return raw.isBuy === 1 ? 'buy' : 'sell';
    if (raw.type !== undefined && raw.type !== null && raw.type !== '') {
      const act = resolveTrackActionKey(raw.type);
      if (act) return act;
    }
    return '';
  }

  function parseBasedbotTrackPayload(body, chainHint = '', walletMap = null) {
    const arr = Array.isArray(body?.trades) ? body.trades : extractArrayFromPayload(body);
    if (!arr) return null;
    const wMap = walletMap || readBasedbotTrackedWallets().walletMap;
    const out = [];
    const trackPersistBatch = [];
    for (const raw of arr) {
      if (!raw || typeof raw !== 'object') continue;
      const chain = normalizeBasedbotChainKey(raw.chainId ?? raw.chain_id ?? raw.chain ?? raw.chainSlug ?? raw.chain_slug ?? raw.network ?? raw.token?.chainId ?? raw.token?.chain_id ?? raw.token?.chain ?? chainHint) || normalizeBasedbotChainKey(chainHint);
      const explicitTok = String(raw._resolvedTokenAddr || raw.tokenAddress || raw.token_address || raw.baseAddress || raw.base_address || raw.base_mint || raw.baseMint || raw.mint || raw.ca || raw.token?.address || raw.baseToken?.address || raw.base_token?.address || '').trim();
      const rawPool = String(raw.pool_address || raw.poolAddress || raw.pair_address || raw.pairAddress || '').trim();
      const mappedExplicit = explicitTok ? resolvePoolTokenMapping(chain, explicitTok) : null;
      const cleanExplicit = mappedExplicit ? mappedExplicit.addr : explicitTok;
      if (cleanExplicit && rawPool) recordPoolTokenMapping(chain, rawPool, cleanExplicit);
      const mappedPool = !cleanExplicit
        ? (resolvePoolTokenMapping(chain, raw.address) || (rawPool ? resolvePoolTokenMapping(chain, rawPool) : null))
        : null;
      const addr = cleanExplicit || mappedPool?.addr || String(raw.address || '').trim();
      if (addr) {
        seedPoolsFromRecord(chain, addr, raw);
        if (raw.token && typeof raw.token === 'object') seedPoolsFromRecord(chain, addr, raw.token);
      }
      const cachedMeta = addr ? getTokenMetaFor({ chain, addr }) : null;
      const rawDirectSym = compact(raw.tokenSymbol || raw.symbol || raw.token_symbol || raw.token?.symbol || raw.baseToken?.symbol || raw.base_token?.symbol || raw.tokenName || raw.token_name || raw.name || '');
      const rawSnap = (!rawDirectSym || (!resolveBasedbotTokenIcon(raw) && !cachedMeta?.avatar))
        ? lookupBasedbotSnapshot(raw.chainId ?? raw.chain_id ?? raw.chain ?? discoveredChainIds.get(chain) ?? '', addr)
        : null;
      const symbol = rawDirectSym || compact(rawSnap?.symbol || rawSnap?.name || cachedMeta?.title || (addr ? shortAddr(addr) : ''));
      const directWallet = String(raw.walletAddress || raw.wallet_address || raw.wallet || raw.maker || raw.makerAddress || raw.maker_address || raw.trader || '').trim();
      const swapCandidates = [raw.from_address, raw.fromAddress, raw.from, raw.recipient, raw.to_address, raw.toAddress, raw.sender, raw.signer, raw.userAddress, raw.account]
        .map(x => String(x || '').trim())
        .filter(Boolean);
      const trackedSwapActor = swapCandidates.find(a => wMap.has(/^0x/i.test(a) ? a.toLowerCase() : a)) || '';
      const walletAddr = directWallet || trackedSwapActor || swapCandidates[0] || '';
      const normW = /^0x/i.test(walletAddr) ? walletAddr.toLowerCase() : walletAddr;
      const known = wMap.get(normW);
      const rawWalletLabel = compact(raw.walletName || raw.walletLabel || raw.wallet_label || raw.remark || raw.label || '');
      const maker = (known?.hasCustomLabel ? known.label : '') || rawWalletLabel || known?.label || (walletAddr ? shortAddr(walletAddr) : '');
      if (!symbol && !addr) continue;
      const actionKey = resolveTrackPayloadAction(raw);
      if (!actionKey) continue;
      const side = actionKey === 'transfer_in' || actionKey === 'transfer_out' ? 'transfer' : actionKey;
      const lblNorm = String(raw.actionLabel || raw.action_label || raw.position_action || raw.positionAction || '')
        .trim().toLowerCase().replace(/[\s-]+/g, '_');
      const sideText = raw.sideText || (
        lblNorm === 'buy_more' || lblNorm === 'increase_position' || lblNorm === 'add' ? '加仓'
          : lblNorm === 'new_buy' || lblNorm === 'first_buy' || lblNorm === 'open_position' || lblNorm === 'open' ? '建仓'
          : lblNorm === 'sell_all' || lblNorm === 'clear_position' || lblNorm === 'close_position' || lblNorm === 'close' ? '清仓'
          : lblNorm === 'sell_partial' || lblNorm === 'reduce_position' || lblNorm === 'reduce' ? '减仓'
          : (actionKey === 'sell' ? '卖出' : (actionKey === 'transfer_in' ? '转入' : (actionKey === 'transfer_out' ? '转出' : (actionKey === 'transfer' ? '转账' : '买入'))))
      );
      const rawNativeField = raw.volumeNative ?? raw.volume_native ?? raw.nativeAmount ?? raw.amount_native ?? raw.quoteAmount ?? raw.quote_amount ?? raw.solAmount ?? raw.sol_amount ?? raw.ethAmount ?? raw.eth_amount ?? raw.amountNative;
      const nativeAmt = (rawNativeField !== undefined && rawNativeField !== null && rawNativeField !== '') ? Number(rawNativeField) : NaN;
      const unit = String(raw.nativeUnit || raw.native_unit || raw.quoteSymbol || raw.quote_symbol || unitForBasedbotChain(chain) || '').toUpperCase();
      const rawUsdField = raw.valueUsd ?? raw.value_usd ?? raw.usdAmount ?? raw.usd_amount ?? raw.amountUsd ?? raw.amount_usd ?? raw.totalUsd ?? raw.total_usd;
      const rawUsdNum = (rawUsdField !== undefined && rawUsdField !== null && rawUsdField !== '') ? Number(rawUsdField) : NaN;
      const usdVal = formatCompactUsd(rawUsdField);
      const formattedNative = formatCompactNativeAmount(nativeAmt);
      const nativeStr = formattedNative ? `${formattedNative} ${unit}`.trim() : '';
      const amount = compact(raw.amountText || nativeStr || usdVal);
      const tsMs = parseTimestampMs(raw.tsMs ?? raw.timestamp ?? raw.ts ?? raw.unix_time ?? raw.unixTime ?? raw.createdAt ?? raw.created_at ?? raw.blockTime ?? raw.block_time ?? raw.blockTimestamp ?? raw.block_timestamp ?? raw.tradeTime ?? raw.trade_time ?? raw.time ?? 0);
      const timeStr = tsMs ? new Date(tsMs).toTimeString().slice(0, 8) : (typeof raw.time === 'string' && /^\d{1,2}:\d{2}(?::\d{2})?$/.test(raw.time.trim()) ? raw.time.trim() : '');
      const mcRaw = raw.marketCap ?? raw.market_cap_usd ?? raw.marketCapUsd ?? raw.mc ?? raw.market_cap ?? raw.fdv ?? rawSnap?.market_cap_usd;
      const directRawPct24 = raw.pct24h ?? raw.priceChange24h ?? raw.price_change_24h
        ?? raw.price_change_percent_24h ?? raw.priceChangePercent24h ?? raw.price_change_percentage_24h
        ?? raw.percent_24h ?? raw.pct_24h ?? raw.price_change_percent ?? raw.price_change
        ?? raw.change24h ?? raw.change_24h ?? raw.h24 ?? raw.chg24h ?? raw.change_pct_24h
        ?? raw.token?.price_change_24h ?? raw.token?.priceChange24h ?? raw.token?.pct24h
        ?? raw.token?.price_change_percent_24h ?? raw.metrics?.['24h'] ?? raw.stats?.priceChange24h;
      const snapPct24 = rawSnap?.price_change_24h ?? rawSnap?.priceChange24h;
      const rawPct24 = (directRawPct24 !== undefined && directRawPct24 !== null && directRawPct24 !== '')
        ? directRawPct24
        : (cachedMeta?.pct24hNum ?? cachedMeta?.pct24h ?? snapPct24);
      const trackPctSpec = resolveReal24hPctSpec(rawPct24);
      if (trackPctSpec && addr && ((directRawPct24 !== undefined && directRawPct24 !== null && directRawPct24 !== '') || (snapPct24 !== undefined && snapPct24 !== null && snapPct24 !== ''))) {
        trackPersistBatch.push({ chain, addr, pct24h: trackPctSpec.text, pct24hNum: trackPctSpec.num });
        const metaNow = Date.now();
        for (const mk of [normalizeMetaKey(chain, addr), normalizeMetaKey('', addr)]) {
          if (!mk) continue;
          basedbotTokenMeta.set(mk, {
            ...(basedbotTokenMeta.get(mk) || {}),
            pct24h: trackPctSpec.text,
            pct24hNum: trackPctSpec.num,
            pctAt: metaNow
          });
        }
      }
      let mcVal = formatCompactUsd(mcRaw) || '';
      if (!mcVal) {
        const pNum = extractPriceUsdFromRecord(raw);
        const supNum = Number(raw.token_total_supply ?? raw.total_supply ?? raw.totalSupply ?? cachedMeta?.supply ?? NaN);
        if (Number.isFinite(pNum) && pNum > 0 && Number.isFinite(supNum) && supNum > 0) {
          mcVal = formatCompactUsd(pNum * supNum);
        }
      }
      if (!mcVal && cachedMeta?.mc) mcVal = cachedMeta.mc;
      const txVal = String(raw.transactionHash || raw.transaction_hash || raw.txHash || raw.hash || '').trim();
      const normTx = /^0x/i.test(txVal) ? txVal.toLowerCase() : txVal;
      const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
      const fallbackId = normTx
        ? `${normTx}:${normW || walletAddr || maker}:${normAddr}`
        : `${chain}:${normW || walletAddr}:${normAddr}:${side}:${tsMs}`;
      out.push({
        kind: 'track',
        id: String(raw.id || fallbackId),
        txHash: txVal,
        chain,
        addr,
        symbol: symbol || shortAddr(addr),
        href: addr && chain ? `/token/${encodeURIComponent(chain)}/${encodeURIComponent(addr)}` : '',
        walletAddress: walletAddr,
        makerHref: walletAddr ? `/wallet/${encodeURIComponent(walletAddr)}` : '',
        maker: maker || shortAddr(walletAddr) || 'Wallet',
        walletAvatar: sanitizeWalletImageUrl(raw.walletAvatar || raw.walletImageUrl || raw.wallet_image_url || raw.walletImage || raw.wallet_image || raw.wallet?.image_url || raw.wallet?.imageUrl || '') || known?.avatar || '',
        walletEmoji: cleanWalletEmoji(raw.walletEmoji || raw.wallet_emoji || raw.wallet?.emoji) || known?.emoji || '',
        tokenAvatar: resolveBasedbotTokenIcon(raw) || (rawSnap ? resolveBasedbotTokenIcon(rawSnap) : '') || cachedMeta?.avatar || '',
        side,
        sideText,
        down: side === 'sell',
        amount: amount || '—',
        nativeAmount: (Number.isFinite(nativeAmt) && nativeAmt > 0) ? nativeAmt : undefined,
        nativeUnit: unit,
        ...(Number.isFinite(rawUsdNum) && rawUsdNum > 0 ? { usdAmount: rawUsdNum } : {}),
        mc: mcVal,
        ...(trackPctSpec ? { pct24h: trackPctSpec.text, pct24hNum: trackPctSpec.num } : {}),
        tsMs,
        time: timeStr,
        age: tsMs ? formatAgeFromTimestamp(tsMs) : ''
      });
    }
    if (trackPersistBatch.length) persistMetrics24hBatch(trackPersistBatch);
    return out;
  }

  function normalizeTwitterMediaList(raw) {
    const images = [];
    const seenImg = new Set();
    const pushImg = candidate => {
      const url = typeof candidate === 'string'
        ? sanitizeUrl(candidate)
        : (candidate && typeof candidate === 'object'
          ? sanitizeUrl(candidate.url || candidate.src || candidate.media_url_https || candidate.mediaUrl || candidate.image || candidate.imageUrl || candidate.thumbnail || candidate.preview_image_url || '')
          : '');
      if (url && !seenImg.has(url)) {
        seenImg.add(url);
        images.push(url);
      }
    };
    let videoUrl = '';
    let videoPoster = '';
    const tryVideoObj = v => {
      if (!v) return;
      if (typeof v === 'string') {
        if (!videoUrl) videoUrl = sanitizeUrl(v);
        return;
      }
      if (typeof v !== 'object') return;
      if (!videoUrl) videoUrl = sanitizeUrl(v.url || v.videoUrl || v.video_url || v.src || '');
      if (!videoUrl && Array.isArray(v.variants)) {
        const mp4 = v.variants.find(vr => vr?.url && (!vr.content_type || /mp4/i.test(String(vr.content_type)))) || v.variants[0];
        if (mp4?.url) videoUrl = sanitizeUrl(mp4.url);
      }
      if (!videoPoster) videoPoster = sanitizeUrl(v.poster || v.thumbnail || v.thumbnailUrl || v.preview_image_url || v.previewImageUrl || v.image || '');
    };
    if (Array.isArray(raw.media)) {
      for (const m of raw.media) {
        if (!m) continue;
        const mType = typeof m === 'object' ? String(m.type || m.media_type || '').toLowerCase() : '';
        if (mType === 'video' || mType === 'animated_gif') {
          tryVideoObj(m);
          if (m.video_info) tryVideoObj(m.video_info);
        } else {
          pushImg(m);
        }
      }
    }
    if (Array.isArray(raw.images)) for (const im of raw.images) pushImg(im);
    if (Array.isArray(raw.mediaUrls)) for (const im of raw.mediaUrls) pushImg(im);
    if (Array.isArray(raw.photos)) for (const im of raw.photos) pushImg(im);
    pushImg(raw.mediaUrl);
    pushImg(raw.image);
    pushImg(raw.imageUrl);
    tryVideoObj(raw.video);
    if (!videoUrl) videoUrl = sanitizeUrl(raw.videoUrl || raw.video_url || '');
    if (!videoPoster) videoPoster = sanitizeUrl(raw.poster || raw.videoPoster || raw.thumbnail || '');
    if (videoPoster && seenImg.has(videoPoster) && images.length === 1 && (videoUrl || raw.video || raw.videoUrl || raw.video_url)) {
      images.length = 0;
    }
    return { images, videoUrl, videoPoster };
  }

  function normalizeTwitterLinkCard(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const cardCand = raw.linkCard || raw.link_card || raw.card || raw.linkPreview || raw.link_preview || raw.urlPreview || raw.og || null;
    const pickFromObj = c => {
      if (!c || typeof c !== 'object') return null;
      const url = sanitizeUrl(c.url || c.expanded_url || c.expandedUrl || c.href || c.link || '');
      if (!url) return null;
      let domain = compact(c.domain || c.siteName || c.site_name || c.host || '');
      if (!domain) {
        try { domain = new URL(url).hostname.replace(/^www\./i, ''); } catch {}
      }
      const title = compact(c.title || c.name || '');
      const description = compact(c.description || c.desc || c.summary || '');
      const image = sanitizeUrl(c.image || c.imageUrl || c.image_url || c.thumbnail || c.thumbnailUrl || c.photo || '');
      const displayUrl = compact(c.displayUrl || c.display_url || domain || '');
      if (!title && !description && !image && !domain && !displayUrl) return null;
      return { url, displayUrl, title, description, image, domain };
    };
    const direct = pickFromObj(cardCand);
    if (direct) return direct;
    const urlsArr = Array.isArray(raw.urls) ? raw.urls : (Array.isArray(raw.entities?.urls) ? raw.entities.urls : []);
    for (const u of urlsArr) {
      if (!u || typeof u !== 'object') continue;
      const candidate = pickFromObj(u);
      if (candidate && (candidate.title || candidate.description || candidate.image || !/(?:^|\.)(?:x|twitter)\.com$/i.test(candidate.domain || ''))) {
        return candidate;
      }
    }
    return null;
  }

  function normalizeNestedTwitterCard(sub) {
    if (!sub || typeof sub !== 'object') return null;
    const aObj = (sub.author && typeof sub.author === 'object') ? sub.author : (sub.user && typeof sub.user === 'object' ? sub.user : null);
    const rawH = compact(aObj?.username || aObj?.handle || aObj?.screenName || aObj?.screen_name || sub.username || sub.handle || sub.screenName || sub.screen_name || sub.authorHandle || '');
    const author = compact(aObj?.displayName || aObj?.name || sub.authorName || (typeof sub.author === 'string' ? sub.author : '') || sub.name || rawH || '');
    const handle = rawH ? (rawH.startsWith('@') ? rawH : ('@' + rawH)) : '';
    const text = compact(sub.text || sub.body || sub.content || sub.tweetText || '');
    const { images, videoUrl, videoPoster } = normalizeTwitterMediaList(sub);
    const avatar = sanitizeUrl(aObj?.avatarUrl || aObj?.avatar || sub.avatar || sub.authorAvatar || '');
    const url = sanitizeUrl(sub.tweetUrl || sub.url || sub.link || '');
    const tsMs = parseTimestampMs(sub.postedAt ?? sub.posted_at ?? sub.tsMs ?? sub.ts ?? sub.createdAt ?? sub.created_at ?? 0);
    if (!author && !handle && !text && !images.length && !videoPoster) return null;
    return {
      author: author || handle || 'X',
      handle,
      avatar,
      verified: Boolean(sub.verified || aObj?.verified || aObj?.isVerified || sub.authorVerified),
      text,
      images,
      ...(videoUrl ? { videoUrl } : {}),
      ...(videoPoster ? { videoPoster } : {}),
      ...(url ? { url } : {}),
      ...(tsMs ? { tsMs, age: formatAgeFromTimestamp(tsMs) } : {})
    };
  }

  function parseBasedbotTwitterPayload(body) {
    const arr = extractArrayFromPayload(body);
    if (!arr) return null;
    const out = [];
    for (const raw of arr) {
      if (!raw || typeof raw !== 'object') continue;
      const authorObj = (raw.author && typeof raw.author === 'object')
        ? raw.author
        : ((raw.handle && typeof raw.handle === 'object') ? raw.handle : null);
      const userObj = (raw.user && typeof raw.user === 'object') ? raw.user : null;
      const rawHandleStr = typeof raw.handle === 'string' ? raw.handle : '';
      const handle = compact(authorObj?.username || authorObj?.handle || authorObj?.screenName || authorObj?.screen_name || rawHandleStr || raw.username || raw.screenName || raw.screen_name || raw.authorHandle || userObj?.username || userObj?.handle || userObj?.screenName || userObj?.screen_name || '');
      const author = compact(authorObj?.displayName || authorObj?.name || raw.authorName || (typeof raw.author === 'string' ? raw.author : '') || raw.name || userObj?.name || handle || '');
      const text = compact(raw.text || raw.body || raw.content || raw.tweetText || '');
      if (!author && !text) continue;
      const tsMs = parseTimestampMs(raw.postedAt ?? raw.posted_at ?? raw.tsMs ?? raw.ts ?? raw.createdAt ?? raw.created_at ?? raw.timestamp ?? raw.publishedAt ?? raw.published_at);
      const tweetUrl = sanitizeUrl(raw.tweetUrl || raw.url || raw.link || (handle && (raw.platform === 'twitter' || authorObj) ? `https://x.com/${handle.replace(/^@/, '')}` : ''));
      const tokArr = [];
      const rawToks = Array.isArray(raw.tokens)
        ? raw.tokens
        : (Array.isArray(raw.tokenMentions) ? raw.tokenMentions : (raw.token && typeof raw.token === 'object' ? [raw.token] : []));
      for (const t of rawToks) {
        if (!t || typeof t !== 'object') continue;
        const ch = normalizeBasedbotChainKey(t.chainSlug || t.chain_slug || t.chain || t.chainId || t.chain_id || '');
        const ad = String(t.address || t.addr || '').trim();
        if (ch && ad) {
          seedPoolsFromRecord(ch, ad, t);
          const meta = getTokenMetaFor({ chain: ch, addr: ad });
          const { launchpadIcon } = resolveBasedbotLaunchpad(t);
          const mcRaw = t.mc ?? t.marketCap ?? t.market_cap_usd ?? t.market_cap;
          const mc = (typeof mcRaw === 'string' && /^\$/.test(mcRaw.trim())) ? mcRaw.trim() : (formatCompactUsd(mcRaw) || meta?.mc || '');
          const p24 = parsePctValue(t.pct24h ?? t.priceChange24h ?? t.price_change_24h ?? meta?.pct24hNum ?? meta?.pct24h);
          const pct24h = p24 !== null ? formatPct(p24) : (meta?.pct24h || '');
          tokArr.push({
            chain: ch,
            addr: ad,
            symbol: compact(t.symbol || meta?.title || shortAddr(ad)),
            href: `/token/${encodeURIComponent(ch)}/${encodeURIComponent(ad)}`,
            avatar: resolveBasedbotTokenIcon(t) || meta?.avatar || '',
            ...(launchpadIcon || meta?.launchpadIcon ? { launchpadIcon: launchpadIcon || meta?.launchpadIcon } : {}),
            ...(mc ? { mc } : {}),
            ...(pct24h ? { pct24h, down: pct24h.startsWith('-') } : {})
          });
        }
      }
      const { images: ownImages, videoUrl, videoPoster } = normalizeTwitterMediaList(raw);
      const quotedTweet = normalizeNestedTwitterCard(raw.quotedTweet || raw.quoted_tweet || raw.quote || raw.quotedPost || raw.quoted_status);
      const replyTo = normalizeNestedTwitterCard(raw.replyTo || raw.reply_to || raw.repliedTweet || raw.inReplyTo);
      const linkCard = normalizeTwitterLinkCard(raw);
      const fallbackImg = ownImages[0] || replyTo?.images?.[0] || quotedTweet?.images?.[0] || '';
      const verified = Boolean(raw.verified || authorObj?.verified || authorObj?.isVerified || authorObj?.blueVerified || raw.authorVerified || userObj?.verified);
      const replyUser = compact(raw.replyTo?.username || raw.replyTo?.handle || (replyTo?.handle ? replyTo.handle.replace(/^@/, '') : ''));
      const actionFallback = (raw.isReply && replyUser)
        ? ('回复 @' + replyUser)
        : (raw.isQuote || quotedTweet ? '引用' : (raw.isRetweet ? '转推' : (Number(raw.positionUsdAtPost) > 0 ? `$${Math.round(raw.positionUsdAtPost)}` : '')));
      out.push({
        kind: 'twitter',
        id: String(raw.id || tweetUrl || `${handle}:${tsMs}:${text.slice(0, 24)}`),
        author: author || handle || 'Fomo',
        handle: handle && !handle.startsWith('@') ? ('@' + handle) : handle,
        authorAvatar: sanitizeUrl(authorObj?.avatarUrl || authorObj?.avatar || raw.avatar || raw.authorAvatar || userObj?.avatar || ''),
        verified,
        action: compact(raw.action || raw.type || actionFallback || ''),
        body: text,
        translation: compact(raw.textEn || raw.translation || raw.translatedText || raw.text_en || ''),
        mediaUrl: sanitizeUrl(fallbackImg || ''),
        images: ownImages,
        ...(videoUrl ? { videoUrl } : {}),
        ...(videoPoster ? { videoPoster } : {}),
        ...(linkCard ? { linkCard } : {}),
        ...(quotedTweet ? { quotedTweet } : {}),
        ...(replyTo ? { replyTo } : {}),
        tweetUrl,
        tokens: tokArr,
        featured: Boolean(raw.featured || verified || Number(raw.positionUsdAtPost) > 0),
        tsMs,
        age: tsMs ? formatAgeFromTimestamp(tsMs) : ''
      });
    }
    return out;
  }

  function readNativeXTrackerFollowedTweets() {
    try {
      if (typeof sessionStorage === 'undefined' || typeof sessionStorage.getItem !== 'function') return [];
      const scRaw = sessionStorage.getItem('sc:xtracker:data');
      if (!scRaw) return [];
      const parsedSc = JSON.parse(scRaw);
      const list = parsedSc?.d?.followedTweets;
      if (!Array.isArray(list) || !list.length) return [];
      const parsed = parseBasedbotTwitterPayload({ data: list }) || [];
      if (!parsed.length) return [];
      const followed = readBasedbotFollowedXHandles();
      const handleSet = followed.handleSet;
      if (followed.hasKnown && handleSet.size === 0) return [];
      const filtered = handleSet.size > 0
        ? parsed.filter(it => { const h = extractNormalizedItemHandle(it); return Boolean(h && handleSet.has(h)); })
        : parsed;
      return filtered.map(it => ({ ...it, mineVerified: true, followedSource: 'x_tracker' }));
    } catch {}
    return [];
  }

  const trackerHistoryJsonCache = new Map();

  function readNativeTrackerHistory(colChain = 'all') {
    try {
      if (typeof sessionStorage === 'undefined' || typeof sessionStorage.length !== 'number' || typeof sessionStorage.key !== 'function' || typeof sessionStorage.getItem !== 'function') {
        return [];
      }
      if (trackerHistoryJsonCache.size > 40) trackerHistoryJsonCache.clear();
      const chunks = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (!k || !k.startsWith('sc:tracker_history:') || k === 'sc:tracker_history:__idx') continue;
        const rawStr = sessionStorage.getItem(k);
        if (!rawStr) continue;
        let cached = trackerHistoryJsonCache.get(k);
        if (!cached || cached.rawStr !== rawStr) {
          try {
            const parsed = JSON.parse(rawStr);
            const rawItems = Array.isArray(parsed?.d?.items)
              ? parsed.d.items
              : (Array.isArray(parsed?.d?.trades)
                ? parsed.d.trades
                : (Array.isArray(parsed?.d)
                  ? parsed.d
                  : (Array.isArray(parsed?.items)
                    ? parsed.items
                    : (Array.isArray(parsed?.trades)
                      ? parsed.trades
                      : (Array.isArray(parsed) ? parsed : null)))));
            if (!rawItems || !rawItems.length) {
              trackerHistoryJsonCache.set(k, { rawStr, ts: 0, rawItems: null });
              continue;
            }
            cached = { rawStr, ts: Number(parsed?.ts) || 0, rawItems };
            trackerHistoryJsonCache.set(k, cached);
          } catch {
            continue;
          }
        }
        if (cached?.rawItems?.length) chunks.push(cached);
      }
      if (!chunks.length) return [];
      chunks.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      const { walletMap } = readBasedbotTrackedWallets();
      const allParsed = [];
      for (const ch of chunks) {
        const parsed = parseBasedbotTrackPayload({ items: ch.rawItems }, '', walletMap);
        if (parsed && parsed.length) allParsed.push(...parsed);
      }
      const merged = allParsed.length ? mergeStreamItems([], allParsed, 300, {}).items : [];
      const target = normalizeBasedbotChainKey(colChain || 'all') || 'all';
      if (target !== 'all' && target !== 'auto') {
        return filterItemsByBasedbotChain(merged, target);
      }
      return merged;
    } catch {
      return [];
    }
  }

  // 24h SWR Cache + sessionStorage mirror + Recent token history
  const memCache = new Map();
  const warmCacheTs = new Map();

  function sanitizeCachedItems(items, cacheKey = '') {
    if (!Array.isArray(items)) return [];
    const cleaned = items.filter(it => {
      if (!it || typeof it !== 'object') return false;
      if (String(it.id || '').startsWith('dom:') && it.maker === 'Tracker') return false;
      if (it.kind === 'track') {
        const act = resolveTrackActionKey(it);
        if (!act) return false;
      }
      return true;
    }).map(it => {
      const next = { ...it };
      if (next.kind === 'track') {
        const act = resolveTrackActionKey(next);
        if (act) {
          const normSide = (act === 'transfer_in' || act === 'transfer_out') ? 'transfer' : act;
          next.side = normSide;
          next.down = normSide === 'sell';
        }
      }
      if (next.avatar) next.avatar = sanitizeUrl(next.avatar);
      if (next.fallbackAvatar) next.fallbackAvatar = sanitizeUrl(next.fallbackAvatar);
      if (next.launchpadIcon) next.launchpadIcon = sanitizeUrl(next.launchpadIcon);
      if (next.tokenAvatar) next.tokenAvatar = sanitizeUrl(next.tokenAvatar);
      if (next.walletAvatar) next.walletAvatar = sanitizeUrl(next.walletAvatar);
      if (next.authorAvatar) next.authorAvatar = sanitizeUrl(next.authorAvatar);
      if (next.mediaUrl) next.mediaUrl = sanitizeUrl(next.mediaUrl);
      if (next.videoUrl) next.videoUrl = sanitizeUrl(next.videoUrl);
      if (next.videoPoster) next.videoPoster = sanitizeUrl(next.videoPoster);
      if (Array.isArray(next.images)) next.images = next.images.map(u => sanitizeUrl(u)).filter(Boolean);
      if (next.linkCard && typeof next.linkCard === 'object') {
        const lUrl = sanitizeUrl(next.linkCard.url || '');
        if (lUrl) {
          next.linkCard = {
            ...next.linkCard,
            url: lUrl,
            image: sanitizeUrl(next.linkCard.image || '')
          };
        } else {
          delete next.linkCard;
        }
      }
      for (const nk of ['quotedTweet', 'replyTo']) {
        if (next[nk] && typeof next[nk] === 'object') {
          next[nk] = {
            ...next[nk],
            avatar: sanitizeUrl(next[nk].avatar || ''),
            ...(next[nk].url ? { url: sanitizeUrl(next[nk].url) } : {}),
            ...(next[nk].videoUrl ? { videoUrl: sanitizeUrl(next[nk].videoUrl) } : {}),
            ...(next[nk].videoPoster ? { videoPoster: sanitizeUrl(next[nk].videoPoster) } : {}),
            images: Array.isArray(next[nk].images) ? next[nk].images.map(u => sanitizeUrl(u)).filter(Boolean) : []
          };
        }
      }
      if (Array.isArray(next.tokens)) {
        next.tokens = next.tokens.map(t => (t && typeof t === 'object' ? {
          ...t,
          avatar: sanitizeUrl(t.avatar || ''),
          ...(t.launchpadIcon ? { launchpadIcon: sanitizeUrl(t.launchpadIcon) } : {})
        } : t)).filter(Boolean);
      }
      if (typeof next.nativeCardHtml === 'string') {
        const cleanHtml = sanitizeNativeHtmlString(next.nativeCardHtml);
        if (cleanHtml && cleanHtml.length <= 24000) next.nativeCardHtml = cleanHtml;
        else delete next.nativeCardHtml;
      }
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

  try {
    if (!memCache.get('all:twitter_mine')?.length) {
      const nativeMine = readNativeXTrackerFollowedTweets();
      if (nativeMine.length) {
        memCache.set('all:twitter_mine', nativeMine);
        warmCacheTs.set('all:twitter_mine', Date.now());
      }
    }
  } catch {}

  try {
    const nativeTrackHistory = readNativeTrackerHistory('all');
    if (nativeTrackHistory.length) {
      const prevTrackAll = memCache.get('all:track') || [];
      const { items: mergedBootTrack } = mergeStreamItems(prevTrackAll, nativeTrackHistory, 300, {});
      if (mergedBootTrack.length) {
        memCache.set('all:track', mergedBootTrack);
        warmCacheTs.set('all:track', Date.now());
      }
    }
  } catch {}

  let lastConfirmedFavMutationAt = 0;
  let lastNativeFavCount = 0;
  let lastOwnUnfavAt = 0;
  const FAV_TOMBSTONE_TTL_MS = 45000;
  const FAV_TOMBSTONE_LS_KEY = 'xxbb_fav_tombstones_v1';
  const favTombstones = new Map();

  function loadPersistedFavTombstones() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = JSON.parse(localStorage.getItem(FAV_TOMBSTONE_LS_KEY) || '{}');
      if (!raw || typeof raw !== 'object') return;
      const now = Date.now();
      for (const [k, exp] of Object.entries(raw)) {
        const nk = normalizeFavOrderKeyStr(k);
        const ts = Number(exp) || 0;
        if (nk && ts > now) favTombstones.set(nk, Math.max(favTombstones.get(nk) || 0, ts));
      }
    } catch {}
  }

  function persistFavTombstones() {
    if (typeof localStorage === 'undefined') return;
    try {
      const now = Date.now();
      const obj = {};
      for (const [k, exp] of favTombstones.entries()) {
        if (exp > now) obj[k] = exp;
        else favTombstones.delete(k);
      }
      if (Object.keys(obj).length) localStorage.setItem(FAV_TOMBSTONE_LS_KEY, JSON.stringify(obj));
      else localStorage.removeItem(FAV_TOMBSTONE_LS_KEY);
    } catch {}
  }

  function resolveFavTombstoneKey(itemOrKey, fallbackChain = '') {
    if (!itemOrKey) return '';
    if (typeof itemOrKey === 'string') return normalizeFavOrderKeyStr(itemOrKey);
    return getFavOrderKey(itemOrKey, fallbackChain);
  }

  function isFavTombstoned(itemOrKey, fallbackChain = '') {
    loadPersistedFavTombstones();
    const key = resolveFavTombstoneKey(itemOrKey, fallbackChain);
    if (!key) return false;
    const exp = favTombstones.get(key) || 0;
    if (!exp) return false;
    if (Date.now() > exp) {
      favTombstones.delete(key);
      persistFavTombstones();
      return false;
    }
    return true;
  }

  function setFavTombstone(itemOrKey, fallbackChain = '') {
    const key = resolveFavTombstoneKey(itemOrKey, fallbackChain);
    if (!key) return '';
    favTombstones.set(key, Date.now() + FAV_TOMBSTONE_TTL_MS);
    persistFavTombstones();
    return key;
  }

  function clearFavTombstones(itemOrKey = null, fallbackChain = '') {
    if (itemOrKey === null || itemOrKey === undefined || itemOrKey === '') {
      favTombstones.clear();
      persistFavTombstones();
      return true;
    }
    const key = resolveFavTombstoneKey(itemOrKey, fallbackChain);
    if (!key) return false;
    const had = favTombstones.delete(key);
    persistFavTombstones();
    return had;
  }

  function filterTombstonedFavItems(items, fallbackChain = '') {
    if (!Array.isArray(items) || !items.length) return items;
    loadPersistedFavTombstones();
    if (!favTombstones.size) return items;
    return items.filter(it => !isFavTombstoned(it, fallbackChain));
  }

  function canShrinkFavCache(nativeFav, opts = null) {
    if (opts?.allowShrink === true) return true;
    if (opts?.preserveExisting === true) return false;
    if ((Date.now() - lastConfirmedFavMutationAt) <= 15000) return true;
    const nLen = Array.isArray(nativeFav) ? nativeFav.length : 0;
    return Boolean(lastNativeFavCount > 0 && nLen < lastNativeFavCount);
  }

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
    const targetChain = normalizeBasedbotChainKey(chain || 'all') || 'all';
    const rawDirect = memCache.get(cacheId(chain, fk))
      || (norm && norm !== chain ? memCache.get(cacheId(norm, fk)) : null)
      || (!chain ? memCache.get('all:' + fk) : null)
      || null;
    const scopedRaw = (Array.isArray(rawDirect) && rawDirect.length)
      ? (targetChain !== 'all' ? filterItemsByBasedbotChain(rawDirect, targetChain) : rawDirect)
      : [];
    const base = feedBaseKey(fk);
    if (base !== 'trending') {
      const allRaw = memCache.get('all:' + fk);
      if (Array.isArray(allRaw) && allRaw.length) {
        if (targetChain === 'all') return allRaw;
        const filteredAll = filterItemsByBasedbotChain(allRaw, targetChain);
        if (scopedRaw.length && filteredAll.length) {
          if (base === 'track' || base === 'monitor') {
            return mergeStreamItems(filteredAll, scopedRaw, cacheCapForFeed(fk), { chain: targetChain }).items;
          }
          if (base === 'fav') {
            return mergeFavItems(filteredAll, scopedRaw, { preserveExisting: false });
          }
          return scopedRaw;
        }
        if (scopedRaw.length) return scopedRaw;
        return filteredAll.length ? filteredAll : null;
      }
    }
    return scopedRaw.length ? scopedRaw : null;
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

  function clearPerChainFavCaches() {
    for (const k of [...memCache.keys()]) {
      if (k !== 'all:fav' && k.endsWith(':fav')) {
        memCache.delete(k);
        warmCacheTs.delete(k);
      }
    }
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
    const rawCid = chainId != null ? String(chainId).trim() : '';
    const normSlug = rawCid ? normalizeBasedbotChainKey(rawCid) : '';
    const knownCid = normSlug && discoveredChainIds.has(normSlug) ? String(discoveredChainIds.get(normSlug)) : '';
    const extraCids = normSlug === 'hyperevm' ? ['999'] : (normSlug === 'solana' ? ['501'] : []);
    const cidList = [...new Set([rawCid, knownCid, ...extraCids, normSlug].filter(Boolean))];
    const rawAddr = String(addr).trim();
    const addrList = /^0x/i.test(rawAddr) ? [...new Set([rawAddr, rawAddr.toLowerCase()])] : [rawAddr];
    for (const cid of cidList) {
      for (const a of addrList) {
        try {
          const parsed = JSON.parse(localStorage.getItem(`tsnap:v1:${cid}:${a}`) || 'null');
          const snap = parsed?.d || parsed?.data || null;
          if (snap && typeof snap === 'object') {
            seedPoolsFromRecord(normSlug || rawCid, snap.address || snap.tokenAddress || a, snap);
            return snap;
          }
        } catch {}
      }
    }
    if (typeof localStorage.length === 'number' && typeof localStorage.key === 'function') {
      const tailLower = ':' + rawAddr.toLowerCase();
      for (let i = 0; i < localStorage.length && i < 600; i++) {
        const lk = localStorage.key(i);
        if (!lk || !lk.startsWith('tsnap:v1:') || !lk.toLowerCase().endsWith(tailLower)) continue;
        try {
          const parsed = JSON.parse(localStorage.getItem(lk) || 'null');
          const snap = parsed?.d || parsed?.data || null;
          if (snap && typeof snap === 'object') {
            const lkCh = lk.split(':')[2] || normSlug || rawCid;
            seedPoolsFromRecord(lkCh, snap.address || snap.tokenAddress || rawAddr, snap);
            return snap;
          }
        } catch {}
      }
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
        const snapPriceNum = snap ? extractPriceUsdFromRecord(snap) : NaN;
        const price = (Number.isFinite(snapPriceNum) && snapPriceNum > 0) ? formatCompactPriceUsd(snapPriceNum) : '';
        const lpFromSnap = snap ? resolveBasedbotLaunchpad(snap) : { launchpad: '', launchpadIcon: '' };
        const lpFromRow = resolveBasedbotLaunchpad(row);
        const lpInfo = lpFromSnap.launchpadIcon
          ? lpFromSnap
          : (lpFromRow.launchpadIcon ? lpFromRow : (lpFromSnap.launchpad ? lpFromSnap : lpFromRow));
        const dexHint = !lpInfo.launchpadIcon ? (extractBasedbotDexHint(snap) || extractBasedbotDexHint(row)) : '';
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
          avatar: (snap ? resolveBasedbotTokenIcon(snap) : '') || resolveBasedbotTokenIcon(row),
          launchpad: lpInfo.launchpad,
          launchpadIcon: lpInfo.launchpadIcon,
          ...(dexHint ? { dexHint } : {}),
          mc,
          price,
          ...(Number.isFinite(snapPriceNum) && snapPriceNum > 0 ? { priceNum: snapPriceNum } : {}),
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
    const metaHit = getTokenMetaFor({ chain, addr }) || {};
    const snapHit = lookupBasedbotSnapshot(discoveredChainIds.get(chain) ?? chain, addr);
    const snapLp = snapHit ? resolveBasedbotLaunchpad(snapHit) : { launchpad: '', launchpadIcon: '' };
    const mergedTitle = compact(extra.title || entryOrPath?.title || metaHit.title || snapHit?.symbol || snapHit?.name || existing.title || shortAddr(addr));
    const mergedAvatar = sanitizeUrl(
      extra.avatar || entryOrPath?.avatar || metaHit.avatar
      || (snapHit ? resolveBasedbotTokenIcon(snapHit) : '')
      || existing.avatar || ''
    );
    const mergedLp = extra.launchpad || entryOrPath?.launchpad || metaHit.launchpad || snapLp.launchpad || existing.launchpad || '';
    let mergedLpIcon = sanitizeUrl(extra.launchpadIcon || entryOrPath?.launchpadIcon || metaHit.launchpadIcon || snapLp.launchpadIcon || existing.launchpadIcon || '');
    if (mergedLp && !mergedLpIcon) {
      mergedLpIcon = resolveBasedbotLaunchpad({ launchpad: mergedLp }).launchpadIcon || '';
    }
    const now = Date.now();
    const item = {
      kind: 'token',
      id: key,
      chain,
      addr,
      title: mergedTitle,
      href,
      avatar: mergedAvatar,
      launchpad: mergedLp,
      launchpadIcon: mergedLpIcon,
      mc: extra.mc || entryOrPath?.mc || metaHit.mc || existing.mc || '',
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
    const bestPrice = pick(newer.price, older.price);
    const bestPriceNum = (Number.isFinite(Number(newer.priceNum)) && Number(newer.priceNum) > 0)
      ? Number(newer.priceNum)
      : ((Number.isFinite(Number(older.priceNum)) && Number(older.priceNum) > 0) ? Number(older.priceNum) : undefined);
    let bestAvatar = pick(newer.avatar, older.avatar);
    let bestFallbackAvatar = pick(newer.fallbackAvatar, older.fallbackAvatar);
    if (isNonEmptyVal(newer.avatar) && isNonEmptyVal(older.avatar) && newer.avatar !== older.avatar) {
      if (isSynthesizedBasedbotUuidIcon(newer.avatar) && !isSynthesizedBasedbotUuidIcon(older.avatar)) {
        bestAvatar = older.avatar;
        bestFallbackAvatar = bestFallbackAvatar || newer.avatar;
      } else if (!bestFallbackAvatar) {
        bestFallbackAvatar = older.avatar;
      }
    }
    return {
      ...older,
      ...newer,
      title: bestTitle,
      avatar: bestAvatar,
      ...(bestFallbackAvatar && bestFallbackAvatar !== bestAvatar ? { fallbackAvatar: bestFallbackAvatar } : {}),
      launchpad: pick(newer.launchpad, older.launchpad),
      launchpadIcon: pick(newer.launchpadIcon, older.launchpadIcon),
      dexHint: pick(newer.dexHint, older.dexHint),
      mc: pick(newer.mc, older.mc),
      price: bestPrice || (bestPriceNum ? formatCompactPriceUsd(bestPriceNum) : ''),
      ...(bestPriceNum ? { priceNum: bestPriceNum } : {}),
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
        if (seen.has(key) || isFavTombstoned(key)) continue;
        seen.add(key);
        const snap = lookupBasedbotSnapshot(cid, addr);
        const sym = compact(row?.symbol || snap?.symbol || snap?.name || shortAddr(addr));
        const mc = snap ? formatCompactUsd(snap.market_cap_usd) : '';
        const snapPriceNum = snap ? extractPriceUsdFromRecord(snap) : (extractPriceUsdFromRecord(row));
        const price = (Number.isFinite(snapPriceNum) && snapPriceNum > 0) ? formatCompactPriceUsd(snapPriceNum) : '';
        const lpFromSnap = snap ? resolveBasedbotLaunchpad(snap) : { launchpad: '', launchpadIcon: '' };
        const lpFromRow = resolveBasedbotLaunchpad(row);
        const lpInfo = lpFromSnap.launchpadIcon
          ? lpFromSnap
          : (lpFromRow.launchpadIcon ? lpFromRow : (lpFromSnap.launchpad ? lpFromSnap : lpFromRow));
        const launchpad = lpInfo.launchpad;
        const launchpadIcon = lpInfo.launchpadIcon;
        const dexHint = !launchpadIcon ? (extractBasedbotDexHint(snap) || extractBasedbotDexHint(row)) : '';
        const p5 = snap ? parsePctValue(snap.price_change_5m ?? snap.pct5m) : null;
        const p1h = snap ? parsePctValue(snap.price_change_1h ?? snap.pct1h) : null;
        const p24 = snap ? parsePctValue(snap.price_change_24h ?? snap.pct24h) : null;
        const pct5m = p5 !== null ? formatPct(p5) : '';
        const pct1h = p1h !== null ? formatPct(p1h) : '';
        const pct24h = p24 !== null ? formatPct(p24) : '';
        const tsMs = parseTimestampMs(row?.addedAt || snap?.created_at || 0);
        const snapAt = tsMs || parseTimestampMs(snap?.updated_at ?? snap?.ts ?? 0) || 1;
        out.push(enrichTokenItem({
          kind: 'token',
          id: key,
          chain: ch,
          addr,
          title: sym || shortAddr(addr),
          href: `/token/${encodeURIComponent(ch)}/${encodeURIComponent(addr)}`,
          avatar: (snap ? resolveBasedbotTokenIcon(snap) : '') || resolveBasedbotTokenIcon(row),
          launchpad,
          launchpadIcon,
          ...(dexHint ? { dexHint } : {}),
          mc,
          price,
          ...(Number.isFinite(snapPriceNum) && snapPriceNum > 0 ? { priceNum: snapPriceNum, priceAt: snapAt } : {}),
          pct5m,
          pct1h,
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
  function isExcludedChromeEl(el, allowSubBar = false, allowFooter = false) {
    if (!el?.closest) return false;
    const sel = allowFooter
      ? 'header, nav, [data-xxbb-sb-dock], [data-xxbb-sb-root], [data-xxbb-sb], [data-xxyy-basedbot-trigger], [data-xxyy-basedbot-popover-host]'
      : 'header, nav, footer, .footer-bar, [data-xxbb-sb-dock], [data-xxbb-sb-root], [data-xxbb-sb], [data-xxyy-basedbot-trigger], [data-xxyy-basedbot-popover-host]';
    if (el.closest(sel)) return true;
    if (!allowSubBar && !el.closest('main')) {
      const secondChild = el.closest('#__next > div > div:nth-child(2)');
      if (secondChild && !secondChild.querySelector?.('main')) return true;
    }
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

  function pickBasedbotPriceFromText(txtAll, mcVal = '') {
    let raw = String(txtAll || '');
    if (mcVal) raw = raw.replace(mcVal, ' ');
    const explicit = raw.match(/(?:\bPrice|价格|现价)\s*[:：]?\s*(\$[\d.,₀₁₂₃₄₅₆₇₈₉]+\s*[KMBT]?)/i);
    if (explicit) return explicit[1].replace(/\s+/g, '');
    const subM = raw.match(/\$0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+/);
    if (subM) return subM[0];
    const smallDec = raw.match(/\$0\.\d{2,12}/);
    if (smallDec) return smallDec[0];
    const midUsd = raw.match(/\$(?:[1-9]\d{0,1})\.\d{1,4}(?!\s*[KMBT])/i);
    return midUsd ? midUsd[0] : '';
  }

  function isChainBadgeImg(img, src = '') {
    const alt = String(img?.getAttribute?.('alt') || img?.alt || '').toLowerCase();
    const s = decodeImageSrcHint(src).toLowerCase();
    if (/\/(?:logos\/)?chains?\//i.test(s)) return true;
    if (/(?:^|\/)(?:solana|sol|eth|ethereum|bsc|bnb|base|arbitrum|arb|avalanche|avax|polygon|monad|hyperevm|hype|elysium|ely|robinhood|rbh|unichain|xlayer|abstract|megaeth|ink|story|plasma|stable|tempo|arc)\.(?:svg|png|webp|jpg|jpeg)$/i.test(s)) return true;
    if (/\b(?:solana|ethereum|bsc|bnb\s*chain|base\s*chain|arbitrum|avalanche|chain)\b/i.test(alt) && !/basemint/i.test(alt)) return true;
    return false;
  }

  function isDexOrLaunchpadIconUrl(src = '') {
    const s = decodeImageSrcHint(src).toLowerCase();
    if (!s) return false;
    if (/\/tokens?\/[^/]+\/icon(?:[?#]|$)/i.test(s)) return false;
    if (/\/(?:logos\/)?(?:dex|launchpads?|factor(?:y|ies)|protocols?)\//i.test(s)) return true;
    return /(?:^|[/._-])(?:launchpad|factory|pumpfun|pump_fun|pumpswap|fourmeme|four_meme|noxafun|noxa_fun|clanker|basemint|nadfun|nad_fun|launchlab|bags|moonshot|believe|bonk|torch|zora|boop|virtuals|raydium|meteora|orca|uniswap|pancake|pancakeswap|aerodrome|velodrome|sushiswap|jupiter|camelot|quickswap|traderjoe|baseswap|kyber|balancer|curve)(?:[/._-]|\.(?:png|svg|webp|jpg|jpeg)|$)/i.test(s);
  }

  function getImgSrcAttr(img) {
    if (!img) return '';
    return sanitizeUrl(img.currentSrc || img.getAttribute?.('src') || img.src || img.getAttribute?.('data-src') || '');
  }

  function findAvatarContainer(mainImg, card) {
    if (!mainImg) return null;
    let cur = mainImg.parentElement;
    let best = null;
    for (let depth = 0; depth < 3 && cur; depth++, cur = cur.parentElement) {
      if (card && cur === card) {
        if (depth === 0) {
          const cardImgs = cur.querySelectorAll?.('img')?.length || 0;
          const hasNestedTokLinks = Boolean(cur.querySelector?.('a[href*="/token/"]'));
          if (cardImgs <= 3 && !hasNestedTokLinks) best = cur;
        }
        break;
      }
      const imgCount = cur.querySelectorAll?.('img')?.length || 0;
      if (imgCount > 4) break;
      if (cur.querySelector?.('a[href*="/token/"]')) break;
      best = cur;
    }
    return best;
  }

  function extractDomCornerLaunchpad(card, mainImg = null) {
    if (!card?.querySelectorAll) return { launchpad: '', launchpadIcon: '' };
    const attrLp = card.getAttribute?.('data-launchpad') || card.getAttribute?.('data-factory')
      || card.getAttribute?.('data-dex') || card.dataset?.launchpad || card.dataset?.factory || card.dataset?.dex || '';
    let launchpad = attrLp ? normalizeLaunchpadSlug(attrLp) : '';
    let launchpadIcon = '';
    const avWrap = findAvatarContainer(mainImg, card);
    const imgs = [...(card.querySelectorAll('img') || [])];
    for (const img of imgs) {
      if (img === mainImg) continue;
      const src = getImgSrcAttr(img);
      if (!src || isChainBadgeImg(img, src)) continue;
      const alt = String(img.getAttribute?.('alt') || img.alt || img.getAttribute?.('title') || img.title || '').trim();
      const elLp = img.getAttribute?.('data-launchpad') || img.getAttribute?.('data-factory') || img.getAttribute?.('data-dex')
        || img.dataset?.launchpad || img.dataset?.factory || img.dataset?.dex || '';
      const cls = String(img.className || '') + ' ' + String(img.parentElement?.className || '');
      const hasLpUrl = isDexOrLaunchpadIconUrl(src);
      const normAlt = alt ? alt.toLowerCase().replace(/[\s.-]+/g, '_') : '';
      const hasLpHint = Boolean(
        elLp
        || (normAlt && (Object.hasOwn(LAUNCHPAD_ALIAS_MAP, normAlt) || Boolean(lookupFactoryRegistry(alt))))
        || /badge|corner|launchpad|factory|dex|protocol/i.test(cls)
      );
      const sameAvWrap = Boolean(avWrap && (avWrap === img.parentElement || avWrap.contains?.(img)));
      if (hasLpUrl || hasLpHint || sameAvWrap) {
        launchpadIcon = src;
        if (!launchpad) {
          launchpad = normalizeLaunchpadSlug(elLp || alt) || inferLaunchpadFromIconUrl(src);
        }
        break;
      }
    }
    if (!launchpad && !launchpadIcon && avWrap && avWrap !== card && avWrap.querySelectorAll) {
      for (const el of avWrap.querySelectorAll('[data-launchpad], [data-factory], [data-dex], svg, [title], [aria-label]') || []) {
        if (el === mainImg || el.contains?.(mainImg)) continue;
        const cand = String(
          el.getAttribute?.('data-launchpad') || el.getAttribute?.('data-factory') || el.getAttribute?.('data-dex')
          || el.dataset?.launchpad || el.dataset?.factory || el.dataset?.dex
          || el.getAttribute?.('aria-label') || el.getAttribute?.('title')
          || el.querySelector?.('title')?.textContent || ''
        ).trim();
        if (!cand) continue;
        const reg = lookupFactoryRegistry(cand);
        const normCand = normalizeLaunchpadSlug(cand);
        if (reg?.logoUrl || (normCand && Object.hasOwn(LAUNCHPAD_BADGE_SPECS, normCand))) {
          launchpad = reg?.key || normCand;
          launchpadIcon = reg?.logoUrl || '';
          break;
        }
      }
    }
    if (launchpad && !launchpadIcon) {
      const reg = resolveBasedbotLaunchpad({ launchpad });
      if (reg.launchpadIcon) launchpadIcon = reg.launchpadIcon;
    }
    return { launchpad, launchpadIcon };
  }

  function scrapeTokenLinksFromRoot(root, chainHint = '', allowSubBar = false) {
    if (!root?.querySelectorAll) return [];
    const out = [];
    const seen = new Set();
    for (const a of root.querySelectorAll('a[href*="/token/"]') || []) {
      if (isExcludedChromeEl(a, allowSubBar)) continue;
      const href = a.getAttribute('href') || '';
      const parsed = parseTokenHref(href, chainHint);
      if (!parsed.addr || !parsed.chain || seen.has(parsed.key)) continue;
      seen.add(parsed.key);
      let card = a.closest('tr, [role="row"], [data-index], article, li, [data-testid*="row"], [data-testid*="card"], [data-testid*="token"]') || a;
      if (card === a && !(a.querySelectorAll?.('img')?.length)) {
        let p = a.parentElement;
        for (let depth = 0; depth < 3 && p && p !== root && !isExcludedChromeEl(p, allowSubBar); depth++, p = p.parentElement) {
          const pLinks = [...(p.querySelectorAll?.('a[href*="/token/"]') || [])];
          const uniqKeys = new Set(pLinks.map(el => parseTokenHref(el.getAttribute?.('href') || '', chainHint).key).filter(Boolean));
          if (uniqKeys.size > 1) break;
          if ((p.querySelectorAll?.('img')?.length || 0) > 0) {
            card = p;
            break;
          }
        }
      }
      const txtAll = compact(card.textContent || a.textContent || '');
      const mcVal = pickBasedbotMcFromText(txtAll);
      const priceRaw = pickBasedbotPriceFromText(txtAll, mcVal);
      const priceNum = priceRaw ? parseUsdPriceNumber(priceRaw) : NaN;
      const price = (Number.isFinite(priceNum) && priceNum > 0) ? formatCompactPriceUsd(priceNum) : priceRaw;
      const pctMatch = txtAll.match(/[+-]?\d+(?:\.\d+)?%/);
      const imgs = [...(card.querySelectorAll?.('img') || [])];
      const mainImg = imgs.find(im => {
        const s = getImgSrcAttr(im);
        return s && !isChainBadgeImg(im, s) && !isDexOrLaunchpadIconUrl(s);
      }) || imgs.find(im => {
        const s = getImgSrcAttr(im);
        return s && !isChainBadgeImg(im, s);
      }) || imgs[0] || null;
      const avatar = mainImg ? getImgSrcAttr(mainImg) : '';
      const { launchpad, launchpadIcon } = extractDomCornerLaunchpad(card, mainImg);
      let rawTitle = '';
      const childEls = a.querySelectorAll?.('span, b, strong, em, div') || [];
      for (const ch of childEls) {
        if (ch.querySelector?.('span, b, strong, em, div')) continue;
        const ct = compact(ch.textContent || '');
        if (!ct || ct.startsWith('$') || /^[+-]?\d[\d.,]*(?:\.\d+)?%$/.test(ct)) continue;
        const cleanedLeaf = compact(
          ct.replace(/\$[\d.,₀₁₂₃₄₅₆₇₈₉]+\s*[KMBT]?/gi, ' ')
            .replace(/[+-]?\d[\d.,]*(?:\.\d+)?%/g, ' ')
        );
        if (cleanedLeaf) {
          rawTitle = cleanedLeaf;
          break;
        }
      }
      if (!rawTitle) {
        const strippedTitle = compact(
          compact(a.textContent || '')
            .replace(/\$[\d.,₀₁₂₃₄₅₆₇₈₉]+\s*[KMBT]?/gi, ' ')
            .replace(/[+-]?\d[\d.,]*(?:\.\d+)?%/g, ' ')
        );
        rawTitle = strippedTitle || shortAddr(parsed.addr);
      }
      const pctVal = pctMatch ? pctMatch[0] : '';
      out.push({
        kind: 'token',
        id: parsed.key,
        chain: parsed.chain,
        addr: parsed.addr,
        title: rawTitle,
        href: `/token/${encodeURIComponent(parsed.chain)}/${encodeURIComponent(parsed.addr)}`,
        avatar,
        launchpad,
        launchpadIcon,
        mc: mcVal,
        mcAt: mcVal ? 1 : 0,
        price,
        ...(Number.isFinite(priceNum) && priceNum > 0 ? { priceNum, priceAt: 1 } : {}),
        pct24h: pctVal,
        pct: pctVal,
        pctAt: pctVal ? 1 : 0,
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
    let launchpad = '';
    let launchpadIcon = '';

    const mainRoot = doc.querySelector?.('main') || doc.querySelector?.('#__next') || doc.body || doc;
    if (mainRoot) {
      const h1 = mainRoot.querySelector?.('h1');
      if (h1 && !isIgnoredTokenHeaderEl(h1)) {
        const t = compact(h1.textContent || '');
        if (t && t.length <= 64) title = t;
      }
      let headerMainImg = null;
      let headerFallbackImg = null;
      const headerImgCandidates = [];
      const seenHeaderImgs = new Set();
      const pushHeaderImg = im => {
        if (!im || seenHeaderImgs.has(im)) return;
        seenHeaderImgs.add(im);
        headerImgCandidates.push(im);
      };
      for (const im of mainRoot.querySelectorAll?.('img[src*="token"], img[src*="storage.basedbot"], img[src*="_next/image"], h1 img') || []) {
        pushHeaderImg(im);
      }
      if (h1 && !isIgnoredTokenHeaderEl(h1)) {
        const hScope = h1.parentElement?.parentElement || h1.parentElement;
        if (hScope && !isIgnoredTokenHeaderEl(hScope)) {
          for (const im of hScope.querySelectorAll?.('img') || []) pushHeaderImg(im);
        }
      }
      for (const img of headerImgCandidates) {
        if (isIgnoredTokenHeaderEl(img)) continue;
        const src = getImgSrcAttr(img);
        if (!src || isChainBadgeImg(img, src)) continue;
        if (isDexOrLaunchpadIconUrl(src)) {
          if (!headerFallbackImg) headerFallbackImg = img;
          continue;
        }
        avatar = src;
        headerMainImg = img;
        break;
      }
      if (!headerMainImg && headerFallbackImg) {
        headerMainImg = headerFallbackImg;
        avatar = getImgSrcAttr(headerFallbackImg);
      }
      if (headerMainImg) {
        const avCard = findAvatarContainer(headerMainImg, mainRoot) || headerMainImg.parentElement?.parentElement || headerMainImg.parentElement || mainRoot;
        const lpDom = extractDomCornerLaunchpad(avCard, headerMainImg);
        launchpad = lpDom.launchpad;
        launchpadIcon = lpDom.launchpadIcon;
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
    if (!mc && !pct5m && !pct1h && !pct24h && !avatar && !launchpad && !launchpadIcon) return null;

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
      launchpad,
      launchpadIcon,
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
      const curPrice = it.price || '';
      const curPct = it.pct24h || it.pct || '';
      const curLp = it.launchpad || '';
      const curLpIcon = it.launchpadIcon || '';
      const curAvatar = it.avatar || '';
      const existingMeta = getTokenMetaFor(it);
      const hasAnyExistingMeta = Boolean(existingMeta?.mc || existingMeta?.pct24h || existingMeta?.price || existingMeta?.launchpad || existingMeta?.launchpadIcon);
      const fillsMissingVisual = Boolean(
        (curAvatar && (!isNonEmptyVal(existingMeta?.avatar) || !isNonEmptyVal(existingMeta?.domAvatar)))
        || (curLp && !isNonEmptyVal(existingMeta?.launchpad))
        || (curLpIcon && !isNonEmptyVal(existingMeta?.launchpadIcon))
      );
      const itemWithDom = curAvatar ? { ...it, domAvatar: curAvatar, _fromDomOnly: true } : { ...it, _fromDomOnly: true };
      if (!prev) {
        lastDomBarByKey.set(key, { mc: curMc, price: curPrice, pct: curPct, lp: curLp, lpIcon: curLpIcon, avatar: curAvatar });
        const fillsMissingField = Boolean(
          (curMc && !isNonEmptyVal(existingMeta?.mc))
          || (curPrice && !isNonEmptyVal(existingMeta?.price))
          || (curPct && !isNonEmptyVal(existingMeta?.pct24h))
          || fillsMissingVisual
        );
        if ((!hasAnyExistingMeta && (curMc || curPrice || curPct || curLp || curLpIcon)) || fillsMissingField) {
          changedItems.push(itemWithDom);
        }
        continue;
      }
      if ((curMc && curMc !== prev.mc) || (curPrice && curPrice !== prev.price) || (curPct && curPct !== prev.pct) || (curLp && curLp !== prev.lp) || (curLpIcon && curLpIcon !== prev.lpIcon) || (curAvatar && curAvatar !== prev.avatar) || fillsMissingVisual) {
        lastDomBarByKey.set(key, {
          mc: curMc || prev.mc,
          price: curPrice || prev.price,
          pct: curPct || prev.pct,
          lp: curLp || prev.lp,
          lpIcon: curLpIcon || prev.lpIcon,
          avatar: curAvatar || prev.avatar
        });
        changedItems.push({
          ...itemWithDom,
          avatar: (curAvatar !== prev.avatar || !isNonEmptyVal(existingMeta?.avatar) || !isNonEmptyVal(existingMeta?.domAvatar)) ? curAvatar : '',
          domAvatar: (curAvatar !== prev.avatar || !isNonEmptyVal(existingMeta?.domAvatar)) ? curAvatar : '',
          mc: curMc !== prev.mc ? curMc : '',
          mcAt: curMc !== prev.mc ? it.mcAt : 0,
          price: curPrice !== prev.price ? curPrice : '',
          priceNum: curPrice !== prev.price ? it.priceNum : undefined,
          priceAt: curPrice !== prev.price ? it.priceAt : 0,
          launchpad: (curLp !== prev.lp || !isNonEmptyVal(existingMeta?.launchpad)) ? curLp : '',
          launchpadIcon: (curLpIcon !== prev.lpIcon || !isNonEmptyVal(existingMeta?.launchpadIcon)) ? curLpIcon : '',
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
    const subBar = doc.querySelector('#__next > div > div:nth-child(2)') || doc.querySelector('[data-xxbb-watchlist-bar="true"]');
    const rawItems = subBar ? scrapeTokenLinksFromRoot(subBar, colChain, true) : [];
    for (let i = 0; i < rawItems.length; i++) {
      const it = rawItems[i];
      if (!it?.addr) continue;
      if (!it.price || !it.launchpad || !it.launchpadIcon) {
        const cid = discoveredChainIds.get(normalizeBasedbotChainKey(it.chain));
        const snap = cid !== undefined ? lookupBasedbotSnapshot(cid, it.addr) : null;
        if (snap) {
          const next = { ...it };
          if (!next.price) {
            const pNum = extractPriceUsdFromRecord(snap);
            if (Number.isFinite(pNum) && pNum > 0) {
              next.priceNum = pNum;
              next.price = formatCompactPriceUsd(pNum);
              next.priceAt = 1;
            }
          }
          if (!next.launchpad || !next.launchpadIcon) {
            const lp = resolveBasedbotLaunchpad(snap);
            if (!next.launchpad && lp.launchpad) next.launchpad = lp.launchpad;
            if (!next.launchpadIcon && lp.launchpadIcon) next.launchpadIcon = lp.launchpadIcon;
          }
          rawItems[i] = next;
        }
      }
    }
    if (rawItems.length) mergeDomScrapedItemsToMeta(rawItems, 'favbar');
    const items = filterTombstonedFavItems(rawItems.map(it => enrichTokenItem(it)), colChain);
    return colChain && colChain !== 'all' ? filterItemsByBasedbotChain(items, colChain) : items;
  }

  function readBasedbotTrendingDom(doc, colChain, opts = null) {
    if (!doc) return [];
    const p = doc?.location?.pathname ? String(doc.location.pathname) : (typeof location !== 'undefined' ? String(location.pathname || '') : '');
    if (!/^\/(?:base|pulse|trenches|discover|$)/i.test(p) && !doc.querySelector?.('[data-xxbb-trending-dom]')) return [];
    const mainArea = doc.querySelector?.('main') || doc.querySelector?.('#__next') || doc.body || doc;
    const rawItems = scrapeTokenLinksFromRoot(mainArea, colChain, false);
    if (opts?.raw) {
      return colChain && colChain !== 'all' ? filterItemsByBasedbotChain(rawItems, colChain) : rawItems;
    }
    if (rawItems.length) mergeDomScrapedItemsToMeta(rawItems, 'trenddom');
    const items = rawItems.map(it => enrichTokenItem(it));
    return colChain && colChain !== 'all' ? filterItemsByBasedbotChain(items, colChain) : items;
  }

  function isTokenDashboardTableEl(el) {
    if (!el?.closest) return false;
    if (el.closest('[data-xxbb-dashboard], [data-xxbb-trade-pane], [data-xxbb-watchlist-bar]')) return true;
    const tbl = el.closest('table.w-full.table-fixed');
    if (!tbl) return false;
    const hdrTxt = compact(tbl.querySelector?.('thead')?.textContent || '');
    if (/(?:钱包|Wallet)/i.test(hdrTxt) && /(?:市值|MC)/i.test(hdrTxt) && /(?:交易|Trade|Tx)/i.test(hdrTxt)) {
      return false;
    }
    return true;
  }

  function findNativeLiveTradesRoots(doc) {
    const roots = [];
    if (!doc?.querySelectorAll) return roots;
    const seen = new Set();
    const LIVE_TRADES_HDR_RE = /^(?:实时交易|Live\s*Trades|钱包追踪器?|Wallet\s*Tracker)(?:\s*[\(\[（]?\d+[\)\]）]?)?$/i;
    const candidates = doc.querySelectorAll('h1, h2, h3, h4, button, [role="tab"], span, div, th') || [];
    for (const el of candidates) {
      if (isExcludedChromeEl(el, false, true)) continue;
      if (isTokenDashboardTableEl(el)) continue;
      const t = compact(el.textContent || '');
      if (!t || t.length > 36) continue;
      if (!LIVE_TRADES_HDR_RE.test(t)) continue;
      let cur = el.parentElement;
      for (let depth = 0; cur && depth < 8; depth++, cur = cur.parentElement) {
        if (isExcludedChromeEl(cur, false, true)) break;
        if (cur === doc.body || cur === doc.documentElement || cur.id === '__next') break;
        if (cur.querySelector?.('[data-xxbb-sb-dock]')) break;
        if (cur.querySelector?.('a[href*="/token/"]')) {
          if (!seen.has(cur)) { seen.add(cur); roots.push(cur); }
          break;
        }
      }
    }
    for (const hdr of doc.querySelectorAll('thead, [role="rowgroup"], [role="row"], div') || []) {
      if (isExcludedChromeEl(hdr, false, true) || isTokenDashboardTableEl(hdr)) continue;
      const ht = compact(hdr.textContent || '');
      if (!ht || ht.length > 48) continue;
      if (!((/(?:钱包|Wallet)/i.test(ht) && /(?:市值|MC)/i.test(ht) && /(?:交易|Trade|Tx)/i.test(ht)))) continue;
      const container = hdr.closest?.('table') || hdr.parentElement;
      if (!container || isExcludedChromeEl(container, false, true) || container === doc.body || container === doc.documentElement || container.id === '__next') continue;
      if (container.querySelector?.('[data-xxbb-sb-dock]')) continue;
      if (container.querySelector?.('a[href*="/token/"]') && !seen.has(container)) {
        seen.add(container);
        roots.push(container);
      }
    }
    return roots;
  }

  function parseCompactAgeToMs(ageText) {
    const s = String(ageText || '').trim().toLowerCase();
    if (s === '刚刚' || s === 'now' || s === 'just now' || s === '<1m' || s === '< 1m') return Date.now();
    const m = s.match(/^(\d+)\s*([smhdy])(?:\s*ago)?$/i);
    if (m) {
      const n = Number(m[1]);
      if (!Number.isFinite(n) || n < 0) return 0;
      const unitSec = { s: 1, m: 60, h: 3600, d: 86400, y: 86400 * 365 }[m[2].toLowerCase()] || 0;
      return unitSec ? Math.max(1, Date.now() - n * unitSec * 1000) : 0;
    }
    const mZh = s.match(/^(\d+)\s*(秒|分钟?|小时|天|年)前?$/);
    if (!mZh) return 0;
    const n = Number(mZh[1]);
    if (!Number.isFinite(n) || n < 0) return 0;
    const unitSec = { '秒': 1, '分': 60, '分钟': 60, '小时': 3600, '天': 86400, '年': 86400 * 365 }[mZh[2]] || 0;
    return unitSec ? Math.max(1, Date.now() - n * unitSec * 1000) : 0;
  }

  function readBasedbotTrackDom(doc, colChain) {
    if (!doc) return [];
    const p = doc?.location?.pathname ? String(doc.location.pathname) : (typeof location !== 'undefined' ? String(location.pathname || '') : '');
    const isTrackersRoute = /^\/trackers\b/i.test(p);
    const scanRoots = isTrackersRoute ? [doc.body || doc] : findNativeLiveTradesRoots(doc);
    if (!scanRoots.length) return [];

    const { walletMap, groupNames } = readBasedbotTrackedWallets();
    const walletByLabel = new Map();
    for (const entry of walletMap.values()) {
      const lbl = compact(entry.label || '').toLowerCase();
      if (lbl && !walletByLabel.has(lbl)) walletByLabel.set(lbl, entry);
      const strippedLbl = compact(stripLeadingWalletEmoji(entry.label || '', entry.emoji || '')).toLowerCase();
      if (strippedLbl && !walletByLabel.has(strippedLbl)) walletByLabel.set(strippedLbl, entry);
    }
    const sortedLabelKeys = [...walletByLabel.keys()].sort((a, b) => b.length - a.length);
    const findWalletByLabelText = rawTxt => {
      const lower = compact(rawTxt || '').toLowerCase();
      if (!lower) return null;
      const exact = walletByLabel.get(lower);
      if (exact) return exact;
      for (const lbl of sortedLabelKeys) {
        if (!lower.startsWith(lbl) || lower.length <= lbl.length) continue;
        const rest = lower.slice(lbl.length).trim();
        const isKnownGroup = Boolean(rest && groupNames?.has(rest));
        const hasSafePrefix = lbl.length >= 6 || /[\s｜|_.-]/.test(lbl) || (lbl.length >= 4 && !/^[a-z0-9]+$/.test(lower));
        if (isKnownGroup || hasSafePrefix) return walletByLabel.get(lbl);
      }
      return null;
    };

    const out = [];
    const seen = new Set();
    const seenCards = new Set();
    const SELL_DOM_RE = /(?:卖出|减仓|减持|清仓|平仓)|(?:^|[^a-z])(?:sell(?:[\s_-]*(?:all|partial))?|sold|reduce|close|clear)(?=[^a-z]|$)/i;
    const BUY_DOM_RE = /(?:买入|加仓|建仓|增持)|(?:^|[^a-z])(?:buy(?:[\s_-]*more)?|bought|open|add)(?=[^a-z]|$)/i;
    const TOKEN_ACTION_AGE_TAIL_RE = /(?:加仓|建仓|减仓|清仓|买入|卖出|转入|转出|buy(?:\s*more)?|sell(?:\s*all|\s*partial)?)\s*(?:\d+\s*[smhdy])?$/i;
    const TOKEN_WS_AGE_TAIL_RE = /\s+(?:\d+\s*[smhdy](?:\s*ago)?|\d+\s*(?:秒|分钟?|小时|天|年)前?|<1m|刚刚|now)$/i;
    const UNIT_LIST = 'WSOL|SOL|WBNB|BNB|WETH|ETH|WOKB|OKB|WMON|USDC|USDT0?|HYPE|LAVA|ELY|AVAX|MON|IP|XPL';
    const UNIT_OR_USD_RE = new RegExp(`\\$[\\d.,]+\\s*[KMB]?|(?:0\\.0[₀₁₂₃₄₅₆₇₈₉]+\\d+|(?:^|[^0-9.])\\d[\\d,]*(?:\\.\\d+)?(?:\\s*[KMB])?)\\s*(?:${UNIT_LIST})\\b`, 'i');
    const SIDE_NUM_RE = new RegExp(`(?:buy|bought|sell|sold|买入|卖出|加仓|减仓|建仓|清仓)\\s*(0\\.0[₀₁₂₃₄₅₆₇₈₉]+\\d+|\\d[\\d,]*(?:\\.\\d+)?(?:\\s*[KMB])?)(?!\\s*[smhdy](?![a-z]))(?![0-9.])(?:\\s*(${UNIT_LIST})\\b)?`, 'i');

    for (const root of scanRoots) {
      if (!root?.querySelectorAll) continue;
      const links = root.querySelectorAll('a[href*="/token/"]') || [];
      if (!links.length) continue;
      for (const a of links) {
        if (isExcludedChromeEl(a, false, true)) continue;
        if (isTokenDashboardTableEl(a)) continue;
        const parsed = parseTokenHref(a.getAttribute('href') || '', colChain);
        if (!parsed.addr || !parsed.chain) continue;

        let card = a.closest?.('tr, [role="row"], [data-index], article, li') || null;
        if (!card && (a.children?.length || 0) >= 2) {
          const aJoined = [...a.children].map(ch => compact(ch.textContent || '')).filter(Boolean).join(' ');
          if (aJoined && (SELL_DOM_RE.test(aJoined) || BUY_DOM_RE.test(aJoined)) && (UNIT_OR_USD_RE.test(aJoined) || SIDE_NUM_RE.test(aJoined))) {
            card = a;
          }
        }
        if (!card) {
          let cur = a.parentElement;
          for (let depth = 0; cur && depth < 6; depth++, cur = cur.parentElement) {
            if (cur === root || cur === doc.body || cur === doc.documentElement || cur.id === '__next' || cur.tagName === 'TABLE' || cur.tagName === 'TBODY') break;
            if (isExcludedChromeEl(cur, false, true)) break;
            const tokKeys = new Set();
            for (const subA of cur.querySelectorAll?.('a[href*="/token/"]') || []) {
              const pSub = parseTokenHref(subA.getAttribute('href') || '', colChain);
              if (pSub.key) tokKeys.add(pSub.key);
              if (tokKeys.size > 1) break;
            }
            if (tokKeys.size > 1) break;
            const cTxt = compact(cur.textContent || '');
            if (!cTxt || cTxt.length > 420) break;
            const childJoined = cur.children?.length
              ? [...cur.children].map(ch => compact(ch.textContent || '')).filter(Boolean).join(' ')
              : cTxt;
            const hasSideAmt = (SELL_DOM_RE.test(childJoined) || BUY_DOM_RE.test(childJoined)) && (UNIT_OR_USD_RE.test(childJoined) || SIDE_NUM_RE.test(childJoined));
            if (hasSideAmt) { card = cur; break; }
          }
        }
        if (!card || seenCards.has(card)) continue;
        seenCards.add(card);

        const rawCardText = compact(card.textContent || '');
        const CELL_TAGS = new Set(['A', 'TD', 'TH', 'DIV', 'SPAN']);
        const isWrapperAnchor = anc => {
          if (!anc || anc.tagName !== 'A') return false;
          const aTxt = compact(anc.textContent || '');
          if (aTxt && aTxt === rawCardText && (anc.children?.length || 0) >= 2) return true;
          const cellKids = [...(anc.children || [])].filter(ch => {
            const tg = String(ch.tagName || '').toUpperCase();
            return (CELL_TAGS.has(tg) || ch.getAttribute?.('role') === 'cell') && compact(ch.textContent || '').length > 0;
          });
          return cellKids.length >= 2 && new Set(cellKids.map(ch => compact(ch.textContent || ''))).size >= 2;
        };
        const hasChildCellText = el => {
          for (const ch of el.children || []) {
            const tg = String(ch.tagName || '').toUpperCase();
            if (tg === 'SVG' || tg === 'IMG' || tg === 'PATH' || tg === 'CIRCLE' || tg === 'RECT' || tg === 'BR' || tg === 'SUB' || tg === 'SUP' || tg === 'I') continue;
            if ((CELL_TAGS.has(tg) || ch.getAttribute?.('role') === 'cell') && compact(ch.textContent || '').length > 0) return true;
            if (hasChildCellText(ch)) return true;
          }
          return false;
        };
        const cellNodes = [...(card.querySelectorAll?.('a, td, [role="cell"], span, div') || [])];
        const cellTexts = [];
        const seenCellTxt = new Set();
        for (const cn of cellNodes) {
          if (cn.tagName === 'A') {
            if (isWrapperAnchor(cn)) continue;
          } else {
            const ancA = cn.closest?.('a');
            if (ancA && !isWrapperAnchor(ancA)) continue;
            if (hasChildCellText(cn)) continue;
          }
          const ct = compact(cn.textContent || '');
          if (!ct || ct === rawCardText || seenCellTxt.has(ct)) continue;
          seenCellTxt.add(ct);
          cellTexts.push(ct);
        }
        const txtAll = cellTexts.length ? cellTexts.join(' ') : rawCardText;
        const mcVal = pickBasedbotMcFromText(txtAll);
        const stripped = mcVal ? txtAll.replace(mcVal, ' ') : txtAll;
        const tradeCell = cellTexts.find(ct => /^(?:buy|bought|sell|sold|reduce|close|clear|买入|卖出|加仓|减仓|减持|建仓|清仓|平仓)\s*(?:\$|\d|0\.0[₀₁₂₃₄₅₆₇₈₉])/i.test(ct)) || '';
        const sideSource = tradeCell || txtAll;
        const isSell = SELL_DOM_RE.test(sideSource);
        const isBuy = !isSell && BUY_DOM_RE.test(sideSource);
        if (!isSell && !isBuy) continue;
        const amtSource = tradeCell || stripped;
        const unitOrUsd = amtSource.match(UNIT_OR_USD_RE) || (tradeCell ? stripped.match(UNIT_OR_USD_RE) : null);
        const sideNum = !unitOrUsd ? (amtSource.match(SIDE_NUM_RE) || (tradeCell ? stripped.match(SIDE_NUM_RE) : null)) : null;
        const chainUnit = unitForBasedbotChain(parsed.chain);
        let amountStr = '';
        let rawNativeNum;
        let domUsdNum;
        if (unitOrUsd) {
          amountStr = unitOrUsd[0].replace(/^[^$0-9]+/, '').replace(/\s+/g, ' ').trim();
          if (amountStr.startsWith('$')) {
            const parsedUsd = parseUsdPriceNumber(amountStr);
            if (Number.isFinite(parsedUsd) && parsedUsd > 0) domUsdNum = parsedUsd;
          } else {
            amountStr = amountStr.replace(/^((?:0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+|\d[\d,]*(?:\.\d+)?)\s*[KMB]?)\s*([A-Za-z][A-Za-z0-9]*)$/i, (_, num, u) => num.replace(/\s+/g, '') + ' ' + u.toUpperCase());
          }
          const parsedU = parseTrackNativeAmount(amountStr, parsed.chain);
          if (parsedU !== null) rawNativeNum = parsedU;
        } else if (sideNum) {
          const numToken = sideNum[1].replace(/\s+/g, '');
          const explicitUnit = sideNum[2] ? sideNum[2].toUpperCase() : chainUnit;
          amountStr = explicitUnit ? `${numToken} ${explicitUnit}` : numToken;
          const parsedAmt = parseTrackNativeAmount(amountStr, parsed.chain);
          if (parsedAmt !== null) rawNativeNum = parsedAmt;
          else {
            const parsedN = /[₀₁₂₃₄₅₆₇₈₉]/.test(numToken) ? parseUsdPriceNumber(numToken) : Number(numToken.replace(/,/g, ''));
            if (Number.isFinite(parsedN) && parsedN > 0) rawNativeNum = parsedN;
          }
        }
        if (!amountStr) continue;

        let rawSymbol = '';
        const symCandidates = [];
        for (const ta of card.querySelectorAll?.('a[href*="/token/"]') || []) {
          if (isWrapperAnchor(ta)) continue;
          symCandidates.push(compact(ta.textContent || ''));
        }
        if (!symCandidates.length && cellTexts.length) {
          for (const ct of cellTexts) symCandidates.push(ct);
        }
        for (const t of symCandidates) {
          if (!t || (mcVal && t === mcVal)) continue;
          if (/^\$[\d.,₀₁₂₃₄₅₆₇₈₉]+\s*[KMBT]?$/i.test(t) || /^(?:\d+\s*[smhdy](?:\s*ago)?|\d+\s*(?:秒|分钟?|小时|天|年)前?|<1m|刚刚|now|just now)$/i.test(t)) continue;
          if (/^(?:buy|bought|sell|sold|买入|卖出|加仓|减仓|建仓|清仓)(?:\s*[$0-9₀-₉.,KMBT]+.*)?$/i.test(t)) continue;
          if (findWalletByLabelText(t)) continue;
          const cleaned = compact(t.replace(TOKEN_ACTION_AGE_TAIL_RE, '').replace(TOKEN_WS_AGE_TAIL_RE, ''));
          if (cleaned && (TOKEN_ACTION_AGE_TAIL_RE.test(t) || !rawSymbol)) {
            rawSymbol = cleaned;
            if (TOKEN_ACTION_AGE_TAIL_RE.test(t)) break;
          }
        }
        if (!rawSymbol) {
          const fallbackSrc = cellTexts[0] || compact(a.textContent || '');
          rawSymbol = compact(fallbackSrc.replace(TOKEN_ACTION_AGE_TAIL_RE, '').replace(TOKEN_WS_AGE_TAIL_RE, '')) || shortAddr(parsed.addr);
        }

        const walletEl = card.querySelector?.('a[href*="/wallet/"], a[href*="/address/"], a[href*="/profile/"], a[href*="/portfolio/"]');
        const walletHref = walletEl ? (walletEl.getAttribute('href') || '') : '';
        const walletAddrMatch = walletHref.match(/(0x[a-fA-F0-9]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})/);
        const rawWalletAddr = walletAddrMatch ? walletAddrMatch[1] : '';
        const normWallet = rawWalletAddr ? (/^0x/i.test(rawWalletAddr) ? rawWalletAddr.toLowerCase() : rawWalletAddr) : '';
        if (!isTrackersRoute && walletMap.size > 0 && normWallet && !walletMap.has(normWallet)) continue;
        let mappedWallet = normWallet ? walletMap.get(normWallet) : null;

        let makerTxt = compact(mappedWallet?.label || walletEl?.textContent || '');
        if (!makerTxt) {
          for (const ct of cellTexts) {
            const hit = findWalletByLabelText(ct);
            if (hit) {
              mappedWallet = hit;
              makerTxt = hit.label || ct;
              break;
            }
          }
        }
        if (!makerTxt) {
          for (const ct of cellTexts) {
            if (rawSymbol && ct === rawSymbol) continue;
            if (mcVal && ct === mcVal) continue;
            if (/^\$[\d.,₀₁₂₃₄₅₆₇₈₉]+\s*[KMBT]?$/i.test(ct)) continue;
            if (/^\d+\s*[smhdy]$/i.test(ct) || /^\d{1,2}:\d{2}(?::\d{2})?$/.test(ct) || /^(?:刚刚|now)$/i.test(ct)) continue;
            if (/^(?:buy|bought|sell|sold|买入|卖出|加仓|减仓|建仓|清仓)(?:\s*[$0-9₀-₉.,KMBT]+.*)?$/i.test(ct)) continue;
            if (TOKEN_ACTION_AGE_TAIL_RE.test(ct)) continue;
            makerTxt = ct;
            break;
          }
        }
        if (!makerTxt) continue;

        const walletAddress = rawWalletAddr || mappedWallet?.address || '';
        const makerHref = resolveBasedbotWalletHref({ makerHref: walletHref, walletAddress });

        let ageStr = '';
        for (let ci = cellTexts.length - 1; ci >= 0; ci--) {
          if (/^(?:\d+\s*[smhdy](?:\s*ago)?|\d+\s*(?:秒|分钟?|小时|天|年)前?|<1m|刚刚|now|just now)$/i.test(cellTexts[ci])) {
            ageStr = cellTexts[ci].replace(/\s*ago$/i, '').replace(/\s+/g, '');
            break;
          }
        }
        const tsMs = ageStr ? parseCompactAgeToMs(ageStr) : 0;

        const sideText = /加仓/.test(txtAll) ? '加仓'
          : (/建仓/.test(txtAll) ? '建仓'
            : (/清仓/.test(txtAll) ? '清仓'
              : (/减仓/.test(txtAll) ? '减仓' : (isSell ? '卖出' : '买入'))));

        const dedupeId = `${parsed.key}:${(walletAddress ? (/^0x/i.test(walletAddress) ? walletAddress.toLowerCase() : walletAddress) : makerTxt)}:${isSell ? 'sell' : 'buy'}:${amountStr}`;
        if (seen.has(dedupeId)) continue;
        seen.add(dedupeId);
        out.push({
          kind: 'track',
          id: 'domtr:' + dedupeId,
          chain: parsed.chain,
          addr: parsed.addr,
          symbol: rawSymbol,
          href: `/token/${encodeURIComponent(parsed.chain)}/${encodeURIComponent(parsed.addr)}`,
          walletAddress,
          makerHref,
          maker: makerTxt,
          walletAvatar: mappedWallet?.avatar || '',
          walletEmoji: mappedWallet?.emoji || '',
          side: isSell ? 'sell' : 'buy',
          sideText,
          down: isSell,
          amount: amountStr,
          ...(Number.isFinite(rawNativeNum) ? { nativeAmount: rawNativeNum } : {}),
          ...(Number.isFinite(domUsdNum) && domUsdNum > 0 ? { usdAmount: domUsdNum } : {}),
          ...(chainUnit ? { nativeUnit: chainUnit } : {}),
          mc: mcVal || '—',
          tsMs,
          age: ageStr
        });
      }
    }
    return out;
  }

  function readBasedbotMonitorDom(doc, colChain, opts = null) {
    if (!doc) return [];
    const p = doc?.location?.pathname ? String(doc.location.pathname) : (typeof location !== 'undefined' ? String(location.pathname || '') : '');
    if (!/^\/(?:trackers|pulse)\b/i.test(p)) return [];
    const rawItems = scrapeTokenLinksFromRoot(doc.body || doc, colChain, false);
    if (opts?.raw) return rawItems;
    if (rawItems.length) mergeDomScrapedItemsToMeta(rawItems, 'mondom');
    return rawItems.map(it => enrichTokenItem(it));
  }

  const X_RESERVED_PATHS = new Set(['i', 'home', 'search', 'explore', 'intent', 'hashtag', 'settings', 'notifications', 'messages', 'compose', 'tos', 'privacy']);

  function findNativeXTrackerRoot(doc) {
    if (!doc?.querySelectorAll) return null;
    const explicit = doc.querySelectorAll('[data-testid*="x-tracker"], [data-x-tracker], [aria-label*="X 追踪"], [aria-label*="X Tracker"]') || [];
    for (const el of explicit) {
      if (!isExcludedChromeEl(el, false, true)) return el;
    }
    const candidates = doc.querySelectorAll('h1, h2, h3, h4, span, div, p') || [];
    for (const el of candidates) {
      if (isExcludedChromeEl(el, false, true)) continue;
      const t = compact(el.textContent || '');
      if (!/^(?:X\s*追踪器|X\s*Tracker)$/i.test(t)) continue;
      let cur = el.parentElement;
      for (let depth = 0; cur && depth < 5; depth++, cur = cur.parentElement) {
        if (isExcludedChromeEl(cur, false, true)) break;
        if (cur === doc.body || cur === doc.documentElement || cur.id === '__next') break;
        if (cur.querySelector?.('[data-xxbb-sb-dock]')) break;
        const txt = compact(cur.textContent || '');
        const hasTrackerChrome = /你关注的\s*X\s*账号|Tweets\s+from\s+X\s+accounts\s+you\s+follow|x\.com\/|twitter\.com\//i.test(txt)
          || Boolean(cur.querySelector?.('article, [data-tweet-id], [data-post-id], a[href*="x.com/"], a[href*="twitter.com/"]'));
        if (hasTrackerChrome) return cur;
      }
      if (el.parentElement && !isExcludedChromeEl(el.parentElement, false, true)) return el.parentElement;
    }
    return null;
  }

  const NATIVE_TW_DROP_TAGS = new Set([
    'SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'STYLE', 'LINK', 'META', 'BASE',
    'FRAME', 'FRAMESET', 'APPLET', 'PORTAL', 'FORM'
  ]);
  const NATIVE_TW_VOID_TAGS = new Set(['IMG', 'BR', 'HR', 'SOURCE', 'WBR']);
  const NATIVE_TW_SAFE_ATTRS = new Set([
    'class', 'alt', 'title', 'target', 'rel', 'width', 'height', 'viewbox', 'fill',
    'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'd', 'cx', 'cy',
    'r', 'x', 'y', 'points', 'rx', 'ry', 'datetime', 'aria-label', 'aria-hidden',
    'role', 'controls', 'playsinline', 'preload', 'loading', 'referrerpolicy',
    'data-testid', 'data-tweet-id', 'data-post-id', 'data-xxbb-native-tok'
  ]);
  const NATIVE_TW_URL_ATTRS = new Set(['href', 'src', 'poster', 'data-src']);

  function escapeHtmlText(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function escapeHtmlAttr(s) {
    return escapeHtmlText(s).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function sanitizeNativeHtmlString(rawHtml) {
    const s = String(rawHtml || '');
    if (!s) return '';
    return s
      .replace(/<\s*(script|iframe|object|embed|noscript|style|link|meta|base|frame|frameset|applet|portal|form)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/<\s*(script|iframe|object|embed|noscript|style|link|meta|base|frame|frameset|applet|portal|form)\b[^>]*\/?>/gi, '')
      .replace(/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\s+(href|src|poster|data-src|formaction|xlink:href)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^']*'|(?:javascript|vbscript):[^\s>]+)/gi, '');
  }

  function collectSafeDomAttrs(el) {
    const out = {};
    if (!el) return out;
    const rawPairs = [];
    if (el.attributes && typeof el.attributes.length === 'number') {
      for (let i = 0; i < el.attributes.length; i++) {
        const a = el.attributes[i];
        if (a && a.name) rawPairs.push([a.name, a.value]);
      }
    } else if (el.attrs && typeof el.attrs === 'object') {
      for (const [k, v] of Object.entries(el.attrs)) rawPairs.push([k, v]);
    }
    const cls = typeof el.className === 'string' ? el.className.trim() : '';
    if (cls) rawPairs.push(['class', cls]);
    for (const [rawName, rawVal] of rawPairs) {
      const name = String(rawName || '').trim();
      const lower = name.toLowerCase();
      if (!name || lower.startsWith('on') || lower === 'srcdoc' || lower === 'formaction' || lower === 'style') continue;
      if (NATIVE_TW_URL_ATTRS.has(lower)) {
        const cleanUrl = sanitizeUrl(rawVal);
        if (cleanUrl) out[lower] = cleanUrl;
        continue;
      }
      if (NATIVE_TW_SAFE_ATTRS.has(lower) || /^data-(?:xxbb|tweet|post|testid)/.test(lower)) {
        out[lower === 'viewbox' ? 'viewBox' : name] = String(rawVal ?? '');
      }
    }
    if (String(el.tagName || '').toUpperCase() === 'A' && out.href) {
      if (!/\/token\//i.test(out.href)) {
        out.target = '_blank';
        out.rel = 'noopener noreferrer';
      } else {
        out['data-xxbb-native-tok'] = 'true';
      }
    }
    if (String(el.tagName || '').toUpperCase() === 'VIDEO') {
      out.controls = 'true';
      out.playsinline = 'true';
      out.preload = 'metadata';
    }
    if (String(el.tagName || '').toUpperCase() === 'IMG') {
      out.loading = 'lazy';
      out.referrerpolicy = 'no-referrer';
    }
    return out;
  }

  function serializeSanitizedDomHtml(node, depth = 0, budget = { count: 0 }) {
    if (!node || depth > 12 || budget.count >= 240) return '';
    if (node.nodeType === 3) {
      return escapeHtmlText(node.nodeValue || '');
    }
    if (node.nodeType !== 1) return '';
    const tagUpper = String(node.tagName || '').toUpperCase();
    const tag = tagUpper.toLowerCase();
    if (!tag || NATIVE_TW_DROP_TAGS.has(tagUpper)) return '';
    if (isExcludedChromeEl(node, false, true)) return '';
    if (tagUpper === 'BUTTON' && /^(?:连接|Connect(?:\s+wallet)?|关注|Following)$/i.test(compact(node.textContent || ''))) return '';
    budget.count++;
    const attrs = collectSafeDomAttrs(node);
    const attrStr = Object.entries(attrs)
      .map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${escapeHtmlAttr(v)}"`))
      .join('');
    if (NATIVE_TW_VOID_TAGS.has(tagUpper)) {
      if (tagUpper === 'IMG' && !attrs.src) return '';
      return `<${tag}${attrStr}>`;
    }
    const kids = (node.childNodes && node.childNodes.length) ? node.childNodes : (node.children || []);
    let inner = '';
    if (kids.length) {
      for (const ch of kids) {
        inner += serializeSanitizedDomHtml(ch, depth + 1, budget);
      }
    } else if (typeof node.textContent === 'string' && node.textContent) {
      inner = escapeHtmlText(node.textContent);
    }
    if (!inner && tagUpper === 'A' && !attrs.href) return '';
    return `<${tag}${attrStr}>${inner}</${tag}>`;
  }

  function decodeBasicHtmlEntities(s) {
    return String(s || '')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  }

  function wireSanitizedNativeLinks(rootEl, tokensHint = []) {
    if (!rootEl?.querySelectorAll) return;
    for (const a of rootEl.querySelectorAll('a') || []) {
      const href = a.getAttribute?.('href') || '';
      if (!href) continue;
      if (/\/token\//i.test(href)) {
        const parsed = parseTokenHref(href, '');
        const matchedTok = Array.isArray(tokensHint)
          ? tokensHint.find(t => t?.href && normPath(t.href) === normPath(href))
          : null;
        const navItem = matchedTok || (parsed.chain && parsed.addr ? {
          chain: parsed.chain,
          addr: parsed.addr,
          href: `/token/${encodeURIComponent(parsed.chain)}/${encodeURIComponent(parsed.addr)}`,
          title: compact(a.textContent || '').replace(/↗/g, '').trim() || shortAddr(parsed.addr)
        } : null);
        a.addEventListener('click', e => {
          e.stopPropagation();
          navigateHref(navItem?.href || href, e, navItem);
        });
      } else {
        a.setAttribute?.('target', '_blank');
        a.setAttribute?.('rel', 'noopener noreferrer');
        a.addEventListener('click', e => e.stopPropagation());
      }
    }
    for (const img of rootEl.querySelectorAll('img') || []) {
      const src = sanitizeUrl(img.getAttribute?.('src') || img.src || '');
      if (!src) {
        img.remove?.();
        continue;
      }
      img.onerror = () => img.remove?.();
    }
  }

  function appendSanitizedHtmlToElement(container, rawHtml, tokensHint = []) {
    if (!container || !rawHtml) return false;
    const cleanHtml = sanitizeNativeHtmlString(rawHtml);
    if (!cleanHtml) return false;
    let populated = false;
    try {
      if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
        const tpl = document.createElement('template');
        if (tpl && 'innerHTML' in tpl && tpl.content && typeof tpl.content === 'object') {
          tpl.innerHTML = cleanHtml;
          const cloneKids = tpl.content.childNodes ? [...tpl.content.childNodes] : [];
          if (cloneKids.length) {
            const rebuildSafe = node => {
              if (!node) return null;
              if (node.nodeType === 3) return node.nodeValue || '';
              if (node.nodeType !== 1) return null;
              const tagU = String(node.tagName || '').toUpperCase();
              if (NATIVE_TW_DROP_TAGS.has(tagU)) return null;
              const t = tagU.toLowerCase();
              const isSvg = tagU === 'SVG' || tagU === 'PATH' || tagU === 'CIRCLE' || tagU === 'RECT' || tagU === 'POLYGON' || tagU === 'POLYLINE' || tagU === 'LINE' || tagU === 'G';
              const el = (isSvg && typeof document.createElementNS === 'function')
                ? document.createElementNS(SVG_NS, t)
                : document.createElement(t);
              const safeAttrs = collectSafeDomAttrs(node);
              for (const [k, v] of Object.entries(safeAttrs)) {
                try { el.setAttribute(k, v); } catch {}
              }
              for (const ch of node.childNodes || []) {
                const built = rebuildSafe(ch);
                if (built) el.append(built);
              }
              return el;
            };
            for (const ch of cloneKids) {
              const built = rebuildSafe(ch);
              if (built) {
                container.append(built);
                populated = true;
              }
            }
          }
        }
      }
    } catch {}
    if (!populated && typeof document?.createElement === 'function') {
      const stack = [container];
      const tagRe = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>|([^<]+)/g;
      let m;
      while ((m = tagRe.exec(cleanHtml)) !== null) {
        const top = stack[stack.length - 1] || container;
        if (m[4] !== undefined) {
          const txt = decodeBasicHtmlEntities(m[4]);
          if (txt) {
            top.append(txt);
            populated = true;
          }
          continue;
        }
        if (!m[2]) continue;
        const isClose = m[1] === '/';
        const tagU = m[2].toUpperCase();
        const tag = tagU.toLowerCase();
        if (NATIVE_TW_DROP_TAGS.has(tagU)) continue;
        if (isClose) {
          for (let si = stack.length - 1; si >= 1; si--) {
            if (String(stack[si].tagName || '').toUpperCase() === tagU) {
              stack.length = si;
              break;
            }
          }
          continue;
        }
        const isSvg = tagU === 'SVG' || tagU === 'PATH' || tagU === 'CIRCLE' || tagU === 'RECT' || tagU === 'POLYGON' || tagU === 'POLYLINE' || tagU === 'LINE' || tagU === 'G';
        const el = (isSvg && typeof document.createElementNS === 'function')
          ? document.createElementNS(SVG_NS, tag)
          : document.createElement(tag);
        const attrRaw = m[3] || '';
        const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
        let am;
        while ((am = attrRe.exec(attrRaw)) !== null) {
          const aName = am[1];
          const aLower = aName.toLowerCase();
          if (aLower === '/' || aLower.startsWith('on') || aLower === 'srcdoc' || aLower === 'formaction' || aLower === 'style') continue;
          const aVal = decodeBasicHtmlEntities(am[2] ?? am[3] ?? am[4] ?? '');
          if (NATIVE_TW_URL_ATTRS.has(aLower)) {
            const cleanUrl = sanitizeUrl(aVal);
            if (cleanUrl) el.setAttribute(aLower, cleanUrl);
          } else if (NATIVE_TW_SAFE_ATTRS.has(aLower) || /^data-(?:xxbb|tweet|post|testid)/.test(aLower)) {
            el.setAttribute(aLower === 'viewbox' ? 'viewBox' : aName, aVal);
          }
        }
        top.append(el);
        populated = true;
        const selfClose = /\/\s*$/.test(attrRaw) || NATIVE_TW_VOID_TAGS.has(tagU);
        if (!selfClose) stack.push(el);
      }
    }
    if (populated) wireSanitizedNativeLinks(container, tokensHint);
    return populated;
  }

  function readBasedbotTwitterDom(doc, fk = '') {
    if (!doc) return [];
    if (fk && fk !== 'twitter_mine') return [];
    const root = findNativeXTrackerRoot(doc);
    if (!root || !root.querySelectorAll) return [];

    const cards = [];
    const seenEl = new Set();
    const structured = root.querySelectorAll('article, [data-tweet-id], [data-post-id], [data-index], li') || [];
    for (const el of structured) {
      if (!el || isExcludedChromeEl(el, false, true) || seenEl.has(el)) continue;
      if (el.querySelector?.('article, [data-tweet-id], [data-post-id]')) continue;
      seenEl.add(el);
      cards.push(el);
    }
    if (!cards.length) {
      const xLinks = root.querySelectorAll('a[href*="x.com/"], a[href*="twitter.com/"]') || [];
      for (const a of xLinks) {
        if (!a || isExcludedChromeEl(a, false, true)) continue;
        const card = a.closest?.('article, [data-tweet-id], [data-post-id], [data-index], li, div') || null;
        if (!card || card === root || isExcludedChromeEl(card, false, true) || seenEl.has(card)) continue;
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
        const meta = getTokenMetaFor({ chain: parsed.chain, addr: parsed.addr });
        tokens.push({
          chain: parsed.chain,
          addr: parsed.addr,
          symbol: compact(ta.textContent || '').split(/\s+/)[0] || meta?.title || shortAddr(parsed.addr),
          href: `/token/${encodeURIComponent(parsed.chain)}/${encodeURIComponent(parsed.addr)}`,
          avatar: meta?.avatar || '',
          ...(meta?.launchpadIcon ? { launchpadIcon: meta.launchpadIcon } : {}),
          ...(meta?.mc ? { mc: meta.mc } : {}),
          ...(meta?.pct24h ? { pct24h: meta.pct24h, down: String(meta.pct24h).startsWith('-') } : {})
        });
      }

      const imgs = card.querySelectorAll?.('img') || [];
      let authorAvatar = '';
      const images = [];
      const seenDomImgs = new Set();
      for (const im of imgs) {
        const src = getImgSrcAttr(im);
        if (!src || isChainBadgeImg(im, src) || isDexOrLaunchpadIconUrl(src)) continue;
        const cls = String(im.className || '');
        if (!authorAvatar && (/avatar|profile|rounded-full/i.test(cls) || im === imgs[0])) {
          authorAvatar = src;
          continue;
        }
        if (!seenDomImgs.has(src)) {
          seenDomImgs.add(src);
          images.push(src);
        }
      }
      if (!authorAvatar && imgs[0]) authorAvatar = getImgSrcAttr(imgs[0]);
      const mediaUrl = images[0] || '';

      const videoEl = card.querySelector?.('video') || null;
      const videoPoster = videoEl ? sanitizeUrl(videoEl.getAttribute?.('poster') || videoEl.poster || '') : '';
      const videoUrl = videoEl ? sanitizeUrl(videoEl.getAttribute?.('src') || videoEl.src || videoEl.querySelector?.('source')?.getAttribute?.('src') || '') : '';

      let linkCard = null;
      const cardWrap = card.querySelector?.('[data-testid="card.wrapper"], [data-testid*="link-preview"], [data-link-preview]') || null;
      const extAnchors = cardWrap ? [cardWrap.closest?.('a') || cardWrap.querySelector?.('a[href^="http"]') || cardWrap] : [...(card.querySelectorAll?.('a[href^="http"]') || [])];
      for (const ea of extAnchors) {
        const eHref = sanitizeUrl(ea?.getAttribute?.('href') || '');
        if (!eHref || /\/token\//i.test(eHref)) continue;
        let domHost = '';
        try { domHost = new URL(eHref).hostname.replace(/^www\./i, ''); } catch {}
        if (!domHost || /(?:^|\.)(?:x|twitter)\.com$/i.test(domHost)) continue;
        const eImg = ea.querySelector?.('img');
        const eImgSrc = eImg ? getImgSrcAttr(eImg) : '';
        const eTitle = compact(ea.querySelector?.('strong, h3, h4, [data-testid*="title"]')?.textContent || ea.textContent || '');
        const eDesc = compact(ea.querySelector?.('p, [data-testid*="desc"]')?.textContent || '');
        if (eTitle || eImgSrc || cardWrap) {
          linkCard = { url: eHref, displayUrl: domHost, domain: domHost, title: eTitle, description: eDesc, image: eImgSrc };
          break;
        }
      }

      let quotedTweet = null;
      const qEl = card.querySelector?.('[data-testid="quoteTweet"], [data-quote-tweet], blockquote') || null;
      if (qEl) {
        const qText = compact(qEl.textContent || '');
        if (qText) {
          const qImgs = [...(qEl.querySelectorAll?.('img') || [])].map(im => getImgSrcAttr(im)).filter(Boolean);
          const qAuthor = compact(qEl.querySelector?.('strong, b, [data-testid="User-Name"] span')?.textContent || '');
          const qUrl = sanitizeUrl(qEl.querySelector?.('a[href*="x.com/"], a[href*="twitter.com/"]')?.getAttribute?.('href') || '');
          quotedTweet = { author: qAuthor || 'Quote', handle: '', avatar: '', text: qText, images: qImgs, ...(qUrl ? { url: qUrl } : {}) };
        }
      }

      const transEl = card.querySelector?.('[data-testid*="translat"], [data-translation], .translation') || null;
      const translation = compact(transEl?.textContent || '');
      const verified = Boolean(card.querySelector?.('[data-testid="icon-verified"], svg[aria-label*="Verified"], svg[aria-label*="认证"], [data-verified="true"]'));

      const nativeCardHtml = serializeSanitizedDomHtml(card);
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
        verified,
        action: '',
        body,
        translation,
        mediaUrl,
        images,
        ...(videoUrl ? { videoUrl } : {}),
        ...(videoPoster ? { videoPoster } : {}),
        ...(linkCard ? { linkCard } : {}),
        ...(quotedTweet ? { quotedTweet } : {}),
        ...(nativeCardHtml ? { nativeCardHtml } : {}),
        tweetUrl: tweetUrl || `https://x.com/${normH}`,
        tokens,
        featured: verified,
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
  const apiFailCountByScope = new Map();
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
    const now = nextMetaStamp();
    let count = 0;
    const persistBatch = [];
    for (const p of parsed) {
      if (!p || !p.addr) continue;
      const k1 = normalizeMetaKey(p.chain, p.addr);
      const k2 = normalizeMetaKey('', p.addr);
      const prevMeta = (k1 && basedbotTokenMeta.get(k1)) || (k2 && basedbotTokenMeta.get(k2)) || {};
      let nextAv = p.avatar;
      let nextFallbackAv = p.fallbackAvatar || '';
      const domAv = p.domAvatar || '';
      if (domAv && isNonEmptyVal(prevMeta.avatar) && isSynthesizedBasedbotUuidIcon(prevMeta.avatar) && decodeImageSrcHint(domAv) !== decodeImageSrcHint(prevMeta.avatar)) {
        nextAv = domAv;
        nextFallbackAv = nextFallbackAv || prevMeta.avatar;
      } else if (nextAv && isSynthesizedBasedbotUuidIcon(nextAv) && isNonEmptyVal(prevMeta.avatar) && !isSynthesizedBasedbotUuidIcon(prevMeta.avatar)) {
        nextFallbackAv = nextFallbackAv || nextAv;
        nextAv = prevMeta.avatar;
      } else if (nextAv && isNonEmptyVal(prevMeta.avatar) && prevMeta.avatar !== nextAv && !nextFallbackAv) {
        nextFallbackAv = prevMeta.avatar;
      }
      const metaObj = {
        title: (p.title && p.title !== shortAddr(p.addr)) ? p.title : '',
        avatar: nextAv,
        domAvatar: domAv,
        fallbackAvatar: nextFallbackAv,
        launchpad: p.launchpad,
        launchpadIcon: p.launchpadIcon,
        dexHint: p.dexHint,
        mc: p.mc,
        price: p.price
      };
      if (p._fromDomOnly && !prevMeta.postEnrichedAt && prevMeta.fromDomOnly !== false) metaObj.fromDomOnly = true;
      else if (!p._fromDomOnly) metaObj.fromDomOnly = false;
      if (Number.isFinite(Number(p.priceNum)) && Number(p.priceNum) > 0) metaObj.priceNum = Number(p.priceNum);
      if (isNonEmptyVal(p.price) || (Number.isFinite(Number(p.priceNum)) && Number(p.priceNum) > 0)) metaObj.priceAt = now;
      if (isNonEmptyVal(p.mc)) metaObj.mcAt = now;
      if (includePct) {
        metaObj.pct5m = p.pct5m;
        metaObj.pct1h = p.pct1h;
        metaObj.pct24h = p.pct24h;
        const p24Parsed = parsePctValue(p.pct24hNum ?? p.pct24h);
        if (p24Parsed !== null) metaObj.pct24hNum = p24Parsed;
        metaObj.pct = p.pct;
        if (isNonEmptyVal(p.pct5m) || isNonEmptyVal(p.pct1h) || isNonEmptyVal(p.pct24h) || isNonEmptyVal(p.pct)) {
          metaObj.pctAt = now;
        }
      }
      const cleanMeta = Object.fromEntries(
        Object.entries(metaObj).filter(([, v]) => typeof v === 'boolean' || isNonEmptyVal(v))
      );
      if (!Object.keys(cleanMeta).length) continue;
      if (k1) basedbotTokenMeta.set(k1, { ...(basedbotTokenMeta.get(k1) || {}), ...cleanMeta });
      if (k2) basedbotTokenMeta.set(k2, { ...(basedbotTokenMeta.get(k2) || {}), ...cleanMeta });
      if (includePct && isNonEmptyVal(metaObj.pct24h)) {
        persistBatch.push({ chain: p.chain, addr: p.addr, pct24h: metaObj.pct24h, pct24hNum: parsePctValue(metaObj.pct24h) });
      }
      count++;
    }
    if (persistBatch.length) persistMetrics24hBatch(persistBatch);
    return count;
  }

  async function enrichTokensPostApi(items, timeframe = '24h') {
    if (typeof fetch !== 'function' || !Array.isArray(items) || !items.length) return items;
    const tf = TOKEN_SORT_PERIODS.includes(timeframe) ? timeframe : '24h';
    const now = Date.now();
    const byCid = new Map();
    const seenByCid = new Map();
    for (const it of items) {
      if (!it || typeof it !== 'object') continue;
      const parsedHref = (!it.addr && !it.address && it.href) ? parseTokenHref(it.href, it.chain || '') : null;
      const rawAddr = it.addr || it.address || parsedHref?.addr || '';
      const rawChain = it.chain || parsedHref?.chain || '';
      if (!rawAddr || !rawChain) continue;
      const addrStr = String(rawAddr).trim();
      if (!addrStr) continue;
      const hasTitle = isNonEmptyVal(it.title) && it.title !== shortAddr(addrStr);
      const hasTfPct = !resolveTokenDisplayPct(it, tf).missing;
      const metaEntry = getTokenMetaFor({ ...it, addr: addrStr, chain: rawChain });
      const needsMissingVisual = Boolean(
        (isNonEmptyVal(it.launchpad) && !isNonEmptyVal(it.launchpadIcon) && !Number(metaEntry?.postEnrichedAt))
        || (metaEntry?.fromDomOnly === true && !isNonEmptyVal(it.launchpadIcon) && !Number(metaEntry?.postEnrichedAt))
      );
      if (isNonEmptyVal(it.mc) && isNonEmptyVal(it.avatar) && hasTitle && hasTfPct && !needsMissingVisual && isTokenMetaFresh({ ...it, addr: addrStr, chain: rawChain }, now)) continue;
      const normCh = normalizeBasedbotChainKey(rawChain);
      const cid = discoveredChainIds.get(normCh) ?? BASEDBOT_CHAIN_ID_KNOWN[normCh];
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
        const postChunkTo = async apiBase => {
          const res = await fetch(`${apiBase}/api/tokens`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ addresses: chunk, chains: cidStr, timeframe: tf })
          });
          if (!res || !res.ok) return null;
          return res.json();
        };
        try {
          let json = await postChunkTo(origin);
          let parsed = json ? parseBasedbotTokensPayload(json, chainIdToSlug.get(cidStr) || '', tf) : null;
          const hasUsefulPct = Array.isArray(parsed) && parsed.some(p => isNonEmptyVal(p.pct24h) || isNonEmptyVal(p.pct));
          if ((!json || !hasUsefulPct) && origin !== 'https://api.basedbot.app') {
            const fbJson = await postChunkTo('https://api.basedbot.app');
            if (fbJson) {
              const fbParsed = parseBasedbotTokensPayload(fbJson, chainIdToSlug.get(cidStr) || '', tf);
              if (fbParsed && fbParsed.length) {
                json = fbJson;
                parsed = fbParsed;
              }
            }
          }
          if (tf === '24h') {
            const covered24h = new Set();
            if (Array.isArray(parsed)) {
              for (const p of parsed) {
                if (!p || !p.addr) continue;
                if (isNonEmptyVal(p.pct24h) || isNonEmptyVal(p.pct)) {
                  covered24h.add(/^0x/i.test(p.addr) ? p.addr.toLowerCase() : p.addr);
                }
              }
            }
            const missingAddrs = chunk.filter(a => !covered24h.has(/^0x/i.test(a) ? a.toLowerCase() : a)).slice(0, 12);
            if (missingAddrs.length) {
              const singleOut = [];
              const bases = origin !== 'https://api.basedbot.app' ? [origin, 'https://api.basedbot.app'] : [origin];
              const slugHint = chainIdToSlug.get(cidStr) || '';
              const getCidList = [...new Set([
                cidStr,
                slugHint,
                ...(slugHint === 'hyperevm' ? ['hype', '999'] : [])
              ].filter(Boolean).map(String))];
              for (const chAddr of missingAddrs) {
                let gotSingle = false;
                for (const getCid of getCidList) {
                  for (const apiBase of bases) {
                    try {
                      const gRes = await fetch(`${apiBase}/api/token/${encodeURIComponent(getCid)}/${encodeURIComponent(chAddr)}`, { credentials: 'include' });
                      if (!gRes || !gRes.ok) continue;
                      const gJson = await gRes.json();
                      let gParsed = parseBasedbotTokensPayload(gJson, slugHint, tf);
                      const normTarget = /^0x/i.test(chAddr) ? chAddr.toLowerCase() : chAddr;
                      const matchesTarget = arr => Array.isArray(arr) && arr.some(p => {
                        const pa = String(p?.addr || '').trim();
                        return pa && ((/^0x/i.test(pa) ? pa.toLowerCase() : pa) === normTarget);
                      });
                      if (!matchesTarget(gParsed) && gJson && typeof gJson === 'object' && !Array.isArray(gJson)) {
                        const innerObj = (gJson.data && typeof gJson.data === 'object' && !Array.isArray(gJson.data)) ? gJson.data : gJson;
                        gParsed = parseBasedbotTokensPayload({ ...innerObj, address: innerObj.address || chAddr }, slugHint, tf);
                      }
                      if (gParsed && gParsed.length && gParsed.some(p => isNonEmptyVal(p.pct24h) || isNonEmptyVal(p.pct))) {
                        singleOut.push(...gParsed);
                        gotSingle = true;
                        break;
                      }
                    } catch {}
                  }
                  if (gotSingle) break;
                }
              }
              if (singleOut.length) {
                parsed = Array.isArray(parsed) && parsed.length ? [...parsed, ...singleOut] : singleOut;
              }
            }
          }
          if (!json && (!parsed || !parsed.length)) continue;
          const stampedAt = Date.now();
          for (const chAddr of chunk) {
            const chSlug = chainIdToSlug.get(cidStr) || '';
            const mk1 = normalizeMetaKey(chSlug, chAddr);
            const mk2 = normalizeMetaKey('', chAddr);
            if (mk1) basedbotTokenMeta.set(mk1, { ...(basedbotTokenMeta.get(mk1) || {}), postEnrichedAt: stampedAt, fromDomOnly: false });
            if (mk2) basedbotTokenMeta.set(mk2, { ...(basedbotTokenMeta.get(mk2) || {}), postEnrichedAt: stampedAt, fromDomOnly: false });
          }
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

  function mergeMonitorItems(prevItems, incomingItems, maxLen = 200, chainFilter = '') {
    const normCh = normalizeBasedbotChainKey(chainFilter || '');
    const shouldFilter = Boolean(normCh && normCh !== 'all' && normCh !== 'auto');
    const byKey = new Map();
    const ingestList = (list, filterByChain) => {
      for (const it of list || []) {
        if (!it || typeof it !== 'object') continue;
        if (filterByChain && normalizeBasedbotChainKey(it.chain || '') !== normCh) continue;
        const k = String(it.id || it.href || '').toLowerCase();
        if (!k) continue;
        const prev = byKey.get(k);
        if (!prev) {
          byKey.set(k, it);
        } else {
          const wByAddr = new Map();
          for (const w of prev.wallets || []) {
            const wk = String(w?.address || w?.remark || '').toLowerCase();
            if (wk) wByAddr.set(wk, w);
          }
          for (const w of it.wallets || []) {
            const wk = String(w?.address || w?.remark || '').toLowerCase();
            if (!wk) continue;
            const pw = wByAddr.get(wk);
            wByAddr.set(wk, pw ? { ...pw, ...w, tsMs: Math.max(Number(pw.tsMs) || 0, Number(w.tsMs) || 0) } : w);
          }
          const mergedWallets = [...wByAddr.values()]
            .sort((a, b) => (Number(b.tsMs) || 0) - (Number(a.tsMs) || 0))
            .slice(0, 5);
          byKey.set(k, enrichTokenItem({
            ...prev,
            ...it,
            wallets: mergedWallets,
            kind: mergedWallets.length ? 'monitor' : it.kind,
            tsMs: Math.max(Number(prev.tsMs) || 0, Number(it.tsMs) || 0)
          }));
        }
      }
    };
    ingestList(prevItems, shouldFilter);
    ingestList(incomingItems, shouldFilter);
    return [...byKey.values()]
      .sort((a, b) => (Number(b.tsMs) || 0) - (Number(a.tsMs) || 0))
      .slice(0, maxLen);
  }

  async function fetchBasedbotMonitorApi(colChain = 'all') {
    const { addresses, walletMap } = readBasedbotTrackedWallets();
    if (!addresses.length || typeof fetch !== 'function') return { ok: false, items: [], hasWallets: false };
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    const cid = colChain && colChain !== 'all' ? discoveredChainIds.get(normalizeBasedbotChainKey(colChain)) : null;
    const walletChunks = [];
    for (let i = 0; i < Math.min(addresses.length, 240); i += 80) {
      walletChunks.push(addresses.slice(i, i + 80));
    }
    const mergeMonItems = lists => {
      let merged = [];
      for (const list of lists) merged = mergeMonitorItems(merged, list, 300);
      return merged;
    };
    try {
      const fetchChunk = async (chunk, withChain) => {
        const payload = { wallets: chunk };
        if (withChain && cid !== undefined && cid !== null) payload.chains = String(cid);
        const res = await fetch(`${origin}/api/tracker/monitor`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const json = res && res.ok ? await res.json() : null;
        const parsed = json ? parseBasedbotMonitorPayload(json, withChain && colChain !== 'all' ? colChain : '', walletMap) : null;
        return { ok: Boolean(res && res.ok), items: parsed || [] };
      };
      const chunkResults = await Promise.all(walletChunks.map(ch => fetchChunk(ch, true)));
      const anyOk = chunkResults.some(r => r.ok);
      const mergedItems = mergeMonItems(chunkResults.map(r => r.items));
      // If chain-scoped query returned empty, also fetch unfiltered multi-chain so 'all' cache is populated
      if (!mergedItems.length && cid !== undefined && cid !== null) {
        const allResults = await Promise.all(walletChunks.map(ch => fetchChunk(ch, false)));
        const allParsed = mergeMonItems(allResults.map(r => r.items));
        if (allParsed.length) {
          saveCache('all', 'monitor', allParsed);
          return { ok: true, items: allParsed, allItems: allParsed, hasWallets: true };
        }
      }
      return { ok: anyOk, items: mergedItems, allItems: (cid !== undefined && cid !== null) ? [] : mergedItems, hasWallets: true };
    } catch {
      return { ok: false, items: [], hasWallets: true };
    }
  }

  async function fetchBasedbotTrackApi(colChain = 'all', beforeCursor = '') {
    const { addresses, walletMap } = readBasedbotTrackedWallets();
    if (!addresses.length || typeof fetch !== 'function') return { ok: false, items: [], hasWallets: false };
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    const cid = colChain && colChain !== 'all' ? discoveredChainIds.get(normalizeBasedbotChainKey(colChain)) : null;
    const walletChunks = [];
    for (let i = 0; i < Math.min(addresses.length, 240); i += 80) {
      walletChunks.push(addresses.slice(i, i + 80));
    }
    try {
      const fetchChunk = async (chunk, withChain) => {
        const payload = { wallets: chunk, limit: 80 };
        if (beforeCursor) payload.before = beforeCursor;
        if (withChain && cid !== undefined && cid !== null) payload.chains = String(cid);
        const res = await fetch(`${origin}/api/tracker/trades`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const json = res && res.ok ? await res.json() : null;
        const parsed = json ? parseBasedbotTrackPayload(json, withChain ? colChain : '', walletMap) : null;
        return { ok: Boolean(res && res.ok), json, items: parsed || [] };
      };

      const chunkResults = await Promise.all(walletChunks.map(ch => fetchChunk(ch, true)));
      let anyOk = chunkResults.some(r => r.ok);
      let anyHasMore = chunkResults.some(r => Boolean(r.json?.hasMore));
      let mergedItems = [];
      for (const r of chunkResults) {
        if (r.items.length) mergedItems = mergeStreamItems(mergedItems, r.items, cacheCapForFeed('track'), {}).items;
      }
      if (!mergedItems.length && cid !== undefined && cid !== null && !beforeCursor) {
        const allChunkResults = await Promise.all(walletChunks.map(ch => fetchChunk(ch, false)));
        let allMerged = [];
        for (const r of allChunkResults) {
          if (r.items.length) allMerged = mergeStreamItems(allMerged, r.items, cacheCapForFeed('track'), {}).items;
        }
        if (allMerged.length) {
          const prevAll = getCache('all', 'track') || [];
          const { items: mergedAll } = mergeStreamItems(prevAll, allMerged, cacheCapForFeed('track'), {});
          saveCache('all', 'track', mergedAll);
          return { ok: true, items: allMerged, allItems: allMerged, hasWallets: true, hasMore: allChunkResults.some(r => Boolean(r.json?.hasMore)) };
        }
      }
      return { ok: anyOk, items: mergedItems, allItems: (cid !== undefined && cid !== null) ? [] : mergedItems, hasWallets: true, hasMore: anyHasMore };
    } catch {
      return { ok: false, items: [], hasWallets: true };
    }
  }

  async function syncFollowedXHandlesFromMe() {
    if (typeof fetch !== 'function') {
      lastFollowedMeSyncFailed = true;
      return null;
    }
    try {
      const res = await fetch('https://api.basedbot.app/api/v1/social-copytrading/me', { credentials: 'include' });
      if (!res || !res.ok) {
        lastFollowedMeSyncFailed = true;
        return null;
      }
      lastFollowedMeSyncFailed = false;
      const json = await res.json();
      const extracted = extractFollowedXHandlesFromBody(json);
      if (extracted === null) return null;
      lastFollowedMeSyncAt = Date.now();
      if (extracted.length === 0) lastAuthoritativeEmptyAt = lastFollowedMeSyncAt;
      else lastAuthoritativeEmptyAt = 0;
      recordFollowedXHandles(extracted, { replace: true, known: true });
      purgeUnfollowedFromTwitterMineCache();
      return extracted;
    } catch {
      lastFollowedMeSyncFailed = true;
      return null;
    }
  }

  async function fetchBasedbotTwitterApi(subKey = 'all', cursor = '', opts = {}) {
    if (typeof fetch !== 'function') return { ok: false, items: [], nextCursor: '', hasFollowed: false };
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : BASEDBOT_ORIGIN;
    try {
      if (subKey === 'mine') {
        let { handles, handleSet } = readBasedbotFollowedXHandles();
        const now = Date.now();
        const shouldSyncMe = !cursor && (
          Boolean(opts?.force)
          || (handles.length === 0 && (!lastAuthoritativeEmptyAt || (now - lastAuthoritativeEmptyAt) > 5000))
          || (now - lastFollowedMeSyncAt >= 30000)
        );
        if (shouldSyncMe) {
          await syncFollowedXHandlesFromMe();
          ({ handles, handleSet } = readBasedbotFollowedXHandles());
        }
        const hasFollowed = handles.length > 0;
        if (!hasFollowed) {
          const nativeFallback = readNativeXTrackerFollowedTweets();
          if (nativeFallback.length) {
            return { ok: true, items: nativeFallback, nextCursor: '', confirmedEmpty: false, hasFollowed: true };
          }
          const confirmedEmpty = Boolean((shouldSyncMe && !lastFollowedMeSyncFailed) || lastAuthoritativeEmptyAt > 0);
          return {
            ok: confirmedEmpty,
            items: [],
            nextCursor: '',
            confirmedEmpty,
            hasFollowed: false,
            syncFailed: !confirmedEmpty
          };
        }
        const reqBody = { limit: 50, usernames: handles.slice(0, 100) };
        if (cursor) reqBody.cursor = cursor;
        const res = await fetch(`${origin}/api/x-tracker/tweets`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(reqBody)
        });
        if (!res || !res.ok) {
          const nativeFallback = readNativeXTrackerFollowedTweets();
          if (nativeFallback.length) {
            return { ok: true, items: nativeFallback, nextCursor: '', confirmedEmpty: false, hasFollowed: true };
          }
          return { ok: false, items: [], nextCursor: '', confirmedEmpty: false, hasFollowed: true };
        }
        const json = await res.json();
        const parsed = (parseBasedbotTwitterPayload(json) || [])
          .filter(it => {
            const h = extractNormalizedItemHandle(it);
            return Boolean(h && handleSet.has(h));
          })
          .map(it => ({ ...it, mineVerified: true, followedSource: 'x_tracker' }));
        if (!parsed.length && !cursor) {
          const nativeFallback = readNativeXTrackerFollowedTweets();
          if (nativeFallback.length) {
            return { ok: true, items: nativeFallback, nextCursor: '', confirmedEmpty: false, hasFollowed: true };
          }
        }
        return {
          ok: true,
          items: parsed,
          nextCursor: String(json?.nextCursor || ''),
          confirmedEmpty: parsed.length === 0,
          hasFollowed: true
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
    const apiCached = (baseFeed !== 'track' && baseFeed !== 'twitter' && (lastApiPollAt.get(scopeKey) || 0) > 0)
      ? getCache(colChain, baseFeed)
      : null;
    if (baseFeed === 'trending' && apiCached?.length) {
      const synced = syncApiCachedWithLiveDom(baseFeed, baseFeed, colChain, fDoc, apiCached);
      cleanupFeederFrame(frameKey);
      return synced;
    }
    apiFailCountByScope.set(scopeKey, 0);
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
    cleanupFeederFrame(frameKey);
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

  function cleanupFeederFrame(frameKey) {
    if (!frameKey) return;
    detachBasedbotFrameObserver(frameKey);
    const frame = framesByUrl.get(frameKey);
    if (frame) {
      try { frame?.remove?.(); } catch {}
      framesByUrl.delete(frameKey);
    }
  }

  function cleanupFeederFrames() {
    for (const k of [...frameObservers.keys()]) detachBasedbotFrameObserver(k);
    for (const [key, frame] of [...framesByUrl.entries()]) {
      try { frame?.remove?.(); } catch {}
      framesByUrl.delete(key);
    }
  }

  function maybeScheduleFallbackFeederFrame(base, colChain, scopeKey) {
    if (isBasedbotTapDisabled() || typeof document === 'undefined' || document.hidden || !isDomConnected(dock)) return;
    if (document.readyState !== 'complete') return;
    const fails = apiFailCountByScope.get(scopeKey) || 0;
    if (fails < 2) return;
    if (isMainRouteCoveringFeed(base, colChain)) return;
    if (framesByUrl.size >= 1) return;
    ensureBasedbotFeederFrame(base, colChain, false);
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
    if (!isDomConnected(dock) || isBasedbotTapDisabled()) return;
    const hasFilter = touchedKeys instanceof Set;
    if (hasFilter && !touchedKeys.size) return;
    const refreshedScopes = new Set();
    for (const col of getCols()) {
      if (col.collapsed) continue;
      const cfk = feedKeyForCol(col);
      const base = feedBaseKey(cfk);
      if (base === 'twitter') continue;
      const cch = resolveColEffectiveChain(col);
      const scopes = (base === 'fav' && memCache.get('all:fav')?.length)
        ? ['all']
        : (cch !== 'all' ? [cch, 'all'] : ['all']);
      let matchedCached = false;
      for (const sc of scopes) {
        const cached = getCache(sc, cfk);
        if (cached?.length) {
          matchedCached = true;
          const scopeTag = sc + ':' + cfk;
          if (refreshedScopes.has(scopeTag)) {
            if (base === 'track') continue;
            break;
          }
          if (hasFilter) {
            if (!cached.some(it => isTokenItemTouched(it, touchedKeys))) {
              if (base === 'track') continue;
              break;
            }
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
          if (base !== 'track') break;
        }
      }
      if (!matchedCached && base === 'recent') {
        const rec = readBasedbotRecent(cch);
        if (rec.length && (!hasFilter || rec.some(it => isTokenItemTouched(it, touchedKeys)))) {
          const enriched = rec.map(it => enrichTokenItem(it));
          saveCache(cch, cfk, enriched, { immediate: false });
          syncViewsForScope(cfk, cch, enriched);
        }
      }
    }
  }

  function flushPendingWsTokenViews() {
    wsRefreshRafId = 0;
    if (isBasedbotTapDisabled()) {
      pendingWsTouchedTokens.clear();
      return;
    }
    if (!pendingWsTouchedTokens.size) return;
    const batchTouched = new Set(pendingWsTouchedTokens);
    pendingWsTouchedTokens.clear();
    refreshAllOpenTokenViews(batchTouched);
    syncOpenTrack24hCards(batchTouched);
    scheduleTokMetricsUpdated([...batchTouched]);
  }

  function scheduleWsTokenViewsRefresh(touchedSet) {
    if (isBasedbotTapDisabled() || !(touchedSet instanceof Set) || !touchedSet.size) return;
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
      const hasPct = node.price_change_24h != null || node.priceChange24h != null || node.price_change_percent_24h != null || node.priceChangePercent24h != null || node.percent_24h != null || node.pct_24h != null || node.price_change_5m != null || node.priceChange5m != null || node.price_change_1h != null || node.priceChange1h != null || node.pct24h != null || node.pct5m != null || node.pct1h != null || node.change24h != null || node.change1h != null || node.change5m != null || node.price_change != null || node.change != null || node.h24 != null || node.h1 != null || node.m5 != null;
      const hasMeta = isTokenMetaEvent && Boolean(node.symbol || node.ticker || node.name || node.icon_url || node.iconUrl || node.logo || node.uuid);
      const hasPrice = node.price_usd != null || node.priceUsd != null || node.uprice != null || node.price != null;

      const explicitTrackerWallet = isSwapEvent
        ? Boolean(node.walletAddress || node.wallet_address || node.walletName || node.actionLabel || node.action_label)
        : Boolean(node.walletAddress || node.wallet_address || node.maker || node.trader || node.walletName || node.actionLabel || node.action_label);
      const swapActors = [node.walletAddress, node.wallet_address, node.wallet_addr, node.wallet, node.maker, node.makerAddress, node.maker_address, node.trader, node.from_address, node.fromAddress, node.from, node.recipient, node.to_address, node.toAddress, node.sender, node.signer, node.userAddress, node.account]
        .map(x => String(x || '').trim())
        .filter(Boolean);
      const matchedTrackedActor = swapActors.find(a => trackedWalletMap.has(/^0x/i.test(a) ? a.toLowerCase() : a)) || '';
      const hasWallet = (trackedWalletMap.size > 0 && swapActors.length > 0)
        ? Boolean(matchedTrackedActor)
        : Boolean(explicitTrackerWallet || matchedTrackedActor);
      const hasSide = Boolean(
        node.side || node.dir || node.direction || node.op
        || node.trade_type || node.tradeType || node.txType || node.tx_type
        || node.actionLabel || node.action_label || node.action
        || node.position_action || node.positionAction
        || typeof node.is_buy === 'boolean' || typeof node.isBuy === 'boolean'
        || typeof node.is_sell === 'boolean' || typeof node.isSell === 'boolean'
        || resolveTrackActionKey(node.type || '')
      );

      if (addr && hasWallet && hasSide) {
        const isTrackerRecord = ownType.includes('TRADE') || ownType.includes('TRACKER') || Boolean(explicitTrackerWallet);
        const rec = matchedTrackedActor ? { ...recordNode, walletAddress: matchedTrackedActor } : recordNode;
        if (isTrackerRecord) out.tradeRecords.push(rec);
        else out.swapTrackHints.push(rec);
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
      swapTrackHints: [],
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
    if (isBasedbotTapDisabled() || (base !== 'track' && base !== 'monitor')) return false;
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
      return `${list.length}:${top?.id || top?.txHash || top?.href || top?.symbol || ''}:${top?.tsMs || top?.ts || ''}:${top?.side || top?.value || ''}`;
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
      pollAll(base);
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

  const handledTapSeqs = new Set();

  // Live __xxbbTap receiver (HTTP + WebSocket/SSE)
  function handleBasedbotTapMessage(data, source = null, origin = undefined) {
    try {
      if (isBasedbotTapDisabled()) return false;
      const expectedOrigin = (typeof location !== 'undefined' && location.origin) ? location.origin : '';
      if (origin !== undefined) {
        if (!expectedOrigin || expectedOrigin === 'null' || origin !== expectedOrigin) return false;
      }
      if (!data || typeof data !== 'object') return false;
      if (data.__xxbbTap !== 1 || data.v !== 1 || data.status !== 200) return false;
      if (typeof data.path !== 'string' || !data.path) return false;
      if (!data.body || typeof data.body !== 'object') return false;
      if (typeof data._tapSeq === 'number' && data._tapSeq > 0) {
        if (handledTapSeqs.has(data._tapSeq)) return true;
        handledTapSeqs.add(data._tapSeq);
        if (handledTapSeqs.size > 200) handledTapSeqs.clear();
      }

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
      const pageChain = typeof location !== 'undefined' ? (detectBasedbotChain(location.pathname, location.search) || activeChain || 'solana') : (activeChain || 'solana');
      const qChain = sp ? (sp.get('chain') || sp.get('chains') || '') : '';
      const tapTf = sp?.get('timeframe') || '24h';
      const targetChain = normalizeBasedbotChainKey(qChain || srcFrameChain || pageChain) || pageChain;

      if (data.transport === 'ws' || data.transport === 'sse') {
        const { tokenRecords, tradeRecords, swapTrackHints, monitorRecords, socialRecords, subscribedSocials, hasSubscribedSocials } = extractWsRecordsFromBody(data.body);
        let handled = false;
        const now = Date.now();
        if (hasSubscribedSocials) {
          if (subscribedSocials.length === 0) lastAuthoritativeEmptyAt = now;
          else lastAuthoritativeEmptyAt = 0;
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
          const { walletMap: trackedWalletMap } = readBasedbotTrackedWallets();
          const parsedTrades = parseBasedbotTrackPayload({ items: tradeRecords }, targetChain, trackedWalletMap) || [];
          const wsTrades = (trackedWalletMap.size > 0
            ? parsedTrades.filter(it => {
                const w = String(it?.walletAddress || '').trim();
                if (!w) return true;
                return trackedWalletMap.has(/^0x/i.test(w) ? w.toLowerCase() : w);
              })
            : parsedTrades
          ).map(it => enrichTokenItem(it));
          if (wsTrades.length) {
            apiFailCountByScope.set(scopeIdFor('all', 'track'), 0);
            lastLiveFeedAt.set(scopeIdFor('all', 'track'), now);
            feedEmptyMsg.delete(scopeIdFor('all', 'track'));
            const prevAll = getCache('all', 'track') || [];
            const { items: mergedAll, newKeys: allNewKeys } = mergeStreamItems(prevAll, wsTrades, cacheCapForFeed('track'), {});
            saveCache('all', 'track', mergedAll, { immediate: false });
            const byChain = new Map();
            for (const it of wsTrades) {
              const ch = normalizeBasedbotChainKey(it.chain || targetChain);
              if (ch && ch !== 'all' && ch !== 'auto') {
                let arr = byChain.get(ch);
                if (!arr) { arr = []; byChain.set(ch, arr); }
                arr.push(it);
              }
            }
            for (const [ch, chTrades] of byChain.entries()) {
              apiFailCountByScope.set(scopeIdFor(ch, 'track'), 0);
              lastLiveFeedAt.set(scopeIdFor(ch, 'track'), now);
              feedEmptyMsg.delete(scopeIdFor(ch, 'track'));
              const prevCh = getCache(ch, 'track') || [];
              const { items: mergedCh, newKeys: chNewKeys } = mergeStreamItems(prevCh, chTrades, cacheCapForFeed('track'), { chain: ch });
              saveCache(ch, 'track', mergedCh, { immediate: false });
              if (isDomConnected(dock)) syncViewsForScope('track', ch, mergedCh, '', chNewKeys);
            }
            if (isDomConnected(dock)) syncViewsForScope('track', 'all', mergedAll, '', allNewKeys);
          }
          const needsTrackMeta = !wsTrades.length || wsTrades.some(it => {
            const short = it.addr ? shortAddr(it.addr) : '';
            return !it.symbol || (short && it.symbol === short) || !it.mc || it.mc === '—';
          });
          if (needsTrackMeta) scheduleBasedbotNativePoll('track');
          handled = true;
        } else if (swapTrackHints.length) {
          scheduleBasedbotNativePoll('track');
          handled = true;
        }
        if (monitorRecords.length) {
          const { walletMap: trackedWalletMap } = readBasedbotTrackedWallets();
          const monItems = (parseBasedbotMonitorPayload({ items: monitorRecords }, targetChain, trackedWalletMap) || [])
            .map(it => enrichTokenItem(it));
          if (monItems.length) {
            apiFailCountByScope.set(scopeIdFor('all', 'monitor'), 0);
            lastLiveFeedAt.set(scopeIdFor('all', 'monitor'), now);
            feedEmptyMsg.delete(scopeIdFor('all', 'monitor'));
            const prevAll = getCache('all', 'monitor') || [];
            const mergedAll = mergeMonitorItems(prevAll, monItems, cacheCapForFeed('monitor'));
            saveCache('all', 'monitor', mergedAll, { immediate: false });
            const byChain = new Map();
            for (const it of monItems) {
              const ch = normalizeBasedbotChainKey(it.chain || targetChain);
              if (ch && ch !== 'all' && ch !== 'auto') {
                let arr = byChain.get(ch);
                if (!arr) { arr = []; byChain.set(ch, arr); }
                arr.push(it);
              }
            }
            for (const [ch, chMons] of byChain.entries()) {
              apiFailCountByScope.set(scopeIdFor(ch, 'monitor'), 0);
              lastLiveFeedAt.set(scopeIdFor(ch, 'monitor'), now);
              feedEmptyMsg.delete(scopeIdFor(ch, 'monitor'));
              const prevCh = getCache(ch, 'monitor') || [];
              const mergedCh = mergeMonitorItems(prevCh, chMons, cacheCapForFeed('monitor'), ch);
              saveCache(ch, 'monitor', mergedCh, { immediate: false });
              if (isDomConnected(dock)) syncViewsForScope('monitor', ch, mergedCh);
            }
            if (isDomConnected(dock)) syncViewsForScope('monitor', 'all', mergedAll);
          } else {
            scheduleBasedbotNativePoll('monitor');
          }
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
          lastConfirmedFavMutationAt = Date.now();
          if ((Date.now() - lastOwnUnfavAt) > 1500 && /\/(?:add|create|star|follow|save)\b/i.test(path)) {
            clearFavTombstones();
          }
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
        if (path.startsWith('/api/v1/social-copytrading/')) {
          lastApiPollAt.delete(scopeIdFor('all', 'twitter_mine'));
          if (isDomConnected(dock) && !(typeof document !== 'undefined' && document.hidden)) {
            for (const col of getCols()) {
              if (!col.collapsed && feedKeyForCol(col) === 'twitter_mine') triggerColFeedLoad(col, true);
            }
          }
          return true;
        }
        if (path.startsWith('/api/tracker/') || path.startsWith('/api/v1/tracker/') || path.startsWith('/api/v2/tracker/') || path.startsWith('/api/track') || path.startsWith('/api/wallet')) {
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

      if (path.startsWith('/api/registry/factories')) {
        const ingested = ingestFactoryRegistry(data.body);
        if (ingested > 0) {
          refreshAllOpenTokenViews();
          if (isDomConnected(dock)) {
            pollAll('fav');
            pollAll('recent');
          }
        }
        return ingested > 0;
      }

      if (path.startsWith('/api/tokens/metadata') || path.startsWith('/api/tokens/metrics') || path.startsWith('/api/token/') || path.startsWith('/api/pulse/')) {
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
                const cBase = feedBaseKey(cfk);
                if (cBase === 'track' || cBase === 'twitter') continue;
                const cch = resolveColEffectiveChain(col);
                const scopesToCheck = (cBase === 'fav' && memCache.get('all:fav')?.length)
                  ? ['all']
                  : (cch !== 'all' ? [cch, 'all'] : ['all']);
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
          mergeParsedIntoTokenMeta(items, { includePct: true });
          feedEmptyMsg.delete(scopeIdFor(targetChain, 'trending'));
          saveCache(targetChain, 'trending', items, { immediate: false });
          if (isDomConnected(dock)) syncViewsForScope('trending', targetChain, items);
        }
        return true;
      }

      if (path.startsWith('/api/watchlist')) {
        const rawItems = parseBasedbotTokensPayload(data.body, targetChain, tapTf);
        if (!rawItems) {
          return false;
        }
        const items = filterTombstonedFavItems(rawItems, targetChain) || [];
        const hasGroupFilter = Boolean(sp && (
          sp.has('group') || sp.has('groupId') || sp.has('group_id')
          || sp.has('folder') || sp.has('folderId') || sp.has('folder_id')
          || sp.has('list') || sp.has('listId') || sp.has('list_id')
          || sp.has('tab') || sp.has('category')
        ));
        const isPartialFavResp = Boolean(qChain || hasGroupFilter);
        const recentFavMut = (Date.now() - lastConfirmedFavMutationAt) <= 15000;
        const favScopeChain = qChain ? targetChain : 'all';
        const nativeRaw = readNativeBasedbotWatchlist();
        const allowShrinkFull = Boolean(recentFavMut && !isPartialFavResp);
        const localFav = mergeFavItems(
          nativeRaw,
          readBasedbotFavDom(typeof document !== 'undefined' ? document : null, 'all'),
          { preserveExisting: !allowShrinkFull, allowShrink: allowShrinkFull }
        );
        const existingAllFav = memCache.get('all:fav') || [];
        const scopedLocalFav = favScopeChain === 'all' ? localFav : filterItemsByBasedbotChain(localFav, favScopeChain);
        loadingFeeds.delete(scopeIdFor(targetChain, 'fav'));
        loadingFeeds.delete(scopeIdFor('all', 'fav'));
        if (items.length > 0) {
          feedEmptyMsg.delete(scopeIdFor(targetChain, 'fav'));
          feedEmptyMsg.delete(scopeIdFor('all', 'fav'));
          const preserveRest = !recentFavMut || isPartialFavResp;
          const baseFav = preserveRest
            ? mergeFavItems(existingAllFav, localFav, { preserveExisting: true })
            : localFav;
          const nextFav = baseFav.length
            ? mergeFavItems(baseFav, items, { preserveExisting: preserveRest, allowShrink: !preserveRest })
            : items;
          clearPerChainFavCaches();
          saveCache('all', 'fav', nextFav, { immediate: false });
          if (isDomConnected(dock)) syncViewsForScope('fav', 'all', nextFav);
        } else if (!hasGroupFilter && qChain && scopedLocalFav.length === 0) {
          clearCache(targetChain, 'fav');
          const unauthNow = isBasedbotUnauthenticated(typeof document !== 'undefined' ? document : null);
          if (!unauthNow && existingAllFav.length) {
            const kept = existingAllFav.filter(it => resolveItemUnitChain(it) !== targetChain && normalizeBasedbotChainKey(it?.chain || '') !== targetChain);
            if (kept.length !== existingAllFav.length) {
              clearPerChainFavCaches();
              if (kept.length) {
                saveCache('all', 'fav', kept, { immediate: false });
                if (isDomConnected(dock)) syncViewsForScope('fav', 'all', kept);
              } else {
                clearCache('all', 'fav');
                const msg = isZh() ? '暂无自选代币（可在页面收藏按钮添加）' : 'Watchlist is empty';
                feedEmptyMsg.set(scopeIdFor('all', 'fav'), msg);
                if (isDomConnected(dock)) syncViewsForScope('fav', 'all', [], msg);
              }
            }
          }
        } else if (!isPartialFavResp && !isBasedbotUnauthenticated(typeof document !== 'undefined' ? document : null) && (recentFavMut || !existingAllFav.length) && scopedLocalFav.length === 0 && localFav.length === 0) {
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
        if (!items) return true;
        const scChain = isMon ? 'all' : targetChain;
        loadingFeeds.delete(scopeIdFor(scChain, 'monitor'));
        if (items.length > 0) {
          feedEmptyMsg.delete(scopeIdFor(scChain, 'monitor'));
          saveCache(scChain, 'monitor', items, { immediate: false });
          if (isDomConnected(dock)) {
            syncViewsForScope('monitor', scChain, items);
            if (isMon) syncViewsForScope('monitor', pageChain, items);
          }
        }
        return true;
      }

      if (path.startsWith('/api/tracker/trades') || /^\/api\/v\d+\/tracker\/trades\b/.test(path) || path.startsWith('/api/track')) {
        const isTr = path.includes('/tracker/trades');
        const rawReqChains = typeof data.reqChains === 'string' ? data.reqChains.trim() : '';
        const singleReqChain = (rawReqChains && !rawReqChains.includes(','))
          ? normalizeBasedbotChainKey(rawReqChains)
          : '';
        const scopedReqChain = (singleReqChain && singleReqChain !== 'auto' && singleReqChain !== 'all') ? singleReqChain : '';
        const parsedItems = parseBasedbotTrackPayload(data.body, scopedReqChain || (isTr ? '' : targetChain));
        const { walletMap: tapWMap } = readBasedbotTrackedWallets();
        const items = (parsedItems && tapWMap.size > 0)
          ? parsedItems.filter(it => {
              const w = String(it?.walletAddress || '').trim();
              if (!w) return true;
              return tapWMap.has(/^0x/i.test(w) ? w.toLowerCase() : w);
            })
          : parsedItems;
        const scChain = scopedReqChain || (isTr ? 'all' : (targetChain || 'all'));
        if (items && items.length > 0) {
          loadingFeeds.delete(scopeIdFor(scChain, 'track'));
          feedEmptyMsg.delete(scopeIdFor(scChain, 'track'));
          const prev = getCache(scChain, 'track') || [];
          const mergeOpts = {
            ...(scChain !== 'all' ? { chain: scChain } : {}),
            ...(data.reqBefore ? { appendOlder: true } : {})
          };
          const { items: merged, newKeys } = mergeStreamItems(prev, items, cacheCapForFeed('track'), mergeOpts);
          saveCache(scChain, 'track', merged, { immediate: false });
          if (scChain !== 'all') {
            const prevAll = getCache('all', 'track') || [];
            const { items: mergedAll } = mergeStreamItems(prevAll, items, cacheCapForFeed('track'), data.reqBefore ? { appendOlder: true } : {});
            saveCache('all', 'track', mergedAll, { immediate: false });
          }
          if (isDomConnected(dock)) syncViewsForScope('track', scChain, merged, '', newKeys);
          return true;
        }
        if (Array.isArray(parsedItems)) {
          loadingFeeds.delete(scopeIdFor(scChain, 'track'));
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

      if (path.startsWith('/api/v1/social-copytrading/me')) {
        const rawHandles = extractFollowedXHandlesFromBody(data.body);
        if (rawHandles !== null) {
          lastFollowedMeSyncAt = Date.now();
          if (rawHandles.length === 0) lastAuthoritativeEmptyAt = lastFollowedMeSyncAt;
          else lastAuthoritativeEmptyAt = 0;
          recordFollowedXHandles(rawHandles, { replace: true, known: true });
          const purged = purgeUnfollowedFromTwitterMineCache();
          if (isDomConnected(dock)) {
            if (purged) {
              const cleanedMine = getCache('all', 'twitter_mine') || [];
              syncViewsForScope('twitter_mine', 'all', cleanedMine, cleanedMine.length ? '' : (isZh() ? '暂无已关注的推特动态' : 'No followed X posts'));
            }
            if (rawHandles.length && !(typeof document !== 'undefined' && document.hidden)) {
              for (const col of getCols()) {
                if (!col.collapsed && feedKeyForCol(col) === 'twitter_mine') triggerColFeedLoad(col, true);
              }
            }
          }
          return true;
        }
        return false;
      }

      if (path.startsWith('/api/x-tracker/')) {
        if (path.includes('/verified-handles')) {
          const reqHandles = Array.isArray(data.reqUsernames) ? data.reqUsernames.map(normalizeXHandle).filter(Boolean) : null;
          const bodyHandles = extractFollowedXHandlesFromBody(data.body);
          const resolvedHandles = (reqHandles && reqHandles.length) ? reqHandles : bodyHandles;
          if (resolvedHandles !== null && resolvedHandles.length > 0) {
            lastAuthoritativeEmptyAt = 0;
            recordFollowedXHandles(resolvedHandles, { replace: !runtimeFollowedXHandlesAuthoritative, known: true });
            const purged = purgeUnfollowedFromTwitterMineCache();
            if (isDomConnected(dock)) {
              if (purged) {
                const cleanedMine = getCache('all', 'twitter_mine') || [];
                syncViewsForScope('twitter_mine', 'all', cleanedMine, cleanedMine.length ? '' : (isZh() ? '暂无已关注的推特动态' : 'No followed X posts'));
              }
              if (!getCache('all', 'twitter_mine')?.length && !(typeof document !== 'undefined' && document.hidden)) {
                for (const col of getCols()) {
                  if (!col.collapsed && feedKeyForCol(col) === 'twitter_mine') triggerColFeedLoad(col, true);
                }
              }
            }
            return true;
          }
          return false;
        }
        const twItems = parseBasedbotTwitterPayload(data.body);
        if (twItems) {
          const reqHandles = Array.isArray(data.reqUsernames) ? data.reqUsernames.map(normalizeXHandle).filter(Boolean) : null;
          const isFollowedReq = Boolean(path.includes('/tweets') && reqHandles && reqHandles.length > 0);
          const isFollowedXPath = /\/(?:following|followed|subscribed|handles|mine)\b/i.test(path) || isFollowedReq;
          if (isFollowedXPath) {
            let filterSet = null;
            if (reqHandles && reqHandles.length > 0) {
              if (!runtimeFollowedXHandlesAuthoritative) {
                recordFollowedXHandles(reqHandles, { replace: false, known: true });
                filterSet = new Set(reqHandles);
              } else {
                if (runtimeFollowedXHandles.size === 0) {
                  recordFollowedXHandles(reqHandles, { replace: false, known: true });
                  lastAuthoritativeEmptyAt = 0;
                }
                const authSet = readBasedbotFollowedXHandles().handleSet;
                const overlap = reqHandles.filter(h => authSet.has(h));
                filterSet = overlap.length ? new Set(overlap) : new Set(reqHandles);
              }
            }
            const filtered = filterSet
              ? twItems.filter(it => { const h = extractNormalizedItemHandle(it); return Boolean(h && filterSet.has(h)); })
              : twItems;
            const tagged = filtered.map(it => ({ ...it, mineVerified: true, followedSource: isFollowedReq ? 'x_tracker' : 'followed_api' }));
            loadingFeeds.delete(scopeIdFor('all', 'twitter_mine'));
            if (tagged.length > 0) {
              feedEmptyMsg.delete(scopeIdFor('all', 'twitter_mine'));
              const prev = filterTwitterMineItems(getCache('all', 'twitter_mine') || []);
              const { items: merged, newKeys } = mergeStreamItems(prev, tagged, cacheCapForFeed('twitter_mine'), {});
              saveCache('all', 'twitter_mine', merged, { immediate: false });
              if (isDomConnected(dock)) syncViewsForScope('twitter_mine', 'all', merged, '', newKeys);
            } else if (isFollowedReq) {
              const knownHandles = readBasedbotFollowedXHandles().handles;
              const isSubsetReq = knownHandles.length > reqHandles.length;
              const isFetchingMine = apiInFlight.has('tw:twitter_mine') || Boolean(twitterMineRetryTimer);
              const remaining = filterTwitterMineItems(getCache('all', 'twitter_mine') || []);
              if (!remaining.length && !isSubsetReq && !isFetchingMine) {
                clearCache('all', 'twitter_mine');
                const msg = isZh() ? '暂无已关注的推特动态' : 'No followed X posts';
                feedEmptyMsg.set(scopeIdFor('all', 'twitter_mine'), msg);
                if (isDomConnected(dock)) syncViewsForScope('twitter_mine', 'all', [], msg);
              }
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
                  .map(it => ({ ...it, mineVerified: true, followedSource: 'x_tracker' }));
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
        if (rawHandles !== null && rawHandles.length > 0 && /\/(?:following|followed|subscribed|handles|verified-handles|me)\b/i.test(path)) {
          recordFollowedXHandles(rawHandles, { replace: !runtimeFollowedXHandlesAuthoritative, known: true });
          lastAuthoritativeEmptyAt = 0;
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
        if (path.includes('/social-posts/wallets')) return false;
        const items = parseBasedbotTwitterPayload(data.body);
        if (!items) return false;
        const isGlobalFeed = path.includes('/social-posts/feed');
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
      read: (doc, ch, _fk, opts) => readBasedbotMonitorDom(doc, ch, opts)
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
      read: (doc, ch, _fk, opts) => readBasedbotTrendingDom(doc, ch, opts)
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
  const isBasedbotTapDisabled = () => {
    try {
      return (typeof document !== 'undefined' && document.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true')
        || currentOpts?.enabled === false;
    } catch {
      return false;
    }
  };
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
    const cf = cleanColChainFilter(col?.chainFilter);
    const base = feedBaseKey(fk);
    if (cf === 'auto' && base === 'track') {
      const v = col?.id ? colViews.get(col.id) : null;
      if (v?.stickyAutoTrackChain) return v.stickyAutoTrackChain;
    }
    if (cf === 'auto' && (base === 'track' || base === 'monitor')) {
      const locPath = typeof location !== 'undefined' ? String(location.pathname || '') : '';
      const locSearch = typeof location !== 'undefined' ? String(location.search || '') : '';
      if (/^\/trackers\b/i.test(locPath) && !detectBasedbotChain(locPath, locSearch)) {
        return 'all';
      }
    }
    const raw = resolveColChain(col, fallbackChain);
    if (raw === 'all' && base === 'trending') {
      return normalizeBasedbotChainKey(fallbackChain || 'solana') || 'solana';
    }
    return raw;
  }

  function getColDisplayCache(col, metaOut = null) {
    if (!col) return [];
    const fk = feedKeyForCol(col);
    const colChain = resolveColEffectiveChain(col);
    const scoped = getCache(colChain, fk);
    if (scoped && scoped.length) {
      if (metaOut) metaOut.sourceChain = colChain;
      return scoped;
    }
    if (cleanColChainFilter(col.chainFilter) === 'auto' && feedBaseKey(fk) !== 'trending' && colChain !== 'all') {
      const allCached = getCache('all', fk);
      if (allCached && allCached.length) {
        if (metaOut) metaOut.sourceChain = 'all';
        return allCached;
      }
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

  const COL_BG_SWATCHES = Object.freeze([
    { key: 'default', bg: '', preview: '#111114', zh: '默认', en: 'Default' },
    { key: 'obsidian', bg: '#09090b', preview: '#09090b', zh: '极夜黑', en: 'Obsidian' },
    { key: 'navy', bg: '#0d1520', preview: '#0d1520', zh: '深海蓝', en: 'Navy' },
    { key: 'violet', bg: '#161224', preview: '#161224', zh: '暗夜紫', en: 'Violet' },
    { key: 'emerald', bg: '#0e1a16', preview: '#0e1a16', zh: '墨玉绿', en: 'Emerald' },
    { key: 'amber', bg: '#1c1510', preview: '#1c1510', zh: '暖焦糖', en: 'Amber' },
    { key: 'crimson', bg: '#1f1116', preview: '#1f1116', zh: '暗酒红', en: 'Crimson' },
    { key: 'slate', bg: '#181c24', preview: '#181c24', zh: '石板灰', en: 'Slate' }
  ]);

  function cleanColBg(raw) {
    if (typeof globalThis.xxBasedbotPrefs?.cleanBg === 'function') {
      return globalThis.xxBasedbotPrefs.cleanBg(raw);
    }
    if (typeof raw !== 'string') return '';
    const s = raw.trim();
    return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : '';
  }

  // Shared 4-DEX native-unit chain palette (EVM chains often share the ETH unit)
  const CHAIN_UNIT_COLORS = Object.freeze({
    base: '#4C8DFF', eth: '#8EA2F2', ethereum: '#8EA2F2', arbitrum: '#28A0F0', arb: '#28A0F0',
    optimism: '#FF4D5E', op: '#FF4D5E', bsc: '#F0B90B', bnb: '#F0B90B', solana: '#B07CFF', sol: '#B07CFF',
    robinhood: '#CCFF00', abstract: '#2DD881', megaeth: '#FF8FA3', ink: '#9B6BFF', unichain: '#FF4FD8',
    monad: '#9D8CFF', avalanche: '#E84142', avax: '#E84142', hyperevm: '#97FCE4', hype: '#97FCE4',
    elysium: '#F5A623', story: '#E2E8F0', plasma: '#4FD1C5', xlayer: '#D7DCE5', okb: '#D7DCE5',
    tempo: '#7DD3FC', arc: '#60A5FA', stable: '#26A17B', polygon: '#A47CF5', matic: '#A47CF5', pol: '#A47CF5',
    linea: '#61DFFF', blast: '#FCFC03', sonic: '#FE9A4C', berachain: '#C58B4E', bera: '#C58B4E',
    tron: '#FF4D4F', trx: '#FF4D4F', sui: '#4DA2FF', ton: '#0098EA', zksync: '#8C8DFC',
    scroll: '#F4C998', mantle: '#65B3AE', mnt: '#65B3AE'
  });
  const CHAIN_UNIT_NAMES = Object.freeze({
    base: 'Base', eth: 'Ethereum', ethereum: 'Ethereum', arbitrum: 'Arbitrum', arb: 'Arbitrum',
    optimism: 'Optimism', op: 'Optimism', bsc: 'BNB Chain', bnb: 'BNB Chain', solana: 'Solana', sol: 'Solana',
    robinhood: 'Robinhood', abstract: 'Abstract', megaeth: 'MegaETH', ink: 'Ink', unichain: 'UniChain',
    monad: 'Monad', avalanche: 'Avalanche', avax: 'Avalanche', hyperevm: 'HyperEVM', hype: 'HyperEVM',
    elysium: 'Elysium', story: 'Story', plasma: 'Plasma', xlayer: 'X Layer', okb: 'X Layer',
    tempo: 'Tempo', arc: 'Arc', stable: 'Stable', polygon: 'Polygon', matic: 'Polygon', pol: 'Polygon',
    linea: 'Linea', blast: 'Blast', sonic: 'Sonic', berachain: 'Berachain', bera: 'Berachain',
    tron: 'TRON', trx: 'TRON', sui: 'Sui', ton: 'TON', zksync: 'zkSync', scroll: 'Scroll',
    mantle: 'Mantle', mnt: 'Mantle'
  });

  function resolveChainUnitColor(rawChain) {
    const raw = String(rawChain ?? '').trim().toLowerCase();
    if (!raw || raw === 'all' || raw === 'auto') return null;
    let key = Object.hasOwn(CHAIN_UNIT_COLORS, raw) ? raw : '';
    if (!key) {
      const norm = normalizeBasedbotChainKey(raw);
      if (norm && Object.hasOwn(CHAIN_UNIT_COLORS, norm)) key = norm;
    }
    if (!key) return null;
    const canon = normalizeBasedbotChainKey(key) || key;
    const name = CHAIN_UNIT_NAMES[canon] || CHAIN_UNIT_NAMES[key] || BASEDBOT_CHAIN_LABELS[canon]?.en || (canon.charAt(0).toUpperCase() + canon.slice(1));
    return { key: canon, color: CHAIN_UNIT_COLORS[key], name };
  }

  function resolveItemUnitChain(item) {
    if (!item || typeof item !== 'object') return '';
    if (item.chain) return item.chain;
    if (item.href) return parseTokenHref(item.href).chain || '';
    return '';
  }

  const AMOUNT_UNIT_RE = /^(.*\d[KMBT]?)\s+([A-Za-z][A-Za-z0-9]{0,9})$/;

  function fillAmountWithUnit(el, text, chain) {
    if (!el) return el;
    const str = String(text ?? '');
    const spec = resolveChainUnitColor(chain);
    const nextKey = str + '|' + (spec ? spec.key : '');
    if (el.dataset.unitKey === nextKey && el.textContent === str) return el;
    el.dataset.unitKey = nextKey;
    if (!str) {
      el.replaceChildren();
      return el;
    }
    const m = !str.includes('$') ? str.match(AMOUNT_UNIT_RE) : null;
    if (!m || /^[KMBT]$/i.test(m[2])) {
      el.replaceChildren(str);
      return el;
    }
    const unit = document.createElement('span');
    unit.className = 'xxbb-sb-unit';
    unit.textContent = m[2];
    if (spec) {
      unit.dataset.chain = spec.key;
      unit.title = spec.name;
      unit.style.color = spec.color;
    }
    el.replaceChildren(m[1] + ' ', unit);
    return el;
  }

  // Per-column per-feed per-field font sizes (mirrors xxBasedbotPrefs FONT_* contract)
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
  const FONT_FIELD_LABELS = Object.freeze({
    title: { zh: '名称', en: 'Symbol' },
    mc: { zh: '市值', en: 'MC' },
    price: { zh: '价格', en: 'Price' },
    pct: { zh: '涨跌', en: 'Change' },
    age: { zh: '时间', en: 'Age' },
    value: { zh: '净流入', en: 'Inflow' },
    maker: { zh: '钱包', en: 'Wallet' },
    side: { zh: '方向', en: 'Side' },
    amount: { zh: '金额', en: 'Amount' },
    symbol: { zh: '代币', en: 'Token' },
    time: { zh: '时间', en: 'Time' },
    author: { zh: '作者', en: 'Author' },
    body: { zh: '正文', en: 'Body' },
    meta: { zh: '附注', en: 'Meta' }
  });
  const ALL_FONT_FIELDS = Object.freeze(Object.keys(FONT_DEFAULTS));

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

  function fontFeedForCol(col) {
    const active = String(col?.active || '');
    if (Object.hasOwn(FONT_FIELDS, active)) return active;
    const base = feedBaseKey(active);
    return Object.hasOwn(FONT_FIELDS, base) ? base : '';
  }

  function resolveColFontSizes(col, feedOverride = '') {
    const feed = feedOverride || fontFeedForCol(col);
    if (!feed) return { feed: '', sizes: {} };
    const overrides = cleanColFonts(col?.fonts)[feed] || {};
    const sizes = {};
    for (const field of FONT_FIELDS[feed]) {
      sizes[field] = Object.hasOwn(overrides, field) ? overrides[field] : FONT_DEFAULTS[field];
    }
    return { feed, sizes, overrides };
  }

  function detectColFontPreset(colOrFonts, feed) {
    const isCol = Boolean(
      colOrFonts && typeof colOrFonts === 'object' && !Array.isArray(colOrFonts)
      && (Object.hasOwn(colOrFonts, 'fonts') || Object.hasOwn(colOrFonts, 'active') || Object.hasOwn(colOrFonts, 'tabs') || Object.hasOwn(colOrFonts, 'id'))
    );
    const cleaned = cleanColFonts(isCol ? colOrFonts.fonts : colOrFonts);
    let feedList;
    if (feed === 'all') {
      feedList = Object.keys(FONT_FIELDS);
    } else if (typeof feed === 'string' && Object.hasOwn(FONT_FIELDS, feed)) {
      feedList = [feed];
    } else if (isCol) {
      const activeFeed = fontFeedForCol(colOrFonts);
      feedList = Object.hasOwn(FONT_FIELDS, activeFeed) ? [activeFeed] : Object.keys(FONT_FIELDS);
    } else {
      feedList = Object.keys(FONT_FIELDS);
    }
    if (!feedList.length) return '';
    let allB = true;
    let allA = true;
    for (const f of feedList) {
      const over = cleaned[f] || {};
      for (const field of FONT_FIELDS[f]) {
        const eff = Object.hasOwn(over, field) ? over[field] : FONT_DEFAULTS[field];
        if (eff !== FONT_PRESET_B[field]) allB = false;
        if (eff !== FONT_PRESET_A[field]) allA = false;
        if (!allB && !allA) return '';
      }
    }
    return allB ? 'b' : (allA ? 'a' : '');
  }

  function buildColPresetFonts(presetKey) {
    if (presetKey !== 'b') return {};
    const out = {};
    for (const f of Object.keys(FONT_FIELDS)) {
      const feedMap = {};
      for (const field of FONT_FIELDS[f]) feedMap[field] = FONT_PRESET_B[field];
      out[f] = feedMap;
    }
    return out;
  }

  function computeFontScale(width) {
    const w = Number(width);
    const raw = Number.isFinite(w) && w > 0 ? w / 288 : 1;
    return Math.round(Math.min(1.2, Math.max(0.88, raw)) * 1000) / 1000;
  }

  function applyColFontScale(view, width) {
    if (!view?.aside?.style) return;
    const scale = String(computeFontScale(width));
    if (view.fontScale === scale) return;
    view.fontScale = scale;
    view.aside.style.setProperty('--xxbb-fs-scale', scale);
  }

  function applyColFontVars(view, col, width) {
    if (!view?.aside?.style) return;
    const { feed, sizes } = resolveColFontSizes(col);
    const sig = feed + ':' + JSON.stringify(sizes);
    if (view.fontVarSig !== sig) {
      view.fontVarSig = sig;
      for (const field of ALL_FONT_FIELDS) {
        if (Object.hasOwn(sizes, field)) {
          view.aside.style.setProperty('--xxbb-fs-' + field, sizes[field] + 'px');
        } else if (typeof view.aside.style.removeProperty === 'function') {
          view.aside.style.removeProperty('--xxbb-fs-' + field);
        }
      }
      if (feed) view.aside.dataset.xxbbFontFeed = feed;
      else delete view.aside.dataset.xxbbFontFeed;
    }
    if (width !== null) applyColFontScale(view, width);
  }

  function commitColFonts(view, colId, nextFonts, persist) {
    const cleaned = cleanColFonts(nextFonts);
    const curCols = getCols();
    const updatedCols = curCols.map(c => (c.id === colId ? { ...c, fonts: cleaned } : c));
    currentOpts = { ...currentOpts, sidebarCols: updatedCols };
    const targetView = view || colViews.get(colId);
    const updatedCol = updatedCols.find(c => c.id === colId);
    if (targetView && updatedCol) paintColumnView(targetView, updatedCol, updatedCols.length);
    const prefs = globalThis.xxBasedbotPrefs;
    if (persist(prefs)) return;
    if (typeof prefs?.updateCol === 'function') prefs.updateCol(colId, { fonts: cleaned });
    else if (typeof prefs?.setCols === 'function') mutateCol(colId, c => { c.fonts = cleaned; });
  }

  function applyColFontPresetLocal(view, colId, presetKey) {
    const key = String(presetKey || '').trim().toLowerCase();
    if (key !== 'a' && key !== 'b') return;
    const col = getCols().find(c => c.id === colId);
    if (!col) return;
    const fonts = buildColPresetFonts(key);
    commitColFonts(view, colId, fonts, prefs => {
      if (typeof prefs?.applyColFontPreset !== 'function') return false;
      prefs.applyColFontPreset(colId, key);
      return true;
    });
  }

  function applyColFont(view, colId, feed, field, px) {
    if (!Object.hasOwn(FONT_FIELDS, feed) || !FONT_FIELDS[feed].includes(field)) return;
    const col = getCols().find(c => c.id === colId);
    if (!col) return;
    const fonts = cleanColFonts(col.fonts);
    const fields = { ...(fonts[feed] || {}) };
    const val = px === null || px === undefined ? null : cleanColFontPx(px);
    const store = val !== null && val !== FONT_DEFAULTS[field] ? val : null;
    if (store === null) delete fields[field];
    else fields[field] = store;
    if (Object.keys(fields).length) fonts[feed] = fields;
    else delete fonts[feed];
    commitColFonts(view, colId, fonts, prefs => {
      if (typeof prefs?.setColFont !== 'function') return false;
      prefs.setColFont(colId, feed, field, store);
      return true;
    });
  }

  function resetColFontsLocal(view, colId, feed) {
    if (!Object.hasOwn(FONT_FIELDS, feed)) return;
    const col = getCols().find(c => c.id === colId);
    if (!col) return;
    const fonts = cleanColFonts(col.fonts);
    delete fonts[feed];
    commitColFonts(view, colId, fonts, prefs => {
      if (typeof prefs?.resetColFonts !== 'function') return false;
      prefs.resetColFonts(colId, feed);
      return true;
    });
  }

  function syncCfgFontControls(view, col, zh) {
    const ui = view?.cfgFont;
    if (!ui?.box) return;
    const { feed, sizes, overrides } = resolveColFontSizes(col);
    ui.box.hidden = !feed;
    if (!feed) return;
    if (ui.feed !== feed || ui.zh !== zh || ui.colId !== col.id) {
      ui.feed = feed;
      ui.zh = zh;
      ui.colId = col.id;
      ui.rows = new Map();
      const feedLbl = FEEDS[feed] ? (zh ? FEEDS[feed].zh : FEEDS[feed].en) : feed;
      ui.title.textContent = zh ? `字体大小 · ${feedLbl}` : `Font size · ${feedLbl}`;
      ui.reset.dataset.xxbbFontReset = feed;
      ui.reset.textContent = zh ? '重置' : 'Reset';
      if (ui.presetRow) {
        ui.presetRow.setAttribute('aria-label', zh ? '字号快速预设' : 'Quick font presets');
      }
      if (ui.presetA) {
        const tipA = zh ? '快速设置 A · 默认原生 (12/11/10px)' : 'Preset A · Default native (12/11/10px)';
        ui.presetA.textContent = zh ? '快速设置 A' : 'Preset A';
        ui.presetA.title = tipA;
        ui.presetA.setAttribute('aria-label', tipA);
      }
      if (ui.presetB) {
        const tipB = zh ? '快速设置 B · 舒适放大 (13/12/11px)' : 'Preset B · Large (13/12/11px)';
        ui.presetB.textContent = zh ? '快速设置 B' : 'Preset B';
        ui.presetB.title = tipB;
        ui.presetB.setAttribute('aria-label', tipB);
      }
      const rowNodes = [];
      for (const field of FONT_FIELDS[feed]) {
        const rowEl = document.createElement('div');
        rowEl.className = 'xxbb-sb-cfg-font-row';
        rowEl.dataset.xxbbFontField = field;
        const lbl = document.createElement('span');
        lbl.className = 'xxbb-sb-cfg-font-lbl';
        lbl.textContent = zh ? FONT_FIELD_LABELS[field].zh : FONT_FIELD_LABELS[field].en;
        const dec = document.createElement('button');
        dec.type = 'button';
        dec.className = 'xxbb-sb-cfg-font-btn';
        dec.dataset.xxbbFontStep = '-1';
        dec.textContent = '−';
        dec.setAttribute('aria-label', (zh ? '减小' : 'Decrease ') + lbl.textContent);
        const val = document.createElement('span');
        val.className = 'xxbb-sb-cfg-font-val';
        const inc = document.createElement('button');
        inc.type = 'button';
        inc.className = 'xxbb-sb-cfg-font-btn';
        inc.dataset.xxbbFontStep = '1';
        inc.textContent = '+';
        inc.setAttribute('aria-label', (zh ? '增大' : 'Increase ') + lbl.textContent);
        const onStep = step => e => {
          e?.stopPropagation?.();
          const curCol = getCols().find(c => c.id === ui.colId);
          if (!curCol) return;
          const cur = resolveColFontSizes(curCol, ui.feed).sizes[field] ?? FONT_DEFAULTS[field];
          const next = Math.min(FONT_MAX, Math.max(FONT_MIN, cur + step));
          if (next !== cur) applyColFont(view, ui.colId, ui.feed, field, next);
        };
        dec.addEventListener('click', onStep(-1));
        inc.addEventListener('click', onStep(1));
        rowEl.append(lbl, dec, val, inc);
        ui.rows.set(field, { rowEl, val, dec, inc });
        rowNodes.push(rowEl);
      }
      ui.grid.replaceChildren(...rowNodes);
    }
    let hasCustom = false;
    for (const [field, r] of ui.rows) {
      const px = sizes[field];
      const text = px + 'px';
      if (r.val.textContent !== text) r.val.textContent = text;
      r.dec.disabled = px <= FONT_MIN;
      r.inc.disabled = px >= FONT_MAX;
      const custom = Object.hasOwn(overrides || {}, field) && overrides[field] !== FONT_DEFAULTS[field];
      if (custom) hasCustom = true;
      r.rowEl.dataset.custom = String(custom);
    }
    ui.reset.disabled = !hasCustom;
    const activePreset = detectColFontPreset(col, feed);
    if (ui.presetA) ui.presetA.setAttribute('aria-pressed', String(activePreset === 'a'));
    if (ui.presetB) ui.presetB.setAttribute('aria-pressed', String(activePreset === 'b'));
  }

  function buildCfgFontBox(view) {
    const box = document.createElement('div');
    box.className = 'xxbb-sb-cfg-font';
    box.dataset.xxbbSbPart = 'cfg-font';
    const head = document.createElement('div');
    head.className = 'xxbb-sb-cfg-font-head';
    const title = document.createElement('span');
    title.className = 'xxbb-sb-cfg-font-title';
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'xxbb-sb-cfg-font-reset';
    reset.addEventListener('click', e => {
      e?.stopPropagation?.();
      const ui = view.cfgFont;
      if (ui?.feed && ui.colId) resetColFontsLocal(view, ui.colId, ui.feed);
    });
    head.append(title, reset);
    const presetRow = document.createElement('div');
    presetRow.className = 'xxbb-sb-cfg-font-presets';
    presetRow.setAttribute('data-xxbb-sb-part', 'cfg-font-presets');
    presetRow.dataset.xxbbSbPart = 'cfg-font-presets';
    presetRow.setAttribute('role', 'group');
    const mkPresetBtn = pKey => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'xxbb-sb-cfg-font-preset';
      b.setAttribute('data-font-preset', pKey);
      b.dataset.fontPreset = pKey;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', e => {
        e?.stopPropagation?.();
        const ui = view.cfgFont;
        if (ui?.colId) applyColFontPresetLocal(view, ui.colId, pKey);
      });
      return b;
    };
    const presetA = mkPresetBtn('a');
    const presetB = mkPresetBtn('b');
    presetRow.append(presetA, presetB);
    const grid = document.createElement('div');
    grid.className = 'xxbb-sb-cfg-font-grid';
    box.append(head, presetRow, grid);
    view.cfgFont = { box, title, reset, presetRow, presetA, presetB, grid, feed: '', zh: null, colId: '', rows: new Map() };
    return box;
  }

  function applyColBg(view, colId, rawBg) {
    const nextBg = cleanColBg(rawBg);
    const curCols = getCols();
    const updatedCols = curCols.map(c => (c.id === colId ? { ...c, bg: nextBg } : c));
    currentOpts = { ...currentOpts, sidebarCols: updatedCols };
    const updatedCol = updatedCols.find(c => c.id === colId);
    if (view && updatedCol) paintColumnView(view, updatedCol, updatedCols.length);
    const prefs = globalThis.xxBasedbotPrefs;
    if (typeof prefs?.setColBg === 'function') {
      prefs.setColBg(colId, nextBg);
    } else if (typeof prefs?.updateCol === 'function') {
      prefs.updateCol(colId, { bg: nextBg });
    } else if (typeof prefs?.setCols === 'function') {
      prefs.setCols(updatedCols);
    }
  }

  function syncAsidePriceTop(aside, priceTop) {
    if (!aside?.dataset) return;
    if (priceTop) aside.dataset.xxbbPriceTop = 'true';
    else delete aside.dataset.xxbbPriceTop;
  }

  function syncRootPriceTopAttr(priceTop) {
    const root = typeof document !== 'undefined' ? document.documentElement : null;
    if (!root) return;
    if (priceTop) root.setAttribute?.('data-xxyy-basedbot-token-price-top', 'true');
    else root.removeAttribute?.('data-xxyy-basedbot-token-price-top');
  }

  function applyTokenPriceTopChoice(next) {
    const priceTop = Boolean(next);
    currentOpts = { ...currentOpts, tokenPriceTop: priceTop };
    syncRootPriceTopAttr(priceTop);
    for (const v of colViews.values()) {
      syncAsidePriceTop(v.aside, priceTop);
      if (v.cfgOrderRefs) {
        v.cfgOrderRefs.pctTopBtn.setAttribute('aria-pressed', String(!priceTop));
        v.cfgOrderRefs.priceTopBtn.setAttribute('aria-pressed', String(priceTop));
      }
    }
    const prefs = globalThis.xxBasedbotPrefs;
    if (typeof prefs?.setTokenPriceTop === 'function') prefs.setTokenPriceTop(priceTop);
    else prefs?.opt?.('tokenPriceTop', priceTop);
  }

  function applyTrackToken24hChoice(next) {
    const show = Boolean(next);
    currentOpts = { ...currentOpts, trackToken24h: show };
    for (const v of colViews.values()) {
      if (v.cfg24hRefs?.trackBtn) {
        v.cfg24hRefs.trackBtn.setAttribute('aria-pressed', String(show));
      }
    }
    const cols = getCols();
    for (const col of cols) {
      if (col.collapsed || col.active !== 'track') continue;
      const v = colViews.get(col.id);
      if (v) paintColumnView(v, col, cols.length);
    }
    const prefs = globalThis.xxBasedbotPrefs;
    if (typeof prefs?.setTrackToken24h === 'function') prefs.setTrackToken24h(show);
    else prefs?.opt?.('trackToken24h', show);
  }

  function applyHeaderToken24hChoice(next) {
    const show = Boolean(next);
    currentOpts = { ...currentOpts, headerToken24h: show };
    for (const v of colViews.values()) {
      if (v.cfg24hRefs?.headerBtn) {
        v.cfg24hRefs.headerBtn.setAttribute('aria-pressed', String(show));
      }
    }
    const prefs = globalThis.xxBasedbotPrefs;
    if (typeof prefs?.setHeaderToken24h === 'function') prefs.setHeaderToken24h(show);
    else prefs?.opt?.('headerToken24h', show);
    try { globalThis.xxBasedbotUiHelpers?.syncHeaderToken24h?.(); } catch {}
    try { globalThis.xxBasedbotSync?.(); } catch {}
  }

  function resolveTrackItem24hSpec(item) {
    if (!item || typeof item !== 'object') return null;
    const parsedHref = (!item.addr && !item.address && item.href) ? parseTokenHref(item.href, item.chain || '') : null;
    const effAddr = String(item.addr || item.address || parsedHref?.addr || '').trim();
    const effChain = item.chain || parsedHref?.chain || '';
    if (effAddr) {
      const live = getToken24hPct(effChain, effAddr);
      if (live) return live;
    }
    return resolveReal24hPctSpec(item.pct24hNum ?? item.pct24h);
  }

  function syncOpenTrack24hCards(touched = null) {
    if (!isDomConnected(dock)) return;
    const show = currentOpts?.trackToken24h !== false;
    for (const col of getCols()) {
      if (col.collapsed || col.active !== 'track') continue;
      const view = colViews.get(col.id);
      if (!view?.list?.children) continue;
      for (const card of view.list.children) {
        if (card?.dataset?.xxbbSbKind !== 'track' || !card._xxItem) continue;
        if (touched instanceof Set && touched.size && !isTokenItemTouched(card._xxItem, touched)) continue;
        const prevCardItem = card._xxItem;
        const enrichedCard = enrichTokenItem(prevCardItem);
        card._xxItem = enrichedCard;
        const r3 = card.querySelector?.('.xxbb-sb-tr-trade');
        const pill = r3?.querySelector?.('.xxbb-sb-tok-pill');
        if (r3 && pill) {
          syncTrackTokenPill(pill, enrichedCard, prevCardItem);
          syncTrack24hBadge(r3, pill, enrichedCard, show);
        }
        const footEl = card.querySelector?.('.xxbb-sb-tr-foot');
        if (footEl && enrichedCard.mc && enrichedCard.mc !== prevCardItem.mc) {
          const nextFoot = (isZh() ? '市值: ' : 'MC: ') + enrichedCard.mc;
          if (footEl.textContent !== nextFoot) footEl.textContent = nextFoot;
        }
      }
    }
  }

  function syncTrack24hBadge(r3, pill, item, show24h = currentOpts?.trackToken24h !== false) {
    if (!r3 || !pill) return;
    let badge = r3.querySelector?.('[data-track-24h="true"]') || null;
    const spec = show24h ? resolveTrackItem24hSpec(item) : null;
    if (!spec) {
      if (badge) badge.remove();
      return;
    }
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'xxbb-sb-tr-24h';
      badge.setAttribute('data-track-24h', 'true');
      badge.dataset.track24h = 'true';
    }
    if (badge.textContent !== spec.text) badge.textContent = spec.text;
    badge.dataset.dir = spec.dir;
    badge.dataset.down = String(spec.down);
    if (badge.parentElement !== r3 || pill.nextSibling !== badge) {
      r3.insertBefore(badge, pill.nextSibling || null);
    }
  }

  const track24hEnrichCooldown = new Map();
  let track24hEnrichTimer = 0;
  let track24hEnrichInFlight = false;
  const track24hPendingItems = new Map();

  function scheduleTrack24hEnrichment(items) {
    if (currentOpts?.trackToken24h === false || typeof fetch !== 'function' || !Array.isArray(items) || !items.length) return;
    const now = Date.now();
    let queued = 0;
    for (const it of items) {
      if (!it || it.kind !== 'track') continue;
      if (resolveTrackItem24hSpec(it)) continue;
      const parsedHref = (!it.addr || !it.chain) && it.href ? parseTokenHref(it.href, it.chain || '') : null;
      const addrStr = String(it.addr || it.address || parsedHref?.addr || '').trim();
      const normCh = normalizeBasedbotChainKey(it.chain || parsedHref?.chain || '');
      if (!addrStr || !normCh) continue;
      const cid = discoveredChainIds.get(normCh) ?? BASEDBOT_CHAIN_ID_KNOWN[normCh];
      if (cid === undefined || cid === null) continue;
      const normAddr = /^0x/i.test(addrStr) ? addrStr.toLowerCase() : addrStr;
      const key = normCh + ':' + normAddr;
      if (now - (track24hEnrichCooldown.get(key) || 0) < 15000) continue;
      track24hEnrichCooldown.set(key, now);
      if (!track24hPendingItems.has(key)) {
        track24hPendingItems.set(key, { chain: normCh, addr: addrStr, title: it.symbol || '' });
        queued++;
        if (track24hPendingItems.size >= 120) break;
      }
    }
    if (!queued || track24hEnrichTimer || track24hEnrichInFlight) return;
    if (typeof setTimeout !== 'function') return;
    track24hEnrichTimer = setTimeout(async () => {
      track24hEnrichTimer = 0;
      if (track24hEnrichInFlight || !track24hPendingItems.size) return;
      track24hEnrichInFlight = true;
      const batchEntries = [...track24hPendingItems.entries()].slice(0, 60);
      for (const [k] of batchEntries) track24hPendingItems.delete(k);
      const batch = batchEntries.map(([, v]) => v);
      try {
        await enrichTokensPostApi(batch, '24h');
        const touched = new Set();
        const persistBatch = [];
        for (const req of batch) {
          const mk1 = normalizeMetaKey(req.chain, req.addr);
          const mk2 = normalizeMetaKey('', req.addr);
          if (mk1) touched.add(mk1);
          if (mk2) touched.add(mk2);
          const meta = getTokenMetaFor(req);
          if (meta && isNonEmptyVal(meta.pct24h)) {
            persistBatch.push({ chain: req.chain, addr: req.addr, pct24h: meta.pct24h, pct24hNum: parsePctValue(meta.pct24h) });
          }
        }
        if (persistBatch.length) persistMetrics24hBatch(persistBatch);
        if (touched.size && isDomConnected(dock)) {
          refreshAllOpenTokenViews(touched);
          syncOpenTrack24hCards(touched);
        }
      } catch {}
      track24hEnrichInFlight = false;
      if (track24hPendingItems.size) scheduleTrack24hEnrichment([...track24hPendingItems.values()]);
    }, 80);
    track24hEnrichTimer?.unref?.();
  }

  function syncCfgBgControls(view, cleanBg, zh) {
    if (!view) return;
    const effective = cleanColBg(cleanBg);
    if (Array.isArray(view.cfgBgSwatches)) {
      for (const swBtn of view.cfgBgSwatches) {
        const swHex = cleanColBg(swBtn.dataset?.xxbbBgSwatch || '');
        swBtn.setAttribute('aria-pressed', String(swHex === effective));
      }
    }
    if (view.cfgBgPicker) {
      const targetVal = effective || '#111114';
      const isFocused = typeof document !== 'undefined' && document.activeElement === view.cfgBgPicker;
      if (!isFocused && view.cfgBgPicker.value !== targetVal) {
        view.cfgBgPicker.value = targetVal;
      }
    }
    if (view.cfgBgHex) {
      const hexText = effective || '#111114';
      if (view.cfgBgHex.textContent !== hexText) view.cfgBgHex.textContent = hexText;
    }
    if (view.cfgBgReset) {
      view.cfgBgReset.disabled = !effective;
      view.cfgBgReset.setAttribute('aria-pressed', String(!effective));
      view.cfgBgReset.textContent = zh ? '默认' : 'Reset';
    }
  }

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
      bg: '',
      fonts: {},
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
      bg: cleanColBg(c.bg),
      fonts: cleanColFonts(c.fonts),
      chainFilter: cleanColChainFilter(c.chainFilter),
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

  const LEADING_TOKEN_EMOJI_RE = /^(?:[\u{1F1E6}-\u{1F1FF}]{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:[\u{1F3FB}-\u{1F3FF}]|\uFE0F|\u200D\p{Extended_Pictographic}(?:[\u{1F3FB}-\u{1F3FF}]|\uFE0F)?)*)/u;

  function splitLeadingTokenEmoji(rawText) {
    const full = String(rawText || '').trim();
    if (!full) return { full: '', emoji: '', rest: '', displayText: '' };
    const m = full.match(LEADING_TOKEN_EMOJI_RE);
    if (!m) return { full, emoji: '', rest: full, displayText: full };
    const emoji = m[0];
    const rest = full.slice(emoji.length).replace(/^\s+/, '');
    return { full, emoji, rest, displayText: rest || full };
  }

  function makeAvatarBox(cls, url, fallbackText, onFallback = null, fallbackUrl = '') {
    const box = document.createElement('span');
    box.className = cls;
    const safeUrl = sanitizeUrl(url);
    const safeFallback = sanitizeUrl(fallbackUrl);
    const { emoji } = splitLeadingTokenEmoji(fallbackText);
    const fallbackGlyph = emoji || Array.from(fallbackText || '·')[0] || '·';
    if (safeUrl || safeFallback) {
      const img = document.createElement('img');
      let triedFallback = !safeUrl;
      img.src = safeUrl || safeFallback;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        if (!triedFallback && safeFallback && safeFallback !== img.src) {
          triedFallback = true;
          img.src = safeFallback;
          return;
        }
        img.remove();
        box.dataset.avFailed = 'true';
        const i = document.createElement('i');
        i.textContent = fallbackGlyph;
        box.append(i);
        if (typeof onFallback === 'function') onFallback(box, fallbackGlyph);
      };
      box.append(img);
    } else {
      const i = document.createElement('i');
      i.textContent = fallbackGlyph;
      box.append(i);
    }
    return box;
  }

  function makeLaunchpadBadgeSvg(launchpad) {
    const spec = LAUNCHPAD_BADGE_SPECS[launchpad];
    if (!spec) return null;
    const svg = makeSvgEl('svg', {
      viewBox: '0 0 16 16',
      width: '13',
      height: '13',
      'aria-hidden': 'true',
      class: 'xxbb-sb-lp-svg'
    });
    svg.append(makeSvgEl('rect', { x: '0', y: '0', width: '16', height: '16', rx: '8', fill: spec.bg }));
    switch (spec.shape) {
      case 'pill':
        svg.append(makeSvgEl('rect', {
          x: '4.5', y: '3.2', width: '7', height: '9.6', rx: '3.5',
          fill: spec.fg, transform: 'rotate(-30 8 8)'
        }));
        svg.append(makeSvgEl('line', {
          x1: '5.5', y1: '9.4', x2: '10.5', y2: '6.6',
          stroke: spec.bg, 'stroke-width': '1.2'
        }));
        break;
      case 'diamond':
        svg.append(makeSvgEl('polygon', { points: '8,2.6 13.4,8 8,13.4 2.6,8', fill: spec.fg }));
        svg.append(makeSvgEl('circle', { cx: '8', cy: '8', r: '1.8', fill: spec.bg }));
        break;
      case 'bolt':
        svg.append(makeSvgEl('polygon', { points: '9,2.4 4.2,8.8 7.8,8.8 7,13.6 11.8,7.2 8.2,7.2', fill: spec.fg }));
        break;
      case 'bot':
        svg.append(makeSvgEl('rect', { x: '3.6', y: '4.5', width: '8.8', height: '7', rx: '2.2', fill: spec.fg }));
        svg.append(makeSvgEl('circle', { cx: '6.3', cy: '8', r: '1.1', fill: spec.bg }));
        svg.append(makeSvgEl('circle', { cx: '9.7', cy: '8', r: '1.1', fill: spec.bg }));
        break;
      case 'ring':
        svg.append(makeSvgEl('circle', { cx: '8', cy: '8', r: '4.4', fill: 'none', stroke: spec.fg, 'stroke-width': '2.2' }));
        svg.append(makeSvgEl('circle', { cx: '8', cy: '8', r: '1.4', fill: spec.fg }));
        break;
      case 'spark':
        svg.append(makeSvgEl('path', { d: 'M8 2.4L9.5 6.5L13.6 8L9.5 9.5L8 13.6L6.5 9.5L2.4 8L6.5 6.5Z', fill: spec.fg }));
        break;
      case 'rocket':
        svg.append(makeSvgEl('path', { d: 'M8 2.5C10.5 4.2 11.2 7.5 10.2 10.6L8 12.6L5.8 10.6C4.8 7.5 5.5 4.2 8 2.5Z', fill: spec.fg }));
        svg.append(makeSvgEl('circle', { cx: '8', cy: '7', r: '1.3', fill: spec.bg }));
        break;
      case 'bag':
        svg.append(makeSvgEl('rect', { x: '4', y: '5.5', width: '8', height: '7.5', rx: '2', fill: spec.fg }));
        svg.append(makeSvgEl('path', { d: 'M6 5.5V4.4a2 2 0 0 1 4 0v1.1', fill: 'none', stroke: spec.fg, 'stroke-width': '1.4' }));
        break;
      case 'moon':
        svg.append(makeSvgEl('path', { d: 'M9.8 3.2a4.9 4.9 0 1 0 3.2 8.7A4.2 4.2 0 0 1 9.8 3.2Z', fill: spec.fg }));
        break;
      case 'leaf':
        svg.append(makeSvgEl('path', { d: 'M12.2 3.8C7.2 3.8 4.2 6.8 4.2 11.8c5 0 8-3 8-8Z', fill: spec.fg }));
        break;
      case 'flame':
        svg.append(makeSvgEl('path', { d: 'M8.4 2.4c1.8 2 3.4 4.1 3.4 6.4a3.8 3.8 0 1 1-7.6 0c0-1.6.9-3.1 2-4.3.2 1.2.9 2 1.8 2.2-.2-1.5.1-2.9.4-4.3Z', fill: spec.fg }));
        break;
      default:
        svg.append(makeSvgEl('circle', { cx: '8', cy: '8', r: '4.6', fill: spec.fg }));
        break;
    }
    return svg;
  }

  function makeLaunchpadBadgeNode(launchpad, launchpadIcon) {
    const cleanLp = launchpad ? normalizeLaunchpadSlug(launchpad) : '';
    const cleanIcon = sanitizeUrl(launchpadIcon || '');
    const spec = cleanLp ? LAUNCHPAD_BADGE_SPECS[cleanLp] : null;
    if (!cleanIcon && !spec) return null;
    const badge = document.createElement('span');
    badge.className = 'xxbb-sb-lp-badge';
    if (cleanLp) badge.dataset.launchpad = cleanLp;
    const regEntry = cleanLp ? lookupFactoryRegistry(cleanLp) : null;
    const title = spec?.label || regEntry?.name || cleanLp;
    if (title) badge.title = title;
    if (cleanIcon) {
      const img = document.createElement('img');
      img.src = cleanIcon;
      img.alt = title || '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        img.remove();
        const svg = cleanLp ? makeLaunchpadBadgeSvg(cleanLp) : null;
        if (svg) badge.append(svg);
        else badge.remove();
      };
      badge.append(img);
    } else {
      const svg = makeLaunchpadBadgeSvg(cleanLp);
      if (!svg) return null;
      badge.append(svg);
    }
    return badge;
  }

  function syncTokenAvatarBox(avBox, item, titleEl = null) {
    if (!avBox || !item) return avBox;
    const safeUrl = sanitizeUrl(item.avatar || '');
    const safeFallbackUrl = sanitizeUrl(item.fallbackAvatar || '');
    const tokSplit = splitLeadingTokenEmoji(item.title || '');
    const fallbackGlyph = tokSplit.emoji || Array.from(item.title || '·')[0] || '·';
    const nextAvKey = safeUrl + '|' + safeFallbackUrl + '|' + fallbackGlyph;
    let inner = avBox.querySelector?.('.xxbb-sb-tok-av-inner');
    if (!inner || avBox.dataset.avKey !== nextAvKey) {
      avBox.dataset.avKey = nextAvKey;
      delete avBox.dataset.avFailed;
      const freshInner = makeAvatarBox('xxbb-sb-tok-av-inner', safeUrl, item.title, () => {
        avBox.dataset.avFailed = 'true';
        if (titleEl && tokSplit.emoji && tokSplit.rest) {
          titleEl.textContent = tokSplit.rest;
          titleEl.title = tokSplit.full;
        }
      }, safeFallbackUrl);
      if (inner) {
        if (typeof inner.replaceWith === 'function') inner.replaceWith(freshInner);
        else { avBox.insertBefore?.(freshInner, inner); inner.remove?.(); }
      } else {
        avBox.prepend(freshInner);
      }
      inner = freshInner;
    }

    const lp = item.launchpad || '';
    const lpIcon = item.launchpadIcon || '';
    const nextLpKey = lp + '|' + lpIcon;
    if (avBox.dataset.lpKey !== nextLpKey) {
      avBox.dataset.lpKey = nextLpKey;
      const oldBadge = avBox.querySelector?.('.xxbb-sb-lp-badge');
      if (oldBadge) oldBadge.remove();
      const nextBadge = makeLaunchpadBadgeNode(lp, lpIcon);
      if (nextBadge) avBox.append(nextBadge);
    }
    return avBox;
  }

  function makeTokenAvatarBox(item, titleEl = null) {
    const av = document.createElement('span');
    av.className = 'xxbb-sb-tok-av';
    return syncTokenAvatarBox(av, item, titleEl);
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

  function lookupTrackedWallet(addr) {
    const a = String(addr || '').trim();
    if (!a) return null;
    try {
      return readBasedbotTrackedWallets().walletMap.get(/^0x/i.test(a) ? a.toLowerCase() : a) || null;
    } catch {
      return null;
    }
  }

  function resolveWalletAvatarSpec(item) {
    const known = lookupTrackedWallet(item?.walletAddress);
    const url = sanitizeWalletImageUrl(item?.walletAvatar || '') || sanitizeWalletImageUrl(known?.avatar || '');
    const emoji = cleanWalletEmoji(item?.walletEmoji || '') || cleanWalletEmoji(known?.emoji || '');
    const seed = String(item?.walletAddress || item?.makerHref || item?.maker || '').trim();
    return { url, emoji, seed };
  }

  function fillWalletAvatarBox(box, url, seed = '', emoji = '') {
    if (!box) return box;
    box.replaceChildren();
    delete box.dataset.empty;
    delete box.dataset.default;
    delete box.dataset.emoji;
    const attachDefault = () => {
      delete box.dataset.empty;
      delete box.dataset.emoji;
      box.dataset.default = 'true';
      box.replaceChildren(makeBasedbotDefaultWalletSvg(seed));
    };
    const attachEmoji = () => {
      delete box.dataset.default;
      box.dataset.emoji = 'true';
      const em = document.createElement('span');
      em.className = 'xxbb-sb-av-emoji';
      em.setAttribute('aria-hidden', 'true');
      em.textContent = emoji;
      box.replaceChildren(em);
    };
    const cleanEmoji = cleanWalletEmoji(emoji);
    const safeUrl = sanitizeUrl(url);
    if (safeUrl) {
      const img = document.createElement('img');
      img.src = safeUrl;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        img.remove();
        if (cleanEmoji) {
          attachEmoji();
          const sibB = box.parentElement?.querySelector?.('.xxbb-sb-wallet-btn b');
          if (sibB) sibB.textContent = stripLeadingWalletEmoji(sibB.textContent, cleanEmoji, shortAddr(seed));
        } else {
          attachDefault();
        }
      };
      box.append(img);
    } else if (cleanEmoji) {
      attachEmoji();
    } else {
      attachDefault();
    }
    return box;
  }

  function makeWalletAvatarBox(url, seed = '', emoji = '') {
    const box = document.createElement('span');
    box.className = 'xxbb-sb-av-wallet';
    return fillWalletAvatarBox(box, url, seed, emoji);
  }

  function syncTrackWalletAvatar(card, item) {
    const avW = card?.querySelector?.('.xxbb-sb-av-wallet');
    const spec = resolveWalletAvatarSpec(item);
    if (avW) {
      const nextKey = spec.url + '|' + spec.emoji + '|' + spec.seed;
      if (avW.dataset.avKey !== nextKey) {
        avW.dataset.avKey = nextKey;
        fillWalletAvatarBox(avW, spec.url, spec.seed, spec.emoji);
      }
    }
    return spec;
  }

  function syncTrackWalletControls(card, item, zh) {
    if (!card) return;
    const curItem = item || card._xxItem;
    const avSpec = syncTrackWalletAvatar(card, curItem);
    const wHref = resolveBasedbotWalletHref(curItem);
    const wTitle = wHref ? (zh ? '查看钱包主页: ' : 'Wallet profile: ') + (curItem?.walletAddress || wHref) : '';
    const wBtn = card.querySelector?.('.xxbb-sb-wallet-btn');
    if (wBtn) {
      wBtn.disabled = !wHref;
      wBtn.title = wTitle;
      const wb = wBtn.querySelector?.('b');
      const rawMaker = curItem?.maker || 'Wallet';
      const nextMaker = avSpec.emoji && !avSpec.url
        ? stripLeadingWalletEmoji(rawMaker, avSpec.emoji, shortAddr(curItem?.walletAddress))
        : rawMaker;
      if (wb && wb.textContent !== nextMaker) wb.textContent = nextMaker;
    }
    const avW = card.querySelector?.('.xxbb-sb-av-wallet');
    if (avW) {
      avW.dataset.clickable = wHref ? 'true' : 'false';
      avW.title = wTitle;
      if (wHref) avW.setAttribute('role', 'link');
      else avW.removeAttribute('role');
    }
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
    const colsById = new Map(getCols().map(c => [c.id, c]));
    const scrollSnap = {};
    const snapNow = Date.now();
    for (const [cid, view] of colViews.entries()) {
      if (!view) continue;
      if (view.list) syncCurrentMarkers(view.list, lowerPath);
      const liveTop = Number(view.list?.scrollTop) || 0;
      if (liveTop > 0) view.savedScrollTop = liveTop;
      const top = Number(view.savedScrollTop) || 0;
      if (top > 0 || view.pressedRowKey) {
        const col = colsById.get(cid);
        scrollSnap[cid] = {
          feed: col ? feedKeyForCol(col) : '',
          scrollTop: top,
          anchorKey: view.pressedRowKey || '',
          anchorOffset: view.pressedRowVisualTop ?? null,
          ts: snapNow
        };
      }
    }
    try {
      if (typeof sessionStorage !== 'undefined' && typeof sessionStorage.setItem === 'function') {
        if (Object.keys(scrollSnap).length) {
          sessionStorage.setItem(SB_SCROLL_SESSION_KEY, JSON.stringify(scrollSnap));
        } else {
          sessionStorage.removeItem?.(SB_SCROLL_SESSION_KEY);
        }
      }
    } catch {}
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
        const isPages = Boolean('asPath' in nextRouter || 'pathname' in nextRouter || 'query' in nextRouter || 'events' in nextRouter);
        try {
          if (isPages) nextRouter.push(targetPath, undefined, { scroll: false });
          else nextRouter.push(targetPath, { scroll: false });
        } catch {
          nextRouter.push(targetPath);
        }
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
  function resolveColIdForRow(row) {
    const aside = row?.closest?.('aside[data-xxbb-sb]');
    return aside?.dataset?.colId || aside?.getAttribute?.('data-col-id') || '';
  }

  function lockTrackRowPressState(card, itemOverride = null, forceAnchor = true) {
    const cid = resolveColIdForRow(card);
    const encView = cid ? colViews.get(cid) : null;
    if (!encView) return;
    const now = Date.now();
    const liveTop = Number(encView.list?.scrollTop) || 0;
    if (liveTop > 0) encView.savedScrollTop = liveTop;
    const isFreshSameCard = encView.pressedRowNode === card && (now - (encView.pressedRowAt || 0) < 1500);
    if (forceAnchor || !isFreshSameCard) {
      encView.pressedRowNode = card;
      encView.pressedRowAt = now;
      encView.pressedRowKey = card?.dataset?.xxbbSbItemId || getStreamItemKey(itemOverride || card?._xxItem) || '';
      encView.pressedRowVisualTop = measureRowVisualOffset(encView.list, card);
    }
    encView.lastTrackClickAt = now;
    encView.lastUserInteractAt = now;
    const encCol = cid ? (getCols().find(c => c.id === cid) || null) : null;
    if (encCol && cleanColChainFilter(encCol.chainFilter) === 'auto' && feedKeyForCol(encCol) === 'track') {
      encView.stickyAutoTrackChain = encView.renderedDataChain || resolveColEffectiveChain(encCol);
    }
  }

  function makeFavActSvg(kind) {
    const create = tag => (typeof document?.createElementNS === 'function' ? document.createElementNS(SVG_NS, tag) : document.createElement(tag));
    const svg = create('svg');
    svg.setAttribute('width', '12');
    svg.setAttribute('height', '12');
    svg.setAttribute('viewBox', '0 0 12 12');
    svg.setAttribute('aria-hidden', 'true');
    if (kind === 'pin') {
      svg.setAttribute('fill', 'none');
      for (const d of ['M2.5 2.2h7', 'M6 4.2v5.8', 'M3.5 6.7 6 4.2l2.5 2.5']) {
        const p = create('path');
        p.setAttribute('d', d);
        p.setAttribute('stroke', 'currentColor');
        p.setAttribute('stroke-width', '1.3');
        p.setAttribute('stroke-linecap', 'round');
        p.setAttribute('stroke-linejoin', 'round');
        svg.append(p);
      }
    } else if (kind === 'note') {
      svg.setAttribute('fill', 'none');
      for (const d of ['M8.6 1.8l1.6 1.6-6.2 6.2-2.1.5.5-2.1 6.2-6.2z', 'M7.4 3l1.6 1.6']) {
        const p = create('path');
        p.setAttribute('d', d);
        p.setAttribute('stroke', 'currentColor');
        p.setAttribute('stroke-width', '1.25');
        p.setAttribute('stroke-linecap', 'round');
        p.setAttribute('stroke-linejoin', 'round');
        svg.append(p);
      }
    } else {
      svg.setAttribute('fill', 'currentColor');
      const p = create('path');
      p.setAttribute('d', 'M6 1.5l1.38 2.8 3.09.45-2.24 2.18.53 3.08L6 8.56 3.24 10.01l.53-3.08L1.53 4.75l3.09-.45L6 1.5z');
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-width', '0.9');
      p.setAttribute('stroke-linejoin', 'round');
      svg.append(p);
    }
    return svg;
  }

  function resolveFavNoteFallbackChain(row, colIdOrChain = '') {
    const raw = String(colIdOrChain || '').trim();
    if (raw) {
      const col = getCols().find(c => c.id === raw);
      if (col) return resolveColEffectiveChain(col);
      const norm = normalizeBasedbotChainKey(raw);
      if (norm && norm !== 'all') return norm;
    }
    const colId = resolveColIdForRow(row);
    if (colId) {
      const col = getCols().find(c => c.id === colId);
      if (col) return resolveColEffectiveChain(col);
    }
    return normalizeBasedbotChainKey(activeChain || 'solana') || 'solana';
  }

  function getFavNoteKey(item, fallbackChain = '') {
    return getFavOrderKey(item, fallbackChain);
  }

  function getFavNoteForItem(item, fallbackChain = '') {
    const key = getFavNoteKey(item, fallbackChain);
    if (!key) return '';
    const rawMap = currentOpts?.favNotes;
    if (!rawMap || typeof rawMap !== 'object') return '';
    const cleaned = globalThis.xxBasedbotPrefs?.cleanFavNotes ? globalThis.xxBasedbotPrefs.cleanFavNotes(rawMap) : rawMap;
    return typeof cleaned[key] === 'string' ? cleaned[key] : '';
  }

  function closeFavNoteEditor(row, item, zh, isFav = true, fallbackChain = '') {
    if (!row) return;
    if (row.dataset) delete row.dataset.favNoteEditing;
    row.removeAttribute?.('data-fav-note-editing');
    const pView = row.parentElement?._xxView;
    if (pView) pView.editingFavNoteKey = '';
    const editor = row.querySelector?.('[data-fav-note-editor="true"]');
    if (editor) editor.remove();
    syncFavRowNote(row, item, zh, isFav, fallbackChain);
  }

  function saveFavTokenNote(item, noteText, colIdOrChain = '') {
    const fallbackChain = resolveFavNoteFallbackChain(null, colIdOrChain);
    const key = getFavNoteKey(item, fallbackChain);
    if (!key) return false;
    const rawClean = globalThis.xxBasedbotPrefs?.cleanFavNotes
      ? (globalThis.xxBasedbotPrefs.cleanFavNotes({ [key]: noteText })[key] || '')
      : String(noteText ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120);
    const prevMap = (currentOpts?.favNotes && typeof currentOpts.favNotes === 'object') ? { ...currentOpts.favNotes } : {};
    if (rawClean) prevMap[key] = rawClean;
    else delete prevMap[key];
    currentOpts = { ...(currentOpts || {}), favNotes: prevMap };
    globalThis.xxBasedbotPrefs?.setFavNote?.(key, rawClean);
    const cols = getCols();
    for (const c of cols) {
      if (feedBaseKey(feedKeyForCol(c)) !== 'fav') continue;
      const v = colViews.get(c.id);
      if (v && !c.collapsed) paintColumnView(v, c, cols.length);
    }
    return true;
  }

  function syncFavRowNote(row, item, zh, isFav = false, fallbackChain = '') {
    if (!row || typeof row.querySelector !== 'function') return;
    const fbChain = resolveFavNoteFallbackChain(row, fallbackChain);
    const isFavToken = Boolean(isFav) && row.dataset?.xxbbSbKind === 'token';
    if (!isFavToken) {
      const staleLine = row.querySelector('[data-fav-note-line="true"]');
      if (staleLine) staleLine.remove();
      const staleEd = row.querySelector('[data-fav-note-editor="true"]');
      if (staleEd) staleEd.remove();
      if (row.dataset) {
        delete row.dataset.favHasNote;
        delete row.dataset.favNoteEditing;
      }
      row.removeAttribute?.('data-fav-has-note');
      row.removeAttribute?.('data-fav-note-editing');
      return;
    }

    const noteText = getFavNoteForItem(item, fbChain);
    const noteBtn = row.querySelector('[data-fav-act="note"]');
    if (noteBtn) {
      noteBtn.dataset.hasNote = String(Boolean(noteText));
      noteBtn.setAttribute('data-has-note', String(Boolean(noteText)));
      const noteLbl = noteText ? (zh ? '编辑备注' : 'Edit note') : (zh ? '添加备注' : 'Add note');
      noteBtn.title = noteLbl;
      noteBtn.setAttribute('title', noteLbl);
      noteBtn.setAttribute('aria-label', noteLbl);
    }

    if (row.dataset?.favNoteEditing === 'true' && row.querySelector('[data-fav-note-editor="true"]')) {
      if (noteText) {
        row.dataset.favHasNote = 'true';
        row.setAttribute('data-fav-has-note', 'true');
      } else {
        delete row.dataset.favHasNote;
        row.removeAttribute?.('data-fav-has-note');
      }
      return;
    }
    const orphanEd = row.querySelector('[data-fav-note-editor="true"]');
    if (orphanEd) orphanEd.remove();
    if (row.dataset) delete row.dataset.favNoteEditing;
    row.removeAttribute?.('data-fav-note-editing');

    const existingLine = row.querySelector('[data-fav-note-line="true"]');
    if (!noteText) {
      if (existingLine) existingLine.remove();
      if (row.dataset) delete row.dataset.favHasNote;
      row.removeAttribute?.('data-fav-has-note');
      return;
    }

    row.dataset.favHasNote = 'true';
    row.setAttribute('data-fav-has-note', 'true');
    let line = existingLine;
    let span = line?.querySelector?.('[data-fav-note-text="true"]') || null;
    if (!line) {
      line = document.createElement('div');
      line.className = 'xxbb-sb-fav-note-line';
      line.dataset.favNoteLine = 'true';
      line.setAttribute('data-fav-note-line', 'true');
      span = document.createElement('span');
      span.className = 'xxbb-sb-fav-note-text';
      span.dataset.favNoteText = 'true';
      span.setAttribute('data-fav-note-text', 'true');
      line.append(span);
      row.append(line);
    } else if (!span) {
      span = document.createElement('span');
      span.className = 'xxbb-sb-fav-note-text';
      span.dataset.favNoteText = 'true';
      span.setAttribute('data-fav-note-text', 'true');
      line.textContent = '';
      line.append(span);
    }
    if (span.textContent !== noteText) span.textContent = noteText;
    if (line.title !== noteText) line.title = noteText;
    line.setAttribute('title', noteText);
  }

  function openFavNoteEditor(row, item, colId = '') {
    if (!row || row.dataset?.xxbbSbKind !== 'token') return;
    const zh = currentLang !== 'en';
    const fbChain = resolveFavNoteFallbackChain(row, colId);
    const key = getFavNoteKey(item, fbChain);
    const existingEd = row.querySelector?.('[data-fav-note-editor="true"]');
    if (existingEd) {
      row.dataset.favNoteEditing = 'true';
      row.setAttribute('data-fav-note-editing', 'true');
      const inp = existingEd.querySelector?.('[data-fav-note-input="true"]');
      inp?.focus?.();
      return;
    }
    const existingLine = row.querySelector?.('[data-fav-note-line="true"]');
    if (existingLine) existingLine.remove();

    row.dataset.favNoteEditing = 'true';
    row.setAttribute('data-fav-note-editing', 'true');
    const pView = row.parentElement?._xxView;
    if (pView) pView.editingFavNoteKey = key;

    const editor = document.createElement('div');
    editor.className = 'xxbb-sb-fav-note-editor';
    editor.dataset.favNoteEditor = 'true';
    editor.setAttribute('data-fav-note-editor', 'true');

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'xxbb-sb-fav-note-input';
    input.dataset.favNoteInput = 'true';
    input.setAttribute('data-fav-note-input', 'true');
    input.maxLength = 120;
    input.placeholder = zh ? '添加备注…' : 'Add note…';
    input.value = getFavNoteForItem(item, fbChain);
    input.setAttribute('aria-label', zh ? '代币备注' : 'Token note');

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'xxbb-sb-fav-note-btn xxbb-sb-fav-note-btn-save';
    saveBtn.dataset.favNoteSave = 'true';
    saveBtn.setAttribute('data-fav-note-save', 'true');
    saveBtn.textContent = zh ? '保存' : 'Save';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'xxbb-sb-fav-note-btn xxbb-sb-fav-note-btn-cancel';
    cancelBtn.dataset.favNoteCancel = 'true';
    cancelBtn.setAttribute('data-fav-note-cancel', 'true');
    cancelBtn.textContent = zh ? '取消' : 'Cancel';

    const stopOnly = e => {
      e?.stopPropagation?.();
    };
    const commitSave = e => {
      e?.preventDefault?.();
      e?.stopImmediatePropagation?.();
      e?.stopPropagation?.();
      const liveItem = row._xxItem || item;
      const liveColId = resolveColIdForRow(row) || colId;
      if (row.dataset) delete row.dataset.favNoteEditing;
      row.removeAttribute?.('data-fav-note-editing');
      if (pView) pView.editingFavNoteKey = '';
      editor.remove();
      saveFavTokenNote(liveItem, input.value, liveColId);
      syncFavRowNote(row, liveItem, currentLang !== 'en', true, resolveFavNoteFallbackChain(row, liveColId));
    };
    const cancelEdit = e => {
      e?.preventDefault?.();
      e?.stopImmediatePropagation?.();
      e?.stopPropagation?.();
      const liveItem = row._xxItem || item;
      closeFavNoteEditor(row, liveItem, currentLang !== 'en', true, resolveFavNoteFallbackChain(row, colId));
    };

    editor.addEventListener('pointerdown', stopOnly);
    editor.addEventListener('mousedown', stopOnly);
    editor.addEventListener('click', e => {
      e?.preventDefault?.();
      e?.stopPropagation?.();
    });
    input.addEventListener('pointerdown', stopOnly);
    input.addEventListener('click', e => {
      e?.stopPropagation?.();
    });
    input.addEventListener('keydown', e => {
      e?.stopPropagation?.();
      if (e.key === 'Enter') commitSave(e);
      else if (e.key === 'Escape') cancelEdit(e);
    });
    saveBtn.addEventListener('pointerdown', e => {
      e?.preventDefault?.();
      e?.stopPropagation?.();
    });
    saveBtn.addEventListener('click', commitSave);
    cancelBtn.addEventListener('pointerdown', e => {
      e?.preventDefault?.();
      e?.stopPropagation?.();
    });
    cancelBtn.addEventListener('click', cancelEdit);

    editor.append(input, saveBtn, cancelBtn);
    row.append(editor);
    input.focus?.();
    input.select?.();
  }

  function syncFavActionButtons(row, item, zh, isFav = false, isAtTop = false) {
    if (!row) return;
    if (item) row._xxItem = item;
    let acts = row.querySelector?.('[data-fav-actions="true"]') || null;
    if (!isFav) {
      if (acts) acts.remove();
      return;
    }
    if (!acts) {
      acts = document.createElement('span');
      acts.className = 'xxbb-sb-fav-acts';
      acts.setAttribute('data-fav-actions', 'true');
      acts.dataset.favActions = 'true';

      const makeBtn = (actType, clsName, handler) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'xxbb-sb-fav-act ' + clsName;
        btn.setAttribute('data-fav-act', actType);
        btn.dataset.favAct = actType;
        btn.append(makeFavActSvg(actType));
        btn.addEventListener('pointerdown', e => {
          e.stopPropagation();
        });
        btn.addEventListener('click', e => {
          e.preventDefault();
          e.stopImmediatePropagation?.();
          e.stopPropagation();
          handler(row._xxItem || item, resolveColIdForRow(row));
        });
        return btn;
      };

      const noteBtn = makeBtn('note', 'xxbb-sb-fav-note', (liveItem, colId) => openFavNoteEditor(row, liveItem, colId));
      const pinBtn = makeBtn('pin', 'xxbb-sb-fav-pin', pinFavItemToTop);
      const unfavBtn = makeBtn('unfav', 'xxbb-sb-fav-unfav', unfavoriteFavItem);
      acts.append(noteBtn, pinBtn, unfavBtn);
      row.append(acts);
    }

    const noteBtn = acts.querySelector?.('[data-fav-act="note"]');
    if (noteBtn) {
      const hasNote = Boolean(getFavNoteForItem(row._xxItem || item, resolveFavNoteFallbackChain(row)));
      noteBtn.dataset.hasNote = String(hasNote);
      noteBtn.setAttribute('data-has-note', String(hasNote));
      const noteTitle = hasNote ? (zh ? '编辑备注' : 'Edit note') : (zh ? '添加备注' : 'Add note');
      noteBtn.title = noteTitle;
      noteBtn.setAttribute('title', noteTitle);
      noteBtn.setAttribute('aria-label', noteTitle);
    }

    const pinBtn = acts.querySelector?.('[data-fav-act="pin"]');
    if (pinBtn) {
      const topFlag = Boolean(isAtTop);
      pinBtn.dataset.pinnedTop = String(topFlag);
      pinBtn.setAttribute('data-pinned-top', String(topFlag));
      const pinTitle = topFlag ? (zh ? '已置顶' : 'At top') : (zh ? '置顶' : 'Pin to top');
      pinBtn.title = pinTitle;
      pinBtn.setAttribute('aria-label', pinTitle);
    }
    const unfavBtn = acts.querySelector?.('[data-fav-act="unfav"]');
    if (unfavBtn) {
      const unfavTitle = zh ? '取消收藏' : 'Unfavorite';
      unfavBtn.title = unfavTitle;
      unfavBtn.setAttribute('aria-label', unfavTitle);
    }
  }

  function pinFavItemToTop(item, colId = '') {
    const cols = getCols();
    const targetCol = (colId ? cols.find(c => c.id === colId) : null)
      || cols.find(c => !c.collapsed && feedBaseKey(feedKeyForCol(c)) === 'fav')
      || cols.find(c => feedBaseKey(feedKeyForCol(c)) === 'fav')
      || null;
    const fbChain = targetCol ? resolveColEffectiveChain(targetCol) : activeChain;
    const targetView = targetCol ? colViews.get(targetCol.id) : null;
    const visibleItems = (Array.isArray(targetView?.lastDisplayItems) && targetView.lastDisplayItems.length)
      ? targetView.lastDisplayItems
      : (getColDisplayCache(targetCol || { active: 'fav', chainFilter: 'auto' }) || getCache('all', 'fav') || []);
    const prevOrder = Array.isArray(currentOpts?.favOrder) ? currentOpts.favOrder : [];
    const nextOrder = buildPinnedTopFavOrder(prevOrder, visibleItems, item, fbChain);
    if (!nextOrder.length) return false;

    currentOpts = { ...(currentOpts || {}), favOrder: nextOrder };
    globalThis.xxBasedbotPrefs?.setFavOrder?.(nextOrder);

    if (targetCol && normalizeTokSortSpec(targetCol.tokSort).dir !== 'none') {
      mutateCol(targetCol.id, c => {
        const prevSort = normalizeTokSortSpec(c.tokSort);
        c.tokSort = { period: prevSort.period, dir: 'none' };
      });
    }

    const updatedCols = getCols();
    for (const c of updatedCols) {
      if (c.collapsed || feedBaseKey(feedKeyForCol(c)) !== 'fav') continue;
      const v = colViews.get(c.id);
      if (!v) continue;
      const savedTop = v.list ? (Number(v.list.scrollTop) || 0) : 0;
      v.pressedRowNode = null;
      v.pressedRowAt = 0;
      v.preserveExactScrollUntil = Date.now() + 250;
      paintColumnView(v, c, updatedCols.length);
      if (v.list && savedTop > 0) v.list.scrollTop = savedTop;
    }
    return true;
  }

  function unfavoriteFavItem(item, colId = '') {
    const cols = getCols();
    const targetCol = (colId ? cols.find(c => c.id === colId) : null)
      || cols.find(c => !c.collapsed && feedBaseKey(feedKeyForCol(c)) === 'fav')
      || null;
    const fbChain = targetCol ? resolveColEffectiveChain(targetCol) : activeChain;
    const targetKey = getFavOrderKey(item, fbChain);
    if (!targetKey) return false;

    const zh = isZh();
    setFavTombstone(targetKey, fbChain);
    lastConfirmedFavMutationAt = Date.now();
    lastOwnUnfavAt = lastConfirmedFavMutationAt;

    const matchesTarget = it => {
      if (!it || typeof it !== 'object') return false;
      const k = getFavOrderKey(it, fbChain);
      if (k && k === targetKey) return true;
      const idStr = String(it.id || '').toLowerCase();
      return Boolean(idStr && idStr === targetKey.toLowerCase());
    };

    const preservedScrolls = [];
    for (const c of cols) {
      if (c.collapsed || feedBaseKey(feedKeyForCol(c)) !== 'fav') continue;
      const v = colViews.get(c.id);
      if (!v) continue;
      const top = v.list ? (Number(v.list.scrollTop) || 0) : 0;
      v.pressedRowNode = null;
      v.pressedRowAt = 0;
      v.preserveExactScrollUntil = Date.now() + 250;
      preservedScrolls.push([v, top]);
    }

    const emptyMsg = zh ? '暂无自选代币（可在页面收藏按钮添加）' : 'Watchlist is empty';
    let hasRemainingFav = false;
    for (const [ck, arr] of [...memCache.entries()]) {
      if (!Array.isArray(arr)) continue;
      if (ck === 'fav' || ck.endsWith(':fav')) {
        const chainPart = ck === 'fav' ? 'all' : (ck.slice(0, -4) || 'all');
        const filtered = arr.filter(it => !matchesTarget(it));
        if (filtered.length) {
          hasRemainingFav = true;
          saveCache(chainPart, 'fav', filtered, { immediate: false });
          feedEmptyMsg.delete(scopeIdFor(chainPart, 'fav'));
        } else {
          clearCache(chainPart, 'fav');
          feedEmptyMsg.set(scopeIdFor(chainPart, 'fav'), emptyMsg);
        }
      }
    }
    if (!hasRemainingFav) {
      clearCache('all', 'fav');
      feedEmptyMsg.set(scopeIdFor('all', 'fav'), emptyMsg);
      if (fbChain && fbChain !== 'all') {
        clearCache(fbChain, 'fav');
        feedEmptyMsg.set(scopeIdFor(fbChain, 'fav'), emptyMsg);
      }
    }

    const prevOrder = Array.isArray(currentOpts?.favOrder) ? currentOpts.favOrder : [];
    const nextOrder = prevOrder.map(normalizeFavOrderKeyStr).filter(k => k && k !== targetKey);
    if (nextOrder.length !== prevOrder.length) {
      currentOpts = { ...(currentOpts || {}), favOrder: nextOrder };
      globalThis.xxBasedbotPrefs?.setFavOrder?.(nextOrder);
    }

    // Native BasedBot localStorage('axiom_watchlist') sync + StorageEvent + non-navigating unstar button
    if (typeof localStorage !== 'undefined') {
      try {
        const oldVal = localStorage.getItem('axiom_watchlist');
        let arr = [];
        try { arr = JSON.parse(oldVal || '[]'); } catch { arr = []; }
        if (!Array.isArray(arr)) arr = [];
        const nextArr = arr.filter(entry => {
          const ch = normalizeBasedbotChainKey(entry?.chain);
          const addr = String(entry?.address || '').trim();
          if (!ch || !addr) return true;
          const normA = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
          return (ch + ':' + normA) !== targetKey;
        });
        const newVal = JSON.stringify(nextArr);
        localStorage.setItem('axiom_watchlist', newVal);
        lastConfirmedFavMutationAt = Date.now();
        lastNativeFavCount = nextArr.length;
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
          let ev = null;
          try {
            if (typeof StorageEvent === 'function') {
              ev = new StorageEvent('storage', { key: 'axiom_watchlist', oldValue: oldVal, newValue: newVal, storageArea: localStorage });
            }
          } catch {}
          if (!ev) {
            try {
              if (typeof Event === 'function') {
                ev = Object.assign(new Event('storage'), { key: 'axiom_watchlist', oldValue: oldVal, newValue: newVal, storageArea: localStorage });
              }
            } catch {}
          }
          if (!ev) ev = { type: 'storage', key: 'axiom_watchlist', oldValue: oldVal, newValue: newVal, storageArea: localStorage };
          try { window.dispatchEvent(ev); } catch {}
        }
      } catch {}
    }

    try {
      const subBar = typeof document !== 'undefined' ? document.querySelector?.('#__next > div > div:nth-child(2)') : null;
      if (subBar?.querySelectorAll) {
        for (const a of subBar.querySelectorAll('a[href]') || []) {
          const parsed = parseTokenHref(a.getAttribute?.('href') || a.href || '', fbChain);
          const aKey = parsed.addr && parsed.chain ? (parsed.chain + ':' + (/^0x/i.test(parsed.addr) ? parsed.addr.toLowerCase() : parsed.addr)) : '';
          if (aKey !== targetKey) continue;
          const rowWrap = a.closest?.('[data-token-row], [role="listitem"], li, div') || a.parentElement;
          if (!rowWrap || rowWrap === subBar) continue;
          const btns = rowWrap.querySelectorAll?.('button, [role="button"]') || [];
          let clicked = false;
          for (const b of btns) {
            if (!b || b === a || b.closest?.('a[href]')) continue;
            const hint = [b.getAttribute?.('aria-label'), b.getAttribute?.('title'), b.dataset?.testid, b.textContent].filter(Boolean).join(' ').toLowerCase();
            if (/\b(?:buy|sell|quick|swap|trade)\b|买|卖/.test(hint)) continue;
            if (/(?:unfav|unstar|star|watch|fav|remove|delete|close|收藏|取消|删除|移除|×|✕)/.test(hint) || btns.length === 1) {
              b.click?.();
              clicked = true;
              break;
            }
          }
          if (clicked) break;
        }
      }
    } catch {}

    const latestCols = getCols();
    for (const [v, top] of preservedScrolls) {
      const c = latestCols.find(x => x.id === v.id);
      if (c && !c.collapsed) {
        paintColumnView(v, c, latestCols.length);
        if (v.list && top > 0) v.list.scrollTop = top;
      }
    }
    return true;
  }

  function buildTokenLinkNode(item, zh, newTab, curPath, period = '24h', isFav = false, isAtTop = false) {
    const row = part('a', 'row');
    row._xxItem = item;
    row.setAttribute('data-xxbb-sb-kind', 'token');
    row.dataset.xxbbSbKind = 'token';
    if (isFav) {
      row.setAttribute('data-fav-draggable', 'true');
      row.dataset.favDraggable = 'true';
    }
    const hp = normPath(item.href);
    if (hp) row.dataset.xxbbSbHref = hp;
    if (hp && hp === curPath) row.setAttribute('data-xxbb-sb-current', 'true');
    if (item.href) {
      row.href = item.href;
      if (newTab) { row.target = '_blank'; row.rel = 'noopener noreferrer'; }
      row.addEventListener('click', e => {
        if (e?.target?.closest?.('[data-fav-actions], [data-fav-act], [data-fav-note-editor], [data-fav-note-line]')) {
          e?.preventDefault?.();
          e?.stopImmediatePropagation?.();
          e?.stopPropagation?.();
          return;
        }
        navigateHref(row._xxItem?.href || item.href, e, row._xxItem || item);
      });
    }

    const top = document.createElement('div');
    top.className = 'xxbb-sb-tok-top';
    const title = part('span', 'title');
    const tokSplit = splitLeadingTokenEmoji(item.title || '');
    const hasImg = Boolean(sanitizeUrl(item.avatar || ''));
    const displayTitle = (!hasImg && tokSplit.emoji && tokSplit.rest) ? tokSplit.rest : (item.title || '');
    title.textContent = displayTitle;
    title.title = item.title || '';
    const av = makeTokenAvatarBox(item, title);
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
    fillAmountWithUnit(val, hasInflowValue ? rawValue : '', resolveItemUnitChain(item));
    row.dataset.hasValue = String(hasInflowValue);

    const sub = part('span', 'sub');
    sub.className = 'xxbb-sb-tok-sub';
    const mcEl = document.createElement('span');
    mcEl.className = 'xxbb-sb-tok-mc';
    const priceText = item.price || (Number.isFinite(Number(item.priceNum)) && Number(item.priceNum) > 0 ? formatCompactPriceUsd(Number(item.priceNum)) : '');
    const mcText = item.mc ? ((zh ? '市值: ' : 'MC: ') + item.mc) : (priceText ? (liveAge || '') : (liveAge || '—'));
    mcEl.textContent = mcText;
    mcEl.hidden = !mcText;
    const priceEl = document.createElement('span');
    priceEl.className = 'xxbb-sb-tok-price';
    priceEl.textContent = priceText;
    priceEl.hidden = !priceText;
    sub.append(mcEl, priceEl);

    const pct = part('span', 'pct');
    pct.className = 'xxbb-sb-tok-pct';
    pct.dataset.period = period;
    pct.dataset.pctDown = String(Boolean(dispPct.down));
    pct.dataset.missing = dispPct.missing ? 'true' : 'false';
    if (!hasInflowValue) pct.dataset.solo = 'true';
    pct.textContent = dispPct.missing ? '--' : (dispPct.text || '');

    row.append(av, top, val, sub, pct);
    syncFavActionButtons(row, item, zh, isFav, isAtTop);
    syncFavRowNote(row, item, zh, isFav, '');
    return row;
  }

  function buildMonitorWalletsDom(wallets, _zh, chain = '') {
    const wBox = document.createElement('div');
    wBox.className = 'xxbb-sb-mon-wallets';
    for (const w of wallets.slice(0, 5)) {
      if (!w || typeof w !== 'object') continue;
      const wRow = document.createElement('div');
      wRow.className = 'xxbb-sb-mon-wrow';
      const cleanWav = sanitizeUrl(w.avatar || '');
      const known = (!cleanWav || !w.emoji) ? lookupTrackedWallet(w.address) : null;
      const wEmoji = cleanWalletEmoji(w.emoji || '') || cleanWalletEmoji(known?.emoji || '');
      const makeEmojiChip = () => {
        const em = document.createElement('span');
        em.className = 'xxbb-sb-mon-wemoji';
        em.setAttribute('aria-hidden', 'true');
        em.textContent = wEmoji;
        return em;
      };
      const makeDot = () => {
        const dot = document.createElement('span');
        dot.className = 'xxbb-sb-mon-wdot';
        return dot;
      };
      if (cleanWav) {
        const av = document.createElement('img');
        av.className = 'xxbb-sb-mon-wav';
        av.src = cleanWav;
        av.alt = '';
        av.loading = 'lazy';
        av.referrerPolicy = 'no-referrer';
        av.onerror = () => { if (av.parentElement) av.replaceWith(wEmoji ? makeEmojiChip() : makeDot()); };
        wRow.append(av);
      } else if (wEmoji) {
        wRow.append(makeEmojiChip());
      } else {
        wRow.append(makeDot());
      }
      const nameEl = document.createElement('span');
      nameEl.className = 'xxbb-sb-mon-wname';
      const rawName = w.remark || shortAddr(w.address) || 'Wallet';
      nameEl.textContent = wEmoji && !cleanWav
        ? stripLeadingWalletEmoji(rawName, wEmoji, shortAddr(w.address))
        : rawName;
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
        fillAmountWithUnit(inf, w.inflow, chain);
        wRow.append(inf);
      }
      wBox.append(wRow);
    }
    return wBox;
  }

  function buildItemNode(item, zh, newTab, curPath, period = '24h', itemKeyOverride = '', isFav = false, isAtTop = false) {
    if (item.kind === 'monitor') {
      const wrap = document.createElement('div');
      wrap._xxItem = item;
      wrap.setAttribute('data-xxbb-sb-part', 'row');
      wrap.setAttribute('data-xxbb-sb-kind', 'monitor');
      wrap.dataset.xxbbSbPart = 'row';
      wrap.dataset.xxbbSbKind = 'monitor';
      if (itemKeyOverride) wrap.dataset.xxbbSbItemId = itemKeyOverride;
      const link = buildTokenLinkNode(item, zh, newTab, curPath, period, false);
      wrap.append(link);
      if (Array.isArray(item.wallets) && item.wallets.length) {
        wrap.append(buildMonitorWalletsDom(item.wallets, zh, resolveItemUnitChain(item)));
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
      card.addEventListener('click', e => {
        const targetItem = (card._xxPressedItem && (Date.now() - (card._xxPressedAt || 0) < 1500))
          ? card._xxPressedItem
          : card._xxItem;
        card._xxPressedItem = null;
        card._xxPressedAt = 0;
        lockTrackRowPressState(card, targetItem, false);
        navigateHref(targetItem?.href, e, targetItem);
      });
      const onCardPress = e => {
        if (e && typeof e.button === 'number' && e.button !== 0) return;
        card._xxPressedItem = card._xxItem;
        card._xxPressedAt = Date.now();
        lockTrackRowPressState(card, card._xxItem, true);
        if (e?.type === 'mousedown' && !e?.target?.closest?.('.xxbb-sb-wallet-btn, .xxbb-sb-av-wallet') && (typeof document === 'undefined' || document.activeElement !== card)) {
          try { card.focus?.({ preventScroll: true }); } catch {}
        }
      };
      card.addEventListener('pointerdown', onCardPress);
      card.addEventListener('mousedown', onCardPress);
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          lockTrackRowPressState(card, card._xxItem, true);
          navigateHref(card._xxItem?.href, e, card._xxItem);
        }
      });

      const r1 = document.createElement('div');
      r1.className = 'xxbb-sb-tr-time';
      const tEl = document.createElement('time');
      tEl.textContent = item.time || (zh ? '实时' : 'Live');
      const agoEl = document.createElement('span');
      agoEl.textContent = resolveItemDisplayAge(item);
      r1.append(tEl, agoEl);

      const r2 = document.createElement('div');
      r2.className = 'xxbb-sb-tr-maker';
      const avW = document.createElement('span');
      avW.className = 'xxbb-sb-av-wallet';
      const wBtn = document.createElement('button');
      wBtn.type = 'button';
      wBtn.className = 'xxbb-sb-wallet-btn';
      const wb = document.createElement('b');
      wb.textContent = item.maker || 'Wallet';
      wBtn.append(wb);
      const onWalletPress = e => {
        if (e && typeof e.button === 'number' && e.button !== 0) return;
        wBtn._xxPressedItem = card._xxItem;
        wBtn._xxPressedAt = Date.now();
        lockTrackRowPressState(card, card._xxItem, true);
      };
      const onWalletClick = e => {
        const curItem = (wBtn._xxPressedItem && (Date.now() - (wBtn._xxPressedAt || 0) < 1500))
          ? wBtn._xxPressedItem
          : card._xxItem;
        wBtn._xxPressedItem = null;
        wBtn._xxPressedAt = 0;
        const wHref = resolveBasedbotWalletHref(curItem);
        if (!wHref) return;
        e.stopPropagation();
        lockTrackRowPressState(card, curItem, false);
        navigateHref(wHref, e, curItem);
      };
      wBtn.addEventListener('pointerdown', onWalletPress);
      wBtn.addEventListener('mousedown', onWalletPress);
      wBtn.addEventListener('click', onWalletClick);
      wBtn.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const wHref = resolveBasedbotWalletHref(card._xxItem);
        if (!wHref) return;
        e.stopPropagation();
      });
      avW.addEventListener('pointerdown', onWalletPress);
      avW.addEventListener('mousedown', onWalletPress);
      avW.addEventListener('click', onWalletClick);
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
      fillAmountWithUnit(amt, item.amount || '—', resolveItemUnitChain(item));
      const pill = document.createElement('span');
      pill.className = 'xxbb-sb-tok-pill';
      syncTrackTokenPill(pill, item);
      r3.append(dot, side, amt, pill);
      syncTrack24hBadge(r3, pill, item, currentOpts?.trackToken24h !== false);

      const r4 = document.createElement('div');
      r4.className = 'xxbb-sb-tr-foot';
      r4.textContent = (zh ? '市值: ' : 'MC: ') + (item.mc || '—');

      card.append(r1, r2, r3, r4);
      syncTrackWalletControls(card, item, zh);
      return card;
    }

  function appendHighlightedTweetText(parentEl, rawText) {
    const s = String(rawText || '');
    if (!s) return;
    const tokenRe = /(\$[A-Za-z][A-Za-z0-9_]{0,19}|@[A-Za-z0-9_]{1,30}|https?:\/\/[^\s<>()]+)/g;
    let lastIdx = 0;
    let m;
    while ((m = tokenRe.exec(s)) !== null) {
      if (m.index > lastIdx) {
        const plain = s.slice(lastIdx, m.index);
        parentEl.append(plain);
      }
      const seg = m[0];
      if (seg.startsWith('$')) {
        const sp = document.createElement('span');
        sp.className = 'xxbb-sb-tw-cashtag';
        sp.textContent = seg;
        parentEl.append(sp);
      } else if (seg.startsWith('@')) {
        const sp = document.createElement('span');
        sp.className = 'xxbb-sb-tw-mention';
        sp.textContent = seg;
        parentEl.append(sp);
      } else {
        const safeHref = sanitizeUrl(seg);
        if (safeHref) {
          const lnk = document.createElement('a');
          lnk.className = 'xxbb-sb-tw-inline-url';
          lnk.href = safeHref;
          lnk.target = '_blank';
          lnk.rel = 'noopener noreferrer';
          lnk.textContent = seg.replace(/^https?:\/\//i, '').slice(0, 40) + (seg.length > 48 ? '…' : '');
          lnk.addEventListener('click', e => e.stopPropagation());
          parentEl.append(lnk);
        } else {
          parentEl.append(seg);
        }
      }
      lastIdx = m.index + seg.length;
    }
    if (lastIdx < s.length) {
      const tail = s.slice(lastIdx);
      parentEl.append(tail);
    }
  }

  function makeVerifiedBadgeEl() {
    const badge = document.createElement('span');
    badge.className = 'xxbb-sb-tw-verified';
    badge.title = 'Verified';
    badge.setAttribute('aria-label', 'Verified');
    badge.textContent = '✓';
    return badge;
  }

  function buildNestedTwitterBox(sub, clsName, prefixLabel = '') {
    if (!sub || typeof sub !== 'object') return null;
    const safeUrl = sanitizeUrl(sub.url || '');
    const box = document.createElement(safeUrl ? 'a' : 'div');
    box.className = clsName;
    if (safeUrl) {
      box.href = safeUrl;
      box.target = '_blank';
      box.rel = 'noopener noreferrer';
      box.addEventListener('click', e => e.stopPropagation());
    }
    const qHead = document.createElement('div');
    qHead.className = 'xxbb-sb-tw-quote-head';
    if (prefixLabel) {
      const pre = document.createElement('span');
      pre.className = 'xxbb-sb-tw-reply-lbl';
      pre.textContent = prefixLabel;
      qHead.append(pre);
    }
    const safeAv = sanitizeUrl(sub.avatar || '');
    if (safeAv) {
      const av = document.createElement('img');
      av.className = 'xxbb-sb-tw-quote-av';
      av.src = safeAv;
      av.alt = '';
      av.loading = 'lazy';
      av.referrerPolicy = 'no-referrer';
      av.onerror = () => av.remove();
      qHead.append(av);
    }
    const qAuthor = document.createElement('span');
    qAuthor.className = 'xxbb-sb-tw-quote-author';
    qAuthor.textContent = sub.author || sub.handle || 'X';
    qHead.append(qAuthor);
    if (sub.verified) qHead.append(makeVerifiedBadgeEl());
    if (sub.handle) {
      const qHandle = document.createElement('span');
      qHandle.className = 'xxbb-sb-tw-quote-handle';
      qHandle.textContent = sub.handle;
      qHead.append(qHandle);
    }
    const qAgo = sub.age || (sub.tsMs ? formatAgeFromTimestamp(sub.tsMs) : '');
    if (qAgo) {
      const agoEl = document.createElement('span');
      agoEl.className = 'xxbb-sb-tw-quote-ago';
      agoEl.textContent = qAgo;
      qHead.append(agoEl);
    }
    box.append(qHead);
    if (sub.text) {
      const qTxt = document.createElement('p');
      qTxt.className = 'xxbb-sb-tw-quote-text';
      qTxt.textContent = sub.text;
      box.append(qTxt);
    }
    const qImgs = Array.isArray(sub.images) ? sub.images.map(u => sanitizeUrl(u)).filter(Boolean) : [];
    const qImgUrl = qImgs[0] || sanitizeUrl(sub.videoPoster || '');
    if (qImgUrl) {
      const qImg = document.createElement('img');
      qImg.className = 'xxbb-sb-tw-quote-media';
      qImg.src = qImgUrl;
      qImg.alt = '';
      qImg.loading = 'lazy';
      qImg.referrerPolicy = 'no-referrer';
      qImg.onerror = () => qImg.remove();
      box.append(qImg);
    }
    return box;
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
      if (item.verified) who.append(makeVerifiedBadgeEl());
      if (item.handle) {
        const h = document.createElement('span');
        h.className = 'xxbb-sb-tw-handle';
        h.textContent = item.handle;
        who.append(h);
      }
      head.append(who);
      if (item.action) {
        const actEl = document.createElement('span');
        actEl.className = 'xxbb-sb-tw-act';
        actEl.textContent = item.action;
        head.append(actEl);
      }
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

      let hasNativeTokLinks = false;
      if (item.nativeCardHtml) {
        const nativeWrap = document.createElement('div');
        nativeWrap.className = 'xxbb-sb-tw-native-body';
        if (appendSanitizedHtmlToElement(nativeWrap, item.nativeCardHtml, item.tokens)) {
          card.append(nativeWrap);
          hasNativeTokLinks = Boolean(nativeWrap.querySelector?.('a[href*="/token/"]'));
        }
      }

      if (!item.nativeCardHtml || !card.querySelector?.('.xxbb-sb-tw-native-body')) {
        if (item.replyTo) {
          const replyBox = buildNestedTwitterBox(item.replyTo, 'xxbb-sb-tw-reply', zh ? '回复' : 'Reply');
          if (replyBox) card.append(replyBox);
        }
        if (item.body) {
          const p = document.createElement('p');
          p.className = 'xxbb-sb-tw-body';
          appendHighlightedTweetText(p, item.body);
          card.append(p);
        }
        if (item.translation && item.translation !== item.body) {
          const tr = document.createElement('div');
          tr.className = 'xxbb-sb-tw-trans';
          tr.textContent = item.translation;
          card.append(tr);
        }
        const safeVideoUrl = sanitizeUrl(item.videoUrl || '');
        const safeVideoPoster = sanitizeUrl(item.videoPoster || '');
        if (safeVideoUrl || safeVideoPoster) {
          const vWrap = document.createElement('div');
          vWrap.className = 'xxbb-sb-tw-video-wrap';
          if (safeVideoUrl) {
            const vid = document.createElement('video');
            vid.className = 'xxbb-sb-tw-video';
            vid.src = safeVideoUrl;
            if (safeVideoPoster) vid.poster = safeVideoPoster;
            vid.controls = true;
            vid.playsInline = true;
            vid.preload = 'metadata';
            vid.addEventListener('click', e => e.stopPropagation());
            vWrap.append(vid);
          } else {
            const pImg = document.createElement('img');
            pImg.className = 'xxbb-sb-tw-media';
            pImg.src = safeVideoPoster;
            pImg.alt = '';
            pImg.loading = 'lazy';
            pImg.referrerPolicy = 'no-referrer';
            pImg.onerror = () => vWrap.remove();
            const playBadge = document.createElement('span');
            playBadge.className = 'xxbb-sb-tw-play-badge';
            playBadge.textContent = '▶';
            vWrap.append(pImg, playBadge);
          }
          card.append(vWrap);
        }
        const mediaImgs = (Array.isArray(item.images) && item.images.length ? item.images : (item.mediaUrl ? [item.mediaUrl] : []))
          .map(u => sanitizeUrl(u))
          .filter(Boolean);
        if (mediaImgs.length) {
          const mGrid = document.createElement('div');
          mGrid.className = 'xxbb-sb-tw-media-grid';
          mGrid.dataset.count = String(Math.min(4, mediaImgs.length));
          for (const imgUrl of mediaImgs.slice(0, 4)) {
            const img = document.createElement('img');
            img.className = 'xxbb-sb-tw-media';
            img.src = imgUrl;
            img.alt = '';
            img.loading = 'lazy';
            img.referrerPolicy = 'no-referrer';
            img.onerror = () => img.remove();
            mGrid.append(img);
          }
          card.append(mGrid);
        }
        if (item.linkCard && sanitizeUrl(item.linkCard.url || '')) {
          const lc = item.linkCard;
          const lcEl = document.createElement('a');
          lcEl.className = 'xxbb-sb-tw-linkcard';
          lcEl.href = sanitizeUrl(lc.url);
          lcEl.target = '_blank';
          lcEl.rel = 'noopener noreferrer';
          lcEl.addEventListener('click', e => e.stopPropagation());
          const lcImgUrl = sanitizeUrl(lc.image || '');
          if (lcImgUrl) {
            const lcImg = document.createElement('img');
            lcImg.className = 'xxbb-sb-tw-linkcard-img';
            lcImg.src = lcImgUrl;
            lcImg.alt = '';
            lcImg.loading = 'lazy';
            lcImg.referrerPolicy = 'no-referrer';
            lcImg.onerror = () => lcImg.remove();
            lcEl.append(lcImg);
          }
          const lcMeta = document.createElement('div');
          lcMeta.className = 'xxbb-sb-tw-linkcard-meta';
          if (lc.domain || lc.displayUrl) {
            const dm = document.createElement('span');
            dm.className = 'xxbb-sb-tw-linkcard-domain';
            dm.textContent = lc.domain || lc.displayUrl;
            lcMeta.append(dm);
          }
          if (lc.title) {
            const tt = document.createElement('span');
            tt.className = 'xxbb-sb-tw-linkcard-title';
            tt.textContent = lc.title;
            lcMeta.append(tt);
          }
          if (lc.description) {
            const ds = document.createElement('span');
            ds.className = 'xxbb-sb-tw-linkcard-desc';
            ds.textContent = lc.description;
            lcMeta.append(ds);
          }
          lcEl.append(lcMeta);
          card.append(lcEl);
        }
        if (item.quotedTweet) {
          const qBox = buildNestedTwitterBox(item.quotedTweet, 'xxbb-sb-tw-quote');
          if (qBox) card.append(qBox);
        }
      }

      if (item.tokens?.length && !hasNativeTokLinks) {
        const tokRow = document.createElement('div');
        tokRow.className = 'xxbb-sb-tw-tokens';
        for (const tok of item.tokens) {
          const parsedTok = parseTokenHref(tok.href || '', tok.chain || '');
          const liveMeta = (tok.addr || parsedTok.addr)
            ? getTokenMetaFor({ chain: tok.chain || parsedTok.chain, addr: tok.addr || parsedTok.addr })
            : null;
          const btn = document.createElement('a');
          btn.className = 'xxbb-sb-tw-ca';
          btn.href = tok.href;
          btn.title = tok.symbol || '';
          if (newTab) { btn.target = '_blank'; btn.rel = 'noopener noreferrer'; }
          const safeTokAv = sanitizeUrl(tok.avatar || liveMeta?.avatar || '');
          if (safeTokAv) {
            const img = document.createElement('img');
            img.src = safeTokAv;
            img.alt = '';
            img.loading = 'lazy';
            img.referrerPolicy = 'no-referrer';
            img.onerror = () => img.remove();
            btn.append(img);
          }
          const safeLpAv = sanitizeUrl(tok.launchpadIcon || liveMeta?.launchpadIcon || '');
          if (safeLpAv) {
            const lpImg = document.createElement('img');
            lpImg.className = 'xxbb-sb-tw-ca-lp';
            lpImg.src = safeLpAv;
            lpImg.alt = '';
            lpImg.loading = 'lazy';
            lpImg.referrerPolicy = 'no-referrer';
            lpImg.onerror = () => lpImg.remove();
            btn.append(lpImg);
          }
          const ts = document.createElement('span');
          ts.textContent = (tok.symbol || 'Token') + ' ↗';
          btn.append(ts);
          const tokMc = tok.mc || liveMeta?.mc || '';
          if (tokMc) {
            const mcSp = document.createElement('em');
            mcSp.className = 'xxbb-sb-tw-ca-mc';
            mcSp.textContent = tokMc;
            btn.append(mcSp);
          }
          const tokPct = tok.pct24h || liveMeta?.pct24h || '';
          if (tokPct) {
            const pctSp = document.createElement('em');
            pctSp.className = 'xxbb-sb-tw-ca-pct';
            pctSp.dataset.down = String(Boolean(tok.down || String(tokPct).startsWith('-')));
            pctSp.textContent = tokPct;
            btn.append(pctSp);
          }
          btn.addEventListener('click', e => navigateHref(tok.href, e, tok));
          tokRow.append(btn);
        }
        card.append(tokRow);
      }
      return card;
    }

    return buildTokenLinkNode(item, zh, newTab, curPath, period, Boolean(isFav), Boolean(isAtTop));
  }

  function syncTrackTokenPill(pill, item, prevItem = null) {
    if (!pill || !item) return;
    const rawSym = String(item.symbol || '').trim();
    const symSplit = splitLeadingTokenEmoji(rawSym);
    const safeAv = sanitizeUrl(item.tokenAvatar || '');
    const fullTitle = rawSym || '—';
    pill.title = fullTitle;

    let symEl = pill.querySelector?.('em');
    if (!symEl) {
      symEl = document.createElement('em');
      pill.append(symEl);
    }

    const oldAvT = pill.querySelector?.('.xxbb-sb-av-tok');
    const prevKey = prevItem ? ((prevItem.tokenAvatar || '') + '|' + (prevItem.symbol || '')) : '';
    const nextKey = (item.tokenAvatar || '') + '|' + (item.symbol || '');
    const rebuilt = !oldAvT || prevKey !== nextKey;
    const avFailed = !rebuilt && oldAvT?.dataset?.avFailed === 'true';
    const hasImg = Boolean(safeAv) && !avFailed;
    const displaySym = (!hasImg && symSplit.emoji && symSplit.rest) ? symSplit.rest : fullTitle;
    if (symEl.textContent !== displaySym) symEl.textContent = displaySym;
    symEl.title = fullTitle;

    const hideOnlyEmojiAv = Boolean(!hasImg && symSplit.emoji && !symSplit.rest);
    if (rebuilt) {
      const nextAvT = makeAvatarBox('xxbb-sb-av-tok', safeAv, rawSym, () => {
        if (symSplit.emoji && symSplit.rest) {
          symEl.textContent = symSplit.rest;
          symEl.title = fullTitle;
        } else if (symSplit.emoji && !symSplit.rest) {
          nextAvT.hidden = true;
        }
      });
      nextAvT.hidden = hideOnlyEmojiAv;
      if (oldAvT) {
        if (typeof oldAvT.replaceWith === 'function') oldAvT.replaceWith(nextAvT);
        else { pill.insertBefore?.(nextAvT, oldAvT); oldAvT.remove?.(); }
      } else {
        pill.prepend(nextAvT);
      }
    } else {
      oldAvT.hidden = hideOnlyEmojiAv;
    }
  }

  function refreshNodeAges(node, itemOverride = null, nowMs = Date.now()) {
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

  function cancelReparentRestore(view) {
    if (!view) return;
    if (view.reparentRestoreRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(view.reparentRestoreRafId);
    }
    view.reparentRestoreRafId = 0;
    if (view.reparentRestoreTimer && typeof clearTimeout === 'function') {
      clearTimeout(view.reparentRestoreTimer);
    }
    view.reparentRestoreTimer = 0;
  }

  function consumeScrollSessionEntry(colId, fk) {
    if (!colId || typeof sessionStorage === 'undefined' || typeof sessionStorage.getItem !== 'function') return null;
    try {
      const raw = sessionStorage.getItem(SB_SCROLL_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      const entry = parsed[colId];
      if (!entry || typeof entry !== 'object') return null;
      const ts = Number(entry.ts) || 0;
      const fresh = Date.now() - ts < 15000;
      if (!fresh) {
        delete parsed[colId];
        if (Object.keys(parsed).length) sessionStorage.setItem(SB_SCROLL_SESSION_KEY, JSON.stringify(parsed));
        else sessionStorage.removeItem?.(SB_SCROLL_SESSION_KEY);
        return null;
      }
      if (entry.feed !== fk) return null;
      delete parsed[colId];
      if (Object.keys(parsed).length) sessionStorage.setItem(SB_SCROLL_SESSION_KEY, JSON.stringify(parsed));
      else sessionStorage.removeItem?.(SB_SCROLL_SESSION_KEY);
      return entry;
    } catch {
      return null;
    }
  }

  function measureRowVisualOffset(listEl, rowEl) {
    if (!listEl || !rowEl) return null;
    if (typeof rowEl.getBoundingClientRect === 'function' && typeof listEl.getBoundingClientRect === 'function') {
      const rr = rowEl.getBoundingClientRect();
      const lr = listEl.getBoundingClientRect();
      if (rr && lr && Number.isFinite(rr.top) && Number.isFinite(lr.top) && (rr.height > 0 || lr.height > 0)) {
        return rr.top - lr.top;
      }
    }
    const offTop = Number(rowEl?.offsetTop);
    const offH = Number(rowEl?.offsetHeight);
    if (Number.isFinite(offTop) && (offH > 0 || offTop > 0)) {
      return offTop - (Number(listEl.scrollTop) || 0);
    }
    return null;
  }

  function renderItemsIntoView(view, col, items, emptyOverride = '', newKeys = [], renderOpts = {}) {
    if (view?.favDragging) return;
    const newTab = Boolean(currentOpts.sidebarNewTab);
    const curPath = (typeof location !== 'undefined' ? location.pathname : '').toLowerCase();
    const fk = feedKeyForCol(col);
    const isFavCol = fk === 'fav';
    const colChain = resolveColEffectiveChain(col);
    const sourceChain = renderOpts?.sourceChain || colChain;
    const isStream = feedBaseKey(fk) === 'twitter' || fk === 'track';
    const isTokenFeed = TOKEN_FEED_SET.has(col.active);
    const tokSort = isTokenFeed ? normalizeTokSortSpec(col.tokSort) : null;
    const displayPeriod = tokSort ? tokSort.period : '24h';
    const expectedUnit = sourceChain === 'all' ? '' : unitForBasedbotChain(sourceChain);

    let displayItems = Array.isArray(items) ? items : [];
    let filterChanged = false;
    if (fk === 'track') {
      const tf = cleanColTrFilter(col.trFilter);
      const rawMin = String(tf.minAmt ?? '').trim();
      const filterSig = JSON.stringify([tf.sides, Boolean(tf.amtOn), rawMin, rawMin ? expectedUnit : '', sourceChain]);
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
      if (isTokenFeed) {
        if (isFavCol && tokSort.dir === 'none' && Array.isArray(currentOpts?.favOrder) && currentOpts.favOrder.length) {
          displayItems = applyFavManualOrder(displayItems, currentOpts.favOrder, sourceChain);
        }
        displayItems = sortTokenItems(displayItems, tokSort);
      }
    }
    view.lastDisplayItems = displayItems;

    const scope = scopeIdFor(sourceChain, fk);
    if (fk === 'track' && displayItems.length > 0) {
      view.renderedDataChain = sourceChain;
    }
    const zh = isZh();
    const renderPrefs = zh + ':' + newTab;
    const twMineScope = scopeIdFor('all', 'twitter_mine');
    const isTwMineLoading = fk === 'twitter_mine' && (loadingFeeds.has(twMineScope) || apiInFlight.has('tw:twitter_mine') || Boolean(twitterMineRetryTimer));
    let effectiveEmpty = emptyOverride;
    if (!displayItems.length && Array.isArray(items) && items.length && fk === 'track') {
      effectiveEmpty = zh
        ? `当前过滤无匹配交易（共 ${items.length} 条缓存，可调整方向或最小金额）`
        : `No trades match filter (${items.length} buffered)`;
    } else if (!displayItems.length && fk === 'twitter_mine' && !isTwMineLoading && !lastFollowedMeSyncFailed && (!effectiveEmpty || (/正在读取|Loading/i.test(effectiveEmpty) && (lastFollowedMeSyncAt > 0 || lastAuthoritativeEmptyAt > 0 || feedEmptyMsg.has(twMineScope))))) {
      effectiveEmpty = zh ? '暂无已关注的推特动态' : 'No followed X posts';
    }

    const sigItems = displayItems.map(it => {
      if (!it || typeof it !== 'object') return it;
      const includeTs = isStream || it.kind === 'track' || it.kind === 'twitter' || it.kind === 'monitor';
      return {
        kind: it.kind || '',
        id: it.id || '',
        href: it.href || '',
        title: it.title || '',
        avatar: it.avatar || '',
        fallbackAvatar: it.fallbackAvatar || '',
        tokenAvatar: it.tokenAvatar || '',
        launchpad: it.launchpad || '',
        launchpadIcon: it.launchpadIcon || '',
        mc: it.mc || '',
        price: it.price || (Number.isFinite(Number(it.priceNum)) && Number(it.priceNum) > 0 ? formatCompactPriceUsd(Number(it.priceNum)) : ''),
        pct5m: it.pct5m || '',
        pct1h: it.pct1h || '',
        pct24h: it.pct24h || (it.kind === 'track' ? (resolveTrackItem24hSpec(it)?.text || '') : ''),
        pct: it.pct || '',
        value: it.value || '',
        down: Boolean(it.down),
        symbol: it.symbol || '',
        amount: it.amount || '',
        side: it.side || '',
        sideText: it.sideText || '',
        maker: it.maker || '',
        walletAvatar: it.walletAvatar || '',
        walletEmoji: it.walletEmoji || '',
        walletAddress: it.walletAddress || '',
        makerHref: it.makerHref || '',
        chain: it.chain || '',
        body: it.body || '',
        translation: it.translation || '',
        action: it.action || '',
        verified: Boolean(it.verified),
        mediaUrl: it.mediaUrl || '',
        imagesLen: Array.isArray(it.images) ? it.images.length : 0,
        videoUrl: it.videoUrl || '',
        linkUrl: it.linkCard?.url || '',
        quoteText: it.quotedTweet?.text || '',
        replyText: it.replyTo?.text || '',
        hasNativeCard: Boolean(it.nativeCardHtml),
        wallets: it.wallets || null,
        time: it.time || '',
        age: it.age || '',
        ...(includeTs && it.tsMs ? { tsMs: it.tsMs } : {})
      };
    });
    const favNotesSig = isFavCol ? displayItems.map(it => getFavNoteForItem(it, sourceChain)) : null;
    const sig = JSON.stringify([scope, isFavCol, favNotesSig, Boolean(currentOpts?.trackToken24h !== false), displayPeriod, tokSort?.dir || 'none', sigItems, newTab, currentLang, effectiveEmpty]);
    if (sig === view.lastSig && view.streamScope === scope) {
      const curTop = Number(view.list.scrollTop) || 0;
      const recentResetWindow = (Date.now() - (view.lastDockReparentAt || 0) < 1500) || (Date.now() - (view.lastTrackClickAt || 0) < 2500);
      if (curTop === 0 && view.savedScrollTop > 0 && recentResetWindow && Date.now() - (view.lastWheelAt || 0) > 250) {
        view.list.scrollTop = view.savedScrollTop;
      }
      syncCurrentMarkers(view.list, curPath);
      refreshVisibleAges();
      if (isFavCol && view.list?.children) {
        let favIdx = 0;
        for (const ch of view.list.children) {
          if (ch?.dataset?.xxbbSbKind !== 'token') continue;
          const isTop = favIdx === 0 && tokSort?.dir === 'none';
          syncFavActionButtons(ch, ch._xxItem, zh, true, isTop);
          syncFavRowNote(ch, ch._xxItem, zh, true, sourceChain);
          favIdx++;
        }
      }
      return;
    }
    const scopeChanged = view.streamScope !== scope || view.renderPrefs !== renderPrefs;
    view.lastSig = sig;
    view.streamScope = scope;
    view.renderPrefs = renderPrefs;
    view.anchorRafSeq = (view.anchorRafSeq || 0) + 1;
    if (view.anchorRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(view.anchorRafId);
      view.anchorRafId = 0;
    }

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
      const hasPreFilterItems = Array.isArray(items) && items.length > 0 && fk === 'track';
      const allCount = (!hasPreFilterItems && baseFk !== 'trending' && colChain !== 'all') ? (getCache('all', fk)?.length || 0) : 0;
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
            view.stickyAutoTrackChain = '';
            view.renderedDataChain = '';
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
    const nowMs = Date.now();
    const liveScrollTop = Number(view.list.scrollTop) || 0;
    const recentlyReparentedOrClicked = (nowMs - (view.lastDockReparentAt || 0) < 1500) || (nowMs - (view.lastTrackClickAt || 0) < 2500);
    let prevScrollTop = liveScrollTop > 0
      ? liveScrollTop
      : (recentlyReparentedOrClicked && view.savedScrollTop > 0 ? view.savedScrollTop : 0);
    const sessionRestore = prevScrollTop === 0 ? consumeScrollSessionEntry(col.id, fk) : null;
    if (sessionRestore && Number(sessionRestore.scrollTop) > 0) {
      prevScrollTop = Number(sessionRestore.scrollTop);
    }
    const nextMap = new Map();
    const desiredNodes = [];
    const seenKeys = new Map();
    let newlyAddedCount = 0;

  function patchTokenLinkNode(row, item, zh, curPath, period = '24h', isFav = false, isAtTop = false) {
    if (!row || !item) return false;
    row._xxItem = item;
    if (isFav) {
      row.setAttribute('data-fav-draggable', 'true');
      row.dataset.favDraggable = 'true';
    } else {
      row.removeAttribute?.('data-fav-draggable');
      if (row.dataset) delete row.dataset.favDraggable;
    }
    const hp = normPath(item.href);
    if (hp) {
      row.dataset.xxbbSbHref = hp;
      if (hp === curPath) row.setAttribute('data-xxbb-sb-current', 'true');
      else row.removeAttribute('data-xxbb-sb-current');
    } else {
      delete row.dataset.xxbbSbHref;
      row.removeAttribute('data-xxbb-sb-current');
    }
    const titleEl = row.querySelector?.('[data-xxbb-sb-part="title"]');
    const avEl = row.querySelector?.('.xxbb-sb-tok-av');
    if (avEl) syncTokenAvatarBox(avEl, item, titleEl);
    if (titleEl && item.title) {
      const tokSplit = splitLeadingTokenEmoji(item.title);
      const avFailed = Boolean(avEl?.dataset?.avFailed === 'true' || avEl?.querySelector?.('.xxbb-sb-tok-av-inner')?.dataset?.avFailed === 'true');
      const hasImg = Boolean(sanitizeUrl(item.avatar || '')) && !avFailed;
      const displayTitle = (!hasImg && tokSplit.emoji && tokSplit.rest) ? tokSplit.rest : item.title;
      if (titleEl.textContent !== displayTitle) titleEl.textContent = displayTitle;
      if (titleEl.title !== item.title) titleEl.title = item.title;
    }
    const rawValue = String(item.value || '').trim();
    const hasInflowValue = Boolean(rawValue && !rawValue.endsWith('%'));
    const dispPct = resolveTokenDisplayPct(item, period);
    const valEl = row.querySelector?.('[data-xxbb-sb-part="value"]');
    row.dataset.hasValue = String(hasInflowValue);
    if (valEl) {
      valEl.dataset.down = String(Boolean(item.down));
      fillAmountWithUnit(valEl, hasInflowValue ? rawValue : '', resolveItemUnitChain(item));
    }
    const liveAge = resolveItemDisplayAge(item);
    let ageEl = row.querySelector?.('.xxbb-sb-tok-age');
    if (liveAge) {
      if (!ageEl) {
        const topEl = row.querySelector?.('.xxbb-sb-tok-top');
        if (topEl) {
          ageEl = document.createElement('span');
          ageEl.className = 'xxbb-sb-tok-age';
          topEl.append(ageEl);
        }
      }
      if (ageEl && ageEl.textContent !== liveAge) ageEl.textContent = liveAge;
    }
    const subEl = row.querySelector?.('[data-xxbb-sb-part="sub"]');
    if (subEl) {
      const nextPrice = item.price || (Number.isFinite(Number(item.priceNum)) && Number(item.priceNum) > 0 ? formatCompactPriceUsd(Number(item.priceNum)) : '');
      const nextMc = item.mc ? ((zh ? '市值: ' : 'MC: ') + item.mc) : (nextPrice ? (liveAge || '') : (liveAge || '—'));
      let mcEl = subEl.querySelector?.('.xxbb-sb-tok-mc');
      let priceEl = subEl.querySelector?.('.xxbb-sb-tok-price');
      if (!mcEl || !priceEl) {
        mcEl = document.createElement('span');
        mcEl.className = 'xxbb-sb-tok-mc';
        priceEl = document.createElement('span');
        priceEl.className = 'xxbb-sb-tok-price';
        subEl.replaceChildren(mcEl, priceEl);
      }
      if (mcEl.textContent !== nextMc) mcEl.textContent = nextMc;
      mcEl.hidden = !nextMc;
      if (priceEl.textContent !== nextPrice) priceEl.textContent = nextPrice;
      priceEl.hidden = !nextPrice;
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
    syncFavActionButtons(row, item, zh, isFav, isAtTop);
    syncFavRowNote(row, item, zh, isFav, '');
    return true;
  }

  function patchTrackCardNode(card, item, zh, curPath) {
    if (!card || !item || card.dataset?.xxbbSbKind !== 'track') return false;
    const prevItem = card._xxItem;
    card._xxItem = item;
    const resolvedSide = item.side || item.dir || normalizeTrackSide(item);
    const actionSide = resolveTrackActionKey(item) || resolvedSide;
    const isDown = resolvedSide === 'sell' || Boolean(item.down);
    card.dataset.side = resolvedSide;
    card.dataset.down = String(isDown);
    const hp = normPath(item.href);
    if (hp) {
      card.dataset.xxbbSbHref = hp;
      if (hp === curPath) card.setAttribute('data-xxbb-sb-current', 'true');
      else card.removeAttribute('data-xxbb-sb-current');
    } else {
      delete card.dataset.xxbbSbHref;
      card.removeAttribute('data-xxbb-sb-current');
    }
    const tEl = card.querySelector?.('.xxbb-sb-tr-time time');
    const nextTime = item.time || (zh ? '实时' : 'Live');
    if (tEl && tEl.textContent !== nextTime) tEl.textContent = nextTime;
    const agoEl = card.querySelector?.('.xxbb-sb-tr-time span');
    const nextAgo = resolveItemDisplayAge(item);
    if (agoEl && agoEl.textContent !== nextAgo) agoEl.textContent = nextAgo;
    syncTrackWalletControls(card, item, zh);
    const dot = card.querySelector?.('.xxbb-sb-dot');
    if (dot) dot.dataset.side = actionSide;
    const sideEl = card.querySelector?.('.xxbb-sb-side');
    if (sideEl) {
      sideEl.dataset.side = actionSide;
      sideEl.dataset.down = String(isDown);
      const nextSideText = item.sideText || '—';
      if (sideEl.textContent !== nextSideText) sideEl.textContent = nextSideText;
    }
    const amtEl = card.querySelector?.('.xxbb-sb-amt');
    const nextAmt = item.amount || '—';
    if (amtEl) fillAmountWithUnit(amtEl, nextAmt, resolveItemUnitChain(item));
    const pill = card.querySelector?.('.xxbb-sb-tok-pill');
    if (pill) {
      syncTrackTokenPill(pill, item, prevItem);
      const r3 = pill.parentElement || card.querySelector?.('.xxbb-sb-tr-trade');
      syncTrack24hBadge(r3, pill, item, currentOpts?.trackToken24h !== false);
    }
    const footEl = card.querySelector?.('.xxbb-sb-tr-foot');
    const nextFoot = (zh ? '市值: ' : 'MC: ') + (item.mc || '—');
    if (footEl && footEl.textContent !== nextFoot) footEl.textContent = nextFoot;
    return true;
  }

    for (let i = 0; i < displayItems.length; i++) {
      const item = displayItems[i];
      const baseKey = getStreamItemKey(item) || ('idx:' + i);
      const dupCount = seenKeys.get(baseKey) || 0;
      seenKeys.set(baseKey, dupCount + 1);
      const rowKey = dupCount === 0 ? baseKey : (baseKey + '#' + dupCount);
      const showTrack24h = currentOpts?.trackToken24h !== false;
      const track24hSig = (item.kind === 'track' && showTrack24h) ? (resolveTrackItem24hSpec(item)?.text || '') : '';
      const favNoteSig = isFavCol ? getFavNoteForItem(item, sourceChain) : '';
      const itemSig = JSON.stringify([
        item.kind, item.title, item.avatar, item.fallbackAvatar, item.tokenAvatar, item.launchpad, item.launchpadIcon,
        item.mc, item.price, item.pct5m, item.pct1h, item.pct24h, track24hSig, showTrack24h, item.pct, item.value, item.down,
        item.symbol, item.amount, item.side, item.sideText, item.maker, item.walletAvatar, item.walletEmoji, item.walletAddress, item.makerHref,
        item.chain, item.body, item.translation, item.action, Boolean(item.verified),
        item.mediaUrl, Array.isArray(item.images) ? item.images.length : 0, item.videoUrl,
        item.linkCard?.url, item.quotedTweet?.text, item.replyTo?.text, Boolean(item.nativeCardHtml),
        item.wallets, zh, newTab, displayPeriod, isFavCol, favNoteSig
      ]);
      const prevEntry = view.rowMap.get(rowKey);
      const isNewItem = Boolean(newKeySet && newKeySet.has(baseKey));
      const isFavRowAtTop = Boolean(isFavCol && i === 0 && tokSort?.dir === 'none');
      let node = null;
      if (prevEntry && prevEntry.node) {
        if (!isNewItem) prevEntry.node.classList?.remove?.('xxbb-sb-stream-enter');
        if (prevEntry.sig === itemSig) {
          node = prevEntry.node;
          node._xxItem = item;
          refreshNodeAges(node, item);
          if (node.dataset?.xxbbSbKind === 'track') {
            syncTrackWalletControls(node, item, zh);
            const r3 = node.querySelector?.('.xxbb-sb-tr-trade');
            const pill = r3?.querySelector?.('.xxbb-sb-tok-pill');
            if (r3 && pill) syncTrack24hBadge(r3, pill, item, currentOpts?.trackToken24h !== false);
          }
          else if (node.dataset?.xxbbSbKind === 'token') syncFavActionButtons(node, item, zh, isFavCol, isFavRowAtTop);
          const hp = node.dataset?.xxbbSbHref || '';
          if (hp) {
            if (hp === curPath) node.setAttribute('data-xxbb-sb-current', 'true');
            else node.removeAttribute('data-xxbb-sb-current');
          }
        } else if (item.kind === 'track' && prevEntry.node.dataset?.xxbbSbKind === 'track') {
          node = prevEntry.node;
          patchTrackCardNode(node, item, zh, curPath);
        } else if ((item.kind === 'token' || !item.kind) && prevEntry.node.dataset?.xxbbSbKind === 'token') {
          node = prevEntry.node;
          patchTokenLinkNode(node, item, zh, curPath, displayPeriod, isFavCol, isFavRowAtTop);
        } else if (item.kind === 'monitor' && prevEntry.node.dataset?.xxbbSbKind === 'monitor') {
          const prevWalletsJson = JSON.stringify(prevEntry.node._xxItem?.wallets || []);
          const nextWalletsJson = JSON.stringify(item.wallets || []);
          node = prevEntry.node;
          node._xxItem = item;
          const linkEl = node.querySelector?.('a[data-xxbb-sb-kind="token"]');
          if (linkEl) patchTokenLinkNode(linkEl, item, zh, curPath, displayPeriod, false, false);
          if (prevWalletsJson !== nextWalletsJson) {
            const oldWBox = node.querySelector?.('.xxbb-sb-mon-wallets');
            if (Array.isArray(item.wallets) && item.wallets.length) {
              const nextWBox = buildMonitorWalletsDom(item.wallets, zh, resolveItemUnitChain(item));
              if (oldWBox) {
                if (typeof oldWBox.replaceWith === 'function') oldWBox.replaceWith(nextWBox);
                else { node.insertBefore?.(nextWBox, oldWBox); oldWBox.remove?.(); }
              } else {
                node.append(nextWBox);
              }
            } else if (oldWBox) {
              oldWBox.remove?.();
            }
          }
        }
      }
      if (!node) {
        node = buildItemNode(item, zh, newTab, curPath, displayPeriod, rowKey, isFavCol, isFavRowAtTop);
        if (isNewItem) {
          node.classList.add('xxbb-sb-stream-enter');
          newlyAddedCount++;
        }
      }
      if (node?.dataset?.xxbbSbKind === 'token') {
        syncFavRowNote(node, item, zh, isFavCol, sourceChain);
      }
      nextMap.set(rowKey, { node, sig: itemSig });
      desiredNodes.push(node);
    }

    const explicitReset = (nowMs - (view.explicitChainSwitchAt || 0) <= 1500) || (nowMs - (view.explicitTabSwitchAt || 0) <= 1500);
    const targetNodes = view.footer ? [...desiredNodes, view.footer] : desiredNodes;
    const keepSet = new Set(targetNodes);
    const existingChildren = view.list.children || [];
    let domOrderChanged = existingChildren.length !== targetNodes.length;
    if (!domOrderChanged) {
      for (let ti = 0; ti < targetNodes.length; ti++) {
        if (existingChildren[ti] !== targetNodes[ti]) { domOrderChanged = true; break; }
      }
    }
    let anchorNode = null;
    let anchorVisualTopBefore = null;
    if (!filterChanged && !(scopeChanged && explicitReset) && (domOrderChanged || scopeChanged || recentlyReparentedOrClicked)) {
      if (view.pressedRowNode && view.pressedRowNode.parentElement === view.list && keepSet.has(view.pressedRowNode) && (nowMs - (view.pressedRowAt || 0) < 3000)) {
        anchorNode = view.pressedRowNode;
      } else {
        const fallbackKey = (view.pressedRowKey && (nowMs - (view.pressedRowAt || 0) < 3500))
          ? view.pressedRowKey
          : (sessionRestore?.anchorKey || '');
        if (fallbackKey) {
          const rebuilt = nextMap.get(fallbackKey)?.node || null;
          if (rebuilt && keepSet.has(rebuilt)) anchorNode = rebuilt;
        }
        if (!anchorNode && !scopeChanged && view.list.children?.length) {
          const lr = typeof view.list.getBoundingClientRect === 'function' ? view.list.getBoundingClientRect() : null;
          const hasLr = Boolean(lr && Number.isFinite(lr.top) && lr.height > 0);
          for (const ch of view.list.children) {
            if (ch?.dataset?.xxbbSbPart !== 'row' || !keepSet.has(ch)) continue;
            if (hasLr && typeof ch.getBoundingClientRect === 'function') {
              const rr = ch.getBoundingClientRect();
              if (rr && Number.isFinite(rr.top) && (rr.height > 0 || lr.height > 0)) {
                const visBottom = (Number.isFinite(rr.bottom) ? rr.bottom : (rr.top + rr.height)) - lr.top;
                if (visBottom > 2) { anchorNode = ch; break; }
                continue;
              }
            }
            const offTop = Number(ch.offsetTop);
            const offH = Number(ch.offsetHeight) || 0;
            if (Number.isFinite(offTop) && (offH > 0 || offTop > 0) && (offTop + offH > prevScrollTop)) {
              anchorNode = ch;
              break;
            }
          }
        }
      }
      if (anchorNode) {
        const liveBefore = anchorNode.parentElement === view.list ? measureRowVisualOffset(view.list, anchorNode) : null;
        if (liveScrollTop === 0 && prevScrollTop > 0) {
          if (view.pressedRowVisualTop != null && (nowMs - (view.pressedRowAt || 0) < 3500)) {
            anchorVisualTopBefore = view.pressedRowVisualTop;
          } else if (sessionRestore && sessionRestore.anchorOffset != null) {
            anchorVisualTopBefore = sessionRestore.anchorOffset;
          } else if (liveBefore !== null) {
            anchorVisualTopBefore = liveBefore - prevScrollTop;
          }
        } else {
          anchorVisualTopBefore = liveBefore !== null
            ? liveBefore
            : (view.pressedRowVisualTop ?? sessionRestore?.anchorOffset ?? null);
        }
      }
    }

    if (typeof view.list.insertBefore === 'function') {
      if (domOrderChanged) {
        const isRealDomList = typeof HTMLElement === 'function' && view.list instanceof HTMLElement;
        for (const ch of [...(view.list.children || [])]) {
          if (!keepSet.has(ch)) ch.remove();
        }
        for (let ti = 0; ti < targetNodes.length; ti++) {
          const node = targetNodes[ti];
          const curAt = view.list.children?.[ti] || null;
          if (curAt === node) continue;
          if (!isRealDomList && node.parentElement === view.list) node.remove();
          view.list.insertBefore(node, view.list.children?.[ti] || null);
        }
      }
    } else if (domOrderChanged) {
      const frag = document.createDocumentFragment();
      for (const n of targetNodes) frag.append(n);
      view.list.replaceChildren(frag);
    }
    view.rowMap = nextMap;

    const userInteracting = Boolean(view.pointerInside || (nowMs - (view.lastUserInteractAt || 0) < 3000));
    const skipExactScrollAnchor = Boolean(view.preserveExactScrollUntil && nowMs < view.preserveExactScrollUntil);
    const shouldAnchor = Boolean(
      !skipExactScrollAnchor
      && !(scopeChanged && explicitReset)
      && !filterChanged
      && anchorNode
      && anchorNode.parentElement === view.list
      && anchorVisualTopBefore !== null
      && (
        prevScrollTop > 20
        || (
          isStream
          && (newlyAddedCount > 0 || (fk === 'track' && nowMs - (view.lastTrackClickAt || 0) < 3000))
          && (userInteracting || recentlyReparentedOrClicked)
        )
      )
    );
    if (shouldAnchor) {
      const baseTop = Number(view.list.scrollTop) || 0;
      const after = measureRowVisualOffset(view.list, anchorNode);
      if (after !== null) {
        const targetScrollTop = Math.max(0, baseTop + (after - anchorVisualTopBefore));
        view.list.scrollTop = targetScrollTop;
        if (typeof requestAnimationFrame === 'function') {
          const capturedAnchor = anchorNode;
          const capturedBefore = anchorVisualTopBefore;
          const expectedSeq = view.anchorRafSeq;
          view.anchorRafId = requestAnimationFrame(() => {
            view.anchorRafId = 0;
            if (view.anchorRafSeq !== expectedSeq || !isDomConnected(view.list) || capturedAnchor.parentElement !== view.list) return;
            const curTop = Number(view.list.scrollTop) || 0;
            if (Math.abs(curTop - targetScrollTop) > 2) return;
            const rafAfter = measureRowVisualOffset(view.list, capturedAnchor);
            if (rafAfter !== null && Math.abs(rafAfter - capturedBefore) > 0.5) {
              const nextTop = Math.max(0, curTop + (rafAfter - capturedBefore));
              view.list.scrollTop = nextTop;
              if (nextTop > 0) view.savedScrollTop = nextTop;
            }
          });
        }
      } else {
        view.list.scrollTop = prevScrollTop;
      }
    } else if (scopeChanged && !((isFavCol || fk === 'track' || Boolean(sessionRestore)) && prevScrollTop > 0 && !explicitReset)) {
      view.list.scrollTop = 0;
    } else if (!scopeChanged && isStream && prevScrollTop <= 20 && !(fk === 'track' && recentlyReparentedOrClicked && prevScrollTop > 0)) {
      view.list.scrollTop = 0;
    } else {
      view.list.scrollTop = prevScrollTop;
    }
    const finalTop = Number(view.list.scrollTop) || 0;
    if (finalTop > 0 || explicitReset) {
      view.savedScrollTop = finalTop;
    }

    if (!suppressUnread && newlyAddedCount > 0 && view.list.scrollTop > 20 && view.newPill) {
      view.unreadCount = (view.unreadCount || 0) + newlyAddedCount;
      view.newPill.textContent = zh ? `↑ ${view.unreadCount} 条新动态` : `↑ ${view.unreadCount} new`;
      view.newPill.hidden = false;
    }
    if (fk === 'track' && displayItems.length) {
      scheduleTrack24hEnrichment(displayItems);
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
    let zoomScale = 1;

    const onMove = ev => {
      if (!dragging) return;
      const nextW = clampColWidth(startWidth + ((ev.clientX - startX) / zoomScale), startWidth);
      lastW = nextW;
      view.aside.style.setProperty('--xxbb-sb-w', nextW + 'px');
      applyColFontScale(view, nextW);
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
      const rawZoom = typeof getComputedStyle === 'function'
        ? Number.parseFloat(getComputedStyle(dock || view.aside)?.zoom || '1')
        : 1;
      zoomScale = (Number.isFinite(rawZoom) && rawZoom > 0.25 && rawZoom < 4) ? rawZoom : 1;
      const curCol = getCols().find(c => c.id === colId);
      const rectW = view.aside.getBoundingClientRect ? (view.aside.getBoundingClientRect()?.width || 0) / zoomScale : undefined;
      startWidth = clampColWidth(curCol?.width ?? rectW, 288);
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

  function attachFavDragReorder(view, colId) {
    const list = view?.list;
    if (!list || typeof list.addEventListener !== 'function') return;
    let dragState = null;
    let suppressClickUntil = 0;
    let autoScrollTimer = 0;
    let seenEv = null;
    const winTarget = (typeof window !== 'undefined' && typeof window.addEventListener === 'function')
      ? window
      : ((typeof document !== 'undefined' && typeof document.addEventListener === 'function') ? document : null);

    const stopAutoScroll = () => {
      if (autoScrollTimer) {
        clearInterval(autoScrollTimer);
        autoScrollTimer = 0;
      }
    };

    const getDraggableRows = () => [...(list.children || [])].filter(
      el => el?.dataset?.xxbbSbKind === 'token' && el?.dataset?.favDraggable === 'true'
    );

    const reorderAtClientY = cy => {
      if (!dragState || !dragState.active || !Number.isFinite(cy)) return;
      const rows = getDraggableRows();
      if (rows.length <= 1 || !rows.includes(dragState.row)) return;
      const siblings = rows.filter(r => r !== dragState.row);
      if (!siblings.length) return;
      let targetBefore = siblings[siblings.length - 1].nextSibling || null;
      let hasRect = false;
      for (const cand of siblings) {
        if (typeof cand.getBoundingClientRect !== 'function') continue;
        const rect = cand.getBoundingClientRect();
        if (!rect || !Number.isFinite(rect.top) || !Number.isFinite(rect.height) || rect.height <= 0) continue;
        hasRect = true;
        const mid = rect.top + rect.height / 2;
        if (cy < mid) {
          targetBefore = cand;
          break;
        }
      }
      if (!hasRect) return;
      if (dragState.row.nextSibling !== targetBefore && dragState.row !== targetBefore) {
        list.insertBefore(dragState.row, targetBefore);
        dragState.moved = true;
      }
    };

    const tickAutoScroll = () => {
      if (!dragState || !dragState.active || typeof list.getBoundingClientRect !== 'function') return;
      const lr = list.getBoundingClientRect();
      if (!lr || !Number.isFinite(lr.top) || !Number.isFinite(lr.bottom) || lr.height <= 0) return;
      const cy = dragState.lastY;
      const EDGE = 28;
      if (cy < lr.top + EDGE) {
        const prev = Number(list.scrollTop) || 0;
        list.scrollTop = Math.max(0, prev - 8);
        reorderAtClientY(cy);
      } else if (cy > lr.bottom - EDGE) {
        const prev = Number(list.scrollTop) || 0;
        list.scrollTop = prev + 8;
        reorderAtClientY(cy);
      }
    };

    const onMove = e => {
      if (!dragState || seenEv === e) return;
      seenEv = e;
      if (dragState.pointerId !== undefined && e.pointerId !== undefined && e.pointerId !== dragState.pointerId) return;
      const cx = Number(e.clientX) || 0;
      const cy = Number(e.clientY) || 0;
      if (!dragState.active) {
        const dist = Math.hypot(cx - dragState.startX, cy - dragState.startY);
        if (dist < 5) return;
        dragState.active = true;
        view.favDragging = true;
        list.dataset.favDragging = 'true';
        dragState.row.dataset.favDragActive = 'true';
        dragState.preDragItems = getDraggableRows().map(el => el._xxItem).filter(Boolean);
        try { dragState.row.setPointerCapture?.(dragState.pointerId); } catch {}
        if (!autoScrollTimer && typeof setInterval === 'function') {
          autoScrollTimer = setInterval(tickAutoScroll, 16);
          autoScrollTimer?.unref?.();
        }
      }
      dragState.lastY = cy;
      e.preventDefault?.();
      tickAutoScroll();
      reorderAtClientY(cy);
    };

    const cleanupDragListeners = () => {
      stopAutoScroll();
      list.removeEventListener('pointermove', onMove);
      list.removeEventListener('pointerup', onUp);
      list.removeEventListener('pointercancel', onCancel);
      if (winTarget && winTarget !== list) {
        winTarget.removeEventListener?.('pointermove', onMove);
        winTarget.removeEventListener?.('pointerup', onUp);
        winTarget.removeEventListener?.('pointercancel', onCancel);
      }
    };

    const finishDrag = (e, isCancel) => {
      if (!dragState || seenEv === e) return;
      seenEv = e;
      if (dragState.pointerId !== undefined && e.pointerId !== undefined && e.pointerId !== dragState.pointerId) return;
      const ds = dragState;
      dragState = null;
      cleanupDragListeners();
      if (!ds.active) return;

      suppressClickUntil = Date.now() + 350;
      view.favDragging = false;
      if (list.dataset) delete list.dataset.favDragging;
      if (ds.row?.dataset) delete ds.row.dataset.favDragActive;
      try { ds.row?.releasePointerCapture?.(ds.pointerId); } catch {}

      if (!isCancel) {
        const postDragItems = getDraggableRows().map(el => el._xxItem).filter(Boolean);
        const curCol = getCols().find(c => c.id === colId);
        const fbChain = curCol ? resolveColEffectiveChain(curCol) : activeChain;
        const preKeys = ds.preDragItems.map(it => getFavOrderKey(it, fbChain)).filter(Boolean);
        const postKeys = postDragItems.map(it => getFavOrderKey(it, fbChain)).filter(Boolean);
        if (ds.moved || preKeys.join('|') !== postKeys.join('|')) {
          const prevOrder = Array.isArray(currentOpts?.favOrder) ? currentOpts.favOrder : [];
          const nextOrder = mergeFavOrderAfterDrag(prevOrder, ds.preDragItems, postDragItems, fbChain);
          currentOpts = { ...(currentOpts || {}), favOrder: nextOrder };
          globalThis.xxBasedbotPrefs?.setFavOrder?.(nextOrder);
          if (curCol && normalizeTokSortSpec(curCol.tokSort).dir !== 'none') {
            mutateCol(colId, c => {
              const prevSort = normalizeTokSortSpec(c.tokSort);
              c.tokSort = { period: prevSort.period, dir: 'none' };
            });
          }
        }
      }
      const updated = getCols().find(c => c.id === colId);
      if (updated) paintColumnView(view, updated, getCols().length);
    };

    const onUp = e => finishDrag(e, false);
    const onCancel = e => finishDrag(e, true);

    list.addEventListener('dragstart', e => {
      const curCol = getCols().find(c => c.id === colId);
      if (curCol?.active === 'fav' && e.target?.closest?.('a[data-xxbb-sb-kind="token"][data-fav-draggable="true"]')) {
        e.preventDefault?.();
      }
    });

    list.addEventListener('click', e => {
      if (Date.now() < suppressClickUntil) {
        e.preventDefault?.();
        e.stopImmediatePropagation?.();
        e.stopPropagation?.();
        suppressClickUntil = 0;
      }
    }, true);

    list.addEventListener('pointerdown', e => {
      if (e.target?.closest?.('[data-fav-actions], [data-fav-act], [data-fav-note-editor], [data-fav-note-line], input, button')) return;
      const now = Date.now();
      view.lastUserInteractAt = now;
      const anyRow = e.target?.closest?.('[data-xxbb-sb-part="row"]');
      if (anyRow) {
        const liveTop = Number(list.scrollTop) || 0;
        if (liveTop > 0) view.savedScrollTop = liveTop;
        view.pressedRowNode = anyRow;
        view.pressedRowAt = now;
        view.pressedRowKey = anyRow.dataset?.xxbbSbItemId || getStreamItemKey(anyRow._xxItem) || '';
        view.pressedRowVisualTop = measureRowVisualOffset(list, anyRow);
        const curColForPress = getCols().find(c => c.id === colId);
        const curFk = curColForPress ? feedKeyForCol(curColForPress) : '';
        if (curFk === 'track' || feedBaseKey(curFk) === 'twitter' || anyRow.dataset?.xxbbSbKind === 'track') {
          view.lastTrackClickAt = now;
        }
      }
      if (typeof e.button === 'number' && e.button !== 0) return;
      const curCol = getCols().find(c => c.id === colId);
      if (!curCol || curCol.collapsed || curCol.active !== 'fav') return;
      const row = e.target?.closest?.('a[data-xxbb-sb-kind="token"][data-fav-draggable="true"]');
      if (!row || row.parentElement !== list) return;
      if (row.dataset?.favNoteEditing === 'true') return;
      if (dragState) cleanupDragListeners();
      dragState = {
        pointerId: e.pointerId,
        row,
        startX: Number(e.clientX) || 0,
        startY: Number(e.clientY) || 0,
        lastY: Number(e.clientY) || 0,
        active: false,
        moved: false,
        preDragItems: []
      };
      list.addEventListener('pointermove', onMove);
      list.addEventListener('pointerup', onUp);
      list.addEventListener('pointercancel', onCancel);
      if (winTarget && winTarget !== list) {
        winTarget.addEventListener?.('pointermove', onMove);
        winTarget.addEventListener?.('pointerup', onUp);
        winTarget.addEventListener?.('pointercancel', onCancel);
      }
    });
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
      collapseBtn, closeBtn, expandBtn, configBox, cfgOrderRefs: null, trbar, sortbar, xbar, xbarStat: null, body, list, footer, newPill,
      rowMap: new Map(), lastSig: '', streamScope: '', unreadCount: 0,
      renderedDataChain: '', stickyAutoTrackChain: '', pointerInside: false, lastUserInteractAt: 0, pressedRowNode: null, pressedRowAt: 0, pressedRowKey: '', pressedRowVisualTop: null, savedScrollTop: 0, lastDockReparentAt: 0, lastTrackClickAt: 0, lastWheelAt: 0, explicitTabSwitchAt: 0, reparentRestoreTimer: 0, reparentRestoreRafId: 0, anchorRafId: 0, anchorRafSeq: 0, favDragging: false, explicitChainSwitchAt: 0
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
      view.savedScrollTop = 0;
      view.pressedRowKey = '';
      view.pressedRowVisualTop = null;
      view.lastTrackClickAt = 0;
      cancelReparentRestore(view);
      try { list.scrollTo({ top: 0, behavior: 'smooth' }); } catch { list.scrollTop = 0; }
    });
    if (typeof list.addEventListener === 'function') {
      list.addEventListener('pointerenter', () => { view.pointerInside = true; });
      list.addEventListener('pointerleave', () => { view.pointerInside = false; });
      list.addEventListener('wheel', () => {
        const now = Date.now();
        view.lastWheelAt = now;
        view.lastUserInteractAt = now;
        cancelReparentRestore(view);
      }, { passive: true });
    }
    attachFavDragReorder(view, col.id);
    list.addEventListener('scroll', () => {
      const connected = isDomConnected(list) && list.isConnected !== false;
      if (!connected) return;
      const sh = Number(list.scrollHeight) || 0;
      const ch = Number(list.clientHeight) || 0;
      const stTop = Number(list.scrollTop) || 0;
      const now = Date.now();
      const notWheeling = now - (view.lastWheelAt || 0) > 250;
      if (stTop === 0 && view.savedScrollTop > 0 && sh > ch && (now - (view.lastTrackClickAt || 0) < 1200) && notWheeling) {
        list.scrollTop = view.savedScrollTop;
        return;
      }
      const bogusZeroReset = stTop === 0 && (sh <= ch || ((now - (view.lastDockReparentAt || 0) < 900) && notWheeling));
      if (bogusZeroReset) return;
      view.savedScrollTop = stTop;
      if (stTop <= 18 && view.unreadCount > 0) {
        view.unreadCount = 0;
        newPill.hidden = true;
      }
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
    view.stickyAutoTrackChain = '';
    view.renderedDataChain = '';
    view.explicitChainSwitchAt = Date.now();
    view.savedScrollTop = 0;
    view.pressedRowKey = '';
    view.pressedRowVisualTop = null;
    view.lastTrackClickAt = 0;
    cancelReparentRestore(view);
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
      const favResetBtn = document.createElement('button');
      favResetBtn.type = 'button';
      favResetBtn.className = 'xxbb-sb-fav-reset';
      favResetBtn.dataset.favOrderReset = 'true';
      favResetBtn.hidden = true;
      favResetBtn.addEventListener('click', e => {
        e.stopPropagation();
        currentOpts = { ...(currentOpts || {}), favOrder: [] };
        globalThis.xxBasedbotPrefs?.setFavOrder?.([]);
        const updated = getCols().find(c => c.id === col.id);
        if (updated) paintColumnView(view, updated, getCols().length);
      });
      view.sortbar.append(group, defBtn, favResetBtn);
      view.sortDefBtn = defBtn;
      view.favResetBtn = favResetBtn;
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
    if (view.favResetBtn) {
      const hasFavOrder = col.active === 'fav' && Array.isArray(currentOpts?.favOrder) && currentOpts.favOrder.length > 0;
      view.favResetBtn.textContent = zh ? '还原' : 'Reset';
      view.favResetBtn.title = zh ? '恢复收藏默认顺序' : 'Reset custom watchlist order';
      view.favResetBtn.hidden = !hasFavOrder;
    }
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
          const prefs = globalThis.xxBasedbotPrefs;
          if (typeof prefs?.updateCol === 'function') {
            if (Array.isArray(currentOpts.sidebarCols)) {
              currentOpts = {
                ...currentOpts,
                sidebarCols: currentOpts.sidebarCols.map(c => (c.id === col.id ? { ...c, tokSort: { ...targetSort } } : c))
              };
            }
            prefs.updateCol(col.id, { tokSort: targetSort });
          } else {
            mutateCol(col.id, c => { c.tokSort = targetSort; });
          }
          col = { ...col, tokSort: targetSort };
        }
      }
    }
    const zh = isZh();
    const collapsed = Boolean(col.collapsed);
    const width = clampColWidth(col.width, 288);
    const cleanBg = cleanColBg(col.bg);
    const priceTop = Boolean(currentOpts?.tokenPriceTop);
    syncAsidePriceTop(view.aside, priceTop);
    syncRootPriceTopAttr(priceTop);
    view.aside.dataset.xxbbSbCollapsed = String(collapsed);
    if (view.aside.dataset.xxbbSbResizing !== 'true') {
      view.aside.style.setProperty('--xxbb-sb-w', width + 'px');
      applyColFontVars(view, col, width);
    } else {
      applyColFontVars(view, col, null);
    }
    if (cleanBg) {
      view.aside.style.setProperty?.('--xxbb-sb-bg', cleanBg);
      view.aside.dataset.customBg = 'true';
    } else {
      if (typeof view.aside.style.removeProperty === 'function') {
        view.aside.style.removeProperty('--xxbb-sb-bg');
      } else {
        view.aside.style.setProperty?.('--xxbb-sb-bg', '');
      }
      delete view.aside.dataset.customBg;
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
          view.explicitTabSwitchAt = Date.now();
          view.savedScrollTop = 0;
          view.pressedRowKey = '';
          view.pressedRowVisualTop = null;
          view.lastTrackClickAt = 0;
          cancelReparentRestore(view);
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
            view.stickyAutoTrackChain = '';
            view.renderedDataChain = '';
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
      const pickerFocused = Boolean(view.cfgBgPicker && typeof document !== 'undefined' && document.activeElement === view.cfgBgPicker);
      if (view.cfgSig !== cfgSig && !pickerFocused) {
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

        const bgRow = document.createElement('div');
        bgRow.className = 'xxbb-sb-cfg-bg';
        bgRow.dataset.xxbbSbPart = 'cfg-bg';
        const bgLabel = document.createElement('span');
        bgLabel.className = 'xxbb-sb-cfg-bg-lbl';
        bgLabel.textContent = zh ? '背景：' : 'Bg:';
        const swatchWrap = document.createElement('div');
        swatchWrap.className = 'xxbb-sb-cfg-bg-swatches';
        swatchWrap.setAttribute('role', 'group');
        const swatches = [];
        for (const sw of COL_BG_SWATCHES) {
          const swBtn = document.createElement('button');
          swBtn.type = 'button';
          swBtn.className = 'xxbb-sb-cfg-bg-swatch';
          swBtn.dataset.xxbbBgSwatch = sw.bg;
          swBtn.title = zh ? sw.zh : sw.en;
          swBtn.setAttribute('aria-label', swBtn.title);
          swBtn.setAttribute('aria-pressed', String(cleanBg === sw.bg));
          swBtn.style.background = sw.preview;
          swBtn.addEventListener('click', e => {
            e.stopPropagation();
            applyColBg(view, col.id, sw.bg);
          });
          swatches.push(swBtn);
          swatchWrap.append(swBtn);
        }
        const picker = document.createElement('input');
        picker.type = 'color';
        picker.className = 'xxbb-sb-cfg-bg-picker';
        picker.dataset.xxbbBgPicker = col.id;
        picker.value = cleanBg || '#111114';
        picker.title = zh ? '自定义背景颜色' : 'Custom background color';
        picker.setAttribute('aria-label', picker.title);
        picker.addEventListener('click', e => e.stopPropagation());
        picker.addEventListener('input', e => {
          e.stopPropagation();
          applyColBg(view, col.id, picker.value);
        });
        picker.addEventListener('change', e => {
          e.stopPropagation();
          applyColBg(view, col.id, picker.value);
        });
        const hexLbl = document.createElement('span');
        hexLbl.className = 'xxbb-sb-cfg-bg-hex';
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'xxbb-sb-cfg-bg-reset';
        resetBtn.dataset.xxbbBgReset = col.id;
        resetBtn.addEventListener('click', e => {
          e.stopPropagation();
          applyColBg(view, col.id, '');
        });
        bgRow.append(bgLabel, swatchWrap, picker, hexLbl, resetBtn);
        view.cfgBgSwatches = swatches;
        view.cfgBgPicker = picker;
        view.cfgBgHex = hexLbl;
        view.cfgBgReset = resetBtn;

        const orderRow = document.createElement('div');
        orderRow.className = 'xxbb-sb-cfg-order';
        const orderLbl = document.createElement('span');
        orderLbl.className = 'xxbb-sb-cfg-order-lbl';
        orderLbl.textContent = zh ? '涨跌 / 价格位置：' : 'Metric order:';
        const orderSeg = document.createElement('div');
        orderSeg.className = 'xxbb-sb-cfg-order-seg';
        orderSeg.setAttribute('data-xxbb-sb-part', 'cfg-metric-order');
        orderSeg.dataset.xxbbSbPart = 'cfg-metric-order';
        orderSeg.setAttribute('role', 'group');
        orderSeg.setAttribute('aria-label', zh ? '代币涨跌与价格显示顺序' : 'Token change and price order');
        const mkOrderBtn = (val, text) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'xxbb-sb-cfg-order-btn';
          b.setAttribute('data-token-price-top', String(val));
          b.dataset.tokenPriceTop = String(val);
          b.textContent = text;
          b.setAttribute('aria-pressed', String(Boolean(currentOpts?.tokenPriceTop) === val));
          b.addEventListener('click', e => {
            if (e?.isTrusted === false) return;
            e?.stopPropagation?.();
            applyTokenPriceTopChoice(val);
          });
          return b;
        };
        const pctTopBtn = mkOrderBtn(false, zh ? '涨幅在上' : 'Change top');
        const priceTopBtn = mkOrderBtn(true, zh ? '价格在上' : 'Price top');
        orderSeg.append(pctTopBtn, priceTopBtn);
        orderRow.append(orderLbl, orderSeg);
        view.cfgOrderRefs = { pctTopBtn, priceTopBtn };

        const tok24Row = document.createElement('div');
        tok24Row.className = 'xxbb-sb-cfg-24h';
        tok24Row.setAttribute('data-xxbb-sb-part', 'cfg-24h-toggles');
        const mk24Btn = (optKey, text, handler) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'xxbb-sb-cfg-24h-btn';
          b.setAttribute('data-action', 'opt');
          b.setAttribute('data-opt', optKey);
          b.dataset.opt = optKey;
          b.textContent = text;
          b.setAttribute('aria-pressed', String(currentOpts?.[optKey] !== false));
          b.addEventListener('click', e => {
            if (e?.isTrusted === false) return;
            e?.stopPropagation?.();
            handler(currentOpts?.[optKey] === false);
          });
          return b;
        };
        const track24hBtn = mk24Btn('trackToken24h', zh ? '追踪 24h 涨跌' : 'Track 24h %', applyTrackToken24hChoice);
        const header24hBtn = mk24Btn('headerToken24h', zh ? '代币栏 24h 涨跌' : 'Header 24h %', applyHeaderToken24hChoice);
        tok24Row.append(track24hBtn, header24hBtn);
        view.cfg24hRefs = { trackBtn: track24hBtn, headerBtn: header24hBtn };

        view.configBox.append(titleRow, checks, widthRow, bgRow, buildCfgFontBox(view), orderRow, tok24Row);
      }
      syncCfgBgControls(view, cleanBg, zh);
      syncCfgFontControls(view, col, zh);
      if (view.cfgOrderRefs) {
        view.cfgOrderRefs.pctTopBtn.setAttribute('aria-pressed', String(!priceTop));
        view.cfgOrderRefs.priceTopBtn.setAttribute('aria-pressed', String(priceTop));
      }
      if (view.cfg24hRefs) {
        view.cfg24hRefs.trackBtn.textContent = zh ? '追踪 24h 涨跌' : 'Track 24h %';
        view.cfg24hRefs.trackBtn.setAttribute('aria-pressed', String(currentOpts?.trackToken24h !== false));
        view.cfg24hRefs.headerBtn.textContent = zh ? '代币栏 24h 涨跌' : 'Header 24h %';
        view.cfg24hRefs.headerBtn.setAttribute('aria-pressed', String(currentOpts?.headerToken24h !== false));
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
      if (feedBaseKey(fk) !== 'track') {
        view.stickyAutoTrackChain = '';
        view.renderedDataChain = '';
      }
      const cacheMeta = {};
      const cached = getColDisplayCache(col, cacheMeta);
      if (cached && cached.length) {
        renderItemsIntoView(view, col, cached, '', [], cacheMeta);
      } else {
        const unauth = isBasedbotUnauthenticated(typeof document !== 'undefined' ? document : null);
        const isLoadingNow = loadingFeeds.has(scopeKey)
          || (fk === 'twitter_mine' && (apiInFlight.has('tw:twitter_mine') || Boolean(twitterMineRetryTimer) || (!lastFollowedMeSyncAt && !lastAuthoritativeEmptyAt)));
        const hasFollowedMine = fk === 'twitter_mine'
          ? (readBasedbotFollowedXHandles().handles.length > 0)
          : false;
        const defaultEmpty = (fk === 'twitter_mine' && !hasFollowedMine && !isLoadingNow)
          ? (zh ? '暂无已关注的推特动态' : 'No followed X posts')
          : ((fk !== 'trending' && fk !== 'recent' && fk !== 'twitter' && unauth)
            ? (zh ? '请先点击页面右上角「连接」登录钱包以加载实时数据' : 'Connect wallet ("连接" / Connect) to load feed')
            : (zh ? ('正在读取 BasedBot ' + activeFeed.zh + '…') : ('Loading BasedBot ' + activeFeed.en + '…')));
        const rawEmptyMsg = feedEmptyMsg.get(scopeKey) || '';
        const suppressStaleMineEmpty = fk === 'twitter_mine' && isLoadingNow && (!rawEmptyMsg || /暂无已关注的推特动态|No followed X posts/i.test(rawEmptyMsg));
        renderItemsIntoView(view, col, [], suppressStaleMineEmpty ? defaultEmpty : (rawEmptyMsg || defaultEmpty));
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
      const scopedFromAll = colChain === 'all' && base !== 'trending' && cch !== 'all';
      if (!exactMatch && !autoAllMatch && !scopedFromAll) continue;
      const view = colViews.get(col.id);
      if (view) {
        let scopedItems = (cch !== 'all' && colChain === 'all') ? filterItemsByBasedbotChain(items, cch) : items;
        if (scopedFromAll) {
          const chainExisting = getCache(cch, cfk);
          if (!scopedItems.length) {
            if (chainExisting?.length) {
              scopedItems = chainExisting;
            } else if (base === 'track' && (loadingFeeds.has(scopeIdFor(cch, cfk)) || apiInFlight.has('tr:' + scopeIdFor(cch, cfk)) || view.renderedDataChain === cch)) {
              continue;
            } else if (!autoAllMatch) {
              continue;
            }
          } else if (chainExisting?.length && (base === 'track' || base === 'monitor')) {
            scopedItems = mergeStreamItems(chainExisting, scopedItems, cacheCapForFeed(cfk), { chain: cch }).items;
          }
        }
        const renderList = (scopedItems.length || !autoAllMatch) ? scopedItems : items;
        renderItemsIntoView(view, col, renderList, emptyMsg, newKeys, {
          sourceChain: (renderList === items && colChain === 'all') ? 'all' : cch
        });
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
    let lastTs = 0;
    for (let i = prev.length - 1; i >= 0; i--) {
      const ts = Number(prev[i]?.tsMs) || 0;
      if (ts > 0) { lastTs = ts; break; }
    }
    const beforeStr = lastTs ? new Date(lastTs).toISOString() : '';
    if (!beforeStr) { st.ended = true; return; }
    st.loading = true;
    st.lastTriggerAt = now;
    fetchBasedbotTrackApi(colChain, beforeStr).then(res => {
      st.loading = false;
      if (!res.ok || !res.items.length) { st.ended = true; return; }
      const { items: merged } = mergeStreamItems(prev, res.items, cacheCapForFeed(fk), { appendOlder: true, chain: colChain });
      if (merged.length <= prev.length || res.hasMore === false) st.ended = true;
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

  function mergeFavItems(nativeFav, domFav, opts = null) {
    const byKey = new Map();
    const nativeKeys = new Set();
    const nativeArr = filterTombstonedFavItems(Array.isArray(nativeFav) ? nativeFav : []);
    const domArr = filterTombstonedFavItems(Array.isArray(domFav) ? domFav : []);
    for (const it of nativeArr) {
      if (!it || typeof it !== 'object') continue;
      const k = String(it.id || it.href || '').toLowerCase();
      if (!k) continue;
      nativeKeys.add(k);
      const prev = byKey.get(k);
      byKey.set(k, prev ? enrichTokenItem(mergeTokenRecordFields(prev, it)) : enrichTokenItem(it));
    }
    for (const it of domArr) {
      if (!it || typeof it !== 'object') continue;
      const k = String(it.id || it.href || '').toLowerCase();
      if (!k) continue;
      const prev = byKey.get(k);
      byKey.set(k, prev ? enrichTokenItem(mergeTokenRecordFields(prev, it)) : enrichTokenItem(it));
    }
    const existingRaw = memCache.get('all:fav');
    const existing = filterTombstonedFavItems(Array.isArray(existingRaw) ? existingRaw : []);
    if (!Array.isArray(existing) || !existing.length) {
      return [...byKey.values()];
    }
    const allowDropMissing = opts?.preserveExisting === false || canShrinkFavCache(nativeArr, opts);
    const ordered = [];
    const used = new Set();
    for (const k of nativeKeys) {
      if (byKey.has(k) && !used.has(k)) {
        ordered.push(byKey.get(k));
        used.add(k);
      }
    }
    for (const it of existing) {
      const k = String(it?.id || it?.href || '').toLowerCase();
      if (!k || used.has(k)) continue;
      if (byKey.has(k)) {
        ordered.push(byKey.get(k));
        used.add(k);
      } else if (!allowDropMissing) {
        ordered.push(enrichTokenItem(it));
        used.add(k);
      }
    }
    for (const [k, val] of byKey.entries()) {
      if (!used.has(k)) {
        ordered.push(val);
        used.add(k);
      }
    }
    return ordered;
  }

  async function triggerColFeedLoad(colOrKey, force = false, explicitChain = '', loadOpts = null) {
    if (isBasedbotTapDisabled()) return;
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
          apiFailCountByScope.set(scopeKey, 0);
          cleanupFeederFrame(base + ':' + (colChain || 'all'));
          feedEmptyMsg.delete(scopeKey);
          saveCache(colChain, fk, res.items);
          if (isDomConnected(dock)) syncViewsForScope(fk, colChain, res.items);
          return;
        }
        const domItems = readBasedbotTrendingDom(typeof document !== 'undefined' ? document : null, colChain);
        if (domItems.length) {
          apiFailCountByScope.set(scopeKey, 0);
          cleanupFeederFrame(base + ':' + (colChain || 'all'));
          feedEmptyMsg.delete(scopeKey);
          saveCache(colChain, fk, domItems);
          if (isDomConnected(dock)) syncViewsForScope(fk, colChain, domItems);
          return;
        }
        if (!res.ok) {
          apiFailCountByScope.set(scopeKey, (apiFailCountByScope.get(scopeKey) || 0) + 1);
          maybeScheduleFallbackFeederFrame(base, colChain, scopeKey);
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
          apiFailCountByScope.set(scopeKey, 0);
          cleanupFeederFrame(base + ':' + (colChain || 'all'));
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
          apiFailCountByScope.set(scopeKey, 0);
          cleanupFeederFrame(base + ':' + (colChain || 'all'));
          feedEmptyMsg.delete(scopeKey);
          saveCache(colChain, fk, domItems);
          if (isDomConnected(dock)) syncViewsForScope(fk, colChain, domItems);
          enrichTokensPostApi(domItems, tf).then(enriched => {
            saveCache(colChain, fk, enriched);
            if (isDomConnected(dock)) syncViewsForScope(fk, colChain, enriched);
          }).catch(() => {});
          return;
        }
        if (!res.ok) {
          apiFailCountByScope.set(scopeKey, (apiFailCountByScope.get(scopeKey) || 0) + 1);
          maybeScheduleFallbackFeederFrame(base, colChain, scopeKey);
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
          triggerColFeedLoad(colOrKey, true, explicitChain, loadOpts);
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
        const docRef = typeof document !== 'undefined' ? document : null;
        const historyAll = readNativeTrackerHistory('all');
        let domItems = readBasedbotTrackDom(docRef, colChain);
        if (!domItems.length) {
          const frame = framesByUrl.get('track:' + (colChain || 'all'));
          try {
            if (frame?.contentDocument) domItems = readBasedbotTrackDom(frame.contentDocument, colChain);
          } catch {}
        }
        const apiItems = (res.ok && Array.isArray(res.items)) ? res.items : [];
        const allIncoming = [];
        if (apiItems.length) allIncoming.push(...apiItems);
        if (historyAll.length) allIncoming.push(...historyAll);
        if (domItems.length) allIncoming.push(...domItems);

        if (allIncoming.length) {
          apiFailCountByScope.set(scopeKey, 0);
          cleanupFeederFrame(base + ':' + (colChain || 'all'));
          const prevAll = getCache('all', fk) || [];
          const { items: mergedAll, newKeys: allNewKeys } = mergeStreamItems(prevAll, allIncoming, cacheCapForFeed(fk), {});
          if (mergedAll.length) {
            saveCache('all', fk, mergedAll, { immediate: colChain === 'all' });
          }
          if (colChain === 'all') {
            feedEmptyMsg.delete(scopeKey);
            if (isDomConnected(dock)) syncViewsForScope(fk, 'all', mergedAll, '', allNewKeys);
            return;
          }
          const scopedIncoming = filterItemsByBasedbotChain(allIncoming, colChain);
          if (scopedIncoming.length) {
            feedEmptyMsg.delete(scopeKey);
            const prevScoped = getCache(colChain, fk) || [];
            const { items: mergedScoped, newKeys } = mergeStreamItems(prevScoped, scopedIncoming, cacheCapForFeed(fk), { chain: colChain });
            saveCache(colChain, fk, mergedScoped);
            if (isDomConnected(dock)) {
              syncViewsForScope(fk, colChain, mergedScoped, '', newKeys);
              if (mergedAll.length) syncViewsForScope(fk, 'all', mergedAll, '', allNewKeys);
            }
            return;
          }
          if (isDomConnected(dock) && mergedAll.length) {
            syncViewsForScope(fk, 'all', mergedAll, '', allNewKeys);
          }
        }
        if (!res.ok && !allIncoming.length) {
          apiFailCountByScope.set(scopeKey, (apiFailCountByScope.get(scopeKey) || 0) + 1);
          maybeScheduleFallbackFeederFrame(base, colChain, scopeKey);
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
          } else if (colChain !== 'all' && !getCache(colChain, fk)?.length) {
            for (const c of getCols()) {
              if (!c.collapsed && feedKeyForCol(c) === fk && resolveColEffectiveChain(c) === colChain && cleanColChainFilter(c.chainFilter) !== 'auto') {
                const v = colViews.get(c.id);
                if (v) renderItemsIntoView(v, c, [], '');
              }
            }
          }
        }
      }).finally(() => {
        apiInFlight.delete(apiKey);
        if (apiPendingRerun.delete(apiKey) && isDomConnected(dock) && !(typeof document !== 'undefined' && document.hidden)) {
          triggerColFeedLoad(colOrKey, true, explicitChain, loadOpts);
        }
      });
      apiInFlight.set(apiKey, p);
      return;
    }

    if (base === 'fav') {
      const nativeFav = readNativeBasedbotWatchlist();
      const domFav = readBasedbotFavDom(typeof document !== 'undefined' ? document : null, 'all');
      const allowShrinkNow = canShrinkFavCache(nativeFav);
      if (nativeFav.length > 0 || lastNativeFavCount > 0) lastNativeFavCount = nativeFav.length;
      const combined = mergeFavItems(nativeFav, domFav, { preserveExisting: !allowShrinkNow, allowShrink: allowShrinkNow });
      if (combined.length) {
        feedEmptyMsg.delete(scopeKey);
        clearPerChainFavCaches();
        saveCache('all', fk, combined);
        if (isDomConnected(dock)) syncViewsForScope(fk, 'all', combined);
        lastEnrichAt.set(scopeKey + ':' + tf, Date.now());
        enrichTokensPostApi(combined, tf).then(enriched => {
          if (!Array.isArray(enriched) || !enriched.length) return;
          const n2 = readNativeBasedbotWatchlist();
          const allow2 = canShrinkFavCache(n2);
          if (n2.length > 0 || lastNativeFavCount > 0) lastNativeFavCount = n2.length;
          const curFav = mergeFavItems(
            n2,
            readBasedbotFavDom(typeof document !== 'undefined' ? document : null, 'all'),
            { preserveExisting: !allow2, allowShrink: allow2 }
          );
          const nextFav = curFav.length
            ? mergeFavItems(curFav, enriched, { preserveExisting: !allow2, allowShrink: allow2 })
            : enriched;
          if (nextFav.length) {
            clearPerChainFavCaches();
            saveCache('all', fk, nextFav);
            if (isDomConnected(dock)) syncViewsForScope(fk, 'all', nextFav);
          }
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
      if (apiInFlight.has(apiKey)) {
        if (force) apiPendingRerun.add(apiKey);
        return;
      }
      if (force && !loadOpts?.isRetry && subKey === 'mine') {
        if (twitterMineRetryTimer) {
          clearTimeout(twitterMineRetryTimer);
          twitterMineRetryTimer = 0;
        }
        twitterMineRetryCount = 0;
      }
      const twScope = scopeIdFor('all', fk);
      loadingFeeds.add(twScope);
      const p = fetchBasedbotTwitterApi(subKey, '', { force }).then(res => {
        loadingFeeds.delete(twScope);
        if (res.ok && res.items.length) {
          apiFailCountByScope.set(twScope, 0);
          cleanupFeederFrame('twitter:all');
          if (subKey === 'mine') twitterMineRetryCount = 0;
          feedEmptyMsg.delete(twScope);
          const st = getLoadMoreState(twScope);
          st.cursor = res.nextCursor || '';
          st.ended = !st.cursor;
          const rawPrev = getCache('all', fk) || [];
          const prev = subKey === 'mine' ? filterTwitterMineItems(rawPrev) : rawPrev;
          const { items: merged, newKeys } = mergeStreamItems(prev, res.items, cacheCapForFeed(fk), {});
          saveCache('all', fk, merged);
          if (isDomConnected(dock)) syncViewsForScope(fk, 'all', merged, '', newKeys);
          return;
        }
        if (subKey === 'mine') {
          let domTw = readBasedbotTwitterDom(typeof document !== 'undefined' ? document : null, 'twitter_mine');
          if (!domTw.length) {
            const twFrame = framesByUrl.get('twitter:all');
            try {
              if (twFrame?.contentDocument) domTw = readBasedbotTwitterDom(twFrame.contentDocument, 'twitter_mine');
            } catch {}
          }
          if (domTw.length) {
            apiFailCountByScope.set(twScope, 0);
            cleanupFeederFrame('twitter:all');
            twitterMineRetryCount = 0;
            feedEmptyMsg.delete(twScope);
            const prev = getCache('all', fk) || [];
            const { items: merged, newKeys } = mergeStreamItems(prev, domTw, cacheCapForFeed(fk), {});
            saveCache('all', fk, merged);
            if (isDomConnected(dock)) syncViewsForScope(fk, 'all', merged, '', newKeys);
            return;
          }
          if (!res.ok && !res.confirmedEmpty) {
            const remaining = filterTwitterMineItems(getCache('all', fk) || []);
            if (remaining.length) {
              twitterMineRetryCount = 0;
              feedEmptyMsg.delete(twScope);
              if (isDomConnected(dock)) syncViewsForScope(fk, 'all', remaining);
              return;
            }
            if (isDomConnected(dock)) {
              const retryDelays = [600, 1200, 2000, 3000];
              if (twitterMineRetryCount < retryDelays.length && typeof setTimeout === 'function') {
                if (!twitterMineRetryTimer) {
                  const delay = retryDelays[twitterMineRetryCount++];
                  twitterMineRetryTimer = setTimeout(() => {
                    twitterMineRetryTimer = 0;
                    if (isDomConnected(dock) && !(typeof document !== 'undefined' && document.hidden)) {
                      const activeMine = getCols().find(c => !c.collapsed && feedKeyForCol(c) === 'twitter_mine');
                      if (activeMine) triggerColFeedLoad(activeMine, true, '', { isRetry: true });
                    }
                  }, delay);
                  if (typeof twitterMineRetryTimer?.unref === 'function') twitterMineRetryTimer.unref();
                }
                const reconnMsg = zh ? '正在重连 BasedBot 推特…' : 'Reconnecting X Feed…';
                feedEmptyMsg.set(twScope, reconnMsg);
                syncViewsForScope(fk, 'all', [], reconnMsg);
                return;
              }
              const syncMsg = zh ? 'BasedBot 推特同步失败，点击刷新重试' : 'X Feed sync failed — click refresh to retry';
              if (feedEmptyMsg.get(twScope) !== syncMsg) {
                feedEmptyMsg.set(twScope, syncMsg);
                syncViewsForScope(fk, 'all', [], syncMsg);
              }
            }
            return;
          }
          if (res.confirmedEmpty) {
            twitterMineRetryCount = 0;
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
        if (!res.ok) {
          apiFailCountByScope.set(twScope, (apiFailCountByScope.get(twScope) || 0) + 1);
          maybeScheduleFallbackFeederFrame('twitter', 'all', twScope);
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
      }).finally(() => {
        apiInFlight.delete(apiKey);
        if (apiPendingRerun.delete(apiKey) && isDomConnected(dock) && !(typeof document !== 'undefined' && document.hidden)) {
          triggerColFeedLoad(colOrKey, true, explicitChain, loadOpts);
        }
      });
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
    const missingHeaderVisual = Boolean(
      (liveHeaderTok.avatar && !isNonEmptyVal(existingMeta?.avatar))
      || (liveHeaderTok.launchpad && !isNonEmptyVal(existingMeta?.launchpad))
      || (liveHeaderTok.launchpadIcon && !isNonEmptyVal(existingMeta?.launchpadIcon))
    );
    if (!prevDom) {
      lastDomHeaderByKey.set(hKey, {
        mc: liveHeaderTok.mc || '',
        pct5m: liveHeaderTok.pct5m || '',
        pct1h: liveHeaderTok.pct1h || '',
        pct24h: liveHeaderTok.pct24h || '',
        avatar: liveHeaderTok.avatar || '',
        launchpad: liveHeaderTok.launchpad || '',
        launchpadIcon: liveHeaderTok.launchpadIcon || ''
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
      if (!fillTok.mc && !fillTok.pct5m && !fillTok.pct1h && !fillTok.pct24h && !missingHeaderVisual) return false;
      mergeParsedIntoTokenMeta([fillTok], { includePct: true });
      return true;
    }
    const mcChanged = Boolean(liveHeaderTok.mc && liveHeaderTok.mc !== prevDom.mc);
    const p5Changed = Boolean(liveHeaderTok.pct5m && liveHeaderTok.pct5m !== prevDom.pct5m);
    const p1Changed = Boolean(liveHeaderTok.pct1h && liveHeaderTok.pct1h !== prevDom.pct1h);
    const p24Changed = Boolean(liveHeaderTok.pct24h && liveHeaderTok.pct24h !== prevDom.pct24h);
    const avChanged = Boolean(liveHeaderTok.avatar && (liveHeaderTok.avatar !== prevDom.avatar || !isNonEmptyVal(existingMeta?.avatar)));
    const lpChanged = Boolean(liveHeaderTok.launchpad && (liveHeaderTok.launchpad !== prevDom.launchpad || !isNonEmptyVal(existingMeta?.launchpad)));
    const lpIconChanged = Boolean(liveHeaderTok.launchpadIcon && (liveHeaderTok.launchpadIcon !== prevDom.launchpadIcon || !isNonEmptyVal(existingMeta?.launchpadIcon)));
    if (!mcChanged && !p5Changed && !p1Changed && !p24Changed && !avChanged && !lpChanged && !lpIconChanged) return false;
    lastDomHeaderByKey.set(hKey, {
      mc: liveHeaderTok.mc || prevDom.mc || '',
      pct5m: liveHeaderTok.pct5m || prevDom.pct5m || '',
      pct1h: liveHeaderTok.pct1h || prevDom.pct1h || '',
      pct24h: liveHeaderTok.pct24h || prevDom.pct24h || '',
      avatar: liveHeaderTok.avatar || prevDom.avatar || '',
      launchpad: liveHeaderTok.launchpad || prevDom.launchpad || '',
      launchpadIcon: liveHeaderTok.launchpadIcon || prevDom.launchpadIcon || ''
    });
    const deltaTok = {
      ...liveHeaderTok,
      avatar: avChanged ? liveHeaderTok.avatar : '',
      launchpad: lpChanged ? liveHeaderTok.launchpad : '',
      launchpadIcon: lpIconChanged ? liveHeaderTok.launchpadIcon : '',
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

  function syncApiCachedWithLiveDom(base, fk, colChain, doc, apiCached) {
    if (!Array.isArray(apiCached) || !apiCached.length) return false;
    let domItems = FEEDS[base]?.read?.(doc, colChain, fk, { raw: true }) || [];
    if (!domItems.length) {
      const fbFrame = framesByUrl.get(base + ':' + (colChain || 'all'));
      try {
        if (fbFrame?.contentDocument) domItems = FEEDS[base]?.read?.(fbFrame.contentDocument, colChain, fk, { raw: true }) || [];
      } catch {}
    }
    if (domItems.length) {
      mergeDomScrapedItemsToMeta(domItems, base === 'monitor' ? 'mondom' : 'trenddom');
    }
    const domByKey = new Map();
    for (const d of domItems) {
      const k = String(d?.id || d?.href || '').toLowerCase();
      if (k && !domByKey.has(k)) domByKey.set(k, d);
    }
    const domMergedForMeta = [];
    const byId = new Map();
    let changed = false;
    const nextCached = apiCached.map(it => {
      let en = enrichTokenItem(it);
      if (
        en.avatar !== it.avatar || en.fallbackAvatar !== it.fallbackAvatar
        || en.launchpad !== it.launchpad || en.launchpadIcon !== it.launchpadIcon
        || en.mc !== it.mc || en.price !== it.price
        || en.pct24h !== it.pct24h || en.pct1h !== it.pct1h || en.pct5m !== it.pct5m
        || en.pct !== it.pct || en.title !== it.title
      ) {
        changed = true;
      }
      const k = String(en.id || en.href || '').toLowerCase();
      const domHit = k ? domByKey.get(k) : null;
      if (domHit) {
        const nextEn = { ...en };
        let domChanged = false;
        const applyField = (prop, numProp) => {
          const val = domHit[prop];
          if (isNonEmptyVal(val) && val !== en[prop]) {
            nextEn[prop] = val;
            if (numProp && Number.isFinite(domHit[numProp])) nextEn[numProp] = domHit[numProp];
            domChanged = true;
          }
        };
        applyField('mc', 'mcNum');
        applyField('price', 'priceNum');
        applyField('pct24h', 'pct24hNum');
        applyField('pct1h', null);
        applyField('pct5m', null);
        applyField('pct', null);
        if (Array.isArray(domHit.pcts) && domHit.pcts.length) {
          const prevPcts = Array.isArray(en.pcts) ? en.pcts.join('|') : '';
          if (domHit.pcts.join('|') !== prevPcts) {
            nextEn.pcts = domHit.pcts.slice();
            if (Array.isArray(domHit.pctNums)) nextEn.pctNums = domHit.pctNums.slice();
            domChanged = true;
          }
        }
        if (isNonEmptyVal(domHit.title) && (!en.title || en.title === shortAddr(en.id || '')) && domHit.title !== en.title) {
          nextEn.title = domHit.title;
          domChanged = true;
        }
        if (domChanged) {
          const pctRef = String(nextEn.pct24h || nextEn.pct || '');
          if (pctRef) nextEn.down = pctRef.startsWith('-');
          en = nextEn;
          domMergedForMeta.push({
            chain: nextEn.chain,
            addr: nextEn.addr,
            title: nextEn.title,
            mc: nextEn.mc,
            price: nextEn.price,
            ...(Number.isFinite(nextEn.priceNum) && nextEn.priceNum > 0 ? { priceNum: nextEn.priceNum } : {}),
            pct24h: nextEn.pct24h,
            ...(Number.isFinite(nextEn.pct24hNum) ? { pct24hNum: nextEn.pct24hNum } : {}),
            pct1h: nextEn.pct1h,
            pct5m: nextEn.pct5m,
            pct: nextEn.pct
          });
          changed = true;
        }
      }
      if (k) byId.set(k, en);
      return en;
    });
    if (domMergedForMeta.length) {
      mergeParsedIntoTokenMeta(domMergedForMeta, { includePct: true });
    }
    if (domItems.length) {
      const newFromDom = [];
      for (const d of domItems) {
        const k = String(d?.id || d?.href || '').toLowerCase();
        if (!k || byId.has(k)) continue;
        byId.set(k, d);
        newFromDom.push(d);
      }
      if (newFromDom.length) {
        changed = true;
        if (base === 'monitor') nextCached.unshift(...newFromDom);
        else nextCached.push(...newFromDom);
      }
    }
    if (changed) {
      saveCache(colChain, fk, nextCached, { immediate: false });
      if (isDomConnected(dock)) syncViewsForScope(fk, colChain, nextCached);
    }
    return changed;
  }

  function syncFromLiveMainDom() {
    if (isBasedbotTapDisabled() || typeof document === 'undefined' || document.hidden || !isDomConnected(dock)) return false;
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
      const nativeFav = readNativeBasedbotWatchlist();
      const allowShrinkNow = canShrinkFavCache(nativeFav);
      if (nativeFav.length > 0 || lastNativeFavCount > 0) lastNativeFavCount = nativeFav.length;
      if (domFav.length || nativeFav.length) {
        const combined = mergeFavItems(nativeFav, domFav, { preserveExisting: !allowShrinkNow, allowShrink: allowShrinkNow });
        if (combined.length) {
          clearPerChainFavCaches();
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
      const apiCached = (base !== 'track' && base !== 'twitter' && (lastApiPollAt.get(scopeKey) || 0) > 0)
        ? getCache(colChain, fk)
        : null;
      if (apiCached?.length) {
        if (syncApiCachedWithLiveDom(base, fk, colChain, doc, apiCached)) changed = true;
        continue;
      }
      let domItems = FEEDS[base]?.read?.(doc, colChain, fk) || [];
      if (base === 'track') {
        const historyAll = readNativeTrackerHistory('all');
        if (historyAll.length) domItems = [...historyAll, ...domItems];
      }
      if (domItems.length) {
        if (base === 'track' || base === 'twitter') {
          if (base === 'track' && colChain !== 'all') {
            const prevAllDom = getCache('all', fk) || [];
            const { items: mergedAllDom } = mergeStreamItems(prevAllDom, domItems, cacheCapForFeed(fk), {});
            saveCache('all', fk, mergedAllDom, { immediate: false });
          }
          const scopedDom = (base === 'track' && colChain !== 'all') ? filterItemsByBasedbotChain(domItems, colChain) : domItems;
          if (scopedDom.length) {
            const prev = getCache(colChain, fk) || [];
            const { items: merged, newKeys } = mergeStreamItems(prev, scopedDom, cacheCapForFeed(fk), colChain !== 'all' ? { chain: colChain } : {});
            saveCache(colChain, fk, merged, { immediate: false });
            syncViewsForScope(fk, colChain, merged, '', newKeys);
          }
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
    if (isBasedbotTapDisabled() || liveMainSyncTimer || typeof setTimeout !== 'function') return;
    liveMainSyncTimer = setTimeout(() => {
      liveMainSyncTimer = 0;
      syncFromLiveMainDom();
    }, 24);
    if (typeof liveMainSyncTimer?.unref === 'function') liveMainSyncTimer.unref();
  }

  function pollAll(onlyBase = '') {
    if (isBasedbotTapDisabled() || typeof document === 'undefined' || document.hidden || !isDomConnected(dock)) return;
    const targetBase = typeof onlyBase === 'string' ? onlyBase : '';
    const doc = document;
    const now = Date.now();

    if (!targetBase && syncDomHeaderMetaIfChanged(doc)) {
      refreshAllOpenTokenViews();
    }

    for (const col of getCols()) {
      if (col.collapsed) continue;
      const fk = feedKeyForCol(col);
      const base = feedBaseKey(fk);
      if (targetBase && base !== targetBase) continue;
      const colChain = resolveColEffectiveChain(col);
      const scopeKey = scopeIdFor(colChain, fk);
      if (base === 'recent' || base === 'fav') {
        const tf = normalizeTokSortSpec(col?.tokSort).period;
        let items;
        if (base === 'recent') {
          items = readBasedbotRecent(colChain);
        } else {
          const nativeFav = readNativeBasedbotWatchlist();
          const allowShrinkNow = canShrinkFavCache(nativeFav);
          if (nativeFav.length > 0 || lastNativeFavCount > 0) lastNativeFavCount = nativeFav.length;
          items = mergeFavItems(nativeFav, readBasedbotFavDom(doc, 'all'), { preserveExisting: !allowShrinkNow, allowShrink: allowShrinkNow });
        }
        const cacheChain = base === 'fav' ? 'all' : colChain;
        if (items.length) {
          if (base === 'fav') clearPerChainFavCaches();
          saveCache(cacheChain, fk, items);
          syncViewsForScope(fk, cacheChain, items);
          const enrichKey = scopeKey + ':' + tf;
          const needsRefresh = items.some(it => resolveTokenDisplayPct(it, tf).missing || !isTokenMetaFresh(it, now));
          if (needsRefresh && (now - (lastEnrichAt.get(enrichKey) || 0) >= 15000)) {
            lastEnrichAt.set(enrichKey, now);
            enrichTokensPostApi(items, tf).then(enriched => {
              if (!Array.isArray(enriched) || !enriched.length) return;
              let finalItems = enriched;
              if (base === 'fav') {
                const n2 = readNativeBasedbotWatchlist();
                const allow2 = canShrinkFavCache(n2);
                if (n2.length > 0 || lastNativeFavCount > 0) lastNativeFavCount = n2.length;
                const curFav = mergeFavItems(
                  n2,
                  readBasedbotFavDom(typeof document !== 'undefined' ? document : null, 'all'),
                  { preserveExisting: !allow2, allowShrink: allow2 }
                );
                if (curFav.length) finalItems = mergeFavItems(curFav, enriched, { preserveExisting: !allow2, allowShrink: allow2 });
                clearPerChainFavCaches();
              }
              if (finalItems.length) {
                saveCache(cacheChain, fk, finalItems);
                if (isDomConnected(dock)) syncViewsForScope(fk, cacheChain, finalItems);
              }
            }).catch(() => {});
          }
        }
      } else {
        const lastAt = lastApiPollAt.get(scopeKey) || 0;
        const apiCached = getCache(colChain, fk);
        const preserveApiRows = base !== 'track' && base !== 'twitter' && lastAt > 0 && Boolean(apiCached?.length);
        let domItems = preserveApiRows ? [] : (FEEDS[base]?.read?.(doc, colChain, fk) || []);
        if (!domItems.length && !preserveApiRows) {
          const frameKey = base + ':' + (colChain || 'all');
          const f = framesByUrl.get(frameKey);
          try {
            if (f?.contentDocument) domItems = FEEDS[base]?.read?.(f.contentDocument, colChain, fk) || [];
          } catch {}
        } else if (preserveApiRows) {
          syncApiCachedWithLiveDom(base, fk, colChain, doc, apiCached);
        }
        if (base === 'track') {
          const historyAll = readNativeTrackerHistory('all');
          if (historyAll.length) domItems = [...historyAll, ...domItems];
        }
        if (domItems.length) {
          if (base === 'track' || base === 'twitter') {
            if (base === 'track' && colChain !== 'all') {
              const prevAllDom = getCache('all', fk) || [];
              const { items: mergedAllDom } = mergeStreamItems(prevAllDom, domItems, cacheCapForFeed(fk), {});
              saveCache('all', fk, mergedAllDom, { immediate: false });
            }
            const scopedDom = (base === 'track' && colChain !== 'all') ? filterItemsByBasedbotChain(domItems, colChain) : domItems;
            if (scopedDom.length) {
              const prev = getCache(colChain, fk) || [];
              const { items: merged, newKeys } = mergeStreamItems(prev, scopedDom, cacheCapForFeed(fk), colChain !== 'all' ? { chain: colChain } : {});
              saveCache(colChain, fk, merged, { immediate: false });
              syncViewsForScope(fk, colChain, merged, '', newKeys);
            }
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
    ensureFactoryRegistryFromStorage();
    if (factoryRegistryMap.size === 0 && !factoryApiFetchInFlight && (!lastFactoryApiFetchAt || (now - lastFactoryApiFetchAt) >= 60000)) {
      const hasOpenTokenCol = getCols().some(c => !c.collapsed && TOKEN_FEED_SET.has(feedBaseKey(feedKeyForCol(c))));
      if (hasOpenTokenCol && typeof setTimeout === 'function') {
        const t = setTimeout(() => { ensureFactoryRegistryFromApi(); }, 0);
        if (typeof t?.unref === 'function') t.unref();
      }
    }
  }

  function stopAgeTimer() {
    if (ageClock) { clearInterval(ageClock); ageClock = 0; }
  }
  function startAgeTimer() {
    if (isBasedbotTapDisabled() || ageClock || typeof setInterval !== 'function') return;
    ageClock = setInterval(() => {
      if (isBasedbotTapDisabled() || typeof document === 'undefined' || document.hidden || !isDomConnected(dock)) return;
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
      const reparentAt = Date.now();
      const savedScrolls = [];
      for (const [, v] of colViews.entries()) {
        if (!v?.list) continue;
        cancelReparentRestore(v);
        const top = (Number(v.list.scrollTop) || 0) || (Number(v.savedScrollTop) || 0);
        v.lastDockReparentAt = reparentAt;
        if (top > 0) v.savedScrollTop = top;
        savedScrolls.push([v, top]);
      }
      host.insertBefore(dock, host.firstChild);
      for (const [v, top] of savedScrolls) {
        if (top <= 0) continue;
        v.list.scrollTop = top;
        const applyRestore = () => {
          if (!isDomConnected(v.list) || (v.lastWheelAt || 0) > reparentAt || !v.savedScrollTop) return false;
          if ((Number(v.list.scrollTop) || 0) !== v.savedScrollTop) {
            v.list.scrollTop = v.savedScrollTop;
          }
          return true;
        };
        if (typeof requestAnimationFrame === 'function') {
          v.reparentRestoreRafId = requestAnimationFrame(() => {
            v.reparentRestoreRafId = 0;
            if (!applyRestore()) return;
            v.reparentRestoreRafId = requestAnimationFrame(() => {
              v.reparentRestoreRafId = 0;
              applyRestore();
            });
          });
        }
        if (typeof setTimeout === 'function') {
          v.reparentRestoreTimer = setTimeout(() => {
            v.reparentRestoreTimer = 0;
            applyRestore();
          }, 80);
        }
      }
    }
    return true;
  }

  let twitterMineRetryTimer = 0;
  let twitterMineRetryCount = 0;

  function detachDock() {
    stopTimer();
    cancelBasedbotNativePoll();
    if (twitterMineRetryTimer) { clearTimeout(twitterMineRetryTimer); twitterMineRetryTimer = 0; }
    twitterMineRetryCount = 0;
    if (liveMainSyncTimer) { clearTimeout(liveMainSyncTimer); liveMainSyncTimer = 0; }
    if (track24hEnrichTimer) { clearTimeout(track24hEnrichTimer); track24hEnrichTimer = 0; }
    track24hEnrichInFlight = false;
    track24hPendingItems.clear();
    if (metricsEmitTimer) { clearTimeout(metricsEmitTimer); metricsEmitTimer = 0; }
    metricsEmitPendingKeys.clear();
    if (wsRefreshRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(wsRefreshRafId);
    }
    wsRefreshRafId = 0;
    pendingWsTouchedTokens.clear();
    if (cacheDirty) flushMemCacheNow();
    else if (persistTimer) { clearTimeout(persistTimer); persistTimer = 0; }
    cleanupFeederFrames();
    closeAllTrDrawers();
    clearDockHostMarkers();
    dock?.remove();
    dock = null;
    for (const v of colViews.values()) {
      cancelReparentRestore(v);
      if (v.anchorRafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(v.anchorRafId);
        v.anchorRafId = 0;
      }
    }
    colViews.clear();
  }

  function unmount(disconnectObs = false) {
    detachDock();
    activeChain = '';
    if (typeof document !== 'undefined' && document.documentElement?.hasAttribute?.('data-xxyy-basedbot-sidebar')) {
      document.documentElement.removeAttribute('data-xxyy-basedbot-sidebar');
    }
    if (disconnectObs || isBasedbotTapDisabled()) {
      if (routeObserver) {
        try { routeObserver.disconnect?.(); } catch {}
        routeObserver = null;
      }
      apiFailCountByScope.clear();
      lastApiPollAt.clear();
      lastLiveFeedAt.clear();
      loadingFeeds.clear();
    }
  }

  function ensureRouteObserver() {
    if (isBasedbotTapDisabled()) return;
    if (routeObserver || typeof MutationObserver !== 'function' || typeof document === 'undefined') return;
    const rootTarget = document.getElementById?.('__next') || document.body || document.documentElement;
    if (!rootTarget) return;
    routeObserver = new MutationObserver(records => {
      if (isBasedbotTapDisabled()) return;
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
    const prevFavNotes = (on && currentOpts?.favNotes && typeof currentOpts.favNotes === 'object') ? currentOpts.favNotes : null;
    currentOpts = opts || {};
    if (prevFavNotes && !('favNotes' in currentOpts)) {
      currentOpts = { ...currentOpts, favNotes: prevFavNotes };
    }

    if (!on || currentOpts?.enabled === false || isBasedbotTapDisabled()) {
      unmount(currentOpts?.enabled === false || isBasedbotTapDisabled());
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

    const detectedChain = detectBasedbotChain(path, search);
    const chain = normalizeBasedbotChainKey(detectedChain || activeChain || 'solana') || 'solana';
    const chainChanged = Boolean(activeChain && chain !== activeChain);
    activeChain = chain;
    const cols = getCols();
    if (chainChanged) {
      for (const col of cols) {
        const fk = feedKeyForCol(col);
        if (!isChainDependentFeed(fk) || cleanColChainFilter(col.chainFilter) !== 'auto') continue;
        const view = colViews.get(col.id);
        if (!view) continue;
        const bfk = feedBaseKey(fk);
        if (bfk === 'track' && view.stickyAutoTrackChain) continue;
        if (bfk === 'fav') {
          const cachedFav = getColDisplayCache({ ...col, chainFilter: 'auto' });
          if (cachedFav && cachedFav.length) continue;
        }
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
        const base = feedBaseKey(fk);
        const unpolledLive = (base === 'track' || base === 'monitor' || base === 'twitter') && !(lastApiPollAt.get(scopeIdFor(colChain, fk)) > 0);
        if (!getCache(colChain, fk)?.length || chainChanged || unpolledLive) {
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
    COL_BG_SWATCHES,
    cleanColBg,
    CHAIN_UNIT_COLORS,
    resolveChainUnitColor,
    fillAmountWithUnit,
    FONT_MIN,
    FONT_MAX,
    FONT_FIELDS,
    FONT_DEFAULTS,
    FONT_PRESET_A,
    FONT_PRESET_B,
    FONT_PRESETS,
    cleanColFonts,
    resolveColFontSizes,
    detectColFontPreset,
    applyColFontPresetLocal,
    computeFontScale,
    sanitizeWalletImageUrl,
    cleanWalletEmoji,
    resolveWalletAvatarSpec,
    formatCompactPriceUsd,
    parseUsdPriceNumber,
    normalizeBasedbotChainKey,
    detectBasedbotChain,
    unitForBasedbotChain,
    acceptedUnitsForBasedbotChain,
    filterItemsByBasedbotChain,
    recordDiscoveredChainId,
    sanitizeUrl,
    parseTokenHref,
    resolveBasedbotWalletHref,
    resolveTrackActionKey,
    normalizeTrackSide,
    parseTrackNativeAmount,
    filterTrackItems,
    normalizeTokSortSpec,
    resolveTokenDisplayPct,
    sortTokenItems,
    getFavOrderKey,
    applyFavManualOrder,
    mergeFavOrderAfterDrag,
    buildPinnedTopFavOrder,
    pinFavItemToTop,
    unfavoriteFavItem,
    getFavNoteKey,
    getFavNoteForItem,
    saveFavTokenNote,
    isFavTombstoned,
    clearFavTombstones,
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
    readBasedbotFavDom,
    readBasedbotTrackDom,
    readBasedbotTwitterDom,
    readNativeTrackerHistory,
    readBasedbotTrackedWallets,
    readNativeBasedbotWatchlist,
    resolveBasedbotTokenIcon,
    resolveBasedbotLaunchpad,
    ingestFactoryRegistry,
    cleanBasedbotDocTitle,
    basedbotTokenMeta,
    getToken24hPct,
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
    resolveColEffectiveChain,
    triggerColFeedLoad,
    getActiveChain: () => activeChain,
    getCache,
    saveCache,
    clearCache,
    pollAll,
    unmount,
    renderBasedbotSidebar
  };

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('message', ev => {
      if (isBasedbotTapDisabled()) return;
      const expectedOrigin = (typeof location !== 'undefined' && location.origin) ? location.origin : '';
      if (!expectedOrigin || expectedOrigin === 'null' || !ev || !ev.origin || ev.origin !== expectedOrigin) return;
      handleBasedbotTapMessage(ev.data, ev.source, ev.origin);
    });
    if (typeof document !== 'undefined' && typeof document.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      try { document.dispatchEvent(new CustomEvent('xxbb:tap-ready')); } catch {}
    }
    window.addEventListener('popstate', () => {
      if (isBasedbotTapDisabled()) return;
      if (typeof document !== 'undefined' && document.documentElement?.hasAttribute?.('data-xxyy-basedbot-sidebar')) {
        renderBasedbotSidebar(true, currentLang, currentOpts);
      }
    });
    window.addEventListener('hashchange', () => {
      if (isBasedbotTapDisabled()) return;
      if (typeof document !== 'undefined' && document.documentElement?.hasAttribute?.('data-xxyy-basedbot-sidebar')) {
        renderBasedbotSidebar(true, currentLang, currentOpts);
      }
    });
    window.addEventListener('pagehide', () => unmount(true));
    window.addEventListener('xxbb:tok-metrics-updated', ev => {
      if (isBasedbotTapDisabled() || !isDomConnected(dock) || (typeof document !== 'undefined' && document.hidden)) return;
      const keys = Array.isArray(ev?.detail?.keys) ? new Set(ev.detail.keys.filter(Boolean)) : null;
      syncOpenTrack24hCards(keys);
    });
    window.addEventListener('storage', ev => {
      if (isBasedbotTapDisabled()) return;
      if (!ev || ev.key === null || (typeof ev.key === 'string' && (ev.key.startsWith('trackerBoot:w:') || ev.key.startsWith('trackerBoot:g:')))) {
        invalidateTrackedWalletsCache();
      }
      if (!ev || ev.key === null || (typeof ev.key === 'string' && ev.key.startsWith('x_tracker_'))) {
        if (purgeUnfollowedFromTwitterMineCache() && isDomConnected(dock)) {
          const cleanedMine = getCache('all', 'twitter_mine') || [];
          syncViewsForScope('twitter_mine', 'all', cleanedMine, cleanedMine.length ? '' : (isZh() ? '暂无已关注的推特动态' : 'No followed X posts'));
        }
      }
      if (!ev || ev.key === null || ev.key === 'factory_registry_delta') {
        invalidateFactoryRegistryCache();
        if (ensureFactoryRegistryFromStorage(true) > 0) {
          refreshAllOpenTokenViews();
        }
      }
      if (!ev || ev.key === null || ev.key === METRICS_LS_KEY || (typeof ev.key === 'string' && ev.key.startsWith('tsnap:v1:'))) {
        if (isDomConnected(dock)) syncOpenTrack24hCards();
      }
    });
    window.addEventListener('pageshow', () => {
      if (isBasedbotTapDisabled()) return;
      if (typeof document !== 'undefined' && !document.hidden && document.documentElement?.hasAttribute?.('data-xxyy-basedbot-sidebar')) {
        renderBasedbotSidebar(true, currentLang, currentOpts);
      }
    });
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('click', e => {
      if (isBasedbotTapDisabled()) return;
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
      if (isBasedbotTapDisabled() || e?.key !== 'Escape') return;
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
      if (isBasedbotTapDisabled()) return;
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
