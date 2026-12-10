/* Encapsulated Shadow DOM control hub: topbar/floating trigger, footer bar, chart corner pill, and quick settings popover. */
(() => {
  if (globalThis.xxUiSync) return;
  const root = document.documentElement;
  const version = typeof chrome !== 'undefined' && chrome.runtime?.getManifest ? chrome.runtime.getManifest().version : '1.6.0';
  const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform || '');
  const KEY_X = IS_MAC ? '⌥+X' : 'Alt+X';
  const KEY_SHIFT_X = IS_MAC ? '⌥+⇧+X' : 'Alt+Shift+X';
  const FONT_UI = '"XXYY Inter",-apple-system,BlinkMacSystemFont,"Segoe UI Variable Text","Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif';
  const FONT_MONO = '"IBM Plex Mono","Cascadia Mono",Consolas,ui-monospace,SFMono-Regular,Menlo,monospace';

  const COPY = {
    zh: {
      brand: 'GMGN · XXYY',
      xxyy: 'XXYY 外观',
      gmgn: 'GMGN 原版',
      mixed: '已自定义',
      lightWarn: '检测到 GMGN 处于浅色模式，请先切换至深色模式以生效',
      toggleTip: `一键切换 XXYY / GMGN 原版 (${KEY_SHIFT_X})`,
      openTip: `打开 XXYY 快捷设置面板 (${KEY_X})`,
      settings: '设置',
      parts: {
        surface: '全局底色',
        chart: 'K 线图表',
        dashboard: 'K 线下方看板',
        wallet: '悬浮钱包监控',
        sidebar: '左侧监控边栏'
      },
      opts: {
        forceDark: '强制深色',
        chartMarks: '买卖标签',
        chartDensity: '自动宽距',
        chartWatermark: '去水印',
        walletCompact: '精简头部',
        sidebarCollapsed: '收起边栏',
        sidebarNewTab: '新标签打开',
        trackToken24h: '追踪 24h 涨跌',
        headerToken24h: '代币栏 24h 涨跌'
      },
      forceBtn: '强制启用',
      addCol: '+ 新增分栏',
      diagTitle: '当前页状态',
      preset1m: '1m 视图',
      presetTip: '切换 1 分钟 / 每屏约 68 根 K 线 (再点还原)',
      marksShort: '标签',
      marksTip: '显示/隐藏 K 线买卖文字标签',
      hint: `${KEY_X} 设置 · ${KEY_SHIFT_X} 切换`,
      reset: '恢复默认',
      close: '关闭',
      langBtn: 'EN',
      shortOn: 'XXYY',
      shortOff: 'GMGN'
    },
    en: {
      brand: 'GMGN · XXYY',
      xxyy: 'XXYY',
      gmgn: 'GMGN original',
      mixed: 'Mixed',
      lightWarn: 'GMGN is in Light Mode. Switch GMGN to Dark Mode for XXYY palette.',
      toggleTip: `Toggle XXYY / GMGN original (${KEY_SHIFT_X})`,
      openTip: `Open XXYY quick settings (${KEY_X})`,
      settings: 'Settings',
      parts: {
        surface: 'Global surface',
        chart: 'Chart',
        dashboard: 'Below chart',
        wallet: 'Wallet monitor',
        sidebar: 'Left sidebar'
      },
      opts: {
        forceDark: 'Force dark',
        chartMarks: 'Trade marks',
        chartDensity: 'Auto spacing',
        chartWatermark: 'No watermark',
        walletCompact: 'Compact header',
        sidebarCollapsed: 'Collapsed',
        sidebarNewTab: 'New tab',
        trackToken24h: 'Track 24h %',
        headerToken24h: 'Header 24h %'
      },
      forceBtn: 'Force enable',
      addCol: '+ Add column',
      diagTitle: 'Page status',
      preset1m: '1m View',
      presetTip: 'Match screenshot: 1m, ~68 bars per screen (click again to restore)',
      marksShort: 'Marks',
      marksTip: 'Toggle K-line trade labels',
      hint: `${KEY_X} Settings · ${KEY_SHIFT_X} Toggle`,
      reset: 'Reset',
      close: 'Close',
      langBtn: '中文',
      shortOn: 'XXYY',
      shortOff: 'GMGN'
    }
  };

  let state = {
    mode: 'xxyy',
    language: 'zh',
    parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', wallet: 'xxyy', sidebar: 'xxyy' },
    opts: { viewZoom: 1, viewZoomScopes: { chart: true, dashboard: true, panels: false, sidebar: false }, tokenPriceTop: false, trackToken24h: true, headerToken24h: true, ...globalThis.xxPrefs?.defaults },
    allowed: true
  };

  let triggerHost, triggerRefs, floatingMode = false, floatBottom = 44, rejectedHeader = null;
  let cachedTriggerHeader = null, cachedTriggerParent = null;
  let footerHost, footerRefs;
  let popoverHost, popoverShadow, popoverBox, popoverOpen = false, lastAnchor = null, lastPopoverHtml = '', pointerDownInPopover = false;
  let chartBarHost, chartBarRefs, chartFrameRef = null, verifiedChartParent = null;
  let chartWatchMut = null, chartPollTimer = 0, chartPollRaf = 0;
  let riskWatchMut = null, riskSyncTimer = 0, riskSyncRaf = 0, resizeRaf = 0;
  const isSiteDisabled = () => state.opts?.enabled === false;

  const OWN_MUT_SEL = '[data-xx-risk-badge],[data-xx-header-24h],[data-xxyy-trigger],[data-xxyy-switch],[data-xxyy-popover-host],[data-xxyy-chart-bar],[data-xxsb-dock],[data-xxsb],[data-xxsb-frame],[data-xx-part],[data-xxw-view],[data-xxw-tools]';
  const isHidden = () => typeof document !== 'undefined' && document.hidden === true;
  const setAttr = (el, k, v) => { if (el && el.getAttribute?.(k) !== String(v)) el.setAttribute(k, String(v)); };
  const setText = (el, v) => { if (el && el.textContent !== v) el.textContent = v; };
  const escHtml = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const MIN_COL_WIDTH = 200;
  const MAX_COL_WIDTH = 620;
  const DEFAULT_COL_WIDTH = 288;
  const DEFAULT_COL_BG = '#111114';
  const BG_SWATCHES = [
    { key: 'default', hex: '', zh: '默认', en: 'Default', preview: '#111114' },
    { key: 'obsidian', hex: '#09090b', zh: '极夜黑', en: 'Obsidian', preview: '#09090b' },
    { key: 'navy', hex: '#0d1520', zh: '深海蓝', en: 'Navy', preview: '#0d1520' },
    { key: 'violet', hex: '#161224', zh: '暗夜紫', en: 'Violet', preview: '#161224' },
    { key: 'emerald', hex: '#0e1a16', zh: '墨玉绿', en: 'Emerald', preview: '#0e1a16' },
    { key: 'amber', hex: '#1c1510', zh: '暖焦糖', en: 'Amber', preview: '#1c1510' },
    { key: 'crimson', hex: '#1f1116', zh: '暗酒红', en: 'Crimson', preview: '#1f1116' },
    { key: 'slate', hex: '#181c24', zh: '石板灰', en: 'Slate', preview: '#181c24' }
  ];
  const FEED_LABELS = {
    zh: { monitor: '监控', track: '追踪', fav: '收藏', twitter: '推特', trending: '热门', recent: '最近' },
    en: { monitor: 'Monitor', track: 'Track', fav: 'Watch', twitter: 'Twitter', trending: 'Hot', recent: 'Recent' }
  };
  const FONT_MIN = 9;
  const FONT_MAX = 24;
  const FONT_FIELDS = Object.freeze({
    monitor: Object.freeze(['title', 'mc', 'price', 'pct', 'age', 'value']),
    fav: Object.freeze(['title', 'mc', 'price', 'pct', 'age']),
    trending: Object.freeze(['title', 'mc', 'price', 'pct', 'age']),
    recent: Object.freeze(['title', 'mc', 'price', 'pct', 'age']),
    track: Object.freeze(['maker', 'side', 'amount', 'symbol', 'mc', 'time']),
    twitter: Object.freeze(['author', 'body', 'meta'])
  });
  const FONT_PRESET_A = Object.freeze({ title: 12, mc: 11, price: 11, pct: 11, age: 10, value: 12, maker: 12, side: 11, amount: 12, symbol: 12, time: 10, author: 12, body: 12, meta: 10 });
  const FONT_PRESET_B = Object.freeze({ title: 13, mc: 12, price: 12, pct: 12, age: 11, value: 13, maker: 13, side: 12, amount: 13, symbol: 13, time: 11, author: 13, body: 13, meta: 11 });
  const FONT_PRESET_ITEMS = Object.freeze([
    { key: 'a', zh: '快速设置 A', en: 'Preset A', tipZh: '快速设置 A (默认 12/11/10px)', tipEn: 'Preset A (Default 12/11/10px)' },
    { key: 'b', zh: '快速设置 B', en: 'Preset B', tipZh: '快速设置 B (放大 13/12/11px)', tipEn: 'Preset B (Large 13/12/11px)' }
  ]);
  const VIEW_ZOOM_MIN = 1;
  const VIEW_ZOOM_MAX = 20;
  const VIEW_ZOOM_DEFAULT = 1;
  const VIEW_ZOOM_PRESETS = Object.freeze([1, 2, 3, 5, 10, 20]);
  const VIEW_ZOOM_SCOPE_KEYS = Object.freeze(['chart', 'dashboard', 'panels', 'sidebar']);
  const DEFAULT_VIEW_ZOOM_SCOPES = Object.freeze({ chart: true, dashboard: true, panels: false, sidebar: false });
  const VIEW_ZOOM_SCOPE_LABELS = Object.freeze({
    zh: { chart: 'K 线图', dashboard: '成交/活动看板', panels: '信息与交易区', sidebar: '侧边监控分栏' },
    en: { chart: 'K-line chart', dashboard: 'Trades & tabs', panels: 'Info & trade pane', sidebar: 'Sidebars' }
  });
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
    const p = globalThis.xxPrefs;
    return typeof p?.cleanViewZoom === 'function' ? p.cleanViewZoom(raw) : localCleanViewZoom(raw);
  }
  function resolveCleanViewZoomScopes(raw) {
    const p = globalThis.xxPrefs;
    return typeof p?.cleanViewZoomScopes === 'function' ? p.cleanViewZoomScopes(raw) : localCleanViewZoomScopes(raw);
  }
  function resolveComputeUiZoom(rawZoom) {
    const p = globalThis.xxPrefs;
    return typeof p?.computeUiZoom === 'function' ? p.computeUiZoom(rawZoom) : localComputeUiZoom(rawZoom);
  }
  function formatViewZoomVal(vz, zh) {
    const z = resolveCleanViewZoom(vz);
    const zText = z.toFixed(1) + 'x';
    if (z <= 1) return zText + (zh ? ' · 原生' : ' · Native');
    const pct = Math.round(resolveComputeUiZoom(z) * 100);
    return zText + (zh ? ` · 列表 ${pct}%` : ` · UI ${pct}%`);
  }
  function commitViewZoom(rawZoom) {
    const p = globalThis.xxPrefs;
    const vz = resolveCleanViewZoom(rawZoom);
    state.opts = { ...(state.opts || {}), viewZoom: vz };
    if (!p) return;
    if (typeof p.setViewZoom === 'function') return p.setViewZoom(vz);
    if (typeof p.opt === 'function') return p.opt('viewZoom', vz);
  }
  function commitViewZoomScope(scopeKey, enabled) {
    if (!VIEW_ZOOM_SCOPE_KEYS.includes(scopeKey)) return;
    const p = globalThis.xxPrefs;
    const curScopes = resolveCleanViewZoomScopes(state.opts?.viewZoomScopes);
    const nextScopes = { ...curScopes, [scopeKey]: Boolean(enabled) };
    state.opts = { ...(state.opts || {}), viewZoomScopes: nextScopes };
    if (!p) return;
    if (typeof p.setViewZoomScope === 'function') return p.setViewZoomScope(scopeKey, Boolean(enabled));
    if (typeof p.setViewZoomScopes === 'function') return p.setViewZoomScopes(nextScopes);
  }
  function commitTokenPriceTop(rawVal) {
    const val = Boolean(rawVal);
    const p = globalThis.xxPrefs;
    state.opts = { ...(state.opts || {}), tokenPriceTop: val };
    if (!p) return;
    if (typeof p.setTokenPriceTop === 'function') return p.setTokenPriceTop(val);
    if (typeof p.opt === 'function') return p.opt('tokenPriceTop', val);
  }
  function cleanColBg(raw) {
    if (typeof raw !== 'string') return '';
    const v = raw.trim();
    return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '';
  }
  function clampColWidth(raw, fallback = DEFAULT_COL_WIDTH) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return fallback;
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(MIN_COL_WIDTH, Math.min(MAX_COL_WIDTH, n));
  }
  function getSidebarCols() {
    const raw = state.opts?.sidebarCols;
    return (Array.isArray(raw) && raw.length ? raw : [{ id: 'c1', active: 'monitor', width: DEFAULT_COL_WIDTH, fonts: {} }]).slice(0, 3);
  }
  function getColId(col, idx) {
    return (typeof col?.id === 'string' && col.id) ? col.id : ('c' + (idx + 1));
  }
  function patchSidebarColOpts(colId, patch) {
    const nextCols = getSidebarCols().map((c, idx) => (getColId(c, idx) === colId ? { ...c, id: colId, ...patch } : c));
    state.opts = { ...(state.opts || {}), sidebarCols: nextCols };
    return nextCols;
  }
  function commitColWidth(colId, rawWidth) {
    const p = globalThis.xxPrefs;
    if (!p) return;
    const w = clampColWidth(rawWidth, p.DEFAULT_COL_WIDTH || DEFAULT_COL_WIDTH);
    const nextCols = patchSidebarColOpts(colId, { width: w });
    if (typeof p.setColWidth === 'function') return p.setColWidth(colId, w);
    if (typeof p.setCols === 'function') return p.setCols(nextCols);
    if (typeof p.updateCol === 'function') return p.updateCol(colId, { width: w });
  }
  function commitColBg(colId, rawBg) {
    const p = globalThis.xxPrefs;
    if (!p) return;
    const bg = cleanColBg(rawBg);
    const nextCols = patchSidebarColOpts(colId, { bg });
    if (typeof p.setColBg === 'function') return p.setColBg(colId, bg);
    if (typeof p.updateCol === 'function') return p.updateCol(colId, { bg });
    if (typeof p.setCols === 'function') return p.setCols(nextCols);
  }
  function cleanColFontPx(raw) {
    if (typeof raw === 'string' ? raw.trim() === '' : typeof raw !== 'number') return null;
    const n = Number(raw);
    if (!Number.isFinite(n)) return null;
    return Math.min(FONT_MAX, Math.max(FONT_MIN, Math.round(n)));
  }
  function cleanColFonts(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const feed of Object.keys(FONT_FIELDS)) {
      const src = raw[feed];
      if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
      const fields = {};
      for (const field of FONT_FIELDS[feed]) {
        const px = cleanColFontPx(src[field]);
        if (px !== null) fields[field] = px;
      }
      if (Object.keys(fields).length) out[feed] = fields;
    }
    return out;
  }
  function localDetectColFontPreset(colOrFonts) {
    const raw = colOrFonts && typeof colOrFonts === 'object' && !Array.isArray(colOrFonts)
      && ('fonts' in colOrFonts || 'id' in colOrFonts || 'active' in colOrFonts || 'tabs' in colOrFonts)
      ? colOrFonts.fonts
      : colOrFonts;
    const cleaned = cleanColFonts(raw);
    let allB = true;
    let allA = true;
    for (const feed of Object.keys(FONT_FIELDS)) {
      const fMap = cleaned[feed] || {};
      for (const field of FONT_FIELDS[feed]) {
        const eff = Object.hasOwn(fMap, field) ? fMap[field] : FONT_PRESET_A[field];
        if (eff !== FONT_PRESET_B[field]) allB = false;
        if (eff !== FONT_PRESET_A[field]) allA = false;
      }
    }
    if (allB) return 'b';
    if (allA) return 'a';
    return '';
  }
  function resolveColFontPreset(col) {
    return globalThis.xxPrefs?.getColFontPreset?.(col) ?? localDetectColFontPreset(col);
  }
  function buildColPresetFonts(presetKey) {
    const key = String(presetKey || '').trim().toLowerCase();
    if (key === 'a') return {};
    if (key !== 'b') return null;
    const out = {};
    for (const feed of Object.keys(FONT_FIELDS)) {
      const fields = {};
      for (const field of FONT_FIELDS[feed]) {
        fields[field] = FONT_PRESET_B[field];
      }
      out[feed] = fields;
    }
    return out;
  }
  function commitColFontPreset(colId, rawPreset) {
    const p = globalThis.xxPrefs;
    if (!p) return;
    const key = String(rawPreset || '').trim().toLowerCase();
    const fonts = buildColPresetFonts(key);
    if (!fonts) return;
    const nextCols = patchSidebarColOpts(colId, { fonts });
    if (typeof p.applyColFontPreset === 'function') return p.applyColFontPreset(colId, key);
    if (typeof p.updateCol === 'function') return p.updateCol(colId, { fonts });
    if (typeof p.setCols === 'function') return p.setCols(nextCols);
  }
  function isOwnEl(n) {
    if (!n) return false;
    const el = n.nodeType === 1 ? n : n.parentElement;
    return Boolean(el?.closest?.(OWN_MUT_SEL));
  }
  function isOwnMutRecord(r) {
    if (!r) return false;
    if (isOwnEl(r.target)) return true;
    if (r.type === 'childList') {
      const added = r.addedNodes ? [...r.addedNodes] : [];
      const removed = r.removedNodes ? [...r.removedNodes] : [];
      const changed = [...added, ...removed];
      if (changed.length > 0 && changed.every(isOwnEl)) return true;
    }
    return false;
  }

  const isDark = () => state.allowed || root.classList.contains('dark');
  const t = () => COPY[state.language === 'zh' ? 'zh' : 'en'];

  function findRiskCloseButton(riskBar) {
    if (!riskBar) return null;
    const btns = riskBar.querySelectorAll ? [...riskBar.querySelectorAll('button')] : [];
    if (!btns.length) return riskBar.querySelector?.('button') || null;
    const closeBtn = btns.find(b => {
      const aria = (b.getAttribute?.('aria-label') || b.getAttribute?.('title') || '').trim();
      const txt = (b.textContent || '').trim();
      return /close|关闭|dismiss/i.test(aria) || /^[×✕✖x]?$/i.test(txt);
    });
    return closeBtn || btns[btns.length - 1];
  }

  function extractRiskText(riskBar, closeBtn = findRiskCloseButton(riskBar)) {
    if (!riskBar) return '';
    const parts = [];
    const walk = node => {
      if (!node) return;
      if (node.nodeType === 3) {
        if (node.nodeValue) parts.push(node.nodeValue);
        return;
      }
      if (node.nodeType !== 1) return;
      if (node === closeBtn || node.tagName === 'BUTTON' || node.tagName === 'SVG' || node.tagName === 'STYLE') return;
      const kids = node.childNodes;
      if (kids && kids.length) {
        for (const child of kids) walk(child);
      } else if (typeof node.textContent === 'string' && node.textContent) {
        parts.push(node.textContent);
      }
    };
    walk(riskBar);
    const joined = parts.join(' ').replace(/[\u200b\ue000-\uf8ff]/gu, '').replace(/\s+/g, ' ').trim();
    if (joined) return joined;
    return String(riskBar.textContent || '').replace(/[\u200b\ue000-\uf8ff]/gu, '').replace(/\s+/g, ' ').trim();
  }

  function isHiddenNativeEl(el) {
    if (!el) return true;
    if (el.hidden || el.getAttribute?.('hidden') != null) return true;
    if (el.closest?.('[hidden], [aria-hidden="true"]')) return true;
    if (el.style?.display === 'none' || el.style?.visibility === 'hidden') return true;
    try {
      const cs = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return true;
    } catch {}
    return false;
  }

  function syncRiskBanner(doc = document, active = true) {
    if (!doc?.querySelectorAll) return { mounted: false, reason: 'no-dom' };
    // Batch DOM reads before performing cleanup/injection writes.
    const movedEls = [...(doc.querySelectorAll('[data-xx-risk-moved]') || [])];
    const hostEls = [...(doc.querySelectorAll('[data-xx-risk-host]') || [])];
    const badgeEls = [...(doc.querySelectorAll('[data-xx-risk-badge]') || [])];
    const hdr24Els = [...(doc.querySelectorAll('[data-xx-header-24h="true"]') || [])];

    const cleanup = (keepRisk = null, keepHost = null, keepBadge = null) => {
      for (const el of movedEls) {
        if (el !== keepRisk) el.removeAttribute('data-xx-risk-moved');
      }
      for (const el of hostEls) {
        if (el !== keepHost) el.removeAttribute('data-xx-risk-host');
      }
      for (const el of badgeEls) {
        if (el !== keepBadge) el.remove();
      }
      for (const hdr of hdr24Els) {
        if (!keepHost || hdr.parentElement !== keepHost) {
          if (hdr.getAttribute?.('data-has-risk') !== 'false') hdr.setAttribute('data-has-risk', 'false');
        }
      }
    };

    if (!active) {
      cleanup();
      return { mounted: false, reason: 'disabled' };
    }

    const isHiddenNative = isHiddenNativeEl;

    const riskBars = [...doc.querySelectorAll('[data-sentry-component="RiskBar"]')];
    const riskBar = riskBars.find(el => !isHiddenNative(el) && extractRiskText(el, findRiskCloseButton(el))) || null;
    if (!riskBar) {
      cleanup();
      return { mounted: false, reason: 'no-risk' };
    }

    const closeBtn = findRiskCloseButton(riskBar);
    const riskText = extractRiskText(riskBar, closeBtn);
    if (!riskText) {
      cleanup();
      return { mounted: false, reason: 'empty-text' };
    }

    const hosts = [...doc.querySelectorAll('[data-sentry-component="BaseInfoBar"]')];
    const host = hosts.find(el => !isHiddenNative(el)) || hosts[0] || null;
    if (!host) {
      cleanup();
      return { mounted: false, reason: 'no-host' };
    }

    let badge = host.querySelector?.('[data-xx-risk-badge]') || null;
    const hdr24 = !badge ? (host.querySelector?.('[data-xx-header-24h="true"]') || null) : null;
    const curRiskMoved = riskBar.getAttribute?.('data-xx-risk-moved');
    const curRiskHost = host.getAttribute?.('data-xx-risk-host');
    if (!badge) {
      badge = doc.createElement('div');
      badge.setAttribute('data-xx-risk-badge', 'true');
      badge.setAttribute('role', 'status');
      badge.setAttribute('aria-live', 'polite');

      const iconEl = doc.createElement('span');
      iconEl.setAttribute('data-xx-risk-icon', 'true');
      iconEl.setAttribute('aria-hidden', 'true');
      iconEl.textContent = '⚠';

      const textEl = doc.createElement('span');
      textEl.setAttribute('data-xx-risk-text', 'true');

      const closeEl = doc.createElement('button');
      closeEl.type = 'button';
      closeEl.setAttribute('data-xx-risk-close', 'true');
      closeEl.setAttribute('aria-label', state.language === 'zh' ? '关闭风险提示' : 'Dismiss risk warning');
      closeEl.textContent = '×';
      closeEl.addEventListener('click', e => {
        e?.stopPropagation?.();
        e?.preventDefault?.();
        const liveRisk = [...(doc.querySelectorAll?.('[data-sentry-component="RiskBar"]') || [])]
          .find(el => !isHiddenNative(el)) || riskBar;
        const targetBtn = findRiskCloseButton(liveRisk);
        if (targetBtn) {
          if (typeof targetBtn.click === 'function') targetBtn.click();
          else if (typeof targetBtn.dispatchEvent === 'function' && typeof MouseEvent === 'function') {
            targetBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
          }
        }
      });

      badge.append(iconEl, textEl, closeEl);
      if (hdr24 && hdr24.parentElement === host) {
        host.insertBefore(badge, hdr24);
        if (hdr24.getAttribute?.('data-has-risk') !== 'true') hdr24.setAttribute('data-has-risk', 'true');
      } else {
        host.append(badge);
      }
    }

    const textEl = badge.querySelector?.('[data-xx-risk-text]');
    if (textEl && textEl.textContent !== riskText) textEl.textContent = riskText;
    if (badge.getAttribute?.('title') !== riskText) badge.setAttribute('title', riskText);

    const closeEl = badge.querySelector?.('[data-xx-risk-close]');
    if (closeEl) {
      const noBtn = !closeBtn;
      if (closeEl.hidden !== noBtn) closeEl.hidden = noBtn;
      const label = state.language === 'zh' ? '关闭风险提示' : 'Dismiss risk warning';
      if (closeEl.getAttribute?.('aria-label') !== label) closeEl.setAttribute('aria-label', label);
    }

    if (curRiskMoved !== 'true') {
      riskBar.setAttribute('data-xx-risk-moved', 'true');
    }
    if (curRiskHost !== 'true') {
      host.setAttribute('data-xx-risk-host', 'true');
    }
    cleanup(riskBar, host, badge);
    return { mounted: true, text: riskText, hasClose: Boolean(closeBtn), host, badge, riskBar };
  }

  function ensureRiskBanner() {
    const active = Boolean(state.allowed && state.mode !== 'gmgn');
    const res = syncRiskBanner(document, active);
    syncInfoBarWatchObserver();
    return res;
  }

  const UI_CHAIN_ALIASES = {
    solana: 'sol', bnb: 'bsc', ethereum: 'eth', arbitrum: 'arb', optimism: 'op',
    matic: 'polygon', avalanche: 'avax', trx: 'tron', berachain: 'bera', hype: 'hyperevm', okb: 'xlayer'
  };
  function normUiChainSlug(raw) {
    const s = String(raw || '').trim().toLowerCase();
    return UI_CHAIN_ALIASES[s] || s;
  }

  function parseTokenDetailRoute(pathnameRaw) {
    let pathname = String(pathnameRaw || (typeof location !== 'undefined' ? location.pathname : '') || '').trim();
    pathname = pathname.replace(/^(?:https?:\/\/[^/?#]+|\/\/[^/?#]+\.[^/?#]+)/i, '').split(/[?#]/)[0];
    pathname = pathname.replace(/^\/(?:zh(?:-(?:cn|tw|hk|hans|hant))?|en(?:-(?:us|gb))?|ja|ko|vi|ru|tr|es|fr|de|pt(?:-(?:br|pt))?|id|th)(?=\/)/i, '');
    const m = pathname.match(/^\/([a-z0-9_-]{2,16})\/token\/(?:[^/?#]+_)?([A-Za-z0-9]{2,64})/i);
    if (!m || /^(?:follow|monitor|watchlists|login|settings|trend|discover|trade|api|auth)$/i.test(m[1])) return null;
    const chain = normUiChainSlug(m[1]);
    const addr = m[2];
    const normAddr = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
    return { chain, addr, normAddr, key: chain + ':' + normAddr };
  }

  function parseUiFiniteNum(v) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return NaN;
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    const s = String(v).replace(/,/g, '').trim();
    if (!s) return NaN;
    const n = Number(s.endsWith('%') ? s.slice(0, -1).trim() : s);
    return Number.isFinite(n) ? n : NaN;
  }

  function extractUi24hPctNum(obj) {
    if (typeof obj === 'number') return Number.isFinite(obj) ? obj : NaN;
    if (!obj || typeof obj !== 'object') return NaN;
    const sources = [obj];
    for (const sub of ['token', 'base_token', 'baseToken', 'tokenInfo', 'token_info', 'stats', 'metrics', 'price', 'pool', 'market', 'market_info']) {
      if (obj[sub] && typeof obj[sub] === 'object' && !Array.isArray(obj[sub])) sources.push(obj[sub]);
    }
    for (const s of sources) {
      for (const cand of [
        s.num, s.pct24hNum, s['24h'], s.price_change_percent24h, s.price_change_24h_percent,
        s.price_change_percent_24h, s.priceChangePercent24h, s.price_change_24h, s.priceChange24h,
        s.price_change_percent, s.change24h, s.change_24h, s.pct_24h, s.price_24h_change,
        s.pct24h, s.pct, s.text, s.pctNums?.['24h'], s.pcts?.['24h'], s.metrics?.['24h']
      ]) {
        const n = parseUiFiniteNum(cand);
        if (Number.isFinite(n)) return n;
      }
      const rawCurP = (s.price && typeof s.price === 'object') ? (s.price.price ?? s.price.usd_price ?? s.price.price_usd) : (s.price ?? s.usd_price ?? s.price_usd);
      const curP = parseUiFiniteNum(rawCurP);
      const p24 = parseUiFiniteNum(s.price_24h ?? s.price24h);
      if (Number.isFinite(curP) && curP > 0 && Number.isFinite(p24) && p24 > 0) {
        const delta = ((curP - p24) / p24) * 100;
        if (Number.isFinite(delta)) return delta;
      }
    }
    return NaN;
  }

  function formatUi24hPct(num) {
    if (!Number.isFinite(num)) return null;
    const rounded = Math.round(num * 100) / 100;
    if (Math.abs(rounded) < 0.005) {
      return { num: 0, text: '0.00%', tone: 'flat' };
    }
    return {
      num: rounded,
      text: (rounded > 0 ? '+' : '-') + Math.abs(rounded).toFixed(2) + '%',
      tone: rounded > 0 ? 'up' : 'down'
    };
  }

  function lookupStorageMetrics24h(store, route) {
    if (!store || typeof store.getItem !== 'function') return NaN;
    try {
      const raw = store.getItem('xxsb_tok_metrics_v1');
      if (!raw) return NaN;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return NaN;
      const direct = parsed[route.key] || parsed['*:' + route.normAddr];
      if (direct !== undefined) {
        const n = extractUi24hPctNum(direct);
        if (Number.isFinite(n)) return n;
      }
      const suffix = ':' + route.normAddr;
      for (const [k, v] of Object.entries(parsed)) {
        if (k === route.normAddr || k.endsWith(suffix)) {
          const n = extractUi24hPctNum(v);
          if (Number.isFinite(n)) return n;
        }
      }
    } catch {}
    return NaN;
  }

  const headerTap24hMap = new Map();
  const header24hFetchCooldown = new Map();
  const header24hFetchInFlight = new Set();

  function rememberHeaderTap24h(chain, addr, pctNum, persistSession = true) {
    const cleanAddr = String(addr || '').trim();
    if (!cleanAddr || !Number.isFinite(pctNum)) return false;
    const normAddr = /^0x/i.test(cleanAddr) ? cleanAddr.toLowerCase() : cleanAddr;
    const normCh = String(chain || '').trim().toLowerCase();
    const key = (normCh && normCh !== 'all') ? (normCh + ':' + normAddr) : ('*:' + normAddr);
    const val = Math.round(pctNum * 10000) / 10000;
    const prev = headerTap24hMap.get(key);
    headerTap24hMap.set(key, val);
    headerTap24hMap.set('*:' + normAddr, val);
    if (headerTap24hMap.size > 320) {
      const oldest = headerTap24hMap.keys().next().value;
      if (oldest) headerTap24hMap.delete(oldest);
    }
    if (persistSession && typeof sessionStorage !== 'undefined' && typeof sessionStorage.setItem === 'function') {
      try {
        let map = JSON.parse(sessionStorage.getItem('xxsb_tok_metrics_v1') || '{}');
        if (!map || typeof map !== 'object' || Array.isArray(map)) map = {};
        const prevRec = (map[key] && typeof map[key] === 'object') ? map[key] : {};
        if (prevRec['24h'] !== val) {
          map[key] = { ...prevRec, '24h': val };
          const entries = Object.entries(map);
          if (entries.length > 260) map = Object.fromEntries(entries.slice(-260));
          sessionStorage.setItem('xxsb_tok_metrics_v1', JSON.stringify(map));
          if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
            try { window.dispatchEvent(new CustomEvent('xxsb:tok-metrics-updated', { detail: { keys: [key], ts: Date.now() } })); } catch {}
          }
        }
      } catch {}
    }
    return prev !== val;
  }

  function ingestGmgnTapPayload(body, chainHint = '', targetAddr = '') {
    if (!body || typeof body !== 'object') return false;
    const normTarget = targetAddr ? (/^0x/i.test(targetAddr) ? targetAddr.toLowerCase() : targetAddr) : '';
    let matched = false;
    const seen = new Set();
    const stack = [body];
    let steps = 0;
    while (stack.length && steps++ < 500) {
      const node = stack.pop();
      if (!node || typeof node !== 'object' || seen.has(node)) continue;
      seen.add(node);
      if (Array.isArray(node)) {
        for (let i = node.length - 1; i >= 0 && i >= node.length - 120; i--) stack.push(node[i]);
        continue;
      }
      const rawAddr = String(
        node.address || node.token_address || node.base_address || node.addr || node.mint
        || node.token?.address || node.base_token?.address || ''
      ).trim();
      const addr = rawAddr || ((node === body || node === body.data) && targetAddr ? targetAddr : '');
      if (addr) {
        const normA = /^0x/i.test(addr) ? addr.toLowerCase() : addr;
        const pct = extractUi24hPctNum(node);
        if (Number.isFinite(pct)) {
          const ch = String(node.chain || node.token?.chain || node.base_token?.chain || chainHint || '').trim().toLowerCase();
          rememberHeaderTap24h(ch, addr, pct, !normTarget || normA === normTarget);
          if (!normTarget || normA === normTarget) matched = true;
        }
      }
      for (const k of ['data', 'token', 'token_info', 'base_info', 'baseInfo', 'base_token', 'rank', 'tokens', 'list', 'items', 'rows', 'cards', 'trades', 'result']) {
        if (node[k] && typeof node[k] === 'object') stack.push(node[k]);
      }
    }
    return matched;
  }

  function buildGmgnCommonQueryParams() {
    try {
      const entries = typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function'
        ? performance.getEntriesByType('resource')
        : [];
      for (let i = (entries?.length || 0) - 1; i >= 0; i--) {
        const name = String(entries[i]?.name || '');
        if (!name.includes('gmgn.ai/') || !name.includes('device_id=')) continue;
        const u = new URL(name);
        const sp = new URLSearchParams();
        for (const k of ['device_id', 'fp_did', 'client_id', 'from_app', 'app_ver', 'tz_name', 'tz_offset', 'app_lang', 'os']) {
          const v = u.searchParams.get(k);
          if (v) sp.set(k, v);
        }
        const qs = sp.toString();
        if (qs) return qs;
      }
    } catch {}
    return '';
  }

  function scheduleHeaderToken24hFetch(route) {
    if (!route || typeof fetch !== 'function' || isHidden()) return;
    if (header24hFetchInFlight.has(route.key)) return;
    const now = Date.now();
    if (now - (header24hFetchCooldown.get(route.key) || 0) < 15000) return;
    header24hFetchCooldown.set(route.key, now);
    header24hFetchInFlight.add(route.key);

    const commonQs = buildGmgnCommonQueryParams();
    const qsSuffix = commonQs ? ('?' + commonQs) : '';
    const chEnc = encodeURIComponent(route.chain);
    const addrEnc = encodeURIComponent(route.addr);

    const tryGetJson = async url => {
      try {
        const res = await fetch(url, {
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'application/json' }
        });
        if (!res || !res.ok) return false;
        const json = await res.json();
        if (!json || typeof json !== 'object') return false;
        if ('code' in json && Number(json.code) !== 0) return false;
        return ingestGmgnTapPayload(json, route.chain, route.addr);
      } catch {
        return false;
      }
    };

    Promise.resolve().then(async () => {
      try {
        let hit = await tryGetJson(`/api/v1/token_stat/${chEnc}/${addrEnc}${qsSuffix}`);
        if (!hit) {
          hit = await tryGetJson(`/defi/quotation/v1/tokens/${chEnc}/${addrEnc}${qsSuffix}`);
        }
        if (!hit) {
          try {
            const res = await fetch(`/api/v1/mutil_window_token_info${qsSuffix}`, {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({ chain: route.chain, addresses: [route.addr] })
            });
            if (res && res.ok) {
              const json = await res.json();
              if (json && typeof json === 'object' && (!('code' in json) || Number(json.code) === 0)) {
                hit = ingestGmgnTapPayload(json, route.chain, route.addr);
              }
            }
          } catch {}
        }
        if (hit && !isHidden()) ensureHeaderToken24h();
      } finally {
        header24hFetchInFlight.delete(route.key);
      }
    });
  }

  function resolveHeaderToken24h(doc, route) {
    if (!route) return null;
    try {
      const helperRes = globalThis.xxSidebarHelpers?.getToken24hPct?.(route.chain, route.addr);
      const hn = extractUi24hPctNum(helperRes);
      if (Number.isFinite(hn)) return formatUi24hPct(hn);
    } catch {}

    const tapHit = headerTap24hMap.get(route.key) ?? headerTap24hMap.get('*:' + route.normAddr);
    if (Number.isFinite(tapHit)) return formatUi24hPct(tapHit);

    const winView = doc?.defaultView || (typeof window !== 'undefined' ? window : null);
    for (const store of [
      typeof localStorage !== 'undefined' ? localStorage : null,
      winView?.localStorage,
      typeof sessionStorage !== 'undefined' ? sessionStorage : null,
      winView?.sessionStorage
    ]) {
      const sn = lookupStorageMetrics24h(store, route);
      if (Number.isFinite(sn)) return formatUi24hPct(sn);
    }

    if (doc?.querySelectorAll) {
      for (const el of doc.querySelectorAll('[data-xx-metrics]') || []) {
        if (el.closest?.('[data-xxsb-dock]')) continue;
        const mKey = el.getAttribute?.('data-xx-metrics-key') || '';
        if (mKey && mKey !== route.key && mKey !== '*:' + route.normAddr) continue;
        const link = el.matches?.('a[href*="/token/"]') ? el : el.querySelector?.('a[href*="/token/"]');
        if (link) {
          const r = parseTokenDetailRoute(link.getAttribute?.('href') || '');
          if (r && r.normAddr !== route.normAddr) continue;
        }
        const raw = el.getAttribute?.('data-xx-metrics') || el.dataset?.xxMetrics || '';
        if (!raw) continue;
        try {
          const dn = extractUi24hPctNum(JSON.parse(raw));
          if (Number.isFinite(dn)) return formatUi24hPct(dn);
        } catch {}
      }
    }
    return null;
  }

  let lastHeaderMetricsSyncReqAt = 0;

  function syncHeaderToken24h(doc = document, activeOpt) {
    if (!doc?.querySelectorAll) return { mounted: false, reason: 'no-dom' };
    // Batch DOM reads before any remove/insert writes.
    const existingHosts = [...(doc.querySelectorAll('[data-xx-24h-host]') || [])];
    const existingBadges = [...(doc.querySelectorAll('[data-xx-header-24h]') || [])];
    const cleanup = (keepHost = null, keepEl = null) => {
      for (const el of existingHosts) {
        if (el !== keepHost) el.removeAttribute('data-xx-24h-host');
      }
      for (const el of existingBadges) {
        if (el !== keepEl) el.remove();
      }
    };

    const enabled = activeOpt !== undefined
      ? Boolean(activeOpt)
      : Boolean(!isSiteDisabled() && state.allowed && state.mode !== 'gmgn' && state.opts?.headerToken24h !== false);
    if (!enabled) {
      cleanup();
      return { mounted: false, reason: 'disabled' };
    }

    const route = parseTokenDetailRoute(doc?.location?.pathname);
    if (!route) {
      cleanup();
      return { mounted: false, reason: 'off-token' };
    }

    const isHiddenNative = isHiddenNativeEl;
    const hosts = [...(doc.querySelectorAll('[data-sentry-component="BaseInfoBar"]') || [])];
    const host = hosts.find(el => !isHiddenNative(el)) || hosts[0] || null;
    if (!host) {
      cleanup();
      return { mounted: false, reason: 'no-host' };
    }

    const fmt = resolveHeaderToken24h(doc, route);
    if (!fmt) {
      cleanup();
      const now = Date.now();
      if (doc === document && now - lastHeaderMetricsSyncReqAt >= 1800 && root?.dataset) {
        lastHeaderMetricsSyncReqAt = now;
        root.dataset.xxyySyncMetrics = String(now);
      }
      if (doc === document) scheduleHeaderToken24hFetch(route);
      return { mounted: false, reason: 'no-metric' };
    }

    let badge = host.querySelector?.('[data-xx-header-24h="true"]') || null;
    const hasRisk = Boolean(host.querySelector?.('[data-xx-risk-badge]') || host.getAttribute?.('data-xx-risk-host') === 'true');
    const hostKids = host.children;
    const hostLast = hostKids ? hostKids[hostKids.length - 1] : host.lastElementChild;
    const curHostAttr = host.getAttribute?.('data-xx-24h-host');
    const valEl = badge?.querySelector?.('[data-xx-24h-val]') || badge;
    const curValText = valEl ? valEl.textContent : null;
    const curTone = badge?.getAttribute?.('data-tone');
    const curHasRisk = badge?.getAttribute?.('data-has-risk');
    const curAria = badge?.getAttribute?.('aria-label');
    const curTitle = badge?.getAttribute?.('title');

    if (!badge) {
      badge = doc.createElement('div');
      badge.setAttribute('data-xx-header-24h', 'true');
      badge.setAttribute('role', 'status');
      const lbl = doc.createElement('span');
      lbl.setAttribute('data-xx-24h-lbl', 'true');
      lbl.textContent = '24h';
      const val = doc.createElement('span');
      val.setAttribute('data-xx-24h-val', 'true');
      badge.append(lbl, val);
      host.append(badge);
    }

    const writeValEl = badge.querySelector?.('[data-xx-24h-val]') || badge;
    if (writeValEl && curValText !== fmt.text) writeValEl.textContent = fmt.text;
    if (curTone !== fmt.tone) badge.setAttribute('data-tone', fmt.tone);
    if (curHasRisk !== String(hasRisk)) badge.setAttribute('data-has-risk', String(hasRisk));
    const aria = (state.language === 'zh' ? '24小时涨跌幅 ' : '24h change ') + fmt.text;
    if (curAria !== aria) badge.setAttribute('aria-label', aria);
    if (curTitle !== aria) badge.setAttribute('title', aria);
    if (curHostAttr !== 'true') host.setAttribute('data-xx-24h-host', 'true');
    if (hostLast !== badge) host.append(badge);

    cleanup(host, badge);
    return { mounted: true, text: fmt.text, tone: fmt.tone, host, badge };
  }

  function ensureHeaderToken24h() {
    const active = Boolean(!isSiteDisabled() && state.allowed && state.mode !== 'gmgn' && state.opts?.headerToken24h !== false);
    return syncHeaderToken24h(document, active);
  }

  function syncInfoBarWatchObserver() {
    const active = Boolean(!isSiteDisabled() && state.allowed && state.mode !== 'gmgn');
    if (active && typeof MutationObserver !== 'undefined' && root && !riskWatchMut) {
      riskWatchMut = new MutationObserver(records => {
        if (isHidden() || isSiteDisabled() || !state.allowed || state.mode === 'gmgn') return;
        const relevant = !Array.isArray(records) || records.length === 0 || records.some(r => !isOwnMutRecord(r));
        if (!relevant || riskSyncTimer) return;
        riskSyncTimer = setTimeout(() => {
          riskSyncTimer = 0;
          if (isHidden() || isSiteDisabled() || !state.allowed || state.mode === 'gmgn') return;
          const run = () => {
            riskSyncRaf = 0;
            if (!isHidden() && !isSiteDisabled() && state.allowed && state.mode !== 'gmgn') {
              syncRiskBanner(document, true);
              ensureHeaderToken24h();
            }
          };
          if (typeof requestAnimationFrame === 'function') {
            if (!riskSyncRaf) riskSyncRaf = requestAnimationFrame(run);
          } else {
            run();
          }
        }, 30);
      });
      riskWatchMut.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-xx-metrics'] });
    } else if (!active) {
      if (riskWatchMut) {
        riskWatchMut.disconnect();
        riskWatchMut = null;
      }
      if (riskSyncTimer) {
        clearTimeout(riskSyncTimer);
        riskSyncTimer = 0;
      }
      if (riskSyncRaf && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(riskSyncRaf);
      }
      riskSyncRaf = 0;
    }
  }

  globalThis.xxUiHelpers = {
    findRiskCloseButton,
    extractRiskText,
    syncRiskBanner,
    syncHeaderToken24h
  };

  function statusTone() {
    if (state.mode === 'gmgn') return 'off';
    if (!state.allowed || state.mode === 'mixed') return 'warn';
    return 'on';
  }

  function triggerPreset() {
    root.dataset.xxyyTriggerPreset = String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6);
    setTimeout(syncChartStateUI, 90);
  }

  function findChartFrame() {
    return document.querySelector('iframe[data-xx-chart="xxyy"]')
      || document.querySelector('iframe[id^="tradingview_"], iframe[title="Financial Chart"], iframe[src*="tradingview"]');
  }

  function syncChartStateUI() {
    const f = findChartFrame();
    const hasChart = Boolean(f && f.dataset.xxChart === 'xxyy');
    const presetActive = f?.dataset.xxPresetActive === 'true';
    if (chartBarRefs) {
      setAttr(chartBarRefs.preset, 'aria-pressed', presetActive);
      setAttr(chartBarRefs.marks, 'aria-pressed', Boolean(state.opts.chartMarks));
    }
    if (popoverBox) {
      const btn = popoverBox.querySelector('[data-action="preset1m"]');
      if (btn) {
        if (btn.disabled !== !hasChart) btn.disabled = !hasChart;
        setAttr(btn, 'aria-pressed', presetActive);
      }
    }
  }

  function ensureTrigger() {
    if (isSiteDisabled()) return;
    let header = null;
    let targetParent = root;
    if (
      cachedTriggerHeader
      && cachedTriggerHeader !== rejectedHeader
      && cachedTriggerHeader.isConnected
      && cachedTriggerParent?.isConnected
    ) {
      header = cachedTriggerHeader;
      targetParent = cachedTriggerParent;
    } else {
      for (const h of document.querySelectorAll('header')) {
        if (h === rejectedHeader) continue;
        const r = h.getBoundingClientRect();
        if (r.height >= 24 && r.width >= 200) { header = h; break; }
      }
      targetParent = header
        ? (header.lastElementChild && getComputedStyle(header.lastElementChild).display.includes('flex')
          ? header.lastElementChild
          : header)
        : root;
      cachedTriggerHeader = header;
      cachedTriggerParent = header ? targetParent : null;
    }
    const wantFloating = !header;

    if (!triggerHost) {
      triggerHost = document.createElement('div');
      triggerHost.setAttribute('data-xxyy-trigger', '');
      const shadow = triggerHost.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = `
        :host{display:inline-flex;align-items:center;flex:none;line-height:normal;font-family:${FONT_UI};z-index:2147483640}
        .pill{display:inline-flex;align-items:center;height:26px;padding:2px;gap:2px;border-radius:9px;background:linear-gradient(180deg,rgba(36,38,48,.82),rgba(19,20,25,.88));border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 14px rgba(0,0,0,.42);backdrop-filter:blur(18px) saturate(170%);-webkit-backdrop-filter:blur(18px) saturate(170%);user-select:none}
        .pill[data-floating="true"]{cursor:grab;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 10px 28px rgba(0,0,0,.6);border-color:rgba(255,255,255,.18)}
        button{appearance:none;border:0;border-radius:6px;height:20px;display:inline-flex;align-items:center;gap:5px;padding:0 7px;background:transparent;color:#fdfbfc;font:600 11px/1 ${FONT_UI};cursor:pointer;white-space:nowrap;transition:background .15s ease}
        button:hover{background:rgba(255,255,255,.09)}
        button:focus-visible{outline:2px solid #568afa;outline-offset:1px}
        .dot{width:7px;height:7px;border-radius:50%;flex:none;background:#6e7180}
        .pill[data-tone="on"] .dot{background:#25ad75;box-shadow:0 0 6px rgba(37,173,117,.65)}
        .pill[data-tone="warn"] .dot{background:#f0b95d}
        .caret{font-size:9px;color:#8d8f9e;margin-left:1px}
        .swap{padding:0 6px;color:#a5a7b1;border-left:1px solid rgba(255,255,255,.1);border-radius:0 6px 6px 0;font-size:11px}
        .swap[data-active="false"]{color:#8d8f9e}
      `;
      const pill = document.createElement('div');
      pill.className = 'pill';
      const mainBtn = document.createElement('button');
      mainBtn.type = 'button';
      mainBtn.innerHTML = '<i class="dot" aria-hidden="true"></i><span class="txt">XXYY</span><span class="caret" aria-hidden="true">▾</span>';
      const swapBtn = document.createElement('button');
      swapBtn.type = 'button';
      swapBtn.className = 'swap';
      swapBtn.textContent = '⇄';
      pill.append(mainBtn, swapBtn);
      shadow.append(style, pill);

      let dragging = false, moved = false, startY = 0, startBottom = floatBottom;
      pill.addEventListener('pointerdown', e => {
        if (!floatingMode || e.button !== 0) return;
        dragging = true; moved = false; startY = e.clientY; startBottom = floatBottom;
        pill.setPointerCapture?.(e.pointerId);
      });
      pill.addEventListener('pointermove', e => {
        if (!dragging) return;
        const dy = startY - e.clientY;
        if (Math.abs(dy) > 4) moved = true;
        if (moved) {
          floatBottom = Math.max(12, Math.min(window.innerHeight - 48, startBottom + dy));
          triggerHost.style.bottom = floatBottom + 'px';
        }
      });
      pill.addEventListener('pointerup', () => { dragging = false; });

      mainBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (moved) { moved = false; return; }
        if (e.isTrusted) togglePopover(triggerHost);
      });
      swapBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (moved) { moved = false; return; }
        if (e.isTrusted) globalThis.xxPrefs?.mode(state.mode === 'gmgn' ? 'xxyy' : 'gmgn');
      });

      triggerRefs = { pill, mainBtn, swapBtn, txt: mainBtn.querySelector('.txt') };
    }

    if (floatingMode !== wantFloating || triggerHost.parentElement !== targetParent) {
      floatingMode = wantFloating;
      if (wantFloating) {
        triggerHost.style.cssText = `position:fixed;right:16px;bottom:${floatBottom}px;z-index:2147483646;display:inline-flex`;
        if (triggerHost.parentElement !== root) root.append(triggerHost);
      } else {
        triggerHost.style.cssText = 'position:static;display:inline-flex;align-items:center;flex:none;margin-inline:4px;z-index:auto';
        if (targetParent === header.lastElementChild) targetParent.insertBefore(triggerHost, targetParent.firstElementChild);
        else targetParent.append(triggerHost);
        const tr = triggerHost.getBoundingClientRect();
        const vis = getComputedStyle(triggerHost).visibility !== 'hidden';
        if (!vis || tr.width < 36 || tr.height < 16 || tr.top < -2 || tr.right > window.innerWidth + 8) {
          rejectedHeader = header;
          cachedTriggerHeader = null;
          cachedTriggerParent = null;
          floatingMode = true;
          triggerHost.style.cssText = `position:fixed;right:16px;bottom:${floatBottom}px;z-index:2147483646;display:inline-flex`;
          root.append(triggerHost);
        }
      }
      triggerRefs.pill.dataset.floating = String(floatingMode);
    }

    const c = t();
    const tone = statusTone();
    if (triggerRefs.pill.dataset.tone !== tone) triggerRefs.pill.dataset.tone = tone;
    setText(triggerRefs.txt, state.mode === 'gmgn' ? c.shortOff : c.shortOn);
    if (triggerRefs.mainBtn.title !== c.openTip) triggerRefs.mainBtn.title = c.openTip;
    setAttr(triggerRefs.mainBtn, 'aria-expanded', popoverOpen);
    if (triggerRefs.swapBtn.title !== c.toggleTip) triggerRefs.swapBtn.title = c.toggleTip;
    setAttr(triggerRefs.swapBtn, 'aria-label', c.toggleTip);
    const activeStr = String(state.mode !== 'gmgn');
    if (triggerRefs.swapBtn.dataset.active !== activeStr) triggerRefs.swapBtn.dataset.active = activeStr;
  }

  function ensureFooter() {
    const footer = document.querySelector('footer:has(> .overflow-x-auto)')
      || document.querySelector('footer:has(> div > [data-sentry-component="FinalsFooterContent"])');
    if (!footer) return;

    if (!footerHost) {
      footerHost = document.createElement('div');
      footerHost.setAttribute('data-xxyy-switch', '');
      footerHost.style.cssText = 'display:flex;align-items:center;align-self:center;flex:none;line-height:normal';
      const shadow = footerHost.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = `
        :host{color-scheme:light dark;font-family:${FONT_UI}}
        div{display:flex;align-items:center;padding:2px;gap:1px;border:1px solid #43444d;border-radius:4px;background:#17171a}
        button{appearance:none;box-sizing:border-box;cursor:pointer;font:600 10px/16px ${FONT_UI};padding:0 5px;border:0;border-radius:2px;color:#aaacb8;background:transparent}
        button:hover{color:#fff}
        button[aria-pressed=true]{background:#37383f;color:#fff}
        button.gear{border-left:1px solid #2e2f36;margin-left:1px;padding:0 5px}
        button:focus-visible{outline:2px solid #91adff;outline-offset:1px}
      `;
      const group = document.createElement('div');
      group.setAttribute('role', 'group');
      const btns = {};
      for (const key of ['xxyy', 'gmgn']) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = key.toUpperCase();
        b.dataset.mode = key;
        b.addEventListener('click', e => {
          e.stopPropagation();
          if (e.isTrusted && key !== state.mode) globalThis.xxPrefs?.mode(key);
        });
        group.append(b);
        btns[key] = b;
      }
      const gear = document.createElement('button');
      gear.type = 'button';
      gear.className = 'gear';
      gear.textContent = '⚙';
      gear.addEventListener('click', e => {
        e.stopPropagation();
        if (e.isTrusted) togglePopover(footerHost);
      });
      group.append(gear);
      shadow.append(style, group);
      footerRefs = { group, btns, gear };
    }

    if (!footerHost.isConnected || footerHost.parentElement !== footer) {
      footer.insertBefore(footerHost, footer.lastElementChild);
    }

    const c = t();
    setAttr(footerRefs.group, 'aria-label', state.language === 'zh' ? '工作台外观' : 'Workspace appearance');
    setAttr(footerRefs.btns.xxyy, 'aria-pressed', state.mode === 'xxyy' || state.mode === 'mixed');
    if (footerRefs.btns.xxyy.title !== c.xxyy) footerRefs.btns.xxyy.title = c.xxyy;
    setAttr(footerRefs.btns.gmgn, 'aria-pressed', state.mode === 'gmgn');
    if (footerRefs.btns.gmgn.title !== c.gmgn) footerRefs.btns.gmgn.title = c.gmgn;
    if (footerRefs.gear.title !== c.openTip) footerRefs.gear.title = c.openTip;
    setAttr(footerRefs.gear, 'aria-label', c.openTip);
    setAttr(footerRefs.gear, 'aria-pressed', popoverOpen);
  }

  function ensureChartBar() {
    const show = Boolean(!isSiteDisabled() && state.allowed && state.parts.chart === 'xxyy');
    const f = show ? findChartFrame() : null;
    const parent = f?.parentElement;
    const box = (show && f && parent) ? f.getBoundingClientRect() : null;
    let parentPositioned = false;
    if (box && box.width >= 260 && box.height >= 160) {
      if (verifiedChartParent === parent) {
        parentPositioned = true;
      } else {
        parentPositioned = getComputedStyle(parent).position !== 'static';
        if (parentPositioned) verifiedChartParent = parent;
      }
    }
    const canMount = Boolean(parentPositioned);

    if (!canMount) {
      chartBarHost?.remove();
      chartWatchMut?.disconnect();
      chartWatchMut = null;
      chartFrameRef = null;
      verifiedChartParent = null;
      return;
    }

    if (!chartBarHost) {
      chartBarHost = document.createElement('div');
      chartBarHost.setAttribute('data-xxyy-chart-bar', '');
      chartBarHost.style.cssText = 'position:absolute;right:58px;top:6px;z-index:6;pointer-events:auto';
      const shadow = chartBarHost.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = `
        .bar{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:linear-gradient(180deg,rgba(32,34,42,.78),rgba(17,18,22,.84));border:1px solid rgba(255,255,255,.11);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 6px 18px rgba(0,0,0,.42);backdrop-filter:blur(18px) saturate(170%);-webkit-backdrop-filter:blur(18px) saturate(170%);font-family:${FONT_UI}}
        button{appearance:none;border:0;border-radius:5px;height:20px;padding:0 6px;background:transparent;color:#a5a7b1;font:600 11px/1 ${FONT_UI};cursor:pointer;white-space:nowrap;transition:background .15s ease,color .15s ease}
        button:hover{background:rgba(255,255,255,.09);color:#fdfbfc}
        button[aria-pressed=true]{background:rgba(255,255,255,.15);box-shadow:inset 0 1px 0 rgba(255,255,255,.14);color:#fdfbfc}
        button:focus-visible{outline:2px solid #568afa;outline-offset:1px}
      `;
      const bar = document.createElement('div');
      bar.className = 'bar';
      const preset = document.createElement('button');
      preset.type = 'button';
      const marks = document.createElement('button');
      marks.type = 'button';
      const gear = document.createElement('button');
      gear.type = 'button';
      gear.textContent = '⚙';
      bar.append(preset, marks, gear);
      shadow.append(style, bar);

      preset.addEventListener('click', e => {
        e.stopPropagation();
        if (e.isTrusted) triggerPreset();
      });
      marks.addEventListener('click', e => {
        e.stopPropagation();
        if (e.isTrusted) globalThis.xxPrefs?.opt('chartMarks', !state.opts.chartMarks);
      });
      gear.addEventListener('click', e => {
        e.stopPropagation();
        if (e.isTrusted) togglePopover(chartBarHost);
      });
      chartBarRefs = { preset, marks, gear };
    }

    if (chartBarHost.parentElement !== parent) {
      parent.append(chartBarHost);
    }

    if (chartFrameRef !== f) {
      chartFrameRef = f;
      chartWatchMut?.disconnect();
      chartWatchMut = new MutationObserver(syncChartStateUI);
      chartWatchMut.observe(f, { attributes: true, attributeFilter: ['data-xx-chart', 'data-xx-preset-active'] });
    }

    const c = t();
    setText(chartBarRefs.preset, c.preset1m);
    if (chartBarRefs.preset.title !== c.presetTip) chartBarRefs.preset.title = c.presetTip;
    setText(chartBarRefs.marks, c.marksShort);
    if (chartBarRefs.marks.title !== c.marksTip) chartBarRefs.marks.title = c.marksTip;
    if (chartBarRefs.gear.title !== c.openTip) chartBarRefs.gear.title = c.openTip;
    syncChartStateUI();
  }

  function buildPopover() {
    if (popoverHost) return;
    popoverHost = document.createElement('div');
    popoverHost.setAttribute('data-xxyy-popover-host', '');
    popoverHost.style.cssText = 'position:fixed;inset:0;z-index:2147483645;pointer-events:none;display:none';
    const shadow = popoverHost.attachShadow({ mode: 'open' });
    popoverShadow = shadow;
    const style = document.createElement('style');
    style.textContent = `
      *{box-sizing:border-box}
      .panel{position:fixed;width:308px;max-height:calc(100vh - 16px);overflow:auto;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.16) transparent;pointer-events:auto;background:linear-gradient(180deg,rgba(30,32,40,.84),rgba(16,17,22,.9));color:#fdfbfc;border:1px solid rgba(255,255,255,.12);border-radius:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 20px 52px rgba(0,0,0,.7);backdrop-filter:blur(18px) saturate(170%);-webkit-backdrop-filter:blur(18px) saturate(170%);padding:12px;font:12px/1.45 ${FONT_UI}}
      .panel::-webkit-scrollbar{width:5px;height:5px}
      .panel::-webkit-scrollbar-track{background:transparent}
      .panel::-webkit-scrollbar-thumb{background:rgba(255,255,255,.16);border-radius:999px}
      .panel::-webkit-scrollbar-thumb:hover{background:rgba(255,255,255,.28)}
      .head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,.08)}
      .brand{display:flex;align-items:center;gap:6px;font-weight:700;font-size:12px;letter-spacing:.04em;color:#fdfbfc}
      .ver{font-weight:500;color:#8d8f9e;font-size:11px;font-family:${FONT_MONO}}
      .head-actions{display:flex;align-items:center;gap:6px}
      button{appearance:none;border:0;border-radius:6px;font:inherit;cursor:pointer;color:inherit;background:transparent;transition:background .15s ease,border-color .15s ease,color .15s ease}
      button:focus-visible{outline:2px solid #568afa;outline-offset:1px}
      .ghost{border:1px solid rgba(255,255,255,.1);padding:2px 7px;color:#ccced6;font-size:11px;line-height:18px;background:rgba(255,255,255,.03)}
      .ghost:hover{background:rgba(255,255,255,.1);color:#fff}
      .warn{margin-top:9px;padding:7px 9px;border-radius:8px;background:rgba(240,185,93,.12);border:1px solid rgba(240,185,93,.42);color:#f5ce82;font-size:11px;line-height:1.4;display:flex;align-items:center;justify-content:space-between;gap:8px}
      .warn button{flex:none;padding:2px 7px;border:1px solid rgba(240,185,93,.55);border-radius:5px;background:rgba(240,185,93,.18);color:#ffe4a8;font-size:11px;font-weight:600}
      .warn button:hover{background:rgba(240,185,93,.3)}
      .diag{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:9px;padding:5px 8px;border-radius:8px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);font-size:11px;color:#8d8f9e}
      .diag-item{display:inline-flex;align-items:center;gap:2px}
      .diag-item[data-ok="yes"] i{color:#25ad75;font-style:normal;font-weight:700}
      .diag-item[data-ok="no"] i{color:#8d8f9e;font-style:normal}
      .master{display:flex;gap:4px;padding:3px;margin-top:10px;border-radius:9px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08);box-shadow:inset 0 1px 2px rgba(0,0,0,.35)}
      .master button{flex:1;padding:6px 0;color:#8d8f9e;font-weight:600;border-radius:6px}
      .master button[aria-pressed=true]{background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,.08));box-shadow:inset 0 1px 0 rgba(255,255,255,.16);color:#fff}
      .rows{margin-top:10px;border-top:1px solid rgba(255,255,255,.08)}
      .mod{padding:7px 0;border-bottom:1px solid rgba(255,255,255,.06)}
      .mod-main{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .mod-name{font-size:12px;font-weight:500;color:#fdfbfc}
      .seg{display:flex;gap:2px;padding:2px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08);border-radius:7px;width:108px;flex:none}
      .seg button{flex:1;padding:2px 0;font-size:11px;font-weight:600;color:#8d8f9e;border-radius:5px}
      .seg button[aria-pressed=true]{background:rgba(255,255,255,.15);box-shadow:inset 0 1px 0 rgba(255,255,255,.14);color:#fff}
      .chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
      .chip{padding:2px 7px;border-radius:6px;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.04);color:#8d8f9e;font-size:11px;line-height:17px}
      .chip:hover:not(:disabled){border-color:rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:#fdfbfc}
      .chip[aria-pressed=true]{background:rgba(86,138,250,.22);border-color:rgba(116,162,255,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.14);color:#dce6ff;font-weight:600}
      .chip:disabled{opacity:.42;cursor:not-allowed}
      .col-widths{display:flex;flex-direction:column;gap:5px;margin-top:7px;padding-top:6px;border-top:1px dashed rgba(255,255,255,.08)}
      .col-widths[data-disabled="true"]{opacity:.52}
      .col-width-row{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:22px}
      .col-width-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#a5a7b1}
      .col-width-ctrl{display:inline-flex;align-items:center;gap:4px;flex:none}
      .col-width-range{width:82px;height:14px;margin:0;accent-color:#568afa;cursor:pointer}
      .col-width-range:disabled{cursor:not-allowed}
      .col-width-num{width:44px;height:20px;padding:0 4px;border-radius:4px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.32);color:#fdfbfc;font:500 11px/18px ${FONT_MONO};text-align:right;font-variant-numeric:tabular-nums}
      .col-width-num:focus-visible{outline:none;border-color:#568afa}
      .col-width-num:disabled{opacity:.55;cursor:not-allowed}
      .col-width-num::-webkit-outer-spin-button,.col-width-num::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
      .col-width-unit{font-size:10px;color:#7c7f8e;font-family:${FONT_MONO}}
      .col-width-reset{width:18px;height:18px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#8d8f9e;font-size:11px;line-height:1}
      .col-width-reset:hover:not(:disabled){border-color:rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fdfbfc}
      .col-width-reset:disabled{opacity:.42;cursor:not-allowed}
      .col-bgs{display:flex;flex-direction:column;gap:6px;margin-top:7px;padding-top:6px;border-top:1px dashed rgba(255,255,255,.08)}
      .col-bgs[data-disabled="true"]{opacity:.52}
      .col-bg-row{display:flex;flex-direction:column;gap:4px}
      .col-bg-head{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:18px}
      .col-bg-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#a5a7b1}
      .col-bg-hex{flex:none;padding:0 5px;border-radius:4px;border:1px solid rgba(255,255,255,.1);background:rgba(0,0,0,.32);color:#8d8f9e;font:500 10px/16px ${FONT_MONO};letter-spacing:.02em}
      .col-bg-hex[data-custom="true"]{color:#dce6ff;border-color:rgba(116,162,255,.55)}
      .col-bg-ctrl{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .col-bg-swatches{display:inline-flex;align-items:center;gap:4px;flex:none}
      .col-bg-swatch{width:15px;height:15px;padding:0;border-radius:50%;border:1.5px solid rgba(255,255,255,.22);flex:none;transition:transform .12s ease,border-color .12s ease,box-shadow .12s ease}
      .col-bg-swatch[data-bg=""]{box-shadow:inset 0 0 0 1px rgba(255,255,255,.24)}
      .col-bg-swatch:hover:not(:disabled){transform:scale(1.12);border-color:rgba(255,255,255,.58)}
      .col-bg-swatch[aria-pressed="true"]{border-color:#568afa;box-shadow:0 0 0 1.5px rgba(86,138,250,.48)}
      .col-bg-swatch:disabled{cursor:not-allowed}
      .col-bg-tools{display:inline-flex;align-items:center;gap:4px;flex:none}
      .col-bg-picker{width:22px;height:18px;padding:0;border-radius:4px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.32);cursor:pointer;-webkit-appearance:none;appearance:none}
      .col-bg-picker::-webkit-color-swatch-wrapper{padding:2px}
      .col-bg-picker::-webkit-color-swatch{border:0;border-radius:2px}
      .col-bg-picker:focus-visible{outline:none;border-color:#568afa}
      .col-bg-picker:disabled{opacity:.55;cursor:not-allowed}
      .col-bg-reset{width:18px;height:18px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#8d8f9e;font-size:11px;line-height:1}
      .col-bg-reset:hover:not(:disabled){border-color:rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fdfbfc}
      .col-bg-reset:disabled{opacity:.42;cursor:not-allowed}
      .col-font-presets{display:flex;flex-direction:column;gap:5px;margin-top:7px;padding-top:6px;border-top:1px dashed rgba(255,255,255,.08)}
      .col-font-presets[data-disabled="true"]{opacity:.52}
      .col-font-preset-row{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:22px}
      .col-font-preset-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:#a5a7b1}
      .col-font-preset-ctrl{display:inline-flex;align-items:center;gap:4px;flex:none}
      .col-font-preset-btn{padding:2px 7px;border-radius:999px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#8d8f9e;font-size:11px;line-height:16px;white-space:nowrap}
      .col-font-preset-btn:hover:not(:disabled){border-color:rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fdfbfc}
      .col-font-preset-btn[aria-pressed="true"]{background:rgba(86,138,250,.22);border-color:rgba(116,162,255,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.14);color:#dce6ff;font-weight:600}
      .col-font-preset-btn:disabled{opacity:.42;cursor:not-allowed}
      .token-order{display:flex;flex-direction:column;gap:5px;margin-top:7px;padding-top:6px;border-top:1px dashed rgba(255,255,255,.08)}
      .token-order[data-disabled="true"]{opacity:.52}
      .token-order-label{font-size:11px;color:#a5a7b1}
      .token-order-ctrl{display:grid;grid-template-columns:1fr 1fr;gap:4px}
      .token-order-btn{padding:3px 5px;border-radius:6px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#8d8f9e;font-size:10px;line-height:14px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .token-order-btn:hover:not(:disabled){border-color:rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fdfbfc}
      .token-order-btn[aria-pressed="true"]{background:rgba(86,138,250,.22);border-color:rgba(116,162,255,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.14);color:#dce6ff;font-weight:600}
      .token-order-btn:disabled{opacity:.42;cursor:not-allowed}
      .view-zoom-mod{display:flex;flex-direction:column;gap:6px}
      .view-zoom-head{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .view-zoom-meta{display:inline-flex;align-items:center;gap:4px;flex:none}
      .view-zoom-val{padding:1px 5px;border-radius:4px;border:1px solid rgba(255,255,255,.1);background:rgba(0,0,0,.32);color:#ccced6;font:500 10px/15px ${FONT_MONO};font-variant-numeric:tabular-nums}
      .view-zoom-reset{width:18px;height:18px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#8d8f9e;font-size:11px;line-height:1}
      .view-zoom-reset:hover:not(:disabled){border-color:rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fdfbfc}
      .view-zoom-reset:disabled{opacity:.42;cursor:not-allowed}
      .view-zoom-range{width:100%;height:14px;margin:0;accent-color:#568afa;cursor:pointer}
      .view-zoom-presets{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}
      .view-zoom-preset{padding:2px 0;border-radius:5px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#8d8f9e;font:500 10px/15px ${FONT_MONO};text-align:center}
      .view-zoom-preset:hover:not(:disabled){border-color:rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fdfbfc}
      .view-zoom-preset[aria-pressed="true"]{background:rgba(86,138,250,.22);border-color:rgba(116,162,255,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.14);color:#dce6ff;font-weight:600}
      .view-zoom-scopes{display:grid;grid-template-columns:1fr 1fr;gap:4px 8px}
      .view-zoom-scope{display:inline-flex;align-items:center;gap:5px;min-width:0;font-size:11px;color:#a5a7b1;cursor:pointer;user-select:none}
      .view-zoom-scope input[type="checkbox"]{margin:0;width:13px;height:13px;accent-color:#568afa;cursor:pointer;flex:none}
      .view-zoom-scope span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;color:#8d8f9e;font-size:11px}
    `;
    popoverBox = document.createElement('section');
    popoverBox.className = 'panel';
    popoverBox.setAttribute('role', 'dialog');
    popoverBox.setAttribute('aria-label', 'GMGN · XXYY');
    shadow.append(style, popoverBox);

    popoverBox.addEventListener('pointerdown', () => { pointerDownInPopover = true; });
    window.addEventListener?.('pointerup', () => {
      if (!pointerDownInPopover) return;
      pointerDownInPopover = false;
      setTimeout(() => {
        if (popoverOpen && !getActivePopoverInput() && renderPopover()) positionPopover(lastAnchor);
      }, 0);
    });
    window.addEventListener?.('pointercancel', () => { pointerDownInPopover = false; });

    popoverBox.addEventListener('click', e => {
      const btn = e.target.closest?.('button');
      if (!btn || !e.isTrusted) return;
      const { action, part, val, opt } = btn.dataset;
      if (action === 'close') closePopover();
      else if (action === 'lang') globalThis.xxPrefs?.lang(state.language === 'zh' ? 'en' : 'zh');
      else if (action === 'mode') globalThis.xxPrefs?.mode(val);
      else if (action === 'part') globalThis.xxPrefs?.part(part, val);
      else if (action === 'opt') {
        const nextVal = !state.opts?.[opt];
        state.opts = { ...(state.opts || {}), [opt]: nextVal };
        if (opt === 'trackToken24h') globalThis.xxPrefs?.setTrackToken24h ? globalThis.xxPrefs.setTrackToken24h(nextVal) : globalThis.xxPrefs?.opt?.(opt, nextVal);
        else if (opt === 'headerToken24h') {
          globalThis.xxPrefs?.setHeaderToken24h ? globalThis.xxPrefs.setHeaderToken24h(nextVal) : globalThis.xxPrefs?.opt?.(opt, nextVal);
          ensureHeaderToken24h();
        } else {
          globalThis.xxPrefs?.opt(opt, nextVal);
        }
        renderPopover();
      }
      else if (action === 'forceDark') globalThis.xxPrefs?.opt('forceDark', true);
      else if (action === 'addCol') globalThis.xxPrefs?.addCol('twitter');
      else if (action === 'colWidthReset') {
        const colId = btn.dataset.colId || btn.dataset.colWidthReset;
        if (colId) {
          syncPopoverWidthInputs(colId, DEFAULT_COL_WIDTH);
          commitColWidth(colId, DEFAULT_COL_WIDTH);
        }
      }
      else if (action === 'colBgSwatch' || btn.dataset.colBgSwatch) {
        const colId = btn.dataset.colId || btn.dataset.colBgSwatch;
        if (colId) {
          const bg = cleanColBg(btn.dataset.bg ?? btn.getAttribute?.('data-bg') ?? '');
          syncPopoverBgControls(colId, bg);
          commitColBg(colId, bg);
        }
      }
      else if (action === 'colBgReset' || btn.dataset.colBgReset) {
        const colId = btn.dataset.colId || btn.dataset.colBgReset;
        if (colId) {
          syncPopoverBgControls(colId, '');
          commitColBg(colId, '');
        }
      }
      else if (action === 'colFontPreset' || btn.dataset.fontPreset || btn.dataset.colFontPreset) {
        const colId = btn.dataset.colId || btn.dataset.colFontPreset || btn.getAttribute?.('data-col-id') || btn.getAttribute?.('data-col-font-preset');
        const presetKey = String(btn.dataset.fontPreset ?? btn.getAttribute?.('data-font-preset') ?? '').trim().toLowerCase();
        if (colId && (presetKey === 'a' || presetKey === 'b')) {
          syncPopoverFontPresetControls(colId, presetKey);
          commitColFontPreset(colId, presetKey);
        }
      }
      else if (action === 'viewZoomReset' || btn.dataset.viewZoomReset !== undefined) {
        syncPopoverViewZoomControls(VIEW_ZOOM_DEFAULT);
        commitViewZoom(VIEW_ZOOM_DEFAULT);
      }
      else if (action === 'viewZoomPreset' || btn.dataset.viewZoomPreset !== undefined) {
        const vz = resolveCleanViewZoom(btn.dataset.viewZoomPreset ?? btn.getAttribute?.('data-view-zoom-preset'));
        syncPopoverViewZoomControls(vz);
        commitViewZoom(vz);
      }
      else if (action === 'tokenPriceTop' || btn.dataset.tokenPriceTop !== undefined) {
        const raw = btn.dataset.tokenPriceTop ?? btn.getAttribute?.('data-token-price-top');
        const next = raw === 'true' || raw === true;
        syncPopoverMetricOrderControls(next);
        commitTokenPriceTop(next);
      }
      else if (action === 'preset1m') triggerPreset();
      else if (action === 'reset') globalThis.xxPrefs?.reset();
    });

    popoverBox.addEventListener('input', e => {
      if (!e.isTrusted) return;
      const zoomRange = e.target?.closest?.('[data-view-zoom-range]');
      if (zoomRange) {
        const vz = resolveCleanViewZoom(zoomRange.value);
        syncPopoverViewZoomControls(vz, zoomRange);
        commitViewZoom(vz);
        return;
      }
      const range = e.target?.closest?.('[data-col-width-range]');
      if (range) {
        const colId = range.dataset.colId || range.dataset.colWidthRange;
        if (!colId) return;
        const w = clampColWidth(range.value);
        syncPopoverWidthInputs(colId, w, range);
        commitColWidth(colId, w);
        return;
      }
      const picker = e.target?.closest?.('[data-col-bg-picker]');
      if (!picker) return;
      const colId = picker.dataset.colId || picker.dataset.colBgPicker;
      if (!colId) return;
      const bg = cleanColBg(picker.value);
      syncPopoverBgControls(colId, bg, picker);
      commitColBg(colId, bg);
    });

    popoverBox.addEventListener('change', e => {
      if (!e.isTrusted) return;
      const zoomRange = e.target?.closest?.('[data-view-zoom-range]');
      if (zoomRange) {
        const vz = resolveCleanViewZoom(zoomRange.value);
        syncPopoverViewZoomControls(vz, zoomRange);
        commitViewZoom(vz);
        return;
      }
      const zoomScope = e.target?.closest?.('[data-view-zoom-scope]');
      if (zoomScope) {
        const scopeKey = zoomScope.dataset?.viewZoomScope ?? zoomScope.getAttribute?.('data-view-zoom-scope') ?? '';
        if (VIEW_ZOOM_SCOPE_KEYS.includes(scopeKey)) {
          const checked = Boolean(zoomScope.checked);
          syncPopoverViewZoomScopeControl(scopeKey, checked, zoomScope);
          commitViewZoomScope(scopeKey, checked);
        }
        return;
      }
      const range = e.target?.closest?.('[data-col-width-range]');
      if (range) {
        const colId = range.dataset.colId || range.dataset.colWidthRange;
        if (!colId) return;
        const w = clampColWidth(range.value);
        syncPopoverWidthInputs(colId, w, range);
        commitColWidth(colId, w);
        return;
      }
      const num = e.target?.closest?.('[data-col-width-num]');
      if (num) {
        commitPopoverNumberInput(num);
        return;
      }
      const picker = e.target?.closest?.('[data-col-bg-picker]');
      if (picker) {
        const colId = picker.dataset.colId || picker.dataset.colBgPicker;
        if (!colId) return;
        const bg = cleanColBg(picker.value);
        syncPopoverBgControls(colId, bg, picker);
        commitColBg(colId, bg);
      }
    });

    popoverBox.addEventListener('keydown', e => {
      if (!e.isTrusted || e.key !== 'Enter') return;
      const num = e.target?.closest?.('[data-col-width-num]');
      if (!num) return;
      e.preventDefault?.();
      commitPopoverNumberInput(num);
    });

    popoverBox.addEventListener('dblclick', e => {
      if (!e.isTrusted) return;
      const zoomRange = e.target?.closest?.('[data-view-zoom-range]');
      if (zoomRange) {
        syncPopoverViewZoomControls(VIEW_ZOOM_DEFAULT);
        commitViewZoom(VIEW_ZOOM_DEFAULT);
        return;
      }
      const range = e.target?.closest?.('[data-col-width-range]');
      if (!range) return;
      const colId = range.dataset.colId || range.dataset.colWidthRange;
      if (!colId) return;
      syncPopoverWidthInputs(colId, DEFAULT_COL_WIDTH);
      commitColWidth(colId, DEFAULT_COL_WIDTH);
    });

    popoverBox.addEventListener('focusout', e => {
      const num = e.target?.closest?.('[data-col-width-num]');
      if (num && e.isTrusted) commitPopoverNumberInput(num);
      if (popoverOpen && !pointerDownInPopover) {
        setTimeout(() => {
          if (popoverOpen && !pointerDownInPopover && !getActivePopoverInput() && renderPopover()) {
            positionPopover(lastAnchor);
          }
        }, 0);
      }
    });

    root.append(popoverHost);
  }

  function getActivePopoverInput() {
    if (!popoverBox) return null;
    const activeEl = popoverShadow?.activeElement || document.activeElement;
    if (!activeEl || activeEl === popoverHost) return null;
    if (popoverBox.contains?.(activeEl) && activeEl.tagName === 'INPUT') return activeEl;
    return null;
  }

  function syncPopoverWidthInputs(colId, w, sourceEl = null) {
    const list = popoverBox?.querySelectorAll?.('[data-col-width-range],[data-col-width-num]') || [];
    for (const el of list) {
      if (el === sourceEl) continue;
      const id = el.dataset?.colId || el.dataset?.colWidthRange || el.dataset?.colWidthNum;
      if (id === colId) el.value = String(w);
    }
  }

  function syncPopoverWidthInputsInPlace(cols, sidebarOn, activeInput) {
    if (!popoverBox?.querySelectorAll) return;
    const byId = new Map(cols.map((c, idx) => [getColId(c, idx), clampColWidth(c?.width)]));
    for (const el of popoverBox.querySelectorAll('[data-col-width-range],[data-col-width-num],[data-col-width-reset]')) {
      const id = el.dataset?.colId || el.dataset?.colWidthRange || el.dataset?.colWidthNum || el.dataset?.colWidthReset;
      if (!id || !byId.has(id)) continue;
      el.disabled = !sidebarOn;
      if (el !== activeInput && (el.dataset?.colWidthRange || el.dataset?.colWidthNum)) {
        el.value = String(byId.get(id));
      }
    }
  }

  function syncPopoverBgControls(colId, bg, sourceEl = null) {
    if (!popoverBox?.querySelectorAll) return;
    const pickerHex = bg || DEFAULT_COL_BG;
    for (const el of popoverBox.querySelectorAll('[data-col-bg-swatch],[data-col-bg-picker],[data-col-bg-hex]') || []) {
      const id = el.dataset?.colId || el.dataset?.colBgSwatch || el.dataset?.colBgPicker || el.dataset?.colBgHex;
      if (id !== colId) continue;
      if (el.dataset?.colBgSwatch) {
        const swBg = el.dataset?.bg ?? el.getAttribute?.('data-bg') ?? '';
        el.setAttribute?.('aria-pressed', String(swBg === bg));
      } else if (el.dataset?.colBgPicker) {
        if (el !== sourceEl) el.value = pickerHex;
      } else if (el.dataset?.colBgHex) {
        el.textContent = pickerHex;
        el.dataset.custom = String(Boolean(bg));
        el.setAttribute?.('data-custom', String(Boolean(bg)));
      }
    }
  }

  function syncPopoverBgControlsInPlace(cols, sidebarOn, activeInput) {
    if (!popoverBox?.querySelectorAll) return;
    const wrap = popoverBox.querySelector?.('[data-part="col-bgs"]');
    if (wrap) {
      if (wrap.dataset) wrap.dataset.disabled = String(!sidebarOn);
      wrap.setAttribute?.('data-disabled', String(!sidebarOn));
    }
    const byId = new Map(cols.map((c, idx) => [getColId(c, idx), cleanColBg(c?.bg)]));
    for (const el of popoverBox.querySelectorAll('[data-col-bg-swatch],[data-col-bg-picker],[data-col-bg-hex],[data-col-bg-reset]') || []) {
      const id = el.dataset?.colId || el.dataset?.colBgSwatch || el.dataset?.colBgPicker || el.dataset?.colBgHex || el.dataset?.colBgReset;
      if (!id || !byId.has(id)) continue;
      const bg = byId.get(id);
      const pickerHex = bg || DEFAULT_COL_BG;
      if (el.dataset?.colBgSwatch) {
        el.disabled = !sidebarOn;
        const swBg = el.dataset?.bg ?? el.getAttribute?.('data-bg') ?? '';
        el.setAttribute?.('aria-pressed', String(swBg === bg));
      } else if (el.dataset?.colBgPicker) {
        el.disabled = !sidebarOn;
        if (el !== activeInput) el.value = pickerHex;
      } else if (el.dataset?.colBgHex) {
        el.textContent = pickerHex;
        el.dataset.custom = String(Boolean(bg));
        el.setAttribute?.('data-custom', String(Boolean(bg)));
      } else if (el.dataset?.colBgReset) {
        el.disabled = !sidebarOn;
      }
    }
  }

  function syncPopoverFontPresetControls(colId, presetKey) {
    if (!popoverBox?.querySelectorAll) return;
    for (const el of popoverBox.querySelectorAll('[data-col-font-preset],[data-font-preset]') || []) {
      const id = el.dataset?.colId || el.dataset?.colFontPreset || el.getAttribute?.('data-col-id') || el.getAttribute?.('data-col-font-preset');
      if (id !== colId) continue;
      const key = el.dataset?.fontPreset ?? el.getAttribute?.('data-font-preset') ?? '';
      el.setAttribute?.('aria-pressed', String(key === presetKey));
    }
  }

  function syncPopoverFontPresetControlsInPlace(cols, sidebarOn) {
    if (!popoverBox?.querySelectorAll) return;
    const wrap = popoverBox.querySelector?.('[data-part="col-font-presets"]');
    if (wrap) {
      if (wrap.dataset) wrap.dataset.disabled = String(!sidebarOn);
      wrap.setAttribute?.('data-disabled', String(!sidebarOn));
    }
    const byId = new Map(cols.map((c, idx) => [getColId(c, idx), resolveColFontPreset(c)]));
    for (const el of popoverBox.querySelectorAll('[data-col-font-preset],[data-font-preset]') || []) {
      const id = el.dataset?.colId || el.dataset?.colFontPreset || el.getAttribute?.('data-col-id') || el.getAttribute?.('data-col-font-preset');
      if (!id || !byId.has(id)) continue;
      const activePreset = byId.get(id);
      const key = el.dataset?.fontPreset ?? el.getAttribute?.('data-font-preset') ?? '';
      el.disabled = !sidebarOn;
      el.setAttribute?.('aria-pressed', String(key === activePreset));
    }
  }

  function syncPopoverViewZoomControls(vz, sourceEl = null) {
    if (!popoverBox?.querySelectorAll) return;
    const cleanVz = resolveCleanViewZoom(vz);
    const zh = state.language === 'zh';
    const valText = formatViewZoomVal(cleanVz, zh);
    for (const el of popoverBox.querySelectorAll('[data-view-zoom-range]') || []) {
      if (el !== sourceEl) el.value = String(cleanVz);
    }
    for (const el of popoverBox.querySelectorAll('[data-view-zoom-val]') || []) {
      el.textContent = valText;
    }
    for (const el of popoverBox.querySelectorAll('[data-view-zoom-reset]') || []) {
      el.disabled = cleanVz <= VIEW_ZOOM_MIN;
    }
    for (const el of popoverBox.querySelectorAll('[data-view-zoom-preset]') || []) {
      const pv = resolveCleanViewZoom(el.dataset?.viewZoomPreset ?? el.getAttribute?.('data-view-zoom-preset'));
      el.setAttribute?.('aria-pressed', String(cleanVz === pv));
    }
  }

  function syncPopoverViewZoomScopeControl(scopeKey, checked, sourceEl = null) {
    if (!popoverBox?.querySelectorAll) return;
    for (const el of popoverBox.querySelectorAll('[data-view-zoom-scope]') || []) {
      const k = el.dataset?.viewZoomScope ?? el.getAttribute?.('data-view-zoom-scope') ?? '';
      if (k === scopeKey && el !== sourceEl) el.checked = Boolean(checked);
    }
  }

  function syncPopoverViewZoomControlsInPlace(activeInput) {
    if (!popoverBox?.querySelectorAll) return;
    const vz = resolveCleanViewZoom(state.opts?.viewZoom);
    const sc = resolveCleanViewZoomScopes(state.opts?.viewZoomScopes);
    syncPopoverViewZoomControls(vz, activeInput);
    for (const el of popoverBox.querySelectorAll('[data-view-zoom-scope]') || []) {
      if (el === activeInput) continue;
      const k = el.dataset?.viewZoomScope ?? el.getAttribute?.('data-view-zoom-scope') ?? '';
      if (VIEW_ZOOM_SCOPE_KEYS.includes(k)) el.checked = Boolean(sc[k]);
    }
  }

  function syncPopoverMetricOrderControls(priceTop) {
    if (!popoverBox?.querySelectorAll) return;
    const next = Boolean(priceTop);
    for (const el of popoverBox.querySelectorAll('[data-token-price-top]') || []) {
      const raw = el.dataset?.tokenPriceTop ?? el.getAttribute?.('data-token-price-top');
      const btnVal = raw === 'true';
      el.setAttribute?.('aria-pressed', String(next === btnVal));
    }
  }

  function syncPopoverMetricOrderControlsInPlace(sidebarOn) {
    if (!popoverBox?.querySelectorAll) return;
    const wrap = popoverBox.querySelector?.('[data-part="token-metric-order"]');
    if (wrap) {
      if (wrap.dataset) wrap.dataset.disabled = String(!sidebarOn);
      wrap.setAttribute?.('data-disabled', String(!sidebarOn));
    }
    const priceTop = Boolean(state.opts?.tokenPriceTop);
    for (const el of popoverBox.querySelectorAll('[data-token-price-top]') || []) {
      const raw = el.dataset?.tokenPriceTop ?? el.getAttribute?.('data-token-price-top');
      const btnVal = raw === 'true';
      el.disabled = !sidebarOn;
      el.setAttribute?.('aria-pressed', String(priceTop === btnVal));
    }
  }

  function commitPopoverNumberInput(numEl) {
    const colId = numEl?.dataset?.colId || numEl?.dataset?.colWidthNum;
    if (!colId) return;
    const raw = numEl.value;
    if (raw === '' || raw === null || raw === undefined) {
      const curCol = getSidebarCols().find((c, idx) => getColId(c, idx) === colId);
      const curW = clampColWidth(curCol?.width);
      numEl.value = String(curW);
      syncPopoverWidthInputs(colId, curW, numEl);
      return;
    }
    const w = clampColWidth(raw);
    numEl.value = String(w);
    syncPopoverWidthInputs(colId, w, numEl);
    commitColWidth(colId, w);
  }

  function renderPopover() {
    if (!popoverBox) return false;
    const c = t();
    const zh = state.language === 'zh';
    const showLightWarn = !state.allowed && state.mode !== 'gmgn';
    const surfaceOn = state.parts.surface === 'xxyy';
    const chartOn = state.parts.chart === 'xxyy';
    const walletOn = state.parts.wallet === 'xxyy';
    const sidebarOn = state.parts.sidebar === 'xxyy';
    const rawChart = findChartFrame();
    const cols = getSidebarCols();
    const activeInput = getActivePopoverInput();
    if (activeInput) {
      syncPopoverWidthInputsInPlace(cols, sidebarOn, activeInput);
      syncPopoverBgControlsInPlace(cols, sidebarOn, activeInput);
      syncPopoverFontPresetControlsInPlace(cols, sidebarOn);
      syncPopoverMetricOrderControlsInPlace(sidebarOn);
      syncPopoverViewZoomControlsInPlace(activeInput);
      syncChartStateUI();
      return false;
    }

    const colCount = Array.isArray(state.opts.sidebarCols) ? state.opts.sidebarCols.length : 1;
    const feedDict = FEED_LABELS[zh ? 'zh' : 'en'];
    const resetTip = zh ? '恢复默认 288px' : 'Reset to 288px';
    const colWidthsHtml = `<div class="col-widths" data-part="col-widths" data-disabled="${!sidebarOn}">${cols.map((col, idx) => {
      const colId = getColId(col, idx);
      const safeId = escHtml(colId);
      const w = clampColWidth(col?.width);
      const feedKey = col?.active || 'monitor';
      const feedName = escHtml(feedDict[feedKey] || feedKey);
      const label = escHtml(zh ? `分栏 ${idx + 1} · ` : `Col ${idx + 1} · `) + feedName;
      return `<div class="col-width-row" data-col-id="${safeId}"><span class="col-width-label">${label}</span><div class="col-width-ctrl"><input type="range" class="col-width-range" data-action="colWidth" data-col-width-range="${safeId}" data-col-id="${safeId}" min="${MIN_COL_WIDTH}" max="${MAX_COL_WIDTH}" step="4" value="${w}" ${sidebarOn ? '' : 'disabled'} aria-label="${label}"><input type="number" class="col-width-num" data-action="colWidth" data-col-width-num="${safeId}" data-col-id="${safeId}" min="${MIN_COL_WIDTH}" max="${MAX_COL_WIDTH}" step="4" value="${w}" ${sidebarOn ? '' : 'disabled'} aria-label="${label}"><span class="col-width-unit">px</span><button type="button" class="col-width-reset" data-action="colWidthReset" data-col-width-reset="${safeId}" data-col-id="${safeId}" title="${resetTip}" aria-label="${resetTip}" ${sidebarOn ? '' : 'disabled'}>↺</button></div></div>`;
    }).join('')}</div>`;
    const bgPickerTip = zh ? '自定义背景颜色' : 'Custom background color';
    const bgResetTip = zh ? '恢复默认背景' : 'Reset background';
    const colBgsHtml = `<div class="col-bgs" data-part="col-bgs" data-disabled="${!sidebarOn}">${cols.map((col, idx) => {
      const colId = getColId(col, idx);
      const safeId = escHtml(colId);
      const bg = cleanColBg(col?.bg);
      const pickerHex = bg || DEFAULT_COL_BG;
      const feedKey = col?.active || 'monitor';
      const feedName = escHtml(feedDict[feedKey] || feedKey);
      const label = escHtml(zh ? `分栏 ${idx + 1} · ` : `Col ${idx + 1} · `) + feedName;
      const swatchesHtml = BG_SWATCHES.map(sw => {
        const swTip = `${label} · ${escHtml(zh ? sw.zh : sw.en)}`;
        return `<button type="button" class="col-bg-swatch" data-action="colBgSwatch" data-col-bg-swatch="${safeId}" data-col-id="${safeId}" data-bg="${sw.hex}" aria-pressed="${bg === sw.hex}" title="${swTip}" aria-label="${swTip}" style="background:${sw.preview}" ${sidebarOn ? '' : 'disabled'}></button>`;
      }).join('');
      return `<div class="col-bg-row" data-col-id="${safeId}"><div class="col-bg-head"><span class="col-bg-label">${label}</span><span class="col-bg-hex" data-col-bg-hex="${safeId}" data-col-id="${safeId}" data-custom="${Boolean(bg)}">${pickerHex}</span></div><div class="col-bg-ctrl"><div class="col-bg-swatches">${swatchesHtml}</div><div class="col-bg-tools"><input type="color" class="col-bg-picker" data-action="colBgPicker" data-col-bg-picker="${safeId}" data-col-id="${safeId}" value="${pickerHex}" title="${escHtml(bgPickerTip)}" aria-label="${label} · ${escHtml(bgPickerTip)}" ${sidebarOn ? '' : 'disabled'}><button type="button" class="col-bg-reset" data-action="colBgReset" data-col-bg-reset="${safeId}" data-col-id="${safeId}" title="${escHtml(bgResetTip)}" aria-label="${escHtml(bgResetTip)}" ${sidebarOn ? '' : 'disabled'}>↺</button></div></div></div>`;
    }).join('')}</div>`;
    const fontGroupSuffix = escHtml(zh ? '字号预设' : 'Font preset');
    const colFontPresetsHtml = `<div class="col-font-presets" data-part="col-font-presets" data-disabled="${!sidebarOn}">${cols.map((col, idx) => {
      const colId = getColId(col, idx);
      const safeId = escHtml(colId);
      const activePreset = resolveColFontPreset(col);
      const feedKey = col?.active || 'monitor';
      const feedName = escHtml(feedDict[feedKey] || feedKey);
      const label = escHtml(zh ? `分栏 ${idx + 1} · ` : `Col ${idx + 1} · `) + feedName;
      const pillsHtml = FONT_PRESET_ITEMS.map(item => {
        const text = escHtml(zh ? item.zh : item.en);
        const tip = `${label} · ${escHtml(zh ? item.tipZh : item.tipEn)}`;
        return `<button type="button" class="col-font-preset-btn" data-action="colFontPreset" data-col-font-preset="${safeId}" data-col-id="${safeId}" data-font-preset="${item.key}" aria-pressed="${activePreset === item.key}" title="${tip}" aria-label="${tip}" ${sidebarOn ? '' : 'disabled'}>${text}</button>`;
      }).join('');
      return `<div class="col-font-preset-row" data-col-id="${safeId}"><span class="col-font-preset-label">${label}</span><div class="col-font-preset-ctrl" role="group" aria-label="${label} · ${fontGroupSuffix}">${pillsHtml}</div></div>`;
    }).join('')}</div>`;
    const priceTop = Boolean(state.opts?.tokenPriceTop);
    const orderTitle = escHtml(zh ? '代币卡片指标顺序' : 'Token metric order');
    const orderChangeTop = escHtml(zh ? '涨幅在上 / 价格在下' : 'Change top / Price bottom');
    const orderPriceTop = escHtml(zh ? '价格在上 / 涨幅在下' : 'Price top / Change bottom');
    const tokenOrderHtml = `<div class="token-order" data-part="token-metric-order" data-disabled="${!sidebarOn}"><span class="token-order-label">${orderTitle}</span><div class="token-order-ctrl" role="group" aria-label="${orderTitle}"><button type="button" class="token-order-btn" data-action="tokenPriceTop" data-token-price-top="false" aria-pressed="${!priceTop}" ${sidebarOn ? '' : 'disabled'}>${orderChangeTop}</button><button type="button" class="token-order-btn" data-action="tokenPriceTop" data-token-price-top="true" aria-pressed="${priceTop}" ${sidebarOn ? '' : 'disabled'}>${orderPriceTop}</button></div></div>`;
    const vz = resolveCleanViewZoom(state.opts?.viewZoom);
    const sc = resolveCleanViewZoomScopes(state.opts?.viewZoomScopes);
    const zoomTitle = escHtml(zh ? '视图缩放' : 'View zoom');
    const zoomResetTip = escHtml(zh ? '恢复默认 1.0x' : 'Reset to 1.0x');
    const zoomPresetsLabel = escHtml(zh ? '快捷缩放预设' : 'Zoom presets');
    const zoomScopesLabel = escHtml(zh ? '缩放区域' : 'Zoom regions');
    const scopeDict = VIEW_ZOOM_SCOPE_LABELS[zh ? 'zh' : 'en'];
    const viewZoomHtml = `<div class="mod view-zoom-mod" data-part="view-zoom"><div class="view-zoom-head"><span class="mod-name">${zoomTitle}</span><div class="view-zoom-meta"><span class="view-zoom-val" data-view-zoom-val="true">${escHtml(formatViewZoomVal(vz, zh))}</span><button type="button" class="view-zoom-reset" data-action="viewZoomReset" data-view-zoom-reset="true" title="${zoomResetTip}" aria-label="${zoomResetTip}" ${vz <= VIEW_ZOOM_MIN ? 'disabled' : ''}>↺</button></div></div><input type="range" class="view-zoom-range" data-action="viewZoom" data-view-zoom-range="true" min="${VIEW_ZOOM_MIN}" max="${VIEW_ZOOM_MAX}" step="0.5" value="${vz}" aria-label="${zoomTitle}"><div class="view-zoom-presets" data-part="view-zoom-presets" role="group" aria-label="${zoomPresetsLabel}">${VIEW_ZOOM_PRESETS.map(p => `<button type="button" class="view-zoom-preset" data-action="viewZoomPreset" data-view-zoom-preset="${p}" aria-pressed="${vz === p}">${p}x</button>`).join('')}</div><div class="view-zoom-scopes" data-part="view-zoom-scopes" role="group" aria-label="${zoomScopesLabel}">${VIEW_ZOOM_SCOPE_KEYS.map(k => `<label class="view-zoom-scope"><input type="checkbox" data-view-zoom-scope="${k}" ${sc[k] ? 'checked' : ''} aria-label="${escHtml(scopeDict[k])}"><span>${escHtml(scopeDict[k])}</span></label>`).join('')}</div></div>`;
    const mountedCols = document.querySelectorAll('aside[data-xxsb]').length;
    const diagItems = [
      [zh ? '底色' : 'Surface', root.hasAttribute('data-xxyy-surface') ? 'yes' : 'no', root.hasAttribute('data-xxyy-surface') ? '✓' : '—'],
      [zh ? 'K线' : 'Chart', document.querySelector('iframe[data-xx-chart="xxyy"]') ? 'yes' : 'no', document.querySelector('iframe[data-xx-chart="xxyy"]') ? '✓' : (rawChart ? '…' : '—')],
      [zh ? '看板' : 'Board', document.querySelector('[data-xx-dashboard]') ? 'yes' : 'no', document.querySelector('[data-xx-dashboard]') ? '✓' : '—'],
      [zh ? '监控' : 'Wallet', document.querySelector('[data-xxw-port],[data-xxw-panel],[data-xxw-track-root]') ? 'yes' : 'no', document.querySelector('[data-xxw-port],[data-xxw-panel],[data-xxw-track-root]') ? '✓' : '—'],
      [zh ? '边栏' : 'Sidebar', mountedCols > 0 ? 'yes' : 'no', mountedCols > 0 ? ('✓(' + mountedCols + (zh ? '列)' : ')')) : '—']
    ];

    const segHtml = (k, cur) => `
      <div class="seg" role="group" aria-label="${c.parts[k]}">
        <button type="button" data-action="part" data-part="${k}" data-val="xxyy" aria-pressed="${cur === 'xxyy'}">XXYY</button>
        <button type="button" data-action="part" data-part="${k}" data-val="gmgn" aria-pressed="${cur === 'gmgn'}">GMGN</button>
      </div>`;

    const chipHtml = (opt, active = true) =>
      `<button type="button" class="chip" data-action="opt" data-opt="${opt}" aria-pressed="${Boolean(state.opts[opt])}" ${active ? '' : 'disabled'}>${c.opts[opt]}</button>`;

    const nextHtml = `
      <div class="head">
        <span class="brand">${c.brand} <span class="ver">v${version}</span></span>
        <div class="head-actions">
          <button type="button" class="ghost" data-action="lang">${c.langBtn}</button>
          <button type="button" class="ghost" data-action="close" aria-label="${c.close}">✕</button>
        </div>
      </div>
      ${showLightWarn ? `<div class="warn" role="alert"><span>${c.lightWarn}</span><button type="button" data-action="forceDark">${c.forceBtn}</button></div>` : ''}
      <div class="master" role="group" aria-label="${c.brand}">
        <button type="button" data-action="mode" data-val="xxyy" aria-pressed="${state.mode === 'xxyy'}">${c.xxyy}</button>
        <button type="button" data-action="mode" data-val="gmgn" aria-pressed="${state.mode === 'gmgn'}">${c.gmgn}</button>
      </div>
      <div class="rows">
        <div class="mod">
          <div class="mod-main"><span class="mod-name">${c.parts.surface}</span>${segHtml('surface', state.parts.surface)}</div>
          <div class="chips">${chipHtml('forceDark', surfaceOn)}</div>
        </div>
        <div class="mod">
          <div class="mod-main"><span class="mod-name">${c.parts.chart}</span>${segHtml('chart', state.parts.chart)}</div>
          <div class="chips">
            ${chipHtml('chartMarks', chartOn)}
            ${chipHtml('chartDensity', chartOn)}
            ${chipHtml('chartWatermark', chartOn)}
            <button type="button" class="chip" data-action="preset1m" title="${c.presetTip}" aria-pressed="false">${c.preset1m}</button>
          </div>
        </div>
        <div class="mod"><div class="mod-main"><span class="mod-name">${c.parts.dashboard}</span>${segHtml('dashboard', state.parts.dashboard)}</div></div>
        <div class="mod">
          <div class="mod-main"><span class="mod-name">${c.parts.wallet}</span>${segHtml('wallet', state.parts.wallet)}</div>
          <div class="chips">${chipHtml('walletCompact', walletOn)}</div>
        </div>
        <div class="mod">
          <div class="mod-main"><span class="mod-name">${c.parts.sidebar}</span>${segHtml('sidebar', state.parts.sidebar)}</div>
          <div class="chips">${chipHtml('sidebarCollapsed', sidebarOn)}${chipHtml('sidebarNewTab', sidebarOn)}${chipHtml('trackToken24h', sidebarOn)}${chipHtml('headerToken24h', state.allowed && state.mode !== 'gmgn')}<button type="button" class="chip" data-action="addCol" ${(!sidebarOn || colCount >= 3) ? 'disabled' : ''}>${c.addCol} (${colCount}/3)</button></div>
          ${colWidthsHtml}
          ${colBgsHtml}
          ${colFontPresetsHtml}
          ${tokenOrderHtml}
        </div>
        ${viewZoomHtml}
      </div>
      <div class="diag" aria-label="${c.diagTitle}">
        <span>${c.diagTitle}:</span>
        ${diagItems.map(([label, ok, mark]) => `<span class="diag-item" data-ok="${ok}">${label}<i>${mark}</i></span>`).join('')}
      </div>
      <div class="foot">
        <span>${c.hint}</span>
        <button type="button" class="ghost" data-action="reset">${c.reset}</button>
      </div>
    `;
    const changed = nextHtml !== lastPopoverHtml;
    if (changed) {
      lastPopoverHtml = nextHtml;
      popoverBox.innerHTML = nextHtml;
    }
    syncChartStateUI();
    return changed;
  }

  function positionPopover(anchor) {
    if (!popoverBox || !popoverOpen) return;
    const vw = window.innerWidth, vh = window.innerHeight, margin = 8;
    const rect = anchor?.isConnected ? anchor.getBoundingClientRect() : null;
    const pw = 308;
    const ph = popoverBox.offsetHeight || 390;

    let left = rect ? rect.right - pw : vw - pw - 14;
    if (left < margin) left = rect ? rect.left : margin;
    left = Math.max(margin, Math.min(vw - pw - margin, left));

    let top;
    if (rect) {
      const belowSpace = vh - rect.bottom - margin;
      const aboveSpace = rect.top - margin;
      if (belowSpace >= ph || belowSpace >= aboveSpace) {
        top = rect.bottom + 6;
      } else {
        top = rect.top - ph - 6;
      }
    } else {
      top = 52;
    }
    top = Math.max(margin, Math.min(vh - ph - margin, top));

    popoverBox.style.left = Math.round(left) + 'px';
    popoverBox.style.top = Math.round(top) + 'px';
  }

  function openPopover(anchor) {
    if (isSiteDisabled()) return;
    buildPopover();
    lastAnchor = anchor || triggerHost || footerHost || null;
    popoverOpen = true;
    popoverHost.style.display = 'block';
    renderPopover();
    positionPopover(lastAnchor);
    ensureTrigger();
    ensureFooter();
  }

  function closePopover() {
    if (!popoverOpen) return;
    popoverOpen = false;
    if (popoverHost) popoverHost.style.display = 'none';
    if (!isSiteDisabled()) {
      ensureTrigger();
      ensureFooter();
    }
  }

  function togglePopover(anchor) {
    if (isSiteDisabled()) return;
    if (popoverOpen) closePopover();
    else openPopover(anchor);
  }

  document.addEventListener?.('pointerdown', e => {
    if (isSiteDisabled() || !popoverOpen) return;
    const path = e.composedPath();
    if (
      (popoverHost && path.includes(popoverHost))
      || (triggerHost && path.includes(triggerHost))
      || (footerHost && path.includes(footerHost))
      || (chartBarHost && path.includes(chartBarHost))
    ) return;
    closePopover();
  }, true);

  document.addEventListener?.('keydown', e => {
    if (isSiteDisabled()) return;
    if (e.key === 'Escape' && popoverOpen) {
      closePopover();
      return;
    }
    if (e.code === 'KeyX' && e.altKey && !e.ctrlKey && !e.metaKey) {
      const editable = e.composedPath().some(n => n?.matches?.('input,textarea,select,[contenteditable=""],[contenteditable="true"]'));
      if (editable) return;
      e.preventDefault();
      if (e.shiftKey) {
        globalThis.xxPrefs?.mode(state.mode === 'gmgn' ? 'xxyy' : 'gmgn');
      } else {
        togglePopover(triggerHost || footerHost);
      }
    }
  }, true);

  window.addEventListener?.('resize', () => {
    if (isSiteDisabled()) return;
    rejectedHeader = null;
    cachedTriggerHeader = null;
    cachedTriggerParent = null;
    verifiedChartParent = null;
    const runResize = () => {
      resizeRaf = 0;
      if (isSiteDisabled()) return;
      if (popoverOpen) positionPopover(lastAnchor);
      ensureTrigger();
      ensureChartBar();
    };
    if (typeof requestAnimationFrame === 'function') {
      if (!resizeRaf) resizeRaf = requestAnimationFrame(runResize);
    } else {
      runResize();
    }
  });

  function stopUiPoll() {
    if (chartPollTimer) {
      clearInterval(chartPollTimer);
      chartPollTimer = 0;
    }
    if (chartPollRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(chartPollRaf);
    }
    chartPollRaf = 0;
  }

  function syncUiPollTimer() {
    const needPoll = Boolean(!isSiteDisabled() && state.allowed && (state.parts.chart === 'xxyy' || state.mode !== 'gmgn') && !isHidden());
    if (!needPoll) {
      stopUiPoll();
      return;
    }
    if (!chartPollTimer) {
      chartPollTimer = setInterval(() => {
        if (isHidden() || isSiteDisabled()) return;
        const runPoll = () => {
          chartPollRaf = 0;
          if (isHidden() || isSiteDisabled()) return;
          ensureChartBar();
          ensureRiskBanner();
          ensureHeaderToken24h();
        };
        if (typeof requestAnimationFrame === 'function') {
          if (!chartPollRaf) chartPollRaf = requestAnimationFrame(runPoll);
        } else {
          runPoll();
        }
      }, 1500);
    }
  }

  function teardownDisabledUi() {
    closePopover();
    if (popoverHost) {
      popoverHost.remove();
      popoverHost = null;
      popoverShadow = null;
      popoverBox = null;
      lastPopoverHtml = '';
      lastAnchor = null;
    }
    if (triggerHost) {
      triggerHost.remove();
      triggerHost = null;
      triggerRefs = null;
    }
    floatingMode = false;
    rejectedHeader = null;
    cachedTriggerHeader = null;
    cachedTriggerParent = null;
    if (footerHost) {
      footerHost.remove();
      footerHost = null;
      footerRefs = null;
    }
    if (chartBarHost) {
      chartBarHost.remove();
      chartBarHost = null;
      chartBarRefs = null;
    }
    chartFrameRef = null;
    verifiedChartParent = null;
    chartWatchMut?.disconnect();
    chartWatchMut = null;
    riskWatchMut?.disconnect();
    riskWatchMut = null;
    stopUiPoll();
    if (riskSyncTimer) {
      clearTimeout(riskSyncTimer);
      riskSyncTimer = 0;
    }
    if (riskSyncRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(riskSyncRaf);
    }
    riskSyncRaf = 0;
    if (resizeRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(resizeRaf);
    }
    resizeRaf = 0;
    syncRiskBanner(document, false);
    syncHeaderToken24h(document, false);
  }

  function markActiveTerminalSite() {
    try {
      if (!isSiteDisabled() && !isHidden() && typeof chrome !== 'undefined' && chrome.storage?.local?.set) {
        chrome.storage.local.set({ active_terminal_site: 'gmgn', active_terminal_ts: Date.now() });
      }
    } catch {}
  }

  window.addEventListener?.('focus', markActiveTerminalSite);

  document.addEventListener?.('visibilitychange', () => {
    if (isHidden() || isSiteDisabled()) {
      stopUiPoll();
      if (riskSyncTimer) { clearTimeout(riskSyncTimer); riskSyncTimer = 0; }
      if (riskSyncRaf && typeof cancelAnimationFrame === 'function') { cancelAnimationFrame(riskSyncRaf); riskSyncRaf = 0; }
    } else {
      markActiveTerminalSite();
      globalThis.xxUiSync?.();
    }
  });

  window.addEventListener?.('pagehide', () => {
    stopUiPoll();
    if (riskSyncTimer) { clearTimeout(riskSyncTimer); riskSyncTimer = 0; }
    if (riskSyncRaf && typeof cancelAnimationFrame === 'function') { cancelAnimationFrame(riskSyncRaf); riskSyncRaf = 0; }
    if (resizeRaf && typeof cancelAnimationFrame === 'function') { cancelAnimationFrame(resizeRaf); resizeRaf = 0; }
    chartWatchMut?.disconnect();
    chartWatchMut = null;
    chartFrameRef = null;
    verifiedChartParent = null;
  });

  window.addEventListener?.('xxsb:tok-metrics-updated', () => {
    if (!isSiteDisabled() && !isHidden()) ensureHeaderToken24h();
  });

  window.addEventListener?.('message', ev => {
    try {
      if (isSiteDisabled()) return;
      const expectedOrigin = (typeof location !== 'undefined' && location.origin) ? location.origin : '';
      if (!expectedOrigin || expectedOrigin === 'null' || !ev || ev.origin !== expectedOrigin) return;
      const d = ev.data;
      if (!d || typeof d !== 'object' || d.__xxsbTap !== 1 || d.v !== 1 || d.status !== 200 || !d.body || typeof d.body !== 'object') return;
      const p = String(d.path || '');
      if (
        d.transport !== 'ws' && d.transport !== 'sse'
        && !p.startsWith('/api/v1/token_stat/')
        && !p.startsWith('/api/v1/token_info')
        && !p.startsWith('/api/v1/mutil_window_token_info')
        && !p.startsWith('/defi/quotation/v1/tokens/')
        && !p.startsWith('/defi/quotation/v1/rank/')
        && !p.startsWith('/vas/api/v1/follow_cards/')
        && !p.startsWith('/api/v1/follow_token/')
      ) return;
      const route = parseTokenDetailRoute(location?.pathname);
      if (ingestGmgnTapPayload(d.body, route?.chain || '', route?.addr || '') && route && !isHidden()) {
        ensureHeaderToken24h();
      }
    } catch {}
  });

  window.addEventListener?.('popstate', () => {
    if (!isSiteDisabled() && !isHidden()) ensureHeaderToken24h();
  });

  window.addEventListener?.('storage', ev => {
    if (isSiteDisabled()) return;
    const k = ev?.key ?? null;
    if (k === null || k === 'xxsb_tok_metrics_v1') {
      if (!isHidden()) ensureHeaderToken24h();
    }
  });

  window.addEventListener?.('pageshow', () => {
    if (!isSiteDisabled() && !isHidden()) globalThis.xxUiSync?.();
  });

  globalThis.xxUiSync = next => {
    if (next) state = { ...state, ...next };
    if (isSiteDisabled()) {
      teardownDisabledUi();
      return;
    }
    ensureTrigger();
    ensureFooter();
    ensureChartBar();
    ensureRiskBanner();
    ensureHeaderToken24h();
    syncInfoBarWatchObserver();
    if (popoverOpen && renderPopover()) {
      positionPopover(lastAnchor);
    }
    syncUiPollTimer();
  };
})();
