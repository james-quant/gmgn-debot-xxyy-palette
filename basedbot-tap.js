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

  const utf8Decoder = (() => {
    try {
      return typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null;
    } catch {
      return null;
    }
  })();

  function estimateScalarBytes(v) {
    if (v === null || v === undefined) return 4;
    const t = typeof v;
    if (t === 'string') return v.length + 2;
    if (t === 'number') return 16;
    if (t === 'boolean') return 5;
    return 16;
  }

  function isTapObjectWithinBudget(obj, maxBytes = MAX_TAP_BYTES) {
    if (!obj || typeof obj !== 'object') return false;
    let est = 0;
    let nodes = 0;
    const MAX_NODES = 64;
    const MAX_KEYS = 32;
    const seen = new Set();
    const stack = [{ val: obj, weight: 1 }];
    while (stack.length && nodes < MAX_NODES) {
      const cur = stack.pop();
      const val = cur.val;
      const w = cur.weight;
      if (!val || typeof val !== 'object') {
        est += estimateScalarBytes(val) * w;
        if (est > maxBytes) return false;
        continue;
      }
      if (seen.has(val)) continue;
      seen.add(val);
      nodes++;
      if (Array.isArray(val)) {
        const len = val.length;
        est += (2 + len) * w;
        if (est > maxBytes) return false;
        if (len === 0) continue;
        if (len <= 10) {
          for (let i = len - 1; i >= 0; i--) {
            const el = val[i];
            if (!el || typeof el !== 'object') {
              est += estimateScalarBytes(el) * w;
              if (est > maxBytes) return false;
            } else if (nodes + stack.length < MAX_NODES) {
              stack.push({ val: el, weight: w });
            }
          }
        } else {
          const idxs = [0, 1, 2, Math.floor(len * 0.25), Math.floor(len * 0.5), Math.floor(len * 0.75), len - 2, len - 1];
          const sampleW = w * (len / idxs.length);
          for (let i = 0; i < idxs.length; i++) {
            const el = val[idxs[i]];
            if (!el || typeof el !== 'object') {
              est += estimateScalarBytes(el) * sampleW;
              if (est > maxBytes) return false;
            } else if (nodes + stack.length < MAX_NODES) {
              stack.push({ val: el, weight: sampleW });
            }
          }
        }
      } else {
        let keys;
        try {
          keys = Object.keys(val);
        } catch {
          return false;
        }
        const kLen = keys.length;
        est += (2 + kLen * 4) * w;
        if (est > maxBytes) return false;
        const limit = kLen < MAX_KEYS ? kLen : MAX_KEYS;
        const keyScale = kLen > MAX_KEYS ? (w * (kLen / MAX_KEYS)) : w;
        for (let i = 0; i < limit; i++) {
          const k = keys[i];
          est += (k.length + 3) * keyScale;
          let prop;
          try {
            prop = val[k];
          } catch {
            continue;
          }
          if (!prop || typeof prop !== 'object') {
            est += estimateScalarBytes(prop) * keyScale;
            if (est > maxBytes) return false;
          } else if (nodes + stack.length < MAX_NODES) {
            stack.push({ val: prop, weight: keyScale });
          }
        }
      }
    }
    return est <= maxBytes;
  }

  function isBinaryBufferData(v) {
    if (!v || typeof v !== 'object') return false;
    if (typeof ArrayBuffer !== 'undefined') {
      if (v instanceof ArrayBuffer || (typeof ArrayBuffer.isView === 'function' && ArrayBuffer.isView(v))) return true;
    }
    return Object.prototype.toString.call(v) === '[object ArrayBuffer]';
  }

  function isBlobData(v) {
    if (!v || typeof v !== 'object') return false;
    if (typeof Blob !== 'undefined' && v instanceof Blob) return true;
    if (Object.prototype.toString.call(v) === '[object Blob]' && typeof v.text === 'function') return true;
    return typeof v.size === 'number' && typeof v.text === 'function' && typeof v.arrayBuffer === 'function';
  }

  function decodeBinaryTapText(rawData) {
    if (!utf8Decoder || !isBinaryBufferData(rawData)) return '';
    let bytes = null;
    try {
      if (typeof ArrayBuffer !== 'undefined' && typeof ArrayBuffer.isView === 'function' && ArrayBuffer.isView(rawData)) {
        if (rawData.byteLength <= 0 || rawData.byteLength > MAX_TAP_BYTES) return '';
        bytes = new Uint8Array(rawData.buffer, rawData.byteOffset, rawData.byteLength);
      } else {
        if (rawData.byteLength <= 0 || rawData.byteLength > MAX_TAP_BYTES) return '';
        bytes = new Uint8Array(rawData);
      }
    } catch {
      return '';
    }
    if (!bytes || !bytes.length) return '';
    let i = 0;
    const len = bytes.length;
    while (i < len && (bytes[i] === 0x20 || bytes[i] === 0x09 || bytes[i] === 0x0A || bytes[i] === 0x0D)) i++;
    if (i >= len) return '';
    const first = bytes[i];
    if (first !== 0x7B && first !== 0x5B && (first < 0x30 || first > 0x39)) return '';
    try {
      return utf8Decoder.decode(bytes);
    } catch {
      return '';
    }
  }

  function parseSingleStreamFrame(s) {
    if (!s || s.length > MAX_TAP_BYTES) return { ok: false, frame: null };
    let jsonStr = '';
    let isSocketIo = false;
    if (s[0] === '{' || s[0] === '[') {
      jsonStr = s;
    } else {
      const m = s.match(/^\d+(?:\/[^,]*,)?(\[[\s\S]*\]|\{[\s\S]*\})$/);
      if (!m) return { ok: false, frame: null };
      jsonStr = m[1];
      isSocketIo = true;
    }
    let parsed;
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      return { ok: false, frame: null };
    }
    if (!parsed || typeof parsed !== 'object') return { ok: true, frame: null };
    let eventName = '';
    let body = parsed;
    if (isSocketIo && Array.isArray(parsed) && typeof parsed[0] === 'string' && parsed[1] && typeof parsed[1] === 'object') {
      eventName = parsed[0];
      body = parsed[1];
    } else if (!Array.isArray(parsed)) {
      eventName = String(parsed.event || parsed.type || parsed.t || parsed.channel || parsed.topic || parsed.op || '');
    }
    const evLower = eventName.toLowerCase();
    if (evLower === 'ping' || evLower === 'pong' || evLower === 'heartbeat' || evLower === 'hb') {
      return { ok: true, frame: null };
    }
    if (Array.isArray(body) ? body.length === 0 : Object.keys(body).length === 0) {
      return { ok: true, frame: null };
    }
    return { ok: true, frame: { event: eventName, body } };
  }

  function parseStreamFrames(rawText) {
    if (typeof rawText !== 'string') return [];
    const s = rawText.trim();
    if (!s || s.length > MAX_TAP_BYTES) return [];
    const whole = parseSingleStreamFrame(s);
    if (whole.ok) return whole.frame ? [whole.frame] : [];
    if (!s.includes('\n') && !s.includes('\r')) return [];
    const lines = s.split(/\r?\n/);
    const frames = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const res = parseSingleStreamFrame(line);
      if (res.ok && res.frame) frames.push(res.frame);
    }
    return frames;
  }

  function parseStreamFrameText(rawText) {
    const frames = parseStreamFrames(rawText);
    return frames.length ? frames[0] : null;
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
  let tapDisabled = false;

  function isSiteTapEnabled() {
    if (tapDisabled) return false;
    try {
      if (typeof document !== 'undefined' && document.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true') {
        return false;
      }
      if (window !== window.top && window.top?.document?.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true') {
        return false;
      }
    } catch {}
    return true;
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    try {
      document.addEventListener('xxyy:tap-enabled', ev => {
        tapDisabled = ev?.detail?.enabled === false;
        if (tapDisabled) {
          earlyStickyTaps.clear();
          earlyTapQueue.length = 0;
        }
      });
    } catch {}
  }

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
        if (!isSiteTapEnabled()) {
          earlyStickyTaps.clear();
          earlyTapQueue.length = 0;
          return;
        }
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
      if (!isSiteTapEnabled() || !isEligibleFrame()) return;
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
        if (!isSiteTapEnabled()) return origOpen.apply(this, arguments);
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
        if (!isSiteTapEnabled()) return;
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
            if (resp && typeof resp === 'object' && isTapObjectWithinBudget(resp)) {
              body = resp;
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
        if (!isSiteTapEnabled()) return origSend.apply(this, arguments);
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

  function looksLikeStreamingPath(u) {
    const p = String(u?.pathname || '').toLowerCase();
    const s = String(u?.search || '').toLowerCase();
    return /(?:^|\/)(?:stream|sse|events|ndjson|live|feed|push|realtime|real-time)(?:\/|$)/.test(p)
      || /(?:stream=true|sse=1|format=ndjson|format=sse|events=1)/.test(s);
  }

  function pumpFetchStream(cloned, u, isMut, tapExtra) {
    try {
      const reader = cloned.body.getReader();
      if (!reader || !utf8Decoder) return false;
      let buffer = '';
      let rawAccum = '';
      let totalBytes = 0;
      let emittedAny = false;
      let sseEvent = '';
      let sseDataLines = [];

      const flushSseBlock = () => {
        if (!sseDataLines.length) return;
        const payload = sseDataLines.join('\n').trim();
        sseDataLines = [];
        const evName = sseEvent;
        sseEvent = '';
        if (!payload || payload === '[DONE]') return;
        const frames = parseStreamFrames(payload);
        for (let i = 0; i < frames.length; i++) {
          emittedAny = true;
          rawAccum = '';
          emitTap(u, frames[i].body, 'sse', frames[i].event || evName || '', tapExtra);
        }
      };

      const processLine = rawLine => {
        const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
        if (!line.trim()) {
          flushSseBlock();
          return;
        }
        if (line.startsWith(':')) return;
        if (line.startsWith('event:')) {
          sseEvent = line.slice(6).trim();
          return;
        }
        if (line.startsWith('id:') || line.startsWith('retry:')) return;
        if (line.startsWith('data:')) {
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') return;
          const frames = parseStreamFrames(payload);
          if (frames.length) {
            const evName = sseEvent;
            sseEvent = '';
            for (let i = 0; i < frames.length; i++) {
              emittedAny = true;
              rawAccum = '';
              emitTap(u, frames[i].body, 'sse', frames[i].event || evName || '', tapExtra);
            }
          } else {
            sseDataLines.push(payload);
          }
          return;
        }
        const frames = parseStreamFrames(line);
        for (let i = 0; i < frames.length; i++) {
          emittedAny = true;
          rawAccum = '';
          emitTap(u, frames[i].body, isMut ? 'http' : 'sse', frames[i].event || (isMut ? 'mutation' : ''), tapExtra);
        }
      };

      const pump = () => reader.read().then(res => {
        if (!isSiteTapEnabled()) {
          try { reader.cancel?.(); } catch {}
          return;
        }
        if (res && res.value !== undefined) {
          const chunk = res.value;
          const chunkLen = typeof chunk === 'string' ? chunk.length : (chunk?.byteLength || chunk?.length || 0);
          totalBytes += chunkLen;
          if (totalBytes > MAX_TAP_BYTES) {
            try { reader.cancel?.(); } catch {}
            return;
          }
          const decoded = typeof chunk === 'string' ? chunk : utf8Decoder.decode(chunk, { stream: !res.done });
          buffer += decoded;
          if (!emittedAny) {
            rawAccum += decoded;
            if (rawAccum.length > MAX_TAP_BYTES) rawAccum = '';
          }
          let nl = buffer.indexOf('\n');
          while (nl >= 0) {
            const line = buffer.slice(0, nl);
            buffer = buffer.slice(nl + 1);
            processLine(line);
            nl = buffer.indexOf('\n');
          }
        }
        if (res && res.done) {
          try {
            const tail = utf8Decoder.decode();
            if (tail) {
              buffer += tail;
              if (!emittedAny && rawAccum) rawAccum += tail;
            }
          } catch {}
          if (buffer.trim()) processLine(buffer);
          flushSseBlock();
          if (!emittedAny && rawAccum && rawAccum.length <= MAX_TAP_BYTES) {
            const fallbackFrames = parseStreamFrames(rawAccum);
            for (let i = 0; i < fallbackFrames.length; i++) {
              emittedAny = true;
              emitTap(u, fallbackFrames[i].body, 'http', fallbackFrames[i].event || (isMut ? 'mutation' : ''), tapExtra);
            }
          }
          if (!emittedAny && isMut) emitTap(u, { ok: true }, 'http', 'mutation', tapExtra);
          return;
        }
        return pump();
      }, () => {
        if (!emittedAny && isMut && isSiteTapEnabled()) emitTap(u, { ok: true }, 'http', 'mutation', tapExtra);
      });

      pump();
      return true;
    } catch {
      return false;
    }
  }

  const origFetch = typeof window.fetch === 'function'
    ? window.fetch
    : (typeof fetch === 'function' ? fetch : null);
  if (typeof origFetch === 'function') {
    const wrappedFetch = function (input, init) {
      const promise = origFetch.apply(this, arguments);
      if (!isSiteTapEnabled()) return promise;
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
          if (!isSiteTapEnabled()) return;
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
            if (cloned.body && typeof cloned.body.getReader === 'function' && looksLikeStreamingPath(u)) {
              if (pumpFetchStream(cloned, u, isMut, tapExtra)) return;
            }
            if (typeof cloned.text === 'function') {
              cloned.text().then(txt => {
                if (!isSiteTapEnabled()) return;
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
                if (isMut && isSiteTapEnabled()) emitTap(u, { ok: true }, 'http', 'mutation', tapExtra);
              });
            } else if (typeof cloned.json === 'function') {
              cloned.json().then(obj => {
                if (!isSiteTapEnabled()) return;
                try {
                  let body = (obj && typeof obj === 'object' && isTapObjectWithinBudget(obj)) ? obj : null;
                  if (!body && isMut) body = { ok: true };
                  if (!body) return;
                  emitTap(u, body, 'http', isMut ? 'mutation' : '', tapExtra);
                } catch {}
              }, () => {
                if (isMut && isSiteTapEnabled()) emitTap(u, { ok: true }, 'http', 'mutation', tapExtra);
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

  const WORKER_SKIP_EVENTS = new Set([
    'ping', 'pong', 'heartbeat', 'hb',
    'ack', 'ready', 'init', 'unsubscribed',
    'auth', 'login', 'logout', 'error'
  ]);
  const KNOWN_STREAM_EVENTS = new Set([
    'SWAP_INSERT',
    'SWAP_BATCH_INSERT',
    'POOL_UPDATE',
    'POOL_INSERT',
    'TOKEN_UPDATE',
    'TOKEN_METADATA_UPDATE',
    'POST_INSERT',
    'SOCIAL_POST',
    'SUBSCRIBED'
  ]);

  function looksLikeWorkerStreamEnvelope(rawData, eventName) {
    if (Array.isArray(rawData)) return true;
    const evUpper = String(eventName || '').toUpperCase();
    if (KNOWN_STREAM_EVENTS.has(evUpper)) return true;
    if (rawData.t != null && rawData.d != null) return true;
    if (rawData.event != null && rawData.data != null) return true;
    if (rawData.topic != null && rawData.payload != null) return true;
    if (rawData.channel != null && rawData.message != null) return true;
    return Boolean(
      rawData.data != null || rawData.d != null || rawData.payload != null
      || rawData.message != null || rawData.batch != null
      || rawData.trades != null || rawData.tokens != null
      || rawData.txHash != null || rawData.transaction_hash != null
      || rawData.socials != null || rawData.posts != null || rawData.tweets != null
      || rawData.address != null || rawData.token_address != null || rawData.tokenAddress != null
      || rawData.pool_address != null || rawData.market_cap_usd != null
    );
  }

  function normalizeWorkerEnvelopeBody(rawData, eventName) {
    if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) return rawData;
    const needsD = rawData.t != null && rawData.t !== 'messages' && rawData.d !== undefined && rawData.data === undefined && rawData.type === undefined;
    const needsEvent = !rawData.type && !rawData.event && Boolean(eventName);
    if (!needsD && !needsEvent) return rawData;
    return {
      ...rawData,
      ...(needsEvent ? { event: eventName } : null),
      ...(needsD ? { type: String(rawData.t), data: rawData.d } : null)
    };
  }

  function parseWorkerObjectFrame(rawData, hasValidatedWsInit, eventHint = '') {
    if (!rawData || typeof rawData !== 'object') return null;

    if (rawData.t === 'messages' && Array.isArray(rawData.batch)) {
      const batch = rawData.batch.filter(item => {
        if (!item || typeof item !== 'object') return false;
        const t = String(item.type || item.event || '').toLowerCase();
        return t !== 'ping' && t !== 'pong' && t !== 'heartbeat' && t !== 'hb' && t !== 'ack';
      });
      if (!batch.length) return null;
      const body = { t: 'messages', batch };
      if (!isTapObjectWithinBudget(body)) return null;
      return { event: 'worker_batch', body };
    }

    const eventName = String(rawData.event || rawData.type || rawData.t || rawData.channel || rawData.topic || rawData.op || eventHint || '');
    const evLower = eventName.toLowerCase();
    if (WORKER_SKIP_EVENTS.has(evLower)) return null;
    if (!hasValidatedWsInit && !looksLikeWorkerStreamEnvelope(rawData, eventName)) return null;
    if (Array.isArray(rawData) ? rawData.length === 0 : Object.keys(rawData).length === 0) return null;
    if (!isTapObjectWithinBudget(rawData)) return null;
    return { event: eventName, body: normalizeWorkerEnvelopeBody(rawData, eventName) };
  }

  function parseWorkerStreamFrames(rawData, hasValidatedWsInit) {
    if (typeof rawData === 'string') {
      const strFrames = parseStreamFrames(rawData);
      const out = [];
      for (let i = 0; i < strFrames.length; i++) {
        const f = strFrames[i];
        const evLower = String(f.event || '').toLowerCase();
        if (WORKER_SKIP_EVENTS.has(evLower)) continue;
        if (f.body && typeof f.body === 'object') {
          if (f.body.t === 'messages' && Array.isArray(f.body.batch)) {
            const batch = f.body.batch.filter(item => {
              if (!item || typeof item !== 'object') return false;
              const t = String(item.type || item.event || '').toLowerCase();
              return t !== 'ping' && t !== 'pong' && t !== 'heartbeat' && t !== 'hb' && t !== 'ack';
            });
            if (batch.length) out.push({ event: 'worker_batch', body: { t: 'messages', batch } });
            continue;
          }
          if (!hasValidatedWsInit && !looksLikeWorkerStreamEnvelope(f.body, f.event)) continue;
          out.push({ event: f.event, body: normalizeWorkerEnvelopeBody(f.body, f.event) });
        }
      }
      return out;
    }
    if (!rawData || typeof rawData !== 'object') return [];
    if (isBinaryBufferData(rawData)) {
      const txt = decodeBinaryTapText(rawData);
      return txt ? parseWorkerStreamFrames(txt, hasValidatedWsInit) : [];
    }
    if (isBlobData(rawData)) return [];
    const single = parseWorkerObjectFrame(rawData, hasValidatedWsInit);
    return single ? [single] : [];
  }

  function parseWorkerStreamData(rawData, hasValidatedWsInit) {
    const frames = parseWorkerStreamFrames(rawData, hasValidatedWsInit);
    return frames.length ? frames[0] : null;
  }

  function emitFramesFromText(u, txt, transport) {
    const frames = parseStreamFrames(txt);
    for (let i = 0; i < frames.length; i++) {
      emitTap(u, frames[i].body, transport, frames[i].event);
    }
  }

  function attachStreamTap(target, u, transport) {
    try {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener('message', ev => {
        if (!isSiteTapEnabled() || !isEligibleFrame()) return;
        try {
          const raw = ev?.data;
          if (typeof raw === 'string') {
            emitFramesFromText(u, raw, transport);
            return;
          }
          if (isBinaryBufferData(raw)) {
            const txt = decodeBinaryTapText(raw);
            if (txt) emitFramesFromText(u, txt, transport);
            return;
          }
          if (isBlobData(raw) && raw.size > 0 && raw.size <= MAX_TAP_BYTES) {
            raw.text().then(txt => {
              if (!isSiteTapEnabled() || !isEligibleFrame()) return;
              if (typeof txt === 'string' && txt && txt.length <= MAX_TAP_BYTES) {
                emitFramesFromText(u, txt, transport);
              }
            }, () => {});
          }
        } catch {}
      });
    } catch {}
  }

  const workerWsUrl = new WeakMap();
  const workerBlocked = new WeakSet();

  function isAnalyticsOrTelemetryOrigin(u) {
    if (!u) return false;
    const host = String(u.hostname || '').toLowerCase();
    return /(?:^|\.)(?:sentry\.io|datadoghq\.com|datadoghq\.eu|posthog\.com|segment\.io|segment\.com|mixpanel\.com|amplitude\.com|google-analytics\.com|googletagmanager\.com|clarity\.ms|fullstory\.com|hotjar\.com|bugsnag\.com|logrocket\.com|intercom\.io|crisp\.chat)$/i.test(host);
  }

  function inspectWorkerInitUrl(workerKey, rawInitUrl) {
    if (!rawInitUrl) return;
    const wsU = parseWsTapUrl(rawInitUrl);
    if (wsU) {
      workerBlocked.delete(workerKey);
      workerWsUrl.set(workerKey, wsU);
      return;
    }
    try {
      const loc = getLocation();
      const locOrigin = loc && typeof loc.origin === 'string' ? loc.origin : '';
      const base = (loc && (loc.href || loc.origin)) || 'https://basedbot.app/';
      const u = new URL(String(rawInitUrl), base);
      const host = String(u.hostname || '').toLowerCase();
      if (u.protocol === 'ws:' || u.protocol === 'wss:') {
        workerBlocked.add(workerKey);
        return;
      }
      if (isAnalyticsOrTelemetryOrigin(u)) {
        workerBlocked.add(workerKey);
        return;
      }
      if ((u.protocol === 'https:' || u.protocol === 'http:') && (host === 'basedbot.app' || host.endsWith('.basedbot.app') || (locOrigin && u.origin === locOrigin))) {
        workerBlocked.delete(workerKey);
        workerWsUrl.set(workerKey, u);
      }
    } catch {}
  }

  function wrapWorkerPostTarget(targetObj, workerKey) {
    if (!targetObj || typeof targetObj.postMessage !== 'function') return;
    const origPost = targetObj.postMessage;
    try {
      Object.defineProperty(targetObj, 'postMessage', {
        configurable: true,
        writable: true,
        value: function (msg) {
          if (!isSiteTapEnabled()) return origPost.apply(this, arguments);
          try {
            const initUrl = typeof msg?.url === 'string'
              ? msg.url
              : (typeof msg?.wsUrl === 'string'
                ? msg.wsUrl
                : (typeof msg?.endpoint === 'string'
                  ? msg.endpoint
                  : (typeof msg?.streamUrl === 'string' ? msg.streamUrl : (typeof msg?.socketUrl === 'string' ? msg.socketUrl : ''))));
            if (msg && typeof msg === 'object' && (msg.t === 'init' || msg.type === 'init') && initUrl) {
              inspectWorkerInitUrl(workerKey, initUrl);
            }
          } catch {}
          return origPost.apply(this, arguments);
        }
      });
    } catch {}
  }

  function attachWorkerMessageListener(msgTarget, workerKey, fallbackUrl) {
    if (!msgTarget || typeof msgTarget.addEventListener !== 'function') return;
    msgTarget.addEventListener('message', ev => {
      if (!isSiteTapEnabled() || !isEligibleFrame() || workerBlocked.has(workerKey)) return;
      try {
        const raw = ev?.data;
        if (isBlobData(raw)) {
          if (raw.size > 0 && raw.size <= MAX_TAP_BYTES) {
            raw.text().then(txt => {
              if (!isSiteTapEnabled() || !isEligibleFrame() || workerBlocked.has(workerKey)) return;
              if (typeof txt !== 'string' || !txt || txt.length > MAX_TAP_BYTES) return;
              const wsU = workerWsUrl.get(workerKey);
              const frames = parseWorkerStreamFrames(txt, Boolean(wsU));
              const destU = wsU || fallbackUrl;
              for (let i = 0; i < frames.length; i++) {
                emitTap(destU, frames[i].body, 'ws', frames[i].event);
              }
            }, () => {});
          }
          return;
        }
        const wsU = workerWsUrl.get(workerKey);
        const frames = parseWorkerStreamFrames(raw, Boolean(wsU));
        if (!frames.length) return;
        const destU = wsU || fallbackUrl;
        for (let i = 0; i < frames.length; i++) {
          emitTap(destU, frames[i].body, 'ws', frames[i].event);
        }
      } catch {}
    });
  }

  function attachWorkerTap(worker, fallbackUrl) {
    try {
      if (!worker || typeof worker.addEventListener !== 'function') return;
      wrapWorkerPostTarget(worker, worker);
      attachWorkerMessageListener(worker, worker, fallbackUrl);
    } catch {}
  }

  function attachSharedWorkerTap(sharedWorker, fallbackUrl) {
    try {
      const port = sharedWorker && sharedWorker.port;
      if (!port || typeof port.addEventListener !== 'function') return;
      wrapWorkerPostTarget(port, sharedWorker);
      attachWorkerMessageListener(port, sharedWorker, fallbackUrl);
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

  const OrigSharedWorker = typeof window.SharedWorker === 'function'
    ? window.SharedWorker
    : (typeof SharedWorker === 'function' ? SharedWorker : null);
  if (OrigSharedWorker) {
    try {
      const wrappedSharedWorker = typeof Proxy === 'function'
        ? new Proxy(OrigSharedWorker, {
          construct(target, args, newTarget) {
            const sw = Reflect.construct(target, args, newTarget);
            try {
              if (isEligibleFrame()) {
                const u = parseWorkerTapUrl(args?.[0]);
                if (u) attachSharedWorkerTap(sw, u);
              }
            } catch {}
            return sw;
          }
        })
        : function BasedbotTappedSharedWorker(scriptUrl, opts) {
          const sw = arguments.length > 1 ? new OrigSharedWorker(scriptUrl, opts) : new OrigSharedWorker(scriptUrl);
          try {
            if (isEligibleFrame()) {
              const u = parseWorkerTapUrl(scriptUrl);
              if (u) attachSharedWorkerTap(sw, u);
            }
          } catch {}
          return sw;
        };
      if (typeof Proxy !== 'function') {
        wrappedSharedWorker.prototype = OrigSharedWorker.prototype;
      }
      if (typeof window.SharedWorker === 'function') window.SharedWorker = wrappedSharedWorker;
      if (typeof SharedWorker === 'function' && typeof globalThis !== 'undefined' && globalThis.SharedWorker === OrigSharedWorker) {
        globalThis.SharedWorker = wrappedSharedWorker;
      }
    } catch {}
  }
})();
