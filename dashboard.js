/* In-place dashboard renderer. Only GMGN owns rows, virtual scrolling and actions. */
(() => {
  const C = globalThis.xxDashboardContract, sc = n => '[data-sentry-component="' + n + '"]';
  const TAB_TITLE_RE = /^(最新成交|交易活动|我的持仓|持仓管理|持仓|持有者|持有人|Holders|头部交易者|订单|挂单|Dev\s*代币|Trades|Activity|Positions|Holding|Top\s*traders|Orders|Dev\s*tokens?)(?:\s*\(?[\d.,KM万]+\)?)?$/i;
  const TAB_MATCHERS = [
    ['holds', /^(持仓管理|我的持仓|持仓|Positions?|Holdings?)$/i],
    ['trades', /^(最新成交|交易活动|实时交易|Trades|Activity|Transactions)$/i],
    ['holders', /^(Holders|持有者|持有人)(?:\s*\(?[\d.,KM万]+\)?)?$/i],
    ['topTraders', /^(头部交易者|顶级交易者|Top\s*traders?)$/i],
    ['orders', /^(订单管理|当前委托|订单|挂单|Orders?|Limit\s*orders?)(?:\s*\(?[\d.,KM万]+\)?)?$/i],
    ['scanning', /^(Dev\s*代币|开发者代币|Dev\s*tokens?)(?:\s*\(?[\d.,KM万]+\)?)?$/i]
  ];
  const pages = [
    ['myTrades', '', '收益统计', 'PnL'], ['holds', 'holding', '持仓管理', 'Positions'],
    ['trades', 'activity', '最新成交', 'Trades'], ['holders', 'holders', 'Holders', 'Holders'],
    ['topTraders', 'traders', '头部交易者', 'Top traders'], ['orders', 'orders', '订单管理', 'Orders'],
    ['monitors', '', '监控管理', 'Tracking'], ['scanning', 'dev_token', 'Dev代币', 'Dev tokens']
  ];
  const english = {
    trades: ['Time', 'Type', 'Price USD', 'Total USD', '{token}', 'Total {quote}', 'Trader', 'Actions'],
    holds: ['Token', 'Profit', 'P&L', 'Total bought', 'Held {quote}', 'Tokens held', 'Total sold', 'Actions'],
    holders: ['Rank', 'Wallet', 'Holdings / Value', 'Share', 'Profit', '{quote} source', 'Token source', 'Balance ({quote})', 'Last trade', 'Bought / Avg MC', 'Sold / Avg MC', 'Actions'],
    topTraders: ['Rank', 'Wallet', 'Wallet balance', 'Profit', 'Bought / Avg MC', 'Sold / Avg MC', 'Holdings', 'Actions'],
    orders: ['', 'Token', 'Wallet', 'Amount / Ratio', 'Trigger', 'Created at', 'Target price', 'Status', 'Slippage', 'Trading fee', 'Created / Expires', 'Actions'],
    monitors: ['Select all', 'Wallet', 'Wallet group', '{quote} balance', 'Last trade', 'Actions'],
    scanning: ['Token', 'CA', 'Created', 'Market cap', 'Holders']
  };
  english.myTrades = english.trades;

  const QUOTE_UNITS = {
    bsc: 'BNB', sol: 'SOL', eth: 'ETH', base: 'ETH', arb: 'ETH', arbitrum: 'ETH',
    op: 'ETH', optimism: 'ETH', blast: 'ETH', avax: 'AVAX', tron: 'TRX',
    sui: 'SUI', ton: 'TON', polygon: 'POL', matic: 'POL', sonic: 'S', bera: 'BERA', monad: 'MON',
    elysium: 'LAVA'
  };

  const owned = 'data-xx-part', attr = (n, k, v) => { if (n.getAttribute(k) !== String(v)) n.setAttribute(k, v); };
  const text = (n, v) => { if (n.textContent !== v) n.textContent = v; };
  const isSiteDisabled = () => document.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true';
  function part(tag, kind) { const e = document.createElement(tag); e.setAttribute(owned, kind); return e; }
  const compact = s => (s || '').replace(/[\u200b\ue000-\uf8ff]/gu, '').replace(/\s+/g, ' ').trim();
  const children = n => Array.from(n.children).filter(e => !e.hasAttribute(owned));
  function nativeText(n) {
    return compact(Array.from(n.childNodes).filter(c => c.nodeType !== 1 || !c.hasAttribute(owned)).map(c => c.textContent).join(' '));
  }
  function nativeKey(t) {
    if (!t) return undefined;
    const byId = pages.find(p => p[1] && t.id?.endsWith('-tab-' + p[1]))?.[0];
    if (byId) return byId;
    const label = compact(t.textContent);
    return TAB_MATCHERS.find(([, re]) => re.test(label))?.[0];
  }
  function findDashboardRoots() {
    const out = [];
    for (const tabs of document.querySelectorAll('.pi-tabs:has(> .pi-tabs-nav [role="tab"])')) {
      if (tabs.closest('[data-sentry-component="WalletTrack"], [data-xxw-track-root], aside[data-xxsb]')) continue;
      const navTabs = [...tabs.querySelectorAll(':scope > .pi-tabs-nav [role="tab"]')];
      const hasActivityId = navTabs.some(t => t.id?.endsWith('-tab-activity') || t.id?.endsWith('-tab-trades'));
      const matchedCount = navTabs.filter(t => TAB_TITLE_RE.test(compact(t.textContent))).length;
      if (hasActivityId || matchedCount >= 2) out.push(tabs);
    }
    return out;
  }

  function unit(pathname = location.pathname, search = location.search) {
    const seg = pathname.match(/^\/([a-z0-9_-]{2,16})\/(?:token|address|wallet)\//i)?.[1]
      || pathname.split('/').find(v => Object.hasOwn(QUOTE_UNITS, v.toLowerCase()))
      || new URLSearchParams(search).get('chain') || '';
    return QUOTE_UNITS[seg.toLowerCase()] || '';
  }

  function labels(k, zh) {
    const coin = compact(document.querySelector('[data-testid="token-detail-symbol"]')?.textContent);
    return (zh ? C[k].columns : english[k]).map(s => s.replace('{quote}', unit() || (zh ? '主币' : 'Base')).replace('{token}', coin || (zh ? '代币数量' : 'Token amount')));
  }

  function splitTracks(g) {
    const str = String(g || '').trim();
    if (!str) return [];
    const tokens = [];
    let cur = '', depth = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === '(') depth++;
      else if (ch === ')' && depth > 0) depth--;
      if (/\s/.test(ch) && depth === 0) {
        if (cur) { tokens.push(cur); cur = ''; }
      } else cur += ch;
    }
    if (cur) tokens.push(cur);
    const out = [];
    for (const tok of tokens) {
      const m = tok.match(/^repeat\(\s*(\d+)\s*,([\s\S]+)\)$/i);
      if (m) {
        const count = Math.min(40, Math.max(1, parseInt(m[1], 10)));
        const inner = m[2].trim();
        for (let i = 0; i < count; i++) out.push(inner);
      } else out.push(tok);
    }
    return out;
  }
  function resolveDynamicGrid(k, headerCols) {
    if ((k !== 'holders' && k !== 'topTraders') || !Array.isArray(headerCols) || headerCols.length < 3) return '';
    return headerCols.map((hdr, j) => {
      const raw = String(hdr || '').trim();
      if (j === 0 && /^(rank|排名|#)$/i.test(raw)) return 'minmax(48px, 0.45fr)';
      if (j === 0 || (/钱包|持有者|交易者|wallet|holder|maker|trader/i.test(raw) && !/来源|创建|余额|source|created|balance/i.test(raw))) {
        return 'minmax(240px, 2.15fr)';
      }
      if (/余额.*活跃|balance.*active|last\s*active/i.test(raw)) return 'minmax(174px, 1.5fr)';
      if (/创建时间|创建于|created|wallet\s*age/i.test(raw)) return 'minmax(108px, 0.92fr)';
      if (/买入.*市值|总买入|bought.*mc|total\s*bought/i.test(raw)) return 'minmax(166px, 1.45fr)';
      if (/卖出.*市值|总卖出|sold.*mc|total\s*sold/i.test(raw)) return 'minmax(166px, 1.45fr)';
      if (/未实现|unrealized/i.test(raw)) return 'minmax(122px, 1.05fr)';
      if (/总?利润|profit|p&l|pnl/i.test(raw)) return 'minmax(112px, 0.95fr)';
      if (/持仓占比|持仓量|持仓|holdings|share|owned/i.test(raw)) return 'minmax(154px, 1.35fr)';
      if (/来源|转入金额|source|transfer|funding/i.test(raw)) return 'minmax(176px, 1.55fr)';
      if (/余额|balance/i.test(raw)) return 'minmax(116px, 1fr)';
      if (/最后交易|最后活跃|last\s*trade/i.test(raw)) return 'minmax(108px, 0.95fr)';
      if (/占比|ratio|%/i.test(raw)) return 'minmax(80px, 0.7fr)';
      if (/喊单|操作|call|alert|action/i.test(raw)) return 'minmax(76px, 0.65fr)';
      let visLen = 0;
      for (let ci = 0; ci < raw.length; ci++) visLen += raw.charCodeAt(ci) > 127 ? 2 : 1;
      const px = Math.max(96, Math.min(190, Math.round(visLen * 7 + 34)));
      return 'minmax(' + px + 'px, ' + (px / 110).toFixed(2) + 'fr)';
    }).join(' ');
  }

  function sumTrackMinPx(gridStr) {
    let total = 0;
    for (const tok of splitTracks(gridStr)) {
      const m = tok.match(/minmax\(\s*(\d+(?:\.\d+)?)px\s*,/i) || tok.match(/^(\d+(?:\.\d+)?)px$/i);
      total += m ? Number(m[1]) : 90;
    }
    return Math.round(total);
  }

  globalThis.xxSplitTracks = splitTracks;
  globalThis.xxResolveDynamicGrid = resolveDynamicGrid;
  globalThis.xxUnitForChain = unit;

  function layout(n, k, override, count, headerCols) {
    const spec = { ...C[k], ...override };
    attr(n, 'data-xx-grid', k);
    let cols = spec.grid;
    const dyn = (k === 'holders' || k === 'topTraders') && Array.isArray(headerCols) && headerCols.length === count
      ? resolveDynamicGrid(k, headerCols)
      : '';
    if (dyn && (k === 'holders' || splitTracks(cols).length !== count)) {
      cols = dyn;
    } else if (count && splitTracks(cols).length !== count) {
      cols = 'repeat(' + count + ', minmax(0px, 1fr))';
    }
    for (const [s, v] of Object.entries({ '--xx-cols': cols, '--xx-gap': spec.gap, '--xx-pad': spec.padding, '--xx-cell-pad': spec.cellPadding, '--xx-head': spec.headHeight + 'px' }))
      if (n.style.getPropertyValue(s) !== v) n.style.setProperty(s, v);
    return cols;
  }

  function map(k, h) {
    const keys = h.map(nativeText);
    return { src: keys.map((_, i) => i), cols: keys.slice() };
  }

  function fill(row, model, isHead, forceHeadCaption = false, gridKey = '') {
    const all = children(row), tag = row.tagName === 'TR' ? (isHead ? 'th' : 'td') : 'div', { src, cols } = model;
    const extra = new Map(Array.from(row.children).filter(e => e.getAttribute(owned) === 'cell').map(e => [+e.dataset.xxCell, e]));
    const k = gridKey || (!isHead ? (row.closest('[data-xx-grid]')?.dataset.xxGrid || '') : '');
    const tagged = new Set();
    for (let j = 0; j < src.length; j++) {
      const native = all[src[j]];
      let cell = native;
      if (!cell) {
        cell = extra.get(j + 1);
        if (!cell) { cell = part(tag, 'cell'); row.append(cell); }
        extra.delete(j + 1);
        let value = isHead ? cols[j] : '—';
        if (!isHead) {
          if ((k === 'holders' && j === 7) || (k === 'topTraders' && j === 2)) {
            const amount = row.querySelector('[data-sentry-component="Balance"] [data-sentry-component="ChainAmount"]');
            if (amount) value = compact(amount.textContent) || '—';
          }
          if (k === 'holders' && j === 2) {
            const amount = row.querySelector('[data-sentry-component="OwnedAmountValue"]');
            if (amount) value = compact(amount.textContent) || '—';
          }
        }
        if (!isHead && k === 'scanning' && j === 1) {
          const a = all[src[0]]?.querySelector('a[href*="/token/"]');
          if (a) try {
            const u = new URL(a.href), id = u.pathname.split('/token/')[1]?.split('/').pop();
            if (u.origin === location.origin && /^(?:0x[\da-f]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})$/i.test(id || '')) {
              value = id.slice(0, 6) + '…' + id.slice(-4);
              attr(cell, 'title', id);
            } else cell.removeAttribute('title');
          } catch {}
        }
        text(cell, value);
      } else if (isHead) {
        if (forceHeadCaption) {
          let caption = Array.from(cell.children).find(e => e.getAttribute(owned) === 'caption');
          if (!caption) { caption = part('span', 'caption'); caption.setAttribute('aria-hidden', 'true'); cell.append(caption); }
          text(caption, cols[j]);
          attr(cell, 'data-xx-headcell', '');
        } else {
          cell.removeAttribute('data-xx-headcell');
          cell.querySelector(':scope > [data-xx-part="caption"]')?.remove();
        }
      }
      tagged.add(cell);
      attr(cell, 'data-xx-cell', j + 1);
    }
    for (const e of extra.values()) e.remove();
    for (const e of all) if (!tagged.has(e)) {
      e.removeAttribute('data-xx-cell');
      e.removeAttribute('data-xx-headcell');
      e.querySelector(':scope > [data-xx-part="caption"]')?.remove();
    }
    attr(row, 'data-xx-row', isHead ? 'head' : 'body');
    if (!isHead && k === 'trades') {
      const cell = all[src[6]], op = cell?.querySelector(':scope > ' + sc('OperationCellView'));
      if (op) {
        attr(cell, 'data-xx-split', '');
        row.querySelector(':scope > [data-xx-part="cell"][data-xx-cell="8"]')?.setAttribute('data-xx-mask', '');
      } else {
        cell?.removeAttribute('data-xx-split');
        row.querySelector('[data-xx-mask]')?.removeAttribute('data-xx-mask');
      }
    }
  }

  const rectGrid = k => ({ holders: 1390, topTraders: 985, scanning: 680 })[k] || 860;

  function renderNative(p, k, zh, sub) {
    const orderKind = row => {
      const val = compact(row.querySelector(sc('ActionTag'))?.textContent);
      if (/dev\s*sell|开发者卖出/i.test(val)) return 2;
      if (/(止盈|止损|take profit|stop loss|TP\s*\/\s*SL)/i.test(val)) return 1;
      if (/限价|(?:买入|卖出)(?:高于|低于)|limit|(?:buy|sell) (?:above|below)/i.test(val)) return 0;
      return -1;
    };
    for (const header of p.querySelectorAll(sc('TableHeader') + ' > .flex-row, .g-table-header > .flex-row, thead > tr')) {
      const h = children(header);
      if (h.length < 3 || !h.some(c => nativeText(c))) continue;
      const table = header.closest('table,' + sc('TableNew') + ',.g-table-wrapper');
      if (!table) continue;
      const model = map(k, h);
      if (model.src.filter(i => i >= 0).length < 2) continue;
      let forceCaption = false;
      let trackCount = h.length;
      if (k === 'orders' && sub?.i === 2) {
        const keys = h.map(nativeText), match = re => keys.findIndex(s => re.test(s));
        model.src = [-1, match(/^(币种|代币|token)$/i), match(/^(钱包|wallet)$/i), match(/Dev卖出比例|Dev sell ratio/i), match(/状态|status/i), match(/创建时间|Created at/i)];
        model.cols = zh ? sub.variant.columns : ['', 'Token', 'Wallet', 'Dev sell ratio', 'Status', 'Created'];
        trackCount = model.src.length;
        forceCaption = true;
      } else if (k === 'trades' && h.length === 7 && table.querySelector(sc('OperationCellView'))) {
        trackCount = 8;
      }
      const isNativeTable = table.tagName === 'TABLE';
      const bodyRows = isNativeTable
        ? [...table.querySelectorAll(':scope > tbody > tr')].filter(r => children(r).length === h.length && !r.querySelector('td[colspan]:not([colspan="1"])'))
        : [...table.querySelectorAll('[data-recycler-key] .flex-row,' + sc('ActivityItemViewNew'))].filter(r => children(r).length === h.length && r.closest('table,' + sc('TableNew') + ',.g-table-wrapper') === table);
      const curMin = table.style.getPropertyValue('--xx-min');

      const usedCols = layout(table, k, sub?.variant, trackCount, model.cols);
      const minPx = Math.max(rectGrid(k), (k === 'holders' || k === 'topTraders') ? sumTrackMinPx(usedCols) : 0);
      if (curMin !== minPx + 'px') table.style.setProperty('--xx-min', minPx + 'px');
      fill(header, model, true, forceCaption, k);

      if (isNativeTable) {
        for (const r of bodyRows) {
          fill(r, model, false, false, k);
          if (k === 'orders') {
            const hide = orderKind(r) !== (sub?.i || 0);
            r.toggleAttribute('data-xx-order-unmatched', hide);
          }
        }
        if (k === 'orders') {
          const box = table.closest('[data-sentry-component="OrderList"]') || table.parentElement;
          let note = box.querySelector(':scope > [data-xx-part="order-state"]');
          const visible = table.querySelector('tbody tr[data-xx-row=body]:not([data-xx-order-unmatched])');
          if (!visible && !note) { note = part('div', 'order-state'); box.append(note); }
          if (visible) note?.remove();
          else if (note) text(note, zh ? 'GMGN 当前列表没有可识别为此类型的订单。' : 'No matching order type in the current GMGN list.');
        }
      } else {
        for (const r of bodyRows) fill(r, model, false, false, k);
      }
    }
  }

  function detach(n) {
    for (const e of n.querySelectorAll('[data-xx-part]')) e.remove();
    for (const key of ['data-xx-quick', 'data-xx-native-path', 'data-xx-native-extra', 'data-xx-order-unmatched', 'data-xx-mine'])
      for (const e of n.querySelectorAll('[' + key + ']')) e.removeAttribute(key);
    for (const e of [n, ...n.querySelectorAll('[data-xx-grid],[data-xx-cell],[data-xx-row],[data-xx-split],[data-xx-dashboard],[data-xx-headcell]')]) {
      for (const key of ['data-xx-grid', 'data-xx-cell', 'data-xx-row', 'data-xx-split', 'data-xx-headcell', 'data-xx-dashboard', 'data-xx-local']) e.removeAttribute(key);
      for (const key of ['--xx-cols', '--xx-gap', '--xx-pad', '--xx-cell-pad', '--xx-head', '--xx-min']) e.style.removeProperty(key);
    }
  }

  const mounts = new Map();
  function mount(root) {
    const nav = root.querySelector(':scope > .pi-tabs-nav'), bar = part('div', 'nav'), scroll = part('div', 'nav-scroll'), ul = document.createElement('ul');
    const local = part('div', 'local');
    local.setAttribute('role', 'tabpanel');
    ul.setAttribute('role', 'tablist');
    scroll.append(ul);
    bar.append(scroll);
    nav.before(bar);
    root.append(local);

    let manual = '', previous = '', lastLocal = '', timer = 0, rafId = 0, stopped = false, mut, stopMonitor = null, applied = null, ticket = 0, dirtyWhileHidden = false;
    const original = () => [...nav.querySelectorAll('[role="tab"]')];
    const zh = () => {
      const native = original();
      if (native.some(n => /[\u3400-\u9fff]/.test(n.textContent))) return true;
      if (native.some(n => /[a-z]{2,}/i.test(n.textContent))) return false;
      return document.documentElement.dataset.xxyyLang === 'zh';
    };

    function clearPersonalFilter() {
      applied = null;
      ticket++;
      const pane = root.querySelector('[role=tabpanel][id$="-panel-activity"]') || root.querySelector('.pi-tabs-tabpane-active');
      const m = pane?.querySelector('[data-sentry-component=MakerTitleNew]');
      const btn = m?.querySelector('button[aria-haspopup=dialog]') || m?.closest('[data-sentry-component=TableHeader] > .flex-row > div, .g-table-header > .flex-row > div')?.querySelector('button[aria-haspopup=dialog]');
      if (!btn) { update(); return; }
      if (btn.getAttribute('aria-expanded') !== 'true') btn.click();
      setTimeout(() => {
        const dialog = document.getElementById(btn.getAttribute('aria-controls') || '')
          || [...document.querySelectorAll('[role=dialog]')].find(d => d.querySelector('[data-sentry-component=FilterWalletSearch]') && d.getBoundingClientRect().width);
        const reset = dialog && [...dialog.querySelectorAll('button')].find(n => /^(重置|清除|清空|Reset|Clear)$/i.test(compact(n.textContent)));
        if (reset) {
          reset.click();
          setTimeout(() => {
            const applyBtn = [...dialog.querySelectorAll('button')].find(n => /^(应用|确定|Apply)$/i.test(compact(n.textContent)));
            applyBtn?.click();
          }, 40);
        }
        update();
      }, 90);
    }

    function openPersonalFilter() {
      choose(pages.find(p => p[0] === 'trades'));
      const id = ticket;
      let tries = 0;
      const start = () => {
        if (!root.isConnected || root.dataset.xxDashboard !== 'trades') return;
        const pane = root.querySelector('[role=tabpanel][id$="-panel-activity"]') || root.querySelector('.pi-tabs-tabpane-active'), m = pane?.querySelector('[data-sentry-component=MakerTitleNew]');
        const btn = m?.querySelector('button[aria-haspopup=dialog]') || m?.closest('[data-sentry-component=TableHeader] > .flex-row > div, .g-table-header > .flex-row > div')?.querySelector('button[aria-haspopup=dialog]');
        if (!btn) { if (++tries < 12) setTimeout(start, 80); return; }
        if (btn.getAttribute('aria-expanded') !== 'true') btn.click();
        let retries = 0;
        const prefill = () => {
          if (!root.isConnected || root.dataset.xxDashboard !== 'trades') return;
          const dialog = document.getElementById(btn.getAttribute('aria-controls') || '')
            || [...document.querySelectorAll('[role=dialog]')].find(d => d.querySelector('[data-sentry-component=FilterWalletSearch]') && d.getBoundingClientRect().width);
          const mine = dialog && [...dialog.querySelectorAll('button')].find(n => /^(筛选你的钱包|Filter (?:by )?your wallets?|Filter my wallets?)$/i.test(compact(n.textContent)));
          if (mine) {
            mine.click();
            setTimeout(() => {
              const val = dialog.querySelector('input')?.value?.trim();
              if (!/^(?:0x[0-9a-fA-F]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})$/.test(val || '')) return;
              afterApply(dialog, id, 'personal', () => dialog.querySelector('input')?.value?.trim() === val, val);
            }, 80);
            return;
          }
          if (retries++ < 8) setTimeout(prefill, 65);
        };
        prefill();
      };
      setTimeout(start, 110);
    }

    function openInsiderFilter() {
      const id = ++ticket;
      setTimeout(() => {
        if (!root.isConnected || root.dataset.xxDashboard !== 'holders') return;
        const p = root.querySelector('.pi-tabs-tabpane-active[id$="-panel-holders"]') || root.querySelector('.pi-tabs-tabpane-active');
        const trigger = p?.querySelector(sc('TableHeader') + ' > .flex-row, .g-table-header > .flex-row')?.firstElementChild?.querySelector('button[aria-haspopup=dialog]');
        if (!trigger) return;
        if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
        let tries = 0;
        const fillDialog = () => {
          if (!root.isConnected || root.dataset.xxDashboard !== 'holders') return;
          const findTag = d => d && [...d.querySelectorAll('[title]')].find(n => /^(老鼠仓|Insiders?|Rat traders?)$/i.test(n.title));
          const d = [document.getElementById(trigger.getAttribute('aria-controls') || ''), ...document.querySelectorAll('[role=dialog]')].find(d => d?.getBoundingClientRect().width && findTag(d));
          const tag = findTag(d);
          if (!tag) { if (++tries < 10) setTimeout(fillDialog, 70); return; }
          const item = tag.closest('.cursor-pointer');
          if (item?.querySelector('[data-icon=IconSinglechoice16px]')) item.click();
          afterApply(d, id, 'insider', () => {
            const selected = [...d.querySelectorAll('[data-sentry-component=FilterCheckboxBase] .cursor-pointer')].filter(n => !n.querySelector('[data-icon=IconSinglechoice16px]'));
            return selected.length === 1 && !!selected[0].querySelector('[title]') && /^(老鼠仓|Insiders?|Rat traders?)$/i.test(selected[0].querySelector('[title]').title);
          });
        };
        fillDialog();
      }, 110);
    }

    const inner = globalThis.xxMakeSubpage(root, bar, update, {
      openPersonal: openPersonalFilter,
      clearPersonal: clearPersonalFilter,
      openInsider: openInsiderFilter
    });

    function afterApply(d, id, kind, check, wallet = '') {
      if (!d || d.dataset.xxListening === String(id)) return;
      d.dataset.xxListening = String(id);
      d.addEventListener('click', e => {
        const btn = e.target.closest('button,.cursor-pointer,[role=button]');
        if (!e.isTrusted || id !== ticket || !btn || !(/^(应用|Apply)$/i.test(compact(btn.textContent))) || !check()) return;
        setTimeout(() => {
          if (!root.isConnected || id !== ticket || d.getBoundingClientRect().width) return;
          applied = { kind, path: location.pathname, wallet };
          update();
        }, 120);
      }, true);
    }

    function invalidate(e) {
      if (e.target.closest('[data-xx-sub],[aria-haspopup=dialog]')) {
        applied = null;
        ticket++;
      }
    }
    root.addEventListener('pointerdown', invalidate, true);
    root.addEventListener('keydown', invalidate, true);

    function choose(entry) {
      applied = null;
      ticket++;
      const [k] = entry, nt = original().find(n => nativeKey(n) === k);
      inner.leave(k);
      if (nt) { manual = ''; nt.click(); }
      else { manual = k; previous = original().find(n => n.getAttribute('aria-selected') === 'true')?.id || ''; }
      update();
    }

    function bindTabKeydown(b) {
      b.addEventListener('keydown', e => {
        const all = [...ul.querySelectorAll('button[role="tab"]')];
        const idx = all.indexOf(b);
        if (idx < 0) return;
        let j = -1;
        if (e.key === 'ArrowRight') j = (idx + 1) % all.length;
        else if (e.key === 'ArrowLeft') j = (idx + all.length - 1) % all.length;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = all.length - 1;
        if (j >= 0) { e.preventDefault(); all[j].focus(); all[j].click(); }
      });
    }

    const bs = pages.map(entry => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.dataset.xxTab = entry[0];
      b.addEventListener('click', () => choose(entry));
      bindTabKeydown(b);
      li.append(b);
      ul.append(li);
      return b;
    });

    function syncExtraTabs(native, sel, hasManual) {
      const extras = native.filter(nt => !nativeKey(nt));
      const existing = new Map([...ul.querySelectorAll('li[data-xx-extra-tab]')].map(li => [li.dataset.xxExtraTab, li]));
      const activeIds = new Set();
      for (const nt of extras) {
        const id = nt.id || compact(nt.textContent);
        if (!id) continue;
        activeIds.add(id);
        let li = existing.get(id);
        if (!li) {
          li = document.createElement('li');
          li.dataset.xxExtraTab = id;
          const b = document.createElement('button');
          b.type = 'button';
          b.setAttribute('role', 'tab');
          b.addEventListener('click', () => {
            applied = null; ticket++; manual = '';
            inner.leave('extra');
            nt.click();
            update();
          });
          bindTabKeydown(b);
          li.append(b);
          ul.append(li);
        }
        const b = li.firstElementChild;
        text(b, compact(nt.textContent) || id);
        const selected = !hasManual && sel === nt;
        attr(b, 'aria-selected', selected);
        b.tabIndex = selected ? 0 : -1;
      }
      for (const [id, li] of existing) if (!activeIds.has(id)) li.remove();
    }

    function update() {
      if (stopped || isSiteDisabled()) return;
      const native = original(), sel = native.find(n => n.getAttribute('aria-selected') === 'true') || nav.querySelector('.pi-tabs-tab-active [role=tab]');
      if (manual && previous && sel && sel.id !== previous) manual = '';
      const nk = nativeKey(sel);
      if (applied && (applied.path !== location.pathname || nk !== (applied.kind === 'personal' ? 'trades' : 'holders'))) applied = null;
      const k = manual || (applied?.kind === 'personal' ? 'myTrades' : (nk || (sel ? 'extra' : '')));
      const ch = zh();
      if (k !== 'monitors' && stopMonitor) { stopMonitor(); stopMonitor = null; }
      if (!k) { root.removeAttribute('data-xx-dashboard'); return; }

      const quick = [...nav.querySelectorAll('.pi-tabs-extra-content button')].find(b => /^(一键买卖|Quick Buy\s*\/\s*Sell|Quick Trade)$/i.test(compact(b.textContent)));
      if (quick) for (let n = quick; n && n !== nav; n = n.parentElement) attr(n, 'data-xx-quick', '');
      attr(root, 'data-xx-dashboard', k);

      for (const [i, page] of pages.entries()) {
        const b = bs[i], nt = native.find(n => nativeKey(n) === page[0]);
        const count = /^(holders|scanning)$/.test(page[0]) ? nt?.textContent.match(/[\d][\d,.]*(?:[KM万])?/i)?.[0] : null;
        text(b, (ch ? page[2] : page[3]) + (count ? '(' + count + ')' : ''));
        attr(b, 'aria-selected', page[0] === k);
        b.tabIndex = page[0] === k ? 0 : -1;
      }
      syncExtraTabs(native, sel, Boolean(manual || applied?.kind === 'personal'));

      const pane = document.getElementById(sel?.getAttribute('aria-controls') || sel?.id.replace('-tab-', '-panel-') || '');
      const sub = inner.render(k, ch, pane, applied);
      const useLocal = Boolean(manual);
      attr(root, 'data-xx-local', useLocal ? 'yes' : 'no');

      if (useLocal) {
        const cols = labels(k, ch), sig = JSON.stringify([k, cols, ch, sub.i, location.pathname]);
        if (sig === lastLocal) return;
        lastLocal = sig;
        stopMonitor?.();
        stopMonitor = null;
        local.replaceChildren();
        layout(local, k, sub.variant);
        const header = part('div', 'local-head');
        attr(header, 'data-xx-row', 'head');
        cols.forEach((label, i) => {
          const c = part('div', 'cell');
          attr(c, 'data-xx-cell', i + 1);
          text(c, label);
          header.append(c);
        });
        local.append(header);

        const msg = part('div', 'empty');
        text(msg, k === 'myTrades'
          ? (ch ? '完整逐笔明细请用 GMGN 原生个人钱包筛选。' : 'View your trades using GMGN’s native wallet filter.')
          : (ch ? '钱包和分组由 GMGN 的原生追踪页管理。' : 'Wallets and groups are managed on GMGN.'));
        local.append(msg);

        if (k === 'monitors') {
          const link = document.createElement('a');
          const curChain = location.pathname.match(/^\/([a-z0-9_-]{2,16})\//i)?.[1] || '';
          link.href = '/follow' + (curChain ? '?chain=' + curChain.toLowerCase() : '');
          const real = [...document.querySelectorAll('a[href]')].find(a => {
            try { const u = new URL(a.href); return u.origin === location.origin && u.pathname === '/follow'; } catch { return false; }
          });
          if (real) link.href = real.href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = ch ? '在 GMGN 管理追踪钱包与分组 ↗' : 'Manage tracked wallets on GMGN ↗';
          msg.append(document.createElement('br'), link);
          stopMonitor = globalThis.xxMonitorList?.(root, local, header, msg, link, ch);
        }
        if (k === 'myTrades') {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = ch ? '打开个人成交筛选' : 'Open my trades filter';
          b.title = ch ? '在 GMGN 原生成交表中预填你的钱包，由你确认应用。' : 'Prefill your wallet in the native activity filter; you confirm Apply.';
          b.addEventListener('click', e => { if (e.isTrusted) openPersonalFilter(); });
          msg.append(document.createElement('br'), b);
        }
      } else {
        lastLocal = '';
        if (pane && root.contains(pane) && k !== 'extra') {
          renderNative(pane, k === 'myTrades' ? 'trades' : k, ch, sub);
          if (k === 'myTrades' && applied?.wallet) {
            const norm = s => (/^0x/i.test(s) ? s.toLowerCase() : s), w = norm(applied.wallet);
            for (const row of pane.querySelectorAll('[data-xx-row=body]')) {
              const c = row.querySelector(':scope > [data-xx-cell="7"],:scope > [data-xx-split]');
              let ok = false;
              for (const n of c?.querySelectorAll('a[href],[title],[data-address]') || []) {
                const vals = [n.title, n.dataset.address];
                if (n.tagName === 'A') try {
                  const u = new URL(n.href);
                  if (u.origin === location.origin && /\/(address|wallet)\//.test(u.pathname)) vals.push(u.pathname.split('/').filter(Boolean).pop());
                } catch {}
                if (vals.some(v => v && norm(v) === w)) { ok = true; break; }
              }
              attr(row, 'data-xx-mine', ok ? 'yes' : 'no');
            }
          }
        }
      }
    }

    function schedule() {
      if (stopped || isSiteDisabled() || timer) return;
      timer = setTimeout(() => {
        timer = 0;
        if (stopped || isSiteDisabled() || !root.isConnected) return;
        if (typeof requestAnimationFrame === 'function') {
          if (!rafId) {
            rafId = requestAnimationFrame(() => {
              rafId = 0;
              if (!stopped && !isSiteDisabled() && root.isConnected) update();
            });
          }
        } else {
          update();
        }
      }, 85);
    }
    mut = new MutationObserver(records => {
      if (stopped || isSiteDisabled()) return;
      const relevant = !Array.isArray(records) || records.length === 0 || records.some(r => {
        const el = r?.target?.nodeType === 1 ? r.target : r?.target?.parentElement;
        if (el?.closest?.('[data-xx-part]')) return false;
        if (r?.type === 'childList') {
          const changed = [...(r.addedNodes || []), ...(r.removedNodes || [])];
          if (changed.length > 0 && changed.every(n => n.nodeType === 1 && n.hasAttribute?.(owned))) return false;
        }
        return true;
      });
      if (!relevant) return;
      if (typeof document !== 'undefined' && document.hidden === true) {
        dirtyWhileHidden = true;
        return;
      }
      schedule();
    });
    const onVis = () => {
      if (stopped || isSiteDisabled()) return;
      if (typeof document !== 'undefined' && !document.hidden && dirtyWhileHidden) {
        dirtyWhileHidden = false;
        if (root.isConnected) schedule();
      }
    };
    document.addEventListener?.('visibilitychange', onVis);
    mut.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-selected'] });
    update();
    return () => {
      stopped = true;
      ticket++;
      root.removeEventListener('pointerdown', invalidate, true);
      root.removeEventListener('keydown', invalidate, true);
      document.removeEventListener?.('visibilitychange', onVis);
      mut.disconnect();
      clearTimeout(timer);
      timer = 0;
      if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      rafId = 0;
      stopMonitor?.();
      inner.stop();
      detach(root);
    };
  }

  globalThis.xxDashboardSync = function (on) {
    const active = Boolean(on) && !isSiteDisabled();
    for (const [r, stop] of mounts) if (!active || !r.isConnected || !r.querySelector(':scope > [data-xx-part="nav"]')) { stop(); mounts.delete(r); }
    if (active) for (const r of findDashboardRoots()) if (!mounts.has(r)) mounts.set(r, mount(r));
  };
})();
