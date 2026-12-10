/* Multi-column customizable Liquid Glass sidebar for Ave.ai (https://ave.ai).
   Supports Monitor (signals + wallet aggregation), Track (buy/sell + native chain-unit filters),
   Favorites, X/Social, Trending, and Recent (extension-local history + token-history bar). */
(() => {
  const compact = s => (s || '').replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, '').replace(/\s+/g, ' ').trim();
  const leafTxt = n => compact(n && (n.textContent || n.innerText));
  const txt = n => compact(n && (n.innerText || n.textContent));

  const AVE_CHAIN_UNITS = {
    solana: 'SOL',
    sol: 'SOL',
    bsc: 'BNB',
    bnb: 'BNB',
    eth: 'ETH',
    ethereum: 'ETH',
    base: 'ETH',
    tron: 'TRX',
    trx: 'TRX',
    ton: 'TON',
    arbitrum: 'ETH',
    arb: 'ETH',
    polygon: 'POL',
    matic: 'POL',
    avalanche: 'AVAX',
    avax: 'AVAX',
    optimism: 'ETH',
    op: 'ETH',
    sui: 'SUI',
    xlayer: 'OKB',
    okb: 'OKB',
    sonic: 'S',
    berachain: 'BERA',
    bera: 'BERA',
    monad: 'MON',
    linea: 'ETH',
    scroll: 'ETH',
    zksync: 'ETH',
    blast: 'ETH',
    mantle: 'MNT',
    mnt: 'MNT',
    fantom: 'FTM',
    ftm: 'FTM',
    cronos: 'CRO',
    cro: 'CRO',
    opbnb: 'BNB',
    abstract: 'ETH',
    abs: 'ETH',
    hyperliquid: 'HYPE',
    hyperevm: 'HYPE',
    aptos: 'APT',
    apt: 'APT',
    near: 'NEAR',
    sei: 'SEI',
    core: 'CORE',
    pulsechain: 'PLS',
    pls: 'PLS',
    kava: 'KAVA',
    celo: 'CELO',
    gnosis: 'xDAI',
    moonbeam: 'GLMR',
    metis: 'METIS',
    mode: 'ETH',
    taiko: 'ETH',
    bob: 'ETH',
    story: 'IP',
    worldchain: 'ETH',
    unichain: 'ETH',
    ink: 'ETH',
    soneium: 'ETH',
    merlin: 'BTC',
    boba: 'ETH',
    zeta: 'ZETA',
    heco: 'HT',
    okc: 'OKT',
    dogechain: 'DOGE',
    klaytn: 'KLAY',
    kaia: 'KAIA',
    aurora: 'ETH',
    harmony: 'ONE',
    starknet: 'STRK',
    osmosis: 'OSMO',
    injective: 'INJ',
    ronin: 'RON',
    elysium: 'HYPE',
    robinhood: 'ETH',
    plasma: 'XPL',
    arc: 'USDC',
    stable: 'USDT',
    tempo: 'USDC',
    megaeth: 'ETH'
  };

  const AVE_SUPPORTED_CHAINS = [
    'solana', 'bsc', 'eth', 'base', 'tron', 'ton', 'arbitrum', 'polygon',
    'avalanche', 'optimism', 'sui', 'xlayer', 'sonic', 'berachain', 'monad',
    'linea', 'scroll', 'zksync', 'blast', 'mantle', 'fantom', 'cronos',
    'opbnb', 'abstract', 'hyperliquid', 'elysium', 'robinhood', 'plasma',
    'arc', 'stable', 'tempo', 'megaeth', 'aptos', 'near', 'sei', 'core',
    'pulsechain', 'kava', 'celo', 'gnosis', 'moonbeam', 'metis', 'mode',
    'taiko', 'bob', 'story', 'worldchain', 'unichain', 'ink', 'soneium'
  ];

  const AVE_CHAIN_ID_MAP = {
    1: 'eth',
    10: 'optimism',
    25: 'cronos',
    56: 'bsc',
    100: 'gnosis',
    130: 'unichain',
    137: 'polygon',
    143: 'monad',
    146: 'sonic',
    196: 'xlayer',
    204: 'opbnb',
    250: 'fantom',
    324: 'zksync',
    369: 'pulsechain',
    480: 'worldchain',
    988: 'stable',
    999: 'hyperliquid',
    1088: 'metis',
    1116: 'core',
    1284: 'moonbeam',
    1329: 'sei',
    1514: 'story',
    1868: 'soneium',
    2222: 'kava',
    2741: 'abstract',
    4217: 'tempo',
    4326: 'megaeth',
    4663: 'robinhood',
    5000: 'mantle',
    5042: 'arc',
    8453: 'base',
    9745: 'plasma',
    34443: 'mode',
    42161: 'arbitrum',
    42220: 'celo',
    43114: 'avalanche',
    57073: 'ink',
    59144: 'linea',
    60808: 'bob',
    80094: 'berachain',
    81457: 'blast',
    99901: 'elysium',
    167000: 'taiko',
    534352: 'scroll'
  };

  const AVE_CHAIN_LABELS = {
    auto: { zh: '随页', en: 'Auto', badge: 'Auto' },
    all: { zh: '全链', en: 'All', badge: 'All' },
    solana: { zh: 'SOL', en: 'SOL', badge: 'SOL' },
    bsc: { zh: 'BSC', en: 'BSC', badge: 'BSC' },
    eth: { zh: 'ETH', en: 'ETH', badge: 'ETH' },
    base: { zh: 'Base', en: 'Base', badge: 'Base' },
    tron: { zh: 'Tron', en: 'Tron', badge: 'TRX' },
    ton: { zh: 'TON', en: 'TON', badge: 'TON' },
    arbitrum: { zh: 'Arbitrum', en: 'Arbitrum', badge: 'ARB' },
    polygon: { zh: 'Polygon', en: 'Polygon', badge: 'POL' },
    avalanche: { zh: 'Avalanche', en: 'Avalanche', badge: 'AVAX' },
    optimism: { zh: 'Optimism', en: 'Optimism', badge: 'OP' },
    sui: { zh: 'Sui', en: 'Sui', badge: 'SUI' },
    xlayer: { zh: 'XLayer', en: 'XLayer', badge: 'XLayer' },
    sonic: { zh: 'Sonic', en: 'Sonic', badge: 'Sonic' },
    berachain: { zh: 'Berachain', en: 'Berachain', badge: 'BERA' },
    monad: { zh: 'Monad', en: 'Monad', badge: 'Monad' },
    linea: { zh: 'Linea', en: 'Linea', badge: 'Linea' },
    scroll: { zh: 'Scroll', en: 'Scroll', badge: 'Scroll' },
    zksync: { zh: 'zkSync', en: 'zkSync', badge: 'zkSync' },
    blast: { zh: 'Blast', en: 'Blast', badge: 'Blast' },
    mantle: { zh: 'Mantle', en: 'Mantle', badge: 'MNT' },
    fantom: { zh: 'Fantom', en: 'Fantom', badge: 'FTM' },
    cronos: { zh: 'Cronos', en: 'Cronos', badge: 'CRO' },
    opbnb: { zh: 'opBNB', en: 'opBNB', badge: 'opBNB' },
    abstract: { zh: 'Abstract', en: 'Abstract', badge: 'ABS' },
    hyperliquid: { zh: 'HyperEVM', en: 'HyperEVM', badge: 'HYPE' },
    aptos: { zh: 'Aptos', en: 'Aptos', badge: 'APT' },
    near: { zh: 'NEAR', en: 'NEAR', badge: 'NEAR' },
    sei: { zh: 'Sei', en: 'Sei', badge: 'SEI' },
    core: { zh: 'Core', en: 'Core', badge: 'CORE' },
    pulsechain: { zh: 'PulseChain', en: 'PulseChain', badge: 'PLS' },
    kava: { zh: 'Kava', en: 'Kava', badge: 'KAVA' },
    celo: { zh: 'Celo', en: 'Celo', badge: 'CELO' },
    gnosis: { zh: 'Gnosis', en: 'Gnosis', badge: 'GNO' },
    moonbeam: { zh: 'Moonbeam', en: 'Moonbeam', badge: 'GLMR' },
    metis: { zh: 'Metis', en: 'Metis', badge: 'METIS' },
    mode: { zh: 'Mode', en: 'Mode', badge: 'Mode' },
    taiko: { zh: 'Taiko', en: 'Taiko', badge: 'Taiko' },
    bob: { zh: 'BOB', en: 'BOB', badge: 'BOB' },
    story: { zh: 'Story', en: 'Story', badge: 'IP' },
    worldchain: { zh: 'World', en: 'World', badge: 'World' },
    unichain: { zh: 'Unichain', en: 'Unichain', badge: 'UNI' },
    ink: { zh: 'Ink', en: 'Ink', badge: 'Ink' },
    soneium: { zh: 'Soneium', en: 'Soneium', badge: 'Soneium' },
    elysium: { zh: 'Elysium', en: 'Elysium', badge: 'ELY' },
    robinhood: { zh: 'Robinhood', en: 'Robinhood', badge: 'RHC' },
    plasma: { zh: 'Plasma', en: 'Plasma', badge: 'XPL' },
    arc: { zh: 'Arc', en: 'Arc', badge: 'ARC' },
    stable: { zh: 'Stable', en: 'Stable', badge: 'STB' },
    tempo: { zh: 'Tempo', en: 'Tempo', badge: 'TMP' },
    megaeth: { zh: 'MegaETH', en: 'MegaETH', badge: 'METH' }
  };

  function normalizeAveChainKey(raw = '') {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return AVE_CHAIN_ID_MAP[raw] || '';
    }
    const s = String(raw ?? '').trim().toLowerCase();
    if (!s) return '';
    if (/^\d+$/.test(s)) {
      const mapped = AVE_CHAIN_ID_MAP[Number(s)];
      if (mapped) return mapped;
    }
    if (s === 'auto' || s === 'follow' || s === 'page') return 'auto';
    if (s === 'all') return 'all';
    if (s === 'sol' || s === 'solana') return 'solana';
    if (s === 'bnb' || s === 'bsc' || s === 'binance') return 'bsc';
    if (s === 'ethereum' || s === 'eth' || s === 'erc20') return 'eth';
    if (s === 'arb' || s === 'arbitrum' || s === 'arbitrum_one') return 'arbitrum';
    if (s === 'op' || s === 'optimism') return 'optimism';
    if (s === 'matic' || s === 'pol' || s === 'polygon') return 'polygon';
    if (s === 'avax' || s === 'avalanche') return 'avalanche';
    if (s === 'trx' || s === 'tron') return 'tron';
    if (s === 'bera' || s === 'berachain') return 'berachain';
    if (s === 'ftm' || s === 'fantom') return 'fantom';
    if (s === 'cro' || s === 'cronos') return 'cronos';
    if (s === 'mnt' || s === 'mantle') return 'mantle';
    if (s === 'okb' || s === 'xlayer' || s === 'x-layer') return 'xlayer';
    if (s === 'hyperevm' || s === 'hyperliquid' || s === 'hype') return 'hyperliquid';
    if (s === 'pls' || s === 'pulse' || s === 'pulsechain') return 'pulsechain';
    if (s === 'abs' || s === 'abstract') return 'abstract';
    if (s === 'uni' || s === 'unichain') return 'unichain';
    if (s === 'apt' || s === 'aptos') return 'aptos';
    if (s === 'ely' || s === 'elysium') return 'elysium';
    if (s === 'rh' || s === 'rhc' || s === 'robinhood') return 'robinhood';
    if (s === 'xpl' || s === 'plasma') return 'plasma';
    if (s === 'arc') return 'arc';
    if (s === 'stable') return 'stable';
    if (s === 'tempo') return 'tempo';
    if (s === 'megaeth') return 'megaeth';
    return s;
  }

  function canonicalAveChain(raw = '') {
    const n = normalizeAveChainKey(raw);
    if (n === 'eth') return 'ethereum';
    return n;
  }

  function clampColWidth(w, fallback = 288) {
    if (w === undefined || w === null || w === '' || typeof w === 'boolean') return fallback;
    const n = Math.round(Number(w));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(200, Math.min(620, n));
  }

  function parseAveTokenHref(href = '', fallbackChain = '') {
    const raw = String(href || '').trim();
    if (!raw) return { address: '', chain: '', key: '', href: '' };
    const base = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://ave.ai';
    let u;
    try {
      u = new URL(raw, base);
    } catch {
      return { address: '', chain: '', key: '', href: '' };
    }
    const p = u.pathname || '';
    const mTokenDash = p.match(/^\/token\/([^/?#]+)/i);
    if (mTokenDash) {
      const slug = decodeURIComponent(mTokenDash[1]);
      const lastDash = slug.lastIndexOf('-');
      if (lastDash > 0 && lastDash < slug.length - 1) {
        const addr = slug.slice(0, lastDash).trim();
        const chRaw = slug.slice(lastDash + 1).trim();
        const ch = normalizeAveChainKey(chRaw) || normalizeAveChainKey(fallbackChain) || 'solana';
        const canonAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
        return {
          address: addr,
          chain: ch,
          key: ch + ':' + canonAddr,
          href: `/token/${encodeURIComponent(addr)}-${encodeURIComponent(ch)}`
        };
      }
      const mSlash = p.match(/^\/token\/([a-z0-9_-]{2,20})\/([^/?#]+)/i);
      if (mSlash) {
        const ch = normalizeAveChainKey(mSlash[1]) || 'solana';
        const addr = decodeURIComponent(mSlash[2]).trim();
        const canonAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
        return {
          address: addr,
          chain: ch,
          key: ch + ':' + canonAddr,
          href: `/token/${encodeURIComponent(addr)}-${encodeURIComponent(ch)}`
        };
      }
      const addrOnly = slug.trim();
      const ch = normalizeAveChainKey(fallbackChain) || 'solana';
      const canonAddr = /^0x/i.test(addrOnly) ? addrOnly.toLowerCase() : addrOnly;
      return {
        address: addrOnly,
        chain: ch,
        key: ch + ':' + canonAddr,
        href: `/token/${encodeURIComponent(addrOnly)}-${encodeURIComponent(ch)}`
      };
    }
    return { address: '', chain: '', key: '', href: '' };
  }

  function buildAveTokenHref(chain, addr) {
    const ch = normalizeAveChainKey(chain) || 'solana';
    const cleanAddr = String(addr || '').trim();
    if (!cleanAddr) return '';
    return `/token/${encodeURIComponent(cleanAddr)}-${encodeURIComponent(ch)}`;
  }

  function detectAveChain(pathname = '', search = '') {
    const p = String(pathname || '');
    const mDash = p.match(/^\/token\/[^/?#]+-([a-z0-9_]{2,20})(?:[/?#]|$)/i);
    if (mDash) {
      const norm = normalizeAveChainKey(mDash[1]);
      if (norm && norm !== 'auto' && norm !== 'all') return norm;
    }
    const mSlash = p.match(/^\/token\/([a-z0-9_-]{2,20})\/[^/?#]+/i);
    if (mSlash) {
      const norm = normalizeAveChainKey(mSlash[1]);
      if (norm && norm !== 'auto' && norm !== 'all') return norm;
    }
    try {
      const sp = new URLSearchParams(String(search || ''));
      const qChain = sp.get('chain') || sp.get('network');
      if (qChain && /^[a-z0-9_-]{2,20}$/i.test(qChain)) {
        const norm = normalizeAveChainKey(qChain);
        if (norm && norm !== 'auto' && norm !== 'all') return norm;
      }
    } catch {}
    const seg = p.split('/').find(v => v && Object.hasOwn(AVE_CHAIN_UNITS, v.toLowerCase()));
    return seg ? (normalizeAveChainKey(seg) || seg.toLowerCase()) : '';
  }

  function unitForAveChain(chainOrPath = '', search = '') {
    const raw = String(chainOrPath || '').trim();
    if (!raw) return '';
    const isPath = raw.startsWith('/') || raw.includes('?') || Boolean(search) || /^https?:\/\//i.test(raw) || /\/token\//i.test(raw);
    const chain = isPath ? detectAveChain(raw, search) : normalizeAveChainKey(raw);
    if (!chain || chain === 'auto' || chain === 'all') return '';
    return AVE_CHAIN_UNITS[chain] || chain.toUpperCase();
  }

  function acceptedUnitsForAveChain(chainOrPath = '', search = '') {
    const u = unitForAveChain(chainOrPath, search);
    if (!u) return null;
    if (u === 'SOL') return new Set(['SOL', 'WSOL']);
    if (u === 'BNB') return new Set(['BNB', 'WBNB']);
    if (u === 'ETH') return new Set(['ETH', 'WETH']);
    if (u === 'OKB') return new Set(['OKB', 'WOKB']);
    if (u === 'MON') return new Set(['MON', 'WMON']);
    if (u === 'AVAX') return new Set(['AVAX', 'WAVAX']);
    if (u === 'POL') return new Set(['POL', 'MATIC', 'WMATIC']);
    if (u === 'TRX') return new Set(['TRX', 'WTRX']);
    return new Set([u]);
  }

  function sanitizeHttpUrl(raw, baseOrigin = 'https://ave.ai') {
    if (typeof raw !== 'string') return '';
    let s = raw.trim();
    if (!s || /^(?:null|undefined|none|nil|nan|false|\[object\s+object\])$/i.test(s)) return '';
    if (s.startsWith('//')) s = 'https:' + s;
    try {
      const u = new URL(s, baseOrigin);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      return u.href;
    } catch {
      return '';
    }
  }

  function unwrapImgUrl(raw, baseOrigin = 'https://ave.ai') {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^\/?ipfs\//i.test(trimmed)) {
      const cleanIpfs = sanitizeHttpUrl('https://www.iconaves.com/' + trimmed.replace(/^\/+/, ''), 'https://www.iconaves.com');
      return cleanIpfs ? { src: cleanIpfs } : null;
    }
    const clean = sanitizeHttpUrl(trimmed, baseOrigin);
    return clean ? { src: clean } : null;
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
    const mPath = clean.match(/\/(?:address|wallet|follow)\/(?:[a-z0-9_-]+\/)?([^/?#-]+)/i);
    if (mPath && mPath[1] && mPath[1] !== 'addr') return mPath[1];
    const mEvm = clean.match(/\b(0x[0-9a-f]{40})\b/i);
    if (mEvm) return mEvm[1];
    const mSol = clean.match(/\b([1-9A-HJ-NP-Za-km-z]{32,44})\b/);
    if (mSol) return mSol[1];
    return '';
  }

  function resolveTrackActionKey(itemOrSide) {
    if (itemOrSide === null || itemOrSide === undefined || itemOrSide === '') return '';
    if (typeof itemOrSide === 'object') {
      const st = compact(itemOrSide.sideText || itemOrSide.action || '');
      const fromText = resolveTrackActionKey(st);
      if (fromText) return fromText;
      const d = String(itemOrSide.side || itemOrSide.dir || '').trim().toLowerCase();
      if (d === 'buy' || d === 'sell' || d === 'transfer_in' || d === 'transfer_out' || d === 'transfer') return d;
      return resolveAveRecordAction(itemOrSide).actKey;
    }
    const rawStr = compact(String(itemOrSide));
    if (!rawStr) return '';
    const norm = rawStr
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (/(?:卖出|卖单|减仓|清仓|销毁|\bsell\b|\bsold\b|\breduce\b|\bclose\b|\bclear\s+position\b|\bburn\b|\bremove\s+liq(?:uidity)?\b)/i.test(norm) || /^卖$/i.test(norm)) return 'sell';
    if (/(?:转入|接收|收款|\btransfer\s+in\b|\breceived?\b|\bdeposit\b)/i.test(norm)) return 'transfer_in';
    if (/(?:转出|发送|\btransfer\s+out\b|\bsend\b|\bsent\b|\bwithdraw\b)/i.test(norm)) return 'transfer_out';
    if (/(?:转账|\btransfer\b)/i.test(norm)) return 'transfer';
    if (/(?:买入|买单|建仓|加仓|\bbuy\b|\bbought\b|\b(?:create|open|add)\s+position\b)/i.test(norm) || /^买$/i.test(norm)) return 'buy';
    return '';
  }

  function resolveAveRecordAction(raw) {
    if (!raw || typeof raw !== 'object') return { actKey: '', sideText: '' };
    const textFields = [
      raw.side,
      raw.direction,
      raw.dir,
      raw.action,
      raw.action_type,
      raw.trade_type,
      raw.op,
      raw.type,
      typeof raw.tx_type === 'string' && !/^\d+$/.test(raw.tx_type.trim()) ? raw.tx_type : '',
      raw.sideText
    ];
    for (const f of textFields) {
      if (typeof f === 'string' && f.trim()) {
        const k = resolveTrackActionKey(f);
        if (k) return { actKey: k, sideText: '' };
      }
    }
    const posRaw = raw.position_type ?? raw.positionType;
    if (posRaw !== undefined && posRaw !== null && posRaw !== '' && typeof posRaw !== 'boolean') {
      const posNum = Number(posRaw);
      if (Number.isFinite(posNum)) {
        if (posNum === 0) return { actKey: 'buy', sideText: '建仓' };
        if (posNum === 1) return { actKey: 'buy', sideText: '加仓' };
        if (posNum === 2) return { actKey: 'sell', sideText: '减仓' };
        if (posNum === 3) return { actKey: 'sell', sideText: '清仓' };
      } else {
        const k = resolveTrackActionKey(String(posRaw));
        if (k) return { actKey: k, sideText: '' };
      }
    }
    const txRaw = raw.tx_type ?? raw.txType;
    if (txRaw !== undefined && txRaw !== null && txRaw !== '' && typeof txRaw !== 'boolean') {
      const txNum = Number(txRaw);
      if (Number.isFinite(txNum)) {
        if (txNum === 0) return { actKey: 'buy', sideText: '买入' };
        if (txNum === 1) return { actKey: 'sell', sideText: '卖出' };
        if (txNum === 2) return { actKey: 'transfer', sideText: '转账' };
      } else {
        const k = resolveTrackActionKey(String(txRaw));
        if (k) return { actKey: k, sideText: '' };
      }
    }
    const isBuy = raw.is_buy ?? raw.isBuy;
    if (typeof isBuy === 'boolean') return { actKey: isBuy ? 'buy' : 'sell', sideText: '' };
    if (typeof isBuy === 'number' && (isBuy === 0 || isBuy === 1)) {
      return { actKey: isBuy === 1 ? 'buy' : 'sell', sideText: '' };
    }
    if (typeof isBuy === 'string') {
      const b = isBuy.trim().toLowerCase();
      if (b === 'true' || b === '1') return { actKey: 'buy', sideText: '' };
      if (b === 'false' || b === '0') return { actKey: 'sell', sideText: '' };
    }
    return { actKey: '', sideText: '' };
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
    const allowed = expectedUnit ? (acceptedUnitsForAveChain(expectedUnit) || new Set([String(expectedUnit).toUpperCase()])) : null;
    const re = /([+-]?\d[\d,]*(?:\.\d+)?)\s*([KMB])?\s*(WSOL|SOL|WBNB|BNB|WETH|ETH|WOKB|OKB|WMON|MON|WAVAX|AVAX|WMATIC|POL|MATIC|WTRX|TRX|SUI|TON|BERA|MNT|FTM|CRO|HYPE|APT|NEAR|SEI|CORE|PLS|XPL|KAVA|CELO|XDAI|GLMR|METIS|ZETA|KAIA|KLAY|ONE|STRK|OSMO|INJ|RON|USDC|USDT)\b/gi;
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
          const allowed = expectedUnit ? (acceptedUnitsForAveChain(expectedUnit) || new Set([String(expectedUnit).toUpperCase()])) : null;
          if (!allowed || !itemUnit || allowed.has(itemUnit)) amt = item.nativeAmount;
        }
        if (amt === null || !Number.isFinite(amt) || amt < minNum) return false;
      }
      return true;
    });
  }

  function pickFirstPct(...vals) {
    for (let i = 0; i < vals.length; i++) {
      const parsed = parsePctValue(vals[i]);
      if (parsed !== null) return parsed;
    }
    return null;
  }

  function parsePctValue(raw) {
    if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') return null;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const s = String(raw).trim().replace(/,/g, '').replace(/%$/, '');
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  function formatPctValue(num) {
    if (num === null || num === undefined || num === '' || typeof num === 'boolean') return '';
    if (typeof num === 'string' && !num.trim()) return '';
    const v = Number(num);
    if (!Number.isFinite(v)) return '';
    const abs = Math.abs(v);
    const fixed = abs >= 100 ? v.toFixed(0) : abs >= 10 ? v.toFixed(1) : v.toFixed(2);
    const clean = fixed.replace(/\.0+$/, '').replace(/(\.\d)0$/, '$1');
    if (clean === '-0' || clean === '0') return '0%';
    return (v > 0 && !clean.startsWith('+')) ? ('+' + clean + '%') : (clean + '%');
  }

  const SUBSCRIPT_DIGITS = '₀₁₂₃₄₅₆₇₈₉';

  function toSubscriptDigits(num) {
    return String(num).replace(/\d/g, d => SUBSCRIPT_DIGITS[Number(d)] || d);
  }

  function parseUsdPriceNumber(raw) {
    if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') return NaN;
    if (typeof raw === 'number') return (Number.isFinite(raw) && raw > 0) ? raw : NaN;
    const expanded = expandSubscriptNumber(String(raw)).replace(/[$,\s]/g, '');
    if (!expanded) return NaN;
    const n = Number(expanded);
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

  function formatCompactUsd(num) {
    const n = Number(num);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    if (n >= 1) return '$' + n.toFixed(2).replace(/\.00$/, '');
    return '$' + n.toPrecision(3);
  }

  function parseAveTimestampMs(val, nowMs = Date.now()) {
    if (val === undefined || val === null || val === '') return 0;
    const normNum = n => {
      if (!Number.isFinite(n) || n <= 0) return 0;
      if (n >= 1e18) return Math.floor(n / 1e6);
      if (n >= 1e15) return Math.floor(n / 1e3);
      return n < 1e12 ? Math.round(n * 1000) : Math.round(n);
    };
    if (typeof val === 'number') return normNum(val);
    const s = String(val).trim();
    if (!s) return 0;
    if (/^\d{10,19}(?:\.\d+)?$/.test(s)) {
      return normNum(Number(s));
    }
    const parsed = Date.parse(s);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
    const mRel = s.match(/^(\d+)\s*(s|m|h|d|秒|分|小时|天)/i);
    if (mRel) {
      const qty = Number(mRel[1]);
      const u = mRel[2].toLowerCase();
      const sec = u === 's' || u === '秒' ? 1
        : u === 'm' || u === '分' ? 60
        : u === 'h' || u === '小时' ? 3600 : 86400;
      return Math.max(0, nowMs - qty * sec * 1000);
    }
    return 0;
  }

  function formatAgeFromTimestamp(ts, nowMs = Date.now()) {
    const ms = parseAveTimestampMs(ts, nowMs);
    if (!ms) return '';
    const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
    if (diffSec < 60) return diffSec + 's';
    if (diffSec < 3600) return Math.floor(diffSec / 60) + 'm';
    if (diffSec < 86400) return Math.floor(diffSec / 3600) + 'h';
    return Math.floor(diffSec / 86400) + 'd';
  }

  function resolveItemDisplayAge(item, nowMs = Date.now()) {
    if (!item || typeof item !== 'object') return '';
    if (item.ts) {
      const live = formatAgeFromTimestamp(item.ts, nowMs);
      if (live) return live;
    }
    return item.age || item.ago || '';
  }

  const TOKEN_SORT_PERIODS = ['5m', '1h', '24h'];
  const TOKEN_SORT_DIRS = ['none', 'desc', 'asc'];

  function normalizeTokSortSpec(raw) {
    const period = TOKEN_SORT_PERIODS.includes(raw?.period) ? raw.period : '24h';
    const dir = TOKEN_SORT_DIRS.includes(raw?.dir) ? raw.dir : 'none';
    return { period, dir };
  }

  function resolveTokenDisplayPct(item, period = '24h') {
    const p = TOKEN_SORT_PERIODS.includes(period) ? period : '24h';
    const empty = { text: '', pct: '', value: '', num: NaN, down: false, pctDown: false, missing: true, period: p, toString() { return ''; } };
    if (!item || typeof item !== 'object') return empty;
    const hasExplicitMap = Boolean(
      (item.pcts && typeof item.pcts === 'object' && Object.keys(item.pcts).length > 0)
      || item.pct5m !== undefined || item.pct1h !== undefined || item.pct24h !== undefined
      || item.pct5mNum !== undefined || item.pct1hNum !== undefined || item.pct24hNum !== undefined
    );
    let num = null;
    if (p === '5m') num = pickFirstPct(item.pct5m, item.pcts?.['5m'], item.pct5mNum, item.price_change_5m, item.change5m);
    else if (p === '1h') num = pickFirstPct(item.pct1h, item.pcts?.['1h'], item.pct1hNum, item.price_change_1h, item.change1h);
    else num = pickFirstPct(item.pct24h, item.pcts?.['24h'], item.pct24hNum, item.price_change_24h, item.change24h);

    if (num === null && !hasExplicitMap && p === '24h') {
      if (typeof item.pct === 'string' && item.pct.trim()) num = parsePctValue(item.pct);
      else if (typeof item.value === 'string' && item.value.trim().endsWith('%')) num = parsePctValue(item.value);
    }
    if (num === null || !Number.isFinite(num)) return empty;
    const text = formatPctValue(num);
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

  function cleanFavOrderList(raw) {
    if (typeof globalThis.xxAvePrefs?.cleanFavOrder === 'function') {
      return globalThis.xxAvePrefs.cleanFavOrder(raw);
    }
    if (!Array.isArray(raw)) return [];
    const out = [];
    const seen = new Set();
    for (const entry of raw) {
      if (typeof entry !== 'string') continue;
      const trimmed = entry.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      out.push(trimmed);
      if (out.length >= 500) break;
    }
    return out;
  }

  function normalizeFavOrderKey(rawKey) {
    if (typeof rawKey !== 'string') return '';
    const trimmed = rawKey.trim();
    if (!trimmed) return '';
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) return /^0x/i.test(trimmed) ? trimmed.toLowerCase() : trimmed;
    const rawChain = trimmed.slice(0, colonIdx);
    const rawAddr = trimmed.slice(colonIdx + 1).trim();
    const chain = normalizeAveChainKey(rawChain) || rawChain.toLowerCase();
    const addr = /^0x/i.test(rawAddr) ? rawAddr.toLowerCase() : rawAddr;
    return addr ? `${chain}:${addr}` : '';
  }

  function getFavOrderKey(item, fallbackChain = activeChain) {
    if (!item || typeof item !== 'object') return '';
    const parsed = parseAveTokenHref(item.href || '', fallbackChain || activeChain || 'solana');
    const chain = normalizeAveChainKey(item.chain || '')
      || parsed.chain
      || normalizeAveChainKey(fallbackChain || activeChain || 'solana')
      || 'solana';
    const rawAddr = String(item.address || parsed.address || '').trim();
    const addr = /^0x/i.test(rawAddr)
      ? rawAddr.toLowerCase()
      : (rawAddr || String(item.href || item.symbol || item.title || '').trim());
    return addr ? `${chain}:${addr}` : '';
  }

  function applyFavManualOrder(items, favOrder, fallbackChain = activeChain) {
    const list = Array.isArray(items) ? items.slice() : [];
    const order = cleanFavOrderList(favOrder);
    if (list.length <= 1 || !order.length) return list;
    const rankMap = new Map();
    for (let i = 0; i < order.length; i++) {
      const k = normalizeFavOrderKey(order[i]);
      if (k && !rankMap.has(k)) rankMap.set(k, i);
    }
    const matchedIndices = [];
    const matchedEntries = [];
    for (let i = 0; i < list.length; i++) {
      const k = getFavOrderKey(list[i], fallbackChain);
      if (k && rankMap.has(k)) {
        matchedIndices.push(i);
        matchedEntries.push({ item: list[i], rank: rankMap.get(k), idx: i });
      }
    }
    if (matchedEntries.length <= 1) return list;
    matchedEntries.sort((a, b) => (a.rank - b.rank) || (a.idx - b.idx));
    for (let j = 0; j < matchedIndices.length; j++) {
      list[matchedIndices[j]] = matchedEntries[j].item;
    }
    return list;
  }

  function mergeFavOrderAfterDrag(prevFavOrder, preDragDisplayItems, postDragDisplayItems, fallbackChain = activeChain) {
    const postKeys = [];
    const postSeen = new Set();
    for (const it of (Array.isArray(postDragDisplayItems) ? postDragDisplayItems : [])) {
      const k = getFavOrderKey(it, fallbackChain);
      if (k && !postSeen.has(k)) {
        postSeen.add(k);
        postKeys.push(k);
      }
    }
    const prevRaw = cleanFavOrderList(prevFavOrder);
    const cleanedPrev = [];
    const prevSeen = new Set();
    for (const raw of prevRaw) {
      const nk = normalizeFavOrderKey(raw);
      if (nk && !prevSeen.has(nk)) {
        prevSeen.add(nk);
        cleanedPrev.push(nk);
      }
    }
    if (!postKeys.length) return cleanedPrev.slice(0, 500);

    const matchedSlots = [];
    for (let i = 0; i < cleanedPrev.length; i++) {
      if (postSeen.has(cleanedPrev[i])) matchedSlots.push(i);
    }
    const merged = [...cleanedPrev];
    const rankedInPost = postKeys.filter(k => prevSeen.has(k));
    for (let j = 0; j < matchedSlots.length && j < rankedInPost.length; j++) {
      merged[matchedSlots[j]] = rankedInPost[j];
    }
    const placedSet = new Set(merged);
    // Insert newly-ordered items that precede an already-placed item right before it,
    // then append/follow any trailing new items after their predecessor.
    for (let i = postKeys.length - 1; i >= 0; i--) {
      const k = postKeys[i];
      if (placedSet.has(k)) continue;
      const nextKey = i + 1 < postKeys.length ? postKeys[i + 1] : '';
      if (nextKey && placedSet.has(nextKey)) {
        const idx = merged.indexOf(nextKey);
        if (idx !== -1) {
          merged.splice(idx, 0, k);
          placedSet.add(k);
        }
      }
    }
    for (let i = 0; i < postKeys.length; i++) {
      const k = postKeys[i];
      if (placedSet.has(k)) continue;
      const prevKey = i > 0 ? postKeys[i - 1] : '';
      if (prevKey && placedSet.has(prevKey)) {
        const idx = merged.indexOf(prevKey);
        if (idx !== -1) {
          merged.splice(idx + 1, 0, k);
          placedSet.add(k);
          continue;
        }
      }
      merged.push(k);
      placedSet.add(k);
    }
    return cleanFavOrderList(merged);
  }

  function buildPinnedTopFavOrder(prevFavOrder, visibleItems, targetItem, fallbackChain = activeChain) {
    const targetKey = normalizeFavOrderKey(getFavOrderKey(targetItem, fallbackChain));
    const prevRaw = cleanFavOrderList(prevFavOrder);
    const rest = [];
    const seen = new Set(targetKey ? [targetKey] : []);
    for (const raw of prevRaw) {
      const nk = normalizeFavOrderKey(raw);
      if (!nk || seen.has(nk)) continue;
      seen.add(nk);
      rest.push(nk);
    }
    for (const it of (Array.isArray(visibleItems) ? visibleItems : [])) {
      const nk = normalizeFavOrderKey(getFavOrderKey(it, fallbackChain));
      if (!nk || seen.has(nk)) continue;
      seen.add(nk);
      rest.push(nk);
    }
    return cleanFavOrderList(targetKey ? [targetKey, ...rest] : rest);
  }

  const FAV_TOMBSTONE_LS_KEY = 'ave_fav_tombstones';
  const FAV_TOMBSTONE_TTL_MS = 45000;
  const favTombstones = new Map();

  function loadFavTombstonesFromLs() {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(FAV_TOMBSTONE_LS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      const now = Date.now();
      for (const [k, exp] of Object.entries(parsed)) {
        const nk = normalizeFavOrderKey(k);
        const expNum = Number(exp) || 0;
        if (nk && expNum > now) {
          const prev = Number(favTombstones.get(nk)) || 0;
          if (expNum > prev) favTombstones.set(nk, expNum);
        }
      }
    } catch {}
  }

  function persistFavTombstonesToLs() {
    try {
      if (typeof localStorage === 'undefined') return;
      const now = Date.now();
      const obj = {};
      let count = 0;
      for (const [k, exp] of favTombstones.entries()) {
        if (exp > now) {
          obj[k] = exp;
          count++;
        } else {
          favTombstones.delete(k);
        }
      }
      if (count > 0) localStorage.setItem(FAV_TOMBSTONE_LS_KEY, JSON.stringify(obj));
      else localStorage.removeItem(FAV_TOMBSTONE_LS_KEY);
    } catch {}
  }

  function pruneFavTombstones(now = Date.now()) {
    let pruned = false;
    for (const [k, exp] of favTombstones.entries()) {
      if (!(Number(exp) > now)) {
        favTombstones.delete(k);
        pruned = true;
      }
    }
    if (pruned) persistFavTombstonesToLs();
  }

  function isFavTombstoned(itemOrKey, fallbackChain = activeChain) {
    loadFavTombstonesFromLs();
    const now = Date.now();
    pruneFavTombstones(now);
    const key = typeof itemOrKey === 'string'
      ? normalizeFavOrderKey(itemOrKey)
      : normalizeFavOrderKey(getFavOrderKey(itemOrKey, fallbackChain));
    if (!key) return false;
    const exp = Number(favTombstones.get(key)) || 0;
    return exp > now;
  }

  function recordFavTombstone(itemOrKey, fallbackChain = activeChain) {
    const key = typeof itemOrKey === 'string'
      ? normalizeFavOrderKey(itemOrKey)
      : normalizeFavOrderKey(getFavOrderKey(itemOrKey, fallbackChain));
    if (!key) return '';
    favTombstones.set(key, Date.now() + FAV_TOMBSTONE_TTL_MS);
    persistFavTombstonesToLs();
    return key;
  }

  function removeFavTombstone(itemOrKey, fallbackChain = activeChain) {
    const key = typeof itemOrKey === 'string'
      ? normalizeFavOrderKey(itemOrKey)
      : normalizeFavOrderKey(getFavOrderKey(itemOrKey, fallbackChain));
    if (!key) return;
    if (favTombstones.delete(key)) persistFavTombstonesToLs();
  }

  function clearFavTombstones() {
    favTombstones.clear();
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(FAV_TOMBSTONE_LS_KEY);
    } catch {}
  }

  function filterNonTombstonedFav(items, fallbackChain = activeChain) {
    if (!Array.isArray(items) || !items.length) return [];
    loadFavTombstonesFromLs();
    pruneFavTombstones(Date.now());
    if (!favTombstones.size) return items;
    return items.filter(it => !isFavTombstoned(it, fallbackChain));
  }

  const OWN_MUT_SEL = '[data-xxav-sb-dock],[data-xxav-sb-root],[data-xxav-sb],[data-xxav-frame],[data-xxyy-ave-trigger],[data-xxyy-ave-popover-host],[data-xxyy-ave-ui],[data-xxav-header-24h]';

  function isOwnMutNode(node) {
    if (!node || node.nodeType !== 1) return false;
    return Boolean(node.closest?.(OWN_MUT_SEL) || node.matches?.(OWN_MUT_SEL));
  }

  function isOwnMutRecord(r) {
    if (!r) return false;
    if (isOwnMutNode(r.target)) return true;
    const added = r.addedNodes || [];
    const removed = r.removedNodes || [];
    if (!added.length && !removed.length) return false;
    for (const n of added) if (!isOwnMutNode(n)) return false;
    for (const n of removed) if (!isOwnMutNode(n)) return false;
    return true;
  }

  function isExcludedChromeEl(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.closest?.(OWN_MUT_SEL)) return true;
    if (el.closest?.('header, nav, footer')) return true;
    return false;
  }

  function isNodeVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.hidden) return false;
    const style = el.style;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
    return true;
  }

  const FEED_ORDER = ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'];
  const TOKEN_FEED_SET = new Set(['monitor', 'fav', 'trending', 'recent']);
  const CHAIN_DEP_FEEDS = new Set(['monitor', 'track', 'fav', 'trending', 'recent']);
  const isChainDependentFeed = fk => CHAIN_DEP_FEEDS.has(String(fk || '').split('_')[0]);
  const feedBaseKey = fk => String(fk || '').split('_')[0];

  const FEEDS = {
    monitor: {
      key: 'monitor', zh: '监控', en: 'Monitor', titleZh: '监控', titleEn: 'Monitor',
      path: '/smart',
      buildUrl: chain => (chain && chain !== 'all' ? '/smart?chain=' + encodeURIComponent(chain) : '/smart')
    },
    track: {
      key: 'track', zh: '追踪', en: 'Track', titleZh: '追踪', titleEn: 'Track',
      path: '/follow/addr',
      buildUrl: chain => (chain && chain !== 'all' ? '/follow/addr?chain=' + encodeURIComponent(chain) : '/follow/addr')
    },
    fav: {
      key: 'fav', zh: '自选', en: 'Watch', titleZh: '自选', titleEn: 'Watch',
      path: '/watchlist',
      buildUrl: chain => (chain && chain !== 'all' ? '/watchlist?chain=' + encodeURIComponent(chain) : '/watchlist')
    },
    twitter: {
      key: 'twitter', zh: '推特', en: 'X Feed', titleZh: '推特', titleEn: 'X Feed',
      path: '/markets',
      buildUrl: () => '/markets'
    },
    trending: {
      key: 'trending', zh: '热门', en: 'Hot', titleZh: '热门', titleEn: 'Hot',
      path: '/markets',
      buildUrl: chain => (chain && chain !== 'all' ? '/markets?chain=' + encodeURIComponent(chain) : '/markets')
    },
    recent: {
      key: 'recent', zh: '最近', en: 'Recent', titleZh: '最近', titleEn: 'Recent',
      localOnly: true,
      path: '/markets',
      buildUrl: () => '/markets'
    }
  };

  function filterItemsByAveChain(items, chainHint = '') {
    const list = Array.isArray(items) ? items : [];
    const target = normalizeAveChainKey(chainHint || '');
    if (!target || target === 'all' || target === 'auto') return list;
    return list.filter(it => {
      if (!it || typeof it !== 'object') return false;
      const ch = normalizeAveChainKey(it.chain || parseAveTokenHref(it.href || '').chain || '');
      if (!ch) return false;
      return ch === target;
    });
  }

  function sanitizeSocialHtmlString(rawHtml) {
    if (typeof rawHtml !== 'string' || !rawHtml) return '';
    return rawHtml
      .replace(/<\s*(script|style|noscript|iframe|frame|frameset|object|embed|applet|base|meta|link|form|input|textarea|select|template)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/<\s*(script|style|noscript|iframe|frame|frameset|object|embed|applet|base|meta|link|form|input|textarea|select|template)\b[^>]*\/?>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\s+(?:srcdoc|formaction)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\b(?:href|src|poster)\s*=\s*(?:"\s*(?:javascript|vbscript|data):[^"]*"|'\s*(?:javascript|vbscript|data):[^']*')/gi, '')
      .slice(0, 16000);
  }

  function sanitizeSocialLinkCard(card, baseOrigin = 'https://ave.ai') {
    if (!card || typeof card !== 'object') return null;
    const url = sanitizeHttpUrl(card.url || card.expandedUrl || card.expanded_url || card.link || '', baseOrigin);
    const title = compact(card.title || card.headline || '');
    const description = compact(card.description || card.desc || card.summary || '');
    const image = unwrapImgUrl(card.image || card.thumbnail || card.thumb || card.cover || '', baseOrigin)?.src || '';
    let domain = compact(card.domain || card.siteName || card.site_name || card.host || '');
    if (!domain && url) {
      try { domain = new URL(url).hostname.replace(/^www\./i, ''); } catch {}
    }
    const displayUrl = compact(card.displayUrl || card.display_url || domain || url);
    if (!url && !title && !description) return null;
    return { url, displayUrl, domain, title, description, image };
  }

  function sanitizeSocialMediaItem(m, baseOrigin = 'https://ave.ai') {
    if (!m || typeof m !== 'object') return null;
    const rawType = String(m.type || m.media_type || m.kind || 'image').toLowerCase();
    const type = rawType.includes('video') ? 'video' : ((rawType.includes('gif') || rawType === 'animated_gif') ? 'gif' : 'image');
    const url = sanitizeHttpUrl(m.url || m.video_url || m.media_url_https || m.media_url || m.src || '', baseOrigin);
    const poster = unwrapImgUrl(m.poster || m.thumb || m.thumbnail || m.cover || m.media_url_https || m.preview || '', baseOrigin)?.src || '';
    if (!url && !poster) return null;
    return {
      type,
      url: url || poster,
      poster: poster || (type === 'image' ? url : ''),
      duration: Number(m.duration || m.duration_ms || 0) || 0
    };
  }

  function sanitizeSocialNestedTweet(sub, baseOrigin = 'https://ave.ai') {
    if (!sub || typeof sub !== 'object') return null;
    const author = compact(sub.author || sub.name || '');
    const handle = compact(sub.handle || sub.username || '');
    const authorAvatar = unwrapImgUrl(sub.authorAvatar || sub.avatar || '', baseOrigin)?.src || '';
    const body = compact(sub.body || sub.text || '');
    const translation = compact(sub.translation || '');
    const images = Array.isArray(sub.images)
      ? sub.images.map(u => unwrapImgUrl(u, baseOrigin)?.src || '').filter(Boolean).slice(0, 4)
      : [];
    const media = Array.isArray(sub.media)
      ? sub.media.map(m => sanitizeSocialMediaItem(m, baseOrigin)).filter(Boolean).slice(0, 4)
      : [];
    const video = (sub.video && typeof sub.video === 'object')
      ? {
        url: sanitizeHttpUrl(sub.video.url || '', baseOrigin),
        poster: unwrapImgUrl(sub.video.poster || sub.video.thumb || '', baseOrigin)?.src || '',
        duration: Number(sub.video.duration || 0) || 0
      }
      : null;
    const mediaUrl = unwrapImgUrl(sub.mediaUrl || images[0] || video?.poster || '', baseOrigin)?.src || '';
    const linkCard = sanitizeSocialLinkCard(sub.linkCard || sub.card, baseOrigin);
    const tweetUrl = sanitizeHttpUrl(sub.tweetUrl || sub.url || '', baseOrigin);
    if (!author && !handle && !body && !mediaUrl && !images.length && !linkCard) return null;
    return {
      author,
      handle,
      authorAvatar,
      verified: Boolean(sub.verified),
      body,
      text: body,
      translation,
      images,
      media,
      ...(video && (video.url || video.poster) ? { video } : {}),
      mediaUrl,
      ...(linkCard ? { linkCard } : {}),
      tweetUrl,
      ts: Number(sub.ts) || 0,
      age: compact(sub.age || '')
    };
  }

  function sanitizeCachedItem(item) {
    if (!item || typeof item !== 'object') return null;
    const out = { ...item };
    if (out.avatar) out.avatar = sanitizeHttpUrl(out.avatar);
    if (out.launchpadIcon) {
      const safeLpIcon = (/^\/[^/]/.test(String(out.launchpadIcon).trim()))
        ? String(out.launchpadIcon).trim()
        : sanitizeHttpUrl(out.launchpadIcon);
      out.launchpadIcon = safeLpIcon || '';
    }
    if (out.walletAvatar) out.walletAvatar = sanitizeHttpUrl(out.walletAvatar);
    if (out.authorAvatar) out.authorAvatar = sanitizeHttpUrl(out.authorAvatar);
    if (out.mediaUrl) out.mediaUrl = sanitizeHttpUrl(out.mediaUrl);
    if (out.tweetUrl) out.tweetUrl = sanitizeHttpUrl(out.tweetUrl);
    if (Array.isArray(out.images)) {
      out.images = out.images.map(u => sanitizeHttpUrl(u)).filter(Boolean).slice(0, 4);
    }
    if (Array.isArray(out.media)) {
      out.media = out.media.map(m => sanitizeSocialMediaItem(m)).filter(Boolean).slice(0, 4);
    }
    if (out.video && typeof out.video === 'object') {
      const vUrl = sanitizeHttpUrl(out.video.url || '');
      const vPoster = sanitizeHttpUrl(out.video.poster || out.video.thumb || '');
      if (vUrl || vPoster) out.video = { url: vUrl, poster: vPoster, duration: Number(out.video.duration || 0) || 0 };
      else delete out.video;
    }
    if (out.linkCard || out.card) {
      const lc = sanitizeSocialLinkCard(out.linkCard || out.card);
      if (lc) out.linkCard = lc;
      else delete out.linkCard;
      delete out.card;
    }
    if (out.quoted || out.quote || out.quotedTweet) {
      const q = sanitizeSocialNestedTweet(out.quoted || out.quote || out.quotedTweet);
      if (q) out.quoted = q;
      else delete out.quoted;
      delete out.quote;
      delete out.quotedTweet;
    }
    if (out.replyTo) {
      const r = sanitizeSocialNestedTweet(out.replyTo);
      if (r) out.replyTo = r;
      else delete out.replyTo;
    }
    if (typeof out.nativeCardHtml === 'string') {
      const cleanedHtml = sanitizeSocialHtmlString(out.nativeCardHtml);
      if (cleanedHtml) out.nativeCardHtml = cleanedHtml;
      else delete out.nativeCardHtml;
    }
    if (out.href && /^https?:/i.test(out.href)) {
      const safe = sanitizeHttpUrl(out.href);
      if (!safe) delete out.href;
    }
    if (Array.isArray(out.wallets)) {
      out.wallets = out.wallets.map(w => (w && typeof w === 'object' ? { ...w, avatar: w.avatar ? sanitizeHttpUrl(w.avatar) : '' } : w)).filter(Boolean);
    }
    if (Array.isArray(out.tokens)) {
      out.tokens = out.tokens.map(t => (t && typeof t === 'object' ? { ...t, avatar: t.avatar ? sanitizeHttpUrl(t.avatar) : '' } : t)).filter(Boolean);
    }
    return out;
  }

  function sanitizeCachedFeedItems(_cacheKey, list) {
    if (!Array.isArray(list)) return [];
    return list.map(sanitizeCachedItem).filter(Boolean);
  }

  const CACHE_KEY = 'xxyy_ave_sb_cache_v1';
  const WARM_CACHE_KEY = 'xxyy_ave_warm_v1';
  const RECENT_LS_KEY = 'xxyy_ave_recent_v1';
  const METRICS_LS_KEY = 'xxyy_ave_tok_metrics_v1';
  const WARM_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
  const METRICS_CACHE_MAX = 600;
  const memCache = new Map();
  const warmCacheTs = new Map();
  const tokenMetaMap = new Map();
  const avePairToToken = new Map();
  const knownTrackedWallets = new Set();
  const aveWalletRemarks = new Map();
  const feedEmptyMsg = new Map();
  const loadingFeeds = new Set();
  const RECENT_LS_MEMO_TTL_MS = 1500;
  let recentStorageMemo = null;
  const pendingWsTouchedKeys = new Set();
  let wsRefreshRafId = 0;
  let metricsPersistTimer = 0;
  let metricsEmitTimer = 0;
  const pendingMetricsEmitKeys = new Set();

  function format24hPctBadge(rawVal) {
    if (rawVal === undefined || rawVal === null) return null;
    if (typeof rawVal === 'string' && rawVal.trim() === '') return null;
    const num = parsePctValue(rawVal);
    if (num === null || !Number.isFinite(num)) return null;
    const rounded = Math.round(num * 100) / 100;
    const flat = Math.abs(rounded) < 0.005;
    const down = !flat && rounded < 0;
    const text = flat ? '0.00%' : ((down ? '-' : '+') + Math.abs(rounded).toFixed(2) + '%');
    return { num, text, down, flat };
  }

  function getToken24hPct(chain, addr) {
    const rawAddr = String(addr || '').trim();
    if (!rawAddr) return null;
    const normAddr = /^0x/i.test(rawAddr) ? rawAddr.toLowerCase() : rawAddr;
    const normChain = normalizeAveChainKey(chain || '') || '';
    let meta = null;
    if (normChain && normChain !== 'all' && normChain !== 'auto') {
      meta = tokenMetaMap.get(normChain + ':' + normAddr) || null;
      if (!meta) {
        const prefix = normChain + ':';
        for (const [k, v] of tokenMetaMap.entries()) {
          if (!k.startsWith(prefix)) continue;
          const tail = k.slice(prefix.length);
          if (tail.toLowerCase() === normAddr.toLowerCase()) {
            meta = v;
            break;
          }
        }
      }
    } else {
      for (const [k, v] of tokenMetaMap.entries()) {
        const idx = k.indexOf(':');
        const tail = idx >= 0 ? k.slice(idx + 1) : k;
        if (tail === normAddr || tail.toLowerCase() === normAddr.toLowerCase()) {
          meta = v;
          if (v?.pct24h) break;
        }
      }
    }
    if (!meta) return null;
    const rawPct = pickNonEmpty(meta.pct24h, meta.pct24hNum);
    if (rawPct === '') return null;
    const badge = format24hPctBadge(rawPct);
    if (!badge) return null;
    return { ...badge, chain: meta.chain || normChain, address: meta.address || normAddr, pctAt: Number(meta.pctAt || 0) || 0 };
  }

  function flushTokMetricsUpdated() {
    metricsEmitTimer = 0;
    const keys = [...pendingMetricsEmitKeys];
    pendingMetricsEmitKeys.clear();
    if (!keys.length || typeof window === 'undefined') return;
    try {
      const ev = typeof CustomEvent === 'function'
        ? new CustomEvent('xxav:tok-metrics-updated', { detail: { keys } })
        : { type: 'xxav:tok-metrics-updated', detail: { keys } };
      window.dispatchEvent?.(ev);
      if (typeof document !== 'undefined' && document.documentElement && document.documentElement !== window) {
        document.documentElement.dispatchEvent?.(ev);
      }
    } catch {}
  }

  function emitTokMetricsUpdated(keys = [], imm = false) {
    for (const k of keys || []) {
      if (k) pendingMetricsEmitKeys.add(String(k));
    }
    if (!pendingMetricsEmitKeys.size) return;
    if (imm || typeof setTimeout !== 'function') {
      if (metricsEmitTimer) {
        clearTimeout(metricsEmitTimer);
        metricsEmitTimer = 0;
      }
      flushTokMetricsUpdated();
      return;
    }
    if (metricsEmitTimer) return;
    metricsEmitTimer = setTimeout(flushTokMetricsUpdated, 80);
  }

  function writeTokenMetricsCacheNow() {
    metricsPersistTimer = 0;
    if (typeof localStorage === 'undefined') return;
    try {
      const entries = [];
      for (const [k, v] of tokenMetaMap.entries()) {
        if (!v || typeof v !== 'object') continue;
        if (!v.pct24h && !(Number(v.mcNum) > 0) && !(Number(v.priceNum) > 0)) continue;
        entries.push([k, v, Number(v.pctAt || v.mcAt || v.ts || 0) || 0]);
      }
      entries.sort((a, b) => b[2] - a[2]);
      const out = {};
      for (const [k, v] of entries.slice(0, METRICS_CACHE_MAX)) {
        out[k] = {
          ...(v.chain ? { chain: v.chain } : {}),
          ...(v.address ? { address: v.address } : {}),
          ...(v.title ? { title: v.title } : {}),
          ...(v.pct24h ? { pct24h: v.pct24h } : {}),
          ...(v.pct1h ? { pct1h: v.pct1h } : {}),
          ...(v.pct5m ? { pct5m: v.pct5m } : {}),
          ...(v.pct ? { pct: v.pct } : {}),
          ...(v.pctAt ? { pctAt: v.pctAt } : {}),
          ...(v.mc ? { mc: v.mc } : {}),
          ...(v.mcNum > 0 ? { mcNum: v.mcNum } : {}),
          ...(v.price ? { price: v.price } : {}),
          ...(v.priceNum > 0 ? { priceNum: v.priceNum } : {}),
          ...(v.mcAt ? { mcAt: v.mcAt } : {}),
          ...(v.ts ? { ts: v.ts } : {})
        };
      }
      localStorage.setItem(METRICS_LS_KEY, JSON.stringify(out));
    } catch {}
  }

  function persistTokenMetricsCache(imm = false) {
    if (typeof localStorage === 'undefined') return;
    if (imm || typeof setTimeout !== 'function') {
      if (metricsPersistTimer) {
        clearTimeout(metricsPersistTimer);
        metricsPersistTimer = 0;
      }
      writeTokenMetricsCacheNow();
      return;
    }
    if (metricsPersistTimer) return;
    metricsPersistTimer = setTimeout(writeTokenMetricsCacheNow, 250);
  }

  try {
    const savedMetrics = typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem(METRICS_LS_KEY) || '{}') : {};
    for (const [k, v] of Object.entries(savedMetrics || {})) {
      if (!k || !v || typeof v !== 'object') continue;
      const hydratedPct24 = pickNonEmpty(
        v.pct24h,
        (typeof v.pct24hNum === 'number' && Number.isFinite(v.pct24hNum)) ? formatPctValue(v.pct24hNum) : ''
      );
      const pct24Str = hydratedPct24 !== '' ? String(hydratedPct24) : '';
      tokenMetaMap.set(k, {
        title: String(v.title || ''),
        avatar: '',
        launchpad: '',
        launchpadIcon: '',
        mc: String(v.mc || ''),
        mcNum: Number(v.mcNum) || 0,
        price: String(v.price || ''),
        priceNum: Number(v.priceNum) || 0,
        supply: 0,
        mcAt: Number(v.mcAt) || 0,
        pct5m: String(v.pct5m || ''),
        pct1h: String(v.pct1h || ''),
        pct24h: pct24Str,
        ...(typeof v.pct24hNum === 'number' && Number.isFinite(v.pct24hNum) ? { pct24hNum: v.pct24hNum } : {}),
        pct: String(pickNonEmpty(v.pct, pct24Str)),
        pctAt: Number(v.pctAt) || 0,
        down: String(pickNonEmpty(pct24Str, v.pct) || '').trim().startsWith('-'),
        href: '',
        chain: String(v.chain || ''),
        address: String(v.address || ''),
        ts: Number(v.ts) || 0
      });
    }
  } catch {}

  function invalidateRecentStorageMemo() {
    recentStorageMemo = null;
  }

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
    for (const [k, v] of Object.entries(saved || {})) {
      if (Array.isArray(v)) {
        const cleanItems = sanitizeCachedFeedItems(k, v);
        if (cleanItems.length) memCache.set(k, cleanItems);
      }
    }
  } catch {}
  try {
    for (const [k, v] of memCache.entries()) {
      if (k.endsWith(':track') && Array.isArray(v)) {
        for (const it of v) {
          const wa = String(it?.walletAddress || it?.wallet_address || '').trim();
          if (wa) knownTrackedWallets.add(/^0x/i.test(wa) ? wa.toLowerCase() : wa);
        }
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

  function getCache(chain, fk) {
    const altFk = String(fk || '').replace('_', ':');
    if (!isChainDependentFeed(fk)) {
      const globalHit = memCache.get('all:' + fk) || memCache.get('all:' + altFk)
        || memCache.get(cacheId(chain, fk)) || memCache.get(cacheId(chain, altFk));
      if (globalHit) return globalHit;
      for (const [k, v] of memCache.entries()) {
        if ((k.endsWith(':' + fk) || k.endsWith(':' + altFk)) && Array.isArray(v) && v.length) return v;
      }
      return null;
    }
    const norm = normalizeAveChainKey(chain);
    const canon = canonicalAveChain(chain);
    const raw = memCache.get(cacheId(chain, fk))
      || memCache.get(cacheId(chain, altFk))
      || (norm && norm !== chain ? (memCache.get(cacheId(norm, fk)) || memCache.get(cacheId(norm, altFk))) : null)
      || (canon && canon !== chain ? (memCache.get(cacheId(canon, fk)) || memCache.get(cacheId(canon, altFk))) : null)
      || (memCache.get('all:' + fk) || memCache.get('all:' + altFk))
      || null;
    if (!Array.isArray(raw) || !raw.length) return null;
    const targetChain = normalizeAveChainKey(chain || 'all') || 'all';
    if (targetChain !== 'all') {
      const filtered = filterItemsByAveChain(raw, targetChain);
      return filtered.length ? filtered : null;
    }
    return raw;
  }

  function getCacheFreshTs(chain, fk) {
    const altFk = String(fk || '').replace('_', ':');
    if (!isChainDependentFeed(fk)) {
      const direct = warmCacheTs.get('all:' + fk) || warmCacheTs.get('all:' + altFk)
        || warmCacheTs.get(cacheId(chain, fk)) || warmCacheTs.get(cacheId(chain, altFk));
      if (direct) return direct;
      for (const [k, ts] of warmCacheTs.entries()) {
        if ((k.endsWith(':' + fk) || k.endsWith(':' + altFk)) && ts > 0) return ts;
      }
      return 0;
    }
    const norm = normalizeAveChainKey(chain);
    return warmCacheTs.get(cacheId(chain, fk))
      || (norm && norm !== chain ? warmCacheTs.get(cacheId(norm, fk)) : 0)
      || warmCacheTs.get('all:' + fk)
      || 0;
  }

  function compactItemForQuota(item) {
    if (!item || typeof item !== 'object') return null;
    const base = {
      kind: item.kind,
      title: item.title,
      symbol: item.symbol,
      href: item.href,
      address: item.address,
      chain: item.chain,
      mc: item.mc,
      price: item.price,
      priceNum: item.priceNum,
      launchpad: item.launchpad,
      launchpadIcon: item.launchpadIcon,
      pct24h: item.pct24h,
      pct1h: item.pct1h,
      pct5m: item.pct5m,
      value: item.value,
      down: item.down,
      ts: item.ts,
      age: item.age,
      side: item.side,
      dir: item.dir,
      sideText: item.sideText,
      amount: item.amount,
      nativeAmount: item.nativeAmount,
      nativeUnit: item.nativeUnit,
      maker: item.maker,
      walletAddress: item.walletAddress,
      author: item.author,
      handle: item.handle,
      verified: item.verified ? true : undefined,
      body: item.body ? String(item.body).slice(0, 160) : undefined,
      translation: item.translation ? String(item.translation).slice(0, 140) : undefined,
      images: Array.isArray(item.images) && item.images.length ? item.images.slice(0, 2) : undefined,
      linkCard: item.linkCard ? { url: item.linkCard.url, title: String(item.linkCard.title || '').slice(0, 80), domain: item.linkCard.domain } : undefined,
      tweetUrl: item.tweetUrl
    };
    for (const k of Object.keys(base)) {
      if (base[k] === undefined || base[k] === '') delete base[k];
    }
    return base;
  }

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
          try {
            const compactOut = {};
            for (const [k, v] of entries) {
              if (!Array.isArray(v) || !v.length) continue;
              compactOut[k] = { ts: warmCacheTs.get(k) || now, items: v.slice(0, 48).map(compactItemForQuota).filter(Boolean) };
            }
            localStorage.setItem(WARM_CACHE_KEY, JSON.stringify(compactOut));
          } catch {
            const tinyOut = {};
            for (const [k, v] of entries.slice(0, 8)) {
              if (!Array.isArray(v) || !v.length) continue;
              tinyOut[k] = { ts: warmCacheTs.get(k) || now, items: v.slice(0, 16).map(compactItemForQuota).filter(Boolean) };
            }
            localStorage.setItem(WARM_CACHE_KEY, JSON.stringify(tinyOut));
          }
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
    const targetChain = isChainDep ? (normalizeAveChainKey(chain || 'all') || 'all') : 'all';
    const scopedItems = (isChainDep && targetChain !== 'all')
      ? filterItemsByAveChain(items, targetChain)
      : items;
    if (!scopedItems.length) return;
    const sliced = scopedItems.slice(0, cacheCapForFeed(fk));
    const now = Date.now();
    if (!isChainDep) {
      for (const k of [...memCache.keys()]) {
        if (k.endsWith(':' + fk)) {
          memCache.set(k, sliced);
          warmCacheTs.set(k, now);
        }
      }
      memCache.set('all:' + fk, sliced);
      warmCacheTs.set('all:' + fk, now);
    } else {
      const cid = cacheId(targetChain, fk);
      const baseFk = feedBaseKey(fk);
      memCache.set(cid, sliced);
      warmCacheTs.set(cid, now);
      if (targetChain === 'all' && baseFk === 'fav') {
        for (const k of [...memCache.keys()]) {
          if (k === 'all:' + fk || !k.endsWith(':' + fk)) continue;
          const kChain = k.slice(0, k.length - (fk.length + 1));
          const sub = filterItemsByAveChain(sliced, kChain);
          if (sub.length) {
            memCache.set(k, sub);
            warmCacheTs.set(k, now);
          } else {
            memCache.delete(k);
            warmCacheTs.delete(k);
          }
        }
      } else if (targetChain !== 'all') {
        const allKey = 'all:' + fk;
        const mergedAll = (baseFk === 'track' || baseFk === 'twitter')
          ? mergeStreamItems(memCache.get(allKey) || [], sliced, cacheCapForFeed(fk)).items
          : appendUniqueTokenItems(sliced, memCache.get(allKey) || [], cacheCapForFeed(fk)).items;
        if (mergedAll.length) {
          memCache.set(allKey, mergedAll);
          warmCacheTs.set(allKey, now);
        }
      }
    }
    persistMemCache(opts?.immediate !== false);
  }

  function clearCache(chain, fk) {
    if (!isChainDependentFeed(fk) || (normalizeAveChainKey(chain || 'all') === 'all' && feedBaseKey(fk) === 'fav')) {
      for (const k of [...memCache.keys()]) {
        if (k.endsWith(':' + fk)) {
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

  function getStreamItemKey(item) {
    if (!item || typeof item !== 'object') return '';
    if (item.kind === 'twitter') {
      const m = String(item.tweetUrl || '').match(/\/status\/(\d+)/i);
      if (m) return 'tw:status:' + m[1];
      if (item.docId) return 'tw:doc:' + String(item.docId);
      return 'tw:' + [
        String(item.handle || '').toLowerCase(),
        String(item.action || ''),
        String(item.ts || item.timestamp || ''),
        String(item.body || '').slice(0, 80)
      ].join('|');
    }
    if (item.kind === 'track') {
      const rawW = String(item.walletAddress || item.makerHref || item.maker || '').trim();
      const normW = /^0x/i.test(rawW) ? rawW.toLowerCase() : rawW;
      const txH = String(item.txHash || '').trim();
      if (txH) {
        const tokId = String(item.address || item.href || '').trim();
        const normTok = /^0x/i.test(tokId) ? tokId.toLowerCase() : tokId;
        return 'tr:tx:' + [
          txH.toLowerCase(),
          normW,
          normalizeAveChainKey(item.chain || ''),
          normTok
        ].join('|');
      }
      const act = String(item.dir || item.side || '').trim().toLowerCase();
      return 'tr:' + [
        item.time || item.ts || '',
        normW,
        act,
        item.amount || '',
        item.symbol || '',
        item.href || ''
      ].join('|');
    }
    const parsed = parseAveTokenHref(item.href || '', item.chain || '');
    if (parsed.key) return 'tok:' + parsed.key;
    const ch = normalizeAveChainKey(item.chain || '');
    const addr = String(item.address || '').trim();
    if (addr) return 'tok:' + ch + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
    return 'tok:' + String(item.href || item.title || '');
  }

  function mergeStreamItems(prevItems, incomingItems, maxLen = 300, opts = {}) {
    const scopeChain = normalizeAveChainKey(opts?.chain || '');
    const shouldFilterChain = Boolean(scopeChain && scopeChain !== 'all' && scopeChain !== 'auto');
    const rawPrev = Array.isArray(prevItems) ? prevItems : [];
    const rawIncoming = Array.isArray(incomingItems) ? incomingItems : [];
    const prev = shouldFilterChain ? filterItemsByAveChain(rawPrev, scopeChain) : rawPrev;
    const incoming = shouldFilterChain ? filterItemsByAveChain(rawIncoming, scopeChain) : rawIncoming;
    const cap = maxLen == null ? 300 : Math.max(0, Number(maxLen) || 0);
    if (!cap) return { items: [], newKeys: [] };

    const items = [];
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

  function appendUniqueTokenItems(prevItems, incomingItems, maxCap = 240) {
    const prev = Array.isArray(prevItems) ? prevItems : [];
    const incoming = Array.isArray(incomingItems) ? incomingItems : [];
    const cap = Math.max(0, Number(maxCap) || 240);
    const items = [];
    const seen = new Set();
    const keyForTok = it => {
      if (!it || typeof it !== 'object') return '';
      const parsed = parseAveTokenHref(it.href || '', it.chain || '');
      if (parsed.key) return parsed.key;
      const ch = normalizeAveChainKey(it.chain || '');
      const addr = String(it.address || '').trim();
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

  function unwrapAveApiEnvelope(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return payload;
    const dt = Number(payload.data_type);
    if (dt === 1 && typeof payload.data === 'string' && payload.data.trim()) {
      try {
        const parsed = JSON.parse(payload.data);
        if (parsed && typeof parsed === 'object') return { ...payload, data: parsed };
      } catch {}
    } else if ((dt === 2 || dt === 3) && typeof payload.encode_data === 'string' && payload.encode_data.trim()) {
      try {
        if (typeof atob === 'function') {
          const decoded = decodeURIComponent(atob(payload.encode_data).replace(/\+/g, ' '));
          const parsed = JSON.parse(decoded);
          if (parsed && typeof parsed === 'object') return { ...payload, data: parsed };
        }
      } catch {}
    }
    return payload;
  }

  function normalizeWalletAddrKey(addr) {
    const s = String(addr || '').trim();
    if (!s) return '';
    return /^0x/i.test(s) ? s.toLowerCase() : s;
  }

  function rememberAveWalletRemark(chain, addr, remark) {
    const cleanAddr = normalizeWalletAddrKey(addr);
    const cleanRemark = compact(String(remark || ''));
    if (!cleanAddr || !cleanRemark || isTruncatedAddr(cleanRemark)) return false;
    const normChain = normalizeAveChainKey(chain || '');
    let changed = false;
    if (normChain && normChain !== 'all' && normChain !== 'auto') {
      const ck = normChain + ':' + cleanAddr;
      if (aveWalletRemarks.get(ck) !== cleanRemark) {
        aveWalletRemarks.set(ck, cleanRemark);
        changed = true;
      }
    }
    const wk = '*:' + cleanAddr;
    if (/^0x[0-9a-f]{40}$/i.test(cleanAddr) || !aveWalletRemarks.has(wk)) {
      if (aveWalletRemarks.get(wk) !== cleanRemark) {
        aveWalletRemarks.set(wk, cleanRemark);
        changed = true;
      }
    }
    return changed;
  }

  function lookupAveWalletRemark(chain, addr) {
    const cleanAddr = normalizeWalletAddrKey(addr);
    if (!cleanAddr) return '';
    const normChain = normalizeAveChainKey(chain || '');
    if (normChain && normChain !== 'all' && normChain !== 'auto') {
      const hit = aveWalletRemarks.get(normChain + ':' + cleanAddr);
      if (hit) return hit;
    }
    return aveWalletRemarks.get('*:' + cleanAddr) || '';
  }

  function ingestAveWalletRemarks(payload, chainHint = '') {
    const unwrapped = unwrapAveApiEnvelope(payload);
    if (!unwrapped || typeof unwrapped !== 'object') return false;
    let changed = false;
    const remarksMap = (unwrapped.remarks && typeof unwrapped.remarks === 'object' && !Array.isArray(unwrapped.remarks))
      ? unwrapped.remarks
      : ((unwrapped.data?.remarks && typeof unwrapped.data.remarks === 'object' && !Array.isArray(unwrapped.data.remarks))
        ? unwrapped.data.remarks
        : null);
    if (remarksMap) {
      for (const [k, v] of Object.entries(remarksMap)) {
        const val = (v && typeof v === 'object') ? (v.remark || v.alias || v.name || '') : v;
        if (!val) continue;
        const idx = k.indexOf(':');
        if (idx > 0) {
          const chPart = k.slice(0, idx);
          const addrPart = k.slice(idx + 1);
          if (rememberAveWalletRemark(chPart === 'evm' ? '' : chPart, addrPart, val)) changed = true;
        } else if (rememberAveWalletRemark(chainHint, k, val)) {
          changed = true;
        }
      }
    }
    const list = extractRecordsFromAvePayload(unwrapped);
    for (const row of list) {
      if (!row || typeof row !== 'object') continue;
      const addr = String(
        row.target_address || row.user_address || row.wallet_address || row.walletAddress
        || row.maker_address || row.maker || row.address || ''
      ).trim();
      const rem = compact(row.address_remark || row.remark || row.maker_alias || row.wallet_alias || row.wallet_name || row.walletName || row.alias || row.label || '');
      const ch = row.target_chain || row.user_chain || row.chain || chainHint || '';
      if (addr && rem) {
        if (rememberAveWalletRemark(ch, addr, rem)) changed = true;
      }
    }
    return changed;
  }

  function applyWalletRemarksToCaches() {
    if (!aveWalletRemarks.size) return false;
    let anyChanged = false;
    const updatedKeys = [];
    for (const [k, list] of memCache.entries()) {
      if (!Array.isArray(list) || !list.length) continue;
      if (k.endsWith(':track')) {
        let listChanged = false;
        const next = list.map(it => {
          if (!it || typeof it !== 'object' || !it.walletAddress) return it;
          const rem = lookupAveWalletRemark(it.chain, it.walletAddress);
          if (!rem) return it;
          const cur = compact(it.maker || '');
          if (!cur || cur === 'Wallet' || cur === 'Trader' || isTruncatedAddr(cur) || cur === shortAddr(it.walletAddress)) {
            if (cur !== rem) {
              listChanged = true;
              return { ...it, maker: rem };
            }
          }
          return it;
        });
        if (listChanged) {
          memCache.set(k, next);
          updatedKeys.push(k);
          anyChanged = true;
        }
      } else if (k.endsWith(':monitor')) {
        let listChanged = false;
        const next = list.map(it => {
          if (!it || typeof it !== 'object' || !Array.isArray(it.wallets) || !it.wallets.length) return it;
          let wChanged = false;
          const nextW = it.wallets.map(w => {
            if (!w || typeof w !== 'object' || !w.address) return w;
            const rem = lookupAveWalletRemark(it.chain, w.address);
            if (!rem) return w;
            const cur = compact(w.remark || '');
            if (!cur || isTruncatedAddr(cur) || cur === shortAddr(w.address)) {
              if (cur !== rem) {
                wChanged = true;
                return { ...w, remark: rem };
              }
            }
            return w;
          });
          if (wChanged) {
            listChanged = true;
            return { ...it, wallets: nextW };
          }
          return it;
        });
        if (listChanged) {
          memCache.set(k, next);
          updatedKeys.push(k);
          anyChanged = true;
        }
      }
    }
    if (anyChanged) {
      persistMemCache(false);
      for (const k of updatedKeys) {
        const idx = k.indexOf(':');
        const ch = idx > 0 ? k.slice(0, idx) : 'all';
        const fk = idx > 0 ? k.slice(idx + 1) : k;
        syncViewsForScope(fk, ch, memCache.get(k));
      }
    }
    return anyChanged;
  }

  function extractRecordsFromAvePayload(payload) {
    payload = unwrapAveApiEnvelope(payload);
    if (!payload) return [];
    if (Array.isArray(payload)) return payload;
    if (typeof payload !== 'object') return [];
    const candidates = [
      payload.data,
      payload.list,
      payload.tokens,
      payload.items,
      payload.rows,
      payload.records,
      payload.result,
      payload.signals,
      payload.posts,
      payload.messages,
      payload.trades,
      payload.history,
      payload.wallets,
      payload.timeline,
      payload.golds
    ];
    for (const c of candidates) {
      if (Array.isArray(c)) return c;
    }
    const inner = (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) ? payload.data : null;
    if (inner) {
      const innerCandidates = [
        inner.list,
        inner.tokens,
        inner.items,
        inner.rows,
        inner.records,
        inner.signals,
        inner.posts,
        inner.messages,
        inner.trades,
        inner.history,
        inner.wallets,
        inner.timeline,
        inner.golds,
        inner.data
      ];
      for (const c of innerCandidates) {
        if (Array.isArray(c)) return c;
      }
      if (inner.data && typeof inner.data === 'object' && !Array.isArray(inner.data)) {
        for (const k of ['list', 'tokens', 'items', 'rows', 'records']) {
          if (Array.isArray(inner.data[k])) return inner.data[k];
        }
      }
    }
    return [];
  }

  function pickNonEmpty(next, prev) {
    if (next !== undefined && next !== null && String(next).trim() !== '') return next;
    return (prev !== undefined && prev !== null && String(prev).trim() !== '') ? prev : '';
  }

  function isPlaceholderTokenTitle(title, addr = '') {
    const s = String(title || '').trim();
    if (!s) return true;
    const sa = addr ? shortAddr(addr) : '';
    if (sa && s === sa) return true;
    if (addr && s.toLowerCase() === String(addr).trim().toLowerCase()) return true;
    if (isTruncatedAddr(s)) return true;
    return false;
  }

  function pickTokenTitle(nextTitle, prevTitle, addr = '') {
    const n = String(nextTitle ?? '').trim();
    const p = String(prevTitle ?? '').trim();
    if (n && !isPlaceholderTokenTitle(n, addr)) return n;
    if (p && !isPlaceholderTokenTitle(p, addr)) return p;
    return pickNonEmpty(n, p);
  }

  function tokenMetaKeyFor(item) {
    if (!item || typeof item !== 'object') return '';
    const parsed = parseAveTokenHref(item.href || '', item.chain || '');
    if (parsed.key) return parsed.key;
    const ch = normalizeAveChainKey(item.chain || '');
    const addr = String(item.address || '').trim();
    if (!ch || !addr) return '';
    return ch + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
  }

  const LAUNCHPAD_ALIAS_MAP = Object.freeze({
    pump: 'pump',
    pumpfun: 'pump',
    pump_fun: 'pump',
    pump_dot_fun: 'pump',
    pumpfun_v1: 'pump',
    pump_v1: 'pump',
    fourmeme: 'fourmeme',
    four_meme: 'fourmeme',
    four_dot_meme: 'fourmeme',
    four: 'fourmeme',
    '4meme': 'fourmeme',
    bonk: 'bonk',
    letsbonk: 'bonk',
    lets_bonk: 'bonk',
    bonkfun: 'bonk',
    bonk_fun: 'bonk',
    launchlab: 'launchlab',
    raydium_launchlab: 'launchlab',
    ray_launchlab: 'launchlab',
    moonshot: 'moonshot',
    dexscreener_moonshot: 'moonshot',
    moonit: 'moonshot',
    bags: 'bags',
    bags_fm: 'bags',
    bagsfm: 'bags',
    believe: 'believe',
    believe_app: 'believe',
    believeapp: 'believe',
    launchcoin: 'believe',
    boop: 'boop',
    boop_fun: 'boop',
    boopfun: 'boop',
    clanker: 'clanker',
    clanker_world: 'clanker',
    virtuals: 'virtuals',
    virtual: 'virtuals',
    virtual_protocol: 'virtuals',
    zora: 'zora',
    zora_co: 'zora',
    sunpump: 'sunpump',
    sun_pump: 'sunpump',
    flap: 'flap',
    flap_sh: 'flap',
    flapsh: 'flap',
    nad: 'nadfun',
    nadfun: 'nadfun',
    nad_fun: 'nadfun',
    grafun: 'grafun',
    gra_fun: 'grafun',
    heaven: 'heaven',
    heaven_xyz: 'heaven',
    jup_studio: 'jup_studio',
    jupstudio: 'jup_studio',
    jupiter_studio: 'jup_studio',
    noxa: 'noxa',
    noxafun: 'noxa',
    noxa_fun: 'noxa',
    basemint: 'basemint',
    base_mint: 'basemint',
    torch: 'torch',
    apestore: 'apestore',
    ape_store: 'apestore',
    pinksale: 'pinksale',
    mintclub: 'mintclub',
    mint_club: 'mintclub'
  });

  const LAUNCHPAD_META = Object.freeze({
    pump: { label: 'Pump.fun', color: '#10b981', accent: '#ffffff', shape: 'pill' },
    fourmeme: { label: 'Four.meme', color: '#facc15', accent: '#18181b', shape: 'four' },
    bonk: { label: 'LetsBonk', color: '#f97316', accent: '#ffffff', shape: 'flame' },
    launchlab: { label: 'LaunchLab', color: '#0ea5e9', accent: '#ffffff', shape: 'rocket' },
    moonshot: { label: 'Moonshot', color: '#eab308', accent: '#18181b', shape: 'moon' },
    bags: { label: 'Bags', color: '#22c55e', accent: '#052e16', shape: 'bag' },
    believe: { label: 'Believe', color: '#14b8a6', accent: '#ffffff', shape: 'leaf' },
    boop: { label: 'Boop', color: '#38bdf8', accent: '#082f49', shape: 'orb' },
    clanker: { label: 'Clanker', color: '#6366f1', accent: '#ffffff', shape: 'bot' },
    virtuals: { label: 'Virtuals', color: '#06b6d4', accent: '#083344', shape: 'diamond' },
    zora: { label: 'Zora', color: '#3b82f6', accent: '#ffffff', shape: 'orb' },
    sunpump: { label: 'SunPump', color: '#f59e0b', accent: '#18181b', shape: 'flame' },
    flap: { label: 'Flap', color: '#a855f7', accent: '#ffffff', shape: 'rocket' },
    nadfun: { label: 'Nad.fun', color: '#c084fc', accent: '#1e1b4b', shape: 'spark' },
    grafun: { label: 'Gra.fun', color: '#ec4899', accent: '#ffffff', shape: 'spark' },
    heaven: { label: 'Heaven', color: '#38bdf8', accent: '#ffffff', shape: 'spark' },
    jup_studio: { label: 'Jup Studio', color: '#22c55e', accent: '#052e16', shape: 'orb' },
    noxa: { label: 'Noxa.fun', color: '#8b5cf6', accent: '#ffffff', shape: 'bolt' },
    basemint: { label: 'BaseMint', color: '#2563eb', accent: '#ffffff', shape: 'orb' },
    torch: { label: 'Torch', color: '#ea580c', accent: '#ffffff', shape: 'flame' },
    apestore: { label: 'Ape.store', color: '#84cc16', accent: '#1a2e05', shape: 'bag' },
    pinksale: { label: 'PinkSale', color: '#ec4899', accent: '#ffffff', shape: 'pill' },
    mintclub: { label: 'MintClub', color: '#10b981', accent: '#ffffff', shape: 'diamond' }
  });

  function sanitizeLaunchpadIconUrl(raw, baseOrigin = 'https://ave.ai') {
    if (typeof raw !== 'string') return '';
    const s = raw.trim();
    if (!s) return '';
    if (/^\/[^/]/.test(s)) return s;
    const unwrapped = unwrapImgUrl(s, baseOrigin)?.src || '';
    if (unwrapped) return unwrapped;
    return sanitizeHttpUrl(s, baseOrigin);
  }

  function normalizeLaunchpadSlug(raw, strictKnownOnly = false) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return '';
    const s = String(raw).trim();
    if (!s || /^(?:null|undefined|none|false|unknown|default|native|normal|spot|cex|dex|-|0)$/i.test(s)) return '';
    const key = s.toLowerCase().replace(/[\s.-]+/g, '_').replace(/^_+|_+$/g, '');
    if (!key) return '';
    if (Object.hasOwn(LAUNCHPAD_ALIAS_MAP, key)) return LAUNCHPAD_ALIAS_MAP[key];
    const bare = key.replace(/_/g, '');
    if (Object.hasOwn(LAUNCHPAD_ALIAS_MAP, bare)) return LAUNCHPAD_ALIAS_MAP[bare];
    const noVer = key.replace(/_v\d+$/, '');
    if (Object.hasOwn(LAUNCHPAD_ALIAS_MAP, noVer)) return LAUNCHPAD_ALIAS_MAP[noVer];
    const strippedTld = key.replace(/_(?:fun|meme|sh|fm|app|ai|xyz|co|store)$/, '');
    if (strippedTld && Object.hasOwn(LAUNCHPAD_ALIAS_MAP, strippedTld)) return LAUNCHPAD_ALIAS_MAP[strippedTld];
    if (strictKnownOnly) return '';
    return key.replace(/[^a-z0-9_]/g, '');
  }

  function resolveAveLaunchpadFromRecord(raw, tokObj = null, mi = {}, baseOrigin = 'https://ave.ai') {
    if (!raw || typeof raw !== 'object') return { launchpad: '', launchpadIcon: '' };
    const explicitCandidates = [
      raw.launchpad,
      raw.launch_platform,
      raw.launchPlatform,
      raw.issue_platform,
      raw.issuePlatform,
      tokObj?.launchpad,
      tokObj?.launch_platform,
      tokObj?.launchPlatform,
      tokObj?.issue_platform,
      tokObj?.issuePlatform,
      mi?.launchpad,
      mi?.launch_platform,
      mi?.issue_platform
    ];
    let launchpad = '';
    for (const c of explicitCandidates) {
      const slug = normalizeLaunchpadSlug(c, false);
      if (slug) {
        launchpad = slug;
        break;
      }
    }
    if (!launchpad) {
      const genericCandidates = [
        raw.platform,
        raw.dex,
        raw.protocol,
        raw.pool_type,
        raw.poolType,
        tokObj?.platform,
        tokObj?.dex,
        tokObj?.protocol,
        tokObj?.pool_type,
        tokObj?.poolType,
        mi?.platform,
        mi?.dex,
        mi?.protocol,
        mi?.pool_type
      ];
      for (const c of genericCandidates) {
        const slug = normalizeLaunchpadSlug(c, true);
        if (slug) {
          launchpad = slug;
          break;
        }
      }
    }

    const explicitIconCandidates = [
      raw.launchpad_icon,
      raw.launchpadIcon,
      raw.launch_platform_icon,
      raw.launchPlatformIcon,
      raw.issue_platform_icon,
      raw.issuePlatformIcon,
      raw.launchpad_logo,
      raw.launchpadLogo,
      tokObj?.launchpad_icon,
      tokObj?.launchpadIcon,
      tokObj?.launch_platform_icon,
      tokObj?.issue_platform_icon,
      mi?.launchpad_icon,
      mi?.launchpadIcon
    ];
    let launchpadIcon = '';
    for (const ic of explicitIconCandidates) {
      const safe = sanitizeLaunchpadIconUrl(ic, baseOrigin);
      if (safe) {
        launchpadIcon = safe;
        break;
      }
    }
    if (!launchpadIcon && launchpad) {
      const scopedIconCandidates = [
        raw.platform_icon,
        raw.platform_logo,
        raw.protocol_logo,
        raw.dex_logo,
        raw.dex_icon,
        tokObj?.platform_icon,
        tokObj?.platform_logo,
        mi?.platform_icon,
        mi?.platform_logo
      ];
      for (const ic of scopedIconCandidates) {
        const safe = sanitizeLaunchpadIconUrl(ic, baseOrigin);
        if (safe) {
          launchpadIcon = safe;
          break;
        }
      }
    }
    if (!launchpad && launchpadIcon) {
      const fname = launchpadIcon.match(/\/([^/?#]+?)\.(?:svg|png|webp|jpe?g|gif)(?:[?#].*)?$/i)?.[1] || '';
      launchpad = normalizeLaunchpadSlug(fname, false) || 'launchpad';
    }
    return { launchpad, launchpadIcon };
  }

  function rememberTokenMeta(item, opts = {}) {
    if (!item || typeof item !== 'object') return false;
    const parsed = parseAveTokenHref(item.href || '', item.chain || '');
    const key = tokenMetaKeyFor(item);
    if (!key) return false;
    const prev = tokenMetaMap.get(key) || {};
    if (item.isMainPair === false && (prev.mc || prev.pct24h || prev.pct1h || prev.pct5m || prev.priceNum > 0)) {
      return false;
    }
    const now = Date.now();
    const forceLive = Boolean(opts?.forceLive);
    const inMcAt = Number(item.mcAt) || (forceLive && (item.mc || item.priceNum > 0) ? now : 0);
    const prevMcAt = Number(prev.mcAt) || 0;
    const inPctAt = Number(item.pctAt) || (forceLive && (item.pct || item.pct24h || item.pct1h || item.pct5m) ? now : 0);
    const prevPctAt = Number(prev.pctAt) || 0;

    const address = pickNonEmpty(item.address, parsed.address || prev.address);
    const chain = pickNonEmpty(normalizeAveChainKey(item.chain || '') || parsed.chain, prev.chain);
    const href = pickNonEmpty(item.href, parsed.href || prev.href);
    const title = pickTokenTitle(item.title || item.symbol, prev.title, address);
    const avatar = pickNonEmpty(sanitizeHttpUrl(item.avatar || ''), prev.avatar);
    const launchpad = pickNonEmpty(normalizeLaunchpadSlug(item.launchpad || '', false), prev.launchpad);
    const launchpadIcon = pickNonEmpty(sanitizeLaunchpadIconUrl(item.launchpadIcon || ''), prev.launchpadIcon);

    const parsedInPrice = parseUsdPriceNumber(item.priceNum ?? item.uprice ?? item.price);
    const priceNum = Number.isFinite(parsedInPrice) && parsedInPrice > 0 ? parsedInPrice : 0;
    const explicitMcNum = Number(item.mcNum ?? 0);
    const inSupply = Number(item.supply ?? 0);
    const effectiveSupply = (Number.isFinite(inSupply) && inSupply > 0)
      ? inSupply
      : ((explicitMcNum > 0 && Number.isFinite(priceNum) && priceNum > 0)
        ? (explicitMcNum / priceNum)
        : (Number(prev.supply) || 0));

    let inMcStr = item.mc || '';
    let nextMcNum = explicitMcNum > 0 ? explicitMcNum : 0;
    if (!inMcStr && Number.isFinite(priceNum) && priceNum > 0 && effectiveSupply > 0) {
      nextMcNum = priceNum * effectiveSupply;
      inMcStr = formatCompactUsd(nextMcNum) || '';
    }

    const mcChanged = Boolean(inMcStr && inMcStr !== prev.mc);
    const mc = (inMcStr && (!prev.mc || forceLive || inMcAt >= prevMcAt)) ? inMcStr : pickNonEmpty(prev.mc, inMcStr);
    const mcAt = (inMcStr && (forceLive || inMcAt >= prevMcAt))
      ? Math.max(inMcAt, forceLive ? now : 0, mcChanged ? (prevMcAt + 1) : prevMcAt)
      : prevMcAt;
    const storedMcNum = nextMcNum > 0 && (!prev.mcNum || forceLive || inMcAt >= prevMcAt) ? nextMcNum : (Number(prev.mcNum) || 0);
    const storedPriceNum = (Number.isFinite(priceNum) && priceNum > 0 && (!prev.priceNum || forceLive || inMcAt >= prevMcAt))
      ? priceNum
      : (Number(prev.priceNum) || 0);
    const price = storedPriceNum > 0
      ? formatCompactPriceUsd(storedPriceNum)
      : pickNonEmpty(typeof item.price === 'string' ? item.price.trim() : '', prev.price);

    const pct5mIn = pickNonEmpty(item.pct5m, item.pcts?.['5m']);
    const pct1hIn = pickNonEmpty(item.pct1h, item.pcts?.['1h']);
    const raw24In = pickNonEmpty(item.pct24h, item.pcts?.['24h']);
    const pct24hIn = raw24In !== ''
      ? String(raw24In)
      : (typeof item.pct24hNum === 'number' && Number.isFinite(item.pct24hNum) ? formatPctValue(item.pct24hNum) : '');
    const pctCanOverride = Boolean(forceLive || inPctAt >= prevPctAt);
    const pct5m = (pct5mIn !== '' && (!prev.pct5m || pctCanOverride)) ? String(pct5mIn) : pickNonEmpty(prev.pct5m, pct5mIn);
    const pct1h = (pct1hIn !== '' && (!prev.pct1h || pctCanOverride)) ? String(pct1hIn) : pickNonEmpty(prev.pct1h, pct1hIn);
    const pct24h = (pct24hIn !== '' && (!prev.pct24h || pctCanOverride)) ? pct24hIn : pickNonEmpty(prev.pct24h, pct24hIn);
    const pctIn = pickNonEmpty(item.pct, pct24hIn);
    const pct = (pctIn !== '' && (!prev.pct || pctCanOverride)) ? String(pctIn) : pickNonEmpty(prev.pct, pickNonEmpty(pct24h, prev.pct));
    const pctChanged = Boolean((pct5mIn !== '' && String(pct5mIn) !== prev.pct5m) || (pct1hIn !== '' && String(pct1hIn) !== prev.pct1h) || (pct24hIn !== '' && pct24hIn !== prev.pct24h) || (pctIn !== '' && String(pctIn) !== prev.pct));
    const pctAt = (pct5mIn !== '' || pct1hIn !== '' || pct24hIn !== '' || item.pct) && pctCanOverride
      ? Math.max(inPctAt, forceLive ? now : 0, pctChanged ? (prevPctAt + 1) : prevPctAt)
      : prevPctAt;
    const down = pct !== '' ? String(pct).trim().startsWith('-') : (typeof item.down === 'boolean' ? item.down : Boolean(prev.down));
    const changed = prev.mc !== mc
      || prev.price !== price
      || prev.priceNum !== storedPriceNum
      || prev.launchpad !== launchpad
      || prev.launchpadIcon !== launchpadIcon
      || prev.pct24h !== pct24h
      || prev.pct1h !== pct1h
      || prev.pct5m !== pct5m
      || prev.title !== title;
    const pctMetricsChanged = Boolean(pct24h && pct24h !== (prev.pct24h || ''))
      || Boolean(pct1h && pct1h !== (prev.pct1h || ''))
      || Boolean(pct5m && pct5m !== (prev.pct5m || ''));
    const metricsChanged = pctMetricsChanged
      || (storedPriceNum > 0 && storedPriceNum !== (Number(prev.priceNum) || 0))
      || (storedMcNum > 0 && storedMcNum !== (Number(prev.mcNum) || 0));
    tokenMetaMap.set(key, {
      title,
      avatar,
      launchpad,
      launchpadIcon,
      mc,
      mcNum: storedMcNum,
      price,
      priceNum: storedPriceNum,
      supply: effectiveSupply,
      mcAt,
      pct5m,
      pct1h,
      pct24h,
      pct,
      pctAt,
      down,
      href,
      chain,
      address,
      ts: Number(item.ts || 0) || Number(prev.ts || 0) || 0
    });
    if (metricsChanged) persistTokenMetricsCache();
    if (pctMetricsChanged) emitTokMetricsUpdated([key]);
    return changed;
  }

  function applyRememberedTokenMeta(item) {
    if (!item || typeof item !== 'object') return item;
    const key = tokenMetaKeyFor(item);
    const meta = key ? tokenMetaMap.get(key) : null;
    if (!meta) return item;
    const addr = pickNonEmpty(item.address, meta.address);
    const title = pickTokenTitle(item.title || item.symbol, meta.title, addr);
    const symbol = pickTokenTitle(item.symbol || item.title, meta.title, addr);
    const avatar = pickNonEmpty(item.avatar, meta.avatar);
    const launchpad = pickNonEmpty(item.launchpad, meta.launchpad);
    const launchpadIcon = pickNonEmpty(item.launchpadIcon, meta.launchpadIcon);
    const metaMcAt = Number(meta.mcAt) || 0;
    const itemMcAt = Number(item.mcAt) || 0;
    const mc = (meta.mc && (!item.mc || metaMcAt > itemMcAt)) ? meta.mc : pickNonEmpty(item.mc, meta.mc);
    const mcNum = (meta.mcNum > 0 && (!item.mcNum || metaMcAt > itemMcAt)) ? meta.mcNum : (Number(item.mcNum) || Number(meta.mcNum) || 0);
    const priceNum = (meta.priceNum > 0 && (!item.priceNum || metaMcAt > itemMcAt))
      ? meta.priceNum
      : (Number(item.priceNum) || Number(meta.priceNum) || 0);
    const price = priceNum > 0
      ? formatCompactPriceUsd(priceNum)
      : ((meta.price && (!item.price || metaMcAt > itemMcAt)) ? meta.price : pickNonEmpty(item.price, meta.price));
    const nextMcAt = Math.max(metaMcAt, itemMcAt);

    const metaPctAt = Number(meta.pctAt) || 0;
    const itemPctAt = Number(item.pctAt) || 0;
    const pctCanOverride = metaPctAt > itemPctAt;
    const itemPct5m = pickNonEmpty(item.pct5m, item.pcts?.['5m']);
    const itemPct1h = pickNonEmpty(item.pct1h, item.pcts?.['1h']);
    const itemPct24h = pickNonEmpty(item.pct24h, item.pcts?.['24h']);
    const pct5m = (meta.pct5m && (itemPct5m === '' || pctCanOverride)) ? meta.pct5m : pickNonEmpty(itemPct5m, meta.pct5m);
    const pct1h = (meta.pct1h && (itemPct1h === '' || pctCanOverride)) ? meta.pct1h : pickNonEmpty(itemPct1h, meta.pct1h);
    const pct24h = (meta.pct24h && (itemPct24h === '' || pctCanOverride)) ? meta.pct24h : pickNonEmpty(itemPct24h, meta.pct24h);
    const pct = (meta.pct && (!item.pct || pctCanOverride)) ? meta.pct : pickNonEmpty(item.pct, pickNonEmpty(pct24h, meta.pct));
    const nextPctAt = Math.max(metaPctAt, itemPctAt);
    const pcts = {
      ...(item.pcts && typeof item.pcts === 'object' ? item.pcts : {}),
      '5m': pct5m,
      '1h': pct1h,
      '24h': pct24h
    };
    const isTrackKind = item.kind === 'track';
    if (isTrackKind) {
      return {
        ...item,
        ...(avatar && !item.avatar ? { avatar } : {}),
        ...(launchpad && !item.launchpad ? { launchpad } : {}),
        ...(launchpadIcon && !item.launchpadIcon ? { launchpadIcon } : {}),
        ...(mc ? { mc } : {}),
        ...(mcNum > 0 ? { mcNum } : {}),
        ...(price ? { price } : {}),
        ...(priceNum > 0 ? { priceNum } : {}),
        ...(nextMcAt ? { mcAt: nextMcAt } : {}),
        pct5m,
        pct1h,
        pct24h,
        pct,
        pcts,
        ...(nextPctAt ? { pctAt: nextPctAt } : {})
      };
    }
    const isMonitorKind = item.kind === 'monitor' || Boolean(item.strategyGroup) || (Array.isArray(item.wallets) && item.wallets.length > 0);
    const rawValue = String(item.value || '').trim();
    const hasInflowValue = Boolean(rawValue && !rawValue.endsWith('%'));
    const keepInflow = hasInflowValue || (isMonitorKind && rawValue !== '');
    const value = keepInflow ? item.value : (pctCanOverride ? pickNonEmpty(pct, item.value) : pickNonEmpty(item.value, pct));
    const down = keepInflow
      ? Boolean(item.down)
      : (pct !== '' ? String(pct).trim().startsWith('-') : Boolean(item.down || meta.down));
    return {
      ...item,
      title: title || item.title || '',
      symbol: symbol || item.symbol || title || '',
      avatar,
      ...(launchpad ? { launchpad } : {}),
      ...(launchpadIcon ? { launchpadIcon } : {}),
      mc,
      ...(mcNum > 0 ? { mcNum } : {}),
      ...(price ? { price } : {}),
      ...(priceNum > 0 ? { priceNum } : {}),
      ...(nextMcAt ? { mcAt: nextMcAt } : {}),
      pct5m,
      pct1h,
      pct24h,
      pct,
      pcts,
      ...(nextPctAt ? { pctAt: nextPctAt } : {}),
      value,
      down
    };
  }

  function normalizeAveTokenRecord(raw, chainHint = 'solana', baseOrigin = 'https://ave.ai', opts = {}) {
    if (!raw || typeof raw !== 'object') return null;
    const tokObj = (raw.token_info && typeof raw.token_info === 'object') ? raw.token_info
      : (raw.base_token && typeof raw.base_token === 'object') ? raw.base_token
      : (raw.tokenInfo && typeof raw.tokenInfo === 'object') ? raw.tokenInfo
      : null;
    const mi = (raw.market_info && typeof raw.market_info === 'object') ? raw.market_info
      : (raw.stat && typeof raw.stat === 'object') ? raw.stat
      : (raw.metrics && typeof raw.metrics === 'object') ? raw.metrics
      : {};

    const rawHref = typeof raw.href === 'string' ? raw.href : (typeof raw.url === 'string' ? raw.url : '');
    const hrefInfo = parseAveTokenHref(rawHref, chainHint);

    const pairAddr = String(raw.pair || raw.pair_address || raw.pairAddress || raw.main_pair || raw.mainPair || raw.migrated_pair || '').trim();
    const rawChain0 = raw.chain || raw.token_chain || raw.tokenChain || raw.chain_name || raw.chainName || raw.network || raw.chain_id || raw.chainId
      || tokObj?.chain || hrefInfo.chain || chainHint || 'solana';
    const itemChain0 = normalizeAveChainKey(rawChain0) || 'solana';

    const rawTokenStr = typeof raw.token === 'string' ? raw.token : '';
    let addr = String(
      raw.token_address || raw.tokenAddress || raw.address || rawTokenStr || raw.contract || raw.ca
      || raw.base_address || raw.baseAddress || raw.mint || tokObj?.address || tokObj?.token_address
      || raw.target_token || hrefInfo.address || ''
    ).trim();
    if (addr && pairAddr && addr.toLowerCase() !== pairAddr.toLowerCase()) {
      const normP = /^0x/i.test(pairAddr) ? pairAddr.toLowerCase() : pairAddr;
      avePairToToken.set(itemChain0 + ':' + normP, { chain: itemChain0, address: addr });
      avePairToToken.set('*:' + normP, { chain: itemChain0, address: addr });
    } else if (!addr && pairAddr) {
      const normP = /^0x/i.test(pairAddr) ? pairAddr.toLowerCase() : pairAddr;
      const mapped = avePairToToken.get(itemChain0 + ':' + normP) || avePairToToken.get('*:' + normP);
      if (mapped) addr = mapped.address;
    }
    const itemChain = itemChain0;
    const href = buildAveTokenHref(itemChain, addr) || hrefInfo.href || '';
    if (!addr && !href) return null;

    const targetTokLower = String(raw.target_token || addr || '').trim().toLowerCase();
    const tok0Match = Boolean(targetTokLower && raw.token0_address && String(raw.token0_address).trim().toLowerCase() === targetTokLower);
    const tok1Match = Boolean(targetTokLower && raw.token1_address && String(raw.token1_address).trim().toLowerCase() === targetTokLower);
    const matchedPairSymbol = tok0Match ? raw.token0_symbol : (tok1Match ? raw.token1_symbol : '');
    const matchedPairPrice = tok0Match ? raw.token0_price_usd : (tok1Match ? raw.token1_price_usd : undefined);

    const symbol = compact(
      raw.symbol || raw.token_symbol || raw.tokenSymbol || raw.base_symbol || tokObj?.symbol
      || matchedPairSymbol || raw.name || raw.token_name || raw.tokenName || tokObj?.name || ''
    ) || shortAddr(addr);

    const avatar = unwrapImgUrl(
      raw.logo_url || raw.logo || raw.icon || raw.avatar || raw.token_logo || raw.image || raw.img
      || tokObj?.logo_url || tokObj?.logo || '',
      baseOrigin
    )?.src || '';

    const mcNumRaw = Number(
      raw.market_cap ?? raw.mkt_cap ?? raw.mc ?? raw.mc_cur ?? raw.mcap ?? raw.market_cap_usd ?? raw.marketCapUsd
      ?? raw.target_mcap ?? raw.target_mc
      ?? raw.fdv ?? raw.usd_market_cap ?? raw.marketCap
      ?? raw.m_market_cap ?? raw.t_market_cap
      ?? mi.market_cap ?? mi.mkt_cap ?? mi.mc ?? 0
    );
    const mcNum = Number.isFinite(mcNumRaw) && mcNumRaw > 0 ? mcNumRaw : 0;
    const priceCandidates = [
      raw.target_token_price,
      raw.uprice,
      raw.t_uprice,
      raw.current_price_usd,
      raw.price_usd,
      raw.priceUsd,
      raw.currentPriceUsd,
      raw.price,
      mi.uprice,
      mi.current_price_usd,
      mi.price_usd,
      mi.priceUsd,
      mi.currentPriceUsd,
      mi.price,
      tokObj?.current_price_usd,
      tokObj?.price_usd,
      tokObj?.priceUsd,
      tokObj?.uprice,
      tokObj?.price,
      matchedPairPrice
    ];
    let priceNum = 0;
    for (const pc of priceCandidates) {
      const n = parseUsdPriceNumber(pc);
      if (Number.isFinite(n) && n > 0) {
        priceNum = n;
        break;
      }
    }
    const price = priceNum > 0
      ? formatCompactPriceUsd(priceNum)
      : (typeof raw.price === 'string' && /^\$/.test(raw.price.trim()) ? raw.price.trim() : '');
    const { launchpad, launchpadIcon } = resolveAveLaunchpadFromRecord(raw, tokObj, mi, baseOrigin);
    const supplyRaw = Number(raw.total_supply ?? raw.circulating_supply ?? raw.supply ?? raw.total ?? tokObj?.total_supply ?? 0);
    const supply = Number.isFinite(supplyRaw) && supplyRaw > 0 ? supplyRaw : 0;
    const mc = mcNum > 0
      ? formatCompactUsd(mcNum)
      : (typeof raw.mc === 'string' && raw.mc.startsWith('$') ? raw.mc : '');

    const p5m = pickFirstPct(raw.price_change_5m, raw.percent_5m, raw.pct_5m, raw.change_5m, raw.chg_5m, mi.price_change_5m, mi.percent_5m);
    const p1h = pickFirstPct(raw.price_change_1h, raw.percent_1h, raw.pct_1h, raw.change_1h, raw.chg_1h, mi.price_change_1h, mi.percent_1h);
    const p24h = pickFirstPct(
      raw.price_change_24h, raw.percent_24h, raw.pct_24h, raw.change_24h, raw.chg_24h,
      raw.price_change_percent, raw.change24h, raw.pct24h, raw.pct24hNum,
      raw.price_change, raw.price_change_v2,
      raw.m_price_change_24h, raw.t_price_change_24h,
      raw.m_price_change_1d, raw.t_price_change_1d,
      raw.tprice_change_24h, raw.tprice_change_1d,
      raw.change, tokObj?.price_change_24h, tokObj?.price_change,
      mi.price_change_24h, mi.percent_24h, mi.change24h, mi.price_change
    );

    const pct5m = p5m !== null ? formatPctValue(p5m) : '';
    const pct1h = p1h !== null ? formatPctValue(p1h) : '';
    const pct24h = p24h !== null ? formatPctValue(p24h) : '';
    const primaryPct = pct24h || pct1h || pct5m || '';

    const createTs = parseAveTimestampMs(
      raw.created_at ?? raw.token_created_at ?? raw.create_time ?? raw.creation_timestamp ?? raw.publish_time
      ?? raw.publish_at ?? raw.signal_time ?? raw.timestamp ?? raw.createdAt ?? tokObj?.created_at ?? 0
    );
    const age = createTs ? formatAgeFromTimestamp(createTs) : '';

    const isMainPair = (raw.is_main_pair === false || raw.is_main_pair === 0)
      ? false
      : (raw.is_main_pair != null ? true : undefined);
    const item = {
      kind: 'token',
      title: symbol,
      symbol,
      address: addr,
      chain: itemChain,
      href,
      avatar,
      ...(launchpad ? { launchpad } : {}),
      ...(launchpadIcon ? { launchpadIcon } : {}),
      mc,
      ...(mcNum > 0 ? { mcNum } : {}),
      ...(price ? { price } : {}),
      ...(priceNum > 0 ? { priceNum } : {}),
      ...(supply > 0 ? { supply } : {}),
      ...(isMainPair !== undefined ? { isMainPair } : {}),
      pct: primaryPct,
      pct5m,
      pct1h,
      pct24h,
      pcts: { '5m': pct5m, '1h': pct1h, '24h': pct24h },
      value: primaryPct,
      down: primaryPct.startsWith('-'),
      ts: createTs,
      age
    };
    if (!opts?.skipRemember) rememberTokenMeta(item);
    return item;
  }

  function parseAveTokenPayload(payload, chainHint = 'solana', baseOrigin = 'https://ave.ai') {
    const arr = extractRecordsFromAvePayload(payload);
    const out = [];
    const seen = new Set();
    for (const raw of arr) {
      const item = normalizeAveTokenRecord(raw, chainHint, baseOrigin);
      if (!item) continue;
      const k = getStreamItemKey(item);
      if (k && seen.has(k)) continue;
      if (k) seen.add(k);
      out.push(item);
    }
    return out;
  }

  function parseAveMonitorPayload(payload, chainHint = 'solana', baseOrigin = 'https://ave.ai') {
    const arr = extractRecordsFromAvePayload(payload);
    const rawEntries = [];
    for (const entry of arr) {
      if (!entry || typeof entry !== 'object') continue;
      const bucket = Array.isArray(entry.golds) ? entry.golds
        : (Array.isArray(entry.tokens) ? entry.tokens
          : (Array.isArray(entry.signals) ? entry.signals
            : (Array.isArray(entry.list) ? entry.list : null)));
      if (bucket && bucket.length) {
        for (const sub of bucket) {
          if (!sub || typeof sub !== 'object') continue;
          const target = (sub.gold && typeof sub.gold === 'object') ? { ...sub, ...sub.gold } : sub;
          rawEntries.push({
            ...target,
            signal_type: target.signal_type || entry.signal_type || entry.title || entry.label || '',
            timestamp: target.timestamp ?? target.created_at ?? entry.timestamp ?? entry.created_at
          });
        }
      } else if (entry.gold && typeof entry.gold === 'object') {
        rawEntries.push({ ...entry, ...entry.gold });
      } else {
        rawEntries.push(entry);
      }
    }
    const out = [];
    const seen = new Set();
    for (const raw of rawEntries) {
      if (!raw || typeof raw !== 'object') continue;
      const tok = normalizeAveTokenRecord(raw, chainHint, baseOrigin);
      if (!tok) continue;
      const k = getStreamItemKey(tok);
      if (k && seen.has(k)) continue;
      if (k) seen.add(k);
      const rawWallets = Array.isArray(raw.wallets) ? raw.wallets
        : (Array.isArray(raw.smart_wallets) ? raw.smart_wallets
          : (Array.isArray(raw.buyers) ? raw.buyers
            : (Array.isArray(raw.actions) ? raw.actions : [])));
      const wallets = [];
      for (const ws of rawWallets.slice(0, 6)) {
        if (!ws || typeof ws !== 'object') continue;
        const wAddr = String(ws.wallet_address || ws.walletAddress || ws.maker_address || ws.address || ws.wallet || '').trim();
        const rawRemark = compact(ws.address_remark || ws.remark || ws.maker_alias || ws.wallet_alias || ws.alias || ws.name || ws.label || '');
        if (wAddr && rawRemark) rememberAveWalletRemark(tok.chain, wAddr, rawRemark);
        const remark = rawRemark || lookupAveWalletRemark(tok.chain, wAddr) || shortAddr(wAddr);
        const wAvatar = unwrapImgUrl(ws.avatar || ws.avatar_url || ws.wallet_logo || ws.maker_logo || '', baseOrigin)?.src || '';
        const wAmtRaw = ws.amount_usd ?? ws.usd_amount ?? ws.quote_token_volume ?? ws.amount ?? '';
        const wAmtNum = Number(wAmtRaw);
        const wAmt = (typeof wAmtRaw === 'number' || (typeof wAmtRaw === 'string' && wAmtRaw.trim() !== '' && Number.isFinite(wAmtNum)))
          ? wAmtNum
          : wAmtRaw;
        const wActKey = resolveAveRecordAction(ws).actKey || resolveTrackActionKey(ws.action || ws.action_type || ws.side || ws.type || '');
        const wAction = wActKey === 'sell' ? 'Sell'
          : wActKey === 'transfer_in' ? 'In'
          : wActKey === 'transfer_out' ? 'Out'
          : wActKey === 'transfer' ? 'Transfer'
          : wActKey === 'buy' ? 'Buy'
          : '';
        const wTs = parseAveTimestampMs(ws.timestamp || ws.action_time || ws.tx_time || ws.created_at || 0);
        wallets.push({
          address: wAddr,
          remark,
          avatar: wAvatar,
          href: wAddr ? `/follow/addr?address=${encodeURIComponent(wAddr)}&chain=${encodeURIComponent(tok.chain)}` : '',
          action: wAction,
          inflow: typeof wAmt === 'number' && wAmt > 0 ? formatCompactUsd(wAmt) : compact(String(wAmt || '')),
          ts: wTs,
          age: wTs ? formatAgeFromTimestamp(wTs) : ''
        });
      }
      const inflowVal = raw.inflow_usd ?? raw.net_inflow ?? raw.signal_amount ?? '';
      const valStr = typeof inflowVal === 'number' && inflowVal !== 0
        ? ((inflowVal < 0 ? '-' : '+') + formatCompactUsd(Math.abs(inflowVal)))
        : (compact(String(inflowVal || '')) || tok.value);
      out.push({
        ...tok,
        kind: wallets.length ? 'monitor' : 'token',
        value: valStr,
        down: valStr ? valStr.startsWith('-') : tok.down,
        strategyGroup: compact(raw.signal_type || raw.strategy || raw.group_name || raw.tag || raw.action_wallet_type || ''),
        wallets
      });
    }
    return out;
  }

  function parseAveTrackPayload(payload, chainHint = 'solana', baseOrigin = 'https://ave.ai') {
    const arr = extractRecordsFromAvePayload(payload);
    const out = [];
    const seen = new Set();
    for (const raw of arr) {
      if (!raw || typeof raw !== 'object') continue;
      const { actKey, sideText: resolvedSideText } = resolveAveRecordAction(raw);
      const side = actKey === 'transfer_in' || actKey === 'transfer_out' ? 'transfer' : actKey;

      const hasSwapLegs = Boolean(
        (raw.from_address && raw.to_address)
        || raw.from_symbol || raw.to_symbol
      );
      const wAddr = String(
        raw.maker_address || raw.wallet_address || raw.walletAddress || raw.maker
        || raw.user_address || (!hasSwapLegs ? raw.from_address : '') || raw.address || ''
      ).trim();
      if (wAddr) knownTrackedWallets.add(/^0x/i.test(wAddr) ? wAddr.toLowerCase() : wAddr);

      let tokSrc = raw;
      const hasExplicitTok = Boolean(
        raw.token_address || raw.tokenAddress || raw.address || (typeof raw.token === 'string' && raw.token)
        || raw.contract || raw.ca || raw.base_address || raw.baseAddress || raw.mint
        || raw.target_token || raw.href || raw.url || raw.token_info || raw.base_token || raw.tokenInfo
      );
      if (!hasExplicitTok && hasSwapLegs) {
        const isBuySwap = actKey === 'buy';
        const isSellSwap = actKey === 'sell';
        const tokAddr = isSellSwap ? (raw.from_address || raw.to_address) : (isBuySwap ? (raw.to_address || raw.from_address) : (raw.to_address || raw.from_address));
        const tokSym = isSellSwap ? (raw.from_symbol || raw.to_symbol) : (isBuySwap ? (raw.to_symbol || raw.from_symbol) : (raw.to_symbol || raw.from_symbol));
        const tokLogo = isSellSwap ? (raw.from_logo || raw.to_logo) : (isBuySwap ? (raw.to_logo || raw.from_logo) : (raw.to_logo || raw.from_logo));
        const tokPrice = isSellSwap ? raw.from_price_usd : (isBuySwap ? raw.to_price_usd : undefined);
        if (tokAddr) {
          tokSrc = {
            ...raw,
            token_address: tokAddr,
            symbol: tokSym || raw.symbol || '',
            logo_url: tokLogo || raw.logo_url || '',
            ...(tokPrice != null ? { current_price_usd: tokPrice } : {})
          };
        }
      }

      const tok = normalizeAveTokenRecord(tokSrc, chainHint, baseOrigin);
      if (!tok?.address && !tok?.href) continue;
      const itemChain = tok?.chain || normalizeAveChainKey(raw.chain || raw.chain_name || raw.chainId || chainHint) || 'solana';
      const unit = unitForAveChain(itemChain) || 'SOL';

      const inlineRemark = compact(raw.address_remark || raw.maker_alias || raw.wallet_alias || raw.remark || raw.wallet_name || raw.walletName || raw.alias || raw.label || '');
      if (wAddr && inlineRemark) rememberAveWalletRemark(itemChain, wAddr, inlineRemark);
      const remark = inlineRemark || lookupAveWalletRemark(itemChain, wAddr) || shortAddr(wAddr) || 'Wallet';
      const wAvatar = unwrapImgUrl(raw.wallet_avatar || raw.user_avatar || raw.wallet_logo || raw.maker_logo || raw.avatar || '', baseOrigin)?.src || '';

      let swapNativeAmt = NaN;
      let swapNativeSym = '';
      let swapUsdAmt = NaN;
      if (hasSwapLegs) {
        if (actKey === 'buy' && raw.from_amount != null) {
          const n = Number(raw.from_amount);
          if (Number.isFinite(n) && n > 0) {
            swapNativeSym = String(raw.from_symbol || '').trim().toUpperCase();
            const allowed = acceptedUnitsForAveChain(itemChain);
            if (!allowed || !swapNativeSym || allowed.has(swapNativeSym)) {
              swapNativeAmt = n;
            }
            const pUsd = Number(raw.from_price_usd);
            if (Number.isFinite(pUsd) && pUsd > 0) swapUsdAmt = n * pUsd;
          }
        } else if (actKey === 'sell' && raw.to_amount != null) {
          const n = Number(raw.to_amount);
          if (Number.isFinite(n) && n > 0) {
            swapNativeSym = String(raw.to_symbol || '').trim().toUpperCase();
            const allowed = acceptedUnitsForAveChain(itemChain);
            if (!allowed || !swapNativeSym || allowed.has(swapNativeSym)) {
              swapNativeAmt = n;
            }
            const pUsd = Number(raw.to_price_usd);
            if (Number.isFinite(pUsd) && pUsd > 0) swapUsdAmt = n * pUsd;
          }
        }
      }

      const rawNative = Number(raw.native_amount ?? raw.amount_native ?? raw.sol_amount ?? raw.eth_amount ?? raw.bnb_amount ?? swapNativeAmt);
      const rawUsd = Number(raw.amount_usd ?? raw.usd_amount ?? raw.value_usd ?? raw.volume_usd ?? swapUsdAmt);
      let amount = '';
      let nativeAmount = null;
      const effectiveUnit = swapNativeSym || unit;
      if (Number.isFinite(rawNative) && rawNative > 0) {
        nativeAmount = rawNative;
        const fmt = rawNative >= 100 ? rawNative.toFixed(1) : rawNative >= 1 ? rawNative.toFixed(2) : rawNative.toPrecision(3);
        amount = fmt.replace(/\.0+$/, '') + ' ' + effectiveUnit;
      } else if (Number.isFinite(rawUsd) && rawUsd > 0) {
        amount = formatCompactUsd(rawUsd);
      } else if (raw.amount !== undefined && raw.amount !== null && String(raw.amount).trim()) {
        amount = compact(String(raw.amount));
        nativeAmount = parseTrackNativeAmount(amount);
      } else {
        amount = '—';
      }

      const ts = parseAveTimestampMs(raw.tx_time ?? raw.block_time ?? raw.timestamp ?? raw.created_at ?? raw.time ?? raw.ts ?? 0);
      const age = ts ? formatAgeFromTimestamp(ts) : '';
      const timeStr = ts ? new Date(ts).toTimeString().slice(0, 8) : '';
      const pnlNum = Number(raw.pnl_usd ?? raw.pnl);
      const pnl = Number.isFinite(pnlNum) && pnlNum !== 0
        ? ((pnlNum < 0 ? '-' : '+') + formatCompactUsd(Math.abs(pnlNum)))
        : (typeof raw.pnl === 'string' ? compact(raw.pnl) : '');

      const sideText = resolvedSideText || (
        actKey === 'sell' ? '卖出'
          : actKey === 'transfer_in' ? '转入'
          : actKey === 'transfer_out' ? '转出'
          : actKey === 'transfer' ? '转账'
          : actKey === 'buy' ? '买入'
          : (compact(String(raw.sideText || raw.side || raw.action || raw.type || '')) || '—')
      );

      const card = {
        kind: 'track',
        side,
        dir: actKey,
        down: side === 'sell',
        sideText,
        chain: itemChain,
        address: tok?.address || '',
        symbol: tok?.symbol || 'TOKEN',
        href: tok?.href || '',
        avatar: tok?.avatar || '',
        ...(tok?.launchpad ? { launchpad: tok.launchpad } : {}),
        ...(tok?.launchpadIcon ? { launchpadIcon: tok.launchpadIcon } : {}),
        mc: tok?.mc || '',
        ...(tok?.mcNum > 0 ? { mcNum: tok.mcNum } : {}),
        ...(tok?.price ? { price: tok.price } : {}),
        ...(tok?.priceNum > 0 ? { priceNum: tok.priceNum } : {}),
        ...(tok?.pct5m ? { pct5m: tok.pct5m } : {}),
        ...(tok?.pct1h ? { pct1h: tok.pct1h } : {}),
        ...(tok?.pct24h ? { pct24h: tok.pct24h } : {}),
        ...(tok?.pct ? { pct: tok.pct } : {}),
        ...(tok?.pcts ? { pcts: tok.pcts } : {}),
        maker: remark,
        walletAddress: wAddr,
        walletAvatar: wAvatar,
        makerHref: wAddr ? `/follow/addr?address=${encodeURIComponent(wAddr)}&chain=${encodeURIComponent(itemChain)}` : '',
        amount,
        nativeAmount,
        nativeUnit: effectiveUnit,
        pnl,
        pnlDown: pnl.startsWith('-'),
        txHash: String(raw.tx_hash || raw.hash || raw.txHash || ''),
        ts,
        age,
        time: timeStr
      };
      const enrichedCard = applyRememberedTokenMeta(card);
      const k = getStreamItemKey(enrichedCard);
      if (k && seen.has(k)) continue;
      if (k) seen.add(k);
      out.push(enrichedCard);
    }
    return out;
  }

  function aggregateAveMonitorTokens(trackRows) {
    const rows = Array.isArray(trackRows) ? trackRows : [];
    const byToken = new Map();
    for (const r of rows) {
      if (!r || !r.href) continue;
      const key = r.href;
      let group = byToken.get(key);
      if (!group) {
        group = {
          kind: 'monitor',
          title: r.symbol || 'TOKEN',
          symbol: r.symbol || 'TOKEN',
          address: r.address || '',
          chain: r.chain || 'solana',
          href: r.href,
          avatar: r.avatar || '',
          ...(r.launchpad ? { launchpad: r.launchpad } : {}),
          ...(r.launchpadIcon ? { launchpadIcon: r.launchpadIcon } : {}),
          mc: r.mc || '',
          ...(r.price ? { price: r.price } : {}),
          ...(r.priceNum > 0 ? { priceNum: r.priceNum } : {}),
          pct: '',
          pct5m: '',
          pct1h: '',
          pct24h: '',
          value: '',
          down: false,
          ts: r.ts || 0,
          age: r.age || '',
          wallets: []
        };
        byToken.set(key, group);
      }
      if (r.ts > group.ts) {
        group.ts = r.ts;
        group.age = r.age || group.age;
      }
      if (group.wallets.length < 6) {
        const wAct = r.dir || r.side || '';
        group.wallets.push({
          address: r.walletAddress || '',
          remark: r.maker || lookupAveWalletRemark(r.chain, r.walletAddress) || shortAddr(r.walletAddress),
          avatar: r.walletAvatar || '',
          href: r.makerHref || '',
          action: wAct === 'sell' ? 'Sell'
            : wAct === 'transfer_in' ? 'In'
            : wAct === 'transfer_out' ? 'Out'
            : wAct === 'transfer' ? 'Transfer'
            : wAct === 'buy' ? 'Buy'
            : '',
          inflow: r.amount && r.amount !== '—' ? r.amount : '',
          ts: r.ts || 0,
          age: r.age || ''
        });
      }
    }
    return [...byToken.values()].map(applyRememberedTokenMeta);
  }

  function normalizeSocialMediaList(raw, baseOrigin = 'https://ave.ai') {
    const images = [];
    const seenImg = new Set();
    const media = [];
    let video = null;

    const addImage = rawUrl => {
      const src = unwrapImgUrl(rawUrl, baseOrigin)?.src || '';
      if (!src || seenImg.has(src)) return;
      seenImg.add(src);
      if (images.length < 4) images.push(src);
    };

    const pickBestVideoVariant = variants => {
      if (!Array.isArray(variants)) return '';
      let best = '';
      let bestBitrate = -1;
      for (const v of variants) {
        if (!v || typeof v !== 'object') continue;
        const u = sanitizeHttpUrl(v.url || '', baseOrigin);
        if (!u) continue;
        const ct = String(v.content_type || v.contentType || '').toLowerCase();
        const br = Number(v.bitrate || 0) || 0;
        if (!best || (ct.includes('mp4') && br >= bestBitrate)) {
          best = u;
          bestBitrate = ct.includes('mp4') ? br : bestBitrate;
        }
      }
      return best;
    };

    const rawMediaSources = [
      raw.medias,
      raw.media,
      raw.media_list,
      raw.attachments,
      raw.extended_entities?.media,
      raw.entities?.media
    ];
    for (const srcList of rawMediaSources) {
      if (!Array.isArray(srcList)) continue;
      for (const m of srcList) {
        if (typeof m === 'string') {
          addImage(m);
          const normImg = unwrapImgUrl(m, baseOrigin)?.src || '';
          if (normImg && media.length < 4) media.push({ type: 'image', url: normImg, poster: normImg, duration: 0 });
          continue;
        }
        if (!m || typeof m !== 'object') continue;
        const mType = String(m.type || m.media_type || m.kind || '').toLowerCase();
        const poster = unwrapImgUrl(m.media_url_https || m.media_url || m.poster || m.thumb || m.thumbnail || m.cover || m.image || '', baseOrigin)?.src || '';
        const variantUrl = pickBestVideoVariant(m.video_info?.variants || m.variants);
        const directVideoUrl = sanitizeHttpUrl(m.video_url || m.videoUrl || (mType.includes('video') || mType.includes('gif') ? (m.url || m.src || '') : ''), baseOrigin);
        if (mType.includes('video') || mType === 'animated_gif' || mType === 'gif' || variantUrl || directVideoUrl) {
          const vUrl = variantUrl || directVideoUrl || '';
          const type = (mType === 'animated_gif' || mType === 'gif') ? 'gif' : 'video';
          const dur = Number(m.duration || m.duration_ms || m.video_info?.duration_millis || 0) || 0;
          if (!video && (vUrl || poster)) {
            video = { url: vUrl, poster: poster || unwrapImgUrl(raw.video_cover || raw.poster || '', baseOrigin)?.src || '', duration: dur };
          }
          if (media.length < 4 && (vUrl || poster)) {
            media.push({ type, url: vUrl || poster, poster, duration: dur });
          }
          if (poster) addImage(poster);
        } else {
          const imgUrl = unwrapImgUrl(m.media_url_https || m.media_url || m.url || m.src || m.image || m.thumb || '', baseOrigin)?.src || '';
          if (imgUrl) {
            addImage(imgUrl);
            if (media.length < 4) media.push({ type: 'image', url: imgUrl, poster: imgUrl, duration: 0 });
          }
        }
      }
    }

    for (const imgArr of [raw.images, raw.image_urls, raw.pics, raw.photos]) {
      if (!Array.isArray(imgArr)) continue;
      for (const entry of imgArr) {
        const rawU = typeof entry === 'string' ? entry : (entry?.url || entry?.src || entry?.media_url_https || entry?.media_url || '');
        addImage(rawU);
        const cleanU = unwrapImgUrl(rawU, baseOrigin)?.src || '';
        if (cleanU && media.length < 4 && !media.some(x => x.url === cleanU)) {
          media.push({ type: 'image', url: cleanU, poster: cleanU, duration: 0 });
        }
      }
    }

    const rawVideo = raw.video && typeof raw.video === 'object' ? raw.video : null;
    const topVideoUrl = sanitizeHttpUrl(rawVideo?.url || rawVideo?.src || raw.video_url || raw.videoUrl || (typeof raw.video === 'string' ? raw.video : ''), baseOrigin);
    const topVideoPoster = unwrapImgUrl(rawVideo?.poster || rawVideo?.thumb || raw.video_cover || raw.poster || raw.thumb || '', baseOrigin)?.src || '';
    if (!video && (topVideoUrl || topVideoPoster)) {
      video = { url: topVideoUrl, poster: topVideoPoster, duration: Number(rawVideo?.duration || 0) || 0 };
    }

    for (const singleImg of [raw.media_url, raw.mediaUrl, raw.image, raw.cover, raw.pic]) {
      if (singleImg) addImage(singleImg);
    }

    const mediaUrl = images[0] || video?.poster || '';
    return { images, media, video, mediaUrl };
  }

  function extractSocialLinkCard(raw, baseOrigin = 'https://ave.ai', selfTweetUrl = '') {
    const direct = raw.linkCard || raw.link_card || raw.card || raw.link_preview || raw.linkPreview || raw.preview || raw.og || raw.url_card || null;
    if (direct && typeof direct === 'object') {
      const card = sanitizeSocialLinkCard(direct, baseOrigin);
      if (card) return card;
    }
    const urlLists = [raw.urls, raw.entities?.urls];
    for (const list of urlLists) {
      if (!Array.isArray(list)) continue;
      for (const u of list) {
        if (!u || typeof u !== 'object') continue;
        const candUrl = sanitizeHttpUrl(u.expanded_url || u.expandedUrl || u.url || '', baseOrigin);
        if (!candUrl) continue;
        const hasCardMeta = Boolean(u.title || u.description || u.image || u.thumbnail);
        const isSameTweet = selfTweetUrl && candUrl === selfTweetUrl;
        const isBareSocialUrl = /^https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/[^/]+\/status\/\d+/i.test(candUrl);
        if (!hasCardMeta && (isSameTweet || isBareSocialUrl)) continue;
        if (hasCardMeta || !isBareSocialUrl) {
          const card = sanitizeSocialLinkCard({ ...u, url: candUrl }, baseOrigin);
          if (card && (card.title || card.description || card.image || !isBareSocialUrl)) return card;
        }
      }
    }
    return null;
  }

  function normalizeSocialNestedRecord(subRaw, baseOrigin = 'https://ave.ai') {
    if (!subRaw || typeof subRaw !== 'object') return null;
    const subAuthorObj = (subRaw.author && typeof subRaw.author === 'object')
      ? subRaw.author
      : ((subRaw.user && typeof subRaw.user === 'object') ? subRaw.user : null);
    const author = compact(
      (typeof subRaw.author === 'string' ? subRaw.author : '')
      || subAuthorObj?.name || subAuthorObj?.nickname || subRaw.author_name || subRaw.user_name || subRaw.nickname || subRaw.name || ''
    );
    const handleRaw = compact(subRaw.handle || subRaw.screen_name || subRaw.username || subAuthorObj?.username || subAuthorObj?.screen_name || '');
    const handle = handleRaw ? (handleRaw.startsWith('@') ? handleRaw : '@' + handleRaw) : '';
    const authorAvatar = unwrapImgUrl(subRaw.avatar || subRaw.author_avatar || subRaw.profile_image_url || subAuthorObj?.profile_pic || subAuthorObj?.avatar || '', baseOrigin)?.src || '';
    const verified = Boolean(subRaw.verified || subRaw.is_verified || subRaw.blue_verified || subAuthorObj?.verified || subAuthorObj?.is_verified || subAuthorObj?.is_blue_verified);
    const body = compact(subRaw.content || subRaw.text || subRaw.body || subRaw.message || subRaw.title || '');
    const rawTrans = compact(
      subRaw.translation || subRaw.translated_text || subRaw.translate
      || (isZh() ? (subRaw.content_zh || subRaw.text_zh || subRaw.bodyZh) : (subRaw.content_en || subRaw.text_en || subRaw.bodyEn))
      || subRaw.content_zh || subRaw.content_en || ''
    );
    const translation = (rawTrans && rawTrans !== body) ? rawTrans : '';
    const tweetUrl = sanitizeHttpUrl(subRaw.tweet_url || subRaw.post_url || subRaw.url || subRaw.link || '', baseOrigin);
    const { images, media, video, mediaUrl } = normalizeSocialMediaList(subRaw, baseOrigin);
    const linkCard = extractSocialLinkCard(subRaw, baseOrigin, tweetUrl);
    const ts = parseAveTimestampMs(subRaw.created_at ?? subRaw.action_at ?? subRaw.publish_time ?? subRaw.timestamp ?? subRaw.time ?? 0);
    if (!author && !handle && !body && !mediaUrl && !images.length && !linkCard) return null;
    return {
      author,
      handle,
      authorAvatar,
      verified,
      body,
      text: body,
      translation,
      images,
      media,
      ...(video ? { video } : {}),
      mediaUrl,
      ...(linkCard ? { linkCard } : {}),
      tweetUrl,
      ts,
      age: ts ? formatAgeFromTimestamp(ts) : compact(subRaw.age || '')
    };
  }

  function parseAveSocialPayload(payload, baseOrigin = 'https://ave.ai') {
    const arr = extractRecordsFromAvePayload(payload);
    const out = [];
    const seen = new Set();
    for (const raw of arr) {
      if (!raw || typeof raw !== 'object') continue;
      const authorObj = (raw.author && typeof raw.author === 'object')
        ? raw.author
        : ((raw.channel && typeof raw.channel === 'object')
          ? raw.channel
          : ((raw.user && typeof raw.user === 'object') ? raw.user : null));
      const author = compact(
        (typeof raw.author === 'string' ? raw.author : '')
        || authorObj?.name || authorObj?.nickname || raw.author_name || raw.user_name || raw.nickname || raw.channel_name || raw.name || ''
      ) || 'Feed';
      const handleRaw = compact(raw.handle || raw.screen_name || raw.username || authorObj?.username || authorObj?.screen_name || raw.source || authorObj?.source || '');
      const handle = handleRaw ? (handleRaw.startsWith('@') ? handleRaw : '@' + handleRaw) : '';
      const rawTitle = compact(raw.title || '');
      const rawBody = compact(raw.content || raw.text || raw.body || raw.message || '');
      const body = rawBody || rawTitle;
      const quoted = normalizeSocialNestedRecord(
        raw.quoted_tweet || raw.quotedTweet || raw.quoted_post || raw.quote || raw.quoted || raw.retweeted_tweet || raw.retweeted_status,
        baseOrigin
      );
      const replyTo = normalizeSocialNestedRecord(
        raw.replied_tweet || raw.reply_to_post || raw.replyTo || raw.reply_to || raw.parent_post,
        baseOrigin
      );
      const tweetUrl = sanitizeHttpUrl(raw.tweet_url || raw.post_url || raw.url || raw.link || authorObj?.channel_url || '', baseOrigin);
      const { images, media, video, mediaUrl } = normalizeSocialMediaList(raw, baseOrigin);
      const linkCard = extractSocialLinkCard(raw, baseOrigin, tweetUrl);
      if (!body && !quoted && !mediaUrl && !images.length && !linkCard) continue;

      const authorAvatar = unwrapImgUrl(raw.avatar || raw.author_avatar || raw.profile_image_url || authorObj?.profile_pic || authorObj?.avatar || '', baseOrigin)?.src || '';
      const verified = Boolean(
        raw.verified || raw.is_verified || raw.blue_verified || raw.isBlueVerified
        || authorObj?.verified || authorObj?.is_verified || authorObj?.is_blue_verified
        || authorObj?.verification?.verified_type
      );
      const rawTrans = compact(
        raw.translation || raw.translated_text || raw.translate
        || (isZh() ? (raw.content_zh || raw.text_zh || raw.bodyZh) : (raw.content_en || raw.text_en || raw.bodyEn))
        || raw.content_zh || raw.content_en || ''
      );
      const translation = (rawTrans && rawTrans !== body) ? rawTrans : '';
      const ts = parseAveTimestampMs(raw.created_at ?? raw.action_at ?? raw.publish_time ?? raw.timestamp ?? raw.time ?? 0);
      const tokensRaw = Array.isArray(raw.tokens)
        ? raw.tokens
        : (Array.isArray(raw.related_tokens)
          ? raw.related_tokens
          : (Array.isArray(raw.token_mentions)
            ? raw.token_mentions
            : (Array.isArray(raw.mentioned_ca)
              ? raw.mentioned_ca
              : (Array.isArray(raw.telegram?.tokens?.addresses) ? raw.telegram.tokens.addresses : []))));
      const tokens = tokensRaw
        .map(t => normalizeAveTokenRecord(t, 'solana', baseOrigin))
        .filter(Boolean)
        .map(applyRememberedTokenMeta)
        .slice(0, 6);
      const inferredAction = raw.action || raw.post_type || raw.type_label
        || (raw.retweeted_tweet || raw.retweeted_status || raw.is_retweet ? 'Retweet'
          : (quoted || raw.is_quote ? 'Quote'
            : (replyTo || raw.is_reply ? 'Reply' : '')))
        || (typeof raw.type === 'string' ? raw.type : '')
        || raw.source || authorObj?.source || '';
      const nativeCardHtml = typeof raw.nativeCardHtml === 'string' ? sanitizeSocialHtmlString(raw.nativeCardHtml) : '';

      const item = {
        kind: 'twitter',
        docId: String(raw.id || raw.doc_id || raw.post_id || raw.msg_id || raw.tweet_id || raw.TweetId || ''),
        source: String(raw.source || authorObj?.source || raw.platform || 'twitter').toLowerCase(),
        featured: Boolean(raw.featured || raw.is_featured || raw.recommend),
        following: Boolean(raw.following || raw.is_following || raw.is_fav),
        author,
        handle,
        authorAvatar,
        verified,
        action: compact(inferredAction),
        ...(rawTitle && rawBody && rawTitle !== rawBody ? { postTitle: rawTitle } : {}),
        body,
        ...(translation ? { translation } : {}),
        images,
        media,
        ...(video ? { video } : {}),
        mediaUrl,
        ...(linkCard ? { linkCard } : {}),
        ...(quoted ? { quoted } : {}),
        ...(replyTo ? { replyTo } : {}),
        ...(nativeCardHtml ? { nativeCardHtml } : {}),
        tweetUrl,
        href: tokens[0]?.href || '',
        ts,
        age: ts ? formatAgeFromTimestamp(ts) : '',
        tokens
      };
      const k = getStreamItemKey(item);
      if (k && seen.has(k)) continue;
      if (k) seen.add(k);
      out.push(item);
    }
    return out;
  }

  function readRecentStorage() {
    try {
      if (typeof localStorage === 'undefined') return [];
      const lsLen = typeof localStorage.length === 'number' ? localStorage.length : -1;
      const now = Date.now();
      if (recentStorageMemo && recentStorageMemo.ls === localStorage && (now - recentStorageMemo.at) < RECENT_LS_MEMO_TTL_MS && recentStorageMemo.lsLen === lsLen) {
        return recentStorageMemo.items;
      }
      const raw = localStorage.getItem(RECENT_LS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      const items = Array.isArray(parsed) ? sanitizeCachedFeedItems('all:recent', parsed) : [];
      recentStorageMemo = { ls: localStorage, at: now, lsLen, items };
      return items;
    } catch {
      return [];
    }
  }

  function writeRecentStorage(list) {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(RECENT_LS_KEY, JSON.stringify((list || []).slice(0, 40)));
      invalidateRecentStorageMemo();
    } catch {}
  }

  function isExcludedTokenDomEl(el) {
    if (!el || el.nodeType !== 1) return true;
    if (isExcludedChromeEl(el)) return true;
    if (el.closest?.('[data-xxav-header-24h], [data-xxav-history-bar], [data-xxav-token-bar], [class*="history"], [class*="token-history"], [style*="--token-history-height"]')) return true;
    return false;
  }

  function readCleanDomText(node, depth = 0) {
    if (!node || depth > 12) return '';
    if (node.nodeType === 3) return node.nodeValue || node.textContent || '';
    if (node.nodeType !== 1) return '';
    if (isExcludedTokenDomEl(node) || !isNodeVisible(node)) return '';
    if (node.matches?.('.ave-table-on-page, .el-table-v2, table, iframe')) return '';
    const kids = node.childNodes;
    if (!kids || !kids.length) return node.textContent || '';
    let out = '';
    for (const ch of kids) {
      const part = readCleanDomText(ch, depth + 1);
      if (part) out += ' ' + part;
    }
    return out;
  }

  function findTokenHeaderContainer(doc, anchorEl) {
    if (anchorEl) {
      let cur = anchorEl;
      for (let i = 0; i < 5 && cur; i++) {
        const parent = cur.parentElement;
        if (!parent || parent.tagName === 'MAIN' || parent.tagName === 'BODY' || isExcludedTokenDomEl(parent)) break;
        if (parent.querySelector?.('.ave-table-on-page, .el-table-v2, table, iframe')) break;
        const tLen = compact(readCleanDomText(parent)).length;
        if (tLen > 900) break;
        cur = parent;
      }
      if (cur && !isExcludedTokenDomEl(cur)) return cur;
    }
    const candidates = doc.querySelectorAll?.('main div.info.flex, main [class*="token-info"], main [class*="token-header"], main [class*="coin-info"], [class*="token-info"], [class*="token-header"]') || [];
    for (const el of candidates) {
      if (isExcludedTokenDomEl(el) || !isNodeVisible(el)) continue;
      if (el.querySelector?.('.ave-table-on-page, .el-table-v2, table, iframe')) continue;
      return el;
    }
    return null;
  }

  let cachedDomHeaderRef = null;

  function readCurrentTokenDomMeta(doc, fallbackAddr = '') {
    if (!doc) return {};
    const curPath = typeof location !== 'undefined' ? (location.pathname || '') : '';
    let h1 = null;
    if (
      cachedDomHeaderRef
      && cachedDomHeaderRef.doc === doc
      && cachedDomHeaderRef.path === curPath
      && cachedDomHeaderRef.h1?.isConnected !== false
    ) {
      h1 = cachedDomHeaderRef.h1;
    } else {
      const h1Candidates = doc.querySelectorAll?.('main h1, .token-name, [class*="token-symbol"], .tokenName1, .tokenName2') || [];
      for (const el of h1Candidates) {
        if (isExcludedTokenDomEl(el) || !isNodeVisible(el)) continue;
        if (leafTxt(el)) {
          h1 = el;
          break;
        }
      }
      if (!h1) {
        const single = doc.querySelector?.('main h1, .token-name, [class*="token-symbol"], .tokenName1, .tokenName2');
        if (single && !isExcludedTokenDomEl(single) && isNodeVisible(single)) h1 = single;
      }
    }
    let title = leafTxt(h1);
    if (title && title.length > 64) {
      title = title.replace(/\s+\$[\d.,]+.*$/i, '').trim().slice(0, 64).trim();
    }
    if (!title && typeof doc.title === 'string') {
      const m = doc.title.match(/^([A-Za-z0-9$._-]{1,20})\b/);
      if (m && !/^ave/i.test(m[1])) title = m[1];
    }
    if (!title && fallbackAddr) title = shortAddr(fallbackAddr);

    let avatar = '';
    const imgCandidates = doc.querySelectorAll?.('main img[src*="logo"], main img[src*="token"], main h1 img') || [];
    for (const img of imgCandidates) {
      if (isExcludedTokenDomEl(img) || !isNodeVisible(img)) continue;
      const src = sanitizeHttpUrl(img.getAttribute?.('src') || img.src || '');
      if (src) {
        avatar = src;
        break;
      }
    }
    if (!avatar) {
      const singleImg = doc.querySelector?.('main img[src*="logo"], main img[src*="token"], main h1 img');
      if (singleImg && !isExcludedTokenDomEl(singleImg) && isNodeVisible(singleImg)) {
        avatar = sanitizeHttpUrl(singleImg.getAttribute?.('src') || singleImg.src || '');
      }
    }

    let mc = '';
    let price = '';
    let priceNum = 0;
    let pct5m = '';
    let pct1h = '';
    let pct24h = '';
    const tightHeader = (
      cachedDomHeaderRef
      && cachedDomHeaderRef.doc === doc
      && cachedDomHeaderRef.path === curPath
      && cachedDomHeaderRef.headerRoot?.isConnected !== false
    ) ? cachedDomHeaderRef.headerRoot : findTokenHeaderContainer(doc, h1);
    const headerRoot = tightHeader || doc.querySelector?.('main');
    if (h1 || tightHeader) {
      cachedDomHeaderRef = { doc, path: curPath, h1, headerRoot: tightHeader || null };
    }
    if (headerRoot && !isExcludedTokenDomEl(headerRoot)) {
      const headerTxt = compact(readCleanDomText(headerRoot));
      const mcLabeled = headerTxt.match(/(?:Market\s*Cap|Mkt\s*Cap|MCap|MC|市值|流通市值)\s*[:：]?\s*(\$\s*\d[\d,]*(?:\.\d+)?\s*[KMBT]?)/i);
      if (mcLabeled) {
        mc = mcLabeled[1].replace(/\s+/g, '');
      }
      const priceEl = headerRoot.querySelector?.('[class*="price"]:not([class*="change"]):not([class*="pct"])');
      if (priceEl && !isExcludedTokenDomEl(priceEl) && isNodeVisible(priceEl)) {
        const pt = compact(readSubscriptAwareDomText(priceEl));
        const pm = pt.match(/\$\s*0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+|\$\s*\d[\d,]*(?:\.\d+)?/);
        if (pm) {
          const pn = parseUsdPriceNumber(pm[0]);
          if (Number.isFinite(pn) && pn > 0) {
            priceNum = pn;
            price = formatCompactPriceUsd(pn);
          }
        }
      }
      if (!price) {
        const subHeaderTxt = compact(readSubscriptAwareDomText(headerRoot));
        const pLab = subHeaderTxt.match(/(?:Price|价格|现价)\s*[:：]?\s*(\$\s*0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+|\$\s*\d[\d,]*(?:\.\d+)?)/i)
          || subHeaderTxt.match(/(\$\s*0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+)/);
        if (pLab) {
          const pn = parseUsdPriceNumber(pLab[1] || pLab[0]);
          if (Number.isFinite(pn) && pn > 0) {
            priceNum = pn;
            price = formatCompactPriceUsd(pn);
          }
        }
      }
      const p5Lab = headerTxt.match(/(?:5m|5分)\s*[:：]?\s*([+-]?\d[\d,]*(?:\.\d+)?\s*%)/i);
      if (p5Lab) {
        const n = parsePctValue(p5Lab[1]);
        if (n !== null) pct5m = formatPctValue(n);
      }
      const p1Lab = headerTxt.match(/(?:1h|1小时)\s*[:：]?\s*([+-]?\d[\d,]*(?:\.\d+)?\s*%)/i);
      if (p1Lab) {
        const n = parsePctValue(p1Lab[1]);
        if (n !== null) pct1h = formatPctValue(n);
      }
      const pctLabeled = headerTxt.match(/(?:24h(?:\s*(?:chg|change|涨跌))?|24小时|涨跌幅)\s*[:：]?\s*([+-]?\d[\d,]*(?:\.\d+)?\s*%)/i)
        || headerTxt.match(/([+-]?\d[\d,]*(?:\.\d+)?\s*%)\s*(?:\(?\s*24h\s*\)?)/i);
      if (pctLabeled) {
        const parsedPct = parsePctValue(pctLabeled[1]);
        if (parsedPct !== null) pct24h = formatPctValue(parsedPct);
      }

      if (!mc || !pct24h || !pct5m || !pct1h) {
        const nodes = headerRoot.querySelectorAll?.('span, div, p, strong, em') || [];
        for (const el of nodes) {
          if (isExcludedTokenDomEl(el) || !isNodeVisible(el)) continue;
          if (el.closest?.('.ave-table-on-page, .el-table-v2, table, iframe')) continue;
          const t = compact(readCleanDomText(el));
          if (!t || t.length > 64) continue;
          if (!mc && /^(?:Market\s*Cap|Mkt\s*Cap|MCap|MC|市值|流通市值)$/i.test(t)) {
            const sibTxt = compact(readCleanDomText(el.nextElementSibling || el.parentElement));
            const m = sibTxt.match(/\$\s*\d[\d,]*(?:\.\d+)?\s*[KMBT]?/i);
            if (m) mc = m[0].replace(/\s+/g, '');
          }
          if (!pct5m && /^(?:5m|5分)$/i.test(t)) {
            const sibTxt = compact(readCleanDomText(el.nextElementSibling || el.parentElement));
            const m = sibTxt.match(/[+-]?\d[\d,]*(?:\.\d+)?\s*%/);
            if (m) { const pNum = parsePctValue(m[0]); if (pNum !== null) pct5m = formatPctValue(pNum); }
          }
          if (!pct1h && /^(?:1h|1小时)$/i.test(t)) {
            const sibTxt = compact(readCleanDomText(el.nextElementSibling || el.parentElement));
            const m = sibTxt.match(/[+-]?\d[\d,]*(?:\.\d+)?\s*%/);
            if (m) { const pNum = parsePctValue(m[0]); if (pNum !== null) pct1h = formatPctValue(pNum); }
          }
          if (!pct24h && /^(?:24h|24小时|涨跌|24h\s*Chg)$/i.test(t)) {
            const sibTxt = compact(readCleanDomText(el.nextElementSibling || el.parentElement));
            const m = sibTxt.match(/[+-]?\d[\d,]*(?:\.\d+)?\s*%/);
            if (m) {
              const pNum = parsePctValue(m[0]);
              if (pNum !== null) pct24h = formatPctValue(pNum);
            }
          }
          if (!pct24h && tightHeader) {
            const cls = typeof el.className === 'string' ? el.className : '';
            if (/(?:24h|change|chg|pct|percent)/i.test(cls) && !/\b(?:1m|5m|15m|1h|4h|6h)\b/i.test(t)) {
              const m = t.match(/^([+-]?\d[\d,]*(?:\.\d+)?\s*%)$/);
              if (m) {
                const pNum = parsePctValue(m[1]);
                if (pNum !== null) pct24h = formatPctValue(pNum);
              }
            }
          }
          if (mc && pct24h && pct5m && pct1h) break;
        }
      }
    }

    return { title, avatar, mc, price, priceNum, pct5m, pct1h, pct24h };
  }

  function recordAveTokenVisit(infoOrHref) {
    const href = typeof infoOrHref === 'string' ? infoOrHref : (infoOrHref?.href || '');
    const parsed = parseAveTokenHref(href);
    if (!parsed.key || !parsed.address) return null;
    const isSamePageToken = typeof location === 'undefined'
      || !location.pathname
      || !/^\/token\//i.test(location.pathname)
      || (parseAveTokenHref(location.pathname).address || '').toLowerCase() === parsed.address.toLowerCase();
    const domMeta = (typeof document !== 'undefined' && isSamePageToken)
      ? readCurrentTokenDomMeta(document, parsed.address)
      : {};
    const infoObj = (infoOrHref && typeof infoOrHref === 'object') ? infoOrHref : {};
    const rawItem = {
      kind: 'token',
      title: pickTokenTitle(infoObj.title || infoObj.symbol, domMeta.title, parsed.address) || shortAddr(parsed.address),
      symbol: pickTokenTitle(infoObj.symbol || infoObj.title, domMeta.title, parsed.address) || shortAddr(parsed.address),
      address: parsed.address,
      chain: parsed.chain,
      href: parsed.href,
      avatar: sanitizeHttpUrl(pickNonEmpty(infoObj.avatar, domMeta.avatar)),
      mc: pickNonEmpty(infoObj.mc, domMeta.mc),
      ...((infoObj.priceNum > 0 || domMeta.priceNum > 0) ? { priceNum: Number(infoObj.priceNum || domMeta.priceNum) } : {}),
      ...(pickNonEmpty(infoObj.price, domMeta.price) ? { price: pickNonEmpty(infoObj.price, domMeta.price) } : {}),
      ...(pickNonEmpty(infoObj.launchpad, domMeta.launchpad) ? { launchpad: pickNonEmpty(infoObj.launchpad, domMeta.launchpad) } : {}),
      ...(pickNonEmpty(infoObj.launchpadIcon, domMeta.launchpadIcon) ? { launchpadIcon: pickNonEmpty(infoObj.launchpadIcon, domMeta.launchpadIcon) } : {}),
      pct5m: pickNonEmpty(infoObj.pct5m ?? infoObj.pcts?.['5m'], domMeta.pct5m),
      pct1h: pickNonEmpty(infoObj.pct1h ?? infoObj.pcts?.['1h'], domMeta.pct1h),
      pct24h: pickNonEmpty(infoObj.pct24h ?? infoObj.pcts?.['24h'], domMeta.pct24h),
      pct: pickNonEmpty(infoObj.pct, pickNonEmpty(infoObj.pct24h, domMeta.pct24h)),
      value: pickNonEmpty(infoObj.value, pickNonEmpty(infoObj.pct, domMeta.pct24h)),
      down: false,
      ts: Date.now(),
      age: '0s'
    };
    rawItem.down = String(rawItem.pct || rawItem.pct24h || '').trim().startsWith('-');
    rememberTokenMeta(rawItem);
    const item = applyRememberedTokenMeta(rawItem);
    const prev = readRecentStorage();
    const next = [item, ...prev.filter(x => parseAveTokenHref(x?.href || '').key !== parsed.key)]
      .slice(0, 40)
      .map(applyRememberedTokenMeta);
    writeRecentStorage(next);
    return next;
  }

  function readAveTokenHistoryBar(doc, chainHint = '') {
    if (!doc) return [];
    const out = [];
    const seen = new Set();
    const links = doc.querySelectorAll?.('a[href*="/token/"]') || [];
    for (const a of links) {
      if (isExcludedChromeEl(a) || !isNodeVisible(a)) continue;
      // Token history strip sits above main workspace (outside .ave-table-on-page) or has compact height
      const inHistoryStrip = Boolean(a.closest?.('[class*="history"], [class*="token-history"], [style*="--token-history-height"]'))
        || ((a.getBoundingClientRect?.().top ?? 999) >= 50 && (a.getBoundingClientRect?.().top ?? 999) <= 104);
      if (!inHistoryStrip) continue;
      const parsed = parseAveTokenHref(a.getAttribute?.('href') || a.href || '', chainHint);
      if (!parsed.key || seen.has(parsed.key)) continue;
      seen.add(parsed.key);
      const label = compact(a.textContent || '');
      const pctM = label.match(/([+-]?\d+(?:\.\d+)?%)/);
      const sym = compact(label.replace(/[+-]?\d+(?:\.\d+)?%/g, '')) || shortAddr(parsed.address);
      const img = a.querySelector?.('img');
      const avatar = img ? sanitizeHttpUrl(img.getAttribute?.('src') || img.src || '') : '';
      const item = {
        kind: 'token',
        title: sym,
        symbol: sym,
        address: parsed.address,
        chain: parsed.chain,
        href: parsed.href,
        avatar,
        mc: '',
        pct: pctM ? pctM[1] : '',
        pct24h: pctM ? pctM[1] : '',
        value: pctM ? pctM[1] : '',
        down: Boolean(pctM && pctM[1].startsWith('-')),
        ts: 0,
        age: ''
      };
      rememberTokenMeta(item);
      out.push(item);
    }
    return out;
  }

  function readAveRecent(doc, chainHint = '') {
    const local = readRecentStorage();
    for (const it of local) rememberTokenMeta(it);
    const strip = readAveTokenHistoryBar(doc, chainHint);
    const histItems = [];
    try {
      if (typeof localStorage !== 'undefined') {
        const rawHist = JSON.parse(localStorage.getItem('searchHistoryList') || '[]');
        if (Array.isArray(rawHist)) {
          for (const row of rawHist) {
            if (!row || row.type !== 'token') continue;
            const addr = String(row.query || row.address || '').trim();
            const ch = normalizeAveChainKey(row.chain || chainHint || 'solana') || 'solana';
            if (!addr || !ch || ch === 'all' || ch === 'auto') continue;
            const href = `/token/${encodeURIComponent(addr)}-${encodeURIComponent(ch)}`;
            const sym = compact(row.text || row.symbol || '') || shortAddr(addr);
            const item = {
              kind: 'token',
              title: sym,
              symbol: sym,
              address: addr,
              chain: ch,
              href,
              avatar: typeof row.icon === 'string' ? sanitizeHttpUrl(row.icon) : '',
              mc: '',
              pct: '',
              pct24h: '',
              value: '',
              down: false,
              ts: Number(row.ts || row.time || 0) || 0,
              age: ''
            };
            rememberTokenMeta(item);
            histItems.push(item);
          }
        }
      }
    } catch {}
    const step1 = appendUniqueTokenItems(local, strip, 40).items;
    return appendUniqueTokenItems(step1, histItems, 40).items.map(applyRememberedTokenMeta);
  }

  function readSubscriptAwareDomText(node, depth = 0) {
    if (!node || depth > 12) return '';
    if (node.nodeType === 3) return node.nodeValue || node.textContent || '';
    if (node.nodeType === 1 && String(node.tagName || '').toUpperCase() === 'SUB') {
      const subTxt = compact(node.textContent || '');
      if (/^\d{1,2}$/.test(subTxt)) return toSubscriptDigits(subTxt);
      return subTxt;
    }
    const kids = node.childNodes;
    if (!kids || !kids.length) return node.textContent || '';
    let out = '';
    for (const ch of kids) {
      out += readSubscriptAwareDomText(ch, depth + 1);
    }
    return out;
  }

  function extractDomRowPrice(row, mcVal = '') {
    if (!row) return { price: '', priceNum: 0 };
    const priceEls = row.querySelectorAll?.('[class*="price"], [data-field*="price"], [data-col*="price"]') || [];
    for (const el of priceEls) {
      const cls = String(el.className || '');
      if (/(?:change|pct|percent|mcap|market)/i.test(cls)) continue;
      const t = compact(readSubscriptAwareDomText(el));
      if (!t || t.includes('%')) continue;
      const m = t.match(/\$\s*0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+|\$\s*\d[\d,]*(?:\.\d+)?/);
      if (m) {
        const pn = parseUsdPriceNumber(m[0]);
        if (Number.isFinite(pn) && pn > 0) {
          return { price: formatCompactPriceUsd(pn), priceNum: pn };
        }
      }
    }
    const subTxt = compact(readSubscriptAwareDomText(row));
    const labeled = subTxt.match(/(?:Price|价格|现价)\s*[:：]?\s*(\$\s*0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+|\$\s*\d[\d,]*(?:\.\d+)?)/i)
      || subTxt.match(/(\$\s*0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+)/);
    if (labeled) {
      const pn = parseUsdPriceNumber(labeled[1] || labeled[0]);
      if (Number.isFinite(pn) && pn > 0) {
        return { price: formatCompactPriceUsd(pn), priceNum: pn };
      }
    }
    const matches = subTxt.match(/\$\s*\d[\d,]*(?:\.\d+)?(?![KMBT%])/gi) || [];
    for (const m of matches) {
      const clean = m.replace(/\s+/g, '');
      if (mcVal && clean === mcVal) continue;
      const pn = parseUsdPriceNumber(clean);
      if (Number.isFinite(pn) && pn > 0 && (pn < 1000 || !mcVal)) {
        return { price: formatCompactPriceUsd(pn), priceNum: pn };
      }
    }
    return { price: '', priceNum: 0 };
  }

  const AVE_DOM_CHAIN_ICON_RE = /^(?:solana|sol|bsc|bnb|ethereum|eth|base|tron|trx|arbitrum|arb|polygon|matic|avalanche|avax|sui|ton|optimism|op|xlayer|okb|sonic|berachain|bera|monad|linea|scroll|zksync|blast|mantle|fantom|cronos|opbnb|chain)$/i;
  const AVE_DOM_LAUNCHPAD_RE = /launchpad|launch[-_]?platform|issue[-_]?platform|lp[-_]?badge|pump|fourmeme|four\.meme|letsbonk|bonk|launchlab|moonshot|believe|bags|boop|clanker|virtuals|zora|sunpump|flap|nadfun|grafun|heaven|jup[-_]?studio|noxa|basemint|torch|apestore|pinksale|mintclub/i;

  function extractDomRowLaunchpad(row, avatarImg = null) {
    if (!row) return { launchpad: '', launchpadIcon: '' };
    const attrHost = row.querySelector?.('[data-launchpad], [data-launch-platform], [data-issue-platform]') || row;
    const rawAttrLp = attrHost?.getAttribute?.('data-launchpad')
      || attrHost?.getAttribute?.('data-launch-platform')
      || attrHost?.getAttribute?.('data-issue-platform')
      || '';
    let launchpad = normalizeLaunchpadSlug(rawAttrLp, false);
    let launchpadIcon = '';

    const searchRoot = (avatarImg?.closest?.('[class*="avatar"], [class*="logo"], [class*="icon"]') || avatarImg?.parentElement || row);
    const imgs = [
      ...(searchRoot?.querySelectorAll?.('img') || []),
      ...(row.querySelectorAll?.('[class*="launchpad"] img, [class*="launch-platform"] img, [class*="issue-platform"] img, [class*="lp-badge"] img, [class*="corner"] img') || [])
    ];
    const seenImgs = new Set();
    for (const img of imgs) {
      if (!img || img === avatarImg || seenImgs.has(img)) continue;
      seenImgs.add(img);
      const rawSrc = img.getAttribute?.('src') || img.src || '';
      const safeSrc = sanitizeLaunchpadIconUrl(rawSrc);
      const alt = String(img.getAttribute?.('alt') || img.alt || '').trim();
      const title = String(img.getAttribute?.('title') || img.title || '').trim();
      const cls = String(img.className || '');
      const parentCls = String(img.parentElement?.className || '');
      if (/\/chains?\//i.test(rawSrc) || /\bchain[-_]?(?:icon|logo|badge)\b/i.test(cls + ' ' + parentCls + ' ' + alt)) continue;
      const fname = rawSrc.match(/\/([^/?#]+?)(?:\.(?:svg|png|webp|jpe?g|gif))?(?:[?#].*)?$/i)?.[1] || '';
      if (AVE_DOM_CHAIN_ICON_RE.test(fname) || AVE_DOM_CHAIN_ICON_RE.test(alt)) continue;
      const combined = [rawSrc, alt, title, cls, parentCls].filter(Boolean).join(' ');
      const inExplicitSlot = Boolean(img.closest?.('[class*="launchpad"], [class*="launch-platform"], [class*="issue-platform"], [class*="lp-badge"], [data-launchpad], [data-launch-platform], [data-issue-platform]'));
      if (!AVE_DOM_LAUNCHPAD_RE.test(combined) && !inExplicitSlot) continue;
      if (safeSrc) launchpadIcon = safeSrc;
      if (!launchpad) {
        launchpad = normalizeLaunchpadSlug(alt || title || fname, false) || (inExplicitSlot && safeSrc ? 'launchpad' : '');
      }
      if (launchpad || launchpadIcon) break;
    }
    if (!launchpad && launchpadIcon) {
      const fname = launchpadIcon.match(/\/([^/?#]+?)\.(?:svg|png|webp|jpe?g|gif)(?:[?#].*)?$/i)?.[1] || '';
      launchpad = normalizeLaunchpadSlug(fname, false) || 'launchpad';
    }
    return { launchpad, launchpadIcon };
  }

  function readAveDomTokenCandidates(doc, chainHint = '') {
    if (!doc) return [];
    const out = [];
    const seen = new Set();
    const anchors = doc.querySelectorAll?.('main a[href*="/token/"], .ave-table-on-page a[href*="/token/"]') || [];
    for (const a of anchors) {
      if (isExcludedChromeEl(a) || !isNodeVisible(a)) continue;
      const parsed = parseAveTokenHref(a.getAttribute?.('href') || a.href || '', chainHint);
      if (!parsed.key || seen.has(parsed.key)) continue;
      seen.add(parsed.key);
      const row = a.closest?.('.el-table-v2__row, .el-table__row, tr, [role="row"]') || a;
      const rowTxt = compact(row.textContent || '');
      const pctM = rowTxt.match(/([+-]?\d+(?:\.\d+)?%)/);
      const mcM = rowTxt.match(/(?:\bMC|Mkt\s*Cap|Market\s*Cap|市值)\s*[:：]?\s*(\$\s*\d[\d,]*(?:\.\d+)?\s*[KMBT]?)/i)
        || rowTxt.match(/\$\s*\d[\d,]*(?:\.\d+)?\s*[KMBT](?![a-zA-Z])/i)
        || rowTxt.match(/\$\s*[1-9]\d{2,}(?:,\d{3})*(?:\.\d+)?/);
      const symSubEl = a.querySelector?.('[class*="symbol"], [class*="tok-name"], [class*="token-name"]');
      const symTitleAttr = compact(symSubEl?.getAttribute?.('title') || a.getAttribute?.('title') || '');
      const symVisible = compact((symSubEl && leafTxt(symSubEl)) || a.textContent || '');
      const rawSymText = (symTitleAttr && !/^https?:\/\//i.test(symTitleAttr) && (!symVisible || /(\.\.\.|…)$/.test(symVisible)))
        ? symTitleAttr
        : symVisible;
      const rawSym = rawSymText.replace(/\s+[+-]?\d+(?:\.\d+)?%.*$/, '').replace(/\s+\$\d[\d.,]*[KMBT]?.*$/i, '').trim() || shortAddr(parsed.address);
      const img = row.querySelector?.('img');
      const avatar = img ? sanitizeHttpUrl(img.getAttribute?.('src') || img.src || '') : '';
      const now = Date.now();
      const mcVal = mcM ? (mcM[1] || mcM[0]).replace(/\s+/g, '') : '';
      const pctVal = pctM ? pctM[1] : '';
      const { price: priceVal, priceNum: priceNumVal } = extractDomRowPrice(row, mcVal);
      const { launchpad: lpVal, launchpadIcon: lpIconVal } = extractDomRowLaunchpad(row, img);
      const item = {
        kind: 'token',
        title: rawSym,
        symbol: rawSym,
        address: parsed.address,
        chain: parsed.chain,
        href: parsed.href,
        avatar,
        ...(lpVal ? { launchpad: lpVal } : {}),
        ...(lpIconVal ? { launchpadIcon: lpIconVal } : {}),
        mc: mcVal,
        ...(mcVal ? { mcAt: now } : {}),
        ...(priceVal ? { price: priceVal } : {}),
        ...(priceNumVal > 0 ? { priceNum: priceNumVal } : {}),
        pct: pctVal,
        pct24h: pctVal,
        ...(pctVal ? { pctAt: now } : {}),
        value: pctVal,
        down: Boolean(pctVal && pctVal.startsWith('-')),
        ts: 0,
        age: ''
      };
      const domKey = 'cand:' + parsed.key;
      const prevDom = lastDomHeaderByKey.get(domKey);
      const hasKnownMeta = Boolean(tokenMetaMap.get(parsed.key)?.mc || tokenMetaMap.get(parsed.key)?.pct24h);
      if (!prevDom) {
        lastDomHeaderByKey.set(domKey, { mc: mcVal, price: priceVal, pct24h: pctVal, launchpad: lpVal });
        rememberTokenMeta(item, { forceLive: Boolean(!hasKnownMeta && (mcVal || priceVal || pctVal || lpVal)) });
      } else if ((mcVal && mcVal !== prevDom.mc) || (priceVal && priceVal !== prevDom.price) || (pctVal && pctVal !== prevDom.pct24h) || (lpVal && lpVal !== prevDom.launchpad)) {
        lastDomHeaderByKey.set(domKey, {
          mc: mcVal || prevDom.mc,
          price: priceVal || prevDom.price,
          pct24h: pctVal || prevDom.pct24h,
          launchpad: lpVal || prevDom.launchpad
        });
        rememberTokenMeta(item, { forceLive: true });
      }
      out.push(applyRememberedTokenMeta(item));
      if (out.length >= 80) break;
    }
    return out;
  }

  function readAveFavDom(doc, chainHint = '') {
    return readAveDomTokenCandidates(doc, chainHint);
  }

  function readAveTrendingDom(doc, chainHint = '') {
    return readAveDomTokenCandidates(doc, chainHint);
  }

  function readAveVirtualTableTrackRows(doc, chainHint = '') {
    if (!doc) return [];
    const out = [];
    const rows = doc.querySelectorAll?.('.el-table-v2__row') || [];
    const pageTok = typeof location !== 'undefined' ? parseAveTokenHref(location.pathname || '', chainHint) : { address: '', chain: '', href: '' };
    const unit = unitForAveChain(pageTok.chain || chainHint || 'solana') || 'SOL';
    for (const row of rows) {
      if (isExcludedChromeEl(row) || !isNodeVisible(row)) continue;
      const cells = [...(row.querySelectorAll?.('.el-table-v2__row-cell') || [])];
      if (!cells.length) continue;
      const c1 = cells[1];
      const c0 = cells[0];
      const typeCell = (c1 && resolveTrackActionKey(compact(c1.textContent || ''))) ? c1
        : (c1 && /(?:--rise-one|--fall-one|--up-color|--down-color|text-rise|text-fall)/i.test(String(c1.className || '') + ' ' + String(c1.innerHTML || '')) ? c1 : c0);
      const typeText = compact(typeCell?.textContent || '');
      let actKey = resolveTrackActionKey(typeText);
      if (!actKey) {
        const clsType = String(typeCell?.className || '') + ' ' + String(typeCell?.innerHTML || '');
        if (/(?:--rise-one|text-rise|--up-color|\bis-buy\b)/i.test(clsType)) actKey = 'buy';
        else if (/(?:--fall-one|text-fall|--down-color|\bis-sell\b)/i.test(clsType)) actKey = 'sell';
      }
      if (!actKey) continue;
      const side = actKey === 'transfer_in' || actKey === 'transfer_out' ? 'transfer' : actKey;

      const tokAnchor = row.querySelector?.('a[href*="/token/"]');
      const parsedTok = tokAnchor
        ? parseAveTokenHref(tokAnchor.getAttribute?.('href') || tokAnchor.href || '', chainHint)
        : pageTok;
      if (!parsedTok.address && !parsedTok.href) continue;

      const makerEl = cells[5]?.querySelector?.('span.remark-com-address, a[href*="/follow/"], a[href*="/address/"]')
        || cells[4]?.querySelector?.('span.remark-com-address, a[href*="/follow/"], a[href*="/address/"]')
        || cells[5]
        || cells[4];
      const makerRawText = compact(makerEl?.textContent || '');
      const wAddr = extractWalletAddr(makerEl?.getAttribute?.('data-address') || makerEl?.getAttribute?.('title') || makerEl?.getAttribute?.('href') || makerRawText);
      const maker = makerRawText || lookupAveWalletRemark(parsedTok.chain || chainHint, wAddr) || 'Trader';
      const tokTitleAttr = compact(tokAnchor?.getAttribute?.('title') || '');
      const tokVisText = compact(tokAnchor?.textContent || '');
      const tokDomSym = (tokTitleAttr && !/^https?:\/\//i.test(tokTitleAttr) && (!tokVisText || /(\.\.\.|…)$/.test(tokVisText)))
        ? tokTitleAttr
        : tokVisText;
      const amtText = compact(cells[4]?.textContent || cells[3]?.textContent || cells[2]?.textContent || '') || '—';
      const ageText = compact(cells[0]?.textContent || cells[cells.length - 1]?.textContent || '');
      const domSideText = typeText || (
        actKey === 'sell' ? '卖出'
          : actKey === 'transfer_in' ? '转入'
          : actKey === 'transfer_out' ? '转出'
          : actKey === 'transfer' ? '转账'
          : actKey === 'buy' ? '买入'
          : '—'
      );
      out.push({
        kind: 'track',
        side,
        dir: actKey,
        down: side === 'sell',
        sideText: domSideText,
        chain: parsedTok.chain || normalizeAveChainKey(chainHint) || 'solana',
        address: parsedTok.address,
        symbol: tokDomSym || readCurrentTokenDomMeta(doc, parsedTok.address).title || shortAddr(parsedTok.address),
        href: parsedTok.href,
        avatar: '',
        mc: '',
        maker,
        walletAddress: wAddr,
        walletAvatar: '',
        makerHref: wAddr ? `/follow/addr?address=${encodeURIComponent(wAddr)}&chain=${encodeURIComponent(parsedTok.chain || 'solana')}` : '',
        amount: amtText,
        nativeAmount: parseTrackNativeAmount(amtText, unit),
        nativeUnit: unit,
        pnl: '',
        pnlDown: false,
        ts: 0,
        age: /^\d+[smhd]$/.test(ageText) ? ageText : ''
      });
      if (out.length >= 60) break;
    }
    return out;
  }

  const SOCIAL_ALLOWED_TAGS = new Set([
    'div', 'span', 'p', 'a', 'img', 'video', 'source', 'blockquote',
    'strong', 'b', 'em', 'i', 'u', 's', 'br', 'ul', 'ol', 'li',
    'time', 'small', 'code', 'pre', 'h4', 'h5', 'h6', 'article', 'section',
    'figure', 'figcaption'
  ]);
  const SOCIAL_SKIP_TAGS = new Set([
    'script', 'style', 'noscript', 'iframe', 'frame', 'frameset',
    'object', 'embed', 'applet', 'base', 'meta', 'link', 'form',
    'input', 'textarea', 'select', 'template'
  ]);
  const escSocialAttr = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function serializeSanitizedSocialNode(node, baseOrigin = 'https://ave.ai', depth = 0) {
    if (!node || depth > 14) return '';
    if (node.nodeType === 3) {
      return escSocialAttr(node.nodeValue ?? node.textContent ?? '');
    }
    if (node.nodeType !== 1) return '';
    const rawTag = String(node.tagName || '').toLowerCase();
    if (!rawTag || SOCIAL_SKIP_TAGS.has(rawTag)) return '';
    if (isExcludedChromeEl(node)) return '';
    const tag = rawTag === 'button' ? 'span' : (SOCIAL_ALLOWED_TAGS.has(rawTag) ? rawTag : 'div');
    const attrs = [];
    const cls = typeof node.className === 'string' ? node.className.trim() : (node.getAttribute?.('class') || '');
    if (cls) attrs.push(`class="${escSocialAttr(cls)}"`);
    const title = node.getAttribute?.('title');
    if (title) attrs.push(`title="${escSocialAttr(title)}"`);
    const alt = node.getAttribute?.('alt');
    if (alt) attrs.push(`alt="${escSocialAttr(alt)}"`);
    if (tag === 'a') {
      const rawHref = String(node.getAttribute?.('href') || node.href || '').trim();
      const parsedTok = rawHref.includes('/token/') ? parseAveTokenHref(rawHref, activeChain) : null;
      if (parsedTok && parsedTok.href) {
        attrs.push(`href="${escSocialAttr(parsedTok.href)}"`);
        attrs.push(`data-xxav-token-href="${escSocialAttr(parsedTok.href)}"`);
      } else {
        const safeUrl = sanitizeHttpUrl(rawHref, baseOrigin);
        if (safeUrl) {
          attrs.push(`href="${escSocialAttr(safeUrl)}"`);
          attrs.push('target="_blank"');
          attrs.push('rel="noopener noreferrer"');
        }
      }
    } else if (tag === 'img') {
      const safeSrc = unwrapImgUrl(node.getAttribute?.('src') || node.src || '', baseOrigin)?.src || '';
      if (!safeSrc) return '';
      attrs.push(`src="${escSocialAttr(safeSrc)}"`);
      attrs.push('loading="lazy"');
      attrs.push('referrerpolicy="no-referrer"');
    } else if (tag === 'video') {
      const safeSrc = sanitizeHttpUrl(node.getAttribute?.('src') || node.src || '', baseOrigin);
      const safePoster = unwrapImgUrl(node.getAttribute?.('poster') || node.poster || '', baseOrigin)?.src || '';
      if (!safeSrc && !safePoster) return '';
      if (safeSrc) attrs.push(`src="${escSocialAttr(safeSrc)}"`);
      if (safePoster) attrs.push(`poster="${escSocialAttr(safePoster)}"`);
      attrs.push('controls');
      attrs.push('playsinline');
      attrs.push('preload="metadata"');
    } else if (tag === 'source') {
      const safeSrc = sanitizeHttpUrl(node.getAttribute?.('src') || node.src || '', baseOrigin);
      if (!safeSrc) return '';
      attrs.push(`src="${escSocialAttr(safeSrc)}"`);
      const typeAttr = node.getAttribute?.('type');
      if (typeAttr) attrs.push(`type="${escSocialAttr(typeAttr)}"`);
    }
    const open = `<${tag}${attrs.length ? ' ' + attrs.join(' ') : ''}>`;
    if (tag === 'img' || tag === 'br' || tag === 'source') return open;
    let inner = '';
    const kids = node.childNodes || [];
    for (const ch of kids) {
      if (inner.length >= 14000) break;
      inner += serializeSanitizedSocialNode(ch, baseOrigin, depth + 1);
    }
    if (!inner && tag !== 'video') return '';
    return open + inner + `</${tag}>`;
  }

  function readAveTwitterDom(doc, chainHint = '') {
    if (!doc?.querySelectorAll) return [];
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://ave.ai';
    const rawCards = [];
    const seen = new Set();
    const sel = '[data-twitter-token-address-card="true"], [data-social-post-id], [data-tweet-id], [data-post-id], article, [role="article"], [class*="tweet-card"], [class*="social-card"], [class*="post-card"], [class*="twitter-item"], [class*="x-card"]';
    for (const el of doc.querySelectorAll(sel) || []) {
      if (seen.has(el) || isExcludedChromeEl(el) || !isNodeVisible(el)) continue;
      const text = compact(el.textContent || '');
      const hasSocialAnchor = Boolean(el.querySelector?.('a[href*="x.com/"], a[href*="twitter.com/"], a[href*="t.me/"], a[href*="binance.com/"]'));
      const explicitSocialCard = Boolean(el.matches?.('[data-twitter-token-address-card="true"], [data-social-post-id], [data-tweet-id], [data-post-id]'));
      if (!explicitSocialCard && !hasSocialAnchor && !/@[A-Za-z0-9_]{1,20}/.test(text)) continue;
      if (text.length < 8 || text.length > 3000) continue;
      seen.add(el);
      rawCards.push(el);
    }
    const topCards = rawCards.filter(el => !rawCards.some(other => other !== el && el.contains?.(other)));
    const out = [];
    for (const card of topCards.slice(0, 120)) {
      const tweetAnchor = card.querySelector?.('a[href*="x.com/"], a[href*="twitter.com/"], a[href*="t.me/"], a[href*="binance.com/"]');
      const tweetUrl = sanitizeHttpUrl(tweetAnchor?.getAttribute?.('href') || tweetAnchor?.href || '', baseOrigin);
      const authorEl = card.querySelector?.('[class*="author"], [class*="name"], strong, b') || null;
      const handleMatch = (card.textContent || '').match(/@([A-Za-z0-9_]{1,24})/);
      const handle = handleMatch ? ('@' + handleMatch[1]) : '';
      const author = compact(authorEl?.textContent || '') || (handle ? handle.slice(1) : 'Feed');
      const avImg = card.querySelector?.('img[class*="avatar"], img[alt*="avatar" i], img') || null;
      const authorAvatar = avImg ? (unwrapImgUrl(avImg.getAttribute?.('src') || avImg.src || '', baseOrigin)?.src || '') : '';
      const verified = Boolean(card.querySelector?.('[class*="verified"], [data-verified="true"], [aria-label*="Verified" i], [aria-label*="认证"]'));
      const quoteEl = card.querySelector?.('blockquote, .tw-quote, [class*="quote"], [class*="Quote"]') || null;
      const bodyEl = card.querySelector?.('[class*="content"], [class*="text"], [class*="body"], p') || card;
      const body = compact(bodyEl?.textContent || card.textContent || '');
      if (!body) continue;
      const transEl = card.querySelector?.('[class*="translat"], [class*="translate"]') || null;
      const translationRaw = compact(transEl?.textContent || '');
      const translation = (translationRaw && translationRaw !== body) ? translationRaw : '';

      const images = [];
      for (const im of card.querySelectorAll?.('img') || []) {
        if (im === avImg) continue;
        const src = unwrapImgUrl(im.getAttribute?.('src') || im.src || '', baseOrigin)?.src || '';
        if (src && !images.includes(src) && images.length < 4) images.push(src);
      }
      const videoEl = card.querySelector?.('video') || null;
      const video = videoEl
        ? {
          url: sanitizeHttpUrl(videoEl.getAttribute?.('src') || videoEl.src || videoEl.querySelector?.('source')?.getAttribute?.('src') || '', baseOrigin),
          poster: unwrapImgUrl(videoEl.getAttribute?.('poster') || videoEl.poster || '', baseOrigin)?.src || '',
          duration: 0
        }
        : null;

      let linkCard = null;
      for (const a of card.querySelectorAll?.('a[href^="http"]') || []) {
        const href = sanitizeHttpUrl(a.getAttribute?.('href') || a.href || '', baseOrigin);
        if (!href || href === tweetUrl || /^https?:\/\/(?:www\.)?(?:x\.com|twitter\.com|ave\.ai)\//i.test(href)) continue;
        const cardTitle = compact(a.querySelector?.('[class*="title"], h4, h5, strong')?.textContent || a.textContent || '');
        const cardDesc = compact(a.querySelector?.('[class*="desc"], [class*="summary"], p')?.textContent || '');
        const cardImg = unwrapImgUrl(a.querySelector?.('img')?.getAttribute?.('src') || '', baseOrigin)?.src || '';
        if (cardTitle || cardDesc || cardImg) {
          linkCard = sanitizeSocialLinkCard({ url: href, title: cardTitle, description: cardDesc, image: cardImg }, baseOrigin);
          if (linkCard) break;
        }
      }

      const quoted = quoteEl ? normalizeSocialNestedRecord({
        author: compact(quoteEl.querySelector?.('[class*="author"], [class*="name"], strong')?.textContent || ''),
        handle: (quoteEl.textContent || '').match(/@([A-Za-z0-9_]{1,24})/)?.[0] || '',
        body: compact(quoteEl.textContent || ''),
        images: [...(quoteEl.querySelectorAll?.('img') || [])].map(i => i.getAttribute?.('src') || '').filter(Boolean)
      }, baseOrigin) : null;

      const tokens = [];
      const seenTok = new Set();
      for (const a of card.querySelectorAll?.('a[href*="/token/"]') || []) {
        const parsed = parseAveTokenHref(a.getAttribute?.('href') || a.href || '', chainHint || activeChain);
        if (!parsed.key || seenTok.has(parsed.key)) continue;
        seenTok.add(parsed.key);
        const sym = compact(a.textContent || '').replace(/^\$/, '') || shortAddr(parsed.address);
        tokens.push(applyRememberedTokenMeta({
          kind: 'token',
          title: sym,
          symbol: sym,
          address: parsed.address,
          chain: parsed.chain,
          href: parsed.href,
          avatar: unwrapImgUrl(a.querySelector?.('img')?.getAttribute?.('src') || '', baseOrigin)?.src || ''
        }));
        if (tokens.length >= 6) break;
      }

      const bodyBoxCand = card.querySelector?.('[class*="post-body"], [class*="tweet-body"], [class*="card-body"]');
      const nativeSubtree = (
        bodyBoxCand
        && !/^(?:P|SPAN)$/i.test(String(bodyBoxCand.tagName || ''))
        && (bodyBoxCand.querySelectorAll?.('img, video, a')?.length || 0) >= (card.querySelectorAll?.('img, video, a')?.length || 0)
      ) ? bodyBoxCand : card;
      const nativeCardHtml = sanitizeSocialHtmlString(serializeSanitizedSocialNode(nativeSubtree, baseOrigin));

      out.push({
        kind: 'twitter',
        docId: String(card.getAttribute?.('data-social-post-id') || card.getAttribute?.('data-tweet-id') || card.getAttribute?.('data-post-id') || ''),
        source: 'twitter',
        author,
        handle,
        authorAvatar,
        verified,
        action: quoted ? 'Quote' : '',
        body,
        ...(translation ? { translation } : {}),
        images,
        ...(video && (video.url || video.poster) ? { video } : {}),
        mediaUrl: images[0] || video?.poster || '',
        ...(linkCard ? { linkCard } : {}),
        ...(quoted ? { quoted } : {}),
        ...(nativeCardHtml ? { nativeCardHtml } : {}),
        tweetUrl,
        href: tokens[0]?.href || '',
        ts: 0,
        age: '',
        tokens
      });
    }
    return out;
  }

  function readLiveDocumentFastPath(feedKey, targetChain = activeChain) {
    if (typeof document === 'undefined') return [];
    const base = feedBaseKey(feedKey);
    const p = typeof location !== 'undefined' ? String(location.pathname || '').toLowerCase() : '';
    if (base === 'recent') return readAveRecent(document, targetChain);
    if (base === 'trending' && /^\/markets\b/.test(p)) return readAveTrendingDom(document, targetChain);
    if (base === 'fav' && /^\/watchlist\b/.test(p)) return readAveFavDom(document, targetChain);
    if (base === 'monitor' && /^\/smart\b/.test(p)) return readAveDomTokenCandidates(document, targetChain);
    if (base === 'track' && /^\/follow\/addr\b/.test(p)) return readAveVirtualTableTrackRows(document, targetChain);
    if (base === 'twitter' && (
      /^\/(?:social|kol|twitter|x|square|news|signals)\b/.test(p)
      || document.querySelector?.('[data-twitter-token-address-card="true"], [data-social-post-id], [data-tweet-id]')
    )) {
      return readAveTwitterDom(document, targetChain);
    }
    return [];
  }

  let dock = null;
  let dockedHostEl = null;
  let clock = null;
  let ageClock = null;
  let currentLang = 'zh';
  let currentOpts = {};
  let activeChain = 'solana';
  let lastObservedRoute = '';
  let routeObserver = null;
  let routeObserverRoot = null;
  let liveMainSyncTimer = 0;
  const lastDomHeaderByKey = new Map();
  const colViews = new Map();
  const framesByFeed = new Map();
  const lastFeederSpawnAt = new Map();
  const trendingPrewarmedChains = new Set();
  const apiInFlight = new Map();
  const apiForcedNext = new Map();
  const lastApiAttemptAt = new Map();
  const recentEnrichAttemptAt = new Map();
  const recentEnrichInFlight = new Set();
  const loadMoreState = new Map();
  let preferredApiOrigin = '';

  function getLoadMoreState(scopeKey) {
    let st = loadMoreState.get(scopeKey);
    if (!st) {
      st = { page: 1, loading: false, ended: false, lastTriggerAt: 0 };
      loadMoreState.set(scopeKey, st);
    }
    return st;
  }

  function cleanupAveFrames() {
    for (const [k, f] of [...framesByFeed.entries()]) {
      try { f?.remove?.(); } catch {}
      framesByFeed.delete(k);
    }
    if (typeof document !== 'undefined' && document.querySelectorAll) {
      for (const stale of document.querySelectorAll('iframe[data-xxav-frame], [data-xxav-frame]') || []) {
        try { stale.remove?.(); } catch {}
      }
    }
    lastFeederSpawnAt.clear();
  }

  function getAveApiOrigins() {
    const origins = [];
    const seen = new Set();
    const addOrigin = raw => {
      if (typeof raw !== 'string') return;
      const trimmed = raw.trim();
      if (!/^https:\/\//i.test(trimmed)) return;
      try {
        const origin = new URL(trimmed).origin;
        if (origin && !seen.has(origin)) {
          seen.add(origin);
          origins.push(origin);
        }
      } catch {}
    };
    if (preferredApiOrigin) addOrigin(preferredApiOrigin);
    try {
      if (typeof localStorage !== 'undefined') {
        const domRaw = String(localStorage.getItem('apiDomain1') || '').trim();
        if (domRaw) {
          if (/^https:\/\//i.test(domRaw)) {
            addOrigin(domRaw);
          } else {
            try {
              const domObj = JSON.parse(domRaw);
              addOrigin(String(domObj?.domain || domObj?.url || domObj?.host || ''));
            } catch {}
          }
        }
        const rawList = localStorage.getItem('apiList1');
        if (rawList) {
          const parsed = JSON.parse(rawList);
          const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.list) ? parsed.list : []);
          for (const entry of arr) {
            const url = typeof entry === 'string' ? entry : (entry?.url || entry?.domain || entry?.host || '');
            addOrigin(String(url || ''));
          }
        }
      }
    } catch {}
    for (const fb of ['https://ft367.com', 'https://hbhuixinkx.com', 'https://primpom.com', 'https://ccwlsc.com']) {
      addOrigin(fb);
    }
    return origins;
  }

  function syncAveApiOriginsAttr() {
    try {
      if (typeof document === 'undefined' || !document.documentElement) return;
      const origins = getAveApiOrigins();
      if (origins.length) {
        document.documentElement.dataset.xxavApiOrigins = origins.join(',');
      }
    } catch {}
  }

  function buildAveApiHeaders() {
    const headers = {
      'Ave-Platform': 'web',
      'Ave-Storage': 'unified',
      'lang': isZh() ? 'cn' : 'en'
    };
    try {
      if (typeof localStorage !== 'undefined') {
        const aveToken = String(localStorage.getItem('ave_token') || '').trim();
        if (aveToken) headers['X-Auth'] = aveToken;
        const botToken = String(localStorage.getItem('bot_accessToken') || '').trim();
        if (botToken) headers['Authorization'] = botToken.startsWith('Bearer ') ? botToken : ('Bearer ' + botToken);
        const deviceId = String(localStorage.getItem('device_id') || '').trim();
        if (deviceId) headers['Ave-Udid'] = deviceId;
      }
    } catch {}
    return headers;
  }

  function isAveApiErrorEnvelope(body) {
    if (!body || typeof body !== 'object') return true;
    const st = body.status;
    const cd = body.code;
    if (Number(st) === 10001 || Number(cd) === 10001 || String(body.data) === '10001') return true;
    if (typeof st === 'number' && st >= 400) return true;
    if (typeof cd === 'number' && cd >= 400) return true;
    if (body.success === false || body.ok === false) return true;
    if (typeof body.msg === 'string' && /authorization failure|ave_token is not existed/i.test(body.msg)) return true;
    return false;
  }

  function buildAveApiEndpoints(baseFeed, colChain = 'solana', page = 1) {
    const p = Math.max(1, Number(page) || 1);
    const normChain = normalizeAveChainKey(colChain || '') || '';
    const chainParam = (normChain && normChain !== 'all' && normChain !== 'auto')
      ? (normChain === 'hyperliquid' ? 'hyperevm' : normChain)
      : '';
    const chainQuery = chainParam ? `&chain=${encodeURIComponent(chainParam)}` : '';
    if (baseFeed === 'trending') {
      return [
        `/v1api/v4/tokens/treasure/list?category=hot${chainQuery}&pageNO=${p}&pageSize=40`,
        `/v2api/token/v1/hot?${chainParam ? `chain=${encodeURIComponent(chainParam)}&` : ''}pageNO=${p}&pageSize=40`
      ];
    }
    if (baseFeed === 'monitor') {
      return [
        `/v2api/signals/v2/timeline?pageNO=${p}&pageSize=40${chainQuery}`,
        `/v2api/signals/v2/public/multi_chain/list?pageNO=${p}&pageSize=40${chainQuery}`
      ];
    }
    if (baseFeed === 'track') {
      return [
        `/v2api/fav_users/v1/user/historyMonitorv2?pageNO=${p}&pageSize=40${chainQuery}`,
        `/v2api/uniform_monitor/v1/wallets/favorite?pageNO=${p}&pageSize=40${chainQuery}`
      ];
    }
    if (baseFeed === 'fav') {
      return [
        `/v2api/uniform_monitor/v1/tokens/favorite?group_id=-1&pageNO=${p}&pageSize=40`
      ];
    }
    if (baseFeed === 'twitter') {
      return [
        `/v2api/social/v1/post/homepage?pageNO=${p}&pageSize=40`
      ];
    }
    return [];
  }

  function recordTrackedWalletsFromItems(items) {
    if (!Array.isArray(items)) return;
    for (const it of items) {
      const wa = String(it?.walletAddress || it?.wallet_address || '').trim();
      if (wa) knownTrackedWallets.add(/^0x/i.test(wa) ? wa.toLowerCase() : wa);
    }
  }

  function applyDirectAveApiResult(baseFeed, colChain, body, isAppendPage = false) {
    const hintChain = (colChain && colChain !== 'all' && colChain !== 'auto') ? colChain : (activeChain || 'solana');
    if (baseFeed === 'trending') {
      const parsed = parseAveTokenPayload(body, hintChain);
      if (!parsed.length) return 0;
      const grouped = new Map();
      for (const it of parsed) {
        const ch = it.chain || hintChain;
        if (!grouped.has(ch)) grouped.set(ch, []);
        grouped.get(ch).push(it);
      }
      for (const [ch, list] of grouped.entries()) {
        const sk = scopeIdFor(ch, 'trending');
        loadingFeeds.delete(sk);
        feedEmptyMsg.delete(sk);
        const nextList = isAppendPage
          ? appendUniqueTokenItems(getCache(ch, 'trending') || [], list, cacheCapForFeed('trending')).items
          : list;
        saveCache(ch, 'trending', nextList);
        syncViewsForScope('trending', ch, nextList);
      }
      return parsed.length;
    }
    if (baseFeed === 'monitor') {
      const parsed = parseAveMonitorPayload(body, hintChain);
      if (!parsed.length) return 0;
      const sk = scopeIdFor('all', 'monitor');
      loadingFeeds.delete(sk);
      feedEmptyMsg.delete(sk);
      const nextList = isAppendPage
        ? appendUniqueTokenItems(getCache('all', 'monitor') || [], parsed, cacheCapForFeed('monitor')).items
        : parsed;
      saveCache('all', 'monitor', nextList);
      syncViewsForScope('monitor', 'all', nextList);
      return parsed.length;
    }
    if (baseFeed === 'track') {
      if (ingestAveWalletRemarks(body, hintChain)) applyWalletRemarksToCaches();
      const parsed = parseAveTrackPayload(body, hintChain);
      if (!parsed.length) return 0;
      recordTrackedWalletsFromItems(parsed);
      const normCol = normalizeAveChainKey(colChain || '') || 'all';
      const targetScope = (normCol && normCol !== 'all' && normCol !== 'auto') ? normCol : 'all';
      const sk = scopeIdFor(targetScope, 'track');
      loadingFeeds.delete(sk);
      loadingFeeds.delete(scopeIdFor('all', 'track'));
      feedEmptyMsg.delete(sk);
      feedEmptyMsg.delete(scopeIdFor('all', 'track'));
      const prevRaw = getCache(targetScope, 'track') || (targetScope !== 'all' ? filterItemsByAveChain(getCache('all', 'track') || [], targetScope) : []);
      const prev = isAppendPage ? prevRaw : prevRaw.filter(it => Boolean(it && (it.txHash || it.ts)));
      const merged = mergeStreamItems(prev, parsed, cacheCapForFeed('track'), {
        ...(isAppendPage ? { appendOlder: true } : {}),
        ...(targetScope !== 'all' ? { chain: targetScope } : {})
      });
      saveCache(targetScope, 'track', merged.items);
      syncViewsForScope('track', targetScope, merged.items, '', merged.newKeys);
      if (currentOpts?.trackToken24h !== false && merged.items.some(it => resolveTokenDisplayPct(it, '24h').missing)) {
        enrichAveRecentTokensApi(merged.items.slice(0, 30));
      }
      if (!getCache('all', 'monitor')?.length) {
        const agg = aggregateAveMonitorTokens(getCache('all', 'track') || merged.items);
        if (agg.length) {
          const monSk = scopeIdFor('all', 'monitor');
          loadingFeeds.delete(monSk);
          feedEmptyMsg.delete(monSk);
          saveCache('all', 'monitor', agg);
          syncViewsForScope('monitor', 'all', agg);
          if (agg.some(it => resolveTokenDisplayPct(it, '24h').missing)) {
            enrichAveRecentTokensApi(agg);
          }
        }
      }
      return parsed.length;
    }
    if (baseFeed === 'fav') {
      const rawParsed = parseAveTokenPayload(body, hintChain);
      if (!rawParsed.length) return 0;
      const parsed = filterNonTombstonedFav(rawParsed, hintChain);
      const sk = scopeIdFor('all', 'fav');
      loadingFeeds.delete(sk);
      feedEmptyMsg.delete(sk);
      if (!parsed.length) return 0;
      const nextList = isAppendPage
        ? appendUniqueTokenItems(getCache('all', 'fav') || [], parsed, cacheCapForFeed('fav')).items
        : parsed;
      saveCache('all', 'fav', nextList);
      syncViewsForScope('fav', 'all', nextList);
      return parsed.length;
    }
    if (baseFeed === 'twitter') {
      const parsed = parseAveSocialPayload(body);
      if (!parsed.length) return 0;
      const sk = scopeIdFor('all', 'twitter');
      loadingFeeds.delete(sk);
      feedEmptyMsg.delete(sk);
      const prev = getCache('all', 'twitter') || [];
      const merged = mergeStreamItems(prev, parsed, cacheCapForFeed('twitter'), isAppendPage ? { appendOlder: true } : {});
      saveCache('all', 'twitter', merged.items);
      syncViewsForScope('twitter', 'all', merged.items, '', merged.newKeys);
      return parsed.length;
    }
    return 0;
  }

  const AVE_API_REFRESH_MS = {
    track: 2500,
    monitor: 3000,
    twitter: 4000,
    trending: 5000,
    fav: 5000
  };

  function isSiteDisabled() {
    if (currentOpts?.enabled === false) return true;
    if (typeof document !== 'undefined' && document.documentElement) {
      if (document.documentElement.getAttribute?.('data-xxyy-tap-disabled') === 'true') return true;
      if (document.documentElement.getAttribute?.('data-xxyy-ave-disabled') === 'true') return true;
    }
    return false;
  }

  function fetchAveFeedApi(baseFeed, colChain = 'solana', page = 1, opts = {}) {
    if (isSiteDisabled()) return Promise.resolve({ ok: false, count: 0 });
    if (typeof fetch !== 'function') return Promise.resolve({ ok: false, count: 0 });
    if (typeof document !== 'undefined' && document.hidden) return Promise.resolve({ ok: false, count: 0 });
    const p = Math.max(1, Number(page) || 1);
    const normChain = isChainDependentFeed(baseFeed) ? (normalizeAveChainKey(colChain || '') || 'solana') : 'all';
    const scopeKey = scopeIdFor(normChain, baseFeed);
    const inFlightKey = `${baseFeed}:${normChain}:${p}`;
    if (apiInFlight.has(inFlightKey)) {
      const existing = apiInFlight.get(inFlightKey);
      if (!opts.force) return existing;
      if (!apiForcedNext.has(inFlightKey)) {
        const nextP = existing.then(
          () => fetchAveFeedApi(baseFeed, colChain, page, { ...opts, _chainedForce: true }),
          () => fetchAveFeedApi(baseFeed, colChain, page, { ...opts, _chainedForce: true })
        ).finally(() => apiForcedNext.delete(inFlightKey));
        apiForcedNext.set(inFlightKey, nextP);
      }
      return apiForcedNext.get(inFlightKey);
    }

    const now = Date.now();
    const lastAt = lastApiAttemptAt.get(inFlightKey) || 0;
    const minInterval = AVE_API_REFRESH_MS[baseFeed] || 5000;
    if (!opts.force && !opts.appendOlder && lastAt && (now - lastAt < minInterval)) {
      return Promise.resolve({ ok: false, count: 0, throttled: true });
    }

    const endpoints = buildAveApiEndpoints(baseFeed, normChain, p);
    if (!endpoints.length) return Promise.resolve({ ok: false, count: 0 });
    lastApiAttemptAt.set(inFlightKey, now);
    syncAveApiOriginsAttr();

    const origins = getAveApiOrigins();
    const headers = buildAveApiHeaders();
    const isAppendPage = Boolean(opts.appendOlder || p > 1);

    const promise = (async () => {
      let anySuccess = false;
      let confirmedEmptyList = false;
      try {
        for (const ep of endpoints) {
          let gotData = false;
          for (const origin of origins) {
            try {
              const res = await fetch(origin + ep, { method: 'GET', headers });
              if (!res || !res.ok || res.status !== 200) continue;
              const body = await res.json();
              if (isAveApiErrorEnvelope(body)) continue;
              preferredApiOrigin = origin;
              anySuccess = true;
              const count = applyDirectAveApiResult(baseFeed, normChain, body, isAppendPage);
              if (count > 0) {
                gotData = true;
                return { ok: true, count };
              }
              if (!isAppendPage && (baseFeed === 'fav' || baseFeed === 'monitor' || (baseFeed === 'track' && ep.includes('historyMonitorv2')))) {
                const rawList = extractRecordsFromAvePayload(body);
                if (Array.isArray(rawList) && rawList.length === 0) {
                  confirmedEmptyList = true;
                }
              }
              break;
            } catch {}
          }
          if (gotData) break;
        }
        if (confirmedEmptyList && !isAppendPage && (baseFeed === 'fav' || opts.fromMutation)) {
          const emptyChain = baseFeed === 'trending' ? normChain : 'all';
          clearCache(emptyChain, baseFeed);
          loadingFeeds.delete(scopeKey);
          const zh = isZh();
          const emptyMsg = baseFeed === 'fav'
            ? (zh ? '暂无自选代币' : 'No watchlisted tokens')
            : (baseFeed === 'track'
              ? (zh ? '暂无钱包追踪交易' : 'No tracked trades yet')
              : (zh ? '暂无监控信号' : 'No monitor signals yet'));
          feedEmptyMsg.set(scopeKey, emptyMsg);
          syncViewsForScope(baseFeed, emptyChain, [], emptyMsg);
        }
        return { ok: anySuccess, count: 0 };
      } finally {
        apiInFlight.delete(inFlightKey);
        if (loadingFeeds.has(scopeKey)) {
          loadingFeeds.delete(scopeKey);
          const existing = getCache(normChain, baseFeed);
          if (!existing?.length) {
            feedEmptyMsg.delete(scopeKey);
            syncViewsForScope(baseFeed, normChain, [], '');
          }
        }
      }
    })();

    apiInFlight.set(inFlightKey, promise);
    return promise;
  }

  function enrichListByTouchedKeys(list, touchedSet) {
    let changed = false;
    const nextList = list.map(it => {
      if (it && it.kind === 'twitter' && Array.isArray(it.tokens) && it.tokens.length) {
        let tokChanged = false;
        const nextToks = it.tokens.map(tk => {
          const tkKey = tokenMetaKeyFor(tk);
          if (!tkKey || !touchedSet.has(tkKey)) return tk;
          const nextTk = applyRememberedTokenMeta(tk);
          if (
            nextTk.mc !== tk.mc || nextTk.mcNum !== tk.mcNum
            || nextTk.price !== tk.price || nextTk.priceNum !== tk.priceNum
            || nextTk.pct24h !== tk.pct24h || nextTk.pct !== tk.pct
            || nextTk.title !== tk.title
          ) {
            tokChanged = true;
            return nextTk;
          }
          return tk;
        });
        if (tokChanged) {
          changed = true;
          return { ...it, tokens: nextToks };
        }
        return it;
      }
      const k = tokenMetaKeyFor(it);
      if (!k || !touchedSet.has(k)) return it;
      const next = applyRememberedTokenMeta(it);
      if (
        next.mc !== it.mc || next.mcNum !== it.mcNum
        || next.price !== it.price || next.priceNum !== it.priceNum
        || next.launchpad !== it.launchpad || next.launchpadIcon !== it.launchpadIcon
        || next.pct !== it.pct || next.pct5m !== it.pct5m
        || next.pct1h !== it.pct1h || next.pct24h !== it.pct24h
        || next.title !== it.title || next.value !== it.value || next.down !== it.down
      ) {
        changed = true;
        return next;
      }
      return it;
    });
    return { nextList, changed };
  }

  function findAveBackingCacheForCol(col) {
    const colFk = feedKeyForCol(col);
    const colChain = resolveColEffectiveChain(col);
    if (!isChainDependentFeed(colFk)) {
      if (memCache.has('all:' + colFk)) return { key: 'all:' + colFk, items: memCache.get('all:' + colFk) };
      if (memCache.has(cacheId(colChain, colFk))) return { key: cacheId(colChain, colFk), items: memCache.get(cacheId(colChain, colFk)) };
      return null;
    }
    const norm = normalizeAveChainKey(colChain);
    const canon = canonicalAveChain(colChain);
    const cands = [cacheId(colChain, colFk)];
    if (norm && norm !== colChain) cands.push(cacheId(norm, colFk));
    if (canon && canon !== colChain) cands.push(cacheId(canon, colFk));
    cands.push('all:' + colFk);
    for (const ck of cands) {
      const hit = memCache.get(ck);
      if (Array.isArray(hit) && hit.length) return { key: ck, items: hit };
    }
    return null;
  }

  function refreshTokenEnrichCaches(opts = {}) {
    const imm = Boolean(opts?.immediate);
    const touchedSet = (opts?.touched instanceof Set) ? opts.touched : null;
    if (touchedSet && !touchedSet.size) return;

    let updatedStorage = [];
    let storageChanged = false;
    try {
      const stored = readRecentStorage();
      if (stored.length) {
        if (touchedSet) {
          const res = enrichListByTouchedKeys(stored, touchedSet);
          if (res.changed) {
            updatedStorage = res.nextList;
            storageChanged = true;
            writeRecentStorage(updatedStorage);
          }
        } else {
          const nextStored = stored.map(applyRememberedTokenMeta);
          if (JSON.stringify(nextStored) !== JSON.stringify(stored)) {
            updatedStorage = nextStored;
            storageChanged = true;
            writeRecentStorage(updatedStorage);
          }
        }
      }
    } catch {}

    if (touchedSet) {
      const changedMemKeys = new Set();
      for (const [k, list] of memCache.entries()) {
        if (!Array.isArray(list) || !list.length) continue;
        if (!(k.endsWith(':recent') || k.endsWith(':monitor') || k.endsWith(':fav') || k.endsWith(':trending') || k.endsWith(':track') || k.endsWith(':twitter'))) continue;
        const res = enrichListByTouchedKeys(list, touchedSet);
        if (res.changed) {
          memCache.set(k, res.nextList);
          changedMemKeys.add(k);
        }
      }
      if (changedMemKeys.size) {
        persistMemCache(imm);
      }
      if (!changedMemKeys.size && !storageChanged) return;
      for (const col of getCols()) {
        if (col.collapsed) continue;
        const colFk = feedKeyForCol(col);
        const colBase = feedBaseKey(colFk);
        if (colBase !== 'recent' && colBase !== 'monitor' && colBase !== 'fav' && colBase !== 'trending' && colBase !== 'track' && colBase !== 'twitter') continue;
        const view = colViews.get(col.id);
        if (!view) continue;
        const backing = findAveBackingCacheForCol(col);
        const useStorage = !backing && colBase === 'recent' && storageChanged;
        if (!backing && !useStorage) continue;
        if (backing && !changedMemKeys.has(backing.key)) continue;
        const rawList = backing ? backing.items : updatedStorage;
        const colChain = resolveColEffectiveChain(col);
        let renderList = (isChainDependentFeed(colFk) && colChain !== 'all')
          ? filterItemsByAveChain(rawList, colChain)
          : rawList;
        if (!renderList.length && rawList.length && (!backing || backing.key.startsWith('all:')) && cleanColChainFilter(col.chainFilter) === 'auto'
          && (colBase === 'monitor' || colBase === 'fav' || colBase === 'recent')) {
          renderList = rawList;
        }
        if (!renderList.some(it => {
          if (it?.kind === 'twitter' && Array.isArray(it.tokens)) {
            return it.tokens.some(tk => touchedSet.has(tokenMetaKeyFor(tk)));
          }
          return touchedSet.has(tokenMetaKeyFor(it));
        })) continue;
        const scopeKey = scopeIdFor(colChain, colFk);
        renderItemsIntoView(view, col, renderList, feedEmptyMsg.get(scopeKey) || '', []);
      }
      return;
    }

    const updatedRecentKeys = [];
    const updatedMonitorKeys = [];
    for (const [k, list] of memCache.entries()) {
      if (!Array.isArray(list) || !list.length) continue;
      if (k.endsWith(':recent')) {
        memCache.set(k, list.map(applyRememberedTokenMeta));
        updatedRecentKeys.push(k);
      } else if (k.endsWith(':monitor')) {
        memCache.set(k, list.map(applyRememberedTokenMeta));
        updatedMonitorKeys.push(k);
      }
    }
    if (updatedRecentKeys.length || updatedMonitorKeys.length) {
      persistMemCache(imm);
    }

    if (updatedRecentKeys.length) {
      if (memCache.has('all:recent')) {
        syncViewsForScope('recent', 'all', memCache.get('all:recent'));
      } else {
        for (const k of updatedRecentKeys) {
          const ch = k.split(':')[0] || 'all';
          syncViewsForScope('recent', ch, memCache.get(k));
        }
      }
    } else if (updatedStorage.length) {
      syncViewsForScope('recent', 'all', updatedStorage);
    }

    if (updatedMonitorKeys.length) {
      if (memCache.has('all:monitor')) {
        syncViewsForScope('monitor', 'all', memCache.get('all:monitor'));
      } else {
        for (const k of updatedMonitorKeys) {
          const ch = k.split(':')[0] || 'all';
          syncViewsForScope('monitor', ch, memCache.get(k));
        }
      }
    }

    for (const [k, list] of memCache.entries()) {
      if (!Array.isArray(list) || !list.length) continue;
      if (k.endsWith(':fav') || k.endsWith(':trending') || k.endsWith(':track')) {
        const idx = k.indexOf(':');
        const ch = idx > 0 ? k.slice(0, idx) : 'all';
        const fk = idx > 0 ? k.slice(idx + 1) : k;
        const enriched = list.map(applyRememberedTokenMeta);
        memCache.set(k, enriched);
        syncViewsForScope(fk, ch, enriched);
      }
    }
  }

  function flushWsTokenRefresh() {
    wsRefreshRafId = 0;
    if (!pendingWsTouchedKeys.size) return;
    const touched = new Set(pendingWsTouchedKeys);
    pendingWsTouchedKeys.clear();
    refreshTokenEnrichCaches({ immediate: false, touched });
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
  const aveNativePollState = new Map();

  function cancelAveNativePoll() {
    for (const st of aveNativePollState.values()) {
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
    aveNativePollState.clear();
  }

  function scheduleAveNativePoll(base) {
    if (base !== 'track' && base !== 'monitor') return false;
    if (!dock?.isConnected || (typeof document !== 'undefined' && document.hidden)) return false;
    const hasOpenCol = getCols().some(col => !col.collapsed && feedBaseKey(feedKeyForCol(col)) === base);
    if (!hasOpenCol) return false;

    let st = aveNativePollState.get(base);
    if (!st) {
      st = { lastAt: 0, pending: false, timer: 0, retryTimer: 0 };
      aveNativePollState.set(base, st);
    }

    const sigForList = list => {
      if (!Array.isArray(list) || !list.length) return '0';
      const top = list[0];
      return `${list.length}:${top?.id || top?.txHash || top?.href || top?.symbol || ''}:${top?.tsMs || top?.ts || ''}`;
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
      if (!dock?.isConnected || (typeof document !== 'undefined' && document.hidden)) return;
      st.lastAt = Date.now();
      const beforeSig = sigForList(getCache('all', base));
      syncFromLiveAveMainDom();
      const seenScopes = new Set();
      const promises = [];
      for (const col of getCols()) {
        if (col.collapsed) continue;
        const fk = feedKeyForCol(col);
        if (feedBaseKey(fk) !== base) continue;
        const colChain = resolveColEffectiveChain(col);
        const normChain = isChainDependentFeed(base) ? (normalizeAveChainKey(colChain || '') || 'solana') : 'all';
        const dedupeKey = `${base}:${normChain}`;
        if (seenScopes.has(dedupeKey)) continue;
        seenScopes.add(dedupeKey);
        const p = fetchAveFeedApi(base, colChain, 1, { force: true });
        if (p && typeof p.then === 'function') promises.push(p);
      }
      if (!isRetry && promises.length && typeof setTimeout === 'function') {
        Promise.allSettled(promises).then(() => {
          if (st.pending || st.timer || st.retryTimer || !dock?.isConnected || (typeof document !== 'undefined' && document.hidden)) return;
          if (sigForList(getCache('all', base)) !== beforeSig) return;
          st.retryTimer = setTimeout(() => {
            st.retryTimer = 0;
            if (!st.pending && !st.timer && dock?.isConnected) firePoll(true);
          }, WS_LAG_RETRY_MS);
          if (typeof st.retryTimer?.unref === 'function') st.retryTimer.unref();
        });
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
        if (st.pending && dock?.isConnected) firePoll(false);
      }, wait);
      if (typeof st.timer?.unref === 'function') st.timer.unref();
    }
    return true;
  }

  function cancelWsTokenRefresh() {
    if (wsRefreshRafId && typeof cancelAnimationFrame === 'function') {
      try { cancelAnimationFrame(wsRefreshRafId); } catch {}
    }
    wsRefreshRafId = 0;
    pendingWsTouchedKeys.clear();
  }

  function scheduleWsTokenRefresh(touchedKeys) {
    if (!touchedKeys || !touchedKeys.size) return;
    for (const k of touchedKeys) pendingWsTouchedKeys.add(k);
    if (typeof requestAnimationFrame === 'function') {
      if (wsRefreshRafId) return;
      wsRefreshRafId = requestAnimationFrame(flushWsTokenRefresh);
    } else {
      flushWsTokenRefresh();
    }
  }

  function enrichAveRecentTokensApi(items) {
    if (isSiteDisabled()) return Promise.resolve({ ok: false, count: 0, items: Array.isArray(items) ? items : [] });
    if (typeof fetch !== 'function') return Promise.resolve({ ok: false, count: 0, items: Array.isArray(items) ? items : [] });
    if (typeof document !== 'undefined' && document.hidden) return Promise.resolve({ ok: false, count: 0, items: Array.isArray(items) ? items : [] });
    const list = Array.isArray(items) ? items : [];
    const now = Date.now();
    const candidates = [];
    const seenKeys = new Set();

    for (const rawItem of list) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = applyRememberedTokenMeta(rawItem);
      const disp24 = resolveTokenDisplayPct(item, '24h');
      const hasAnyPct = !disp24.missing || (item.kind !== 'track' && typeof item.pct === 'string' && item.pct.trim() !== '');
      if (hasAnyPct) continue;
      const parsed = parseAveTokenHref(item.href || '', item.chain || '');
      const addr = String(item.address || parsed.address || '').trim();
      const chain = normalizeAveChainKey(item.chain || parsed.chain || '') || '';
      if (!addr || !chain || chain === 'all' || chain === 'auto') continue;
      const key = tokenMetaKeyFor({ ...item, address: addr, chain, href: parsed.href })
        || (chain + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr));
      if (!key || seenKeys.has(key) || recentEnrichInFlight.has(key)) continue;
      const lastAt = recentEnrichAttemptAt.get(key) || 0;
      if (lastAt && (now - lastAt < 20000)) continue;
      seenKeys.add(key);
      candidates.push({ addr, chain, key });
      if (candidates.length >= 24) break;
    }

    if (!candidates.length) {
      return Promise.resolve({ ok: false, count: 0, items: list.map(applyRememberedTokenMeta) });
    }

    for (const c of candidates) {
      recentEnrichAttemptAt.set(c.key, now);
      recentEnrichInFlight.add(c.key);
    }

    syncAveApiOriginsAttr();
    const origins = getAveApiOrigins();
    const headers = buildAveApiHeaders();

    const fetchOne = async ({ addr, chain, key }) => {
      try {
        const chainParams = chain === 'hyperliquid' ? ['hyperliquid', 'hyperevm'] : [chain];
        for (const chParam of chainParams) {
          const detailEp = `/v2api/token_info/v1/token/detail?token_id=${encodeURIComponent(addr + '-' + chParam)}`;
          for (const origin of origins) {
            try {
              const res = await fetch(origin + detailEp, { method: 'GET', headers });
              if (!res || !res.ok || res.status !== 200) continue;
              const body = await res.json();
              if (isAveApiErrorEnvelope(body)) continue;
              if ((Number(body.status) === 0 && !/^success$/i.test(String(body.msg || ''))) || (typeof body.msg === 'string' && /fail/i.test(body.msg))) continue;
              const t = body?.data?.token;
              if (!t || typeof t !== 'object') continue;
              const pairs = Array.isArray(body.data.pairs) ? body.data.pairs : [];
              const pair = pairs.slice().sort((a, b) => (Number(b?.volume_u_24h) || 0) - (Number(a?.volume_u_24h) || 0))[0] || null;
              const pairP24 = parsePctValue(pair?.price_change_24h) ?? parsePctValue(pair?.price_change) ?? parsePctValue(pair?.price_change_percent_24h);
              const tokP24 = parsePctValue(t.price_change_24h) ?? parsePctValue(t.price_change) ?? parsePctValue(t.price_change_percent_24h);
              const rec = {
                token_address: t.token || addr,
                chain: t.chain || chain,
                symbol: t.symbol,
                logo_url: t.logo_url,
                price_change_5m: pair?.price_change_5m,
                price_change_1h: pair?.price_change_1h,
                price_change_24h: pairP24 !== null ? pairP24 : tokP24
              };
              if (t.market_cap != null) rec.market_cap = t.market_cap;
              else if (t.fdv != null) rec.fdv = t.fdv;
              if (t.current_price_usd != null) rec.current_price_usd = t.current_price_usd;
              else if (t.uprice != null) rec.uprice = t.uprice;
              else if (t.price_usd != null) rec.price_usd = t.price_usd;
              else if (t.price != null) rec.price = t.price;
              if (t.total_supply != null) rec.total_supply = t.total_supply;
              for (const lpKey of ['launchpad', 'launch_platform', 'issue_platform', 'platform', 'dex', 'protocol', 'pool_type', 'launchpad_icon', 'launchpadIcon']) {
                if (t[lpKey] != null && rec[lpKey] == null) rec[lpKey] = t[lpKey];
                else if (pair?.[lpKey] != null && rec[lpKey] == null) rec[lpKey] = pair[lpKey];
              }
              const norm = normalizeAveTokenRecord(rec, chain, origin);
              if (norm) {
                preferredApiOrigin = origin;
                rememberTokenMeta(norm);
                return norm;
              }
            } catch {}
          }
        }
        return null;
      } finally {
        recentEnrichInFlight.delete(key);
      }
    };

    return Promise.all(candidates.map(fetchOne)).then(results => {
      const enrichedCount = results.filter(Boolean).length;
      if (enrichedCount > 0) {
        refreshTokenEnrichCaches();
      }
      return { ok: enrichedCount > 0, count: enrichedCount, items: list.map(applyRememberedTokenMeta) };
    });
  }

  function ensureAveFeederFrame() {
    if (framesByFeed.size > 0) cleanupAveFrames();
    return null;
  }

  const isZh = () => currentLang === 'zh';

  function part(tag, name) {
    const el = document.createElement(tag);
    el.setAttribute('data-xxav-sb-part', name);
    el.dataset.xxavSbPart = name;
    return el;
  }

  const ICON_PATHS = {
    cfg: ['M2 4h12', 'M2 8h12', 'M2 12h12', 'M5 2.5v3', 'M10.5 6.5v3', 'M6.5 10.5v3'],
    add: ['M8 3v10', 'M3 8h10'],
    refresh: ['M13.5 8a5.5 5.5 0 1 1-1.4-3.7', 'M13.5 2.5v3h-3'],
    open: ['M9.5 2.5h4v4', 'M7 9l6.5-6.5', 'M13.5 9v4.5h-11v-11H7'],
    collapse: ['M10 3.5L5.5 8 10 12.5'],
    expand: ['M6 3.5L10.5 8 6 12.5'],
    close: ['M4 4l8 8', 'M12 4l-8 8'],
    chevronDown: ['M3 4.5L6 7.5L9 4.5'],
    filter: ['M2 3h12l-4.5 5v4.5l-3 1.5V8z']
  };

  function makeSvgIcon(paths, size = 13, viewBox = '0 0 16 16') {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.6');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of paths) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      svg.append(p);
    }
    return svg;
  }

  const cleanColChainFilter = raw => (globalThis.xxAvePrefs?.cleanChainFilter
    ? globalThis.xxAvePrefs.cleanChainFilter(raw)
    : (() => {
      if (raw === null || raw === undefined || typeof raw === 'boolean') return 'auto';
      const norm = normalizeAveChainKey(raw);
      if (!norm || norm === 'auto') return 'auto';
      if (norm === 'all') return 'all';
      return AVE_SUPPORTED_CHAINS.includes(norm) ? norm : 'auto';
    })());

  const cleanColTrFilter = raw => (globalThis.xxAvePrefs?.cleanTrFilter
    ? globalThis.xxAvePrefs.cleanTrFilter(raw)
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
    if (typeof globalThis.xxAvePrefs?.cleanBg === 'function') {
      return globalThis.xxAvePrefs.cleanBg(raw);
    }
    if (typeof raw !== 'string') return '';
    const s = raw.trim();
    return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : '';
  }

  function applyColBgToAside(aside, rawBg) {
    if (!aside) return '';
    const bg = cleanColBg(rawBg);
    if (bg) {
      aside.style?.setProperty?.('--xxav-sb-bg', bg);
      if (aside.dataset) aside.dataset.customBg = 'true';
    } else {
      if (typeof aside.style?.removeProperty === 'function') {
        aside.style.removeProperty('--xxav-sb-bg');
      } else if (aside.style) {
        aside.style.setProperty?.('--xxav-sb-bg', '');
        delete aside.style['--xxav-sb-bg'];
      }
      if (aside.dataset) delete aside.dataset.customBg;
    }
    return bg;
  }

  function syncCfgBgControls(view, cleanBg, zh) {
    if (!view) return;
    if (Array.isArray(view.cfgBgSwatches)) {
      for (const btn of view.cfgBgSwatches) {
        const swBg = btn.dataset?.xxavBgSwatch || '';
        btn.setAttribute('aria-pressed', String(cleanBg === swBg));
      }
    }
    if (view.cfgBgPicker) {
      const targetVal = cleanBg || '#111114';
      if (String(view.cfgBgPicker.value || '').toLowerCase() !== targetVal) {
        view.cfgBgPicker.value = targetVal;
      }
      const pTitle = zh ? '自定义背景颜色' : 'Custom background color';
      view.cfgBgPicker.title = pTitle;
      view.cfgBgPicker.setAttribute('aria-label', pTitle);
    }
    if (view.cfgBgHex) {
      view.cfgBgHex.textContent = cleanBg ? cleanBg.toUpperCase() : (zh ? '默认' : 'Default');
    }
    if (view.cfgBgReset) {
      view.cfgBgReset.textContent = zh ? '重置' : 'Reset';
      view.cfgBgReset.disabled = !cleanBg;
    }
  }

  function applyColBg(view, colId, rawBg) {
    const nextBg = cleanColBg(rawBg);
    if (view?.aside) applyColBgToAside(view.aside, nextBg);
    syncCfgBgControls(view, nextBg, isZh());
    const curCols = getCols().map(c => (c.id === colId ? { ...c, bg: nextBg } : c));
    currentOpts = { ...currentOpts, sidebarCols: curCols, cols: curCols };
    const prefs = globalThis.xxAvePrefs;
    if (typeof prefs?.setColBg === 'function') {
      prefs.setColBg(colId, nextBg);
    } else if (typeof prefs?.updateCol === 'function') {
      prefs.updateCol(colId, { bg: nextBg });
    } else if (typeof prefs?.setCols === 'function') {
      prefs.setCols(curCols);
    }
    return nextBg;
  }

  function syncAsidePriceTop(aside, priceTop) {
    if (!aside?.dataset) return;
    if (priceTop) aside.dataset.xxavPriceTop = 'true';
    else delete aside.dataset.xxavPriceTop;
  }

  function syncRootPriceTopAttr(priceTop) {
    const root = typeof document !== 'undefined' ? document.documentElement : null;
    if (!root) return;
    if (priceTop) root.setAttribute?.('data-xxyy-ave-token-price-top', 'true');
    else root.removeAttribute?.('data-xxyy-ave-token-price-top');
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
    const prefs = globalThis.xxAvePrefs;
    if (typeof prefs?.setTokenPriceTop === 'function') prefs.setTokenPriceTop(priceTop);
    else prefs?.opt?.('tokenPriceTop', priceTop);
  }

  function applyTrackToken24hChoice(next) {
    const enabled = next !== false;
    currentOpts = { ...currentOpts, trackToken24h: enabled };
    for (const v of colViews.values()) {
      if (v.cfg24hRefs?.trackBtn) {
        v.cfg24hRefs.trackBtn.setAttribute('aria-pressed', String(enabled));
      }
    }
    for (const col of getCols()) {
      if (col.collapsed || feedBaseKey(feedKeyForCol(col)) !== 'track') continue;
      const view = colViews.get(col.id);
      if (view) {
        const backing = findAveBackingCacheForCol(col);
        if (backing?.items?.length) {
          const colFk = feedKeyForCol(col);
          const colChain = resolveColEffectiveChain(col);
          const renderList = (isChainDependentFeed(colFk) && colChain !== 'all')
            ? filterItemsByAveChain(backing.items, colChain)
            : backing.items;
          renderItemsIntoView(view, col, renderList, feedEmptyMsg.get(scopeIdFor(colChain, colFk)) || '', []);
        }
      }
      if (enabled) triggerColFeedLoad(col, false);
    }
    const prefs = globalThis.xxAvePrefs;
    if (typeof prefs?.setTrackToken24h === 'function') prefs.setTrackToken24h(enabled);
    else prefs?.opt?.('trackToken24h', enabled);
  }

  function applyHeaderToken24hChoice(next) {
    const enabled = next !== false;
    currentOpts = { ...currentOpts, headerToken24h: enabled };
    for (const v of colViews.values()) {
      if (v.cfg24hRefs?.headerBtn) {
        v.cfg24hRefs.headerBtn.setAttribute('aria-pressed', String(enabled));
      }
    }
    const prefs = globalThis.xxAvePrefs;
    if (typeof prefs?.setHeaderToken24h === 'function') prefs.setHeaderToken24h(enabled);
    else prefs?.opt?.('headerToken24h', enabled);
    try { globalThis.xxAveHelpers?.syncHeaderToken24h?.(); } catch {}
  }

  const CHAIN_UNIT_COLORS = Object.freeze({
    base: '#4C8DFF',
    eth: '#8EA2F2', ethereum: '#8EA2F2',
    arbitrum: '#28A0F0', arb: '#28A0F0',
    optimism: '#FF4D5E', op: '#FF4D5E',
    bsc: '#F0B90B', bnb: '#F0B90B',
    solana: '#B07CFF', sol: '#B07CFF',
    robinhood: '#CCFF00',
    abstract: '#2DD881',
    megaeth: '#FF8FA3',
    ink: '#9B6BFF',
    unichain: '#FF4FD8',
    monad: '#9D8CFF',
    avalanche: '#E84142', avax: '#E84142',
    hyperevm: '#97FCE4', hyperliquid: '#97FCE4', hype: '#97FCE4',
    elysium: '#F5A623',
    story: '#E2E8F0',
    plasma: '#4FD1C5',
    xlayer: '#D7DCE5', okb: '#D7DCE5',
    tempo: '#7DD3FC',
    arc: '#60A5FA',
    stable: '#26A17B',
    polygon: '#A47CF5', matic: '#A47CF5', pol: '#A47CF5',
    linea: '#61DFFF',
    blast: '#FCFC03',
    sonic: '#FE9A4C',
    berachain: '#C58B4E', bera: '#C58B4E',
    tron: '#FF4D4F', trx: '#FF4D4F',
    sui: '#4DA2FF',
    ton: '#0098EA',
    zksync: '#8C8DFC',
    scroll: '#F4C998',
    mantle: '#65B3AE', mnt: '#65B3AE'
  });

  const CHAIN_TITLE_OVERRIDES = Object.freeze({ eth: 'Ethereum', solana: 'Solana' });

  function chainUnitColor(chainRaw) {
    const raw = String(chainRaw || '').trim().toLowerCase();
    if (!raw) return '';
    if (Object.prototype.hasOwnProperty.call(CHAIN_UNIT_COLORS, raw)) return CHAIN_UNIT_COLORS[raw];
    const norm = normalizeAveChainKey(raw);
    return (norm && Object.prototype.hasOwnProperty.call(CHAIN_UNIT_COLORS, norm)) ? CHAIN_UNIT_COLORS[norm] : '';
  }

  const NATIVE_UNIT_SET = new Set(Object.values(AVE_CHAIN_UNITS).map(u => String(u || '').toUpperCase()).filter(Boolean));

  // Renders "<num> <UNIT>" as text + colored unit span; anything else stays plain text.
  // Always mutates via replaceChildren (never mixing textContent setter + replaceChildren) for fake-DOM compatibility.
  function setAmountWithUnit(el, text, chainRaw, unitHint = '') {
    if (!el) return;
    const str = String(text ?? '');
    const chain = normalizeAveChainKey(chainRaw || '') || '';
    const hasChain = Boolean(chain && chain !== 'all' && chain !== 'auto' && chain !== 'unknown');
    const color = hasChain ? chainUnitColor(chain) : '';
    const m = hasChain ? /^(.*?\S)\s+([A-Za-z][A-Za-z0-9.]{0,9})$/.exec(str) : null;
    const unit = m ? m[2].toUpperCase() : '';
    const hint = String(unitHint || '').toUpperCase();
    const isNative = Boolean(unit) && (unit === hint || NATIVE_UNIT_SET.has(unit));
    const sig = isNative ? (str + '|' + chain + '|' + color) : ('plain|' + str);
    if (el._xxAmtSig === sig) return;
    el._xxAmtSig = sig;
    if (typeof el.replaceChildren !== 'function') {
      el.textContent = str;
      return;
    }
    if (!str) {
      el.replaceChildren();
      return;
    }
    if (!isNative) {
      el.replaceChildren(str);
      return;
    }
    const existing = el.children?.length === 1 && el.children[0]?.className === 'xxav-sb-unit' ? el.children[0] : null;
    const span = existing || document.createElement('span');
    if (!existing) span.className = 'xxav-sb-unit';
    span.dataset.chain = chain;
    span.title = CHAIN_TITLE_OVERRIDES[chain] || AVE_CHAIN_LABELS[chain]?.en || chain;
    if (color) {
      span.style?.setProperty?.('--xxav-unit-color', color);
    } else if (typeof span.style?.removeProperty === 'function') {
      span.style.removeProperty('--xxav-unit-color');
    } else if (span.style) {
      delete span.style['--xxav-unit-color'];
    }
    if (typeof span.replaceChildren === 'function') span.replaceChildren(m[2]);
    else span.textContent = m[2];
    el.replaceChildren(m[1] + ' ', span);
  }

  const FONT_MIN_LOCAL = 9;
  const FONT_MAX_LOCAL = 24;
  const FONT_FIELDS_LOCAL = Object.freeze({
    monitor: ['title', 'mc', 'price', 'pct', 'age', 'value'],
    fav: ['title', 'mc', 'price', 'pct', 'age'],
    trending: ['title', 'mc', 'price', 'pct', 'age'],
    recent: ['title', 'mc', 'price', 'pct', 'age'],
    track: ['maker', 'side', 'amount', 'symbol', 'mc', 'time'],
    twitter: ['author', 'body', 'meta']
  });
  const FONT_PRESET_A = Object.freeze({ title: 12, mc: 11, price: 11, pct: 11, age: 10, value: 12, maker: 12, side: 11, amount: 12, symbol: 12, time: 10, author: 12, body: 12, meta: 10 });
  const FONT_PRESET_B = Object.freeze({ title: 13, mc: 12, price: 12, pct: 12, age: 11, value: 13, maker: 13, side: 12, amount: 13, symbol: 13, time: 11, author: 13, body: 13, meta: 11 });
  const FONT_DEFAULTS_LOCAL = FONT_PRESET_A;
  const FONT_PRESETS = Object.freeze({ a: FONT_PRESET_A, b: FONT_PRESET_B });
  const FONT_FIELD_LABELS = Object.freeze({
    title: ['名称', 'Symbol'], mc: ['市值', 'MC'], price: ['价格', 'Price'], pct: ['涨跌', 'Change'],
    age: ['时间', 'Age'], value: ['流入', 'Inflow'], maker: ['钱包', 'Wallet'], side: ['方向', 'Side'],
    amount: ['金额', 'Amount'], symbol: ['代币', 'Token'], time: ['时间', 'Time'],
    author: ['作者', 'Author'], body: ['正文', 'Body'], meta: ['附注', 'Meta']
  });

  function fontSpec() {
    const p = globalThis.xxAvePrefs;
    const fields = (p?.FONT_FIELDS && typeof p.FONT_FIELDS === 'object') ? p.FONT_FIELDS : FONT_FIELDS_LOCAL;
    const defs = (p?.FONT_DEFAULTS && typeof p.FONT_DEFAULTS === 'object') ? p.FONT_DEFAULTS : FONT_DEFAULTS_LOCAL;
    const min = Number.isFinite(p?.FONT_MIN) ? p.FONT_MIN : FONT_MIN_LOCAL;
    const max = Number.isFinite(p?.FONT_MAX) ? p.FONT_MAX : FONT_MAX_LOCAL;
    return { fields, defs, min, max };
  }

  function cleanColFonts(raw) {
    const { fields, min, max } = fontSpec();
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const feed of Object.keys(fields)) {
      const src = raw[feed];
      if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
      const clean = {};
      for (const field of fields[feed]) {
        const v = src[field];
        if (v === null || v === undefined || v === '') continue;
        const n = Number(v);
        if (!Number.isFinite(n)) continue;
        clean[field] = Math.min(max, Math.max(min, Math.round(n)));
      }
      if (Object.keys(clean).length) out[feed] = clean;
    }
    return out;
  }

  const fontFeedForCol = col => {
    const base = feedBaseKey(col?.active || 'monitor');
    return Object.prototype.hasOwnProperty.call(fontSpec().fields, base) ? base : 'monitor';
  };

  function detectColFontPreset(colOrFonts, feed) {
    const { fields, defs } = fontSpec();
    const isCol = Boolean(
      colOrFonts && typeof colOrFonts === 'object' && !Array.isArray(colOrFonts)
      && (Object.hasOwn(colOrFonts, 'fonts') || Object.hasOwn(colOrFonts, 'active') || Object.hasOwn(colOrFonts, 'tabs') || Object.hasOwn(colOrFonts, 'id'))
    );
    const cleaned = cleanColFonts(isCol ? colOrFonts.fonts : colOrFonts);
    let feedList;
    if (feed === 'all') {
      feedList = Object.keys(fields);
    } else if (typeof feed === 'string' && Object.hasOwn(fields, feed)) {
      feedList = [feed];
    } else if (isCol) {
      const activeFeed = fontFeedForCol(colOrFonts);
      feedList = Object.hasOwn(fields, activeFeed) ? [activeFeed] : Object.keys(fields);
    } else {
      feedList = Object.keys(fields);
    }
    if (!feedList.length) return '';
    let allB = true;
    let allA = true;
    for (const f of feedList) {
      const over = cleaned[f] || {};
      for (const field of fields[f]) {
        const eff = Object.hasOwn(over, field) ? over[field] : defs[field];
        if (eff !== FONT_PRESET_B[field]) allB = false;
        if (eff !== FONT_PRESET_A[field]) allA = false;
        if (!allB && !allA) return '';
      }
    }
    return allB ? 'b' : (allA ? 'a' : '');
  }

  function buildColPresetFonts(presetKey) {
    if (presetKey !== 'b') return {};
    const { fields } = fontSpec();
    const out = {};
    for (const f of Object.keys(fields)) {
      const feedMap = {};
      for (const field of fields[f]) feedMap[field] = FONT_PRESET_B[field];
      out[f] = feedMap;
    }
    return out;
  }

  function fontScaleForWidth(width) {
    const w = Number(width);
    const s = Number.isFinite(w) && w > 0 ? w / 288 : 1;
    return Math.round(Math.min(1.2, Math.max(0.88, s)) * 1000) / 1000;
  }

  function applyColFontsToAside(aside, col, width) {
    if (!aside?.style?.setProperty) return;
    const { defs } = fontSpec();
    const feed = fontFeedForCol(col);
    const over = cleanColFonts(col?.fonts)[feed] || {};
    for (const field of Object.keys(defs)) {
      const px = Number.isFinite(over[field]) ? over[field] : defs[field];
      aside.style.setProperty('--xxav-fs-' + field, px + 'px');
    }
    aside.style.setProperty('--xxav-fs-scale', String(fontScaleForWidth(width)));
    if (aside.dataset) aside.dataset.xxavFontFeed = feed;
  }

  function syncCfgFontControls(view, col) {
    if (!view?.cfgFontRows) return;
    const { defs, min, max } = fontSpec();
    const feed = fontFeedForCol(col);
    const over = cleanColFonts(col?.fonts)[feed] || {};
    let hasCustom = false;
    for (const [field, r] of Object.entries(view.cfgFontRows)) {
      const hasOverride = Object.hasOwn(over, field) && Number.isFinite(over[field]);
      const custom = hasOverride && over[field] !== defs[field];
      if (custom) hasCustom = true;
      const px = hasOverride ? over[field] : defs[field];
      const txt = px + 'px';
      if (r.val.textContent !== txt) r.val.textContent = txt;
      r.val.dataset.custom = String(custom);
      r.dec.disabled = px <= min;
      r.inc.disabled = px >= max;
    }
    if (view.cfgFontReset) view.cfgFontReset.disabled = !hasCustom;
    if (view.cfgFontPresets) {
      const activePreset = detectColFontPreset(col, feed);
      view.cfgFontPresets.a?.setAttribute('aria-pressed', String(activePreset === 'a'));
      view.cfgFontPresets.b?.setAttribute('aria-pressed', String(activePreset === 'b'));
    }
  }

  function applyColFontPresetLocal(view, colId, presetKey) {
    const key = String(presetKey || '').trim().toLowerCase();
    if (key !== 'a' && key !== 'b') return;
    const cur = getCols().find(c => c.id === colId);
    if (!cur) return;
    const nextFonts = cleanColFonts(buildColPresetFonts(key));
    const curCols = getCols().map(c => (c.id === colId ? { ...c, fonts: nextFonts } : c));
    currentOpts = { ...currentOpts, sidebarCols: curCols, cols: curCols };
    const nextCol = curCols.find(c => c.id === colId);
    const targetView = view || colViews.get(colId);
    if (targetView?.aside && nextCol) {
      applyColFontsToAside(targetView.aside, nextCol, clampColWidth(nextCol.width, 288));
    }
    if (targetView && nextCol) {
      syncCfgFontControls(targetView, nextCol);
    }
    const prefs = globalThis.xxAvePrefs;
    if (typeof prefs?.applyColFontPreset === 'function') {
      prefs.applyColFontPreset(colId, key);
    } else if (typeof prefs?.updateCol === 'function') {
      prefs.updateCol(colId, { fonts: nextFonts });
    } else if (typeof prefs?.setCols === 'function') {
      mutateCol(colId, c => { c.fonts = nextFonts; });
    }
  }

  function applyColFont(view, colId, feed, field, px) {
    const { defs } = fontSpec();
    const cur = getCols().find(c => c.id === colId);
    if (!cur) return;
    const fonts = cleanColFonts(cur.fonts);
    const feedFonts = { ...(fonts[feed] || {}) };
    if (field === null) {
      delete fonts[feed];
    } else if (px === null || px === undefined || px === defs[field]) {
      delete feedFonts[field];
      if (Object.keys(feedFonts).length) fonts[feed] = feedFonts;
      else delete fonts[feed];
    } else {
      feedFonts[field] = px;
      fonts[feed] = feedFonts;
    }
    const nextFonts = cleanColFonts(fonts);
    const curCols = getCols().map(c => (c.id === colId ? { ...c, fonts: nextFonts } : c));
    currentOpts = { ...currentOpts, sidebarCols: curCols, cols: curCols };
    const nextCol = curCols.find(c => c.id === colId);
    if (view?.aside) applyColFontsToAside(view.aside, nextCol, clampColWidth(nextCol.width, 288));
    syncCfgFontControls(view, nextCol);
    const prefs = globalThis.xxAvePrefs;
    if (field === null && typeof prefs?.resetColFonts === 'function') {
      prefs.resetColFonts(colId, feed);
    } else if (field !== null && typeof prefs?.setColFont === 'function') {
      prefs.setColFont(colId, feed, field, Number.isFinite(nextFonts[feed]?.[field]) ? nextFonts[feed][field] : null);
    } else if (typeof prefs?.updateCol === 'function') {
      prefs.updateCol(colId, { fonts: nextFonts });
    } else if (typeof prefs?.setCols === 'function') {
      prefs.setCols(curCols);
    }
  }

  function buildCfgFontSection(view, col, zh) {
    const box = view.cfgFontBox;
    if (!box) return;
    const { fields, defs, min, max } = fontSpec();
    const feed = fontFeedForCol(col);
    const sig = JSON.stringify([feed, zh, fields[feed]]);
    if (view.cfgFontSig !== sig) {
      view.cfgFontSig = sig;
      box.replaceChildren();
      const head = document.createElement('div');
      head.className = 'xxav-sb-cfg-font-head';
      const lbl = document.createElement('span');
      lbl.className = 'xxav-sb-cfg-font-lbl';
      const feedMeta = FEEDS[feed];
      lbl.textContent = (zh ? '字体大小' : 'Font size') + (feedMeta ? ' · ' + (zh ? feedMeta.zh : feedMeta.en) : '');
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'xxav-sb-cfg-font-reset';
      reset.textContent = zh ? '重置' : 'Reset';
      reset.addEventListener('click', e => {
        e.stopPropagation();
        applyColFont(view, col.id, feed, null, null);
      });
      head.append(lbl, reset);
      const presetRow = document.createElement('div');
      presetRow.className = 'xxav-sb-cfg-font-presets';
      presetRow.setAttribute('data-xxav-sb-part', 'cfg-font-presets');
      presetRow.dataset.xxavSbPart = 'cfg-font-presets';
      presetRow.setAttribute('role', 'group');
      presetRow.setAttribute('aria-label', zh ? '字号快速预设' : 'Quick font presets');
      const mkPresetBtn = (pKey, label, tip) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'xxav-sb-cfg-font-preset';
        b.setAttribute('data-font-preset', pKey);
        b.dataset.fontPreset = pKey;
        b.textContent = label;
        b.title = tip;
        b.setAttribute('aria-label', tip);
        b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', e => {
          e?.stopPropagation?.();
          applyColFontPresetLocal(view, col.id, pKey);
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
      grid.className = 'xxav-sb-cfg-font-grid';
      const rows = {};
      for (const field of (fields[feed] || [])) {
        const row = document.createElement('div');
        row.className = 'xxav-sb-cfg-font-row';
        row.dataset.xxavFontField = field;
        const name = document.createElement('span');
        name.className = 'xxav-sb-cfg-font-name';
        const pair = FONT_FIELD_LABELS[field] || [field, field];
        name.textContent = zh ? pair[0] : pair[1];
        const mkBtn = (txt, delta) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'xxav-sb-cfg-font-step';
          b.textContent = txt;
          b.setAttribute('aria-label', (zh ? pair[0] : pair[1]) + ' ' + (delta > 0 ? '+1px' : '-1px'));
          b.addEventListener('click', e => {
            e.stopPropagation();
            const curCol = getCols().find(c => c.id === col.id) || col;
            const curPx = cleanColFonts(curCol.fonts)[feed]?.[field] ?? defs[field];
            const next = Math.min(max, Math.max(min, curPx + delta));
            if (next !== curPx) applyColFont(view, col.id, feed, field, next);
          });
          return b;
        };
        const dec = mkBtn('−', -1);
        const val = document.createElement('span');
        val.className = 'xxav-sb-cfg-font-val';
        const inc = mkBtn('+', 1);
        row.append(name, dec, val, inc);
        rows[field] = { dec, val, inc };
        grid.append(row);
      }
      view.cfgFontRows = rows;
      view.cfgFontReset = reset;
      view.cfgFontPresets = { a: presetA, b: presetB };
      box.append(head, presetRow, grid);
    }
    syncCfgFontControls(view, col);
  }

  const getCols = () => {
    const rawCols = (Array.isArray(currentOpts.sidebarCols) && currentOpts.sidebarCols.length)
      ? currentOpts.sidebarCols
      : (Array.isArray(currentOpts.cols) && currentOpts.cols.length
        ? currentOpts.cols
        : globalThis.xxAvePrefs?.getCols?.());
    if (Array.isArray(rawCols) && rawCols.length) {
      return globalThis.xxAvePrefs?.cleanCols ? globalThis.xxAvePrefs.cleanCols(rawCols) : rawCols;
    }
    return globalThis.xxAvePrefs?.cleanCols?.(null, currentOpts.sidebarCollapsed) || [{
      id: 'c1',
      tabs: [...FEED_ORDER],
      active: 'monitor',
      collapsed: Boolean(currentOpts.sidebarCollapsed),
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

  function feedKeyForCol(col) {
    if (!col) return 'monitor';
    if (col.active === 'twitter' && (col.xSub === 'mine' || col.xSub === 'rec')) {
      return 'twitter_' + col.xSub;
    }
    return col.active || 'monitor';
  }

  function resolveColChain(col, fallbackChain = activeChain) {
    const cf = cleanColChainFilter(col?.chainFilter);
    if (cf === 'auto') return normalizeAveChainKey(fallbackChain || 'solana') || 'solana';
    return cf;
  }

  function resolveColEffectiveChain(col, fallbackChain = activeChain) {
    const fk = feedKeyForCol(col);
    if (!isChainDependentFeed(fk)) return 'all';
    const raw = resolveColChain(col, fallbackChain);
    if (raw === 'all' && fk !== 'monitor' && fk !== 'track' && fk !== 'fav' && fk !== 'recent') {
      return normalizeAveChainKey(fallbackChain || 'solana') || 'solana';
    }
    return raw;
  }

  function getColDisplayCache(col, colChain, fk) {
    const base = feedBaseKey(fk);
    const isMultiChainFeed = base === 'monitor' || base === 'track' || base === 'fav' || base === 'recent';
    const direct = getCache(colChain, fk);
    if (direct && direct.length) {
      return (isChainDependentFeed(fk) && colChain !== 'all')
        ? filterItemsByAveChain(direct, colChain)
        : direct;
    }
    if (colChain !== 'all' && isMultiChainFeed) {
      const multi = getCache('all', fk);
      if (multi && multi.length) {
        const filtered = filterItemsByAveChain(multi, colChain);
        if (filtered.length) {
          const cid = cacheId(colChain, fk);
          memCache.set(cid, filtered);
          const allFresh = warmCacheTs.get('all:' + fk) || Date.now();
          if (!warmCacheTs.has(cid)) warmCacheTs.set(cid, allFresh);
          return filtered;
        }
        if (cleanColChainFilter(col?.chainFilter) === 'auto') return multi;
      }
    }
    return null;
  }

  const scopeIdFor = (chain, fk) => (isChainDependentFeed(fk) ? (chain || 'solana') : 'all') + ':' + fk;

  const LEADING_EMOJI_RE = /^\s*(?:[#*0-9]\ufe0f?\u20e3|\p{Regional_Indicator}{2}|[\p{Extended_Pictographic}\p{Emoji_Presentation}](?:[\u200d\ufe0f\u{1f3fb}-\u{1f3ff}\p{Extended_Pictographic}\p{Emoji_Presentation}])*)+/u;

  function pickAvatarFallbackChar(raw) {
    const s = compact(String(raw ?? ''));
    if (!s) return '·';
    const hadLeadingEmoji = LEADING_EMOJI_RE.test(s);
    const rest = hadLeadingEmoji ? s.replace(LEADING_EMOJI_RE, '').trim() : s;
    if (!rest) return '·';
    const ch = Array.from(rest)[0] || '·';
    return (hadLeadingEmoji && /^[a-z]$/.test(ch)) ? ch.toUpperCase() : ch;
  }

  function makeAvatarBox(cls, url, fallbackText, failedUrl = '') {
    const box = document.createElement('span');
    box.className = cls;
    const cleanUrl = sanitizeHttpUrl(url || '');
    const fallbackGlyph = pickAvatarFallbackChar(fallbackText);
    if (cleanUrl && cleanUrl !== failedUrl) {
      const img = document.createElement('img');
      img.src = cleanUrl;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        if (box.dataset) box.dataset.failedUrl = cleanUrl;
        img.remove();
        const i = document.createElement('i');
        i.textContent = fallbackGlyph;
        box.append(i);
      };
      box.append(img);
    } else {
      if (cleanUrl && cleanUrl === failedUrl && box.dataset) {
        box.dataset.failedUrl = cleanUrl;
      }
      const i = document.createElement('i');
      i.textContent = fallbackGlyph;
      box.append(i);
    }
    return box;
  }

  function makeLaunchpadFallbackSvg(slug) {
    const meta = LAUNCHPAD_META[slug] || { label: slug || 'Launchpad', color: '#64748b', accent: '#ffffff', shape: 'letter' };
    const svg = makeSvgEl('svg', {
      viewBox: '0 0 16 16',
      width: '10',
      height: '10',
      'aria-hidden': 'true',
      class: 'xxav-sb-lp-svg'
    });
    svg.append(makeSvgEl('circle', { cx: '8', cy: '8', r: '8', fill: meta.color }));
    switch (meta.shape) {
      case 'pill':
        svg.append(makeSvgEl('rect', { x: '4.4', y: '5.5', width: '7.2', height: '5', rx: '2.5', fill: meta.accent, transform: 'rotate(-35 8 8)' }));
        svg.append(makeSvgEl('path', { d: 'M8 8 L11 5.6', stroke: meta.color, 'stroke-width': '1.2' }));
        break;
      case 'four':
        svg.append(makeSvgEl('circle', { cx: '6.3', cy: '6.3', r: '1.8', fill: meta.accent }));
        svg.append(makeSvgEl('circle', { cx: '9.7', cy: '6.3', r: '1.8', fill: meta.accent }));
        svg.append(makeSvgEl('circle', { cx: '6.3', cy: '9.7', r: '1.8', fill: meta.accent }));
        svg.append(makeSvgEl('circle', { cx: '9.7', cy: '9.7', r: '1.8', fill: meta.accent }));
        break;
      case 'flame':
        svg.append(makeSvgEl('path', { d: 'M8 3.2 C10.4 5.1 11.4 7.6 10.6 10.2 C10 11.7 8.9 12.4 8 12.4 C6.3 12.4 4.8 11 4.8 9 C4.8 6.8 6.4 5 8 3.2 Z', fill: meta.accent }));
        break;
      case 'rocket':
        svg.append(makeSvgEl('path', { d: 'M8 2.8 L11.4 10.8 L8 9.2 L4.6 10.8 Z', fill: meta.accent }));
        break;
      case 'moon':
        svg.append(makeSvgEl('path', { d: 'M9.8 3.4 A4.6 4.6 0 1 0 12.6 11.4 A3.8 3.8 0 0 1 9.8 3.4 Z', fill: meta.accent }));
        break;
      case 'bag':
        svg.append(makeSvgEl('rect', { x: '4.4', y: '5.6', width: '7.2', height: '6.6', rx: '1.6', fill: meta.accent }));
        svg.append(makeSvgEl('path', { d: 'M6.2 5.6 V4.5 a1.8 1.8 0 0 1 3.6 0 v1.1', fill: 'none', stroke: meta.accent, 'stroke-width': '1.3' }));
        break;
      case 'leaf':
        svg.append(makeSvgEl('path', { d: 'M12 4 C7.2 4 4.4 6.8 4.4 11.6 C9.2 11.6 12 8.8 12 4 Z', fill: meta.accent }));
        break;
      case 'bot':
        svg.append(makeSvgEl('rect', { x: '4.5', y: '5', width: '7', height: '6', rx: '1.6', fill: meta.accent }));
        svg.append(makeSvgEl('circle', { cx: '6.6', cy: '7.8', r: '0.8', fill: meta.color }));
        svg.append(makeSvgEl('circle', { cx: '9.4', cy: '7.8', r: '0.8', fill: meta.color }));
        break;
      case 'diamond':
        svg.append(makeSvgEl('path', { d: 'M8 3.2 L12.6 8 L8 12.8 L3.4 8 Z', fill: meta.accent }));
        break;
      case 'bolt':
        svg.append(makeSvgEl('path', { d: 'M9.2 2.8 L4.8 8.6 H7.8 L6.8 13.2 L11.4 7.2 H8.4 Z', fill: meta.accent }));
        break;
      case 'spark':
        svg.append(makeSvgEl('path', { d: 'M8 3 L9.3 6.7 L13 8 L9.3 9.3 L8 13 L6.7 9.3 L3 8 L6.7 6.7 Z', fill: meta.accent }));
        break;
      case 'orb':
        svg.append(makeSvgEl('circle', { cx: '8', cy: '8', r: '3.6', fill: meta.accent }));
        break;
      default: {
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
        break;
      }
    }
    return svg;
  }

  function makeLaunchpadBadgeNode(launchpad, launchpadIcon) {
    const cleanIcon = sanitizeLaunchpadIconUrl(launchpadIcon || '');
    const cleanLp = normalizeLaunchpadSlug(launchpad || '', false)
      || (cleanIcon ? (normalizeLaunchpadSlug(cleanIcon.match(/\/([^/?#]+?)\.(?:svg|png|webp|jpe?g|gif)(?:[?#].*)?$/i)?.[1] || '', false) || 'launchpad') : '');
    if (!cleanLp && !cleanIcon) return null;
    const badge = document.createElement('span');
    badge.className = 'xxav-sb-lp-badge';
    if (cleanLp) badge.dataset.launchpad = cleanLp;
    const title = LAUNCHPAD_META[cleanLp]?.label || cleanLp;
    if (title) badge.title = title;
    badge.setAttribute('aria-hidden', 'true');
    if (cleanIcon) {
      const img = document.createElement('img');
      img.src = cleanIcon;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        img.remove();
        if (cleanLp) badge.append(makeLaunchpadFallbackSvg(cleanLp));
        else badge.remove();
      };
      badge.append(img);
    } else {
      badge.append(makeLaunchpadFallbackSvg(cleanLp));
    }
    return badge;
  }

  function syncTokenAvatarBox(avBox, item) {
    if (!avBox || !item) return avBox;
    const safeUrl = sanitizeHttpUrl(item.avatar || '');
    const fallbackChar = pickAvatarFallbackChar(item.title || item.symbol);
    const nextAvKey = safeUrl + '|' + fallbackChar;
    let inner = avBox.querySelector?.('.xxav-sb-tok-av-inner');
    if (!inner || avBox.dataset?.avKey !== nextAvKey) {
      if (avBox.dataset) avBox.dataset.avKey = nextAvKey;
      const freshInner = makeAvatarBox('xxav-sb-tok-av-inner', safeUrl, item.title, inner?.dataset?.failedUrl || '');
      if (inner) {
        avBox.insertBefore(freshInner, inner);
        inner.remove();
      } else {
        avBox.insertBefore(freshInner, avBox.firstElementChild || null);
      }
    }
    const lp = normalizeLaunchpadSlug(item.launchpad || '', false);
    const lpIcon = sanitizeLaunchpadIconUrl(item.launchpadIcon || '');
    const nextLpKey = lp + '|' + lpIcon;
    if (avBox.dataset?.lpKey !== nextLpKey) {
      if (avBox.dataset) avBox.dataset.lpKey = nextLpKey;
      const oldBadge = avBox.querySelector?.('.xxav-sb-lp-badge');
      if (oldBadge) oldBadge.remove();
      const nextBadge = makeLaunchpadBadgeNode(lp, lpIcon);
      if (nextBadge) avBox.append(nextBadge);
    }
    return avBox;
  }

  function makeTokenAvatarBox(item) {
    const av = document.createElement('span');
    av.className = 'xxav-sb-tok-av';
    return syncTokenAvatarBox(av, item);
  }

  function syncTokenSubRow(subEl, item, liveAge, zh) {
    if (!subEl || !item) return;
    const priceText = String(item.price || '').trim()
      || (Number.isFinite(Number(item.priceNum)) && Number(item.priceNum) > 0 ? formatCompactPriceUsd(Number(item.priceNum)) : '');
    const mcText = item.mc
      ? ((zh ? '市值: ' : 'MC: ') + item.mc)
      : (priceText ? (liveAge || '') : (liveAge || '—'));
    const leftText = item.strategyGroup
      ? (mcText ? (mcText + ' · ' + item.strategyGroup) : item.strategyGroup)
      : mcText;

    let mcEl = subEl.querySelector?.('.xxav-sb-tok-mc') || null;
    if (leftText) {
      if (!mcEl) {
        mcEl = document.createElement('span');
        mcEl.className = 'xxav-sb-tok-mc';
        subEl.insertBefore(mcEl, subEl.firstElementChild || null);
      }
      if (mcEl.textContent !== leftText) mcEl.textContent = leftText;
      mcEl.hidden = false;
    } else if (mcEl) {
      mcEl.remove();
    }

    let priceEl = subEl.querySelector?.('.xxav-sb-tok-price') || null;
    if (priceText) {
      if (!priceEl) {
        priceEl = document.createElement('span');
        priceEl.className = 'xxav-sb-tok-price';
        subEl.append(priceEl);
      }
      if (priceEl.textContent !== priceText) priceEl.textContent = priceText;
      if (priceEl.title !== priceText) priceEl.title = priceText;
      priceEl.hidden = false;
    } else if (priceEl) {
      priceEl.remove();
    }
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

  function makeAveDefaultWalletSvg(seed) {
    const h = hashWalletSeed(seed);
    const palette = ['#14b8a6', '#3b82f6', '#a855f7', '#f59e0b', '#10b981', '#ec4899', '#06b6d4', '#eab308'];
    const c1 = palette[h % palette.length];
    const c2 = palette[(h + 2) % palette.length];
    const c3 = palette[(h + 5) % palette.length];
    const rot = ((h >>> 4) % 6) * 30;
    const svg = makeSvgEl('svg', {
      viewBox: '0 0 24 24',
      width: '16',
      height: '16',
      'aria-hidden': 'true',
      class: 'xxav-sb-av-default'
    });
    svg.append(makeSvgEl('circle', { cx: '12', cy: '12', r: '12', fill: '#0f172a' }));
    svg.append(makeSvgEl('circle', { cx: '12', cy: '12', r: '11', fill: 'none', stroke: c1, 'stroke-opacity': '0.35', 'stroke-width': '1.2' }));
    svg.append(makeSvgEl('polygon', {
      points: '12,3.5 19.5,7.8 19.5,16.2 12,20.5 4.5,16.2 4.5,7.8',
      fill: c1, 'fill-opacity': '0.85',
      transform: `rotate(${rot} 12 12)`
    }));
    svg.append(makeSvgEl('polygon', {
      points: '12,6.5 16.8,12 12,17.5 7.2,12',
      fill: c2
    }));
    svg.append(makeSvgEl('circle', { cx: '12', cy: '12', r: '2.3', fill: c3 }));
    return svg;
  }

  function makeWalletAvatarBox(url, seed = '') {
    const box = document.createElement('span');
    box.className = 'xxav-sb-av-wallet';
    const attachDefault = () => {
      delete box.dataset.empty;
      box.dataset.default = 'true';
      box.append(makeAveDefaultWalletSvg(seed));
    };
    const cleanUrl = sanitizeHttpUrl(url || '');
    if (cleanUrl) {
      const img = document.createElement('img');
      img.src = cleanUrl;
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
    const base = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://ave.ai';
    try { return new URL(href, base).pathname.toLowerCase(); } catch { return ''; }
  }

  function syncCurrentMarkers(listEl, curPath) {
    if (!listEl) return;
    for (const el of listEl.querySelectorAll?.('[data-xxav-sb-href]') || []) {
      const hp = el.dataset?.xxavSbHref || '';
      if (hp && hp === curPath) el.setAttribute('data-xxav-sb-current', 'true');
      else el.removeAttribute('data-xxav-sb-current');
    }
  }

  function triggerAveSpaNav(href, itemMeta = null) {
    if (!href) return false;
    const base = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://ave.ai';
    let u;
    try {
      u = new URL(href, base);
      if (u.origin !== base) return false;
    } catch {
      return false;
    }
    const targetPath = u.pathname + u.search + u.hash;
    const lowerPath = u.pathname.toLowerCase();
    if (/^\/token\//i.test(u.pathname)) {
      recordAveTokenVisit(itemMeta ? { ...itemMeta, href: targetPath } : targetPath);
    }
    for (const view of colViews.values()) {
      if (view.list) syncCurrentMarkers(view.list, lowerPath);
    }
    const rootEl = typeof document !== 'undefined' ? document.documentElement : null;
    if (rootEl) {
      rootEl.removeAttribute?.('data-xxav-spa-nav-ack');
      if (rootEl.dataset) delete rootEl.dataset.xxavSpaNavAck;
      rootEl.setAttribute?.('data-xxav-spa-nav', targetPath);
      if (rootEl.dataset) rootEl.dataset.xxavSpaNav = targetPath;
      try {
        const ev = typeof CustomEvent === 'function'
          ? new CustomEvent('xxav:spa-nav', { detail: { href: targetPath }, bubbles: false, cancelable: true })
          : { type: 'xxav:spa-nav', detail: { href: targetPath } };
        rootEl.dispatchEvent?.(ev);
      } catch {}
    }
    if (typeof globalThis.xxAveChartHelpers?.spaNavigateAve === 'function') {
      globalThis.xxAveChartHelpers.spaNavigateAve(targetPath);
      return true;
    }
    try {
      const router = typeof document !== 'undefined'
        ? document.querySelector?.('#__nuxt')?.__vue_app__?.config?.globalProperties?.$router
        : null;
      if (router && typeof router.push === 'function') {
        router.push(targetPath);
        return true;
      }
    } catch {}
    if (typeof setTimeout === 'function') {
      setTimeout(() => {
        try {
          const ack = rootEl?.getAttribute?.('data-xxav-spa-nav-ack') || rootEl?.dataset?.xxavSpaNavAck || '';
          const curNow = typeof location !== 'undefined'
            ? ((location.pathname || '') + (location.search || '') + (location.hash || ''))
            : '';
          if (ack === targetPath || curNow === targetPath) return;
          if (typeof window !== 'undefined' && window.history && typeof window.history.pushState === 'function') {
            window.history.pushState({}, '', targetPath);
            if (typeof PopStateEvent === 'function' && typeof window.dispatchEvent === 'function') {
              window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
            }
          }
        } catch {}
      }, 120);
    }
    return true;
  }

  function navigateHref(href, e, itemMeta = null) {
    if (!href) return;
    let u;
    try {
      const base = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://ave.ai';
      u = new URL(href, base);
      if (u.origin !== base) return;
    } catch { return; }

    if (/^\/token\//i.test(u.pathname)) {
      recordAveTokenVisit(itemMeta ? { ...itemMeta, href: u.pathname + u.search } : (u.pathname + u.search));
    }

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
    triggerAveSpaNav(u.pathname + u.search + u.hash, itemMeta);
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
    mutator(target, cols);
    const cleaned = globalThis.xxAvePrefs?.cleanCols ? globalThis.xxAvePrefs.cleanCols(cols) : cols;
    currentOpts = { ...currentOpts, sidebarCols: cleaned, cols: cleaned };
    if (typeof globalThis.xxAvePrefs?.setCols === 'function') {
      globalThis.xxAvePrefs.setCols(cleaned);
    } else if (typeof globalThis.xxAvePrefs?.updateCol === 'function') {
      const updated = cleaned.find(c => c.id === colId);
      if (updated) globalThis.xxAvePrefs.updateCol(colId, updated);
    }
  }

  function makeFavActionSvg(act) {
    if (act === 'pin') {
      const svg = makeSvgEl('svg', {
        viewBox: '0 0 12 12',
        width: '12',
        height: '12',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.35',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'aria-hidden': 'true'
      });
      for (const d of ['M2.5 2.2h7', 'M6 4.2v5.8', 'M3.5 6.7 6 4.2l2.5 2.5']) {
        svg.append(makeSvgEl('path', { d }));
      }
      return svg;
    }
    if (act === 'note') {
      const svg = makeSvgEl('svg', {
        viewBox: '0 0 12 12',
        width: '12',
        height: '12',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.25',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'aria-hidden': 'true'
      });
      for (const d of ['M8.6 1.8l1.6 1.6-6.2 6.2-2.1.5.5-2.1 6.2-6.2z', 'M7.4 3l1.6 1.6']) {
        svg.append(makeSvgEl('path', { d }));
      }
      return svg;
    }
    const svg = makeSvgEl('svg', {
      viewBox: '0 0 12 12',
      width: '12',
      height: '12',
      fill: 'currentColor',
      'aria-hidden': 'true'
    });
    svg.append(makeSvgEl('path', {
      d: 'M6 1.5l1.38 2.8 3.09.45-2.24 2.18.53 3.08L6 8.56 3.24 10.01l.53-3.08L1.53 4.75l3.09-.45L6 1.5z'
    }));
    return svg;
  }

  function resolveFavNoteFallbackChain(row, colIdOrChain = '') {
    const raw = String(colIdOrChain || '').trim();
    if (raw) {
      const col = getCols().find(c => c.id === raw);
      if (col) return resolveColEffectiveChain(col);
      const norm = normalizeAveChainKey(raw);
      if (norm && norm !== 'all') return norm;
    }
    const colId = row?._xxFavColId || row?.closest?.('aside[data-xxav-sb]')?.dataset?.colId || '';
    if (colId) {
      const col = getCols().find(c => c.id === colId);
      if (col) return resolveColEffectiveChain(col);
    }
    return normalizeAveChainKey(activeChain || 'solana') || 'solana';
  }

  function getFavNoteKey(item, fallbackChain = activeChain) {
    return getFavOrderKey(item, fallbackChain);
  }

  function getFavNoteForItem(item, fallbackChain = activeChain) {
    const key = getFavNoteKey(item, fallbackChain);
    if (!key) return '';
    const rawMap = currentOpts?.favNotes;
    if (!rawMap || typeof rawMap !== 'object') return '';
    const cleaned = globalThis.xxAvePrefs?.cleanFavNotes ? globalThis.xxAvePrefs.cleanFavNotes(rawMap) : rawMap;
    return typeof cleaned[key] === 'string' ? cleaned[key] : '';
  }

  function closeFavNoteEditor(row, item, zh, isFav = true, fallbackChain = '') {
    if (!row) return;
    if (row.dataset) delete row.dataset.favNoteEditing;
    row.removeAttribute?.('data-fav-note-editing');
    const hostView = row._xxFavView;
    if (hostView) hostView.editingFavNoteKey = '';
    const editor = row.querySelector?.('[data-fav-note-editor="true"]');
    if (editor) editor.remove();
    syncFavRowNote(row, item, zh, isFav, fallbackChain);
  }

  function saveFavTokenNote(item, noteText, colIdOrChain = '') {
    const fallbackChain = resolveFavNoteFallbackChain(null, colIdOrChain);
    const key = getFavNoteKey(item, fallbackChain);
    if (!key) return false;
    const rawClean = globalThis.xxAvePrefs?.cleanFavNotes
      ? (globalThis.xxAvePrefs.cleanFavNotes({ [key]: noteText })[key] || '')
      : String(noteText ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120);
    const prevMap = (currentOpts?.favNotes && typeof currentOpts.favNotes === 'object') ? { ...currentOpts.favNotes } : {};
    if (rawClean) prevMap[key] = rawClean;
    else delete prevMap[key];
    currentOpts = { ...(currentOpts || {}), favNotes: prevMap };
    globalThis.xxAvePrefs?.setFavNote?.(key, rawClean);
    const cols = getCols();
    for (const c of cols) {
      if (feedKeyForCol(c) !== 'fav') continue;
      const v = colViews.get(c.id);
      if (v && !c.collapsed) paintColumnView(v, c, cols.length);
    }
    return true;
  }

  function syncFavRowNote(row, item, zh, isFav = false, fallbackChain = '') {
    if (!row || typeof row.querySelector !== 'function') return;
    const fbChain = resolveFavNoteFallbackChain(row, fallbackChain);
    const isFavToken = Boolean(isFav) && row.dataset?.xxavSbKind === 'token';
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
      line.className = 'xxav-sb-fav-note-line';
      line.dataset.favNoteLine = 'true';
      line.setAttribute('data-fav-note-line', 'true');
      span = document.createElement('span');
      span.className = 'xxav-sb-fav-note-text';
      span.dataset.favNoteText = 'true';
      span.setAttribute('data-fav-note-text', 'true');
      line.append(span);
      row.append(line);
    } else if (!span) {
      span = document.createElement('span');
      span.className = 'xxav-sb-fav-note-text';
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
    if (!row || row.dataset?.xxavSbKind !== 'token') return;
    const zh = isZh();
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
    const hostView = row._xxFavView;
    if (hostView) hostView.editingFavNoteKey = key;

    const editor = document.createElement('div');
    editor.className = 'xxav-sb-fav-note-editor';
    editor.dataset.favNoteEditor = 'true';
    editor.setAttribute('data-fav-note-editor', 'true');

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'xxav-sb-fav-note-input';
    input.dataset.favNoteInput = 'true';
    input.setAttribute('data-fav-note-input', 'true');
    input.maxLength = 120;
    input.placeholder = zh ? '添加备注…' : 'Add note…';
    input.value = getFavNoteForItem(item, fbChain);
    input.setAttribute('aria-label', zh ? '代币备注' : 'Token note');

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'xxav-sb-fav-note-btn xxav-sb-fav-note-btn-save';
    saveBtn.dataset.favNoteSave = 'true';
    saveBtn.setAttribute('data-fav-note-save', 'true');
    saveBtn.textContent = zh ? '保存' : 'Save';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'xxav-sb-fav-note-btn xxav-sb-fav-note-btn-cancel';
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
      const liveColId = row._xxFavColId || colId;
      if (row.dataset) delete row.dataset.favNoteEditing;
      row.removeAttribute?.('data-fav-note-editing');
      if (hostView) hostView.editingFavNoteKey = '';
      editor.remove();
      saveFavTokenNote(liveItem, input.value, liveColId);
      syncFavRowNote(row, liveItem, isZh(), true, resolveFavNoteFallbackChain(row, liveColId));
    };
    const cancelEdit = e => {
      e?.preventDefault?.();
      e?.stopImmediatePropagation?.();
      e?.stopPropagation?.();
      const liveItem = row._xxItem || item;
      closeFavNoteEditor(row, liveItem, isZh(), true, resolveFavNoteFallbackChain(row, colId));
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

  function syncFavActionsNode(row, item, zh, isFav, isAtTop = false, colId = '') {
    if (!row) return;
    if (item) row._xxItem = item;
    if (colId) row._xxFavColId = colId;
    const existing = row.querySelector?.('[data-fav-actions]');
    if (!isFav) {
      if (existing) existing.remove();
      return;
    }
    let wrap = existing;
    if (!wrap) {
      wrap = document.createElement('span');
      wrap.className = 'xxav-sb-fav-acts';
      wrap.dataset.favActions = 'true';
      wrap.setAttribute('data-fav-actions', 'true');

      const mkBtn = act => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = act === 'pin'
          ? 'xxav-sb-fav-act xxav-sb-fav-pin'
          : (act === 'note' ? 'xxav-sb-fav-act xxav-sb-fav-note' : 'xxav-sb-fav-act xxav-sb-fav-unfav');
        b.dataset.favAct = act;
        b.setAttribute('data-fav-act', act);
        b.append(makeFavActionSvg(act));
        b.addEventListener('pointerdown', e => {
          e?.stopPropagation?.();
        });
        b.addEventListener('click', e => {
          e?.preventDefault?.();
          e?.stopPropagation?.();
          e?.stopImmediatePropagation?.();
          const targetItem = row._xxItem || item;
          const targetColId = row._xxFavColId || colId;
          if (!targetItem) return;
          if (act === 'pin') pinFavItemToTop(targetItem, targetColId);
          else if (act === 'note') openFavNoteEditor(row, targetItem, targetColId);
          else if (act === 'unfav') unfavoriteFavItem(targetItem, targetColId);
        });
        return b;
      };
      wrap.append(mkBtn('note'), mkBtn('pin'), mkBtn('unfav'));
      row.append(wrap);
    }
    const noteBtn = wrap.querySelector?.('[data-fav-act="note"]');
    if (noteBtn) {
      const hasNote = Boolean(getFavNoteForItem(row._xxItem || item, resolveFavNoteFallbackChain(row, colId)));
      noteBtn.dataset.hasNote = String(hasNote);
      noteBtn.setAttribute('data-has-note', String(hasNote));
      const noteTitle = hasNote ? (zh ? '编辑备注' : 'Edit note') : (zh ? '添加备注' : 'Add note');
      noteBtn.title = noteTitle;
      noteBtn.setAttribute('aria-label', noteTitle);
    }
    const pinBtn = wrap.querySelector?.('[data-fav-act="pin"]');
    if (pinBtn) {
      const pinTitle = isAtTop ? (zh ? '已置顶' : 'At top') : (zh ? '置顶' : 'Pin to top');
      pinBtn.dataset.pinnedTop = String(Boolean(isAtTop));
      pinBtn.setAttribute('data-pinned-top', String(Boolean(isAtTop)));
      pinBtn.title = pinTitle;
      pinBtn.setAttribute('aria-label', pinTitle);
    }
    const unfavBtn = wrap.querySelector?.('[data-fav-act="unfav"]');
    if (unfavBtn) {
      const unfavTitle = zh ? '取消收藏' : 'Unfavorite';
      unfavBtn.title = unfavTitle;
      unfavBtn.setAttribute('aria-label', unfavTitle);
    }
  }

  function pinFavItemToTop(item, colId = '') {
    if (!item || typeof item !== 'object') return [];
    const allCols = getCols();
    const targetCol = (colId && allCols.find(c => c.id === colId))
      || allCols.find(c => !c.collapsed && c.active === 'fav')
      || allCols.find(c => c.active === 'fav')
      || null;
    const fallbackChain = targetCol ? resolveColEffectiveChain(targetCol) : activeChain;
    const rawCache = (targetCol ? getColDisplayCache(targetCol, fallbackChain, 'fav') : null)
      || getCache('all', 'fav')
      || [];
    let visibleItems = rawCache;
    if (targetCol) {
      const tokSort = normalizeTokSortSpec(targetCol.tokSort);
      visibleItems = sortTokenItems(rawCache, tokSort);
      if (tokSort.dir === 'none' && cleanFavOrderList(currentOpts.favOrder).length) {
        visibleItems = applyFavManualOrder(visibleItems, currentOpts.favOrder, fallbackChain);
      }
    }
    const nextOrder = buildPinnedTopFavOrder(currentOpts.favOrder || [], visibleItems, item, fallbackChain);
    currentOpts = { ...currentOpts, favOrder: nextOrder };
    if (targetCol && normalizeTokSortSpec(targetCol.tokSort).dir !== 'none') {
      mutateCol(targetCol.id, c => {
        const prev = normalizeTokSortSpec(c.tokSort);
        c.tokSort = { period: prev.period, dir: 'none' };
      });
    }
    if (typeof globalThis.xxAvePrefs?.setFavOrder === 'function') {
      globalThis.xxAvePrefs.setFavOrder(nextOrder);
    }
    const refreshedCols = getCols();
    for (const c of refreshedCols) {
      if (c.collapsed || c.active !== 'fav') continue;
      const v = colViews.get(c.id);
      if (!v) continue;
      const prevTop = Math.max(Number(v.list?.scrollTop) || 0, Number(v.savedScrollTop) || 0);
      v.lastSig = '';
      paintColumnView(v, c, refreshedCols.length);
      if (v.list && prevTop > 0) {
        v.list.scrollTop = prevTop;
        v.savedScrollTop = prevTop;
      }
    }
    return nextOrder;
  }

  async function unfavoriteFavItem(item, _colId = '') {
    if (!item || typeof item !== 'object') return { ok: false, reason: 'invalid_item' };
    const parsed = parseAveTokenHref(item.href || '', item.chain || activeChain);
    const normChain = normalizeAveChainKey(item.chain || parsed.chain || activeChain || 'solana') || 'solana';
    const rawAddr = String(item.address || parsed.address || '').trim();
    const targetKey = normalizeFavOrderKey(getFavOrderKey(item, normChain));
    if (!targetKey) return { ok: false, reason: 'invalid_key' };

    const prevScopedEntries = [];
    const prevWarmEntries = [];
    for (const [k, list] of memCache.entries()) {
      if (k.endsWith(':fav')) {
        prevScopedEntries.push([k, Array.isArray(list) ? list.slice() : list]);
        if (warmCacheTs.has(k)) prevWarmEntries.push([k, warmCacheTs.get(k)]);
      }
    }
    const prevEmptyByScope = [];
    for (const c of getCols()) {
      if (c.active === 'fav') {
        const sk = scopeIdFor(resolveColEffectiveChain(c), 'fav');
        if (feedEmptyMsg.has(sk)) prevEmptyByScope.push([sk, feedEmptyMsg.get(sk)]);
      }
    }
    const prevAllEmpty = feedEmptyMsg.get('all:fav') || '';
    const prevFavOrder = cleanFavOrderList(currentOpts.favOrder || []);
    const prevScrollByCol = new Map();
    for (const c of getCols()) {
      if (c.active !== 'fav') continue;
      const v = colViews.get(c.id);
      if (v?.list) prevScrollByCol.set(c.id, Math.max(Number(v.list.scrollTop) || 0, Number(v.savedScrollTop) || 0));
    }

    const rerenderFavCols = (scrollMap, emptyMsgOverride = '') => {
      const colsNow = getCols();
      for (const c of colsNow) {
        if (c.collapsed || c.active !== 'fav') continue;
        const v = colViews.get(c.id);
        if (!v) continue;
        const colCh = resolveColEffectiveChain(c);
        const sk = scopeIdFor(colCh, 'fav');
        if (emptyMsgOverride && !(getCache(colCh, 'fav')?.length || getCache('all', 'fav')?.length)) {
          feedEmptyMsg.set(sk, emptyMsgOverride);
        }
        v.lastSig = '';
        paintColumnView(v, c, colsNow.length);
        const savedTop = scrollMap.get(c.id) || 0;
        if (v.list && savedTop > 0) {
          v.list.scrollTop = savedTop;
          v.savedScrollTop = savedTop;
        }
      }
    };

    recordFavTombstone(targetKey, normChain);
    for (const v of colViews.values()) {
      if (v && v.editingFavNoteKey && normalizeFavOrderKey(v.editingFavNoteKey) === targetKey) {
        v.editingFavNoteKey = '';
      }
    }
    for (const [k, list] of prevScopedEntries) {
      if (!Array.isArray(list)) continue;
      const kChain = k === 'all:fav' ? normChain : k.slice(0, k.length - 4);
      const nextList = list.filter(it => normalizeFavOrderKey(getFavOrderKey(it, kChain)) !== targetKey);
      if (nextList.length) {
        memCache.set(k, nextList);
      } else {
        memCache.delete(k);
        warmCacheTs.delete(k);
      }
    }
    const hasRemainingFav = Boolean(memCache.get('all:fav')?.length);
    const emptyFavMsg = hasRemainingFav ? '' : (isZh() ? '暂无自选代币' : 'No watchlisted tokens');
    if (emptyFavMsg) feedEmptyMsg.set('all:fav', emptyFavMsg);
    else feedEmptyMsg.delete('all:fav');
    persistMemCache(false);

    const nextFavOrder = prevFavOrder.filter(k => normalizeFavOrderKey(k) !== targetKey);
    if (nextFavOrder.length !== prevFavOrder.length) {
      currentOpts = { ...currentOpts, favOrder: nextFavOrder };
      if (typeof globalThis.xxAvePrefs?.setFavOrder === 'function') {
        globalThis.xxAvePrefs.setFavOrder(nextFavOrder);
      }
    }
    rerenderFavCols(prevScrollByCol, emptyFavMsg);

    if (typeof fetch !== 'function' || !rawAddr) {
      return { ok: true, localOnly: true };
    }

    const rollback = reason => {
      removeFavTombstone(targetKey, normChain);
      for (const k of [...memCache.keys()]) {
        if (k.endsWith(':fav')) {
          memCache.delete(k);
          warmCacheTs.delete(k);
        }
      }
      for (const [k, list] of prevScopedEntries) memCache.set(k, list);
      for (const [k, ts] of prevWarmEntries) warmCacheTs.set(k, ts);
      if (prevAllEmpty) feedEmptyMsg.set('all:fav', prevAllEmpty);
      else feedEmptyMsg.delete('all:fav');
      for (const c of getCols()) {
        if (c.active === 'fav') feedEmptyMsg.delete(scopeIdFor(resolveColEffectiveChain(c), 'fav'));
      }
      for (const [sk, msg] of prevEmptyByScope) feedEmptyMsg.set(sk, msg);
      persistMemCache(false);

      currentOpts = { ...currentOpts, favOrder: prevFavOrder };
      if (typeof globalThis.xxAvePrefs?.setFavOrder === 'function') {
        globalThis.xxAvePrefs.setFavOrder(prevFavOrder);
      }
      rerenderFavCols(prevScrollByCol, '');
      return { ok: false, rolledBack: true, reason };
    };

    const apiChain = normChain === 'hyperliquid' ? 'hyperevm' : normChain;
    const origins = getAveApiOrigins();
    const headers = { ...buildAveApiHeaders(), 'Content-Type': 'application/json' };
    const reqBody = JSON.stringify({ tokens: [{ token_address: rawAddr, token_chain: apiChain }] });
    let lastErr = 'request_failed';
    for (const origin of origins) {
      try {
        const res = await fetch(origin + '/v2api/uniform_monitor/v1/tokens/favorite/delete', {
          method: 'POST',
          headers,
          credentials: 'include',
          body: reqBody
        });
        if (!res) continue;
        if (!res.ok || res.status >= 400) {
          lastErr = 'http_' + res.status;
          continue;
        }
        let json = null;
        if (typeof res.json === 'function') {
          try { json = await res.json(); } catch {}
        }
        if (json && isAveApiErrorEnvelope(json)) {
          lastErr = 'api_error';
          continue;
        }
        preferredApiOrigin = origin;
        return { ok: true, origin };
      } catch {
        lastErr = 'network_error';
      }
    }
    return rollback(lastErr);
  }

  function buildTokenLinkNode(item, zh, newTab, curPath, period = '24h', opts = null) {
    const row = part('a', 'row');
    row._xxItem = item;
    if (opts?.colId) row._xxFavColId = opts.colId;
    row.setAttribute('data-xxav-sb-kind', 'token');
    row.dataset.xxavSbKind = 'token';
    const hp = normPath(item.href);
    if (hp) row.dataset.xxavSbHref = hp;
    if (hp && hp === curPath) row.setAttribute('data-xxav-sb-current', 'true');
    if (item.href) {
      row.href = item.href;
      if (newTab) { row.target = '_blank'; row.rel = 'noopener noreferrer'; }
      row.addEventListener('click', e => {
        if (isInsideFavActions(e?.target, row)) {
          e?.preventDefault?.();
          e?.stopPropagation?.();
          return;
        }
        const hostView = row._xxFavView;
        if (hostView && (hostView.favDragging || (hostView.suppressFavClickUntil && Date.now() <= hostView.suppressFavClickUntil))) {
          hostView.suppressFavClickUntil = 0;
          e?.preventDefault?.();
          e?.stopPropagation?.();
          e?.stopImmediatePropagation?.();
          return;
        }
        navigateHref(row._xxItem?.href || item.href, e, row._xxItem || item);
      });
    }

    const av = makeTokenAvatarBox(item);
    const top = document.createElement('div');
    top.className = 'xxav-sb-tok-top';
    const title = part('span', 'title');
    title.textContent = item.title;
    title.title = item.title || '';
    top.append(title);
    const liveAge = resolveItemDisplayAge(item);
    if (liveAge) {
      const age = document.createElement('span');
      age.className = 'xxav-sb-tok-age';
      age.textContent = liveAge;
      top.append(age);
    }

    const rawValue = String(item.value || '').trim();
    const hasInflowValue = Boolean(rawValue && !rawValue.endsWith('%'));
    const dispPct = resolveTokenDisplayPct(item, period);

    const val = part('span', 'value');
    val.className = 'xxav-sb-tok-val';
    val.dataset.down = String(Boolean(item.down));
    setAmountWithUnit(val, hasInflowValue ? rawValue : '', item.chain);

    const sub = part('span', 'sub');
    sub.className = 'xxav-sb-tok-sub';
    syncTokenSubRow(sub, item, liveAge, zh);

    const pct = part('span', 'pct');
    pct.className = 'xxav-sb-tok-pct';
    pct.dataset.period = period;
    pct.dataset.pctDown = String(Boolean(dispPct.down));
    pct.dataset.missing = dispPct.missing ? 'true' : 'false';
    if (!hasInflowValue) pct.dataset.solo = 'true';
    pct.textContent = dispPct.missing ? '--' : (dispPct.text || '');

    row.append(av, top, val, sub, pct);
    if (opts?.isFav) {
      syncFavActionsNode(row, item, zh, true, Boolean(opts.isAtTop), opts.colId || '');
      syncFavRowNote(row, item, zh, true, opts.colId || '');
    } else {
      syncFavRowNote(row, item, zh, false, opts?.colId || '');
    }
    return row;
  }

  function patchTokenLinkNode(row, item, zh, curPath, period = '24h', opts = null) {
    if (!row || !item) return false;
    row._xxItem = item;
    if (opts?.colId) row._xxFavColId = opts.colId;
    const hp = normPath(item.href);
    if (hp) {
      row.dataset.xxavSbHref = hp;
      if (hp === curPath) row.setAttribute('data-xxav-sb-current', 'true');
      else row.removeAttribute('data-xxav-sb-current');
    }
    const avEl = row.querySelector?.('.xxav-sb-tok-av');
    if (avEl) syncTokenAvatarBox(avEl, item);
    const titleEl = row.querySelector?.('[data-xxav-sb-part="title"]');
    if (titleEl && item.title && titleEl.textContent !== item.title) {
      titleEl.textContent = item.title;
      titleEl.title = item.title;
    }
    const rawValue = String(item.value || '').trim();
    const hasInflowValue = Boolean(rawValue && !rawValue.endsWith('%'));
    const dispPct = resolveTokenDisplayPct(item, period);
    const valEl = row.querySelector?.('[data-xxav-sb-part="value"]');
    if (valEl) {
      valEl.dataset.down = String(Boolean(item.down));
      const nextVal = hasInflowValue ? rawValue : '';
      setAmountWithUnit(valEl, nextVal, item.chain);
    }
    const liveAge = resolveItemDisplayAge(item);
    const ageEl = row.querySelector?.('.xxav-sb-tok-age');
    if (ageEl && liveAge && ageEl.textContent !== liveAge) ageEl.textContent = liveAge;
    const subEl = row.querySelector?.('[data-xxav-sb-part="sub"]');
    if (subEl) {
      syncTokenSubRow(subEl, item, liveAge, zh);
    }
    const pctEl = row.querySelector?.('[data-xxav-sb-part="pct"]');
    if (pctEl) {
      pctEl.dataset.period = period;
      pctEl.dataset.pctDown = String(Boolean(dispPct.down));
      pctEl.dataset.missing = dispPct.missing ? 'true' : 'false';
      if (!hasInflowValue) pctEl.dataset.solo = 'true';
      else delete pctEl.dataset.solo;
      const nextPct = dispPct.missing ? '--' : (dispPct.text || '');
      if (pctEl.textContent !== nextPct) pctEl.textContent = nextPct;
    }
    const isFavRow = (opts && 'isFav' in opts)
      ? Boolean(opts.isFav)
      : (row.dataset?.favDraggable === 'true' || row.getAttribute?.('data-fav-draggable') === 'true');
    syncFavActionsNode(row, item, zh, isFavRow, Boolean(opts?.isAtTop), opts?.colId || row._xxFavColId || '');
    syncFavRowNote(row, item, zh, isFavRow, opts?.colId || row._xxFavColId || '');
    return true;
  }

  function buildMonitorWalletsDom(wallets, _zh, newTab, chain = '') {
    const wBox = document.createElement('div');
    wBox.className = 'xxav-sb-mon-wallets';
    for (const w of wallets.slice(0, 6)) {
      if (!w || typeof w !== 'object') continue;
      const wRow = document.createElement('div');
      wRow.className = 'xxav-sb-mon-wrow';
      const dot = document.createElement('span');
      dot.className = 'xxav-sb-mon-wdot';
      const cleanWav = sanitizeHttpUrl(w.avatar || '');
      if (cleanWav) {
        const av = document.createElement('img');
        av.className = 'xxav-sb-mon-wav';
        av.src = cleanWav;
        av.alt = '';
        av.loading = 'lazy';
        av.referrerPolicy = 'no-referrer';
        av.onerror = () => { if (av.parentElement) av.replaceWith(dot); };
        wRow.append(av);
      } else {
        wRow.append(dot);
      }
      const nameEl = document.createElement(w.href ? 'a' : 'span');
      nameEl.className = 'xxav-sb-mon-wname';
      nameEl.textContent = w.remark || shortAddr(w.address) || '—';
      if (w.href) {
        nameEl.href = w.href;
        if (newTab) { nameEl.target = '_blank'; nameEl.rel = 'noopener noreferrer'; }
        nameEl.addEventListener('click', e => {
          e.stopPropagation();
          navigateHref(w.href, e);
        });
      }
      wRow.append(nameEl);
      const wAge = w.ts ? formatAgeFromTimestamp(w.ts) : (w.age || '');
      if (w.action || wAge) {
        const act = document.createElement('span');
        act.className = 'xxav-sb-mon-wact';
        act.textContent = [w.action, wAge].filter(Boolean).join(' · ');
        wRow.append(act);
      }
      if (w.inflow) {
        const inf = document.createElement('span');
        inf.className = 'xxav-sb-mon-inflow';
        inf.dataset.down = String(w.inflow.includes('-'));
        setAmountWithUnit(inf, w.inflow, chain);
        wRow.append(inf);
      }
      wBox.append(wRow);
    }
    return wBox;
  }

  function patchTrackCardNode(card, item, zh, curPath) {
    if (!card || !item) return false;
    const prev = card._xxItem || {};
    card._xxItem = item;
    const resolvedSide = item.side || item.dir || normalizeTrackSide(item);
    const actionSide = resolveTrackActionKey(item) || resolvedSide;
    const isDown = resolvedSide === 'sell' || Boolean(item.down);
    card.dataset.side = resolvedSide;
    card.dataset.down = String(isDown);
    const hp = normPath(item.href);
    if (hp) {
      card.dataset.xxavSbHref = hp;
      if (hp === curPath) card.setAttribute('data-xxav-sb-current', 'true');
      else card.removeAttribute('data-xxav-sb-current');
    } else {
      delete card.dataset.xxavSbHref;
      card.removeAttribute('data-xxav-sb-current');
    }

    const r1 = card.querySelector?.('.xxav-sb-tr-time');
    if (r1) {
      const tEl = r1.querySelector?.('time');
      const nextTime = item.time || (zh ? '实时' : 'Live');
      if (tEl && tEl.textContent !== nextTime) tEl.textContent = nextTime;
      const agoEl = r1.querySelector?.('span');
      const nextAgo = resolveItemDisplayAge(item);
      if (agoEl && agoEl.textContent !== nextAgo) agoEl.textContent = nextAgo;
    }

    const r2 = card.querySelector?.('.xxav-sb-tr-maker');
    if (r2) {
      const prevSeed = String(prev.walletAddress || prev.makerHref || prev.maker || '').trim();
      const avSeed = String(item.walletAddress || item.makerHref || item.maker || '').trim();
      if ((prev.walletAvatar || '') !== (item.walletAvatar || '') || prevSeed !== avSeed) {
        const oldAvW = r2.querySelector?.('.xxav-sb-av-wallet');
        const nextAvW = makeWalletAvatarBox(item.walletAvatar, avSeed);
        if (oldAvW) {
          r2.insertBefore(nextAvW, oldAvW);
          oldAvW.remove();
        } else {
          r2.insertBefore(nextAvW, r2.firstElementChild || null);
        }
      }
      const wBtn = r2.querySelector?.('.xxav-sb-wallet-btn');
      if (wBtn) {
        wBtn.disabled = !item.makerHref;
        const wb = wBtn.querySelector?.('b');
        if (wb) {
          const nextMaker = item.maker || 'Wallet';
          if (wb.textContent !== nextMaker) wb.textContent = nextMaker;
          wb.title = item.walletAddress ? `${nextMaker} (${item.walletAddress})` : nextMaker;
        }
      }
      let pnlEl = r2.querySelector?.('.xxav-sb-tr-pnl');
      if (item.pnl) {
        if (!pnlEl) {
          pnlEl = document.createElement('span');
          pnlEl.className = 'xxav-sb-tr-pnl';
          r2.append(pnlEl);
        }
        pnlEl.dataset.down = String(Boolean(item.pnlDown));
        if (pnlEl.textContent !== item.pnl) pnlEl.textContent = item.pnl;
      } else if (pnlEl) {
        pnlEl.remove();
      }
    }

    const r3 = card.querySelector?.('.xxav-sb-tr-trade');
    if (r3) {
      const dot = r3.querySelector?.('.xxav-sb-dot');
      if (dot) {
        if (actionSide) dot.dataset.side = actionSide;
        else delete dot.dataset.side;
      }
      const side = r3.querySelector?.('.xxav-sb-side');
      if (side) {
        if (actionSide) side.dataset.side = actionSide;
        else delete side.dataset.side;
        const nextSideText = item.sideText || '—';
        if (side.textContent !== nextSideText) side.textContent = nextSideText;
      }
      const amtEl = r3.querySelector?.('.xxav-sb-amt');
      if (amtEl) setAmountWithUnit(amtEl, item.amount || '—', item.chain, item.nativeUnit);
      const pill = r3.querySelector?.('.xxav-sb-tok-pill');
      if (pill) {
        const nextSym = item.symbol || 'TOKEN';
        pill.title = nextSym;
        if ((prev.avatar || '') !== (item.avatar || '') || (prev.symbol || '') !== (item.symbol || '')) {
          const oldAvTok = pill.querySelector?.('.xxav-sb-av-tok');
          const nextAvTok = makeAvatarBox('xxav-sb-av-tok', item.avatar, nextSym, oldAvTok?.dataset?.failedUrl || '');
          if (oldAvTok) {
            pill.insertBefore(nextAvTok, oldAvTok);
            oldAvTok.remove();
          } else {
            pill.insertBefore(nextAvTok, pill.firstElementChild || null);
          }
        }
        const symEl = pill.querySelector?.('em');
        if (symEl) {
          if (symEl.textContent !== nextSym) symEl.textContent = nextSym;
          symEl.title = nextSym;
        }
      }
      syncTrackCard24hBadge(r3, item);
    }

    const r4 = card.querySelector?.('.xxav-sb-tr-foot');
    if (r4) {
      const nextFoot = (item.mc ? ((zh ? '市值 ' : 'MC ') + item.mc) : (item.chain || '').toUpperCase()) || '—';
      if (r4.textContent !== nextFoot) r4.textContent = nextFoot;
    }
    return true;
  }

  function resolveTrackCard24h(item) {
    if (!item || typeof item !== 'object') return null;
    if (currentOpts?.trackToken24h === false) return null;
    const raw = (item.pct24h !== undefined && item.pct24h !== null && String(item.pct24h).trim() !== '')
      ? item.pct24h
      : ((item.pcts?.['24h'] !== undefined && item.pcts?.['24h'] !== null && String(item.pcts['24h']).trim() !== '') ? item.pcts['24h'] : item.pct24hNum);
    let badge = (raw !== undefined && raw !== null && String(raw).trim() !== '')
      ? format24hPctBadge(raw)
      : null;
    if (!badge) {
      const parsed = parseAveTokenHref(item.href || '', item.chain || '');
      const addr = item.address || parsed.address || '';
      const ch = item.chain || parsed.chain || '';
      badge = getToken24hPct(ch, addr);
    }
    return badge;
  }

  function syncTrackCard24hBadge(r3, item) {
    if (!r3) return;
    const badge = resolveTrackCard24h(item);
    let el = r3.querySelector?.('[data-track-24h]');
    if (!badge) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement('span');
      el.className = 'xxav-sb-tr-24h';
      el.dataset.track24h = 'true';
      el.setAttribute('data-track-24h', 'true');
      const pill = r3.querySelector?.('.xxav-sb-tok-pill');
      if (pill && pill.parentElement === r3) {
        r3.insertBefore(el, pill.nextSibling || null);
      } else {
        r3.append(el);
      }
    }
    if (el.textContent !== badge.text) el.textContent = badge.text;
    el.dataset.pctDown = String(Boolean(badge.down));
    el.setAttribute('data-pct-down', String(Boolean(badge.down)));
    if (badge.flat) {
      el.dataset.pctFlat = 'true';
      el.setAttribute('data-pct-flat', 'true');
    } else {
      if (el.dataset) delete el.dataset.pctFlat;
      el.removeAttribute?.('data-pct-flat');
    }
    el.title = `24h: ${badge.text}`;
  }

  function renderFormattedTweetBody(el, text, tokens = [], newTab = false) {
    if (!el) return;
    const str = String(text || '');
    if (!str) {
      el.textContent = '';
      return;
    }
    const tokenMap = new Map();
    for (const tk of Array.isArray(tokens) ? tokens : []) {
      const sym = String(tk?.symbol || '').replace(/^\$+/, '').trim().toUpperCase();
      if (sym && !tokenMap.has(sym)) tokenMap.set(sym, tk);
    }
    const pattern = /(https?:\/\/[^\s<>"'`]+|\$[A-Za-z][A-Za-z0-9_]{0,19}|@[A-Za-z0-9_]{1,24})/g;
    if (typeof document.createDocumentFragment !== 'function' || typeof document.createTextNode !== 'function') {
      el.textContent = str;
      return;
    }
    const frag = document.createDocumentFragment();
    let lastIdx = 0;
    let match;
    while ((match = pattern.exec(str)) !== null) {
      if (match.index > lastIdx) {
        frag.append(document.createTextNode(str.slice(lastIdx, match.index)));
      }
      const partTxt = match[0];
      if (partTxt.startsWith('http://') || partTxt.startsWith('https://')) {
        const cleanUrl = sanitizeHttpUrl(partTxt.replace(/[),.;:!?]+$/, ''));
        if (cleanUrl) {
          const a = document.createElement('a');
          a.className = 'xxav-sb-tw-inline-url';
          a.href = cleanUrl;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = partTxt;
          a.addEventListener('click', e => e.stopPropagation());
          frag.append(a);
        } else {
          frag.append(document.createTextNode(partTxt));
        }
      } else if (partTxt.startsWith('$')) {
        const symKey = partTxt.slice(1).toUpperCase();
        const tok = tokenMap.get(symKey);
        if (tok && tok.href) {
          const a = document.createElement('a');
          a.className = 'xxav-sb-tw-cashtag';
          a.href = tok.href;
          if (newTab) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
          a.textContent = partTxt;
          a.addEventListener('click', e => {
            e.stopPropagation();
            navigateHref(tok.href, e, tok);
          });
          frag.append(a);
        } else {
          const sp = document.createElement('span');
          sp.className = 'xxav-sb-tw-cashtag';
          sp.textContent = partTxt;
          frag.append(sp);
        }
      } else if (partTxt.startsWith('@')) {
        const handleClean = partTxt.slice(1);
        const a = document.createElement('a');
        a.className = 'xxav-sb-tw-mention';
        a.href = 'https://x.com/' + encodeURIComponent(handleClean);
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = partTxt;
        a.addEventListener('click', e => e.stopPropagation());
        frag.append(a);
      }
      lastIdx = pattern.lastIndex;
    }
    if (lastIdx < str.length) {
      frag.append(document.createTextNode(str.slice(lastIdx)));
    }
    if (typeof el.replaceChildren === 'function') el.replaceChildren(frag);
    else { el.textContent = ''; el.append(frag); }
  }

  function cloneSanitizedParsedNode(srcNode, baseOrigin = 'https://ave.ai', depth = 0) {
    if (!srcNode || depth > 14) return null;
    if (srcNode.nodeType === 3) {
      return document.createTextNode(srcNode.nodeValue ?? srcNode.textContent ?? '');
    }
    if (srcNode.nodeType !== 1) return null;
    const rawTag = String(srcNode.tagName || '').toLowerCase();
    if (!rawTag || SOCIAL_SKIP_TAGS.has(rawTag)) return null;
    const tag = rawTag === 'button' ? 'span' : (SOCIAL_ALLOWED_TAGS.has(rawTag) ? rawTag : 'div');
    const el = document.createElement(tag);
    const cls = srcNode.getAttribute?.('class');
    if (cls) el.className = cls;
    const title = srcNode.getAttribute?.('title');
    if (title) el.title = title;
    const alt = srcNode.getAttribute?.('alt');
    if (alt && tag === 'img') el.alt = alt;
    if (tag === 'a') {
      const rawHref = String(srcNode.getAttribute?.('href') || '').trim();
      const tokAttr = srcNode.getAttribute?.('data-xxav-token-href') || '';
      const candTokHref = tokAttr || (rawHref.includes('/token/') ? rawHref : '');
      if (candTokHref) {
        const parsed = parseAveTokenHref(candTokHref, activeChain);
        const targetHref = parsed.href || candTokHref;
        el.href = targetHref;
        el.setAttribute('data-xxav-token-href', targetHref);
      } else {
        const safeUrl = sanitizeHttpUrl(rawHref, baseOrigin);
        if (safeUrl) {
          el.href = safeUrl;
          el.target = '_blank';
          el.rel = 'noopener noreferrer';
        }
      }
    } else if (tag === 'img') {
      const safeSrc = unwrapImgUrl(srcNode.getAttribute?.('src') || '', baseOrigin)?.src || '';
      if (!safeSrc) return null;
      el.src = safeSrc;
      el.loading = 'lazy';
      el.referrerPolicy = 'no-referrer';
      el.onerror = () => el.remove();
    } else if (tag === 'video') {
      const safeSrc = sanitizeHttpUrl(srcNode.getAttribute?.('src') || '', baseOrigin);
      const safePoster = unwrapImgUrl(srcNode.getAttribute?.('poster') || '', baseOrigin)?.src || '';
      if (!safeSrc && !safePoster) return null;
      if (safeSrc) el.src = safeSrc;
      if (safePoster) el.poster = safePoster;
      el.controls = true;
      el.playsInline = true;
      el.preload = 'metadata';
    } else if (tag === 'source') {
      const safeSrc = sanitizeHttpUrl(srcNode.getAttribute?.('src') || '', baseOrigin);
      if (!safeSrc) return null;
      el.src = safeSrc;
      const typeAttr = srcNode.getAttribute?.('type');
      if (typeAttr) el.setAttribute('type', typeAttr);
    }
    for (const ch of srcNode.childNodes || []) {
      const cloned = cloneSanitizedParsedNode(ch, baseOrigin, depth + 1);
      if (cloned) el.append(cloned);
    }
    return el;
  }

  function mountSanitizedNativeHtml(container, htmlStr, tokens = []) {
    if (!container) return;
    const cleaned = sanitizeSocialHtmlString(htmlStr);
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://ave.ai';
    if (!cleaned) {
      if (typeof container.replaceChildren === 'function') container.replaceChildren();
      else container.textContent = '';
      return;
    }
    if (typeof DOMParser === 'function') {
      try {
        const parsedDoc = new DOMParser().parseFromString(cleaned, 'text/html');
        const frag = document.createDocumentFragment();
        for (const ch of parsedDoc?.body?.childNodes || []) {
          const cloned = cloneSanitizedParsedNode(ch, baseOrigin, 0);
          if (cloned) frag.append(cloned);
        }
        if (typeof container.replaceChildren === 'function') container.replaceChildren(frag);
        else { container.textContent = ''; container.append(frag); }
      } catch {
        container.textContent = '';
      }
    } else {
      container.innerHTML = cleaned;
    }
    if (!container._xxClickBound) {
      container._xxClickBound = true;
      container.addEventListener('click', e => {
        const anchor = e?.target?.closest?.('a, [data-xxav-token-href]');
        if (!anchor) return;
        const tokHref = anchor.getAttribute?.('data-xxav-token-href') || '';
        const href = tokHref || anchor.getAttribute?.('href') || '';
        if (!href) return;
        e.stopPropagation();
        if (tokHref || href.includes('/token/')) {
          const curCard = container.closest?.('[data-xxav-sb-kind="twitter"]');
          const curTokens = curCard?._xxItem?.tokens || tokens;
          const matchedTok = (Array.isArray(curTokens) ? curTokens : []).find(tk => normPath(tk?.href) === normPath(href)) || curTokens?.[0];
          navigateHref(href, e, matchedTok);
        }
      });
    }
  }

  function buildTwitterLinkCardNode(linkCard) {
    if (!linkCard || typeof linkCard !== 'object') return null;
    const safeUrl = sanitizeHttpUrl(linkCard.url || '');
    if (!safeUrl && !linkCard.title && !linkCard.description) return null;
    const el = document.createElement(safeUrl ? 'a' : 'div');
    el.className = 'xxav-sb-tw-linkcard';
    if (safeUrl) {
      el.href = safeUrl;
      el.target = '_blank';
      el.rel = 'noopener noreferrer';
      el.addEventListener('click', e => e.stopPropagation());
    }
    const safeImg = sanitizeHttpUrl(linkCard.image || '');
    if (safeImg) {
      const img = document.createElement('img');
      img.className = 'xxav-sb-tw-linkcard-img';
      img.src = safeImg;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => img.remove();
      el.append(img);
    }
    const meta = document.createElement('div');
    meta.className = 'xxav-sb-tw-linkcard-meta';
    const domainStr = linkCard.domain || linkCard.displayUrl || '';
    if (domainStr) {
      const dom = document.createElement('span');
      dom.className = 'xxav-sb-tw-linkcard-domain';
      dom.textContent = domainStr;
      meta.append(dom);
    }
    if (linkCard.title) {
      const ttl = document.createElement('span');
      ttl.className = 'xxav-sb-tw-linkcard-title';
      ttl.textContent = linkCard.title;
      meta.append(ttl);
    }
    if (linkCard.description) {
      const desc = document.createElement('span');
      desc.className = 'xxav-sb-tw-linkcard-desc';
      desc.textContent = linkCard.description;
      meta.append(desc);
    }
    if (!meta.childNodes.length && safeUrl) {
      const ttl = document.createElement('span');
      ttl.className = 'xxav-sb-tw-linkcard-title';
      ttl.textContent = safeUrl;
      meta.append(ttl);
    }
    el.append(meta);
    return el;
  }

  function buildTwitterMediaNodes(item, tokens = [], newTab = false, isQuote = false) {
    const out = [];
    const video = item?.video && typeof item.video === 'object' ? item.video : null;
    const safeVidUrl = sanitizeHttpUrl(video?.url || '');
    const safeVidPoster = sanitizeHttpUrl(video?.poster || '');
    if (safeVidUrl || safeVidPoster) {
      const wrap = document.createElement('div');
      wrap.className = 'xxav-sb-tw-video-wrap';
      if (safeVidUrl) {
        const vid = document.createElement('video');
        vid.className = 'xxav-sb-tw-video';
        vid.src = safeVidUrl;
        if (safeVidPoster) vid.poster = safeVidPoster;
        vid.controls = true;
        vid.playsInline = true;
        vid.preload = 'metadata';
        vid.addEventListener('click', e => e.stopPropagation());
        wrap.append(vid);
      } else {
        const posterImg = document.createElement('img');
        posterImg.className = isQuote ? 'xxav-sb-tw-quote-media' : 'xxav-sb-tw-media';
        posterImg.src = safeVidPoster;
        posterImg.alt = '';
        posterImg.loading = 'lazy';
        posterImg.referrerPolicy = 'no-referrer';
        posterImg.onerror = () => wrap.remove();
        wrap.append(posterImg);
      }
      const badge = document.createElement('span');
      badge.className = 'xxav-sb-tw-video-badge';
      badge.textContent = video?.duration > 0
        ? ('▶ ' + Math.max(1, Math.round((Number(video.duration) > 1000 ? Number(video.duration) / 1000 : Number(video.duration)))) + 's')
        : '▶ Video';
      wrap.append(badge);
      out.push(wrap);
    } else {
      const imgs = [];
      for (const rawU of Array.isArray(item?.images) ? item.images : []) {
        const u = sanitizeHttpUrl(rawU || '');
        if (u && !imgs.includes(u) && imgs.length < 4) imgs.push(u);
      }
      if (!imgs.length && item?.mediaUrl) {
        const u = sanitizeHttpUrl(item.mediaUrl);
        if (u) imgs.push(u);
      }
      if (imgs.length > 1) {
        const grid = document.createElement('div');
        grid.className = 'xxav-sb-tw-media-grid';
        grid.dataset.count = String(imgs.length);
        for (const u of imgs) {
          const im = document.createElement('img');
          im.className = 'xxav-sb-tw-media';
          im.src = u;
          im.alt = '';
          im.loading = 'lazy';
          im.referrerPolicy = 'no-referrer';
          im.onerror = () => im.remove();
          grid.append(im);
        }
        out.push(grid);
      } else if (imgs.length === 1) {
        const im = document.createElement('img');
        im.className = isQuote ? 'xxav-sb-tw-quote-media' : 'xxav-sb-tw-media';
        im.src = imgs[0];
        im.alt = '';
        im.loading = 'lazy';
        im.referrerPolicy = 'no-referrer';
        im.onerror = () => im.remove();
        out.push(im);
      }
    }
    const lcNode = buildTwitterLinkCardNode(item?.linkCard);
    if (lcNode) out.push(lcNode);
    return out;
  }

  function buildTwitterNestedBlock(sub, isReply = false, tokens = [], newTab = false) {
    if (!sub || typeof sub !== 'object') return null;
    const box = document.createElement(isReply ? 'div' : 'blockquote');
    box.className = isReply ? 'xxav-sb-tw-reply' : 'xxav-sb-tw-quote';
    const subAgo = resolveItemDisplayAge(sub);
    if (sub.author || sub.handle || subAgo) {
      const head = document.createElement('div');
      head.className = 'xxav-sb-tw-quote-head';
      if (isReply) {
        const lbl = document.createElement('span');
        lbl.className = 'xxav-sb-tw-reply-lbl';
        lbl.textContent = isZh() ? '回复' : 'Replying to';
        head.append(lbl);
      }
      if (sub.author) {
        const qa = document.createElement('span');
        qa.className = 'xxav-sb-tw-quote-author';
        qa.textContent = sub.author;
        head.append(qa);
      }
      if (sub.verified) {
        const vb = document.createElement('span');
        vb.className = 'xxav-sb-tw-verified';
        vb.textContent = '✓';
        vb.title = 'Verified';
        head.append(vb);
      }
      if (sub.handle && sub.handle !== sub.author) {
        const qh = document.createElement('span');
        qh.className = 'xxav-sb-tw-quote-handle';
        qh.textContent = sub.handle;
        head.append(qh);
      }
      if (subAgo) {
        const qAgo = document.createElement('span');
        qAgo.className = 'xxav-sb-tw-ago';
        qAgo.textContent = subAgo;
        head.append(qAgo);
      }
      box.append(head);
    }
    const subBody = sub.body || sub.text || '';
    if (subBody) {
      const qt = document.createElement('p');
      qt.className = 'xxav-sb-tw-quote-text';
      renderFormattedTweetBody(qt, subBody, tokens, newTab);
      box.append(qt);
    }
    if (sub.translation) {
      const tr = document.createElement('div');
      tr.className = 'xxav-sb-tw-trans';
      tr.textContent = sub.translation;
      box.append(tr);
    }
    for (const mNode of buildTwitterMediaNodes(sub, tokens, newTab, true)) {
      box.append(mNode);
    }
    return box;
  }

  function syncTwitterTokensRow(card, item, newTab) {
    const tokens = Array.isArray(item?.tokens) ? item.tokens.filter(t => t && t.href) : [];
    const sig = JSON.stringify(tokens.map(t => [t.href, t.symbol, t.avatar, t.mc, t.pct24h]));
    let toksEl = card.querySelector?.('.xxav-sb-tw-tokens') || null;
    if (!tokens.length) {
      if (toksEl) toksEl.remove();
      card._xxTwTokSig = '';
      return;
    }
    if (card._xxTwTokSig === sig && toksEl) return;
    card._xxTwTokSig = sig;
    if (!toksEl) {
      toksEl = document.createElement('div');
      toksEl.className = 'xxav-sb-tw-tokens';
      card.append(toksEl);
    } else if (typeof toksEl.replaceChildren === 'function') {
      toksEl.replaceChildren();
    } else {
      toksEl.textContent = '';
    }
    for (const tk of tokens) {
      const ca = document.createElement('a');
      ca.className = 'xxav-sb-tw-ca';
      ca.href = tk.href;
      if (newTab) { ca.target = '_blank'; ca.rel = 'noopener noreferrer'; }
      ca.addEventListener('click', e => {
        e.stopPropagation();
        navigateHref(tk.href, e, tk);
      });
      const safeTkAv = sanitizeHttpUrl(tk.avatar || '');
      if (safeTkAv) {
        const im = document.createElement('img');
        im.src = safeTkAv;
        im.alt = '';
        im.referrerPolicy = 'no-referrer';
        im.onerror = () => im.remove();
        ca.append(im);
      }
      const sp = document.createElement('span');
      sp.textContent = tk.symbol || shortAddr(tk.address);
      ca.append(sp);
      if (tk.mc) {
        const mcSp = document.createElement('em');
        mcSp.className = 'xxav-sb-tw-ca-mc';
        mcSp.textContent = tk.mc;
        ca.append(mcSp);
      }
      if (tk.pct24h) {
        const pctSp = document.createElement('em');
        pctSp.className = 'xxav-sb-tw-ca-pct';
        pctSp.dataset.down = String(String(tk.pct24h).trim().startsWith('-'));
        pctSp.textContent = tk.pct24h;
        ca.append(pctSp);
      }
      toksEl.append(ca);
    }
  }

  function syncTwitterCardContent(card, item, zh, newTab, curPath) {
    if (!card || !item) return false;
    const prev = card._xxItem || {};
    card._xxItem = item;
    const targetHref = item.href || '';
    if (targetHref) {
      const hp = normPath(targetHref);
      card.dataset.xxavSbHref = hp;
      if (hp && hp === curPath) card.setAttribute('data-xxav-sb-current', 'true');
      else card.removeAttribute('data-xxav-sb-current');
      card.tabIndex = 0;
    } else {
      delete card.dataset.xxavSbHref;
      card.removeAttribute('data-xxav-sb-current');
    }

    let head = card.querySelector?.('.xxav-sb-tw-head') || null;
    if (!head) {
      head = document.createElement('div');
      head.className = 'xxav-sb-tw-head';
      card.insertBefore(head, card.firstElementChild || null);
    }
    let av = head.querySelector?.('.xxav-sb-tw-av') || null;
    if (!av || (prev.authorAvatar || '') !== (item.authorAvatar || '') || (prev.author || '') !== (item.author || '')) {
      const nextAv = makeAvatarBox('xxav-sb-tw-av', item.authorAvatar, item.author);
      if (av) {
        head.insertBefore(nextAv, av);
        av.remove();
      } else {
        head.insertBefore(nextAv, head.firstElementChild || null);
      }
      av = nextAv;
    }
    let who = head.querySelector?.('.xxav-sb-tw-who') || null;
    if (!who) {
      who = document.createElement('div');
      who.className = 'xxav-sb-tw-who';
      head.insertBefore(who, av?.nextSibling || null);
    }
    let nameEl = who.querySelector?.('.xxav-sb-tw-name') || null;
    if (!nameEl) {
      nameEl = document.createElement('span');
      nameEl.className = 'xxav-sb-tw-name';
      who.append(nameEl);
    }
    const nextAuthor = item.author || 'Feed';
    if (nameEl.textContent !== nextAuthor) nameEl.textContent = nextAuthor;

    let verEl = who.querySelector?.('.xxav-sb-tw-verified') || null;
    if (item.verified) {
      if (!verEl) {
        verEl = document.createElement('span');
        verEl.className = 'xxav-sb-tw-verified';
        verEl.textContent = '✓';
        verEl.title = 'Verified';
        verEl.setAttribute('aria-label', 'Verified');
        who.insertBefore(verEl, nameEl.nextSibling || null);
      }
    } else if (verEl) {
      verEl.remove();
    }

    let handleEl = who.querySelector?.('.xxav-sb-tw-handle') || null;
    if (item.handle) {
      if (!handleEl) {
        handleEl = document.createElement('span');
        handleEl.className = 'xxav-sb-tw-handle';
        who.append(handleEl);
      }
      if (handleEl.textContent !== item.handle) handleEl.textContent = item.handle;
    } else if (handleEl) {
      handleEl.remove();
    }

    let actEl = head.querySelector?.('.xxav-sb-tw-act') || null;
    if (item.action) {
      if (!actEl) {
        actEl = document.createElement('span');
        actEl.className = 'xxav-sb-tw-act';
        head.insertBefore(actEl, head.querySelector?.('.xxav-sb-tw-ago') || null);
      }
      if (actEl.textContent !== item.action) actEl.textContent = item.action;
    } else if (actEl) {
      actEl.remove();
    }

    let agoEl = head.querySelector?.('.xxav-sb-tw-ago') || null;
    if (!agoEl) {
      agoEl = document.createElement('span');
      agoEl.className = 'xxav-sb-tw-ago';
      head.insertBefore(agoEl, head.querySelector?.('.xxav-sb-tw-ext') || null);
    }
    const nextAgo = resolveItemDisplayAge(item);
    if (agoEl.textContent !== nextAgo) agoEl.textContent = nextAgo;

    const safeTweet = sanitizeHttpUrl(item.tweetUrl || '');
    let extEl = head.querySelector?.('.xxav-sb-tw-ext') || null;
    if (safeTweet) {
      if (!extEl) {
        extEl = document.createElement('a');
        extEl.className = 'xxav-sb-tw-ext';
        extEl.target = '_blank';
        extEl.rel = 'noopener noreferrer';
        extEl.textContent = '↗';
        extEl.addEventListener('click', e => e.stopPropagation());
        head.append(extEl);
      }
      if (extEl.href !== safeTweet) extEl.href = safeTweet;
    } else if (extEl) {
      extEl.remove();
    }

    const bodySig = JSON.stringify([
      item.nativeCardHtml || '',
      item.postTitle || '',
      item.body || '',
      item.translation || '',
      item.replyTo || null,
      item.quoted || item.quote || null,
      item.video || null,
      item.images || null,
      item.mediaUrl || '',
      item.linkCard || null,
      (item.tokens || []).map(t => t?.href || ''),
      newTab,
      zh
    ]);
    let contentWrap = card.querySelector?.('.xxav-sb-tw-content') || null;
    if (!contentWrap || card._xxTwBodySig !== bodySig) {
      card._xxTwBodySig = bodySig;
      if (!contentWrap) {
        contentWrap = document.createElement('div');
        contentWrap.className = 'xxav-sb-tw-content';
        card.insertBefore(contentWrap, card.querySelector?.('.xxav-sb-tw-tokens') || null);
      } else if (typeof contentWrap.replaceChildren === 'function') {
        contentWrap.replaceChildren();
      } else {
        contentWrap.textContent = '';
      }

      if (item.nativeCardHtml) {
        const nativeBox = document.createElement('div');
        nativeBox.className = 'xxav-sb-tw-native-body';
        mountSanitizedNativeHtml(nativeBox, item.nativeCardHtml, item.tokens || []);
        contentWrap.append(nativeBox);
      } else {
        const replyBlock = buildTwitterNestedBlock(item.replyTo, true, item.tokens || [], newTab);
        if (replyBlock) contentWrap.append(replyBlock);
        if (item.postTitle) {
          const ttlEl = document.createElement('div');
          ttlEl.className = 'xxav-sb-tw-title';
          ttlEl.textContent = item.postTitle;
          contentWrap.append(ttlEl);
        }
        if (item.body) {
          const bodyP = document.createElement('p');
          bodyP.className = 'xxav-sb-tw-body';
          renderFormattedTweetBody(bodyP, item.body, item.tokens || [], newTab);
          contentWrap.append(bodyP);
        }
        if (item.translation) {
          const transEl = document.createElement('div');
          transEl.className = 'xxav-sb-tw-trans';
          transEl.textContent = item.translation;
          contentWrap.append(transEl);
        }
        const qBlock = buildTwitterNestedBlock(item.quoted || item.quote, false, item.tokens || [], newTab);
        if (qBlock) contentWrap.append(qBlock);
        for (const mNode of buildTwitterMediaNodes(item, item.tokens || [], newTab, false)) {
          contentWrap.append(mNode);
        }
      }
    }

    syncTwitterTokensRow(card, item, newTab);
    return true;
  }

  function patchTwitterCardNode(card, item, zh, curPath, newTab = false) {
    return syncTwitterCardContent(card, item, zh, newTab, curPath);
  }

  function patchMonitorCardNode(wrap, item, zh, curPath, newTab, displayPeriod = '24h') {
    if (!wrap || !item) return false;
    const prevChain = wrap._xxItem?.chain || parseAveTokenHref(wrap._xxItem?.href || '').chain || '';
    const nextChain = item.chain || parseAveTokenHref(item.href || '').chain || '';
    wrap._xxItem = item;
    const linkEl = wrap.querySelector?.('a[data-xxav-sb-kind="token"]');
    if (linkEl) patchTokenLinkNode(linkEl, item, zh, curPath, displayPeriod);
    const nextWalletsSig = JSON.stringify(item.wallets || []);
    if (wrap._xxWalletsSig === nextWalletsSig) {
      if (prevChain !== nextChain && Array.isArray(item.wallets) && item.wallets.length) {
        const infEls = wrap.querySelectorAll?.('.xxav-sb-mon-inflow') || [];
        let idx = 0;
        for (const w of item.wallets.slice(0, 6)) {
          if (!w || typeof w !== 'object' || !w.inflow) continue;
          if (infEls[idx]) setAmountWithUnit(infEls[idx], w.inflow, nextChain);
          idx++;
        }
      }
    } else {
      wrap._xxWalletsSig = nextWalletsSig;
      const oldWallets = wrap.querySelector?.('.xxav-sb-mon-wallets');
      if (oldWallets) oldWallets.remove();
      if (Array.isArray(item.wallets) && item.wallets.length) {
        wrap.append(buildMonitorWalletsDom(item.wallets, zh, newTab, nextChain));
      }
    }
    return true;
  }

  function buildItemNode(item, zh, newTab, curPath, period = '24h', itemKeyOverride = '') {
    if (item.kind === 'track') {
      const resolvedSide = item.side || item.dir || normalizeTrackSide(item);
      const actionSide = resolveTrackActionKey(item) || resolvedSide;
      const isDown = resolvedSide === 'sell' || Boolean(item.down);
      const card = document.createElement('div');
      card._xxItem = item;
      card.setAttribute('data-xxav-sb-part', 'row');
      card.setAttribute('data-xxav-sb-kind', 'track');
      card.dataset.xxavSbPart = 'row';
      card.dataset.xxavSbKind = 'track';
      card.dataset.side = resolvedSide;
      card.dataset.down = String(isDown);
      const key = itemKeyOverride || getStreamItemKey(item);
      if (key) card.dataset.xxavSbItemId = key;
      card.tabIndex = 0;
      const hp = normPath(item.href);
      if (hp) card.dataset.xxavSbHref = hp;
      if (hp && hp === curPath) card.setAttribute('data-xxav-sb-current', 'true');
      card.addEventListener('click', e => navigateHref(card._xxItem?.href, e, card._xxItem));
      card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') navigateHref(card._xxItem?.href, e, card._xxItem); });

      const r1 = document.createElement('div');
      r1.className = 'xxav-sb-tr-time';
      const tEl = document.createElement('time');
      tEl.textContent = item.time || (zh ? '实时' : 'Live');
      const agoEl = document.createElement('span');
      agoEl.textContent = resolveItemDisplayAge(item);
      r1.append(tEl, agoEl);

      const r2 = document.createElement('div');
      r2.className = 'xxav-sb-tr-maker';
      const avSeed = String(item.walletAddress || item.makerHref || item.maker || '').trim();
      const avW = makeWalletAvatarBox(item.walletAvatar, avSeed);
      const wBtn = document.createElement('button');
      wBtn.type = 'button';
      wBtn.className = 'xxav-sb-wallet-btn';
      const wb = document.createElement('b');
      wb.textContent = item.maker || 'Wallet';
      wb.title = item.walletAddress ? `${wb.textContent} (${item.walletAddress})` : wb.textContent;
      wBtn.append(wb);
      wBtn.disabled = !item.makerHref;
      wBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (card._xxItem?.makerHref) navigateHref(card._xxItem.makerHref, e);
      });
      r2.append(avW, wBtn);
      if (item.pnl) {
        const pnl = document.createElement('span');
        pnl.className = 'xxav-sb-tr-pnl';
        pnl.dataset.down = String(Boolean(item.pnlDown));
        pnl.textContent = item.pnl;
        r2.append(pnl);
      }

      const r3 = document.createElement('div');
      r3.className = 'xxav-sb-tr-trade';
      const dot = document.createElement('i');
      dot.className = 'xxav-sb-dot';
      dot.dataset.side = actionSide;
      const side = document.createElement('span');
      side.className = 'xxav-sb-side';
      side.dataset.side = actionSide;
      side.textContent = item.sideText || '—';
      const amt = document.createElement('em');
      amt.className = 'xxav-sb-amt';
      setAmountWithUnit(amt, item.amount || '—', item.chain, item.nativeUnit);
      const pill = document.createElement('span');
      pill.className = 'xxav-sb-tok-pill';
      const fullSym = item.symbol || 'TOKEN';
      pill.title = fullSym;
      const avTok = makeAvatarBox('xxav-sb-av-tok', item.avatar, fullSym);
      const sym = document.createElement('em');
      sym.textContent = fullSym;
      sym.title = fullSym;
      pill.append(avTok, sym);
      r3.append(dot, side, amt, pill);
      syncTrackCard24hBadge(r3, item);

      const r4 = document.createElement('div');
      r4.className = 'xxav-sb-tr-foot';
      r4.textContent = (item.mc ? ((zh ? '市值 ' : 'MC ') + item.mc) : (item.chain || '').toUpperCase()) || '—';

      card.append(r1, r2, r3, r4);
      return card;
    }

    if (item.kind === 'monitor') {
      const wrap = document.createElement('div');
      wrap._xxItem = item;
      wrap._xxWalletsSig = JSON.stringify(item.wallets || []);
      wrap.setAttribute('data-xxav-sb-part', 'row');
      wrap.setAttribute('data-xxav-sb-kind', 'monitor');
      wrap.dataset.xxavSbPart = 'row';
      wrap.dataset.xxavSbKind = 'monitor';
      const key = itemKeyOverride || getStreamItemKey(item);
      if (key) wrap.dataset.xxavSbItemId = key;
      const link = buildTokenLinkNode(item, zh, newTab, curPath, period);
      wrap.append(link);
      if (Array.isArray(item.wallets) && item.wallets.length) {
        wrap.append(buildMonitorWalletsDom(item.wallets, zh, newTab, item.chain || parseAveTokenHref(item.href || '').chain || ''));
      }
      return wrap;
    }

    if (item.kind === 'twitter') {
      const card = document.createElement('div');
      card._xxItem = item;
      card.setAttribute('data-xxav-sb-part', 'row');
      card.setAttribute('data-xxav-sb-kind', 'twitter');
      card.dataset.xxavSbPart = 'row';
      card.dataset.xxavSbKind = 'twitter';
      const key = itemKeyOverride || getStreamItemKey(item);
      if (key) card.dataset.xxavSbItemId = key;
      card.addEventListener('click', e => {
        if (e?.target?.closest?.('a, button')) return;
        const live = card._xxItem;
        if (live?.href) navigateHref(live.href, e, live.tokens?.[0]);
      });
      syncTwitterCardContent(card, item, zh, newTab, curPath);
      return card;
    }

    return buildTokenLinkNode(item, zh, newTab, curPath, period);
  }

  function refreshNodeAges(node, itemOverride = null, nowMs = Date.now()) {
    const item = itemOverride || node?._xxItem;
    if (!node || !item) return;
    if (itemOverride) node._xxItem = itemOverride;
    const liveAge = resolveItemDisplayAge(item, nowMs);
    if (!liveAge) return;
    const kind = node.dataset?.xxavSbKind || item.kind;
    if (kind === 'token') {
      const ageEl = node.querySelector?.('.xxav-sb-tok-age');
      if (ageEl && ageEl.textContent !== liveAge) ageEl.textContent = liveAge;
    } else if (kind === 'track') {
      const ageEl = node.querySelector?.('.xxav-sb-tr-time > span');
      if (ageEl && ageEl.textContent !== liveAge) ageEl.textContent = liveAge;
    } else if (kind === 'twitter') {
      const ageEl = node.querySelector?.('.xxav-sb-tw-ago');
      if (ageEl && ageEl.textContent !== liveAge) ageEl.textContent = liveAge;
    } else if (kind === 'monitor') {
      const link = node.querySelector?.('a[data-xxav-sb-kind="token"]');
      const ageEl = link?.querySelector?.('.xxav-sb-tok-age');
      if (ageEl && ageEl.textContent !== liveAge) ageEl.textContent = liveAge;
    }
  }

  function refreshVisibleAges(nowMs = Date.now()) {
    for (const view of colViews.values()) {
      for (const node of view.list?.children || []) {
        if (node?.dataset?.xxavSbPart === 'row') refreshNodeAges(node, null, nowMs);
      }
    }
  }

  function renderItemsIntoView(view, col, items, emptyOverride = '', newKeys = []) {
    if (view?.favDragging || view?.list?.dataset?.favDragging === 'true') return;
    const newTab = Boolean(currentOpts.sidebarNewTab);
    const curPath = (typeof location !== 'undefined' ? location.pathname : '').toLowerCase();
    const fk = feedKeyForCol(col);
    const colChain = resolveColEffectiveChain(col);
    const isStream = feedBaseKey(fk) === 'twitter' || fk === 'track';
    const isTokenFeed = TOKEN_FEED_SET.has(col.active);
    const isFavCol = col.active === 'fav';
    const tokSort = isTokenFeed ? normalizeTokSortSpec(col.tokSort) : null;
    const displayPeriod = tokSort ? tokSort.period : '24h';
    const expectedUnit = colChain === 'all' ? '' : unitForAveChain(colChain);
    const activeFavOrder = isFavCol ? cleanFavOrderList(currentOpts.favOrder) : null;

    let displayItems = items;
    if (fk === 'track') {
      const tf = cleanColTrFilter(col.trFilter);
      displayItems = filterTrackItems(items, tf, expectedUnit);
    } else if (isTokenFeed) {
      displayItems = sortTokenItems(items, tokSort);
      if (isFavCol && tokSort?.dir === 'none' && activeFavOrder?.length) {
        displayItems = applyFavManualOrder(displayItems, activeFavOrder, colChain);
      }
    } else if (col.active === 'twitter') {
      if (col.xSub === 'rec') {
        const rec = items.filter(it => it.featured || it.source === 'twitter');
        if (rec.length) displayItems = rec;
      } else if (col.xSub === 'mine') {
        const mine = items.filter(it => it.following);
        displayItems = mine;
      }
    }

    const scope = scopeIdFor(colChain, fk);
    const zh = isZh();
    let effectiveEmpty = emptyOverride;
    if (!displayItems.length && items.length && fk === 'track') {
      effectiveEmpty = zh
        ? `当前过滤无匹配交易（共 ${items.length} 条缓存，可调整勾选类型或最小金额）`
        : `No trades match filter (${items.length} buffered)`;
    }

    const showTrack24h = currentOpts?.trackToken24h !== false;
    const favNotesSig = isFavCol ? displayItems.map(it => getFavNoteForItem(it, colChain)) : null;
    const sig = JSON.stringify([scope, displayPeriod, tokSort?.dir || 'none', activeFavOrder, isFavCol, favNotesSig, showTrack24h, displayItems, newTab, currentLang, effectiveEmpty]);
    if (sig === view.lastSig && view.streamScope === scope) {
      syncCurrentMarkers(view.list, curPath);
      if (isFavCol && view.list?.children) {
        let favIdx = 0;
        for (const ch of view.list.children) {
          if (ch?.dataset?.xxavSbKind !== 'token' || !ch._xxItem) continue;
          const isTop = favIdx === 0 && tokSort?.dir === 'none';
          syncFavActionsNode(ch, ch._xxItem, zh, true, isTop, col.id);
          syncFavRowNote(ch, ch._xxItem, zh, true, colChain);
          favIdx++;
        }
      }
      return;
    }
    const scopeChanged = view.streamScope !== scope;
    if (scopeChanged) view.editingFavNoteKey = '';
    view.lastSig = sig;
    view.streamScope = scope;

    if (!displayItems.length) {
      view.unreadCount = 0;
      if (view.newPill) view.newPill.hidden = true;
      view.rowMap?.clear();
      const note = part('div', 'empty');
      const noteText = document.createElement('span');
      noteText.className = 'xxav-sb-empty-text';
      const baseFk = feedBaseKey(fk);
      const defaultEmpty = baseFk === 'recent'
        ? (zh ? '暂无最近浏览代币（访问 Ave /token/ 页面后自动记录）' : 'No recent tokens yet (visit an Ave /token/ page to record)')
        : (zh
          ? '暂无 Ave 实时数据（需登录 Ave 并浏览对应原生页以触发 ccwlsc.com 数据流）'
          : 'No live Ave feed yet (sign in to Ave or visit the native tab to stream ccwlsc.com data)');
      noteText.textContent = effectiveEmpty || defaultEmpty;
      note.append(noteText);

      const acts = document.createElement('div');
      acts.className = 'xxav-sb-empty-actions';
      const fMeta = FEEDS[baseFk];
      if (fMeta && baseFk !== 'recent') {
        const navBtn = document.createElement('button');
        navBtn.type = 'button';
        navBtn.className = 'xxav-sb-empty-btn';
        navBtn.textContent = zh ? `打开 Ave ${fMeta.zh}` : `Open Ave ${fMeta.en}`;
        navBtn.addEventListener('click', e => {
          e.stopPropagation();
          triggerAveSpaNav(fMeta.buildUrl(colChain));
        });
        acts.append(navBtn);
      }
      const rawCf = cleanColChainFilter(col.chainFilter);
      if (rawCf !== 'auto' && isChainDependentFeed(fk)) {
        const autoLbl = AVE_CHAIN_LABELS[activeChain]?.badge || activeChain.toUpperCase();
        const bAuto = document.createElement('button');
        bAuto.type = 'button';
        bAuto.className = 'xxav-sb-empty-btn';
        bAuto.textContent = zh ? `切回跟随 (${autoLbl})` : `Follow page (${autoLbl})`;
        bAuto.addEventListener('click', e => {
          e.stopPropagation();
          applyColChainSwitch(view, col.id, 'auto');
        });
        acts.append(bAuto);
      }
      if ((baseFk === 'monitor' || baseFk === 'track' || baseFk === 'fav' || baseFk === 'recent') && colChain !== 'all') {
        const bAll = document.createElement('button');
        bAll.type = 'button';
        bAll.className = 'xxav-sb-empty-btn';
        bAll.textContent = zh ? '查看全部链' : 'View all chains';
        bAll.addEventListener('click', e => {
          e.stopPropagation();
          applyColChainSwitch(view, col.id, 'all');
        });
        acts.append(bAll);
      }
      if (acts.childNodes.length) note.append(acts);
      view.list.replaceChildren(note);
      return;
    }

    if (!view.rowMap) view.rowMap = new Map();
    if (scopeChanged) view.rowMap.clear();
    const newKeySet = (!scopeChanged && isStream && Array.isArray(newKeys) && newKeys.length) ? new Set(newKeys) : null;
    const prevScrollTop = Number(view.list.scrollTop) || 0;
    const desiredNodes = [];
    const nextMap = new Map();
    const seenKeys = new Map();
    let newlyAddedCount = 0;

    for (let i = 0; i < displayItems.length; i++) {
      const item = displayItems[i];
      const baseKey = getStreamItemKey(item) || ('idx:' + i);
      const dupCount = seenKeys.get(baseKey) || 0;
      seenKeys.set(baseKey, dupCount + 1);
      const rowKey = dupCount === 0 ? baseKey : (baseKey + '#' + dupCount);
      const track24hText = item.kind === 'track' ? (resolveTrackCard24h(item)?.text || '') : '';
      const favNoteSig = isFavCol ? getFavNoteForItem(item, colChain) : '';
      const itemSig = JSON.stringify([
        item.kind, item.title, item.avatar, item.launchpad, item.launchpadIcon,
        item.mc, item.price, item.priceNum, item.pct5m, item.pct1h, item.pct24h, item.pct, item.value, item.down,
        item.symbol, item.amount, item.sideText, item.maker, item.walletAvatar, item.walletAddress, item.makerHref,
        item.chain, item.nativeUnit, track24hText, showTrack24h, favNoteSig,
        item.body, item.postTitle, item.translation, item.verified, item.images, item.video, item.linkCard,
        item.quoted || item.quote, item.replyTo, item.nativeCardHtml, item.tokens,
        item.wallets, zh, newTab, displayPeriod
      ]);
      const prevEntry = view.rowMap.get(rowKey);
      let node = null;
      if (prevEntry && prevEntry.node) {
        if (prevEntry.sig === itemSig) {
          node = prevEntry.node;
          refreshNodeAges(node, item);
          const hp = node.dataset?.xxavSbHref || '';
          if (hp) {
            if (hp === curPath) node.setAttribute('data-xxav-sb-current', 'true');
            else node.removeAttribute('data-xxav-sb-current');
          }
        } else if ((item.kind === 'token' || !item.kind) && prevEntry.node.dataset?.xxavSbKind === 'token') {
          node = prevEntry.node;
          patchTokenLinkNode(node, item, zh, curPath, displayPeriod, {
            isFav: isFavCol,
            isAtTop: isFavCol && tokSort?.dir === 'none' && i === 0,
            colId: col.id
          });
        } else if (item.kind === 'track' && prevEntry.node.dataset?.xxavSbKind === 'track') {
          node = prevEntry.node;
          patchTrackCardNode(node, item, zh, curPath);
        } else if (item.kind === 'monitor' && prevEntry.node.dataset?.xxavSbKind === 'monitor') {
          node = prevEntry.node;
          patchMonitorCardNode(node, item, zh, curPath, newTab, displayPeriod);
        } else if (item.kind === 'twitter' && prevEntry.node.dataset?.xxavSbKind === 'twitter') {
          node = prevEntry.node;
          patchTwitterCardNode(node, item, zh, curPath, newTab);
        }
      }
      if (!node) {
        node = buildItemNode(item, zh, newTab, curPath, displayPeriod, rowKey);
        if (newKeySet && newKeySet.has(baseKey)) {
          node.classList.add('xxav-sb-stream-enter');
          newlyAddedCount++;
        }
      }
      if (isFavCol && node.dataset?.xxavSbKind === 'token') {
        node.dataset.favDraggable = 'true';
        node.setAttribute?.('data-fav-draggable', 'true');
        node.draggable = false;
        node._xxFavView = view;
        syncFavActionsNode(node, item, zh, true, tokSort?.dir === 'none' && i === 0, col.id);
        syncFavRowNote(node, item, zh, true, colChain);
      } else {
        if (node.dataset) delete node.dataset.favDraggable;
        node.removeAttribute?.('data-fav-draggable');
        node._xxFavView = null;
        if (node.dataset?.xxavSbKind === 'token') {
          syncFavActionsNode(node, item, zh, false, false, '');
          syncFavRowNote(node, item, zh, false, colChain);
        }
      }
      nextMap.set(rowKey, { node, sig: itemSig });
      desiredNodes.push(node);
    }
    const hasOpenNoteEditor = !scopeChanged && isFavCol && Boolean(view.editingFavNoteKey || view.list.querySelector?.('[data-fav-note-editing="true"]'));
    if (hasOpenNoteEditor && typeof view.list.insertBefore === 'function') {
      const desiredSet = new Set(desiredNodes);
      for (const ch of [...(view.list.children || [])]) {
        if (!desiredSet.has(ch)) ch.remove();
      }
      let cursor = view.list.firstElementChild || null;
      for (const n of desiredNodes) {
        while (cursor && !desiredSet.has(cursor)) cursor = cursor.nextElementSibling || null;
        if (n === cursor) {
          cursor = cursor.nextElementSibling || null;
        } else {
          view.list.insertBefore(n, cursor || null);
        }
      }
    } else {
      const frag = document.createDocumentFragment();
      for (const n of desiredNodes) frag.append(n);
      view.list.replaceChildren(frag);
    }
    view.rowMap = nextMap;
    const effectivePrevScroll = prevScrollTop > 0 ? prevScrollTop : (Number(view.savedScrollTop) || 0);
    if (scopeChanged || (isStream && effectivePrevScroll <= 20)) {
      view.list.scrollTop = 0;
      view.savedScrollTop = 0;
      view.unreadCount = 0;
      if (view.newPill) view.newPill.hidden = true;
    } else if (isStream && newlyAddedCount > 0) {
      view.list.scrollTop = effectivePrevScroll;
      view.savedScrollTop = effectivePrevScroll;
      view.unreadCount = (view.unreadCount || 0) + newlyAddedCount;
      if (view.newPill) {
        view.newPill.textContent = zh ? `↑ ${view.unreadCount} 条新动态` : `↑ ${view.unreadCount} new`;
        view.newPill.hidden = false;
      }
    } else {
      view.list.scrollTop = effectivePrevScroll;
      view.savedScrollTop = effectivePrevScroll;
    }
    if (fk === 'track' && showTrack24h && displayItems.some(it => !resolveTrackCard24h(it))) {
      enrichAveRecentTokensApi(displayItems.slice(0, 30));
    }
  }

  function updateXbarStat(view, count, zh) {
    if (!view?.xbarStat) return;
    const n = Number(count) || 0;
    view.xbarStat.dataset.live = String(n > 0);
    const span = view.xbarStat.querySelector('span');
    if (span) span.textContent = n > 0 ? (zh ? `已同步 ${n} 条` : `${n} synced`) : (zh ? '等待实时流' : 'Awaiting stream');
  }

  function attachResizer(view, colId) {
    const handle = document.createElement('div');
    handle.setAttribute('data-xxav-sb-resizer', '');
    handle.dataset.xxavSbResizer = '';
    handle.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const rawZoom = typeof getComputedStyle === 'function'
        ? Number.parseFloat(getComputedStyle(dock || view.aside)?.zoom || '1')
        : 1;
      const zoomScale = (Number.isFinite(rawZoom) && rawZoom > 0.25 && rawZoom < 4) ? rawZoom : 1;
      const curCol = getCols().find(c => c.id === colId);
      const startW = clampColWidth(curCol?.width, 288);
      let latestW = startW;
      view.aside.dataset.xxavSbResizing = 'true';
      document.documentElement.dataset.xxavSbResizing = 'true';

      const onMove = ev => {
        latestW = clampColWidth(startW + ((ev.clientX - startX) / zoomScale), startW);
        view.aside.style.setProperty('--xxav-sb-w', latestW + 'px');
        view.aside.style.setProperty('--xxav-fs-scale', String(fontScaleForWidth(latestW)));
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        delete view.aside.dataset.xxavSbResizing;
        delete document.documentElement.dataset.xxavSbResizing;
        mutateCol(colId, c => { c.width = latestW; });
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });
    view.aside.append(handle);
  }

  function isTrackFilterActive(tf) {
    if (!tf) return false;
    const sides = Array.isArray(tf.sides) ? tf.sides : TR_SIDES;
    const hasMin = Boolean(tf.amtOn && tf.minAmt !== '' && Number(tf.minAmt) > 0);
    return sides.length !== TR_SIDES.length || hasMin;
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
    aside.setAttribute('data-xxav-sb', '');
    aside.setAttribute('data-col-id', col.id);
    aside.dataset.xxavSb = '';
    aside.dataset.colId = col.id;

    const head = part('div', 'head');
    const headTop = document.createElement('div');
    headTop.className = 'xxav-sb-head-top';
    const colLabel = document.createElement('span');
    colLabel.className = 'xxav-sb-head-tag';
    const tabsRow = part('div', 'tabs-row');
    const tabsWrap = part('div', 'tabs');
    const trToggleBtn = part('button', 'tr-toggle');
    trToggleBtn.className = 'xxav-tr-toggle';
    trToggleBtn.type = 'button';
    trToggleBtn.hidden = true;
    trToggleBtn.setAttribute('aria-haspopup', 'true');
    trToggleBtn.setAttribute('aria-expanded', 'false');
    const trToggleIco = makeSvgIcon(ICON_PATHS.filter, 11);
    trToggleIco.setAttribute('class', 'xxav-sb-tr-toggle-ico');
    const trToggleLbl = document.createElement('span');
    trToggleLbl.className = 'xxav-sb-tr-toggle-lbl';
    const trToggleDot = document.createElement('i');
    trToggleDot.className = 'xxav-sb-tr-toggle-dot';
    trToggleDot.setAttribute('aria-hidden', 'true');
    trToggleBtn.append(trToggleIco, trToggleLbl, trToggleDot);
    trToggleBtn._lbl = trToggleLbl;
    tabsRow.append(tabsWrap, trToggleBtn);
    const actionsWrap = part('div', 'actions');

    const makeAct = (act, iconPaths, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.xxavSbAct = act;
      b.append(makeSvgIcon(iconPaths, 13));
      b.addEventListener('click', e => { e.stopPropagation(); fn(); });
      return b;
    };

    const cfgBtn = makeAct('cfg', ICON_PATHS.cfg, () => mutateCol(col.id, c => { c.cfg = !c.cfg; }));
    const addBtn = makeAct('add', ICON_PATHS.add, () => globalThis.xxAvePrefs?.addCol?.());
    const refreshBtn = makeAct('refresh', ICON_PATHS.refresh, () => {
      const cur = getCols().find(c => c.id === col.id);
      if (cur) triggerColFeedLoad(cur, true);
    });
    const openLink = document.createElement('a');
    openLink.dataset.xxavSbAct = 'open';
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
      if (all.length > 1) {
        if (typeof globalThis.xxAvePrefs?.removeCol === 'function') globalThis.xxAvePrefs.removeCol(col.id);
        else globalThis.xxAvePrefs?.setCols?.(all.filter(c => c.id !== col.id));
      } else {
        if (typeof globalThis.xxAvePrefs?.part === 'function') globalThis.xxAvePrefs.part('sidebar', 'native');
        else globalThis.xxAvePrefs?.setPart?.('sidebar', 'native');
      }
    });
    actionsWrap.append(cfgBtn, addBtn, refreshBtn, openLink, collapseBtn, closeBtn);

    const chainBtn = part('button', 'chain-btn');
    chainBtn.className = 'xxav-chain-btn';
    chainBtn.type = 'button';
    chainBtn.setAttribute('aria-haspopup', 'true');
    chainBtn.setAttribute('aria-expanded', 'false');
    const chainDot = document.createElement('i');
    chainDot.className = 'xxav-sb-chain-dot';
    chainDot.setAttribute('aria-hidden', 'true');
    const chainLbl = document.createElement('span');
    chainLbl.className = 'xxav-sb-chain-lbl';
    const chainChev = makeSvgIcon(ICON_PATHS.chevronDown, 10, '0 0 12 12');
    chainChev.setAttribute('class', 'xxav-sb-chain-chev');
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
    trbar.className = 'xxav-trbar';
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
    const newPill = part('button', 'newpill');
    newPill.type = 'button';
    newPill.hidden = true;
    body.append(list, newPill);
    const railLabel = part('div', 'rail');
    railLabel.textContent = 'AVE';

    aside.append(head, chainMenu, configBox, sortbar, xbar, body, railLabel);
    const view = {
      id: col.id, aside, headTop, colLabel, chainBtn, chainMenu, chainMenuOpen: false, chainMenuSig: '',
      tabsRow, tabsWrap, trToggleBtn, trDrawerOpen: false, actionsWrap, cfgBtn, addBtn, refreshBtn, openLink,
      collapseBtn, closeBtn, expandBtn, configBox, cfgOrderRefs: null, cfg24hRefs: null, trbar, sortbar, xbar, xbarStat: null, body, list, newPill,
      trInput: null, rowMap: new Map(), lastSig: '', streamScope: '', unreadCount: 0, sortSessionInit: false,
      favDragging: false, suppressFavClickUntil: 0, savedScrollTop: 0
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
    attachFavDragHandlers(view, col.id);

    newPill.addEventListener('click', e => {
      e.stopPropagation();
      view.unreadCount = 0;
      newPill.hidden = true;
      try { list.scrollTo({ top: 0, behavior: 'smooth' }); } catch { list.scrollTop = 0; }
    });
    list.addEventListener('scroll', () => {
      view.savedScrollTop = Math.max(0, Number(list.scrollTop) || 0);
      if (list.scrollTop <= 18 && view.unreadCount > 0) {
        view.unreadCount = 0;
        newPill.hidden = true;
      }
      const sh = Number(list.scrollHeight) || 0;
      const ch = Number(list.clientHeight) || 0;
      const stTop = Number(list.scrollTop) || 0;
      if (sh > ch && (sh - stTop - ch <= 80)) {
        const curCol = getCols().find(c => c.id === col.id);
        if (curCol && !curCol.collapsed) triggerAveLoadMore(curCol);
      }
    }, { passive: true });
    colViews.set(col.id, view);
    return view;
  }

  function isInsideFavActions(target, stopRoot = null) {
    if (!target) return false;
    if (typeof target.closest === 'function') {
      const hit = target.closest('[data-fav-actions], [data-fav-act], [data-fav-note-editor], [data-fav-note-line]');
      if (hit && (!stopRoot || !stopRoot.contains || stopRoot.contains(hit))) return true;
    }
    let cur = target;
    while (cur && cur !== stopRoot) {
      if (cur.dataset?.favActions === 'true'
        || cur.getAttribute?.('data-fav-actions') === 'true'
        || Boolean(cur.dataset?.favAct)
        || cur.hasAttribute?.('data-fav-act')
        || cur.dataset?.favNoteEditor === 'true'
        || cur.getAttribute?.('data-fav-note-editor') === 'true'
        || cur.dataset?.favNoteLine === 'true'
        || cur.getAttribute?.('data-fav-note-line') === 'true'
        || cur.dataset?.favNoteInput === 'true') {
        return true;
      }
      cur = cur.parentElement || cur.parentNode || null;
    }
    return false;
  }

  function findFavDraggableRow(target, listEl) {
    if (!target || !listEl) return null;
    if (typeof target.closest === 'function') {
      const found = target.closest('a[data-xxav-sb-kind="token"][data-fav-draggable="true"]');
      if (found && (!listEl.contains || listEl.contains(found))) return found;
    }
    let cur = target;
    while (cur && cur !== listEl) {
      if (cur.tagName === 'A'
        && (cur.dataset?.xxavSbKind === 'token' || cur.getAttribute?.('data-xxav-sb-kind') === 'token')
        && (cur.dataset?.favDraggable === 'true' || cur.getAttribute?.('data-fav-draggable') === 'true')) {
        return cur;
      }
      cur = cur.parentElement || cur.parentNode || null;
    }
    return null;
  }

  function attachFavDragHandlers(view, colId) {
    const list = view?.list;
    if (!list) return;

    list.addEventListener('dragstart', e => {
      if (findFavDraggableRow(e?.target, list)) {
        e.preventDefault?.();
      }
    });

    list.addEventListener('click', e => {
      if (view.favDragging || (view.suppressFavClickUntil && Date.now() <= view.suppressFavClickUntil)) {
        view.suppressFavClickUntil = 0;
        e.preventDefault?.();
        e.stopPropagation?.();
        e.stopImmediatePropagation?.();
      }
    }, true);

    list.addEventListener('pointerdown', e => {
      if (e.button !== undefined && e.button !== 0) return;
      if (isInsideFavActions(e.target, list)) return;
      const curCol = getCols().find(c => c.id === colId);
      if (!curCol || curCol.collapsed || curCol.active !== 'fav') return;
      const dragRow = findFavDraggableRow(e.target, list);
      if (!dragRow) return;
      if (dragRow.dataset?.favNoteEditing === 'true') return;

      const startX = Number(e.clientX) || 0;
      const startY = Number(e.clientY) || 0;
      const pointerId = e.pointerId;
      let dragging = false;
      let ended = false;
      let preDragDisplayItems = [];
      const seenEv = typeof WeakSet === 'function' ? new WeakSet() : null;

      const cleanupListeners = () => {
        if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onEnd);
          window.removeEventListener('pointercancel', onEnd);
        }
        list.removeEventListener?.('pointermove', onMove);
        list.removeEventListener?.('pointerup', onEnd);
        list.removeEventListener?.('pointercancel', onEnd);
      };

      const onMove = ev => {
        if (ended) return;
        if (seenEv && ev && typeof ev === 'object') {
          if (seenEv.has(ev)) return;
          seenEv.add(ev);
        }
        if (pointerId !== undefined && ev?.pointerId !== undefined && ev.pointerId !== pointerId) return;
        const curX = Number(ev?.clientX) || 0;
        const curY = Number(ev?.clientY) || 0;
        if (!dragging) {
          if (Math.hypot(curX - startX, curY - startY) < 5) return;
          dragging = true;
          view.favDragging = true;
          list.dataset.favDragging = 'true';
          dragRow.dataset.favDragActive = 'true';
          preDragDisplayItems = [...(list.children || [])]
            .filter(ch => ch?.dataset?.xxavSbPart === 'row' && ch._xxItem)
            .map(ch => ch._xxItem);
        }
        ev?.preventDefault?.();

        const lr = typeof list.getBoundingClientRect === 'function' ? list.getBoundingClientRect() : null;
        if (lr && lr.height > 0) {
          const edge = 28;
          if (curY < lr.top + edge) {
            const ratio = Math.min(1, Math.max(0.15, (lr.top + edge - curY) / edge));
            list.scrollTop = Math.max(0, (Number(list.scrollTop) || 0) - Math.ceil(16 * ratio));
            view.savedScrollTop = list.scrollTop;
          } else if (curY > lr.bottom - edge) {
            const ratio = Math.min(1, Math.max(0.15, (curY - (lr.bottom - edge)) / edge));
            const maxTop = Math.max(0, (Number(list.scrollHeight) || 0) - (Number(list.clientHeight) || 0));
            list.scrollTop = Math.min(maxTop || Infinity, (Number(list.scrollTop) || 0) + Math.ceil(16 * ratio));
            view.savedScrollTop = list.scrollTop;
          }
        }

        const siblings = [...(list.children || [])].filter(ch =>
          ch && ch !== dragRow && (ch.dataset?.favDraggable === 'true' || ch.getAttribute?.('data-fav-draggable') === 'true')
        );
        let refNode = null;
        for (const sib of siblings) {
          const rect = typeof sib.getBoundingClientRect === 'function' ? sib.getBoundingClientRect() : null;
          if (!rect || !(rect.height > 0)) continue;
          const midY = rect.top + rect.height / 2;
          if (curY < midY) {
            refNode = sib;
            break;
          }
        }
        if (refNode) {
          if (dragRow.nextElementSibling !== refNode) {
            list.insertBefore(dragRow, refNode);
          }
        } else if (list.lastElementChild !== dragRow) {
          list.insertBefore(dragRow, null);
        }
      };

      const onEnd = ev => {
        if (ended) return;
        if (seenEv && ev && typeof ev === 'object') {
          if (seenEv.has(ev)) return;
          seenEv.add(ev);
        }
        if (pointerId !== undefined && ev?.pointerId !== undefined && ev.pointerId !== pointerId) return;
        ended = true;
        cleanupListeners();
        if (!dragging) return;

        view.favDragging = false;
        delete list.dataset.favDragging;
        delete dragRow.dataset.favDragActive;
        view.suppressFavClickUntil = Date.now() + 400;

        const postDragDisplayItems = [...(list.children || [])]
          .filter(ch => ch?.dataset?.xxavSbPart === 'row' && ch._xxItem)
          .map(ch => ch._xxItem);
        const latestCol = getCols().find(c => c.id === colId) || curCol;
        const fallbackChain = resolveColEffectiveChain(latestCol);
        const nextOrder = mergeFavOrderAfterDrag(
          currentOpts.favOrder || [],
          preDragDisplayItems,
          postDragDisplayItems,
          fallbackChain
        );
        currentOpts = { ...currentOpts, favOrder: nextOrder };
        if (normalizeTokSortSpec(latestCol.tokSort).dir !== 'none') {
          mutateCol(colId, c => {
            const prev = normalizeTokSortSpec(c.tokSort);
            c.tokSort = { period: prev.period, dir: 'none' };
          });
        }
        if (typeof globalThis.xxAvePrefs?.setFavOrder === 'function') {
          globalThis.xxAvePrefs.setFavOrder(nextOrder);
        }
        const updatedCol = getCols().find(c => c.id === colId) || latestCol;
        view.lastSig = '';
        paintColumnView(view, updatedCol, getCols().length);
      };

      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onEnd);
        window.addEventListener('pointercancel', onEnd);
      }
      list.addEventListener('pointermove', onMove);
      list.addEventListener('pointerup', onEnd);
      list.addEventListener('pointercancel', onEnd);
    });
  }

  function paintTokenSortBar(view, col, zh) {
    const curSort = normalizeTokSortSpec(col.tokSort);
    if (!view.sortbarBuilt) {
      view.sortbarBuilt = true;
      const group = document.createElement('div');
      group.className = 'xxav-sb-sort-periods';
      group.setAttribute('role', 'group');
      view.sortPeriodBtns = {};

      for (const p of TOKEN_SORT_PERIODS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'xxav-sb-sort-btn';
        b.dataset.sortPeriod = p;
        b.addEventListener('click', e => {
          e.stopPropagation();
          mutateCol(col.id, c => {
            const prev = normalizeTokSortSpec(c.tokSort);
            const nextDir = (prev.period !== p || prev.dir === 'none') ? 'desc' : (prev.dir === 'desc' ? 'asc' : 'none');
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
      defBtn.className = 'xxav-sb-sort-def';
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

      const favResetBtn = document.createElement('button');
      favResetBtn.type = 'button';
      favResetBtn.className = 'xxav-sb-fav-reset';
      favResetBtn.dataset.favOrderReset = 'true';
      favResetBtn.setAttribute('data-fav-order-reset', 'true');
      favResetBtn.hidden = true;
      favResetBtn.addEventListener('click', e => {
        e.stopPropagation();
        currentOpts = { ...currentOpts, favOrder: [] };
        if (typeof globalThis.xxAvePrefs?.setFavOrder === 'function') {
          globalThis.xxAvePrefs.setFavOrder([]);
        }
        const allCols = getCols();
        for (const c of allCols) {
          if (c.collapsed || c.active !== 'fav') continue;
          const v = colViews.get(c.id);
          if (v) {
            v.lastSig = '';
            paintColumnView(v, c, allCols.length);
          }
        }
      });
      view.sortbar.append(favResetBtn);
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
      const hasCustomFavOrder = col.active === 'fav' && cleanFavOrderList(currentOpts.favOrder).length > 0;
      view.favResetBtn.textContent = zh ? '还原' : 'Reset';
      view.favResetBtn.hidden = !hasCustomFavOrder;
    }
  }

  function paintTrackFilterBar(view, col, zh) {
    const colChain = resolveColEffectiveChain(col);
    const unit = colChain === 'all' ? (zh ? '全链' : 'ALL') : (unitForAveChain(colChain) || 'SOL');
    const tf = cleanColTrFilter(col.trFilter);
    const curMin = String(tf.minAmt ?? '');

    if (!view.trbarBuilt) {
      view.trbarBuilt = true;
      const sides = document.createElement('div');
      sides.className = 'xxav-sb-tr-sides';
      sides.setAttribute('role', 'group');
      view.trSideBtns = {};
      const makeCheckBtn = (sKey, cls = 'xxav-sb-tr-side') => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = cls;
        if (sKey) b.dataset.side = sKey;
        b.setAttribute('role', 'checkbox');
        b.setAttribute('aria-checked', 'false');
        const box = document.createElement('span');
        box.className = 'xxav-sb-tr-chkbox';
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
      amtRow.className = 'xxav-sb-tr-amtrow';
      const amtChk = makeCheckBtn('', 'xxav-sb-tr-side xxav-sb-tr-amt-chk');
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
      amtBox.className = 'xxav-sb-tr-amtbox';
      const ge = document.createElement('span');
      ge.className = 'xxav-sb-tr-ge';
      ge.textContent = '≥';
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'xxav-sb-tr-min';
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
      const unitSpan = document.createElement('span');
      unitSpan.className = 'xxav-sb-tr-unit';
      const clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'xxav-sb-tr-clr';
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
    }

    const sideLabels = zh
      ? { all: '全部', buy: '买入', sell: '卖出', transfer_in: '转入', transfer_out: '转出' }
      : { all: 'All', buy: 'Buy', sell: 'Sell', transfer_in: 'In', transfer_out: 'Out' };
    const selectedSet = new Set(tf.sides);
    const allChecked = tf.sides.length === TR_SIDES.length;
    view.trSideBtns.all._lbl.textContent = sideLabels.all;
    view.trSideBtns.all.setAttribute('aria-checked', String(allChecked));
    view.trSideBtns.all.dataset.mixed = String(!allChecked && tf.sides.length > 0);
    for (const sk of TR_SIDES) {
      view.trSideBtns[sk]._lbl.textContent = sideLabels[sk];
      view.trSideBtns[sk].setAttribute('aria-checked', String(selectedSet.has(sk)));
    }
    view.trAmtChk._lbl.textContent = zh ? '金额' : 'Amt';
    view.trAmtChk.setAttribute('aria-checked', String(Boolean(tf.amtOn)));
    view.trAmtBox.dataset.active = String(Boolean(tf.amtOn && curMin !== '' && Number(curMin) > 0));
    view.trUnitSpan.textContent = unit;
    if (document.activeElement !== view.trInput && view.trInput.value !== curMin) {
      view.trInput.value = curMin;
    }
  }

  function applyColChainSwitch(view, colId, optKey) {
    const cleanOpt = cleanColChainFilter(optKey);
    if (view) {
      view.chainMenuOpen = false;
      if (view.chainMenu) view.chainMenu.hidden = true;
      view.chainBtn?.setAttribute?.('aria-expanded', 'false');
      view.lastSig = '';
      view.streamScope = '';
    }
    mutateCol(colId, c => { c.chainFilter = cleanOpt; });
    const colsNow = getCols();
    const updated = colsNow.find(c => c.id === colId);
    if (updated && view) {
      paintColumnView(view, updated, colsNow.length);
      triggerColFeedLoad(updated, false);
    }
  }

  function paintColumnView(view, col, totalCols) {
    if (!view.sortSessionInit) {
      view.sortSessionInit = true;
      if ((col.active === 'recent' || col.active === 'trending') && (col.tokSort?.dir !== 'none' || col.tokSort?.period !== '24h')) {
        const resetSort = { period: '24h', dir: 'none' };
        const prefs = globalThis.xxAvePrefs;
        if (typeof prefs?.updateCol === 'function') {
          const patchSort = list => list.map(c => (c.id === col.id ? { ...c, tokSort: { ...resetSort } } : c));
          if (Array.isArray(currentOpts.sidebarCols) || Array.isArray(currentOpts.cols)) {
            currentOpts = {
              ...currentOpts,
              ...(Array.isArray(currentOpts.sidebarCols) ? { sidebarCols: patchSort(currentOpts.sidebarCols) } : {}),
              ...(Array.isArray(currentOpts.cols) ? { cols: patchSort(currentOpts.cols) } : {})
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
    const cleanBg = applyColBgToAside(view.aside, col.bg);
    const priceTop = Boolean(currentOpts?.tokenPriceTop);
    syncAsidePriceTop(view.aside, priceTop);
    syncRootPriceTopAttr(priceTop);
    applyColFontsToAside(view.aside, col, width);
    view.aside.dataset.xxavSbCollapsed = String(collapsed);
    if (view.aside.dataset.xxavSbResizing !== 'true') {
      view.aside.style.setProperty('--xxav-sb-w', width + 'px');
    }

    const fk = feedKeyForCol(col);
    const colChain = resolveColEffectiveChain(col);
    const rawChainFilter = cleanColChainFilter(col.chainFilter);
    const scopeKey = scopeIdFor(colChain, fk);
    if (loadingFeeds.has(scopeKey) && !collapsed) view.aside.dataset.xxavSbLoading = 'true';
    else view.aside.removeAttribute('data-xxav-sb-loading');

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
    view.closeBtn.title = totalCols > 1 ? (zh ? '移除此列侧边栏' : 'Remove this column') : (zh ? '关闭左侧边栏' : 'Close sidebar');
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
      const isPinned = rawChainFilter !== 'auto';
      view.chainBtn.dataset.pinned = String(isPinned);
      view.chainBtn.dataset.chain = colChain;
      view.chainBtn.dataset.chainFilter = rawChainFilter;
      view.chainBtn.setAttribute('aria-expanded', String(Boolean(view.chainMenuOpen)));
      if (rawChainFilter === 'auto') {
        const badge = AVE_CHAIN_LABELS[colChain]?.badge || colChain.toUpperCase();
        view.chainBtn._lbl.textContent = (zh ? '随·' : 'Auto·') + badge;
        view.chainBtn.title = zh ? `当前链：跟随页面 (${badge})` : `Chain: Follow page (${badge})`;
      } else if (rawChainFilter === 'all') {
        view.chainBtn._lbl.textContent = zh ? '全链' : 'All';
        view.chainBtn.title = zh ? '当前链：全部链' : 'Chain: All chains';
      } else {
        const badge = AVE_CHAIN_LABELS[rawChainFilter]?.badge || rawChainFilter.toUpperCase();
        view.chainBtn._lbl.textContent = badge;
        view.chainBtn.title = zh ? `已锁定链：${badge}` : `Pinned chain: ${badge}`;
      }

      const menuSig = JSON.stringify([rawChainFilter, col.active, colChain, zh]);
      if (view.chainMenuSig !== menuSig) {
        view.chainMenuSig = menuSig;
        view.chainMenu.replaceChildren();
        const supportsAll = col.active === 'monitor' || col.active === 'track' || col.active === 'fav' || col.active === 'recent';
        const menuKeys = ['auto', ...(supportsAll ? ['all'] : []), ...AVE_SUPPORTED_CHAINS];
        for (const optKey of menuKeys) {
          const optBtn = document.createElement('button');
          optBtn.type = 'button';
          optBtn.className = 'xxav-sb-chain-opt';
          optBtn.dataset.xxavChainOpt = optKey;
          optBtn.setAttribute('role', 'menuitemradio');
          optBtn.setAttribute('aria-pressed', String(rawChainFilter === optKey));
          const lblInfo = AVE_CHAIN_LABELS[optKey] || { zh: optKey.toUpperCase(), en: optKey.toUpperCase() };
          const nameSpan = document.createElement('span');
          nameSpan.textContent = zh ? lblInfo.zh : lblInfo.en;
          const unitEm = document.createElement('em');
          if (optKey === 'auto') {
            const pageNorm = normalizeAveChainKey(activeChain || 'solana') || 'solana';
            unitEm.textContent = AVE_CHAIN_LABELS[pageNorm]?.badge || pageNorm.toUpperCase();
          } else if (optKey === 'all') {
            unitEm.textContent = zh ? '多链' : 'Multi';
          } else {
            unitEm.textContent = unitForAveChain(optKey) || '';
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
    view.tabsWrap.style.setProperty('--xxav-tab-cols', String(tabCount));
    const tabSig = JSON.stringify([col.tabs, col.active, zh]);
    if (view.tabSig !== tabSig) {
      view.tabSig = tabSig;
      view.tabsWrap.replaceChildren();
      for (const key of col.tabs) {
        const f = FEEDS[key];
        if (!f) continue;
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.xxavSbKey = key;
        b.textContent = zh ? f.zh : f.en;
        b.setAttribute('aria-pressed', String(key === col.active));
        b.addEventListener('click', () => {
          view.chainMenuOpen = false;
          view.chainMenu.hidden = true;
          if (key !== 'track') view.trDrawerOpen = false;
          mutateCol(col.id, c => {
            if (c.active !== key || key === 'recent' || key === 'trending') {
              c.tokSort = { period: '24h', dir: 'none' };
            }
            c.active = key;
          });
          const colsNow = getCols();
          const updated = colsNow.find(c => c.id === col.id);
          if (updated) {
            view.lastSig = '';
            view.streamScope = '';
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
        titleRow.className = 'xxav-sb-cfg-title';
        titleRow.textContent = zh ? '勾选本栏显示内容：' : 'Show feeds in this column:';
        const checks = document.createElement('div');
        checks.className = 'xxav-sb-cfg-checks';
        for (const fKey of FEED_ORDER) {
          const f = FEEDS[fKey];
          const checked = col.tabs.includes(fKey);
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'xxav-sb-cfg-chip';
          chip.setAttribute('role', 'checkbox');
          chip.setAttribute('aria-checked', String(checked));
          const checkBox = document.createElement('span');
          checkBox.className = 'xxav-sb-cfg-check';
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
                c.tokSort = { period: '24h', dir: 'none' };
              }
            });
          });
          checks.append(chip);
        }
        const widthRow = document.createElement('div');
        widthRow.className = 'xxav-sb-cfg-widths';
        const wLabel = document.createElement('span');
        wLabel.textContent = zh ? '列宽：' : 'Width:';
        const widthSeg = document.createElement('div');
        widthSeg.className = 'xxav-sb-cfg-seg';
        for (const [w, label] of [[240, zh ? '窄' : 'S'], [288, zh ? '标准' : 'M'], [360, zh ? '宽' : 'L']]) {
          const wb = document.createElement('button');
          wb.type = 'button';
          wb.className = 'xxav-sb-cfg-w';
          wb.textContent = label;
          wb.setAttribute('aria-pressed', String(width === w));
          wb.addEventListener('click', () => mutateCol(col.id, c => { c.width = w; }));
          widthSeg.append(wb);
        }
        const pxBadge = document.createElement('span');
        pxBadge.className = 'xxav-sb-cfg-px';
        pxBadge.textContent = width + 'px';
        const doneBtn = document.createElement('button');
        doneBtn.type = 'button';
        doneBtn.className = 'xxav-sb-cfg-done';
        doneBtn.textContent = zh ? '完成' : 'Done';
        doneBtn.addEventListener('click', () => mutateCol(col.id, c => { c.cfg = false; }));
        widthRow.append(wLabel, widthSeg, pxBadge, doneBtn);

        const bgRow = document.createElement('div');
        bgRow.className = 'xxav-sb-cfg-bg';
        bgRow.dataset.xxavSbPart = 'cfg-bg';
        const bgLabel = document.createElement('span');
        bgLabel.className = 'xxav-sb-cfg-bg-lbl';
        bgLabel.textContent = zh ? '背景：' : 'Bg:';
        const swatchWrap = document.createElement('div');
        swatchWrap.className = 'xxav-sb-cfg-bg-swatches';
        swatchWrap.setAttribute('role', 'group');
        const swatches = [];
        for (const sw of COL_BG_SWATCHES) {
          const swBtn = document.createElement('button');
          swBtn.type = 'button';
          swBtn.className = 'xxav-sb-cfg-bg-swatch';
          swBtn.dataset.xxavBgSwatch = sw.bg;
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
        picker.className = 'xxav-sb-cfg-bg-picker';
        picker.dataset.xxavBgPicker = col.id;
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
        hexLbl.className = 'xxav-sb-cfg-bg-hex';
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'xxav-sb-cfg-bg-reset';
        resetBtn.dataset.xxavBgReset = col.id;
        resetBtn.addEventListener('click', e => {
          e.stopPropagation();
          applyColBg(view, col.id, '');
        });
        bgRow.append(bgLabel, swatchWrap, picker, hexLbl, resetBtn);
        view.cfgBgSwatches = swatches;
        view.cfgBgPicker = picker;
        view.cfgBgHex = hexLbl;
        view.cfgBgReset = resetBtn;

        const fontBox = document.createElement('div');
        fontBox.className = 'xxav-sb-cfg-font';
        fontBox.dataset.xxavSbPart = 'cfg-font';
        view.cfgFontBox = fontBox;
        view.cfgFontSig = '';

        const orderRow = document.createElement('div');
        orderRow.className = 'xxav-sb-cfg-order';
        const orderLbl = document.createElement('span');
        orderLbl.className = 'xxav-sb-cfg-order-lbl';
        orderLbl.textContent = zh ? '涨跌 / 价格位置：' : 'Metric order:';
        const orderSeg = document.createElement('div');
        orderSeg.className = 'xxav-sb-cfg-order-seg';
        orderSeg.setAttribute('data-xxav-sb-part', 'cfg-metric-order');
        orderSeg.dataset.xxavSbPart = 'cfg-metric-order';
        orderSeg.setAttribute('role', 'group');
        orderSeg.setAttribute('aria-label', zh ? '代币涨跌与价格显示顺序' : 'Token change and price order');
        const mkOrderBtn = (val, text) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'xxav-sb-cfg-order-btn';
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

        const pct24Row = document.createElement('div');
        pct24Row.className = 'xxav-sb-cfg-24h';
        pct24Row.setAttribute('data-part', 'cfg-24h');
        const pct24Lbl = document.createElement('span');
        pct24Lbl.className = 'xxav-sb-cfg-24h-lbl';
        pct24Lbl.textContent = zh ? '24h 涨跌展示' : '24h % display';
        const pct24Seg = document.createElement('div');
        pct24Seg.className = 'xxav-sb-cfg-24h-seg';
        pct24Seg.setAttribute('role', 'group');
        pct24Seg.setAttribute('aria-label', pct24Lbl.textContent);
        const mk24hBtn = (attrName, text, isOn, onClick) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'xxav-sb-cfg-24h-btn';
          b.setAttribute(attrName, 'true');
          b.textContent = text;
          b.setAttribute('aria-pressed', String(Boolean(isOn)));
          b.addEventListener('click', e => {
            if (e?.isTrusted === false) return;
            e?.stopPropagation?.();
            onClick();
          });
          return b;
        };
        const track24Btn = mk24hBtn('data-track-token-24h', zh ? '追踪 24h 涨跌' : 'Track 24h %', currentOpts?.trackToken24h !== false, () => {
          applyTrackToken24hChoice(currentOpts?.trackToken24h === false);
        });
        const header24Btn = mk24hBtn('data-header-token-24h', zh ? '代币栏 24h 涨跌' : 'Header 24h %', currentOpts?.headerToken24h !== false, () => {
          applyHeaderToken24hChoice(currentOpts?.headerToken24h === false);
        });
        pct24Seg.append(track24Btn, header24Btn);
        pct24Row.append(pct24Lbl, pct24Seg);
        view.cfg24hRefs = { trackBtn: track24Btn, headerBtn: header24Btn };

        view.configBox.append(titleRow, checks, widthRow, bgRow, fontBox, orderRow, pct24Row);
      }
      syncCfgBgControls(view, cleanBg, zh);
      buildCfgFontSection(view, col, zh);
      if (view.cfgOrderRefs) {
        view.cfgOrderRefs.pctTopBtn.setAttribute('aria-pressed', String(!priceTop));
        view.cfgOrderRefs.priceTopBtn.setAttribute('aria-pressed', String(priceTop));
      }
      if (view.cfg24hRefs) {
        view.cfg24hRefs.trackBtn.setAttribute('aria-pressed', String(currentOpts?.trackToken24h !== false));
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
      const filteredActive = isTrackFilterActive(tf);
      view.trToggleBtn._lbl.textContent = zh ? '筛选' : 'Filter';
      view.trToggleBtn.setAttribute('aria-expanded', String(showTrDrawer));
      view.trToggleBtn.dataset.filtered = String(filteredActive);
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
          b.dataset.xxavXsub = subKey;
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
        stat.className = 'xxav-sb-xbar-stat';
        const dot = document.createElement('i');
        dot.setAttribute('aria-hidden', 'true');
        const txtSpan = document.createElement('span');
        stat.append(dot, txtSpan);
        view.xbarStat = stat;
        view.xbar.append(stat);
      }
      updateXbarStat(view, getCache('all', 'twitter')?.length || 0, zh);
    }

    if (!collapsed) {
      const cached = getColDisplayCache(col, colChain, fk);
      if (cached && cached.length) {
        renderItemsIntoView(view, col, cached);
      } else if (view.streamScope === scopeKey && view.rowMap?.size > 0) {
        const curPath = (typeof location !== 'undefined' ? location.pathname : '').toLowerCase();
        syncCurrentMarkers(view.list, curPath);
      } else {
        renderItemsIntoView(view, col, [], feedEmptyMsg.get(scopeKey) || '');
      }
    }
  }

  function syncViewsForScope(feedKey, targetChain, items, emptyOverride = '', newKeys = []) {
    const cols = getCols();
    const base = feedBaseKey(feedKey);
    const scopeKey = scopeIdFor(targetChain, feedKey);
    for (const col of cols) {
      if (col.collapsed) continue;
      const colFk = feedKeyForCol(col);
      const colBase = feedBaseKey(colFk);
      if (colFk !== feedKey && colBase !== base) continue;
      const colChain = resolveColEffectiveChain(col);
      if (isChainDependentFeed(colFk) && targetChain !== 'all' && colChain !== 'all' && colChain !== targetChain) continue;
      const view = colViews.get(col.id);
      if (!view) continue;
      if (base === 'twitter') updateXbarStat(view, items.length, isZh());
      const sourceItems = (isChainDependentFeed(colFk) && targetChain !== 'all' && colChain === 'all')
        ? (getCache('all', colFk) || items)
        : items;
      let renderList = (isChainDependentFeed(colFk) && colChain !== 'all')
        ? filterItemsByAveChain(sourceItems, colChain)
        : sourceItems;
      if (!renderList.length && sourceItems.length && targetChain === 'all' && cleanColChainFilter(col.chainFilter) === 'auto'
        && (colBase === 'monitor' || colBase === 'track' || colBase === 'fav' || colBase === 'recent')) {
        renderList = sourceItems;
      }
      renderItemsIntoView(view, col, renderList, emptyOverride || feedEmptyMsg.get(scopeKey) || '', newKeys);
    }
  }

  function triggerAveLoadMore(col) {
    const fk = feedKeyForCol(col);
    const base = feedBaseKey(fk);
    if (base === 'recent') return false;
    const targetChain = resolveColEffectiveChain(col);
    const scopeKey = scopeIdFor(targetChain, fk);
    const st = getLoadMoreState(scopeKey);
    const now = Date.now();
    if (st.loading || st.ended || now - (st.lastTriggerAt || 0) < 1200) return false;
    st.loading = true;
    st.lastTriggerAt = now;
    const nextPage = (st.page || 1) + 1;
    if (typeof setTimeout === 'function') {
      setTimeout(() => { st.loading = false; }, 10000);
    }
    fetchAveFeedApi(base, targetChain, nextPage, { appendOlder: true, force: true })
      .then(res => {
        if (res && res.ok) {
          st.page = nextPage;
          if (!res.count) st.ended = true;
        }
      })
      .catch(() => {})
      .finally(() => { st.loading = false; });
    return true;
  }

  function triggerColFeedLoad(colOrFeedKey, force = false, chainOverride = '') {
    if (isSiteDisabled()) return;
    const isColObj = Boolean(colOrFeedKey && typeof colOrFeedKey === 'object');
    const fk = isColObj ? feedKeyForCol(colOrFeedKey) : String(colOrFeedKey || 'monitor');
    const base = feedBaseKey(fk);
    const targetChain = chainOverride || (isColObj ? resolveColEffectiveChain(colOrFeedKey) : activeChain) || 'solana';
    const scopeKey = scopeIdFor(targetChain, fk);
    if (force) loadMoreState.delete(scopeKey);
    const normChain = isChainDependentFeed(base) ? (normalizeAveChainKey(targetChain || '') || 'solana') : 'all';
    const hasApiData = (lastApiAttemptAt.get(`${base}:${normChain}:1`) || lastApiAttemptAt.get(`${base}:all:1`) || 0) > 0
      && Boolean(getCache(targetChain, fk)?.length || getCache('all', fk)?.length);
    const liveItems = (base !== 'recent' && base !== 'twitter' && hasApiData)
      ? []
      : readLiveDocumentFastPath(fk, targetChain);
    if (liveItems.length) {
      const effectiveLive = base === 'fav' ? filterNonTombstonedFav(liveItems, targetChain) : liveItems;
      const existingForBase = (base === 'fav' || base === 'monitor' || base === 'trending')
        ? (getCache(targetChain, fk) || (isChainDependentFeed(fk) ? getCache('all', fk) : null) || [])
        : [];
      const skipPartialFavDom = base === 'fav' && (!effectiveLive.length || existingForBase.length > effectiveLive.length);
      if (!skipPartialFavDom) {
        loadingFeeds.delete(scopeKey);
        feedEmptyMsg.delete(scopeKey);
        const merged = (base === 'track' || base === 'twitter')
          ? mergeStreamItems(getCache(targetChain, fk) || [], effectiveLive, cacheCapForFeed(fk), { chain: targetChain })
          : { items: effectiveLive, newKeys: [] };
        saveCache(targetChain, fk, merged.items);
        syncViewsForScope(fk, targetChain, merged.items, '', merged.newKeys);
        if ((base === 'recent' || base === 'monitor') && merged.items.some(it => resolveTokenDisplayPct(it, '24h').missing)) {
          enrichAveRecentTokensApi(merged.items);
        }
        if (base === 'recent') return;
      }
    }
    const cached = isColObj ? getColDisplayCache(colOrFeedKey, targetChain, fk) : getCache(targetChain, fk);
    const freshTs = getCacheFreshTs(targetChain, fk)
      || ((base === 'monitor' || base === 'track' || base === 'fav' || base === 'recent') ? getCacheFreshTs('all', fk) : 0);
    const refreshInterval = AVE_API_REFRESH_MS[base] || 5000;
    const tapStale = force || !freshTs || (Date.now() - freshTs > refreshInterval);
    const hasVisibleRows = isColObj && (() => {
      const v = colViews.get(colOrFeedKey.id);
      return Boolean(v && v.streamScope === scopeKey && v.rowMap?.size > 0);
    })();
    if (base !== 'recent' && tapStale && typeof document !== 'undefined' && !document.hidden) {
      if (!cached?.length && !hasVisibleRows) {
        loadingFeeds.add(scopeKey);
        const zh = isZh();
        const fMeta = FEEDS[base];
        const loadingMsg = zh ? `正在读取 Ave ${fMeta?.zh || ''}…` : `Loading Ave ${fMeta?.en || ''}…`;
        if (feedEmptyMsg.get(scopeKey) !== loadingMsg) {
          feedEmptyMsg.set(scopeKey, loadingMsg);
          syncViewsForScope(fk, targetChain, [], loadingMsg);
        }
      }
      fetchAveFeedApi(base, targetChain, 1, { force });
    }
    if (cached && cached.length) {
      if (isColObj) {
        const view = colViews.get(colOrFeedKey.id);
        if (view && !colOrFeedKey.collapsed) renderItemsIntoView(view, colOrFeedKey, cached);
      } else if (!force) {
        syncViewsForScope(fk, targetChain, cached);
      }
      if ((base === 'recent' || base === 'monitor' || (base === 'track' && currentOpts?.trackToken24h !== false)) && cached.some(it => resolveTokenDisplayPct(it, '24h').missing)) {
        enrichAveRecentTokensApi(base === 'track' ? cached.slice(0, 30) : cached);
      }
    }
  }

  function handleTapMessage(e) {
    if (isSiteDisabled()) return;
    if (!e || typeof e !== 'object') return;
    const loc = typeof location !== 'undefined' ? location : null;
    if (!loc || !loc.origin || loc.origin === 'null' || !e.origin || e.origin !== loc.origin) return;
    if ('source' in e && e.source !== undefined && typeof window !== 'undefined') {
      if (e.source === null) return;
      if (e.source !== window && e.source !== window.top) {
        let fromOwnFrame = false;
        for (const f of framesByFeed.values()) {
          if (f && f.contentWindow === e.source) {
            fromOwnFrame = true;
            break;
          }
        }
        if (!fromOwnFrame) return;
      }
    }
    const data = e.data;
    if (!data || typeof data !== 'object' || data.__xxavTap !== 1 || data.v !== 1 || data.status !== 200) return;
    const body = data.body;
    if (!body || typeof body !== 'object') return;
    if (Number(body.status) === 10001 || Number(body.code) === 10001 || String(body.data) === '10001') return;

    const p = String(data.path || '');
    let searchChain = '';
    let searchCategory = '';
    let searchGroupId = '';
    let isAppendPage = false;
    try {
      const sp = new URLSearchParams(String(data.search || ''));
      searchChain = normalizeAveChainKey(sp.get('chain') || sp.get('chain_id') || sp.get('network') || '') || '';
      searchCategory = String(sp.get('category') || sp.get('tab') || '').trim().toLowerCase();
      searchGroupId = String(sp.get('group_id') ?? sp.get('groupId') ?? '').trim();
      const pNo = Number(sp.get('pageNO') || sp.get('page') || 1);
      if ((Number.isFinite(pNo) && pNo > 1) || Boolean(sp.get('page_token'))) isAppendPage = true;
    } catch {}
    const hintChain = (searchChain && searchChain !== 'all' && searchChain !== 'auto') ? searchChain : (activeChain || 'solana');

    if (data.event === 'mutation') {
      const tapMethod = String(data.method || '').trim().toUpperCase();
      if (tapMethod === 'GET' || tapMethod === 'HEAD' || tapMethod === 'OPTIONS') return;
      if (/\/(?:check|list|simple_list|batch_get|groups|export|status|detail|info)$/i.test(p)) return;
      if (p.includes('/tokens/favorite/add')) clearFavTombstones();
      const targetBases = new Set();
      if (p.includes('/tokens/') || p.includes('/fav')) targetBases.add('fav');
      if (p.includes('/wallets/') || p.includes('/fav_users/') || p.includes('/wallet_remarks/') || p.includes('/monitor/')) {
        targetBases.add('track');
        targetBases.add('monitor');
      }
      if (p.includes('/social/')) targetBases.add('twitter');
      if (!targetBases.size) { targetBases.add('fav'); targetBases.add('track'); targetBases.add('monitor'); }
      for (const k of [...lastApiAttemptAt.keys()]) {
        const prefix = String(k).split(':')[0];
        if (targetBases.has(prefix)) lastApiAttemptAt.delete(k);
      }
      if (dock && dock.isConnected && !(typeof document !== 'undefined' && document.hidden)) {
        const seenScopes = new Set();
        for (const col of getCols()) {
          if (col.collapsed) continue;
          const fk = feedKeyForCol(col);
          const base = feedBaseKey(fk);
          if (!targetBases.has(base)) continue;
          const colChain = resolveColEffectiveChain(col);
          const normChain = isChainDependentFeed(base) ? (normalizeAveChainKey(colChain || '') || 'solana') : 'all';
          const dk = `${base}:${normChain}`;
          if (seenScopes.has(dk)) continue;
          seenScopes.add(dk);
          fetchAveFeedApi(base, colChain, 1, { force: true, fromMutation: true });
        }
      }
      return;
    }

    if (data.transport === 'ws' || data.transport === 'sse') {
      const wsEvent = String(data.event || body.event || '').toLowerCase();
      const isTokenOnlyEvent = wsEvent === 'pricev2' || wsEvent === 'mcap_notify' || wsEvent === 'pump_migrated' || wsEvent === 'switch_main_pair_v2';
      const isSignalEvent = wsEvent === 'signalsv2_public_monitor' || wsEvent === 'gold_signal';
      const isMonitorUnifiedEvent = wsEvent === 'monitor_unified';
      const isWalletTxEvent = wsEvent === 'simple_tx';
      const isRawTxEvent = wsEvent === 'tx';

      const wsRecords = [];
      const wsTrackRaw = [];
      const wsMonitorRaw = [];
      const wsSocialRaw = [];
      const seenWs = new Set();
      const AVE_MAIN_LIST_KEYS = new Set([
        'prices', 'tx', 'txs', 'trades', 'msg', 'msgs', 'messages',
        'argumentList', 'data', 'payload', 'items', 'list', 'records',
        'tokens', 'pairs', 'signals', 'golds', 'posts'
      ]);
      const AVE_CHILD_KEYS = [
        'data', 'payload', 'token', 'tokens', 'pair', 'pairs', 'prices', 'tx', 'txs',
        'item', 'items', 'list', 'trades', 'signals', 'golds', 'post', 'posts',
        'messages', 'msgs', 'msg', 'argumentList', 'value', 'result', 'records'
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

      const visitWsObject = node => {
        const hasSwapLegs = Boolean((node.from_address && node.to_address) || node.from_symbol || node.to_symbol);
        const rawWalletAddr = String(node.maker_address || node.wallet_address || node.walletAddress || node.maker || node.user_address || (!hasSwapLegs ? node.from_address : '') || '').trim();
        const normWalletAddr = /^0x/i.test(rawWalletAddr) ? rawWalletAddr.toLowerCase() : rawWalletAddr;
        const hasWallet = Boolean(rawWalletAddr);
        const hasExplicitSide = Boolean(resolveAveRecordAction(node).actKey);
        const hasTradeAmt = Boolean(node.native_amount != null || node.amount_native != null || node.sol_amount != null || node.eth_amount != null || node.bnb_amount != null || node.amount_usd != null || node.usd_amount != null || node.from_amount != null || node.to_amount != null || node.tx_hash || node.txHash);
        const hasMonitorWallets = Boolean(Array.isArray(node.wallets) || Array.isArray(node.smart_wallets) || Array.isArray(node.buyers) || Array.isArray(node.actions) || Array.isArray(node.golds) || node.gold || node.signal_type || node.inflow_usd != null || node.net_inflow != null);
        const authorObj = (node.author && typeof node.author === 'object') ? node.author : null;
        const hasSocialText = Boolean(
          (node.content || node.text || node.tweet_url || node.post_url || node.post_id || node.msg_id || node.tweet_id)
          && (node.author || authorObj?.name || authorObj?.username || node.author_name || node.handle || node.screen_name || node.username || node.source || node.channel_name)
        );
        const hasTokenKey = Boolean(node.token || node.token_address || node.tokenAddress || node.address || node.base_address || node.target_token);
        const hasSwapToken = isMonitorUnifiedEvent && Boolean(node.from_address || node.to_address);
        const hasTokenOrPair = hasTokenKey || Boolean(node.pair || node.pair_address || node.pairAddress);

        if (!isTokenOnlyEvent && (hasTokenKey || hasSwapToken || (isRawTxEvent && hasTokenOrPair))) {
          if ((isWalletTxEvent || isMonitorUnifiedEvent) && (hasTokenKey || hasSwapToken) && (hasExplicitSide || hasTradeAmt || hasWallet)) {
            wsTrackRaw.push(node);
          } else if (isRawTxEvent && hasExplicitSide && normWalletAddr && knownTrackedWallets.has(normWalletAddr)) {
            wsTrackRaw.push(node);
          } else if (!wsEvent && hasTokenKey && hasExplicitSide && (hasWallet || hasTradeAmt)) {
            wsTrackRaw.push(node);
          }
        }
        if (!isTokenOnlyEvent && (hasMonitorWallets || isSignalEvent) && (hasTokenKey || Array.isArray(node.golds))) {
          wsMonitorRaw.push(node);
        }
        if (!isTokenOnlyEvent && hasSocialText && node.market_cap == null && node.mkt_cap == null) {
          wsSocialRaw.push(node);
        }
        if (hasTokenOrPair && !hasSocialText) {
          wsRecords.push(node);
        }
      };

      const walkWsSubtree = (rootNode, budget, allowMainList, depth) => {
        const stack = [rootNode];
        let visited = 0;
        while (stack.length && visited < budget) {
          const node = stack.pop();
          if (!node || typeof node !== 'object' || seenWs.has(node)) continue;
          seenWs.add(node);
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
                  walkWsSubtree(el, PER_ELEM_NODE_BUDGET, true, depth + 1);
                }
              }
            } else {
              for (let i = node.length - 1; i >= 0 && i >= node.length - 80; i--) stack.push(node[i]);
            }
            continue;
          }
          visitWsObject(node);
          for (const k of AVE_CHILD_KEYS) {
            let child = node[k];
            if (typeof child === 'string' && (k === 'data' || k === 'payload' || k === 'tx' || k === 'msg' || k === 'message')) {
              child = parseJsonIfBracketed(child);
            }
            if (!child || typeof child !== 'object') continue;
            if (Array.isArray(child) && AVE_MAIN_LIST_KEYS.has(k) && depth <= 3 && totalMainElements < MAX_MAIN_ELEMENTS) {
              const remaining = MAX_MAIN_ELEMENTS - totalMainElements;
              const start = Math.max(0, child.length - remaining);
              for (let i = start; i < child.length; i++) {
                totalMainElements++;
                let el = child[i];
                if (typeof el === 'string') el = parseJsonIfBracketed(el);
                if (el && typeof el === 'object') {
                  walkWsSubtree(el, PER_ELEM_NODE_BUDGET, true, depth + 1);
                }
              }
            } else {
              stack.push(child);
            }
          }
        }
      };

      walkWsSubtree(body, 200, Array.isArray(body), 0);

      const now = Date.now();
      const touchedTokenKeys = new Set();
      for (const r of wsRecords) {
        const norm = normalizeAveTokenRecord(r, hintChain, loc.origin, { skipRemember: true });
        if (norm && (norm.mc || norm.pct24h || norm.pct1h || norm.pct5m || norm.priceNum > 0)) {
          norm.mcAt = (norm.mc || norm.priceNum > 0) ? now : 0;
          norm.pctAt = (norm.pct24h || norm.pct1h || norm.pct5m) ? now : 0;
          if (rememberTokenMeta(norm, { forceLive: true })) {
            const mk = tokenMetaKeyFor(norm);
            if (mk) touchedTokenKeys.add(mk);
          }
        }
      }
      if (wsTrackRaw.length) {
        if (ingestAveWalletRemarks({ data: wsTrackRaw }, hintChain)) applyWalletRemarksToCaches();
        scheduleAveNativePoll('track');
      }
      if (wsMonitorRaw.length) {
        if (ingestAveWalletRemarks({ data: wsMonitorRaw }, hintChain)) applyWalletRemarksToCaches();
        scheduleAveNativePoll('monitor');
      }
      if (wsSocialRaw.length) {
        const socItems = parseAveSocialPayload({ data: wsSocialRaw }, loc.origin)
          .filter(isValidWsTwitterItem);
        if (socItems.length) {
          const prev = getCache('all', 'twitter') || [];
          const merged = mergeStreamItems(prev, socItems, cacheCapForFeed('twitter'), {});
          saveCache('all', 'twitter', merged.items, { immediate: false });
          syncViewsForScope('twitter', 'all', merged.items, '', merged.newKeys);
        }
      }
      if (touchedTokenKeys.size) scheduleWsTokenRefresh(touchedTokenKeys);
      return;
    }

    if (p.startsWith('/v2api/pump/v1/list') || (p.startsWith('/v1api/v4/tokens/treasure/list') && searchCategory && searchCategory !== 'hot')) {
      const parsed = parseAveTokenPayload(body, hintChain);
      if (parsed.length) refreshTokenEnrichCaches({ immediate: false });
      return;
    }

    if (p.startsWith('/v2api/token/v1/hot') || p.startsWith('/v1api/v4/tokens/treasure/list')) {
      const parsed = parseAveTokenPayload(body, hintChain);
      if (parsed.length) {
        const grouped = new Map();
        for (const it of parsed) {
          const ch = it.chain || hintChain;
          if (!grouped.has(ch)) grouped.set(ch, []);
          grouped.get(ch).push(it);
        }
        for (const [ch, list] of grouped.entries()) {
          const sk = scopeIdFor(ch, 'trending');
          loadingFeeds.delete(sk);
          feedEmptyMsg.delete(sk);
          const shouldMergeForeign = !searchChain && ch !== hintChain && list.length < 15;
          const nextList = (isAppendPage || shouldMergeForeign)
            ? appendUniqueTokenItems(getCache(ch, 'trending') || [], list, cacheCapForFeed('trending')).items
            : list;
          saveCache(ch, 'trending', nextList, { immediate: false });
          syncViewsForScope('trending', ch, nextList);
        }
      }
      return;
    }

    if (p.startsWith('/v2api/token/v1/')) {
      const parsed = parseAveTokenPayload(body, hintChain);
      if (parsed.length) refreshTokenEnrichCaches({ immediate: false });
      return;
    }

    if (p.startsWith('/v2api/signals/v2/timeline') || p.startsWith('/v2api/signals/v2/public/multi_chain/list')) {
      const parsed = parseAveMonitorPayload(body, hintChain);
      const sk = scopeIdFor('all', 'monitor');
      if (parsed.length) {
        loadingFeeds.delete(sk);
        feedEmptyMsg.delete(sk);
        const nextList = isAppendPage
          ? appendUniqueTokenItems(getCache('all', 'monitor') || [], parsed, cacheCapForFeed('monitor')).items
          : parsed;
        saveCache('all', 'monitor', nextList, { immediate: false });
        syncViewsForScope('monitor', 'all', nextList);
      } else if (!isAppendPage && Array.isArray(extractRecordsFromAvePayload(body))) {
        loadingFeeds.delete(sk);
        clearCache('all', 'monitor');
        const emptyMsg = isZh() ? '暂无监控信号' : 'No monitor signals yet';
        feedEmptyMsg.set(sk, emptyMsg);
        syncViewsForScope('monitor', 'all', [], emptyMsg);
      }
      return;
    }

    if (p.startsWith('/v2api/uniform_monitor/v1/wallet_remarks/') || p.startsWith('/v1api/v3/users/fav/users')) {
      if (ingestAveWalletRemarks(body, hintChain)) applyWalletRemarksToCaches();
      return;
    }

    if (p.startsWith('/v2api/fav_users/v1/user/historyMonitorv2') || p.startsWith('/v2api/uniform_monitor/v1/wallets/favorite')) {
      if (ingestAveWalletRemarks(body, hintChain)) applyWalletRemarksToCaches();
      const parsed = parseAveTrackPayload(body, hintChain);
      const targetScope = (searchChain && searchChain !== 'all' && searchChain !== 'auto') ? searchChain : 'all';
      const sk = scopeIdFor(targetScope, 'track');
      if (parsed.length) {
        recordTrackedWalletsFromItems(parsed);
        loadingFeeds.delete(sk);
        loadingFeeds.delete(scopeIdFor('all', 'track'));
        feedEmptyMsg.delete(sk);
        feedEmptyMsg.delete(scopeIdFor('all', 'track'));
        const prevRaw = getCache(targetScope, 'track') || (targetScope !== 'all' ? filterItemsByAveChain(getCache('all', 'track') || [], targetScope) : []);
        const prev = isAppendPage ? prevRaw : prevRaw.filter(it => Boolean(it && (it.txHash || it.ts)));
        const merged = mergeStreamItems(prev, parsed, cacheCapForFeed('track'), {
          ...(isAppendPage ? { appendOlder: true } : {}),
          ...(targetScope !== 'all' ? { chain: targetScope } : {})
        });
        saveCache(targetScope, 'track', merged.items, { immediate: false });
        syncViewsForScope('track', targetScope, merged.items, '', merged.newKeys);
        if (currentOpts?.trackToken24h !== false && merged.items.some(it => resolveTokenDisplayPct(it, '24h').missing)) {
          enrichAveRecentTokensApi(merged.items.slice(0, 30));
        }
        if (!getCache('all', 'monitor')?.length) {
          const agg = aggregateAveMonitorTokens(getCache('all', 'track') || merged.items);
          if (agg.length) {
            saveCache('all', 'monitor', agg, { immediate: false });
            syncViewsForScope('monitor', 'all', agg);
            if (agg.some(it => resolveTokenDisplayPct(it, '24h').missing)) {
              enrichAveRecentTokensApi(agg);
            }
          }
        }
      } else if (!isAppendPage && p.startsWith('/v2api/fav_users/v1/user/historyMonitorv2') && Array.isArray(extractRecordsFromAvePayload(body))) {
        loadingFeeds.delete(sk);
        clearCache(targetScope, 'track');
        const emptyMsg = isZh() ? '暂无钱包追踪交易' : 'No tracked trades yet';
        feedEmptyMsg.set(sk, emptyMsg);
        syncViewsForScope('track', targetScope, [], emptyMsg);
      }
      return;
    }

    if (p === '/v2api/uniform_monitor/v1/tokens/favorite' || p === '/v2api/uniform_monitor/v1/tokens/favorite/list') {
      const rawParsed = parseAveTokenPayload(body, hintChain);
      const parsed = filterNonTombstonedFav(rawParsed, hintChain);
      const sk = scopeIdFor('all', 'fav');
      const isSingleGroupFav = Boolean(searchGroupId && searchGroupId !== '-1' && searchGroupId.toLowerCase() !== 'all');
      const isFullAllGroups = !searchGroupId || searchGroupId === '-1' || searchGroupId.toLowerCase() === 'all';
      if (parsed.length) {
        loadingFeeds.delete(sk);
        feedEmptyMsg.delete(sk);
        const existingFav = getCache('all', 'fav') || [];
        const nextList = (isAppendPage || isSingleGroupFav)
          ? appendUniqueTokenItems(isSingleGroupFav ? parsed : existingFav, isSingleGroupFav ? existingFav : parsed, cacheCapForFeed('fav')).items
          : parsed;
        saveCache('all', 'fav', nextList, { immediate: false });
        syncViewsForScope('fav', 'all', nextList);
      } else if (!rawParsed.length && !isAppendPage && isFullAllGroups && Array.isArray(extractRecordsFromAvePayload(body))) {
        const existingFav = getCache('all', 'fav') || [];
        if (searchGroupId === '-1' || !existingFav.length) {
          loadingFeeds.delete(sk);
          clearCache('all', 'fav');
          const emptyMsg = isZh() ? '暂无自选代币' : 'No watchlisted tokens';
          feedEmptyMsg.set(sk, emptyMsg);
          syncViewsForScope('fav', 'all', [], emptyMsg);
        }
      }
      return;
    }

    if (p.startsWith('/v2api/token_info/')) {
      const t = body?.data?.token;
      if (t && typeof t === 'object') {
        const pairs = Array.isArray(body.data.pairs) ? body.data.pairs : [];
        const pair = pairs.slice().sort((a, b) => (Number(b?.volume_u_24h) || 0) - (Number(a?.volume_u_24h) || 0))[0] || null;
        const pairP24 = parsePctValue(pair?.price_change_24h) ?? parsePctValue(pair?.price_change) ?? parsePctValue(pair?.price_change_percent_24h);
        const tokP24 = parsePctValue(t.price_change_24h) ?? parsePctValue(t.price_change) ?? parsePctValue(t.price_change_percent_24h);
        const rec = {
          token_address: t.token || t.address || '',
          chain: t.chain || hintChain,
          symbol: t.symbol,
          logo_url: t.logo_url,
          price_change_5m: pair?.price_change_5m,
          price_change_1h: pair?.price_change_1h,
          price_change_24h: pairP24 !== null ? pairP24 : tokP24,
          ...(t.market_cap != null ? { market_cap: t.market_cap } : (t.fdv != null ? { fdv: t.fdv } : {})),
          ...(t.current_price_usd != null ? { current_price_usd: t.current_price_usd } : (t.uprice != null ? { uprice: t.uprice } : {}))
        };
        const norm = normalizeAveTokenRecord(rec, hintChain, data.origin || '');
        if (norm) {
          rememberTokenMeta(norm);
          const mk = tokenMetaKeyFor(norm);
          refreshTokenEnrichCaches({ immediate: false, ...(mk ? { touched: new Set([mk]) } : {}) });
        }
      }
      return;
    }

    if (p.startsWith('/v2api/social/v1/post/homepage') || p.startsWith('/v2api/telegram/v1/message/homepage')) {
      const parsed = parseAveSocialPayload(body);
      if (parsed.length) {
        const sk = scopeIdFor('all', 'twitter');
        loadingFeeds.delete(sk);
        feedEmptyMsg.delete(sk);
        const prev = getCache('all', 'twitter') || [];
        const merged = mergeStreamItems(prev, parsed, cacheCapForFeed('twitter'), isAppendPage ? { appendOlder: true } : {});
        saveCache('all', 'twitter', merged.items, { immediate: false });
        syncViewsForScope('twitter', 'all', merged.items, '', merged.newKeys);
      }
    }
  }

  function isStripOrFooterRow(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.tagName === 'HEADER' || el.tagName === 'FOOTER') return true;
    if (el.matches?.('header, footer, nav, [style*="--token-history-height"]')) return true;
    if (typeof el.getBoundingClientRect === 'function') {
      try {
        const r = el.getBoundingClientRect();
        if (r && r.height > 0 && r.height <= 48) return true;
      } catch {}
    }
    return false;
  }

  function findDockHost() {
    if (typeof document === 'undefined') return null;
    const p = typeof location !== 'undefined' ? String(location.pathname || '').toLowerCase() : '';
    if (/^\/(?:settings|profile|account|user|login|register|auth|docs|help|about|privacy|terms)(?:\/|$)/.test(p)) {
      return null;
    }
    const exact = document.querySelector?.('main > div.flex.gap-1px.min-w-0.w-full')
      || document.querySelector?.('div.flex.gap-1px.min-w-0.w-full');
    if (exact && !exact.classList?.contains('flex-col') && !isExcludedChromeEl(exact)) return exact;
    const main = document.querySelector?.('main');
    if (!main) return null;
    const isWorkspaceRoute = /^\/(?:$|token\/|markets|smart|follow|watchlist|meme|new|pump|signals|rank|social|kol|twitter|x|square)(?:\/|$)/.test(p);
    const hasWorkspaceContent = Boolean(
      main.querySelector?.('iframe[id^="tradingview_"], iframe[title="Financial Chart"], iframe[src*="tradingview"], .ave-table-on-page, .el-table-v2, .el-table, [role="table"], table, [data-xxav-chart-wrap], [data-xxav-dashboard], [class*="markets-list"], [class*="token-list"]')
    );
    if (!isWorkspaceRoute && !hasWorkspaceContent) return null;
    for (const ch of main.children || []) {
      if (isStripOrFooterRow(ch) || isExcludedChromeEl(ch) || ch.classList?.contains('flex-col')) continue;
      if (ch.querySelector?.('div.flex-1.min-w-0') || ch.classList?.contains('flex')) return ch;
    }
    if (!main.classList?.contains('flex-col') && !isExcludedChromeEl(main)) return main;
    return null;
  }

  function clearDockHostMarker() {
    if (dockedHostEl) {
      dockedHostEl.removeAttribute?.('data-xxav-row-host');
      dockedHostEl = null;
    }
    if (typeof document !== 'undefined' && document.querySelectorAll) {
      for (const el of document.querySelectorAll('[data-xxav-row-host]') || []) {
        el.removeAttribute?.('data-xxav-row-host');
      }
    }
  }

  function snapshotViewScrollTops() {
    for (const v of colViews.values()) {
      if (v?.list) {
        const st = Number(v.list.scrollTop) || 0;
        if (st > 0) v.savedScrollTop = st;
      }
    }
  }

  function restoreViewScrollTops() {
    for (const v of colViews.values()) {
      if (v?.list && (Number(v.savedScrollTop) || 0) > 0) {
        const st = Number(v.savedScrollTop) || 0;
        if (Number(v.list.scrollTop) !== st) v.list.scrollTop = st;
      }
    }
  }

  function ensureDock() {
    snapshotViewScrollTops();
    const host = findDockHost();
    if (!host) {
      clearDockHostMarker();
      if (dock && dock.parentElement) dock.remove();
      return false;
    }
    const w = host.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1200) || 1200;
    if (w > 0 && w < 720) return false;
    if (dockedHostEl && dockedHostEl !== host) clearDockHostMarker();
    host.setAttribute?.('data-xxav-row-host', 'true');
    dockedHostEl = host;
    for (const n of document.querySelectorAll?.('[data-xxav-sb-dock]') || []) {
      if (n !== dock) n.remove();
    }
    if (!dock) {
      dock = document.createElement('div');
      dock.setAttribute('data-xxav-sb-dock', '');
      dock.setAttribute('data-xxav-sb-root', '');
      dock.dataset.xxavSbDock = '';
      dock.dataset.xxavSbRoot = '';
    }
    const anchor = [...(host.children || [])].find(ch => ch !== dock && !ch.classList?.contains('flex-col') && (ch.matches?.('div.flex-1.min-w-0') || ch.classList?.contains('flex-1'))) || host.firstElementChild;
    if (dock.parentElement !== host || (anchor && dock.nextElementSibling !== anchor)) {
      host.insertBefore(dock, anchor || null);
    }
    restoreViewScrollTops();
    return true;
  }

  function stopAgeTimer() {
    if (ageClock) {
      clearInterval(ageClock);
      ageClock = null;
    }
  }

  function startAgeTimer() {
    if (ageClock || typeof setInterval !== 'function') return;
    if (typeof document !== 'undefined' && document.hidden) return;
    ageClock = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) {
        stopAgeTimer();
        return;
      }
      refreshVisibleAges();
    }, 10000);
    if (typeof ageClock?.unref === 'function') ageClock.unref();
  }

  function stopTimer() {
    if (clock) {
      clearInterval(clock);
      clock = null;
    }
  }

  function setTimer(ms) {
    stopTimer();
    if (typeof setInterval !== 'function') return;
    if (typeof document !== 'undefined' && document.hidden) return;
    clock = setInterval(pollAll, ms);
    if (typeof clock?.unref === 'function') clock.unref();
  }

  let liveMainSyncRafId = 0;

  function unmount() {
    stopTimer();
    stopAgeTimer();
    cancelWsTokenRefresh();
    cancelAveNativePoll();
    if (liveMainSyncTimer) { clearTimeout(liveMainSyncTimer); liveMainSyncTimer = 0; }
    if (liveMainSyncRafId && typeof cancelAnimationFrame === 'function') {
      try { cancelAnimationFrame(liveMainSyncRafId); } catch {}
    }
    liveMainSyncRafId = 0;
    if (metricsEmitTimer) { clearTimeout(metricsEmitTimer); metricsEmitTimer = 0; }
    pendingMetricsEmitKeys.clear();
    if (metricsPersistTimer) {
      clearTimeout(metricsPersistTimer);
      metricsPersistTimer = 0;
      writeTokenMetricsCacheNow();
    }
    if (cacheDirty) flushMemCacheNow();
    else if (persistTimer) { clearTimeout(persistTimer); persistTimer = 0; }
    cachedDomHeaderRef = null;
    cleanupAveFrames();
    trendingPrewarmedChains.clear();
    clearDockHostMarker();
    if (routeObserver) {
      try { routeObserver.disconnect(); } catch {}
      routeObserver = null;
      routeObserverRoot = null;
    }
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.removeAttribute?.('data-xxav-sb-resizing');
    }
    if (dock) {
      dock.remove();
      dock = null;
    }
    colViews.clear();
  }

  function handleRouteTransition() {
    if (isSiteDisabled() || typeof location === 'undefined') return;
    const cur = String(location.pathname || '') + String(location.search || '');
    if (cur === lastObservedRoute) return;
    lastObservedRoute = cur;
    cachedDomHeaderRef = null;
    if (/^\/token\//i.test(location.pathname || '')) {
      const updatedRecent = recordAveTokenVisit(cur);
      if (updatedRecent) syncViewsForScope('recent', 'all', updatedRecent);
    }
    const nextChain = normalizeAveChainKey(detectAveChain(location.pathname || '', location.search || '') || activeChain || 'solana') || 'solana';
    if (nextChain !== activeChain) {
      activeChain = nextChain;
      for (const col of getCols()) {
        const view = colViews.get(col.id);
        if (view && !col.collapsed) paintColumnView(view, col, getCols().length);
      }
    }
    if (document.documentElement?.getAttribute?.('data-xxyy-ave-sidebar') === 'xxyy') {
      ensureDock();
      for (const col of getCols()) {
        if (!col.collapsed) triggerColFeedLoad(col, false);
      }
    }
  }

  function syncFromLiveAveMainDom() {
    if (isSiteDisabled() || typeof document === 'undefined' || document.hidden || !dock || !dock.isConnected) return false;
    let changed = false;
    const p = typeof location !== 'undefined' ? String(location.pathname || '') : '';
    if (/^\/token\//i.test(p)) {
      const tok = parseAveTokenHref(p, activeChain);
      if (tok.address) {
        const meta = readCurrentTokenDomMeta(document, tok.address);
        if (meta && (meta.mc || meta.pct24h || meta.pct1h || meta.pct5m || meta.title)) {
          const domKey = 'hdr:' + (tok.key || (tok.chain + ':' + tok.address.toLowerCase()));
          const prevDom = lastDomHeaderByKey.get(domKey);
          const existingMeta = tokenMetaMap.get(tok.key);
          const hasExistingMc = Boolean(existingMeta?.mc);
          const hasExistingPct = Boolean(existingMeta?.pct24h || existingMeta?.pct1h || existingMeta?.pct5m);
          let mcChanged = false;
          let pctChanged = false;
          if (!prevDom) {
            lastDomHeaderByKey.set(domKey, {
              mc: meta.mc || '',
              pct5m: meta.pct5m || '',
              pct1h: meta.pct1h || '',
              pct24h: meta.pct24h || ''
            });
            mcChanged = Boolean(!hasExistingMc && meta.mc);
            pctChanged = Boolean(!hasExistingPct && (meta.pct5m || meta.pct1h || meta.pct24h));
          } else {
            mcChanged = Boolean(meta.mc && meta.mc !== prevDom.mc);
            pctChanged = Boolean((meta.pct5m && meta.pct5m !== prevDom.pct5m) || (meta.pct1h && meta.pct1h !== prevDom.pct1h) || (meta.pct24h && meta.pct24h !== prevDom.pct24h));
            if (mcChanged || pctChanged) {
              lastDomHeaderByKey.set(domKey, {
                mc: meta.mc || prevDom.mc || '',
                pct5m: meta.pct5m || prevDom.pct5m || '',
                pct1h: meta.pct1h || prevDom.pct1h || '',
                pct24h: meta.pct24h || prevDom.pct24h || ''
              });
            }
          }
          if (mcChanged || pctChanged || (!existingMeta && meta.title)) {
            const now = Date.now();
            const liveRec = {
              kind: 'token',
              address: tok.address,
              chain: tok.chain || activeChain,
              href: tok.href,
              title: meta.title,
              symbol: meta.title,
              avatar: meta.avatar,
              ...(meta.priceNum > 0 && meta.price ? { price: meta.price, priceNum: meta.priceNum } : {}),
              mc: mcChanged ? meta.mc : '',
              mcAt: (mcChanged && meta.mc) ? now : 0,
              pct5m: pctChanged ? (meta.pct5m || '') : '',
              pct1h: pctChanged ? (meta.pct1h || '') : '',
              pct24h: pctChanged ? (meta.pct24h || '') : '',
              pct: pctChanged ? (meta.pct24h || meta.pct1h || meta.pct5m || '') : '',
              pctAt: (pctChanged && (meta.pct24h || meta.pct1h || meta.pct5m)) ? now : 0
            };
            if (rememberTokenMeta(liveRec, { forceLive: Boolean(mcChanged || pctChanged) })) {
              refreshTokenEnrichCaches({ immediate: false });
              changed = true;
            }
          }
        }
      }
    }
    for (const col of getCols()) {
      if (col.collapsed) continue;
      const fk = feedKeyForCol(col);
      const base = feedBaseKey(fk);
      if (base === 'recent') continue;
      const colChain = resolveColEffectiveChain(col);
      const normChain = isChainDependentFeed(base) ? (normalizeAveChainKey(colChain || '') || 'solana') : 'all';
      if (base !== 'twitter'
        && (lastApiAttemptAt.get(`${base}:${normChain}:1`) || lastApiAttemptAt.get(`${base}:all:1`) || 0) > 0
        && (getCache(colChain, fk)?.length || getCache('all', fk)?.length)) {
        continue;
      }
      const liveItems = readLiveDocumentFastPath(fk, colChain);
      if (liveItems.length) {
        const effectiveLive = base === 'fav' ? filterNonTombstonedFav(liveItems, colChain) : liveItems;
        const existingFav = base === 'fav' ? (getCache('all', 'fav') || getCache(colChain, 'fav') || []) : [];
        if (base === 'fav' && (!effectiveLive.length || existingFav.length > effectiveLive.length)) continue;
        const merged = (base === 'track' || base === 'twitter')
          ? mergeStreamItems(getCache(colChain, fk) || [], effectiveLive, cacheCapForFeed(fk), { chain: colChain })
          : { items: effectiveLive, newKeys: [] };
        saveCache(colChain, fk, merged.items, { immediate: false });
        syncViewsForScope(fk, colChain, merged.items, '', merged.newKeys);
        changed = true;
      }
    }
    return changed;
  }

  function scheduleLiveAveDomSync() {
    if (isSiteDisabled() || liveMainSyncTimer || typeof setTimeout !== 'function') return;
    liveMainSyncTimer = setTimeout(() => {
      liveMainSyncTimer = 0;
      if (isSiteDisabled()) return;
      if (typeof requestAnimationFrame === 'function') {
        if (liveMainSyncRafId && typeof cancelAnimationFrame === 'function') {
          try { cancelAnimationFrame(liveMainSyncRafId); } catch {}
        }
        liveMainSyncRafId = requestAnimationFrame(() => {
          liveMainSyncRafId = 0;
          if (!isSiteDisabled()) syncFromLiveAveMainDom();
        });
      } else {
        syncFromLiveAveMainDom();
      }
    }, 28);
    if (typeof liveMainSyncTimer?.unref === 'function') liveMainSyncTimer.unref();
  }

  function pollAll() {
    if (isSiteDisabled()) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    attachRouteObserver();
    handleRouteTransition();
    syncFromLiveAveMainDom();
    if (!dock || !dock.isConnected) {
      if (document.documentElement?.getAttribute?.('data-xxyy-ave-sidebar') === 'xxyy') {
        ensureDock();
        for (const col of getCols()) {
          const view = colViews.get(col.id);
          if (view && dock && view.aside.parentElement !== dock) {
            const st = Number(view.list?.scrollTop) || Number(view.savedScrollTop) || 0;
            dock.append(view.aside);
            if (view.list && st > 0) view.list.scrollTop = st;
          }
        }
      }
    }
    for (const col of getCols()) {
      if (col.collapsed) continue;
      triggerColFeedLoad(col, false);
    }
  }

  function attachRouteObserver() {
    if (isSiteDisabled() || typeof MutationObserver !== 'function' || typeof document === 'undefined') return;
    const target = document.querySelector?.('main') || document.body;
    if (!target) return;
    if (routeObserver && routeObserverRoot === target && (target === document.body || target.isConnected !== false)) return;
    if (routeObserver) { try { routeObserver.disconnect(); } catch {} routeObserver = null; }
    routeObserver = new MutationObserver(records => {
      if (isSiteDisabled()) return;
      if (Array.isArray(records) && records.length > 0 && records.every(isOwnMutRecord)) return;
      if (document.hidden) return;
      handleRouteTransition();
      scheduleLiveAveDomSync();
    });
    routeObserver.observe(target, { childList: true, subtree: true, characterData: true });
    routeObserverRoot = target;
  }

  function renderAveSidebar(on, lang = 'zh', opts = {}) {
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

    if (!on || currentOpts?.enabled === false) {
      unmount();
      if (currentOpts?.enabled === false && typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.removeAttribute?.('data-xxyy-ave-sidebar');
      }
      return;
    }
    cleanupAveFrames();
    syncAveApiOriginsAttr();

    if (typeof document !== 'undefined' && document.documentElement) {
      if (document.documentElement.getAttribute?.('data-xxyy-ave-sidebar') !== 'xxyy') {
        document.documentElement.setAttribute?.('data-xxyy-ave-sidebar', 'xxyy');
      }
    }

    const path = typeof location !== 'undefined' ? String(location.pathname || '') : '';
    const search = typeof location !== 'undefined' ? String(location.search || '') : '';
    const routeNow = path + search;
    if (routeNow !== lastObservedRoute) {
      lastObservedRoute = routeNow;
      if (/^\/token\//i.test(path)) recordAveTokenVisit(routeNow);
    }

    const chain = normalizeAveChainKey(detectAveChain(path, search) || 'solana') || 'solana';
    const chainChanged = Boolean(activeChain && chain !== activeChain);
    activeChain = chain;

    const cols = getCols();
    if (chainChanged) {
      for (const col of cols) {
        if (!isChainDependentFeed(feedKeyForCol(col)) || cleanColChainFilter(col.chainFilter) !== 'auto') continue;
        const view = colViews.get(col.id);
        if (view) {
          view.lastSig = '';
          view.unreadCount = 0;
          if (view.newPill) view.newPill.hidden = true;
        }
      }
    }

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
      if (view.aside.parentElement !== dock) {
        const st = Number(view.list?.scrollTop) || Number(view.savedScrollTop) || 0;
        dock.append(view.aside);
        if (view.list && st > 0) view.list.scrollTop = st;
      }
      paintColumnView(view, col, cols.length);
      if (!col.collapsed) triggerColFeedLoad(col, false);
    }
    const trendingScopeKey = scopeIdFor(chain, 'trending');
    if (!trendingPrewarmedChains.has(chain) && !loadingFeeds.has(trendingScopeKey) && !getCache(chain, 'trending')?.length && typeof document !== 'undefined' && !document.hidden) {
      trendingPrewarmedChains.add(chain);
      fetchAveFeedApi('trending', chain, 1);
    }

    attachRouteObserver();
    syncFromLiveAveMainDom();
    startAgeTimer();
    if (!clock) setTimer(1800);
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('message', handleTapMessage);
    window.addEventListener('popstate', handleRouteTransition);
    window.addEventListener('hashchange', handleRouteTransition);
    const syncMetricsFromStorage = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(METRICS_LS_KEY) || '{}');
        if (saved && typeof saved === 'object') {
          const touched = new Set();
          for (const [rawKey, v] of Object.entries(saved)) {
            if (!v || typeof v !== 'object') continue;
            const rawPct = pickNonEmpty(v.pct24h, v.pct24hNum);
            if (rawPct === '') continue;
            const pctStr = typeof rawPct === 'number' ? formatPctValue(rawPct) : String(rawPct);
            const sep = rawKey.indexOf(':');
            const rawCh = sep > 0 ? rawKey.slice(0, sep) : (v.chain || '');
            const rawAddr = sep > 0 ? rawKey.slice(sep + 1) : (v.address || rawKey);
            const normCh = normalizeAveChainKey(rawCh) || rawCh;
            const normAddr = /^0x/i.test(rawAddr) ? rawAddr.toLowerCase() : rawAddr;
            const k = (normCh && normAddr) ? (normCh + ':' + normAddr) : rawKey;
            const prev = tokenMetaMap.get(k);
            if (!prev || prev.pct24h !== pctStr) {
              tokenMetaMap.set(k, { ...(prev || {}), ...v, pct24h: pctStr, ...(normCh ? { chain: normCh } : {}), ...(normAddr ? { address: normAddr } : {}) });
              touched.add(k);
            }
          }
          if (touched.size && dock && dock.isConnected) {
            refreshTokenEnrichCaches({ immediate: false, touched });
          }
        }
      } catch {}
    };
    window.addEventListener('xxav:tok-metrics-updated', ev => {
      if (isSiteDisabled() || ev?.detail?.source !== 'ave-header') return;
      syncMetricsFromStorage();
    });
    window.addEventListener('storage', ev => {
      if (isSiteDisabled()) return;
      if (!ev || ev.key === null || ev.key === RECENT_LS_KEY) invalidateRecentStorageMemo();
      if (!ev || ev.key === null || ev.key === METRICS_LS_KEY) {
        syncMetricsFromStorage();
      }
    });
    window.addEventListener('pagehide', () => {
      stopTimer();
      stopAgeTimer();
      cancelWsTokenRefresh();
      cancelAveNativePoll();
    });
    window.addEventListener('pageshow', () => {
      if (isSiteDisabled()) return;
      if (document.documentElement?.getAttribute?.('data-xxyy-ave-sidebar') === 'xxyy') {
        ensureDock();
        pollAll();
        startAgeTimer();
        if (!clock) setTimer(1800);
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
        stopAgeTimer();
        cleanupAveFrames();
      } else if (!isSiteDisabled() && dock && dock.isConnected) {
        refreshVisibleAges();
        pollAll();
        startAgeTimer();
        if (!clock) setTimer(1800);
      }
    });
  }

  globalThis.xxAveSidebarSync = renderAveSidebar;
  globalThis.renderAveSidebar = renderAveSidebar;
  globalThis.xxAveSidebarHelpers = {
    AVE_CHAIN_UNITS,
    AVE_SUPPORTED_CHAINS,
    AVE_CHAIN_ID_MAP,
    FEED_ORDER,
    FEEDS,
    CACHE_KEY,
    WARM_CACHE_KEY,
    RECENT_LS_KEY,
    WARM_CACHE_TTL_MS,
    OWN_MUT_SEL,
    isOwnMutRecord,
    clampColWidth,
    COL_BG_SWATCHES,
    cleanColBg,
    CHAIN_UNIT_COLORS,
    chainUnitColor,
    setAmountWithUnit,
    FONT_MIN: FONT_MIN_LOCAL,
    FONT_MAX: FONT_MAX_LOCAL,
    FONT_FIELDS: FONT_FIELDS_LOCAL,
    FONT_DEFAULTS: FONT_DEFAULTS_LOCAL,
    FONT_PRESET_A,
    FONT_PRESET_B,
    FONT_PRESETS,
    cleanColFonts,
    detectColFontPreset,
    applyColFontPresetLocal,
    fontScaleForWidth,
    applyColFontsToAside,
    normalizeLaunchpadSlug,
    resolveAveLaunchpadFromRecord,
    normalizeAveChainKey,
    canonicalAveChain,
    parseAveTokenHref,
    buildAveTokenHref,
    detectAveChain,
    unitForAveChain,
    acceptedUnitsForAveChain,
    sanitizeHttpUrl,
    filterItemsByAveChain,
    resolveTrackActionKey,
    resolveAveRecordAction,
    normalizeTrackSide,
    pickAvatarFallbackChar,
    lookupAveWalletRemark,
    ingestAveWalletRemarks,
    parseTrackNativeAmount,
    filterTrackItems,
    parsePctValue,
    formatPctValue,
    formatCompactUsd,
    formatCompactPriceUsd,
    parseUsdPriceNumber,
    formatAgeFromTimestamp,
    parseAveTimestampMs,
    resolveItemDisplayAge,
    refreshVisibleAges,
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
    extractRecordsFromAvePayload,
    rememberTokenMeta,
    applyRememberedTokenMeta,
    getToken24hPct,
    format24hPctBadge,
    normalizeAveTokenRecord,
    parseAveTokenPayload,
    parseAveMonitorPayload,
    parseAveTrackPayload,
    aggregateAveMonitorTokens,
    parseAveSocialPayload,
    readAveTwitterDom,
    readCurrentTokenDomMeta,
    readRecentStorage,
    recordAveTokenVisit,
    readAveTokenHistoryBar,
    readAveRecent,
    readAveDomTokenCandidates,
    readAveFavDom,
    readAveTrendingDom,
    readAveVirtualTableTrackRows,
    buildTokenLinkNode,
    patchTokenLinkNode,
    patchTrackCardNode,
    getStreamItemKey,
    mergeStreamItems,
    appendUniqueTokenItems,
    getCache,
    getCacheFreshTs,
    saveCache,
    clearCache,
    handleTapMessage,
    triggerAveSpaNav,
    findDockHost,
    fetchAveFeedApi,
    enrichAveRecentTokensApi,
    ensureAveFeederFrame,
    cleanupAveFrames,
    triggerAveLoadMore,
    getActiveAveFrames: () => [...framesByFeed.values()],
    pollAll,
    renderAveSidebar
  };
})();
