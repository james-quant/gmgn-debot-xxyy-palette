import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function makeChromeStore(initial = {}) {
  const data = { ...initial };
  const listeners = [];
  return {
    storage: {
      local: {
        get: (keys, cb) => {
          const out = {};
          const list = Array.isArray(keys) ? keys : (keys && typeof keys === 'object' ? Object.keys(keys) : (typeof keys === 'string' ? [keys] : Object.keys(data)));
          for (const k of list) {
            if (Object.hasOwn(data, k)) out[k] = data[k];
            else if (keys && typeof keys === 'object' && !Array.isArray(keys) && Object.hasOwn(keys, k)) out[k] = keys[k];
          }
          if (typeof cb === 'function') cb(out);
          return Promise.resolve(out);
        },
        set: (items, cb) => {
          const changes = {};
          for (const [k, v] of Object.entries(items || {})) {
            changes[k] = { oldValue: data[k], newValue: v };
            data[k] = v;
          }
          for (const fn of listeners) fn(changes, 'local');
          if (typeof cb === 'function') cb();
          return Promise.resolve();
        }
      },
      onChanged: {
        addListener: fn => listeners.push(fn)
      }
    }
  };
}

function createTestDomEnv({ pathname = '/token/So111-solana', search = '', origin = 'https://ave.ai', hostname = 'ave.ai', withRaf = false } = {}) {
  const winListeners = {};
  const ss = new Map();
  const ls = new Map();
  const lsGetCounts = new Map();
  const lsSetCounts = new Map();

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
        const attrName = 'data-' + String(prop).replace(/[A-Z]/g, m => '-' + m.toLowerCase());
        attrs[attrName] = String(value);
        return true;
      },
      deleteProperty(target, prop) {
        delete target[prop];
        const attrName = 'data-' + String(prop).replace(/[A-Z]/g, m => '-' + m.toLowerCase());
        delete attrs[attrName];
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
      replaceChildrenCalls: 0,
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
      insertBefore: (n, ref) => {
        if (!n) return;
        if (n.nodeType === 11) { for (const fc of [...n.children]) el.insertBefore(fc, ref); return n; }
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
        el.replaceChildrenCalls++;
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
    getItem: k => {
      lsGetCounts.set(k, (lsGetCounts.get(k) || 0) + 1);
      return ls.has(k) ? ls.get(k) : null;
    },
    setItem: (k, v) => {
      lsSetCounts.set(k, (lsSetCounts.get(k) || 0) + 1);
      ls.set(k, String(v));
    },
    removeItem: k => { ls.delete(k); }
  };

  const rafQueue = [];
  let nextRafId = 1;
  const mockRaf = fn => {
    const id = nextRafId++;
    rafQueue.push({ id, fn });
    return id;
  };
  const mockCancelRaf = id => {
    const idx = rafQueue.findIndex(x => x.id === id);
    if (idx >= 0) rafQueue.splice(idx, 1);
  };
  const flushRaf = () => {
    const batch = rafQueue.splice(0, rafQueue.length);
    for (const item of batch) item.fn(Date.now());
    return batch.length;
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
  const ctx = {
    window: win,
    top: win,
    navigator: { language: 'zh-CN' },
    getComputedStyle: win.getComputedStyle,
    location: locationObj,
    document: doc,
    localStorage: localStorageObj,
    sessionStorage: {
      getItem: k => (ss.has(k) ? ss.get(k) : null),
      setItem: (k, v) => { ss.set(k, String(v)); },
      removeItem: k => { ss.delete(k); }
    },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout,
    clearTimeout,
    URL,
    URLSearchParams,
    CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init?.detail; } },
    globalThis: null
  };
  if (withRaf) {
    ctx.requestAnimationFrame = mockRaf;
    ctx.cancelAnimationFrame = mockCancelRaf;
    win.requestAnimationFrame = mockRaf;
    win.cancelAnimationFrame = mockCancelRaf;
  }
  ctx.globalThis = ctx;
  return { ctx, doc, bodyEl, htmlEl, win, ls, ss, lsGetCounts, lsSetCounts, rafQueue, flushRaf, makeEl };
}

const tick = (ms = 20) => new Promise(r => setTimeout(r, ms));

