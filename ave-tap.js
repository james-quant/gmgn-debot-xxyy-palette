/* Ave.ai MAIN-world network response tap (read-only passthrough for ccwlsc.com & same-origin feeds). */
(() => {
  if (typeof window === 'undefined' || !window) return;
  if (Object.prototype.hasOwnProperty.call(window, '__xxavTapInstalled')) return;
  try {
    Object.defineProperty(window, '__xxavTapInstalled', { value: true, configurable: true });
  } catch {
    return;
  }

  const MAX_TAP_BYTES = 3000000;
  const MAX_ESTIMATE_STEPS = 256;
  const MAX_ESTIMATE_DEPTH = 4;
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
      const ownDoc = typeof document !== 'undefined' ? document : null;
      const ownEl = ownDoc?.documentElement;
      if (ownEl && (ownEl.getAttribute?.('data-xxyy-tap-disabled') === 'true' || ownEl.dataset?.xxyyTapDisabled === 'true')) {
        return false;
      }
    } catch {}
    try {
      if (window.top && window.top !== window) {
        const topEl = window.top.document?.documentElement;
        if (topEl && (topEl.getAttribute?.('data-xxyy-tap-disabled') === 'true' || topEl.dataset?.xxyyTapDisabled === 'true')) {
          return false;
        }
      }
    } catch {}
    return true;
  }

  const utf8Decoder = typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null;

  function decodeBytesSlice(u8) {
    if (utf8Decoder) return utf8Decoder.decode(u8);
    let out = '';
    for (let i = 0; i < u8.length; i += 8192) {
      out += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    }
    return out;
  }

  function isArrayBufferLike(val) {
    if (!val || typeof val !== 'object') return false;
    if (typeof ArrayBuffer !== 'undefined' && val instanceof ArrayBuffer) return true;
    return Object.prototype.toString.call(val) === '[object ArrayBuffer]';
  }

  function isArrayBufferViewLike(val) {
    if (!val || typeof val !== 'object') return false;
    if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(val)) return true;
    return isArrayBufferLike(val.buffer) && typeof val.byteOffset === 'number' && typeof val.byteLength === 'number';
  }

  function isBlobLike(val) {
    if (!val || typeof val !== 'object') return false;
    if (typeof Blob !== 'undefined' && val instanceof Blob) return true;
    return Object.prototype.toString.call(val) === '[object Blob]' && typeof val.text === 'function';
  }

  function decodeBinaryTapText(raw) {
    try {
      if (!raw || typeof raw !== 'object') return '';
      let u8 = null;
      if (isArrayBufferLike(raw)) {
        if (raw.byteLength === 0 || raw.byteLength > MAX_TAP_BYTES) return '';
        u8 = new Uint8Array(raw);
      } else if (isArrayBufferViewLike(raw)) {
        if (raw.byteLength === 0 || raw.byteLength > MAX_TAP_BYTES) return '';
        u8 = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
      } else {
        return '';
      }
      let i = 0;
      const scanLimit = Math.min(u8.byteLength, 64);
      while (i < scanLimit && (u8[i] === 0x20 || u8[i] === 0x09 || u8[i] === 0x0a || u8[i] === 0x0d)) i++;
      if (i >= u8.byteLength) return '';
      const b = u8[i];
      if (b !== 0x7b && b !== 0x5b && (b < 0x30 || b > 0x39)) return '';
      return decodeBytesSlice(u8);
    } catch {
      return '';
    }
  }

  function estimateValueBytes(val, state, depth) {
    if (val == null) return 4;
    const t = typeof val;
    if (t === 'string') return val.length + 2;
    if (t === 'number') return 12;
    if (t === 'boolean') return 5;
    if (t !== 'object') return 8;
    if (isArrayBufferLike(val) || isArrayBufferViewLike(val)) {
      return val.byteLength <= MAX_TAP_BYTES ? val.byteLength : MAX_TAP_BYTES + 1;
    }
    if (isBlobLike(val)) return val.size;
    if (state.steps >= MAX_ESTIMATE_STEPS || depth >= MAX_ESTIMATE_DEPTH) return 32;
    state.steps++;
    if (Array.isArray(val)) {
      const len = val.length;
      if (len === 0) return 2;
      if (len > 300000) return MAX_TAP_BYTES + 1;
      const sampleCount = Math.min(len, 16);
      let sampleSum = 0;
      for (let i = 0; i < sampleCount; i++) {
        const idx = sampleCount === len ? i : (sampleCount === 1 ? 0 : Math.floor((i * (len - 1)) / (sampleCount - 1)));
        sampleSum += estimateValueBytes(val[idx], state, depth + 1);
        if (sampleSum > MAX_TAP_BYTES) return sampleSum;
      }
      return Math.ceil((sampleSum / sampleCount) * len) + len + 2;
    }
    const keys = Object.keys(val);
    const kLen = keys.length;
    if (kLen === 0) return 2;
    if (kLen > 100000) return MAX_TAP_BYTES + 1;
    const sampleCount = Math.min(kLen, 24);
    let sampleSum = 0;
    for (let i = 0; i < sampleCount; i++) {
      const idx = sampleCount === kLen ? i : (sampleCount === 1 ? 0 : Math.floor((i * (kLen - 1)) / (sampleCount - 1)));
      const k = keys[idx];
      sampleSum += k.length + 4 + estimateValueBytes(val[k], state, depth + 1);
      if (sampleSum > MAX_TAP_BYTES) return sampleSum;
    }
    return Math.ceil((sampleSum / sampleCount) * kLen) + kLen + 2;
  }

  function isTapObjectWithinBudget(obj, maxBytes = MAX_TAP_BYTES) {
    if (!obj || typeof obj !== 'object') return false;
    try {
      return estimateValueBytes(obj, { steps: 0 }, 0) <= maxBytes;
    } catch {
      return false;
    }
  }
  const AVE_API_ORIGINS = new Set([
    'https://ccwlsc.com',
    'https://nscc-cd.com',
    'https://hbhuixinkx.com',
    'https://primpom.com',
    'https://ft367.com'
  ]);
  const WHITELIST_PREFIXES = [
    '/v2api/token/v1/',
    '/v2api/token_info/',
    '/v1api/v4/tokens/treasure/list',
    '/v2api/fav_users/v1/user/historyMonitorv2',
    '/v2api/signals/v2/timeline',
    '/v2api/signals/v2/public/multi_chain/list',
    '/v2api/uniform_monitor/v1/tokens/favorite',
    '/v2api/uniform_monitor/v1/wallets/favorite',
    '/v2api/uniform_monitor/v1/wallet_remarks/list',
    '/v2api/uniform_monitor/v1/wallet_remarks/simple_list',
    '/v2api/uniform_monitor/v1/wallet_remarks/batch_get',
    '/v1api/v3/users/fav/users',
    '/v2api/social/v1/post/homepage',
    '/v2api/telegram/v1/message/homepage',
    '/v2api/pump/v1/list'
  ];
  const MUTATION_PREFIXES = [
    '/v2api/uniform_monitor/v1/tokens/',
    '/v2api/uniform_monitor/v1/wallets/',
    '/v2api/uniform_monitor/v1/wallet_remarks/',
    '/v2api/uniform_monitor/v1/monitor/',
    '/v2api/fav_users/v1/',
    '/v2api/social/v1/follow',
    '/v2api/social/v1/subscribe',
    '/v1api/v4/user/fav',
    '/v2api/user/fav'
  ];
  const READONLY_UNIFORM_PATHS = new Set([
    '/v2api/uniform_monitor/v1/tokens/favorite',
    '/v2api/uniform_monitor/v1/tokens/favorite/list',
    '/v2api/uniform_monitor/v1/tokens/favorite/check',
    '/v2api/uniform_monitor/v1/tokens/favorite/groups',
    '/v2api/uniform_monitor/v1/wallets/favorite',
    '/v2api/uniform_monitor/v1/wallets/favorite/list',
    '/v2api/uniform_monitor/v1/wallets/favorite/groups',
    '/v2api/uniform_monitor/v1/wallets/favorite/export',
    '/v2api/uniform_monitor/v1/wallet_remarks/list',
    '/v2api/uniform_monitor/v1/wallet_remarks/simple_list',
    '/v2api/uniform_monitor/v1/wallet_remarks/batch_get',
    '/v2api/uniform_monitor/v1/monitor/wallets',
    '/v2api/uniform_monitor/v1/monitor/check',
    '/v2api/fav_users/v1/user/historyMonitorv2'
  ]);
  const STRIP_QUERY_KEYS = [
    'self_address',
    'userAddress',
    'user_address',
    'wallet_address',
    'ave_token',
    'token',
    'auth',
    'authorization',
    'signature',
    'sig',
    'device_id',
    'fp_did',
    'client_id',
    'tab_id',
    'user_id',
    'uid',
    'from_app',
    'app_ver',
    'tz_name',
    'tz_offset',
    'app_lang',
    'os'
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
      return String(fe.getAttribute('data-xxav-frame') || '');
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

  function isAllowedAveApiOrigin(origin) {
    if (!origin || origin === 'null') return false;
    if (AVE_API_ORIGINS.has(origin)) return true;
    const sources = [];
    try {
      const ownAttr = document.documentElement?.dataset?.xxavApiOrigins;
      if (ownAttr) sources.push(ownAttr);
    } catch {}
    try {
      if (window.top && window.top !== window) {
        const topAttr = window.top.document?.documentElement?.dataset?.xxavApiOrigins;
        if (topAttr) sources.push(topAttr);
      }
    } catch {}
    for (const raw of sources) {
      for (const part of String(raw).split(',')) {
        if (part.trim() === origin) return true;
      }
    }
    return false;
  }

  function isAllowedAveWsUrl(u, loc) {
    if (!u) return false;
    if (u.protocol !== 'wss:' && u.protocol !== 'ws:') return false;
    const host = String(u.hostname || '').toLowerCase();
    if (host === 'ave.ai' || host.endsWith('.ave.ai')) return true;
    const locHost = String(loc?.hostname || '').toLowerCase();
    if (locHost && host === locHost) return true;
    if (isAllowedAveApiOrigin('https://' + host)) return true;
    for (const origin of AVE_API_ORIGINS) {
      try {
        const apiHost = new URL(origin).hostname.toLowerCase();
        if (apiHost && (host === apiHost || host.endsWith('.' + apiHost))) return true;
      } catch {}
    }
    try {
      const ds = document.documentElement?.dataset?.xxavApiOrigins || '';
      for (const part of String(ds).split(',')) {
        const p = part.trim();
        if (!p) continue;
        try {
          const apiHost = new URL(p).hostname.toLowerCase();
          if (apiHost && (host === apiHost || host.endsWith('.' + apiHost))) return true;
        } catch {}
      }
    } catch {}
    return false;
  }

  function parseWsTapUrl(rawUrl) {
    try {
      const loc = getLocation();
      const base = (loc && (loc.href || loc.origin)) || 'https://ave.ai/';
      const u = new URL(String(rawUrl || ''), base);
      if (!isAllowedAveWsUrl(u, loc)) return null;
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
      eventName = String(parsed.event || parsed.type || parsed.channel || parsed.topic || parsed.op || parsed.method || '');
    }
    const evLower = eventName.toLowerCase();
    if (evLower === 'ping' || evLower === 'pong' || evLower === 'heartbeat' || evLower === 'hb') return null;
    if (Array.isArray(body) ? body.length === 0 : Object.keys(body).length === 0) return null;
    return { event: eventName, body };
  }

  function parseStreamFrames(rawText) {
    if (typeof rawText !== 'string') return [];
    const s = rawText.trim();
    if (!s || s.length > MAX_TAP_BYTES) return [];
    const single = parseStreamFrameText(s);
    if (single) return [single];
    if (!s.includes('\n')) return [];
    const lines = s.split(/\r?\n/);
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line === '[DONE]') continue;
      const clean = line.startsWith('data:') ? line.slice(5).trim() : line;
      if (!clean || clean === '[DONE]') continue;
      const frame = parseStreamFrameText(clean);
      if (frame) out.push(frame);
    }
    return out;
  }

  function parseTapUrl(rawUrl) {
    try {
      const loc = getLocation();
      const base = (loc && (loc.href || loc.origin)) || 'https://ave.ai/';
      const u = new URL(String(rawUrl || ''), base);
      const sameOrigin = Boolean(loc && loc.origin && loc.origin !== 'null' && u.origin === loc.origin);
      const isAveApi = isAllowedAveApiOrigin(u.origin);
      if (!isAveApi && !sameOrigin) {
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

  function isMutationTapUrl(u, method = '') {
    if (!u || !u.pathname) return false;
    const m = String(method || '').trim().toUpperCase();
    if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return false;
    if (READONLY_UNIFORM_PATHS.has(u.pathname)) return false;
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

  function isErrorEnvelope(body) {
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

  function emitTap(u, body, transport = 'http', eventName = '') {
    try {
      if (!isSiteTapEnabled() || !isEligibleFrame()) return;
      if (isErrorEnvelope(body)) return;
      const loc = getLocation();
      const targetOrigin = loc && typeof loc.origin === 'string' ? loc.origin : '';
      if (!targetOrigin || targetOrigin === 'null') return;
      const topWin = window.top;
      if (!topWin || typeof topWin.postMessage !== 'function') return;
      const msg = {
        __xxavTap: 1,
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
          if (isSiteTapEnabled() && isEligibleFrame()) {
            const prev = xhrMeta.get(this);
            xhrMeta.set(this, {
              method: method == null || String(method).trim() === '' ? 'GET' : String(method).trim().toUpperCase(),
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
          if (!isSiteTapEnabled()) return;
          const meta = xhrMeta.get(this);
          if (!meta || meta.done) return;
          if (typeof this.readyState === 'number' && this.readyState !== 4) return;
          meta.done = true;
          if (!isEligibleFrame()) return;
          const u = parseTapUrl(meta.url);
          if (!u) return;
          const isMut = isMutationTapUrl(u, meta.method || 'GET');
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
          if ((!body || typeof body !== 'object') && isMut) body = { status: 1, ok: true };
          if (!body || typeof body !== 'object') return;
          emitTap(u, body, 'http', isMut ? 'mutation' : '');
        } catch {}
      };

      XHR.prototype.send = function () {
        try {
          if (!isSiteTapEnabled()) return origSend.apply(this, arguments);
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

  async function readFetchStreamTap(reader, u, isMut) {
    const streamDecoder = typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null;
    let buf = '';
    let totalBytes = 0;
    let emittedAny = false;
    let pendingSseEvent = '';

    const emitLinePayload = line => {
      const trimmed = line.trim();
      if (!trimmed || trimmed === '[DONE]') return false;
      if (trimmed.startsWith('event:')) {
        pendingSseEvent = trimmed.slice(6).trim();
        return false;
      }
      if (trimmed.startsWith(':') || trimmed.startsWith('id:') || trimmed.startsWith('retry:')) {
        return false;
      }
      const clean = trimmed.startsWith('data:') ? trimmed.slice(5).trim() : trimmed;
      if (!clean || clean === '[DONE]') return false;
      if (clean[0] === '{' || clean[0] === '[') {
        try {
          const parsed = JSON.parse(clean);
          if (parsed && typeof parsed === 'object') {
            const ev = pendingSseEvent || (isMut ? 'mutation' : '');
            pendingSseEvent = '';
            emitTap(u, parsed, 'http', ev);
            return true;
          }
        } catch {}
        return false;
      }
      const frame = parseStreamFrameText(clean);
      if (frame && frame.body && typeof frame.body === 'object') {
        const ev = frame.event || pendingSseEvent || (isMut ? 'mutation' : '');
        pendingSseEvent = '';
        emitTap(u, frame.body, 'http', ev);
        return true;
      }
      return false;
    };

    try {
      while (true) {
        if (!isSiteTapEnabled() || !isEligibleFrame()) {
          try { reader.cancel?.(); } catch {}
          return;
        }
        const { value, done } = await reader.read();
        if (value != null) {
          const chunkBytes = typeof value === 'string'
            ? value.length
            : (typeof value.byteLength === 'number' ? value.byteLength : 0);
          totalBytes += chunkBytes;
          if (totalBytes > MAX_TAP_BYTES) {
            try { reader.cancel?.(); } catch {}
            if (isMut && !emittedAny && isSiteTapEnabled()) emitTap(u, { status: 1, ok: true }, 'http', 'mutation');
            return;
          }
          let textChunk = '';
          if (typeof value === 'string') {
            textChunk = value;
          } else if (streamDecoder) {
            textChunk = streamDecoder.decode(value, { stream: !done });
          } else if (isArrayBufferLike(value) || isArrayBufferViewLike(value)) {
            const u8 = isArrayBufferLike(value) ? new Uint8Array(value) : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
            textChunk = decodeBytesSlice(u8);
          }
          buf += textChunk;
        }
        if (buf.length > MAX_TAP_BYTES) {
          try { reader.cancel?.(); } catch {}
          if (isMut && !emittedAny && isSiteTapEnabled()) emitTap(u, { status: 1, ok: true }, 'http', 'mutation');
          return;
        }
        if (buf.includes('\n')) {
          const lastNl = buf.lastIndexOf('\n');
          const completePart = buf.slice(0, lastNl);
          const rest = buf.slice(lastNl + 1);
          const lines = completePart.split(/\r?\n/);
          let lineEmitted = false;
          const unparsedLines = [];
          for (let i = 0; i < lines.length; i++) {
            const l = lines[i];
            if (!l.trim()) {
              pendingSseEvent = '';
              continue;
            }
            if (emitLinePayload(l)) {
              emittedAny = true;
              lineEmitted = true;
            } else {
              unparsedLines.push(l);
            }
          }
          if (emittedAny || unparsedLines.length === 0) {
            buf = unparsedLines.length > 0 && !lineEmitted ? (unparsedLines.join('\n') + '\n' + rest) : rest;
          }
        }
        if (done) {
          if (streamDecoder) {
            try { buf += streamDecoder.decode(); } catch {}
          }
          const tail = buf.trim();
          if (tail) {
            if (emitLinePayload(tail)) {
              emittedAny = true;
            } else if (!emittedAny && tail.length <= MAX_TAP_BYTES) {
              try {
                const fullParsed = JSON.parse(tail);
                if (fullParsed && typeof fullParsed === 'object') {
                  emitTap(u, fullParsed, 'http', isMut ? 'mutation' : '');
                  emittedAny = true;
                }
              } catch {}
            }
          }
          if (!emittedAny && isMut && isSiteTapEnabled()) emitTap(u, { status: 1, ok: true }, 'http', 'mutation');
          return;
        }
      }
    } catch {
      if (!emittedAny && isMut && isSiteTapEnabled()) {
        emitTap(u, { status: 1, ok: true }, 'http', 'mutation');
      }
    }
  }

  const origFetch = typeof window.fetch === 'function'
    ? window.fetch
    : (typeof fetch === 'function' ? fetch : null);
  if (typeof origFetch === 'function') {
    const wrappedFetch = function (input, init) {
      const promise = origFetch.apply(this, arguments);
      try {
        if (!isSiteTapEnabled() || !isEligibleFrame()) return promise;
        const rawUrl = (typeof input === 'string' || (typeof URL !== 'undefined' && input instanceof URL))
          ? String(input)
          : (input && typeof input === 'object' && input.url ? String(input.url) : '');
        const reqMethod = String(
          (init && init.method)
          || (input && typeof input === 'object' && input.method)
          || 'GET'
        ).trim().toUpperCase() || 'GET';
        const u = parseTapUrl(rawUrl);
        if (!u || !promise || typeof promise.then !== 'function') return promise;
        promise.then(res => {
          try {
            if (!isSiteTapEnabled() || !isEligibleFrame()) return;
            const isMut = isMutationTapUrl(u, reqMethod);
            if (!res || !res.ok || (isMut ? (res.status < 200 || res.status >= 300) : res.status !== 200)) return;
            if (typeof res.clone !== 'function') {
              if (isMut) emitTap(u, { status: 1, ok: true }, 'http', 'mutation');
              return;
            }
            const cloned = res.clone();
            if (!cloned) {
              if (isMut) emitTap(u, { status: 1, ok: true }, 'http', 'mutation');
              return;
            }
            let reader = null;
            if (cloned.body && typeof cloned.body.getReader === 'function') {
              try { reader = cloned.body.getReader(); } catch {}
            }
            if (reader) {
              readFetchStreamTap(reader, u, isMut);
            } else if (typeof cloned.text === 'function') {
              cloned.text().then(txt => {
                try {
                  if (!isSiteTapEnabled()) return;
                  let body = null;
                  if (typeof txt === 'string' && txt && txt.length <= MAX_TAP_BYTES) {
                    try { body = JSON.parse(txt); } catch {}
                  }
                  if ((!body || typeof body !== 'object') && isMut) body = { status: 1, ok: true };
                  if (!body || typeof body !== 'object') return;
                  emitTap(u, body, 'http', isMut ? 'mutation' : '');
                } catch {}
              }, () => {
                if (isMut && isSiteTapEnabled()) emitTap(u, { status: 1, ok: true }, 'http', 'mutation');
              });
            } else if (typeof cloned.json === 'function') {
              cloned.json().then(obj => {
                try {
                  if (!isSiteTapEnabled()) return;
                  let body = (obj && typeof obj === 'object' && isTapObjectWithinBudget(obj)) ? obj : null;
                  if (!body && isMut) body = { status: 1, ok: true };
                  if (!body) return;
                  emitTap(u, body, 'http', isMut ? 'mutation' : '');
                } catch {}
              }, () => {
                if (isMut && isSiteTapEnabled()) emitTap(u, { status: 1, ok: true }, 'http', 'mutation');
              });
            } else if (isMut) {
              emitTap(u, { status: 1, ok: true }, 'http', 'mutation');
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
      const base = (loc && (loc.href || locOrigin)) || 'https://ave.ai/';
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
      if (u.origin === locOrigin) return new URL('/ws', locOrigin);
    } catch {}
    return null;
  }

  const COMLINK_CTRL_TYPES = new Set(['GET', 'SET', 'CONSTRUCT', 'ENDPOINT', 'RELEASE', 'RETURN', 'THROW', 'DESTROY']);
  const STREAM_SKIP_EVENTS = new Set([
    'ping', 'pong', 'heartbeat', 'hb', 'ack',
    'auth', 'login', 'logout', 'session', 'ave_token',
    'subscribe', 'unsubscribe', 'init', 'ready', 'connect', 'disconnect'
  ]);

  function extractComlinkStreamPayloads(rawData) {
    if (typeof rawData === 'string') {
      return parseStreamFrames(rawData);
    }
    if (!rawData || typeof rawData !== 'object') return [];
    const binTop = decodeBinaryTapText(rawData);
    if (binTop) return parseStreamFrames(binTop);
    if (isArrayBufferLike(rawData) || isArrayBufferViewLike(rawData)) return [];
    if (isBlobLike(rawData)) return [];

    if (rawData.type === 'APPLY' && Array.isArray(rawData.argumentList)) {
      const out = [];
      let pendingEvName = '';
      for (const arg of rawData.argumentList) {
        const unwrapped = (arg && typeof arg === 'object' && arg.type === 'RAW' && 'value' in arg)
          ? arg.value
          : arg;
        if (typeof unwrapped === 'string') {
          const parsedFrames = parseStreamFrames(unwrapped);
          if (parsedFrames.length > 0) {
            for (let i = 0; i < parsedFrames.length; i++) out.push(parsedFrames[i]);
          } else {
            const trimmed = unwrapped.trim();
            if (trimmed && trimmed.length <= 64 && !pendingEvName) pendingEvName = trimmed;
          }
          continue;
        }
        const binArg = decodeBinaryTapText(unwrapped);
        if (binArg) {
          const parsedFrames = parseStreamFrames(binArg);
          for (let i = 0; i < parsedFrames.length; i++) out.push(parsedFrames[i]);
          continue;
        }
        const item = unwrapped;
        if (!item || typeof item !== 'object' || isErrorEnvelope(item)) continue;
        const ownEvName = String(item.event || item.type || item.channel || item.topic || item.op || '');
        const evName = ownEvName || pendingEvName;
        if (ownEvName || pendingEvName) pendingEvName = '';
        if (STREAM_SKIP_EVENTS.has(evName.toLowerCase())) continue;
        if (Array.isArray(item) ? item.length === 0 : Object.keys(item).length === 0) continue;
        if (!isTapObjectWithinBudget(item)) continue;
        out.push({ event: evName, body: item });
      }
      return out;
    }

    if (rawData.type && COMLINK_CTRL_TYPES.has(String(rawData.type).toUpperCase())) return [];
    if (isErrorEnvelope(rawData)) return [];
    const evName = String(rawData.event || rawData.type || rawData.channel || rawData.topic || rawData.op || rawData.method || '');
    if (STREAM_SKIP_EVENTS.has(evName.toLowerCase())) return [];
    const looksLikeStream = Boolean(
      rawData.event || rawData.data != null || rawData.prices != null || rawData.tx != null || rawData.msg != null || rawData.msgs != null || rawData.list != null
    );
    if (!looksLikeStream) return [];
    if (Array.isArray(rawData) ? rawData.length === 0 : Object.keys(rawData).length === 0) return [];
    if (!isTapObjectWithinBudget(rawData)) return [];
    return [{ event: evName, body: rawData }];
  }

  const tappedStreamTargets = new WeakSet();
  const wrappedPostTargets = new WeakSet();
  const portPeers = new WeakMap();

  function wrapPostMessageForPortTransfer(target, u) {
    try {
      if (!target || typeof target.postMessage !== 'function' || wrappedPostTargets.has(target)) return;
      wrappedPostTargets.add(target);
      const origPost = target.postMessage;
      Object.defineProperty(target, 'postMessage', {
        configurable: true,
        writable: true,
        value: function (_msg, transferOrOpts) {
          try {
            const transferList = Array.isArray(transferOrOpts)
              ? transferOrOpts
              : (transferOrOpts && Array.isArray(transferOrOpts.transfer) ? transferOrOpts.transfer : null);
            if (transferList) {
              for (let i = 0; i < transferList.length; i++) {
                const localPort = portPeers.get(transferList[i]);
                if (localPort) attachComlinkTargetTap(localPort, u);
              }
            }
          } catch {}
          return origPost.apply(this, arguments);
        }
      });
    } catch {}
  }

  function attachComlinkTargetTap(target, u) {
    try {
      if (!target || typeof target.addEventListener !== 'function') return;
      wrapPostMessageForPortTransfer(target, u);
      if (tappedStreamTargets.has(target)) return;
      tappedStreamTargets.add(target);
      target.addEventListener('message', ev => {
        try {
          if (!isSiteTapEnabled() || !isEligibleFrame()) return;
          const raw = ev?.data;
          if (isBlobLike(raw) && raw.size > 0 && raw.size <= MAX_TAP_BYTES) {
            raw.text().then(txt => {
              try {
                if (!isSiteTapEnabled() || !isEligibleFrame()) return;
                const frames = parseStreamFrames(txt);
                for (let i = 0; i < frames.length; i++) {
                  emitTap(u, frames[i].body, 'ws', frames[i].event);
                }
              } catch {}
            }, () => {});
            return;
          }
          const items = extractComlinkStreamPayloads(raw);
          for (let i = 0; i < items.length; i++) {
            emitTap(u, items[i].body, 'ws', items[i].event);
          }
        } catch {}
      });
    } catch {}
  }

  function attachWorkerAndPortTap(worker, u) {
    try {
      attachComlinkTargetTap(worker, u);
    } catch {}
  }

  function attachStreamTap(target, u, transport) {
    try {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener('message', ev => {
        try {
          if (!isSiteTapEnabled() || !isEligibleFrame()) return;
          const raw = ev?.data;
          if (typeof raw === 'string') {
            const frames = parseStreamFrames(raw);
            for (let i = 0; i < frames.length; i++) {
              emitTap(u, frames[i].body, transport, frames[i].event);
            }
            return;
          }
          const binText = decodeBinaryTapText(raw);
          if (binText) {
            const frames = parseStreamFrames(binText);
            for (let i = 0; i < frames.length; i++) {
              emitTap(u, frames[i].body, transport, frames[i].event);
            }
            return;
          }
          if (isBlobLike(raw) && raw.size > 0 && raw.size <= MAX_TAP_BYTES) {
            raw.text().then(txt => {
              try {
                if (!isSiteTapEnabled() || !isEligibleFrame()) return;
                const frames = parseStreamFrames(txt);
                for (let i = 0; i < frames.length; i++) {
                  emitTap(u, frames[i].body, transport, frames[i].event);
                }
              } catch {}
            }, () => {});
          }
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
        : function AveTappedWS(url, protocols) {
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
                const base = (loc && (loc.href || loc.origin)) || 'https://ave.ai/';
                const u = new URL(String(args?.[0] || ''), base);
                if (u.origin === loc?.origin || isAllowedAveApiOrigin(u.origin)) attachStreamTap(es, u, 'sse');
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

  const OrigMC = typeof window.MessageChannel === 'function'
    ? window.MessageChannel
    : (typeof MessageChannel === 'function' ? MessageChannel : null);
  if (OrigMC) {
    try {
      const wrappedMC = typeof Proxy === 'function'
        ? new Proxy(OrigMC, {
          construct(target, args, newTarget) {
            const mc = Reflect.construct(target, args, newTarget);
            try {
              if (mc && mc.port1 && mc.port2) {
                portPeers.set(mc.port1, mc.port2);
                portPeers.set(mc.port2, mc.port1);
              }
            } catch {}
            return mc;
          }
        })
        : function AveTappedMC() {
          const mc = new OrigMC();
          try {
            if (mc && mc.port1 && mc.port2) {
              portPeers.set(mc.port1, mc.port2);
              portPeers.set(mc.port2, mc.port1);
            }
          } catch {}
          return mc;
        };
      if (typeof Proxy !== 'function') wrappedMC.prototype = OrigMC.prototype;
      if (typeof window.MessageChannel === 'function') window.MessageChannel = wrappedMC;
      if (typeof MessageChannel === 'function' && typeof globalThis !== 'undefined' && globalThis.MessageChannel === OrigMC) {
        globalThis.MessageChannel = wrappedMC;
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
                const u = parseWorkerTapUrl(args?.[0]);
                if (u && worker?.port) attachComlinkTargetTap(worker.port, u);
              }
            } catch {}
            return worker;
          }
        })
        : function AveTappedSharedWorker(scriptUrl, opts) {
          const worker = arguments.length > 1 ? new OrigSW(scriptUrl, opts) : new OrigSW(scriptUrl);
          try {
            if (isEligibleFrame()) {
              const u = parseWorkerTapUrl(scriptUrl);
              if (u && worker?.port) attachComlinkTargetTap(worker.port, u);
            }
          } catch {}
          return worker;
        };
      if (typeof Proxy !== 'function') wrappedSW.prototype = OrigSW.prototype;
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
                const u = parseWorkerTapUrl(args?.[0]);
                if (u) attachWorkerAndPortTap(worker, u);
              }
            } catch {}
            return worker;
          }
        })
        : function AveTappedWorker(scriptUrl, opts) {
          const worker = arguments.length > 1 ? new OrigWorker(scriptUrl, opts) : new OrigWorker(scriptUrl);
          try {
            if (isEligibleFrame()) {
              const u = parseWorkerTapUrl(scriptUrl);
              if (u) attachWorkerAndPortTap(worker, u);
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
})();
