/* GMGN MAIN-world network response tap (read-only passthrough for feed acceleration). */
(() => {
  if (typeof window === 'undefined' || !window) return;
  if (Object.prototype.hasOwnProperty.call(window, '__xxsbTapInstalled')) return;
  try {
    Object.defineProperty(window, '__xxsbTapInstalled', { value: true, configurable: true });
  } catch {
    return;
  }

  const MAX_TAP_BYTES = 3000000;
  const WHITELIST_PREFIXES = [
    '/vas/api/v1/follow/follow_wallet_trade_list',
    '/vas/api/v1/follow_cards/cards/',
    '/api/v1/follow_token/following_group_tokens/',
    '/vas/api/v1/twitter/messages',
    '/api/v1/token_stat/',
    '/api/v1/token_info',
    '/api/v1/mutil_window_token_info',
    '/defi/quotation/v1/tokens/',
    '/defi/quotation/v1/rank/'
  ];
  const MUTATION_PREFIXES = [
    '/api/v1/follow_wallet',
    '/vas/api/v1/follow/follow_wallet',
    '/vas/api/v1/follow/unfollow',
    '/vas/api/v1/follow/update',
    '/vas/api/v1/follow/add',
    '/vas/api/v1/follow/delete',
    '/api/v1/follow_token/',
    '/vas/api/v1/follow_token/',
    '/api/v1/follow/follow_token',
    '/api/v1/wallet_remark'
  ];
  const STRIP_QUERY_KEYS = [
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
    'user_id'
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
      return String(fe.getAttribute('data-xxsb-frame') || '');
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

  function parseTapUrl(rawUrl) {
    try {
      const loc = getLocation();
      const base = (loc && (loc.href || loc.origin)) || 'https://gmgn.ai/';
      const u = new URL(String(rawUrl || ''), base);
      if (loc && loc.origin && loc.origin !== 'null' && u.origin !== loc.origin) {
        return null;
      }
      for (let i = 0; i < WHITELIST_PREFIXES.length; i++) {
        if (u.pathname.startsWith(WHITELIST_PREFIXES[i])) return u;
      }
      for (let i = 0; i < MUTATION_PREFIXES.length; i++) {
        if (u.pathname.startsWith(MUTATION_PREFIXES[i])) return u;
      }
    } catch {}
    return null;
  }

  function normalizeTapMethod(method) {
    const m = String(method || 'GET').trim().toUpperCase();
    return m || 'GET';
  }

  function isWhitelistTapUrl(u) {
    if (!u || !u.pathname) return false;
    for (let i = 0; i < WHITELIST_PREFIXES.length; i++) {
      if (u.pathname.startsWith(WHITELIST_PREFIXES[i])) return true;
    }
    return false;
  }

  function isMutationTapUrl(u, method = 'GET') {
    if (!u || !u.pathname) return false;
    const m = normalizeTapMethod(method);
    if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return false;
    if (isWhitelistTapUrl(u)) return false;
    for (let i = 0; i < MUTATION_PREFIXES.length; i++) {
      if (u.pathname.startsWith(MUTATION_PREFIXES[i])) return true;
    }
    return false;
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

  function detectActiveXTab() {
    try {
      const doc = window.document || (typeof document !== 'undefined' ? document : null);
      if (!doc || typeof doc.querySelector !== 'function') return '';
      if (doc.querySelector('[role="tab"][id$="-tab-user"][aria-selected="true"]')) return 'user';
      if (doc.querySelector('[role="tab"][id$="-tab-featured"][aria-selected="true"]')) return 'featured';
      if (doc.querySelector('[role="tab"][id$="-tab-recommended"][aria-selected="true"]')) return 'recommended';
    } catch {}
    return '';
  }

  function isAllowedGmgnWsUrl(u, loc) {
    if (!u) return false;
    if (u.protocol !== 'wss:' && u.protocol !== 'ws:') return false;
    const host = String(u.hostname || '').toLowerCase();
    if (host === 'gmgn.ai' || host.endsWith('.gmgn.ai')) return true;
    const locHost = String(loc?.hostname || '').toLowerCase();
    return Boolean(locHost && host === locHost);
  }

  function parseWsTapUrl(rawUrl) {
    try {
      const loc = getLocation();
      const base = (loc && (loc.href || loc.origin)) || 'https://gmgn.ai/';
      const u = new URL(String(rawUrl || ''), base);
      if (!isAllowedGmgnWsUrl(u, loc)) return null;
      return u;
    } catch {}
    return null;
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

  function emitTap(u, body, transport = 'http', eventName = '') {
    try {
      if (!isEligibleFrame()) return;
      const loc = getLocation();
      const targetOrigin = loc && typeof loc.origin === 'string' ? loc.origin : '';
      if (!targetOrigin || targetOrigin === 'null') return;
      const topWin = window.top;
      if (!topWin || typeof topWin.postMessage !== 'function') return;
      const msg = {
        __xxsbTap: 1,
        v: 1,
        path: u.pathname || '/ws',
        search: sanitizeSearch(u.search),
        frameFeed: getFrameFeedAttr(),
        xTab: transport === 'http' ? detectActiveXTab() : '',
        ts: Date.now(),
        status: 200,
        body
      };
      if (transport !== 'http') msg.transport = transport;
      if (eventName) msg.event = eventName;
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
              method: normalizeTapMethod(method),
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
          const isMut = isMutationTapUrl(u, meta.method);
          if (!isMut && !isWhitelistTapUrl(u)) return;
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
          if ((!body || typeof body !== 'object') && isMut) {
            body = { ok: true };
          }
          if (!body || typeof body !== 'object') return;
          emitTap(u, body, 'http', isMut ? 'mutation' : '');
        } catch {}
      };

      XHR.prototype.send = function () {
        try {
          if (isEligibleFrame()) {
            const meta = xhrMeta.get(this);
            if (meta) {
              meta.done = false;
              const tapU = parseTapUrl(meta.url);
              if (tapU && (isWhitelistTapUrl(tapU) || isMutationTapUrl(tapU, meta.method))) {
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
        const reqMethod = normalizeTapMethod(
          (init && init.method) || (input && typeof input === 'object' && input.method) || 'GET'
        );
        const u = parseTapUrl(rawUrl);
        if (!u || !promise || typeof promise.then !== 'function') return promise;
        const isMut = isMutationTapUrl(u, reqMethod);
        if (!isMut && !isWhitelistTapUrl(u)) return promise;
        promise.then(res => {
          try {
            if (!res || !res.ok || (isMut ? (res.status < 200 || res.status >= 300) : res.status !== 200)) return;
            if (typeof res.clone !== 'function') {
              if (isMut) emitTap(u, { ok: true }, 'http', 'mutation');
              return;
            }
            const cloned = res.clone();
            if (!cloned) {
              if (isMut) emitTap(u, { ok: true }, 'http', 'mutation');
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
                  emitTap(u, body, 'http', isMut ? 'mutation' : '');
                } catch {}
              }, () => {
                if (isMut) emitTap(u, { ok: true }, 'http', 'mutation');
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
                  emitTap(u, body, 'http', isMut ? 'mutation' : '');
                } catch {}
              }, () => {
                if (isMut) emitTap(u, { ok: true }, 'http', 'mutation');
              });
            } else if (isMut) {
              emitTap(u, { ok: true }, 'http', 'mutation');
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

  function parseStreamPayload(rawData, allowObject = false) {
    if (typeof rawData === 'string') return parseStreamFrameText(rawData);
    if (!allowObject || !rawData || typeof rawData !== 'object') return null;
    if (typeof ArrayBuffer !== 'undefined' && (rawData instanceof ArrayBuffer || ArrayBuffer.isView(rawData))) return null;
    if (typeof Blob !== 'undefined' && rawData instanceof Blob) return null;
    const eventName = String(rawData.event || rawData.type || rawData.channel || rawData.topic || rawData.op || '');
    const evLower = eventName.toLowerCase();
    if (
      evLower === 'ping' || evLower === 'pong' || evLower === 'heartbeat' || evLower === 'hb'
      || evLower === 'ack' || evLower === 'auth' || evLower === 'login' || evLower === 'logout'
      || evLower === 'ready' || evLower === 'init' || evLower === 'subscribed' || evLower === 'unsubscribed'
    ) {
      return null;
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

  function attachStreamTap(target, u, transport, allowObject = false) {
    try {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener('message', ev => {
        try {
          if (!isEligibleFrame()) return;
          const parsed = parseStreamPayload(ev?.data, allowObject);
          if (!parsed) return;
          emitTap(u, parsed.body, transport, parsed.event);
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
        : function GmgnTappedWS(url, protocols) {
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
                const base = (loc && (loc.href || loc.origin)) || 'https://gmgn.ai/';
                const u = new URL(String(args?.[0] || ''), base);
                if (loc?.origin && u.origin === loc.origin) attachStreamTap(es, u, 'sse');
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

  function parseSameOriginScriptUrl(rawUrl) {
    try {
      const loc = getLocation();
      const locOrigin = loc && typeof loc.origin === 'string' ? loc.origin : '';
      if (!locOrigin || locOrigin === 'null') return null;
      const base = (loc && (loc.href || locOrigin)) || 'https://gmgn.ai/';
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
                if (u && worker?.port) attachStreamTap(worker.port, u, 'ws', true);
              }
            } catch {}
            return worker;
          }
        })
        : null;
      if (wrappedSW) {
        if (typeof window.SharedWorker === 'function') window.SharedWorker = wrappedSW;
        if (typeof SharedWorker === 'function' && typeof globalThis !== 'undefined' && globalThis.SharedWorker === OrigSW) {
          globalThis.SharedWorker = wrappedSW;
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
                const u = parseSameOriginScriptUrl(args?.[0]);
                if (u) attachStreamTap(worker, u, 'ws', true);
              }
            } catch {}
            return worker;
          }
        })
        : null;
      if (wrappedWorker) {
        if (typeof window.Worker === 'function') window.Worker = wrappedWorker;
        if (typeof Worker === 'function' && typeof globalThis !== 'undefined' && globalThis.Worker === OrigWorker) {
          globalThis.Worker = wrappedWorker;
        }
      }
    } catch {}
  }
})();
