/* Encapsulated Shadow DOM control hub: topbar/floating trigger, footer bar, chart corner pill, and quick settings popover. */
(() => {
  if (globalThis.xxUiSync) return;
  const root = document.documentElement;
  const version = typeof chrome !== 'undefined' && chrome.runtime?.getManifest ? chrome.runtime.getManifest().version : '1.4.2';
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
        sidebarNewTab: '新标签打开'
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
        sidebarNewTab: 'New tab'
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
    opts: { ...globalThis.xxPrefs?.defaults },
    allowed: true
  };

  let triggerHost, triggerRefs, floatingMode = false, floatBottom = 44, rejectedHeader = null;
  let footerHost, footerRefs;
  let popoverHost, popoverShadow, popoverBox, popoverOpen = false, lastAnchor = null, lastPopoverHtml = '', pointerDownInPopover = false;
  let chartBarHost, chartBarRefs, chartFrameRef = null;
  let chartWatchMut = null, chartPollTimer = 0;
  let riskWatchMut = null, riskSyncTimer = 0;

  const OWN_MUT_SEL = '[data-xx-risk-badge],[data-xxyy-trigger],[data-xxyy-switch],[data-xxyy-popover-host],[data-xxyy-chart-bar],[data-xxsb-dock],[data-xxsb],[data-xxsb-frame],[data-xx-part],[data-xxw-view],[data-xxw-tools]';
  const isHidden = () => typeof document !== 'undefined' && document.hidden === true;
  const setAttr = (el, k, v) => { if (el && el.getAttribute?.(k) !== String(v)) el.setAttribute(k, String(v)); };
  const setText = (el, v) => { if (el && el.textContent !== v) el.textContent = v; };
  const escHtml = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const MIN_COL_WIDTH = 200;
  const MAX_COL_WIDTH = 620;
  const DEFAULT_COL_WIDTH = 288;
  const FEED_LABELS = {
    zh: { monitor: '监控', track: '追踪', fav: '收藏', twitter: '推特', trending: '热门', recent: '最近' },
    en: { monitor: 'Monitor', track: 'Track', fav: 'Watch', twitter: 'Twitter', trending: 'Hot', recent: 'Recent' }
  };
  function clampColWidth(raw, fallback = DEFAULT_COL_WIDTH) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return fallback;
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(MIN_COL_WIDTH, Math.min(MAX_COL_WIDTH, n));
  }
  function getSidebarCols() {
    const raw = state.opts?.sidebarCols;
    return (Array.isArray(raw) && raw.length ? raw : [{ id: 'c1', active: 'monitor', width: DEFAULT_COL_WIDTH }]).slice(0, 3);
  }
  function getColId(col, idx) {
    return (typeof col?.id === 'string' && col.id) ? col.id : ('c' + (idx + 1));
  }
  function commitColWidth(colId, rawWidth) {
    const p = globalThis.xxPrefs;
    if (!p) return;
    const w = clampColWidth(rawWidth, p.DEFAULT_COL_WIDTH || DEFAULT_COL_WIDTH);
    if (typeof p.setColWidth === 'function') return p.setColWidth(colId, w);
    if (typeof p.setCols === 'function') {
      const nextCols = getSidebarCols().map((c, idx) => (getColId(c, idx) === colId ? { ...c, id: colId, width: w } : c));
      return p.setCols(nextCols);
    }
    if (typeof p.updateCol === 'function') return p.updateCol(colId, { width: w });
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

  function syncRiskBanner(doc = document, active = true) {
    if (!doc?.querySelectorAll) return { mounted: false, reason: 'no-dom' };
    const cleanup = (keepRisk = null, keepHost = null, keepBadge = null) => {
      for (const el of doc.querySelectorAll('[data-xx-risk-moved]')) {
        if (el !== keepRisk) el.removeAttribute('data-xx-risk-moved');
      }
      for (const el of doc.querySelectorAll('[data-xx-risk-host]')) {
        if (el !== keepHost) el.removeAttribute('data-xx-risk-host');
      }
      for (const el of doc.querySelectorAll('[data-xx-risk-badge]')) {
        if (el !== keepBadge) el.remove();
      }
    };

    if (!active) {
      cleanup();
      return { mounted: false, reason: 'disabled' };
    }

    const isHiddenNative = el => {
      if (!el) return true;
      if (el.hidden || el.getAttribute?.('hidden') != null) return true;
      if (el.style?.display === 'none' || el.style?.visibility === 'hidden') return true;
      return false;
    };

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
      host.append(badge);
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

    if (riskBar.getAttribute?.('data-xx-risk-moved') !== 'true') {
      riskBar.setAttribute('data-xx-risk-moved', 'true');
    }
    if (host.getAttribute?.('data-xx-risk-host') !== 'true') {
      host.setAttribute('data-xx-risk-host', 'true');
    }
    cleanup(riskBar, host, badge);
    return { mounted: true, text: riskText, hasClose: Boolean(closeBtn), host, badge, riskBar };
  }

  function ensureRiskBanner() {
    const active = Boolean(state.allowed && state.mode !== 'gmgn');
    const res = syncRiskBanner(document, active);
    if (active && typeof MutationObserver !== 'undefined' && root && !riskWatchMut) {
      riskWatchMut = new MutationObserver(records => {
        if (isHidden() || !state.allowed || state.mode === 'gmgn') return;
        const relevant = !Array.isArray(records) || records.length === 0 || records.some(r => !isOwnMutRecord(r));
        if (!relevant || riskSyncTimer) return;
        riskSyncTimer = setTimeout(() => {
          riskSyncTimer = 0;
          if (!isHidden() && state.allowed && state.mode !== 'gmgn') syncRiskBanner(document, true);
        }, 30);
      });
      riskWatchMut.observe(root, { childList: true, subtree: true, characterData: true });
    } else if (!active && riskWatchMut) {
      riskWatchMut.disconnect();
      riskWatchMut = null;
      if (riskSyncTimer) {
        clearTimeout(riskSyncTimer);
        riskSyncTimer = 0;
      }
    }
    return res;
  }

  globalThis.xxUiHelpers = {
    findRiskCloseButton,
    extractRiskText,
    syncRiskBanner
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
    let header = null;
    for (const h of document.querySelectorAll('header')) {
      if (h === rejectedHeader) continue;
      const r = h.getBoundingClientRect();
      if (r.height >= 24 && r.width >= 200) { header = h; break; }
    }
    const targetParent = header
      ? (header.lastElementChild && getComputedStyle(header.lastElementChild).display.includes('flex')
        ? header.lastElementChild
        : header)
      : root;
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
    const show = Boolean(state.allowed && state.parts.chart === 'xxyy');
    const f = show ? findChartFrame() : null;
    const parent = f?.parentElement;
    const box = (show && f && parent) ? f.getBoundingClientRect() : null;
    const canMount = Boolean(
      box && box.width >= 260 && box.height >= 160
      && getComputedStyle(parent).position !== 'static'
    );

    if (!canMount) {
      chartBarHost?.remove();
      chartWatchMut?.disconnect();
      chartWatchMut = null;
      chartFrameRef = null;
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
      else if (action === 'opt') globalThis.xxPrefs?.opt(opt, !state.opts[opt]);
      else if (action === 'forceDark') globalThis.xxPrefs?.opt('forceDark', true);
      else if (action === 'addCol') globalThis.xxPrefs?.addCol('twitter');
      else if (action === 'colWidthReset') {
        const colId = btn.dataset.colId || btn.dataset.colWidthReset;
        if (colId) {
          syncPopoverWidthInputs(colId, DEFAULT_COL_WIDTH);
          commitColWidth(colId, DEFAULT_COL_WIDTH);
        }
      }
      else if (action === 'preset1m') triggerPreset();
      else if (action === 'reset') globalThis.xxPrefs?.reset();
    });

    popoverBox.addEventListener('input', e => {
      if (!e.isTrusted) return;
      const range = e.target?.closest?.('[data-col-width-range]');
      if (!range) return;
      const colId = range.dataset.colId || range.dataset.colWidthRange;
      if (!colId) return;
      const w = clampColWidth(range.value);
      syncPopoverWidthInputs(colId, w, range);
      commitColWidth(colId, w);
    });

    popoverBox.addEventListener('change', e => {
      if (!e.isTrusted) return;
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
      if (num) commitPopoverNumberInput(num);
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
          <div class="chips">${chipHtml('sidebarCollapsed', sidebarOn)}${chipHtml('sidebarNewTab', sidebarOn)}<button type="button" class="chip" data-action="addCol" ${(!sidebarOn || colCount >= 3) ? 'disabled' : ''}>${c.addCol} (${colCount}/3)</button></div>
          ${colWidthsHtml}
        </div>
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
    ensureTrigger();
    ensureFooter();
  }

  function togglePopover(anchor) {
    if (popoverOpen) closePopover();
    else openPopover(anchor);
  }

  document.addEventListener?.('pointerdown', e => {
    if (!popoverOpen) return;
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
    rejectedHeader = null;
    if (popoverOpen) positionPopover(lastAnchor);
    ensureTrigger();
    ensureChartBar();
  });

  function stopUiPoll() {
    if (chartPollTimer) {
      clearInterval(chartPollTimer);
      chartPollTimer = 0;
    }
  }

  function syncUiPollTimer() {
    const needPoll = Boolean(state.allowed && (state.parts.chart === 'xxyy' || state.mode !== 'gmgn') && !isHidden());
    if (!needPoll) {
      stopUiPoll();
      return;
    }
    if (!chartPollTimer) {
      chartPollTimer = setInterval(() => {
        if (isHidden()) return;
        ensureChartBar();
        ensureRiskBanner();
      }, 1500);
    }
  }

  function markActiveTerminalSite() {
    try {
      if (!isHidden() && typeof chrome !== 'undefined' && chrome.storage?.local?.set) {
        chrome.storage.local.set({ active_terminal_site: 'gmgn', active_terminal_ts: Date.now() });
      }
    } catch {}
  }

  window.addEventListener?.('focus', markActiveTerminalSite);

  document.addEventListener?.('visibilitychange', () => {
    if (isHidden()) {
      stopUiPoll();
      if (riskSyncTimer) { clearTimeout(riskSyncTimer); riskSyncTimer = 0; }
    } else {
      markActiveTerminalSite();
      globalThis.xxUiSync?.();
    }
  });

  window.addEventListener?.('pagehide', () => {
    stopUiPoll();
    if (riskSyncTimer) { clearTimeout(riskSyncTimer); riskSyncTimer = 0; }
    chartWatchMut?.disconnect();
    chartWatchMut = null;
    chartFrameRef = null;
  });

  window.addEventListener?.('pageshow', () => {
    if (!isHidden()) globalThis.xxUiSync?.();
  });

  globalThis.xxUiSync = next => {
    if (next) state = { ...state, ...next };
    ensureTrigger();
    ensureFooter();
    ensureChartBar();
    ensureRiskBanner();
    if (popoverOpen && renderPopover()) {
      positionPopover(lastAnchor);
    }
    syncUiPollTimer();
  };
})();
