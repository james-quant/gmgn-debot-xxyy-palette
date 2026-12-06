/* MAIN world, top frame only on basedbot.app. Applies and cleanly restores XXYY TradingView palette, density, and 1m preset. */
(() => {
  if (
    typeof window === 'undefined'
    || typeof top === 'undefined'
    || top !== window
    || typeof location === 'undefined'
    || typeof document === 'undefined'
    || !/(?:^|\.)basedbot\.app$/i.test(location.hostname || '')
  ) {
    return;
  }

  const root = document.documentElement;
  const selector = 'iframe[id^="tradingview_"][title="Financial Chart"], iframe[id^="tradingview_"], iframe[title="Financial Chart"], iframe[src*="tradingview"]';
  const sessions = new Map();

  const frameCSS = `:root{
    --tv-color-platform-background:#111114!important;
    --tv-color-pane-background:#111114!important;
    --tv-color-pane-background-secondary:#18181a!important;
    --tv-color-pane-background-hover:#27272b!important;
    --tv-color-toolbar-button-background-hover:#27272b!important;
    --tv-color-toolbar-button-text:#8d8f9e!important;
    --tv-color-toolbar-button-text-hover:#fdfbfc!important;
    --tv-color-toolbar-button-text-active:#568afa!important;
    --tv-color-item-active-text:#568afa!important;
    --tv-color-toolbar-divider-background:#27272b!important;
  }
  .layout__area--top,.layout__area--left,.layout__area--center,.layout__area--bottom{
    background:#111114!important;
  }`;

  const base = {
    'paneProperties.background': '#111114',
    'paneProperties.backgroundType': 'solid',
    'paneProperties.vertGridProperties.color': '#18181A',
    'paneProperties.horzGridProperties.color': '#18181A',
    'paneProperties.crossHairProperties.color': '#27272B',
    'scalesProperties.fontSize': 14,
    'scalesProperties.lineColor': '#27272B',
    'scalesProperties.textColor': '#8D8F9E'
  };

  const UP_COLOR = '#0A9982';
  const DOWN_COLOR = '#F33546';
  const match = (a, b) => (typeof a === 'string' && typeof b === 'string' ? a.toLowerCase() === b.toLowerCase() : a === b);

  function roundTrip(target, read, values) {
    const old = {};
    const wanted = {};
    const touched = {};
    for (const [k, v] of Object.entries(values)) {
      let value;
      try { value = read(k); } catch { continue; }
      if (typeof v === typeof value && !match(v, value)) {
        old[k] = value;
        wanted[k] = v;
      }
    }
    try {
      if (Object.keys(wanted).length) target.applyOverrides(wanted);
    } catch {}
    for (const k of Object.keys(wanted)) {
      try {
        if (match(read(k), wanted[k])) touched[k] = wanted[k];
      } catch {}
    }
    return () => {
      const restore = {};
      for (const k of Object.keys(touched)) {
        try {
          if (match(read(k), touched[k])) restore[k] = old[k];
        } catch {}
      }
      try {
        if (Object.keys(restore).length) target.applyOverrides(restore);
      } catch {}
    };
  }

  const screenshotSpacing = t => {
    const w = t?.width?.();
    return Math.round((Number.isFinite(w) && w > 0 ? w / 68.4 : 26.45) * 100) / 100;
  };

  function setResolutionSafe(api, res) {
    return new Promise(resolve => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      try {
        const ret = api.setResolution(res, done);
        if (ret && typeof ret.then === 'function') ret.then(done, done);
        else setTimeout(done, 160);
      } catch {
        done();
      }
    });
  }

  const MIN_BAR_SPACING = 0.02;
  const BASE_ZOOM_BAR_SPACING = 6;
  const computeTargetBarSpacing = vz => Math.max(MIN_BAR_SPACING, Math.round((BASE_ZOOM_BAR_SPACING / vz) * 1000) / 1000);
  const computeAxisFontSize = vz => {
    if (vz <= 1) return 14;
    const uiZoom = 1 - 0.40 * (Math.log(vz) / Math.log(20));
    return Math.max(10, Math.round(14 - (1 - uiZoom) * 10));
  };

  function restoreAxisFont(s) {
    try { s?.axisFontUndo?.(); } catch {}
    if (s) {
      s.axisFontUndo = null;
      s.axisFontTarget = null;
    }
  }

  function clearViewZoomTimer(s) {
    if (s?.viewZoomRefitTimer) {
      clearTimeout(s.viewZoomRefitTimer);
      s.viewZoomRefitTimer = 0;
    }
  }

  function restoreViewZoomSpacing(s) {
    try {
      const st = s?.viewZoomState;
      if (!st) return;
      const t = s.api?.getTimeScale?.();
      const cur = t?.barSpacing?.();
      if (
        t
        && typeof t.setBarSpacing === 'function'
        && Number.isFinite(st.origSpacing)
        && Number.isFinite(cur)
        && Math.abs(cur - st.applied) < 0.08
      ) {
        t.setBarSpacing(st.origSpacing);
      }
    } catch {}
    if (s) s.viewZoomState = null;
  }

  function applyViewZoom(s) {
    try {
      const wantZoom = wantChartZoom();
      const vz = getViewZoom();
      if (!wantZoom) {
        clearViewZoomTimer(s);
        restoreAxisFont(s);
        restoreViewZoomSpacing(s);
        return;
      }

      const targetFont = computeAxisFontSize(vz);
      if ((wantPalette() || wantZoom) && s.axisFontTarget !== targetFont) {
        restoreAxisFont(s);
        const readFont = k => k.split('.').reduce((o, n) => o?.[n], s.api?.properties?.())?.value?.();
        s.axisFontUndo = roundTrip(s.api, readFont, { 'scalesProperties.fontSize': targetFont });
        s.axisFontTarget = targetFont;
      }

      const t = s.api?.getTimeScale?.();
      if (!t || typeof t.setBarSpacing !== 'function') return;
      if (typeof t.width === 'function' && !(t.width() > 0)) return;
      const sym = s.api?.symbol?.() || '';
      if (s.viewZoomState && sym !== s.viewZoomState.sym) clearViewZoomTimer(s);
      const barsObj = s.frame?.contentWindow?.chartWidget?.model?.()?.mainSeries?.()?.bars?.();
      if (typeof barsObj?.size === 'function' && !(barsObj.size() > 0)) return;

      const target = computeTargetBarSpacing(vz);
      const prev = s.viewZoomState;
      const zoomChanged = !prev || vz !== prev.zoom;
      const symChanged = !prev || sym !== prev.sym;
      if (zoomChanged || symChanged) {
        clearViewZoomTimer(s);
        const origSpacing = Number.isFinite(prev?.origSpacing) ? prev.origSpacing : t.barSpacing?.();
        t.setBarSpacing(target);
        const applied = t.barSpacing?.();
        s.viewZoomState = { zoom: vz, sym, applied, origSpacing, refitPending: true };
      }

      if (!s.viewZoomRefitTimer && s.viewZoomState?.refitPending) {
        s.viewZoomRefitTimer = setTimeout(() => {
          s.viewZoomRefitTimer = 0;
          if (sessions.get(s.frame) !== s) return;
          if (!wantChartZoom() || getViewZoom() !== vz) return;
          const curSym = s.api?.symbol?.() || '';
          if (curSym !== sym) return;
          const curT = s.api?.getTimeScale?.();
          const cur = curT?.barSpacing?.();
          if (Number.isFinite(cur) && Math.abs(cur - 6) < 0.25 && Math.abs(cur - target) > 0.25) {
            unlockMinBarSpacing(s);
            curT.setBarSpacing(target);
            if (s.viewZoomState) {
              s.viewZoomState.applied = curT.barSpacing?.();
              s.viewZoomState.refitPending = false;
            }
          } else if (s.viewZoomState) {
            s.viewZoomState.refitPending = false;
          }
        }, 320);
      }
    } catch {}
  }

  function attachPinchHandler(s) {
    try {
      if (!s?.doc?.addEventListener) return;
      if (s.pinchDoc === s.doc && s.pinchStop) return;
      s.pinchStop?.();
      const doc = s.doc;
      const onWheel = e => {
        if (!e.ctrlKey || e.shiftKey || e.altKey || !Number.isFinite(e.deltaY) || e.deltaY === 0) return;
        const cw = s.frame?.contentWindow;
        const ts = getInternalTimeScale(s);
        const innerModel = cw?.chartWidget?.model?.()?.model?.() || cw?.chartWidget?._model || ts?._model || null;
        if (!innerModel || typeof innerModel.zoomTime !== 'function') return;
        e.preventDefault();
        e.stopPropagation();
        unlockMinBarSpacing(s);
        const mainDiv = cw?.chartWidget?._mainDiv;
        const tsWidth = typeof ts?.width === 'function' ? ts.width() : ts?._width;
        let localX = Number.isFinite(tsWidth) && tsWidth > 0 ? tsWidth / 2 : 0;
        try {
          const rect = mainDiv?.getBoundingClientRect?.();
          if (rect && Number.isFinite(rect.left) && Number.isFinite(e.clientX)) {
            const lhs = Number.isFinite(cw?.chartWidget?._lhsAxesWidth) ? cw.chartWidget._lhsAxesWidth : 0;
            const candidate = e.clientX - rect.left - lhs;
            if (Number.isFinite(candidate)) {
              localX = Number.isFinite(tsWidth) && tsWidth > 0
                ? Math.max(0, Math.min(tsWidth, candidate))
                : Math.max(0, candidate);
            }
          }
        } catch {}
        const zoomDelta = Math.max(-1.5, Math.min(1.5, -e.deltaY * 0.14));
        try { innerModel.zoomTime(localX, zoomDelta, true); } catch {}
      };
      doc.addEventListener('wheel', onWheel, { passive: false, capture: true });
      s.pinchDoc = doc;
      s.pinchStop = () => {
        try { doc.removeEventListener('wheel', onWheel, { capture: true }); } catch {}
        if (s.pinchDoc === doc) s.pinchDoc = null;
      };
    } catch {}
  }

  function getInternalTimeScale(s) {
    try {
      const cw = s?.frame?.contentWindow;
      return (
        cw?.chartWidget?.model?.()?.model?.()?.timeScale?.()
        || cw?.chartWidget?._model?.timeScale?.()
        || s?.api?.getTimeScale?.()?._timeScale
        || null
      );
    } catch {
      return null;
    }
  }

  function unlockMinBarSpacing(s) {
    try {
      const ts = getInternalTimeScale(s);
      if (!ts || !ts._options || typeof ts._options !== 'object') return;
      if (s.origMinBarSpacing === undefined) {
        s.origMinBarSpacing = Number.isFinite(ts._options.minBarSpacing)
          ? ts._options.minBarSpacing
          : 0.5;
      }
      if (!Number.isFinite(ts._options.minBarSpacing) || ts._options.minBarSpacing > MIN_BAR_SPACING) {
        ts._options.minBarSpacing = MIN_BAR_SPACING;
      }
      if (typeof ts._minBarSpacing === 'number' && (!Number.isFinite(ts._minBarSpacing) || ts._minBarSpacing > MIN_BAR_SPACING)) {
        ts._minBarSpacing = MIN_BAR_SPACING;
      }
    } catch {}
  }

  function restoreMinBarSpacing(s) {
    try {
      if (typeof s?.origMinBarSpacing === 'number') {
        const ts = getInternalTimeScale(s);
        if (ts && ts._options && typeof ts._options === 'object') {
          ts._options.minBarSpacing = s.origMinBarSpacing;
        }
        if (ts && typeof ts._minBarSpacing === 'number') {
          ts._minBarSpacing = s.origMinBarSpacing;
        }
        delete s.origMinBarSpacing;
      }
    } catch {}
  }

  function defaultDensity(s) {
    try {
      if (s.densityChecked || document.visibilityState === 'hidden') return;
      const t = s.api.getTimeScale?.();
      if (!t || !(t.width?.() > 0)) return;
      const barsSize = s.frame.contentWindow?.chartWidget?.model?.()?.mainSeries?.()?.bars?.()?.size;
      if (typeof barsSize === 'function' && !(barsSize.call(s.frame.contentWindow.chartWidget.model().mainSeries().bars()) > 0)) return;
      if (!s.densityReady) {
        s.densityReady = true;
        return;
      }
      const old = t.barSpacing?.();
      s.densityChecked = true;
      if (!Number.isFinite(old) || Math.abs(old - 6) > 0.05) return;
      const val = screenshotSpacing(t);
      t.setBarSpacing(val);
      const applied = t.barSpacing();
      s.densityUndo = () => {
        try {
          if (Math.abs(t.barSpacing() - applied) < 0.05) t.setBarSpacing(old);
        } catch {}
      };
    } catch {}
  }

  async function restoreView(s) {
    const v = s.preset;
    s.preset = null;
    s.frame.removeAttribute('data-xxbb-preset-active');
    if (!v) return;
    try {
      const a = s.api;
      if (a.symbol?.() !== v.symbol || a.resolution?.() !== '1') return;
      const t = a.getTimeScale?.();
      if (!t) return;
      const unchanged = Math.abs(t.barSpacing() - v.applied) < 0.05;
      if (v.res !== '1') await setResolutionSafe(a, v.res);
      if (unchanged && a.symbol?.() === v.symbol && a.resolution?.() === v.res) {
        t.setBarSpacing(v.spacing);
      }
    } catch {}
  }

  async function togglePreset(s) {
    if (!s || s.presetBusy) return;
    s.presetBusy = true;
    try {
      if (s.preset) {
        await restoreView(s);
        return;
      }
      const a = s.api;
      const scale = a.getTimeScale?.();
      const symbol = a.symbol?.();
      const res = a.resolution?.();
      const spacing = scale?.barSpacing?.();
      if (typeof spacing !== 'number' || !Number.isFinite(spacing)) return;
      s.preset = { symbol, res, spacing };
      if (res !== '1') await setResolutionSafe(a, '1');
      if (sessions.get(s.frame) !== s || a.symbol?.() !== symbol || a.resolution?.() !== '1') {
        s.preset = null;
        s.frame.removeAttribute('data-xxbb-preset-active');
        return;
      }
      scale.setBarSpacing(screenshotSpacing(scale));
      s.preset.applied = scale.barSpacing();
      s.frame.dataset.xxbbPresetActive = 'true';
    } catch {
      s.preset = null;
      s.frame.removeAttribute('data-xxbb-preset-active');
    } finally {
      s.presetBusy = false;
    }
  }

  const vp = {
    'volume.color.0': v => v.palettes.volumePalette.colors[0].color,
    'volume.color.1': v => v.palettes.volumePalette.colors[1].color,
    'volume.transparency': v => v.styles.vol.transparency
  };

  function volume(session) {
    try {
      const a = session.api;
      const id = a.getAllStudies?.().find(x => /^volume$/i.test(x.name))?.id;
      if (id === session.volumeId) return;
      session.volumeUndo?.();
      session.volumeUndo = null;
      session.volumeId = id;
      if (id == null) return;
      const v = a.getStudyById?.(id);
      if (!v?.getStyleValues) return;
      session.volumeUndo = roundTrip(
        v,
        k => vp[k](v.getStyleValues()),
        { 'volume.color.0': DOWN_COLOR, 'volume.color.1': UP_COLOR, 'volume.transparency': 60 }
      );
    } catch {}
  }

  function applyFeatures(s, palette = wantPalette()) {
    unlockMinBarSpacing(s);
    attachPinchHandler(s);
    const wantZoom = wantChartZoom();
    if (wantZoom && s.densityUndo) {
      s.densityUndo();
      s.densityUndo = null;
      s.densityChecked = false;
      s.densityReady = false;
    }
    applyViewZoom(s);
    const wantDensity = !wantZoom && root.dataset.xxyyBasedbotChartDensity === 'on';
    if (wantDensity) {
      defaultDensity(s);
    } else {
      if (s.densityUndo) {
        s.densityUndo();
        s.densityUndo = null;
      }
      s.densityChecked = false;
      s.densityReady = false;
    }
    if (palette) {
      volume(s);
    } else if (s.volumeUndo) {
      s.volumeUndo();
      s.volumeUndo = null;
      s.volumeId = undefined;
    }
  }

  function drop(frame) {
    const s = sessions.get(frame);
    if (!s) return;
    clearViewZoomTimer(s);
    s.pinchStop?.();
    s.pinchStop = null;
    const reset = restoreView(s);
    restoreViewZoomSpacing(s);
    if (s.densityUndo) {
      s.densityUndo();
      reset.then(s.densityUndo);
    }
    restoreMinBarSpacing(s);
    restoreAxisFont(s);
    s.volumeUndo?.();
    s.undo?.();
    s.style?.remove?.();
    frame.removeAttribute('data-xxbb-chart');
    frame.removeAttribute('data-xxbb-preset-active');
    sessions.delete(frame);
  }

  let timer = 0;
  let lastPresetToken = root.dataset.xxyyBasedbotTriggerPreset || '';
  const forced = typeof matchMedia === 'function' ? matchMedia('(forced-colors: active)') : { matches: false };
  const wantPalette = () => root.dataset.xxyyBasedbotChart === 'xxyy' && !forced.matches;
  const getViewZoom = () => {
    const n = Number(root.dataset.xxyyBasedbotViewZoom);
    return Number.isFinite(n) && n > 1 ? Math.min(20, Math.max(1, n)) : 1;
  };
  const wantChartZoom = () => !forced.matches && root.dataset.xxyyBasedbotViewZoomChart === 'on' && getViewZoom() > 1;
  const isEnabled = () => wantPalette() || wantChartZoom();
  const isHidden = () => typeof document !== 'undefined' && document.hidden === true;

  function stopTimer() {
    if (timer) {
      clearInterval(timer);
      timer = 0;
    }
  }

  function sync() {
    if (!isEnabled()) {
      for (const f of [...sessions.keys()]) drop(f);
      stopTimer();
      return;
    }
    if (isHidden()) {
      stopTimer();
      return;
    }

    for (const f of [...sessions.keys()]) {
      if (!f.isConnected) drop(f);
    }
    if (!timer) {
      timer = setInterval(() => {
        if (!isHidden()) sync();
      }, 1800);
    }

    const palette = wantPalette();
    for (const f of document.querySelectorAll(selector)) {
      try {
        const rawSrc = f.getAttribute('src') || '';
        const sameOrigin = !rawSrc
          || rawSrc === 'about:blank'
          || rawSrc.startsWith('blob:')
          || new URL(rawSrc, location.href).origin === location.origin;
        if (!sameOrigin) continue;

        const doc = f.contentDocument;
        const api = f.contentWindow?.tradingViewApi?.activeChart?.()
          || f.contentWindow?.tvWidget?.activeChart?.();
        const series = api?.getSeries?.();
        if (!doc?.head || !api?.applyOverrides || !api?.properties) continue;

        const cp = 'mainSeriesProperties.candleStyle.';
        const overrides = {
          ...base,
          [cp + 'upColor']: UP_COLOR,
          [cp + 'downColor']: DOWN_COLOR,
          [cp + 'borderUpColor']: UP_COLOR,
          [cp + 'borderDownColor']: DOWN_COLOR,
          [cp + 'wickUpColor']: UP_COLOR,
          [cp + 'wickDownColor']: DOWN_COLOR
        };
        const read = k => {
          if (k.startsWith(cp) && typeof series?.chartStyleProperties === 'function') {
            try {
              const val = series.chartStyleProperties(1)?.[k.slice(cp.length)];
              if (val !== undefined) return val;
            } catch {}
          }
          return k.split('.').reduce((o, n) => o?.[n], api.properties())?.value?.();
        };

        const prev = sessions.get(f);
        if (prev?.doc === doc) {
          const apiChanged = prev.api !== api;
          if (apiChanged) {
            clearViewZoomTimer(prev);
            prev.viewZoomState = null;
            prev.axisFontUndo = null;
            prev.axisFontTarget = null;
            prev.api = api;
            prev.volumeId = undefined;
            prev.volumeUndo = null;
            prev.densityChecked = false;
            prev.densityReady = false;
            prev.densityUndo = null;
          }
          if (palette) {
            if (apiChanged || !prev.paletteOn) {
              if (!apiChanged) restoreAxisFont(prev);
              prev.undo = roundTrip(api, read, overrides);
              prev.paletteOn = true;
            }
            if (!prev.style) {
              const style = doc.createElement('style');
              style.dataset.xxbbChartChrome = '';
              style.textContent = frameCSS;
              doc.head.append(style);
              prev.style = style;
            } else if (prev.style.isConnected === false && doc.head) {
              doc.head.append(prev.style);
            }
            if (f.getAttribute('data-xxbb-chart') !== 'xxyy') {
              f.setAttribute('data-xxbb-chart', 'xxyy');
            }
          } else if (prev.paletteOn) {
            restoreAxisFont(prev);
            prev.volumeUndo?.();
            prev.volumeUndo = null;
            prev.volumeId = undefined;
            prev.undo?.();
            prev.undo = null;
            prev.style?.remove?.();
            prev.style = null;
            f.removeAttribute('data-xxbb-chart');
            prev.paletteOn = false;
          }
          applyFeatures(prev, palette);
          continue;
        }
        drop(f);

        let undo = null;
        let style = null;
        if (palette) {
          undo = roundTrip(api, read, overrides);
          style = doc.createElement('style');
          style.dataset.xxbbChartChrome = '';
          style.textContent = frameCSS;
          doc.head.append(style);
        }

        const s = { api, doc, style, undo, paletteOn: palette, frame: f };
        sessions.set(f, s);
        applyFeatures(s, palette);
        if (palette) f.setAttribute('data-xxbb-chart', 'xxyy');
      } catch {}
    }

    const token = root.dataset.xxyyBasedbotTriggerPreset || '';
    if (token && token !== lastPresetToken) {
      lastPresetToken = token;
      const first = sessions.values().next().value;
      if (first) togglePreset(first);
    }
  }

  let cachedSpaRoot = null;
  let cachedSpaRouter = null;
  let lastSpaHref = '';
  let lastSpaTs = 0;

  function inspectBasedbotRouter(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const isAppRouter = o => (
      o && typeof o === 'object'
      && typeof o.push === 'function'
      && typeof o.replace === 'function'
      && (
        typeof o.prefetch === 'function'
        || typeof o.refresh === 'function'
        || typeof o.back === 'function'
        || typeof o.forward === 'function'
        || typeof o.reload === 'function'
      )
    );
    if (isAppRouter(obj)) return obj;
    if (isAppRouter(obj.router)) return obj.router;
    if (isAppRouter(obj.appRouter)) return obj.appRouter;
    if (isAppRouter(obj.value)) return obj.value;
    return null;
  }

  function findFiberOnEl(el) {
    if (!el || typeof el !== 'object') return null;
    try {
      for (const k of Object.keys(el)) {
        if (k.startsWith('__reactFiber$') || k.startsWith('__reactContainer$')) {
          const f = el[k];
          if (f && typeof f === 'object') return f;
        }
      }
    } catch {}
    return null;
  }

  function scanFiberForRouter(fiber) {
    if (!fiber || typeof fiber !== 'object') return null;
    for (const candidate of [fiber.memoizedProps, fiber.pendingProps, fiber.stateNode]) {
      if (!candidate || typeof candidate !== 'object') continue;
      const hit = inspectBasedbotRouter(candidate);
      if (hit) return hit;
    }
    let ctxItem = fiber.dependencies?.firstContext;
    let ctxSteps = 0;
    while (ctxItem && ctxSteps++ < 24) {
      const hit = inspectBasedbotRouter(ctxItem.memoizedValue);
      if (hit) return hit;
      ctxItem = ctxItem.next;
    }
    let hook = fiber.memoizedState;
    let hookSteps = 0;
    while (hook && typeof hook === 'object' && hookSteps++ < 32) {
      const hit = inspectBasedbotRouter(hook.memoizedState);
      if (hit) return hit;
      hook = hook.next;
    }
    return null;
  }

  function findBasedbotSpaRouter() {
    const hosts = [
      document.getElementById?.('__next'),
      document.body?.firstElementChild,
      document.body,
      document.documentElement
    ].filter(Boolean);
    if (!hosts.length) return null;
    if (
      cachedSpaRoot
      && cachedSpaRoot.isConnected !== false
      && cachedSpaRouter
      && typeof cachedSpaRouter.push === 'function'
    ) {
      return cachedSpaRouter;
    }

    // Fast upward .return walk from interactive nav elements reaches RouterContext.Provider in <25 steps
    for (const el of [
      document.querySelector?.('header a[href="/trackers"]'),
      document.querySelector?.('header'),
      document.querySelector?.('main'),
      document.querySelector?.('.footer-bar')
    ]) {
      let cur = findFiberOnEl(el);
      let upSteps = 0;
      while (cur && upSteps++ < 64) {
        const hit = scanFiberForRouter(cur);
        if (hit) {
          cachedSpaRoot = hosts[0];
          cachedSpaRouter = hit;
          return hit;
        }
        cur = cur.return;
      }
    }

    const roots = [];
    const seenRoots = new Set();
    const pushRoot = f => {
      if (f && typeof f === 'object' && !seenRoots.has(f)) {
        seenRoots.add(f);
        roots.push(f);
      }
    };
    for (const host of hosts) {
      try {
        for (const k of Object.keys(host)) {
          if (k.startsWith('__reactContainer$') || k.startsWith('__reactFiber$')) {
            const f = host[k];
            pushRoot(f);
            pushRoot(f?.stateNode?.current);
          }
        }
        pushRoot(host._reactRootContainer?._internalRoot?.current);
      } catch {}
    }

    const visited = new Set();
    const queue = [...roots];
    let qi = 0;
    let steps = 0;

    while (qi < queue.length && steps < 5000) {
      const fiber = queue[qi++];
      if (!fiber || typeof fiber !== 'object' || visited.has(fiber)) continue;
      visited.add(fiber);
      steps++;

      const hit = scanFiberForRouter(fiber);
      if (hit) {
        cachedSpaRoot = hosts[0];
        cachedSpaRouter = hit;
        return hit;
      }

      if (fiber.child) queue.push(fiber.child);
      if (fiber.sibling) queue.push(fiber.sibling);
    }
    return null;
  }

  function spaNavigateBasedbot(rawHref) {
    const raw = String(rawHref || '').trim();
    if (!raw) return false;
    let u;
    try {
      u = new URL(raw, location.href);
      if (u.origin !== location.origin) return false;
    } catch {
      return false;
    }
    const targetPath = u.pathname + u.search + u.hash;
    const now = Date.now();
    if (targetPath === lastSpaHref && now - lastSpaTs < 35) return true;
    lastSpaHref = targetPath;
    lastSpaTs = now;

    root.removeAttribute?.('data-xxbb-spa-nav');
    if (root.dataset) delete root.dataset.xxbbSpaNav;

    const currentPath = (location.pathname || '') + (location.search || '') + (location.hash || '');
    if (targetPath === currentPath) {
      root.setAttribute?.('data-xxbb-spa-nav-ack', targetPath);
      return true;
    }

    let handledByRouter = false;
    try {
      const nextRouter = window.next?.router;
      if (nextRouter && typeof nextRouter.push === 'function') {
        const ret = nextRouter.push(targetPath);
        if (ret && typeof ret.catch === 'function') ret.catch(() => {});
        handledByRouter = true;
      }
    } catch {}

    if (!handledByRouter) {
      const fiberRouter = findBasedbotSpaRouter();
      if (fiberRouter) {
        try {
          const ret = fiberRouter.push(targetPath);
          if (ret && typeof ret.catch === 'function') ret.catch(() => {});
          handledByRouter = true;
        } catch {
          cachedSpaRouter = null;
        }
      }
    }

    const hasNextApp = Boolean(document.getElementById?.('__next'));
    if (!handledByRouter) {
      let handledByLink = false;
      try {
        const links = [...(document.querySelectorAll?.('a[href]') || [])];
        // Prefer header/footer navigation links over body content links
        links.sort((a, b) => {
          const aNav = a.closest?.('header, nav, .footer-bar') ? 0 : 1;
          const bNav = b.closest?.('header, nav, .footer-bar') ? 0 : 1;
          return aNav - bNav;
        });
        for (const existingLink of links) {
          if (existingLink.closest?.('[data-xxbb-sb-dock], [data-xxbb-sb], [data-xxbb-quicknav-pop]')) continue;
          const rawAttr = existingLink.getAttribute?.('href') || '';
          if (!rawAttr) continue;
          try {
            const linkUrl = new URL(rawAttr, location.href);
            if (linkUrl.origin === location.origin && (linkUrl.pathname + linkUrl.search + linkUrl.hash) === targetPath) {
              existingLink.click?.();
              handledByLink = true;
              break;
            }
          } catch {}
        }
      } catch {}
      if (handledByLink) {
        if (hasNextApp && typeof location?.assign === 'function') {
          setTimeout(() => {
            const nowPath = (location.pathname || '') + (location.search || '') + (location.hash || '');
            if (nowPath !== targetPath) location.assign(targetPath);
          }, 350);
        }
      } else if (hasNextApp && typeof location?.assign === 'function') {
        location.assign(targetPath);
      } else {
        try {
          window.history?.pushState?.({}, '', targetPath);
          const popEv = typeof PopStateEvent === 'function'
            ? new PopStateEvent('popstate', { state: {} })
            : { type: 'popstate', state: {} };
          window.dispatchEvent?.(popEv);
        } catch {}
      }
    }

    root.setAttribute?.('data-xxbb-spa-nav-ack', targetPath);
    setTimeout(sync, 40);
    return true;
  }

  function onSpaNavEvent(ev) {
    const detailHref = typeof ev?.detail === 'string'
      ? ev.detail
      : (ev?.detail?.href || root.getAttribute?.('data-xxbb-spa-nav') || root.dataset?.xxbbSpaNav || '');
    if (detailHref) spaNavigateBasedbot(detailHref);
  }

  function handleRootMutation(records) {
    const navAttr = root.getAttribute?.('data-xxbb-spa-nav') || root.dataset?.xxbbSpaNav || '';
    if (navAttr) spaNavigateBasedbot(navAttr);
    else if (
      Array.isArray(records)
      && records.length > 0
      && records.every(r => r?.type === 'attributes' && r.attributeName === 'data-xxbb-spa-nav')
    ) {
      return;
    }
    sync();
  }

  globalThis.xxBasedbotChartHelpers = { findBasedbotSpaRouter, spaNavigateBasedbot };

  root.addEventListener?.('xxbb:spa-nav', onSpaNavEvent);
  window.addEventListener('xxbb:spa-nav', onSpaNavEvent);
  new MutationObserver(handleRootMutation).observe(root, {
    attributes: true,
    attributeFilter: [
      'data-xxyy-basedbot-chart',
      'data-xxyy-basedbot-view-zoom',
      'data-xxyy-basedbot-view-zoom-chart',
      'data-xxyy-basedbot-chart-density',
      'data-xxyy-basedbot-trigger-preset',
      'data-xxbb-spa-nav',
      'class'
    ]
  });
  document.addEventListener?.('visibilitychange', () => {
    if (isHidden()) stopTimer();
    else sync();
  });
  window.addEventListener('pagehide', () => {
    stopTimer();
    for (const f of [...sessions.keys()]) drop(f);
  });
  window.addEventListener('pageshow', sync);
  sync();
})();
