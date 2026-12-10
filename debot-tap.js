/* DeBot MAIN-world stream & API tap (document_start, read-only passthrough for SharedWorker/WebSocket/SSE/fetch/XHR). */
(() => {
  if (typeof window === 'undefined' || !window) return;
  if (Object.prototype.hasOwnProperty.call(window, '__xxdbTapInstalled')) return;
  try {
    Object.defineProperty(window, '__xxdbTapInstalled', { value: true, configurable: true });
  } catch {
    return;
  }

  const MAX_TAP_BYTES = 3000000;
  let tapDisabled = false;
  try {
    if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
      document.addEventListener('xxyy:tap-enabled', ev => {
        tapDisabled = ev?.detail?.enabled === false;
      });
    }
  } catch {}

  function isSiteTapEnabled() {
    if (tapDisabled) return false;
    try {
      if (typeof document !== 'undefined' && document?.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true') {
        return false;
      }
    } catch {}
    try {
      if (window.top && window.top !== window) {
        if (window.top.document?.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true') {
          return false;
        }
      }
    } catch {}
    return true;
  }

  const sharedTextDecoder = typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null;

  function isTapObjectWithinBudget(obj, maxBytes = MAX_TAP_BYTES) {
    if (!obj || typeof obj !== 'object') return false;
    const MAX_NODES = 64;
    const MAX_DEPTH = 16;
    const ancestors = new Set();
    let nodes = 0;
    let est = 0;
    const walk = (val, mult, depth) => {
      if (val === null || val === undefined) {
        est += 4 * mult;
        return est <= maxBytes;
      }
      const t = typeof val;
      if (t === 'string') {
        est += (val.length + 2) * mult;
        return est <= maxBytes;
      }
      if (t === 'number' || t === 'boolean' || t === 'bigint') {
        est += 16 * mult;
        return est <= maxBytes;
      }
      if (t !== 'object') return true;
      if (nodes >= MAX_NODES || depth > MAX_DEPTH || ancestors.has(val)) return true;
      nodes++;
      ancestors.add(val);
      try {
        if (Array.isArray(val)) {
          const len = val.length;
          est += 2 * mult;
          if (est > maxBytes) return false;
          if (len > 0) {
            const sampleCount = Math.min(len, 8);
            const step = len / sampleCount;
            const childMult = mult * step;
            for (let i = 0; i < sampleCount; i++) {
              const idx = Math.min(len - 1, Math.floor(i * step));
              if (!walk(val[idx], childMult, depth + 1)) return false;
              if (nodes >= MAX_NODES) break;
            }
          }
        } else {
          let keys;
          try { keys = Object.keys(val); } catch { return true; }
          const len = keys.length;
          est += 2 * mult;
          if (est > maxBytes) return false;
          if (len > 0) {
            const sampleCount = Math.min(len, 12);
            const step = len / sampleCount;
            const childMult = mult * step;
            for (let i = 0; i < sampleCount; i++) {
              const k = keys[Math.min(len - 1, Math.floor(i * step))];
              est += (k.length + 4) * childMult;
              if (est > maxBytes) return false;
              let child;
              try { child = val[k]; } catch { continue; }
              if (!walk(child, childMult, depth + 1)) return false;
              if (nodes >= MAX_NODES) break;
            }
          }
        }
        return est <= maxBytes;
      } finally {
        ancestors.delete(val);
      }
    };
    return walk(obj, 1, 0);
  }

  function decodeBinaryTapBytes(rawData) {
    try {
      if (!rawData || typeof rawData !== 'object') return '';
      let uint8 = null;
      const isArrBuf = (typeof ArrayBuffer !== 'undefined' && rawData instanceof ArrayBuffer)
        || Object.prototype.toString.call(rawData) === '[object ArrayBuffer]';
      if (isArrBuf) {
        if (!(rawData.byteLength > 0 && rawData.byteLength <= MAX_TAP_BYTES)) return '';
        uint8 = new Uint8Array(rawData);
      } else if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(rawData)) {
        if (!(rawData.byteLength > 0 && rawData.byteLength <= MAX_TAP_BYTES)) return '';
        uint8 = new Uint8Array(rawData.buffer, rawData.byteOffset, rawData.byteLength);
      } else {
        return '';
      }
      let i = 0;
      const len = uint8.length;
      while (i < len) {
        const b = uint8[i];
        if (b !== 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d) break;
        i++;
      }
      if (i >= len) return '';
      const first = uint8[i];
      if (first !== 0x7b && first !== 0x5b && (first < 0x30 || first > 0x39)) return '';
      if (!sharedTextDecoder) return '';
      return sharedTextDecoder.decode(uint8);
    } catch {
      return '';
    }
  }
  const READ_TAP_PREFIXES = [
    '/api/wallet/track/transactions',
    '/api/official/signal/channel/list',
    '/api/social/twitter/',
    '/api/self-select/token/group/rank',
    '/api/token/group/rank',
    '/api/dashboard/chain/recommend/hot_token',
    '/api/dashboard/chain/recommend/new_pair',
    '/api/dashboard/token/',
    '/api/market/token/info',
    '/api/wallet/remark/list',
    '/api/wallet/group/list',
    '/api/self-select/token/group/list',
    '/api/token/group/list',
    '/api/social/subscribe/list'
  ];
  const READ_IGNORE_PREFIXES = [
    '/api/wallet/remark/wallets/',
    '/api/wallet/track/list',
    '/api/wallet/track/token/wallets',
    '/api/wallet/track/tokens',
    '/api/wallet/track/collected/group',
    '/api/wallet/track_and_remark/count',
    '/api/wallet/group/hot_token_wallets/'
  ];
  const MUTATION_TAP_PREFIXES = [
    '/api/wallet/remark/',
    '/api/wallet/track/',
    '/api/wallet/group/',
    '/api/dt_trading/wallet/group/',
    '/api/self-select/',
    '/api/token/group/',
    '/api/social/subscribe/'
  ];
  const MUTATION_METHOD_BASES = [
    '/api/wallet/remark',
    '/api/wallet/track',
    '/api/wallet/group',
    '/api/dt_trading/wallet/group',
    '/api/me/tracking',
    '/api/self-select',
    '/api/token/group',
    '/api/social/subscribe',
    '/api/user/twitter/remark'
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
    'user_id',
    'uid'
  ];
  const SKIP_EVENTS = new Set([
    'ping', 'pong', 'heartbeat', 'hb', 'ack',
    'connect', 'disconnect', 'auth', 'login', 'logout',
    'session', 'subscribe', 'unsubscribe', 'ready'
  ]);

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
      return String(fe.getAttribute('data-xxdb-sb-frame') || fe.getAttribute('data-xxdb-frame') || '');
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

  function isAllowedDebotHost(hostname) {
    const h = String(hostname || '').toLowerCase();
    if (!h) return false;
    if (h === 'debot.ai' || h.endsWith('.debot.ai')) return true;
    const loc = getLocation();
    const locHost = String(loc?.hostname || '').toLowerCase();
    return Boolean(locHost && h === locHost);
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

  function parseSingleDebotStreamString(rawStr) {
    const s = rawStr.trim();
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
    let event = '';
    let body = parsed;
    if (isSocketIo && Array.isArray(parsed) && typeof parsed[0] === 'string' && parsed[1] && typeof parsed[1] === 'object') {
      event = parsed[0];
      body = parsed[1];
    } else if (!Array.isArray(parsed)) {
      event = String(parsed.event || parsed.type || parsed.channel || parsed.topic || '');
    }
    if (SKIP_EVENTS.has(event.toLowerCase())) return null;
    if (Array.isArray(body) ? body.length === 0 : Object.keys(body).length === 0) return null;
    return { event, body };
  }

  function parseDebotStreamPayload(rawData) {
    if (typeof rawData === 'string') {
      return parseSingleDebotStreamString(rawData);
    }

    if (!rawData || typeof rawData !== 'object') return null;
    if (
      (typeof ArrayBuffer !== 'undefined' && (rawData instanceof ArrayBuffer || ArrayBuffer.isView(rawData)))
      || Object.prototype.toString.call(rawData) === '[object ArrayBuffer]'
    ) return null;
    if (
      (typeof Blob !== 'undefined' && rawData instanceof Blob)
      || Object.prototype.toString.call(rawData) === '[object Blob]'
    ) return null;

    if (rawData.type === 'socket-event') {
      const event = String(rawData.event || '');
      if (SKIP_EVENTS.has(event.toLowerCase())) return null;
      if (Array.isArray(rawData.args) && rawData.args.length === 0) return null;
      if (!isTapObjectWithinBudget(rawData)) return null;
      return { event, body: rawData };
    }

    const event = String(rawData.event || rawData.type || rawData.channel || rawData.topic || '');
    if (SKIP_EVENTS.has(event.toLowerCase())) return null;
    if (Array.isArray(rawData) ? rawData.length === 0 : Object.keys(rawData).length === 0) return null;
    if (!isTapObjectWithinBudget(rawData)) return null;
    return { event, body: rawData };
  }

  function parseDebotStreamFrames(rawData) {
    if (typeof rawData === 'string') {
      const s = rawData.trim();
      if (!s || s.length > MAX_TAP_BYTES) return [];
      const single = parseSingleDebotStreamString(s);
      if (single) return [single];
      if (!s.includes('\n')) return [];
      const lines = s.split(/\r?\n/);
      const out = [];
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const frame = parseSingleDebotStreamString(line);
        if (frame) out.push(frame);
      }
      return out;
    }
    const singleObj = parseDebotStreamPayload(rawData);
    return singleObj ? [singleObj] : [];
  }

  function emitDebotTap(u, body, transport, eventName) {
    try {
      if (!isSiteTapEnabled() || !isEligibleFrame()) return;
      const loc = getLocation();
      const targetOrigin = loc && typeof loc.origin === 'string' ? loc.origin : '';
      if (!targetOrigin || targetOrigin === 'null') return;
      const topWin = window.top;
      if (!topWin || typeof topWin.postMessage !== 'function') return;
      topWin.postMessage({
        __xxdbTap: 1,
        v: 1,
        transport,
        path: (u && u.pathname) || '/ws',
        search: sanitizeSearch(u && u.search),
        frameFeed: getFrameFeedAttr(),
        event: eventName || '',
        ts: Date.now(),
        status: 200,
        body
      }, targetOrigin);
    } catch {}
  }

  function emitParsedDebotFrames(u, transport, rawData) {
    const frames = parseDebotStreamFrames(rawData);
    for (let i = 0; i < frames.length; i++) {
      emitDebotTap(u, frames[i].body, transport, frames[i].event);
    }
  }

  function attachDebotStreamTap(target, u, transport) {
    try {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener('message', ev => {
        try {
          if (!isSiteTapEnabled() || !isEligibleFrame()) return;
          const rawData = ev?.data;
          if (!rawData) return;
          const isBlob = (typeof Blob !== 'undefined' && rawData instanceof Blob)
            || (typeof rawData === 'object' && Object.prototype.toString.call(rawData) === '[object Blob]' && typeof rawData.text === 'function');
          if (isBlob) {
            if (!(rawData.size > 0 && rawData.size <= MAX_TAP_BYTES) || typeof rawData.text !== 'function') return;
            rawData.text().then(txt => {
              try {
                if (!isSiteTapEnabled() || !isEligibleFrame()) return;
                emitParsedDebotFrames(u, transport, txt);
              } catch {}
            }, () => {});
            return;
          }
          if (
            typeof rawData === 'object'
            && (
              (typeof ArrayBuffer !== 'undefined' && (rawData instanceof ArrayBuffer || ArrayBuffer.isView(rawData)))
              || Object.prototype.toString.call(rawData) === '[object ArrayBuffer]'
            )
          ) {
            const decoded = decodeBinaryTapBytes(rawData);
            if (!decoded) return;
            emitParsedDebotFrames(u, transport, decoded);
            return;
          }
          emitParsedDebotFrames(u, transport, rawData);
        } catch {}
      });
    } catch {}
  }

  function parseSameOriginScriptUrl(rawUrl) {
    try {
      const loc = getLocation();
      const locOrigin = loc && typeof loc.origin === 'string' ? loc.origin : '';
      if (!locOrigin || locOrigin === 'null') return null;
      const base = (loc && (loc.href || locOrigin)) || 'https://debot.ai/';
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
                const loc = getLocation();
                const base = (loc && (loc.href || loc.origin)) || 'https://debot.ai/';
                const u = new URL(String(args?.[0] || ''), base);
                if ((u.protocol === 'wss:' || u.protocol === 'ws:') && isAllowedDebotHost(u.hostname)) {
                  attachDebotStreamTap(ws, u, 'ws');
                }
              }
            } catch {}
            return ws;
          }
        })
        : function DebotTappedWS(url, protocols) {
          const ws = arguments.length > 1 ? new OrigWS(url, protocols) : new OrigWS(url);
          try {
            if (isEligibleFrame()) {
              const loc = getLocation();
              const base = (loc && (loc.href || loc.origin)) || 'https://debot.ai/';
              const u = new URL(String(url || ''), base);
              if ((u.protocol === 'wss:' || u.protocol === 'ws:') && isAllowedDebotHost(u.hostname)) {
                attachDebotStreamTap(ws, u, 'ws');
              }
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

  const OrigSW = typeof window.SharedWorker === 'function'
    ? window.SharedWorker
    : (typeof SharedWorker === 'function' ? SharedWorker : null);
  if (OrigSW) {
    try {
      const wrappedSW = typeof Proxy === 'function'
        ? new Proxy(OrigSW, {
          construct(target, args, newTarget) {
            const worker = Reflect.construct(target, args, newTarget);
            try {
              if (isEligibleFrame()) {
                const u = parseSameOriginScriptUrl(args?.[0]);
                if (u && worker?.port) attachDebotStreamTap(worker.port, u, 'ws');
              }
            } catch {}
            return worker;
          }
        })
        : function DebotTappedSW(scriptUrl, opts) {
          const worker = arguments.length > 1 ? new OrigSW(scriptUrl, opts) : new OrigSW(scriptUrl);
          try {
            if (isEligibleFrame()) {
              const u = parseSameOriginScriptUrl(scriptUrl);
              if (u && worker?.port) attachDebotStreamTap(worker.port, u, 'ws');
            }
          } catch {}
          return worker;
        };
      if (typeof Proxy !== 'function') wrappedSW.prototype = OrigSW.prototype;
      if (typeof window.SharedWorker === 'function') window.SharedWorker = wrappedSW;
      if (typeof SharedWorker === 'function' && typeof globalThis !== 'undefined' && globalThis.SharedWorker === OrigSW) {
        globalThis.SharedWorker = wrappedSW;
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
                const u = parseSameOriginScriptUrl(args?.[0]);
                if (u) attachDebotStreamTap(worker, u, 'ws');
              }
            } catch {}
            return worker;
          }
        })
        : function DebotTappedWorker(scriptUrl, opts) {
          const worker = arguments.length > 1 ? new OrigWorker(scriptUrl, opts) : new OrigWorker(scriptUrl);
          try {
            if (isEligibleFrame()) {
              const u = parseSameOriginScriptUrl(scriptUrl);
              if (u) attachDebotStreamTap(worker, u, 'ws');
            }
          } catch {}
          return worker;
        };
      if (typeof Proxy !== 'function') wrappedWorker.prototype = OrigWorker.prototype;
      if (typeof window.Worker === 'function') window.Worker = wrappedWorker;
      if (typeof Worker === 'function' && typeof globalThis !== 'undefined' && globalThis.Worker === OrigWorker) {
        globalThis.Worker = wrappedWorker;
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
                const base = (loc && (loc.href || loc.origin)) || 'https://debot.ai/';
                const u = new URL(String(args?.[0] || ''), base);
                if ((loc?.origin && u.origin === loc.origin) || isAllowedDebotHost(u.hostname)) {
                  attachDebotStreamTap(es, u, 'sse');
                }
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

  function classifyDebotHttpUrl(rawUrl, method = 'GET') {
    try {
      const m = String(method || 'GET').trim().toUpperCase();
      const loc = getLocation();
      const base = (loc && (loc.href || loc.origin)) || 'https://debot.ai/';
      const u = new URL(String(rawUrl || ''), base);
      if (loc && loc.origin && loc.origin !== 'null' && u.origin !== loc.origin && !isAllowedDebotHost(u.hostname)) {
        return null;
      }
      const p = String(u.pathname || '');
      for (let i = 0; i < READ_TAP_PREFIXES.length; i++) {
        if (p.startsWith(READ_TAP_PREFIXES[i])) return { u, kind: 'read' };
      }
      for (let i = 0; i < READ_IGNORE_PREFIXES.length; i++) {
        if (p.startsWith(READ_IGNORE_PREFIXES[i])) return null;
      }
      if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') {
        return null;
      }
      for (let i = 0; i < MUTATION_TAP_PREFIXES.length; i++) {
        if (p.startsWith(MUTATION_TAP_PREFIXES[i])) return { u, kind: 'mutation' };
      }
      for (let i = 0; i < MUTATION_METHOD_BASES.length; i++) {
        const basePath = MUTATION_METHOD_BASES[i];
        if (p === basePath || p.startsWith(basePath + '/')) return { u, kind: 'mutation' };
      }
    } catch {}
    return null;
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
              method: method == null ? 'GET' : String(method),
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
          const info = classifyDebotHttpUrl(meta.url, meta.method);
          if (!info) return;
          if (info.kind === 'mutation' ? (this.status < 200 || this.status >= 300) : this.status !== 200) return;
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
          }
          if ((!body || typeof body !== 'object') && info.kind === 'mutation') {
            body = { ok: true };
          }
          if (!body || typeof body !== 'object') return;
          emitDebotTap(info.u, body, 'http', info.kind === 'mutation' ? 'mutation' : '');
        } catch {}
      };

      XHR.prototype.send = function () {
        if (!isSiteTapEnabled()) return origSend.apply(this, arguments);
        try {
          if (isEligibleFrame()) {
            const meta = xhrMeta.get(this);
            if (meta) {
              meta.done = false;
              if (classifyDebotHttpUrl(meta.url, meta.method)) {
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
      if (!isSiteTapEnabled()) return promise;
      try {
        if (!isEligibleFrame()) return promise;
        const rawUrl = (typeof input === 'string' || (typeof URL !== 'undefined' && input instanceof URL))
          ? String(input)
          : (input && typeof input === 'object' && input.url ? String(input.url) : '');
        const reqMethod = (init && init.method) || (input && typeof input === 'object' && input.method) || 'GET';
        const info = classifyDebotHttpUrl(rawUrl, reqMethod);
        if (!info || !promise || typeof promise.then !== 'function') return promise;
        promise.then(res => {
          try {
            if (!isSiteTapEnabled()) return;
            if (!res || !res.ok || (info.kind === 'mutation' ? (res.status < 200 || res.status >= 300) : res.status !== 200)) return;
            if (typeof res.clone !== 'function') {
              if (info.kind === 'mutation') emitDebotTap(info.u, { ok: true }, 'http', 'mutation');
              return;
            }
            let cloned = null;
            try { cloned = res.clone(); } catch { cloned = null; }
            if (!cloned) {
              if (info.kind === 'mutation') emitDebotTap(info.u, { ok: true }, 'http', 'mutation');
              return;
            }
            if (cloned.body && typeof cloned.body.getReader === 'function') {
              const reader = cloned.body.getReader();
              const decoder = typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null;
              let lineBuf = '';
              let fallbackBuf = '';
              let totalBytes = 0;
              let emittedCount = 0;
              const isMut = info.kind === 'mutation';
              const evtName = isMut ? 'mutation' : '';
              const processLine = rawLine => {
                const trimmed = rawLine.trim();
                if (!trimmed) return false;
                let candidate = trimmed;
                if (candidate.startsWith('data:')) {
                  candidate = candidate.slice(5).trim();
                  if (!candidate || candidate === '[DONE]') return false;
                }
                if (candidate[0] !== '{' && candidate[0] !== '[') return false;
                try {
                  const obj = JSON.parse(candidate);
                  if (obj && typeof obj === 'object') {
                    emitDebotTap(info.u, obj, 'http', evtName);
                    emittedCount++;
                    fallbackBuf = '';
                    return true;
                  }
                } catch {}
                return false;
              };
              const pump = () => reader.read().then(({ done, value }) => {
                try {
                  if (!isSiteTapEnabled()) {
                    try { reader.cancel?.().catch?.(() => {}); } catch {}
                    return;
                  }
                  if (done) {
                    if (decoder) {
                      const tail = decoder.decode();
                      if (tail) {
                        lineBuf += tail;
                        if (emittedCount === 0) fallbackBuf += tail;
                      }
                    }
                    if (emittedCount > 0) {
                      if (lineBuf.trim()) processLine(lineBuf);
                      return;
                    }
                    let body = null;
                    const s = fallbackBuf.trim();
                    if (s && s.length <= MAX_TAP_BYTES) {
                      try { body = JSON.parse(s); } catch {}
                    }
                    if ((!body || typeof body !== 'object') && isMut) body = { ok: true };
                    if (body && typeof body === 'object') emitDebotTap(info.u, body, 'http', evtName);
                    return;
                  }
                  if (value != null) {
                    const chunkLen = typeof value === 'string' ? value.length : (value.byteLength || value.length || 0);
                    totalBytes += chunkLen;
                    if (totalBytes > MAX_TAP_BYTES) {
                      try { reader.cancel?.().catch?.(() => {}); } catch {}
                      if (emittedCount === 0 && isMut) emitDebotTap(info.u, { ok: true }, 'http', 'mutation');
                      return;
                    }
                    let chunkText = '';
                    if (typeof value === 'string') {
                      chunkText = value;
                    } else if (decoder) {
                      chunkText = decoder.decode(value, { stream: true });
                    }
                    if (chunkText) {
                      lineBuf += chunkText;
                      if (emittedCount === 0) fallbackBuf += chunkText;
                      let nlIdx;
                      while ((nlIdx = lineBuf.indexOf('\n')) !== -1) {
                        const line = lineBuf.slice(0, nlIdx);
                        lineBuf = lineBuf.slice(nlIdx + 1);
                        processLine(line);
                      }
                    }
                  }
                  return pump();
                } catch {}
              }, () => {
                if (isSiteTapEnabled() && emittedCount === 0 && isMut) {
                  emitDebotTap(info.u, { ok: true }, 'http', 'mutation');
                }
              });
              pump();
            } else if (typeof cloned.text === 'function') {
              cloned.text().then(txt => {
                try {
                  if (!isSiteTapEnabled()) return;
                  let body = null;
                  if (typeof txt === 'string' && txt && txt.length <= MAX_TAP_BYTES) {
                    try { body = JSON.parse(txt); } catch {}
                  }
                  if ((!body || typeof body !== 'object') && info.kind === 'mutation') body = { ok: true };
                  if (!body || typeof body !== 'object') return;
                  emitDebotTap(info.u, body, 'http', info.kind === 'mutation' ? 'mutation' : '');
                } catch {}
              }, () => {
                if (isSiteTapEnabled() && info.kind === 'mutation') emitDebotTap(info.u, { ok: true }, 'http', 'mutation');
              });
            } else if (typeof cloned.json === 'function') {
              cloned.json().then(obj => {
                try {
                  if (!isSiteTapEnabled()) return;
                  let body = (obj && typeof obj === 'object' && isTapObjectWithinBudget(obj)) ? obj : null;
                  if (!body && info.kind === 'mutation') body = { ok: true };
                  if (!body) return;
                  emitDebotTap(info.u, body, 'http', info.kind === 'mutation' ? 'mutation' : '');
                } catch {}
              }, () => {
                if (isSiteTapEnabled() && info.kind === 'mutation') emitDebotTap(info.u, { ok: true }, 'http', 'mutation');
              });
            } else if (info.kind === 'mutation') {
              emitDebotTap(info.u, { ok: true }, 'http', 'mutation');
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
})();
