/* BasedBot MAIN-world network response tap (read-only passthrough for feed acceleration). */
(() => {
  if (typeof window === 'undefined' || !window) return;
  if (Object.prototype.hasOwnProperty.call(window, '__xxbbTapInstalled')) return;
  try {
    Object.defineProperty(window, '__xxbbTapInstalled', { value: true, configurable: true });
  } catch {
    return;
  }

  const MAX_TAP_BYTES = 3000000;
  const API_ORIGIN = 'https://api.basedbot.app';
  const WHITELIST_PREFIXES = [
    '/api/tokens',
    '/api/token/',
    '/api/registry/factories',
    '/api/v1/thesis/',
    '/api/track',
    '/api/tracker/',
    '/api/v1/tracker/',
    '/api/v2/tracker/',
    '/api/wallet',
    '/api/monitor',
    '/api/watchlist',
    '/api/twitter',
    '/api/social',
    '/api/social-posts/',
    '/api/x-tracker/',
    '/api/v1/social-copytrading/',
    '/api/pulse/',
    '/api/v2/notifications',
    '/api/v1/token-alert'
  ];
  const STRIP_QUERY_KEYS = [
    'signature',
    'sig',
    'token',
    'auth',
    'access_token',
    'refresh_token',
    'jwt',
    'session',
    'session_id',
    'api_key',
    'apikey',
    'device_id',
    'fp_did',
    'client_id',
    'tab_id',
    'from_app',
    'app_ver',
    'tz_name',
    'tz_offset',
    'app_lang',
    'os',
    'user_id',
    'uid'
  ];

  function getLocation() {
    try {
      return window.location || (typeof location !== 'undefined' ? location : null);
    } catch {
      return null;
    }
  }

  function getFrameFeedAttr() {
    try {
      const fe = window.frameElement;
      if (!fe || typeof fe.getAttribute !== 'function') return '';
      return String(fe.getAttribute('data-xxbb-sb-frame') || fe.getAttribute('data-xxbb-frame') || '');
    } catch {
      return '';
    }
  }

  function isEligibleFrame() {
    try {
      if (window === window.top) return true;
      return Boolean(getFrameFeedAttr());
    } catch {
      return false;
    }
  }

  function isAllowedOrigin(uOrigin, locOrigin) {
    if (!uOrigin || uOrigin === 'null') return false;
    if (uOrigin === API_ORIGIN) return true;
    if (locOrigin && locOrigin !== 'null' && uOrigin === locOrigin) return true;
    return false;
  }

  function isAllowedWsUrl(u, loc) {
    if (!u) return false;
    if (u.protocol !== 'wss:' && u.protocol !== 'ws:') return false;
    const host = String(u.hostname || '').toLowerCase();
    if (host === 'basedbot.app' || host.endsWith('.basedbot.app')) return true;
    const locHost = String(loc?.hostname || '').toLowerCase();
    return Boolean(locHost && host === locHost);
  }

  function parseWsTapUrl(rawUrl) {
    try {
      const loc = getLocation();
      const base = (loc && (loc.href || loc.origin)) || 'https://basedbot.app/';
      const u = new URL(String(rawUrl || ''), base);
      if (!isAllowedWsUrl(u, loc)) return null;
      return u;
    } catch {}
    return null;
  }

  function parseTapUrl(rawUrl) {
    try {
      const loc = getLocation();
      const locOrigin = loc && typeof loc.origin === 'string' ? loc.origin : '';
      const base = (loc && (loc.href || (locOrigin && locOrigin !== 'null' ? locOrigin : ''))) || 'https://basedbot.app/';
      const u = new URL(String(rawUrl || ''), base);
      if (!isAllowedOrigin(u.origin, locOrigin)) return null;
      for (let i = 0; i < WHITELIST_PREFIXES.length; i++) {
        if (u.pathname.startsWith(WHITELIST_PREFIXES[i])) return u;
      }
    } catch {}
    return null;
  }

  function sanitizeSearch(rawSearch) {
    try {
      const sp = new URLSearchParams(rawSearch || '');
      for (let i = 0; i < STRIP_QUERY_KEYS.length; i++) {
        sp.delete(STRIP_QUERY_KEYS[i]);
      }
      const qs = sp.toString();
      return qs ? ('?' + qs) : '';
    } catch {
      return '';
    }
  }

  function parseStreamFrameText(rawText) {
    if (typeof rawText !== 'string') return null;
    const s = rawText.trim();
    if (!s || s.length > MAX_TAP_BYTES) return null;
    let jsonStr = '';
    let isSocketIo = false;
    if (s[0] === '{' || s[0] === '[') {
      jsonStr = s;
    } else {
      const m = s.match(/^\d+(?:\/[^,]*,)?(\[[\s\S]*\]|\{[\s\S]*\})$/);
      if (!m) return null;
      jsonStr = m[1];
      isSocketIo = true;
    }
    let parsed;
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      return null;
    }
    if (!parsed || typeof parsed !== 'object') return null;
    let eventName = '';
    let body = parsed;
    if (isSocketIo && Array.isArray(parsed) && typeof parsed[0] === 'string' && parsed[1] && typeof parsed[1] === 'object') {
      eventName = parsed[0];
      body = parsed[1];
    } else if (!Array.isArray(parsed)) {
      eventName = String(parsed.event || parsed.type || parsed.channel || parsed.topic || parsed.op || '');
    }
    const evLower = eventName.toLowerCase();
    if (evLower === 'ping' || evLower === 'pong' || evLower === 'heartbeat' || evLower === 'hb') return null;
    if (Array.isArray(body) ? body.length === 0 : Object.keys(body).length === 0) return null;
    return { event: eventName, body };
  }

  function extractReqUsernames(path, rawBody) {
    try {
      const p = String(path || '');
      if (!p.startsWith('/api/x-tracker/')) return null;
      if (!p.includes('/tweets') && !p.includes('/verified-handles')) return null;
      if (typeof rawBody !== 'string' || !rawBody || rawBody.length > 65536) return null;
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.usernames)) return null;
      const out = [];
      for (let i = 0; i < parsed.usernames.length && out.length < 200; i++) {
        const h = String(parsed.usernames[i] == null ? '' : parsed.usernames[i]).trim().replace(/^@+/, '').toLowerCase();
        if (h && h.length <= 30 && /^[a-z0-9_.-]+$/.test(h)) out.push(h);
      }
      return out;
    } catch {}
    return null;
  }

  const READ_ONLY_HTTP_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

  function isBasedbotHttpMutation(method, pathname) {
    const m = String(method || 'GET').toUpperCase();
    if (!m || READ_ONLY_HTTP_METHODS.has(m)) return false;
    const p = String(pathname || '');
    const isReadPost = p.startsWith('/api/tracker/trades')
      || p.startsWith('/api/tracker/monitor')
      || /^\/api\/v\d+\/tracker\/(?:trades|monitor)\b/.test(p)
      || p.startsWith('/api/social-posts/')
      || p.startsWith('/api/x-tracker/');
    if (isReadPost) return false;
    return p.startsWith('/api/watchlist')
      || p.startsWith('/api/tracker/')
      || p.startsWith('/api/v1/tracker/')
      || p.startsWith('/api/v2/tracker/')
      || p.startsWith('/api/track')
      || p.startsWith('/api/wallet')
      || p.startsWith('/api/v1/social-copytrading/');
  }

  function extractTrackerReqMeta(path, rawBody) {
    try {
      const p = String(path || '');
      if (!/^\/api\/(?:v\d+\/)?tracker\/(?:trades|monitor)\b/.test(p)) return null;
      if (typeof rawBody !== 'string' || !rawBody || rawBody.length > 65536) return null;
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== 'object') return null;
      const rawChains = parsed.chains ?? parsed.chain ?? parsed.chainId ?? parsed.chain_id ?? '';
      const reqChains = (rawChains !== undefined && rawChains !== null && rawChains !== '')
        ? String(Array.isArray(rawChains) ? rawChains.join(',') : rawChains).trim().slice(0, 64)
        : '';
      const reqBefore = typeof parsed.before === 'string' ? parsed.before.trim().slice(0, 64) : '';
      const reqWalletsCount = Array.isArray(parsed.wallets) ? parsed.wallets.length : 0;
      const reqWalletsHead = Array.isArray(parsed.wallets) && parsed.wallets.length
        ? String(parsed.wallets[0] || '').trim().slice(0, 16)
        : '';
      if (!reqChains && !reqBefore && !reqWalletsCount) return null;
      return { reqChains, reqBefore, reqWalletsCount, reqWalletsHead };
    } catch {}
    return null;
  }

  const EARLY_TAP_MAX = 40;
  const EARLY_STICKY_MAX = 24;
  const earlyStickyTaps = new Map();
  const earlyTapQueue = [];
  let tapReadyAcked = false;
  let tapSeq = 0;

  function stickyTapKey(msg) {
    const p = String(msg?.path || '');
    if (p.startsWith('/api/registry/factories')) return 'http:' + p;
    if (p.startsWith('/api/v1/social-copytrading/')) return 'http:' + p;
    if (p.startsWith('/api/x-tracker/')) {
      const reqPart = Array.isArray(msg?.reqUsernames) && msg.reqUsernames.length
        ? (':' + msg.reqUsernames.length + ':' + msg.reqUsernames.join(',').slice(0, 240))
        : '';
      return 'http:' + p + ':' + String(msg?.search || '') + reqPart;
    }
    if (p.startsWith('/api/tracker/') || p.startsWith('/api/v1/tracker/') || p.startsWith('/api/v2/tracker/') || p.startsWith('/api/watchlist') || p.startsWith('/api/monitor') || p.startsWith('/api/track')) {
      const chPart = msg?.reqChains ? (':' + String(msg.reqChains)) : '';
      const befPart = msg?.reqBefore ? (':' + String(msg.reqBefore)) : '';
      const wPart = msg?.reqWalletsCount ? (':' + msg.reqWalletsCount + ':' + String(msg?.reqWalletsHead || '')) : '';
      return 'http:' + p + ':' + String(msg?.search || '') + chPart + befPart + wPart;
    }
    if (msg?.transport === 'ws' || msg?.transport === 'sse') {
      const b = msg?.body;
      if (b && typeof b === 'object') {
        const t = String(b.type || b.event || msg?.event || '').toLowerCase();
        if (Array.isArray(b.socials) || t.includes('subscribed')) return 'ws:subscribed';
        if (t.includes('social') || t.includes('tweet') || t === 'post_insert') return 'ws:social';
        if (t.includes('trade') || t.includes('tracker')) return 'ws:trade';
      }
    }
    return '';
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    try {
      document.addEventListener('xxbb:tap-ready', () => {
        tapReadyAcked = true;
        if (!earlyStickyTaps.size && !earlyTapQueue.length) return;
        const loc = getLocation();
        const targetOrigin = loc && typeof loc.origin === 'string' ? loc.origin : '';
        const topWin = window.top;
        if (!targetOrigin || targetOrigin === 'null' || !topWin || typeof topWin.postMessage !== 'function') {
          earlyStickyTaps.clear();
          earlyTapQueue.length = 0;
          return;
        }
        const sentSeqs = new Set();
        for (const msg of earlyStickyTaps.values()) {
          if (msg && typeof msg._tapSeq === 'number') sentSeqs.add(msg._tapSeq);
          try { topWin.postMessage(msg, targetOrigin); } catch {}
        }
        earlyStickyTaps.clear();
        const pending = earlyTapQueue.splice(0, earlyTapQueue.length);
        for (let i = 0; i < pending.length; i++) {
          const m = pending[i];
          if (m && typeof m._tapSeq === 'number' && sentSeqs.has(m._tapSeq)) continue;
          try { topWin.postMessage(m, targetOrigin); } catch {}
        }
      }, { once: true });
    } catch {}
  }

  function emitTap(u, body, transport = 'http', eventName = '', extra = null) {
    try {
      if (!isEligibleFrame()) return;
      const loc = getLocation();
      const targetOrigin = loc && typeof loc.origin === 'string' ? loc.origin : '';
      if (!targetOrigin || targetOrigin === 'null') return;
      const topWin = window.top;
      if (!topWin || typeof topWin.postMessage !== 'function') return;
      const msg = {
        __xxbbTap: 1,
        v: 1,
        origin: u.origin,
        path: u.pathname || '/ws',
        search: sanitizeSearch(u.search),
        frameFeed: getFrameFeedAttr(),
        ts: Date.now(),
        status: 200,
        body
      };
      if (transport !== 'http') msg.transport = transport;
      if (eventName) msg.event = eventName;
      if (extra && Array.isArray(extra.reqUsernames)) msg.reqUsernames = extra.reqUsernames;
      if (extra && extra.reqChains) msg.reqChains = extra.reqChains;
      if (extra && extra.reqBefore) msg.reqBefore = extra.reqBefore;
      if (extra && extra.reqWalletsCount) msg.reqWalletsCount = extra.reqWalletsCount;
      if (extra && extra.reqWalletsHead) msg.reqWalletsHead = extra.reqWalletsHead;
      if (window === topWin && !tapReadyAcked) {
        msg._tapSeq = ++tapSeq;
        const sKey = stickyTapKey(msg);
        if (sKey) {
          if (earlyStickyTaps.has(sKey)) earlyStickyTaps.delete(sKey);
          else if (earlyStickyTaps.size >= EARLY_STICKY_MAX) {
            const oldest = earlyStickyTaps.keys().next().value;
            if (oldest !== undefined) earlyStickyTaps.delete(oldest);
          }
          earlyStickyTaps.set(sKey, msg);
        } else {
          if (earlyTapQueue.length >= EARLY_TAP_MAX) earlyTapQueue.shift();
          earlyTapQueue.push(msg);
        }
      }
      topWin.postMessage(msg, targetOrigin);
    } catch {}
  }

  const XHR = window.XMLHttpRequest || (typeof XMLHttpRequest === 'function' ? XMLHttpRequest : null);
  if (XHR && XHR.prototype) {
    const origOpen = XHR.prototype.open;
    const origSend = XHR.prototype.send;
    const xhrMeta = new WeakMap();

    if (typeof origOpen === 'function' && typeof origSend === 'function') {
      XHR.prototype.open = function (method, url) {
        try {
          if (isEligibleFrame()) {
            const prev = xhrMeta.get(this);
            xhrMeta.set(this, {
              method: String(method || 'GET').toUpperCase(),
              url: url == null ? '' : String(url),
              listening: Boolean(prev && prev.listening),
              done: false
            });
          }
        } catch {}
        return origOpen.apply(this, arguments);
      };

      const handleXhrDone = function () {
        try {
          const meta = xhrMeta.get(this);
          if (!meta || meta.done) return;
          if (typeof this.readyState === 'number' && this.readyState !== 4) return;
          meta.done = true;
          if (!isEligibleFrame()) return;
          const u = parseTapUrl(meta.url);
          if (!u) return;
          const isMut = isBasedbotHttpMutation(meta.method || 'GET', u.pathname);
          if (isMut ? (this.status < 200 || this.status >= 300) : this.status !== 200) return;

          const rt = String(this.responseType || '').toLowerCase();
          let body = null;
          if (rt === '' || rt === 'text') {
            const txt = this.responseText;
            if (typeof txt === 'string' && txt && txt.length <= MAX_TAP_BYTES) {
              try { body = JSON.parse(txt); } catch {}
            }
          } else if (rt === 'json') {
            const resp = this.response;
            if (resp && typeof resp === 'object') {
              try {
                const serialized = JSON.stringify(resp);
                if (serialized && serialized.length <= MAX_TAP_BYTES) body = resp;
              } catch {}
            }
          } else if (!isMut) {
            return;
          }
          if ((!body || typeof body !== 'object') && isMut) body = { ok: true };
          if (!body || typeof body !== 'object') return;
          const tapMeta = (meta.reqUsernames || meta.reqMeta)
            ? { ...(meta.reqUsernames ? { reqUsernames: meta.reqUsernames } : {}), ...(meta.reqMeta || null) }
            : null;
          emitTap(u, body, 'http', isMut ? 'mutation' : '', tapMeta);
        } catch {}
      };

      XHR.prototype.send = function () {
        try {
          if (isEligibleFrame()) {
            const meta = xhrMeta.get(this);
            if (meta) {
              meta.done = false;
              const tappedU = parseTapUrl(meta.url);
              if (tappedU) {
                meta.reqUsernames = extractReqUsernames(tappedU.pathname || '', arguments.length ? arguments[0] : null);
                meta.reqMeta = extractTrackerReqMeta(tappedU.pathname || '', arguments.length ? arguments[0] : null);
                if (typeof this.addEventListener === 'function') {
                  if (!meta.listening) {
                    meta.listening = true;
                    this.addEventListener('readystatechange', handleXhrDone);
                    this.addEventListener('loadend', handleXhrDone);
                  }
                } else {
                  const prevHandler = this.onreadystatechange;
                  if (prevHandler !== handleXhrDone) {
                    this.onreadystatechange = function () {
                      try { handleXhrDone.call(this); } catch {}
                      if (typeof prevHandler === 'function') return prevHandler.apply(this, arguments);
                    };
                  }
                }
              }
            }
          }
        } catch {}
        return origSend.apply(this, arguments);
      };
    }
  }

  const origFetch = typeof window.fetch === 'function'
    ? window.fetch
    : (typeof fetch === 'function' ? fetch : null);
  if (typeof origFetch === 'function') {
    const wrappedFetch = function (input, init) {
      const promise = origFetch.apply(this, arguments);
      try {
        if (!isEligibleFrame()) return promise;
        const rawUrl = (typeof input === 'string' || (typeof URL !== 'undefined' && input instanceof URL))
          ? String(input)
          : (input && typeof input === 'object' && input.url ? String(input.url) : '');
        const u = parseTapUrl(rawUrl);
        if (!u || !promise || typeof promise.then !== 'function') return promise;
        const method = String((init && init.method) || (input && typeof input === 'object' && input.method) || 'GET').toUpperCase();
        const p = String(u.pathname || '');
        const isMut = isBasedbotHttpMutation(method, p);
        const reqBodyStr = init && typeof init.body === 'string' ? init.body : '';
        const reqUsernames = extractReqUsernames(p, reqBodyStr);
        const reqMeta = extractTrackerReqMeta(p, reqBodyStr);
        const tapExtra = (reqUsernames || reqMeta)
          ? { ...(reqUsernames ? { reqUsernames } : {}), ...(reqMeta || null) }
          : null;
        promise.then(res => {
          try {
            if (!res || !res.ok || (isMut ? (res.status < 200 || res.status >= 300) : res.status !== 200)) return;
            if (typeof res.clone !== 'function') {
              if (isMut) emitTap(u, { ok: true }, 'http', 'mutation', tapExtra);
              return;
            }
            const cloned = res.clone();
            if (!cloned) {
              if (isMut) emitTap(u, { ok: true }, 'http', 'mutation', tapExtra);
              return;
            }
            if (typeof cloned.text === 'function') {
              cloned.text().then(txt => {
                try {
                  let body = null;
                  if (typeof txt === 'string' && txt && txt.length <= MAX_TAP_BYTES) {
                    try { body = JSON.parse(txt); } catch {}
                  }
                  if ((!body || typeof body !== 'object') && isMut) body = { ok: true };
                  if (!body || typeof body !== 'object') return;
                  emitTap(u, body, 'http', isMut ? 'mutation' : '', tapExtra);
                } catch {}
              }, () => {
                if (isMut) emitTap(u, { ok: true }, 'http', 'mutation', tapExtra);
              });
            } else if (typeof cloned.json === 'function') {
              cloned.json().then(obj => {
                try {
                  let body = (obj && typeof obj === 'object') ? obj : null;
                  if (body) {
                    const serialized = JSON.stringify(body);
                    if (!serialized || serialized.length > MAX_TAP_BYTES) body = null;
                  }
                  if (!body && isMut) body = { ok: true };
                  if (!body) return;
                  emitTap(u, body, 'http', isMut ? 'mutation' : '', tapExtra);
                } catch {}
              }, () => {
                if (isMut) emitTap(u, { ok: true }, 'http', 'mutation', tapExtra);
              });
            } else if (isMut) {
              emitTap(u, { ok: true }, 'http', 'mutation', tapExtra);
            }
          } catch {}
        }, () => {});
      } catch {}
      return promise;
    };
    try {
      if (typeof window.fetch === 'function') window.fetch = wrappedFetch;
      if (typeof fetch === 'function' && typeof globalThis !== 'undefined' && globalThis.fetch === origFetch) {
        globalThis.fetch = wrappedFetch;
      }
    } catch {}
  }

  function parseWorkerTapUrl(rawUrl) {
    try {
      const loc = getLocation();
      const locOrigin = loc && typeof loc.origin === 'string' ? loc.origin : '';
      if (!locOrigin || locOrigin === 'null') return null;
      const base = (loc && (loc.href || locOrigin)) || 'https://basedbot.app/';
      const rawStr = String(rawUrl || '');
      const u = new URL(rawStr, base);
      if (u.protocol === 'blob:') {
        if (u.origin === locOrigin) return new URL('/ws', locOrigin);
        try {
          const inner = new URL(rawStr.slice(5), base);
          if (inner.origin === locOrigin) return new URL('/ws', locOrigin);
        } catch {}
        return null;
      }
      if (u.origin === locOrigin) return u;
    } catch {}
    return null;
  }

  function parseWorkerStreamData(rawData, hasValidatedWsInit) {
    if (typeof rawData === 'string') return parseStreamFrameText(rawData);
    if (!rawData || typeof rawData !== 'object') return null;
    if (typeof ArrayBuffer !== 'undefined' && (rawData instanceof ArrayBuffer || ArrayBuffer.isView(rawData))) return null;
    if (typeof Blob !== 'undefined' && rawData instanceof Blob) return null;

    if (rawData.t === 'messages' && Array.isArray(rawData.batch)) {
      const batch = rawData.batch.filter(item => {
        if (!item || typeof item !== 'object') return false;
        const t = String(item.type || item.event || '').toLowerCase();
        return t !== 'ping' && t !== 'pong' && t !== 'heartbeat' && t !== 'hb' && t !== 'ack';
      });
      if (!batch.length) return null;
      const body = { t: 'messages', batch };
      try {
        const serialized = JSON.stringify(body);
        if (!serialized || serialized.length > MAX_TAP_BYTES) return null;
      } catch {
        return null;
      }
      return { event: 'worker_batch', body };
    }

    const eventName = String(rawData.event || rawData.type || rawData.channel || rawData.topic || rawData.op || '');
    const evLower = eventName.toLowerCase();
    if (
      evLower === 'ping' || evLower === 'pong' || evLower === 'heartbeat' || evLower === 'hb'
      || evLower === 'ack' || evLower === 'ready' || evLower === 'init'
      || evLower === 'subscribed' || evLower === 'unsubscribed'
      || evLower === 'auth' || evLower === 'login' || evLower === 'logout' || evLower === 'error'
    ) {
      return null;
    }
    if (!hasValidatedWsInit) {
      const looksLikeStream = Boolean(
        Array.isArray(rawData)
        || rawData.data != null || rawData.payload != null || rawData.batch != null
        || rawData.trades != null || rawData.tokens != null
        || rawData.txHash != null || rawData.transaction_hash != null
        || rawData.socials != null || rawData.posts != null || rawData.tweets != null
        || rawData.address != null || rawData.token_address != null || rawData.tokenAddress != null
        || rawData.pool_address != null || rawData.market_cap_usd != null
      );
      if (!looksLikeStream) return null;
    }
    if (Array.isArray(rawData) ? rawData.length === 0 : Object.keys(rawData).length === 0) return null;
    try {
      const serialized = JSON.stringify(rawData);
      if (!serialized || serialized.length > MAX_TAP_BYTES) return null;
    } catch {
      return null;
    }
    return { event: eventName, body: rawData };
  }

  function attachStreamTap(target, u, transport) {
    try {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener('message', ev => {
        try {
          if (!isEligibleFrame()) return;
          const parsed = parseStreamFrameText(ev?.data);
          if (!parsed) return;
          emitTap(u, parsed.body, transport, parsed.event);
        } catch {}
      });
    } catch {}
  }

  const workerWsUrl = new WeakMap();
  const workerBlocked = new WeakSet();
  function attachWorkerTap(worker, fallbackUrl) {
    try {
      if (!worker || typeof worker.addEventListener !== 'function') return;
      if (typeof worker.postMessage === 'function') {
        const origPost = worker.postMessage;
        try {
          Object.defineProperty(worker, 'postMessage', {
            configurable: true,
            writable: true,
            value: function (msg) {
              try {
                const initUrl = typeof msg?.url === 'string' ? msg.url : (typeof msg?.wsUrl === 'string' ? msg.wsUrl : (typeof msg?.endpoint === 'string' ? msg.endpoint : ''));
                if (msg && typeof msg === 'object' && (msg.t === 'init' || msg.type === 'init') && initUrl) {
                  const wsU = parseWsTapUrl(initUrl);
                  if (wsU) {
                    workerBlocked.delete(worker);
                    workerWsUrl.set(worker, wsU);
                  } else {
                    workerBlocked.add(worker);
                  }
                }
              } catch {}
              return origPost.apply(this, arguments);
            }
          });
        } catch {}
      }
      worker.addEventListener('message', ev => {
        try {
          if (!isEligibleFrame() || workerBlocked.has(worker)) return;
          const wsU = workerWsUrl.get(worker);
          const parsed = parseWorkerStreamData(ev?.data, Boolean(wsU));
          if (!parsed) return;
          emitTap(wsU || fallbackUrl, parsed.body, 'ws', parsed.event);
        } catch {}
      });
    } catch {}
  }

  const OrigWS = typeof window.WebSocket === 'function'
    ? window.WebSocket
    : (typeof WebSocket === 'function' ? WebSocket : null);
  if (OrigWS) {
    try {
      const wrappedWS = typeof Proxy === 'function'
        ? new Proxy(OrigWS, {
          construct(target, args, newTarget) {
            const ws = Reflect.construct(target, args, newTarget);
            try {
              if (isEligibleFrame()) {
                const u = parseWsTapUrl(args?.[0]);
                if (u) attachStreamTap(ws, u, 'ws');
              }
            } catch {}
            return ws;
          }
        })
        : function BasedbotTappedWS(url, protocols) {
          const ws = arguments.length > 1 ? new OrigWS(url, protocols) : new OrigWS(url);
          try {
            if (isEligibleFrame()) {
              const u = parseWsTapUrl(url);
              if (u) attachStreamTap(ws, u, 'ws');
            }
          } catch {}
          return ws;
        };
      if (typeof Proxy !== 'function') {
        wrappedWS.prototype = OrigWS.prototype;
        for (const k of ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED']) {
          if (k in OrigWS) wrappedWS[k] = OrigWS[k];
        }
      }
      if (typeof window.WebSocket === 'function') window.WebSocket = wrappedWS;
      if (typeof WebSocket === 'function' && typeof globalThis !== 'undefined' && globalThis.WebSocket === OrigWS) {
        globalThis.WebSocket = wrappedWS;
      }
    } catch {}
  }

  const OrigES = typeof window.EventSource === 'function'
    ? window.EventSource
    : (typeof EventSource === 'function' ? EventSource : null);
  if (OrigES) {
    try {
      const wrappedES = typeof Proxy === 'function'
        ? new Proxy(OrigES, {
          construct(target, args, newTarget) {
            const es = Reflect.construct(target, args, newTarget);
            try {
              if (isEligibleFrame()) {
                const loc = getLocation();
                const base = (loc && (loc.href || loc.origin)) || 'https://basedbot.app/';
                const u = new URL(String(args?.[0] || ''), base);
                if (isAllowedOrigin(u.origin, loc?.origin || '')) attachStreamTap(es, u, 'sse');
              }
            } catch {}
            return es;
          }
        })
        : null;
      if (wrappedES) {
        if (typeof window.EventSource === 'function') window.EventSource = wrappedES;
        if (typeof EventSource === 'function' && typeof globalThis !== 'undefined' && globalThis.EventSource === OrigES) {
          globalThis.EventSource = wrappedES;
        }
      }
    } catch {}
  }

  const OrigWorker = typeof window.Worker === 'function'
    ? window.Worker
    : (typeof Worker === 'function' ? Worker : null);
  if (OrigWorker) {
    try {
      const wrappedWorker = typeof Proxy === 'function'
        ? new Proxy(OrigWorker, {
          construct(target, args, newTarget) {
            const worker = Reflect.construct(target, args, newTarget);
            try {
              if (isEligibleFrame()) {
                const u = parseWorkerTapUrl(args?.[0]);
                if (u) attachWorkerTap(worker, u);
              }
            } catch {}
            return worker;
          }
        })
        : function BasedbotTappedWorker(scriptUrl, opts) {
          const worker = arguments.length > 1 ? new OrigWorker(scriptUrl, opts) : new OrigWorker(scriptUrl);
          try {
            if (isEligibleFrame()) {
              const u = parseWorkerTapUrl(scriptUrl);
              if (u) attachWorkerTap(worker, u);
            }
          } catch {}
          return worker;
        };
      if (typeof Proxy !== 'function') {
        wrappedWorker.prototype = OrigWorker.prototype;
      }
      if (typeof window.Worker === 'function') window.Worker = wrappedWorker;
      if (typeof Worker === 'function' && typeof globalThis !== 'undefined' && globalThis.Worker === OrigWorker) {
        globalThis.Worker = wrappedWorker;
      }
    } catch {}
  }
})();
