/* Subpage control bars: zero dead placeholders; delegates only to verified live GMGN controls. */
(() => {
  const S = globalThis.xxSubviewContract;
  const orderNames = ['Limit orders', 'Auto TP/SL', 'Dev Sell'];
  const add = (p, role, tag = 'div', label = '') => {
    const n = document.createElement(tag);
    n.dataset.xxRole = role;
    if (label) n.textContent = label;
    p.append(n);
    return n;
  };
  const compact = s => (s || '').replace(/[\u200b\ue000-\uf8ff]/gu, '').replace(/\s+/g, ' ').trim();
  const shortAddr = a => (a && a.length > 12 ? a.slice(0, 6) + '…' + a.slice(-4) : a || '');

  function findQuickTagPills(pane) {
    return [...(pane?.querySelectorAll('[data-sentry-component=QuickTagFilter] > .cursor-pointer') || [])];
  }
  function hasInsiderPill(pills) {
    return pills.some(n => /^(老鼠仓|Insiders?|Rat traders?)$/i.test(compact(n.textContent)));
  }

  const isSiteDisabled = () => document.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true' || globalThis.xxPrefs?.isEnabled?.() === false;

  globalThis.xxMakeSubpage = (root, bar, update, actions = {}) => {
    const host = document.createElement('section');
    host.dataset.xxPart = 'subview';
    host.hidden = true;
    (root.querySelector(':scope > .pi-tabs-nav') || bar).after(host);

    const state = { orders: 0 };
    let sig = '';

    function clearHost(removeSubpageAttr = true) {
      sig = '';
      if (!host.hidden) host.hidden = true;
      if (removeSubpageAttr && host.hasAttribute('data-xx-subpage')) host.removeAttribute('data-xx-subpage');
      if (host.style.getPropertyValue('--xx-sub-h') !== '0px') host.style.setProperty('--xx-sub-h', '0px');
      if (host.childNodes.length) host.replaceChildren();
    }

    const onTapEnabled = ev => {
      if (ev?.detail?.enabled === false || isSiteDisabled()) clearHost(true);
    };
    document.addEventListener?.('xxyy:tap-enabled', onTapEnabled);

    function renderOrderTabs(group, zh) {
      const list = add(group, 'list', 'div');
      list.setAttribute('role', 'tablist');
      const options = S.types.orders, selected = state.orders;
      options.forEach((o, i) => {
        const b = add(list, i === selected ? 'current' : 'item', 'button', zh ? o.name : orderNames[i]);
        b.type = 'button';
        b.dataset.xxSub = String(i);
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(i === selected));
        b.tabIndex = i === selected ? 0 : -1;
        b.addEventListener('click', () => {
          state.orders = i;
          sig = '';
          update();
          host.querySelector('button[data-xx-sub="' + i + '"]')?.focus({ preventScroll: true });
        });
        b.onkeydown = e => {
          const j = e.key === 'ArrowRight' ? (i + 1) % options.length : e.key === 'ArrowLeft' ? (i + options.length - 1) % options.length : -1;
          if (j >= 0) { e.preventDefault(); list.querySelector('[data-xx-sub="' + j + '"]').click(); }
        };
      });
    }

    function render(k, zh, pane, applied) {
      if (isSiteDisabled()) {
        clearHost(true);
        return { i: 0, variant: null, missing: false, host };
      }
      const tr = (en, cn) => (zh ? cn : en);
      if (k === 'orders') {
        const i = state.orders || 0;
        const key = 'orders|' + zh + '|' + i;
        if (key !== sig) {
          sig = key;
          host.hidden = false;
          host.dataset.xxSubpage = 'orders';
          host.replaceChildren();
          host.style.setProperty('--xx-sub-h', '48px');
          const inside = add(host, 'body');
          const b = add(inside, 'bar'), g = add(b, 'group');
          renderOrderTabs(g, zh);
        }
        return { i, variant: S.types.orders[i], missing: false, host };
      }

      if (k === 'myTrades') {
        const personalWallet = applied?.kind === 'personal' ? (applied.wallet || '') : '';
        if (!personalWallet) {
          clearHost(true);
          return { i: 0, variant: null, missing: false, host };
        }
        const key = 'myTrades|' + zh + '|' + personalWallet;
        if (key !== sig) {
          sig = key;
          host.hidden = false;
          host.dataset.xxSubpage = 'myTrades';
          host.replaceChildren();
          host.style.setProperty('--xx-sub-h', '36px');
          const inside = add(host, 'body');
          const b = add(inside, 'bar');
          add(b, 'metric', 'span', tr('Filtered to my wallet: ', '✓ 已按我的钱包筛选：') + shortAddr(personalWallet));
          const clearBtn = add(b, 'action', 'button', tr('Show all trades', '清除筛选 · 查看全部'));
          clearBtn.type = 'button';
          clearBtn.addEventListener('click', e => { if (e.isTrusted) actions.clearPersonal?.(); });
        }
        return { i: 0, variant: null, missing: false, host };
      }

      if (k === 'holders') {
        const pills = findQuickTagPills(pane);
        const insiderNative = hasInsiderPill(pills);
        const insiderApplied = applied?.kind === 'insider';
        if (pills.length > 0 && insiderNative) {
          clearHost(false);
          return { i: 0, variant: S.types.holders[0], missing: false, host };
        }
        const key = 'holders-helper|' + zh + '|' + insiderApplied;
        if (key !== sig) {
          sig = key;
          host.hidden = false;
          host.dataset.xxSubpage = 'holders';
          host.replaceChildren();
          host.style.setProperty('--xx-sub-h', '38px');
          const inside = add(host, 'body');
          const b = add(inside, 'bar');
          const insiderBtn = add(b, insiderApplied ? 'current' : 'item', 'button', tr('Insider filter', '老鼠仓筛选'));
          insiderBtn.type = 'button';
          insiderBtn.addEventListener('click', e => { if (e.isTrusted) actions.openInsider?.(); });
        }
        return { i: 0, variant: S.types.holders[0], missing: false, host };
      }

      clearHost(true);
      return { i: 0, variant: null, missing: false, host };
    }

    return {
      render,
      selectInsider() { sig = ''; },
      leave() { sig = ''; },
      stop() {
        document.removeEventListener?.('xxyy:tap-enabled', onTapEnabled);
        clearHost(true);
        host.remove();
      }
    };
  };
})();
