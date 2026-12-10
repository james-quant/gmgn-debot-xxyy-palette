/* Multi-column customizable Liquid Glass sidebar for DeBot (https://debot.ai).
   Supports Monitor (token-aggregated), Track (buy/sell + native chain-unit filters),
   Favorites, X/Twitter, Hot/Trending, and Recent (history_bar + 24h % change). */
(() => {
  const compact = s => (s || '').replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, '').replace(/\s+/g, ' ').trim();
  const leafTxt = n => compact(n && (n.textContent || n.innerText));
  const txt = n => compact(n && (n.innerText || n.textContent));
  const escapeRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const DEBOT_CHAIN_UNITS = {
    solana: 'SOL',
    sol: 'SOL',
    bsc: 'BNB',
    bnb: 'BNB',
    eth: 'ETH',
    ethereum: 'ETH',
    base: 'ETH',
    arbitrum: 'ETH',
    arb: 'ETH',
    robinhood: 'ETH',
    rbh: 'ETH',
    xlayer: 'OKB',
    okb: 'OKB',
    linea: 'ETH',
    zksync: 'ETH',
    zk: 'ETH',
    scroll: 'ETH',
    manta: 'ETH',
    optimism: 'ETH',
    op: 'ETH',
    blast: 'ETH',
    elysium: 'ELY/ETH',
    ely: 'ELY/ETH',
    lava: 'ELY/ETH',
    hyperevm: 'HYPE',
    hype: 'HYPE',
    hyperliquid: 'HYPE',
    pharos: 'PROS',
    pros: 'PROS',
    avax: 'AVAX',
    avalanche: 'AVAX',
    tron: 'TRX',
    trx: 'TRX',
    sui: 'SUI',
    ton: 'TON',
    polygon: 'POL',
    pol: 'POL',
    matic: 'POL',
    sonic: 'S',
    bera: 'BERA',
    berachain: 'BERA',
    monad: 'MON',
    mon: 'MON',
    arc: 'USDC',
    stable: 'USDT0',
    mantle: 'MNT',
    mnt: 'MNT'
  };

  const DEBOT_SUPPORTED_CHAINS = ['solana', 'bsc', 'base', 'eth', 'elysium', 'hyperevm', 'arbitrum', 'robinhood', 'xlayer', 'monad', 'arc', 'stable', 'pharos'];
  const DEBOT_CHAIN_LABELS = {
    auto: { zh: '随页', en: 'Auto', badge: 'Auto' },
    all: { zh: '全链', en: 'All', badge: 'All' },
    solana: { zh: 'SOL', en: 'SOL', badge: 'SOL' },
    bsc: { zh: 'BSC', en: 'BSC', badge: 'BSC' },
    base: { zh: 'Base', en: 'Base', badge: 'Base' },
    eth: { zh: 'ETH', en: 'ETH', badge: 'ETH' },
    elysium: { zh: 'Elysium', en: 'Elysium', badge: 'ELY' },
    hyperevm: { zh: 'HyperEVM', en: 'HyperEVM', badge: 'Hyper' },
    arbitrum: { zh: 'Arbitrum', en: 'Arbitrum', badge: 'ARB' },
    robinhood: { zh: 'Robinhood', en: 'Robinhood', badge: 'RBH' },
    xlayer: { zh: 'XLayer', en: 'XLayer', badge: 'XLayer' },
    monad: { zh: 'Monad', en: 'Monad', badge: 'Monad' },
    arc: { zh: 'Arc', en: 'Arc', badge: 'Arc' },
    stable: { zh: 'Stable', en: 'Stable', badge: 'Stable' },
    pharos: { zh: 'Pharos', en: 'Pharos', badge: 'Pharos' },
    optimism: { zh: 'Optimism', en: 'Optimism', badge: 'OP' },
    polygon: { zh: 'Polygon', en: 'Polygon', badge: 'POL' },
    avalanche: { zh: 'Avalanche', en: 'Avalanche', badge: 'AVAX' },
    tron: { zh: 'Tron', en: 'Tron', badge: 'TRX' },
    sui: { zh: 'Sui', en: 'Sui', badge: 'SUI' },
    ton: { zh: 'TON', en: 'TON', badge: 'TON' },
    sonic: { zh: 'Sonic', en: 'Sonic', badge: 'Sonic' },
    bera: { zh: 'Berachain', en: 'Berachain', badge: 'BERA' },
    linea: { zh: 'Linea', en: 'Linea', badge: 'Linea' },
    zksync: { zh: 'zkSync', en: 'zkSync', badge: 'zkSync' },
    scroll: { zh: 'Scroll', en: 'Scroll', badge: 'Scroll' },
    blast: { zh: 'Blast', en: 'Blast', badge: 'Blast' },
    mantle: { zh: 'Mantle', en: 'Mantle', badge: 'MNT' },
    manta: { zh: 'Manta', en: 'Manta', badge: 'Manta' }
  };

  const DEBOT_CHAIN_NORM_ALIASES = Object.freeze({
    follow: 'auto',
    page: 'auto',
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

  function normalizeDebotChainKey(raw = '') {
    const s = String(raw || '').trim().toLowerCase();
    if (!s) return '';
    return DEBOT_CHAIN_NORM_ALIASES[s] || s;
  }

  function clampColWidth(w, fallback = 288) {
    if (w === undefined || w === null || w === '' || typeof w === 'boolean') return fallback;
    const n = Math.round(Number(w));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(200, Math.min(620, n));
  }

  function detectDebotChain(pathname = '', search = '') {
    const p = String(pathname || '');
    const mToken = p.match(/\/token\/([a-z0-9_-]{2,20})\//i);
    if (mToken) return mToken[1].toLowerCase();
    const mEntity = p.match(/\/(?:address|wallet)\/([a-z0-9_-]{2,20})\//i);
    if (mEntity && !/^0x[0-9a-f]{8,}$/i.test(mEntity[1])) return mEntity[1].toLowerCase();
    const mPrefix = p.match(/^\/([a-z0-9_-]{2,20})\/(?:token|address|wallet)\//i);
    if (mPrefix) return mPrefix[1].toLowerCase();
    try {
      const qChain = new URLSearchParams(String(search || '')).get('chain');
      if (qChain && /^[a-z0-9_-]{2,20}$/i.test(qChain)) return qChain.toLowerCase();
    } catch {}
    const seg = p.split('/').find(v => v && Object.hasOwn(DEBOT_CHAIN_UNITS, v.toLowerCase()));
    return seg ? seg.toLowerCase() : '';
  }

  function unitForDebotChain(chainOrPath = '', search = '') {
    const raw = String(chainOrPath || '').trim();
    if (!raw) return '';
    if (/^ely\/eth$/i.test(raw)) return 'ELY/ETH';
    const isPath = raw.startsWith('/') || raw.includes('?') || Boolean(search) || /^https?:\/\//i.test(raw) || /\/(?:token|address|wallet)\//i.test(raw);
    const chain = isPath ? detectDebotChain(raw, search) : raw.toLowerCase();
    if (!chain) return '';
    return DEBOT_CHAIN_UNITS[chain] || chain.toUpperCase();
  }

  function acceptedUnitsForDebotChain(chainOrPath = '', search = '') {
    const u = unitForDebotChain(chainOrPath, search);
    if (!u) return null;
    if (u === 'ELY/ETH' || u === 'ELY') return new Set(['HYPE', 'WHYPE', 'ELY', 'ETH', 'WETH', 'LAVA']);
    if (u === 'HYPE') return new Set(['HYPE', 'WHYPE']);
    if (u === 'PROS') return new Set(['PROS', 'WPROS']);
    if (u === 'SOL') return new Set(['SOL', 'WSOL']);
    if (u === 'BNB') return new Set(['BNB', 'WBNB']);
    if (u === 'ETH') return new Set(['ETH', 'WETH']);
    if (u === 'OKB') return new Set(['OKB', 'WOKB']);
    if (u === 'MON') return new Set(['MON', 'WMON']);
    if (u === 'USDT0') return new Set(['USDT0', 'USDT']);
    return new Set([u]);
  }

  const DEBOT_CHAIN_CANON_ALIASES = Object.freeze({
    sol: 'solana',
    bnb: 'bsc',
    eth: 'ethereum',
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
    bera: 'berachain',
    mnt: 'mantle',
    zk: 'zksync'
  });

  function canonicalDebotChain(raw = '') {
    const s = String(raw || '').trim().toLowerCase();
    if (!s) return '';
    return DEBOT_CHAIN_CANON_ALIASES[s] || s;
  }

  function resolveTrackActionKey(itemOrSide) {
    if (!itemOrSide) return '';
    if (typeof itemOrSide === 'object') {
      const st = compact(itemOrSide.sideText || itemOrSide.action || '');
      const fromText = resolveTrackActionKey(st);
      if (fromText) return fromText;
      const d = String(itemOrSide.side || itemOrSide.dir || '').trim().toLowerCase();
      if (d === 'buy' || d === 'sell' || d === 'transfer_in' || d === 'transfer_out' || d === 'transfer') return d;
      return '';
    }
    const s = compact(String(itemOrSide).replace(/\b买\s*0\b/g, ''));
    if (!s) return '';
    if (/(?:卖出|卖单|减仓|清仓|销毁)|(?:^|[^a-z0-9])(?:sell|sold|reduce(?:_position)?|clear(?:_position)?|close(?:_position)?|burn)(?=$|[^a-z0-9])/i.test(s) || /^(?:卖)$/i.test(s)) return 'sell';
    if (/(?:转入|接收|收款|transfer[\s_-]*in|receive[d]?|deposit)/i.test(s)) return 'transfer_in';
    if (/(?:转出|发送|transfer[\s_-]*out)|(?:^|[^a-z0-9])(?:send|sent|withdraw)(?=$|[^a-z0-9])/i.test(s)) return 'transfer_out';
    if (/(?:转账)|(?:^|[^a-z0-9])transfer(?=$|[^a-z0-9])/i.test(s)) return 'transfer';
    if (/(?:买入|买单|建仓|加仓)|(?:^|[^a-z0-9])(?:buy|bought|open(?:_position)?|increase(?:_position)?|add)(?=$|[^a-z0-9])/i.test(s) || /^(?:买)$/i.test(s)) return 'buy';
    return '';
  }

  function normalizeTrackSide(itemOrSide) {
    const k = resolveTrackActionKey(itemOrSide);
    if (k === 'transfer_in' || k === 'transfer_out' || k === 'transfer') return 'transfer';
    return k;
  }

  function expandSubscriptNumber(str) {
    return String(str ?? '').replace(/0\.0([\u2080-\u2089]+)(\d+)/g, (_, subs, tail) => {
      const zeroCount = Number([...subs].map(ch => ch.charCodeAt(0) - 0x2080).join(''));
      if (!Number.isFinite(zeroCount) || zeroCount < 0 || zeroCount > 24) return '0.0' + tail;
      return '0.' + '0'.repeat(zeroCount) + tail;
    });
  }

  function parseTrackNativeAmount(amountText, expectedUnit = '') {
    const raw = expandSubscriptNumber(compact(String(amountText ?? '')));
    if (!raw) return null;
    let allowed = null;
    if (expectedUnit) {
      const upper = String(expectedUnit).trim().toUpperCase();
      if (upper === 'ELY/ETH' || upper === 'ELY' || upper === 'ELYSIUM') {
        allowed = new Set(['HYPE', 'WHYPE', 'ELY', 'ETH', 'WETH', 'LAVA']);
      } else if (upper === 'HYPE' || upper === 'HYPEREVM' || upper === 'HYPERLIQUID') {
        allowed = new Set(['HYPE', 'WHYPE']);
      } else if (upper === 'PROS' || upper === 'PHAROS') {
        allowed = new Set(['PROS', 'WPROS']);
      } else if (upper === 'SOL' || upper === 'SOLANA') {
        allowed = new Set(['SOL', 'WSOL']);
      } else if (upper === 'BNB' || upper === 'BSC') {
        allowed = new Set(['BNB', 'WBNB']);
      } else if (upper === 'ETH' || upper === 'BASE' || upper === 'ARBITRUM' || upper === 'ARB' || upper === 'ROBINHOOD') {
        allowed = new Set(['ETH', 'WETH']);
      } else if (upper === 'OKB' || upper === 'XLAYER') {
        allowed = new Set(['OKB', 'WOKB']);
      } else if (upper === 'MON' || upper === 'MONAD') {
        allowed = new Set(['MON', 'WMON']);
      } else if (upper === 'USDC' || upper === 'ARC') {
        allowed = new Set(['USDC']);
      } else if (upper === 'USDT0' || upper === 'STABLE') {
        allowed = new Set(['USDT0', 'USDT']);
      } else if (DEBOT_CHAIN_UNITS[expectedUnit.toLowerCase()] || expectedUnit.startsWith('/')) {
        allowed = acceptedUnitsForDebotChain(expectedUnit);
      } else {
        allowed = new Set([upper]);
      }
    }

    const re = /([+-]?\d[\d,]*(?:\.\d+)?)\s*([KMB])?\s*(WSOL|SOL|WBNB|BNB|WETH|ETH|WOKB|OKB|WMON|USDC|USDT0|USDT|WHYPE|HYPE|WPROS|PROS|ELY|LAVA|SUI|TRX|TON|AVAX|POL|MATIC|BERA|MON|MNT)\b/gi;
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

  const TR_SIDES = ['buy', 'sell', 'transfer_in', 'transfer_out'];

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
      const wantSide = trFilter.side === 'buy' ? 'buy' : trFilter.side === 'sell' ? 'sell'
        : (trFilter.side === 'transfer_in' || trFilter.side === 'transfer_out' || trFilter.side === 'transfer' ? trFilter.side : 'all');
      if (wantSide === 'all') {
        allSidesSelected = true;
        sidesSet = new Set(TR_SIDES);
      } else if (wantSide === 'transfer') {
        sidesSet = new Set(['transfer_in', 'transfer_out']);
      } else {
        sidesSet = new Set([wantSide]);
      }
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
          const allowed = expectedUnit ? acceptedUnitsForDebotChain(expectedUnit) || new Set([String(expectedUnit).toUpperCase()]) : null;
          if (!allowed || !itemUnit || allowed.has(itemUnit)) amt = item.nativeAmount;
        }
        if (amt === null || !Number.isFinite(amt) || amt < minNum) return false;
      }
      return true;
    });
  }

  function isTruncatedAddr(s) {
    if (!s) return false;
    return /^(?:0x[0-9a-f]{2,12}|[1-9A-HJ-NP-Za-km-z]{3,12})(?:\.{2,3}|…)[A-Za-z0-9]{2,12}$/i.test(s)
      || /^0x[0-9a-f]{16,}$/i.test(s)
      || /^[1-9A-HJ-NP-Za-km-z]{28,44}$/.test(s);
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
    const mPath = clean.match(/\/(?:address|wallet)\/(?:[a-z0-9_-]+\/)?(?:\d+_)?([^/?#]+)/i);
    if (mPath && mPath[1]) return mPath[1];
    const mEvm = clean.match(/\b(0x[0-9a-f]{40})\b/i);
    if (mEvm) return mEvm[1];
    const mSol = clean.match(/\b([1-9A-HJ-NP-Za-km-z]{32,44})\b/);
    if (mSol) return mSol[1];
    return '';
  }

  function sanitizeCssColor(c) {
    const s = String(c || '').trim();
    if (!s) return '';
    if (/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)) return s;
    if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*[,/]\s*(?:0?\.\d+|1|0))?\s*\)$/i.test(s)) return s;
    return '';
  }

  const WALLET_REMARKS_MEMO_TTL_MS = 1500;
  let walletRemarksMemo = null;

  function invalidateWalletRemarksMemo() {
    walletRemarksMemo = null;
  }

  function readDeBotWalletRemarks(storage) {
    let store = null;
    try {
      store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    } catch {
      return new Map();
    }
    if (!store) return new Map();
    const lsLen = typeof store.length === 'number' ? store.length : -1;
    const now = Date.now();
    if (walletRemarksMemo && walletRemarksMemo.store === store && (now - walletRemarksMemo.at) < WALLET_REMARKS_MEMO_TTL_MS && walletRemarksMemo.lsLen === lsLen) {
      return walletRemarksMemo.map;
    }
    const map = new Map();
    let raw = null;
    try {
      raw = typeof store.getItem === 'function' ? store.getItem('wallet_remarks_cache') : store.wallet_remarks_cache;
    } catch {
      return map;
    }
    if (!raw) {
      walletRemarksMemo = { store, at: now, lsLen, map };
      return map;
    }
    let parsed;
    try {
      parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch {
      return map;
    }
    if (!parsed || typeof parsed !== 'object') {
      walletRemarksMemo = { store, at: now, lsLen, map };
      return map;
    }
    const obj = (!Array.isArray(parsed) && parsed.value && typeof parsed.value === 'object') ? parsed.value : parsed;
    if (Array.isArray(obj)) {
      for (const entry of obj) {
        if (!entry || typeof entry !== 'object') continue;
        const addr = String(entry.address || entry.wallet || entry.addr || '').trim();
        const remark = compact(entry.remark || entry.mark || entry.name || entry.label || '');
        const color = sanitizeCssColor(entry.color || '');
        if (!addr || !remark) continue;
        const val = { remark, color, address: addr };
        map.set(addr, val);
        map.set(addr.toLowerCase(), val);
      }
      walletRemarksMemo = { store, at: now, lsLen, map };
      return map;
    }
    for (const [k, v] of Object.entries(obj)) {
      const rawKey = String(k || '').trim();
      if (!rawKey) continue;
      const addr = rawKey.replace(/^\d+_/, '');
      let remark = '';
      let color = '';
      if (typeof v === 'string') {
        remark = compact(v);
      } else if (v && typeof v === 'object') {
        remark = compact(v.remark || v.mark || v.name || v.label || '');
        color = sanitizeCssColor(v.color || '');
      }
      if (!remark) continue;
      const val = { remark, color, address: addr };
      map.set(rawKey, val);
      map.set(rawKey.toLowerCase(), val);
      map.set(addr, val);
      map.set(addr.toLowerCase(), val);
    }
    walletRemarksMemo = { store, at: now, lsLen, map };
    return map;
  }

  function resolveDeBotWalletRemark(addrOrHref, remarksMap) {
    if (!remarksMap || !(remarksMap instanceof Map) || !remarksMap.size) return null;
    const raw = String(addrOrHref || '').trim();
    if (!raw) return null;
    const extracted = extractWalletAddr(raw);
    const candidates = [raw, extracted, raw.replace(/^\d+_/, ''), extracted.replace(/^\d+_/, '')].filter(Boolean);
    for (const c of candidates) {
      const hit = remarksMap.get(c) || remarksMap.get(c.toLowerCase());
      if (hit) {
        return {
          remark: hit.remark,
          color: hit.color,
          ...(hit.emoji ? { emoji: hit.emoji } : {}),
          ...(hit.avatarUrl ? { avatarUrl: hit.avatarUrl } : {}),
          address: hit.address || c
        };
      }
    }
    return null;
  }

  function isNodeVisible(el) {
    if (!el) return false;
    let cur = el;
    while (cur && cur.nodeType === 1) {
      if (cur.hidden === true || cur.hasAttribute?.('hidden') || cur.getAttribute?.('hidden') != null) return false;
      if (cur.getAttribute?.('aria-hidden') === 'true') return false;
      if (cur.getAttribute?.('data-state') === 'inactive' && cur.getAttribute?.('role') !== 'tab') return false;
      if (cur.style?.display === 'none' || cur.style?.visibility === 'hidden' || cur.style?.opacity === '0') return false;
      const win = cur.ownerDocument?.defaultView || (typeof window !== 'undefined' ? window : null);
      if (typeof win?.getComputedStyle === 'function') {
        try {
          const cs = win.getComputedStyle(cur);
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0')) return false;
        } catch {}
      }
      cur = cur.parentElement;
    }
    if (typeof el.getBoundingClientRect === 'function') {
      try {
        const r = el.getBoundingClientRect();
        if (r && (r.width === 0 || r.height === 0)) return false;
      } catch {}
    }
    return true;
  }

  function unwrapImgUrl(raw, baseOrigin = 'https://debot.ai') {
    const cleanRaw = String(raw || '').trim();
    if (!cleanRaw || /^(?:data|blob):/i.test(cleanRaw)) return null;
    try {
      const parsed = new URL(cleanRaw, baseOrigin);
      const src = parsed.href;
      if (/^(?:data|blob):/i.test(src)) return null;
      let rawTarget = src;
      if (parsed.pathname.includes('/_next/image')) {
        const inner = parsed.searchParams.get('url');
        if (inner) {
          try { rawTarget = new URL(inner, baseOrigin).href; } catch { rawTarget = inner; }
          if (/^(?:data|blob):/i.test(rawTarget)) return null;
        }
      }
      return { src, rawTarget };
    } catch {
      return null;
    }
  }

  function resolveImgInfo(img, baseOrigin = 'https://debot.ai') {
    if (!img) return null;
    if (img.getAttribute?.('data-icon') || img.dataset?.icon) return null;
    const candidates = [
      img.currentSrc,
      img.getAttribute?.('src'),
      img.src,
      img.dataset?.src,
      img.getAttribute?.('data-src')
    ];
    for (const cand of candidates) {
      const info = unwrapImgUrl(cand, baseOrigin);
      if (info) return info;
    }
    return null;
  }

  const FASTBUY_NOISE_SEL = '[class*="_fastbuy_"], .fastbuy-button-label, .favorite-fastbuy-button-box, [data-skip-token-prefetch]';

  function isFastBuyNoiseNode(el) {
    if (!el || el.nodeType !== 1) return false;
    return Boolean(el.matches?.(FASTBUY_NOISE_SEL) || el.closest?.(FASTBUY_NOISE_SEL));
  }

  function cleanTextWithoutNoise(node, skipPred = null) {
    if (!node) return '';
    const parts = [];
    const walk = n => {
      if (!n) return;
      if (n.nodeType === 3) {
        const s = compact(n.nodeValue);
        if (s) parts.push(s);
        return;
      }
      if (n.nodeType !== 1) return;
      if (n.matches?.(FASTBUY_NOISE_SEL)) return;
      if (skipPred && skipPred(n)) return;
      if (n.childNodes && n.childNodes.length) {
        for (const c of n.childNodes) walk(c);
        return;
      }
      const fallback = compact(n.textContent || n.innerText || '');
      if (fallback) parts.push(fallback);
    };
    walk(node);
    return compact(parts.join(' '));
  }

  function isValidWalletDataAvatar(raw) {
    const s = String(raw || '').trim();
    return s.length >= 64 && /^data:image\/(?:png|jpe?g|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=%]+$/i.test(s);
  }

  function pickWalletAvatarUrl(imgOrContainer, baseOrigin = 'https://debot.ai') {
    if (!imgOrContainer) return '';
    const imgs = imgOrContainer.tagName?.toUpperCase() === 'IMG'
      ? [imgOrContainer]
      : [...(imgOrContainer.querySelectorAll?.('img') || [])];
    for (const img of imgs) {
      if (isFastBuyNoiseNode(img)) continue;
      if (img.getAttribute?.('data-icon') || img.dataset?.icon) continue;
      const cands = [img.currentSrc, img.getAttribute?.('src'), img.src, img.dataset?.src, img.getAttribute?.('data-src')];
      for (const cand of cands) {
        if (isValidWalletDataAvatar(cand)) return String(cand).trim();
        const info = unwrapImgUrl(cand, baseOrigin);
        if (!info || /\/emoji\//i.test(info.rawTarget)) continue;
        if (/\/(?:chain|chains|network)s?\b|icon[-_](?:sol|solana|bsc|eth|base|arb|tron|sui|ton|avax|ely|hype|hyperevm|pharos|pros)/i.test(info.rawTarget)) continue;
        return info.src;
      }
    }
    return '';
  }

  const DEBOT_CHAIN_ICON_RE = /(?:\/(?:chain|chains|network)s?(?:\/|\b)|icon[-_](?:sol|solana|bsc|bnb|eth|ethereum|base|arb|arbitrum|tron|sui|ton|avax|xlayer|okb|monad|robinhood|arc|stable|ely|hype|hyperevm|pharos|pros)\b|\/(?:sol|solana|bsc|bnb|eth|ethereum|base|arb|arbitrum|tron|sui|ton|avax|xlayer|okb|monad|robinhood|arc|stable|ely|elysium|hype|hyperevm|pharos|pros)\.(?:svg|png|webp)$)/i;

  const LAUNCHPAD_META = {
    pump: { label: 'Pump.fun', color: '#22c55e', accent: '#ffffff' },
    bonk: { label: 'LetsBonk', color: '#f97316', accent: '#fef08a' },
    fourmeme: { label: 'Four.meme', color: '#84cc16', accent: '#fef08a' },
    moonshot: { label: 'Moonshot', color: '#a3e635', accent: '#0f172a' },
    clanker: { label: 'Clanker', color: '#8b5cf6', accent: '#e0e7ff' },
    launchlab: { label: 'LaunchLab', color: '#06b6d4', accent: '#ecfeff' },
    bags: { label: 'Bags', color: '#10b981', accent: '#ecfdf5' },
    believe: { label: 'Believe', color: '#22c55e', accent: '#dcfce7' },
    boop: { label: 'Boop', color: '#38bdf8', accent: '#f0f9ff' },
    virtuals: { label: 'Virtuals', color: '#2dd4bf', accent: '#042f2e' },
    zora: { label: 'Zora', color: '#6366f1', accent: '#f5d0fe' },
    flaunch: { label: 'Flaunch', color: '#a855f7', accent: '#faf5ff' },
    nadfun: { label: 'Nad.fun', color: '#7c3aed', accent: '#ede9fe' },
    binance_alpha: { label: 'Binance Alpha', color: '#f0b90b', accent: '#181a20' },
    sunpump: { label: 'SunPump', color: '#eab308', accent: '#fef9c3' },
    grafun: { label: 'GraFun', color: '#ec4899', accent: '#fdf2f8' },
    meteora_dbc: { label: 'Meteora DBC', color: '#f59e0b', accent: '#fffbeb' },
    jupstudio: { label: 'Jupiter Studio', color: '#22d3ee', accent: '#ecfeff' },
    daosfun: { label: 'daos.fun', color: '#3b82f6', accent: '#eff6ff' },
    flap: { label: 'Flap', color: '#8b5cf6', accent: '#f5f3ff' },
    heaven: { label: 'Heaven', color: '#60a5fa', accent: '#eff6ff' },
    bankr: { label: 'Bankr', color: '#64748b', accent: '#f8fafc' },
    trends: { label: 'Trends', color: '#14b8a6', accent: '#f0fdfa' },
    timefun: { label: 'Time.fun', color: '#f43f5e', accent: '#fff1f2' }
  };

  const LAUNCHPAD_ALIAS_MAP = {
    pump: 'pump',
    pumpfun: 'pump',
    pump_fun: 'pump',
    bonk: 'bonk',
    letsbonk: 'bonk',
    lets_bonk: 'bonk',
    bonkfun: 'bonk',
    bonk_fun: 'bonk',
    fourmeme: 'fourmeme',
    four_meme: 'fourmeme',
    '4meme': 'fourmeme',
    four: 'fourmeme',
    moonshot: 'moonshot',
    moon_shot: 'moonshot',
    moonit: 'moonshot',
    clanker: 'clanker',
    launchlab: 'launchlab',
    launch_lab: 'launchlab',
    raydium_launchlab: 'launchlab',
    bags: 'bags',
    bagsfm: 'bags',
    bags_fm: 'bags',
    believe: 'believe',
    believeapp: 'believe',
    believe_app: 'believe',
    boop: 'boop',
    boopfun: 'boop',
    boop_fun: 'boop',
    virtuals: 'virtuals',
    virtual: 'virtuals',
    virtual_protocol: 'virtuals',
    zora: 'zora',
    flaunch: 'flaunch',
    nadfun: 'nadfun',
    nad_fun: 'nadfun',
    binance_alpha: 'binance_alpha',
    binancealpha: 'binance_alpha',
    sunpump: 'sunpump',
    sun_pump: 'sunpump',
    grafun: 'grafun',
    gra_fun: 'grafun',
    meteora_dbc: 'meteora_dbc',
    dbc: 'meteora_dbc',
    dynamic_bonding_curve: 'meteora_dbc',
    jupstudio: 'jupstudio',
    jup_studio: 'jupstudio',
    jupiter_studio: 'jupstudio',
    daosfun: 'daosfun',
    daos_fun: 'daosfun',
    flap: 'flap',
    flapsh: 'flap',
    flap_sh: 'flap',
    heaven: 'heaven',
    heaven_xyz: 'heaven',
    bankr: 'bankr',
    trends: 'trends',
    trends_fun: 'trends',
    timefun: 'timefun',
    time_fun: 'timefun'
  };

  function normalizeLaunchpadSlug(raw, allowUnknown = false) {
    const s = compact(String(raw || '')).toLowerCase();
    if (!s || /^(?:none|null|undefined|false|true|0|unknown|n\/a|-|—)$/.test(s)) return '';
    const cleaned = s.replace(/\.(?:svg|png|webp|jpe?g)$/i, '').replace(/[\s.-]+/g, '_').replace(/^_+|_+$/g, '');
    if (!cleaned) return '';
    if (Object.hasOwn(LAUNCHPAD_ALIAS_MAP, cleaned)) return LAUNCHPAD_ALIAS_MAP[cleaned];
    if (/^clanker_v\d+$/.test(cleaned)) return 'clanker';
    for (const [alias, slug] of Object.entries(LAUNCHPAD_ALIAS_MAP)) {
      if (cleaned === alias || cleaned.startsWith(alias + '_') || cleaned.endsWith('_' + alias)) return slug;
    }
    if (allowUnknown && /^[a-z0-9_]{2,32}$/.test(cleaned)
      && !/^(?:raydium|uniswap(?:_v\d)?|pancakeswap(?:_v\d)?|orca|meteora|aerodrome|sushiswap|curve|balancer|debot|gmgn|fomo|solana|bsc|base|eth|ethereum|xlayer|monad|robinhood|arc|stable)$/.test(cleaned)) {
      return cleaned;
    }
    return '';
  }

  function isLaunchpadBadgeUrl(rawTarget = '') {
    const s = String(rawTarget || '').trim();
    if (!s || DEBOT_CHAIN_ICON_RE.test(s) || /\/emoji\//i.test(s)) return false;
    if (/\/images\/svg\/(?:meme|callout[-_]?source)\//i.test(s)) return true;
    if (/\/(?:launchpad|meme[-_]?source|callout[-_]?source)\//i.test(s)) return true;
    const fileM = s.match(/\/([^/?#]+?)\.(?:svg|png|webp|jpe?g)(?:[?#].*)?$/i);
    if (fileM && normalizeLaunchpadSlug(fileM[1], false)) return true;
    return false;
  }

  function resolveTokenLaunchpad(raw, baseOrigin = 'https://debot.ai') {
    if (!raw || typeof raw !== 'object') return { launchpad: '', launchpadIcon: '' };
    let extraObj = null;
    let extraStr = '';
    if (raw.launchpad_extra && typeof raw.launchpad_extra === 'object') {
      extraObj = raw.launchpad_extra;
    } else if (typeof raw.launchpad_extra === 'string') {
      const trimmed = raw.launchpad_extra.trim();
      if (trimmed.startsWith('{')) {
        try { extraObj = JSON.parse(trimmed); } catch { extraStr = trimmed; }
      } else {
        extraStr = trimmed;
      }
    }

    const iconCandidates = [
      raw.launchpad_icon,
      raw.launchpadIcon,
      extraObj?.icon,
      extraObj?.logo,
      extraObj?.image,
      extraObj?.svg,
      raw.meme_icon,
      raw.source_icon
    ];
    let launchpadIcon = '';
    for (const cand of iconCandidates) {
      const info = unwrapImgUrl(cand, baseOrigin);
      if (info && !DEBOT_CHAIN_ICON_RE.test(info.rawTarget) && !/\/emoji\//i.test(info.rawTarget)) {
        launchpadIcon = info.src;
        break;
      }
    }

    const explicitIsLp = raw.is_launchpad === true || raw.is_launchpad === 1 || raw.isLaunchpad === true;
    const explicitNotLp = raw.is_launchpad === false || raw.is_launchpad === 0 || raw.isLaunchpad === false;

    const dedicatedFields = [
      raw.launchpad,
      raw.launchpad_platform,
      raw.launchpadPlatform,
      extraObj?.launchpad,
      extraObj?.platform,
      extraObj?.name,
      extraObj?.slug,
      extraStr,
      raw.meme_source,
      raw.memeSource
    ];
    let launchpad = '';
    for (const v of dedicatedFields) {
      const slug = normalizeLaunchpadSlug(v, true);
      if (slug) { launchpad = slug; break; }
    }

    if (!launchpad && !(explicitNotLp && !launchpadIcon)) {
      const genericFields = [
        raw.protocol,
        raw.dex?.launchpad,
        raw.dex?.platform,
        raw.dex?.dex_name,
        raw.dex?.name,
        typeof raw.dex === 'string' ? raw.dex : '',
        raw.platform,
        raw.source
      ];
      for (const v of genericFields) {
        const slug = normalizeLaunchpadSlug(v, explicitIsLp);
        if (slug) { launchpad = slug; break; }
      }
    }

    if (!launchpad && launchpadIcon) {
      const fileM = launchpadIcon.match(/\/([^/?#]+?)\.(?:svg|png|webp|jpe?g)(?:[?#].*)?$/i);
      const fromUrl = fileM ? normalizeLaunchpadSlug(fileM[1], true) : '';
      launchpad = fromUrl || 'launchpad';
    }

    if (!launchpad && explicitIsLp) {
      launchpad = 'launchpad';
    }

    if (launchpad && !launchpadIcon && raw.dex && typeof raw.dex === 'object') {
      const dexIconInfo = unwrapImgUrl(raw.dex.icon || raw.dex.logo || '', baseOrigin);
      if (dexIconInfo && !DEBOT_CHAIN_ICON_RE.test(dexIconInfo.rawTarget)) {
        launchpadIcon = dexIconInfo.src;
      }
    }

    return { launchpad, launchpadIcon };
  }

  function pickLaunchpadFromDom(container, baseOrigin = 'https://debot.ai') {
    if (!container) return { launchpad: '', launchpadIcon: '' };
    const attrCand = container.getAttribute?.('data-launchpad')
      || container.getAttribute?.('data-meme-source')
      || container.querySelector?.('[data-launchpad], [data-meme-source]')?.getAttribute?.('data-launchpad')
      || container.querySelector?.('[data-meme-source]')?.getAttribute?.('data-meme-source')
      || '';
    const attrSlug = normalizeLaunchpadSlug(attrCand, true);

    for (const img of container.querySelectorAll?.('img') || []) {
      if (isFastBuyNoiseNode(img)) continue;
      if (img.closest?.('a[href*="/address/"], a[href*="/wallet/"]')) continue;
      const info = resolveImgInfo(img, baseOrigin);
      if (!info) continue;
      if (/\/emoji\//i.test(info.rawTarget) || DEBOT_CHAIN_ICON_RE.test(info.rawTarget)) continue;

      const altTitle = compact(img.getAttribute?.('alt') || img.getAttribute?.('title') || img.getAttribute?.('data-launchpad') || '');
      const altSlug = normalizeLaunchpadSlug(altTitle, false);
      const urlMatch = isLaunchpadBadgeUrl(info.rawTarget);
      const w = img.naturalWidth || img.width || parseFloat(img.getAttribute?.('width') || '0');
      const isCornerHint = urlMatch || Boolean(altSlug) || ((w > 0 && w <= 18) && /badge|corner|source|meme|launchpad|platform/i.test(String(img.className || '') + ' ' + String(img.parentElement?.className || '')));
      if (!isCornerHint) continue;

      const fileM = info.rawTarget.match(/\/([^/?#]+?)\.(?:svg|png|webp|jpe?g)(?:[?#].*)?$/i);
      const fileSlug = fileM ? normalizeLaunchpadSlug(fileM[1], urlMatch) : '';
      const slug = altSlug || fileSlug || attrSlug || (urlMatch ? 'launchpad' : '');
      if (slug) return { launchpad: slug, launchpadIcon: info.src };
    }

    if (attrSlug) return { launchpad: attrSlug, launchpadIcon: '' };
    return { launchpad: '', launchpadIcon: '' };
  }

  function pickAvatarUrl(container, skipChainIcon = true) {
    if (!container) return '';
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
    for (const img of container.querySelectorAll?.('img') || []) {
      const info = resolveImgInfo(img, baseOrigin);
      if (!info) continue;
      if (/\/emoji\//i.test(info.rawTarget)) continue;
      const w = img.naturalWidth || img.width || parseFloat(img.getAttribute?.('width') || '0');
      if (skipChainIcon && ((w > 0 && w <= 15) || DEBOT_CHAIN_ICON_RE.test(info.rawTarget) || isLaunchpadBadgeUrl(info.rawTarget))) continue;
      return info.src;
    }
    return '';
  }

  function parseTokenHref(href = '', chainHint = '') {
    const s = String(href || '').trim();
    const m = s.match(/\/token\/([a-z0-9_-]{2,20})\/([^/?#]+)/i);
    if (m) {
      const chain = m[1].toLowerCase();
      const rawId = m[2];
      const addr = rawId.replace(/^\d+_/, '');
      return { chain, rawId, addr, key: chain + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr) };
    }
    const mAlt = s.match(/(?:^|https?:\/\/[^/]+)\/([a-z0-9_-]{2,20})\/token\/([^/?#]+)/i);
    if (mAlt) {
      const chain = mAlt[1].toLowerCase();
      const rawId = mAlt[2];
      const addr = rawId.replace(/^\d+_/, '');
      return { chain, rawId, addr, key: chain + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr) };
    }
    const ch = String(chainHint || '').toLowerCase();
    return { chain: ch, rawId: '', addr: '', key: s.split(/[?#]/)[0].toLowerCase() };
  }

  function leafStrings(node) {
    if (!node) return [];
    const out = [];
    const walk = n => {
      if (!n) return;
      if (n.nodeType === 3) {
        const t = compact(n.nodeValue);
        if (t) out.push(t);
        return;
      }
      if (n.childNodes && n.childNodes.length) {
        for (const c of n.childNodes) walk(c);
        return;
      }
      if (typeof n.textContent === 'string' || typeof n.innerText === 'string') {
        const t = compact(n.textContent || n.innerText);
        if (t) out.push(t);
      }
    };
    walk(node);
    return out;
  }

  function stripGluedAddr(raw, href = '') {
    let s = compact(raw);
    if (!s) return '';
    s = s.replace(/^(.+?)0x[0-9a-f]{2,10}(?:\.{2,3}|…)[0-9a-f]{2,10}.*$/i, '$1').trim();
    s = s.replace(/^(.+?)0x[0-9a-f]{16,}.*$/i, '$1').trim();
    const { addr } = parseTokenHref(href);
    if (addr.length >= 16) {
      const head = escapeRe(addr.slice(0, 3));
      const tail = escapeRe(addr.slice(-3));
      const re = new RegExp('^(.+?)' + head + '[A-Za-z0-9]{0,7}(?:\\.{2,3}|…)[A-Za-z0-9]{0,7}' + tail + '.*$', 'i');
      s = s.replace(re, '$1').trim();
    }
    return isTruncatedAddr(s) ? '' : s;
  }

  function isNoiseToken(s) {
    return !s || isTruncatedAddr(s) || /^\d+[smhdw]$/i.test(s) || /^Tax$/i.test(s)
      || /^[+-]?[\d.,]+%$/.test(s) || /^[$¥€+-]?[\d.,]+[KMBT万亿]?$/i.test(s);
  }

  function extractTokenSymbol(link, fallbackText = '', href = '') {
    const targetHref = href || link?.getAttribute?.('href') || '';
    for (const part of leafStrings(link)) {
      if (isNoiseToken(part)) continue;
      const cleaned = stripGluedAddr(part, targetHref);
      if (cleaned && !isNoiseToken(cleaned)) return cleaned;
    }
    const fb = stripGluedAddr((fallbackText.split(/\s+/)[0] || ''), targetHref);
    if (fb && !isNoiseToken(fb)) return fb;
    const { addr } = parseTokenHref(targetHref);
    return addr ? shortAddr(addr) : '';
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

  function parsePriceNumeric(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return 0;
    if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? raw : 0;
    const s = expandSubscriptNumber(compact(String(raw))).replace(/^\$/, '').replace(/,/g, '').trim();
    if (!s || /^(?:--|—|-|null|undefined|nan|infinity)$/i.test(s)) return 0;
    const m = s.match(/^([\d.]+)\s*([KMBT])?$/i);
    if (m) {
      const base = Number(m[1]);
      if (!Number.isFinite(base) || base <= 0) return 0;
      const mult = m[2] ? ({ K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[m[2].toUpperCase()] || 1) : 1;
      return base * mult;
    }
    const n = Number(s);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function toPlainDecimalString(n) {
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

  function formatCompactPriceUsd(val) {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return '';
      if (/^\$[\d.,]+\s*[KMBT]$/i.test(trimmed) || /^\$0\.0[\u2080-\u2089]+\d+$/.test(trimmed)) return trimmed;
    }
    const n = parsePriceNumeric(val);
    if (!Number.isFinite(n) || n <= 0) return '';
    const trim = s => s.replace(/(\.\d*[1-9])0+$/, '$1').replace(/\.0+$/, '');
    if (n >= 1e9) return '$' + trim((n / 1e9).toFixed(2)) + 'B';
    if (n >= 1e6) return '$' + trim((n / 1e6).toFixed(2)) + 'M';
    if (n >= 1e3) return '$' + trim((n / 1e3).toFixed(2)) + 'K';
    if (n >= 1) return '$' + trim(n.toFixed(2));
    if (n >= 0.01) return '$' + trim(n.toFixed(4));
    const sigNum = Number(n.toPrecision(3));
    const dec = trim(toPlainDecimalString(sigNum));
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

  function parsePct24hValue(raw) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return null;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const s = String(raw).trim();
    if (!s || /^(?:--|—|-|null|undefined|nan|infinity)$/i.test(s)) return null;
    const cleaned = s.endsWith('%') ? s.slice(0, -1).trim() : s;
    const n = Number(cleaned.replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }

  function formatPct24h(num) {
    if (!Number.isFinite(num)) return '';
    const rounded = Math.abs(num) >= 100 ? num.toFixed(1) : num.toFixed(2);
    const clean = rounded.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
    if (clean === '-0' || clean === '+0') return '0%';
    return (num > 0 ? '+' : '') + clean + '%';
  }

  function parseApiRatioPct(raw) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return null;
    if (typeof raw === 'string') {
      const s = raw.trim();
      if (!s) return null;
      if (s.endsWith('%')) return parsePct24hValue(s);
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) return null;
    return num * 100;
  }

  function formatAgeFromTimestamp(ts, nowSec = Math.floor(Date.now() / 1000)) {
    const raw = Number(ts);
    if (!Number.isFinite(raw) || raw <= 0) return '';
    const sec = raw > 1e12 ? Math.floor(raw / 1000) : Math.floor(raw);
    const diff = Math.max(0, Math.floor(nowSec - sec));
    if (diff < 60) return diff + 's';
    if (diff < 3600) return Math.floor(diff / 60) + 'm';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h';
    if (diff < 86400 * 30) return Math.floor(diff / 86400) + 'd';
    return Math.floor(diff / (86400 * 7)) + 'w';
  }

  function parseDeBotTimestampMs(val, nowMs = Date.now()) {
    if (val === null || val === undefined || val === '' || typeof val === 'boolean') return 0;
    const refMs = Number.isFinite(Number(nowMs)) && Number(nowMs) > 0 ? Number(nowMs) : Date.now();
    if (typeof val === 'number') {
      if (!Number.isFinite(val) || val <= 0) return 0;
      if (val > 1e12) return Math.floor(val);
      if (val >= 1e8) return Math.floor(val * 1000);
      return 0;
    }
    const s = String(val).trim();
    if (!s) return 0;
    if (/^\d+(?:\.\d+)?$/.test(s)) {
      const n = Number(s);
      if (!Number.isFinite(n) || n <= 0) return 0;
      if (n > 1e12) return Math.floor(n);
      if (n >= 1e8) return Math.floor(n * 1000);
      return 0;
    }

    if (/[T ]\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
      const isoMs = Date.parse(s);
      if (Number.isFinite(isoMs) && isoMs > 0) return isoMs;
    }

    const fullM = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[\sT]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
    if (fullM) {
      const y = Number(fullM[1]);
      const mo = Number(fullM[2]);
      const d = Number(fullM[3]);
      const hh = Number(fullM[4] || 0);
      const mm = Number(fullM[5] || 0);
      const ss = Number(fullM[6] || 0);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59 && ss >= 0 && ss <= 59) {
        const dt = new Date(y, mo - 1, d, hh, mm, ss);
        if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) {
          return dt.getTime();
        }
      }
      return 0;
    }

    const mdM = s.match(/^(\d{1,2})[/-](\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (mdM) {
      const mo = Number(mdM[1]);
      const d = Number(mdM[2]);
      const hh = Number(mdM[3]);
      const mm = Number(mdM[4]);
      const ss = Number(mdM[5] || 0);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59 && ss >= 0 && ss <= 59) {
        const ref = new Date(refMs);
        const baseY = ref.getFullYear();
        const cands = [];
        for (const y of [baseY - 1, baseY, baseY + 1]) {
          const dt = new Date(y, mo - 1, d, hh, mm, ss);
          if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) {
            cands.push(dt.getTime());
          }
        }
        if (!cands.length) return 0;
        const pastOrSkew = cands.filter(ms => ms <= refMs + 86400000);
        if (pastOrSkew.length) return Math.max(...pastOrSkew);
        cands.sort((a, b) => Math.abs(refMs - a) - Math.abs(refMs - b));
        return cands[0];
      }
      return 0;
    }

    const hmM = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (hmM) {
      const hh = Number(hmM[1]);
      const mm = Number(hmM[2]);
      const ss = Number(hmM[3] || 0);
      if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59 && ss >= 0 && ss <= 59) {
        const ref = new Date(refMs);
        const today = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), hh, mm, ss).getTime();
        if (today <= refMs + 300000) return today;
        return new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - 1, hh, mm, ss).getTime();
      }
      return 0;
    }

    if (/\b\d{4}\b/.test(s)) {
      const parsed = Date.parse(s);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
    return 0;
  }

  function resolveItemDisplayAge(item, nowMs = Date.now()) {
    if (!item || typeof item !== 'object') return '';
    const refMs = Number.isFinite(Number(nowMs)) && Number(nowMs) > 0 ? Number(nowMs) : Date.now();
    const nowSec = Math.floor(refMs / 1000);
    const cands = item.kind === 'token'
      ? [item.creationTimestamp, item.createdAt, item.createTime, item.ts, item.timestamp, item.time]
      : [item.ts, item.timestamp, item.tradeTime, item.time];
    for (const c of cands) {
      const absMs = parseDeBotTimestampMs(c, refMs);
      if (absMs > 0) {
        const formatted = formatAgeFromTimestamp(absMs, nowSec);
        if (formatted) return formatted;
      }
    }
    return item.kind === 'token' ? (item.age || '') : (item.ago || item.age || '');
  }

  function resolveWalletDisplayAge(w, nowMs = Date.now()) {
    if (!w || typeof w !== 'object') return '';
    const refMs = Number.isFinite(Number(nowMs)) && Number(nowMs) > 0 ? Number(nowMs) : Date.now();
    const nowSec = Math.floor(refMs / 1000);
    for (const c of [w.ts, w.lastTradeTime, w.timestamp, w.absTime, w.time]) {
      const absMs = parseDeBotTimestampMs(c, refMs);
      if (absMs > 0) {
        const formatted = formatAgeFromTimestamp(absMs, nowSec);
        if (formatted) return formatted;
      }
    }
    return w.time || '';
  }

  function extractPct24hFromItem(item) {
    if (!item || typeof item !== 'object') return { pct: '', pctDown: false };
    const changeKeys = [
      'price_change_24h', 'priceChange24h', 'change_24h', 'change24h',
      'pct_24h', 'pct24h', 'percent_24h', 'percent24h',
      'price_change_percentage_24h', 'change_pct_24h', 'rate_24h',
      'rose_24h', 'increase_24h', 'price_24h_change', 'h24_change',
      'chg24h', 'percent_change_24h'
    ];
    for (const k of changeKeys) {
      if (!Object.hasOwn(item, k)) continue;
      const n = parsePct24hValue(item[k]);
      if (n !== null) {
        return { pct: formatPct24h(n), pctDown: n < 0 };
      }
    }
    const rawP24 = item.price_24h ?? item.price24h;
    if (typeof rawP24 === 'string' && rawP24.trim().endsWith('%')) {
      const n = parsePct24hValue(rawP24);
      if (n !== null) return { pct: formatPct24h(n), pctDown: n < 0 };
    }
    const price = Number(item.price);
    const p24 = parsePct24hValue(rawP24);
    if (Number.isFinite(price) && price > 0 && p24 !== null && p24 > 0) {
      const pctNum = ((price - p24) / p24) * 100;
      if (Number.isFinite(pctNum)) return { pct: formatPct24h(pctNum), pctDown: pctNum < 0 };
    }
    return { pct: '', pctDown: false };
  }

  const TOKEN_SORT_PERIODS = ['5m', '1h', '24h'];
  const TOKEN_SORT_DIRS = ['none', 'desc', 'asc'];
  const TOKEN_FEED_SET = new Set(['monitor', 'fav', 'trending', 'recent']);
  const METRICS_CACHE_KEY = 'xxdb_tok_metrics_v1';
  const METRICS_TTL_MS = 25000;
  const MAX_METRICS_CONCURRENCY = 4;
  const metricsMemCache = new Map();
  const metricsInFlight = new Map();
  const metricsQueue = [];
  let activeMetricsWorkers = 0;

  try {
    const now = Date.now();
    for (const st of [
      typeof localStorage !== 'undefined' ? localStorage : null,
      typeof sessionStorage !== 'undefined' ? sessionStorage : null
    ]) {
      if (!st || typeof st.getItem !== 'function') continue;
      const savedMetrics = JSON.parse(st.getItem(METRICS_CACHE_KEY) || '{}');
      for (const [k, v] of Object.entries(savedMetrics || {})) {
        if (v && typeof v === 'object' && now - (Number(v.ts) || 0) < METRICS_TTL_MS) {
          const prev = metricsMemCache.get(k);
          if (!prev || (Number(v.ts) || 0) >= (Number(prev.ts) || 0)) {
            metricsMemCache.set(k, v);
          }
        }
      }
    }
  } catch {}

  let metricsPersistTimer = 0;
  let lastMetricsPersistAt = 0;
  let metricsCacheDirty = false;
  function flushMetricsCacheNow() {
    metricsPersistTimer = 0;
    metricsCacheDirty = false;
    lastMetricsPersistAt = Date.now();
    try {
      const now = Date.now();
      const kept = [];
      for (const [k, v] of metricsMemCache.entries()) {
        if (v && now - (Number(v.ts) || 0) < METRICS_TTL_MS) kept.push([k, v]);
      }
      const serialized = JSON.stringify(Object.fromEntries(kept.slice(-80)));
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(METRICS_CACHE_KEY, serialized);
      if (typeof localStorage !== 'undefined') localStorage.setItem(METRICS_CACHE_KEY, serialized);
    } catch {}
  }

  let metricsEventTimer = 0;
  let lastMetricsEventAt = 0;
  const pendingMetricsEventKeys = new Set();

  function dispatchMetricsUpdatedNow() {
    metricsEventTimer = 0;
    lastMetricsEventAt = Date.now();
    const keys = [...pendingMetricsEventKeys];
    pendingMetricsEventKeys.clear();
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
    try {
      const ev = typeof CustomEvent === 'function'
        ? new CustomEvent('xxdb:tok-metrics-updated', { detail: { keys, ts: lastMetricsEventAt } })
        : { type: 'xxdb:tok-metrics-updated', detail: { keys, ts: lastMetricsEventAt } };
      window.dispatchEvent(ev);
    } catch {}
  }

  function emitMetricsUpdated(keys = []) {
    if (Array.isArray(keys)) {
      for (const k of keys) {
        if (k) pendingMetricsEventKeys.add(String(k));
      }
    }
    const now = Date.now();
    if (now - lastMetricsEventAt >= 80 || typeof setTimeout !== 'function') {
      if (metricsEventTimer) {
        try { clearTimeout(metricsEventTimer); } catch {}
        metricsEventTimer = 0;
      }
      dispatchMetricsUpdatedNow();
      return;
    }
    if (!metricsEventTimer) {
      metricsEventTimer = setTimeout(dispatchMetricsUpdatedNow, 80);
      if (typeof metricsEventTimer?.unref === 'function') metricsEventTimer.unref();
    }
  }

  function getPersistedMetricsEntry(key) {
    if (!key) return null;
    const now = Date.now();
    for (const st of [
      typeof localStorage !== 'undefined' ? localStorage : null,
      typeof sessionStorage !== 'undefined' ? sessionStorage : null
    ]) {
      if (!st || typeof st.getItem !== 'function') continue;
      try {
        const raw = st.getItem(METRICS_CACHE_KEY);
        if (!raw) continue;
        const map = JSON.parse(raw);
        const hit = map?.[key];
        if (hit && typeof hit === 'object' && (!hit.ts || now - (Number(hit.ts) || 0) < METRICS_TTL_MS)) {
          return hit;
        }
      } catch {}
    }
    return null;
  }

  function getToken24hPct(chain, rawAddr) {
    const normCh = normalizeDebotChainKey(chain) || String(chain || '').trim().toLowerCase();
    const key = buildMetricsKey(normCh, rawAddr);
    if (!key) return null;
    const entry = getCachedTokenMetrics(normCh, rawAddr) || getPersistedMetricsEntry(key);
    if (!entry) return null;
    const num = Number.isFinite(entry.pct24hNum) ? entry.pct24hNum : parsePct24hValue(entry.pct24h);
    if (num === null || !Number.isFinite(num)) return null;
    const text = (typeof entry.pct24h === 'string' && entry.pct24h.trim()) ? entry.pct24h.trim() : formatPct24h(num);
    if (!text) return null;
    return {
      pct: text,
      pctNum: num,
      down: num < 0
    };
  }

  function resolveTrackItemPct24h(item) {
    if (!item || typeof item !== 'object') return null;
    let num = Number.isFinite(item.pct24hNum) ? item.pct24hNum : parsePct24hValue(item.pct24h);
    let text = (typeof item.pct24h === 'string' && item.pct24h.trim()) ? item.pct24h.trim() : '';
    if (num === null) {
      const hp = parseTokenHref(item.href || '', item.chain || activeChain);
      if (hp.addr) {
        const normCh = normalizeDebotChainKey(hp.chain || item.chain || activeChain) || item.chain || activeChain;
        const cached = getCachedTokenMetrics(normCh, hp.addr);
        if (cached) {
          const cNum = Number.isFinite(cached.pct24hNum) ? cached.pct24hNum : parsePct24hValue(cached.pct24h);
          if (cNum !== null && Number.isFinite(cNum)) {
            num = cNum;
            text = (typeof cached.pct24h === 'string' && cached.pct24h.trim()) ? cached.pct24h.trim() : formatPct24h(cNum);
          }
        }
      }
    }
    if (num === null || !Number.isFinite(num)) return null;
    if (!text) text = formatPct24h(num);
    if (!text) return null;
    return { pct: text, pctNum: num, down: num < 0 };
  }

  function apply24hMetricToTrackItem(item, entry) {
    if (!item || typeof item !== 'object' || !entry) return false;
    const num = Number.isFinite(entry.pct24hNum) ? entry.pct24hNum : parsePct24hValue(entry.pct24h);
    if (num === null || !Number.isFinite(num)) return false;
    const text = (typeof entry.pct24h === 'string' && entry.pct24h.trim()) ? entry.pct24h.trim() : formatPct24h(num);
    if (!text) return false;
    const nextDown = num < 0;
    if (item.pct24h === text && item.pct24hNum === num && Boolean(item.pctDown) === nextDown) return false;
    item.pct24h = text;
    item.pct24hNum = num;
    item.pctDown = nextDown;
    return true;
  }

  function persistMetricsCache(immediate = true) {
    metricsCacheDirty = true;
    const now = Date.now();
    if (immediate || now - lastMetricsPersistAt >= 300 || typeof setTimeout !== 'function') {
      flushMetricsCacheNow();
      return;
    }
    if (!metricsPersistTimer) {
      metricsPersistTimer = setTimeout(() => {
        metricsPersistTimer = 0;
        if (metricsCacheDirty) flushMetricsCacheNow();
      }, 250);
      if (typeof metricsPersistTimer?.unref === 'function') metricsPersistTimer.unref();
    }
  }

  const pendingWsMetricsKeys = new Set();
  let wsMetricsRafId = 0;
  const pendingWsStreamScopes = new Map();
  let wsStreamRafId = 0;
  let sidebarDisabled = false;
  const apiFailCounts = new Map();
  const apiRetryTimers = new Set();

  function clearApiRetryTimers() {
    for (const t of apiRetryTimers) {
      try { clearTimeout(t); } catch {}
    }
    apiRetryTimers.clear();
  }

  function isDebotSidebarDisabled() {
    if (sidebarDisabled || currentOpts?.enabled === false) return true;
    if (typeof document !== 'undefined' && document.documentElement) {
      if (document.documentElement.getAttribute?.('data-xxyy-tap-disabled') === 'true') return true;
      if (document.documentElement.getAttribute?.('data-xxyy-debot-disabled') === 'true') return true;
    }
    return false;
  }

  function cancelDebotWsStreamRefresh() {
    if (wsStreamRafId && typeof cancelAnimationFrame === 'function') {
      try { cancelAnimationFrame(wsStreamRafId); } catch {}
    }
    wsStreamRafId = 0;
    pendingWsStreamScopes.clear();
  }

  function flushDebotWsStreamRefresh() {
    wsStreamRafId = 0;
    if (!pendingWsStreamScopes.size) return;
    if (isDebotSidebarDisabled() || !isDomConnected(dock)) {
      pendingWsStreamScopes.clear();
      return;
    }
    const entries = [...pendingWsStreamScopes.values()];
    pendingWsStreamScopes.clear();
    for (const entry of entries) {
      syncViewsForScope(entry.fk, entry.chain, entry.items, '', [...entry.newKeys]);
    }
  }

  function scheduleDebotWsStreamRefresh(fk, colChain, items, newKeys = []) {
    if (isDebotSidebarDisabled() || !isDomConnected(dock)) return;
    const scopeKey = scopeIdFor(colChain, fk);
    let entry = pendingWsStreamScopes.get(scopeKey);
    if (!entry) {
      entry = { fk, chain: colChain, items, newKeys: new Set() };
      pendingWsStreamScopes.set(scopeKey, entry);
    } else {
      entry.items = items;
    }
    if (Array.isArray(newKeys)) {
      for (const k of newKeys) {
        if (k) entry.newKeys.add(k);
      }
    }
    if (typeof requestAnimationFrame === 'function') {
      if (wsStreamRafId) return;
      wsStreamRafId = requestAnimationFrame(flushDebotWsStreamRefresh);
    } else {
      flushDebotWsStreamRefresh();
    }
  }

  function flushDebotWsMetricsRefresh() {
    wsMetricsRafId = 0;
    if (isDebotSidebarDisabled()) {
      pendingWsMetricsKeys.clear();
      return;
    }
    if (!pendingWsMetricsKeys.size) return;
    const touched = new Set(pendingWsMetricsKeys);
    pendingWsMetricsKeys.clear();
    persistMetricsCache(false);

    const openColScopes = new Set();
    if (isDomConnected(dock)) {
      for (const col of getCols()) {
        if (col.collapsed) continue;
        const cfk = feedKeyForCol(col);
        if (cfk.startsWith('twitter')) continue;
        openColScopes.add(resolveColEffectiveChain(col) + ':' + cfk);
      }
    }

    let anyCacheTouched = false;
    for (const [ck, list] of memCache.entries()) {
      if (!Array.isArray(list) || !list.length) continue;
      const colon = ck.indexOf(':');
      const ch = colon > 0 ? ck.slice(0, colon) : '';
      const fk = colon > 0 ? ck.slice(colon + 1) : ck;
      if (fk.startsWith('twitter')) continue;
      let listTouched = false;
      const nextArr = list.map(it => {
        const hp = parseTokenHref(it?.href || '', it?.chain || ch);
        const normCh = normalizeDebotChainKey(hp.chain || it?.chain || ch) || hp.chain || ch;
        const mk = hp.addr ? buildMetricsKey(normCh, hp.addr) : '';
        if (!mk || !touched.has(mk)) return it;
        const cachedM = getCachedTokenMetrics(normCh, hp.addr);
        if (cachedM) {
          const copy = { ...it };
          const changed = fk === 'track'
            ? apply24hMetricToTrackItem(copy, cachedM)
            : applyMetricsToTokenItem(copy, cachedM);
          if (changed) { listTouched = true; return copy; }
        }
        return it;
      });
      if (listTouched) {
        anyCacheTouched = true;
        memCache.set(ck, nextArr);
        if (openColScopes.has(ck)) syncViewsForScope(fk, ch, nextArr);
      }
    }
    if (anyCacheTouched) persistMemCache(false);
    emitMetricsUpdated([...touched]);
  }

  function isValidWsTwitterItem(item) {
    if (!item || typeof item !== 'object') return false;
    const author = compact(item.author || '');
    const text = compact(item.body || item.text || item.translation || '');
    const hasRich = Boolean(
      item.mediaUrl
      || (Array.isArray(item.images) && item.images.length)
      || item.video
      || item.linkCard
      || item.quoted
      || item.replyTo
      || item.nativeCardHtml
    );
    if (!author || (!text && !hasRich)) return false;
    if (/^0x[0-9a-f]{3,}(?:[0-9a-f]{5,}|(?:\.\.\.|…)[0-9a-f]*)$/i.test(author)) return false;
    if (/^[1-9A-HJ-NP-Za-km-z]{31,}$/.test(author)) return false;
    return true;
  }

  const NATIVE_FEED_DEBOUNCE_MS = 300;
  const WS_LAG_RETRY_MS = 450;
  const nativeFeedRefreshState = new Map();

  function cancelDebotNativeFeedRefreshes() {
    for (const st of nativeFeedRefreshState.values()) {
      if (st?.timer && typeof clearTimeout === 'function') {
        try { clearTimeout(st.timer); } catch {}
      }
      if (st?.retryTimer && typeof clearTimeout === 'function') {
        try { clearTimeout(st.retryTimer); } catch {}
      }
    }
    nativeFeedRefreshState.clear();
  }

  function scheduleDebotNativeFeedRefresh(base) {
    if (isDebotSidebarDisabled()) return false;
    if (base !== 'track' && base !== 'monitor') return false;
    if (!isDomConnected(dock) || (typeof document !== 'undefined' && document.hidden)) return false;
    const hasMatch = getCols().some(col => !col.collapsed && feedBaseKey(feedKeyForCol(col)) === base);
    if (!hasMatch) return false;

    let st = nativeFeedRefreshState.get(base);
    if (!st) {
      st = { inFlight: false, lastFiredAt: 0, pending: false, timer: 0, retryTimer: 0, burstSnaps: null };
      nativeFeedRefreshState.set(base, st);
    }

    const sigForList = list => {
      if (!Array.isArray(list) || !list.length) return '0';
      const top = list[0];
      return `${list.length}:${top?.id || top?.txHash || top?.href || top?.symbol || ''}:${top?.ts || ''}`;
    };

    const fireOnce = (isRetry = false, isTrailing = false) => {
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
      const cols = getCols();
      if (!isRetry && !st.burstSnaps) {
        const initSnaps = [];
        const seenInit = new Set();
        for (const col of cols) {
          if (col.collapsed) continue;
          const fk = feedKeyForCol(col);
          if (feedBaseKey(fk) !== base) continue;
          const colChain = resolveColEffectiveChain(col);
          const scopeKey = scopeIdFor(colChain, fk);
          if (seenInit.has(scopeKey)) continue;
          seenInit.add(scopeKey);
          initSnaps.push({ fk, colChain, sig: sigForList(getCache(colChain, fk)) });
        }
        st.burstSnaps = initSnaps;
      }
      const seenScopes = new Set();
      const promises = [];
      st.lastFiredAt = Date.now();
      for (const col of cols) {
        if (col.collapsed) continue;
        const fk = feedKeyForCol(col);
        if (feedBaseKey(fk) !== base) continue;
        const colChain = resolveColEffectiveChain(col);
        const scopeKey = scopeIdFor(colChain, fk);
        if (seenScopes.has(scopeKey)) continue;
        seenScopes.add(scopeKey);
        const res = triggerColFeedLoad(col, false, '', { bypassInFlight: true });
        if (res && typeof res.then === 'function') promises.push(res);
      }
      if (!promises.length) {
        st.burstSnaps = null;
        return;
      }
      st.inFlight = true;
      Promise.allSettled(promises).then(() => {
        st.inFlight = false;
        if (!isDomConnected(dock) || (typeof document !== 'undefined' && document.hidden)) {
          st.burstSnaps = null;
          return;
        }
        if (st.pending) {
          const wait = Math.max(0, NATIVE_FEED_DEBOUNCE_MS - (Date.now() - st.lastFiredAt));
          if (wait === 0) {
            if (!st.timer) fireOnce(false, true);
          } else if (!st.timer && typeof setTimeout === 'function') {
            st.timer = setTimeout(() => {
              st.timer = 0;
              if (!st.inFlight && st.pending && isDomConnected(dock)) fireOnce(false, true);
            }, wait);
            if (typeof st.timer?.unref === 'function') st.timer.unref();
          }
          return;
        }
        const checkSnaps = st.burstSnaps || [];
        st.burstSnaps = null;
        if (!isRetry && !isTrailing && !st.timer && !st.retryTimer && typeof setTimeout === 'function') {
          const unchanged = checkSnaps.length > 0 && checkSnaps.every(s => sigForList(getCache(s.colChain, s.fk)) === s.sig);
          if (unchanged) {
            st.retryTimer = setTimeout(() => {
              st.retryTimer = 0;
              if (!st.inFlight && !st.pending && !st.timer && isDomConnected(dock)) fireOnce(true, false);
            }, WS_LAG_RETRY_MS);
            if (typeof st.retryTimer?.unref === 'function') st.retryTimer.unref();
          }
        }
      });
    };

    const now = Date.now();
    if (!st.inFlight && (!st.lastFiredAt || (now - st.lastFiredAt) >= NATIVE_FEED_DEBOUNCE_MS)) {
      fireOnce(false, false);
      return true;
    }
    st.pending = true;
    if (!st.timer && typeof setTimeout === 'function') {
      const wait = Math.max(1, NATIVE_FEED_DEBOUNCE_MS - (now - st.lastFiredAt));
      st.timer = setTimeout(() => {
        st.timer = 0;
        if (!st.inFlight && st.pending && isDomConnected(dock)) fireOnce(false, true);
      }, wait);
      if (typeof st.timer?.unref === 'function') st.timer.unref();
    }
    return true;
  }

  function cancelDebotWsMetricsRefresh() {
    if (wsMetricsRafId && typeof cancelAnimationFrame === 'function') {
      try { cancelAnimationFrame(wsMetricsRafId); } catch {}
    }
    wsMetricsRafId = 0;
    pendingWsMetricsKeys.clear();
  }

  function scheduleDebotWsMetricsRefresh(touchedKeys) {
    if (isDebotSidebarDisabled() || !touchedKeys || !touchedKeys.size) return;
    for (const k of touchedKeys) pendingWsMetricsKeys.add(k);
    if (typeof requestAnimationFrame === 'function') {
      if (wsMetricsRafId) return;
      wsMetricsRafId = requestAnimationFrame(flushDebotWsMetricsRefresh);
    } else {
      flushDebotWsMetricsRefresh();
    }
  }

  function buildMetricsKey(chain, rawAddr) {
    const ch = String(chain || '').trim().toLowerCase();
    const cleanAddr = String(rawAddr || '').trim().replace(/^\d+_/, '');
    if (!ch || !cleanAddr) return '';
    return ch + ':' + (/^0x/i.test(cleanAddr) ? cleanAddr.toLowerCase() : cleanAddr);
  }

  function getCachedTokenMetrics(chain, rawAddr) {
    const key = buildMetricsKey(chain, rawAddr);
    if (!key) return null;
    const hit = metricsMemCache.get(key);
    if (!hit) return null;
    if (Date.now() - (Number(hit.ts) || 0) >= METRICS_TTL_MS) {
      metricsMemCache.delete(key);
      return null;
    }
    return hit;
  }

  function normalizeMetricsApiPayload(payload) {
    const data = (payload && typeof payload === 'object' && payload.data && typeof payload.data === 'object')
      ? payload.data
      : (payload && typeof payload === 'object' ? payload : null);
    if (!data) return null;
    const subObjs = [data];
    for (const k of ['token', 'token_info', 'tokenInfo', 'market_info', 'marketInfo', 'pair', 'stats', 'metrics']) {
      if (data[k] && typeof data[k] === 'object' && !Array.isArray(data[k])) subObjs.push(data[k]);
    }
    const m = (data.metrics && typeof data.metrics === 'object') ? data.metrics : {};

    const parseRatioPct = entry => {
      if (entry == null) return null;
      const raw = typeof entry === 'object' ? entry.percent : entry;
      if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return null;
      const num = Number(raw);
      if (!Number.isFinite(num)) return null;
      return num * 100;
    };

    const pct5mNum = parseRatioPct(m['5m'] ?? data.market_info?.percent_5m ?? data.token_info?.percent_5m ?? data.percent_5m);
    const pct1hNum = parseRatioPct(m['1h'] ?? data.market_info?.percent_1h ?? data.token_info?.percent_1h ?? data.percent_1h);
    let pct24hNum = null;
    for (const src of subObjs) {
      const r24 = parseRatioPct(src.metrics?.['24h'] ?? (src === m ? src['24h'] : undefined) ?? src.percent_24h ?? src.percent24h);
      if (r24 !== null) { pct24hNum = r24; break; }
      const d24 = parsePct24hValue(src.price_change_24h ?? src.priceChange24h ?? src.price_change_percent_24h ?? src.priceChangePercent24h ?? src.pct_24h ?? src.pct24h);
      if (d24 !== null && Number.isFinite(d24)) { pct24hNum = d24; break; }
    }
    const mktCap = Number(data.mkt_cap ?? data.market_cap ?? data.mc);
    const rawPrice = Number(data.price ?? data.price_usd ?? data.usd_price ?? 0);
    const price = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : 0;
    const mcNum = Number.isFinite(mktCap) && mktCap > 0 ? mktCap : 0;
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
    const lp = resolveTokenLaunchpad(data, baseOrigin);

    return {
      price,
      priceNum: price,
      priceText: price > 0 ? formatCompactPriceUsd(price) : '',
      mcNum,
      mc: mcNum > 0 ? formatCompactUsd(mcNum) : '',
      pct5mNum,
      pct1hNum,
      pct24hNum,
      pct5m: pct5mNum !== null ? formatPct24h(pct5mNum) : '',
      pct1h: pct1hNum !== null ? formatPct24h(pct1hNum) : '',
      pct24h: pct24hNum !== null ? formatPct24h(pct24hNum) : '',
      ...(lp.launchpad ? { launchpad: lp.launchpad } : {}),
      ...(lp.launchpadIcon ? { launchpadIcon: lp.launchpadIcon } : {}),
      ts: Date.now()
    };
  }

  function syncItemPeriodMaps(item) {
    if (!item || typeof item !== 'object') return;
    const pcts = (item.pcts && typeof item.pcts === 'object') ? { ...item.pcts } : {};
    const pctNums = (item.pctNums && typeof item.pctNums === 'object') ? { ...item.pctNums } : {};
    for (const [p, sKey, nKey] of [['5m', 'pct5m', 'pct5mNum'], ['1h', 'pct1h', 'pct1hNum'], ['24h', 'pct24h', 'pct24hNum']]) {
      if (typeof item[sKey] === 'string' && item[sKey]) {
        pcts[p] = item[sKey];
        const parsed = Number.isFinite(item[nKey]) ? item[nKey] : parsePct24hValue(item[sKey]);
        if (parsed !== null && Number.isFinite(parsed)) pctNums[p] = parsed;
      }
    }
    if (Object.keys(pcts).length > 0) {
      item.pcts = pcts;
      item.pctNums = pctNums;
    }
  }

  function applyMetricsToTokenItem(item, entry) {
    if (!item || typeof item !== 'object' || !entry) return false;
    let changed = false;
    const entryPriceNum = Number(entry.priceNum ?? entry.price ?? 0);
    const entryPriceStr = entry.priceText || (Number.isFinite(entryPriceNum) && entryPriceNum > 0 ? formatCompactPriceUsd(entryPriceNum) : '');
    if (entryPriceStr && entryPriceStr !== item.price) {
      item.price = entryPriceStr;
      changed = true;
    }
    if (Number.isFinite(entryPriceNum) && entryPriceNum > 0 && entryPriceNum !== item.priceNum) {
      item.priceNum = entryPriceNum;
      changed = true;
    }
    if (entry.launchpad && !item.launchpad) {
      item.launchpad = entry.launchpad;
      changed = true;
    }
    if (entry.launchpadIcon && !item.launchpadIcon) {
      item.launchpadIcon = entry.launchpadIcon;
      changed = true;
    }
    if (entry.mc && entry.mc !== item.mc) {
      item.mc = entry.mc;
      changed = true;
    }
    if (entry.mcNum > 0 && entry.mcNum !== item.mcNum) {
      item.mcNum = entry.mcNum;
      changed = true;
    }
    for (const [k, numKey] of [['pct5m', 'pct5mNum'], ['pct1h', 'pct1hNum'], ['pct24h', 'pct24hNum']]) {
      if (entry[k] && entry[k] !== item[k]) {
        item[k] = entry[k];
        changed = true;
      }
      if (entry[numKey] !== null && entry[numKey] !== undefined && entry[numKey] !== item[numKey]) {
        item[numKey] = entry[numKey];
        changed = true;
      }
    }
    if (entry.pct24h) {
      const nextDown = entry.pct24h.startsWith('-');
      if (item.pct !== entry.pct24h || item.pctDown !== nextDown) {
        item.pct = entry.pct24h;
        item.pctDown = nextDown;
        changed = true;
      }
      if (typeof item.value === 'string' && item.value.trim().endsWith('%') && item.value !== entry.pct24h) {
        item.value = entry.pct24h;
        item.down = nextDown;
        changed = true;
      }
    }
    syncItemPeriodMaps(item);
    return changed;
  }

  function pumpMetricsQueue() {
    while (activeMetricsWorkers < MAX_METRICS_CONCURRENCY && metricsQueue.length > 0) {
      const job = metricsQueue.shift();
      activeMetricsWorkers++;
      Promise.resolve().then(job.run).then(job.resolve, job.reject).finally(() => {
        activeMetricsWorkers--;
        pumpMetricsQueue();
      });
    }
  }

  function enqueueMetricsTask(run) {
    return new Promise((resolve, reject) => {
      metricsQueue.push({ run, resolve, reject });
      pumpMetricsQueue();
    });
  }

  function extractTokenTargetDescriptor(target, chainHint = '') {
    if (!target || typeof target !== 'object') return null;
    const parsed = target.href ? parseTokenHref(target.href, chainHint) : { chain: '', addr: '' };
    const chain = String(target.chain || parsed.chain || chainHint || '').trim().toLowerCase();
    const rawToken = String(target.token || target.address || parsed.addr || '').trim();
    const token = rawToken.replace(/^\d+_/, '');
    const pair = String(target.pair || target.pair_address || target.pool_address || '').trim();
    if (!chain || !token) return null;
    return { chain, token, pair };
  }

  async function fetchSingleTokenMetrics(desc, opts = {}) {
    const key = buildMetricsKey(desc.chain, desc.token);
    if (!key) return null;
    if (!opts.force) {
      const cached = getCachedTokenMetrics(desc.chain, desc.token);
      if (cached) return cached;
    }
    if (metricsInFlight.has(key)) return metricsInFlight.get(key);

    const fetchFn = opts.fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (typeof fetchFn !== 'function') return null;

    const promise = enqueueMetricsTask(async () => {
      const qs = new URLSearchParams({
        chain: desc.chain,
        token: desc.token,
        pair: desc.pair || ''
      });
      const tryFetchNormalized = async url => {
        try {
          const res = await fetchFn(url, {
            method: 'GET',
            credentials: 'include',
            headers: { accept: 'application/json' }
          });
          if (!res || (res.ok === false && res.status !== 200)) return null;
          const json = await res.json();
          if (json && typeof json.code === 'number' && json.code !== 0) return null;
          return normalizeMetricsApiPayload(json);
        } catch {
          return null;
        }
      };
      let normalized = await tryFetchNormalized('/api/dashboard/token/market/metrics?' + qs.toString());
      if (!normalized || (normalized.pct24hNum === null && !normalized.pct24h)) {
        const qsInfo = new URLSearchParams({ chain: desc.chain, token: desc.token });
        const infoNorm = await tryFetchNormalized('/api/dashboard/token/detail?' + qsInfo.toString())
          || await tryFetchNormalized('/api/market/token/info?' + qsInfo.toString())
          || await tryFetchNormalized('/api/dashboard/token/info?' + qsInfo.toString())
          || await tryFetchNormalized('/api/dashboard/token/pool/info?' + qsInfo.toString());
        if (infoNorm && (infoNorm.pct24hNum !== null || infoNorm.pct24h || !normalized)) {
          normalized = normalized ? { ...normalized, ...infoNorm, pct24h: infoNorm.pct24h || normalized.pct24h, pct24hNum: infoNorm.pct24hNum ?? normalized.pct24hNum } : infoNorm;
        }
      }
      if (normalized) {
        metricsMemCache.set(key, normalized);
        persistMetricsCache();
        emitMetricsUpdated([key]);
      }
      return normalized;
    }).finally(() => {
      metricsInFlight.delete(key);
    });

    metricsInFlight.set(key, promise);
    return promise;
  }

  async function fetchDebotTokenMetrics(target, opts = {}) {
    const chainHint = String(opts?.chain || activeChain || '').toLowerCase();
    if (Array.isArray(target)) {
      const tasks = [];
      for (const item of target) {
        if (!item || typeof item !== 'object') continue;
        const desc = extractTokenTargetDescriptor(item, chainHint);
        if (!desc) continue;
        const cached = !opts.force ? getCachedTokenMetrics(desc.chain, desc.token) : null;
        if (cached) {
          applyMetricsToTokenItem(item, cached);
          continue;
        }
        const needsFetch = Boolean(
          opts.force
          || !item.mc
          || !item.pct5m
          || !item.pct1h
          || !item.pct24h
        );
        if (!needsFetch) continue;
        tasks.push(
          fetchSingleTokenMetrics(desc, opts).then(entry => {
            if (entry) applyMetricsToTokenItem(item, entry);
            return entry;
          })
        );
      }
      if (tasks.length) await Promise.all(tasks);
      return target;
    }

    const desc = extractTokenTargetDescriptor(target, chainHint);
    if (!desc) return null;
    const entry = await fetchSingleTokenMetrics(desc, opts);
    if (entry && target && typeof target === 'object' && (target.kind === 'token' || 'pct' in target || 'mc' in target)) {
      applyMetricsToTokenItem(target, entry);
    }
    return entry;
  }

  function normalizeTokSortSpec(raw) {
    const period = TOKEN_SORT_PERIODS.includes(raw?.period) ? raw.period : '24h';
    const dir = TOKEN_SORT_DIRS.includes(raw?.dir) ? raw.dir : 'none';
    return { period, dir };
  }

  function resolveTokenDisplayPct(item, period = '24h') {
    const p = TOKEN_SORT_PERIODS.includes(period) ? period : '24h';
    const empty = { text: '', pct: '', value: '', num: NaN, down: false, pctDown: false, missing: true, period: p, toString() { return ''; } };
    if (!item || typeof item !== 'object') return empty;

    const hasNonEmpty = v => v !== undefined && v !== null && v !== '';
    const hasExplicitMap = Boolean(
      (item.pcts && typeof item.pcts === 'object' && Object.keys(item.pcts).length > 0)
      || (item.pctNums && typeof item.pctNums === 'object' && Object.keys(item.pctNums).length > 0)
      || (item.metrics && typeof item.metrics === 'object' && Object.keys(item.metrics).length > 0)
      || hasNonEmpty(item.pct5m) || hasNonEmpty(item.pct1h) || hasNonEmpty(item.pct24h)
      || Number.isFinite(item.pct5mNum) || Number.isFinite(item.pct1hNum) || Number.isFinite(item.pct24hNum)
    );

    let rawVal = undefined;
    if (p === '5m') {
      rawVal = item.pct5m ?? item.pct5mNum ?? item.pcts?.['5m'] ?? item.pctNums?.['5m'] ?? item.percent_5m ?? item.pct_5m ?? item.change5m ?? item.pctByPeriod?.['5m'];
    } else if (p === '1h') {
      rawVal = item.pct1h ?? item.pct1hNum ?? item.pcts?.['1h'] ?? item.pctNums?.['1h'] ?? item.percent_1h ?? item.pct_1h ?? item.change1h ?? item.pctByPeriod?.['1h'];
    } else {
      rawVal = item.pct24h ?? item.pct24hNum ?? item.pcts?.['24h'] ?? item.pctNums?.['24h'] ?? item.percent_24h ?? item.pct_24h ?? item.change24h ?? item.pctByPeriod?.['24h'];
    }

    if ((rawVal === undefined || rawVal === null || rawVal === '') && item.metrics && typeof item.metrics === 'object' && p in item.metrics) {
      const mEntry = item.metrics[p];
      if (mEntry && typeof mEntry === 'object' && 'percent' in mEntry) {
        const ratio = Number(mEntry.percent);
        if (Number.isFinite(ratio)) rawVal = ratio * 100;
      } else {
        rawVal = mEntry;
      }
    }

    if ((rawVal === undefined || rawVal === null || rawVal === '') && !hasExplicitMap && p === '24h') {
      if (typeof item.pct === 'string' && item.pct.trim()) {
        rawVal = item.pct;
      } else if (typeof item.value === 'string' && item.value.trim().endsWith('%')) {
        rawVal = item.value;
      }
    }

    const num = parsePct24hValue(rawVal);
    if (num === null || !Number.isFinite(num)) return empty;
    const text = formatPct24h(num);
    const down = num < 0 || text.startsWith('-');
    return {
      text,
      pct: text,
      value: text,
      num,
      down,
      pctDown: down,
      missing: false,
      period: p,
      toString() { return text; }
    };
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

  function getCurrentFavOrder() {
    const raw = currentOpts?.favOrder;
    if (globalThis.xxDebotPrefs?.cleanFavOrder) {
      return globalThis.xxDebotPrefs.cleanFavOrder(raw);
    }
    if (!Array.isArray(raw)) return [];
    const out = [];
    const seen = new Set();
    for (const item of raw) {
      if (item === null || item === undefined) continue;
      const s = String(item).trim();
      if (!s || seen.has(s)) continue;
      seen.add(s);
      out.push(s);
      if (out.length >= 500) break;
    }
    return out;
  }

  function getFavOrderKey(item, fallbackChain = '') {
    if (!item || typeof item !== 'object') return '';
    const rawHref = String(item.href || '').trim();
    const rawChain = item.chain || fallbackChain || '';
    const parsed = parseTokenHref(rawHref, rawChain);
    const normChain = canonicalDebotChain(item.chain || parsed.chain || fallbackChain || '')
      || normalizeDebotChainKey(item.chain || parsed.chain || fallbackChain || '');
    let addr = String(parsed.addr || item.address || '').trim();
    if (/^\d+_0x/i.test(addr)) addr = addr.replace(/^\d+_/, '');
    if (/^0x/i.test(addr)) addr = addr.toLowerCase();
    if (!normChain || !addr) return '';
    return normChain + ':' + addr;
  }

  function applyFavManualOrder(items, favOrder, fallbackChain = '') {
    const list = Array.isArray(items) ? items.slice() : [];
    const order = Array.isArray(favOrder) ? favOrder : [];
    if (list.length <= 1 || !order.length) return list;
    const rankByKey = new Map();
    for (let i = 0; i < order.length; i++) {
      const k = String(order[i] || '').trim();
      if (k && !rankByKey.has(k)) rankByKey.set(k, i);
    }
    if (!rankByKey.size) return list;
    const matchedSlots = [];
    const matchedEntries = [];
    for (let i = 0; i < list.length; i++) {
      const k = getFavOrderKey(list[i], fallbackChain);
      const rank = k ? rankByKey.get(k) : undefined;
      if (rank !== undefined) {
        matchedSlots.push(i);
        matchedEntries.push({ item: list[i], rank, origIdx: i });
      }
    }
    if (matchedEntries.length <= 1) return list;
    matchedEntries.sort((a, b) => (a.rank - b.rank) || (a.origIdx - b.origIdx));
    for (let j = 0; j < matchedSlots.length; j++) {
      list[matchedSlots[j]] = matchedEntries[j].item;
    }
    return list;
  }

  function mergeFavOrderAfterDrag(prevFavOrder, preDragDisplayItems, postDragDisplayItems, fallbackChain = '') {
    const cleanPrev = [];
    const seenPrev = new Set();
    for (const entry of (Array.isArray(prevFavOrder) ? prevFavOrder : [])) {
      if (entry === null || entry === undefined) continue;
      const s = String(entry).trim();
      if (!s || seenPrev.has(s)) continue;
      seenPrev.add(s);
      cleanPrev.push(s);
    }
    const postKeys = [];
    const seenPost = new Set();
    for (const it of (Array.isArray(postDragDisplayItems) ? postDragDisplayItems : [])) {
      const k = getFavOrderKey(it, fallbackChain);
      if (!k || seenPost.has(k)) continue;
      seenPost.add(k);
      postKeys.push(k);
    }
    if (!postKeys.length) return cleanPrev.slice(0, 500);

    const visibleKeySet = new Set(postKeys);
    for (const it of (Array.isArray(preDragDisplayItems) ? preDragDisplayItems : [])) {
      const k = getFavOrderKey(it, fallbackChain);
      if (k) visibleKeySet.add(k);
    }

    const prevSlots = [];
    for (let i = 0; i < cleanPrev.length; i++) {
      if (visibleKeySet.has(cleanPrev[i])) prevSlots.push(i);
    }
    if (!prevSlots.length) {
      return [...cleanPrev, ...postKeys].slice(0, 500);
    }

    const postBuckets = [];
    let pendingUnseen = [];
    for (const k of postKeys) {
      if (seenPrev.has(k)) {
        postBuckets.push([...pendingUnseen, k]);
        pendingUnseen = [];
      } else {
        pendingUnseen.push(k);
      }
    }
    if (pendingUnseen.length) {
      if (postBuckets.length) {
        postBuckets[postBuckets.length - 1].push(...pendingUnseen);
      } else {
        postBuckets.push([...pendingUnseen]);
      }
    }

    const out = [];
    const emitted = new Set();
    const pushKey = k => {
      if (!k || emitted.has(k)) return;
      emitted.add(k);
      out.push(k);
    };
    let bucketIdx = 0;
    for (let i = 0; i < cleanPrev.length; i++) {
      const k = cleanPrev[i];
      if (!visibleKeySet.has(k)) {
        pushKey(k);
      } else if (bucketIdx < postBuckets.length) {
        for (const pk of postBuckets[bucketIdx++]) pushKey(pk);
      }
    }
    while (bucketIdx < postBuckets.length) {
      for (const pk of postBuckets[bucketIdx++]) pushKey(pk);
    }
    return out.slice(0, 500);
  }

  const FAV_TOMBSTONE_TTL_MS = 45000;
  const FAV_TOMBSTONE_LS_KEY = 'debot_fav_tombstones';
  const favTombstones = new Map();

  function resolveFavTombstoneKey(itemOrKey, fallbackChain = '') {
    if (!itemOrKey) return '';
    if (typeof itemOrKey === 'string') {
      const s = itemOrKey.trim();
      const colon = s.indexOf(':');
      if (colon > 0) {
        const ch = canonicalDebotChain(s.slice(0, colon)) || normalizeDebotChainKey(s.slice(0, colon));
        let addr = s.slice(colon + 1).trim().replace(/^\d+_/, '');
        if (/^0x/i.test(addr)) addr = addr.toLowerCase();
        return (ch && addr) ? (ch + ':' + addr) : s;
      }
      return s;
    }
    return getFavOrderKey(itemOrKey, fallbackChain);
  }

  function normalizeFavActionTarget(item, fallbackChain = '') {
    if (!item || typeof item !== 'object') return { chain: '', addr: '', key: '' };
    const parsed = parseTokenHref(String(item.href || '').trim(), item.chain || fallbackChain || '');
    const chain = canonicalDebotChain(item.chain || parsed.chain || fallbackChain || '')
      || normalizeDebotChainKey(item.chain || parsed.chain || fallbackChain || '')
      || 'solana';
    let addr = String(parsed.addr || item.address || '').trim().replace(/^\d+_/, '');
    if (chain !== 'solana' && /^0x/i.test(addr)) addr = addr.toLowerCase();
    const key = resolveFavTombstoneKey({ chain, address: addr, href: item.href || '' }, chain);
    return { chain, addr, key };
  }

  function persistFavTombstonesOnly() {
    const now = Date.now();
    for (const [k, ts] of [...favTombstones.entries()]) {
      if (!(Number(ts) > 0) || now - ts >= FAV_TOMBSTONE_TTL_MS) favTombstones.delete(k);
    }
    try {
      if (typeof localStorage !== 'undefined') {
        if (favTombstones.size) {
          localStorage.setItem?.(FAV_TOMBSTONE_LS_KEY, JSON.stringify(Object.fromEntries(favTombstones)));
        } else {
          localStorage.removeItem?.(FAV_TOMBSTONE_LS_KEY);
        }
      }
    } catch {}
  }

  function syncFavTombstonesStore(writeBack = false) {
    const now = Date.now();
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
        const raw = localStorage.getItem(FAV_TOMBSTONE_LS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            for (const [k, v] of Object.entries(parsed)) {
              const nk = resolveFavTombstoneKey(k);
              const ts = Number(v) || 0;
              if (nk && ts > 0 && now - ts < FAV_TOMBSTONE_TTL_MS) {
                const cur = favTombstones.get(nk) || 0;
                if (ts > cur) favTombstones.set(nk, ts);
              }
            }
          }
        }
      }
    } catch {}
    for (const [k, ts] of [...favTombstones.entries()]) {
      if (!(Number(ts) > 0) || now - ts >= FAV_TOMBSTONE_TTL_MS) favTombstones.delete(k);
    }
    if (writeBack) {
      persistFavTombstonesOnly();
    }
  }

  function markFavTombstone(itemOrKey, fallbackChain = '') {
    const k = resolveFavTombstoneKey(itemOrKey, fallbackChain);
    if (!k) return;
    syncFavTombstonesStore(false);
    favTombstones.set(k, Date.now());
    persistFavTombstonesOnly();
  }

  function unmarkFavTombstone(itemOrKey, fallbackChain = '') {
    const k = resolveFavTombstoneKey(itemOrKey, fallbackChain);
    if (!k) return;
    syncFavTombstonesStore(false);
    favTombstones.delete(k);
    persistFavTombstonesOnly();
  }

  function isFavTombstoned(itemOrKey, fallbackChain = '') {
    const k = resolveFavTombstoneKey(itemOrKey, fallbackChain);
    if (!k) return false;
    syncFavTombstonesStore(false);
    const ts = favTombstones.get(k);
    return Boolean(ts && Date.now() - ts < FAV_TOMBSTONE_TTL_MS);
  }

  function clearFavTombstones() {
    favTombstones.clear();
    try { localStorage?.removeItem?.(FAV_TOMBSTONE_LS_KEY); } catch {}
  }

  function filterFavTombstonedItems(items, fallbackChain = '') {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) return [];
    syncFavTombstonesStore(false);
    if (!favTombstones.size) return list;
    return list.filter(it => !isFavTombstoned(it, fallbackChain));
  }

  function buildPinnedTopFavOrder(prevFavOrder, visibleItems, targetItem, fallbackChain = '') {
    const targetKey = getFavOrderKey(targetItem, fallbackChain);
    const cleanPrev = [];
    const seen = new Set();
    for (const entry of (Array.isArray(prevFavOrder) ? prevFavOrder : [])) {
      if (entry === null || entry === undefined) continue;
      const s = String(entry).trim();
      if (!s || seen.has(s)) continue;
      seen.add(s);
      cleanPrev.push(s);
    }
    if (!targetKey) return cleanPrev.slice(0, 500);
    const out = [targetKey];
    const emitted = new Set([targetKey]);
    for (const k of cleanPrev) {
      if (!k || emitted.has(k)) continue;
      emitted.add(k);
      out.push(k);
    }
    for (const it of (Array.isArray(visibleItems) ? visibleItems : [])) {
      const k = getFavOrderKey(it, fallbackChain);
      if (!k || emitted.has(k)) continue;
      emitted.add(k);
      out.push(k);
    }
    return out.slice(0, 500);
  }

  function getFavVisibleDisplayItems(col, colChain) {
    const raw = getCache(colChain, 'fav') || getCache('all', 'fav') || [];
    const scoped = colChain && colChain !== 'all' ? filterItemsByDebotChain(raw, colChain) : raw;
    const clean = filterFavTombstonedItems(scoped, colChain);
    const tokSort = normalizeTokSortSpec(col?.tokSort);
    let displayItems = sortTokenItems(clean, tokSort);
    const favOrder = getCurrentFavOrder();
    if (tokSort.dir === 'none' && favOrder.length) {
      displayItems = applyFavManualOrder(displayItems, favOrder, colChain);
    }
    return displayItems;
  }

  function pinFavItemToTop(item, colId = '') {
    const cols = getCols();
    const targetCol = (colId ? cols.find(c => c.id === colId) : null) || cols.find(c => c.active === 'fav') || cols[0] || null;
    const colChain = targetCol ? resolveColEffectiveChain(targetCol) : (normalizeDebotChainKey(item?.chain || activeChain) || 'solana');
    const view = targetCol ? colViews.get(targetCol.id) : null;
    const domRows = view?.list ? [...(view.list.children || [])].filter(el => el?.dataset?.xxdbSbKind === 'token' && el._xxItem).map(el => el._xxItem) : [];
    const visibleItems = domRows.length ? domRows : getFavVisibleDisplayItems(targetCol, colChain);
    const nextOrder = buildPinnedTopFavOrder(getCurrentFavOrder(), visibleItems, item, colChain);
    if (!nextOrder.length) return [];

    const savedScrolls = snapshotViewScrollTops();
    currentOpts = { ...currentOpts, favOrder: nextOrder };
    globalThis.xxDebotPrefs?.setFavOrder?.(nextOrder);
    if (targetCol && normalizeTokSortSpec(targetCol.tokSort).dir !== 'none') {
      mutateCol(targetCol.id, c => {
        const prev = normalizeTokSortSpec(c.tokSort);
        c.tokSort = { period: prev.period, dir: 'none' };
      });
    }

    const latestCols = getCols();
    for (const c of latestCols) {
      if (c.active !== 'fav' || c.collapsed) continue;
      const v = colViews.get(c.id);
      if (!v) continue;
      v.lastSig = '';
      paintColumnView(v, c, latestCols.length);
    }
    restoreViewScrollTops(savedScrolls);

    if (Array.isArray(favGroupsCache) && favGroupsCache.length === 1 && hasFetchImpl()) {
      const gid = favGroupsCache[0]?.groupId;
      const { chain: normChain, addr: normAddr } = normalizeFavActionTarget(item, colChain);
      if (gid && normChain && normAddr) {
        const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
        fetchJsonWithTimeout(`${baseOrigin}/api/self-select/token/group/pin_token`, {
          method: 'POST',
          body: { group_id: Number(gid) || gid, items: [{ chain: normChain, token_address: normAddr }] }
        }).catch(() => {});
      }
    }
    return nextOrder;
  }

  function snapshotAllFavCaches() {
    const snapMem = new Map();
    const snapTs = new Map();
    const snapEmpty = new Map();
    for (const [k, v] of memCache.entries()) {
      const colon = k.indexOf(':');
      const fk = colon > 0 ? k.slice(colon + 1) : k;
      if (feedBaseKey(fk) !== 'fav') continue;
      snapMem.set(k, Array.isArray(v) ? v.slice() : v);
      if (warmCacheTs.has(k)) snapTs.set(k, warmCacheTs.get(k));
    }
    for (const [sk, msg] of feedEmptyMsg.entries()) {
      if (sk.endsWith(':fav')) snapEmpty.set(sk, msg);
    }
    return { snapMem, snapTs, snapEmpty };
  }

  function restoreAllFavCaches(snap) {
    if (!snap) return;
    for (const k of [...memCache.keys()]) {
      const colon = k.indexOf(':');
      const fk = colon > 0 ? k.slice(colon + 1) : k;
      if (feedBaseKey(fk) === 'fav') {
        memCache.delete(k);
        warmCacheTs.delete(k);
      }
    }
    for (const [k, v] of snap.snapMem.entries()) {
      memCache.set(k, Array.isArray(v) ? v.slice() : v);
      if (snap.snapTs.has(k)) warmCacheTs.set(k, snap.snapTs.get(k));
    }
    for (const sk of [...feedEmptyMsg.keys()]) {
      if (sk.endsWith(':fav')) feedEmptyMsg.delete(sk);
    }
    for (const [sk, msg] of snap.snapEmpty.entries()) {
      feedEmptyMsg.set(sk, msg);
    }
    persistMemCache(true);
  }

  function paintActiveFavColumns(savedScrolls = null) {
    const colsNow = getCols();
    const zh = isZh();
    for (const c of colsNow) {
      if (c.active !== 'fav' || c.collapsed) continue;
      const v = colViews.get(c.id);
      if (!v) continue;
      const colChain = resolveColEffectiveChain(c);
      const scopeKey = scopeIdFor(colChain, feedKeyForCol(c));
      const remaining = getCache(colChain, 'fav');
      if (!remaining || !remaining.length) {
        feedEmptyMsg.set(scopeKey, zh ? '暂无自选代币' : 'No watchlist tokens yet');
      } else {
        feedEmptyMsg.delete(scopeKey);
      }
      v.lastSig = '';
      paintColumnView(v, c, colsNow.length);
    }
    if (savedScrolls) restoreViewScrollTops(savedScrolls);
  }

  async function unfavoriteFavItem(item, colId = '') {
    const cols = getCols();
    const targetCol = (colId ? cols.find(c => c.id === colId) : null) || cols.find(c => c.active === 'fav') || null;
    const colChain = targetCol ? resolveColEffectiveChain(targetCol) : (normalizeDebotChainKey(item?.chain || activeChain) || 'solana');
    const { chain: normChain, addr: normAddr, key: targetKey } = normalizeFavActionTarget(item, colChain);
    if (!targetKey || !normAddr) return { ok: false, reason: 'invalid_item' };

    const prevSnapshot = snapshotAllFavCaches();
    const prevFavOrder = getCurrentFavOrder();
    const savedScrolls = snapshotViewScrollTops();

    markFavTombstone(targetKey, normChain);

    for (const [k, v] of [...memCache.entries()]) {
      const colon = k.indexOf(':');
      const ch = colon > 0 ? k.slice(0, colon) : 'all';
      const fk = colon > 0 ? k.slice(colon + 1) : k;
      if (feedBaseKey(fk) !== 'fav' || !Array.isArray(v)) continue;
      const next = v.filter(it => resolveFavTombstoneKey(it, ch) !== targetKey);
      if (next.length) {
        memCache.set(k, next);
        warmCacheTs.set(k, Date.now());
      } else {
        memCache.delete(k);
        warmCacheTs.delete(k);
      }
    }
    persistMemCache(true);

    const nextFavOrder = prevFavOrder.filter(k => resolveFavTombstoneKey(k) !== targetKey);
    let favOrderWritePromise = null;
    if (nextFavOrder.length !== prevFavOrder.length) {
      currentOpts = { ...currentOpts, favOrder: nextFavOrder };
      favOrderWritePromise = globalThis.xxDebotPrefs?.setFavOrder?.(nextFavOrder) || null;
    }

    paintActiveFavColumns(savedScrolls);

    const syncKey = 'debot:favorite-token-sync:v2';
    const oldSyncVal = typeof localStorage !== 'undefined' ? (localStorage.getItem?.(syncKey) ?? null) : null;
    const newSyncVal = JSON.stringify({
      items: [{ chain: normChain, tokenAddress: normAddr }],
      isCollected: false,
      changedAt: Date.now()
    });
    try { localStorage?.setItem?.(syncKey, newSyncVal); } catch {}
    try {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        const ev = typeof StorageEvent === 'function'
          ? new StorageEvent('storage', {
            key: syncKey,
            oldValue: oldSyncVal,
            newValue: newSyncVal,
            url: typeof location !== 'undefined' ? location.href : 'https://debot.ai/'
          })
          : { type: 'storage', key: syncKey, oldValue: oldSyncVal, newValue: newSyncVal };
        window.dispatchEvent(ev);
      }
    } catch {}

    if (hasFetchImpl()) {
      const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
      const res = await fetchJsonWithTimeout(`${baseOrigin}/api/self-select/token/group/delete_token`, {
        method: 'POST',
        body: { delete_type: 1, chain: normChain, token_address: normAddr }
      });
      if (!res.ok && res.reason !== 'no_fetch' && (res.status >= 400 || res.reason === 'api_code')) {
        const rbScrolls = snapshotViewScrollTops();
        unmarkFavTombstone(targetKey, normChain);
        restoreAllFavCaches(prevSnapshot);
        currentOpts = { ...currentOpts, favOrder: prevFavOrder };
        if (nextFavOrder.length !== prevFavOrder.length || prevFavOrder.length) {
          await (globalThis.xxDebotPrefs?.setFavOrder?.(prevFavOrder) || Promise.resolve());
        }
        paintActiveFavColumns(rbScrolls);
        return { ok: false, rolledBack: true, res };
      }
      if (favOrderWritePromise) await favOrderWritePromise;
      return { ok: true, res };
    }

    if (favOrderWritePromise) await favOrderWritePromise;
    return { ok: true, localOnly: true };
  }

  function parseRgbColor(colorStr) {
    if (typeof colorStr !== 'string' || !colorStr) return null;
    const m = colorStr.match(/rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d+(?:\.\d+)?))?/i);
    if (!m) return null;
    const r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
    const a = m[4] === undefined ? 1 : Number(m[4]);
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b) || a <= 0.05) return null;
    return [r, g, b, a];
  }

  function isExcludedChromeEl(el, allowStrip = false) {
    if (!el?.closest) return false;
    if (el.closest('header, nav, footer, [data-xxdb-sb-dock], [data-xxdb-sb], [data-xxdb-quicknav], [data-xxdb-quicknav-pop], [data-xxyy-debot-trigger], [data-xxyy-debot-popover-host]')) {
      return true;
    }
    if (!allowStrip && el.closest('.modernize-1r5zgf3, .favorite-bar-virtual-scroller, .modernize-lvn6z4, [data-xxdb-topstrip-hidden="true"]')) {
      return true;
    }
    return false;
  }

  function pickMcFromText(line) {
    const mcExplicit = line.match(/(?:\bMC|市值|Market\s*Cap|Mcap)\s*[:：]?\s*(\$[\d.,]+(?:\s*(?:[KMBT](?![a-zA-Z])|[万亿]))?)/i);
    if (mcExplicit) return mcExplicit[1].replace(/\s+/g, '');
    const mcSuffixed = line.match(/\$[\d.,]+\s*(?:[KMBT](?![a-zA-Z])|[万亿])/i);
    if (mcSuffixed) return mcSuffixed[0].replace(/\s+/g, '');
    const mcPlain = line.match(/\$(?:[1-9]\d{2,}(?:,\d{3})*(?:\.\d+)?)/);
    return mcPlain ? mcPlain[0] : '';
  }

  function isStripTabActive(doc, labels) {
    if (!doc?.querySelector) return false;
    const norm = s => compact(s).toLowerCase();
    const wanted = labels.map(norm);
    let foundAny = false;
    for (const lbl of labels) {
      const esc = lbl.replace(/"/g, '\\"');
      const hit = doc.querySelector(`[aria-label="${esc}"]`);
      if (!hit || hit.closest?.('[data-xxdb-quicknav],[data-xxdb-sb-dock]')) continue;
      foundAny = true;
      const btn = hit.closest?.('button, [role="button"]') || hit;
      if (btn.getAttribute?.('aria-selected') === 'true' || btn.getAttribute?.('aria-pressed') === 'true') return true;
      const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
      if (typeof win?.getComputedStyle === 'function') {
        try {
          const svg = btn.querySelector?.('svg') || btn;
          const rgb = parseRgbColor(win.getComputedStyle(svg)?.color) || parseRgbColor(win.getComputedStyle(btn)?.color);
          if (rgb && (rgb[0] + rgb[1] + rgb[2]) / 3 > 190) return true;
        } catch {}
      }
    }
    if (!foundAny) return false;
    for (const el of doc.querySelectorAll?.('[aria-label]') || []) {
      if (wanted.includes(norm(el.getAttribute?.('aria-label')))) {
        if (el.getAttribute?.('aria-selected') === 'true' || el.getAttribute?.('aria-pressed') === 'true') return true;
      }
    }
    return false;
  }

  function collectTokenRowCandidates(doc, roots) {
    const scopeRoots = (Array.isArray(roots) && roots.length) ? roots : [doc.querySelector?.('main') || doc.body || doc].filter(Boolean);
    const allowStrip = Array.isArray(roots) && roots.length > 0 && roots.every(r =>
      Boolean(r?.matches?.('.favorite-bar-virtual-scroller, .modernize-1r5zgf3, .modernize-lvn6z4')
        || r?.closest?.('.favorite-bar-virtual-scroller, .modernize-1r5zgf3, .modernize-lvn6z4'))
    );
    const seen = new Set();
    const raw = [];
    for (const root of scopeRoots) {
      for (const el of root.querySelectorAll?.('tbody tr, [role="row"], [data-index], [data-row-key], [data-item-index], [data-recycler-slot], .dt-favorite-row, [class*="card"], [class*="Card"], [class*="row"], [class*="Row"], [class*="item"], [class*="Item"]') || []) {
        if (seen.has(el) || isExcludedChromeEl(el, allowStrip) || !isNodeVisible(el)) continue;
        const link = el.matches?.('[href*="/token/"]') ? el : (el.querySelector?.('a[href*="/token/"]') || el.querySelector?.('[href*="/token/"]'));
        if (!link) continue;
        seen.add(el);
        raw.push(el);
      }
    }
    const countDistinctTokens = el => {
      const s = new Set();
      for (const a of el.querySelectorAll?.('[href*="/token/"]') || []) {
        const k = parseTokenHref(a.getAttribute?.('href') || '').key;
        if (k) s.add(k);
        if (s.size > 1) break;
      }
      return s.size;
    };
    let rows = raw.filter(el => {
      if (countDistinctTokens(el) > 1) return false;
      return !raw.some(other => other !== el && other.contains?.(el) && countDistinctTokens(other) <= 1);
    });
    if (!rows.length) {
      for (const root of scopeRoots) {
        for (const a of root.querySelectorAll?.('[href*="/token/"]') || []) {
          if (isExcludedChromeEl(a, allowStrip) || !isNodeVisible(a)) continue;
          const row = a.closest?.('tr, [role="row"], [data-index], [data-recycler-slot], .dt-favorite-row, li, div') || a;
          const candidate = (row && !isExcludedChromeEl(row, allowStrip) && row !== root && countDistinctTokens(row) <= 1) ? row : a;
          if (!seen.has(candidate)) {
            seen.add(candidate);
            rows.push(candidate);
          }
        }
      }
    }
    return rows;
  }

  function parseTableColumnPct(row, colName) {
    const cell = row?.querySelector?.(`td[data-column="${colName}"], [data-column="${colName}"]`);
    if (!cell) return '';
    const raw = cleanTextWithoutNoise(cell);
    const num = parsePct24hValue(raw);
    return num !== null ? formatPct24h(num) : '';
  }

  function parseTableColumnMc(row) {
    const cell = row?.querySelector?.('td[data-column="market_info.mkt_cap"], [data-column="market_info.mkt_cap"]');
    if (!cell) return '';
    const raw = cleanTextWithoutNoise(cell);
    if (!raw || /^(?:--|—|-)$/.test(raw)) return '';
    const explicit = pickMcFromText(raw);
    if (explicit) return explicit;
    if (/^\d[\d.,]*\s*[KMBT万亿]?$/i.test(raw)) return '$' + raw.replace(/\s+/g, '');
    return '';
  }

  function extractTextWithSub(node) {
    if (!node) return '';
    const walk = n => {
      if (!n) return '';
      if (n.nodeType === 3) return String(n.nodeValue || '');
      if (n.nodeType !== 1) return '';
      if (n.matches?.(FASTBUY_NOISE_SEL)) return '';
      const tag = String(n.tagName || '').toUpperCase();
      if (tag === 'SUB') {
        const subRaw = compact(n.textContent || '');
        if (/^\d+$/.test(subRaw)) {
          return subRaw.replace(/\d/g, d => String.fromCharCode(0x2080 + Number(d)));
        }
        return subRaw;
      }
      if (n.childNodes && n.childNodes.length) {
        let s = '';
        for (const c of n.childNodes) s += walk(c);
        return s;
      }
      return String(n.textContent || n.innerText || '');
    };
    return compact(walk(node));
  }

  function pickPriceFromText(line, mc = '') {
    const rawLine = String(line || '');
    if (!rawLine) return { price: '', priceNum: 0 };
    const cleanMc = String(mc || '').replace(/\s+/g, '').toLowerCase();
    const re = /(^|[^\w+-])\$(0\.0[\u2080-\u2089]+\d+|\d[\d,]*(?:\.\d+)?(?:\s*[KMBT](?![a-zA-Z]))?)/g;
    let match;
    while ((match = re.exec(rawLine)) !== null) {
      const before = rawLine.slice(Math.max(0, match.index - 14), match.index + match[1].length);
      if (/(?:MC|Mcap|Market\s*Cap|市值)\s*[:：]?\s*$/i.test(before)) continue;
      const cand = '$' + match[2].replace(/\s+/g, '');
      if (cleanMc && cand.toLowerCase() === cleanMc) continue;
      const num = parsePriceNumeric(cand);
      if (num > 0) return { price: formatCompactPriceUsd(num), priceNum: num };
    }
    return { price: '', priceNum: 0 };
  }

  function parseTableColumnPrice(row) {
    const cell = row?.querySelector?.('td[data-column="market_info.price"], [data-column="market_info.price"], td[data-column="price"], [data-column="price"], [class*="_price_"]:not([class*="_price-change_"])');
    if (!cell || isFastBuyNoiseNode(cell)) return { price: '', priceNum: 0 };
    const raw = extractTextWithSub(cell);
    if (!raw || /^(?:--|—|-)$/.test(raw)) return { price: '', priceNum: 0 };
    const num = parsePriceNumeric(raw);
    if (num > 0) return { price: formatCompactPriceUsd(num), priceNum: num };
    return pickPriceFromText(raw);
  }

  function readDeBotTokenList(doc, chainHint = '', customRoots = null) {
    if (!doc?.querySelectorAll) return [];
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
    const rows = collectTokenRowCandidates(doc, customRoots);
    const out = [];
    const seen = new Set();
    for (const row of rows) {
      const link = row.matches?.('[href*="/token/"]') ? row : (row.querySelector?.('a[href*="/token/"]') || row.querySelector?.('[href*="/token/"]'));
      const href = link?.getAttribute?.('href') || '';
      if (!href) continue;
      const parsed = parseTokenHref(href, chainHint);
      if (seen.has(parsed.key)) continue;
      seen.add(parsed.key);

      const line = cleanTextWithoutNoise(row);
      const symEl = row.querySelector?.('[class*="_symbol_"]');
      const title = compact(cleanTextWithoutNoise(symEl)) || extractTokenSymbol(link, line, href);
      if (!title) continue;

      const pct5m = parseTableColumnPct(row, 'market_info.percent_5m');
      const pct1h = parseTableColumnPct(row, 'market_info.percent_1h');
      let pct24h = parseTableColumnPct(row, 'market_info.percent_24h');
      if (!pct24h) {
        const pctMatch = line.match(/[+-](?:\d[\d,]*\.?\d*|\.\d+)%/);
        if (pctMatch) {
          const n24 = parsePct24hValue(pctMatch[0]);
          if (n24 !== null) pct24h = formatPct24h(n24);
        }
      }

      const mc = parseTableColumnMc(row) || pickMcFromText(line);
      const colPrice = parseTableColumnPrice(row);
      const priceInfo = colPrice.price ? colPrice : pickPriceFromText(extractTextWithSub(row), mc);
      const lpInfo = pickLaunchpadFromDom(link, baseOrigin);
      const resolvedLp = lpInfo.launchpad
        ? lpInfo
        : (pickLaunchpadFromDom(link?.parentElement, baseOrigin).launchpad
          ? pickLaunchpadFromDom(link?.parentElement, baseOrigin)
          : pickLaunchpadFromDom(row, baseOrigin));
      const ageMatch = line.match(/\b(\d+[smhdw])\b/);
      const primaryPct = pct24h || pct1h || pct5m || '';

      const item = {
        kind: 'token',
        title,
        avatar: pickAvatarUrl(link, true) || pickAvatarUrl(link?.parentElement, true) || pickAvatarUrl(row, true),
        ...(resolvedLp.launchpad ? { launchpad: resolvedLp.launchpad } : {}),
        ...(resolvedLp.launchpadIcon ? { launchpadIcon: resolvedLp.launchpadIcon } : {}),
        age: ageMatch ? ageMatch[1] : '',
        mc,
        ...(priceInfo.price ? { price: priceInfo.price, priceNum: priceInfo.priceNum } : {}),
        value: primaryPct,
        pct: pct24h || '',
        pct5m,
        pct1h,
        pct24h,
        down: Boolean(primaryPct && primaryPct.startsWith('-')),
        pctDown: Boolean(pct24h && pct24h.startsWith('-')),
        href
      };
      syncItemPeriodMaps(item);
      const cachedMetrics = getCachedTokenMetrics(parsed.chain || chainHint, parsed.addr);
      if (cachedMetrics) applyMetricsToTokenItem(item, cachedMetrics);

      out.push(item);
      if (out.length >= 240) break;
    }
    return out;
  }

  function readDeBotTrending(doc, chainHint = '') {
    return readDeBotTokenList(doc, chainHint);
  }

  function readDeBotFav(doc, chainHint = '') {
    if (!doc?.querySelectorAll) return [];
    const tableEls = [...(doc.querySelectorAll?.('table, tbody, [role="grid"]') || [])]
      .filter(el => !isExcludedChromeEl(el));
    if (tableEls.length > 0) {
      const hasTableTokens = tableEls.some(tbl =>
        [...(tbl.querySelectorAll?.('[href*="/token/"]') || [])].some(a => !isExcludedChromeEl(a) && isNodeVisible(a))
      );
      if (!hasTableTokens) return [];
      const tableItems = readDeBotTokenList(doc, chainHint, tableEls);
      if (tableItems.length) return tableItems;
    }
    const docPath = String(doc.location?.pathname || '').toLowerCase();
    if (docPath.startsWith('/favorite')) {
      const authOrEmpty = hasDeBotAuthOrEmptyState(doc);
      if (authOrEmpty.kind === 'empty' || authOrEmpty.kind === 'login') return [];
      return filterFavTombstonedItems(readDeBotTokenList(doc, chainHint), chainHint);
    }
    const scroller = doc.querySelector?.('.favorite-bar-virtual-scroller');
    if (scroller && isStripTabActive(doc, ['观察代币', '自选', 'Watchlist', 'Watch'])) {
      const stripItems = filterFavTombstonedItems(readDeBotTokenList(doc, chainHint, [scroller]), chainHint);
      if (stripItems.length) return stripItems;
    }
    return filterFavTombstonedItems(readDeBotTokenList(doc, chainHint), chainHint);
  }

  function readDeBotRecent(doc, chainHint = '', storage = null) {
    const out = [];
    const seen = new Set();
    const rawTargetChain = canonicalDebotChain(chainHint);
    const targetChain = (!rawTargetChain || rawTargetChain === 'all') ? '' : rawTargetChain;

    const addKey = (chain, addr) => {
      const ch = canonicalDebotChain(chain || chainHint || '');
      const a = String(addr || '').replace(/^\d+_/, '').trim();
      if (!a) return '';
      return ch + ':' + (/^0x/i.test(a) ? a.toLowerCase() : a);
    };

    if (doc?.querySelectorAll) {
      const scroller = doc.querySelector?.('.favorite-bar-virtual-scroller');
      const hasAnyStripCtrl = Boolean(doc.querySelector?.('[aria-label="最近"], [aria-label="Recent"], [aria-label="持有"], [aria-label="Hold"], [aria-label="观察代币"], [aria-label="自选"], [aria-label="Watchlist"]'));
      const hasRecentFlag = isStripTabActive(doc, ['最近', 'Recent'])
        || Boolean(doc.querySelector?.('[data-xxdb-recent-strip]'))
        || !hasAnyStripCtrl;
      if (scroller && hasRecentFlag) {
        for (const link of scroller.querySelectorAll?.('a[href*="/token/"]') || []) {
          if (!isNodeVisible(link)) continue;
          const href = link.getAttribute?.('href') || '';
          if (!href) continue;
          const parsed = parseTokenHref(href, '');
          if (targetChain && parsed.chain && canonicalDebotChain(parsed.chain) !== targetChain) continue;
          const key = parsed.addr ? addKey(parsed.chain || chainHint, parsed.addr) : parsed.key;
          if (seen.has(key)) continue;
          seen.add(key);

          const line = txt(link);
          const title = extractTokenSymbol(link, line, href);
          if (!title) continue;

          const mc = pickMcFromText(line);
          const priceInfo = pickPriceFromText(extractTextWithSub(link), mc);
          const lpDirect = pickLaunchpadFromDom(link);
          const lpInfo = lpDirect.launchpad ? lpDirect : pickLaunchpadFromDom(link?.parentElement);
          const pctMatch = line.match(/[+-]?(?:\d[\d,]*\.?\d*|\.\d+)%/);
          let pct = '';
          let pctDown = false;
          if (pctMatch) {
            const pNum = parsePct24hValue(pctMatch[0]);
            if (pNum !== null) {
              pct = formatPct24h(pNum);
              pctDown = pNum < 0;
            }
          }
          const stripEntry = {
            kind: 'token',
            title,
            avatar: pickAvatarUrl(link, true) || pickAvatarUrl(link?.parentElement, true),
            ...(lpInfo.launchpad ? { launchpad: lpInfo.launchpad } : {}),
            ...(lpInfo.launchpadIcon ? { launchpadIcon: lpInfo.launchpadIcon } : {}),
            age: '',
            mc,
            ...(priceInfo.price ? { price: priceInfo.price, priceNum: priceInfo.priceNum } : {}),
            value: '',
            pct,
            ...(pct ? { pct24h: pct } : {}),
            down: false,
            pctDown,
            href
          };
          if (pct) syncItemPeriodMaps(stripEntry);
          out.push(stripEntry);
          if (out.length >= 60) break;
        }
      }
    }

    let ls = storage || null;
    if (!ls) {
      try {
        ls = doc?.defaultView?.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null);
      } catch { ls = null; }
    }

    let raw = null;
    try {
      if (ls) raw = typeof ls.getItem === 'function' ? ls.getItem('history_bar') : ls.history_bar;
    } catch { raw = null; }

    let histList = [];
    if (raw) {
      try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (Array.isArray(parsed)) histList = parsed;
      } catch {}
    }

    const curPath = (typeof location !== 'undefined' && location.pathname) ? location.pathname : '';
    const pm = String(curPath || '').match(/\/token\/[^/]+\/(\d+_)/i);
    const acctPrefix = pm ? pm[1] : '';
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';

    const metaMap = new Map();
    for (const item of histList) {
      if (!item || typeof item !== 'object') continue;
      const chain = String(item.chain || chainHint || '').trim().toLowerCase();
      const rawAddr = String(item.address || '').trim();
      if (!chain || !rawAddr) continue;
      const k = addKey(chain, rawAddr);
      if (k && !metaMap.has(k)) metaMap.set(k, item);
    }

    for (const existing of out) {
      const parsed = parseTokenHref(existing.href, chainHint);
      const k = addKey(parsed.chain, parsed.addr);
      const meta = k ? metaMap.get(k) : null;
      if (!meta) continue;
      if (!existing.avatar && meta.logo) existing.avatar = unwrapImgUrl(meta.logo, baseOrigin)?.src || '';
      const metaPrice = Number(meta.price ?? meta.price_usd ?? meta.usd_price ?? 0);
      if (!existing.price && Number.isFinite(metaPrice) && metaPrice > 0) {
        existing.price = formatCompactPriceUsd(metaPrice);
        existing.priceNum = metaPrice;
      }
      if (!existing.launchpad) {
        const metaLp = resolveTokenLaunchpad(meta, baseOrigin);
        if (metaLp.launchpad) existing.launchpad = metaLp.launchpad;
        if (metaLp.launchpadIcon && !existing.launchpadIcon) existing.launchpadIcon = metaLp.launchpadIcon;
      }
      if (!existing.mc) {
        const price = Number(meta.price);
        const rawSupply = Number(meta.total_supply);
        const decimals = Number(meta.decimals);
        if (Number.isFinite(price) && price > 0 && Number.isFinite(rawSupply) && rawSupply > 0) {
          const supply = (rawSupply > 1e15 && Number.isFinite(decimals) && decimals > 0)
            ? (rawSupply / Math.pow(10, decimals))
            : rawSupply;
          if (Number.isFinite(supply) && supply > 0) existing.mc = formatCompactUsd(price * supply);
        }
      }
      if (!existing.pct) {
        const { pct, pctDown } = extractPct24hFromItem(meta);
        if (pct) {
          existing.pct = pct;
          existing.pct24h = pct;
          existing.pctDown = pctDown;
          syncItemPeriodMaps(existing);
        }
      }
    }

    for (const item of histList) {
      if (out.length >= 60) break;
      if (!item || typeof item !== 'object') continue;
      const chain = String(item.chain || '').trim().toLowerCase();
      const rawAddr = String(item.address || '').trim();
      if (!chain || !rawAddr) continue;
      if (targetChain && canonicalDebotChain(chain) !== targetChain) continue;
      const k = addKey(chain, rawAddr);
      if (!k || seen.has(k)) continue;
      seen.add(k);

      const symbol = compact(item.symbol || item.name || '') || shortAddr(rawAddr);
      const logo = unwrapImgUrl(item.logo, baseOrigin)?.src || '';
      const price = Number(item.price ?? item.price_usd ?? item.usd_price ?? 0);
      const priceStr = Number.isFinite(price) && price > 0 ? formatCompactPriceUsd(price) : '';
      const lp = resolveTokenLaunchpad(item, baseOrigin);
      const rawSupply = Number(item.total_supply);
      const decimals = Number(item.decimals);
      let mcNum = 0;
      if (Number.isFinite(price) && price > 0 && Number.isFinite(rawSupply) && rawSupply > 0) {
        const supply = (rawSupply > 1e15 && Number.isFinite(decimals) && decimals > 0)
          ? (rawSupply / Math.pow(10, decimals))
          : rawSupply;
        if (Number.isFinite(supply) && supply > 0) mcNum = price * supply;
      }
      const mc = item.mc ? formatCompactUsd(item.mc) : formatCompactUsd(mcNum);
      const { pct, pctDown } = extractPct24hFromItem(item);
      const fullAddr = (acctPrefix && !/^\d+_/.test(rawAddr)) ? (acctPrefix + rawAddr) : rawAddr;
      const href = '/token/' + encodeURIComponent(chain) + '/' + encodeURIComponent(fullAddr);
      const pair = String(item.pair || item.pair_address || item.pool_address || '').trim();

      const createTs = Number(item.creation_timestamp || item.create_time || 0) || 0;
      const age = createTs > 0 ? formatAgeFromTimestamp(createTs) : '';

      const recEntry = {
        kind: 'token',
        chain,
        address: rawAddr,
        ...(pair ? { pair } : {}),
        title: symbol,
        avatar: logo,
        ...(lp.launchpad ? { launchpad: lp.launchpad } : {}),
        ...(lp.launchpadIcon ? { launchpadIcon: lp.launchpadIcon } : {}),
        age,
        ...(createTs > 0 ? { creationTimestamp: createTs } : {}),
        mc,
        ...(priceStr ? { price: priceStr, priceNum: price } : {}),
        value: '',
        pct,
        ...(pct ? { pct24h: pct } : {}),
        down: false,
        pctDown,
        href
      };
      if (pct) syncItemPeriodMaps(recEntry);
      const cachedMetrics = getCachedTokenMetrics(chain, rawAddr);
      if (cachedMetrics) applyMetricsToTokenItem(recEntry, cachedMetrics);
      out.push(recEntry);
    }
    for (const existing of out) {
      const parsed = parseTokenHref(existing.href, chainHint);
      const k = addKey(existing.chain || parsed.chain, existing.address || parsed.addr);
      const meta = k ? metaMap.get(k) : null;
      const metaCreateTs = Number(meta?.creation_timestamp || meta?.create_time || 0) || 0;
      if (metaCreateTs > 0 && !existing.creationTimestamp) {
        existing.creationTimestamp = metaCreateTs;
        if (!existing.age) existing.age = formatAgeFromTimestamp(metaCreateTs);
      }
      if (meta) {
        const metaPrice = Number(meta.price ?? meta.price_usd ?? meta.usd_price ?? 0);
        if (!existing.price && Number.isFinite(metaPrice) && metaPrice > 0) {
          existing.price = formatCompactPriceUsd(metaPrice);
          existing.priceNum = metaPrice;
        }
        if (!existing.launchpad) {
          const metaLp = resolveTokenLaunchpad(meta, baseOrigin);
          if (metaLp.launchpad) existing.launchpad = metaLp.launchpad;
          if (metaLp.launchpadIcon && !existing.launchpadIcon) existing.launchpadIcon = metaLp.launchpadIcon;
        }
      }
      const cachedMetrics = getCachedTokenMetrics(existing.chain || parsed.chain || chainHint, existing.address || parsed.addr);
      if (cachedMetrics) applyMetricsToTokenItem(existing, cachedMetrics);
    }
    return out;
  }

  function detectSideFromElement(el, text) {
    if (el && isFastBuyNoiseNode(el)) return '';
    const t = compact(text);
    const byText = normalizeTrackSide(t);
    if (byText) return byText;
    if (!el) return '';
    const inlineStyle = String(el.getAttribute?.('style') || '') + ' ' + String(el.style?.color || '') + ' ' + String(el.style?.backgroundColor || '');
    if (/--error|--dt-sell|--sell/i.test(inlineStyle)) return 'sell';
    if (/--trans/i.test(inlineStyle)) return 'transfer';
    if (/--success|--dt-buy|--buy/i.test(inlineStyle)) return 'buy';
    const cls = String(el.className || '');
    if (/(?:^|[^a-z0-9])(?:sell|red|error|danger|down|reduce|close|clear|burn)(?=$|[^a-z0-9])/i.test(cls)) return 'sell';
    if (/(?:^|[^a-z0-9])(?:transfer|trans)(?=$|[^a-z0-9])/i.test(cls)) return 'transfer';
    if (/(?:^|[^a-z0-9])(?:buy|green|success|up)(?=$|[^a-z0-9])/i.test(cls) && !/fastbuy/i.test(cls)) return 'buy';
    const win = el.ownerDocument?.defaultView || (typeof window !== 'undefined' ? window : null);
    let colorStr = el.style?.color || '';
    if (!colorStr && typeof win?.getComputedStyle === 'function') {
      try { colorStr = win.getComputedStyle(el)?.color || ''; } catch {}
    }
    const rgb = parseRgbColor(colorStr);
    if (rgb) {
      if (rgb[0] > rgb[1] + 20) return 'sell';
      if (rgb[1] > rgb[0] + 20 && rgb[1] > rgb[2] + 15) return 'buy';
    }
    return '';
  }

  function stripOuterRemarkBrackets(s) {
    let v = compact(s);
    if (!v) return '';
    v = v.replace(/^.\[\s*(.+?)\s*\]$/, (_, inner) => (inner && v[0] === inner[0] ? inner : v));
    v = v.replace(/^\[\s*(.+?)\s*\]$/, '$1');
    return compact(v);
  }

  function readDeBotTrack(doc, chainHint = '', remarksMap = null) {
    if (!doc?.querySelectorAll) return [];
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
    const rows = [];
    const seen = new Set();

    const isInsideActiveTrackDash = el => {
      const dash = el.closest?.('[data-xxdb-dashboard]');
      if (!dash) return true;
      const activeTab = dash.querySelector?.('[role="tab"][aria-selected="true"]');
      return Boolean(activeTab && /^(?:追踪|track|tracking|钱包追踪)$/i.test(compact(activeTab.textContent)));
    };

    const directCards = [...(doc.querySelectorAll?.('a[class*="_card_"], div[class*="_card_"], [data-token-detail-press="true"], [data-xxdb-track-row]') || [])]
      .filter(el => !isExcludedChromeEl(el) && !isFastBuyNoiseNode(el) && isNodeVisible(el) && isInsideActiveTrackDash(el));

    if (directCards.length) {
      for (const card of directCards) {
        if (directCards.some(other => other !== card && card.contains?.(other))) continue;
        const hasTok = (card.matches?.('[href*="/token/"]') && card.getAttribute?.('href')) || card.querySelector?.('[href*="/token/"]');
        if (!hasTok || seen.has(card)) continue;
        seen.add(card);
        rows.push(card);
      }
    }

    if (!rows.length) {
      for (const el of doc.querySelectorAll?.('tbody tr, [role="row"], [data-index], [data-recycler-slot], [class*="track"], [class*="Track"], [class*="item"], [class*="Item"]') || []) {
        if (seen.has(el) || isExcludedChromeEl(el) || isFastBuyNoiseNode(el) || !isNodeVisible(el)) continue;
        if (!isInsideActiveTrackDash(el)) continue;
        const innerCard = el.querySelector?.('a[class*="_card_"], div[class*="_card_"], [data-token-detail-press="true"]');
        const target = innerCard || el;
        if (seen.has(target)) continue;
        const tokLink = target.matches?.('[href*="/token/"]') ? target : (target.querySelector?.('a[href*="/token/"]') || target.querySelector?.('[href*="/token/"]'));
        if (!tokLink) continue;
        const subLinks = target.querySelectorAll?.('[href*="/token/"]') || [];
        const distinctTok = new Set([...subLinks].map(a => parseTokenHref(a.getAttribute?.('href') || '').key).filter(Boolean));
        if (distinctTok.size > 1) continue;
        seen.add(target);
        rows.push(target);
      }
    }

    const out = [];
    const resolvedRemarks = remarksMap || readDeBotWalletRemarks(doc?.defaultView?.localStorage);

    for (const row of rows.slice(0, 300)) {
      const innerTokLink = [...(row.querySelectorAll?.('a[href*="/token/"], [href*="/token/"]') || [])].find(
        a => !isFastBuyNoiseNode(a) && !String(a.className || '').includes('_card_') && !a.hasAttribute?.('data-token-detail-press')
      ) || null;
      const outerTokLink = row.matches?.('[href*="/token/"]') ? row : (row.querySelector?.('a[href*="/token/"]') || row.querySelector?.('[href*="/token/"]'));
      const href = innerTokLink?.getAttribute?.('href') || outerTokLink?.getAttribute?.('href') || '';
      if (!href) continue;

      const tokParsed = parseTokenHref(href, chainHint);
      const rowChain = tokParsed.chain || chainHint || 'solana';
      const expectedUnit = unitForDebotChain(rowChain);
      const displayChainUnit = expectedUnit === 'ELY/ETH' ? 'ELY' : (expectedUnit || 'SOL');

      const line = cleanTextWithoutNoise(row);

      const walletBox = row.querySelector?.('[class*="_wallet_"]');
      const walletNameEl = row.querySelector?.('[class*="_wallet-name_"], [class*="_wallet-address_"]');
      const walletLink = row.querySelector?.('a[href*="/address/"], a[href*="/wallet/"]');
      const makerHref = walletLink?.getAttribute?.('href') || '';
      const rawAddr = row.dataset?.wallet || row.dataset?.address || extractWalletAddr(makerHref) || extractWalletAddr(line);
      const remarkHit = resolveDeBotWalletRemark(makerHref || rawAddr, resolvedRemarks);
      const domMaker = stripOuterRemarkBrackets(
        cleanTextWithoutNoise(walletNameEl)
        || walletLink?.getAttribute?.('title')
        || cleanTextWithoutNoise(walletLink)
        || cleanTextWithoutNoise(walletBox)
        || row.dataset?.remark
        || ''
      );
      const maker = stripOuterRemarkBrackets(remarkHit?.remark || domMaker || (rawAddr ? shortAddr(rawAddr) : ''));
      if (!maker) continue;

      const walletAvatar = pickWalletAvatarUrl(walletBox, baseOrigin)
        || pickWalletAvatarUrl(walletLink?.parentElement, baseOrigin);

      const symEl = row.querySelector?.('[class*="_symbol_"]');
      let symbol = compact(cleanTextWithoutNoise(symEl));
      if (!symbol && innerTokLink && !innerTokLink.contains?.(walletNameEl || walletLink)) {
        symbol = extractTokenSymbol(innerTokLink, '', href);
      }
      if (!symbol) {
        const nonWalletLine = cleanTextWithoutNoise(row, n => (
          n === walletBox
          || n === walletNameEl
          || n === walletLink
          || Boolean(n.matches?.('[class*="_wallet_"], [class*="_wallet-name_"], [class*="_action_"], [class*="_native-amount_"], [class*="_market-cap_"], [aria-label="利润"], .w-min, a[href*="/address/"], a[href*="/wallet/"]'))
        ));
        const fallbackSym = extractTokenSymbol(innerTokLink || null, nonWalletLine, href);
        if (fallbackSym && fallbackSym !== maker && fallbackSym !== domMaker) {
          symbol = fallbackSym;
        }
      }
      if (!symbol || symbol === maker) {
        symbol = tokParsed.addr ? shortAddr(tokParsed.addr) : '—';
      }

      let side = '';
      let sideText = '';
      const actionEl = row.querySelector?.('[class*="_action_"]');
      if (actionEl && !isFastBuyNoiseNode(actionEl)) {
        const actTxt = cleanTextWithoutNoise(actionEl);
        side = detectSideFromElement(actionEl, actTxt);
        sideText = actTxt || (side === 'buy' ? '买入' : side === 'sell' ? '卖出' : side === 'transfer' ? '转账' : '');
      }
      if (!side) {
        for (const cand of [
          row.querySelector?.('.MuiChip-root'),
          row.querySelector?.('[data-side], [data-xxdb-side]'),
          ...(row.querySelectorAll?.('td, span, div') || [])
        ]) {
          if (!cand || isFastBuyNoiseNode(cand)) continue;
          if (cand === walletNameEl || cand === symEl || walletBox?.contains?.(cand)) continue;
          const ct = cleanTextWithoutNoise(cand);
          if (!ct || ct.length > 20) continue;
          const d = detectSideFromElement(cand, ct);
          if (d) {
            side = d;
            sideText = ct || (d === 'buy' ? '买入' : d === 'sell' ? '卖出' : '转账');
            break;
          }
        }
      }
      if (!side) side = detectSideFromElement(row, line);
      if (!sideText) sideText = side === 'buy' ? '买入' : (side === 'sell' ? '卖出' : (side === 'transfer' ? '转账' : '—'));

      let amount = '';
      let nativeAmount = null;
      let nativeUnit = '';
      const nativeAmtEl = row.querySelector?.('[class*="_native-amount_"]');
      if (nativeAmtEl && !isFastBuyNoiseNode(nativeAmtEl)) {
        const rawNative = cleanTextWithoutNoise(nativeAmtEl);
        if (rawNative) {
          if (/^[+-]?\d[\d,\u2080-\u2089]*(?:\.[\d\u2080-\u2089]+)?(?:\s*[KMB])?$/i.test(rawNative)) {
            amount = rawNative.replace(/\s+/g, '') + ' ' + displayChainUnit;
            nativeAmount = parseTrackNativeAmount(amount);
            nativeUnit = displayChainUnit;
          } else {
            amount = rawNative;
            nativeAmount = parseTrackNativeAmount(amount);
            const uMatch = rawNative.match(/\b(WSOL|SOL|WBNB|BNB|WETH|ETH|WOKB|OKB|WMON|USDC|USDT0|USDT|WHYPE|HYPE|WPROS|PROS|ELY|LAVA|SUI|TRX|TON|AVAX|POL|MATIC|BERA|MON|MNT)\b/i);
            if (uMatch) nativeUnit = uMatch[1].toUpperCase();
          }
        }
      }
      if (!amount) {
        const nativeMatch = line.match(/([+-]?\d[\d,\u2080-\u2089]*(?:\.[\d\u2080-\u2089]+)?)\s*([KMB])?\s*(WSOL|SOL|WBNB|BNB|WETH|ETH|WOKB|OKB|WMON|USDC|USDT0|USDT|WHYPE|HYPE|WPROS|PROS|ELY|LAVA|SUI|TRX|TON|AVAX|POL|MATIC|BERA|MON|MNT)\b/i);
        if (nativeMatch) {
          const prefix = line.slice(Math.max(0, nativeMatch.index - 2), nativeMatch.index);
          if (!/[$¥€]/.test(prefix)) {
            amount = nativeMatch[1] + (nativeMatch[2] || '') + ' ' + nativeMatch[3].toUpperCase();
            nativeAmount = parseTrackNativeAmount(amount);
            nativeUnit = nativeMatch[3].toUpperCase();
          }
        }
      }
      if (!amount) {
        const usdMatch = line.match(/\$[\d.,]+\s*[KMB]?/i);
        amount = usdMatch ? usdMatch[0] : '—';
      }

      const wMinEl = row.querySelector?.('[class*="_header_"] .w-min, [class*="_between_"]:first-child .w-min') || row.querySelector?.('.w-min');
      const wMinText = wMinEl ? cleanTextWithoutNoise(wMinEl) : '';
      const wMinAria = compact(
        wMinEl?.getAttribute?.('aria-label')
        || wMinEl?.getAttribute?.('title')
        || wMinEl?.getAttribute?.('datetime')
        || wMinEl?.querySelector?.('[aria-label]')?.getAttribute?.('aria-label')
        || wMinEl?.querySelector?.('[title]')?.getAttribute?.('title')
        || row.querySelector?.('time')?.getAttribute?.('datetime')
        || ''
      );
      const ageMatch = line.match(/\b(\d+\s*(?:[smhdw]|秒|分|分钟|小时|天)(?:前)?|刚刚)\b/i);
      const timeMatch = line.match(/\b((?:\d{4}[-/])?\d{1,2}[/-]\d{1,2}\s+\d{1,2}:\d{2}(?::\d{2})?|\d{2}:\d{2}(?::\d{2})?)\b/);
      const ago = wMinText || (ageMatch ? ageMatch[1] : '');
      const time = wMinAria || (parseDeBotTimestampMs(wMinText) > 0 ? wMinText : '') || (timeMatch ? timeMatch[1] : '');
      const rawRowTs = parseDeBotTimestampMs(
        row.dataset?.ts
        || row.dataset?.timestamp
        || row.getAttribute?.('data-ts')
        || row.getAttribute?.('data-timestamp')
        || wMinEl?.getAttribute?.('datetime')
        || ''
      );

      const mcEl = row.querySelector?.('[class*="_market-cap_"] div') || row.querySelector?.('[class*="_market-cap_"]');
      let mc = '';
      if (mcEl && !isFastBuyNoiseNode(mcEl)) {
        const rawMc = cleanTextWithoutNoise(mcEl);
        if (rawMc) {
          mc = pickMcFromText(rawMc) || (/^\$/.test(rawMc) ? rawMc : (/^\d/.test(rawMc) ? '$' + rawMc.replace(/\s+/g, '') : rawMc));
        }
      }
      if (!mc) mc = pickMcFromText(line) || '—';

      const pnlEl = row.querySelector?.('[aria-label="利润"], [class*="_pnl_"]');
      let pnl = pnlEl ? cleanTextWithoutNoise(pnlEl) : '';
      if (!pnl) {
        const pnlMatch = line.match(/[+-][\d.,]+%/);
        pnl = pnlMatch ? pnlMatch[0] : '';
      }
      const pnlInlineStyle = String(pnlEl?.getAttribute?.('style') || '') + ' ' + String(pnlEl?.style?.color || '');
      const pnlDown = pnl.startsWith('-') || /--error|--dt-sell/i.test(pnlInlineStyle);

      const tokImgEl = innerTokLink?.querySelector?.('img') || null;
      const tokenAvatar = (tokImgEl && resolveImgInfo(tokImgEl, baseOrigin)?.src)
        || (innerTokLink ? pickAvatarUrl(innerTokLink, true) : '');

      const trackItem = {
        kind: 'track',
        ...(tokParsed.chain ? { chain: normalizeDebotChainKey(tokParsed.chain) || tokParsed.chain } : {}),
        time,
        ...(rawRowTs > 0 ? { ts: rawRowTs } : {}),
        ago,
        maker,
        walletAddress: rawAddr || '',
        makerColor: remarkHit?.color || '',
        makerHref,
        walletAvatar,
        pnl,
        pnlDown,
        side,
        dir: side,
        down: side === 'sell',
        sideText,
        amount,
        nativeAmount,
        nativeUnit: nativeUnit || displayChainUnit,
        symbol,
        tokenAvatar,
        mc,
        href
      };
      out.push(trackItem);
    }
    return out;
  }

  function isGenericSmartWalletAlias(name) {
    const s = compact(String(name || ''));
    if (!s) return false;
    return /^smart\s*wallet(?:[-_\s#]*[a-z0-9]+)*$/i.test(s);
  }

  function aggregateDeBotMonitorTokens(rows, remarksMap = null) {
    const list = Array.isArray(rows) ? rows : [];
    const grouped = new Map();
    const order = [];

    for (const r of list) {
      if (!r || typeof r !== 'object') continue;
      const href = String(r.href || '').trim();
      const parsed = parseTokenHref(href);
      const key = parsed.key || String(r.title || r.symbol || '').toLowerCase();
      if (!key) continue;

      let entry = grouped.get(key);
      if (!entry) {
        entry = {
          kind: 'token',
          ...(r.chain ? { chain: r.chain } : {}),
          ...(r.address ? { address: r.address } : {}),
          title: r.title || r.symbol || shortAddr(parsed.addr) || '—',
          avatar: r.avatar || r.tokenAvatar || '',
          ...(r.launchpad ? { launchpad: r.launchpad } : {}),
          ...(r.launchpadIcon ? { launchpadIcon: r.launchpadIcon } : {}),
          age: r.age || r.ago || '',
          ...(Number(r.creationTimestamp) > 0 ? { creationTimestamp: Number(r.creationTimestamp) } : {}),
          mc: r.mc && r.mc !== '—' ? r.mc : '',
          ...(Number.isFinite(r.mcNum) && r.mcNum > 0 ? { mcNum: r.mcNum } : {}),
          ...(r.price ? { price: r.price } : {}),
          ...(Number.isFinite(r.priceNum) && r.priceNum > 0 ? { priceNum: r.priceNum } : {}),
          value: r.value || r.pct || '',
          pct: r.pct || '',
          ...(r.pct5m ? { pct5m: r.pct5m } : {}),
          ...(r.pct1h ? { pct1h: r.pct1h } : {}),
          ...(r.pct24h ? { pct24h: r.pct24h } : {}),
          ...(Number.isFinite(r.pct5mNum) ? { pct5mNum: r.pct5mNum } : {}),
          ...(Number.isFinite(r.pct1hNum) ? { pct1hNum: r.pct1hNum } : {}),
          ...(Number.isFinite(r.pct24hNum) ? { pct24hNum: r.pct24hNum } : {}),
          ...(Number.isFinite(r.signalCount) && r.signalCount > 0 ? { signalCount: r.signalCount } : {}),
          ...(r.strategyGroup ? { strategyGroup: r.strategyGroup } : {}),
          down: Boolean(r.down),
          pctDown: Boolean(r.pctDown),
          href,
          wallets: []
        };
        if (entry.pct5m || entry.pct1h || entry.pct24h) syncItemPeriodMaps(entry);
        grouped.set(key, entry);
        order.push(entry);
      } else {
        if (Number(r.creationTimestamp) > 0 && !entry.creationTimestamp) {
          entry.creationTimestamp = Number(r.creationTimestamp);
        }
        if (!entry.price && r.price) entry.price = r.price;
        if (!entry.priceNum && Number.isFinite(r.priceNum) && r.priceNum > 0) entry.priceNum = r.priceNum;
        if (!entry.launchpad && r.launchpad) entry.launchpad = r.launchpad;
        if (!entry.launchpadIcon && r.launchpadIcon) entry.launchpadIcon = r.launchpadIcon;
        if (Number.isFinite(r.signalCount) && r.signalCount > (entry.signalCount || 0)) {
          entry.signalCount = r.signalCount;
          if (r.value) entry.value = r.value;
        }
        if (r.strategyGroup && !entry.strategyGroup) entry.strategyGroup = r.strategyGroup;
      }

      if (Array.isArray(r.wallets) && r.wallets.length) {
        for (const w of r.wallets) {
          if (!w) continue;
          const wAddr = String(w.address || extractWalletAddr(w.href || '') || '').trim();
          const hit = resolveDeBotWalletRemark(w.href || wAddr || w.remark, remarksMap);
          const rawWRemark = stripOuterRemarkBrackets(w.remark || '');
          if (!hit && (!wAddr || isGenericSmartWalletAlias(rawWRemark))) continue;
          const remark = hit?.remark || (!isGenericSmartWalletAlias(rawWRemark) ? rawWRemark : '') || (wAddr ? shortAddr(wAddr) : '');
          if (!remark) continue;
          const wKey = (wAddr || remark).toLowerCase();
          if (!entry.wallets.some(x => ((x.address || x.remark || '').toLowerCase() === wKey))) {
            entry.wallets.push({
              remark,
              address: wAddr || '',
              href: w.href || '',
              avatar: w.avatar || hit?.avatarUrl || '',
              color: hit?.color || sanitizeCssColor(w.color || ''),
              ...(w.emoji || hit?.emoji ? { emoji: w.emoji || hit?.emoji } : {}),
              action: w.action || '',
              time: w.time || '',
              ...(Number(w.ts) > 0 ? { ts: Number(w.ts) } : {}),
              amount: w.amount || '',
              inflow: w.inflow || '',
              buySell: w.buySell || ''
            });
          }
        }
      } else if (r.maker || r.walletAddress || r.makerHref) {
        const wAddr = String(r.walletAddress || extractWalletAddr(r.makerHref || '') || '').trim();
        const hit = resolveDeBotWalletRemark(r.makerHref || wAddr || r.maker, remarksMap);
        const rawMaker = stripOuterRemarkBrackets(r.maker || '');
        if (!hit && (!wAddr || isGenericSmartWalletAlias(rawMaker))) continue;
        const remark = hit?.remark || (!isGenericSmartWalletAlias(rawMaker) ? rawMaker : '') || (wAddr ? shortAddr(wAddr) : '');
        const wKey = (wAddr || remark).toLowerCase();
        if (remark && !entry.wallets.some(x => ((x.address || x.remark || '').toLowerCase() === wKey))) {
          const wAbsMs = parseDeBotTimestampMs(r.ts || r.timestamp || r.time || '');
          entry.wallets.push({
            remark,
            address: wAddr || '',
            href: r.makerHref || '',
            avatar: r.walletAvatar || hit?.avatarUrl || '',
            color: hit?.color || sanitizeCssColor(r.makerColor || ''),
            ...(hit?.emoji ? { emoji: hit.emoji } : {}),
            action: r.sideText || (r.dir === 'buy' ? '买入' : r.dir === 'sell' ? '卖出' : ''),
            time: r.ago || r.time || '',
            ...(wAbsMs > 0 ? { ts: wAbsMs } : {}),
            amount: r.amount && r.amount !== '—' ? r.amount : '',
            inflow: '',
            buySell: ''
          });
        }
      }
    }

    return order.map(item => {
      if (!item.wallets.length) {
        const { wallets, ...rest } = item;
        return rest;
      }
      return item;
    });
  }

  function readDeBotMonitor(doc, chainHint = '', remarksMap = null) {
    if (!doc?.querySelectorAll) return [];
    const resolvedRemarks = remarksMap || getMergedWalletRemarks(doc?.defaultView?.localStorage);
    const enrichMonitorItems = list => {
      for (const it of list) {
        const mp = parseTokenHref(it.href, chainHint);
        const cm = getCachedTokenMetrics(mp.chain || chainHint, mp.addr);
        if (cm) applyMetricsToTokenItem(it, cm);
      }
      return list;
    };

    const docPath = String(doc.location?.pathname || '').toLowerCase();
    const isTrackStyleDoc = docPath.startsWith('/track')
      || Boolean(doc.querySelector?.('[class*="_wallet-name_"], [class*="_native-amount_"]'));
    if (isTrackStyleDoc) {
      const trackEvents = readDeBotTrack(doc, chainHint, resolvedRemarks);
      if (trackEvents.length) {
        return enrichMonitorItems(aggregateDeBotMonitorTokens(trackEvents, resolvedRemarks).slice(0, 240));
      }
    }

    const cardRows = collectTokenRowCandidates(doc, null);
    const rawItems = [];

    for (const card of cardRows.slice(0, 240)) {
      if (isFastBuyNoiseNode(card)) continue;
      const link = card.matches?.('a[href*="/token/"]') ? card : card.querySelector?.('a[href*="/token/"]');
      const href = link?.getAttribute?.('href') || '';
      if (!href) continue;
      const line = cleanTextWithoutNoise(card);
      const symEl = card.querySelector?.('[class*="_symbol_"]');
      const title = compact(cleanTextWithoutNoise(symEl)) || extractTokenSymbol(link, line, href);
      if (!title) continue;

      const flow = line.match(/[+-]\s*\$[\d.,]+[KMBT万亿]?|\$[+-][\d.,]+[KMBT万亿]?/i);
      const pct5m = parseTableColumnPct(card, 'market_info.percent_5m');
      const pct1h = parseTableColumnPct(card, 'market_info.percent_1h');
      let pct24h = parseTableColumnPct(card, 'market_info.percent_24h');
      const pctMatch = line.match(/[+-](?:\d[\d,]*\.?\d*|\.\d+)%/);
      if (!pct24h && pctMatch) {
        const n24 = parsePct24hValue(pctMatch[0]);
        if (n24 !== null) pct24h = formatPct24h(n24);
      }
      const mcEl = card.querySelector?.('[class*="_market-cap_"] div') || card.querySelector?.('[class*="_market-cap_"]');
      const mcFromEl = mcEl && !isFastBuyNoiseNode(mcEl) ? cleanTextWithoutNoise(mcEl) : '';
      const mc = parseTableColumnMc(card)
        || (mcFromEl ? (pickMcFromText(mcFromEl) || (/^\$/.test(mcFromEl) ? mcFromEl : (/^\d/.test(mcFromEl) ? '$' + mcFromEl.replace(/\s+/g, '') : ''))) : '')
        || pickMcFromText(line);
      const colPrice = parseTableColumnPrice(card);
      const monPrice = colPrice.price ? colPrice : pickPriceFromText(extractTextWithSub(card), mc);
      const monLpDirect = pickLaunchpadFromDom(link);
      const monLp = monLpDirect.launchpad
        ? monLpDirect
        : (pickLaunchpadFromDom(link?.parentElement).launchpad
          ? pickLaunchpadFromDom(link?.parentElement)
          : pickLaunchpadFromDom(card));
      const ageMatch = line.match(/\b(\d+[smhdw])\b/);
      const primaryPct = pct24h || pctMatch?.[0] || pct1h || pct5m || '';
      const value = flow ? flow[0] : primaryPct;
      const pct = flow ? (pct24h || pctMatch?.[0] || '') : '';

      const wallets = [];
      const walletLinks = [...(card.querySelectorAll?.('a[href*="/address/"], a[href*="/wallet/"], [data-wallet], [data-address]') || [])];
      for (const wl of walletLinks) {
        if (isFastBuyNoiseNode(wl)) continue;
        const wHref = wl.getAttribute?.('href') || '';
        const wAddr = wl.dataset?.wallet || wl.dataset?.address || extractWalletAddr(wHref) || extractWalletAddr(cleanTextWithoutNoise(wl));
        const hit = resolveDeBotWalletRemark(wHref || wAddr, resolvedRemarks);
        const wText = stripOuterRemarkBrackets(compact(wl.getAttribute?.('title') || leafTxt(wl)));
        if (!hit && (!wAddr || isGenericSmartWalletAlias(wText))) continue;
        const remark = hit?.remark || (wText && !isTruncatedAddr(wText) && !isGenericSmartWalletAlias(wText) ? wText : '') || (wAddr ? shortAddr(wAddr) : '');
        if (!remark) continue;
        const wRow = wl.closest?.('tr, li, div') || wl.parentElement;
        const wLine = wRow && wRow !== card ? cleanTextWithoutNoise(wRow) : '';
        const wAct = resolveTrackActionKey(wLine);
        const wTime = wLine.match(/\b(\d+[smhdw])\b/)?.[1] || '';
        const wAmt = wLine.match(/(\d[\d.,]*\s*(?:WSOL|SOL|WBNB|BNB|WETH|ETH|WHYPE|HYPE|WPROS|PROS|ELY|LAVA|SUI|TRX|TON|AVAX|POL|MATIC|BERA|MON|MNT)|\$[+-]?[\d.,]+[KMB]?)/i)?.[1] || '';
        wallets.push({
          remark,
          address: wAddr || '',
          href: wHref,
          avatar: pickAvatarUrl(wRow || wl, true),
          color: hit?.color || '',
          action: wAct === 'buy' ? '买入' : wAct === 'sell' ? '卖出' : wAct === 'transfer_in' ? '转入' : wAct === 'transfer_out' ? '转出' : (wAct === 'transfer' ? '转账' : ''),
          time: wTime,
          amount: wAmt,
          inflow: '',
          buySell: ''
        });
      }

      const entryItem = {
        kind: 'token',
        title,
        avatar: pickAvatarUrl(link, true) || pickAvatarUrl(link?.parentElement, true) || pickAvatarUrl(card, true),
        ...(monLp.launchpad ? { launchpad: monLp.launchpad } : {}),
        ...(monLp.launchpadIcon ? { launchpadIcon: monLp.launchpadIcon } : {}),
        age: ageMatch ? ageMatch[1] : '',
        mc,
        ...(monPrice.price ? { price: monPrice.price, priceNum: monPrice.priceNum } : {}),
        value,
        pct,
        ...(pct5m ? { pct5m } : {}),
        ...(pct1h ? { pct1h } : {}),
        ...(pct24h ? { pct24h } : (!flow && value.endsWith('%') ? { pct24h: value } : {})),
        down: Boolean(value && value.includes('-')),
        pctDown: Boolean(pct && pct.startsWith('-')),
        href,
        wallets
      };
      if (entryItem.pct5m || entryItem.pct1h || entryItem.pct24h) syncItemPeriodMaps(entryItem);
      const monParsed = parseTokenHref(href, chainHint);
      const cachedMon = getCachedTokenMetrics(monParsed.chain || chainHint, monParsed.addr);
      if (cachedMon) applyMetricsToTokenItem(entryItem, cachedMon);
      rawItems.push(entryItem);
    }

    if (rawItems.length) {
      return enrichMonitorItems(aggregateDeBotMonitorTokens(rawItems, resolvedRemarks).slice(0, 240));
    }

    const trackEvents = readDeBotTrack(doc, chainHint, resolvedRemarks);
    if (trackEvents.length) {
      return enrichMonitorItems(aggregateDeBotMonitorTokens(trackEvents, resolvedRemarks).slice(0, 240));
    }
    return [];
  }

  function activateElementInDoc(el, doc) {
    if (!el) return;
    const target = el.closest?.('[role="tab"], button, a, [tabindex]') || el;
    const win = doc?.defaultView || (typeof window !== 'undefined' ? window : null);
    const evOpts = { bubbles: true, cancelable: true, button: 0, buttons: 1, detail: 1 };
    if (win) evOpts.view = win;
    const dispatch = (CtorName, type, extra = {}) => {
      const Ctor = win?.[CtorName] || (typeof globalThis !== 'undefined' ? globalThis[CtorName] : null);
      if (typeof Ctor === 'function') {
        try { target.dispatchEvent?.(new Ctor(type, { ...evOpts, ...extra })); } catch {}
      }
    };
    dispatch('PointerEvent', 'pointerdown', { isPrimary: true, pointerType: 'mouse' });
    dispatch('MouseEvent', 'mousedown');
    dispatch('PointerEvent', 'pointerup', { isPrimary: true, pointerType: 'mouse', buttons: 0 });
    dispatch('MouseEvent', 'mouseup', { buttons: 0 });
    try { target.focus?.({ preventScroll: true }); } catch {}
    if (typeof target.click === 'function') target.click();
    else dispatch('MouseEvent', 'click', { buttons: 0 });
  }

  function dismissDeBotPopups(doc) {
    if (!doc?.querySelectorAll) return;
    for (const pop of doc.querySelectorAll('[role="dialog"], [aria-modal="true"], .MuiDialog-root, [data-radix-popper-content-wrapper]') || []) {
      if (!isNodeVisible(pop)) continue;
      for (const btn of pop.querySelectorAll?.('button, [role="button"]') || []) {
        const label = compact(btn.innerText || btn.textContent);
        if (/^(?:Next|Complete|Done|Got\s*it|Skip|下一步|完成|我知道了|知道了|跳过)$/i.test(label) && isNodeVisible(btn)) {
          activateElementInDoc(btn, doc);
        }
      }
    }
  }

  function isDeBotXTabActive(targetTab, otherTabs = [], win = null) {
    if (!targetTab) return null;
    const others = (Array.isArray(otherTabs) ? otherTabs : [otherTabs]).filter(t => t && t !== targetTab);
    const hasExplicitActive = el => (
      el?.getAttribute?.('aria-selected') === 'true'
      || el?.getAttribute?.('aria-pressed') === 'true'
      || el?.getAttribute?.('data-state') === 'active'
      || Boolean(el?.classList?.contains?.('active') || el?.classList?.contains?.('Mui-selected') || el?.classList?.contains?.('is-active'))
    );
    const hasExplicitInactive = el => (
      el?.getAttribute?.('aria-selected') === 'false'
      || el?.getAttribute?.('aria-pressed') === 'false'
      || el?.getAttribute?.('data-state') === 'inactive'
    );
    const tAct = hasExplicitActive(targetTab);
    const oAct = others.some(hasExplicitActive);
    if (tAct && !oAct) return true;
    if (!tAct && oAct) return false;
    if (hasExplicitInactive(targetTab)) return false;

    const refOther = others[0] || null;
    const w = win || targetTab.ownerDocument?.defaultView || (typeof window !== 'undefined' ? window : null);
    if (refOther && typeof w?.getComputedStyle === 'function') {
      try {
        const tFg = parseRgbColor(w.getComputedStyle(targetTab)?.color);
        const oFg = parseRgbColor(w.getComputedStyle(refOther)?.color);
        if (tFg && oFg) {
          const tL = (tFg[0] + tFg[1] + tFg[2]) / 3;
          const oL = (oFg[0] + oFg[1] + oFg[2]) / 3;
          if (tL > oL + 22) return true;
          if (oL > tL + 22) return false;
        }
      } catch {}
    }
    return tAct ? true : null;
  }

  function resolveDeBotTabScope(doc, tab, scopeOverride = null) {
    if (scopeOverride) return scopeOverride;
    if (!doc) return null;
    const panelId = tab?.getAttribute?.('aria-controls');
    if (panelId) {
      let panel = null;
      try { panel = doc.getElementById?.(panelId) || null; } catch {}
      if (!panel && doc.querySelectorAll) {
        panel = [...(doc.querySelectorAll('[role="tabpanel"]') || [])].find(p => p.getAttribute?.('id') === panelId) || null;
      }
      if (panel && isNodeVisible(panel)) {
        const hasCardsOrText = Boolean(
          panel.querySelector?.('[data-twitter-token-address-card="true"], article, [role="article"]')
          || compact(panel.textContent)
        );
        if (hasCardsOrText) return panel;
        const anyTabPanelHasCards = [...(doc.querySelectorAll?.('[role="tabpanel"]') || [])].some(
          p => Boolean(p.querySelector?.('[data-twitter-token-address-card="true"], article, [role="article"]'))
        );
        if (anyTabPanelHasCards) return panel;
      }
    }
    return doc;
  }

  function findDeBotXTrackerControl(doc) {
    const empty = { pairs: [] };
    if (!doc?.querySelectorAll) return empty;
    const X_MINE_RE = /^(?:我的关注|我的订阅|我的监控|我的推特|我的|关注|Mine|Following|My\s*Follow(?:ing)?)(?:\s*[\(（]?\d+[\)）]?)?$/i;
    const X_REC_RE = /^(?:精选|精选动态|推荐|推荐动态|Featured|Recommended|Curated|Top)(?:\s*[\(（]?\d+[\)）]?)?$/i;
    const X_ALL_STRICT_RE = /^(?:全部动态|全部|All)(?:\s*[\(（]?\d+[\)）]?)?$/i;
    const X_PAGE_NAV_RE = /^(?:自选|战壕|AI\s*信号|行情|监控|跟单|合约|资产|喊单|奖励(?:\s*New)?|钱包追踪|Trenches|Signals?)$/i;

    const isInvalidTabEl = el => {
      if (!el || isExcludedChromeEl(el) || !isNodeVisible(el)) return true;
      if (el.closest?.('[data-twitter-token-address-card="true"], article, [role="article"]')) return true;
      const link = el.matches?.('a') ? el : el.closest?.('a');
      if (link) {
        const href = link.getAttribute?.('href') || '';
        if (href && !href.startsWith('#') && !/xTracker/i.test(href)) return true;
      }
      return false;
    };

    const matchByRoleOrBar = (candidates) => {
      let mineTab = null;
      let recTab = null;
      let allTab = null;
      for (const el of candidates) {
        const id = String(el.id || el.getAttribute?.('id') || '').toLowerCase();
        const label = compact(el.textContent);
        if (X_PAGE_NAV_RE.test(label)) continue;
        if (!allTab && (/(?:-trigger-all|-tab-all)$/.test(id) || X_ALL_STRICT_RE.test(label))) {
          allTab = el;
        } else if (!recTab && (/(?:-trigger-featured|-trigger-recommended|-tab-featured|-tab-recommended)$/.test(id) || X_REC_RE.test(label))) {
          recTab = el;
        } else if (!mineTab && (/(?:-trigger-mine|-trigger-user|-trigger-following|-tab-mine|-tab-user)$/.test(id) || X_MINE_RE.test(label))) {
          mineTab = el;
        }
      }
      if (!allTab && recTab) {
        allTab = candidates.find(el => el !== recTab && el !== mineTab && /^(?:全部|精选|All|Featured)$/i.test(compact(el.textContent))) || null;
      }
      return (mineTab || allTab || recTab) ? { mineTab, allTab, recTab } : null;
    };

    // 1) Scoped [role="tablist"] bars (excluding top page navigation tablists)
    for (const tablist of doc.querySelectorAll?.('[role="tablist"]') || []) {
      if (isExcludedChromeEl(tablist) || !isNodeVisible(tablist)) continue;
      const items = [...(tablist.querySelectorAll?.('[role="tab"], button') || [])].filter(el => !isInvalidTabEl(el));
      if (!items.length) continue;
      if (items.some(el => X_PAGE_NAV_RE.test(compact(el.textContent)))) continue;
      const hit = matchByRoleOrBar(items);
      if (hit && ((hit.allTab && hit.mineTab) || (hit.allTab && hit.recTab) || (hit.recTab && hit.mineTab))) {
        return { pairs: [{ bar: tablist, ...hit }] };
      }
    }

    // 2) Fallback: prefer [role="tab"] elements first, then <button> elements
    const roleTabs = [...(doc.querySelectorAll?.('[role="tab"]') || [])].filter(el => !isInvalidTabEl(el));
    const roleHit = matchByRoleOrBar(roleTabs);
    if (roleHit) {
      const anchor = roleHit.allTab || roleHit.recTab || roleHit.mineTab;
      return { pairs: [{ bar: anchor.parentElement, ...roleHit }] };
    }

    const btnTabs = [...(doc.querySelectorAll?.('button') || [])].filter(el => !isInvalidTabEl(el));
    const btnHit = matchByRoleOrBar(btnTabs);
    if (btnHit) {
      const anchor = btnHit.allTab || btnHit.recTab || btnHit.mineTab;
      return { pairs: [{ bar: anchor.parentElement, ...btnHit }] };
    }
    return empty;
  }

  function isCopyAddrChipElement(el) {
    if (!el || el.nodeType !== 1) return false;
    const aria = compact(el.getAttribute?.('aria-label') || '');
    if (/复制地址|copy\s*address/i.test(aria)) return true;
    if (el.classList?.contains?.('MuiChip-root')) {
      const t = compact(el.textContent || '');
      if (/^[a-z0-9_-]{2,16}:(?:0x[0-9a-f]{2,10}|[1-9A-HJ-NP-Za-km-z]{2,10})(?:\.{2,3}|…)[A-Za-z0-9]{2,10}$/i.test(t)) return true;
    }
    return false;
  }

  function isTwitterNoiseElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (isFastBuyNoiseNode(el) || isCopyAddrChipElement(el)) return true;
    const aria = compact(el.getAttribute?.('aria-label') || '');
    if (aria && /(?:监控|订阅|备注|查看原帖|打开\s*X\s*主页|推特粉丝数|粉丝数|复制地址|Follow|Subscribe|Monitor\s*delete)/i.test(aria)) {
      return true;
    }
    const tag = el.tagName?.toUpperCase() || '';
    if (tag === 'BUTTON' || el.getAttribute?.('role') === 'button') {
      const bt = compact(el.textContent || el.innerText || '');
      if (/^(?:监控删推|监控|订阅|订阅账号|我的订阅|已订阅|取消订阅|备注|查看原帖|翻译|原文|查看原文|展开|收起|复制|买\s*\d*(?:\.\d+)?)$/i.test(bt)) {
        return true;
      }
    }
    return false;
  }

  function normalizeDeBotTweetAction(rawAct) {
    const s = compact(rawAct);
    if (!s) return '';
    if (/^(?:转发分享|转发|转推|Repost|Retweet)$/i.test(s)) return '转推';
    if (/^(?:回复评论|回复|评论|Reply)$/i.test(s)) return '回复';
    if (/^(?:引用推文|引用转发|引用|Quote)$/i.test(s)) return '引用';
    if (/^(?:关注账号|关注了?|Follow(?:ed)?)$/i.test(s)) return '关注';
    if (/^(?:取消关注|取关|Unfollow(?:ed)?)$/i.test(s)) return '取关';
    if (/^(?:发布推文|发推|Tweet)$/i.test(s)) return '发推';
    if (/^(?:删除推文|删推|Delete(?:d)?)$/i.test(s)) return '删推';
    if (/^(?:置顶推文|置顶|Pin(?:ned)?)$/i.test(s)) return '置顶';
    if (/^(?:修改简介|修改头像|修改横幅|Update\s*Bio|Profile|Avatar|Banner)$/i.test(s)) return s;
    return '';
  }

  function sanitizeRichUrl(rawUrl, baseOrigin = 'https://debot.ai', allowDataImg = false) {
    const s = String(rawUrl || '').trim();
    if (!s) return '';
    if (/^(?:javascript|vbscript|file):/i.test(s)) return '';
    if (/^data:/i.test(s)) {
      if (allowDataImg && /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i.test(s)) return s;
      return '';
    }
    if (s.startsWith('//')) return 'https:' + s;
    if (s.startsWith('/')) return s;
    if (/^https?:\/\//i.test(s)) return s;
    try {
      const u = new URL(s, baseOrigin || 'https://debot.ai');
      if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
    } catch {}
    return '';
  }

  function escapeHtmlText(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function escapeHtmlAttr(str) {
    return escapeHtmlText(str)
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const NATIVE_DROP_TAGS = new Set([
    'SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'STYLE', 'TEMPLATE',
    'LINK', 'META', 'BASE', 'FORM', 'INPUT', 'TEXTAREA', 'SELECT', 'OPTION'
  ]);
  const NATIVE_VOID_TAGS = new Set(['IMG', 'BR', 'HR', 'SOURCE', 'WBR', 'PATH', 'CIRCLE', 'RECT', 'LINE', 'POLYGON']);
  const NATIVE_SAFE_ATTRS = new Set([
    'class', 'href', 'src', 'poster', 'alt', 'title', 'target', 'rel',
    'width', 'height', 'loading', 'controls', 'playsinline', 'type',
    'data-href', 'data-token', 'data-chain', 'data-testid',
    'viewbox', 'd', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'cx', 'cy', 'r', 'x', 'y'
  ]);

  function sanitizeInlineStyleText(rawStyle) {
    const s = String(rawStyle || '').trim();
    if (!s) return '';
    if (/expression\s*\(|javascript:|vbscript:|-moz-binding|position\s*:\s*fixed/i.test(s)) return '';
    return s.slice(0, 320);
  }

  function captureSanitizedNativeTwitterCardHtml(card, baseOrigin = 'https://debot.ai', skipSet = null) {
    if (!card || card.nodeType !== 1) return '';
    const MAX_NATIVE_HTML = 12000;
    let totalLen = 0;

    const getElementAttrEntries = el => {
      const entries = [];
      const seenNames = new Set();
      if (el.attributes && typeof el.attributes.length === 'number') {
        for (let i = 0; i < el.attributes.length; i++) {
          const a = el.attributes[i];
          if (a?.name) {
            seenNames.add(String(a.name).toLowerCase());
            entries.push([a.name, a.value]);
          }
        }
      }
      if (el.attrs && typeof el.attrs === 'object') {
        for (const [k, v] of Object.entries(el.attrs)) {
          const kl = String(k).toLowerCase();
          if (!seenNames.has(kl)) {
            seenNames.add(kl);
            entries.push([k, v]);
          }
        }
      }
      if (!seenNames.has('class') && el.className) {
        entries.push(['class', String(el.className)]);
      }
      if (!seenNames.has('style') && el.style && typeof el.style === 'object') {
        const inlineParts = [];
        for (const [sk, sv] of Object.entries(el.style)) {
          if (typeof sv === 'string' && sv && /^[a-zA-Z-]+$/.test(sk)) {
            inlineParts.push(sk.replace(/[A-Z]/g, m => '-' + m.toLowerCase()) + ':' + sv);
          }
        }
        if (inlineParts.length) entries.push(['style', inlineParts.join(';')]);
      }
      return entries;
    };

    const serializeNode = node => {
      if (!node || totalLen >= MAX_NATIVE_HTML) return '';
      if (node.nodeType === 3) {
        const rawText = String(node.nodeValue || '').replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, '');
        if (!rawText) return '';
        const esc = escapeHtmlText(rawText);
        totalLen += esc.length;
        return esc;
      }
      if (node.nodeType !== 1) return '';
      if (skipSet && skipSet.has(node)) return '';
      if (isTwitterNoiseElement(node) || isFastBuyNoiseNode(node)) return '';
      if (node.hidden === true || node.hasAttribute?.('hidden') || node.getAttribute?.('aria-hidden') === 'true') return '';
      if (node.style?.display === 'none' || node.style?.visibility === 'hidden') return '';
      const rawTag = String(node.tagName || 'div').toUpperCase();
      if (NATIVE_DROP_TAGS.has(rawTag)) return '';
      const tag = /^[A-Z0-9]+$/.test(rawTag) ? rawTag.toLowerCase() : 'div';

      const attrParts = [];
      let dropElement = false;
      for (const [rawName, rawVal] of getElementAttrEntries(node)) {
        const nameLow = String(rawName || '').trim().toLowerCase();
        if (!nameLow || nameLow.startsWith('on') || nameLow === 'id' || nameLow === 'srcdoc' || nameLow === 'formaction') continue;
        if (nameLow === 'style') {
          const safeStyle = sanitizeInlineStyleText(rawVal);
          if (safeStyle) attrParts.push(`style="${escapeHtmlAttr(safeStyle)}"`);
          continue;
        }
        if (nameLow === 'href' || nameLow === 'src' || nameLow === 'poster') {
          const allowData = nameLow === 'src' || nameLow === 'poster';
          const safeUrl = sanitizeRichUrl(rawVal, baseOrigin, allowData);
          if (!safeUrl) {
            if (tag === 'img' && nameLow === 'src') dropElement = true;
            continue;
          }
          attrParts.push(`${nameLow}="${escapeHtmlAttr(safeUrl)}"`);
          continue;
        }
        if (NATIVE_SAFE_ATTRS.has(nameLow) || nameLow.startsWith('aria-') || (nameLow.startsWith('data-') && !nameLow.startsWith('data-xxdb'))) {
          const attrOutName = nameLow === 'viewbox' ? 'viewBox' : nameLow;
          attrParts.push(`${attrOutName}="${escapeHtmlAttr(String(rawVal ?? ''))}"`);
        }
      }
      if (dropElement) return '';
      if (tag === 'img') {
        if (!attrParts.some(p => p.startsWith('loading='))) attrParts.push('loading="lazy"');
        if (!attrParts.some(p => p.startsWith('referrerpolicy='))) attrParts.push('referrerpolicy="no-referrer"');
      }

      const openTag = '<' + tag + (attrParts.length ? (' ' + attrParts.join(' ')) : '') + '>';
      if (NATIVE_VOID_TAGS.has(rawTag)) {
        totalLen += openTag.length;
        return openTag;
      }

      let inner = '';
      if (node.childNodes && node.childNodes.length) {
        for (const ch of node.childNodes) {
          inner += serializeNode(ch);
          if (totalLen >= MAX_NATIVE_HTML) break;
        }
      } else {
        const leaf = String(node.textContent || '').replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, '');
        if (leaf) inner = escapeHtmlText(leaf);
      }

      if (!inner.trim() && tag !== 'svg' && tag !== 'video') return '';
      const full = openTag + inner + '</' + tag + '>';
      totalLen += full.length;
      return full;
    };

    let html = '';
    for (const ch of card.childNodes || []) {
      html += serializeNode(ch);
      if (totalLen >= MAX_NATIVE_HTML) break;
    }
    const clean = html.trim().slice(0, MAX_NATIVE_HTML);
    if (!clean) return '';
    if (!/<(?:img|video|a|blockquote)\b/i.test(clean) && !compact(clean.replace(/<[^>]+>/g, ' '))) return '';
    return clean;
  }

  function sanitizeNativeHtmlString(rawHtml, baseOrigin = 'https://debot.ai') {
    const raw = String(rawHtml || '').trim();
    if (!raw) return '';
    return raw
      .replace(/<\s*(script|iframe|object|embed|noscript|style|template|form)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/<\s*(script|iframe|object|embed|noscript|style|template|link|meta|base|input|textarea|select)\b[^>]*\/?>/gi, '')
      .replace(/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\s+(?:href|src|poster)\s*=\s*(?:"\s*(?:javascript|vbscript):[^"]*"|'\s*(?:javascript|vbscript):[^']*')/gi, '')
      .slice(0, 12000);
  }

  function wireSanitizedNativeContainer(container) {
    if (!container?.querySelectorAll) return;
    for (const bad of [...(container.querySelectorAll('script, iframe, object, embed, style, form, input, textarea, select') || [])]) {
      bad.remove();
    }
    for (const a of container.querySelectorAll('a[href]') || []) {
      const rawHref = String(a.getAttribute?.('href') || '').trim();
      const safeHref = sanitizeRichUrl(rawHref, typeof location !== 'undefined' ? location.origin : 'https://debot.ai', false);
      if (!safeHref) {
        a.removeAttribute?.('href');
        continue;
      }
      a.setAttribute?.('href', safeHref);
      const isInternalDebot = safeHref.startsWith('/') || /^https?:\/\/(?:www\.)?debot\.ai\//i.test(safeHref);
      if (isInternalDebot && /\/(?:token|address|wallet)\//i.test(safeHref)) {
        a.addEventListener?.('click', e => {
          e.stopPropagation();
          navigateHref(safeHref, e);
        });
      } else {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.addEventListener?.('click', e => e.stopPropagation());
      }
    }
    for (const img of container.querySelectorAll('img') || []) {
      const safeSrc = sanitizeRichUrl(img.getAttribute?.('src') || '', typeof location !== 'undefined' ? location.origin : 'https://debot.ai', true);
      if (!safeSrc) { img.remove(); continue; }
      img.setAttribute?.('src', safeSrc);
      img.loading = 'lazy';
      if (!safeSrc.startsWith('data:')) img.referrerPolicy = 'no-referrer';
      img.onerror = () => img.remove();
    }
  }

  function decodeBasicEntities(s) {
    return String(s || '')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  }

  function mountSanitizedNativeHtml(container, rawHtml) {
    if (!container) return;
    const safeHtml = sanitizeNativeHtmlString(rawHtml);
    if (!safeHtml) {
      container.replaceChildren?.();
      return;
    }
    let mountedNative = false;
    try {
      const tpl = document.createElement('template');
      if (tpl && 'innerHTML' in tpl && tpl.content) {
        tpl.innerHTML = safeHtml;
        if ((tpl.content.children?.length || 0) > 0 || (tpl.content.childNodes?.length || 0) > 0) {
          wireSanitizedNativeContainer(tpl.content);
          container.replaceChildren(tpl.content);
          mountedNative = true;
        }
      }
    } catch {}
    if (mountedNative) return;

    // Fallback safe HTML-to-DOM parser for lightweight mock DOMs without an HTML parser
    container.replaceChildren?.();
    const stack = [container];
    const tokenRe = /<(\/?)([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;
    let m;
    while ((m = tokenRe.exec(safeHtml))) {
      const parent = stack[stack.length - 1] || container;
      if (m[4]) {
        const text = decodeBasicEntities(m[4]);
        if (text) parent.append(text);
        continue;
      }
      const isClose = m[1] === '/';
      const tagRaw = String(m[2] || '').toLowerCase();
      const tagUp = tagRaw.toUpperCase();
      if (NATIVE_DROP_TAGS.has(tagUp)) continue;
      if (isClose) {
        for (let i = stack.length - 1; i > 0; i--) {
          if (String(stack[i].tagName || '').toLowerCase() === tagRaw) {
            stack.length = i;
            break;
          }
        }
        continue;
      }
      const el = document.createElement(tagRaw);
      const attrStr = m[3] || '';
      const selfClosing = /\/\s*$/.test(attrStr) || NATIVE_VOID_TAGS.has(tagUp);
      const attrRe = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
      let am;
      while ((am = attrRe.exec(attrStr))) {
        const an = String(am[1] || '').toLowerCase();
        if (!an || an.startsWith('on') || an === 'id' || an === 'srcdoc' || an === 'formaction') continue;
        const av = decodeBasicEntities(am[2] ?? am[3] ?? am[4] ?? '');
        if (an === 'class') el.className = av;
        else if (an === 'href' || an === 'src' || an === 'poster') {
          const safeU = sanitizeRichUrl(av, 'https://debot.ai', an === 'src' || an === 'poster');
          if (safeU) el.setAttribute?.(an, safeU);
        } else if (NATIVE_SAFE_ATTRS.has(an) || an.startsWith('aria-') || an.startsWith('data-')) {
          el.setAttribute?.(an, av);
        }
      }
      parent.append(el);
      if (!selfClosing) stack.push(el);
    }
    wireSanitizedNativeContainer(container);
  }

  function appendRichTweetText(container, text, tokens = [], newTab = false) {
    if (!container) return;
    container.replaceChildren?.();
    const raw = String(text || '');
    if (!raw) return;
    const tokenMap = new Map();
    for (const tok of Array.isArray(tokens) ? tokens : []) {
      const sym = String(tok?.symbol || '').replace(/^\$/, '').split(/\s+/)[0].toUpperCase();
      if (sym && tok?.href && !tokenMap.has(sym)) tokenMap.set(sym, tok.href);
    }
    const richRe = /(\$[A-Za-z][A-Za-z0-9_]{1,15}\b|@[A-Za-z0-9_]{1,20}\b|https?:\/\/[^\s<>"')]+)/g;
    let lastIdx = 0;
    let m;
    while ((m = richRe.exec(raw))) {
      if (m.index > lastIdx) {
        container.append(raw.slice(lastIdx, m.index));
      }
      const part = m[0];
      if (part.startsWith('$')) {
        const sym = part.slice(1).toUpperCase();
        const tokHref = tokenMap.get(sym) || '';
        const a = document.createElement('a');
        a.className = 'xxdb-sb-tw-cashtag';
        a.textContent = part;
        if (tokHref) {
          a.href = tokHref;
          if (newTab) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
          a.addEventListener('click', e => {
            e.stopPropagation();
            navigateHref(tokHref, e);
          });
        } else {
          a.href = 'https://x.com/search?q=' + encodeURIComponent(part);
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.addEventListener('click', e => e.stopPropagation());
        }
        container.append(a);
      } else if (part.startsWith('@')) {
        const hName = part.slice(1);
        const a = document.createElement('a');
        a.className = 'xxdb-sb-tw-mention';
        a.href = 'https://x.com/' + encodeURIComponent(hName);
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = part;
        a.addEventListener('click', e => e.stopPropagation());
        container.append(a);
      } else {
        const safeUrl = sanitizeRichUrl(part, 'https://debot.ai', false);
        if (safeUrl) {
          const a = document.createElement('a');
          a.className = 'xxdb-sb-tw-inline-url';
          a.href = safeUrl;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = part.replace(/^https?:\/\/(?:www\.)?/i, '').slice(0, 48);
          a.title = safeUrl;
          a.addEventListener('click', e => e.stopPropagation());
          container.append(a);
        } else {
          container.append(part);
        }
      }
      lastIdx = m.index + part.length;
    }
    if (lastIdx < raw.length) {
      container.append(raw.slice(lastIdx));
    }
  }

  function parseSingleTwitterCard(card, chainHint, baseOrigin, isNested = false) {
    if (!card) return null;
    const AGO_RE = /(?:^|[\s·•|｜/])(\d+\s*(?:[smhdw](?:前|\s*ago)?|(?:秒|分|分钟|小时|天)(?:前|\s*ago)?)|刚刚|just\s*now|\d{2}[/-]\d{2}\s+\d{2}:\d{2}(?::\d{2})?)(?=$|[\s·•|｜/])/i;
    const RAW_ACTION_RE = /^(?:发推|发布推文|回复|回复评论|转推|转发分享|转发|引用|引用推文|引用转发|关注|关注账号|取关|取消关注|修改简介|修改头像|修改横幅|删推|删除推文|置顶|置顶推文|Tweet|Reply|Repost|Retweet|Quote|Follow|Unfollow|Profile)$/i;
    const ACTION_BANNER_RE = /^(发推|发布推文|回复|回复评论|转推|转发分享|转发|引用|引用推文|引用转发|关注|关注账号|取关|取消关注|修改简介|修改头像|修改横幅|删推|删除推文|置顶|置顶推文|Tweet|Reply|Repost|Retweet|Quote|Follow|Unfollow)(?:\s+(@{1,2}[A-Za-z0-9_]{1,20}))?$/i;
    const NOISE_LINE_RE = /^(?:[↗↗︎]+|监控删推|监控|订阅|订阅账号|我的订阅|已订阅|取消订阅|备注|查看原帖|推特粉丝数|展开|收起|Following|Followers|\d+(?:\.\d+)?[KMB万]?\s*(?:粉丝|followers|following)?)$/i;
    const BLOCK_TAGS = new Set(['DIV', 'P', 'LI', 'BLOCKQUOTE', 'SECTION', 'ARTICLE']);
    const SKIP_TAGS = new Set(['SVG', 'STYLE', 'SCRIPT', 'NOSCRIPT']);

    const inInnerQuote = el => {
      if (isNested || !el || el === card) return false;
      const ownerCard = el.closest?.('[data-twitter-token-address-card="true"]');
      return Boolean(ownerCard && ownerCard !== card);
    };

    // Collect chain hints from [aria-label="复制地址"] chips (e.g. "bsc:0x59a4...7777" or "solana:NqivfD...pump")
    const chipHints = [];
    for (const chEl of card.querySelectorAll?.('[aria-label*="复制地址"], .MuiChip-root') || []) {
      if (inInnerQuote(chEl)) continue;
      const ct = compact(chEl.textContent || '');
      const cm = ct.match(/^([a-z0-9_-]{2,16}):([A-Za-z0-9]{2,12})(?:\.{2,3}|…)([A-Za-z0-9]{2,12})$/i);
      if (cm) {
        chipHints.push({
          chain: cm[1].toLowerCase() === 'sol' ? 'solana' : cm[1].toLowerCase(),
          head: cm[2].toLowerCase(),
          tail: cm[3].toLowerCase()
        });
      }
    }

    // Detect action banner element (e.g. "转发分享 @congge918", "关注账号 @ChainChomp131", "回复评论 @xxx", or "引用")
    let action = '';
    let actionTargetHandle = '';
    let actionBannerEl = null;
    for (const el of card.querySelectorAll?.('div, span, p') || []) {
      if (el === card || inInnerQuote(el) || isTwitterNoiseElement(el)) continue;
      if (el.querySelector?.('[data-twitter-token-address-card="true"], .w-min, [aria-label="推特粉丝数"], img')) continue;
      const cleaned = cleanTextWithoutNoise(el, n => inInnerQuote(n) || isTwitterNoiseElement(n));
      if (!cleaned || cleaned.length > 42) continue;
      const bm = cleaned.match(ACTION_BANNER_RE);
      if (bm) {
        const normAct = normalizeDeBotTweetAction(bm[1]);
        if (normAct) {
          action = normAct;
          if (bm[2]) actionTargetHandle = '@' + bm[2].replace(/^@+/, '');
          actionBannerEl = el;
          break;
        }
      }
    }

    const inActionBanner = el => Boolean(actionBannerEl && (el === actionBannerEl || actionBannerEl.contains?.(el)));

    const ownLinks = sel => [...(card.querySelectorAll?.(sel) || [])].filter(
      el => !inInnerQuote(el)
        && !inActionBanner(el)
        && !isTwitterNoiseElement(el)
        && !el.closest?.('[aria-label*="监控"], [aria-label*="订阅"], [aria-label="备注"], [aria-label="查看原帖"], [aria-label*="打开"], [aria-label="推特粉丝数"]')
    );

    const anyXLinks = ownLinks('a[href*="x.com/"], a[href*="twitter.com/"]');
    const ariaHandleLink = ownLinks('a[aria-label]').find(
      a => /^(?:X\s*)?@/i.test(compact(a.getAttribute?.('aria-label') || ''))
    ) || null;
    const titledAuthorLink = anyXLinks.find(a => {
      if (!a.getAttribute?.('title')) return false;
      const href = a.getAttribute?.('href') || '';
      if (!/^https?:\/\/(?:x|twitter)\.com\//i.test(href) || /\/status\//i.test(href)) return false;
      if (a === ariaHandleLink) return false;
      const lt = compact(a.textContent || '');
      return !lt.startsWith('@');
    }) || null;
    const avatarProfileLink = anyXLinks.find(a => Boolean(a.querySelector?.('img')) && !/\/status\//i.test(a.getAttribute?.('href') || '')) || null;
    const profileLink = titledAuthorLink || ariaHandleLink || avatarProfileLink || anyXLinks.find(a => !/\/status\//i.test(a.getAttribute?.('href') || '')) || anyXLinks[0] || null;

    let handle = '';
    if (ariaHandleLink) {
      const ariaVal = compact(ariaHandleLink.getAttribute?.('aria-label') || '');
      const hm = ariaVal.match(/@+([A-Za-z0-9_]{1,20})\b/) || compact(ariaHandleLink.textContent).match(/@+([A-Za-z0-9_]{1,20})\b/);
      if (hm) handle = '@' + hm[1];
    }
    if (!handle && profileLink) {
      const hm = compact(profileLink.textContent).match(/@+([A-Za-z0-9_]{1,20})\b/);
      if (hm) handle = '@' + hm[1];
      else {
        const um = (profileLink.getAttribute?.('href') || '').match(/^https?:\/\/(?:x|twitter)\.com\/@?([A-Za-z0-9_]{1,20})/i);
        if (um && !/^(?:i|home|explore|search|intent|hashtag)$/i.test(um[1])) handle = '@' + um[1];
      }
    }

    // Prefer visible display name / remark inside titledAuthorLink over its raw handle `title` attribute!
    let author = '';
    if (titledAuthorLink) {
      const lt = cleanTextWithoutNoise(titledAuthorLink, n => inInnerQuote(n) || isTwitterNoiseElement(n));
      if (lt && !lt.startsWith('@')) author = lt;
      else {
        const tAttr = compact(titledAuthorLink.getAttribute?.('title') || '');
        if (tAttr && !/^x$/i.test(tAttr)) author = tAttr;
      }
    }
    if (!author && avatarProfileLink) {
      const altName = compact(avatarProfileLink.querySelector?.('img')?.getAttribute?.('alt') || '');
      if (altName && !/^(?:avatar|profile|tweet)/i.test(altName)) author = altName;
    }

    const wMinEl = [...(card.querySelectorAll?.('.w-min') || [])].find(el => !inInnerQuote(el) && !isTwitterNoiseElement(el)) || null;
    let ago = wMinEl ? cleanTextWithoutNoise(wMinEl, n => inInnerQuote(n) || isTwitterNoiseElement(n)) : '';
    const timestamp = compact(
      wMinEl?.getAttribute?.('aria-label')
      || wMinEl?.getAttribute?.('title')
      || wMinEl?.getAttribute?.('datetime')
      || wMinEl?.querySelector?.('[aria-label]')?.getAttribute?.('aria-label')
      || wMinEl?.querySelector?.('[title]')?.getAttribute?.('title')
      || card.querySelector?.('time')?.getAttribute?.('datetime')
      || ''
    );
    const statusLink = [...(card.querySelectorAll?.('a[href*="/status/"]') || [])].find(
      el => !inInnerQuote(el) && !isFastBuyNoiseNode(el)
    ) || null;

    // Identify header container so follow-target profile cards don't collide with header links
    let headerContainer = null;
    if (avatarProfileLink || titledAuthorLink || ariaHandleLink) {
      let cur = (titledAuthorLink || ariaHandleLink || avatarProfileLink)?.parentElement;
      while (cur && cur !== card) {
        if (avatarProfileLink && cur.contains?.(avatarProfileLink)) {
          headerContainer = cur;
          break;
        }
        if (wMinEl && cur.contains?.(wMinEl)) {
          headerContainer = cur;
          break;
        }
        cur = cur.parentElement;
      }
    }

    const isStandaloneTokenPill = el => {
      if (!el?.matches?.('a[href*="/token/"]')) return false;
      if (el.querySelector?.('[class*="_symbol_"], img')) return true;
      const parent = el.parentElement;
      if (!parent) return true;
      const hasSiblingInlineText = [...(parent.childNodes || [])].some(sib => (
        sib !== el && (
          (sib.nodeType === 3 && compact(sib.nodeValue).length > 0)
          || (sib.nodeType === 1 && sib.tagName === 'SPAN' && compact(sib.textContent).length > 0 && !isTwitterNoiseElement(sib))
        )
      ));
      return !hasSiblingInlineText;
    };

    const extractRichBlockText = (rootEl, extraSkipSet = null) => {
      if (!rootEl) return '';
      let out = '';
      const walk = node => {
        if (!node) return;
        if (node.nodeType === 3) {
          const v = String(node.nodeValue || '').replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, '');
          if (v) out += v;
          return;
        }
        if (node.nodeType !== 1) return;
        if (inInnerQuote(node) || inActionBanner(node) || isTwitterNoiseElement(node)) return;
        if (extraSkipSet?.has(node)) return;
        const tag = (node.tagName || '').toUpperCase();
        if (SKIP_TAGS.has(tag)) return;
        if (node.hidden === true || node.hasAttribute?.('hidden') || node.getAttribute?.('aria-hidden') === 'true') return;
        if (node.style?.display === 'none' || node.style?.visibility === 'hidden') return;
        if (isStandaloneTokenPill(node)) return;
        if (tag === 'BR') {
          if (out && !out.endsWith('\n')) out += '\n';
          return;
        }
        const isBlock = BLOCK_TAGS.has(tag) && node !== rootEl;
        if (isBlock && out && !/\n$/.test(out)) out += '\n';
        if (node.childNodes && node.childNodes.length) {
          for (const c of node.childNodes) walk(c);
        } else {
          const leaf = String(node.textContent || node.innerText || '').replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, '');
          if (leaf) out += leaf;
        }
        if (isBlock && out && !/\n$/.test(out)) out += '\n';
      };
      walk(rootEl);
      return out
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n[ \t]+/g, '\n')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    };

    const skipHeaderSet = new Set([
      headerContainer,
      wMinEl,
      ariaHandleLink,
      titledAuthorLink,
      avatarProfileLink,
      statusLink,
      actionBannerEl
    ].filter(Boolean));

    // Check for DeBot's explicit pre-wrap tweet text + secondary AI translation blocks
    const allPreWrap = [...(card.querySelectorAll?.('span[style*="pre-wrap"], div[style*="pre-wrap"], p[style*="pre-wrap"]') || [])]
      .filter(el => !inInnerQuote(el) && !inActionBanner(el) && !isTwitterNoiseElement(el) && !(headerContainer && headerContainer.contains?.(el)));
    const topPreWrap = allPreWrap.filter(el => !allPreWrap.some(other => other !== el && other.contains?.(el)));

    let body = '';
    let translation = '';
    if (topPreWrap.length > 0) {
      body = extractRichBlockText(topPreWrap[0], skipHeaderSet);
      if (topPreWrap.length > 1) {
        const candTrans = extractRichBlockText(topPreWrap[1], skipHeaderSet);
        if (candTrans && candTrans !== body) translation = candTrans.slice(0, 420);
      }
    }

    let quoted = null;
    if (!isNested) {
      const innerCard = [...(card.querySelectorAll?.('[data-twitter-token-address-card="true"]') || [])].find(
        el => el !== card && el.parentElement?.closest?.('[data-twitter-token-address-card="true"]') === card
      );
      if (innerCard) {
        const innerData = parseSingleTwitterCard(innerCard, chainHint, baseOrigin, true);
        if (innerData && (innerData.body || innerData.author || innerData.mediaUrl)) {
          quoted = {
            author: innerData.author,
            handle: innerData.handle,
            avatar: innerData.authorAvatar,
            ago: innerData.ago,
            timestamp: innerData.timestamp,
            text: innerData.body || '',
            body: innerData.body || '',
            translation: innerData.translation || '',
            mediaUrl: innerData.mediaUrl || '',
            tweetUrl: innerData.tweetUrl || '',
            _tokens: innerData.tokens || []
          };
        }
      } else if (action === '关注') {
        // DeBot "关注账号 @target" profile preview card -> format cleanly into quoted box
        const nonHeaderLinks = [...(card.querySelectorAll?.('a[href*="x.com/"], a[href*="twitter.com/"]') || [])].filter(
          a => !(headerContainer && headerContainer.contains?.(a)) && !inActionBanner(a) && !isTwitterNoiseElement(a)
        );
        const targetTitled = nonHeaderLinks.find(a => a.getAttribute?.('title') && !compact(a.textContent).startsWith('@')) || null;
        const targetAtLink = nonHeaderLinks.find(a => compact(a.textContent).startsWith('@')) || null;
        const tHandleRaw = actionTargetHandle
          || (targetAtLink ? compact(targetAtLink.textContent) : '')
          || (targetTitled?.getAttribute?.('href') || '').match(/x\.com\/@?([A-Za-z0-9_]{1,20})/i)?.[1]
          || '';
        const tHandle = tHandleRaw ? ('@' + tHandleRaw.replace(/^@+/, '')) : '';
        const tName = cleanTextWithoutNoise(targetTitled) || compact(targetTitled?.getAttribute?.('title') || '') || tHandle;
        const targetFollowerBox = [...(card.querySelectorAll?.('[aria-label="推特粉丝数"]') || [])]
          .find(el => !(headerContainer && headerContainer.contains?.(el)));
        const tFollowers = targetFollowerBox ? compact(targetFollowerBox.textContent || '').replace(/\s*(?:Followers|粉丝).*$/i, '') : '';

        // Extract bio while skipping target name/handle/stats rows
        const followSkip = new Set([...skipHeaderSet, targetTitled, targetAtLink, targetFollowerBox?.parentElement, targetFollowerBox].filter(Boolean));
        let bioLines = extractRichBlockText(card, followSkip)
          .split(/\n+/)
          .map(l => compact(l))
          .filter(l => l && l !== tName && l.replace(/^@+/, '@') !== tHandle && !NOISE_LINE_RE.test(l) && !/^\d[\d.,]*[KMB]?\s*(?:Followers|Following)$/i.test(l));
        const tBio = bioLines.join('\n').slice(0, 240);
        if (tName || tHandle || tBio) {
          quoted = {
            author: tFollowers ? `${tName} · ${tFollowers} 粉丝` : tName,
            handle: tHandle,
            avatar: '',
            ago: '',
            timestamp: '',
            text: tBio,
            body: tBio,
            translation: '',
            mediaUrl: '',
            tweetUrl: tHandle ? ('https://x.com/' + tHandle.slice(1)) : ''
          };
          body = '';
        }
      }
    }

    // Fallback rich text extraction when card does not use inline pre-wrap spans (e.g. unit tests / simplified DOM)
    if (!topPreWrap.length && !(action === '关注' && quoted)) {
      const rawRich = extractRichBlockText(card, skipHeaderSet);
      const rawLines = rawRich.split(/\n+/).map(l => compact(l)).filter(Boolean);

      if (!handle) {
        const hm = rawLines.join(' ').match(/@+([A-Za-z0-9_]{1,20})\b/);
        if (hm) handle = '@' + hm[1];
      }
      if (!author && handle) {
        for (const sp of card.querySelectorAll?.('span, strong, b') || []) {
          if (inInnerQuote(sp) || inActionBanner(sp) || isTwitterNoiseElement(sp) || sp.closest?.('a, button')) continue;
          const s = compact(sp.textContent);
          if (s && !s.startsWith('@') && !AGO_RE.test(s) && !RAW_ACTION_RE.test(s) && !NOISE_LINE_RE.test(s) && !/^\d+$/.test(s)) {
            author = s;
            break;
          }
        }
      }
      if (!ago) {
        ago = (rawLines.join(' · ').match(AGO_RE)?.[1] || '').trim();
      }
      if (!action) {
        for (const l of rawLines) {
          const normAct = normalizeDeBotTweetAction(l);
          if (normAct) { action = normAct; break; }
          const mAct = l.match(/(?:^|[\s·•])(发推|发布推文|回复|回复评论|转推|转发分享|引用|关注|关注账号|取关|修改简介|删推|置顶|Tweet|Reply|Repost|Retweet|Quote|Follow)(?=$|[\s·•])/i);
          if (mAct && l.length <= 40) { action = normalizeDeBotTweetAction(mAct[1]) || mAct[1]; break; }
        }
      }

      const cleanFallbackLines = [];
      for (const l of rawLines) {
        let s = l.replace(/(?:监控删推|订阅账号|我的订阅|已订阅|取消订阅|查看原帖|推特粉丝数)/g, '').trim();
        if (!s || s === author || s === handle || s === ago || s === timestamp) continue;
        if (RAW_ACTION_RE.test(s) || NOISE_LINE_RE.test(s) || ACTION_BANNER_RE.test(s)) continue;
        if (handle && s.includes(handle) && s.length <= ((author?.length || 0) + handle.length + (ago?.length || 0) + 18)) continue;
        if (cleanFallbackLines[cleanFallbackLines.length - 1] !== s) cleanFallbackLines.push(s);
      }
      body = cleanFallbackLines.join('\n');
    }

    if (!handle && !author) return null;
    if (!author) author = handle;
    if (!handle) handle = author.startsWith('@') ? author : '@' + author.replace(/\s+/g, '').slice(0, 15);
    body = body.slice(0, 480);

    let authorAvatar = '';
    for (const xImg of [avatarProfileLink, titledAuthorLink, ...anyXLinks].filter(Boolean).flatMap(a => [...(a.querySelectorAll?.('img') || [])])) {
      const info = resolveImgInfo(xImg, baseOrigin);
      if (info && !/\/emoji\//i.test(info.rawTarget)) {
        authorAvatar = info.src;
        break;
      }
    }

    const isVerifiedBadgeEl = el => {
      if (!el || el.nodeType !== 1) return false;
      const aria = compact(el.getAttribute?.('aria-label') || el.getAttribute?.('title') || '');
      const testId = String(el.getAttribute?.('data-testid') || '').toLowerCase();
      if (testId.includes('verified') || /verified|蓝v|认证/i.test(aria)) return true;
      const cls = String(el.className || '').toLowerCase();
      return cls.includes('verified');
    };
    const verified = Boolean(
      (headerContainer && [...(headerContainer.querySelectorAll?.('[aria-label], [title], [data-testid], svg') || [])].some(isVerifiedBadgeEl))
      || [...(card.querySelectorAll?.('[data-testid*="verified"], [aria-label*="Verified"], [aria-label*="蓝V"]') || [])].some(el => !inInnerQuote(el))
    );

    const images = [];
    const seenImages = new Set();
    const pushCardImg = src => {
      if (src && !seenImages.has(src)) {
        seenImages.add(src);
        images.push(src);
      }
    };
    let mediaUrl = '';
    if (action !== '关注') {
      for (const img of card.querySelectorAll?.('img') || []) {
        if (inInnerQuote(img) || inActionBanner(img) || isTwitterNoiseElement(img) || img.closest?.('a[href*="/token/"]')) continue;
        if (headerContainer && headerContainer.contains?.(img)) continue;
        const info = resolveImgInfo(img, baseOrigin);
        if (!info || /\/emoji\//i.test(info.rawTarget)) continue;
        if (/\/(?:chain|chains|network)s?\b|icon[-_](?:sol|solana|bsc|eth|base|arb)/i.test(info.rawTarget)) continue;
        if (!authorAvatar && /profile_images/i.test(info.rawTarget)) {
          authorAvatar = info.src;
          continue;
        }
        if (!authorAvatar) {
          const w0 = img.naturalWidth || img.width || parseFloat(img.getAttribute?.('width') || '0');
          if (w0 > 0 && w0 <= 48) {
            authorAvatar = info.src;
            continue;
          }
        }
        if (info.src !== authorAvatar && !/profile_images|profile_banners/i.test(info.rawTarget)) {
          const w = img.naturalWidth || img.width || parseFloat(img.getAttribute?.('width') || '0');
          if (w === 0 || w >= 48 || /\/media\/|tweet_video_thumb|ext_tw_video_thumb/i.test(info.rawTarget)) {
            pushCardImg(info.src);
            if (!mediaUrl) mediaUrl = info.src;
          }
        }
      }
    }

    let video = null;
    if (action !== '关注') {
      for (const vEl of card.querySelectorAll?.('video') || []) {
        if (inInnerQuote(vEl) || inActionBanner(vEl) || isTwitterNoiseElement(vEl)) continue;
        const rawSrc = vEl.getAttribute?.('src') || vEl.querySelector?.('source')?.getAttribute?.('src') || '';
        const rawPoster = vEl.getAttribute?.('poster') || '';
        const vSrc = sanitizeRichUrl(rawSrc, baseOrigin, false);
        const vPoster = sanitizeRichUrl(rawPoster, baseOrigin, true);
        if (vSrc || vPoster) {
          video = { url: vSrc, poster: vPoster };
          if (!mediaUrl && vPoster) mediaUrl = vPoster;
          break;
        }
      }
    }

    let linkCard = null;
    if (action !== '关注') {
      for (const a of card.querySelectorAll?.('a[href]') || []) {
        if (inInnerQuote(a) || inActionBanner(a) || isTwitterNoiseElement(a) || isFastBuyNoiseNode(a)) continue;
        if (headerContainer && headerContainer.contains?.(a)) continue;
        const rawHref = String(a.getAttribute?.('href') || '').trim();
        if (!/^https?:\/\//i.test(rawHref)) continue;
        if (/^https?:\/\/(?:www\.)?(?:x\.com|twitter\.com|debot\.ai|t\.co)\//i.test(rawHref)) {
          const hasCardLook = Boolean(a.querySelector?.('img') && compact(a.textContent).length >= 8 && !/\/status\//i.test(rawHref));
          if (!hasCardLook) continue;
        }
        const safeUrl = sanitizeRichUrl(rawHref, baseOrigin, false);
        if (!safeUrl) continue;
        let domain = '';
        try { domain = new URL(safeUrl).hostname.replace(/^www\./i, ''); } catch {}
        const aImg = a.querySelector?.('img');
        const imgInfo = aImg ? resolveImgInfo(aImg, baseOrigin) : null;
        const lines = extractRichBlockText(a).split(/\n+/).map(l => compact(l)).filter(Boolean);
        const title = lines.find(l => l !== domain && !/^https?:\/\//i.test(l)) || domain || safeUrl;
        const description = lines.filter(l => l !== title && l !== domain).join(' ').slice(0, 200);
        if (aImg || lines.length >= 2 || a.closest?.('[data-testid*="card"], [class*="card"], [class*="Card"], [class*="link"], [class*="Link"]')) {
          linkCard = {
            url: safeUrl,
            displayUrl: domain || safeUrl,
            title: title.slice(0, 160),
            description,
            image: imgInfo?.src || '',
            domain
          };
          break;
        }
      }
    }

    const curPath = (typeof location !== 'undefined' && location.pathname) ? location.pathname : '';
    const acctPrefix = String(curPath).match(/\/token\/[^/]+\/(\d+_)/i)?.[1] || '';
    const isNonEvmChain = ch => /^(?:solana|sol|tron|trx|sui|ton)$/i.test(String(ch || ''));
    const resolveChainForCa = (ca, isEvm) => {
      const low = ca.toLowerCase();
      const chipHit = chipHints.find(h => low.startsWith(h.head) && low.endsWith(h.tail));
      if (chipHit?.chain) return chipHit.chain;
      if (isEvm) return (chainHint && !isNonEvmChain(chainHint)) ? chainHint : 'bsc';
      return 'solana';
    };

    // Extract single cashtag (e.g. $BILL) from body to enrich raw CA-only token pills
    const cashtags = [...new Set([...(body.matchAll(/\$([A-Za-z][A-Za-z0-9_]{1,11})\b/g) || [])].map(m => '$' + m[1].toUpperCase()))];
    const singleCashtag = cashtags.length === 1 ? cashtags[0] : '';

    const tokens = [];
    const seenTok = new Set();
    for (const a of card.querySelectorAll?.('a[href*="/token/"]') || []) {
      if (inInnerQuote(a) || isFastBuyNoiseNode(a)) continue;
      const href = a.getAttribute?.('href') || '';
      const parsed = parseTokenHref(href, chainHint);
      if (!parsed.key || seenTok.has(parsed.key)) continue;
      seenTok.add(parsed.key);
      const symEl = a.querySelector?.('[class*="_symbol_"]');
      let sym = compact(cleanTextWithoutNoise(symEl)) || extractTokenSymbol(a, '', href);
      const shortFallback = parsed.addr ? shortAddr(parsed.addr) : '';
      if (singleCashtag && sym && sym === shortFallback) {
        sym = `${singleCashtag} · ${shortFallback}`;
      }
      tokens.push({ symbol: sym, href, avatar: pickAvatarUrl(a, true) });
      if (tokens.length >= 4) break;
    }

    const caTextSource = [body, translation].filter(Boolean).join(' ');
    if (tokens.length < 4 && caTextSource) {
      for (const ca of caTextSource.match(/\b0x[a-fA-F0-9]{40}\b/g) || []) {
        const ch = resolveChainForCa(ca, true);
        const k = ch + ':' + ca.toLowerCase();
        if (seenTok.has(k) || [...seenTok].some(sk => sk.endsWith(':' + ca.toLowerCase()))) continue;
        seenTok.add(k);
        const fullId = acctPrefix ? (acctPrefix + ca) : ca;
        const sym = singleCashtag && tokens.length === 0 ? `${singleCashtag} · ${shortAddr(ca)}` : shortAddr(ca);
        tokens.push({ symbol: sym, href: '/token/' + ch + '/' + fullId, avatar: '' });
        if (tokens.length >= 4) break;
      }
    }
    if (tokens.length < 4 && caTextSource) {
      for (const m of caTextSource.matchAll(/\b([1-9A-HJ-NP-Za-km-z]{32,44})\b/g)) {
        const ca = m[1];
        const prefix = caTextSource.slice(Math.max(0, m.index - 12), m.index);
        if (/\/(?:status|token|address)\/$/i.test(prefix)) continue;
        const ch = resolveChainForCa(ca, false);
        const k = ch + ':' + ca;
        if (seenTok.has(k) || [...seenTok].some(sk => sk.endsWith(':' + ca))) continue;
        seenTok.add(k);
        const fullId = acctPrefix ? (acctPrefix + ca) : ca;
        const sym = singleCashtag && tokens.length === 0 ? `${singleCashtag} · ${shortAddr(ca)}` : shortAddr(ca);
        tokens.push({ symbol: sym, href: '/token/' + ch + '/' + fullId, avatar: '' });
        if (tokens.length >= 4) break;
      }
    }

    if (quoted?._tokens?.length) {
      for (const qtTok of quoted._tokens) {
        const parsed = parseTokenHref(qtTok.href, chainHint);
        if (parsed.key && !seenTok.has(parsed.key) && tokens.length < 4) {
          seenTok.add(parsed.key);
          tokens.push(qtTok);
        }
      }
      delete quoted._tokens;
    } else if (quoted) {
      delete quoted._tokens;
    }

    const tweetUrl = statusLink?.getAttribute?.('href')
      || profileLink?.getAttribute?.('href')
      || ('https://x.com/' + handle.replace(/^@+/, ''));

    if (!action && !isNested && /\/status\//i.test(tweetUrl)) {
      action = quoted ? '引用' : '发推';
    }

    const innerQuoteNode = !isNested
      ? ([...(card.querySelectorAll?.('[data-twitter-token-address-card="true"]') || [])].find(
        el => el !== card && el.parentElement?.closest?.('[data-twitter-token-address-card="true"]') === card
      ) || null)
      : null;
    const nativeSkipSet = new Set([
      ...skipHeaderSet,
      innerQuoteNode
    ].filter(Boolean));
    const nativeCardHtml = !isNested
      ? captureSanitizedNativeTwitterCardHtml(card, baseOrigin, nativeSkipSet)
      : '';

    return {
      kind: 'twitter',
      author,
      handle,
      authorAvatar,
      verified,
      ago,
      timestamp,
      action,
      body,
      translation,
      quote: quoted,
      quoted,
      mediaUrl,
      ...(images.length ? { images: images.slice(0, 6) } : {}),
      ...(video ? { video } : {}),
      ...(linkCard ? { linkCard } : {}),
      ...(nativeCardHtml ? { nativeCardHtml } : {}),
      tokens,
      tweetUrl,
      href: tokens[0]?.href || ''
    };
  }

  function readDeBotTwitter(doc, chainHint = 'solana') {
    if (!doc?.querySelectorAll) return [];
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';

    const addrCards = [...(doc.querySelectorAll?.('[data-twitter-token-address-card="true"]') || [])]
      .filter(el => !isExcludedChromeEl(el) && isNodeVisible(el));
    if (addrCards.length > 0) {
      const topLevelCards = addrCards.filter(el => !el.parentElement?.closest?.('[data-twitter-token-address-card="true"]'));
      return topLevelCards
        .slice(0, 300)
        .map(card => parseSingleTwitterCard(card, chainHint, baseOrigin, false))
        .filter(Boolean);
    }

    const cards = [];
    const seen = new Set();
    for (const el of doc.querySelectorAll?.('article, [role="article"], [data-index], [class*="tweet"], [class*="Tweet"], [class*="card"], [class*="Card"], [class*="item"], [class*="Item"]') || []) {
      if (seen.has(el) || isExcludedChromeEl(el) || !isNodeVisible(el)) continue;
      const text = txt(el);
      if (!/@[A-Za-z0-9_]{1,20}/.test(text) && !el.querySelector?.('a[href*="x.com/"], a[href*="twitter.com/"]')) continue;
      if (text.length < 10 || text.length > 2600) continue;
      seen.add(el);
      cards.push(el);
    }
    const dedupCards = cards.filter(el => !cards.some(other => other !== el && el.contains?.(other)));
    return dedupCards
      .slice(0, 300)
      .map(card => parseSingleTwitterCard(card, chainHint, baseOrigin, false))
      .filter(Boolean);
  }

  function hasDeBotAuthOrEmptyState(doc) {
    if (!doc) return { kind: '', msgZh: '', msgEn: '' };
    const path = String(doc.location?.pathname || '').toLowerCase();
    if (/^\/(?:login|signin|auth)\b/.test(path)) {
      return {
        kind: 'login',
        msgZh: '请先登录 DeBot 账号后查看此栏目（或点右上 ↗ 打开原页）',
        msgEn: 'Sign in to DeBot to view this feed (or click ↗ to open native page)'
      };
    }
    const root = doc.querySelector?.('main, .page-wrapper') || doc.body || doc;
    for (const el of root?.querySelectorAll?.('div, p, span, td, th, li, h1, h2, h3, button') || []) {
      if (isExcludedChromeEl(el) || !isNodeVisible(el)) continue;
      const t = compact(el.innerText || el.textContent);
      if (!t || t.length > 72) continue;
      if (/^(?:请先登录|登录后查看|立即登录|连接钱包|去登录|Sign\s*in|Log\s*in|Login|Connect\s*Wallet)/i.test(t)) {
        return {
          kind: 'login',
          msgZh: '需要登录 DeBot 账号以加载数据（点右上 ↗ 打开原页登录）',
          msgEn: 'DeBot login required to load this feed (click ↗ to sign in)'
        };
      }
      if (/^(?:暂无数据|暂无动态|暂无关注|暂无内容|暂无收藏|暂无自选|空空如也|No\s*data|No\s*records|Empty|Nothing\s*here)/i.test(t)) {
        return {
          kind: 'empty',
          msgZh: t,
          msgEn: t
        };
      }
    }
    return { kind: '', msgZh: '', msgEn: '' };
  }

  function getStreamItemKey(item) {
    if (!item || typeof item !== 'object') return '';
    if (item.kind === 'twitter') {
      const m = String(item.tweetUrl || '').match(/\/status\/(\d+)/i);
      if (m) return 'tw:status:' + m[1];
      if (item.docId) return 'tw:doc:' + String(item.docId);
      const q = item.quoted || item.quote || null;
      return 'tw:' + [
        String(item.handle || '').toLowerCase(),
        String(item.action || ''),
        String(item.timestamp || ''),
        String(item.body || '').slice(0, 80),
        String(q?.handle || '') + ':' + String(q?.text || q?.body || '').slice(0, 50)
      ].join('|');
    }
    if (item.kind === 'track') {
      const rawActor = String(item.walletAddress || extractWalletAddr(item.makerHref || '') || item.makerHref || item.maker || '').trim();
      const actor = /^0x/i.test(rawActor)
        ? rawActor.toLowerCase()
        : rawActor.replace(/(\/0x[^/?#]+)/ig, m => m.toLowerCase());
      if (item.txHash) {
        const rawTx = String(item.txHash).trim();
        const normTx = /^0x/i.test(rawTx) ? rawTx.toLowerCase() : rawTx;
        const tokKey = parseTokenHref(item.href || '', item.chain || '').key || String(item.href || '');
        return 'tr:tx:' + [
          normTx,
          actor,
          tokKey
        ].join('|');
      }
      return 'tr:' + [
        item.time || '',
        actor,
        item.dir || '',
        item.amount || '',
        item.symbol || '',
        item.href || ''
      ].join('|');
    }
    return 'tok:' + String(item.href || item.title || '');
  }

  function mergeStreamItems(prevItems, incomingItems, maxLen = 300, opts = {}) {
    const scopeChain = normalizeDebotChainKey(opts?.chain || '');
    const shouldFilterChain = Boolean(scopeChain && scopeChain !== 'all');
    const rawPrev = Array.isArray(prevItems) ? prevItems : [];
    const rawIncoming = Array.isArray(incomingItems) ? incomingItems : [];
    const prev = shouldFilterChain ? filterItemsByDebotChain(rawPrev, scopeChain) : rawPrev;
    const incoming = shouldFilterChain ? filterItemsByDebotChain(rawIncoming, scopeChain) : rawIncoming;
    const cap = maxLen == null ? 300 : Math.max(0, Number(maxLen) || 0);
    if (!cap) return { items: [], newKeys: [] };

    const items = [];
    const touchedTrackMetrics = [];
    const seen = new Set();

    if (opts && opts.appendOlder) {
      for (const it of prev) {
        if (!it) continue;
        const k = getStreamItemKey(it);
        if (k && seen.has(k)) continue;
        if (k) seen.add(k);
        items.push(it);
        if (items.length >= cap) break;
      }
      if (items.length < cap) {
        for (const it of incoming) {
          if (!it) continue;
          const k = getStreamItemKey(it);
          if (k && seen.has(k)) continue;
          if (k) seen.add(k);
          items.push(it);
          if (items.length >= cap) break;
        }
      }
      return { items, newKeys: [] };
    }

    const prevByKey = new Map();
    let prevMaxTs = 0;
    for (const it of prev) {
      const k = getStreamItemKey(it);
      if (k && !prevByKey.has(k)) prevByKey.set(k, it);
      const t = Number(it?.ts) || 0;
      if (t > prevMaxTs) prevMaxTs = t;
    }

    const reconcileTrackIncoming = (it, prevIt) => {
      if (!prevIt || it.kind !== 'track' || prevIt.kind !== 'track') return it;
      if (!it.wsProvisional) return it;
      if (!prevIt.wsProvisional) {
        return {
          ...it,
          ...prevIt,
          ...(it.side === prevIt.side && it.sideText && it.sideText !== '买入' && it.sideText !== '卖出' ? { sideText: it.sideText } : {}),
          ...(prevIt.pnl ? { pnl: prevIt.pnl, pnlDown: prevIt.pnlDown } : (it.pnl ? { pnl: it.pnl, pnlDown: it.pnlDown } : {}))
        };
      }
      const nextSym = (it.symbol && !isTruncatedAddr(it.symbol))
        ? it.symbol
        : ((prevIt.symbol && !isTruncatedAddr(prevIt.symbol)) ? prevIt.symbol : (it.symbol || prevIt.symbol || ''));
      return {
        ...prevIt,
        ...it,
        symbol: nextSym,
        tokenAvatar: it.tokenAvatar || prevIt.tokenAvatar || '',
        walletAvatar: it.walletAvatar || prevIt.walletAvatar || '',
        makerColor: it.makerColor || prevIt.makerColor || '',
        amount: (it.amount && it.amount !== '—') ? it.amount : (prevIt.amount || '—'),
        nativeAmount: it.nativeAmount ?? prevIt.nativeAmount ?? null,
        nativeUnit: it.nativeUnit || prevIt.nativeUnit || '',
        mc: (it.mc && it.mc !== '—') ? it.mc : (prevIt.mc || '—'),
        time: it.time || prevIt.time || '',
        ts: Number(it.ts) || Number(prevIt.ts) || 0,
        ago: it.ago || prevIt.ago || '',
        pnl: it.pnl || prevIt.pnl || '',
        pnlDown: it.pnl ? Boolean(it.pnlDown) : Boolean(prevIt.pnlDown)
      };
    };

    const newKeys = [];
    const mergedPool = [];
    let incomingMinTs = Infinity;

    for (const rawIt of incoming) {
      if (!rawIt) continue;
      const k = getStreamItemKey(rawIt);
      if (k && seen.has(k)) continue;
      if (k) seen.add(k);
      const prevIt = k ? prevByKey.get(k) : null;
      const it = prevIt ? reconcileTrackIncoming(rawIt, prevIt) : rawIt;
      mergedPool.push({ it, idx: mergedPool.length, ts: Number(it.ts) || 0 });
      const t = Number(it.ts) || 0;
      if (t > 0 && t < incomingMinTs) incomingMinTs = t;
      if (prev.length > 0 && k && !prevByKey.has(k)) newKeys.push(k);
    }

    for (const it of prev) {
      if (!it) continue;
      const k = getStreamItemKey(it);
      if (k && seen.has(k)) continue;
      if (k) seen.add(k);
      mergedPool.push({ it, idx: mergedPool.length, ts: Number(it.ts) || 0 });
    }

    if (prevMaxTs > 0 && incomingMinTs < prevMaxTs && mergedPool.every(e => e.ts > 0)) {
      mergedPool.sort((a, b) => (b.ts - a.ts) || (a.idx - b.idx));
    }

    for (let i = 0; i < mergedPool.length && items.length < cap; i++) {
      items.push(mergedPool[i].it);
    }
    return { items, newKeys };
  }

  function appendUniqueTokenItems(prevItems, incomingItems, maxCap = 240) {
    const prev = Array.isArray(prevItems) ? prevItems : [];
    const incoming = Array.isArray(incomingItems) ? incomingItems : [];
    const cap = Math.max(0, Number(maxCap) || 240);
    const items = [];
    const touchedTrackMetrics = [];
    const seen = new Set();
    const keyForTok = it => {
      if (!it || typeof it !== 'object') return '';
      const parsed = parseTokenHref(it.href || '', it.chain || '');
      if (parsed.key) return parsed.key;
      const ch = normalizeDebotChainKey(it.chain || '') || '';
      const addr = String(it.address || '').trim().replace(/^\d+_/, '');
      if (addr) return ch + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
      return String(it.title || '').toLowerCase();
    };
    for (const it of prev) {
      if (!it) continue;
      const k = keyForTok(it);
      if (k && seen.has(k)) continue;
      if (k) seen.add(k);
      items.push(it);
      if (items.length >= cap) break;
    }
    let appendedCount = 0;
    if (items.length < cap) {
      for (const it of incoming) {
        if (!it) continue;
        const k = keyForTok(it);
        if (k && seen.has(k)) continue;
        if (k) seen.add(k);
        items.push(it);
        appendedCount++;
        if (items.length >= cap) break;
      }
    }
    return { items, appendedCount };
  }

  function findFeederScroller(doc) {
    if (!doc) return null;
    const virt = [...(doc.querySelectorAll?.('[data-testid="virtuoso-scroller"]') || [])]
      .filter(el => !isExcludedChromeEl(el) && isNodeVisible(el));
    if (virt.length) {
      virt.sort((a, b) => ((Number(b.scrollHeight) || 0) - (Number(a.scrollHeight) || 0)));
      return virt[0];
    }
    let best = null;
    let bestScore = 0;
    const candidates = [
      ...(doc.querySelectorAll?.('[role="grid"], [role="list"], main, .page-wrapper, section, div, ul, tbody') || []),
      doc.scrollingElement,
      doc.documentElement,
      doc.body
    ];
    const seen = new Set();
    for (const el of candidates) {
      if (!el || seen.has(el)) continue;
      seen.add(el);
      const isDocRoot = el === doc.scrollingElement || el === doc.documentElement || el === doc.body;
      if (!isDocRoot && (isExcludedChromeEl(el) || !isNodeVisible(el))) continue;
      const sh = Number(el.scrollHeight) || 0;
      const ch = Number(el.clientHeight) || 0;
      const overflow = sh - ch;
      if (overflow <= 20) continue;
      let styleScrollable = isDocRoot;
      if (!styleScrollable) {
        const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
        let oy = el.style?.overflowY || el.style?.overflow || '';
        if (!oy && typeof win?.getComputedStyle === 'function') {
          try { oy = win.getComputedStyle(el)?.overflowY || ''; } catch {}
        }
        styleScrollable = !oy || /(?:auto|scroll|overlay)/i.test(oy);
      }
      if (!styleScrollable) continue;
      const score = sh + (isDocRoot ? 0 : 500);
      if (score > bestScore) {
        best = el;
        bestScore = score;
      }
    }
    return best;
  }

  const FEEDS = {
    monitor: {
      key: 'monitor', zh: '监控', en: 'Monitor', titleZh: '监控', titleEn: 'Monitor',
      path: '/popout/signal', fallbackPath: '/track',
      buildUrl: chain => (chain && chain !== 'all' ? '/popout/signal?chain=' + encodeURIComponent(chain) : '/popout/signal'),
      read: readDeBotMonitor
    },
    track: {
      key: 'track', zh: '追踪', en: 'Track', titleZh: '追踪', titleEn: 'Track',
      path: '/popout/track', fallbackPath: '/track',
      buildUrl: chain => (chain && chain !== 'all' ? '/popout/track?chain=' + encodeURIComponent(chain) + '&trackPanel=track' : '/popout/track?trackPanel=track'),
      read: readDeBotTrack
    },
    fav: {
      key: 'fav', zh: '自选', en: 'Watch', titleZh: '自选', titleEn: 'Watch',
      path: '/favorite', fallbackPath: '',
      buildUrl: chain => (chain && chain !== 'all' ? '/favorite?chain=' + encodeURIComponent(chain) : '/favorite'),
      read: readDeBotFav
    },
    twitter: {
      key: 'twitter', zh: '推特', en: 'X Feed', titleZh: '推特', titleEn: 'X Feed',
      path: '/popout/xTracker', fallbackPath: '',
      buildUrl: () => '/popout/xTracker',
      read: readDeBotTwitter
    },
    trending: {
      key: 'trending', zh: '热门', en: 'Hot', titleZh: '热门', titleEn: 'Hot',
      path: '/hot', fallbackPath: '',
      buildUrl: chain => (chain && chain !== 'all' ? '/hot?chain=' + encodeURIComponent(chain) : '/hot'),
      read: readDeBotTrending
    },
    recent: {
      key: 'recent', zh: '最近', en: 'Recent', titleZh: '最近浏览', titleEn: 'Recent History',
      path: '', fallbackPath: '',
      buildUrl: () => '/', localOnly: true, read: readDeBotRecent
    }
  };
  const FEED_ORDER = ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'];
  const API_FEED_SET = new Set(['trending', 'monitor', 'fav', 'track', 'twitter']);

  function isChainDependentFeed(fk) {
    const s = String(fk || '');
    const base = (s === 'twitter' || s.startsWith('twitter_') || s.startsWith('twitter:')) ? 'twitter' : s;
    return base !== 'twitter';
  }

  function filterItemsByDebotChain(items, chainHint = '') {
    const list = Array.isArray(items) ? items : [];
    const target = canonicalDebotChain(chainHint);
    if (!target || target === 'all' || !list.length) return list;
    return list.filter(it => {
      if (!it || typeof it !== 'object') return false;
      const explicit = it.chain || parseTokenHref(it.href || '', '').chain;
      const canon = canonicalDebotChain(explicit);
      return Boolean(canon) && canon === target;
    });
  }

  function sanitizeCachedFeedItems(cacheKey, list) {
    if (!Array.isArray(list) || !list.length) return list;
    const rawKey = String(cacheKey || '');
    const colonIdx = rawKey.indexOf(':');
    const ch = colonIdx > 0 ? rawKey.slice(0, colonIdx) : '';
    const fk = colonIdx > 0 ? rawKey.slice(colonIdx + 1) : rawKey;
    let out = list;
    if (isChainDependentFeed(fk)) {
      const target = normalizeDebotChainKey(ch || 'all') || 'all';
      if (target !== 'all') {
        out = filterItemsByDebotChain(out, target);
        if (!out.length) return out;
      }
    }
    if (fk === 'track' || String(fk || '').split('_')[0] === 'track') {
      out = out.filter(item => {
        if (!item || typeof item !== 'object') return false;
        if (item.wsProvisional) return false;
        const textSide = resolveTrackActionKey(item.sideText || item.action || '');
        const storedSide = normalizeTrackSide(item.dir || item.side || '');
        if (textSide && storedSide && textSide !== storedSide && !(textSide.startsWith('transfer') && storedSide === 'transfer')) return false;
        if (item.ts || item.txHash || item.time) return true;
        if (item.mc === '—' && item.walletAddress && (item.maker === shortAddr(item.walletAddress) || isTruncatedAddr(item.maker))) return false;
        return true;
      });
      if (!out.length) return out;
    }
    if (fk !== 'monitor') return out;
    const remarks = readDeBotWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
    return out.map(item => {
      if (!item || typeof item !== 'object' || !Array.isArray(item.wallets) || !item.wallets.length) return item;
      const kept = item.wallets.filter(w => {
        if (!w || typeof w !== 'object') return false;
        const wAddr = String(w.address || extractWalletAddr(w.href || '') || '').trim();
        const hit = resolveDeBotWalletRemark(w.href || wAddr || w.remark, remarks);
        if (hit && !isGenericSmartWalletAlias(hit.remark)) return true;
        if (!wAddr) return false;
        return !isGenericSmartWalletAlias(w.remark);
      });
      if (kept.length === item.wallets.length) return item;
      if (!kept.length) {
        const { wallets, ...rest } = item;
        return rest;
      }
      return { ...item, wallets: kept };
    });
  }

  const CACHE_KEY = 'xxdb_sb_cache_v2';
  const WARM_CACHE_KEY = 'xxdb_warm_v2';
  const LEGACY_CACHE_KEYS = ['xxdb_sb_cache_v1', 'xxdb_warm_v1'];
  const WARM_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
  const memCache = new Map();
  const warmCacheTs = new Map();
  try {
    if (typeof localStorage !== 'undefined') {
      for (const oldKey of LEGACY_CACHE_KEYS) localStorage.removeItem?.(oldKey);
    }
  } catch {}
  try {
    if (typeof sessionStorage !== 'undefined') {
      for (const oldKey of LEGACY_CACHE_KEYS) sessionStorage.removeItem?.(oldKey);
    }
  } catch {}
  try {
    const warmSaved = typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem(WARM_CACHE_KEY) || '{}') : {};
    const now = Date.now();
    for (const [k, entry] of Object.entries(warmSaved || {})) {
      if (entry && typeof entry === 'object' && Array.isArray(entry.items) && entry.items.length) {
        const ts = Number(entry.ts) || 0;
        if (!ts || now - ts < WARM_CACHE_TTL_MS) {
          const cleanItems = sanitizeCachedFeedItems(k, entry.items);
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
    for (const [k, v] of Object.entries(saved)) {
      if (Array.isArray(v)) {
        const cleanItems = sanitizeCachedFeedItems(k, v);
        if (cleanItems.length) memCache.set(k, cleanItems);
      }
    }
  } catch {}

  const cacheId = (chain, fk) => (chain || 'all') + ':' + fk;
  const cacheCapForFeed = fk => {
    const base = feedBaseKey(fk);
    if (base === 'twitter' || base === 'track') return 300;
    if (base === 'monitor' || base === 'fav' || base === 'trending') return 240;
    return 60;
  };
  const getCache = (chain, fk) => {
    const altFk = String(fk || '').replace('_', ':');
    if (!isChainDependentFeed(fk)) {
      const globalHit = memCache.get('all:' + fk)
        || memCache.get('all:' + altFk)
        || memCache.get(cacheId(chain, fk))
        || memCache.get(cacheId(chain, altFk));
      if (globalHit) return globalHit;
      for (const [k, v] of memCache.entries()) {
        if ((k.endsWith(':' + fk) || k.endsWith(':' + altFk)) && Array.isArray(v) && v.length) return v;
      }
      return null;
    }
    const norm = normalizeDebotChainKey(chain);
    const canon = canonicalDebotChain(chain);
    const raw = memCache.get(cacheId(chain, fk))
      || memCache.get(cacheId(chain, altFk))
      || (norm && norm !== chain ? (memCache.get(cacheId(norm, fk)) || memCache.get(cacheId(norm, altFk))) : null)
      || (canon && canon !== chain ? (memCache.get(cacheId(canon, fk)) || memCache.get(cacheId(canon, altFk))) : null)
      || (!chain ? (memCache.get('all:' + fk) || memCache.get('all:' + altFk)) : null)
      || null;
    if (!Array.isArray(raw) || !raw.length) return null;
    const targetChain = normalizeDebotChainKey(chain || 'all') || 'all';
    if (targetChain !== 'all') {
      const filtered = filterItemsByDebotChain(raw, targetChain);
      return filtered.length ? filtered : null;
    }
    return raw;
  };
  const getCacheFreshTs = (chain, fk) => {
    const altFk = String(fk || '').replace('_', ':');
    if (!isChainDependentFeed(fk)) {
      const direct = warmCacheTs.get('all:' + fk)
        || warmCacheTs.get('all:' + altFk)
        || warmCacheTs.get(cacheId(chain, fk))
        || warmCacheTs.get(cacheId(chain, altFk));
      if (direct) return direct;
      for (const [k, ts] of warmCacheTs.entries()) {
        if ((k.endsWith(':' + fk) || k.endsWith(':' + altFk)) && ts > 0) return ts;
      }
      return 0;
    }
    const norm = normalizeDebotChainKey(chain);
    const canon = canonicalDebotChain(chain);
    return warmCacheTs.get(cacheId(chain, fk))
      || warmCacheTs.get(cacheId(chain, altFk))
      || (norm && norm !== chain ? (warmCacheTs.get(cacheId(norm, fk)) || warmCacheTs.get(cacheId(norm, altFk))) : 0)
      || (canon && canon !== chain ? (warmCacheTs.get(cacheId(canon, fk)) || warmCacheTs.get(cacheId(canon, altFk))) : 0)
      || 0;
  };
  let persistTimer = 0;
  let lastPersistAt = 0;
  let cacheDirty = false;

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
            compactOut[k] = {
              ts: warmCacheTs.get(k) || now,
              items: v.slice(0, 48).map(it => (it && typeof it === 'object' && it.nativeCardHtml ? (({ nativeCardHtml: _omit, ...rest }) => rest)(it) : it))
            };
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
    const targetChain = isChainDep ? (normalizeDebotChainKey(chain || 'all') || 'all') : 'all';
    const scopedItems = (isChainDep && targetChain !== 'all')
      ? filterItemsByDebotChain(items, targetChain)
      : items;
    if (!scopedItems.length) return;
    const sliced = scopedItems.slice(0, cacheCapForFeed(fk));
    const now = Date.now();
    if (!isChainDep) {
      const altFk = String(fk || '').replace('_', ':');
      for (const k of [...memCache.keys()]) {
        if (k.endsWith(':' + fk) || k.endsWith(':' + altFk)) {
          memCache.set(k, sliced);
          warmCacheTs.set(k, now);
        }
      }
      memCache.set('all:' + fk, sliced);
      warmCacheTs.set('all:' + fk, now);
      if (chain) {
        memCache.set(cacheId(chain, fk), sliced);
        warmCacheTs.set(cacheId(chain, fk), now);
      }
    } else {
      const cid = cacheId(targetChain, fk);
      memCache.set(cid, sliced);
      warmCacheTs.set(cid, now);
    }
    persistMemCache(opts?.immediate !== false);
  }
  function clearCache(chain, fk) {
    if (!isChainDependentFeed(fk)) {
      const altFk = String(fk || '').replace('_', ':');
      for (const k of [...memCache.keys()]) {
        if (k.endsWith(':' + fk) || k.endsWith(':' + altFk)) {
          memCache.delete(k);
          warmCacheTs.delete(k);
        }
      }
      memCache.delete('all:' + fk);
      warmCacheTs.delete('all:' + fk);
    }
    const cid = cacheId(chain, fk);
    memCache.delete(cid);
    warmCacheTs.delete(cid);
    persistMemCache();
  }

  // Direct JSON API Fast-Path (6s timeout, credentials: 'include', single-flight dedupe)
  const API_TIMEOUT_MS = 6000;
  const REMARKS_API_TTL_MS = 20000;
  const FAV_GROUPS_TTL_MS = 60000;
  const WALLET_GROUPS_TTL_MS = 60000;
  const TWITTER_SUBS_TTL_MS = 60000;
  const API_FALLBACK_COOLDOWN_MS = 20000;
  const OWN_WALLETS_TTL_MS = 60000;
  const OWN_WALLETS_EMPTY_TTL_MS = 120000;
  const OWN_WALLETS_COOLDOWN_MS = 60000;
  const OWN_WALLETS_PACING_MS = 120;
  const MAX_OWN_WALLETS_CONCURRENCY = 2;
  const FAV_GROUPS_LS_KEY = 'xxdb_fav_groups_v1';
  const WALLET_GROUPS_LS_KEY = 'xxdb_wallet_groups_v1';
  const TW_SUBS_LS_KEY = 'xxdb_tw_subs_v1';
  const TWITTER_TIMELINE_TYPES = 'tweet|retweet|quote|reName|reImage|reDescription|delTweet|follow|unfollow|reply';
  const apiInFlight = new Map();
  const apiLastFetchedAt = new Map();
  const apiFallbackScopes = new Map();
  let apiReqSeq = 0;
  const apiLatestCompletedSeq = new Map();

  function isApiFallbackActive(scopeKey) {
    const failedAt = apiFallbackScopes.get(scopeKey) || 0;
    if (!failedAt) return false;
    if (Date.now() - failedAt >= API_FALLBACK_COOLDOWN_MS) {
      apiFallbackScopes.delete(scopeKey);
      return false;
    }
    return true;
  }

  function markApiFallback(scopeKey) {
    if (scopeKey) apiFallbackScopes.set(scopeKey, Date.now());
  }

  function clearApiFallback(scopeKey) {
    if (scopeKey) apiFallbackScopes.delete(scopeKey);
  }

  let remarkApiMap = new Map();
  let remarkApiCacheTs = 0;
  let remarkApiInFlight = null;
  let favGroupsCache = null;
  let favGroupsCacheTs = 0;
  let favGroupsInFlight = null;
  let walletGroupsCache = null;
  let walletGroupsCacheTs = 0;
  let walletGroupsInFlight = null;
  let twitterSubsCache = null;
  let twitterSubsCacheTs = 0;
  let twitterSubsInFlight = null;
  const ownTokenWalletsCache = new Map();
  const ownTokenWalletsInFlight = new Map();
  const monitorHeatmapCache = new Map();
  const trackWalletCountCache = new Map();
  const TRACK_WALLET_COUNT_TTL_MS = 60000;
  let ownWalletSlotActive = 0;
  const ownWalletSlotQueue = [];
  let monitorOwnWalletsCooldownUntil = 0;

  function isMonitorOwnWalletsCoolingDown(opts = {}) {
    if (opts?.ignoreCooldown || opts?.force) return false;
    return Date.now() < monitorOwnWalletsCooldownUntil;
  }

  function sleepPacing(ms) {
    if (!(ms > 0) || typeof setTimeout !== 'function') return Promise.resolve();
    return new Promise(resolve => { setTimeout(resolve, ms); });
  }

  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      const now = Date.now();
      const rawFavG = localStorage.getItem(FAV_GROUPS_LS_KEY);
      if (rawFavG) {
        const parsed = JSON.parse(rawFavG);
        if (Array.isArray(parsed?.groups) && parsed.groups.length && now - (Number(parsed.ts) || 0) < FAV_GROUPS_TTL_MS) {
          favGroupsCache = parsed.groups;
          favGroupsCacheTs = Number(parsed.ts) || now;
        }
      }
      const rawWalG = localStorage.getItem(WALLET_GROUPS_LS_KEY);
      if (rawWalG) {
        const parsed = JSON.parse(rawWalG);
        if (Array.isArray(parsed?.groups) && parsed.groups.length && now - (Number(parsed.ts) || 0) < WALLET_GROUPS_TTL_MS) {
          walletGroupsCache = parsed.groups;
          walletGroupsCacheTs = Number(parsed.ts) || now;
        }
      }
      const rawTwS = localStorage.getItem(TW_SUBS_LS_KEY);
      if (rawTwS) {
        const parsed = JSON.parse(rawTwS);
        if (Array.isArray(parsed?.ids) && now - (Number(parsed.ts) || 0) < TWITTER_SUBS_TTL_MS) {
          twitterSubsCache = parsed.ids;
          twitterSubsCacheTs = Number(parsed.ts) || now;
        }
      }
    }
  } catch {}

  function withOwnWalletConcurrencySlot(fn) {
    return new Promise((resolve, reject) => {
      const run = () => {
        ownWalletSlotActive++;
        Promise.resolve().then(fn).then(resolve, reject).finally(() => {
          ownWalletSlotActive--;
          const next = ownWalletSlotQueue.shift();
          if (next) next();
        });
      };
      if (ownWalletSlotActive < MAX_OWN_WALLETS_CONCURRENCY) run();
      else ownWalletSlotQueue.push(run);
    });
  }

  function hasFetchImpl(opts = {}) {
    const fn = opts?.fetchImpl || (typeof fetch === 'function' ? fetch : null);
    return typeof fn === 'function';
  }

  async function fetchJsonWithTimeout(url, opts = {}) {
    const fetchFn = opts?.fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (typeof fetchFn !== 'function') return { ok: false, status: 0, reason: 'no_fetch', json: null };
    const timeoutMs = Number(opts?.timeoutMs) > 0 ? Number(opts.timeoutMs) : API_TIMEOUT_MS;
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    let timer = 0;
    try {
      const method = opts?.method ? String(opts.method).toUpperCase() : 'GET';
      const headers = { accept: 'application/json' };
      const fetchOpts = {
        method,
        credentials: 'include',
        headers,
        ...(ctrl ? { signal: ctrl.signal } : {})
      };
      if (opts?.body !== undefined) {
        headers['content-type'] = 'application/json';
        fetchOpts.body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
      }
      const reqPromise = fetchFn(url, fetchOpts);
      const res = await (ctrl
        ? Promise.race([
          reqPromise,
          new Promise((_, reject) => {
            timer = setTimeout(() => {
              try { ctrl.abort(); } catch {}
              reject(new Error('timeout'));
            }, timeoutMs);
          })
        ])
        : reqPromise);
      if (!res || res.ok === false || (typeof res.status === 'number' && (res.status < 200 || res.status >= 300))) {
        return { ok: false, status: Number(res?.status) || 0, reason: 'http_error', json: null };
      }
      const json = await res.json();
      if (!json || typeof json !== 'object') {
        return { ok: false, status: Number(res.status) || 200, reason: 'invalid_json', json: null };
      }
      if (json.code !== 0) {
        return { ok: false, status: Number(res.status) || 200, code: json.code, reason: 'api_code', json };
      }
      return { ok: true, status: Number(res.status) || 200, code: 0, json };
    } catch (err) {
      return { ok: false, status: 0, reason: err?.message === 'timeout' ? 'timeout' : 'network', json: null };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function parseWalletRemarksPayload(payload, baseOrigin = 'https://debot.ai') {
    const map = new Map();
    const list = Array.isArray(payload?.data)
      ? payload.data
      : (Array.isArray(payload?.data?.list) ? payload.data.list : (Array.isArray(payload) ? payload : []));
    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue;
      const addr = String(entry.wallet || entry.address || entry.addr || '').trim();
      const cleanAddr = addr.replace(/^\d+_/, '');
      const rawRemark = compact(entry.remark || entry.mark || entry.name || entry.label || '');
      const remark = stripOuterRemarkBrackets(rawRemark);
      if (!cleanAddr || !remark) continue;
      const color = sanitizeCssColor(entry.color || '');
      const emoji = compact(entry.emoji || '');
      const avatarRaw = entry.avatar_url || entry.avatar || '';
      const avatarUrl = isValidWalletDataAvatar(avatarRaw)
        ? String(avatarRaw).trim()
        : (unwrapImgUrl(avatarRaw, baseOrigin)?.src || '');
      const val = { remark, color, emoji, avatarUrl, address: cleanAddr };
      map.set(cleanAddr, val);
      map.set(cleanAddr.toLowerCase(), val);
    }
    return map;
  }

  function getMergedWalletRemarks(storage) {
    const lsMap = readDeBotWalletRemarks(storage);
    if (!remarkApiMap.size) return lsMap;
    const merged = new Map(lsMap);
    for (const [k, v] of remarkApiMap.entries()) {
      const prev = merged.get(k);
      if (!prev) {
        merged.set(k, v);
      } else {
        merged.set(k, {
          remark: v.remark || prev.remark,
          color: v.color || prev.color,
          emoji: v.emoji || prev.emoji || '',
          avatarUrl: v.avatarUrl || prev.avatarUrl || '',
          address: v.address || prev.address
        });
      }
    }
    return merged;
  }

  async function ensureWalletRemarksLoaded(opts = {}) {
    const now = Date.now();
    if (!opts?.force && remarkApiCacheTs > 0 && now - remarkApiCacheTs < REMARKS_API_TTL_MS) {
      return remarkApiMap;
    }
    if (!hasFetchImpl(opts)) return remarkApiMap;
    if (remarkApiInFlight && !opts?.force) return remarkApiInFlight;
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
    remarkApiInFlight = fetchJsonWithTimeout('/api/wallet/remark/list', opts).then(res => {
      if (res.ok && res.json) {
        remarkApiMap = parseWalletRemarksPayload(res.json, baseOrigin);
        remarkApiCacheTs = Date.now();
        applyRemarksToCachedFeeds(getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null));
      }
      return remarkApiMap;
    }).catch(() => remarkApiMap).finally(() => {
      remarkApiInFlight = null;
    });
    return remarkApiInFlight;
  }

  function getCurrentAcctPrefix() {
    const curPath = (typeof location !== 'undefined' && location.pathname) ? String(location.pathname) : '';
    return curPath.match(/\/token\/[^/]+\/(\d+_)/i)?.[1] || '';
  }

  function buildDebotTokenHref(chain, addr, acctPrefix = '') {
    const ch = normalizeDebotChainKey(chain) || 'solana';
    const cleanAddr = String(addr || '').trim().replace(/^\d+_/, '');
    const fullAddr = (acctPrefix && !/^\d+_/.test(cleanAddr)) ? (acctPrefix + cleanAddr) : cleanAddr;
    return '/token/' + encodeURIComponent(ch) + '/' + encodeURIComponent(fullAddr);
  }

  function cacheMetricsFromApi(chain, addr, mcNum, pct5mNum, pct1hNum, pct24hNum, price = 0, lpMeta = null) {
    const key = buildMetricsKey(chain, addr);
    if (!key) return false;
    const prev = metricsMemCache.get(key) || null;
    const prevMcNum = Number(prev?.mcNum) || 0;
    const prevPrice = Number(prev?.price) || 0;
    const hasIncomingPrice = Number.isFinite(price) && price > 0;
    const lp = lpMeta && typeof lpMeta === 'object' ? lpMeta : null;
    const nextLp = lp?.launchpad || prev?.launchpad || '';
    const nextLpIcon = lp?.launchpadIcon || prev?.launchpadIcon || '';
    let nextMcNum = (Number.isFinite(mcNum) && mcNum > 0) ? mcNum : 0;
    if (!(nextMcNum > 0) && hasIncomingPrice && prevMcNum > 0 && prevPrice > 0) {
      nextMcNum = prevMcNum * (price / prevPrice);
    }
    if (!(nextMcNum > 0) && prevMcNum > 0) {
      nextMcNum = prevMcNum;
    }
    if (!(nextMcNum > 0) && !hasIncomingPrice && !nextLp && pct5mNum === null && pct1hNum === null && pct24hNum === null) return false;
    const p5 = pct5mNum !== null ? pct5mNum : (prev?.pct5mNum ?? null);
    const p1 = pct1hNum !== null ? pct1hNum : (prev?.pct1hNum ?? null);
    const p24 = pct24hNum !== null ? pct24hNum : (prev?.pct24hNum ?? null);
    const resolvedPrice = hasIncomingPrice ? price : prevPrice;
    metricsMemCache.set(key, {
      price: resolvedPrice,
      priceNum: resolvedPrice,
      priceText: resolvedPrice > 0 ? formatCompactPriceUsd(resolvedPrice) : (prev?.priceText || ''),
      mcNum: nextMcNum > 0 ? nextMcNum : 0,
      mc: nextMcNum > 0 ? formatCompactUsd(nextMcNum) : (prev?.mc || ''),
      pct5mNum: p5,
      pct1hNum: p1,
      pct24hNum: p24,
      pct5m: p5 !== null ? formatPct24h(p5) : (prev?.pct5m || ''),
      pct1h: p1 !== null ? formatPct24h(p1) : (prev?.pct1h || ''),
      pct24h: p24 !== null ? formatPct24h(p24) : (prev?.pct24h || ''),
      ...(nextLp ? { launchpad: nextLp } : {}),
      ...(nextLpIcon ? { launchpadIcon: nextLpIcon } : {}),
      ts: Date.now()
    });
    return true;
  }

  function parseHotTokenApiPayload(payload, chainHint = 'solana', baseOrigin = 'https://debot.ai') {
    const arr = Array.isArray(payload?.data)
      ? payload.data
      : (Array.isArray(payload?.data?.list) ? payload.data.list : (Array.isArray(payload?.data?.tokens) ? payload.data.tokens : null));
    if (!Array.isArray(arr)) return null;
    const acctPrefix = getCurrentAcctPrefix();
    const out = [];
    const seen = new Set();
    const targetNorm = normalizeDebotChainKey(chainHint) || 'solana';
    for (const raw of arr) {
      if (!raw || typeof raw !== 'object') continue;
      const addr = String(raw.address || raw.token || '').trim().replace(/^\d+_/, '');
      if (!addr) continue;
      const itemChain = normalizeDebotChainKey(raw.chain || targetNorm) || targetNorm;
      const dedupeKey = itemChain + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const mi = (raw.market_info && typeof raw.market_info === 'object') ? raw.market_info : {};
      const symbol = compact(raw.symbol || raw.name || '') || shortAddr(addr);
      const avatar = unwrapImgUrl(raw.logo || raw.icon || '', baseOrigin)?.src || '';
      const createTs = Number(raw.creation_timestamp) || 0;
      const age = formatAgeFromTimestamp(createTs);
      const mcNum = Number(mi.mkt_cap ?? mi.market_cap ?? mi.mc ?? raw.mkt_cap ?? 0);
      const mc = Number.isFinite(mcNum) && mcNum > 0 ? formatCompactUsd(mcNum) : '';

      const pct5mNum = parseApiRatioPct(mi.percent_5m ?? raw.percent_5m);
      const pct1hNum = parseApiRatioPct(mi.percent_1h ?? raw.percent_1h);
      const pct24hNum = parseApiRatioPct(mi.percent_24h ?? raw.percent_24h);
      const pct5m = pct5mNum !== null ? formatPct24h(pct5mNum) : '';
      const pct1h = pct1hNum !== null ? formatPct24h(pct1hNum) : '';
      const pct24h = pct24hNum !== null ? formatPct24h(pct24hNum) : '';
      const primaryPct = pct24h || pct1h || pct5m || '';
      const price = Number(mi.price ?? raw.price ?? mi.price_usd ?? raw.price_usd ?? mi.usd_price ?? raw.usd_price ?? 0);
      const priceStr = Number.isFinite(price) && price > 0 ? formatCompactPriceUsd(price) : '';
      const lp = resolveTokenLaunchpad(raw, baseOrigin);
      cacheMetricsFromApi(itemChain, addr, mcNum, pct5mNum, pct1hNum, pct24hNum, price, lp);

      const item = {
        kind: 'token',
        chain: itemChain,
        address: addr,
        title: symbol,
        avatar,
        ...(lp.launchpad ? { launchpad: lp.launchpad } : {}),
        ...(lp.launchpadIcon ? { launchpadIcon: lp.launchpadIcon } : {}),
        age,
        ...(createTs > 0 ? { creationTimestamp: createTs } : {}),
        mc,
        ...(mcNum > 0 ? { mcNum } : {}),
        ...(priceStr ? { price: priceStr, priceNum: price } : {}),
        value: primaryPct,
        pct: pct24h || primaryPct || '',
        ...(pct5m ? { pct5m, pct5mNum } : {}),
        ...(pct1h ? { pct1h, pct1hNum } : {}),
        ...(pct24h ? { pct24h, pct24hNum } : {}),
        ...(Number.isFinite(Number(raw.kol_count)) ? { kolCount: Number(raw.kol_count) } : {}),
        ...(raw.dex?.dex_name ? { dexName: compact(raw.dex.dex_name) } : {}),
        down: Boolean(primaryPct && primaryPct.startsWith('-')),
        pctDown: Boolean((pct24h || primaryPct) && (pct24h || primaryPct).startsWith('-')),
        href: buildDebotTokenHref(itemChain, addr, acctPrefix)
      };
      syncItemPeriodMaps(item);
      out.push(item);
      if (out.length >= 60) break;
    }
    persistMetricsCache();
    emitMetricsUpdated();
    return out;
  }

  function parseMonitorChannelApiPayload(listPayload, heatmapPayload = null, chainHint = 'solana', remarksMap = null, baseOrigin = 'https://debot.ai', opts = {}) {
    const data = listPayload?.data;
    if (!data || typeof data !== 'object' || !Array.isArray(data.results)) return null;
    const metaTokens = (data.meta && data.meta.tokens && typeof data.meta.tokens === 'object') ? data.meta.tokens : {};
    const heatmapSignals = (heatmapPayload?.data?.meta?.signals && typeof heatmapPayload.data.meta.signals === 'object')
      ? heatmapPayload.data.meta.signals
      : {};
    const resolvedRemarks = remarksMap || getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
    const acctPrefix = getCurrentAcctPrefix();
    const targetNorm = normalizeDebotChainKey(chainHint) || 'solana';
    const maxRows = Number(opts?.maxRows) > 0 ? Number(opts.maxRows) : 48;
    const rawRows = [];

    for (const entry of data.results) {
      if (!entry || typeof entry !== 'object') continue;
      const rec = entry.monitor_data?.record_data || entry.record_data || entry;
      const addr = String(rec.token || rec.address || '').trim().replace(/^\d+_/, '');
      if (!addr) continue;
      const metaToken = metaTokens[addr] || metaTokens[addr.toLowerCase()] || null;
      const itemChain = normalizeDebotChainKey(rec.chain || metaToken?.chain || targetNorm) || targetNorm;
      const tagMap = (rec.token_tag_map && typeof rec.token_tag_map === 'object') ? rec.token_tag_map : {};
      const stat = (rec.token_trading_stat && typeof rec.token_trading_stat === 'object') ? rec.token_trading_stat : {};
      const heat = heatmapSignals[addr] || heatmapSignals[addr.toLowerCase()] || null;

      const symbol = compact(rec.token_symbol || metaToken?.symbol || metaToken?.name || '') || shortAddr(addr);
      const avatar = unwrapImgUrl(metaToken?.logo || tagMap.icon || rec.logo || '', baseOrigin)?.src || '';
      const createTs = Number(metaToken?.creation_timestamp || rec.token_create_time || entry.meta?.create_time || 0) || 0;
      const age = formatAgeFromTimestamp(createTs);
      const mcNum = Number(stat.mkt_cap ?? tagMap.mc ?? 0);
      const mc = Number.isFinite(mcNum) && mcNum > 0 ? formatCompactUsd(mcNum) : '';

      const pct5mNum = parseApiRatioPct(stat.percent5m ?? stat.percent_5m);
      const pct1hNum = parseApiRatioPct(stat.percent1h ?? stat.percent_1h);
      const pct24hNum = parseApiRatioPct(stat.percent24h ?? stat.percent_24h);
      const pct5m = pct5mNum !== null ? formatPct24h(pct5mNum) : '';
      const pct1h = pct1hNum !== null ? formatPct24h(pct1hNum) : '';
      const pct24h = pct24hNum !== null ? formatPct24h(pct24hNum) : '';
      const primaryPct = pct24h || pct1h || pct5m || '';
      const price = Number(stat.price ?? stat.price_usd ?? rec.price ?? metaToken?.price ?? 0);
      const priceStr = Number.isFinite(price) && price > 0 ? formatCompactPriceUsd(price) : '';
      const lp = resolveTokenLaunchpad({ ...(metaToken || {}), ...tagMap, ...rec }, baseOrigin);
      cacheMetricsFromApi(itemChain, addr, mcNum, pct5mNum, pct1hNum, pct24hNum, price, lp);

      const signalCount = Number(heat?.signal_count ?? rec.signal_number_in_24h ?? 0);
      const groupName = compact(entry.meta?.strategy_info?.group_name || '');

      const wallets = [];
      for (const ws of Array.isArray(rec.wallet_stats) ? rec.wallet_stats : []) {
        if (!ws || typeof ws !== 'object') continue;
        const wAddr = String(ws.wallet || ws.address || '').trim().replace(/^\d+_/, '');
        if (!wAddr) continue;
        const hit = resolveDeBotWalletRemark(wAddr, resolvedRemarks);
        if (!hit || isGenericSmartWalletAlias(hit.remark)) continue;
        const remark = stripOuterRemarkBrackets(hit.remark);
        if (!remark) continue;
        const volNum = Number(ws.volume);
        const amtNum = Number(ws.amount);
        const amtText = (Number.isFinite(volNum) && volNum > 0)
          ? formatCompactUsd(volNum)
          : (Number.isFinite(amtNum) && amtNum > 0 ? String(Number(amtNum.toPrecision(3))) : '');
        const lastWTradeTs = Number(ws.last_trade_time || 0) || 0;
        const wTime = formatAgeFromTimestamp(lastWTradeTs);
        const wHref = '/address/' + encodeURIComponent(itemChain) + '/' + encodeURIComponent(wAddr);
        wallets.push({
          remark,
          address: wAddr,
          href: wHref,
          avatar: hit.avatarUrl || '',
          color: hit.color || '',
          ...(hit.emoji ? { emoji: hit.emoji } : {}),
          action: groupName || '',
          time: wTime,
          ...(lastWTradeTs > 0 ? { ts: lastWTradeTs } : {}),
          amount: amtText,
          inflow: '',
          buySell: ''
        });
      }

      const cachedOwn = getCachedOwnTokenWallets(itemChain, addr);
      const mergedWallets = cachedOwn ? mergeOwnWalletEntries(cachedOwn, wallets, resolvedRemarks) : wallets;

      const signalBadge = (Number.isFinite(signalCount) && signalCount > 0) ? (signalCount + 'x') : '';
      const item = {
        kind: 'token',
        chain: itemChain,
        address: addr,
        title: symbol,
        avatar,
        ...(lp.launchpad ? { launchpad: lp.launchpad } : {}),
        ...(lp.launchpadIcon ? { launchpadIcon: lp.launchpadIcon } : {}),
        age,
        ...(createTs > 0 ? { creationTimestamp: createTs } : {}),
        mc,
        ...(mcNum > 0 ? { mcNum } : {}),
        ...(priceStr ? { price: priceStr, priceNum: price } : {}),
        value: signalBadge || primaryPct,
        pct: pct24h || primaryPct || '',
        ...(pct5m ? { pct5m, pct5mNum } : {}),
        ...(pct1h ? { pct1h, pct1hNum } : {}),
        ...(pct24h ? { pct24h, pct24hNum } : {}),
        ...(Number.isFinite(signalCount) && signalCount > 0 ? { signalCount } : {}),
        ...(groupName ? { strategyGroup: groupName } : {}),
        down: signalBadge ? false : Boolean(primaryPct && primaryPct.startsWith('-')),
        pctDown: Boolean((pct24h || primaryPct) && (pct24h || primaryPct).startsWith('-')),
        href: buildDebotTokenHref(itemChain, addr, acctPrefix),
        wallets: mergedWallets
      };
      syncItemPeriodMaps(item);
      rawRows.push(item);
    }
    persistMetricsCache();
    return aggregateDeBotMonitorTokens(rawRows, resolvedRemarks).slice(0, maxRows);
  }

  function parseWalletGroupListPayload(payload) {
    const arr = Array.isArray(payload?.data)
      ? payload.data
      : (Array.isArray(payload?.data?.list) ? payload.data.list : (Array.isArray(payload?.data?.groups) ? payload.data.groups : (Array.isArray(payload) ? payload : null)));
    if (!Array.isArray(arr)) return null;
    const out = [];
    const seen = new Set();
    for (const g of arr) {
      let gid = '';
      let gname = '';
      if (typeof g === 'number' || typeof g === 'string') {
        gid = String(g).trim();
      } else if (g && typeof g === 'object') {
        const rawId = g.group_id ?? g.groupId ?? g.id;
        if (rawId !== undefined && rawId !== null) gid = String(rawId).trim();
        gname = compact(g.group_name ?? g.groupName ?? g.name ?? '');
      }
      if (!gid || seen.has(gid)) continue;
      seen.add(gid);
      out.push({ groupId: gid, groupName: gname });
    }
    return out;
  }

  function persistGroupCache(lsKey, list, field = 'groups') {
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
        localStorage.setItem(lsKey, JSON.stringify({ ts: Date.now(), [field]: list }));
      }
    } catch {}
  }

  async function ensureWalletGroupsLoaded(opts = {}) {
    const now = Date.now();
    if (!opts?.force && walletGroupsCache && now - walletGroupsCacheTs < WALLET_GROUPS_TTL_MS) {
      return walletGroupsCache;
    }
    if (!hasFetchImpl(opts)) return walletGroupsCache || [];
    if (walletGroupsInFlight && !opts?.force) return walletGroupsInFlight;
    walletGroupsInFlight = withOwnWalletConcurrencySlot(() => fetchJsonWithTimeout('/api/wallet/group/list', opts))
      .then(res => {
        if (res.ok && res.json) {
          const parsed = parseWalletGroupListPayload(res.json);
          if (parsed) {
            walletGroupsCache = parsed;
            walletGroupsCacheTs = Date.now();
            persistGroupCache(WALLET_GROUPS_LS_KEY, parsed, 'groups');
            return walletGroupsCache;
          }
        }
        return walletGroupsCache || [];
      })
      .catch(() => walletGroupsCache || [])
      .finally(() => {
        walletGroupsInFlight = null;
      });
    return walletGroupsInFlight;
  }

  function readDeBotTwitterRemarks(storage) {
    const map = new Map();
    let raw = null;
    try {
      const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (!store) return map;
      raw = typeof store.getItem === 'function' ? store.getItem('twitter_remarks') : store.twitter_remarks;
    } catch {
      return map;
    }
    if (!raw) return map;
    let parsed;
    try {
      parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch {
      return map;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return map;
    const obj = (parsed.value && typeof parsed.value === 'object' && !Array.isArray(parsed.value)) ? parsed.value : parsed;
    for (const [k, v] of Object.entries(obj)) {
      const handle = String(k || '').replace(/^@+/, '').trim().toLowerCase();
      if (!handle) continue;
      let mark = '';
      if (typeof v === 'string') mark = compact(v);
      else if (v && typeof v === 'object') mark = compact(v.remark || v.name || v.alias || v.mark || '');
      if (mark) map.set(handle, mark);
    }
    return map;
  }

  function parseTwitterSubsPayload(payload) {
    if (!payload || typeof payload !== 'object') return null;
    const d = payload.data;
    const arr = Array.isArray(d?.list) ? d.list : (Array.isArray(d) ? d : null);
    if (!Array.isArray(arr)) return null;
    const ids = [];
    const seen = new Set();
    for (const entry of arr) {
      if (!entry || typeof entry !== 'object') continue;
      if (entry.status && String(entry.status).toLowerCase() === 'offline') continue;
      const cid = entry.config_id ?? entry.configId ?? entry.id;
      if (cid === undefined || cid === null || cid === '') continue;
      const s = String(cid).trim();
      if (s && !seen.has(s)) {
        seen.add(s);
        ids.push(s);
      }
    }
    return ids;
  }

  async function ensureTwitterSubsLoaded(opts = {}) {
    const now = Date.now();
    if (!opts?.force && Array.isArray(twitterSubsCache) && now - twitterSubsCacheTs < TWITTER_SUBS_TTL_MS) {
      return twitterSubsCache;
    }
    if (!hasFetchImpl(opts)) return Array.isArray(twitterSubsCache) ? twitterSubsCache : null;
    if (twitterSubsInFlight && !opts?.force) return twitterSubsInFlight;
    twitterSubsInFlight = fetchJsonWithTimeout('/api/social/subscribe/list', { ...opts, timeoutMs: 4500 })
      .then(res => {
        if (res.ok && res.json) {
          const parsed = parseTwitterSubsPayload(res.json);
          if (parsed !== null) {
            twitterSubsCache = parsed;
            twitterSubsCacheTs = Date.now();
            persistGroupCache(TW_SUBS_LS_KEY, parsed, 'ids');
            return twitterSubsCache;
          }
        }
        return Array.isArray(twitterSubsCache) ? twitterSubsCache : null;
      })
      .catch(() => (Array.isArray(twitterSubsCache) ? twitterSubsCache : null))
      .finally(() => {
        twitterSubsInFlight = null;
      });
    return twitterSubsInFlight;
  }

  function extractTweetMediaFromApi(tw, baseOrigin = 'https://debot.ai', extraObj = null) {
    const images = [];
    const seen = new Set();
    let video = null;
    const sources = [tw, extraObj].filter(s => s && typeof s === 'object');
    const addImg = raw => {
      const info = unwrapImgUrl(raw, baseOrigin);
      if (info?.src && !seen.has(info.src)) {
        seen.add(info.src);
        images.push(info.src);
      }
    };
    const inspectVideoObj = (v, isExplicitVideo = false) => {
      if (!v || typeof v !== 'object') return;
      const vUrl = sanitizeRichUrl(
        v.video_url || v.videoUrl || v.stream_url || v.mp4 || ((isExplicitVideo || v.type === 'video' || v.type === 'animated_gif') ? v.url : '') || '',
        baseOrigin,
        false
      );
      const poster = unwrapImgUrl(v.poster || v.thumbnail || v.cover || v.preview || v.pic || v.media_url_https || v.media_url || '', baseOrigin)?.src || '';
      if ((vUrl || poster) && !video) {
        video = { url: vUrl, poster };
      }
    };

    for (const srcObj of sources) {
      if (srcObj.video && typeof srcObj.video === 'object') inspectVideoObj(srcObj.video, true);
      else if (typeof srcObj.video === 'string' || typeof srcObj.videoUrl === 'string' || typeof srcObj.video_url === 'string') {
        const vUrl = sanitizeRichUrl(srcObj.video || srcObj.videoUrl || srcObj.video_url, baseOrigin, false);
        const poster = unwrapImgUrl(srcObj.poster || srcObj.videoPoster || srcObj.cover || '', baseOrigin)?.src || '';
        if ((vUrl || poster) && !video) video = { url: vUrl, poster };
      }
      if (Array.isArray(srcObj.videos)) {
        for (const v of srcObj.videos) {
          if (typeof v === 'string') {
            const safeV = sanitizeRichUrl(v, baseOrigin, false);
            if (safeV && !video) video = { url: safeV, poster: '' };
          } else {
            inspectVideoObj(v, true);
          }
        }
      }
      for (const arr of [srcObj.pictures, srcObj.images, srcObj.photos, srcObj.media, srcObj.gifs]) {
        if (!Array.isArray(arr)) continue;
        for (const el of arr) {
          if (typeof el === 'string') {
            addImg(el);
            continue;
          }
          if (!el || typeof el !== 'object') continue;
          const mType = String(el.type || el.media_type || '').toLowerCase();
          if (mType === 'video' || mType === 'animated_gif' || el.video_url || el.videoUrl || el.stream_url) {
            inspectVideoObj(el);
            if (!video?.poster) addImg(el.thumbnail || el.cover || el.poster || el.media_url_https || el.media_url || el.url);
          } else {
            addImg(el.url || el.pic || el.src || el.thumbnail || el.cover || el.media_url_https || el.media_url || '');
          }
        }
      }
      if (srcObj.mediaUrl) addImg(srcObj.mediaUrl);
    }
    return {
      images: images.slice(0, 6),
      video,
      mediaUrl: images[0] || video?.poster || ''
    };
  }

  function extractTweetMediaUrlFromApi(tw, baseOrigin = 'https://debot.ai') {
    return extractTweetMediaFromApi(tw, baseOrigin).mediaUrl;
  }

  function extractTweetLinkCardFromApi(tw, f, baseOrigin = 'https://debot.ai') {
    const rawCard = tw?.linkCard || tw?.link_card || tw?.card || tw?.link_preview || tw?.linkPreview || tw?.url_card
      || f?.linkCard || f?.link_card || f?.card || f?.link_preview || f?.linkPreview || null;
    const urlArr = Array.isArray(tw?.urls) ? tw.urls : (Array.isArray(tw?.entities?.urls) ? tw.entities.urls : (Array.isArray(f?.urls) ? f.urls : []));
    const cand = (rawCard && typeof rawCard === 'object') ? rawCard : (urlArr.find(u => u && typeof u === 'object' && (u.title || u.description || u.image || u.thumbnail || u.expanded_url || u.url)) || null);
    if (!cand) return null;
    const rawUrl = String(cand.url || cand.expanded_url || cand.href || cand.link || '').trim();
    const safeUrl = sanitizeRichUrl(rawUrl, baseOrigin, false);
    if (!safeUrl) return null;
    const title = compact(cand.title || cand.card_title || cand.name || '');
    const description = compact(cand.description || cand.desc || cand.summary || '').slice(0, 200);
    const image = unwrapImgUrl(cand.image || cand.thumbnail || cand.thumb || cand.cover || cand.img || '', baseOrigin)?.src || '';
    let domain = compact(cand.domain || cand.site || cand.host || '');
    if (!domain) {
      try { domain = new URL(safeUrl).hostname.replace(/^www\./i, ''); } catch {}
    }
    if (!title && !description && !image && /^(?:x\.com|twitter\.com)$/i.test(domain)) return null;
    if (!title && !description && !image && !domain) return null;
    return {
      url: safeUrl,
      displayUrl: compact(cand.display_url || cand.displayUrl || domain || safeUrl),
      title: title || domain || safeUrl,
      description,
      image,
      domain
    };
  }

  function extractTweetTokensFromApi(feedEntry, textSources, chainHint, acctPrefix, baseOrigin) {
    const tokens = [];
    const seen = new Set();
    const fallbackChain = (chainHint && chainHint !== 'all') ? (normalizeDebotChainKey(chainHint) || 'solana') : 'solana';

    const apiTokens = [
      ...(Array.isArray(feedEntry?.tokens) ? feedEntry.tokens : []),
      ...(Array.isArray(feedEntry?.token_list) ? feedEntry.token_list : []),
      ...(Array.isArray(feedEntry?.mentioned_ca) ? feedEntry.mentioned_ca : []),
      ...(Array.isArray(feedEntry?.tweet?.mentioned_ca) ? feedEntry.tweet.mentioned_ca : [])
    ];
    for (const t of apiTokens) {
      if (!t || typeof t !== 'object') continue;
      const addr = String(t.normalized_ca || t.ca_address || t.address || t.token || t.token_address || t.ca || '').trim().replace(/^\d+_/, '');
      if (!addr && !t.href) continue;
      const ch = normalizeDebotChainKey(t.chain || fallbackChain) || fallbackChain;
      const href = t.href ? String(t.href) : buildDebotTokenHref(ch, addr, acctPrefix);
      const k = addr ? (ch + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr)) : href;
      if (seen.has(k)) continue;
      seen.add(k);
      const sym = compact(t.symbol || t.token_symbol || '') || shortAddr(addr);
      const lp = resolveTokenLaunchpad(t, baseOrigin);
      const rawMcNum = Number(t.market_cap ?? t.mkt_cap ?? t.mcNum ?? t.mc_usd ?? 0);
      const mcStr = (typeof t.mc === 'string' && t.mc.trim()) ? t.mc.trim() : (Number.isFinite(rawMcNum) && rawMcNum > 0 ? formatCompactUsd(rawMcNum) : '');
      const rawPct24 = t.pct24hNum ?? parseApiRatioPct(t.percent_24h) ?? parsePct24hValue(t.pct24h ?? t.price_change_24h ?? t.price_change_percent_24h);
      const pct24Str = (typeof t.pct24h === 'string' && t.pct24h.trim()) ? t.pct24h.trim() : (rawPct24 !== null && Number.isFinite(rawPct24) ? formatPct24h(rawPct24) : '');
      tokens.push({
        symbol: sym,
        href,
        avatar: unwrapImgUrl(t.logo || t.icon || t.avatar || '', baseOrigin)?.src || '',
        chain: ch,
        ...(lp.launchpad ? { launchpad: lp.launchpad } : {}),
        ...(lp.launchpadIcon || t.launchpadIcon ? { launchpadIcon: lp.launchpadIcon || unwrapImgUrl(t.launchpadIcon, baseOrigin)?.src || '' } : {}),
        ...(mcStr ? { mc: mcStr } : {}),
        ...(pct24Str ? { pct24h: pct24Str, pctDown: pct24Str.startsWith('-') } : {})
      });
      if (tokens.length >= 4) return tokens;
    }

    const joined = textSources.filter(Boolean).join(' ');
    if (!joined) return tokens;
    const bodyText = String(textSources[0] || '');
    const cashtags = [...new Set([...(bodyText.matchAll(/\$([A-Za-z][A-Za-z0-9_]{1,11})\b/g) || [])].map(m => '$' + m[1].toUpperCase()))];
    const singleCashtag = cashtags.length === 1 ? cashtags[0] : '';

    for (const ca of joined.match(/\b0x[a-fA-F0-9]{40}\b/g) || []) {
      const isNonEvm = /^(?:solana|sol|tron|trx|sui|ton)$/i.test(fallbackChain);
      const ch = isNonEvm ? 'bsc' : fallbackChain;
      const k = ch + ':' + ca.toLowerCase();
      if (seen.has(k) || [...seen].some(sk => sk.endsWith(':' + ca.toLowerCase()))) continue;
      seen.add(k);
      const sym = singleCashtag && tokens.length === 0 ? `${singleCashtag} · ${shortAddr(ca)}` : shortAddr(ca);
      tokens.push({ symbol: sym, href: buildDebotTokenHref(ch, ca, acctPrefix), avatar: '', chain: ch });
      if (tokens.length >= 4) return tokens;
    }
    for (const m of joined.matchAll(/\b([1-9A-HJ-NP-Za-km-z]{32,44})\b/g)) {
      const ca = m[1];
      const prefix = joined.slice(Math.max(0, m.index - 12), m.index);
      if (/\/(?:status|token|address)\/$/i.test(prefix)) continue;
      const ch = 'solana';
      const k = ch + ':' + ca;
      if (seen.has(k) || [...seen].some(sk => sk.endsWith(':' + ca))) continue;
      seen.add(k);
      const sym = singleCashtag && tokens.length === 0 ? `${singleCashtag} · ${shortAddr(ca)}` : shortAddr(ca);
      tokens.push({ symbol: sym, href: buildDebotTokenHref(ch, ca, acctPrefix), avatar: '', chain: ch });
      if (tokens.length >= 4) return tokens;
    }
    return tokens;
  }

  function pickTweetApiTranslation(tw, originalBody, zh = true) {
    const tr = tw?.text_translate;
    let cand = '';
    if (tr && typeof tr === 'object') {
      cand = zh
        ? (tr.zh || tr['zh-CN'] || tr.zh_cn || tr.cn || '')
        : (tr.en || tr['en-US'] || '');
    }
    if (!cand) {
      cand = (zh ? (tw?.translation || tw?.translate_text || tw?.textZh || tw?.text_zh) : (tw?.translation || tw?.textEn || tw?.text_en))
        || tw?.translation
        || '';
    }
    const clean = String(cand || '').trim();
    if (!clean || clean === String(originalBody || '').trim()) return '';
    return clean.slice(0, 1200);
  }

  function normalizeSubTweetApiObj(sub, isBinanceSquare, baseOrigin, zh) {
    if (!sub || typeof sub !== 'object') return null;
    const qu = (sub.user && typeof sub.user === 'object') ? sub.user : sub;
    const qRawH = String(qu.username || sub.screen_name || sub.handle || '').replace(/^@+/, '').trim();
    const qHandle = qRawH ? ('@' + qRawH) : '';
    const qAuthor = compact(qu.name || qu.profile_info?.Name || sub.author || qHandle);
    const qBody = String(sub.text || sub.body || '').trim().slice(0, 800);
    const qTsMs = resolveApiFeedTimestampMs(sub.publish_timestamp, sub.tweet_time, sub.ts, sub.date);
    const qSqId = String(sub.tweet_id || '').trim();
    const qMedia = extractTweetMediaFromApi(sub, baseOrigin);
    const qLinkCard = extractTweetLinkCardFromApi(sub, sub, baseOrigin);
    const qVerified = Boolean(
      qu.verified || qu.is_verified || qu.is_blue_verified
      || qu.verification?.verified_type || qu.profile_info?.verification?.verified_type
      || qu.profile_info?.Verified || sub.verified
    );
    if (!qAuthor && !qHandle && !qBody && !qMedia.mediaUrl && !qLinkCard) return null;
    return {
      author: qAuthor,
      handle: qHandle,
      avatar: unwrapImgUrl(qu.avatar || qu.profile_info?.Image || sub.avatar || '', baseOrigin)?.src || '',
      verified: qVerified,
      ago: qTsMs > 0 ? formatAgeFromTimestamp(qTsMs) : compact(sub.ago || ''),
      timestamp: compact(sub.date || sub.timestamp || '') || (qTsMs > 0 ? new Date(qTsMs).toISOString() : ''),
      ...(qTsMs > 0 ? { ts: qTsMs } : {}),
      text: qBody,
      body: qBody,
      translation: pickTweetApiTranslation(sub, qBody, zh),
      mediaUrl: qMedia.mediaUrl,
      ...(qMedia.images.length ? { images: qMedia.images } : {}),
      ...(qMedia.video ? { video: qMedia.video } : {}),
      ...(qLinkCard ? { linkCard: qLinkCard } : {}),
      tweetUrl: isBinanceSquare
        ? (compact(sub.link || sub.tweetUrl || '') || (/^\d+$/.test(qSqId) ? ('https://www.binance.com/square/post/' + qSqId) : ''))
        : (compact(sub.link || sub.tweetUrl || '') || (qRawH ? ('https://x.com/' + qRawH + (sub.tweet_id ? '/status/' + sub.tweet_id : '')) : ''))
    };
  }

  function resolveApiFeedTimestampMs(rawTs, ...isoCands) {
    const num = Number(rawTs);
    if (Number.isFinite(num) && num > 0) {
      return num > 1e12 ? Math.floor(num) : Math.floor(num * 1000);
    }
    for (const rawStr of isoCands) {
      const s = String(rawStr || '').trim();
      if (!s || s.startsWith('0001-')) continue;
      const ms = Date.parse(s);
      if (Number.isFinite(ms) && ms > 0) return ms;
    }
    return 0;
  }

  function parseTwitterTimelineApiPayload(payload, chainHint = 'solana', baseOrigin = 'https://debot.ai', storage = null) {
    if (!payload || typeof payload !== 'object') return null;
    if (payload.code !== undefined && payload.code !== 0) return null;
    const d = payload.data;
    if (!d || typeof d !== 'object' || !Array.isArray(d.feeds)) return null;

    const zh = isZh();
    const twRemarks = readDeBotTwitterRemarks(storage || (typeof localStorage !== 'undefined' ? localStorage : null));
    const acctPrefix = getCurrentAcctPrefix();
    const items = [];
    const touchedTrackMetrics = [];

    for (const f of d.feeds) {
      if (!f || typeof f !== 'object') continue;
      const evType = String(f.event_type || '').trim().toLowerCase();
      const isBinanceSquare = evType === 'binance_square' || Number(f.platform) === 1;
      const tw = (f.tweet && typeof f.tweet === 'object') ? f.tweet : f;
      const twUser = (tw.user && typeof tw.user === 'object') ? tw.user : {};
      const topUser = (f.user && typeof f.user === 'object') ? f.user : {};
      const u = Object.keys(twUser).length ? twUser : topUser;

      const rawHandle = String(u.username || u.screen_name || f.screen_name || f.handle || topUser.username || topUser.screen_name || '').replace(/^@+/, '').trim();
      const rawAuthorFallback = compact(typeof f.author === 'string' ? f.author : '');
      if (!rawHandle && !u.name && !topUser.name && !rawAuthorFallback) continue;
      const handle = rawHandle ? ('@' + rawHandle) : (isBinanceSquare ? '' : '@unknown');
      const remarkName = rawHandle ? twRemarks.get(rawHandle.toLowerCase()) : '';
      const author = compact(remarkName || u.name || u.profile_info?.Name || topUser.name || rawAuthorFallback || rawHandle) || handle;
      const authorAvatar = unwrapImgUrl(
        u.avatar || u.profile_info?.Image || topUser.avatar || f.authorAvatar || tw.icon || '',
        baseOrigin
      )?.src || '';
      const verified = Boolean(
        u.verified || u.is_verified || u.is_blue_verified
        || u.verification?.verified_type || u.profile_info?.verification?.verified_type
        || u.profile_info?.Verified || u.profile_info?.IsBlueVerified || f.verified
      );

      const tsMs = resolveApiFeedTimestampMs(
        f.publish_timestamp,
        tw.tweet_time,
        f.index_time,
        f.save_time,
        f.ts,
        tw.ts
      );
      const ago = tsMs > 0 ? formatAgeFromTimestamp(tsMs) : compact(f.ago || tw.ago || '');
      const timestamp = compact(tw.date || f.timestamp || '') || (tsMs > 0 ? new Date(tsMs).toISOString() : '');

      let action = isBinanceSquare ? (zh ? '广场' : 'Square') : (compact(f.action || '') || '发推');
      let body = String(tw.text ?? f.body ?? '').trim().slice(0, 1200);
      let translation = pickTweetApiTranslation(tw, body, zh) || pickTweetApiTranslation(f, body, zh);
      const mediaExtracted = extractTweetMediaFromApi(tw, baseOrigin, f);
      let mediaUrl = mediaExtracted.mediaUrl;
      let images = mediaExtracted.images;
      let video = mediaExtracted.video;
      const linkCard = extractTweetLinkCardFromApi(tw, f, baseOrigin);
      let quoted = null;
      let replyTo = null;
      const sqTweetId = String(tw.tweet_id || '').trim();
      let tweetUrl = isBinanceSquare
        ? (compact(tw.link || f.tweetUrl || '') || (/^\d+$/.test(sqTweetId) ? ('https://www.binance.com/square/post/' + sqTweetId) : ''))
        : (compact(tw.link || f.tweetUrl || '') || (rawHandle ? ('https://x.com/' + rawHandle + (tw.tweet_id ? '/status/' + tw.tweet_id : '')) : 'https://x.com/'));

      if (evType === 'tweet_user_follow' || evType === 'tweet_user_unfollow') {
        action = evType === 'tweet_user_unfollow' ? '取关' : '关注';
        const fo = (f.follow && typeof f.follow === 'object') ? f.follow : {};
        const tRaw = String(fo.username || fo.screen_name || '').replace(/^@+/, '').trim();
        const tHandle = tRaw ? ('@' + tRaw) : '';
        const tFollowersNum = Number(fo.profile_info?.Stats?.Followers ?? fo.followers_count ?? 0);
        const tFollowers = (Number.isFinite(tFollowersNum) && tFollowersNum > 0) ? (tFollowersNum >= 1000 ? (tFollowersNum / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : String(tFollowersNum)) : '';
        const tName = compact(fo.name || fo.profile_info?.Name || tHandle || 'Account');
        const tBio = compact(fo.profile_info?.Bio || fo.bio || '').slice(0, 240);
        if (tName || tHandle || tBio) {
          quoted = {
            author: tFollowers ? `${tName} · ${tFollowers} 粉丝` : tName,
            handle: tHandle,
            avatar: unwrapImgUrl(fo.avatar || fo.profile_info?.Image || '', baseOrigin)?.src || '',
            ago: '',
            timestamp: '',
            text: tBio,
            body: tBio,
            translation: '',
            mediaUrl: '',
            tweetUrl: tHandle ? ('https://x.com/' + tHandle.slice(1)) : ''
          };
        }
        body = '';
        translation = '';
      } else if (evType === 'tweet_user_profile') {
        const prof = (f.profile && typeof f.profile === 'object') ? f.profile : {};
        if (prof.is_bio_changed) {
          action = '修改简介';
          body = String(prof.new_bio || prof.old_bio || body).trim().slice(0, 1200);
        } else if (prof.is_name_changed) {
          action = '修改昵称';
          body = `${compact(prof.old_name || '')} → ${compact(prof.new_name || '')}`.trim();
        } else if (prof.is_image_changed) {
          action = '修改头像';
          mediaUrl = unwrapImgUrl(prof.new_image || '', baseOrigin)?.src || mediaUrl;
          if (mediaUrl && !images.length) images = [mediaUrl];
        } else if (prof.is_website_changed) {
          action = '修改主页';
          body = String(prof.new_website || '').trim().slice(0, 240);
        } else {
          action = '资料变更';
        }
      } else {
        if (isBinanceSquare) action = zh ? '广场' : 'Square';
        else if (tw.is_deleted || tw.tweet_type === 'delete_post' || evType === 'delete_post') action = '删推';
        else if (tw.is_pinned) action = '置顶';
        else if (tw.is_retweet) action = '转推';
        else if (tw.is_reply || (Array.isArray(tw.reply_to) ? tw.reply_to.length > 0 : (tw.reply_to || tw.replyTo || f.reply_to || f.replyTo))) action = '回复';
        else if (tw.is_quote || tw.is_quoted || tw.quoted_post || tw.ori_tweet || tw.quoted_status || tw.quotedTweet || tw.quote || f.quoted || f.quotedTweet) action = '引用';
        else if (!f.action) action = '发推';

        const qp = [tw.quoted_post, tw.ori_tweet, tw.quoted_status, tw.quotedTweet, tw.quote, f.quoted, f.quotedTweet]
          .find(c => c && typeof c === 'object') || null;
        if (qp) quoted = normalizeSubTweetApiObj(qp, isBinanceSquare, baseOrigin, zh);

        const rawReplyCand = [tw.reply_to, tw.replyTo, tw.in_reply_to, tw.replied_post, f.reply_to, f.replyTo]
          .find(c => Array.isArray(c) ? c.some(x => x && typeof x === 'object') : (c && typeof c === 'object')) || null;
        const rp = Array.isArray(rawReplyCand) ? rawReplyCand.find(x => x && typeof x === 'object') : rawReplyCand;
        if (rp) replyTo = normalizeSubTweetApiObj(rp, isBinanceSquare, baseOrigin, zh);
      }

      const nativeCardHtml = sanitizeNativeHtmlString(f.nativeCardHtml || tw.nativeCardHtml || '', baseOrigin);

      const tokens = extractTweetTokensFromApi(
        f,
        [body, translation, quoted?.body || '', quoted?.translation || '', replyTo?.body || ''],
        chainHint,
        acctPrefix,
        baseOrigin
      );

      items.push({
        kind: 'twitter',
        ...(f.doc_id || tw.tweet_id || f.docId ? { docId: String(f.doc_id || tw.tweet_id || f.docId) } : {}),
        author,
        handle,
        authorAvatar,
        verified,
        ...(tsMs > 0 ? { ts: tsMs } : {}),
        ago,
        timestamp,
        action,
        body,
        translation,
        quote: quoted,
        quoted,
        ...(replyTo ? { replyTo } : {}),
        mediaUrl,
        ...(images.length ? { images } : {}),
        ...(video ? { video } : {}),
        ...(linkCard ? { linkCard } : {}),
        ...(nativeCardHtml ? { nativeCardHtml } : {}),
        tokens,
        tweetUrl,
        href: tokens[0]?.href || ''
      });
    }

    return {
      items,
      next: String(d.next_cursor || d.cursor || d.next || ''),
      hasMore: Boolean(d.has_more)
    };
  }

  function readLocalTrackGroupIds(storage) {
    const stores = [];
    if (storage) stores.push(storage);
    else {
      if (typeof localStorage !== 'undefined' && localStorage) stores.push(localStorage);
      if (typeof sessionStorage !== 'undefined' && sessionStorage) stores.push(sessionStorage);
    }
    const out = [];
    const seen = new Set();
    const keys = new Set(['track_filter_group_ids', 'follow_wallet_group_selection']);
    const acctNum = getCurrentAcctPrefix().replace(/_$/, '');
    if (acctNum) {
      keys.add('_' + acctNum + '_track_group_ids');
      keys.add(acctNum + '_track_group_ids');
      keys.add('follow_wallet_group_selection:' + acctNum);
    }
    for (const st of stores) {
      try {
        for (const uk of ['user_info', 'userInfo', 'user', 'uid', 'userId', 'account_info']) {
          const rawUser = typeof st.getItem === 'function' ? st.getItem(uk) : st[uk];
          if (!rawUser) continue;
          let uid = '';
          if (/^\d{3,16}$/.test(String(rawUser).trim())) uid = String(rawUser).trim();
          else {
            try {
              const uObj = JSON.parse(String(rawUser));
              uid = String(uObj?.user_id ?? uObj?.uid ?? uObj?.id ?? uObj?.data?.user_id ?? '').trim();
            } catch {}
          }
          if (uid) {
            keys.add('_' + uid + '_track_group_ids');
            keys.add(uid + '_track_group_ids');
            keys.add('follow_wallet_group_selection:' + uid);
          }
        }
      } catch {}
      try {
        if (typeof st.length === 'number' && typeof st.key === 'function') {
          for (let i = 0; i < st.length; i++) {
            const k = st.key(i);
            if (k && (k === 'track_filter_group_ids' || /^_?\d+_track_group_ids$/.test(k) || k === 'follow_wallet_group_selection' || k.startsWith('follow_wallet_group_selection:'))) keys.add(k);
          }
        } else {
          for (const k of Object.keys(st)) {
            if (k === 'track_filter_group_ids' || /^_?\d+_track_group_ids$/.test(k) || k === 'follow_wallet_group_selection' || k.startsWith('follow_wallet_group_selection:')) keys.add(k);
          }
        }
      } catch {}
      for (const k of keys) {
        let raw = null;
        try {
          raw = typeof st.getItem === 'function' ? st.getItem(k) : st[k];
        } catch { raw = null; }
        if (!raw) continue;
        for (const id of extractGroupIdsFromRaw(raw)) {
          if (!seen.has(id)) { seen.add(id); out.push(id); }
        }
      }
    }
    return out;
  }

  async function fetchDeBotTrackWalletCount(chain, opts = {}) {
    const norm = normalizeDebotChainKey(chain || 'solana') || 'solana';
    const now = Date.now();
    const cached = !opts?.force ? trackWalletCountCache.get(norm) : null;
    if (cached && now - cached.ts < TRACK_WALLET_COUNT_TTL_MS) return cached.count;
    if (!hasFetchImpl(opts)) return cached?.count ?? null;
    const res = await fetchJsonWithTimeout(
      `/api/wallet/track/list?chain=${encodeURIComponent(norm)}&page=1&size=5`,
      { ...opts, timeoutMs: 3500 }
    );
    if (!res.ok || !Array.isArray(res.json?.data?.wallets)) return cached?.count ?? null;
    const len = res.json.data.wallets.length;
    const count = (len === 5 && res.json.data?.next) ? '5+' : len;
    trackWalletCountCache.set(norm, { ts: Date.now(), count });
    return count;
  }

  function fmtTrackNum(n) {
    if (!Number.isFinite(n) || n <= 0) return '0';
    if (n >= 100) return String(Number(n.toFixed(2)));
    if (n >= 1) return String(Number(n.toPrecision(4)));
    const fixed = Number(n.toPrecision(4)).toFixed(8).replace(/\.?0+$/, '');
    return fixed || '0';
  }

  function formatTrackMMDDHHMMSS(tsMs) {
    const d = new Date(tsMs);
    if (!Number.isFinite(d.getTime())) return '';
    const pad = v => String(v).padStart(2, '0');
    return pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function parseTrackTransactionsApiPayload(payload, chainHint = 'solana', remarksMap = null, baseOrigin = 'https://debot.ai') {
    if (!payload || typeof payload !== 'object') return null;
    if (payload.code !== undefined && payload.code !== 0) return null;
    const txs = payload.data?.transactions;
    if (!Array.isArray(txs)) return null;
    const metaTokens = (payload.data?.meta?.token && typeof payload.data.meta.token === 'object') ? payload.data.meta.token : {};
    const metaWallets = (payload.data?.meta?.wallet && typeof payload.data.meta.wallet === 'object') ? payload.data.meta.wallet : {};
    const resolvedRemarks = remarksMap || getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
    const acctPrefix = getCurrentAcctPrefix();
    const fallbackChain = (chainHint && chainHint !== 'all')
      ? (normalizeDebotChainKey(chainHint) || 'solana')
      : 'solana';
    const items = [];
    const touchedTrackMetrics = [];

    for (const tx of txs) {
      if (!tx || typeof tx !== 'object') continue;
      const txTokObj = (tx.token_info && typeof tx.token_info === 'object')
        ? tx.token_info
        : ((tx.token && typeof tx.token === 'object') ? tx.token : null);
      const rawTokOrig = String(
        tx.token_address
        || (typeof tx.token === 'string' ? tx.token : (txTokObj?.address || txTokObj?.token_address || ''))
        || tx.address
        || ''
      ).trim();
      const pMatch = rawTokOrig.match(/^(\d+)_/);
      const rawTok = rawTokOrig.replace(/^\d+_/, '');
      if (!rawTok) continue;
      const tokMeta = metaTokens[rawTokOrig] || metaTokens[rawTokOrig.toLowerCase()] || metaTokens[rawTok] || metaTokens[rawTok.toLowerCase()] || txTokObj || null;
      const rawCh = tx.chain || tx.chain_id || tx.chainId || tokMeta?.chain || (pMatch ? DEBOT_CHAIN_ID_PREFIXES[pMatch[1]] : '') || fallbackChain;
      const itemChain = normalizeDebotChainKey(DEBOT_CHAIN_ID_PREFIXES[String(rawCh)] || rawCh) || fallbackChain;
      const trader = String(tx.trader || tx.wallet || tx.wallet_address || '').trim();
      const makerHref = trader ? ('/address/' + encodeURIComponent(itemChain) + '/' + encodeURIComponent(trader)) : '';
      const wMeta = (trader && (metaWallets[trader] || metaWallets[trader.toLowerCase()])) || null;
      const kol = (wMeta?.kol_smart_wallet && typeof wMeta.kol_smart_wallet === 'object') ? wMeta.kol_smart_wallet : null;
      const remarkHit = resolveDeBotWalletRemark(makerHref || trader, resolvedRemarks);
      const rawKolName = compact(kol?.alias || kol?.twitter_name || kol?.twitter_handle || '');
      const maker = stripOuterRemarkBrackets(remarkHit?.remark || rawKolName || (trader ? shortAddr(trader) : ''));
      if (!maker) continue;

      const makerColor = remarkHit?.color || '';
      const rawAv = remarkHit?.avatarUrl || kol?.avatar_url || '';
      const walletAvatar = isValidWalletDataAvatar(rawAv)
        ? String(rawAv).trim()
        : (unwrapImgUrl(rawAv, baseOrigin)?.src || '');

      const rawOp = String(tx.op || tx.side || tx.action || '').trim().toLowerCase();
      const rawPosAct = String(tx.position_action || '').trim().toLowerCase();
      const POS_ACT_ALIAS = {
        open_position: 'open',
        increase_position: 'add',
        reduce_position: 'reduce',
        clear_position: 'close'
      };
      const posAct = POS_ACT_ALIAS[rawPosAct] || rawPosAct;
      let side = '';
      let dir = '';
      let sideText = '';
      if (posAct === 'trans_in' || posAct === 'transfer_in' || rawOp === 'trans_in' || rawOp === 'transfer_in') {
        side = 'transfer';
        dir = 'transfer_in';
        sideText = '转入';
      } else if (posAct === 'trans_out' || posAct === 'transfer_out' || rawOp === 'trans_out' || rawOp === 'transfer_out') {
        side = 'transfer';
        dir = 'transfer_out';
        sideText = '转出';
      } else if (posAct === 'transfer' || rawOp === 'transfer') {
        side = 'transfer';
        dir = 'transfer';
        sideText = '转账';
      } else if (rawOp === 'sell' || posAct === 'sell' || posAct === 'close' || posAct === 'reduce' || posAct === 'burn' || rawOp === 'burn') {
        side = 'sell';
        dir = 'sell';
        if (posAct === 'close') sideText = '清仓';
        else if (posAct === 'reduce') sideText = '减仓';
        else if (posAct === 'burn' || rawOp === 'burn') sideText = '销毁';
        else sideText = '卖出';
      } else if (rawOp === 'buy' || posAct === 'buy' || posAct === 'open' || posAct === 'add') {
        side = 'buy';
        dir = 'buy';
        if (posAct === 'open') sideText = '建仓';
        else if (posAct === 'add') sideText = '加仓';
        else sideText = '买入';
      } else {
        continue;
      }

      const rawUnit = unitForDebotChain(itemChain);
      const chainUnit = rawUnit === 'ELY/ETH' ? 'ELY' : (rawUnit || 'SOL');
      const rawBaseAmt = Number(tx.base_token_amount);
      const vol = Number(tx.volume);
      const natPrice = Number(tx.native_token_price);
      let amount = '—';
      let nativeAmount = null;
      let nativeUnit = '';
      if (Number.isFinite(rawBaseAmt) && rawBaseAmt > 0) {
        nativeUnit = compact(tx.base_token || '').toUpperCase() || chainUnit;
        nativeAmount = rawBaseAmt;
        amount = fmtTrackNum(rawBaseAmt) + ' ' + nativeUnit;
      } else if (Number.isFinite(vol) && vol > 0 && Number.isFinite(natPrice) && natPrice > 0) {
        nativeAmount = vol / natPrice;
        nativeUnit = chainUnit;
        amount = fmtTrackNum(nativeAmount) + ' ' + nativeUnit;
      } else if (Number.isFinite(vol) && vol > 0) {
        amount = formatCompactUsd(vol) || '—';
      }

      const price = Number(tx.price || 0);
      const rawSup = Number(tokMeta?.total_supply || 0);
      const dec = Number(tokMeta?.decimals || 0);
      const calcMc = (price > 0 && rawSup > 0) ? (price * (rawSup / Math.pow(10, dec >= 0 ? dec : 0))) : 0;
      const mcNum = Number(tx.mc || 0) || calcMc;
      const mc = (Number.isFinite(mcNum) && mcNum > 0) ? formatCompactUsd(mcNum) : '—';
      const tokMi = (tokMeta?.market_info && typeof tokMeta.market_info === 'object') ? tokMeta.market_info : (tokMeta || {});
      const rawPct24h = tokMi.percent_24h ?? tokMeta?.percent_24h ?? tx.percent_24h;
      let pct24hNum = parseApiRatioPct(rawPct24h);
      if (pct24hNum === null && typeof (tokMi.pct24h ?? tx.pct24h) === 'string' && String(tokMi.pct24h ?? tx.pct24h).trim().endsWith('%')) {
        pct24hNum = parsePct24hValue(tokMi.pct24h ?? tx.pct24h);
      }
      let pct24h = pct24hNum !== null ? formatPct24h(pct24hNum) : '';
      if (pct24hNum !== null || (Number.isFinite(mcNum) && mcNum > 0) || (Number.isFinite(price) && price > 0)) {
        const lpMeta = resolveTokenLaunchpad(tokMeta || tx, baseOrigin);
        if (cacheMetricsFromApi(itemChain, rawTok, mcNum, null, null, pct24hNum, price, lpMeta)) {
          const mk = buildMetricsKey(itemChain, rawTok);
          if (mk) touchedTrackMetrics.push(mk);
        }
      }
      if (!pct24h) {
        const cachedTok = getCachedTokenMetrics(itemChain, rawTok);
        if (cachedTok) {
          const cNum = Number.isFinite(cachedTok.pct24hNum) ? cachedTok.pct24hNum : parsePct24hValue(cachedTok.pct24h);
          if (cNum !== null && Number.isFinite(cNum)) {
            pct24hNum = cNum;
            pct24h = (typeof cachedTok.pct24h === 'string' && cachedTok.pct24h.trim()) ? cachedTok.pct24h.trim() : formatPct24h(cNum);
          }
        }
      }

      let pnl = '';
      let pnlDown = false;
      const pr = Number(tx.profit_rate);
      if (side === 'sell' && Number.isFinite(pr) && pr !== 0) {
        const pctInt = Math.round(pr * 100);
        if (pctInt !== 0) {
          pnl = (pctInt > 0 ? '+' : '') + pctInt + '%';
          pnlDown = pctInt < 0;
        }
      }

      const rawT = Number(tx.unix_time ?? tx.time ?? tx.timestamp ?? tx.ts) || 0;
      const ts = rawT > 0 ? (rawT > 1e12 ? rawT : rawT * 1000) : 0;
      const unixSec = ts > 0 ? Math.floor(ts / 1000) : 0;
      const time = ts > 0 ? formatTrackMMDDHHMMSS(ts) : '';
      const ago = unixSec > 0 ? formatAgeFromTimestamp(unixSec) : '';
      const symbol = compact(tokMeta?.symbol || tokMeta?.name || tx.token_symbol || tx.symbol || '') || shortAddr(rawTok);
      const rawTokLogo = tokMeta?.logo || tokMeta?.social_info?.logo || tx.logo || '';
      const tokenAvatar = unwrapImgUrl(rawTokLogo, baseOrigin)?.src || '';
      const href = buildDebotTokenHref(itemChain, rawTok, acctPrefix);
      const txHash = String(tx.tx || tx.tx_hash || tx.hash || tx.uuid || '');

      items.push({
        kind: 'track',
        chain: itemChain,
        time,
        ...(ts > 0 ? { ts } : {}),
        ago,
        maker,
        walletAddress: trader,
        makerColor,
        makerHref,
        walletAvatar,
        fromRemark: Boolean(remarkHit?.remark),
        kolName: rawKolName,
        pnl,
        pnlDown,
        side,
        dir,
        down: side === 'sell',
        sideText,
        amount,
        nativeAmount,
        nativeUnit: nativeUnit || chainUnit,
        symbol,
        tokenAvatar,
        mc,
        ...(pct24h ? { pct24h, pct24hNum, pctDown: pct24hNum < 0 } : {}),
        href,
        ...(txHash ? { txHash } : {})
      });
    }
    if (touchedTrackMetrics.length) {
      persistMetricsCache(false);
      emitMetricsUpdated(touchedTrackMetrics);
    }
    return { items, next: String(payload.data?.next || '') };
  }

  function parseOwnTokenWalletsPayload(payload, chainHint = 'solana', remarksMap = null, opts = {}) {
    const d = payload?.data;
    const arr = Array.isArray(d?.wallets)
      ? d.wallets
      : (Array.isArray(d?.list) ? d.list
        : (Array.isArray(d?.results) ? d.results
          : (Array.isArray(d) ? d
            : (Array.isArray(payload?.wallets) ? payload.wallets : (Array.isArray(payload) ? payload : null)))));
    if (!Array.isArray(arr)) return [];
    const resolvedRemarks = remarksMap || getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
    const baseOrigin = opts?.baseOrigin || ((typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai');
    const targetChain = normalizeDebotChainKey(chainHint || 'solana') || 'solana';
    const zh = isZh();
    const out = [];
    const seen = new Set();

    for (const w of arr) {
      if (!w || typeof w !== 'object') continue;
      const rawAddr = String(w.wallet || w.address || w.addr || w.wallet_address || '').trim();
      const cleanAddr = rawAddr.replace(/^\d+_/, '');
      if (!cleanAddr) continue;
      const wKey = cleanAddr.toLowerCase();
      if (seen.has(wKey)) continue;
      seen.add(wKey);

      const itemChain = normalizeDebotChainKey(w.chain || targetChain) || targetChain;
      const hit = resolveDeBotWalletRemark(cleanAddr, resolvedRemarks);
      const rawAlias = stripOuterRemarkBrackets(compact(w.remark || w.mark || w.alias || w.name || w.label || ''));
      const safeAlias = (rawAlias && !isGenericSmartWalletAlias(rawAlias) && !isTruncatedAddr(rawAlias)) ? rawAlias : '';
      const safeHitRemark = (hit?.remark && !isGenericSmartWalletAlias(hit.remark)) ? stripOuterRemarkBrackets(hit.remark) : '';
      const remark = safeHitRemark || safeAlias || shortAddr(cleanAddr);
      if (!remark || isGenericSmartWalletAlias(remark)) continue;

      const color = sanitizeCssColor(w.color || '') || hit?.color || '';
      const emoji = compact(w.emoji || hit?.emoji || '');
      const avatarRaw = w.avatar_url || w.avatar || w.logo || '';
      const avatar = (isValidWalletDataAvatar(avatarRaw)
        ? String(avatarRaw).trim()
        : (unwrapImgUrl(avatarRaw, baseOrigin)?.src || '')) || hit?.avatarUrl || '';

      const profit = (w.profit && typeof w.profit === 'object') ? w.profit : {};
      const buyVol = Number(profit.buy_volume ?? w.buy_volume ?? 0);
      const sellVol = Number(profit.sell_volume ?? w.sell_volume ?? 0);
      const buyTimes = Number(profit.buy_times ?? w.buy_times ?? 0);
      const sellTimes = Number(profit.sell_times ?? w.sell_times ?? 0);
      const lastTs = Number(profit.last_trade_time ?? w.last_trade_time ?? w.trade_time ?? w.timestamp ?? 0);
      const wTime = formatAgeFromTimestamp(lastTs);

      let action = compact(opts?.groupName || w.action || '');
      let amtText = '';
      if (Number.isFinite(buyVol) && buyVol > 0 && Number.isFinite(sellVol) && sellVol > 0) {
        action = zh ? `买${buyTimes || 1}/卖${sellTimes || 1}` : `B${buyTimes || 1}/S${sellTimes || 1}`;
        amtText = (zh ? '买' : 'B') + formatCompactUsd(buyVol) + '/' + (zh ? '卖' : 'S') + formatCompactUsd(sellVol);
      } else if (Number.isFinite(buyVol) && buyVol > 0) {
        action = zh ? (buyTimes > 1 ? `买${buyTimes}笔` : '买入') : (buyTimes > 1 ? `Buy ${buyTimes}` : 'Buy');
        amtText = '+' + formatCompactUsd(buyVol);
      } else if (Number.isFinite(sellVol) && sellVol > 0) {
        action = zh ? (sellTimes > 1 ? `卖${sellTimes}笔` : '卖出') : (sellTimes > 1 ? `Sell ${sellTimes}` : 'Sell');
        amtText = '-' + formatCompactUsd(sellVol);
      } else {
        const volNum = Number(w.volume ?? w.trade_volume ?? 0);
        const amtNum = Number(w.amount ?? w.trade_amount ?? 0);
        const natBal = Number(w.native_balance ?? 0);
        if (Number.isFinite(volNum) && volNum > 0) {
          amtText = formatCompactUsd(volNum);
        } else if (Number.isFinite(amtNum) && amtNum > 0) {
          amtText = String(Number(amtNum.toPrecision(3)));
        } else if (Number.isFinite(natBal) && natBal > 0) {
          const unit = unitForDebotChain(itemChain);
          amtText = (String(Number(natBal.toPrecision(3))) + (unit ? ' ' + unit : '')).trim();
        }
      }

      out.push({
        remark,
        address: cleanAddr,
        href: '/address/' + encodeURIComponent(itemChain) + '/' + encodeURIComponent(cleanAddr),
        avatar,
        color,
        ...(emoji ? { emoji } : {}),
        action,
        time: wTime,
        ...(Number.isFinite(lastTs) && lastTs > 0 ? { ts: lastTs } : {}),
        amount: amtText,
        inflow: '',
        buySell: ''
      });
    }
    return out;
  }

  function getCachedOwnTokenWallets(chain, addr) {
    const key = buildMetricsKey(chain, addr);
    if (!key) return null;
    const hit = ownTokenWalletsCache.get(key);
    if (!hit) return null;
    const ttl = Number(hit.ttl) > 0
      ? Number(hit.ttl)
      : (Array.isArray(hit.wallets) && hit.wallets.length === 0 ? OWN_WALLETS_EMPTY_TTL_MS : OWN_WALLETS_TTL_MS);
    if (Date.now() - (Number(hit.ts) || 0) >= ttl) {
      ownTokenWalletsCache.delete(key);
      return null;
    }
    return hit.wallets;
  }

  function mergeOwnWalletEntries(primaryList, secondaryList = [], remarksMap = null) {
    const out = [];
    const byAddr = new Map();
    const pushEntry = (w, fromSecondary = false) => {
      if (!w || typeof w !== 'object') return;
      const cleanAddr = String(w.address || extractWalletAddr(w.href || '') || '').trim().replace(/^\d+_/, '');
      if (!cleanAddr) return;
      const hit = remarksMap ? resolveDeBotWalletRemark(cleanAddr, remarksMap) : null;
      if (fromSecondary && remarksMap && (!hit || isGenericSmartWalletAlias(hit.remark))) return;
      const remark = stripOuterRemarkBrackets(hit?.remark || w.remark || '');
      if (!remark || isGenericSmartWalletAlias(remark)) return;
      const k = cleanAddr.toLowerCase();
      const prev = byAddr.get(k);
      if (!prev) {
        const entry = {
          remark,
          address: cleanAddr,
          href: w.href || '',
          avatar: w.avatar || hit?.avatarUrl || '',
          color: hit?.color || sanitizeCssColor(w.color || ''),
          ...(w.emoji || hit?.emoji ? { emoji: w.emoji || hit?.emoji } : {}),
          action: w.action || '',
          time: w.time || '',
          ...(Number(w.ts) > 0 ? { ts: Number(w.ts) } : {}),
          amount: w.amount || '',
          inflow: w.inflow || '',
          buySell: w.buySell || ''
        };
        byAddr.set(k, entry);
        out.push(entry);
      } else {
        if (!prev.avatar && (w.avatar || hit?.avatarUrl)) prev.avatar = w.avatar || hit?.avatarUrl;
        if (!prev.color && (hit?.color || w.color)) prev.color = hit?.color || sanitizeCssColor(w.color || '');
        if (!prev.emoji && (w.emoji || hit?.emoji)) prev.emoji = w.emoji || hit?.emoji;
        if (!prev.amount && w.amount) prev.amount = w.amount;
        if (!prev.time && w.time) prev.time = w.time;
        if (Number(w.ts) > Number(prev.ts || 0)) prev.ts = Number(w.ts);
        if (!prev.action && w.action) prev.action = w.action;
      }
    };
    for (const w of Array.isArray(primaryList) ? primaryList : []) pushEntry(w, false);
    for (const w of Array.isArray(secondaryList) ? secondaryList : []) pushEntry(w, true);
    return out;
  }

  async function fetchSingleTokenOwnWallets(chain, addr, walletGroups, remarks, opts = {}, passState = null) {
    const cleanAddr = String(addr || '').trim().replace(/^\d+_/, '');
    const ch = normalizeDebotChainKey(chain || 'solana') || 'solana';
    const key = buildMetricsKey(ch, cleanAddr);
    if (!key) return { wallets: null, rateLimited: false };
    if (!opts?.force) {
      const cached = getCachedOwnTokenWallets(ch, cleanAddr);
      if (cached !== null) return { wallets: cached, rateLimited: false };
    }
    if (ownTokenWalletsInFlight.has(key) && !opts?.force) return ownTokenWalletsInFlight.get(key);
    if (!hasFetchImpl(opts)) return { wallets: null, rateLimited: false };
    if (passState?.rateLimited || isMonitorOwnWalletsCoolingDown(opts)) {
      if (passState) passState.rateLimited = true;
      return { wallets: null, rateLimited: true };
    }

    const baseOrigin = opts?.baseOrigin || ((typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai');
    const promise = (async () => {
      const groupTargets = (Array.isArray(walletGroups) ? walletGroups : []).slice(0, 6);
      const endpoints = [
        {
          url: `/api/wallet/remark/wallets/token/wallets?chain=${encodeURIComponent(ch)}&token=${encodeURIComponent(cleanAddr)}`,
          source: 'remark',
          groupName: ''
        },
        ...groupTargets.map(g => ({
          url: `/api/wallet/track/token/wallets?chain=${encodeURIComponent(ch)}&token=${encodeURIComponent(cleanAddr)}&group_id=${encodeURIComponent(g.groupId)}`,
          source: 'track',
          groupName: g.groupName || ''
        }))
      ];
      let tokenRateLimited = false;
      const reqs = endpoints.map(ep => withOwnWalletConcurrencySlot(async () => {
        if (tokenRateLimited || passState?.rateLimited || isMonitorOwnWalletsCoolingDown(opts)) {
          tokenRateLimited = true;
          return { res: { ok: false, status: 429, reason: 'cooldown', json: null }, source: ep.source, groupName: ep.groupName };
        }
        const res = await fetchJsonWithTimeout(ep.url, opts);
        if (res?.status === 429) {
          tokenRateLimited = true;
          monitorOwnWalletsCooldownUntil = Date.now() + OWN_WALLETS_COOLDOWN_MS;
          if (passState) passState.rateLimited = true;
        }
        return { res, source: ep.source, groupName: ep.groupName };
      }));
      const settled = await Promise.all(reqs);
      let hadAnyOk = false;
      let hadRateLimit = tokenRateLimited;
      const collected = [];
      for (const partRes of settled) {
        if (partRes?.res?.status === 429) {
          hadRateLimit = true;
          continue;
        }
        if (!partRes?.res?.ok || !partRes.res.json) continue;
        hadAnyOk = true;
        const parsed = parseOwnTokenWalletsPayload(partRes.res.json, ch, remarks, {
          baseOrigin,
          source: partRes.source,
          groupName: partRes.groupName
        });
        for (const w of parsed) collected.push(w);
      }
      if (hadRateLimit) {
        const until = Date.now() + OWN_WALLETS_COOLDOWN_MS;
        if (until > monitorOwnWalletsCooldownUntil) monitorOwnWalletsCooldownUntil = until;
        if (passState) passState.rateLimited = true;
        const partial = collected.length ? mergeOwnWalletEntries(collected, [], remarks) : null;
        return { wallets: partial && partial.length ? partial : null, rateLimited: true };
      }
      if (!hadAnyOk) return { wallets: null, rateLimited: false };
      const merged = mergeOwnWalletEntries(collected, [], remarks);
      ownTokenWalletsCache.set(key, {
        wallets: merged,
        ts: Date.now(),
        ttl: merged.length ? OWN_WALLETS_TTL_MS : OWN_WALLETS_EMPTY_TTL_MS
      });
      return { wallets: merged, rateLimited: false };
    })().catch(() => ({ wallets: null, rateLimited: false })).finally(() => {
      ownTokenWalletsInFlight.delete(key);
    });

    ownTokenWalletsInFlight.set(key, promise);
    return promise;
  }

  async function enrichMonitorOwnWallets(items, chainHint = 'solana', opts = {}) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length || !hasFetchImpl(opts)) return list;
    const maxTokens = Number(opts?.maxTokens) > 0 ? Number(opts.maxTokens) : 16;
    const targets = list.slice(0, maxTokens);
    let dirty = false;
    let flushTimer = 0;
    const emitBatch = () => {
      if (!dirty) return;
      dirty = false;
      try { opts?.onBatch?.(list); } catch {}
    };
    const scheduleBatchEmit = () => {
      dirty = true;
      if (typeof opts?.onBatch !== 'function') return;
      if (flushTimer) return;
      flushTimer = setTimeout(() => {
        flushTimer = 0;
        emitBatch();
      }, 120);
      if (typeof flushTimer?.unref === 'function') flushTimer.unref();
    };
    const applyOwnWalletsToItem = (item, ownWallets, remarksMap) => {
      const prevWallets = Array.isArray(item.wallets) ? item.wallets : [];
      const nextWallets = mergeOwnWalletEntries(ownWallets, prevWallets, remarksMap);
      const prevSig = JSON.stringify(prevWallets);
      const nextSig = JSON.stringify(nextWallets);
      if (prevSig !== nextSig) {
        if (nextWallets.length) item.wallets = nextWallets;
        else delete item.wallets;
        scheduleBatchEmit();
      }
    };

    const initialRemarks = opts?.remarksMap || getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
    const uncachedEntries = [];
    for (const item of targets) {
      if (!item || typeof item !== 'object') continue;
      const parsed = parseTokenHref(item.href || '', chainHint);
      const ch = normalizeDebotChainKey(item.chain || parsed.chain || chainHint || 'solana') || 'solana';
      const addr = String(item.address || parsed.addr || '').trim().replace(/^\d+_/, '');
      if (!addr) continue;
      if (!opts?.force) {
        const cached = getCachedOwnTokenWallets(ch, addr);
        if (cached !== null) {
          applyOwnWalletsToItem(item, cached, initialRemarks);
          continue;
        }
      }
      uncachedEntries.push({ item, ch, addr });
    }

    if (!uncachedEntries.length || isMonitorOwnWalletsCoolingDown(opts)) {
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = 0;
      }
      emitBatch();
      return list;
    }

    const [walletGroups] = await Promise.all([
      ensureWalletGroupsLoaded(opts).catch(() => []),
      ensureWalletRemarksLoaded(opts).catch(() => remarkApiMap)
    ]);
    if (isMonitorOwnWalletsCoolingDown(opts)) {
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = 0;
      }
      emitBatch();
      return list;
    }

    const remarks = opts?.remarksMap || getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
    const useInterBatchDelay = uncachedEntries.length > 4 && typeof fetch === 'function' && typeof setTimeout === 'function';
    const passState = { rateLimited: false };
    const batchSize = MAX_OWN_WALLETS_CONCURRENCY;
    for (let i = 0; i < uncachedEntries.length; i += batchSize) {
      if (passState.rateLimited || isMonitorOwnWalletsCoolingDown(opts)) break;
      const batch = uncachedEntries.slice(i, i + batchSize);
      const batchResults = await Promise.all(batch.map(async entry => {
        const res = await fetchSingleTokenOwnWallets(entry.ch, entry.addr, walletGroups, remarks, opts, passState);
        return { entry, res };
      }));
      for (const { entry, res } of batchResults) {
        if (res?.rateLimited) passState.rateLimited = true;
        if (Array.isArray(res?.wallets)) {
          applyOwnWalletsToItem(entry.item, res.wallets, remarks);
        }
      }
      if (passState.rateLimited || isMonitorOwnWalletsCoolingDown(opts)) break;
      if (useInterBatchDelay && i + batchSize < uncachedEntries.length) {
        await sleepPacing(OWN_WALLETS_PACING_MS);
      }
    }
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = 0;
    }
    emitBatch();
    return list;
  }

  function parseFavGroupListPayload(payload) {
    const arr = Array.isArray(payload?.data)
      ? payload.data
      : (Array.isArray(payload?.data?.list) ? payload.data.list : (Array.isArray(payload?.data?.groups) ? payload.data.groups : null));
    if (!Array.isArray(arr)) return null;
    return arr
      .filter(g => g && typeof g === 'object' && (g.group_id !== undefined && g.group_id !== null))
      .map(g => ({
        groupId: String(g.group_id),
        groupName: compact(g.group_name || ''),
        type: g.type
      }));
  }

  function parseFavRankApiPayload(payload, chainHint = 'solana', baseOrigin = 'https://debot.ai') {
    if (!payload || typeof payload !== 'object') return null;
    const d = payload.data;
    if (d === null) return [];
    const arr = Array.isArray(d)
      ? d
      : (Array.isArray(d?.list) ? d.list
        : (Array.isArray(d?.tokens) ? d.tokens
          : (Array.isArray(d?.items) ? d.items
            : (Array.isArray(d?.ranks) ? d.ranks : null))));
    if (!Array.isArray(arr)) return null;
    const acctPrefix = getCurrentAcctPrefix();
    const targetNorm = normalizeDebotChainKey(chainHint) || 'solana';
    const fallbackChain = targetNorm !== 'all' ? targetNorm : (normalizeDebotChainKey(activeChain || 'solana') || 'solana');
    const out = [];
    const byKey = new Map();

    for (const entry of arr) {
      if (!entry || typeof entry !== 'object') continue;
      const raw = (entry.token_info && typeof entry.token_info === 'object') ? { ...entry.token_info, ...entry } : entry;
      const addr = String(raw.address || raw.token || raw.token_address || '').trim().replace(/^\d+_/, '');
      if (!addr) continue;
      const itemChain = normalizeDebotChainKey(raw.chain || fallbackChain) || fallbackChain;
      const dedupeKey = itemChain + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);

      const rawAdded = Number(raw.added_time ?? raw.addedTime ?? raw.add_time ?? entry.added_time ?? entry.addedTime ?? 0);
      const addedTime = (Number.isFinite(rawAdded) && rawAdded > 0)
        ? (rawAdded > 1e12 ? Math.floor(rawAdded / 1000) : rawAdded)
        : 0;

      const existing = byKey.get(dedupeKey);
      if (existing) {
        if (addedTime > (existing.addedTime || 0)) existing.addedTime = addedTime;
        continue;
      }

      const mi = (raw.market_info && typeof raw.market_info === 'object') ? raw.market_info : {};
      const symbol = compact(raw.symbol || raw.token_symbol || raw.name || '') || shortAddr(addr);
      const avatar = unwrapImgUrl(raw.logo || raw.icon || '', baseOrigin)?.src || '';
      const createTs = Number(raw.creation_timestamp) || 0;
      const age = formatAgeFromTimestamp(createTs);

      let mcNum = Number(mi.mkt_cap ?? mi.market_cap ?? mi.mc ?? raw.mkt_cap ?? raw.market_cap ?? raw.mc ?? 0);
      if (!(Number.isFinite(mcNum) && mcNum > 0)) {
        const price = Number(mi.price ?? raw.price ?? 0);
        const rawSupply = Number(raw.total_supply ?? mi.total_supply ?? 0);
        const decimals = Number(raw.decimals ?? 0);
        if (Number.isFinite(price) && price > 0 && Number.isFinite(rawSupply) && rawSupply > 0) {
          const supply = (rawSupply > 1e15 && Number.isFinite(decimals) && decimals > 0)
            ? (rawSupply / Math.pow(10, decimals))
            : rawSupply;
          if (Number.isFinite(supply) && supply > 0) mcNum = price * supply;
        }
      }
      const mc = Number.isFinite(mcNum) && mcNum > 0 ? formatCompactUsd(mcNum) : '';

      const pct5mNum = parseApiRatioPct(mi.percent_5m ?? raw.percent_5m ?? raw.percent5m);
      const pct1hNum = parseApiRatioPct(mi.percent_1h ?? raw.percent_1h ?? raw.percent1h);
      let pct24hNum = parseApiRatioPct(mi.percent_24h ?? raw.percent_24h ?? raw.percent24h);
      if (pct24hNum === null) {
        const fb = extractPct24hFromItem(raw);
        if (fb.pct) pct24hNum = parsePct24hValue(fb.pct);
      }

      const pct5m = pct5mNum !== null ? formatPct24h(pct5mNum) : '';
      const pct1h = pct1hNum !== null ? formatPct24h(pct1hNum) : '';
      const pct24h = pct24hNum !== null ? formatPct24h(pct24hNum) : '';
      const primaryPct = pct24h || pct1h || pct5m || '';
      const price = Number(mi.price ?? raw.price ?? mi.price_usd ?? raw.price_usd ?? mi.usd_price ?? raw.usd_price ?? 0);
      const priceStr = Number.isFinite(price) && price > 0 ? formatCompactPriceUsd(price) : '';
      const lp = resolveTokenLaunchpad(raw, baseOrigin);
      cacheMetricsFromApi(itemChain, addr, mcNum, pct5mNum, pct1hNum, pct24hNum, price, lp);

      const item = {
        kind: 'token',
        chain: itemChain,
        address: addr,
        title: symbol,
        avatar,
        ...(lp.launchpad ? { launchpad: lp.launchpad } : {}),
        ...(lp.launchpadIcon ? { launchpadIcon: lp.launchpadIcon } : {}),
        age,
        ...(createTs > 0 ? { creationTimestamp: createTs } : {}),
        ...(addedTime > 0 ? { addedTime } : {}),
        mc,
        ...(Number.isFinite(mcNum) && mcNum > 0 ? { mcNum } : {}),
        ...(priceStr ? { price: priceStr, priceNum: price } : {}),
        value: primaryPct,
        pct: pct24h || primaryPct || '',
        ...(pct5m ? { pct5m, pct5mNum } : {}),
        ...(pct1h ? { pct1h, pct1hNum } : {}),
        ...(pct24h ? { pct24h, pct24hNum } : {}),
        down: Boolean(primaryPct && primaryPct.startsWith('-')),
        pctDown: Boolean((pct24h || primaryPct) && (pct24h || primaryPct).startsWith('-')),
        href: buildDebotTokenHref(itemChain, addr, acctPrefix)
      };
      syncItemPeriodMaps(item);
      const cachedM = getCachedTokenMetrics(itemChain, addr);
      if (cachedM) applyMetricsToTokenItem(item, cachedM);
      byKey.set(dedupeKey, item);
      out.push(item);
    }
    if (out.some(it => (it.addedTime || 0) > 0)) {
      out.sort((a, b) => (b.addedTime || 0) - (a.addedTime || 0));
    }
    persistMetricsCache();
    return filterFavTombstonedItems(out, fallbackChain).slice(0, 60);
  }

  function extractGroupIdsFromRaw(rawVal) {
    const out = [];
    const seen = new Set();
    const pushId = v => {
      const s = String(v ?? '').trim();
      if (!s || /^(?:null|undefined|true|false)$/i.test(s) || !/^[a-z0-9_-]{1,32}$/i.test(s)) return;
      if (!seen.has(s)) { seen.add(s); out.push(s); }
    };
    const walk = val => {
      if (val === null || val === undefined || typeof val === 'boolean') return;
      if (typeof val === 'number') {
        if (Number.isFinite(val)) pushId(val);
        return;
      }
      if (Array.isArray(val)) {
        for (const el of val) walk(el);
        return;
      }
      if (typeof val === 'object') {
        const direct = val.group_id ?? val.groupId ?? val.id;
        if (direct !== undefined && direct !== null) pushId(direct);
        if (Array.isArray(val.list)) walk(val.list);
        if (Array.isArray(val.groups)) walk(val.groups);
        if (Array.isArray(val.selected)) walk(val.selected);
        if (Array.isArray(val.groupIds)) walk(val.groupIds);
        if (Array.isArray(val.group_ids)) walk(val.group_ids);
        if (Array.isArray(val.ids)) walk(val.ids);
        if (val.value !== undefined) walk(val.value);
        return;
      }
      const s = String(val).trim();
      if (!s) return;
      if (s.startsWith('[') || s.startsWith('{') || s.startsWith('"')) {
        try { walk(JSON.parse(s)); return; } catch {}
      }
      for (const tok of s.split(/[,;\s]+/)) pushId(tok);
    };
    walk(rawVal);
    return out;
  }

  function readLocalFavGroupIds(storage) {
    const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return [];
    const keysToRead = new Set(['favorite_list', 'follow_favorite_token_group_selection']);
    try {
      if (typeof store.length === 'number' && typeof store.key === 'function') {
        for (let i = 0; i < store.length; i++) {
          const k = store.key(i);
          if (k && (k === 'favorite_list' || k.startsWith('follow_favorite_token_group_selection'))) {
            keysToRead.add(k);
          }
        }
      }
    } catch {}
    try {
      for (const k of Object.keys(store)) {
        if (k === 'favorite_list' || k.startsWith('follow_favorite_token_group_selection')) keysToRead.add(k);
      }
    } catch {}
    try {
      for (const uk of ['user_info', 'userInfo', 'user', 'uid', 'userId', 'account_info']) {
        const rawUser = typeof store.getItem === 'function' ? store.getItem(uk) : store[uk];
        if (!rawUser) continue;
        let uid = '';
        if (/^\d{3,16}$/.test(String(rawUser).trim())) uid = String(rawUser).trim();
        else {
          try {
            const uObj = JSON.parse(String(rawUser));
            uid = String(uObj?.user_id ?? uObj?.uid ?? uObj?.id ?? uObj?.data?.user_id ?? '').trim();
          } catch {}
        }
        if (uid) keysToRead.add('follow_favorite_token_group_selection:' + uid);
      }
    } catch {}

    const out = [];
    const seen = new Set();
    for (const k of keysToRead) {
      let raw = null;
      try {
        raw = typeof store.getItem === 'function' ? store.getItem(k) : store[k];
      } catch { raw = null; }
      if (!raw) continue;
      for (const id of extractGroupIdsFromRaw(raw)) {
        if (!seen.has(id)) { seen.add(id); out.push(id); }
      }
    }
    return out;
  }

  function mergeFavGroups(primaryGroups, secondaryGroups) {
    const out = [];
    const seen = new Set();
    for (const list of [primaryGroups, secondaryGroups]) {
      for (const g of Array.isArray(list) ? list : []) {
        if (!g || !g.groupId || seen.has(g.groupId)) continue;
        seen.add(g.groupId);
        out.push(g);
      }
    }
    return out;
  }

  async function ensureFavGroupsLoaded(opts = {}) {
    const now = Date.now();
    if (!opts?.force && favGroupsCache && now - favGroupsCacheTs < FAV_GROUPS_TTL_MS) {
      return { ok: true, groups: favGroupsCache };
    }
    if (!hasFetchImpl(opts)) {
      return favGroupsCache ? { ok: true, groups: favGroupsCache } : { ok: false, reason: 'no_fetch', groups: [] };
    }
    if (favGroupsInFlight && !opts?.force) return favGroupsInFlight;
    favGroupsInFlight = (async () => {
      const [selfRes, tokRes] = await Promise.all([
        fetchJsonWithTimeout('/api/self-select/token/group/list', opts).catch(() => ({ ok: false, reason: 'network' })),
        fetchJsonWithTimeout('/api/token/group/list', opts).catch(() => ({ ok: false, reason: 'network' }))
      ]);
      const selfParsed = selfRes?.ok ? parseFavGroupListPayload(selfRes.json) : null;
      const tokParsed = tokRes?.ok ? parseFavGroupListPayload(tokRes.json) : null;
      if (selfParsed === null && tokParsed === null) {
        if (!selfRes?.ok && !tokRes?.ok) {
          const firstErr = tokRes?.status ? tokRes : (selfRes || tokRes || {});
          return { ok: false, status: firstErr.status, code: firstErr.code, reason: firstErr.reason || 'group_list_failed', groups: [] };
        }
        return { ok: true, groups: [], unrecognized: true };
      }
      const merged = mergeFavGroups(selfParsed, tokParsed);
      favGroupsCache = merged;
      favGroupsCacheTs = Date.now();
      persistGroupCache(FAV_GROUPS_LS_KEY, merged, 'groups');
      return { ok: true, groups: merged };
    })().finally(() => {
      favGroupsInFlight = null;
    });
    return favGroupsInFlight;
  }

  const apiKeyForScope = (chain, feedKey) => {
    const base = feedBaseKey(feedKey);
    return base === 'twitter' ? ('all:' + String(feedKey || 'twitter_all')) : ((chain || 'solana') + ':' + base);
  };

  function collectNumericGroupIds(...lists) {
    const out = [];
    const seen = new Set();
    for (const arr of lists) {
      for (const rawId of Array.isArray(arr) ? arr : []) {
        const numId = Number(rawId);
        if (!Number.isInteger(numId) || numId <= 0 || seen.has(numId)) continue;
        seen.add(numId);
        out.push(numId);
      }
    }
    return out;
  }

  function mergeFavRankResponses(rankResponses, groupIdsOrdered, chain, baseOrigin) {
    const merged = [];
    const byKey = new Map();
    let anyOk = false;
    let anyRecognized = false;
    let rawEntryCount = 0;
    let firstErr = null;
    for (const r of rankResponses) {
      if (!r?.ok) {
        if (!firstErr) firstErr = r;
        continue;
      }
      anyOk = true;
      const rawData = r.json?.data;
      const rawArr = Array.isArray(rawData) ? rawData : (rawData?.list || rawData?.tokens || rawData?.items || rawData?.ranks || []);
      if (Array.isArray(rawArr)) rawEntryCount += rawArr.length;
      const parsed = parseFavRankApiPayload(r.json, chain, baseOrigin);
      if (parsed === null) continue;
      anyRecognized = true;
      for (const it of parsed) {
        const p = parseTokenHref(it.href, chain);
        const k = p.key || it.address || it.title;
        if (!k) continue;
        const prev = byKey.get(k);
        if (!prev) {
          byKey.set(k, it);
          merged.push(it);
        } else {
          if ((it.addedTime || 0) > (prev.addedTime || 0)) prev.addedTime = it.addedTime;
          if ((it.creationTimestamp || 0) > 0 && !prev.creationTimestamp) {
            prev.creationTimestamp = it.creationTimestamp;
            if (!prev.age && it.age) prev.age = it.age;
          }
          if (!prev.mc && it.mc) {
            prev.mc = it.mc;
            if (it.mcNum) prev.mcNum = it.mcNum;
          }
          if (!prev.price && it.price) {
            prev.price = it.price;
            if (it.priceNum) prev.priceNum = it.priceNum;
          }
          if (!prev.launchpad && it.launchpad) prev.launchpad = it.launchpad;
          if (!prev.launchpadIcon && it.launchpadIcon) prev.launchpadIcon = it.launchpadIcon;
          if (!prev.avatar && it.avatar) prev.avatar = it.avatar;
        }
      }
    }
    if (!anyOk) return { ok: false, reason: firstErr?.reason || 'rank_failed', status: firstErr?.status, code: firstErr?.code, items: [] };
    if (!anyRecognized) return { ok: false, reason: 'unrecognized_rank_shape', items: [] };
    if (merged.some(it => (it.addedTime || 0) > 0)) {
      merged.sort((a, b) => (b.addedTime || 0) - (a.addedTime || 0));
    }
    const items = filterFavTombstonedItems(filterItemsByDebotChain(merged, chain), chain).slice(0, 60);
    return { ok: true, items, groupIds: groupIdsOrdered, hadRawEntries: rawEntryCount > 0 };
  }

  function raceTimeout(promise, ms) {
    let timer = 0;
    return Promise.race([
      promise,
      new Promise(resolve => {
        timer = setTimeout(() => resolve('__timeout__'), ms);
        if (typeof timer?.unref === 'function') timer.unref();
      })
    ]).finally(() => {
      if (timer) clearTimeout(timer);
    });
  }

  async function fetchDeBotFeedViaApi(feedKey, targetChain, opts = {}) {
    const base = feedBaseKey(feedKey);
    if (!API_FEED_SET.has(base)) return { ok: false, fallback: true, reason: 'unsupported_feed' };
    if (!hasFetchImpl(opts)) return { ok: false, fallback: true, reason: 'no_fetch' };
    const rawTargetLower = String(targetChain || '').trim().toLowerCase();
    const chain = base === 'twitter'
      ? 'all'
      : ((rawTargetLower === 'all' && (base === 'track' || base === 'fav'))
        ? 'all'
        : (normalizeDebotChainKey((rawTargetLower === 'all' ? activeChain : targetChain) || activeChain || 'solana') || 'solana'));
    const page = Math.max(1, Number(opts?.page) || 1);
    const cursor = opts?.cursor ? String(opts.cursor) : '';
    const subTag = base === 'twitter' ? String(feedKey || 'twitter_all') : base;
    const scopeKey = chain + ':' + subTag + (page > 1 ? ':p' + page : '') + (cursor ? ':c:' + cursor.slice(0, 24) : '');
    if (apiInFlight.has(scopeKey) && !opts?.force && !opts?.bypassInFlight) {
      return apiInFlight.get(scopeKey);
    }
    const mySeq = ++apiReqSeq;
    const isFreshSnapshotReq = !cursor && page === 1;
    const finishSnapshot = resObj => {
      if (isFreshSnapshotReq) {
        const latestSeq = apiLatestCompletedSeq.get(scopeKey) || 0;
        if (mySeq < latestSeq) return { ok: true, superseded: true };
        apiLatestCompletedSeq.set(scopeKey, mySeq);
      }
      return resObj;
    };

    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
    const run = (async () => {
      if (base === 'twitter') {
        const apiKey = apiKeyForScope(chain, feedKey);
        const encCursor = encodeURIComponent(cursor);
        const encTypes = encodeURIComponent(TWITTER_TIMELINE_TYPES);
        let url = '';
        if (feedKey === 'twitter_rec') {
          url = `/api/social/twitter/hot/timeline?cursor=${encCursor}&limit=20&platform=&tw_types=${encTypes}`;
        } else {
          const cachedSubs = (!opts?.force && Array.isArray(twitterSubsCache) && Date.now() - twitterSubsCacheTs < TWITTER_SUBS_TTL_MS)
            ? twitterSubsCache
            : null;
          let configIds = null;
          if (cachedSubs && (feedKey !== 'twitter_mine' || cachedSubs.length > 0)) {
            configIds = cachedSubs;
            if (!twitterSubsInFlight) ensureTwitterSubsLoaded(opts).catch(() => null);
          } else {
            configIds = await ensureTwitterSubsLoaded(opts).catch(() => null);
          }
          if (feedKey === 'twitter_mine' && Array.isArray(configIds) && configIds.length === 0) {
            apiLastFetchedAt.set(apiKey, Date.now());
            clearApiFallback(scopeIdFor('all', feedKey));
            return { ok: true, items: [], next: '', hasMore: false, noSubs: true, chain: 'all' };
          }
          const cidParam = encodeURIComponent(Array.isArray(configIds) ? configIds.join('|') : '');
          url = feedKey === 'twitter_mine'
            ? `/api/social/twitter/timeline?config_ids=${cidParam}&cursor=${encCursor}&custom_tag=&limit=20&platform=&tw_types=${encTypes}`
            : `/api/social/twitter/all/timeline?config_ids=${cidParam}&cursor=${encCursor}&limit=20&platform=&tw_types=${encTypes}`;
        }
        const res = await fetchJsonWithTimeout(url, opts);
        if (!res.ok) return { ok: false, fallback: true, status: res.status, code: res.code, reason: res.reason };
        const parsed = parseTwitterTimelineApiPayload(res.json, activeChain || 'solana', baseOrigin, opts?.storage);
        if (!parsed) return { ok: false, fallback: true, reason: 'unrecognized_twitter_shape' };
        if (!cursor) {
          apiLastFetchedAt.set(apiKey, Date.now());
          clearApiFallback(scopeIdFor('all', feedKey));
        }
        return finishSnapshot({ ok: true, items: parsed.items.slice(0, 300), next: parsed.next || '', hasMore: parsed.hasMore, chain: 'all' });
      }

      if (base === 'track') {
        const isAll = chain === 'all';
        const chains = isAll ? [...DEBOT_SUPPORTED_CHAINS] : [chain];
        const forceMeta = Boolean(opts?.force || opts?.forceGroups);
        const localGroups = readLocalTrackGroupIds(opts?.storage);
        const cachedApiIds = (!forceMeta && Array.isArray(walletGroupsCache)) ? walletGroupsCache.map(g => g.groupId) : [];
        let groupsResolved = false;
        let resolvedGroupsList = null;
        const groupsPromise = ensureWalletGroupsLoaded(forceMeta ? { ...opts, force: true } : opts)
          .catch(() => walletGroupsCache || [])
          .then(g => {
            groupsResolved = true;
            resolvedGroupsList = Array.isArray(g) ? g : (Array.isArray(walletGroupsCache) ? walletGroupsCache : []);
            return resolvedGroupsList;
          });
        const remarksPromise = ensureWalletRemarksLoaded(forceMeta ? { ...opts, force: true } : opts).catch(() => remarkApiMap);

        // Wait up to 35ms for group/list normally, or 1200ms when force/forceGroups is set
        await raceTimeout(groupsPromise, forceMeta ? 1200 : 35);
        const groupsSettledBeforePost = groupsResolved;
        const resolvedGroups = Array.isArray(resolvedGroupsList) ? resolvedGroupsList : (Array.isArray(walletGroupsCache) ? walletGroupsCache : []);
        const groupIds = collectNumericGroupIds(resolvedGroups.map(g => g.groupId), cachedApiIds, localGroups);
        const postBody = gIds => ({
          ...(gIds.length ? { group_ids: gIds } : {}),
          platform: ['fomo', 'pumpfun', 'gmgn', 'debot'],
          chains,
          op: ['buy', 'sell', 'trans_in', 'trans_out', 'burn', 'open', 'add', 'reduce', 'close'],
          ...(cursor ? { next: cursor } : {})
        });
        let res = await fetchJsonWithTimeout('/api/wallet/track/transactions', { ...opts, method: 'POST', body: postBody(groupIds) });
        if (!res.ok) return { ok: false, fallback: true, status: res.status, code: res.code, reason: res.reason };
        // Give in-flight remarks a 25ms grace after tx returns so cached/mock remarks apply on first paint
        await raceTimeout(remarksPromise, 25);
        const remarks = opts?.remarksMap || getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
        let parsed = parseTrackTransactionsApiPayload(res.json, chain, remarks, baseOrigin);
        if (!parsed) return { ok: false, fallback: true, reason: 'unrecognized_shape' };

        const runLateGroupRetry = async (lateGroups, backgroundMerge = false) => {
          if (!Array.isArray(lateGroups)) return null;
          const fullIds = collectNumericGroupIds(lateGroups.map(g => g.groupId), localGroups);
          if (!fullIds.some(id => !groupIds.includes(id))) return null;
          const res2 = await fetchJsonWithTimeout('/api/wallet/track/transactions', { ...opts, method: 'POST', body: postBody(fullIds) });
          if (!res2.ok) return null;
          const parsed2 = parseTrackTransactionsApiPayload(res2.json, chain, opts?.remarksMap || getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null), baseOrigin);
          if (!parsed2) return null;
          const items2 = isAll ? parsed2.items : filterItemsByDebotChain(parsed2.items, chain);
          if (backgroundMerge && items2.length > 0) {
            const scopeKey = scopeIdFor(chain, feedKey);
            clearApiFallback(scopeKey);
            feedEmptyMsg.delete(scopeKey);
            const prev = getCache(chain, feedKey) || [];
            const merged = mergeStreamItems(prev, items2, cacheCapForFeed(feedKey), isAll ? {} : { chain });
            saveCache(chain, feedKey, merged.items);
            if (isDomConnected(dock) && !opts?.background) {
              syncViewsForScope(feedKey, chain, merged.items, '', merged.newKeys);
              syncFooterForScope(feedKey, chain);
            }
          }
          return { parsed2, items2 };
        };

        // If group/list finished slow (>35ms) and had extra groups, retry with full group_ids
        if (!cursor && !opts?.force && !groupsSettledBeforePost) {
          if (parsed.items.length === 0) {
            const lateGroups = await raceTimeout(groupsPromise, 1200);
            const retried = await runLateGroupRetry(lateGroups, false).catch(() => null);
            if (retried?.parsed2) parsed = retried.parsed2;
          } else {
            raceTimeout(groupsPromise, 1200).then(lateGroups => {
              if (lateGroups === '__timeout__') return;
              return runLateGroupRetry(lateGroups, true);
            }).catch(() => {});
          }
        }

        const items = isAll ? parsed.items : filterItemsByDebotChain(parsed.items, chain);
        let trackedCount = null;
        if (!cursor && items.length === 0 && !isAll) {
          trackedCount = await fetchDeBotTrackWalletCount(chain, opts).catch(() => null);
        }
        if (!cursor) {
          apiLastFetchedAt.set(apiKeyForScope(chain, feedKey), Date.now());
          clearApiFallback(scopeIdFor(chain, feedKey));
        }
        return finishSnapshot({ ok: true, items: items.slice(0, 300), next: parsed.next || '', trackedCount, chain });
      }

      if (base === 'trending') {
        const duration = opts?.duration === '24H' ? '24H' : '1H';
        const url = `/api/dashboard/chain/recommend/hot_token?chain=${encodeURIComponent(chain)}&duration=${duration}&filter=%7B%7D`;
        const res = await fetchJsonWithTimeout(url, opts);
        if (!res.ok) return { ok: false, fallback: true, status: res.status, code: res.code, reason: res.reason };
        const parsed = parseHotTokenApiPayload(res.json, chain, baseOrigin);
        if (!parsed) return { ok: false, fallback: true, reason: 'unrecognized_shape' };
        const items = filterItemsByDebotChain(parsed, chain).slice(0, 60);
        apiLastFetchedAt.set(apiKeyForScope(chain, feedKey), Date.now());
        clearApiFallback(scopeIdFor(chain, feedKey));
        return finishSnapshot({ ok: true, items, chain });
      }

      if (base === 'monitor') {
        const listUrl = `/api/official/signal/channel/list?chain=${encodeURIComponent(chain)}&page=${page}&size=30`;
        const cachedHeat = monitorHeatmapCache.get(chain) || null;
        const heatUrl = `/api/official/signal/channel/heatmap?chain=${encodeURIComponent(chain)}&duration=1h`;
        const listPromise = fetchJsonWithTimeout(listUrl, opts);
        const heatPromise = page === 1
          ? fetchJsonWithTimeout(heatUrl, { ...opts, timeoutMs: 4000 }).catch(() => ({ ok: false, json: null }))
          : Promise.resolve(cachedHeat ? { ok: true, json: cachedHeat } : { ok: false, json: null });
        const remarksPromise = ensureWalletRemarksLoaded(opts).catch(() => remarkApiMap);

        const listRes = await listPromise;
        if (!listRes.ok) return { ok: false, fallback: true, status: listRes.status, code: listRes.code, reason: listRes.reason };

        let heatDone = false;
        let heatRes = null;
        const monitoredHeat = heatPromise.then(hr => { heatDone = true; heatRes = hr; return hr; });
        await raceTimeout(Promise.all([monitoredHeat, remarksPromise]), 40);

        if (page === 1 && heatDone && heatRes?.ok && heatRes.json) {
          monitorHeatmapCache.set(chain, heatRes.json);
        }
        const effectiveHeat = (page === 1 && heatDone && heatRes?.ok && heatRes.json) ? heatRes.json : cachedHeat;
        const remarks = getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
        const parsed = parseMonitorChannelApiPayload(
          listRes.json,
          effectiveHeat,
          chain,
          remarks,
          baseOrigin,
          { maxRows: page > 1 ? 120 : 48 }
        );
        if (!parsed) return { ok: false, fallback: true, reason: 'unrecognized_shape' };
        const items = filterItemsByDebotChain(parsed, chain).slice(0, page > 1 ? 120 : 48);
        if (page === 1) {
          apiLastFetchedAt.set(apiKeyForScope(chain, feedKey), Date.now());
          clearApiFallback(scopeIdFor(chain, feedKey));
          // If heatmap finishes after 40ms grace, merge signal counts seamlessly into live cache & view
          if (!heatDone) {
            monitoredHeat.then(lateHeat => {
              if (!lateHeat?.ok || !lateHeat.json) return;
              monitorHeatmapCache.set(chain, lateHeat.json);
              if (opts?.background || !isDomConnected(dock)) return;
              const lmCur = loadMoreState.get(scopeIdFor(chain, feedKey));
              if (lmCur && (lmCur.hasPaged || (lmCur.page || 1) > 1)) return;
              const reParsed = parseMonitorChannelApiPayload(
                listRes.json,
                lateHeat.json,
                chain,
                getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null),
                baseOrigin,
                { maxRows: 48 }
              );
              const reItems = reParsed ? filterItemsByDebotChain(reParsed, chain).slice(0, 48) : [];
              if (reItems.length) {
                saveCache(chain, feedKey, reItems);
                syncViewsForScope(feedKey, chain, reItems);
                scheduleMonitorOwnWalletsEnrichment(feedKey, reItems, chain);
              }
            }).catch(() => {});
          }
        }
        return finishSnapshot({ ok: true, items, chain, page });
      }

      if (base === 'fav') {
        const localGroupIds = readLocalFavGroupIds(opts?.storage || (typeof localStorage !== 'undefined' ? localStorage : null));
        const cachedIds = (!opts?.force && Array.isArray(favGroupsCache)) ? favGroupsCache.map(g => g.groupId) : [];
        const syncKnownIds = [];
        const seenSync = new Set();
        for (const gid of [...localGroupIds, ...cachedIds]) {
          const s = String(gid || '').trim();
          if (!s || seenSync.has(s)) continue;
          seenSync.add(s);
          syncKnownIds.push(s);
          if (syncKnownIds.length >= 6) break;
        }

        const rankUrl = gid => `/api/self-select/token/group/rank?group_id=${encodeURIComponent(gid)}${chain === 'all' ? '' : '&chain=' + encodeURIComponent(chain)}&duration=24h&sort_field=added_time&sort_order=desc&filter=%7B%7D`;
        const groupsPromise = ensureFavGroupsLoaded(opts);
        const knownRankPromise = syncKnownIds.length
          ? Promise.all(syncKnownIds.map(gid => fetchJsonWithTimeout(rankUrl(gid), opts)))
          : Promise.resolve([]);

        const existingFav = getCache(chain, feedKey);
        const groupsKnownComplete = Array.isArray(favGroupsCache)
          && favGroupsCache.length > 0
          && favGroupsCache.every(g => seenSync.has(String(g?.groupId || '').trim()));
        const allowFastPartial = !opts?.force
          && !opts?.waitForAllGroups
          && syncKnownIds.length > 0
          && !(existingFav && existingFav.length > 0 && !groupsKnownComplete);

        if (allowFastPartial) {
          const fastResponses = await knownRankPromise;
          const fastMerged = mergeFavRankResponses(fastResponses, syncKnownIds, chain, baseOrigin);
          if (fastMerged.ok && fastMerged.items.length > 0 && !(existingFav && existingFav.length > fastMerged.items.length)) {
            apiLastFetchedAt.set(apiKeyForScope(chain, feedKey), Date.now());
            clearApiFallback(scopeIdFor(chain, feedKey));
            // Quietly inspect any extra server-discovered groups not yet queried
            groupsPromise.then(gRes => {
              if (!gRes?.ok || !Array.isArray(gRes.groups)) return;
              const extraIds = gRes.groups.map(g => g.groupId).filter(id => id && !seenSync.has(id)).slice(0, 6 - syncKnownIds.length);
              if (!extraIds.length || opts?.background) return;
              Promise.all(extraIds.map(gid => fetchJsonWithTimeout(rankUrl(gid), opts))).then(extraRes => {
                const combined = mergeFavRankResponses([...fastResponses, ...extraRes], [...syncKnownIds, ...extraIds], chain, baseOrigin);
                if (combined.ok && combined.items.length > 0) {
                  saveCache(chain, feedKey, combined.items);
                  if (isDomConnected(dock)) syncViewsForScope(feedKey, chain, combined.items);
                }
              }).catch(() => {});
            }).catch(() => {});
            return finishSnapshot({ ok: true, items: fastMerged.items, chain });
          }
        }

        const gRes = await groupsPromise;
        if (!gRes.ok && !syncKnownIds.length) {
          return { ok: false, fallback: true, status: gRes.status, code: gRes.code, reason: gRes.reason || 'group_list_failed' };
        }
        const mergedGroupIds = [];
        const seenAllIds = new Set();
        for (const gid of [...syncKnownIds, ...(Array.isArray(gRes.groups) ? gRes.groups.map(g => g.groupId) : [])]) {
          const s = String(gid || '').trim();
          if (!s || seenAllIds.has(s)) continue;
          seenAllIds.add(s);
          mergedGroupIds.push(s);
          if (mergedGroupIds.length >= 6) break;
        }
        if (!mergedGroupIds.length) {
          return gRes.unrecognized
            ? { ok: false, fallback: true, reason: 'unrecognized_groups' }
            : { ok: false, fallback: true, reason: 'empty_fav_api' };
        }

        const extraIds = mergedGroupIds.filter(gid => !seenSync.has(gid));
        const [knownRes, extraRes] = await Promise.all([
          knownRankPromise,
          extraIds.length ? Promise.all(extraIds.map(gid => fetchJsonWithTimeout(rankUrl(gid), opts))) : Promise.resolve([])
        ]);
        const finalMerged = mergeFavRankResponses([...knownRes, ...extraRes], mergedGroupIds, chain, baseOrigin);
        if (!finalMerged.ok) {
          favGroupsCache = null;
          favGroupsCacheTs = 0;
          return { ok: false, fallback: true, status: finalMerged.status, code: finalMerged.code, reason: finalMerged.reason };
        }
        if (!finalMerged.items.length) {
          if (finalMerged.hadRawEntries) {
            apiLastFetchedAt.set(apiKeyForScope(chain, feedKey), Date.now());
            clearApiFallback(scopeIdFor(chain, feedKey));
            return finishSnapshot({ ok: true, items: [], chain, tombstonedOnly: true });
          }
          return { ok: false, fallback: true, reason: 'empty_fav_api' };
        }
        apiLastFetchedAt.set(apiKeyForScope(chain, feedKey), Date.now());
        clearApiFallback(scopeIdFor(chain, feedKey));
        return finishSnapshot({ ok: true, items: finalMerged.items, chain });
      }

      return { ok: false, fallback: true, reason: 'unknown' };
    })();

    apiInFlight.set(scopeKey, run);
    try {
      return await run;
    } finally {
      if (apiInFlight.get(scopeKey) === run) apiInFlight.delete(scopeKey);
    }
  }

  const part = (tag, name) => {
    const n = document.createElement(tag);
    n.setAttribute('data-xxdb-sb-part', name);
    n.dataset.xxdbSbPart = name;
    return n;
  };
  const framesByUrl = new Map();
  const frameLastUsedAt = new Map();
  const frameStateByUrl = new Map();
  const chainTabSyncState = new Map();
  const feedEmptyMsg = new Map();
  const wsDirectTrackFreshAt = new Map();
  const loadingFeeds = new Set();
  const feedTries = new Map();
  const colViews = new Map();
  const AGE_REFRESH_MS = 15000;

  let dock = null, activeChain = '', currentLang = 'zh', currentOpts = {}, clock = 0, pollRate = 0, ageClock = 0;

  const isZh = () => currentLang === 'zh';
  const feedKeyForCol = col => {
    if (col.active !== 'twitter') return col.active;
    if (col.xSub === 'mine') return 'twitter_mine';
    if (col.xSub === 'rec') return 'twitter_rec';
    return 'twitter_all';
  };
  const feedBaseKey = fk => {
    const s = String(fk || '');
    return (s === 'twitter' || s.startsWith('twitter_') || s.startsWith('twitter:')) ? 'twitter' : s;
  };
  const frameStateKeyFor = (feedKey, colChain = activeChain) => {
    const base = feedBaseKey(feedKey);
    if (base === 'twitter' || base === 'track') return base;
    return scopeIdFor(colChain, feedKey);
  };
  const cleanColChainFilter = raw => (globalThis.xxDebotPrefs?.cleanChainFilter
    ? globalThis.xxDebotPrefs.cleanChainFilter(raw)
    : (() => {
      if (raw === null || raw === undefined || typeof raw === 'boolean') return 'auto';
      const norm = normalizeDebotChainKey(raw);
      if (!norm || norm === 'auto') return 'auto';
      if (norm === 'all') return 'all';
      return DEBOT_SUPPORTED_CHAINS.includes(norm) ? norm : 'auto';
    })());
  function resolveColChain(col, fallbackChain = activeChain) {
    const cf = cleanColChainFilter(col?.chainFilter);
    if (cf === 'auto') return normalizeDebotChainKey(fallbackChain || 'solana') || 'solana';
    return cf;
  }
  function resolveColEffectiveChain(col, fallbackChain = activeChain) {
    const fk = feedKeyForCol(col);
    if (!isChainDependentFeed(fk)) return 'all';
    const raw = resolveColChain(col, fallbackChain);
    if (raw === 'all' && fk !== 'track' && fk !== 'fav' && fk !== 'recent') {
      return normalizeDebotChainKey(fallbackChain || 'solana') || 'solana';
    }
    return raw;
  }
  const scopeIdFor = (chain, fk) => (isChainDependentFeed(fk) ? (chain || 'solana') : 'all') + ':' + fk;
  const cleanColTrFilter = raw => (globalThis.xxDebotPrefs?.cleanTrFilter
    ? globalThis.xxDebotPrefs.cleanTrFilter(raw)
    : (() => {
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
      const s = raw?.minAmt != null ? String(raw.minAmt).trim() : '';
      let minAmt = '';
      if (s !== '') {
        const n = Number(s);
        if (Number.isFinite(n) && n >= 0) minAmt = s;
      }
      const amtOn = typeof raw?.amtOn === 'boolean'
        ? raw.amtOn
        : Boolean(minAmt !== '' && Number(minAmt) > 0);
      return { sides, amtOn, minAmt };
    })());
  const DEBOT_BG_SWATCHES = [
    { bg: '', preview: '#111114', zh: '默认', en: 'Default' },
    { bg: '#09090b', preview: '#09090b', zh: '极夜黑', en: 'Obsidian' },
    { bg: '#0d1520', preview: '#0d1520', zh: '深海蓝', en: 'Navy' },
    { bg: '#161224', preview: '#161224', zh: '暗夜紫', en: 'Violet' },
    { bg: '#0e1a16', preview: '#0e1a16', zh: '墨玉绿', en: 'Emerald' },
    { bg: '#1c1510', preview: '#1c1510', zh: '暖焦糖', en: 'Amber' },
    { bg: '#1f1116', preview: '#1f1116', zh: '暗酒红', en: 'Crimson' },
    { bg: '#181c24', preview: '#181c24', zh: '石板灰', en: 'Slate' }
  ];

  function cleanColBg(raw) {
    if (typeof globalThis.xxDebotPrefs?.cleanBg === 'function') {
      return globalThis.xxDebotPrefs.cleanBg(raw);
    }
    const s = String(raw || '').trim();
    return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : '';
  }

  function applyColBgToAside(aside, rawBg) {
    if (!aside) return '';
    const bg = cleanColBg(rawBg);
    if (bg) {
      aside.style?.setProperty?.('--xxdb-sb-bg', bg);
      if (aside.dataset) aside.dataset.customBg = 'true';
    } else {
      if (typeof aside.style?.removeProperty === 'function') {
        aside.style.removeProperty('--xxdb-sb-bg');
      } else if (aside.style) {
        delete aside.style['--xxdb-sb-bg'];
      }
      if (aside.dataset) delete aside.dataset.customBg;
    }
    return bg;
  }

  const CHAIN_UNIT_COLORS = Object.freeze({
    base: '#4C8DFF', eth: '#8EA2F2', ethereum: '#8EA2F2', arbitrum: '#28A0F0', optimism: '#FF4D5E',
    bsc: '#F0B90B', bnb: '#F0B90B', solana: '#B07CFF', sol: '#B07CFF', robinhood: '#CCFF00',
    abstract: '#2DD881', megaeth: '#FF8FA3', ink: '#9B6BFF', unichain: '#FF4FD8', monad: '#9D8CFF',
    avalanche: '#E84142', avax: '#E84142', hyperevm: '#97FCE4', hype: '#97FCE4', elysium: '#F5A623',
    lava: '#F5A623', pharos: '#38BDF8', pros: '#38BDF8', story: '#E2E8F0', plasma: '#4FD1C5',
    xlayer: '#D7DCE5', okb: '#D7DCE5', tempo: '#7DD3FC', arc: '#60A5FA', stable: '#26A17B',
    polygon: '#A47CF5', linea: '#61DFFF', blast: '#FCFC03', sonic: '#FE9A4C', berachain: '#C58B4E',
    bera: '#C58B4E', tron: '#FF4D4F', sui: '#4DA2FF', ton: '#0098EA', zksync: '#8C8DFC',
    scroll: '#F4C998', mantle: '#65B3AE', manta: '#67E8F9'
  });
  const CHAIN_UNIT_ALIASES = Object.freeze({
    arb: 'arbitrum', op: 'optimism', matic: 'polygon', pol: 'polygon', trx: 'tron',
    bera: 'berachain', ely: 'elysium', lava: 'elysium', hype: 'hyperevm', hyperliquid: 'hyperevm',
    'hyper-evm': 'hyperevm', hyper_evm: 'hyperevm', pros: 'pharos', okb: 'xlayer',
    'x-layer': 'xlayer', x_layer: 'xlayer', rbh: 'robinhood', mon: 'monad', zk: 'zksync',
    mnt: 'mantle', avax: 'avalanche', sol: 'solana', bnb: 'bsc'
  });
  const CHAIN_UNIT_NAMES = Object.freeze({
    base: 'Base', eth: 'Ethereum', ethereum: 'Ethereum', arbitrum: 'Arbitrum', optimism: 'Optimism', bsc: 'BNB Chain',
    bnb: 'BNB Chain', solana: 'Solana', sol: 'Solana', robinhood: 'Robinhood', abstract: 'Abstract', megaeth: 'MegaETH',
    ink: 'Ink', unichain: 'Unichain', monad: 'Monad', avalanche: 'Avalanche', avax: 'Avalanche', hyperevm: 'HyperEVM',
    hype: 'HyperEVM', elysium: 'Elysium', pharos: 'Pharos', pros: 'Pharos', story: 'Story', plasma: 'Plasma',
    xlayer: 'X Layer', okb: 'X Layer', tempo: 'Tempo', arc: 'Arc', stable: 'Stable', polygon: 'Polygon',
    linea: 'Linea', blast: 'Blast', sonic: 'Sonic', berachain: 'Berachain', bera: 'Berachain', tron: 'Tron',
    sui: 'Sui', ton: 'TON', zksync: 'zkSync', scroll: 'Scroll', mantle: 'Mantle', manta: 'Manta'
  });

  const EXTRA_NATIVE_UNITS = Object.freeze({
    hyperevm: ['HYPE', 'WHYPE'], hype: ['HYPE', 'WHYPE'], hyperliquid: ['HYPE', 'WHYPE'],
    elysium: ['HYPE', 'WHYPE', 'ELY', 'ETH', 'WETH', 'LAVA'],
    pharos: ['PROS', 'WPROS'], pros: ['PROS', 'WPROS'],
    abstract: ['ETH', 'WETH'], megaeth: ['ETH', 'WETH'],
    ink: ['ETH', 'WETH'], unichain: ['ETH', 'WETH'], story: ['IP', 'WIP'], plasma: ['XPL', 'WXPL'],
    berachain: ['BERA', 'WBERA'], bera: ['BERA', 'WBERA'], tempo: ['TEMPO', 'ETH', 'WETH'],
    polygon: ['POL', 'WPOL', 'MATIC', 'WMATIC'], avalanche: ['AVAX', 'WAVAX'], avax: ['AVAX', 'WAVAX'],
    sonic: ['S', 'WS'], tron: ['TRX', 'WTRX'], mantle: ['MNT', 'WMNT'], manta: ['ETH', 'WETH', 'MANTA'],
    linea: ['ETH', 'WETH'], zksync: ['ETH', 'WETH'], scroll: ['ETH', 'WETH'], blast: ['ETH', 'WETH']
  });

  function chainUnitKey(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (!s) return '';
    const key = CHAIN_UNIT_ALIASES[s] || s;
    return Object.hasOwn(CHAIN_UNIT_COLORS, key) ? key : '';
  }

  function resolveItemUnitChain(item) {
    const direct = chainUnitKey(item?.chain);
    if (direct) return direct;
    const href = String(item?.href || '');
    if (!href) return '';
    let path = href;
    let search = '';
    try {
      const u = new URL(href, 'https://debot.ai');
      path = u.pathname;
      search = u.search;
    } catch {}
    return chainUnitKey(detectDebotChain(path, search));
  }

  function splitNativeUnitAmount(text, chainKey) {
    if (!chainKey) return null;
    const raw = String(text || '');
    const extra = EXTRA_NATIVE_UNITS[chainKey];
    const acceptedSet = extra ? new Set(extra) : acceptedUnitsForDebotChain(chainKey === 'ethereum' ? 'eth' : chainKey);
    if (!acceptedSet?.size) return null;
    const m = raw.match(/^([^$¥€]*\d[\d.,\u2080-\u2089]*(?:\s*[KMBT])?)(\s+)([A-Za-z][A-Za-z0-9.]{0,11})$/i);
    if (m) {
      if (!acceptedSet.has(m[3].toUpperCase())) return null;
      return { num: m[1] + m[2], unit: m[3] };
    }
    const upper = raw.toUpperCase();
    for (const u of [...acceptedSet].sort((a, b) => b.length - a.length)) {
      if (u.length < 2 || !upper.endsWith(u)) continue;
      const num = raw.slice(0, raw.length - u.length);
      if (/^[^$¥€]*\d[\d.,\u2080-\u2089]*[KMBT]?$/i.test(num)) {
        return { num, unit: raw.slice(raw.length - u.length) };
      }
    }
    return null;
  }

  function syncUnitAmount(el, text, chainKey) {
    if (!el) return;
    const want = String(text ?? '');
    const sig = want + '|' + (chainKey || '');
    if (el._xxUnitSig === sig) return;
    el._xxUnitSig = sig;
    const parts = splitNativeUnitAmount(want, chainKey);
    if (!parts) {
      if (want) el.replaceChildren(want);
      else el.replaceChildren();
      return;
    }
    const unitEl = document.createElement('span');
    unitEl.className = 'xxdb-sb-unit';
    unitEl.dataset.chain = chainKey;
    unitEl.setAttribute('data-chain', chainKey);
    unitEl.title = CHAIN_UNIT_NAMES[chainKey] || chainKey;
    unitEl.style.color = CHAIN_UNIT_COLORS[chainKey];
    unitEl.textContent = parts.unit;
    el.replaceChildren(parts.num, unitEl);
  }

  const DEBOT_FONT_MIN = 9;
  const DEBOT_FONT_MAX = 24;
  const DEBOT_FONT_FIELDS = Object.freeze({
    monitor: ['title', 'mc', 'price', 'pct', 'age', 'value'],
    fav: ['title', 'mc', 'price', 'pct', 'age'],
    trending: ['title', 'mc', 'price', 'pct', 'age'],
    recent: ['title', 'mc', 'price', 'pct', 'age'],
    track: ['maker', 'side', 'amount', 'symbol', 'mc', 'time'],
    twitter: ['author', 'body', 'meta']
  });
  const FONT_PRESET_A = Object.freeze({ title: 12, mc: 11, price: 11, pct: 11, age: 10, value: 12, maker: 12, side: 11, amount: 12, symbol: 12, time: 10, author: 12, body: 12, meta: 10 });
  const FONT_PRESET_B = Object.freeze({ title: 13, mc: 12, price: 12, pct: 12, age: 11, value: 13, maker: 13, side: 12, amount: 13, symbol: 13, time: 11, author: 13, body: 13, meta: 11 });
  const DEBOT_FONT_DEFAULTS = FONT_PRESET_A;
  const FONT_PRESETS = Object.freeze({ a: FONT_PRESET_A, b: FONT_PRESET_B });
  const DEBOT_FONT_LABELS = Object.freeze({
    title: ['代币名', 'Symbol'], mc: ['市值', 'MC'], price: ['价格', 'Price'], pct: ['涨跌', 'Change'], age: ['时间', 'Age'],
    value: ['流入', 'Inflow'], maker: ['钱包', 'Wallet'], side: ['买卖', 'Side'], amount: ['金额', 'Amount'],
    symbol: ['代币', 'Token'], time: ['时间', 'Time'], author: ['作者', 'Author'], body: ['正文', 'Body'], meta: ['附注', 'Meta']
  });
  const ALL_FONT_FIELDS = Object.freeze(Object.keys(DEBOT_FONT_DEFAULTS));

  function clampFontPx(raw) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return null;
    const n = Number(raw);
    if (!Number.isFinite(n)) return null;
    return Math.min(DEBOT_FONT_MAX, Math.max(DEBOT_FONT_MIN, Math.round(n)));
  }

  function cleanColFonts(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const feed of Object.keys(DEBOT_FONT_FIELDS)) {
      const src = raw[feed];
      if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
      const fields = {};
      for (const field of DEBOT_FONT_FIELDS[feed]) {
        const px = clampFontPx(src[field]);
        if (px !== null) fields[field] = px;
      }
      if (Object.keys(fields).length) out[feed] = fields;
    }
    return out;
  }

  function fontFeedForCol(col) {
    const active = String(col?.active || '');
    if (Object.hasOwn(DEBOT_FONT_FIELDS, active)) return active;
    return active.startsWith('twitter') ? 'twitter' : 'monitor';
  }

  function resolveColFontPx(col, feed) {
    const overrides = cleanColFonts(col?.fonts)[feed] || {};
    const out = {};
    for (const field of DEBOT_FONT_FIELDS[feed] || []) {
      out[field] = Object.hasOwn(overrides, field) ? overrides[field] : DEBOT_FONT_DEFAULTS[field];
    }
    return out;
  }

  function detectColFontPreset(colOrFonts, feed) {
    const isCol = Boolean(
      colOrFonts && typeof colOrFonts === 'object' && !Array.isArray(colOrFonts)
      && (Object.hasOwn(colOrFonts, 'fonts') || Object.hasOwn(colOrFonts, 'active') || Object.hasOwn(colOrFonts, 'tabs') || Object.hasOwn(colOrFonts, 'id'))
    );
    const cleaned = cleanColFonts(isCol ? colOrFonts.fonts : colOrFonts);
    let feedList;
    if (feed === 'all') {
      feedList = Object.keys(DEBOT_FONT_FIELDS);
    } else if (typeof feed === 'string' && Object.hasOwn(DEBOT_FONT_FIELDS, feed)) {
      feedList = [feed];
    } else if (isCol) {
      const activeFeed = fontFeedForCol(colOrFonts);
      feedList = Object.hasOwn(DEBOT_FONT_FIELDS, activeFeed) ? [activeFeed] : Object.keys(DEBOT_FONT_FIELDS);
    } else {
      feedList = Object.keys(DEBOT_FONT_FIELDS);
    }
    if (!feedList.length) return '';
    let allB = true;
    let allA = true;
    for (const f of feedList) {
      const over = cleaned[f] || {};
      for (const field of DEBOT_FONT_FIELDS[f]) {
        const eff = Object.hasOwn(over, field) ? over[field] : DEBOT_FONT_DEFAULTS[field];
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
    for (const f of Object.keys(DEBOT_FONT_FIELDS)) {
      const feedMap = {};
      for (const field of DEBOT_FONT_FIELDS[f]) feedMap[field] = FONT_PRESET_B[field];
      out[f] = feedMap;
    }
    return out;
  }

  function fontScaleForWidth(width) {
    const w = clampColWidth(width, 288);
    return Math.round(Math.min(1.2, Math.max(0.88, w / 288)) * 1000) / 1000;
  }

  function setAsideFontScale(aside, width) {
    if (!aside?.style) return;
    aside.style.setProperty?.('--xxdb-fs-scale', String(fontScaleForWidth(width)));
  }

  function applyColFontsToAside(aside, col, width) {
    if (!aside?.style) return;
    const feed = fontFeedForCol(col);
    const px = resolveColFontPx(col, feed);
    const sig = feed + '|' + JSON.stringify(px);
    if (aside._xxFontSig !== sig) {
      aside._xxFontSig = sig;
      for (const field of ALL_FONT_FIELDS) {
        const varName = '--xxdb-fs-' + field;
        if (Object.hasOwn(px, field)) {
          aside.style.setProperty?.(varName, px[field] + 'px');
        } else if (typeof aside.style.removeProperty === 'function') {
          aside.style.removeProperty(varName);
        } else {
          delete aside.style[varName];
        }
      }
      if (aside.dataset) aside.dataset.fontFeed = feed;
    }
    if (aside.dataset?.xxdbSbResizing !== 'true') setAsideFontScale(aside, width);
  }

  const getCols = () => (Array.isArray(currentOpts.sidebarCols) && currentOpts.sidebarCols.length)
    ? currentOpts.sidebarCols
    : (globalThis.xxDebotPrefs?.cleanCols?.(null, currentOpts.sidebarCollapsed) || [{
      id: 'c1',
      tabs: [...FEED_ORDER],
      active: 'monitor',
      collapsed: false,
      width: 288,
      bg: '',
      fonts: {},
      xSub: 'all',
      cfg: false,
      chainFilter: 'auto',
      trFilter: cleanColTrFilter(null),
      tokSort: { period: '24h', dir: 'none' }
    }]);

  function makeLaunchpadFallbackSvg(slug) {
    const meta = LAUNCHPAD_META[slug] || { label: slug || 'Launchpad', color: '#64748b', accent: '#ffffff' };
    const svg = makeSvgEl('svg', {
      viewBox: '0 0 16 16',
      width: '10',
      height: '10',
      'aria-hidden': 'true',
      class: 'xxdb-sb-lp-svg'
    });
    svg.append(makeSvgEl('circle', { cx: '8', cy: '8', r: '8', fill: meta.color }));
    if (slug === 'pump') {
      svg.append(makeSvgEl('rect', { x: '4.4', y: '5.5', width: '7.2', height: '5', rx: '2.5', fill: '#ffffff', transform: 'rotate(-35 8 8)' }));
      svg.append(makeSvgEl('path', { d: 'M8 8 L11 5.6', stroke: meta.color, 'stroke-width': '1.2' }));
    } else if (slug === 'clanker') {
      svg.append(makeSvgEl('rect', { x: '4.5', y: '5', width: '7', height: '6', rx: '1.6', fill: meta.accent }));
      svg.append(makeSvgEl('circle', { cx: '6.6', cy: '7.8', r: '0.8', fill: meta.color }));
      svg.append(makeSvgEl('circle', { cx: '9.4', cy: '7.8', r: '0.8', fill: meta.color }));
    } else if (slug === 'fourmeme') {
      svg.append(makeSvgEl('circle', { cx: '6.4', cy: '6.4', r: '1.9', fill: meta.accent }));
      svg.append(makeSvgEl('circle', { cx: '9.6', cy: '6.4', r: '1.9', fill: meta.accent }));
      svg.append(makeSvgEl('circle', { cx: '6.4', cy: '9.6', r: '1.9', fill: meta.accent }));
      svg.append(makeSvgEl('circle', { cx: '9.6', cy: '9.6', r: '1.9', fill: meta.accent }));
    } else if (slug === 'binance_alpha') {
      svg.append(makeSvgEl('path', { d: 'M8 3.2 L12.8 8 L8 12.8 L3.2 8 Z', fill: meta.accent }));
      svg.append(makeSvgEl('circle', { cx: '8', cy: '8', r: '1.5', fill: meta.color }));
    } else if (slug === 'bonk') {
      svg.append(makeSvgEl('path', { d: 'M8 3.4 C10.4 5.2 11.4 7.6 10.6 10.2 C10 11.7 8.9 12.4 8 12.4 C6.3 12.4 4.8 11 4.8 9 C4.8 6.8 6.4 5.1 8 3.4 Z', fill: meta.accent }));
    } else if (slug === 'launchlab' || slug === 'moonshot') {
      svg.append(makeSvgEl('path', { d: 'M8 3.2 L11.4 11.2 L8 9.6 L4.6 11.2 Z', fill: meta.accent }));
    } else {
      const ch = (meta.label || slug || 'L').replace(/[^A-Za-z0-9]/g, '').slice(0, 1).toUpperCase() || 'L';
      const txtNode = makeSvgEl('text', {
        x: '8',
        y: '11',
        'text-anchor': 'middle',
        fill: meta.accent,
        'font-size': '8.5',
        'font-weight': '700',
        'font-family': 'system-ui, sans-serif'
      });
      txtNode.textContent = ch;
      svg.append(txtNode);
    }
    return svg;
  }

  function syncLaunchpadBadge(avBox, item) {
    if (!avBox) return;
    const rawLp = String(item?.launchpad || '').trim();
    const rawIcon = String(item?.launchpadIcon || '').trim();
    const lp = rawLp || (rawIcon ? (normalizeLaunchpadSlug(rawIcon.match(/\/([^/?#]+?)\.(?:svg|png|webp|jpe?g)(?:[?#].*)?$/i)?.[1] || '', true) || 'launchpad') : '');
    const safeIcon = (rawIcon && (/^https?:\/\//i.test(rawIcon) || /^\//.test(rawIcon))) ? rawIcon : '';
    const existing = avBox.querySelector?.('.xxdb-sb-lp-badge') || null;
    if (!lp) {
      if (existing) existing.remove();
      if (avBox.dataset) delete avBox.dataset.lp;
      return;
    }
    const sig = lp + '|' + safeIcon;
    if (avBox.dataset) avBox.dataset.lp = lp;
    if (existing && existing.dataset?.lpSig === sig) return;
    const badge = existing || document.createElement('span');
    badge.className = 'xxdb-sb-lp-badge';
    badge.dataset.lp = lp;
    badge.dataset.lpSig = sig;
    badge.title = LAUNCHPAD_META[lp]?.label || lp;
    badge.setAttribute('aria-hidden', 'true');
    badge.replaceChildren();
    if (safeIcon) {
      const lpImg = document.createElement('img');
      lpImg.className = 'xxdb-sb-lp-img';
      lpImg.src = safeIcon;
      lpImg.alt = '';
      lpImg.loading = 'lazy';
      lpImg.referrerPolicy = 'no-referrer';
      lpImg.onerror = () => {
        lpImg.remove();
        badge.append(makeLaunchpadFallbackSvg(lp));
      };
      badge.append(lpImg);
    } else {
      badge.append(makeLaunchpadFallbackSvg(lp));
    }
    if (!existing) avBox.append(badge);
  }

  function syncTokenSubRow(subEl, item, liveAge, zh) {
    if (!subEl) return;
    const priceText = String(item?.price || '').trim()
      || (Number.isFinite(item?.priceNum) && item.priceNum > 0 ? formatCompactPriceUsd(item.priceNum) : '');
    const mcText = item?.mc
      ? ((zh ? '市值: ' : 'MC: ') + item.mc)
      : (priceText ? (liveAge || '') : (liveAge || '—'));
    const leftText = item?.strategyGroup
      ? (mcText ? (mcText + ' · ' + item.strategyGroup) : item.strategyGroup)
      : mcText;

    let mcEl = subEl.querySelector?.('.xxdb-sb-tok-mc') || null;
    if (leftText) {
      if (!mcEl) {
        mcEl = document.createElement('span');
        mcEl.className = 'xxdb-sb-tok-mc';
        subEl.insertBefore(mcEl, subEl.firstElementChild || null);
      }
      if (mcEl.textContent !== leftText) mcEl.textContent = leftText;
    } else if (mcEl) {
      mcEl.remove();
    }

    let priceEl = subEl.querySelector?.('.xxdb-sb-tok-price') || null;
    if (priceText) {
      if (!priceEl) {
        priceEl = document.createElement('span');
        priceEl.className = 'xxdb-sb-tok-price';
        subEl.append(priceEl);
      }
      if (priceEl.textContent !== priceText) priceEl.textContent = priceText;
      if (priceEl.title !== priceText) priceEl.title = priceText;
    } else if (priceEl) {
      priceEl.remove();
    }
  }

  const LEADING_EMOJI_RE = /^(?:[\u{1F1E6}-\u{1F1FF}]{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/u;

  function startsWithLeadingEmoji(text) {
    return LEADING_EMOJI_RE.test(String(text || '').trim());
  }

  function avatarFallbackGlyph(text) {
    const s = String(text || '').trim();
    if (!s) return '·';
    const m = s.match(LEADING_EMOJI_RE);
    if (m) {
      const rest = s.slice(m[0].length).replace(/^[\s\-_.:/]+/, '');
      if (rest) return Array.from(rest)[0] || m[0];
      return m[0];
    }
    return Array.from(s)[0] || '·';
  }

  function makeAvatarBox(cls, url, fallbackText, opts = null) {
    const box = document.createElement('span');
    box.className = cls;
    if (url) {
      const img = document.createElement('img');
      img.src = url;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        img.remove();
        box.dataset.failedUrl = url;
        if (typeof opts?.onFail === 'function') opts.onFail(url);
        if (cls === 'xxdb-sb-av-tok' && startsWithLeadingEmoji(fallbackText)) {
          box.remove();
          return;
        }
        const i = document.createElement('i');
        i.textContent = avatarFallbackGlyph(fallbackText);
        box.append(i);
      };
      box.append(img);
    } else {
      const i = document.createElement('i');
      i.textContent = avatarFallbackGlyph(fallbackText);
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

  function makeDeBotDefaultWalletSvg(seed) {
    const h = hashWalletSeed(seed);
    const palette = ['#22c55e', '#06b6d4', '#8b5cf6', '#f59e0b', '#3b82f6', '#ec4899', '#10b981', '#eab308'];
    const fg = palette[h % palette.length];
    const accent = palette[(h >>> 5) % palette.length];
    const svg = makeSvgEl('svg', {
      viewBox: '0 0 24 24',
      width: '16',
      height: '16',
      'aria-hidden': 'true',
      class: 'xxdb-sb-av-default'
    });
    svg.append(makeSvgEl('circle', { cx: '12', cy: '12', r: '12', fill: '#161b22' }));
    svg.append(makeSvgEl('circle', { cx: '12', cy: '12', r: '11.2', fill: 'none', stroke: fg, 'stroke-opacity': '0.28', 'stroke-width': '1' }));
    let lit = 0;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        const bit = (h >>> ((r * 3 + c) % 24)) & 1;
        if (!bit && !(r === 2 && c === 2 && lit === 0)) continue;
        lit++;
        const fill = (r === 2 && c === 2) ? accent : fg;
        const y = 4.5 + r * 3;
        const xLeft = 4.5 + c * 3;
        svg.append(makeSvgEl('rect', { x: xLeft, y, width: '2.7', height: '2.7', rx: '0.6', fill }));
        if (c < 2) {
          const xRight = 4.5 + (4 - c) * 3;
          svg.append(makeSvgEl('rect', { x: xRight, y, width: '2.7', height: '2.7', rx: '0.6', fill }));
        }
      }
    }
    return svg;
  }

  function makeWalletAvatarBox(url, seed = '') {
    const box = document.createElement('span');
    box.className = 'xxdb-sb-av-wallet';
    const attachDefault = () => {
      delete box.dataset.empty;
      box.dataset.default = 'true';
      box.append(makeDeBotDefaultWalletSvg(seed));
    };
    const rawUrl = String(url || '').trim();
    const isSafeUrl = Boolean(rawUrl && (
      isValidWalletDataAvatar(rawUrl)
      || /^https?:\/\//i.test(rawUrl)
      || (/^\//.test(rawUrl) && !/^\/(?:null|undefined)$/i.test(rawUrl))
    ));
    if (isSafeUrl) {
      const img = document.createElement('img');
      img.src = rawUrl;
      img.alt = '';
      img.loading = 'lazy';
      if (!rawUrl.startsWith('data:')) img.referrerPolicy = 'no-referrer';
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
    const base = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
    try { return new URL(href, base).pathname.toLowerCase(); } catch { return ''; }
  }

  function triggerDebotSpaNav(href) {
    if (!href) return false;
    const base = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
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

    const rootEl = typeof document !== 'undefined' ? document.documentElement : null;
    if (rootEl) {
      rootEl.setAttribute?.('data-xxdb-spa-nav', targetPath);
      if (rootEl.dataset) rootEl.dataset.xxdbSpaNav = targetPath;
      try {
        const ev = typeof CustomEvent === 'function'
          ? new CustomEvent('xxdb:spa-nav', { detail: { href: targetPath }, bubbles: false, cancelable: true })
          : { type: 'xxdb:spa-nav', detail: { href: targetPath } };
        rootEl.dispatchEvent?.(ev);
      } catch {}
    }
    if (typeof globalThis.xxDebotChartHelpers?.spaNavigateDebot === 'function') {
      globalThis.xxDebotChartHelpers.spaNavigateDebot(targetPath);
      return true;
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && !rootEl?.dispatchEvent) {
      try {
        const ev = typeof CustomEvent === 'function'
          ? new CustomEvent('xxdb:spa-nav', { detail: { href: targetPath } })
          : { type: 'xxdb:spa-nav', detail: { href: targetPath } };
        window.dispatchEvent(ev);
      } catch {}
    }
    return true;
  }

  function navigateHref(href, e) {
    if (!href) return;
    let u;
    try {
      const base = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
      u = new URL(href, base);
      if (u.origin !== base) return;
    } catch { return; }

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
    triggerDebotSpaNav(u.pathname + u.search + u.hash);
  }

  function mutateCol(colId, mutator) {
    const cols = getCols().map(c => ({
      ...c,
      tabs: [...c.tabs],
      bg: cleanColBg(c.bg),
      fonts: cleanColFonts(c.fonts),
      trFilter: cleanColTrFilter(c.trFilter),
      tokSort: normalizeTokSortSpec(c.tokSort)
    }));
    const target = cols.find(c => c.id === colId);
    if (!target) return;
    const before = {
      ...target,
      tabs: [...target.tabs],
      fonts: cleanColFonts(target.fonts),
      trFilter: cleanColTrFilter(target.trFilter),
      tokSort: normalizeTokSortSpec(target.tokSort)
    };
    mutator(target, cols);
    const cleaned = globalThis.xxDebotPrefs?.cleanCols ? globalThis.xxDebotPrefs.cleanCols(cols) : cols;
    currentOpts = { ...currentOpts, sidebarCols: cleaned };
    const prefs = globalThis.xxDebotPrefs;
    if (mutator.length <= 1 && typeof prefs?.updateCol === 'function') {
      const cleanedTarget = cleaned.find(c => c.id === colId);
      if (cleanedTarget) {
        const diff = {};
        for (const k of Object.keys(cleanedTarget)) {
          if (k === 'id') continue;
          if (JSON.stringify(cleanedTarget[k]) !== JSON.stringify(before[k])) {
            diff[k] = cleanedTarget[k];
          }
        }
        if (Object.keys(diff).length > 0) {
          prefs.updateCol(colId, diff);
        }
        return;
      }
    }
    prefs?.setCols(cleaned);
  }

  function applyColBgChoice(colId, rawBg) {
    const nextBg = cleanColBg(rawBg);
    const cols = getCols().map(c => (c.id === colId ? { ...c, bg: nextBg } : c));
    currentOpts = { ...currentOpts, sidebarCols: cols };
    const view = colViews.get(colId);
    if (view) {
      applyColBgToAside(view.aside, nextBg);
      const updatedCol = cols.find(c => c.id === colId);
      if (updatedCol && !view.configBox.hidden) {
        syncConfigDrawerInPlace(view, updatedCol, clampColWidth(updatedCol.width, 288), nextBg, isZh());
      }
    }
    if (typeof globalThis.xxDebotPrefs?.setColBg === 'function') {
      globalThis.xxDebotPrefs.setColBg(colId, nextBg);
    } else {
      mutateCol(colId, c => { c.bg = nextBg; });
    }
  }

  function syncAsidePriceTop(aside, priceTop) {
    if (!aside?.dataset) return;
    if (priceTop) aside.dataset.xxdbPriceTop = 'true';
    else delete aside.dataset.xxdbPriceTop;
  }

  function syncRootPriceTopAttr(priceTop) {
    const root = typeof document !== 'undefined' ? document.documentElement : null;
    if (!root) return;
    if (priceTop) root.setAttribute?.('data-xxyy-debot-token-price-top', 'true');
    else root.removeAttribute?.('data-xxyy-debot-token-price-top');
  }

  function applyTokenPriceTopChoice(next) {
    const priceTop = Boolean(next);
    currentOpts = { ...currentOpts, tokenPriceTop: priceTop };
    syncRootPriceTopAttr(priceTop);
    for (const v of colViews.values()) {
      syncAsidePriceTop(v.aside, priceTop);
      if (v.cfgControls?.orderBtns) {
        v.cfgControls.orderBtns.pctTopBtn.setAttribute('aria-pressed', String(!priceTop));
        v.cfgControls.orderBtns.priceTopBtn.setAttribute('aria-pressed', String(priceTop));
      }
    }
    const prefs = globalThis.xxDebotPrefs;
    if (typeof prefs?.setTokenPriceTop === 'function') prefs.setTokenPriceTop(priceTop);
    else prefs?.opt?.('tokenPriceTop', priceTop);
  }

  function applyTrackToken24hChoice(next) {
    const enabled = next !== false;
    currentOpts = { ...currentOpts, trackToken24h: enabled };
    for (const v of colViews.values()) {
      if (v.cfgControls?.track24hBtn) {
        v.cfgControls.track24hBtn.setAttribute('aria-pressed', String(enabled));
      }
    }
    if (isDomConnected(dock)) {
      for (const col of getCols()) {
        if (col.collapsed || col.active !== 'track') continue;
        const view = colViews.get(col.id);
        if (!view) continue;
        const colChain = resolveColEffectiveChain(col);
        const cached = getCache(colChain, 'track');
        if (cached && cached.length) renderItemsIntoView(view, col, cached);
      }
    }
    const prefs = globalThis.xxDebotPrefs;
    if (typeof prefs?.setTrackToken24h === 'function') prefs.setTrackToken24h(enabled);
    else prefs?.opt?.('trackToken24h', enabled);
  }

  function applyHeaderToken24hChoice(next) {
    const enabled = next !== false;
    currentOpts = { ...currentOpts, headerToken24h: enabled };
    for (const v of colViews.values()) {
      if (v.cfgControls?.header24hBtn) {
        v.cfgControls.header24hBtn.setAttribute('aria-pressed', String(enabled));
      }
    }
    const prefs = globalThis.xxDebotPrefs;
    if (typeof prefs?.setHeaderToken24h === 'function') prefs.setHeaderToken24h(enabled);
    else prefs?.opt?.('headerToken24h', enabled);
    globalThis.xxDebotUiHelpers?.syncHeaderToken24h?.();
  }

  function makeFavOverlaySvg(kind) {
    const create = tag => (typeof document?.createElementNS === 'function'
      ? document.createElementNS(SVG_NS, tag)
      : document.createElement(tag));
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
        p.setAttribute('stroke-width', '1.35');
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
      p.setAttribute('fill', 'currentColor');
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-width', '0.8');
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
      const norm = normalizeDebotChainKey(raw);
      if (norm && norm !== 'all') return norm;
    }
    const pView = row?.parentElement?._xxView;
    const pColId = pView?.id || row?.closest?.('aside[data-xxdb-sb]')?.dataset?.colId || '';
    if (pColId) {
      const col = getCols().find(c => c.id === pColId);
      if (col) return resolveColEffectiveChain(col);
    }
    return normalizeDebotChainKey(activeChain || 'solana') || 'solana';
  }

  function getFavNoteKey(item, fallbackChain = '') {
    return getFavOrderKey(item, fallbackChain);
  }

  function getFavNoteForItem(item, fallbackChain = '') {
    const key = getFavNoteKey(item, fallbackChain);
    if (!key) return '';
    const rawMap = currentOpts?.favNotes;
    if (!rawMap || typeof rawMap !== 'object') return '';
    const cleaned = globalThis.xxDebotPrefs?.cleanFavNotes ? globalThis.xxDebotPrefs.cleanFavNotes(rawMap) : rawMap;
    return typeof cleaned[key] === 'string' ? cleaned[key] : '';
  }

  function closeFavNoteEditor(row, item, isFav, zh, fallbackChain = '') {
    if (!row) return;
    if (row.dataset) delete row.dataset.favNoteEditing;
    row.removeAttribute?.('data-fav-note-editing');
    const pView = row.parentElement?._xxView;
    if (pView) pView.editingFavNoteKey = '';
    const editor = row.querySelector?.('[data-fav-note-editor="true"]');
    if (editor) editor.remove();
    syncFavRowNote(row, item, { isFav, zh, fallbackChain });
  }

  function saveFavTokenNote(item, noteText, colIdOrChain = '') {
    const fallbackChain = resolveFavNoteFallbackChain(null, colIdOrChain);
    const key = getFavNoteKey(item, fallbackChain);
    if (!key) return false;
    const rawClean = globalThis.xxDebotPrefs?.cleanFavNotes
      ? (globalThis.xxDebotPrefs.cleanFavNotes({ [key]: noteText })[key] || '')
      : String(noteText ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120);
    const prevMap = (currentOpts?.favNotes && typeof currentOpts.favNotes === 'object') ? { ...currentOpts.favNotes } : {};
    if (rawClean) prevMap[key] = rawClean;
    else delete prevMap[key];
    currentOpts = { ...(currentOpts || {}), favNotes: prevMap };
    globalThis.xxDebotPrefs?.setFavNote?.(key, rawClean);
    const cols = getCols();
    for (const c of cols) {
      if (feedKeyForCol(c) !== 'fav') continue;
      const v = colViews.get(c.id);
      if (v && !c.collapsed) paintColumnView(v, c, cols.length);
    }
    return true;
  }

  function syncFavRowNote(row, item, { isFav = false, zh = true, fallbackChain = '' } = {}) {
    if (!row || typeof row.querySelector !== 'function') return;
    const fbChain = resolveFavNoteFallbackChain(row, fallbackChain);
    const isFavToken = Boolean(isFav) && row.dataset?.xxdbSbKind === 'token';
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
      if (noteBtn.title !== noteLbl) noteBtn.title = noteLbl;
      noteBtn.setAttribute('title', noteLbl);
      if (noteBtn.getAttribute('aria-label') !== noteLbl) noteBtn.setAttribute('aria-label', noteLbl);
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
      line.className = 'xxdb-sb-fav-note-line';
      line.dataset.favNoteLine = 'true';
      line.setAttribute('data-fav-note-line', 'true');
      span = document.createElement('span');
      span.className = 'xxdb-sb-fav-note-text';
      span.dataset.favNoteText = 'true';
      span.setAttribute('data-fav-note-text', 'true');
      line.append(span);
      row.append(line);
    } else if (!span) {
      span = document.createElement('span');
      span.className = 'xxdb-sb-fav-note-text';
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
    if (!row || row.dataset?.xxdbSbKind !== 'token') return;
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
    editor.className = 'xxdb-sb-fav-note-editor';
    editor.dataset.favNoteEditor = 'true';
    editor.setAttribute('data-fav-note-editor', 'true');

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'xxdb-sb-fav-note-input';
    input.dataset.favNoteInput = 'true';
    input.setAttribute('data-fav-note-input', 'true');
    input.maxLength = 120;
    input.placeholder = zh ? '添加备注…' : 'Add note…';
    input.value = getFavNoteForItem(item, fbChain);
    input.setAttribute('aria-label', zh ? '代币备注' : 'Token note');

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'xxdb-sb-fav-note-btn xxdb-sb-fav-note-btn-save';
    saveBtn.dataset.favNoteSave = 'true';
    saveBtn.setAttribute('data-fav-note-save', 'true');
    saveBtn.textContent = zh ? '保存' : 'Save';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'xxdb-sb-fav-note-btn xxdb-sb-fav-note-btn-cancel';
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
      const liveColId = row.parentElement?._xxView?.id || row.closest?.('aside[data-xxdb-sb]')?.dataset?.colId || colId;
      if (row.dataset) delete row.dataset.favNoteEditing;
      row.removeAttribute?.('data-fav-note-editing');
      if (pView) pView.editingFavNoteKey = '';
      editor.remove();
      saveFavTokenNote(liveItem, input.value, liveColId);
      syncFavRowNote(row, liveItem, { isFav: true, zh: currentLang !== 'en', fallbackChain: resolveFavNoteFallbackChain(row, liveColId) });
    };
    const cancelEdit = e => {
      e?.preventDefault?.();
      e?.stopImmediatePropagation?.();
      e?.stopPropagation?.();
      const liveItem = row._xxItem || item;
      closeFavNoteEditor(row, liveItem, true, currentLang !== 'en', resolveFavNoteFallbackChain(row, colId));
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

  function syncFavRowActions(row, { isFav = false, isAtTop = false, zh = true } = {}) {
    if (!row) return;
    const existing = row.querySelector?.('[data-fav-actions="true"]') || null;
    if (!isFav || row.dataset?.xxdbSbKind !== 'token') {
      if (existing) existing.remove();
      if (row.hasAttribute?.('data-fav-draggable') || row.dataset?.favDraggable) {
        row.removeAttribute?.('data-fav-draggable');
        if (row.dataset) delete row.dataset.favDraggable;
      }
      return;
    }

    row.setAttribute?.('data-fav-draggable', 'true');
    if (row.dataset) row.dataset.favDraggable = 'true';

    let wrap = existing;
    let noteBtn = wrap?.querySelector?.('[data-fav-act="note"]') || null;
    let pinBtn = wrap?.querySelector?.('[data-fav-act="pin"]') || null;
    let unfavBtn = wrap?.querySelector?.('[data-fav-act="unfav"]') || null;
    if (!wrap || !noteBtn || !pinBtn || !unfavBtn) {
      if (existing) existing.remove();
      wrap = document.createElement('span');
      wrap.className = 'xxdb-sb-fav-acts';
      wrap.setAttribute('data-fav-actions', 'true');
      wrap.dataset.favActions = 'true';

      noteBtn = document.createElement('button');
      noteBtn.type = 'button';
      noteBtn.className = 'xxdb-sb-fav-act-btn';
      noteBtn.setAttribute('data-fav-act', 'note');
      noteBtn.dataset.favAct = 'note';
      noteBtn.append(makeFavOverlaySvg('note'));
      noteBtn.addEventListener('pointerdown', e => {
        e?.stopPropagation?.();
      });
      noteBtn.addEventListener('click', e => {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        e?.stopImmediatePropagation?.();
        const item = row._xxItem;
        if (!item) return;
        const colId = row.parentElement?._xxView?.id || row.closest?.('aside[data-xxdb-sb]')?.dataset?.colId || '';
        openFavNoteEditor(row, item, colId);
      });

      pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'xxdb-sb-fav-act-btn';
      pinBtn.setAttribute('data-fav-act', 'pin');
      pinBtn.dataset.favAct = 'pin';
      pinBtn.append(makeFavOverlaySvg('pin'));
      pinBtn.addEventListener('pointerdown', e => {
        e?.stopPropagation?.();
      });
      pinBtn.addEventListener('click', e => {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        e?.stopImmediatePropagation?.();
        const item = row._xxItem;
        if (!item) return;
        const colId = row.parentElement?._xxView?.id || row.closest?.('aside[data-xxdb-sb]')?.dataset?.colId || '';
        pinFavItemToTop(item, colId);
      });

      unfavBtn = document.createElement('button');
      unfavBtn.type = 'button';
      unfavBtn.className = 'xxdb-sb-fav-act-btn';
      unfavBtn.setAttribute('data-fav-act', 'unfav');
      unfavBtn.dataset.favAct = 'unfav';
      unfavBtn.append(makeFavOverlaySvg('unfav'));
      unfavBtn.addEventListener('pointerdown', e => {
        e?.stopPropagation?.();
      });
      unfavBtn.addEventListener('click', e => {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        e?.stopImmediatePropagation?.();
        const item = row._xxItem;
        if (!item) return;
        const colId = row.parentElement?._xxView?.id || row.closest?.('aside[data-xxdb-sb]')?.dataset?.colId || '';
        unfavoriteFavItem(item, colId);
      });

      wrap.append(noteBtn, pinBtn, unfavBtn);
      row.append(wrap);
    }

    const hasNote = Boolean(row._xxItem && getFavNoteForItem(row._xxItem, resolveFavNoteFallbackChain(row)));
    noteBtn.dataset.hasNote = String(hasNote);
    noteBtn.setAttribute('data-has-note', String(hasNote));
    const noteLabel = hasNote ? (zh ? '编辑备注' : 'Edit note') : (zh ? '添加备注' : 'Add note');
    noteBtn.title = noteLabel;
    noteBtn.setAttribute('title', noteLabel);
    noteBtn.setAttribute('aria-label', noteLabel);

    const pinLabel = isAtTop ? (zh ? '已置顶' : 'At top') : (zh ? '置顶' : 'Pin to top');
    pinBtn.dataset.pinnedTop = String(Boolean(isAtTop));
    pinBtn.setAttribute('data-pinned-top', String(Boolean(isAtTop)));
    pinBtn.title = pinLabel;
    pinBtn.setAttribute('title', pinLabel);
    pinBtn.setAttribute('aria-label', pinLabel);

    const unfavLabel = zh ? '取消收藏' : 'Unfavorite';
    unfavBtn.title = unfavLabel;
    unfavBtn.setAttribute('title', unfavLabel);
    unfavBtn.setAttribute('aria-label', unfavLabel);
  }

  function buildTokenLinkNode(item, zh, newTab, curPath, period = '24h', favOpts = null) {
    const row = part('a', 'row');
    row._xxItem = item;
    row.setAttribute('data-xxdb-sb-kind', 'token');
    row.dataset.xxdbSbKind = 'token';
    const hp = normPath(item.href);
    if (hp) row.dataset.xxdbSbHref = hp;
    if (hp && hp === curPath) row.setAttribute('data-xxdb-sb-current', 'true');
    if (item.href) {
      row.href = item.href;
      if (newTab) { row.target = '_blank'; row.rel = 'noopener noreferrer'; }
      row.addEventListener('click', e => {
        if (e?.target?.closest?.('[data-fav-actions], [data-fav-act], [data-fav-note-editor], [data-fav-note-line]')) {
          e?.preventDefault?.();
          e?.stopPropagation?.();
          e?.stopImmediatePropagation?.();
          return;
        }
        const listView = row.parentElement?._xxView;
        if (listView && Date.now() <= (listView.suppressFavClickUntil || 0)) {
          e?.preventDefault?.();
          e?.stopPropagation?.();
          e?.stopImmediatePropagation?.();
          return;
        }
        navigateHref(row._xxItem?.href || item.href, e);
      });
    }

    const av = makeAvatarBox('xxdb-sb-tok-av', item.avatar, item.title);
    syncLaunchpadBadge(av, item);
    const top = document.createElement('div');
    top.className = 'xxdb-sb-tok-top';
    const title = part('span', 'title');
    title.textContent = item.title;
    title.title = item.title || '';
    top.append(title);
    const liveAge = resolveItemDisplayAge(item);
    if (liveAge) {
      const age = document.createElement('span');
      age.className = 'xxdb-sb-tok-age';
      age.textContent = liveAge;
      top.append(age);
    }

    const rawValue = String(item.value || '').trim();
    const hasInflowValue = Boolean(rawValue && !rawValue.endsWith('%'));
    const dispPct = resolveTokenDisplayPct(item, period);

    const val = part('span', 'value');
    val.className = 'xxdb-sb-tok-val';
    val.dataset.down = String(Boolean(item.down));
    syncUnitAmount(val, hasInflowValue ? rawValue : '', resolveItemUnitChain(item));

    const sub = part('span', 'sub');
    sub.className = 'xxdb-sb-tok-sub';
    syncTokenSubRow(sub, item, liveAge, zh);

    const pct = part('span', 'pct');
    pct.className = 'xxdb-sb-tok-pct';
    pct.dataset.period = period;
    pct.dataset.pctDown = String(Boolean(dispPct.down));
    if (!hasInflowValue) pct.dataset.solo = 'true';
    pct.textContent = dispPct.text || '';

    row.append(av, top, val, sub, pct);
    if (favOpts?.isFav) {
      syncFavRowActions(row, { isFav: true, isAtTop: Boolean(favOpts.isAtTop), zh });
      syncFavRowNote(row, item, { isFav: true, zh, fallbackChain: favOpts.fallbackChain || '' });
    } else {
      syncFavRowNote(row, item, { isFav: false, zh });
    }
    return row;
  }

  function buildMonitorWalletsDom(wallets, zh, newTab, unitChain = '') {
    const wBox = document.createElement('div');
    wBox.className = 'xxdb-sb-mon-wallets';
    for (const w of wallets.slice(0, 8)) {
      if (!w || typeof w !== 'object') continue;
      const rawRemark = stripOuterRemarkBrackets(w.remark || '');
      if (isGenericSmartWalletAlias(rawRemark) && !w.address) continue;
      const wRow = document.createElement('div');
      wRow.className = 'xxdb-sb-mon-wrow';
      const dot = document.createElement('span');
      dot.className = 'xxdb-sb-mon-wdot';
      if (w.color) dot.style.background = w.color;
      if (w.avatar) {
        const av = document.createElement('img');
        av.className = 'xxdb-sb-mon-wav';
        av.src = w.avatar;
        av.alt = '';
        av.loading = 'lazy';
        if (!String(w.avatar).startsWith('data:')) av.referrerPolicy = 'no-referrer';
        av.onerror = () => {
          if (av.parentElement) av.replaceWith(dot);
        };
        wRow.append(av);
      } else {
        wRow.append(dot);
      }
      const baseRemark = (!isGenericSmartWalletAlias(rawRemark) ? rawRemark : '') || shortAddr(w.address) || '—';
      const cleanWRemark = (w.emoji && !baseRemark.startsWith(w.emoji)) ? (w.emoji + ' ' + baseRemark) : baseRemark;
      const nameEl = document.createElement(w.href ? 'a' : 'span');
      nameEl.className = 'xxdb-sb-mon-wname';
      nameEl.textContent = cleanWRemark;
      nameEl.title = w.address ? `${cleanWRemark} (${w.address})` : cleanWRemark;
      if (w.color) nameEl.style.color = w.color;
      if (w.href) {
        nameEl.href = w.href;
        if (newTab) { nameEl.target = '_blank'; nameEl.rel = 'noopener noreferrer'; }
        nameEl.addEventListener('click', e => {
          e.stopPropagation();
          navigateHref(w.href, e);
        });
      }
      wRow.append(nameEl);
      const wTime = resolveWalletDisplayAge(w);
      if (w.action || wTime) {
        const act = document.createElement('span');
        act.className = 'xxdb-sb-mon-wact';
        act._xxWallet = w;
        act.textContent = [w.action, wTime].filter(Boolean).join(' · ');
        wRow.append(act);
      }
      if (w.inflow || w.amount) {
        const inf = document.createElement('span');
        inf.className = 'xxdb-sb-mon-inflow';
        const txtVal = w.inflow || w.amount;
        inf.dataset.down = String(txtVal.includes('-'));
        syncUnitAmount(inf, txtVal, unitChain || resolveItemUnitChain(w));
        wRow.append(inf);
      }
      wBox.append(wRow);
    }
    return wBox;
  }

  function twitterStructSig(item) {
    const qData = item?.quoted || item?.quote || null;
    const rData = item?.replyTo || null;
    return JSON.stringify([
      item?.authorAvatar || '',
      Boolean(item?.verified),
      item?.mediaUrl || '',
      Array.isArray(item?.images) ? item.images : [],
      item?.video ? [item.video.url || '', item.video.poster || ''] : null,
      item?.linkCard ? [item.linkCard.url || '', item.linkCard.title || '', item.linkCard.image || ''] : null,
      item?.nativeCardHtml || '',
      rData ? [rData.author || '', rData.handle || '', rData.text || rData.body || '', rData.mediaUrl || ''] : null,
      qData ? [qData.author || '', qData.handle || '', qData.text || qData.body || '', qData.mediaUrl || '', qData.images || [], qData.linkCard?.url || ''] : null,
      Array.isArray(item?.tokens) ? item.tokens.map(t => [t.href || '', t.symbol || '', t.avatar || '', t.launchpadIcon || '', t.mc || '', t.pct24h || '']) : []
    ]);
  }

  function makeTwVerifiedBadge() {
    const badge = document.createElement('span');
    badge.className = 'xxdb-sb-tw-verified';
    badge.setAttribute('aria-label', 'Verified');
    badge.title = 'Verified';
    badge.textContent = '✓';
    return badge;
  }

  function buildTwLinkCardNode(linkCard) {
    const a = document.createElement('a');
    a.className = 'xxdb-sb-tw-linkcard';
    a.href = linkCard.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.addEventListener('click', e => e.stopPropagation());
    if (linkCard.image) {
      const thumb = document.createElement('img');
      thumb.className = 'xxdb-sb-tw-linkcard-img';
      thumb.src = linkCard.image;
      thumb.alt = '';
      thumb.loading = 'lazy';
      thumb.referrerPolicy = 'no-referrer';
      thumb.onerror = () => thumb.remove();
      a.append(thumb);
    }
    const meta = document.createElement('div');
    meta.className = 'xxdb-sb-tw-linkcard-meta';
    if (linkCard.domain || linkCard.displayUrl) {
      const dom = document.createElement('span');
      dom.className = 'xxdb-sb-tw-linkcard-domain';
      dom.textContent = linkCard.domain || linkCard.displayUrl;
      meta.append(dom);
    }
    if (linkCard.title) {
      const title = document.createElement('span');
      title.className = 'xxdb-sb-tw-linkcard-title';
      title.textContent = linkCard.title;
      meta.append(title);
    }
    if (linkCard.description) {
      const desc = document.createElement('span');
      desc.className = 'xxdb-sb-tw-linkcard-desc';
      desc.textContent = linkCard.description;
      meta.append(desc);
    }
    a.append(meta);
    return a;
  }

  function buildTwVideoNode(video) {
    const wrap = document.createElement('div');
    wrap.className = 'xxdb-sb-tw-video-wrap';
    if (video.url) {
      const v = document.createElement('video');
      v.className = 'xxdb-sb-tw-video';
      v.src = video.url;
      if (video.poster) v.poster = video.poster;
      v.controls = true;
      v.playsInline = true;
      v.preload = 'metadata';
      v.addEventListener('click', e => e.stopPropagation());
      wrap.append(v);
    } else if (video.poster) {
      const img = document.createElement('img');
      img.className = 'xxdb-sb-tw-media';
      img.src = video.poster;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => wrap.remove();
      const badge = document.createElement('span');
      badge.className = 'xxdb-sb-tw-video-badge';
      badge.textContent = '▶';
      wrap.append(img, badge);
    }
    return wrap;
  }

  function syncTwQuoteElement(quoteEl, qData, item, newTab) {
    let qHead = quoteEl.querySelector('.xxdb-sb-tw-quote-head');
    const qAgoVal = resolveItemDisplayAge(qData);
    if (qData.author || qData.handle || qAgoVal || qData.avatar) {
      if (!qHead) {
        qHead = document.createElement('div');
        qHead.className = 'xxdb-sb-tw-quote-head';
        quoteEl.prepend(qHead);
      }
      let qAv = qHead.querySelector('.xxdb-sb-tw-quote-av');
      if (qData.avatar) {
        if (!qAv) {
          qAv = document.createElement('img');
          qAv.className = 'xxdb-sb-tw-quote-av';
          qAv.alt = '';
          qAv.loading = 'lazy';
          qAv.referrerPolicy = 'no-referrer';
          qAv.onerror = () => qAv.remove();
          qHead.prepend(qAv);
        }
        if (qAv.getAttribute('src') !== qData.avatar) qAv.src = qData.avatar;
      } else if (qAv) {
        qAv.remove();
      }
      let qa = qHead.querySelector('.xxdb-sb-tw-quote-author');
      if (qData.author) {
        if (!qa) {
          qa = document.createElement('span');
          qa.className = 'xxdb-sb-tw-quote-author';
          qHead.insertBefore(qa, qHead.querySelector('.xxdb-sb-tw-quote-handle') || qHead.querySelector('.xxdb-sb-tw-quote-ago') || null);
        }
        if (qa.textContent !== qData.author) qa.textContent = qData.author;
      } else if (qa) {
        qa.remove();
      }
      let qh = qHead.querySelector('.xxdb-sb-tw-quote-handle');
      if (qData.handle && qData.handle !== qData.author) {
        if (!qh) {
          qh = document.createElement('span');
          qh.className = 'xxdb-sb-tw-quote-handle';
          qHead.insertBefore(qh, qHead.querySelector('.xxdb-sb-tw-quote-ago') || null);
        }
        if (qh.textContent !== qData.handle) qh.textContent = qData.handle;
      } else if (qh) {
        qh.remove();
      }
      let qAgoEl = qHead.querySelector('.xxdb-sb-tw-quote-ago');
      if (qAgoVal) {
        if (!qAgoEl) {
          qAgoEl = document.createElement('span');
          qAgoEl.className = 'xxdb-sb-tw-quote-ago';
          qHead.append(qAgoEl);
        }
        if (qAgoEl.textContent !== qAgoVal) qAgoEl.textContent = qAgoVal;
      } else if (qAgoEl) {
        qAgoEl.remove();
      }
    } else if (qHead) {
      qHead.remove();
      qHead = null;
    }

    const qBodyText = qData.text || qData.body || '';
    let qTextEl = quoteEl.querySelector('.xxdb-sb-tw-quote-text');
    if (qBodyText) {
      if (!qTextEl) {
        qTextEl = document.createElement('p');
        qTextEl.className = 'xxdb-sb-tw-quote-text';
        if (qHead) quoteEl.insertBefore(qTextEl, qHead.nextSibling);
        else quoteEl.prepend(qTextEl);
      }
      if (qTextEl._twBodyText !== qBodyText) {
        qTextEl._twBodyText = qBodyText;
        appendRichTweetText(qTextEl, qBodyText, item.tokens, newTab);
      }
    } else if (qTextEl) {
      qTextEl.remove();
      qTextEl = null;
    }

    let qTransEl = quoteEl.querySelector('.xxdb-sb-tw-trans');
    if (qData.translation) {
      if (!qTransEl) {
        qTransEl = document.createElement('div');
        qTransEl.className = 'xxdb-sb-tw-trans';
        const qAnchor = qTextEl || qHead;
        if (qAnchor) qAnchor.insertAdjacentElement?.('afterend', qTransEl) || quoteEl.insertBefore(qTransEl, qAnchor.nextSibling);
        else quoteEl.append(qTransEl);
      }
      if (qTransEl.textContent !== qData.translation) appendRichTweetText(qTransEl, qData.translation, item.tokens, newTab);
    } else if (qTransEl) {
      qTransEl.remove();
    }

    const qImgs = (Array.isArray(qData.images) && qData.images.length)
      ? qData.images.filter(u => u && u !== item.mediaUrl)
      : ((qData.mediaUrl && qData.mediaUrl !== item.mediaUrl) ? [qData.mediaUrl] : []);
    let qGal = quoteEl.querySelector('.xxdb-sb-tw-gallery');
    let qImg = quoteEl.querySelector('.xxdb-sb-tw-quote-media');
    if (qImgs.length > 1) {
      if (qImg) qImg.remove();
      const qGalSig = JSON.stringify(qImgs);
      if (!qGal || qGal._galSig !== qGalSig) {
        if (!qGal) {
          qGal = document.createElement('div');
          qGal.className = 'xxdb-sb-tw-gallery';
          quoteEl.append(qGal);
        } else {
          qGal.replaceChildren();
        }
        qGal._galSig = qGalSig;
        qGal.dataset.count = String(Math.min(4, qImgs.length));
        for (const src of qImgs.slice(0, 4)) {
          const im = document.createElement('img');
          im.className = 'xxdb-sb-tw-gallery-img';
          im.src = src;
          im.alt = '';
          im.loading = 'lazy';
          im.referrerPolicy = 'no-referrer';
          im.onerror = () => im.remove();
          qGal.append(im);
        }
      }
    } else {
      if (qGal) qGal.remove();
      const wantQMedia = qImgs[0] || '';
      if (wantQMedia) {
        if (!qImg) {
          qImg = document.createElement('img');
          qImg.className = 'xxdb-sb-tw-quote-media';
          qImg.alt = '';
          qImg.loading = 'lazy';
          qImg.referrerPolicy = 'no-referrer';
          qImg.onerror = () => qImg.remove();
          quoteEl.append(qImg);
        }
        if (qImg.getAttribute('src') !== wantQMedia) qImg.src = wantQMedia;
      } else if (qImg) {
        qImg.remove();
      }
    }

    let qLc = quoteEl.querySelector('.xxdb-sb-tw-linkcard');
    if (qData.linkCard?.url) {
      const nextLcSig = JSON.stringify(qData.linkCard);
      if (!qLc || qLc._lcSig !== nextLcSig) {
        const freshLc = buildTwLinkCardNode(qData.linkCard);
        freshLc._lcSig = nextLcSig;
        if (qLc) qLc.replaceWith(freshLc);
        else quoteEl.append(freshLc);
      }
    } else if (qLc) {
      qLc.remove();
    }
  }

  function syncTwitterCardContent(card, item, zh, newTab, head) {
    const findDirectChild = cls => [...(card.children || [])].find(c => c.classList?.contains?.(cls)) || null;
    const tokRowExisting = findDirectChild('xxdb-sb-tw-tokens') || card.querySelector('.xxdb-sb-tw-tokens');
    const insertBeforeTokens = el => {
      if (tokRowExisting && tokRowExisting.parentElement === card) card.insertBefore(el, tokRowExisting);
      else card.append(el);
    };

    const hasNativeHtml = Boolean(item.nativeCardHtml);
    let nativeEl = findDirectChild('xxdb-sb-tw-native-body');
    let replyEl = findDirectChild('xxdb-sb-tw-reply');
    let bodyEl = findDirectChild('xxdb-sb-tw-body');
    let transEl = findDirectChild('xxdb-sb-tw-trans');
    let quoteEl = findDirectChild('xxdb-sb-tw-quote');
    let videoEl = findDirectChild('xxdb-sb-tw-video-wrap');
    let galleryEl = findDirectChild('xxdb-sb-tw-gallery');
    let mediaEl = findDirectChild('xxdb-sb-tw-media');
    let linkCardEl = findDirectChild('xxdb-sb-tw-linkcard');

    if (hasNativeHtml) {
      if (replyEl) { replyEl.remove(); replyEl = null; }
      if (bodyEl) { bodyEl.remove(); bodyEl = null; }
      if (videoEl) { videoEl.remove(); videoEl = null; }
      if (galleryEl) { galleryEl.remove(); galleryEl = null; }
      if (mediaEl) { mediaEl.remove(); mediaEl = null; }
      if (linkCardEl) { linkCardEl.remove(); linkCardEl = null; }

      if (!nativeEl) {
        nativeEl = document.createElement('div');
        nativeEl.className = 'xxdb-sb-tw-native-body';
        if (head && head.parentElement === card) head.insertAdjacentElement?.('afterend', nativeEl) || card.insertBefore(nativeEl, head.nextSibling);
        else insertBeforeTokens(nativeEl);
      }
      if (card._twNativeHtml !== item.nativeCardHtml) {
        card._twNativeHtml = item.nativeCardHtml;
        mountSanitizedNativeHtml(nativeEl, item.nativeCardHtml);
      }
      const showTrans = item.translation && !String(item.nativeCardHtml).includes(item.translation);
      if (showTrans) {
        if (!transEl) {
          transEl = document.createElement('div');
          transEl.className = 'xxdb-sb-tw-trans';
          insertBeforeTokens(transEl);
        }
        if (transEl._twTransText !== item.translation) {
          transEl._twTransText = item.translation;
          appendRichTweetText(transEl, item.translation, item.tokens, newTab);
        }
      } else if (transEl) {
        transEl.remove();
        transEl = null;
      }
    } else {
      card._twNativeHtml = '';
      if (nativeEl) { nativeEl.remove(); nativeEl = null; }

      const rData = item.replyTo;
      if (rData && (rData.author || rData.handle || rData.text || rData.body)) {
        const rSig = JSON.stringify([rData.author || '', rData.handle || '', rData.text || rData.body || '', rData.tweetUrl || '']);
        if (!replyEl) {
          replyEl = document.createElement('div');
          replyEl.className = 'xxdb-sb-tw-reply';
          if (head && head.parentElement === card) head.insertAdjacentElement?.('afterend', replyEl) || card.insertBefore(replyEl, head.nextSibling);
          else insertBeforeTokens(replyEl);
        }
        if (replyEl._twReplySig !== rSig) {
          replyEl._twReplySig = rSig;
          replyEl.replaceChildren();
          const rLabel = document.createElement('div');
          rLabel.className = 'xxdb-sb-tw-reply-head';
          rLabel.textContent = (zh ? '回复 ' : 'Replying to ') + (rData.handle || rData.author || '');
          replyEl.append(rLabel);
          const rBody = rData.text || rData.body || '';
          if (rBody) {
            const rp = document.createElement('p');
            rp.className = 'xxdb-sb-tw-reply-text';
            appendRichTweetText(rp, rBody, item.tokens, newTab);
            replyEl.append(rp);
          }
        }
      } else if (replyEl) {
        replyEl.remove();
        replyEl = null;
      }

      const nextTokSigForBody = JSON.stringify(item.tokens || []);
      if (item.body) {
        if (!bodyEl) {
          bodyEl = document.createElement('p');
          bodyEl.className = 'xxdb-sb-tw-body';
          const anchor = replyEl || head;
          if (anchor && anchor.parentElement === card) anchor.insertAdjacentElement?.('afterend', bodyEl) || card.insertBefore(bodyEl, anchor.nextSibling);
          else insertBeforeTokens(bodyEl);
        }
        if (bodyEl._twBodyText !== item.body || bodyEl._twTokSig !== nextTokSigForBody) {
          bodyEl._twBodyText = item.body;
          bodyEl._twTokSig = nextTokSigForBody;
          appendRichTweetText(bodyEl, item.body, item.tokens, newTab);
        }
      } else if (bodyEl) {
        bodyEl.remove();
        bodyEl = null;
      }

      if (item.translation) {
        if (!transEl) {
          transEl = document.createElement('div');
          transEl.className = 'xxdb-sb-tw-trans';
          const anchor = bodyEl || replyEl || head;
          if (anchor && anchor.parentElement === card) anchor.insertAdjacentElement?.('afterend', transEl) || card.insertBefore(transEl, anchor.nextSibling);
          else insertBeforeTokens(transEl);
        }
        if (transEl._twTransText !== item.translation || transEl._twTokSig !== nextTokSigForBody) {
          transEl._twTransText = item.translation;
          transEl._twTokSig = nextTokSigForBody;
          appendRichTweetText(transEl, item.translation, item.tokens, newTab);
        }
      } else if (transEl) {
        transEl.remove();
        transEl = null;
      }
    }

    const qData = item.quoted || item.quote;
    const hasQuote = Boolean(qData && (qData.text || qData.body || qData.author || qData.mediaUrl || (Array.isArray(qData.images) && qData.images.length) || qData.linkCard));
    if (hasQuote) {
      if (!quoteEl) {
        quoteEl = document.createElement('blockquote');
        quoteEl.className = 'xxdb-sb-tw-quote xxdb-quote';
        const anchor = transEl || nativeEl || bodyEl || replyEl || head;
        if (anchor && anchor.parentElement === card) anchor.insertAdjacentElement?.('afterend', quoteEl) || card.insertBefore(quoteEl, anchor.nextSibling);
        else insertBeforeTokens(quoteEl);
      }
      syncTwQuoteElement(quoteEl, qData, item, newTab);
    } else if (quoteEl) {
      quoteEl.remove();
      quoteEl = null;
    }

    if (!hasNativeHtml) {
      if (item.video && (item.video.url || item.video.poster)) {
        const vSig = JSON.stringify(item.video);
        if (!videoEl || videoEl._vSig !== vSig) {
          const freshVid = buildTwVideoNode(item.video);
          freshVid._vSig = vSig;
          if (videoEl) videoEl.replaceWith(freshVid);
          else insertBeforeTokens(freshVid);
          videoEl = freshVid;
        }
      } else if (videoEl) {
        videoEl.remove();
        videoEl = null;
      }

      const imgs = (Array.isArray(item.images) && item.images.length)
        ? item.images
        : (item.mediaUrl && !item.video?.poster ? [item.mediaUrl] : []);
      if (imgs.length > 1) {
        if (mediaEl) { mediaEl.remove(); mediaEl = null; }
        const galSig = JSON.stringify(imgs);
        if (!galleryEl || galleryEl._galSig !== galSig) {
          if (!galleryEl) {
            galleryEl = document.createElement('div');
            galleryEl.className = 'xxdb-sb-tw-gallery';
            insertBeforeTokens(galleryEl);
          } else {
            galleryEl.replaceChildren();
          }
          galleryEl._galSig = galSig;
          galleryEl.dataset.count = String(Math.min(4, imgs.length));
          for (const src of imgs.slice(0, 4)) {
            const img = document.createElement('img');
            img.className = 'xxdb-sb-tw-gallery-img';
            img.src = src;
            img.alt = '';
            img.loading = 'lazy';
            img.referrerPolicy = 'no-referrer';
            img.onerror = () => img.remove();
            galleryEl.append(img);
          }
        }
      } else {
        if (galleryEl) { galleryEl.remove(); galleryEl = null; }
        const singleImgUrl = (!item.video || item.images?.[0] !== item.video?.poster) ? (imgs[0] || '') : '';
        if (singleImgUrl) {
          if (!mediaEl) {
            mediaEl = document.createElement('img');
            mediaEl.className = 'xxdb-sb-tw-media';
            mediaEl.alt = '';
            mediaEl.loading = 'lazy';
            mediaEl.referrerPolicy = 'no-referrer';
            mediaEl.onerror = () => mediaEl.remove();
            insertBeforeTokens(mediaEl);
          }
          if (mediaEl.getAttribute('src') !== singleImgUrl) mediaEl.src = singleImgUrl;
        } else if (mediaEl) {
          mediaEl.remove();
          mediaEl = null;
        }
      }

      if (item.linkCard?.url) {
        const lcSig = JSON.stringify(item.linkCard);
        if (!linkCardEl || linkCardEl._lcSig !== lcSig) {
          const freshLc = buildTwLinkCardNode(item.linkCard);
          freshLc._lcSig = lcSig;
          if (linkCardEl) linkCardEl.replaceWith(freshLc);
          else insertBeforeTokens(freshLc);
          linkCardEl = freshLc;
        }
      } else if (linkCardEl) {
        linkCardEl.remove();
        linkCardEl = null;
      }
    }

    const nextTokSig = JSON.stringify(item.tokens || []);
    if ((card._twTokSig || '') !== nextTokSig) {
      card._twTokSig = nextTokSig;
      let tokRow = findDirectChild('xxdb-sb-tw-tokens') || card.querySelector('.xxdb-sb-tw-tokens');
      if (item.tokens?.length) {
        if (!tokRow) {
          tokRow = document.createElement('div');
          tokRow.className = 'xxdb-sb-tw-tokens';
          card.append(tokRow);
        } else {
          tokRow.replaceChildren();
        }
        for (const tok of item.tokens) {
          const btn = document.createElement('a');
          btn.className = 'xxdb-sb-tw-ca';
          btn.href = tok.href;
          if (tok.symbol) btn.title = tok.symbol;
          if (newTab) { btn.target = '_blank'; btn.rel = 'noopener noreferrer'; }
          if (tok.avatar) {
            const tImg = document.createElement('img');
            tImg.className = 'xxdb-sb-tw-ca-av';
            tImg.src = tok.avatar;
            tImg.alt = '';
            tImg.loading = 'lazy';
            tImg.referrerPolicy = 'no-referrer';
            tImg.onerror = () => tImg.remove();
            btn.append(tImg);
          }
          if (tok.launchpadIcon) {
            const lpImg = document.createElement('img');
            lpImg.className = 'xxdb-sb-tw-ca-lp';
            lpImg.src = tok.launchpadIcon;
            lpImg.alt = tok.launchpad || '';
            lpImg.loading = 'lazy';
            lpImg.referrerPolicy = 'no-referrer';
            lpImg.onerror = () => lpImg.remove();
            btn.append(lpImg);
          } else if (tok.launchpad) {
            const lpWrap = document.createElement('span');
            lpWrap.className = 'xxdb-sb-tw-ca-lp';
            lpWrap.title = LAUNCHPAD_META[tok.launchpad]?.label || tok.launchpad;
            lpWrap.append(makeLaunchpadFallbackSvg(tok.launchpad));
            btn.append(lpWrap);
          }
          const ts = document.createElement('span');
          ts.textContent = (tok.symbol || 'Token') + ' ↗';
          btn.append(ts);
          if (tok.mc || tok.pct24h) {
            const tm = document.createElement('em');
            tm.className = 'xxdb-sb-tw-ca-meta';
            if (tok.pct24h) tm.dataset.down = String(Boolean(tok.pctDown || tok.pct24h.startsWith('-')));
            tm.textContent = [tok.mc, tok.pct24h].filter(Boolean).join(' ');
            btn.append(tm);
          }
          btn.addEventListener('click', e => navigateHref(tok.href, e));
          tokRow.append(btn);
        }
      } else if (tokRow) {
        tokRow.remove();
      }
    }
  }

  function buildItemNode(item, zh, newTab, curPath, period = '24h', itemKeyOverride = '') {
    if (item.kind === 'track') {
      const resolvedSide = item.side || item.dir || normalizeTrackSide(item);
      const actionSide = resolveTrackActionKey(item) || resolvedSide;
      const isDown = resolvedSide === 'sell' || Boolean(item.down);
      const card = document.createElement('div');
      card._xxItem = item;
      card.setAttribute('data-xxdb-sb-part', 'row');
      card.setAttribute('data-xxdb-sb-kind', 'track');
      card.dataset.xxdbSbPart = 'row';
      card.dataset.xxdbSbKind = 'track';
      card.dataset.side = resolvedSide;
      card.dataset.down = String(isDown);
      const key = itemKeyOverride || getStreamItemKey(item);
      if (key) card.dataset.xxdbSbItemId = key;
      card.tabIndex = 0;
      const hp = normPath(item.href);
      if (hp) card.dataset.xxdbSbHref = hp;
      if (hp && hp === curPath) card.setAttribute('data-xxdb-sb-current', 'true');
      card.addEventListener('click', e => navigateHref(card._xxItem?.href, e));
      card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') navigateHref(card._xxItem?.href, e); });

      const r1 = document.createElement('div');
      r1.className = 'xxdb-sb-tr-time';
      const tEl = document.createElement('time');
      tEl.textContent = item.time || (zh ? '实时' : 'Live');
      const agoEl = document.createElement('span');
      agoEl.textContent = resolveItemDisplayAge(item);
      r1.append(tEl, agoEl);

      const r2 = document.createElement('div');
      r2.className = 'xxdb-sb-tr-maker';
      const avSeed = String(item.walletAddress || item.makerHref || item.maker || '').trim();
      card._walletAvUrl = item.walletAvatar || '';
      card._walletAvSeed = avSeed;
      const avW = makeWalletAvatarBox(item.walletAvatar, avSeed);
      const cleanMaker = stripOuterRemarkBrackets(item.maker || '');
      const wBtn = document.createElement('button');
      wBtn.type = 'button';
      wBtn.className = 'xxdb-sb-wallet-btn';
      const wb = document.createElement('b');
      wb.textContent = cleanMaker;
      wb.title = item.walletAddress ? `${cleanMaker} (${item.walletAddress})` : cleanMaker;
      if (item.makerColor) wb.style.color = item.makerColor;
      wBtn.append(wb);
      wBtn.disabled = !item.makerHref;
      wBtn.addEventListener('click', e => {
        e.stopPropagation();
        const mh = card._xxItem?.makerHref;
        if (mh) navigateHref(mh, e);
      });
      r2.append(avW, wBtn);
      if (item.pnl) {
        const pnl = document.createElement('span');
        pnl.className = 'xxdb-sb-tr-pnl';
        pnl.dataset.down = String(Boolean(item.pnlDown));
        pnl.textContent = item.pnl;
        r2.append(pnl);
      }

      const r3 = document.createElement('div');
      r3.className = 'xxdb-sb-tr-trade';
      const dot = document.createElement('i');
      dot.className = 'xxdb-sb-dot';
      dot.dataset.side = actionSide;
      const side = document.createElement('span');
      side.className = 'xxdb-sb-side';
      side.dataset.side = actionSide;
      side.dataset.down = String(isDown);
      side.textContent = item.sideText || '—';
      const amt = document.createElement('em');
      amt.className = 'xxdb-sb-amt';
      syncUnitAmount(amt, item.amount || '—', resolveItemUnitChain(item));
      const pill = document.createElement('span');
      pill.className = 'xxdb-sb-tok-pill';
      pill.title = item.symbol || '';
      const hideDupEmojiAv = !item.tokenAvatar && startsWithLeadingEmoji(item.symbol);
      const sym = document.createElement('em');
      sym.textContent = item.symbol || '—';
      sym.title = item.symbol || '';
      if (hideDupEmojiAv) {
        pill.append(sym);
      } else {
        const avT = makeAvatarBox('xxdb-sb-av-tok', item.tokenAvatar, item.symbol, {
          onFail: u => { pill._failedTokAv = u; }
        });
        pill.append(avT, sym);
      }
      r3.append(dot, side, amt, pill);
      const showTrack24h = currentOpts.trackToken24h !== false;
      const track24h = showTrack24h ? resolveTrackItemPct24h(item) : null;
      if (track24h) {
        const badge24h = document.createElement('span');
        badge24h.className = 'xxdb-sb-tr-24h';
        badge24h.setAttribute('data-track-24h', 'true');
        badge24h.dataset.track24h = 'true';
        badge24h.dataset.trend = track24h.pctNum > 0 ? 'up' : (track24h.pctNum < 0 ? 'down' : 'flat');
        badge24h.dataset.down = String(track24h.down);
        badge24h.textContent = track24h.pct;
        badge24h.title = (zh ? '24h 涨跌幅: ' : '24h change: ') + track24h.pct;
        r3.append(badge24h);
      }

      const r4 = document.createElement('div');
      r4.className = 'xxdb-sb-tr-foot';
      r4.textContent = (zh ? '市值: ' : 'MC: ') + (item.mc || '—');

      card.append(r1, r2, r3, r4);
      return card;
    }

    if (item.kind === 'twitter') {
      const card = document.createElement('div');
      card._xxItem = item;
      card._twStructSig = twitterStructSig(item);
      card.setAttribute('data-xxdb-sb-part', 'row');
      card.setAttribute('data-xxdb-sb-kind', 'twitter');
      card.dataset.xxdbSbPart = 'row';
      card.dataset.xxdbSbKind = 'twitter';
      const key = itemKeyOverride || getStreamItemKey(item);
      if (key) card.dataset.xxdbSbItemId = key;
      const hp = normPath(item.href);
      if (hp) card.dataset.xxdbSbHref = hp;
      if (hp && hp === curPath) card.setAttribute('data-xxdb-sb-current', 'true');
      card.addEventListener('click', e => {
        const liveHref = card._xxItem?.href;
        if (!liveHref) return;
        if (e?.target?.closest?.('a, button')) return;
        if (typeof window !== 'undefined' && typeof window.getSelection === 'function') {
          const sel = String(window.getSelection() || '');
          if (sel.length > 0) return;
        }
        navigateHref(liveHref, e);
      });

      const head = document.createElement('div');
      head.className = 'xxdb-sb-tw-head';
      const av = makeAvatarBox('xxdb-sb-tw-av', item.authorAvatar, item.author);
      const who = document.createElement('div');
      who.className = 'xxdb-sb-tw-who';
      const nameSpan = document.createElement('span');
      nameSpan.className = 'xxdb-sb-tw-name';
      nameSpan.textContent = item.author;
      who.append(nameSpan);
      if (item.verified) who.append(makeTwVerifiedBadge());
      const handleSpan = document.createElement('span');
      handleSpan.className = 'xxdb-sb-tw-handle';
      handleSpan.textContent = item.handle;
      who.append(handleSpan);
      head.append(av, who);

      if (item.action) {
        const tag = document.createElement('span');
        tag.className = 'xxdb-sb-tw-act';
        tag.textContent = item.action;
        head.append(tag);
      }
      const twAgo = resolveItemDisplayAge(item);
      if (twAgo) {
        const ago = document.createElement('span');
        ago.className = 'xxdb-sb-tw-ago';
        ago.textContent = twAgo;
        if (item.timestamp) ago.title = item.timestamp;
        head.append(ago);
      }
      if (item.tweetUrl) {
        const xLink = document.createElement('a');
        xLink.className = 'xxdb-sb-tw-ext';
        xLink.href = item.tweetUrl;
        xLink.target = '_blank';
        xLink.rel = 'noopener noreferrer';
        xLink.textContent = '↗';
        const isSquareLink = /binance\.com\/[^/]*square/i.test(item.tweetUrl) || item.action === '广场' || item.action === 'Square';
        xLink.title = isSquareLink
          ? (zh ? '打开币安广场原帖' : 'Open on Binance Square')
          : (zh ? '打开 X 原推' : 'Open on X');
        xLink.addEventListener('click', e => e.stopPropagation());
        head.append(xLink);
      }
      card.append(head);

      syncTwitterCardContent(card, item, zh, newTab, head);
      return card;
    }

    if (Array.isArray(item.wallets) && item.wallets.length > 0) {
      const wrap = document.createElement('div');
      wrap._xxItem = item;
      wrap._walletsSig = JSON.stringify(item.wallets) + '|' + resolveItemUnitChain(item);
      wrap.setAttribute('data-xxdb-sb-part', 'row');
      wrap.setAttribute('data-xxdb-sb-kind', 'monitor');
      wrap.dataset.xxdbSbPart = 'row';
      wrap.dataset.xxdbSbKind = 'monitor';
      const key = getStreamItemKey(item);
      if (key) wrap.dataset.xxdbSbItemId = key;
      const hp = normPath(item.href);
      if (hp) wrap.dataset.xxdbSbHref = hp;
      if (hp && hp === curPath) wrap.setAttribute('data-xxdb-sb-current', 'true');
      wrap.append(buildTokenLinkNode(item, zh, newTab, curPath, period));
      wrap.append(buildMonitorWalletsDom(item.wallets, zh, newTab, resolveItemUnitChain(item)));
      return wrap;
    }

    const tokNode = buildTokenLinkNode(item, zh, newTab, curPath, period);
    const key = getStreamItemKey(item);
    if (key) tokNode.dataset.xxdbSbItemId = key;
    return tokNode;
  }

  function updateTokenLinkInPlace(row, item, zh, curPath, period = '24h', favOpts = null) {
    if (!row) return;
    row._xxItem = item;
    const hp = normPath(item.href);
    if (hp) row.dataset.xxdbSbHref = hp;
    else delete row.dataset.xxdbSbHref;
    if (hp && hp === curPath) row.setAttribute('data-xxdb-sb-current', 'true');
    else row.removeAttribute('data-xxdb-sb-current');
    if (item.href && row.getAttribute('href') !== item.href) row.href = item.href;

    const avBox = row.querySelector('.xxdb-sb-tok-av');
    if (avBox) {
      const avImg = [...(avBox.children || [])].find(c => c.tagName === 'IMG');
      const avFallback = [...(avBox.children || [])].find(c => c.tagName === 'I');
      const failedAvUrl = avBox.dataset?.failedUrl || '';
      const effectiveAv = (item.avatar && item.avatar !== failedAvUrl) ? item.avatar : '';
      if (effectiveAv) {
        if (avBox.dataset?.failedUrl) delete avBox.dataset.failedUrl;
        if (avImg) {
          if (avImg.getAttribute('src') !== effectiveAv) {
            avImg.src = effectiveAv;
            avImg.onerror = () => {
              avImg.remove();
              avBox.dataset.failedUrl = effectiveAv;
              const existingI = [...(avBox.children || [])].find(c => c.tagName === 'I');
              if (!existingI) {
                const i = document.createElement('i');
                i.textContent = avatarFallbackGlyph(item.title);
                avBox.insertBefore(i, avBox.firstElementChild || null);
              }
            };
          }
        } else {
          if (avFallback) avFallback.remove();
          const img = document.createElement('img');
          img.src = effectiveAv;
          img.alt = '';
          img.loading = 'lazy';
          img.referrerPolicy = 'no-referrer';
          img.onerror = () => {
            img.remove();
            avBox.dataset.failedUrl = effectiveAv;
            const existingI = [...(avBox.children || [])].find(c => c.tagName === 'I');
            if (!existingI) {
              const i = document.createElement('i');
              i.textContent = avatarFallbackGlyph(item.title);
              avBox.insertBefore(i, avBox.firstElementChild || null);
            }
          };
          avBox.insertBefore(img, avBox.firstElementChild || null);
        }
      } else if (avImg) {
        avImg.remove();
        if (!avFallback) {
          const i = document.createElement('i');
          i.textContent = avatarFallbackGlyph(item.title);
          avBox.insertBefore(i, avBox.firstElementChild || null);
        }
      } else if (avFallback) {
        const wantCh = avatarFallbackGlyph(item.title);
        if (avFallback.textContent !== wantCh) avFallback.textContent = wantCh;
      } else {
        const i = document.createElement('i');
        i.textContent = avatarFallbackGlyph(item.title);
        avBox.insertBefore(i, avBox.firstElementChild || null);
      }
      syncLaunchpadBadge(avBox, item);
    }

    const titleEl = row.querySelector('[data-xxdb-sb-part="title"]');
    if (titleEl && item.title) {
      if (titleEl.textContent !== item.title) titleEl.textContent = item.title;
      if (titleEl.title !== item.title) titleEl.title = item.title;
    }
    const topEl = row.querySelector('.xxdb-sb-tok-top');
    const liveAge = resolveItemDisplayAge(item);
    if (topEl) {
      let ageEl = topEl.querySelector('.xxdb-sb-tok-age');
      if (liveAge) {
        if (!ageEl) {
          ageEl = document.createElement('span');
          ageEl.className = 'xxdb-sb-tok-age';
          topEl.append(ageEl);
        }
        if (ageEl.textContent !== liveAge) ageEl.textContent = liveAge;
      } else if (ageEl) {
        ageEl.remove();
      }
    }

    const rawValue = String(item.value || '').trim();
    const hasInflowValue = Boolean(rawValue && !rawValue.endsWith('%'));
    const dispPct = resolveTokenDisplayPct(item, period);

    const valEl = row.querySelector('[data-xxdb-sb-part="value"]');
    if (valEl) {
      valEl.dataset.down = String(Boolean(item.down));
      syncUnitAmount(valEl, hasInflowValue ? rawValue : '', resolveItemUnitChain(item));
    }

    const subEl = row.querySelector('[data-xxdb-sb-part="sub"]');
    if (subEl) {
      syncTokenSubRow(subEl, item, liveAge, zh);
    }

    const pctEl = row.querySelector('[data-xxdb-sb-part="pct"]');
    if (pctEl) {
      pctEl.dataset.period = period;
      pctEl.dataset.pctDown = String(Boolean(dispPct.down));
      if (!hasInflowValue) pctEl.dataset.solo = 'true';
      else delete pctEl.dataset.solo;
      const wantPct = dispPct.text || '';
      if (pctEl.textContent !== wantPct) pctEl.textContent = wantPct;
    }
    if (favOpts && typeof favOpts === 'object') {
      syncFavRowActions(row, { isFav: Boolean(favOpts.isFav), isAtTop: Boolean(favOpts.isAtTop), zh });
      syncFavRowNote(row, item, { isFav: Boolean(favOpts.isFav), zh, fallbackChain: favOpts.fallbackChain || '' });
    } else if (row.dataset?.favDraggable === 'true') {
      syncFavRowActions(row, {
        isFav: true,
        isAtTop: row.querySelector?.('[data-fav-act="pin"]')?.dataset?.pinnedTop === 'true',
        zh
      });
      syncFavRowNote(row, item, { isFav: true, zh });
    } else {
      syncFavRowActions(row, { isFav: false, isAtTop: false, zh });
      syncFavRowNote(row, item, { isFav: false, zh });
    }
  }

  function updateExistingCard(node, item, zh, newTab, curPath, period = '24h') {
    if (!node || !item) return false;
    const expectedDomKind = item.kind === 'track'
      ? 'track'
      : item.kind === 'twitter'
        ? 'twitter'
        : (Array.isArray(item.wallets) && item.wallets.length > 0 ? 'monitor' : 'token');
    if (node.dataset?.xxdbSbKind !== expectedDomKind) return false;

    if (expectedDomKind === 'twitter') {
      node._xxItem = item;
      node._twStructSig = twitterStructSig(item);
      const hp = normPath(item.href);
      if (hp) {
        node.dataset.xxdbSbHref = hp;
        node.setAttribute('data-xxdb-sb-href', hp);
      } else {
        delete node.dataset.xxdbSbHref;
        node.removeAttribute('data-xxdb-sb-href');
      }
      if (hp && hp === curPath) node.setAttribute('data-xxdb-sb-current', 'true');
      else node.removeAttribute('data-xxdb-sb-current');

      const head = node.querySelector('.xxdb-sb-tw-head');
      if (head) {
        const avBox = head.querySelector('.xxdb-sb-tw-av');
        if (avBox) {
          const avImg = avBox.querySelector('img');
          if (item.authorAvatar) {
            if (avImg) {
              if (avImg.getAttribute('src') !== item.authorAvatar) avImg.src = item.authorAvatar;
            } else {
              avBox.replaceChildren();
              const nextAv = makeAvatarBox('xxdb-sb-tw-av', item.authorAvatar, item.author);
              if (nextAv.firstChild) avBox.append(nextAv.firstChild);
            }
          } else if (avImg) {
            avBox.replaceChildren();
            const i = document.createElement('i');
            i.textContent = Array.from(item.author || '·')[0];
            avBox.append(i);
          }
        }
        const nameEl = head.querySelector('.xxdb-sb-tw-name');
        if (nameEl && item.author && nameEl.textContent !== item.author) nameEl.textContent = item.author;
        const whoEl = head.querySelector('.xxdb-sb-tw-who');
        if (whoEl) {
          let verEl = whoEl.querySelector('.xxdb-sb-tw-verified');
          if (item.verified && !verEl) {
            verEl = makeTwVerifiedBadge();
            if (nameEl && nameEl.parentElement === whoEl) whoEl.insertBefore(verEl, nameEl.nextSibling);
            else whoEl.prepend(verEl);
          } else if (!item.verified && verEl) {
            verEl.remove();
          }
        }
        const handleEl = head.querySelector('.xxdb-sb-tw-handle');
        if (handleEl && item.handle !== undefined && handleEl.textContent !== item.handle) handleEl.textContent = item.handle;

        const extLink = head.querySelector('.xxdb-sb-tw-ext');
        let actEl = head.querySelector('.xxdb-sb-tw-act');
        if (item.action) {
          if (!actEl) {
            actEl = document.createElement('span');
            actEl.className = 'xxdb-sb-tw-act';
            const beforeNode = head.querySelector('.xxdb-sb-tw-ago') || extLink || null;
            head.insertBefore(actEl, beforeNode);
          }
          if (actEl.textContent !== item.action) actEl.textContent = item.action;
        } else if (actEl) {
          actEl.remove();
        }

        let agoEl = head.querySelector('.xxdb-sb-tw-ago');
        const twAgo = resolveItemDisplayAge(item);
        if (twAgo) {
          if (!agoEl) {
            agoEl = document.createElement('span');
            agoEl.className = 'xxdb-sb-tw-ago';
            head.insertBefore(agoEl, extLink || null);
          }
          if (agoEl.textContent !== twAgo) agoEl.textContent = twAgo;
          if (item.timestamp) agoEl.title = item.timestamp;
        } else if (agoEl) {
          agoEl.remove();
        }
        if (item.tweetUrl) {
          if (extLink) {
            if (extLink.getAttribute('href') !== item.tweetUrl) extLink.href = item.tweetUrl;
          } else {
            const xLink = document.createElement('a');
            xLink.className = 'xxdb-sb-tw-ext';
            xLink.href = item.tweetUrl;
            xLink.target = '_blank';
            xLink.rel = 'noopener noreferrer';
            xLink.textContent = '↗';
            const isSquareLink = /binance\.com\/[^/]*square/i.test(item.tweetUrl) || item.action === '广场' || item.action === 'Square';
            xLink.title = isSquareLink
              ? (zh ? '打开币安广场原帖' : 'Open on Binance Square')
              : (zh ? '打开 X 原推' : 'Open on X');
            xLink.addEventListener('click', e => e.stopPropagation());
            head.append(xLink);
          }
        } else if (extLink) {
          extLink.remove();
        }
      }

      syncTwitterCardContent(node, item, zh, newTab, head);
      return true;
    }

    if (expectedDomKind === 'track') {
      node._xxItem = item;
      const resolvedSide = item.side || item.dir || normalizeTrackSide(item);
      const actionSide = resolveTrackActionKey(item) || resolvedSide;
      const isDown = resolvedSide === 'sell' || Boolean(item.down);
      node.dataset.side = resolvedSide;
      node.dataset.down = String(isDown);
      const hp = normPath(item.href);
      if (hp) node.dataset.xxdbSbHref = hp;
      else delete node.dataset.xxdbSbHref;
      if (hp && hp === curPath) node.setAttribute('data-xxdb-sb-current', 'true');
      else node.removeAttribute('data-xxdb-sb-current');

      const tEl = node.querySelector('.xxdb-sb-tr-time time');
      const wantTime = item.time || (zh ? '实时' : 'Live');
      if (tEl && tEl.textContent !== wantTime) tEl.textContent = wantTime;
      const agoEl = node.querySelector('.xxdb-sb-tr-time span');
      const wantAgo = resolveItemDisplayAge(item);
      if (agoEl && agoEl.textContent !== wantAgo) agoEl.textContent = wantAgo;

      const cleanMaker = stripOuterRemarkBrackets(item.maker || '');
      const wBtn = node.querySelector('.xxdb-sb-wallet-btn');
      if (wBtn) {
        wBtn.disabled = !item.makerHref;
        const wb = wBtn.querySelector('b');
        if (wb) {
          if (wb.textContent !== cleanMaker) wb.textContent = cleanMaker;
          wb.title = item.walletAddress ? `${cleanMaker} (${item.walletAddress})` : cleanMaker;
          wb.style.color = item.makerColor || '';
        }
      }

      const makerRow = node.querySelector('.xxdb-sb-tr-maker');
      if (makerRow) {
        const nextWalletAv = item.walletAvatar || '';
        const nextWalletSeed = String(item.walletAddress || item.makerHref || item.maker || '').trim();
        if ((node._walletAvUrl || '') !== nextWalletAv || (!nextWalletAv && (node._walletAvSeed || '') !== nextWalletSeed)) {
          node._walletAvUrl = nextWalletAv;
          node._walletAvSeed = nextWalletSeed;
          const oldAv = makerRow.querySelector('.xxdb-sb-av-wallet');
          const freshAv = makeWalletAvatarBox(nextWalletAv, nextWalletSeed);
          if (oldAv) {
            makerRow.insertBefore(freshAv, oldAv);
            oldAv.remove();
          } else {
            makerRow.insertBefore(freshAv, makerRow.firstElementChild || null);
          }
        }
        let pnlEl = makerRow.querySelector('.xxdb-sb-tr-pnl');
        if (item.pnl) {
          if (!pnlEl) {
            pnlEl = document.createElement('span');
            pnlEl.className = 'xxdb-sb-tr-pnl';
            makerRow.append(pnlEl);
          }
          pnlEl.dataset.down = String(Boolean(item.pnlDown));
          if (pnlEl.textContent !== item.pnl) pnlEl.textContent = item.pnl;
        } else if (pnlEl) {
          pnlEl.remove();
        }
      }

      const dot = node.querySelector('.xxdb-sb-dot');
      if (dot) dot.dataset.side = actionSide;
      const sideEl = node.querySelector('.xxdb-sb-side');
      if (sideEl) {
        sideEl.dataset.side = actionSide;
        sideEl.dataset.down = String(isDown);
        const wantSideText = item.sideText || '—';
        if (sideEl.textContent !== wantSideText) sideEl.textContent = wantSideText;
      }
      const amtEl = node.querySelector('.xxdb-sb-amt');
      if (amtEl) syncUnitAmount(amtEl, item.amount || '—', resolveItemUnitChain(item));
      const pill = node.querySelector('.xxdb-sb-tok-pill');
      const symEl = node.querySelector('.xxdb-sb-tok-pill > em');
      if (pill) {
        const wantTitle = item.symbol || '';
        if (pill.title !== wantTitle) pill.title = wantTitle;
        const effectiveTokAv = (item.tokenAvatar && item.tokenAvatar !== pill._failedTokAv) ? item.tokenAvatar : '';
        if (effectiveTokAv) pill._failedTokAv = '';
        const hideDupEmojiAv = !effectiveTokAv && startsWithLeadingEmoji(item.symbol);
        const avBox = pill.querySelector('.xxdb-sb-av-tok');
        if (hideDupEmojiAv) {
          if (avBox) avBox.remove();
        } else if (effectiveTokAv) {
          const avImg = avBox ? [...(avBox.children || [])].find(c => c.tagName === 'IMG') : null;
          if (!avBox || !avImg || avImg.getAttribute('src') !== effectiveTokAv) {
            if (avBox) avBox.remove();
            pill.insertBefore(makeAvatarBox('xxdb-sb-av-tok', effectiveTokAv, item.symbol, {
              onFail: u => { pill._failedTokAv = u; }
            }), symEl || null);
          }
        } else {
          const wantGlyph = avatarFallbackGlyph(item.symbol);
          const avImg = avBox ? [...(avBox.children || [])].find(c => c.tagName === 'IMG') : null;
          const avI = avBox ? [...(avBox.children || [])].find(c => c.tagName === 'I') : null;
          if (avBox && !avImg && avI) {
            if (avI.textContent !== wantGlyph) avI.textContent = wantGlyph;
          } else {
            if (avBox) avBox.remove();
            pill.insertBefore(makeAvatarBox('xxdb-sb-av-tok', '', item.symbol), symEl || null);
          }
        }
      }
      if (symEl) {
        const wantSym = item.symbol || '—';
        if (symEl.textContent !== wantSym) symEl.textContent = wantSym;
        const wantTitle = item.symbol || '';
        if (symEl.title !== wantTitle) symEl.title = wantTitle;
      }
      const r3El = node.querySelector('.xxdb-sb-tr-trade');
      if (r3El) {
        const showTrack24h = currentOpts.trackToken24h !== false;
        const track24h = showTrack24h ? resolveTrackItemPct24h(item) : null;
        let badge24h = r3El.querySelector('[data-track-24h]');
        if (track24h) {
          if (!badge24h) {
            badge24h = document.createElement('span');
            badge24h.className = 'xxdb-sb-tr-24h';
            badge24h.setAttribute('data-track-24h', 'true');
            badge24h.dataset.track24h = 'true';
            r3El.insertBefore(badge24h, (pill && pill.parentElement === r3El) ? (pill.nextElementSibling || null) : null);
          }
          const wantTrend = track24h.pctNum > 0 ? 'up' : (track24h.pctNum < 0 ? 'down' : 'flat');
          if (badge24h.dataset.trend !== wantTrend) badge24h.dataset.trend = wantTrend;
          if (badge24h.dataset.down !== String(track24h.down)) badge24h.dataset.down = String(track24h.down);
          if (badge24h.textContent !== track24h.pct) badge24h.textContent = track24h.pct;
          const want24hTitle = (zh ? '24h 涨跌幅: ' : '24h change: ') + track24h.pct;
          if (badge24h.title !== want24hTitle) badge24h.title = want24hTitle;
        } else if (badge24h) {
          badge24h.remove();
        }
      }
      const footEl = node.querySelector('.xxdb-sb-tr-foot');
      if (footEl) {
        const wantFoot = (zh ? '市值: ' : 'MC: ') + (item.mc || '—');
        if (footEl.textContent !== wantFoot) footEl.textContent = wantFoot;
      }
      return true;
    }

    if (expectedDomKind === 'monitor') {
      node._xxItem = item;
      const hp = normPath(item.href);
      if (hp) node.dataset.xxdbSbHref = hp;
      else delete node.dataset.xxdbSbHref;
      if (hp && hp === curPath) node.setAttribute('data-xxdb-sb-current', 'true');
      else node.removeAttribute('data-xxdb-sb-current');

      const innerLink = node.querySelector('a[data-xxdb-sb-kind="token"]');
      updateTokenLinkInPlace(innerLink, item, zh, curPath, period);

      const unitChain = resolveItemUnitChain(item);
      const nextWSig = JSON.stringify(item.wallets || []) + '|' + unitChain;
      if ((node._walletsSig || '') !== nextWSig) {
        node._walletsSig = nextWSig;
        node.querySelector('.xxdb-sb-mon-wallets')?.remove();
        node.append(buildMonitorWalletsDom(item.wallets, zh, newTab, unitChain));
      }
      return true;
    }

    updateTokenLinkInPlace(node, item, zh, curPath, period);
    return true;
  }

  function refreshNodeAges(node, itemOverride = null, nowMs = Date.now()) {
    if (!node) return;
    const item = itemOverride || node._xxItem;
    if (!item || typeof item !== 'object') return;
    const kind = node.dataset?.xxdbSbKind || item.kind || 'token';
    if (kind === 'track') {
      const agoEl = node.querySelector?.('.xxdb-sb-tr-time span');
      if (agoEl) {
        const next = resolveItemDisplayAge(item, nowMs);
        if (agoEl.textContent !== next) agoEl.textContent = next;
      }
      return;
    }
    if (kind === 'twitter') {
      const agoEl = node.querySelector?.('.xxdb-sb-tw-head .xxdb-sb-tw-ago');
      if (agoEl) {
        const next = resolveItemDisplayAge(item, nowMs);
        if (next && agoEl.textContent !== next) agoEl.textContent = next;
      }
      const qData = item.quoted || item.quote;
      if (qData) {
        const qAgoEl = node.querySelector?.('.xxdb-sb-tw-quote-ago');
        if (qAgoEl) {
          const qNext = resolveItemDisplayAge(qData, nowMs);
          if (qNext && qAgoEl.textContent !== qNext) qAgoEl.textContent = qNext;
        }
      }
      return;
    }
    const tokEl = kind === 'monitor' ? (node.querySelector?.('a[data-xxdb-sb-kind="token"]') || node) : node;
    const liveAge = resolveItemDisplayAge(item, nowMs);
    const ageEl = tokEl?.querySelector?.('.xxdb-sb-tok-age');
    if (ageEl && liveAge && ageEl.textContent !== liveAge) {
      ageEl.textContent = liveAge;
    }
    if (!item.mc && liveAge) {
      const subEl = tokEl?.querySelector?.('[data-xxdb-sb-part="sub"]');
      if (subEl) {
        const wantSub = item.strategyGroup ? (liveAge + ' · ' + item.strategyGroup) : liveAge;
        if (subEl.textContent !== wantSub) subEl.textContent = wantSub;
      }
    }
    if (kind === 'monitor' && Array.isArray(item.wallets) && item.wallets.length) {
      for (const actEl of node.querySelectorAll?.('.xxdb-sb-mon-wact') || []) {
        const w = actEl._xxWallet;
        if (!w) continue;
        const nextWText = [w.action, resolveWalletDisplayAge(w, nowMs)].filter(Boolean).join(' · ');
        if (nextWText && actEl.textContent !== nextWText) actEl.textContent = nextWText;
      }
    }
  }

  function refreshVisibleAges(nowMs = Date.now()) {
    const refMs = Number.isFinite(Number(nowMs)) && Number(nowMs) > 0 ? Number(nowMs) : Date.now();
    for (const view of colViews.values()) {
      if (!view || !view.list || view.aside?.dataset?.xxdbSbCollapsed === 'true') continue;
      for (const node of view.list.children || []) {
        if (node?.dataset?.xxdbSbPart === 'row') refreshNodeAges(node, null, refMs);
      }
    }
  }

  function syncCurrentMarkers(listEl, curPath) {
    for (const el of listEl?.querySelectorAll?.('[data-xxdb-sb-href]') || []) {
      const match = el.dataset.xxdbSbHref && el.dataset.xxdbSbHref === curPath;
      if (match) el.setAttribute('data-xxdb-sb-current', 'true');
      else el.removeAttribute('data-xxdb-sb-current');
    }
  }

  const loadMoreState = new Map();

  function getLoadMoreState(scopeOrFeed, colChain = activeChain) {
    const raw = String(scopeOrFeed || '');
    const key = raw.includes(':') ? raw : scopeIdFor(colChain || 'solana', raw);
    let st = loadMoreState.get(key);
    if (!st) {
      st = {
        loading: false,
        ended: false,
        page: 1,
        lastTriggerAt: 0,
        needScroll: false,
        scrollingFeeder: false,
        immediateScroll: false,
        scrollStartedAt: 0,
        readAttempts: 0,
        feederOffset: 0,
        prevScrollHeight: 0,
        prevItemCount: 0,
        noGrowthCount: 0,
        hasPaged: false
      };
      loadMoreState.set(key, st);
    }
    return st;
  }

  function syncViewFooter(view, col, itemCount = 0) {
    if (!view?.footer) return;
    const fk = feedKeyForCol(col);
    const base = feedBaseKey(fk);
    const colChain = resolveColEffectiveChain(col);
    const scopeKey = scopeIdFor(colChain, fk);
    const zh = isZh();
    if (FEEDS[base]?.localOnly || itemCount <= 0) {
      view.footer.hidden = true;
      return;
    }
    const st = getLoadMoreState(scopeKey);
    const state = st.ended ? 'ended' : (st.loading ? 'loading' : 'idle');
    view.footer.hidden = false;
    view.footer.dataset.state = state;
    view.footer.textContent = st.ended
      ? (zh ? '没有更多了' : 'No more items')
      : (zh ? '加载更多…' : 'Loading more…');
  }

  function syncFooterForScope(feedKey, targetChain) {
    const cols = getCols();
    const isTw = feedBaseKey(feedKey) === 'twitter';
    for (const col of cols) {
      if (col.collapsed || feedKeyForCol(col) !== feedKey) continue;
      const colChain = resolveColEffectiveChain(col);
      if (!isTw && colChain !== targetChain) continue;
      const view = colViews.get(col.id);
      if (!view) continue;
      const cached = getCache(colChain, feedKey);
      syncViewFooter(view, col, Array.isArray(cached) ? cached.length : 0);
    }
  }

  function dispatchFeederScrollEvent(doc, scroller) {
    try {
      const win = doc?.defaultView || (typeof window !== 'undefined' ? window : null);
      const EvCtor = win?.Event || (typeof Event === 'function' ? Event : null);
      if (typeof scroller?.dispatchEvent === 'function') {
        scroller.dispatchEvent(EvCtor ? new EvCtor('scroll', { bubbles: false }) : { type: 'scroll', bubbles: false, target: scroller });
      }
    } catch {}
  }

  function restoreFeederScrollTop(doc, explicitScroller = null) {
    const scroller = explicitScroller || findFeederScroller(doc);
    if (!scroller) return null;
    try { scroller.scrollTop = 0; } catch {}
    if (typeof scroller.scrollTo === 'function') {
      try { scroller.scrollTo({ top: 0, behavior: 'auto' }); } catch {}
    }
    dispatchFeederScrollEvent(doc, scroller);
    return scroller;
  }

  function scrollFeederByStep(doc, st, prevCount = 0, explicitScroller = null) {
    const scroller = explicitScroller || findFeederScroller(doc);
    if (!scroller) return { ok: false, scroller: null };
    const ch = Number(scroller.clientHeight) || 600;
    const sh = Number(scroller.scrollHeight) || 0;
    const curTop = Math.max(Number(scroller.scrollTop) || 0, Number(st.feederOffset) || 0);
    const step = Math.max(240, Math.round(ch * 0.9));
    const maxTop = Math.max(0, sh - ch);
    const nextTop = maxTop > 0 ? Math.min(maxTop, curTop + step) : (curTop + step);
    st.loading = true;
    st.needScroll = false;
    st.scrollingFeeder = true;
    if (!st.scrollStartedAt) st.scrollStartedAt = Date.now();
    st.prevScrollHeight = sh;
    st.feederOffset = nextTop;
    st.prevItemCount = prevCount;
    try { scroller.scrollTop = nextTop; } catch {}
    if (typeof scroller.scrollTo === 'function') {
      try { scroller.scrollTo({ top: nextTop, behavior: 'auto' }); } catch {}
    }
    dispatchFeederScrollEvent(doc, scroller);
    return { ok: true, scroller, nextTop, sh };
  }

  async function loadMoreForScope(feedKey, colChain = activeChain, opts = {}) {
    const base = feedBaseKey(feedKey);
    const feed = FEEDS[base];
    if (!feed || feed.localOnly) return { ok: false, ended: true, reason: 'no_paging' };
    const colLow = String(colChain || '').trim().toLowerCase();
    const resolvedChain = isChainDependentFeed(feedKey)
      ? (colLow === 'all' ? 'all' : (normalizeDebotChainKey(colChain || activeChain || 'solana') || 'solana'))
      : 'all';
    const scopeKey = scopeIdFor(resolvedChain, feedKey);
    const st = getLoadMoreState(scopeKey);
    if (st.loading || st.ended) return { ok: false, skipped: true, ended: st.ended };

    const isApiActive = API_FEED_SET.has(base) && hasFetchImpl(opts) && !isApiFallbackActive(scopeKey);
    if (isApiActive) {
      if (base === 'track' || base === 'twitter') {
        if (!st.nextCursor) {
          st.ended = true;
          syncFooterForScope(feedKey, resolvedChain);
          return { ok: true, appended: 0, ended: true };
        }
        st.loading = true;
        syncFooterForScope(feedKey, resolvedChain);
        const res = await fetchDeBotFeedViaApi(feedKey, resolvedChain, { ...opts, cursor: st.nextCursor });
        st.loading = false;
        if (!res || !res.ok) {
          syncFooterForScope(feedKey, resolvedChain);
          return { ok: false, reason: res?.reason || 'api_error' };
        }
        const prev = getCache(resolvedChain, feedKey) || [];
        const mergeOpts = { appendOlder: true, ...(base === 'track' && resolvedChain !== 'all' ? { chain: resolvedChain } : {}) };
        const merged = mergeStreamItems(prev, res.items, cacheCapForFeed(feedKey), mergeOpts);
        const appendedCount = Math.max(0, merged.items.length - prev.length);
        st.nextCursor = res.next || '';
        st.hasPaged = true;
        if (!res.next || appendedCount === 0 || merged.items.length >= cacheCapForFeed(feedKey)) {
          st.ended = true;
        }
        if (appendedCount > 0) {
          saveCache(resolvedChain, feedKey, merged.items);
          syncViewsForScope(feedKey, resolvedChain, merged.items, '', []);
        }
        syncFooterForScope(feedKey, resolvedChain);
        return { ok: true, appended: appendedCount, ended: st.ended };
      }

      if (base === 'monitor') {
        const nextPage = (st.page || 1) + 1;
        st.loading = true;
        syncFooterForScope(feedKey, resolvedChain);
        const res = await fetchDeBotFeedViaApi(feedKey, resolvedChain, { ...opts, page: nextPage });
        st.loading = false;
        if (!res || !res.ok) {
          syncFooterForScope(feedKey, resolvedChain);
          return { ok: false, reason: res?.reason || 'api_error' };
        }
        st.page = nextPage;
        st.hasPaged = true;
        const prev = getCache(resolvedChain, feedKey) || [];
        const existingKeys = new Set(prev.map(it => parseTokenHref(it?.href || '', resolvedChain).key).filter(Boolean));
        const newTokens = res.items.filter(it => {
          const k = parseTokenHref(it?.href || '', resolvedChain).key;
          return !k || !existingKeys.has(k);
        });
        const { items: mergedItems, appendedCount } = appendUniqueTokenItems(prev, res.items, 240);
        if (!res.items.length || appendedCount === 0) {
          st.ended = true;
        }
        if (appendedCount > 0) {
          saveCache(resolvedChain, feedKey, mergedItems);
          syncViewsForScope(feedKey, resolvedChain, mergedItems);
          scheduleTokenMetricsEnrichment(feedKey, mergedItems, resolvedChain);
          if (newTokens.length) {
            scheduleMonitorOwnWalletsEnrichment(feedKey, newTokens, resolvedChain, {
              ...opts,
              persistTarget: mergedItems
            });
          }
        }
        syncFooterForScope(feedKey, resolvedChain);
        return { ok: true, page: nextPage, appended: appendedCount, ended: st.ended };
      }

      st.loading = false;
      st.ended = true;
      syncFooterForScope(feedKey, resolvedChain);
      return { ok: true, appended: 0, ended: true };
    }

    const normUrl = targetNormalizedUrlForScope(feedKey, resolvedChain);
    const frame = framesByUrl.get(normUrl) || ensureFrameForScope(feedKey, resolvedChain, false);
    const prevCount = (getCache(resolvedChain, feedKey) || []).length;
    st.scrollStartedAt = Date.now();
    st.readAttempts = 0;
    st.immediateScroll = Boolean(opts?.immediate);

    const scheduleSafetyReset = targetFrame => {
      if (typeof setTimeout !== 'function') return;
      if (st.safetyTimer) {
        try { clearTimeout(st.safetyTimer); } catch {}
        st.safetyTimer = 0;
      }
      st.safetyTimer = setTimeout(() => {
        st.safetyTimer = 0;
        if ((st.loading || st.needScroll || st.scrollingFeeder) && Date.now() - (st.scrollStartedAt || 0) >= 12000) {
          try { if (targetFrame?.contentDocument) restoreFeederScrollTop(targetFrame.contentDocument); } catch {}
          st.loading = false;
          st.needScroll = false;
          st.scrollingFeeder = false;
          st.readAttempts = 0;
          st.immediateScroll = false;
          syncFooterForScope(feedKey, resolvedChain);
        }
      }, 12100);
      if (typeof st.safetyTimer?.unref === 'function') st.safetyTimer.unref();
    };

    let doc = null;
    try { doc = frame && frame.contentDocument; } catch { doc = null; }
    if (!doc || !doc.body) {
      st.loading = true;
      st.needScroll = true;
      st.scrollingFeeder = false;
      syncFooterForScope(feedKey, resolvedChain);
      setTimer(300);
      scheduleSafetyReset(frame);
      return { ok: true, pendingFrame: true };
    }

    const sc = scrollFeederByStep(doc, st, prevCount, opts?.scroller || null);
    if (!sc.ok) {
      st.loading = false;
      st.needScroll = false;
      st.scrollingFeeder = false;
      st.ended = true;
      syncFooterForScope(feedKey, resolvedChain);
      return { ok: true, appended: 0, ended: true };
    }
    syncFooterForScope(feedKey, resolvedChain);

    if (opts?.immediate) {
      pollAll();
    } else {
      setTimer(300);
      if (typeof setTimeout === 'function') {
        const t = setTimeout(() => {
          if (st.scrollingFeeder && isDomConnected(dock)) pollAll();
        }, 320);
        if (typeof t?.unref === 'function') t.unref();
        scheduleSafetyReset(frame);
      }
    }
    return { ok: true, scrollingFeeder: true, targetTop: sc.nextTop };
  }

  function renderItemsIntoView(view, col, items, emptyOverride = '', newKeys = []) {
    if (view?.favDragging) return;
    const newTab = Boolean(currentOpts.sidebarNewTab);
    const curPath = (typeof location !== 'undefined' ? location.pathname : '').toLowerCase();
    const fk = feedKeyForCol(col);
    const colChain = resolveColEffectiveChain(col);
    const isStream = feedBaseKey(fk) === 'twitter' || fk === 'track';
    const isTokenFeed = TOKEN_FEED_SET.has(col.active);
    const isFavFeed = col.active === 'fav';
    const tokSort = isTokenFeed ? normalizeTokSortSpec(col.tokSort) : null;
    const displayPeriod = tokSort ? tokSort.period : '24h';
    const expectedUnit = colChain === 'all' ? '' : unitForDebotChain(colChain);
    const favOrder = isFavFeed ? getCurrentFavOrder() : [];

    let displayItems = items;
    let filterChanged = false;
    if (fk === 'track') {
      const tf = cleanColTrFilter(col.trFilter);
      const rawMin = String(tf.minAmt ?? '').trim();
      const filterSig = JSON.stringify([tf.sides, Boolean(tf.amtOn), rawMin, rawMin ? expectedUnit : '', colChain]);
      filterChanged = Boolean(view.lastFilterSig && view.lastFilterSig !== filterSig);
      view.lastFilterSig = filterSig;
      displayItems = filterTrackItems(items, tf, expectedUnit);
    } else {
      view.lastFilterSig = '';
      if (isTokenFeed) {
        displayItems = sortTokenItems(items, tokSort);
        if (isFavFeed && (tokSort?.dir || 'none') === 'none' && favOrder.length) {
          displayItems = applyFavManualOrder(displayItems, favOrder, colChain);
        }
      }
    }

    const scope = scopeIdFor(colChain, fk);
    const zh = isZh();
    const renderPrefs = zh + ':' + newTab;

    let effectiveEmpty = emptyOverride;
    if (!displayItems.length && items.length && fk === 'track') {
      effectiveEmpty = zh
        ? `当前过滤无匹配交易（共 ${items.length} 条缓存，可调整勾选类型或最小金额）`
        : `No trades match filter (${items.length} buffered)`;
    }

    const track24hOn = currentOpts.trackToken24h !== false;
    const track24hSig = (fk === 'track' && track24hOn)
      ? displayItems.map(it => resolveTrackItemPct24h(it)?.pct || '')
      : null;
    const favNotesSig = isFavFeed ? displayItems.map(it => getFavNoteForItem(it, colChain)) : null;
    const sig = JSON.stringify([scope, displayPeriod, tokSort?.dir || 'none', isFavFeed ? favOrder : null, favNotesSig, fk === 'track' ? track24hOn : null, track24hSig, displayItems, newTab, currentLang, effectiveEmpty]);
    if (sig === view.lastSig && view.streamScope === scope) {
      syncCurrentMarkers(view.list, curPath);
      syncViewFooter(view, col, displayItems.length);
      let tokIdx = 0;
      for (const node of view.list.children || []) {
        if (node?.dataset?.xxdbSbPart === 'row') refreshNodeAges(node);
        if (isFavFeed && node?.dataset?.xxdbSbKind === 'token' && node._xxItem) {
          const isAtTop = tokIdx === 0 && (tokSort?.dir || 'none') === 'none';
          syncFavRowActions(node, { isFav: true, isAtTop, zh });
          syncFavRowNote(node, node._xxItem, { isFav: true, zh, fallbackChain: colChain });
          tokIdx++;
        }
      }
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
      noteText.className = 'xxdb-sb-empty-text';
      noteText.textContent = effectiveEmpty || (zh ? 'DeBot 当前暂无可显示数据' : 'No data available from DeBot');
      note.append(noteText);
      const rawCf = cleanColChainFilter(col.chainFilter);
      const baseFk = feedBaseKey(fk);
      const showAutoBtn = rawCf !== 'auto' && isChainDependentFeed(fk);
      const showAllBtn = (baseFk === 'track' || baseFk === 'fav' || baseFk === 'recent') && colChain !== 'all';
      if (showAutoBtn || showAllBtn) {
        const acts = document.createElement('div');
        acts.className = 'xxdb-sb-empty-actions';
        if (showAutoBtn) {
          const autoUnit = unitForDebotChain(activeChain) || String(activeChain || 'solana').toUpperCase();
          const bAuto = document.createElement('button');
          bAuto.type = 'button';
          bAuto.className = 'xxdb-sb-empty-btn';
          bAuto.dataset.xxdbEmptyAct = 'auto';
          bAuto.textContent = zh ? `切回跟随 (${autoUnit})` : `Follow page (${autoUnit})`;
          bAuto.addEventListener('click', e => {
            e.stopPropagation();
            applyColChainSwitch(view, col.id, 'auto');
          });
          acts.append(bAuto);
        }
        if (showAllBtn) {
          const bAll = document.createElement('button');
          bAll.type = 'button';
          bAll.className = 'xxdb-sb-empty-btn';
          bAll.dataset.xxdbEmptyAct = 'all';
          bAll.textContent = zh ? '查看全部链' : 'View all chains';
          bAll.addEventListener('click', e => {
            e.stopPropagation();
            applyColChainSwitch(view, col.id, 'all');
          });
          acts.append(bAll);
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
    const prevScrollHeight = Number(view.list.scrollHeight) || 0;
    let anchorNode = null;
    let anchorRel = 0;
    if (!scopeChanged && prevScrollTop > 20) {
      for (const c of view.list.children || []) {
        if (c.dataset?.xxdbSbPart !== 'row') continue;
        if (typeof c.offsetTop === 'number' && Number.isFinite(c.offsetTop)) {
          const ch = Number(c.offsetHeight) || 0;
          if (c.offsetTop + ch > prevScrollTop) {
            anchorNode = c;
            anchorRel = prevScrollTop - c.offsetTop;
            break;
          }
        }
      }
    }

    const nextMap = new Map();
    const desiredNodes = [];
    const seenKeys = new Map();
    let newlyAddedCount = 0;

    for (let i = 0; i < displayItems.length; i++) {
      const item = displayItems[i];
      const baseKey = getStreamItemKey(item) || ('idx:' + i);
      const dupCount = seenKeys.get(baseKey) || 0;
      seenKeys.set(baseKey, dupCount + 1);
      const rowKey = dupCount === 0 ? baseKey : (baseKey + '#' + dupCount);
      const row24hVal = item?.kind === 'track'
        ? (track24hOn ? (resolveTrackItemPct24h(item)?.pct || '') : false)
        : null;
      const rowNoteVal = isFavFeed ? getFavNoteForItem(item, colChain) : '';
      const itemSig = JSON.stringify([item, zh, newTab, displayPeriod, row24hVal, rowNoteVal]);
      const prevEntry = view.rowMap.get(rowKey);

      const isNewItem = Boolean(newKeySet && newKeySet.has(baseKey));
      let node = null;
      if (prevEntry && prevEntry.node) {
        if (!isNewItem) prevEntry.node.classList?.remove?.('xxdb-sb-stream-enter');
        if (prevEntry.sig === itemSig) {
          node = prevEntry.node;
          refreshNodeAges(node, item);
          const hp = node.dataset?.xxdbSbHref || '';
          if (hp) {
            if (hp === curPath) node.setAttribute('data-xxdb-sb-current', 'true');
            else node.removeAttribute('data-xxdb-sb-current');
          }
        } else if (updateExistingCard(prevEntry.node, item, zh, newTab, curPath, displayPeriod)) {
          node = prevEntry.node;
        }
      }

      if (!node) {
        node = buildItemNode(item, zh, newTab, curPath, displayPeriod, rowKey);
        if (isNewItem) {
          node.classList.add('xxdb-sb-stream-enter');
          const clearEnter = () => node.classList.remove('xxdb-sb-stream-enter');
          node.addEventListener?.('animationend', clearEnter, { once: true });
          if (typeof setTimeout === 'function') setTimeout(clearEnter, 420);
          newlyAddedCount++;
        }
      }
      if (isFavFeed && node?.dataset?.xxdbSbKind === 'token') {
        const isAtTop = i === 0 && (tokSort?.dir || 'none') === 'none';
        syncFavRowActions(node, { isFav: true, isAtTop, zh });
        syncFavRowNote(node, item, { isFav: true, zh, fallbackChain: colChain });
      } else {
        syncFavRowActions(node, { isFav: false, isAtTop: false, zh });
        syncFavRowNote(node, item, { isFav: false, zh, fallbackChain: colChain });
      }
      nextMap.set(rowKey, { node, sig: itemSig });
      desiredNodes.push(node);
    }

    if (scopeChanged || view.rowMap.size === 0) {
      const frag = document.createDocumentFragment();
      for (const n of desiredNodes) frag.append(n);
      if (view.footer) frag.append(view.footer);
      view.list.replaceChildren(frag);
    } else {
      const curKids = view.list.children || [];
      const expectedTotal = desiredNodes.length + (view.footer ? 1 : 0);
      let sameOrder = curKids.length === expectedTotal;
      if (sameOrder) {
        for (let i = 0; i < desiredNodes.length; i++) {
          if (curKids[i] !== desiredNodes[i]) { sameOrder = false; break; }
        }
        if (sameOrder && view.footer && curKids[desiredNodes.length] !== view.footer) sameOrder = false;
      }
      if (!sameOrder) {
        const desiredSet = new Set(desiredNodes);
        if (view.footer) desiredSet.add(view.footer);
        for (const existingChild of [...curKids]) {
          if (!desiredSet.has(existingChild)) existingChild.remove();
        }
        for (let i = 0; i < desiredNodes.length; i++) {
          const wantNode = desiredNodes[i];
          const currentAtPos = view.list.children?.[i] || null;
          if (currentAtPos !== wantNode) {
            view.list.insertBefore(wantNode, currentAtPos);
          }
        }
        if (view.footer && view.list.children?.[desiredNodes.length] !== view.footer) {
          view.list.append(view.footer);
        }
      }
    }
    view.rowMap = nextMap;
    syncViewFooter(view, col, displayItems.length);

    const setListScrollTopIfChanged = targetTop => {
      const want = Math.max(0, Number(targetTop) || 0);
      const cur = Number(view.list.scrollTop) || 0;
      if (Math.abs(cur - want) >= 1) view.list.scrollTop = want;
    };

    if (scopeChanged) {
      setListScrollTopIfChanged(0);
      view.savedScrollTop = 0;
    } else if (isStream && prevScrollTop <= 20) {
      setListScrollTopIfChanged(0);
      view.savedScrollTop = 0;
    } else if (prevScrollTop > 20) {
      const nextHeight = Number(view.list.scrollHeight) || 0;
      if (anchorNode && anchorNode.parentElement === view.list && typeof anchorNode.offsetTop === 'number' && Number.isFinite(anchorNode.offsetTop) && nextHeight > 0) {
        setListScrollTopIfChanged(anchorNode.offsetTop + anchorRel);
      } else if (!suppressUnread && newlyAddedCount > 0 && nextHeight > prevScrollHeight) {
        setListScrollTopIfChanged(prevScrollTop + (nextHeight - prevScrollHeight));
      } else {
        setListScrollTopIfChanged(prevScrollTop);
      }
    }

    if (!suppressUnread && newlyAddedCount > 0 && prevScrollTop > 20 && view.newPill) {
      view.unreadCount = (view.unreadCount || 0) + newlyAddedCount;
      view.newPill.textContent = zh ? `↑ ${view.unreadCount} 条新动态` : `↑ ${view.unreadCount} new`;
      view.newPill.hidden = false;
    }
    if (fk === 'track' && displayItems.length && track24hOn) {
      scheduleTokenMetricsEnrichment('track', displayItems, colChain);
    }
  }

  function updateXbarStat(view, count, zh) {
    if (!view?.xbarStat) return;
    const span = view.xbarStat.querySelector('span');
    if (!span) return;
    const next = count > 0 ? (zh ? count + ' 条' : String(count)) : (zh ? '实时' : 'Live');
    if (span.textContent !== next) span.textContent = next;
    view.xbarStat.dataset.live = count > 0 ? 'true' : 'false';
  }

  function attachResizer(view, colId) {
    const resizer = document.createElement('div');
    resizer.setAttribute('data-xxdb-sb-resizer', 'true');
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
      view.aside.style.setProperty('--xxdb-sb-w', nextW + 'px');
      setAsideFontScale(view.aside, nextW);
      const pxBadge = view.configBox?.querySelector?.('.xxdb-sb-cfg-px');
      if (pxBadge) pxBadge.textContent = nextW + 'px';
    };

    const onEnd = () => {
      if (!dragging) return;
      dragging = false;
      view.aside.removeAttribute('data-xxdb-sb-resizing');
      if (typeof document !== 'undefined') document.documentElement?.removeAttribute?.('data-xxdb-sb-resizing');
      if (typeof window !== 'undefined') {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
      }
      mutateCol(colId, c => { c.width = lastW; });
    };

    resizer.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 || view.aside.dataset.xxdbSbCollapsed === 'true') return;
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
      view.aside.dataset.xxdbSbResizing = 'true';
      if (typeof document !== 'undefined') document.documentElement?.setAttribute?.('data-xxdb-sb-resizing', 'true');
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

  function isTrackFilterActive(tf) {
    if (!tf) return false;
    if (Array.isArray(tf.sides) && tf.sides.length !== TR_SIDES.length) return true;
    const rawMin = String(tf.minAmt ?? '').trim();
    const num = rawMin === '' ? 0 : Number(rawMin);
    return Boolean(tf.amtOn && Number.isFinite(num) && num > 0);
  }

  function formatTrackFilterTooltip(tf, unit, zh) {
    const base = zh ? '展开/收起追踪筛选抽屉' : 'Toggle tracking filter drawer';
    if (!isTrackFilterActive(tf)) return base;
    const sideMap = zh
      ? { buy: '买入', sell: '卖出', transfer_in: '转入', transfer_out: '转出' }
      : { buy: 'Buy', sell: 'Sell', transfer_in: 'In', transfer_out: 'Out' };
    const sides = Array.isArray(tf?.sides) ? tf.sides : TR_SIDES;
    const sidePart = sides.length === 0
      ? (zh ? '未选方向' : 'No sides')
      : (sides.length === TR_SIDES.length ? (zh ? '全部方向' : 'All sides') : sides.map(s => sideMap[s] || s).join('/'));
    const rawMin = String(tf?.minAmt ?? '').trim();
    const num = rawMin === '' ? 0 : Number(rawMin);
    const amtPart = tf?.amtOn && Number.isFinite(num) && num > 0
      ? (` · ≥ ${rawMin}${unit ? ' ' + unit : ''}`)
      : '';
    return `${base} (${sidePart}${amtPart})`;
  }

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
    const create = tag => (typeof document?.createElementNS === 'function'
      ? document.createElementNS(SVG_NS, tag)
      : document.createElement(tag));
    const svg = create('svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of (paths || [])) {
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

  function createColView(col) {
    const aside = document.createElement('aside');
    aside.setAttribute('data-xxdb-sb', '');
    aside.setAttribute('data-col-id', col.id);
    aside.dataset.xxdbSb = '';
    aside.dataset.colId = col.id;

    const head = part('div', 'head');
    const headTop = document.createElement('div');
    headTop.className = 'xxdb-sb-head-top';
    const colLabel = document.createElement('span');
    colLabel.className = 'xxdb-sb-head-tag';
    const tabsRow = part('div', 'tabs-row');
    const tabsWrap = part('div', 'tabs');
    const trToggleBtn = part('button', 'tr-toggle');
    trToggleBtn.type = 'button';
    trToggleBtn.hidden = true;
    trToggleBtn.setAttribute('aria-haspopup', 'true');
    trToggleBtn.setAttribute('aria-expanded', 'false');
    const trToggleIco = makeSvgIcon(ICON_PATHS.filter, 11);
    trToggleIco.setAttribute('class', 'xxdb-sb-tr-toggle-ico');
    const trToggleLbl = document.createElement('span');
    trToggleLbl.className = 'xxdb-sb-tr-toggle-lbl';
    const trToggleDot = document.createElement('i');
    trToggleDot.className = 'xxdb-sb-tr-toggle-dot';
    trToggleDot.setAttribute('aria-hidden', 'true');
    trToggleBtn.append(trToggleIco, trToggleLbl, trToggleDot);
    trToggleBtn._lbl = trToggleLbl;
    tabsRow.append(tabsWrap, trToggleBtn);
    const actionsWrap = part('div', 'actions');

    const makeAct = (act, iconPaths, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.xxdbSbAct = act;
      b.append(makeSvgIcon(iconPaths, 13));
      b.addEventListener('click', e => { e.stopPropagation(); fn(); });
      return b;
    };

    const cfgBtn = makeAct('cfg', ICON_PATHS.cfg, () => mutateCol(col.id, c => { c.cfg = !c.cfg; }));
    const addBtn = makeAct('add', ICON_PATHS.add, () => globalThis.xxDebotPrefs?.addCol());
    const refreshBtn = makeAct('refresh', ICON_PATHS.refresh, () => {
      const cur = getCols().find(c => c.id === col.id);
      if (cur) triggerColFeedLoad(cur, true);
    });
    const openLink = document.createElement('a');
    openLink.dataset.xxdbSbAct = 'open';
    openLink.target = '_blank';
    openLink.rel = 'noopener noreferrer';
    openLink.append(makeSvgIcon(ICON_PATHS.open, 13));
    const collapseBtn = makeAct('collapse', ICON_PATHS.collapse, () => {
      closeAllTrDrawers();
      mutateCol(col.id, c => { c.collapsed = true; });
    });
    const closeBtn = makeAct('close', ICON_PATHS.close, () => {
      closeAllTrDrawers();
      const all = getCols();
      if (all.length > 1) globalThis.xxDebotPrefs?.setCols(all.filter(c => c.id !== col.id));
      else globalThis.xxDebotPrefs?.part('sidebar', 'native');
    });
    actionsWrap.append(cfgBtn, addBtn, refreshBtn, openLink, collapseBtn, closeBtn);

    const chainBtn = part('button', 'chain-btn');
    chainBtn.type = 'button';
    chainBtn.setAttribute('aria-haspopup', 'true');
    chainBtn.setAttribute('aria-expanded', 'false');
    const chainDot = document.createElement('i');
    chainDot.className = 'xxdb-sb-chain-dot';
    chainDot.setAttribute('aria-hidden', 'true');
    const chainLbl = document.createElement('span');
    chainLbl.className = 'xxdb-sb-chain-lbl';
    const chainChev = makeSvgIcon(ICON_PATHS.chevronDown, 10, '0 0 12 12');
    chainChev.setAttribute('class', 'xxdb-sb-chain-chev');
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
    railLabel.textContent = 'DEBOT';

    aside.append(head, chainMenu, configBox, sortbar, xbar, body, railLabel);
    const view = {
      id: col.id, aside, headTop, colLabel, chainBtn, chainMenu, chainMenuOpen: false, chainMenuSig: '',
      tabsRow, tabsWrap, trToggleBtn, trDrawerOpen: false, actionsWrap, cfgBtn, addBtn, refreshBtn, openLink,
      collapseBtn, closeBtn, expandBtn, configBox, trbar, sortbar, xbar, xbarStat: null, body, list, footer, newPill,
      trInput: null, rowMap: new Map(), lastSig: '', streamScope: '', unreadCount: 0,
      savedScrollTop: 0, favDragging: false, suppressFavClickUntil: 0
    };
    list._xxView = view;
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
    footer.addEventListener('click', e => {
      e.stopPropagation();
      const cur = getCols().find(c => c.id === col.id);
      if (!cur || cur.collapsed) return;
      loadMoreForScope(feedKeyForCol(cur), resolveColEffectiveChain(cur));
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
    attachFavDragHandlers(view, col.id);

    newPill.addEventListener('click', e => {
      e.stopPropagation();
      view.unreadCount = 0;
      newPill.hidden = true;
      try { list.scrollTo({ top: 0, behavior: 'smooth' }); } catch { list.scrollTop = 0; }
    });
    list.addEventListener('scroll', () => {
      view.savedScrollTop = Number(list.scrollTop) || 0;
      if (list.scrollTop <= 18 && view.unreadCount > 0) {
        view.unreadCount = 0;
        newPill.hidden = true;
      }
      const cur = getCols().find(c => c.id === col.id);
      if (!cur || cur.collapsed) return;
      const fk = feedKeyForCol(cur);
      const base = feedBaseKey(fk);
      if (FEEDS[base]?.localOnly) return;
      const scrollTop = Number(list.scrollTop) || 0;
      const clientHeight = Number(list.clientHeight) || 0;
      const scrollHeight = Number(list.scrollHeight) || 0;
      if (scrollTop <= 0 || scrollHeight <= 0) return;
      if (scrollTop + clientHeight < scrollHeight - 200) return;
      const colChain = resolveColEffectiveChain(cur);
      const scopeKey = scopeIdFor(colChain, fk);
      const st = getLoadMoreState(scopeKey);
      const now = Date.now();
      if (st.loading || st.ended || now - (st.lastTriggerAt || 0) < 400) return;
      st.lastTriggerAt = now;
      loadMoreForScope(fk, colChain);
    }, { passive: true });
    colViews.set(col.id, view);
    return view;
  }

  function getElementVerticalRect(el) {
    if (typeof el?.getBoundingClientRect === 'function') {
      const r = el.getBoundingClientRect();
      if (r && (r.height > 0 || r.bottom > r.top || r.top !== 0)) {
        const top = Number(r.top) || 0;
        const height = Number(r.height) || ((Number(r.bottom) || 0) - top);
        return { top, bottom: top + height, height };
      }
    }
    const top = Number(el?.offsetTop) || 0;
    const height = Number(el?.offsetHeight) || 48;
    return { top, bottom: top + height, height };
  }

  function attachFavDragHandlers(view, colId) {
    const list = view?.list;
    if (!list || typeof list.addEventListener !== 'function') return;

    list.addEventListener('dragstart', e => {
      const targetRow = e?.target?.closest
        ? e.target.closest('a[data-xxdb-sb-kind="token"][data-fav-draggable="true"]')
        : (e?.target?.dataset?.favDraggable === 'true' ? e.target : null);
      if (targetRow) e.preventDefault?.();
    });

    list.addEventListener('click', e => {
      if (view.suppressFavClickUntil && Date.now() <= view.suppressFavClickUntil) {
        e.preventDefault?.();
        e.stopPropagation?.();
        e.stopImmediatePropagation?.();
      }
    }, true);

    const getDraggableRows = () => [...(list.children || [])].filter(
      el => el?.dataset?.xxdbSbKind === 'token' && el?.dataset?.favDraggable === 'true'
    );

    const docObj = typeof document !== 'undefined' ? document : null;
    const winObj = typeof window !== 'undefined' ? window : null;

    list.addEventListener('pointerdown', e => {
      if (typeof e.button === 'number' && e.button !== 0) return;
      if (e?.target?.closest?.('[data-fav-actions], [data-fav-act], [data-fav-note-editor], [data-fav-note-line], input, button') || e?.target?.dataset?.favAct || e?.target?.dataset?.favActions || e?.target?.dataset?.favNoteEditor || e?.target?.dataset?.favNoteLine || e?.target?.dataset?.favNoteInput) return;
      const curCol = getCols().find(c => c.id === colId);
      if (!curCol || curCol.collapsed || curCol.active !== 'fav') return;
      const row = e?.target?.closest
        ? e.target.closest('a[data-xxdb-sb-kind="token"][data-fav-draggable="true"]')
        : (e?.target?.dataset?.favDraggable === 'true' ? e.target : null);
      if (!row || row.parentElement !== list) return;
      if (row.dataset?.favNoteEditing === 'true') return;

      const startX = Number(e.clientX) || 0;
      const startY = Number(e.clientY) || 0;
      let lastClientY = startY;
      const pointerId = e.pointerId;
      let active = false;
      let finished = false;
      let lastMoveEv = null;
      let autoScrollRaf = 0;
      const preDragNodes = getDraggableRows();
      const preDragItems = preDragNodes.map(r => r._xxItem).filter(Boolean);

      const stopAutoScroll = () => {
        if (autoScrollRaf && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(autoScrollRaf);
        }
        autoScrollRaf = 0;
      };

      const stepAutoScroll = () => {
        if (!active) { autoScrollRaf = 0; return; }
        if (typeof list.getBoundingClientRect === 'function') {
          const lr = list.getBoundingClientRect();
          if (lr && lr.height > 60) {
            const edge = 28;
            let delta = 0;
            if (lastClientY < lr.top + edge) {
              delta = -Math.max(2, Math.round(((lr.top + edge) - lastClientY) / 4));
            } else if (lastClientY > lr.bottom - edge) {
              delta = Math.max(2, Math.round((lastClientY - (lr.bottom - edge)) / 4));
            }
            if (delta !== 0) {
              const maxScroll = Math.max(0, (Number(list.scrollHeight) || 0) - (Number(list.clientHeight) || 0));
              list.scrollTop = Math.max(0, Math.min(maxScroll, (Number(list.scrollTop) || 0) + delta));
            }
          }
        }
        if (active && typeof requestAnimationFrame === 'function') {
          autoScrollRaf = requestAnimationFrame(stepAutoScroll);
        }
      };

      const repositionByPointer = clientY => {
        const siblings = getDraggableRows().filter(r => r !== row);
        if (!siblings.length) return;
        const firstRect = siblings[0] && typeof siblings[0].getBoundingClientRect === 'function'
          ? siblings[0].getBoundingClientRect()
          : null;
        const usingViewportRect = Boolean(firstRect && (firstRect.height > 0 || firstRect.bottom > firstRect.top || firstRect.top !== 0));
        let cmpY = clientY;
        if (!usingViewportRect) {
          const lr = typeof list.getBoundingClientRect === 'function' ? list.getBoundingClientRect() : null;
          const listTop = lr && Number.isFinite(lr.top) ? lr.top : 0;
          cmpY = clientY - listTop + (Number(list.scrollTop) || 0);
        }
        let targetBefore = null;
        for (const sib of siblings) {
          const rect = getElementVerticalRect(sib);
          const mid = rect.top + (rect.height / 2);
          if (cmpY < mid) {
            targetBefore = sib;
            break;
          }
        }
        const childrenArr = [...(list.children || [])];
        const idxRow = childrenArr.indexOf(row);
        if (targetBefore) {
          const idxBefore = childrenArr.indexOf(targetBefore);
          if (idxRow !== idxBefore - 1) {
            list.insertBefore(row, targetBefore);
          }
        } else {
          const lastSib = siblings[siblings.length - 1];
          const idxLast = childrenArr.indexOf(lastSib);
          if (idxRow !== idxLast + 1) {
            const afterLast = lastSib?.nextElementSibling || (view.footer?.parentElement === list ? view.footer : null);
            list.insertBefore(row, afterLast);
          }
        }
      };

      const onMove = ev => {
        if (finished || ev === lastMoveEv) return;
        if (pointerId !== undefined && ev?.pointerId !== undefined && ev.pointerId !== pointerId) return;
        lastMoveEv = ev;
        const cx = Number(ev.clientX) || 0;
        const cy = Number(ev.clientY) || 0;
        lastClientY = cy;
        if (!active) {
          if (Math.hypot(cx - startX, cy - startY) < 5) return;
          active = true;
          view.favDragging = true;
          if (list.dataset) list.dataset.favDragging = 'true';
          list.setAttribute?.('data-fav-dragging', 'true');
          if (row.dataset) row.dataset.favDragActive = 'true';
          row.setAttribute?.('data-fav-drag-active', 'true');
          if (typeof requestAnimationFrame === 'function') {
            autoScrollRaf = requestAnimationFrame(stepAutoScroll);
          }
        }
        ev.preventDefault?.();
        repositionByPointer(cy);
      };

      const finishDrag = ev => {
        if (finished) return;
        if (pointerId !== undefined && ev?.pointerId !== undefined && ev.pointerId !== pointerId) return;
        finished = true;
        stopAutoScroll();
        winObj?.removeEventListener?.('pointermove', onMove);
        winObj?.removeEventListener?.('pointerup', finishDrag);
        winObj?.removeEventListener?.('pointercancel', finishDrag);
        docObj?.removeEventListener?.('pointermove', onMove);
        docObj?.removeEventListener?.('pointerup', finishDrag);
        docObj?.removeEventListener?.('pointercancel', finishDrag);
        list.removeEventListener?.('pointermove', onMove);
        list.removeEventListener?.('pointerup', finishDrag);
        list.removeEventListener?.('pointercancel', finishDrag);

        view.favDragging = false;
        if (list.dataset) delete list.dataset.favDragging;
        list.removeAttribute?.('data-fav-dragging');
        if (row.dataset) delete row.dataset.favDragActive;
        row.removeAttribute?.('data-fav-drag-active');

        if (!active) return;
        view.suppressFavClickUntil = Date.now() + 350;

        if (ev?.type === 'pointercancel') {
          const curNow = getCols().find(c => c.id === colId);
          if (curNow) {
            view.lastSig = '';
            paintColumnView(view, curNow, getCols().length);
          }
          return;
        }

        const postDragNodes = getDraggableRows();
        const postDragItems = postDragNodes.map(r => r._xxItem).filter(Boolean);
        const curNow = getCols().find(c => c.id === colId);
        if (curNow && postDragItems.length) {
          const colChain = resolveColEffectiveChain(curNow);
          const nextOrder = mergeFavOrderAfterDrag(getCurrentFavOrder(), preDragItems, postDragItems, colChain);
          currentOpts = { ...currentOpts, favOrder: nextOrder };
          globalThis.xxDebotPrefs?.setFavOrder?.(nextOrder);
          if (normalizeTokSortSpec(curNow.tokSort).dir !== 'none') {
            mutateCol(curNow.id, c => {
              const prev = normalizeTokSortSpec(c.tokSort);
              c.tokSort = { period: prev.period, dir: 'none' };
            });
          }
          view.lastSig = '';
          const updatedCol = getCols().find(c => c.id === colId) || curNow;
          paintColumnView(view, updatedCol, getCols().length);
        }
      };

      winObj?.addEventListener?.('pointermove', onMove);
      winObj?.addEventListener?.('pointerup', finishDrag);
      winObj?.addEventListener?.('pointercancel', finishDrag);
      docObj?.addEventListener?.('pointermove', onMove);
      docObj?.addEventListener?.('pointerup', finishDrag);
      docObj?.addEventListener?.('pointercancel', finishDrag);
      list.addEventListener('pointermove', onMove);
      list.addEventListener('pointerup', finishDrag);
      list.addEventListener('pointercancel', finishDrag);
    });
  }

  function paintTokenSortBar(view, col, zh) {
    const curSort = normalizeTokSortSpec(col.tokSort);
    if (!view.sortbarBuilt) {
      view.sortbarBuilt = true;
      const group = document.createElement('div');
      group.className = 'xxdb-sb-sort-periods';
      group.setAttribute('role', 'group');
      view.sortPeriodBtns = {};

      for (const p of TOKEN_SORT_PERIODS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'xxdb-sb-sort-btn';
        b.dataset.sortPeriod = p;
        b.dataset.xxdbSortPeriod = p;
        b.addEventListener('click', e => {
          e.stopPropagation();
          mutateCol(col.id, c => {
            const prev = normalizeTokSortSpec(c.tokSort);
            const nextDir = (prev.period !== p || prev.dir === 'none')
              ? 'desc'
              : (prev.dir === 'desc' ? 'asc' : 'none');
            c.tokSort = { period: p, dir: nextDir };
          });
          const updated = getCols().find(c => c.id === col.id);
          if (updated) paintColumnView(view, updated, getCols().length);
        });
        group.append(b);
        view.sortPeriodBtns[p] = b;
      }

      const defBtn = document.createElement('button');
      defBtn.type = 'button';
      defBtn.className = 'xxdb-sb-sort-def';
      defBtn.dataset.sortDefault = 'true';
      defBtn.dataset.xxdbSortReset = 'true';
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
      favResetBtn.className = 'xxdb-sb-fav-order-reset';
      favResetBtn.dataset.favOrderReset = 'true';
      favResetBtn.setAttribute('data-fav-order-reset', 'true');
      favResetBtn.hidden = true;
      favResetBtn.addEventListener('click', e => {
        e.stopPropagation();
        currentOpts = { ...currentOpts, favOrder: [] };
        globalThis.xxDebotPrefs?.setFavOrder?.([]);
        const updated = getCols().find(c => c.id === col.id);
        if (updated) {
          view.lastSig = '';
          paintColumnView(view, updated, getCols().length);
        }
      });

      view.sortbar.append(group, defBtn, favResetBtn);
      view.sortDefBtn = defBtn;
      view.favOrderResetBtn = favResetBtn;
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
    const favOrder = getCurrentFavOrder();
    if (view.favOrderResetBtn) {
      const showFavReset = col.active === 'fav' && favOrder.length > 0;
      view.favOrderResetBtn.hidden = !showFavReset;
      view.favOrderResetBtn.textContent = zh ? '还原' : 'Reset';
      view.favOrderResetBtn.title = zh ? '还原自选默认排序' : 'Reset custom watchlist order';
    }
  }

  function paintTrackFilterBar(view, col, zh) {
    const colChain = resolveColEffectiveChain(col);
    const unit = colChain === 'all'
      ? (zh ? '全链' : 'ALL')
      : (unitForDebotChain(colChain) || 'SOL');
    const tf = cleanColTrFilter(col.trFilter);
    const curMin = String(tf.minAmt ?? '');

    if (!view.trbarBuilt) {
      view.trbarBuilt = true;
      const sides = document.createElement('div');
      sides.className = 'xxdb-sb-tr-sides';
      sides.setAttribute('role', 'group');
      view.trSideBtns = {};
      const makeCheckBtn = (sKey, cls = 'xxdb-sb-tr-side') => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = cls;
        if (sKey) b.dataset.side = sKey;
        b.setAttribute('role', 'checkbox');
        b.setAttribute('aria-checked', 'false');
        const box = document.createElement('span');
        box.className = 'xxdb-sb-tr-chkbox';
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
            if (sKey === 'all') {
              nextSides = curTf.sides.length === TR_SIDES.length ? [] : [...TR_SIDES];
            } else {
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
      amtRow.className = 'xxdb-sb-tr-amtrow';
      const amtChk = makeCheckBtn('', 'xxdb-sb-tr-side xxdb-sb-tr-amt-chk');
      amtChk.dataset.xxdbTrAmtToggle = 'true';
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
      amtBox.className = 'xxdb-sb-tr-amtbox';
      const ge = document.createElement('span');
      ge.className = 'xxdb-sb-tr-ge';
      ge.textContent = '≥';
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'xxdb-sb-tr-min';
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
      input.addEventListener('blur', () => {
        const cur = getCols().find(c => c.id === col.id);
        const saved = cleanColTrFilter(cur?.trFilter).minAmt || '';
        if (input.value !== saved) input.value = saved;
      });
      const unitSpan = document.createElement('span');
      unitSpan.className = 'xxdb-sb-tr-unit';
      const clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'xxdb-sb-tr-clr';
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
      amtBox.append(ge, input, unitSpan, clr);
      amtRow.append(amtChk, amtBox);
      view.trbar.append(sides, amtRow);
      view.trAmtChk = amtChk;
      view.trAmtBox = amtBox;
      view.trInput = input;
      view.trUnitSpan = unitSpan;
      view.trClrBtn = clr;
    }

    const sideLabels = zh
      ? { all: '全部', buy: '买入', sell: '卖出', transfer_in: '转入', transfer_out: '转出' }
      : { all: 'All', buy: 'Buy', sell: 'Sell', transfer_in: 'In', transfer_out: 'Out' };
    const selectedSet = new Set(tf.sides);
    const allChecked = tf.sides.length === TR_SIDES.length;
    view.trSideBtns.all._lbl.textContent = sideLabels.all;
    view.trSideBtns.all.setAttribute('aria-checked', String(allChecked));
    view.trSideBtns.all.dataset.mixed = String(tf.sides.length > 0 && !allChecked);
    for (const sKey of TR_SIDES) {
      const btn = view.trSideBtns[sKey];
      btn._lbl.textContent = sideLabels[sKey];
      btn.setAttribute('aria-checked', String(selectedSet.has(sKey)));
    }
    view.trAmtChk._lbl.textContent = zh ? '金额' : 'Amt';
    view.trAmtChk.setAttribute('aria-checked', String(Boolean(tf.amtOn)));
    view.trAmtChk.title = zh ? '启用/禁用最小金额筛选' : 'Toggle min amount filter';
    view.trAmtBox.dataset.active = String(Boolean(tf.amtOn));
    view.trUnitSpan.textContent = unit;
    view.trInput.setAttribute('aria-label', zh ? `最小 ${unit} 数量` : `Min ${unit} amount`);
    const isFocused = typeof document !== 'undefined' && document.activeElement === view.trInput;
    if (!isFocused && view.trInput.value !== curMin) {
      view.trInput.value = curMin;
    }
    view.trClrBtn.hidden = !curMin;
    view.trClrBtn.title = zh ? '清除金额筛选' : 'Clear amount filter';
  }

  function syncConfigDrawerInPlace(view, col, width, bg, zh, priceTop = Boolean(currentOpts?.tokenPriceTop)) {
    if (!view?.cfgControls) return;
    const { widthBtns, pxBadge, swatchBtns, colorPicker, bgHexBadge, resetBgBtn, orderBtns, badgesLbl, track24hBtn, header24hBtn } = view.cfgControls;
    for (const [w, btn] of widthBtns) {
      btn.setAttribute('aria-pressed', String(width === w));
    }
    if (pxBadge && pxBadge.textContent !== (width + 'px')) {
      pxBadge.textContent = width + 'px';
    }
    for (const [swBg, btn] of swatchBtns) {
      btn.setAttribute('aria-pressed', String(swBg === bg));
    }
    if (colorPicker) {
      const wantPicker = bg || '#111114';
      const isFocused = typeof document !== 'undefined' && document.activeElement === colorPicker;
      if (!isFocused && colorPicker.value !== wantPicker) {
        colorPicker.value = wantPicker;
        colorPicker.setAttribute?.('value', wantPicker);
      }
    }
    if (bgHexBadge) {
      const wantHex = bg ? bg.toUpperCase() : (zh ? '默认' : 'Default');
      if (bgHexBadge.textContent !== wantHex) bgHexBadge.textContent = wantHex;
    }
    if (resetBgBtn) {
      resetBgBtn.disabled = !bg;
    }
    if (orderBtns) {
      orderBtns.pctTopBtn.setAttribute('aria-pressed', String(!priceTop));
      orderBtns.priceTopBtn.setAttribute('aria-pressed', String(priceTop));
    }
    if (badgesLbl) {
      const wantBadgesLbl = zh ? '24h 涨跌标签：' : '24h change badges:';
      if (badgesLbl.textContent !== wantBadgesLbl) badgesLbl.textContent = wantBadgesLbl;
    }
    if (track24hBtn) {
      const on = currentOpts?.trackToken24h !== false;
      track24hBtn.setAttribute('aria-pressed', String(on));
      const wantTxt = zh ? '追踪 24h 涨跌' : 'Track 24h %';
      if (track24hBtn.textContent !== wantTxt) track24hBtn.textContent = wantTxt;
    }
    if (header24hBtn) {
      const on = currentOpts?.headerToken24h !== false;
      header24hBtn.setAttribute('aria-pressed', String(on));
      const wantTxt = zh ? '代币栏 24h 涨跌' : 'Header 24h %';
      if (header24hBtn.textContent !== wantTxt) header24hBtn.textContent = wantTxt;
    }
  }

  function buildFontCfgSection(view, colId, feed, zh) {
    const box = document.createElement('div');
    box.className = 'xxdb-sb-cfg-fonts';
    box.dataset.feed = feed;
    const head = document.createElement('div');
    head.className = 'xxdb-sb-cfg-fonts-head';
    const lbl = document.createElement('span');
    lbl.className = 'xxdb-sb-cfg-fonts-lbl';
    const feedInfo = FEEDS[feed];
    const feedName = feedInfo ? (zh ? feedInfo.zh : feedInfo.en) : feed;
    lbl.textContent = zh ? `字体大小 · ${feedName}` : `Font size · ${feedName}`;
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'xxdb-sb-cfg-fonts-reset';
    resetBtn.textContent = zh ? '重置' : 'Reset';
    resetBtn.title = zh ? '恢复本栏目默认字号' : 'Restore default font sizes for this feed';
    resetBtn.addEventListener('click', e => {
      e.stopPropagation();
      applyColFontReset(colId, feed);
    });
    head.append(lbl, resetBtn);
    const presetRow = document.createElement('div');
    presetRow.className = 'xxdb-sb-cfg-font-presets';
    presetRow.setAttribute('data-xxdb-sb-part', 'cfg-font-presets');
    presetRow.dataset.xxdbSbPart = 'cfg-font-presets';
    presetRow.setAttribute('role', 'group');
    presetRow.setAttribute('aria-label', zh ? '字号快速预设' : 'Quick font presets');
    const mkPresetBtn = (pKey, label, tip) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'xxdb-sb-cfg-font-preset';
      b.setAttribute('data-font-preset', pKey);
      b.dataset.fontPreset = pKey;
      b.textContent = label;
      b.title = tip;
      b.setAttribute('aria-label', tip);
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', e => {
        e?.stopPropagation?.();
        applyColFontPresetLocal(view, colId, pKey);
      });
      return b;
    };
    const presetA = mkPresetBtn(
      'a',
      zh ? '快速设置 A' : 'Preset A',
      zh ? '快速设置 A · 默认原生 (12/11/10px)' : 'Preset A · Default native (12/11/10px)'
    );
    const presetB = mkPresetBtn(
      'b',
      zh ? '快速设置 B' : 'Preset B',
      zh ? '快速设置 B · 舒适放大 (13/12/11px)' : 'Preset B · Large (13/12/11px)'
    );
    presetRow.append(presetA, presetB);
    const grid = document.createElement('div');
    grid.className = 'xxdb-sb-cfg-fonts-grid';
    const rows = new Map();
    for (const field of DEBOT_FONT_FIELDS[feed] || []) {
      const row = document.createElement('div');
      row.className = 'xxdb-sb-cfg-font';
      row.dataset.field = field;
      const name = document.createElement('span');
      name.className = 'xxdb-sb-cfg-font-name';
      const names = DEBOT_FONT_LABELS[field] || [field, field];
      name.textContent = zh ? names[0] : names[1];
      const minus = document.createElement('button');
      minus.type = 'button';
      minus.className = 'xxdb-sb-cfg-font-step';
      minus.dataset.step = '-1';
      minus.textContent = '−';
      minus.setAttribute('aria-label', (zh ? '缩小' : 'Decrease ') + name.textContent);
      const val = document.createElement('span');
      val.className = 'xxdb-sb-cfg-font-px';
      const plus = document.createElement('button');
      plus.type = 'button';
      plus.className = 'xxdb-sb-cfg-font-step';
      plus.dataset.step = '1';
      plus.textContent = '+';
      plus.setAttribute('aria-label', (zh ? '放大' : 'Increase ') + name.textContent);
      const step = delta => e => {
        e.stopPropagation();
        const curCol = getCols().find(c => c.id === colId);
        const cur = resolveColFontPx(curCol, feed)[field] ?? DEBOT_FONT_DEFAULTS[field];
        const next = clampFontPx(cur + delta);
        if (next === null || next === cur) return;
        applyColFontChoice(colId, feed, field, next);
      };
      minus.addEventListener('click', step(-1));
      plus.addEventListener('click', step(1));
      row.append(name, minus, val, plus);
      grid.append(row);
      rows.set(field, { row, val, minus, plus });
    }
    box.append(head, presetRow, grid);
    view.cfgFontControls = { feed, rows, resetBtn, presetA, presetB };
    return box;
  }

  function syncFontCfgInPlace(view, col) {
    const ctl = view?.cfgFontControls;
    if (!ctl) return;
    const px = resolveColFontPx(col, ctl.feed);
    const overrides = cleanColFonts(col?.fonts)[ctl.feed] || {};
    let customized = false;
    for (const [field, { row, val, minus, plus }] of ctl.rows) {
      const cur = px[field];
      const isCustom = Object.hasOwn(overrides, field) && overrides[field] !== DEBOT_FONT_DEFAULTS[field];
      if (isCustom) customized = true;
      const wantTxt = cur + 'px';
      if (val.textContent !== wantTxt) val.textContent = wantTxt;
      row.dataset.custom = String(isCustom);
      minus.disabled = cur <= DEBOT_FONT_MIN;
      plus.disabled = cur >= DEBOT_FONT_MAX;
    }
    ctl.resetBtn.disabled = !customized;
    const activePreset = detectColFontPreset(col, ctl.feed);
    if (ctl.presetA) ctl.presetA.setAttribute('aria-pressed', String(activePreset === 'a'));
    if (ctl.presetB) ctl.presetB.setAttribute('aria-pressed', String(activePreset === 'b'));
  }

  function applyColFontPresetLocal(view, colId, presetKey) {
    const key = String(presetKey || '').trim().toLowerCase();
    if (key !== 'a' && key !== 'b') return;
    const col = getCols().find(c => c.id === colId);
    if (!col) return;
    const nextFonts = buildColPresetFonts(key);
    const cols = getCols().map(c => (c.id === colId ? { ...c, fonts: nextFonts } : c));
    currentOpts = { ...currentOpts, sidebarCols: cols };
    const targetView = view || colViews.get(colId);
    const updatedCol = cols.find(c => c.id === colId);
    if (targetView && updatedCol) {
      applyColFontsToAside(targetView.aside, updatedCol, clampColWidth(updatedCol.width, 288));
      syncFontCfgInPlace(targetView, updatedCol);
    }
    const prefs = globalThis.xxDebotPrefs;
    if (typeof prefs?.applyColFontPreset === 'function') {
      prefs.applyColFontPreset(colId, key);
    } else if (typeof prefs?.updateCol === 'function') {
      prefs.updateCol(colId, { fonts: nextFonts });
    } else if (typeof prefs?.setCols === 'function') {
      mutateCol(colId, c => { c.fonts = nextFonts; });
    }
  }

  function commitColFonts(colId, nextFonts, persist) {
    const cols = getCols().map(c => (c.id === colId ? { ...c, fonts: nextFonts } : c));
    currentOpts = { ...currentOpts, sidebarCols: cols };
    const view = colViews.get(colId);
    const updatedCol = cols.find(c => c.id === colId);
    if (view && updatedCol) {
      applyColFontsToAside(view.aside, updatedCol, clampColWidth(updatedCol.width, 288));
      syncFontCfgInPlace(view, updatedCol);
    }
    const prefs = globalThis.xxDebotPrefs;
    if (persist(prefs)) return;
    if (typeof prefs?.updateCol === 'function') {
      prefs.updateCol(colId, { fonts: nextFonts });
    } else {
      mutateCol(colId, c => { c.fonts = nextFonts; });
    }
  }

  function applyColFontChoice(colId, feed, field, px) {
    if (!Object.hasOwn(DEBOT_FONT_FIELDS, feed) || !DEBOT_FONT_FIELDS[feed].includes(field)) return;
    const cleanPx = clampFontPx(px);
    const storePx = cleanPx === null || cleanPx === DEBOT_FONT_DEFAULTS[field] ? null : cleanPx;
    const col = getCols().find(c => c.id === colId);
    if (!col) return;
    const fonts = cleanColFonts(col.fonts);
    const fields = { ...(fonts[feed] || {}) };
    if (storePx === null) delete fields[field];
    else fields[field] = storePx;
    if (Object.keys(fields).length) fonts[feed] = fields;
    else delete fonts[feed];
    commitColFonts(colId, fonts, prefs => {
      if (typeof prefs?.setColFont !== 'function') return false;
      prefs.setColFont(colId, feed, field, storePx);
      return true;
    });
  }

  function applyColFontReset(colId, feed) {
    const col = getCols().find(c => c.id === colId);
    if (!col) return;
    const fonts = cleanColFonts(col.fonts);
    delete fonts[feed];
    commitColFonts(colId, fonts, prefs => {
      if (typeof prefs?.resetColFonts !== 'function') return false;
      prefs.resetColFonts(colId, feed);
      return true;
    });
  }

  function paintColumnView(view, col, totalCols) {
    if (!view.sortSessionInit) {
      view.sortSessionInit = true;
      if ((col.active === 'recent' || col.active === 'trending')
        && (col.tokSort?.dir !== 'none' || col.tokSort?.period !== '24h')) {
        const resetSort = { period: '24h', dir: 'none' };
        const prefs = globalThis.xxDebotPrefs;
        if (typeof prefs?.updateCol === 'function') {
          if (Array.isArray(currentOpts.sidebarCols)) {
            currentOpts = {
              ...currentOpts,
              sidebarCols: currentOpts.sidebarCols.map(c => (c.id === col.id ? { ...c, tokSort: { ...resetSort } } : c))
            };
          }
          prefs.updateCol(col.id, { tokSort: resetSort });
        } else {
          mutateCol(col.id, c => { c.tokSort = { ...resetSort }; });
        }
        col = { ...col, tokSort: resetSort };
      }
    }
    const zh = isZh();
    const collapsed = Boolean(col.collapsed);
    const width = clampColWidth(col.width, 288);
    const bg = applyColBgToAside(view.aside, col.bg);
    const priceTop = Boolean(currentOpts?.tokenPriceTop);
    syncAsidePriceTop(view.aside, priceTop);
    syncRootPriceTopAttr(priceTop);
    view.aside.dataset.xxdbSbCollapsed = String(collapsed);
    if (view.aside.dataset.xxdbSbResizing !== 'true') {
      view.aside.style.setProperty('--xxdb-sb-w', width + 'px');
    }
    applyColFontsToAside(view.aside, col, width);

    const fk = feedKeyForCol(col);
    const colChain = resolveColEffectiveChain(col);
    const rawChainFilter = cleanColChainFilter(col.chainFilter);
    const scopeKey = scopeIdFor(colChain, fk);
    if (loadingFeeds.has(scopeKey) && !collapsed) view.aside.dataset.xxdbSbLoading = 'true';
    else view.aside.removeAttribute('data-xxdb-sb-loading');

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
    view.addBtn.title = zh ? '在右侧新增一列侧边栏' : 'Add another sidebar column';
    view.addBtn.setAttribute('aria-label', view.addBtn.title);
    view.cfgBtn.title = zh ? '勾选本栏显示内容与宽度' : 'Select feeds & column width';
    view.cfgBtn.setAttribute('aria-label', view.cfgBtn.title);
    view.cfgBtn.setAttribute('aria-pressed', String(Boolean(col.cfg)));
    view.refreshBtn.title = zh ? '刷新' : 'Refresh';
    view.refreshBtn.setAttribute('aria-label', view.refreshBtn.title);
    view.collapseBtn.title = zh ? '折叠此栏' : 'Collapse column';
    view.collapseBtn.setAttribute('aria-label', view.collapseBtn.title);
    view.closeBtn.title = totalCols > 1
      ? (zh ? '移除此列侧边栏' : 'Remove this column')
      : (zh ? '关闭左侧边栏' : 'Close sidebar');
    view.closeBtn.setAttribute('aria-label', view.closeBtn.title);

    const activeFeed = FEEDS[col.active] || FEEDS.monitor;
    view.colLabel.textContent = zh ? (activeFeed.titleZh || activeFeed.zh) : (activeFeed.titleEn || activeFeed.en);
    view.openLink.href = activeFeed.buildUrl(colChain);
    view.openLink.title = zh ? '在新标签页打开原页' : 'Open native page';
    view.openLink.setAttribute('aria-label', view.openLink.title);

    if (!showChainBtn) {
      view.chainMenuOpen = false;
      view.chainMenu.hidden = true;
      view.chainBtn.setAttribute('aria-expanded', 'false');
    } else {
      const supportsAll = col.active === 'track' || col.active === 'fav' || col.active === 'recent';
      const isPinned = rawChainFilter !== 'auto';
      view.chainBtn.dataset.pinned = String(isPinned);
      view.chainBtn.dataset.chain = colChain;
      view.chainBtn.dataset.chainFilter = rawChainFilter;
      view.chainBtn.setAttribute('aria-expanded', String(Boolean(view.chainMenuOpen)));
      if (rawChainFilter === 'auto') {
        const badge = DEBOT_CHAIN_LABELS[colChain]?.badge || colChain.toUpperCase();
        view.chainBtn._lbl.textContent = (zh ? '随·' : 'Auto·') + badge;
        view.chainBtn.title = zh ? `当前链：跟随页面 (${badge})` : `Chain: Follow page (${badge})`;
      } else if (rawChainFilter === 'all' && !supportsAll) {
        const badge = DEBOT_CHAIN_LABELS[colChain]?.badge || colChain.toUpperCase();
        view.chainBtn._lbl.textContent = (zh ? '全·' : 'All·') + badge;
        view.chainBtn.title = zh ? `已锁定全链（此栏当前按 ${badge} 显示）` : `All chains pinned (showing ${badge} here)`;
      } else if (rawChainFilter === 'all') {
        view.chainBtn._lbl.textContent = zh ? '全链' : 'All';
        view.chainBtn.title = zh ? '当前链：全部链' : 'Chain: All chains';
      } else {
        const badge = DEBOT_CHAIN_LABELS[rawChainFilter]?.badge || rawChainFilter.toUpperCase();
        view.chainBtn._lbl.textContent = badge;
        view.chainBtn.title = zh ? `已锁定链：${badge}` : `Pinned chain: ${badge}`;
      }

      const menuSig = JSON.stringify([rawChainFilter, col.active, colChain, zh]);
      if (view.chainMenuSig !== menuSig) {
        view.chainMenuSig = menuSig;
        view.chainMenu.replaceChildren();
        const menuKeys = ['auto', ...(supportsAll ? ['all'] : []), ...DEBOT_SUPPORTED_CHAINS];
        for (const optKey of menuKeys) {
          const optBtn = document.createElement('button');
          optBtn.type = 'button';
          optBtn.className = 'xxdb-sb-chain-opt';
          optBtn.dataset.xxdbChainOpt = optKey;
          optBtn.setAttribute('role', 'menuitemradio');
          optBtn.setAttribute('aria-pressed', String(rawChainFilter === optKey));
          const lblInfo = DEBOT_CHAIN_LABELS[optKey] || { zh: optKey.toUpperCase(), en: optKey.toUpperCase() };
          const nameSpan = document.createElement('span');
          nameSpan.textContent = zh ? lblInfo.zh : lblInfo.en;
          const unitEm = document.createElement('em');
          if (optKey === 'auto') {
            const pageNorm = normalizeDebotChainKey(activeChain || 'solana') || 'solana';
            unitEm.textContent = DEBOT_CHAIN_LABELS[pageNorm]?.badge || pageNorm.toUpperCase();
          } else if (optKey === 'all') {
            unitEm.textContent = zh ? '多链' : 'Multi';
          } else {
            unitEm.textContent = unitForDebotChain(optKey) || '';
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
    view.tabsWrap.style.setProperty('--xxdb-tab-cols', String(tabCount));
    const tabSig = JSON.stringify([col.tabs, col.active, zh]);
    if (view.tabSig !== tabSig) {
      view.tabSig = tabSig;
      view.tabsWrap.replaceChildren();
      for (const key of col.tabs) {
        const f = FEEDS[key];
        if (!f) continue;
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.xxdbSbKey = key;
        b.textContent = zh ? f.zh : f.en;
        b.setAttribute('aria-pressed', String(key === col.active));
        b.addEventListener('click', () => {
          view.chainMenuOpen = false;
          view.chainMenu.hidden = true;
          if (key !== 'track') view.trDrawerOpen = false;
          const prevCol = getCols().find(c => c.id === col.id);
          const prevScopeKey = prevCol ? scopeIdFor(resolveColEffectiveChain(prevCol), feedKeyForCol(prevCol)) : '';
          mutateCol(col.id, c => {
            if (c.active !== key || key === 'recent' || key === 'trending') {
              c.tokSort = { period: '24h', dir: 'none' };
            }
            c.active = key;
          });
          const colsNow = getCols();
          const updated = colsNow.find(c => c.id === col.id);
          if (updated) {
            const nextScopeKey = scopeIdFor(resolveColEffectiveChain(updated), feedKeyForCol(updated));
            if (prevScopeKey && prevScopeKey !== nextScopeKey) {
              const stillUsed = colsNow.some(c => !c.collapsed && scopeIdFor(resolveColEffectiveChain(c), feedKeyForCol(c)) === prevScopeKey);
              if (!stillUsed) cleanupLoadMoreScope(prevScopeKey);
            }
            view.lastSig = '';
            view.streamScope = '';
            view.lastFilterSig = '';
            view.rowMap?.clear();
            paintColumnView(view, updated, colsNow.length);
            triggerColFeedLoad(updated, false);
            pruneUnusedFeederFrames(collectActiveWantedUrls(colsNow));
          }
        });
        view.tabsWrap.append(b);
      }
    }

    view.configBox.hidden = collapsed || !col.cfg;
    if (!view.configBox.hidden) {
      const cfgSig = JSON.stringify([col.tabs, zh]);
      if (view.cfgSig !== cfgSig) {
        view.cfgSig = cfgSig;
        view.configBox.replaceChildren();

        const titleRow = document.createElement('div');
        titleRow.className = 'xxdb-sb-cfg-title';
        titleRow.textContent = zh ? '勾选本栏显示内容：' : 'Show feeds in this column:';
        const checks = document.createElement('div');
        checks.className = 'xxdb-sb-cfg-checks';
        for (const fKey of FEED_ORDER) {
          const f = FEEDS[fKey];
          const checked = col.tabs.includes(fKey);
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'xxdb-sb-cfg-chip';
          chip.setAttribute('role', 'checkbox');
          chip.setAttribute('aria-checked', String(checked));
          const checkBox = document.createElement('span');
          checkBox.className = 'xxdb-sb-cfg-check';
          checkBox.setAttribute('aria-hidden', 'true');
          const labelSpan = document.createElement('span');
          labelSpan.textContent = zh ? f.zh : f.en;
          chip.append(checkBox, labelSpan);
          chip.addEventListener('click', () => {
            mutateCol(col.id, c => {
              if (c.tabs.includes(fKey)) {
                if (c.tabs.length <= 1) return;
                c.tabs = c.tabs.filter(x => x !== fKey);
                if (!c.tabs.includes(c.active)) {
                  const nextKey = c.tabs[0];
                  if (c.active !== nextKey || nextKey === 'recent' || nextKey === 'trending') {
                    c.tokSort = { period: '24h', dir: 'none' };
                  }
                  c.active = nextKey;
                }
              } else {
                c.tabs.push(fKey);
                if (c.active !== fKey || fKey === 'recent' || fKey === 'trending') {
                  c.tokSort = { period: '24h', dir: 'none' };
                }
                c.active = fKey;
              }
            });
          });
          checks.append(chip);
        }

        const widthRow = document.createElement('div');
        widthRow.className = 'xxdb-sb-cfg-widths';
        const wLabel = document.createElement('span');
        wLabel.textContent = zh ? '列宽：' : 'Width:';
        const widthSeg = document.createElement('div');
        widthSeg.className = 'xxdb-sb-cfg-seg';
        const widthBtns = [];
        for (const [w, label] of [[240, zh ? '窄' : 'S'], [288, zh ? '标准' : 'M'], [360, zh ? '宽' : 'L']]) {
          const wb = document.createElement('button');
          wb.type = 'button';
          wb.className = 'xxdb-sb-cfg-w';
          wb.textContent = label;
          wb.setAttribute('aria-pressed', String(width === w));
          wb.addEventListener('click', () => {
            mutateCol(col.id, c => { c.width = w; });
          });
          widthBtns.push([w, wb]);
          widthSeg.append(wb);
        }
        const pxBadge = document.createElement('span');
        pxBadge.className = 'xxdb-sb-cfg-px';
        pxBadge.textContent = width + 'px';
        const doneBtn = document.createElement('button');
        doneBtn.type = 'button';
        doneBtn.className = 'xxdb-sb-cfg-done';
        doneBtn.textContent = zh ? '完成' : 'Done';
        doneBtn.addEventListener('click', () => {
          mutateCol(col.id, c => { c.cfg = false; });
        });
        widthRow.append(wLabel, widthSeg, pxBadge, doneBtn);

        const bgRow = document.createElement('div');
        bgRow.className = 'xxdb-sb-cfg-bg';
        const bgLabel = document.createElement('span');
        bgLabel.className = 'xxdb-sb-cfg-bg-lbl';
        bgLabel.textContent = zh ? '背景色：' : 'Bg:';
        const swatchesWrap = document.createElement('div');
        swatchesWrap.className = 'xxdb-sb-cfg-swatches';
        const swatchBtns = [];
        for (const sw of DEBOT_BG_SWATCHES) {
          const sb = document.createElement('button');
          sb.type = 'button';
          sb.className = 'xxdb-sb-cfg-swatch';
          sb.dataset.bg = sw.bg;
          sb.setAttribute('data-bg', sw.bg);
          sb.title = zh ? sw.zh : sw.en;
          sb.setAttribute('aria-label', sb.title);
          sb.setAttribute('aria-pressed', String(sw.bg === bg));
          sb.style.background = sw.preview;
          if (!sw.bg) sb.dataset.defaultSwatch = 'true';
          sb.addEventListener('click', e => {
            e.stopPropagation();
            applyColBgChoice(col.id, sw.bg);
          });
          swatchBtns.push([sw.bg, sb]);
          swatchesWrap.append(sb);
        }
        const colorPicker = document.createElement('input');
        colorPicker.type = 'color';
        colorPicker.setAttribute('type', 'color');
        colorPicker.className = 'xxdb-sb-cfg-picker';
        colorPicker.value = bg || '#111114';
        colorPicker.setAttribute('value', bg || '#111114');
        colorPicker.title = zh ? '自定义背景颜色' : 'Custom background color';
        colorPicker.setAttribute('aria-label', colorPicker.title);
        colorPicker.addEventListener('input', () => {
          applyColBgChoice(col.id, colorPicker.value);
        });
        colorPicker.addEventListener('change', () => {
          applyColBgChoice(col.id, colorPicker.value);
        });
        const bgHexBadge = document.createElement('span');
        bgHexBadge.className = 'xxdb-sb-cfg-bg-hex';
        bgHexBadge.textContent = bg ? bg.toUpperCase() : (zh ? '默认' : 'Default');
        const resetBgBtn = document.createElement('button');
        resetBgBtn.type = 'button';
        resetBgBtn.className = 'xxdb-sb-cfg-bg-reset';
        resetBgBtn.textContent = zh ? '重置' : 'Reset';
        resetBgBtn.disabled = !bg;
        resetBgBtn.addEventListener('click', e => {
          e.stopPropagation();
          applyColBgChoice(col.id, '');
        });
        bgRow.append(bgLabel, swatchesWrap, colorPicker, bgHexBadge, resetBgBtn);

        const orderRow = document.createElement('div');
        orderRow.className = 'xxdb-sb-cfg-order';
        const orderLbl = document.createElement('span');
        orderLbl.className = 'xxdb-sb-cfg-order-lbl';
        orderLbl.textContent = zh ? '涨跌 / 价格位置：' : 'Metric order:';
        const orderSeg = document.createElement('div');
        orderSeg.className = 'xxdb-sb-cfg-order-seg';
        orderSeg.setAttribute('data-xxdb-sb-part', 'cfg-metric-order');
        orderSeg.dataset.xxdbSbPart = 'cfg-metric-order';
        orderSeg.setAttribute('role', 'group');
        orderSeg.setAttribute('aria-label', zh ? '代币涨跌与价格显示顺序' : 'Token change and price order');
        const mkOrderBtn = (val, text) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'xxdb-sb-cfg-order-btn';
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

        const badgesRow = document.createElement('div');
        badgesRow.className = 'xxdb-sb-cfg-badges';
        badgesRow.setAttribute('data-xxdb-sb-part', 'cfg-24h-toggles');
        badgesRow.dataset.xxdbSbPart = 'cfg-24h-toggles';
        const badgesLbl = document.createElement('span');
        badgesLbl.className = 'xxdb-sb-cfg-order-lbl';
        badgesLbl.textContent = zh ? '24h 涨跌标签：' : '24h change badges:';
        const badgesCtrl = document.createElement('div');
        badgesCtrl.className = 'xxdb-sb-cfg-badges-ctrl';
        badgesCtrl.setAttribute('role', 'group');
        badgesCtrl.setAttribute('aria-label', zh ? '24h 涨跌开关' : '24h change toggles');

        const track24hBtn = document.createElement('button');
        track24hBtn.type = 'button';
        track24hBtn.className = 'xxdb-sb-cfg-badge-btn';
        track24hBtn.setAttribute('data-action', 'trackToken24h');
        track24hBtn.setAttribute('data-track-token-24h', 'true');
        track24hBtn.dataset.action = 'trackToken24h';
        track24hBtn.dataset.trackToken24h = 'true';
        track24hBtn.textContent = zh ? '追踪 24h 涨跌' : 'Track 24h %';
        track24hBtn.setAttribute('aria-pressed', String(currentOpts?.trackToken24h !== false));
        track24hBtn.addEventListener('click', e => {
          if (e?.isTrusted === false) return;
          e?.stopPropagation?.();
          applyTrackToken24hChoice(currentOpts?.trackToken24h === false);
        });

        const header24hBtn = document.createElement('button');
        header24hBtn.type = 'button';
        header24hBtn.className = 'xxdb-sb-cfg-badge-btn';
        header24hBtn.setAttribute('data-action', 'headerToken24h');
        header24hBtn.setAttribute('data-header-token-24h', 'true');
        header24hBtn.dataset.action = 'headerToken24h';
        header24hBtn.dataset.headerToken24h = 'true';
        header24hBtn.textContent = zh ? '代币栏 24h 涨跌' : 'Header 24h %';
        header24hBtn.setAttribute('aria-pressed', String(currentOpts?.headerToken24h !== false));
        header24hBtn.addEventListener('click', e => {
          if (e?.isTrusted === false) return;
          e?.stopPropagation?.();
          applyHeaderToken24hChoice(currentOpts?.headerToken24h === false);
        });

        badgesCtrl.append(track24hBtn, header24hBtn);
        badgesRow.append(badgesLbl, badgesCtrl);

        view.cfgControls = {
          widthBtns,
          pxBadge,
          swatchBtns,
          colorPicker,
          bgHexBadge,
          resetBgBtn,
          orderBtns: { pctTopBtn, priceTopBtn },
          badgesLbl,
          track24hBtn,
          header24hBtn
        };
        view.configBox.append(titleRow, checks, widthRow, bgRow, orderRow, badgesRow);
      }
      syncConfigDrawerInPlace(view, col, width, bg, zh, priceTop);
      const fontFeed = fontFeedForCol(col);
      const fontSig = JSON.stringify([fontFeed, zh]);
      if (view.cfgFontSig !== fontSig || !view.cfgFontBox || view.cfgFontBox.parentElement !== view.configBox) {
        view.cfgFontSig = fontSig;
        const nextFontBox = buildFontCfgSection(view, col.id, fontFeed, zh);
        if (view.cfgFontBox && view.cfgFontBox.parentElement === view.configBox) {
          view.configBox.insertBefore(nextFontBox, view.cfgFontBox);
          view.cfgFontBox.remove();
        } else {
          view.configBox.append(nextFontBox);
        }
        view.cfgFontBox = nextFontBox;
      }
      syncFontCfgInPlace(view, col);
    }

    const isTrackActive = !collapsed && col.active === 'track';
    if (!isTrackActive && view.trDrawerOpen) view.trDrawerOpen = false;
    const showTrDrawer = Boolean(isTrackActive && view.trDrawerOpen);
    view.trToggleBtn.hidden = !isTrackActive;
    view.trbar.hidden = !showTrDrawer;
    if (isTrackActive) {
      paintTrackFilterBar(view, col, zh);
      const tf = cleanColTrFilter(col.trFilter);
      const unit = colChain === 'all' ? (zh ? '全链' : 'ALL') : (unitForDebotChain(colChain) || 'SOL');
      const filteredActive = isTrackFilterActive(tf);
      view.trToggleBtn._lbl.textContent = zh ? '筛选' : 'Filter';
      view.trToggleBtn.setAttribute('aria-expanded', String(showTrDrawer));
      view.trToggleBtn.dataset.filtered = String(filteredActive);
      view.trToggleBtn.title = formatTrackFilterTooltip(tf, unit, zh);
      view.trToggleBtn.setAttribute('aria-label', view.trToggleBtn.title);
    } else {
      view.trToggleBtn.setAttribute('aria-expanded', 'false');
      view.trToggleBtn.dataset.filtered = 'false';
    }

    view.sortbar.hidden = collapsed || !TOKEN_FEED_SET.has(col.active);
    if (!view.sortbar.hidden) {
      paintTokenSortBar(view, col, zh);
    }

    view.xbar.hidden = collapsed || col.active !== 'twitter';
    view.body.hidden = collapsed;
    if (!view.xbar.hidden) {
      const curSub = col.xSub === 'mine' ? 'mine' : (col.xSub === 'rec' ? 'rec' : 'all');
      const xSig = JSON.stringify([curSub, zh]);
      if (view.xSig !== xSig) {
        view.xSig = xSig;
        view.xbar.replaceChildren();
        for (const [subKey, label] of [['all', zh ? '全部动态' : 'All'], ['rec', zh ? '精选动态' : 'Featured'], ['mine', zh ? '我的关注' : 'Following']]) {
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.xxdbXsub = subKey;
          b.setAttribute('data-xxdb-xsub', subKey);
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
        stat.className = 'xxdb-sb-xbar-stat';
        const dot = document.createElement('i');
        dot.setAttribute('aria-hidden', 'true');
        const txtSpan = document.createElement('span');
        stat.append(dot, txtSpan);
        view.xbarStat = stat;
        const manage = document.createElement('a');
        manage.href = FEEDS.twitter.buildUrl();
        manage.target = '_blank';
        manage.rel = 'noopener noreferrer';
        manage.textContent = zh ? '配置账号 ↗' : 'Setup ↗';
        view.xbar.append(stat, manage);
      }
      updateXbarStat(view, getCache('all', fk)?.length || 0, zh);
    }

    if (!collapsed) {
      const cached = getCache(colChain, fk);
      if (cached && cached.length) {
        renderItemsIntoView(view, col, cached);
      } else {
        const f = FEEDS[feedBaseKey(fk)];
        const fallbackMsg = zh ? ('正在读取 DeBot ' + (f?.zh || '') + '…') : ('Loading DeBot ' + (f?.en || '') + '…');
        renderItemsIntoView(view, col, [], feedEmptyMsg.get(scopeKey) || fallbackMsg);
      }
    }
  }

  function stopAgeTimer() {
    if (ageClock) {
      clearInterval(ageClock);
      ageClock = 0;
    }
  }

  function startAgeTimer() {
    if (isDebotSidebarDisabled()) return;
    if (ageClock || typeof setInterval !== 'function') return;
    ageClock = setInterval(() => {
      if (isDebotSidebarDisabled() || typeof document === 'undefined' || document.hidden || !isDomConnected(dock)) return;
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
    if (isDebotSidebarDisabled()) return;
    startAgeTimer();
    if (clock && pollRate === ms) return;
    clearInterval(clock);
    clock = 0;
    pollRate = ms;
    clock = setInterval(pollAll, ms);
    if (typeof clock?.unref === 'function') clock.unref();
  }

  function normalizeFeederUrl(rawHref) {
    if (!rawHref) return '';
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
    try {
      const u = new URL(rawHref, origin);
      const cleanPath = u.pathname.replace(/\/+$/, '') || '/';
      return u.origin + cleanPath + u.search;
    } catch {
      return String(rawHref).trim();
    }
  }

  const WARM_FRAME_TTL_MS = 60000;
  const MAX_WARM_FRAMES = 4;

  function targetNormalizedUrlForScope(feedKey, colChain = activeChain) {
    const base = feedBaseKey(feedKey);
    const feed = FEEDS[base];
    if (!feed || feed.localOnly) return '';
    const stKey = frameStateKeyFor(feedKey, colChain);
    const st = frameStateByUrl.get(stKey) || frameStateByUrl.get(base);
    const pathToUse = (st?.usedFallback && feed.fallbackPath)
      ? feed.fallbackPath
      : feed.buildUrl((base === 'twitter' || base === 'track') ? '' : colChain);
    return normalizeFeederUrl(pathToUse);
  }

  function collectActiveScopes(cols = getCols()) {
    const map = new Map();
    for (const col of cols) {
      if (!col || col.collapsed) continue;
      const fk = feedKeyForCol(col);
      const colChain = resolveColEffectiveChain(col);
      const scopeKey = scopeIdFor(colChain, fk);
      if (!map.has(scopeKey)) {
        map.set(scopeKey, { scopeKey, fk, base: feedBaseKey(fk), colChain });
      }
    }
    return [...map.values()];
  }

  function collectActiveWantedUrls(cols = getCols()) {
    const wanted = new Set();
    const fetchAvailable = hasFetchImpl();
    for (const sc of collectActiveScopes(cols)) {
      const feed = FEEDS[sc.base];
      if (!feed || feed.localOnly) continue;
      if (API_FEED_SET.has(sc.base) && fetchAvailable && !isApiFallbackActive(sc.scopeKey)) continue;
      const u = targetNormalizedUrlForScope(sc.fk, sc.colChain);
      if (u) wanted.add(u);
    }
    return wanted;
  }

  const frameObservers = new Map();
  let prewarmTimer = 0;
  const prewarmStepTimers = new Set();
  let prewarmLastAt = 0;
  let prewarmLastChain = '';

  function clearPrewarmTimers() {
    if (prewarmTimer) {
      try { clearTimeout(prewarmTimer); } catch {}
      prewarmTimer = 0;
    }
    for (const t of prewarmStepTimers) {
      try { clearTimeout(t); } catch {}
    }
    prewarmStepTimers.clear();
  }

  function detachDebotFrameObserver(normUrl) {
    const entry = frameObservers.get(normUrl);
    if (!entry) return;
    try { entry.obs?.disconnect?.(); } catch {}
    if (entry.timer) {
      try { clearTimeout(entry.timer); } catch {}
    }
    frameObservers.delete(normUrl);
  }

  function attachDebotFrameObserver(normUrl, frame) {
    if (!normUrl || !frame || typeof MutationObserver !== 'function') return;
    let doc = null;
    try { doc = frame.contentDocument; } catch { doc = null; }
    if (!doc || String(doc.location?.href || '') === 'about:blank') return;
    const root = doc.body || doc.documentElement;
    if (!root) return;
    const prev = frameObservers.get(normUrl);
    if (prev && prev.root === root) return;
    if (prev) detachDebotFrameObserver(normUrl);
    let timer = 0;
    const triggerSoon = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = 0;
        const cur = frameObservers.get(normUrl);
        if (cur) cur.timer = 0;
        if (typeof document !== 'undefined' && !document.hidden && isDomConnected(dock)) {
          pollAll();
        }
      }, 24);
      if (typeof timer?.unref === 'function') timer.unref();
      const cur = frameObservers.get(normUrl);
      if (cur) cur.timer = timer;
    };
    try {
      const obs = new MutationObserver(() => triggerSoon());
      obs.observe(root, { childList: true, subtree: true, characterData: true });
      frameObservers.set(normUrl, { obs, root, timer: 0 });
    } catch {}
  }

  function destroyFrames() {
    stopTimer();
    clearPrewarmTimers();
    for (const normUrl of [...frameObservers.keys()]) detachDebotFrameObserver(normUrl);
    for (const f of framesByUrl.values()) f.remove();
    framesByUrl.clear();
    frameLastUsedAt.clear();
    if (typeof document !== 'undefined' && document.querySelectorAll) {
      for (const stale of document.querySelectorAll('iframe[data-xxdb-sb-frame]') || []) {
        stale.remove();
      }
    }
    frameStateByUrl.clear();
    chainTabSyncState.clear();
    feedEmptyMsg.clear();
    loadingFeeds.clear();
    feedTries.clear();
  }

  const walletMutationFollowupTimers = new Set();
  function clearWalletMutationFollowupTimers() {
    for (const t of walletMutationFollowupTimers) {
      try { clearTimeout(t); } catch {}
    }
    walletMutationFollowupTimers.clear();
  }

  function unmount(fullTeardown = false) {
    if (fullTeardown) sidebarDisabled = true;
    closeAllTrDrawers();
    destroyFrames();
    pruneUnusedFeederFrames(new Set());
    cancelDebotWsMetricsRefresh();
    cancelDebotWsStreamRefresh();
    cancelDebotNativeFeedRefreshes();
    clearWalletMutationFollowupTimers();
    clearApiRetryTimers();
    wsDirectTrackFreshAt.clear();
    apiFailCounts.clear();
    if (metricsEventTimer) {
      try { clearTimeout(metricsEventTimer); } catch {}
      metricsEventTimer = 0;
      pendingMetricsEventKeys.clear();
    }
    if (metricsPersistTimer) {
      try { clearTimeout(metricsPersistTimer); } catch {}
      metricsPersistTimer = 0;
    }
    if (metricsCacheDirty) flushMetricsCacheNow();
    if (mainDocSyncTimer) { clearTimeout(mainDocSyncTimer); mainDocSyncTimer = 0; }
    if (mainDocObserver) { try { mainDocObserver.disconnect(); } catch {} mainDocObserver = null; mainDocObserverRoot = null; }
    if (persistTimer) {
      try { clearTimeout(persistTimer); } catch {}
      persistTimer = 0;
    }
    if (cacheDirty) flushMemCacheNow();
    dock?.remove();
    dock = null;
    colViews.clear();
    activeChain = '';
    if (typeof document !== 'undefined' && document.documentElement?.hasAttribute?.('data-xxyy-debot-sidebar')) {
      document.documentElement.removeAttribute('data-xxyy-debot-sidebar');
    }
  }

  const isDomConnected = el => Boolean(el && (typeof el.isConnected === 'boolean' ? el.isConnected : el.parentElement));

  function ensureFrameForScope(feedKey, colChain = activeChain, force = false) {
    if (isDebotSidebarDisabled()) return null;
    const base = feedBaseKey(feedKey);
    const feed = FEEDS[base];
    if (!feed || feed.localOnly) return null;
    if (typeof document === 'undefined' || !document.body) return null;

    const scopeKey = scopeIdFor(colChain, feedKey);
    const stKey = frameStateKeyFor(feedKey, colChain);
    if (force) {
      frameStateByUrl.delete(stKey);
      frameStateByUrl.delete(base);
      chainTabSyncState.delete(stKey);
      chainTabSyncState.delete(base);
    }
    const normUrl = targetNormalizedUrlForScope(feedKey, colChain);
    if (!normUrl) return null;

    let frame = framesByUrl.get(normUrl) || null;
    if (force && frame) {
      detachDebotFrameObserver(normUrl);
      frame.remove();
      framesByUrl.delete(normUrl);
      frameLastUsedAt.delete(normUrl);
      feedEmptyMsg.delete(scopeKey);
      frame = null;
    }

    // Deduplicate against any stray DOM feeder iframes with the same normalized URL
    for (const domFrame of document.querySelectorAll?.('iframe[data-xxdb-sb-frame]') || []) {
      const domUrl = normalizeFeederUrl(domFrame.getAttribute?.('src') || domFrame.src || '');
      if (domUrl === normUrl) {
        if (!frame && !force) {
          frame = domFrame;
          framesByUrl.set(normUrl, frame);
        } else if (domFrame !== frame) {
          domFrame.remove();
        }
      }
    }

    if (!frame || !isDomConnected(frame)) {
      if (frame) frame.remove();
      detachDebotFrameObserver(normUrl);
      frame = document.createElement('iframe');
      frame.dataset.xxdbSbFrame = base;
      frame.dataset.xxdbSbUrl = normUrl;
      frame.dataset.xxdbSbChain = (base === 'twitter' || base === 'track') ? 'all' : (colChain || 'all');
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden', 'true');
      frame.loading = 'eager';
      const frameHeight = base === 'twitter' ? 3200 : 5200;
      frame.style.cssText = 'position:fixed;left:0;top:0;width:1400px;height:' + frameHeight + 'px;border:0;pointer-events:none;opacity:0;z-index:-2147483647';
      frame.addEventListener?.('load', () => {
        attachDebotFrameObserver(normUrl, frame);
        if (typeof document !== 'undefined' && !document.hidden && isDomConnected(dock)) {
          pollAll();
        }
      });
      frame.src = normUrl;
      document.body.append(frame);
      attachDebotFrameObserver(normUrl, frame);
      framesByUrl.set(normUrl, frame);
      if (!frameStateByUrl.has(stKey)) {
        frameStateByUrl.set(stKey, {
          phase: 'init',
          usedFallback: false,
          clicks: 0,
          clickedAt: 0,
          currentSubKey: feedKey,
          switchedSubAt: Date.now(),
          preSig: ''
        });
      }
    }
    frameLastUsedAt.set(normUrl, Date.now());
    return frame;
  }

  function pruneUnusedFeederFrames(wantedInput) {
    const wantedUrls = new Set();
    if (wantedInput instanceof Set || Array.isArray(wantedInput)) {
      for (const item of wantedInput) {
        const s = String(item || '');
        if (!s) continue;
        if (s.includes('://') || s.startsWith('/')) wantedUrls.add(normalizeFeederUrl(s));
        else {
          const u = targetNormalizedUrlForScope(s, activeChain);
          if (u) wantedUrls.add(u);
        }
      }
    }
    const now = Date.now();
    const warmUnused = [];
    for (const [normUrl, frame] of [...framesByUrl.entries()]) {
      if (wantedUrls.has(normUrl)) {
        frameLastUsedAt.set(normUrl, now);
        continue;
      }
      const base = frame?.dataset?.xxdbSbFrame || '';
      const isWarmEligible = base === 'track' || base === 'twitter';
      const lastUsed = frameLastUsedAt.get(normUrl) || 0;
      if (!isWarmEligible || (lastUsed > 0 && now - lastUsed > WARM_FRAME_TTL_MS)) {
        detachDebotFrameObserver(normUrl);
        frame?.remove();
        framesByUrl.delete(normUrl);
        frameLastUsedAt.delete(normUrl);
      } else {
        warmUnused.push({ normUrl, frame, lastUsed });
      }
    }
    if (warmUnused.length > MAX_WARM_FRAMES) {
      warmUnused.sort((a, b) => a.lastUsed - b.lastUsed);
      const excess = warmUnused.length - MAX_WARM_FRAMES;
      for (let i = 0; i < excess; i++) {
        detachDebotFrameObserver(warmUnused[i].normUrl);
        warmUnused[i].frame?.remove();
        framesByUrl.delete(warmUnused[i].normUrl);
        frameLastUsedAt.delete(warmUnused[i].normUrl);
      }
    }
    if (typeof document !== 'undefined' && document.querySelectorAll) {
      const seenUrls = new Set();
      for (const domFrame of document.querySelectorAll('iframe[data-xxdb-sb-frame]') || []) {
        const domUrl = normalizeFeederUrl(domFrame.getAttribute?.('src') || domFrame.src || '');
        const keepInPool = Boolean(domUrl && (wantedUrls.has(domUrl) || framesByUrl.has(domUrl)));
        if (!keepInPool || seenUrls.has(domUrl)) {
          if (domUrl && !keepInPool) detachDebotFrameObserver(domUrl);
          domFrame.remove();
        } else {
          seenUrls.add(domUrl);
          if (!framesByUrl.has(domUrl)) framesByUrl.set(domUrl, domFrame);
        }
      }
    }
  }

  const track24hFetchCooldown = new Map();

  function scheduleTokenMetricsEnrichment(feedKey, items, targetChain = activeChain) {
    const base = feedBaseKey(feedKey);
    if ((!TOKEN_FEED_SET.has(base) && base !== 'track') || !Array.isArray(items) || !items.length) return;
    if (typeof fetch !== 'function') return;
    const chainSnap = targetChain || activeChain;
    if (base === 'track') {
      if (currentOpts.trackToken24h === false) return;
      const now = Date.now();
      const seenKeys = new Set();
      const trackDescriptors = [];
      for (const it of items) {
        if (!it || resolveTrackItemPct24h(it)) continue;
        const desc = extractTokenTargetDescriptor(it, chainSnap);
        if (!desc) continue;
        const mk = buildMetricsKey(normalizeDebotChainKey(desc.chain) || desc.chain, desc.token);
        if (!mk || seenKeys.has(mk)) continue;
        if (now - (track24hFetchCooldown.get(mk) || 0) < 15000) continue;
        track24hFetchCooldown.set(mk, now);
        seenKeys.add(mk);
        trackDescriptors.push({ chain: normalizeDebotChainKey(desc.chain) || desc.chain, token: desc.token, pair: desc.pair || '' });
        if (trackDescriptors.length >= 24) break;
      }
      if (!trackDescriptors.length) return;
      fetchDebotTokenMetrics(trackDescriptors, { chain: chainSnap }).then(() => {
        const patchedKeys = [];
        const touchedScopes = [];
        for (const [ck, arr] of memCache.entries()) {
          if (!ck.endsWith(':track') || !Array.isArray(arr) || !arr.length) continue;
          const scopeCh = ck.slice(0, ck.length - ':track'.length) || 'all';
          let patched = false;
          for (const curItem of arr) {
            const p = parseTokenHref(curItem?.href || '', scopeCh === 'all' ? chainSnap : scopeCh);
            const normCh = normalizeDebotChainKey(curItem?.chain || p.chain || (scopeCh === 'all' ? chainSnap : scopeCh)) || chainSnap;
            const addr = curItem?.address || p.addr;
            const cm = addr ? getCachedTokenMetrics(normCh, addr) : null;
            if (cm && apply24hMetricToTrackItem(curItem, cm)) {
              patched = true;
              const mk = buildMetricsKey(normCh, addr);
              if (mk) patchedKeys.push(mk);
            }
          }
          if (patched) touchedScopes.push([scopeCh, arr]);
        }
        if (touchedScopes.length) {
          for (const [scCh, arr] of touchedScopes) {
            saveCache(scCh, feedKey, arr, { immediate: false });
            if (isDomConnected(dock)) syncViewsForScope(feedKey, scCh, arr);
          }
          emitMetricsUpdated(patchedKeys);
        }
      }).catch(() => {});
      return;
    }
    const needsAny = items.some(it => it && (!it.mc || !it.pct5m || !it.pct1h || !it.pct24h));
    if (!needsAny) return;
    const snapHeadKey = items[0] ? (parseTokenHref(items[0].href, chainSnap).key || items[0].title || '') : '';
    const snapLen = items.length;
    fetchDebotTokenMetrics(items, { chain: chainSnap }).then(() => {
      const latest = getCache(chainSnap, feedKey);
      if (latest && latest.length && latest !== items) {
        const latestHeadKey = latest[0] ? (parseTokenHref(latest[0].href, chainSnap).key || latest[0].title || '') : '';
        if (latest.length !== snapLen || latestHeadKey !== snapHeadKey) {
          for (const curItem of latest) {
            const p = parseTokenHref(curItem?.href || '', chainSnap);
            const cm = getCachedTokenMetrics(curItem?.chain || p.chain || chainSnap, curItem?.address || p.addr);
            if (cm) applyMetricsToTokenItem(curItem, cm);
          }
          saveCache(chainSnap, feedKey, latest, { immediate: false });
          if (isDomConnected(dock)) syncViewsForScope(feedKey, chainSnap, latest);
          emitMetricsUpdated();
          return;
        }
      }
      saveCache(chainSnap, feedKey, items, { immediate: false });
      if (isDomConnected(dock)) {
        syncViewsForScope(feedKey, chainSnap, items);
      }
      emitMetricsUpdated();
    }).catch(() => {});
  }

  function scheduleMonitorOwnWalletsEnrichment(feedKey, items, targetChain = activeChain, opts = {}) {
    if (!Array.isArray(items) || !items.length || !hasFetchImpl(opts)) return;
    if (isMonitorOwnWalletsCoolingDown(opts)) return;
    const chainSnap = targetChain || activeChain || 'solana';
    const targetToSync = Array.isArray(opts?.persistTarget) ? opts.persistTarget : items;
    const snapHeadKey = targetToSync[0] ? (parseTokenHref(targetToSync[0].href, chainSnap).key || targetToSync[0].title || '') : '';
    const snapLen = targetToSync.length;
    const remarks = opts?.remarksMap || getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
    enrichMonitorOwnWallets(items, chainSnap, {
      ...opts,
      maxTokens: Number(opts?.maxTokens) > 0 ? Number(opts.maxTokens) : 16,
      onBatch: () => {
        const latest = getCache(chainSnap, feedKey);
        if (latest && latest.length && latest !== targetToSync) {
          const latestHeadKey = latest[0] ? (parseTokenHref(latest[0].href, chainSnap).key || latest[0].title || '') : '';
          if (latest.length > snapLen || latest.length !== snapLen || latestHeadKey !== snapHeadKey) {
            for (const curItem of latest) {
              const p = parseTokenHref(curItem?.href || '', chainSnap);
              const ch = normalizeDebotChainKey(curItem?.chain || p.chain || chainSnap) || chainSnap;
              const addr = String(curItem?.address || p.addr || '').trim().replace(/^\d+_/, '');
              const cachedOwn = addr ? getCachedOwnTokenWallets(ch, addr) : null;
              if (cachedOwn !== null) {
                const prevW = Array.isArray(curItem.wallets) ? curItem.wallets : [];
                const nextW = mergeOwnWalletEntries(cachedOwn, prevW, remarks);
                if (nextW.length) curItem.wallets = nextW;
                else delete curItem.wallets;
              }
            }
            saveCache(chainSnap, feedKey, latest, { immediate: false });
            if (isDomConnected(dock)) syncViewsForScope(feedKey, chainSnap, latest);
            return;
          }
        }
        saveCache(chainSnap, feedKey, targetToSync, { immediate: false });
        if (isDomConnected(dock)) {
          syncViewsForScope(feedKey, chainSnap, targetToSync);
        }
      }
    }).catch(() => {});
  }

  const DEBOT_CHAIN_TAB_PATTERNS = {
    solana: /^(?:sol|solana)$/i,
    bsc: /^(?:bsc|bnb)$/i,
    ethereum: /^(?:eth|ethereum)$/i,
    base: /^(?:base)$/i,
    elysium: /^(?:ely|elysium|lava)$/i,
    hyperevm: /^(?:hyperevm|hyper\s*evm|hyperliquid|hype)$/i,
    arbitrum: /^(?:arb|arbitrum)$/i,
    robinhood: /^(?:robinhood|rbh)$/i,
    xlayer: /^(?:xlayer|x\s*layer|okb)$/i,
    monad: /^(?:monad|mon)$/i,
    arc: /^(?:arc)$/i,
    stable: /^(?:stable)$/i,
    pharos: /^(?:pharos|pros)$/i,
    optimism: /^(?:op|optimism)$/i,
    tron: /^(?:trx|tron)$/i,
    sui: /^(?:sui)$/i,
    ton: /^(?:ton)$/i,
    polygon: /^(?:pol|matic|polygon)$/i,
    avalanche: /^(?:avax|avalanche)$/i,
    berachain: /^(?:bera|berachain)$/i,
    linea: /^(?:linea)$/i,
    zksync: /^(?:zk|zksync)$/i,
    scroll: /^(?:scroll)$/i,
    blast: /^(?:blast)$/i,
    mantle: /^(?:mnt|mantle)$/i,
    manta: /^(?:manta)$/i,
    sonic: /^(?:sonic)$/i
  };

  function syncDeBotFrameChainTab(doc, chain, stKey) {
    const canon = canonicalDebotChain(chain);
    if (!canon || canon === 'all') return false;
    const re = DEBOT_CHAIN_TAB_PATTERNS[canon];
    if (!re || !doc?.querySelectorAll) return false;
    const stateKey = stKey || '__default__';
    let st = frameStateByUrl.get(stateKey);
    if (!st) {
      st = chainTabSyncState.get(stateKey);
      if (!st) {
        st = { lastChainTab: '', lastChainTabAt: 0, chainTabAttempts: 0 };
        chainTabSyncState.set(stateKey, st);
      }
    }
    const now = Date.now();
    if (st.lastChainTab !== canon) {
      st.chainTabAttempts = 0;
    }
    if ((st.chainTabAttempts || 0) >= 3) return false;
    if (st.lastChainTab === canon && now - (st.lastChainTabAt || 0) < 1500) return false;
    for (const el of doc.querySelectorAll('[role="tab"], button') || []) {
      if (isExcludedChromeEl(el) || !isNodeVisible(el)) continue;
      if (el.closest?.('a[href*="/token/"], a[href*="/address/"], [class*="_card_"], [data-twitter-token-address-card="true"]')) continue;
      const label = compact(el.textContent || el.getAttribute?.('aria-label') || '');
      if (!label || !re.test(label)) continue;
      if (el.getAttribute?.('aria-selected') === 'true' || el.getAttribute?.('aria-pressed') === 'true' || el.getAttribute?.('data-state') === 'active' || el.classList?.contains?.('Mui-selected') || el.classList?.contains?.('active') || el.classList?.contains?.('is-active')) {
        st.lastChainTab = canon;
        st.chainTabAttempts = 0;
        return false;
      }
      st.lastChainTab = canon;
      st.lastChainTabAt = now;
      st.chainTabAttempts = (st.chainTabAttempts || 0) + 1;
      activateElementInDoc(el, doc);
      return true;
    }
    return false;
  }

  function readLiveDocumentFastPath(feedKey, targetChain = activeChain) {
    if (typeof document === 'undefined') return [];
    const base = feedBaseKey(feedKey);
    const path = (typeof location !== 'undefined' ? location.pathname : '').toLowerCase();
    const pageNorm = normalizeDebotChainKey(activeChain || 'solana') || 'solana';
    const wantNorm = normalizeDebotChainKey(targetChain || pageNorm) || pageNorm;
    const matchesPageChain = wantNorm === pageNorm || wantNorm === 'all';
    const remarks = getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);

    if (base === 'trending' && path.startsWith('/hot') && matchesPageChain) {
      return filterItemsByDebotChain(readDeBotTrending(document, wantNorm), wantNorm);
    }
    if (base === 'fav' && matchesPageChain) {
      if (path.startsWith('/favorite')) return filterFavTombstonedItems(filterItemsByDebotChain(readDeBotFav(document, wantNorm), wantNorm), wantNorm);
      const scroller = document.querySelector?.('.favorite-bar-virtual-scroller');
      if (scroller && isStripTabActive(document, ['观察代币', '自选', 'Watchlist', 'Watch'])) {
        return filterFavTombstonedItems(filterItemsByDebotChain(readDeBotTokenList(document, wantNorm, [scroller]), wantNorm), wantNorm);
      }
    }
    if (base === 'track' && matchesPageChain) {
      if (path.startsWith('/track')) return filterItemsByDebotChain(readDeBotTrack(document, wantNorm === 'all' ? pageNorm : wantNorm, remarks), wantNorm);
      const hasDedicatedFrame = framesByUrl.has(targetNormalizedUrlForScope('track', wantNorm));
      if (!hasDedicatedFrame) {
        const drawer = [...(document.querySelectorAll?.('.MuiDrawer-paper') || [])].find(d => isNodeVisible(d) && /(?:钱包追踪|Wallet\s*Track)/i.test(txt(d)));
        if (drawer) {
          const list = filterItemsByDebotChain(readDeBotTrack(drawer, wantNorm === 'all' ? pageNorm : wantNorm, remarks), wantNorm);
          if (list.length) return list;
        }
      }
      return [];
    }
    if (base === 'monitor' && matchesPageChain) {
      const drawer = [...(document.querySelectorAll?.('.MuiDrawer-paper') || [])].find(d => isNodeVisible(d) && /(?:信号|监控|Signal|Monitor)/i.test(txt(d)));
      if (drawer) {
        const list = filterItemsByDebotChain(readDeBotMonitor(drawer, wantNorm, remarks), wantNorm);
        if (list.length) return list;
      }
    }
    if (base === 'twitter') {
      const hasDedicatedFrame = framesByUrl.has(targetNormalizedUrlForScope(feedKey, 'all'));
      if (!hasDedicatedFrame) {
        const drawer = [...(document.querySelectorAll?.('.MuiDrawer-paper') || [])].find(d => isNodeVisible(d) && /(?:社媒|推特|X\s*Track|Social)/i.test(txt(d)));
        if (drawer) {
          const list = readDeBotTwitter(drawer, activeChain);
          if (list.length) return list;
        }
      }
    }
    return [];
  }

  function syncViewsForScope(feedKey, targetChain, items, emptyOverride = '', newKeys = []) {
    const cols = getCols();
    const zh = isZh();
    const isTw = feedBaseKey(feedKey) === 'twitter';
    const wantScope = scopeIdFor(targetChain, feedKey);
    for (const col of cols) {
      if (col.collapsed || feedKeyForCol(col) !== feedKey) continue;
      const colChain = resolveColEffectiveChain(col);
      if (!isTw && colChain !== targetChain) continue;
      const view = colViews.get(col.id);
      if (!view) continue;
      if (loadingFeeds.has(wantScope)) view.aside.dataset.xxdbSbLoading = 'true';
      else view.aside.removeAttribute('data-xxdb-sb-loading');
      if (isTw) updateXbarStat(view, items.length, zh);
      renderItemsIntoView(view, col, items, emptyOverride, newKeys);
    }
  }

  function applyRemarksToCachedFeeds(remarks) {
    const rMap = (remarks instanceof Map) ? remarks : new Map();
    let touchedTrack = false;
    let touchedMon = false;
    const touchedScopes = [];
    for (const [k, list] of memCache.entries()) {
      if (!Array.isArray(list) || !list.length) continue;
      const colonIdx = k.indexOf(':');
      const ch = colonIdx > 0 ? k.slice(0, colonIdx) : '';
      const fk = colonIdx > 0 ? k.slice(colonIdx + 1) : k;
      if (fk === 'track') {
        let hitThis = false;
        for (const item of list) {
          const hit = rMap.size ? resolveDeBotWalletRemark(item?.makerHref || item?.walletAddress || item?.maker, rMap) : null;
          if (hit) {
            if (hit.remark !== item.maker || hit.color !== item.makerColor || (hit.avatarUrl && hit.avatarUrl !== item.walletAvatar) || (hit.emoji && hit.emoji !== item.makerEmoji)) {
              item.maker = stripOuterRemarkBrackets(hit.remark);
              item.makerColor = hit.color || '';
              item.fromRemark = true;
              if (hit.avatarUrl) item.walletAvatar = hit.avatarUrl;
              if (hit.emoji) item.makerEmoji = hit.emoji;
              touchedTrack = true;
              hitThis = true;
            }
          } else if (item?.fromRemark) {
            const fallbackName = item.kolName || (item.walletAddress ? shortAddr(item.walletAddress) : '');
            if (fallbackName && fallbackName !== item.maker) item.maker = fallbackName;
            item.makerColor = '';
            item.fromRemark = false;
            touchedTrack = true;
            hitThis = true;
          }
        }
        if (hitThis) touchedScopes.push({ ch, fk, list });
      } else if (fk === 'monitor' && rMap.size) {
        let hitThis = false;
        for (const item of list) {
          if (!Array.isArray(item?.wallets)) continue;
          for (const w of item.wallets) {
            const hit = resolveDeBotWalletRemark(w.href || w.address || w.remark, rMap);
            if (hit && (hit.remark !== w.remark || hit.color !== w.color)) {
              w.remark = stripOuterRemarkBrackets(hit.remark);
              w.color = hit.color || '';
              touchedMon = true;
              hitThis = true;
            }
          }
        }
        if (hitThis) touchedScopes.push({ ch, fk, list });
      }
    }
    if (touchedTrack || touchedMon) persistMemCache();
    if (isDomConnected(dock)) {
      for (const s of touchedScopes) syncViewsForScope(s.fk, s.ch, s.list);
    }
  }

  function triggerColFeedLoad(colOrFeedKey, force = false, chainOverride = '', loadOpts = null) {
    const isColObj = colOrFeedKey && typeof colOrFeedKey === 'object';
    const feedKey = isColObj ? feedKeyForCol(colOrFeedKey) : String(colOrFeedKey || '');
    const colChain = isColObj
      ? resolveColEffectiveChain(colOrFeedKey)
      : (isChainDependentFeed(feedKey) ? (chainOverride || normalizeDebotChainKey(activeChain) || 'solana') : 'all');
    const base = feedBaseKey(feedKey);
    const feed = FEEDS[base];
    if (!feed) return;
    const scopeKey = scopeIdFor(colChain, feedKey);
    feedTries.set(scopeKey, 0);
    loadingFeeds.add(scopeKey);

    if (force) {
      feedEmptyMsg.delete(scopeKey);
      apiLastFetchedAt.delete(apiKeyForScope(colChain, feedKey));
      clearApiFallback(scopeKey);
      apiFailCounts.delete(scopeKey);
      loadMoreState.delete(scopeKey);
      if (base !== 'fav') clearCache(colChain, feedKey);
      for (const col of getCols()) {
        if (feedKeyForCol(col) !== feedKey) continue;
        if (isChainDependentFeed(feedKey) && resolveColEffectiveChain(col) !== colChain) continue;
        const view = colViews.get(col.id);
        if (!view) continue;
        view.lastSig = '';
        view.streamScope = '';
        view.aside.dataset.xxdbSbLoading = 'true';
      }
    }

    if (feed.localOnly) {
      readCurrentDeBotTokenDomMeta(document);
      const live = readDeBotRecent(document, colChain, typeof localStorage !== 'undefined' ? localStorage : null);
      loadingFeeds.delete(scopeKey);
      if (live.length) {
        feedEmptyMsg.delete(scopeKey);
        saveCache(colChain, feedKey, live);
        syncViewsForScope(feedKey, colChain, live);
        scheduleTokenMetricsEnrichment(feedKey, live, colChain);
      } else {
        const msg = isZh() ? '暂无最近浏览代币' : 'No recent tokens yet';
        feedEmptyMsg.set(scopeKey, msg);
        syncViewsForScope(feedKey, colChain, [], msg);
      }
      if (!clock) setTimer(1800);
      return;
    }

    if (API_FEED_SET.has(base) && !isApiFallbackActive(scopeKey)) {
      if (!hasFetchImpl()) {
        markApiFallback(scopeKey);
        ensureFrameForScope(feedKey, colChain, force);
        setTimer(300);
        pollAll();
        return;
      }
      return fetchDeBotFeedViaApi(feedKey, colChain, { force, ...(loadOpts && typeof loadOpts === 'object' ? loadOpts : {}) }).then(res => {
        if (res && res.superseded) {
          loadingFeeds.delete(scopeKey);
          return;
        }
        if (res && res.ok && base === 'twitter') {
          apiFailCounts.delete(scopeKey);
          clearApiFallback(scopeKey);
          feedTries.set(scopeKey, 0);
          loadingFeeds.delete(scopeKey);
          if (Array.isArray(res.items) && res.items.length > 0) {
            feedEmptyMsg.delete(scopeKey);
            const prev = force ? [] : (getCache(colChain, feedKey) || []);
            const merged = mergeStreamItems(prev, res.items, cacheCapForFeed(feedKey), {});
            const lm = getLoadMoreState(scopeKey);
            if (!lm.hasPaged || force) {
              lm.nextCursor = res.next || '';
              lm.ended = !res.next;
            }
            saveCache(colChain, feedKey, merged.items);
            syncViewsForScope(feedKey, colChain, merged.items, '', force ? [] : merged.newKeys);
            syncFooterForScope(feedKey, colChain);
          } else {
            clearCache(colChain, feedKey);
            const lm = getLoadMoreState(scopeKey);
            lm.nextCursor = '';
            lm.ended = true;
            const zh = isZh();
            let msg;
            if (res.noSubs || feedKey === 'twitter_mine') {
              msg = zh ? '暂无已订阅推文（请先在 DeBot 关注或启用监控账号）' : 'No subscribed tweets yet';
            } else if (feedKey === 'twitter_rec') {
              msg = zh ? '暂无精选推特动态' : 'No featured tweets yet';
            } else {
              msg = zh ? '暂无推特动态' : 'No tweets yet';
            }
            feedEmptyMsg.set(scopeKey, msg);
            syncViewsForScope(feedKey, colChain, [], msg);
            syncFooterForScope(feedKey, colChain);
          }
          pruneUnusedFeederFrames(collectActiveWantedUrls(getCols()));
          if (!clock) setTimer(1800);
          return;
        }
        if (res && res.ok && base === 'track') {
          apiFailCounts.delete(scopeKey);
          clearApiFallback(scopeKey);
          feedTries.set(scopeKey, 0);
          loadingFeeds.delete(scopeKey);
          if (Array.isArray(res.items) && res.items.length > 0) {
            feedEmptyMsg.delete(scopeKey);
            const prev = force ? [] : (getCache(colChain, feedKey) || []);
            const merged = mergeStreamItems(prev, res.items, cacheCapForFeed(feedKey), colChain !== 'all' ? { chain: colChain } : {});
            const lm = getLoadMoreState(scopeKey);
            if (!lm.hasPaged || force) {
              lm.nextCursor = res.next || '';
              lm.ended = !res.next;
            }
            saveCache(colChain, feedKey, merged.items);
            syncViewsForScope(feedKey, colChain, merged.items, '', force ? [] : merged.newKeys);
            syncFooterForScope(feedKey, colChain);
          } else {
            const wsFresh = !force && (Date.now() - (wsDirectTrackFreshAt.get(scopeKey) || 0) < 15000);
            const existing = wsFresh ? (getCache(colChain, feedKey) || []) : [];
            if (existing.length > 0) {
              feedEmptyMsg.delete(scopeKey);
              syncViewsForScope(feedKey, colChain, existing);
              syncFooterForScope(feedKey, colChain);
            } else {
              clearCache(colChain, feedKey);
              const lm = getLoadMoreState(scopeKey);
              lm.nextCursor = '';
              lm.ended = true;
              const zh = isZh();
              const unitLabel = colChain === 'all'
                ? (zh ? '全部链' : 'All chains')
                : (unitForDebotChain(colChain) || colChain.toUpperCase());
              let msg;
              if (res.trackedCount === 0) {
                msg = zh ? `当前链 (${unitLabel}) 尚未添加追踪地址` : `No tracked wallets on ${unitLabel}`;
              } else if ((typeof res.trackedCount === 'number' && res.trackedCount > 0) || res.trackedCount === '5+') {
                msg = zh ? `当前链 (${unitLabel}) 已追踪 ${res.trackedCount} 个地址，近期暂无交易记录` : `${res.trackedCount} tracked wallet(s) on ${unitLabel}, no recent trades`;
              } else {
                msg = zh ? `当前链 (${unitLabel}) 暂无追踪交易记录` : `No track trades on ${unitLabel} yet`;
              }
              feedEmptyMsg.set(scopeKey, msg);
              syncViewsForScope(feedKey, colChain, [], msg);
            }
          }
          pruneUnusedFeederFrames(collectActiveWantedUrls(getCols()));
          if (!clock) setTimer(1800);
          return;
        }
        if (res && res.ok && base === 'fav' && res.tombstonedOnly) {
          apiFailCounts.delete(scopeKey);
          clearApiFallback(scopeKey);
          feedTries.set(scopeKey, 0);
          loadingFeeds.delete(scopeKey);
          clearCache(colChain, feedKey);
          const zh = isZh();
          const msg = zh ? '暂无自选代币' : 'No watchlist tokens yet';
          feedEmptyMsg.set(scopeKey, msg);
          syncViewsForScope(feedKey, colChain, [], msg);
          pruneUnusedFeederFrames(collectActiveWantedUrls(getCols()));
          if (!clock) setTimer(1800);
          return;
        }
        if (res && res.ok && Array.isArray(res.items) && res.items.length > 0) {
          apiFailCounts.delete(scopeKey);
          clearApiFallback(scopeKey);
          feedTries.set(scopeKey, 0);
          loadingFeeds.delete(scopeKey);
          feedEmptyMsg.delete(scopeKey);
          let finalItems = res.items;
          if (base === 'monitor' && !force && (loadMoreState.get(scopeKey)?.page || 1) > 1) {
            const prev = getCache(colChain, feedKey) || [];
            finalItems = appendUniqueTokenItems(res.items, prev, 240).items;
          }
          saveCache(colChain, feedKey, finalItems);
          syncViewsForScope(feedKey, colChain, finalItems);
          scheduleTokenMetricsEnrichment(feedKey, finalItems, colChain);
          if (base === 'monitor') {
            scheduleMonitorOwnWalletsEnrichment(feedKey, finalItems, colChain);
          } else if (base === 'trending') {
            const lm = getLoadMoreState(scopeKey);
            lm.ended = true;
            syncFooterForScope(feedKey, colChain);
          }
          pruneUnusedFeederFrames(collectActiveWantedUrls(getCols()));
          if (!clock) setTimer(1800);
        } else if (res && res.ok && base !== 'fav') {
          apiFailCounts.delete(scopeKey);
          clearApiFallback(scopeKey);
          feedTries.set(scopeKey, 0);
          loadingFeeds.delete(scopeKey);
          feedEmptyMsg.delete(scopeKey);
          clearCache(colChain, feedKey);
          const zh = isZh();
          const msg = zh ? '当前链暂无数据' : 'No items on this chain';
          feedEmptyMsg.set(scopeKey, msg);
          syncViewsForScope(feedKey, colChain, [], msg);
          pruneUnusedFeederFrames(collectActiveWantedUrls(getCols()));
          if (!clock) setTimer(1800);
        } else {
          const stCode = Number(res?.status) || 0;
          const reason = String(res?.reason || '');
          const isExplicitFallbackSignal = stCode === 401 || stCode === 403 || stCode >= 500 || reason === 'empty_fav_api';
          const isNotFound = stCode === 404;
          const fails = (apiFailCounts.get(scopeKey) || 0) + 1;
          apiFailCounts.set(scopeKey, fails);
          if (fails < 2 && !loadOpts?._apiRetry && !loadOpts?.background && (force || isExplicitFallbackSignal) && !isNotFound && isDomConnected(dock) && !isDebotSidebarDisabled() && typeof setTimeout === 'function') {
            const rt = setTimeout(() => {
              apiRetryTimers.delete(rt);
              if (isDebotSidebarDisabled() || !isDomConnected(dock)) return;
              triggerColFeedLoad(feedKey, false, colChain, { ...(loadOpts || {}), bypassInFlight: true, _apiRetry: true });
            }, 8);
            if (typeof rt?.unref === 'function') rt.unref();
            apiRetryTimers.add(rt);
            return;
          }
          if (isDomConnected(dock) && !isDebotSidebarDisabled()) {
            const prevFav = base === 'fav' ? (getCache(colChain, feedKey) || []) : [];
            const live = !force ? readLiveDocumentFastPath(feedKey, colChain) : [];
            const allowDomWrite = live.length && !(base === 'fav' && prevFav.length > live.length);
            if (allowDomWrite) {
              markApiFallback(scopeKey);
              loadingFeeds.delete(scopeKey);
              saveCache(colChain, feedKey, live);
              syncViewsForScope(feedKey, colChain, live);
              scheduleTokenMetricsEnrichment(feedKey, live, colChain);
              if (!clock) setTimer(1800);
              return;
            }
          }
          const allowFallbackNow = !isNotFound && (isExplicitFallbackSignal ? fails >= 2 : (force && fails >= 2) || fails >= 3);
          if (!allowFallbackNow) {
            loadingFeeds.delete(scopeKey);
            if (!clock) setTimer(1800);
            return;
          }
          markApiFallback(scopeKey);
          if (isDomConnected(dock) && !isDebotSidebarDisabled()) {
            ensureFrameForScope(feedKey, colChain, force);
            setTimer(300);
            pollAll();
          }
        }
      }).catch(() => {
        const fails = (apiFailCounts.get(scopeKey) || 0) + 1;
        apiFailCounts.set(scopeKey, fails);
        if (fails < 2 && !loadOpts?._apiRetry && !loadOpts?.background && force && isDomConnected(dock) && !isDebotSidebarDisabled() && typeof setTimeout === 'function') {
          const rt = setTimeout(() => {
            apiRetryTimers.delete(rt);
            if (isDebotSidebarDisabled() || !isDomConnected(dock)) return;
            triggerColFeedLoad(feedKey, false, colChain, { ...(loadOpts || {}), bypassInFlight: true, _apiRetry: true });
          }, 8);
          if (typeof rt?.unref === 'function') rt.unref();
          apiRetryTimers.add(rt);
          return;
        }
        if ((force && fails < 2) || (!force && fails < 3)) {
          loadingFeeds.delete(scopeKey);
          if (!clock) setTimer(1800);
          return;
        }
        markApiFallback(scopeKey);
        if (isDomConnected(dock) && !isDebotSidebarDisabled()) {
          ensureFrameForScope(feedKey, colChain, force);
          setTimer(300);
          pollAll();
        }
      });
      if (!clock) setTimer(1800);
      return;
    }

    if (base === 'track') {
      ensureWalletRemarksLoaded().catch(() => {});
    }

    if (!force) {
      const prevFav = base === 'fav' ? (getCache(colChain, feedKey) || []) : [];
      const live = readLiveDocumentFastPath(feedKey, colChain);
      if (live.length && !(base === 'fav' && prevFav.length > live.length)) {
        loadingFeeds.delete(scopeKey);
        const isStream = base === 'twitter' || base === 'track';
        let finalItems = live;
        let newKeys = [];
        if (isStream) {
          const prev = getCache(colChain, feedKey) || [];
          const merged = mergeStreamItems(prev, live, cacheCapForFeed(feedKey), isChainDependentFeed(feedKey) ? { chain: colChain } : {});
          finalItems = merged.items;
          newKeys = merged.newKeys;
        }
        saveCache(colChain, feedKey, finalItems, { immediate: false });
        syncViewsForScope(feedKey, colChain, finalItems, '', newKeys);
        scheduleTokenMetricsEnrichment(feedKey, finalItems, colChain);
        if (!clock) setTimer(1800);
        return;
      }
    }

    ensureFrameForScope(feedKey, colChain, force);
    setTimer(300);
    pollAll();
  }

  function triggerFeedLoad(feedKey, force = false) {
    triggerColFeedLoad(feedKey, force, activeChain);
  }

  function applyColChainSwitch(view, colId, optKey) {
    if (!view) return;
    view.chainMenuOpen = false;
    if (view.chainMenu) view.chainMenu.hidden = true;
    view.chainBtn?.setAttribute?.('aria-expanded', 'false');
    const prevCol = getCols().find(c => c.id === colId);
    const prevScopeKey = prevCol ? scopeIdFor(resolveColEffectiveChain(prevCol), feedKeyForCol(prevCol)) : '';
    const nextCf = cleanColChainFilter(optKey);
    const prefs = globalThis.xxDebotPrefs;
    if (typeof prefs?.setColChainFilter === 'function') {
      const cols = getCols().map(c => (c.id === colId ? { ...c, chainFilter: nextCf } : c));
      const cleaned = prefs.cleanCols ? prefs.cleanCols(cols) : cols;
      currentOpts = { ...currentOpts, sidebarCols: cleaned };
      prefs.setColChainFilter(colId, nextCf);
    } else {
      mutateCol(colId, c => { c.chainFilter = nextCf; });
    }
    const colsNow = getCols();
    const updated = colsNow.find(c => c.id === colId);
    if (updated) {
      const nextFk = feedKeyForCol(updated);
      const nextChain = resolveColEffectiveChain(updated);
      const nextScopeKey = scopeIdFor(nextChain, nextFk);
      if (prevScopeKey && prevScopeKey !== nextScopeKey) {
        const stillUsed = colsNow.some(c => !c.collapsed && scopeIdFor(resolveColEffectiveChain(c), feedKeyForCol(c)) === prevScopeKey);
        if (!stillUsed) {
          cleanupLoadMoreScope(prevScopeKey);
        }
      }
      feedEmptyMsg.delete(nextScopeKey);
      seedChainCacheFromAll(nextChain, nextFk);
      view.lastSig = '';
      view.streamScope = '';
      view.lastFilterSig = '';
      view.rowMap?.clear();
      paintColumnView(view, updated, colsNow.length);
      triggerColFeedLoad(updated, false);
      pruneUnusedFeederFrames(collectActiveWantedUrls(colsNow));
    }
  }

  function debotCardsSignature(scopeRoot, chain) {
    try {
      const items = readDeBotTwitter(scopeRoot, chain).slice(0, 6);
      if (!items.length) return '';
      return items.map(it => getStreamItemKey(it) || ((it.handle || '') + '|' + (it.body || '').slice(0, 32))).join(';;');
    } catch {
      return '';
    }
  }

  const API_REFRESH_INTERVAL_MS = {
    monitor: 2500,
    track: 1500,
    twitter: 3000,
    trending: 4000,
    fav: 4000
  };

  const MAIN_OWN_MUT_SEL = '[data-xxdb-sb-dock], [data-xxdb-sb], [data-xxdb-sb-frame], [data-xxdb-quicknav], [data-xxdb-quicknav-pop], [data-xxyy-debot-trigger], [data-xxyy-debot-popover-host], [data-xxdb-header-24h]';
  let mainDocObserver = null;
  let mainDocObserverRoot = null;
  let mainDocSyncTimer = 0;
  const lastDomHeaderByKey = new Map();

  function isOwnDebotMutRecord(r) {
    if (!r) return false;
    const isOwn = n => Boolean(n && n.nodeType === 1 && (n.matches?.(MAIN_OWN_MUT_SEL) || n.closest?.(MAIN_OWN_MUT_SEL)));
    if (isOwn(r.target)) return true;
    for (const n of r.addedNodes || []) { if (isOwn(n)) return true; }
    for (const n of r.removedNodes || []) { if (isOwn(n)) return true; }
    return false;
  }

  function readCurrentDeBotTokenDomMeta(doc) {
    if (!doc?.querySelectorAll) return null;
    const p = typeof location !== 'undefined' ? String(location.pathname || '') : '';
    const parsed = parseTokenHref(p, activeChain);
    if (!parsed.addr || !parsed.chain) return null;
    const isIgnored = el => Boolean(
      !el || el.closest?.('header, nav, footer, [data-xxdb-sb-dock], [data-xxdb-sb], [data-xxdb-header-24h], .favorite-bar-virtual-scroller, [data-xxdb-dashboard], [data-xxdb-trade-pane], table, iframe')
    );
    let mc = '';
    let pct5mNum = null;
    let pct1hNum = null;
    let pct24hNum = null;
    const root = doc.querySelector?.('.page-wrapper') || doc.querySelector?.('main') || doc.body || doc;
    let count = 0;
    for (const el of root?.querySelectorAll?.('div, span, p, strong') || []) {
      if (++count > 320) break;
      if (isIgnored(el)) continue;
      const t = compact(el.textContent || '');
      if (!t || t.length > 96) continue;
      if (!mc) {
        const mLab = t.match(/^(?:MC|Market\s*Cap|Mcap|市值|流通市值)\s*[:：]?\s*(\$[\d.,]+\s*(?:[KMBT]|[万亿])?)$/i);
        if (mLab) mc = mLab[1].replace(/\s+/g, '');
        else if (/^(?:MC|Market\s*Cap|Mcap|市值|流通市值)$/i.test(t)) {
          const sib = el.nextElementSibling || el.parentElement;
          const hit = pickMcFromText(compact(sib?.textContent || ''));
          if (hit) mc = hit;
        }
      }
      const tryPct = (re, cur) => {
        if (cur !== null) return cur;
        const mIn = t.match(new RegExp(`^(?:${re})\\s*[:：]?\\s*([+-]?(?:\\d[\\d,]*\\.?\\d*|\\.\\d+)%)$`, 'i'));
        if (mIn) return parsePct24hValue(mIn[1]);
        if (new RegExp(`^(?:${re})$`, 'i').test(t)) {
          const sibTxt = compact((el.nextElementSibling || el.parentElement)?.textContent || '');
          const mSib = sibTxt.match(/[+-]?(?:\d[\d,]*\.?\d*|\.\d+)%/);
          if (mSib) return parsePct24hValue(mSib[0]);
        }
        return null;
      };
      pct5mNum = tryPct('5m|5分', pct5mNum);
      pct1hNum = tryPct('1h|1小时', pct1hNum);
      pct24hNum = tryPct('24h|24小时|涨跌幅?', pct24hNum);
      if (mc && pct5mNum !== null && pct1hNum !== null && pct24hNum !== null) break;
    }
    if (!mc && pct5mNum === null && pct1hNum === null && pct24hNum === null) return null;
    const key = buildMetricsKey(parsed.chain, parsed.addr);
    if (!key) return null;
    const domMc = mc || '';
    const domP5 = pct5mNum !== null ? formatPct24h(pct5mNum) : '';
    const domP1 = pct1hNum !== null ? formatPct24h(pct1hNum) : '';
    const domP24 = pct24hNum !== null ? formatPct24h(pct24hNum) : '';
    const prevDom = lastDomHeaderByKey.get(key);
    const prev = metricsMemCache.get(key) || null;
    const hasExistingMc = Boolean(prev?.mc);
    const hasExistingPct = Boolean(prev?.pct24h || prev?.pct1h || prev?.pct5m);
    let mcChanged = false;
    let p5Changed = false;
    let p1Changed = false;
    let p24Changed = false;
    if (!prevDom) {
      lastDomHeaderByKey.set(key, {
        mc: domMc || '',
        pct5m: domP5 || '',
        pct1h: domP1 || '',
        pct24h: domP24 || ''
      });
      mcChanged = Boolean(!hasExistingMc && domMc);
      p5Changed = Boolean(!hasExistingPct && domP5);
      p1Changed = Boolean(!hasExistingPct && domP1);
      p24Changed = Boolean(!hasExistingPct && domP24);
      if (!mcChanged && !p5Changed && !p1Changed && !p24Changed) return prev;
    } else {
      mcChanged = Boolean(domMc && domMc !== prevDom.mc);
      p5Changed = Boolean(domP5 && domP5 !== prevDom.pct5m);
      p1Changed = Boolean(domP1 && domP1 !== prevDom.pct1h);
      p24Changed = Boolean(domP24 && domP24 !== prevDom.pct24h);
      if (!mcChanged && !p5Changed && !p1Changed && !p24Changed && (hasExistingMc || hasExistingPct)) {
        return prev;
      }
      lastDomHeaderByKey.set(key, {
        mc: domMc || prevDom.mc || '',
        pct5m: domP5 || prevDom.pct5m || '',
        pct1h: domP1 || prevDom.pct1h || '',
        pct24h: domP24 || prevDom.pct24h || ''
      });
    }
    const parsedDomMcNum = (() => {
      const s = String(mcChanged ? domMc : (prev?.mc || domMc) || '').trim();
      const m = s.match(/^\$?([\d.,]+)\s*([KMBT万亿])?$/i);
      if (!m) return 0;
      const base = Number(m[1].replace(/,/g, ''));
      if (!Number.isFinite(base) || base <= 0) return 0;
      const suf = (m[2] || '').toUpperCase();
      const mult = suf === 'K' ? 1e3 : suf === 'M' ? 1e6 : suf === 'B' ? 1e9 : suf === 'T' ? 1e12 : suf === '万' ? 1e4 : suf === '亿' ? 1e8 : 1;
      return base * mult;
    })();
    const nextEntry = {
      price: prev?.price || 0,
      priceNum: prev?.priceNum ?? prev?.price ?? 0,
      priceText: prev?.priceText || '',
      mcNum: (mcChanged && parsedDomMcNum > 0) ? parsedDomMcNum : (prev?.mcNum || parsedDomMcNum || 0),
      mc: mcChanged ? domMc : (prev?.mc || domMc),
      pct5mNum: p5Changed ? pct5mNum : (prev?.pct5mNum ?? pct5mNum),
      pct1hNum: p1Changed ? pct1hNum : (prev?.pct1hNum ?? pct1hNum),
      pct24hNum: p24Changed ? pct24hNum : (prev?.pct24hNum ?? pct24hNum),
      pct5m: p5Changed ? domP5 : (prev?.pct5m || domP5),
      pct1h: p1Changed ? domP1 : (prev?.pct1h || domP1),
      pct24h: p24Changed ? domP24 : (prev?.pct24h || domP24),
      ...(prev?.launchpad ? { launchpad: prev.launchpad } : {}),
      ...(prev?.launchpadIcon ? { launchpadIcon: prev.launchpadIcon } : {}),
      ts: Date.now()
    };
    const changed = !prev || prev.mc !== nextEntry.mc || prev.pct24h !== nextEntry.pct24h || prev.pct1h !== nextEntry.pct1h || prev.pct5m !== nextEntry.pct5m;
    if (changed) {
      metricsMemCache.set(key, nextEntry);
      persistMetricsCache();
      emitMetricsUpdated([key]);
      for (const [ck, list] of memCache.entries()) {
        if (!Array.isArray(list) || !list.length) continue;
        const colon = ck.indexOf(':');
        const ch = colon > 0 ? ck.slice(0, colon) : '';
        const fk = colon > 0 ? ck.slice(colon + 1) : ck;
        if (fk.startsWith('twitter')) continue;
        let touched = false;
        const nextArr = list.map(it => {
          const hp = parseTokenHref(it?.href || '', it?.chain || ch);
          const normCh = normalizeDebotChainKey(hp.chain || it?.chain || ch) || hp.chain || ch;
          if (hp.addr && buildMetricsKey(normCh, hp.addr) === key) {
            const copy = { ...it };
            const changedItem = fk === 'track'
              ? apply24hMetricToTrackItem(copy, nextEntry)
              : applyMetricsToTokenItem(copy, nextEntry);
            if (changedItem) { touched = true; return copy; }
          }
          return it;
        });
        if (touched) {
          memCache.set(ck, nextArr);
          if (isDomConnected(dock)) syncViewsForScope(fk, ch, nextArr);
        }
      }
    }
    return nextEntry;
  }

  function syncFromLiveDeBotMainDom() {
    if (typeof document === 'undefined' || document.hidden || !isDomConnected(dock)) return false;
    let changed = false;
    if (readCurrentDeBotTokenDomMeta(document)) changed = true;
    const cols = getCols();
    const fetchAvailable = hasFetchImpl();
    for (const sc of collectActiveScopes(cols)) {
      const { fk: feedKey, base, colChain, scopeKey } = sc;
      if (FEEDS[base]?.localOnly) continue;
      if (API_FEED_SET.has(base) && fetchAvailable && !isApiFallbackActive(scopeKey)
        && (base === 'fav' || base === 'monitor' || base === 'trending')
        && (apiLastFetchedAt.has(apiKeyForScope(colChain, feedKey)) || getCache(colChain, feedKey)?.length)) {
        continue;
      }
      const live = readLiveDocumentFastPath(feedKey, colChain);
      if (live.length) {
        const isStream = base === 'twitter' || base === 'track';
        let finalItems = live;
        let newKeys = [];
        if (isStream) {
          const prev = getCache(colChain, feedKey) || [];
          const merged = mergeStreamItems(prev, live, cacheCapForFeed(feedKey), isChainDependentFeed(feedKey) ? { chain: colChain } : {});
          finalItems = merged.items;
          newKeys = merged.newKeys;
        }
        saveCache(colChain, feedKey, finalItems, { immediate: false });
        syncViewsForScope(feedKey, colChain, finalItems, '', newKeys);
        changed = true;
      }
    }
    return changed;
  }

  function ensureMainDocObserver() {
    if (isDebotSidebarDisabled() || typeof MutationObserver !== 'function' || typeof document === 'undefined') return;
    const root = document.querySelector?.('.page-wrapper') || document.body;
    if (!root) return;
    if (mainDocObserver && mainDocObserverRoot === root && (root === document.body || isDomConnected(root))) return;
    if (mainDocObserver) { try { mainDocObserver.disconnect(); } catch {} mainDocObserver = null; }
    mainDocObserver = new MutationObserver(records => {
      if (isDebotSidebarDisabled() || document.hidden || !isDomConnected(dock)) return;
      if (Array.isArray(records) && records.length > 0 && records.every(isOwnDebotMutRecord)) return;
      if (mainDocSyncTimer) return;
      mainDocSyncTimer = setTimeout(() => {
        mainDocSyncTimer = 0;
        syncFromLiveDeBotMainDom();
      }, 24);
      if (typeof mainDocSyncTimer?.unref === 'function') mainDocSyncTimer.unref();
    });
    try {
      mainDocObserver.observe(root, { childList: true, subtree: true, characterData: true });
      mainDocObserverRoot = root;
    } catch {}
  }

  const DEBOT_CHAIN_ID_PREFIXES = {
    '501': 'solana',
    '56': 'bsc',
    '1': 'eth',
    '8453': 'base',
    '42161': 'arbitrum',
    '10': 'optimism',
    '137': 'polygon',
    '43114': 'avalanche',
    '195': 'tron',
    '999': 'hyperevm',
    '99901': 'elysium',
    '4663': 'robinhood',
    '5042': 'arc',
    '988': 'stable',
    '1672': 'pharos',
    '196': 'xlayer',
    '143': 'monad'
  };

  function handleDebotTapMessage(ev) {
    try {
      if (isDebotSidebarDisabled()) return false;
      const expectedOrigin = (typeof location !== 'undefined' && location.origin) ? location.origin : '';
      if (!expectedOrigin || expectedOrigin === 'null' || !ev || ev.origin !== expectedOrigin) return false;
      if ('source' in ev && ev.source !== undefined && typeof window !== 'undefined') {
        if (ev.source === null) return false;
        if (ev.source !== window && ev.source !== window.top && (typeof globalThis === 'undefined' || ev.source !== globalThis)) {
          let fromOwnFrame = false;
          for (const f of framesByUrl.values()) {
            if (f && f.contentWindow === ev.source) {
              fromOwnFrame = true;
              break;
            }
          }
          if (!fromOwnFrame) return false;
        }
      }
      const data = ev.data;
      if (!data || typeof data !== 'object' || data.__xxdbTap !== 1 || data.v !== 1 || data.status !== 200) return false;
      const body = data.body;
      if (!body || typeof body !== 'object') return false;
      const pageChain = normalizeDebotChainKey(activeChain || 'solana') || 'solana';
      if (data.transport === 'http') {
        const tapPath = String(data.path || '');
        const tapSearch = String(data.search || '');
        const tapMethod = String(data.method || '').trim().toUpperCase();
        const isExplicitReadMethod = tapMethod === 'GET' || tapMethod === 'HEAD' || tapMethod === 'OPTIONS';
        const isReadPath = tapPath.startsWith('/api/wallet/track/transactions')
          || tapPath.startsWith('/api/wallet/remark/list')
          || tapPath.startsWith('/api/wallet/remark/wallets/')
          || tapPath.startsWith('/api/wallet/group/list')
          || tapPath.startsWith('/api/wallet/track/list')
          || tapPath.startsWith('/api/wallet/track/token/wallets')
          || tapPath.startsWith('/api/wallet/track/tokens')
          || tapPath.startsWith('/api/wallet/track/collected/group')
          || tapPath.startsWith('/api/wallet/track_and_remark/count')
          || tapPath.startsWith('/api/wallet/group/hot_token_wallets/')
          || tapPath.startsWith('/api/self-select/token/group/list')
          || tapPath.startsWith('/api/self-select/token/group/rank')
          || tapPath.startsWith('/api/self-select/token/group/bytoken')
          || tapPath.startsWith('/api/self-select/token/get')
          || tapPath.startsWith('/api/self-select/token/collected')
          || tapPath.startsWith('/api/token/group/list')
          || tapPath.startsWith('/api/token/group/rank')
          || tapPath.startsWith('/api/token/group/bytoken')
          || tapPath.startsWith('/api/token/remark/')
          || tapPath.startsWith('/api/dashboard/token/')
          || tapPath.startsWith('/api/market/token/info')
          || tapPath.startsWith('/api/social/subscribe/list');
        const isReadSuffix = (tapPath.startsWith('/api/self-select/') || tapPath.startsWith('/api/token/group/'))
          && /\/(?:list|rank|bytoken|get|collected|check|count|info|detail|status)(?:\/|$)/.test(tapPath);
        const isMutation = !isExplicitReadMethod && !isReadPath && !isReadSuffix && (
          data.event === 'mutation'
          || /^\/api\/(?:wallet\/(?:remark|track|group)(?:\/|$)|dt_trading\/wallet\/group(?:\/|$)|me\/tracking(?:\/|$)|self-select(?:\/|$)|token\/group(?:\/|$)|social\/subscribe(?:\/|$)|user\/twitter\/remark(?:\/|$))/.test(tapPath)
        );
        if (isMutation) {
          const isWalletMutation = tapPath.startsWith('/api/wallet/')
            || tapPath.startsWith('/api/dt_trading/wallet/group')
            || tapPath.startsWith('/api/me/tracking');
          const isFavMutation = tapPath.startsWith('/api/self-select') || tapPath.startsWith('/api/token/group');
          const isTwMutation = tapPath.startsWith('/api/social/subscribe') || tapPath.startsWith('/api/user/twitter/remark');
          if (isWalletMutation) {
            remarkApiCacheTs = 0;
            walletGroupsCache = null;
            walletGroupsCacheTs = 0;
            trackWalletCountCache.clear();
            ownTokenWalletsCache.clear();
            wsDirectTrackFreshAt.clear();
            for (const ak of [...apiLastFetchedAt.keys()]) {
              if (ak.endsWith(':track') || ak.endsWith(':monitor')) apiLastFetchedAt.delete(ak);
            }
            try { localStorage?.removeItem?.(WALLET_GROUPS_LS_KEY); } catch {}
            ensureWalletRemarksLoaded({ force: true }).catch(() => {});
            ensureWalletGroupsLoaded({ force: true }).catch(() => {});
          }
          if (isFavMutation) {
            favGroupsCache = null;
            favGroupsCacheTs = 0;
            try { localStorage?.removeItem?.(FAV_GROUPS_LS_KEY); } catch {}
            if (!/(?:del|delete|remove|uncollect)/i.test(tapPath)) {
              clearFavTombstones();
            }
          }
          if (isTwMutation) {
            twitterSubsCache = null;
            twitterSubsCacheTs = 0;
            try { localStorage?.removeItem?.(TW_SUBS_LS_KEY); } catch {}
          }
          if (isDomConnected(dock) && !(typeof document !== 'undefined' && document.hidden)) {
            const targetBases = new Set();
            if (isWalletMutation) { targetBases.add('track'); targetBases.add('monitor'); }
            if (isFavMutation) targetBases.add('fav');
            if (tapPath.startsWith('/api/social/')) targetBases.add('twitter');
            for (const sc of collectActiveScopes(getCols())) {
              if (!targetBases.has(sc.base)) continue;
              clearApiFallback(sc.scopeKey);
              apiLastFetchedAt.delete(apiKeyForScope(sc.colChain, sc.fk));
              triggerColFeedLoad(sc.fk, false, sc.colChain, {
                bypassInFlight: true,
                ...(isWalletMutation ? { forceGroups: true } : {})
              });
            }
            if (isWalletMutation && typeof setTimeout === 'function') {
              clearWalletMutationFollowupTimers();
              for (const delayMs of [700, 1800]) {
                const t = setTimeout(() => {
                  walletMutationFollowupTimers.delete(t);
                  if (!isDomConnected(dock) || (typeof document !== 'undefined' && document.hidden)) return;
                  for (const sc2 of collectActiveScopes(getCols())) {
                    if (sc2.base !== 'track' && sc2.base !== 'monitor') continue;
                    clearApiFallback(sc2.scopeKey);
                    apiLastFetchedAt.delete(apiKeyForScope(sc2.colChain, sc2.fk));
                    triggerColFeedLoad(sc2.fk, false, sc2.colChain, { bypassInFlight: true, forceGroups: true });
                  }
                }, delayMs);
                if (typeof t?.unref === 'function') t.unref();
                walletMutationFollowupTimers.add(t);
              }
            }
          }
          return true;
        }
        const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://debot.ai';
        const sp = (() => { try { return new URLSearchParams(tapSearch); } catch { return new URLSearchParams(); } })();
        const tapChain = normalizeDebotChainKey(sp.get('chain') || pageChain) || pageChain;
        if (tapPath.startsWith('/api/wallet/remark/list')) {
          const parsedMap = parseWalletRemarksPayload(body, baseOrigin);
          if (parsedMap && parsedMap.size >= 0) {
            remarkApiMap = parsedMap;
            remarkApiCacheTs = Date.now();
            applyRemarksToCachedFeeds(getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null));
            return true;
          }
        } else if (tapPath.startsWith('/api/wallet/group/list')) {
          const wg = parseWalletGroupListPayload(body);
          if (wg) {
            walletGroupsCache = wg;
            walletGroupsCacheTs = Date.now();
            persistGroupCache(WALLET_GROUPS_LS_KEY, wg, 'groups');
            return true;
          }
        } else if (tapPath.startsWith('/api/self-select/token/group/list') || tapPath.startsWith('/api/token/group/list')) {
          const fg = parseFavGroupListPayload(body);
          if (fg) {
            favGroupsCache = fg;
            favGroupsCacheTs = Date.now();
            persistGroupCache(FAV_GROUPS_LS_KEY, fg, 'groups');
            return true;
          }
        } else if (tapPath.startsWith('/api/social/subscribe/list')) {
          const subIds = parseTwitterSubsPayload(body);
          if (subIds) {
            twitterSubsCache = subIds;
            twitterSubsCacheTs = Date.now();
            persistGroupCache(TW_SUBS_LS_KEY, subIds, 'ids');
            return true;
          }
        } else if (tapPath.startsWith('/api/wallet/track/transactions') && isDomConnected(dock)) {
          const remarks = getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
          const parsedTr = parseTrackTransactionsApiPayload(body, tapChain, remarks, baseOrigin);
          if (parsedTr && parsedTr.items.length) {
            const prevAll = getCache('all', 'track') || [];
            const mergedAll = mergeStreamItems(prevAll, parsedTr.items, cacheCapForFeed('track'), {});
            saveCache('all', 'track', mergedAll.items, { immediate: false });
            for (const sc of collectActiveScopes(getCols())) {
              if (sc.base !== 'track') continue;
              const items = sc.colChain === 'all' ? parsedTr.items : filterItemsByDebotChain(parsedTr.items, sc.colChain);
              if (!items.length) continue;
              clearApiFallback(sc.scopeKey);
              feedEmptyMsg.delete(sc.scopeKey);
              apiLastFetchedAt.set(apiKeyForScope(sc.colChain, sc.fk), Date.now());
              if (sc.colChain === 'all') {
                syncViewsForScope(sc.fk, sc.colChain, mergedAll.items, '', mergedAll.newKeys);
              } else {
                const prev = getCache(sc.colChain, sc.fk) || [];
                const merged = mergeStreamItems(prev, items, cacheCapForFeed(sc.fk), { chain: sc.colChain });
                saveCache(sc.colChain, sc.fk, merged.items, { immediate: false });
                syncViewsForScope(sc.fk, sc.colChain, merged.items, '', merged.newKeys);
              }
            }
            return true;
          }
        } else if (tapPath.startsWith('/api/official/signal/channel/list') && isDomConnected(dock)) {
          const remarks = getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
          const parsedMon = parseMonitorChannelApiPayload(body, monitorHeatmapCache.get(tapChain) || null, tapChain, remarks, baseOrigin, { maxRows: 48 });
          if (parsedMon && parsedMon.length) {
            for (const sc of collectActiveScopes(getCols())) {
              if (sc.base !== 'monitor' || sc.colChain !== tapChain) continue;
              const lm = getLoadMoreState(sc.scopeKey);
              if (lm && (lm.hasPaged || (lm.page || 1) > 1)) continue;
              const items = filterItemsByDebotChain(parsedMon, sc.colChain).slice(0, 48);
              clearApiFallback(sc.scopeKey);
              apiLastFetchedAt.set(apiKeyForScope(sc.colChain, sc.fk), Date.now());
              saveCache(sc.colChain, sc.fk, items, { immediate: false });
              syncViewsForScope(sc.fk, sc.colChain, items);
            }
            return true;
          }
        } else if (tapPath.startsWith('/api/dashboard/chain/recommend/hot_token') && isDomConnected(dock)) {
          const parsedHot = parseHotTokenApiPayload(body, tapChain, baseOrigin);
          if (parsedHot && parsedHot.length) {
            for (const sc of collectActiveScopes(getCols())) {
              if (sc.base !== 'trending' || sc.colChain !== tapChain) continue;
              const items = filterItemsByDebotChain(parsedHot, sc.colChain).slice(0, 60);
              clearApiFallback(sc.scopeKey);
              apiLastFetchedAt.set(apiKeyForScope(sc.colChain, sc.fk), Date.now());
              saveCache(sc.colChain, sc.fk, items, { immediate: false });
              syncViewsForScope(sc.fk, sc.colChain, items);
            }
            return true;
          }
        } else if (tapPath.startsWith('/api/dashboard/token/') || tapPath.startsWith('/api/market/token/info')) {
          const dataTok = body?.data?.token;
          const tapTok = String(
            sp.get('token') || sp.get('address') || body?.data?.address
            || (typeof dataTok === 'string' ? dataTok : (dataTok?.address || dataTok?.token_address || body?.data?.token_info?.address || ''))
            || ''
          ).trim().replace(/^\d+_/, '');
          const effTapChain = normalizeDebotChainKey(
            body?.data?.chain || (typeof dataTok === 'object' ? dataTok?.chain : '') || body?.data?.token_info?.chain || tapChain
          ) || tapChain;
          const norm = normalizeMetricsApiPayload(body);
          if (tapTok && norm && (norm.pct24hNum !== null || norm.pct24h || norm.mcNum > 0)) {
            const mk = buildMetricsKey(effTapChain, tapTok);
            if (mk) {
              metricsMemCache.set(mk, norm);
              persistMetricsCache(false);
              if (isDomConnected(dock)) {
                for (const col of getCols()) {
                  if (col.collapsed || col.active !== 'track') continue;
                  const cChain = resolveColEffectiveChain(col);
                  const cached = getCache(cChain, 'track');
                  if (!Array.isArray(cached) || !cached.length) continue;
                  let changed = false;
                  for (const it of cached) {
                    const p = parseTokenHref(it?.href || '', cChain);
                    const ic = normalizeDebotChainKey(it?.chain || p.chain || cChain) || cChain;
                    if (buildMetricsKey(ic, it?.address || p.addr) === mk && apply24hMetricToTrackItem(it, norm)) {
                      changed = true;
                    }
                  }
                  if (changed) {
                    saveCache(cChain, 'track', cached, { immediate: false });
                    syncViewsForScope('track', cChain, cached);
                  }
                }
              }
              emitMetricsUpdated([mk]);
              return true;
            }
          }
        } else if ((tapPath.startsWith('/api/self-select/token/group/rank') || tapPath.startsWith('/api/token/group/rank')) && isDomConnected(dock)) {
          const rawQChain = sp.get('chain');
          const favTapChain = rawQChain ? (normalizeDebotChainKey(rawQChain) || pageChain) : 'all';
          const tapGroupId = String(sp.get('group_id') || sp.get('groupId') || '').trim();
          const parsedFav = parseFavRankApiPayload(body, favTapChain, baseOrigin);
          if (parsedFav) {
            const localIds = readLocalFavGroupIds(typeof localStorage !== 'undefined' ? localStorage : null);
            const multiGroupKnown = (Array.isArray(favGroupsCache) && favGroupsCache.length > 1)
              || localIds.length > 1
              || (Array.isArray(favGroupsCache) && favGroupsCache.length === 1 && tapGroupId && String(favGroupsCache[0]?.groupId || '') !== tapGroupId);
            if (parsedFav.length > 0 && !multiGroupKnown) {
              if (favTapChain === 'all' && (Array.isArray(favGroupsCache) || !(getCache('all', 'fav')?.length > 0))) {
                saveCache('all', 'fav', parsedFav.slice(0, cacheCapForFeed('fav')), { immediate: false });
              }
              for (const sc of collectActiveScopes(getCols())) {
                if (sc.base !== 'fav') continue;
                const existingFav = getCache(sc.colChain, sc.fk);
                if (!Array.isArray(favGroupsCache) && existingFav?.length > 0) {
                  if (favTapChain === 'all' || sc.colChain === favTapChain) {
                    const apiKey = apiKeyForScope(sc.colChain, sc.fk);
                    if (!(Date.now() - (apiLastFetchedAt.get(apiKey) || 0) < 1500)) {
                      clearApiFallback(sc.scopeKey);
                      apiLastFetchedAt.delete(apiKey);
                      triggerColFeedLoad(sc.fk, false, sc.colChain, { bypassInFlight: true, waitForAllGroups: true });
                    }
                  }
                  continue;
                }
                if (favTapChain === 'all') {
                  const items = sc.colChain === 'all'
                    ? parsedFav.slice(0, 60)
                    : filterItemsByDebotChain(parsedFav, sc.colChain).slice(0, 60);
                  if (sc.colChain !== 'all' && !items.length) continue;
                  clearApiFallback(sc.scopeKey);
                  apiLastFetchedAt.set(apiKeyForScope(sc.colChain, sc.fk), Date.now());
                  saveCache(sc.colChain, sc.fk, items, { immediate: false });
                  syncViewsForScope(sc.fk, sc.colChain, items);
                } else if (sc.colChain === favTapChain) {
                  const items = filterItemsByDebotChain(parsedFav, sc.colChain).slice(0, 60);
                  clearApiFallback(sc.scopeKey);
                  apiLastFetchedAt.set(apiKeyForScope(sc.colChain, sc.fk), Date.now());
                  saveCache(sc.colChain, sc.fk, items, { immediate: false });
                  syncViewsForScope(sc.fk, sc.colChain, items);
                }
              }
            } else {
              for (const sc of collectActiveScopes(getCols())) {
                if (sc.base !== 'fav') continue;
                if (favTapChain !== 'all' && sc.colChain !== favTapChain) continue;
                const existingFav = getCache(sc.colChain, sc.fk);
                const apiKey = apiKeyForScope(sc.colChain, sc.fk);
                if (existingFav?.length && (Date.now() - (apiLastFetchedAt.get(apiKey) || 0) < 1500)) continue;
                clearApiFallback(sc.scopeKey);
                apiLastFetchedAt.delete(apiKey);
                triggerColFeedLoad(sc.fk, false, sc.colChain, { bypassInFlight: true, waitForAllGroups: true });
              }
            }
            return true;
          }
        } else if (tapPath.startsWith('/api/social/twitter/') && isDomConnected(dock)) {
          const targetFk = tapPath.includes('/hot/') ? 'twitter_rec'
            : (tapPath.includes('/all/') ? 'twitter_all' : 'twitter_mine');
          const parsedTw = parseTwitterTimelineApiPayload(body, pageChain, baseOrigin, typeof localStorage !== 'undefined' ? localStorage : null);
          if (parsedTw && parsedTw.items.length) {
            for (const sc of collectActiveScopes(getCols())) {
              if (sc.fk !== targetFk) continue;
              clearApiFallback(sc.scopeKey);
              apiLastFetchedAt.set(apiKeyForScope(sc.colChain, sc.fk), Date.now());
              const prev = getCache(sc.colChain, sc.fk) || [];
              const merged = mergeStreamItems(prev, parsedTw.items, cacheCapForFeed(sc.fk), {});
              saveCache(sc.colChain, sc.fk, merged.items, { immediate: false });
              syncViewsForScope(sc.fk, sc.colChain, merged.items, '', merged.newKeys);
            }
            return true;
          }
        }
      }
      const seen = new Set();
      let updated = false;
      const touchedMetricsKeys = new Set();
      const wsTxs = [];
      const wsDirectTrackTxs = [];
      const wsDirectSeen = new Set();
      const wsDirectMetaTokens = {};
      const wsDirectMetaWallets = {};
      const wsEventName = String(data.event || body.event || body.type || '').trim().toLowerCase();
      const isDirectWalletTrackEvent = wsEventName === 'wallet-track' || wsEventName === 'wallet-position-track';
      const wsMonitorResults = [];
      const wsTweets = [];
      const DEBOT_MAIN_LIST_KEYS = new Set([
        'args', 'data', 'payload', 'Payload', 'list', 'items', 'results',
        'records', 'updates', 'prices', 'transactions', 'feeds', 'msg', 'tokens'
      ]);
      const DEBOT_CHILD_KEYS = [
        'data', 'payload', 'Payload', 'args', 'value', 'result', 'token', 'tokens',
        'list', 'items', 'results', 'records', 'updates', 'prices', 'transactions', 'feeds', 'msg'
      ];
      const MAX_MAIN_ELEMENTS = 5000;
      const PER_ELEM_NODE_BUDGET = 32;
      let totalMainElements = 0;

      const parseJsonIfBracketed = val => {
        if (typeof val !== 'string') return null;
        const s = val.trim();
        if (!s || (s[0] !== '{' && s[0] !== '[')) return null;
        try {
          const parsed = JSON.parse(s);
          return (parsed && typeof parsed === 'object') ? parsed : null;
        } catch {
          return null;
        }
      };
      const parsedStringChildMap = new WeakMap();
      const getParsedChildObj = (parent, key) => {
        if (!parent || typeof parent !== 'object') return null;
        const val = parent[key];
        if (typeof val !== 'string') return (val && typeof val === 'object') ? val : null;
        let perParent = parsedStringChildMap.get(parent);
        if (perParent && Object.hasOwn(perParent, key)) return perParent[key];
        const parsed = parseJsonIfBracketed(val);
        if (!perParent) {
          perParent = Object.create(null);
          parsedStringChildMap.set(parent, perParent);
        }
        perParent[key] = parsed;
        return parsed;
      };

      const visitDebotWsObject = node => {
        const rawTokenCand = node.address || node.token_address || (
          typeof node.token === 'string'
            ? node.token
            : (node.token && typeof node.token === 'object' ? (node.token.address || node.token.token_address || node.token.meta?.address || '') : '')
        );
        const rawAddr = String(rawTokenCand || '').trim();
        const prefixMatch = rawAddr.match(/^(\d+)_/);
        const addr = rawAddr.replace(/^\d+_/, '');
        const mi = (node.market_info && typeof node.market_info === 'object') ? node.market_info : node;
        const price = Number(mi.price ?? node.price ?? mi.price_usd ?? node.price_usd ?? mi.uprice ?? node.uprice ?? mi.priceUsd ?? node.priceUsd ?? 0);
        const supply = Number(mi.total_supply ?? node.total_supply ?? mi.supply ?? node.supply ?? 0);
        let mcNum = Number(mi.mkt_cap ?? mi.market_cap ?? mi.mc ?? mi.marketCap ?? mi.fdv ?? node.mkt_cap ?? node.market_cap ?? node.mc ?? node.marketCap ?? node.fdv ?? 0);
        if (!(mcNum > 0) && Number.isFinite(price) && price > 0 && Number.isFinite(supply) && supply > 0) {
          mcNum = price * supply;
        }
        const p5 = parseApiRatioPct(mi.percent_5m ?? node.percent_5m ?? mi.percent5m ?? node.percent5m);
        const p1 = parseApiRatioPct(mi.percent_1h ?? node.percent_1h ?? mi.percent1h ?? node.percent1h);
        const p24 = parseApiRatioPct(mi.percent_24h ?? node.percent_24h ?? mi.percent24h ?? node.percent24h);
        const lpSrc = (node.token && typeof node.token === 'object')
          ? { ...(node.token.meta || {}), ...node.token, ...node }
          : node;
        const lpMeta = resolveTokenLaunchpad(lpSrc, expectedOrigin);
        if (addr && (mcNum > 0 || p5 !== null || p1 !== null || p24 !== null || (Number.isFinite(price) && price > 0) || lpMeta.launchpad)) {
          const chRaw = node.chain || node.chain_id || node.chainId || (prefixMatch ? DEBOT_CHAIN_ID_PREFIXES[prefixMatch[1]] : '') || pageChain;
          const ch = normalizeDebotChainKey(DEBOT_CHAIN_ID_PREFIXES[String(chRaw)] || chRaw) || pageChain;
          if (cacheMetricsFromApi(ch, addr, mcNum, p5, p1, p24, price, lpMeta)) {
            updated = true;
            const mk = buildMetricsKey(ch, addr);
            if (mk) touchedMetricsKeys.add(mk);
          }
        }
        if (node.meta && typeof node.meta === 'object') {
          if (node.meta.token && typeof node.meta.token === 'object') {
            for (const [mk, mv] of Object.entries(node.meta.token)) {
              if (!mv || typeof mv !== 'object') continue;
              const cleanMk = String(mk || '').trim().replace(/^\d+_/, '');
              wsDirectMetaTokens[mk] = mv;
              if (cleanMk) wsDirectMetaTokens[cleanMk] = mv;
            }
          }
          if (node.meta.wallet && typeof node.meta.wallet === 'object') {
            for (const [wk, wv] of Object.entries(node.meta.wallet)) {
              if (!wv || typeof wv !== 'object') continue;
              const cleanWk = String(wk || '').trim().replace(/^\d+_/, '');
              wsDirectMetaWallets[wk] = wv;
              if (cleanWk) wsDirectMetaWallets[cleanWk] = wv;
            }
          }
        }
        const rawNodeData = getParsedChildObj(node, 'data');
        const hasGroupEnvelope = Boolean(node.user_infos && Array.isArray(node.user_infos.group_id_list) && rawNodeData && typeof rawNodeData === 'object');
        if (hasGroupEnvelope) {
          const candidates = Array.isArray(rawNodeData)
            ? rawNodeData
            : (Array.isArray(rawNodeData.transactions) ? rawNodeData.transactions : [rawNodeData]);
          for (const cand of candidates) {
            if (!cand || typeof cand !== 'object' || wsDirectSeen.has(cand)) continue;
            const cTok = cand.token_address || cand.address || (typeof cand.token === 'string' ? cand.token : (cand.token?.address || cand.token?.token_address || ''));
            const cTrader = cand.trader || cand.wallet || cand.wallet_address || cand.maker || cand.from_address || '';
            if (cTok && cTrader && (cand.op || cand.position_action || cand.side || cand.action)) {
              wsDirectSeen.add(cand);
              wsDirectTrackTxs.push({ raw: cand, userInfos: node.user_infos });
            }
          }
        }
        if ((node.trader || node.wallet || node.wallet_address || node.maker || node.from_address) && addr && (node.op || node.position_action || node.side || node.action)) {
          wsTxs.push(node);
          if (isDirectWalletTrackEvent && !wsDirectSeen.has(node)) {
            wsDirectSeen.add(node);
            wsDirectTrackTxs.push({ raw: node, userInfos: node.user_infos || null });
          }
        }
        if (node.monitor_data?.record_data || (node.record_data && (node.record_data.token || node.record_data.address))) {
          wsMonitorResults.push(node);
        }
        if ((node.tweet && typeof node.tweet === 'object' && (node.tweet.text || node.tweet.body || node.tweet.tweet_id || node.tweet.linkCard || node.tweet.card || Array.isArray(node.tweet.images) || Array.isArray(node.tweet.media)))
          || (node.event_type && node.user && node.tweet)
          || (node.kind === 'twitter' && (node.author || node.handle) && (node.body || node.text || node.linkCard || node.nativeCardHtml))) {
          wsTweets.push(node);
        }
      };

      const walkDebotWs = (rootNode, budget, allowMainList, depth) => {
        const stack = [rootNode];
        let visited = 0;
        while (stack.length && visited < budget) {
          const node = stack.pop();
          if (!node || typeof node !== 'object' || seen.has(node)) continue;
          seen.add(node);
          visited++;
          if (Array.isArray(node)) {
            if (allowMainList && depth <= 3 && totalMainElements < MAX_MAIN_ELEMENTS) {
              const remaining = MAX_MAIN_ELEMENTS - totalMainElements;
              const start = Math.max(0, node.length - remaining);
              for (let i = start; i < node.length; i++) {
                totalMainElements++;
                let el = node[i];
                if (typeof el === 'string') el = parseJsonIfBracketed(el);
                if (el && typeof el === 'object') {
                  walkDebotWs(el, PER_ELEM_NODE_BUDGET, true, depth + 1);
                }
              }
            } else {
              for (let i = node.length - 1; i >= 0 && i >= node.length - 80; i--) {
                let el = node[i];
                if (typeof el === 'string') el = parseJsonIfBracketed(el);
                if (el && typeof el === 'object') stack.push(el);
              }
            }
            continue;
          }
          visitDebotWsObject(node);
          for (const k of DEBOT_CHILD_KEYS) {
            const child = (typeof node[k] === 'string' && (k === 'data' || k === 'payload' || k === 'Payload' || k === 'msg' || k === 'args'))
              ? getParsedChildObj(node, k)
              : node[k];
            if (!child || typeof child !== 'object') continue;
            if (Array.isArray(child) && DEBOT_MAIN_LIST_KEYS.has(k) && depth <= 3 && totalMainElements < MAX_MAIN_ELEMENTS) {
              const remaining = MAX_MAIN_ELEMENTS - totalMainElements;
              const start = Math.max(0, child.length - remaining);
              for (let i = start; i < child.length; i++) {
                totalMainElements++;
                let el = child[i];
                if (typeof el === 'string') el = parseJsonIfBracketed(el);
                if (el && typeof el === 'object') {
                  walkDebotWs(el, PER_ELEM_NODE_BUDGET, true, depth + 1);
                }
              }
            } else {
              stack.push(child);
            }
          }
        }
      };

      walkDebotWs(body, 220, Array.isArray(body), 0);

      if (touchedMetricsKeys.size) {
        scheduleDebotWsMetricsRefresh(touchedMetricsKeys);
      }
      if (wsDirectTrackTxs.length) {
        const normTxs = [];
        for (const entry of wsDirectTrackTxs) {
          const rawTx = entry.raw;
          const rawTokObj = (rawTx.token && typeof rawTx.token === 'object') ? rawTx.token : null;
          const rawTokStr = String(
            rawTx.token_address || rawTx.address
            || (typeof rawTx.token === 'string' ? rawTx.token : (rawTokObj?.address || rawTokObj?.token_address || rawTokObj?.meta?.address || ''))
          ).trim();
          const pMatch = rawTokStr.match(/^(\d+)_/);
          const cleanTok = rawTokStr.replace(/^\d+_/, '');
          const cleanTrader = String(rawTx.trader || rawTx.wallet || rawTx.wallet_address || rawTx.maker || rawTx.from_address || '').trim();
          if (!cleanTok || !cleanTrader) continue;
          const tokInfo = (rawTx.token_info && typeof rawTx.token_info === 'object') ? rawTx.token_info : rawTokObj;
          const chRaw = rawTx.chain || rawTx.chain_id || rawTx.chainId || tokInfo?.chain || (pMatch ? DEBOT_CHAIN_ID_PREFIXES[pMatch[1]] : '') || pageChain;
          const normCh = normalizeDebotChainKey(DEBOT_CHAIN_ID_PREFIXES[String(chRaw)] || chRaw) || pageChain;
          const txHashVal = String(rawTx.tx || rawTx.tx_hash || rawTx.hash || rawTx.uuid || '').trim();
          const WS_POS_ACTION_MAP = {
            open_position: 'open',
            increase_position: 'add',
            reduce_position: 'reduce',
            clear_position: 'close'
          };
          const rawOp = String(rawTx.op || rawTx.side || rawTx.action || '').trim().toLowerCase();
          const rawPosAct = String(rawTx.position_action || '').trim().toLowerCase();
          const normPosAct = WS_POS_ACTION_MAP[rawPosAct] || rawPosAct;
          let opVal = rawOp;
          if (!opVal) {
            if (normPosAct === 'reduce' || normPosAct === 'close') opVal = 'sell';
            else if (normPosAct === 'open' || normPosAct === 'add') opVal = 'buy';
            else if (normPosAct === 'buy' || normPosAct === 'sell' || normPosAct === 'burn' || normPosAct === 'trans_in' || normPosAct === 'transfer_in' || normPosAct === 'trans_out' || normPosAct === 'transfer_out' || normPosAct === 'transfer') opVal = normPosAct;
          }
          if (!opVal) continue;
          const posActVal = normPosAct || opVal;
          const symVal = compact(tokInfo?.symbol || tokInfo?.name || rawTx.token_symbol || rawTx.symbol || '');
          const logoVal = tokInfo?.logo || tokInfo?.social_info?.logo || rawTx.logo || '';
          if (symVal || logoVal || tokInfo) {
            wsDirectMetaTokens[cleanTok] = {
              ...(wsDirectMetaTokens[cleanTok] || {}),
              ...(tokInfo || {}),
              chain: normCh,
              address: cleanTok,
              ...(symVal ? { symbol: symVal } : {}),
              ...(logoVal && !tokInfo?.logo ? { logo: logoVal } : {})
            };
          }
          const walRemark = compact(rawTx.wallet_remark || rawTx.remark || rawTx.wallet_name || rawTx.alias || entry.userInfos?.remark || entry.userInfos?.alias || '');
          if (rawTx.kol_smart_wallet || (walRemark && !isGenericSmartWalletAlias(walRemark) && !isTruncatedAddr(walRemark))) {
            wsDirectMetaWallets[cleanTrader] = {
              ...(wsDirectMetaWallets[cleanTrader] || {}),
              kol_smart_wallet: rawTx.kol_smart_wallet || { alias: walRemark, avatar_url: rawTx.avatar_url || '' }
            };
          }
          normTxs.push({
            ...rawTx,
            tx: txHashVal,
            uuid: String(rawTx.uuid || txHashVal || ''),
            trader: cleanTrader,
            token: cleanTok,
            chain: normCh,
            op: opVal,
            position_action: posActVal,
            base_token_amount: rawTx.base_token_amount ?? rawTx.base_amount ?? rawTx.native_amount,
            volume: rawTx.volume ?? rawTx.volume_usd ?? rawTx.amount_usd,
            time: rawTx.unix_time ?? rawTx.time ?? rawTx.timestamp ?? rawTx.ts ?? Math.floor(Date.now() / 1000)
          });
        }
        if (normTxs.length) {
          const remarks = getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
          const parsedDirect = parseTrackTransactionsApiPayload(
            { code: 0, data: { meta: { token: wsDirectMetaTokens, wallet: wsDirectMetaWallets }, transactions: normTxs } },
            pageChain,
            remarks,
            expectedOrigin
          );
          if (parsedDirect && parsedDirect.items.length) {
            for (const wsIt of parsedDirect.items) wsIt.wsProvisional = true;
            const nowWsTs = Date.now();
            wsDirectTrackFreshAt.set(scopeIdFor('all', 'track'), nowWsTs);
            for (const it of parsedDirect.items) {
              if (it.chain) wsDirectTrackFreshAt.set(scopeIdFor(it.chain, 'track'), nowWsTs);
            }
            const prevAll = getCache('all', 'track') || [];
            const mergedAll = mergeStreamItems(prevAll, parsedDirect.items, cacheCapForFeed('track'), {});
            saveCache('all', 'track', mergedAll.items, { immediate: false });
            if (isDomConnected(dock)) {
              for (const sc of collectActiveScopes(getCols())) {
                if (sc.base !== 'track') continue;
                if (sc.colChain === 'all') {
                  clearApiFallback(sc.scopeKey);
                  feedEmptyMsg.delete(sc.scopeKey);
                  wsDirectTrackFreshAt.set(sc.scopeKey, nowWsTs);
                  scheduleDebotWsStreamRefresh(sc.fk, sc.colChain, mergedAll.items, mergedAll.newKeys);
                } else {
                  const scopedItems = filterItemsByDebotChain(parsedDirect.items, sc.colChain);
                  if (!scopedItems.length) continue;
                  clearApiFallback(sc.scopeKey);
                  feedEmptyMsg.delete(sc.scopeKey);
                  wsDirectTrackFreshAt.set(sc.scopeKey, nowWsTs);
                  const prev = getCache(sc.colChain, sc.fk) || [];
                  const merged = mergeStreamItems(prev, scopedItems, cacheCapForFeed(sc.fk), { chain: sc.colChain });
                  saveCache(sc.colChain, sc.fk, merged.items, { immediate: false });
                  scheduleDebotWsStreamRefresh(sc.fk, sc.colChain, merged.items, merged.newKeys);
                }
              }
            }
            updated = true;
          }
        }
      }
      if (wsTxs.length || wsDirectTrackTxs.length) {
        scheduleDebotNativeFeedRefresh('track');
        updated = true;
      }
      if (wsMonitorResults.length) {
        scheduleDebotNativeFeedRefresh('monitor');
        updated = true;
      }
      if (wsTweets.length) {
        const parsedTw = (parseTwitterTimelineApiPayload({ code: 0, data: { feeds: wsTweets } }, pageChain)?.items || [])
          .filter(isValidWsTwitterItem);
        if (parsedTw.length) {
          const prevTw = getCache('all', 'twitter_all') || [];
          const mTw = mergeStreamItems(prevTw, parsedTw, cacheCapForFeed('twitter_all'), {});
          saveCache('all', 'twitter_all', mTw.items, { immediate: false });
          if (isDomConnected(dock)) scheduleDebotWsStreamRefresh('twitter_all', 'all', mTw.items, mTw.newKeys);
          updated = true;
        }
      }
      return updated;
    } catch {
      return false;
    }
  }

  function cleanupLoadMoreScope(lmKey) {
    const lmVal = loadMoreState.get(lmKey);
    if (!lmVal || (!lmVal.loading && !lmVal.scrollingFeeder && !lmVal.needScroll)) return;
    if (lmVal.safetyTimer) {
      try { clearTimeout(lmVal.safetyTimer); } catch {}
      lmVal.safetyTimer = 0;
    }
    if (lmVal.scrollingFeeder) {
      const colonIdx = String(lmKey || '').indexOf(':');
      const lmChain = colonIdx > 0 ? String(lmKey).slice(0, colonIdx) : '';
      const lmFk = colonIdx > 0 ? String(lmKey).slice(colonIdx + 1) : String(lmKey || '');
      try {
        const f = framesByUrl.get(targetNormalizedUrlForScope(lmFk, lmChain));
        if (f?.contentDocument) restoreFeederScrollTop(f.contentDocument);
      } catch {}
    }
    lmVal.loading = false;
    lmVal.scrollingFeeder = false;
    lmVal.needScroll = false;
    lmVal.readAttempts = 0;
    lmVal.immediateScroll = false;
  }

  function pollAll() {
    if (isDebotSidebarDisabled() || typeof document === 'undefined' || document.hidden || !isDomConnected(dock)) return;
    const routePath = typeof location !== 'undefined' ? String(location.pathname || '') : '';
    const routeSearch = typeof location !== 'undefined' ? String(location.search || '') : '';
    const routeChain = normalizeDebotChainKey(detectDebotChain(routePath, routeSearch) || activeChain || 'solana') || 'solana';
    if (activeChain && routeChain !== activeChain) {
      renderDeBotSidebar(true, currentLang, currentOpts);
      return;
    }
    const cols = getCols();
    const activeScopes = collectActiveScopes(cols);
    if (!activeScopes.length) {
      destroyFrames();
      return;
    }

    const activeScopeKeys = new Set(activeScopes.map(s => s.scopeKey));
    pruneUnusedFeederFrames(collectActiveWantedUrls(cols));
    for (const sk of [...loadingFeeds]) {
      if (!activeScopeKeys.has(sk)) loadingFeeds.delete(sk);
    }
    for (const lmKey of [...loadMoreState.keys()]) {
      if (!activeScopeKeys.has(lmKey)) cleanupLoadMoreScope(lmKey);
    }

    const activeTwitterSubs = activeScopes.filter(s => s.fk.startsWith('twitter_')).map(s => s.fk);
    const zh = isZh();
    let stillLoading = false;
    const remarks = getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
    const now = Date.now();
    const fetchAvailable = hasFetchImpl();
    ensureMainDocObserver();
    readCurrentDeBotTokenDomMeta(document);

    for (const sc of activeScopes) {
      try {
      const { scopeKey, fk: feedKey, base, colChain } = sc;
      const feed = FEEDS[base];
      if (!feed) continue;

      if (feed.localOnly) {
        const live = readDeBotRecent(document, colChain, typeof localStorage !== 'undefined' ? localStorage : null);
        feedTries.set(scopeKey, 0);
        loadingFeeds.delete(scopeKey);
        if (live.length) {
          feedEmptyMsg.delete(scopeKey);
          saveCache(colChain, feedKey, live, { immediate: false });
          syncViewsForScope(feedKey, colChain, live);
          scheduleTokenMetricsEnrichment(feedKey, live, colChain);
        } else {
          const cached = getCache(colChain, feedKey);
          if (cached?.length) syncViewsForScope(feedKey, colChain, cached);
          else {
            const msg = zh ? '暂无最近浏览代币' : 'No recent tokens yet';
            feedEmptyMsg.set(scopeKey, msg);
            syncViewsForScope(feedKey, colChain, [], msg);
          }
        }
        continue;
      }

      if (API_FEED_SET.has(base) && fetchAvailable && !isApiFallbackActive(scopeKey)) {
        const apiKey = apiKeyForScope(colChain, feedKey);
        const lastAt = apiLastFetchedAt.get(apiKey) || 0;
        const interval = API_REFRESH_INTERVAL_MS[base] || 4000;
        const wsTrackFresh = base === 'track' && (
          wsDirectTrackFreshAt.has(scopeKey)
          || wsDirectTrackFreshAt.has(scopeIdFor('all', 'track'))
        );
        const skipDomFastPath = (base === 'fav' || base === 'monitor' || base === 'trending' || base === 'track')
          && (lastAt > 0 || wsTrackFresh || Boolean(getCache(colChain, feedKey)?.length) || (base === 'track' && apiInFlight.has(apiKey)));
        if (!skipDomFastPath) {
          const fastDom = readLiveDocumentFastPath(feedKey, colChain);
          if (fastDom.length) {
            feedTries.set(scopeKey, 0);
            loadingFeeds.delete(scopeKey);
            const isStream = base === 'twitter' || base === 'track';
            let finalItems = fastDom;
            let newKeys = [];
            if (isStream) {
              const prev = getCache(colChain, feedKey) || [];
              const merged = mergeStreamItems(prev, fastDom, cacheCapForFeed(feedKey), isChainDependentFeed(feedKey) ? { chain: colChain } : {});
              finalItems = merged.items;
              newKeys = merged.newKeys;
            }
            saveCache(colChain, feedKey, finalItems, { immediate: false });
            syncViewsForScope(feedKey, colChain, finalItems, '', newKeys);
            scheduleTokenMetricsEnrichment(feedKey, finalItems, colChain);
          }
        }
        if (!apiInFlight.has(apiKey) && (lastAt === 0 || now - lastAt >= interval)) {
          triggerColFeedLoad(feedKey, false, colChain);
        }
        continue;
      }

      if (base === 'track') {
        ensureWalletRemarksLoaded().catch(() => {});
      }

      const lmStPre = loadMoreState.get(scopeKey);
      if (lmStPre && (lmStPre.loading || lmStPre.scrollingFeeder || lmStPre.needScroll) && Date.now() - (lmStPre.scrollStartedAt || 0) > 12000) {
        try {
          const staleFrame = framesByUrl.get(targetNormalizedUrlForScope(feedKey, colChain));
          if (staleFrame?.contentDocument) restoreFeederScrollTop(staleFrame.contentDocument);
        } catch {}
        lmStPre.loading = false;
        lmStPre.scrollingFeeder = false;
        lmStPre.needScroll = false;
        lmStPre.readAttempts = 0;
        lmStPre.immediateScroll = false;
        syncFooterForScope(feedKey, colChain);
      }

      const fastLive = (lmStPre?.scrollingFeeder || lmStPre?.needScroll)
        ? []
        : readLiveDocumentFastPath(feedKey, colChain);
      const prev = getCache(colChain, feedKey) || [];
      const allowFastLive = fastLive.length && !(base === 'fav' && prev.length > fastLive.length);
      if (allowFastLive) {
        feedTries.set(scopeKey, 0);
        loadingFeeds.delete(scopeKey);
        const isStream = base === 'twitter' || base === 'track';
        let finalItems = fastLive;
        let newKeys = [];
        if (isStream) {
          const merged = mergeStreamItems(prev, fastLive, cacheCapForFeed(feedKey), isChainDependentFeed(feedKey) ? { chain: colChain } : {});
          finalItems = merged.items;
          newKeys = merged.newKeys;
        } else if (lmStPre?.hasPaged || (lmStPre?.page || 1) > 1) {
          finalItems = appendUniqueTokenItems(fastLive, prev, 240).items;
        }
        saveCache(colChain, feedKey, finalItems, { immediate: false });
        syncViewsForScope(feedKey, colChain, finalItems, '', newKeys);
        scheduleTokenMetricsEnrichment(feedKey, finalItems, colChain);
        continue;
      }

      const frame = framesByUrl.get(targetNormalizedUrlForScope(feedKey, colChain)) || null;
      let doc = null;
      try { doc = frame && frame.contentDocument; } catch { doc = null; }
      if (!doc || !doc.body) {
        const n = (feedTries.get(scopeKey) || 0) + 1;
        feedTries.set(scopeKey, n);
        if (n <= 40) { stillLoading = true; continue; }
        loadingFeeds.delete(scopeKey);
        const msg = zh ? '暂未能读取 DeBot 页面内容，可点右上 ↗ 打开原页' : 'Could not read DeBot feed (click ↗ to open)';
        feedEmptyMsg.set(scopeKey, msg);
        if (!getCache(colChain, feedKey)?.length) syncViewsForScope(feedKey, colChain, [], msg);
        continue;
      }
      attachDebotFrameObserver(frame?.dataset?.xxdbSbUrl || targetNormalizedUrlForScope(feedKey, colChain), frame);

      const stKey = frameStateKeyFor(feedKey, colChain);
      let st = frameStateByUrl.get(stKey);
      if (!st) {
        st = {
          phase: 'init',
          usedFallback: false,
          clicks: 0,
          clickedAt: 0,
          currentSubKey: feedKey,
          switchedSubAt: Date.now(),
          preSig: ''
        };
        frameStateByUrl.set(stKey, st);
      }

      if (base === 'twitter') {
        if (st.currentSubKey && st.currentSubKey !== feedKey) {
          if (activeTwitterSubs.length > 1 && Date.now() - (st.switchedSubAt || 0) < 2800) {
            continue;
          }
          st.phase = 'init';
          st.clicks = 0;
          st.clickedAt = 0;
          st.preSig = '';
          st.currentSubKey = feedKey;
          st.switchedSubAt = Date.now();
          feedTries.set(scopeKey, 0);
        } else if (!st.currentSubKey) {
          st.currentSubKey = feedKey;
          st.switchedSubAt = Date.now();
        }
      }

      if (st.phase === 'failed') {
        loadingFeeds.delete(scopeKey);
        continue;
      }

      let scopeRoot = doc;
      if (base === 'twitter') {
        dismissDeBotPopups(doc);
        const ctl = findDeBotXTrackerControl(doc);
        const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);

        if (feedKey === 'twitter_mine' || feedKey === 'twitter_rec') {
          const isMine = feedKey === 'twitter_mine';
          const tabProp = isMine ? 'mineTab' : 'recTab';
          const otherProps = isMine ? ['allTab', 'recTab'] : ['allTab', 'mineTab'];
          const scopeOverride = isMine ? ctl.mineScope : ctl.recScope;
          const targetPairs = ctl.pairs.filter(p => p[tabProp]);
          const hasTarget = Boolean(scopeOverride || targetPairs.length);
          const othersFor = p => otherProps.map(k => p[k]).filter(Boolean);

          if (st.phase === 'init') {
            if (!hasTarget) {
              const n = (feedTries.get(scopeKey) || 0) + 1;
              feedTries.set(scopeKey, n);
              if (n <= 40) { stillLoading = true; continue; }
              st.phase = 'failed';
              loadingFeeds.delete(scopeKey);
              clearCache(colChain, feedKey);
              const msg = isMine
                ? (zh ? '未定位到 DeBot「我的关注」标签（请确认已登录 DeBot，或点上方「配置账号 ↗」检查）' : 'DeBot "Following/Mine" tab not found (check login or click Setup ↗)')
                : (zh ? '未定位到 DeBot「精选动态」标签（请点上方「配置账号 ↗」检查）' : 'DeBot "Featured" tab not found (click Setup ↗)');
              feedEmptyMsg.set(scopeKey, msg);
              syncViewsForScope(feedKey, colChain, [], msg);
              continue;
            }
            if (scopeOverride) {
              st.phase = 'ready';
            } else {
              const allActive = targetPairs.every(p => isDeBotXTabActive(p[tabProp], othersFor(p), win) === true);
              if (allActive) {
                st.phase = 'ready';
              } else {
                st.preSig = debotCardsSignature(doc, activeChain);
                for (const p of targetPairs) {
                  if (isDeBotXTabActive(p[tabProp], othersFor(p), win) !== true) {
                    activateElementInDoc(p[tabProp], doc);
                  }
                }
                st.phase = 'switching';
                st.clicks = 1;
                st.clickedAt = Date.now();
                stillLoading = true;
                continue;
              }
            }
          }

          if (st.phase === 'switching') {
            const elapsed = Date.now() - st.clickedAt;
            if (elapsed < 400) { stillLoading = true; continue; }
            const candidateScope = resolveDeBotTabScope(doc, targetPairs[0]?.[tabProp], scopeOverride);
            const anyActive = targetPairs.some(p => isDeBotXTabActive(p[tabProp], othersFor(p), win) === true);
            const allFalse = targetPairs.length > 0 && targetPairs.every(p => isDeBotXTabActive(p[tabProp], othersFor(p), win) === false);
            const curSig = debotCardsSignature(candidateScope, activeChain);

            if (allFalse) {
              if (elapsed < 650) { stillLoading = true; continue; }
              if (st.clicks < 5) {
                for (const p of targetPairs) {
                  if (isDeBotXTabActive(p[tabProp], othersFor(p), win) !== true) {
                    activateElementInDoc(p[tabProp], doc);
                  }
                }
                st.clicks += 1;
                st.clickedAt = Date.now();
                stillLoading = true;
                continue;
              }
              st.phase = 'failed';
              loadingFeeds.delete(scopeKey);
              clearCache(colChain, feedKey);
              const msg = isMine
                ? (zh ? '无法切换到 DeBot「我的关注」（可能需要先登录 DeBot，点上方「配置账号 ↗」查看）' : 'Could not switch to "Following/Mine" (DeBot login may be required — click Setup ↗)')
                : (zh ? '无法切换到 DeBot「精选动态」标签（请点上方「配置账号 ↗」查看）' : 'Could not switch to "Featured" tab (click Setup ↗)');
              feedEmptyMsg.set(scopeKey, msg);
              syncViewsForScope(feedKey, colChain, [], msg);
              continue;
            }

            if (st.preSig && curSig === st.preSig && !anyActive && elapsed < 2200) {
              stillLoading = true;
              continue;
            }

            st.phase = 'ready';
            feedTries.set(scopeKey, 0);
          }

          scopeRoot = resolveDeBotTabScope(doc, targetPairs[0]?.[tabProp], scopeOverride);
        } else {
          const allPairs = ctl.pairs.filter(p => p.allTab);
          if (st.phase === 'init') {
            if (ctl.allScope) {
              st.phase = 'ready';
            } else if (allPairs.some(p => isDeBotXTabActive(p.allTab, [p.mineTab, p.recTab], win) !== null)) {
              const allActive = allPairs.every(p => isDeBotXTabActive(p.allTab, [p.mineTab, p.recTab], win) === true);
              if (allActive) {
                st.phase = 'ready';
              } else {
                st.preSig = debotCardsSignature(doc, activeChain);
                for (const p of allPairs) {
                  if (isDeBotXTabActive(p.allTab, [p.mineTab, p.recTab], win) !== true) {
                    activateElementInDoc(p.allTab, doc);
                  }
                }
                st.phase = 'switching';
                st.clicks = 1;
                st.clickedAt = Date.now();
                stillLoading = true;
                continue;
              }
            } else {
              const hasCards = Boolean(doc.querySelector?.('[data-twitter-token-address-card="true"]'));
              if (!hasCards) {
                const n = (feedTries.get(scopeKey) || 0) + 1;
                feedTries.set(scopeKey, n);
                if (!ctl.pairs.length && n <= 12) { stillLoading = true; continue; }
              }
              st.phase = 'ready';
            }
          }

          if (st.phase === 'switching') {
            const elapsed = Date.now() - st.clickedAt;
            if (elapsed < 400) { stillLoading = true; continue; }
            const allInactive = allPairs.length > 0 && allPairs.every(p => isDeBotXTabActive(p.allTab, [p.mineTab, p.recTab], win) === false);

            if (allInactive) {
              if (elapsed < 650) { stillLoading = true; continue; }
              if (st.clicks < 5) {
                for (const p of allPairs) {
                  if (isDeBotXTabActive(p.allTab, [p.mineTab, p.recTab], win) !== true) {
                    activateElementInDoc(p.allTab, doc);
                  }
                }
                st.clicks += 1;
                st.clickedAt = Date.now();
                stillLoading = true;
                continue;
              }
              st.phase = 'failed';
              loadingFeeds.delete(scopeKey);
              clearCache(colChain, feedKey);
              const msg = zh
                ? '无法切换到 DeBot「全部动态」标签（请点上方「配置账号 ↗」查看）'
                : 'Could not switch to DeBot "All" tab (click Setup ↗)';
              feedEmptyMsg.set(scopeKey, msg);
              syncViewsForScope(feedKey, colChain, [], msg);
              continue;
            }

            st.phase = 'ready';
            feedTries.set(scopeKey, 0);
          }

          scopeRoot = resolveDeBotTabScope(doc, allPairs[0]?.allTab, ctl.allScope);
        }
      }

      const vScroller = doc.querySelector?.('[data-testid="virtuoso-scroller"]');
      if (vScroller && frame?.style) {
        const curH = parseFloat(frame.style.height || '0') || (base === 'twitter' ? 3200 : 5200);
        const needH = Math.min(12000, Math.max(curH, (vScroller.scrollHeight || 0) + 200));
        if (needH > curH) frame.style.height = needH + 'px';
      }

      if ((base === 'fav' || base === 'trending' || base === 'monitor') && colChain !== 'all') {
        if (syncDeBotFrameChainTab(doc, colChain, stKey)) {
          stillLoading = true;
          continue;
        }
      }

      const isSharedTrackScrolling = base === 'track' && [...loadMoreState.entries()].some(
        ([k, s]) => k !== scopeKey && k.endsWith(':track') && s && (s.scrollingFeeder || s.needScroll)
      );
      if (isSharedTrackScrolling) {
        stillLoading = true;
        continue;
      }

      const lmSt = loadMoreState.get(scopeKey);
      if (lmSt?.needScroll && !lmSt.scrollingFeeder) {
        const sc = scrollFeederByStep(doc, lmSt, (getCache(colChain, feedKey) || []).length);
        if (!sc.ok) {
          lmSt.loading = false;
          lmSt.needScroll = false;
          lmSt.ended = true;
          syncFooterForScope(feedKey, colChain);
          continue;
        }
        stillLoading = true;
        continue;
      }

      const readHint = colChain === 'all' ? (normalizeDebotChainKey(activeChain) || 'solana') : colChain;
      const rawItems = base === 'track'
        ? readDeBotTrack(doc, readHint, remarks)
        : base === 'monitor'
          ? readDeBotMonitor(doc, readHint, remarks)
          : feed.read(scopeRoot, readHint);
      const filteredChainItems = base === 'twitter' ? rawItems : filterItemsByDebotChain(rawItems, colChain);
      const isStream = base === 'twitter' || base === 'track';
      const isScrollLoadMore = Boolean(lmSt?.scrollingFeeder);
      const displayCap = isStream
        ? 300
        : ((lmSt?.page > 1 || lmSt?.hasPaged || isScrollLoadMore) ? 240 : (base === 'monitor' ? 48 : 60));
      const items = filteredChainItems.slice(0, displayCap);

      if (items.length) {
        feedTries.set(scopeKey, 0);
        loadingFeeds.delete(scopeKey);
        feedEmptyMsg.delete(scopeKey);
        const prev = getCache(colChain, feedKey) || [];
        let finalItems = items;
        let newKeys = [];
        if (isStream) {
          const mergeOpts = {
            ...(isScrollLoadMore ? { appendOlder: true } : {}),
            ...(isChainDependentFeed(feedKey) ? { chain: colChain } : {})
          };
          const merged = mergeStreamItems(prev, items, cacheCapForFeed(feedKey), mergeOpts);
          finalItems = merged.items;
          newKeys = merged.newKeys;
        } else if (isScrollLoadMore) {
          finalItems = appendUniqueTokenItems(prev, items, 240).items;
        } else if (lmSt?.hasPaged || (lmSt?.page || 1) > 1) {
          finalItems = appendUniqueTokenItems(items, prev, 240).items;
        }

        if (isScrollLoadMore && lmSt) {
          const grewItems = finalItems.length > Math.max(prev.length, lmSt.prevItemCount || 0);
          if (!grewItems) {
            lmSt.readAttempts = (lmSt.readAttempts || 0) + 1;
            const scroller = findFeederScroller(doc);
            const newSh = Number(scroller?.scrollHeight) || 0;
            const ch = Number(scroller?.clientHeight) || 0;
            if (scroller && newSh > (lmSt.prevScrollHeight || 0) + 8 && lmSt.readAttempts < 8) {
              scrollFeederByStep(doc, lmSt, prev.length, scroller);
              stillLoading = true;
              continue;
            }
            if (!lmSt.immediateScroll && lmSt.readAttempts < 6 && Date.now() - (lmSt.scrollStartedAt || 0) < 900) {
              stillLoading = true;
              continue;
            }
            restoreFeederScrollTop(doc, scroller);
            lmSt.loading = false;
            lmSt.scrollingFeeder = false;
            lmSt.readAttempts = 0;
            lmSt.immediateScroll = false;
            const maxScroll = scroller ? Math.max(0, newSh - ch) : 0;
            const atFeederBottom = !scroller
              || maxScroll <= 4
              || (lmSt.feederOffset >= maxScroll - 4 && newSh <= (lmSt.prevScrollHeight || 0) + 8);
            lmSt.noGrowthCount = (lmSt.noGrowthCount || 0) + 1;
            if (atFeederBottom || lmSt.noGrowthCount >= 2) lmSt.ended = true;
            syncFooterForScope(feedKey, colChain);
            continue;
          }
          restoreFeederScrollTop(doc);
          lmSt.noGrowthCount = 0;
          lmSt.readAttempts = 0;
          lmSt.immediateScroll = false;
          if (isStream && finalItems.length >= cacheCapForFeed(feedKey)) lmSt.ended = true;
          lmSt.loading = false;
          lmSt.scrollingFeeder = false;
          lmSt.hasPaged = true;
        }
        saveCache(colChain, feedKey, finalItems);
        syncViewsForScope(feedKey, colChain, finalItems, '', newKeys);
        scheduleTokenMetricsEnrichment(feedKey, finalItems, colChain);
        if (base === 'monitor' && fetchAvailable) {
          scheduleMonitorOwnWalletsEnrichment(feedKey, finalItems, colChain);
        }
        if (isScrollLoadMore) syncFooterForScope(feedKey, colChain);
      } else {
        if (isScrollLoadMore && lmSt) {
          lmSt.readAttempts = (lmSt.readAttempts || 0) + 1;
          const scroller = findFeederScroller(doc);
          const newSh = Number(scroller?.scrollHeight) || 0;
          const ch = Number(scroller?.clientHeight) || 0;
          if (scroller && newSh > (lmSt.prevScrollHeight || 0) + 8 && lmSt.readAttempts < 8) {
            scrollFeederByStep(doc, lmSt, (getCache(colChain, feedKey) || []).length, scroller);
            stillLoading = true;
            continue;
          }
          if (!lmSt.immediateScroll && lmSt.readAttempts < 6 && Date.now() - (lmSt.scrollStartedAt || 0) < 900) {
            stillLoading = true;
            continue;
          }
          restoreFeederScrollTop(doc, scroller);
          lmSt.loading = false;
          lmSt.scrollingFeeder = false;
          lmSt.readAttempts = 0;
          lmSt.immediateScroll = false;
          const maxScroll = scroller ? Math.max(0, newSh - ch) : 0;
          const atFeederBottom = !scroller
            || maxScroll <= 4
            || (lmSt.feederOffset >= maxScroll - 4 && newSh <= (lmSt.prevScrollHeight || 0) + 8);
          lmSt.noGrowthCount = (lmSt.noGrowthCount || 0) + 1;
          if (atFeederBottom || lmSt.noGrowthCount >= 2) lmSt.ended = true;
          syncFooterForScope(feedKey, colChain);
          continue;
        }
        if (base !== 'twitter' && rawItems.length > 0 && colChain !== 'all') {
          const switched = base === 'track' ? false : syncDeBotFrameChainTab(doc, colChain, stKey);
          const n = (feedTries.get(scopeKey) || 0) + 1;
          feedTries.set(scopeKey, n);
          if (switched || n <= 12) { stillLoading = true; continue; }
          loadingFeeds.delete(scopeKey);
          const unitLabel = unitForDebotChain(colChain) || colChain.toUpperCase();
          const chainEmptyMsg = zh
            ? `当前链 (${unitLabel}) 暂无${feed.zh || ''}数据`
            : `No ${feed.en || ''} items on ${unitLabel} yet`;
          feedEmptyMsg.set(scopeKey, chainEmptyMsg);
          if (!getCache(colChain, feedKey)?.length) syncViewsForScope(feedKey, colChain, [], chainEmptyMsg);
          continue;
        }
        const authOrEmpty = hasDeBotAuthOrEmptyState(scopeRoot === doc ? doc : scopeRoot);
        const n = (feedTries.get(scopeKey) || 0) + 1;
        feedTries.set(scopeKey, n);

        if (authOrEmpty.kind === 'login' && n >= 3) {
          loadingFeeds.delete(scopeKey);
          if (base !== 'fav') clearCache(colChain, feedKey);
          const msg = zh ? authOrEmpty.msgZh : authOrEmpty.msgEn;
          feedEmptyMsg.set(scopeKey, msg);
          if (base !== 'fav' || !getCache(colChain, feedKey)?.length) {
            syncViewsForScope(feedKey, colChain, [], msg);
          }
          continue;
        }

        if (feed.fallbackPath && !st.usedFallback && n >= 14) {
          const prevUrl = targetNormalizedUrlForScope(feedKey, colChain);
          st.usedFallback = true;
          feedTries.set(scopeKey, 0);
          try {
            const nextNorm = targetNormalizedUrlForScope(feedKey, colChain);
            if (prevUrl && prevUrl !== nextNorm) {
              framesByUrl.delete(prevUrl);
              frameLastUsedAt.delete(prevUrl);
              framesByUrl.set(nextNorm, frame);
              frameLastUsedAt.set(nextNorm, Date.now());
            }
            frame.dataset.xxdbSbUrl = nextNorm;
            frame.src = nextNorm;
          } catch {}
          stillLoading = true;
          continue;
        }

        const isConfirmedFavDoc = base !== 'fav' || String(doc.location?.pathname || '').toLowerCase().startsWith('/favorite');
        if (authOrEmpty.kind === 'empty' && n >= 5 && isConfirmedFavDoc) {
          loadingFeeds.delete(scopeKey);
          clearCache(colChain, feedKey);
          const msg = base === 'twitter'
            ? (feedKey === 'twitter_mine'
              ? (zh ? '「我的关注」暂无动态（若还没订阅博主，请点上方「配置账号 ↗」添加）' : 'No tweets in "Following/Mine" yet (click Setup ↗ to add accounts)')
              : (feedKey === 'twitter_rec'
                ? (zh ? '「精选动态」暂无内容' : 'No tweets in "Featured" yet')
                : (zh ? authOrEmpty.msgZh : authOrEmpty.msgEn)))
            : (zh ? authOrEmpty.msgZh : authOrEmpty.msgEn);
          feedEmptyMsg.set(scopeKey, msg);
          syncViewsForScope(feedKey, colChain, [], msg);
          continue;
        }

        if (base === 'twitter' && feedKey === 'twitter_mine' && n > 14) {
          loadingFeeds.delete(scopeKey);
          clearCache(colChain, feedKey);
          const msg = zh
            ? '「我的关注」暂无动态（若还没订阅博主，请点上方「配置账号 ↗」添加）'
            : 'No tweets in "Following/Mine" yet (click Setup ↗ to add accounts)';
          feedEmptyMsg.set(scopeKey, msg);
          syncViewsForScope(feedKey, colChain, [], msg);
          continue;
        }

        if (n <= 36) { stillLoading = true; continue; }
        loadingFeeds.delete(scopeKey);
        const emptyFallback = zh ? '当前暂无数据（如需登录请点右上 ↗ 查看）' : 'No items yet (click ↗ if sign-in is needed)';
        feedEmptyMsg.set(scopeKey, emptyFallback);
        if (!getCache(colChain, feedKey)?.length) syncViewsForScope(feedKey, colChain, [], emptyFallback);
      }
      } catch {}
    }

    setTimer(stillLoading ? 300 : 1800);
  }

  function isStripOrFooterRow(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.tagName === 'HEADER') return true;
    if (el.matches?.('header, .MuiAppBar-root, [data-xxdb-topstrip-hidden="true"], [data-xxdb-footer]')) return true;
    if (el.querySelector?.('.favorite-bar-virtual-scroller') && !el.querySelector?.('iframe[id^="tradingview_"], [data-xxdb-sb-dock]')) return true;
    const inlineH = parseFloat(el.style?.height || '');
    if (Number.isFinite(inlineH) && inlineH > 0 && inlineH <= 52) return true;
    if (typeof el.getBoundingClientRect === 'function') {
      try {
        const r = el.getBoundingClientRect();
        if (r && r.height > 0 && r.height <= 52) return true;
      } catch {}
    }
    return false;
  }

  function isFlexRowBox(el, win) {
    if (!el || el.nodeType !== 1) return false;
    const inlineDisp = String(el.style?.display || '');
    const inlineDir = String(el.style?.flexDirection || '');
    if (inlineDisp.includes('flex') && inlineDir !== 'column') return true;
    if (typeof win?.getComputedStyle === 'function') {
      try {
        const cs = win.getComputedStyle(el);
        if (cs && String(cs.display || '').includes('flex') && cs.flexDirection !== 'column') return true;
      } catch {}
    }
    return false;
  }

  function findDockHost() {
    if (typeof document === 'undefined') return null;
    const wrapper = document.querySelector?.('.page-wrapper');
    const win = typeof window !== 'undefined' ? window : null;

    if (wrapper) {
      for (const row of wrapper.children || []) {
        if (isStripOrFooterRow(row)) continue;
        const firstChild = row.firstElementChild;
        if (firstChild && !isStripOrFooterRow(firstChild) && isFlexRowBox(firstChild, win)) {
          return firstChild;
        }
        if (isFlexRowBox(row, win)) {
          return row;
        }
        if (firstChild && !isStripOrFooterRow(firstChild)) {
          for (const grand of firstChild.children || []) {
            if (!isStripOrFooterRow(grand) && isFlexRowBox(grand, win)
              && (grand.querySelector?.('#chart_anchor_container_main, iframe[id^="tradingview_"], table.MuiTable-root, [role="tablist"]') || (grand.children?.length || 0) >= 1)) {
              return grand;
            }
          }
        }
      }
      const nth3 = document.querySelector?.('.page-wrapper > div:nth-child(3) > div:first-child');
      if (nth3 && !isStripOrFooterRow(nth3) && !isStripOrFooterRow(nth3.parentElement)) {
        return nth3;
      }
      for (const row of wrapper.children || []) {
        if (isStripOrFooterRow(row)) continue;
        if (row.firstElementChild && !isStripOrFooterRow(row.firstElementChild)) return row.firstElementChild;
      }
    }
    return null;
  }

  function snapshotViewScrollTops() {
    const saved = new Map();
    for (const [id, v] of colViews) {
      const liveSt = Number(v?.list?.scrollTop) || 0;
      const st = liveSt > 0 ? liveSt : (Number(v?.savedScrollTop) || 0);
      if (st > 0) saved.set(id, st);
    }
    return saved;
  }

  function restoreViewScrollTops(saved) {
    if (!saved || !saved.size) return;
    for (const [id, st] of saved) {
      const v = colViews.get(id);
      if (v?.list && Number(v.list.scrollTop) !== st) {
        v.list.scrollTop = st;
        v.savedScrollTop = st;
      }
    }
  }

  function seedChainCacheFromAll(targetChain, fk) {
    const base = feedBaseKey(fk);
    const normChain = normalizeDebotChainKey(targetChain || '');
    if (!normChain || normChain === 'all') return false;
    if (base !== 'fav') return false;
    if (getCache(normChain, fk)?.length) return false;
    const allItems = getCache('all', fk);
    if (!Array.isArray(allItems) || !allItems.length) return false;
    const seeded = filterItemsByDebotChain(allItems, normChain);
    if (!seeded.length) return false;
    feedEmptyMsg.delete(scopeIdFor(normChain, fk));
    saveCache(normChain, fk, seeded, { immediate: false });
    return true;
  }

  function ensureDock() {
    const host = findDockHost();
    if (!host) return false;
    const w = host.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1200) || 1200;
    if (w > 0 && w < 720) return false;
    for (const n of document.querySelectorAll?.('[data-xxdb-sb-dock]') || []) {
      if (n !== dock) n.remove();
    }
    if (!dock) {
      dock = document.createElement('div');
      dock.setAttribute('data-xxdb-sb-dock', '');
      dock.dataset.xxdbSbDock = '';
    }
    if (dock.parentElement !== host || host.firstElementChild !== dock) {
      const savedScrolls = snapshotViewScrollTops();
      host.insertBefore(dock, host.firstChild);
      restoreViewScrollTops(savedScrolls);
    }
    return true;
  }

  function renderDeBotSidebar(on, lang = 'zh', opts = {}) {
    const isTop = typeof window === 'undefined' || typeof top === 'undefined' || top === window;
    const path = typeof location !== 'undefined' ? String(location.pathname || '') : '';
    if (!isTop || /^\/popout\b/i.test(path)) {
      unmount(true);
      return;
    }

    currentLang = lang === 'en' ? 'en' : 'zh';
    const nextOpts = (opts && typeof opts === 'object') ? opts : {};
    const prevFavNotes = (on && currentOpts?.favNotes && typeof currentOpts.favNotes === 'object') ? currentOpts.favNotes : null;
    currentOpts = Object.hasOwn(nextOpts, 'favOrder')
      ? nextOpts
      : { ...nextOpts, ...(Array.isArray(currentOpts?.favOrder) ? { favOrder: currentOpts.favOrder } : {}) };
    if (prevFavNotes && !Object.hasOwn(nextOpts, 'favNotes')) {
      currentOpts = { ...currentOpts, favNotes: prevFavNotes };
    }

    const domTapDisabled = typeof document !== 'undefined' && (
      document.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true'
      || document.documentElement?.getAttribute?.('data-xxyy-debot-disabled') === 'true'
    );
    if (!on || nextOpts.enabled === false || domTapDisabled) {
      unmount(true);
      return;
    }
    sidebarDisabled = false;

    if (typeof document !== 'undefined' && document.documentElement) {
      if (document.documentElement.getAttribute?.('data-xxyy-debot-sidebar') !== 'xxyy') {
        document.documentElement.setAttribute?.('data-xxyy-debot-sidebar', 'xxyy');
      }
    }

    const chain = normalizeDebotChainKey(detectDebotChain(path, typeof location !== 'undefined' ? location.search : '') || activeChain || 'solana') || 'solana';
    const chainChanged = Boolean(activeChain && chain !== activeChain);
    const cols = getCols();
    if (chainChanged) {
      for (const col of cols) {
        const fk = feedKeyForCol(col);
        if (!isChainDependentFeed(fk)) continue;
        if (cleanColChainFilter(col.chainFilter) !== 'auto') continue;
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
      const fk = feedKeyForCol(col);
      seedChainCacheFromAll(resolveColEffectiveChain(col), fk);
      let view = colViews.get(col.id);
      if (!view) view = createColView(col);
      if (view.aside.parentElement !== dock) {
        const prevSt = Math.max(Number(view.list?.scrollTop) || 0, Number(view.savedScrollTop) || 0);
        dock.append(view.aside);
        if (prevSt > 0 && view.list) {
          view.list.scrollTop = prevSt;
          view.savedScrollTop = prevSt;
        }
      }
      paintColumnView(view, col, cols.length);
    }

    const activeScopes = collectActiveScopes(cols);
    if (!activeScopes.length) {
      destroyFrames();
      return;
    }

    pruneUnusedFeederFrames(collectActiveWantedUrls(cols));

    const fetchAvailable = hasFetchImpl();
    let needsFast = false;
    let shouldImmediatePoll = false;
    for (const sc of activeScopes) {
      const { scopeKey, fk, base, colChain } = sc;
      const isLocal = Boolean(FEEDS[base]?.localOnly);
      const isApiManaged = API_FEED_SET.has(base) && fetchAvailable && !isApiFallbackActive(scopeKey);
      if (isLocal) {
        triggerColFeedLoad(fk, false, colChain);
      } else if (isApiManaged) {
        const apiKey = apiKeyForScope(colChain, fk);
        if (!apiInFlight.has(apiKey) && (!apiLastFetchedAt.has(apiKey) || (!getCache(colChain, fk)?.length && !feedEmptyMsg.has(scopeKey)))) {
          triggerColFeedLoad(fk, false, colChain);
        }
      } else {
        const normUrl = targetNormalizedUrlForScope(fk, colChain);
        if (!framesByUrl.has(normUrl)) {
          triggerColFeedLoad(fk, false, colChain);
          needsFast = true;
        } else if (chainChanged && isChainDependentFeed(fk)) {
          feedTries.set(scopeKey, 0);
          loadingFeeds.add(scopeKey);
          shouldImmediatePoll = true;
        }
      }
    }
    if (shouldImmediatePoll) pollAll();
    if (typeof document !== 'undefined') readCurrentDeBotTokenDomMeta(document);
    ensureMainDocObserver();
    startAgeTimer();
    if (!clock) setTimer(needsFast ? 300 : 1800);
    scheduleDeBotTabPrewarm(cols);
  }

  function scheduleDeBotTabPrewarm(cols) {
    if (isDebotSidebarDisabled() || !hasFetchImpl() || typeof setTimeout !== 'function') return;
    if (!isDomConnected(dock) || (typeof document !== 'undefined' && document.hidden)) return;
    const targetChain = normalizeDebotChainKey(activeChain || 'solana') || 'solana';
    const now = Date.now();
    if (prewarmLastChain === targetChain && now - prewarmLastAt < 25000) return;
    if (prewarmTimer || prewarmStepTimers.size > 0) return;
    const PREWARM_INITIAL_MS = 180;
    const PREWARM_STAGGER_MS = 160;
    const PREWARM_FRESH_TTL_MS = 90000;
    prewarmTimer = setTimeout(() => {
      prewarmTimer = 0;
      if (!isDomConnected(dock) || (typeof document !== 'undefined' && document.hidden)) return;
      const curChain = normalizeDebotChainKey(activeChain || 'solana') || 'solana';
      const nowRun = Date.now();
      prewarmLastAt = nowRun;
      prewarmLastChain = curChain;
      const activeScopeSet = new Set(collectActiveScopes(getCols()).map(sc => sc.scopeKey));
      const candidates = ['fav', 'trending', 'track', 'monitor', 'twitter_all', 'twitter_rec'];
      const toWarm = [];
      for (const fk of candidates) {
        const effChain = isChainDependentFeed(fk) ? curChain : 'all';
        const scopeKey = scopeIdFor(effChain, fk);
        if (activeScopeSet.has(scopeKey) || isApiFallbackActive(scopeKey)) continue;
        const apiKey = apiKeyForScope(effChain, fk);
        const lastAt = apiLastFetchedAt.get(apiKey) || 0;
        if (apiInFlight.has(apiKey) || (lastAt > 0 && nowRun - lastAt < PREWARM_FRESH_TTL_MS)) continue;
        const cachedItems = getCache(effChain, fk);
        const cachedTs = getCacheFreshTs(effChain, fk);
        if (cachedItems?.length && cachedTs > 0 && nowRun - cachedTs < PREWARM_FRESH_TTL_MS) continue;
        toWarm.push({ fk, effChain, scopeKey, apiKey });
      }
      const runCandidate = ({ fk, effChain, scopeKey, apiKey }) => {
        if (!isDomConnected(dock) || (typeof document !== 'undefined' && document.hidden)) return;
        const curActive = new Set(collectActiveScopes(getCols()).map(sc => sc.scopeKey));
        if (curActive.has(scopeKey) || isApiFallbackActive(scopeKey) || apiInFlight.has(apiKey)) return;
        const tsNow = Date.now();
        const latestAt = apiLastFetchedAt.get(apiKey) || 0;
        if (latestAt > 0 && tsNow - latestAt < PREWARM_FRESH_TTL_MS) return;
        const cachedItems = getCache(effChain, fk);
        const cachedTs = getCacheFreshTs(effChain, fk);
        if (cachedItems?.length && cachedTs > 0 && tsNow - cachedTs < PREWARM_FRESH_TTL_MS) return;
        const base = feedBaseKey(fk);
        fetchDeBotFeedViaApi(fk, effChain, { background: true }).then(res => {
          if (!isDomConnected(dock)) return;
          if (!res || !res.ok || !Array.isArray(res.items) || !res.items.length) return;
          const prev = getCache(effChain, fk);
          if (base === 'track' || base === 'twitter') {
            const mergeOpts = base === 'track' && effChain !== 'all' ? { chain: effChain } : {};
            const merged = mergeStreamItems(prev || [], res.items, cacheCapForFeed(fk), mergeOpts);
            saveCache(effChain, fk, merged.items);
          } else {
            saveCache(effChain, fk, res.items);
          }
        }).catch(() => {});
      };
      toWarm.forEach((entry, idx) => {
        if (idx === 0) {
          runCandidate(entry);
          return;
        }
        const stTimer = setTimeout(() => {
          prewarmStepTimers.delete(stTimer);
          runCandidate(entry);
        }, idx * PREWARM_STAGGER_MS);
        if (typeof stTimer?.unref === 'function') stTimer.unref();
        prewarmStepTimers.add(stTimer);
      });
    }, PREWARM_INITIAL_MS);
    if (typeof prewarmTimer?.unref === 'function') prewarmTimer.unref();
  }

  globalThis.xxDebotSidebarSync = renderDeBotSidebar;
  globalThis.renderDeBotSidebar = renderDeBotSidebar;
  globalThis.xxDebotSidebarHelpers = {
    DEBOT_CHAIN_UNITS,
    DEBOT_SUPPORTED_CHAINS,
    DEBOT_CHAIN_LABELS,
    DEBOT_CHAIN_ID_PREFIXES,
    getActiveChain: () => activeChain,
    FEED_ORDER,
    FEEDS,
    CACHE_KEY,
    WARM_CACHE_KEY,
    clampColWidth,
    cleanColBg,
    DEBOT_BG_SWATCHES,
    CHAIN_UNIT_COLORS,
    chainUnitKey,
    resolveItemUnitChain,
    splitNativeUnitAmount,
    syncUnitAmount,
    DEBOT_FONT_MIN,
    DEBOT_FONT_MAX,
    DEBOT_FONT_FIELDS,
    DEBOT_FONT_DEFAULTS,
    FONT_PRESET_A,
    FONT_PRESET_B,
    FONT_PRESETS,
    cleanColFonts,
    resolveColFontPx,
    detectColFontPreset,
    applyColFontPresetLocal,
    fontScaleForWidth,
    buildItemNode,
    updateExistingCard,
    formatCompactPriceUsd,
    resolveTokenLaunchpad,
    pickLaunchpadFromDom,
    detectDebotChain,
    normalizeDebotChainKey,
    resolveColChain,
    resolveColEffectiveChain,
    unitForDebotChain,
    acceptedUnitsForDebotChain,
    expandSubscriptNumber,
    canonicalDebotChain,
    filterItemsByDebotChain,
    resolveTrackActionKey,
    normalizeTrackSide,
    parseTrackNativeAmount,
    filterTrackItems,
    parsePct24hValue,
    formatPct24h,
    parseApiRatioPct,
    formatAgeFromTimestamp,
    parseDeBotTimestampMs,
    resolveItemDisplayAge,
    refreshVisibleAges,
    extractPct24hFromItem,
    getToken24hPct,
    resolveTrackItemPct24h,
    fetchDebotTokenMetrics,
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
    readCurrentDeBotTokenDomMeta,
    handleDebotTapMessage,
    ensureDock,
    triggerDebotSpaNav,
    normalizeFeederUrl,
    frameStateKeyFor,
    targetNormalizedUrlForScope,
    syncDeBotFrameChainTab,
    isChainDependentFeed,
    activateElementInDoc,
    findDeBotXTrackerControl,
    isDeBotXTabActive,
    resolveDeBotTabScope,
    pickWalletAvatarUrl,
    isExcludedChromeEl,
    cleanTextWithoutNoise,
    readDeBotWalletRemarks,
    resolveDeBotWalletRemark,
    isGenericSmartWalletAlias,
    parseWalletRemarksPayload,
    ensureWalletRemarksLoaded,
    parseWalletGroupListPayload,
    ensureWalletGroupsLoaded,
    readLocalTrackGroupIds,
    fetchDeBotTrackWalletCount,
    parseOwnTokenWalletsPayload,
    getCachedOwnTokenWallets,
    enrichMonitorOwnWallets,
    readLocalFavGroupIds,
    apiKeyForScope,
    ensureTwitterSubsLoaded,
    parseTwitterTimelineApiPayload,
    ensureFavGroupsLoaded,
    parseHotTokenApiPayload,
    parseMonitorChannelApiPayload,
    parseTrackTransactionsApiPayload,
    parseFavGroupListPayload,
    parseFavRankApiPayload,
    fetchDeBotFeedViaApi,
    aggregateDeBotMonitorTokens,
    readDeBotMonitor,
    readDeBotTrack,
    readDeBotFav,
    readDeBotTwitter,
    readDeBotTrending,
    readDeBotRecent,
    hasDeBotAuthOrEmptyState,
    getStreamItemKey,
    mergeStreamItems,
    appendUniqueTokenItems,
    findFeederScroller,
    cacheCapForFeed,
    getCache,
    saveCache,
    clearCache,
    getLoadMoreState,
    loadMoreForScope,
    findDockHost,
    ensureFrameForScope,
    unmount,
    pollAll,
    renderDeBotSidebar
  };

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('xxyy:tap-enabled', ev => {
      if (ev?.detail?.enabled === false) {
        currentOpts = { ...(currentOpts || {}), enabled: false };
        unmount(true);
      } else if (ev?.detail?.enabled === true) {
        sidebarDisabled = false;
        if (currentOpts?.enabled === false) currentOpts = { ...currentOpts, enabled: true };
      }
    });
    document.addEventListener('click', e => {
      if (isDebotSidebarDisabled()) return;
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
      if (isDebotSidebarDisabled() || e?.key !== 'Escape') return;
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
      if (isDebotSidebarDisabled() || document.hidden) {
        stopTimer();
      } else if (isDomConnected(dock)) {
        refreshVisibleAges();
        pollAll();
        if (!clock) setTimer(1800);
        else startAgeTimer();
      }
    });
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', ev => {
      if (!ev || ev.key === null || ev.key === 'wallet_remarks_cache') invalidateWalletRemarksMemo();
      if (isDebotSidebarDisabled() || !isDomConnected(dock)) return;
      if (ev.key === 'history_bar') {
        for (const col of getCols()) {
          if (!col.collapsed && col.active === 'recent') triggerColFeedLoad(col, false);
        }
      } else if (ev.key === 'wallet_remarks_cache' || ev.key === null) {
        const remarks = getMergedWalletRemarks(typeof localStorage !== 'undefined' ? localStorage : null);
        applyRemarksToCachedFeeds(remarks);
        pollAll();
      } else if (ev.key === METRICS_CACHE_KEY) {
        try {
          const parsed = JSON.parse(localStorage.getItem(METRICS_CACHE_KEY) || '{}');
          if (parsed && typeof parsed === 'object') {
            for (const [k, v] of Object.entries(parsed)) {
              if (v && typeof v === 'object') metricsMemCache.set(k, v);
            }
          }
        } catch {}
        for (const [ck, cached] of memCache.entries()) {
          if (!ck.endsWith(':track') || !Array.isArray(cached) || !cached.length) continue;
          const cChain = ck.slice(0, ck.length - ':track'.length) || 'all';
          let patched = false;
          for (const it of cached) {
            const p = parseTokenHref(it?.href || '', cChain === 'all' ? '' : cChain);
            const ic = normalizeDebotChainKey(it?.chain || p.chain || (cChain === 'all' ? '' : cChain)) || cChain;
            const cm = (it?.address || p.addr) ? getCachedTokenMetrics(ic, it?.address || p.addr) : null;
            if (cm && apply24hMetricToTrackItem(it, cm)) patched = true;
          }
          if (patched) {
            saveCache(cChain, 'track', cached, { immediate: false });
            syncViewsForScope('track', cChain, cached);
          }
        }
      }
    });
    window.addEventListener('xxdb:tok-metrics-updated', () => {
      if (isDebotSidebarDisabled() || !isDomConnected(dock) || (typeof document !== 'undefined' && document.hidden)) return;
      try {
        const parsed = JSON.parse(localStorage.getItem(METRICS_CACHE_KEY) || '{}');
        if (parsed && typeof parsed === 'object') {
          for (const [k, v] of Object.entries(parsed)) {
            if (v && typeof v === 'object') metricsMemCache.set(k, v);
          }
        }
      } catch {}
      for (const [ck, cached] of memCache.entries()) {
        if (!ck.endsWith(':track') || !Array.isArray(cached) || !cached.length) continue;
        const cChain = ck.slice(0, ck.length - ':track'.length) || 'all';
        let patched = false;
        for (const it of cached) {
          const p = parseTokenHref(it?.href || '', cChain === 'all' ? '' : cChain);
          const ic = normalizeDebotChainKey(it?.chain || p.chain || (cChain === 'all' ? '' : cChain)) || cChain;
          const cm = (it?.address || p.addr) ? getCachedTokenMetrics(ic, it?.address || p.addr) : null;
          if (cm && apply24hMetricToTrackItem(it, cm)) patched = true;
        }
        if (patched) {
          saveCache(cChain, 'track', cached, { immediate: false });
          syncViewsForScope('track', cChain, cached);
        }
      }
    });
    window.addEventListener('message', handleDebotTapMessage);
    window.addEventListener('pagehide', unmount);
  }
})();
