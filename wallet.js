/* One published XXYY card layout for real GMGN rows and Better GMGN native-feed
   slots. Presentation is a sibling, never a child of either plugin's React tree. */
(() => {
  const native = ':is(a[data-sentry-component="TrackerListItem"], a:has([data-testid="follow-tracking-row-maker"]))', feed = '[data-gdh-native-feed-key] > .gdh-fomofeed:not(.is-table)';
  const tid = k => '[data-testid="follow-tracking-row-' + k + '"]', txt = n => (n?.textContent || '').trim();
  const fmt = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const cards = new WeakMap(), frames = new WeakMap();
  const set = (n, k, v) => { if (n.getAttribute(k) !== v) n.setAttribute(k, v); };
  function date(ts) { if (!/^\d{10}(?:\d{3})?$/.test(ts || '')) return ''; return fmt.format(Number(ts) * (ts.length === 10 ? 1000 : 1)); }
  function setText(n, s) { if (n.textContent !== s) n.textContent = s; }
  function icon(canvas, img, fallback) {
    const src = img?.complete && img.naturalWidth ? img.currentSrc : '';
    if (frames.get(canvas) !== src) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 32, 32);
      if (src) try { ctx.drawImage(img, 0, 0, 32, 32); } catch {}
      frames.set(canvas, src);
    }
    const next = canvas.nextElementSibling;
    setText(next, src ? '' : Array.from(fallback || '·')[0]);
    canvas.hidden = !src;
  }
  function findQuickBuy(src) {
    return src.querySelector('[data-testid*="buy" i], button.gdh-fomofeed__buy, button.gdh-quick-buy')
      || [...src.querySelectorAll('button')].find(b =>
        !b.closest('[data-testid="follow-tracking-row-maker"]')
        && !b.classList.contains('gdh-star-button')
        && (b.querySelector('svg') || /buy|买|⚡/i.test(b.textContent || b.title || ''))
      ) || null;
  }

  const template = document.createElement('template');
  template.innerHTML = `
    <div class="monitor-item">
      <div class="time"><time></time><span class="ago"></span></div>
      <div class="wallet-pnl-wrap"><span class="wallet-avatar"><canvas width="32" height="32"></canvas><i></i></span><button type="button" class="btn-text btn-wallet">[ <b></b> ]</button><span class="star"></span><span class="origin"></span><span class="pnl"></span></div>
      <dl class="row"><dt><i class="dot"></i><span class="status-text"></span></dt><dd><em class="amount"></em><button type="button" class="btn-token"><span class="pic"><canvas width="32" height="32"></canvas><i></i></span><em></em></button></dd></dl>
      <div class="flex-wrap"><dl><dt class="cap-label"></dt><dd class="cap"></dd></dl><span class="relation"></span></div>
    </div>
    <div class="xxw-actions"><button type="button" class="xxw-buy" hidden>⚡</button><button type="button" class="xxw-details" aria-expanded="false">···</button></div>`;

  function closeDetail(slot, v) {
    slot.removeAttribute('data-xxw-open');
    set(v.querySelector('.xxw-details'), 'aria-expanded', 'false');
  }

  function mount(slot, src) {
    const v = document.createElement('div');
    v.setAttribute('data-xxw-view', '');
    v.append(template.content.cloneNode(true));
    slot.append(v);
    const refs = {};
    for (const sel of ['time', '.ago', '.btn-wallet b', '.origin', '.star', '.pnl', '.status-text', '.amount', '.btn-token em', '.cap-label', '.cap', '.relation', '.wallet-avatar canvas', '.pic canvas', '.xxw-details', '.xxw-buy'])
      refs[sel] = v.querySelector(sel);

    const b = refs['.xxw-details'];
    b.addEventListener('click', e => {
      e.stopPropagation();
      e.preventDefault();
      const was = slot.hasAttribute('data-xxw-open');
      if (was) closeDetail(slot, v);
      else { slot.setAttribute('data-xxw-open', ''); set(b, 'aria-expanded', 'true'); }
    });
    v.addEventListener('keydown', e => { if (e.key === 'Escape') { closeDetail(slot, v); b.focus(); } });

    const who = v.querySelector('.btn-wallet');
    who.addEventListener('click', e => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      const a = src.querySelector('[data-testid="follow-tracking-row-maker"] a[href*="/address/"], [data-testid="follow-tracking-row-maker"] a[href*="/wallet/"]');
      if (a && new URL(a.href, location.href).origin === location.origin) { a.click(); return; }
      if (src.matches('.gdh-fomofeed')) src.querySelector('.gdh-fomofeed__name')?.click();
    });

    const tok = v.querySelector('.btn-token');
    tok.addEventListener('click', e => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      const a = src.querySelector('a[href*="/token/"]') || (src.matches('a[href*="/token/"]') ? src : null);
      if (a && new URL(a.href, location.href).origin === location.origin) { a.click(); return; }
      src.querySelector('.gdh-fomofeed__sym')?.click();
    });

    const buyBtn = refs['.xxw-buy'];
    buyBtn.addEventListener('click', e => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      findQuickBuy(src)?.click();
    });

    const s = { v, refs, src, key: '' };
    cards.set(slot, s);
    return s;
  }

  function reset(slot) {
    slot.querySelector(':scope > [data-xxw-view]')?.remove();
    for (const n of slot.querySelectorAll('[data-xxw-source]')) n.removeAttribute('data-xxw-source');
    slot.removeAttribute('data-xxw-slot');
    slot.removeAttribute('data-xxw-open');
    cards.delete(slot);
  }

  function fill(slot, src, isFeed, zh) {
    // Batch all DOM reads before attribute/text/style writes.
    let state = cards.get(slot);
    if (!state || state.src !== src || !state.v.isConnected) { reset(slot); state = mount(slot, src); }
    const { v, refs: r } = state, key = slot.dataset.recyclerKey + '|' + (isFeed ? src.dataset.gdhFomoKey : src.dataset.gdhTrackTx || src.getAttribute('href'));
    const keyChanged = state.key !== key;

    const maker = isFeed ? src.querySelector('.gdh-fomofeed__name') : src.querySelector(tid('maker'));
    const addrLink = maker?.querySelector('a[href*="/address/"], a[href*="/wallet/"]')
      || (maker?.matches?.('a[href*="/address/"], a[href*="/wallet/"]') ? maker : null);
    const addrHref = addrLink?.getAttribute('href') || '';
    const fullMark = globalThis.xxWalletRemarks?.get(addrHref) || '';
    const name = isFeed ? txt(maker) : (fullMark || txt(addrLink) || src.dataset.gdhTrackNick || txt(maker));
    const symBox = src.querySelector(tid('symbol')), symbol = isFeed ? txt(src.querySelector('.gdh-fomofeed__sym')) : txt(symBox?.querySelector(':scope > span.whitespace-nowrap')) || src.dataset.gdhTrackSymbol || '';
    const dir = isFeed ? (src.classList.contains('is-buy') ? 'buy' : src.classList.contains('is-sell') ? 'sell' : '') : src.dataset.xxyyDirection || '';
    const action = txt(src.querySelector(isFeed ? '.gdh-fomofeed__tag' : tid('side')));
    const tradeside = /^(建仓|加仓)$/.test(action) ? '买入 (' + action + ')' : /^(清仓|减仓)$/.test(action) ? '卖出 (' + action + ')' : action;
    const a = src.querySelector(tid('amount'));
    let amount = isFeed ? txt(src.querySelector('.gdh-fomofeed__usd')) : txt(a);
    const u = a?.querySelector('[data-sentry-component]')?.dataset.sentryComponent, unit = ({ IconBnbBall: 'BNB', IconSolBall: 'SOL', IconEthBall: 'ETH' })[u];
    if (unit && amount && !/[a-z]{2,}|\$/i.test(amount)) amount += ' ' + unit;
    const time = isFeed ? src.querySelector('.gdh-fomofeed__time') : src.querySelector(':scope > div:has(' + tid('maker') + ') > :last-child');
    const timeText = txt(time);
    const rel = /^(?:\d+[smhdw]|\d+\s*(?:秒|分|小时|天|分钟)(?:前)?|刚刚|now)(?:\s*(?:前|ago))?$/i.test(timeText) ? timeText : '';
    const m = isFeed ? src.querySelector('.gdh-fomofeed__mc') : src.querySelector(':scope > div:has(' + tid('symbol') + ') > :last-child');
    const cap = txt(m).match(/(?:\bMC|市值|Market cap)\s*[:：]?\s*([\$¥€]?[\d.,]+\s*[KMBT万亿]?)/i)?.[1] || '—';
    const role = txt(src.querySelector('.gdh-token-relation')), origin = isFeed ? txt(src.querySelector('.gdh-fomofeed__src')) : '';
    const favorite = src.querySelector('.gdh-star-button.is-starred'), perf = txt(src.querySelector(tid('pnl'))), rank = txt(src.querySelector('.gdh-fomofeed__rank'));
    const nativeBuy = findQuickBuy(src);
    const avImg = isFeed ? src.querySelector('.gdh-fomofeed__av img') : maker?.querySelector('img');
    const tokImg = isFeed ? src.querySelector('img.gdh-fomofeed__logo,.gdh-fomofeed__logo img') : symBox?.querySelector('img');

    const who = v.querySelector('.btn-wallet');
    const nextDisabled = !(isFeed || addrLink);
    const nextStarColor = favorite?.style.color || '';

    if (keyChanged) { closeDetail(slot, v); state.key = key; }
    set(slot, 'data-xxw-slot', isFeed ? 'feed' : 'native');
    set(src, 'data-xxw-source', '');
    if (who.disabled !== nextDisabled) who.disabled = nextDisabled;
    if (r['.star'].style.color !== nextStarColor) r['.star'].style.color = nextStarColor;

    const fields = {
      '.star': favorite ? '★' : '',
      '.pnl': /^[+−-]?[\d.,]+%$/.test(perf) ? perf : '',
      'time': date(isFeed ? src.dataset.gdhStrategyTs : src.dataset.gdhTrackTs),
      '.ago': rel || (!isFeed && timeText.length < 12 ? timeText : ''),
      '.btn-wallet b': name || '—',
      '.origin': [origin, rank].filter(Boolean).join(' · '),
      '.status-text': tradeside || '—',
      '.amount': amount || '—',
      '.btn-token em': symbol || '—',
      '.cap-label': zh ? '市值:' : 'MC:',
      '.cap': cap,
      '.relation': role
    };
    for (const [i, s] of Object.entries(fields)) setText(r[i], s);

    const hideBuy = !nativeBuy;
    if (r['.xxw-buy'].hidden !== hideBuy) r['.xxw-buy'].hidden = hideBuy;
    const buyTitle = zh ? '快捷买入' : 'Quick buy';
    if (r['.xxw-buy'].title !== buyTitle) r['.xxw-buy'].title = buyTitle;
    set(r['.xxw-buy'], 'aria-label', buyTitle);

    set(v, 'data-side', dir);
    setText(r['.xxw-details'], zh ? '原卡' : 'Raw');
    set(r['.xxw-details'], 'aria-label', zh ? '切换原卡详情' : 'Toggle original card');
    set(r['.xxw-details'], 'title', zh ? '点击切换原卡详情与操作' : 'Toggle original card & actions');
    set(r['.btn-wallet b'], 'title', name);
    icon(r['.wallet-avatar canvas'], avImg, name);
    icon(r['.pic canvas'], tokImg, symbol);
  }

  function header(p, on, zh) {
    const h = p.querySelector('[data-sentry-component="FloatWindowHeader"] > :first-child');
    if (!h) return;
    const compactOn = document.documentElement.dataset.xxyyWalletCompact === 'on';
    let b = h.querySelector(':scope > [data-xxw-tools]');
    if (!on) {
      b?.remove();
      p.removeAttribute('data-xxw-panel');
      p.removeAttribute('data-xxw-tools-open');
      return;
    }
    set(p, 'data-xxw-panel', zh ? '钱包监控' : 'Wallet monitor');
    if (!compactOn) {
      b?.remove();
      p.removeAttribute('data-xxw-tools-open');
      return;
    }
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.textContent = '···';
      b.setAttribute('data-xxw-tools', '');
      b.addEventListener('click', e => {
        e.stopPropagation();
        const open = p.toggleAttribute('data-xxw-tools-open');
        set(b, 'aria-expanded', String(open));
      });
      h.insertBefore(b, h.lastElementChild);
    }
    set(b, 'aria-expanded', String(p.hasAttribute('data-xxw-tools-open')));
    set(b, 'aria-label', zh ? '展开原生标签与筛选栏' : 'Expand native tabs & filter toolbar');
    set(b, 'title', b.getAttribute('aria-label'));
  }

  globalThis.xxWalletPaint = (p, on) => {
    if (on && document.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true') on = false;
    if (!on) {
      for (const s of p.querySelectorAll('[data-xxw-slot]')) reset(s);
      for (const port of p.querySelectorAll('[data-xxw-port]')) {
        port.removeAttribute('data-xxw-port');
        port.style.removeProperty('--xxw-zoom');
        port.style.removeProperty('--xxw-inv-zoom');
      }
      header(p, false, false);
      return;
    }
    // Batch DOM reads across all ports before writing.
    const zh = /[\u3400-\u9fff]/.test(p.querySelector('.pi-tabs-tab-btn')?.textContent || '');
    const portsPlan = [];
    let has = false;
    for (const port of p.querySelectorAll('[data-sentry-component="TrackingBody"] .g-table-recycler-scroll, .g-table-recycler-scroll:has([data-testid="follow-tracking-row-maker"])')) {
      const slots = [...port.querySelectorAll(':scope > div > [data-recycler-key]')];
      let slotH = 64.5;
      let portHasSlots = false;
      const slotPlan = [];
      for (const slot of slots) {
        const a = slot.querySelector(':scope > ' + native), f = slot.querySelector(':scope > ' + feed);
        const h = parseFloat(slot.style.height);
        const good = Number.isFinite(h) && h >= 52 && h <= 90 && ((a && !a.querySelector('table')) || (f && !f.querySelector('.gdh-fomofeed__thesis') && f.matches('.is-buy,.is-sell')));
        if (good) {
          slotH = h;
          portHasSlots = true;
          has = true;
          slotPlan.push({ slot, good: true, src: a || f, isFeed: !a });
        } else {
          slotPlan.push({ slot, good: false, shouldReset: cards.has(slot) });
        }
      }
      portsPlan.push({
        port,
        slotPlan,
        portHasSlots,
        slotH,
        hasPortAttr: port.hasAttribute('data-xxw-port'),
        curZoom: port.style.getPropertyValue('--xxw-zoom'),
        curInvZoom: port.style.getPropertyValue('--xxw-inv-zoom')
      });
    }
    for (const plan of portsPlan) {
      for (const item of plan.slotPlan) {
        if (item.good) fill(item.slot, item.src, item.isFeed, zh);
        else if (item.shouldReset) reset(item.slot);
      }
      if (plan.portHasSlots) {
        if (!plan.hasPortAttr) set(plan.port, 'data-xxw-port', '');
        const zoom = String(102 / plan.slotH);
        const invZoom = String(plan.slotH / 102);
        if (plan.curZoom !== zoom) plan.port.style.setProperty('--xxw-zoom', zoom);
        if (plan.curInvZoom !== invZoom) plan.port.style.setProperty('--xxw-inv-zoom', invZoom);
      } else {
        if (plan.hasPortAttr) plan.port.removeAttribute('data-xxw-port');
        if (plan.curZoom) plan.port.style.removeProperty('--xxw-zoom');
        if (plan.curInvZoom) plan.port.style.removeProperty('--xxw-inv-zoom');
      }
    }
    header(p, has, zh);
  };

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('xxyy:remarks-updated', () => {
      if (document.documentElement?.getAttribute?.('data-xxyy-tap-disabled') === 'true') return;
      const walletOn = document.documentElement?.dataset?.xxyyWallet === 'xxyy';
      for (const p of document.querySelectorAll('[data-sentry-component="WalletTrack"], [data-xxw-track-root]')) {
        if (walletOn || p.hasAttribute('data-xxw-track-root') || p.querySelector('[data-xxw-port], [data-xxw-slot]')) {
          globalThis.xxWalletPaint?.(p, true);
        }
      }
    });
  }
})();
