/* Ave.ai XXYY palette coordinator, virtualized activity row classifier, structural tagger, and Shadow DOM quick-settings UI. */
(() => {
  const BUY_TEXT_RE = /^(?:买入|买|建仓|加仓|buy|bought)$/i;
  const SELL_TEXT_RE = /^(?:卖出|卖|减仓|清仓|sell|sold)$/i;
  const BUY_CLASS_RE = /(?:rise-one|color-\[--rise-one\]|color-\[--up-color\]|text-rise|is-buy|buy-side)/i;
  const SELL_CLASS_RE = /(?:fall-one|color-\[--fall-one\]|color-\[--down-color\]|text-fall|is-sell|sell-side)/i;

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

  function getClassString(el) {
    if (!el) return '';
    if (typeof el.className === 'string') return el.className;
    if (typeof el.getAttribute === 'function') return el.getAttribute('class') || '';
    return '';
  }

  function classifyActivityRow(rowEl) {
    if (!rowEl || typeof rowEl !== 'object') return '';
    const cells = rowEl.querySelectorAll?.('.el-table-v2__row-cell, td');
    const cell1 = (cells && cells.length > 0 ? cells[0] : null)
      || rowEl.cells?.[0]
      || rowEl.children?.[0]
      || null;
    const cell2 = (cells && cells.length > 1 ? cells[1] : null)
      || rowEl.cells?.[1]
      || rowEl.children?.[1]
      || null;

    const textTargets = [];
    if (cell2) textTargets.push(cell2);
    if (cell1) textTargets.push(cell1);
    if (!cell1 && !cell2) textTargets.push(rowEl);

    for (const el of textTargets) {
      if (!el) continue;
      const text = String(el.textContent ?? el.innerText ?? '').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      if (BUY_TEXT_RE.test(text)) return 'buy';
      if (SELL_TEXT_RE.test(text)) return 'sell';
    }

    const colorTargets = [];
    for (const base of [cell2, cell2?.querySelector?.('span, div, b, strong'), cell1, cell1?.querySelector?.('span, div, b, strong'), (!cell1 && !cell2 ? rowEl : null)]) {
      if (base && !colorTargets.includes(base)) colorTargets.push(base);
    }

    for (const el of colorTargets) {
      const cls = getClassString(el);
      if (cls) {
        if (BUY_CLASS_RE.test(cls)) return 'buy';
        if (SELL_CLASS_RE.test(cls)) return 'sell';
      }
      if (el.querySelector?.('[class*="rise-one"]')) return 'buy';
      if (el.querySelector?.('[class*="fall-one"]')) return 'sell';
    }

    for (const el of colorTargets) {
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

  let lastConfirmedDark = true;
  let darkPageCache = null;

  function invalidateAveDarkPageCache() {
    darkPageCache = null;
  }

  function readAveThemeSignature(root, body) {
    return [
      getClassString(root),
      root?.dataset?.theme || '',
      root?.getAttribute?.('data-theme') || '',
      root?.dataset?.colorMode || '',
      root?.getAttribute?.('data-color-mode') || '',
      getClassString(body),
      body?.dataset?.theme || '',
      body?.getAttribute?.('data-theme') || '',
      body?.dataset?.colorMode || '',
      body?.getAttribute?.('data-color-mode') || ''
    ].join('|');
  }

  function isAveDarkPage(forceDark = false) {
    if (forceDark) return true;
    if (typeof document === 'undefined') return false;
    const root = document.documentElement;
    if (!root) return false;
    const body = document.body;
    const themeSig = readAveThemeSignature(root, body);
    if (darkPageCache && darkPageCache.themeSig === themeSig) {
      return darkPageCache.value;
    }
    const cacheAndReturn = val => {
      darkPageCache = { value: Boolean(val), themeSig };
      return Boolean(val);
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
          rootCss.getPropertyValue?.('--bg-page')
          || rootCss.getPropertyValue?.('--bg-1')
          || rootCss.getPropertyValue?.('--el-bg-color')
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

  const AVE_HEADER_CHAIN_ALIASES = {
    sol: 'solana',
    solana: 'solana',
    bsc: 'bsc',
    bnb: 'bsc',
    eth: 'eth',
    ethereum: 'eth',
    erc20: 'eth',
    base: 'base',
    arb: 'arbitrum',
    arbitrum: 'arbitrum',
    op: 'optimism',
    optimism: 'optimism',
    matic: 'polygon',
    polygon: 'polygon',
    avax: 'avalanche',
    avalanche: 'avalanche',
    ton: 'ton',
    sui: 'sui',
    trx: 'tron',
    tron: 'tron',
    hyperliquid: 'hyperliquid',
    hyperevm: 'hyperliquid',
    monad: 'monad',
    xlayer: 'xlayer',
    okb: 'xlayer'
  };

  function normHeaderChain(raw) {
    const k = String(raw || '').trim().toLowerCase();
    return AVE_HEADER_CHAIN_ALIASES[k] || k;
  }

  function parseAveTokenDetailRoute(pathname = '', search = '') {
    const p = String(pathname || '');
    const m = p.match(/^\/token\/([^/?#]+)/i);
    if (!m) return null;
    const rawSeg = decodeURIComponent(m[1] || '').trim();
    if (!rawSeg) return null;
    let addr = rawSeg;
    let chain = '';
    const dash = rawSeg.lastIndexOf('-');
    if (dash > 0 && dash < rawSeg.length - 1) {
      const tail = normHeaderChain(rawSeg.slice(dash + 1));
      if (AVE_HEADER_CHAIN_ALIASES[tail] || /^[a-z0-9_]{2,16}$/i.test(tail)) {
        addr = rawSeg.slice(0, dash);
        chain = tail;
      }
    }
    if (!chain && search) {
      try {
        const sp = new URLSearchParams(String(search).startsWith('?') ? search : ('?' + search));
        chain = normHeaderChain(sp.get('chain') || sp.get('chain_id') || '');
      } catch {}
    }
    if (!chain && addr && typeof localStorage !== 'undefined') {
      const cleanA = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
      try {
        const rec = JSON.parse(localStorage.getItem('xxyy_ave_recent_v1') || '[]');
        const arr = Array.isArray(rec) ? rec : (Array.isArray(rec?.items) ? rec.items : []);
        const hit = arr.find(it => it && String(it.address || '').toLowerCase() === cleanA.toLowerCase() && it.chain);
        if (hit?.chain) chain = normHeaderChain(hit.chain);
      } catch {}
      if (!chain) {
        try {
          const met = JSON.parse(localStorage.getItem('xxyy_ave_tok_metrics_v1') || '{}');
          for (const [k, v] of Object.entries(met || {})) {
            const addrPart = String(v?.address || (k.includes(':') ? k.slice(k.indexOf(':') + 1) : '')).trim();
            if (addrPart.toLowerCase() === cleanA.toLowerCase()) {
              const vc = normHeaderChain(v?.chain || (k.includes(':') ? k.slice(0, k.indexOf(':')) : ''));
              if (vc && vc !== '*') { chain = vc; break; }
            }
          }
        } catch {}
      }
      if (!chain) {
        try {
          const warm = JSON.parse(localStorage.getItem('xxyy_ave_warm_v1') || '{}');
          for (const entry of Object.values(warm || {})) {
            const hit = (Array.isArray(entry?.items) ? entry.items : []).find(it => it && String(it.address || '').toLowerCase() === cleanA.toLowerCase() && it.chain);
            if (hit?.chain) { chain = normHeaderChain(hit.chain); break; }
          }
        } catch {}
      }
    }
    const cleanAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
    return cleanAddr ? { chain: chain || '', address: cleanAddr } : null;
  }

  function formatHeader24hBadge(rawVal) {
    if (rawVal === undefined || rawVal === null) return null;
    const str = String(rawVal).trim();
    if (!str) return null;
    const cleaned = str.replace(/%/g, '').replace(/,/g, '').trim();
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(cleaned)) return null;
    const num = Number(cleaned);
    if (!Number.isFinite(num)) return null;
    const rounded = Math.round(num * 100) / 100;
    const flat = Math.abs(rounded) < 0.005;
    const down = !flat && rounded < 0;
    const text = flat ? '0.00%' : ((down ? '-' : '+') + Math.abs(rounded).toFixed(2) + '%');
    return { num, text, down, flat };
  }

  const aveHeader24hMemMap = new Map();
  const aveHeader24hFetchCooldown = new Map();
  const aveHeader24hFetchInFlight = new Set();

  function getAveHeaderApiOrigins() {
    const origins = [];
    const seen = new Set();
    const add = raw => {
      if (typeof raw !== 'string') return;
      const t = raw.trim();
      if (!/^https:\/\//i.test(t)) return;
      try {
        const o = new URL(t).origin;
        if (o && !seen.has(o)) { seen.add(o); origins.push(o); }
      } catch {}
    };
    try {
      if (typeof document !== 'undefined') {
        for (const o of String(document.documentElement?.dataset?.xxavApiOrigins || '').split(',')) add(o);
      }
      if (typeof localStorage !== 'undefined') {
        const d1 = String(localStorage.getItem('apiDomain1') || '').trim();
        if (/^https:\/\//i.test(d1)) add(d1);
        else if (d1) {
          try { const obj = JSON.parse(d1); add(String(obj?.domain || obj?.url || obj?.host || '')); } catch {}
        }
        const rawList = localStorage.getItem('apiList1');
        if (rawList) {
          const parsed = JSON.parse(rawList);
          const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.list) ? parsed.list : []);
          for (const e of arr) add(typeof e === 'string' ? e : (e?.url || e?.domain || e?.host || ''));
        }
      }
    } catch {}
    for (const fb of ['https://ft367.com', 'https://hbhuixinkx.com', 'https://primpom.com', 'https://ccwlsc.com']) add(fb);
    return origins;
  }

  function rememberAveHeader24h(chain, addr, rawVal, persistLs = true) {
    const badge = formatHeader24hBadge(rawVal);
    if (!badge || !addr) return null;
    const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : String(addr).trim();
    const normCh = normHeaderChain(chain);
    const key = (normCh || '*') + ':' + normAddr;
    const now = Date.now();
    aveHeader24hMemMap.set(key, { ...badge, ts: now });
    aveHeader24hMemMap.set('*:' + normAddr, { ...badge, ts: now });
    if (persistLs && typeof localStorage !== 'undefined') {
      try {
        let map = JSON.parse(localStorage.getItem('xxyy_ave_tok_metrics_v1') || '{}');
        if (!map || typeof map !== 'object' || Array.isArray(map)) map = {};
        const prev = map[key];
        if (!prev || prev.pct24h !== badge.text) {
          map[key] = { ...(prev || {}), chain: normCh, address: normAddr, pct24h: badge.text, pctAt: now };
          localStorage.setItem('xxyy_ave_tok_metrics_v1', JSON.stringify(map));
          if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            try {
              const ev = typeof CustomEvent === 'function'
                ? new CustomEvent('xxav:tok-metrics-updated', { detail: { keys: [key], source: 'ave-header' } })
                : { type: 'xxav:tok-metrics-updated', detail: { keys: [key], source: 'ave-header' } };
              window.dispatchEvent(ev);
            } catch {}
          }
        }
      } catch {}
    }
    return badge;
  }

  function extractAveTapPct24h(node, pairsArr = null) {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(pairsArr) && pairsArr.length) {
      const topPair = pairsArr.slice().sort((a, b) => (Number(b?.volume_u_24h) || 0) - (Number(a?.volume_u_24h) || 0))[0];
      if (topPair && typeof topPair === 'object') {
        for (const k of ['price_change_24h', 'price_change', 'price_change_percent_24h', 'priceChange24h', 'pct24h']) {
          const b = formatHeader24hBadge(topPair[k]);
          if (b) return b;
        }
      }
    }
    for (const k of ['price_change_24h', 'price_change', 'price_change_percent_24h', 'priceChange24h', 'pct24h', 'pct_24h', 'change_24h', 'h24']) {
      const b = formatHeader24hBadge(node[k]);
      if (b) return b;
    }
    return null;
  }

  function ingestAveHeaderTapPayload(body, chainHint = '', targetAddr = '') {
    if (!body || typeof body !== 'object') return false;
    const normHint = normHeaderChain(chainHint);
    const normTarget = targetAddr ? (/^0x/i.test(targetAddr) ? targetAddr.toLowerCase() : targetAddr) : '';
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
      if (node.token && typeof node.token === 'object') {
        const t = node.token;
        const addr = String(t.token || t.token_address || t.address || targetAddr || '').trim();
        if (addr) {
          const b = extractAveTapPct24h(t, Array.isArray(node.pairs) ? node.pairs : null);
          if (b) {
            const ch = normHeaderChain(t.chain || normHint);
            const normA = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
            rememberAveHeader24h(ch, addr, b.num, !normTarget || normA === normTarget);
            if (!normTarget || normA === normTarget) matched = true;
          }
        }
      }
      const rawAddr = String(node.token_address || node.address || (typeof node.token === 'string' ? node.token : '') || node.base_address || '').trim();
      const addr = rawAddr || ((node === body || node === body.data) && targetAddr ? targetAddr : '');
      if (rawAddr) {
        const b = extractAveTapPct24h(node);
        if (b) {
          const ch = normHeaderChain(node.chain || node.chain_id || normHint);
          const normA = /^0x/i.test(rawAddr) ? rawAddr.toLowerCase() : rawAddr;
          rememberAveHeader24h(ch, rawAddr, b.num, !normTarget || normA === normTarget);
          if (!normTarget || normA === normTarget) matched = true;
        }
      }
      for (const k of ['data', 'payload', 'list', 'items', 'tokens', 'prices', 'pairs', 'result']) {
        if (node[k] && typeof node[k] === 'object') stack.push(node[k]);
      }
    }
    return matched;
  }

  function readToken24hPctForHeader(chain, addr) {
    if (!addr) return null;
    const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
    const normChain = normHeaderChain(chain);
    try {
      const helperBadge = globalThis.xxAveSidebarHelpers?.getToken24hPct?.(normChain, normAddr);
      if (helperBadge) {
        const formatted = formatHeader24hBadge(helperBadge.text ?? helperBadge.num);
        if (formatted) return formatted;
      }
    } catch {}
    const memHit = (normChain ? aveHeader24hMemMap.get(normChain + ':' + normAddr) : null) || aveHeader24hMemMap.get('*:' + normAddr);
    if (memHit) return { num: memHit.num, text: memHit.text, down: memHit.down, flat: memHit.flat };
    if (typeof localStorage === 'undefined') return null;
    try {
      const rawMetrics = localStorage.getItem('xxyy_ave_tok_metrics_v1');
      if (rawMetrics) {
        const map = JSON.parse(rawMetrics);
        if (map && typeof map === 'object') {
          const direct = normChain ? map[normChain + ':' + normAddr] : null;
          const directRaw = direct ? (direct.pct24h !== undefined && direct.pct24h !== null && String(direct.pct24h).trim() !== '' ? direct.pct24h : direct.pct24hNum) : null;
          if (directRaw !== undefined && directRaw !== null && String(directRaw).trim() !== '') {
            const b = formatHeader24hBadge(directRaw);
            if (b) return b;
          }
          for (const [k, v] of Object.entries(map)) {
            if (!v || typeof v !== 'object') continue;
            const rawV = (v.pct24h !== undefined && v.pct24h !== null && String(v.pct24h).trim() !== '') ? v.pct24h : v.pct24hNum;
            if (rawV === undefined || rawV === null || String(rawV).trim() === '') continue;
            const vc = normHeaderChain(v.chain || (k.includes(':') ? k.split(':')[0] : ''));
            const vaRaw = String(v.address || (k.includes(':') ? k.slice(k.indexOf(':') + 1) : '')).trim();
            const va = /^0x/i.test(vaRaw) ? vaRaw.toLowerCase() : vaRaw;
            if (!va || (va !== normAddr && va.toLowerCase() !== normAddr.toLowerCase())) continue;
            if (normChain && vc && vc !== normChain) continue;
            const b = formatHeader24hBadge(rawV);
            if (b) return b;
          }
        }
      }
    } catch {}
    const scanItemList = list => {
      if (!Array.isArray(list)) return null;
      for (const it of list) {
        if (!it || typeof it !== 'object') continue;
        const iaRaw = String(it.address || '').trim();
        if (!iaRaw) continue;
        const ia = /^0x/i.test(iaRaw) ? iaRaw.toLowerCase() : iaRaw;
        if (ia !== normAddr && ia.toLowerCase() !== normAddr.toLowerCase()) continue;
        const ic = normHeaderChain(it.chain || '');
        if (normChain && ic && ic !== normChain) continue;
        const rawPct = [it.pct24h, it.pcts?.['24h'], it.pct24hNum]
          .find(v => v !== undefined && v !== null && String(v).trim() !== '');
        const b = formatHeader24hBadge(rawPct);
        if (b) return b;
      }
      return null;
    };
    try {
      const warm = JSON.parse(localStorage.getItem('xxyy_ave_warm_v1') || '{}');
      for (const entry of Object.values(warm || {})) {
        const hit = scanItemList(entry?.items);
        if (hit) return hit;
      }
    } catch {}
    try {
      const rec = JSON.parse(localStorage.getItem('xxyy_ave_recent_v1') || '[]');
      const items = Array.isArray(rec) ? rec : (Array.isArray(rec?.items) ? rec.items : []);
      const hit = scanItemList(items);
      if (hit) return hit;
    } catch {}
    return null;
  }

  function scheduleAveHeader24hFetch(chain, addr) {
    if (typeof fetch !== 'function' || !chain || !addr || isHidden()) return;
    if (typeof document !== 'undefined' && document.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true') return;
    const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : String(addr).trim();
    const normChain = normHeaderChain(chain);
    const key = normChain + ':' + normAddr;
    if (aveHeader24hFetchInFlight.has(key)) return;
    const now = Date.now();
    if (now - (aveHeader24hFetchCooldown.get(key) || 0) < 15000) return;
    aveHeader24hFetchCooldown.set(key, now);
    aveHeader24hFetchInFlight.add(key);

    const origins = getAveHeaderApiOrigins();
    const headers = { 'Ave-Platform': 'web', 'Ave-Storage': 'unified' };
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

    const chainParams = normChain === 'eth'
      ? ['eth', 'ethereum']
      : (normChain === 'hyperliquid' ? ['hyperliquid', 'hyperevm'] : [normChain]);
    Promise.resolve().then(async () => {
      for (const chParam of chainParams) {
        const ep = `/v2api/token_info/v1/token/detail?token_id=${encodeURIComponent(addr + '-' + chParam)}`;
        for (const origin of origins) {
          try {
            const res = await fetch(origin + ep, { method: 'GET', headers });
            if (!res || !res.ok || res.status !== 200) continue;
            const body = await res.json();
            const t = body?.data?.token;
            if (!t || typeof t !== 'object') continue;
            const pairs = Array.isArray(body.data.pairs) ? body.data.pairs : [];
            const pair = pairs.slice().sort((a, b) => (Number(b?.volume_u_24h) || 0) - (Number(a?.volume_u_24h) || 0))[0] || null;
            const rawPct = [pair?.price_change_24h, pair?.price_change, t.price_change_24h, t.price_change]
              .find(v => v !== undefined && v !== null && String(v).trim() !== '');
            if (rawPct !== undefined && rememberAveHeader24h(normChain, addr, rawPct)) {
              if (!isHidden()) syncHeaderToken24h();
              return;
            }
          } catch {}
        }
      }
    }).finally(() => {
      aveHeader24hFetchInFlight.delete(key);
    });
  }

  function isExcludedHeaderBarEl(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.tagName === 'HEADER' || el.tagName === 'MAIN' || el.tagName === 'BODY' || el.tagName === 'HTML') return true;
    if (el.closest?.('header, [data-xxav-sb-dock], [data-xxav-sb], [data-xxav-footer], [data-xxav-history-bar], [style*="--token-history-height"], .el-popper, .el-dialog, .el-drawer, .ave-table-on-page, iframe')) return true;
    if (el.querySelector?.('.ave-table-on-page, .el-table-v2, table, iframe[id^="tradingview_"], iframe[data-xxav-chart]')) return true;
    return false;
  }

  function isHeaderBarVisible(el) {
    if (!el || el.hidden) return false;
    if (typeof getComputedStyle === 'function') {
      try {
        const cs = getComputedStyle(el);
        if (cs?.display === 'none' || cs?.visibility === 'hidden') return false;
        if (cs?.flexDirection && cs.flexDirection.startsWith('column')) return false;
      } catch {}
    }
    return true;
  }

  let cachedTokenInfoHeader = null;

  function findTokenInfoHeaderBar() {
    if (typeof document === 'undefined') return null;
    const curPath = typeof location !== 'undefined' ? (location.pathname || '') : '';
    if (
      cachedTokenInfoHeader
      && cachedTokenInfoHeader.path === curPath
      && cachedTokenInfoHeader.el?.isConnected
      && !cachedTokenInfoHeader.el.hidden
      && !isExcludedHeaderBarEl(cachedTokenInfoHeader.el)
    ) {
      return cachedTokenInfoHeader.el;
    }
    const mainRoot = findMainRoot();
    if (!mainRoot) return null;
    const candidates = [];
    const csFn = typeof getComputedStyle === 'function' ? getComputedStyle : null;
    const CHART_TOOLBAR_RE = /(?:\bIndicators\b|气泡|线条|\bBubbles\b|\bLines\b)/i;
    const MULTI_TF_RE = /\b(?:1s|5s|15s|30s)\b[\s\S]{0,40}\b(?:1m|5m|15m|1h)\b/i;
    const STRONG_METRICS_RE = /(?:\$[\d.,]|MC|Mkt\s*Cap|Market\s*Cap|Liq|Liquidity|Vol|Price|市值|价格|流动性)/i;
    const isChartToolbarEl = el => {
      const txt = String(el?.textContent || '').trim();
      return Boolean(txt && (CHART_TOOLBAR_RE.test(txt) || MULTI_TF_RE.test(txt)));
    };
    const isHorizontalFlex = el => {
      const cls = String(el?.className || '');
      if (csFn) {
        try {
          const cs = csFn(el);
          if (cs?.display === 'none' || cs?.visibility === 'hidden') return false;
          if (cs?.display && cs.display.includes('flex')) {
            return !cs.flexDirection || !cs.flexDirection.startsWith('column');
          }
          if (cs?.display && cs.display !== 'flex' && cs.display !== 'inline-flex') {
            if (!/\bflex\b/.test(cls)) return false;
          }
        } catch {}
      }
      if (/\bflex-col\b/.test(cls) && !/\b(?:md:|lg:)?flex-row\b/.test(cls)) return false;
      return /\bflex\b/.test(cls) || /\bflex-row\b/.test(cls);
    };
    const TITLE_ANCHOR_SEL = 'h1, .token-name, [class*="token-symbol"], .tokenName1, .tokenName2';
    const INFO_BAR_SEL = '[data-xxav-token-header], div.info, [class*="token-info"], [class*="token-header"], [class*="coin-info"]';
    const pushCand = (el, boost = 0) => {
      if (!el || isExcludedHeaderBarEl(el) || !isHeaderBarVisible(el)) return;
      if (isChartToolbarEl(el)) return;
      if (el.querySelector?.('[role="tablist"]')) return;
      if (candidates.some(c => c.el === el)) return;
      const r = el.getBoundingClientRect?.();
      if (r && r.width > 0 && (r.height === 0 || r.width < 160)) return;
      if (r && r.height > 160) return;
      const txt = String(el.textContent || '').trim();
      if (!txt || txt.length > 720) return;
      const flexBonus = isHorizontalFlex(el) ? 45 : 0;
      const hasStrong = STRONG_METRICS_RE.test(txt);
      const hasH1 = Boolean(el.querySelector?.(TITLE_ANCHOR_SEL));
      const matchesBarSel = Boolean(el.matches?.(INFO_BAR_SEL));
      if (!hasStrong && !hasH1 && !matchesBarSel) return;
      let sc = boost + flexBonus;
      if (hasStrong) sc += 45;
      if (hasH1) sc += 35;
      if (hasH1 && hasStrong) sc += 30;
      if ((el.children?.length || 0) >= 2) sc += 20;
      if (r && r.width >= 360) sc += 35;
      if (r && r.width >= 600) sc += 30;
      if (r && r.height >= 24 && r.height <= 120) sc += 25;
      if (el.matches?.('div.info') && isHorizontalFlex(el)) sc += 30;
      candidates.push({ el, score: sc, width: r?.width || 0 });
    };

    const chartFrame = findChartFrame();
    const chartWrap = mainRoot.querySelector?.('[data-xxav-chart-wrap]') || chartFrame;
    if (chartWrap) {
      let cur = chartWrap;
      for (let i = 0; i < 4 && cur && cur !== mainRoot; i++) {
        let prev = cur.previousElementSibling;
        while (prev) {
          const matchSel = prev.matches?.(INFO_BAR_SEL)
            || prev.querySelector?.(TITLE_ANCHOR_SEL + ', [class*="price"], div.info');
          if (matchSel && !isExcludedHeaderBarEl(prev)) {
            if (isHeaderBarVisible(prev)) {
              pushCand(prev, 100 - i * 10);
            }
            const prevW = prev.getBoundingClientRect?.()?.width || 0;
            let inspected = 0;
            for (const inner of prev.querySelectorAll?.('div') || []) {
              if (++inspected > 60) break;
              if (!isExcludedHeaderBarEl(inner) && isHeaderBarVisible(inner)
                && (inner.matches?.('div.info') || inner.querySelector?.(TITLE_ANCHOR_SEL + ', [class*="price"]'))) {
                const innerW = inner.getBoundingClientRect?.()?.width || 0;
                const spansFull = !prevW || !innerW || innerW >= prevW * 0.82;
                pushCand(inner, (!isHeaderBarVisible(prev) || spansFull) ? (98 - i * 10) : (65 - i * 10));
              }
            }
          }
          prev = prev.previousElementSibling;
        }
        cur = cur.parentElement;
      }
    }

    for (const sel of ['[data-xxav-token-header]', 'div.info.flex', '[class*="token-info"]', '[class*="token-header"]', '[class*="coin-info"]']) {
      for (const el of mainRoot.querySelectorAll?.(sel) || []) {
        if (el.closest?.('[class*="history"], [class*="token-history"]')) continue;
        pushCand(el, 70);
      }
    }

    for (const anchor of mainRoot.querySelectorAll?.(TITLE_ANCHOR_SEL) || []) {
      if (isExcludedHeaderBarEl(anchor) || !isHeaderBarVisible(anchor)) continue;
      let bar = anchor.parentElement;
      for (let depth = 0; depth < 5 && bar && bar !== mainRoot; depth++) {
        if (!isExcludedHeaderBarEl(bar) && isHeaderBarVisible(bar)) {
          const r = bar.getBoundingClientRect?.();
          if (!r || !r.height || r.height <= 140) {
            pushCand(bar, 50 + depth * 2);
          }
        }
        bar = bar.parentElement;
      }
    }

    if (!candidates.length) return null;
    for (const cand of candidates) {
      let anc = cand.el.parentElement;
      for (let up = 0; up < 3 && anc && anc !== mainRoot && anc !== document.body && anc !== root; up++, anc = anc.parentElement) {
        const ancEntry = candidates.find(c => c.el === anc);
        if (ancEntry && isHorizontalFlex(anc)) {
          const innerIsShrinkTokenBox = Boolean(
            cand.el.classList?.contains('shrink-0')
            && (cand.el.matches?.('[class*="token-info"]') || anc.matches?.('div.info'))
          );
          if (innerIsShrinkTokenBox || (ancEntry.width && cand.width && ancEntry.width > cand.width * 1.15)) {
            cand.score -= 60;
            break;
          }
        }
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    cachedTokenInfoHeader = { path: curPath, el: candidates[0].el };
    return candidates[0].el;
  }

  function removeHeaderToken24h(keepEl = null, keepHost = null) {
    if (typeof document === 'undefined') return;
    for (const el of document.querySelectorAll?.('[data-xxav-header-24h]') || []) {
      if (el !== keepEl) el.remove?.();
    }
    for (const hostEl of document.querySelectorAll?.('[data-xxav-header-24h-host]') || []) {
      if (hostEl !== keepHost) hostEl.removeAttribute?.('data-xxav-header-24h-host');
    }
  }

  function syncHeaderToken24h() {
    if (typeof document === 'undefined' || typeof location === 'undefined') return null;
    const tok = parseAveTokenDetailRoute(location.pathname || '', location.search || '');
    if (!tok || !state.allowed || state.mode === 'native' || state.opts?.headerToken24h === false) {
      removeHeaderToken24h();
      return null;
    }
    const badge = readToken24hPctForHeader(tok.chain, tok.address);
    if (!badge) {
      removeHeaderToken24h();
      scheduleAveHeader24hFetch(tok.chain, tok.address);
      return null;
    }
    const bar = findTokenInfoHeaderBar();
    if (!bar) {
      removeHeaderToken24h();
      return null;
    }
    const existing = [...(document.querySelectorAll?.('[data-xxav-header-24h]') || [])];
    let el = existing.find(node => node.parentElement === bar) || null;
    removeHeaderToken24h(el, bar);
    if (bar.getAttribute?.('data-xxav-header-24h-host') !== 'true') {
      bar.setAttribute?.('data-xxav-header-24h-host', 'true');
    }
    if (!el) {
      el = document.createElement('span');
      el.className = 'xxav-hdr-24h';
      el.dataset.xxavHeader24h = 'true';
      el.setAttribute('data-xxav-header-24h', 'true');
      const lbl = document.createElement('span');
      lbl.className = 'xxav-hdr-24h-lbl';
      lbl.textContent = '24h';
      const val = document.createElement('span');
      val.className = 'xxav-hdr-24h-val';
      el.append(lbl, val);
    }
    let valEl = el.querySelector?.('.xxav-hdr-24h-val');
    if (!valEl) {
      valEl = document.createElement('span');
      valEl.className = 'xxav-hdr-24h-val';
      el.append(valEl);
    }
    if (valEl.textContent !== badge.text) valEl.textContent = badge.text;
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
    if (el.parentElement !== bar || el !== bar.lastElementChild) {
      bar.append(el);
    }
    return el;
  }

  globalThis.xxAveHelpers = {
    classifyActivityRow,
    isAveDarkPage,
    parseRgbColor,
    syncHeaderToken24h
  };

  const isTop = typeof window === 'undefined' || typeof top === 'undefined' || top === window;
  const isAveHost = typeof location !== 'undefined'
    && typeof document !== 'undefined'
    && /(?:^|\.)ave\.ai$/i.test(location.hostname || '');
  if (!isAveHost || !isTop || globalThis.xxAveSync) return;

  const IS_MAC = typeof navigator !== 'undefined'
    && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform || '');
  const XX_UI_FONT = '"XXYY Inter","Segoe UI Variable Text","Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei UI","Microsoft YaHei",system-ui,-apple-system,sans-serif';

  const root = document.documentElement;
  const version = typeof chrome !== 'undefined' && chrome.runtime?.getManifest ? chrome.runtime.getManifest().version : '1.6.0';
  const forced = typeof matchMedia === 'function'
    ? matchMedia('(forced-colors: active)')
    : { matches: false, addEventListener: () => {} };

  const COPY = {
    zh: {
      brand: 'Ave · XXYY',
      xxyy: 'XXYY 外观',
      native: 'Ave 原版',
      mixed: '已自定义',
      lightWarn: '检测到 Ave 处于浅色模式，请切换至深色模式或点击强制启用',
      toggleTip: IS_MAC ? '一键切换 XXYY / Ave 原版 (⌥+⇧+X)' : '一键切换 XXYY / Ave 原版 (Alt+Shift+X)',
      openTip: IS_MAC ? '打开 Ave XXYY 快捷设置面板 (⌥+X)' : '打开 Ave XXYY 快捷设置面板 (Alt+X)',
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
        sidebarCollapsed: '收起边栏',
        sidebarNewTab: '新标签打开',
        trackToken24h: '追踪 24h 涨跌',
        headerToken24h: '代币栏 24h 涨跌',
        quickNav: '快捷导航'
      },
      navTitle: '顶栏快捷导航',
      navItems: {
        recent: '最近浏览',
        hold: '持仓',
        fav: '自选',
        hot: '热门',
        track: '追踪',
        social: '社媒'
      },
      recentTitle: '最近浏览',
      recentEmpty: '暂无最近浏览代币',
      pickNavTitle: '自定义快捷导航',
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
      shortOff: 'Ave'
    },
    en: {
      brand: 'Ave · XXYY',
      xxyy: 'XXYY',
      native: 'Ave original',
      mixed: 'Mixed',
      lightWarn: 'Ave is in Light Mode. Switch Ave to Dark Mode or force enable.',
      toggleTip: IS_MAC ? 'Toggle XXYY / Ave original (⌥+⇧+X)' : 'Toggle XXYY / Ave original (Alt+Shift+X)',
      openTip: IS_MAC ? 'Open Ave XXYY quick settings (⌥+X)' : 'Open Ave XXYY quick settings (Alt+X)',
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
        sidebarCollapsed: 'Collapsed',
        sidebarNewTab: 'New tab',
        trackToken24h: 'Track 24h %',
        headerToken24h: 'Header 24h %',
        quickNav: 'Quick nav'
      },
      navTitle: 'Top quick nav',
      navItems: {
        recent: 'Recent',
        hold: 'Portfolio',
        fav: 'Watchlist',
        hot: 'Trending',
        track: 'Track',
        social: 'Social'
      },
      recentTitle: 'Recently viewed',
      recentEmpty: 'No recent tokens yet',
      pickNavTitle: 'Customize quick nav',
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
      shortOff: 'Ave'
    }
  };

  let state = {
    mode: 'xxyy',
    language: 'zh',
    parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' },
    opts: { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...(globalThis.xxAvePrefs?.defaults || { forceDark: false, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false, trackToken24h: true, headerToken24h: true, quickNav: false, navItems: ['recent', 'hold', 'fav', 'hot', 'track', 'social'] }) },
    allowed: true
  };
  let ready = false;
  let lastHref = location.href;
  let scanTimer = 0;
  let scanRafId = 0;
  let scanIncludeSidebar = false;
  let observedBody = null;
  let observersConnected = false;
  let lastTapEnabledEmitted = null;

  let cachedMainRoot = null;
  let cachedChartFrame = null;
  let cachedDashRef = null;
  let cachedTradePaneRef = null;
  let cachedFooterBarEl = null;
  let cachedHistoryStripEl = null;
  let cachedTriggerMount = null;
  let cachedFooterMount = null;
  let cachedQuickNavMount = null;
  let cachedChartParentRef = null;

  let triggerHost, triggerRefs, floatingMode = false, floatBottom = 52, rejectedHeader = null;
  let footerHost, footerRefs;
  let quickNavHost = null, quickNavSig = '', activeQuickNavKey = '';
  let quickNavPopHost = null, quickNavPopKind = '', quickNavPopAnchor = null;
  let popoverHost, popoverShadow, popoverBox, popoverOpen = false, lastAnchor = null, lastPopoverHtml = '', pointerDownInPopover = false;
  let chartBarHost, chartBarRefs, chartFrameRef = null;
  let chartWatchMut = null, chartPollTimer = 0;

  const XX_MONO_FONT = '"IBM Plex Mono","Cascadia Mono",Consolas,ui-monospace,SFMono-Regular,Menlo,monospace';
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
    const p = globalThis.xxAvePrefs;
    return typeof p?.cleanViewZoom === 'function' ? p.cleanViewZoom(raw) : localCleanViewZoom(raw);
  }
  function resolveCleanViewZoomScopes(raw) {
    const p = globalThis.xxAvePrefs;
    return typeof p?.cleanViewZoomScopes === 'function' ? p.cleanViewZoomScopes(raw) : localCleanViewZoomScopes(raw);
  }
  function resolveComputeUiZoom(rawZoom) {
    const p = globalThis.xxAvePrefs;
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
    const p = globalThis.xxAvePrefs;
    const vz = resolveCleanViewZoom(rawZoom);
    state.opts = { ...(state.opts || {}), viewZoom: vz };
    if (!p) return;
    if (typeof p.setViewZoom === 'function') return p.setViewZoom(vz);
    if (typeof p.opt === 'function') return p.opt('viewZoom', vz);
    if (typeof p.setOpt === 'function') return p.setOpt('viewZoom', vz);
  }
  function commitViewZoomScope(scopeKey, enabled) {
    if (!VIEW_ZOOM_SCOPE_KEYS.includes(scopeKey)) return;
    const p = globalThis.xxAvePrefs;
    const curScopes = resolveCleanViewZoomScopes(state.opts?.viewZoomScopes);
    const nextScopes = { ...curScopes, [scopeKey]: Boolean(enabled) };
    state.opts = { ...(state.opts || {}), viewZoomScopes: nextScopes };
    if (!p) return;
    if (typeof p.setViewZoomScope === 'function') return p.setViewZoomScope(scopeKey, Boolean(enabled));
    if (typeof p.setViewZoomScopes === 'function') return p.setViewZoomScopes(nextScopes);
  }
  function commitTokenPriceTop(rawVal) {
    const val = Boolean(rawVal);
    const p = globalThis.xxAvePrefs;
    state.opts = { ...(state.opts || {}), tokenPriceTop: val };
    if (!p) return;
    if (typeof p.setTokenPriceTop === 'function') return p.setTokenPriceTop(val);
    if (typeof p.opt === 'function') return p.opt('tokenPriceTop', val);
    if (typeof p.setOpt === 'function') return p.setOpt('tokenPriceTop', val);
  }
  function commitTrackToken24h(rawVal) {
    const val = rawVal !== false;
    const p = globalThis.xxAvePrefs;
    state.opts = { ...(state.opts || {}), trackToken24h: val };
    if (!p) return;
    if (typeof p.setTrackToken24h === 'function') return p.setTrackToken24h(val);
    if (typeof p.opt === 'function') return p.opt('trackToken24h', val);
    if (typeof p.setOpt === 'function') return p.setOpt('trackToken24h', val);
  }
  function commitHeaderToken24h(rawVal) {
    const val = rawVal !== false;
    const p = globalThis.xxAvePrefs;
    state.opts = { ...(state.opts || {}), headerToken24h: val };
    if (typeof syncHeaderToken24h === 'function') syncHeaderToken24h();
    if (!p) return;
    if (typeof p.setHeaderToken24h === 'function') return p.setHeaderToken24h(val);
    if (typeof p.opt === 'function') return p.opt('headerToken24h', val);
    if (typeof p.setOpt === 'function') return p.setOpt('headerToken24h', val);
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
    const p = globalThis.xxAvePrefs;
    if (!p) return;
    const w = clampColWidth(rawWidth, p.DEFAULT_COL_WIDTH || DEFAULT_COL_WIDTH);
    const nextCols = patchSidebarColOpts(colId, { width: w });
    if (typeof p.setColWidth === 'function') return p.setColWidth(colId, w);
    if (typeof p.setCols === 'function') return p.setCols(nextCols);
    if (typeof p.updateCol === 'function') return p.updateCol(colId, { width: w });
  }
  function commitColBg(colId, rawBg) {
    const p = globalThis.xxAvePrefs;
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
    return globalThis.xxAvePrefs?.getColFontPreset?.(col) ?? localDetectColFontPreset(col);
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
    const p = globalThis.xxAvePrefs;
    if (!p) return;
    const key = String(rawPreset || '').trim().toLowerCase();
    const fonts = buildColPresetFonts(key);
    if (!fonts) return;
    const nextCols = patchSidebarColOpts(colId, { fonts });
    if (typeof p.applyColFontPreset === 'function') return p.applyColFontPreset(colId, key);
    if (typeof p.updateCol === 'function') return p.updateCol(colId, { fonts });
    if (typeof p.setCols === 'function') return p.setCols(nextCols);
  }

  const OWN_MUT_SEL = '[data-xxav-sb-dock],[data-xxav-sb],[data-xxav-sb-frame],[data-xxav-frame],[data-xxyy-ave-trigger],[data-xxyy-ave-ui],[data-xxyy-ave-popover-host],[data-xxyy-ave-chart-bar],[data-xxav-spa-temp],[data-xxav-footer-switch],[data-xxav-quicknav],[data-xxav-quicknav-pop],[data-xxav-header-24h]';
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

  const escHtml = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const t = () => COPY[state.language === 'zh' ? 'zh' : 'en'];

  function callPrefs(method, ...args) {
    const p = globalThis.xxAvePrefs;
    if (!p) return;
    const aliases = {
      mode: ['setMode', 'mode'],
      part: ['setPart', 'part'],
      opt: ['setOpt', 'opt'],
      lang: ['setLanguage', 'lang'],
      navItems: ['setNavItems'],
      addCol: ['addCol'],
      reset: ['reset']
    };
    for (const name of (aliases[method] || [method])) {
      if (typeof p[name] === 'function') return p[name](...args);
    }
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
    for (const el of document.querySelectorAll('[' + name + ']') || []) {
      if (el !== keepEl) el.removeAttribute(name);
    }
  }

  function clearDomCaches() {
    cachedTokenInfoHeader = null;
    cachedMainRoot = null;
    cachedChartFrame = null;
    cachedDashRef = null;
    cachedTradePaneRef = null;
    cachedFooterBarEl = null;
    cachedHistoryStripEl = null;
    cachedTriggerMount = null;
    cachedFooterMount = null;
    cachedQuickNavMount = null;
    cachedChartParentRef = null;
  }

  function findMainRoot() {
    if (cachedMainRoot?.isConnected) return cachedMainRoot;
    cachedMainRoot = document.querySelector('main') || document.querySelector('#__nuxt') || document.body;
    return cachedMainRoot;
  }

  function findChartFrame() {
    if (cachedChartFrame?.isConnected && cachedChartFrame.parentElement) return cachedChartFrame;
    cachedChartFrame = document.querySelector('iframe[data-xxav-chart="xxyy"]')
      || document.querySelector('iframe[id^="tradingview_"][title="Financial Chart"], iframe[id^="tradingview_"], iframe[title="Financial Chart"], iframe[src*="tradingview"]');
    return cachedChartFrame;
  }

  function findDashboardContainer(mainRoot) {
    if (!mainRoot) return null;
    if (cachedDashRef && cachedDashRef.mainRoot === mainRoot && cachedDashRef.el?.isConnected && !cachedDashRef.el.closest('[data-xxav-sb-dock], [data-xxav-sb]')) {
      return cachedDashRef.el;
    }
    const direct = mainRoot.querySelector('.ave-table-on-page');
    if (direct && !direct.closest('[data-xxav-sb-dock], [data-xxav-sb]')) {
      cachedDashRef = { mainRoot, el: direct };
      return direct;
    }
    const DASH_TAB_RE = /^(?:交易历史|我的仓位|持币人|LP|关注地址|我的交易|开发者代币|activity|holders|traders|positions|orders|trades)$/i;
    for (const tablist of mainRoot.querySelectorAll('[role="tablist"], .el-tabs__nav') || []) {
      if (tablist.closest('header, [data-xxav-footer], [data-xxav-sb-dock], [data-xxav-sb], .el-popper, .el-dialog, .el-drawer')) continue;
      const tabs = [...(tablist.querySelectorAll('[role="tab"], .el-tabs__item') || [])];
      const hits = tabs.filter(tab => DASH_TAB_RE.test((tab.textContent || '').trim())).length;
      if (hits >= 2) {
        const hitEl = tablist.closest('.ave-table-on-page') || tablist.parentElement;
        cachedDashRef = { mainRoot, el: hitEl };
        return hitEl;
      }
    }
    return null;
  }

  function findTradePane(mainRoot) {
    if (!mainRoot) return null;
    if (cachedTradePaneRef && cachedTradePaneRef.mainRoot === mainRoot && cachedTradePaneRef.el?.isConnected && !cachedTradePaneRef.el.closest('[data-xxav-sb-dock], [data-xxav-sb]')) {
      return cachedTradePaneRef.el;
    }
    const explicit = mainRoot.querySelector('div.w-360px');
    if (explicit && !explicit.closest('[data-xxav-sb-dock], [data-xxav-sb]')) {
      cachedTradePaneRef = { mainRoot, el: explicit };
      return explicit;
    }
    const workspace = mainRoot.querySelector('div.flex.gap-1px.min-w-0.w-full') || mainRoot.querySelector('div.flex.min-w-0');
    if (workspace) {
      for (const child of workspace.children || []) {
        if (!child || child.matches?.('[data-xxav-sb-dock], [data-xxav-sb]') || child.querySelector?.('iframe[id^="tradingview_"], .ave-table-on-page')) continue;
        const r = child.getBoundingClientRect?.();
        if (r && r.width >= 260 && r.width <= 460 && r.height >= 240) {
          cachedTradePaneRef = { mainRoot, el: child };
          return child;
        }
      }
    }
    return null;
  }

  function findFooterBar() {
    if (cachedFooterBarEl?.isConnected && !cachedFooterBarEl.closest?.('[data-xxav-sb-dock], [data-xxav-sb]')) {
      return cachedFooterBarEl;
    }
    for (const el of document.querySelectorAll('footer, #__nuxt > div > div:last-child') || []) {
      if (!el || el.tagName === 'HEADER' || el.closest?.('[data-xxav-sb-dock], [data-xxav-sb]')) continue;
      if (el.querySelector?.('iframe[id^="tradingview_"], .ave-table-on-page, main')) continue;
      const r = el.getBoundingClientRect?.();
      if (!r || r.height < 20 || r.height > 64 || r.width < 300) continue;
      if (r.top < (window.innerHeight || 800) * 0.6) continue;
      cachedFooterBarEl = el;
      return el;
    }
    return null;
  }

  function findHistoryStrip() {
    if (cachedHistoryStripEl?.isConnected) return cachedHistoryStripEl;
    const header = document.querySelector('header');
    const next = header?.nextElementSibling;
    if (!next || next.tagName === 'MAIN' || next.tagName === 'HEADER') return null;
    if (next.querySelector?.('main, iframe[id^="tradingview_"], .ave-table-on-page, [data-xxav-sb-dock]')) return null;
    const r = next.getBoundingClientRect?.();
    if (r && r.height > 0 && r.height <= 46) {
      cachedHistoryStripEl = next;
      return next;
    }
    return null;
  }

  function tagActivityRows(dash) {
    const scope = dash || document;
    const rows = scope.querySelectorAll?.('.el-table-v2__row, .ave-table-on-page .el-table__row, [data-xxav-dashboard="true"] .el-table__row') || [];
    const pendingWrites = [];
    for (const row of rows) {
      if (!row || row.closest?.('[data-xxav-sb-dock], [data-xxav-sb]')) continue;
      const cells = row.querySelectorAll?.('.el-table-v2__row-cell, td');
      const c0 = (cells && cells.length > 0 ? cells[0] : null) || row.cells?.[0] || row.children?.[0] || null;
      const c1 = (cells && cells.length > 1 ? cells[1] : null) || row.cells?.[1] || row.children?.[1] || null;
      const c0Sub = c0?.querySelector?.('span, div, b, strong');
      const c1Sub = c1?.querySelector?.('span, div, b, strong');
      const sideTextSig = [
        getClassString(c0), c0?.style?.color || '', c0Sub ? getClassString(c0Sub) : '', c0Sub?.style?.color || '', c0?.textContent || '',
        getClassString(c1), c1?.style?.color || '', c1Sub ? getClassString(c1Sub) : '', c1Sub?.style?.color || '', c1?.textContent || '',
        (!c0 && !c1) ? (row.textContent || '') : ''
      ].join('\x00');
      const rowClassSig = getClassString(row);
      if (row._xxLastSideText === sideTextSig && row._xxLastRowClass === rowClassSig && row._xxLastSide !== undefined) {
        pendingWrites.push([row, row._xxLastSide || null]);
        continue;
      }
      const side = classifyActivityRow(row) || '';
      row._xxLastSideText = sideTextSig;
      row._xxLastRowClass = rowClassSig;
      row._xxLastSide = side;
      pendingWrites.push([row, side || null]);
    }
    for (const [row, side] of pendingWrites) {
      attr(row, 'data-xxav-side', side);
    }
  }

  function tagStructure() {
    const mainRoot = findMainRoot();
    const wantSurface = state.allowed && state.parts.surface === 'xxyy';
    const wantChart = state.allowed && state.parts.chart === 'xxyy';
    const wantDashboard = state.allowed && state.parts.dashboard === 'xxyy';
    const wantPanels = state.allowed && state.parts.panels === 'xxyy';

    // Batch all DOM reads before performing attribute mutations.
    const historyStrip = wantSurface ? findHistoryStrip() : null;
    const chartFrame = wantChart ? findChartFrame() : null;
    const chartWrap = chartFrame?.parentElement && !chartFrame.parentElement.closest?.('[data-xxav-sb-dock]') ? chartFrame.parentElement : null;
    const dash = wantDashboard ? findDashboardContainer(mainRoot) : null;
    const tradePane = wantPanels ? findTradePane(mainRoot) : null;
    const footerBar = wantPanels ? findFooterBar() : null;

    clearAttrEverywhere('data-xxav-history-bar', historyStrip);
    attr(historyStrip, 'data-xxav-history-bar', historyStrip ? 'true' : null);

    clearAttrEverywhere('data-xxav-chart-wrap', chartWrap);
    attr(chartWrap, 'data-xxav-chart-wrap', chartWrap ? 'true' : null);

    clearAttrEverywhere('data-xxav-dashboard', dash);
    attr(dash, 'data-xxav-dashboard', dash ? 'true' : null);

    if (wantDashboard) {
      tagActivityRows(dash || mainRoot);
    } else {
      clearAttrEverywhere('data-xxav-side');
    }

    clearAttrEverywhere('data-xxav-trade-pane', tradePane);
    attr(tradePane, 'data-xxav-trade-pane', tradePane ? 'true' : null);
    clearAttrEverywhere('data-xxav-footer', footerBar);
    attr(footerBar, 'data-xxav-footer', footerBar ? 'true' : null);
  }

  function statusTone() {
    if (state.mode === 'native') return 'off';
    if (!state.allowed || state.mode === 'mixed') return 'warn';
    return 'on';
  }

  function triggerPreset() {
    root.dataset.xxyyAveTriggerPreset = String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6);
    setTimeout(syncChartStateUI, 90);
  }

  function syncChartStateUI() {
    const f = findChartFrame();
    const hasChart = Boolean(f && f.dataset?.xxavChart === 'xxyy');
    const presetActive = f?.dataset?.xxavPresetActive === 'true';
    if (chartBarRefs) {
      attr(chartBarRefs.preset, 'aria-pressed', String(presetActive));
    }
    if (popoverBox) {
      const btn = popoverBox.querySelector?.('[data-action="preset1m"]');
      if (btn) {
        if (btn.disabled !== !hasChart) btn.disabled = !hasChart;
        attr(btn, 'aria-pressed', String(presetActive));
      }
    }
  }

  function ensureTrigger() {
    let header = null;
    let hdRight = null;
    let targetParent = null;
    let wantFloating = true;

    if (
      cachedTriggerMount
      && cachedTriggerMount.targetParent?.isConnected
      && (!cachedTriggerMount.header || (cachedTriggerMount.header.isConnected && cachedTriggerMount.header !== rejectedHeader))
    ) {
      header = cachedTriggerMount.header;
      hdRight = cachedTriggerMount.hdRight;
      targetParent = cachedTriggerMount.targetParent;
      wantFloating = cachedTriggerMount.wantFloating;
    } else {
      for (const h of document.querySelectorAll('header') || []) {
        if (h === rejectedHeader) continue;
        const right = h.querySelector?.('.ave-hd-right') || null;
        const r = h.getBoundingClientRect?.() || { width: 0, height: 0 };
        if ((r.height >= 24 && r.width >= 200) || (right && r.width === 0 && r.height === 0)) {
          header = h;
          hdRight = right;
          break;
        }
      }
      targetParent = header
        ? (hdRight || (() => {
          const children = [...(header.children || [])];
          for (let i = children.length - 1; i >= 0; i--) {
            const ch = children[i];
            if (!ch || ch.nodeType !== 1) continue;
            const cls = typeof ch.className === 'string' ? ch.className : '';
            if (/\b(?:el-overlay|hidden)\b/.test(cls)) continue;
            try {
              const cs = getComputedStyle(ch);
              if (cs?.display === 'none' || cs?.visibility === 'hidden') continue;
              if (String(cs?.display || '').includes('flex')) return ch;
            } catch {}
          }
          return header;
        })())
        : root;
      wantFloating = !header;
      if (targetParent) {
        cachedTriggerMount = { header, hdRight, targetParent, wantFloating };
      }
    }

    if (!triggerHost) {
      triggerHost = document.createElement('div');
      triggerHost.setAttribute('data-xxyy-ave-trigger', '');
      const shadow = triggerHost.attachShadow ? triggerHost.attachShadow({ mode: 'open' }) : triggerHost;
      const style = document.createElement('style');
      style.textContent = `
        :host{display:inline-flex;align-items:center;flex:none;line-height:normal;font-family:${XX_UI_FONT};z-index:2147483640}
        .pill{display:inline-flex;align-items:center;box-sizing:border-box;height:32px;padding:3px;gap:2px;border-radius:8px;background:linear-gradient(180deg,rgba(32,33,40,.84),rgba(19,20,24,.88));backdrop-filter:blur(18px) saturate(170%);-webkit-backdrop-filter:blur(18px) saturate(170%);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 14px rgba(0,0,0,.42);user-select:none}
        .pill[data-floating="true"]{height:28px;cursor:grab;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 8px 24px rgba(0,0,0,.58);border-color:rgba(255,255,255,.18)}
        button{appearance:none;border:0;border-radius:6px;height:24px;display:inline-flex;align-items:center;gap:5px;padding:0 8px;background:transparent;color:#fdfbfc;font:600 11px/1 ${XX_UI_FONT};cursor:pointer;white-space:nowrap}
        .pill[data-floating="true"] button{height:20px;padding:0 7px;border-radius:5px}
        button:hover{background:rgba(255,255,255,.09)}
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
          floatBottom = Math.max(12, Math.min((window.innerHeight || 800) - 48, startBottom + dy));
          triggerHost.style.bottom = floatBottom + 'px';
        }
      });
      pill.addEventListener('pointerup', () => { dragging = false; });

      mainBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (moved) { moved = false; return; }
        if (e.isTrusted !== false) togglePopover(triggerHost);
      });
      swapBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (moved) { moved = false; return; }
        if (e.isTrusted !== false) callPrefs('mode', state.mode === 'native' ? 'xxyy' : 'native');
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
        if (hdRight && targetParent === hdRight) targetParent.insertBefore(triggerHost, targetParent.firstElementChild);
        else targetParent.append(triggerHost);
        const tr = triggerHost.getBoundingClientRect?.() || { width: 0, height: 0, top: 0, right: 0 };
        let vis = true;
        try { vis = getComputedStyle(triggerHost)?.visibility !== 'hidden'; } catch {}
        const hasRealRect = tr.width > 0 || tr.height > 0;
        if (!vis || (hasRealRect && (tr.width < 36 || tr.height < 16 || tr.top < -2 || tr.right > (window.innerWidth || 1440) + 8))) {
          rejectedHeader = header;
          cachedTriggerMount = null;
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

  function ensureFooter() {
    let footer = null;
    let strip = null;
    if (cachedFooterMount && cachedFooterMount.footer?.isConnected && cachedFooterMount.strip?.isConnected) {
      footer = cachedFooterMount.footer;
      strip = cachedFooterMount.strip;
    } else {
      footer = document.querySelector('footer.footer') || document.querySelector('footer');
      if (!footer) return;
      if (typeof getComputedStyle === 'function') {
        try {
          const cs = getComputedStyle(footer);
          if (cs?.display === 'none' || cs?.visibility === 'hidden') return;
        } catch {}
      }
      strip = footer.querySelector('.strip') || footer.querySelector('.strip-wrap') || footer;
      cachedFooterMount = { footer, strip };
    }

    if (!footerHost) {
      footerHost = document.createElement('div');
      footerHost.setAttribute('data-xxyy-ave-ui', 'footer-switch');
      footerHost.setAttribute('data-xxav-footer-switch', '');
      footerHost.style.cssText = 'display:inline-flex;align-items:center;align-self:center;flex:none;line-height:normal;margin-inline:4px;z-index:2';
      const shadow = footerHost.attachShadow ? footerHost.attachShadow({ mode: 'open' }) : footerHost;
      const style = document.createElement('style');
      style.textContent = `
        :host{color-scheme:light dark}
        div{display:flex;align-items:center;padding:2px;gap:1px;border:1px solid #43444d;border-radius:4px;background:#17171a}
        button{appearance:none;box-sizing:border-box;cursor:pointer;font:600 10px/16px ${XX_UI_FONT};padding:0 5px;border:0;border-radius:2px;color:#aaacb8;background:transparent;white-space:nowrap}
        button:hover{color:#fff}
        button[aria-pressed=true]{background:#37383f;color:#fff}
        button.gear{border-left:1px solid #2e2f36;margin-left:1px;padding:0 5px}
        button:focus-visible{outline:2px solid #91adff;outline-offset:1px}
      `;
      const group = document.createElement('div');
      group.setAttribute('role', 'group');
      const btns = {};
      for (const [key, label] of [['xxyy', 'XXYY'], ['native', 'Ave']]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.dataset.mode = key;
        b.addEventListener('click', e => {
          e.stopPropagation();
          if (e.isTrusted !== false && key !== state.mode) callPrefs('mode', key);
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

    if (!footerHost.isConnected || footerHost.parentElement !== strip) {
      const spacer = strip.querySelector?.('.ft-spacer') || null;
      const anchor = (spacer && spacer.nextElementSibling && spacer.nextElementSibling !== footerHost)
        ? spacer.nextElementSibling
        : ([...(strip.children || [])].find(ch => {
          if (!ch || ch === footerHost || ch.nodeType !== 1) return false;
          const r = ch.getBoundingClientRect?.();
          return r && r.width > 0 && r.left >= ((window.innerWidth || 1440) * 0.55);
        }) || strip.lastElementChild);
      if (anchor && anchor.parentElement === strip && anchor !== footerHost) strip.insertBefore(footerHost, anchor);
      else strip.append(footerHost);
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
    fav: { labels: ['自选', 'Watchlist', 'Watch'], href: '/favorites' },
    hot: { labels: ['热门', 'Trending', 'Hot'], href: '/trending' },
    track: { labels: ['地址', '追踪', 'Wallet', 'Track'], href: '/follow/addr' },
    social: { labels: ['社媒', 'Social', 'X Tracker'], href: '/social' },
    hold: { labels: ['持仓', '盈亏', 'Portfolio', 'PnL'], href: '/positions' }
  };

  function toggleNavItem(key) {
    const pool = globalThis.xxAvePrefs?.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social'];
    const cur = Array.isArray(state.opts.navItems) ? state.opts.navItems : pool;
    let next;
    if (cur.includes(key)) {
      if (cur.length <= 1) return;
      next = cur.filter(k => k !== key);
    } else {
      const set = new Set([...cur, key]);
      next = pool.filter(k => set.has(k));
    }
    callPrefs('navItems', next);
  }

  function readAveQuickRecent() {
    try {
      const out = [];
      const seen = new Set();
      const pushItem = it => {
        if (!it?.href) return;
        const key = String(it.href).toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        out.push(it);
      };
      const saved = JSON.parse(localStorage.getItem('xxyy_ave_recent_v1') || '[]');
      if (Array.isArray(saved)) {
        for (const it of saved) pushItem(it);
      }
      const hist = JSON.parse(localStorage.getItem('searchHistoryList') || '[]');
      if (Array.isArray(hist)) {
        for (const row of hist) {
          if (!row || row.type !== 'token') continue;
          const addr = String(row.query || row.address || '').trim();
          const ch = String(row.chain || 'solana').trim().toLowerCase();
          if (!addr || !ch) continue;
          const sym = String(row.text || row.symbol || (addr.slice(0, 5) + '…' + addr.slice(-4))).trim();
          pushItem({
            title: sym,
            symbol: sym,
            chain: ch,
            href: `/token/${encodeURIComponent(addr)}-${encodeURIComponent(ch)}`,
            avatar: typeof row.icon === 'string' && /^https?:\/\//i.test(row.icon) ? row.icon : '',
            mc: '',
            pct: ''
          });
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
      const items = readAveQuickRecent();
      const rowsHtml = items.length
        ? items.map(item => `
            <a class="xxav-rec-item" href="${escHtml(item.href)}">
              <span class="xxav-rec-av">${item.avatar ? `<img src="${escHtml(item.avatar)}" alt="" referrerpolicy="no-referrer">` : escHtml(String(item.symbol || item.title || '?').slice(0, 2).toUpperCase())}</span>
              <span class="xxav-rec-sym">${escHtml(item.symbol || item.title || '')}</span>
              <span class="xxav-rec-chain">${escHtml(item.chain || '')}</span>
              ${item.mc ? `<span class="xxav-rec-mc">${escHtml(item.mc)}</span>` : ''}
            </a>`).join('')
        : `<div class="xxav-rec-empty">${escHtml(c.recentEmpty)}</div>`;
      quickNavPopHost.innerHTML = `<div class="xxav-pop-head"><span>${escHtml(c.recentTitle)}</span><span>${items.length}</span></div><div class="xxav-rec-list">${rowsHtml}</div>`;
    } else if (quickNavPopKind === 'config') {
      const pool = globalThis.xxAvePrefs?.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social'];
      const cur = Array.isArray(state.opts.navItems) ? state.opts.navItems : pool;
      quickNavPopHost.innerHTML = `
        <div class="xxav-pop-head"><span>${escHtml(c.pickNavTitle)}</span></div>
        <div class="xxav-pop-chips">
          ${pool.map(k => `<button type="button" class="xxav-pop-chip" data-qn-pick="${escHtml(k)}" aria-pressed="${cur.includes(k)}">${escHtml(c.navItems[k] || k)}</button>`).join('')}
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
    quickNavPopHost.setAttribute('data-xxav-quicknav-pop', kind);
    quickNavPopHost.addEventListener('click', e => {
      const chip = e.target.closest?.('[data-qn-pick]');
      if (chip && e.isTrusted !== false) {
        e.stopPropagation();
        toggleNavItem(chip.dataset.qnPick);
        return;
      }
      const link = e.target.closest?.('a.xxav-rec-item');
      if (link) {
        const href = link.getAttribute('href') || '';
        if (href && typeof globalThis.xxAveSidebarHelpers?.triggerAveSpaNav === 'function') {
          e.preventDefault();
          e.stopPropagation();
          globalThis.xxAveSidebarHelpers.triggerAveSpaNav(href);
        }
        closeQuickNavPop();
      }
    });
    root.append(quickNavPopHost);
    renderQuickNavPop();
  }

  function findQuickNavMount() {
    if (
      cachedQuickNavMount
      && cachedQuickNavMount.parent?.isConnected
      && (!cachedQuickNavMount.before || cachedQuickNavMount.before.parentElement === cachedQuickNavMount.parent)
    ) {
      return cachedQuickNavMount;
    }
    const strip = document.querySelector('[style*="--token-history-height"]');
    if (strip) {
      cachedQuickNavMount = { parent: strip, before: strip.lastElementChild || null };
      return cachedQuickNavMount;
    }
    const header = document.querySelector('header');
    if (header) {
      const right = header.querySelector('.ave-hd-right');
      if (right) {
        cachedQuickNavMount = { parent: right, before: triggerHost && triggerHost.parentElement === right ? triggerHost : right.firstElementChild };
        return cachedQuickNavMount;
      }
      cachedQuickNavMount = { parent: header, before: triggerHost && triggerHost.parentElement === header ? triggerHost : null };
      return cachedQuickNavMount;
    }
    return null;
  }

  function handleQuickNavAction(key, btnEl) {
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
      const footer = document.querySelector('footer.footer') || document.querySelector('footer');
      const btns = footer ? [...footer.querySelectorAll('button, a')] : [];
      const norm = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
      let hit = null;
      for (const lbl of spec.labels) {
        hit = btns.find(b => norm(b.textContent) === norm(lbl));
        if (hit) break;
      }
      if (hit) hit.click();
      else if (spec.href) globalThis.xxAveSidebarHelpers?.triggerAveSpaNav?.(spec.href);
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
      for (const stale of document.querySelectorAll?.('[data-xxav-quicknav], [data-xxav-quicknav-pop]') || []) {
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
      quickNavHost.setAttribute('data-xxav-quicknav', '');
      quickNavHost.addEventListener('click', e => {
        const btn = e.target.closest?.('button');
        if (!btn || e.isTrusted === false) return;
        e.stopPropagation();
        if (btn.dataset.qnDrop) handleQuickNavAction('recent', btn);
        else if (btn.dataset.qnCfg) openQuickNavPop('config', btn);
        else if (btn.dataset.qnKey) handleQuickNavAction(btn.dataset.qnKey, btn);
      });
    }

    const beforeEl = (mount.before && mount.before !== quickNavHost && mount.before.parentElement === mount.parent)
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
          return `<span class="xxav-qn-group"><button type="button" data-qn-key="recent" aria-pressed="${active}">${label}</button><button type="button" class="xxav-qn-drop" data-qn-drop="recent" aria-label="${escHtml(c.recentTitle)}" title="${escHtml(c.recentTitle)}">▾</button></span>`;
        }
        return `<button type="button" data-qn-key="${escHtml(k)}" aria-pressed="${active}">${label}</button>`;
      }).join('') + `<button type="button" class="xxav-qn-cfg" data-qn-cfg="1" aria-label="${escHtml(c.pickNavTitle)}" title="${escHtml(c.pickNavTitle)}">⚙</button>`;
    }
    if (quickNavPopHost) renderQuickNavPop();
  }

  function ensureChartBar() {
    const show = Boolean(state.allowed && state.parts.chart === 'xxyy');
    const f = show ? findChartFrame() : null;
    const parent = f?.parentElement;
    let canMount = false;
    if (show && f && parent) {
      if (chartBarHost?.isConnected && chartFrameRef === f && chartBarHost.parentElement === parent && cachedChartParentRef?.parent === parent && cachedChartParentRef.posNotStatic) {
        canMount = true;
      } else {
        const box = f.getBoundingClientRect?.();
        let posNotStatic = false;
        if (cachedChartParentRef && cachedChartParentRef.parent === parent) {
          posNotStatic = cachedChartParentRef.posNotStatic;
        } else {
          try { posNotStatic = Boolean(getComputedStyle(parent)?.position !== 'static'); } catch {}
          cachedChartParentRef = { parent, posNotStatic };
        }
        canMount = Boolean(box && box.width >= 260 && box.height >= 160 && posNotStatic);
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
      chartBarHost.setAttribute('data-xxyy-ave-chart-bar', '');
      chartBarHost.style.cssText = 'position:absolute;right:58px;top:6px;z-index:6;pointer-events:auto';
      const shadow = chartBarHost.attachShadow ? chartBarHost.attachShadow({ mode: 'open' }) : chartBarHost;
      const style = document.createElement('style');
      style.textContent = `
        .bar{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:6px;background:rgba(17,17,20,.82);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 12px rgba(0,0,0,.45);backdrop-filter:blur(18px) saturate(170%);-webkit-backdrop-filter:blur(18px) saturate(170%);font-family:${XX_UI_FONT}}
        button{appearance:none;border:0;border-radius:4px;height:20px;padding:0 6px;background:transparent;color:#a5a7b1;font:600 11px/1 ${XX_UI_FONT};cursor:pointer;white-space:nowrap}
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
        if (e.isTrusted !== false) triggerPreset();
      });
      gear.addEventListener('click', e => {
        e.stopPropagation();
        if (e.isTrusted !== false) togglePopover(chartBarHost);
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
      chartWatchMut.observe(f, { attributes: true, attributeFilter: ['data-xxav-chart', 'data-xxav-preset-active'] });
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
    popoverHost.setAttribute('data-xxyy-ave-ui', '');
    popoverHost.setAttribute('data-xxyy-ave-popover-host', '');
    popoverHost.style.cssText = 'position:fixed;inset:0;z-index:2147483645;pointer-events:none;display:none';
    const shadow = popoverHost.attachShadow ? popoverHost.attachShadow({ mode: 'open' }) : popoverHost;
    popoverShadow = shadow;
    const style = document.createElement('style');
    style.textContent = `
      *{box-sizing:border-box}
      .panel{position:fixed;width:308px;max-height:calc(100vh - 16px);overflow:auto;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.16) transparent;pointer-events:auto;background:linear-gradient(180deg,rgba(24,25,30,.92),rgba(14,15,18,.95));backdrop-filter:blur(22px) saturate(180%);-webkit-backdrop-filter:blur(22px) saturate(180%);color:#fdfbfc;border:1px solid rgba(255,255,255,.12);border-radius:12px;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 18px 44px rgba(0,0,0,.68);padding:12px;font:12px/1.45 ${XX_UI_FONT}}
      .panel::-webkit-scrollbar{width:5px;height:5px}
      .panel::-webkit-scrollbar-track{background:transparent}
      .panel::-webkit-scrollbar-thumb{background:rgba(255,255,255,.16);border-radius:3px}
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
      .col-width-num{width:44px;height:20px;padding:0 4px;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#fdfbfc;font:500 11px/18px ${XX_MONO_FONT};text-align:right;font-variant-numeric:tabular-nums}
      .col-width-num:focus-visible{outline:none;border-color:#568afa}
      .col-width-num:disabled{opacity:.55;cursor:not-allowed}
      .col-width-num::-webkit-outer-spin-button,.col-width-num::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
      .col-width-unit{font-size:10px;color:#7c7f8e;font-family:${XX_MONO_FONT}}
      .col-width-reset{width:18px;height:18px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#8d8f9e;font-size:11px;line-height:1}
      .col-width-reset:hover:not(:disabled){border-color:#444654;color:#fdfbfc}
      .col-width-reset:disabled{opacity:.42;cursor:not-allowed}
      .col-bgs{display:flex;flex-direction:column;gap:6px;margin-top:7px;padding-top:6px;border-top:1px dashed rgba(255,255,255,.08)}
      .col-bgs[data-disabled="true"]{opacity:.52}
      .col-bg-row{display:flex;flex-direction:column;gap:4px}
      .col-bg-head{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:18px}
      .col-bg-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#a5a7b1}
      .col-bg-hex{flex:none;padding:0 5px;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#8d8f9e;font:500 10px/16px ${XX_MONO_FONT};letter-spacing:.02em}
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
      .view-zoom-val{padding:1px 5px;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#ccced6;font:500 10px/15px ${XX_MONO_FONT};font-variant-numeric:tabular-nums}
      .view-zoom-reset{width:18px;height:18px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#8d8f9e;font-size:11px;line-height:1}
      .view-zoom-reset:hover:not(:disabled){border-color:#444654;color:#fdfbfc}
      .view-zoom-reset:disabled{opacity:.42;cursor:not-allowed}
      .view-zoom-range{width:100%;height:14px;margin:0;accent-color:#568afa;cursor:pointer}
      .view-zoom-presets{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}
      .view-zoom-preset{padding:2px 0;border-radius:4px;border:1px solid #2c2d35;background:#18181a;color:#8d8f9e;font:500 10px/15px ${XX_MONO_FONT};text-align:center}
      .view-zoom-preset:hover:not(:disabled){border-color:#444654;color:#fdfbfc}
      .view-zoom-preset[aria-pressed="true"]{background:rgba(86,138,250,.18);border-color:#568afa;color:#dce6ff;font-weight:600}
      .view-zoom-scopes{display:grid;grid-template-columns:1fr 1fr;gap:4px 8px}
      .view-zoom-scope{display:inline-flex;align-items:center;gap:5px;min-width:0;font-size:11px;color:#a5a7b1;cursor:pointer;user-select:none}
      .view-zoom-scope input[type="checkbox"]{margin:0;width:13px;height:13px;accent-color:#568afa;cursor:pointer;flex:none}
      .view-zoom-scope span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;color:#8d8f9e;font-size:11px}
    `;
    popoverBox = document.createElement('section');
    popoverBox.className = 'panel';
    popoverBox.setAttribute('role', 'dialog');
    popoverBox.setAttribute('aria-label', 'Ave · XXYY');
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
      else if (action === 'lang') callPrefs('lang', state.language === 'zh' ? 'en' : 'zh');
      else if (action === 'mode') callPrefs('mode', val);
      else if (action === 'part') callPrefs('part', part, val);
      else if (action === 'opt') {
        if (e?.isTrusted === false) return;
        if (opt === 'trackToken24h') {
          const next = state.opts?.trackToken24h === false;
          commitTrackToken24h(next);
          syncPopoverMetricOrderControlsInPlace(state.parts.sidebar === 'xxyy');
        } else if (opt === 'headerToken24h') {
          const next = state.opts?.headerToken24h === false;
          commitHeaderToken24h(next);
          syncPopoverMetricOrderControlsInPlace(state.parts.sidebar === 'xxyy');
        } else {
          const curVal = opt === 'chartDensity' ? state.opts[opt] !== false : Boolean(state.opts[opt]);
          callPrefs('opt', opt, !curVal);
        }
      }
      else if (action === 'navItem') toggleNavItem(btn.dataset.nav);
      else if (action === 'addCol') callPrefs('addCol');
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
      else if (action === 'forceDark') callPrefs('opt', 'forceDark', true);
      else if (action === 'preset1m') triggerPreset();
      else if (action === 'reset') callPrefs('reset');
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
      if (!num) return;
      e.preventDefault?.();
      commitPopoverNumberInput(num);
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
    const track24El = popoverBox.querySelector?.('[data-action="opt"][data-opt="trackToken24h"]');
    if (track24El) {
      track24El.disabled = !sidebarOn;
      track24El.setAttribute?.('aria-pressed', String(state.opts?.trackToken24h !== false));
    }
    const header24El = popoverBox.querySelector?.('[data-action="opt"][data-opt="headerToken24h"]');
    if (header24El) {
      header24El.disabled = state.mode === 'native';
      header24El.setAttribute?.('aria-pressed', String(state.opts?.headerToken24h !== false));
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
    const diagItems = [
      [zh ? '底色' : 'Surface', root.hasAttribute('data-xxyy-ave-surface') ? 'yes' : 'no', root.hasAttribute('data-xxyy-ave-surface') ? '✓' : '—'],
      [zh ? 'K线' : 'Chart', document.querySelector('iframe[data-xxav-chart="xxyy"]') ? 'yes' : 'no', document.querySelector('iframe[data-xxav-chart="xxyy"]') ? '✓' : (rawChart ? '…' : '—')],
      [zh ? '看板' : 'Board', document.querySelector('[data-xxav-dashboard]') ? 'yes' : 'no', document.querySelector('[data-xxav-dashboard]') ? '✓' : '—'],
      [zh ? '面板' : 'Panels', document.querySelector('[data-xxav-footer],[data-xxav-trade-pane]') ? 'yes' : 'no', document.querySelector('[data-xxav-footer],[data-xxav-trade-pane]') ? '✓' : '—'],
      [zh ? '边栏' : 'Sidebar', document.querySelector('[data-xxav-sb-dock]') ? 'yes' : 'no', document.querySelector('[data-xxav-sb-dock]') ? '✓' : '—']
    ];

    const segHtml = (k, cur) => `
      <div class="seg" role="group" aria-label="${c.parts[k]}">
        <button type="button" data-action="part" data-part="${k}" data-val="xxyy" aria-pressed="${cur === 'xxyy'}">XXYY</button>
        <button type="button" data-action="part" data-part="${k}" data-val="native" aria-pressed="${cur === 'native'}">Ave</button>
      </div>`;

    const chipHtml = (opt, active = true) => {
      const pressed = (opt === 'trackToken24h' || opt === 'headerToken24h' || opt === 'chartDensity')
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
            ${chipHtml('headerToken24h', state.mode !== 'native')}
            <button type="button" class="chip" data-action="addCol" ${sidebarOn && colCount < 3 ? '' : 'disabled'}>${c.addCol} (${colCount}/3)</button>
          </div>
          ${colWidthsHtml}
          ${colBgsHtml}
          ${colFontPresetsHtml}
          ${tokenOrderHtml}
        </div>
        <div class="mod">
          <div class="mod-main"><span class="mod-name">${c.navTitle}</span>${chipHtml('quickNav', state.mode !== 'native' && !sidebarOn)}</div>
          <div class="chips">
            ${(globalThis.xxAvePrefs?.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social']).map(k => {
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
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const margin = 8;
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
      top = 52;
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

  function closePopover() {
    if (!popoverOpen) return;
    popoverOpen = false;
    if (popoverHost) popoverHost.style.display = 'none';
    ensureTrigger();
    ensureFooter();
  }

  function togglePopover(anchor) {
    if (popoverOpen) closePopover();
    else openPopover(anchor);
  }

  function stopScanTimer() {
    if (scanTimer) {
      clearTimeout(scanTimer);
      scanTimer = 0;
    }
    if (scanRafId && typeof cancelAnimationFrame === 'function') {
      try { cancelAnimationFrame(scanRafId); } catch {}
    }
    scanRafId = 0;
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
        if (state.opts?.enabled === false || isHidden()) return;
        ensureChartBar();
      }, 1500);
    }
  }

  function syncUI() {
    if (state.opts?.enabled === false) return;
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

  function watchBody() {
    if (state.opts?.enabled === false) return;
    if (document.body && observedBody !== document.body) {
      observedBody = document.body;
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-color-mode'] });
    }
  }

  function dispatchTapEnabledEvent(enabled) {
    const val = Boolean(enabled);
    if (lastTapEnabledEmitted === val) return;
    lastTapEnabledEmitted = val;
    if (typeof document === 'undefined' || typeof document.dispatchEvent !== 'function') return;
    try {
      const ev = typeof CustomEvent === 'function'
        ? new CustomEvent('xxyy:tap-enabled', { detail: { enabled: val } })
        : { type: 'xxyy:tap-enabled', detail: { enabled: val } };
      document.dispatchEvent(ev);
    } catch {}
  }

  function connectObservers() {
    if (state.opts?.enabled === false) return;
    watchBody();
    if (observersConnected) return;
    rootAttrObserver.observe(root, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode'] });
    rootSubtreeObserver.observe(root, { subtree: true, childList: true });
    observersConnected = true;
  }

  function disconnectObservers() {
    try { bodyObserver.disconnect(); } catch {}
    observedBody = null;
    try { rootAttrObserver.disconnect(); } catch {}
    try { rootSubtreeObserver.disconnect(); } catch {}
    try { chartWatchMut?.disconnect(); } catch {}
    chartWatchMut = null;
    chartFrameRef = null;
    observersConnected = false;
  }

  function unmountAllUiHosts() {
    popoverOpen = false;
    lastPopoverHtml = '';
    lastAnchor = null;
    pointerDownInPopover = false;
    if (popoverHost) {
      try { popoverHost.remove(); } catch {}
      popoverHost = null;
      popoverShadow = null;
      popoverBox = null;
    }
    if (triggerHost) {
      try { triggerHost.remove(); } catch {}
      triggerHost = null;
      triggerRefs = null;
    }
    floatingMode = false;
    rejectedHeader = null;
    if (footerHost) {
      try { footerHost.remove(); } catch {}
      footerHost = null;
      footerRefs = null;
    }
    if (quickNavHost) {
      try { quickNavHost.remove(); } catch {}
      quickNavHost = null;
    }
    quickNavSig = '';
    activeQuickNavKey = '';
    closeQuickNavPop();
    if (chartBarHost) {
      try { chartBarHost.remove(); } catch {}
      chartBarHost = null;
      chartBarRefs = null;
    }
    if (typeof document !== 'undefined' && document.querySelectorAll) {
      for (const stale of document.querySelectorAll('[data-xxyy-ave-trigger],[data-xxyy-ave-ui],[data-xxyy-ave-popover-host],[data-xxyy-ave-chart-bar],[data-xxav-footer-switch],[data-xxav-quicknav],[data-xxav-quicknav-pop]') || []) {
        try { stale.remove(); } catch {}
      }
    }
  }

  function teardownAveDisabled() {
    attr(root, 'data-xxyy-tap-disabled', 'true');
    attr(root, 'data-xxyy-ave-disabled', 'true');
    dispatchTapEnabledEvent(false);
    stopScanTimer();
    stopChartPoll();
    scanIncludeSidebar = false;
    disconnectObservers();
    clearDomCaches();
    state.allowed = false;

    const partsList = globalThis.xxAvePrefs?.parts || ['surface', 'chart', 'dashboard', 'panels', 'sidebar'];
    const aveAttrs = [
      'data-xxyy-ave-mode',
      'data-xxyy-ave-lang',
      'data-xxyy-ave-chart-density',
      'data-xxyy-ave-sidebar-collapsed',
      'data-xxyy-ave-view-zoom',
      'data-xxyy-ave-view-zoom-chart',
      'data-xxyy-ave-view-zoom-dashboard',
      'data-xxyy-ave-view-zoom-panels',
      'data-xxyy-ave-view-zoom-sidebar',
      'data-xxyy-ave-token-price-top',
      'data-xxyy-ave-trigger-preset',
      ...partsList.map(k => 'data-xxyy-ave-' + k)
    ];
    for (const a of aveAttrs) attr(root, a, null);
    if (root.attributes && typeof root.attributes[Symbol.iterator] === 'function') {
      for (const a of [...root.attributes]) {
        const name = a?.name || '';
        if (name.startsWith('data-xxyy-ave-') && name !== 'data-xxyy-ave-disabled') {
          attr(root, name, null);
        }
      }
    }
    if (root.dataset && 'xxyyAveTriggerPreset' in root.dataset) {
      delete root.dataset.xxyyAveTriggerPreset;
    }
    if (typeof root.style?.getPropertyValue !== 'function' || root.style.getPropertyValue('--xx-view-ui-zoom')) {
      root.style?.removeProperty?.('--xx-view-ui-zoom');
    }

    clearAttrEverywhere('data-xxav-history-bar');
    clearAttrEverywhere('data-xxav-chart-wrap');
    clearAttrEverywhere('data-xxav-dashboard');
    clearAttrEverywhere('data-xxav-side');
    clearAttrEverywhere('data-xxav-trade-pane');
    clearAttrEverywhere('data-xxav-footer');
    removeHeaderToken24h();
    unmountAllUiHosts();
    globalThis.xxAveSidebarSync?.(false, state.language, { ...(state.opts || {}), enabled: false });
  }

  function apply() {
    if (!ready) return;
    if (state.opts?.enabled === false) {
      teardownAveDisabled();
      return;
    }
    const wasDisabled = lastTapEnabledEmitted === false
      || root.getAttribute?.('data-xxyy-tap-disabled') === 'true'
      || root.getAttribute?.('data-xxyy-ave-disabled') === 'true';
    attr(root, 'data-xxyy-tap-disabled', null);
    attr(root, 'data-xxyy-ave-disabled', null);
    if (wasDisabled) {
      invalidateAveDarkPageCache();
      dispatchTapEnabledEvent(true);
    } else if (lastTapEnabledEmitted === null) {
      lastTapEnabledEmitted = true;
    }
    connectObservers();

    const allowed = isAveDarkPage(Boolean(state.opts.forceDark)) && !forced.matches;
    const on = allowed && state.mode !== 'native';
    state.allowed = allowed;

    attr(root, 'data-xxyy-ave-mode', on ? 'xxyy' : null);
    attr(root, 'data-xxyy-ave-lang', state.language);
    const partsList = globalThis.xxAvePrefs?.parts || ['surface', 'chart', 'dashboard', 'panels', 'sidebar'];
    for (const k of partsList) {
      attr(root, 'data-xxyy-ave-' + k, allowed && state.parts[k] === 'xxyy' ? 'xxyy' : null);
    }
    attr(root, 'data-xxyy-ave-chart-density', allowed && state.parts.chart === 'xxyy' && state.opts.chartDensity ? 'on' : null);
    attr(root, 'data-xxyy-ave-sidebar-collapsed', allowed && state.parts.sidebar === 'xxyy' && state.opts.sidebarCollapsed ? 'on' : null);
    const vz = resolveCleanViewZoom(state.opts.viewZoom);
    const sc = resolveCleanViewZoomScopes(state.opts.viewZoomScopes);
    const uiZoom = resolveComputeUiZoom(vz);
    const zoomActive = allowed && vz > 1;
    attr(root, 'data-xxyy-ave-view-zoom', zoomActive ? String(vz) : null);
    attr(root, 'data-xxyy-ave-view-zoom-chart', zoomActive && sc.chart ? 'on' : null);
    attr(root, 'data-xxyy-ave-view-zoom-dashboard', zoomActive && sc.dashboard ? 'on' : null);
    attr(root, 'data-xxyy-ave-view-zoom-panels', zoomActive && sc.panels ? 'on' : null);
    attr(root, 'data-xxyy-ave-view-zoom-sidebar', zoomActive && sc.sidebar ? 'on' : null);
    attr(root, 'data-xxyy-ave-token-price-top', allowed && state.opts.tokenPriceTop ? 'true' : null);
    if (zoomActive) {
      const nextZoomStr = String(uiZoom);
      if (typeof root.style?.getPropertyValue !== 'function' || root.style.getPropertyValue('--xx-view-ui-zoom') !== nextZoomStr) {
        root.style?.setProperty?.('--xx-view-ui-zoom', nextZoomStr);
      }
    } else if (typeof root.style?.getPropertyValue !== 'function' || root.style.getPropertyValue('--xx-view-ui-zoom')) {
      root.style?.removeProperty?.('--xx-view-ui-zoom');
    }

    tagStructure();
    globalThis.xxAveSidebarSync?.(root.hasAttribute('data-xxyy-ave-sidebar'), state.language, state.opts);
    syncUI();
  }

  function scheduleScan(delay = 250, includeSidebar = false) {
    if (state.opts?.enabled === false) return;
    if (includeSidebar) scanIncludeSidebar = true;
    if (scanTimer) {
      if (delay >= 250) return;
      clearTimeout(scanTimer);
    }
    scanTimer = setTimeout(() => {
      scanTimer = 0;
      const runScan = () => {
        const needSidebarSync = scanIncludeSidebar;
        scanIncludeSidebar = false;
        if (ready && state.opts?.enabled !== false && !isHidden()) {
          tagStructure();
          const sbActive = root.hasAttribute('data-xxyy-ave-sidebar');
          const dockConnected = Boolean(document.querySelector?.('[data-xxav-sb-dock]')?.isConnected);
          if (needSidebarSync || (sbActive && !dockConnected) || (!sbActive && dockConnected)) {
            globalThis.xxAveSidebarSync?.(sbActive, state.language, state.opts);
          }
          syncUI();
        }
      };
      if (typeof requestAnimationFrame === 'function') {
        if (scanRafId && typeof cancelAnimationFrame === 'function') {
          try { cancelAnimationFrame(scanRafId); } catch {}
        }
        scanRafId = requestAnimationFrame(() => {
          scanRafId = 0;
          runScan();
        });
      } else {
        runScan();
      }
    }, delay);
  }

  const bodyObserver = new MutationObserver(() => {
    invalidateAveDarkPageCache();
    apply();
  });
  const rootAttrObserver = new MutationObserver(() => {
    invalidateAveDarkPageCache();
    apply();
  });
  const rootSubtreeObserver = new MutationObserver(records => {
    if (state.opts?.enabled === false) return;
    if (location.href !== lastHref) {
      lastHref = location.href;
      clearDomCaches();
      if (!isHidden()) scheduleScan(16, true);
      return;
    }
    if (isHidden()) return;
    if (!Array.isArray(records) || records.length === 0 || records.some(r => !isOwnMutRecord(r))) {
      const dockMissing = root.hasAttribute('data-xxyy-ave-sidebar') && !document.querySelector?.('[data-xxav-sb-dock]')?.isConnected;
      scheduleScan(dockMissing ? 16 : 250, dockMissing);
    }
  });
  connectObservers();

  root.addEventListener?.('xxav:spa-nav', () => {
    if (state.opts?.enabled === false) return;
    clearDomCaches();
    if (!isHidden()) scheduleScan(16, true);
  });
  window.addEventListener?.('xxav:tok-metrics-updated', () => {
    if (ready && state.opts?.enabled !== false && !isHidden()) syncHeaderToken24h();
  });
  window.addEventListener?.('storage', ev => {
    if (state.opts?.enabled === false) return;
    if (!ev || !ev.key || ev.key === 'xxyy_ave_tok_metrics_v1') {
      if (ready && !isHidden()) syncHeaderToken24h();
    }
  });
  window.addEventListener?.('message', ev => {
    if (state.opts?.enabled === false) return;
    try {
      const expectedOrigin = typeof location !== 'undefined' ? location.origin : '';
      if (!expectedOrigin || expectedOrigin === 'null' || ev?.origin !== expectedOrigin) return;
      const d = ev?.data;
      if (!d || typeof d !== 'object' || d.__xxavTap !== 1 || d.v !== 1 || d.status !== 200 || !d.body) return;
      const p = String(d.path || '');
      if (
        d.transport !== 'ws' && d.transport !== 'sse'
        && !p.startsWith('/v2api/token_info/')
        && !p.startsWith('/v2api/token/v1/')
        && !p.startsWith('/v1api/v4/tokens/')
        && !p.startsWith('/v2api/uniform_monitor/v1/tokens/')
      ) return;
      const tok = parseAveTokenDetailRoute(location?.pathname || '', location?.search || '');
      if (ingestAveHeaderTapPayload(d.body, tok?.chain || '', tok?.address || '') && tok && ready && !isHidden()) {
        syncHeaderToken24h();
      }
    } catch {}
  });

  document.addEventListener?.('pointerdown', e => {
    if (state.opts?.enabled === false) return;
    const path = e.composedPath?.() || [];
    if (quickNavPopHost && !path.includes(quickNavPopHost) && !(quickNavHost && path.includes(quickNavHost))) {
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
    if (e.key === 'Escape' && quickNavPopHost) {
      closeQuickNavPop();
      if (!popoverOpen) return;
    }
    if (e.key === 'Escape' && popoverOpen) {
      closePopover();
      return;
    }
    if (e.code === 'KeyX' && e.altKey && !e.ctrlKey && !e.metaKey) {
      const editable = (e.composedPath?.() || []).some(n => n?.matches?.('input,textarea,select,[contenteditable=""],[contenteditable="true"]'));
      if (editable) return;
      e.preventDefault();
      if (e.shiftKey) {
        callPrefs('mode', state.mode === 'native' ? 'xxyy' : 'native');
      } else {
        togglePopover(triggerHost);
      }
    }
  }, true);

  window.addEventListener?.('resize', () => {
    if (state.opts?.enabled === false) return;
    rejectedHeader = null;
    cachedTriggerMount = null;
    cachedQuickNavMount = null;
    if (popoverOpen) positionPopover(lastAnchor);
    ensureTrigger();
    ensureChartBar();
  });
  window.addEventListener?.('popstate', () => {
    if (state.opts?.enabled === false) return;
    lastHref = location.href;
    clearDomCaches();
    if (!isHidden()) scheduleScan(60, true);
  });
  window.addEventListener?.('hashchange', () => {
    if (state.opts?.enabled === false) return;
    lastHref = location.href;
    clearDomCaches();
    if (!isHidden()) scheduleScan(60, true);
  });
  function markActiveTerminalSite() {
    try {
      if (state.opts?.enabled !== false && !isHidden() && typeof chrome !== 'undefined' && chrome.storage?.local?.set) {
        chrome.storage.local.set({ active_terminal_site: 'ave', active_terminal_ts: Date.now() });
      }
    } catch {}
  }

  window.addEventListener?.('focus', markActiveTerminalSite);
  document.addEventListener?.('visibilitychange', () => {
    if (state.opts?.enabled === false) return;
    if (isHidden()) {
      stopChartPoll();
      stopScanTimer();
    } else if (ready) {
      markActiveTerminalSite();
      apply();
    }
  });
  window.addEventListener?.('pagehide', () => {
    stopChartPoll();
    stopScanTimer();
    chartWatchMut?.disconnect();
    chartWatchMut = null;
    chartFrameRef = null;
  });
  window.addEventListener?.('pageshow', () => {
    if (ready && state.opts?.enabled !== false && !isHidden()) apply();
  });
  forced.addEventListener?.('change', () => {
    if (state.opts?.enabled === false) return;
    apply();
  });

  globalThis.xxAveSync = () => apply();

  globalThis.xxAvePrefs?.watch((m, l, choices, options) => {
    state.mode = m;
    state.language = l;
    state.parts = choices;
    state.opts = options || { enabled: true, viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...(globalThis.xxAvePrefs?.defaults || {}) };
    ready = true;
    apply();
  });
})();
