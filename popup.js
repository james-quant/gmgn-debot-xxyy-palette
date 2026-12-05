(() => {
  const $ = id => document.getElementById(id);
  const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform || '');
  const KEY_X = IS_MAC ? '⌥+X' : 'Alt+X';
  const KEY_SHIFT_X = IS_MAC ? '⌥+⇧+X' : 'Alt+Shift+X';
  const SITES = ['gmgn', 'debot', 'basedbot', 'ave'];
  let activeSite = 'gmgn';
  let renderedSite = '';
  let lang = /^zh\b/i.test(globalThis.navigator?.language || '') ? 'zh' : 'en';

  const states = {
    gmgn: {
      mode: 'xxyy',
      lang,
      parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', wallet: 'xxyy', sidebar: 'xxyy' },
      opts: { ...xxPrefs.defaults }
    },
    debot: {
      mode: 'xxyy',
      lang,
      parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' },
      opts: { ...(globalThis.xxDebotPrefs?.defaults || { forceDark: false, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false }), navItems: [...(globalThis.xxDebotPrefs?.defaultNavItems || ['recent', 'hold', 'fav', 'hot', 'track', 'social'])] }
    },
    basedbot: {
      mode: 'xxyy',
      lang,
      parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' },
      opts: { ...(globalThis.xxBasedbotPrefs?.defaults || { forceDark: false, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false }), navItems: [...(globalThis.xxBasedbotPrefs?.defaultNavItems || ['recent', 'hold', 'fav', 'hot', 'track', 'social'])] }
    },
    ave: {
      mode: 'xxyy',
      lang,
      parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' },
      opts: { ...(globalThis.xxAvePrefs?.defaults || { forceDark: false, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false }), navItems: [...(globalThis.xxAvePrefs?.defaultNavItems || ['recent', 'hold', 'fav', 'hot', 'track', 'social'])] }
    }
  };

  const SITE_CONFIG = {
    gmgn: {
      prefs: () => globalThis.xxPrefs,
      nativeKey: 'gmgn',
      nativeShort: 'GMGN',
      partChips: {
        surface: ['forceDark'],
        chart: ['chartMarks', 'chartDensity', 'chartWatermark'],
        wallet: ['walletCompact'],
        sidebar: ['sidebarCollapsed', 'sidebarNewTab']
      },
      copy: {
        zh: {
          xxyy: 'XXYY 外观',
          nativeLong: 'GMGN 原版',
          parts: { surface: '全局底色', chart: 'K 线图表', dashboard: 'K 线下方看板', wallet: '悬浮钱包监控', sidebar: '左侧监控边栏' },
          opts: {
            forceDark: '强制深色',
            chartMarks: '买卖标签',
            chartDensity: '自动宽距',
            chartWatermark: '去水印',
            walletCompact: '精简头部',
            sidebarCollapsed: '收起边栏',
            sidebarNewTab: '新标签打开'
          },
          detailMixed: '已按板块分别设置。',
          detailNative: '当前使用 GMGN 原生界面。',
          detailXxyy: '已选 XXYY 外观（在 GMGN 深色模式下生效）。',
          tip: `提示：在 GMGN 顶栏点击 XXYY 或按 ${KEY_X} 可直接调出页内设置面板（${KEY_SHIFT_X} 一键切换）。`
        },
        en: {
          xxyy: 'XXYY',
          nativeLong: 'GMGN original',
          parts: { surface: 'Global surface', chart: 'Chart', dashboard: 'Below chart', wallet: 'Wallet monitor', sidebar: 'Left sidebar' },
          opts: {
            forceDark: 'Force dark',
            chartMarks: 'Trade marks',
            chartDensity: 'Auto spacing',
            chartWatermark: 'No watermark',
            walletCompact: 'Compact header',
            sidebarCollapsed: 'Collapsed',
            sidebarNewTab: 'New tab'
          },
          detailMixed: 'Custom appearance by panel.',
          detailNative: 'GMGN’s native interface is active.',
          detailXxyy: 'XXYY appearance active in GMGN dark mode.',
          tip: `Tip: Click XXYY in GMGN topbar or press ${KEY_X} in page (${KEY_SHIFT_X} toggles mode).`
        }
      }
    },
    debot: {
      prefs: () => globalThis.xxDebotPrefs,
      nativeKey: 'native',
      nativeShort: 'DeBot',
      partChips: {
        surface: ['forceDark'],
        chart: ['chartDensity'],
        sidebar: ['sidebarCollapsed', 'sidebarNewTab']
      },
      copy: {
        zh: {
          xxyy: 'XXYY 外观',
          nativeLong: 'DeBot 原版',
          parts: { surface: '全局底色', chart: 'K 线图表', dashboard: '下方活动看板', panels: '交易与悬浮面板', sidebar: '左侧监控边栏' },
          opts: {
            forceDark: '强制深色',
            chartDensity: '自动宽距',
            quickNav: '快捷导航',
            sidebarCollapsed: '收起边栏',
            sidebarNewTab: '新标签打开'
          },
          navTitle: '快捷导航栏',
          navItems: { recent: '最近', hold: '持有', fav: '自选', hot: '热门', track: '追踪', social: '社媒', ai: 'AI' },
          detailMixed: '已按板块分别设置。',
          detailNative: '当前使用 DeBot 原生界面。',
          detailXxyy: '已选 XXYY 外观（在 DeBot 深色模式下生效）。',
          tip: `提示：在 DeBot 顶栏点击 XXYY 或按 ${KEY_X} 可调出页内设置面板（${KEY_SHIFT_X} 一键切换）。`
        },
        en: {
          xxyy: 'XXYY',
          nativeLong: 'DeBot original',
          parts: { surface: 'Global surface', chart: 'Chart', dashboard: 'Below chart', panels: 'Trade & panels', sidebar: 'Left sidebar' },
          opts: {
            forceDark: 'Force dark',
            chartDensity: 'Auto spacing',
            quickNav: 'Quick nav',
            sidebarCollapsed: 'Collapsed',
            sidebarNewTab: 'New tab'
          },
          navTitle: 'Quick navigation',
          navItems: { recent: 'Recent', hold: 'Hold', fav: 'Watch', hot: 'Hot', track: 'Track', social: 'Social', ai: 'AI' },
          detailMixed: 'Custom appearance by panel.',
          detailNative: 'DeBot’s native interface is active.',
          detailXxyy: 'XXYY appearance active in DeBot dark mode.',
          tip: `Tip: Click XXYY in DeBot topbar or press ${KEY_X} in page (${KEY_SHIFT_X} toggles mode).`
        }
      }
    },
    basedbot: {
      prefs: () => globalThis.xxBasedbotPrefs,
      nativeKey: 'native',
      nativeShort: 'BasedBot',
      partChips: {
        surface: ['forceDark'],
        chart: ['chartDensity'],
        sidebar: ['sidebarCollapsed', 'sidebarNewTab']
      },
      copy: {
        zh: {
          xxyy: 'XXYY 外观',
          nativeLong: 'BasedBot 原版',
          parts: { surface: '全局底色', chart: 'K 线图表', dashboard: '下方活动看板', panels: '交易与悬浮面板', sidebar: '左侧监控边栏' },
          opts: {
            forceDark: '强制深色',
            chartDensity: '自动宽距',
            quickNav: '快捷导航',
            sidebarCollapsed: '收起边栏',
            sidebarNewTab: '新标签打开'
          },
          navTitle: '快捷导航栏',
          navItems: { recent: '最近', hold: '持有', fav: '自选', hot: '热门', track: '追踪', social: '社媒' },
          detailMixed: '已按板块分别设置。',
          detailNative: '当前使用 BasedBot 原生界面。',
          detailXxyy: '已选 XXYY 外观（在 BasedBot 深色模式下生效）。',
          tip: `提示：在 BasedBot 顶栏点击 XXYY 或按 ${KEY_X} 可调出页内设置面板（${KEY_SHIFT_X} 一键切换）。`
        },
        en: {
          xxyy: 'XXYY',
          nativeLong: 'BasedBot original',
          parts: { surface: 'Global surface', chart: 'Chart', dashboard: 'Below chart', panels: 'Trade & panels', sidebar: 'Left sidebar' },
          opts: {
            forceDark: 'Force dark',
            chartDensity: 'Auto spacing',
            quickNav: 'Quick nav',
            sidebarCollapsed: 'Collapsed',
            sidebarNewTab: 'New tab'
          },
          navTitle: 'Quick navigation',
          navItems: { recent: 'Recent', hold: 'Hold', fav: 'Watch', hot: 'Hot', track: 'Track', social: 'Social' },
          detailMixed: 'Custom appearance by panel.',
          detailNative: 'BasedBot’s native interface is active.',
          detailXxyy: 'XXYY appearance active in BasedBot dark mode.',
          tip: `Tip: Click XXYY in BasedBot topbar or press ${KEY_X} in page (${KEY_SHIFT_X} toggles mode).`
        }
      }
    },
    ave: {
      prefs: () => globalThis.xxAvePrefs,
      nativeKey: 'native',
      nativeShort: 'Ave',
      partChips: {
        surface: ['forceDark'],
        chart: ['chartDensity'],
        sidebar: ['sidebarCollapsed', 'sidebarNewTab']
      },
      copy: {
        zh: {
          xxyy: 'XXYY 外观',
          nativeLong: 'Ave 原版',
          parts: { surface: '全局底色', chart: 'K 线图表', dashboard: '下方活动看板', panels: '交易与悬浮面板', sidebar: '左侧监控边栏' },
          opts: {
            forceDark: '强制深色',
            chartDensity: '自动宽距',
            quickNav: '快捷导航',
            sidebarCollapsed: '收起边栏',
            sidebarNewTab: '新标签打开'
          },
          navTitle: '快捷导航栏',
          navItems: { recent: '最近', hold: '持有', fav: '自选', hot: '热门', track: '追踪', social: '社媒', ai: 'AI' },
          detailMixed: '已按板块分别设置。',
          detailNative: '当前使用 Ave 原生界面。',
          detailXxyy: '已选 XXYY 外观（在 Ave 深色模式下生效）。',
          tip: `提示：在 Ave 顶栏点击 XXYY 或按 ${KEY_X} 可调出页内设置面板（${KEY_SHIFT_X} 一键切换）。`
        },
        en: {
          xxyy: 'XXYY',
          nativeLong: 'Ave original',
          parts: { surface: 'Global surface', chart: 'Chart', dashboard: 'Below chart', panels: 'Trade & panels', sidebar: 'Left sidebar' },
          opts: {
            forceDark: 'Force dark',
            chartDensity: 'Auto spacing',
            quickNav: 'Quick nav',
            sidebarCollapsed: 'Collapsed',
            sidebarNewTab: 'New tab'
          },
          navTitle: 'Quick navigation',
          navItems: { recent: 'Recent', hold: 'Hold', fav: 'Watch', hot: 'Hot', track: 'Track', social: 'Social', ai: 'AI' },
          detailMixed: 'Custom appearance by panel.',
          detailNative: 'Ave’s native interface is active.',
          detailXxyy: 'XXYY appearance active in Ave dark mode.',
          tip: `Tip: Click XXYY in Ave topbar or press ${KEY_X} in page (${KEY_SHIFT_X} toggles mode).`
        }
      }
    }
  };

  const DEFAULT_COL_WIDTH = 288;
  const MIN_COL_WIDTH = 200;
  const MAX_COL_WIDTH = 620;
  const FEED_LABELS = {
    zh: { monitor: '监控', track: '追踪', fav: '收藏', twitter: '推特', trending: '热门', recent: '最近' },
    en: { monitor: 'Monitor', track: 'Track', fav: 'Watch', twitter: 'Twitter', trending: 'Hot', recent: 'Recent' }
  };

  let groups = {};
  let chipBtns = {};
  let navLabelEl = null;
  let quickNavBtn = null;
  let navItemBtns = {};
  let colWidthsEl = null;
  let colWidthRows = [];

  function clampColWidth(raw, fallback = DEFAULT_COL_WIDTH) {
    if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return fallback;
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(MIN_COL_WIDTH, Math.min(MAX_COL_WIDTH, n));
  }

  function getSiteCols(site) {
    const raw = states[site]?.opts?.sidebarCols;
    if (!Array.isArray(raw) || !raw.length) {
      return [{ id: 'c1', active: 'monitor', width: DEFAULT_COL_WIDTH }];
    }
    return raw.slice(0, 3);
  }

  function commitColWidth(site, colId, rawWidth) {
    const prefs = SITE_CONFIG[site]?.prefs?.();
    if (!prefs) return;
    const w = clampColWidth(rawWidth, prefs.DEFAULT_COL_WIDTH || DEFAULT_COL_WIDTH);
    if (typeof prefs.setColWidth === 'function') {
      return prefs.setColWidth(colId, w);
    }
    if (typeof prefs.setCols === 'function') {
      const nextCols = getSiteCols(site).map((c, idx) => {
        const id = (typeof c?.id === 'string' && c.id) ? c.id : ('c' + (idx + 1));
        return id === colId ? { ...c, id, width: w } : c;
      });
      return prefs.setCols(nextCols);
    }
    if (typeof prefs.updateCol === 'function') {
      return prefs.updateCol(colId, { width: w });
    }
  }

  function bindEv(el, ev, fn) {
    el['on' + ev] = fn;
    if (typeof el.addEventListener === 'function' && !el.ownerDocument) {
      el.addEventListener(ev, fn);
    }
  }

  function toggleSiteNavItem(site, key) {
    const prefs = SITE_CONFIG[site]?.prefs?.();
    if (!prefs?.setNavItems) return;
    const pool = prefs.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social'];
    const cur = Array.isArray(states[site]?.opts?.navItems) ? states[site].opts.navItems : pool;
    let next;
    if (cur.includes(key)) {
      if (cur.length <= 1) return;
      next = cur.filter(k => k !== key);
    } else {
      const set = new Set([...cur, key]);
      next = pool.filter(k => set.has(k));
    }
    prefs.setNavItems(next);
  }

  function buildModules(site) {
    const cfg = SITE_CONFIG[site];
    const prefs = cfg.prefs();
    const container = $('modules');
    container.textContent = '';
    groups = {};
    chipBtns = {};
    navLabelEl = null;
    quickNavBtn = null;
    navItemBtns = {};
    colWidthsEl = null;
    colWidthRows = [];
    if (!prefs) return;

    for (const key of prefs.parts) {
      const block = document.createElement('div');
      block.className = 'panel-block';

      const row = document.createElement('div');
      row.className = 'panel-row';
      const label = document.createElement('span');
      label.id = 'part-' + site + '-' + key;
      const group = document.createElement('div');
      group.className = 'choices';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-labelledby', label.id);
      for (const [val, text] of [['xxyy', 'XXYY'], [cfg.nativeKey, cfg.nativeShort]]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.disabled = true;
        b.dataset.part = key;
        b.dataset.value = val;
        b.textContent = text;
        b.onclick = () => prefs.part(key, val);
        group.append(b);
      }
      row.append(label, group);
      block.append(row);

      const optList = cfg.partChips[key];
      if (optList?.length) {
        const chips = document.createElement('div');
        chips.className = 'chips';
        for (const optKey of optList) {
          const cb = document.createElement('button');
          cb.type = 'button';
          cb.className = 'chip';
          cb.dataset.opt = optKey;
          cb.setAttribute('aria-pressed', 'false');
          cb.onclick = () => prefs.opt(optKey, !states[site].opts[optKey]);
          chips.append(cb);
          chipBtns[optKey] = { btn: cb, parentPart: key };
        }
        if (key === 'sidebar') {
          const addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.className = 'chip';
          addBtn.id = 'addCol';
          addBtn.onclick = () => (site === 'gmgn' ? prefs.addCol('twitter') : prefs.addCol());
          chips.append(addBtn);
        }
        block.append(chips);
      }
      if (key === 'sidebar') {
        colWidthsEl = document.createElement('div');
        colWidthsEl.className = 'col-widths';
        colWidthsEl.dataset.part = 'col-widths';
        colWidthsEl.setAttribute('data-part', 'col-widths');
        block.append(colWidthsEl);
      }

      container.append(block);
      groups[key] = [label, group];
    }

    if (site === 'debot' || site === 'basedbot' || site === 'ave') {
      const navBlock = document.createElement('div');
      navBlock.className = 'panel-block';
      const navRow = document.createElement('div');
      navRow.className = 'panel-row';
      navLabelEl = document.createElement('span');
      quickNavBtn = document.createElement('button');
      quickNavBtn.type = 'button';
      quickNavBtn.className = 'chip';
      quickNavBtn.setAttribute('aria-pressed', 'false');
      quickNavBtn.onclick = () => prefs.opt('quickNav', !states[site].opts.quickNav);
      navRow.append(navLabelEl, quickNavBtn);
      navBlock.append(navRow);

      const navChips = document.createElement('div');
      navChips.className = 'chips';
      for (const navKey of prefs.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social']) {
        const nb = document.createElement('button');
        nb.type = 'button';
        nb.className = 'chip';
        nb.dataset.nav = navKey;
        nb.setAttribute('aria-pressed', 'false');
        nb.onclick = () => toggleSiteNavItem(site, navKey);
        navChips.append(nb);
        navItemBtns[navKey] = nb;
      }
      navBlock.append(navChips);
      container.append(navBlock);
    }

    renderedSite = site;
  }

  function siteTone(site) {
    const cfg = SITE_CONFIG[site];
    const mode = states[site].mode;
    if (mode === cfg.nativeKey) return 'off';
    if (mode === 'mixed') return 'warn';
    return 'on';
  }

  function render() {
    if (renderedSite !== activeSite) buildModules(activeSite);
    const cfg = SITE_CONFIG[activeSite];
    const st = states[activeSite];
    const zh = lang === 'zh';
    const c = cfg.copy[zh ? 'zh' : 'en'];

    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    $('site-switch').setAttribute('aria-label', zh ? '目标站点' : 'Target site');
    for (const s of SITES) {
      const tab = $('site-' + s);
      if (!tab) continue;
      tab.setAttribute('aria-selected', String(s === activeSite));
      tab.dataset.tone = siteTone(s);
    }

    $('language').textContent = zh ? 'English' : '中文';
    $('label').textContent = zh ? '全部板块' : 'All panels';
    $('xxyy').textContent = c.xxyy;
    $('original').textContent = c.nativeLong;

    $('xxyy').disabled = false;
    $('original').disabled = false;
    $('xxyy').setAttribute('aria-pressed', String(st.mode === 'xxyy'));
    $('original').setAttribute('aria-pressed', String(st.mode === cfg.nativeKey));

    for (const [k, [label, g]] of Object.entries(groups)) {
      label.textContent = c.parts[k];
      for (const b of g.children) {
        b.disabled = false;
        b.setAttribute('aria-pressed', String(b.dataset.value === st.parts[k]));
      }
    }

    for (const [optKey, { btn, parentPart }] of Object.entries(chipBtns)) {
      btn.textContent = c.opts[optKey];
      btn.disabled = st.parts[parentPart] !== 'xxyy';
      btn.setAttribute('aria-pressed', String(Boolean(st.opts[optKey])));
    }

    if ((activeSite === 'debot' || activeSite === 'basedbot' || activeSite === 'ave') && navLabelEl && quickNavBtn) {
      const notNative = st.mode !== cfg.nativeKey;
      const sidebarOn = st.parts.sidebar === 'xxyy';
      const qnOn = Boolean(st.opts.quickNav) && !sidebarOn;
      const curNav = Array.isArray(st.opts.navItems) ? st.opts.navItems : [];
      navLabelEl.textContent = c.navTitle;
      quickNavBtn.textContent = c.opts.quickNav;
      quickNavBtn.disabled = !notNative || sidebarOn;
      quickNavBtn.setAttribute('aria-pressed', String(qnOn));
      for (const [navKey, nb] of Object.entries(navItemBtns)) {
        nb.textContent = c.navItems[navKey] || navKey;
        nb.disabled = !notNative || !qnOn;
        nb.setAttribute('aria-pressed', String(curNav.includes(navKey)));
      }
    }

    const addBtn = $('addCol');
    if (addBtn) {
      const colCount = Array.isArray(st.opts.sidebarCols) ? st.opts.sidebarCols.length : 1;
      addBtn.textContent = (zh ? '+ 新增分栏' : '+ Add column') + ` (${colCount}/3)`;
      addBtn.disabled = st.parts.sidebar !== 'xxyy' || colCount >= 3;
    }

    renderColWidths(activeSite, st, zh);

    $('modules').setAttribute('aria-label', zh ? '分板块外观' : 'Panel appearance');
    $('detail').textContent = st.mode === 'mixed'
      ? c.detailMixed
      : st.mode === cfg.nativeKey
        ? c.detailNative
        : c.detailXxyy;
    $('tip').textContent = c.tip;
    $('reset').textContent = zh ? '恢复默认' : 'Reset';
  }

  function renderColWidths(site, st, zh) {
    if (!colWidthsEl) return;
    const cols = getSiteCols(site);
    const disabled = st.parts.sidebar !== 'xxyy';
    colWidthsEl.dataset.disabled = String(disabled);
    colWidthsEl.setAttribute('data-disabled', String(disabled));

    const ids = cols.map((c, idx) => ((typeof c?.id === 'string' && c.id) ? c.id : ('c' + (idx + 1))));
    const sameShape = colWidthRows.length === ids.length && colWidthRows.every((r, i) => r.id === ids[i]);
    if (!sameShape) {
      colWidthsEl.textContent = '';
      colWidthRows = [];
      for (let i = 0; i < cols.length; i++) {
        const colId = ids[i];
        const rowEl = document.createElement('div');
        rowEl.className = 'col-width-row';
        rowEl.dataset.colId = colId;
        rowEl.setAttribute('data-col-id', colId);

        const labelEl = document.createElement('span');
        labelEl.className = 'col-width-label';

        const ctrlEl = document.createElement('div');
        ctrlEl.className = 'col-width-ctrl';

        const rangeEl = document.createElement('input');
        rangeEl.type = 'range';
        rangeEl.className = 'col-width-range';
        rangeEl.min = String(MIN_COL_WIDTH);
        rangeEl.max = String(MAX_COL_WIDTH);
        rangeEl.step = '4';
        rangeEl.setAttribute('min', String(MIN_COL_WIDTH));
        rangeEl.setAttribute('max', String(MAX_COL_WIDTH));
        rangeEl.setAttribute('step', '4');
        rangeEl.dataset.colWidthRange = colId;
        rangeEl.setAttribute('data-col-width-range', colId);

        const numEl = document.createElement('input');
        numEl.type = 'number';
        numEl.className = 'col-width-num';
        numEl.min = String(MIN_COL_WIDTH);
        numEl.max = String(MAX_COL_WIDTH);
        numEl.step = '4';
        numEl.setAttribute('min', String(MIN_COL_WIDTH));
        numEl.setAttribute('max', String(MAX_COL_WIDTH));
        numEl.setAttribute('step', '4');
        numEl.dataset.colWidthNum = colId;
        numEl.setAttribute('data-col-width-num', colId);

        const unitEl = document.createElement('span');
        unitEl.className = 'col-width-unit';
        unitEl.textContent = 'px';

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'col-width-reset';
        resetBtn.dataset.colWidthReset = colId;
        resetBtn.setAttribute('data-col-width-reset', colId);
        resetBtn.textContent = '↺';

        const syncFromRange = () => {
          const w = clampColWidth(rangeEl.value);
          numEl.value = String(w);
          return commitColWidth(site, colId, w);
        };
        bindEv(rangeEl, 'input', syncFromRange);
        bindEv(rangeEl, 'change', syncFromRange);
        bindEv(rangeEl, 'dblclick', () => {
          rangeEl.value = String(DEFAULT_COL_WIDTH);
          numEl.value = String(DEFAULT_COL_WIDTH);
          return commitColWidth(site, colId, DEFAULT_COL_WIDTH);
        });

        const commitNum = () => {
          const raw = numEl.value;
          if (raw === '' || raw === null || raw === undefined) {
            const cur = getSiteCols(site).find((c, idx) => ((typeof c?.id === 'string' && c.id) ? c.id : ('c' + (idx + 1))) === colId);
            const curW = clampColWidth(cur?.width);
            numEl.value = String(curW);
            rangeEl.value = String(curW);
            return;
          }
          const w = clampColWidth(raw);
          numEl.value = String(w);
          rangeEl.value = String(w);
          return commitColWidth(site, colId, w);
        };
        bindEv(numEl, 'change', commitNum);
        bindEv(numEl, 'blur', commitNum);
        bindEv(numEl, 'keydown', e => {
          if (e?.key === 'Enter') {
            e.preventDefault?.();
            return commitNum();
          }
        });

        bindEv(resetBtn, 'click', () => {
          rangeEl.value = String(DEFAULT_COL_WIDTH);
          numEl.value = String(DEFAULT_COL_WIDTH);
          return commitColWidth(site, colId, DEFAULT_COL_WIDTH);
        });

        ctrlEl.append(rangeEl, numEl, unitEl, resetBtn);
        rowEl.append(labelEl, ctrlEl);
        colWidthsEl.append(rowEl);
        colWidthRows.push({ id: colId, rowEl, labelEl, rangeEl, numEl, resetBtn });
      }
    }

    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    const feedDict = FEED_LABELS[zh ? 'zh' : 'en'];
    for (let i = 0; i < cols.length; i++) {
      const col = cols[i];
      const r = colWidthRows[i];
      const w = clampColWidth(col?.width);
      const feedKey = col?.active || 'monitor';
      const feedName = feedDict[feedKey] || feedKey;
      const labelText = (zh ? `分栏 ${i + 1}` : `Col ${i + 1}`) + ` · ${feedName}`;
      const resetTip = zh ? '恢复默认 288px' : 'Reset to 288px';

      if (r.labelEl.textContent !== labelText) r.labelEl.textContent = labelText;
      if (activeEl !== r.rangeEl) r.rangeEl.value = String(w);
      if (activeEl !== r.numEl && activeEl !== r.rangeEl) r.numEl.value = String(w);
      r.rangeEl.disabled = disabled;
      r.numEl.disabled = disabled;
      r.resetBtn.disabled = disabled;
      r.rangeEl.setAttribute('aria-label', labelText);
      r.numEl.setAttribute('aria-label', labelText);
      r.resetBtn.setAttribute('title', resetTip);
      r.resetBtn.setAttribute('aria-label', resetTip);
    }
  }

  function selectSite(next) {
    if (!SITES.includes(next)) return;
    activeSite = next;
    chrome.storage?.local?.set?.({ popup_site: next, popup_site_ts: Date.now() });
    render();
  }

  for (const s of SITES) {
    const tab = $('site-' + s);
    if (tab) tab.onclick = () => selectSite(s);
  }

  $('version').textContent = 'v' + (chrome.runtime?.getManifest?.()?.version || '1.4.2');
  $('language').onclick = () => SITE_CONFIG[activeSite].prefs()?.lang(lang === 'zh' ? 'en' : 'zh');
  $('reset').onclick = () => SITE_CONFIG[activeSite].prefs()?.reset();
  $('xxyy').onclick = () => SITE_CONFIG[activeSite].prefs()?.mode('xxyy');
  $('original').onclick = () => {
    const cfg = SITE_CONFIG[activeSite];
    cfg.prefs()?.mode(cfg.nativeKey);
  };

  chrome.storage?.local?.get?.(['popup_site', 'popup_site_ts', 'active_terminal_site', 'active_terminal_ts']).then?.(res => {
    const manualTs = Number(res?.popup_site_ts) || 0;
    const activeTs = Number(res?.active_terminal_ts) || 0;
    if (SITES.includes(res?.active_terminal_site) && activeTs > manualTs) {
      activeSite = res.active_terminal_site;
      render();
      return;
    }
    if (SITES.includes(res?.popup_site)) {
      activeSite = res.popup_site;
      render();
    }
  }).catch?.(() => {});

  xxPrefs.watch((mode, language, parts, opts) => {
    lang = language;
    states.gmgn = { mode, lang: language, parts, opts: opts || { ...xxPrefs.defaults } };
    render();
  });

  if (globalThis.xxDebotPrefs) {
    globalThis.xxDebotPrefs.watch((mode, language, parts, opts) => {
      lang = language;
      states.debot = { mode, lang: language, parts, opts: opts || { ...xxDebotPrefs.defaults } };
      render();
    });
  }

  if (globalThis.xxBasedbotPrefs) {
    globalThis.xxBasedbotPrefs.watch((mode, language, parts, opts) => {
      lang = language;
      states.basedbot = { mode, lang: language, parts, opts: opts || { ...xxBasedbotPrefs.defaults } };
      render();
    });
  }

  if (globalThis.xxAvePrefs) {
    globalThis.xxAvePrefs.watch((mode, language, parts, opts) => {
      lang = language;
      states.ave = { mode, lang: language, parts, opts: opts || { ...xxAvePrefs.defaults } };
      render();
    });
  }
})();
