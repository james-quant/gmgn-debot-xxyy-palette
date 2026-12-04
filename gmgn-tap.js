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
    '/vas/api/v1/twitter/messages'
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

  function emitTap(u, body) {
    try {
      if (!isEligibleFrame()) return;
      const loc = getLocation();
      const targetOrigin = loc && typeof loc.origin === 'string' ? loc.origin : '';
      if (!targetOrigin || targetOrigin === 'null') return;
      const topWin = window.top;
      if (!topWin || typeof topWin.postMessage !== 'function') return;
      topWin.postMessage({
        __xxsbTap: 1,
        v: 1,
        path: u.pathname,
        search: sanitizeSearch(u.search),
        frameFeed: getFrameFeedAttr(),
        xTab: detectActiveXTab(),
        ts: Date.now(),
        status: 200,
        body
      }, targetOrigin);
    } catch {}
  }

  const XHR = window.XMLHttpRequest || (typeof XMLHttpRequest === 'function' ? XMLHttpRequest : null);
  if (XHR && XHR.prototype) {
    const origOpen = XHR.prototype.open;
    const origSend = XHR.prototype.send;
    const xhrMeta = new WeakMap();

    if (typeof origOpen === 'function' && typeof origSend === 'function') {
      XHR.prototype.open = function (_method, url) {
        try {
          if (isEligibleFrame()) {
            const prev = xhrMeta.get(this);
            xhrMeta.set(this, {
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
          if (this.status !== 200) return;
          if (!isEligibleFrame()) return;
          const u = parseTapUrl(meta.url);
          if (!u) return;

          const rt = String(this.responseType || '').toLowerCase();
          let body = null;
          if (rt === '' || rt === 'text') {
            const txt = this.responseText;
            if (typeof txt !== 'string' || !txt || txt.length > MAX_TAP_BYTES) return;
            body = JSON.parse(txt);
          } else if (rt === 'json') {
            const resp = this.response;
            if (!resp || typeof resp !== 'object') return;
            const serialized = JSON.stringify(resp);
            if (!serialized || serialized.length > MAX_TAP_BYTES) return;
            body = resp;
          } else {
            return;
          }
          if (!body || typeof body !== 'object') return;
          emitTap(u, body);
        } catch {}
      };

      XHR.prototype.send = function () {
        try {
          if (isEligibleFrame()) {
            const meta = xhrMeta.get(this);
            if (meta) {
              meta.done = false;
              if (parseTapUrl(meta.url)) {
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
    const wrappedFetch = function (input) {
      const promise = origFetch.apply(this, arguments);
      try {
        if (!isEligibleFrame()) return promise;
        const rawUrl = (typeof input === 'string' || (typeof URL !== 'undefined' && input instanceof URL))
          ? String(input)
          : (input && typeof input === 'object' && input.url ? String(input.url) : '');
        const u = parseTapUrl(rawUrl);
        if (!u || !promise || typeof promise.then !== 'function') return promise;
        promise.then(res => {
          try {
            if (!res || !res.ok || res.status !== 200) return;
            if (typeof res.clone !== 'function') return;
            const cloned = res.clone();
            if (!cloned) return;
            if (typeof cloned.text === 'function') {
              cloned.text().then(txt => {
                try {
                  if (typeof txt !== 'string' || !txt || txt.length > MAX_TAP_BYTES) return;
                  const body = JSON.parse(txt);
                  if (!body || typeof body !== 'object') return;
                  emitTap(u, body);
                } catch {}
              }, () => {});
            } else if (typeof cloned.json === 'function') {
              cloned.json().then(obj => {
                try {
                  if (!obj || typeof obj !== 'object') return;
                  const serialized = JSON.stringify(obj);
                  if (!serialized || serialized.length > MAX_TAP_BYTES) return;
                  emitTap(u, obj);
                } catch {}
              }, () => {});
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