// =========================================================================
// 1. AVE.AI LIVE STREAM TESTS (ave-sidebar.js)
// =========================================================================
async function testAve() {
  const env = createTestDomEnv({
    pathname: '/token/SoAve0-solana',
    origin: 'https://ave.ai',
    hostname: 'ave.ai',
    withRaf: true
  });
  const { ctx, doc, bodyEl, lsGetCounts, lsSetCounts, rafQueue, flushRaf, makeEl } = env;
  ctx.chrome = makeChromeStore({
    ave_sidebarColsVer: 1,
    ave_sidebarCols: [
      { id: 'c1', tabs: ['recent', 'monitor', 'track', 'trending'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } },
      { id: 'c2', tabs: ['trending', 'recent'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
    ]
  });
  ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });

  const avHost = makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, makeEl('div', { className: 'flex-1 min-w-0' }));
  bodyEl.append(makeEl('main', { clientWidth: 1400 }, avHost));

  vm.runInNewContext(readText('ave-prefs.js'), ctx);
  vm.runInNewContext(readText('ave-sidebar.js'), ctx);
  doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
  await ctx.xxAvePrefs.watch((m, l, p, opts) => ctx.xxAveSidebarSync(p.sidebar === 'xxyy', l, opts));
  await tick(25);

  const ah = ctx.xxAveSidebarHelpers;

  // (a) Seed 300 tokens across recent (60 cap) + fav (240 cap) with implied supply = 1e8 each, plus unrelated trending
  const recentSeed = [];
  for (let i = 0; i < 60; i++) {
    recentSeed.push(ah.normalizeAveTokenRecord({
      token: `SoAve${i}`,
      chain: 'solana',
      symbol: `AV${i}`,
      market_cap: 100000,
      uprice: 0.001,
      price_change: 1
    }, 'solana'));
  }
  const favSeed300 = [];
  for (let i = 60; i < 300; i++) {
    favSeed300.push(ah.normalizeAveTokenRecord({
      token: `SoAve${i}`,
      chain: 'solana',
      symbol: `AV${i}`,
      market_cap: 100000,
      uprice: 0.001,
      price_change: 1
    }, 'solana'));
  }
  const trendingSeed = [
    ah.normalizeAveTokenRecord({ token: 'SoTrendOnly0', chain: 'solana', symbol: 'TR0', market_cap: 250000, uprice: 0.0025, price_change: 12 }, 'solana'),
    ah.normalizeAveTokenRecord({ token: 'SoTrendOnly1', chain: 'solana', symbol: 'TR1', market_cap: 350000, uprice: 0.0035, price_change: -5 }, 'solana')
  ];
  ah.saveCache('all', 'recent', recentSeed);
  ah.saveCache('all', 'fav', favSeed300);
  ah.saveCache('solana', 'trending', trendingSeed);
  ah.pollAll();
  flushRaf();

  const colViews = avHost.querySelectorAll('aside[data-xxav-sb]');
  assert.equal(colViews.length, 2, 'Ave test must mount 2 open columns');
  const recentListEl = colViews[0].querySelector('[data-xxav-sb-part="list"]');
  const trendingListEl = colViews[1].querySelector('[data-xxav-sb-part="list"]');
  const row0Before = recentListEl.querySelector('a[data-xxav-sb-kind="token"]');
  const trendingReplaceBefore = trendingListEl.replaceChildrenCalls;

  // (b) 300-item pricev2 batch updates ALL 300 tokens + duplicate token -> newest wins + is_main_pair:false ignored
  const prices300 = [];
  for (let i = 0; i < 300; i++) {
    prices300.push({
      token: `SoAve${i}`,
      chain: 'solana',
      pair: `Pair${i}`,
      is_main_pair: true,
      uprice: 0.002 + i * 0.00001,
      price_change: 10 + i * 0.1
    });
  }
  // Duplicate for SoAve0 at end (newest) must overwrite index 0
  prices300.push({
    token: 'SoAve0',
    chain: 'solana',
    pair: 'Pair0',
    is_main_pair: true,
    uprice: 0.009,
    price_change: 88
  });
  // Secondary non-main pair for SoAve1 must be ignored by is_main_pair=false guard
  prices300.push({
    token: 'SoAve1',
    chain: 'solana',
    pair: 'Pair1Low',
    is_main_pair: false,
    uprice: 0.00001,
    price_change: -99
  });

  ah.handleTapMessage({
    origin: 'https://ave.ai',
    source: ctx.window,
    data: {
      __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'pricev2',
      body: { event: 'pricev2', data: { prices: prices300 } }
    }
  });
  assert.equal(rafQueue.length, 1, 'Ave WS batch should schedule 1 rAF refresh');
  assert.equal(flushRaf(), 1);

  const recAfter300 = ah.getCache('all', 'recent');
  const favAfter300 = ah.getCache('all', 'fav');
  assert.equal(recAfter300.length, 60);
  assert.equal(favAfter300.length, 240);
  // Check token 0 (newest duplicate won: 0.009 * 1e8 = $900K, +88%)
  assert.equal(recAfter300[0].mc, '$900K', 'Duplicate token in Ave pricev2 must keep newest value ($900K)');
  assert.equal(recAfter300[0].pct24h, '+88%', 'Duplicate token in Ave pricev2 must keep newest pct24h (+88%)');
  // Check token 1 kept main pair (0.00201 * 1e8 = $201K), NOT -99% non-main pair
  assert.equal(recAfter300[1].mc, '$201K', 'Ave is_main_pair=false must not overwrite main pair');
  // Check all 300 updated (including idx 60..299 in fav: idx 299 -> (0.002 + 2.99e-3) * 1e8 = $499K)
  assert.equal(favAfter300[0].mc, '$260K', '61st token (idx 60) in Ave pricev2 must be updated');
  assert.equal(favAfter300[239].mc, '$499K', '300th token (idx 299) in Ave pricev2 must be updated');
  assert.equal(favAfter300[239].pct24h, '+39.9%', '300th token pct24h must be updated');
  const all300Ave = [...recAfter300, ...favAfter300];
  assert.equal(all300Ave.filter(x => x.pct24h !== '+1%').length, 300, 'All 300 tokens must update from 300-item pricev2');

  // Row DOM node for token 0 preserved (patched in-place)
  const row0After = recentListEl.querySelector('a[data-xxav-sb-kind="token"]');
  assert.equal(row0After, row0Before, 'Ave row DOM node must be reused in-place across WS updates');
  assert.ok((row0After.querySelector('[data-xxav-sb-part="sub"]')?.textContent || '').includes('$900K'));

  // Trending column (not containing any touched tokens) must NOT have been refreshed
  assert.equal(trendingListEl.replaceChildrenCalls, trendingReplaceBefore, 'Unrelated trending column must not re-render when only recent tokens updated');

  // (c) Coalescing + selective row preservation + localStorage memoisation
  const untouchedItemRef = recAfter300[5];
  const recentReplaceBefore = recentListEl.replaceChildrenCalls;
  const trendingBeforeUnshown = trendingListEl.replaceChildrenCalls;
  const recentLsGetBefore = lsGetCounts.get('xxyy_ave_recent_v1') || 0;
  const recentLsSetBefore = lsSetCounts.get('xxyy_ave_recent_v1') || 0;

  // Send 5 rapid ticks for SoAve0 + an unshown token inside ONE animation frame
  ctx.localStorage.setItem('xxyy_ave_recent_v1', JSON.stringify([{ chain: 'solana', address: 'SoAve0', symbol: 'AV0', href: '/token/SoAve0-solana' }]));
  for (let n = 1; n <= 5; n++) {
    ah.handleTapMessage({
      origin: 'https://ave.ai',
      source: ctx.window,
      data: {
        __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'pricev2',
        body: { event: 'pricev2', data: { prices: [{ token: 'SoAve0', chain: 'solana', is_main_pair: true, uprice: 0.01 + n * 0.001, price_change: 100 + n }] } }
      }
    });
    ah.handleTapMessage({
      origin: 'https://ave.ai',
      source: ctx.window,
      data: {
        __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'pricev2',
        body: { event: 'pricev2', data: { prices: [{ token: 'SoUnshown999', chain: 'solana', is_main_pair: true, uprice: 0.5, price_change: 25 }] } }
      }
    });
  }
  assert.equal(rafQueue.length, 1, '10 WS messages in same frame must coalesce into 1 rAF callback');
  assert.equal(recentListEl.replaceChildrenCalls, recentReplaceBefore, 'Column must not refresh before rAF flushes');
  flushRaf();
  assert.equal(recentListEl.replaceChildrenCalls, recentReplaceBefore + 1, 'Coalesced frame must flush recent column exactly once');
  assert.equal(trendingListEl.replaceChildrenCalls, trendingBeforeUnshown, 'Trending column still untouched');

  const recAfterCoalesce = ah.getCache('all', 'recent');
  assert.equal(recAfterCoalesce[0].mc, '$1.50M', 'Latest coalesced tick (0.015 * 1e8 = $1.50M) wins');
  assert.equal(recAfterCoalesce[5], untouchedItemRef, 'Untouched rows in cache must retain exact object identity (===)');
  const recentLsGetAfter = lsGetCounts.get('xxyy_ave_recent_v1') || 0;
  assert.ok(recentLsGetAfter - recentLsGetBefore <= 1, `readRecentStorage must be memoised within 1500ms (got ${recentLsGetAfter - recentLsGetBefore} reads for 10 messages)`);

  // Tick for unshown token only must do zero column renders and zero recent LS writes
  const recentReplaceBeforeUnshown = recentListEl.replaceChildrenCalls;
  const recentLsSetBeforeUnshown = lsSetCounts.get('xxyy_ave_recent_v1') || 0;
  ah.handleTapMessage({
    origin: 'https://ave.ai',
    source: ctx.window,
    data: {
      __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'pricev2',
      body: { event: 'pricev2', data: { prices: [{ token: 'SoNeverInColumn', chain: 'solana', is_main_pair: true, uprice: 0.99, price_change: 50 }] } }
    }
  });
  flushRaf();
  assert.equal(recentListEl.replaceChildrenCalls, recentReplaceBeforeUnshown, 'Tick for unshown token must not re-render recent column');
  assert.equal(lsSetCounts.get('xxyy_ave_recent_v1') || 0, recentLsSetBeforeUnshown, 'Tick for unshown token must not rewrite recent localStorage');

  // Verify storage event invalidates readRecentStorage memo
  ctx.window.dispatchEvent({ type: 'storage', key: 'xxyy_ave_recent_v1' });
  ah.readRecentStorage();
  assert.equal((lsGetCounts.get('xxyy_ave_recent_v1') || 0) > recentLsGetAfter, true, 'storage event must invalidate Ave recent storage memo');
  assert.ok(recentLsSetBefore >= 0);

  // (d) Real trimmed live payloads from scratch/live_payloads/ave.json
  // Seed WBNB (bsc) and SOL (solana) with implied supply so pricev2 updates their MC
  const wbnbSeed = ah.normalizeAveTokenRecord({
    token: '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c',
    chain: 'bsc',
    symbol: 'WBNB',
    market_cap: 500000000,
    uprice: 500
  }, 'bsc');
  const solSeed = ah.normalizeAveTokenRecord({
    token: 'So11111111111111111111111111111111111111112',
    chain: 'solana',
    symbol: 'SOL',
    market_cap: 640000000,
    uprice: 64
  }, 'solana');
  ah.saveCache('all', 'fav', [wbnbSeed, solSeed]);

  const realAvePricev2 = {
    event: 'pricev2',
    data: {
      prices: [
        {
          chain: 'bsc',
          pair: '0x172fcd41e0913e95784454622d1c3724f546f849',
          is_main_pair: true,
          target_token: '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c',
          base_token: '',
          uprice: 501.92973,
          last_price: 502.43165973,
          price_change: -3.31,
          price_change_v2: -3.16,
          tprice_change_1d: -3.34,
          tprice_change_24h: -3.23,
          change: -3.31,
          token: '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c',
          token0_address: '0x55d398326f99059ff775485246999027b3197955',
          token1_address: '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c',
          is_swap_main_pair: false,
          t_uprice: 501.78966
        },
        {
          chain: 'solana',
          pair: 'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE',
          is_main_pair: true,
          target_token: 'So11111111111111111111111111111111111111112',
          base_token: '',
          uprice: 64.55617,
          last_price: 64.62072617,
          price_change: -6.01,
          price_change_v2: -2.91,
          tprice_change_1d: -5.9,
          tprice_change_24h: -5.8,
          change: -6.01,
          token: 'So11111111111111111111111111111111111111112',
          is_swap_main_pair: false,
          t_uprice: 64.5
        }
      ]
    }
  };
  ah.handleTapMessage({
    origin: 'https://ave.ai',
    source: ctx.window,
    data: { __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'pricev2', body: realAvePricev2 }
  });
  flushRaf();
  const favAfterReal = ah.getCache('all', 'fav');
  assert.equal(favAfterReal[0].pct24h, '-3.31%', 'Real Ave pricev2 updates WBNB pct24h');
  assert.equal(favAfterReal[0].mc, '$501.93M', 'Real Ave pricev2 updates WBNB MC via uprice * supply');
  assert.equal(favAfterReal[1].pct24h, '-6.01%', 'Real Ave pricev2 updates SOL pct24h');

  const realAveMonitorSignal = {
    event: 'signalsv2_public_monitor',
    data: {
      event: 'signalsv2_public_monitor',
      msg: {
        id: 4152099,
        token: '0xc0d5c6dd66588bda333d5f75a61941bb38322be0',
        chain: 'robinhood',
        symbol: 'Jesus',
        mc: '31611',
        mc_cur: '31611',
        total: '1000000000',
        signal_time: 1796397503,
        action_wallet_type: 'smart_money_trade',
        tag: 'smarter_buy',
        action_type: 'buy',
        action_count: 1,
        actions: [
          {
            id: 3552303,
            wallet_address: '0xcdf6d09cb5a070655a9e1e664729798b0098534f',
            wallet_alias: '',
            wallet_logo: '',
            quote_token_amount: '0.12344',
            quote_token_symbol: 'WETH',
            quote_token_address: '0x0bd7d308f8e1639fab988df18a8011f41eacad73',
            quote_token_volume: '193.049476268',
            action_time: 1796397496,
            action_type: 'buy',
            target_token_price: '0.000031611'
          }
        ]
      }
    }
  };
  ah.handleTapMessage({
    origin: 'https://ave.ai',
    source: ctx.window,
    data: { __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'signalsv2_public_monitor', body: realAveMonitorSignal }
  });
  flushRaf();
  assert.equal(ah.getCache('all', 'monitor'), null, 'Real Ave signalsv2_public_monitor must NOT synthesize Monitor rows from WS');
  assert.equal(ah.getCache('all', 'track'), null, 'signalsv2_public_monitor must not pollute Track');
  const monSigMeta = ah.applyRememberedTokenMeta({ chain: 'robinhood', address: '0xc0d5c6dd66588bda333d5f75a61941bb38322be0', href: '/token/0xc0d5c6dd66588bda333d5f75a61941bb38322be0-robinhood' });
  assert.equal(monSigMeta?.mc, '$31.6K', 'Real Ave signalsv2_public_monitor still updates tokenMetaMap MC');

  // Real Ave pump_migrated (target_token = token1_address, must NOT pick token0_price_usd=64 SOL)
  const realAvePumpMigrated = {
    event: 'pump_migrated',
    data: {
      event: 'pump_migrated',
      msgs: [
        {
          amm: 'pumpfunamm',
          chain: 'solana',
          pair: {
            amm: 'pumpfunamm',
            chain: 'solana',
            current_price_usd: 0,
            market_cap: '2900',
            pair: 'FBXCGqvT8GKWckUJC4j4rwxEoaq7a62qGX4Wp8TGRitK',
            target_token: 'mEask9u974n3Ci4rk6eiNnw4JboeDHAh5GbttL4pump',
            token0_address: 'So11111111111111111111111111111111111111112',
            token0_price_usd: 64,
            token0_symbol: 'SOL',
            token1_address: 'mEask9u974n3Ci4rk6eiNnw4JboeDHAh5GbttL4pump',
            token1_price_usd: 0.0000070224,
            token1_symbol: 'VEX'
          },
          state: 'migrated',
          time: 1796397533
        }
      ]
    }
  };
  ah.handleTapMessage({
    origin: 'https://ave.ai',
    source: ctx.window,
    data: { __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'pump_migrated', body: realAvePumpMigrated }
  });
  flushRaf();
  const vexMeta = ah.applyRememberedTokenMeta({ chain: 'solana', address: 'mEask9u974n3Ci4rk6eiNnw4JboeDHAh5GbttL4pump', href: '/token/mEask9u974n3Ci4rk6eiNnw4JboeDHAh5GbttL4pump-solana' });
  assert.equal(vexMeta.mc, '$2.9K', 'Real Ave pump_migrated updates target_token MC');
  assert.equal(vexMeta.symbol, 'VEX', 'Real Ave pump_migrated resolves target_token symbol (not quote SOL)');

  // Real Ave public_twitter (object author + tweet_id)
  const realAveTwitter = {
    event: 'public_twitter',
    data: {
      event: 'public_twitter',
      post: {
        tweet_id: '2128871504456954279',
        url: 'https://x.com/runes_leo/status/2128871504456954279',
        created_at: '1796397493',
        content: 'Testing Ave public_twitter live stream parsing',
        author: {
          name: 'Leo',
          username: 'runes_leo',
          profile_pic: 'https://pbs.twimg.com/profile_images/1806959742176329728/zyGcWCwL_400x400.jpg',
          source: 'twitter'
        }
      }
    }
  };
  ah.handleTapMessage({
    origin: 'https://ave.ai',
    source: ctx.window,
    data: { __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'public_twitter', body: realAveTwitter }
  });
  const avTw = ah.getCache('all', 'twitter');
  assert.ok(avTw && avTw.some(x => x.author === 'Leo' && x.handle === '@runes_leo'), 'Real Ave public_twitter object author parsed cleanly');

  // Verify localStorage.length change invalidates Ave recent memo
  const getCountBeforeLen = lsGetCounts.get('xxyy_ave_recent_v1') || 0;
  ctx.localStorage.setItem('unrelated_len_bump', '1');
  ah.readRecentStorage();
  assert.equal((lsGetCounts.get('xxyy_ave_recent_v1') || 0) > getCountBeforeLen, true, 'localStorage.length change must invalidate Ave recent memo');

  // v1.6.0: zero automatic feeder iframes + rich native Ave social push preservation
  assert.equal(doc.querySelectorAll('iframe[data-xxav-frame], iframe[data-xxav-sb-frame]').length, 0, 'Ave spawns zero automatic feeder iframes');
  ah.handleTapMessage({
    origin: 'https://ave.ai',
    source: ctx.window,
    data: {
      __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'public_twitter',
      body: {
        event: 'public_twitter',
        data: {
          post: {
            tweet_id: 'avRichRt105',
            url: 'https://x.com/averich/status/99105',
            content: 'Rich Ave push $AVRT',
            content_zh: 'Ave 富文本推送 AVRT',
            verified: true,
            author: { name: 'AveRich', username: 'averich', profile_pic: 'https://pbs.twimg.com/ar.jpg' },
            medias: [{ type: 'photo', media_url_https: 'https://pbs.twimg.com/ar1.jpg' }, { type: 'photo', media_url_https: 'https://pbs.twimg.com/ar2.jpg' }],
            linkCard: { url: 'https://ave.example.org/post', domain: 'ave.example.org', title: 'Ave Card Title' },
            quoted_tweet: { author: { name: 'QAv', username: 'qav' }, content: 'Ave Quoted' }
          }
        }
      }
    }
  });
  const avTwRich = (ah.getCache('all', 'twitter') || []).find(x => x.author === 'AveRich');
  assert.ok(avTwRich && avTwRich.images?.length === 2 && avTwRich.linkCard?.title === 'Ave Card Title' && avTwRich.quoted?.body?.includes('Ave Quoted'), 'Ave rich WS push preserves multi-images, linkCard & quoted_tweet');

  ctx.xxAveSidebarSync(false);
}

