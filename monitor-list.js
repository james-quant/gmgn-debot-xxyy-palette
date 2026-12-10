/* Read-only projection of GMGN's own /follow WalletTable with auto-load, live search, and copy actions. */
globalThis.xxMonitorList = (root, local, header, msg, link, zh) => {
  const say = (en, cn) => (zh ? cn : en);
  const source = new URL(link.href, location.href);
  const chain = location.pathname.match(/^\/([a-z0-9_-]{2,16})\//i)?.[1] || '';
  if (source.origin !== location.origin || source.pathname !== '/follow') return () => {};
  if (chain && !/^(token|address|wallet|follow|monitor|watchlists)$/i.test(chain)) {
    source.searchParams.set('chain', chain.toLowerCase());
  }

  const box = document.createElement('div'), status = document.createElement('span'), list = document.createElement('div');
  const search = document.createElement('input');
  box.dataset.xxPart = 'monitor-pager';
  list.dataset.xxPart = 'monitor-list';
  search.type = 'search';
  search.placeholder = say('Search wallet name or address…', '搜索钱包名称或地址…');
  search.setAttribute('aria-label', search.placeholder);

  const btn = (text, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.onclick = e => { if (e.isTrusted) fn(); };
    return b;
  };

  let frame = null, clock = 0, pageTimer = 0, scroller = null, signature = '', switched = false, lastDoc = null, attempts = 0;
  let allItems = [], filterQuery = '', listenersOn = false;
  const prev = btn(say('Previous', '上一页'), () => page(-1));
  const next = btn(say('Next', '下一页'), () => page(1));
  const refresh = btn(say('↻ Refresh', '↻ 刷新'), () => { stop(); startLoad(); });

  const isHidden = () => typeof document !== 'undefined' && document.hidden === true;
  const isSiteDisabled = () => document.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true' || globalThis.xxPrefs?.isEnabled?.() === false;
  function stopClock() {
    if (clock) {
      clearInterval(clock);
      clock = 0;
    }
  }
  function startClock() {
    if (frame && !clock && !isHidden() && !isSiteDisabled()) clock = setInterval(poll, 700);
  }
  function onVisibility() {
    if (isHidden() || isSiteDisabled()) { stopClock(); if (isSiteDisabled()) stop(); return; }
    if (frame) { poll(); startClock(); }
  }
  function onPageHide() {
    stopClock();
  }
  function onPageShow() {
    if (isSiteDisabled()) { stop(); return; }
    if (frame && !isHidden()) { poll(); startClock(); }
  }
  function onTapEnabled(ev) {
    if (ev?.detail?.enabled === false || isSiteDisabled()) stop();
  }
  function attachListeners() {
    if (listenersOn) return;
    listenersOn = true;
    document.addEventListener?.('visibilitychange', onVisibility);
    document.addEventListener?.('xxyy:tap-enabled', onTapEnabled);
    window.addEventListener?.('pagehide', onPageHide);
    window.addEventListener?.('pageshow', onPageShow);
  }
  function detachListeners() {
    if (!listenersOn) return;
    listenersOn = false;
    document.removeEventListener?.('visibilitychange', onVisibility);
    document.removeEventListener?.('xxyy:tap-enabled', onTapEnabled);
    window.removeEventListener?.('pagehide', onPageHide);
    window.removeEventListener?.('pageshow', onPageShow);
  }

  function startLoad() {
    if (frame || isSiteDisabled()) return;
    attempts = 0;
    attachListeners();
    frame = document.createElement('iframe');
    frame.dataset.xxPart = 'follow-source';
    frame.inert = true;
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.title = 'GMGN · /follow';
    frame.src = source.href;
    local.append(frame);
    status.textContent = say('Loading GMGN wallets…', '正在读取 GMGN 钱包…');
    poll();
    startClock();
  }

  msg.replaceWith(box);
  box.append(search, refresh, prev, next, status, link);
  local.append(list);
  prev.hidden = next.hidden = true;

  search.addEventListener('input', () => {
    filterQuery = search.value.trim().toLowerCase();
    renderRows();
  });

  function page(dir) {
    if (scroller && !isSiteDisabled()) {
      const rows = Math.max(1, Math.floor(scroller.clientHeight / 44));
      scroller.scrollTop += dir * rows * 44;
      if (pageTimer) clearTimeout(pageTimer);
      pageTimer = setTimeout(() => { pageTimer = 0; poll(); }, 120);
    }
  }

  const clean = n => (n?.innerText || '').replace(/[\ue000-\uf8ff\u200b]/g, '').replace(/\s+/g, ' ').trim().slice(0, 110);

  function stop() {
    stopClock();
    if (pageTimer) { clearTimeout(pageTimer); pageTimer = 0; }
    detachListeners();
    frame?.remove();
    frame = null;
    scroller = null;
    lastDoc = null;
    signature = '';
    allItems = [];
    list.replaceChildren();
  }

  function fail() {
    stop();
    status.textContent = say('Wallet table unavailable. Use GMGN management.', '未读到原生钱包表，请点击右侧或刷新重试。');
    prev.hidden = next.hidden = true;
  }

  function renderRows() {
    const visible = filterQuery
      ? allItems.filter(([name, , , url]) => name.toLowerCase().includes(filterQuery) || url.toLowerCase().includes(filterQuery))
      : allItems;
    const frag = document.createDocumentFragment();
    for (const [name, bal, recent, url] of visible) {
      const addr = url.split('/').filter(Boolean).pop() || '';
      const r = document.createElement('div');
      r.dataset.xxRow = 'body';
      for (let i = 0; i < 6; i++) {
        const c = document.createElement('span');
        c.dataset.xxCell = i + 1;
        if (i === 0) c.textContent = '—';
        else if (i === 1) {
          const a = document.createElement('a');
          a.href = url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = name;
          a.title = addr || name;
          c.append(a);
        } else if (i === 2) c.textContent = '—';
        else if (i === 3) c.textContent = bal;
        else if (i === 4) c.textContent = recent;
        else {
          const copyBtn = document.createElement('button');
          copyBtn.type = 'button';
          copyBtn.textContent = say('Copy', '复制');
          copyBtn.title = addr;
          copyBtn.onclick = async e => {
            if (!e.isTrusted || !addr) return;
            try {
              await navigator.clipboard.writeText(addr);
              copyBtn.textContent = say('Copied', '✓ 已复制');
              setTimeout(() => { if (copyBtn.isConnected) copyBtn.textContent = say('Copy', '复制'); }, 1200);
            } catch {}
          };
          const openLink = document.createElement('a');
          openLink.href = url;
          openLink.target = '_blank';
          openLink.rel = 'noopener noreferrer';
          openLink.textContent = '↗';
          openLink.setAttribute('aria-label', say('View wallet', '查看钱包'));
          c.append(copyBtn, openLink);
        }
        r.append(c);
      }
      frag.append(r);
    }
    list.replaceChildren(frag);
    status.textContent = allItems.length
      ? (filterQuery
        ? say(`Showing ${visible.length}/${allItems.length}`, `匹配 ${visible.length}/${allItems.length}`)
        : say(`GMGN · window: ${allItems.length}`, `当前窗口：${allItems.length}`))
      : say('No wallet rows displayed by GMGN', 'GMGN 当前未显示钱包行');
  }

  function poll() {
    if (isHidden()) return;
    if (isSiteDisabled() || !frame || !root.isConnected || !local.contains(frame) || root.dataset.xxDashboard !== 'monitors') {
      stop();
      return;
    }
    try {
      const d = frame.contentDocument;
      if (!d || d.location.origin !== source.origin || d.location.pathname !== '/follow') {
        if (++attempts > 22) fail();
        return;
      }
      if (lastDoc !== d) { lastDoc = d; switched = false; signature = ''; }
      const t = d.querySelector('[data-sentry-component=WalletTable]');
      if (!t) {
        const tab = [...d.querySelectorAll('[role=tab]')].find(b => /^(钱包|Wallets?)\s*[\d,.KM万]*$/i.test(clean(b)));
        if (tab && !switched && tab.getAttribute('aria-selected') !== 'true') { switched = true; tab.click(); }
        if (++attempts > 22) fail();
        return;
      }
      const h = t.querySelector('[data-sentry-component=Sticky]')?.firstElementChild;
      const head = Array.from(h?.children || [], clean);
      const iName = head.findIndex(x => /^(钱包|Wallet)$/i.test(x));
      const iBal = head.findIndex(x => /^(余额|Balance)$/i.test(x));
      const iTime = head.findIndex(x => /^(最近时间|Last active|Last activity|Last time|Recent time)$/i.test(x));
      if (iName < 0 || iBal < 0) { if (++attempts > 22) fail(); return; }
      scroller = t.querySelector('.virtual-list-container')?.firstElementChild;
      if (!scroller) { if (++attempts > 22) fail(); return; }
      attempts = 0;

      const items = [];
      for (const slot of scroller.firstElementChild?.children || []) {
        const cells = slot.firstElementChild?.firstElementChild?.children;
        if (cells?.length !== head.length) continue;
        const nameCell = cells[iName], wallet = nameCell.querySelector('a[href]');
        if (!wallet) continue;
        const u = new URL(wallet.href, source);
        if (u.origin !== source.origin || !/^\/(?:[a-z0-9_-]+\/)?(?:address|wallet)\/[A-Za-z0-9]+\/?$/i.test(u.pathname)) continue;
        const name = clean(nameCell.querySelector('[data-sentry-component=AutoTruncateText]')) || u.pathname.split('/').pop();
        items.push([name, clean(cells[iBal]) || '—', iTime >= 0 ? clean(cells[iTime]) || '—' : '—', u.origin + u.pathname]);
      }
      const timeCell = header.querySelector('[data-xx-cell="5"]');
      const nextTime = iTime >= 0 ? head[iTime] : say('Last trade', '最后交易时间');
      if (timeCell && timeCell.textContent !== nextTime) timeCell.textContent = nextTime;
      const balCell = header.querySelector('[data-xx-cell="4"]');
      if (balCell && balCell.textContent !== head[iBal]) balCell.textContent = head[iBal];

      const sig = JSON.stringify(items);
      if (sig !== signature) {
        signature = sig;
        allItems = items;
        renderRows();
      }
      if (prev.hidden) prev.hidden = false;
      if (next.hidden) next.hidden = false;
      const prevDis = scroller.scrollTop < 1;
      const nextDis = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
      if (prev.disabled !== prevDis) prev.disabled = prevDis;
      if (next.disabled !== nextDis) next.disabled = nextDis;
    } catch {
      if (++attempts > 22) fail();
    }
  }

  startLoad();
  return stop;
};
