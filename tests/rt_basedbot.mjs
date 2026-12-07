import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readText = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

function createBasedbotTestEnv({
  pathname = '/token/elysium/0xShownA',
  search = '',
  origin = 'https://basedbot.app',
  hostname = 'basedbot.app',
  withRaf = false
} = {}) {
  const winListeners = {};
  const ls = new Map();
  const ss = new Map();
  let lsGetCount = 0;
  let lsSetCount = 0;
  let ssSetCount = 0;

  function matchSimpleToken(el, token) {
    if (!el || el.nodeType !== 1) return false;
    if (token === '*') return true;
    let rest = token.trim();
    const tagM = rest.match(/^([a-z0-9]+)/i);
    if (tagM) {
      if (el.tagName.toLowerCase() !== tagM[1].toLowerCase()) return false;
      rest = rest.slice(tagM[0].length);
    }
    while (rest.length) {
      if (rest.startsWith(':scope')) { rest = rest.slice(6); continue; }
      const idM = rest.match(/^#([a-zA-Z0-9_-]+)/);
      if (idM) {
        if (el.id !== idM[1]) return false;
        rest = rest.slice(idM[0].length);
        continue;
      }
      if (rest.startsWith(':not(')) {
        let depth = 0;
        let end = -1;
        for (let i = 4; i < rest.length; i++) {
          if (rest[i] === '(') depth++;
          else if (rest[i] === ')') { depth--; if (depth === 0) { end = i; break; } }
        }
        if (end < 0) return false;
        if (matchSel(el, rest.slice(5, end))) return false;
        rest = rest.slice(end + 1);
        continue;
      }
      const clsM = rest.match(/^\.([a-zA-Z0-9_-]+)/);
      if (clsM) {
        if (!el.classList.contains(clsM[1])) return false;
        rest = rest.slice(clsM[0].length);
        continue;
      }
      const attrM = rest.match(/^\[([a-zA-Z0-9_-]+)(?:(\*|\$|\^)?=(?:"([^"]*)"|'([^']*)'|([^\]"'\s]+)))?\]/);
      if (attrM) {
        const val = el.getAttribute(attrM[1]);
        const want = attrM[3] ?? attrM[4] ?? attrM[5];
        if (want === undefined) { if (val == null) return false; }
        else if (attrM[2] === '*') { if (!String(val || '').includes(want)) return false; }
        else if (attrM[2] === '$') { if (!String(val || '').endsWith(want)) return false; }
        else if (attrM[2] === '^') { if (val == null || !String(val).startsWith(want)) return false; }
        else { if (val !== want) return false; }
        rest = rest.slice(attrM[0].length);
        continue;
      }
      return false;
    }
    return true;
  }

  function splitTopLevel(s, isSep) {
    const out = [];
    let depth = 0;
    let quote = '';
    let cur = '';
    for (const ch of s) {
      if (quote) { cur += ch; if (ch === quote) quote = ''; continue; }
      if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
      if (ch === '[' || ch === '(') depth++;
      else if (ch === ']' || ch === ')') depth--;
      if (depth === 0 && isSep(ch)) {
        if (cur.trim()) out.push(cur.trim());
        if (ch === '>') out.push('>');
        cur = '';
        continue;
      }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function matchComplexSelector(el, selPart) {
    const tokens = splitTopLevel(selPart, ch => ch === ' ' || ch === '\n' || ch === '\t' || ch === '>');
    if (!tokens.length) return false;
    let cur = el;
    let i = tokens.length - 1;
    if (!matchSimpleToken(cur, tokens[i])) return false;
    i--;
    while (i >= 0) {
      if (tokens[i] === '>') {
        i--;
        cur = cur.parentElement;
        if (!cur || !matchSimpleToken(cur, tokens[i])) return false;
        i--;
      } else {
        let p = cur.parentElement;
        while (p && !matchSimpleToken(p, tokens[i])) p = p.parentElement;
        if (!p) return false;
        cur = p;
        i--;
      }
    }
    return true;
  }

  function matchSel(el, rawSel) {
    return splitTopLevel(rawSel, ch => ch === ',').some(part => matchComplexSelector(el, part));
  }

  function makeEl(tag, opts = {}, ...kids) {
    const attrs = { ...(opts.attrs || {}) };
    const classes = new Set(opts.classes || (opts.className ? opts.className.split(/\s+/).filter(Boolean) : []));
    const listeners = {};
    const styleObj = {
      ...(opts.style || {}),
      setProperty: (k, v) => { styleObj[k] = String(v); },
      getPropertyValue: k => styleObj[k] || ''
    };
    const datasetProxy = new Proxy(opts.dataset || {}, {
      set(target, prop, value) {
        target[prop] = String(value);
        attrs['data-' + String(prop).replace(/[A-Z]/g, m => '-' + m.toLowerCase())] = String(value);
        return true;
      },
      deleteProperty(target, prop) {
        delete target[prop];
        delete attrs['data-' + String(prop).replace(/[A-Z]/g, m => '-' + m.toLowerCase())];
        return true;
      }
    });
    const el = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      id: attrs.id || opts.id || '',
      hidden: Boolean(opts.hidden),
      disabled: Boolean(opts.disabled),
      tabIndex: 0,
      value: opts.value || '',
      style: styleObj,
      dataset: datasetProxy,
      attrs,
      replaceChildrenCount: 0,
      get className() { return [...classes].join(' '); },
      set className(v) {
        classes.clear();
        for (const c of String(v || '').split(/\s+/).filter(Boolean)) classes.add(c);
      },
      classList: {
        contains: c => classes.has(c),
        add: (...cs) => { for (const c of cs) classes.add(c); },
        remove: (...cs) => { for (const c of cs) classes.delete(c); }
      },
      parentElement: null,
      children: [],
      childNodes: [],
      clientWidth: opts.clientWidth ?? 1200,
      scrollTop: 0,
      scrollHeight: opts.scrollHeight ?? 200,
      get firstChild() { return el.childNodes[0] || null; },
      get firstElementChild() { return el.children[0] || null; },
      get nextSibling() {
        if (!el.parentElement) return null;
        const i = el.parentElement.childNodes.indexOf(el);
        return i >= 0 ? (el.parentElement.childNodes[i + 1] || null) : null;
      },
      get nextElementSibling() {
        if (!el.parentElement) return null;
        const i = el.parentElement.children.indexOf(el);
        return i >= 0 ? (el.parentElement.children[i + 1] || null) : null;
      },
      get isConnected() {
        let p = el;
        while (p) { if (p === bodyEl || p === htmlEl) return true; p = p.parentElement; }
        return false;
      },
      get textContent() {
        if (opts.text !== undefined) return opts.text;
        return el.childNodes.map(c => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join('');
      },
      set textContent(v) {
        opts.text = String(v);
        el.children = [];
        el.childNodes = v ? [{ nodeType: 3, nodeValue: String(v) }] : [];
      },
      get innerText() { return el.textContent; },
      getBoundingClientRect: () => ({ width: opts.rectWidth ?? 288, height: opts.rectHeight ?? 600 }),
      getAttribute: k => {
        if (k === 'class') return el.className;
        if (Object.hasOwn(attrs, k)) return attrs[k];
        if (k.startsWith('data-')) {
          const dk = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          if (Object.hasOwn(el.dataset, dk)) return String(el.dataset[dk]);
        }
        return null;
      },
      setAttribute: (k, v) => {
        attrs[k] = String(v);
        if (k === 'id') el.id = String(v);
        if (k.startsWith('data-')) {
          const dk = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          el.dataset[dk] = String(v);
        }
      },
      removeAttribute: k => {
        delete attrs[k];
        if (k.startsWith('data-')) {
          const dk = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          delete el.dataset[dk];
        }
      },
      hasAttribute: k => Object.hasOwn(attrs, k) || (k === 'hidden' && el.hidden),
      matches: sel => matchSel(el, sel),
      contains: target => {
        let cur = target;
        while (cur) { if (cur === el) return true; cur = cur.parentElement; }
        return false;
      },
      closest: sel => {
        let cur = el;
        while (cur) { if (cur.matches?.(sel)) return cur; cur = cur.parentElement; }
        return null;
      },
      querySelectorAll: sel => {
        const out = [];
        const walk = p => {
          for (const c of p.children) {
            if (c.matches(sel)) out.push(c);
            walk(c);
          }
        };
        walk(el);
        return out;
      },
      querySelector: sel => el.querySelectorAll(sel)[0] || null,
      append: (...nodes) => {
        for (const n of nodes) {
          if (typeof n === 'string') el.childNodes.push({ nodeType: 3, nodeValue: n });
          else if (n) {
            if (n.nodeType === 11) { el.append(...n.children); continue; }
            if (n.parentElement) n.remove();
            n.parentElement = el;
            el.children.push(n);
            el.childNodes.push(n);
          }
        }
      },
      prepend: (...nodes) => {
        const first = el.firstChild;
        for (const n of nodes) el.insertBefore(typeof n === 'string' ? { nodeType: 3, nodeValue: n } : n, first);
      },
      insertBefore: (n, ref) => {
        if (!n) return;
        if (n.nodeType === 11) { for (const fc of [...n.children]) el.insertBefore(fc, ref); return n; }
        if (n.nodeType === 3) {
          const idx = ref ? el.childNodes.indexOf(ref) : -1;
          if (idx >= 0) el.childNodes.splice(idx, 0, n);
          else el.childNodes.push(n);
          return n;
        }
        if (n.parentElement) n.remove();
        n.parentElement = el;
        const idx = ref ? el.children.indexOf(ref) : -1;
        if (idx >= 0) {
          el.children.splice(idx, 0, n);
          const cIdx = el.childNodes.indexOf(ref);
          el.childNodes.splice(cIdx >= 0 ? cIdx : el.childNodes.length, 0, n);
        } else {
          el.children.push(n);
          el.childNodes.push(n);
        }
        return n;
      },
      replaceChildren: (...nodes) => {
        el.replaceChildrenCount++;
        for (const c of el.children) c.parentElement = null;
        el.children = [];
        el.childNodes = [];
        el.append(...nodes);
      },
      remove: () => {
        if (!el.parentElement) return;
        el.parentElement.children = el.parentElement.children.filter(c => c !== el);
        el.parentElement.childNodes = el.parentElement.childNodes.filter(c => c !== el);
        el.parentElement = null;
      },
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      removeEventListener: (ev, fn) => {
        if (listeners[ev]) listeners[ev] = listeners[ev].filter(f => f !== fn);
      },
      dispatchEvent: ev => {
        const eventObj = typeof ev === 'string' ? { type: ev, target: el, isTrusted: true } : ev;
        for (const fn of [...(listeners[eventObj.type] || [])]) fn(eventObj);
        return true;
      },
      click: () => el.dispatchEvent({ type: 'click', target: el, isTrusted: true, stopPropagation() {}, preventDefault() {} }),
      setPointerCapture: () => {},
      releasePointerCapture: () => {},
      scrollTo: () => {}
    };
    if (typeof opts.text === 'string' && !kids.length) {
      el.childNodes.push({ nodeType: 3, nodeValue: opts.text });
    }
    for (const k of kids) el.append(k);
    return el;
  }

  const htmlEl = makeEl('html');
  const bodyEl = makeEl('body');
  htmlEl.append(bodyEl);

  const localStorageObj = {
    get length() { return ls.size; },
    key: i => Array.from(ls.keys())[i] ?? null,
    getItem: k => { lsGetCount++; return ls.has(k) ? ls.get(k) : null; },
    setItem: (k, v) => { lsSetCount++; ls.set(k, String(v)); },
    removeItem: k => { ls.delete(k); }
  };
  const sessionStorageObj = {
    get length() { return ss.size; },
    key: i => Array.from(ss.keys())[i] ?? null,
    getItem: k => (ss.has(k) ? ss.get(k) : null),
    setItem: (k, v) => { ssSetCount++; ss.set(k, String(v)); },
    removeItem: k => { ss.delete(k); }
  };

  const locationObj = { pathname, search, origin, hostname, href: origin + pathname + search };
  const win = {
    location: locationObj,
    localStorage: localStorageObj,
    innerWidth: 1440,
    innerHeight: 900,
    getComputedStyle: el => el?.style || {},
    addEventListener: (ev, fn) => { (winListeners[ev] ||= []).push(fn); },
    removeEventListener: (ev, fn) => {
      if (winListeners[ev]) winListeners[ev] = winListeners[ev].filter(f => f !== fn);
    },
    dispatchEvent: ev => {
      for (const fn of [...(winListeners[ev.type] || [])]) fn(ev);
    }
  };
  const doc = {
    hidden: false,
    documentElement: htmlEl,
    body: bodyEl,
    activeElement: null,
    defaultView: win,
    querySelector: sel => (htmlEl.matches(sel) ? htmlEl : htmlEl.querySelector(sel)),
    querySelectorAll: sel => (htmlEl.matches(sel) ? [htmlEl, ...htmlEl.querySelectorAll(sel)] : htmlEl.querySelectorAll(sel)),
    getElementById: id => htmlEl.querySelector('#' + id),
    createElement: tag => makeEl(tag),
    createElementNS: (_ns, tag) => makeEl(tag),
    createDocumentFragment: () => ({ nodeType: 11, children: [], append(...n) { this.children.push(...n); } }),
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  win.document = doc;

  let rafSeq = 1;
  const rafQueue = [];
  const ctx = {
    window: win,
    top: win,
    getComputedStyle: win.getComputedStyle,
    location: locationObj,
    document: doc,
    localStorage: localStorageObj,
    sessionStorage: sessionStorageObj,
    navigator: { language: 'zh-CN' },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout,
    clearTimeout,
    URL,
    URLSearchParams,
    CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init?.detail; } },
    fetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    globalThis: null
  };
  if (withRaf) {
    ctx.requestAnimationFrame = fn => {
      const id = rafSeq++;
      rafQueue.push({ id, fn });
      return id;
    };
    ctx.cancelAnimationFrame = id => {
      const idx = rafQueue.findIndex(x => x.id === id);
      if (idx >= 0) rafQueue.splice(idx, 1);
    };
    win.requestAnimationFrame = ctx.requestAnimationFrame;
    win.cancelAnimationFrame = ctx.cancelAnimationFrame;
  }
  ctx.globalThis = ctx;

  const store = {
    basedbot_sidebarColsVer: 1,
    basedbot_sidebarCols: [
      {
        id: 'c1',
        tabs: ['fav', 'trending', 'track'],
        active: 'fav',
        collapsed: false,
        width: 288,
        xSub: 'all',
        cfg: false,
        chainFilter: 'auto',
        trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' },
        tokSort: { period: '24h', dir: 'none' }
      }
    ]
  };
  const listeners = [];
  ctx.chrome = {
    storage: {
      local: {
        async get(keys) {
          const out = {};
          for (const k of keys) if (k in store) out[k] = structuredClone(store[k]);
          return out;
        },
        async set(obj) {
          const ch = {};
          for (const [k, v] of Object.entries(obj)) {
            ch[k] = { oldValue: store[k], newValue: structuredClone(v) };
            store[k] = structuredClone(v);
          }
          for (const l of listeners) l(ch, 'local');
        }
      },
      onChanged: {
        addListener: fn => listeners.push(fn),
        removeListener: fn => {
          const i = listeners.indexOf(fn);
          if (i >= 0) listeners.splice(i, 1);
        }
      }
    }
  };

  return {
    ctx,
    doc,
    bodyEl,
    win,
    ls,
    ss,
    makeEl,
    rafQueue,
    flushRaf() {
      const pending = rafQueue.splice(0, rafQueue.length);
      for (const item of pending) item.fn(Date.now());
      return pending.length;
    },
    counts() {
      return { lsGetCount, lsSetCount, ssSetCount };
    },
    resetCounts() {
      lsGetCount = 0;
      lsSetCount = 0;
      ssSetCount = 0;
    }
  };
}

async function runTests() {
  const tick = (ms = 20) => new Promise(r => setTimeout(r, ms));

  // Test (a), (b), (c), (d), (e), and (f) rAF coalescing
  const env = createBasedbotTestEnv({ withRaf: true });
  const rowHost = env.makeEl(
    'div',
    { className: 'flex flex-col md:flex-row md:flex-1', clientWidth: 1600 },
    env.makeEl('div', { className: 'flex-1 min-w-0' })
  );
  env.bodyEl.append(env.makeEl('div', { attrs: { id: '__next' } }, rowHost));

  env.ls.set('trackerBoot:w:1', JSON.stringify([{ address: '0xWallet1', label: 'Alpha1' }]));
  env.ls.set('trackerBoot:w:2', JSON.stringify([{ address: '0xWallet2', label: 'Alpha2' }]));
  env.ls.set('axiom_watchlist', JSON.stringify([
    { address: '0xShownA', chain: 99901, symbol: 'SHOWNA', addedAt: 1 },
    { address: '0xShownB', chain: 99901, symbol: 'SHOWNB', addedAt: 2 }
  ]));
  env.ls.set('tsnap:v1:99901:0xShownA', JSON.stringify({ t: 1, d: { symbol: 'SHOWNA', market_cap_usd: 500000 } }));
  env.ls.set('tsnap:v1:99901:0xShownB', JSON.stringify({ t: 1, d: { symbol: 'SHOWNB', market_cap_usd: 250000 } }));

  vm.runInNewContext(readText('basedbot-prefs.js'), env.ctx);
  vm.runInNewContext(readText('basedbot-sidebar.js'), env.ctx);
  env.doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
  await env.ctx.xxBasedbotPrefs.watch((m, l, p, opts) => env.ctx.xxBasedbotSidebarSync(p.sidebar === 'xxyy', l, opts));
  await tick(30);

  const bh = env.ctx.xxBasedbotSidebarHelpers;
  const aside = rowHost.querySelector('aside[data-xxbb-sb]');
  const listEl = aside.querySelector('[data-xxbb-sb-part="list"]');
  assert.ok(aside && listEl, 'BasedBot sidebar must mount');

  // (a) A 300-entry batch updates all 300 distinct tokens
  {
    const batch300 = [];
    for (let i = 0; i < 300; i++) {
      batch300.push({
        type: 'POOL_UPDATE',
        data: {
          address: `0xBatchTok${i}`,
          chain: 99901,
          market_cap_usd: 100000 + i * 1000
        }
      });
    }
    const ok = bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'worker_batch',
      body: { t: 'messages', batch: batch300 }
    }, env.ctx.window, 'https://basedbot.app');
    assert.equal(ok, true, '(a) 300-entry batch should be handled');
    for (let i = 0; i < 300; i++) {
      const key = `elysium:0xbatchtok${i}`;
      const meta = bh.basedbotTokenMeta.get(key);
      assert.ok(meta && meta.mc, `(a) token #${i} (${key}) must exist in basedbotTokenMeta`);
    }
    env.flushRaf();
  }

  // (b) Duplicate token in one batch -> newest value wins
  {
    const dupBatch = [
      { type: 'POOL_UPDATE', data: { address: '0xShownA', chain: 99901, market_cap_usd: 100000 } },
      ...Array.from({ length: 120 }, (_, i) => ({
        type: 'POOL_UPDATE',
        data: { address: `0xFiller${i}`, chain: 99901, market_cap_usd: 50000 + i * 100 }
      })),
      { type: 'POOL_UPDATE', data: { address: '0xShownA', chain: 99901, market_cap_usd: 200000 } },
      { type: 'POOL_UPDATE', data: { address: '0xShownA', chain: 99901, market_cap_usd: 950000 } }
    ];
    assert.equal(bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'worker_batch',
      body: { t: 'messages', batch: dupBatch }
    }, env.ctx.window, 'https://basedbot.app'), true);
    assert.equal(bh.basedbotTokenMeta.get('elysium:0xshowna')?.mc, '$950K', '(b) newest duplicate in batch must win in tokenMeta');
    env.flushRaf();
    const rowA = aside.querySelectorAll('a[data-xxbb-sb-kind="token"]').find(r => r.dataset.xxbbSbHref?.includes('0xshowna'));
    assert.ok(rowA?.querySelector('[data-xxbb-sb-part="sub"]')?.textContent.includes('$950K'), '(b) newest duplicate must render in column');
  }

  // (c) readBasedbotTrackedWallets does not re-read localStorage within 1500ms
  {
    // Wait out any initial cache from boot or force storage invalidation first
    env.win.dispatchEvent({ type: 'storage', key: 'trackerBoot:w:1' });
    env.resetCounts();
    const first = bh.readBasedbotTrackedWallets();
    assert.equal(first.addresses.length, 2, '(c) reads both tracked wallets');
    const afterFirstRead = env.counts().lsGetCount;
    assert.equal(afterFirstRead, 2, '(c) first read inspects only the 2 trackerBoot:w:* keys');

    for (let i = 0; i < 10; i++) {
      const again = bh.readBasedbotTrackedWallets();
      assert.equal(again.addresses.length, 2);
      bh.handleBasedbotTapMessage({
        __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'worker_batch',
        body: { t: 'messages', batch: [{ type: 'POOL_UPDATE', data: { address: '0xOtherPing', chain: 99901, market_cap_usd: 111000 + i } }] }
      }, env.ctx.window, 'https://basedbot.app');
    }
    assert.equal(env.counts().lsGetCount, afterFirstRead, '(c) zero extra localStorage.getItem calls within 1500ms');

    // Unrelated storage key event must not invalidate
    env.win.dispatchEvent({ type: 'storage', key: 'unrelated_key' });
    bh.readBasedbotTrackedWallets();
    assert.equal(env.counts().lsGetCount, afterFirstRead, '(c) unrelated storage key must not invalidate cache');

    // trackerBoot:w:* storage event MUST invalidate
    env.win.dispatchEvent({ type: 'storage', key: 'trackerBoot:w:1' });
    bh.readBasedbotTrackedWallets();
    assert.equal(env.counts().lsGetCount, afterFirstRead + 2, '(c) trackerBoot:w:* storage event invalidates cache');

    // localStorage.length change MUST invalidate
    env.ls.set('trackerBoot:w:3', JSON.stringify([{ address: '0xWallet3', label: 'Alpha3' }]));
    const third = bh.readBasedbotTrackedWallets();
    assert.equal(third.addresses.length, 3, '(c) localStorage.length change invalidates cache');
    env.flushRaf();
  }

  // (d) Tick for a token not shown in any column does not re-save/re-render columns;
  //     and tick for one shown token preserves other rows & DOM nodes (no rebuild/flicker)
  {
    env.flushRaf();
    await tick(300); // let any debounced persist settle
    const rowsBefore = aside.querySelectorAll('a[data-xxbb-sb-kind="token"]');
    assert.equal(rowsBefore.length, 2);
    const rowABefore = rowsBefore[0];
    const rowBBefore = rowsBefore[1];
    const cacheBefore = bh.getCache('elysium', 'fav');
    const allCacheBefore = bh.getCache('all', 'fav');
    const replaceBefore = listEl.replaceChildrenCount;
    env.resetCounts();

    assert.equal(bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'worker_batch',
      body: { t: 'messages', batch: [{ type: 'POOL_UPDATE', data: { address: '0xNotInAnyColumn', chain: 99901, market_cap_usd: 777000 } }] }
    }, env.ctx.window, 'https://basedbot.app'), true);
    env.flushRaf();
    assert.equal(listEl.replaceChildrenCount, replaceBefore, '(d) unshown token tick must NOT re-render column');
    assert.equal(env.counts().ssSetCount, 0, '(d) unshown token tick must NOT re-save sessionStorage cache');
    assert.equal(env.counts().lsSetCount, 0, '(d) unshown token tick must NOT re-save localStorage warm cache');
    assert.equal(bh.getCache('all', 'fav'), allCacheBefore, '(d) unshown token tick must keep cached array intact');
    const cacheAfterUnshown = bh.getCache('elysium', 'fav');
    assert.equal(cacheAfterUnshown[0], cacheBefore[0], '(d) unshown token tick must keep row 0 object identical');
    assert.equal(cacheAfterUnshown[1], cacheBefore[1], '(d) unshown token tick must keep row 1 object identical');

    // Now tick ONLY 0xShownA and also verify rAF coalescing across multiple messages in one frame
    const replaceMid = listEl.replaceChildrenCount;
    assert.equal(bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'worker_batch',
      body: { t: 'messages', batch: [{ type: 'POOL_UPDATE', data: { address: '0xShownA', chain: 99901, market_cap_usd: 810000 } }] }
    }, env.ctx.window, 'https://basedbot.app'), true);
    assert.equal(bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'worker_batch',
      body: { t: 'messages', batch: [{ type: 'POOL_UPDATE', data: { address: '0xShownA', chain: 99901, market_cap_usd: 888000 } }] }
    }, env.ctx.window, 'https://basedbot.app'), true);
    assert.equal(env.rafQueue.length, 1, '(d/f) multiple stream messages in same frame queue exactly 1 rAF');
    assert.equal(listEl.replaceChildrenCount, replaceMid, '(d/f) DOM not refreshed until rAF fires');
    assert.equal(rowABefore.querySelector('[data-xxbb-sb-part="sub"]')?.textContent.includes('$888K'), false, '(d/f) touched row does not show $888K before rAF fires');
    env.flushRaf();
    assert.equal(listEl.replaceChildrenCount, replaceMid, '(d/f) rAF flush reconciles in-place without full-list rebuild');

    const rowsAfter = aside.querySelectorAll('a[data-xxbb-sb-kind="token"]');
    assert.equal(rowsAfter[0], rowABefore, '(d) touched row DOM node reused in-place');
    assert.equal(rowsAfter[1], rowBBefore, '(d) untouched row DOM node preserved without rebuild');
    assert.ok(rowsAfter[0].querySelector('[data-xxbb-sb-part="sub"]')?.textContent.includes('$888K'), '(d) touched row updated to $888K');
    assert.ok(rowsAfter[1].querySelector('[data-xxbb-sb-part="sub"]')?.textContent.includes('$250K'), '(d) untouched row remains $250K');
    const cacheAfter = bh.getCache('elysium', 'fav');
    assert.equal(cacheAfter[1].mc, '$250K');
  }

  // (e) POOL_UPDATE for a pool seeded only via TOKEN_METADATA_UPDATE.pools updates the token's MC
  {
    assert.equal(bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'worker_batch',
      body: {
        t: 'messages',
        batch: [
          {
            type: 'TOKEN_METADATA_UPDATE',
            data: {
              chain: 99901,
              address: '0xShownB',
              symbol: 'SHOWNB',
              pools: [{ pool_address: '0xPoolFromMetaOnly' }, '0xPoolFromMetaStr']
            }
          },
          {
            type: 'POOL_UPDATE',
            data: {
              address: '0xPoolFromMetaOnly',
              chain: 99901,
              market_cap_usd: 640000,
              price_change_24h: 18.5
            }
          }
        ]
      }
    }, env.ctx.window, 'https://basedbot.app'), true);
    env.flushRaf();

    assert.equal(bh.basedbotTokenMeta.get('elysium:0xshownb')?.mc, '$640K', '(e) TOKEN_METADATA_UPDATE.pools -> POOL_UPDATE updates token MC');
    assert.equal(bh.basedbotTokenMeta.get('elysium:0xshownb')?.pct24h, '+18.5%', '(e) POOL_UPDATE pct24h applied to token');
    assert.equal(bh.basedbotTokenMeta.has('elysium:0xpoolfrommetaonly'), false, '(e) pool address must NEVER be stored as token meta');
    assert.equal(bh.basedbotTokenMeta.has('*:0xpoolfrommetaonly'), false, '(e) pool address must NEVER be stored under wildcard token meta');
    const rowB = aside.querySelectorAll('a[data-xxbb-sb-kind="token"]')[1];
    assert.ok(rowB.querySelector('[data-xxbb-sb-part="sub"]')?.textContent.includes('$640K'), '(e) UI row updates via pool->token mapping');

    // Also verify live SWAP_BATCH_INSERT (#186 shape) seeds pool_address -> token_address & computes MC from price * token_total_supply
    assert.equal(bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'worker_batch',
      body: {
        t: 'messages',
        batch: [
          {
            type: 'SWAP_BATCH_INSERT',
            data: [
              {
                timestamp: 1796397500,
                pool_address: '0xLivePoolSwapBatch',
                from_address: '0xWallet1',
                token_address: '0xShownA',
                transaction_hash: '0xTxSwapBatch1',
                volume_native: 0.047,
                is_buy: true,
                price: 0.0025,
                price_native: 0.00000817,
                chain: 99901,
                token_name: 'ShownA',
                token_symbol: 'SHOWNA',
                token_total_supply: 1000000000
              }
            ],
            timestamp: 1796397500
          },
          {
            type: 'POOL_UPDATE',
            data: {
              address: '0xLivePoolSwapBatch',
              chain: 99901,
              price: 0.0031
            }
          }
        ]
      }
    }, env.ctx.window, 'https://basedbot.app'), true);
    env.flushRaf();
    assert.equal(bh.basedbotTokenMeta.get('elysium:0xshowna')?.mc, '$3.1M', '(e) SWAP_BATCH_INSERT seeds pool->token + supply and POOL_UPDATE updates MC');
    assert.equal(bh.basedbotTokenMeta.has('elysium:0xlivepoolswapbatch'), false, '(e) SWAP_BATCH_INSERT pool must NEVER be stored as token');
  }

  // Tear down timers
  env.ctx.xxBasedbotSidebarSync(false);
  console.log('PASS: rt_basedbot.mjs (300-entry batch, duplicate newest-wins, 1500ms tracked wallet memo, untouched-column skip + row reuse + rAF coalescing, pools & SWAP_BATCH_INSERT mapping)');
}

runTests().catch(err => {
  console.error('FAIL: rt_basedbot.mjs\n', err?.stack || err);
  process.exit(1);
});