// =========================================================================
// 2. DEBOT LIVE STREAM TESTS (debot-sidebar.js)
// =========================================================================
async function testDebot() {
  const env = createTestDomEnv({
    pathname: '/token/solana/DbTok0',
    origin: 'https://debot.ai',
    hostname: 'debot.ai',
    withRaf: true
  });
  const { ctx, doc, bodyEl, lsGetCounts, rafQueue, flushRaf, makeEl } = env;
  ctx.chrome = makeChromeStore({
    debot_sidebarColsVer: 1,
    debot_sidebarCols: [
      { id: 'c1', tabs: ['recent', 'track', 'fav'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } },
      { id: 'c2', tabs: ['fav', 'recent'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
    ]
  });
  ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });

  const dbHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1400 }, makeEl('div', { className: 'flex-1' }));
  bodyEl.append(makeEl('div', { className: 'page-wrapper' }, dbHost));

  vm.runInNewContext(readText('debot-prefs.js'), ctx);
  vm.runInNewContext(readText('debot-sidebar.js'), ctx);
  doc.documentElement.setAttribute('data-xxyy-debot-sidebar', 'xxyy');
  await ctx.xxDebotPrefs.watch((m, l, p, opts) => ctx.xxDebotSidebarSync(p.sidebar === 'xxyy', l, opts));
  await tick(25);

  const dh = ctx.xxDebotSidebarHelpers;

  // (a) Seed 300 tokens across solana:recent (60 cap) + solana:monitor (240 cap) + 2 unrelated tokens in solana:fav
  const recentSeed = [];
  for (let i = 0; i < 60; i++) {
    recentSeed.push({
      kind: 'token',
      chain: 'solana',
      address: `DbTok${i}`,
      title: `DB${i}`,
      href: `/token/solana/DbTok${i}`,
      mc: '$100K',
      mcNum: 100000,
      pct24h: '+1%'
    });
  }
  const monitorSeed240 = [];
  for (let i = 60; i < 300; i++) {
    monitorSeed240.push({
      kind: 'token',
      chain: 'solana',
      address: `DbTok${i}`,
      title: `DB${i}`,
      href: `/token/solana/DbTok${i}`,
      mc: '$100K',
      mcNum: 100000,
      pct24h: '+1%'
    });
  }
  const favSeed = [
    { kind: 'token', chain: 'solana', address: 'DbFav0', title: 'FV0', href: '/token/solana/DbFav0', mc: '$250K', mcNum: 250000, pct24h: '+5%' },
    { kind: 'token', chain: 'solana', address: 'DbFav1', title: 'FV1', href: '/token/solana/DbFav1', mc: '$350K', mcNum: 350000, pct24h: '-2%' }
  ];
  dh.saveCache('solana', 'recent', recentSeed);
  dh.saveCache('solana', 'monitor', monitorSeed240);
  dh.saveCache('solana', 'fav', favSeed);
  dh.pollAll();
  flushRaf();

  const colViews = dbHost.querySelectorAll('aside[data-xxdb-sb]');
  assert.equal(colViews.length, 2, 'DeBot test must mount 2 open columns');
  const recentListEl = colViews[0].querySelector('[data-xxdb-sb-part="list"]');
  const favListEl = colViews[1].querySelector('[data-xxdb-sb-part="list"]');
  const dbRow0Before = recentListEl.querySelector('[data-xxdb-sb-part="row"]');

  // Seed baseline price (0.001) & mkt_cap (100000) for all 300 tokens first
  const base300 = [];
  for (let i = 0; i < 300; i++) {
    base300.push({ address: `501_DbTok${i}`, mkt_cap: 100000, price: 0.001, percent_24h: 0.01 });
  }
  ctx.window.dispatchEvent({
    type: 'message',
    origin: 'https://debot.ai',
    source: ctx.window,
    data: {
      __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'price-update',
      body: { type: 'socket-event', kind: 'main', event: 'price-update', args: [base300] }
    }
  });
  flushRaf();

  // (b) 300-item DeBot price-update updates ALL 300 tokens + duplicate -> newest wins
  const updates300 = [];
  for (let i = 0; i < 300; i++) {
    updates300.push({
      address: `501_DbTok${i}`,
      price: 0.002 + i * 0.00001,
      percent_24h: 0.10 + i * 0.001
    });
  }
  // Duplicate for DbTok0 at end (newest) must win
  updates300.push({
    address: '501_DbTok0',
    price: 0.008,
    percent_24h: 0.75
  });

  ctx.window.dispatchEvent({
    type: 'message',
    origin: 'https://debot.ai',
    source: ctx.window,
    data: {
      __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'price-update',
      body: { type: 'socket-event', kind: 'main', event: 'price-update', args: [updates300] }
    }
  });
  assert.equal(rafQueue.length, 1, 'DeBot price-update should schedule 1 rAF refresh');
  assert.equal(flushRaf(), 1);

  const dbRecAfter = dh.getCache('solana', 'recent');
  const dbMonAfter = dh.getCache('solana', 'monitor');
  assert.equal(dbRecAfter.length, 60);
  assert.equal(dbMonAfter.length, 240);
  assert.equal(dbRecAfter[0].mc, '$800K', 'Duplicate token in DeBot price-update must keep newest price ($800K)');
  assert.equal(dbRecAfter[0].pct24h, '+75%', 'Duplicate token in DeBot price-update must keep newest pct24h (+75%)');
  assert.equal(dbMonAfter[0].mc, '$260K', '61st token (idx 60) in DeBot price-update must update MC via price ratio');
  assert.equal(dbMonAfter[239].mc, '$499K', '300th token (idx 299) in DeBot price-update must update MC via price ratio');
  assert.equal(dbMonAfter[239].pct24h, '+39.9%', '300th token pct24h must update');
  assert.equal([...dbRecAfter, ...dbMonAfter].filter(x => x.pct24h !== '+1%').length, 300, 'All 300 tokens must update from 300-item DeBot price-update');

  const dbRow0After = recentListEl.querySelector('[data-xxdb-sb-part="row"]');
  assert.equal(dbRow0After, dbRow0Before, 'DeBot row DOM node must be reused in-place');
  assert.ok((dbRow0After.querySelector('[data-xxdb-sb-part="sub"]')?.textContent || '').includes('$800K'));

  // Verify fav column was not rebuilt/clobbered when only recent tokens updated
  const favAfter = dh.getCache('solana', 'fav');
  assert.equal(favAfter[0], favSeed[0], 'Untouched fav column cache items must remain identical');
  assert.equal(favListEl.replaceChildrenCalls, 1, 'Fav column must only have initial paint replaceChildren');

  // (c) Coalescing + selective row preservation + wallet_remarks_cache memoisation
  const dbUntouchedRef = dbRecAfter[5];
  for (let n = 1; n <= 4; n++) {
    ctx.window.dispatchEvent({
      type: 'message',
      origin: 'https://debot.ai',
      source: ctx.window,
      data: {
        __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'price-update',
        body: { type: 'socket-event', kind: 'main', event: 'price-update', args: [[{ address: '501_DbTok0', price: 0.01 + n * 0.001, percent_24h: 0.90 }]] }
      }
    });
  }
  assert.equal(rafQueue.length, 1, 'Multiple DeBot WS ticks in same frame must coalesce to 1 rAF');
  flushRaf();
  const dbRecCoalesced = dh.getCache('solana', 'recent');
  assert.equal(dbRecCoalesced[0].mc, '$1.4M', 'Latest coalesced tick wins ($1.4M)');
  assert.equal(dbRecCoalesced[5], dbUntouchedRef, 'Untouched DeBot rows must keep exact object reference');

  // Memoisation of readDeBotWalletRemarks across repeated calls within 1500ms + native track-signal gating
  ctx.localStorage.setItem('wallet_remarks_cache', JSON.stringify({
    '0x0e74990625dace3c97306e964c23de6740db0b77': { remark: 'WhaleRH', color: '#25ad75' }
  }));
  const remGetBefore = lsGetCounts.get('wallet_remarks_cache') || 0;
  for (let r = 0; r < 8; r++) {
    dh.readDeBotWalletRemarks(ctx.localStorage);
  }
  const remGetAfter = lsGetCounts.get('wallet_remarks_cache') || 0;
  assert.ok(remGetAfter - remGetBefore <= 1, `readDeBotWalletRemarks must be memoised within 1500ms (got ${remGetAfter - remGetBefore} reads for 8 calls)`);

  for (let t = 0; t < 8; t++) {
    ctx.window.dispatchEvent({
      type: 'message',
      origin: 'https://debot.ai',
      source: ctx.window,
      data: {
        __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'token-position-update',
        body: {
          type: 'socket-event',
          kind: 'main',
          event: 'token-position-update',
          args: [{
            chain: 'robinhood',
            token: '0x39dbed3a2bd333467115de45665cc57f813c4571',
            wallet: '0x0e74990625dace3c97306e964c23de6740db0b77',
            block: 129921768 + t,
            position: 2668.7,
            position_action: 'reduce'
          }]
        }
      }
    });
  }
  assert.equal(dh.getCache('all', 'track'), null, 'DeBot token-position-update must NOT synthesize Track rows from WS');

  // Tick for unshown token must not re-render open columns
  const dbRecentReplaceBeforeUnshown = recentListEl.replaceChildrenCalls;
  const dbFavReplaceBeforeUnshown = favListEl.replaceChildrenCalls;
  ctx.window.dispatchEvent({
    type: 'message',
    origin: 'https://debot.ai',
    source: ctx.window,
    data: {
      __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'price-update',
      body: { type: 'socket-event', kind: 'main', event: 'price-update', args: [[{ address: '501_DbNeverInColumn', mkt_cap: 777000, price: 0.5, percent_24h: 0.42 }]] }
    }
  });
  flushRaf();
  assert.equal(recentListEl.replaceChildrenCalls, dbRecentReplaceBeforeUnshown, 'DeBot tick for unshown token must not re-render recent column');
  assert.equal(favListEl.replaceChildrenCalls, dbFavReplaceBeforeUnshown, 'DeBot tick for unshown token must not re-render fav column');

  // Verify storage event and localStorage.length change invalidate wallet_remarks_cache memo
  ctx.window.dispatchEvent({ type: 'storage', key: 'wallet_remarks_cache' });
  const remGetAfterStorageEv = lsGetCounts.get('wallet_remarks_cache') || 0;
  assert.equal(remGetAfterStorageEv > remGetAfter, true, 'storage event must invalidate wallet_remarks_cache memo');
  ctx.localStorage.setItem('unrelated_len_bump', '1');
  dh.readDeBotWalletRemarks(ctx.localStorage);
  assert.equal((lsGetCounts.get('wallet_remarks_cache') || 0) > remGetAfterStorageEv, true, 'localStorage.length change must invalidate wallet_remarks_cache memo');

  // (d) Real trimmed live payloads from scratch/live_payloads/debot.json (0 synthetic Track rows from token-position-update)
  assert.equal(dh.getCache('robinhood', 'track'), null, 'Real DeBot token-position-update must not fabricate synthetic track cache');

  const realDebotMemeToken = {
    type: 'socket-event',
    kind: 'portal',
    event: 'meme:token',
    args: [
      {
        event_type: 'token_update',
        updated_at: 1796397502,
        token: {
          meta: {
            address: '0xbcc243df1f717f034182bc85c86ae47444be9cf0',
            chain: 'robinhood',
            logo: 'https://sgrs.debot.ai/logo/QmR1NQk2JDDACEHHS5eGt2k93fSwFS8uCyLdpS7CFBqFfK.png'
          },
          social: { uri: 'https://ipfs.io/ipfs/QmR1NQk2JDDACEHHS5eGt2k93fSwFS8uCyLdpS7CFBqFfK' }
        },
        initial: true
      },
      'Q91ef6M'
    ]
  };
  ctx.window.dispatchEvent({
    type: 'message',
    origin: 'https://debot.ai',
    source: ctx.window,
    data: { __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'meme:token', body: realDebotMemeToken }
  });
  flushRaf();

  const realDebotTweet = {
    type: 'socket-event',
    kind: 'portal',
    event: 'social-user-twitter',
    args: [
      {
        Channel: 'twitter_user_subscribe',
        Pattern: '',
        Payload: JSON.stringify({
          user_id: 204612,
          event_type: 'social-user-twitter',
          data: {
            doc_id: '2128871649563074747',
            event_type: 'tweet',
            screen_name: 'toly',
            platform: 0,
            tweet: {
              tweet_id: '2128871649563074747',
              link: 'https://x.com/toly/status/2128871649563074747',
              text: 'With authority given to me entirely by my own individual agency, I hereby call the Optimistic Racer Decentralized gang the After Party',
              user: {
                name: 'toly',
                username: '@toly',
                avatar: 'https://pbs.twimg.com/profile_images/2120273337930915840/Vew9h7W3_400x400.jpg'
              }
            }
          }
        })
      }
    ]
  };
  ctx.window.dispatchEvent({
    type: 'message',
    origin: 'https://debot.ai',
    source: ctx.window,
    data: { __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'social-user-twitter', body: realDebotTweet }
  });
  const twAll = dh.getCache('all', 'twitter_all');
  assert.ok(twAll && twAll.some(x => x.handle === '@toly' && x.body.includes('Optimistic Racer')), 'Real DeBot social-user-twitter Payload JSON unwrapped into twitter_all');

  // v1.6.0: zero automatic feeder iframes + rich native DeBot social push preservation
  assert.equal(doc.querySelectorAll('iframe[data-xxdb-sb-frame]').length, 0, 'DeBot spawns zero automatic feeder iframes on boot/poll');
  ctx.window.dispatchEvent({
    type: 'message',
    origin: 'https://debot.ai',
    source: ctx.window,
    data: {
      __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'social-user-twitter',
      body: {
        type: 'socket-event', kind: 'portal', event: 'social-user-twitter',
        args: [{
          Payload: JSON.stringify({
            event_type: 'tweet',
            doc_id: 'dbRichRt105',
            tweet: {
              tweet_id: 'dbRichRt105',
              link: 'https://x.com/dbrich/status/99106',
              text: 'Rich DeBot push $DBRT',
              text_translate: { zh: 'DeBot 富文本推送 DBRT' },
              pictures: ['https://pbs.twimg.com/dr1.jpg', 'https://pbs.twimg.com/dr2.jpg'],
              linkCard: { url: 'https://debot.example.org/post', domain: 'debot.example.org', title: 'DeBot Card Title' },
              quoted_post: { user: { name: 'QDb', username: 'qdb' }, text: 'DeBot Quoted' },
              user: { name: 'DbRich', username: 'dbrich', avatar: 'https://pbs.twimg.com/dr.jpg', verification: { verified_type: 'Business' } }
            }
          })
        }]
      }
    }
  });
  const dbTwRich = (dh.getCache('all', 'twitter_all') || []).find(x => x.handle === '@dbrich');
  assert.ok(dbTwRich && dbTwRich.images?.length === 2 && dbTwRich.linkCard?.title === 'DeBot Card Title' && dbTwRich.quote?.body?.includes('DeBot Quoted'), 'DeBot rich WS push preserves multi-images, linkCard & quoted_post');

  ctx.xxDebotSidebarSync(false);
}

try {
  await testAve();
  await testDebot();
  console.log('PASS: rt_ave_debot (Ave 300-item pricev2, DeBot 300-item price-update, newest-wins, real live samples, memoisation, selective rAF coalescing)');
} catch (err) {
  console.error('FAIL: rt_ave_debot:', err && err.stack ? err.stack : err);
  process.exit(1);
}
