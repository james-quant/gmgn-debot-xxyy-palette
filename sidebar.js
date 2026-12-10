/* Multi-column customizable XXYY sidebar: Monitor, Wallet Tracking, Watchlist, X/Twitter Monitor, & Hot Tokens.
   Warm cache + fast-path main-doc read + per-feed frames + Next.js SPA right-pane routing. */
(() => {
  const compact = s => (s == null || s === false ? '' : String(s)).replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, '').replace(/\s+/g, ' ').trim();
  const txt = n => compact(n && (n.innerText || n.textContent));
  const leafTxt = n => compact(n && (n.textContent || n.innerText));
  const splitAge = s => { const m = s.match(/^(.*?)(\d+[smhdw])$/); return m ? [m[1].trim(), m[2]] : [s, '']; };
  const fmtTime = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const formatTs = ts => (/^\d{10}(?:\d{3})?$/.test(String(ts || '').trim()) ? fmtTime.format(Number(ts) * (String(ts).trim().length === 10 ? 1000 : 1)) : '');
  const AGE_REFRESH_MS = 15000;
  const ROLLOVER_FUTURE_TOLERANCE_MS = 12 * 3600 * 1000;
  const YEAR_PAST_ROLLOVER_MS = 180 * 86400 * 1000;

  function parseUnixTimestampMs(raw) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return null;
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw) || raw <= 0) return null;
      if (raw >= 1e9 && raw < 1e12) return Math.round(raw * 1000);
      if (raw >= 1e12 && raw < 1e15) return Math.round(raw);
      return null;
    }
    const s = String(raw).trim();
    if (!/^\d{10}(?:\d{3})?$/.test(s)) return null;
    const n = Number(s);
    if (!Number.isFinite(n) || n <= 0) return null;
    return s.length === 10 ? n * 1000 : n;
  }

  function parseAbsoluteTsMs(raw, nowMs = Date.now()) {
    const unixMs = parseUnixTimestampMs(raw);
    if (unixMs !== null) return unixMs;
    if (typeof raw !== 'string') return null;
    const s = raw.trim();
    if (!s || /^\d{1,2}:\d{2}(?::\d{2})?$/.test(s)) return null;

    if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s) && /\d{4}-\d{2}-\d{2}T/.test(s)) {
      const isoMs = Date.parse(s);
      return Number.isFinite(isoMs) ? isoMs : null;
    }

    const fullM = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/);
    if (fullM) {
      const y = Number(fullM[1]);
      const mon = Number(fullM[2]);
      const day = Number(fullM[3]);
      const hh = Number(fullM[4]);
      const mm = Number(fullM[5]);
      const ss = Number(fullM[6] || 0);
      if (mon < 1 || mon > 12 || day < 1 || day > 31 || hh > 23 || mm > 59 || ss > 59) return null;
      const d = new Date(y, mon - 1, day, hh, mm, ss);
      if (d.getFullYear() !== y || d.getMonth() !== mon - 1 || d.getDate() !== day) return null;
      return d.getTime();
    }

    const mdM = s.match(/^(\d{1,2})[-/](\d{1,2})[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (mdM) {
      const mon = Number(mdM[1]);
      const day = Number(mdM[2]);
      const hh = Number(mdM[3]);
      const mm = Number(mdM[4]);
      const ss = Number(mdM[5] || 0);
      if (mon < 1 || mon > 12 || day < 1 || day > 31 || hh > 23 || mm > 59 || ss > 59) return null;
      const curYear = new Date(nowMs).getFullYear();
      const buildYearMs = y => {
        const d = new Date(y, mon - 1, day, hh, mm, ss);
        if (d.getFullYear() !== y || d.getMonth() !== mon - 1 || d.getDate() !== day) return null;
        return d.getTime();
      };
      const curMs = buildYearMs(curYear);
      const prevMs = buildYearMs(curYear - 1);
      const nextMs = buildYearMs(curYear + 1);
      if (curMs !== null) {
        if (curMs - nowMs > ROLLOVER_FUTURE_TOLERANCE_MS && prevMs !== null) return prevMs;
        if (nowMs - curMs > YEAR_PAST_ROLLOVER_MS && nextMs !== null && nextMs - nowMs <= ROLLOVER_FUTURE_TOLERANCE_MS) return nextMs;
        return curMs;
      }
      if (prevMs !== null && prevMs - nowMs <= ROLLOVER_FUTURE_TOLERANCE_MS) return prevMs;
      if (nextMs !== null && nextMs - nowMs <= ROLLOVER_FUTURE_TOLERANCE_MS) return nextMs;
      return null;
    }

    if (/\b(?:19|20)\d{2}\b/.test(s)) {
      const parsed = Date.parse(s);
      if (Number.isFinite(parsed)) return parsed;
    }
    return null;
  }

  function formatRelativeAge(tsMs, nowMs = Date.now()) {
    if (!Number.isFinite(tsMs)) return '';
    const diffSec = Math.max(0, Math.floor((nowMs - tsMs) / 1000));
    if (diffSec < 60) return diffSec + 's';
    if (diffSec < 3600) return Math.floor(diffSec / 60) + 'm';
    if (diffSec < 86400) return Math.floor(diffSec / 3600) + 'h';
    return Math.floor(diffSec / 86400) + 'd';
  }

  function resolveItemTimestampMs(item, nowMs = Date.now()) {
    if (!item || typeof item !== 'object') return null;
    for (const cand of [item.ts, item.time, item.timestamp, item.createdAt]) {
      const ms = parseAbsoluteTsMs(cand, nowMs);
      if (ms !== null) return ms;
    }
    if (typeof item.ago === 'string' && /[-/:]/.test(item.ago)) {
      const agoMs = parseAbsoluteTsMs(item.ago, nowMs);
      if (agoMs !== null) return agoMs;
    }
    return null;
  }

  function resolveItemRelativeAge(item, nowMs = Date.now()) {
    if (!item || typeof item !== 'object') return '';
    const tsMs = resolveItemTimestampMs(item, nowMs);
    if (tsMs !== null) return formatRelativeAge(tsMs, nowMs);
    return item.kind === 'token'
      ? (item.age || item.ago || '')
      : (item.ago || item.age || '');
  }
  const escapeRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function matchTokenPath(pathname = location.pathname) {
    let p = String(pathname || '').trim();
    if (!p) return null;
    p = p.replace(/^(?:https?:\/\/[^/?#]+|\/\/[^/?#]+\.[^/?#]+)/i, '').split(/[?#]/)[0];
    p = p.replace(/^\/(?:zh(?:-(?:cn|tw|hk|hans|hant))?|en(?:-(?:us|gb))?|ja|ko|vi|ru|tr|es|fr|de|pt(?:-(?:br|pt))?|id|th)(?=\/)/i, '');
    const m = p.match(/^\/([a-z0-9_-]{2,16})\/(?:token|address|wallet)\//i);
    if (!m) return null;
    const slug = m[1].toLowerCase();
    return /^(follow|monitor|watchlists|trend|discover|trade|login|settings|api|auth)$/.test(slug) ? null : slug;
  }

  const CHAIN_NATIVE_UNITS = {
    sol: 'SOL', solana: 'SOL',
    bsc: 'BNB', bnb: 'BNB',
    eth: 'ETH', ethereum: 'ETH',
    base: 'ETH', arb: 'ETH', arbitrum: 'ETH',
    op: 'ETH', optimism: 'ETH', blast: 'ETH',
    avax: 'AVAX', avalanche: 'AVAX',
    tron: 'TRX', trx: 'TRX', sui: 'SUI', ton: 'TON',
    polygon: 'POL', matic: 'POL', sonic: 'S',
    bera: 'BERA', berachain: 'BERA',
    monad: 'MON',
    hyperevm: 'HYPE', hype: 'HYPE',
    xlayer: 'OKB', okb: 'OKB',
    mantle: 'MNT',
    elysium: 'LAVA'
  };
  const USD_STABLE_UNIT_RE = /^(?:USD|USDT|USDC|BUSD|DAI|FDUSD|PYUSD|USDE|USD1|EURC|EURT)$/i;

  const CHAIN_UNIT_COLORS = Object.freeze({
    base: '#4C8DFF',
    eth: '#8EA2F2', ethereum: '#8EA2F2',
    arb: '#28A0F0', arbitrum: '#28A0F0',
    op: '#FF4D5E', optimism: '#FF4D5E',
    bsc: '#F0B90B', bnb: '#F0B90B',
    sol: '#B07CFF', solana: '#B07CFF',
    robinhood: '#CCFF00',
    abstract: '#2DD881',
    megaeth: '#FF8FA3',
    ink: '#9B6BFF',
    unichain: '#FF4FD8',
    monad: '#9D8CFF',
    avax: '#E84142', avalanche: '#E84142',
    hyperevm: '#97FCE4', hype: '#97FCE4',
    elysium: '#F5A623',
    story: '#E2E8F0',
    plasma: '#4FD1C5',
    xlayer: '#D7DCE5', okb: '#D7DCE5',
    tempo: '#7DD3FC',
    arc: '#60A5FA',
    stable: '#26A17B',
    polygon: '#A47CF5', matic: '#A47CF5',
    linea: '#61DFFF',
    blast: '#FCFC03',
    sonic: '#FE9A4C',
    bera: '#C58B4E', berachain: '#C58B4E',
    tron: '#FF4D4F', trx: '#FF4D4F',
    sui: '#4DA2FF',
    ton: '#0098EA',
    zksync: '#8C8DFC',
    scroll: '#F4C998',
    mantle: '#65B3AE'
  });
  const CHAIN_UNIT_NAMES = Object.freeze({
    base: 'Base', eth: 'Ethereum', ethereum: 'Ethereum', arb: 'Arbitrum', arbitrum: 'Arbitrum',
    op: 'Optimism', optimism: 'Optimism', bsc: 'BNB Chain', bnb: 'BNB Chain', sol: 'Solana', solana: 'Solana',
    robinhood: 'Robinhood', abstract: 'Abstract', megaeth: 'MegaETH', ink: 'Ink', unichain: 'Unichain',
    monad: 'Monad', avax: 'Avalanche', avalanche: 'Avalanche', hyperevm: 'HyperEVM', hype: 'HyperEVM',
    elysium: 'Elysium', story: 'Story', plasma: 'Plasma', xlayer: 'X Layer', okb: 'X Layer', tempo: 'Tempo',
    arc: 'Arc', stable: 'Stable', polygon: 'Polygon', matic: 'Polygon', linea: 'Linea', blast: 'Blast',
    sonic: 'Sonic', bera: 'Berachain', berachain: 'Berachain', tron: 'TRON', trx: 'TRON', sui: 'Sui',
    ton: 'TON', zksync: 'zkSync', scroll: 'Scroll', mantle: 'Mantle'
  });
  const NATIVE_UNIT_SYMBOLS = new Set(['SOL', 'BNB', 'ETH', 'AVAX', 'TRX', 'SUI', 'TON', 'POL', 'MATIC', 'S', 'BERA', 'MON', 'LAVA', 'OKB', 'HYPE', 'MNT']);
  const AMOUNT_UNIT_RE = /^(.*\d[KMBT]?)(\s+)([A-Za-z][A-Za-z0-9]{0,9})$/;

  function resolveUnitChainKey(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (!s) return '';
    if (Object.hasOwn(CHAIN_UNIT_COLORS, s)) return s;
    const mapped = normChainSlug(s);
    return Object.hasOwn(CHAIN_UNIT_COLORS, mapped) ? mapped : '';
  }

  function chainUnitColor(chainKey) {
    const k = resolveUnitChainKey(chainKey);
    return k ? CHAIN_UNIT_COLORS[k] : '';
  }

  function resolveItemUnitChain(item) {
    if (!item || typeof item !== 'object') return '';
    return resolveUnitChainKey(item.chain)
      || resolveUnitChainKey(matchTokenPath(item.href || '') || '')
      || resolveUnitChainKey(matchTokenPath(item.makerHref || '') || '');
  }

  function splitAmountUnit(text) {
    const s = String(text || '');
    if (!s || s.includes('$')) return null;
    const m = s.match(AMOUNT_UNIT_RE);
    if (!m) return null;
    const unit = m[3];
    if (!NATIVE_UNIT_SYMBOLS.has(unit.toUpperCase())) return null;
    return { head: m[1] + m[2], unit };
  }

  function setPlainViaReplace(el, s) {
    const str = String(s ?? '');
    if (typeof el.replaceChildren === 'function') {
      if (str) el.replaceChildren(str);
      else el.replaceChildren();
    } else {
      el.textContent = str;
    }
  }

  function syncChainUnitText(el, text, chainKey) {
    if (!el) return;
    const s = String(text ?? '');
    const key = resolveUnitChainKey(chainKey);
    const parts = key ? splitAmountUnit(s) : null;
    if (!parts) {
      if (el._xxUnitSig !== undefined || el.textContent !== s || el.querySelector?.('.sb-unit')) {
        setPlainViaReplace(el, s);
      }
      delete el._xxUnitSig;
      return;
    }
    const sig = s + '|' + key;
    if (el._xxUnitSig === sig && el.querySelector?.('.sb-unit')) return;
    const unitEl = document.createElement('span');
    unitEl.className = 'sb-unit';
    unitEl.dataset.chain = key;
    unitEl.title = CHAIN_UNIT_NAMES[key] || key.toUpperCase();
    unitEl.style.color = CHAIN_UNIT_COLORS[key];
    setPlainViaReplace(unitEl, parts.unit);
    el.replaceChildren(parts.head, unitEl);
    el._xxUnitSig = sig;
  }

  function clampColWidth(raw) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return 288;
    const n = Number(raw);
    if (!Number.isFinite(n)) return 288;
    return Math.min(620, Math.max(200, Math.round(n)));
  }

  function sanitizeCssColor(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^#[0-9a-f]{3,8}$/i.test(s) || /^rgba?\(\s*[\d.,\s%]+\)$/i.test(s) || /^hsla?\(\s*[\d.,\s%deg]+\)$/i.test(s) || /^[a-z]{3,20}$/i.test(s)) {
      return s;
    }
    return '';
  }

  function extractInlineColor(el) {
    if (!el) return '';
    if (el.style?.color) {
      const c = sanitizeCssColor(el.style.color);
      if (c) return c;
    }
    const rawStyle = el.getAttribute?.('style') || '';
    const m = rawStyle.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
    return m ? sanitizeCssColor(m[1]) : '';
  }

  function normChainSlug(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (!s) return '';
    if (s === 'solana') return 'sol';
    if (s === 'bnb') return 'bsc';
    if (s === 'ethereum') return 'eth';
    if (s === 'arbitrum') return 'arb';
    if (s === 'optimism') return 'op';
    if (s === 'matic') return 'polygon';
    if (s === 'avalanche') return 'avax';
    if (s === 'trx') return 'tron';
    if (s === 'berachain') return 'bera';
    if (s === 'hype') return 'hyperevm';
    if (s === 'okb') return 'xlayer';
    return s;
  }

  const CHAIN_OPTIONS = ['auto', 'all', 'sol', 'bsc', 'base', 'eth', 'arb', 'tron', 'sui', 'ton'];
  const MULTI_CHAIN_FEEDS = new Set(['track', 'recent']);
  const CHAIN_LABELS = {
    sol: 'SOL',
    bsc: 'BSC',
    base: 'BASE',
    eth: 'ETH',
    arb: 'ARB',
    tron: 'TRON',
    sui: 'SUI',
    ton: 'TON'
  };

  function cleanColChainFilter(raw) {
    if (globalThis.xxPrefs?.cleanChainFilter) {
      return globalThis.xxPrefs.cleanChainFilter(raw);
    }
    const s = String(raw || '').trim().toLowerCase();
    if (!s) return 'auto';
    const mapped = normChainSlug(s);
    return CHAIN_OPTIONS.includes(mapped) ? mapped : 'auto';
  }

  function filterItemsByChain(items, chainHint = '') {
    if (!Array.isArray(items) || !items.length) return [];
    const target = normChainSlug(chainHint);
    if (!target || target === 'all') return items;
    return items.filter(it => {
      if (!it) return false;
      let itemChain = normChainSlug(it.chain || matchTokenPath(it.href || '') || matchTokenPath(it.makerHref || '') || '');
      if (!itemChain && it.kind === 'track') {
        const parsed = parseTrackNativeAmount(it);
        if (parsed?.unit) {
          if (parsed.unit === 'SOL') itemChain = 'sol';
          else if (parsed.unit === 'BNB') itemChain = 'bsc';
          else if (parsed.unit === 'TRX') itemChain = 'tron';
          else if (parsed.unit === 'SUI') itemChain = 'sui';
          else if (parsed.unit === 'TON') itemChain = 'ton';
          else if (Object.hasOwn(CHAIN_NATIVE_UNITS, target) && parsed.unit !== CHAIN_NATIVE_UNITS[target]) return false;
        }
      }
      return !itemChain || itemChain === target;
    });
  }

  function resolveTrackActionKey(itemOrRaw) {
    if (itemOrRaw && typeof itemOrRaw === 'object') {
      const textHit = resolveTrackActionKey(itemOrRaw.sideText || itemOrRaw.action || itemOrRaw.side || '');
      if (textHit) return textHit;
      const d = compact(itemOrRaw.dir || '').toLowerCase();
      if (d === 'buy' || d === 'sell' || d === 'transfer_in' || d === 'transfer_out' || d === 'transfer') return d;
      return d ? resolveTrackActionKey(d) : '';
    }
    const s = compact(String(itemOrRaw || ''));
    if (!s || s === '—') return '';
    if (/(?:转入|接收|收款|trans(?:fer)?[\s_-]*in|receive[d]?|deposit)/i.test(s)) return 'transfer_in';
    if (/(?:转出|发送|trans(?:fer)?[\s_-]*out|(?:^|[^a-z0-9])(?:send|sent)(?=$|[^a-z0-9])|withdraw)/i.test(s)) return 'transfer_out';
    if (/(?:转账|(?:^|[^a-z0-9])transfer(?=$|[^a-z0-9]))/i.test(s)) return 'transfer';
    if (/(?:买入|买单|建仓|加仓|(?:^|[^a-z0-9])(?:buy|bought|open(?:[\s_-]*position)?|add(?:[\s_-]*position)?)(?=$|[^a-z0-9]))/i.test(s)) return 'buy';
    if (/(?:卖出|卖单|减仓|清仓|(?:^|[^a-z0-9])(?:sell|sold|reduce(?:[\s_-]*position)?|close(?:[\s_-]*position)?|clear(?:[\s_-]*position)?)(?=$|[^a-z0-9]))/i.test(s)) return 'sell';
    return '';
  }

  function parseTrackSide(itemOrRaw) {
    const k = resolveTrackActionKey(itemOrRaw);
    if (k === 'transfer_in' || k === 'transfer_out' || k === 'transfer') return 'transfer';
    return k;
  }

  function parseTrackNativeAmount(itemOrRaw, expectedUnit = '') {
    const rawStr = (itemOrRaw && typeof itemOrRaw === 'object')
      ? (itemOrRaw.amount ?? '')
      : (itemOrRaw ?? '');
    const s = compact(String(rawStr));
    if (!s || s === '—') return null;
    if (/\$|usd[tc]?|\busd\b|\bdai\b|\bbusd\b|€|£|¥/i.test(s)) return null;
    const m = s.match(/^[~≈]?\s*([0-9][0-9,]*(?:\.\d+)?|\.\d+)\s*([KMB](?=\s+[A-Za-z]))?\s*([A-Za-z][A-Za-z0-9]{1,9}|S)$/i);
    if (!m) return null;
    const unit = m[3].toUpperCase();
    if (USD_STABLE_UNIT_RE.test(unit) || /^[KMB]$/.test(unit)) return null;
    let value = Number(m[1].replace(/,/g, ''));
    if (!Number.isFinite(value) || value < 0) return null;
    const mult = m[2] ? ({ K: 1e3, M: 1e6, B: 1e9 })[m[2].toUpperCase()] || 1 : 1;
    value *= mult;
    if (!Number.isFinite(value)) return null;
    const expRaw = compact(String(expectedUnit || '')).toUpperCase();
    if (expRaw) {
      const mapped = CHAIN_NATIVE_UNITS[expRaw.toLowerCase()] || expRaw;
      if (expRaw === 'BASE') {
        if (unit !== 'BASE' && unit !== 'ETH') return null;
      } else if (unit !== mapped && unit !== expRaw) {
        return null;
      }
    }
    return { value, unit };
  }

  function detectChainNativeUnit(
    pathname = (typeof location !== 'undefined' ? location.pathname : ''),
    search = (typeof location !== 'undefined' ? location.search : ''),
    doc = (typeof document !== 'undefined' ? document : null),
    trackItems = null
  ) {
    const p = String(pathname || '');
    const slug = matchTokenPath(p);
    if (slug && Object.hasOwn(CHAIN_NATIVE_UNITS, slug)) return CHAIN_NATIVE_UNITS[slug];
    for (const seg of p.split('/')) {
      const low = seg.trim().toLowerCase();
      if (low && Object.hasOwn(CHAIN_NATIVE_UNITS, low)) return CHAIN_NATIVE_UNITS[low];
    }
    if (search && typeof URLSearchParams === 'function') {
      try {
        const ch = (new URLSearchParams(search).get('chain') || '').trim().toLowerCase();
        if (ch && Object.hasOwn(CHAIN_NATIVE_UNITS, ch)) return CHAIN_NATIVE_UNITS[ch];
      } catch {}
    }
    if (doc?.querySelectorAll) {
      const iconMap = {
        IconSolBall: 'SOL',
        IconBnbBall: 'BNB',
        IconEthBall: 'ETH',
        IconBaseBall: 'ETH',
        IconSuiBall: 'SUI',
        IconTronBall: 'TRX',
        IconTonBall: 'TON'
      };
      for (const amtEl of doc.querySelectorAll('[data-testid="follow-tracking-row-amount"]') || []) {
        const comp = amtEl.querySelector?.('[data-sentry-component]')?.dataset?.sentryComponent || '';
        if (comp && iconMap[comp]) return iconMap[comp];
        const parsed = parseTrackNativeAmount(leafTxt(amtEl));
        if (parsed?.unit) return parsed.unit;
      }
    }
    if (Array.isArray(trackItems)) {
      for (const it of trackItems) {
        const parsed = parseTrackNativeAmount(it);
        if (parsed?.unit) return parsed.unit;
        const itemSlug = matchTokenPath(it?.href || '');
        if (itemSlug && Object.hasOwn(CHAIN_NATIVE_UNITS, itemSlug)) return CHAIN_NATIVE_UNITS[itemSlug];
      }
    }
    return '';
  }

  const TR_SIDES = ['buy', 'sell', 'transfer_in', 'transfer_out'];

  function filterTrackItems(items, trFilter, expectedUnit = '') {
    if (!Array.isArray(items) || !items.length) return [];
    let sidesSet;
    let allSidesSelected = false;
    if (Array.isArray(trFilter?.sides)) {
      sidesSet = new Set(trFilter.sides.filter(s => TR_SIDES.includes(s)));
      if (sidesSet.size === 0) return [];
      allSidesSelected = sidesSet.size === TR_SIDES.length;
    } else {
      const side = trFilter?.side === 'buy' || trFilter?.side === 'sell'
        ? trFilter.side
        : (trFilter?.side === 'transfer_in' || trFilter?.side === 'transfer_out' || trFilter?.side === 'transfer' ? trFilter.side : 'all');
      if (side === 'all') {
        allSidesSelected = true;
        sidesSet = new Set(TR_SIDES);
      } else if (side === 'transfer') {
        sidesSet = new Set(['transfer_in', 'transfer_out']);
      } else {
        sidesSet = new Set([side]);
      }
    }
    const amtActive = typeof trFilter?.amtOn === 'boolean' ? trFilter.amtOn : true;
    const minRaw = trFilter?.minAmt != null ? String(trFilter.minAmt).trim() : '';
    const minNum = minRaw === '' ? NaN : Number(minRaw);
    const hasMin = amtActive && Number.isFinite(minNum) && minNum > 0;
    if (allSidesSelected && !hasMin) return items;
    return items.filter(it => {
      if (!it) return false;
      if (!allSidesSelected) {
        const actKey = resolveTrackActionKey(it);
        if (actKey === 'transfer') {
          if (!sidesSet.has('transfer_in') && !sidesSet.has('transfer_out')) return false;
        } else if (!actKey || !sidesSet.has(actKey)) {
          return false;
        }
      }
      if (hasMin) {
        const parsed = parseTrackNativeAmount(it, expectedUnit);
        if (!parsed || parsed.value < minNum) return false;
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

  function stripGluedAddr(raw, href = '') {
    let s = compact(raw);
    if (!s) return '';
    // Remove glued EVM truncated or full hex addresses (e.g. "VERD0x8a...dd4d" -> "VERD")
    s = s.replace(/^(.+?)0x[0-9a-f]{2,10}(?:\.{2,3}|…)[0-9a-f]{2,10}.*$/i, '$1').trim();
    s = s.replace(/^(.+?)0x[0-9a-f]{16,}.*$/i, '$1').trim();
    const ca = (href || '').match(/\/token\/(?:[^/?#]+_)?([A-Za-z0-9]{20,64})/i)?.[1] || '';
    if (ca.length >= 16) {
      const head = escapeRe(ca.slice(0, 3));
      const tail = escapeRe(ca.slice(-3));
      const re = new RegExp('^(.+?)' + head + '[A-Za-z0-9]{0,7}(?:\\.{2,3}|…)[A-Za-z0-9]{0,7}' + tail + '.*$', 'i');
      s = s.replace(re, '$1').trim();
    }
    return isTruncatedAddr(s) ? '' : s;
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

  function isNoiseToken(s) {
    return !s || isTruncatedAddr(s) || /^\d+[smhdw]$/i.test(s) || /^Tax$/i.test(s)
      || /^[+-]?[\d.,]+%$/.test(s) || /^[$¥€+-]?[\d.,]+[KMBT万亿]?$/i.test(s);
  }

  function extractTokenSymbol(link, fallbackText = '', href = '') {
    const targetHref = href || link?.getAttribute?.('href') || '';
    const linkTitleRaw = compact(link?.getAttribute?.('title') || '');
    const linkTitleClean = linkTitleRaw ? stripGluedAddr(linkTitleRaw, targetHref) : '';
    for (const part of leafStrings(link)) {
      if (isNoiseToken(part)) continue;
      const cleaned = stripGluedAddr(part, targetHref);
      if (cleaned && !isNoiseToken(cleaned)) {
        if (/(?:\.\.\.|…)$/.test(cleaned) && linkTitleClean && !isNoiseToken(linkTitleClean) && linkTitleClean.length > cleaned.length) {
          return linkTitleClean.slice(0, 128);
        }
        return cleaned.slice(0, 128);
      }
    }
    if (linkTitleClean && !isNoiseToken(linkTitleClean)) return linkTitleClean.slice(0, 128);
    const fb = stripGluedAddr((fallbackText.split(/\sTax\s/)[0] || fallbackText).split(/\s+/)[0] || '', targetHref);
    if (fb && !isNoiseToken(fb)) return fb.slice(0, 128);
    const ca = targetHref.match(/\/token\/(?:[^/?#]+_)?([A-Za-z0-9]{10,64})/i)?.[1];
    return ca ? ca.slice(0, 6) + '…' + ca.slice(-4) : '';
  }

  function isNodeVisible(el) {
    if (!el) return false;
    let cur = el;
    while (cur && cur.nodeType === 1) {
      if (cur.hidden === true || cur.hasAttribute?.('hidden') || cur.getAttribute?.('hidden') != null) return false;
      if (cur.getAttribute?.('aria-hidden') === 'true') return false;
      if (cur.getAttribute?.('data-state') === 'inactive' && cur.getAttribute?.('role') !== 'tab') return false;
      const cl = cur.classList;
      if (cl?.contains?.('hidden') || cl?.contains?.('pi-tabs-tabpane-hidden') || cl?.contains?.('ant-tabs-tabpane-hidden')) return false;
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

  function unwrapImgUrl(raw, baseOrigin = 'https://gmgn.ai') {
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

  function resolveImgInfo(img, baseOrigin = 'https://gmgn.ai') {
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

  function pickAvatarUrl(container, skipChainIcon = true, skipSelector = '') {
    if (!container) return '';
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://gmgn.ai';
    for (const img of container.querySelectorAll?.('img') || []) {
      if (skipSelector && img.closest?.(skipSelector)) continue;
      const info = resolveImgInfo(img, baseOrigin);
      if (!info) continue;
      if (/\/emoji\/|\/static\/lpp\//i.test(info.rawTarget)) continue;
      const w = img.naturalWidth || img.width || parseFloat(img.getAttribute?.('width') || '0');
      if (skipChainIcon && ((w > 0 && w <= 15) || /\/(?:chain|chains|network)s?\b|icon[-_](?:sol|bsc|eth|base|arb|tron|sui|ton|avax)/i.test(info.rawTarget))) continue;
      return info.src;
    }
    return '';
  }

  const LAUNCHPAD_RULES = [
    { slug: 'pump', label: 'Pump.fun', re: /\bpump(?:[._-]?fun|[._-]?amm|swap)?\b|pumpfun|pump\.fun/i },
    { slug: 'bonk', label: 'LetsBonk', re: /\b(?:lets)?bonk(?:[._-]?fun)?\b|letsbonk|bonkfun/i },
    { slug: 'fourmeme', label: 'Four.meme', re: /four[._-]?meme|4meme/i },
    { slug: 'moonshot', label: 'Moonshot', re: /\bmoonshot\b|\bmoonit\b/i },
    { slug: 'launchlab', label: 'LaunchLab', re: /launch[._-]?lab|ray(?:dium)?[._-]?launchlab/i },
    { slug: 'clanker', label: 'Clanker', re: /\bclanker\b/i },
    { slug: 'bags', label: 'Bags', re: /\bbags(?:[._-]?app|\.?fm)?\b/i },
    { slug: 'believe', label: 'Believe', re: /\bbelieve(?:[._-]?app)?\b/i },
    { slug: 'boop', label: 'Boop', re: /\bboop(?:[._-]?fun)?\b/i },
    { slug: 'virtuals', label: 'Virtuals', re: /\bvirtuals?(?:[._-]?protocol)?\b/i },
    { slug: 'zora', label: 'Zora', re: /\bzora\b/i },
    { slug: 'flap', label: 'Flap', re: /\bflap(?:[._-]?sh)?\b/i },
    { slug: 'bankr', label: 'Bankr', re: /\bbankr\b/i },
    { slug: 'heaven', label: 'Heaven', re: /\bheaven\b/i },
    { slug: 'sugar', label: 'Sugar', re: /\bsugar\b/i },
    { slug: 'jup_studio', label: 'Jup Studio', re: /jup(?:iter)?[._-]?studio/i },
    { slug: 'meteora_dbc', label: 'Meteora DBC', re: /meteora[._-]?dbc|\bdbc\b/i },
    { slug: 'sunpump', label: 'SunPump', re: /\bsunpump\b/i }
  ];
  const LAUNCHPAD_LABEL_MAP = new Map(LAUNCHPAD_RULES.map(r => [r.slug, r.label]));
  const CHAIN_ICON_URL_RE = /\/(?:chain|chains|network)s?\b|icon[-_](?:sol|bsc|eth|base|arb|tron|sui|ton|avax|matic|pol)|chain[-_](?:sol|bsc|eth|base|arb|tron|sui|ton|avax)/i;

  function matchLaunchpadSlug(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    for (let i = 0; i < LAUNCHPAD_RULES.length; i++) {
      if (LAUNCHPAD_RULES[i].re.test(s)) return LAUNCHPAD_RULES[i].slug;
    }
    return '';
  }

  function resolveLaunchpadMeta(obj, baseOrigin = 'https://gmgn.ai') {
    if (!obj || typeof obj !== 'object') return { launchpad: '', launchpadIcon: '' };
    const base = obj.base_token && typeof obj.base_token === 'object' ? obj.base_token : null;
    let launchpadIcon = '';
    for (const ic of [
      obj.launchpad_icon, obj.launchpad_logo, obj.lpp_icon, obj.lpp_logo,
      base?.launchpad_icon, base?.launchpad_logo
    ]) {
      if (!ic) continue;
      const u = unwrapImgUrl(ic, baseOrigin);
      if (u?.src) { launchpadIcon = u.src; break; }
    }

    let launchpad = '';
    for (const cand of [
      obj.launchpad, obj.launchpad_platform, obj.launchpad_name,
      base?.launchpad, base?.launchpad_platform, base?.launchpad_name
    ]) {
      if (cand == null) continue;
      const s = String(cand).trim();
      if (!s || /^(?:0|1|true|false|none|null|undefined|unknown|other|native)$/i.test(s)) continue;
      launchpad = matchLaunchpadSlug(s) || s.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_|_$/g, '').slice(0, 24);
      if (launchpad) break;
    }

    if (!launchpad && launchpadIcon) {
      launchpad = matchLaunchpadSlug(launchpadIcon) || 'launchpad';
    }

    if (!launchpad) {
      for (const stCand of [obj.launchpad_status, base?.launchpad_status]) {
        if (typeof stCand !== 'string') continue;
        const hit = matchLaunchpadSlug(stCand);
        if (hit) { launchpad = hit; break; }
      }
    }

    if (!launchpad) {
      for (const protoCand of [
        obj.dex, obj.exchange, obj.protocol, obj.pool_type,
        base?.dex, base?.exchange, base?.protocol, base?.pool_type
      ]) {
        if (protoCand == null) continue;
        const hit = matchLaunchpadSlug(protoCand);
        if (hit) { launchpad = hit; break; }
      }
    }

    return { launchpad, launchpadIcon };
  }

  function pickLaunchpadBadgeFromDom(containers, baseOrigin = 'https://gmgn.ai', mainAvatarUrl = '', skipSelector = '') {
    const list = Array.isArray(containers) ? containers : [containers];
    const seen = new Set();
    for (const container of list) {
      if (!container?.querySelectorAll) continue;
      for (const img of container.querySelectorAll('img') || []) {
        if (seen.has(img)) continue;
        seen.add(img);
        if (skipSelector && img.closest?.(skipSelector)) continue;
        const info = resolveImgInfo(img, baseOrigin);
        if (!info) continue;
        if (mainAvatarUrl && info.src === mainAvatarUrl) continue;
        if (/\/emoji\//i.test(info.rawTarget)) continue;
        const hint = [
          img.getAttribute?.('alt'),
          img.getAttribute?.('title'),
          img.getAttribute?.('data-testid'),
          img.className,
          img.parentElement?.className
        ].filter(Boolean).join(' ');
        if (CHAIN_ICON_URL_RE.test(info.rawTarget) || /\b(?:chain|network)[-_]?(?:icon|badge|logo)?\b/i.test(hint)) continue;
        const urlSlug = matchLaunchpadSlug(info.rawTarget);
        const hintSlug = matchLaunchpadSlug(hint);
        const isLppPath = /\/static\/lpp\/|\/lpp\//i.test(info.rawTarget);
        const isExplicitBadge = /\b(?:launchpad|lpp)\b/i.test(hint);
        const w = img.naturalWidth || img.width || parseFloat(img.getAttribute?.('width') || '0');
        const isCornerImg = (w > 0 && w <= 18) && /(?:bottom|right|corner|badge|lpp|launchpad)/i.test(hint);
        if (isLppPath || urlSlug || isExplicitBadge || isCornerImg) {
          return {
            launchpad: urlSlug || hintSlug || 'launchpad',
            launchpadIcon: info.src
          };
        }
      }
    }
    return { launchpad: '', launchpadIcon: '' };
  }

  const X_MINE_RE = /^(?:我的关注|我的订阅|我的监控|我的推特|我的|关注|Mine|Following|My\s*Follow(?:ing)?)(?:\s*[\(（]?\d+[\)）]?)?$/i;
  const X_MINE_STRICT_RE = /^(?:我的关注|我的订阅|我的监控|我的推特|我的|Mine|My\s*Follow(?:ing)?)(?:\s*[\(（]?\d+[\)）]?)?$/i;
  const X_ALL_STRICT_RE = /^(?:全部动态|全部|All)(?:\s*[\(（]?\d+[\)）]?)?$/i;
  const X_REC_RE = /^(?:推荐|推荐动态|Recommended)(?:\s*[\(（]?\d+[\)）]?)?$/i;
  const X_ALL_RE = /^(?:全部动态|全部|精选|推荐|热门|广场|大V|KOLs?|All|Top(?:\s*Subscriptions?)?|Featured|Recommended|Curated)(?:\s*[\(（]?\d+[\)）]?)?$/i;
  const X_PAGE_NAV_RE = /^(?:追踪|钱包追踪|钱包监控|活动|推特监控|推特刮刀|监控广场|持仓|新币|战壕|Tracking|Wallet\s*Track(?:ing)?|X\s*Tracker|Holding|Trenches)(?:\s*[\(（]?\d+[\)）]?)?$/i;
  const X_EXCLUDE_ANCESTOR_SEL = 'header, nav, footer, [role="dialog"], [aria-modal="true"], [data-sentry-component="WalletTrack"], [data-sentry-component="XItemCard"], [data-sentry-component="XItemCardComponent"], [data-recycler-key], article, [role="article"], a[href*="/token/"], a[href*="x.com/"], a[href*="twitter.com/"]';

  function getXRoot(doc) {
    if (!doc) return null;
    if (doc.matches?.('[data-testid="x-tracker-root"], [data-sentry-component="XTrack"], [data-sentry-component="XSniperView"]')) {
      return doc;
    }
    return doc.querySelector?.('[data-testid="x-tracker-root"], [data-sentry-component="XTrack"], [data-sentry-component="XSniperView"]') || null;
  }

  function activateElementInDoc(el, doc) {
    if (!el) return;
    const target = el.closest?.('[role="tab"], button, a, .pi-tabs-tab, [tabindex]') || el;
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

  function dismissFramePopups(doc) {
    if (!doc?.querySelectorAll) return;
    const popups = doc.querySelectorAll('[role="dialog"], [aria-modal="true"], .ant-modal, .ant-popover, [data-radix-popper-content-wrapper]') || [];
    for (const pop of popups) {
      if (!isNodeVisible(pop)) continue;
      for (const btn of pop.querySelectorAll?.('button, [role="button"]') || []) {
        const label = compact(btn.innerText || btn.textContent);
        if (/^(?:Next|Complete|Done|Got\s*it|Skip|下一步|完成|我知道了|知道了|跳过)$/i.test(label) && isNodeVisible(btn)) {
          activateElementInDoc(btn, doc);
        }
      }
    }
  }

  function isExcludedXNavEl(el) {
    if (!el) return true;
    if (el.closest?.(X_EXCLUDE_ANCESTOR_SEL)) return true;
    const link = el.matches?.('a') ? el : el.closest?.('a');
    if (link) {
      const href = link.getAttribute?.('href') || '';
      if (href && !href.startsWith('#') && !/xTracker/i.test(href)) return true;
    }
    return false;
  }

  function findXTrackerControl(doc) {
    const empty = { pairs: [], mineScope: null, allScope: null, recTab: null };
    if (!doc?.querySelectorAll) return empty;
    const xRoot = getXRoot(doc);
    if (!xRoot && doc.querySelector?.('[data-sentry-component="WalletTrack"], [data-testid="follow-tracking-row-maker"]')) {
      return empty;
    }
    const root = xRoot || doc.querySelector?.('main') || doc.body || doc;

    const headerTab = root.querySelector?.('[data-sentry-component="XSniperHeaderTab"]') || root;
    const tabEls = [...(headerTab.querySelectorAll?.('[role="tab"], button') || [])]
      .filter(el => !isExcludedXNavEl(el) && isNodeVisible(el));
    const pickBySuffix = suffix => {
      const direct = [...(headerTab.querySelectorAll?.(`[role="tab"][id$="${suffix}"], [id$="${suffix}"]`) || [])]
        .find(el => !isExcludedXNavEl(el) && isNodeVisible(el));
      return direct || tabEls.find(el => String(el.id || el.getAttribute?.('id') || '').endsWith(suffix)) || null;
    };
    const idMine = pickBySuffix('-tab-user');
    const idAll = pickBySuffix('-tab-featured');
    const idRec = pickBySuffix('-tab-recommended');
    if (idMine || idAll || idRec) {
      const anchor = idAll || idRec || idMine;
      const bar = anchor.closest?.('[role="tablist"], [data-sentry-component="XSniperHeaderTab"]') || anchor.parentElement;
      return {
        pairs: [{ bar, mineTab: idMine, allTab: idAll, recTab: idRec, priority: 10 }],
        mineScope: null,
        allScope: null,
        recTab: idRec
      };
    }

    const rawMine = [];
    const seenTab = new Set();

    for (const el of root.querySelectorAll?.('[role="tab"], button, a, .pi-tabs-tab-btn, .pi-tabs-tab, span, div') || []) {
      if (isExcludedXNavEl(el) || !isNodeVisible(el)) continue;
      const label = compact(el.innerText || el.textContent);
      if (!label || label.length > 28 || !X_MINE_RE.test(label)) continue;
      const tabEl = el.closest?.('[role="tab"], button, a, .pi-tabs-tab') || el;
      if (isExcludedXNavEl(tabEl) || !isNodeVisible(tabEl)) continue;
      const tabLabel = compact(tabEl.innerText || tabEl.textContent);
      if (!tabLabel || tabLabel.length > 36 || !X_MINE_RE.test(tabLabel)) continue;
      if (!seenTab.has(tabEl)) {
        seenTab.add(tabEl);
        rawMine.push(tabEl);
      }
    }

    const pairs = [];
    const pairedBars = new Set();

    for (const mineTab of rawMine) {
      let anc = mineTab.parentElement;
      for (let depth = 0; depth < 4 && anc && anc !== root && !anc.matches?.('body, html'); depth++) {
        if (pairedBars.has(anc)) break;
        if (anc.matches?.(X_EXCLUDE_ANCESTOR_SEL) || anc.querySelector?.('[data-sentry-component="XItemCard"], [data-sentry-component="XItemCardComponent"], [data-recycler-key], article, [role="article"]')) break;
        if (typeof anc.getBoundingClientRect === 'function') {
          try {
            const r = anc.getBoundingClientRect();
            if (r && r.height > 120) break;
          } catch {}
        }

        const barBtns = [...(anc.querySelectorAll?.('[role="tab"], button, a, .pi-tabs-tab-btn, .pi-tabs-tab, span, div') || [])];
        let hasPageNav = false;
        const allCands = [];
        const recCands = [];
        for (const candidate of barBtns) {
          if (isExcludedXNavEl(candidate) || !isNodeVisible(candidate)) continue;
          const cl = compact(candidate.innerText || candidate.textContent);
          if (!cl || cl.length > 28) continue;
          if (X_PAGE_NAV_RE.test(cl)) { hasPageNav = true; break; }
          if (!X_ALL_RE.test(cl)) continue;
          const tab = candidate.closest?.('[role="tab"], button, a, .pi-tabs-tab') || candidate;
          if (tab === mineTab || tab.contains?.(mineTab) || mineTab.contains?.(tab)) continue;
          const tl = compact(tab.innerText || tab.textContent);
          if (!tl || tl.length > 36 || !X_ALL_RE.test(tl)) continue;
          if (!allCands.includes(tab)) allCands.push(tab);
          if (X_REC_RE.test(tl) && !recCands.includes(tab)) recCands.push(tab);
        }

        if (hasPageNav) break;
        if (allCands.length) {
          const strictAll = allCands.find(t => X_ALL_STRICT_RE.test(compact(t.innerText || t.textContent)));
          const allTab = strictAll || allCands[0];
          const recTab = recCands.find(t => t !== allTab) || null;
          const ml = compact(mineTab.innerText || mineTab.textContent);
          const prio = (mineTab.getAttribute?.('role') === 'tab' ? 4 : 0)
            + (X_MINE_STRICT_RE.test(ml) ? 2 : 0)
            + (strictAll ? 1 : 0);
          pairedBars.add(anc);
          pairs.push({ bar: anc, mineTab, allTab, recTab, priority: prio });
          break;
        }
        anc = anc.parentElement;
      }
    }

    pairs.sort((a, b) => b.priority - a.priority);

    let mineScope = null;
    let allScope = null;
    if (!pairs.length) {
      for (const el of root.querySelectorAll?.('h1, h2, h3, h4, span, div, button') || []) {
        if (isExcludedXNavEl(el) || !isNodeVisible(el)) continue;
        const label = compact(el.innerText || el.textContent);
        if (!label || label.length > 24) continue;
        const isMineHead = X_MINE_STRICT_RE.test(label);
        const isAllHead = X_ALL_RE.test(label);
        if (!isMineHead && !isAllHead) continue;
        let col = el.parentElement;
        while (col && col !== root && !col.matches?.('body, html')) {
          const ct = compact(col.innerText || col.textContent);
          const hasFeed = Boolean(col.querySelector?.('[data-sentry-component="XItemCard"], [data-sentry-component="XItemCardComponent"], [data-recycler-key], article, [role="article"]')) || /暂无|No\s*data|Empty/i.test(ct);
          const mixed = isMineHead ? X_ALL_RE.test(ct.slice(0, 80)) : X_MINE_STRICT_RE.test(ct.slice(0, 80));
          if (hasFeed && !mixed && col !== root) {
            if (isMineHead && !mineScope) mineScope = col;
            if (isAllHead && !allScope) allScope = col;
            break;
          }
          col = col.parentElement;
        }
      }

      if (!mineScope) {
        const strictBtn = rawMine.find(t => {
          if (!X_MINE_STRICT_RE.test(compact(t.innerText || t.textContent))) return false;
          const pText = compact(t.parentElement?.innerText || t.parentElement?.textContent || '');
          return !X_PAGE_NAV_RE.test(pText) && pText.length < 160;
        });
        if (strictBtn) pairs.push({ bar: strictBtn.parentElement, mineTab: strictBtn, allTab: null, recTab: null, priority: 1 });
      }
    }

    return { pairs, mineScope, allScope, recTab: pairs[0]?.recTab || null };
  }

  function isXTabActive(targetTab, otherTab, win = null) {
    if (!targetTab) return null;
    const others = (Array.isArray(otherTab) ? otherTab : [otherTab]).filter(t => t && t !== targetTab);
    const inspectNodes = el => [
      el,
      el?.closest?.('[role="tab"], .pi-tabs-tab, button'),
      el?.querySelector?.('[role="tab"], button')
    ].filter(Boolean);

    const hasExplicitActive = el => {
      for (const n of inspectNodes(el)) {
        if (n.getAttribute?.('aria-selected') === 'true') return true;
        if (n.getAttribute?.('aria-pressed') === 'true') return true;
        const ac = n.getAttribute?.('aria-current');
        if (ac === 'true' || ac === 'page') return true;
        if (n.getAttribute?.('data-state') === 'active') return true;
        const cl = n.classList;
        if (cl?.contains?.('pi-tabs-tab-active') || cl?.contains?.('active') || cl?.contains?.('is-active') || cl?.contains?.('selected')) return true;
      }
      return false;
    };

    const hasExplicitInactive = el => {
      for (const n of inspectNodes(el)) {
        if (n.getAttribute?.('aria-selected') === 'false') return true;
        if (n.getAttribute?.('aria-pressed') === 'false') return true;
        if (n.getAttribute?.('data-state') === 'inactive') return true;
      }
      return false;
    };

    const tAct = hasExplicitActive(targetTab);
    const oAct = others.some(hasExplicitActive);
    if (tAct && !oAct) return true;
    if (!tAct && oAct) return false;
    if (hasExplicitInactive(targetTab)) return false;

    const twActive = n => /(?:^|\s)(?:text-text-100|text-white|bg-card-\d+|bg-bg-200|bg-hover-100|font-semibold|font-bold)(?=\s|$)/.test(String(n?.className || ''));
    const tTw = inspectNodes(targetTab).some(twActive);
    const oTw = others.some(t => inspectNodes(t).some(twActive));
    if (tTw && !oTw) return true;
    if (!tTw && oTw) return false;

    const refOther = others.find(hasExplicitActive) || others[0] || null;
    const w = win || targetTab.ownerDocument?.defaultView || (typeof window !== 'undefined' ? window : null);
    if (refOther && typeof w?.getComputedStyle === 'function') {
      try {
        const parseRgba = s => {
          const m = String(s || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
          return m ? { luma: (+m[1] + +m[2] + +m[3]) / 3, a: m[4] === undefined ? 1 : +m[4] } : null;
        };
        const tcs = w.getComputedStyle(targetTab);
        const ocs = w.getComputedStyle(refOther);
        const tBg = parseRgba(tcs?.backgroundColor);
        const oBg = parseRgba(ocs?.backgroundColor);
        if (tBg && oBg) {
          if (tBg.a > 0.05 && oBg.a <= 0.02) return true;
          if (oBg.a > 0.05 && tBg.a <= 0.02) return false;
        }
        const tFg = parseRgba(tcs?.color);
        const oFg = parseRgba(ocs?.color);
        if (tFg && oFg) {
          if (tFg.luma > oFg.luma + 25) return true;
          if (oFg.luma > tFg.luma + 25) return false;
        }
      } catch {}
    }

    return null;
  }

  function extractWalletAddrCandidate(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const rm = globalThis.xxWalletRemarks;
    if (rm?.extractAddr) {
      const hit = rm.extractAddr(s);
      if (hit) return hit;
    }
    const mPath = s.match(/\/(?:address|wallet)\/([^/?#]+)/i);
    if (mPath?.[1]) return mPath[1];
    const mEvm = s.match(/\b(0x[0-9a-f]{40})\b/i);
    if (mEvm?.[1]) return mEvm[1];
    const mSol = s.match(/\b([1-9A-HJ-NP-Za-km-z]{32,44})\b/);
    if (mSol?.[1]) return mSol[1];
    return '';
  }

  function lookupWalletRemarkEntry(candidates) {
    const rm = globalThis.xxWalletRemarks;
    if (!rm) return null;
    const list = Array.isArray(candidates) ? candidates : [candidates];
    for (const cand of list) {
      const raw = String(cand || '').trim();
      if (!raw) continue;
      const hit = rm.getEntry?.(raw);
      if (hit?.mark) return { mark: hit.mark, color: sanitizeCssColor(hit.color || '') };
      const mark = rm.get?.(raw);
      if (mark) return { mark, color: '' };
      const extracted = extractWalletAddrCandidate(raw);
      if (extracted && extracted !== raw) {
        const hit2 = rm.getEntry?.(extracted);
        if (hit2?.mark) return { mark: hit2.mark, color: sanitizeCssColor(hit2.color || '') };
        const mark2 = rm.get?.(extracted);
        if (mark2) return { mark: mark2, color: '' };
      }
    }
    return null;
  }

  function applyWalletRemarksToItems(items) {
    if (!Array.isArray(items) || !items.length || !globalThis.xxWalletRemarks) return false;
    let changed = false;
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      if (item.kind === 'track') {
        if (item.rawMaker == null && item.maker) item.rawMaker = item.maker;
        const entry = lookupWalletRemarkEntry([item.walletAddress, item.makerHref, item.maker]);
        if (entry?.mark) {
          if (entry.mark !== item.maker) {
            item.maker = entry.mark;
            changed = true;
          }
        } else if (item.rawMaker && item.rawMaker !== item.maker) {
          item.maker = item.rawMaker;
          changed = true;
        }
      } else if (Array.isArray(item.wallets) && item.wallets.length) {
        for (const w of item.wallets) {
          if (!w || typeof w !== 'object') continue;
          if (w.rawRemark == null && w.remark) w.rawRemark = w.remark;
          if (w.rawColor == null) w.rawColor = w.color || '';
          const entry = lookupWalletRemarkEntry([w.href, w.addr, w.remark]);
          if (entry) {
            if (entry.mark && entry.mark !== w.remark) {
              w.remark = entry.mark;
              changed = true;
            }
            if (entry.color !== undefined) {
              const nextColor = entry.color ? sanitizeCssColor(entry.color) : (w.rawColor || '');
              if (nextColor !== (w.color || '')) {
                w.color = nextColor;
                changed = true;
              }
            }
          } else {
            if (w.rawRemark && w.rawRemark !== w.remark) {
              w.remark = w.rawRemark;
              changed = true;
            }
            const revertColor = w.rawColor || '';
            if (revertColor !== (w.color || '')) {
              w.color = revertColor;
              changed = true;
            }
          }
        }
      }
    }
    return changed;
  }

  function parseMonitorWallets(card) {
    if (!card) return [];
    const walletsBox = card.querySelector?.('[data-sentry-component="MonitorTokenWallets"]') || null;
    let rows = [];
    if (walletsBox) {
      rows = [...(walletsBox.querySelectorAll?.('table.MonitorTokenWallets_table__qd6Hk > tbody > tr') || [])];
      if (!rows.length) rows = [...(walletsBox.querySelectorAll?.('tbody tr') || [])];
      if (!rows.length) rows = [...(walletsBox.querySelectorAll?.('tr') || [])];
    }
    if (!rows.length) {
      rows = [...(card.querySelectorAll?.('[data-sentry-component="MonitorTokenWallets"] tbody tr') || [])];
    }
    const out = [];
    for (const tr of rows) {
      const tds = [...(tr.querySelectorAll?.(':scope > td') || [])];
      const cells = tds.length ? tds : [...(tr.querySelectorAll?.('td') || [])];
      if (!cells.length) continue;
      const td1 = cells[0] || null;
      const td2 = cells[1] || null;
      const td3 = cells[2] || null;
      const td4 = cells[3] || null;
      const td5 = cells[4] || null;

      const avBox = td1?.querySelector?.('[data-sentry-component="UserAvatar"]') || null;
      const avatar = pickAvatarUrl(avBox, true) || pickAvatarUrl(td1, true);
      const walletLink = td1?.querySelector?.('a[href*="/address/"], a[href*="/wallet/"]')
        || tr.querySelector?.('a[href*="/address/"], a[href*="/wallet/"]')
        || null;
      const wHref = walletLink?.getAttribute?.('href') || '';
      const pSpan = td1?.querySelector?.('p span') || null;
      const pEl = td1?.querySelector?.('p') || null;
      const nonAvSpan = [...(td1?.querySelectorAll?.('span') || [])]
        .find(sp => !sp.closest?.('[data-sentry-component="UserAvatar"]')) || null;
      const remarkNode = pSpan || pEl || nonAvSpan || walletLink;
      const domRemark = leafTxt(remarkNode) || leafTxt(td1);
      const dataAttrEl = td1?.querySelector?.('[data-address], [data-wallet], [data-clipboard-text]') || null;
      const candidates = [
        wHref,
        tr.getAttribute?.('data-address'),
        tr.getAttribute?.('data-wallet'),
        tr.getAttribute?.('data-row-key'),
        td1?.getAttribute?.('data-address'),
        td1?.getAttribute?.('data-wallet'),
        dataAttrEl?.getAttribute?.('data-address'),
        dataAttrEl?.getAttribute?.('data-wallet'),
        dataAttrEl?.getAttribute?.('data-clipboard-text'),
        walletLink?.getAttribute?.('title'),
        remarkNode?.getAttribute?.('title'),
        pEl?.getAttribute?.('title'),
        td1?.getAttribute?.('title'),
        domRemark
      ];
      const rawRemark = domRemark;
      const rawColor = extractInlineColor(remarkNode) || extractInlineColor(pEl);
      const entry = lookupWalletRemarkEntry(candidates);
      const remark = entry?.mark || rawRemark;
      const color = (entry?.color ? sanitizeCssColor(entry.color) : '') || rawColor;

      const balance = leafTxt(td2);
      const bsEl = td3?.querySelector?.('[data-sentry-component="ColumnBuySell"]') || td3;
      const buySell = leafTxt(bsEl);
      const inflowEl = td4?.querySelector?.('[data-sentry-component="MonitorInflowText"]') || td4;
      let inflow = leafTxt(inflowEl);
      const wInflowComp = inflowEl?.querySelector?.('[data-sentry-component]')?.dataset?.sentryComponent || '';
      const wInflowUnit = ({ IconBnbBall: 'BNB', IconSolBall: 'SOL', IconEthBall: 'ETH', IconBaseBall: 'ETH', IconSuiBall: 'SUI', IconTronBall: 'TRX', IconTonBall: 'TON' })[wInflowComp] || '';
      if (wInflowUnit && inflow && !/[a-z]{2,}|\$/i.test(inflow)) inflow += ' ' + wInflowUnit;
      const wInflowChain = wInflowComp === 'IconBaseBall' ? 'base' : (wInflowComp === 'IconEthBall' ? 'eth' : '');
      const inflowDown = Boolean(inflow && inflow.includes('-'));

      const td5Parts = leafStrings(td5);
      let wTime = '';
      let wAction = '';
      for (const partStr of td5Parts) {
        if (!wTime && /^(?:\d+\s*[smhdw](?:前|\s*ago)?|刚刚|now)$/i.test(partStr)) {
          wTime = partStr;
        } else if (partStr) {
          wAction = wAction ? (wAction + ' ' + partStr) : partStr;
        }
      }
      if (!wTime && wAction) {
        const m = wAction.match(/^(\d+\s*[smhdw](?:前|\s*ago)?|刚刚|now)\s+(.+)$/i)
          || wAction.match(/^(.+?)\s+(\d+\s*[smhdw](?:前|\s*ago)?|刚刚|now)$/i);
        if (m) {
          if (/^\d|刚刚|now/i.test(m[1])) { wTime = m[1]; wAction = m[2]; }
          else { wAction = m[1]; wTime = m[2]; }
        }
      }
      const side = parseTrackSide(wAction);
      if (!remark && !balance && !buySell && !inflow && !wAction) continue;
      const walletObj = {
        remark,
        rawRemark,
        color,
        rawColor,
        avatar,
        balance,
        buySell,
        inflow,
        inflowDown,
        time: wTime,
        action: wAction,
        side,
        href: wHref
      };
      if (wInflowChain) walletObj.chain = wInflowChain;
      if (!wHref) {
        for (const cand of candidates) {
          const rawAddr = extractWalletAddrCandidate(cand);
          if (rawAddr) { walletObj.addr = rawAddr; break; }
        }
      }
      out.push(walletObj);
      if (out.length >= 12) break;
    }
    return out;
  }

  function extractMonitorHeaderText(card, walletsBox) {
    if (!walletsBox || !card?.childNodes?.length) return txt(card);
    const pieces = [];
    const walk = n => {
      if (!n || n === walletsBox) return;
      if (n.nodeType === 3) {
        const s = compact(n.nodeValue);
        if (s) pieces.push(s);
        return;
      }
      if (n.childNodes && n.childNodes.length) {
        for (const c of n.childNodes) walk(c);
      } else if (typeof n.innerText === 'string' || typeof n.textContent === 'string') {
        const s = compact(n.innerText || n.textContent);
        if (s) pieces.push(s);
      }
    };
    walk(card);
    return compact(pieces.join(' ')) || txt(card);
  }

  const SORT_PERIODS = ['5m', '1h', '24h'];
  const TOKEN_FEEDS = new Set(['monitor', 'fav', 'trending', 'recent']);
  const TOK_METRICS_KEY = 'xxsb_tok_metrics_v1';
  const STORAGE_MEMO_TTL_MS = 1500;
  let cachedSessionMetricsRaw = '';
  let cachedSessionMetricsObj = {};
  let cachedAtomRaw = '';
  let cachedAtomMaps = { byKey: new Map(), byAddr: new Map() };
  let cachedRecentRaw = '';
  let cachedRecentArr = [];
  let warmCacheMemoAt = 0;
  let warmCacheMemoEntries = null;

  const SUBSCRIPT_DIGITS = '₀₁₂₃₄₅₆₇₈₉';

  function toSubscriptCount(n) {
    return String(n).split('').map(ch => SUBSCRIPT_DIGITS[Number(ch)] || ch).join('');
  }

  function parseCompactPriceStr(raw) {
    const s = String(raw || '').trim().replace(/^\$/, '').replace(/,/g, '');
    if (!s) return NaN;
    const subMatch = s.match(/^0\.0([₀₁₂₃₄₅₆₇₈₉]+)(\d+)$/);
    if (subMatch) {
      const zeroCountStr = subMatch[1].split('').map(ch => {
        const idx = SUBSCRIPT_DIGITS.indexOf(ch);
        return idx >= 0 ? String(idx) : '';
      }).join('');
      const zeros = parseInt(zeroCountStr, 10);
      if (Number.isFinite(zeros) && zeros >= 0 && zeros <= 24) {
        const num = Number('0.' + '0'.repeat(zeros) + subMatch[2]);
        return (Number.isFinite(num) && num > 0) ? num : NaN;
      }
    }
    const multMatch = s.match(/^([\d.]+)\s*([KMBT])$/i);
    if (multMatch) {
      const base = Number(multMatch[1]);
      const mult = ({ K: 1e3, M: 1e6, B: 1e9, T: 1e12 })[multMatch[2].toUpperCase()] || 1;
      const num = base * mult;
      return (Number.isFinite(num) && num > 0) ? num : NaN;
    }
    const num = Number(s);
    return (Number.isFinite(num) && num > 0) ? num : NaN;
  }

  function formatCompactPriceUsd(val) {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return '';
      if (/^\$?0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+$/.test(trimmed)) {
        return trimmed.startsWith('$') ? trimmed : ('$' + trimmed);
      }
      const parsed = parseCompactPriceStr(trimmed);
      if (!Number.isFinite(parsed) || parsed <= 0) return '';
      val = parsed;
    }
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return '';
    const trim = s => s.replace(/(\.\d*[1-9])0+$/, '$1').replace(/\.0+$/, '');
    if (n >= 1e9) return '$' + trim((n / 1e9).toFixed(2)) + 'B';
    if (n >= 1e6) return '$' + trim((n / 1e6).toFixed(2)) + 'M';
    if (n >= 1e3) return '$' + trim((n / 1e3).toFixed(2)) + 'K';
    if (n >= 1) return '$' + trim(n.toFixed(2));
    if (n >= 0.01) return '$' + trim(n.toFixed(4));
    let exp = Math.floor(Math.log10(n));
    let zeros = -exp - 1;
    let mantissa = n * Math.pow(10, -exp);
    let sig = Math.round(mantissa * 100);
    if (sig >= 1000) {
      exp += 1;
      zeros = -exp - 1;
      mantissa = n * Math.pow(10, -exp);
      sig = Math.round(mantissa * 100);
    }
    if (zeros >= 3) {
      const sigStr = String(sig).replace(/0+$/, '') || String(sig);
      return '$0.0' + toSubscriptCount(zeros) + sigStr;
    }
    return '$' + trim(n.toPrecision(3));
  }

  function extractPriceFromObj(obj) {
    if (!obj || typeof obj !== 'object') return { price: '', priceNum: 0 };
    const base = obj.base_token && typeof obj.base_token === 'object' ? obj.base_token : null;
    const pObj = (obj.price && typeof obj.price === 'object' && !Array.isArray(obj.price)) ? obj.price : null;
    for (const cand of [
      obj.price_usd, pObj?.price, pObj?.usd_price, obj.price, obj.usd_price, obj.current_price_usd, obj.uprice,
      base?.price_usd, base?.price, base?.usd_price, base?.current_price_usd
    ]) {
      if (cand === null || cand === undefined || cand === '' || typeof cand === 'boolean') continue;
      const num = typeof cand === 'string' ? parseCompactPriceStr(cand) : parseFiniteNum(cand);
      if (Number.isFinite(num) && num > 0) {
        return { price: formatCompactPriceUsd(num), priceNum: num };
      }
    }
    return { price: '', priceNum: 0 };
  }

  function extractDomTokenPrice(row, fallbackPrice = '', fallbackPriceNum = 0) {
    if (fallbackPrice && Number.isFinite(fallbackPriceNum) && fallbackPriceNum > 0) {
      return { price: fallbackPrice, priceNum: fallbackPriceNum };
    }
    if (!row) return { price: '', priceNum: 0 };

    // Handle GMGN's $0.0<sub>4</sub>114 DOM rendering before reading flattened textContent.
    if (row.querySelectorAll) {
      for (const sub of row.querySelectorAll('sub') || []) {
        const zeroTxt = compact(sub.textContent || '');
        if (!/^\d{1,2}$/.test(zeroTxt)) continue;
        const parent = sub.parentElement;
        if (!parent) continue;
        let out = '';
        for (const child of parent.childNodes || []) {
          if (child === sub) out += toSubscriptCount(Number(zeroTxt));
          else out += String(child.textContent || '');
        }
        const m = out.match(/\$0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+/);
        if (m) {
          const num = parseCompactPriceStr(m[0]);
          if (Number.isFinite(num) && num > 0) {
            return { price: formatCompactPriceUsd(num), priceNum: num };
          }
        }
      }
      for (const el of row.querySelectorAll('[data-testid*="price" i], [data-column*="price" i], [data-col-key*="price" i]') || []) {
        const attr = [el.getAttribute?.('data-testid'), el.getAttribute?.('data-column'), el.getAttribute?.('data-col-key')].filter(Boolean).join(' ');
        if (/(?:change|pct|percent|5m|1h|6h|24h|mc|cap|vol|liq)/i.test(attr)) continue;
        const t = compact(el.textContent || '');
        const m = t.match(/\$0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+|\$[\d.,]+(?:\s*[KMBT])?/i);
        if (m) {
          const num = parseCompactPriceStr(m[0]);
          if (Number.isFinite(num) && num > 0) {
            return { price: formatCompactPriceUsd(num), priceNum: num };
          }
        }
      }
    }

    const line = txt(row);
    const subMatch = line.match(/\$0\.0[₀₁₂₃₄₅₆₇₈₉]+\d+/);
    if (subMatch) {
      const num = parseCompactPriceStr(subMatch[0]);
      if (Number.isFinite(num) && num > 0) {
        return { price: formatCompactPriceUsd(num), priceNum: num };
      }
    }
    const labelMatch = line.match(/(?:\bPrice|价格)\s*[:：]?\s*(\$[\d.,]+(?:\s*[KMBT])?)/i);
    if (labelMatch?.[1]) {
      const num = parseCompactPriceStr(labelMatch[1]);
      if (Number.isFinite(num) && num > 0) {
        return { price: formatCompactPriceUsd(num), priceNum: num };
      }
    }
    return { price: '', priceNum: 0 };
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
    return '$' + n.toPrecision(3);
  }

  function parseFiniteNum(v) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return NaN;
    const n = Number(String(v).replace(/,/g, '').replace(/^−/, '-').trim());
    return Number.isFinite(n) ? n : NaN;
  }

  function parsePctCandidate(cand) {
    if (cand === null || cand === undefined || cand === '' || typeof cand === 'boolean') return NaN;
    if (typeof cand === 'number') return Number.isFinite(cand) ? cand : NaN;
    if (typeof cand === 'string') {
      const s = cand.replace(/,/g, '').replace(/^−/, '-').trim();
      if (!s) return NaN;
      const raw = s.endsWith('%') ? s.slice(0, -1).trim() : s;
      const n = Number(raw);
      return Number.isFinite(n) ? n : NaN;
    }
    if (typeof cand === 'object') {
      if ('pct' in cand) return parsePctCandidate(cand.pct);
      if ('value' in cand) return parsePctCandidate(cand.value);
    }
    return NaN;
  }

  function formatSignedPct(pctNum) {
    if (!Number.isFinite(pctNum)) return '';
    if (Math.abs(pctNum) < 0.005) return '0%';
    const abs = Math.abs(pctNum);
    const digits = abs >= 100 ? 1 : 2;
    const formatted = abs.toFixed(digits).replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
    return (pctNum >= 0 ? '+' : '-') + formatted + '%';
  }

  function parseTokenHrefInfo(href, chainHint = '') {
    const m = String(href || '').match(/\/([a-z0-9_-]{2,16})\/token\/(?:[^/?#]+_)?([A-Za-z0-9]+)/i);
    if (m && !/^(?:follow|monitor|watchlists|login|settings|trend|discover|trade|api|auth)$/i.test(m[1])) {
      const chain = normChainSlug(m[1]) || m[1].toLowerCase();
      const addr = m[2];
      const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
      return { chain, addr, normAddr, key: chain + ':' + normAddr };
    }
    const ch = normChainSlug(chainHint) || String(chainHint || '').toLowerCase();
    return { chain: ch, addr: '', normAddr: '', key: '' };
  }

  function extractMultiWindowFromMeta(meta) {
    const pcts = {};
    const pctNums = {};
    if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
      return { pcts, pctNums, mc: '', price: '', priceNum: 0, launchpad: '', launchpadIcon: '' };
    }

    const putPct = (period, numVal, rawStr = '') => {
      if (!Number.isFinite(numVal)) return;
      const rounded = Math.round(numVal * 10000) / 10000;
      pctNums[period] = rounded;
      pcts[period] = (typeof rawStr === 'string' && rawStr.trim().endsWith('%') && /^[+-]/.test(rawStr.trim()))
        ? rawStr.trim()
        : formatSignedPct(rounded);
    };

    const { price: priceStr, priceNum } = extractPriceFromObj(meta);
    const price = priceNum > 0 ? priceNum : NaN;
    const pObj = (meta.price && typeof meta.price === 'object' && !Array.isArray(meta.price)) ? meta.price : null;
    const mNested = meta.metrics && typeof meta.metrics === 'object' ? meta.metrics : null;
    const pctFromPast = pastRaw => {
      const past = parseFiniteNum(pastRaw);
      return (Number.isFinite(price) && Number.isFinite(past) && price > 0 && past > 0)
        ? ((price - past) / past) * 100
        : NaN;
    };

    const resolveWindow = (pastField, cands, allowAmbiguousField = null) => {
      const fromPrice = pctFromPast(meta[pastField] ?? pObj?.[pastField]);
      if (Number.isFinite(fromPrice)) return { num: fromPrice, str: '' };
      for (const cand of cands) {
        if (cand === null || cand === undefined || cand === '' || typeof cand === 'boolean') continue;
        if (allowAmbiguousField !== null && cand === allowAmbiguousField && !(typeof cand === 'string' && cand.trim().endsWith('%'))) continue;
        const n = parsePctCandidate(cand);
        if (Number.isFinite(n)) return { num: n, str: typeof cand === 'string' ? cand : '' };
      }
      return null;
    };

    const w5 = resolveWindow('price_5m', [
      meta['5m'], mNested?.['5m'], pObj?.['5m'], meta.price_change_percent5m, pObj?.price_change_percent5m, meta.price_change_5m_percent,
      meta.change_5m, meta.pct_5m, meta.price_5m_change
    ]);
    if (w5) putPct('5m', w5.num, w5.str);

    const w1 = resolveWindow('price_1h', [
      meta['1h'], mNested?.['1h'], pObj?.['1h'], meta.price_change_percent1h, pObj?.price_change_percent1h, meta.price_change_1h_percent,
      meta.change_1h, meta.pct_1h, meta.price_1h_change
    ]);
    if (w1) putPct('1h', w1.num, w1.str);

    const w24 = resolveWindow('price_24h', [
      meta['24h'], mNested?.['24h'], pObj?.['24h'], meta.price_change_percent24h, pObj?.price_change_percent24h, meta.price_change_24h_percent,
      meta.price_change_percent, pObj?.price_change_percent, meta.change_24h, meta.pct_24h, meta.price_24h_change, meta.price_change_24h
    ], meta.price_change_24h);
    if (w24) putPct('24h', w24.num, w24.str);

    let mc = '';
    for (const mcCand of [meta.mcp, meta.market_cap, meta.usd_market_cap, meta.mkt_cap]) {
      if (mcCand != null && mcCand !== '') {
        const formatted = formatCompactUsd(mcCand);
        if (formatted) { mc = formatted; break; }
      }
    }
    const lpMeta = resolveLaunchpadMeta(meta);
    return {
      pcts,
      pctNums,
      mc,
      price: priceStr,
      priceNum: priceNum > 0 ? priceNum : 0,
      launchpad: lpMeta.launchpad,
      launchpadIcon: lpMeta.launchpadIcon
    };
  }

  function readSessionMetricsMap(doc) {
    try {
      const ss = (typeof sessionStorage !== 'undefined' ? sessionStorage : null) || doc?.defaultView?.sessionStorage || null;
      const raw = ss?.getItem?.(TOK_METRICS_KEY) || '';
      if (raw === cachedSessionMetricsRaw) return cachedSessionMetricsObj;
      cachedSessionMetricsRaw = raw;
      const parsed = raw ? JSON.parse(raw) : null;
      cachedSessionMetricsObj = (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch {
      cachedSessionMetricsObj = {};
    }
    return cachedSessionMetricsObj;
  }

  function readSearchAtomMaps(doc) {
    let ls = null;
    try {
      ls = doc?.defaultView?.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null);
    } catch { ls = null; }
    if (!ls || typeof ls.getItem !== 'function') return { byKey: new Map(), byAddr: new Map() };
    try {
      const raw = ls.getItem('search_cache_atom') || '';
      if (raw === cachedAtomRaw) return cachedAtomMaps;
      cachedAtomRaw = raw;
      const byKey = new Map();
      const byAddr = new Map();
      if (raw) {
        const parsed = JSON.parse(raw);
        const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.value) ? parsed.value : []);
        for (const entry of arr) {
          const tok = entry?.token || entry;
          const addr = String(tok?.address || '').trim();
          if (!addr) continue;
          const ch = String(tok?.chain || '').toLowerCase();
          const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
          if (ch && !byKey.has(ch + ':' + normAddr)) byKey.set(ch + ':' + normAddr, tok);
          if (!byAddr.has(normAddr)) byAddr.set(normAddr, tok);
        }
      }
      cachedAtomMaps = { byKey, byAddr };
    } catch {
      cachedAtomMaps = { byKey: new Map(), byAddr: new Map() };
    }
    return cachedAtomMaps;
  }

  function classifyPctHeaderLabel(labelRaw, attrRaw = '') {
    const attr = String(attrRaw || '').toLowerCase();
    const label = compact(labelRaw).replace(/[↑↓▲▼▾▴]/g, '').trim();
    if (/(?:^|[_.\-\s])(5m|5min)(?:$|[_.\-\s])/i.test(attr) || /^(?:5m|5分钟|5\s*min)(?:\s*(?:%|涨跌|涨跌幅|change))?$/i.test(label)) return '5m';
    if (/(?:^|[_.\-\s])(1h|60m|1hr)(?:$|[_.\-\s])/i.test(attr) || /^(?:1h|1小时|1\s*hr?)(?:\s*(?:%|涨跌|涨跌幅|change))?$/i.test(label)) return '1h';
    if (/(?:^|[_.\-\s])(24h|1d)(?:$|[_.\-\s])/i.test(attr) || /^(?:24h|24小时|1d)(?:\s*(?:%|涨跌|涨跌幅|change))?$/i.test(label)) return '24h';
    return '';
  }

  function buildTablePctColumns(doc, container = null) {
    const colMap = {};
    const scopes = [container, container?.parentElement, doc].filter(Boolean);
    for (const scope of scopes) {
      if (!scope?.querySelectorAll) continue;
      const headerRows = [
        ...(scope.querySelectorAll('thead tr') || []),
        ...[...(scope.querySelectorAll('[role="row"]') || [])].filter(r => r.querySelector?.('[role="columnheader"]')),
        ...(scope.querySelectorAll('.g-table-thead, [data-testid*="table-header"], [class*="TableHeader"]') || [])
      ];
      for (const hRow of headerRows) {
        const cells = [...(hRow.querySelectorAll?.(':scope > th, :scope > td, :scope > [role="columnheader"]') || [])];
        const list = cells.length ? cells : [...(hRow.children || [])];
        if (list.length < 3) continue;
        const found = {};
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          const attr = [c.getAttribute?.('data-column'), c.getAttribute?.('data-col-key'), c.getAttribute?.('data-testid')].filter(Boolean).join(' ');
          const period = classifyPctHeaderLabel(txt(c), attr);
          if (period && !(period in found)) found[period] = i;
        }
        if (Object.keys(found).length > 0) {
          Object.assign(colMap, found);
          return colMap;
        }
      }
    }
    return colMap;
  }

  function extractCellPctValue(cell) {
    if (!cell) return null;
    const raw = txt(cell);
    if (!raw || /^Tax\b/i.test(raw)) return null;
    const cleaned = raw.replace(/\bTax\s*[\d.,]+%/gi, '');
    const m = cleaned.match(/([+-−]?(?:\d[\d,]*\.?\d*|\.\d+))\s*%/);
    if (!m) return null;
    let num = parseFiniteNum(m[1]);
    if (!Number.isFinite(num)) return null;
    const hasExplicitSign = /^[+-−]/.test(m[1]);
    if (!hasExplicitSign && num > 0) {
      const cls = String(cell.className || '') + ' ' + String(cell.querySelector?.('[class]')?.className || '');
      if (/\b(?:down|decrease|red|error|fall|neg)\b/i.test(cls)) num = -num;
    }
    return { num, text: hasExplicitSign ? (m[1].replace(/^−/, '-') + '%') : formatSignedPct(num) };
  }

  function extractRowTablePcts(row, colMap = {}) {
    const pcts = {};
    const pctNums = {};
    if (!row?.querySelectorAll) return { pcts, pctNums };

    for (const el of row.querySelectorAll('[data-column], [data-col-key], [data-testid]') || []) {
      const attr = [el.getAttribute?.('data-column'), el.getAttribute?.('data-col-key'), el.getAttribute?.('data-testid')].filter(Boolean).join(' ');
      const period = classifyPctHeaderLabel('', attr);
      if (!period || (period in pcts)) continue;
      const parsed = extractCellPctValue(el);
      if (parsed) {
        pcts[period] = parsed.text;
        pctNums[period] = parsed.num;
      }
    }

    if (colMap && Object.keys(colMap).length > 0) {
      const directCells = [...(row.querySelectorAll(':scope > td, :scope > [role="gridcell"], :scope > [role="cell"]') || [])];
      const cells = directCells.length ? directCells : [...(row.children || [])];
      for (const [period, idx] of Object.entries(colMap)) {
        if (period in pcts) continue;
        const parsed = extractCellPctValue(cells[idx]);
        if (parsed) {
          pcts[period] = parsed.text;
          pctNums[period] = parsed.num;
        }
      }
    }
    return { pcts, pctNums };
  }

  function readTokenMultiMetrics(doc, row, link, href, chainHint = '', colMap = null) {
    const pcts = {};
    const pctNums = {};
    let mc = '';
    let price = '';
    let priceNum = 0;
    let launchpad = '';
    let launchpadIcon = '';

    const mergeFrom = res => {
      if (!res) return;
      for (const p of SORT_PERIODS) {
        if (!(p in pcts) && res.pcts?.[p] && Number.isFinite(res.pctNums?.[p])) {
          pcts[p] = res.pcts[p];
          pctNums[p] = res.pctNums[p];
        }
      }
      if (!mc && res.mc) mc = res.mc;
      if (!price && res.price) {
        price = res.price;
        priceNum = Number(res.priceNum) || 0;
      }
      if (!launchpad && res.launchpad) launchpad = res.launchpad;
      if (!launchpadIcon && res.launchpadIcon) launchpadIcon = res.launchpadIcon;
    };

    for (const el of [link, row, link?.closest?.('[data-xx-metrics]')].filter(Boolean)) {
      const raw = el.getAttribute?.('data-xx-metrics') || el.dataset?.xxMetrics || '';
      if (!raw) continue;
      try {
        mergeFrom(extractMultiWindowFromMeta(JSON.parse(raw)));
      } catch {}
    }

    if (row && (colMap || row.querySelectorAll)) {
      mergeFrom(extractRowTablePcts(row, colMap || {}));
    }

    const { key, normAddr } = parseTokenHrefInfo(href, chainHint);
    let hasWsPrice = false;
    let hasWsMc = false;
    if (key || normAddr) {
      const wsTick = (key && liveWsMetricsMap.get(key)) || (normAddr && liveWsMetricsMap.get('*:' + normAddr)) || null;
      if (wsTick && (!wsTick.ts || (Date.now() - wsTick.ts) < 60000)) {
        for (const p of SORT_PERIODS) {
          const pKey = 'pct' + p;
          const nKey = 'pct' + p + 'Num';
          if (wsTick[pKey] && Number.isFinite(wsTick[nKey])) {
            pcts[p] = wsTick[pKey];
            pctNums[p] = wsTick[nKey];
          }
        }
        if (wsTick.mc) {
          mc = wsTick.mc;
          hasWsMc = true;
        }
        if (wsTick.price && wsTick.priceNum > 0) {
          price = wsTick.price;
          priceNum = wsTick.priceNum;
          hasWsPrice = true;
        }
        if (!launchpad && wsTick.launchpad) launchpad = wsTick.launchpad;
        if (!launchpadIcon && wsTick.launchpadIcon) launchpadIcon = wsTick.launchpadIcon;
      }
      const ssMap = readSessionMetricsMap(doc);
      const ssHit = (key && ssMap[key]) || (normAddr
        ? Object.entries(ssMap).find(([k]) => k.endsWith(':' + normAddr))?.[1]
        : null);
      if (ssHit) mergeFrom(extractMultiWindowFromMeta(ssHit));

      const atomMaps = readSearchAtomMaps(doc);
      const atomHit = (key && atomMaps.byKey.get(key)) || (normAddr && atomMaps.byAddr.get(normAddr)) || null;
      if (atomHit) mergeFrom(extractMultiWindowFromMeta(atomHit));
    }

    return {
      pcts,
      pctNums,
      mc,
      price,
      priceNum,
      launchpad,
      launchpadIcon,
      hasMulti: Object.keys(pcts).length > 0,
      hasWsMc,
      hasWsPrice
    };
  }

  let cachedLocalMetricsRaw = '';
  let cachedLocalMetricsObj = {};
  let localMetricsDirty = false;
  let localMetricsPersistTimer = 0;

  function flushLocalMetricsNow() {
    if (localMetricsPersistTimer && typeof clearTimeout === 'function') {
      try { clearTimeout(localMetricsPersistTimer); } catch {}
    }
    localMetricsPersistTimer = 0;
    if (!localMetricsDirty) return;
    localMetricsDirty = false;
    try {
      const ls = typeof localStorage !== 'undefined' ? localStorage : null;
      if (!ls || typeof ls.setItem !== 'function') return;
      const nextRaw = JSON.stringify(cachedLocalMetricsObj || {});
      cachedLocalMetricsRaw = nextRaw;
      ls.setItem(TOK_METRICS_KEY, nextRaw);
    } catch {}
  }

  function readLocalMetricsMap(doc) {
    if (localMetricsDirty && cachedLocalMetricsObj && typeof cachedLocalMetricsObj === 'object') {
      return cachedLocalMetricsObj;
    }
    try {
      const ls = (typeof localStorage !== 'undefined' ? localStorage : null) || doc?.defaultView?.localStorage || null;
      const raw = ls?.getItem?.(TOK_METRICS_KEY) || '';
      if (raw === cachedLocalMetricsRaw) return cachedLocalMetricsObj;
      cachedLocalMetricsRaw = raw;
      const parsed = raw ? JSON.parse(raw) : null;
      cachedLocalMetricsObj = (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch {
      cachedLocalMetricsObj = {};
    }
    return cachedLocalMetricsObj;
  }

  function writeLocalMetricsEntry(key, pct24hNum) {
    if (!key || !Number.isFinite(pct24hNum)) return;
    try {
      const ls = typeof localStorage !== 'undefined' ? localStorage : null;
      if (!ls || typeof ls.getItem !== 'function' || typeof ls.setItem !== 'function') return;
      const cur = { ...(readLocalMetricsMap(null) || {}) };
      const prev = cur[key] && typeof cur[key] === 'object' ? cur[key] : null;
      const rounded = Math.round(pct24hNum * 10000) / 10000;
      if (prev && prev['24h'] === rounded) return;
      cur[key] = { ...(prev || {}), '24h': rounded };
      const keysArr = Object.keys(cur);
      if (keysArr.length > 260) {
        const drop = keysArr.length - 260;
        for (let i = 0; i < drop; i++) delete cur[keysArr[i]];
      }
      cachedLocalMetricsObj = cur;
      cachedLocalMetricsRaw = '';
      localMetricsDirty = true;
      if (typeof setTimeout === 'function') {
        if (!localMetricsPersistTimer) {
          localMetricsPersistTimer = setTimeout(() => {
            localMetricsPersistTimer = 0;
            flushLocalMetricsNow();
          }, 1000);
          if (typeof localMetricsPersistTimer?.unref === 'function') localMetricsPersistTimer.unref();
        }
      } else {
        flushLocalMetricsNow();
      }
    } catch {}
  }

  function formatToken24hBadge(num) {
    if (!Number.isFinite(num)) return null;
    const rounded = Math.round(num * 100) / 100;
    if (Math.abs(rounded) < 0.005) {
      return { num: 0, pct: '0.00%', text: '0.00%', down: false, tone: 'flat' };
    }
    const text = (rounded > 0 ? '+' : '-') + Math.abs(rounded).toFixed(2) + '%';
    return { num: rounded, pct: text, text, down: rounded < 0, tone: rounded > 0 ? 'up' : 'down' };
  }

  function extractAny24hNum(obj) {
    if (typeof obj === 'number') return Number.isFinite(obj) ? obj : NaN;
    if (!obj || typeof obj !== 'object') return NaN;
    const pObj = (obj.price && typeof obj.price === 'object' && !Array.isArray(obj.price)) ? obj.price : null;
    for (const cand of [
      obj.pct24hNum, obj['24h'], obj.price_change_percent24h, obj.price_change_24h_percent,
      obj.price_change_percent, obj.change24h, obj.change_24h, obj.pct_24h, obj.price_24h_change,
      obj.pct24h, obj.num, obj.pct, obj.text, obj.pctNums?.['24h'], obj.pcts?.['24h'], obj.metrics?.['24h'],
      pObj?.['24h'], pObj?.price_change_percent24h, pObj?.price_change_percent
    ]) {
      const n = parseFiniteNum(cand);
      if (Number.isFinite(n)) return n;
    }
    const curP = parseFiniteNum(pObj ? (pObj.price ?? pObj.usd_price ?? pObj.price_usd) : (obj.price ?? obj.usd_price ?? obj.price_usd));
    const p24 = parseFiniteNum(pObj?.price_24h ?? obj.price_24h ?? obj.price24h);
    if (Number.isFinite(curP) && curP > 0 && Number.isFinite(p24) && p24 > 0) {
      return ((curP - p24) / p24) * 100;
    }
    return NaN;
  }

  function detectMonitorActivePeriod(doc) {
    if (!doc?.querySelector) return '';
    for (const p of SORT_PERIODS) {
      const el = doc.querySelector(`[data-testid="filter-tag-${p}"]`);
      if (!el) continue;
      if (
        el.getAttribute?.('aria-selected') === 'true'
        || el.getAttribute?.('aria-pressed') === 'true'
        || el.getAttribute?.('data-state') === 'active'
        || /(?:^|\s)(?:active|is-active|selected|bg-card-\d+|bg-bg-200|text-text-100)(?=\s|$)/.test(String(el.className || ''))
      ) {
        return p;
      }
    }
    return '';
  }

  function attachItemMultiMetrics(item, multi, fallbackDomPct = '', fallbackPeriod = '24h') {
    if (!item || !multi) return item;
    if (multi.mc && (!item.mc || multi.hasWsMc)) item.mc = multi.mc;
    if (multi.price && (!item.price || multi.hasWsPrice)) {
      item.price = multi.price;
      item.priceNum = Number(multi.priceNum) || 0;
    }
    if (multi.launchpad && !item.launchpad) item.launchpad = multi.launchpad;
    if (multi.launchpadIcon && !item.launchpadIcon) item.launchpadIcon = multi.launchpadIcon;
    if (!multi.hasMulti) return item;
    const pcts = { ...multi.pcts, ...(item.pcts || {}) };
    const pctNums = { ...multi.pctNums, ...(item.pctNums || {}) };
    const fp = SORT_PERIODS.includes(fallbackPeriod) ? fallbackPeriod : '24h';
    if (fallbackDomPct && !(fp in pcts)) {
      const n = parsePctCandidate(fallbackDomPct);
      if (Number.isFinite(n)) {
        pcts[fp] = fallbackDomPct;
        pctNums[fp] = n;
      }
    }
    if (Object.keys(pcts).length > 0) {
      item.pcts = pcts;
      item.pctNums = pctNums;
    }
    return item;
  }

  function resolveTokenDisplayPct(item, period = '24h') {
    const p = SORT_PERIODS.includes(period) ? period : '24h';
    if (!item || typeof item !== 'object') {
      return { text: '', num: NaN, down: false, missing: true, period: p };
    }
    const hasMap = Boolean(
      (item.pcts && typeof item.pcts === 'object' && Object.keys(item.pcts).length > 0)
      || (item.pctNums && typeof item.pctNums === 'object' && Object.keys(item.pctNums).length > 0)
      || (item.metrics && typeof item.metrics === 'object' && Object.keys(item.metrics).length > 0)
    );
    const rawNum = item.pctNums?.[p];
    const rawStr = item.pcts?.[p] ?? item.metrics?.[p];
    if (Number.isFinite(rawNum)) {
      const text = (typeof rawStr === 'string' && rawStr.trim().endsWith('%'))
        ? rawStr.trim()
        : formatSignedPct(rawNum);
      return { text, num: rawNum, down: rawNum < 0 || text.startsWith('-'), missing: false, period: p };
    }
    if (rawStr !== undefined && rawStr !== null && rawStr !== '') {
      const parsed = parsePctCandidate(rawStr);
      if (Number.isFinite(parsed)) {
        const text = (typeof rawStr === 'string' && rawStr.trim().endsWith('%'))
          ? rawStr.trim()
          : formatSignedPct(parsed);
        return { text, num: parsed, down: parsed < 0 || text.startsWith('-'), missing: false, period: p };
      }
    }
    if (!hasMap) {
      const nativePeriod = SORT_PERIODS.includes(item.pctPeriod) ? item.pctPeriod : '24h';
      if (p === nativePeriod) {
        const fbRaw = (typeof item.pct === 'string' && item.pct.trim().endsWith('%'))
          ? item.pct.trim()
          : ((typeof item.value === 'string' && item.value.trim().endsWith('%')) ? item.value.trim() : '');
        if (fbRaw) {
          const fbNum = parsePctCandidate(fbRaw);
          if (Number.isFinite(fbNum)) {
            return { text: fbRaw, num: fbNum, down: fbNum < 0 || fbRaw.startsWith('-'), missing: false, period: p };
          }
        }
      }
    }
    return { text: '', num: NaN, down: false, missing: true, period: p };
  }

  function sortTokenItems(items, tokSort) {
    if (!Array.isArray(items)) return [];
    const len = items.length;
    if (len <= 1) return items.slice();
    const dir = tokSort?.dir === 'desc' || tokSort?.dir === 'asc' ? tokSort.dir : 'none';
    if (dir === 'none') return items.slice();
    const period = SORT_PERIODS.includes(tokSort?.period) ? tokSort.period : '24h';
    const keys = new Float64Array(len);
    const order = new Array(len);
    for (let i = 0; i < len; i++) {
      order[i] = i;
      const res = resolveTokenDisplayPct(items[i], period);
      keys[i] = (!res.missing && Number.isFinite(res.num)) ? res.num : NaN;
    }
    const desc = dir === 'desc';
    order.sort((a, b) => {
      const ka = keys[a];
      const kb = keys[b];
      const ma = Number.isNaN(ka);
      const mb = Number.isNaN(kb);
      if (ma && mb) return a - b;
      if (ma) return 1;
      if (mb) return -1;
      if (ka !== kb) return desc ? (kb - ka) : (ka - kb);
      return a - b;
    });
    const out = new Array(len);
    for (let i = 0; i < len; i++) out[i] = items[order[i]];
    return out;
  }

  function normFavOrderEntry(raw) {
    const s = typeof raw === 'string' ? raw.trim() : '';
    if (!s) return '';
    const colon = s.indexOf(':');
    if (colon <= 0) return s;
    const ch = normChainSlug(s.slice(0, colon));
    const addr = s.slice(colon + 1).trim();
    if (!ch || !addr) return '';
    return ch + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
  }

  function getFavOrderKey(item, fallbackChain = '') {
    if (!item || typeof item !== 'object') return '';
    const rawHref = String(item.href || '').trim();
    const hrefInfo = rawHref ? parseTokenHrefInfo(rawHref, fallbackChain) : null;
    const rawFallback = normChainSlug(fallbackChain || activeChain || '');
    const cleanFallback = (rawFallback && rawFallback !== 'all') ? rawFallback : '';
    const chain = normChainSlug(item.chain || '') || hrefInfo?.chain || cleanFallback;
    let addr = String(item.address || item.token_address || '').trim();
    if (!addr && rawHref) {
      try {
        const pathname = new URL(rawHref, 'https://gmgn.ai').pathname;
        const m = pathname.match(/^\/[a-z0-9_-]+\/token\/(?:[^/?#]+_)?([A-Za-z0-9]+)$/i)
          || pathname.match(/\/token\/(?:[^/?#]+_)?([A-Za-z0-9]+)/i);
        if (m && m[1]) addr = m[1].trim();
      } catch {}
      if (!addr && hrefInfo?.addr) addr = hrefInfo.addr;
    }
    if (!chain || !addr) return '';
    return chain + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
  }

  function applyFavManualOrder(items, favOrder, fallbackChain = '') {
    if (!Array.isArray(items) || items.length < 2 || !Array.isArray(favOrder) || !favOrder.length) {
      return items;
    }
    const rankMap = new Map();
    for (let i = 0; i < favOrder.length; i++) {
      const k = normFavOrderEntry(favOrder[i]);
      if (k && !rankMap.has(k)) rankMap.set(k, rankMap.size);
    }
    if (!rankMap.size) return items;

    const matchedIndices = [];
    const matchedPairs = [];
    for (let i = 0; i < items.length; i++) {
      const key = getFavOrderKey(items[i], fallbackChain);
      const rank = key ? rankMap.get(key) : undefined;
      if (rank !== undefined) {
        matchedIndices.push(i);
        matchedPairs.push({ item: items[i], rank, origIdx: i });
      }
    }
    if (matchedPairs.length < 2) return items;

    matchedPairs.sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.origIdx - b.origIdx));
    const out = items.slice();
    for (let i = 0; i < matchedIndices.length; i++) {
      out[matchedIndices[i]] = matchedPairs[i].item;
    }
    return out;
  }

  function mergeFavOrderAfterDrag(prevFavOrder, preDragDisplayItems, postDragDisplayItems, fallbackChain = '') {
    const postKeys = [];
    const postSeen = new Set();
    for (const it of (Array.isArray(postDragDisplayItems) ? postDragDisplayItems : [])) {
      const k = getFavOrderKey(it, fallbackChain);
      if (k && !postSeen.has(k)) {
        postSeen.add(k);
        postKeys.push(k);
      }
    }
    for (const it of (Array.isArray(preDragDisplayItems) ? preDragDisplayItems : [])) {
      const k = getFavOrderKey(it, fallbackChain);
      if (k && !postSeen.has(k)) {
        postSeen.add(k);
        postKeys.push(k);
      }
    }

    const prevNorm = [];
    const prevSeen = new Set();
    for (const raw of (Array.isArray(prevFavOrder) ? prevFavOrder : [])) {
      const k = normFavOrderEntry(raw);
      if (k && !prevSeen.has(k)) {
        prevSeen.add(k);
        prevNorm.push(k);
      }
    }
    if (!postKeys.length) return prevNorm.slice(0, 500);

    const out = [];
    const outSeen = new Set();
    let cursor = 0;
    for (let i = 0; i < prevNorm.length; i++) {
      const k = prevNorm[i];
      if (postSeen.has(k)) {
        while (cursor < postKeys.length && outSeen.has(postKeys[cursor])) cursor++;
        if (cursor < postKeys.length) {
          outSeen.add(postKeys[cursor]);
          out.push(postKeys[cursor]);
          cursor++;
        }
      } else if (!outSeen.has(k)) {
        outSeen.add(k);
        out.push(k);
      }
    }
    while (cursor < postKeys.length && out.length < 500) {
      const k = postKeys[cursor++];
      if (!outSeen.has(k)) {
        outSeen.add(k);
        out.push(k);
      }
    }
    return out.slice(0, 500);
  }

  function buildPinnedTopFavOrder(prevFavOrder, visibleItems, targetItem, fallbackChain = '') {
    const targetKey = getFavOrderKey(targetItem, fallbackChain);
    const prevNorm = [];
    const seen = new Set();
    for (const raw of (Array.isArray(prevFavOrder) ? prevFavOrder : [])) {
      const k = normFavOrderEntry(raw);
      if (k && !seen.has(k)) {
        seen.add(k);
        prevNorm.push(k);
      }
    }
    if (!targetKey) return prevNorm.slice(0, 500);

    const out = [targetKey];
    const outSeen = new Set([targetKey]);
    for (let i = 0; i < prevNorm.length && out.length < 500; i++) {
      const k = prevNorm[i];
      if (!outSeen.has(k)) {
        outSeen.add(k);
        out.push(k);
      }
    }
    for (const it of (Array.isArray(visibleItems) ? visibleItems : [])) {
      if (out.length >= 500) break;
      const k = getFavOrderKey(it, fallbackChain);
      if (k && !outSeen.has(k)) {
        outSeen.add(k);
        out.push(k);
      }
    }
    return out.slice(0, 500);
  }

  const FAV_TOMBSTONE_TTL_MS = 45000;
  const FAV_TOMBSTONE_LS_KEY = 'gmgn_fav_tombstones_v1';
  const favTombstones = new Map();

  function syncFavTombstonesFromLs(now = Date.now()) {
    try {
      if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') return;
      const raw = localStorage.getItem(FAV_TOMBSTONE_LS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      for (const [k, exp] of Object.entries(parsed)) {
        const norm = normFavOrderEntry(k);
        const ts = Number(exp);
        if (norm && Number.isFinite(ts) && ts > now && !favTombstones.has(norm)) {
          favTombstones.set(norm, ts);
        }
      }
    } catch {}
  }

  function persistFavTombstonesToLs(now = Date.now()) {
    try {
      if (typeof localStorage === 'undefined' || typeof localStorage.setItem !== 'function') return;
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
      else localStorage.removeItem?.(FAV_TOMBSTONE_LS_KEY);
    } catch {}
  }

  function resolveFavTombstoneKey(itemOrKey, fallbackChain = '') {
    if (typeof itemOrKey === 'string') return normFavOrderEntry(itemOrKey);
    return getFavOrderKey(itemOrKey, fallbackChain);
  }

  function recordFavTombstone(itemOrKey, fallbackChain = '') {
    const key = resolveFavTombstoneKey(itemOrKey, fallbackChain);
    if (!key) return '';
    const now = Date.now();
    favTombstones.set(key, now + FAV_TOMBSTONE_TTL_MS);
    persistFavTombstonesToLs(now);
    return key;
  }

  function isFavTombstoned(itemOrKey, fallbackChain = '', now = Date.now()) {
    const key = resolveFavTombstoneKey(itemOrKey, fallbackChain);
    if (!key) return false;
    if (!favTombstones.has(key)) syncFavTombstonesFromLs(now);
    const exp = favTombstones.get(key);
    if (!exp) return false;
    if (now >= exp) {
      favTombstones.delete(key);
      persistFavTombstonesToLs(now);
      return false;
    }
    return true;
  }

  function clearFavTombstones(itemOrKey = null, fallbackChain = '') {
    if (itemOrKey == null) {
      favTombstones.clear();
      try { localStorage?.removeItem?.(FAV_TOMBSTONE_LS_KEY); } catch {}
      return;
    }
    const key = resolveFavTombstoneKey(itemOrKey, fallbackChain);
    if (!key) return;
    favTombstones.delete(key);
    persistFavTombstonesToLs();
  }

  function filterFavTombstones(items, fallbackChain = '') {
    if (!Array.isArray(items) || !items.length) return [];
    const now = Date.now();
    syncFavTombstonesFromLs(now);
    if (!favTombstones.size) return items;
    return items.filter(it => !isFavTombstoned(it, fallbackChain, now));
  }

  function mergePartialFavUpdates(prevItems, patchItems, chainHint = '') {
    const prev = Array.isArray(prevItems) ? prevItems : [];
    const patches = Array.isArray(patchItems) ? patchItems : [];
    if (!prev.length) return patches;
    if (!patches.length) return prev;
    const patchByKey = new Map();
    for (const p of patches) {
      const k = getFavOrderKey(p, chainHint);
      if (k && !patchByKey.has(k)) patchByKey.set(k, p);
    }
    if (!patchByKey.size) return prev;
    let changed = false;
    const merged = prev.map(old => {
      const k = getFavOrderKey(old, chainHint);
      const upd = k ? patchByKey.get(k) : null;
      if (!upd) return old;
      patchByKey.delete(k);
      const next = { ...old, ...upd };
      if ((!upd.price || !(Number(upd.priceNum) > 0)) && old.price && Number(old.priceNum) > 0) {
        next.price = old.price;
        next.priceNum = old.priceNum;
      }
      if (!upd.mc && old.mc) {
        next.mc = old.mc;
        if (old.mcNum) next.mcNum = old.mcNum;
      }
      if (!upd.avatar && old.avatar) next.avatar = old.avatar;
      if ((!upd.pcts || !Object.keys(upd.pcts).length) && old.pcts) {
        next.pcts = old.pcts;
        next.pctNums = old.pctNums;
        if (!upd.value && old.value) {
          next.value = old.value;
          next.down = old.down;
        }
      }
      changed = true;
      return next;
    });
    for (const leftover of patchByKey.values()) {
      merged.push(leftover);
      changed = true;
    }
    return changed ? merged.slice(0, 60) : prev;
  }

  function readMonitorRaw(doc, chainHint = '', maxScan = 160) {
    if (!doc?.querySelectorAll) return [];
    let cards = [...(doc.querySelectorAll('[data-sentry-component=MonitorTokenCard]') || [])];
    if (!cards.length) {
      const seen = new Set();
      for (const a of doc.querySelectorAll('a[href*="/token/"]') || []) {
        const card = a.closest?.('[data-recycler-key], tr') || a.parentElement;
        if (card && !seen.has(card)) { seen.add(card); cards.push(card); }
      }
    }
    const colMap = buildTablePctColumns(doc);
    const activeMonPeriod = detectMonitorActivePeriod(doc);
    const scanCap = Math.max(80, Number(maxScan) || 160);
    return cards.slice(0, scanCap).map(card => {
      const wallets = parseMonitorWallets(card);
      const walletsBox = wallets.length ? (card.querySelector?.('[data-sentry-component="MonitorTokenWallets"]') || null) : null;
      const line = txt(card);
      const headerLine = walletsBox ? extractMonitorHeaderText(card, walletsBox) : line;
      const link = card.querySelector('a[href*="/token/"]') || (card.matches?.('a[href*="/token/"]') ? card : null);
      const href = link ? link.getAttribute('href') : '';
      const head = headerLine.match(/(?:(?:5m|1h|6h|24h)\s*追踪净流入|(?:5m|1h|6h|24h)\s*Net\s*Inflow)\s*(\S+?)\s*(\d+[smhdw])?(?:\s|$)/i);
      const flow = headerLine.match(/[+-]\s*\$[\d.,]+(?:[KMBT](?![a-zA-Z])|[万亿])?|\$[+-][\d.,]+(?:[KMBT](?![a-zA-Z])|[万亿])?/i)
        || (walletsBox ? line.match(/[+-]\s*\$[\d.,]+(?:[KMBT](?![a-zA-Z])|[万亿])?|\$[+-][\d.,]+(?:[KMBT](?![a-zA-Z])|[万亿])?/i) : null)
        || headerLine.match(/[+-]\s*[\d.,]+(?:[KMBT])?\s+(?:SOL|BNB|ETH|AVAX|TRX|SUI|TON|POL|MATIC|BERA|MON|LAVA|OKB|HYPE|MNT)\b/i);
      const pctMatch = headerLine.match(/[+-][\d.]+%/);
      const mcMatch = headerLine.match(/(?:\bMC|市值|Market cap)\s*[:：]?\s*([\$¥€]?[\d.,]+(?:\s*(?:[KMBT](?![a-zA-Z])|[万亿]))?)/i);
      const ageMatch = headerLine.match(/\b(\d+[smhdw])\b/);
      const title = head ? stripGluedAddr(head[1], href) || extractTokenSymbol(link, headerLine, href) : extractTokenSymbol(link, headerLine, href);
      const value = flow ? flow[0] : (pctMatch ? pctMatch[0] : '');
      const pct = flow && pctMatch ? pctMatch[0] : '';
      const item = {
        kind: 'token',
        title,
        avatar: pickAvatarUrl(link, true) || pickAvatarUrl(link?.parentElement, true) || pickAvatarUrl(card, true, '[data-sentry-component="MonitorTokenWallets"]'),
        age: (head && head[2]) || (ageMatch ? ageMatch[1] : ''),
        mc: mcMatch ? mcMatch[1] : '',
        value,
        pct,
        down: Boolean(value && value.includes('-')),
        pctDown: Boolean(pct && pct.startsWith('-')),
        href
      };
      if (wallets.length > 0) item.wallets = wallets;
      const domPct = pct || (value && value.endsWith('%') ? value : '');
      const multi = readTokenMultiMetrics(doc, card, link, href, chainHint, colMap);
      if (activeMonPeriod && domPct && !(activeMonPeriod in multi.pcts)) {
        const n = parsePctCandidate(domPct);
        if (Number.isFinite(n)) {
          multi.pcts[activeMonPeriod] = domPct;
          multi.pctNums[activeMonPeriod] = n;
          multi.hasMulti = true;
        }
      }
      const domLp = pickLaunchpadBadgeFromDom([link, link?.parentElement, card], undefined, item.avatar, '[data-sentry-component="MonitorTokenWallets"]');
      if (domLp.launchpad) item.launchpad = domLp.launchpad;
      if (domLp.launchpadIcon) item.launchpadIcon = domLp.launchpadIcon;
      attachItemMultiMetrics(item, multi, domPct, activeMonPeriod || '24h');
      if (!item.price) {
        const domPrice = extractDomTokenPrice(card, multi.price, multi.priceNum);
        if (domPrice.price) {
          item.price = domPrice.price;
          item.priceNum = domPrice.priceNum;
        }
      }
      return item;
    }).filter(x => x.title);
  }

  function readMonitor(doc, chainHint = '', maxItems = 48) {
    const cap = Math.max(1, Number(maxItems) || 48);
    const items = readMonitorRaw(doc, chainHint, Math.max(160, cap * 2));
    return filterItemsByChain(items, chainHint).slice(0, cap);
  }

  function readTrack(doc, chainHint = '', maxItems = 300) {
    if (!doc?.querySelectorAll) return [];
    const cap = Math.max(1, Number(maxItems) || 300);
    const rows = [...(doc.querySelectorAll('a[data-sentry-component=TrackerListItem], a:has([data-testid="follow-tracking-row-maker"])') || [])]
      .filter(r => !r.closest?.('header, nav, footer, [hidden], [aria-hidden="true"], [data-state="inactive"], .pi-tabs-tabpane-hidden, .ant-tabs-tabpane-hidden'));
    const items = rows.slice(0, Math.max(300, cap * 2)).map(row => {
      const makerBox = row.querySelector('[data-testid="follow-tracking-row-maker"]');
      const makerLink = makerBox?.querySelector('a[href*="/address/"], a[href*="/wallet/"]');
      const makerHref = makerLink?.getAttribute?.('href') || '';
      const rawAddr = row.dataset?.gdhTrackAddr || row.getAttribute?.('data-address') || extractWalletAddrCandidate(makerHref) || '';
      const rawMaker = makerLink?.getAttribute?.('title') || leafTxt(makerLink) || row.dataset?.gdhTrackNick || leafTxt(makerBox);
      const fullRemark = lookupWalletRemarkEntry([makerHref, rawAddr, makerLink?.getAttribute?.('title'), leafTxt(makerLink)])?.mark
        || globalThis.xxWalletRemarks?.get?.(makerHref)
        || '';
      const maker = fullRemark || rawMaker;
      if (!maker) return null;

      const txHash = compact(row.getAttribute?.('data-gdh-track-tx') || row.dataset?.gdhTrackTx || '');
      const tsRaw = row.getAttribute?.('data-gdh-track-ts') || row.dataset?.gdhTrackTs || '';
      const tsMs = parseUnixTimestampMs(tsRaw);
      const candTime = row.querySelector(':scope > div:has([data-testid="follow-tracking-row-maker"]) > :last-child');
      const timeBox = (candTime && candTime !== makerBox && !candTime.contains?.(makerBox))
        ? candTime
        : row.querySelector('[data-testid="follow-tracking-row-time"]');
      const timeText = leafTxt(timeBox);
      const absFromText = tsMs === null ? parseAbsoluteTsMs(timeText) : null;
      const resolvedTsMs = tsMs !== null ? tsMs : absFromText;
      const time = tsMs !== null ? formatTs(String(tsMs)) : (absFromText !== null ? timeText : '');
      const ago = /^(?:\d+[smhdw]|\d+\s*(?:秒|分|小时|天|分钟)(?:前)?|刚刚|now)(?:\s*(?:前|ago))?$/i.test(timeText)
        ? timeText
        : (!time && timeText.length < 14 ? timeText : '');

      const pnlRaw = leafTxt(row.querySelector('[data-testid="follow-tracking-row-pnl"]'));
      const pnl = /^[+−-]?[\d.,]+%$/.test(pnlRaw) ? pnlRaw : '';
      const sideRaw = leafTxt(row.querySelector('[data-testid="follow-tracking-row-side"]'));
      const textSideKey = resolveTrackActionKey(sideRaw);
      const dir = (textSideKey === 'transfer_in' || textSideKey === 'transfer_out' || textSideKey === 'transfer')
        ? 'transfer'
        : (textSideKey === 'buy' || row.classList?.contains('bg-green-400')
          ? 'buy'
          : (textSideKey === 'sell' || row.classList?.contains('bg-red-400')
            ? 'sell'
            : (row.dataset?.xxyyDirection || '')));
      const sideText = /^(建仓|加仓)$/.test(sideRaw)
        ? '买入 (' + sideRaw + ')'
        : /^(减仓|清仓)$/.test(sideRaw)
          ? '卖出 (' + sideRaw + ')'
          : /^(?:open|open_position)$/i.test(sideRaw)
            ? 'Buy (Open)'
            : /^(?:add|add_position)$/i.test(sideRaw)
              ? 'Buy (Add)'
              : /^(?:reduce|reduce_position)$/i.test(sideRaw)
                ? 'Sell (Reduce)'
                : /^(?:close|close_position|clear|clear_position)$/i.test(sideRaw)
                  ? 'Sell (Close)'
                  : (sideRaw || (textSideKey === 'transfer_in' ? '转入' : textSideKey === 'transfer_out' ? '转出' : textSideKey === 'transfer' ? '转账' : '—'));

      const amtBox = row.querySelector('[data-testid="follow-tracking-row-amount"]');
      let amount = leafTxt(amtBox);
      const u = amtBox?.querySelector('[data-sentry-component]')?.dataset?.sentryComponent;
      let unit = ({ IconBnbBall: 'BNB', IconSolBall: 'SOL', IconEthBall: 'ETH', IconBaseBall: 'ETH', IconSuiBall: 'SUI', IconTronBall: 'TRX', IconTonBall: 'TON' })[u];
      if (!unit && amtBox && amount && !/[a-z]{2,}|\$/i.test(amount)) {
        const iconNode = amtBox.querySelector?.('svg, img');
        const hint = [
          iconNode?.getAttribute?.('data-icon'),
          iconNode?.getAttribute?.('alt'),
          iconNode?.getAttribute?.('src'),
          iconNode?.currentSrc
        ].filter(Boolean).join(' ');
        if (/\bsol/i.test(hint)) unit = 'SOL';
        else if (/\bbnb|bsc/i.test(hint)) unit = 'BNB';
        else if (/\beth|base/i.test(hint)) unit = 'ETH';
        else if (/\bsui/i.test(hint)) unit = 'SUI';
        else if (/\btrx|tron/i.test(hint)) unit = 'TRX';
        else if (iconNode) {
          const rowHref = row.getAttribute?.('href') || row.querySelector?.('a[href*="/token/"]')?.getAttribute?.('href') || '';
          const rowSlug = matchTokenPath(rowHref);
          if (rowSlug && Object.hasOwn(CHAIN_NATIVE_UNITS, rowSlug)) unit = CHAIN_NATIVE_UNITS[rowSlug];
        }
      }
      if (unit && amount && !/[a-z]{2,}|\$/i.test(amount)) amount += ' ' + unit;

      const symBox = row.querySelector('[data-testid="follow-tracking-row-symbol"]');
      const symSpan = symBox?.querySelector(':scope > span.whitespace-nowrap') || symBox?.querySelector('span.whitespace-nowrap');
      const [symParsed] = splitAge(leafTxt(symBox));
      const symSpanText = leafTxt(symSpan);
      const symTitle = compact(symSpan?.getAttribute?.('title') || symBox?.getAttribute?.('title') || row.getAttribute?.('title') || '');
      const gdhSym = compact(row.dataset?.gdhTrackSymbol || '');
      const rawDomSym = symSpanText || gdhSym || symParsed || '';
      const symbol = (symTitle && !isNoiseToken(symTitle) && (!rawDomSym || (/(?:\.\.\.|…)$/.test(rawDomSym) && symTitle.length > rawDomSym.length)))
        ? symTitle
        : (gdhSym && (!rawDomSym || (/(?:\.\.\.|…)$/.test(rawDomSym) && gdhSym.length > rawDomSym.length)) ? gdhSym : (rawDomSym || '—'));

      const mcBox = row.querySelector(':scope > div:has([data-testid="follow-tracking-row-symbol"]) > :last-child')
        || row.querySelector('[data-testid="follow-tracking-row-mc"]');
      const mcMatch = leafTxt(mcBox).match(/(?:\bMC|市值|Market cap)\s*[:：]?\s*([\$¥€]?[\d.,]+(?:\s*(?:[KMBT](?![a-zA-Z])|[万亿]))?)/i);

      const itemHref = row.getAttribute?.('href') || row.querySelector('a[href*="/token/"]')?.getAttribute?.('href') || '';
      const unitToChain = unit === 'SOL' ? 'sol'
        : (unit === 'BNB' ? 'bsc'
          : (unit === 'TRX' ? 'tron'
            : (unit === 'SUI' ? 'sui'
              : (unit === 'TON' ? 'ton' : ''))));
      const iconChain = u === 'IconBaseBall' ? 'base' : (u === 'IconEthBall' ? 'eth' : '');
      const itemChain = matchTokenPath(itemHref) || matchTokenPath(makerHref) || unitToChain || iconChain || '';

      const itemObj = {
        kind: 'track',
        chain: itemChain,
        time,
        ago,
        maker,
        rawMaker,
        walletAddress: rawAddr,
        makerHref,
        walletAvatar: pickAvatarUrl(makerBox, true),
        pnl,
        pnlDown: pnl.startsWith('-') || pnl.startsWith('−'),
        dir,
        sideText,
        amount: amount || '—',
        symbol,
        tokenAvatar: pickAvatarUrl(symBox, true),
        mc: mcMatch?.[1] || '—',
        href: itemHref
      };
      if (txHash) itemObj.txHash = txHash;
      if (resolvedTsMs !== null) itemObj.ts = resolvedTsMs;
      if (itemHref) {
        const tm = readTokenMultiMetrics(doc, symBox || row, symBox, itemHref, itemChain, null);
        if (Number.isFinite(tm?.pctNums?.['24h'])) {
          const b = formatToken24hBadge(tm.pctNums['24h']);
          if (b) {
            itemObj.pct24hNum = b.num;
            itemObj.pct24h = b.text;
          }
        } else {
          const info = parseTokenHrefInfo(itemHref, itemChain);
          const cached24 = info.normAddr ? getToken24hPct(info.chain || itemChain, info.normAddr) : null;
          if (cached24) {
            itemObj.pct24hNum = cached24.num;
            itemObj.pct24h = cached24.text;
          }
        }
      }
      return itemObj;
    }).filter(Boolean);
    return filterItemsByChain(items, chainHint).slice(0, cap);
  }

  function extractDomMarketCap(line, fallbackMc = '') {
    const s = String(line || '');
    const mcExplicit = s.match(/(?:\bMC|市值)\s*[:：]?\s*(\$[\d.,]+(?:\s*(?:[KMBT](?![a-zA-Z])|[万亿]))?)/i);
    if (mcExplicit?.[1]) return mcExplicit[1];
    const mcSuffixed = s.match(/\$[\d.,]+\s*(?:[KMBT](?![a-zA-Z])|[万亿])/i);
    if (mcSuffixed?.[0]) return mcSuffixed[0];
    if (fallbackMc) return fallbackMc;
    const mcPlain = s.match(/\$[\d.,]+/);
    return mcPlain ? mcPlain[0] : '';
  }

  function readWatch(doc, chainHint = '', maxItems = 60) {
    if (!doc?.querySelectorAll) return [];
    const cap = Math.max(1, Number(maxItems) || 60);
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://gmgn.ai';
    const primaryRows = [...(doc.querySelectorAll('[data-recycler-key], tbody > tr') || [])];
    const rawRows = primaryRows.length
      ? primaryRows
      : [...(doc.querySelectorAll?.('[data-row-key], [role="row"]') || [])];
    const rows = rawRows.filter(r => !r.closest?.('header, nav, footer') && r.querySelector('a[href*="/token/"]'));
    const colMap = buildTablePctColumns(doc);
    const items = rows.slice(0, Math.max(120, cap * 2)).map(row => {
      const line = txt(row);
      const link = row.querySelector('a[href*="/token/"]');
      const href = link ? link.getAttribute('href') : '';
      const pctMatch = line.match(/[+-][\d.]+%/);
      const multi = readTokenMultiMetrics(doc, row, link, href, chainHint, colMap);
      const mc = extractDomMarketCap(line, multi.mc);
      const value = pctMatch ? pctMatch[0] : (multi.pcts['24h'] || '');
      const avatar = pickAvatarUrl(link, true) || pickAvatarUrl(link?.parentElement, true) || pickAvatarUrl(row, true);
      const domLp = pickLaunchpadBadgeFromDom([link, link?.parentElement, row], baseOrigin, avatar);
      const domPrice = extractDomTokenPrice(row, multi.price, multi.priceNum);
      const item = {
        kind: 'token',
        title: extractTokenSymbol(link, line, href),
        avatar,
        age: '',
        mc,
        value,
        pct: '',
        down: Boolean(value && value.startsWith('-')),
        pctDown: false,
        href
      };
      if (domPrice.price) {
        item.price = domPrice.price;
        item.priceNum = domPrice.priceNum;
      }
      if (domLp.launchpad) item.launchpad = domLp.launchpad;
      if (domLp.launchpadIcon) item.launchpadIcon = domLp.launchpadIcon;
      return attachItemMultiMetrics(item, multi, value, '24h');
    }).filter(x => x.title);
    return filterItemsByChain(items, chainHint).slice(0, cap);
  }

  function readTrending(doc, chainHint = '', maxItems = 60) {
    if (!doc?.querySelectorAll) return [];
    const cap = Math.max(1, Number(maxItems) || 60);
    const containers = [...(doc.querySelectorAll('[data-testid="trend-trending-container"], [data-testid="trend-hot-search-container"], [data-testid="picks-rank"]') || [])]
      .filter(el => isNodeVisible(el) && !el.closest?.('header, nav, footer'));
    const roots = containers.length
      ? containers
      : [doc.querySelector?.('main') || doc.body || doc].filter(Boolean);
    const colMap = buildTablePctColumns(doc, containers[0] || roots[0] || null);

    const isInChrome = el => Boolean(el?.closest?.('header, nav, footer'));
    const tokenLinkOf = row => (row.matches?.('a[href*="/token/"]') ? row : row.querySelector?.('a[href*="/token/"]') || null);
    const normTokenKey = href => {
      const m = String(href || '').match(/\/token\/(?:[^/?#]+_)?([A-Za-z0-9]+)/i);
      return m ? m[1].toLowerCase() : String(href || '').split(/[?#]/)[0].toLowerCase();
    };
    const countDistinctTokens = el => {
      const s = new Set();
      for (const a of el.querySelectorAll?.('a[href*="/token/"]') || []) {
        const k = normTokenKey(a.getAttribute?.('href') || '');
        if (k) s.add(k);
        if (s.size > 1) break;
      }
      return s.size;
    };

    const rawCandidates = [];
    const seenEl = new Set();
    for (const root of roots) {
      const matched = [...(root.querySelectorAll?.('[data-recycler-key], [data-row-key], tbody > tr, [data-sentry-component="ItemView"]') || [])];
      for (const el of matched) {
        if (seenEl.has(el) || isInChrome(el) || !isNodeVisible(el)) continue;
        if (!tokenLinkOf(el)) continue;
        seenEl.add(el);
        rawCandidates.push(el);
      }
    }

    let rows = rawCandidates.filter(el => {
      const hasNested = rawCandidates.some(other => other !== el && el.contains?.(other));
      if (hasNested && countDistinctTokens(el) > 1) return false;
      const enclosedBySingleToken = rawCandidates.some(other => other !== el && other.contains?.(el) && countDistinctTokens(other) <= 1);
      return !enclosedBySingleToken;
    });

    if (!rows.length) {
      for (const root of roots) {
        for (const cell of root.querySelectorAll?.('[data-sentry-component="TokenCellBase"]') || []) {
          if (isInChrome(cell) || !isNodeVisible(cell)) continue;
          const row = cell.closest?.('[data-recycler-key], [data-row-key], [data-index], tr, [role="row"], [data-sentry-component="ItemView"]')
            || cell.parentElement
            || cell;
          let candidate = (row && !isInChrome(row) && row !== root && !row.matches?.('main, body, html') && countDistinctTokens(row) <= 1)
            ? row
            : cell;
          if (!tokenLinkOf(candidate)) {
            const enclosingLink = candidate.closest?.('a[href*="/token/"]');
            if (enclosingLink && !isInChrome(enclosingLink) && countDistinctTokens(enclosingLink) <= 1) {
              candidate = enclosingLink;
            } else {
              continue;
            }
          }
          if (!seenEl.has(candidate)) {
            seenEl.add(candidate);
            rows.push(candidate);
          }
        }
      }
    }

    if (!rows.length) {
      for (const root of roots) {
        for (const a of root.querySelectorAll?.('a[href*="/token/"]') || []) {
          if (isInChrome(a) || !isNodeVisible(a)) continue;
          const row = a.closest?.('[data-recycler-key], [data-row-key], [data-index], tr, [role="row"], [data-sentry-component="ItemView"]') || a.parentElement || a;
          const candidate = (row && !isInChrome(row) && row !== root && !row.matches?.('main, body, html') && countDistinctTokens(row) <= 1) ? row : a;
          if (!seenEl.has(candidate)) {
            seenEl.add(candidate);
            rows.push(candidate);
          }
        }
      }
    }

    const extractSymbolFromNode = (node, href) => {
      for (const part of leafStrings(node)) {
        if (isNoiseToken(part)) continue;
        const cleaned = stripGluedAddr(part, href);
        if (cleaned && !isNoiseToken(cleaned)) return cleaned.slice(0, 64);
      }
      return '';
    };

    const out = [];
    const seenHref = new Set();
    for (const row of rows) {
      const infoView = row.querySelector?.('[data-sentry-component="ColumnTokenInfoView"], [data-sentry-component="TokenCellBase"]')
        || (row.matches?.('[data-sentry-component="TokenCellBase"]') ? row : null);
      const link = infoView?.querySelector?.('a[href*="/token/"]') || tokenLinkOf(row);
      const href = link?.getAttribute?.('href') || '';
      const tokKey = normTokenKey(href);
      if (tokKey) {
        if (seenHref.has(tokKey)) continue;
        seenHref.add(tokKey);
      }
      const line = txt(row);
      const title = extractSymbolFromNode(link, href)
        || extractSymbolFromNode(infoView, href)
        || extractTokenSymbol(link || infoView, txt(infoView) || line, href);
      if (!title) continue;

      const pctMatch = line.match(/[+-](?:\d[\d,]*\.?\d*|\.\d+)%/);
      const ageSource = infoView ? txt(infoView) : '';
      const ageMatch = ageSource.match(/\b(\d+[smhdw])\b/) || line.match(/\b(\d+[smhdw])\b/);
      const multi = readTokenMultiMetrics(doc, row, link, href, chainHint, colMap);
      const mc = extractDomMarketCap(line, multi.mc);
      const value = pctMatch ? pctMatch[0] : (multi.pcts['24h'] || '');
      const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://gmgn.ai';
      const avatar = pickAvatarUrl(infoView, true) || pickAvatarUrl(link, true) || pickAvatarUrl(link?.parentElement, true) || pickAvatarUrl(row, true);
      const domLp = pickLaunchpadBadgeFromDom([infoView, link, link?.parentElement, row], baseOrigin, avatar);
      const domPrice = extractDomTokenPrice(row, multi.price, multi.priceNum);

      const item = {
        kind: 'token',
        title,
        avatar,
        age: ageMatch ? ageMatch[1] : '',
        mc,
        value,
        pct: '',
        down: Boolean(value && value.startsWith('-')),
        pctDown: false,
        href
      };
      if (domPrice.price) {
        item.price = domPrice.price;
        item.priceNum = domPrice.priceNum;
      }
      if (domLp.launchpad) item.launchpad = domLp.launchpad;
      if (domLp.launchpadIcon) item.launchpadIcon = domLp.launchpadIcon;
      out.push(attachItemMultiMetrics(item, multi, value, '24h'));
      if (out.length >= Math.max(120, cap * 2)) break;
    }
    return filterItemsByChain(out, chainHint).slice(0, cap);
  }

  function parseRecent24hPct(meta, domText = '') {
    if (meta && typeof meta === 'object') {
      const extracted = extractMultiWindowFromMeta(meta);
      if (extracted.pcts['24h']) return extracted.pcts['24h'];
    }
    const rawDom = String(domText || '');
    const domMatch = rawDom.match(/[+-](?:\d[\d,]*\.?\d*|\.\d+)%/);
    if (domMatch) {
      const n = parseFiniteNum(domMatch[0].slice(0, -1));
      if (Number.isFinite(n)) return domMatch[0];
    }
    return '';
  }

  function readRecent(doc, chainHint = '') {
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://gmgn.ai';
    const targetChain = normChainSlug(chainHint);
    const out = [];
    const seen = new Set();

    const addUniqueKey = (chain, addr) => {
      const ch = normChainSlug(chain || chainHint || '');
      const a = String(addr || '').trim();
      if (!a) return '';
      return ch + ':' + (/^0x/i.test(a) ? a.toLowerCase() : a);
    };
    const parseHref = href => {
      const m = String(href || '').match(/\/([a-z0-9_-]{2,16})\/token\/(?:[^/?#]+_)?([A-Za-z0-9]+)/i);
      return m ? { chain: normChainSlug(m[1]), addr: m[2] } : { chain: targetChain, addr: '' };
    };

    if (doc?.querySelectorAll) {
      const seenLinks = new Set();
      const recentLinks = [];
      const boxes = [...(doc.querySelectorAll('[data-sentry-component="RecentViewList"]') || [])];
      if (doc.matches?.('[data-sentry-component="RecentViewList"]') && !boxes.includes(doc)) boxes.unshift(doc);
      for (const box of boxes) {
        for (const a of box.querySelectorAll?.('a[href*="/token/"]') || []) {
          if (!seenLinks.has(a)) { seenLinks.add(a); recentLinks.push(a); }
        }
      }
      for (const link of recentLinks) {
        if (!isNodeVisible(link)) continue;
        const href = link.getAttribute?.('href') || '';
        if (!href) continue;
        const { chain, addr } = parseHref(href);
        if (targetChain && chain && chain !== targetChain) continue;
        const key = addr ? addUniqueKey(chain, addr) : href;
        if (seen.has(key)) continue;
        seen.add(key);

        const line = txt(link);
        const rawTitle = extractTokenSymbol(link, line, href);
        const title = (rawTitle.replace(/\s+(?:\$[\d.,]+(?:\s*(?:[KMBT](?![a-zA-Z])|[万亿]))?|[+-](?:\d[\d,]*\.?\d*|\.\d+)%).*$/i, '').trim() || rawTitle).slice(0, 64);
        if (!title) continue;

        let avatar = '';
        for (const img of link.querySelectorAll?.('img') || []) {
          const info = resolveImgInfo(img, baseOrigin);
          if (!info) continue;
          if (/\/emoji\/|\/static\/lpp\/|\/(?:chain|chains|network)s?\b|icon[-_](?:sol|bsc|eth|base|arb|tron|sui|ton|avax)/i.test(info.rawTarget)) continue;
          avatar = info.src;
          break;
        }
        if (!avatar) avatar = pickAvatarUrl(link, true);

        const multi = readTokenMultiMetrics(doc, link, link, href, chain || chainHint);
        const mc = extractDomMarketCap(line, multi.mc);
        const domPct = parseRecent24hPct(null, line);
        const value = domPct || multi.pcts['24h'] || '';
        const domLp = pickLaunchpadBadgeFromDom([link, link?.parentElement], baseOrigin, avatar);
        const domPrice = extractDomTokenPrice(link, multi.price, multi.priceNum);
        const item = {
          kind: 'token',
          title,
          avatar,
          age: '',
          mc,
          value,
          pct: '',
          down: Boolean(value && value.startsWith('-')),
          pctDown: false,
          href
        };
        if (domPrice.price) {
          item.price = domPrice.price;
          item.priceNum = domPrice.priceNum;
        }
        if (domLp.launchpad) item.launchpad = domLp.launchpad;
        if (domLp.launchpadIcon) item.launchpadIcon = domLp.launchpadIcon;
        out.push(attachItemMultiMetrics(item, multi, domPct, '24h'));
        if (out.length >= 60) break;
      }
    }

    let ls = null;
    try {
      ls = doc?.defaultView?.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null);
    } catch { ls = null; }

    if (ls && typeof ls.getItem === 'function') {
      const readJsonArr = key => {
        try {
          const raw = ls.getItem(key) || '';
          if (key === 'KEY_RECENT_VIEW_TOKENS') {
            if (raw === cachedRecentRaw) return cachedRecentArr;
            cachedRecentRaw = raw;
            if (!raw) { cachedRecentArr = []; return cachedRecentArr; }
            const parsed = JSON.parse(raw);
            cachedRecentArr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.value) ? parsed.value : []);
            return cachedRecentArr;
          }
          if (!raw) return [];
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
          if (Array.isArray(parsed?.value)) return parsed.value;
          return [];
        } catch {
          if (key === 'KEY_RECENT_VIEW_TOKENS') cachedRecentArr = [];
          return [];
        }
      };

      const { byKey: metaByKey, byAddr: metaByAddr } = readSearchAtomMaps(doc);
      const ssMap = readSessionMetricsMap(doc);

      for (const item of out) {
        const { chain, addr } = parseHref(item.href);
        if (!addr) continue;
        const ak = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
        const k = addUniqueKey(chain, addr);
        const meta = metaByKey.get(k) || metaByAddr.get(ak);
        if (meta) {
          if (!item.avatar && meta.logo) item.avatar = unwrapImgUrl(meta.logo, baseOrigin)?.src || '';
          if (!item.mc && meta.mcp != null) item.mc = formatCompactUsd(meta.mcp);
          if (!item.price) {
            const mp = extractPriceFromObj(meta);
            if (mp.price) { item.price = mp.price; item.priceNum = mp.priceNum; }
          }
          if (!item.launchpad) {
            const mlp = resolveLaunchpadMeta(meta, baseOrigin);
            if (mlp.launchpad) item.launchpad = mlp.launchpad;
            if (mlp.launchpadIcon && !item.launchpadIcon) item.launchpadIcon = mlp.launchpadIcon;
          }
          if (!item.value) {
            const pctStr = parseRecent24hPct(meta, '');
            if (pctStr) {
              item.value = pctStr;
              item.down = pctStr.startsWith('-');
            }
          }
        }
        const multi = readTokenMultiMetrics(doc, null, null, item.href, chain || chainHint);
        attachItemMultiMetrics(item, multi, item.value, '24h');
        if (!item.value && item.pcts?.['24h']) {
          item.value = item.pcts['24h'];
          item.down = item.value.startsWith('-');
        }
      }

      const recentArr = readJsonArr('KEY_RECENT_VIEW_TOKENS');
      for (const rec of recentArr) {
        if (out.length >= 60) break;
        const addr = String(rec?.address || rec?.addr || '').trim();
        if (!addr) continue;
        const rawRecChain = normChainSlug(rec?.chain || '');
        if (targetChain && rawRecChain && rawRecChain !== targetChain) continue;
        if (!rawRecChain && targetChain) {
          const isEvmAddr = /^0x[0-9a-f]{40}$/i.test(addr);
          if (targetChain === 'sol' && isEvmAddr) continue;
          if (/^(?:bsc|eth|base|arb)$/.test(targetChain) && !isEvmAddr) continue;
        }
        const ch = rawRecChain || targetChain || 'sol';
        const k = addUniqueKey(ch, addr);
        if (seen.has(k)) continue;
        seen.add(k);
        const ak = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
        const meta = metaByKey.get(k) || metaByAddr.get(ak) || null;
        const ssHit = ssMap[k] || Object.entries(ssMap).find(([sk]) => sk.endsWith(':' + ak))?.[1] || null;
        const href = '/' + ch + '/token/' + addr;
        const multi = readTokenMultiMetrics(doc, null, null, href, ch);
        if (rec && typeof rec === 'object') {
          const recMeta = extractMultiWindowFromMeta(rec);
          for (const p of SORT_PERIODS) {
            if (!(p in multi.pcts) && recMeta.pcts[p] && Number.isFinite(recMeta.pctNums[p])) {
              multi.pcts[p] = recMeta.pcts[p];
              multi.pctNums[p] = recMeta.pctNums[p];
              multi.hasMulti = true;
            }
          }
          if (!multi.mc && recMeta.mc) multi.mc = recMeta.mc;
        }
        const symRaw = compact(meta?.symbol || meta?.name || rec?.symbol || rec?.name || '');
        const title = symRaw ? symRaw.slice(0, 64) : (addr.slice(0, 6) + '…' + addr.slice(-4));
        const logoCand = meta?.logo || rec?.logo || '';
        const avatar = logoCand ? (unwrapImgUrl(logoCand, baseOrigin)?.src || '') : '';
        const mc = (meta?.mcp != null ? formatCompactUsd(meta.mcp) : '')
          || multi.mc
          || (ssHit?.mcp != null ? formatCompactUsd(ssHit.mcp) : '');
        const recPrice = extractPriceFromObj(meta || {});
        const recFallbackPrice = (!recPrice.price && rec) ? extractPriceFromObj(rec) : { price: '', priceNum: 0 };
        const ssPrice = (!recPrice.price && !recFallbackPrice.price && ssHit) ? extractPriceFromObj(ssHit) : { price: '', priceNum: 0 };
        const price = recPrice.price || multi.price || recFallbackPrice.price || ssPrice.price || '';
        const priceNum = recPrice.priceNum || multi.priceNum || recFallbackPrice.priceNum || ssPrice.priceNum || 0;
        const lpMeta = resolveLaunchpadMeta(meta || rec || {}, baseOrigin);
        const pctStr = parseRecent24hPct(meta, '') || multi.pcts['24h'] || parseRecent24hPct(rec, '');
        const item = {
          kind: 'token',
          title,
          avatar,
          age: '',
          mc,
          value: pctStr,
          pct: '',
          down: Boolean(pctStr && pctStr.startsWith('-')),
          pctDown: false,
          href
        };
        if (price) {
          item.price = price;
          item.priceNum = priceNum;
        }
        const recLp = lpMeta.launchpad || multi.launchpad || '';
        const recLpIcon = lpMeta.launchpadIcon || multi.launchpadIcon || '';
        if (recLp) item.launchpad = recLp;
        if (recLpIcon) item.launchpadIcon = recLpIcon;
        out.push(attachItemMultiMetrics(item, multi, pctStr, '24h'));
      }
    }

    return (targetChain && targetChain !== 'all') ? filterItemsByChain(out, targetChain) : out;
  }

  const TW_SAFE_TAGS = new Set(['DIV', 'SPAN', 'P', 'A', 'IMG', 'VIDEO', 'BLOCKQUOTE', 'STRONG', 'EM', 'B', 'I', 'BR', 'UL', 'OL', 'LI', 'SMALL', 'CODE']);
  const TW_DROP_TAGS = new Set(['SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'STYLE', 'NOSCRIPT', 'LINK', 'META', 'BASE', 'FORM', 'INPUT', 'TEXTAREA', 'SELECT', 'SVG', 'CANVAS', 'TEMPLATE']);

  function sanitizeTwitterHref(rawHref, baseOrigin = 'https://gmgn.ai') {
    const raw = String(rawHref || '').trim();
    if (!raw || raw.startsWith('#') || /^(?:javascript|vbscript|data|file):/i.test(raw)) return '';
    try {
      const origin = (baseOrigin && baseOrigin !== 'null') ? baseOrigin : 'https://gmgn.ai';
      const u = new URL(raw, origin);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      if (raw.startsWith('/') && !raw.startsWith('//')) return u.pathname + u.search + u.hash;
      if (u.origin === origin && /^\/[a-z0-9_-]{2,16}\/(?:token|address|wallet)\//i.test(u.pathname)) {
        return u.pathname + u.search + u.hash;
      }
      return u.href;
    } catch {
      return '';
    }
  }

  function escapeHtmlAttr(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function escapeHtmlText(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function sanitizeTwitterSubtreeToHtml(card, baseOrigin = 'https://gmgn.ai', opts = {}) {
    if (!card) return '';
    const skipEls = new Set((opts.skipEls || []).filter(Boolean));
    const chromeRe = opts.chromeRe || null;
    const maxLen = opts.maxLen || 8000;
    let totalLen = 0;

    const serializeNode = node => {
      if (!node || totalLen >= maxLen) return '';
      if (node.nodeType === 3) {
        const clean = String(node.nodeValue || '').replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, '');
        if (!clean) return '';
        const esc = escapeHtmlText(clean);
        totalLen += esc.length;
        return esc;
      }
      if (node.nodeType !== 1) return '';
      if (skipEls.has(node)) return '';
      const tag = String(node.tagName || '').toUpperCase();
      if (!tag || TW_DROP_TAGS.has(tag)) return '';
      if (node.hidden === true || node.hasAttribute?.('hidden') || node.getAttribute?.('aria-hidden') === 'true') return '';
      if (node.style?.display === 'none' || node.style?.visibility === 'hidden') return '';

      const isBtn = tag === 'BUTTON' || node.getAttribute?.('role') === 'button';
      if (isBtn) {
        const tc = compact(node.textContent || node.innerText);
        if (!tc || (chromeRe && chromeRe.test(tc)) || /^⚡?\s*[\d.]+\s*(?:SOL|BNB|ETH|SUI|TRX|LAVA)?$/i.test(tc)) return '';
      }

      if (tag === 'BR') {
        totalLen += 4;
        return '<br>';
      }

      if (tag === 'IMG') {
        const info = resolveImgInfo(node, baseOrigin);
        if (!info?.src) return '';
        if (/\/emoji\/|\/(?:chain|chains|network)s?\b|icon[-_](?:sol|bsc|eth|base|arb|tron|sui|ton|avax)/i.test(info.rawTarget || info.src)) return '';
        const out = '<img src="' + escapeHtmlAttr(info.src) + '" alt="" loading="lazy" referrerpolicy="no-referrer">';
        totalLen += out.length;
        return out;
      }

      if (tag === 'VIDEO') {
        const rawPoster = node.getAttribute?.('poster') || node.poster || '';
        const pInfo = rawPoster ? unwrapImgUrl(rawPoster, baseOrigin) : null;
        if (!pInfo?.src) return '';
        const out = '<div class="xxsb-tw-video-wrap"><img src="' + escapeHtmlAttr(pInfo.src) + '" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="xxsb-tw-play">▶</span></div>';
        totalLen += out.length;
        return out;
      }

      const kids = node.childNodes || [];
      let inner = '';
      if (kids.length) {
        for (const c of kids) {
          inner += serializeNode(c);
          if (totalLen >= maxLen) break;
        }
      } else if (node.textContent) {
        inner = escapeHtmlText(String(node.textContent).replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, ''));
        totalLen += inner.length;
      }

      if (!inner && tag !== 'A') return '';
      const outTag = TW_SAFE_TAGS.has(tag) ? tag.toLowerCase() : 'div';
      const attrsOut = [];
      const sentryComp = node.getAttribute?.('data-sentry-component') || '';
      const testId = node.getAttribute?.('data-testid') || '';
      if (sentryComp) attrsOut.push('data-sentry-component="' + escapeHtmlAttr(sentryComp) + '"');
      if (testId) attrsOut.push('data-testid="' + escapeHtmlAttr(testId) + '"');
      if (opts.quoteContainer && node === opts.quoteContainer) attrsOut.push('class="xxsb-tw-quote"');
      else if (opts.transBox && node === opts.transBox) attrsOut.push('class="xxsb-tw-trans"');
      else if (opts.linkCardSet?.has(node)) attrsOut.push('class="xxsb-tw-linkcard"');

      if (outTag === 'a') {
        const safeHref = sanitizeTwitterHref(node.getAttribute?.('href') || node.href || '', baseOrigin);
        if (!safeHref) return inner ? ('<span>' + inner + '</span>') : '';
        attrsOut.push('href="' + escapeHtmlAttr(safeHref) + '"');
        if (/^https?:\/\//i.test(safeHref)) {
          attrsOut.push('target="_blank" rel="noopener noreferrer"');
        }
      }
      const attrStr = attrsOut.length ? (' ' + attrsOut.join(' ')) : '';
      const openCloseLen = outTag.length * 2 + 5 + attrStr.length;
      totalLen += openCloseLen;
      return '<' + outTag + attrStr + '>' + inner + '</' + outTag + '>';
    };

    const children = card.childNodes || [];
    let html = '';
    for (const ch of children) {
      html += serializeNode(ch);
      if (totalLen >= maxLen) break;
    }
    return html.trim();
  }

  function decodeHtmlEntities(s) {
    return String(s || '')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  }

  function mountSanitizedNativeHtml(hostEl, html, newTab = false, baseOrigin = 'https://gmgn.ai') {
    if (!hostEl) return;
    hostEl.replaceChildren();
    const src = String(html || '').trim();
    if (!src) return;

    const VOID_TAGS = new Set(['br', 'img']);
    const stack = [hostEl];
    let dropDepth = 0;
    const tokenRe = /<(\/?)([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;
    let m;

    const parseAttrs = rawAttrs => {
      const out = {};
      const attrRe = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
      let am;
      while ((am = attrRe.exec(rawAttrs))) {
        const name = String(am[1] || '').toLowerCase();
        if (!name || name.startsWith('on') || name === 'style' || name === 'srcdoc' || name === 'formaction') continue;
        const val = decodeHtmlEntities(am[2] ?? am[3] ?? am[4] ?? '');
        out[name] = val;
      }
      return out;
    };

    while ((m = tokenRe.exec(src))) {
      if (m[4] !== undefined) {
        if (dropDepth > 0) continue;
        const text = decodeHtmlEntities(m[4]);
        if (text) stack[stack.length - 1].append(text);
        continue;
      }
      const isClose = m[1] === '/';
      const rawTag = String(m[2] || '').toLowerCase();
      const upperTag = rawTag.toUpperCase();
      if (isClose) {
        if (TW_DROP_TAGS.has(upperTag)) {
          if (dropDepth > 0) dropDepth--;
          continue;
        }
        if (dropDepth > 0) continue;
        for (let i = stack.length - 1; i >= 1; i--) {
          if (stack[i].tagName && stack[i].tagName.toLowerCase() === rawTag) {
            stack.length = i;
            break;
          }
        }
        continue;
      }

      if (TW_DROP_TAGS.has(upperTag)) {
        if (!m[3]?.trim().endsWith('/')) dropDepth++;
        continue;
      }
      if (dropDepth > 0) continue;

      const safeTag = TW_SAFE_TAGS.has(upperTag) ? rawTag : 'span';
      const attrs = parseAttrs(m[3] || '');
      const el = document.createElement(safeTag);

      if (attrs.class) el.className = attrs.class;
      if (attrs['data-sentry-component']) el.setAttribute('data-sentry-component', attrs['data-sentry-component']);
      if (attrs['data-testid']) el.setAttribute('data-testid', attrs['data-testid']);

      if (safeTag === 'img') {
        const info = unwrapImgUrl(attrs.src || '', baseOrigin);
        if (!info?.src) continue;
        el.setAttribute('src', info.src);
        el.src = info.src;
        el.alt = '';
        el.loading = 'lazy';
        el.referrerPolicy = 'no-referrer';
        el.onerror = () => el.remove();
        if (!el.className) el.className = 'sb-tw-media';
      } else if (safeTag === 'a') {
        const safeHref = sanitizeTwitterHref(attrs.href || '', baseOrigin);
        if (safeHref) {
          el.setAttribute('href', safeHref);
          el.href = safeHref;
          const isTok = /\/[a-z0-9_-]{2,16}\/(?:token|address|wallet)\//i.test(safeHref);
          if (isTok) {
            if (newTab) { el.target = '_blank'; el.rel = 'noopener noreferrer'; }
            el.addEventListener('click', e => triggerSpaNav(safeHref, e));
          } else {
            el.target = '_blank';
            el.rel = 'noopener noreferrer';
            el.addEventListener('click', e => e.stopPropagation());
          }
        }
      }

      stack[stack.length - 1].append(el);
      if (!VOID_TAGS.has(safeTag) && !String(m[3] || '').trim().endsWith('/')) {
        stack.push(el);
      }
    }
  }

  function appendHighlightedTweetText(parentEl, text, tokens = [], newTab = false) {
    if (!parentEl) return;
    parentEl.replaceChildren();
    const raw = String(text || '');
    if (!raw) return;
    const tokBySym = new Map();
    for (const t of Array.isArray(tokens) ? tokens : []) {
      const sym = String(t?.symbol || '').trim().replace(/^\$/, '').toUpperCase();
      if (sym && t?.href && !tokBySym.has(sym)) tokBySym.set(sym, t);
    }
    const re = /(\$[A-Za-z][A-Za-z0-9_]{0,19}|@[A-Za-z0-9_]{1,20}|https?:\/\/[^\s<>"')]+)/g;
    let lastIdx = 0;
    let match;
    while ((match = re.exec(raw))) {
      if (match.index > lastIdx) {
        parentEl.append(raw.slice(lastIdx, match.index));
      }
      const tok = match[1];
      if (tok.startsWith('$')) {
        const symKey = tok.slice(1).toUpperCase();
        const hit = tokBySym.get(symKey);
        if (hit?.href) {
          const a = document.createElement('a');
          a.className = 'xxsb-tw-cashtag';
          a.setAttribute('href', hit.href);
          a.href = hit.href;
          if (newTab) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
          a.textContent = tok;
          a.addEventListener('click', e => triggerSpaNav(hit.href, e));
          parentEl.append(a);
        } else {
          const sp = document.createElement('span');
          sp.className = 'xxsb-tw-cashtag';
          sp.textContent = tok;
          parentEl.append(sp);
        }
      } else if (tok.startsWith('@')) {
        const handleClean = tok.slice(1);
        const a = document.createElement('a');
        a.className = 'xxsb-tw-mention';
        a.setAttribute('href', 'https://x.com/' + handleClean);
        a.href = 'https://x.com/' + handleClean;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = tok;
        a.addEventListener('click', e => e.stopPropagation());
        parentEl.append(a);
      } else {
        const safeUrl = sanitizeTwitterHref(tok);
        if (safeUrl) {
          const a = document.createElement('a');
          a.className = 'xxsb-tw-url';
          a.setAttribute('href', safeUrl);
          a.href = safeUrl;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = tok.replace(/^https?:\/\/(?:www\.)?/i, '').slice(0, 44);
          a.title = safeUrl;
          a.addEventListener('click', e => e.stopPropagation());
          parentEl.append(a);
        } else {
          parentEl.append(tok);
        }
      }
      lastIdx = match.index + tok.length;
    }
    if (lastIdx < raw.length) {
      parentEl.append(raw.slice(lastIdx));
    }
  }

  function readTwitter(rootDoc, chainHint = 'sol', maxItems = 300) {
    if (!rootDoc?.querySelectorAll) return [];
    const twCap = Math.max(1, Number(maxItems) || 300);
    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://gmgn.ai';
    const ACTION_RE = /^(发推|回复|转推|引用|关注|取关|修改简介|修改头像|修改横幅|置顶|删除推文|Tweet|Reply|Repost|Retweet|Quote|Follow|Unfollow|Update\s*Bio|Avatar|Banner|Pin)$/i;
    const ACTION_INLINE_RE = /(?:^|[\s·•|｜/])(发推|回复|转推|引用|关注|取关|修改简介|修改头像|修改横幅|置顶|删除推文|Tweet|Reply|Repost|Retweet|Quote|Follow|Unfollow|Update\s*Bio|Avatar|Banner|Pin)(?=$|[\s·•|｜/])/i;
    const CHROME_RE = /^(?:快捷买入|一键买入|买入|翻译|原文|查看原文|展开|收起|自动狙击|复制|分享|关注|已关注|Quick\s*Buy|Buy|Translate|View|View\s*original|Original|Follow|Following|Subscribe|SnipeX)$/i;
    const AGO_RE = /(?:^|[\s·•|｜/])(\d+\s*(?:[smhdw](?:前|\s*[Aa][Gg][Oo])?|(?:秒|分|分钟|小时|天)(?:前|\s*[Aa][Gg][Oo])?)|刚刚|[Jj]ust\s*[Nn]ow|\d{2}-\d{2}\s+\d{2}:\d{2})(?=$|[\s·•|｜/])/;
    const AGO_LINE_RE = /^(?:\d+\s*(?:[smhdw](?:前|\s*[Aa][Gg][Oo])?|(?:秒|分|分钟|小时|天)(?:前|\s*[Aa][Gg][Oo])?)|刚刚|[Jj]ust\s*[Nn]ow|\d{2}-\d{2}\s+\d{2}:\d{2})$/;
    const FOLLOWER_RE = /^\d+(?:[.,]\d+)?\s*[KMBT万亿]?\s*(?:粉丝|followers?)$/i;
    const TRANS_CHROME_RE = /^(?:原文|查看原文|隐藏翻译|收起|展开|翻译|Translate|View\s*original|Original|Show\s*original)$/i;
    const BLOCK_TAGS = new Set(['DIV', 'P', 'LI', 'BLOCKQUOTE', 'SECTION', 'ARTICLE']);
    const SKIP_TAGS = new Set(['SVG', 'STYLE', 'SCRIPT', 'NOSCRIPT']);

    const xRoot = getXRoot(rootDoc);
    if (!xRoot && rootDoc.querySelector?.('[data-sentry-component="WalletTrack"], [data-testid="follow-tracking-row-maker"]')) {
      return [];
    }
    const searchRoot = xRoot || rootDoc;

    const isUnsafeCard = el => !el
      || el.closest?.('[data-sentry-component="WalletTrack"], [data-sentry-component="TrackerListItem"], header, nav, [role="dialog"]')
      || Boolean(el.querySelector?.('[data-sentry-component="WalletTrack"], [data-sentry-component="TrackerListItem"], [data-testid="follow-tracking-row-maker"]'));

    const isInvalidAuthor = s => !s
      || /^\d+(?:[.,]\d+)?$/.test(s)
      || AGO_LINE_RE.test(s)
      || FOLLOWER_RE.test(s)
      || /^@[A-Za-z0-9_]{1,20}$/.test(s)
      || CHROME_RE.test(s);

    const extractRichText = (rootEl, opts = {}) => {
      if (!rootEl) return '';
      const { skipEls = [], stripTransChrome = false } = opts;
      const skipSet = new Set(skipEls.filter(Boolean));
      let out = '';
      let prevDataWord = false;

      const appendPiece = (piece, isWordSpan = false) => {
        const clean = String(piece || '').replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, '');
        if (!clean) return;
        if (isWordSpan && prevDataWord && out && !/\s$/.test(out) && !/^[\s,.;:!?%)\]}>’”'"\/]/.test(clean)) {
          out += ' ';
        }
        out += clean;
        prevDataWord = isWordSpan && !/\s$/.test(clean);
      };

      const walk = node => {
        if (!node) return;
        if (node.nodeType === 3) {
          const v = String(node.nodeValue || '').replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, '');
          if (v) {
            out += v;
            prevDataWord = false;
          }
          return;
        }
        if (node.nodeType !== 1) return;
        if (skipSet.has(node)) return;
        const tag = (node.tagName || '').toUpperCase();
        if (SKIP_TAGS.has(tag)) return;
        if (node.hidden === true || node.hasAttribute?.('hidden') || node.getAttribute?.('aria-hidden') === 'true') return;
        if (node.style?.display === 'none' || node.style?.visibility === 'hidden') return;

        const isBtn = tag === 'BUTTON' || node.getAttribute?.('role') === 'button';
        if (stripTransChrome) {
          const tc = compact(node.textContent || node.innerText);
          if (isBtn && (!tc || TRANS_CHROME_RE.test(tc))) return;
          if (!node.children?.length && TRANS_CHROME_RE.test(tc)) return;
        } else if (isBtn) {
          const tc = compact(node.textContent || node.innerText);
          if (CHROME_RE.test(tc) || /^⚡?\s*[\d.]+\s*(?:SOL|BNB|ETH|SUI|TRX|LAVA)?$/i.test(tc)) return;
        }

        if (tag === 'BR') {
          if (out && !out.endsWith('\n')) out += '\n';
          prevDataWord = false;
          return;
        }

        const isBlock = BLOCK_TAGS.has(tag) && node !== rootEl;
        if (isBlock && out && !/\n$/.test(out)) {
          out += '\n';
          prevDataWord = false;
        }

        const isWord = Boolean(node.hasAttribute?.('data-word'));
        const kids = node.childNodes || [];
        if (kids.length) {
          if (isWord && kids.length === 1 && kids[0].nodeType === 3) {
            appendPiece(kids[0].nodeValue, true);
          } else {
            for (const c of kids) walk(c);
            if (isWord && out && !/\s$/.test(out)) prevDataWord = true;
          }
        } else {
          const leaf = node.textContent || node.innerText || '';
          if (leaf) appendPiece(leaf, isWord);
        }

        if (isBlock && out && !/\n$/.test(out)) {
          out += '\n';
          prevDataWord = false;
        }
      };

      walk(rootEl);
      let res = out
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n[ \t]+/g, '\n')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      if (stripTransChrome) {
        res = res
          .replace(/^(?:原文|查看原文|View\s*original|Original)\s*[:：]?\s*/i, '')
          .replace(/\s*(?:原文|查看原文|View\s*original|Original)$/i, '')
          .trim();
      }
      return res;
    };

    const isLikelyTweetCard = el => {
      if (isUnsafeCard(el) || !isNodeVisible(el)) return false;
      const t = el.textContent || '';
      if (!/@[A-Za-z0-9_]{1,20}/.test(t)) return false;
      return Boolean(
        el.querySelector?.('a[href*="/status/"], a[href*="/token/"]')
        || AGO_RE.test(t)
        || ACTION_INLINE_RE.test(t)
        || /\b0x[a-fA-F0-9]{40}\b|\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/.test(t)
      );
    };

    let cards = [...(searchRoot.querySelectorAll?.('[data-sentry-component="XItemCard"], [data-sentry-component="XItemCardComponent"]') || [])]
      .filter(el => isNodeVisible(el) && !isUnsafeCard(el));
    const explicitXCards = cards.length > 0;
    if (cards.length) {
      cards = cards.filter(el => !cards.some(other => other !== el && other.contains?.(el)));
    } else {
      cards = [...(searchRoot.querySelectorAll?.('[data-recycler-key], article, [role="article"]') || [])].filter(isLikelyTweetCard);
      if (cards.length) {
        cards = cards.filter(el => !cards.some(other => other !== el && other.contains?.(el)));
      } else {
        const withinFallbackHeight = el => {
          if (typeof el.getBoundingClientRect !== 'function') return true;
          try { return (el.getBoundingClientRect()?.height || 0) <= 420; } catch { return true; }
        };
        const all = [...(searchRoot.querySelectorAll?.('div') || [])].filter(el => {
          const t = el.textContent || '';
          return t.length > 15 && t.length < 2400 && withinFallbackHeight(el) && isLikelyTweetCard(el) && el.querySelector?.('img');
        });
        const seeds = all.filter(el => !all.some(other => other !== el && el.contains?.(other)));
        const climbed = [];
        for (const seed of seeds) {
          let cur = seed;
          while (cur.parentElement && cur.parentElement.tagName === 'DIV') {
            const p = cur.parentElement;
            if (isUnsafeCard(p)) break;
            if ((p.textContent || '').length > 2400) break;
            if (!withinFallbackHeight(p)) break;
            const tweetChildren = [...(p.children || [])].filter(ch => ch !== cur && isLikelyTweetCard(ch));
            if (tweetChildren.length >= 1) break;
            cur = p;
          }
          if (!climbed.includes(cur)) climbed.push(cur);
        }
        cards = climbed.filter(el => !climbed.some(other => other !== el && el.contains?.(other)));
      }
    }

    return cards.slice(0, twCap).map(card => {
      const collapsibles = [...(card.querySelectorAll?.('[data-sentry-component="CollapsibleText"]') || [])]
        .filter(c => isNodeVisible(c));
      const mainCollapsible = collapsibles[0] || null;
      const quoteCollapsible = collapsibles[1] || null;

      let quoteContainer = null;
      if (quoteCollapsible) {
        let cur = quoteCollapsible.parentElement;
        while (cur && cur !== card) {
          if (mainCollapsible && cur.contains?.(mainCollapsible)) break;
          quoteContainer = cur;
          cur = cur.parentElement;
        }
      }

      const firstTitle = card.querySelector?.('[data-sentry-component="XTitleView"]') || null;
      const titleView = (firstTitle && (!quoteContainer || !quoteContainer.contains?.(firstTitle))) ? firstTitle : null;
      const headerRoot = titleView || card;

      const handleLink = [...(headerRoot.querySelectorAll?.('a[href*="x.com/"], a[href*="twitter.com/"]') || [])]
        .find(a => (!quoteContainer || !quoteContainer.contains?.(a))
          && !a.closest?.('[data-sentry-component="CollapsibleText"]')
          && /@[A-Za-z0-9_]{1,20}/.test(a.textContent || ''))
        || [...(headerRoot.querySelectorAll?.('a[href*="x.com/"], a[href*="twitter.com/"]') || [])]
          .find(a => (!quoteContainer || !quoteContainer.contains?.(a))
            && !a.closest?.('[data-sentry-component="CollapsibleText"]')
            && /^https?:\/\/(?:x|twitter)\.com\/[A-Za-z0-9_]{1,20}\/?$/i.test(a.getAttribute?.('href') || ''));

      let handle = '';
      if (handleLink) {
        const hm = compact(handleLink.textContent || handleLink.innerText).match(/(@[A-Za-z0-9_]{1,20})\b/);
        if (hm) handle = hm[1];
        else {
          const um = (handleLink.getAttribute?.('href') || '').match(/^https?:\/\/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,20})/i);
          if (um && !/^(?:i|home|explore|search)$/i.test(um[1])) handle = '@' + um[1];
        }
      }
      if (!handle) {
        for (const sp of headerRoot.querySelectorAll?.('span, a, div') || []) {
          if (quoteContainer && quoteContainer.contains?.(sp)) continue;
          if (sp.closest?.('[data-sentry-component="CollapsibleText"], [data-sentry-component="XFollowerCountText"]') || sp.querySelector?.('span, div')) continue;
          const st = compact(sp.textContent || sp.innerText);
          if (/^@[A-Za-z0-9_]{1,20}$/.test(st)) { handle = st; break; }
        }
      }

      const rawText = String(card.innerText || card.textContent || '');
      const lines = rawText.split(/\n+/).map(compact).filter(Boolean);
      const handleLineIdx = lines.findIndex(l => /@[A-Za-z0-9_]{1,20}\b/.test(l));
      if (!handle && handleLineIdx >= 0) {
        const hm = lines[handleLineIdx].match(/(@[A-Za-z0-9_]{1,20})\b/);
        if (hm) handle = hm[1];
      }

      let author = '';
      if (titleView) {
        for (const sp of titleView.querySelectorAll?.('span') || []) {
          if (sp.closest?.('a, button, [role="button"], [data-sentry-component="XFollowerCountText"]') || sp.querySelector?.('span')) continue;
          const t = compact(sp.textContent || sp.innerText);
          if (!isInvalidAuthor(t)) { author = t; break; }
        }
      }
      if (!handle && !(explicitXCards && author)) return null;
      if (!author && handleLineIdx >= 0) {
        const hLine = lines[handleLineIdx];
        const hm = hLine.match(/(@[A-Za-z0-9_]{1,20})\b/);
        const beforeHandle = hm ? compact(hLine.slice(0, hm.index)) : '';
        if (beforeHandle && !isInvalidAuthor(beforeHandle)) {
          author = beforeHandle;
        } else {
          for (let i = handleLineIdx - 1; i >= Math.max(0, handleLineIdx - 3); i--) {
            if (!isInvalidAuthor(lines[i]) && !ACTION_RE.test(lines[i])) {
              author = lines[i];
              break;
            }
          }
        }
      }
      if (!author) author = handle;

      let ago = '';
      if (titleView) {
        for (const sp of titleView.querySelectorAll?.('span') || []) {
          if (sp.closest?.('a, button, [role="button"], [data-sentry-component="XFollowerCountText"]') || sp.querySelector?.('span')) continue;
          const t = compact(sp.textContent || sp.innerText);
          if (AGO_LINE_RE.test(t)) { ago = t; break; }
        }
      }
      if (!ago) {
        const headText = titleView ? compact(titleView.innerText || titleView.textContent) : rawText;
        ago = (headText.match(AGO_RE)?.[1] || rawText.match(AGO_RE)?.[1] || '').trim();
      }

      let twTsMs = null;
      let twTime = '';
      const timeEl = [...(headerRoot.querySelectorAll?.('time[datetime], [data-ts], [data-time], [data-timestamp]') || [])]
        .find(el => !quoteContainer || !quoteContainer.contains?.(el));
      if (timeEl) {
        const rawTs = timeEl.getAttribute?.('datetime')
          || timeEl.getAttribute?.('data-ts')
          || timeEl.dataset?.ts
          || timeEl.getAttribute?.('data-time')
          || timeEl.dataset?.time
          || timeEl.getAttribute?.('data-timestamp')
          || '';
        const parsedMs = parseAbsoluteTsMs(rawTs);
        if (parsedMs !== null) {
          twTsMs = parsedMs;
          twTime = formatTs(String(parsedMs));
        }
      }
      if (!twTime && ago && parseAbsoluteTsMs(ago) !== null) {
        twTime = ago;
      }

      let action = '';
      for (const el of headerRoot.querySelectorAll?.('span, div') || []) {
        if (quoteContainer && quoteContainer.contains?.(el)) continue;
        if (el.closest?.('button, [role="button"], [data-sentry-component="CollapsibleText"], [data-sentry-component="XFollowerCountText"], a[href*="/token/"]')) continue;
        if (el.querySelector?.('button, [role="button"], svg[data-icon*="Follow"]')) continue;
        const t = compact(el.textContent || el.innerText);
        if (t && ACTION_RE.test(t)) { action = t; break; }
      }
      if (!action && !mainCollapsible) {
        const headerLines = lines.filter(l => !CHROME_RE.test(l) && !FOLLOWER_RE.test(l));
        action = headerLines.find(l => ACTION_RE.test(l))
          || (compact(headerLines.join(' ')).match(ACTION_INLINE_RE)?.[1] || '');
      }

      const mainSafe = mainCollapsible?.querySelector?.('[data-sentry-element="SafeHtml"]')
        || (!mainCollapsible ? card.querySelector?.('[data-sentry-element="SafeHtml"]') : null);

      const translateIcons = [...(card.querySelectorAll?.('svg[data-icon*="Translate"], span[data-icon*="Translate"], img[data-icon*="Translate"]') || [])]
        .filter(ic => !quoteContainer || !quoteContainer.contains?.(ic));
      let transBox = null;
      let translation = '';
      if (translateIcons.length) {
        const tIcon = translateIcons[0];
        let cur = tIcon.parentElement;
        while (cur && cur !== card && cur !== mainCollapsible) {
          if (mainSafe && cur.contains?.(mainSafe)) break;
          if (mainCollapsible && cur.contains?.(mainCollapsible)) break;
          if (titleView && cur.contains?.(titleView)) break;
          if (quoteCollapsible && cur.contains?.(quoteCollapsible)) break;
          transBox = cur;
          cur = cur.parentElement;
        }
        if (transBox) {
          translation = extractRichText(transBox, { stripTransChrome: true });
        }
        if (!translation) {
          const parentHost = (transBox && transBox.parentElement) || tIcon.parentElement;
          if (parentHost && parentHost !== card) {
            translation = extractRichText(parentHost, {
              skipEls: [mainSafe, titleView, quoteContainer, quoteCollapsible],
              stripTransChrome: true
            });
          }
        }
        translation = translation.slice(0, 400);
      }

      let fullBody = '';
      if (mainCollapsible || mainSafe) {
        fullBody = mainSafe
          ? extractRichText(mainSafe)
          : extractRichText(mainCollapsible, { skipEls: [transBox, ...translateIcons] });
      } else {
        const bodyLines = [];
        for (let i = 0; i < lines.length; i++) {
          const l = lines[i];
          if (i === handleLineIdx || (i === handleLineIdx - 1 && (l === author || /^\d{1,3}$/.test(l)))) continue;
          if (ACTION_RE.test(l) || CHROME_RE.test(l) || AGO_LINE_RE.test(l) || FOLLOWER_RE.test(l)) continue;
          if (/^⚡?\s*[\d.]+\s*(?:SOL|BNB|ETH|SUI|TRX|LAVA)?$/i.test(l)) continue;
          bodyLines.push(l);
        }
        fullBody = bodyLines.join(' ');
      }
      const body = fullBody.slice(0, 400);

      let quote = null;
      let fullQuoteText = '';
      if (quoteCollapsible || quoteContainer) {
        const qSafe = quoteCollapsible?.querySelector?.('[data-sentry-element="SafeHtml"]') || null;
        fullQuoteText = quoteCollapsible
          ? extractRichText(qSafe || quoteCollapsible)
          : extractRichText(quoteContainer, { skipEls: [quoteContainer.querySelector?.('[data-sentry-component="XTitleView"]')] });
        let qAuthor = '';
        let qHandle = '';
        let qAvatar = '';
        if (quoteContainer) {
          const qTitle = quoteContainer.querySelector?.('[data-sentry-component="XTitleView"]') || null;
          if (qTitle) {
            qAvatar = pickAvatarUrl(qTitle, true);
            for (const sp of qTitle.querySelectorAll?.('span') || []) {
              if (sp.closest?.('a, button, [role="button"], [data-sentry-component="XFollowerCountText"]') || sp.querySelector?.('span')) continue;
              const t = compact(sp.textContent || sp.innerText);
              if (/^@[A-Za-z0-9_]{1,20}$/.test(t) && !qHandle) { qHandle = t; continue; }
              if (!isInvalidAuthor(t) && !qAuthor) qAuthor = t;
            }
          }
          if (!qAuthor) {
            for (const el of quoteContainer.querySelectorAll?.('span, a') || []) {
              if (quoteCollapsible?.contains?.(el) || el.closest?.('button, [role="button"], [data-sentry-component="XFollowerCountText"]')) continue;
              const t = compact(el.textContent || el.innerText);
              if (/^@[A-Za-z0-9_]{1,20}$/.test(t) && !qHandle) { qHandle = t; continue; }
              if (t && !AGO_LINE_RE.test(t) && !FOLLOWER_RE.test(t) && !/^\d+$/.test(t) && !CHROME_RE.test(t)) {
                qAuthor = t;
                break;
              }
            }
          }
        }
        const qImages = [];
        const seenQImg = new Set();
        for (const img of quoteContainer?.querySelectorAll?.('img') || []) {
          if (img.closest?.('[data-sentry-component="XTitleView"]')) continue;
          const info = resolveImgInfo(img, baseOrigin);
          if (!info?.src || info.src === qAvatar || /profile_images\/|\/emoji\//i.test(info.rawTarget)) continue;
          if (!seenQImg.has(info.src)) {
            seenQImg.add(info.src);
            qImages.push(info.src);
            if (qImages.length >= 4) break;
          }
        }
        if (fullQuoteText || qImages.length) {
          quote = { author: qAuthor, text: fullQuoteText.slice(0, 240) };
          if (qHandle) quote.handle = qHandle;
          if (qAvatar) quote.avatar = qAvatar;
          if (qImages.length) quote.images = qImages;
        }
      }

      const verified = Boolean(headerRoot.querySelector?.('[data-icon*="Verify"], [data-icon*="Verified"], [data-icon*="verify"], [data-icon*="verified"], [aria-label*="Verified"], [aria-label*="verified"], [data-testid*="verified"], [data-testid*="Verified"]'));

      let authorAvatar = titleView ? pickAvatarUrl(titleView, true) : '';
      if (!authorAvatar) {
        for (const img of card.querySelectorAll?.('img') || []) {
          if (img.closest?.('[data-sentry-component="CollapsibleText"], a[href*="/token/"]')) continue;
          if (quoteContainer && quoteContainer.contains?.(img)) continue;
          const info = resolveImgInfo(img, baseOrigin);
          if (!info) continue;
          if (/\/emoji\/|twimg\.com\/(?:media|tweet_video_thumb|ext_tw_video_thumb)/i.test(info.rawTarget)) continue;
          const w = img.naturalWidth || img.width || parseFloat(img.getAttribute?.('width') || '0');
          if ((w > 0 && w <= 15) || /\/(?:chain|chains|network)s?\b|icon[-_](?:sol|bsc|eth|base|arb|tron|sui|ton|avax)/i.test(info.rawTarget)) continue;
          authorAvatar = info.src;
          break;
        }
      }
      const authorRaw = unwrapImgUrl(authorAvatar, baseOrigin)?.rawTarget || authorAvatar;

      let linkCard = null;
      const linkCardEls = new Set();
      for (const a of card.querySelectorAll?.('a[href^="http"]') || []) {
        if (titleView && titleView.contains?.(a)) continue;
        if (quoteContainer && quoteContainer.contains?.(a)) continue;
        if (a.closest?.('[data-sentry-component="WalletTrack"], [data-sentry-component="TrackerListItem"]')) continue;
        const hrefRaw = String(a.getAttribute?.('href') || '').trim();
        if (!hrefRaw || /\/token\//i.test(hrefRaw)) continue;
        if (/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\//i.test(hrefRaw)) continue;
        const safeUrl = sanitizeTwitterHref(hrefRaw, baseOrigin);
        if (!safeUrl) continue;
        const cardHost = a.closest?.('[data-testid="card.wrapper"], [data-sentry-component*="Card"], [data-sentry-component*="Link"], [data-sentry-component*="card"], [data-sentry-component*="link"]') || a;
        const hasCardImg = Boolean(cardHost.querySelector?.('img'));
        const cardLines = String(cardHost.innerText || cardHost.textContent || '').split(/\n+/).map(compact).filter(Boolean);
        const looksLikeCard = Boolean(
          cardHost !== a
          || hasCardImg
          || cardLines.length >= 2
          || a.getAttribute?.('data-testid') === 'card.wrapper'
        );
        if (!looksLikeCard) continue;
        let domain = '';
        try { domain = new URL(safeUrl).hostname.replace(/^www\./i, ''); } catch {}
        let cardImg = '';
        for (const img of cardHost.querySelectorAll?.('img') || []) {
          const info = resolveImgInfo(img, baseOrigin);
          if (info?.src && info.src !== authorAvatar && !/\/emoji\//i.test(info.rawTarget)) {
            cardImg = info.src;
            break;
          }
        }
        const titleCand = compact(cardHost.querySelector?.('[data-testid*="title"], [data-testid*="Title"], h3, h4, strong')?.textContent || cardLines[0] || '');
        const descCand = compact(cardHost.querySelector?.('[data-testid*="desc"], [data-testid*="Desc"], p')?.textContent || (cardLines.length > 1 ? cardLines[1] : ''));
        linkCard = {
          url: safeUrl,
          domain,
          title: (titleCand && titleCand !== domain ? titleCand : (domain || safeUrl)).slice(0, 120),
          description: (descCand && descCand !== titleCand ? descCand : '').slice(0, 180),
          image: cardImg
        };
        linkCardEls.add(cardHost);
        break;
      }

      const images = [];
      const seenImg = new Set();
      for (const img of card.querySelectorAll?.('img') || []) {
        if (img.closest?.('[data-sentry-component="XTitleView"], [data-sentry-component="WalletTrack"], [data-sentry-component="TrackerListItem"], a[href*="/token/"]')) continue;
        if (quoteContainer && quoteContainer.contains?.(img)) continue;
        if (linkCard && [...linkCardEls].some(el => el.contains?.(img))) continue;
        const info = resolveImgInfo(img, baseOrigin);
        if (!info) continue;
        if (info.src === authorAvatar || info.rawTarget === authorRaw) continue;
        if (/profile_images\/|\/emoji\//i.test(info.rawTarget)) continue;
        const w = img.naturalWidth || img.width || parseFloat(img.getAttribute?.('width') || '0');
        if (w > 44 || /twimg\.com\/(?:media|tweet_video_thumb|ext_tw_video_thumb)/i.test(info.rawTarget) || w === 0) {
          if (!seenImg.has(info.src)) {
            seenImg.add(info.src);
            images.push(info.src);
            if (images.length >= 4) break;
          }
        }
      }

      let video = null;
      const vidEl = [...(card.querySelectorAll?.('video') || [])].find(v => !quoteContainer || !quoteContainer.contains?.(v));
      if (vidEl) {
        const posterInfo = unwrapImgUrl(vidEl.getAttribute?.('poster') || vidEl.poster || '', baseOrigin);
        const srcSafe = sanitizeTwitterHref(vidEl.getAttribute?.('src') || vidEl.src || '', baseOrigin);
        if (posterInfo?.src || srcSafe) {
          video = { poster: posterInfo?.src || images[0] || '', url: srcSafe || '' };
        }
      }
      const mediaUrl = images[0] || video?.poster || '';

      const tokens = [];
      const seenCa = new Set();
      for (const a of card.querySelectorAll?.('a[href*="/token/"]') || []) {
        if (a.closest?.('[data-sentry-component="WalletTrack"], [data-sentry-component="TrackerListItem"], [data-testid="follow-tracking-row-maker"]')) continue;
        const href = a.getAttribute?.('href') || '';
        const ca = href.match(/\/token\/([A-Za-z0-9]+)/i)?.[1] || href;
        const key = /^0x/i.test(ca) ? ca.toLowerCase() : ca;
        if (seenCa.has(key)) continue;
        seenCa.add(key);
        tokens.push({
          symbol: extractTokenSymbol(a, '', href),
          href,
          avatar: pickAvatarUrl(a, true)
        });
        if (tokens.length >= 3) break;
      }

      const caSource = [fullBody, fullQuoteText].filter(Boolean).join(' ');
      if (tokens.length < 3 && caSource) {
        const evmCas = caSource.match(/\b0x[a-fA-F0-9]{40}\b/g) || [];
        for (const ca of evmCas) {
          const key = ca.toLowerCase();
          if (seenCa.has(key)) continue;
          seenCa.add(key);
          tokens.push({ symbol: ca.slice(0, 5) + '…' + ca.slice(-4), href: '/' + (chainHint || 'bsc') + '/token/' + ca, avatar: '' });
          if (tokens.length >= 3) break;
        }
      }
      if (tokens.length < 3 && caSource) {
        for (const m of caSource.matchAll(/\b([1-9A-HJ-NP-Za-km-z]{32,44})\b/g)) {
          const ca = m[1];
          const prefix = caSource.slice(Math.max(0, m.index - 12), m.index);
          if (/\/(?:status|token|address)\/$/i.test(prefix) || seenCa.has(ca)) continue;
          seenCa.add(ca);
          tokens.push({ symbol: ca.slice(0, 4) + '…' + ca.slice(-4), href: '/' + (chainHint || 'sol') + '/token/' + ca, avatar: '' });
          if (tokens.length >= 3) break;
        }
      }

      const statusLink = [...(card.querySelectorAll?.('a[href*="/status/"]') || [])]
        .find(a => (!quoteContainer || !quoteContainer.contains?.(a)) && /x\.com|twitter\.com/i.test(a.getAttribute?.('href') || ''))
        || (quoteContainer ? null : card.querySelector?.('a[href*="/status/"]'));
      const anyXLink = [...(card.querySelectorAll?.('a[href*="x.com/"], a[href*="twitter.com/"]') || [])]
        .find(a => !quoteContainer || !quoteContainer.contains?.(a))
        || (quoteContainer ? null : card.querySelector?.('a[href*="x.com/"], a[href*="twitter.com/"]'));
      const tweetUrl = statusLink?.getAttribute?.('href')
        || handleLink?.getAttribute?.('href')
        || anyXLink?.getAttribute?.('href')
        || (handle ? ('https://x.com/' + handle.replace(/^@/, '')) : '');
      const docId = String(card.getAttribute?.('data-tweet-id') || card.getAttribute?.('data-message-id') || '').trim();

      const hasRichDom = Boolean(
        linkCard
        || video
        || images.length > 0
        || quoteContainer
        || transBox
        || mainSafe
        || card.querySelector?.('a[href*="/token/"], video, blockquote, [data-testid="card.wrapper"]')
      );
      const nativeCardHtml = hasRichDom
        ? sanitizeTwitterSubtreeToHtml(card, baseOrigin, {
          skipEls: [titleView],
          chromeRe: CHROME_RE,
          quoteContainer,
          transBox,
          linkCardSet: linkCardEls
        })
        : '';

      const twObj = {
        kind: 'twitter',
        author,
        handle,
        authorAvatar,
        ago,
        action,
        body,
        translation,
        quote,
        mediaUrl,
        tokens,
        tweetUrl,
        href: tokens[0]?.href || ''
      };
      if (verified) twObj.verified = true;
      if (images.length) twObj.images = images;
      if (video) twObj.video = video;
      if (linkCard) twObj.linkCard = linkCard;
      if (nativeCardHtml) twObj.nativeCardHtml = nativeCardHtml;
      if (docId) twObj.docId = docId;
      if (twTime) twObj.time = twTime;
      if (twTsMs !== null) twObj.ts = twTsMs;
      return twObj;
    }).filter(Boolean);
  }

  function getStreamItemKey(item) {
    if (!item || typeof item !== 'object') return '';
    if (item.kind === 'twitter') {
      const m = String(item.tweetUrl || '').match(/\/status\/(\d+)/i);
      if (m) return 'tw:status:' + m[1];
      if (item.docId) return 'tw:id:' + String(item.docId);
      return 'tw:'
        + String(item.handle || item.author || '').toLowerCase() + '|'
        + String(item.action || '') + '|'
        + String(item.body || '').slice(0, 80) + '|'
        + String(item.quote?.text || '').slice(0, 40);
    }
    if (item.kind === 'track') {
      if (item.txHash) {
        const normHex = v => String(v || '').replace(/(^|\/)(0x[0-9a-z]+)/gi, (_, p, a) => p + a.toLowerCase());
        return 'tr:tx:' + [
          normHex(item.txHash),
          normHex(item.makerHref || item.walletAddress || item.maker || ''),
          normHex(item.href || '')
        ].join('|');
      }
      return 'tr:' + [
        item.time || '',
        item.makerHref || item.maker || '',
        item.dir || '',
        item.amount || '',
        item.symbol || '',
        item.href || ''
      ].join('|');
    }
    return 'tok:' + String(item.href || item.title || '');
  }

  function getTrackReconcileSig(item) {
    if (!item || item.kind !== 'track') return '';
    return [
      item.makerHref || item.walletAddress || '',
      resolveTrackActionKey(item) || item.dir || '',
      item.href || '',
      item.amount || ''
    ].join('|');
  }

  function mergeOlderItems(prevItems, olderItems, maxLen = 300, opts = null) {
    const scopeChain = normChainSlug(typeof opts === 'string' ? opts : (opts?.chain || ''));
    const rawPrev = Array.isArray(prevItems) ? prevItems : [];
    const rawOlder = Array.isArray(olderItems) ? olderItems : [];
    const prev = (scopeChain && scopeChain !== 'all') ? filterItemsByChain(rawPrev, scopeChain) : rawPrev;
    const older = (scopeChain && scopeChain !== 'all') ? filterItemsByChain(rawOlder, scopeChain) : rawOlder;
    const cap = maxLen == null ? 300 : Math.max(0, Number(maxLen) || 0);
    if (!cap) return { items: [], addedCount: 0, newKeys: [] };

    const items = [];
    const seen = new Set();

    for (const it of prev) {
      if (!it) continue;
      const k = getStreamItemKey(it);
      if (k && seen.has(k)) continue;
      if (k) seen.add(k);
      items.push(it);
      if (items.length >= cap) break;
    }

    let addedCount = 0;
    if (items.length < cap) {
      for (const it of older) {
        if (!it) continue;
        const k = getStreamItemKey(it);
        if (k && seen.has(k)) continue;
        if (k) seen.add(k);
        items.push(it);
        addedCount++;
        if (items.length >= cap) break;
      }
    }

    return { items, addedCount, newKeys: [] };
  }

  function mergeStreamItems(prevItems, freshItems, maxLen = 120, opts = null) {
    if (opts && opts.append) {
      const merged = mergeOlderItems(prevItems, freshItems, maxLen == null ? 300 : maxLen, opts);
      return { items: merged.items, newKeys: [] };
    }
    const scopeChain = normChainSlug(typeof opts === 'string' ? opts : (opts?.chain || ''));
    const rawPrev = Array.isArray(prevItems) ? prevItems : [];
    const rawFresh = Array.isArray(freshItems) ? freshItems : [];
    const prev = (scopeChain && scopeChain !== 'all') ? filterItemsByChain(rawPrev, scopeChain) : rawPrev;
    const fresh = (scopeChain && scopeChain !== 'all') ? filterItemsByChain(rawFresh, scopeChain) : rawFresh;
    const cap = maxLen == null ? 120 : Math.max(0, Number(maxLen) || 0);
    if (!cap) return { items: [], newKeys: [] };

    const prevKeySet = new Set();
    const prevByKey = new Map();
    const prevByReconcile = new Map();
    for (const it of prev) {
      const k = getStreamItemKey(it);
      if (k) {
        prevKeySet.add(k);
        if (!prevByKey.has(k)) prevByKey.set(k, it);
      }
      if (it?.kind === 'track') {
        const sig = getTrackReconcileSig(it);
        if (sig) {
          let arr = prevByReconcile.get(sig);
          if (!arr) { arr = []; prevByReconcile.set(sig, arr); }
          arr.push(it);
        }
      }
    }

    const items = [];
    const seen = new Set();
    const matchedPrevKeys = new Set();
    const newKeys = [];

    for (const it of fresh) {
      if (!it) continue;
      let chosen = it;
      let k = getStreamItemKey(chosen);
      if (k && seen.has(k)) continue;

      if (chosen.kind === 'track' && k) {
        const prevMatch = prevByKey.get(k);
        if (prevMatch) {
          const prevHasSide = Boolean(resolveTrackActionKey(prevMatch));
          const chosenHasSide = Boolean(resolveTrackActionKey(chosen));
          if (!prevMatch.wsProvisional && prevHasSide && (chosen.wsProvisional || !chosenHasSide)) {
            chosen = chosen.ago && chosen.ago !== prevMatch.ago ? { ...prevMatch, ago: chosen.ago } : prevMatch;
          }
        } else {
          const sig = getTrackReconcileSig(chosen);
          const cands = sig ? prevByReconcile.get(sig) : null;
          if (cands?.length) {
            const matchPrev = cands.find(p => {
              const pk = getStreamItemKey(p);
              if (!pk || matchedPrevKeys.has(pk) || seen.has(pk)) return false;
              if (Boolean(p.txHash) === Boolean(chosen.txHash)) return false;
              if (p.time && chosen.time && p.time !== chosen.time) return false;
              return true;
            });
            if (matchPrev) {
              const pk = getStreamItemKey(matchPrev);
              matchedPrevKeys.add(pk);
              if (matchPrev.txHash && !chosen.txHash) {
                chosen = chosen.ago && chosen.ago !== matchPrev.ago ? { ...matchPrev, ago: chosen.ago } : matchPrev;
                k = pk;
              }
            }
          }
        }
      }

      if (k) seen.add(k);
      items.push(chosen);
      if (prev.length > 0 && k && !prevKeySet.has(k) && !matchedPrevKeys.has(k)) {
        newKeys.push(k);
      }
      if (items.length >= cap) break;
    }

    if (items.length < cap) {
      for (const it of prev) {
        if (!it) continue;
        const k = getStreamItemKey(it);
        if (k && (seen.has(k) || matchedPrevKeys.has(k))) continue;
        if (k) seen.add(k);
        items.push(it);
        if (items.length >= cap) break;
      }
    }

    if (items.length > 1 && items.some(it => it?.kind === 'track' && Number.isFinite(it.ts) && it.ts > 0)) {
      const indexed = items.map((it, idx) => ({ it, idx }));
      indexed.sort((a, b) => {
        const ta = Number.isFinite(a.it?.ts) && a.it.ts > 0 ? a.it.ts : 0;
        const tb = Number.isFinite(b.it?.ts) && b.it.ts > 0 ? b.it.ts : 0;
        if (ta && tb && ta !== tb) return tb - ta;
        return a.idx - b.idx;
      });
      for (let i = 0; i < indexed.length; i++) items[i] = indexed[i].it;
    }

    return { items, newKeys };
  }

  function cacheCapForFeed(feedKey, expanded = false) {
    const fk = String(feedKey || '');
    if (fk === 'twitter' || fk.startsWith('twitter_') || fk === 'track') return 300;
    if (fk === 'monitor') return expanded ? 300 : 48;
    return expanded ? 300 : 60;
  }

  function isNearListBottom(listEl, threshold = 200) {
    if (!listEl) return false;
    const st = Number(listEl.scrollTop) || 0;
    const ch = Number(listEl.clientHeight) || 0;
    const sh = Number(listEl.scrollHeight) || 0;
    if (ch <= 0 || sh <= 0) return false;
    if (st <= 0 && sh <= ch) return false;
    return st > 0 && st + ch >= sh - threshold;
  }

  function findFeedScroller(doc, scopeRoot = null) {
    const root = scopeRoot || doc;
    if (!root) return null;
    const win = doc?.defaultView || (typeof window !== 'undefined' ? window : null);
    const isChrome = el => Boolean(el?.closest?.('header, nav, footer, [role="dialog"]'));
    const pickLargest = nodes => {
      let best = null;
      let bestScore = -1;
      for (const el of nodes) {
        if (!el || isChrome(el) || !isNodeVisible(el)) continue;
        const sh = Number(el.scrollHeight) || 0;
        const ch = Number(el.clientHeight) || 0;
        const score = sh > ch ? (sh - ch) : sh;
        if (!best || score > bestScore) {
          best = el;
          bestScore = score;
        }
      }
      return best;
    };

    const virtuoso = [...(root.querySelectorAll?.('[data-testid="virtuoso-scroller"]') || [])];
    if (virtuoso.length) {
      const hit = pickLargest(virtuoso);
      if (hit) return hit;
    }

    const recycler = [...(root.querySelectorAll?.('.g-table-recycler-scroll') || [])];
    if (recycler.length) {
      const hit = pickLargest(recycler);
      if (hit) return hit;
    }

    const scrollCands = [];
    for (const el of root.querySelectorAll?.('div, section, main') || []) {
      if (isChrome(el) || !isNodeVisible(el)) continue;
      const sh = Number(el.scrollHeight) || 0;
      const ch = Number(el.clientHeight) || 0;
      if (sh <= ch + 24) continue;
      let scrollable = false;
      if (typeof win?.getComputedStyle === 'function') {
        try {
          const ov = win.getComputedStyle(el)?.overflowY || '';
          if (/^(?:auto|scroll|overlay)$/i.test(ov)) scrollable = true;
        } catch {}
      }
      if (!scrollable) {
        const inlineOv = el.style?.overflowY || '';
        const cls = String(el.className || '');
        if (/^(?:auto|scroll|overlay)$/i.test(inlineOv) || /scroll|recycler|virtuoso/i.test(cls) || (Number(el.scrollTop) || 0) > 0) {
          scrollable = true;
        }
      }
      if (scrollable) scrollCands.push(el);
    }
    if (scrollCands.length) {
      const hit = pickLargest(scrollCands);
      if (hit) return hit;
    }

    const se = doc?.scrollingElement || doc?.documentElement || doc?.body || null;
    if (se && (Number(se.scrollHeight) || 0) > (Number(se.clientHeight) || 0) + 24) return se;
    return null;
  }

  function scrollFeederStep(scroller, deltaRatio = 0.9, prevOffset = 0) {
    if (!scroller) return { scrolled: false, targetTop: 0, maxScroll: 0, step: 0, atEnd: true };
    const scrollH = Number(scroller.scrollHeight) || 0;
    const rawClientH = Number(scroller.clientHeight) || 0;
    let rectH = 0;
    if (rawClientH <= 0 && typeof scroller.getBoundingClientRect === 'function') {
      try { rectH = Number(scroller.getBoundingClientRect()?.height) || 0; } catch {}
    }
    const clientH = rawClientH > 0 ? rawClientH : rectH;
    if (scrollH <= 0) return { scrolled: false, targetTop: 0, maxScroll: 0, step: 0, atEnd: true };
    const maxScroll = clientH > 0 ? Math.max(0, scrollH - clientH) : scrollH;
    const step = clientH > 0 ? Math.max(1, Math.round(clientH * deltaRatio)) : Math.max(200, Math.round(scrollH * 0.5));
    const baseOffset = Math.max(Number(prevOffset) || 0, Number(scroller.scrollTop) || 0);
    const targetTop = Math.min(maxScroll, baseOffset + step);
    const moved = targetTop > (Number(scroller.scrollTop) || 0);
    scroller.scrollTop = targetTop;
    try {
      if (typeof Event === 'function') scroller.dispatchEvent?.(new Event('scroll', { bubbles: false }));
    } catch {}
    return {
      scrolled: moved || targetTop > 0,
      targetTop,
      maxScroll,
      step,
      atEnd: targetTop >= maxScroll - 2
    };
  }

  function resetFeederScrollTop(scroller) {
    if (!scroller) return false;
    scroller.scrollTop = 0;
    try {
      if (typeof Event === 'function') scroller.dispatchEvent?.(new Event('scroll', { bubbles: false }));
    } catch {}
    return true;
  }

  const FEEDS = {
    monitor: { key: 'monitor', zh: '监控', en: 'Monitor', titleZh: '监控', titleEn: 'Monitor', path: '/monitor', buildUrl: c => '/monitor?chain=' + encodeURIComponent(c), matchQuery: () => true, read: readMonitor },
    track: { key: 'track', zh: '追踪', en: 'Track', titleZh: '追踪', titleEn: 'Track', path: '/follow', buildUrl: c => '/follow?chain=' + encodeURIComponent(c), matchQuery: s => !s.includes('xTracker'), read: readTrack },
    fav: { key: 'fav', zh: '收藏', en: 'Watch', titleZh: '收藏', titleEn: 'Watch', path: '/watchlists', buildUrl: c => '/watchlists?chain=' + encodeURIComponent(c), matchQuery: () => true, read: readWatch },
    twitter: { key: 'twitter', zh: '推特', en: 'X Feed', titleZh: '推特', titleEn: 'X Feed', path: '/follow', buildUrl: () => '/follow?target=xTracker', matchQuery: s => s.includes('xTracker'), read: readTwitter },
    trending: { key: 'trending', zh: '热门', en: 'Hot', titleZh: '热门', titleEn: 'Hot', path: '/trend', buildUrl: c => '/trend?chain=' + encodeURIComponent(c), matchQuery: () => true, read: readTrending },
    recent: { key: 'recent', zh: '最近', en: 'Recent', titleZh: '最近浏览', titleEn: 'Recent History', path: '', buildUrl: c => '/?chain=' + encodeURIComponent(c), matchQuery: () => true, localOnly: true, read: readRecent }
  };
  const FEED_ORDER = ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'];

  function normalizeFeedUrl(rawUrl) {
    if (!rawUrl) return '';
    try {
      const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null')
        ? location.origin
        : 'https://gmgn.ai';
      const u = new URL(rawUrl, origin);
      u.hash = '';
      const entries = [...u.searchParams.entries()].sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
      const qs = new URLSearchParams(entries).toString();
      return u.origin + (u.pathname.replace(/\/+$/, '') || '/') + (qs ? '?' + qs : '');
    } catch {
      return String(rawUrl).trim();
    }
  }

  const frames = new Map();
  const frameState = new Map();
  const feedEmptyMsg = new Map();
  const loadingFeeds = new Set();
  const feedTries = new Map();
  const feedMoreState = new Map();
  const colViews = new Map();
  const TAP_FRESH_TTL_MS = 2000;
  const tapFreshAt = new Map();
  const FAV_MUTATION_TTL_MS = 15000;
  const favMutationAt = new Map();
  const liveWsMetricsMap = new Map();
  const trackTokMetricsCache = new Map();
  const trackEnrichAt = new Map();
  const trackTokEnrichAt = new Map();
  const trackTokEnrichInFlight = new Set();
  const pendingMetricsEmitKeys = new Set();
  let metricsEmitTimer = 0;

  function dispatchMetricsUpdatedEvent() {
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function' || typeof CustomEvent !== 'function') {
      pendingMetricsEmitKeys.clear();
      return;
    }
    if (metricsEmitTimer) return;
    metricsEmitTimer = setTimeout(() => {
      metricsEmitTimer = 0;
      const keys = [...pendingMetricsEmitKeys];
      pendingMetricsEmitKeys.clear();
      if (!keys.length) return;
      try {
        window.dispatchEvent(new CustomEvent('xxsb:tok-metrics-updated', { detail: { keys, ts: Date.now() } }));
      } catch {}
    }, 120);
    if (typeof metricsEmitTimer?.unref === 'function') metricsEmitTimer.unref();
  }

  function syncTrackCacheWith24hMetrics() {
    let anySynced = false;
    for (const [k, list] of memCache.entries()) {
      if (!k.endsWith(':track') && k !== 'track') continue;
      if (!Array.isArray(list) || !list.length) continue;
      const scopeCh = parseCacheScope(k).chain;
      let changed = false;
      const touched = new Set();
      const nextList = list.map(it => {
        if (!it || it.kind !== 'track' || !it.href) return it;
        const info = parseTokenHrefInfo(it.href, it.chain || scopeCh);
        if (!info.normAddr) return it;
        const m = getToken24hPct(info.chain || scopeCh, info.normAddr);
        if (!m) return it;
        if (it.pct24hNum === m.num && it.pct24h === m.text) return it;
        changed = true;
        if (info.key) touched.add(info.key);
        touched.add('*:' + info.normAddr);
        return { ...it, pct24hNum: m.num, pct24h: m.text };
      });
      if (changed) {
        memCache.set(k, nextList);
        anySynced = true;
        if (dock?.isConnected) syncTouchedRowsForFeed(scopeCh, 'track', nextList, touched);
      }
    }
    return anySynced;
  }

  function recordToken24hMetric(chain, addr, num, opts = {}) {
    const cleanAddr = String(addr || '').trim();
    if (!cleanAddr || !Number.isFinite(num)) return false;
    const normAddr = /^0x/i.test(cleanAddr) ? cleanAddr.toLowerCase() : cleanAddr;
    const normCh = normChainSlug(chain || '');
    const ch = (normCh && normCh !== 'all') ? normCh : '';
    const badge = formatToken24hBadge(num);
    if (!badge) return false;
    const key = ch ? (ch + ':' + normAddr) : ('*:' + normAddr);
    const prev = trackTokMetricsCache.get(key);
    const changed = !prev || prev.num !== badge.num || prev.text !== badge.text;
    trackTokMetricsCache.set(key, { ...badge, ts: Date.now() });
    if (trackTokMetricsCache.size > 400) {
      const oldest = trackTokMetricsCache.keys().next().value;
      if (oldest) trackTokMetricsCache.delete(oldest);
    }
    writeLocalMetricsEntry(key, badge.num);
    if (changed) {
      if (!opts?.silent) {
        pendingMetricsEmitKeys.add(key);
        dispatchMetricsUpdatedEvent();
      }
      if (!opts?.skipBackfill) syncTrackCacheWith24hMetrics();
    }
    return changed;
  }

  function getToken24hPct(chain, addr) {
    const cleanAddr = String(addr || '').trim();
    if (!cleanAddr) return null;
    const normAddr = /^0x/i.test(cleanAddr) ? cleanAddr.toLowerCase() : cleanAddr;
    const normCh = normChainSlug(chain || '');
    const ch = (normCh && normCh !== 'all') ? normCh : '';
    const fullKey = ch ? (ch + ':' + normAddr) : '';

    const wsTick = (fullKey && liveWsMetricsMap.get(fullKey)) || liveWsMetricsMap.get('*:' + normAddr) || null;
    if (wsTick && Number.isFinite(wsTick.pct24hNum)) return formatToken24hBadge(wsTick.pct24hNum);

    const cacheHit = (fullKey && trackTokMetricsCache.get(fullKey)) || trackTokMetricsCache.get('*:' + normAddr) || null;
    if (cacheHit && Number.isFinite(cacheHit.num)) return formatToken24hBadge(cacheHit.num);

    for (const [k, list] of memCache.entries()) {
      if (!Array.isArray(list) || !list.length) continue;
      if (k === 'track' || k.endsWith(':track')) continue;
      for (const it of list) {
        const info = parseTokenHrefInfo(it?.href || '', it?.chain || '');
        if (!info.normAddr || info.normAddr !== normAddr) continue;
        if (ch && info.chain && info.chain !== ch) continue;
        const n = extractAny24hNum(it);
        if (Number.isFinite(n)) return formatToken24hBadge(n);
      }
    }

    const doc = typeof document !== 'undefined' ? document : null;
    const suffix = ':' + normAddr;
    for (const mapObj of [readSessionMetricsMap(doc), readLocalMetricsMap(doc)]) {
      if (!mapObj || typeof mapObj !== 'object') continue;
      const hit = (fullKey && mapObj[fullKey]) || mapObj['*:' + normAddr]
        || Object.entries(mapObj).find(([k]) => k === normAddr || k.endsWith(suffix))?.[1]
        || null;
      const n = extractAny24hNum(hit);
      if (Number.isFinite(n)) return formatToken24hBadge(n);
    }

    if (doc?.querySelectorAll) {
      for (const el of doc.querySelectorAll('[data-xx-metrics]') || []) {
        if (el.closest?.('[data-xxsb-dock]')) continue;
        const link = el.matches?.('a[href*="/token/"]') ? el : el.querySelector?.('a[href*="/token/"]');
        const href = link ? (link.getAttribute?.('href') || '') : (typeof location !== 'undefined' ? location.pathname : '');
        const info = parseTokenHrefInfo(href, ch);
        if (!info.normAddr || info.normAddr !== normAddr) continue;
        if (ch && info.chain && info.chain !== ch) continue;
        const raw = el.getAttribute?.('data-xx-metrics') || el.dataset?.xxMetrics || '';
        if (!raw) continue;
        try {
          const n = extractAny24hNum(JSON.parse(raw));
          if (Number.isFinite(n)) return formatToken24hBadge(n);
        } catch {}
      }
    }

    const atomMaps = readSearchAtomMaps(doc);
    const atomHit = (fullKey && atomMaps.byKey.get(fullKey)) || atomMaps.byAddr.get(normAddr) || null;
    const atomNum = extractAny24hNum(atomHit);
    if (Number.isFinite(atomNum)) return formatToken24hBadge(atomNum);
    return null;
  }

  function resolveTrackItem24h(item) {
    if (!item || typeof item !== 'object') return null;
    if (Number.isFinite(item.pct24hNum)) return formatToken24hBadge(item.pct24hNum);
    if (item.pctNums && Number.isFinite(item.pctNums['24h'])) return formatToken24hBadge(item.pctNums['24h']);
    const ch = normChainSlug(item.chain || '') || resolveItemUnitChain(item) || '';
    const info = parseTokenHrefInfo(item.href || '', ch);
    if (!info.normAddr) return null;
    return getToken24hPct(info.chain || ch, info.normAddr);
  }

  function ingestGmgnTokenMetricsPayload(payload, chainHint = '') {
    if (!payload || typeof payload !== 'object') return 0;
    if ('code' in payload && Number(payload.code) !== 0) return 0;
    let count = 0;
    const seen = new Set();
    const stack = [payload];
    let steps = 0;
    const defCh = normChainSlug(chainHint || activeChain || 'sol') || 'sol';
    while (stack.length && steps++ < 400) {
      const node = stack.pop();
      if (!node || typeof node !== 'object' || seen.has(node)) continue;
      seen.add(node);
      if (Array.isArray(node)) {
        for (let i = node.length - 1; i >= 0 && i >= node.length - 120; i--) stack.push(node[i]);
        continue;
      }
      const rawAddr = String(
        node.address || node.token_address || node.base_address || node.addr || node.mint
        || node.token?.address || node.base_token?.address || ''
      ).trim();
      if (rawAddr) {
        let p24 = NaN;
        for (const src of [node, node.token, node.base_token, node.stats, node.metrics, node.price, node.pool, node.market, node.market_info]) {
          if (!src || typeof src !== 'object') continue;
          p24 = extractAny24hNum(src);
          if (Number.isFinite(p24)) break;
          const rawCurP = (src.price && typeof src.price === 'object') ? (src.price.price ?? src.price.usd_price ?? src.price.price_usd) : (src.price ?? src.usd_price ?? src.price_usd);
          const curP = parseFiniteNum(rawCurP);
          const p24Base = parseFiniteNum(src.price_24h ?? src.price24h);
          if (Number.isFinite(curP) && curP > 0 && Number.isFinite(p24Base) && p24Base > 0) {
            p24 = ((curP - p24Base) / p24Base) * 100;
            if (Number.isFinite(p24)) break;
          }
        }
        if (Number.isFinite(p24)) {
          const ch = normChainSlug(node.chain || node.token?.chain || node.base_token?.chain || defCh) || defCh;
          recordToken24hMetric(ch, rawAddr, p24, { silent: true, skipBackfill: true });
          count++;
        }
      }
      for (const k of ['data', 'token', 'token_info', 'base_info', 'baseInfo', 'base_token', 'rank', 'tokens', 'list', 'items', 'rows', 'result']) {
        if (node[k] && typeof node[k] === 'object') stack.push(node[k]);
      }
    }
    return count;
  }

  function scheduleTrackMetricsEnrichment(items) {
    if (!Array.isArray(items) || !items.length) return;
    const now = Date.now();
    const missingByChain = new Map();
    const seenTok = new Set();
    for (let i = 0; i < items.length && i < 60; i++) {
      const it = items[i];
      if (!it || it.kind !== 'track' || !it.href) continue;
      if (resolveTrackItem24h(it)) continue;
      const parsed = parseTokenHrefInfo(it.href, it.chain || '');
      const ch = normChainSlug(it.chain || '') || parsed.chain || normChainSlug(activeChain) || '';
      const addr = parsed.addr || '';
      const normAddr = parsed.normAddr || '';
      if (!ch || ch === 'all' || !addr || !normAddr) continue;
      const tokKey = ch + ':' + normAddr;
      if (seenTok.has(tokKey)) continue;
      seenTok.add(tokKey);
      if (!missingByChain.has(ch)) missingByChain.set(ch, []);
      missingByChain.get(ch).push({ addr, normAddr, tokKey });
    }
    if (!missingByChain.size) return;
    requestMainMetricsSync(false);
    if (!hasGmgnFetch()) return;
    const commonQs = buildGmgnCommonQuery();
    const qsSuffix = commonQs ? ('?' + commonQs) : '';

    for (const [ch, list] of missingByChain.entries()) {
      const toFetch = [];
      for (const entry of list) {
        if (trackTokEnrichInFlight.has(entry.tokKey)) continue;
        const lastTokAt = trackTokEnrichAt.get(entry.tokKey) || 0;
        if (lastTokAt && (now - lastTokAt) < 15000) continue;
        trackTokEnrichAt.set(entry.tokKey, now);
        trackTokEnrichInFlight.add(entry.tokKey);
        toFetch.push(entry);
        if (toFetch.length >= 24) break;
      }

      if (toFetch.length) {
        Promise.resolve().then(async () => {
          let updated = 0;
          try {
            const batchRes = await fetchGmgnJsonWithTimeout(`/api/v1/mutil_window_token_info${qsSuffix}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chain: ch, addresses: toFetch.map(x => x.addr) })
            });
            if (batchRes.ok && batchRes.json) {
              updated += ingestGmgnTokenMetricsPayload(batchRes.json, ch);
            }
            const stillMissing = toFetch.filter(x => !getToken24hPct(ch, x.normAddr)).slice(0, 16);
            for (const entry of stillMissing) {
              const statRes = await fetchGmgnJsonWithTimeout(`/api/v1/token_stat/${encodeURIComponent(ch)}/${encodeURIComponent(entry.addr)}${qsSuffix}`, {});
              if (statRes.ok && statRes.json) {
                updated += ingestGmgnTokenMetricsPayload(statRes.json, ch);
              }
              if (!getToken24hPct(ch, entry.normAddr)) {
                const tokRes = await fetchGmgnJsonWithTimeout(`/defi/quotation/v1/tokens/${encodeURIComponent(ch)}/${encodeURIComponent(entry.addr)}${qsSuffix}`, {});
                if (tokRes.ok && tokRes.json) {
                  updated += ingestGmgnTokenMetricsPayload(tokRes.json, ch);
                }
              }
            }
            if (updated > 0) {
              syncTrackCacheWith24hMetrics();
              pendingMetricsEmitKeys.add(ch + ':*');
              dispatchMetricsUpdatedEvent();
            }
          } catch {} finally {
            for (const entry of toFetch) trackTokEnrichInFlight.delete(entry.tokKey);
          }
        });
      }

      const lastAt = trackEnrichAt.get(ch) || 0;
      if (!lastAt || (now - lastAt) >= 12000) {
        trackEnrichAt.set(ch, now);
        fetchGmgnFeedViaApi('trending', ch, {}).then(res => {
          if (res?.ok && Array.isArray(res.items) && res.items.length) {
            syncTrackCacheWith24hMetrics();
            pendingMetricsEmitKeys.add(ch + ':*');
            dispatchMetricsUpdatedEvent();
          }
        }).catch(() => {});
      }
    }
  }
  const markFavMutation = (chain = '') => {
    const now = Date.now();
    const norm = normChainSlug(chain || '');
    if (norm && norm !== 'all') favMutationAt.set(norm, now);
    favMutationAt.set('*', now);
  };
  const hasRecentFavMutation = (chain = '', now = Date.now()) => {
    const norm = normChainSlug(chain || '');
    if (norm && norm !== 'all') {
      const chAt = favMutationAt.get(norm);
      if (chAt && (now - chAt) < FAV_MUTATION_TTL_MS) return true;
    }
    const anyAt = favMutationAt.get('*');
    return Boolean(anyAt && (now - anyAt) < FAV_MUTATION_TTL_MS);
  };
  const isTapFresh = (tKey, now = Date.now()) => {
    const at = tapFreshAt.get(tKey);
    return Boolean(at && (now - at) < TAP_FRESH_TTL_MS);
  };
  const isTapJustReceived = (tKey, now = Date.now()) => {
    const at = tapFreshAt.get(tKey);
    return Boolean(at && (now - at) < 450);
  };

  function getFeedMoreState(tKey) {
    let st = feedMoreState.get(tKey);
    if (!st) {
      st = {
        loading: false,
        exhausted: false,
        hasMoreLoaded: false,
        feederOffset: 0,
        phase: 'idle',
        targetTop: 0,
        preScrollHeight: 0,
        scrolledAt: 0,
        startedAt: 0,
        readAttempts: 0,
        noGrowthCount: 0
      };
      feedMoreState.set(tKey, st);
    }
    return st;
  }

  const CACHE_KEY = 'xxsb_cache_v7';
  const WARM_CACHE_KEY = 'xxsb_warm_v2';
  const OLD_CACHE_KEYS = ['xxsb_cache_v6'];
  const OLD_WARM_CACHE_KEYS = ['xxsb_warm_v1'];
  const WARM_CACHE_MAX_KEYS = 20;
  const memCache = new Map();
  const memCacheTs = new Map();
  let lastPersistAt = 0;
  let persistTimer = 0;
  let cacheDirty = false;
  let activeChain = '';

  function feedBaseKey(fk) {
    const s = String(fk || '');
    return s.startsWith('twitter_') ? 'twitter' : s;
  }

  function cacheId(chain, feedKey) {
    const fk = String(feedKey || '');
    if (fk === 'twitter' || fk.startsWith('twitter_')) return 'global:' + fk;
    const ch = normChainSlug(chain) || 'all';
    return ch + ':' + fk;
  }

  function parseCacheScope(cacheKey) {
    const raw = String(cacheKey || '');
    const idx = raw.indexOf(':');
    if (idx <= 0) return { chain: '', feedKey: raw, isGlobal: false };
    const prefix = raw.slice(0, idx);
    const feedKey = raw.slice(idx + 1);
    if (prefix === 'global') return { chain: '', feedKey, isGlobal: true };
    return { chain: prefix, feedKey, isGlobal: false };
  }

  function resolveScopeChainForCache(chain, feedKey) {
    if (feedBaseKey(feedKey) === 'twitter') return '';
    const ch = normChainSlug(chain);
    if (!ch || ch === 'all') return '';
    return ch;
  }

  function filterCacheScopeItems(items, chain, feedKey) {
    if (!Array.isArray(items) || !items.length) return [];
    const scopeChain = resolveScopeChainForCache(chain, feedKey);
    return scopeChain ? filterItemsByChain(items, scopeChain) : items.filter(Boolean);
  }

  function resolveColChain(col, fallbackChain = activeChain) {
    const cf = cleanColChainFilter(col?.chainFilter);
    const baseFeed = feedBaseKey(col?.active || 'monitor');
    const fb = normChainSlug(fallbackChain) || '';
    if (cf === 'auto') return fb;
    if (cf === 'all') return MULTI_CHAIN_FEEDS.has(baseFeed) ? '' : fb;
    return cf;
  }

  function resolveFrameChain(feedKey, targetChain = activeChain) {
    const base = feedBaseKey(feedKey);
    const norm = normChainSlug(targetChain);
    if (base === 'twitter') return norm || activeChain || 'sol';
    if (base === 'track' && (!norm || norm === 'all')) return 'all';
    return norm || activeChain || '';
  }

  const WARM_FRAME_MAX = 6;
  const WARM_FRAME_TTL_MS = 10 * 60 * 1000;

  function canUseMainDocTrack(targetChain) {
    const t = normChainSlug(targetChain);
    const a = normChainSlug(activeChain);
    return Boolean(t && t !== 'all' && a && t === a);
  }

  function canUseMainDocFeed(feedKey, targetChain) {
    if (feedKey === 'track') return canUseMainDocTrack(targetChain);
    const base = feedBaseKey(feedKey);
    if (base === 'twitter' && feedKey !== 'twitter_all') return false;
    const feed = FEEDS[base];
    return Boolean(
      feed &&
      typeof location !== 'undefined' &&
      location.pathname === feed.path &&
      feed.matchQuery(location.search || '') &&
      (base === 'twitter' || canUseMainDocTrack(targetChain))
    );
  }

  function purgeLegacyStorageCachesOnce() {
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.removeItem === 'function') {
        for (const k of OLD_WARM_CACHE_KEYS) localStorage.removeItem(k);
      }
    } catch {}
    try {
      if (typeof sessionStorage !== 'undefined' && typeof sessionStorage.removeItem === 'function') {
        for (const k of OLD_CACHE_KEYS) sessionStorage.removeItem(k);
      }
    } catch {}
  }

  function hydrateMemCacheFromStorage() {
    warmCacheMemoAt = 0;
    warmCacheMemoEntries = null;
    purgeLegacyStorageCachesOnce();
    try {
      const rawWarm = typeof localStorage !== 'undefined' ? localStorage.getItem(WARM_CACHE_KEY) : '';
      if (rawWarm) {
        const parsed = JSON.parse(rawWarm);
        const entries = (parsed && typeof parsed === 'object' && parsed.entries && typeof parsed.entries === 'object')
          ? parsed.entries
          : parsed;
        if (entries && typeof entries === 'object') {
          for (const [k, v] of Object.entries(entries)) {
            const rawItems = Array.isArray(v) ? v : (Array.isArray(v?.items) ? v.items : null);
            if (!rawItems || !rawItems.length) continue;
            const { chain, feedKey, isGlobal } = parseCacheScope(k);
            const normKey = isGlobal ? k : cacheId(chain, feedKey);
            const items = filterCacheScopeItems(rawItems, chain, feedKey);
            if (items.length) {
              applyWalletRemarksToItems(items);
              memCache.set(normKey, items);
              memCacheTs.set(normKey, Number(v?.t) || Date.now());
            }
          }
        }
      }
    } catch {}
    try {
      const saved = JSON.parse((typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(CACHE_KEY) : '') || '{}');
      for (const [k, v] of Object.entries(saved)) {
        if (!Array.isArray(v) || !v.length) continue;
        const { chain, feedKey, isGlobal } = parseCacheScope(k);
        const normKey = isGlobal ? k : cacheId(chain, feedKey);
        const items = filterCacheScopeItems(v, chain, feedKey);
        if (items.length) {
          applyWalletRemarksToItems(items);
          memCache.set(normKey, items);
          memCacheTs.set(normKey, Date.now());
        }
      }
    } catch {}
  }
  hydrateMemCacheFromStorage();

  function readWarmEntriesMemo() {
    const now = Date.now();
    if (warmCacheMemoAt && (now - warmCacheMemoAt) < STORAGE_MEMO_TTL_MS) {
      return warmCacheMemoEntries;
    }
    try {
      const rawWarm = typeof localStorage !== 'undefined' ? localStorage.getItem(WARM_CACHE_KEY) : '';
      if (rawWarm) {
        const parsed = JSON.parse(rawWarm);
        const entries = (parsed && typeof parsed === 'object' && parsed.entries && typeof parsed.entries === 'object')
          ? parsed.entries
          : parsed;
        warmCacheMemoEntries = (entries && typeof entries === 'object') ? entries : null;
      } else {
        warmCacheMemoEntries = null;
      }
      warmCacheMemoAt = now;
    } catch {
      warmCacheMemoEntries = null;
      warmCacheMemoAt = now;
    }
    return warmCacheMemoEntries;
  }

  function getCache(chain, feedKey) {
    const id = cacheId(chain, feedKey);
    const hit = memCache.get(id);
    if (hit) {
      const filtered = filterCacheScopeItems(hit, chain, feedKey);
      if (filtered.length !== hit.length) {
        if (filtered.length) memCache.set(id, filtered);
        else {
          memCache.delete(id);
          memCacheTs.delete(id);
        }
        persistMemCache(false);
      }
      if (!filtered.length) return null;
      applyWalletRemarksToItems(filtered);
      return filtered;
    }
    try {
      const entries = readWarmEntriesMemo();
      const entry = entries?.[id];
      const rawItems = Array.isArray(entry) ? entry : (Array.isArray(entry?.items) ? entry.items : null);
      if (rawItems && rawItems.length) {
        const items = filterCacheScopeItems(rawItems, chain, feedKey);
        if (items.length) {
          applyWalletRemarksToItems(items);
          memCache.set(id, items);
          memCacheTs.set(id, Number(entry?.t) || Date.now());
          return items;
        }
      }
    } catch {}
    return null;
  }

  let wsTickPersistTimer = 0;
  let wsTicksWhileHidden = false;

  function flushMemCacheNow() {
    warmCacheMemoAt = 0;
    warmCacheMemoEntries = null;
    if (wsTickPersistTimer) {
      clearTimeout(wsTickPersistTimer);
      wsTickPersistTimer = 0;
    }
    if (persistTimer) {
      clearTimeout(persistTimer);
      persistTimer = 0;
    }
    flushLocalMetricsNow();
    cacheDirty = false;
    lastPersistAt = Date.now();
    const sorted = [...memCache.entries()]
      .sort((a, b) => (memCacheTs.get(b[0]) || 0) - (memCacheTs.get(a[0]) || 0));
    try {
      if (typeof sessionStorage !== 'undefined') {
        const ssObj = {};
        for (const [k, v] of sorted.slice(0, 15)) {
          if (Array.isArray(v) && v.length) ssObj[k] = v.slice(0, 200);
        }
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(ssObj));
      }
    } catch {}
    try {
      if (typeof localStorage !== 'undefined') {
        const buildWarmPayload = (maxKeys, maxItems) => {
          const entries = {};
          for (const [k, v] of sorted.slice(0, maxKeys)) {
            if (!Array.isArray(v) || !v.length) continue;
            entries[k] = { t: memCacheTs.get(k) || lastPersistAt, items: v.slice(0, maxItems) };
          }
          return JSON.stringify({ v: 2, entries });
        };
        try {
          localStorage.setItem(WARM_CACHE_KEY, buildWarmPayload(WARM_CACHE_MAX_KEYS, 200));
        } catch {
          try {
            localStorage.setItem(WARM_CACHE_KEY, buildWarmPayload(12, 60));
          } catch {
            try {
              localStorage.setItem(WARM_CACHE_KEY, buildWarmPayload(8, 28));
            } catch {}
          }
        }
      }
    } catch {}
  }

  function persistMemCache(immediate = false) {
    cacheDirty = true;
    const now = Date.now();
    if (immediate || (now - lastPersistAt >= 800 && lastPersistAt > 0 && !persistTimer)) {
      flushMemCacheNow();
      return;
    }
    if (!persistTimer && typeof setTimeout === 'function') {
      persistTimer = setTimeout(() => {
        persistTimer = 0;
        if (cacheDirty) flushMemCacheNow();
      }, 500);
      if (typeof persistTimer?.unref === 'function') persistTimer.unref();
    }
  }

  function saveCache(chain, feedKey, items, allowExpanded = false) {
    if (!Array.isArray(items) || !items.length) return;
    const filtered = filterCacheScopeItems(items, chain, feedKey);
    if (!filtered.length) return;
    const id = cacheId(chain, feedKey);
    const expanded = Boolean(allowExpanded || feedMoreState.get(id)?.hasMoreLoaded);
    memCache.set(id, filtered.slice(0, cacheCapForFeed(feedKey, expanded)));
    memCacheTs.set(id, Date.now());
    persistMemCache(false);
  }
  function clearCache(chain, feedKey) {
    const id = cacheId(chain, feedKey);
    memCache.delete(id);
    memCacheTs.delete(id);
    persistMemCache(true);
  }

  const GMGN_COMMON_QS_KEYS = ['device_id', 'fp_did', 'client_id', 'from_app', 'app_ver', 'tz_name', 'tz_offset', 'app_lang', 'os'];
  const GMGN_API_FEEDS = new Set(['trending', 'twitter_all', 'track', 'monitor', 'fav']);
  const GMGN_API_REFRESH_MS = { trending: 4000, twitter_all: 3000, track: 3500, monitor: 4000, fav: 5000 };
  const GMGN_TWITTER_ALL_PARAMS = 'has_token=false&user_tags=kol&user_tags=trader&user_tags=master&user_tags=politics&user_tags=media&user_tags=companies&user_tags=founder&user_tags=exchange&user_tags=celebrity&user_tags=binance_square&user_tags=instagram&user_tags=exchange_listing&user_tags=other&tw_types=tweet&tw_types=repost&tw_types=quote&tw_types=reply&tw_types=delete_post&tw_types=pin&tw_types=unpin&tw_types=follow&tw_types=unfollow&tw_types=banner&tw_types=photo&tw_types=name&tw_types=handle&tw_types=description';
  const gmgnApiInFlight = new Map();
  const gmgnApiLastFetchAt = new Map();
  const GMGN_API_FALLBACK_COOLDOWN_MS = 20000;
  const gmgnApiFallbackScopes = new Map();
  const gmgnApiFailCount = new Map();
  let cachedGmgnCommonQs = '';

  function isGmgnApiFallbackActive(tKey) {
    const failedAt = gmgnApiFallbackScopes.get(tKey) || 0;
    if (!failedAt) return false;
    if (Date.now() - failedAt >= GMGN_API_FALLBACK_COOLDOWN_MS) {
      gmgnApiFallbackScopes.delete(tKey);
      return false;
    }
    return true;
  }

  function markGmgnApiFallback(tKey) {
    if (tKey) gmgnApiFallbackScopes.set(tKey, Date.now());
  }

  function clearGmgnApiFallback(tKey) {
    if (tKey) {
      gmgnApiFallbackScopes.delete(tKey);
      gmgnApiFailCount.delete(tKey);
    }
  }

  function serializeQueryPairs(pairs) {
    if (typeof URLSearchParams === 'function') {
      return new URLSearchParams(pairs).toString();
    }
    return pairs.map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&');
  }

  function buildGmgnCommonQuery(opts = null) {
    const customPerf = opts && typeof opts === 'object' ? opts.performance : null;
    const force = Boolean(opts && typeof opts === 'object' && opts.force);
    if (!customPerf && !force && cachedGmgnCommonQs) return cachedGmgnCommonQs;
    try {
      const perf = customPerf || (typeof performance !== 'undefined' ? performance : null);
      const entries = (perf && typeof perf.getEntriesByType === 'function')
        ? (perf.getEntriesByType('resource') || [])
        : [];
      let bestMap = null;
      let bestScore = 0;
      for (let i = entries.length - 1; i >= 0; i--) {
        const name = String(entries[i]?.name || '');
        if (!/gmgn\.ai\/(?:api\/v1|vas\/api\/v1|defi)\//i.test(name) || !name.includes('?')) continue;
        let u;
        try { u = new URL(name); } catch { continue; }
        const found = new Map();
        let score = 0;
        for (const k of GMGN_COMMON_QS_KEYS) {
          const v = u.searchParams.get(k);
          if (v !== null && v !== '') {
            found.set(k, v);
            score++;
          }
        }
        if (/gmgn\.ai\/api\/v1\//i.test(name)) score += 0.5;
        if (score > bestScore) {
          bestScore = score;
          bestMap = found;
          if (score >= GMGN_COMMON_QS_KEYS.length) break;
        }
      }
      if (bestMap && bestScore >= 1) {
        if (!bestMap.has('from_app')) bestMap.set('from_app', 'gmgn');
        if (!bestMap.has('os')) bestMap.set('os', 'web');
        if (!bestMap.has('app_lang')) bestMap.set('app_lang', 'zh-CN');
        const pairs = [];
        for (const k of GMGN_COMMON_QS_KEYS) {
          if (bestMap.has(k)) pairs.push([k, bestMap.get(k)]);
        }
        const qs = serializeQueryPairs(pairs);
        if (qs) {
          if (!customPerf) cachedGmgnCommonQs = qs;
          return qs;
        }
      }
    } catch {}
    return 'from_app=gmgn&os=web&app_lang=zh-CN';
  }

  function hasGmgnFetch(opts = null) {
    const fn = opts && typeof opts === 'object' && opts.fetch ? opts.fetch : (typeof fetch === 'function' ? fetch : null);
    return typeof fn === 'function';
  }

  function isGmgnApiManaged(feedKey, targetChain = activeChain, opts = null) {
    if (!GMGN_API_FEEDS.has(feedKey)) return false;
    if (!hasGmgnFetch(opts)) return false;
    let normTarget = '';
    if (feedKey === 'twitter_all') {
      normTarget = '';
    } else if (feedKey === 'track') {
      const rawCh = targetChain === undefined ? activeChain : targetChain;
      const nc = normChainSlug(rawCh);
      normTarget = (nc && nc !== 'all') ? nc : '';
    } else {
      normTarget = normChainSlug(targetChain || activeChain);
    }
    const tKey = cacheId(normTarget, feedKey);
    return !isGmgnApiFallbackActive(tKey);
  }

  function parseGmgnTrendingRankPayload(payload, chainHint = '', baseOrigin = '') {
    if (!payload || typeof payload !== 'object') return null;
    if ('code' in payload && Number(payload.code) !== 0) return null;
    const rankList = Array.isArray(payload)
      ? payload
      : (Array.isArray(payload.data?.rank)
        ? payload.data.rank
        : (Array.isArray(payload.rank)
          ? payload.rank
          : (Array.isArray(payload.data) ? payload.data : null)));
    if (!Array.isArray(rankList)) return null;

    const origin = baseOrigin || ((typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://gmgn.ai');
    const nowMs = Date.now();
    const fallbackChain = normChainSlug(chainHint) || 'sol';
    const out = [];
    const seen = new Set();

    for (const row of rankList) {
      if (!row || typeof row !== 'object') continue;
      const addr = String(row.address || row.token_address || '').trim();
      if (!addr) continue;
      const itemChain = normChainSlug(row.chain || chainHint || '') || fallbackChain;
      const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
      const dedupeKey = itemChain + ':' + normAddr;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const title = compact(row.symbol || row.name || '');
      if (!title) continue;
      const avatar = unwrapImgUrl(row.logo || row.icon || '', origin)?.src || '';
      const href = '/' + itemChain + '/token/' + addr;

      const mcNumRaw = parseFiniteNum(row.market_cap ?? row.mcp ?? row.usd_market_cap);
      const mcNum = (Number.isFinite(mcNumRaw) && mcNumRaw > 0) ? mcNumRaw : 0;
      const mc = mcNum > 0 ? formatCompactUsd(mcNum) : '';
      const { price, priceNum } = extractPriceFromObj(row);
      const lpMeta = resolveLaunchpadMeta(row, origin);

      const ts = parseUnixTimestampMs(row.creation_timestamp)
        ?? parseUnixTimestampMs(row.create_timestamp)
        ?? parseUnixTimestampMs(row.created_at)
        ?? parseUnixTimestampMs(row.open_timestamp);
      const age = ts !== null ? formatRelativeAge(ts, nowMs) : '';

      const p5Raw = parseFiniteNum(row.price_change_percent5m);
      const p1Raw = parseFiniteNum(row.price_change_percent1h);
      const p24Raw = parseFiniteNum(row.price_change_percent ?? row.price_change_percent24h);
      const pct5mNum = Number.isFinite(p5Raw) ? p5Raw : null;
      const pct1hNum = Number.isFinite(p1Raw) ? p1Raw : null;
      const pct24hNum = Number.isFinite(p24Raw) ? p24Raw : null;
      const pct5m = pct5mNum !== null ? formatSignedPct(pct5mNum) : '';
      const pct1h = pct1hNum !== null ? formatSignedPct(pct1hNum) : '';
      const pct24h = pct24hNum !== null ? formatSignedPct(pct24hNum) : '';

      const pcts = {};
      const pctNums = {};
      if (pct5mNum !== null) { pcts['5m'] = pct5m; pctNums['5m'] = pct5mNum; }
      if (pct1hNum !== null) { pcts['1h'] = pct1h; pctNums['1h'] = pct1hNum; }
      if (pct24hNum !== null) { pcts['24h'] = pct24h; pctNums['24h'] = pct24hNum; }

      const value = pct24h || pct1h || pct5m || '';
      const primaryNum = pct24hNum ?? pct1hNum ?? pct5mNum;
      const down = Boolean((value && value.startsWith('-')) || (primaryNum !== null && primaryNum < 0));

      const item = {
        kind: 'token',
        chain: itemChain,
        title,
        avatar,
        age,
        mc,
        mcNum,
        pct5m,
        pct1h,
        pct24h,
        pct5mNum,
        pct1hNum,
        pct24hNum,
        value,
        pct: '',
        down,
        pctDown: false,
        href
      };
      if (price && priceNum > 0) {
        item.price = price;
        item.priceNum = priceNum;
      }
      if (lpMeta.launchpad) item.launchpad = lpMeta.launchpad;
      if (lpMeta.launchpadIcon) item.launchpadIcon = lpMeta.launchpadIcon;
      if (ts !== null) item.ts = ts;
      if (Object.keys(pcts).length > 0) {
        item.pcts = pcts;
        item.pctNums = pctNums;
      }
      if (Number.isFinite(pct24hNum)) recordToken24hMetric(itemChain, addr, pct24hNum, { silent: true, skipBackfill: true });
      out.push(item);
    }

    return filterItemsByChain(out, chainHint).slice(0, 60);
  }

  function mapGmgnTwitterAction(twType, isSquare, zh) {
    const t = String(twType || '').trim().toLowerCase();
    if (isSquare && (!t || t === 'tweet')) return zh ? '广场' : 'Square';
    switch (t) {
      case 'tweet': return zh ? '发推' : 'Tweet';
      case 'reply': return zh ? '回复' : 'Reply';
      case 'quote': return zh ? '引用' : 'Quote';
      case 'repost': return zh ? '转推' : 'Repost';
      case 'delete_post': return zh ? '删推' : 'Delete';
      case 'pin': return zh ? '置顶' : 'Pin';
      case 'unpin': return zh ? '取消置顶' : 'Unpin';
      case 'follow': return zh ? '关注' : 'Follow';
      case 'unfollow': return zh ? '取关' : 'Unfollow';
      case 'name':
      case 'photo':
      case 'banner':
      case 'handle':
      case 'description':
        return zh ? '资料变更' : 'Profile';
      default:
        return isSquare ? (zh ? '广场' : 'Square') : t;
    }
  }

  function parseGmgnTwitterMessagesPayload(payload, chainHint = 'sol', baseOrigin = '', opts = null) {
    if (!payload || typeof payload !== 'object') return null;
    if ('code' in payload && Number(payload.code) !== 0) return null;
    let list = Array.isArray(payload)
      ? payload
      : (Array.isArray(payload.data)
        ? payload.data
        : (Array.isArray(payload.data?.list)
          ? payload.data.list
          : (Array.isArray(payload.data?.messages) ? payload.data.messages : null)));
    if (!Array.isArray(list)) {
      list = findTapItemArray(payload, ['tw_type', 'tweet_id']);
    }
    if (!Array.isArray(list)) {
      if (isExplicitEmptyTapPayload(payload)) return [];
      return null;
    }

    const origin = baseOrigin || ((typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : 'https://gmgn.ai');
    const zh = opts && typeof opts.zh === 'boolean' ? opts.zh : isZh();
    const nowMs = Date.now();
    const defaultChain = normChainSlug(chainHint) || 'sol';
    const out = [];
    const seenKeys = new Set();

    const cleanPostText = raw => String(raw || '')
      .replace(/[\ue000-\uf8ff\u200b\ufe0f]/gu, '')
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    const collectMediaImages = (mediaArr, outArr, seenSet) => {
      if (!Array.isArray(mediaArr)) return;
      for (const med of mediaArr) {
        if (outArr.length >= 4) break;
        if (!med) continue;
        if (typeof med === 'string') {
          if (/\.(?:mp4|m3u8|webm)(?:[?#]|$)/i.test(med)) continue;
          const info = unwrapImgUrl(med, origin);
          if (info?.src && !seenSet.has(info.src)) {
            seenSet.add(info.src);
            outArr.push(info.src);
          }
          continue;
        }
        if (typeof med !== 'object') continue;
        const mType = String(med.type || '').toLowerCase();
        const cands = (mType === 'video' || mType === 'animated_gif')
          ? [med.thumbnail, med.thumb, med.preview_url, med.poster, med.url]
          : [med.url, med.media_url_https, med.media_url, med.src, med.thumbnail, med.thumb, med.preview_url];
        for (const cand of cands) {
          if (!cand || /\.(?:mp4|m3u8|webm)(?:[?#]|$)/i.test(String(cand))) continue;
          const info = unwrapImgUrl(cand, origin);
          if (info?.src) {
            if (!seenSet.has(info.src)) {
              seenSet.add(info.src);
              outArr.push(info.src);
            }
            break;
          }
        }
      }
    };

    const pickVideoMeta = (obj, mediaArr) => {
      const rawVid = obj?.video && typeof obj.video === 'object' ? obj.video : null;
      if (rawVid) {
        const poster = unwrapImgUrl(rawVid.poster || rawVid.thumbnail || rawVid.thumb || rawVid.cover || '', origin)?.src || '';
        const url = sanitizeTwitterHref(rawVid.url || rawVid.src || rawVid.video_url || '', origin);
        if (poster || url) return { poster, url, isGif: Boolean(rawVid.isGif || rawVid.gif) };
      }
      if (typeof obj?.video_url === 'string' || typeof obj?.video === 'string') {
        const url = sanitizeTwitterHref(obj.video_url || obj.video, origin);
        const poster = unwrapImgUrl(obj.poster || obj.thumbnail || obj.thumb || '', origin)?.src || '';
        if (poster || url) return { poster, url, isGif: false };
      }
      if (Array.isArray(mediaArr)) {
        for (const med of mediaArr) {
          if (!med || typeof med !== 'object') continue;
          const mType = String(med.type || '').toLowerCase();
          if (mType !== 'video' && mType !== 'animated_gif') continue;
          const poster = unwrapImgUrl(med.thumbnail || med.thumb || med.preview_url || med.poster || '', origin)?.src || '';
          const url = sanitizeTwitterHref(med.video_url || med.url || '', origin);
          if (poster || url) return { poster, url, isGif: mType === 'animated_gif' };
        }
      }
      return null;
    };

    const parseLinkCard = m => {
      const rawCard = m.linkCard || m.link_card || m.card || m.link_preview
        || m.content?.linkCard || m.content?.link_card || m.content?.card || m.content?.link_preview || null;
      const rawUrls = Array.isArray(m.content?.urls) ? m.content.urls
        : (Array.isArray(m.urls) ? m.urls : (Array.isArray(m.entities?.urls) ? m.entities.urls : []));
      let cand = rawCard && typeof rawCard === 'object' ? rawCard : null;
      if (!cand && rawUrls.length) {
        cand = rawUrls.find(u => u && typeof u === 'object' && (u.title || u.description || u.image || u.thumbnail || u.expanded_url || u.url)
          && !/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\//i.test(String(u.expanded_url || u.url || ''))) || null;
      }
      if (!cand) return null;
      const safeUrl = sanitizeTwitterHref(cand.url || cand.expanded_url || cand.expandedUrl || cand.link || '', origin);
      if (!safeUrl || /^https?:\/\/(?:www\.)?(?:x|twitter)\.com\//i.test(safeUrl)) return null;
      let domain = compact(cand.domain || cand.display_url || cand.displayUrl || '');
      if (!domain) {
        try { domain = new URL(safeUrl).hostname.replace(/^www\./i, ''); } catch {}
      }
      const title = compact(cand.title || cand.name || domain || safeUrl).slice(0, 140);
      const description = compact(cand.description || cand.desc || cand.summary || '').slice(0, 200);
      const image = unwrapImgUrl(cand.image || cand.thumbnail || cand.thumb || cand.cover || '', origin)?.src || '';
      if (!title && !description && !image) return null;
      return { url: safeUrl, domain, title, description, image };
    };

    for (const m of list) {
      if (!m || typeof m !== 'object') continue;
      const docId = String(m.id || m.tweet_id || '').trim();
      const user = (m.user && typeof m.user === 'object') ? m.user : {};
      const screenName = String(user.screen_name || user.username || '').trim().replace(/^@+/, '');
      const handle = screenName ? '@' + screenName : '';
      const author = compact(user.name || screenName || '') || handle || 'Unknown';
      const authorAvatar = unwrapImgUrl(user.avatar || user.profile_image_url || '', origin)?.src || '';
      const verified = Boolean(user.verified || user.is_verified || user.blue_verified || user.is_blue_verified || m.verified);

      const ts = parseUnixTimestampMs(m.tw_timestamp || m.timestamp || m.created_at);
      const time = ts !== null ? formatTs(String(ts)) : '';
      const ago = ts !== null ? formatRelativeAge(ts, nowMs) : '';

      const platform = Number(m.platform ?? 0);
      const tags = Array.isArray(m.user_tags) ? m.user_tags.map(t => String(t || '').toLowerCase()) : [];
      const isSquare = platform === 2 || tags.includes('binance_square');
      const twType = String(m.tw_type || '').trim().toLowerCase();
      const action = mapGmgnTwitterAction(twType, isSquare, zh);

      const transZh = (m.translation && typeof m.translation === 'object')
        ? (m.translation['zh-CN'] || m.translation.zh || null)
        : null;

      let fullBody = cleanPostText(m.content?.text || m.text || '');
      const translation = typeof m.translation === 'string'
        ? cleanPostText(m.translation).slice(0, 400)
        : (zh ? cleanPostText(transZh?.content || m.textEn || '').slice(0, 400) : '');

      const rawQuoteObj = (m.quotedTweet && typeof m.quotedTweet === 'object') ? m.quotedTweet
        : ((m.quoted_tweet && typeof m.quoted_tweet === 'object') ? m.quoted_tweet
          : ((m.quote && typeof m.quote === 'object') ? m.quote : null));
      const srcUser = (m.source_user && typeof m.source_user === 'object')
        ? m.source_user
        : ((m.source_quoted_user && typeof m.source_quoted_user === 'object') ? m.source_quoted_user : null);
      const srcContentObj = (m.source_content && typeof m.source_content === 'object' && m.source_content.text)
        ? m.source_content
        : ((m.source_quoted_content && typeof m.source_quoted_content === 'object') ? m.source_quoted_content : m.source_content);

      const rawSrcText = cleanPostText(rawQuoteObj?.text || rawQuoteObj?.content?.text || srcContentObj?.text || '');
      const rawSrcTrans = zh ? cleanPostText(rawQuoteObj?.translation || transZh?.source_content || '') : '';
      const qScreenName = String(rawQuoteObj?.handle || rawQuoteObj?.screen_name || rawQuoteObj?.user?.screen_name || srcUser?.screen_name || '').trim().replace(/^@+/, '');
      const qHandle = qScreenName ? '@' + qScreenName : '';
      const qAuthor = compact(rawQuoteObj?.author || rawQuoteObj?.user?.name || srcUser?.name || qHandle || '');
      const qAvatar = unwrapImgUrl(rawQuoteObj?.avatar || rawQuoteObj?.user?.avatar || srcUser?.avatar || '', origin)?.src || '';
      const qImages = [];
      const qImgSeen = new Set();
      collectMediaImages(rawQuoteObj?.images || rawQuoteObj?.media || srcContentObj?.media || srcContentObj?.images, qImages, qImgSeen);

      let quote = null;
      if (rawSrcText || rawSrcTrans || qImages.length) {
        quote = {
          author: qAuthor,
          text: (rawSrcText || rawSrcTrans).slice(0, 240)
        };
        if (qHandle) quote.handle = qHandle;
        if (qAvatar) quote.avatar = qAvatar;
        if (rawSrcTrans && rawSrcTrans !== quote.text) {
          quote.translation = rawSrcTrans.slice(0, 240);
        }
        if (qImages.length) quote.images = qImages;
        const qTweetUrl = sanitizeTwitterHref(rawQuoteObj?.tweetUrl || rawQuoteObj?.url || '', origin);
        if (qTweetUrl) quote.tweetUrl = qTweetUrl;
      } else if (!fullBody && srcUser && (twType === 'follow' || twType === 'unfollow')) {
        const targetDisp = [compact(srcUser.name || ''), srcUser.screen_name ? '@' + String(srcUser.screen_name).replace(/^@+/, '') : ''].filter(Boolean).join(' ');
        if (targetDisp) fullBody = targetDisp;
      }

      let replyTo = null;
      const rawReply = (m.replyTo && typeof m.replyTo === 'object') ? m.replyTo
        : ((m.reply_to && typeof m.reply_to === 'object') ? m.reply_to
          : ((m.reply_user && typeof m.reply_user === 'object') ? m.reply_user : null));
      const replyScreen = String(rawReply?.handle || rawReply?.screen_name || m.in_reply_to_screen_name || '').trim().replace(/^@+/, '');
      if (rawReply || replyScreen) {
        const rHandle = replyScreen ? '@' + replyScreen : '';
        const rAuthor = compact(rawReply?.author || rawReply?.name || rHandle || '');
        const rText = cleanPostText(rawReply?.text || '').slice(0, 160);
        if (rHandle || rAuthor || rText) {
          replyTo = { handle: rHandle, author: rAuthor };
          if (rText) replyTo.text = rText;
        }
      }

      const images = [];
      const seenImages = new Set();
      collectMediaImages(m.content?.media, images, seenImages);
      collectMediaImages(m.media, images, seenImages);
      collectMediaImages(m.content?.images, images, seenImages);
      collectMediaImages(m.images, images, seenImages);
      if (!images.length && !quote) {
        collectMediaImages(srcContentObj?.media, images, seenImages);
        collectMediaImages(srcContentObj?.images, images, seenImages);
      }
      const video = pickVideoMeta(m.content || m, m.content?.media || m.media) || pickVideoMeta(m, m.media);
      const mediaUrl = images[0] || video?.poster || '';
      const linkCard = parseLinkCard(m);

      const tokens = [];
      const seenCa = new Set();
      const pushTok = (tokObj) => {
        if (!tokObj || typeof tokObj !== 'object' || tokens.length >= 3) return;
        const ca = String(tokObj.ca || tokObj.address || '').trim();
        if (!ca) return;
        const normKey = /^0x/i.test(ca) ? ca.toLowerCase() : ca;
        if (seenCa.has(normKey)) return;
        seenCa.add(normKey);
        const tokChain = normChainSlug(tokObj.chain || defaultChain) || defaultChain;
        const sym = compact(tokObj.symbol || tokObj.name || '') || (ca.slice(0, 5) + '…' + ca.slice(-4));
        const av = unwrapImgUrl(tokObj.icon || tokObj.logo || tokObj.avatar || '', origin)?.src || '';
        const tokEntry = { symbol: sym, href: '/' + tokChain + '/token/' + ca, avatar: av };
        const mcVal = parseFiniteNum(tokObj.market_cap ?? tokObj.mcp ?? tokObj.mc);
        if (Number.isFinite(mcVal) && mcVal > 0) tokEntry.mc = formatCompactUsd(mcVal);
        const p24 = parseFiniteNum(tokObj.price_change_percent24h ?? tokObj.pct24h ?? tokObj.change24h);
        if (Number.isFinite(p24)) tokEntry.pct24h = formatSignedPct(p24);
        tokens.push(tokEntry);
      };
      if (m.token) pushTok(m.token);
      if (Array.isArray(m.tokens)) {
        for (const t of m.tokens) pushTok(t);
      }

      const caSource = [fullBody, rawSrcText].filter(Boolean).join(' ');
      if (tokens.length < 3 && caSource) {
        const evmCas = caSource.match(/\b0x[a-fA-F0-9]{40}\b/g) || [];
        for (const ca of evmCas) {
          const key = ca.toLowerCase();
          if (seenCa.has(key)) continue;
          seenCa.add(key);
          tokens.push({ symbol: ca.slice(0, 5) + '…' + ca.slice(-4), href: '/' + (normChainSlug(chainHint) || 'bsc') + '/token/' + ca, avatar: '' });
          if (tokens.length >= 3) break;
        }
      }
      if (tokens.length < 3 && caSource) {
        for (const match of caSource.matchAll(/\b([1-9A-HJ-NP-Za-km-z]{32,44})\b/g)) {
          const ca = match[1];
          const prefix = caSource.slice(Math.max(0, match.index - 12), match.index);
          if (/\/(?:status|token|address)\/$/i.test(prefix) || seenCa.has(ca)) continue;
          seenCa.add(ca);
          tokens.push({ symbol: ca.slice(0, 4) + '…' + ca.slice(-4), href: '/' + defaultChain + '/token/' + ca, avatar: '' });
          if (tokens.length >= 3) break;
        }
      }

      const tweetId = String(m.tweet_id || '').trim();
      const tweetUrl = (platform === 0 && !isSquare && screenName && tweetId)
        ? ('https://x.com/' + screenName + '/status/' + tweetId)
        : '';

      const twObj = {
        kind: 'twitter',
        docId,
        author,
        handle,
        authorAvatar,
        ago,
        action,
        body: fullBody.slice(0, 400),
        translation,
        quote,
        mediaUrl,
        tokens,
        tweetUrl,
        href: tokens[0]?.href || ''
      };
      if (verified) twObj.verified = true;
      if (images.length) twObj.images = images;
      if (video) twObj.video = video;
      if (linkCard) twObj.linkCard = linkCard;
      if (replyTo) twObj.replyTo = replyTo;
      if (time) twObj.time = time;
      if (ts !== null) twObj.ts = ts;

      const k = getStreamItemKey(twObj);
      if (k && seenKeys.has(k)) continue;
      if (k) seenKeys.add(k);
      out.push(twObj);
      if (out.length >= 300) break;
    }

    return out;
  }

  async function fetchGmgnJsonWithTimeout(url, opts = {}) {
    const fetchFn = opts?.fetch || (typeof fetch === 'function' ? fetch : null);
    if (typeof fetchFn !== 'function') return { ok: false, status: 0, code: null, json: null, reason: 'no_fetch' };
    const timeoutMs = Math.max(1000, Number(opts?.timeoutMs) || 8000);
    let ctrl = null;
    let timer = 0;
    try {
      if (typeof AbortController === 'function') {
        ctrl = new AbortController();
        timer = setTimeout(() => { try { ctrl.abort(); } catch {} }, timeoutMs);
        if (typeof timer?.unref === 'function') timer.unref();
      }
      const fetchOpts = {
        method: opts?.method ? String(opts.method).toUpperCase() : 'GET',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          ...(opts?.headers && typeof opts.headers === 'object' ? opts.headers : {})
        },
        ...(opts?.body !== undefined ? { body: opts.body } : {}),
        ...(ctrl ? { signal: ctrl.signal } : {})
      };
      const resp = await fetchFn(url, fetchOpts);
      if (!resp || !resp.ok) {
        return { ok: false, status: Number(resp?.status) || 0, code: null, json: null, reason: 'http_error' };
      }
      const json = await resp.json();
      if (!json || typeof json !== 'object') {
        return { ok: false, status: Number(resp.status) || 200, code: null, json: null, reason: 'invalid_json' };
      }
      if ('code' in json && Number(json.code) !== 0) {
        return { ok: false, status: Number(resp.status) || 200, code: Number(json.code), json, reason: 'api_code_error' };
      }
      return { ok: true, status: Number(resp.status) || 200, code: Number(json.code ?? 0), json, reason: '' };
    } catch (err) {
      return { ok: false, status: 0, code: null, json: null, reason: err?.name === 'AbortError' ? 'timeout' : 'network_error' };
    } finally {
      if (timer) {
        try { clearTimeout(timer); } catch {}
      }
    }
  }

  async function fetchGmgnFeedViaApi(feedKey, targetChain = activeChain, opts = {}) {
    if (!GMGN_API_FEEDS.has(feedKey)) return { ok: false, fallback: true, reason: 'unsupported_feed' };
    if (!hasGmgnFetch(opts)) return { ok: false, fallback: true, reason: 'no_fetch' };
    let normTarget = '';
    if (feedKey === 'twitter_all') {
      normTarget = '';
    } else if (feedKey === 'track') {
      const rawCh = targetChain === undefined ? activeChain : targetChain;
      const nc = normChainSlug(rawCh);
      normTarget = (nc && nc !== 'all') ? nc : '';
    } else {
      normTarget = normChainSlug(targetChain || activeChain || 'sol') || 'sol';
    }
    const tKey = cacheId(normTarget, feedKey);
    if (gmgnApiInFlight.has(tKey) && !opts?.force) {
      return gmgnApiInFlight.get(tKey);
    }

    const baseOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null')
      ? location.origin
      : 'https://gmgn.ai';
    const commonQs = buildGmgnCommonQuery(opts);

    const run = (async () => {
      if (feedKey === 'trending') {
        const ch = normTarget || 'sol';
        const url = `/defi/quotation/v1/rank/${encodeURIComponent(ch)}/swaps/24h?orderby=swaps&direction=desc&limit=50&${commonQs}`;
        const res = await fetchGmgnJsonWithTimeout(url, opts);
        if (!res.ok) return { ok: false, fallback: true, status: res.status, code: res.code, reason: res.reason };
        const parsed = parseGmgnTrendingRankPayload(res.json, ch, baseOrigin);
        if (!parsed) return { ok: false, fallback: true, reason: 'unrecognized_shape' };
        gmgnApiLastFetchAt.set(tKey, Date.now());
        clearGmgnApiFallback(tKey);
        return { ok: true, items: parsed, chain: ch };
      }

      if (feedKey === 'twitter_all') {
        const url = `/vas/api/v1/twitter/messages?${commonQs}&${GMGN_TWITTER_ALL_PARAMS}`;
        const res = await fetchGmgnJsonWithTimeout(url, opts);
        if (!res.ok) return { ok: false, fallback: true, status: res.status, code: res.code, reason: res.reason };
        const parsed = parseGmgnTwitterMessagesPayload(res.json, activeChain || targetChain || 'sol', baseOrigin, opts);
        if (!parsed) return { ok: false, fallback: true, reason: 'unrecognized_shape' };
        gmgnApiLastFetchAt.set(tKey, Date.now());
        clearGmgnApiFallback(tKey);
        return { ok: true, items: parsed, chain: '' };
      }

      if (feedKey === 'track') {
        const chParam = normTarget ? `&chain=${encodeURIComponent(normTarget)}` : '';
        const url = `/vas/api/v1/follow/follow_wallet_trade_list?${commonQs}${chParam}`;
        const res = await fetchGmgnJsonWithTimeout(url, opts);
        if (!res.ok) return { ok: false, fallback: true, status: res.status, code: res.code, reason: res.reason };
        const parsed = parseGmgnTrackTradesPayload(res.json, normTarget);
        if (!parsed) return { ok: false, fallback: true, reason: 'unrecognized_shape' };
        gmgnApiLastFetchAt.set(tKey, Date.now());
        clearGmgnApiFallback(tKey);
        return { ok: true, items: parsed, chain: normTarget };
      }

      if (feedKey === 'monitor') {
        const ch = normTarget || 'sol';
        let period = SORT_PERIODS.includes(String(opts?.period || '').toLowerCase()) ? String(opts.period).toLowerCase() : '';
        if (!period) {
          const activeMonCol = getCols().find(c => !c.collapsed && c.active === 'monitor' && resolveColChain(c) === ch);
          period = cleanColTokSort(activeMonCol?.tokSort).period || '24h';
        }
        const url = `/vas/api/v1/follow_cards/cards/${encodeURIComponent(ch)}/${encodeURIComponent(period)}?${commonQs}`;
        const res = await fetchGmgnJsonWithTimeout(url, opts);
        if (!res.ok) return { ok: false, fallback: true, status: res.status, code: res.code, reason: res.reason };
        const parsed = parseGmgnMonitorCardsPayload(res.json, ch, period);
        if (!parsed) return { ok: false, fallback: true, reason: 'unrecognized_shape' };
        gmgnApiLastFetchAt.set(tKey, Date.now());
        clearGmgnApiFallback(tKey);
        return { ok: true, items: parsed, chain: ch };
      }

      if (feedKey === 'fav') {
        const ch = normTarget || 'sol';
        const url = `/api/v1/follow_token/following_group_tokens/${encodeURIComponent(ch)}?${commonQs}`;
        const res = await fetchGmgnJsonWithTimeout(url, opts);
        if (!res.ok) return { ok: false, fallback: true, status: res.status, code: res.code, reason: res.reason };
        const parsed = parseGmgnFavTokensPayload(res.json, ch);
        if (!parsed) return { ok: false, fallback: true, reason: 'unrecognized_shape' };
        gmgnApiLastFetchAt.set(tKey, Date.now());
        clearGmgnApiFallback(tKey);
        return { ok: true, items: filterFavTombstones(parsed, ch), chain: ch };
      }

      return { ok: false, fallback: true, reason: 'unsupported_feed' };
    })();

    gmgnApiInFlight.set(tKey, run);
    run.finally(() => {
      if (gmgnApiInFlight.get(tKey) === run) gmgnApiInFlight.delete(tKey);
    });
    return run;
  }

  function shortAddr(addr) {
    const s = String(addr || '').trim();
    if (!s) return '';
    return s.length > 12 ? (s.slice(0, 6) + '…' + s.slice(-4)) : s;
  }

  function formatCompactQty(val) {
    const n = parseFiniteNum(val);
    if (!Number.isFinite(n) || n <= 0) return '';
    const trim = s => s.replace(/(\.\d*[1-9])0+$/, '$1').replace(/\.0+$/, '');
    if (n >= 1e9) return trim((n / 1e9).toFixed(2)) + 'B';
    if (n >= 1e6) return trim((n / 1e6).toFixed(2)) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    if (n >= 1) return trim(n.toFixed(3));
    if (n >= 0.01) return trim(n.toFixed(4));
    if (n >= 1e-6) return trim(n.toFixed(6));
    return trim(n.toFixed(8));
  }

  function formatSignedUsd(val) {
    const n = parseFiniteNum(val);
    if (!Number.isFinite(n)) return '';
    if (Math.abs(n) < 1e-6) return '$0';
    const absStr = formatCompactUsd(Math.abs(n));
    if (!absStr) return '';
    return (n < 0 ? '-' : '+') + absStr;
  }

  function findTapItemArray(root, sigKeys) {
    if (!root || typeof root !== 'object' || !Array.isArray(sigKeys) || !sigKeys.length) return null;
    const visited = new Set([root]);
    const queue = [{ node: root, depth: 0 }];
    let head = 0;
    let best = null;

    while (head < queue.length) {
      const { node, depth } = queue[head++];
      if (Array.isArray(node)) {
        if (node.length > 0) {
          let checked = 0;
          let allMatch = true;
          for (let i = 0; i < node.length && checked < 5; i++) {
            const el = node[i];
            if (!el || typeof el !== 'object' || Array.isArray(el)) continue;
            checked++;
            for (let k = 0; k < sigKeys.length; k++) {
              if (!Object.prototype.hasOwnProperty.call(el, sigKeys[k])) {
                allMatch = false;
                break;
              }
            }
            if (!allMatch) break;
          }
          if (checked > 0 && allMatch) {
            if (!best || node.length > best.length) best = node;
            continue;
          }
          if (depth < 4) {
            const cap = Math.min(node.length, 20);
            for (let i = 0; i < cap; i++) {
              const el = node[i];
              if (el && typeof el === 'object' && !visited.has(el)) {
                visited.add(el);
                queue.push({ node: el, depth: depth + 1 });
              }
            }
          }
        }
        continue;
      }
      if (depth < 4) {
        const vals = Object.values(node);
        for (let i = 0; i < vals.length; i++) {
          const val = vals[i];
          if (val && typeof val === 'object' && !visited.has(val)) {
            visited.add(val);
            queue.push({ node: val, depth: depth + 1 });
          }
        }
      }
    }
    return best;
  }

  function isExplicitEmptyTapPayload(body) {
    if (!body || typeof body !== 'object') return false;
    if ('code' in body && Number(body.code) !== 0) return false;
    if (Array.isArray(body)) return body.length === 0;
    const d = body.data;
    if (Array.isArray(d)) return d.length === 0;
    if (d && typeof d === 'object') {
      const keys = ['list', 'tokens', 'cards', 'trades', 'items', 'rank', 'messages', 'follow_cards'];
      for (let i = 0; i < keys.length; i++) {
        const arr = d[keys[i]];
        if (Array.isArray(arr) && arr.length === 0) return true;
      }
    }
    return false;
  }

  const TRACK_WRAPPED_NATIVE = {
    sol: new Set(['so11111111111111111111111111111111111111112', 'so11111111111111111111111111111111111111111']),
    bsc: new Set(['0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c', '0x0000000000000000000000000000000000000000', '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee']),
    eth: new Set(['0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2', '0x0000000000000000000000000000000000000000', '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee']),
    base: new Set(['0x4200000000000000000000000000000000000006', '0x0000000000000000000000000000000000000000', '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee']),
    op: new Set(['0x4200000000000000000000000000000000000006', '0x0000000000000000000000000000000000000000', '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee']),
    arb: new Set(['0x82af49447d8a07e3bd95bd0d56f35241523fbab1', '0x0000000000000000000000000000000000000000', '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee']),
    sui: new Set(['0x2::sui::sui', '0x0000000000000000000000000000000000000000000000000000000000000002::sui::sui']),
    tron: new Set(['tnuc9qb1rrps5cbwlmnmxxbjyfoydxjwfr'])
  };
  const NATIVE_WRAP_ALIAS = {
    WSOL: 'SOL', WBNB: 'BNB', WETH: 'ETH', WTRX: 'TRX',
    WAVAX: 'AVAX', WPOL: 'POL', WMATIC: 'POL', WMON: 'MON',
    WBERA: 'BERA', WS: 'S'
  };

  function formatTrackTradeAmount(row, itemChain) {
    const quoteAmt = parseFiniteNum(row.quote_amount);
    const amountUsd = parseFiniteNum(row.amount_usd);
    const qSymRaw = compact(row.quote_symbol || '').toUpperCase();
    const qSymMapped = NATIVE_WRAP_ALIAS[qSymRaw] || qSymRaw;
    const qAddrLower = String(row.quote_address || '').trim().toLowerCase();
    const nativeUnit = CHAIN_NATIVE_UNITS[itemChain] || '';
    const isWrappedAddr = Boolean(nativeUnit && qAddrLower && TRACK_WRAPPED_NATIVE[itemChain]?.has(qAddrLower));
    const isNativeSym = Boolean(qSymMapped && nativeUnit && qSymMapped === nativeUnit);

    if ((isWrappedAddr || isNativeSym) && Number.isFinite(quoteAmt) && quoteAmt > 0 && (!qSymRaw || !USD_STABLE_UNIT_RE.test(qSymRaw))) {
      const qtyStr = formatCompactQty(quoteAmt);
      if (qtyStr) return qtyStr + ' ' + (isNativeSym ? qSymMapped : nativeUnit);
    }
    if (Number.isFinite(amountUsd) && amountUsd > 0) {
      const usdStr = formatCompactUsd(amountUsd);
      if (usdStr) return usdStr;
    }
    if (Number.isFinite(quoteAmt) && quoteAmt > 0) {
      if (qSymRaw && USD_STABLE_UNIT_RE.test(qSymRaw)) {
        const usdStr = formatCompactUsd(quoteAmt);
        if (usdStr) return usdStr;
      }
      const qtyStr = formatCompactQty(quoteAmt);
      if (qtyStr) return qSymMapped ? (qtyStr + ' ' + qSymMapped) : qtyStr;
    }
    const baseAmt = parseFiniteNum(row.base_amount ?? row.token_amount);
    if (Number.isFinite(baseAmt) && baseAmt > 0) {
      const qtyStr = formatCompactQty(baseAmt);
      const bSym = compact(row.base_token?.symbol || row.symbol || '');
      if (qtyStr) return bSym ? (qtyStr + ' ' + bSym) : qtyStr;
    }
    return '—';
  }

  function parseGmgnTrackTradesPayload(body, chainHint = '') {
    if (!body || typeof body !== 'object') return null;
    if ('code' in body && Number(body.code) !== 0) return null;
    let rows = findTapItemArray(body, ['maker', 'side', 'base_address']);
    if (!Array.isArray(rows)) rows = findTapItemArray(body, ['maker', 'side', 'token_address']);
    if (!Array.isArray(rows)) {
      if (isExplicitEmptyTapPayload(body)) return [];
      return null;
    }

    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null')
      ? location.origin
      : 'https://gmgn.ai';
    const normHint = normChainSlug(chainHint);
    const fallbackChain = (normHint && normHint !== 'all') ? normHint : (normChainSlug(activeChain) || 'sol');
    const nowMs = Date.now();
    const out = [];

    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const makerAddr = String(row.maker || '').trim();
      const baseAddr = String(row.base_address || row.token_address || '').trim();
      if (!makerAddr || !baseAddr) continue;

      const itemChain = normChainSlug(row.chain || '') || fallbackChain;
      const makerHref = '/' + itemChain + '/address/' + makerAddr;
      const href = '/' + itemChain + '/token/' + baseAddr;

      const rawMaker = compact(row.maker_info?.name || row.maker_platform_name || row.maker_info?.twitter_name || '')
        || shortAddr(makerAddr);
      const remarkHit = lookupWalletRemarkEntry([makerHref, makerAddr]);
      const maker = remarkHit?.mark || rawMaker;
      const walletAvatar = unwrapImgUrl(row.maker_info?.avatar || row.maker_platform_avatar || '', origin)?.src || '';

      const rawSide = String(row.side || '').trim().toLowerCase();
      const ioc = row.is_open_or_close;
      const isOne = ioc === 1 || ioc === '1' || ioc === true;
      const isZero = ioc === 0 || ioc === '0' || ioc === false;
      let dir = '';
      let sideText = '—';
      if (rawSide === 'buy' || rawSide === 'open' || rawSide === 'open_position' || rawSide === 'add' || rawSide === 'add_position') {
        dir = 'buy';
        if (rawSide === 'open' || rawSide === 'open_position') sideText = '买入 (建仓)';
        else if (rawSide === 'add' || rawSide === 'add_position') sideText = '买入 (加仓)';
        else sideText = isOne ? '买入 (建仓)' : (isZero ? '买入 (加仓)' : '买入');
      } else if (rawSide === 'sell' || rawSide === 'reduce' || rawSide === 'reduce_position' || rawSide === 'close' || rawSide === 'close_position' || rawSide === 'clear' || rawSide === 'clear_position') {
        dir = 'sell';
        if (rawSide === 'close' || rawSide === 'close_position' || rawSide === 'clear' || rawSide === 'clear_position') sideText = '卖出 (清仓)';
        else if (rawSide === 'reduce' || rawSide === 'reduce_position') sideText = '卖出 (减仓)';
        else sideText = isOne ? '卖出 (清仓)' : (isZero ? '卖出 (减仓)' : '卖出');
      } else if (rawSide === 'trans_in' || rawSide === 'transfer_in' || rawSide === 'receive' || rawSide === 'deposit') {
        dir = 'transfer';
        sideText = '转入';
      } else if (rawSide === 'trans_out' || rawSide === 'transfer_out' || rawSide === 'send' || rawSide === 'withdraw') {
        dir = 'transfer';
        sideText = '转出';
      } else if (rawSide === 'transfer') {
        dir = 'transfer';
        sideText = '转账';
      } else {
        const actKey = resolveTrackActionKey(rawSide);
        dir = (actKey === 'transfer_in' || actKey === 'transfer_out' || actKey === 'transfer') ? 'transfer' : actKey;
        sideText = actKey === 'buy'
          ? '买入'
          : (actKey === 'sell'
            ? '卖出'
            : (actKey === 'transfer_in' ? '转入' : (actKey === 'transfer_out' ? '转出' : (actKey === 'transfer' ? '转账' : (compact(rawSide) || '—')))));
      }

      const symbol = compact(row.base_token?.symbol || row.symbol || row.base_token?.name || '') || shortAddr(baseAddr);
      const tokenAvatar = unwrapImgUrl(row.base_token?.logo || row.logo || '', origin)?.src || '';
      const amount = formatTrackTradeAmount(row, itemChain);

      const priceUsd = parseFiniteNum(row.price_usd ?? row.price);
      const totalSupply = parseFiniteNum(row.base_token?.total_supply ?? row.total_supply);
      const mcRaw = (Number.isFinite(priceUsd) && priceUsd > 0 && Number.isFinite(totalSupply) && totalSupply > 0)
        ? (priceUsd * totalSupply)
        : parseFiniteNum(row.market_cap ?? row.mcp);
      const mc = (Number.isFinite(mcRaw) && mcRaw > 0) ? formatCompactUsd(mcRaw) : '';

      const tsMs = parseUnixTimestampMs(row.timestamp);
      const time = tsMs !== null ? formatTs(String(tsMs)) : '';
      const ago = tsMs !== null ? formatRelativeAge(tsMs, nowMs) : '';
      const rawTx = compact(row.transaction_hash ?? row.tx_hash ?? row.tx ?? '');
      const rawId = compact(row.id ?? '');
      const txHash = rawTx && rawId ? (rawTx + '#' + rawId) : (rawTx || rawId);

      let pct24hNum = NaN;
      for (const cand of [
        row.price_change_percent24h, row.price_change_24h_percent, row.change24h, row.change_24h,
        row.price_change_percent, row.pct24h, row.pct_24h, row.price_24h_change, row['24h'],
        row.base_token?.price_change_percent24h, row.base_token?.price_change_24h_percent,
        row.base_token?.change24h, row.base_token?.change_24h, row.base_token?.price_change_percent,
        row.base_token?.pct24h, row.base_token?.pct_24h, row.base_token?.['24h']
      ]) {
        const n = parseFiniteNum(cand);
        if (Number.isFinite(n)) { pct24hNum = n; break; }
      }
      if (!Number.isFinite(pct24hNum)) {
        const p24Base = parseFiniteNum(row.base_token?.price_24h ?? row.price_24h);
        if (Number.isFinite(priceUsd) && priceUsd > 0 && Number.isFinite(p24Base) && p24Base > 0) {
          pct24hNum = ((priceUsd - p24Base) / p24Base) * 100;
        }
      }
      if (!Number.isFinite(pct24hNum)) {
        const rawPc = parseFiniteNum(row.price_change ?? row.base_token?.price_change);
        const priceNow = parseFiniteNum(row.price_now);
        const isTradeEntryDelta = Number.isFinite(rawPc) && Number.isFinite(priceUsd) && priceUsd > 0
          && Number.isFinite(priceNow) && priceNow > 0
          && Math.abs(rawPc - ((priceNow - priceUsd) / priceUsd)) < 1e-4;
        if (Number.isFinite(rawPc) && !isTradeEntryDelta) pct24hNum = rawPc;
      }
      const badge24 = Number.isFinite(pct24hNum)
        ? formatToken24hBadge(pct24hNum)
        : getToken24hPct(itemChain, baseAddr);

      const itemObj = {
        kind: 'track',
        chain: itemChain,
        time,
        ago,
        maker,
        rawMaker,
        walletAddress: makerAddr,
        makerHref,
        walletAvatar,
        pnl: '',
        pnlDown: false,
        dir,
        sideText,
        amount,
        symbol,
        tokenAvatar,
        mc,
        href
      };
      if (txHash) itemObj.txHash = txHash;
      if (tsMs !== null) itemObj.ts = tsMs;
      if (badge24) {
        itemObj.pct24hNum = badge24.num;
        itemObj.pct24h = badge24.text;
        recordToken24hMetric(itemChain, baseAddr, badge24.num, { silent: true, skipBackfill: true });
      }
      out.push(itemObj);
      if (out.length >= 600) break;
    }

    applyWalletRemarksToItems(out);
    return filterItemsByChain(out, chainHint).slice(0, 300);
  }

  function parseGmgnMonitorCardsPayload(body, chainHint = '', period = '24h') {
    if (!body || typeof body !== 'object') return null;
    if ('code' in body && Number(body.code) !== 0) return null;
    let cards = findTapItemArray(body, ['address', 'wallets', 'netInflow']);
    if (!Array.isArray(cards)) {
      cards = findTapItemArray(body, ['address', 'wallets', 'net_inflow']);
    }
    if (!Array.isArray(cards)) {
      if (isExplicitEmptyTapPayload(body)) return [];
      return null;
    }

    const p = SORT_PERIODS.includes(period) ? period : '24h';
    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null')
      ? location.origin
      : 'https://gmgn.ai';
    const normHint = normChainSlug(chainHint);
    const fallbackChain = (normHint && normHint !== 'all') ? normHint : (normChainSlug(activeChain) || 'sol');
    const nowMs = Date.now();
    const out = [];
    const seen = new Set();

    for (const row of cards) {
      if (!row || typeof row !== 'object') continue;
      const addr = String(row.address || row.token_address || '').trim();
      if (!addr) continue;

      const itemChain = normChainSlug(row.chain || '') || fallbackChain;
      const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
      const dedupeKey = itemChain + ':' + normAddr;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const title = compact(row.symbol || row.name || '') || shortAddr(addr);
      const href = '/' + itemChain + '/token/' + addr;
      const avatar = unwrapImgUrl(row.logo || row.icon || '', origin)?.src || '';

      const tsMs = parseUnixTimestampMs(row.create_timestamp) ?? parseUnixTimestampMs(row.open_timestamp);
      const age = tsMs !== null ? formatRelativeAge(tsMs, nowMs) : '';

      const mcNumRaw = parseFiniteNum(row.market_cap ?? row.mcp ?? row.usd_market_cap);
      const mc = (Number.isFinite(mcNumRaw) && mcNumRaw > 0) ? formatCompactUsd(mcNumRaw) : '';

      const inflowNum = parseFiniteNum(row.netInflow ?? row.net_inflow);
      const inflowStr = Number.isFinite(inflowNum) ? formatSignedUsd(inflowNum) : '';

      const pctRatio = parseFiniteNum(row.priceChangePercent ?? row.price_change_percent);
      const pctNumRaw = Number.isFinite(pctRatio) ? (pctRatio * 100) : NaN;
      const pctRounded = Number.isFinite(pctNumRaw) ? (Math.round(pctNumRaw * 10000) / 10000) : NaN;
      const pctStr = Number.isFinite(pctRounded) ? formatSignedPct(pctRounded) : '';

      const value = inflowStr || pctStr;
      const pct = inflowStr ? pctStr : '';
      const down = Boolean(
        (value && value.includes('-'))
        || (inflowStr && inflowNum < 0)
        || (!inflowStr && Number.isFinite(pctRounded) && pctRounded < 0)
      );
      const pctDown = Boolean((pct && pct.startsWith('-')) || (Number.isFinite(pctRounded) && pctRounded < 0));

      const wallets = [];
      const rawWallets = Array.isArray(row.wallets) ? row.wallets : [];
      for (const w of rawWallets) {
        if (!w || typeof w !== 'object') continue;
        const wAddr = String(w.wallet_address || w.address || '').trim();
        const wHref = wAddr ? ('/' + itemChain + '/address/' + wAddr) : '';
        const rawRemark = compact(w.name || w.twitter_name || w.ens || '') || shortAddr(wAddr);
        const remarkHit = lookupWalletRemarkEntry([wHref, wAddr]);
        const remark = remarkHit?.mark || rawRemark;
        const color = remarkHit?.color ? sanitizeCssColor(remarkHit.color) : '';
        const wAvatar = unwrapImgUrl(w.avatar || '', origin)?.src || '';

        const wInflowNum = parseFiniteNum(w.net_inflow ?? w.netInflow);
        const wInflow = Number.isFinite(wInflowNum) ? formatSignedUsd(wInflowNum) : '';
        const wInflowDown = Boolean((wInflow && wInflow.includes('-')) || (Number.isFinite(wInflowNum) && wInflowNum < 0));

        const buysNum = parseFiniteNum(w.buys);
        const sellsNum = parseFiniteNum(w.sells);
        const buySell = (Number.isFinite(buysNum) || Number.isFinite(sellsNum))
          ? ((Number.isFinite(buysNum) ? buysNum : 0) + ' / ' + (Number.isFinite(sellsNum) ? sellsNum : 0))
          : '';

        const balNum = parseFiniteNum(w.balance);
        const balance = (Number.isFinite(balNum) && balNum > 0) ? formatCompactQty(balNum) : '';

        const rawWSide = String(w.side || '').trim().toLowerCase();
        const wIoc = w.is_open_or_close;
        const wOne = wIoc === 1 || wIoc === '1' || wIoc === true;
        const wZero = wIoc === 0 || wIoc === '0' || wIoc === false;
        let wAction = '';
        if (rawWSide === 'buy') wAction = wOne ? '建仓' : (wZero ? '加仓' : '买入');
        else if (rawWSide === 'open' || rawWSide === 'open_position') wAction = '建仓';
        else if (rawWSide === 'add' || rawWSide === 'add_position') wAction = '加仓';
        else if (rawWSide === 'sell') wAction = wOne ? '清仓' : (wZero ? '减仓' : '卖出');
        else if (rawWSide === 'close' || rawWSide === 'close_position' || rawWSide === 'clear' || rawWSide === 'clear_position') wAction = '清仓';
        else if (rawWSide === 'reduce' || rawWSide === 'reduce_position') wAction = '减仓';
        else if (rawWSide === 'trans_in' || rawWSide === 'transfer_in' || rawWSide === 'receive' || rawWSide === 'deposit') wAction = '转入';
        else if (rawWSide === 'trans_out' || rawWSide === 'transfer_out' || rawWSide === 'send' || rawWSide === 'withdraw') wAction = '转出';
        else if (rawWSide === 'transfer') wAction = '转账';
        else wAction = compact(w.side || '');

        const wTsMs = parseUnixTimestampMs(w.timestamp);
        const wAgo = wTsMs !== null ? formatRelativeAge(wTsMs, nowMs) : '';
        const wSide = parseTrackSide(wAction) || parseTrackSide(rawWSide);

        if (!remark && !balance && !buySell && !wInflow && !wAction) continue;
        const wObj = {
          remark,
          rawRemark,
          color,
          rawColor: '',
          avatar: wAvatar,
          balance,
          buySell,
          inflow: wInflow,
          inflowDown: wInflowDown,
          time: wAgo,
          ago: wAgo,
          action: wAction,
          side: wSide,
          href: wHref
        };
        if (wAddr) wObj.addr = wAddr;
        if (wTsMs !== null) wObj.ts = wTsMs;
        wallets.push(wObj);
        if (wallets.length >= 12) break;
      }

      const { price: monPrice, priceNum: monPriceNum } = extractPriceFromObj(row);
      const monLpMeta = resolveLaunchpadMeta(row, origin);

      const item = {
        kind: 'token',
        chain: itemChain,
        title,
        avatar,
        age,
        mc,
        value,
        pct,
        down,
        pctDown,
        href
      };
      if (monPrice && monPriceNum > 0) {
        item.price = monPrice;
        item.priceNum = monPriceNum;
      }
      if (monLpMeta.launchpad) item.launchpad = monLpMeta.launchpad;
      if (monLpMeta.launchpadIcon) item.launchpadIcon = monLpMeta.launchpadIcon;
      if (tsMs !== null) item.ts = tsMs;
      if (wallets.length > 0) item.wallets = wallets;
      if (Number.isFinite(pctRounded)) {
        item.pcts = { [p]: pctStr };
        item.pctNums = { [p]: pctRounded };
        item.pctPeriod = p;
        if (p === '24h') {
          item.pct24h = pctStr;
          item.pct24hNum = pctRounded;
          recordToken24hMetric(itemChain, addr, pctRounded, { silent: true, skipBackfill: true });
        } else if (p === '1h') { item.pct1h = pctStr; item.pct1hNum = pctRounded; }
        else if (p === '5m') { item.pct5m = pctStr; item.pct5mNum = pctRounded; }
      }
      out.push(item);
    }

    applyWalletRemarksToItems(out);
    return filterItemsByChain(out, chainHint).slice(0, 48);
  }

  function parseGmgnFavTokensPayload(body, chainHint = '') {
    if (!body || typeof body !== 'object') return null;
    if ('code' in body && Number(body.code) !== 0) return null;
    let rows = findTapItemArray(body, ['address', 'symbol', 'market_cap']);
    if (!Array.isArray(rows)) {
      rows = findTapItemArray(body, ['address', 'symbol', 'group_ids']);
    }
    if (!Array.isArray(rows)) {
      if (isExplicitEmptyTapPayload(body)) return [];
      return null;
    }

    const origin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null')
      ? location.origin
      : 'https://gmgn.ai';
    const normHint = normChainSlug(chainHint);
    const fallbackChain = (normHint && normHint !== 'all') ? normHint : (normChainSlug(activeChain) || 'sol');
    const out = [];
    const byKey = new Map();

    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const addr = String(row.address || row.token_address || '').trim();
      if (!addr) continue;

      const itemChain = normChainSlug(row.chain || '') || fallbackChain;
      const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
      const dedupeKey = itemChain + ':' + normAddr;

      const rawAdded = Number(row.created_at ?? row.added_time ?? row.addedTime ?? 0);
      const addedTime = (Number.isFinite(rawAdded) && rawAdded > 0)
        ? (rawAdded > 1e12 ? Math.floor(rawAdded / 1000) : rawAdded)
        : 0;

      const prev = byKey.get(dedupeKey);
      if (prev) {
        if (addedTime > (prev.addedTime || 0)) prev.addedTime = addedTime;
        continue;
      }

      const title = compact(row.symbol || row.name || '') || shortAddr(addr);
      const avatar = unwrapImgUrl(row.logo || row.icon || '', origin)?.src || '';
      const href = '/' + itemChain + '/token/' + addr;

      const mcNumRaw = parseFiniteNum(row.market_cap ?? row.mcp ?? row.usd_market_cap);
      const mcNum = (Number.isFinite(mcNumRaw) && mcNumRaw > 0) ? mcNumRaw : 0;
      const mc = mcNum > 0 ? formatCompactUsd(mcNum) : '';
      const { price, priceNum } = extractPriceFromObj(row);
      const lpMeta = resolveLaunchpadMeta(row, origin);

      const p5Raw = parseFiniteNum(row.price_change_percent5m);
      const p1Raw = parseFiniteNum(row.price_change_percent1h);
      const p24Raw = parseFiniteNum(row.price_change_percent24h ?? row.price_change_percent);
      const pct5mNum = Number.isFinite(p5Raw) ? p5Raw : null;
      const pct1hNum = Number.isFinite(p1Raw) ? p1Raw : null;
      const pct24hNum = Number.isFinite(p24Raw) ? p24Raw : null;
      const pct5m = pct5mNum !== null ? formatSignedPct(pct5mNum) : '';
      const pct1h = pct1hNum !== null ? formatSignedPct(pct1hNum) : '';
      const pct24h = pct24hNum !== null ? formatSignedPct(pct24hNum) : '';

      const pcts = {};
      const pctNums = {};
      if (pct5mNum !== null) { pcts['5m'] = pct5m; pctNums['5m'] = pct5mNum; }
      if (pct1hNum !== null) { pcts['1h'] = pct1h; pctNums['1h'] = pct1hNum; }
      if (pct24hNum !== null) { pcts['24h'] = pct24h; pctNums['24h'] = pct24hNum; }

      const value = pct24h || pct1h || pct5m || '';
      const primaryNum = pct24hNum ?? pct1hNum ?? pct5mNum;
      const down = Boolean((value && value.startsWith('-')) || (primaryNum !== null && primaryNum < 0));

      const item = {
        kind: 'token',
        chain: itemChain,
        title,
        avatar,
        age: '',
        mc,
        mcNum,
        pct5m,
        pct1h,
        pct24h,
        pct5mNum,
        pct1hNum,
        pct24hNum,
        value,
        pct: '',
        down,
        pctDown: false,
        href
      };
      if (price && priceNum > 0) {
        item.price = price;
        item.priceNum = priceNum;
      }
      if (lpMeta.launchpad) item.launchpad = lpMeta.launchpad;
      if (lpMeta.launchpadIcon) item.launchpadIcon = lpMeta.launchpadIcon;
      if (addedTime > 0) item.addedTime = addedTime;
      if (Object.keys(pcts).length > 0) {
        item.pcts = pcts;
        item.pctNums = pctNums;
      }
      if (pct24hNum !== null) recordToken24hMetric(itemChain, addr, pct24hNum, { silent: true, skipBackfill: true });
      byKey.set(dedupeKey, item);
      out.push(item);
    }

    if (out.some(it => (it.addedTime || 0) > 0)) {
      out.sort((a, b) => (b.addedTime || 0) - (a.addedTime || 0));
    }
    return filterItemsByChain(out, chainHint).slice(0, 60);
  }

  function extractGmgnWsRecords(body) {
    const tokenTicks = [];
    const trackRows = [];
    const monitorCards = [];
    const twitterMsgs = [];
    if (!body || typeof body !== 'object') return { tokenTicks, trackRows, monitorCards, twitterMsgs };
    const seen = new Set();
    const WS_ARRAY_CAP = 5000;
    const PER_ELEM_BUDGET = 32;
    const MAX_DEPTH = 8;
    const WRAPPER_KEYS = ['data', 'payload', 'token', 'tokens', 'rank', 'list', 'items', 'hits', 'trades', 'messages', 'msg'];
    let totalVisited = 0;

    const visitElement = (root, depth) => {
      if (!root || typeof root !== 'object' || depth > MAX_DEPTH || totalVisited >= 160000) return;
      if (Array.isArray(root)) {
        if (seen.has(root)) return;
        seen.add(root);
        const cap = Math.min(root.length, WS_ARRAY_CAP);
        for (let i = 0; i < cap; i++) {
          visitElement(root[i], depth + 1);
        }
        return;
      }
      const queue = [{ node: root, depth }];
      let head = 0;
      let elemNodes = 0;
      while (head < queue.length && elemNodes < PER_ELEM_BUDGET && totalVisited < 160000) {
        const { node, depth: d } = queue[head++];
        if (!node || typeof node !== 'object' || d > MAX_DEPTH) continue;
        if (Array.isArray(node)) {
          if (seen.has(node)) continue;
          seen.add(node);
          const cap = Math.min(node.length, WS_ARRAY_CAP);
          for (let i = 0; i < cap; i++) {
            visitElement(node[i], d + 1);
          }
          continue;
        }
        if (seen.has(node)) continue;
        seen.add(node);
        elemNodes++;
        totalVisited++;

        const addr = String(node.address || node.token_address || node.base_address || '').trim();
        const hasMetrics = node.market_cap != null || node.mcp != null || node.usd_market_cap != null || node.mkt_cap != null || node.mc != null
          || node.price_usd != null || node.price != null || node.usd_price != null || node.current_price_usd != null || node.uprice != null
          || node.total_supply != null || node.supply != null || node.circulating_supply != null
          || node.price_change_percent != null || node.price_change_percent24h != null || node.price_change_percent1h != null || node.price_change_percent5m != null
          || node.pct_5m != null || node.pct_1h != null || node.pct_24h != null || node.change_5m != null || node.change_1h != null || node.change_24h != null;
        if (node.maker && (node.base_address || node.token_address) && node.side) {
          trackRows.push(node);
        }
        if (addr && Array.isArray(node.wallets) && node.wallets.length) {
          monitorCards.push(node);
        }
        if (addr && hasMetrics) {
          tokenTicks.push(node);
        }
        if ((node.tw_type || node.tweet_id) && (node.content?.text || node.text)) {
          twitterMsgs.push(node);
        }
        for (let k = 0; k < WRAPPER_KEYS.length; k++) {
          const child = node[WRAPPER_KEYS[k]];
          if (child && typeof child === 'object') {
            if (Array.isArray(child)) {
              if (!seen.has(child)) {
                seen.add(child);
                const cap = Math.min(child.length, WS_ARRAY_CAP);
                for (let i = 0; i < cap; i++) {
                  visitElement(child[i], d + 1);
                }
              }
            } else {
              queue.push({ node: child, depth: d + 1 });
            }
          }
        }
      }
    };

    visitElement(body, 0);
    return { tokenTicks, trackRows, monitorCards, twitterMsgs };
  }

  function overlayGmgnLiveWsTicks(items, chainFallback = '') {
    if (!Array.isArray(items) || !items.length || !liveWsMetricsMap.size) return items;
    const now = Date.now();
    const fallbackChain = normChainSlug(chainFallback || '') || '';
    let anyChanged = false;
    const mapped = items.map(it => {
      if (!it || typeof it !== 'object' || it.kind === 'track') return it;
      const { key, normAddr } = parseTokenHrefInfo(it.href || '', it.chain || fallbackChain);
      if (!normAddr) return it;
      const ch = normChainSlug(it.chain || fallbackChain || '') || '';
      const wsTick = (key && liveWsMetricsMap.get(key))
        || (ch && liveWsMetricsMap.get(ch + ':' + normAddr))
        || liveWsMetricsMap.get('*:' + normAddr)
        || null;
      if (!wsTick || !wsTick.ts || (now - wsTick.ts) >= 60000) return it;
      let itemChanged = false;
      const next = { ...it };
      if (wsTick.mc && next.mc !== wsTick.mc) {
        next.mc = wsTick.mc;
        next.mcNum = wsTick.mcNum;
        itemChanged = true;
      }
      if (wsTick.price && (next.price !== wsTick.price || next.priceNum !== wsTick.priceNum)) {
        next.price = wsTick.price;
        next.priceNum = wsTick.priceNum;
        itemChanged = true;
      }
      if (wsTick.launchpad && !next.launchpad) {
        next.launchpad = wsTick.launchpad;
        itemChanged = true;
      }
      if (wsTick.launchpadIcon && !next.launchpadIcon) {
        next.launchpadIcon = wsTick.launchpadIcon;
        itemChanged = true;
      }
      const pcts = { ...(next.pcts || {}) };
      const pctNums = { ...(next.pctNums || {}) };
      if (wsTick.pct5m && next.pct5m !== wsTick.pct5m) { next.pct5m = wsTick.pct5m; next.pct5mNum = wsTick.pct5mNum; pcts['5m'] = wsTick.pct5m; pctNums['5m'] = wsTick.pct5mNum; itemChanged = true; }
      if (wsTick.pct1h && next.pct1h !== wsTick.pct1h) { next.pct1h = wsTick.pct1h; next.pct1hNum = wsTick.pct1hNum; pcts['1h'] = wsTick.pct1h; pctNums['1h'] = wsTick.pct1hNum; itemChanged = true; }
      if (wsTick.pct24h && next.pct24h !== wsTick.pct24h) {
        next.pct24h = wsTick.pct24h;
        next.pct24hNum = wsTick.pct24hNum;
        pcts['24h'] = wsTick.pct24h;
        pctNums['24h'] = wsTick.pct24hNum;
        if (next.kind !== 'monitor') {
          next.value = wsTick.pct24h;
          next.down = wsTick.pct24h.startsWith('-');
        }
        itemChanged = true;
      }
      if (!itemChanged) return it;
      next.pcts = pcts;
      next.pctNums = pctNums;
      anyChanged = true;
      return next;
    });
    return anyChanged ? mapped : items;
  }

  function applyGmgnLiveTokenTicks(tokenTicks, chainHint = '') {
    if (!Array.isArray(tokenTicks) || !tokenTicks.length) return false;
    const byNorm = new Map();
    const now = Date.now();
    for (const raw of tokenTicks) {
      const addr = String(raw.address || raw.token_address || raw.base_address || '').trim();
      if (!addr) continue;
      const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
      const rawChainSlug = normChainSlug(raw.chain || '') || '';
      const ch = rawChainSlug || normChainSlug(chainHint || '') || '';
      const mcRaw = parseFiniteNum(raw.market_cap ?? raw.mcp ?? raw.usd_market_cap ?? raw.mkt_cap ?? raw.mc);
      const { price: priceStr, priceNum: parsedPriceRaw } = extractPriceFromObj(raw);
      const priceRaw = parsedPriceRaw > 0 ? parsedPriceRaw : NaN;
      const lpMeta = resolveLaunchpadMeta(raw);
      const supplyRaw = parseFiniteNum(raw.total_supply ?? raw.supply ?? raw.circulating_supply);
      const prevSupply = (ch && liveWsMetricsMap.get(ch + ':' + normAddr)?.supply) || (!rawChainSlug && liveWsMetricsMap.get('*:' + normAddr)?.supply) || NaN;
      const effSupply = (Number.isFinite(supplyRaw) && supplyRaw > 0) ? supplyRaw : prevSupply;
      const effMc = (Number.isFinite(mcRaw) && mcRaw > 0)
        ? mcRaw
        : ((Number.isFinite(priceRaw) && priceRaw > 0 && Number.isFinite(effSupply) && effSupply > 0) ? (priceRaw * effSupply) : NaN);
      const p5Raw = parseFiniteNum(raw.price_change_percent5m ?? raw.price_change_5m_percent ?? raw.pct_5m ?? raw.change_5m ?? raw.price_5m_change);
      const p1Raw = parseFiniteNum(raw.price_change_percent1h ?? raw.price_change_1h_percent ?? raw.pct_1h ?? raw.change_1h ?? raw.price_1h_change);
      const p24Raw = parseFiniteNum(raw.price_change_percent24h ?? raw.price_change_24h_percent ?? raw.price_change_percent ?? raw.pct_24h ?? raw.change_24h ?? raw.price_24h_change);
      const entry = { ts: now };
      if (Number.isFinite(effSupply) && effSupply > 0) entry.supply = effSupply;
      if (Number.isFinite(effMc) && effMc > 0) {
        entry.mcNum = effMc;
        entry.mc = formatCompactUsd(effMc);
      }
      if (priceStr && Number.isFinite(priceRaw) && priceRaw > 0) {
        entry.priceNum = priceRaw;
        entry.price = priceStr;
      }
      if (lpMeta.launchpad) entry.launchpad = lpMeta.launchpad;
      if (lpMeta.launchpadIcon) entry.launchpadIcon = lpMeta.launchpadIcon;
      if (Number.isFinite(p5Raw)) { entry.pct5mNum = p5Raw; entry.pct5m = formatSignedPct(p5Raw); }
      if (Number.isFinite(p1Raw)) { entry.pct1hNum = p1Raw; entry.pct1h = formatSignedPct(p1Raw); }
      if (Number.isFinite(p24Raw)) {
        entry.pct24hNum = p24Raw;
        entry.pct24h = formatSignedPct(p24Raw);
        recordToken24hMetric(ch, normAddr, p24Raw, { skipBackfill: true });
      }
      const hasDisplayTick = Boolean(entry.mc || entry.price || entry.launchpad || entry.launchpadIcon || entry.pct5m || entry.pct1h || entry.pct24h);
      if (!hasDisplayTick && !entry.supply) continue;
      if (ch) {
        const ck = ch + ':' + normAddr;
        const prevCk = liveWsMetricsMap.get(ck) || {};
        liveWsMetricsMap.set(ck, { ...prevCk, ...entry });
        if (hasDisplayTick) byNorm.set(ck, { ...(byNorm.get(ck) || {}), ...entry });
      }
      if (!rawChainSlug) {
        const wk = '*:' + normAddr;
        const prevWk = liveWsMetricsMap.get(wk) || {};
        liveWsMetricsMap.set(wk, { ...prevWk, ...entry });
        if (hasDisplayTick) byNorm.set(wk, { ...(byNorm.get(wk) || {}), ...entry });
      }
    }
    if (!byNorm.size) return false;
    if (typeof document !== 'undefined' && document.hidden) {
      wsTicksWhileHidden = true;
      return true;
    }
    let updatedAny = false;
    const touchedScopes = [];
    for (const [k, list] of memCache.entries()) {
      if (!Array.isArray(list) || !list.length) continue;
      const { chain, feedKey, isGlobal } = parseCacheScope(k);
      if (isGlobal) continue;
      if (feedKey === 'track') {
        let trackChanged = false;
        const trackTouched = new Set();
        const nextTrack = list.map(it => {
          if (!it || it.kind !== 'track' || !it.href) return it;
          const info = parseTokenHrefInfo(it.href, it.chain || chain);
          if (!info.normAddr) return it;
          const tick = (info.chain && byNorm.get(info.chain + ':' + info.normAddr)) || byNorm.get('*:' + info.normAddr);
          if (!tick || !Number.isFinite(tick.pct24hNum)) return it;
          const b = formatToken24hBadge(tick.pct24hNum);
          if (!b || (it.pct24hNum === b.num && it.pct24h === b.text)) return it;
          trackChanged = true;
          if (info.key) trackTouched.add(info.key);
          trackTouched.add('*:' + info.normAddr);
          return { ...it, pct24hNum: b.num, pct24h: b.text };
        });
        if (trackChanged) {
          memCache.set(k, nextTrack);
          memCacheTs.set(k, now);
          touchedScopes.push({ chain, feedKey, items: nextTrack, touchedKeys: trackTouched });
          updatedAny = true;
        }
        continue;
      }
      let listChanged = false;
      const touchedKeys = new Set();
      const nextList = list.map(it => {
        const m = matchTokenPath(it?.href || '') ? it.href.match(/\/token\/([^/?#]+)/i) : null;
        const addr = m ? m[1] : '';
        if (!addr) return it;
        const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
        const ch = normChainSlug(it.chain || chain || '') || '';
        const tick = (ch && byNorm.get(ch + ':' + normAddr)) || byNorm.get('*:' + normAddr);
        if (!tick) return it;
        let itemChanged = false;
        const next = { ...it };
        if (tick.mc && next.mc !== tick.mc) { next.mc = tick.mc; next.mcNum = tick.mcNum; itemChanged = true; }
        if (tick.price && (next.price !== tick.price || next.priceNum !== tick.priceNum)) { next.price = tick.price; next.priceNum = tick.priceNum; itemChanged = true; }
        if (tick.launchpad && !next.launchpad) { next.launchpad = tick.launchpad; itemChanged = true; }
        if (tick.launchpadIcon && !next.launchpadIcon) { next.launchpadIcon = tick.launchpadIcon; itemChanged = true; }
        const pcts = { ...(next.pcts || {}) };
        const pctNums = { ...(next.pctNums || {}) };
        if (tick.pct5m && next.pct5m !== tick.pct5m) { next.pct5m = tick.pct5m; next.pct5mNum = tick.pct5mNum; pcts['5m'] = tick.pct5m; pctNums['5m'] = tick.pct5mNum; itemChanged = true; }
        if (tick.pct1h && next.pct1h !== tick.pct1h) { next.pct1h = tick.pct1h; next.pct1hNum = tick.pct1hNum; pcts['1h'] = tick.pct1h; pctNums['1h'] = tick.pct1hNum; itemChanged = true; }
        if (tick.pct24h && next.pct24h !== tick.pct24h) {
          next.pct24h = tick.pct24h; next.pct24hNum = tick.pct24hNum; pcts['24h'] = tick.pct24h; pctNums['24h'] = tick.pct24hNum;
          if (feedKey !== 'monitor' && next.kind !== 'monitor') {
            next.value = tick.pct24h;
            next.down = tick.pct24h.startsWith('-');
          }
          itemChanged = true;
        }
        if (!itemChanged) return it;
        next.pcts = pcts;
        next.pctNums = pctNums;
        listChanged = true;
        if (ch) touchedKeys.add(ch + ':' + normAddr);
        touchedKeys.add('*:' + normAddr);
        return next;
      });
      if (listChanged) {
        memCache.set(k, nextList);
        memCacheTs.set(k, now);
        touchedScopes.push({ chain, feedKey, items: nextList, touchedKeys });
        updatedAny = true;
      }
    }
    if (updatedAny) {
      cacheDirty = true;
      if (!wsTickPersistTimer && typeof setTimeout === 'function') {
        wsTickPersistTimer = setTimeout(() => {
          wsTickPersistTimer = 0;
          if (cacheDirty) flushMemCacheNow();
        }, 5000);
        if (typeof wsTickPersistTimer?.unref === 'function') wsTickPersistTimer.unref();
      }
      if (dock?.isConnected) {
        for (const sc of touchedScopes) syncTouchedRowsForFeed(sc.chain, sc.feedKey, sc.items, sc.touchedKeys);
      }
    }
    return updatedAny;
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
  const WS_DOM_LAG_RETRY_MS = 220;
  const gmgnNativePollState = new Map();

  function cancelGmgnNativePoll() {
    if (wsTickPersistTimer && typeof clearTimeout === 'function') {
      try { clearTimeout(wsTickPersistTimer); } catch {}
    }
    wsTickPersistTimer = 0;
    for (const st of gmgnNativePollState.values()) {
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
    gmgnNativePollState.clear();
  }

  function scheduleGmgnNativePoll(base) {
    if (base !== 'track' && base !== 'monitor') return false;
    if (!dock?.isConnected || (typeof document !== 'undefined' && document.hidden)) return false;
    const hasOpenCol = getCols().some(col => !col.collapsed && feedBaseKey(feedKeyForCol(col)) === base);
    if (!hasOpenCol) return false;

    let st = gmgnNativePollState.get(base);
    if (!st) {
      st = { lastAt: 0, pending: false, timer: 0, retryTimer: 0 };
      gmgnNativePollState.set(base, st);
    }

    const sigForList = list => {
      if (!Array.isArray(list) || !list.length) return '0';
      const top = list[0];
      return `${list.length}:${top?.id || top?.href || top?.symbol || ''}:${top?.ts || ''}`;
    };

    const captureBaseSigs = () => {
      const snaps = [];
      for (const col of getCols()) {
        if (col.collapsed) continue;
        const fk = feedKeyForCol(col);
        if (feedBaseKey(fk) !== base) continue;
        const tc = resolveColChain(col);
        snaps.push({ fk, tc, sig: sigForList(getCache(tc, fk)) });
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
      if (!dock?.isConnected || (typeof document !== 'undefined' && document.hidden)) return;
      st.lastAt = Date.now();
      for (const col of getCols()) {
        if (col.collapsed) continue;
        const fk = feedKeyForCol(col);
        if (feedBaseKey(fk) !== base) continue;
        const tc = resolveColChain(col);
        tapFreshAt.delete(cacheId(tc, fk));
      }
      const beforeSnaps = isRetry ? [] : captureBaseSigs();
      pollAll();
      if (!isRetry && !st.pending && !st.timer && typeof setTimeout === 'function') {
        const unchanged = beforeSnaps.length > 0 && beforeSnaps.every(s => sigForList(getCache(s.tc, s.fk)) === s.sig);
        if (unchanged) {
          st.retryTimer = setTimeout(() => {
            st.retryTimer = 0;
            if (!st.pending && !st.timer && dock?.isConnected) firePoll(true);
          }, WS_DOM_LAG_RETRY_MS);
          if (typeof st.retryTimer?.unref === 'function') st.retryTimer.unref();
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
        if (st.pending && dock?.isConnected) firePoll(false);
      }, wait);
      if (typeof st.timer?.unref === 'function') st.timer.unref();
    }
    return true;
  }

  function isSiteDisabled() {
    try {
      return document?.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true'
        || currentOpts?.enabled === false;
    } catch {
      return false;
    }
  }

  function handleGmgnTapMessage(data, source = null, origin = undefined) {
    try {
      if (isSiteDisabled()) return false;
      const expectedOrigin = (typeof location !== 'undefined' && location.origin) ? location.origin : '';
      if (origin !== undefined) {
        if (!expectedOrigin || expectedOrigin === 'null' || origin !== expectedOrigin) return false;
      }
      if (!data || typeof data !== 'object') return false;
      if (data.__xxsbTap !== 1 || data.v !== 1 || data.status !== 200) return false;
      if (typeof data.path !== 'string' || !data.path) return false;
      if (!data.body || typeof data.body !== 'object') return false;

      const isTopWin = Boolean(typeof window !== 'undefined' && window && source === window);
      const isGlobal = Boolean(typeof globalThis !== 'undefined' && globalThis && source === globalThis);
      let srcFrame = null;
      for (const f of frames.values()) {
        if (f && f.contentWindow && f.contentWindow === source) {
          srcFrame = f;
          break;
        }
      }
      if (!source || (!isTopWin && !isGlobal && !srcFrame)) return false;

      const path = data.path;
      const rawSearch = typeof data.search === 'string' ? data.search : '';
      let sp = null;
      try { sp = new URLSearchParams(rawSearch); } catch { sp = null; }
      const frameFeed = String(data.frameFeed || srcFrame?.dataset?.xxsbFrame || '');
      const frameChain = srcFrame ? normChainSlug(srcFrame.dataset?.xxsbChain || '') : '';
      const now = Date.now();
      const cols = getCols();
      const zh = isZh();

      if (data.event === 'mutation') {
        const isTokenMut = path.includes('follow_token') || path.includes('/follow/follow_token');
        if (isTokenMut) {
          const mutChain = (sp ? normChainSlug(sp.get('chain') || '') : '') || frameChain || normChainSlug(activeChain) || '';
          markFavMutation(mutChain);
          const isUnfollowMut = path.includes('unfollow') || path.includes('delete');
          if (!isUnfollowMut) {
            const mutAddr = String(
              (sp && (sp.get('address') || sp.get('token_address') || sp.get('token')))
              || data.body?.address
              || data.body?.token_address
              || data.body?.data?.address
              || ''
            ).trim();
            if (mutAddr && mutChain) {
              clearFavTombstones(mutChain + ':' + mutAddr);
            } else if (!mutAddr) {
              clearFavTombstones();
            }
          }
        }
        try {
          globalThis.xxWalletRemarks?.refresh?.();
          if (typeof setTimeout === 'function') {
            const t = setTimeout(() => { try { globalThis.xxWalletRemarks?.refresh?.(); } catch {} }, 150);
            if (typeof t?.unref === 'function') t.unref();
          }
        } catch {}
        for (const k of [...tapFreshAt.keys()]) {
          const sk = String(k || '');
          if (isTokenMut) {
            if (sk === 'fav' || sk.endsWith(':fav')) tapFreshAt.delete(k);
          } else {
            if (sk === 'track' || sk.endsWith(':track') || sk === 'monitor' || sk.endsWith(':monitor')) {
              tapFreshAt.delete(k);
            }
          }
        }
        if (dock?.isConnected && !(typeof document !== 'undefined' && document.hidden)) {
          for (const col of cols) {
            if (col.collapsed) continue;
            const fk = feedKeyForCol(col);
            const base = feedBaseKey(fk);
            if (base !== 'track' && base !== 'monitor' && base !== 'fav') continue;
            const tc = resolveColChain(col);
            if (base === 'fav') {
              if (isTokenMut) {
                clearGmgnApiFallback(cacheId(tc, fk));
                triggerFeedLoad(fk, false, tc);
              }
              continue;
            }
            if (!isTokenMut) clearGmgnApiFallback(cacheId(tc, fk));
          }
          if (!isTokenMut) {
            scheduleGmgnNativePoll('track');
            scheduleGmgnNativePoll('monitor');
            pollAll();
          }
        }
        return true;
      }

      if (data.transport === 'ws' || data.transport === 'sse') {
        const { tokenTicks, trackRows, monitorCards, twitterMsgs } = extractGmgnWsRecords(data.body);
        let handled = false;
        const hintChain = frameChain || normChainSlug(activeChain) || 'sol';
        if (tokenTicks.length && applyGmgnLiveTokenTicks(tokenTicks, hintChain)) handled = true;
        if (trackRows.length) {
          scheduleGmgnNativePoll('track');
          handled = true;
        }
        if (monitorCards.length) {
          scheduleGmgnNativePoll('monitor');
          handled = true;
        }
        if (twitterMsgs.length) {
          const baseOrigin = expectedOrigin || 'https://gmgn.ai';
          const parsedTw = (parseGmgnTwitterMessagesPayload({ code: 0, data: twitterMsgs }, hintChain, baseOrigin, { zh }) || [])
            .filter(isValidWsTwitterItem);
          if (parsedTw.length) {
            const prev = getCache('', 'twitter_all') || [];
            const { items: merged, newKeys } = mergeStreamItems(prev, parsedTw, cacheCapForFeed('twitter_all'), null);
            saveCache('', 'twitter_all', merged);
            if (dock?.isConnected) syncViewsForFeed('', 'twitter_all', merged, '', newKeys);
            handled = true;
          }
        }
        return handled;
      }

      if (path.startsWith('/vas/api/v1/follow/follow_wallet_trade_list')) {
        const qChainsAll = sp ? [...sp.getAll('chain'), ...sp.getAll('chains')].filter(Boolean) : [];
        const qChainJoined = qChainsAll.join(',');
        const isMultiQuery = qChainsAll.length > 1 || qChainJoined.includes(',');
        const qChain = (!isMultiQuery && qChainsAll[0]) ? normChainSlug(qChainsAll[0]) : '';
        const explicitScope = (frameChain && frameChain !== 'all')
          ? frameChain
          : ((qChain && qChain !== 'all') ? qChain : '');
        const parsed = parseGmgnTrackTradesPayload(data.body, explicitScope);
        if (parsed === null) return false;

        const applyTrackScope = (targetChain, scopedItems) => {
          const normTarget = normChainSlug(targetChain);
          const tKey = cacheId(normTarget, 'track');
          const scopeChain = resolveScopeChainForCache(normTarget, 'track');
          feedTries.set(tKey, 0);
          loadingFeeds.delete(tKey);
          tapFreshAt.set(tKey, now);
          if (scopedItems.length > 0) {
            feedEmptyMsg.delete(tKey);
            const prev = getCache(normTarget, 'track') || [];
            const { items: merged, newKeys } = mergeStreamItems(prev, scopedItems, cacheCapForFeed('track'), scopeChain ? { chain: scopeChain } : null);
            saveCache(normTarget, 'track', merged);
            if (dock?.isConnected) syncViewsForFeed(normTarget, 'track', merged, '', newKeys);
          } else {
            const cached = getCache(normTarget, 'track');
            if (cached?.length) {
              if (dock?.isConnected) syncViewsForFeed(normTarget, 'track', cached);
            } else {
              const msg = zh ? '暂无追踪记录' : 'No tracked trades yet';
              feedEmptyMsg.set(tKey, msg);
              if (dock?.isConnected) syncViewsForFeed(normTarget, 'track', [], msg);
            }
          }
        };

        if (explicitScope) {
          applyTrackScope(explicitScope, parsed);
          const hasAllCol = cols.some(c => !c.collapsed && feedKeyForCol(c) === 'track' && resolveColChain(c) === '');
          if (hasAllCol && (frameChain === 'all' || !hasFrameForFeed('track', 'all')) && parsed.length > 0) {
            applyTrackScope('', parsed);
          }
          return true;
        }

        applyTrackScope('', parsed);
        if (frameChain !== 'all' && qChain !== 'all') {
          const seenTrackChains = new Set();
          for (const c of cols) {
            if (c.collapsed || feedKeyForCol(c) !== 'track') continue;
            const colChain = resolveColChain(c);
            if (!colChain || colChain === 'all' || seenTrackChains.has(colChain)) continue;
            seenTrackChains.add(colChain);
            const scoped = filterCacheScopeItems(parsed, colChain, 'track');
            if (scoped.length > 0 || parsed.length === 0) {
              applyTrackScope(colChain, scoped);
            }
          }
        }
        return true;
      }

      if (path.startsWith('/vas/api/v1/follow_cards/cards/')) {
        const m = path.match(/^\/vas\/api\/v1\/follow_cards\/cards\/([^/]+)\/([^/?#]+)/i);
        const pathChain = normChainSlug(m?.[1] || '');
        const tapPeriod = String(m?.[2] || sp?.get('period') || '').trim().toLowerCase();
        if (!SORT_PERIODS.includes(tapPeriod)) return false;
        const targetChain = (pathChain && pathChain !== 'all')
          ? pathChain
          : ((frameChain && frameChain !== 'all') ? frameChain : (normChainSlug(activeChain) || ''));
        if (!targetChain) return false;

        const monMatchChain = c => {
          const cc = resolveColChain(c);
          if (cc === targetChain) return true;
          const cf = cleanColChainFilter(c.chainFilter);
          return cf === 'auto' && !activeChain;
        };
        const activeMonCols = cols.filter(c => !c.collapsed && c.active === 'monitor' && monMatchChain(c));
        let wantedPeriods;
        if (activeMonCols.length > 0) {
          wantedPeriods = new Set(activeMonCols.map(c => cleanColTokSort(c.tokSort).period));
        } else {
          const capMonCols = cols.filter(c => (c.active === 'monitor' || (Array.isArray(c.tabs) && c.tabs.includes('monitor'))) && monMatchChain(c));
          wantedPeriods = capMonCols.length > 0
            ? new Set(capMonCols.map(c => cleanColTokSort(c.tokSort).period))
            : new Set(['24h']);
        }
        if (!wantedPeriods.has(tapPeriod)) return false;

        const parsed = parseGmgnMonitorCardsPayload(data.body, targetChain, tapPeriod);
        if (parsed === null) return false;
        const tKey = cacheId(targetChain, 'monitor');
        feedTries.set(tKey, 0);
        loadingFeeds.delete(tKey);
        tapFreshAt.set(tKey, now);
        if (parsed.length > 0) {
          const freshParsed = overlayGmgnLiveWsTicks(parsed, targetChain);
          feedEmptyMsg.delete(tKey);
          saveCache(targetChain, 'monitor', freshParsed);
          if (dock?.isConnected) syncViewsForFeed(targetChain, 'monitor', freshParsed);
        } else {
          clearCache(targetChain, 'monitor');
          const msg = zh ? '暂无监控代币' : 'No monitored tokens yet';
          feedEmptyMsg.set(tKey, msg);
          if (dock?.isConnected) syncViewsForFeed(targetChain, 'monitor', [], msg);
        }
        return true;
      }

      if (path.startsWith('/api/v1/follow_token/following_group_tokens/')) {
        const m = path.match(/^\/api\/v1\/follow_token\/following_group_tokens\/([^/?#]+)/i);
        const pathChain = normChainSlug(m?.[1] || '');
        const qChain = sp ? normChainSlug(sp.get('chain') || '') : '';
        const targetChain = (pathChain && pathChain !== 'all')
          ? pathChain
          : ((qChain && qChain !== 'all') ? qChain : ((frameChain && frameChain !== 'all') ? frameChain : (normChainSlug(activeChain) || '')));
        if (!targetChain) return false;

        const rawParsed = parseGmgnFavTokensPayload(data.body, targetChain);
        if (rawParsed === null) return false;
        const parsed = filterFavTombstones(rawParsed, targetChain);
        const tKey = cacheId(targetChain, 'fav');
        const reqGroupId = sp ? String(sp.get('group_id') || sp.get('groupId') || '').trim() : '';
        const isSingleGroupReq = Boolean(reqGroupId && reqGroupId !== 'all' && reqGroupId !== '0');
        const isFavFeederFrame = frameFeed === 'fav';
        const prevFav = getCache(targetChain, 'fav') || [];
        const protectPartial = prevFav.length > 0 && !hasRecentFavMutation(targetChain) && (
          (isSingleGroupReq && parsed.length < prevFav.length)
          || (!isFavFeederFrame && parsed.length < prevFav.length)
        );
        feedTries.set(tKey, 0);
        loadingFeeds.delete(tKey);
        tapFreshAt.set(tKey, now);
        if (protectPartial) {
          const nextFav = parsed.length > 0
            ? overlayGmgnLiveWsTicks(mergePartialFavUpdates(prevFav, parsed, targetChain), targetChain)
            : prevFav;
          feedEmptyMsg.delete(tKey);
          if (parsed.length > 0) saveCache(targetChain, 'fav', nextFav);
          if (dock?.isConnected) syncViewsForFeed(targetChain, 'fav', nextFav);
          return true;
        }
        if (parsed.length > 0) {
          const freshParsed = overlayGmgnLiveWsTicks(parsed, targetChain);
          feedEmptyMsg.delete(tKey);
          saveCache(targetChain, 'fav', freshParsed);
          if (dock?.isConnected) syncViewsForFeed(targetChain, 'fav', freshParsed);
        } else {
          clearCache(targetChain, 'fav');
          const msg = zh ? '暂无收藏代币' : 'No watchlisted tokens';
          feedEmptyMsg.set(tKey, msg);
          if (dock?.isConnected) syncViewsForFeed(targetChain, 'fav', [], msg);
        }
        return true;
      }

      if (path.startsWith('/vas/api/v1/twitter/messages')) {
        const xTab = String(data.xTab || '').trim().toLowerCase();
        const mappedXTab = xTab === 'user'
          ? 'twitter_mine'
          : (xTab === 'recommended'
            ? 'twitter_rec'
            : (xTab === 'featured' ? 'twitter_all' : ''));
        if (xTab && !mappedXTab) return false;

        const isSpecificTwitterFrame = frameFeed === 'twitter_mine' || frameFeed === 'twitter_rec' || frameFeed === 'twitter_all';
        let targetFeedKey = '';
        if (isSpecificTwitterFrame) {
          if (mappedXTab) {
            if (mappedXTab !== frameFeed) return false;
            targetFeedKey = frameFeed;
          } else {
            const srcNorm = srcFrame?.dataset?.xxsbUrl || '';
            const srcSt = srcNorm ? frameState.get(srcNorm) : null;
            if (srcSt && srcSt.phase === 'switching') return false;
            targetFeedKey = frameFeed;
          }
        } else {
          targetFeedKey = mappedXTab || 'twitter_all';
        }

        const baseOrigin = expectedOrigin || 'https://gmgn.ai';
        const parsed = parseGmgnTwitterMessagesPayload(data.body, activeChain || 'sol', baseOrigin, { zh });
        if (parsed === null) return false;
        const tKey = cacheId('', targetFeedKey);
        feedTries.set(tKey, 0);
        loadingFeeds.delete(tKey);
        tapFreshAt.set(tKey, now);
        if (parsed.length > 0) {
          feedEmptyMsg.delete(tKey);
          const prev = getCache('', targetFeedKey) || [];
          const { items: merged, newKeys } = mergeStreamItems(prev, parsed, cacheCapForFeed(targetFeedKey), null);
          saveCache('', targetFeedKey, merged);
          if (dock?.isConnected) syncViewsForFeed('', targetFeedKey, merged, '', newKeys);
        } else {
          clearCache('', targetFeedKey);
          const msg = targetFeedKey === 'twitter_mine'
            ? (zh ? '「我的关注」暂无动态（若还没关注博主，请点上方「配置账号 ↗」添加）' : 'No tweets in "Following/Mine" yet (click Setup ↗ to add accounts)')
            : (targetFeedKey === 'twitter_rec'
              ? (zh ? '「推荐动态」暂无内容' : 'No tweets in "Recommended" yet')
              : (zh ? '「精选动态」暂无内容' : 'No tweets in "Featured" yet'));
          feedEmptyMsg.set(tKey, msg);
          if (dock?.isConnected) syncViewsForFeed('', targetFeedKey, [], msg);
        }
        return true;
      }

      if (
        path.startsWith('/api/v1/token_stat/')
        || path.startsWith('/api/v1/token_info')
        || path.startsWith('/api/v1/mutil_window_token_info')
        || path.startsWith('/defi/quotation/v1/tokens/')
        || path.startsWith('/defi/quotation/v1/rank/')
      ) {
        const mCh = path.match(/^\/(?:api\/v1\/(?:token_stat|token_info)|defi\/quotation\/v1\/(?:tokens|rank))\/([^/?#]+)/i);
        const pathChain = normChainSlug(mCh?.[1] || sp?.get('chain') || '');
        const hintChain = (pathChain && pathChain !== 'all') ? pathChain : (frameChain || normChainSlug(activeChain) || 'sol');
        const cnt = ingestGmgnTokenMetricsPayload(data.body, hintChain);
        if (cnt > 0) {
          syncTrackCacheWith24hMetrics();
          pendingMetricsEmitKeys.add(hintChain + ':*');
          dispatchMetricsUpdatedEvent();
          return true;
        }
        return false;
      }
    } catch {}
    return false;
  }

  const BG_SWATCHES = [
    { hex: '', zh: '默认', en: 'Default', preview: '#111114' },
    { hex: '#09090b', zh: '极夜黑', en: 'Obsidian', preview: '#09090b' },
    { hex: '#0d1520', zh: '深海蓝', en: 'Navy', preview: '#0d1520' },
    { hex: '#161224', zh: '暗夜紫', en: 'Violet', preview: '#161224' },
    { hex: '#0e1a16', zh: '墨玉绿', en: 'Emerald', preview: '#0e1a16' },
    { hex: '#1c1510', zh: '暖焦糖', en: 'Amber', preview: '#1c1510' },
    { hex: '#1f1116', zh: '暗酒红', en: 'Crimson', preview: '#1f1116' },
    { hex: '#181c24', zh: '石板灰', en: 'Slate', preview: '#181c24' }
  ];

  function cleanColBg(raw) {
    if (typeof globalThis.xxPrefs?.cleanBg === 'function') return globalThis.xxPrefs.cleanBg(raw);
    const s = String(raw || '').trim();
    return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : '';
  }

  const FONT_MIN = 9;
  const FONT_MAX = 24;
  const FONT_FIELDS = Object.freeze({
    monitor: ['title', 'mc', 'price', 'pct', 'age', 'value'],
    fav: ['title', 'mc', 'price', 'pct', 'age'],
    trending: ['title', 'mc', 'price', 'pct', 'age'],
    recent: ['title', 'mc', 'price', 'pct', 'age'],
    track: ['maker', 'side', 'amount', 'symbol', 'mc', 'time'],
    twitter: ['author', 'body', 'meta']
  });
  const FONT_PRESET_A = Object.freeze({ title: 12, mc: 11, price: 11, pct: 11, age: 10, value: 12, maker: 12, side: 11, amount: 12, symbol: 12, time: 10, author: 12, body: 12, meta: 10 });
  const FONT_PRESET_B = Object.freeze({ title: 13, mc: 12, price: 12, pct: 12, age: 11, value: 13, maker: 13, side: 12, amount: 13, symbol: 13, time: 11, author: 13, body: 13, meta: 11 });
  const FONT_DEFAULTS = FONT_PRESET_A;
  const FONT_PRESETS = Object.freeze({ a: FONT_PRESET_A, b: FONT_PRESET_B });
  const ALL_FONT_FIELDS = Object.keys(FONT_DEFAULTS);
  const FONT_FIELD_LABELS = Object.freeze({
    title: ['代币名', 'Symbol'], mc: ['市值', 'MC'], price: ['价格', 'Price'], pct: ['涨跌幅', 'Change'],
    age: ['时间', 'Age'], value: ['净流入', 'Inflow'], maker: ['钱包', 'Wallet'], side: ['方向', 'Side'],
    amount: ['金额', 'Amount'], symbol: ['代币', 'Token'], time: ['时间', 'Time'],
    author: ['作者', 'Author'], body: ['正文', 'Body'], meta: ['附注', 'Meta']
  });

  function cleanFontPx(raw) {
    if (typeof raw === 'string' ? raw.trim() === '' : typeof raw !== 'number') return null;
    const n = Number(raw);
    if (!Number.isFinite(n)) return null;
    return Math.min(FONT_MAX, Math.max(FONT_MIN, Math.round(n)));
  }

  function cleanColFonts(raw) {
    if (typeof globalThis.xxPrefs?.cleanFonts === 'function') {
      const cleaned = globalThis.xxPrefs.cleanFonts(raw);
      if (cleaned && typeof cleaned === 'object') return cleaned;
    }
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

  function fontFeedForCol(col) {
    const key = String(col?.active || '');
    return Object.hasOwn(FONT_FIELDS, key) ? key : 'monitor';
  }

  function resolveColFontSizes(col, feed = fontFeedForCol(col)) {
    const overrides = cleanColFonts(col?.fonts)[feed] || {};
    const out = {};
    for (const field of FONT_FIELDS[feed] || []) {
      out[field] = Object.hasOwn(overrides, field) ? overrides[field] : FONT_DEFAULTS[field];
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

  function fontScaleForWidth(widthPx) {
    const w = clampColWidth(widthPx);
    return Math.round(Math.min(1.2, Math.max(0.88, w / 288)) * 1000) / 1000;
  }

  function applyColFontVars(view, col, widthPx) {
    const aside = view?.aside;
    if (!aside?.style) return;
    const feed = fontFeedForCol(col);
    const sizes = resolveColFontSizes(col, feed);
    const sig = JSON.stringify([feed, sizes]);
    if (view.fontVarSig !== sig) {
      view.fontVarSig = sig;
      for (const field of ALL_FONT_FIELDS) {
        const prop = '--xxsb-fs-' + field;
        if (Object.hasOwn(sizes, field)) {
          aside.style.setProperty(prop, sizes[field] + 'px');
        } else if (typeof aside.style.removeProperty === 'function') {
          aside.style.removeProperty(prop);
        } else {
          aside.style.setProperty(prop, '');
        }
      }
      aside.dataset.xxsbFontFeed = feed;
    }
    if (!view.isResizing) aside.style.setProperty('--xxsb-fs-scale', String(fontScaleForWidth(widthPx)));
  }

  globalThis.xxSidebarHelpers = {
    CACHE_KEY,
    WARM_CACHE_KEY,
    CHAIN_NATIVE_UNITS,
    CHAIN_OPTIONS,
    MULTI_CHAIN_FEEDS,
    SORT_PERIODS,
    matchTokenPath,
    clampColWidth,
    BG_SWATCHES,
    cleanColBg,
    CHAIN_UNIT_COLORS,
    chainUnitColor,
    resolveItemUnitChain,
    splitAmountUnit,
    syncChainUnitText,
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
    fontScaleForWidth,
    normalizeFeedUrl,
    detectChainNativeUnit,
    normChainSlug,
    cleanChainFilter: cleanColChainFilter,
    filterItemsByChain,
    resolveColChain,
    resolveFrameChain,
    canUseMainDocTrack,
    canUseMainDocFeed,
    WARM_FRAME_MAX,
    WARM_FRAME_TTL_MS,
    formatTs,
    parseUnixTimestampMs,
    parseAbsoluteTsMs,
    formatRelativeAge,
    resolveItemTimestampMs,
    resolveItemRelativeAge,
    refreshVisibleRelativeAges,
    resolveTrackActionKey,
    parseTrackSide,
    parseTrackNativeAmount,
    filterTrackItems,
    parseMonitorWallets,
    lookupWalletRemarkEntry,
    applyWalletRemarksToItems,
    formatSignedPct,
    formatCompactPriceUsd,
    resolveLaunchpadMeta,
    pickLaunchpadBadgeFromDom,
    parseRecent24hPct,
    readTokenMultiMetrics,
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
    getToken24hPct,
    stripGluedAddr,
    extractTokenSymbol,
    unwrapImgUrl,
    pickAvatarUrl,
    isNodeVisible,
    activateElementInDoc,
    findXTrackerControl,
    isXTabActive,
    resolveTabScope,
    hasExplicitEmptyState,
    isDocStillLoading,
    isFavConfirmedEmpty,
    getStreamItemKey,
    mergeStreamItems,
    mergeOlderItems,
    cacheCapForFeed,
    isNearListBottom,
    findFeedScroller,
    scrollFeederStep,
    resetFeederScrollTop,
    getCache,
    saveCache,
    clearCache,
    frames,
    loadingFeeds,
    TAP_FRESH_TTL_MS,
    tapFreshAt,
    getFeedMoreState,
    ensureFrameForFeed,
    triggerFeedLoad,
    requestFeedLoadMore,
    pollAll,
    scheduleGmgnTabPrewarm,
    buildGmgnCommonQuery,
    findTapItemArray,
    isExplicitEmptyTapPayload,
    parseGmgnTrendingRankPayload,
    parseGmgnTwitterMessagesPayload,
    parseGmgnTrackTradesPayload,
    parseGmgnMonitorCardsPayload,
    parseGmgnFavTokensPayload,
    handleGmgnTapMessage,
    fetchGmgnFeedViaApi,
    FEEDS,
    readMonitor,
    readTrack,
    readWatch,
    readTrending,
    readRecent,
    readTwitter,
    unmount: () => unmount(false)
  };

  const part = (tag, name) => { const n = document.createElement(tag); n.dataset.xxsbPart = name; return n; };

  let dock = null, currentLang = 'zh', currentOpts = {}, clock = 0, ageClock = 0, pollRate = 0, burstUntil = 0, lastMetricsPokeAt = 0, openChainMenuColId = '', openTrDrawerColId = '';

  const isZh = () => currentLang === 'zh';
  const feedKeyForCol = col => {
    if (col.active !== 'twitter') return col.active;
    if (col.xSub === 'mine') return 'twitter_mine';
    if (col.xSub === 'rec') return 'twitter_rec';
    return 'twitter_all';
  };
  const cleanColTrFilter = raw => (globalThis.xxPrefs?.cleanTrFilter
    ? globalThis.xxPrefs.cleanTrFilter(raw)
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
    })());
  const cleanColTokSort = raw => (globalThis.xxPrefs?.cleanTokSort
    ? globalThis.xxPrefs.cleanTokSort(raw)
    : {
      period: SORT_PERIODS.includes(raw?.period) ? raw.period : '24h',
      dir: (raw?.dir === 'desc' || raw?.dir === 'asc') ? raw.dir : 'none'
    });
  const getFavOrder = () => {
    const raw = currentOpts?.favOrder;
    return globalThis.xxPrefs?.cleanFavOrder
      ? globalThis.xxPrefs.cleanFavOrder(raw)
      : (Array.isArray(raw) ? raw.filter(k => typeof k === 'string' && k.trim()) : []);
  };
  const getCols = () => (Array.isArray(currentOpts.sidebarCols) && currentOpts.sidebarCols.length)
    ? currentOpts.sidebarCols
    : (globalThis.xxPrefs?.cleanCols?.(null, currentOpts.sidebarCollapsed) || [{
      id: 'c1',
      tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'],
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

  function requestMainMetricsSync(force = false) {
    const now = Date.now();
    if (!force && now - lastMetricsPokeAt < 100) return;
    lastMetricsPokeAt = now;
    try {
      if (document?.documentElement?.dataset) {
        document.documentElement.dataset.xxyySyncMetrics = String(now);
      }
      globalThis.xxChartHelpers?.syncGmgnFiberMetrics?.(force);
    } catch {}
  }

  function makeLaunchpadBadgeSvg(slug) {
    const s = String(slug || '').toLowerCase();
    const svg = makeSvgEl('svg', { viewBox: '0 0 16 16', width: '13', height: '13', 'aria-hidden': 'true' });
    const circle = fill => makeSvgEl('circle', { cx: '8', cy: '8', r: '8', fill });
    switch (s) {
      case 'pump':
        svg.append(circle('#132a1e'));
        svg.append(makeSvgEl('rect', { x: '4.2', y: '4.2', width: '7.6', height: '7.6', rx: '3.8', fill: '#4ade80', transform: 'rotate(-45 8 8)' }));
        svg.append(makeSvgEl('path', { d: 'M5.2 10.8a3.8 3.8 0 0 1 0-5.4l2.7-2.7 2.7 2.7-5.4 5.4z', fill: '#f8fafc', opacity: '.92' }));
        break;
      case 'bonk':
        svg.append(circle('#ea580c'));
        svg.append(makeSvgEl('path', { d: 'M8.4 2.7c.2 1.8-1.1 2.7-1.1 4.1 0 .6.4 1.1.9 1.3.2-.8.9-1.4 1.6-1.9.7 1.1 1.6 2.2 1.6 3.8a3.4 3.4 0 1 1-6.8 0c0-2.1 1.5-4.3 3.8-7.3z', fill: '#fef08a' }));
        break;
      case 'fourmeme':
        svg.append(circle('#ca8a04'));
        svg.append(makeSvgEl('circle', { cx: '8', cy: '4.8', r: '1.8', fill: '#fef9c3' }));
        svg.append(makeSvgEl('circle', { cx: '8', cy: '11.2', r: '1.8', fill: '#fef9c3' }));
        svg.append(makeSvgEl('circle', { cx: '4.8', cy: '8', r: '1.8', fill: '#fef9c3' }));
        svg.append(makeSvgEl('circle', { cx: '11.2', cy: '8', r: '1.8', fill: '#fef9c3' }));
        break;
      case 'moonshot':
        svg.append(circle('#4f46e5'));
        svg.append(makeSvgEl('path', { d: 'M9.8 3.5a4.6 4.6 0 1 0 2.7 8.3 3.9 3.9 0 0 1-2.7-8.3z', fill: '#e0e7ff' }));
        break;
      case 'launchlab':
        svg.append(circle('#0891b2'));
        svg.append(makeSvgEl('path', { d: 'M8 2.8L10.6 8H8.8v5.2H7.2V8H5.4L8 2.8z', fill: '#ecfeff' }));
        break;
      case 'clanker':
        svg.append(circle('#6d28d9'));
        svg.append(makeSvgEl('rect', { x: '4.2', y: '4.5', width: '7.6', height: '7', rx: '2', fill: '#ede9fe' }));
        svg.append(makeSvgEl('circle', { cx: '6.4', cy: '7.8', r: '1', fill: '#4c1d95' }));
        svg.append(makeSvgEl('circle', { cx: '9.6', cy: '7.8', r: '1', fill: '#4c1d95' }));
        break;
      case 'bags':
        svg.append(circle('#059669'));
        svg.append(makeSvgEl('path', { d: 'M6 5.5a2 2 0 0 1 4 0v.8h1.4l.5 6.1H4.1l.5-6.1H6v-.8zm1.2 0v.8h1.6v-.8a.8.8 0 0 0-1.6 0z', fill: '#ecfdf5' }));
        break;
      case 'believe':
        svg.append(circle('#16a34a'));
        svg.append(makeSvgEl('path', { d: 'M4.5 8.4l2.3 2.3 4.7-5', fill: 'none', stroke: '#f0fdf4', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
        break;
      case 'boop':
        svg.append(circle('#db2777'));
        svg.append(makeSvgEl('circle', { cx: '8', cy: '8', r: '3.2', fill: '#fdf2f8' }));
        svg.append(makeSvgEl('circle', { cx: '8', cy: '8', r: '1.3', fill: '#db2777' }));
        break;
      case 'virtuals':
        svg.append(circle('#0d9488'));
        svg.append(makeSvgEl('path', { d: 'M4.4 4.8L8 11.8l3.6-7h-1.8L8 8.5 6.2 4.8H4.4z', fill: '#f0fdfa' }));
        break;
      case 'zora':
        svg.append(circle('#2563eb'));
        svg.append(makeSvgEl('circle', { cx: '7.2', cy: '7.2', r: '4.2', fill: '#93c5fd', opacity: '.85' }));
        break;
      case 'flap':
        svg.append(circle('#e11d48'));
        svg.append(makeSvgEl('path', { d: 'M4.2 5.2c2.2 0 3.6 1.5 3.8 2.8.2-1.3 1.6-2.8 3.8-2.8-.2 3.2-1.6 5.4-3.8 6-2.2-.6-3.6-2.8-3.8-6z', fill: '#fff1f2' }));
        break;
      default: {
        svg.append(circle('#334155'));
        const ch = (s.replace(/[^a-z0-9]/gi, '').charAt(0) || 'L').toUpperCase();
        const t = makeSvgEl('text', {
          x: '8', y: '10.9', 'text-anchor': 'middle', fill: '#f8fafc',
          'font-size': '8.5', 'font-weight': '700', 'font-family': 'system-ui, sans-serif'
        });
        t.textContent = ch;
        svg.append(t);
        break;
      }
    }
    return svg;
  }

  const LEADING_EMOJI_AV_RE = /^(?:[\d#*]\uFE0F?\u20E3|\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u{1F1E6}-\u{1F1FF}]{2})[\p{Extended_Pictographic}\p{Emoji_Presentation}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u200D\uFE0E\uFE0F\u20E3\s]*/u;

  function pickAvatarFallbackGlyph(text) {
    const s = String(text || '').trim();
    if (!s) return '·';
    if (LEADING_EMOJI_AV_RE.test(s)) {
      const rest = s.replace(LEADING_EMOJI_AV_RE, '').trim();
      return rest ? Array.from(rest)[0] : '·';
    }
    return Array.from(s)[0];
  }

  function syncTokenAvatarBox(avBox, item) {
    if (!avBox || !item) return avBox;
    const url = String(item.avatar || '').trim();
    const fallbackText = String(item.title || '·');
    let inner = avBox.querySelector?.('.sb-tok-av-inner') || null;
    if (!inner) {
      inner = document.createElement('span');
      inner.className = 'sb-tok-av-inner';
      if (typeof avBox.insertBefore === 'function' && avBox.firstElementChild) {
        avBox.insertBefore(inner, avBox.firstElementChild);
      } else {
        avBox.append(inner);
      }
    }
    if (avBox._tokAvUrl !== url || (!url && avBox._tokTitle !== fallbackText)) {
      avBox._tokAvUrl = url;
      avBox._tokTitle = fallbackText;
      inner.replaceChildren();
      if (url) {
        const img = document.createElement('img');
        img.src = url;
        img.alt = '';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => {
          img.remove();
          if (!inner.querySelector('i')) {
            const i = document.createElement('i');
            i.textContent = pickAvatarFallbackGlyph(fallbackText);
            inner.append(i);
          }
        };
        inner.append(img);
      } else {
        const i = document.createElement('i');
        i.textContent = pickAvatarFallbackGlyph(fallbackText);
        inner.append(i);
      }
    }

    const lpSlug = String(item.launchpad || '').trim().toLowerCase();
    const lpIcon = String(item.launchpadIcon || '').trim();
    const lpSig = lpSlug + '|' + lpIcon;
    if (avBox._lpSig !== lpSig) {
      avBox._lpSig = lpSig;
      let badge = avBox.querySelector?.('.sb-lp-badge') || null;
      if (!lpSlug && !lpIcon) {
        if (badge) badge.remove();
      } else {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'sb-lp-badge';
          avBox.append(badge);
        } else {
          badge.replaceChildren();
        }
        const badgeSlug = lpSlug || 'launchpad';
        badge.dataset.launchpad = badgeSlug;
        badge.title = LAUNCHPAD_LABEL_MAP.get(badgeSlug) || (lpSlug ? lpSlug.replace(/_/g, ' ') : 'Launchpad');
        if (lpIcon) {
          const bImg = document.createElement('img');
          bImg.src = lpIcon;
          bImg.alt = '';
          bImg.loading = 'lazy';
          bImg.referrerPolicy = 'no-referrer';
          bImg.onerror = () => {
            bImg.remove();
            if (lpSlug) {
              if (!badge.querySelector('svg')) badge.append(makeLaunchpadBadgeSvg(lpSlug));
            } else {
              badge.remove();
            }
          };
          badge.append(bImg);
        } else {
          badge.append(makeLaunchpadBadgeSvg(badgeSlug));
        }
      }
    }
    return avBox;
  }

  function makeTokenAvatarBox(item) {
    const box = document.createElement('span');
    box.className = 'sb-tok-av';
    return syncTokenAvatarBox(box, item);
  }

  function makeAvatarBox(cls, url, fallbackText) {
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
        const i = document.createElement('i');
        i.textContent = pickAvatarFallbackGlyph(fallbackText);
        box.append(i);
      };
      box.append(img);
    } else {
      const i = document.createElement('i');
      i.textContent = pickAvatarFallbackGlyph(fallbackText);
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

  function makeGmgnDefaultWalletSvg(seed) {
    const h = hashWalletSeed(seed);
    const palette = ['#18c78b', '#0196ff', '#fb592f', '#fa196e', '#fc8c03', '#c81464', '#9414f5', '#2370ea', '#f5c400', '#16b3b8'];
    const c0 = palette[h % palette.length];
    const c1 = palette[(h + 3) % palette.length];
    const c2 = palette[(h + 6) % palette.length];
    const c3 = palette[(h + 8) % palette.length];
    const svg = makeSvgEl('svg', {
      viewBox: '0 0 24 24',
      width: '16',
      height: '16',
      'aria-hidden': 'true',
      class: 'sb-av-default'
    });
    svg.append(makeSvgEl('circle', { cx: '12', cy: '12', r: '12', fill: c0 }));
    const r1Deg = ((h >>> 4) % 90) + 15;
    const r2Deg = ((h >>> 11) % 90) + 125;
    const r3Deg = ((h >>> 18) % 90) + 215;
    const tx1 = (((h >>> 6) % 7) - 3);
    const ty1 = (((h >>> 9) % 7) - 3);
    const tx2 = (((h >>> 13) % 7) - 3);
    const ty2 = (((h >>> 16) % 7) - 3);
    svg.append(makeSvgEl('rect', {
      x: '-4', y: '6', width: '24', height: '24', fill: c1,
      transform: `translate(${tx1} ${ty1}) rotate(${r1Deg} 12 12)`
    }));
    svg.append(makeSvgEl('rect', {
      x: '6', y: '-5', width: '22', height: '22', fill: c2,
      transform: `translate(${tx2} ${ty2}) rotate(${r2Deg} 12 12)`
    }));
    svg.append(makeSvgEl('rect', {
      x: '8', y: '8', width: '18', height: '18', fill: c3, 'fill-opacity': '0.88',
      transform: `rotate(${r3Deg} 12 12)`
    }));
    return svg;
  }

  function makeWalletAvatarBox(url, seed = '') {
    const box = document.createElement('span');
    box.className = 'sb-av-wallet';
    const attachDefault = () => {
      delete box.dataset.empty;
      box.dataset.default = 'true';
      box.append(makeGmgnDefaultWalletSvg(seed));
    };
    const rawUrl = String(url || '').trim();
    const isSafeUrl = Boolean(rawUrl && (
      /^https?:\/\//i.test(rawUrl)
      || /^data:image\/(?:png|jpe?g|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=%]+$/i.test(rawUrl)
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
    try { return new URL(href, location.origin).pathname.toLowerCase(); } catch { return ''; }
  }

  function isCurrentTokenHref(hp, curPath) {
    if (!hp || !curPath) return false;
    if (hp === curPath) return true;
    const a = parseTokenHrefInfo(hp);
    const b = parseTokenHrefInfo(curPath);
    return Boolean(a.key && b.key && a.key === b.key);
  }

  function triggerSpaNav(href, e) {
    if (!href) return;
    let u;
    try { u = new URL(href, location.origin); } catch { return; }
    if (u.origin !== location.origin) return;
    const hasMod = Boolean(e?.metaKey || e?.ctrlKey || e?.shiftKey || e?.altKey || e?.button === 1);
    if (currentOpts.sidebarNewTab || hasMod) {
      if (e?.currentTarget?.tagName !== 'A') {
        e?.preventDefault?.();
        e?.stopPropagation?.();
        window.open?.(u.href, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    if (typeof e?.button === 'number' && e.button !== 0) return;
    e?.preventDefault?.();
    e?.stopPropagation?.();
    const target = u.pathname + u.search + u.hash;
    for (const view of colViews.values()) {
      for (const el of view.list.querySelectorAll('[data-xxsb-current]')) el.removeAttribute('data-xxsb-current');
    }
    (e?.currentTarget || e?.target)?.closest?.('[data-xxsb-href]')?.setAttribute('data-xxsb-current', 'true');
    document.documentElement.dataset.xxyySpaNav = JSON.stringify({ href: target, t: Date.now() });
  }

  function mutateCol(colId, mutator) {
    const cols = getCols().map(c => ({
      ...c,
      tabs: [...c.tabs],
      bg: cleanColBg(c.bg),
      fonts: cleanColFonts(c.fonts),
      chainFilter: cleanColChainFilter(c.chainFilter),
      trFilter: cleanColTrFilter(c.trFilter),
      tokSort: cleanColTokSort(c.tokSort)
    }));
    const target = cols.find(c => c.id === colId);
    if (!target) return;
    mutator(target, cols);
    const cleaned = globalThis.xxPrefs?.cleanCols ? globalThis.xxPrefs.cleanCols(cols) : cols;
    currentOpts = { ...currentOpts, sidebarCols: cleaned };
    globalThis.xxPrefs?.setCols(cleaned);
  }

  function applyColBgPreference(colId, rawBg) {
    const nextBg = cleanColBg(rawBg);
    const cols = getCols().map(c => (c.id === colId ? { ...c, bg: nextBg } : { ...c }));
    const cleaned = globalThis.xxPrefs?.cleanCols ? globalThis.xxPrefs.cleanCols(cols) : cols;
    currentOpts = { ...currentOpts, sidebarCols: cleaned };
    const view = colViews.get(colId);
    const updated = cleaned.find(c => c.id === colId);
    if (view && updated) paintColumnView(view, updated, cleaned.length);
    if (typeof globalThis.xxPrefs?.setColBg === 'function') {
      globalThis.xxPrefs.setColBg(colId, nextBg);
    } else {
      globalThis.xxPrefs?.setCols?.(cleaned);
    }
  }

  function syncAsidePriceTop(aside, priceTop) {
    if (!aside?.dataset) return;
    if (priceTop) aside.dataset.xxsbPriceTop = 'true';
    else delete aside.dataset.xxsbPriceTop;
  }

  function syncRootPriceTopAttr(priceTop) {
    const root = typeof document !== 'undefined' ? document.documentElement : null;
    if (!root) return;
    if (priceTop) root.setAttribute?.('data-xxyy-token-price-top', 'true');
    else root.removeAttribute?.('data-xxyy-token-price-top');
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
    const prefs = globalThis.xxPrefs;
    if (typeof prefs?.setTokenPriceTop === 'function') prefs.setTokenPriceTop(priceTop);
    else prefs?.opt?.('tokenPriceTop', priceTop);
  }

  function applyTrackToken24hChoice(next) {
    const val = Boolean(next);
    currentOpts = { ...currentOpts, trackToken24h: val };
    const cols = getCols();
    for (const v of colViews.values()) {
      if (v.cfg24hRefs?.track24hBtn) v.cfg24hRefs.track24hBtn.setAttribute('aria-pressed', String(val));
      const c = cols.find(col => col.id === v.id);
      if (c && !c.collapsed && c.active === 'track') {
        v.lastSig = '';
        paintColumnView(v, c, cols.length);
      }
    }
    const prefs = globalThis.xxPrefs;
    if (typeof prefs?.setTrackToken24h === 'function') prefs.setTrackToken24h(val);
    else prefs?.opt?.('trackToken24h', val);
  }

  function applyHeaderToken24hChoice(next) {
    const val = Boolean(next);
    currentOpts = { ...currentOpts, headerToken24h: val };
    for (const v of colViews.values()) {
      if (v.cfg24hRefs?.header24hBtn) v.cfg24hRefs.header24hBtn.setAttribute('aria-pressed', String(val));
    }
    try { globalThis.xxUiHelpers?.syncHeaderToken24h?.(document, val); } catch {}
    const prefs = globalThis.xxPrefs;
    if (typeof prefs?.setHeaderToken24h === 'function') prefs.setHeaderToken24h(val);
    else prefs?.opt?.('headerToken24h', val);
  }

  function applyColFontPreference(colId, feed, field, rawPx) {
    if (!Object.hasOwn(FONT_FIELDS, feed)) return;
    const resetFeed = field === null;
    if (!resetFeed && !FONT_FIELDS[feed].includes(field)) return;
    const cols = getCols();
    const cur = cols.find(c => c.id === colId);
    if (!cur) return;
    const px = resetFeed ? null : cleanFontPx(rawPx);
    const storePx = (px === null || px === FONT_DEFAULTS[field]) ? null : px;
    const fonts = cleanColFonts(cur.fonts);
    if (resetFeed) {
      delete fonts[feed];
    } else {
      const fields = { ...(fonts[feed] || {}) };
      if (storePx === null) delete fields[field];
      else fields[field] = storePx;
      if (Object.keys(fields).length) fonts[feed] = fields;
      else delete fonts[feed];
    }
    const nextCols = cols.map(c => (c.id === colId ? { ...c, fonts } : { ...c }));
    const cleaned = globalThis.xxPrefs?.cleanCols ? globalThis.xxPrefs.cleanCols(nextCols) : nextCols;
    currentOpts = { ...currentOpts, sidebarCols: cleaned };
    const view = colViews.get(colId);
    const updated = cleaned.find(c => c.id === colId);
    if (view && updated) paintColumnView(view, updated, cleaned.length);
    const prefs = globalThis.xxPrefs;
    if (resetFeed && typeof prefs?.resetColFonts === 'function') {
      prefs.resetColFonts(colId, feed);
    } else if (!resetFeed && typeof prefs?.setColFont === 'function') {
      prefs.setColFont(colId, feed, field, storePx);
    } else if (typeof prefs?.updateCol === 'function') {
      prefs.updateCol(colId, { fonts });
    } else {
      prefs?.setCols?.(cleaned);
    }
  }

  function applyColFontPresetLocal(view, colId, presetKey) {
    const key = String(presetKey || '').trim().toLowerCase();
    if (key !== 'a' && key !== 'b') return;
    const cols = getCols();
    const cur = cols.find(c => c.id === colId);
    if (!cur) return;
    const fonts = buildColPresetFonts(key);
    const nextCols = cols.map(c => (c.id === colId ? { ...c, fonts } : { ...c }));
    const cleaned = globalThis.xxPrefs?.cleanCols ? globalThis.xxPrefs.cleanCols(nextCols) : nextCols;
    currentOpts = { ...currentOpts, sidebarCols: cleaned };
    const targetView = view || colViews.get(colId);
    const updated = cleaned.find(c => c.id === colId);
    if (targetView && updated) paintColumnView(targetView, updated, cleaned.length);
    const prefs = globalThis.xxPrefs;
    if (typeof prefs?.applyColFontPreset === 'function') {
      prefs.applyColFontPreset(colId, key);
    } else if (typeof prefs?.updateCol === 'function') {
      prefs.updateCol(colId, { fonts });
    } else if (typeof prefs?.setCols === 'function') {
      mutateCol(colId, c => { c.fonts = fonts; });
    }
  }

  function syncCfgFontSection(view, col, zh) {
    const box = view.cfgFontBox;
    if (!box) return;
    const feed = fontFeedForCol(col);
    const fields = FONT_FIELDS[feed];
    const overrides = cleanColFonts(col.fonts)[feed] || {};
    const sig = JSON.stringify([feed, zh]);
    if (view.cfgFontSig !== sig || !view.cfgFontRefs) {
      view.cfgFontSig = sig;
      box.replaceChildren();
      const head = document.createElement('div');
      head.className = 'sb-cfg-fonthead';
      const lbl = document.createElement('span');
      lbl.className = 'sb-cfg-fontlbl';
      const feedDef = FEEDS[feed];
      const feedName = feedDef ? (zh ? feedDef.zh : feedDef.en) : feed;
      lbl.textContent = (zh ? '字体大小 · ' : 'Font size · ') + feedName;
      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'sb-cfg-fontreset';
      resetBtn.dataset.xxsbFontReset = feed;
      resetBtn.textContent = zh ? '重置' : 'Reset';
      resetBtn.title = zh ? '恢复本内容默认字号' : 'Reset font sizes for this feed';
      resetBtn.addEventListener('click', e => {
        if (e.isTrusted === false) return;
        applyColFontPreference(col.id, feed, null);
      });
      head.append(lbl, resetBtn);
      const presetRow = document.createElement('div');
      presetRow.className = 'sb-cfg-font-presets';
      presetRow.setAttribute('data-xxsb-part', 'cfg-font-presets');
      presetRow.dataset.xxsbPart = 'cfg-font-presets';
      presetRow.setAttribute('role', 'group');
      presetRow.setAttribute('aria-label', zh ? '字号快速预设' : 'Quick font presets');
      const mkPresetBtn = (pKey, label, tip) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sb-cfg-font-preset';
        b.setAttribute('data-font-preset', pKey);
        b.dataset.fontPreset = pKey;
        b.textContent = label;
        b.title = tip;
        b.setAttribute('aria-label', tip);
        b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', e => {
          if (e.isTrusted === false) return;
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
      grid.className = 'sb-cfg-fontgrid';
      const rows = new Map();
      const stepFont = (field, delta) => {
        const latest = getCols().find(c => c.id === col.id);
        const curPx = resolveColFontSizes(latest || col, feed)[field] ?? FONT_DEFAULTS[field];
        const nextPx = Math.min(FONT_MAX, Math.max(FONT_MIN, curPx + delta));
        if (nextPx !== curPx) applyColFontPreference(col.id, feed, field, nextPx);
      };
      for (const field of fields) {
        const row = document.createElement('div');
        row.className = 'sb-cfg-fontrow';
        row.dataset.xxsbFontField = field;
        const name = document.createElement('span');
        name.className = 'sb-cfg-fontname';
        const pair = FONT_FIELD_LABELS[field] || [field, field];
        name.textContent = zh ? pair[0] : pair[1];
        const minus = document.createElement('button');
        minus.type = 'button';
        minus.className = 'sb-cfg-fontbtn';
        minus.dataset.xxsbFontStep = '-1';
        minus.textContent = '−';
        minus.setAttribute('aria-label', (zh ? '减小 ' : 'Decrease ') + name.textContent);
        minus.addEventListener('click', e => {
          if (e.isTrusted === false) return;
          stepFont(field, -1);
        });
        const val = document.createElement('span');
        val.className = 'sb-cfg-fontval';
        const plus = document.createElement('button');
        plus.type = 'button';
        plus.className = 'sb-cfg-fontbtn';
        plus.dataset.xxsbFontStep = '1';
        plus.textContent = '+';
        plus.setAttribute('aria-label', (zh ? '增大 ' : 'Increase ') + name.textContent);
        plus.addEventListener('click', e => {
          if (e.isTrusted === false) return;
          stepFont(field, 1);
        });
        row.append(name, minus, val, plus);
        grid.append(row);
        rows.set(field, { row, minus, val, plus });
      }
      box.append(head, presetRow, grid);
      view.cfgFontRefs = { resetBtn, presetA, presetB, rows };
    }
    let hasCustom = false;
    for (const field of fields) {
      const refs = view.cfgFontRefs.rows.get(field);
      if (!refs) continue;
      const hasOverride = Object.hasOwn(overrides, field);
      const custom = hasOverride && overrides[field] !== FONT_DEFAULTS[field];
      if (custom) hasCustom = true;
      const px = hasOverride ? overrides[field] : FONT_DEFAULTS[field];
      const text = px + 'px';
      if (refs.val.textContent !== text) refs.val.textContent = text;
      refs.row.dataset.custom = String(custom);
      refs.minus.disabled = px <= FONT_MIN;
      refs.plus.disabled = px >= FONT_MAX;
    }
    view.cfgFontRefs.resetBtn.disabled = !hasCustom;
    const activePreset = detectColFontPreset(col, feed);
    view.cfgFontRefs.presetA.setAttribute('aria-pressed', String(activePreset === 'a'));
    view.cfgFontRefs.presetB.setAttribute('aria-pressed', String(activePreset === 'b'));
  }

  function syncMonitorWalletRow(wRow, w, zh, fallbackChain = '') {
    if (w.side) wRow.dataset.side = w.side;
    else delete wRow.dataset.side;

    let wTop = wRow.querySelector?.('.sb-mon-w-top') || null;
    if (!wTop) {
      wTop = document.createElement('div');
      wTop.className = 'sb-mon-w-top';
      wRow.append(wTop);
    }
    const safeColor = sanitizeCssColor(w.color || '');

    let avNode = wTop.querySelector?.('.sb-mon-w-av, .sb-mon-w-dot') || null;
    if (w.avatar) {
      if (avNode && avNode.className === 'sb-mon-w-av') {
        const img = avNode.querySelector?.('img');
        if (img) {
          if (img.getAttribute?.('src') !== w.avatar) img.src = w.avatar;
        } else {
          const freshAv = makeAvatarBox('sb-mon-w-av', w.avatar, w.remark || '·');
          if (safeColor) freshAv.style.boxShadow = '0 0 0 1.5px ' + safeColor;
          wTop.insertBefore(freshAv, avNode);
          avNode.remove();
          avNode = freshAv;
        }
        const boxShadow = safeColor ? ('0 0 0 1.5px ' + safeColor) : '';
        if (avNode.style.boxShadow !== boxShadow) avNode.style.boxShadow = boxShadow;
      } else {
        const wav = makeAvatarBox('sb-mon-w-av', w.avatar, w.remark || '·');
        if (safeColor) wav.style.boxShadow = '0 0 0 1.5px ' + safeColor;
        if (avNode) {
          wTop.insertBefore(wav, avNode);
          avNode.remove();
        } else {
          wTop.insertBefore(wav, wTop.firstElementChild || null);
        }
        avNode = wav;
      }
    } else if (avNode && avNode.className === 'sb-mon-w-dot') {
      if (w.side) avNode.dataset.side = w.side;
      else delete avNode.dataset.side;
      if (avNode.style.background !== safeColor) avNode.style.background = safeColor;
    } else {
      const wDot = document.createElement('i');
      wDot.className = 'sb-mon-w-dot';
      if (w.side) wDot.dataset.side = w.side;
      if (safeColor) wDot.style.background = safeColor;
      if (avNode) {
        wTop.insertBefore(wDot, avNode);
        avNode.remove();
      } else {
        wTop.insertBefore(wDot, wTop.firstElementChild || null);
      }
      avNode = wDot;
    }

    const remarkText = w.remark || (zh ? '未知钱包' : 'Wallet');
    const wantBtn = Boolean(w.href);
    let nameNode = wTop.querySelector?.('.sb-mon-w-btn, .sb-mon-w-name') || null;
    if (nameNode && ((wantBtn && nameNode.className === 'sb-mon-w-btn') || (!wantBtn && nameNode.className === 'sb-mon-w-name'))) {
      if (nameNode.textContent !== remarkText) nameNode.textContent = remarkText;
      if (nameNode.title !== remarkText) nameNode.title = remarkText;
      if (nameNode.style.color !== safeColor) nameNode.style.color = safeColor;
      nameNode._xxHref = w.href || '';
    } else {
      const nextName = document.createElement(wantBtn ? 'button' : 'span');
      if (wantBtn) nextName.type = 'button';
      nextName.className = wantBtn ? 'sb-mon-w-btn' : 'sb-mon-w-name';
      nextName.textContent = remarkText;
      nextName.title = remarkText;
      if (safeColor) nextName.style.color = safeColor;
      nextName._xxHref = w.href || '';
      if (wantBtn) nextName.addEventListener('click', e => triggerSpaNav(nextName._xxHref || w.href, e));
      if (nameNode) {
        wTop.insertBefore(nextName, nameNode);
        nameNode.remove();
      } else {
        wTop.insertBefore(nextName, avNode?.nextElementSibling || null);
      }
      nameNode = nextName;
    }

    const actParts = [w.action, w.time].filter(Boolean);
    let actBadge = wTop.querySelector?.('.sb-mon-w-act') || null;
    if (actParts.length) {
      const actText = actParts.join(' · ');
      if (!actBadge) {
        actBadge = document.createElement('span');
        actBadge.className = 'sb-mon-w-act';
        wTop.append(actBadge);
      }
      if (w.side) actBadge.dataset.side = w.side;
      else delete actBadge.dataset.side;
      if (actBadge.textContent !== actText) actBadge.textContent = actText;
    } else if (actBadge) {
      actBadge.remove();
    }

    let wMeta = wRow.querySelector?.('.sb-mon-w-meta') || null;
    if (w.inflow || w.buySell || w.balance) {
      if (!wMeta) {
        wMeta = document.createElement('div');
        wMeta.className = 'sb-mon-w-meta';
        wRow.append(wMeta);
      }
      const syncSpan = (cls, text, downVal = null, unitChain = '') => {
        let sp = wMeta.querySelector?.('.' + cls) || null;
        if (text) {
          if (!sp) {
            sp = document.createElement('span');
            sp.className = cls;
            wMeta.append(sp);
          }
          if (downVal !== null) sp.dataset.down = String(Boolean(downVal));
          syncChainUnitText(sp, text, unitChain);
        } else if (sp) {
          sp.remove();
        }
      };
      syncSpan('sb-mon-w-inflow', w.inflow ? ((zh ? '净流入 ' : 'Inflow ') + w.inflow) : '', w.inflowDown, resolveUnitChainKey(w.chain || matchTokenPath(w.href || '') || fallbackChain));
      syncSpan('sb-mon-w-bs', w.buySell ? ((zh ? '买/卖 ' : 'B/S ') + w.buySell) : '');
      syncSpan('sb-mon-w-bal', w.balance ? ((zh ? '余 ' : 'Bal ') + w.balance) : '');
    } else if (wMeta) {
      wMeta.remove();
    }
  }

  function buildMonitorWalletsDom(wallets, zh, fallbackChain = '') {
    const wList = document.createElement('div');
    wList.className = 'sb-mon-wallets';
    const keyCounts = new Map();
    for (let i = 0; i < wallets.length; i++) {
      const w = wallets[i];
      const baseK = w.href || w.addr || ('idx:' + i);
      const n = keyCounts.get(baseK) || 0;
      keyCounts.set(baseK, n + 1);
      const wKey = n > 0 ? (baseK + '#' + n) : baseK;
      const wRow = document.createElement('div');
      wRow.className = 'sb-mon-wallet';
      wRow.dataset.xxsbWalletId = wKey;
      syncMonitorWalletRow(wRow, w, zh, fallbackChain);
      wList.append(wRow);
    }
    return wList;
  }

  function syncMonitorWalletsDom(node, nextWallets, zh, fallbackChain = '') {
    const list = Array.isArray(nextWallets) && nextWallets.length ? nextWallets : null;
    const nextWSig = list ? (fallbackChain + '|' + JSON.stringify(list)) : '';
    let wList = node.querySelector?.('.sb-mon-wallets') || null;
    if (!list) {
      if (wList) wList.remove();
      node._walletsSig = '';
      delete node.dataset.hasWallets;
      return;
    }
    if (wList && (node._walletsSig || '') === nextWSig) return;
    node._walletsSig = nextWSig;
    node.dataset.hasWallets = 'true';
    if (!wList) {
      node.append(buildMonitorWalletsDom(list, zh, fallbackChain));
      return;
    }

    const existingRows = new Map();
    for (const child of [...(wList.children || [])]) {
      const wid = child.dataset?.xxsbWalletId;
      if (wid && !existingRows.has(wid)) existingRows.set(wid, child);
      else child.remove();
    }

    const keyCounts = new Map();
    const desired = [];
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      const baseK = w.href || w.addr || ('idx:' + i);
      const n = keyCounts.get(baseK) || 0;
      keyCounts.set(baseK, n + 1);
      const wKey = n > 0 ? (baseK + '#' + n) : baseK;
      let wRow = existingRows.get(wKey) || null;
      if (wRow) {
        existingRows.delete(wKey);
      } else {
        wRow = document.createElement('div');
        wRow.className = 'sb-mon-wallet';
        wRow.dataset.xxsbWalletId = wKey;
      }
      syncMonitorWalletRow(wRow, w, zh, fallbackChain);
      desired.push(wRow);
    }
    for (const leftover of existingRows.values()) leftover.remove();

    let cur = wList.firstElementChild;
    for (const wRow of desired) {
      if (wRow === cur) {
        cur = cur.nextElementSibling;
      } else {
        wList.insertBefore(wRow, cur || null);
      }
    }
    while (cur) {
      const next = cur.nextElementSibling;
      cur.remove();
      cur = next;
    }
  }

  function syncTokenSubRow(subEl, item, zh, nowMs = Date.now()) {
    if (!subEl) return;
    const liveAge = resolveItemRelativeAge(item, nowMs);
    const priceText = item.price || (item.priceNum > 0 ? formatCompactPriceUsd(item.priceNum) : '');
    const mcText = item.mc ? ((zh ? '市值: ' : 'MC: ') + item.mc) : (liveAge || (priceText ? '' : '—'));

    let mcEl = subEl.querySelector?.('.sb-tok-mc') || null;
    if (!mcEl) {
      subEl.replaceChildren();
      mcEl = document.createElement('span');
      mcEl.className = 'sb-tok-mc';
      subEl.append(mcEl);
    }
    if (mcEl.textContent !== mcText) mcEl.textContent = mcText;
    mcEl.hidden = !mcText;

    let priceEl = subEl.querySelector?.('.sb-tok-price') || null;
    if (priceText) {
      if (!priceEl) {
        priceEl = document.createElement('span');
        priceEl.className = 'sb-tok-price';
        subEl.append(priceEl);
      }
      if (priceEl.textContent !== priceText) priceEl.textContent = priceText;
      if (priceEl.title !== priceText) priceEl.title = priceText;
    } else if (priceEl) {
      priceEl.remove();
    }
  }

  function applyTokenPctAndSub(valEl, subEl, pctEl, item, zh, period = '24h', nowMs = Date.now()) {
    const p = SORT_PERIODS.includes(period) ? period : '24h';
    const resolved = resolveTokenDisplayPct(item, p);
    const rawVal = String(item.value || '').trim();
    const hasFlow = Boolean(rawVal && !rawVal.endsWith('%'));
    syncTokenSubRow(subEl, item, zh, nowMs);

    if (hasFlow) {
      if (valEl) {
        syncChainUnitText(valEl, rawVal, resolveItemUnitChain(item));
        valEl.dataset.down = String(Boolean(item.down));
        delete valEl.dataset.pct;
        delete valEl.dataset.missing;
        delete valEl.dataset.xxsbPct;
        delete valEl.dataset.period;
        valEl.title = '';
      }
      if (pctEl) {
        pctEl.dataset.xxsbPct = 'true';
        pctEl.dataset.period = p;
        if (!resolved.missing) {
          if (pctEl.textContent !== resolved.text) pctEl.textContent = resolved.text;
          pctEl.dataset.pctDown = String(Boolean(resolved.down));
          delete pctEl.dataset.missing;
          pctEl.title = p + (zh ? ' 涨跌幅' : ' change');
        } else {
          if (pctEl.textContent !== '--') pctEl.textContent = '--';
          pctEl.dataset.pctDown = 'false';
          pctEl.dataset.missing = 'true';
          pctEl.title = p + (zh ? ' 暂无涨跌幅数据' : ' change unavailable');
        }
      }
    } else {
      if (valEl) {
        delete valEl._xxUnitSig;
        valEl.dataset.pct = 'true';
        valEl.dataset.xxsbPct = 'true';
        valEl.dataset.period = p;
        if (!resolved.missing) {
          if (valEl.textContent !== resolved.text || valEl.querySelector?.('.sb-unit')) setPlainViaReplace(valEl, resolved.text);
          valEl.dataset.down = String(Boolean(resolved.down));
          delete valEl.dataset.missing;
          valEl.title = p + (zh ? ' 涨跌幅' : ' change');
        } else {
          if (valEl.textContent !== '--' || valEl.querySelector?.('.sb-unit')) setPlainViaReplace(valEl, '--');
          valEl.dataset.down = 'false';
          valEl.dataset.missing = 'true';
          valEl.title = p + (zh ? ' 暂无涨跌幅数据' : ' change unavailable');
        }
      }
      if (pctEl) {
        if (pctEl.textContent !== '') pctEl.textContent = '';
        pctEl.dataset.pctDown = 'false';
        delete pctEl.dataset.missing;
        delete pctEl.dataset.xxsbPct;
        delete pctEl.dataset.period;
        pctEl.title = '';
      }
    }
  }

  function syncTokenFlowFlag(row, item) {
    const rawVal = String(item.value || '').trim();
    if (rawVal && !rawVal.endsWith('%')) {
      if (row.dataset.xxsbFlow !== 'true') row.dataset.xxsbFlow = 'true';
    } else if (row.dataset.xxsbFlow !== undefined) {
      delete row.dataset.xxsbFlow;
    }
  }

  function makeFavActionSvg(kind) {
    const paths = kind === 'pin'
      ? ICON_PATHS.pinTop
      : (kind === 'note' ? ICON_PATHS.note : ICON_PATHS.star);
    const svg = makeSvgIcon(paths, 12, '0 0 12 12');
    if (kind === 'unfav') {
      svg.setAttribute('fill', 'currentColor');
      for (const p of [...(svg.children || [])]) {
        p.setAttribute('fill', 'currentColor');
        p.setAttribute('stroke-width', '1');
      }
    }
    return svg;
  }

  function resolveFavNoteFallbackChain(row, colIdOrChain = '') {
    const raw = String(colIdOrChain || '').trim();
    if (raw) {
      const col = getCols().find(c => c.id === raw);
      if (col) return resolveColChain(col);
      const norm = normChainSlug(raw);
      if (norm && norm !== 'all') return norm;
    }
    const pView = row?.parentElement?._xxView;
    const pColId = pView?.id || row?.closest?.('[data-col-id]')?.dataset?.colId || '';
    if (pColId) {
      const col = getCols().find(c => c.id === pColId);
      if (col) return resolveColChain(col);
    }
    return normChainSlug(row?.dataset?.xxsbChain || activeChain || '');
  }

  function getFavNoteKey(item, fallbackChain = '') {
    return getFavOrderKey(item, fallbackChain);
  }

  function getFavNoteForItem(item, fallbackChain = '') {
    const key = getFavNoteKey(item, fallbackChain);
    if (!key) return '';
    const rawMap = currentOpts?.favNotes;
    if (!rawMap || typeof rawMap !== 'object') return '';
    const cleaned = globalThis.xxPrefs?.cleanFavNotes ? globalThis.xxPrefs.cleanFavNotes(rawMap) : rawMap;
    return typeof cleaned[key] === 'string' ? cleaned[key] : '';
  }

  function closeFavNoteEditor(row, item, feedName, zh, fallbackChain = '') {
    if (!row) return;
    delete row.dataset.favNoteEditing;
    const pView = row.parentElement?._xxView;
    if (pView) pView.editingFavNoteKey = '';
    const editor = row.querySelector?.('[data-fav-note-editor="true"]');
    if (editor) editor.remove();
    syncFavRowNote(row, item, feedName, zh, fallbackChain);
  }

  function saveFavTokenNote(item, noteText, colIdOrChain = '') {
    const fallbackChain = resolveFavNoteFallbackChain(null, colIdOrChain);
    const key = getFavNoteKey(item, fallbackChain);
    if (!key) return false;
    const rawClean = globalThis.xxPrefs?.cleanFavNotes
      ? (globalThis.xxPrefs.cleanFavNotes({ [key]: noteText })[key] || '')
      : String(noteText ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120);
    const prevMap = (currentOpts?.favNotes && typeof currentOpts.favNotes === 'object') ? { ...currentOpts.favNotes } : {};
    if (rawClean) prevMap[key] = rawClean;
    else delete prevMap[key];
    currentOpts = { ...(currentOpts || {}), favNotes: prevMap };
    globalThis.xxPrefs?.setFavNote?.(key, rawClean);
    const cols = getCols();
    for (const c of cols) {
      if (c.active !== 'fav') continue;
      const v = colViews.get(c.id);
      if (v && !c.collapsed) paintColumnView(v, c, cols.length);
    }
    return true;
  }

  function syncFavRowNote(row, item, feedName, zh, fallbackChain = '') {
    if (!row || typeof row.querySelector !== 'function') return;
    const fbChain = resolveFavNoteFallbackChain(row, fallbackChain);
    const isFavToken = feedName === 'fav' && row.dataset?.xxsbKind === 'token' && (!item?.kind || item.kind === 'token');
    if (!isFavToken) {
      const staleLine = row.querySelector('[data-fav-note-line="true"]');
      if (staleLine) staleLine.remove();
      const staleEd = row.querySelector('[data-fav-note-editor="true"]');
      if (staleEd) staleEd.remove();
      delete row.dataset.favHasNote;
      delete row.dataset.favNoteEditing;
      return;
    }

    const noteText = getFavNoteForItem(item, fbChain);
    const noteBtn = row.querySelector('[data-fav-act="note"]');
    if (noteBtn) {
      noteBtn.dataset.hasNote = String(Boolean(noteText));
      const noteLbl = noteText ? (zh ? '编辑备注' : 'Edit note') : (zh ? '添加备注' : 'Add note');
      if (noteBtn.title !== noteLbl) noteBtn.title = noteLbl;
      if (noteBtn.getAttribute('aria-label') !== noteLbl) noteBtn.setAttribute('aria-label', noteLbl);
    }

    if (row.dataset?.favNoteEditing === 'true' && row.querySelector('[data-fav-note-editor="true"]')) {
      if (noteText) row.dataset.favHasNote = 'true';
      else delete row.dataset.favHasNote;
      return;
    }
    const orphanEd = row.querySelector('[data-fav-note-editor="true"]');
    if (orphanEd) orphanEd.remove();
    delete row.dataset.favNoteEditing;

    const existingLine = row.querySelector('[data-fav-note-line="true"]');
    if (!noteText) {
      if (existingLine) existingLine.remove();
      delete row.dataset.favHasNote;
      return;
    }

    row.dataset.favHasNote = 'true';
    let line = existingLine;
    let span = line?.querySelector?.('[data-fav-note-text="true"]') || null;
    if (!line) {
      line = document.createElement('div');
      line.className = 'sb-fav-note-line';
      line.dataset.favNoteLine = 'true';
      span = document.createElement('span');
      span.className = 'sb-fav-note-text';
      span.dataset.favNoteText = 'true';
      line.append(span);
      row.append(line);
    } else if (!span) {
      span = document.createElement('span');
      span.className = 'sb-fav-note-text';
      span.dataset.favNoteText = 'true';
      line.textContent = '';
      line.append(span);
    }
    if (span.textContent !== noteText) span.textContent = noteText;
    if (line.title !== noteText) line.title = noteText;
  }

  function openFavNoteEditor(row, item, colId = '') {
    if (!row || row.dataset?.xxsbKind !== 'token') return;
    const zh = isZh();
    const fbChain = resolveFavNoteFallbackChain(row, colId);
    const key = getFavNoteKey(item, fbChain);
    const existingEd = row.querySelector?.('[data-fav-note-editor="true"]');
    if (existingEd) {
      row.dataset.favNoteEditing = 'true';
      const inp = existingEd.querySelector?.('[data-fav-note-input="true"]');
      inp?.focus?.();
      return;
    }
    const existingLine = row.querySelector?.('[data-fav-note-line="true"]');
    if (existingLine) existingLine.remove();

    row.dataset.favNoteEditing = 'true';
    const pView = row.parentElement?._xxView;
    if (pView) pView.editingFavNoteKey = key;

    const editor = document.createElement('div');
    editor.className = 'sb-fav-note-editor';
    editor.dataset.favNoteEditor = 'true';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'sb-fav-note-input';
    input.dataset.favNoteInput = 'true';
    input.maxLength = 120;
    input.placeholder = zh ? '添加备注…' : 'Add note…';
    input.value = getFavNoteForItem(item, fbChain);
    input.setAttribute('aria-label', zh ? '代币备注' : 'Token note');

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'sb-fav-note-btn sb-fav-note-btn-save';
    saveBtn.dataset.favNoteSave = 'true';
    saveBtn.textContent = zh ? '保存' : 'Save';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'sb-fav-note-btn sb-fav-note-btn-cancel';
    cancelBtn.dataset.favNoteCancel = 'true';
    cancelBtn.textContent = zh ? '取消' : 'Cancel';

    const stopOnly = e => {
      e?.stopPropagation?.();
    };
    const commitSave = e => {
      e?.preventDefault?.();
      e?.stopImmediatePropagation?.();
      e?.stopPropagation?.();
      const liveItem = row._xxItem || item;
      const liveColId = row.parentElement?._xxView?.id || row.closest?.('[data-col-id]')?.dataset?.colId || colId;
      delete row.dataset.favNoteEditing;
      if (pView) pView.editingFavNoteKey = '';
      editor.remove();
      saveFavTokenNote(liveItem, input.value, liveColId);
      syncFavRowNote(row, liveItem, 'fav', isZh(), resolveFavNoteFallbackChain(row, liveColId));
    };
    const cancelEdit = e => {
      e?.preventDefault?.();
      e?.stopImmediatePropagation?.();
      e?.stopPropagation?.();
      const liveItem = row._xxItem || item;
      closeFavNoteEditor(row, liveItem, 'fav', isZh(), resolveFavNoteFallbackChain(row, colId));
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

  function syncTrack24hBadge(r3, item) {
    if (!r3 || typeof r3.querySelector !== 'function') return;
    const existing = r3.querySelector('[data-track-24h="true"]');
    const show = currentOpts?.trackToken24h !== false;
    const info = show ? resolveTrackItem24h(item) : null;
    if (!info) {
      if (existing) existing.remove();
      return;
    }
    let badge = existing;
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'sb-tr-24h';
      badge.dataset.track24h = 'true';
      badge.setAttribute('data-track-24h', 'true');
      const pill = r3.querySelector('.sb-tok-pill');
      if (pill) {
        const nextSib = pill.nextElementSibling || null;
        if (nextSib) r3.insertBefore(badge, nextSib);
        else r3.append(badge);
      } else {
        r3.append(badge);
      }
    }
    if (badge.textContent !== info.text) badge.textContent = info.text;
    if (badge.dataset.tone !== info.tone) badge.dataset.tone = info.tone;
    badge.dataset.down = String(info.tone === 'down');
  }

  function syncFavRowActions(row, item, feedName, zh, isAtTop = false) {
    if (!row || typeof row.querySelector !== 'function') return;
    const existing = row.querySelector('[data-fav-actions="true"]');
    if (feedName !== 'fav' || row.dataset?.xxsbKind !== 'token' || (item?.kind && item.kind !== 'token')) {
      if (existing) existing.remove();
      return;
    }

    let box = existing;
    if (!box) {
      box = document.createElement('span');
      box.className = 'sb-fav-acts';
      box.dataset.favActions = 'true';

      const createActBtn = act => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.favAct = act;
        b.append(makeFavActionSvg(act));
        b.addEventListener('pointerdown', e => {
          e?.stopPropagation?.();
        });
        b.addEventListener('click', e => {
          e?.preventDefault?.();
          e?.stopImmediatePropagation?.();
          e?.stopPropagation?.();
          const liveItem = row._xxItem || item;
          const liveColId = row.parentElement?._xxView?.id || row.closest?.('[data-col-id]')?.dataset?.colId || '';
          if (act === 'pin') pinFavItemToTop(liveItem, liveColId);
          else if (act === 'note') openFavNoteEditor(row, liveItem, liveColId);
          else unfavoriteFavItem(liveItem, liveColId);
        });
        return b;
      };

      const noteBtn = createActBtn('note');
      const pinBtn = createActBtn('pin');
      const unfavBtn = createActBtn('unfav');
      box.append(noteBtn, pinBtn, unfavBtn);
      row.append(box);
    }

    const noteBtn = box.querySelector('[data-fav-act="note"]');
    const pinBtn = box.querySelector('[data-fav-act="pin"]');
    const unfavBtn = box.querySelector('[data-fav-act="unfav"]');
    if (noteBtn) {
      const hasNote = Boolean(getFavNoteForItem(item, resolveFavNoteFallbackChain(row)));
      noteBtn.dataset.hasNote = String(hasNote);
      const noteLbl = hasNote ? (zh ? '编辑备注' : 'Edit note') : (zh ? '添加备注' : 'Add note');
      if (noteBtn.title !== noteLbl) noteBtn.title = noteLbl;
      if (noteBtn.getAttribute('aria-label') !== noteLbl) noteBtn.setAttribute('aria-label', noteLbl);
    }
    if (pinBtn) {
      pinBtn.dataset.pinnedTop = String(Boolean(isAtTop));
      const pinLbl = isAtTop ? (zh ? '已置顶' : 'At top') : (zh ? '置顶' : 'Pin to top');
      if (pinBtn.title !== pinLbl) pinBtn.title = pinLbl;
      if (pinBtn.getAttribute('aria-label') !== pinLbl) pinBtn.setAttribute('aria-label', pinLbl);
    }
    if (unfavBtn) {
      const unfavLbl = zh ? '取消收藏' : 'Unfavorite';
      if (unfavBtn.title !== unfavLbl) unfavBtn.title = unfavLbl;
      if (unfavBtn.getAttribute('aria-label') !== unfavLbl) unfavBtn.setAttribute('aria-label', unfavLbl);
    }
  }

  function buildItemNode(item, zh, newTab, curPath, feedName = '', period = '24h', itemKeyOverride = '', nowMs = Date.now(), isAtTop = false) {
    if (item.kind === 'track') {
      const card = document.createElement('div');
      card.dataset.xxsbPart = 'row';
      card.dataset.xxsbKind = 'track';
      card._xxItem = item;
      const key = itemKeyOverride || getStreamItemKey(item);
      if (key) card.dataset.xxsbItemId = key;
      card.tabIndex = 0;
      const hp = normPath(item.href);
      if (hp) card.dataset.xxsbHref = hp;
      if (hp && isCurrentTokenHref(hp, curPath)) card.setAttribute('data-xxsb-current', 'true');
      card.addEventListener('click', e => triggerSpaNav(card._xxItem?.href || '', e));
      card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') triggerSpaNav(card._xxItem?.href || '', e); });

      const r1 = document.createElement('div');
      r1.className = 'sb-tr-time';
      const tEl = document.createElement('time');
      tEl.textContent = item.time || (zh ? '实时' : 'Live');
      const agoEl = document.createElement('span');
      agoEl.textContent = resolveItemRelativeAge(item, nowMs);
      r1.append(tEl, agoEl);

      const r2 = document.createElement('div');
      r2.className = 'sb-tr-maker';
      const avSeed = String(item.walletAddress || item.makerHref || item.maker || '').trim();
      card._walletAvUrl = item.walletAvatar || '';
      card._walletAvSeed = avSeed;
      const avW = makeWalletAvatarBox(item.walletAvatar, avSeed);
      const wBtn = document.createElement('button');
      wBtn.type = 'button';
      wBtn.className = 'sb-wallet-btn';
      wBtn.append('[ ');
      const wb = document.createElement('b');
      wb.textContent = item.maker;
      wb.title = item.maker;
      wBtn.append(wb, ' ]');
      wBtn.disabled = !item.makerHref;
      wBtn.addEventListener('click', e => {
        e.stopPropagation();
        const mh = card._xxItem?.makerHref;
        if (mh) triggerSpaNav(mh, e);
      });
      r2.append(avW, wBtn);
      if (item.pnl) {
        const pnl = document.createElement('span');
        pnl.className = 'sb-tr-pnl';
        pnl.dataset.down = String(Boolean(item.pnlDown));
        pnl.textContent = item.pnl;
        r2.append(pnl);
      }

      const r3 = document.createElement('div');
      r3.className = 'sb-tr-trade';
      const dot = document.createElement('i');
      dot.className = 'sb-dot';
      dot.dataset.side = resolveTrackActionKey(item) || item.dir || '';
      const side = document.createElement('span');
      side.className = 'sb-side';
      side.textContent = item.sideText;
      const amt = document.createElement('em');
      amt.className = 'sb-amt';
      syncChainUnitText(amt, item.amount, resolveItemUnitChain(item));
      const pill = document.createElement('span');
      pill.className = 'sb-tok-pill';
      card._tokAvUrl = item.tokenAvatar || '';
      card._tokAvSym = item.symbol || '';
      const avT = makeAvatarBox('sb-av-tok', item.tokenAvatar, item.symbol);
      const sym = document.createElement('em');
      sym.textContent = item.symbol;
      sym.title = item.symbol;
      pill.append(avT, sym);
      r3.append(dot, side, amt, pill);
      syncTrack24hBadge(r3, item);

      const r4 = document.createElement('div');
      r4.className = 'sb-tr-foot';
      r4.textContent = (zh ? '市值: ' : 'MC: ') + (item.mc || '—');

      card.append(r1, r2, r3, r4);
      return card;
    }

    if (item.kind === 'twitter') {
      const card = document.createElement('div');
      card.dataset.xxsbPart = 'row';
      card.dataset.xxsbKind = 'twitter';
      card._xxItem = item;
      const key = itemKeyOverride || getStreamItemKey(item);
      if (key) card.dataset.xxsbItemId = key;
      const hp = normPath(item.href);
      if (hp) card.dataset.xxsbHref = hp;
      if (hp && isCurrentTokenHref(hp, curPath)) card.setAttribute('data-xxsb-current', 'true');
      card.addEventListener('click', e => {
        const curHref = card._xxItem?.href || '';
        if (!curHref) return;
        if (e.target?.closest?.('a, button')) return;
        if (typeof window !== 'undefined' && typeof window.getSelection === 'function' && String(window.getSelection() || '').length > 0) return;
        triggerSpaNav(curHref, e);
      });

      const head = document.createElement('div');
      head.className = 'sb-tw-head';
      const av = makeAvatarBox('sb-tw-av', item.authorAvatar, item.author);
      const who = document.createElement('div');
      who.className = 'sb-tw-who';
      const nameSpan = document.createElement('span');
      nameSpan.className = 'sb-tw-name';
      nameSpan.textContent = item.author;
      who.append(nameSpan);
      if (item.verified) {
        const vBadge = document.createElement('span');
        vBadge.className = 'xxsb-tw-verified';
        vBadge.title = zh ? '已认证账号' : 'Verified';
        vBadge.textContent = '✓';
        who.append(vBadge);
      }
      const handleSpan = document.createElement('span');
      handleSpan.className = 'sb-tw-handle';
      handleSpan.textContent = item.handle;
      who.append(handleSpan);
      head.append(av, who);

      if (item.action) {
        const tag = document.createElement('span');
        tag.className = 'sb-tw-act';
        tag.textContent = item.action;
        head.append(tag);
      }
      const twAgo = resolveItemRelativeAge(item, nowMs);
      if (twAgo) {
        const ago = document.createElement('span');
        ago.className = 'sb-tw-ago';
        ago.textContent = twAgo;
        head.append(ago);
      }
      if (item.tweetUrl) {
        const xLink = document.createElement('a');
        xLink.className = 'sb-tw-ext';
        xLink.href = item.tweetUrl;
        xLink.target = '_blank';
        xLink.rel = 'noopener noreferrer';
        xLink.textContent = '↗';
        xLink.title = zh ? '打开 X 原推' : 'Open on X';
        xLink.addEventListener('click', e => e.stopPropagation());
        head.append(xLink);
      }
      card.append(head);

      const renderStructuredTwitterParts = () => {
        if (item.replyTo && (item.replyTo.handle || item.replyTo.author || item.replyTo.text)) {
          const rep = document.createElement('div');
          rep.className = 'xxsb-tw-reply';
          const whoRep = item.replyTo.handle || item.replyTo.author || '';
          rep.textContent = (zh ? '回复 ' : 'Replying to ') + whoRep + (item.replyTo.text ? (' · ' + item.replyTo.text) : '');
          card.append(rep);
        }
        if (item.body) {
          const body = document.createElement('p');
          body.className = 'sb-tw-body';
          appendHighlightedTweetText(body, item.body, item.tokens, newTab);
          card.append(body);
        }
        if (item.translation) {
          const trans = document.createElement('div');
          trans.className = 'sb-tw-trans xxsb-tw-trans';
          trans.textContent = item.translation;
          card.append(trans);
        }
        if (item.linkCard && item.linkCard.url) {
          const lc = document.createElement('a');
          lc.className = 'xxsb-tw-linkcard';
          lc.href = item.linkCard.url;
          lc.target = '_blank';
          lc.rel = 'noopener noreferrer';
          lc.addEventListener('click', e => e.stopPropagation());
          if (item.linkCard.image) {
            const lImg = document.createElement('img');
            lImg.className = 'xxsb-tw-linkcard-img';
            lImg.src = item.linkCard.image;
            lImg.alt = '';
            lImg.loading = 'lazy';
            lImg.referrerPolicy = 'no-referrer';
            lImg.onerror = () => lImg.remove();
            lc.append(lImg);
          }
          const lcMeta = document.createElement('div');
          lcMeta.className = 'xxsb-tw-linkcard-meta';
          if (item.linkCard.domain) {
            const ld = document.createElement('div');
            ld.className = 'xxsb-tw-linkcard-domain';
            ld.textContent = item.linkCard.domain;
            lcMeta.append(ld);
          }
          if (item.linkCard.title) {
            const lt = document.createElement('div');
            lt.className = 'xxsb-tw-linkcard-title';
            lt.textContent = item.linkCard.title;
            lcMeta.append(lt);
          }
          if (item.linkCard.description) {
            const ldesc = document.createElement('div');
            ldesc.className = 'xxsb-tw-linkcard-desc';
            ldesc.textContent = item.linkCard.description;
            lcMeta.append(ldesc);
          }
          lc.append(lcMeta);
          card.append(lc);
        }
        if (item.quote && (item.quote.text || item.quote.images?.length)) {
          const q = document.createElement('blockquote');
          q.className = 'sb-tw-quote xxsb-tw-quote';
          if (item.quote.author || item.quote.handle || item.quote.avatar) {
            const qHead = document.createElement('div');
            qHead.className = 'xxsb-tw-quote-head';
            if (item.quote.avatar) {
              qHead.append(makeAvatarBox('xxsb-tw-quote-av', item.quote.avatar, item.quote.author || item.quote.handle));
            }
            if (item.quote.author) {
              const qa = document.createElement('span');
              qa.className = 'sb-tw-quote-author';
              qa.textContent = item.quote.author;
              qHead.append(qa);
            }
            if (item.quote.handle) {
              const qh = document.createElement('span');
              qh.className = 'xxsb-tw-quote-handle';
              qh.textContent = item.quote.handle;
              qHead.append(qh);
            }
            q.append(qHead);
          }
          if (item.quote.text) {
            const qt = document.createElement('p');
            qt.className = 'sb-tw-quote-text';
            appendHighlightedTweetText(qt, item.quote.text, item.tokens, newTab);
            q.append(qt);
          }
          if (item.quote.translation && item.quote.translation !== item.quote.text) {
            const qtr = document.createElement('p');
            qtr.className = 'sb-tw-quote-trans';
            qtr.textContent = item.quote.translation;
            q.append(qtr);
          }
          if (Array.isArray(item.quote.images) && item.quote.images.length) {
            const qImg = document.createElement('img');
            qImg.className = 'xxsb-tw-quote-media';
            qImg.src = item.quote.images[0];
            qImg.alt = '';
            qImg.loading = 'lazy';
            qImg.referrerPolicy = 'no-referrer';
            qImg.onerror = () => qImg.remove();
            q.append(qImg);
          }
          card.append(q);
        }
        const imgList = Array.isArray(item.images) && item.images.length
          ? item.images
          : (item.mediaUrl && !item.video?.poster ? [item.mediaUrl] : []);
        if (imgList.length > 0 || item.video) {
          const mediaWrap = document.createElement('div');
          mediaWrap.className = 'xxsb-tw-media' + (imgList.length > 1 ? ' xxsb-tw-gallery' : '');
          for (const srcUrl of imgList) {
            const img = document.createElement('img');
            img.className = 'sb-tw-media';
            img.src = srcUrl;
            img.alt = '';
            img.loading = 'lazy';
            img.referrerPolicy = 'no-referrer';
            img.onerror = () => img.remove();
            mediaWrap.append(img);
          }
          if (item.video && (item.video.poster || item.video.url)) {
            const vWrap = document.createElement('div');
            vWrap.className = 'xxsb-tw-video-wrap';
            if (item.video.poster && !imgList.includes(item.video.poster)) {
              const vImg = document.createElement('img');
              vImg.className = 'sb-tw-media';
              vImg.src = item.video.poster;
              vImg.alt = '';
              vImg.loading = 'lazy';
              vImg.referrerPolicy = 'no-referrer';
              vImg.onerror = () => vImg.remove();
              vWrap.append(vImg);
            }
            const playBadge = document.createElement('span');
            playBadge.className = 'xxsb-tw-play';
            playBadge.textContent = item.video.isGif ? 'GIF' : '▶';
            vWrap.append(playBadge);
            mediaWrap.append(vWrap);
          }
          card.append(mediaWrap);
        }
      };

      let nativeHasTokenLinks = false;
      if (item.nativeCardHtml) {
        const nativeWrap = document.createElement('div');
        nativeWrap.className = 'xxsb-tw-native-body';
        mountSanitizedNativeHtml(nativeWrap, item.nativeCardHtml, newTab);
        if (nativeWrap.childNodes?.length) {
          card.append(nativeWrap);
          nativeHasTokenLinks = Boolean(nativeWrap.querySelector?.('a[href*="/token/"]'));
          card._twNativeSig = item.nativeCardHtml;
        } else {
          card._twNativeSig = '';
          renderStructuredTwitterParts();
        }
      } else {
        card._twNativeSig = '';
        renderStructuredTwitterParts();
      }

      if (item.tokens?.length && !nativeHasTokenLinks) {
        const tokRow = document.createElement('div');
        tokRow.className = 'sb-tw-tokens';
        for (const tok of item.tokens) {
          const btn = document.createElement('a');
          btn.className = 'sb-tw-ca';
          btn.href = tok.href;
          if (newTab) { btn.target = '_blank'; btn.rel = 'noopener noreferrer'; }
          if (tok.avatar) {
            const ti = document.createElement('img');
            ti.src = tok.avatar;
            ti.alt = '';
            ti.referrerPolicy = 'no-referrer';
            ti.onerror = () => ti.remove();
            btn.append(ti);
          }
          const ts = document.createElement('span');
          const tokExtra = [tok.mc, tok.pct24h].filter(Boolean).join(' ');
          ts.textContent = (tok.symbol || 'Token') + (tokExtra ? (' ' + tokExtra) : '') + ' ↗';
          btn.append(ts);
          btn.addEventListener('click', e => triggerSpaNav(tok.href, e));
          tokRow.append(btn);
        }
        card.append(tokRow);
      }
      card._twTokSig = JSON.stringify(item.tokens || []);
      card._twRichSig = JSON.stringify([item.replyTo || null, item.linkCard || null, item.images || null, item.video || null, item.quote || null]);
      return card;
    }

    const row = part('a', 'row');
    row.dataset.xxsbKind = 'token';
    row._xxItem = item;
    const tokId = itemKeyOverride || getStreamItemKey(item);
    if (tokId) row.dataset.xxsbItemId = tokId;
    if (feedName) row.dataset.xxsbFeed = feedName;
    if (feedName === 'fav') row.dataset.favDraggable = 'true';
    const hp = normPath(item.href);
    if (hp) row.dataset.xxsbHref = hp;
    if (hp && isCurrentTokenHref(hp, curPath)) row.setAttribute('data-xxsb-current', 'true');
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
        const pView = row.parentElement?._xxView;
        if (pView && (pView.favDragging || (pView._suppressNextFavClickUntil && Date.now() < pView._suppressNextFavClickUntil))) {
          pView._suppressNextFavClickUntil = 0;
          e?.preventDefault?.();
          e?.stopImmediatePropagation?.();
          e?.stopPropagation?.();
          return;
        }
        triggerSpaNav(row.getAttribute('href') || item.href, e);
      });
    }
    const av = makeTokenAvatarBox(item);
    const top = document.createElement('div');
    top.className = 'sb-tok-top';
    const title = part('span', 'title');
    title.textContent = item.title;
    title.title = item.title;
    top.append(title);
    const tokAge = resolveItemRelativeAge(item, nowMs);
    if (tokAge) {
      const age = document.createElement('span');
      age.className = 'sb-tok-age';
      age.textContent = tokAge;
      top.append(age);
    }
    const val = part('span', 'value');
    val.className = 'sb-tok-val';

    const sub = part('span', 'sub');
    sub.className = 'sb-tok-sub';

    const pct = document.createElement('span');
    pct.className = 'sb-tok-pct';

    applyTokenPctAndSub(val, sub, pct, item, zh, period, nowMs);
    syncTokenFlowFlag(row, item);
    row.append(av, top, val, sub, pct);

    if (Array.isArray(item.wallets) && item.wallets.length) {
      const wChain = resolveItemUnitChain(item);
      row.dataset.hasWallets = 'true';
      row._walletsSig = wChain + '|' + JSON.stringify(item.wallets);
      row.append(buildMonitorWalletsDom(item.wallets, zh, wChain));
    }
    syncFavRowActions(row, item, feedName, zh, isAtTop);
    syncFavRowNote(row, item, feedName, zh);
    return row;
  }

  function syncCurrentMarkers(listEl, curPath) {
    for (const el of listEl.querySelectorAll('[data-xxsb-href]')) {
      const match = el.dataset.xxsbHref && isCurrentTokenHref(el.dataset.xxsbHref, curPath);
      if (match) el.setAttribute('data-xxsb-current', 'true');
      else el.removeAttribute('data-xxsb-current');
    }
  }

  function updateExistingCard(node, item, zh, curPath, feedName = '', period = '24h', nowMs = Date.now(), isAtTop = false) {
    node._xxItem = item;
    const hp = normPath(item.href);
    if (hp) node.dataset.xxsbHref = hp;
    else delete node.dataset.xxsbHref;
    if (hp && isCurrentTokenHref(hp, curPath)) node.setAttribute('data-xxsb-current', 'true');
    else node.removeAttribute('data-xxsb-current');

    if (item.kind === 'twitter') {
      const head = node.querySelector('.sb-tw-head');
      if (head) {
        const avBox = head.querySelector('.sb-tw-av');
        if (avBox) {
          const avImg = avBox.querySelector('img');
          if (item.authorAvatar) {
            if (avImg) {
              if (avImg.getAttribute('src') !== item.authorAvatar) avImg.src = item.authorAvatar;
            } else {
              avBox.replaceChildren();
              const nextAv = makeAvatarBox('sb-tw-av', item.authorAvatar, item.author);
              if (nextAv.firstChild) avBox.append(nextAv.firstChild);
            }
          } else if (avImg) {
            avBox.replaceChildren();
            const i = document.createElement('i');
            i.textContent = Array.from(item.author || '·')[0];
            avBox.append(i);
          }
        }
        const nameEl = head.querySelector('.sb-tw-name');
        if (nameEl && item.author && nameEl.textContent !== item.author) nameEl.textContent = item.author;
        const whoBox = head.querySelector('.sb-tw-who');
        if (whoBox) {
          let vBadge = whoBox.querySelector('.xxsb-tw-verified');
          if (item.verified) {
            if (!vBadge) {
              vBadge = document.createElement('span');
              vBadge.className = 'xxsb-tw-verified';
              vBadge.title = zh ? '已认证账号' : 'Verified';
              vBadge.textContent = '✓';
              whoBox.insertBefore(vBadge, whoBox.querySelector('.sb-tw-handle') || null);
            }
          } else if (vBadge) {
            vBadge.remove();
          }
        }
        const handleEl = head.querySelector('.sb-tw-handle');
        if (handleEl && item.handle !== undefined && handleEl.textContent !== item.handle) handleEl.textContent = item.handle;
        const extLink = head.querySelector('.sb-tw-ext');
        let actEl = head.querySelector('.sb-tw-act');
        if (item.action) {
          if (!actEl) {
            actEl = document.createElement('span');
            actEl.className = 'sb-tw-act';
            head.insertBefore(actEl, head.querySelector('.sb-tw-ago') || extLink || null);
          }
          if (actEl.textContent !== item.action) actEl.textContent = item.action;
        } else if (actEl) {
          actEl.remove();
        }
        let agoEl = head.querySelector('.sb-tw-ago');
        const nextTwAgo = resolveItemRelativeAge(item, nowMs);
        if (nextTwAgo) {
          if (!agoEl) {
            agoEl = document.createElement('span');
            agoEl.className = 'sb-tw-ago';
            if (extLink) head.insertBefore(agoEl, extLink);
            else head.append(agoEl);
          }
          if (agoEl.textContent !== nextTwAgo) agoEl.textContent = nextTwAgo;
        } else if (agoEl) {
          agoEl.remove();
        }
        if (item.tweetUrl) {
          if (!extLink) {
            const xLink = document.createElement('a');
            xLink.className = 'sb-tw-ext';
            xLink.href = item.tweetUrl;
            xLink.target = '_blank';
            xLink.rel = 'noopener noreferrer';
            xLink.textContent = '↗';
            xLink.title = zh ? '打开 X 原推' : 'Open on X';
            xLink.addEventListener('click', e => e.stopPropagation());
            head.append(xLink);
          } else if (extLink.getAttribute('href') !== item.tweetUrl) {
            extLink.href = item.tweetUrl;
          }
        } else if (extLink) {
          extLink.remove();
        }
      }
      const nextNativeHtml = String(item.nativeCardHtml || '');
      const prevNativeHtml = String(node._twNativeSig || '');
      const newTab = Boolean(currentOpts.sidebarNewTab);
      let nativeWrap = node.querySelector('.xxsb-tw-native-body');
      let nativeHasTokenLinks = false;

      if (nextNativeHtml) {
        if (prevNativeHtml !== nextNativeHtml || !nativeWrap) {
          for (const el of [...(node.children || [])]) {
            if (el !== head) el.remove();
          }
          nativeWrap = document.createElement('div');
          nativeWrap.className = 'xxsb-tw-native-body';
          mountSanitizedNativeHtml(nativeWrap, nextNativeHtml, newTab);
          node.append(nativeWrap);
          node._twNativeSig = nextNativeHtml;
          node._twRichSig = '';
          node._twTokSig = '';
        }
        nativeHasTokenLinks = Boolean(nativeWrap?.querySelector?.('a[href*="/token/"]'));
      } else {
        if (nativeWrap) {
          nativeWrap.remove();
          node._twNativeSig = '';
        }
        const nextRichSig = JSON.stringify([item.replyTo || null, item.linkCard || null, item.images || null, item.video || null, item.quote || null]);
        if ((node._twRichSig || '') !== nextRichSig) {
          for (const el of [...(node.children || [])]) {
            if (el !== head && !el.classList?.contains?.('sb-tw-tokens')) el.remove();
          }
          const tokRowRef = node.querySelector('.sb-tw-tokens');
          const insertBeforeTok = el => {
            if (tokRowRef) node.insertBefore(el, tokRowRef);
            else node.append(el);
          };
          if (item.replyTo && (item.replyTo.handle || item.replyTo.author || item.replyTo.text)) {
            const rep = document.createElement('div');
            rep.className = 'xxsb-tw-reply';
            const whoRep = item.replyTo.handle || item.replyTo.author || '';
            rep.textContent = (zh ? '回复 ' : 'Replying to ') + whoRep + (item.replyTo.text ? (' · ' + item.replyTo.text) : '');
            insertBeforeTok(rep);
          }
          if (item.body) {
            const bodyEl = document.createElement('p');
            bodyEl.className = 'sb-tw-body';
            appendHighlightedTweetText(bodyEl, item.body, item.tokens, newTab);
            insertBeforeTok(bodyEl);
          }
          if (item.translation) {
            const transEl = document.createElement('div');
            transEl.className = 'sb-tw-trans xxsb-tw-trans';
            transEl.textContent = item.translation;
            insertBeforeTok(transEl);
          }
          if (item.linkCard && item.linkCard.url) {
            const lc = document.createElement('a');
            lc.className = 'xxsb-tw-linkcard';
            lc.href = item.linkCard.url;
            lc.target = '_blank';
            lc.rel = 'noopener noreferrer';
            lc.addEventListener('click', e => e.stopPropagation());
            if (item.linkCard.image) {
              const lImg = document.createElement('img');
              lImg.className = 'xxsb-tw-linkcard-img';
              lImg.src = item.linkCard.image;
              lImg.alt = '';
              lImg.loading = 'lazy';
              lImg.referrerPolicy = 'no-referrer';
              lImg.onerror = () => lImg.remove();
              lc.append(lImg);
            }
            const lcMeta = document.createElement('div');
            lcMeta.className = 'xxsb-tw-linkcard-meta';
            if (item.linkCard.domain) {
              const ld = document.createElement('div');
              ld.className = 'xxsb-tw-linkcard-domain';
              ld.textContent = item.linkCard.domain;
              lcMeta.append(ld);
            }
            if (item.linkCard.title) {
              const lt = document.createElement('div');
              lt.className = 'xxsb-tw-linkcard-title';
              lt.textContent = item.linkCard.title;
              lcMeta.append(lt);
            }
            if (item.linkCard.description) {
              const ldesc = document.createElement('div');
              ldesc.className = 'xxsb-tw-linkcard-desc';
              ldesc.textContent = item.linkCard.description;
              lcMeta.append(ldesc);
            }
            lc.append(lcMeta);
            insertBeforeTok(lc);
          }
          if (item.quote && (item.quote.text || item.quote.images?.length)) {
            const quoteEl = document.createElement('blockquote');
            quoteEl.className = 'sb-tw-quote xxsb-tw-quote';
            if (item.quote.author || item.quote.handle || item.quote.avatar) {
              const qHead = document.createElement('div');
              qHead.className = 'xxsb-tw-quote-head';
              if (item.quote.avatar) {
                qHead.append(makeAvatarBox('xxsb-tw-quote-av', item.quote.avatar, item.quote.author || item.quote.handle));
              }
              if (item.quote.author) {
                const qa = document.createElement('span');
                qa.className = 'sb-tw-quote-author';
                qa.textContent = item.quote.author;
                qHead.append(qa);
              }
              if (item.quote.handle) {
                const qh = document.createElement('span');
                qh.className = 'xxsb-tw-quote-handle';
                qh.textContent = item.quote.handle;
                qHead.append(qh);
              }
              quoteEl.append(qHead);
            }
            if (item.quote.text) {
              const qt = document.createElement('p');
              qt.className = 'sb-tw-quote-text';
              appendHighlightedTweetText(qt, item.quote.text, item.tokens, newTab);
              quoteEl.append(qt);
            }
            if (item.quote.translation && item.quote.translation !== item.quote.text) {
              const qtr = document.createElement('p');
              qtr.className = 'sb-tw-quote-trans';
              qtr.textContent = item.quote.translation;
              quoteEl.append(qtr);
            }
            if (Array.isArray(item.quote.images) && item.quote.images.length) {
              const qImg = document.createElement('img');
              qImg.className = 'xxsb-tw-quote-media';
              qImg.src = item.quote.images[0];
              qImg.alt = '';
              qImg.loading = 'lazy';
              qImg.referrerPolicy = 'no-referrer';
              qImg.onerror = () => qImg.remove();
              quoteEl.append(qImg);
            }
            insertBeforeTok(quoteEl);
          }
          const imgList = Array.isArray(item.images) && item.images.length
            ? item.images
            : (item.mediaUrl && !item.video?.poster ? [item.mediaUrl] : []);
          if (imgList.length > 0 || item.video) {
            const mediaWrap = document.createElement('div');
            mediaWrap.className = 'xxsb-tw-media' + (imgList.length > 1 ? ' xxsb-tw-gallery' : '');
            for (const srcUrl of imgList) {
              const img = document.createElement('img');
              img.className = 'sb-tw-media';
              img.src = srcUrl;
              img.alt = '';
              img.loading = 'lazy';
              img.referrerPolicy = 'no-referrer';
              img.onerror = () => img.remove();
              mediaWrap.append(img);
            }
            if (item.video && (item.video.poster || item.video.url)) {
              const vWrap = document.createElement('div');
              vWrap.className = 'xxsb-tw-video-wrap';
              if (item.video.poster && !imgList.includes(item.video.poster)) {
                const vImg = document.createElement('img');
                vImg.className = 'sb-tw-media';
                vImg.src = item.video.poster;
                vImg.alt = '';
                vImg.loading = 'lazy';
                vImg.referrerPolicy = 'no-referrer';
                vImg.onerror = () => vImg.remove();
                vWrap.append(vImg);
              }
              const playBadge = document.createElement('span');
              playBadge.className = 'xxsb-tw-play';
              playBadge.textContent = item.video.isGif ? 'GIF' : '▶';
              vWrap.append(playBadge);
              mediaWrap.append(vWrap);
            }
            insertBeforeTok(mediaWrap);
          }
          node._twRichSig = nextRichSig;
        } else {
          const bodyEl = node.querySelector('.sb-tw-body');
          if (bodyEl && item.body && bodyEl.textContent !== item.body) {
            appendHighlightedTweetText(bodyEl, item.body, item.tokens, newTab);
          }
          const transEl = node.querySelector('.sb-tw-trans');
          if (transEl && item.translation && transEl.textContent !== item.translation) {
            transEl.textContent = item.translation;
          }
        }
      }

      const nextTokSig = JSON.stringify(item.tokens || []);
      if ((node._twTokSig || '') !== nextTokSig) {
        node._twTokSig = nextTokSig;
        let tokRow = node.querySelector('.sb-tw-tokens');
        if (item.tokens?.length && !nativeHasTokenLinks) {
          if (!tokRow) {
            tokRow = document.createElement('div');
            tokRow.className = 'sb-tw-tokens';
            node.append(tokRow);
          } else {
            tokRow.replaceChildren();
          }
          for (const tok of item.tokens) {
            const btn = document.createElement('a');
            btn.className = 'sb-tw-ca';
            btn.href = tok.href;
            if (newTab) { btn.target = '_blank'; btn.rel = 'noopener noreferrer'; }
            if (tok.avatar) {
              const ti = document.createElement('img');
              ti.src = tok.avatar;
              ti.alt = '';
              ti.referrerPolicy = 'no-referrer';
              ti.onerror = () => ti.remove();
              btn.append(ti);
            }
            const ts = document.createElement('span');
            const tokExtra = [tok.mc, tok.pct24h].filter(Boolean).join(' ');
            ts.textContent = (tok.symbol || 'Token') + (tokExtra ? (' ' + tokExtra) : '') + ' ↗';
            btn.append(ts);
            btn.addEventListener('click', e => triggerSpaNav(tok.href, e));
            tokRow.append(btn);
          }
        } else if (tokRow) {
          tokRow.remove();
        }
      }
    } else if (item.kind === 'track') {
      const timeRow = node.querySelector('.sb-tr-time');
      const tEl = timeRow?.querySelector('time');
      const tVal = item.time || (zh ? '实时' : 'Live');
      if (tEl && tEl.textContent !== tVal) tEl.textContent = tVal;

      const agoEl = timeRow?.querySelector('span');
      const nextTrAgo = resolveItemRelativeAge(item, nowMs);
      if (agoEl && agoEl.textContent !== nextTrAgo) agoEl.textContent = nextTrAgo;

      const r2 = node.querySelector('.sb-tr-maker');
      const nextWalletAv = item.walletAvatar || '';
      const nextWalletSeed = String(item.walletAddress || item.makerHref || item.maker || '').trim();
      if (r2 && ((node._walletAvUrl || '') !== nextWalletAv || (!nextWalletAv && (node._walletAvSeed || '') !== nextWalletSeed))) {
        node._walletAvUrl = nextWalletAv;
        node._walletAvSeed = nextWalletSeed;
        const oldAv = r2.querySelector('.sb-av-wallet');
        const freshAv = makeWalletAvatarBox(nextWalletAv, nextWalletSeed);
        if (oldAv) {
          r2.insertBefore(freshAv, oldAv);
          oldAv.remove();
        } else {
          r2.insertBefore(freshAv, r2.firstElementChild || null);
        }
      }
      const wBtn = node.querySelector('.sb-wallet-btn');
      if (wBtn) {
        wBtn.disabled = !item.makerHref;
        const wb = wBtn.querySelector('b');
        if (wb && item.maker && wb.textContent !== item.maker) {
          wb.textContent = item.maker;
          wb.title = item.maker;
        }
      }
      let pnlEl = node.querySelector('.sb-tr-pnl');
      if (item.pnl) {
        if (!pnlEl && r2) {
          pnlEl = document.createElement('span');
          pnlEl.className = 'sb-tr-pnl';
          r2.append(pnlEl);
        }
        if (pnlEl) {
          pnlEl.dataset.down = String(Boolean(item.pnlDown));
          if (pnlEl.textContent !== item.pnl) pnlEl.textContent = item.pnl;
        }
      } else if (pnlEl) {
        pnlEl.remove();
      }

      const dot = node.querySelector('.sb-dot');
      const nextSide = resolveTrackActionKey(item) || item.dir || '';
      if (dot && dot.dataset.side !== nextSide) dot.dataset.side = nextSide;
      const sideEl = node.querySelector('.sb-side');
      if (sideEl && sideEl.textContent !== (item.sideText || '')) sideEl.textContent = item.sideText || '';
      const amtEl = node.querySelector('.sb-amt');
      if (amtEl) syncChainUnitText(amtEl, item.amount || '', resolveItemUnitChain(item));
      const pillEl = node.querySelector('.sb-tok-pill');
      if (pillEl) {
        const nextTokAv = item.tokenAvatar || '';
        const nextTokSym = item.symbol || '';
        if ((node._tokAvUrl || '') !== nextTokAv || (!nextTokAv && (node._tokAvSym || '') !== nextTokSym)) {
          node._tokAvUrl = nextTokAv;
          node._tokAvSym = nextTokSym;
          const oldTokAv = pillEl.querySelector('.sb-av-tok');
          const freshTokAv = makeAvatarBox('sb-av-tok', nextTokAv, nextTokSym);
          if (oldTokAv) {
            pillEl.insertBefore(freshTokAv, oldTokAv);
            oldTokAv.remove();
          } else {
            pillEl.insertBefore(freshTokAv, pillEl.firstElementChild || null);
          }
        }
        const symEl = pillEl.querySelector('em');
        if (symEl && item.symbol) {
          if (symEl.textContent !== item.symbol) symEl.textContent = item.symbol;
          if (symEl.title !== item.symbol) symEl.title = item.symbol;
        }
      }
      syncTrack24hBadge(node.querySelector('.sb-tr-trade'), item);
      const footEl = node.querySelector('.sb-tr-foot');
      const nextFoot = (zh ? '市值: ' : 'MC: ') + (item.mc || '—');
      if (footEl && footEl.textContent !== nextFoot) footEl.textContent = nextFoot;
    } else if (item?.kind === 'token' || (!item?.kind && node?.dataset?.xxsbKind === 'token')) {
      if (item.href && node.getAttribute('href') !== item.href) node.href = item.href;
      if (feedName && node.dataset.xxsbFeed !== feedName) node.dataset.xxsbFeed = feedName;
      if (feedName === 'fav') {
        if (node.dataset.favDraggable !== 'true') node.dataset.favDraggable = 'true';
      } else if ('favDraggable' in node.dataset) {
        delete node.dataset.favDraggable;
      }
      const avEl = node.querySelector('.sb-tok-av');
      if (avEl) syncTokenAvatarBox(avEl, item);
      const titleEl = node.querySelector('[data-xxsb-part="title"]');
      if (titleEl && item.title && titleEl.textContent !== item.title) {
        titleEl.textContent = item.title;
        titleEl.title = item.title;
      }
      const topEl = node.querySelector('.sb-tok-top');
      if (topEl) {
        let ageEl = topEl.querySelector('.sb-tok-age');
        const nextTokAge = resolveItemRelativeAge(item, nowMs);
        if (nextTokAge) {
          if (!ageEl) {
            ageEl = document.createElement('span');
            ageEl.className = 'sb-tok-age';
            topEl.append(ageEl);
          }
          if (ageEl.textContent !== nextTokAge) ageEl.textContent = nextTokAge;
        } else if (ageEl) {
          ageEl.remove();
        }
      }
      const valEl = node.querySelector('[data-xxsb-part="value"]');
      const subEl = node.querySelector('[data-xxsb-part="sub"]');
      const pctEl = node.querySelector('.sb-tok-pct');
      applyTokenPctAndSub(valEl, subEl, pctEl, item, zh, period, nowMs);
      syncTokenFlowFlag(node, item);

      const nextWallets = Array.isArray(item.wallets) && item.wallets.length ? item.wallets : null;
      syncMonitorWalletsDom(node, nextWallets, zh, resolveItemUnitChain(item));
      syncFavRowActions(node, item, feedName, zh, isAtTop);
      syncFavRowNote(node, item, feedName, zh);
    }
  }

  function refreshViewRelativeAges(view, nowMs = Date.now()) {
    if (!view?.list || view.aside?.dataset?.xxsbCollapsed === 'true') return 0;
    let updated = 0;
    for (const node of [...(view.list.children || [])]) {
      const kind = node?.dataset?.xxsbKind;
      const item = node?._xxItem;
      if (!kind || !item) continue;
      const tsMs = resolveItemTimestampMs(item, nowMs);
      if (tsMs === null) continue;
      const nextAge = formatRelativeAge(tsMs, nowMs);
      if (kind === 'track') {
        const agoEl = node.querySelector?.('.sb-tr-time')?.querySelector?.('span');
        if (agoEl && agoEl.textContent !== nextAge) {
          agoEl.textContent = nextAge;
          updated++;
        }
      } else if (kind === 'twitter') {
        const agoEl = node.querySelector?.('.sb-tw-ago');
        if (agoEl && agoEl.textContent !== nextAge) {
          agoEl.textContent = nextAge;
          updated++;
        }
      } else if (kind === 'token') {
        const ageEl = node.querySelector?.('.sb-tok-age');
        if (ageEl && ageEl.textContent !== nextAge) {
          ageEl.textContent = nextAge;
          updated++;
        }
        if (!item.mc) {
          const subEl = node.querySelector?.('[data-xxsb-part="sub"]');
          const mcEl = subEl?.querySelector?.('.sb-tok-mc') || null;
          const hasPrice = Boolean(item.price || (item.priceNum > 0));
          const subText = nextAge || (hasPrice ? '' : '—');
          if (mcEl) {
            if (mcEl.textContent !== subText) {
              mcEl.textContent = subText;
              mcEl.hidden = !subText;
              updated++;
            }
          } else if (subEl && !subEl.querySelector?.('.sb-tok-price') && subEl.textContent !== subText) {
            subEl.textContent = subText;
            updated++;
          }
        }
      }
    }
    return updated;
  }

  function refreshVisibleRelativeAges(nowMs = Date.now()) {
    let updated = 0;
    for (const view of colViews.values()) {
      updated += refreshViewRelativeAges(view, nowMs);
    }
    return updated;
  }

  function syncMoreFooter(view, col) {
    if (!view?.list || !col) return;
    const fk = feedKeyForCol(col);
    const base = feedBaseKey(fk);
    const feed = FEEDS[base];
    const hasItems = Boolean(view.list.querySelector?.('[data-xxsb-item-id]'));
    const existing = view.list.querySelector?.('[data-xxsb-part="more-footer"]') || null;
    if (!feed || feed.localOnly || !hasItems) {
      if (existing) existing.remove();
      return;
    }
    const colChain = resolveColChain(col);
    const tKey = cacheId(colChain, fk);
    const stMore = feedMoreState.get(tKey);
    const zh = isZh();
    const state = stMore?.loading ? 'loading' : (stMore?.exhausted ? 'done' : 'idle');
    const text = state === 'loading'
      ? (zh ? '加载更多…' : 'Loading more…')
      : (state === 'done'
        ? (zh ? '没有更多了' : 'No more items')
        : (zh ? '加载更多' : 'Load more'));
    let footer = existing;
    if (!footer) {
      footer = part('div', 'more-footer');
      footer.setAttribute('role', 'button');
      footer.tabIndex = 0;
      footer.addEventListener('click', e => {
        e.stopPropagation?.();
        if (e.isTrusted === false) return;
        const curCol = getCols().find(c => c.id === view.id);
        if (curCol && !curCol.collapsed) requestFeedLoadMore(curCol, view);
      });
      footer.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault?.();
          const curCol = getCols().find(c => c.id === view.id);
          if (curCol && !curCol.collapsed) requestFeedLoadMore(curCol, view);
        }
      });
    }
    if (footer.dataset.state !== state) footer.dataset.state = state;
    if (footer.textContent !== text) footer.textContent = text;
    if (footer.parentElement !== view.list || footer.nextElementSibling !== null) {
      footer.remove();
      view.list.append(footer);
    }
  }

  function syncMoreFooterForTarget(targetChain, feedKey) {
    const normTarget = normChainSlug(targetChain);
    const isTw = feedBaseKey(feedKey) === 'twitter';
    for (const col of getCols()) {
      if (col.collapsed || feedKeyForCol(col) !== feedKey) continue;
      if (!isTw && resolveColChain(col) !== normTarget) continue;
      const view = colViews.get(col.id);
      if (view) syncMoreFooter(view, col);
    }
  }

  function renderItemsIntoView(view, col, items, emptyOverride = '', newKeys = [], suppressUnread = false) {
    if (view?.favDragging) {
      view._pendingFavRender = { col, items, emptyOverride, newKeys, suppressUnread };
      return;
    }
    const newTab = Boolean(currentOpts.sidebarNewTab);
    const curPath = location.pathname.toLowerCase();
    const fk = feedKeyForCol(col);
    const colChain = resolveColChain(col);
    const scope = cacheId(colChain, fk);
    const zh = isZh();
    const renderPrefs = zh + ':' + newTab;
    const isStream = feedBaseKey(fk) === 'twitter' || fk === 'track';
    const tokSort = TOKEN_FEEDS.has(col.active) ? cleanColTokSort(col.tokSort) : null;
    const activePeriod = tokSort ? tokSort.period : '24h';
    const isFavFeed = col.active === 'fav';
    const isManualOrder = !tokSort || tokSort.dir === 'none';
    const track24hOn = currentOpts?.trackToken24h !== false;
    const track24hSig = (fk === 'track' && track24hOn && items.length)
      ? items.map(it => resolveTrackItem24h(it)?.text || '')
      : null;
    const favNotesSig = isFavFeed ? items.map(it => getFavNoteForItem(it, colChain)) : null;
    const sig = JSON.stringify([scope, activePeriod, tokSort?.dir || 'none', items, newTab, currentLang, emptyOverride, track24hOn, track24hSig, favNotesSig]);

    if (sig === view.lastSig && view.streamScope === scope) {
      syncCurrentMarkers(view.list, curPath);
      refreshViewRelativeAges(view);
      if (isFavFeed) {
        const tokRows = [...(view.list.children || [])].filter(ch => ch.dataset?.xxsbKind === 'token');
        for (let i = 0; i < tokRows.length; i++) {
          const r = tokRows[i];
          if (r._xxItem) {
            syncFavRowActions(r, r._xxItem, col.active, zh, i === 0 && isManualOrder);
            syncFavRowNote(r, r._xxItem, col.active, zh, colChain);
          }
        }
      }
      syncMoreFooter(view, col);
      return;
    }
    view.lastSig = sig;

    if (!items.length) {
      view.streamScope = scope;
      view.renderPrefs = renderPrefs;
      view.unreadCount = 0;
      if (view.newPill) view.newPill.hidden = true;
      const note = part('div', 'empty');
      const noteText = document.createElement('span');
      noteText.className = 'sb-empty-text';
      noteText.textContent = emptyOverride || (zh ? 'GMGN 当前窗口没有可显示的行' : 'No rows displayed in current GMGN window');
      note.append(noteText);
      const rawCf = cleanColChainFilter(col.chainFilter);
      const baseFk = feedBaseKey(fk);
      const showAutoBtn = rawCf !== 'auto' && baseFk !== 'twitter';
      const showAllBtn = (baseFk === 'track' || baseFk === 'recent') && colChain !== 'all';
      if (showAutoBtn || showAllBtn) {
        const acts = document.createElement('div');
        acts.className = 'sb-empty-actions';
        if (showAutoBtn) {
          const autoUnit = CHAIN_NATIVE_UNITS[activeChain] || String(activeChain || 'sol').toUpperCase();
          const bAuto = document.createElement('button');
          bAuto.type = 'button';
          bAuto.className = 'sb-empty-btn';
          bAuto.dataset.xxsbEmptyAct = 'auto';
          bAuto.textContent = zh ? `切回跟随 (${autoUnit})` : `Follow page (${autoUnit})`;
          bAuto.addEventListener('click', e => {
            e.stopPropagation();
            if (e && e.isTrusted === false) return;
            applyColChainSwitch(view, col.id, 'auto');
          });
          acts.append(bAuto);
        }
        if (showAllBtn) {
          const bAll = document.createElement('button');
          bAll.type = 'button';
          bAll.className = 'sb-empty-btn';
          bAll.dataset.xxsbEmptyAct = 'all';
          bAll.textContent = zh ? '查看全部链' : 'View all chains';
          bAll.addEventListener('click', e => {
            e.stopPropagation();
            if (e && e.isTrusted === false) return;
            applyColChainSwitch(view, col.id, 'all');
          });
          acts.append(bAll);
        }
        note.append(acts);
      }
      view.list.replaceChildren(note);
      return;
    }

    const baseKeys = new Array(items.length);
    const itemKeys = new Array(items.length);
    const keyCounts = new Map();
    for (let i = 0; i < items.length; i++) {
      const baseK = getStreamItemKey(items[i]) || ('idx:' + i);
      baseKeys[i] = baseK;
      const seenN = keyCounts.get(baseK) || 0;
      keyCounts.set(baseK, seenN + 1);
      itemKeys[i] = seenN > 0 ? (baseK + '#' + seenN) : baseK;
    }

    const existingNodes = [...view.list.children].filter(ch => ch.dataset?.xxsbItemId);
    const canReconcile = view.streamScope === scope
      && view.renderPrefs === renderPrefs
      && existingNodes.length > 0
      && existingNodes[0].dataset.xxsbKind === (items[0].kind || 'token');

    if (!canReconcile) {
      view.streamScope = scope;
      view.renderPrefs = renderPrefs;
      view.unreadCount = 0;
      if (view.newPill) view.newPill.hidden = true;
      const frag = document.createDocumentFragment();
      for (let i = 0; i < items.length; i++) {
        const isAtTop = isFavFeed && i === 0 && isManualOrder;
        const row = buildItemNode(items[i], zh, newTab, curPath, col.active, activePeriod, itemKeys[i], Date.now(), isAtTop);
        if (isFavFeed && (!items[i]?.kind || items[i].kind === 'token')) {
          syncFavRowNote(row, items[i], col.active, zh, colChain);
        }
        frag.append(row);
      }
      view.list.replaceChildren(frag);
      syncMoreFooter(view, col);
      return;
    }

    const hideUnread = suppressUnread || !isStream;
    const prevScrollTop = Number(view.list.scrollTop) || 0;
    const prevScrollHeight = Number(view.list.scrollHeight) || 0;
    const prevIdSet = new Set(existingNodes.map(ch => ch.dataset?.xxsbItemId).filter(Boolean));
    let anchorKey = '';
    let anchorRelTop = 0;
    let hasLayout = false;
    if (prevScrollTop > 20) {
      const listRect = typeof view.list.getBoundingClientRect === 'function' ? view.list.getBoundingClientRect() : null;
      if (listRect && listRect.height > 0) {
        for (const el of existingNodes) {
          const r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
          if (r && r.height > 0) {
            hasLayout = true;
            if (r.bottom > listRect.top + 1) {
              anchorKey = el.dataset?.xxsbItemId || '';
              anchorRelTop = r.top - listRect.top;
              break;
            }
          }
        }
      }
      if (!hasLayout) {
        for (const el of existingNodes) {
          if (typeof el.offsetHeight === 'number' && el.offsetHeight > 0 && typeof el.offsetTop === 'number') {
            hasLayout = true;
            if (el.offsetTop + el.offsetHeight > prevScrollTop + 1) {
              anchorKey = el.dataset?.xxsbItemId || '';
              anchorRelTop = el.offsetTop - prevScrollTop;
              break;
            }
          }
        }
      }
    }

    const existingMap = new Map();
    let existingFooter = null;
    for (const child of [...view.list.children]) {
      if (child.dataset?.xxsbPart === 'more-footer') {
        existingFooter = child;
        continue;
      }
      const id = child.dataset?.xxsbItemId;
      if (id && !existingMap.has(id)) {
        existingMap.set(id, child);
      } else {
        child.remove();
      }
    }

    const newKeySet = new Set(Array.isArray(newKeys) ? newKeys : []);
    let newlyAddedCount = 0;
    const desiredNodes = [];
    const scheduleEnterCleanup = el => {
      if (!el?.classList) return;
      const clear = () => el.classList.remove?.('sb-stream-enter');
      el.addEventListener?.('animationend', clear, { once: true });
      if (typeof setTimeout === 'function') setTimeout(clear, 420);
    };

    const nowRenderMs = Date.now();
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const key = itemKeys[i];
      const baseK = baseKeys[i];
      const isAtTop = isFavFeed && i === 0 && isManualOrder;
      const isNewItem = Boolean(!hideUnread && newKeySet.size > 0 && ((key && newKeySet.has(key)) || (baseK && newKeySet.has(baseK))));
      let node = key ? existingMap.get(key) : null;
      if (node) {
        existingMap.delete(key);
        if (!isNewItem) node.classList?.remove?.('sb-stream-enter');
        updateExistingCard(node, item, zh, curPath, col.active, activePeriod, nowRenderMs, isAtTop);
      } else {
        node = buildItemNode(item, zh, newTab, curPath, col.active, activePeriod, key, nowRenderMs, isAtTop);
        if (isNewItem) {
          node.classList.add('sb-stream-enter');
          scheduleEnterCleanup(node);
          newlyAddedCount++;
        }
      }
      if (isFavFeed && (!item?.kind || item.kind === 'token')) {
        syncFavRowNote(node, item, col.active, zh, colChain);
      }
      desiredNodes.push(node);
    }

    for (const leftover of existingMap.values()) {
      leftover.remove();
    }

    let cursor = view.list.firstElementChild;
    for (const node of desiredNodes) {
      if (node === cursor) {
        cursor = cursor.nextElementSibling;
      } else {
        view.list.insertBefore(node, cursor || null);
      }
    }
    while (cursor) {
      const next = cursor.nextElementSibling;
      if (cursor !== existingFooter) cursor.remove();
      cursor = next;
    }
    syncMoreFooter(view, col);

    const firstPrevIdx = itemKeys.findIndex(k => prevIdSet.has(k));
    let lastPrevIdx = -1;
    for (let i = itemKeys.length - 1; i >= 0; i--) {
      if (prevIdSet.has(itemKeys[i])) { lastPrevIdx = i; break; }
    }
    let prependedCount = 0;
    let appendedCount = 0;
    if (firstPrevIdx >= 0) {
      for (let i = 0; i < itemKeys.length; i++) {
        if (!prevIdSet.has(itemKeys[i])) {
          if (i < firstPrevIdx) prependedCount++;
          else if (i > lastPrevIdx) appendedCount++;
        }
      }
    }

    if (prevScrollTop <= 20 && isStream && appendedCount === 0) {
      view.list.scrollTop = 0;
    } else if (prevScrollTop > 20) {
      if (hasLayout && anchorKey) {
        const anchorNode = [...view.list.children].find(ch => ch.dataset?.xxsbItemId === anchorKey) || null;
        if (anchorNode) {
          const listRect2 = typeof view.list.getBoundingClientRect === 'function' ? view.list.getBoundingClientRect() : null;
          const r2 = typeof anchorNode.getBoundingClientRect === 'function' ? anchorNode.getBoundingClientRect() : null;
          if (listRect2 && r2 && r2.height > 0) {
            const delta = (r2.top - listRect2.top) - anchorRelTop;
            if (Math.abs(delta) > 0.5) view.list.scrollTop = Math.max(0, prevScrollTop + delta);
          } else if (typeof anchorNode.offsetTop === 'number') {
            const delta = (anchorNode.offsetTop - prevScrollTop) - anchorRelTop;
            if (Math.abs(delta) > 0.5) view.list.scrollTop = Math.max(0, prevScrollTop + delta);
          }
        }
      } else {
        const deltaH = (Number(view.list.scrollHeight) || 0) - prevScrollHeight;
        if (deltaH > 0 && prependedCount > 0) {
          if (appendedCount === 0) {
            view.list.scrollTop = prevScrollTop + deltaH;
          } else {
            const share = Math.round(deltaH * (prependedCount / (prependedCount + appendedCount)));
            view.list.scrollTop = prevScrollTop + share;
          }
        }
      }
    }

    if (!hideUnread && newlyAddedCount > 0 && prevScrollTop > 20) {
      view.unreadCount += newlyAddedCount;
      if (view.newPill) {
        view.newPill.textContent = zh
          ? ('↑ ' + view.unreadCount + ' 条新动态')
          : ('↑ ' + view.unreadCount + ' new');
        view.newPill.hidden = false;
      }
    }
  }

  function renderColumnFeed(view, col, rawItems, emptyOverride = '', newKeys = [], targetChainOverride = undefined) {
    const zh = isZh();
    const fk = feedKeyForCol(col);
    const colChain = targetChainOverride !== undefined ? normChainSlug(targetChainOverride) : resolveColChain(col);
    const tKey = cacheId(colChain, fk);
    const list = filterCacheScopeItems(Array.isArray(rawItems) ? rawItems : [], colChain, fk);
    if (fk === 'track' || fk === 'monitor') applyWalletRemarksToItems(list);
    if (fk === 'track') {
      const cf = cleanColChainFilter(col.chainFilter);
      const unit = colChain
        ? (CHAIN_NATIVE_UNITS[colChain] || detectChainNativeUnit('', '', null, list) || '')
        : (cf === 'all' ? '' : (detectChainNativeUnit(location.pathname, location.search, document, list) || CHAIN_NATIVE_UNITS[activeChain] || ''));
      const filter = cleanColTrFilter(col.trFilter);
      const filterSig = JSON.stringify([colChain || 'all', filter.sides, Boolean(filter.amtOn), filter.minAmt || '', unit]);
      const filterChanged = view.lastFilterSig !== '' && view.lastFilterSig !== filterSig;
      view.lastFilterSig = filterSig;
      if (!list.length) {
        const f = FEEDS.track;
        const fallbackMsg = zh ? ('正在读取 GMGN ' + f.zh + '…') : ('Loading GMGN ' + f.en + '…');
        renderItemsIntoView(view, col, [], emptyOverride || feedEmptyMsg.get(tKey) || fallbackMsg);
        return;
      }
      const filtered = filterTrackItems(list, filter, unit);
      if (!filtered.length) {
        const msg = zh
          ? ('当前筛选条件下暂无追踪记录（已缓冲 ' + list.length + ' 条）')
          : ('No matching trades (' + list.length + ' buffered)');
        renderItemsIntoView(view, col, [], msg, [], true);
        return;
      }
      if (currentOpts?.trackToken24h !== false) scheduleTrackMetricsEnrichment(filtered);
      renderItemsIntoView(view, col, filtered, '', filterChanged ? [] : newKeys, filterChanged);
      return;
    }
    view.lastFilterSig = '';
    if (list.length) {
      const ts = cleanColTokSort(col.tokSort);
      let displayList = TOKEN_FEEDS.has(col.active)
        ? sortTokenItems(list, ts)
        : list;
      if (col.active === 'fav' && ts.dir === 'none') {
        const favOrder = getFavOrder();
        if (favOrder.length) displayList = applyFavManualOrder(displayList, favOrder, colChain);
      }
      renderItemsIntoView(view, col, displayList, '', newKeys);
    } else {
      const f = FEEDS[feedBaseKey(fk)];
      const fallbackMsg = zh ? ('正在读取 GMGN ' + (f?.zh || '') + '…') : ('Loading GMGN ' + (f?.en || '') + '…');
      renderItemsIntoView(view, col, [], emptyOverride || feedEmptyMsg.get(tKey) || fallbackMsg);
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

  function isTrackFilterActive(tf) {
    if (!tf) return false;
    if (Array.isArray(tf.sides) && tf.sides.length !== TR_SIDES.length) return true;
    const rawMin = String(tf.minAmt ?? '').trim();
    const num = rawMin === '' ? 0 : Number(rawMin);
    return Boolean(tf.amtOn && Number.isFinite(num) && num > 0);
  }

  function formatTrackFilterTooltip(tf, unitLabel, zh) {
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
      ? (` · ≥ ${rawMin}${unitLabel ? ' ' + unitLabel : ''}`)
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
    chevronDown: ['M3 4.5 6 7.5 9 4.5'],
    pinTop: ['M2.5 2.2h7', 'M6 4.2v5.8', 'M3.5 6.7 6 4.2l2.5 2.5'],
    note: ['M8.6 1.8l1.6 1.6-6.2 6.2-2.1.5.5-2.1 6.2-6.2z', 'M7.4 3l1.6 1.6'],
    star: ['M6 1.5l1.38 2.8 3.09.45-2.24 2.18.53 3.08L6 8.56 3.24 10.01l.53-3.08L1.53 4.75l3.09-.45L6 1.5z']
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

  function closeAllTrDrawers() {
    openTrDrawerColId = '';
    for (const v of colViews.values()) {
      if (v.trbar) v.trbar.hidden = true;
      if (v.trToggleBtn) v.trToggleBtn.setAttribute('aria-expanded', 'false');
    }
  }

  function closeAllChainMenus() {
    openChainMenuColId = '';
    for (const v of colViews.values()) {
      if (v.chainMenu) v.chainMenu.hidden = true;
      if (v.chainBtn) v.chainBtn.setAttribute('aria-expanded', 'false');
    }
  }

  function renderChainMenu(view, col) {
    if (!view?.chainMenu) return;
    const zh = isZh();
    const allowAll = MULTI_CHAIN_FEEDS.has(col.active);
    const items = allowAll ? CHAIN_OPTIONS : CHAIN_OPTIONS.filter(k => k !== 'all');
    const curCf = cleanColChainFilter(col.chainFilter);
    const effCf = (!allowAll && curCf === 'all') ? 'auto' : curCf;
    const autoLabel = CHAIN_LABELS[activeChain] || (activeChain ? activeChain.toUpperCase() : 'AUTO');
    const menuSig = JSON.stringify([items, effCf, autoLabel, zh]);
    if (view.chainMenuSig === menuSig) return;
    view.chainMenuSig = menuSig;
    view.chainMenu.replaceChildren();
    for (const opt of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'menuitemradio');
      btn.dataset.xxsbChain = opt;
      btn.setAttribute('aria-checked', String(effCf === opt));
      if (opt === 'auto' || opt === 'all') btn.dataset.wide = 'true';
      if (opt === 'auto') {
        btn.textContent = zh ? ('跟随页面 (' + autoLabel + ')') : ('Auto (' + autoLabel + ')');
      } else if (opt === 'all') {
        btn.textContent = zh ? '全链 (All)' : 'All Chains';
      } else {
        btn.textContent = CHAIN_LABELS[opt] || opt.toUpperCase();
      }
      btn.addEventListener('click', e => {
        e.stopPropagation();
        if (!e.isTrusted) return;
        applyColChainSwitch(view, col.id, opt);
      });
      view.chainMenu.append(btn);
    }
  }

  function applyColChainSwitch(view, colId, opt) {
    closeAllChainMenus();
    mutateCol(colId, c => { c.chainFilter = opt; });
    const curCols = getCols();
    const updatedCol = curCols.find(c => c.id === colId);
    if (updatedCol && view) {
      view._pendingRender = null;
      view._pendingRowPatch = null;
      view.lastSig = '';
      view.lastFilterSig = '';
      view.streamScope = '';
      view.unreadCount = 0;
      if (view.newPill) view.newPill.hidden = true;
      paintColumnView(view, updatedCol, curCols.length);
      const fk = feedKeyForCol(updatedCol);
      const targetChain = resolveColChain(updatedCol);
      pruneUnusedFrames(curCols);
      triggerFeedLoad(fk, false, targetChain);
    }
  }

  function attachFavDragHandlers(view, colId) {
    const listEl = view?.list;
    if (!listEl || typeof listEl.addEventListener !== 'function') return;

    listEl.addEventListener('dragstart', e => {
      if (e?.target?.closest?.('a[data-xxsb-kind="token"][data-fav-draggable="true"]')) {
        e.preventDefault?.();
      }
    });

    listEl.addEventListener('click', e => {
      if (view.favDragging || (view._suppressNextFavClickUntil && Date.now() < view._suppressNextFavClickUntil)) {
        view._suppressNextFavClickUntil = 0;
        e?.preventDefault?.();
        e?.stopImmediatePropagation?.();
        e?.stopPropagation?.();
      }
    }, true);

    listEl.addEventListener('pointerdown', e => {
      if (e.button !== undefined && e.button !== 0) return;
      if (e?.target?.closest?.('[data-fav-actions], [data-fav-act], [data-fav-note-editor], [data-fav-note-line], button, input, select, textarea, [data-xxsb-part="more-footer"]')) return;
      const curCol = getCols().find(c => c.id === colId);
      if (!curCol || curCol.collapsed || curCol.active !== 'fav') return;
      const row = e?.target?.closest?.('a[data-xxsb-kind="token"][data-fav-draggable="true"]');
      if (!row || row.parentElement !== listEl) return;
      if (row.dataset?.favNoteEditing === 'true') return;
      const initialRows = [...(listEl.children || [])].filter(el => el.dataset?.xxsbKind === 'token');
      if (initialRows.length < 2) return;

      const startX = e.clientX ?? 0;
      const startY = e.clientY ?? 0;
      const pointerId = e.pointerId;
      let dragging = false;
      let finished = false;
      let preDragDisplayItems = [];

      const getRect = el => {
        const r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
        if (r && Number.isFinite(r.height) && r.height > 0) return r;
        if (typeof el.offsetTop === 'number' && typeof el.offsetHeight === 'number' && el.offsetHeight > 0) {
          return { top: el.offsetTop, bottom: el.offsetTop + el.offsetHeight, height: el.offsetHeight };
        }
        return null;
      };

      const startDrag = () => {
        dragging = true;
        view.favDragging = true;
        listEl.dataset.favDragging = 'true';
        row.dataset.favDragActive = 'true';
        preDragDisplayItems = [...(listEl.children || [])]
          .filter(el => el.dataset?.xxsbKind === 'token' && el._xxItem)
          .map(el => el._xxItem);
        try { if (pointerId != null) listEl.setPointerCapture?.(pointerId); } catch {}
      };

      const onMove = ev => {
        if (finished) return;
        const cx = ev?.clientX ?? startX;
        const cy = ev?.clientY ?? startY;
        if (!dragging) {
          if (Math.hypot(cx - startX, cy - startY) < 5) return;
          startDrag();
        }
        ev?.preventDefault?.();

        const listRect = typeof listEl.getBoundingClientRect === 'function' ? listEl.getBoundingClientRect() : null;
        if (listRect && listRect.height > 0) {
          if ((cy - listRect.top) < 28) {
            listEl.scrollTop = Math.max(0, (listEl.scrollTop || 0) - 18);
          } else if ((listRect.bottom - cy) < 28) {
            listEl.scrollTop = (listEl.scrollTop || 0) + 18;
          }
        }

        const footerNode = listEl.querySelector?.('[data-xxsb-part="more-footer"]') || null;
        const siblings = [...(listEl.children || [])].filter(el => el.dataset?.xxsbKind === 'token' && el !== row);
        let insertBeforeNode = footerNode;
        for (const sib of siblings) {
          const r = getRect(sib);
          if (!r) continue;
          const mid = r.top + r.height / 2;
          if (cy < mid) {
            insertBeforeNode = sib;
            break;
          }
        }
        const curChildren = [...(listEl.children || [])];
        const curIdx = curChildren.indexOf(row);
        const targetIdx = insertBeforeNode ? curChildren.indexOf(insertBeforeNode) : curChildren.length;
        if (curIdx !== -1 && targetIdx !== -1 && targetIdx !== curIdx + 1 && targetIdx !== curIdx) {
          listEl.insertBefore(row, insertBeforeNode);
        }
      };

      const cleanupListeners = () => {
        try { if (pointerId != null) listEl.releasePointerCapture?.(pointerId); } catch {}
        listEl.removeEventListener?.('pointermove', onMove);
        listEl.removeEventListener?.('pointerup', onUp);
        listEl.removeEventListener?.('pointercancel', onCancel);
        window.removeEventListener?.('pointermove', onMove);
        window.removeEventListener?.('pointerup', onUp);
        window.removeEventListener?.('pointercancel', onCancel);
      };

      const finishResetVisuals = () => {
        view.favDragging = false;
        delete listEl.dataset.favDragging;
        delete row.dataset.favDragActive;
      };

      const onCancel = () => {
        if (finished) return;
        finished = true;
        cleanupListeners();
        if (!dragging) return;
        finishResetVisuals();
        view._pendingFavRender = null;
        view.lastSig = '';
        const latest = getCols().find(c => c.id === colId);
        if (latest) paintColumnView(view, latest, getCols().length);
      };

      const onUp = () => {
        if (finished) return;
        finished = true;
        cleanupListeners();
        if (!dragging) return;
        view._suppressNextFavClickUntil = Date.now() + 400;
        finishResetVisuals();
        view._pendingFavRender = null;

        const latest = getCols().find(c => c.id === colId);
        const colChain = latest ? resolveColChain(latest) : (normChainSlug(activeChain) || '');
        const postDragDisplayItems = [...(listEl.children || [])]
          .filter(el => el.dataset?.xxsbKind === 'token' && el._xxItem)
          .map(el => el._xxItem);

        const nextOrder = mergeFavOrderAfterDrag(getFavOrder(), preDragDisplayItems, postDragDisplayItems, colChain);
        currentOpts = { ...currentOpts, favOrder: nextOrder };
        const ts = latest ? cleanColTokSort(latest.tokSort) : { period: '24h', dir: 'none' };
        if (latest && ts.dir !== 'none') {
          mutateCol(colId, c => {
            const curTs = cleanColTokSort(c.tokSort);
            c.tokSort = { period: curTs.period, dir: 'none' };
          });
        }
        globalThis.xxPrefs?.setFavOrder?.(nextOrder);
        view.lastSig = '';
        const refreshed = getCols().find(c => c.id === colId);
        if (refreshed) paintColumnView(view, refreshed, getCols().length);
      };

      listEl.addEventListener('pointermove', onMove);
      listEl.addEventListener('pointerup', onUp);
      listEl.addEventListener('pointercancel', onCancel);
      window.addEventListener?.('pointermove', onMove);
      window.addEventListener?.('pointerup', onUp);
      window.addEventListener?.('pointercancel', onCancel);
    });
  }

  function pinFavItemToTop(item, colId = '') {
    const cols = getCols();
    const targetCol = (colId ? cols.find(c => c.id === colId) : null)
      || cols.find(c => !c.collapsed && c.active === 'fav')
      || cols.find(c => c.active === 'fav')
      || null;
    const colChain = targetCol ? resolveColChain(targetCol) : (normChainSlug(item?.chain || '') || normChainSlug(activeChain) || '');
    const rawCached = getCache(colChain, 'fav') || [];
    const scoped = filterCacheScopeItems(rawCached, colChain, 'fav');
    const prevSort = targetCol ? cleanColTokSort(targetCol.tokSort) : { period: '24h', dir: 'none' };
    const visibleItems = applyFavManualOrder(sortTokenItems(scoped, prevSort), getFavOrder(), colChain);
    const nextOrder = buildPinnedTopFavOrder(getFavOrder(), visibleItems, item, colChain);

    const savedScrolls = [];
    for (const v of colViews.values()) {
      if (v?.list) savedScrolls.push([v.list, v.list.scrollTop || 0]);
    }

    currentOpts = { ...currentOpts, favOrder: nextOrder };
    if (targetCol && prevSort.dir !== 'none') {
      mutateCol(targetCol.id, c => {
        const curTs = cleanColTokSort(c.tokSort);
        c.tokSort = { period: curTs.period, dir: 'none' };
      });
    }
    globalThis.xxPrefs?.setFavOrder?.(nextOrder);

    const latestCols = getCols();
    for (const c of latestCols) {
      if (c.collapsed || c.active !== 'fav') continue;
      if (colChain && resolveColChain(c) !== colChain) continue;
      const v = colViews.get(c.id);
      if (!v) continue;
      v.lastSig = '';
      paintColumnView(v, c, latestCols.length);
    }

    for (const [listEl, top] of savedScrolls) {
      if (top > 0) listEl.scrollTop = top;
    }
    return nextOrder;
  }

  function clickNativeGmgnFavToggle(targetChain, targetAddr) {
    const docsToCheck = [];
    const seenDocs = new Set();
    for (const frame of frames.values()) {
      if (frame?.dataset?.xxsbFrame !== 'fav') continue;
      let fDoc = null;
      try { fDoc = frame.contentDocument; } catch { fDoc = null; }
      if (fDoc && !seenDocs.has(fDoc)) {
        seenDocs.add(fDoc);
        docsToCheck.push(fDoc);
      }
    }
    if (typeof document !== 'undefined' && typeof location !== 'undefined'
      && /^\/(?:watchlists|follow)(?:\/|$)/i.test(location.pathname || '')
      && !seenDocs.has(document)) {
      docsToCheck.push(document);
    }

    const normTargetAddr = /^0x/i.test(targetAddr) ? targetAddr.toLowerCase() : targetAddr;
    for (const d of docsToCheck) {
      if (!d?.querySelectorAll) continue;
      const rows = [
        ...(d.querySelectorAll('[data-recycler-key], [data-row-key], tbody > tr, [role="row"]') || [])
      ];
      for (const row of rows) {
        if (row.closest?.('[data-xxsb-dock], header, nav, footer')) continue;
        let matchedLink = null;
        for (const a of (row.querySelectorAll?.('a[href*="/token/"]') || [])) {
          const info = parseTokenHrefInfo(a.getAttribute?.('href') || a.href || '', targetChain);
          const infoNormAddr = info.normAddr;
          if (!infoNormAddr || infoNormAddr !== normTargetAddr) continue;
          if (targetChain && info.chain && info.chain !== targetChain) continue;
          matchedLink = a;
          break;
        }
        if (!matchedLink) continue;

        const candidates = [...(row.querySelectorAll?.('button, [role="button"], span[aria-label], div[aria-label]') || [])]
          .filter(el => !el.closest?.('a[href]') && !el.closest?.('[data-xxsb-dock]'));
        let bestEl = null;
        let fallbackIconBtn = null;
        for (const el of candidates) {
          const metaStr = [
            el.getAttribute?.('aria-label'),
            el.getAttribute?.('title'),
            el.getAttribute?.('data-testid'),
            el.className,
            el.textContent
          ].filter(Boolean).join(' ');
          if (/(?:buy|sell|swap|trade|quick|copy|买|卖|复制)/i.test(metaStr)) continue;
          if (/(?:star|fav|watch|follow|collect|收藏|自选|关注)/i.test(metaStr)) {
            bestEl = el;
            break;
          }
          if (!fallbackIconBtn && el.querySelector?.('svg') && !compact(el.textContent)) {
            fallbackIconBtn = el;
          }
        }
        const targetBtn = bestEl || fallbackIconBtn;
        if (!targetBtn) continue;
        activateElementInDoc(targetBtn, d);
        return true;
      }
    }
    return false;
  }

  async function unfavoriteFavItem(item, colId = '') {
    const cols = getCols();
    const targetCol = (colId ? cols.find(c => c.id === colId) : null)
      || cols.find(c => !c.collapsed && c.active === 'fav')
      || cols.find(c => c.active === 'fav')
      || null;
    const colChain = targetCol ? resolveColChain(targetCol) : '';
    const rawHref = String(item?.href || '').trim();
    const hrefInfo = rawHref ? parseTokenHrefInfo(rawHref, colChain || activeChain || '') : null;
    const itemChain = normChainSlug(item?.chain || '') || hrefInfo?.chain || colChain || normChainSlug(activeChain) || 'sol';
    const targetKey = getFavOrderKey(item, itemChain);
    if (!targetKey) return { ok: false, rolledBack: false, nativeClicked: false };

    const colonIdx = targetKey.indexOf(':');
    const rawAddr = colonIdx !== -1 ? targetKey.slice(colonIdx + 1) : (hrefInfo?.addr || '');
    const normTargetKey = normFavOrderEntry(targetKey);

    const savedScrolls = [];
    for (const v of colViews.values()) {
      if (v?.list) savedScrolls.push([v.list, v.list.scrollTop || 0]);
    }

    const scopeChains = [...new Set([itemChain, colChain, 'all', ''].filter(ch => ch === '' || ch === 'all' || normChainSlug(ch)))];
    const cacheSnapshots = [];
    for (const ch of scopeChains) {
      const id = cacheId(ch, 'fav');
      const existing = memCache.get(id) || getCache(ch, 'fav') || null;
      cacheSnapshots.push({
        chain: ch,
        id,
        items: Array.isArray(existing) ? existing.slice() : null,
        emptyMsg: feedEmptyMsg.get(id) || ''
      });
    }
    const prevOrder = getFavOrder();

    recordFavTombstone(targetKey, itemChain);
    markFavMutation(itemChain);

    const zh = isZh();
    const emptyFavMsg = zh ? '暂无收藏代币' : 'No watchlisted tokens';
    const removeMatching = list => (Array.isArray(list) ? list.filter(it => normFavOrderEntry(getFavOrderKey(it, itemChain)) !== normTargetKey) : []);

    for (const snap of cacheSnapshots) {
      if (!Array.isArray(snap.items)) continue;
      const nextList = removeMatching(snap.items);
      if (nextList.length > 0) {
        feedEmptyMsg.delete(snap.id);
        saveCache(snap.chain, 'fav', nextList);
        if (dock?.isConnected) syncViewsForFeed(snap.chain, 'fav', nextList, '', [], true);
      } else {
        clearCache(snap.chain, 'fav');
        feedEmptyMsg.set(snap.id, emptyFavMsg);
        if (dock?.isConnected) syncViewsForFeed(snap.chain, 'fav', [], emptyFavMsg, [], true);
      }
    }

    const nextOrder = prevOrder.filter(k => normFavOrderEntry(k) !== normTargetKey);
    if (nextOrder.length !== prevOrder.length) {
      currentOpts = { ...currentOpts, favOrder: nextOrder };
      globalThis.xxPrefs?.setFavOrder?.(nextOrder);
    }

    const latestCols = getCols();
    for (const c of latestCols) {
      if (c.collapsed || c.active !== 'fav') continue;
      const v = colViews.get(c.id);
      if (!v) continue;
      if (v.sortRefs?.favResetBtn) v.sortRefs.favResetBtn.hidden = !(nextOrder.length > 0);
      v.lastSig = '';
      paintColumnView(v, c, latestCols.length);
    }
    for (const [listEl, top] of savedScrolls) {
      if (top > 0) listEl.scrollTop = top;
    }

    const nativeClicked = clickNativeGmgnFavToggle(itemChain, rawAddr);
    let apiRes = { ok: false, status: 0, code: null, reason: 'no_fetch' };
    if (hasGmgnFetch() && rawAddr) {
      const qs = buildGmgnCommonQuery();
      const url = '/api/v1/follow_token/unfollow_token' + (qs ? ('?' + qs) : '');
      apiRes = await fetchGmgnJsonWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chain: itemChain, address: rawAddr })
      });
    }

    const explicitApiFailure = !nativeClicked
      && apiRes.reason !== 'no_fetch'
      && !apiRes.ok
      && (Number(apiRes.status) >= 400 || apiRes.reason === 'api_code_error');

    if (explicitApiFailure) {
      clearFavTombstones(targetKey, itemChain);
      for (const snap of cacheSnapshots) {
        if (snap.emptyMsg) feedEmptyMsg.set(snap.id, snap.emptyMsg);
        else feedEmptyMsg.delete(snap.id);
        if (Array.isArray(snap.items) && snap.items.length > 0) {
          saveCache(snap.chain, 'fav', snap.items);
          if (dock?.isConnected) syncViewsForFeed(snap.chain, 'fav', snap.items, '', [], true);
        } else {
          clearCache(snap.chain, 'fav');
          if (dock?.isConnected) syncViewsForFeed(snap.chain, 'fav', [], snap.emptyMsg || emptyFavMsg, [], true);
        }
      }
      if (nextOrder.length !== prevOrder.length) {
        currentOpts = { ...currentOpts, favOrder: prevOrder };
        globalThis.xxPrefs?.setFavOrder?.(prevOrder);
      }
      const rbCols = getCols();
      for (const c of rbCols) {
        if (c.collapsed || c.active !== 'fav') continue;
        const v = colViews.get(c.id);
        if (!v) continue;
        if (v.sortRefs?.favResetBtn) v.sortRefs.favResetBtn.hidden = !(prevOrder.length > 0);
        v.lastSig = '';
        paintColumnView(v, c, rbCols.length);
      }
      return { ok: false, rolledBack: true, nativeClicked, apiRes };
    }

    return { ok: true, rolledBack: false, nativeClicked, apiRes };
  }

  function createColView(col) {
    const aside = document.createElement('aside');
    aside.dataset.xxsb = '';
    aside.dataset.colId = col.id;

    const head = part('div', 'head');
    const headTop = document.createElement('div');
    headTop.className = 'sb-head-top';
    const colLabel = document.createElement('span');
    colLabel.className = 'sb-head-tag';
    const tabsRow = part('div', 'tabs-row');
    const tabsWrap = part('div', 'tabs');
    const trToggleBtn = part('button', 'tr-toggle');
    trToggleBtn.type = 'button';
    trToggleBtn.hidden = true;
    trToggleBtn.setAttribute('aria-haspopup', 'true');
    trToggleBtn.setAttribute('aria-expanded', 'false');
    const trToggleIco = makeSvgIcon(ICON_PATHS.filter, 11);
    trToggleIco.setAttribute('class', 'sb-tr-toggle-ico');
    const trToggleLbl = document.createElement('span');
    trToggleLbl.className = 'sb-tr-toggle-lbl';
    const trToggleDot = document.createElement('i');
    trToggleDot.className = 'sb-tr-toggle-dot';
    trToggleDot.setAttribute('aria-hidden', 'true');
    trToggleBtn.append(trToggleIco, trToggleLbl, trToggleDot);
    trToggleBtn._lbl = trToggleLbl;
    tabsRow.append(tabsWrap, trToggleBtn);
    const actionsWrap = part('div', 'actions');

    const makeAct = (act, iconPaths, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.xxsbAct = act;
      b.append(makeSvgIcon(iconPaths, 13));
      b.addEventListener('click', e => { e.stopPropagation(); if (e.isTrusted) fn(); });
      return b;
    };

    const chainBtn = document.createElement('button');
    chainBtn.type = 'button';
    chainBtn.dataset.xxsbPart = 'chain-btn';
    chainBtn.setAttribute('aria-haspopup', 'menu');
    chainBtn.setAttribute('aria-expanded', 'false');
    const chainDot = document.createElement('i');
    chainDot.className = 'sb-chain-dot';
    chainDot.setAttribute('aria-hidden', 'true');
    const chainLbl = document.createElement('span');
    chainLbl.className = 'sb-chain-lbl';
    const chainChev = makeSvgIcon(ICON_PATHS.chevronDown, 10, '0 0 12 12');
    chainChev.setAttribute('class', 'sb-chain-chev');
    chainBtn.append(chainDot, chainLbl, chainChev);
    chainBtn._lbl = chainLbl;
    const chainMenu = part('div', 'chain-menu');
    chainMenu.setAttribute('role', 'menu');
    chainMenu.hidden = true;
    chainBtn.addEventListener('click', e => {
      e.stopPropagation();
      if (!e.isTrusted) return;
      closeAllTrDrawers();
      const nextOpen = openChainMenuColId === col.id ? '' : col.id;
      openChainMenuColId = nextOpen;
      for (const v of colViews.values()) {
        const isCollapsed = v.aside.dataset.xxsbCollapsed === 'true';
        const show = !isCollapsed && openChainMenuColId === v.id;
        if (v.chainMenu) v.chainMenu.hidden = !show;
        if (v.chainBtn) v.chainBtn.setAttribute('aria-expanded', String(show));
      }
      if (nextOpen === col.id) {
        const curCol = getCols().find(c => c.id === col.id);
        if (curCol) renderChainMenu(view, curCol);
      }
    });

    const cfgBtn = makeAct('cfg', ICON_PATHS.cfg, () => mutateCol(col.id, c => { c.cfg = !c.cfg; }));
    const addBtn = makeAct('add', ICON_PATHS.add, () => globalThis.xxPrefs?.addCol());
    const refreshBtn = makeAct('refresh', ICON_PATHS.refresh, () => {
      const cur = getCols().find(c => c.id === col.id);
      if (cur) triggerFeedLoad(feedKeyForCol(cur), true, resolveColChain(cur));
    });
    const openLink = document.createElement('a');
    openLink.dataset.xxsbAct = 'open';
    openLink.target = '_blank';
    openLink.rel = 'noopener noreferrer';
    openLink.append(makeSvgIcon(ICON_PATHS.open, 13));
    const collapseBtn = makeAct('collapse', ICON_PATHS.collapse, () => {
      if (openChainMenuColId === col.id) closeAllChainMenus();
      if (openTrDrawerColId === col.id) closeAllTrDrawers();
      mutateCol(col.id, c => { c.collapsed = true; });
    });
    const closeBtn = makeAct('close', ICON_PATHS.close, () => {
      if (openChainMenuColId === col.id) closeAllChainMenus();
      if (openTrDrawerColId === col.id) closeAllTrDrawers();
      const all = getCols();
      if (all.length > 1) globalThis.xxPrefs?.setCols(all.filter(c => c.id !== col.id));
      else globalThis.xxPrefs?.part('sidebar', 'gmgn');
    });
    actionsWrap.append(cfgBtn, addBtn, refreshBtn, openLink, collapseBtn, closeBtn);

    const expandBtn = makeAct('expand', ICON_PATHS.expand, () => mutateCol(col.id, c => { c.collapsed = false; }));
    expandBtn.hidden = true;

    const configBox = part('div', 'config');
    configBox.hidden = true;
    const xbar = part('div', 'xbar');
    xbar.hidden = true;
    const trbar = part('div', 'trbar');
    trbar.hidden = true;
    trbar.addEventListener('click', e => e.stopPropagation());
    headTop.append(colLabel, chainBtn, actionsWrap, expandBtn);
    head.append(headTop, tabsRow, chainMenu, trbar);

    trToggleBtn.addEventListener('click', e => {
      e.stopPropagation();
      closeAllChainMenus();
      const curCol = getCols().find(c => c.id === col.id);
      if (!curCol || curCol.collapsed || curCol.active !== 'track') {
        closeAllTrDrawers();
        return;
      }
      const nextOpen = openTrDrawerColId === col.id ? '' : col.id;
      openTrDrawerColId = nextOpen;
      for (const v of colViews.values()) {
        const isCollapsed = v.aside.dataset.xxsbCollapsed === 'true';
        const show = !isCollapsed && openTrDrawerColId === v.id;
        if (v.trbar) v.trbar.hidden = !show;
        if (v.trToggleBtn) v.trToggleBtn.setAttribute('aria-expanded', String(show));
      }
    });

    const sortbar = part('div', 'sortbar');
    sortbar.hidden = true;
    const body = part('div', 'body');
    const list = part('div', 'list');
    const newPill = part('button', 'newpill');
    newPill.type = 'button';
    newPill.hidden = true;
    body.append(list, newPill);
    const railLabel = part('div', 'rail');
    railLabel.textContent = 'XXYY';
    const resizer = document.createElement('div');
    resizer.dataset.xxsbResizer = '';
    resizer.setAttribute('role', 'separator');
    resizer.setAttribute('aria-orientation', 'vertical');

    aside.append(head, configBox, xbar, sortbar, body, railLabel, resizer);
    const view = {
      id: col.id, aside, headTop, colLabel, tabsRow, tabsWrap, trToggleBtn, actionsWrap, chainBtn, chainMenu, chainMenuSig: '',
      cfgBtn, addBtn, refreshBtn, openLink,
      collapseBtn, closeBtn, expandBtn, configBox, cfgWpx: null, cfgBgRefs: null, cfgOrderRefs: null, xbar, xbarStat: null, trbar, trRefs: null, trLang: null,
      sortbar, sortRefs: null, sortLang: null,
      body, list, newPill, resizer, isResizing: false, favDragging: false, _suppressNextFavClickUntil: 0, _pendingFavRender: null, _pendingRender: null,
      lastSig: '', lastFilterSig: '', streamScope: '', renderPrefs: '', unreadCount: 0
    };
    list._xxView = view;
    attachFavDragHandlers(view, col.id);

    resizer.addEventListener('pointerdown', e => {
      if (e.button !== undefined && e.button !== 0) return;
      const curCol = getCols().find(c => c.id === col.id);
      if (curCol?.collapsed) return;
      e.preventDefault?.();
      e.stopPropagation?.();
      const startX = e.clientX ?? 0;
      const rawZoom = typeof getComputedStyle === 'function'
        ? Number.parseFloat(getComputedStyle(dock || aside)?.zoom || '1')
        : 1;
      const zoomScale = (Number.isFinite(rawZoom) && rawZoom > 0.25 && rawZoom < 4) ? rawZoom : 1;
      const rectW = typeof aside.getBoundingClientRect === 'function' ? (aside.getBoundingClientRect()?.width || 0) / zoomScale : 0;
      const startW = clampColWidth(curCol?.width || rectW || 288);
      let liveW = startW;
      let finished = false;
      view.isResizing = true;
      aside.dataset.xxsbResizing = 'true';
      document.documentElement?.setAttribute?.('data-xxsb-resizing', 'true');
      try { if (e.pointerId != null) resizer.setPointerCapture?.(e.pointerId); } catch {}

      const onMove = ev => {
        if (finished) return;
        const dx = ((ev?.clientX ?? startX) - startX) / zoomScale;
        liveW = clampColWidth(startW + dx);
        aside.style.setProperty('--xxsb-w', liveW + 'px');
        aside.style.setProperty('--xxsb-fs-scale', String(fontScaleForWidth(liveW)));
        if (view.cfgWpx) view.cfgWpx.textContent = liveW + 'px';
      };

      const onEnd = ev => {
        if (finished) return;
        finished = true;
        if (ev && ev.clientX !== undefined) {
          liveW = clampColWidth(startW + ((ev.clientX - startX) / zoomScale));
        }
        view.isResizing = false;
        aside.removeAttribute('data-xxsb-resizing');
        document.documentElement?.removeAttribute?.('data-xxsb-resizing');
        aside.style.setProperty('--xxsb-w', liveW + 'px');
        aside.style.setProperty('--xxsb-fs-scale', String(fontScaleForWidth(liveW)));
        if (view.cfgWpx) view.cfgWpx.textContent = liveW + 'px';
        try { if (e.pointerId != null) resizer.releasePointerCapture?.(e.pointerId); } catch {}
        resizer.removeEventListener?.('pointermove', onMove);
        resizer.removeEventListener?.('pointerup', onEnd);
        resizer.removeEventListener?.('pointercancel', onEnd);
        window.removeEventListener?.('pointermove', onMove);
        window.removeEventListener?.('pointerup', onEnd);
        window.removeEventListener?.('pointercancel', onEnd);
        mutateCol(col.id, c => { c.width = liveW; });
      };

      resizer.addEventListener('pointermove', onMove);
      resizer.addEventListener('pointerup', onEnd);
      resizer.addEventListener('pointercancel', onEnd);
      window.addEventListener?.('pointermove', onMove);
      window.addEventListener?.('pointerup', onEnd);
      window.addEventListener?.('pointercancel', onEnd);
    });

    newPill.addEventListener('click', e => {
      e.stopPropagation();
      if (!e.isTrusted) return;
      view.unreadCount = 0;
      newPill.hidden = true;
      try { list.scrollTo({ top: 0, behavior: 'smooth' }); } catch { list.scrollTop = 0; }
    });
    list.addEventListener('scroll', () => {
      if (list.scrollTop <= 18 && view.unreadCount > 0) {
        view.unreadCount = 0;
        newPill.hidden = true;
      }
      if (isNearListBottom(list, 200)) {
        const now = Date.now();
        const curCol = getCols().find(c => c.id === col.id);
        const curScope = curCol ? cacheId(resolveColChain(curCol), feedKeyForCol(curCol)) : '';
        if (view._lastScrollMoreScope !== curScope || now - (view._lastScrollMoreAt || 0) >= 400) {
          view._lastScrollMoreScope = curScope;
          view._lastScrollMoreAt = now;
          if (curCol && !curCol.collapsed) {
            requestFeedLoadMore(curCol, view);
          }
        }
      }
    }, { passive: true });
    colViews.set(col.id, view);
    return view;
  }

  function ensureTrackBar(view, colId) {
    const zh = isZh();
    if (!view.trRefs) {
      const sides = document.createElement('div');
      sides.className = 'sb-trbar-checks';
      sides.setAttribute('role', 'group');
      const sideBtns = {};
      const makeCheckChip = (sideKey, attrName = 'data-xxsb-tr-side') => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sb-trbar-chk';
        if (attrName) b.setAttribute(attrName, sideKey);
        b.setAttribute('role', 'checkbox');
        b.setAttribute('aria-checked', 'false');
        const box = document.createElement('span');
        box.className = 'sb-trbar-chkbox';
        box.setAttribute('aria-hidden', 'true');
        const lbl = document.createElement('span');
        b.append(box, lbl);
        b._lbl = lbl;
        return b;
      };

      for (const sideKey of ['all', 'buy', 'sell', 'transfer_in', 'transfer_out']) {
        const b = makeCheckChip(sideKey);
        b.addEventListener('click', e => {
          e.stopPropagation();
          mutateCol(colId, c => {
            const curTf = cleanColTrFilter(c.trFilter);
            let nextSides;
            if (sideKey === 'all') {
              nextSides = curTf.sides.length === TR_SIDES.length ? [] : [...TR_SIDES];
            } else {
              const set = new Set(curTf.sides);
              if (set.has(sideKey)) set.delete(sideKey);
              else set.add(sideKey);
              nextSides = TR_SIDES.filter(s => set.has(s));
            }
            c.trFilter = { ...curTf, sides: nextSides };
          });
          const cur = getCols().find(c => c.id === colId);
          if (cur) {
            paintColumnView(view, cur, getCols().length);
          }
        });
        sides.append(b);
        sideBtns[sideKey] = b;
      }

      const amtRow = document.createElement('div');
      amtRow.className = 'sb-trbar-amt-row';
      const amtChk = makeCheckChip('', '');
      amtChk.className = 'sb-trbar-chk sb-trbar-amt-chk';
      amtChk.dataset.xxsbTrAmtToggle = '';
      amtChk.addEventListener('click', e => {
        e.stopPropagation();
        mutateCol(colId, c => {
          const curTf = cleanColTrFilter(c.trFilter);
          c.trFilter = { ...curTf, amtOn: !curTf.amtOn };
        });
        const cur = getCols().find(c => c.id === colId);
        if (cur) paintColumnView(view, cur, getCols().length);
      });

      const amtWrap = document.createElement('label');
      amtWrap.className = 'sb-trbar-amt';
      const ge = document.createElement('span');
      ge.className = 'sb-trbar-ge';
      ge.textContent = '≥';
      const minInput = document.createElement('input');
      minInput.type = 'text';
      minInput.inputMode = 'decimal';
      minInput.dataset.xxsbTrMin = '';
      minInput.placeholder = '0';
      const unitSpan = document.createElement('span');
      unitSpan.className = 'sb-trbar-unit';
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'sb-trbar-clr';
      clearBtn.textContent = '×';
      clearBtn.hidden = true;

      minInput.addEventListener('click', e => e.stopPropagation());
      minInput.addEventListener('input', () => {
        const raw = minInput.value.trim();
        if (raw === '') {
          clearBtn.hidden = true;
          mutateCol(colId, c => {
            const curTf = cleanColTrFilter(c.trFilter);
            c.trFilter = { ...curTf, amtOn: false, minAmt: '' };
          });
          const cur = getCols().find(c => c.id === colId);
          if (cur) paintColumnView(view, cur, getCols().length);
          return;
        }
        const num = Number(raw);
        if (Number.isFinite(num) && num >= 0) {
          clearBtn.hidden = false;
          mutateCol(colId, c => {
            const curTf = cleanColTrFilter(c.trFilter);
            c.trFilter = { ...curTf, amtOn: num > 0 ? true : curTf.amtOn, minAmt: raw };
          });
          const cur = getCols().find(c => c.id === colId);
          if (cur) paintColumnView(view, cur, getCols().length);
        }
      });
      minInput.addEventListener('blur', () => {
        const cur = getCols().find(c => c.id === colId);
        const saved = cleanColTrFilter(cur?.trFilter).minAmt || '';
        if (minInput.value !== saved) minInput.value = saved;
        clearBtn.hidden = !saved;
      });
      clearBtn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        minInput.value = '';
        clearBtn.hidden = true;
        mutateCol(colId, c => {
          const curTf = cleanColTrFilter(c.trFilter);
          c.trFilter = { ...curTf, amtOn: false, minAmt: '' };
        });
        const cur = getCols().find(c => c.id === colId);
        if (cur) paintColumnView(view, cur, getCols().length);
      });

      amtWrap.append(ge, minInput, unitSpan, clearBtn);
      amtRow.append(amtChk, amtWrap);
      view.trbar.replaceChildren(sides, amtRow);
      view.trRefs = { sides, sideBtns, amtRow, amtChk, amtWrap, minInput, unitSpan, clearBtn };
    }

    if (view.trLang !== zh) {
      view.trLang = zh;
      view.trRefs.sides.setAttribute('aria-label', zh ? '交易方向多选筛选' : 'Filter trade types');
      view.trRefs.sideBtns.all._lbl.textContent = zh ? '全部' : 'All';
      view.trRefs.sideBtns.buy._lbl.textContent = zh ? '买入' : 'Buy';
      view.trRefs.sideBtns.sell._lbl.textContent = zh ? '卖出' : 'Sell';
      view.trRefs.sideBtns.transfer_in._lbl.textContent = zh ? '转入' : 'In';
      view.trRefs.sideBtns.transfer_out._lbl.textContent = zh ? '转出' : 'Out';
      view.trRefs.amtChk._lbl.textContent = zh ? '金额' : 'Amt';
      view.trRefs.amtChk.title = zh ? '启用/禁用最小金额筛选' : 'Toggle min amount filter';
      view.trRefs.minInput.setAttribute('aria-label', zh ? '最小原生代币金额' : 'Min native unit amount');
      view.trRefs.amtWrap.title = zh ? '按最小链原生代币数量筛选' : 'Filter by minimum native chain unit amount';
      view.trRefs.clearBtn.title = zh ? '清除金额筛选' : 'Clear amount filter';
    }
  }

  function ensureSortBar(view, colId) {
    const zh = isZh();
    if (!view.sortRefs) {
      const periodBtns = {};
      for (const p of SORT_PERIODS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.xxsbSortPeriod = p;
        b.textContent = p;
        b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', e => {
          e.stopPropagation();
          mutateCol(colId, c => {
            const cur = cleanColTokSort(c.tokSort);
            if (cur.period !== p || cur.dir === 'none') {
              c.tokSort = { period: p, dir: 'desc' };
            } else if (cur.dir === 'desc') {
              c.tokSort = { period: p, dir: 'asc' };
            } else {
              c.tokSort = { period: p, dir: 'none' };
            }
          });
          const updated = getCols().find(c => c.id === colId);
          if (updated) {
            paintColumnView(view, updated, getCols().length);
            if (updated.active === 'monitor') {
              const monChain = resolveColChain(updated);
              const monKey = cacheId(monChain, 'monitor');
              tapFreshAt.delete(monKey);
              gmgnApiLastFetchAt.delete(monKey);
              syncMonitorNativePeriod(updated.tokSort?.period || '24h', monChain);
              if (isGmgnApiManaged('monitor', monChain) && !hasFrameForFeed('monitor', monChain)) {
                triggerFeedLoad('monitor', false, monChain);
              }
            }
          }
        });
        view.sortbar.append(b);
        periodBtns[p] = b;
      }

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.dataset.xxsbSortReset = '';
      resetBtn.setAttribute('aria-pressed', 'true');
      resetBtn.addEventListener('click', e => {
        e.stopPropagation();
        mutateCol(colId, c => {
          const cur = cleanColTokSort(c.tokSort);
          c.tokSort = { period: cur.period, dir: 'none' };
        });
        const updated = getCols().find(c => c.id === colId);
        if (updated) paintColumnView(view, updated, getCols().length);
      });
      view.sortbar.append(resetBtn);

      const favResetBtn = document.createElement('button');
      favResetBtn.type = 'button';
      favResetBtn.dataset.favOrderReset = 'true';
      favResetBtn.hidden = true;
      favResetBtn.addEventListener('click', e => {
        e.stopPropagation();
        currentOpts = { ...currentOpts, favOrder: [] };
        globalThis.xxPrefs?.setFavOrder?.([]);
        const updated = getCols().find(c => c.id === colId);
        if (updated) paintColumnView(view, updated, getCols().length);
      });
      view.sortbar.append(favResetBtn);

      view.sortRefs = { periodBtns, resetBtn, favResetBtn };
    }

    if (view.sortLang !== zh) {
      view.sortLang = zh;
      view.sortbar.setAttribute('role', 'group');
      view.sortbar.setAttribute('aria-label', zh ? '涨跌幅周期与排序' : 'Timeframe & sort');
      view.sortRefs.resetBtn.textContent = zh ? '默认' : 'Default';
      view.sortRefs.resetBtn.title = zh ? '恢复默认排序（保留所选周期）' : 'Reset to default order (keep selected period)';
      view.sortRefs.favResetBtn.textContent = zh ? '还原' : 'Reset';
      view.sortRefs.favResetBtn.title = zh ? '清除自选手动排序，恢复默认顺序' : 'Clear custom watchlist order';
    }
  }

  function paintColumnView(view, col, totalCols) {
    if (!view.sortSessionInit) {
      view.sortSessionInit = true;
      if ((col.active === 'recent' || col.active === 'trending')
        && (col.tokSort?.dir !== 'none' || col.tokSort?.period !== '24h')) {
        const resetSort = { period: '24h', dir: 'none' };
        const prefs = globalThis.xxPrefs;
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
    const widthPx = clampColWidth(col.width);
    const bgHex = cleanColBg(col.bg);
    const priceTop = Boolean(currentOpts?.tokenPriceTop);
    syncAsidePriceTop(view.aside, priceTop);
    syncRootPriceTopAttr(priceTop);
    view.aside.dataset.xxsbCollapsed = String(collapsed);
    if (!view.isResizing) {
      view.aside.style.setProperty('--xxsb-w', widthPx + 'px');
    }
    if (bgHex) {
      view.aside.style?.setProperty?.('--xxsb-bg', bgHex);
      view.aside.dataset.customBg = 'true';
    } else {
      if (typeof view.aside.style?.removeProperty === 'function') {
        view.aside.style.removeProperty('--xxsb-bg');
      } else {
        view.aside.style?.setProperty?.('--xxsb-bg', '');
      }
      delete view.aside.dataset.customBg;
    }
    applyColFontVars(view, col, widthPx);
    if (view.resizer) {
      view.resizer.hidden = collapsed;
      view.resizer.title = zh ? '拖动调整列宽 (200-620px)' : 'Drag to resize column (200-620px)';
    }

    const fk = feedKeyForCol(col);
    const colChain = resolveColChain(col);
    const tKey = cacheId(colChain, fk);
    if (loadingFeeds.has(tKey) && !collapsed) view.aside.dataset.xxsbLoading = 'true';
    else view.aside.removeAttribute('data-xxsb-loading');

    const showChainBtn = !collapsed && col.active !== 'twitter';
    view.tabsRow.hidden = collapsed;
    view.tabsWrap.hidden = collapsed;
    view.actionsWrap.hidden = collapsed;
    view.colLabel.hidden = collapsed || showChainBtn;
    view.chainBtn.hidden = !showChainBtn;
    view.body.hidden = collapsed;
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
      : (zh ? '关闭左侧边栏（可在顶部 XXYY 菜单重开）' : 'Close sidebar');
    view.closeBtn.setAttribute('aria-label', view.closeBtn.title);

    const rawCf = cleanColChainFilter(col.chainFilter);
    const allowAll = MULTI_CHAIN_FEEDS.has(col.active);
    const effCf = (!allowAll && rawCf === 'all') ? 'auto' : rawCf;
    const isPinnedChain = effCf !== 'auto';
    if (!showChainBtn) {
      if (openChainMenuColId === col.id) openChainMenuColId = '';
      view.chainMenu.hidden = true;
      view.chainBtn.setAttribute('aria-expanded', 'false');
    } else {
      let chainPillText;
      if (effCf === 'all') {
        chainPillText = zh ? '全链' : 'All';
      } else {
        const slug = effCf === 'auto' ? colChain : effCf;
        const badge = CHAIN_LABELS[slug] || (slug ? slug.toUpperCase() : 'AUTO');
        chainPillText = effCf === 'auto' ? ((zh ? '随·' : 'Auto·') + badge) : badge;
      }
      if (view.chainBtn._lbl.textContent !== chainPillText) view.chainBtn._lbl.textContent = chainPillText;
      view.chainBtn.dataset.pinned = String(isPinnedChain);
      view.chainBtn.dataset.chain = effCf;
      view.chainBtn.title = isPinnedChain
        ? (zh ? ('已锁定链: ' + chainPillText + '（点击切换）') : ('Pinned chain: ' + chainPillText + ' (click to change)'))
        : (zh ? ('跟随页面链: ' + chainPillText + '（点击锁定独立链）') : ('Following page chain: ' + chainPillText + ' (click to pin chain)'));
      const showMenu = openChainMenuColId === col.id;
      view.chainMenu.hidden = !showMenu;
      view.chainBtn.setAttribute('aria-expanded', String(showMenu));
      if (showMenu) renderChainMenu(view, col);
    }

    const activeFeed = FEEDS[col.active] || FEEDS.monitor;
    view.colLabel.textContent = zh ? (activeFeed.titleZh || activeFeed.zh) : (activeFeed.titleEn || activeFeed.en);
    view.openLink.href = activeFeed.buildUrl(resolveFrameChain(fk, colChain) || colChain || activeChain || 'sol');
    view.openLink.title = zh ? '在新标签页打开原页' : 'Open native page';
    view.openLink.setAttribute('aria-label', view.openLink.title);

    view.tabsWrap.style.setProperty('--xxsb-tab-cols', String(Math.max(1, col.tabs.length)));
    const tabSig = JSON.stringify([col.tabs, col.active, zh]);
    if (view.tabSig !== tabSig) {
      view.tabSig = tabSig;
      view.tabsWrap.replaceChildren();
      view.tabsWrap.style.setProperty('--xxsb-tab-cols', String(Math.max(1, col.tabs.length)));
      for (const key of col.tabs) {
        const f = FEEDS[key];
        if (!f) continue;
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.xxsbKey = key;
        b.textContent = zh ? f.zh : f.en;
        b.setAttribute('aria-pressed', String(key === col.active));
        b.addEventListener('click', e => {
          if (e.isTrusted === false) return;
          if (key !== 'track' && openTrDrawerColId === col.id) closeAllTrDrawers();
          mutateCol(col.id, c => {
            if (c.active !== key || key === 'recent' || key === 'trending') {
              c.tokSort = { period: '24h', dir: 'none' };
            }
            c.active = key;
          });
          const curCols = getCols();
          const updated = curCols.find(c => c.id === col.id);
          if (updated) {
            paintColumnView(view, updated, curCols.length);
            pruneUnusedFrames(curCols);
            triggerFeedLoad(feedKeyForCol(updated), false, resolveColChain(updated));
          }
        });
        view.tabsWrap.append(b);
      }
    }

    view.configBox.hidden = collapsed || !col.cfg;
    if (!view.configBox.hidden) {
      const cfgSig = JSON.stringify([col.tabs, widthPx, zh]);
      if (view.cfgSig !== cfgSig) {
        view.cfgSig = cfgSig;
        view.configBox.replaceChildren();

        const titleRow = document.createElement('div');
        titleRow.className = 'sb-cfg-title';
        titleRow.textContent = zh ? '勾选本栏显示内容：' : 'Show feeds in this column:';
        const checks = document.createElement('div');
        checks.className = 'sb-cfg-checks';
        for (const fKey of FEED_ORDER) {
          const f = FEEDS[fKey];
          const checked = col.tabs.includes(fKey);
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'sb-cfg-chip';
          chip.setAttribute('role', 'checkbox');
          chip.setAttribute('aria-checked', String(checked));
          const checkBox = document.createElement('span');
          checkBox.className = 'sb-cfg-check';
          checkBox.setAttribute('aria-hidden', 'true');
          const labelSpan = document.createElement('span');
          labelSpan.textContent = zh ? f.zh : f.en;
          chip.append(checkBox, labelSpan);
          chip.addEventListener('click', e => {
            if (e.isTrusted === false) return;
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

        const bgRow = document.createElement('div');
        bgRow.className = 'sb-cfg-bgs';
        const bgLabel = document.createElement('span');
        bgLabel.className = 'sb-cfg-bglbl';
        bgLabel.textContent = zh ? '栏背景：' : 'Bg:';
        const swatchWrap = document.createElement('div');
        swatchWrap.className = 'sb-cfg-swatches';
        swatchWrap.setAttribute('role', 'group');
        swatchWrap.setAttribute('aria-label', zh ? '栏位背景色' : 'Column background color');
        const swatchBtns = [];
        for (const sw of BG_SWATCHES) {
          const sb = document.createElement('button');
          sb.type = 'button';
          sb.className = 'sb-cfg-swatch';
          sb.dataset.xxsbBgSwatch = sw.hex;
          sb.style.background = sw.preview;
          const swName = zh ? sw.zh : sw.en;
          sb.title = sw.hex ? `${swName} (${sw.hex})` : swName;
          sb.setAttribute('aria-label', sb.title);
          sb.setAttribute('aria-pressed', String(sw.hex === bgHex));
          sb.addEventListener('click', e => {
            if (e.isTrusted === false) return;
            applyColBgPreference(col.id, sw.hex);
          });
          swatchWrap.append(sb);
          swatchBtns.push(sb);
        }
        const bgPicker = document.createElement('input');
        bgPicker.type = 'color';
        bgPicker.className = 'sb-cfg-color';
        bgPicker.dataset.xxsbBgPicker = col.id;
        bgPicker.value = bgHex || '#111114';
        bgPicker.title = zh ? '自定义背景颜色' : 'Custom background color';
        bgPicker.setAttribute('aria-label', bgPicker.title);
        bgPicker.addEventListener('input', e => {
          if (e.isTrusted === false) return;
          applyColBgPreference(col.id, bgPicker.value);
        });
        bgPicker.addEventListener('change', e => {
          if (e.isTrusted === false) return;
          applyColBgPreference(col.id, bgPicker.value);
        });
        const bgHexLbl = document.createElement('span');
        bgHexLbl.className = 'sb-cfg-bghex';
        bgHexLbl.textContent = bgHex ? bgHex.toUpperCase() : (zh ? '默认' : 'Default');
        const bgResetBtn = document.createElement('button');
        bgResetBtn.type = 'button';
        bgResetBtn.className = 'sb-cfg-bgreset';
        bgResetBtn.dataset.xxsbBgReset = col.id;
        bgResetBtn.textContent = zh ? '默认' : 'Reset';
        bgResetBtn.disabled = !bgHex;
        bgResetBtn.addEventListener('click', e => {
          if (e.isTrusted === false) return;
          applyColBgPreference(col.id, '');
        });
        bgRow.append(bgLabel, swatchWrap, bgPicker, bgHexLbl, bgResetBtn);
        view.cfgBgRefs = { swatchBtns, bgPicker, bgHexLbl, bgResetBtn, zh };

        const widthRow = document.createElement('div');
        widthRow.className = 'sb-cfg-widths';
        const wLabel = document.createElement('span');
        wLabel.textContent = zh ? '列宽：' : 'Width:';
        const widthSeg = document.createElement('div');
        widthSeg.className = 'sb-cfg-seg';
        widthSeg.setAttribute('role', 'group');
        widthSeg.setAttribute('aria-label', zh ? '列宽' : 'Column width');
        for (const [w, label] of [[256, zh ? '窄' : 'S'], [288, zh ? '标准' : 'M'], [328, zh ? '宽' : 'L']]) {
          const wb = document.createElement('button');
          wb.type = 'button';
          wb.className = 'sb-cfg-w';
          wb.textContent = label;
          wb.setAttribute('aria-pressed', String(widthPx === w));
          wb.addEventListener('click', e => {
            if (!e.isTrusted) return;
            mutateCol(col.id, c => { c.width = w; });
          });
          widthSeg.append(wb);
        }
        const wPx = document.createElement('span');
        wPx.className = 'sb-cfg-wpx';
        wPx.textContent = widthPx + 'px';
        view.cfgWpx = wPx;
        const doneBtn = document.createElement('button');
        doneBtn.type = 'button';
        doneBtn.className = 'sb-cfg-done';
        doneBtn.textContent = zh ? '完成' : 'Done';
        doneBtn.addEventListener('click', e => {
          if (!e.isTrusted) return;
          mutateCol(col.id, c => { c.cfg = false; });
        });
        widthRow.append(wLabel, widthSeg, wPx, doneBtn);

        const fontBox = document.createElement('div');
        fontBox.className = 'sb-cfg-fonts';
        fontBox.setAttribute('role', 'group');
        fontBox.setAttribute('aria-label', zh ? '字体大小' : 'Font size');
        view.cfgFontBox = fontBox;
        view.cfgFontSig = '';
        view.cfgFontRefs = null;

        const orderRow = document.createElement('div');
        orderRow.className = 'sb-cfg-order';
        const orderLbl = document.createElement('span');
        orderLbl.className = 'sb-cfg-orderlbl';
        orderLbl.textContent = zh ? '涨跌 / 价格位置：' : 'Metric order:';
        const orderSeg = document.createElement('div');
        orderSeg.className = 'sb-cfg-order-seg';
        orderSeg.setAttribute('data-xxsb-part', 'cfg-metric-order');
        orderSeg.dataset.xxsbPart = 'cfg-metric-order';
        orderSeg.setAttribute('role', 'group');
        orderSeg.setAttribute('aria-label', zh ? '代币涨跌与价格显示顺序' : 'Token change and price order');
        const mkOrderBtn = (val, text) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'sb-cfg-order-btn';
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

        const togglesRow = document.createElement('div');
        togglesRow.className = 'sb-cfg-toggles';
        togglesRow.setAttribute('data-xxsb-part', 'cfg-24h-toggles');
        togglesRow.dataset.xxsbPart = 'cfg-24h-toggles';
        const mkCfg24hBtn = (optKey, text, getter, onClick) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'sb-cfg-toggle-btn';
          b.setAttribute('data-opt', optKey);
          b.dataset.opt = optKey;
          b.textContent = text;
          b.setAttribute('aria-pressed', String(Boolean(getter())));
          b.addEventListener('click', e => {
            if (e?.isTrusted === false) return;
            e?.stopPropagation?.();
            onClick(!getter());
          });
          return b;
        };
        const track24hBtn = mkCfg24hBtn(
          'trackToken24h',
          zh ? '追踪 24h 涨跌' : 'Track 24h %',
          () => currentOpts?.trackToken24h !== false,
          applyTrackToken24hChoice
        );
        const header24hBtn = mkCfg24hBtn(
          'headerToken24h',
          zh ? '代币栏 24h 涨跌' : 'Header 24h %',
          () => currentOpts?.headerToken24h !== false,
          applyHeaderToken24hChoice
        );
        togglesRow.append(track24hBtn, header24hBtn);
        view.cfg24hRefs = { track24hBtn, header24hBtn };

        view.configBox.append(titleRow, checks, bgRow, fontBox, orderRow, togglesRow, widthRow);
      }
      if (view.cfgBgRefs) {
        for (const sb of view.cfgBgRefs.swatchBtns) {
          sb.setAttribute('aria-pressed', String((sb.dataset.xxsbBgSwatch || '') === bgHex));
        }
        const picker = view.cfgBgRefs.bgPicker;
        const pickerVal = bgHex || '#111114';
        const isPickerFocused = typeof document !== 'undefined' && document.activeElement === picker;
        if (!isPickerFocused && String(picker.value || '').toLowerCase() !== pickerVal) {
          picker.value = pickerVal;
        }
        view.cfgBgRefs.bgHexLbl.textContent = bgHex ? bgHex.toUpperCase() : (zh ? '默认' : 'Default');
        view.cfgBgRefs.bgResetBtn.disabled = !bgHex;
      }
      if (view.cfgOrderRefs) {
        view.cfgOrderRefs.pctTopBtn.setAttribute('aria-pressed', String(!priceTop));
        view.cfgOrderRefs.priceTopBtn.setAttribute('aria-pressed', String(priceTop));
      }
      if (view.cfg24hRefs) {
        const nextTrLbl = zh ? '追踪 24h 涨跌' : 'Track 24h %';
        const nextHdLbl = zh ? '代币栏 24h 涨跌' : 'Header 24h %';
        if (view.cfg24hRefs.track24hBtn.textContent !== nextTrLbl) view.cfg24hRefs.track24hBtn.textContent = nextTrLbl;
        if (view.cfg24hRefs.header24hBtn.textContent !== nextHdLbl) view.cfg24hRefs.header24hBtn.textContent = nextHdLbl;
        view.cfg24hRefs.track24hBtn.setAttribute('aria-pressed', String(currentOpts?.trackToken24h !== false));
        view.cfg24hRefs.header24hBtn.setAttribute('aria-pressed', String(currentOpts?.headerToken24h !== false));
      }
      syncCfgFontSection(view, col, zh);
    }

    view.xbar.hidden = collapsed || col.active !== 'twitter';
    if (!view.xbar.hidden) {
      const curSub = col.xSub === 'mine' ? 'mine' : (col.xSub === 'rec' ? 'rec' : 'all');
      const xSig = JSON.stringify([curSub, zh]);
      if (view.xSig !== xSig) {
        view.xSig = xSig;
        view.xbar.replaceChildren();
        for (const [subKey, label] of [['all', zh ? '精选动态' : 'Featured'], ['rec', zh ? '推荐动态' : 'Recommended'], ['mine', zh ? '我的关注' : 'Following']]) {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = label;
          b.setAttribute('aria-pressed', String(curSub === subKey));
          b.addEventListener('click', e => {
            if (!e.isTrusted) return;
            mutateCol(col.id, c => { c.xSub = subKey; });
            const curCols = getCols();
            const updated = curCols.find(c => c.id === col.id);
            if (updated) {
              paintColumnView(view, updated, curCols.length);
              triggerFeedLoad(feedKeyForCol(updated), false, resolveColChain(updated));
            }
          });
          view.xbar.append(b);
        }
        const stat = document.createElement('span');
        stat.className = 'sb-xbar-stat';
        const dot = document.createElement('i');
        dot.setAttribute('aria-hidden', 'true');
        const txtSpan = document.createElement('span');
        stat.append(dot, txtSpan);
        view.xbarStat = stat;
        const manage = document.createElement('a');
        manage.href = FEEDS.twitter.buildUrl(colChain || activeChain || 'sol');
        manage.target = '_blank';
        manage.rel = 'noopener noreferrer';
        manage.textContent = zh ? '配置账号 ↗' : 'Setup ↗';
        view.xbar.append(stat, manage);
      }
      updateXbarStat(view, getCache(colChain, fk)?.length || 0, zh);
    }

    const isTrackActive = !collapsed && col.active === 'track';
    if (!isTrackActive && openTrDrawerColId === col.id) openTrDrawerColId = '';
    const showTrDrawer = isTrackActive && openTrDrawerColId === col.id;
    view.trToggleBtn.hidden = !isTrackActive;
    view.trbar.hidden = !showTrDrawer;
    if (isTrackActive) {
      ensureTrackBar(view, col.id);
      const tf = cleanColTrFilter(col.trFilter);
      const selectedSet = new Set(tf.sides);
      const allChecked = tf.sides.length === TR_SIDES.length;
      view.trRefs.sideBtns.all.setAttribute('aria-checked', String(allChecked));
      view.trRefs.sideBtns.all.dataset.mixed = String(tf.sides.length > 0 && !allChecked);
      for (const sKey of TR_SIDES) {
        view.trRefs.sideBtns[sKey].setAttribute('aria-checked', String(selectedSet.has(sKey)));
      }
      view.trRefs.amtChk.setAttribute('aria-checked', String(Boolean(tf.amtOn)));
      const cachedTrack = getCache(colChain, 'track');
      const unitLabel = colChain
        ? (CHAIN_NATIVE_UNITS[colChain] || detectChainNativeUnit('', '', null, cachedTrack) || colChain.toUpperCase())
        : (effCf === 'all' ? (zh ? '全链' : 'ALL') : (detectChainNativeUnit(location.pathname, location.search, document, cachedTrack) || 'SOL'));
      if (view.trRefs.unitSpan.textContent !== unitLabel) {
        view.trRefs.unitSpan.textContent = unitLabel;
      }
      const minStr = tf.minAmt != null ? String(tf.minAmt) : '';
      const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
      if (activeEl !== view.trRefs.minInput && view.trRefs.minInput.value !== minStr) {
        view.trRefs.minInput.value = minStr;
      }
      view.trRefs.amtWrap.dataset.active = String(Boolean(tf.amtOn));
      view.trRefs.clearBtn.hidden = !minStr;

      const filteredActive = isTrackFilterActive(tf);
      view.trToggleBtn._lbl.textContent = zh ? '筛选' : 'Filter';
      view.trToggleBtn.setAttribute('aria-expanded', String(showTrDrawer));
      view.trToggleBtn.dataset.filtered = String(filteredActive);
      view.trToggleBtn.title = formatTrackFilterTooltip(tf, unitLabel, zh);
      view.trToggleBtn.setAttribute('aria-label', view.trToggleBtn.title);
    } else {
      view.trToggleBtn.setAttribute('aria-expanded', 'false');
      view.trToggleBtn.dataset.filtered = 'false';
    }

    view.sortbar.hidden = collapsed || !TOKEN_FEEDS.has(col.active);
    if (!view.sortbar.hidden) {
      ensureSortBar(view, col.id);
      const ts = cleanColTokSort(col.tokSort);
      for (const p of SORT_PERIODS) {
        const btn = view.sortRefs.periodBtns[p];
        const isAct = ts.period === p;
        const arrow = isAct ? (ts.dir === 'desc' ? ' ↓' : (ts.dir === 'asc' ? ' ↑' : '')) : '';
        const nextText = p + arrow;
        if (btn.textContent !== nextText) btn.textContent = nextText;
        btn.setAttribute('aria-pressed', String(isAct));
        btn.dataset.sortDir = isAct ? ts.dir : 'none';
        btn.title = zh
          ? (p + ' 涨跌幅（点击切换降序 / 升序 / 默认）')
          : (p + ' change (click to cycle desc / asc / default)');
      }
      view.sortRefs.resetBtn.setAttribute('aria-pressed', String(ts.dir === 'none'));
      if (view.sortRefs.favResetBtn) {
        view.sortRefs.favResetBtn.hidden = !(col.active === 'fav' && getFavOrder().length > 0);
      }
    }

    if (!collapsed) {
      view._pendingRender = null;
      view._pendingRowPatch = null;
      const cached = getCache(colChain, fk);
      renderColumnFeed(view, col, cached || [], '', [], colChain);
    }
  }

  const frameObservers = new Map();
  const warmHarvestLastAt = new Map();
  let prewarmTimer = 0;
  let prewarmDeferTimer = 0;
  let prewarmDeferCount = 0;
  let prewarmSubTimers = [];
  let prewarmApiLastAt = 0;
  let prewarmApiLastChain = '';
  let prewarmIframeLastAt = 0;
  let prewarmIframeLastChain = '';
  let rafFlushId = 0;
  let rafFallbackTimer = 0;

  function clearPrewarmTimers() {
    if (prewarmTimer) {
      try { clearTimeout(prewarmTimer); } catch {}
      prewarmTimer = 0;
    }
    if (prewarmDeferTimer) {
      try { clearTimeout(prewarmDeferTimer); } catch {}
      prewarmDeferTimer = 0;
    }
    prewarmDeferCount = 0;
    if (prewarmSubTimers.length) {
      for (const id of prewarmSubTimers) {
        try { clearTimeout(id); } catch {}
      }
      prewarmSubTimers = [];
    }
  }

  function detachFeederObserver(normUrl) {
    warmHarvestLastAt.delete(normUrl);
    const entry = frameObservers.get(normUrl);
    if (!entry) return;
    try { entry.obs?.disconnect?.(); } catch {}
    if (entry.timer) {
      try { clearTimeout(entry.timer); } catch {}
    }
    frameObservers.delete(normUrl);
  }

  function attachFeederObserver(normUrl, frame) {
    if (!normUrl || !frame || typeof MutationObserver !== 'function') return;
    let doc = null;
    try { doc = frame.contentDocument; } catch { doc = null; }
    if (!doc || String(doc.location?.href || '') === 'about:blank') return;
    const root = doc.body || doc.documentElement;
    if (!root) return;
    const prev = frameObservers.get(normUrl);
    if (prev && prev.root === root) return;
    if (prev) {
      try { prev.obs?.disconnect?.(); } catch {}
      if (prev.timer) {
        try { clearTimeout(prev.timer); } catch {}
      }
      frameObservers.delete(normUrl);
    }
    let timer = 0;
    const triggerSoon = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = 0;
        const cur = frameObservers.get(normUrl);
        if (cur) cur.timer = 0;
        const fk = frame.dataset?.xxsbFrame || '';
        const base = feedBaseKey(fk);
        const ch = base === 'twitter' ? '' : normChainSlug(frame.dataset?.xxsbChain || activeChain);
        const fKey = fk ? cacheId(ch, fk) : '';
        const st = frameState.get(normUrl);
        const tabSettled = (base === 'twitter' || fk === 'track') ? (st?.phase === 'ready') : (st?.phase !== 'switching');
        const tapAt = fKey ? (tapFreshAt.get(fKey) || 0) : 0;
        if (fKey && tabSettled && tapAt && (Date.now() - tapAt) < 450 && !feedMoreState.get(fKey)?.loading) {
          return;
        }
        if (typeof document === 'undefined' || (!document.hidden && dock?.isConnected)) {
          requestMainMetricsSync(false);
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

  function cancelPendingViewFlush() {
    if (rafFlushId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafFlushId);
    }
    rafFlushId = 0;
    if (rafFallbackTimer) {
      clearTimeout(rafFallbackTimer);
      rafFallbackTimer = 0;
    }
  }

  function flushPendingViewRenders() {
    rafFlushId = 0;
    if (rafFallbackTimer) {
      clearTimeout(rafFallbackTimer);
      rafFallbackTimer = 0;
    }
    if (!dock || !dock.isConnected) return;
    const colsById = new Map(getCols().map(c => [c.id, c]));
    const zh = isZh();
    const curPath = location.pathname.toLowerCase();
    const newTab = Boolean(currentOpts.sidebarNewTab);
    const nowMs = Date.now();
    for (const view of colViews.values()) {
      const pending = view._pendingRender;
      if (pending) {
        view._pendingRender = null;
        view._pendingRowPatch = null;
        const curCol = colsById.get(view.id);
        if (!curCol || curCol.collapsed) continue;
        const curFk = feedKeyForCol(curCol);
        const curChain = resolveColChain(curCol);
        if (curFk !== pending.feedKey) continue;
        if (feedBaseKey(curFk) !== 'twitter' && curChain !== pending.targetChain) continue;
        if (feedBaseKey(curFk) === 'twitter') updateXbarStat(view, pending.items.length, zh);
        renderColumnFeed(view, curCol, pending.items, pending.emptyOverride, pending.newKeys, curChain);
        continue;
      }
      const patch = view._pendingRowPatch;
      if (!patch) continue;
      view._pendingRowPatch = null;
      const curCol = colsById.get(view.id);
      if (!curCol || curCol.collapsed) continue;
      const curFk = feedKeyForCol(curCol);
      const curChain = resolveColChain(curCol);
      if (curFk !== patch.feedKey) continue;
      if (feedBaseKey(curFk) !== 'twitter' && curChain !== patch.targetChain) continue;
      const scope = cacheId(curChain, curFk);
      const tokSort = TOKEN_FEEDS.has(curCol.active) ? cleanColTokSort(curCol.tokSort) : null;
      if (view.streamScope !== scope || !view.list?.children?.length || (tokSort && tokSort.dir !== 'none')) {
        renderColumnFeed(view, curCol, patch.items, '', [], curChain);
        continue;
      }
      const patchByKey = new Map();
      for (const it of patch.items) {
        const info = parseTokenHrefInfo(it?.href || '', curChain);
        const ck = info.key || '';
        const wk = info.normAddr ? ('*:' + info.normAddr) : '';
        if ((ck && patch.touchedKeys.has(ck)) || (wk && patch.touchedKeys.has(wk))) {
          if (ck) patchByKey.set(ck, it);
          if (wk) patchByKey.set(wk, it);
        }
      }
      if (patchByKey.size > 0) {
        const activePeriod = tokSort ? tokSort.period : '24h';
        const isFavPatch = curCol.active === 'fav';
        const isManualPatch = !tokSort || tokSort.dir === 'none';
        const isTrackPatch = curFk === 'track';
        const nodes = [...(view.list.children || [])];
        for (let i = 0; i < nodes.length; i++) {
          const node = nodes[i];
          if (!node?.dataset?.xxsbItemId) continue;
          const href = node._xxItem?.href || node.getAttribute?.('href') || node.href || '';
          const info = parseTokenHrefInfo(href, curChain);
          const updated = (info.key && patchByKey.get(info.key)) || (info.normAddr && patchByKey.get('*:' + info.normAddr));
          if (!updated) continue;
          if (isTrackPatch && node.dataset.xxsbKind === 'track' && node._xxItem) {
            const nextTr = Number.isFinite(updated.pct24hNum)
              ? { ...node._xxItem, pct24hNum: updated.pct24hNum, pct24h: updated.pct24h }
              : node._xxItem;
            node._xxItem = nextTr;
            syncTrack24hBadge(node.querySelector('.sb-tr-trade'), nextTr);
          } else {
            updateExistingCard(node, updated, zh, curPath, curCol.active, activePeriod, nowMs, isFavPatch && i === 0 && isManualPatch);
          }
        }
      }
      const list = filterCacheScopeItems(patch.items, curChain, curFk);
      const track24hOn = currentOpts?.trackToken24h !== false;
      const track24hSig = (curFk === 'track' && track24hOn && list.length)
        ? list.map(it => resolveTrackItem24h(it)?.text || '')
        : null;
      const favNotesSig = curCol.active === 'fav' ? list.map(it => getFavNoteForItem(it, curChain)) : null;
      view.lastSig = JSON.stringify([scope, tokSort ? tokSort.period : '24h', tokSort?.dir || 'none', list, newTab, currentLang, '', track24hOn, track24hSig, favNotesSig]);
    }
  }

  function scheduleViewFlush() {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (rafFlushId || rafFallbackTimer) return;
    if (typeof requestAnimationFrame === 'function') {
      rafFlushId = requestAnimationFrame(flushPendingViewRenders);
      if (typeof setTimeout === 'function') {
        rafFallbackTimer = setTimeout(() => {
          if (typeof document !== 'undefined' && document.hidden) {
            cancelPendingViewFlush();
            return;
          }
          flushPendingViewRenders();
        }, 150);
        if (typeof rafFallbackTimer?.unref === 'function') rafFallbackTimer.unref();
      }
    } else {
      flushPendingViewRenders();
    }
  }

  function stopAgeTimer() {
    if (ageClock) {
      clearInterval(ageClock);
      ageClock = 0;
    }
  }

  function ensureAgeTimer() {
    if (typeof document !== 'undefined' && document.hidden) {
      stopAgeTimer();
      return;
    }
    if (!ageClock && typeof setInterval === 'function') {
      ageClock = setInterval(() => {
        if (!dock || !dock.isConnected || (typeof document !== 'undefined' && document.hidden)) {
          if (typeof document !== 'undefined' && document.hidden) stopAgeTimer();
          return;
        }
        refreshVisibleRelativeAges();
      }, AGE_REFRESH_MS);
    }
  }

  function stopTimer() {
    clearInterval(clock);
    clock = 0;
    pollRate = 0;
  }

  function setTimer(ms) {
    if (typeof document !== 'undefined' && document.hidden) {
      stopTimer();
      stopAgeTimer();
      return;
    }
    ensureAgeTimer();
    if (clock && pollRate === ms) return;
    stopTimer();
    pollRate = ms;
    clock = setInterval(pollAll, ms);
  }

  function startBurstPolling(durationMs = 2500) {
    burstUntil = Math.max(burstUntil, Date.now() + durationMs);
    if (typeof document === 'undefined' || !document.hidden) {
      setTimer(120);
    }
  }

  function feedNormUrl(feedKey, chain = activeChain) {
    const base = feedBaseKey(feedKey);
    const feed = FEEDS[base];
    const effCh = resolveFrameChain(feedKey, chain);
    if (!feed || feed.localOnly) return '';
    if (base !== 'twitter' && !effCh) return '';
    return normalizeFeedUrl(feed.buildUrl(effCh || 'sol'));
  }

  function getFrameForFeed(feedKey, chain = activeChain) {
    const norm = feedNormUrl(feedKey, chain);
    return norm ? (frames.get(norm) || null) : null;
  }

  function hasFrameForFeed(feedKey, chain = activeChain) {
    const f = getFrameForFeed(feedKey, chain);
    return Boolean(f && (!f.parentElement || f.isConnected !== false));
  }

  function destroyFrames(preserveTwitter = false) {
    stopTimer();
    if (!preserveTwitter) {
      stopAgeTimer();
      clearPrewarmTimers();
    }
    cancelPendingViewFlush();
    if (!preserveTwitter) burstUntil = 0;
    for (const [normUrl, f] of [...frames.entries()]) {
      if (preserveTwitter && String(f?.dataset?.xxsbFrame || '').startsWith('twitter')) continue;
      detachFeederObserver(normUrl);
      f.remove();
      frames.delete(normUrl);
      frameState.delete(normUrl);
    }
    if (typeof document?.querySelectorAll === 'function') {
      for (const stray of document.querySelectorAll('iframe[data-xxsb-frame]') || []) {
        if (preserveTwitter && String(stray?.dataset?.xxsbFrame || '').startsWith('twitter')) continue;
        const u = normalizeFeedUrl(stray.getAttribute?.('src') || stray.src || '');
        if (u) detachFeederObserver(u);
        stray.remove();
      }
    }
    if (!preserveTwitter) {
      feedEmptyMsg.clear();
      loadingFeeds.clear();
      feedTries.clear();
      tapFreshAt.clear();
      for (const [k, st] of feedMoreState.entries()) {
        st.loading = false;
        st.phase = 'idle';
        st.feederOffset = 0;
        st.exhausted = false;
        if (!memCache.get(k)?.length) feedMoreState.delete(k);
      }
    } else {
      for (const fk of [...feedEmptyMsg.keys()]) if (!String(fk).includes(':twitter') && !String(fk).startsWith('twitter')) feedEmptyMsg.delete(fk);
      for (const fk of [...loadingFeeds]) if (!String(fk).includes(':twitter') && !String(fk).startsWith('twitter')) loadingFeeds.delete(fk);
      for (const fk of [...feedTries.keys()]) if (!String(fk).includes(':twitter') && !String(fk).startsWith('twitter')) feedTries.delete(fk);
      for (const k of [...tapFreshAt.keys()]) if (!String(k).includes(':twitter') && !String(k).startsWith('twitter')) tapFreshAt.delete(k);
      for (const [k, st] of feedMoreState.entries()) {
        if (!String(k).includes(':twitter')) {
          st.loading = false;
          st.phase = 'idle';
          st.feederOffset = 0;
          st.exhausted = false;
          if (!memCache.get(k)?.length) feedMoreState.delete(k);
        }
      }
    }
  }

  function pruneUnusedFrames(cols = getCols()) {
    const now = Date.now();
    const visibleCols = cols.filter(c => !c.collapsed);
    if (!visibleCols.length) {
      for (const [normUrl, frame] of [...frames.entries()]) {
        detachFeederObserver(normUrl);
        frame?.remove();
        frames.delete(normUrl);
        frameState.delete(normUrl);
      }
      if (typeof document?.querySelectorAll === 'function') {
        for (const el of document.querySelectorAll('iframe[data-xxsb-frame]') || []) el.remove();
      }
      return new Set();
    }

    const requiredUrls = new Set();
    for (const c of visibleCols) {
      const fk = feedKeyForCol(c);
      const base = feedBaseKey(fk);
      const feed = FEEDS[base];
      if (!feed || feed.localOnly) continue;
      const colChain = resolveColChain(c);
      if (isGmgnApiManaged(fk, colChain) && !hasFrameForFeed(fk, resolveFrameChain(fk, colChain))) continue;
      const tKey = cacheId(colChain, fk);
      const stMore = feedMoreState.get(tKey);
      if (fk === 'track' && !stMore?.loading && canUseMainDocTrack(colChain)) {
        if (isTapFresh(tKey)) {
          if (!hasFrameForFeed(fk, resolveFrameChain(fk, colChain))) continue;
        } else if (readTrack(document, colChain).length > 0) {
          continue;
        }
      }
      const frameChain = resolveFrameChain(fk, colChain);
      const norm = feedNormUrl(fk, frameChain);
      if (norm) requiredUrls.add(norm);
    }

    for (const normUrl of requiredUrls) {
      const st = frameState.get(normUrl);
      if (st) st.lastUsedAt = now;
    }

    const warmCandidates = [];
    for (const [normUrl, frame] of [...frames.entries()]) {
      if (requiredUrls.has(normUrl)) continue;
      if (!frame || frame.isConnected === false) {
        detachFeederObserver(normUrl);
        frame?.remove?.();
        frames.delete(normUrl);
        frameState.delete(normUrl);
        continue;
      }
      const wFk = frame.dataset?.xxsbFrame || '';
      const wChain = wFk.startsWith('twitter') ? '' : (frame.dataset?.xxsbChain || activeChain);
      if (wFk && isGmgnApiManaged(wFk, wChain) && (gmgnApiLastFetchAt.get(cacheId(wChain, wFk)) || 0) > 0) {
        detachFeederObserver(normUrl);
        frame.remove();
        frames.delete(normUrl);
        frameState.delete(normUrl);
        continue;
      }
      const st = frameState.get(normUrl);
      const lastUsedAt = st?.lastUsedAt || st?.readyAt || st?.switchedSubAt || 0;
      if (now - lastUsedAt > WARM_FRAME_TTL_MS) {
        detachFeederObserver(normUrl);
        frame.remove();
        frames.delete(normUrl);
        frameState.delete(normUrl);
      } else {
        warmCandidates.push({ normUrl, frame, lastUsedAt });
      }
    }

    warmCandidates.sort((a, b) => b.lastUsedAt - a.lastUsedAt);
    const warmKeepUrls = new Set();
    for (let i = 0; i < warmCandidates.length; i++) {
      const cand = warmCandidates[i];
      if (i < WARM_FRAME_MAX) {
        warmKeepUrls.add(cand.normUrl);
      } else {
        detachFeederObserver(cand.normUrl);
        cand.frame?.remove();
        frames.delete(cand.normUrl);
        frameState.delete(cand.normUrl);
      }
    }

    if (typeof document?.querySelectorAll === 'function') {
      const seenDomUrls = new Set();
      for (const el of document.querySelectorAll('iframe[data-xxsb-frame]') || []) {
        const u = normalizeFeedUrl(el.getAttribute?.('src') || el.src || '');
        const keep = Boolean(u && (requiredUrls.has(u) || warmKeepUrls.has(u)));
        if (!keep || seenDomUrls.has(u)) {
          if (u && !keep) detachFeederObserver(u);
          el.remove();
        } else {
          seenDomUrls.add(u);
          if (!frames.has(u)) frames.set(u, el);
        }
      }
    }
    return requiredUrls;
  }

  function syncMonitorNativePeriod(period, targetChain = activeChain) {
    const p = SORT_PERIODS.includes(period) ? period : '24h';
    const effChain = normChainSlug(targetChain) || activeChain;
    const frame = getFrameForFeed('monitor', effChain);
    let doc = null;
    try { doc = frame?.contentDocument || null; } catch { doc = null; }
    if (!doc?.querySelector) return false;
    const tagBtn = doc.querySelector(`[data-testid="filter-tag-${p}"]`);
    if (!tagBtn || detectMonitorActivePeriod(doc) === p) return false;
    const norm = feedNormUrl('monitor', effChain);
    const st = norm ? frameState.get(norm) : null;
    const now = Date.now();
    if (st && st.lastMonPeriod === p && now - (st.lastMonPeriodAt || 0) < 1200) return false;
    if (st) {
      st.lastMonPeriod = p;
      st.lastMonPeriodAt = now;
    }
    activateElementInDoc(tagBtn, doc);
    requestMainMetricsSync(true);
    return true;
  }

  const MAIN_OWN_MUT_SEL = '[data-xxsb-dock], [data-xxsb], [data-xxsb-frame], [data-xxw-view], [data-xx-part], [data-xx-header-24h]';
  let mainDocObserver = null;
  let mainDocSyncTimer = 0;

  function isOwnGmgnMutRecord(r) {
    if (!r) return false;
    const isOwn = n => Boolean(n && n.nodeType === 1 && (n.matches?.(MAIN_OWN_MUT_SEL) || n.closest?.(MAIN_OWN_MUT_SEL)));
    if (isOwn(r.target)) return true;
    for (const n of r.addedNodes || []) { if (isOwn(n)) return true; }
    for (const n of r.removedNodes || []) { if (isOwn(n)) return true; }
    return false;
  }

  function syncFromGmgnMainDoc() {
    if (typeof document === 'undefined' || document.hidden || isSiteDisabled() || !dock || !dock.isConnected) return;
    requestMainMetricsSync(false);
    const cols = getCols();
    const zh = isZh();
    for (const t of collectActiveTargets(cols)) {
      const { feedKey, base, targetChain } = t;
      const scopeChain = resolveScopeChainForCache(targetChain, feedKey);
      if (feedKey === 'track' && canUseMainDocTrack(targetChain)) {
        if (isTapFresh(cacheId(targetChain, feedKey))) continue;
        const live = filterCacheScopeItems(readTrack(document, targetChain), targetChain, feedKey);
        if (live.length) {
          const prev = getCache(targetChain, feedKey) || [];
          const { items: merged, newKeys } = mergeStreamItems(prev, live, cacheCapForFeed(feedKey), scopeChain ? { chain: scopeChain } : null);
          saveCache(targetChain, feedKey, merged);
          syncViewsForFeed(targetChain, feedKey, merged, '', newKeys);
        }
      } else if (feedKey !== 'track' && canUseMainDocFeed(feedKey, targetChain)) {
        if (isTapFresh(cacheId(targetChain, feedKey))) continue;
        const feed = FEEDS[base];
        const live = feed
          ? filterCacheScopeItems(feed.read(document, targetChain || activeChain), targetChain, feedKey)
          : [];
        const safeLive = base === 'fav' ? filterFavTombstones(live, targetChain) : live;
        if (safeLive.length) {
          let finalItems = safeLive;
          let newKeys = [];
          if (base === 'twitter') {
            const prev = getCache(targetChain, feedKey) || [];
            const merged = mergeStreamItems(prev, safeLive, cacheCapForFeed(feedKey), null);
            finalItems = merged.items;
            newKeys = merged.newKeys;
          } else {
            const prevFav = base === 'fav' ? (getCache(targetChain, feedKey) || []) : [];
            if (base === 'fav' && prevFav.length > safeLive.length && !hasRecentFavMutation(targetChain)) {
              finalItems = mergePartialFavUpdates(prevFav, safeLive, targetChain);
            } else {
              finalItems = safeLive.slice(0, base === 'monitor' ? 48 : 60);
            }
          }
          saveCache(targetChain, feedKey, finalItems);
          syncViewsForFeed(targetChain, feedKey, finalItems, '', newKeys);
        }
      } else if (FEEDS[base]?.localOnly) {
        const live = filterCacheScopeItems(FEEDS[base].read(document, targetChain), targetChain, feedKey);
        if (live.length) {
          saveCache(targetChain, feedKey, live);
          syncViewsForFeed(targetChain, feedKey, live);
        }
      }
    }
    void zh;
  }

  function ensureMainDocObserver() {
    if (isSiteDisabled() || mainDocObserver || typeof MutationObserver !== 'function' || typeof document === 'undefined') return;
    const root = document.body || document.querySelector?.('main');
    if (!root) return;
    mainDocObserver = new MutationObserver(records => {
      if (document.hidden || isSiteDisabled() || !dock || !dock.isConnected) return;
      if (Array.isArray(records) && records.length > 0 && records.every(isOwnGmgnMutRecord)) return;
      if (mainDocSyncTimer) return;
      mainDocSyncTimer = setTimeout(() => {
        mainDocSyncTimer = 0;
        if (!isSiteDisabled()) syncFromGmgnMainDoc();
      }, 32);
      if (typeof mainDocSyncTimer?.unref === 'function') mainDocSyncTimer.unref();
    });
    try {
      mainDocObserver.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-xx-metrics'] });
    } catch {}
  }

  function unmount(fullDisable = false) {
    closeAllChainMenus();
    closeAllTrDrawers();
    clearPrewarmTimers();
    cancelGmgnNativePoll();
    if (metricsEmitTimer) { clearTimeout(metricsEmitTimer); metricsEmitTimer = 0; }
    pendingMetricsEmitKeys.clear();
    if (mainDocSyncTimer) { clearTimeout(mainDocSyncTimer); mainDocSyncTimer = 0; }
    if (mainDocObserver) { try { mainDocObserver.disconnect(); } catch {} mainDocObserver = null; }
    prewarmApiLastAt = 0;
    prewarmApiLastChain = '';
    prewarmIframeLastAt = 0;
    prewarmIframeLastChain = '';
    gmgnApiInFlight.clear();
    gmgnApiLastFetchAt.clear();
    gmgnApiFallbackScopes.clear();
    gmgnApiFailCount.clear();
    destroyFrames();
    stopAgeTimer();
    if (cacheDirty) flushMemCacheNow();
    else flushLocalMetricsNow();
    dock?.remove();
    dock = null;
    colViews.clear();
    activeChain = '';
    if (fullDisable) {
      currentOpts = { ...currentOpts, enabled: false };
      try { document?.documentElement?.removeAttribute?.('data-xxyy-sidebar'); } catch {}
    }
  }

  function ensureFrameForFeed(feedKey, force = false, targetChain = activeChain) {
    const base = feedBaseKey(feedKey);
    const feed = FEEDS[base];
    const effChain = resolveFrameChain(feedKey, targetChain);
    if (!feed || feed.localOnly || (!effChain && base !== 'twitter')) return null;
    const targetHref = new URL(feed.buildUrl(effChain), location.origin).href;
    const normUrl = normalizeFeedUrl(targetHref);
    if (!normUrl) return null;
    let frame = frames.get(normUrl);
    if (!frame && typeof document?.querySelectorAll === 'function') {
      for (const el of document.querySelectorAll('iframe[data-xxsb-frame]') || []) {
        if (normalizeFeedUrl(el.getAttribute?.('src') || el.src || '') === normUrl) {
          if (!frame) {
            frame = el;
            frames.set(normUrl, frame);
          } else {
            el.remove();
          }
        }
      }
    }
    const tKey = cacheId(base === 'twitter' ? '' : effChain, feedKey);
    if (force && frame) {
      detachFeederObserver(normUrl);
      frame.remove();
      frames.delete(normUrl);
      frameState.delete(normUrl);
      feedEmptyMsg.delete(tKey);
      frame = null;
    }
    const now = Date.now();
    if (!frame) {
      frame = document.createElement('iframe');
      frame.dataset.xxsbFrame = feedKey;
      frame.dataset.xxsbChain = base === 'twitter' ? 'global' : effChain;
      frame.dataset.xxsbUrl = normUrl;
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden', 'true');
      frame.loading = 'eager';
      const frameHeight = base === 'twitter' ? 3200 : 4800;
      frame.style.cssText = 'position:fixed;left:0;top:0;width:1400px;height:' + frameHeight + 'px;border:0;pointer-events:none;opacity:0;z-index:-2147483647';
      frame.src = targetHref;
      frame.addEventListener?.('load', () => {
        attachFeederObserver(normUrl, frame);
        requestMainMetricsSync(true);
        if (!document.hidden && dock?.isConnected) {
          startBurstPolling(1500);
          pollAll();
        }
      });
      document.body.append(frame);
      attachFeederObserver(normUrl, frame);
      frames.set(normUrl, frame);
      frameState.set(normUrl, {
        phase: 'init', clicks: 0, clickedAt: 0, readyAt: 0, preSig: '',
        currentSubKey: feedKey, switchedSubAt: now, lastUsedAt: now, reloadedAt: 0, chainReloads: 0
      });
    } else {
      frame.dataset.xxsbFrame = feedKey;
      frame.dataset.xxsbChain = base === 'twitter' ? 'global' : effChain;
      frame.dataset.xxsbUrl = normUrl;
      const st = frameState.get(normUrl);
      if (st) st.lastUsedAt = now;
    }
    return frame;
  }

  function applyGmgnApiFeedResult(feedKey, targetChain, res, opts = {}) {
    const base = feedBaseKey(feedKey);
    const normTarget = base === 'twitter' ? '' : normChainSlug(targetChain);
    const tKey = cacheId(normTarget, feedKey);
    const isPrewarm = Boolean(opts?.prewarm);
    const immediate = Boolean(opts?.immediate);
    if (!isPrewarm && (!dock || !dock.isConnected)) {
      loadingFeeds.delete(tKey);
      return;
    }
    if (res && res.ok) {
      loadingFeeds.delete(tKey);
      feedTries.set(tKey, 0);
      const rawItems = Array.isArray(res.items) ? res.items : [];
      if (rawItems.length) {
        feedEmptyMsg.delete(tKey);
        if (base === 'twitter') {
          const prev = getCache(normTarget, feedKey) || [];
          const { items: merged, newKeys } = mergeStreamItems(prev, rawItems, cacheCapForFeed(feedKey), null);
          saveCache(normTarget, feedKey, merged);
          if (!isPrewarm) syncViewsForFeed(normTarget, feedKey, merged, '', newKeys, immediate);
        } else {
          const finalItems = overlayGmgnLiveWsTicks(filterCacheScopeItems(rawItems, normTarget, feedKey).slice(0, 60), normTarget);
          saveCache(normTarget, feedKey, finalItems);
          if (!isPrewarm) syncViewsForFeed(normTarget, feedKey, finalItems, '', [], immediate);
        }
      } else if (!isPrewarm) {
        const cached = getCache(normTarget, feedKey);
        if (cached?.length && !opts?.force) {
          syncViewsForFeed(normTarget, feedKey, cached, '', [], immediate);
        } else {
          const msg = feedKey === 'twitter_all'
            ? (isZh() ? '「精选动态」暂无内容' : 'No tweets in "Featured" yet')
            : '';
          if (msg) feedEmptyMsg.set(tKey, msg);
          syncViewsForFeed(normTarget, feedKey, [], msg, [], immediate);
        }
      }
      if (!isPrewarm && dock?.isConnected) {
        pruneUnusedFrames(getCols());
      }
      return;
    }

    markGmgnApiFallback(tKey);
    const failCount = (gmgnApiFailCount.get(tKey) || 0) + 1;
    gmgnApiFailCount.set(tKey, failCount);
    if (isPrewarm) return;
    if (!dock || !dock.isConnected || isSiteDisabled()) {
      loadingFeeds.delete(tKey);
      return;
    }
    const stillActive = collectActiveTargets(getCols()).some(t => t.key === tKey);
    if (!stillActive) {
      loadingFeeds.delete(tKey);
      return;
    }
    const canLazyFallbackFrame = (Boolean(opts?.force) || failCount >= 2)
      && frames.size < 1
      && (typeof document === 'undefined' || !document.readyState || document.readyState === 'complete')
      && !canUseMainDocFeed(feedKey, normTarget);
    if (canLazyFallbackFrame) {
      const frameChain = resolveFrameChain(feedKey, normTarget);
      ensureFrameForFeed(feedKey, Boolean(opts?.force), frameChain);
      startBurstPolling(2500);
      pollAll();
      return;
    }
    loadingFeeds.delete(tKey);
    const cachedWait = getCache(normTarget, feedKey);
    if (cachedWait?.length) syncViewsForFeed(normTarget, feedKey, cachedWait, '', [], immediate);
    else syncViewsForFeed(normTarget, feedKey, [], feedEmptyMsg.get(tKey) || '', [], immediate);
  }

  function triggerFeedLoad(feedKey, force = false, targetChain = activeChain) {
    const base = feedBaseKey(feedKey);
    const feed = FEEDS[base];
    if (!feed) return;
    const normTarget = normChainSlug(targetChain);
    if (!normTarget && !feed.localOnly && base !== 'twitter' && feedKey !== 'track') return;
    const tKey = cacheId(normTarget, feedKey);
    const scopeChain = resolveScopeChainForCache(normTarget, feedKey);
    feedTries.set(tKey, 0);
    loadingFeeds.add(tKey);
    let hasCached = false;
    if (force) {
      clearGmgnApiFallback(tKey);
      gmgnApiLastFetchAt.delete(tKey);
      feedMoreState.delete(tKey);
      feedEmptyMsg.delete(tKey);
      tapFreshAt.delete(tKey);
      clearCache(normTarget, feedKey);
      for (const col of getCols()) {
        if (feedKeyForCol(col) !== feedKey) continue;
        if (base !== 'twitter' && resolveColChain(col) !== normTarget) continue;
        const view = colViews.get(col.id);
        if (!view) continue;
        view._pendingRender = null;
        view._pendingRowPatch = null;
        view.lastSig = '';
        view.streamScope = '';
        view.unreadCount = 0;
        if (view.newPill) view.newPill.hidden = true;
        view.aside.dataset.xxsbLoading = 'true';
      }
    } else {
      const cached = getCache(normTarget, feedKey);
      if (cached?.length) {
        hasCached = true;
        syncViewsForFeed(normTarget, feedKey, cached, '', [], true);
      }
    }

    if (feed.localOnly) {
      const live = filterCacheScopeItems(feed.read(document, normTarget), normTarget, feedKey);
      loadingFeeds.delete(tKey);
      if (live.length) {
        feedEmptyMsg.delete(tKey);
        saveCache(normTarget, feedKey, live);
        syncViewsForFeed(normTarget, feedKey, live, '', [], true);
      } else {
        const cached = getCache(normTarget, feedKey);
        if (cached?.length) {
          syncViewsForFeed(normTarget, feedKey, cached, '', [], true);
        } else {
          const msg = isZh() ? '暂无最近浏览记录' : 'No recent tokens yet';
          feedEmptyMsg.set(tKey, msg);
          syncViewsForFeed(normTarget, feedKey, [], msg, [], true);
        }
      }
      startBurstPolling(2500);
      return;
    }

    if (feedKey === 'track' && !force && !isTapFresh(tKey) && canUseMainDocTrack(normTarget)) {
      const live = filterCacheScopeItems(readTrack(document, normTarget), normTarget, feedKey);
      if (live.length) {
        const prev = getCache(normTarget, feedKey) || [];
        const { items: merged, newKeys } = mergeStreamItems(prev, live, cacheCapForFeed(feedKey), scopeChain ? { chain: scopeChain } : null);
        saveCache(normTarget, feedKey, merged);
        loadingFeeds.delete(tKey);
        syncViewsForFeed(normTarget, feedKey, merged, '', newKeys, true);
        if (!clock) setTimer(1600);
        return;
      }
    }

    if (feedKey !== 'track' && !force && !isTapFresh(tKey) && canUseMainDocFeed(feedKey, normTarget)) {
      const rawLive = filterCacheScopeItems(feed.read(document, normTarget || activeChain), normTarget, feedKey);
      const live = base === 'fav' ? filterFavTombstones(rawLive, normTarget) : rawLive;
      if (live.length) {
        let finalItems = live;
        let newKeys = [];
        if (base === 'twitter') {
          const prev = getCache(normTarget, feedKey) || [];
          const merged = mergeStreamItems(prev, live, cacheCapForFeed(feedKey), null);
          finalItems = merged.items;
          newKeys = merged.newKeys;
        } else {
          const prevFav = base === 'fav' ? (getCache(normTarget, feedKey) || []) : [];
          if (base === 'fav' && prevFav.length > live.length && !hasRecentFavMutation(normTarget)) {
            finalItems = mergePartialFavUpdates(prevFav, live, normTarget);
          } else {
            finalItems = live.slice(0, base === 'monitor' ? 48 : 60);
          }
        }
        saveCache(normTarget, feedKey, finalItems);
        loadingFeeds.delete(tKey);
        syncViewsForFeed(normTarget, feedKey, finalItems, '', newKeys, true);
        if (!clock) setTimer(1600);
        return;
      }
    }

    if (isGmgnApiManaged(feedKey, normTarget)) {
      if (!force && !hasCached) {
        syncViewsForFeed(normTarget, feedKey, [], '', [], true);
      }
      fetchGmgnFeedViaApi(feedKey, normTarget, { force }).then(res => {
        applyGmgnApiFeedResult(feedKey, normTarget, res, { force, immediate: true });
      }).catch(() => {
        applyGmgnApiFeedResult(feedKey, normTarget, { ok: false, fallback: true, reason: 'exception' }, { force, immediate: true });
      });
      if (!clock) setTimer(1600);
      return;
    }

    loadingFeeds.delete(tKey);
    if (!force && !hasCached) {
      syncViewsForFeed(normTarget, feedKey, [], feedEmptyMsg.get(tKey) || '', [], true);
    }
    if (!clock) setTimer(1600);
  }

  function syncViewsForFeed(targetChain, feedKey, items, emptyOverride = '', newKeys = [], immediate = false) {
    const cols = getCols();
    const zh = isZh();
    const isTw = feedBaseKey(feedKey) === 'twitter';
    const normTarget = normChainSlug(targetChain);
    const tKey = cacheId(normTarget, feedKey);
    const isLoading = loadingFeeds.has(tKey);
    let queued = false;
    for (const col of cols) {
      if (col.collapsed || feedKeyForCol(col) !== feedKey) continue;
      if (!isTw && resolveColChain(col) !== normTarget) continue;
      const view = colViews.get(col.id);
      if (!view) continue;
      if (isLoading) view.aside.dataset.xxsbLoading = 'true';
      else view.aside.removeAttribute('data-xxsb-loading');
      if (immediate) {
        view._pendingRender = null;
        view._pendingRowPatch = null;
        if (isTw) updateXbarStat(view, items.length, zh);
        renderColumnFeed(view, col, items, emptyOverride, newKeys, normTarget);
      } else {
        view._pendingRowPatch = null;
        view._pendingRender = { feedKey, targetChain: normTarget, items, emptyOverride, newKeys };
        queued = true;
      }
    }
    if (queued) scheduleViewFlush();
  }

  function syncTouchedRowsForFeed(targetChain, feedKey, items, touchedKeys) {
    if (!touchedKeys || !touchedKeys.size) return;
    const cols = getCols();
    const isTw = feedBaseKey(feedKey) === 'twitter';
    const normTarget = normChainSlug(targetChain);
    const scope = cacheId(normTarget, feedKey);
    const isLoading = loadingFeeds.has(scope);
    let queued = false;
    for (const col of cols) {
      if (col.collapsed || feedKeyForCol(col) !== feedKey) continue;
      if (!isTw && resolveColChain(col) !== normTarget) continue;
      const view = colViews.get(col.id);
      if (!view) continue;
      if (isLoading) view.aside.dataset.xxsbLoading = 'true';
      else view.aside.removeAttribute('data-xxsb-loading');
      if (view._pendingRender) {
        view._pendingRender.items = items;
        queued = true;
        continue;
      }
      const isUnsorted = !TOKEN_FEEDS.has(col.active) || cleanColTokSort(col.tokSort).dir === 'none';
      if (view.streamScope === scope && view.list?.children?.length && isUnsorted) {
        const mergedKeys = view._pendingRowPatch?.touchedKeys ? new Set(view._pendingRowPatch.touchedKeys) : new Set();
        for (const tk of touchedKeys) mergedKeys.add(tk);
        view._pendingRowPatch = { feedKey, targetChain: normTarget, items, touchedKeys: mergedKeys };
        queued = true;
      } else {
        view._pendingRowPatch = null;
        view._pendingRender = { feedKey, targetChain: normTarget, items, emptyOverride: '', newKeys: [] };
        queued = true;
      }
    }
    if (queued) scheduleViewFlush();
  }

  function collectActiveTargets(cols = getCols()) {
    const map = new Map();
    for (const c of cols) {
      if (c.collapsed) continue;
      const fk = feedKeyForCol(c);
      const base = feedBaseKey(fk);
      const targetChain = resolveColChain(c);
      const key = cacheId(targetChain, fk);
      if (!map.has(key)) {
        map.set(key, { key, feedKey: fk, base, targetChain });
      }
    }
    return [...map.values()];
  }

  function resolveTabScope(doc, tab, fallbackScope) {
    if (fallbackScope) return fallbackScope;
    const panelId = tab?.getAttribute?.('aria-controls');
    if (panelId) {
      try {
        const panel = doc.getElementById?.(panelId);
        if (panel && isNodeVisible(panel)) {
          const inHeader = panel.closest?.('[data-sentry-component="XSniperHeaderTab"], [data-sentry-component="FloatWindowHeader"], [data-sentry-component="XSniperHeaderView"]');
          const hasFeedOrEmpty = Boolean(panel.querySelector?.('[data-sentry-component="XItemCard"], [data-sentry-component="XItemCardComponent"], [data-sentry-component="XNoFollowView"], [data-sentry-component="EmptyMessageView"], [data-testid="virtuoso-item-list"], article, [role="article"], [data-recycler-key]'));
          const hasText = Boolean(compact(panel.textContent));
          if (!inHeader && (hasFeedOrEmpty || hasText)) return panel;
        }
      } catch {}
    }
    return getXRoot(doc) || doc;
  }

  function cardsSignature(root, readFn, chain) {
    const sample = readFn(root, chain).slice(0, 6);
    return sample.map(it => (it.handle || '') + '|' + (it.body || '').slice(0, 40) + '|' + (it.ago || '')).join('\n');
  }

  function isDocStillLoading(scope) {
    if (!scope) return true;
    const rs = scope.readyState;
    if (rs && rs !== 'complete' && rs !== 'interactive') return true;
    const root = scope.querySelector?.('main') || scope.body || scope;
    if (!root?.querySelectorAll) return false;
    for (const el of root.querySelectorAll('[aria-busy="true"], .ant-spin-spinning, .g-loading, [data-testid*="loading" i], [data-sentry-component*="Skeleton" i], [data-sentry-component*="Loading" i]') || []) {
      if (isNodeVisible(el)) return true;
    }
    return false;
  }

  function hasExplicitEmptyState(scope) {
    const xRoot = getXRoot(scope);
    const root = xRoot || scope?.querySelector?.('main') || scope?.body || scope;
    for (const emptyEl of root?.querySelectorAll?.('[data-sentry-component="XNoFollowView"], [data-sentry-component="EmptyMessageView"]') || []) {
      if (isNodeVisible(emptyEl)) return true;
    }
    for (const el of root?.querySelectorAll?.('div, p, span') || []) {
      if (!isNodeVisible(el)) continue;
      const t = compact(el.innerText || el.textContent);
      if (t.length > 0 && t.length <= 64 && /^(?:暂无数据|暂无动态|暂无关注|暂无内容|未关注|请先登录|登录后查看|No\s*data|No\s*tweets|Empty|Nothing\s*here)/i.test(t)) {
        return true;
      }
    }
    return false;
  }

  function hasWatchlistEmptyState(scope) {
    const root = scope?.querySelector?.('main') || scope?.body || scope;
    if (!root) return false;
    const wlNodes = [...(root.querySelectorAll?.('[data-sentry-component="NewWatchlist"]') || [])];
    if (root.matches?.('[data-sentry-component="NewWatchlist"]')) wlNodes.unshift(root);
    for (const wl of wlNodes) {
      if (!isNodeVisible(wl)) continue;
      if (wl.querySelector?.('a[href*="/token/"]')) continue;
      const t = compact(wl.innerText || wl.textContent);
      if (/(?:暂无数据|暂无收藏|暂无内容|No\s*data|No\s*watchlisted|Empty)/i.test(t)) {
        return true;
      }
    }
    return false;
  }

  function isFavConfirmedEmpty(scope, tries = 0, doc = null) {
    const checkDoc = doc || scope;
    if (checkDoc?.readyState && checkDoc.readyState !== 'complete') return false;
    if (isDocStillLoading(checkDoc) || isDocStillLoading(scope)) return false;
    const n = Number(tries) || 0;
    if (n >= 2 && hasWatchlistEmptyState(scope || checkDoc)) return true;
    if (n < 4) return false;
    return hasExplicitEmptyState(scope || checkDoc);
  }

  function resolveTwitterScopeQuick(doc, feedKey) {
    const ctl = findXTrackerControl(doc);
    if (feedKey === 'twitter_mine') {
      const targetPairs = ctl.pairs.filter(p => p.mineTab);
      return resolveTabScope(doc, targetPairs[0]?.mineTab, ctl.mineScope);
    }
    if (feedKey === 'twitter_rec') {
      const targetPairs = ctl.pairs.filter(p => p.recTab);
      return resolveTabScope(doc, targetPairs[0]?.recTab, null);
    }
    const allPairs = ctl.pairs.filter(p => p.allTab);
    return resolveTabScope(doc, allPairs[0]?.allTab, ctl.allScope);
  }

  function tryScrollFeederForMore(frame, feedKey, targetChain, stMore, resolvedScope = null) {
    if (!frame || !stMore) return false;
    const base = feedBaseKey(feedKey);
    const feed = FEEDS[base];
    if (!feed || feed.localOnly) return false;
    let doc = null;
    try { doc = frame.contentDocument; } catch { doc = null; }
    const readyLoc = doc && doc.location && doc.location.pathname === feed.path && feed.matchQuery(doc.location.search || '');
    if (!readyLoc) return false;

    const frameChain = resolveFrameChain(feedKey, targetChain);
    const normUrl = feedNormUrl(feedKey, frameChain);
    const st = normUrl ? frameState.get(normUrl) : null;
    if (feedKey === 'track' && st && st.phase !== 'ready') return false;
    if (base === 'twitter' && (!st || st.phase !== 'ready' || (st.currentSubKey && st.currentSubKey !== feedKey))) return false;

    const scopeRoot = resolvedScope || (base === 'twitter' ? (resolveTwitterScopeQuick(doc, feedKey) || doc) : doc);
    const scroller = findFeedScroller(doc, scopeRoot);
    if (!scroller) {
      if (Date.now() - (stMore.startedAt || 0) < 1500) return false;
      stMore.preScrollHeight = 0;
      stMore.targetTop = 0;
      stMore.scrolledAt = Date.now();
      stMore.readAttempts = 0;
      stMore.phase = 'waiting_rows';
      return true;
    }

    stMore.preScrollHeight = Number(scroller.scrollHeight) || 0;
    const res = scrollFeederStep(scroller, 0.9, stMore.feederOffset || 0);
    stMore.targetTop = res.targetTop;
    stMore.scrolledAt = Date.now();
    stMore.readAttempts = 0;
    stMore.phase = 'waiting_rows';
    startBurstPolling(2000);
    return true;
  }

  function requestFeedLoadMore(col, view = null) {
    if (!col) return false;
    const fk = feedKeyForCol(col);
    const base = feedBaseKey(fk);
    const feed = FEEDS[base];
    if (!feed || feed.localOnly) return false;
    const normTarget = resolveColChain(col);
    if (!normTarget && base !== 'twitter' && fk !== 'track') return false;
    const tKey = cacheId(normTarget, fk);
    const stMore = getFeedMoreState(tKey);
    if (stMore.loading || stMore.exhausted) return false;

    const curItems = getCache(normTarget, fk) || [];
    const maxCap = cacheCapForFeed(fk, true);
    if (curItems.length >= maxCap) {
      stMore.exhausted = true;
      syncMoreFooterForTarget(normTarget, fk);
      return false;
    }

    if (isGmgnApiManaged(fk, normTarget)) {
      stMore.exhausted = true;
      if (view) syncMoreFooter(view, col);
      else syncMoreFooterForTarget(normTarget, fk);
      return false;
    }

    stMore.loading = true;
    stMore.phase = 'need_scroll';
    stMore.readAttempts = 0;
    stMore.startedAt = Date.now();
    if (view) syncMoreFooter(view, col);
    else syncMoreFooterForTarget(normTarget, fk);

    const frameChain = resolveFrameChain(fk, normTarget);
    const frame = ensureFrameForFeed(fk, false, frameChain);
    tryScrollFeederForMore(frame, fk, normTarget, stMore);
    startBurstPolling(2000);
    return true;
  }

  function pollAll() {
    if (document.hidden || isSiteDisabled() || !dock || !dock.isConnected) {
      if (document.hidden || isSiteDisabled()) {
        stopTimer();
        stopAgeTimer();
      }
      return;
    }
    const routeChain = matchTokenPath(location.pathname);
    if (routeChain && activeChain && routeChain !== activeChain) {
      globalThis.xxSidebarSync(true, currentLang, currentOpts);
      return;
    }
    const cols = getCols();
    const visibleCols = cols.filter(c => !c.collapsed);
    const activeTargets = collectActiveTargets(cols);
    if (!activeTargets.length) {
      destroyFrames();
      return;
    }

    pruneUnusedFrames(cols);
    requestMainMetricsSync(false);
    const activeNormUrls = new Set();
    for (const t of activeTargets) {
      if (isGmgnApiManaged(t.feedKey, t.targetChain)) continue;
      const fChain = resolveFrameChain(t.feedKey, t.targetChain);
      const u = feedNormUrl(t.feedKey, fChain);
      if (u) activeNormUrls.add(u);
    }

    const activeTwitterSubs = activeTargets.filter(t => t.base === 'twitter').map(t => t.feedKey);
    const zh = isZh();
    let stillLoading = false;

    for (const target of activeTargets) {
      try {
      const { key: tKey, feedKey, base, targetChain } = target;
      const feed = FEEDS[base];
      if (!feed) continue;
      const scopeChain = resolveScopeChainForCache(targetChain, feedKey);

      if (feed.localOnly) {
        const live = filterCacheScopeItems(feed.read(document, targetChain), targetChain, feedKey);
        feedTries.set(tKey, 0);
        loadingFeeds.delete(tKey);
        if (live.length) {
          feedEmptyMsg.delete(tKey);
          saveCache(targetChain, feedKey, live);
          syncViewsForFeed(targetChain, feedKey, live);
        } else {
          const cached = getCache(targetChain, feedKey);
          if (cached?.length) {
            syncViewsForFeed(targetChain, feedKey, cached);
          } else {
            const msg = zh ? '暂无最近浏览记录' : 'No recent tokens yet';
            feedEmptyMsg.set(tKey, msg);
            syncViewsForFeed(targetChain, feedKey, [], msg);
          }
        }
        continue;
      }

      const stMore = feedMoreState.get(tKey);
      if (feedKey === 'track' && !stMore?.loading && canUseMainDocTrack(targetChain)) {
        if (isTapJustReceived(tKey)) {
          if (!hasFrameForFeed(feedKey, resolveFrameChain(feedKey, targetChain))) {
            feedTries.set(tKey, 0);
            loadingFeeds.delete(tKey);
            continue;
          }
        } else {
          const live = filterCacheScopeItems(readTrack(document, targetChain), targetChain, feedKey);
          if (live.length) {
            feedTries.set(tKey, 0);
            loadingFeeds.delete(tKey);
            const prev = getCache(targetChain, feedKey) || [];
            const { items: merged, newKeys } = mergeStreamItems(prev, live, cacheCapForFeed(feedKey), scopeChain ? { chain: scopeChain } : null);
            saveCache(targetChain, feedKey, merged);
            syncViewsForFeed(targetChain, feedKey, merged, '', newKeys);
            continue;
          }
        }
      }

      if (feedKey !== 'track' && !stMore?.loading && canUseMainDocFeed(feedKey, targetChain)) {
        if (isTapJustReceived(tKey)) {
          feedTries.set(tKey, 0);
          loadingFeeds.delete(tKey);
          continue;
        }
        const rawLive = filterCacheScopeItems(feed.read(document, targetChain || activeChain), targetChain, feedKey);
        const live = base === 'fav' ? filterFavTombstones(rawLive, targetChain) : rawLive;
        if (live.length) {
          feedTries.set(tKey, 0);
          loadingFeeds.delete(tKey);
          let finalItems = live;
          let newKeys = [];
          if (base === 'twitter') {
            const prev = getCache(targetChain, feedKey) || [];
            const merged = mergeStreamItems(prev, live, cacheCapForFeed(feedKey), null);
            finalItems = merged.items;
            newKeys = merged.newKeys;
          } else {
            const prevFav = base === 'fav' ? (getCache(targetChain, feedKey) || []) : [];
            if (base === 'fav' && prevFav.length > live.length && !hasRecentFavMutation(targetChain)) {
              finalItems = mergePartialFavUpdates(prevFav, live, targetChain);
            } else {
              finalItems = live.slice(0, base === 'monitor' ? 48 : 60);
            }
          }
          saveCache(targetChain, feedKey, finalItems);
          syncViewsForFeed(targetChain, feedKey, finalItems, '', newKeys);
          continue;
        }
      }

      if (isGmgnApiManaged(feedKey, targetChain) && !hasFrameForFeed(feedKey, resolveFrameChain(feedKey, targetChain))) {
        if (isTapFresh(tKey)) {
          feedTries.set(tKey, 0);
          loadingFeeds.delete(tKey);
          continue;
        }
        const refreshMs = GMGN_API_REFRESH_MS[feedKey] || 8000;
        const lastAt = gmgnApiLastFetchAt.get(tKey) || 0;
        const nowMs = Date.now();
        if (!gmgnApiInFlight.has(tKey) && (lastAt === 0 || nowMs - lastAt >= refreshMs)) {
          fetchGmgnFeedViaApi(feedKey, targetChain, {}).then(res => {
            applyGmgnApiFeedResult(feedKey, targetChain, res, { force: false, immediate: false });
          }).catch(() => {
            applyGmgnApiFeedResult(feedKey, targetChain, { ok: false, fallback: true, reason: 'exception' }, { force: false, immediate: false });
          });
        }
        if (loadingFeeds.has(tKey) && gmgnApiInFlight.has(tKey)) stillLoading = true;
        continue;
      }

      const frameChain = resolveFrameChain(feedKey, targetChain);
      const normUrl = feedNormUrl(feedKey, frameChain);
      const frame = normUrl ? (frames.get(normUrl) || null) : null;
      if (!frame) {
        loadingFeeds.delete(tKey);
        const cachedWait = getCache(targetChain, feedKey);
        if (cachedWait?.length) {
          syncViewsForFeed(targetChain, feedKey, cachedWait);
        } else {
          const waitMsg = feedEmptyMsg.get(tKey) || '';
          if (waitMsg) syncViewsForFeed(targetChain, feedKey, [], waitMsg);
        }
        continue;
      }
      let doc = null;
      try { doc = frame && frame.contentDocument; } catch { doc = null; }

      if (base === 'twitter' && doc?.location?.pathname === '/follow' && !feed.matchQuery(doc.location.search || '') && (!doc.readyState || doc.readyState === 'complete')) {
        frame.src = new URL(feed.buildUrl(frameChain), location.origin).href;
        if (normUrl) {
          frameState.set(normUrl, {
            phase: 'init', clicks: 0, clickedAt: 0, readyAt: 0, preSig: '',
            currentSubKey: feedKey, switchedSubAt: Date.now(), lastUsedAt: Date.now(), reloadedAt: Date.now(), chainReloads: 0
          });
        }
        feedTries.set(tKey, 0);
        stillLoading = true;
        continue;
      }

      let docChain = '';
      if (doc?.location?.search) {
        try {
          docChain = normChainSlug(new URLSearchParams(doc.location.search).get('chain') || '');
        } catch {}
      }
      const stCur = normUrl ? frameState.get(normUrl) : null;
      if (docChain && docChain === frameChain && stCur) stCur.chainReloads = 0;
      const allowAllRedirectFallback = Boolean(frameChain === 'all' && stCur && (stCur.chainReloads || 0) >= 1);
      const chainMismatch = Boolean(base !== 'twitter' && frameChain && docChain && docChain !== frameChain && !allowAllRedirectFallback);
      if (chainMismatch) {
        if ((!doc.readyState || doc.readyState === 'complete') && (!stCur || Date.now() - (stCur.reloadedAt || 0) > 2000)) {
          frame.src = new URL(feed.buildUrl(frameChain), location.origin).href;
          if (stCur) {
            stCur.reloadedAt = Date.now();
            stCur.chainReloads = (stCur.chainReloads || 0) + 1;
          }
        }
        feedTries.set(tKey, 0);
        stillLoading = true;
        continue;
      }

      const readyLoc = doc && doc.location && doc.location.pathname === feed.path && feed.matchQuery(doc.location.search || '');
      if (!readyLoc) {
        if (isTapFresh(tKey) && !stMore?.loading) {
          feedTries.set(tKey, 0);
          loadingFeeds.delete(tKey);
          continue;
        }
        const n = (feedTries.get(tKey) || 0) + 1;
        feedTries.set(tKey, n);
        if (n <= 40) { stillLoading = true; continue; }
        loadingFeeds.delete(tKey);
        if (stMore?.loading) {
          stMore.loading = false;
          stMore.phase = 'idle';
        }
        const cachedWait = getCache(targetChain, feedKey);
        if (cachedWait?.length) syncViewsForFeed(targetChain, feedKey, cachedWait);
        else syncViewsForFeed(targetChain, feedKey, []);
        continue;
      }
      if (normUrl) attachFeederObserver(normUrl, frame);

      let st = normUrl ? frameState.get(normUrl) : null;
      if (!st) {
        st = {
          phase: 'init', clicks: 0, clickedAt: 0, readyAt: 0, preSig: '',
          currentSubKey: feedKey, switchedSubAt: Date.now(), lastUsedAt: Date.now(), reloadedAt: 0, chainReloads: 0
        };
        if (normUrl) frameState.set(normUrl, st);
      } else {
        st.lastUsedAt = Date.now();
      }

      if (base === 'twitter' && st.currentSubKey && st.currentSubKey !== feedKey) {
        if (activeTwitterSubs.length > 1 && Date.now() - (st.switchedSubAt || 0) < 2800) {
          continue;
        }
        st.phase = 'init';
        st.clicks = 0;
        st.clickedAt = 0;
        st.preSig = '';
        st.currentSubKey = feedKey;
        st.switchedSubAt = Date.now();
        if (frame?.dataset) frame.dataset.xxsbFrame = feedKey;
        feedTries.set(tKey, 0);
      } else if (base === 'twitter' && !st.currentSubKey) {
        st.currentSubKey = feedKey;
        if (frame?.dataset) frame.dataset.xxsbFrame = feedKey;
      }

      if (st.phase === 'failed') {
        loadingFeeds.delete(tKey);
        continue;
      }

      if (base === 'monitor') {
        const monCol = visibleCols.find(c => c.active === 'monitor' && resolveColChain(c) === targetChain);
        if (monCol) {
          const wantedPeriod = cleanColTokSort(monCol.tokSort).period;
          syncMonitorNativePeriod(wantedPeriod, targetChain);
        }
      }

      if (feedKey === 'track' && st.phase !== 'ready') {
        const native = [...(doc.querySelectorAll?.('[role=tab]') || [])].find(b => /-tab-tracking$/.test(b.id || '') || /^(追踪|Tracking)$/i.test(compact(b.textContent)));
        if (native) {
          st.phase = 'ready';
          st.readyAt = Date.now();
          if (native.getAttribute('aria-selected') !== 'true') {
            activateElementInDoc(native, doc);
            stillLoading = true;
            continue;
          }
        } else if (doc.querySelector?.('a[data-sentry-component=TrackerListItem], a:has([data-testid="follow-tracking-row-maker"])')) {
          st.phase = 'ready';
          st.readyAt = Date.now();
        } else {
          const n = (feedTries.get(tKey) || 0) + 1;
          feedTries.set(tKey, n);
          if (n <= 24) { stillLoading = true; continue; }
          st.phase = 'ready';
          st.readyAt = Date.now();
        }
      }

      let scopeRoot = doc;
      if (base === 'twitter') {
        dismissFramePopups(doc);
        const ctl = findXTrackerControl(doc);
        const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);

        if (feedKey === 'twitter_mine' || feedKey === 'twitter_rec') {
          const isMine = feedKey === 'twitter_mine';
          const tabProp = isMine ? 'mineTab' : 'recTab';
          const otherProps = isMine ? ['allTab', 'recTab'] : ['allTab', 'mineTab'];
          const scopeOverride = isMine ? ctl.mineScope : null;
          const targetPairs = ctl.pairs.filter(p => p[tabProp]);
          const hasTarget = Boolean(scopeOverride || targetPairs.length);
          const othersFor = p => otherProps.map(k => p[k]).filter(Boolean);

          if (st.phase === 'init') {
            if (!hasTarget) {
              const n = (feedTries.get(tKey) || 0) + 1;
              feedTries.set(tKey, n);
              if (n <= 48) { stillLoading = true; continue; }
              st.phase = 'failed';
              loadingFeeds.delete(tKey);
              clearCache(targetChain, feedKey);
              const msg = isMine
                ? (zh ? '未定位到 GMGN「我的关注」标签（请确认已登录 GMGN，或点上方「配置账号 ↗」检查）' : 'GMGN "Following/Mine" tab not found (check login or click Setup ↗)')
                : (zh ? '未定位到 GMGN「推荐」标签（请点上方「配置账号 ↗」检查）' : 'GMGN "Recommended" tab not found (click Setup ↗)');
              feedEmptyMsg.set(tKey, msg);
              syncViewsForFeed(targetChain, feedKey, [], msg);
              continue;
            }
            if (scopeOverride) {
              st.phase = 'ready';
              st.readyAt = Date.now();
            } else {
              const allActive = targetPairs.every(p => isXTabActive(p[tabProp], othersFor(p), win) === true);
              if (allActive) {
                st.phase = 'ready';
                st.readyAt = Date.now();
              } else {
                st.preSig = cardsSignature(doc, feed.read, frameChain);
                for (const p of targetPairs) {
                  if (isXTabActive(p[tabProp], othersFor(p), win) !== true) activateElementInDoc(p[tabProp], doc);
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
            if (elapsed < 500) { stillLoading = true; continue; }
            const candidateScope = resolveTabScope(doc, targetPairs[0]?.[tabProp], scopeOverride);
            const anyActive = targetPairs.some(p => isXTabActive(p[tabProp], othersFor(p), win) === true);
            const allFalse = targetPairs.length > 0 && targetPairs.every(p => isXTabActive(p[tabProp], othersFor(p), win) === false);
            const curSig = cardsSignature(candidateScope, feed.read, frameChain);

            if (allFalse) {
              if (elapsed < 750) { stillLoading = true; continue; }
              if (st.clicks < 5) {
                for (const p of targetPairs) {
                  if (isXTabActive(p[tabProp], othersFor(p), win) !== true) activateElementInDoc(p[tabProp], doc);
                }
                st.clicks += 1;
                st.clickedAt = Date.now();
                stillLoading = true;
                continue;
              }
              st.phase = 'failed';
              loadingFeeds.delete(tKey);
              clearCache(targetChain, feedKey);
              const msg = isMine
                ? (zh ? '无法切换到 GMGN「我的关注」（可能需要先登录 GMGN，点右上「配置账号 ↗」查看）' : 'Could not switch to "Following/Mine" (GMGN login may be required — click Setup ↗)')
                : (zh ? '无法切换到 GMGN「推荐」标签（请点右上「配置账号 ↗」查看）' : 'Could not switch to "Recommended" tab (click Setup ↗)');
              feedEmptyMsg.set(tKey, msg);
              syncViewsForFeed(targetChain, feedKey, [], msg);
              continue;
            }

            if (st.preSig && curSig === st.preSig && !anyActive && elapsed < 2500) {
              stillLoading = true;
              continue;
            }

            st.phase = 'ready';
            st.readyAt = Date.now();
            feedTries.set(tKey, 0);
          }

          scopeRoot = resolveTabScope(doc, targetPairs[0]?.[tabProp], scopeOverride);
        } else {
          const allPairs = ctl.pairs.filter(p => p.allTab);
          if (st.phase === 'init') {
            if (ctl.allScope) {
              st.phase = 'ready';
              st.readyAt = Date.now();
            } else if (allPairs.some(p => isXTabActive(p.allTab, [p.mineTab, p.recTab], win) !== null)) {
              const allActive = allPairs.every(p => isXTabActive(p.allTab, [p.mineTab, p.recTab], win) === true);
              if (allActive) {
                st.phase = 'ready';
                st.readyAt = Date.now();
              } else {
                st.preSig = cardsSignature(doc, feed.read, frameChain);
                for (const p of allPairs) {
                  if (isXTabActive(p.allTab, [p.mineTab, p.recTab], win) !== true) activateElementInDoc(p.allTab, doc);
                }
                st.phase = 'switching';
                st.clicks = 1;
                st.clickedAt = Date.now();
                stillLoading = true;
                continue;
              }
            } else {
              const n = (feedTries.get(tKey) || 0) + 1;
              feedTries.set(tKey, n);
              if (!ctl.pairs.length && n <= 16) { stillLoading = true; continue; }
              st.phase = 'ready';
              st.readyAt = Date.now();
            }
          }

          if (st.phase === 'switching') {
            const elapsed = Date.now() - st.clickedAt;
            if (elapsed < 500) { stillLoading = true; continue; }
            const allInactive = allPairs.length > 0 && allPairs.every(p => isXTabActive(p.allTab, [p.mineTab, p.recTab], win) === false);
            if (allInactive) {
              if (elapsed < 750) { stillLoading = true; continue; }
              if (st.clicks < 4) {
                for (const p of allPairs) {
                  if (isXTabActive(p.allTab, [p.mineTab, p.recTab], win) !== true) activateElementInDoc(p.allTab, doc);
                }
                st.clicks += 1;
                st.clickedAt = Date.now();
                stillLoading = true;
                continue;
              }
              st.phase = 'failed';
              loadingFeeds.delete(tKey);
              clearCache(targetChain, feedKey);
              const msg = zh
                ? '无法切换到 GMGN「精选动态」标签（请点右上「配置账号 ↗」查看）'
                : 'Could not switch to GMGN "Featured" tab (click Setup ↗)';
              feedEmptyMsg.set(tKey, msg);
              syncViewsForFeed(targetChain, feedKey, [], msg);
              continue;
            }
            st.phase = 'ready';
            st.readyAt = Date.now();
            feedTries.set(tKey, 0);
          }

          scopeRoot = resolveTabScope(doc, allPairs[0]?.allTab, ctl.allScope);
        }
      }

      if (stMore?.loading && Date.now() - (stMore.startedAt || 0) > 12000) {
        const timeoutScroller = findFeedScroller(doc, scopeRoot);
        if (timeoutScroller) resetFeederScrollTop(timeoutScroller);
        stMore.loading = false;
        stMore.phase = 'idle';
        syncMoreFooterForTarget(targetChain, feedKey);
      }

      if (stMore?.loading && stMore.phase === 'need_scroll') {
        tryScrollFeederForMore(frame, feedKey, targetChain, stMore, scopeRoot);
        stillLoading = true;
        continue;
      }

      if (stMore?.loading && stMore.phase === 'waiting_rows') {
        const expandedCap = cacheCapForFeed(feedKey, true);
        const olderCand = filterCacheScopeItems(feed.read(scopeRoot, targetChain, expandedCap), targetChain, feedKey);
        const prev = getCache(targetChain, feedKey) || [];
        const { items: merged, addedCount } = mergeOlderItems(prev, olderCand, expandedCap, scopeChain ? { chain: scopeChain } : null);
        const scroller = findFeedScroller(doc, scopeRoot);
        const curScrollH = Number(scroller?.scrollHeight) || 0;
        if (addedCount > 0) {
          stMore.hasMoreLoaded = true;
          stMore.noGrowthCount = 0;
          stMore.feederOffset = Math.max(stMore.feederOffset || 0, Number(scroller?.scrollTop) || stMore.targetTop || 0);
          if (merged.length >= expandedCap) stMore.exhausted = true;
          if (scroller) resetFeederScrollTop(scroller);
          stMore.loading = false;
          stMore.phase = 'idle';
          feedTries.set(tKey, 0);
          loadingFeeds.delete(tKey);
          feedEmptyMsg.delete(tKey);
          saveCache(targetChain, feedKey, merged, true);
          syncViewsForFeed(targetChain, feedKey, merged, '', []);
          continue;
        }
        stMore.readAttempts = (stMore.readAttempts || 0) + 1;
        if (curScrollH > (stMore.preScrollHeight || 0) + 8 && stMore.readAttempts < 8) {
          stMore.preScrollHeight = curScrollH;
          if (scroller) {
            const nextStep = scrollFeederStep(scroller, 0.9, stMore.targetTop || stMore.feederOffset || 0);
            stMore.targetTop = nextStep.targetTop;
          }
          stillLoading = true;
          continue;
        }
        if (stMore.readAttempts < 6 && Date.now() - (stMore.scrolledAt || 0) < 900) {
          stillLoading = true;
          continue;
        }
        const maxScroll = scroller ? Math.max(0, curScrollH - (Number(scroller.clientHeight) || 0)) : 0;
        const atFeederBottom = !scroller
          || maxScroll <= 4
          || (stMore.targetTop >= maxScroll - 4 && curScrollH <= (stMore.preScrollHeight || 0) + 8);
        stMore.feederOffset = Math.max(stMore.feederOffset || 0, stMore.targetTop || 0);
        if (scroller) resetFeederScrollTop(scroller);
        if (atFeederBottom || stMore.noGrowthCount >= 1) stMore.exhausted = true;
        else stMore.noGrowthCount = (stMore.noGrowthCount || 0) + 1;
        stMore.loading = false;
        stMore.phase = 'idle';
        syncMoreFooterForTarget(targetChain, feedKey);
        continue;
      }

      if (!stMore?.loading && isTapFresh(tKey)) {
        feedTries.set(tKey, 0);
        loadingFeeds.delete(tKey);
        continue;
      }

      const rawItems = filterCacheScopeItems(
        stMore?.hasMoreLoaded
          ? feed.read(scopeRoot, targetChain, cacheCapForFeed(feedKey, true))
          : feed.read(scopeRoot, targetChain),
        targetChain,
        feedKey
      );
      const items = base === 'fav' ? filterFavTombstones(rawItems, targetChain) : rawItems;
      if (items.length) {
        feedTries.set(tKey, 0);
        loadingFeeds.delete(tKey);
        feedEmptyMsg.delete(tKey);
        const isStream = base === 'twitter' || feedKey === 'track';
        let finalItems = items;
        let newKeys = [];
        if (isStream) {
          const prev = getCache(targetChain, feedKey) || [];
          const res = mergeStreamItems(prev, items, cacheCapForFeed(feedKey), scopeChain ? { chain: scopeChain } : null);
          finalItems = res.items;
          newKeys = res.newKeys;
        } else if (stMore?.hasMoreLoaded) {
          const prev = getCache(targetChain, feedKey) || [];
          finalItems = mergeOlderItems(items, prev, cacheCapForFeed(feedKey, true), scopeChain ? { chain: scopeChain } : null).items;
        } else if (base === 'fav') {
          const prevFav = getCache(targetChain, feedKey) || [];
          if (prevFav.length > items.length && !hasRecentFavMutation(targetChain)) {
            finalItems = mergePartialFavUpdates(prevFav, items, targetChain);
          }
        }
        saveCache(targetChain, feedKey, finalItems, Boolean(stMore?.hasMoreLoaded));
        syncViewsForFeed(targetChain, feedKey, finalItems, '', newKeys);
      } else {
        const n = (feedTries.get(tKey) || 0) + 1;
        feedTries.set(tKey, n);
        const explicitEmpty = base === 'twitter' && hasExplicitEmptyState(scopeRoot);
        if (feedKey === 'twitter_mine') {
          const confirmedEmpty = (explicitEmpty && n >= 4) || n > 14;
          if (!confirmedEmpty) { stillLoading = true; continue; }
          loadingFeeds.delete(tKey);
          clearCache(targetChain, feedKey);
          const msg = zh
            ? '「我的关注」暂无动态（若还没关注博主，请点上方「配置账号 ↗」添加）'
            : 'No tweets in "Following/Mine" yet (click Setup ↗ to add accounts)';
          feedEmptyMsg.set(tKey, msg);
          syncViewsForFeed(targetChain, feedKey, [], msg);
        } else if (base === 'twitter' && explicitEmpty && n >= 4) {
          loadingFeeds.delete(tKey);
          clearCache(targetChain, feedKey);
          const msg = feedKey === 'twitter_rec'
            ? (zh ? '「推荐动态」暂无内容' : 'No tweets in "Recommended" yet')
            : (zh ? '「精选动态」暂无内容' : 'No tweets in "Featured" yet');
          feedEmptyMsg.set(tKey, msg);
          syncViewsForFeed(targetChain, feedKey, [], msg);
        } else if (base === 'fav') {
          const cachedFavBeforeEmpty = getCache(targetChain, feedKey);
          const allowFavClear = !cachedFavBeforeEmpty?.length
            || hasWatchlistEmptyState(scopeRoot || doc)
            || hasRecentFavMutation(targetChain);
          if (allowFavClear && isFavConfirmedEmpty(scopeRoot, n, doc)) {
            loadingFeeds.delete(tKey);
            clearCache(targetChain, feedKey);
            const msg = zh ? '暂无收藏代币' : 'No watchlisted tokens';
            feedEmptyMsg.set(tKey, msg);
            syncViewsForFeed(targetChain, feedKey, [], msg);
          } else if (n <= 40) {
            stillLoading = true;
            continue;
          } else {
            loadingFeeds.delete(tKey);
            const cachedFav = getCache(targetChain, feedKey);
            if (cachedFav?.length) syncViewsForFeed(targetChain, feedKey, cachedFav);
            else syncViewsForFeed(targetChain, feedKey, []);
          }
        } else {
          if (n <= 40) { stillLoading = true; continue; }
          loadingFeeds.delete(tKey);
          const cachedOther = getCache(targetChain, feedKey);
          if (cachedOther?.length) syncViewsForFeed(targetChain, feedKey, cachedOther);
          else syncViewsForFeed(targetChain, feedKey, []);
        }
      }
      } catch {}
    }

    const harvestNow = Date.now();
    for (const [normUrl, wFrame] of frames.entries()) {
      try {
      if (activeNormUrls.has(normUrl)) continue;
      if (!wFrame || wFrame.isConnected === false) continue;
      if (harvestNow - (warmHarvestLastAt.get(normUrl) || 0) < 12000) continue;
      const wFk = wFrame.dataset?.xxsbFrame || '';
      const wBase = feedBaseKey(wFk);
      const wFeed = FEEDS[wBase];
      if (!wFeed || wFeed.localOnly) continue;
      const wChain = wBase === 'twitter' ? '' : normChainSlug(wFrame.dataset?.xxsbChain || activeChain);
      if (isGmgnApiManaged(wFk, wChain)) continue;
      if (isTapFresh(cacheId(wChain, wFk))) continue;
      let wDoc = null;
      try { wDoc = wFrame.contentDocument; } catch { wDoc = null; }
      if (!wDoc || !wDoc.location || wDoc.location.pathname !== wFeed.path || !wFeed.matchQuery(wDoc.location.search || '')) continue;
      let wDocChain = '';
      if (wDoc.location.search) {
        try { wDocChain = normChainSlug(new URLSearchParams(wDoc.location.search).get('chain') || ''); } catch {}
      }
      if (wBase !== 'twitter' && wChain && wChain !== 'all' && wDocChain && wDocChain !== wChain) continue;
      attachFeederObserver(normUrl, wFrame);
      const wSt = frameState.get(normUrl);
      if (wBase === 'twitter' && wFk !== 'twitter_all' && !(wSt?.phase === 'ready' && wSt?.currentSubKey === wFk)) continue;
      let harvestRoot = wDoc;
      if (wFk === 'twitter_mine') {
        const ctl = findXTrackerControl(wDoc);
        if (ctl?.mineScope) harvestRoot = ctl.mineScope;
      }
      const rawItems = wFeed.read(harvestRoot, wChain || activeChain);
      const wScopeChain = resolveScopeChainForCache(wChain, wFk);
      const scopedItems = filterCacheScopeItems(rawItems, wChain, wFk);
      const items = wBase === 'fav' ? filterFavTombstones(scopedItems, wChain) : scopedItems;
      if (!items.length) continue;
      warmHarvestLastAt.set(normUrl, harvestNow);
      const isStream = wBase === 'twitter' || wFk === 'track';
      const cap = isStream ? cacheCapForFeed(wFk) : (wBase === 'monitor' ? 48 : 60);
      if (isStream) {
        const prev = getCache(wChain, wFk) || [];
        const merged = mergeStreamItems(prev, items, cap, wScopeChain ? { chain: wScopeChain } : null);
        saveCache(wChain, wFk, merged.items);
      } else {
        saveCache(wChain, wFk, items.slice(0, cap));
      }
      } catch {}
    }

    const nextMs = Date.now() < burstUntil ? 120 : (stillLoading ? 280 : 1600);
    setTimer(nextMs);
  }

  function ensureDock() {
    const main = document.querySelector('main');
    if (!main || main.clientWidth < 760) return false;
    for (const n of document.querySelectorAll?.('[data-xxsb-dock]') || []) {
      if (n !== dock) n.remove();
    }
    if (!dock) {
      dock = document.createElement('div');
      dock.dataset.xxsbDock = '';
    }
    if (dock.parentElement !== main || main.firstElementChild !== dock) {
      const savedScrolls = [];
      for (const view of colViews.values()) {
        if (view?.list) savedScrolls.push([view.list, view.list.scrollTop || 0]);
      }
      main.insertBefore(dock, main.firstChild);
      for (const [listEl, top] of savedScrolls) {
        if (top > 0 && listEl.scrollTop !== top) listEl.scrollTop = top;
      }
    }
    return true;
  }

  globalThis.xxSidebarSync = function (on, lang = 'zh', opts = {}) {
    currentLang = lang;
    const prevFavOrder = (on && Array.isArray(currentOpts?.favOrder)) ? currentOpts.favOrder : null;
    const prevFavNotes = (on && currentOpts?.favNotes && typeof currentOpts.favNotes === 'object') ? currentOpts.favNotes : null;
    currentOpts = opts || {};
    if (prevFavOrder && !('favOrder' in currentOpts)) {
      currentOpts = { ...currentOpts, favOrder: prevFavOrder };
    }
    if (prevFavNotes && !('favNotes' in currentOpts)) {
      currentOpts = { ...currentOpts, favNotes: prevFavNotes };
    }
    const disabled = opts?.enabled === false
      || (typeof document !== 'undefined' && document.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true');
    const chain = (on && !disabled) ? matchTokenPath(location.pathname) : null;

    if (!on || disabled || !chain) {
      unmount(disabled);
      return;
    }

    const chainChanged = Boolean(activeChain && chain !== activeChain);
    if (chainChanged) {
      const colById = new Map(getCols().map(c => [c.id, c]));
      for (const [colId, view] of colViews.entries()) {
        const col = colById.get(colId);
        if (!col || col.active === 'twitter') continue;
        const cf = cleanColChainFilter(col.chainFilter);
        if (cf !== 'auto' && !(cf === 'all' && !MULTI_CHAIN_FEEDS.has(col.active))) continue;
        view._pendingRender = null;
        view._pendingRowPatch = null;
        view.lastSig = '';
        view.lastFilterSig = '';
        view.streamScope = '';
        view.unreadCount = 0;
        if (view.newPill) view.newPill.hidden = true;
      }
    }

    if (!ensureDock()) return;
    activeChain = chain;

    const cols = getCols();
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
    }

    const activeTargets = collectActiveTargets(cols);
    if (!activeTargets.length) {
      destroyFrames();
      return;
    }

    pruneUnusedFrames(cols);
    ensureAgeTimer();
    ensureMainDocObserver();

    let needsFast = false;
    const toTrigger = [];
    for (const t of activeTargets) {
      const { feedKey: fk, base, targetChain } = t;
      const isLocal = Boolean(FEEDS[base]?.localOnly);
      const isApi = isGmgnApiManaged(fk, targetChain);
      if (isLocal) {
        toTrigger.push(t);
      } else if (isApi) {
        const tKey = cacheId(targetChain, fk);
        const lastAt = gmgnApiLastFetchAt.get(tKey) || 0;
        const refreshMs = GMGN_API_REFRESH_MS[fk] || 8000;
        if (!gmgnApiInFlight.has(tKey) && (!lastAt || Date.now() - lastAt >= refreshMs || !getCache(targetChain, fk)?.length || (chainChanged && (!targetChain || targetChain === activeChain)))) {
          toTrigger.push(t);
        }
      } else if (fk === 'track') {
        toTrigger.push(t);
      } else if (!hasFrameForFeed(fk, resolveFrameChain(fk, targetChain)) || (chainChanged && (!targetChain || targetChain === activeChain))) {
        toTrigger.push(t);
      }
    }
    for (const t of toTrigger) triggerFeedLoad(t.feedKey, false, t.targetChain);
    if (needsFast) startBurstPolling(2500);
    else if (!clock) setTimer(1600);
    scheduleGmgnTabPrewarm(cols);
  };

  function scheduleGmgnTabPrewarm(cols = getCols()) {
    if (typeof fetch !== 'function' || typeof setTimeout !== 'function') return;
    if (isSiteDisabled() || !dock || !dock.isConnected || !activeChain || (typeof document !== 'undefined' && document.hidden)) return;
    const curChain = activeChain;
    const now = Date.now();
    const apiDue = !(prewarmApiLastChain === curChain && now - prewarmApiLastAt < 45000);
    if (!apiDue || prewarmTimer) return;
    prewarmTimer = setTimeout(() => {
      prewarmTimer = 0;
      if (isSiteDisabled() || !dock || !dock.isConnected || !activeChain || (typeof document !== 'undefined' && document.hidden)) return;
      const targetChain = activeChain;
      const latestCols = Array.isArray(cols) && cols.length ? cols : getCols();
      const tabSet = new Set();
      for (const c of latestCols) {
        for (const tab of (Array.isArray(c?.tabs) ? c.tabs : [])) tabSet.add(tab);
      }
      const activeKeys = new Set(collectActiveTargets(latestCols).map(t => t.key));

      if (!(prewarmApiLastChain === targetChain && Date.now() - prewarmApiLastAt < 45000)) {
        prewarmApiLastAt = Date.now();
        prewarmApiLastChain = targetChain;
        for (const fk of ['trending', 'twitter_all']) {
          if (tabSet.size > 0 && !tabSet.has(feedBaseKey(fk))) continue;
          if (!isGmgnApiManaged(fk, targetChain)) continue;
          const normTarget = fk === 'twitter_all' ? '' : targetChain;
          const tKey = cacheId(normTarget, fk);
          if (activeKeys.has(tKey) || gmgnApiInFlight.has(tKey)) continue;
          const lastAt = gmgnApiLastFetchAt.get(tKey) || 0;
          const lastCacheTs = memCacheTs.get(tKey) || 0;
          if ((lastAt > 0 && Date.now() - lastAt < 45000) || (lastCacheTs > 0 && Date.now() - lastCacheTs < 45000)) continue;
          fetchGmgnFeedViaApi(fk, targetChain, {}).then(res => {
            applyGmgnApiFeedResult(fk, targetChain, res, { prewarm: true });
          }).catch(() => {});
        }
      }
    }, 450);
    if (typeof prewarmTimer?.unref === 'function') prewarmTimer.unref();
  }

  window.addEventListener('xxyy:remarks-updated', () => {
    if (isSiteDisabled()) return;
    let updatedTrack = false;
    let updatedMonitor = false;
    for (const [k, list] of memCache.entries()) {
      if (!Array.isArray(list)) continue;
      if (k.endsWith(':track')) {
        if (applyWalletRemarksToItems(list)) updatedTrack = true;
      } else if (k.endsWith(':monitor')) {
        if (applyWalletRemarksToItems(list)) updatedMonitor = true;
      }
    }
    if (updatedTrack || updatedMonitor) persistMemCache(false);
    if (!dock || !dock.isConnected || !activeChain) return;
    const cols = getCols();
    const seenTrackChains = new Set();
    const seenMonChains = new Set();
    for (const c of cols) {
      if (c.collapsed) continue;
      const fk = feedKeyForCol(c);
      const colChain = resolveColChain(c);
      if (fk === 'track' && !seenTrackChains.has(colChain)) {
        seenTrackChains.add(colChain);
        const cached = getCache(colChain, 'track');
        if (updatedTrack && cached?.length) syncViewsForFeed(colChain, 'track', cached, '', [], true);
        const canMainDoc = canUseMainDocTrack(colChain) && readTrack(document, colChain).length > 0;
        if (canMainDoc || hasFrameForFeed('track', resolveFrameChain('track', colChain))) pollAll();
        else triggerFeedLoad('track', false, colChain);
      } else if (fk === 'monitor' && !seenMonChains.has(colChain)) {
        seenMonChains.add(colChain);
        const cachedMon = getCache(colChain, 'monitor');
        if (updatedMonitor && cachedMon?.length) syncViewsForFeed(colChain, 'monitor', cachedMon, '', [], true);
        else if (hasFrameForFeed('monitor', resolveFrameChain('monitor', colChain))) pollAll();
      }
    }
  });

  if (typeof document?.addEventListener === 'function') {
    document.addEventListener('xxyy:tap-enabled', ev => {
      if (ev?.detail?.enabled === false) unmount(true);
    });
    document.addEventListener('click', e => {
      if (isSiteDisabled() || !dock) return;
      if (openChainMenuColId) {
        const openView = colViews.get(openChainMenuColId);
        if (!openView || (!openView.chainBtn?.contains?.(e.target) && !openView.chainMenu?.contains?.(e.target))) {
          closeAllChainMenus();
        }
      }
      if (openTrDrawerColId) {
        const openTrView = colViews.get(openTrDrawerColId);
        if (!openTrView || (!openTrView.trToggleBtn?.contains?.(e.target) && !openTrView.trbar?.contains?.(e.target))) {
          closeAllTrDrawers();
        }
      }
    });
    document.addEventListener('keydown', e => {
      if (isSiteDisabled() || !dock) return;
      if (e.key === 'Escape') {
        if (openChainMenuColId) closeAllChainMenus();
        if (openTrDrawerColId) closeAllTrDrawers();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || isSiteDisabled()) {
        stopTimer();
        stopAgeTimer();
        cancelPendingViewFlush();
        if (cacheDirty) flushMemCacheNow();
      } else if (dock && dock.isConnected && activeChain) {
        if (wsTicksWhileHidden) {
          wsTicksWhileHidden = false;
          for (const [k, list] of memCache.entries()) {
            if (!Array.isArray(list) || !list.length) continue;
            const { chain, feedKey, isGlobal } = parseCacheScope(k);
            if (isGlobal || feedKey === 'track') continue;
            memCache.set(k, overlayGmgnLiveWsTicks(list, chain));
          }
        }
        ensureAgeTimer();
        refreshVisibleRelativeAges();
        requestMainMetricsSync(true);
        pollAll();
      }
    });
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('message', e => {
      try {
        if (isSiteDisabled()) return;
        const expectedOrigin = (typeof location !== 'undefined' && location.origin) ? location.origin : '';
        if (!expectedOrigin || expectedOrigin === 'null' || !e || e.origin !== expectedOrigin) return;
        handleGmgnTapMessage(e.data, e.source, e.origin);
      } catch {}
    });
    window.addEventListener('xxsb:tok-metrics-updated', () => {
      if (isSiteDisabled()) return;
      cachedSessionMetricsRaw = '';
      if (dock && dock.isConnected && !document?.hidden) {
        syncTrackCacheWith24hMetrics();
      }
    });
    window.addEventListener('storage', ev => {
      if (isSiteDisabled()) return;
      const k = ev?.key ?? null;
      if (k === null || k === WARM_CACHE_KEY) {
        warmCacheMemoAt = 0;
        warmCacheMemoEntries = null;
      }
      if (k === null || k === 'KEY_RECENT_VIEW_TOKENS') cachedRecentRaw = '';
      if (k === null || k === 'search_cache_atom') cachedAtomRaw = '';
      if (k === null || k === TOK_METRICS_KEY) {
        cachedSessionMetricsRaw = '';
        if (dock && dock.isConnected && !document?.hidden) syncTrackCacheWith24hMetrics();
      }
    });
    window.addEventListener('pagehide', () => unmount(false));
  }
})();
