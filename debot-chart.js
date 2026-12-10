/* MAIN world, top frame only on debot.ai. Applies and cleanly restores XXYY TradingView palette, density, and 1m preset. */
(() => {
  if (
    typeof window === 'undefined'
    || typeof top === 'undefined'
    || top !== window
    || typeof location === 'undefined'
    || typeof document === 'undefined'
    || !/(?:^|\.)debot\.ai$/i.test(location.hostname || '')
  ) {
    return;
  }

  const root = document.documentElement;
  const selector = 'iframe[id^="tradingview_"], iframe[title="Financial Chart"], iframe[src*="tradingview"], #global-tv-chart-container iframe';
  const sessions = new Map();

  const frameCSS = `:root{
    --dt-bg-color:#111114!important;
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
    s.frame.removeAttribute('data-xxdb-preset-active');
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
        s.frame.removeAttribute('data-xxdb-preset-active');
        return;
      }
      scale.setBarSpacing(screenshotSpacing(scale));
      s.preset.applied = scale.barSpacing();
      s.frame.dataset.xxdbPresetActive = 'true';
    } catch {
      s.preset = null;
      s.frame.removeAttribute('data-xxdb-preset-active');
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
    const wantDensity = !wantZoom && root.dataset.xxyyDebotChartDensity === 'on';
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
    frame.removeAttribute('data-xxdb-chart');
    frame.removeAttribute('data-xxdb-preset-active');
    sessions.delete(frame);
  }

  let timer = 0;
  let lastPresetToken = root.dataset.xxyyDebotTriggerPreset || '';
  const forced = typeof matchMedia === 'function' ? matchMedia('(forced-colors: active)') : { matches: false };
  const wantPalette = () => root.dataset.xxyyDebotChart === 'xxyy' && !forced.matches;
  const getViewZoom = () => {
    const n = Number(root.dataset.xxyyDebotViewZoom);
    return Number.isFinite(n) && n > 1 ? Math.min(20, Math.max(1, n)) : 1;
  };
  const wantChartZoom = () => !forced.matches && root.dataset.xxyyDebotViewZoomChart === 'on' && getViewZoom() > 1;
  const isEnabled = () => wantPalette() || wantChartZoom();
  const isHidden = () => typeof document !== 'undefined' && document.hidden === true;
  let tapDisabled = false;
  let disabledCleaned = false;
  let spaSyncTimer = 0;
  let cachedChartPath = '';
  let cachedChartFrames = [];
  let lastChartScanAt = 0;
  let cachedMetricsPath = '';
  let cachedMetricsHost = null;
  let lastMetricsFallbackAt = 0;

  const isTapDisabled = () => tapDisabled || root?.getAttribute?.('data-xxyy-tap-disabled') === 'true';

  function stopTimer() {
    if (timer) {
      clearInterval(timer);
      timer = 0;
    }
  }

  function teardownDisabled() {
    stopTimer();
    if (spaSyncTimer) {
      clearTimeout(spaSyncTimer);
      spaSyncTimer = 0;
    }
    for (const f of [...sessions.keys()]) drop(f);
    if (!disabledCleaned) {
      disabledCleaned = true;
      try { root?.removeAttribute?.('data-xxdb-spa-nav-ack'); } catch {}
      try {
        for (const el of document.querySelectorAll?.('[data-xxdb-chart], [data-xxdb-preset-active]') || []) {
          el.removeAttribute?.('data-xxdb-chart');
          el.removeAttribute?.('data-xxdb-preset-active');
        }
      } catch {}
    }
  }

  function applyChartOverrides(api, series) {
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
    return roundTrip(api, read, overrides);
  }

  const DB_METRICS_LS_KEY = 'xxdb_tok_metrics_v1';
  let lastDbFiberMetricsAt = 0;
  let lastDbFiberMetricsReq = '';

  function normDbFiberChain(raw = '') {
    const s = String(raw || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return '';
    const map = {
      '-1': 'solana', '501': 'solana', sol: 'solana', solana: 'solana',
      '1': 'eth', ethereum: 'eth', eth: 'eth',
      '56': 'bsc', bnb: 'bsc', bsc: 'bsc',
      '8453': 'base', base: 'base',
      '42161': 'arbitrum', arb: 'arbitrum', arbitrum: 'arbitrum',
      '10': 'optimism', op: 'optimism', optimism: 'optimism',
      '137': 'polygon', matic: 'polygon', pol: 'polygon', polygon: 'polygon',
      '43114': 'avalanche', avax: 'avalanche', avalanche: 'avalanche',
      '196': 'xlayer', okb: 'xlayer', 'x-layer': 'xlayer', x_layer: 'xlayer', xlayer: 'xlayer',
      '143': 'monad', mon: 'monad', monad: 'monad',
      hype: 'hyperevm', hyperliquid: 'hyperevm', hyper_evm: 'hyperevm', 'hyper-evm': 'hyperevm', hyperevm: 'hyperevm',
      ely: 'elysium', lava: 'elysium', elysium: 'elysium',
      rbh: 'robinhood', robinhood: 'robinhood',
      pros: 'pharos', pharos: 'pharos',
      trx: 'tron', tron: 'tron',
      berachain: 'bera', bera: 'bera',
      mnt: 'mantle', mantle: 'mantle',
      zk: 'zksync', zksync: 'zksync'
    };
    return map[s] || s;
  }

  function parseDbFiberNum(raw, isRatio = false) {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return NaN;
    if (typeof raw === 'object') {
      const inner = raw.percent ?? raw.pct ?? raw.value ?? raw.change ?? raw['24h'];
      if (inner !== undefined && inner !== null && typeof inner !== 'object') {
        return parseDbFiberNum(inner, isRatio || raw.percent !== undefined);
      }
      return NaN;
    }
    const str = String(raw).trim();
    if (!str || /^(?:--|—|-|null|undefined|nan|infinity)$/i.test(str)) return NaN;
    const hasPct = str.endsWith('%');
    const n = Number((hasPct ? str.slice(0, -1).trim() : str).replace(/,/g, ''));
    if (!Number.isFinite(n)) return NaN;
    return (isRatio && !hasPct) ? (n * 100) : n;
  }

  function formatDbFiberPct(num) {
    if (!Number.isFinite(num)) return '';
    const rounded = Math.abs(num) >= 100 ? num.toFixed(1) : num.toFixed(2);
    const clean = rounded.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
    if (clean === '-0' || clean === '+0') return '0%';
    return (num > 0 ? '+' : '') + clean + '%';
  }

  function extractDb24hNum(obj) {
    if (!obj || typeof obj !== 'object') return NaN;
    const sources = [obj];
    for (const sub of ['token', 'baseToken', 'base_token', 'tokenInfo', 'token_info', 'market_info', 'marketInfo', 'pair', 'stats', 'metrics']) {
      if (obj[sub] && typeof obj[sub] === 'object' && !Array.isArray(obj[sub])) sources.push(obj[sub]);
    }
    for (const s of sources) {
      for (const k of ['percent_24h', 'percent24h']) {
        const n = parseDbFiberNum(s[k], true);
        if (Number.isFinite(n)) return n;
      }
      if (s.metrics && typeof s.metrics === 'object' && s.metrics['24h'] !== undefined) {
        const n = parseDbFiberNum(s.metrics['24h'], true);
        if (Number.isFinite(n)) return n;
      }
      if (s['24h'] !== undefined && (s === obj.metrics || typeof s['24h'] === 'object')) {
        const n = parseDbFiberNum(s['24h'], true);
        if (Number.isFinite(n)) return n;
      }
      for (const k of ['pct24hNum', 'pct24h', 'price_change_24h', 'priceChange24h', 'price_change_percent_24h', 'priceChangePercent24h', 'pct_24h', 'change_24h', 'change24h']) {
        const n = parseDbFiberNum(s[k], false);
        if (Number.isFinite(n)) return n;
      }
    }
    return NaN;
  }

  function syncDebotFiberMetrics(force = false) {
    if (isTapDisabled()) return 0;
    const now = Date.now();
    const curPath = String(location?.pathname || '');
    if (cachedMetricsPath !== curPath) {
      cachedMetricsPath = curPath;
      cachedMetricsHost = null;
      lastMetricsFallbackAt = 0;
    }
    const req = root.dataset?.xxyyDbSyncMetrics || '';
    const reqChanged = Boolean(req && req !== lastDbFiberMetricsReq);
    if (reqChanged) lastDbFiberMetricsReq = req;
    if (!force && !reqChanged && lastDbFiberMetricsAt > 0 && now - lastDbFiberMetricsAt < 450) return 0;
    lastDbFiberMetricsAt = now;
    if (typeof localStorage === 'undefined' || typeof document === 'undefined') return 0;

    const extracted = new Map();
    const record = (chRaw, addrRaw, num) => {
      const addr = String(addrRaw || '').trim().replace(/^\d+_/, '');
      if (!addr || !Number.isFinite(num)) return;
      const ch = normDbFiberChain(chRaw);
      if (!ch) return;
      const key = ch + ':' + (/^0x/i.test(addr) ? addr.toLowerCase() : addr);
      extracted.set(key, num);
    };

    const pRaw = String(location?.pathname || '');
    const mPath = pRaw.match(/\/token\/([a-z0-9_-]{2,20})\/([^/?#]+)/i) || pRaw.match(/^\/([a-z0-9_-]{2,20})\/token\/([^/?#]+)/i);
    const routeChain = mPath ? normDbFiberChain(mPath[1]) : '';
    let routeAddr = '';
    try { routeAddr = mPath ? decodeURIComponent(mPath[2]).trim().replace(/^\d+_/, '') : ''; } catch {}
    const routeNormAddr = routeAddr ? (/^0x/i.test(routeAddr) ? routeAddr.toLowerCase() : routeAddr) : '';

    const seenClients = new WeakSet();
    const harvestArr = (arr, defCh) => {
      if (!Array.isArray(arr)) return;
      for (let i = 0; i < arr.length && i < 120; i++) {
        const raw = arr[i];
        if (!raw || typeof raw !== 'object') continue;
        const tok = (raw.token && typeof raw.token === 'object') ? raw.token : raw;
        const addr = String(tok.address || tok.token_address || tok.tokenAddress || raw.address || '').trim().replace(/^\d+_/, '');
        if (!addr) continue;
        const n = extractDb24hNum(raw);
        if (Number.isFinite(n)) record(tok.chain || tok.chainId || raw.chain || raw.chainId || defCh, addr, n);
      }
    };
    const harvestClient = (client, defCh) => {
      if (!client || seenClients.has(client) || typeof client.getQueryCache !== 'function') return;
      seenClients.add(client);
      try {
        for (const q of client.getQueryCache()?.getAll?.() || []) {
          const d = q?.state?.data;
          if (!d || typeof d !== 'object') continue;
          for (const a of [d, d.data, d.tokens, d.items, d.list]) if (Array.isArray(a)) harvestArr(a, defCh);
          if (!Array.isArray(d)) {
            const s = d.token || d.data?.token || d.data || d;
            const addr = String(s?.address || s?.token_address || s?.tokenAddress || routeAddr || '').trim().replace(/^\d+_/, '');
            const n = extractDb24hNum(s);
            if (addr && Number.isFinite(n)) record(s?.chain || s?.chainId || defCh, addr, n);
          }
        }
      } catch {}
    };
    const inspectBag = (bag, hop) => {
      if (!bag || typeof bag !== 'object') return;
      if (typeof bag.value?.getQueryCache === 'function') harvestClient(bag.value, routeChain);
      if (typeof bag.getQueryCache === 'function') harvestClient(bag, routeChain);
      for (const a of [bag.data, bag.tokens, bag.items]) if (Array.isArray(a)) harvestArr(a, routeChain);
      for (const cand of [
        bag, bag.token, bag.data, bag.tokenData, bag.tokenInfo, bag.baseToken,
        bag.marketInfo, bag.market_info, bag.detail, bag.pageProps?.token, bag.pageProps?.data
      ]) {
        if (!cand || typeof cand !== 'object' || Array.isArray(cand)) continue;
        const addr = String(cand.address || cand.token_address || cand.tokenAddress || cand.mint || '').trim().replace(/^\d+_/, '');
        const effAddr = addr || (hop < 10 ? routeAddr : '');
        if (!effAddr) continue;
        const n = extractDb24hNum(cand);
        if (Number.isFinite(n)) {
          const normA = /^0x/i.test(effAddr) ? effAddr.toLowerCase() : effAddr;
          if (!routeNormAddr || normA === routeNormAddr || addr) {
            record(cand.chain || cand.chainId || routeChain, effAddr, n);
          }
        }
      }
    };

    try {
      const nextPp = window.__NEXT_DATA__?.props?.pageProps;
      if (nextPp && typeof nextPp === 'object') inspectBag(nextPp, 0);
    } catch {}

    const findFiber = el => {
      if (!el || typeof el !== 'object') return null;
      try {
        for (const k of Object.keys(el)) {
          if (k.startsWith('__reactFiber$') || k.startsWith('__reactContainer$')) return el[k];
        }
      } catch {}
      return null;
    };
    const findProps = el => {
      if (!el || typeof el !== 'object') return null;
      try {
        for (const k of Object.keys(el)) {
          if (k.startsWith('__reactProps$')) return el[k];
        }
      } catch {}
      return null;
    };

    const inspectSeed = seed => {
      if (!seed) return false;
      const beforeSize = extracted.size;
      inspectBag(findProps(seed), 0);
      let f = findFiber(seed);
      for (let hop = 0; f && hop < 40; hop++, f = f.return) {
        inspectBag(f.memoizedProps, hop);
        if (f.pendingProps && f.pendingProps !== f.memoizedProps) inspectBag(f.pendingProps, hop);
        let ctxItem = f.dependencies?.firstContext;
        let ctxSteps = 0;
        while (ctxItem && ctxSteps++ < 12) {
          inspectBag(ctxItem.memoizedValue, hop);
          ctxItem = ctxItem.next;
        }
        let hook = f.memoizedState;
        let hookSteps = 0;
        while (hook && typeof hook === 'object' && hookSteps++ < 16) {
          if (hook.memoizedState && typeof hook.memoizedState === 'object') inspectBag(hook.memoizedState, hop);
          hook = hook.next;
        }
      }
      return extracted.size > beforeSize;
    };

    let usedCachedHost = false;
    if (cachedMetricsHost && cachedMetricsHost.isConnected) {
      usedCachedHost = inspectSeed(cachedMetricsHost);
    } else {
      cachedMetricsHost = null;
    }

    if (!usedCachedHost && (force || reqChanged || lastMetricsFallbackAt === 0 || now - lastMetricsFallbackAt >= 1500)) {
      lastMetricsFallbackAt = now;
      const seeds = [
        document.querySelector?.('[data-xxdb-header-24h-host="true"]'),
        document.querySelector?.('[data-horizontal-scroll-indicators="tokenHeader"]'),
        document.querySelector?.('[data-xxdb-token-bar="true"]'),
        document.querySelector?.('h1'),
        document.querySelector?.('iframe[id^="tradingview_"], iframe[title="Financial Chart"], #global-tv-chart-container iframe'),
        document.querySelector?.('.page-wrapper'),
        document.querySelector?.('main'),
        document.getElementById?.('root'),
        document.body?.firstElementChild
      ].filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 16);

      for (const seed of seeds) {
        if (inspectSeed(seed) && !cachedMetricsHost) {
          cachedMetricsHost = seed;
        }
        if (routeChain && routeNormAddr && extracted.has(routeChain + ':' + routeNormAddr)) {
          cachedMetricsHost = seed;
          break;
        }
      }
    }

    if (!extracted.size) return 0;
    let changed = 0;
    try {
      let map = JSON.parse(localStorage.getItem(DB_METRICS_LS_KEY) || '{}');
      if (!map || typeof map !== 'object' || Array.isArray(map)) map = {};
      const touched = [];
      for (const [key, num] of extracted.entries()) {
        const text = formatDbFiberPct(num);
        if (!text) continue;
        const prev = map[key];
        if (!prev || prev.pct24h !== text || prev.pct24hNum !== num) {
          map[key] = { ...(prev && typeof prev === 'object' ? prev : {}), pct24h: text, pct24hNum: num, ts: now };
          touched.push(key);
          changed++;
        }
      }
      if (changed > 0) {
        const entries = Object.entries(map);
        if (entries.length > 260) {
          entries.sort((a, b) => (Number(b[1]?.ts) || 0) - (Number(a[1]?.ts) || 0));
          map = Object.fromEntries(entries.slice(0, 260));
        }
        localStorage.setItem(DB_METRICS_LS_KEY, JSON.stringify(map));
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
          try {
            window.dispatchEvent(typeof CustomEvent === 'function'
              ? new CustomEvent('xxdb:tok-metrics-updated', { detail: { keys: touched } })
              : Object.assign(new Event('xxdb:tok-metrics-updated'), { detail: { keys: touched } }));
          } catch {}
        }
      }
    } catch {}
    return changed;
  }

  function sync(arg) {
    if (isTapDisabled()) {
      teardownDisabled();
      return;
    }
    disabledCleaned = false;
    const reqNow = root.dataset?.xxyyDbSyncMetrics || '';
    const forceFiber = arg === true || Boolean(reqNow && reqNow !== lastDbFiberMetricsReq);
    if (!isHidden() && root.getAttribute?.('data-xxyy-debot-mode') === 'xxyy') {
      try { syncDebotFiberMetrics(forceFiber); } catch {}
    }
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
        if (isTapDisabled()) {
          teardownDisabled();
          return;
        }
        if (!isHidden()) sync();
      }, 1800);
    }

    const curPath = String(location?.pathname || '');
    const now = Date.now();
    if (cachedChartPath !== curPath) {
      cachedChartPath = curPath;
      cachedChartFrames = [];
      lastChartScanAt = 0;
    }
    const hadConnected = cachedChartFrames.length > 0;
    cachedChartFrames = cachedChartFrames.filter(f => f && f.isConnected);
    if (
      cachedChartFrames.length === 0
      && (arg === true || hadConnected || lastChartScanAt === 0 || now - lastChartScanAt >= 900)
    ) {
      lastChartScanAt = now;
      cachedChartFrames = Array.from(document.querySelectorAll(selector) || []);
    }

    const palette = wantPalette();
    for (const f of cachedChartFrames) {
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
              prev.undo = applyChartOverrides(api, series);
              prev.paletteOn = true;
            }
            if (!prev.style?.isConnected) {
              const style = doc.createElement('style');
              style.dataset.xxdbChartChrome = '';
              style.textContent = frameCSS;
              doc.head.append(style);
              prev.style = style;
            }
            if (f.getAttribute('data-xxdb-chart') !== 'xxyy') {
              f.setAttribute('data-xxdb-chart', 'xxyy');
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
            f.removeAttribute('data-xxdb-chart');
            prev.paletteOn = false;
          }
          applyFeatures(prev, palette);
          continue;
        }
        drop(f);

        let undo = null;
        let style = null;
        if (palette) {
          undo = applyChartOverrides(api, series);
          style = doc.createElement('style');
          style.dataset.xxdbChartChrome = '';
          style.textContent = frameCSS;
          doc.head.append(style);
        }

        const s = { api, doc, style, undo, paletteOn: palette, frame: f };
        sessions.set(f, s);
        applyFeatures(s, palette);
        if (palette) f.setAttribute('data-xxdb-chart', 'xxyy');
      } catch {}
    }

    const token = root.dataset.xxyyDebotTriggerPreset || '';
    if (token && token !== lastPresetToken) {
      lastPresetToken = token;
      const first = sessions.values().next().value;
      if (first) togglePreset(first);
    }
  }

  let cachedSpaRoot = null;
  let cachedSpaNav = null;
  let cachedSpaPath = '';
  let cachedSpaExhausted = false;
  let cachedSpaFailRoot = null;
  let cachedSpaFailPath = '';
  let lastSpaFailAt = 0;
  let lastSpaHref = '';
  let lastSpaTs = 0;

  function inspectCandidateRouter(obj) {
    if (!obj || typeof obj !== 'object') return null;
    if (typeof obj.navigate === 'function' && (obj.state || obj.routes || typeof obj.subscribe === 'function')) {
      return { kind: 'router', ref: obj };
    }
    if (obj.router && typeof obj.router.navigate === 'function') {
      return { kind: 'router', ref: obj.router };
    }
    if (obj.navigator && typeof obj.navigator.push === 'function') {
      return { kind: 'navigator', ref: obj.navigator };
    }
    if (typeof obj.push === 'function' && ('createHref' in obj || 'encodeLocation' in obj || 'listen' in obj || 'location' in obj)) {
      return { kind: 'navigator', ref: obj };
    }
    if (obj.history && typeof obj.history.push === 'function') {
      return { kind: 'navigator', ref: obj.history };
    }
    return null;
  }

  function findDebotSpaNavigator() {
    if (isTapDisabled()) return null;
    const appRoot = document.getElementById?.('root') || document.querySelector?.('#root') || null;
    if (!appRoot) return null;
    const curPath = String(location?.pathname || '');
    if (
      cachedSpaRoot === appRoot
      && cachedSpaRoot.isConnected !== false
      && cachedSpaPath === curPath
      && cachedSpaNav
      && (cachedSpaNav.kind === 'router' || cachedSpaExhausted)
      && (typeof cachedSpaNav.ref?.push === 'function' || typeof cachedSpaNav.ref?.navigate === 'function')
    ) {
      return cachedSpaNav;
    }
    const now = Date.now();
    if (cachedSpaFailRoot === appRoot && cachedSpaFailPath === curPath && lastSpaFailAt > 0 && now - lastSpaFailAt < 1200) {
      return null;
    }

    const roots = [];
    for (const host of [appRoot, appRoot.firstElementChild].filter(Boolean)) {
      try {
        for (const k of Object.keys(host)) {
          if (k.startsWith('__reactContainer$') || k.startsWith('__reactFiber$')) {
            if (host[k]) roots.push(host[k]);
          }
        }
        if (host._reactRootContainer?._internalRoot?.current) {
          roots.push(host._reactRootContainer._internalRoot.current);
        }
      } catch {}
    }

    const visited = new Set();
    const queue = [...roots];
    let steps = 0;
    let bestNavigator = null;
    let navFoundAtStep = 0;

    const considerHit = hit => {
      if (!hit) return null;
      if (hit.kind === 'router') {
        cachedSpaRoot = appRoot;
        cachedSpaPath = curPath;
        cachedSpaNav = hit;
        cachedSpaExhausted = true;
        cachedSpaFailRoot = null;
        return hit;
      }
      if (!bestNavigator) {
        bestNavigator = hit;
        navFoundAtStep = steps;
      }
      return null;
    };

    while (queue.length && steps < 2500) {
      if (bestNavigator && steps - navFoundAtStep > 800) break;
      const fiber = queue.shift();
      if (!fiber || typeof fiber !== 'object' || visited.has(fiber)) continue;
      visited.add(fiber);
      steps++;

      for (const props of [fiber.memoizedProps, fiber.pendingProps]) {
        if (!props || typeof props !== 'object') continue;
        const routerHit = considerHit(inspectCandidateRouter(props.value)) || considerHit(inspectCandidateRouter(props));
        if (routerHit) return routerHit;
      }

      let ctxItem = fiber.dependencies?.firstContext;
      let ctxSteps = 0;
      while (ctxItem && ctxSteps++ < 24) {
        const routerHit = considerHit(inspectCandidateRouter(ctxItem.memoizedValue));
        if (routerHit) return routerHit;
        ctxItem = ctxItem.next;
      }

      let hook = fiber.memoizedState;
      let hookSteps = 0;
      while (hook && typeof hook === 'object' && hookSteps++ < 32) {
        const routerHit = considerHit(inspectCandidateRouter(hook.memoizedState));
        if (routerHit) return routerHit;
        hook = hook.next;
      }

      if (fiber.child) queue.push(fiber.child);
      if (fiber.sibling) queue.push(fiber.sibling);
    }

    if (bestNavigator) {
      cachedSpaRoot = appRoot;
      cachedSpaPath = curPath;
      cachedSpaNav = bestNavigator;
      cachedSpaExhausted = true;
      cachedSpaFailRoot = null;
      return bestNavigator;
    }
    cachedSpaFailRoot = appRoot;
    cachedSpaFailPath = curPath;
    lastSpaFailAt = now;
    return null;
  }

  function scheduleSpaSync() {
    if (spaSyncTimer) clearTimeout(spaSyncTimer);
    spaSyncTimer = setTimeout(() => {
      spaSyncTimer = 0;
      sync();
    }, 40);
  }

  function spaNavigateDebot(rawHref) {
    if (isTapDisabled()) return false;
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

    root.removeAttribute?.('data-xxdb-spa-nav');
    if (root.dataset) delete root.dataset.xxdbSpaNav;

    const currentPath = (location.pathname || '') + (location.search || '') + (location.hash || '');
    if (targetPath === currentPath) {
      root.setAttribute?.('data-xxdb-spa-nav-ack', targetPath);
      return true;
    }

    const found = findDebotSpaNavigator();
    if (found) {
      try {
        if (found.kind === 'router') found.ref.navigate(targetPath);
        else found.ref.push(targetPath);
        root.setAttribute?.('data-xxdb-spa-nav-ack', targetPath);
        scheduleSpaSync();
        return true;
      } catch {
        cachedSpaNav = null;
      }
    }

    let handledByLink = false;
    const appRoot = document.getElementById?.('root') || document.querySelector?.('#root') || document.body;
    if (appRoot && typeof document.createElement === 'function') {
      const tempA = document.createElement('a');
      tempA.setAttribute?.('href', targetPath);
      tempA.href = targetPath;
      tempA.setAttribute?.('data-discover', 'true');
      tempA.setAttribute?.('data-xxdb-spa-temp', 'true');
      if (tempA.style) tempA.style.display = 'none';
      const guard = ev => { ev?.preventDefault?.(); };
      window.addEventListener?.('click', guard, { once: true });
      try {
        appRoot.appendChild ? appRoot.appendChild(tempA) : appRoot.append?.(tempA);
        if (typeof MouseEvent === 'function' && typeof tempA.dispatchEvent === 'function') {
          const clickEv = new MouseEvent('click', { bubbles: true, cancelable: true, view: window, button: 0 });
          tempA.dispatchEvent(clickEv);
          const afterPath = (location.pathname || '') + (location.search || '') + (location.hash || '');
          if (afterPath === targetPath) handledByLink = true;
        }
      } catch {} finally {
        tempA.remove?.();
        window.removeEventListener?.('click', guard);
      }
    }

    if (!handledByLink) {
      try {
        window.history?.pushState?.({}, '', targetPath);
        const popEv = typeof PopStateEvent === 'function'
          ? new PopStateEvent('popstate', { state: {} })
          : { type: 'popstate', state: {} };
        window.dispatchEvent?.(popEv);
      } catch {}
    }
    root.setAttribute?.('data-xxdb-spa-nav-ack', targetPath);
    scheduleSpaSync();
    return true;
  }

  function onSpaNavEvent(ev) {
    if (isTapDisabled()) return;
    const detailHref = typeof ev?.detail === 'string'
      ? ev.detail
      : (ev?.detail?.href || root.getAttribute?.('data-xxdb-spa-nav') || root.dataset?.xxdbSpaNav || '');
    if (detailHref) spaNavigateDebot(detailHref);
  }

  function handleRootMutation(records) {
    if (isTapDisabled()) {
      teardownDisabled();
      return;
    }
    disabledCleaned = false;
    const navAttr = root.getAttribute?.('data-xxdb-spa-nav') || root.dataset?.xxdbSpaNav || '';
    if (navAttr) spaNavigateDebot(navAttr);
    else if (
      Array.isArray(records)
      && records.length > 0
      && records.every(r => r?.type === 'attributes' && r.attributeName === 'data-xxdb-spa-nav')
    ) {
      return;
    }
    sync();
  }

  globalThis.xxDebotChartHelpers = { findDebotSpaNavigator, spaNavigateDebot, syncDebotFiberMetrics };

  root.addEventListener?.('xxdb:spa-nav', onSpaNavEvent);
  window.addEventListener('xxdb:spa-nav', onSpaNavEvent);
  document.addEventListener?.('xxyy:tap-enabled', ev => {
    tapDisabled = ev?.detail?.enabled === false;
    if (tapDisabled) teardownDisabled();
    else {
      disabledCleaned = false;
      sync();
    }
  });
  new MutationObserver(handleRootMutation).observe(root, {
    attributes: true,
    attributeFilter: ['data-xxyy-tap-disabled', 'data-xxyy-debot-mode', 'data-xxyy-debot-chart', 'data-xxyy-db-sync-metrics', 'data-xxyy-debot-view-zoom', 'data-xxyy-debot-view-zoom-chart', 'data-xxyy-debot-chart-density', 'data-xxyy-debot-trigger-preset', 'data-xxdb-spa-nav', 'class']
  });
  document.addEventListener?.('visibilitychange', () => {
    if (isTapDisabled()) {
      teardownDisabled();
      return;
    }
    if (isHidden()) stopTimer();
    else sync();
  });
  window.addEventListener('pagehide', () => {
    stopTimer();
    if (spaSyncTimer) {
      clearTimeout(spaSyncTimer);
      spaSyncTimer = 0;
    }
    for (const f of [...sessions.keys()]) drop(f);
  });
  window.addEventListener('pageshow', sync);
  sync();

  const MAX_DB_TAP_BYTES = 3000000;
  const SKIP_DB_TAP_EVENTS = new Set(['ping', 'pong', 'heartbeat', 'hb', 'ack', 'connect', 'disconnect', 'auth', 'login', 'logout', 'session', 'subscribe', 'unsubscribe', 'ready']);
  const sharedDbTextDecoder = typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null;

  function isDbTapObjectWithinBudget(obj, maxBytes = MAX_DB_TAP_BYTES) {
    if (!obj || typeof obj !== 'object') return false;
    const MAX_NODES = 64;
    const MAX_DEPTH = 16;
    const ancestors = new Set();
    let nodes = 0;
    let est = 0;
    const walk = (val, mult, depth) => {
      if (val === null || val === undefined) {
        est += 4 * mult;
        return est <= maxBytes;
      }
      const t = typeof val;
      if (t === 'string') {
        est += (val.length + 2) * mult;
        return est <= maxBytes;
      }
      if (t === 'number' || t === 'boolean' || t === 'bigint') {
        est += 16 * mult;
        return est <= maxBytes;
      }
      if (t !== 'object') return true;
      if (nodes >= MAX_NODES || depth > MAX_DEPTH || ancestors.has(val)) return true;
      nodes++;
      ancestors.add(val);
      try {
        if (Array.isArray(val)) {
          const len = val.length;
          est += 2 * mult;
          if (est > maxBytes) return false;
          if (len > 0) {
            const sampleCount = Math.min(len, 8);
            const step = len / sampleCount;
            const childMult = mult * step;
            for (let i = 0; i < sampleCount; i++) {
              const idx = Math.min(len - 1, Math.floor(i * step));
              if (!walk(val[idx], childMult, depth + 1)) return false;
              if (nodes >= MAX_NODES) break;
            }
          }
        } else {
          let keys;
          try { keys = Object.keys(val); } catch { return true; }
          const len = keys.length;
          est += 2 * mult;
          if (est > maxBytes) return false;
          if (len > 0) {
            const sampleCount = Math.min(len, 12);
            const step = len / sampleCount;
            const childMult = mult * step;
            for (let i = 0; i < sampleCount; i++) {
              const k = keys[Math.min(len - 1, Math.floor(i * step))];
              est += (k.length + 4) * childMult;
              if (est > maxBytes) return false;
              let child;
              try { child = val[k]; } catch { continue; }
              if (!walk(child, childMult, depth + 1)) return false;
              if (nodes >= MAX_NODES) break;
            }
          }
        }
        return est <= maxBytes;
      } finally {
        ancestors.delete(val);
      }
    };
    return walk(obj, 1, 0);
  }

  function decodeDbBinaryBytes(rawData) {
    try {
      if (!rawData || typeof rawData !== 'object') return '';
      let uint8 = null;
      const isArrBuf = (typeof ArrayBuffer !== 'undefined' && rawData instanceof ArrayBuffer)
        || Object.prototype.toString.call(rawData) === '[object ArrayBuffer]';
      if (isArrBuf) {
        if (!(rawData.byteLength > 0 && rawData.byteLength <= MAX_DB_TAP_BYTES)) return '';
        uint8 = new Uint8Array(rawData);
      } else if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(rawData)) {
        if (!(rawData.byteLength > 0 && rawData.byteLength <= MAX_DB_TAP_BYTES)) return '';
        uint8 = new Uint8Array(rawData.buffer, rawData.byteOffset, rawData.byteLength);
      } else {
        return '';
      }
      let i = 0;
      const len = uint8.length;
      while (i < len) {
        const b = uint8[i];
        if (b !== 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d) break;
        i++;
      }
      if (i >= len) return '';
      const first = uint8[i];
      if (first !== 0x7b && first !== 0x5b && (first < 0x30 || first > 0x39)) return '';
      return sharedDbTextDecoder ? sharedDbTextDecoder.decode(uint8) : '';
    } catch {
      return '';
    }
  }

  function parseSingleDebotStreamString(rawStr) {
    const s = rawStr.trim();
    if (!s || s.length > MAX_DB_TAP_BYTES) return null;
    let jsonStr = '';
    let isSocketIo = false;
    if (s[0] === '{' || s[0] === '[') jsonStr = s;
    else {
      const m = s.match(/^\d+(?:\/[^,]*,)?(\[[\s\S]*\]|\{[\s\S]*\})$/);
      if (!m) return null;
      jsonStr = m[1];
      isSocketIo = true;
    }
    let parsed;
    try { parsed = JSON.parse(jsonStr); } catch { return null; }
    if (!parsed || typeof parsed !== 'object') return null;
    let event = '';
    let body = parsed;
    if (isSocketIo && Array.isArray(parsed) && typeof parsed[0] === 'string' && parsed[1] && typeof parsed[1] === 'object') {
      event = parsed[0];
      body = parsed[1];
    } else if (!Array.isArray(parsed)) {
      event = String(parsed.event || parsed.type || parsed.channel || parsed.topic || '');
    }
    if (SKIP_DB_TAP_EVENTS.has(event.toLowerCase())) return null;
    if (Array.isArray(body) ? body.length === 0 : Object.keys(body).length === 0) return null;
    return { event, body };
  }

  function parseDebotStreamText(rawText) {
    if (typeof rawText === 'string') {
      return parseSingleDebotStreamString(rawText);
    }
    if (!rawText || typeof rawText !== 'object') return null;
    if (
      (typeof ArrayBuffer !== 'undefined' && (rawText instanceof ArrayBuffer || ArrayBuffer.isView(rawText)))
      || Object.prototype.toString.call(rawText) === '[object ArrayBuffer]'
    ) return null;
    if (
      (typeof Blob !== 'undefined' && rawText instanceof Blob)
      || Object.prototype.toString.call(rawText) === '[object Blob]'
    ) return null;
    if (rawText.type === 'socket-event') {
      const event = String(rawText.event || '');
      if (SKIP_DB_TAP_EVENTS.has(event.toLowerCase())) return null;
      if (Array.isArray(rawText.args) && rawText.args.length === 0) return null;
      if (!isDbTapObjectWithinBudget(rawText)) return null;
      return { event, body: rawText };
    }
    const event = String(rawText.event || rawText.type || rawText.channel || rawText.topic || '');
    if (SKIP_DB_TAP_EVENTS.has(event.toLowerCase())) return null;
    if (Array.isArray(rawText) ? rawText.length === 0 : Object.keys(rawText).length === 0) return null;
    if (!isDbTapObjectWithinBudget(rawText)) return null;
    return { event, body: rawText };
  }

  function parseDebotStreamFrames(rawData) {
    if (typeof rawData === 'string') {
      const s = rawData.trim();
      if (!s || s.length > MAX_DB_TAP_BYTES) return [];
      const single = parseSingleDebotStreamString(s);
      if (single) return [single];
      if (!s.includes('\n')) return [];
      const lines = s.split(/\r?\n/);
      const out = [];
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const frame = parseSingleDebotStreamString(line);
        if (frame) out.push(frame);
      }
      return out;
    }
    const singleObj = parseDebotStreamText(rawData);
    return singleObj ? [singleObj] : [];
  }

  function emitDebotTap(u, body, transport, eventName) {
    try {
      if (isTapDisabled()) return;
      const targetOrigin = location && typeof location.origin === 'string' ? location.origin : '';
      if (!targetOrigin || targetOrigin === 'null') return;
      window.postMessage({
        __xxdbTap: 1,
        v: 1,
        transport,
        path: u.pathname || '/ws',
        event: eventName || '',
        ts: Date.now(),
        status: 200,
        body
      }, targetOrigin);
    } catch {}
  }

  function emitParsedDbFrames(u, transport, rawData) {
    const frames = parseDebotStreamFrames(rawData);
    for (let i = 0; i < frames.length; i++) {
      emitDebotTap(u, frames[i].body, transport, frames[i].event);
    }
  }

  function attachDebotStreamTap(target, u, transport) {
    try {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener('message', ev => {
        try {
          if (isTapDisabled()) return;
          const rawData = ev?.data;
          if (!rawData) return;
          const isBlob = (typeof Blob !== 'undefined' && rawData instanceof Blob)
            || (typeof rawData === 'object' && Object.prototype.toString.call(rawData) === '[object Blob]' && typeof rawData.text === 'function');
          if (isBlob) {
            if (!(rawData.size > 0 && rawData.size <= MAX_DB_TAP_BYTES) || typeof rawData.text !== 'function') return;
            rawData.text().then(txt => {
              try {
                if (isTapDisabled()) return;
                emitParsedDbFrames(u, transport, txt);
              } catch {}
            }, () => {});
            return;
          }
          if (
            typeof rawData === 'object'
            && (
              (typeof ArrayBuffer !== 'undefined' && (rawData instanceof ArrayBuffer || ArrayBuffer.isView(rawData)))
              || Object.prototype.toString.call(rawData) === '[object ArrayBuffer]'
            )
          ) {
            const decoded = decodeDbBinaryBytes(rawData);
            if (!decoded) return;
            emitParsedDbFrames(u, transport, decoded);
            return;
          }
          emitParsedDbFrames(u, transport, rawData);
        } catch {}
      });
    } catch {}
  }

  if (!Object.prototype.hasOwnProperty.call(window, '__xxdbTapInstalled')) {
    try {
      Object.defineProperty(window, '__xxdbTapInstalled', { value: true, configurable: true });
    } catch {}

    const OrigDbWS = typeof window.WebSocket === 'function' ? window.WebSocket : null;
    if (OrigDbWS && typeof Proxy === 'function') {
      try {
        window.WebSocket = new Proxy(OrigDbWS, {
          construct(target, args, newTarget) {
            const ws = Reflect.construct(target, args, newTarget);
            try {
              const u = new URL(String(args?.[0] || ''), location.href);
              const h = String(u.hostname || '').toLowerCase();
              if ((u.protocol === 'wss:' || u.protocol === 'ws:') && (h === 'debot.ai' || h.endsWith('.debot.ai'))) {
                attachDebotStreamTap(ws, u, 'ws');
              }
            } catch {}
            return ws;
          }
        });
      } catch {}
    }

    const OrigDbSW = typeof window.SharedWorker === 'function' ? window.SharedWorker : null;
    if (OrigDbSW && typeof Proxy === 'function') {
      try {
        window.SharedWorker = new Proxy(OrigDbSW, {
          construct(target, args, newTarget) {
            const worker = Reflect.construct(target, args, newTarget);
            try {
              const u = new URL(String(args?.[0] || ''), location.href);
              if (u.origin === location.origin && worker?.port) {
                attachDebotStreamTap(worker.port, u, 'ws');
              }
            } catch {}
            return worker;
          }
        });
      } catch {}
    }

    const OrigDbES = typeof window.EventSource === 'function' ? window.EventSource : null;
    if (OrigDbES && typeof Proxy === 'function') {
      try {
        window.EventSource = new Proxy(OrigDbES, {
          construct(target, args, newTarget) {
            const es = Reflect.construct(target, args, newTarget);
            try {
              const u = new URL(String(args?.[0] || ''), location.href);
              const h = String(u.hostname || '').toLowerCase();
              if (u.origin === location.origin || h === 'debot.ai' || h.endsWith('.debot.ai')) {
                attachDebotStreamTap(es, u, 'sse');
              }
            } catch {}
            return es;
          }
        });
      } catch {}
    }
  }
})();
