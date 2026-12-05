/* DeBot MAIN-world stream tap (document_start, read-only passthrough for SharedWorker/WebSocket/SSE). */
(() => {
  if (typeof window === 'undefined' || !window) return;
  if (Object.prototype.hasOwnProperty.call(window, '__xxdbTapInstalled')) return;
  try {
    Object.defineProperty(window, '__xxdbTapInstalled', { value: true, configurable: true });
  } catch {
    return;
  }

  const MAX_TAP_BYTES = 3000000;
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

  function parseDebotStreamPayload(rawData) {
    if (typeof rawData === 'string') {
      const s = rawData.trim();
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

    if (!rawData || typeof rawData !== 'object') return null;
    if (typeof ArrayBuffer !== 'undefined' && (rawData instanceof ArrayBuffer || ArrayBuffer.isView(rawData))) return null;
    if (typeof Blob !== 'undefined' && rawData instanceof Blob) return null;

    if (rawData.type === 'socket-event') {
      const event = String(rawData.event || '');
      if (SKIP_EVENTS.has(event.toLowerCase())) return null;
      if (Array.isArray(rawData.args) && rawData.args.length === 0) return null;
      try {
        const serialized = JSON.stringify(rawData);
        if (!serialized || serialized.length > MAX_TAP_BYTES) return null;
      } catch {
        return null;
      }
      return { event, body: rawData };
    }

    const event = String(rawData.event || rawData.type || rawData.channel || rawData.topic || '');
    if (SKIP_EVENTS.has(event.toLowerCase())) return null;
    if (Array.isArray(rawData) ? rawData.length === 0 : Object.keys(rawData).length === 0) return null;
    try {
      const serialized = JSON.stringify(rawData);
      if (!serialized || serialized.length > MAX_TAP_BYTES) return null;
    } catch {
      return null;
    }
    return { event, body: rawData };
  }

  function emitDebotTap(u, body, transport, eventName) {
    try {
      if (!isEligibleFrame()) return;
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

  function attachDebotStreamTap(target, u, transport) {
    try {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener('message', ev => {
        try {
          if (!isEligibleFrame()) return;
          const parsed = parseDebotStreamPayload(ev?.data);
          if (!parsed) return;
          emitDebotTap(u, parsed.body, transport, parsed.event);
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
})();
