/* Root state coordinator, SPA route observer, and WalletTrack adapter. */
(() => {
  const root = document.documentElement;
  const W = '[data-sentry-component="WalletTrack"]';
  const R = 'a[data-sentry-component="TrackerListItem"], a:has([data-testid="follow-tracking-row-maker"])';
  const owned = ['data-xxyy-title', 'data-xxyy-time', 'data-xxyy-prefix', 'data-xxyy-suffix', 'data-xxyy-direction'];
  const OWN_MUT_SEL = '[data-xxyy-trigger],[data-xxyy-switch],[data-xxyy-popover-host],[data-xxyy-chart-bar],[data-xxsb-dock],[data-xxsb],[data-xxsb-frame],[data-xx-part],[data-xx-risk-badge],[data-xx-header-24h],[data-xxw-view],[data-xxw-tools]';
  const WALLET_MUT_SEL = '[data-xxw-view],[data-xxw-tools]';
  const fmt = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const forced = matchMedia('(forced-colors: active)'), panels = new Map();
  let mode = 'gmgn', language = 'en', ready = false, active = false, layoutTimer = 0, rafScanId = 0;
  let parts = {}, opts = {}, lastHref = location.href, observedBody = null;
  let darkCache = null, colorsCache = null, observersConnected = false, lastTapEnabled = null, lastForceDark = null;

  const isSiteDisabled = () => opts?.enabled === false;
  const PART_KEYS = () => (Array.isArray(globalThis.xxPrefs?.parts) ? globalThis.xxPrefs.parts : ['surface', 'chart', 'dashboard', 'wallet', 'sidebar']);
  function invalidateThemeCache() {
    darkCache = null;
    colorsCache = null;
  }
  function getThemeSig() {
    const body = document.body;
    return [
      root.getAttribute?.('class') || '',
      root.getAttribute?.('data-theme') || '',
      root.getAttribute?.('data-color-mode') || '',
      root.getAttribute?.('style') || '',
      body?.getAttribute?.('class') || '',
      body?.getAttribute?.('data-theme') || '',
      body?.getAttribute?.('data-color-mode') || ''
    ].join('|');
  }

  function isOwnEl(n, sel) {
    if (!n) return false;
    const el = n.nodeType === 1 ? n : n.parentElement;
    return Boolean(el?.closest?.(sel));
  }
  function isOwnMutRecord(r, sel) {
    if (!r) return false;
    if (isOwnEl(r.target, sel)) return true;
    if (r.type === 'childList') {
      const added = r.addedNodes ? [...r.addedNodes] : [];
      const removed = r.removedNodes ? [...r.removedNodes] : [];
      const changed = [...added, ...removed];
      if (changed.length > 0 && changed.every(n => isOwnEl(n, sel))) return true;
    }
    return false;
  }

  function attr(el, k, v) {
    if (v == null || v === '') { if (el.hasAttribute(k)) el.removeAttribute(k); }
    else if (el.getAttribute(k) !== v) el.setAttribute(k, v);
  }
  function clear(panel) {
    panel.removeAttribute('data-xxw-track-root');
    for (const n of panel.querySelectorAll(owned.map(s => '[' + s + ']').join(','))) for (const k of owned) n.removeAttribute(k);
  }

  function isDarkPage() {
    if (opts.forceDark) return true;
    const themeAttr = (root.dataset?.theme || root.dataset?.colorMode || document.body?.dataset?.theme || document.body?.dataset?.colorMode || '').toLowerCase();
    if (root.classList.contains('light') || document.body?.classList.contains('light') || /^(light|day)$/.test(themeAttr)) return false;
    if (root.classList.contains('dark') || document.body?.classList.contains('dark') || /dark|night|black|dusk|obsidian/.test(themeAttr)) return true;
    const sig = getThemeSig();
    if (darkCache && darkCache.sig === sig) return darkCache.value;
    let dark = false;
    const rootCss = getComputedStyle(root);
    const scheme = rootCss.colorScheme || '';
    if (/\bdark\b/i.test(scheme)) {
      dark = true;
    } else {
      const probe = document.body || root;
      const probeCss = probe === root ? rootCss : getComputedStyle(probe);
      const m = (probeCss.backgroundColor || '').match(/\d+(?:\.\d+)?/g);
      if (m && m.length >= 3) {
        const [r, g, b, a = 1] = m.map(Number);
        if (a > 0.1 && (r * 0.299 + g * 0.587 + b * 0.114) < 128) dark = true;
      }
      if (!dark) {
        const bgVar = (rootCss.getPropertyValue('--color-bg-100').match(/\d+(?:\.\d+)?/g) || []).map(Number);
        if (bgVar.length >= 3 && (bgVar[0] + bgVar[1] + bgVar[2]) / 3 < 110) dark = true;
      }
    }
    darkCache = { sig, value: dark };
    return dark;
  }

  function findWalletPanels() {
    const out = new Set(document.querySelectorAll(W));
    for (const scroller of document.querySelectorAll('.g-table-recycler-scroll:has([data-testid="follow-tracking-row-maker"])')) {
      let panel = scroller.closest(W + ', [role="dialog"]');
      if (!panel) {
        for (let el = scroller.parentElement; el && el !== document.body && el !== root && el.tagName !== 'MAIN'; el = el.parentElement) {
          if (el.querySelector('.pi-tabs-nav')) { panel = el; break; }
          const pos = getComputedStyle(el).position;
          if (pos === 'fixed' || pos === 'sticky') { panel = el; break; }
        }
      }
      if (panel && ![...out].some(existing => existing === panel || existing.contains(panel))) out.add(panel);
    }
    return [...out];
  }

  function paint(panel) {
    // Batch DOM reads before attribute writes to avoid interleaved layout thrash.
    const head = panel.querySelector(':scope > .flex-col > .flex-col:first-child');
    const headTitle = head
      ? (/[\u3400-\u9fff]/u.test(panel.querySelector('.pi-tabs-tab-btn')?.textContent || '') ? '钱包监控' : 'Wallet monitor')
      : null;
    const rowWrites = [];
    for (const row of panel.querySelectorAll(R)) {
      const raw = row.getAttribute('data-gdh-track-ts') || '';
      let stamp = /^\d{13}$/.test(raw) ? fmt.format(Number(raw)) : null;
      if (!stamp) {
        const line = row.querySelector(':scope > div.flex.items-center.justify-between > div:last-child');
        const t = line ? (line.textContent || '').trim() : '';
        if (/^\d+\s*(s|m|h|d|w|mo|y)$/i.test(t) || /^\d+(分钟|小时|天|周|月|年)$/.test(t)) stamp = t;
      }
      const side = row.querySelector('[data-testid="follow-tracking-row-side"]');
      let dir = null, prefix = null, suffix = null;
      if (side) {
        const t = side.textContent.trim();
        dir = /^(建仓|加仓|买入|buy|bought)$/i.test(t) ? 'buy' : /^(减仓|清仓|卖出|sell|sold)$/i.test(t) ? 'sell' : null;
        prefix = /^(建仓|加仓)$/.test(t) ? '买入 (' : /^(减仓|清仓)$/.test(t) ? '卖出 (' : null;
        suffix = prefix ? ')' : null;
      }
      rowWrites.push({ row, stamp, side, dir, prefix, suffix });
    }
    attr(panel, 'data-xxw-track-root', '');
    if (head) attr(head, 'data-xxyy-title', headTitle);
    for (const w of rowWrites) {
      attr(w.row, 'data-xxyy-time', w.stamp);
      if (!w.side) continue;
      attr(w.row, 'data-xxyy-direction', w.dir);
      attr(w.side, 'data-xxyy-prefix', w.prefix);
      attr(w.side, 'data-xxyy-suffix', w.suffix);
    }
    globalThis.xxWalletPaint?.(panel, true);
  }

  function detach(panel, state) {
    globalThis.xxWalletPaint?.(panel, false);
    if (state.load) panel.removeEventListener('load', state.load, true);
    state.observer.disconnect();
    clearTimeout(state.timer);
    clear(panel);
    panels.delete(panel);
  }

  function discover(allowedOverride) {
    if (!ready || isSiteDisabled()) return;
    const allowed = typeof allowedOverride === 'boolean' ? allowedOverride : (isDarkPage() && !forced.matches);
    const walletActive = root.hasAttribute('data-xxyy-wallet');
    const foundPanels = walletActive ? findWalletPanels() : [];
    globalThis.xxUiSync?.({ mode, language, parts, opts, allowed });
    globalThis.xxDashboardSync?.(root.hasAttribute('data-xxyy-dashboard'), language);
    globalThis.xxSidebarSync?.(root.hasAttribute('data-xxyy-sidebar'), language, opts);
    if (!walletActive) return;
    for (const [p, state] of panels) if (!p.isConnected) detach(p, state);
    for (const p of foundPanels) {
      if (panels.has(p)) { paint(p); continue; }
      const state = {
        timer: 0,
        observer: new MutationObserver(records => {
          if (document.hidden || state.timer || isSiteDisabled()) return;
          if (Array.isArray(records) && records.length > 0 && records.every(r => isOwnMutRecord(r, WALLET_MUT_SEL))) return;
          state.timer = setTimeout(() => { state.timer = 0; if (active && !isSiteDisabled() && p.isConnected) paint(p); }, 64);
        })
      };
      state.observer.observe(p, {
        subtree: true, childList: true, characterData: true, attributes: true,
        attributeFilter: ['data-gdh-track-ts', 'data-gdh-strategy-ts', 'data-gdh-track-tx', 'data-recycler-key']
      });
      p.addEventListener('load', state.load = () => {
        if (!document.hidden && !state.timer && !isSiteDisabled()) state.timer = setTimeout(() => { state.timer = 0; if (active && !isSiteDisabled() && p.isConnected) paint(p); }, 90);
      }, true);
      panels.set(p, state);
      paint(p);
    }
  }

  function schedule(delay = 220) {
    if (!ready || isSiteDisabled()) return;
    if (layoutTimer) {
      if (delay >= 200) return;
      clearTimeout(layoutTimer);
      layoutTimer = 0;
    }
    if (rafScanId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafScanId);
      rafScanId = 0;
    }
    layoutTimer = setTimeout(() => {
      layoutTimer = 0;
      if (!ready || isSiteDisabled() || document.hidden) return;
      if (typeof requestAnimationFrame === 'function') {
        if (!rafScanId) {
          rafScanId = requestAnimationFrame(() => {
            rafScanId = 0;
            if (ready && !isSiteDisabled() && !document.hidden) discover();
          });
        }
      } else {
        discover();
      }
    }, delay);
  }

  function readColorConvention() {
    const sig = getThemeSig();
    if (colorsCache && colorsCache.sig === sig) return colorsCache.value;
    const css = getComputedStyle(root);
    function hue(v) {
      const [r, g, b] = (css.getPropertyValue(v).match(/\d+(?:\.\d+)?/g) || []).map(Number);
      return g > r && g > b ? 'g' : r > g && r > b ? 'r' : 'custom';
    }
    const a = hue('--color-increase-200'), b = hue('--color-decrease-200');
    const val = a === 'g' && b === 'r' ? 'standard' : a === 'r' && b === 'g' ? 'reverse' : null;
    colorsCache = { sig, value: val };
    return val;
  }

  const bodyObserver = new MutationObserver(() => { invalidateThemeCache(); apply(); });
  const rootAttrObserver = new MutationObserver(() => { invalidateThemeCache(); apply(); });
  const rootSubtreeObserver = new MutationObserver(records => {
    if (!ready || isSiteDisabled()) return;
    if (location.href !== lastHref) {
      lastHref = location.href;
      if (!document.hidden) schedule(60);
      return;
    }
    if (document.hidden) return;
    if (!Array.isArray(records) || records.length === 0 || records.some(r => !isOwnMutRecord(r, OWN_MUT_SEL))) {
      schedule(root.hasAttribute('data-xxyy-sidebar') && !document.querySelector('[data-xxsb-dock]') ? 16 : 220);
    }
  });

  function watchBody() {
    if (!isSiteDisabled() && document.body && observedBody !== document.body) {
      observedBody = document.body;
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-color-mode'] });
    }
  }

  function connectObservers() {
    if (isSiteDisabled()) return;
    if (!observersConnected) {
      observersConnected = true;
      rootAttrObserver.observe(root, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode'] });
      rootSubtreeObserver.observe(root, { subtree: true, childList: true });
    }
    watchBody();
  }

  function disconnectObservers() {
    bodyObserver.disconnect();
    observedBody = null;
    rootAttrObserver.disconnect();
    rootSubtreeObserver.disconnect();
    observersConnected = false;
    if (layoutTimer) {
      clearTimeout(layoutTimer);
      layoutTimer = 0;
    }
    if (rafScanId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafScanId);
      rafScanId = 0;
    }
  }

  function syncTapEnabledSignal(enabled) {
    const next = Boolean(enabled);
    attr(root, 'data-xxyy-tap-disabled', next ? null : 'true');
    attr(root, 'data-xxyy-site-disabled', next ? null : 'true');
    if (lastTapEnabled !== next) {
      lastTapEnabled = next;
      if (typeof CustomEvent === 'function' && typeof document.dispatchEvent === 'function') {
        try {
          document.dispatchEvent(new CustomEvent('xxyy:tap-enabled', { detail: { enabled: next } }));
        } catch {}
      }
    }
  }

  function stripRootState() {
    attr(root, 'data-xxyy-mode', null);
    attr(root, 'data-xxyy-lang', null);
    attr(root, 'data-xxyy-colors', null);
    for (const k of PART_KEYS()) attr(root, 'data-xxyy-' + k, null);
    attr(root, 'data-xxyy-chart-marks', null);
    attr(root, 'data-xxyy-chart-density', null);
    attr(root, 'data-xxyy-chart-watermark', null);
    attr(root, 'data-xxyy-wallet-compact', null);
    attr(root, 'data-xxyy-sidebar-collapsed', null);
    attr(root, 'data-xxyy-view-zoom', null);
    attr(root, 'data-xxyy-view-zoom-chart', null);
    attr(root, 'data-xxyy-view-zoom-dashboard', null);
    attr(root, 'data-xxyy-view-zoom-panels', null);
    attr(root, 'data-xxyy-view-zoom-sidebar', null);
    attr(root, 'data-xxyy-token-price-top', null);
    if (typeof root.style?.getPropertyValue !== 'function' || root.style.getPropertyValue('--xx-view-ui-zoom')) {
      root.style?.removeProperty?.('--xx-view-ui-zoom');
    }
  }

  const VIEW_ZOOM_MIN = 1;
  const VIEW_ZOOM_MAX = 20;
  const VIEW_ZOOM_DEFAULT = 1;
  const VIEW_ZOOM_SCOPE_KEYS = ['chart', 'dashboard', 'panels', 'sidebar'];
  const DEFAULT_VIEW_ZOOM_SCOPES = { chart: true, dashboard: true, panels: false, sidebar: false };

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
    return typeof globalThis.xxPrefs?.cleanViewZoom === 'function'
      ? globalThis.xxPrefs.cleanViewZoom(raw)
      : localCleanViewZoom(raw);
  }
  function resolveCleanViewZoomScopes(raw) {
    return typeof globalThis.xxPrefs?.cleanViewZoomScopes === 'function'
      ? globalThis.xxPrefs.cleanViewZoomScopes(raw)
      : localCleanViewZoomScopes(raw);
  }
  function resolveComputeUiZoom(rawZoom) {
    return typeof globalThis.xxPrefs?.computeUiZoom === 'function'
      ? globalThis.xxPrefs.computeUiZoom(rawZoom)
      : localComputeUiZoom(rawZoom);
  }

  function apply() {
    if (!ready) return;
    if (isSiteDisabled()) {
      active = false;
      syncTapEnabledSignal(false);
      disconnectObservers();
      stripRootState();
      for (const [p, state] of panels) detach(p, state);
      globalThis.xxDashboardSync?.(false);
      globalThis.xxSidebarSync?.(false, language, { ...opts, enabled: false });
      globalThis.xxUiSync?.({ mode: 'gmgn', language, parts, opts: { ...opts, enabled: false }, allowed: false });
      invalidateThemeCache();
      return;
    }
    const wasDisabled = lastTapEnabled === false;
    syncTapEnabledSignal(true);
    if (wasDisabled) invalidateThemeCache();
    connectObservers();

    // Batch DOM reads before writing root attributes/styles.
    const allowed = isDarkPage() && !forced.matches, on = allowed && mode !== 'gmgn';
    const colorsVal = on ? readColorConvention() : null;
    const wallet = allowed && parts.wallet === 'xxyy', was = root.hasAttribute('data-xxyy-wallet');
    const ports = was !== wallet ? [...document.querySelectorAll('.g-table-recycler-scroll')].map(n => [n, n.scrollTop]) : [];
    const vz = resolveCleanViewZoom(opts.viewZoom);
    const sc = resolveCleanViewZoomScopes(opts.viewZoomScopes);
    const uiZoom = resolveComputeUiZoom(vz);
    const zoomActive = allowed && vz > 1;
    const curZoomProp = typeof root.style?.getPropertyValue === 'function' ? root.style.getPropertyValue('--xx-view-ui-zoom') : null;

    active = on;
    attr(root, 'data-xxyy-mode', on ? 'xxyy' : null);
    attr(root, 'data-xxyy-lang', language);
    for (const k of PART_KEYS()) attr(root, 'data-xxyy-' + k, allowed && parts[k] === 'xxyy' ? 'xxyy' : null);
    attr(root, 'data-xxyy-chart-marks', allowed && parts.chart === 'xxyy' && opts.chartMarks ? 'on' : null);
    attr(root, 'data-xxyy-chart-density', allowed && parts.chart === 'xxyy' && opts.chartDensity ? 'on' : null);
    attr(root, 'data-xxyy-chart-watermark', allowed && parts.chart === 'xxyy' && opts.chartWatermark ? 'on' : null);
    attr(root, 'data-xxyy-wallet-compact', allowed && parts.wallet === 'xxyy' && opts.walletCompact ? 'on' : null);
    attr(root, 'data-xxyy-sidebar-collapsed', allowed && parts.sidebar === 'xxyy' && opts.sidebarCollapsed ? 'on' : null);
    attr(root, 'data-xxyy-view-zoom', zoomActive ? String(vz) : null);
    attr(root, 'data-xxyy-view-zoom-chart', zoomActive && sc.chart ? 'on' : null);
    attr(root, 'data-xxyy-view-zoom-dashboard', zoomActive && sc.dashboard ? 'on' : null);
    attr(root, 'data-xxyy-view-zoom-panels', zoomActive && sc.panels ? 'on' : null);
    attr(root, 'data-xxyy-view-zoom-sidebar', zoomActive && sc.sidebar ? 'on' : null);
    attr(root, 'data-xxyy-token-price-top', allowed && opts.tokenPriceTop ? 'true' : null);
    if (zoomActive) {
      const nextZoomStr = String(uiZoom);
      if (curZoomProp === null || curZoomProp !== nextZoomStr) {
        root.style?.setProperty?.('--xx-view-ui-zoom', nextZoomStr);
      }
    } else if (curZoomProp === null || curZoomProp) {
      root.style?.removeProperty?.('--xx-view-ui-zoom');
    }
    attr(root, 'data-xxyy-colors', colorsVal);
    if (!wallet && was) for (const [p, state] of panels) detach(p, state);
    for (const [n, top] of ports) if (Math.abs(n.scrollTop - top) > 1) n.scrollTop = top;
    discover(allowed);
  }

  window.addEventListener('popstate', () => { if (!ready || isSiteDisabled()) return; lastHref = location.href; schedule(60); });
  window.addEventListener('hashchange', () => { if (!ready || isSiteDisabled()) return; lastHref = location.href; schedule(60); });
  document.addEventListener('visibilitychange', () => {
    if (!ready || isSiteDisabled()) return;
    if (!document.hidden) { apply(); if (active) for (const p of panels.keys()) paint(p); }
  });
  forced.addEventListener('change', () => { if (!ready || isSiteDisabled()) return; apply(); });
  xxPrefs.watch((m, l, choices, options) => {
    const nextOpts = options || {};
    if (Boolean(nextOpts.forceDark) !== lastForceDark) {
      lastForceDark = Boolean(nextOpts.forceDark);
      invalidateThemeCache();
    }
    mode = m; language = l; parts = choices; opts = nextOpts; ready = true; apply();
  });
})();
