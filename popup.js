(() => {
  const $ = id => document.getElementById(id);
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
          tip: '提示：在 GMGN 顶栏点击 XXYY 或按 Alt+X 可直接调出页内设置面板（Alt+Shift+X 一键切换）。'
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
          tip: 'Tip: Click XXYY in GMGN topbar or press Alt+X in page (Alt+Shift+X toggles mode).'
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
          tip: '提示：在 DeBot 顶栏点击 XXYY 或按 Alt+X 可调出页内设置面板（Alt+Shift+X 一键切换）。'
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
          tip: 'Tip: Click XXYY in DeBot topbar or press Alt+X in page (Alt+Shift+X toggles mode).'
        }
      }
    }
  };

  let groups = {};
  let chipBtns = {};
  let debotNavLabel = null;
  let debotQuickNavBtn = null;
  let debotNavBtns = {};

  function toggleDebotNavItem(key) {
    const prefs = globalThis.xxDebotPrefs;
    if (!prefs) return;
    const pool = prefs.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social', 'ai'];
    const cur = Array.isArray(states.debot.opts.navItems) ? states.debot.opts.navItems : pool;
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
    debotNavLabel = null;
    debotQuickNavBtn = null;
    debotNavBtns = {};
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

      container.append(block);
      groups[key] = [label, group];
    }

    if (site === 'debot') {
      const navBlock = document.createElement('div');
      navBlock.className = 'panel-block';
      const navRow = document.createElement('div');
      navRow.className = 'panel-row';
      debotNavLabel = document.createElement('span');
      debotQuickNavBtn = document.createElement('button');
      debotQuickNavBtn.type = 'button';
      debotQuickNavBtn.className = 'chip';
      debotQuickNavBtn.setAttribute('aria-pressed', 'false');
      debotQuickNavBtn.onclick = () => prefs.opt('quickNav', !states.debot.opts.quickNav);
      navRow.append(debotNavLabel, debotQuickNavBtn);
      navBlock.append(navRow);

      const navChips = document.createElement('div');
      navChips.className = 'chips';
      for (const navKey of prefs.navPool || ['recent', 'hold', 'fav', 'hot', 'track', 'social', 'ai']) {
        const nb = document.createElement('button');
        nb.type = 'button';
        nb.className = 'chip';
        nb.dataset.nav = navKey;
        nb.setAttribute('aria-pressed', 'false');
        nb.onclick = () => toggleDebotNavItem(navKey);
        navChips.append(nb);
        debotNavBtns[navKey] = nb;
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
    for (const s of ['gmgn', 'debot']) {
      const tab = $('site-' + s);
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

    if (activeSite === 'debot' && debotNavLabel && debotQuickNavBtn) {
      const notNative = st.mode !== cfg.nativeKey;
      const sidebarOn = st.parts.sidebar === 'xxyy';
      const qnOn = Boolean(st.opts.quickNav) && !sidebarOn;
      const curNav = Array.isArray(st.opts.navItems) ? st.opts.navItems : [];
      debotNavLabel.textContent = c.navTitle;
      debotQuickNavBtn.textContent = c.opts.quickNav;
      debotQuickNavBtn.disabled = !notNative || sidebarOn;
      debotQuickNavBtn.setAttribute('aria-pressed', String(qnOn));
      for (const [navKey, nb] of Object.entries(debotNavBtns)) {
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

    $('modules').setAttribute('aria-label', zh ? '分板块外观' : 'Panel appearance');
    $('detail').textContent = st.mode === 'mixed'
      ? c.detailMixed
      : st.mode === cfg.nativeKey
        ? c.detailNative
        : c.detailXxyy;
    $('tip').textContent = c.tip;
    $('reset').textContent = zh ? '恢复默认' : 'Reset';
  }

  function selectSite(next) {
    if (next !== 'gmgn' && next !== 'debot') return;
    activeSite = next;
    chrome.storage?.local?.set?.({ popup_site: next });
    render();
  }

  for (const s of ['gmgn', 'debot']) {
    $('site-' + s).onclick = () => selectSite(s);
  }

  $('version').textContent = 'v' + (chrome.runtime?.getManifest?.()?.version || '1.3.0');
  $('language').onclick = () => SITE_CONFIG[activeSite].prefs()?.lang(lang === 'zh' ? 'en' : 'zh');
  $('reset').onclick = () => SITE_CONFIG[activeSite].prefs()?.reset();
  $('xxyy').onclick = () => SITE_CONFIG[activeSite].prefs()?.mode('xxyy');
  $('original').onclick = () => {
    const cfg = SITE_CONFIG[activeSite];
    cfg.prefs()?.mode(cfg.nativeKey);
  };

  chrome.storage?.local?.get?.(['popup_site']).then?.(res => {
    if (res?.popup_site === 'debot' || res?.popup_site === 'gmgn') {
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
})();
