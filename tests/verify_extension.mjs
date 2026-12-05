import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
const readText = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

function check(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, ok: false, error: err?.stack || String(err) });
    console.error(`FAIL: ${name}\n`, err);
  }
}

async function checkAsync(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS: ${name}`);
  } catch (err) {
    results.push({ name, ok: false, error: err?.stack || String(err) });
    console.error(`FAIL: ${name}\n`, err);
  }
}

// 0. Syntax check across all 28 JS files
check('node --check passes on all 28 JS files', () => {
  const jsFiles = [
    'prefs.js', 'debot-prefs.js', 'basedbot-prefs.js', 'ave-prefs.js',
    'contract.js', 'subview-contract.js',
    'subviews.js', 'monitor-list.js', 'dashboard.js', 'wallet.js',
    'sidebar.js', 'gmgn-tap.js', 'ui.js', 'labels.js', 'chart.js',
    'debot.js', 'debot-sidebar.js', 'debot-chart.js', 'debot-tap.js',
    'basedbot.js', 'basedbot-sidebar.js', 'basedbot-chart.js', 'basedbot-tap.js',
    'ave.js', 'ave-sidebar.js', 'ave-chart.js', 'ave-tap.js',
    'popup.js'
  ];
  for (const rel of jsFiles) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `Missing JS file: ${rel}`);
    execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' });
  }
});

// 1. Manifest v1.4.2, strict 4-site content_scripts separation & referenced file completeness
check('manifest.json v1.4.2, strict 4-site domain isolation, storage-only permissions, and all referenced files exist', () => {
  const raw = fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8');
  const m = JSON.parse(raw);
  assert.equal(m.version, '1.4.2');
  assert.ok(String(m.action?.default_title || '').includes('1.4.2'), 'default_title should include 1.4.2');
  assert.ok(m.action?.default_popup);
  assert.deepEqual(m.permissions, ['storage'], 'permissions must strictly be ["storage"]');
  assert.equal(m.host_permissions, undefined, 'manifest must not declare host_permissions');

  const csList = m.content_scripts || [];
  assert.equal(csList.length, 16, `Expected 16 content_scripts entries, got ${csList.length}`);
  const gmgnEntries = [];
  const debotEntries = [];
  const basedbotEntries = [];
  const aveEntries = [];
  for (const cs of csList) {
    const matches = cs.matches || [];
    const hasGmgn = matches.some(p => p.includes('gmgn.ai'));
    const hasDebot = matches.some(p => p.includes('debot.ai'));
    const hasBasedbot = matches.some(p => p.includes('basedbot.app'));
    const hasAve = matches.some(p => p.includes('ave.ai'));
    const domainCount = [hasGmgn, hasDebot, hasBasedbot, hasAve].filter(Boolean).length;
    assert.equal(domainCount, 1, `content_scripts entry must match exactly one supported domain: ${JSON.stringify(matches)}`);
    if (hasGmgn) {
      assert.deepEqual(matches, ['https://gmgn.ai/*']);
      gmgnEntries.push(cs);
    } else if (hasDebot) {
      assert.deepEqual(matches, ['https://debot.ai/*', 'https://*.debot.ai/*']);
      debotEntries.push(cs);
    } else if (hasBasedbot) {
      assert.deepEqual(matches, ['https://basedbot.app/*', 'https://*.basedbot.app/*']);
      basedbotEntries.push(cs);
    } else {
      assert.deepEqual(matches, ['https://ave.ai/*', 'https://*.ave.ai/*']);
      aveEntries.push(cs);
    }
  }
  assert.equal(gmgnEntries.length, 4, 'Expected 4 gmgn.ai content_scripts entries');
  assert.equal(debotEntries.length, 4, 'Expected 4 debot.ai content_scripts entries');
  assert.equal(basedbotEntries.length, 4, 'Expected 4 basedbot.app content_scripts entries');
  assert.equal(aveEntries.length, 4, 'Expected 4 ave.ai content_scripts entries');

  const tapEntry = gmgnEntries.find(e => e.world === 'MAIN' && e.run_at === 'document_start');
  assert.ok(tapEntry, 'Expected gmgn-tap.js MAIN/document_start entry');
  assert.equal(tapEntry.all_frames, true, 'gmgn-tap.js entry must have all_frames: true');
  assert.deepEqual(tapEntry.js, ['gmgn-tap.js'], 'gmgn-tap.js entry js must strictly be ["gmgn-tap.js"]');
  assert.deepEqual(tapEntry.matches, ['https://gmgn.ai/*']);

  assert.ok(gmgnEntries.some(e => e.run_at === 'document_start' && (e.css || []).includes('sidebar.css')));
  assert.ok(gmgnEntries.some(e => e.run_at === 'document_end' && (e.js || []).includes('prefs.js') && (e.js || []).includes('sidebar.js') && (e.js || []).includes('ui.js')));
  assert.ok(gmgnEntries.some(e => e.world === 'MAIN' && e.run_at === 'document_idle' && (e.js || []).includes('chart.js')));
  for (const e of gmgnEntries) {
    if (e !== tapEntry) {
      assert.equal(e.all_frames, false, `Non-tap gmgn.ai entry must keep all_frames: false: ${JSON.stringify(e)}`);
    }
    for (const f of [...(e.css || []), ...(e.js || [])]) {
      assert.equal(/^(debot|basedbot|ave)/.test(f), false, `gmgn.ai entry must not load other-site file: ${f}`);
    }
  }

  const dbTapEntry = debotEntries.find(e => e.world === 'MAIN' && e.run_at === 'document_start');
  assert.ok(dbTapEntry && dbTapEntry.all_frames === true, 'debot-tap.js must be MAIN/document_start with all_frames: true');
  assert.deepEqual(dbTapEntry.js, ['debot-tap.js']);
  assert.ok(debotEntries.some(e => e.run_at === 'document_start' && e.all_frames === false && (e.css || []).includes('font-faces.css') && (e.css || []).includes('debot.css') && (e.css || []).includes('debot-sidebar.css')));
  assert.ok(debotEntries.some(e => e.run_at === 'document_end' && e.all_frames === false && (e.js || []).includes('debot-prefs.js') && (e.js || []).includes('debot-sidebar.js') && (e.js || []).includes('debot.js')));
  assert.ok(debotEntries.some(e => e.world === 'MAIN' && e.run_at === 'document_idle' && (e.js || []).includes('debot-chart.js')));
  for (const e of debotEntries) {
    if (e !== dbTapEntry) assert.equal(e.all_frames, false, `Non-tap debot.ai entry must keep all_frames: false: ${JSON.stringify(e)}`);
    for (const f of [...(e.css || []), ...(e.js || [])]) {
      assert.ok(['font-faces.css', 'debot.css', 'debot-sidebar.css', 'debot-tap.js', 'debot-prefs.js', 'debot-sidebar.js', 'debot.js', 'debot-chart.js'].includes(f), `debot.ai entry must not load non-DeBot file: ${f}`);
    }
  }

  const bbTapEntry = basedbotEntries.find(e => e.world === 'MAIN' && e.run_at === 'document_start');
  assert.ok(bbTapEntry && bbTapEntry.all_frames === true, 'basedbot-tap.js must be MAIN/document_start with all_frames: true');
  assert.deepEqual(bbTapEntry.js, ['basedbot-tap.js']);
  assert.ok(basedbotEntries.some(e => e.run_at === 'document_start' && e.all_frames === false && (e.css || []).includes('font-faces.css') && (e.css || []).includes('basedbot.css') && (e.css || []).includes('basedbot-sidebar.css')));
  assert.ok(basedbotEntries.some(e => e.run_at === 'document_end' && e.all_frames === false && (e.js || []).includes('basedbot-prefs.js') && (e.js || []).includes('basedbot-sidebar.js') && (e.js || []).includes('basedbot.js')));
  assert.ok(basedbotEntries.some(e => e.world === 'MAIN' && e.run_at === 'document_idle' && e.all_frames === false && (e.js || []).includes('basedbot-chart.js')));
  for (const e of basedbotEntries) {
    if (e !== bbTapEntry) assert.equal(e.all_frames, false, `Non-tap basedbot.app entry must keep all_frames: false: ${JSON.stringify(e)}`);
    for (const f of [...(e.css || []), ...(e.js || [])]) {
      assert.ok(['font-faces.css', 'basedbot.css', 'basedbot-sidebar.css', 'basedbot-tap.js', 'basedbot-prefs.js', 'basedbot-sidebar.js', 'basedbot.js', 'basedbot-chart.js'].includes(f), `basedbot.app entry must not load non-BasedBot file: ${f}`);
    }
  }

  const avTapEntry = aveEntries.find(e => e.world === 'MAIN' && e.run_at === 'document_start');
  assert.ok(avTapEntry && avTapEntry.all_frames === true, 'ave-tap.js must be MAIN/document_start with all_frames: true');
  assert.deepEqual(avTapEntry.js, ['ave-tap.js']);
  assert.ok(aveEntries.some(e => e.run_at === 'document_start' && e.all_frames === false && (e.css || []).includes('font-faces.css') && (e.css || []).includes('ave.css') && (e.css || []).includes('ave-sidebar.css')));
  assert.ok(aveEntries.some(e => e.run_at === 'document_end' && e.all_frames === false && (e.js || []).includes('ave-prefs.js') && (e.js || []).includes('ave-sidebar.js') && (e.js || []).includes('ave.js')));
  assert.ok(aveEntries.some(e => e.world === 'MAIN' && e.run_at === 'document_idle' && e.all_frames === false && (e.js || []).includes('ave-chart.js')));
  for (const e of aveEntries) {
    if (e !== avTapEntry) assert.equal(e.all_frames, false, `Non-tap ave.ai entry must keep all_frames: false: ${JSON.stringify(e)}`);
    for (const f of [...(e.css || []), ...(e.js || [])]) {
      assert.ok(['font-faces.css', 'ave.css', 'ave-sidebar.css', 'ave-tap.js', 'ave-prefs.js', 'ave-sidebar.js', 'ave.js', 'ave-chart.js'].includes(f), `ave.ai entry must not load non-Ave file: ${f}`);
    }
  }

  const popupHtml = fs.readFileSync(path.join(ROOT, m.action.default_popup), 'utf8');
  const idxPrefs = popupHtml.indexOf('prefs.js');
  const idxDebotPrefs = popupHtml.indexOf('debot-prefs.js');
  const idxBasedbotPrefs = popupHtml.indexOf('basedbot-prefs.js');
  const idxAvePrefs = popupHtml.indexOf('ave-prefs.js');
  const idxPopupJs = popupHtml.indexOf('popup.js');
  assert.ok(
    idxPrefs >= 0 && idxDebotPrefs > idxPrefs && idxBasedbotPrefs > idxDebotPrefs && idxAvePrefs > idxBasedbotPrefs && idxPopupJs > idxAvePrefs,
    'popup.html must load prefs.js, debot-prefs.js, basedbot-prefs.js, ave-prefs.js, then popup.js'
  );

  const refs = new Set([
    m.action.default_popup,
    'popup.css',
    'popup.js',
    'prefs.js',
    'debot-prefs.js',
    'basedbot-prefs.js',
    'ave-prefs.js',
    ...Object.values(m.icons || {}),
    ...Object.values(m.action.default_icon || {})
  ]);
  for (const cs of csList) {
    for (const f of cs.css || []) refs.add(f);
    for (const f of cs.js || []) refs.add(f);
  }
  for (const rel of refs) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `Missing file: ${rel}`);
    assert.ok(fs.statSync(full).size > 0, `Empty file: ${rel}`);
  }
});

// 2. Balanced braces & comments across all CSS files, zero html.dark[ gates, and Liquid Glass backdrop-filter
check('All CSS files have balanced { } braces, closed comments, zero html.dark[ gates, and Liquid Glass rules', () => {
  const cssFiles = fs.readdirSync(ROOT).filter(f => f.endsWith('.css'));
  for (const required of ['sidebar.css', 'debot.css', 'debot-sidebar.css', 'basedbot.css', 'basedbot-sidebar.css', 'ave.css', 'ave-sidebar.css', 'popup.css']) {
    assert.ok(cssFiles.includes(required), `Missing required CSS file: ${required}`);
  }
  for (const file of cssFiles) {
    const css = readText(file);
    assert.equal(css.includes('html.dark['), false, `${file}: still contains html.dark[ selector`);
    let depth = 0;
    let inComment = false;
    let quote = '';
    for (let i = 0; i < css.length; i++) {
      const c = css[i], n = css[i + 1];
      if (inComment) {
        if (c === '*' && n === '/') { inComment = false; i++; }
        continue;
      }
      if (quote) {
        if (c === '\\') { i++; continue; }
        if (c === quote) quote = '';
        continue;
      }
      if (c === '/' && n === '*') { inComment = true; i++; continue; }
      if (c === '"' || c === "'") { quote = c; continue; }
      if (c === '{') depth++;
      else if (c === '}') {
        depth--;
        assert.ok(depth >= 0, `${file}: negative brace depth at index ${i}`);
      }
    }
    assert.equal(inComment, false, `${file}: unclosed comment`);
    assert.equal(quote, '', `${file}: unclosed string`);
    assert.equal(depth, 0, `${file}: unbalanced braces (depth=${depth})`);
  }
  for (const glassCss of ['sidebar.css', 'debot.css', 'debot-sidebar.css', 'basedbot.css', 'basedbot-sidebar.css', 'ave.css', 'ave-sidebar.css', 'popup.css']) {
    const src = fs.readFileSync(path.join(ROOT, glassCss), 'utf8');
    assert.ok(/backdrop-filter\s*:\s*blur\(/i.test(src), `${glassCss} must contain Liquid Glass backdrop-filter`);
  }

  const uiSrc = fs.readFileSync(path.join(ROOT, 'ui.js'), 'utf8');
  assert.ok(uiSrc.includes("'1.4.2'"), 'ui.js fallback version should be 1.4.2');
  assert.ok(/backdrop-filter\s*:\s*blur\(/i.test(uiSrc), 'ui.js should contain Liquid Glass backdrop-filter');
});

// 3. prefs.js v3 state machine, defaults ('trending', 'recent', 'twitter'), and non-destructive migrations
await checkAsync('prefs.js v3 auto-lang, mode, part, opt, reset, and non-destructive legacy migration', async () => {
  function runPrefs(langHeader, initialStore = {}) {
    const store = structuredClone(initialStore);
    const listeners = [];
    const ctx = {
      navigator: { language: langHeader },
      chrome: {
        storage: {
          local: {
            async get(keys) {
              const out = {};
              for (const k of keys) if (k in store) out[k] = structuredClone(store[k]);
              return out;
            },
            async set(obj) {
              const ch = {};
              for (const [k, v] of Object.entries(obj)) {
                ch[k] = { oldValue: store[k], newValue: structuredClone(v) };
                store[k] = structuredClone(v);
              }
              for (const l of listeners) l(ch, 'local');
            }
          },
          onChanged: {
            addListener: fn => listeners.push(fn),
            removeListener: fn => {
              const i = listeners.indexOf(fn);
              if (i >= 0) listeners.splice(i, 1);
            }
          }
        }
      },
      globalThis: null
    };
    ctx.globalThis = ctx;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    return { prefs: ctx.xxPrefs, store };
  }

  const zhEnv = runPrefs('zh-CN');
  let snapshot;
  await zhEnv.prefs.watch((mode, lang, parts, opts) => {
    snapshot = { mode, lang, parts, opts };
  });
  assert.equal(snapshot.lang, 'zh');
  assert.equal(snapshot.mode, 'xxyy');
  assert.deepEqual(Object.keys(snapshot.parts), ['surface', 'chart', 'dashboard', 'wallet', 'sidebar']);
  assert.equal(snapshot.opts.walletCompact, false);
  assert.equal(snapshot.opts.chartMarks, true);

  await zhEnv.prefs.mode('gmgn');
  assert.equal(snapshot.mode, 'gmgn');
  assert.equal(snapshot.parts.surface, 'gmgn');

  await zhEnv.prefs.mode('xxyy');
  await zhEnv.prefs.part('sidebar', 'gmgn');
  assert.equal(snapshot.mode, 'mixed');
  assert.equal(snapshot.parts.sidebar, 'gmgn');
  assert.equal(snapshot.parts.chart, 'xxyy');

  await zhEnv.prefs.opt('chartDensity', false);
  assert.equal(snapshot.opts.chartDensity, false);
  assert.equal(snapshot.opts.forceDark, false);
  await zhEnv.prefs.opt('forceDark', true);
  assert.equal(snapshot.opts.forceDark, true);

  assert.equal(snapshot.opts.sidebarCols.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot.opts.sidebarCols[0].tabs)), ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent']);

  await zhEnv.prefs.addCol();
  assert.equal(snapshot.opts.sidebarCols.length, 2);
  assert.equal(snapshot.opts.sidebarCols[1].active, 'twitter');
  assert.equal(snapshot.opts.sidebarCols[1].cfg, false, 'v1.2.0 uniform addCol keeps cfg: false');
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot.opts.sidebarCols[1].tabs)), ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent']);
  assert.equal(snapshot.opts.sidebarCols[1].width, snapshot.opts.sidebarCols[0].width);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot.opts.sidebarCols[1].trFilter)), { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' });
  assert.equal(zhEnv.store.sidebarColsVer, 3);

  await zhEnv.prefs.addCol('trending');
  await zhEnv.prefs.addCol('fav');
  assert.equal(snapshot.opts.sidebarCols.length, 3, 'Max 3 columns enforced');

  // Width clamping [200, 620] & multi-select trFilter persistence + legacy migration
  const customCols = JSON.parse(JSON.stringify(snapshot.opts.sidebarCols));
  customCols[0].width = 417;
  customCols[0].trFilter = { sides: ['buy', 'transfer_in'], amtOn: true, minAmt: '1.25' };
  customCols[1].tabs = ['twitter', 'track'];
  customCols[1].cfg = false;
  customCols[1].width = 120; // clamp -> 200
  customCols[1].trFilter = { side: 'bogus', minAmt: '-3' }; // sanitize -> all 4 sides / amtOn:false / ''
  customCols[2].width = 999; // clamp -> 620
  customCols[2].trFilter = { side: 'sell', minAmt: '0.5' }; // legacy -> sides:['sell'], amtOn:true
  await zhEnv.prefs.setCols(customCols);
  assert.equal(snapshot.opts.sidebarCols[0].width, 417);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot.opts.sidebarCols[0].trFilter)), { sides: ['buy', 'transfer_in'], amtOn: true, minAmt: '1.25' });
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot.opts.sidebarCols[1].tabs)), ['twitter', 'track']);
  assert.equal(snapshot.opts.sidebarCols[1].cfg, false);
  assert.equal(snapshot.opts.sidebarCols[1].width, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot.opts.sidebarCols[1].trFilter)), { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' });
  assert.equal(snapshot.opts.sidebarCols[2].width, 620);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot.opts.sidebarCols[2].trFilter)), { sides: ['sell'], amtOn: true, minAmt: '0.5' });
  assert.equal(zhEnv.store.sidebarColsVer, 3);

  // Verify persisted exact width & trFilter reload cleanly across fresh watch()
  const reloadedEnv = runPrefs('zh-CN', zhEnv.store);
  let reloadedSnap;
  await reloadedEnv.prefs.watch((m, l, p, opts) => { reloadedSnap = opts; });
  assert.equal(reloadedSnap.sidebarCols[0].width, 417);
  assert.deepEqual(JSON.parse(JSON.stringify(reloadedSnap.sidebarCols[0].trFilter)), { sides: ['buy', 'transfer_in'], amtOn: true, minAmt: '1.25' });

  await zhEnv.prefs.opt('sidebarCollapsed', true);
  assert.equal(snapshot.opts.sidebarCollapsed, true);
  assert.equal(snapshot.opts.sidebarCols.every(c => c.collapsed), true);

  await zhEnv.prefs.reset();
  assert.equal(snapshot.mode, 'xxyy');
  assert.equal(snapshot.parts.sidebar, 'xxyy');
  assert.equal(snapshot.opts.chartDensity, true);
  assert.equal(snapshot.opts.walletCompact, false);
  assert.equal(snapshot.opts.forceDark, false);
  assert.equal(snapshot.opts.sidebarCols.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot.opts.sidebarCols[0].tabs)), ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent']);
  assert.equal(zhEnv.store.sidebarColsVer, 3);

  const enEnv = runPrefs('en-US');
  let enSnap;
  await enEnv.prefs.watch((m, l) => { enSnap = { m, l }; });
  assert.equal(enSnap.l, 'en');

  // Legacy v1 upgrade: ['monitor', 'track', 'fav'] -> adds twitter/trending/recent, sets sidebarColsVer: 3, preserves custom col
  const legacyV1Env = runPrefs('zh-CN', {
    sidebarCols: [
      { id: 'c1', tabs: ['monitor', 'track', 'fav'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false },
      { id: 'c2', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 328, xSub: 'mine', cfg: false }
    ]
  });
  let v1Snap;
  let v1Calls = 0;
  await legacyV1Env.prefs.watch((m, l, p, opts) => { v1Calls++; v1Snap = opts; });
  assert.equal(v1Calls, 1, 'Migration should emit cleanly once on initial watch');
  assert.equal(legacyV1Env.store.sidebarColsVer, 3);
  assert.deepEqual(JSON.parse(JSON.stringify(v1Snap.sidebarCols[0].tabs)), ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent']);
  assert.equal(v1Snap.sidebarCols[0].active, 'track');
  assert.deepEqual(JSON.parse(JSON.stringify(v1Snap.sidebarCols[1].tabs)), ['twitter']);
  assert.equal(v1Snap.sidebarCols[1].xSub, 'mine');

  // Legacy v2 upgrade: ['monitor', 'track', 'fav', 'trending'] with sidebarColsVer: 2 -> upgrades to v3
  const legacyV2Env = runPrefs('zh-CN', {
    sidebarColsVer: 2,
    sidebarCols: [
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'trending'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false }
    ]
  });
  let v2Snap;
  await legacyV2Env.prefs.watch((m, l, p, opts) => { v2Snap = opts; });
  assert.equal(legacyV2Env.store.sidebarColsVer, 3);
  assert.deepEqual(JSON.parse(JSON.stringify(v2Snap.sidebarCols[0].tabs)), ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent']);
  assert.equal(v2Snap.sidebarCols[0].active, 'trending');

  // Pure custom ['twitter'] first column without sidebarColsVer MUST NOT be overwritten
  const customOnlyEnv = runPrefs('zh-CN', {
    sidebarCols: [
      { id: 'c1', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 328, xSub: 'rec', cfg: false }
    ]
  });
  let customSnap;
  await customOnlyEnv.prefs.watch((m, l, p, opts) => { customSnap = opts; });
  assert.deepEqual(JSON.parse(JSON.stringify(customSnap.sidebarCols[0].tabs)), ['twitter']);
  assert.equal(customSnap.sidebarCols[0].xSub, 'rec');
});

// 4. dashboard.js splitTracks + unit + contract grid counts
check('dashboard.js splitTracks matches contract.js & subview-contract.js counts and chain units', () => {
  const noop = () => {};
  const ctx = {
    location: { pathname: '/sol/token/abc', search: '' },
    document: { querySelectorAll: () => [], querySelector: () => null },
    MutationObserver: class { observe() {} disconnect() {} },
    URLSearchParams,
    globalThis: null
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'contract.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'subview-contract.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'dashboard.js'), 'utf8'), ctx);

  const expected = {
    myTrades: 8,
    holds: 8,
    trades: 8,
    holders: 11,
    topTraders: 8,
    orders: 12,
    monitors: 6,
    scanning: 5
  };
  for (const [k, count] of Object.entries(expected)) {
    const actual = ctx.xxSplitTracks(ctx.xxDashboardContract[k].grid).length;
    assert.equal(actual, count, `contract ${k} expected ${count}, got ${actual}`);
  }
  const devSellGrid = ctx.xxSubviewContract.types.orders[2].grid;
  assert.equal(ctx.xxSplitTracks(devSellGrid).length, 6, 'Dev Sell grid should have 6 tracks');

  assert.equal(ctx.xxUnitForChain('/sol/token/So111', ''), 'SOL');
  assert.equal(ctx.xxUnitForChain('/bsc/token/0x123', ''), 'BNB');
  assert.equal(ctx.xxUnitForChain('/base/token/0x123', ''), 'ETH');
  assert.equal(ctx.xxUnitForChain('/sui/token/0x123', ''), 'SUI');
  assert.equal(ctx.xxUnitForChain('/tron/token/T123', ''), 'TRX');
  assert.equal(ctx.xxUnitForChain('/elysium/token/0x0e599375e96624ec03f0d4182ffbd516bda6b8b8', ''), 'LAVA');
  assert.equal(ctx.xxUnitForChain('/follow', '?chain=polygon'), 'POL');
});

// 5. sidebar.js route matcher and rich XXYY card parsers (avatars, monitor, track, watchlists)
check('sidebar.js SPA route matching and rich XXYY monitor/track/watch parsers with avatars', () => {
  const ctx = {
    location: { pathname: '/', origin: 'https://gmgn.ai' },
    document: { querySelectorAll: () => [] },
    window: { addEventListener: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    URL,
    globalThis: null
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
  const { matchTokenPath, stripGluedAddr, extractTokenSymbol, readMonitor, readTrack, readWatch, readTwitter } = ctx.xxSidebarHelpers;

  assert.equal(matchTokenPath('/sol/token/DezXAZ8z'), 'sol');
  assert.equal(matchTokenPath('/elysium/token/0x0e599375e96624ec03f0d4182ffbd516bda6b8b8'), 'elysium');
  assert.equal(matchTokenPath('/bsc/address/0x1234'), 'bsc');
  assert.equal(matchTokenPath('/sui/token/0xabc'), 'sui');
  assert.equal(matchTokenPath('/follow'), null);
  assert.equal(matchTokenPath('/follow/extra/1'), null);
  assert.equal(matchTokenPath('/'), null);

  // Regression tests for glued token symbol + truncated address ("VERD0x8a...dd4d" / Solana)
  assert.equal(stripGluedAddr('VERD0x8a...dd4d', '/elysium/token/0x8a1111111111111111111111111111111111dd4d'), 'VERD');
  assert.equal(stripGluedAddr('BONKDezX...B263', '/sol/token/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'), 'BONK');

  const img = (src, w = 32) => ({ currentSrc: src, naturalWidth: w, width: w, getAttribute: k => (k === 'src' ? src : '') });
  const textNode = text => ({ nodeType: 3, nodeValue: text });
  const node = (text, opts = {}) => ({
    nodeType: 1,
    innerText: text,
    textContent: text,
    childNodes: opts.childNodes || (text ? [textNode(text)] : []),
    dataset: opts.dataset || {},
    classList: { contains: c => (opts.classes || []).includes(c) },
    getAttribute: k => opts.attrs?.[k] ?? null,
    matches: () => false,
    closest: () => null,
    querySelectorAll: sel => (sel === 'img' ? (opts.imgs || []) : (opts.children?.[sel] || [])),
    querySelector: sel => (opts.selectors?.[sel] ?? null)
  });

  // Sibling spans inside <a>: <span>VERD</span><span>0x8a...dd4d</span>
  const siblingLink = node('VERD0x8a...dd4d', {
    attrs: { href: '/elysium/token/0x8a1111111111111111111111111111111111dd4d' },
    childNodes: [node('VERD'), node('0x8a...dd4d')]
  });
  assert.equal(extractTokenSymbol(siblingLink, '', '/elysium/token/0x8a1111111111111111111111111111111111dd4d'), 'VERD');

  function fakeDoc(map) {
    return {
      querySelectorAll(sel) {
        for (const [k, v] of Object.entries(map)) if (sel.includes(k)) return v;
        return [];
      }
    };
  }

  const mon = readMonitor(fakeDoc({
    MonitorTokenCard: [
      node('24h 追踪净流入 WIF 5m MC $1.2M $-1,240 -3.4%', {
        selectors: {
          'a[href*="/token/"]': node('WIF', { attrs: { href: '/sol/token/wif' }, imgs: [img('/img/wif.png', 32)] })
        }
      }),
      node('24h Net Inflow PEPE 1h MC $450K +$520 +12.5%', {
        selectors: {
          'a[href*="/token/"]': node('PEPE', { attrs: { href: '/eth/token/pepe' }, imgs: [img('/chain/eth.png', 12), img('https://cdn.gmgn.ai/pepe.png', 32)] })
        }
      })
    ]
  }));
  assert.equal(mon.length, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(mon[0])), {
    kind: 'token',
    title: 'WIF',
    avatar: 'https://gmgn.ai/img/wif.png',
    age: '5m',
    mc: '$1.2M',
    value: '$-1,240',
    pct: '-3.4%',
    down: true,
    pctDown: true,
    href: '/sol/token/wif'
  });
  assert.deepEqual(JSON.parse(JSON.stringify(mon[1])), {
    kind: 'token',
    title: 'PEPE',
    avatar: 'https://cdn.gmgn.ai/pepe.png',
    age: '1h',
    mc: '$450K',
    value: '+$520',
    pct: '+12.5%',
    down: false,
    pctDown: false,
    href: '/eth/token/pepe'
  });

  const track = readTrack(fakeDoc({
    TrackerListItem: [
      node('', {
        attrs: { href: '/sol/token/wif', 'data-gdh-track-ts': '1760000000000' },
        classes: ['bg-green-400'],
        selectors: {
          '[data-testid="follow-tracking-row-maker"]': node('SmartFox', {
            imgs: [img('https://cdn.gmgn.ai/avatar1.png', 16)],
            selectors: { 'a[href*="/address/"], a[href*="/wallet/"]': node('SmartFox', { attrs: { href: '/sol/address/fox1' } }) }
          }),
          ':scope > div:has([data-testid="follow-tracking-row-maker"]) > :last-child': node('4s'),
          '[data-testid="follow-tracking-row-pnl"]': node('+185%'),
          '[data-testid="follow-tracking-row-side"]': node('建仓'),
          '[data-testid="follow-tracking-row-amount"]': node('2.5', {
            selectors: { '[data-sentry-component]': node('', { dataset: { sentryComponent: 'IconSolBall' } }) }
          }),
          '[data-testid="follow-tracking-row-symbol"]': node('WIF', {
            imgs: [img('https://cdn.gmgn.ai/wif-tok.png', 20)],
            selectors: { ':scope > span.whitespace-nowrap': node('WIF') }
          }),
          ':scope > div:has([data-testid="follow-tracking-row-symbol"]) > :last-child': node('MC $88.5K')
        }
      })
    ]
  }));
  assert.equal(track.length, 1);
  const t0 = JSON.parse(JSON.stringify(track[0]));
  assert.equal(t0.kind, 'track');
  assert.equal(t0.maker, 'SmartFox');
  assert.equal(t0.makerHref, '/sol/address/fox1');
  assert.equal(t0.walletAvatar, 'https://cdn.gmgn.ai/avatar1.png');
  assert.equal(t0.ago, '4s');
  assert.equal(t0.pnl, '+185%');
  assert.equal(t0.pnlDown, false);
  assert.equal(t0.dir, 'buy');
  assert.equal(t0.sideText, '买入 (建仓)');
  assert.equal(t0.amount, '2.5 SOL');
  assert.equal(t0.symbol, 'WIF');
  assert.equal(t0.tokenAvatar, 'https://cdn.gmgn.ai/wif-tok.png');
  assert.equal(t0.mc, '$88.5K');
  assert.equal(t0.href, '/sol/token/wif');

  const watch = readWatch(fakeDoc({
    'data-recycler-key': [
      node('VERD0x8a...dd4d $93.7K Tax 0% -8.2%', {
        selectors: {
          'a[href*="/token/"]': node('VERD0x8a...dd4d', {
            attrs: { href: '/elysium/token/0x8a1111111111111111111111111111111111dd4d' },
            childNodes: [node('VERD'), node('0x8a...dd4d')],
            imgs: [img('/img/verd.png', 32)]
          })
        }
      }),
      node('MEW $0.01 Tax 0% +15.0%', {
        selectors: { 'a[href*="/token/"]': node('MEW', { attrs: { href: '/sol/token/mew' }, imgs: [] }) }
      })
    ]
  }));
  assert.deepEqual(JSON.parse(JSON.stringify(watch)), [
    { kind: 'token', title: 'VERD', avatar: 'https://gmgn.ai/img/verd.png', age: '', mc: '$93.7K', value: '-8.2%', pct: '', down: true, pctDown: false, href: '/elysium/token/0x8a1111111111111111111111111111111111dd4d' },
    { kind: 'token', title: 'MEW', avatar: '', age: '', mc: '$0.01', value: '+15.0%', pct: '', down: false, pctDown: false, href: '/sol/token/mew' }
  ]);

  const twitter = readTwitter(fakeDoc({
    article: [
      node('CZ @cz_binance 2m\n发推\nBuilding on chain! 0x0e599375e96624ec03f0d4182ffbd516bda6b8b8', {
        imgs: [img('https://pbs.twimg.com/avatar.jpg', 24), img('https://pbs.twimg.com/media/abc.jpg', 400)],
        children: { 'a[href*="/token/"]': [] },
        selectors: { 'a[href*="x.com/"], a[href*="twitter.com/"]': node('', { attrs: { href: 'https://x.com/cz_binance/status/123' } }) }
      })
    ]
  }), 'bsc');
  assert.equal(twitter.length, 1);
  const tw0 = JSON.parse(JSON.stringify(twitter[0]));
  assert.equal(tw0.kind, 'twitter');
  assert.equal(tw0.author, 'CZ');
  assert.equal(tw0.handle, '@cz_binance');
  assert.equal(tw0.ago, '2m');
  assert.equal(tw0.action, '发推');
  assert.equal(tw0.authorAvatar, 'https://pbs.twimg.com/avatar.jpg');
  assert.equal(tw0.mediaUrl, 'https://pbs.twimg.com/media/abc.jpg');
  assert.equal(tw0.tweetUrl, 'https://x.com/cz_binance/status/123');
  assert.equal(tw0.tokens.length, 1);
  assert.equal(tw0.tokens[0].href, '/bsc/token/0x0e599375e96624ec03f0d4182ffbd516bda6b8b8');
});

// 6. X Tracker tab control discovery, Radix event dispatch, visibility filtering & Chinese/Next image edge cases
check('sidebar.js X Tracker 我的关注/全部动态 tab scoping, visibility filter, and card parsing', () => {
  const ctx = {
    location: { pathname: '/sol/token/So111', origin: 'https://gmgn.ai' },
    document: { querySelectorAll: () => [] },
    window: { addEventListener: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    URL,
    globalThis: null
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
  const { findXTrackerControl, isXTabActive, activateElementInDoc, isNodeVisible, readTwitter } = ctx.xxSidebarHelpers;

  function matchesSimple(el, sel) {
    return sel.split(',').map(s => s.trim()).filter(Boolean).some(part => {
      if (part === '*') return true;
      if (part.startsWith('#')) return el.id === part.slice(1);
      if (part.startsWith('.')) return el.classList.contains(part.slice(1));
      const attrHref = part.match(/^([a-z0-9]+)\[([a-zA-Z0-9_-]+)\*="([^"]+)"\]$/i);
      if (attrHref) return el.tagName.toLowerCase() === attrHref[1].toLowerCase() && String(el.getAttribute(attrHref[2]) || '').includes(attrHref[3]);
      const attrEq = part.match(/^(?:([a-z0-9]+))?\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]$/i);
      if (attrEq) {
        if (attrEq[1] && el.tagName.toLowerCase() !== attrEq[1].toLowerCase()) return false;
        const val = el.getAttribute(attrEq[2]);
        return attrEq[3] !== undefined ? val === attrEq[3] : val != null;
      }
      return el.tagName.toLowerCase() === part.toLowerCase();
    });
  }

  function makeEl(tag, opts = {}, ...kids) {
    const attrs = { ...(opts.attrs || {}) };
    const classes = [...(opts.classes || [])];
    const listeners = {};
    const el = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      id: attrs.id || opts.id || '',
      hidden: Boolean(opts.hidden),
      style: opts.style || {},
      attrs,
      className: classes.join(' '),
      classList: { contains: c => classes.includes(c) },
      parentElement: null,
      children: [],
      childNodes: [],
      get textContent() {
        return opts.text !== undefined
          ? opts.text
          : el.childNodes.map(c => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join(opts.joinWith ?? '');
      },
      get innerText() {
        return opts.innerText !== undefined
          ? opts.innerText
          : el.childNodes.map(c => (c.nodeType === 3 ? c.nodeValue : c.innerText)).join(opts.joinWith ?? '\n');
      },
      getAttribute: k => (Object.hasOwn(attrs, k) ? attrs[k] : null),
      setAttribute: (k, v) => { attrs[k] = String(v); },
      hasAttribute: k => Object.hasOwn(attrs, k) || (k === 'hidden' && el.hidden),
      matches: sel => matchesSimple(el, sel),
      contains: target => {
        let cur = target;
        while (cur) {
          if (cur === el) return true;
          cur = cur.parentElement;
        }
        return false;
      },
      closest: sel => {
        let cur = el;
        while (cur) {
          if (cur.matches?.(sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      querySelectorAll: sel => {
        const out = [];
        const walk = p => {
          for (const c of p.children) {
            if (c.matches(sel)) out.push(c);
            walk(c);
          }
        };
        walk(el);
        return out;
      },
      querySelector: sel => el.querySelectorAll(sel)[0] || null,
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      dispatchEvent: ev => { for (const fn of listeners[ev.type] || []) fn(ev); },
      click: () => el.dispatchEvent({ type: 'click', target: el })
    };
    if (tag.toLowerCase() === 'img' && opts.src) {
      el.currentSrc = opts.src;
      el.naturalWidth = opts.width ?? 32;
      el.width = opts.width ?? 32;
      attrs.src = opts.src;
    }
    if (typeof opts.text === 'string' && !kids.length) {
      el.childNodes.push({ nodeType: 3, nodeValue: opts.text });
    }
    for (const k of kids) {
      if (typeof k === 'string') {
        el.childNodes.push({ nodeType: 3, nodeValue: k });
      } else if (k) {
        k.parentElement = el;
        el.children.push(k);
        el.childNodes.push(k);
      }
    }
    return el;
  }

  class FakeEv {
    constructor(type, init = {}) {
      this.type = type;
      Object.assign(this, init);
    }
  }

  const events = [];
  const tabAll = makeEl('button', { attrs: { role: 'tab', 'aria-selected': 'true', 'aria-controls': 'panel-all' }, text: '全部' });
  const tabTop = makeEl('button', { attrs: { role: 'tab', 'aria-selected': 'false' }, text: '精选' });
  const tabMine = makeEl('button', { attrs: { role: 'tab', 'aria-selected': 'false', 'aria-controls': 'panel-mine' }, text: '我的 (5)' });
  for (const t of ['pointerdown', 'mousedown', 'mouseup', 'click']) {
    tabMine.addEventListener(t, () => {
      events.push(t);
      if (t === 'mousedown') {
        tabAll.setAttribute('aria-selected', 'false');
        tabMine.setAttribute('aria-selected', 'true');
      }
    });
  }

  const hiddenAllPanel = makeEl('div', { attrs: { id: 'panel-all', role: 'tabpanel', 'data-state': 'inactive' }, hidden: true },
    makeEl('article', {}, 'AllOnlyKOL @all_only 1m\n发推\nFrom all tab 0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
  );
  const minePanel = makeEl('div', { attrs: { id: 'panel-mine', role: 'tabpanel', 'data-state': 'active' } },
    makeEl('article', {},
      makeEl('div', {}, '我的大V @alpha_kol 10秒前 · 发推'),
      makeEl('img', { src: '/_next/image?url=https%3A%2F%2Fpbs.twimg.com%2Fprofile_images%2F123.jpg&w=48&q=75', width: 64 }),
      makeEl('div', {}, '看多新币 0x1111111111111111111111111111111111111111'),
      makeEl('button', {}, '⚡ 0.2 SOL')
    ),
    // Static KOL account directory row (no time/action/CA/status) -> must be ignored
    makeEl('article', {}, 'StaticKOL @static_kol\n12.5K followers\nSubscribe')
  );

  // Header & /follow page mode bar that previously tricked unscoped selectors
  const header = makeEl('header', {}, makeEl('a', { attrs: { href: '/follow' }, text: '关注' }));
  const pageBar = makeEl('div', { classes: ['page-mode-bar'] },
    makeEl('a', { attrs: { href: '/follow?chain=sol' }, text: '关注' }),
    makeEl('button', { text: '追踪' }),
    makeEl('a', { attrs: { href: '/follow?target=xTracker&chain=sol' }, text: '推特监控' })
  );
  const xTabList = makeEl('div', { attrs: { role: 'tablist' } }, tabAll, tabTop, tabMine);
  const mainEl = makeEl('main', {}, pageBar, xTabList, hiddenAllPanel, minePanel);
  const rootBody = makeEl('body', {}, header, mainEl);
  const mockDoc = {
    body: rootBody,
    defaultView: { MouseEvent: FakeEv, PointerEvent: FakeEv },
    querySelector: sel => rootBody.querySelector(sel),
    querySelectorAll: sel => rootBody.querySelectorAll(sel),
    getElementById: id => rootBody.querySelector('#' + id)
  };

  const ctl = findXTrackerControl(mockDoc);
  assert.equal(ctl.pairs.length, 1);
  assert.equal(ctl.pairs[0].mineTab, tabMine);
  assert.equal(ctl.pairs[0].allTab, tabAll);
  assert.equal(isXTabActive(tabMine, tabAll), false);

  activateElementInDoc(tabMine, mockDoc);
  assert.deepEqual(events, ['pointerdown', 'mousedown', 'mouseup', 'click']);
  assert.equal(isXTabActive(tabMine, tabAll), true);
  assert.equal(isNodeVisible(hiddenAllPanel), false);
  assert.equal(isNodeVisible(minePanel), true);

  const parsedMine = JSON.parse(JSON.stringify(readTwitter(mockDoc, 'sol')));
  assert.equal(parsedMine.length, 1);
  assert.equal(parsedMine[0].handle, '@alpha_kol');
  assert.equal(parsedMine[0].ago, '10秒前');
  assert.equal(parsedMine[0].action, '发推');
  assert.equal(parsedMine[0].mediaUrl, '');
  assert.ok(!parsedMine[0].body.includes('0.2 SOL'));
  assert.equal(parsedMine[0].tokens[0].href, '/sol/token/0x1111111111111111111111111111111111111111');

  // Div fallback must climb from inner header div to full tweet wrapper so body + CA survive
  const innerHeader = makeEl('div', {},
    makeEl('img', { src: 'https://pbs.twimg.com/avatar.jpg', width: 24 }),
    makeEl('span', {}, 'Climber @climber 5s 發推'),
    makeEl('span', {}, 'Climber @climber 5s tweet')
  );
  const cardWrapper = makeEl('div', {},
    innerHeader,
    makeEl('div', {}, 'CA here 0x2222222222222222222222222222222222222222')
  );
  const feedHost = makeEl('div', {}, cardWrapper);
  const divOnlyDoc = {
    body: feedHost,
    querySelector: sel => feedHost.querySelector(sel),
    querySelectorAll: sel => (sel === 'div' ? [feedHost, cardWrapper, innerHeader] : feedHost.querySelectorAll(sel))
  };
  const climbedParsed = JSON.parse(JSON.stringify(readTwitter(divOnlyDoc, 'bsc')));
  assert.equal(climbedParsed.length, 1);
  assert.equal(climbedParsed[0].handle, '@climber');
  assert.equal(climbedParsed[0].tokens.length, 1);
  assert.equal(climbedParsed[0].tokens[0].href, '/bsc/token/0x2222222222222222222222222222222222222222');
});

// 7. Live GMGN XItemCard/XSniperHeaderTab parsing, data: URL rejection, WalletTrack isolation & xxWalletRemarks hydration
check('sidebar.js live XItemCard DOM, 3 tabs, data: rejection, WalletTrack isolation & xxWalletRemarks readTrack', () => {
  const listeners = {};
  const ctx = {
    location: { pathname: '/sol/token/So111', origin: 'https://gmgn.ai', hostname: 'localhost' },
    document: { querySelectorAll: () => [] },
    window: {
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      dispatchEvent: () => {}
    },
    navigator: { language: 'zh-CN' },
    chrome: {
      storage: {
        local: { get: async () => ({}), set: async () => {} },
        onChanged: { addListener: () => {}, removeListener: () => {} }
      }
    },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    URL,
    CustomEvent: class { constructor(type) { this.type = type; } },
    globalThis: null
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);

  const { unwrapImgUrl, findXTrackerControl, isXTabActive, resolveTabScope, isNodeVisible, hasExplicitEmptyState, readTwitter, readTrack } = ctx.xxSidebarHelpers;

  // Verify cleanCols preserves 'rec'
  const cleanedRec = ctx.xxPrefs.cleanCols([{ id: 'c1', tabs: ['twitter'], active: 'twitter', xSub: 'rec' }]);
  assert.equal(cleanedRec[0].xSub, 'rec');

  // Verify unwrapImgUrl rejects all data: and blob: URLs
  assert.equal(unwrapImgUrl('data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA='), null);
  assert.equal(unwrapImgUrl('data:image/png;base64,iVBORw0KGgo='), null);
  assert.equal(unwrapImgUrl('blob:https://gmgn.ai/abc'), null);
  assert.equal(unwrapImgUrl('/_next/image?url=data%3Aimage%2Fwebp%3Bbase64%2C123&w=48')?.src || null, null);

  function matchCompound(el, rawSel) {
    return rawSel.split(',').map(s => s.trim()).filter(Boolean).some(part => {
      if (part === '*') return true;
      let rest = part.trim();
      const tagM = rest.match(/^([a-z0-9]+)/i);
      if (tagM) {
        if (el.tagName.toLowerCase() !== tagM[1].toLowerCase()) return false;
        rest = rest.slice(tagM[0].length);
      }
      while (rest.length) {
        const idM = rest.match(/^#([a-zA-Z0-9_-]+)/);
        if (idM) {
          if (el.id !== idM[1]) return false;
          rest = rest.slice(idM[0].length);
          continue;
        }
        const clsM = rest.match(/^\.([a-zA-Z0-9_-]+)/);
        if (clsM) {
          if (!el.classList.contains(clsM[1])) return false;
          rest = rest.slice(clsM[0].length);
          continue;
        }
        const attrM = rest.match(/^\[([a-zA-Z0-9_-]+)(?:(\*|\$)?="([^"]*)")?\]/);
        if (attrM) {
          const val = el.getAttribute(attrM[1]);
          if (attrM[3] === undefined) {
            if (val == null) return false;
          } else if (attrM[2] === '*') {
            if (!String(val || '').includes(attrM[3])) return false;
          } else if (attrM[2] === '$') {
            if (!String(val || '').endsWith(attrM[3])) return false;
          } else {
            if (val !== attrM[3]) return false;
          }
          rest = rest.slice(attrM[0].length);
          continue;
        }
        return false;
      }
      return true;
    });
  }

  function makeLiveEl(tag, opts = {}, ...kids) {
    const attrs = { ...(opts.attrs || {}) };
    const classes = [...(opts.classes || [])];
    const el = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      id: attrs.id || opts.id || '',
      hidden: Boolean(opts.hidden),
      style: opts.style || {},
      dataset: opts.dataset || {},
      attrs,
      className: classes.join(' '),
      classList: { contains: c => classes.includes(c) },
      parentElement: null,
      children: [],
      childNodes: [],
      get textContent() {
        return opts.text !== undefined
          ? opts.text
          : el.childNodes.map(c => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join('');
      },
      get innerText() {
        return opts.innerText !== undefined
          ? opts.innerText
          : el.childNodes.map(c => (c.nodeType === 3 ? c.nodeValue : c.innerText)).join('\n');
      },
      getAttribute: k => (Object.hasOwn(attrs, k) ? attrs[k] : null),
      setAttribute: (k, v) => { attrs[k] = String(v); },
      hasAttribute: k => Object.hasOwn(attrs, k) || (k === 'hidden' && el.hidden),
      matches: sel => matchCompound(el, sel),
      contains: target => {
        let cur = target;
        while (cur) {
          if (cur === el) return true;
          cur = cur.parentElement;
        }
        return false;
      },
      closest: sel => {
        let cur = el;
        while (cur) {
          if (cur.matches?.(sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      querySelectorAll: sel => {
        const out = [];
        const walk = p => {
          for (const c of p.children) {
            if (c.matches(sel)) out.push(c);
            walk(c);
          }
        };
        walk(el);
        return out;
      },
      querySelector: sel => el.querySelectorAll(sel)[0] || null
    };
    if (tag.toLowerCase() === 'img') {
      if (opts.src) {
        el.currentSrc = opts.src;
        attrs.src = opts.src;
      }
      el.naturalWidth = opts.width ?? 32;
      el.width = opts.width ?? 32;
    }
    if (typeof opts.text === 'string' && !kids.length) {
      el.childNodes.push({ nodeType: 3, nodeValue: opts.text });
    }
    for (const k of kids) {
      if (typeof k === 'string') {
        el.childNodes.push({ nodeType: 3, nodeValue: k });
      } else if (k) {
        k.parentElement = el;
        el.children.push(k);
        el.childNodes.push(k);
      }
    }
    return el;
  }

  // (a) Live XItemCard DOM alongside WalletTrack
  const walletTrack = makeLiveEl('div', { attrs: { 'data-sentry-component': 'WalletTrack' } },
    makeLiveEl('div', {}, '钱包 63 | 追踪 | 监控 | 备注 91'),
    makeLiveEl('a', { attrs: { 'data-sentry-component': 'TrackerListItem', href: '/sol/token/WalletOnlyToken111111111111111111111111' } },
      makeLiveEl('div', { attrs: { 'data-testid': 'follow-tracking-row-maker' } },
        makeLiveEl('a', { attrs: { href: '/sol/address/HUgpmqL6r4Z4iEZiVuNZ6J6QnAsSZpsL8giVyVtz3QhT', title: 'HUG|3.8w ...' } }, 'HUG|3.8w ...')
      ),
      makeLiveEl('span', {}, '散户13 @not_a_tweet 7s')
    )
  );

  // WalletTrack-only doc must return []
  const walletOnlyDoc = {
    body: walletTrack,
    querySelector: sel => (walletTrack.matches(sel) ? walletTrack : walletTrack.querySelector(sel)),
    querySelectorAll: sel => (walletTrack.matches(sel) ? [walletTrack, ...walletTrack.querySelectorAll(sel)] : walletTrack.querySelectorAll(sel))
  };
  assert.deepEqual(JSON.parse(JSON.stringify(readTwitter(walletOnlyDoc, 'sol'))), []);

  const tabFeatured = makeLiveEl('button', { attrs: { id: 'radix-x-tab-featured', role: 'tab', 'aria-selected': 'true', 'data-state': 'active', 'aria-controls': 'rc-tabs-2-panel-featured' } }, '精选');
  const tabRec = makeLiveEl('button', { attrs: { id: 'radix-x-tab-recommended', role: 'tab', 'aria-selected': 'false', 'data-state': 'inactive', 'aria-controls': 'rc-tabs-2-panel-empty-outside' } }, '推荐');
  const tabUser = makeLiveEl('button', { attrs: { id: 'radix-x-tab-user', role: 'tab', 'aria-selected': 'false', 'data-state': 'inactive' } }, '我的');
  const headerEmptyPanel = makeLiveEl('div', { attrs: { id: 'rc-tabs-2-panel-featured', role: 'tabpanel' } });
  const headerTabs = makeLiveEl('div', { attrs: { 'data-sentry-component': 'XSniperHeaderTab', role: 'tablist' } }, tabFeatured, tabRec, tabUser, headerEmptyPanel);

  const ca = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
  const xCard = makeLiveEl('div', { attrs: { 'data-sentry-component': 'XItemCard' } },
    makeLiveEl('div', { attrs: { 'data-sentry-component': 'XTitleView' } },
      makeLiveEl('img', { attrs: { 'data-icon': 'IconXverified16pxS' }, src: 'https://gmgn.ai/static/verified.png', width: 16 }),
      makeLiveEl('img', {
        src: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
        dataset: { src: 'https://pbs.twimg.com/profile_images/mario.jpg' },
        width: 32
      }),
      makeLiveEl('span', {}, 'Mario Nawfal'),
      makeLiveEl('svg', { attrs: { 'data-icon': 'IconEdit16pxRegular' } }, '\ue001'),
      makeLiveEl('span', {}, '8s'),
      makeLiveEl('a', { attrs: { href: 'https://x.com/MarioNawfal' } }, '@MarioNawfal'),
      makeLiveEl('button', {},
        makeLiveEl('svg', { attrs: { 'data-icon': 'IconFollow16pxRegular' } }),
        '关注'
      ),
      makeLiveEl('div', { attrs: { 'data-sentry-component': 'XFollowerCountText' } }, '4M 粉丝')
    ),
    makeLiveEl('div', { attrs: { 'data-sentry-component': 'CollapsibleText' } },
      makeLiveEl('div', { attrs: { 'data-sentry-element': 'SafeHtml' } },
        makeLiveEl('span', { attrs: { 'data-word': 'true' } }, 'Breaking'),
        ' ',
        makeLiveEl('span', { attrs: { 'data-word': 'true' } }, 'news'),
        makeLiveEl('span', { attrs: { 'data-word': 'true' } }, 'today'),
        ' ',
        makeLiveEl('a', { attrs: { href: '/sol/token/' + ca } }, 'BONK')
      ),
      makeLiveEl('div', {},
        makeLiveEl('svg', { attrs: { 'data-icon': 'IconTranslate16pxRegular' } }, '\ue002'),
        makeLiveEl('span', {}, '今日突发新闻'),
        makeLiveEl('button', {}, '原文')
      )
    ),
    makeLiveEl('img', { src: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', width: 400 }),
    makeLiveEl('div', {},
      makeLiveEl('div', {}, makeLiveEl('span', {}, 'Vitalik')),
      makeLiveEl('div', { attrs: { 'data-sentry-component': 'CollapsibleText' } },
        makeLiveEl('div', { attrs: { 'data-sentry-element': 'SafeHtml' } }, 'Quoted post content')
      )
    ),
    makeLiveEl('a', { attrs: { href: 'https://x.com/MarioNawfal/status/999888' } }, '查看原推')
  );

  const virtuosoRow = makeLiveEl('div', { attrs: { 'data-index': '14' } },
    makeLiveEl('span', {}, '14'),
    makeLiveEl('span', {}, '7s'),
    xCard
  );
  const virtuosoList = makeLiveEl('div', { attrs: { 'data-testid': 'virtuoso-item-list' } }, virtuosoRow);
  const emptyOutsidePanel = makeLiveEl('div', { attrs: { id: 'rc-tabs-2-panel-empty-outside', role: 'tabpanel' } });
  const xRoot = makeLiveEl('div', { attrs: { 'data-testid': 'x-tracker-root', 'data-sentry-component': 'XTrack' } }, headerTabs, emptyOutsidePanel, virtuosoList);
  const liveBody = makeLiveEl('main', {}, walletTrack, xRoot);
  const liveDoc = {
    body: liveBody,
    querySelector: sel => liveBody.querySelector(sel),
    querySelectorAll: sel => liveBody.querySelectorAll(sel),
    getElementById: id => liveBody.querySelector('#' + id)
  };

  assert.equal(isNodeVisible(tabRec), true, 'Inactive Radix role=tab must still be visible');
  assert.equal(resolveTabScope(liveDoc, tabFeatured, null), xRoot, 'Empty header tabpanel must fall back to xRoot');
  assert.equal(resolveTabScope(liveDoc, tabRec, null), xRoot, 'Empty outside tabpanel without feed/text must fall back to xRoot');
  const xCtl = findXTrackerControl(liveDoc);
  assert.equal(xCtl.pairs.length, 1);
  assert.equal(xCtl.pairs[0].allTab, tabFeatured);
  assert.equal(xCtl.pairs[0].recTab, tabRec);
  assert.equal(xCtl.pairs[0].mineTab, tabUser);
  assert.equal(isXTabActive(tabFeatured, [tabRec, tabUser]), true);
  assert.equal(isXTabActive(tabRec, [tabFeatured, tabUser]), false);

  const items = JSON.parse(JSON.stringify(readTwitter(liveDoc, 'sol')));
  assert.equal(items.length, 1);
  assert.equal(items[0].author, 'Mario Nawfal');
  assert.equal(items[0].handle, '@MarioNawfal');
  assert.equal(items[0].ago, '8s');
  assert.equal(items[0].action, '');
  assert.equal(items[0].body, 'Breaking news today BONK');
  assert.ok(!items[0].body.includes('4M 粉丝'));
  assert.ok(!items[0].body.includes('原文'));
  assert.equal(items[0].translation, '今日突发新闻');
  assert.deepEqual(items[0].quote, { author: 'Vitalik', text: 'Quoted post content' });
  assert.equal(items[0].authorAvatar, 'https://pbs.twimg.com/profile_images/mario.jpg');
  assert.equal(items[0].mediaUrl, '');
  assert.equal(items[0].tweetUrl, 'https://x.com/MarioNawfal/status/999888');
  assert.equal(items[0].tokens.length, 1);
  assert.equal(items[0].tokens[0].href, '/sol/token/' + ca);

  // Empty state XNoFollowView / EmptyMessageView detection
  const noFollowRoot = makeLiveEl('div', { attrs: { 'data-testid': 'x-tracker-root' } },
    makeLiveEl('div', { attrs: { 'data-sentry-component': 'XNoFollowView' } }, 'No following')
  );
  assert.equal(hasExplicitEmptyState(noFollowRoot), true);

  // (b) prefs.js xxWalletRemarks.ingestMap + sidebar.js readTrack full remark resolution
  const ingested = ctx.xxWalletRemarks.ingestMap({
    HUgpmqL6r4Z4iEZiVuNZ6J6QnAsSZpsL8giVyVtz3QhT: { mark: 'HUG|3.8w drone', color: '#f2c366' }
  });
  assert.equal(ingested, 1);
  const trackRes = readTrack({
    querySelectorAll: () => [
      {
        dataset: {},
        classList: { contains: () => false },
        getAttribute: k => (k === 'href' ? '/sol/token/wif' : null),
        querySelector: sel => {
          if (sel === '[data-testid="follow-tracking-row-maker"]') {
            return {
              textContent: 'HUG|3.8w ...',
              innerText: 'HUG|3.8w ...',
              querySelectorAll: () => [],
              querySelector: s => (s.includes('/address/')
                ? {
                  textContent: 'HUG|3.8w ...',
                  innerText: 'HUG|3.8w ...',
                  getAttribute: k => (k === 'href' ? '/sol/address/HUgpmqL6r4Z4iEZiVuNZ6J6QnAsSZpsL8giVyVtz3QhT' : (k === 'title' ? 'HUG|3.8w ...' : null))
                }
                : null)
            };
          }
          if (sel === '[data-testid="follow-tracking-row-side"]') return { textContent: '建仓', innerText: '建仓' };
          if (sel === '[data-testid="follow-tracking-row-amount"]') return { textContent: '1.2', innerText: '1.2', querySelector: () => null };
          if (sel === '[data-testid="follow-tracking-row-symbol"]') return { textContent: 'WIF', innerText: 'WIF', querySelectorAll: () => [], querySelector: () => null };
          return null;
        }
      }
    ]
  });
  assert.equal(trackRes.length, 1);
  assert.equal(trackRes[0].maker, 'HUG|3.8w drone');
});

// 8. Rolling Twitter & Track Stream (mergeStreamItems & getStreamItemKey)
check('sidebar.js rolling Twitter & Track stream helpers (mergeStreamItems & getStreamItemKey)', () => {
  const ctx = {
    location: { pathname: '/sol/token/So111', origin: 'https://gmgn.ai' },
    document: { querySelectorAll: () => [] },
    window: { addEventListener: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    URL,
    globalThis: null
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
  const { getStreamItemKey, mergeStreamItems } = ctx.xxSidebarHelpers;

  const tw1 = { kind: 'twitter', handle: '@alpha', action: '发推', body: 'First alpha call', ago: '10s', translation: '初始译文', tweetUrl: 'https://x.com/alpha/status/100001?s=20' };
  const tw2 = { kind: 'twitter', handle: '@beta', action: '发推', body: 'Second tweet left viewport', ago: '40s', translation: '', tweetUrl: 'https://x.com/beta/status/100002' };
  const tw3 = { kind: 'twitter', handle: '@gamma', action: '转推', body: 'Third historical tweet', ago: '2m', quote: { author: 'Q', text: 'Quoted text' }, tweetUrl: '' };

  assert.equal(getStreamItemKey(tw1), 'tw:status:100001');
  assert.equal(getStreamItemKey({ ...tw1, tweetUrl: 'https://twitter.com/alpha/status/100001' }), 'tw:status:100001');
  assert.equal(getStreamItemKey(tw3), 'tw:@gamma|转推|Third historical tweet|Quoted text');

  // Initial hydration must have empty newKeys
  const initial = mergeStreamItems([], [tw1, tw2, tw3], 80);
  assert.equal(initial.items.length, 3);
  assert.deepEqual(JSON.parse(JSON.stringify(initial.newKeys)), []);

  // Subsequent poll: tw2 & tw3 scrolled out of Virtuoso viewport; tw1 refreshed with updated ago/translation; tw4 newly arrived; duplicate tw4 & fallback duplicate collapsed
  const tw1Updated = { ...tw1, ago: '1m', translation: '更新后译文' };
  const tw4 = { kind: 'twitter', handle: '@delta', action: '发推', body: 'Brand new tweet!', ago: '2s', tweetUrl: 'https://x.com/delta/status/100004' };
  const tw4Dup = { ...tw4, ago: '3s', tweetUrl: 'https://twitter.com/delta/status/100004?ref=dup' };
  const twNoUrlA = { kind: 'twitter', handle: '@Epsilon', action: '发推', body: 'Same text no status url', ago: '5s' };
  const twNoUrlB = { kind: 'twitter', handle: '@epsilon', action: '发推', body: 'Same text no status url', ago: '9s' };

  const rolled = mergeStreamItems(initial.items, [tw4, tw4Dup, tw1Updated, twNoUrlA, twNoUrlB], 80);
  assert.deepEqual(
    Array.from(rolled.items, x => getStreamItemKey(x)),
    ['tw:status:100004', 'tw:status:100001', getStreamItemKey(twNoUrlA), 'tw:status:100002', getStreamItemKey(tw3)],
    'Old tweets leaving viewport must be preserved in chronological order and duplicates collapsed'
  );
  assert.equal(rolled.items[1].ago, '1m', 'Mutable ago should refresh from freshItems');
  assert.equal(rolled.items[1].translation, '更新后译文', 'Mutable translation should refresh from freshItems');
  assert.deepEqual(
    JSON.parse(JSON.stringify(rolled.newKeys)),
    ['tw:status:100004', getStreamItemKey(twNoUrlA)],
    'newKeys must accurately exclude previously seen items like tw1'
  );

  // maxLen cap enforcement
  const capped = mergeStreamItems(rolled.items, [{ kind: 'twitter', handle: '@z', action: '发推', body: 'Top', tweetUrl: 'https://x.com/z/status/100009' }], 3);
  assert.equal(capped.items.length, 3);
  assert.equal(getStreamItemKey(capped.items[0]), 'tw:status:100009');

  // Track stream merge & key stability
  const tr1 = { kind: 'track', time: '12:00:01', maker: 'Fox', makerHref: '/sol/address/fox1', dir: 'buy', amount: '2 SOL', symbol: 'WIF', href: '/sol/token/wif', ago: '5s' };
  const tr2 = { kind: 'track', time: '12:00:05', maker: 'Whale', makerHref: '/sol/address/whale1', dir: 'sell', amount: '5 SOL', symbol: 'BONK', href: '/sol/token/bonk', ago: '1s' };
  assert.equal(getStreamItemKey(tr1), 'tr:12:00:01|/sol/address/fox1|buy|2 SOL|WIF|/sol/token/wif');
  const trMerge = mergeStreamItems([tr1], [tr2, { ...tr1, ago: '12s' }], 60);
  assert.equal(trMerge.items.length, 2);
  assert.equal(trMerge.items[1].ago, '12s');
  assert.deepEqual(JSON.parse(JSON.stringify(trMerge.newKeys)), [getStreamItemKey(tr2)]);
});

// 9. GMGN 热门 (/trend) & 最近浏览 (recent localOnly)
check('sidebar.js GMGN trending (/trend) & recent localOnly (DOM + localStorage + zero iframe)', () => {
  const sidebarSrc = fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8');
  assert.ok(sidebarSrc.includes('const frameHeight = base === \'twitter\' ? 3200 : 4800;'), 'Hidden iframe height must be 3200px for twitter and 4800px for others');

  function matchSel(el, sel) {
    return sel.split(',').map(s => s.trim()).filter(Boolean).some(part => {
      let rest = part.trim();
      const tagM = rest.match(/^([a-z0-9]+)/i);
      if (tagM) {
        if (el.tagName.toLowerCase() !== tagM[1].toLowerCase()) return false;
        rest = rest.slice(tagM[0].length);
      }
      while (rest.length) {
        const attrM = rest.match(/^\[([a-zA-Z0-9_-]+)(?:(\*|\$)?="([^"]*)")?\]/);
        if (attrM) {
          const val = el.getAttribute(attrM[1]);
          if (attrM[3] === undefined) { if (val == null) return false; }
          else if (attrM[2] === '*') { if (!String(val || '').includes(attrM[3])) return false; }
          else if (attrM[2] === '$') { if (!String(val || '').endsWith(attrM[3])) return false; }
          else { if (val !== attrM[3]) return false; }
          rest = rest.slice(attrM[0].length);
          continue;
        }
        return false;
      }
      return true;
    });
  }

  function makeEl(tag, opts = {}, ...kids) {
    const attrs = { ...(opts.attrs || {}) };
    const listeners = {};
    const styleObj = {
      ...(opts.style || {}),
      setProperty: (k, v) => { styleObj[k] = v; }
    };
    const el = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      hidden: Boolean(opts.hidden),
      style: styleObj,
      dataset: { ...(opts.dataset || {}) },
      className: opts.className || '',
      classList: { contains: () => false, add: () => {} },
      parentElement: null,
      children: [],
      childNodes: [],
      clientWidth: opts.clientWidth ?? 1200,
      scrollTop: 0,
      scrollHeight: 0,
      get firstElementChild() { return el.children[0] || null; },
      get nextElementSibling() {
        if (!el.parentElement) return null;
        const idx = el.parentElement.children.indexOf(el);
        return idx >= 0 ? (el.parentElement.children[idx + 1] || null) : null;
      },
      get textContent() {
        return opts.text !== undefined
          ? opts.text
          : el.childNodes.map(c => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join('');
      },
      set textContent(v) {
        opts.text = String(v);
        el.children = [];
        el.childNodes = v ? [{ nodeType: 3, nodeValue: String(v) }] : [];
      },
      get innerText() {
        return opts.innerText !== undefined
          ? opts.innerText
          : el.childNodes.map(c => (c.nodeType === 3 ? c.nodeValue : c.innerText)).join(' ');
      },
      getAttribute: k => {
        if (Object.hasOwn(attrs, k)) return attrs[k];
        if (k.startsWith('data-')) {
          const dk = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          if (Object.hasOwn(el.dataset, dk)) return String(el.dataset[dk]);
        }
        return null;
      },
      setAttribute: (k, v) => { attrs[k] = String(v); },
      removeAttribute: k => { delete attrs[k]; },
      hasAttribute: k => Object.hasOwn(attrs, k) || (k === 'hidden' && el.hidden),
      matches: sel => matchSel(el, sel),
      contains: target => {
        let cur = target;
        while (cur) { if (cur === el) return true; cur = cur.parentElement; }
        return false;
      },
      closest: sel => {
        let cur = el;
        while (cur) { if (cur.matches?.(sel)) return cur; cur = cur.parentElement; }
        return null;
      },
      querySelectorAll: sel => {
        const out = [];
        const walk = p => {
          for (const c of p.children) {
            if (c.matches(sel)) out.push(c);
            walk(c);
          }
        };
        walk(el);
        return out;
      },
      querySelector: sel => el.querySelectorAll(sel)[0] || null,
      append: (...nodes) => {
        for (const n of nodes) {
          if (typeof n === 'string') el.childNodes.push({ nodeType: 3, nodeValue: n });
          else if (n) {
            if (n.nodeType === 11) { el.append(...n.children); continue; }
            n.parentElement = el;
            el.children.push(n);
            el.childNodes.push(n);
          }
        }
      },
      insertBefore: (n, ref) => {
        if (!n) return;
        n.parentElement = el;
        const idx = ref ? el.children.indexOf(ref) : -1;
        if (idx >= 0) {
          el.children.splice(idx, 0, n);
          el.childNodes.splice(idx, 0, n);
        } else {
          el.children.push(n);
          el.childNodes.push(n);
        }
      },
      replaceChildren: (...nodes) => {
        el.children = [];
        el.childNodes = [];
        el.append(...nodes);
      },
      remove: () => {
        if (!el.parentElement) return;
        el.parentElement.children = el.parentElement.children.filter(c => c !== el);
        el.parentElement.childNodes = el.parentElement.childNodes.filter(c => c !== el);
        el.parentElement = null;
      },
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); }
    };
    if (tag.toLowerCase() === 'img') {
      let _src = opts.src || attrs.src || '';
      if (_src) {
        el.currentSrc = _src;
        attrs.src = _src;
      }
      el.naturalWidth = opts.width ?? 32;
      el.width = opts.width ?? 32;
      Object.defineProperty(el, 'src', {
        get: () => attrs.src || '',
        set: v => {
          const s = String(v || '');
          attrs.src = s;
          el.currentSrc = s;
        },
        enumerable: true,
        configurable: true
      });
    }
    if (typeof opts.text === 'string' && !kids.length) {
      el.childNodes.push({ nodeType: 3, nodeValue: opts.text });
    }
    for (const k of kids) el.append(k);
    return el;
  }

  const createdTags = [];
  const lsStore = {
    KEY_RECENT_VIEW_TOKENS: JSON.stringify([
      { chain: 'sol', address: 'RecentDom11111111111111111111111111111111' },
      { chain: 'sol', address: 'RecentLs222222222222222222222222222222222' }
    ]),
    search_cache_atom: JSON.stringify([
      {
        token: {
          chain: 'sol',
          address: 'RecentLs222222222222222222222222222222222',
          symbol: 'DOG',
          name: 'Dog Coin',
          logo: 'https://cdn.gmgn.ai/dog.png',
          mcp: 2500000,
          price: 0.0025
        }
      }
    ])
  };

  const headerNav = makeEl('header', {}, makeEl('a', { attrs: { href: '/sol/token/HeaderNoiseToken11111111111111111' } }, 'HEADER_NOISE $99M'));
  const trendContainer = makeEl('div', { attrs: { 'data-testid': 'trend-trending-container' } },
    makeEl('div', { attrs: { 'data-sentry-component': 'ItemView', 'data-recycler-key': 'row1' } },
      makeEl('div', { attrs: { 'data-sentry-component': 'ColumnTokenInfoView' } },
        makeEl('img', { src: 'https://cdn.gmgn.ai/pepe2.png', width: 32 }),
        makeEl('a', { attrs: { href: '/sol/token/TrendToken1111111111111111111111111' } }, 'PEPE2'),
        makeEl('span', {}, '5m')
      ),
      makeEl('div', { attrs: { 'data-sentry-component': 'ColumnPriceView' } }, '$0.00012'),
      makeEl('div', {}, '$420K'),
      makeEl('div', {}, '+18.4%')
    ),
    makeEl('div', { attrs: { 'data-sentry-component': 'ItemView', 'data-recycler-key': 'row2' } },
      makeEl('div', { attrs: { 'data-sentry-component': 'ColumnTokenInfoView' } },
        makeEl('a', { attrs: { href: '/sol/token/TrendToken2222222222222222222222222' } }, 'BEAR'),
        makeEl('span', {}, '12m')
      ),
      makeEl('span', {}, '$0.025'),
      makeEl('span', {}, '市值 $1.5M'),
      makeEl('span', {}, '-12.5%')
    )
  );
  const recentDomList = makeEl('div', { attrs: { 'data-sentry-component': 'RecentViewList' } },
    makeEl('a', { attrs: { 'data-sentry-component': 'ItemBox', href: '/sol/token/RecentDom11111111111111111111111111111111' } },
      makeEl('img', { src: '/static/lpp/pump.png', width: 16 }),
      makeEl('img', { src: 'https://cdn.gmgn.ai/claudi.png', width: 24 }),
      makeEl('span', {}, 'CLAUDI $11.84M\ue041')
    )
  );
  const mainEl = makeEl('main', { clientWidth: 1200 }, trendContainer, recentDomList);
  const bodyEl = makeEl('body', {}, headerNav, mainEl);
  const fakeDoc = {
    body: bodyEl,
    hidden: false,
    defaultView: {
      localStorage: {
        getItem: k => (Object.hasOwn(lsStore, k) ? lsStore[k] : null)
      }
    },
    querySelector: sel => bodyEl.querySelector(sel),
    querySelectorAll: sel => bodyEl.querySelectorAll(sel),
    createElement: tag => {
      createdTags.push(tag.toLowerCase());
      return makeEl(tag);
    },
    createDocumentFragment: () => makeEl('fragment', { dataset: {} })
  };
  fakeDoc.createDocumentFragment = () => ({ nodeType: 11, children: [], append(...n) { this.children.push(...n); } });

  const ctx = {
    location: { pathname: '/sol/token/So11111111111111111111111111111111111111112', origin: 'https://gmgn.ai' },
    document: fakeDoc,
    window: { addEventListener: () => {} },
    localStorage: fakeDoc.defaultView.localStorage,
    sessionStorage: { getItem: () => null, setItem: () => {} },
    setInterval: () => 1,
    clearInterval: () => {},
    URL,
    globalThis: null
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(sidebarSrc, ctx);

  const { FEEDS, readTrending, readRecent } = ctx.xxSidebarHelpers;
  assert.equal(FEEDS.trending.path, '/trend');
  assert.equal(FEEDS.trending.buildUrl('sol'), '/trend?chain=sol');
  assert.equal(FEEDS.trending.buildUrl('bsc'), '/trend?chain=bsc');

  const trendItems = JSON.parse(JSON.stringify(readTrending(fakeDoc)));
  assert.equal(trendItems.length, 2);
  assert.deepEqual(trendItems[0], {
    kind: 'token',
    title: 'PEPE2',
    avatar: 'https://cdn.gmgn.ai/pepe2.png',
    age: '5m',
    mc: '$420K',
    value: '+18.4%',
    pct: '',
    down: false,
    pctDown: false,
    href: '/sol/token/TrendToken1111111111111111111111111'
  });
  assert.equal(trendItems[1].title, 'BEAR');
  assert.equal(trendItems[1].mc, '$1.5M');
  assert.equal(trendItems[1].age, '12m');
  assert.equal(trendItems[1].value, '-12.5%');
  assert.equal(trendItems[1].down, true);

  // Recent feed: localOnly + DOM + localStorage fallback + zero iframe spawned
  assert.equal(FEEDS.recent.localOnly, true);
  const recentItems = JSON.parse(JSON.stringify(readRecent(fakeDoc, 'sol')));
  assert.equal(recentItems.length, 2, 'Should parse DOM recent token and supplement unseen localStorage token without duplicates');
  assert.equal(recentItems[0].title, 'CLAUDI');
  assert.equal(recentItems[0].avatar, 'https://cdn.gmgn.ai/claudi.png', 'Must skip /static/lpp/ badge and pick token logo');
  assert.equal(recentItems[0].mc, '$11.84M');
  assert.equal(recentItems[1].title, 'DOG');
  assert.equal(recentItems[1].avatar, 'https://cdn.gmgn.ai/dog.png');
  assert.equal(recentItems[1].mc, '$2.5M');
  assert.equal(recentItems[1].href, '/sol/token/RecentLs222222222222222222222222222222222');

  // Verify mounting recent feed via xxSidebarSync never creates an iframe
  ctx.xxSidebarSync(true, 'zh', {
    sidebarCols: [{ id: 'c1', tabs: ['recent'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false }]
  });
  assert.equal(createdTags.includes('iframe'), false, 'FEEDS.recent (localOnly) must NEVER create an iframe');
  const renderedCards = mainEl.querySelectorAll('a[data-xxsb-kind="token"]');
  assert.equal(renderedCards.length, 2, 'Sidebar should render both recent tokens locally');
});

// 10. DeBot debot-prefs.js, debot.js helpers (activity classifier & history_bar), and debot-chart.js guards
await checkAsync('DeBot debot-prefs.js, debot.js helpers, debot-chart.js origin/top-frame guard, and popup.js switcher', async () => {
  // (a) debot-prefs.js isolated keys + shared language + navPool/quickNav/navItems
  const debotStore = { mode: 'gmgn', sidebarCols: [{ id: 'gmgn-keep' }] };
  const debotListeners = [];
  const debotLsStore = new Map();
  const debotLs = {
    getItem: k => (debotLsStore.has(k) ? debotLsStore.get(k) : null),
    setItem: (k, v) => { debotLsStore.set(k, String(v)); }
  };
  const prefsCtx = {
    navigator: { language: 'zh-CN' },
    localStorage: debotLs,
    chrome: {
      storage: {
        local: {
          async get(keys) {
            const out = {};
            for (const k of keys) if (k in debotStore) out[k] = structuredClone(debotStore[k]);
            return out;
          },
          async set(obj) {
            const ch = {};
            for (const [k, v] of Object.entries(obj)) {
              ch[k] = { oldValue: debotStore[k], newValue: structuredClone(v) };
              debotStore[k] = structuredClone(v);
            }
            for (const l of debotListeners) l(ch, 'local');
          }
        },
        onChanged: {
          addListener: fn => debotListeners.push(fn),
          removeListener: fn => {
            const i = debotListeners.indexOf(fn);
            if (i >= 0) debotListeners.splice(i, 1);
          }
        }
      }
    },
    globalThis: null
  };
  prefsCtx.globalThis = prefsCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), prefsCtx);
  const dp = prefsCtx.xxDebotPrefs;
  assert.deepEqual(JSON.parse(JSON.stringify(dp.navPool)), ['recent', 'hold', 'fav', 'hot', 'track', 'social', 'ai']);
  assert.deepEqual(JSON.parse(JSON.stringify(dp.feeds)), ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent']);

  let snap;
  await dp.watch((mode, lang, parts, opts) => { snap = { mode, lang, parts, opts }; });
  assert.equal(snap.mode, 'xxyy', 'DeBot must NOT inherit GMGN mode key');
  assert.equal(snap.lang, 'zh');
  assert.deepEqual(Object.keys(snap.parts), ['surface', 'chart', 'dashboard', 'panels', 'sidebar']);
  assert.equal(snap.opts.quickNav, false, 'v1.3.0: quickNav must default to false');
  assert.deepEqual(JSON.parse(JSON.stringify(snap.opts.navItems)), ['recent', 'hold', 'fav', 'hot', 'track', 'social']);
  assert.equal(snap.opts.sidebarCols.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(snap.opts.sidebarCols[0].tabs)), ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent']);
  assert.equal(snap.opts.sidebarCols[0].width, 288);
  assert.equal(snap.opts.sidebarCols[0].cfg, false);
  assert.deepEqual(JSON.parse(JSON.stringify(snap.opts.sidebarCols[0].trFilter)), { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' });

  await dp.addCol();
  assert.equal(snap.opts.sidebarCols.length, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(snap.opts.sidebarCols[1].tabs)), ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent']);
  assert.equal(snap.opts.sidebarCols[1].cfg, false, 'DeBot uniform addCol keeps cfg: false');
  assert.equal(snap.opts.sidebarCols[1].width, 288);
  assert.deepEqual(JSON.parse(JSON.stringify(snap.opts.sidebarCols[1].trFilter)), { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' });

  const dbCols = JSON.parse(JSON.stringify(snap.opts.sidebarCols));
  dbCols[0].width = 433;
  dbCols[0].trFilter = { sides: ['buy', 'transfer_out'], amtOn: true, minAmt: '2.5' };
  dbCols[1].width = 140; // clamp -> 200
  dbCols[1].trFilter = { side: 'bad', minAmt: '-9' };
  await dp.setCols(dbCols);
  assert.equal(snap.opts.sidebarCols[0].width, 433);
  assert.deepEqual(JSON.parse(JSON.stringify(snap.opts.sidebarCols[0].trFilter)), { sides: ['buy', 'transfer_out'], amtOn: true, minAmt: '2.5' });
  assert.equal(snap.opts.sidebarCols[1].width, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(snap.opts.sidebarCols[1].trFilter)), { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' });
  await dp.setCols([{ id: 'c1', tabs: ['monitor'], width: 999 }]);
  assert.equal(snap.opts.sidebarCols[0].width, 620);

  // Verify localStorage fallback persistence without chrome.storage
  const lsOnlyCtx = { navigator: { language: 'zh-CN' }, localStorage: debotLs, globalThis: null };
  lsOnlyCtx.globalThis = lsOnlyCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), lsOnlyCtx);
  let lsSnap;
  await lsOnlyCtx.xxDebotPrefs.watch((m, l, p, opts) => { lsSnap = opts; });
  assert.equal(lsSnap.sidebarCols[0].width, 620, 'DeBot localStorage fallback must restore exact saved column width');

  await dp.mode('native');
  assert.equal(snap.mode, 'native');
  assert.equal(debotStore.debot_mode, 'native');
  assert.equal(debotStore.mode, 'gmgn', 'GMGN mode key must stay untouched');

  await dp.mode('xxyy');
  await dp.part('dashboard', 'native');
  assert.equal(snap.mode, 'mixed');
  assert.equal(snap.parts.dashboard, 'native');

  await dp.opt('quickNav', true);
  await dp.opt('forceDark', true);
  assert.equal(snap.opts.quickNav, true);
  assert.equal(snap.opts.forceDark, true);

  await dp.setNavItems(['recent', 'ai', 'invalid_ignored', 'recent']);
  assert.deepEqual(JSON.parse(JSON.stringify(snap.opts.navItems)), ['recent', 'ai']);

  await dp.lang('en');
  assert.equal(snap.lang, 'en');
  assert.equal(debotStore.language, 'en');

  await dp.reset();
  assert.equal(snap.mode, 'xxyy');
  assert.equal(snap.parts.dashboard, 'xxyy');
  assert.equal(snap.opts.quickNav, false, 'v1.3.0: reset restores quickNav false');
  assert.equal(snap.opts.forceDark, false);
  assert.equal(snap.opts.chartDensity, true);
  assert.deepEqual(JSON.parse(JSON.stringify(snap.opts.navItems)), ['recent', 'hold', 'fav', 'hot', 'track', 'social']);

  // (b) debot.js helpers: classifyActivityRow, isDeBotDarkPage, readDeBotRecentHistory
  const debotCtx = {
    location: { hostname: 'localhost', pathname: '/' },
    document: { documentElement: { dataset: { theme: 'dark' }, getAttribute: () => 'dark', classList: { contains: () => false } } },
    globalThis: null
  };
  debotCtx.globalThis = debotCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot.js'), 'utf8'), debotCtx);
  const { classifyActivityRow, isDeBotDarkPage, readDeBotRecentHistory } = debotCtx.xxDebotHelpers;

  const makeRow = (chipText, cell2Text, color = '') => {
    const chip = chipText !== null ? { textContent: chipText, style: { color }, querySelector: () => null } : null;
    const cell2 = { textContent: cell2Text, style: { color } };
    return {
      cells: [{ textContent: '1s' }, cell2],
      querySelector: sel => (sel === '.MuiChip-root' ? chip : null),
      querySelectorAll: sel => (sel === 'td' ? [{ textContent: '1s' }, cell2] : [])
    };
  };
  assert.equal(classifyActivityRow(makeRow('买入', '买入')), 'buy');
  assert.equal(classifyActivityRow(makeRow('Buy', 'Buy')), 'buy');
  assert.equal(classifyActivityRow(makeRow(null, 'bought')), 'buy');
  assert.equal(classifyActivityRow(makeRow('卖出', '卖出')), 'sell');
  assert.equal(classifyActivityRow(makeRow('Sell', 'Sell')), 'sell');
  assert.equal(classifyActivityRow(makeRow(null, 'sold')), 'sell');
  assert.equal(classifyActivityRow(makeRow('Transfer', 'Transfer')), '');
  assert.equal(classifyActivityRow(makeRow('', '', 'rgb(0, 179, 134)')), 'buy');
  assert.equal(classifyActivityRow(makeRow('', '', 'rgb(240, 58, 85)')), 'sell');

  assert.equal(isDeBotDarkPage(false), true);
  assert.equal(isDeBotDarkPage(true), true);
  debotCtx.document.documentElement.dataset.theme = 'light';
  assert.equal(isDeBotDarkPage(false), false);
  assert.equal(isDeBotDarkPage(true), true);

  const mockDebotLs = {
    getItem: k => (k === 'history_bar' ? JSON.stringify([
      { chain: 'sol', address: 'So11111111111111111111111111111111111111112', symbol: 'BIGMEME', name: 'Big Meme', logo: 'https://cdn.debot.ai/big.png', price: 0.0005, total_supply: 1e16, decimals: 6, creation_timestamp: 1700000000 },
      { chain: 'elysium', address: '0xcd82e34c5a49cdaae09497828ddb843d89086ab8', symbol: 'ELYS', logo: 'data:image/png;base64,123', price: 0.00042, total_supply: 1000000000, decimals: 6 },
      { chain: 'sol', address: 'So11111111111111111111111111111111111111112', symbol: 'DUP', price: 1, total_supply: 100 }
    ]) : null)
  };
  const recentHist = readDeBotRecentHistory(mockDebotLs, '/token/elysium/100001_0xcd82e34c5a49cdaae09497828ddb843d89086ab8');
  assert.equal(recentHist.length, 2, 'Duplicate chain:address should be deduplicated');
  assert.equal(recentHist[0].mc, '$5M', 'Raw supply > 1e15 must be scaled by 10^decimals before MC calculation');
  assert.equal(recentHist[0].href, '/token/sol/100001_So11111111111111111111111111111111111111112');
  assert.equal(recentHist[1].mc, '$420K');
  assert.equal(recentHist[1].logo, '', 'data: URLs should be filtered');

  // (c) debot-chart.js top-frame debot.ai origin guard check
  function runChartGuard({ hostname, isTop }) {
    let observed = 0;
    let listeners = 0;
    const win = {
      addEventListener: () => { listeners++; }
    };
    const chartCtx = {
      window: win,
      top: isTop ? win : { other: true },
      location: { hostname, href: `https://${hostname}/token/sol/abc` },
      document: {
        documentElement: { dataset: {}, removeAttribute: () => {}, setAttribute: () => {} },
        visibilityState: 'visible',
        querySelectorAll: () => []
      },
      MutationObserver: class { observe() { observed++; } disconnect() {} },
      setInterval: () => 1,
      clearInterval: () => {},
      URL,
      globalThis: null
    };
    chartCtx.globalThis = chartCtx;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-chart.js'), 'utf8'), chartCtx);
    return { observed, listeners };
  }
  assert.deepEqual(runChartGuard({ hostname: 'debot.ai', isTop: false }), { observed: 0, listeners: 0 }, 'debot-chart.js must exit in non-top iframe');
  assert.deepEqual(runChartGuard({ hostname: 'gmgn.ai', isTop: true }), { observed: 0, listeners: 0 }, 'debot-chart.js must exit on non-debot.ai host');
  const activeGuard = runChartGuard({ hostname: 'app.debot.ai', isTop: true });
  assert.ok(activeGuard.observed === 1 && activeGuard.listeners >= 2, 'debot-chart.js must activate on top-frame *.debot.ai');

  // (d) popup.js GMGN | DeBot switcher & controls
  const popupStore = {};
  const popupListeners = [];
  const domById = new Map();
  function unregisterTree(node) {
    if (!node) return;
    if (node.id && domById.get(node.id) === node) domById.delete(node.id);
    for (const c of node.children || []) unregisterTree(c);
  }
  function registerTree(node) {
    if (!node) return;
    if (node.id) domById.set(node.id, node);
    for (const c of node.children || []) registerTree(c);
  }
  function mkPopEl(tag = 'div', id = '') {
    const attrs = {};
    const el = {
      tagName: tag.toUpperCase(),
      id,
      className: '',
      type: '',
      disabled: false,
      dataset: {},
      children: [],
      _text: '',
      get textContent() { return el._text; },
      set textContent(v) {
        el._text = String(v);
        if (v === '') {
          for (const c of el.children) unregisterTree(c);
          el.children = [];
        }
      },
      setAttribute: (k, v) => { attrs[k] = String(v); },
      getAttribute: k => (Object.hasOwn(attrs, k) ? attrs[k] : null),
      append: (...nodes) => {
        for (const n of nodes) {
          if (!n) continue;
          el.children.push(n);
          registerTree(n);
        }
      },
      onclick: null
    };
    if (id) domById.set(id, el);
    return el;
  }
  for (const id of ['site-switch', 'site-gmgn', 'site-debot', 'site-basedbot', 'site-ave', 'language', 'label', 'xxyy', 'original', 'detail', 'modules', 'tip', 'reset', 'version']) {
    mkPopEl(id.startsWith('site-') && id !== 'site-switch' ? 'button' : 'div', id);
  }
  const popDoc = {
    documentElement: { lang: 'en' },
    getElementById: id => domById.get(id) || null,
    createElement: tag => mkPopEl(tag)
  };
  const popCtx = {
    navigator: { language: 'zh-CN' },
    document: popDoc,
    chrome: {
      runtime: { getManifest: () => ({ version: '1.4.2' }) },
      storage: {
        local: {
          async get(keys) {
            const out = {};
            for (const k of keys) if (k in popupStore) out[k] = structuredClone(popupStore[k]);
            return out;
          },
          async set(obj) {
            const ch = {};
            for (const [k, v] of Object.entries(obj)) {
              ch[k] = { oldValue: popupStore[k], newValue: structuredClone(v) };
              popupStore[k] = structuredClone(v);
            }
            for (const l of popupListeners) l(ch, 'local');
          }
        },
        onChanged: {
          addListener: fn => popupListeners.push(fn),
          removeListener: fn => {
            const i = popupListeners.indexOf(fn);
            if (i >= 0) popupListeners.splice(i, 1);
          }
        }
      }
    },
    globalThis: null
  };
  popCtx.globalThis = popCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), popCtx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), popCtx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'basedbot-prefs.js'), 'utf8'), popCtx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave-prefs.js'), 'utf8'), popCtx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'popup.js'), 'utf8'), popCtx);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(domById.get('version').textContent, 'v1.4.2');
  assert.equal(domById.get('site-gmgn').getAttribute('aria-selected'), 'true');
  const gmgnAddBtn = domById.get('addCol');
  assert.ok(gmgnAddBtn, 'GMGN popup tab must render + Add column button');

  domById.get('site-debot').onclick();
  assert.equal(domById.get('site-debot').getAttribute('aria-selected'), 'true');
  assert.equal(popupStore.popup_site, 'debot');
  assert.equal(domById.get('original').textContent, 'DeBot 原版');
  const debotAddBtn = domById.get('addCol');
  assert.ok(debotAddBtn && debotAddBtn !== gmgnAddBtn, 'DeBot popup tab must swap out GMGN addCol for DeBot addCol');
  assert.ok(domById.get('modules').children.length === 6, 'DeBot popup tab must render 5 part blocks (incl. sidebar) + quick nav block');
  await debotAddBtn.onclick();
  assert.equal(popupStore.debot_sidebarCols.length, 2, 'Clicking DeBot popup addCol must add a DeBot sidebar column');

  domById.get('site-basedbot').onclick();
  assert.equal(domById.get('site-basedbot').getAttribute('aria-selected'), 'true');
  assert.equal(popupStore.popup_site, 'basedbot');
  assert.equal(domById.get('original').textContent, 'BasedBot 原版');
  const bbAddBtn = domById.get('addCol');
  assert.ok(bbAddBtn && bbAddBtn !== debotAddBtn, 'BasedBot popup tab must render BasedBot addCol');
  assert.equal(domById.get('modules').children.length, 6, 'BasedBot popup tab must render 5 part blocks + quickNav');
  await bbAddBtn.onclick();
  assert.equal(popupStore.basedbot_sidebarCols.length, 2, 'Clicking BasedBot popup addCol must add a BasedBot sidebar column');

  domById.get('site-ave').onclick();
  assert.equal(domById.get('site-ave').getAttribute('aria-selected'), 'true');
  assert.equal(popupStore.popup_site, 'ave');
  assert.equal(domById.get('original').textContent, 'Ave 原版');
  const avAddBtn = domById.get('addCol');
  assert.ok(avAddBtn && avAddBtn !== bbAddBtn, 'Ave popup tab must render Ave addCol');
  assert.equal(domById.get('modules').children.length, 6, 'Ave popup tab must render 5 part blocks + quickNav');
  await avAddBtn.onclick();
  assert.equal(popupStore.ave_sidebarCols.length, 2, 'Clicking Ave popup addCol must add an Ave sidebar column');
});

// 11. Backup Integrity & Clean Workspace (all 6 .bak-* files untouched when present + zero stray files)
check('Local .bak-* backup files (when present) match original SHA-256 digests, and workspace has zero stray files', () => {
  const expectedBackups = {
    'contract.js.bak-123544': '818290fce1450b7f636d6caa32ab920c6776eb695dd22498ec02a6fc27388303',
    'dashboard.js.bak-122919': '7e6e674f4d831b494b74837d8998c51cbbedd71749f517c600278e2273108b54',
    'dashboard.js.bak2-123544': '138b7e4984bc0315d1c5ccf437066ecbffebf2b738a6e5878370993510319f15',
    'labels.js.bak-165320': 'ab12f88082d5009382d8b75bc17032154b33353107985d8fae453df12f4798ae',
    'sidebar.js.bak-170924': 'ee633960ce8d67311bac66299be73714bad220b59a722bed632b2993f515ea5e',
    'wallet.css.bak-165320': '949440c053997cc1d2e44cbcd65bdc7ff0f875528edb0d2d6e4d495d73ffd980'
  };
  for (const [name, expectedHash] of Object.entries(expectedBackups)) {
    const full = path.join(ROOT, name);
    if (!fs.existsSync(full)) continue;
    const actualHash = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
    assert.equal(actualHash, expectedHash, `Backup file modified: ${name}`);
  }
  const allowedEntries = new Set([
    '.git', '.gitattributes', '.gitignore', '.github', 'dist', 'LICENSE', 'README.md', 'tests',
    'Inter-LICENSE.txt',
    'chart.js', 'contract.js', 'dashboard.js', 'debot-chart.js', 'debot-prefs.js', 'debot-sidebar.js', 'debot-tap.js',
    'debot.js', 'gmgn-tap.js', 'labels.js', 'monitor-list.js', 'popup.js', 'prefs.js', 'sidebar.js',
    'subview-contract.js', 'subviews.js', 'ui.js', 'wallet.js',
    'basedbot-chart.js', 'basedbot-prefs.js', 'basedbot-sidebar.js', 'basedbot-tap.js', 'basedbot.js',
    'ave-chart.js', 'ave-prefs.js', 'ave-sidebar.js', 'ave-tap.js', 'ave.js',
    'dashboard.css', 'debot-sidebar.css', 'debot.css', 'basedbot-sidebar.css', 'basedbot.css',
    'ave-sidebar.css', 'ave.css', 'font-faces.css', 'popup.css',
    'reference.css', 'sidebar.css', 'subview-reference.css', 'subviews.css', 'theme.css',
    'wallet-reference.css', 'wallet.css',
    'manifest.json', 'popup.html', 'icons',
    ...Object.keys(expectedBackups)
  ]);
  const actualEntries = fs.readdirSync(ROOT).filter(f => f !== '.DS_Store');
  for (const entry of actualEntries) {
    assert.ok(allowedEntries.has(entry), `Unexpected stray file/dir in workspace: ${entry}`);
  }
});

// Shared lightweight DOM factory for v1.2.0 interactive sidebar & UI checks
function createTestDomEnv({ pathname = '/sol/token/So11111111111111111111111111111111111111112', search = '', origin = 'https://gmgn.ai', hostname = 'gmgn.ai' } = {}) {
  const winListeners = {};
  const ss = new Map();
  const ls = new Map();

  function matchSimpleToken(el, token) {
    if (!el || el.nodeType !== 1) return false;
    if (token === '*') return true;
    let rest = token.trim();
    const tagM = rest.match(/^([a-z0-9]+)/i);
    if (tagM) {
      if (el.tagName.toLowerCase() !== tagM[1].toLowerCase()) return false;
      rest = rest.slice(tagM[0].length);
    }
    while (rest.length) {
      if (rest.startsWith(':scope')) { rest = rest.slice(6); continue; }
      if (rest.startsWith(':first-child')) {
        if (!el.parentElement || el.parentElement.children[0] !== el) return false;
        rest = rest.slice(12);
        continue;
      }
      if (rest.startsWith(':last-child')) {
        const ch = el.parentElement?.children || [];
        if (!el.parentElement || ch[ch.length - 1] !== el) return false;
        rest = rest.slice(11);
        continue;
      }
      const nthM = rest.match(/^:nth-child\((\d+)\)/);
      if (nthM) {
        const idx = Number(nthM[1]) - 1;
        if (!el.parentElement || el.parentElement.children[idx] !== el) return false;
        rest = rest.slice(nthM[0].length);
        continue;
      }
      const idM = rest.match(/^#([a-zA-Z0-9_-]+)/);
      if (idM) {
        if (el.id !== idM[1]) return false;
        rest = rest.slice(idM[0].length);
        continue;
      }
      if (rest.startsWith(':not(')) {
        let depth = 0;
        let end = -1;
        for (let i = 4; i < rest.length; i++) {
          if (rest[i] === '(') depth++;
          else if (rest[i] === ')') { depth--; if (depth === 0) { end = i; break; } }
        }
        if (end < 0) return false;
        const inner = rest.slice(5, end);
        if (matchSel(el, inner)) return false;
        rest = rest.slice(end + 1);
        continue;
      }
      const clsM = rest.match(/^\.([a-zA-Z0-9_-]+)/);
      if (clsM) {
        if (!el.classList.contains(clsM[1])) return false;
        rest = rest.slice(clsM[0].length);
        continue;
      }
      const attrM = rest.match(/^\[([a-zA-Z0-9_-]+)(?:(\*|\$|\^)?=(?:"([^"]*)"|'([^']*)'|([^\]"'\s]+)))?\]/);
      if (attrM) {
        const val = el.getAttribute(attrM[1]);
        const want = attrM[3] ?? attrM[4] ?? attrM[5];
        if (want === undefined) { if (val == null) return false; }
        else if (attrM[2] === '*') { if (!String(val || '').includes(want)) return false; }
        else if (attrM[2] === '$') { if (!String(val || '').endsWith(want)) return false; }
        else if (attrM[2] === '^') { if (val == null || !String(val).startsWith(want)) return false; }
        else { if (val !== want) return false; }
        rest = rest.slice(attrM[0].length);
        continue;
      }
      return false;
    }
    return true;
  }

  function splitTopLevel(s, isSep) {
    const out = [];
    let depth = 0;
    let quote = '';
    let cur = '';
    for (const ch of s) {
      if (quote) { cur += ch; if (ch === quote) quote = ''; continue; }
      if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
      if (ch === '[' || ch === '(') depth++;
      else if (ch === ']' || ch === ')') depth--;
      if (depth === 0 && isSep(ch)) {
        if (cur.trim()) out.push(cur.trim());
        if (ch === '>') out.push('>');
        cur = '';
        continue;
      }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function matchComplexSelector(el, selPart) {
    const tokens = splitTopLevel(selPart, ch => ch === ' ' || ch === '\n' || ch === '\t' || ch === '>');
    if (!tokens.length) return false;
    let cur = el;
    let i = tokens.length - 1;
    if (!matchSimpleToken(cur, tokens[i])) return false;
    i--;
    while (i >= 0) {
      if (tokens[i] === '>') {
        i--;
        cur = cur.parentElement;
        if (!cur || !matchSimpleToken(cur, tokens[i])) return false;
        i--;
      } else {
        let p = cur.parentElement;
        while (p && !matchSimpleToken(p, tokens[i])) p = p.parentElement;
        if (!p) return false;
        cur = p;
        i--;
      }
    }
    return true;
  }

  function matchSel(el, rawSel) {
    return splitTopLevel(rawSel, ch => ch === ',').some(part => matchComplexSelector(el, part));
  }

  function makeEl(tag, opts = {}, ...kids) {
    const attrs = { ...(opts.attrs || {}) };
    const classes = new Set(opts.classes || (opts.className ? opts.className.split(/\s+/).filter(Boolean) : []));
    const listeners = {};
    const styleObj = {
      ...(opts.style || {}),
      setProperty: (k, v) => { styleObj[k] = String(v); },
      getPropertyValue: k => styleObj[k] || ''
    };
    const datasetProxy = new Proxy(opts.dataset || {}, {
      set(target, prop, value) {
        target[prop] = String(value);
        const attrName = 'data-' + String(prop).replace(/[A-Z]/g, m => '-' + m.toLowerCase());
        attrs[attrName] = String(value);
        return true;
      },
      deleteProperty(target, prop) {
        delete target[prop];
        const attrName = 'data-' + String(prop).replace(/[A-Z]/g, m => '-' + m.toLowerCase());
        delete attrs[attrName];
        return true;
      }
    });
    for (const [dk, dv] of Object.entries(opts.dataset || {})) {
      const attrName = 'data-' + dk.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
      attrs[attrName] = String(dv);
    }
    const el = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      id: attrs.id || opts.id || '',
      hidden: Boolean(opts.hidden),
      disabled: Boolean(opts.disabled),
      tabIndex: 0,
      value: opts.value || '',
      style: styleObj,
      dataset: datasetProxy,
      attrs,
      get className() { return [...classes].join(' '); },
      set className(v) {
        classes.clear();
        for (const c of String(v || '').split(/\s+/).filter(Boolean)) classes.add(c);
      },
      classList: {
        contains: c => classes.has(c),
        add: (...cs) => { for (const c of cs) classes.add(c); },
        remove: (...cs) => { for (const c of cs) classes.delete(c); }
      },
      parentElement: null,
      children: [],
      childNodes: [],
      clientWidth: opts.clientWidth ?? 1200,
      scrollTop: 0,
      scrollHeight: opts.scrollHeight ?? 200,
      get firstChild() { return el.childNodes[0] || null; },
      get firstElementChild() { return el.children[0] || null; },
      get nextSibling() {
        if (!el.parentElement) return null;
        const i = el.parentElement.childNodes.indexOf(el);
        return i >= 0 ? (el.parentElement.childNodes[i + 1] || null) : null;
      },
      get nextElementSibling() {
        if (!el.parentElement) return null;
        const i = el.parentElement.children.indexOf(el);
        return i >= 0 ? (el.parentElement.children[i + 1] || null) : null;
      },
      get isConnected() {
        let p = el;
        while (p) { if (p === bodyEl || p === htmlEl) return true; p = p.parentElement; }
        return false;
      },
      get textContent() {
        if (opts.text !== undefined) return opts.text;
        return el.childNodes.map(c => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join('');
      },
      set textContent(v) {
        opts.text = String(v);
        el.children = [];
        el.childNodes = v ? [{ nodeType: 3, nodeValue: String(v) }] : [];
      },
      get innerText() {
        if (opts.innerText !== undefined) return opts.innerText;
        return el.childNodes.map(c => (c.nodeType === 3 ? c.nodeValue : c.innerText)).join(' ');
      },
      getBoundingClientRect: () => ({ width: opts.rectWidth ?? 288, height: opts.rectHeight ?? 600 }),
      getAttribute: k => {
        if (k === 'class') return el.className;
        if (Object.hasOwn(attrs, k)) return attrs[k];
        if (k.startsWith('data-')) {
          const dk = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          if (Object.hasOwn(el.dataset, dk)) return String(el.dataset[dk]);
        }
        return null;
      },
      setAttribute: (k, v) => {
        attrs[k] = String(v);
        if (k === 'id') el.id = String(v);
        if (k.startsWith('data-')) {
          const dk = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          el.dataset[dk] = String(v);
        }
      },
      removeAttribute: k => {
        delete attrs[k];
        if (k.startsWith('data-')) {
          const dk = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          delete el.dataset[dk];
        }
      },
      hasAttribute: k => Object.hasOwn(attrs, k) || (k === 'hidden' && el.hidden),
      matches: sel => matchSel(el, sel),
      contains: target => {
        let cur = target;
        while (cur) { if (cur === el) return true; cur = cur.parentElement; }
        return false;
      },
      closest: sel => {
        let cur = el;
        while (cur) { if (cur.matches?.(sel)) return cur; cur = cur.parentElement; }
        return null;
      },
      querySelectorAll: sel => {
        const out = [];
        const walk = p => {
          for (const c of p.children) {
            if (c.matches(sel)) out.push(c);
            walk(c);
          }
        };
        walk(el);
        return out;
      },
      querySelector: sel => el.querySelectorAll(sel)[0] || null,
      append: (...nodes) => {
        for (const n of nodes) {
          if (typeof n === 'string') el.childNodes.push({ nodeType: 3, nodeValue: n });
          else if (n) {
            if (n.nodeType === 11) { el.append(...n.children); continue; }
            if (n.parentElement) n.remove();
            n.parentElement = el;
            el.children.push(n);
            el.childNodes.push(n);
          }
        }
      },
      prepend: (...nodes) => {
        const first = el.firstChild;
        for (const n of nodes) el.insertBefore(typeof n === 'string' ? { nodeType: 3, nodeValue: n } : n, first);
      },
      insertBefore: (n, ref) => {
        if (!n) return;
        if (n.nodeType === 11) { for (const fc of [...n.children]) el.insertBefore(fc, ref); return n; }
        if (n.nodeType === 3) {
          const idx = ref ? el.childNodes.indexOf(ref) : -1;
          if (idx >= 0) el.childNodes.splice(idx, 0, n);
          else el.childNodes.push(n);
          return n;
        }
        if (n.parentElement) n.remove();
        n.parentElement = el;
        const idx = ref ? el.children.indexOf(ref) : -1;
        if (idx >= 0) {
          el.children.splice(idx, 0, n);
          const cIdx = el.childNodes.indexOf(ref);
          el.childNodes.splice(cIdx >= 0 ? cIdx : el.childNodes.length, 0, n);
        } else {
          el.children.push(n);
          el.childNodes.push(n);
        }
        return n;
      },
      insertAdjacentElement: (pos, newEl) => {
        if (pos === 'afterend' && el.parentElement) return el.parentElement.insertBefore(newEl, el.nextSibling);
        if (pos === 'beforeend') { el.append(newEl); return newEl; }
        return null;
      },
      replaceChildren: (...nodes) => {
        for (const c of el.children) c.parentElement = null;
        el.children = [];
        el.childNodes = [];
        el.append(...nodes);
      },
      remove: () => {
        if (!el.parentElement) return;
        el.parentElement.children = el.parentElement.children.filter(c => c !== el);
        el.parentElement.childNodes = el.parentElement.childNodes.filter(c => c !== el);
        el.parentElement = null;
      },
      addEventListener: (ev, fn) => { (listeners[ev] ||= []).push(fn); },
      removeEventListener: (ev, fn) => {
        if (listeners[ev]) listeners[ev] = listeners[ev].filter(f => f !== fn);
      },
      dispatchEvent: ev => {
        const eventObj = typeof ev === 'string' ? { type: ev, target: el, isTrusted: true } : ev;
        for (const fn of [...(listeners[eventObj.type] || [])]) fn(eventObj);
        return true;
      },
      click: () => el.dispatchEvent({ type: 'click', target: el, isTrusted: true, stopPropagation() {}, preventDefault() {} }),
      setPointerCapture: () => {},
      releasePointerCapture: () => {},
      scrollTo: () => {}
    };
    if (tag.toLowerCase() === 'img') {
      let _src = opts.src || attrs.src || '';
      if (_src) {
        el.currentSrc = _src;
        attrs.src = _src;
      }
      el.naturalWidth = opts.width ?? 32;
      el.width = opts.width ?? 32;
      Object.defineProperty(el, 'src', {
        get: () => attrs.src || '',
        set: v => {
          const s = String(v || '');
          attrs.src = s;
          el.currentSrc = s;
        },
        enumerable: true,
        configurable: true
      });
    }
    if (typeof opts.text === 'string' && !kids.length) {
      el.childNodes.push({ nodeType: 3, nodeValue: opts.text });
    }
    for (const k of kids) el.append(k);
    return el;
  }

  const htmlEl = makeEl('html');
  const bodyEl = makeEl('body');
  htmlEl.append(bodyEl);
  const localStorageObj = {
    getItem: k => (ls.has(k) ? ls.get(k) : null),
    setItem: (k, v) => { ls.set(k, String(v)); },
    removeItem: k => { ls.delete(k); }
  };
  const locationObj = { pathname, search, origin, hostname, href: origin + pathname + search };
  const win = {
    location: locationObj,
    localStorage: localStorageObj,
    innerWidth: 1440,
    innerHeight: 900,
    getComputedStyle: el => el?.style || {},
    addEventListener: (ev, fn) => { (winListeners[ev] ||= []).push(fn); },
    removeEventListener: (ev, fn) => {
      if (winListeners[ev]) winListeners[ev] = winListeners[ev].filter(f => f !== fn);
    },
    dispatchEvent: ev => {
      for (const fn of [...(winListeners[ev.type] || [])]) fn(ev);
    }
  };
  const doc = {
    hidden: false,
    documentElement: htmlEl,
    body: bodyEl,
    activeElement: null,
    defaultView: win,
    querySelector: sel => (htmlEl.matches(sel) ? htmlEl : htmlEl.querySelector(sel)),
    querySelectorAll: sel => (htmlEl.matches(sel) ? [htmlEl, ...htmlEl.querySelectorAll(sel)] : htmlEl.querySelectorAll(sel)),
    getElementById: id => htmlEl.querySelector('#' + id),
    createElement: tag => makeEl(tag),
    createDocumentFragment: () => ({ nodeType: 11, children: [], append(...n) { this.children.push(...n); } }),
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  win.document = doc;
  const ctx = {
    window: win,
    top: win,
    getComputedStyle: win.getComputedStyle,
    location: locationObj,
    document: doc,
    localStorage: localStorageObj,
    sessionStorage: {
      getItem: k => (ss.has(k) ? ss.get(k) : null),
      setItem: (k, v) => { ss.set(k, String(v)); },
      removeItem: k => { ss.delete(k); }
    },
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout,
    clearTimeout,
    URL,
    URLSearchParams,
    CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init?.detail; } },
    globalThis: null
  };
  ctx.globalThis = ctx;
  return { ctx, doc, bodyEl, htmlEl, win, ls, ss, makeEl };
}

// 12. GMGN v1.2.0 sidebar features: drag-resizer, Track buy/sell + native chain-unit filter, MonitorTokenWallets aggregation, Recent 24h %
await checkAsync('GMGN sidebar.js v1.2.0 resizer, 追踪 filter, MonitorTokenWallets aggregation, and 最近浏览 24h %', async () => {
  const { ctx, doc, bodyEl, win, ls, makeEl } = createTestDomEnv({ pathname: '/sol/token/So11111111111111111111111111111111111111112' });
  const store = {
    sidebarCols: [
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, trFilter: { side: 'all', minAmt: '' } },
      { id: 'c2', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false, trFilter: { side: 'all', minAmt: '' } }
    ],
    sidebarColsVer: 3
  };
  const listeners = [];
  ctx.navigator = { language: 'zh-CN' };
  ctx.chrome = {
    storage: {
      local: {
        async get(keys) { const out = {}; for (const k of keys) if (k in store) out[k] = structuredClone(store[k]); return out; },
        async set(obj) {
          const ch = {};
          for (const [k, v] of Object.entries(obj)) { ch[k] = { oldValue: store[k], newValue: structuredClone(v) }; store[k] = structuredClone(v); }
          for (const l of listeners) l(ch, 'local');
        }
      },
      onChanged: { addListener: fn => listeners.push(fn), removeListener: fn => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); } }
    }
  };

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
  const h = ctx.xxSidebarHelpers;

  // Pure helpers: clampColWidth, detectChainNativeUnit, parseTrackSide, parseTrackNativeAmount, filterTrackItems
  assert.equal(h.clampColWidth(150), 200);
  assert.equal(h.clampColWidth(415), 415);
  assert.equal(h.clampColWidth(900), 620);
  assert.equal(h.clampColWidth(null), 288);

  assert.equal(h.detectChainNativeUnit('/sol/token/abc', ''), 'SOL');
  assert.equal(h.detectChainNativeUnit('/bsc/token/0x1', ''), 'BNB');
  assert.equal(h.detectChainNativeUnit('/eth/token/0x1', ''), 'ETH');
  assert.equal(h.detectChainNativeUnit('/base/token/0x1', ''), 'ETH');
  assert.equal(h.detectChainNativeUnit('/elysium/token/0x1', ''), 'LAVA');

  assert.equal(h.parseTrackSide({ dir: 'buy' }), 'buy');
  assert.equal(h.parseTrackSide('卖出 (减仓)'), 'sell');
  assert.deepEqual(JSON.parse(JSON.stringify(h.parseTrackNativeAmount('2.5 SOL', 'SOL'))), { value: 2.5, unit: 'SOL' });
  assert.deepEqual(JSON.parse(JSON.stringify(h.parseTrackNativeAmount('1.5 ETH', 'BASE'))), { value: 1.5, unit: 'ETH' });
  assert.equal(h.parseTrackNativeAmount('$1,200', 'SOL'), null, 'USD values must be rejected by native chain-unit filter');
  assert.equal(h.parseTrackNativeAmount('500 USDC', 'SOL'), null, 'Stablecoins must be rejected');
  assert.equal(h.parseTrackNativeAmount('2.5 BNB', 'SOL'), null, 'Mismatched chain native unit must be rejected');
  assert.equal(h.parseTrackNativeAmount('5', 'SOL'), null, 'Unitless number must be rejected');

  const rawTrack = [
    { kind: 'track', time: '12:00:01', maker: 'Alpha', makerHref: '/sol/address/a1', dir: 'buy', amount: '2.5 SOL', symbol: 'WIF', href: '/sol/token/wif' },
    { kind: 'track', time: '12:00:02', maker: 'Beta', makerHref: '/sol/address/b2', dir: 'buy', amount: '0.4 SOL', symbol: 'BONK', href: '/sol/token/bonk' },
    { kind: 'track', time: '12:00:03', maker: 'Gamma', makerHref: '/sol/address/g3', dir: 'sell', amount: '5.0 SOL', symbol: 'POP', href: '/sol/token/pop' },
    { kind: 'track', time: '12:00:04', maker: 'UsdOnly', makerHref: '/sol/address/u4', dir: 'buy', amount: '$9,000', symbol: 'MEW', href: '/sol/token/mew' }
  ];
  const filteredBuy1 = h.filterTrackItems(rawTrack, { side: 'buy', minAmt: '1' }, 'SOL');
  assert.equal(filteredBuy1.length, 1);
  assert.equal(filteredBuy1[0].maker, 'Alpha');
  assert.equal(h.filterTrackItems(rawTrack, { side: 'sell', minAmt: '2' }, 'SOL')[0].maker, 'Gamma');
  assert.equal(h.filterTrackItems(rawTrack, { side: 'all', minAmt: '' }, 'SOL').length, 4, 'Loosening filter must restore all buffered items');

  // MonitorTokenWallets aggregation inside readMonitor (while preserving Test 5 no-wallets omission)
  ctx.xxWalletRemarks.ingestMap({ SmartWallet111111111111111111111111111: { mark: '聪明钱1号', color: '#25ad75' } });
  const monDoc = {
    querySelectorAll: sel => {
      if (!sel.includes('MonitorTokenCard')) return [];
      const td1 = makeEl('td', {},
        makeEl('div', { attrs: { 'data-sentry-component': 'UserAvatar' } }, makeEl('img', { src: 'https://cdn.gmgn.ai/w1.png', width: 20 })),
        makeEl('a', { attrs: { href: '/sol/address/SmartWallet111111111111111111111111111' } }, makeEl('p', {}, makeEl('span', { style: { color: '#f2c366' }, text: 'Smart...' })))
      );
      const td2 = makeEl('td', { text: '$154' });
      const td3 = makeEl('td', {}, makeEl('span', { attrs: { 'data-sentry-component': 'ColumnBuySell' }, text: '1 / 0' }));
      const td4 = makeEl('td', {}, makeEl('span', { attrs: { 'data-sentry-component': 'MonitorInflowText' }, text: '$+127.5' }));
      const td5 = makeEl('td', {}, makeEl('span', { text: '30m' }), makeEl('span', { text: '建仓' }));
      const tr = makeEl('tr', {}, td1, td2, td3, td4, td5);
      const tbody = makeEl('tbody', {}, tr);
      const tbl = makeEl('table', { classes: ['MonitorTokenWallets_table__qd6Hk'] }, tbody);
      const walletsBox = makeEl('div', { attrs: { 'data-sentry-component': 'MonitorTokenWallets' } }, tbl);
      const card = makeEl('div', { attrs: { 'data-sentry-component': 'MonitorTokenCard' } },
        makeEl('a', { attrs: { href: '/sol/token/AggToken111' } }, makeEl('img', { src: 'https://cdn.gmgn.ai/agg.png', width: 32 }), makeEl('span', { text: 'AGG' })),
        makeEl('span', { text: '24h 追踪净流入 AGG 5m MC $880K +$1,200 +9.5%' }),
        walletsBox
      );
      return [card];
    }
  };
  const monAgg = h.readMonitor(monDoc);
  assert.equal(monAgg.length, 1);
  assert.equal(monAgg[0].title, 'AGG');
  assert.ok(Array.isArray(monAgg[0].wallets) && monAgg[0].wallets.length === 1);
  assert.equal(monAgg[0].wallets[0].remark, '聪明钱1号');
  assert.equal(monAgg[0].wallets[0].balance, '$154');
  assert.equal(monAgg[0].wallets[0].buySell, '1 / 0');
  assert.equal(monAgg[0].wallets[0].inflow, '$+127.5');
  assert.equal(monAgg[0].wallets[0].time, '30m');
  assert.equal(monAgg[0].wallets[0].action, '建仓');
  assert.equal(monAgg[0].wallets[0].side, 'buy');

  // 最近浏览 24h % extraction when present vs omitted when absent
  assert.equal(h.parseRecent24hPct({ price: 0.003, price_24h: 0.002 }), '+50%');
  assert.equal(h.parseRecent24hPct({ price: 0.001, price_24h: 0.002 }), '-50%');
  assert.equal(h.parseRecent24hPct({ price: 0.001 }), '', 'Missing price_24h must omit 24h %');
  ls.set('KEY_RECENT_VIEW_TOKENS', JSON.stringify([
    { chain: 'sol', address: 'RecWithPct1111111111111111111111111111111' },
    { chain: 'sol', address: 'RecNoPct222222222222222222222222222222222' }
  ]));
  ls.set('search_cache_atom', JSON.stringify([
    { token: { chain: 'sol', address: 'RecWithPct1111111111111111111111111111111', symbol: 'UP24', mcp: 500000, price: 0.003, price_24h: 0.002 } },
    { token: { chain: 'sol', address: 'RecNoPct222222222222222222222222222222222', symbol: 'NOPCT', mcp: 200000, price: 0.001 } }
  ]));
  const recItems = h.readRecent(doc, 'sol');
  assert.equal(recItems.length, 2);
  assert.equal(recItems[0].value, '+50%');
  assert.equal(recItems[0].down, false);
  assert.equal(recItems[1].value, '', 'Must NOT fabricate 24h % when price_24h is missing');

  // Live DOM mount: resizers on both cols + drag persistence + non-destructive track filtering + MonitorTokenWallets DOM
  ctx.sessionStorage.setItem('xxsb_cache_v7', JSON.stringify({
    'sol:track': [
      { kind: 'track', time: '12:00:01', maker: 'Alpha', makerHref: '/sol/address/a1', dir: 'buy', sideText: '买入', amount: '2.5 SOL', symbol: 'WIF', href: '/sol/token/wif' },
      { kind: 'track', time: '12:00:02', maker: 'Beta', makerHref: '/sol/address/b2', dir: 'sell', sideText: '卖出', amount: '5.0 SOL', symbol: 'BONK', href: '/sol/token/bonk' }
    ],
    'sol:monitor': [
      {
        kind: 'token', title: 'AGG', avatar: '', age: '5m', mc: '$880K', value: '+$1,200', pct: '+9.5%', down: false, pctDown: false, href: '/sol/token/AggToken111',
        wallets: [{ remark: '聪明钱1号', color: '#25ad75', avatar: '', balance: '$154', buySell: '1 / 0', inflow: '$+127.5', inflowDown: false, time: '30m', action: '建仓', side: 'buy', href: '/sol/address/SmartWallet111111111111111111111111111' }]
      }
    ]
  }));
  // Re-evaluate sidebar.js so memCache hydrates from xxsb_cache_v7
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);

  const mainEl = makeEl('main', { clientWidth: 1200 });
  bodyEl.append(mainEl);
  let latestOpts;
  await ctx.xxPrefs.watch((m, l, p, opts) => {
    latestOpts = opts;
    ctx.xxSidebarSync(p.sidebar === 'xxyy', l, opts);
  });
  const asides = mainEl.querySelectorAll('aside[data-xxsb]');
  assert.equal(asides.length, 2);
  const resizers = mainEl.querySelectorAll('[data-xxsb-resizer]');
  assert.equal(resizers.length, 2, 'Every column must mount a drag resizer handle');

  resizers[1].dispatchEvent({ type: 'pointerdown', button: 0, clientX: 100, pointerId: 1, preventDefault() {}, stopPropagation() {} });
  win.dispatchEvent({ type: 'pointermove', clientX: 212 });
  assert.equal(asides[1].style.getPropertyValue('--xxsb-w'), '400px');
  win.dispatchEvent({ type: 'pointerup', clientX: 212 });
  await new Promise(r => setTimeout(r, 15));
  assert.equal(latestOpts.sidebarCols[1].width, 400, 'Drag width must persist through xxPrefs.setCols');

  // Verify Track filter bar renders, toggles multi-select checkboxes without deleting cache, and restores on All
  const trUnit = asides[0].querySelector('.sb-trbar-unit');
  assert.equal(trUnit?.textContent, 'SOL');
  assert.equal(asides[0].querySelectorAll('[data-xxsb-kind="track"]').length, 2);
  asides[0].querySelector('[data-xxsb-tr-side="buy"]').click();
  await new Promise(r => setTimeout(r, 15));
  assert.equal(asides[0].querySelector('[data-xxsb-tr-side="buy"]').getAttribute('aria-checked'), 'false');
  assert.equal(asides[0].querySelector('[data-xxsb-tr-side="all"]').getAttribute('data-mixed'), 'true');
  assert.equal(asides[0].querySelectorAll('[data-xxsb-kind="track"]').length, 1);
  asides[0].querySelector('[data-xxsb-tr-side="all"]').click();
  await new Promise(r => setTimeout(r, 15));
  assert.equal(asides[0].querySelector('[data-xxsb-tr-side="buy"]').getAttribute('aria-checked'), 'true');
  assert.equal(asides[0].querySelectorAll('[data-xxsb-kind="track"]').length, 2, 'Loosening GMGN trbar filter must restore buffered items');

  // Verify Monitor column renders aggregated wallet rows underneath token card
  assert.ok(asides[1].querySelector('.sb-mon-wallets .sb-mon-wallet'), 'Monitor card must render participating wallet rows');
});

// 13. DeBot v1.2.0 sidebar features: dock, resizer, Track filter + remarks, Monitor aggregation, Recent 24h %, auth/empty state
await checkAsync('DeBot debot-sidebar.js v1.2.0 dock, resizer, 追踪 filter, 监控 aggregation, 最近 24h %, and zero fake data', async () => {
  const { ctx, doc, bodyEl, win, ls, makeEl } = createTestDomEnv({
    pathname: '/token/solana/100001_So11111111111111111111111111111111111111112',
    origin: 'https://debot.ai',
    hostname: 'debot.ai'
  });
  const store = {};
  const listeners = [];
  ctx.navigator = { language: 'zh-CN' };
  ctx.chrome = {
    storage: {
      local: {
        async get(keys) { const out = {}; for (const k of keys) if (k in store) out[k] = structuredClone(store[k]); return out; },
        async set(obj) {
          const ch = {};
          for (const [k, v] of Object.entries(obj)) { ch[k] = { oldValue: store[k], newValue: structuredClone(v) }; store[k] = structuredClone(v); }
          for (const l of listeners) l(ch, 'local');
        }
      },
      onChanged: { addListener: fn => listeners.push(fn), removeListener: fn => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); } }
    }
  };

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
  const dh = ctx.xxDebotSidebarHelpers;

  // Chain & native unit mappings
  assert.equal(dh.unitForDebotChain('/token/solana/123'), 'SOL');
  assert.equal(dh.unitForDebotChain('/token/bsc/0x123'), 'BNB');
  assert.equal(dh.unitForDebotChain('/token/eth/0x123'), 'ETH');
  assert.equal(dh.unitForDebotChain('/token/base/0x123'), 'ETH');
  assert.equal(dh.unitForDebotChain('/token/arbitrum/0x123'), 'ETH');
  assert.equal(dh.unitForDebotChain('/token/elysium/0x123'), 'ELY/ETH');

  // Pure Track filter helpers
  assert.equal(dh.parseTrackNativeAmount('2.5 SOL', 'SOL'), 2.5);
  assert.equal(dh.parseTrackNativeAmount('0.75 ELY', 'ELY/ETH'), 0.75);
  assert.equal(dh.parseTrackNativeAmount('0.75 ETH', 'ELY/ETH'), 0.75);
  assert.equal(dh.parseTrackNativeAmount('$1,500', 'SOL'), null);
  assert.equal(dh.parseTrackNativeAmount('2.5 BNB', 'SOL'), null);

  const dbTrack = [
    { kind: 'track', time: '10:00:01', maker: 'W1', dir: 'buy', amount: '3 SOL', symbol: 'AAA', href: '/token/solana/1_A' },
    { kind: 'track', time: '10:00:02', maker: 'W2', dir: 'buy', amount: '0.5 SOL', symbol: 'BBB', href: '/token/solana/1_B' },
    { kind: 'track', time: '10:00:03', maker: 'W3', dir: 'sell', amount: '4 SOL', symbol: 'CCC', href: '/token/solana/1_C' }
  ];
  assert.equal(dh.filterTrackItems(dbTrack, { side: 'buy', minAmt: '1' }, 'SOL').length, 1);
  assert.equal(dh.filterTrackItems(dbTrack, { side: 'all', minAmt: '' }, 'SOL').length, 3);

  // wallet_remarks_cache enrichment + Monitor token-based aggregation
  ls.set('wallet_remarks_cache', JSON.stringify({
    '0x1111111111111111111111111111111111111111': { remark: 'DeBot鲸鱼', color: '#25ad75' },
    '0x2222222222222222222222222222222222222222': { remark: '聪明钱B', color: '#568afa' }
  }));
  const remarksMap = dh.readDeBotWalletRemarks(ctx.localStorage);
  assert.equal(dh.resolveDeBotWalletRemark('/address/0x1111111111111111111111111111111111111111', remarksMap)?.remark, 'DeBot鲸鱼');

  const aggregated = dh.aggregateDeBotMonitorTokens([
    { kind: 'token', title: 'PEPE', href: '/token/eth/1_0xpepe', mc: '$2.1M', value: '+$5,000', maker: '0x1111...1111', walletAddress: '0x1111111111111111111111111111111111111111', dir: 'buy', amount: '1.2 ETH', ago: '1m' },
    { kind: 'token', title: 'PEPE', href: '/token/eth/1_0xpepe', mc: '$2.1M', value: '+$5,000', maker: '0x2222...2222', walletAddress: '0x2222222222222222222222222222222222222222', dir: 'buy', amount: '0.8 ETH', ago: '2m' }
  ], remarksMap);
  assert.equal(aggregated.length, 1, 'Repeated token events must aggregate into one token card');
  assert.equal(aggregated[0].wallets.length, 2);
  assert.equal(aggregated[0].wallets[0].remark, 'DeBot鲸鱼');
  assert.equal(aggregated[0].wallets[1].remark, '聪明钱B');

  // Recent 24h % extraction vs omission when absent
  ls.set('history_bar', JSON.stringify([
    { chain: 'solana', address: 'HistWithPct1111111111111111111111111111111', symbol: 'PCT24', price: 0.002, total_supply: 1000000, price_change_24h: 24.5 },
    { chain: 'solana', address: 'HistNoPct222222222222222222222222222222222', symbol: 'NOPCT', price: 0.001, total_supply: 1000000 }
  ]));
  const dbRecent = dh.readDeBotRecent(doc, 'solana', ctx.localStorage);
  assert.equal(dbRecent.length, 2);
  assert.equal(dbRecent[0].pct, '+24.5%');
  assert.equal(dbRecent[0].pctDown, false);
  assert.equal(dbRecent[1].pct, '', 'Must NEVER fabricate 24h % when absent in history_bar');

  // Auth / empty prompt detection (no fake data)
  const loginDoc = {
    location: { pathname: '/track' },
    body: makeEl('div', {}, makeEl('button', { text: '请先登录' })),
    querySelector: sel => loginDoc.body.querySelector(sel),
    querySelectorAll: sel => loginDoc.body.querySelectorAll(sel)
  };
  assert.equal(dh.hasDeBotAuthOrEmptyState(loginDoc).kind, 'login');

  // Dock mount inside .page-wrapper > div:nth-child(3) > div:first-child + drag resize persistence + Monitor/Track DOM + popout guard
  ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({
    'solana:monitor': aggregated.map(x => ({ ...x, chain: 'solana', href: '/token/solana/100001_PepeSol11111111111111111111111111111111' })),
    'solana:track': dbTrack
  }));
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
  const dhLive = ctx.xxDebotSidebarHelpers;

  const mainPane = makeEl('div', { style: { flex: '1 1 0%' } });
  const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1280 }, mainPane);
  const pageWrapper = makeEl('div', { classes: ['page-wrapper'] },
    makeEl('div', {}, 'top-strip'),
    makeEl('div', {}, 'token-bar'),
    makeEl('div', {}, rowHost)
  );
  bodyEl.append(pageWrapper);

  await ctx.xxDebotPrefs.addCol('track');
  let latestDbOpts;
  await ctx.xxDebotPrefs.watch((m, l, p, opts) => {
    latestDbOpts = opts;
    dhLive.renderDeBotSidebar(p.sidebar === 'xxyy', l, opts);
  });
  const dock = rowHost.querySelector('[data-xxdb-sb-dock]');
  assert.ok(dock && rowHost.firstElementChild === dock, 'DeBot sidebar dock must insert as firstElementChild of rowHost');
  const dbAsides = dock.querySelectorAll('aside[data-xxdb-sb]');
  assert.equal(dbAsides.length, 2);
  const dbResizers = dock.querySelectorAll('[data-xxdb-sb-resizer]');
  assert.equal(dbResizers.length, 2);
  assert.equal(dbAsides[1].querySelector('.xxdb-sb-tr-unit')?.textContent, 'SOL');
  assert.ok(dbAsides[0].querySelector('.xxdb-sb-mon-wallets .xxdb-sb-mon-wrow'), 'DeBot Monitor card must render participating wallet rows');

  assert.equal(dbAsides[1].querySelectorAll('[data-xxdb-sb-kind="track"]').length, 3);
  dbAsides[1].querySelector('.xxdb-sb-tr-side[data-side="sell"]').click();
  await new Promise(r => setTimeout(r, 15));
  assert.equal(dbAsides[1].querySelector('.xxdb-sb-tr-side[data-side="sell"]').getAttribute('aria-checked'), 'false');
  assert.equal(dbAsides[1].querySelector('.xxdb-sb-tr-side[data-side="all"]').getAttribute('data-mixed'), 'true');
  assert.equal(dbAsides[1].querySelectorAll('[data-xxdb-sb-kind="track"]').length, 2, 'Unchecking sell in multi-select leaves 2 buy items');
  dbAsides[1].querySelector('.xxdb-sb-tr-side[data-side="all"]').click();
  await new Promise(r => setTimeout(r, 15));
  assert.equal(dbAsides[1].querySelector('.xxdb-sb-tr-side[data-side="sell"]').getAttribute('aria-checked'), 'true');
  assert.equal(dbAsides[1].querySelectorAll('[data-xxdb-sb-kind="track"]').length, 3, 'Loosening DeBot trbar filter must restore buffered items');

  dbResizers[0].dispatchEvent({ type: 'pointerdown', button: 0, clientX: 100, pointerId: 1, preventDefault() {}, stopPropagation() {} });
  win.dispatchEvent({ type: 'pointermove', clientX: 200 });
  assert.equal(dbAsides[0].style.getPropertyValue('--xxdb-sb-w'), '388px');
  win.dispatchEvent({ type: 'pointerup', clientX: 200 });
  await new Promise(r => setTimeout(r, 15));
  assert.equal(latestDbOpts.sidebarCols[0].width, 388, 'DeBot resizer must persist dragged width');

  // /popout/* frames must NOT mount DeBot sidebar dock
  ctx.location.pathname = '/popout/signal';
  dhLive.renderDeBotSidebar(true, 'zh', latestDbOpts);
  assert.equal(rowHost.querySelector('[data-xxdb-sb-dock]'), null, 'DeBot sidebar must unmount inside /popout/* pages');
});

// 14. Holders header clipping fix: 11 tracks, col1 >= 240px, col2 >= 130px, QuickTagFilter compact, auto head height
check('GMGN Holders remains 11 tracks (col1>=240px, col2>=130px), QuickTagFilter compact, and head height auto', () => {
  const contractCtx = { globalThis: null };
  contractCtx.globalThis = contractCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'contract.js'), 'utf8'), contractCtx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'subview-contract.js'), 'utf8'), contractCtx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'dashboard.js'), 'utf8'), {
    location: { pathname: '/sol/token/abc', search: '' },
    document: { querySelectorAll: () => [], querySelector: () => null },
    MutationObserver: class { observe() {} disconnect() {} },
    URLSearchParams,
    globalThis: contractCtx
  });

  const allHoldersGrids = [
    contractCtx.xxDashboardContract.holders.grid,
    ...contractCtx.xxSubviewContract.types.holders.map(v => v.grid)
  ];
  assert.equal(allHoldersGrids.length, 8);
  for (const g of allHoldersGrids) {
    const tracks = contractCtx.xxSplitTracks(g);
    assert.equal(tracks.length, 11, `Holders grid must have 11 tracks: ${g}`);
    const col1Px = Number(tracks[0].match(/minmax\((\d+)px/i)?.[1] || 0);
    const col2Px = Number(tracks[1].match(/minmax\((\d+)px/i)?.[1] || 0);
    assert.ok(col1Px >= 240, `Holders col 1 min width must be >= 240px, got ${tracks[0]}`);
    assert.ok(col2Px >= 130, `Holders col 2 min width must be >= 130px, got ${tracks[1]}`);
  }

  const subviewsCss = fs.readFileSync(path.join(ROOT, 'subviews.css'), 'utf8');
  const qtRule = subviewsCss.match(/\[data-sentry-component=QuickTagFilter\]\s*\{([^}]+)\}/)?.[1] || '';
  assert.ok(/inline-flex/.test(qtRule) && /flex-wrap\s*:\s*nowrap/.test(qtRule), 'QuickTagFilter must be compact inline-flex nowrap');

  const dashCss = fs.readFileSync(path.join(ROOT, 'dashboard.css'), 'utf8');
  assert.ok(/\[data-xx-grid=holders\]\s*\[data-xx-row=head\][\s\S]*height\s*:\s*auto\s*!important/i.test(dashCss), 'Holders head row must allow auto height');
  assert.ok(/\[data-xx-grid=holders\]\s*\[data-xx-row=head\][\s\S]*overflow-y\s*:\s*visible\s*!important/i.test(dashCss), 'Holders head row must allow visible overflow-y');
});

// 15. Unified #111114 / --xx-surface across sidebar.css, debot-sidebar.css, theme.css, wallet.css (zero #191a22 / grayish tint)
check('Unified #111114 surface across sidebar.css, debot-sidebar.css, theme.css, wallet.css (no #191a22 grayish tint)', () => {
  const sidebarCss = fs.readFileSync(path.join(ROOT, 'sidebar.css'), 'utf8');
  const debotSidebarCss = fs.readFileSync(path.join(ROOT, 'debot-sidebar.css'), 'utf8');
  const themeCss = fs.readFileSync(path.join(ROOT, 'theme.css'), 'utf8');
  const walletCss = fs.readFileSync(path.join(ROOT, 'wallet.css'), 'utf8');

  for (const [name, css] of [['sidebar.css', sidebarCss], ['debot-sidebar.css', debotSidebarCss], ['theme.css', themeCss], ['wallet.css', walletCss]]) {
    assert.equal(/#191a22/i.test(css), false, `${name} must NOT contain #191a22 grayish tint`);
  }
  assert.equal(/#151518/i.test(sidebarCss), false, 'sidebar.css must NOT contain #151518 grayish tint');
  assert.ok(/\[data-xxsb-current="true"\][^}]*background\s*:\s*var\(--xx-surface,\s*#111114\)/i.test(sidebarCss));
  assert.ok(/div\[data-xxsb-kind="track"\][^}]*background\s*:\s*var\(--xx-surface,\s*#111114\)/i.test(sidebarCss));
  assert.ok(/--xxdb-surface\s*:\s*#111114/i.test(debotSidebarCss));
  assert.ok(/\[data-xxdb-sb-part="trbar"\][^}]*background\s*:\s*var\(--xxdb-surface\)/i.test(debotSidebarCss));

  const walletBlock = themeCss.match(/\[data-sentry-component="WalletTrack"\][\s\S]*?\{([\s\S]*?)\}/)?.[1] || '';
  assert.ok(/--color-bg-150\s*:\s*17 17 20 !important/.test(walletBlock), 'theme.css WalletTrack must map --color-bg-150 to 17 17 20');
  assert.ok(/--color-card-50\s*:\s*17 17 20 !important/.test(walletBlock), 'theme.css WalletTrack must map --color-card-50 to 17 17 20');
  assert.ok(/\[data-xxw-view\][^}]*background\s*:\s*var\(--xx-surface\)/.test(walletCss), 'wallet.css [data-xxw-view] must use var(--xx-surface)');
});

// 16. ui.js RiskBar non-destructive mirror inside BaseInfoBar top-right + clean toggle revert
check('ui.js RiskBar non-destructive mirror inside BaseInfoBar top-right preserves React parent & reverts cleanly', () => {
  const { ctx, doc, bodyEl, makeEl } = createTestDomEnv();
  const themeCss = fs.readFileSync(path.join(ROOT, 'theme.css'), 'utf8');
  assert.ok(/\[data-sentry-component="RiskBar"\]\[data-xx-risk-moved="true"\][^}]*display\s*:\s*none\s*!important/i.test(themeCss));
  assert.ok(/\[data-sentry-component="BaseInfoBar"\]\[data-xx-risk-host="true"\][^}]*position\s*:\s*relative\s*!important/i.test(themeCss));
  assert.ok(/\[data-xx-risk-badge\][^}]*position\s*:\s*absolute\s*;[^}]*top\s*:\s*4px\s*;[^}]*right\s*:\s*6px/i.test(themeCss));

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ui.js'), 'utf8'), ctx);
  let nativeCloses = 0;
  const closeBtn = makeEl('button', { attrs: { 'aria-label': '关闭' }, text: '×' });
  closeBtn.addEventListener('click', () => { nativeCloses++; });
  const riskBar = makeEl('div', { attrs: { 'data-sentry-component': 'RiskBar', 'data-sentry-element': 'PageBanner' } },
    makeEl('span', { text: '流动性过小，请谨慎交易！' }),
    closeBtn
  );
  const reactParent = makeEl('div', { classes: ['react-banner-slot'] }, riskBar);
  const baseInfoBar = makeEl('div', { attrs: { 'data-sentry-component': 'BaseInfoBar' } }, makeEl('span', { text: 'TOKEN' }));
  bodyEl.append(reactParent, baseInfoBar);

  const res = ctx.xxUiHelpers.syncRiskBanner(doc, true);
  assert.equal(res.mounted, true);
  assert.equal(riskBar.parentElement, reactParent, 'Original RiskBar node MUST remain mounted in its React parent');
  assert.equal(riskBar.getAttribute('data-xx-risk-moved'), 'true');
  assert.equal(baseInfoBar.getAttribute('data-xx-risk-host'), 'true');
  const badge = baseInfoBar.querySelector('[data-xx-risk-badge]');
  assert.ok(badge, 'Compact risk badge must be injected inside BaseInfoBar');
  assert.equal(badge.querySelector('[data-xx-risk-text]')?.textContent, '流动性过小，请谨慎交易！');

  badge.querySelector('[data-xx-risk-close]').click();
  assert.equal(nativeCloses, 1, 'Clicking mirrored close button must forward click to original RiskBar button');

  const offRes = ctx.xxUiHelpers.syncRiskBanner(doc, false);
  assert.equal(offRes.mounted, false);
  assert.equal(riskBar.getAttribute('data-xx-risk-moved'), null);
  assert.equal(baseInfoBar.getAttribute('data-xx-risk-host'), null);
  assert.equal(baseInfoBar.querySelector('[data-xx-risk-badge]'), null);
  assert.equal(riskBar.parentElement, reactParent);
});

// 17. DeBot Activity table completely untouched in debot.css & debot.js tagStructure
check('debot.css and debot.js leave DeBot Activity table (.MuiChip-root / tr[data-xxdb-side]) completely untouched', () => {
  const debotCss = readText('debot.css');
  assert.equal(/\.MuiChip-root/.test(debotCss), false, 'debot.css must not modify .MuiChip-root');
  assert.equal(/data-xxdb-side/.test(debotCss), false, 'debot.css must not style data-xxdb-side');
  assert.equal(/MuiTable(?:Head|Body|Cell)?-root/.test(debotCss), false, 'debot.css must not style MuiTable Activity table');

  const debotJs = readText('debot.js');
  const tagFnBody = debotJs.match(/function tagStructure\(\)\s*\{[\s\S]*?\n  \}/)?.[0] || '';
  assert.ok(tagFnBody.length > 0, 'tagStructure() must exist in debot.js');
  assert.equal(/data-xxdb-side/.test(tagFnBody), false, 'debot.js tagStructure() must not apply data-xxdb-side');
  assert.equal(/classifyActivityRow/.test(tagFnBody), false, 'debot.js tagStructure() must not classify Activity rows');
});

// ───────────────────────────── v1.3.0 checks ─────────────────────────────
const plain = v => JSON.parse(JSON.stringify(v));

function makeChromeStore(store) {
  const listeners = [];
  return {
    storage: {
      local: {
        async get(keys) { const out = {}; for (const k of keys) if (k in store) out[k] = structuredClone(store[k]); return out; },
        async set(obj) {
          const ch = {};
          for (const [k, v] of Object.entries(obj)) { ch[k] = { oldValue: store[k], newValue: structuredClone(v) }; store[k] = structuredClone(v); }
          for (const l of listeners) l(ch, 'local');
        }
      },
      onChanged: { addListener: fn => listeners.push(fn), removeListener: fn => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); } }
    }
  };
}

function cssBlockAfter(css, header) {
  const at = css.indexOf(header);
  if (at < 0) return null;
  const open = css.indexOf('{', at);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}') { depth--; if (depth === 0) return css.slice(open + 1, i); }
  }
  return null;
}

const SORT_FIXTURE = () => ([
  { kind: 'token', title: 'AAA', avatar: '', age: '', mc: '$1M', value: '', pct: '', down: false, pctDown: false, href: '/sol/token/SortAAA11111111111111111111111111111', pcts: { '5m': '+1.5%', '1h': '-2%', '24h': '+10%' }, pctNums: { '5m': 1.5, '1h': -2, '24h': 10 } },
  { kind: 'token', title: 'BBB', avatar: '', age: '', mc: '$2M', value: '', pct: '', down: false, pctDown: false, href: '/sol/token/SortBBB11111111111111111111111111111', pcts: { '5m': '+3%', '24h': '-4%' }, pctNums: { '5m': 3, '24h': -4 } },
  { kind: 'token', title: 'CCC', avatar: '', age: '', mc: '$3M', value: '', pct: '', down: false, pctDown: false, href: '/sol/token/SortCCC11111111111111111111111111111', pcts: { '1h': '+7%', '24h': '+25%' }, pctNums: { '1h': 7, '24h': 25 } },
  { kind: 'token', title: 'DDD', avatar: '', age: '', mc: '$4M', value: '', pct: '', down: false, pctDown: false, href: '/sol/token/SortDDD11111111111111111111111111111' }
]);

function assertSortContract(label, sortTokenItems, resolveTokenDisplayPct) {
  const items = SORT_FIXTURE();
  const titles = arr => Array.from(arr, x => x.title);
  const snapshot = JSON.stringify(items);
  const none = sortTokenItems(items, { period: '24h', dir: 'none' });
  assert.notEqual(none, items, `${label}: dir none must return a copy`);
  assert.deepEqual(titles(none), ['AAA', 'BBB', 'CCC', 'DDD']);
  assert.deepEqual(titles(sortTokenItems(items, { period: '24h', dir: 'desc' })), ['CCC', 'AAA', 'BBB', 'DDD'], `${label}: 24h desc`);
  assert.deepEqual(titles(sortTokenItems(items, { period: '24h', dir: 'asc' })), ['BBB', 'AAA', 'CCC', 'DDD'], `${label}: 24h asc`);
  assert.deepEqual(titles(sortTokenItems(items, { period: '5m', dir: 'desc' })), ['BBB', 'AAA', 'CCC', 'DDD'], `${label}: 5m desc, missing last`);
  assert.deepEqual(titles(sortTokenItems(items, { period: '5m', dir: 'asc' })), ['AAA', 'BBB', 'CCC', 'DDD'], `${label}: 5m asc, missing last`);
  assert.deepEqual(titles(sortTokenItems(items, { period: '1h', dir: 'desc' })), ['CCC', 'AAA', 'BBB', 'DDD'], `${label}: 1h desc, missing last`);
  assert.deepEqual(titles(sortTokenItems(items, { period: '1h', dir: 'asc' })), ['AAA', 'CCC', 'BBB', 'DDD'], `${label}: 1h asc, missing last`);
  assert.equal(JSON.stringify(items), snapshot, `${label}: sort must not mutate input`);
  assert.deepEqual(titles(sortTokenItems(items, { period: 'bogus', dir: 'desc' })), ['CCC', 'AAA', 'BBB', 'DDD'], `${label}: invalid period falls back to 24h`);

  const r1h = resolveTokenDisplayPct(items[0], '1h');
  assert.equal(r1h.text, '-2%');
  assert.equal(r1h.down, true);
  assert.equal(r1h.missing, false);
  assert.equal(r1h.num, -2);
  const rMissing = resolveTokenDisplayPct(items[1], '1h');
  assert.equal(rMissing.missing, true, `${label}: missing period must be flagged missing`);
  assert.equal(rMissing.text, '', `${label}: missing period must NOT fabricate 0%`);
  assert.equal(resolveTokenDisplayPct(items[3], '24h').missing, true);
  const legacy = resolveTokenDisplayPct({ kind: 'token', value: '+18.4%' }, '24h');
  assert.equal(legacy.text, '+18.4%', `${label}: legacy single-window value resolves for 24h`);
  assert.equal(resolveTokenDisplayPct({ kind: 'token', value: '+18.4%' }, '5m').missing, true, `${label}: legacy value must not leak into 5m`);
}

// 18. GMGN v1.3.0 prefs tokSort, pure sort/display helpers, multi-window metric merge & feed URL dedupe
await checkAsync('GMGN v1.3.0 prefs tokSort + sortTokenItems/resolveTokenDisplayPct + readTokenMultiMetrics + normalizeFeedUrl', async () => {
  const { ctx, doc, makeEl, ss } = createTestDomEnv();
  const store = {};
  ctx.navigator = { language: 'zh-CN' };
  ctx.chrome = makeChromeStore(store);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
  const P = ctx.xxPrefs;
  const h = ctx.xxSidebarHelpers;

  // prefs.js tokSort sanitizer + persistence
  assert.equal(typeof P.cleanTokSort, 'function', 'xxPrefs.cleanTokSort must be exported');
  assert.deepEqual(plain(P.cleanTokSort(undefined)), { period: '24h', dir: 'none' });
  assert.deepEqual(plain(P.cleanTokSort({ period: '1h', dir: 'asc' })), { period: '1h', dir: 'asc' });
  assert.deepEqual(plain(P.cleanTokSort({ period: '5m', dir: 'desc' })), { period: '5m', dir: 'desc' });
  assert.deepEqual(plain(P.cleanTokSort({ period: '7d', dir: 'up' })), { period: '24h', dir: 'none' });
  assert.deepEqual(plain(P.cleanCols([{ id: 'x', tabs: ['fav'], tokSort: { period: '5m', dir: 'asc' } }])[0].tokSort), { period: '5m', dir: 'asc' });
  assert.deepEqual(plain(P.cleanCols([{ id: 'x', tabs: ['fav'] }])[0].tokSort), { period: '24h', dir: 'none' });

  let snap;
  await P.watch((m, l, p, opts) => { snap = opts; });
  assert.deepEqual(plain(snap.sidebarCols[0].tokSort), { period: '24h', dir: 'none' }, 'default column carries tokSort');
  await P.addCol('trending');
  assert.equal(snap.sidebarCols.length, 2);
  assert.deepEqual(plain(snap.sidebarCols[1].tokSort), { period: '24h', dir: 'none' }, 'addCol carries default tokSort');
  const cols = plain(snap.sidebarCols);
  cols[0].tokSort = { period: '1h', dir: 'desc' };
  cols[1].tokSort = { period: 'bad', dir: 'sideways' };
  await P.setCols(cols);
  assert.deepEqual(plain(snap.sidebarCols[0].tokSort), { period: '1h', dir: 'desc' });
  assert.deepEqual(plain(snap.sidebarCols[1].tokSort), { period: '24h', dir: 'none' });
  assert.deepEqual(plain(store.sidebarCols[0].tokSort), { period: '1h', dir: 'desc' }, 'tokSort persisted to chrome.storage');

  // Pure sort / display helpers
  assert.deepEqual(plain(h.SORT_PERIODS), ['5m', '1h', '24h']);
  assertSortContract('GMGN', h.sortTokenItems, h.resolveTokenDisplayPct);
  assert.equal(h.resolveTokenDisplayPct({ pctNums: { '1h': 0.8543 } }, '1h').text, '+0.85%');

  // readTokenMultiMetrics: data-xx-metrics attr > table columns > xxsb_tok_metrics_v1 > search_cache_atom
  const link = makeEl('a', { attrs: { href: '/sol/token/MetTok1111111111111111111111111111', 'data-xx-metrics': JSON.stringify({ '5m': 1.25, '1h': -0.5, '24h': 12.34, mcp: 4195666 }) } }, 'MET');
  const row = makeEl('div', { attrs: { 'data-recycler-key': 'm1' } }, link);
  const multi = h.readTokenMultiMetrics(doc, row, link, '/sol/token/MetTok1111111111111111111111111111', 'sol');
  assert.equal(multi.hasMulti, true);
  assert.deepEqual(plain(multi.pctNums), { '5m': 1.25, '1h': -0.5, '24h': 12.34 });
  assert.equal(multi.pcts['1h'], '-0.5%');
  assert.equal(multi.mc, '$4.2M');

  ss.set('xxsb_tok_metrics_v1', JSON.stringify({ 'sol:SessTok111111111111111111111111111': { '5m': -3.5, '24h': 40 } }));
  const fromSession = h.readTokenMultiMetrics(doc, null, null, '/sol/token/SessTok111111111111111111111111111', 'sol');
  assert.deepEqual(plain(fromSession.pctNums), { '5m': -3.5, '24h': 40 }, 'xxsb_tok_metrics_v1 session cache must feed metrics');
  assert.equal(fromSession.pcts['1h'], undefined, 'Missing 1h must stay missing (no fabrication)');

  const tableRow = makeEl('tr', {},
    makeEl('td', {}, makeEl('a', { attrs: { href: '/sol/token/TblTok1111111111111111111111111111' } }, 'TBL')),
    makeEl('td', { attrs: { 'data-column': 'price_change_5m' }, text: '+2.5%' }),
    makeEl('td', { attrs: { 'data-column': 'price_change_1h' }, text: '-1.25%' }),
    makeEl('td', { attrs: { 'data-column': 'price_change_24h' }, text: '+88%' })
  );
  const fromTable = h.readTokenMultiMetrics(doc, tableRow, tableRow.querySelector('a'), '/sol/token/TblTok1111111111111111111111111111', 'sol');
  assert.deepEqual(plain(fromTable.pctNums), { '5m': 2.5, '1h': -1.25, '24h': 88 }, '5m/1h/24h table columns must be read');

  const none = h.readTokenMultiMetrics(doc, null, null, '/sol/token/NoMetrics11111111111111111111111111', 'sol');
  assert.equal(none.hasMulti, false);

  // normalizeFeedUrl strict dedupe key
  assert.equal(h.normalizeFeedUrl('/follow?target=xTracker&chain=sol'), h.normalizeFeedUrl('https://gmgn.ai/follow/?chain=sol&target=xTracker#top'));
  assert.equal(h.normalizeFeedUrl('/trend?chain=sol'), 'https://gmgn.ai/trend?chain=sol');
  assert.notEqual(h.normalizeFeedUrl('/trend?chain=sol'), h.normalizeFeedUrl('/trend?chain=bsc'));
});

// 19. GMGN v1.3.0 live sortbar DOM: 5m/1h/24h pills cycle desc→asc→none, 默认 reset, % badge + monitor net-inflow, one iframe per URL
await checkAsync('GMGN v1.3.0 sortbar DOM cycles 5m/1h/24h, re-sorts rows, updates % badge, keeps monitor inflow, dedupes iframes', async () => {
  const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/So11111111111111111111111111111111111111112' });
  const store = {
    sidebarCols: [
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } },
      { id: 'c2', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false, trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } },
      { id: 'c3', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
    ],
    sidebarColsVer: 3
  };
  ctx.navigator = { language: 'zh-CN' };
  ctx.chrome = makeChromeStore(store);
  ctx.sessionStorage.setItem('xxsb_cache_v7', JSON.stringify({
    'sol:fav': SORT_FIXTURE(),
    'sol:monitor': [
      { kind: 'token', title: 'MON', avatar: '', age: '5m', mc: '$880K', value: '$+127.5', pct: '+9.5%', down: false, pctDown: false, href: '/sol/token/MonTok111111111111111111111111111111', pcts: { '24h': '+9.5%' }, pctNums: { '24h': 9.5 } }
    ]
  }));
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);

  const mainEl = makeEl('main', { clientWidth: 1600 });
  bodyEl.append(mainEl);
  await ctx.xxPrefs.watch((m, l, p, opts) => ctx.xxSidebarSync(p.sidebar === 'xxyy', l, opts));
  const asides = mainEl.querySelectorAll('aside[data-xxsb]');
  assert.equal(asides.length, 3);
  const favAside = asides[0];
  const sortbar = favAside.querySelector('[data-xxsb-part="sortbar"]');
  assert.ok(sortbar, 'fav column must render [data-xxsb-part="sortbar"]');
  assert.equal(sortbar.hidden, false, 'sortbar visible for token feed');
  const pill = p => sortbar.querySelector(`[data-xxsb-sort-period="${p}"]`);
  const reset = sortbar.querySelector('[data-xxsb-sort-reset]');
  assert.ok(pill('5m') && pill('1h') && pill('24h') && reset, 'sortbar must have 5m/1h/24h pills and 默认 reset');
  assert.equal(reset.textContent, '默认');

  const rowTitles = () => favAside.querySelectorAll('a[data-xxsb-kind="token"]').map(r => r.querySelector('.sb-tok-top [data-xxsb-part="title"]')?.textContent || r.textContent);
  const badgeFor = title => {
    const r = favAside.querySelectorAll('a[data-xxsb-kind="token"]').find(x => (x.querySelector('[data-xxsb-part="title"]')?.textContent || '') === title);
    const b = r?.querySelector('[data-xxsb-pct="true"]');
    return b ? { text: b.textContent, missing: b.getAttribute('data-missing') === 'true', period: b.getAttribute('data-period') } : null;
  };
  const tick = () => new Promise(r => setTimeout(r, 15));

  assert.deepEqual(rowTitles(), ['AAA', 'BBB', 'CCC', 'DDD'], 'dir none keeps native order');
  assert.deepEqual(badgeFor('AAA'), { text: '+10%', missing: false, period: '24h' });
  assert.deepEqual(badgeFor('DDD'), { text: '--', missing: true, period: '24h' }, 'genuinely missing % shows muted --');

  pill('1h').click(); await tick();
  assert.equal(pill('1h').textContent, '1h ↓');
  assert.equal(pill('1h').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(rowTitles(), ['CCC', 'AAA', 'BBB', 'DDD'], '1h desc with missing last');
  assert.deepEqual(badgeFor('CCC'), { text: '+7%', missing: false, period: '1h' });
  assert.deepEqual(badgeFor('AAA'), { text: '-2%', missing: false, period: '1h' });
  assert.deepEqual(badgeFor('BBB'), { text: '--', missing: true, period: '1h' });
  assert.deepEqual(plain(store.sidebarCols[0].tokSort), { period: '1h', dir: 'desc' }, 'tokSort persisted on click');

  pill('1h').click(); await tick();
  assert.equal(pill('1h').textContent, '1h ↑');
  assert.deepEqual(rowTitles(), ['AAA', 'CCC', 'BBB', 'DDD'], '1h asc with missing last');

  pill('1h').click(); await tick();
  assert.equal(pill('1h').textContent, '1h');
  assert.deepEqual(rowTitles(), ['AAA', 'BBB', 'CCC', 'DDD'], 'third click returns to none');
  assert.deepEqual(badgeFor('AAA'), { text: '-2%', missing: false, period: '1h' }, 'period stays selected when dir none');

  pill('5m').click(); await tick();
  assert.deepEqual(rowTitles(), ['BBB', 'AAA', 'CCC', 'DDD'], '5m desc');
  assert.equal(pill('5m').textContent, '5m ↓');
  assert.equal(pill('1h').getAttribute('aria-pressed'), 'false');
  reset.click(); await tick();
  assert.deepEqual(plain(store.sidebarCols[0].tokSort), { period: '5m', dir: 'none' }, '默认 keeps period, resets dir');
  assert.deepEqual(rowTitles(), ['AAA', 'BBB', 'CCC', 'DDD']);
  assert.deepEqual(badgeFor('AAA'), { text: '+1.5%', missing: false, period: '5m' });
  assert.deepEqual(badgeFor('CCC'), { text: '--', missing: true, period: '5m' });

  // Monitor card keeps net inflow AND shows selected-period % (or muted -- when missing)
  const monAside = asides[1];
  const monRow = monAside.querySelector('a[data-xxsb-kind="token"]');
  assert.ok(monRow, 'monitor card rendered');
  assert.equal(monRow.querySelector('.sb-tok-val')?.textContent, '$+127.5', 'monitor keeps net inflow');
  assert.equal(monRow.querySelector('.sb-tok-pct')?.textContent, '+9.5%', 'monitor shows 24h % next to inflow');
  monAside.querySelector('[data-xxsb-part="sortbar"] [data-xxsb-sort-period="1h"]').click(); await tick();
  const monRow2 = monAside.querySelector('a[data-xxsb-kind="token"]');
  assert.equal(monRow2.querySelector('.sb-tok-val')?.textContent, '$+127.5');
  assert.equal(monRow2.querySelector('.sb-tok-pct')?.textContent, '--', 'missing 1h on monitor is muted --, not 0%');
  assert.equal(monRow2.querySelector('.sb-tok-pct')?.getAttribute('data-missing'), 'true');

  // Sortbar hidden for non-token feeds
  const cols2 = plain(store.sidebarCols);
  cols2[1].active = 'track';
  await ctx.xxPrefs.setCols(cols2); await tick();
  assert.equal(monAside.querySelector('[data-xxsb-part="sortbar"]').hidden, true, 'sortbar hidden on 追踪');

  // Feeder iframes: at most one per normalized URL even with two fav columns
  const frames = doc.querySelectorAll('iframe[data-xxsb-frame]');
  const urls = frames.map(f => ctx.xxSidebarHelpers.normalizeFeedUrl(f.getAttribute('src') || f.src || ''));
  assert.ok(urls.length >= 1, 'two visible fav columns must mount a /watchlists feeder iframe');
  assert.equal(urls.filter(u => u.includes('/watchlists')).length, 1, `Exactly one /watchlists feeder for two fav columns: ${JSON.stringify(urls)}`);
  assert.equal(new Set(urls).size, urls.length, `Duplicate GMGN feeder iframes: ${JSON.stringify(urls)}`);
});

// 20. GMGN chart.js MAIN-world Fiber metrics bridge feeds readRecent / readMonitor / readWatch / readTrending
check('GMGN chart.js Fiber bridge stamps data-xx-metrics + xxsb_tok_metrics_v1 and sidebar readers consume real 5m/1h/24h', () => {
  const { ctx, doc, bodyEl, htmlEl, makeEl, ls, ss } = createTestDomEnv({ pathname: '/sol/token/So11111111111111111111111111111111111111112' });
  ctx.MutationObserver = class { observe() {} disconnect() {} };
  htmlEl.dataset.xxyySidebar = 'xxyy';

  const mkFrameDoc = (rootEl) => ({
    body: rootEl,
    defaultView: { localStorage: ctx.localStorage },
    querySelector: sel => (rootEl.matches(sel) ? rootEl : rootEl.querySelector(sel)),
    querySelectorAll: sel => (rootEl.matches(sel) ? [rootEl, ...rootEl.querySelectorAll(sel)] : rootEl.querySelectorAll(sel))
  });

  // (a) Main document RecentViewList with React fiber token props (price + price_5m/1h/24h history)
  const recentLink = makeEl('a', { attrs: { href: '/sol/token/RecentFiber1111111111111111111111111' } }, makeEl('span', { text: 'FIBR $1.2M' }));
  recentLink['__reactFiber$qa3'] = { memoizedProps: { token: { address: 'RecentFiber1111111111111111111111111', chain: 'sol', price: 0.0012, price_5m: 0.001, price_1h: 0.0015, price_24h: 0.0006, mcp: 1200000 } }, return: null };
  const recentList = makeEl('div', { attrs: { 'data-sentry-component': 'RecentViewList' } }, recentLink);
  bodyEl.append(makeEl('main', {}, recentList));

  // (b) same-origin iframe[data-xxsb-frame] docs: /watchlists row (__reactProps$), /monitor card (fiber), /trend ItemView (fiber)
  const watchLink = makeEl('a', { attrs: { href: '/sol/token/WatchFiber222222222222222222222222' } }, makeEl('img', { src: 'https://cdn.gmgn.ai/w.png', width: 32 }), 'WATCH');
  watchLink['__reactProps$qa3'] = { data: { address: 'WatchFiber222222222222222222222222', chain: 'sol', price_change_percent5m: 1.5, price_change_percent1h: -3.25, price_change_percent: 42, market_cap: 880000 } };
  const watchRoot = makeEl('div', {}, makeEl('div', { attrs: { 'data-recycler-key': 'w1' } }, watchLink, makeEl('span', { text: '$880K' }), makeEl('span', { text: 'Tax 0%' }), makeEl('span', { text: '+42%' })));

  const monLink = makeEl('a', { attrs: { href: '/sol/token/MonFiber3333333333333333333333333333' } }, makeEl('img', { src: 'https://cdn.gmgn.ai/m.png', width: 32 }), makeEl('span', { text: 'MONF' }));
  monLink['__reactFiber$qa3'] = { memoizedProps: { token: { address: 'MonFiber3333333333333333333333333333', chain: 'sol', change_5m: 2.5, change_1h: 4.5, change_24h: -8.75, mcp: 880000 } }, return: null };
  const monRoot = makeEl('div', {}, makeEl('div', { attrs: { 'data-sentry-component': 'MonitorTokenCard' } }, monLink, makeEl('span', { text: '24h 追踪净流入 MONF 5m MC $880K +$1,200 +9.5%' })));

  const trendInfo = makeEl('div', { attrs: { 'data-sentry-component': 'ColumnTokenInfoView' } },
    makeEl('img', { src: 'https://cdn.gmgn.ai/t.png', width: 32 }),
    makeEl('a', { attrs: { href: '/sol/token/TrendFiber44444444444444444444444444' } }, 'TRND'),
    makeEl('span', {}, '7m')
  );
  trendInfo['__reactFiber$qa3'] = { memoizedProps: { row: { original: { address: 'TrendFiber44444444444444444444444444', chain: 'sol', price_change_percent5m: '-0.75', price_change_percent1h: '6', price_change_percent24h: '120.5', market_cap: 2500000 } } }, return: null };
  const trendRoot = makeEl('div', { attrs: { 'data-testid': 'trend-trending-container' } },
    makeEl('div', { attrs: { 'data-sentry-component': 'ItemView', 'data-recycler-key': 't1' } }, trendInfo, makeEl('div', {}, '$2.5M'), makeEl('div', {}, '+120.5%'))
  );

  const frames = [['/watchlists?chain=sol', watchRoot], ['/monitor?chain=sol', monRoot], ['/trend?chain=sol', trendRoot]].map(([src, rootEl]) => {
    const f = makeEl('iframe', { attrs: { src, 'data-xxsb-frame': 'x' } });
    f.contentDocument = mkFrameDoc(rootEl);
    return f;
  });
  bodyEl.append(...frames);

  const chartSrc = fs.readFileSync(path.join(ROOT, 'chart.js'), 'utf8');
  assert.ok(chartSrc.includes('xxsb_tok_metrics_v1') && chartSrc.includes('data-xx-metrics') && chartSrc.includes('__reactFiber$'), 'chart.js must contain the Fiber metrics bridge');
  vm.runInNewContext(chartSrc, ctx);
  assert.equal(typeof ctx.xxChartHelpers?.syncGmgnFiberMetrics, 'function', 'xxChartHelpers.syncGmgnFiberMetrics exported');
  ctx.xxChartHelpers.syncGmgnFiberMetrics(true);

  const stamped = JSON.parse(recentLink.getAttribute('data-xx-metrics') || 'null');
  assert.deepEqual(stamped, { '5m': 20, '1h': -20, '24h': 100, mcp: 1200000 }, 'price-history deltas computed from real fiber props');
  const ssMap = JSON.parse(ss.get('xxsb_tok_metrics_v1') || '{}');
  assert.deepEqual(ssMap['sol:RecentFiber1111111111111111111111111'], { '5m': 20, '1h': -20, '24h': 100, mcp: 1200000 });
  assert.deepEqual(JSON.parse(watchLink.getAttribute('data-xx-metrics') || 'null'), { '5m': 1.5, '1h': -3.25, '24h': 42, mcp: 880000 });
  assert.ok(ssMap['sol:MonFiber3333333333333333333333333333'], 'iframe /monitor card cached by chain:addr');
  assert.ok(ssMap['sol:TrendFiber44444444444444444444444444'], 'iframe /trend row cached by chain:addr');
  const noFiberLink = makeEl('a', { attrs: { href: '/sol/token/NoFiber5555555555555555555555555555' } }, 'NOF');
  recentList.append(noFiberLink);
  ctx.xxChartHelpers.syncGmgnFiberMetrics(true);
  assert.equal(noFiberLink.getAttribute('data-xx-metrics'), null, 'No fiber data → no stamped metrics (no fabrication)');

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
  const h = ctx.xxSidebarHelpers;

  ls.set('KEY_RECENT_VIEW_TOKENS', JSON.stringify([{ chain: 'sol', address: 'RecentFiber1111111111111111111111111' }]));
  const rec = h.readRecent(doc, 'sol');
  const recHit = rec.find(x => String(x.href).includes('RecentFiber'));
  assert.ok(recHit, 'readRecent returns fiber-tracked token');
  assert.deepEqual(plain(recHit.pctNums), { '5m': 20, '1h': -20, '24h': 100 }, 'readRecent receives 5m/1h/24h from bridge');
  assert.equal(h.resolveTokenDisplayPct(recHit, '1h').text, '-20%');

  const watch = h.readWatch(frames[0].contentDocument);
  assert.equal(watch.length, 1);
  assert.deepEqual(plain(watch[0].pctNums), { '5m': 1.5, '1h': -3.25, '24h': 42 }, 'readWatch receives bridge metrics');

  const mon = h.readMonitor(frames[1].contentDocument);
  assert.equal(mon.length, 1);
  assert.equal(mon[0].value, '+$1,200', 'monitor inflow preserved');
  assert.deepEqual(plain(mon[0].pctNums), { '5m': 2.5, '1h': 4.5, '24h': -8.75 }, 'readMonitor receives bridge metrics');

  const trend = h.readTrending(frames[2].contentDocument);
  assert.equal(trend.length, 1);
  assert.deepEqual(plain(trend[0].pctNums), { '5m': -0.75, '1h': 6, '24h': 120.5 }, 'readTrending receives bridge metrics');
});

// 21. DeBot v1.3.0 Bug 1a & 1b: MAIN-world SPA router bridge + sidebar click interception + quickNav false & 28px topstrip hide
await checkAsync('DeBot v1.3.0 Bug 1a & 1b: React Router navigator.push SPA bridge, /token/ click intercept, quickNav=false & 28px strip hidden', async () => {
  // (a) MAIN-world debot-chart.js React Router navigator.push bridge + history fallback (ZERO location.assign)
  const navEnv = createTestDomEnv({
    pathname: '/token/solana/100001_OldMint11111111111111111111111111111111',
    origin: 'https://debot.ai',
    hostname: 'debot.ai'
  });
  let assignCalls = 0;
  const pushed = [];
  const historyPushed = [];
  let popstateFired = 0;
  navEnv.ctx.location.assign = () => { assignCalls++; throw new Error('location.assign must NOT be called during SPA nav'); };
  navEnv.ctx.location.replace = () => { assignCalls++; throw new Error('location.replace must NOT be called during SPA nav'); };
  navEnv.ctx.MutationObserver = class {
    constructor(cb) { navEnv.rootMutCb = cb; }
    observe() {}
    disconnect() {}
  };
  navEnv.win.history = {
    pushState: (_s, _t, url) => { historyPushed.push(url); navEnv.ctx.location.pathname = String(url).split('?')[0]; }
  };
  navEnv.ctx.history = navEnv.win.history;
  navEnv.ctx.PopStateEvent = class { constructor(type, init = {}) { this.type = type; this.state = init.state; } };
  navEnv.win.addEventListener('popstate', () => { popstateFired++; });

  const appRoot = navEnv.makeEl('div', { id: 'root' });
  appRoot['__reactContainer$qa3'] = {
    memoizedProps: null,
    child: {
      memoizedProps: {
        value: {
          navigator: {
            action: 'POP',
            location: { pathname: navEnv.ctx.location.pathname },
            listen: () => () => {},
            createHref: h => String(h),
            createURL: h => h,
            encodeLocation: h => h,
            push: href => {
              pushed.push(href);
              navEnv.ctx.location.pathname = String(href).split('?')[0];
            },
            replace: () => {},
            go: () => {}
          }
        }
      },
      child: null,
      sibling: null
    }
  };
  navEnv.bodyEl.append(appRoot);

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-chart.js'), 'utf8'), navEnv.ctx);
  assert.equal(typeof navEnv.ctx.xxDebotChartHelpers?.spaNavigateDebot, 'function', 'xxDebotChartHelpers.spaNavigateDebot must be exported');

  // Dispatch CustomEvent('xxdb:spa-nav') on documentElement
  const target1 = '/token/solana/100001_FastSwitch1111111111111111111111111111?interval=1';
  navEnv.htmlEl.dispatchEvent(new navEnv.ctx.CustomEvent('xxdb:spa-nav', { detail: { href: target1 } }));
  assert.deepEqual(pushed, [target1], 'xxdb:spa-nav CustomEvent must call React Router navigator.push');
  assert.equal(navEnv.htmlEl.getAttribute('data-xxdb-spa-nav-ack'), target1);
  assert.equal(assignCalls, 0, 'Zero location.assign reloads');

  // Attribute bridge data-xxdb-spa-nav via root MutationObserver
  const target2 = '/token/base/100001_0x9999999999999999999999999999999999999999';
  navEnv.htmlEl.setAttribute('data-xxdb-spa-nav', target2);
  navEnv.rootMutCb?.([{ type: 'attributes', attributeName: 'data-xxdb-spa-nav', target: navEnv.htmlEl }]);
  assert.deepEqual(pushed, [target1, target2], 'data-xxdb-spa-nav attribute bridge must call navigator.push');
  assert.equal(navEnv.htmlEl.getAttribute('data-xxdb-spa-nav'), null, 'data-xxdb-spa-nav cleaned up after handling');

  // Fallback when #root has no React Fiber -> history.pushState + popstate (still zero location.assign)
  delete appRoot['__reactContainer$qa3'];
  const appRoot2 = navEnv.makeEl('div', { id: 'root' });
  appRoot.remove();
  navEnv.bodyEl.append(appRoot2);
  const target3 = '/token/bsc/100001_0x7777777777777777777777777777777777777777';
  navEnv.ctx.xxDebotChartHelpers.spaNavigateDebot(target3);
  assert.deepEqual(historyPushed, [target3], 'Fallback must pushState without full reload');
  assert.equal(popstateFired, 1, 'Fallback must dispatch popstate');
  assert.equal(assignCalls, 0);

  // (b) debot-sidebar.js /token/... click interception + debot.js quickNav removal & 28px topstrip hiding
  const pageEnv = createTestDomEnv({
    pathname: '/token/solana/100001_So11111111111111111111111111111111111111112',
    origin: 'https://debot.ai',
    hostname: 'debot.ai'
  });
  pageEnv.htmlEl.dataset.theme = 'dark';
  pageEnv.ctx.MutationObserver = class { observe() {} disconnect() {} };
  const store = {};
  pageEnv.ctx.navigator = { language: 'zh-CN' };
  pageEnv.ctx.chrome = makeChromeStore(store);

  const spaEvents = [];
  pageEnv.htmlEl.addEventListener('xxdb:spa-nav', ev => { spaEvents.push(ev?.detail?.href || ''); });

  const headerEl = pageEnv.makeEl('header', { classes: ['MuiAppBar-root'], rectWidth: 1280, rectHeight: 56 },
    pageEnv.makeEl('div', { classes: ['MuiToolbar-root'] }, pageEnv.makeEl('span', { text: 'DeBot Logo' }))
  );
  // Pre-existing stale quicknav & pop that MUST be removed when sidebar === 'xxyy'
  const staleQuickNav = pageEnv.makeEl('nav', { attrs: { 'data-xxdb-quicknav': '' }, text: '最近 持有 自选' });
  const staleQuickPop = pageEnv.makeEl('div', { attrs: { 'data-xxdb-quicknav-pop': 'recent' } });
  headerEl.append(staleQuickNav);
  pageEnv.bodyEl.append(staleQuickPop);

  const secondaryStrip = pageEnv.makeEl('div', { style: { height: '28px' }, rectWidth: 1280, rectHeight: 28 },
    pageEnv.makeEl('div', { classes: ['favorite-bar-virtual-scroller'] },
      pageEnv.makeEl('button', { attrs: { 'aria-label': '最近' }, text: '最近' })
    )
  );
  const tradePane = pageEnv.makeEl('div', { attrs: { 'data-xxdb-trade-pane': 'true' } });
  const mainWorkspace = pageEnv.makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1360 }, tradePane);
  // Put an extra banner div so mainWorkspace is 4th child, testing resilient findDockHost() beyond :nth-child(3)
  const pageWrapper = pageEnv.makeEl('div', { classes: ['page-wrapper'] },
    headerEl,
    secondaryStrip,
    pageEnv.makeEl('div', { style: { height: '36px' }, rectHeight: 36 }, 'token-info-bar'),
    mainWorkspace
  );
  pageEnv.bodyEl.append(pageWrapper);

  pageEnv.ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({
    'solana:monitor': [
      { kind: 'token', title: 'BONK', avatar: '', age: '3m', mc: '$1.8M', value: '+$2,400', pct: '+12%', down: false, pctDown: false, href: '/token/solana/100001_BonkMint111111111111111111111111111111' }
    ]
  }));

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), pageEnv.ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), pageEnv.ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot.js'), 'utf8'), pageEnv.ctx);
  await new Promise(r => setTimeout(r, 25));

  assert.equal(pageEnv.ctx.xxDebotPrefs.defaults.quickNav, false, 'debot-prefs.js quickNav default must be false');
  assert.equal(pageEnv.doc.querySelector('[data-xxdb-quicknav]'), null, 'Stale [data-xxdb-quicknav] must be removed when sidebar=xxyy');
  assert.equal(pageEnv.doc.querySelector('[data-xxdb-quicknav-pop]'), null, 'Stale [data-xxdb-quicknav-pop] must be removed when sidebar=xxyy');
  assert.equal(secondaryStrip.getAttribute('data-xxdb-topstrip-hidden'), 'true', '28px secondary strip must get data-xxdb-topstrip-hidden="true"');
  assert.equal(secondaryStrip.parentElement, pageWrapper, '28px strip must stay in React parent (hidden via CSS, never detached)');
  assert.equal(headerEl.getAttribute('data-xxdb-topstrip-hidden'), null, '<header> must NEVER get data-xxdb-topstrip-hidden');

  // Even if user turns quickNav option to true while sidebar === 'xxyy', [data-xxdb-quicknav] must STILL NOT render
  await pageEnv.ctx.xxDebotPrefs.opt('quickNav', true);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(pageEnv.doc.querySelector('[data-xxdb-quicknav]'), null, 'quickNav must stay suppressed whenever modes.sidebar === "xxyy"');
  assert.equal(secondaryStrip.getAttribute('data-xxdb-topstrip-hidden'), 'true');

  // Dock mounted in resilient 4th-child flex-row workspace, and clicking /token/... card triggers SPA bridge
  const dock = mainWorkspace.querySelector('[data-xxdb-sb-dock]');
  assert.ok(dock && mainWorkspace.firstElementChild === dock, 'findDockHost must mount dock in flex-row workspace even when not :nth-child(3)');
  const tokCard = dock.querySelector('a[data-xxdb-sb-kind="token"]');
  assert.ok(tokCard, 'Token card rendered in DeBot dock');
  let prevented = false;
  let stopped = false;
  tokCard.dispatchEvent({
    type: 'click',
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    currentTarget: tokCard,
    target: tokCard,
    preventDefault() { prevented = true; },
    stopPropagation() { stopped = true; }
  });
  assert.equal(prevented, true, 'Plain left-click on /token/... must preventDefault');
  assert.equal(stopped, true, 'Plain left-click on /token/... must stopPropagation');
  assert.deepEqual(spaEvents, ['/token/solana/100001_BonkMint111111111111111111111111111111']);
});

// 22. DeBot v1.3.0 Bug 2: Live a._card_b4ks4_1 追踪 Buy/Sell/Transfer classification, valid base64 wallet avatar & clean remark
check('DeBot v1.3.0 Bug 2: a._card_b4ks4_1 strips 买 0 fastbuy noise, classifies 清仓/卖出/买入/转入, keeps base64 avatar & clean remark', () => {
  const { ctx, doc, makeEl, ls } = createTestDomEnv({
    pathname: '/token/robinhood/100001_0x1111111111111111111111111111111111111111',
    origin: 'https://debot.ai',
    hostname: 'debot.ai'
  });
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
  const dh = ctx.xxDebotSidebarHelpers;

  const validIdenticon = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAKElEQVQ4T2NkYGD4z0ABYBw1gGE0DBhGw4BhNAwYRsOAYTQMGAYAAAwAAf8x6X3pAAAAAElFTkSuQmCC';
  assert.ok(validIdenticon.length >= 64);

  function makeFastBuyNoise() {
    return makeEl('div', { classes: ['_fastbuy_b4ks4_10'] },
      makeEl('button', { attrs: { 'data-skip-token-prefetch': 'true' } },
        makeEl('span', { classes: ['fastbuy-button-label'], text: '买 0' })
      )
    );
  }

  function makeLiveTrackCard({ href, walletHref, walletName, avatarSrc, actionText, actionStyle, nativeAmt, symbol, tokLogo, mcText, pnlText, agoText, timeAria }) {
    return makeEl('a', { classes: ['_card_b4ks4_1'], attrs: { href } },
      makeEl('div', { classes: ['_header_b4ks4_5'] },
        makeEl('div', { classes: ['_wallet_b4ks4_20'] },
          makeEl('img', { src: avatarSrc, width: 16 }),
          makeEl('a', { attrs: { href: walletHref } },
            makeEl('span', { classes: ['_wallet-name_b4ks4_25'], text: walletName })
          )
        ),
        makeEl('span', { classes: ['w-min'], attrs: { 'aria-label': timeAria }, text: agoText }),
        makeEl('span', { attrs: { 'aria-label': '利润', style: pnlText.startsWith('-') ? 'color: var(--error-10);' : 'color: var(--success-10);' }, text: pnlText })
      ),
      makeEl('div', { classes: ['_body_b4ks4_12'] },
        makeEl('span', { classes: ['_action_b4ks4_33'], attrs: { style: actionStyle }, text: actionText }),
        makeEl('span', { classes: ['_native-amount_b4ks4_41'], text: nativeAmt }),
        makeEl('a', { attrs: { href } },
          makeEl('img', { src: tokLogo, width: 20 }),
          makeEl('span', { classes: ['_symbol_b4ks4_52'], text: symbol })
        ),
        makeEl('div', { classes: ['_market-cap_b4ks4_60'] }, makeEl('div', { text: mcText }))
      ),
      makeFastBuyNoise()
    );
  }

  // Seed wallet_remarks_cache with bracketed edge case on second wallet to ensure zero bracket / initial-char artifacts
  ls.set('wallet_remarks_cache', JSON.stringify({
    '0xaaaa111111111111111111111111111111111111': { remark: '砸盘波段rootai地址', color: '#f2c366' },
    '0xbbbb222222222222222222222222222222222222': { remark: '砸[ 砸盘波段rootai地址 ]', color: '#86d99f' }
  }));

  const sellClearCard = makeLiveTrackCard({
    href: '/token/robinhood/100001_0xalex111111111111111111111111111111111111',
    walletHref: '/address/robinhood/0xaaaa111111111111111111111111111111111111',
    walletName: '砸盘波段rootai地址',
    avatarSrc: validIdenticon,
    actionText: '清仓',
    actionStyle: 'color: var(--error-10);',
    nativeAmt: '0.0687',
    symbol: 'ALEXANDRIA',
    tokLogo: 'https://cdn.debot.ai/tok/alexandria.png',
    mcText: '$342K',
    pnlText: '-24.6%',
    agoText: '6s',
    timeAria: '12/02 08:15:30'
  });

  const sellRegularCard = makeLiveTrackCard({
    href: '/token/base/100001_0xowb2222222222222222222222222222222222222',
    walletHref: '/address/base/0xbbbb222222222222222222222222222222222222',
    walletName: '砸[ 砸盘波段rootai地址 ]',
    avatarSrc: validIdenticon,
    actionText: '卖出',
    actionStyle: 'color: var(--error-10);',
    nativeAmt: '0.15',
    symbol: 'OWB',
    tokLogo: 'https://cdn.debot.ai/tok/owb.png',
    mcText: '$1.9M',
    pnlText: '+42.1%',
    agoText: '12s',
    timeAria: '12/02 08:15:24'
  });

  const buyAddCard = makeLiveTrackCard({
    href: '/token/base/100001_0xowb2222222222222222222222222222222222222',
    walletHref: '/address/base/0xcccc333333333333333333333333333333333333',
    walletName: '聪明钱加仓王',
    avatarSrc: validIdenticon,
    actionText: '加仓',
    actionStyle: 'color: var(--success-10);',
    nativeAmt: '0.52',
    symbol: 'OWB',
    tokLogo: 'https://cdn.debot.ai/tok/owb.png',
    mcText: '$1.9M',
    pnlText: '+18.0%',
    agoText: '19s',
    timeAria: '12/02 08:15:17'
  });

  const transferInCard = makeLiveTrackCard({
    href: '/token/base/100001_0xowb2222222222222222222222222222222222222',
    walletHref: '/address/base/0xdddd444444444444444444444444444444444444',
    walletName: '中转钱包D',
    avatarSrc: validIdenticon,
    actionText: '转入',
    actionStyle: 'color: var(--trans-10);',
    nativeAmt: '1.2',
    symbol: 'OWB',
    tokLogo: 'https://cdn.debot.ai/tok/owb.png',
    mcText: '$1.9M',
    pnlText: '',
    agoText: '25s',
    timeAria: '12/02 08:15:11'
  });

  const feedRoot = makeEl('div', {}, sellClearCard, sellRegularCard, buyAddCard, transferInCard);
  const trackDoc = {
    defaultView: { localStorage: ctx.localStorage, getComputedStyle: () => ({}) },
    querySelector: sel => feedRoot.querySelector(sel),
    querySelectorAll: sel => feedRoot.querySelectorAll(sel)
  };

  const parsed = dh.readDeBotTrack(trackDoc, 'robinhood', dh.readDeBotWalletRemarks(ctx.localStorage));
  assert.equal(parsed.length, 4, 'All 4 live _card_b4ks4_1 cards must parse');

  // 1) 清仓 card -> sell (down: true), NEVER green buy despite trailing 买 0
  assert.equal(parsed[0].side, 'sell', '清仓 card with 买 0 button MUST parse as sell');
  assert.equal(parsed[0].dir, 'sell');
  assert.equal(parsed[0].down, true);
  assert.equal(parsed[0].sideText, '清仓');
  assert.equal(parsed[0].maker, '砸盘波段rootai地址');
  assert.equal(parsed[0].walletAvatar, validIdenticon, 'Valid >=64-char data:image/png;base64 wallet identicon preserved');
  assert.equal(parsed[0].symbol, 'ALEXANDRIA', 'Real token symbol ALEXANDRIA, NOT wallet remark');
  assert.equal(parsed[0].amount, '0.0687 ETH', 'robinhood chain native amount gets ETH unit');
  assert.equal(parsed[0].mc, '$342K');
  assert.equal(parsed[0].pnl, '-24.6%');
  assert.equal(parsed[0].pnlDown, true);
  assert.equal(parsed[0].ago, '6s');
  assert.equal(parsed[0].time, '12/02 08:15:30');

  // 2) 卖出 card with 砸[ 砸盘波段rootai地址 ] -> sell + stripped clean remark
  assert.equal(parsed[1].side, 'sell', '卖出 card with 买 0 button MUST parse as sell');
  assert.equal(parsed[1].down, true);
  assert.equal(parsed[1].maker, '砸盘波段rootai地址', '砸[ ... ] artifact stripped to clean remark');
  assert.equal(parsed[1].symbol, 'OWB');
  assert.equal(parsed[1].amount, '0.15 ETH');

  // 3) 加仓 card -> buy
  assert.equal(parsed[2].side, 'buy');
  assert.equal(parsed[2].down, false);
  assert.equal(parsed[2].symbol, 'OWB');

  // 4) 转入 card -> transfer (NOT buy, NOT sell)
  assert.equal(parsed[3].side, 'transfer', '转入 card MUST parse as transfer, NEVER buy');
  assert.notEqual(parsed[3].side, 'buy');
  assert.equal(parsed[3].down, false);
  assert.equal(dh.filterTrackItems(parsed, { sides: ['buy'], amtOn: false, minAmt: '' }, 'ETH').length, 1, 'Buy filter must exclude sell AND transfer');
  assert.equal(dh.filterTrackItems(parsed, { sides: ['sell'], amtOn: false, minAmt: '' }, 'ETH').length, 2, 'Sell filter must return both 清仓 and 卖出');
  assert.equal(dh.filterTrackItems(parsed, { sides: ['transfer_in'], amtOn: false, minAmt: '' }, 'ETH').length, 1, 'Transfer-in filter must return 转入 card');
  assert.equal(dh.filterTrackItems(parsed, { sides: ['buy', 'transfer_in'], amtOn: false, minAmt: '' }, 'ETH').length, 2, 'Multi-select buy+transfer_in returns both');

  // Mount into live DeBot sidebar DOM and inspect rendered track cards
  ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({ 'all:track': parsed }));
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
  const mainPane = makeEl('div', { style: { flex: '1 1 0%' } });
  const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1280 }, mainPane);
  doc.body.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header', {}), makeEl('div', {}, rowHost)));

  ctx.xxDebotSidebarHelpers.renderDeBotSidebar(true, 'zh', {
    sidebarCols: [{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'all', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }]
  });
  const renderedCards = rowHost.querySelectorAll('[data-xxdb-sb-kind="track"]');
  assert.equal(renderedCards.length, 4);
  assert.equal(renderedCards[0].getAttribute('data-side'), 'sell');
  assert.equal(renderedCards[0].getAttribute('data-down'), 'true');
  assert.equal(renderedCards[2].getAttribute('data-side'), 'buy');
  assert.equal(renderedCards[3].getAttribute('data-side'), 'transfer');
  assert.equal(renderedCards[3].getAttribute('data-down'), 'false');

  for (const rc of [renderedCards[0], renderedCards[1]]) {
    const txtContent = rc.textContent;
    assert.ok(txtContent.includes('砸盘波段rootai地址'), 'Rendered card shows wallet remark');
    assert.equal(txtContent.includes('砸['), false, 'ZERO 砸[ initial-char bracket artifact');
    assert.equal(txtContent.includes('['), false, 'ZERO [ bracket artifact in rendered remark');
    assert.equal(txtContent.includes('买 0'), false, 'ZERO 买 0 fastbuy button leakage');
    const wavImg = rc.querySelector('.xxdb-sb-av-wallet img');
    assert.equal(wavImg?.getAttribute('src'), validIdenticon, 'Rendered wallet avatar <img> uses base64 identicon');
  }
  assert.equal(renderedCards[0].querySelector('.xxdb-sb-tok-pill em')?.textContent, 'ALEXANDRIA');
  assert.equal(renderedCards[1].querySelector('.xxdb-sb-tok-pill em')?.textContent, 'OWB');
});

// 23. DeBot v1.3.0 Bug 3: 推特 nested quote dedup + noise strip + single xTracker iframe + /api/dashboard/token/market/metrics enricher
await checkAsync('DeBot v1.3.0 Bug 3: 推特 nested [data-twitter-token-address-card] quote dedup, noise strip, 1 xTracker iframe & market/metrics API', async () => {
  const { ctx, doc, bodyEl, makeEl, ls } = createTestDomEnv({
    pathname: '/token/base/100001_0xbasecat1111111111111111111111111111111111',
    origin: 'https://debot.ai',
    hostname: 'debot.ai'
  });

  // Mock live /api/dashboard/token/market/metrics endpoint with concurrency tracking
  const fetchedUrls = [];
  const fetchedOpts = [];
  let inFlight = 0;
  let maxConcurrentSeen = 0;
  ctx.fetch = async (url, opts = {}) => {
    fetchedUrls.push(String(url));
    fetchedOpts.push(opts);
    inFlight++;
    if (inFlight > maxConcurrentSeen) maxConcurrentSeen = inFlight;
    await new Promise(r => setTimeout(r, 10));
    inFlight--;
    return {
      ok: true,
      status: 200,
      async json() {
        if (String(url).includes('0xbasecat')) {
          return {
            code: 0,
            data: {
              price: 0.0041956,
              mkt_cap: 4195666,
              metrics: {
                '5m': { percent: 0 },
                '1h': { percent: 0.008543 },
                '24h': { percent: -0.071424 }
              }
            }
          };
        }
        return {
          code: 0,
          data: {
            price: 0.001,
            mkt_cap: 850000,
            metrics: {
              '5m': { percent: 0.025 },
              '1h': { percent: -0.012 },
              '24h': { percent: 0.15 }
            }
          }
        };
      }
    };
  };

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
  const dh = ctx.xxDebotSidebarHelpers;

  // (a) Nested [data-twitter-token-address-card="true"] live fixture with 监控删推 / 订阅账号 / 139K / 备注 / 查看原帖 / 买 0 noise
  const innerQuotedCard = makeEl('div', { attrs: { 'data-twitter-token-address-card': 'true' } },
    makeEl('div', {},
      makeEl('a', { attrs: { title: 'Vitalik Buterin', href: 'https://x.com/VitalikButerin' } },
        makeEl('img', { src: 'https://pbs.twimg.com/profile_images/vitalik.jpg', width: 24 }),
        makeEl('span', { text: 'Vitalik Buterin' })
      ),
      makeEl('a', { attrs: { 'aria-label': 'X @VitalikButerin', href: 'https://x.com/VitalikButerin' }, text: '@VitalikButerin' }),
      makeEl('span', { classes: ['w-min'], attrs: { 'aria-label': '12/02 08:10:00' }, text: '5m' }),
      makeEl('button', { attrs: { 'aria-label': '监控删推' }, text: '监控删推' }),
      makeEl('button', { attrs: { 'aria-label': '订阅账号' }, text: '订阅账号' }),
      makeEl('span', { attrs: { 'aria-label': '推特粉丝数' }, text: '5.4M' })
    ),
    makeEl('div', { text: 'Onchain cats are scaling fast on L2' }),
    makeEl('a', { attrs: { href: '/token/base/100001_0xbasecat1111111111111111111111111111111111' } },
      makeEl('span', { classes: ['_symbol_b4ks4_52'], text: 'BASECAT' })
    ),
    makeEl('a', { attrs: { 'aria-label': '查看原帖', href: 'https://x.com/VitalikButerin/status/189000000111' }, text: '查看原帖' })
  );

  const outerTweetCard = makeEl('div', { attrs: { 'data-twitter-token-address-card': 'true' } },
    makeEl('div', {},
      makeEl('a', { attrs: { title: 'Base Builder', href: 'https://x.com/base_builder' } },
        makeEl('img', { src: 'https://pbs.twimg.com/profile_images/builder.jpg', width: 32 }),
        makeEl('span', { text: 'Base Builder' })
      ),
      makeEl('a', { attrs: { 'aria-label': 'X @base_builder', href: 'https://x.com/base_builder' }, text: '@base_builder' }),
      makeEl('span', { classes: ['w-min'], attrs: { 'aria-label': '12/02 08:20:09' }, text: '4s' }),
      makeEl('button', { attrs: { 'aria-label': '监控删推' }, text: '监控删推' }),
      makeEl('button', { attrs: { 'aria-label': '订阅账号' }, text: '订阅账号' }),
      makeEl('button', { attrs: { 'aria-label': '备注' }, text: '备注' }),
      makeEl('span', { attrs: { 'aria-label': '推特粉丝数' }, text: '139K' })
    ),
    makeEl('div', { text: '引用' }),
    makeEl('div', { text: 'Big Basecat momentum right now!' }),
    innerQuotedCard,
    makeEl('a', { attrs: { href: 'https://x.com/base_builder/status/189000999888' }, text: '↗' }),
    makeEl('a', { attrs: { 'aria-label': '查看原帖', href: 'https://x.com/base_builder/status/189000999888' }, text: '查看原帖' }),
    makeEl('div', { classes: ['_fastbuy_b4ks4_10'] }, makeEl('span', { classes: ['fastbuy-button-label'], text: '买 0' }))
  );

  const xFeedHost = makeEl('div', {}, outerTweetCard);
  const xDoc = {
    defaultView: { getComputedStyle: () => ({}) },
    querySelector: sel => xFeedHost.querySelector(sel),
    querySelectorAll: sel => xFeedHost.querySelectorAll(sel)
  };

  const tweets = dh.readDeBotTwitter(xDoc, 'base');
  assert.equal(tweets.length, 1, 'Nested [data-twitter-token-address-card] MUST NOT create a duplicate top-level item');
  const tw = tweets[0];
  assert.equal(tw.author, 'Base Builder');
  assert.equal(tw.handle, '@base_builder');
  assert.equal(tw.authorAvatar, 'https://pbs.twimg.com/profile_images/builder.jpg');
  assert.equal(tw.ago, '4s');
  assert.equal(tw.timestamp, '12/02 08:20:09');
  assert.equal(tw.tweetUrl, 'https://x.com/base_builder/status/189000999888');
  assert.equal(tw.body, 'Big Basecat momentum right now!');
  for (const noise of ['监控删推', '订阅账号', '139K', '备注', '查看原帖', '买 0', 'Onchain cats']) {
    assert.equal(tw.body.includes(noise), false, `Outer tweet body must strip "${noise}", got: ${tw.body}`);
  }
  assert.ok(tw.quoted, 'Nested card must become tw.quoted');
  assert.equal(tw.quoted.author, 'Vitalik Buterin');
  assert.equal(tw.quoted.handle, '@VitalikButerin');
  assert.equal(tw.quoted.tweetUrl, 'https://x.com/VitalikButerin/status/189000000111', '[aria-label="查看原帖"] status link must still resolve tweetUrl');
  assert.equal(tw.quoted.text, 'Onchain cats are scaling fast on L2');
  assert.equal(tw.quoted.text.includes('监控删推'), false);
  assert.equal(tw.tokens.length, 1);
  assert.equal(tw.tokens[0].symbol, 'BASECAT');

  // Rolling stream mergeStreamItems up to 120 items
  const stream1 = dh.mergeStreamItems([], tweets, 120);
  assert.equal(stream1.items.length, 1);
  const newerTweet = { ...tw, handle: '@new_kol', author: 'New KOL', body: 'Second call', tweetUrl: 'https://x.com/new_kol/status/189001000222', ago: '1s' };
  const stream2 = dh.mergeStreamItems(stream1.items, [newerTweet, { ...tw, ago: '15s' }], 120);
  assert.equal(stream2.items.length, 2);
  assert.equal(stream2.items[0].handle, '@new_kol');
  assert.equal(stream2.items[1].ago, '15s');
  assert.deepEqual(plain(stream2.newKeys), ['tw:status:189001000222']);

  // Mount two twitter columns + pre-existing duplicate xTracker iframe -> verify strictly 1 xTracker iframe & .xxdb-quote rendered
  ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({ 'base:twitter:all': stream2.items, 'base:twitter:mine': stream2.items }));
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
  const dh2 = ctx.xxDebotSidebarHelpers;

  const dupFrame1 = makeEl('iframe', { attrs: { 'data-xxdb-sb-frame': 'twitter', src: 'https://debot.ai/popout/xTracker' } });
  const dupFrame2 = makeEl('iframe', { attrs: { 'data-xxdb-sb-frame': 'twitter', src: 'https://debot.ai/popout/xTracker/' } });
  bodyEl.append(dupFrame1, dupFrame2);
  const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1400 }, makeEl('div', {}));
  bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header', {}), makeEl('div', {}, rowHost)));

  const savedFetchForX = ctx.fetch;
  ctx.fetch = undefined;
  dh2.renderDeBotSidebar(true, 'zh', {
    sidebarCols: [
      { id: 'c1', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 320, xSub: 'all', cfg: false },
      { id: 'c2', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 320, xSub: 'mine', cfg: false }
    ]
  });
  const xFrames = doc.querySelectorAll('iframe[data-xxdb-sb-frame]').filter(f => String(f.getAttribute('src') || '').includes('xTracker'));
  assert.equal(xFrames.length, 1, 'Must deduplicate feeder iframes strictly by normalized URL (at most 1 xTracker iframe)');
  assert.ok(rowHost.querySelector('.xxdb-quote'), 'Quoted tweet must render inside .xxdb-quote block');
  dh2.renderDeBotSidebar(false);
  ctx.fetch = savedFetchForX;

  // (b) history_bar 最近浏览 + fetchDebotTokenMetrics('/api/dashboard/token/market/metrics?...') enrichment + concurrency <= 4
  const histEntries = [
    { chain: 'base', address: '0xbasecat1111111111111111111111111111111111', pair: '0xpairbasecat', symbol: 'Basecat' }
  ];
  for (let i = 0; i < 6; i++) {
    histEntries.push({ chain: 'base', address: `0xextra000000000000000000000000000000000${i}`, symbol: `TOK${i}` });
  }
  ls.set('history_bar', JSON.stringify(histEntries));

  const recentBefore = dh2.readDeBotRecent(doc, 'base', ctx.localStorage);
  assert.equal(recentBefore.length, 7);
  assert.equal(recentBefore[0].title, 'Basecat');
  assert.equal(recentBefore[0].pct, '', 'Before metrics fetch, history_bar without pct must not invent one');

  await dh2.fetchDebotTokenMetrics(recentBefore, { chain: 'base' });
  assert.ok(fetchedUrls.some(u => u.startsWith('/api/dashboard/token/market/metrics?') && u.includes('chain=base') && u.includes('token=0xbasecat1111111111111111111111111111111111') && u.includes('pair=0xpairbasecat')));
  assert.equal(fetchedOpts[0]?.credentials, 'include', 'Metrics fetch must pass credentials: "include"');
  assert.ok(maxConcurrentSeen <= 4, `Metrics enricher concurrency must be <= 4, saw ${maxConcurrentSeen}`);

  const basecat = recentBefore[0];
  assert.equal(basecat.mc, '$4.2M', 'mkt_cap 4195666 formats to $4.2M');
  assert.equal(dh2.resolveTokenDisplayPct(basecat, '5m').text, '0%');
  assert.equal(dh2.resolveTokenDisplayPct(basecat, '1h').text, '+0.85%', '0.008543 * 100 -> +0.85%');
  assert.equal(dh2.resolveTokenDisplayPct(basecat, '1h').down, false);
  assert.equal(dh2.resolveTokenDisplayPct(basecat, '24h').text, '-7.14%', '-0.071424 * 100 -> -7.14%');
  assert.equal(dh2.resolveTokenDisplayPct(basecat, '24h').down, true);
  assert.equal(basecat.pct, '-7.14%');
  assert.equal(basecat.pctDown, true);

  // Second call within 25s TTL must hit memory/sessionStorage cache with ZERO extra fetches
  const countAfterFirst = fetchedUrls.length;
  const freshRecentFromCache = dh2.readDeBotRecent(doc, 'base', ctx.localStorage);
  assert.equal(freshRecentFromCache[0].mc, '$4.2M', 'readDeBotRecent hydrates immediately from 25s metrics cache');
  assert.equal(dh2.resolveTokenDisplayPct(freshRecentFromCache[0], '1h').text, '+0.85%');
  await dh2.fetchDebotTokenMetrics(freshRecentFromCache, { chain: 'base' });
  assert.equal(fetchedUrls.length, countAfterFirst, '25s metrics cache must prevent redundant network calls');

  // Direct 0ms /hot & /favorite table reader (td[data-column="market_info.percent_5m|1h|24h"] & mkt_cap)
  const hotTable = makeEl('table', {},
    makeEl('tbody', {},
      makeEl('tr', {},
        makeEl('td', {}, makeEl('a', { attrs: { href: '/token/solana/100001_HotMint1111111111111111111111111111111' } }, 'HOT1')),
        makeEl('td', { attrs: { 'data-column': 'market_info.mkt_cap' }, text: '$9.8M' }),
        makeEl('td', { attrs: { 'data-column': 'market_info.percent_5m' }, text: '+4.2%' }),
        makeEl('td', { attrs: { 'data-column': 'market_info.percent_1h' }, text: '-1.8%' }),
        makeEl('td', { attrs: { 'data-column': 'market_info.percent_24h' }, text: '+63.5%' })
      )
    )
  );
  const hotDoc = { querySelector: s => hotTable.querySelector(s), querySelectorAll: s => hotTable.querySelectorAll(s) };
  const hotItems = dh2.readDeBotTrending(hotDoc, 'solana');
  assert.equal(hotItems.length, 1);
  assert.equal(hotItems[0].mc, '$9.8M');
  assert.equal(dh2.resolveTokenDisplayPct(hotItems[0], '5m').text, '+4.2%');
  assert.equal(dh2.resolveTokenDisplayPct(hotItems[0], '1h').text, '-1.8%');
  assert.equal(dh2.resolveTokenDisplayPct(hotItems[0], '24h').text, '+63.5%');
});

// 24. Bug 4: Adaptive Responsive Columns (200px..620px) @container rules in BOTH sidebar.css and debot-sidebar.css
check('Bug 4: sidebar.css and debot-sidebar.css define inline-size @container (200..620px) single-row tabs, content-visibility & zero narrow title caps', () => {
  const gmgnCss = fs.readFileSync(path.join(ROOT, 'sidebar.css'), 'utf8');
  const debotCss = fs.readFileSync(path.join(ROOT, 'debot-sidebar.css'), 'utf8');

  // GMGN container query checks
  assert.ok(/aside\[data-xxsb\][\s\S]*?container-type\s*:\s*inline-size/i.test(gmgnCss), 'sidebar.css aside[data-xxsb] must set container-type: inline-size');
  assert.ok(/container-name\s*:\s*xxsb-col/i.test(gmgnCss), 'sidebar.css must name container xxsb-col');
  const gmgnNarrow = cssBlockAfter(gmgnCss, '@container xxsb-col (max-width: 259px)');
  assert.ok(gmgnNarrow, 'sidebar.css must include @container xxsb-col (max-width: 259px)');
  assert.equal(/repeat\(\s*3\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/i.test(gmgnNarrow), false, 'GMGN narrow container must NOT switch tabs to 3x2 grid');
  assert.ok(/\[data-xxsb-part="tabs"\][\s\S]*?grid-template-columns\s*:\s*repeat\(\s*var\(--xxsb-tab-cols/i.test(gmgnCss), 'GMGN tabs must use single-row --xxsb-tab-cols grid');
  assert.ok(/content-visibility\s*:\s*auto/i.test(gmgnCss), 'sidebar.css must apply content-visibility: auto on list rows');

  // DeBot container query checks
  assert.ok(/aside\[data-xxdb-sb\][\s\S]*?container-type\s*:\s*inline-size/i.test(debotCss), 'debot-sidebar.css aside[data-xxdb-sb] must set container-type: inline-size');
  assert.ok(/container-name\s*:\s*xxdb-col/i.test(debotCss), 'debot-sidebar.css must name container xxdb-col');
  const debotNarrow = cssBlockAfter(debotCss, '@container xxdb-col (max-width: 259px)');
  assert.ok(debotNarrow, 'debot-sidebar.css must include @container xxdb-col (max-width: 259px)');
  assert.equal(/repeat\(\s*3\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/i.test(debotNarrow), false, 'DeBot narrow container must NOT switch tabs to 3x2 grid');
  assert.ok(/\[data-xxdb-sb-part="tabs"\][\s\S]*?grid-template-columns\s*:\s*repeat\(\s*var\(--xxdb-tab-cols/i.test(debotCss), 'DeBot tabs must use single-row --xxdb-tab-cols grid');
  assert.ok(/content-visibility\s*:\s*auto/i.test(debotCss), 'debot-sidebar.css must apply content-visibility: auto on list rows');

  // Ensure neither stylesheet puts narrow fixed max-width (<220px) caps on token titles or wallet remark buttons
  for (const [label, css, selRe] of [
    ['sidebar.css title', gmgnCss, /aside\[data-xxsb\]\s*\[data-xxsb-part="title"\]\s*\{([^}]+)\}/i],
    ['debot-sidebar.css title', debotCss, /aside\[data-xxdb-sb\]\s*\[data-xxdb-sb-part="title"\]\s*\{([^}]+)\}/i],
    ['debot-sidebar.css wallet-btn', debotCss, /\.xxdb-sb-wallet-btn\s*\{([^}]+)\}/i]
  ]) {
    const body = css.match(selRe)?.[1] || '';
    const mw = body.match(/max-width\s*:\s*(\d+)px/i);
    assert.equal(mw, null, `${label} must not cap width with fixed px (${mw?.[0] || ''})`);
  }
});

// 25. Bug 5 (DeBot parity): debot-prefs.js tokSort + sortTokenItems/resolveTokenDisplayPct + live [data-xxdb-sb-part="sortbar"] DOM
await checkAsync('DeBot v1.3.0 Bug 5: debot-prefs tokSort, sortTokenItems/resolveTokenDisplayPct & [data-xxdb-sb-part="sortbar"] DOM updates % badge', async () => {
  const { ctx, bodyEl, makeEl, ls } = createTestDomEnv({
    pathname: '/token/solana/100001_So11111111111111111111111111111111111111112',
    origin: 'https://debot.ai',
    hostname: 'debot.ai'
  });
  const store = {};
  ctx.navigator = { language: 'zh-CN' };
  ctx.chrome = makeChromeStore(store);

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
  const dp = ctx.xxDebotPrefs;
  const dh = ctx.xxDebotSidebarHelpers;

  // (a) debot-prefs.js cleanTokSort + addCol + persistence parity
  assert.equal(typeof dp.cleanTokSort, 'function', 'xxDebotPrefs.cleanTokSort must be exported');
  assert.deepEqual(plain(dp.cleanTokSort(null)), { period: '24h', dir: 'none' });
  assert.deepEqual(plain(dp.cleanTokSort({ period: '5m', dir: 'desc' })), { period: '5m', dir: 'desc' });
  assert.deepEqual(plain(dp.cleanTokSort({ period: '1h', dir: 'asc' })), { period: '1h', dir: 'asc' });
  assert.deepEqual(plain(dp.cleanTokSort({ period: '99h', dir: 'random' })), { period: '24h', dir: 'none' });

  let snap;
  await dp.watch((m, l, p, opts) => { snap = opts; });
  assert.deepEqual(plain(snap.sidebarCols[0].tokSort), { period: '24h', dir: 'none' });
  await dp.addCol('recent');
  assert.equal(snap.sidebarCols.length, 2);
  assert.deepEqual(plain(snap.sidebarCols[1].tokSort), { period: '24h', dir: 'none' }, 'DeBot addCol includes default tokSort');

  const custom = plain(snap.sidebarCols);
  custom[0].tokSort = { period: '5m', dir: 'asc' };
  custom[1].tokSort = { period: 'invalid', dir: 'invalid' };
  await dp.setCols(custom);
  assert.deepEqual(plain(snap.sidebarCols[0].tokSort), { period: '5m', dir: 'asc' });
  assert.deepEqual(plain(snap.sidebarCols[1].tokSort), { period: '24h', dir: 'none' });
  assert.deepEqual(plain(store.debot_sidebarCols[0].tokSort), { period: '5m', dir: 'asc' });

  // Verify localStorage fallback preserves tokSort too
  const lsOnlyCtx = { navigator: { language: 'zh-CN' }, localStorage: ctx.localStorage, globalThis: null };
  lsOnlyCtx.globalThis = lsOnlyCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), lsOnlyCtx);
  let lsSnap;
  await lsOnlyCtx.xxDebotPrefs.watch((m, l, p, opts) => { lsSnap = opts; });
  assert.deepEqual(plain(lsSnap.sidebarCols[0].tokSort), { period: '5m', dir: 'asc' });

  // (b) Pure sortTokenItems & resolveTokenDisplayPct contract parity
  assertSortContract('DeBot', dh.sortTokenItems, dh.resolveTokenDisplayPct);

  // (c) Live DeBot [data-xxdb-sb-part="sortbar"] DOM interaction & badge update
  const debotFixture = SORT_FIXTURE().map(it => ({
    ...it,
    href: it.href.replace('/sol/token/', '/token/solana/100001_')
  }));
  ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({
    'solana:fav': debotFixture,
    'solana:monitor': [
      {
        kind: 'token', title: 'DBMON', avatar: '', age: '2m', mc: '$1.4M', value: '+$3,200', pct: '+14.2%',
        pct5m: '-1.5%', pct1h: '+6.8%', pct24h: '+14.2%',
        down: false, pctDown: false, href: '/token/solana/100001_DbMon1111111111111111111111111111111',
        wallets: [{ remark: '聪明钱1', color: '#86d99f', action: '买入', time: '2m', inflow: '+$3,200', address: 'So11111111111111111111111111111111111111112' }]
      }
    ]
  }));
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
  const dhLive = ctx.xxDebotSidebarHelpers;

  const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1400 }, makeEl('div', {}));
  bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header', {}), makeEl('div', {}, rowHost)));

  await dp.setCols([
    { id: 'c1', tabs: ['fav', 'track'], active: 'fav', collapsed: false, width: 300, xSub: 'all', cfg: false, trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } },
    { id: 'c2', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 300, xSub: 'all', cfg: false, trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
  ]);
  await dp.watch((m, l, p, opts) => dhLive.renderDeBotSidebar(p.sidebar === 'xxyy', l, opts));

  const asides = rowHost.querySelectorAll('aside[data-xxdb-sb]');
  assert.equal(asides.length, 2);
  const favAside = asides[0];
  const sortbar = favAside.querySelector('[data-xxdb-sb-part="sortbar"]');
  assert.ok(sortbar && !sortbar.hidden, 'DeBot fav column must render visible [data-xxdb-sb-part="sortbar"]');

  const pill = p => sortbar.querySelector(`[data-xxdb-sort-period="${p}"]`) || sortbar.querySelector(`[data-sort-period="${p}"]`);
  const reset = sortbar.querySelector('[data-xxdb-sort-reset="true"]') || sortbar.querySelector('[data-sort-default="true"]');
  assert.ok(pill('5m') && pill('1h') && pill('24h') && reset, 'DeBot sortbar must render 5m/1h/24h pills and 默认 reset');

  const rowTitles = () => favAside.querySelectorAll('a[data-xxdb-sb-kind="token"]').map(r => r.querySelector('[data-xxdb-sb-part="title"]')?.textContent || '');
  const badgeFor = title => {
    const r = favAside.querySelectorAll('a[data-xxdb-sb-kind="token"]').find(x => x.querySelector('[data-xxdb-sb-part="title"]')?.textContent === title);
    const b = r?.querySelector('[data-xxdb-sb-part="pct"]');
    return b ? { text: b.textContent, down: b.getAttribute('data-pct-down') === 'true', period: b.getAttribute('data-period') } : null;
  };
  const tick = () => new Promise(r => setTimeout(r, 15));

  assert.deepEqual(rowTitles(), ['AAA', 'BBB', 'CCC', 'DDD']);
  assert.deepEqual(badgeFor('AAA'), { text: '+10%', down: false, period: '24h' });
  assert.deepEqual(badgeFor('BBB'), { text: '-4%', down: true, period: '24h' });
  assert.deepEqual(badgeFor('DDD'), { text: '', down: false, period: '24h' }, 'Missing metric must not invent 0%');

  pill('1h').click(); await tick();
  assert.equal(pill('1h').textContent, '1h ↓');
  assert.deepEqual(rowTitles(), ['CCC', 'AAA', 'BBB', 'DDD'], 'DeBot 1h desc with missing last');
  assert.deepEqual(badgeFor('CCC'), { text: '+7%', down: false, period: '1h' });
  assert.deepEqual(badgeFor('AAA'), { text: '-2%', down: true, period: '1h' });
  assert.deepEqual(badgeFor('BBB'), { text: '', down: false, period: '1h' });

  pill('1h').click(); await tick();
  assert.equal(pill('1h').textContent, '1h ↑');
  assert.deepEqual(rowTitles(), ['AAA', 'CCC', 'BBB', 'DDD'], 'DeBot 1h asc with missing last');

  pill('5m').click(); await tick();
  assert.equal(pill('5m').textContent, '5m ↓', 'Clicking inactive period must start at desc (5m ↓)');
  assert.deepEqual(rowTitles(), ['BBB', 'AAA', 'CCC', 'DDD']);
  reset.click(); await tick();
  assert.deepEqual(plain(store.debot_sidebarCols[0].tokSort), { period: '5m', dir: 'none' });
  assert.deepEqual(rowTitles(), ['AAA', 'BBB', 'CCC', 'DDD']);
  assert.deepEqual(badgeFor('AAA'), { text: '+1.5%', down: false, period: '5m' });

  // Monitor column keeps inflow + updates selected-period % badge
  const monAside = asides[1];
  assert.equal(monAside.querySelector('.xxdb-sb-tok-val')?.textContent, '+$3,200');
  assert.equal(monAside.querySelector('.xxdb-sb-tok-pct')?.textContent, '+14.2%');
  monAside.querySelector('[data-xxdb-sb-part="sortbar"] [data-xxdb-sort-period="5m"]').click(); await tick();
  assert.equal(monAside.querySelector('.xxdb-sb-tok-val')?.textContent, '+$3,200');
  assert.equal(monAside.querySelector('.xxdb-sb-tok-pct')?.textContent, '-1.5%');
  assert.equal(monAside.querySelector('.xxdb-sb-tok-pct')?.getAttribute('data-pct-down'), 'true');

  // Sortbar hides when switching column to non-token feed (track)
  const nextCols = plain(store.debot_sidebarCols);
  nextCols[0].active = 'track';
  await dp.setCols(nextCols); await tick();
  assert.equal(favAside.querySelector('[data-xxdb-sb-part="sortbar"]').hidden, true, 'DeBot sortbar hidden on 追踪');
});

// 26. v1.3.1 Single-row 5-column responsive grid (.sb-trbar-checks & .xxdb-sb-tr-sides) & collapsed column CSS guards
check('v1.3.1 single-row 5-column responsive grid (.sb-trbar-checks & .xxdb-sb-tr-sides) with cqi scaling & collapsed guards', () => {
  const gmgnCss = fs.readFileSync(path.join(ROOT, 'sidebar.css'), 'utf8');
  const debotCss = fs.readFileSync(path.join(ROOT, 'debot-sidebar.css'), 'utf8');

  const gmgnChecks = cssBlockAfter(gmgnCss, 'aside[data-xxsb] .sb-trbar-checks');
  assert.ok(gmgnChecks, 'sidebar.css must define aside[data-xxsb] .sb-trbar-checks');
  assert.match(gmgnChecks, /display\s*:\s*grid/i);
  assert.match(gmgnChecks, /grid-template-columns\s*:\s*repeat\(\s*5\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/i);
  assert.match(gmgnChecks, /gap\s*:\s*clamp\(\s*2px\s*,\s*0\.9cqi\s*,\s*4px\s*\)/i);
  assert.equal(/flex-wrap\s*:\s*wrap/i.test(gmgnChecks), false, '.sb-trbar-checks must not flex-wrap');

  const gmgnChk = cssBlockAfter(gmgnCss, 'aside[data-xxsb] .sb-trbar-chk');
  assert.ok(gmgnChk);
  assert.match(gmgnChk, /white-space\s*:\s*nowrap/i);
  assert.match(gmgnChk, /overflow\s*:\s*hidden/i);
  assert.match(gmgnChk, /font-size\s*:\s*clamp\(\s*9\.5px\s*,\s*3\.5cqi\s*,\s*11px\s*\)/i);

  const gmgnBox = cssBlockAfter(gmgnCss, 'aside[data-xxsb] .sb-trbar-chkbox');
  assert.ok(gmgnBox);
  assert.match(gmgnBox, /width\s*:\s*clamp\(\s*8px\s*,\s*2\.8cqi\s*,\s*11px\s*\)/i);
  assert.match(gmgnBox, /height\s*:\s*clamp\(\s*8px\s*,\s*2\.8cqi\s*,\s*11px\s*\)/i);

  const gmgnAmtChk = cssBlockAfter(gmgnCss, 'aside[data-xxsb] .sb-trbar-amt-chk');
  assert.ok(gmgnAmtChk && /width\s*:\s*auto/i.test(gmgnAmtChk), '.sb-trbar-amt-chk must keep width: auto');

  const gmgnNarrow = cssBlockAfter(gmgnCss, '@container xxsb-col (max-width: 259px)');
  assert.ok(gmgnNarrow);
  assert.equal(/\.sb-trbar-checks\b|\.sb-trbar-chk\b/.test(gmgnNarrow), false, 'GMGN narrow @container must not override 5-col single-row grid');
  assert.ok(gmgnCss.includes('aside[data-xxsb][data-xxsb-collapsed="true"] .sb-head-tag'));
  assert.ok(gmgnCss.includes('aside[data-xxsb][data-xxsb-collapsed="true"] [data-xxsb-part="newpill"]'));

  const dbSides = cssBlockAfter(debotCss, 'aside[data-xxdb-sb] .xxdb-sb-tr-sides {');
  assert.ok(dbSides, 'debot-sidebar.css must define aside[data-xxdb-sb] .xxdb-sb-tr-sides');
  assert.match(dbSides, /display\s*:\s*grid/i);
  assert.match(dbSides, /grid-template-columns\s*:\s*repeat\(\s*5\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/i);
  assert.match(dbSides, /gap\s*:\s*clamp\(\s*2px\s*,\s*0\.9cqi\s*,\s*4px\s*\)/i);

  const dbSide = cssBlockAfter(debotCss, 'aside[data-xxdb-sb] .xxdb-sb-tr-side {');
  assert.ok(dbSide);
  assert.match(dbSide, /white-space\s*:\s*nowrap/i);
  assert.match(dbSide, /overflow\s*:\s*hidden/i);
  assert.match(dbSide, /clamp\(\s*9\.5px\s*,\s*3\.5cqi\s*,\s*11px\s*\)/i);

  const dbBox = cssBlockAfter(debotCss, 'aside[data-xxdb-sb] .xxdb-sb-tr-chkbox');
  assert.ok(dbBox);
  assert.match(dbBox, /width\s*:\s*clamp\(\s*8px\s*,\s*2\.8cqi\s*,\s*11px\s*\)/i);
  assert.match(dbBox, /height\s*:\s*clamp\(\s*8px\s*,\s*2\.8cqi\s*,\s*11px\s*\)/i);

  const dbAmtChk = cssBlockAfter(debotCss, 'aside[data-xxdb-sb] .xxdb-sb-tr-amt-chk');
  assert.ok(dbAmtChk && /width\s*:\s*auto/i.test(dbAmtChk), '.xxdb-sb-tr-amt-chk must keep width: auto');

  const dbNarrow = cssBlockAfter(debotCss, '@container xxdb-col (max-width: 259px)');
  assert.ok(dbNarrow);
  assert.equal(/\.xxdb-sb-tr-sides\b|\.xxdb-sb-tr-side\b(?!-)/.test(dbNarrow), false, 'DeBot narrow @container must not override 5-col single-row grid');
  assert.match(debotCss, /\[data-xxdb-sb-collapsed="true"\][^}]*max-width\s*:\s*28px\s*!important/is);
});

// 27. v1.3.1 DeBot isExcludedChromeEl & empty /favorite isolation vs genuine 60+ rows
check('v1.3.1 DeBot isExcludedChromeEl blocks top history_bar leakage on empty /favorite and parses 60+ genuine rows', () => {
  const { ctx, makeEl } = createTestDomEnv({
    pathname: '/favorite',
    origin: 'https://debot.ai',
    hostname: 'debot.ai'
  });
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
  const dh = ctx.xxDebotSidebarHelpers;

  // (a) Empty /favorite table ("暂无数据") alongside .modernize-1r5zgf3 > .favorite-bar-virtual-scroller
  const stripWrap = makeEl('div', { classes: ['modernize-1r5zgf3'] });
  const scroller = makeEl('div', { classes: ['favorite-bar-virtual-scroller'] });
  const obsTab = makeEl('button', { attrs: { 'aria-label': '观察代币', 'aria-selected': 'true' }, text: '观察代币' });
  for (let i = 0; i < 9; i++) {
    scroller.append(makeEl('a', { attrs: { href: `/token/base/0x000${i}00000000000000000000000000000000000` }, text: `HIST${i} $1.2M +5%` }));
  }
  stripWrap.append(obsTab, scroller);

  const lvnWrap = makeEl('div', { classes: ['modernize-lvn6z4'] },
    makeEl('a', { attrs: { href: '/token/base/0xdeadbeef00000000000000000000000000000001' }, text: 'STRIP $999K' })
  );
  const hiddenStrip = makeEl('div', { attrs: { 'data-xxdb-topstrip-hidden': 'true' } },
    makeEl('a', { attrs: { href: '/token/base/0xdeadbeef00000000000000000000000000000002' }, text: 'HIDSTRIP $111K' })
  );

  assert.equal(dh.isExcludedChromeEl(scroller.children[0]), true, '.favorite-bar-virtual-scroller excluded when allowStrip=false');
  assert.equal(dh.isExcludedChromeEl(scroller.children[0], true), false, '.favorite-bar-virtual-scroller allowed when allowStrip=true');
  assert.equal(dh.isExcludedChromeEl(lvnWrap.children[0]), true, '.modernize-lvn6z4 excluded when allowStrip=false');
  assert.equal(dh.isExcludedChromeEl(hiddenStrip.children[0]), true, 'data-xxdb-topstrip-hidden excluded');

  const emptyTable = makeEl('table', {},
    makeEl('tbody', {}, makeEl('tr', {}, makeEl('td', { text: '暂无数据' })))
  );
  const emptyFavRoot = makeEl('div', {}, stripWrap, lvnWrap, hiddenStrip, emptyTable);
  const emptyFavDoc = {
    location: { pathname: '/favorite' },
    body: emptyFavRoot,
    querySelector: s => emptyFavRoot.querySelector(s),
    querySelectorAll: s => emptyFavRoot.querySelectorAll(s)
  };
  assert.deepEqual(plain(dh.readDeBotFav(emptyFavDoc, 'base')), [], 'Empty /favorite must return [] and NEVER leak top history_bar tokens');

  // (b) Genuine /favorite [role="grid"] with 65 mixed-chain [data-recycler-slot] rows
  const grid = makeEl('div', { attrs: { role: 'grid' } });
  for (let i = 0; i < 65; i++) {
    const ch = i % 2 === 0 ? 'base' : 'bsc';
    const slot = makeEl('div', { attrs: { 'data-recycler-slot': String(i) } },
      makeEl('a', { attrs: { href: `/token/${ch}/0x10000000000000000000000000000000000000${String(i).padStart(2, '0')}` }, text: `FAV${i} $500K +12%` })
    );
    grid.append(slot);
  }
  const fullFavRoot = makeEl('div', {}, lvnWrap, grid);
  const fullFavDoc = {
    location: { pathname: '/favorite' },
    body: fullFavRoot,
    querySelector: s => fullFavRoot.querySelector(s),
    querySelectorAll: s => fullFavRoot.querySelectorAll(s)
  };
  const allFav = dh.readDeBotFav(fullFavDoc, 'base');
  assert.equal(allFav.length, 65, 'Genuine /favorite must parse 65 [data-recycler-slot] rows');
  assert.equal(allFav.some(x => x.title === 'STRIP'), false, 'Strip token inside .modernize-lvn6z4 must stay excluded');
  assert.equal(dh.filterItemsByDebotChain(allFav, 'base').length, 33, '33 matching Base favorite items survive chain filtering');
});

// 28. v1.3.1 GMGN & DeBot feeder frameHeight >= 4800, dynamic virtuoso growth & non-premature mixed-chain scanning
await checkAsync('v1.3.1 GMGN & DeBot frameHeight >= 4800, dynamic virtuoso height & mixed-chain (>24/>30) scanning', async () => {
  // (a) GMGN frameHeight >= 4800 & >24/>30 mixed-chain scanning with caps (monitor:48, fav:60, track:120)
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/So11111111111111111111111111111111111111112' });
    const store = {
      sidebarCols: [
        { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false },
        { id: 'c2', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 288, xSub: 'all', cfg: false }
      ],
      sidebarColsVer: 3
    };
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore(store);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    bodyEl.append(makeEl('main', { clientWidth: 1440 }));
    await ctx.xxPrefs.watch((m, l, p, opts) => ctx.xxSidebarSync(true, l, opts));

    const monFrame = doc.querySelector('iframe[data-xxsb-frame="monitor"]');
    const twFrame = doc.querySelector('iframe[data-xxsb-frame^="twitter"]');
    assert.ok(monFrame && /height:4800px/.test(monFrame.style.cssText), 'GMGN non-twitter feeder frameHeight must be >= 4800px');
    assert.ok(twFrame && /height:3200px/.test(twFrame.style.cssText), 'GMGN twitter feeder frameHeight must be 3200px');

    const h = ctx.xxSidebarHelpers;
    const mkMonCard = (ch, idx) => makeEl('div', { attrs: { 'data-sentry-component': 'MonitorTokenCard' } },
      makeEl('a', { attrs: { href: `/${ch}/token/${ch}tok${idx}` }, text: `${ch.toUpperCase()}${idx}` }),
      makeEl('span', { text: `24h Net Inflow ${ch.toUpperCase()}${idx} 1m MC $100K +$100 +1%` })
    );
    const monMixed = [
      ...Array.from({ length: 35 }, (_, i) => mkMonCard('bsc', i)),
      ...Array.from({ length: 35 }, (_, i) => mkMonCard('sol', i))
    ];
    assert.equal(h.readMonitor({ querySelectorAll: s => s.includes('MonitorTokenCard') ? monMixed : [] }, 'sol').length, 35, 'GMGN readMonitor must scan past 24 BSC rows to return all 35 SOL rows');
    const mon60 = Array.from({ length: 60 }, (_, i) => mkMonCard('sol', i));
    assert.equal(h.readMonitor({ querySelectorAll: s => s.includes('MonitorTokenCard') ? mon60 : [] }, 'sol').length, 48, 'GMGN readMonitor caps at 48');

    const mkWatchRow = (ch, idx) => makeEl('div', { attrs: { 'data-recycler-key': `${ch}${idx}` }, text: `${ch.toUpperCase()}${idx} $100K +5%` },
      makeEl('a', { attrs: { href: `/${ch}/token/${ch}tok${idx}` }, text: `${ch.toUpperCase()}${idx}` })
    );
    const watchMixed = [
      ...Array.from({ length: 30 }, (_, i) => mkWatchRow('bsc', i)),
      ...Array.from({ length: 30 }, (_, i) => mkWatchRow('sol', i))
    ];
    assert.equal(h.readWatch({ querySelectorAll: s => s.includes('data-recycler-key') ? watchMixed : [] }, 'sol').length, 30, 'GMGN readWatch scans past 30 BSC rows');
    const watch70 = Array.from({ length: 70 }, (_, i) => mkWatchRow('sol', i));
    assert.equal(h.readWatch({ querySelectorAll: s => s.includes('data-recycler-key') ? watch70 : [] }, 'sol').length, 60, 'GMGN readWatch caps at 60');

    const mkTrackRow = (ch, idx) => makeEl('a', { attrs: { href: `/${ch}/token/${ch}tok${idx}`, 'data-sentry-component': 'TrackerListItem' }, classes: ['bg-green-400'] },
      makeEl('div', { attrs: { 'data-testid': 'follow-tracking-row-maker' } }, makeEl('a', { attrs: { href: `/${ch}/address/w${idx}` }, text: `W${idx}` })),
      makeEl('span', { attrs: { 'data-testid': 'follow-tracking-row-side' }, text: '买入' }),
      makeEl('div', { attrs: { 'data-testid': 'follow-tracking-row-amount' }, text: '1.5' }, makeEl('span', { dataset: { sentryComponent: ch === 'bsc' ? 'IconBnbBall' : 'IconSolBall' } })),
      makeEl('a', { attrs: { href: `/${ch}/token/${ch}tok${idx}`, 'data-testid': 'follow-tracking-row-symbol' } }, makeEl('span', { classes: ['whitespace-nowrap'], text: `${ch.toUpperCase()}${idx}` })),
      makeEl('span', { attrs: { 'data-testid': 'follow-tracking-row-mc' }, text: 'MC $80K' })
    );
    const trackMixed = [
      ...Array.from({ length: 30 }, (_, i) => mkTrackRow('bsc', i)),
      ...Array.from({ length: 40 }, (_, i) => mkTrackRow('sol', i))
    ];
    assert.equal(h.readTrack({ querySelectorAll: s => s.includes('TrackerListItem') ? trackMixed : [] }, 'sol').length, 40, 'GMGN readTrack scans past 30 BSC rows');
  }

  // (b) DeBot frameHeight >= 5200, dynamic virtuoso scrollHeight growth, >60 mixed-chain Track/Monitor & display caps (48/60/120)
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/address/base/0x1111111111111111111111111111111111111111',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    const store = {};
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore(store);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    const mkDbTrackCard = (ch, idx) => makeEl('div', { classes: ['_card_mix'] },
      makeEl('div', { classes: ['_wallet_mix'] }, makeEl('a', { classes: ['_wallet-name_mix'], attrs: { href: `/address/${ch}/0xwal${idx}` }, text: `W${idx}` })),
      makeEl('span', { classes: ['_action_mix'], text: idx % 2 === 0 ? '买入' : '卖出' }),
      makeEl('span', { classes: ['_native-amount_mix'], text: '1.2' }),
      makeEl('a', { attrs: { href: `/token/${ch}/0x20000000000000000000000000000000000000${String(idx).padStart(2, '0')}` } }, makeEl('span', { classes: ['_symbol_mix'], text: `SYM${idx}` })),
      makeEl('div', { classes: ['_market-cap_mix'], text: '$2.4M' })
    );
    const mix75Root = makeEl('body');
    for (let i = 0; i < 75; i++) {
      const ch = i < 25 ? 'robinhood' : (i < 50 ? 'bsc' : 'base');
      mix75Root.append(mkDbTrackCard(ch, i));
    }
    const mixTrackDoc = {
      location: { pathname: '/popout/track' },
      body: mix75Root,
      defaultView: ctx.window,
      querySelector: s => mix75Root.querySelector(s),
      querySelectorAll: s => mix75Root.querySelectorAll(s)
    };
    const trackAll = dh.readDeBotTrack(mixTrackDoc, 'base');
    assert.equal(trackAll.length, 75, 'DeBot readDeBotTrack scans >60 cards before chain filter');
    assert.equal(dh.filterItemsByDebotChain(trackAll, 'base').length, 25, 'All 25 tail Base track items survive');

    mixTrackDoc.location.pathname = '/track';
    const monAll = dh.readDeBotMonitor(mixTrackDoc, 'base');
    assert.equal(monAll.length, 75, 'DeBot readDeBotMonitor aggregates >48 track cards before chain filter');
    assert.equal(dh.filterItemsByDebotChain(monAll, 'base').length, 25, 'All 25 tail Base monitor tokens survive');

    const mainPane = makeEl('div', { style: { flex: '1 1 0%' }, rectWidth: 1000, rectHeight: 800 });
    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1280, rectWidth: 1280, rectHeight: 800 }, mainPane);
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', { rectWidth: 1280, rectHeight: 800 }, rowHost)));

    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['track', 'monitor', 'fav'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false },
      { id: 'c2', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false },
      { id: 'c3', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 288, xSub: 'all', cfg: false }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));

    const trFrame = doc.querySelector('iframe[data-xxdb-sb-frame="track"]');
    const monFrame = doc.querySelector('iframe[data-xxdb-sb-frame="monitor"]');
    const twFrame = doc.querySelector('iframe[data-xxdb-sb-frame="twitter"]');
    assert.ok(trFrame && /height:5200px/.test(trFrame.style.cssText), 'DeBot track frameHeight starts at 5200px');
    assert.ok(monFrame && /height:5200px/.test(monFrame.style.cssText), 'DeBot monitor frameHeight starts at 5200px');
    assert.ok(twFrame && /height:3200px/.test(twFrame.style.cssText), 'DeBot twitter frameHeight starts at 3200px');

    const vScroller = makeEl('div', { attrs: { 'data-testid': 'virtuoso-scroller' }, scrollHeight: 6400 });
    for (let i = 0; i < 55; i++) vScroller.append(mkDbTrackCard('base', i));
    const trFrameBody = makeEl('body', {}, vScroller);
    trFrame.contentDocument = {
      location: { pathname: '/popout/track' },
      body: trFrameBody,
      defaultView: ctx.window,
      querySelector: s => trFrameBody.querySelector(s),
      querySelectorAll: s => trFrameBody.querySelectorAll(s)
    };

    const monFrameBody = makeEl('body');
    for (let i = 0; i < 65; i++) {
      monFrameBody.append(makeEl('div', { classes: ['row'] },
        makeEl('a', { attrs: { href: `/token/base/0x30000000000000000000000000000000000000${String(i).padStart(2, '0')}` }, text: `BMON${i} $50K +12%` }),
        makeEl('a', { attrs: { href: `/address/base/0xwal${i}` }, text: `W${i}` })
      ));
    }
    monFrame.contentDocument = {
      location: { pathname: '/popout/signal' },
      body: monFrameBody,
      defaultView: ctx.window,
      querySelector: s => monFrameBody.querySelector(s),
      querySelectorAll: s => monFrameBody.querySelectorAll(s)
    };

    dh.pollAll();
    const asides = rowHost.querySelectorAll('aside[data-xxdb-sb]');
    assert.equal(trFrame.style.height, '6600px', 'DeBot pollAll dynamically grows feeder height for tall virtuoso-scroller');
    assert.equal(asides[0].querySelectorAll('[data-xxdb-sb-kind="track"]').length, 55, 'All 55 Base track cards render cleanly');
    assert.equal(asides[1].querySelectorAll('[data-xxdb-sb-kind="monitor"]').length, 48, 'DeBot monitor caps display at 48');
  }
});

// 29. v1.3.1 DeBot /address/base/... detection + multi-select trFilter (buy/sell/transfer_in/transfer_out + ls reload) + Twitter zero-flicker + sol/bsc/base chain-following
await checkAsync('v1.3.1 DeBot /address/<chain> detection, multi-select trFilter persistence, Twitter no-flicker & sol/bsc/base chain-following', async () => {
  // (a) DeBot /address/<chain>/... & /wallet/<chain>/... chain detection + 0x guard
  {
    const { ctx } = createTestDomEnv({ pathname: '/address/base/0x111', origin: 'https://debot.ai', hostname: 'debot.ai' });
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;
    assert.equal(dh.detectDebotChain('/address/base/0xabc123', ''), 'base');
    assert.equal(dh.detectDebotChain('/wallet/bsc/0xabc123', ''), 'bsc');
    assert.equal(dh.detectDebotChain('/address/0x1234567890abcdef', ''), '', 'Bare 0x address must not be misread as chain');
    assert.equal(dh.detectDebotChain('/favorite', '?chain=base'), 'base');
    assert.equal(dh.unitForDebotChain('https://debot.ai/address/base/0xabc'), 'ETH');
  }

  // (b) GMGN & DeBot multi-select trFilter (buy/sell/transfer_in/transfer_out + amtOn) + localStorage instant persistence on reload
  {
    const sampleItems = [
      { token: 'T1', dir: 'buy', sideText: '买入', amount: '1.2 ETH', nativeAmount: 1.2 },
      { token: 'T2', dir: 'sell', sideText: '卖出', amount: '0.4 ETH', nativeAmount: 0.4 },
      { token: 'T3', dir: 'transfer', sideText: '转入', action: '转入', amount: '3.0 ETH', nativeAmount: 3.0 },
      { token: 'T4', dir: 'transfer', sideText: '转出', action: '转出', amount: '0.8 ETH', nativeAmount: 0.8 }
    ];
    const storage = makeChromeStore({});
    let stallDbSet = false;
    const env1 = createTestDomEnv({ pathname: '/address/base/0x111', origin: 'https://debot.ai', hostname: 'debot.ai' });
    env1.ctx.navigator = { language: 'zh-CN' };
    env1.ctx.chrome = {
      storage: {
        local: {
          get: storage.storage.local.get,
          set: obj => (stallDbSet ? new Promise(() => {}) : storage.storage.local.set(obj))
        },
        onChanged: storage.storage.onChanged
      }
    };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), env1.ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), env1.ctx);
    const dh1 = env1.ctx.xxDebotSidebarHelpers;
    assert.deepEqual(dh1.filterTrackItems(sampleItems, { sides: ['buy', 'transfer_in'], amtOn: false, minAmt: '99' }, 'ETH').map(x => x.token), ['T1', 'T3']);
    assert.equal(dh1.filterTrackItems(sampleItems, { sides: [], amtOn: false, minAmt: '' }, 'ETH').length, 0);

    const rowHost1 = env1.makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1280 }, env1.makeEl('div'));
    env1.bodyEl.append(env1.makeEl('div', { classes: ['page-wrapper'] }, env1.makeEl('header'), env1.makeEl('div', {}, rowHost1)));
    await env1.ctx.xxDebotPrefs.setCols([{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 300, xSub: 'all', cfg: false }]);
    await env1.ctx.xxDebotPrefs.watch((m, l, p, o) => dh1.renderDeBotSidebar(true, l, o));

    stallDbSet = true; // simulate instant unload before chrome.storage.local.set resolves
    const aside1 = rowHost1.querySelector('aside[data-xxdb-sb]');
    aside1.querySelector('.xxdb-sb-tr-side[data-side="sell"]').click();
    aside1.querySelector('.xxdb-sb-tr-side[data-side="transfer_out"]').click();
    const minIn1 = aside1.querySelector('.xxdb-sb-tr-min');
    minIn1.value = '1.5';
    minIn1.dispatchEvent({ type: 'input' });

    const env2 = createTestDomEnv({ pathname: '/address/base/0x111', origin: 'https://debot.ai', hostname: 'debot.ai' });
    env2.ctx.navigator = { language: 'zh-CN' };
    env2.ctx.localStorage.setItem('xxyy_debot_sidebar_cols_v1', env1.ctx.localStorage.getItem('xxyy_debot_sidebar_cols_v1'));
    env2.ctx.chrome = makeChromeStore({});
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), env2.ctx);
    let snap2 = null;
    await env2.ctx.xxDebotPrefs.watch((m, l, p, o) => { snap2 = o; });
    assert.deepEqual(plain(snap2.sidebarCols[0].trFilter), { sides: ['buy', 'transfer_in'], amtOn: true, minAmt: '1.5' });

    // GMGN multi-select localStorage instant persistence even if chrome.storage.local.set stalls
    const gStorage = makeChromeStore({});
    let stallGmgnSet = false;
    const g1 = createTestDomEnv({ pathname: '/base/token/0x111' });
    g1.ctx.navigator = { language: 'zh-CN' };
    g1.ctx.chrome = {
      storage: {
        local: {
          get: gStorage.storage.local.get,
          set: obj => (stallGmgnSet ? new Promise(() => {}) : gStorage.storage.local.set(obj))
        },
        onChanged: gStorage.storage.onChanged
      }
    };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), g1.ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), g1.ctx);
    g1.bodyEl.append(g1.makeEl('main', { clientWidth: 1280 }));
    await g1.ctx.xxPrefs.setCols([{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 300, xSub: 'all', cfg: false }]);
    await g1.ctx.xxPrefs.watch((m, l, p, o) => g1.ctx.xxSidebarSync(true, l, o));
    stallGmgnSet = true;
    const gAside = g1.doc.querySelector('aside[data-xxsb]');
    gAside.querySelector('[data-xxsb-tr-side="buy"]').click();
    gAside.querySelector('[data-xxsb-tr-side="transfer_in"]').click();
    const gMin = gAside.querySelector('[data-xxsb-tr-min]');
    gMin.value = '0.75';
    gMin.dispatchEvent({ type: 'input' });

    const g2 = createTestDomEnv({ pathname: '/base/token/0x111' });
    g2.ctx.navigator = { language: 'zh-CN' };
    g2.ctx.localStorage.setItem('xxyy_gmgn_sidebar_cols_v1', g1.ctx.localStorage.getItem('xxyy_gmgn_sidebar_cols_v1'));
    g2.ctx.chrome = makeChromeStore({});
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), g2.ctx);
    let gSnap2 = null;
    await g2.ctx.xxPrefs.watch((m, l, p, o) => { gSnap2 = o; });
    assert.deepEqual(plain(gSnap2.sidebarCols[0].trFilter), { sides: ['sell', 'transfer_out'], amtOn: true, minAmt: '0.75' });
  }

  // (c) GMGN & DeBot Twitter no-flicker in-place updates + sol/bsc/base chain-following
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/So111' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.localStorage.setItem('KEY_RECENT_VIEW_TOKENS', JSON.stringify([
      { chain: 'sol', address: 'SOL1', symbol: 'SOLREC', mcp: 100000, price: 1, price_24h: 0.9 },
      { chain: 'bsc', address: '0xBSC1', symbol: 'BSCREC', mcp: 200000, price: 2, price_24h: 1.8 },
      { chain: 'base', address: '0xBASE1', symbol: 'BASEREC', mcp: 300000, price: 3, price_24h: 2.7 }
    ]));
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    bodyEl.append(makeEl('main', { clientWidth: 1440 }));
    await ctx.xxPrefs.setCols([
      { id: 'c1', tabs: ['recent', 'track'], active: 'recent', collapsed: false, width: 300, xSub: 'all', cfg: false },
      { id: 'c2', tabs: ['track'], active: 'track', collapsed: false, width: 300, xSub: 'all', cfg: false },
      { id: 'c3', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 300, xSub: 'all', cfg: false }
    ]);
    let gOpts = null;
    await ctx.xxPrefs.watch((m, l, p, o) => { gOpts = o; ctx.xxSidebarSync(true, l, o); });

    const twFrame = doc.querySelector('iframe[data-xxsb-frame^="twitter"]');
    const agoSpan = makeEl('span', { text: '1m' });
    const twBody = makeEl('body', {},
      makeEl('div', { attrs: { 'data-testid': 'x-tracker-root', 'data-sentry-component': 'XTrack' } },
        makeEl('div', { attrs: { role: 'tablist' } },
          makeEl('button', { attrs: { id: 'radix-x-tab-featured', role: 'tab', 'aria-selected': 'true', 'data-state': 'active' }, text: '精选' })
        ),
        makeEl('div', { attrs: { 'data-sentry-component': 'XItemCard' } },
          makeEl('div', { attrs: { 'data-sentry-component': 'XTitleView' } },
            makeEl('img', { attrs: { src: 'https://pbs.twimg.com/a.jpg' }, width: 32 }),
            makeEl('span', { text: 'Alpha' }),
            makeEl('a', { attrs: { href: 'https://x.com/alpha' }, text: '@alpha' }),
            agoSpan
          ),
          makeEl('div', { attrs: { 'data-sentry-component': 'CollapsibleText' } }, makeEl('div', { attrs: { 'data-sentry-element': 'SafeHtml' }, text: 'Steady signal' })),
          makeEl('a', { attrs: { href: 'https://x.com/alpha/status/12345' } })
        )
      )
    );
    twFrame.contentDocument = { body: twBody, defaultView: ctx.window, location: new URL(twFrame.src), readyState: 'complete', querySelector: s => twBody.querySelector(s), querySelectorAll: s => twBody.querySelectorAll(s) };
    twFrame.dispatchEvent({ type: 'load' });
    await new Promise(r => setTimeout(r, 25));

    const asides = doc.querySelectorAll('aside[data-xxsb]');
    const card0 = asides[2].querySelector('[data-xxsb-kind="twitter"]');
    const img0 = card0.querySelector('.sb-tw-av img');
    assert.equal(card0.classList.contains('sb-stream-enter'), false);

    agoSpan.textContent = '2m';
    twFrame.dispatchEvent({ type: 'load' });
    await new Promise(r => setTimeout(r, 25));
    assert.equal(asides[2].querySelector('[data-xxsb-kind="twitter"]'), card0, 'GMGN Twitter card preserved on ago tick');
    assert.equal(asides[2].querySelector('.sb-tw-av img'), img0, 'GMGN Twitter img preserved on ago tick');
    assert.equal(card0.classList.contains('sb-stream-enter'), false, 'GMGN Twitter card must not flash when no new tweet arrives');

    assert.ok(asides[0].querySelector('[data-xxsb-kind="token"]').textContent.includes('SOLREC'));
    assert.equal(asides[1].querySelector('.sb-trbar-unit').textContent, 'SOL');
    ctx.location.pathname = '/bsc/token/0xBSC1';
    ctx.xxSidebarSync(true, 'zh', gOpts);
    assert.ok(asides[0].querySelector('[data-xxsb-kind="token"]').textContent.includes('BSCREC'));
    assert.equal(asides[1].querySelector('.sb-trbar-unit').textContent, 'BNB');
    ctx.location.pathname = '/base/token/0xBASE1';
    ctx.xxSidebarSync(true, 'zh', gOpts);
    assert.ok(asides[0].querySelector('[data-xxsb-kind="token"]').textContent.includes('BASEREC'));
    assert.equal(asides[1].querySelector('.sb-trbar-unit').textContent, 'ETH');
    assert.equal(asides[2].querySelector('[data-xxsb-kind="twitter"]'), card0, 'GMGN Twitter preserved across sol/bsc/base');
  }

  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/address/solana/So111', origin: 'https://debot.ai', hostname: 'debot.ai' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.localStorage.setItem('history_bar', JSON.stringify([
      { chain: 'solana', address: 'So111', symbol: 'DBSOL', price: 1, total_supply: 100000 },
      { chain: 'bsc', address: '0xBsc1', symbol: 'DBBSC', price: 1, total_supply: 100000 },
      { chain: 'base', address: '0xBase1', symbol: 'DBBASE', price: 1, total_supply: 100000 }
    ]));
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));
    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['recent'], active: 'recent', collapsed: false, width: 300, xSub: 'all', cfg: false },
      { id: 'c2', tabs: ['track'], active: 'track', collapsed: false, width: 300, xSub: 'all', cfg: false },
      { id: 'c3', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 300, xSub: 'all', cfg: false }
    ]);
    let dbOpts = null;
    await ctx.xxDebotPrefs.watch((m, l, p, o) => { dbOpts = o; dh.renderDeBotSidebar(true, l, o); });

    const twFrame = doc.querySelector('iframe[data-xxdb-sb-frame="twitter"]');
    const dbAgo = makeEl('div', { classes: ['w-min'], attrs: { 'aria-label': '12/02 15:00:00' }, text: '1m' });
    const qAgo = makeEl('div', { classes: ['w-min'], attrs: { 'aria-label': '12/02 14:55:00' }, text: '5m' });
    const dbCard = makeEl('div', { attrs: { 'data-twitter-token-address-card': 'true' } },
      makeEl('div', {},
        makeEl('a', { attrs: { href: 'https://x.com/alice', title: 'alice' }, text: 'Alice' }, makeEl('img', { attrs: { src: 'https://pbs.twimg.com/av1.jpg' }, width: 32 })),
        makeEl('a', { attrs: { href: 'https://x.com/alice', 'aria-label': 'X @alice' }, text: '@alice' }),
        dbAgo,
        makeEl('a', { attrs: { href: 'https://x.com/alice/status/999001' } })
      ),
      makeEl('div', {}, makeEl('span', { attrs: { style: 'white-space: pre-wrap;' }, text: 'Outer body' })),
      makeEl('div', { attrs: { 'data-twitter-token-address-card': 'true' } },
        makeEl('div', {},
          makeEl('a', { attrs: { href: 'https://x.com/bob', title: 'bob' }, text: 'Bob' }),
          makeEl('a', { attrs: { href: 'https://x.com/bob', 'aria-label': 'X @bob' }, text: '@bob' }),
          qAgo,
          makeEl('a', { attrs: { href: 'https://x.com/bob/status/999002' } })
        ),
        makeEl('div', {}, makeEl('span', { attrs: { style: 'white-space: pre-wrap;' }, text: 'Quoted body' }))
      )
    );
    const twBody = makeEl('body', {}, dbCard);
    twFrame.contentDocument = { body: twBody, defaultView: ctx.window, querySelector: s => twBody.querySelector(s), querySelectorAll: s => twBody.querySelectorAll(s) };
    dh.pollAll();

    const dbAsides = rowHost.querySelectorAll('aside[data-xxdb-sb]');
    const twCardBefore = dbAsides[2].querySelector('[data-xxdb-sb-kind="twitter"]');
    const twImgBefore = twCardBefore.querySelector('.xxdb-sb-tw-av img');
    assert.ok(twCardBefore && twImgBefore);

    dbAgo.textContent = '2m';
    qAgo.textContent = '6m';
    dh.pollAll();
    assert.equal(dbAsides[2].querySelector('[data-xxdb-sb-kind="twitter"]'), twCardBefore, 'DeBot Twitter card preserved in-place on ago/qData.ago tick');
    assert.equal(twCardBefore.querySelector('.xxdb-sb-tw-av img'), twImgBefore);
    assert.equal(twCardBefore.classList.contains('xxdb-sb-stream-enter'), false);

    assert.ok(dbAsides[0].querySelector('[data-xxdb-sb-kind="token"]').textContent.includes('DBSOL'));
    assert.equal(dbAsides[1].querySelector('.xxdb-sb-tr-unit').textContent, 'SOL');
    ctx.location.pathname = '/token/bsc/0xBsc1';
    dh.renderDeBotSidebar(true, 'zh', dbOpts);
    assert.ok(dbAsides[0].querySelector('[data-xxdb-sb-kind="token"]').textContent.includes('DBBSC'));
    assert.equal(dbAsides[1].querySelector('.xxdb-sb-tr-unit').textContent, 'BNB');
    ctx.location.pathname = '/address/base/0xBase1';
    dh.renderDeBotSidebar(true, 'zh', dbOpts);
    assert.ok(dbAsides[0].querySelector('[data-xxdb-sb-kind="token"]').textContent.includes('DBBASE'));
    assert.equal(dbAsides[1].querySelector('.xxdb-sb-tr-unit').textContent, 'ETH');
    assert.equal(dbAsides[2].querySelector('[data-xxdb-sb-kind="twitter"]'), twCardBefore, 'DeBot Twitter stays global across sol/bsc/base');
  }
});

// 30. Single-row 6-tab CSS & runtime layout checks across 200px..620px (sidebar.css, debot-sidebar.css, sidebar.js, debot-sidebar.js)
await checkAsync('Single-row 6-tab CSS & runtime layout (--xxsb-tab-cols / --xxdb-tab-cols) and 5-col trbar checks across 200px..620px', async () => {
  const gmgnCss = fs.readFileSync(path.join(ROOT, 'sidebar.css'), 'utf8');
  const debotCss = fs.readFileSync(path.join(ROOT, 'debot-sidebar.css'), 'utf8');

  // CSS static invariants: zero repeat(3, minmax(0, 1fr)) or flex-wrap: wrap on tab bars
  assert.equal(/repeat\(\s*3\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/i.test(gmgnCss), false, 'sidebar.css must contain zero repeat(3, minmax(0, 1fr))');
  assert.equal(/repeat\(\s*3\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/i.test(debotCss), false, 'debot-sidebar.css must contain zero repeat(3, minmax(0, 1fr))');

  const gmgnTabsCss = cssBlockAfter(gmgnCss, 'aside[data-xxsb] [data-xxsb-part="tabs"] {');
  assert.ok(gmgnTabsCss, 'sidebar.css must define aside[data-xxsb] [data-xxsb-part="tabs"]');
  assert.match(gmgnTabsCss, /display\s*:\s*grid/i);
  assert.match(gmgnTabsCss, /grid-template-columns\s*:\s*repeat\(\s*var\(--xxsb-tab-cols,\s*6\)\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/i);
  assert.equal(/flex-wrap\s*:\s*wrap/i.test(gmgnTabsCss), false, 'GMGN tabs must not use flex-wrap: wrap');

  const gmgnTabBtnCss = cssBlockAfter(gmgnCss, 'aside[data-xxsb] [data-xxsb-part="tabs"] button {');
  assert.ok(gmgnTabBtnCss);
  assert.match(gmgnTabBtnCss, /min-width\s*:\s*0/i);
  assert.match(gmgnTabBtnCss, /white-space\s*:\s*nowrap/i);
  assert.match(gmgnTabBtnCss, /overflow\s*:\s*hidden/i);
  assert.match(gmgnTabBtnCss, /text-overflow\s*:\s*ellipsis/i);

  const debotTabsCss = cssBlockAfter(debotCss, 'aside[data-xxdb-sb] [data-xxdb-sb-part="tabs"] {');
  assert.ok(debotTabsCss, 'debot-sidebar.css must define aside[data-xxdb-sb] [data-xxdb-sb-part="tabs"]');
  assert.match(debotTabsCss, /display\s*:\s*grid/i);
  assert.match(debotTabsCss, /grid-template-columns\s*:\s*repeat\(\s*var\(--xxdb-tab-cols,\s*6\)\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/i);
  assert.equal(/flex-wrap\s*:\s*wrap/i.test(debotTabsCss), false, 'DeBot tabs must not use flex-wrap: wrap');

  const debotTabBtnCss = cssBlockAfter(debotCss, 'aside[data-xxdb-sb] [data-xxdb-sb-part="tabs"] button {');
  assert.ok(debotTabBtnCss);
  assert.match(debotTabBtnCss, /min-width\s*:\s*0/i);
  assert.match(debotTabBtnCss, /white-space\s*:\s*nowrap/i);
  assert.match(debotTabBtnCss, /overflow\s*:\s*hidden/i);
  assert.match(debotTabBtnCss, /text-overflow\s*:\s*ellipsis/i);

  const gmgnChecksCss = cssBlockAfter(gmgnCss, 'aside[data-xxsb] .sb-trbar-checks');
  assert.match(gmgnChecksCss, /grid-template-columns\s*:\s*repeat\(\s*5\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/i);
  const debotSidesCss = cssBlockAfter(debotCss, 'aside[data-xxdb-sb] .xxdb-sb-tr-sides {');
  assert.match(debotSidesCss, /grid-template-columns\s*:\s*repeat\(\s*5\s*,\s*minmax\(\s*0\s*,\s*1fr\s*\)\s*\)/i);

  // Runtime DOM checks across widths 200px..620px for GMGN & DeBot
  const widths = [200, 259, 288, 420, 620];
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/So111' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    bodyEl.append(makeEl('main', { clientWidth: 1440 }));

    let gOpts = null;
    await ctx.xxPrefs.watch((m, l, p, o) => { gOpts = o; ctx.xxSidebarSync(true, l, o); });
    for (const w of widths) {
      await ctx.xxPrefs.setCols([{
        id: 'c1',
        tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'],
        active: 'track',
        collapsed: false,
        width: w,
        xSub: 'all',
        cfg: false
      }]);
      const aside = doc.querySelector('aside[data-xxsb]');
      assert.equal(aside.style.getPropertyValue('--xxsb-w'), `${w}px`, `GMGN aside --xxsb-w should reflect ${w}px`);
      const tabsWrap = aside.querySelector('[data-xxsb-part="tabs"]');
      assert.equal(tabsWrap.style.getPropertyValue('--xxsb-tab-cols'), '6', `GMGN --xxsb-tab-cols must be 6 at width ${w}px`);
      assert.equal(tabsWrap.children.length, 6, `GMGN must render 6 tab buttons at width ${w}px`);
      const checks = aside.querySelector('.sb-trbar-checks');
      assert.ok(checks && checks.children.length === 5, `GMGN .sb-trbar-checks must render 5 single-row buttons at width ${w}px`);
    }
    await ctx.xxPrefs.setCols([{
      id: 'c1',
      tabs: ['monitor', 'track', 'fav'],
      active: 'monitor',
      collapsed: false,
      width: 240,
      xSub: 'all',
      cfg: false
    }]);
    assert.equal(doc.querySelector('[data-xxsb-part="tabs"]').style.getPropertyValue('--xxsb-tab-cols'), '3', 'GMGN --xxsb-tab-cols updates dynamically to 3');
  }

  {
    const { ctx, bodyEl, makeEl } = createTestDomEnv({ pathname: '/token/solana/So111', origin: 'https://debot.ai', hostname: 'debot.ai' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;
    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));

    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));
    for (const w of widths) {
      await ctx.xxDebotPrefs.setCols([{
        id: 'c1',
        tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'],
        active: 'track',
        collapsed: false,
        width: w,
        xSub: 'all',
        cfg: false
      }]);
      const aside = rowHost.querySelector('aside[data-xxdb-sb]');
      assert.equal(aside.style.getPropertyValue('--xxdb-sb-w'), `${w}px`, `DeBot aside --xxdb-sb-w should reflect ${w}px`);
      const tabsWrap = aside.querySelector('[data-xxdb-sb-part="tabs"]');
      assert.equal(tabsWrap.style.getPropertyValue('--xxdb-tab-cols'), '6', `DeBot --xxdb-tab-cols must be 6 at width ${w}px`);
      assert.equal(tabsWrap.children.length, 6, `DeBot must render 6 tab buttons at width ${w}px`);
      const sides = aside.querySelector('.xxdb-sb-tr-sides');
      assert.ok(sides && sides.children.length === 5, `DeBot .xxdb-sb-tr-sides must render 5 single-row buttons at width ${w}px`);
    }
    await ctx.xxDebotPrefs.setCols([{
      id: 'c1',
      tabs: ['monitor', 'fav'],
      active: 'monitor',
      collapsed: false,
      width: 240,
      xSub: 'all',
      cfg: false
    }]);
    assert.equal(rowHost.querySelector('[data-xxdb-sb-part="tabs"]').style.getPropertyValue('--xxdb-tab-cols'), '2', 'DeBot --xxdb-tab-cols updates dynamically to 2');
  }
});

// 31. Per-column chain selector (prefs.js, debot-prefs.js, sidebar.js, debot-sidebar.js)
await checkAsync('Per-column chainFilter normalization, persistence, UI switch (Col1 bsc vs Col2 auto sol), native units & recent all vs single chain', async () => {
  // (a) GMGN prefs.cleanChainFilter + persistence
  {
    const store = {};
    const { ctx } = createTestDomEnv({ pathname: '/sol/token/So111' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore(store);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    const P = ctx.xxPrefs;
    assert.equal(typeof P.cleanChainFilter, 'function');
    assert.equal(P.cleanChainFilter('solana'), 'sol');
    assert.equal(P.cleanChainFilter('bnb'), 'bsc');
    assert.equal(P.cleanChainFilter('ethereum'), 'eth');
    assert.equal(P.cleanChainFilter('arbitrum'), 'arb');
    assert.equal(P.cleanChainFilter('trx'), 'tron');
    assert.equal(P.cleanChainFilter('ALL'), 'all');
    assert.equal(P.cleanChainFilter('unknown_chain'), 'auto');
    assert.equal(P.cleanChainFilter(null), 'auto');

    let snap;
    await P.watch((m, l, p, o) => { snap = o; });
    assert.equal(snap.sidebarCols[0].chainFilter, 'auto');
    await P.addCol('recent');
    assert.equal(snap.sidebarCols[1].chainFilter, 'auto');
    const cols = plain(snap.sidebarCols);
    cols[0].chainFilter = 'bnb';
    cols[1].chainFilter = 'all';
    await P.setCols(cols);
    assert.equal(snap.sidebarCols[0].chainFilter, 'bsc');
    assert.equal(snap.sidebarCols[1].chainFilter, 'all');
    assert.equal(store.sidebarCols[0].chainFilter, 'bsc');
  }

  // (b) DeBot debot-prefs.cleanChainFilter + persistence
  {
    const store = {};
    const { ctx } = createTestDomEnv({ pathname: '/token/solana/So111', origin: 'https://debot.ai', hostname: 'debot.ai' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore(store);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    const DP = ctx.xxDebotPrefs;
    assert.equal(typeof DP.cleanChainFilter, 'function');
    assert.equal(DP.cleanChainFilter('sol'), 'solana');
    assert.equal(DP.cleanChainFilter('bnb'), 'bsc');
    assert.equal(DP.cleanChainFilter('ethereum'), 'eth');
    assert.equal(DP.cleanChainFilter('xlayer'), 'xlayer');
    assert.equal(DP.cleanChainFilter('monad'), 'monad');
    assert.equal(DP.cleanChainFilter('arc'), 'arc');
    assert.equal(DP.cleanChainFilter('stable'), 'stable');
    assert.equal(DP.cleanChainFilter('all'), 'all');
    assert.equal(DP.cleanChainFilter('bogus'), 'auto');

    let snap;
    await DP.watch((m, l, p, o) => { snap = o; });
    assert.equal(snap.sidebarCols[0].chainFilter, 'auto');
    await DP.addCol('recent');
    assert.equal(snap.sidebarCols[1].chainFilter, 'auto');
    const cols = plain(snap.sidebarCols);
    cols[0].chainFilter = 'bnb';
    cols[1].chainFilter = 'all';
    await DP.setCols(cols);
    assert.equal(snap.sidebarCols[0].chainFilter, 'bsc');
    assert.equal(snap.sidebarCols[1].chainFilter, 'all');
    assert.equal(store.debot_sidebarCols[0].chainFilter, 'bsc');
  }

  // (c) GMGN UI click switching Col 1 to bsc while Col 2 stays 'auto' (sol), independent cache/render scopes, native unit & recent 'all' vs single chain
  {
    const store = {};
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/So111' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore(store);
    ctx.localStorage.setItem('KEY_RECENT_VIEW_TOKENS', JSON.stringify([
      { chain: 'sol', address: 'SOL111', symbol: 'SOLREC', mcp: 100000, price: 1, price_24h: 0.9 },
      { chain: 'bsc', address: '0xBSC1111111111111111111111111111111111111', symbol: 'BSCREC', mcp: 200000, price: 2, price_24h: 1.8 }
    ]));
    ctx.sessionStorage.setItem('xxsb_cache_v7', JSON.stringify({
      'sol:track': [
        { kind: 'track', maker: 'SolWhale', dir: 'buy', sideText: '买入', amount: '2.0 SOL', symbol: 'WIF', mc: '$500K', href: '/sol/token/WIF111', ts: 1760000001000 }
      ],
      'bsc:track': [
        { kind: 'track', maker: 'BscWhale', dir: 'buy', sideText: '买入', amount: '1.5 BNB', symbol: 'CAKE', mc: '$900K', href: '/bsc/token/0xCAKE', ts: 1760000002000 }
      ]
    }));
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    bodyEl.append(makeEl('main', { clientWidth: 1440 }));

    await ctx.xxPrefs.setCols([
      { id: 'c1', tabs: ['track', 'recent', 'monitor'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto' },
      { id: 'c2', tabs: ['track', 'recent', 'monitor'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));

    const asides = doc.querySelectorAll('aside[data-xxsb]');
    assert.equal(asides.length, 2);
    assert.equal(asides[0].querySelector('.sb-trbar-unit').textContent, 'SOL');
    assert.equal(asides[1].querySelector('.sb-trbar-unit').textContent, 'SOL');
    assert.equal(asides[0].querySelector('[data-xxsb-part="chain-btn"]').dataset.pinned, 'false');

    // Click Col 1 chain button -> pick bsc
    asides[0].querySelector('[data-xxsb-part="chain-btn"]').click();
    const menu1 = asides[0].querySelector('[data-xxsb-part="chain-menu"]');
    assert.equal(menu1.hidden, false, 'Col 1 chain-menu must open on click');
    menu1.querySelector('[data-xxsb-chain="bsc"]').click();
    await new Promise(r => setTimeout(r, 20));

    assert.equal(ctx.location.pathname, '/sol/token/So111', 'Switching Col 1 chain must NOT alter page URL');
    assert.equal(store.sidebarCols[0].chainFilter, 'bsc');
    assert.equal(store.sidebarCols[1].chainFilter, 'auto');
    assert.equal(asides[0].querySelector('[data-xxsb-part="chain-btn"]').dataset.pinned, 'true');
    assert.equal(asides[1].querySelector('[data-xxsb-part="chain-btn"]').dataset.pinned, 'false');
    assert.equal(asides[0].querySelector('.sb-trbar-unit').textContent, 'BNB', 'Col 1 追踪 unit switches dynamically to BNB');
    assert.equal(asides[1].querySelector('.sb-trbar-unit').textContent, 'SOL', 'Col 2 追踪 unit stays SOL');
    assert.ok(asides[0].querySelector('[data-xxsb-kind="track"]').textContent.includes('CAKE'), 'Col 1 renders bsc:track scope');
    assert.ok(asides[1].querySelector('[data-xxsb-kind="track"]').textContent.includes('WIF'), 'Col 2 renders sol:track scope');

    // Verify GMGN recent: 'all' ('' chainHint) vs single chain ('bsc' / 'sol')
    const h = ctx.xxSidebarHelpers;
    assert.deepEqual(plain(h.readRecent(doc, '').map(x => x.title)), ['SOLREC', 'BSCREC'], 'GMGN readRecent with all/empty chain returns all chains');
    assert.deepEqual(plain(h.readRecent(doc, 'bsc').map(x => x.title)), ['BSCREC'], 'GMGN readRecent with bsc returns only bsc');
    asides[0].querySelector('[data-xxsb-part="tabs"] [data-xxsb-key="recent"]').click();
    asides[1].querySelector('[data-xxsb-part="tabs"] [data-xxsb-key="recent"]').click();
    await new Promise(r => setTimeout(r, 20));
    assert.deepEqual(plain(asides[0].querySelectorAll('[data-xxsb-kind="token"]').map(el => el.querySelector('[data-xxsb-part="title"]').textContent)), ['BSCREC']);
    assert.deepEqual(plain(asides[1].querySelectorAll('[data-xxsb-kind="token"]').map(el => el.querySelector('[data-xxsb-part="title"]').textContent)), ['SOLREC']);

    // Switch Col 1 recent to 'all'
    asides[0].querySelector('[data-xxsb-part="chain-btn"]').click();
    asides[0].querySelector('[data-xxsb-part="chain-menu"] [data-xxsb-chain="all"]').click();
    await new Promise(r => setTimeout(r, 20));
    assert.deepEqual(plain(asides[0].querySelectorAll('[data-xxsb-kind="token"]').map(el => el.querySelector('[data-xxsb-part="title"]').textContent)), ['SOLREC', 'BSCREC']);
  }

  // (d) DeBot UI click switching Col 1 to bsc while Col 2 stays 'auto' (solana), native unit & recent 'all' vs single chain
  {
    const store = {};
    const { ctx, bodyEl, makeEl } = createTestDomEnv({ pathname: '/address/solana/So111', origin: 'https://debot.ai', hostname: 'debot.ai' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore(store);
    ctx.localStorage.setItem('history_bar', JSON.stringify([
      { chain: 'solana', address: 'So111', symbol: 'DBSOL', price: 1, total_supply: 100000 },
      { chain: 'bsc', address: '0xBsc1', symbol: 'DBBSC', price: 1, total_supply: 100000 }
    ]));
    ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({
      'solana:track': [
        { kind: 'track', chain: 'solana', maker: 'SolMaker', dir: 'buy', sideText: '买入', amount: '1.1 SOL', symbol: 'BONK', mc: '$200K', href: '/token/solana/BONK1', ts: 1760000001000 }
      ],
      'bsc:track': [
        { kind: 'track', chain: 'bsc', maker: 'BscMaker', dir: 'buy', sideText: '买入', amount: '2.2 BNB', symbol: 'FOUR', mc: '$400K', href: '/token/bsc/0xFOUR', ts: 1760000002000 }
      ]
    }));
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));

    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['track', 'recent', 'monitor'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto' },
      { id: 'c2', tabs: ['track', 'recent', 'monitor'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));

    const asides = rowHost.querySelectorAll('aside[data-xxdb-sb]');
    assert.equal(asides.length, 2);
    assert.equal(asides[0].querySelector('.xxdb-sb-tr-unit').textContent, 'SOL');
    assert.equal(asides[1].querySelector('.xxdb-sb-tr-unit').textContent, 'SOL');
    assert.equal(asides[0].querySelector('[data-xxdb-sb-part="chain-btn"]').dataset.pinned, 'false');

    asides[0].querySelector('[data-xxdb-sb-part="chain-btn"]').click();
    const menu1 = asides[0].querySelector('[data-xxdb-sb-part="chain-menu"]');
    assert.equal(menu1.hidden, false, 'DeBot Col 1 chain-menu must open on click');
    menu1.querySelector('[data-xxdb-chain-opt="bsc"]').click();
    await new Promise(r => setTimeout(r, 20));

    assert.equal(ctx.location.pathname, '/address/solana/So111', 'Switching DeBot Col 1 chain must NOT alter page URL');
    assert.equal(store.debot_sidebarCols[0].chainFilter, 'bsc');
    assert.equal(store.debot_sidebarCols[1].chainFilter, 'auto');
    assert.equal(asides[0].querySelector('[data-xxdb-sb-part="chain-btn"]').dataset.pinned, 'true');
    assert.equal(asides[1].querySelector('[data-xxdb-sb-part="chain-btn"]').dataset.pinned, 'false');
    assert.equal(asides[0].querySelector('.xxdb-sb-tr-unit').textContent, 'BNB', 'DeBot Col 1 追踪 unit switches dynamically to BNB');
    assert.equal(asides[1].querySelector('.xxdb-sb-tr-unit').textContent, 'SOL', 'DeBot Col 2 追踪 unit stays SOL');
    assert.ok(asides[0].querySelector('[data-xxdb-sb-kind="track"]').textContent.includes('FOUR'), 'DeBot Col 1 renders bsc:track scope');
    assert.ok(asides[1].querySelector('[data-xxdb-sb-kind="track"]').textContent.includes('BONK'), 'DeBot Col 2 renders solana:track scope');

    // Verify DeBot recent: 'all' vs single chain
    assert.deepEqual(plain(dh.readDeBotRecent(ctx.document, 'all', ctx.localStorage).map(x => x.title)), ['DBSOL', 'DBBSC'], 'DeBot readDeBotRecent with all returns all chains');
    assert.deepEqual(plain(dh.readDeBotRecent(ctx.document, 'bsc', ctx.localStorage).map(x => x.title)), ['DBBSC'], 'DeBot readDeBotRecent with bsc returns only bsc');
    asides[0].querySelector('[data-xxdb-sb-part="tabs"] [data-xxdb-sb-key="recent"]').click();
    asides[1].querySelector('[data-xxdb-sb-part="tabs"] [data-xxdb-sb-key="recent"]').click();
    await new Promise(r => setTimeout(r, 20));
    assert.deepEqual(plain(asides[0].querySelectorAll('[data-xxdb-sb-kind="token"]').map(el => el.querySelector('[data-xxdb-sb-part="title"]').textContent)), ['DBBSC']);
    assert.deepEqual(plain(asides[1].querySelectorAll('[data-xxdb-sb-kind="token"]').map(el => el.querySelector('[data-xxdb-sb-part="title"]').textContent)), ['DBSOL']);

    asides[0].querySelector('[data-xxdb-sb-part="chain-btn"]').click();
    asides[0].querySelector('[data-xxdb-sb-part="chain-menu"] [data-xxdb-chain-opt="all"]').click();
    await new Promise(r => setTimeout(r, 20));
    assert.deepEqual(plain(asides[0].querySelectorAll('[data-xxdb-sb-kind="token"]').map(el => el.querySelector('[data-xxdb-sb-part="title"]').textContent)), ['DBSOL', 'DBBSC']);
  }
});

// 32. DeBot direct JSON API speed layer + SWR cache + zero heavy iframes + HTTP 401/500 iframe fallback
await checkAsync('DeBot direct JSON API speed layer (/hot_token, /channel/list, /group/list, /group/rank, /remark/list), SWR cache & 401/500 fallback', async () => {
  const nowSec = Math.floor(Date.now() / 1000);
  const hotPayload = {
    code: 0,
    data: [
      {
        address: 'HotSolAddr111111111111111111111111111111111',
        chain: 'solana',
        symbol: 'HOTDOG',
        logo: 'https://cdn.debot.ai/hotdog.png',
        creation_timestamp: nowSec - 180,
        kol_count: 7,
        dex: { dex_name: 'Raydium' },
        market_info: { mkt_cap: 2500000, percent_5m: 0.045, percent_1h: -0.125, percent_24h: 0.88, price: 0.025 }
      }
    ]
  };
  const remarkPayload = {
    code: 0,
    data: [
      { address: 'WalletSmart11111111111111111111111111111111', remark: '聪明钱包A', color: '#86d99f', avatar_url: 'https://cdn.debot.ai/w1.png' },
      { wallet: 'WalletSmart22222222222222222222222222222222', mark: '内幕地址B', color: '#f3ba2f' }
    ]
  };
  const monitorListPayload = {
    code: 0,
    data: {
      meta: {
        tokens: {
          MonSolAddr111111111111111111111111111111111: {
            symbol: 'MONCAT',
            chain: 'solana',
            logo: 'https://cdn.debot.ai/moncat.png',
            creation_timestamp: nowSec - 600
          }
        }
      },
      results: [
        {
          meta: { strategy_info: { group_name: '聪明钱共振' }, create_time: nowSec - 600 },
          monitor_data: {
            record_data: {
              token: 'MonSolAddr111111111111111111111111111111111',
              chain: 'solana',
              token_symbol: 'MONCAT',
              signal_number_in_24h: 3,
              token_trading_stat: { mkt_cap: 1800000, percent5m: 0.025, percent1h: 0.15, percent24h: 0.64, price: 0.018 },
              wallet_stats: [
                { wallet: 'WalletSmart11111111111111111111111111111111', volume: 4200, last_trade_time: nowSec - 45 },
                { wallet: 'WalletSmart22222222222222222222222222222222', volume: 1800, last_trade_time: nowSec - 90 }
              ]
            }
          }
        }
      ]
    }
  };
  const heatmapPayload = {
    code: 0,
    data: { meta: { signals: { MonSolAddr111111111111111111111111111111111: { signal_count: 5 } } } }
  };
  const groupListPayload = {
    code: 0,
    data: [{ group_id: 101, group_name: 'Default', type: 1 }]
  };
  const groupRankPayload = {
    code: 0,
    data: {
      list: [
        {
          address: 'FavSolAddr111111111111111111111111111111111',
          chain: 'solana',
          symbol: 'FAVPEPE',
          logo: 'https://cdn.debot.ai/favpepe.png',
          creation_timestamp: nowSec - 3600,
          market_info: { mkt_cap: 920000, percent_5m: -0.015, percent_1h: 0.08, percent_24h: -0.22, price: 0.009 }
        }
      ]
    }
  };

  // (a) Direct API success path + zero iframe creation + SWR cache population
  {
    const fetchCalls = [];
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/So111',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.fetch = async (url, opts) => {
      const u = String(url);
      fetchCalls.push({ url: u, credentials: opts?.credentials });
      const okJson = json => ({ ok: true, status: 200, async json() { return json; } });
      if (u.includes('/api/dashboard/chain/recommend/hot_token')) return okJson(hotPayload);
      if (u.includes('/api/wallet/remark/list')) return okJson(remarkPayload);
      if (u.includes('/api/official/signal/channel/list')) return okJson(monitorListPayload);
      if (u.includes('/api/official/signal/channel/heatmap')) return okJson(heatmapPayload);
      if (u.includes('/api/token/group/list')) return okJson(groupListPayload);
      if (u.includes('/api/self-select/token/group/rank')) return okJson(groupRankPayload);
      return { ok: false, status: 404, async json() { return { code: 404 }; } };
    };

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));

    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['trending'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false },
      { id: 'c2', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false },
      { id: 'c3', tabs: ['fav'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));
    await new Promise(r => setTimeout(r, 35));

    assert.ok(fetchCalls.some(c => c.url.includes('/api/dashboard/chain/recommend/hot_token') && c.credentials === 'include'));
    assert.ok(fetchCalls.some(c => c.url.includes('/api/official/signal/channel/list')));
    assert.ok(fetchCalls.some(c => c.url.includes('/api/wallet/remark/list')));
    assert.ok(fetchCalls.some(c => c.url.includes('/api/token/group/list')));
    assert.ok(fetchCalls.some(c => c.url.includes('/api/self-select/token/group/rank?group_id=101&chain=solana')));

    // Zero heavy iframes created for API-handled trending, monitor, fav
    assert.equal(doc.querySelectorAll('iframe[data-xxdb-sb-frame]').length, 0, 'API-handled feeds must NOT mount heavy hidden iframes');

    const asides = rowHost.querySelectorAll('aside[data-xxdb-sb]');
    // Trending assertions
    const trCard = asides[0].querySelector('[data-xxdb-sb-kind="token"]');
    assert.ok(trCard && trCard.textContent.includes('HOTDOG'));
    assert.equal(trCard.querySelector('[data-xxdb-sb-part="pct"]').textContent, '+88%');
    assert.ok(trCard.querySelector('[data-xxdb-sb-part="sub"]').textContent.includes('$2.5M'));
    const parsedHot = dh.parseHotTokenApiPayload(hotPayload, 'solana');
    assert.equal(parsedHot[0].pct5m, '+4.5%');
    assert.equal(parsedHot[0].pct1h, '-12.5%');
    assert.equal(parsedHot[0].pct24h, '+88%');

    // Monitor assertions (signalCount 5x from heatmap, 2 smart wallets with remarks from /api/wallet/remark/list)
    const monCard = asides[1].querySelector('[data-xxdb-sb-kind="monitor"]');
    assert.ok(monCard && monCard.textContent.includes('MONCAT'));
    assert.equal(monCard.querySelector('.xxdb-sb-tok-val').textContent, '5x');
    assert.equal(monCard.querySelector('[data-xxdb-sb-part="pct"]').textContent, '+64%');
    assert.ok(monCard.textContent.includes('聪明钱包A'), 'Monitor card must resolve wallet remark from /api/wallet/remark/list');
    assert.ok(monCard.textContent.includes('内幕地址B'));
    const parsedMon = dh.parseMonitorChannelApiPayload(monitorListPayload, heatmapPayload, 'solana', dh.parseWalletRemarksPayload(remarkPayload));
    assert.equal(parsedMon[0].wallets.length, 2);
    assert.equal(parsedMon[0].signalCount, 5);

    // Fav assertions
    const favCard = asides[2].querySelector('[data-xxdb-sb-kind="token"]');
    assert.ok(favCard && favCard.textContent.includes('FAVPEPE'));
    assert.equal(favCard.querySelector('[data-xxdb-sb-part="pct"]').textContent, '-22%');

    // SWR warm cache & session cache populated
    const warmRaw = JSON.parse(ctx.localStorage.getItem('xxdb_warm_v2'));
    assert.ok(warmRaw && warmRaw['solana:trending'] && warmRaw['solana:monitor'] && warmRaw['solana:fav'], 'xxdb_warm_v2 must store warm SWR snapshots');

    // 0ms SWR instant render on fresh load while fetch is pending
    const envSwr = createTestDomEnv({ pathname: '/token/solana/So111', origin: 'https://debot.ai', hostname: 'debot.ai' });
    envSwr.ctx.navigator = { language: 'zh-CN' };
    envSwr.ctx.chrome = makeChromeStore({});
    envSwr.ctx.localStorage.setItem('xxdb_warm_v2', ctx.localStorage.getItem('xxdb_warm_v2'));
    envSwr.ctx.fetch = () => new Promise(() => {}); // pending network
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), envSwr.ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), envSwr.ctx);
    const swrHost = envSwr.makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, envSwr.makeEl('div'));
    envSwr.bodyEl.append(envSwr.makeEl('div', { classes: ['page-wrapper'] }, envSwr.makeEl('header'), envSwr.makeEl('div', {}, swrHost)));
    await envSwr.ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['trending'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false }
    ]);
    await envSwr.ctx.xxDebotPrefs.watch((m, l, p, o) => envSwr.ctx.xxDebotSidebarHelpers.renderDeBotSidebar(true, l, o));
    // Synchronous check before any network response
    assert.ok(swrHost.querySelector('aside[data-xxdb-sb] [data-xxdb-sb-kind="token"]').textContent.includes('HOTDOG'), 'SWR warm cache must render immediately at 0ms while API fetch is pending');
  }

  // (b) Clean iframe fallback on HTTP 401 and HTTP 500
  for (const errStatus of [401, 500]) {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/So111',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.fetch = async () => ({ ok: false, status: errStatus, async json() { return { code: errStatus }; } });
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    const apiFail = await dh.fetchDeBotFeedViaApi('trending', 'solana', { force: true });
    assert.equal(apiFail.ok, false);
    assert.equal(apiFail.fallback, true);
    assert.equal(apiFail.status, errStatus);

    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));
    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['trending'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false },
      { id: 'c2', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false },
      { id: 'c3', tabs: ['fav'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));
    await new Promise(r => setTimeout(r, 35));

    const frames = doc.querySelectorAll('iframe[data-xxdb-sb-frame]');
    assert.equal(frames.length, 3, `HTTP ${errStatus} must cleanly fall back to hidden iframes for trending, monitor, and fav`);
    assert.ok(frames.some(f => f.dataset.xxdbSbFrame === 'trending'));
    assert.ok(frames.some(f => f.dataset.xxdbSbFrame === 'monitor'));
    assert.ok(frames.some(f => f.dataset.xxdbSbFrame === 'fav'));
  }
});

// 34. DeBot & GMGN fav empty API -> iframe fallback + group discovery + SWR warm cache preservation across transient empty & chainFilter switches
await checkAsync('DeBot fav empty API -> /favorite iframe fallback (readLocalFavGroupIds + readDeBotFav) & GMGN/DeBot SWR warm cache preservation', async () => {
  // (a) DeBot local fav group discovery + empty_fav_api fallback + /favorite iframe read + SWR cache safety
  {
    const fetchUrls = [];
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/So111',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.localStorage.setItem('user_info', JSON.stringify({ user_id: 9988 }));
    ctx.localStorage.setItem('favorite_list', '41460');
    ctx.localStorage.setItem('follow_favorite_token_group_selection:9988', '[41460, 77777]');
    ctx.localStorage.setItem('xxdb_warm_v2', JSON.stringify({
      'solana:fav': {
        ts: Date.now(),
        items: [{ kind: 'token', chain: 'solana', address: 'WarmFav111', title: 'WARMFAV', mc: '$500K', value: '+15%', pct: '+15%', pct24h: '+15%', pct24hNum: 15, down: false, pctDown: false, href: '/token/solana/WarmFav111' }]
      }
    }));

    ctx.fetch = async url => {
      const u = String(url);
      fetchUrls.push(u);
      const okJson = json => ({ ok: true, status: 200, async json() { return json; } });
      if (u.includes('/api/token/group/list')) return okJson({ code: 0, data: [{ group_id: 50130, group_name: 'Default', type: 1 }] });
      if (u.includes('/api/self-select/token/group/rank')) return okJson({ code: 0, data: [] }); // empty API even when user has favorites
      return { ok: false, status: 404, async json() { return { code: 404 }; } };
    };

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    assert.deepEqual(plain(dh.readLocalFavGroupIds(ctx.localStorage)), ['41460', '77777']);

    const emptyApiRes = await dh.fetchDeBotFeedViaApi('fav', 'solana', { force: true });
    assert.equal(emptyApiRes.ok, false);
    assert.equal(emptyApiRes.fallback, true);
    assert.equal(emptyApiRes.reason, 'empty_fav_api');
    assert.ok(fetchUrls.some(u => u.includes('/api/self-select/token/group/rank?group_id=41460&chain=solana&duration=24h&sort_field=added_time&sort_order=desc&filter=%7B%7D')));
    assert.ok(fetchUrls.some(u => u.includes('/api/self-select/token/group/rank?group_id=50130&chain=solana')));

    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));
    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['fav', 'trending'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));

    // 0ms SWR warm cache renders immediately before async fallback resolves
    const aside = rowHost.querySelector('aside[data-xxdb-sb]');
    assert.ok(aside.querySelector('[data-xxdb-sb-kind="token"]').textContent.includes('WARMFAV'), 'DeBot fav SWR warm cache renders immediately');
    await new Promise(r => setTimeout(r, 35));

    // Empty fav API adds scope to apiFallbackScopes & mounts /favorite iframe while keeping WARMFAV visible
    const favFrame = doc.querySelector('iframe[data-xxdb-sb-frame="fav"]');
    assert.ok(favFrame && favFrame.src.includes('/favorite'), 'Empty fav API must fall back to /favorite iframe');
    assert.ok(aside.querySelector('[data-xxdb-sb-kind="token"]').textContent.includes('WARMFAV'), 'SWR warm cache must remain visible during iframe fallback loading');
    assert.ok(JSON.parse(ctx.localStorage.getItem('xxdb_warm_v2'))['solana:fav'], 'xxdb_warm_v2 must preserve solana:fav on empty API');

    // Transient non-/favorite empty state must NOT wipe solana:fav cache
    const transientBody = makeEl('body', {}, makeEl('div', { text: '暂无数据' }));
    favFrame.contentDocument = {
      location: { pathname: '/loading', search: '' },
      body: transientBody,
      defaultView: ctx.window,
      querySelector: s => transientBody.querySelector(s),
      querySelectorAll: s => transientBody.querySelectorAll(s)
    };
    for (let i = 0; i < 6; i++) dh.pollAll();
    assert.ok(aside.querySelector('[data-xxdb-sb-kind="token"]').textContent.includes('WARMFAV'), 'Non-/favorite transient empty must NOT wipe fav cache');

    // Chain switch solana -> bsc -> solana preserves solana:fav SWR cache
    aside.querySelector('[data-xxdb-sb-part="chain-btn"]').click();
    aside.querySelector('[data-xxdb-sb-part="chain-menu"] [data-xxdb-chain-opt="bsc"]').click();
    await new Promise(r => setTimeout(r, 25));
    aside.querySelector('[data-xxdb-sb-part="chain-btn"]').click();
    aside.querySelector('[data-xxdb-sb-part="chain-menu"] [data-xxdb-chain-opt="auto"]').click();
    await new Promise(r => setTimeout(r, 25));
    assert.ok(aside.querySelector('[data-xxdb-sb-kind="token"]').textContent.includes('WARMFAV'), 'Switching chainFilter away and back must keep solana:fav SWR cache');

    // Real /favorite iframe table rows replace SWR via readDeBotFav
    const liveFavFrame = doc.querySelector('iframe[data-xxdb-sb-frame="fav"]');
    assert.ok(liveFavFrame, 'Live /favorite fallback iframe must exist after switching back to auto (solana)');
    const favTableBody = makeEl('tbody', {},
      makeEl('tr', {},
        makeEl('td', {}, makeEl('a', { attrs: { href: '/token/solana/RealFav1111111111111111111111111111111111' }, text: 'REALFAV' })),
        makeEl('td', { text: '$1.2M' }),
        makeEl('td', { text: '+42.5%' })
      )
    );
    const favDocEl = makeEl('body', {}, makeEl('table', {}, favTableBody));
    liveFavFrame.contentDocument = {
      location: { pathname: '/favorite', search: '?chain=solana' },
      body: favDocEl,
      defaultView: ctx.window,
      querySelector: s => favDocEl.querySelector(s),
      querySelectorAll: s => favDocEl.querySelectorAll(s)
    };
    dh.pollAll();
    assert.ok(aside.querySelector('[data-xxdb-sb-kind="token"]').textContent.includes('REALFAV'), 'DeBot /favorite iframe fallback must populate genuine fav tokens via readDeBotFav');

    // Manual refresh (force=true) on fav does NOT wipe cache while waiting for iframe fallback
    aside.querySelector('[data-xxdb-sb-act="refresh"]').click();
    await new Promise(r => setTimeout(r, 25));
    assert.ok(JSON.parse(ctx.localStorage.getItem('xxdb_warm_v2'))['solana:fav'], 'Manual fav refresh falling back from empty API must preserve SWR cache until iframe confirms');
  }

  // (b) GMGN fav SWR warm cache safety across loading, transient empty, and chainFilter switches
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/So111' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.localStorage.setItem('xxsb_warm_v2', JSON.stringify({
      v: 1,
      entries: {
        'sol:fav': {
          t: Date.now(),
          items: [{ kind: 'token', title: 'GMGNWARM', mc: '$800K', value: '+19%', down: false, pctDown: false, href: '/sol/token/GmgnWarm111' }]
        }
      }
    }));
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    bodyEl.append(makeEl('main', { clientWidth: 1440 }));
    const h = ctx.xxSidebarHelpers;

    await ctx.xxPrefs.setCols([
      { id: 'c1', tabs: ['fav', 'monitor'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));
    const aside = doc.querySelector('aside[data-xxsb]');
    assert.ok(aside.querySelector('[data-xxsb-kind="token"]').textContent.includes('GMGNWARM'), 'GMGN fav SWR warm cache renders immediately');

    // Loading state or spinner or < 4 tries must NOT confirm empty or wipe cache
    const favFrame = doc.querySelector('iframe[data-xxsb-frame="fav"]');
    const spinBody = makeEl('body', {},
      makeEl('main', {},
        makeEl('div', { classes: ['ant-spin-spinning'] }),
        makeEl('div', { text: '暂无数据' })
      )
    );
    favFrame.contentDocument = {
      location: { pathname: '/watchlists', search: '?chain=sol' },
      readyState: 'loading',
      body: spinBody,
      defaultView: ctx.window,
      querySelector: s => spinBody.querySelector(s),
      querySelectorAll: s => spinBody.querySelectorAll(s)
    };
    assert.equal(h.isDocStillLoading(favFrame.contentDocument), true);
    assert.equal(h.isFavConfirmedEmpty(favFrame.contentDocument, 10, favFrame.contentDocument), false);
    for (let i = 0; i < 6; i++) h.pollAll();
    assert.ok(h.getCache('sol', 'fav')?.length === 1, 'Transient loading/spinner must NOT clear GMGN sol:fav cache');
    assert.ok(JSON.parse(ctx.localStorage.getItem('xxsb_warm_v2')).entries['sol:fav'], 'xxsb_warm_v2 must keep sol:fav');

    // Switching chainFilter sol -> bsc -> sol preserves sol:fav
    aside.querySelector('[data-xxsb-part="chain-btn"]').click();
    aside.querySelector('[data-xxsb-part="chain-menu"] [data-xxsb-chain="bsc"]').click();
    await new Promise(r => setTimeout(r, 20));
    aside.querySelector('[data-xxsb-part="chain-btn"]').click();
    aside.querySelector('[data-xxsb-part="chain-menu"] [data-xxsb-chain="auto"]').click();
    await new Promise(r => setTimeout(r, 20));
    assert.ok(h.getCache('sol', 'fav')?.length === 1, 'chainFilter switch must NOT wipe sol:fav cache');
    assert.ok(aside.querySelector('[data-xxsb-kind="token"]').textContent.includes('GMGNWARM'));

    // Explicit non-loading empty state after >= 4 tries confirms empty
    const genuineEmptyBody = makeEl('body', {}, makeEl('main', {}, makeEl('div', { attrs: { 'data-sentry-component': 'EmptyMessageView' }, text: '暂无数据' })));
    favFrame.contentDocument = {
      location: { pathname: '/watchlists', search: '?chain=sol' },
      readyState: 'complete',
      body: genuineEmptyBody,
      defaultView: ctx.window,
      querySelector: s => genuineEmptyBody.querySelector(s),
      querySelectorAll: s => genuineEmptyBody.querySelectorAll(s)
    };
    assert.equal(h.isFavConfirmedEmpty(favFrame.contentDocument, 3, favFrame.contentDocument), false, 'Less than 4 tries must not confirm empty');
    assert.equal(h.isFavConfirmedEmpty(favFrame.contentDocument, 4, favFrame.contentDocument), true, 'Complete non-loading explicit empty at >=4 tries confirms empty');
  }
});

// 35. DeBot monitor own-wallet-only endpoints + drop SmartWallet-* + GMGN monitor xxWalletRemarks.getEntry in-place sync
await checkAsync('DeBot monitor own-remark/track wallet endpoints only (drop SmartWallet-*, keep signalCount/strategyGroup) & GMGN monitor xxWalletRemarks.getEntry', async () => {
  // (a) DeBot own-remark & own-track token/wallets enrichment + SmartWallet-* drop
  {
    const nowSec = Math.floor(Date.now() / 1000);
    const tokOwn = '0x4499000000000000000000000000000000000001';
    const tokNone = '0x4499000000000000000000000000000000000002';
    const myRemarkWallet = '0x14102761b2a02a9bb030d29152665176bbd87340';
    const myTrackWallet = '0x25202761b2a02a9bb030d29152665176bbd87341';
    const fetchCalls = [];

    const { ctx, bodyEl, makeEl } = createTestDomEnv({
      pathname: `/token/base/${tokOwn}`,
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.fetch = async url => {
      const u = String(url);
      fetchCalls.push(u);
      const okJson = json => ({ ok: true, status: 200, async json() { return json; } });
      if (u.includes('/api/wallet/remark/list')) {
        return okJson({
          code: 0,
          data: [{ wallet: myRemarkWallet, remark: '我自己的聪明钱', color: '#86d99f', avatar_url: 'https://cdn.debot.ai/myw.png' }]
        });
      }
      if (u.includes('/api/wallet/group/list')) {
        return okJson({ code: 0, data: [55676, 55698, 214119] });
      }
      if (u.includes('/api/official/signal/channel/list')) {
        return okJson({
          code: 0,
          data: {
            meta: {
              tokens: {
                [tokOwn]: { symbol: 'OWNTOK', chain: 'base', logo: 'https://cdn.debot.ai/own.png', creation_timestamp: nowSec - 300 },
                [tokNone]: { symbol: 'PUBONLY', chain: 'base', logo: 'https://cdn.debot.ai/pub.png', creation_timestamp: nowSec - 500 }
              }
            },
            results: [
              {
                meta: { strategy_info: { group_name: '聪明钱共振' }, create_time: nowSec - 300 },
                monitor_data: {
                  record_data: {
                    token: tokOwn,
                    chain: 'base',
                    token_symbol: 'OWNTOK',
                    signal_number_in_24h: 3,
                    token_trading_stat: { mkt_cap: 1200000, percent5m: 0.05, percent1h: 0.12, percent24h: 0.45, price: 0.01 },
                    wallet_stats: [
                      { wallet: '', alias: 'SmartWallet-163971', volume: 9000 },
                      { wallet: '0x9999999999999999999999999999999999999999', alias: 'SmartWallet-other', volume: 4500 }
                    ]
                  }
                }
              },
              {
                meta: { strategy_info: { group_name: '趋势信号' }, create_time: nowSec - 500 },
                monitor_data: {
                  record_data: {
                    token: tokNone,
                    chain: 'base',
                    token_symbol: 'PUBONLY',
                    signal_number_in_24h: 2,
                    token_trading_stat: { mkt_cap: 600000, percent24h: 0.2 },
                    wallet_stats: [{ wallet: '', alias: 'SmartWallet-9988', volume: 3200 }]
                  }
                }
              }
            ]
          }
        });
      }
      if (u.includes('/api/official/signal/channel/heatmap')) {
        return okJson({ code: 0, data: { meta: { signals: { [tokOwn]: { signal_count: 5 } } } } });
      }
      if (u.includes('/api/wallet/remark/wallets/token/wallets')) {
        if (u.includes(tokOwn)) {
          return okJson({
            code: 0,
            data: {
              wallets: [{
                chain: 'base',
                token: tokOwn,
                wallet: myRemarkWallet,
                position: 0,
                balance: 0,
                native_balance: 2.856,
                profit: { buy_times: 2, sell_times: 2, buy_volume: 330.32, sell_volume: 317.25, last_trade_time: nowSec - 60 }
              }]
            }
          });
        }
        return okJson({ code: 0, data: { wallets: [] } });
      }
      if (u.includes('/api/wallet/track/token/wallets')) {
        if (u.includes(tokOwn) && u.includes('group_id=55676')) {
          return okJson({
            code: 0,
            data: {
              wallets: [{
                chain: 'base',
                token: tokOwn,
                wallet: myTrackWallet,
                position: 100,
                balance: 100,
                native_balance: 1.25,
                profit: { buy_times: 1, sell_times: 0, buy_volume: 0, sell_volume: 0, last_trade_time: nowSec - 120 }
              }]
            }
          });
        }
        return okJson({ code: 0, data: { wallets: [] } });
      }
      return { ok: false, status: 404, async json() { return { code: 404 }; } };
    };

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    assert.equal(dh.isGenericSmartWalletAlias('SmartWallet-163971'), true);
    assert.equal(dh.isGenericSmartWalletAlias('我自己的聪明钱'), false);
    assert.deepEqual(plain(dh.parseWalletGroupListPayload({ code: 0, data: [55676, 55698, 214119] }).map(g => g.groupId)), ['55676', '55698', '214119']);

    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));
    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));
    await new Promise(r => setTimeout(r, 80));

    assert.ok(fetchCalls.some(u => u.includes('/api/wallet/remark/wallets/token/wallets?chain=base&token=')));
    assert.ok(fetchCalls.some(u => u.includes('/api/wallet/track/token/wallets?chain=base&token=') && u.includes('group_id=55676')));

    const aside = rowHost.querySelector('aside[data-xxdb-sb]');
    const listEl = aside.querySelector('[data-xxdb-sb-part="list"]');
    const rows = listEl.children.filter(c => c.dataset?.xxdbSbPart === 'row');
    assert.equal(rows.length, 2);

    // First token has own remarked + own tracked wallet, signal badge 5x, strategyGroup, and zero SmartWallet-* lines
    assert.equal(rows[0].dataset.xxdbSbKind, 'monitor');
    assert.equal(rows[0].querySelector('.xxdb-sb-tok-val').textContent, '5x');
    assert.ok(rows[0].querySelector('[data-xxdb-sb-part="sub"]').textContent.includes('聪明钱共振'));
    const wRows = rows[0].querySelectorAll('.xxdb-sb-mon-wrow');
    assert.equal(wRows.length, 2);
    assert.ok(rows[0].textContent.includes('我自己的聪明钱'));
    assert.ok(rows[0].textContent.includes('买2/卖2'));
    assert.ok(rows[0].textContent.includes(myTrackWallet.slice(0, 6)), 'Own tracked unremarked wallet shows short address');
    assert.equal(rows[0].textContent.includes('SmartWallet-'), false, 'SmartWallet-* aliases must NEVER render');

    // Second token has 0 own wallets -> renders plain token row with NO wallet lines
    assert.equal(rows[1].dataset.xxdbSbKind, 'token');
    assert.equal(rows[1].querySelector('.xxdb-sb-mon-wallets'), null, 'Token with no own wallets renders NO wallet lines');
    assert.equal(rows[1].querySelector('.xxdb-sb-tok-val').textContent, '2x');
    assert.ok(rows[1].querySelector('[data-xxdb-sb-part="sub"]').textContent.includes('趋势信号'));

    // Iframe fallback readDeBotMonitor also drops SmartWallet-* aliases while keeping remarks
    const fbDoc = makeEl('body', {},
      makeEl('div', { classes: ['card'] },
        makeEl('a', { attrs: { href: `/token/base/${tokOwn}` }, text: 'OWNTOK $1.2M +45%' }),
        makeEl('a', { attrs: { href: '/address/base/0x000000000000000000000000000000000000dead' }, text: 'SmartWallet-dead' }),
        makeEl('a', { attrs: { href: `/address/base/${myRemarkWallet}` }, text: '0x1410...7340' })
      )
    );
    const fbRemarks = dh.parseWalletRemarksPayload({ code: 0, data: [{ wallet: myRemarkWallet, remark: '我自己的聪明钱', color: '#86d99f' }] });
    const fbParsed = dh.readDeBotMonitor({ querySelectorAll: s => fbDoc.querySelectorAll(s), location: { pathname: '/popout/signal' } }, 'base', fbRemarks);
    assert.equal(fbParsed[0].wallets.length, 1);
    assert.equal(fbParsed[0].wallets[0].remark, '我自己的聪明钱');
  }

  // (b) GMGN monitor resolves xxWalletRemarks.getEntry + updates in-place on xxyy:remarks-updated without image flicker
  {
    const { ctx, doc, bodyEl, win, makeEl } = createTestDomEnv({ pathname: '/sol/token/So111' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    bodyEl.append(makeEl('main', { clientWidth: 1440 }));
    const h = ctx.xxSidebarHelpers;

    await ctx.xxPrefs.setCols([
      { id: 'c1', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false }
    ]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));

    const wAddr = 'GmgnRemarkWallet111111111111111111111111111';
    ctx.xxWalletRemarks.ingestMap({ [wAddr]: { mark: 'GMGN主钱包', color: '#568afa' } });
    const monFrame = doc.querySelector('iframe[data-xxsb-frame="monitor"]');
    const monBody = makeEl('body', {},
      makeEl('div', { attrs: { 'data-sentry-component': 'MonitorTokenCard' } },
        makeEl('a', { attrs: { href: '/sol/token/MonTok111' } }, makeEl('span', { text: 'MON1' })),
        makeEl('span', { text: '24h 追踪净流入 MON1 2m MC $450K +$900 +12%' }),
        makeEl('div', { attrs: { 'data-sentry-component': 'MonitorTokenWallets' } },
          makeEl('table', { classes: ['MonitorTokenWallets_table__qd6Hk'] },
            makeEl('tbody', {},
              makeEl('tr', { attrs: { 'data-address': wAddr } },
                makeEl('td', {},
                  makeEl('div', { attrs: { 'data-sentry-component': 'UserAvatar' } }, makeEl('img', { src: 'https://cdn.gmgn.ai/wa.png', width: 20 })),
                  makeEl('p', {}, makeEl('span', { style: { color: '#f2c366' }, text: 'Gmgn...111' }))
                ),
                makeEl('td', { text: '$300' }),
                makeEl('td', {}, makeEl('span', { attrs: { 'data-sentry-component': 'ColumnBuySell' }, text: '2 / 0' })),
                makeEl('td', {}, makeEl('span', { attrs: { 'data-sentry-component': 'MonitorInflowText' }, text: '$+250' })),
                makeEl('td', {}, makeEl('span', { text: '5m' }), makeEl('span', { text: '加仓' }))
              )
            )
          )
        )
      )
    );
    monFrame.contentDocument = {
      location: { pathname: '/monitor', search: '?chain=sol' },
      readyState: 'complete',
      body: monBody,
      defaultView: ctx.window,
      querySelector: s => monBody.querySelector(s),
      querySelectorAll: s => monBody.querySelectorAll(s)
    };
    h.pollAll();

    const aside = doc.querySelector('aside[data-xxsb]');
    const wBtn = aside.querySelector('.sb-mon-w-btn, .sb-mon-w-name');
    const wAvImg = aside.querySelector('.sb-mon-w-av img');
    assert.ok(wBtn && wBtn.textContent === 'GMGN主钱包', 'GMGN monitor must resolve remark from xxWalletRemarks.getEntry');
    assert.equal(wBtn.style.color, '#568afa', 'User remark color must override GMGN inline color');

    // Update remark live -> dispatches xxyy:remarks-updated -> updates text & color in-place preserving img element
    ctx.xxWalletRemarks.ingestMap({ [wAddr]: { mark: '改名后钱包', color: '#25ad75' } });
    win.dispatchEvent({ type: 'xxyy:remarks-updated' });
    assert.equal(aside.querySelector('.sb-mon-w-btn, .sb-mon-w-name'), wBtn);
    assert.equal(wBtn.textContent, '改名后钱包');
    assert.equal(wBtn.style.color, '#25ad75');
    assert.equal(aside.querySelector('.sb-mon-w-av img'), wAvImg, 'Monitor wallet avatar img must be preserved without flicker on remark update');
  }
});

// 36. Load-more scroll pagination across GMGN & DeBot (cap 300, monitor page=2 deduped, no unread pill, scroll anchor, footer states)
await checkAsync('Load-more scroll appends older rows at bottom without unread pill, raises track/twitter cap to 300, appends monitor page=2, preserves scroll anchor & renders footer', async () => {
  // (a) GMGN load-more scroll: track (300 cap) + exhausted footer + scroll anchor + zero unread pill
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/So111' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    bodyEl.append(makeEl('main', { clientWidth: 1440 }));
    const h = ctx.xxSidebarHelpers;

    assert.equal(h.cacheCapForFeed('track'), 300);
    assert.equal(h.cacheCapForFeed('twitter_all'), 300);

    const mkTrackItem = idx => ({
      kind: 'track', chain: 'sol', time: `10:${String(Math.floor(idx / 60)).padStart(2, '0')}:${String(idx % 60).padStart(2, '0')}`,
      ago: `${idx}s`, maker: `W${idx}`, makerHref: `/sol/address/W${idx}`, dir: 'buy', sideText: '买入',
      amount: '1.5 SOL', symbol: `TOK${idx}`, mc: '$100K', href: `/sol/token/Tok${idx}`
    });
    const batch1 = Array.from({ length: 180 }, (_, i) => mkTrackItem(i));
    const batch2 = Array.from({ length: 120 }, (_, i) => mkTrackItem(180 + i));
    const merged300 = h.mergeOlderItems(batch1, batch2, 300);
    assert.equal(merged300.items.length, 300, 'GMGN mergeOlderItems supports 300 cap');
    assert.equal(merged300.addedCount, 120);
    assert.deepEqual(plain(merged300.newKeys), [], 'mergeOlderItems must return zero newKeys (no unread pill)');
    assert.equal(merged300.items[0].symbol, 'TOK0');
    assert.equal(merged300.items[299].symbol, 'TOK299');

    await ctx.xxPrefs.setCols([
      { id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false }
    ]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));

    const mkGmgnTrackRow = idx => makeEl('a', { attrs: { href: `/sol/token/GTok${idx}`, 'data-sentry-component': 'TrackerListItem', 'data-gdh-track-ts': String(1760000000 - idx) }, classes: ['bg-green-400'] },
      makeEl('div', { attrs: { 'data-testid': 'follow-tracking-row-maker' } }, makeEl('a', { attrs: { href: `/sol/address/GW${idx}` }, text: `GW${idx}` })),
      makeEl('span', { attrs: { 'data-testid': 'follow-tracking-row-side' }, text: '买入' }),
      makeEl('div', { attrs: { 'data-testid': 'follow-tracking-row-amount' }, text: '2.0' }, makeEl('span', { dataset: { sentryComponent: 'IconSolBall' } })),
      makeEl('a', { attrs: { href: `/sol/token/GTok${idx}`, 'data-testid': 'follow-tracking-row-symbol' } }, makeEl('span', { classes: ['whitespace-nowrap'], text: `GTOK${idx}` })),
      makeEl('span', { attrs: { 'data-testid': 'follow-tracking-row-mc' }, text: 'MC $90K' })
    );

    const trFrame = doc.querySelector('iframe[data-xxsb-frame="track"]');
    const feederScroller = makeEl('div', { attrs: { 'data-testid': 'virtuoso-scroller' }, scrollHeight: 2400 });
    feederScroller.clientHeight = 600;
    for (let i = 0; i < 20; i++) feederScroller.append(mkGmgnTrackRow(i));
    const trBody = makeEl('body', {},
      makeEl('div', { attrs: { role: 'tablist' } }, makeEl('button', { attrs: { id: 'radix-t-tab-tracking', role: 'tab', 'aria-selected': 'true' }, text: '追踪' })),
      feederScroller
    );
    trFrame.contentDocument = {
      location: { pathname: '/follow', search: '?chain=sol' },
      readyState: 'complete',
      body: trBody,
      defaultView: ctx.window,
      querySelector: s => trBody.querySelector(s),
      querySelectorAll: s => trBody.querySelectorAll(s)
    };
    h.pollAll();
    await new Promise(r => setTimeout(r, 25));

    const aside = doc.querySelector('aside[data-xxsb]');
    const listEl = aside.querySelector('[data-xxsb-part="list"]');
    assert.equal(listEl.querySelectorAll('[data-xxsb-kind="track"]').length, 20);
    assert.equal(listEl.querySelector('[data-xxsb-part="more-footer"]')?.dataset.state, 'idle');

    // Simulate user scrolled near bottom -> triggers load-more -> feeder scrolls down -> older rows load -> feeder resets to 0
    listEl.clientHeight = 500;
    listEl.scrollHeight = 1400;
    listEl.scrollTop = 750;
    listEl.dispatchEvent('scroll');
    assert.ok(feederScroller.scrollTop > 0, 'GMGN load-more must scroll feeder scroller down');
    assert.equal(listEl.querySelector('[data-xxsb-part="more-footer"]')?.dataset.state, 'loading');
    assert.equal(listEl.querySelector('[data-xxsb-part="more-footer"]')?.textContent, '加载更多…');

    // Feeder Virtuoso loads older rows [20..35]
    feederScroller.replaceChildren(...Array.from({ length: 16 }, (_, i) => mkGmgnTrackRow(20 + i)));
    h.pollAll();
    await new Promise(r => setTimeout(r, 25));
    const rowsAfter = listEl.querySelectorAll('[data-xxsb-kind="track"]');
    assert.equal(rowsAfter.length, 36, 'Earlier 20 rows retained and 16 older rows appended');
    assert.ok(rowsAfter[0].textContent.includes('GTOK0') && rowsAfter[35].textContent.includes('GTOK35'));
    assert.equal(feederScroller.scrollTop, 0, 'Feeder scroller must reset back to top after reading older rows');
    assert.equal(listEl.scrollTop, 750, 'User scrollTop anchor preserved on bottom append');
    assert.equal(aside.querySelector('[data-xxsb-part="newpill"]').hidden, true, 'Appending older rows must NOT trigger unread pill');

    // Exhausted feeder -> footer transitions to 没有更多了
    listEl.scrollTop = 900;
    const stMore = h.getFeedMoreState('sol:track');
    await new Promise(r => setTimeout(r, 410));
    listEl.dispatchEvent('scroll');
    stMore.scrolledAt = Date.now() - 1000;
    h.pollAll();
    await new Promise(r => setTimeout(r, 25));
    await new Promise(r => setTimeout(r, 410));
    listEl.dispatchEvent('scroll');
    stMore.scrolledAt = Date.now() - 1000;
    h.pollAll();
    await new Promise(r => setTimeout(r, 25));
    assert.equal(listEl.querySelector('[data-xxsb-part="more-footer"]')?.textContent, '没有更多了', 'Exhausted GMGN list shows 没有更多了');
  }

  // (b) DeBot load-more scroll: API monitor page=2 deduped + fast-path feeder regression (track on /track) + 300 cap + anchor + zero unread pill
  {
    const nowSec = Math.floor(Date.now() / 1000);
    const monitorPages = [];
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/track',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.fetch = async url => {
      const u = String(url);
      const okJson = json => ({ ok: true, status: 200, async json() { return json; } });
      if (u.includes('/api/wallet/remark/list')) return okJson({ code: 0, data: [] });
      if (u.includes('/api/wallet/group/list')) return okJson({ code: 0, data: [] });
      if (u.includes('/api/wallet/remark/wallets/token/wallets')) return okJson({ code: 0, data: { wallets: [] } });
      if (u.includes('/api/official/signal/channel/heatmap')) return okJson({ code: 0, data: { meta: { signals: {} } } });
      if (u.includes('/api/official/signal/channel/list')) {
        const p = Number(new URL(u, 'https://debot.ai').searchParams.get('page') || 1);
        monitorPages.push(p);
        const makeMonItem = idx => ({
          meta: { create_time: nowSec - idx * 60 },
          monitor_data: {
            record_data: {
              token: `MonPageTok${idx}`,
              chain: 'solana',
              token_symbol: `MP${idx}`,
              signal_number_in_24h: 2,
              token_trading_stat: { mkt_cap: 500000, percent24h: 0.1 }
            }
          }
        });
        if (p === 1) return okJson({ code: 0, data: { meta: { tokens: {} }, results: Array.from({ length: 10 }, (_, i) => makeMonItem(i)) } });
        if (p === 2) return okJson({ code: 0, data: { meta: { tokens: {} }, results: [makeMonItem(8), makeMonItem(9), ...Array.from({ length: 5 }, (_, i) => makeMonItem(10 + i))] } });
        return okJson({ code: 0, data: { meta: { tokens: {} }, results: [] } });
      }
      return { ok: false, status: 404, async json() { return { code: 404 }; } };
    };

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    assert.equal(dh.cacheCapForFeed('track'), 300);
    assert.equal(dh.cacheCapForFeed('twitter_all'), 300);

    // Prepare fast-path cards on main /track document to verify scrollingFeeder skips fastLive (regression test for #70)
    const mkDbTrackCard = idx => makeEl('div', { classes: ['_card_tr'] },
      makeEl('div', { classes: ['_wallet_tr'] }, makeEl('a', { classes: ['_wallet-name_tr'], attrs: { href: `/address/solana/W${idx}` }, text: `W${idx}` })),
      makeEl('span', { classes: ['_action_tr'], text: '买入' }),
      makeEl('span', { classes: ['_native-amount_tr'], text: '1.2' }),
      makeEl('a', { attrs: { href: `/token/solana/DBTok${idx}` } }, makeEl('span', { classes: ['_symbol_tr'], text: `DBT${idx}` })),
      makeEl('div', { classes: ['_market-cap_tr'], text: '$200K' })
    );
    const mainTrackPane = makeEl('div', { classes: ['main-track'] });
    for (let i = 0; i < 12; i++) mainTrackPane.append(mkDbTrackCard(i));

    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, mainTrackPane);
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));

    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false },
      { id: 'c2', tabs: ['track'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));
    await new Promise(r => setTimeout(r, 60));

    const asides = rowHost.querySelectorAll('aside[data-xxdb-sb]');
    const monList = asides[0].querySelector('[data-xxdb-sb-part="list"]');
    assert.equal(monList.querySelectorAll('[data-xxdb-sb-part="row"]').length, 10);
    assert.equal(asides[0].querySelector('[data-xxdb-sb-part="footer"]').textContent, '加载更多…');

    // Scroll monitor list -> loads page=2 deduped (10 + 5 = 15 items)
    monList.clientHeight = 500;
    monList.scrollHeight = 1000;
    monList.scrollTop = 450;
    monList.dispatchEvent('scroll');
    await new Promise(r => setTimeout(r, 60));
    assert.ok(monitorPages.includes(2), 'Monitor scroll must fetch page=2');
    assert.equal(monList.querySelectorAll('[data-xxdb-sb-part="row"]').length, 15, 'Monitor page=2 must dedupe overlapping MP8/MP9 and append MP10..MP14');
    assert.equal(monList.scrollTop, 450, 'Monitor list scrollTop preserved on append');

    // Scroll monitor again -> page=3 empty -> footer shows 没有更多了
    monList.scrollTop = 900;
    await new Promise(r => setTimeout(r, 420));
    monList.dispatchEvent('scroll');
    await new Promise(r => setTimeout(r, 60));
    assert.equal(asides[0].querySelector('[data-xxdb-sb-part="footer"]').textContent, '没有更多了');

    // Track column load-more on /track (fast-path active!): mounts feeder iframe, queues needScroll, scrolls feeder, appends older rows [12..25]
    const trList = asides[1].querySelector('[data-xxdb-sb-part="list"]');
    assert.equal(trList.querySelectorAll('[data-xxdb-sb-kind="track"]').length, 12);
    trList.clientHeight = 500;
    trList.scrollHeight = 1000;
    trList.scrollTop = 450;
    const pendingRes = await dh.loadMoreForScope('track', 'solana', { immediate: true });
    assert.equal(pendingRes.pendingFrame, true, 'First scroll when fast-path had no iframe queues pendingFrame/needScroll');

    const trFrame = doc.querySelector('iframe[data-xxdb-sb-frame="track"]');
    const dbFeederScroller = makeEl('div', { attrs: { 'data-testid': 'virtuoso-scroller' }, scrollHeight: 2000 });
    dbFeederScroller.clientHeight = 600;
    for (let i = 12; i < 26; i++) dbFeederScroller.append(mkDbTrackCard(i));
    const trFrameBody = makeEl('body', {}, dbFeederScroller);
    trFrame.contentDocument = {
      location: { pathname: '/popout/track', search: '?chain=solana&trackPanel=track' },
      body: trFrameBody,
      defaultView: ctx.window,
      querySelector: s => trFrameBody.querySelector(s),
      querySelectorAll: s => trFrameBody.querySelectorAll(s)
    };
    // First poll executes pending scrollFeederByStep; next poll reads older rows & restores feeder top
    dh.pollAll();
    assert.ok(dbFeederScroller.scrollTop > 0, 'DeBot pollAll must execute queued scrollFeederByStep');
    dh.pollAll();
    const dbTrRows = trList.querySelectorAll('[data-xxdb-sb-kind="track"]');
    assert.equal(dbTrRows.length, 26, 'DeBot track load-more retains earlier 12 rows and appends 14 older rows even when fast-path is active');
    assert.equal(dbFeederScroller.scrollTop, 0, 'DeBot feeder scroller resets to 0 after reading older rows');
    assert.equal(trList.scrollTop, 450, 'DeBot track scroll anchor preserved');
    assert.equal(asides[1].querySelector('[data-xxdb-sb-part="newpill"]').hidden, true, 'DeBot older row append must NOT show unread pill');
  }
});

// 37. Comprehensive 10-feature cross-parity audit (transfer_in/out colors, remark overflow bounds, collapse/+col/close, SPA nav)
await checkAsync('Comprehensive 10-feature audit: transfer_in/out colors, remark overflow guards, +分栏/collapse/close, and SPA token navigation', async () => {
  const gmgnCss = fs.readFileSync(path.join(ROOT, 'sidebar.css'), 'utf8');
  const debotCss = fs.readFileSync(path.join(ROOT, 'debot-sidebar.css'), 'utf8');

  // CSS transfer_in / transfer_out colors & monitor remark/wact overflow guards
  assert.match(gmgnCss, /\.sb-dot\[data-side="transfer_in"\]/i);
  assert.match(gmgnCss, /\.sb-dot\[data-side="transfer_out"\]/i);
  assert.match(debotCss, /\.xxdb-sb-dot\[data-side="transfer_in"\]/i);
  assert.match(debotCss, /\.xxdb-sb-dot\[data-side="transfer_out"\]/i);
  assert.match(debotCss, /\.xxdb-sb-side\[data-side="transfer_in"\]/i);
  assert.match(debotCss, /\.xxdb-sb-side\[data-side="transfer_out"\]/i);

  const gmgnMonWalletsCss = cssBlockAfter(gmgnCss, 'aside[data-xxsb] .sb-mon-wallets {');
  const gmgnMonWactCss = cssBlockAfter(gmgnCss, 'aside[data-xxsb] .sb-mon-w-act {');
  assert.match(gmgnMonWalletsCss, /min-width\s*:\s*0/i);
  assert.match(gmgnMonWalletsCss, /overflow\s*:\s*hidden/i);
  assert.match(gmgnMonWactCss, /text-overflow\s*:\s*ellipsis/i);

  const debotMonWrowCss = cssBlockAfter(debotCss, 'aside[data-xxdb-sb] .xxdb-sb-mon-wrow {');
  const debotMonWactCss = cssBlockAfter(debotCss, 'aside[data-xxdb-sb] .xxdb-sb-mon-wact {');
  assert.match(debotMonWrowCss, /min-width\s*:\s*0/i);
  assert.match(debotMonWrowCss, /overflow\s*:\s*hidden/i);
  assert.match(debotMonWactCss, /max-width\s*:\s*\d+px/i);
  assert.match(debotMonWactCss, /text-overflow\s*:\s*ellipsis/i);

  // Runtime +分栏 (cap 3), collapse/expand, close, and K-line-internal SPA navigation on GMGN & DeBot
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/So111' });
    let openedNew = 0;
    ctx.window.open = () => { openedNew++; };
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.sessionStorage.setItem('xxsb_cache_v7', JSON.stringify({
      'sol:monitor': [{ kind: 'token', title: 'SPATOK', mc: '$200K', value: '+10%', down: false, pctDown: false, href: '/sol/token/SpaTok999' }],
      'sol:track': [{ kind: 'track', time: '10:00:00', maker: 'W1', dir: 'transfer_in', sideText: '转入', amount: '1 SOL', symbol: 'T1', mc: '$100K', href: '/sol/token/KeySpa111' }]
    }));
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    bodyEl.append(makeEl('main', { clientWidth: 1440 }));

    let gOpts = null;
    await ctx.xxPrefs.setCols([{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false }]);
    await ctx.xxPrefs.watch((m, l, p, o) => { gOpts = o; ctx.xxSidebarSync(true, l, o); });

    // Token click triggers SPA navigation without full page reload
    const tokLink = doc.querySelector('aside[data-xxsb] a[data-xxsb-kind="token"]');
    tokLink.dispatchEvent({ type: 'click', target: tokLink, currentTarget: tokLink, button: 0, isTrusted: true, preventDefault() {}, stopPropagation() {} });
    const spaNav = JSON.parse(doc.documentElement.dataset.xxyySpaNav || '{}');
    assert.equal(spaNav.href, '/sol/token/SpaTok999', 'GMGN token click must trigger xxyySpaNav SPA navigation');
    assert.equal(openedNew, 0, 'Left-click token must NOT call window.open');

    // Keyboard Enter on track card triggers SPA navigation (not window.open when e.button is undefined)
    doc.querySelector('[data-xxsb-part="tabs"] [data-xxsb-key="track"]').click();
    await new Promise(r => setTimeout(r, 15));
    const trRow = doc.querySelector('aside[data-xxsb] [data-xxsb-kind="track"]');
    assert.equal(trRow.querySelector('.sb-dot').dataset.side, 'transfer_in');
    trRow.dispatchEvent({ type: 'keydown', key: 'Enter', target: trRow, currentTarget: trRow, isTrusted: true, preventDefault() {}, stopPropagation() {} });
    const spaNavKey = JSON.parse(doc.documentElement.dataset.xxyySpaNav || '{}');
    assert.equal(spaNavKey.href, '/sol/token/KeySpa111', 'Keyboard Enter on GMGN track card must trigger SPA nav');
    assert.equal(openedNew, 0, 'Keyboard Enter on GMGN track card must NOT call window.open');

    // +分栏 up to 3 columns, collapse/expand, close
    doc.querySelector('[data-xxsb-act="add"]').click();
    await new Promise(r => setTimeout(r, 15));
    assert.equal(doc.querySelectorAll('aside[data-xxsb]').length, 2);
    doc.querySelector('[data-xxsb-act="add"]').click();
    await new Promise(r => setTimeout(r, 15));
    assert.equal(doc.querySelectorAll('aside[data-xxsb]').length, 3);
    assert.equal(doc.querySelector('[data-xxsb-act="add"]').hidden, true, '+分栏 hides at max 3 columns');

    const asides = doc.querySelectorAll('aside[data-xxsb]');
    asides[0].querySelector('[data-xxsb-act="collapse"]').click();
    await new Promise(r => setTimeout(r, 15));
    assert.equal(asides[0].dataset.xxsbCollapsed, 'true');
    asides[0].querySelector('[data-xxsb-act="expand"]').click();
    await new Promise(r => setTimeout(r, 15));
    assert.equal(asides[0].dataset.xxsbCollapsed, 'false');
    asides[2].querySelector('[data-xxsb-act="close"]').click();
    await new Promise(r => setTimeout(r, 15));
    assert.equal(doc.querySelectorAll('aside[data-xxsb]').length, 2);
  }

  {
    const { ctx, bodyEl, makeEl } = createTestDomEnv({ pathname: '/token/solana/So111', origin: 'https://debot.ai', hostname: 'debot.ai' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({
      'solana:monitor': [{ kind: 'token', chain: 'solana', address: 'DbSpa999', title: 'DBSPA', mc: '$300K', value: '+8%', pct: '+8%', down: false, pctDown: false, href: '/token/solana/DbSpa999' }]
    }));
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;
    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));

    await ctx.xxDebotPrefs.setCols([{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false }]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));

    const tokLink = rowHost.querySelector('aside[data-xxdb-sb] a[data-xxdb-sb-kind="token"]');
    tokLink.click();
    assert.equal(ctx.document.documentElement.dataset.xxdbSpaNav, '/token/solana/DbSpa999', 'DeBot token click must trigger xxdbSpaNav SPA navigation');

    rowHost.querySelector('[data-xxdb-sb-act="add"]').click();
    await new Promise(r => setTimeout(r, 15));
    assert.equal(rowHost.querySelectorAll('aside[data-xxdb-sb]').length, 2);
    rowHost.querySelector('[data-xxdb-sb-act="add"]').click();
    await new Promise(r => setTimeout(r, 15));
    assert.equal(rowHost.querySelectorAll('aside[data-xxdb-sb]').length, 3);
    assert.equal(rowHost.querySelector('[data-xxdb-sb-act="add"]').hidden, true, 'DeBot +分栏 hides at max 3 columns');

    const dbAsides = rowHost.querySelectorAll('aside[data-xxdb-sb]');
    dbAsides[0].querySelector('[data-xxdb-sb-act="collapse"]').click();
    await new Promise(r => setTimeout(r, 15));
    assert.equal(dbAsides[0].dataset.xxdbSbCollapsed, 'true');
    dbAsides[0].querySelector('[data-xxdb-sb-act="expand"]').click();
    await new Promise(r => setTimeout(r, 15));
    assert.equal(dbAsides[0].dataset.xxdbSbCollapsed, 'false');
    dbAsides[2].querySelector('[data-xxdb-sb-act="close"]').click();
    await new Promise(r => setTimeout(r, 15));
    assert.equal(rowHost.querySelectorAll('aside[data-xxdb-sb]').length, 2);
  }
});

// 38. Legacy cache purge + contaminated cross-chain cache isolation + SOL -> BSC -> ALL switching (DeBot & GMGN)
await checkAsync('Legacy v1/v6 cache purge, contaminated cache isolation (ETH/Base/Robinhood leaks), and SOL -> BSC -> ALL switching', async () => {
  // (a) DeBot legacy purge + contaminated solana:track isolation + chain switching
  {
    const store = {};
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/100001_So11111111111111111111111111111111111111112',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore(store);

    // Seed legacy keys + contaminated solana:track holding robinhood + base rows + valid solana/bsc/all tracks
    ctx.sessionStorage.setItem('xxdb_sb_cache_v1', JSON.stringify({ 'solana:track': [{ kind: 'track', symbol: 'OLD1' }] }));
    ctx.localStorage.setItem('xxdb_sb_cache_v1', JSON.stringify({ legacy: 1 }));
    ctx.localStorage.setItem('xxdb_warm_v1', JSON.stringify({ 'solana:track': { ts: Date.now(), items: [{ kind: 'track', symbol: 'OLDWARM' }] } }));
    ctx.sessionStorage.setItem('xxdb_warm_v1', JSON.stringify({ legacy: 1 }));

    const rhRow = { kind: 'track', chain: 'robinhood', maker: 'RhW', dir: 'buy', sideText: '买入', amount: '0.5 ETH', symbol: 'RHTOK', mc: '$200K', href: '/token/robinhood/100001_0xrh1', ago: '3s' };
    const baseRow = { kind: 'track', chain: 'base', maker: 'BaseW', dir: 'buy', sideText: '买入', amount: '0.8 ETH', symbol: 'BASETOK', mc: '$300K', href: '/token/base/100001_0xbase1', ago: '4s' };
    const solRow = { kind: 'track', chain: 'solana', maker: 'SolW', dir: 'buy', sideText: '买入', amount: '2.5 SOL', symbol: 'SOLTOK', mc: '$400K', href: '/token/solana/100001_SolTok111', ago: '5s' };
    const bscRow = { kind: 'track', chain: 'bsc', maker: 'BscW', dir: 'sell', sideText: '卖出', amount: '1.2 BNB', symbol: 'BSCTOK', mc: '$500K', href: '/token/bsc/100001_0xbsc1', ago: '6s' };

    ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({
      'solana:track': [rhRow, baseRow, solRow],
      'bsc:track': [bscRow],
      'all:track': [solRow, bscRow, rhRow]
    }));
    ctx.localStorage.setItem('xxdb_warm_v2', JSON.stringify({
      'solana:track': { ts: Date.now(), items: [baseRow] }
    }));

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    assert.equal(ctx.sessionStorage.getItem('xxdb_sb_cache_v1'), null, 'DeBot must purge xxdb_sb_cache_v1 from sessionStorage');
    assert.equal(ctx.localStorage.getItem('xxdb_warm_v1'), null, 'DeBot must purge xxdb_warm_v1 from localStorage');
    assert.equal(ctx.localStorage.getItem('xxdb_sb_cache_v1'), null, 'DeBot must purge xxdb_sb_cache_v1 from localStorage');
    assert.equal(ctx.sessionStorage.getItem('xxdb_warm_v1'), null, 'DeBot must purge xxdb_warm_v1 from sessionStorage');

    const solCached = dh.getCache('solana', 'track');
    assert.deepEqual(plain(solCached.map(x => x.symbol)), ['SOLTOK'], 'Contaminated robinhood/base rows in solana:track must be dropped');

    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));
    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 300, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));

    const aside = rowHost.querySelector('aside[data-xxdb-sb]');
    const visibleSymbols = () => aside.querySelectorAll('[data-xxdb-sb-kind="track"] .xxdb-sb-tok-pill em').map(e => e.textContent);
    assert.deepEqual(plain(visibleSymbols()), ['SOLTOK'], 'DeBot SOL view must render ONLY SOLTOK after contamination cleanup');
    assert.equal(aside.querySelector('.xxdb-sb-tr-unit').textContent, 'SOL');

    // Switch SOL -> BSC -> ALL cleanly
    aside.querySelector('[data-xxdb-sb-part="chain-btn"]').click();
    aside.querySelector('[data-xxdb-sb-part="chain-menu"] [data-xxdb-chain-opt="bsc"]').click();
    await new Promise(r => setTimeout(r, 20));
    assert.deepEqual(plain(visibleSymbols()), ['BSCTOK'], 'DeBot BSC switch must render ONLY BSCTOK');
    assert.equal(aside.querySelector('.xxdb-sb-tr-unit').textContent, 'BNB');

    aside.querySelector('[data-xxdb-sb-part="chain-btn"]').click();
    aside.querySelector('[data-xxdb-sb-part="chain-menu"] [data-xxdb-chain-opt="all"]').click();
    await new Promise(r => setTimeout(r, 20));
    assert.deepEqual(plain(visibleSymbols()), ['SOLTOK', 'BSCTOK', 'RHTOK'], 'DeBot ALL switch must display matching multi-chain track items');
    assert.equal(aside.querySelector('.xxdb-sb-tr-unit').textContent, '全链');
  }

  // (b) GMGN legacy purge + contaminated sol:track + incompatible native unit filter + SOL -> BSC -> ALL
  {
    const store = {};
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/So11111111111111111111111111111111111111112' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore(store);

    ctx.sessionStorage.setItem('xxsb_cache_v6', JSON.stringify({ 'sol:track': [{ kind: 'track', symbol: 'OLD6' }] }));
    ctx.localStorage.setItem('xxsb_warm_v1', JSON.stringify({ v: 1, entries: { 'sol:track': { t: Date.now(), items: [{ kind: 'track', symbol: 'OLDWARM1' }] } } }));

    const badBsc = { kind: 'track', maker: 'W_BSC', dir: 'buy', sideText: '买入', amount: '1.5 BNB', symbol: 'BADBSC', mc: '$200K', href: '/bsc/token/0xbsc1', ago: '2s' };
    const badBaseSlugless = { kind: 'track', maker: 'W_ETH', dir: 'buy', sideText: '买入', amount: '0.4 ETH', symbol: 'BADETH', mc: '$250K', href: '/token/NoChainSlug', ago: '3s' };
    const goodSol = { kind: 'track', maker: 'W_SOL', dir: 'buy', sideText: '买入', amount: '3.2 SOL', symbol: 'GOODSOL', mc: '$350K', href: '/sol/token/GoodSol111', ago: '4s' };
    const goodBsc = { kind: 'track', maker: 'W_BNB', dir: 'sell', sideText: '卖出', amount: '2.0 BNB', symbol: 'GOODBSC', mc: '$500K', href: '/bsc/token/0xGoodBsc', ago: '5s' };

    ctx.sessionStorage.setItem('xxsb_cache_v7', JSON.stringify({
      'sol:track': [badBsc, badBaseSlugless, goodSol],
      'bsc:track': [goodBsc, badBaseSlugless],
      'all:track': [goodSol, goodBsc, badBaseSlugless]
    }));
    ctx.localStorage.setItem('xxsb_warm_v2', JSON.stringify({
      v: 2,
      entries: {
        'sol:fav': { t: Date.now(), items: [
          { kind: 'token', title: 'WRONGBSC', mc: '$100K', value: '+5%', href: '/bsc/token/0xWrong' },
          { kind: 'token', title: 'RIGHTSOL', mc: '$200K', value: '+9%', href: '/sol/token/RightSol1' }
        ] }
      }
    }));

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    const h = ctx.xxSidebarHelpers;

    assert.equal(ctx.sessionStorage.getItem('xxsb_cache_v6'), null, 'GMGN must purge xxsb_cache_v6');
    assert.equal(ctx.localStorage.getItem('xxsb_warm_v1'), null, 'GMGN must purge xxsb_warm_v1');

    // Native-unit cross-chain guard in filterItemsByChain
    assert.deepEqual(plain(h.filterItemsByChain([badBaseSlugless, goodSol], 'sol').map(x => x.symbol)), ['GOODSOL'], 'filterItemsByChain(sol) must reject ETH-denominated slugless track leak');
    assert.deepEqual(plain(h.filterItemsByChain([badBaseSlugless, goodBsc], 'bsc').map(x => x.symbol)), ['GOODBSC'], 'filterItemsByChain(bsc) must reject ETH-denominated slugless track leak');
    assert.deepEqual(plain(h.filterItemsByChain([badBaseSlugless], 'eth').map(x => x.symbol)), ['BADETH'], 'filterItemsByChain(eth) must keep ETH-denominated track item');
    assert.deepEqual(plain(h.getCache('sol', 'fav').map(x => x.title)), ['RIGHTSOL'], 'GMGN warm sol:fav must purge contaminated bsc item');
    assert.equal(h.resolveFrameChain('track', 'all'), 'all');

    bodyEl.append(makeEl('main', { clientWidth: 1440 }));
    await ctx.xxPrefs.setCols([
      { id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));
    assert.equal(h.canUseMainDocTrack('sol'), true);
    assert.equal(h.canUseMainDocTrack('bsc'), false, 'canUseMainDocTrack must reject main-doc reuse across chains');

    const aside = doc.querySelector('aside[data-xxsb]');
    const gmgnSyms = () => aside.querySelectorAll('[data-xxsb-kind="track"] .sb-tok-pill em').map(e => e.textContent);
    assert.deepEqual(plain(gmgnSyms()), ['GOODSOL'], 'GMGN initial SOL track renders only GOODSOL');
    assert.equal(aside.querySelector('.sb-trbar-unit').textContent, 'SOL');

    aside.querySelector('[data-xxsb-part="chain-btn"]').click();
    aside.querySelector('[data-xxsb-part="chain-menu"] [data-xxsb-chain="bsc"]').click();
    await new Promise(r => setTimeout(r, 20));
    assert.deepEqual(plain(gmgnSyms()), ['GOODBSC'], 'GMGN BSC track renders only GOODBSC');
    assert.equal(aside.querySelector('.sb-trbar-unit').textContent, 'BNB');

    aside.querySelector('[data-xxsb-part="chain-btn"]').click();
    aside.querySelector('[data-xxsb-part="chain-menu"] [data-xxsb-chain="all"]').click();
    await new Promise(r => setTimeout(r, 20));
    assert.deepEqual(plain(gmgnSyms()), ['GOODSOL', 'GOODBSC', 'BADETH'], 'GMGN ALL track displays all chains cleanly');
    assert.equal(aside.querySelector('.sb-trbar-unit').textContent, '全链');
  }
});

// 39. DeBot track fusion feeder sharing (1 iframe across chains, no single-chain tabs -> no infinite stillLoading) + cleanupLoadMoreScope
await checkAsync('DeBot fusion track feeder sharing (1 iframe, no stillLoading hang) & cleanupLoadMoreScope deadlock recovery', async () => {
  let simNow = Date.now();
  const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
    pathname: '/token/solana/100001_So11111111111111111111111111111111111111112',
    origin: 'https://debot.ai',
    hostname: 'debot.ai'
  });
  const RealDate = ctx.Date || Date;
  class MockDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [simNow])); }
    static now() { return simNow; }
  }
  ctx.Date = MockDate;
  ctx.navigator = { language: 'zh-CN' };
  ctx.chrome = makeChromeStore({});
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
  const dh = ctx.xxDebotSidebarHelpers;

  // Shared feeder identity across chains
  assert.equal(dh.frameStateKeyFor('track', 'solana'), 'track');
  assert.equal(dh.frameStateKeyFor('track', 'bsc'), 'track');
  assert.equal(dh.frameStateKeyFor('track', 'all'), 'track');
  assert.equal(dh.targetNormalizedUrlForScope('track', 'solana'), 'https://debot.ai/popout/track?trackPanel=track');
  assert.equal(dh.targetNormalizedUrlForScope('track', 'bsc'), 'https://debot.ai/popout/track?trackPanel=track');

  // syncDeBotFrameChainTab returns false without single-chain tab, and caps tab-click attempts at 3
  const noTabBody = makeEl('body', {}, makeEl('div', { text: '融合面板' }));
  const noTabDoc = {
    querySelector: s => noTabBody.querySelector(s),
    querySelectorAll: s => noTabBody.querySelectorAll(s)
  };
  assert.equal(dh.syncDeBotFrameChainTab(noTabDoc, 'solana', 'track'), false);

  let tabClicks = 0;
  const solBtn = makeEl('button', { text: 'SOL' });
  solBtn.addEventListener('click', () => { tabClicks++; });
  const tabBody = makeEl('body', {}, solBtn);
  const tabDoc = {
    defaultView: { getComputedStyle: () => ({}) },
    querySelector: s => tabBody.querySelector(s),
    querySelectorAll: s => tabBody.querySelectorAll(s)
  };
  const stKey = 'tabcap_test';
  assert.equal(dh.syncDeBotFrameChainTab(tabDoc, 'solana', stKey), true);
  assert.equal(dh.syncDeBotFrameChainTab(tabDoc, 'solana', stKey), false, 'Throttle within 1500ms must prevent rapid duplicate clicks');
  simNow += 2000;
  assert.equal(dh.syncDeBotFrameChainTab(tabDoc, 'solana', stKey), true);
  simNow += 2000;
  assert.equal(dh.syncDeBotFrameChainTab(tabDoc, 'solana', stKey), true);
  simNow += 2000;
  assert.equal(dh.syncDeBotFrameChainTab(tabDoc, 'solana', stKey), false, 'syncDeBotFrameChainTab must stop retrying after 3 attempts');
  assert.equal(tabClicks, 3);

  // Mount two track columns (solana + bsc) -> strictly 1 track feeder iframe
  const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
  bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));
  await ctx.xxDebotPrefs.setCols([
    { id: 'c1', tabs: ['track', 'fav'], active: 'track', collapsed: false, width: 300, xSub: 'all', cfg: false, chainFilter: 'auto' },
    { id: 'c2', tabs: ['track', 'fav'], active: 'track', collapsed: false, width: 300, xSub: 'all', cfg: false, chainFilter: 'bsc' }
  ]);
  await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));

  const trackFrames = doc.querySelectorAll('iframe[data-xxdb-sb-frame]').filter(f => String(f.src || '').includes('/popout/track'));
  assert.equal(trackFrames.length, 1, 'Multi-chain track columns must share strictly 1 track feeder iframe');
  const frame = trackFrames[0];

  // Populate fusion feeder DOM with MIXED rows (base + solana + bsc) and NO single-chain tab buttons
  function makeFusionTrackCard({ href, walletHref, walletName, sym, unitAmt, mc }) {
    return makeEl('a', { classes: ['_card_b4ks4_1'], attrs: { href } },
      makeEl('div', { classes: ['_header_b4ks4_5'] },
        makeEl('div', { classes: ['_wallet_b4ks4_20'] },
          makeEl('a', { attrs: { href: walletHref } }, makeEl('span', { classes: ['_wallet-name_b4ks4_25'], text: walletName }))
        ),
        makeEl('span', { classes: ['w-min'], attrs: { 'aria-label': '01/01 10:00:00' }, text: '5s' })
      ),
      makeEl('div', { classes: ['_body_b4ks4_12'] },
        makeEl('span', { classes: ['_action_b4ks4_33'], attrs: { style: 'color: var(--success-10);' }, text: '买入' }),
        makeEl('span', { classes: ['_native-amount_b4ks4_41'], text: unitAmt }),
        makeEl('a', { attrs: { href } }, makeEl('span', { classes: ['_symbol_b4ks4_52'], text: sym })),
        makeEl('div', { classes: ['_market-cap_b4ks4_60'] }, makeEl('div', { text: mc }))
      )
    );
  }
  const fusionBody = makeEl('body', {},
    makeFusionTrackCard({ href: '/token/base/100001_0xBaseFusion', walletHref: '/address/base/0xW1', walletName: 'BaseWhale', sym: 'BASEFUS', unitAmt: '0.5', mc: '$200K' }),
    makeFusionTrackCard({ href: '/token/solana/100001_SolFusion111', walletHref: '/address/solana/SolW1', walletName: 'SolWhale', sym: 'SOLFUS', unitAmt: '2.1', mc: '$350K' }),
    makeFusionTrackCard({ href: '/token/bsc/100001_0xBscFusion', walletHref: '/address/bsc/0xBscW1', walletName: 'BscWhale', sym: 'BSCFUS', unitAmt: '1.4', mc: '$500K' })
  );
  frame.contentDocument = {
    location: { pathname: '/popout/track', search: '?trackPanel=track' },
    readyState: 'complete',
    body: fusionBody,
    defaultView: { localStorage: ctx.localStorage, getComputedStyle: () => ({}) },
    querySelector: s => fusionBody.querySelector(s),
    querySelectorAll: s => fusionBody.querySelectorAll(s)
  };
  dh.pollAll();

  const asides = rowHost.querySelectorAll('aside[data-xxdb-sb]');
  assert.deepEqual(plain(asides[0].querySelectorAll('[data-xxdb-sb-kind="track"] .xxdb-sb-tok-pill em').map(e => e.textContent)), ['SOLFUS'], 'Fusion feeder with no single-chain tabs must yield SOLFUS for solana column');
  assert.deepEqual(plain(asides[1].querySelectorAll('[data-xxdb-sb-kind="track"] .xxdb-sb-tok-pill em').map(e => e.textContent)), ['BSCFUS'], 'Shared fusion feeder must simultaneously yield BSCFUS for bsc column');
  assert.equal(asides[0].querySelector('[data-xxdb-sb-part="empty"]'), null, 'solana column must NOT stay in loading/empty state');

  // Switch c1 to robinhood when fusion feeder has ZERO robinhood cards -> finishes cleanly with empty message instead of infinite loading
  asides[0].querySelector('[data-xxdb-sb-part="chain-btn"]').click();
  asides[0].querySelector('[data-xxdb-sb-part="chain-menu"] [data-xxdb-chain-opt="robinhood"]').click();
  await new Promise(r => setTimeout(r, 20));
  for (let i = 0; i < 14; i++) dh.pollAll();
  const rhMsg = asides[0].querySelector('[data-xxdb-sb-part="empty"]')?.textContent || '';
  assert.ok(rhMsg && !/加载|Loading/i.test(rhMsg), `Missing chain rows in fusion feeder must settle on empty state instead of infinite loading, got: "${rhMsg}"`);

  // cleanupLoadMoreScope: start loadMoreForScope on c2 ('bsc:track'), switch c2 off track mid-wait, then back on -> state resets cleanly
  const scroller = makeEl('div', { style: { overflowY: 'auto' }, clientHeight: 400, scrollHeight: 1600, scrollTop: 0 }, fusionBody);
  frame.contentDocument.body = scroller;
  frame.contentDocument.querySelector = s => scroller.querySelector(s);
  frame.contentDocument.querySelectorAll = s => scroller.querySelectorAll(s);
  const lmPromise = dh.loadMoreForScope('track', 'bsc');
  const stBefore = dh.getLoadMoreState('bsc:track');
  assert.equal(Boolean(stBefore && (stBefore.loading || stBefore.scrollingFeeder || stBefore.needScroll)), true, 'loadMoreForScope must mark bsc:track active');

  asides[1].querySelector('[data-xxdb-sb-part="tabs"] [data-xxdb-sb-key="fav"]').click();
  await new Promise(r => setTimeout(r, 15));
  await lmPromise;
  const stAfterLeave = dh.getLoadMoreState('bsc:track');
  assert.equal(Boolean(stAfterLeave.loading || stAfterLeave.scrollingFeeder || stAfterLeave.needScroll), false, 'Switching away from shared track column must reset loadMoreState flags via cleanupLoadMoreScope');
});

// 40. DeBot & GMGN fav default sort (「默认」 active, dir='none'), multi-group added_time desc, metrics & monitor onBatch non-reordering
await checkAsync('DeBot & GMGN fav default order (added_time desc, 「默认」 active), metrics non-reordering & monitor onBatch safety', async () => {
  // (a) DeBot multi-group added_time desc + metrics enrichment preservation + monitor onBatch stale overwrite guard
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/100001_So111',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.localStorage.setItem('user_info', JSON.stringify({ user_id: 42 }));
    ctx.localStorage.setItem('favorite_list', '101');

    let resolveBatch;
    const batchPromise = new Promise(r => { resolveBatch = r; });

    ctx.fetch = async url => {
      const u = String(url);
      const okJson = json => ({ ok: true, status: 200, async json() { return json; } });
      if (u.includes('/api/token/group/list')) {
        return okJson({ code: 0, data: [{ group_id: 101, group_name: 'G1', type: 1 }, { group_id: 102, group_name: 'G2', type: 2 }] });
      }
      if (u.includes('/api/self-select/token/group/rank') && u.includes('group_id=101')) {
        return okJson({
          code: 0,
          data: [
            { chain: 'solana', address: 'FavOld111', symbol: 'FAV_OLD', added_time: 1700000100, market_info: { mkt_cap: 500000, percent_24h: 0.05 } },
            { chain: 'solana', address: 'FavShared222', symbol: 'FAV_SHARED', added_time: 1700000200, market_info: { mkt_cap: 600000, percent_24h: 0.01 } }
          ]
        });
      }
      if (u.includes('/api/self-select/token/group/rank') && u.includes('group_id=102')) {
        return okJson({
          code: 0,
          data: [
            { chain: 'solana', address: 'FavNew333', symbol: 'FAV_NEW', added_time: 1700000900, market_info: { mkt_cap: 700000, percent_24h: 0.03 } },
            { chain: 'solana', address: 'FavShared222', symbol: 'FAV_SHARED', added_time: 1700001500, market_info: { mkt_cap: 600000, percent_24h: 0.01 } }
          ]
        });
      }
      if (u.includes('/api/dashboard/token/market/metrics')) {
        // Give FAV_OLD +200% so a buggy sort would move it first
        const pct24 = u.includes('FavOld111') ? 2.0 : (u.includes('FavNew333') ? 0.1 : 0.01);
        return okJson({ code: 0, data: { mkt_cap: 800000, metrics: { '5m': { percent: 0.01 }, '1h': { percent: 0.02 }, '24h': { percent: pct24 } } } });
      }
      if (u.includes('/api/official/signal/channel/list')) {
        return okJson({
          code: 0,
          data: {
            meta: {
              tokens: {
                MonOwn111: { symbol: 'MONOWN', chain: 'solana', creation_timestamp: Math.floor(Date.now() / 1000) - 180 }
              }
            },
            results: [{
              meta: { strategy_info: { group_name: '自选信号' }, create_time: Math.floor(Date.now() / 1000) - 180 },
              monitor_data: {
                record_data: {
                  token: 'MonOwn111',
                  chain: 'solana',
                  token_symbol: 'MONOWN',
                  signal_number_in_24h: 3,
                  token_trading_stat: { mkt_cap: 900000, percent24h: 0.2, price: 1 },
                  wallet_stats: [{ wallet: '', alias: 'SmartWallet-999', volume: 5000 }]
                }
              }
            }]
          }
        });
      }
      if (u.includes('/api/official/signal/channel/heatmap')) {
        return okJson({ code: 0, data: { meta: { signals: { MonOwn111: { signal_count: 3 } } } } });
      }
      if (u.includes('/api/wallet/remark/wallets/token/wallets')) {
        const res = await batchPromise;
        return okJson(res);
      }
      if (u.includes('/api/wallet/group/list')) {
        return okJson({ code: 0, data: [] });
      }
      if (u.includes('/api/wallet/remark/list')) {
        return okJson({ code: 0, data: [{ wallet: 'SolOwnWallet1111111111111111111111111111111', remark: '我的主号', color: '#86d99f' }] });
      }
      return { ok: false, status: 404, async json() { return {}; } };
    };

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    const favRes = await dh.fetchDeBotFeedViaApi('fav', 'solana', { force: true });
    assert.equal(favRes.ok, true);
    assert.deepEqual(plain(favRes.items.map(x => x.title)), ['FAV_SHARED', 'FAV_NEW', 'FAV_OLD'], 'Multi-group fav must keep max(addedTime) and sort added_time descending');
    assert.equal(favRes.items[0].addedTime, 1700001500);

    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));
    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['fav', 'monitor'], active: 'fav', collapsed: false, width: 300, xSub: 'all', cfg: false }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));
    await new Promise(r => setTimeout(r, 40));

    const aside = rowHost.querySelector('aside[data-xxdb-sb]');
    const defBtn = aside.querySelector('[data-xxdb-sb-part="sortbar"] .xxdb-sb-sort-def');
    assert.equal(defBtn?.getAttribute('aria-pressed'), 'true', 'DeBot fav default sort button 「默认」 must be aria-pressed="true"');
    const favOrderAfterMetrics = aside.querySelectorAll('[data-xxdb-sb-kind="token"] [data-xxdb-sb-part="title"]').map(el => el.textContent);
    assert.deepEqual(plain(favOrderAfterMetrics), ['FAV_SHARED', 'FAV_NEW', 'FAV_OLD'], 'Metrics enrichment must NOT reorder DeBot fav when tokSort.dir === "none"');

    // Monitor onBatch race protection: add a paged item MON_PAGE2 while batchPromise is pending
    aside.querySelector('[data-xxdb-sb-part="tabs"] [data-xxdb-sb-key="monitor"]').click();
    await new Promise(r => setTimeout(r, 25));
    const beforeBatch = dh.getCache('solana', 'monitor') || [];
    assert.equal(beforeBatch[0]?.title, 'MONOWN');
    dh.saveCache('solana', 'monitor', [
      ...beforeBatch,
      { kind: 'token', chain: 'solana', address: 'MonPage222', title: 'MON_PAGE2', mc: '$500K', value: '+$1,000', pct: '+5%', href: '/token/solana/MonPage222', down: false, pctDown: false }
    ]);
    resolveBatch({
      code: 0,
      data: {
        wallets: [{
          chain: 'solana',
          token: 'MonOwn111',
          wallet: 'SolOwnWallet1111111111111111111111111111111',
          native_balance: 3.5,
          profit: { buy_times: 2, sell_times: 0, buy_volume: 2500, sell_volume: 0, last_trade_time: Math.floor(Date.now() / 1000) - 30 }
        }]
      }
    });
    await new Promise(r => setTimeout(r, 30));

    const afterBatch = dh.getCache('solana', 'monitor') || [];
    assert.deepEqual(plain(afterBatch.map(x => x.title)), ['MONOWN', 'MON_PAGE2'], 'onBatch completion must merge onto latest monitor cache without dropping MON_PAGE2');
    assert.equal(afterBatch[0].wallets?.[0]?.remark, '我的主号', 'onBatch completion must still attach own-wallet remark to MONOWN');
  }

  // (b) GMGN fav 「默认」 active + metrics enrichment does NOT reorder
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/So111' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    const favFixture = [
      { kind: 'token', title: 'GM_FIRST', mc: '$400K', value: '+2%', pct: '+2%', down: false, pctDown: false, href: '/sol/token/Gm111', pcts: { '24h': '+2%' }, pctNums: { '24h': 2 } },
      { kind: 'token', title: 'GM_SECOND', mc: '$500K', value: '+5%', pct: '+5%', down: false, pctDown: false, href: '/sol/token/Gm222', pcts: { '24h': '+5%' }, pctNums: { '24h': 5 } },
      { kind: 'token', title: 'GM_THIRD', mc: '$600K', value: '+150%', pct: '+150%', down: false, pctDown: false, href: '/sol/token/Gm333', pcts: { '24h': '+150%' }, pctNums: { '24h': 150 } }
    ];
    ctx.sessionStorage.setItem('xxsb_cache_v7', JSON.stringify({ 'sol:fav': favFixture }));
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    const h = ctx.xxSidebarHelpers;
    bodyEl.append(makeEl('main', { clientWidth: 1440 }));

    await ctx.xxPrefs.setCols([{ id: 'c1', tabs: ['fav'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false }]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));
    const aside = doc.querySelector('aside[data-xxsb]');
    const defBtn = aside.querySelector('[data-xxsb-part="sortbar"] [data-xxsb-sort-reset]');
    assert.equal(defBtn?.getAttribute('aria-pressed'), 'true', 'GMGN fav 「默认」 sort button must be aria-pressed="true" by default');
    assert.deepEqual(plain(h.sortTokenItems(favFixture, { period: '24h', dir: 'none' }).map(x => x.title)), ['GM_FIRST', 'GM_SECOND', 'GM_THIRD']);
    assert.deepEqual(
      plain(aside.querySelectorAll('[data-xxsb-kind="token"] [data-xxsb-part="title"]').map(el => el.textContent)),
      ['GM_FIRST', 'GM_SECOND', 'GM_THIRD'],
      'GMGN fav must preserve added/default order without sorting by +150% when dir === "none"'
    );
  }
});

// 41. Live relative age recomputation (11h-old rows & Dec -> Jan rollover) + 15s text-only refresh without DOM node rebuild
await checkAsync('Live relative age recomputation (11h & Dec->Jan rollover) + 15s timer text-only refresh preserving row DOM nodes', async () => {
  // (a) DeBot pure timestamp/rollover + live 15s setInterval text-only refresh
  {
    let simNow = new Date(2026, 0, 1, 10, 10, 0).getTime(); // Jan 1 2026 10:10:00
    const intervals = [];
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/100001_So111',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    const RealDate = ctx.Date || Date;
    class MockDate extends RealDate {
      constructor(...args) { super(...(args.length ? args : [simNow])); }
      static now() { return simNow; }
    }
    ctx.Date = MockDate;
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.setInterval = (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; };

    ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({
      'solana:track': [
        { kind: 'track', chain: 'solana', maker: 'RollW', dir: 'buy', sideText: '买入', amount: '1 SOL', symbol: 'ROLLTOK', mc: '$200K', href: '/token/solana/100001_Roll1', ago: '4s', time: '12/31 23:10:00' },
        { kind: 'track', chain: 'solana', maker: 'LiveW', dir: 'buy', sideText: '买入', amount: '2 SOL', symbol: 'LIVETOK', mc: '$300K', href: '/token/solana/100001_Live1', ago: '45s', time: '01/01 10:09:15' }
      ],
      'solana:monitor': [
        { kind: 'token', chain: 'solana', title: 'STATICAGE', mc: '$500K', value: '+$1,000', pct: '+12%', href: '/token/solana/100001_Stat1', age: '7m' }
      ]
    }));

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    assert.equal(dh.resolveItemDisplayAge({ kind: 'track', ago: '4s', time: '12/31 23:10:00' }, simNow), '11h', 'DeBot Dec->Jan rollover 11h-old row must recompute to 11h');
    assert.equal(dh.resolveItemDisplayAge({ kind: 'token', age: '7m' }, simNow), '7m', 'DeBot must fall back to stored age when no absolute timestamp exists');

    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));
    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 300, xSub: 'all', cfg: false }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));

    const aside = rowHost.querySelector('aside[data-xxdb-sb]');
    const cardsBefore = aside.querySelectorAll('[data-xxdb-sb-kind="track"]');
    assert.equal(cardsBefore[0].querySelector('.xxdb-sb-tr-time span').textContent, '11h');
    assert.equal(cardsBefore[1].querySelector('.xxdb-sb-tr-time span').textContent, '45s');

    const ageTimer = intervals.find(x => x.ms === 15000);
    assert.ok(ageTimer, 'DeBot must register a 15000ms age refresh interval');

    // Advance mock clock +30s (01/01 10:09:15 becomes 1m old!) & fire 15s interval callback
    simNow += 30000;
    ageTimer.fn();

    const cardsAfter = aside.querySelectorAll('[data-xxdb-sb-kind="track"]');
    assert.equal(cardsAfter[0], cardsBefore[0], '15s age refresh must NOT rebuild track row DOM element (row 0)');
    assert.equal(cardsAfter[1], cardsBefore[1], '15s age refresh must NOT rebuild track row DOM element (row 1)');
    assert.equal(cardsAfter[1].querySelector('.xxdb-sb-tr-time span').textContent, '1m', '15s timer text-only refresh updates 45s -> 1m');
  }

  // (b) GMGN pure timestamp/rollover + live 15s setInterval text-only refresh
  {
    let simNow = new Date(2026, 0, 1, 10, 10, 0).getTime();
    const intervals = [];
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/So111' });
    const RealDate = ctx.Date || Date;
    class MockDate extends RealDate {
      constructor(...args) { super(...(args.length ? args : [simNow])); }
      static now() { return simNow; }
    }
    ctx.Date = MockDate;
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.setInterval = (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; };

    ctx.sessionStorage.setItem('xxsb_cache_v7', JSON.stringify({
      'sol:track': [
        { kind: 'track', maker: 'RollG', dir: 'buy', sideText: '买入', amount: '1 SOL', symbol: 'GROLL', mc: '$200K', href: '/sol/token/Groll1', ago: '2s', time: '12-31 23:10:00' },
        { kind: 'track', maker: 'LiveG', dir: 'buy', sideText: '买入', amount: '2 SOL', symbol: 'GLIVE', mc: '$300K', href: '/sol/token/Glive1', ago: '45s', time: '01-01 10:09:15' }
      ]
    }));

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    const h = ctx.xxSidebarHelpers;

    assert.equal(h.resolveItemRelativeAge({ kind: 'track', ago: '2s', time: '12-31 23:10:00' }, simNow), '11h', 'GMGN Dec->Jan rollover 11h-old row must recompute to 11h');
    assert.equal(h.resolveItemRelativeAge({ kind: 'track', ago: '9m', time: '09:00:00' }, simNow), '9m', 'GMGN HH:MM:SS without date must safely fall back to stored ago');

    bodyEl.append(makeEl('main', { clientWidth: 1440 }));
    await ctx.xxPrefs.setCols([{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false }]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));

    const aside = doc.querySelector('aside[data-xxsb]');
    const cardsBefore = aside.querySelectorAll('[data-xxsb-kind="track"]');
    assert.equal(cardsBefore[0].querySelector('.sb-tr-time span').textContent, '11h');
    assert.equal(cardsBefore[1].querySelector('.sb-tr-time span').textContent, '45s');

    const ageTimer = intervals.find(x => x.ms === 15000);
    assert.ok(ageTimer, 'GMGN must register a 15000ms relative age refresh interval');
    simNow += 30000;
    ageTimer.fn();

    const cardsAfter = aside.querySelectorAll('[data-xxsb-kind="track"]');
    assert.equal(cardsAfter[0], cardsBefore[0], 'GMGN 15s refresh must preserve card 0 DOM element');
    assert.equal(cardsAfter[1], cardsBefore[1], 'GMGN 15s refresh must preserve card 1 DOM element');
    assert.equal(cardsAfter[1].querySelector('.sb-tr-time span').textContent, '1m', 'GMGN 15s timer updates 45s -> 1m in place');
  }
});

// 42. Extra bug regressions: transfer_in/out colors, GMGN MC boundary regex, GMGN updateExistingCard track, DeBot recent pct24h
await checkAsync('Extra bug regressions: transfer_in/out colors, GMGN extractDomMarketCap boundary, GMGN updateExistingCard track, DeBot recent pct24h', async () => {
  // (a) DeBot live transfer_in / transfer_out dot & side dataset colors + readDeBotRecent pct24h
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/100001_So111',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({
      'solana:track': [
        { kind: 'track', chain: 'solana', maker: 'WIn', side: 'transfer', dir: 'transfer', sideText: '转入', amount: '1 SOL', symbol: 'TIN', mc: '$100K', href: '/token/solana/100001_Tin1', ago: '2s' },
        { kind: 'track', chain: 'solana', maker: 'WOut', side: 'transfer', dir: 'transfer', sideText: '转出', amount: '2 SOL', symbol: 'TOUT', mc: '$200K', href: '/token/solana/100001_Tout1', ago: '3s' }
      ]
    }));
    ctx.localStorage.setItem('history_bar', JSON.stringify([
      { chain: 'solana', address: 'HistStrip111', symbol: 'HSTRIP', price: 0.001, total_supply: 1000000 }
    ]));
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));
    await ctx.xxDebotPrefs.setCols([{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 300, xSub: 'all', cfg: false }]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));

    const cards = rowHost.querySelectorAll('[data-xxdb-sb-kind="track"]');
    assert.equal(cards[0].getAttribute('data-side'), 'transfer');
    assert.equal(cards[0].querySelector('.xxdb-sb-dot')?.dataset?.side, 'transfer_in', 'DeBot 转入 dot must have data-side="transfer_in"');
    assert.equal(cards[0].querySelector('.xxdb-sb-side')?.dataset?.side, 'transfer_in', 'DeBot 转入 side badge must have data-side="transfer_in"');
    assert.equal(cards[1].querySelector('.xxdb-sb-dot')?.dataset?.side, 'transfer_out', 'DeBot 转出 dot must have data-side="transfer_out"');
    assert.equal(cards[1].querySelector('.xxdb-sb-side')?.dataset?.side, 'transfer_out', 'DeBot 转出 side badge must have data-side="transfer_out"');

    // readDeBotRecent strip enrichment retains pct24h & syncs period maps
    const stripItem = makeEl('div', { classes: ['favorite-bar-virtual-scroller'] },
      makeEl('a', { attrs: { href: '/token/solana/HistStrip111' } },
        makeEl('span', { text: 'HSTRIP' }),
        makeEl('span', { text: ' -14.2%' })
      )
    );
    const recentHost = makeEl('div', {}, stripItem);
    const recentDoc = {
      defaultView: { localStorage: ctx.localStorage, getComputedStyle: () => ({}) },
      querySelector: s => recentHost.querySelector(s),
      querySelectorAll: s => recentHost.querySelectorAll(s)
    };
    const recItems = dh.readDeBotRecent(recentDoc, 'solana', ctx.localStorage);
    assert.equal(recItems[0].pct, '-14.2%');
    assert.equal(recItems[0].pct24h, '-14.2%', 'DeBot strip recent must set pct24h for 24h sort parity');
    assert.equal(dh.resolveTokenDisplayPct(recItems[0], '24h').text, '-14.2%');
  }

  // (b) GMGN readWatch/readRecent extractDomMarketCap boundary + updateExistingCard track in-place update + dynamic SPA nav
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/So111' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.sessionStorage.setItem('xxsb_cache_v7', JSON.stringify({
      'sol:track': [
        { kind: 'track', maker: 'W1', makerHref: '/sol/address/W1Addr', dir: 'transfer', sideText: '转入', amount: '1.0 SOL', symbol: 'OLDTOK', mc: '$100K', pnl: '+10%', pnlDown: false, href: '/sol/token/OldTok1', ago: '5s' }
      ]
    }));
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    const h = ctx.xxSidebarHelpers;

    // extractDomMarketCap word boundary check in readWatch
    const wRow1 = makeEl('div', { attrs: { 'data-recycler-key': 'k1' } },
      makeEl('a', { attrs: { href: '/sol/token/PepeMC1' }, text: 'PEPE' }),
      ' $0.0042 Token $450K +12.5%'
    );
    const wRow2 = makeEl('div', { attrs: { 'data-recycler-key': 'k2' } },
      makeEl('a', { attrs: { href: '/sol/token/MewTax1' }, text: 'MEW' }),
      ' $0.01 Tax 0% +15.0%'
    );
    const wHost = makeEl('div', {}, wRow1, wRow2);
    const wDoc = {
      defaultView: { getComputedStyle: () => ({}) },
      querySelector: s => wHost.querySelector(s),
      querySelectorAll: s => wHost.querySelectorAll(s)
    };
    const watched = h.readWatch(wDoc, 'sol');
    assert.equal(watched[0].mc, '$450K', 'Price $0.0042 followed by Token must NOT grab "$0.0042 T" instead of $450K');
    assert.equal(watched[1].mc, '$0.01', 'Price $0.01 followed by Tax must NOT produce "$0.01 T"');

    // GMGN updateExistingCard track branch preserves card node and updates dot/sideText/pnl/mc + _xxItem SPA target
    bodyEl.append(makeEl('main', { clientWidth: 1440 }));
    await ctx.xxPrefs.setCols([{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false }]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));

    const aside = doc.querySelector('aside[data-xxsb]');
    const cardBefore = aside.querySelector('[data-xxsb-kind="track"]');
    assert.equal(cardBefore.querySelector('.sb-dot')?.dataset?.side, 'transfer_in');
    assert.equal(cardBefore.querySelector('.sb-tr-pnl')?.textContent, '+10%');

    const sameKeyItem = { kind: 'track', maker: 'W1', makerHref: '/sol/address/W1Addr', dir: 'transfer', sideText: '转出', amount: '1.0 SOL', symbol: 'OLDTOK', mc: '$920K', pnl: '-35%', pnlDown: true, href: '/sol/token/OldTok1', ago: '8s' };
    h.saveCache('sol', 'track', [sameKeyItem]);
    ctx.xxSidebarSync(true, 'zh', { sidebarCols: [{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false }] });

    const cardAfter = aside.querySelector('[data-xxsb-kind="track"]');
    assert.equal(cardAfter, cardBefore, 'Matching stream key track item must update card in place via updateExistingCard');
    assert.equal(cardAfter.querySelector('.sb-dot')?.dataset?.side, 'transfer_out', 'Updated GMGN track dot must have data-side="transfer_out"');
    assert.equal(cardAfter.querySelector('.sb-tr-pnl')?.textContent, '-35%');
    assert.equal(cardAfter.querySelector('.sb-tr-pnl')?.dataset?.down, 'true');
    assert.ok(cardAfter.querySelector('.sb-tr-foot')?.textContent.includes('$920K'), 'Updated GMGN track card footer updates MC to $920K');
    cardAfter._xxItem = { ...cardAfter._xxItem, href: '/sol/token/NewTok2' };
    cardAfter.click();
    assert.equal(JSON.parse(doc.documentElement.dataset.xxyySpaNav || '{}').href, '/sol/token/NewTok2', 'Dynamic _xxItem listener must navigate to updated href');

    // GMGN empty view quick-switch buttons ([data-xxsb-empty-act="all"] & [data-xxsb-empty-act="auto"])
    h.clearCache('bsc', 'track');
    aside.querySelector('[data-xxsb-part="chain-btn"]').click();
    aside.querySelector('[data-xxsb-part="chain-menu"] [data-xxsb-chain="bsc"]').click();
    await new Promise(r => setTimeout(r, 20));
    const emptyActAll = aside.querySelector('[data-xxsb-part="empty"] [data-xxsb-empty-act="all"]');
    const emptyActAuto = aside.querySelector('[data-xxsb-part="empty"] [data-xxsb-empty-act="auto"]');
    assert.ok(emptyActAll && emptyActAuto, 'GMGN empty pinned track column must show quick-switch all & auto buttons');
    emptyActAuto.click();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(aside.querySelector('[data-xxsb-part="chain-btn"]').dataset.pinned, 'false', 'Clicking Follow page button must reset GMGN chainFilter to auto');
  }
});

// 43. DeBot direct POST /api/wallet/track/transactions fast-path, cursor pagination, wallet-count diagnostics, quick-switch & fallback
await checkAsync('DeBot direct track API, cursor load-more, empty-chain wallet diagnostics & quick-switch buttons', async () => {
  const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
    pathname: '/token/robinhood/100001_0xRobinToken1',
    origin: 'https://debot.ai',
    hostname: 'debot.ai'
  });
  ctx.navigator = { language: 'zh-CN' };
  ctx.chrome = makeChromeStore({});
  ctx.localStorage.setItem('_100001_track_group_ids', '[55676, 55698]');

  const nowSec = Math.floor(Date.now() / 1000) - 90;
  const postLog = [];
  let ethCursorCalls = 0;
  let forceTrackFail = false;

  ctx.fetch = async (url, opts = {}) => {
    const u = String(url);
    const okJson = json => ({ ok: true, status: 200, async json() { return json; } });
    if (u.includes('/api/wallet/group/list')) {
      return okJson({ code: 0, data: [{ id: 55676, group_name: '默认分组' }, { id: 214119, group_name: 'robinhood路由' }] });
    }
    if (u.includes('/api/wallet/remark/list')) {
      return okJson({
        code: 0,
        data: [{ wallet: '0xethwhale1', remark: 'ETH鲸鱼', color: '#22c55e', avatar_url: 'https://sgrs.debot.ai/av1.png' }]
      });
    }
    if (u.includes('/api/wallet/track/list')) {
      const ch = new URL(u, 'https://debot.ai').searchParams.get('chain');
      if (ch === 'solana') return okJson({ code: 0, data: { wallets: [{ wallet: 'SolOnly1', trade_times_7d: 0 }] } });
      if (ch === 'monad') return okJson({ code: 0, data: { wallets: [] } });
      return okJson({ code: 0, data: { wallets: [{ wallet: 'W1' }, { wallet: 'W2' }, { wallet: 'W3' }, { wallet: 'W4' }, { wallet: 'W5' }], next: 'p2' } });
    }
    if (u.includes('/api/wallet/track/transactions')) {
      if (forceTrackFail) return { ok: false, status: 500, async json() { return { code: 500 }; } };
      const body = opts?.body ? JSON.parse(opts.body) : {};
      postLog.push({ method: opts?.method, credentials: opts?.credentials, contentType: opts?.headers?.['content-type'], body });
      const chains = body.chains || [];
      if (chains.length === 1 && chains[0] === 'solana') {
        return okJson({ code: 0, data: { meta: { token: {}, wallet: {} }, transactions: [], next: '' } });
      }
      if (chains.length === 1 && chains[0] === 'monad') {
        return okJson({ code: 0, data: { meta: { token: {}, wallet: {} }, transactions: [], next: '' } });
      }
      if (chains.length === 1 && chains[0] === 'eth') {
        if (body.next === 'cursor_eth_p2') {
          ethCursorCalls++;
          return okJson({
            code: 0,
            data: {
              meta: {
                token: { '0xEthTok2': { chain: 'eth', address: '0xEthTok2', symbol: 'ETHOLD', decimals: 18, total_supply: 1e24, logo: 'https://sgrs.debot.ai/eth2.png' } },
                wallet: { '0xethkol2': { kol_smart_wallet: { twitter_handle: 'VitalikFan', avatar_url: 'https://sgrs.debot.ai/kol.png' } } }
              },
              transactions: [
                {
                  chain: 'eth', token: '0xEthTok2', base_token: 'ETH', base_token_amount: 0.75,
                  uuid: 'tx_eth_2', time: nowSec - 600, op: 'sell', position_action: 'reduce',
                  volume: 1500, price: 0.0005, trader: '0xethkol2', profit_rate: 2.33,
                  native_token_price: 2000
                },
                {
                  chain: 'eth', token: '0xEthTok2', base_token: '',
                  uuid: 'tx_eth_3', time: nowSec - 900, op: 'trans_in', position_action: 'trans_in',
                  volume: 500, price: 0.0005, trader: '0xethwhale1', profit_rate: 0,
                  native_token_price: 2000
                }
              ],
              next: ''
            }
          });
        }
        return okJson({
          code: 0,
          data: {
            meta: {
              token: { '0xEthTok1': { chain: 'eth', address: '0xEthTok1', symbol: 'PEPEETH', decimals: 6, total_supply: 1e15, logo: 'https://sgrs.debot.ai/eth1.png' } },
              wallet: {}
            },
            transactions: [
              {
                chain: 'eth', token: '0xEthTok1', base_token: 'ETH', base_token_amount: 1.5,
                uuid: 'tx_eth_1', time: nowSec, op: 'buy', position_action: 'open',
                volume: 3000, price: 0.0000126, trader: '0xethwhale1', profit_rate: 0,
                native_token_price: 2000
              }
            ],
            next: 'cursor_eth_p2'
          }
        });
      }
      if (chains.length === 1 && chains[0] === 'robinhood') {
        return okJson({
          code: 0,
          data: {
            meta: { token: { '0xRhTok1': { chain: 'robinhood', address: '0xRhTok1', symbol: 'WARREN', decimals: 18, total_supply: 1e24 } }, wallet: {} },
            transactions: [
              { chain: 'robinhood', token: '0xRhTok1', base_token: 'ETH', base_token_amount: 0.02, uuid: 'tx_rh_1', time: nowSec, op: 'trans_in', position_action: 'trans_in', volume: 33, price: 0.25, trader: '0xrh1' }
            ],
            next: ''
          }
        });
      }
      // All chains
      return okJson({
        code: 0,
        data: {
          meta: {
            token: {
              '0xRhTok1': { chain: 'robinhood', address: '0xRhTok1', symbol: 'WARREN', decimals: 18, total_supply: 1e24 },
              '0xEthTok1': { chain: 'eth', address: '0xEthTok1', symbol: 'PEPEETH', decimals: 6, total_supply: 1e15 }
            },
            wallet: {}
          },
          transactions: [
            { chain: 'robinhood', token: '0xRhTok1', base_token: 'ETH', base_token_amount: 0.02, uuid: 'tx_all_1', time: nowSec, op: 'buy', position_action: 'open', trader: '0xrh1', price: 0.25 },
            { chain: 'eth', token: '0xEthTok1', base_token: 'ETH', base_token_amount: 1.5, uuid: 'tx_all_2', time: nowSec - 30, op: 'sell', position_action: 'close', trader: '0xethwhale1', price: 0.0000126, profit_rate: -0.35 }
          ],
          next: ''
        }
      });
    }
    return { ok: false, status: 404, async json() { return { code: 404 }; } };
  };

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
  const dh = ctx.xxDebotSidebarHelpers;

  // Verify direct unit parse helper on mixed payload
  const unitParsed = dh.parseTrackTransactionsApiPayload({
    code: 0,
    data: {
      meta: { token: { '0xTokA': { chain: 'eth', address: '0xTokA', symbol: 'TOKA', decimals: 6, total_supply: 1e15 } }, wallet: {} },
      transactions: [{ chain: 'eth', token: '0xTokA', base_token: 'ETH', base_token_amount: 0.25, time: nowSec, op: 'sell', position_action: 'reduce', trader: '0xabc', price: 0.0126, profit_rate: 2.33 }],
      next: 'c1'
    }
  }, 'eth');
  assert.equal(unitParsed.next, 'c1');
  assert.equal(unitParsed.items[0].sideText, '减仓');
  assert.equal(unitParsed.items[0].pnl, '+233%');
  assert.equal(unitParsed.items[0].mc, '$12.6M'); // price 0.0126 * (1e15/1e6 = 1e9) = 12.6M

  const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
  bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));

  // Mount column 1 pinned to 'eth' track
  await ctx.xxDebotPrefs.setCols([
    { id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 300, xSub: 'all', cfg: false, chainFilter: 'eth' }
  ]);
  await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));
  await new Promise(r => setTimeout(r, 40));

  const aside = rowHost.querySelector('aside[data-xxdb-sb]');
  assert.equal(doc.querySelectorAll('iframe[data-xxdb-sb-frame]').length, 0, 'Direct track API must mount ZERO hidden track iframes');
  assert.equal(postLog[0].method, 'POST');
  assert.equal(postLog[0].credentials, 'include');
  assert.deepEqual(postLog[0].body.group_ids, [55676, 214119, 55698]);
  assert.deepEqual(postLog[0].body.chains, ['eth']);

  const symsAfterEth = () => aside.querySelectorAll('[data-xxdb-sb-kind="track"] .xxdb-sb-tok-pill em').map(e => e.textContent);
  assert.deepEqual(plain(symsAfterEth()), ['PEPEETH'], 'ETH direct API loads PEPEETH immediately');
  assert.equal(aside.querySelector('.xxdb-sb-wallet-btn b')?.textContent, 'ETH鲸鱼', 'ETH row must resolve user remark from remark API');

  // Cursor load-more on ETH track
  const lmEth = await dh.loadMoreForScope('track', 'eth');
  assert.equal(lmEth.ok, true);
  assert.equal(ethCursorCalls, 1);
  assert.equal(lmEth.ended, true);
  assert.deepEqual(plain(symsAfterEth()), ['PEPEETH', 'ETHOLD', 'ETHOLD'], 'Cursor loadMore must append older sell & transfer_in items at bottom');
  const ethRows = aside.querySelectorAll('[data-xxdb-sb-kind="track"]');
  assert.equal(ethRows[1].querySelector('.xxdb-sb-tr-pnl')?.textContent, '+233%');
  assert.equal(ethRows[2].querySelector('.xxdb-sb-dot')?.dataset?.side, 'transfer_in', 'Volume-derived trans_in item must show transfer_in color');
  assert.equal(aside.querySelector('[data-xxdb-sb-part="newpill"]')?.hidden, true, 'Appending cursor page must NOT raise unread newpill');

  // Switch to solana (1 tracked wallet, 0 trades -> informative diagnostic + quick-switch buttons)
  aside.querySelector('[data-xxdb-sb-part="chain-btn"]').click();
  aside.querySelector('[data-xxdb-sb-part="chain-menu"] [data-xxdb-chain-opt="solana"]').click();
  await new Promise(r => setTimeout(r, 40));
  const solEmptyText = aside.querySelector('[data-xxdb-sb-part="empty"] .xxdb-sb-empty-text')?.textContent || '';
  assert.ok(solEmptyText.includes('已追踪 1 个地址') && solEmptyText.includes('近期暂无交易记录'), `Unexpected sol empty diagnostic: ${solEmptyText}`);
  assert.ok(aside.querySelector('[data-xxdb-empty-act="auto"]'), 'Must render 切回跟随 quick-switch button');
  assert.ok(aside.querySelector('[data-xxdb-empty-act="all"]'), 'Must render 查看全部链 quick-switch button');

  // Test monad (0 tracked wallets diagnostic)
  aside.querySelector('[data-xxdb-sb-part="chain-btn"]').click();
  aside.querySelector('[data-xxdb-sb-part="chain-menu"] [data-xxdb-chain-opt="monad"]').click();
  await new Promise(r => setTimeout(r, 40));
  const monadEmptyText = aside.querySelector('[data-xxdb-sb-part="empty"] .xxdb-sb-empty-text')?.textContent || '';
  assert.ok(monadEmptyText.includes('尚未添加追踪地址'), `Unexpected monad 0-wallet diagnostic: ${monadEmptyText}`);

  // Click 查看全部链 quick-switch button -> loads multi-chain rows immediately
  aside.querySelector('[data-xxdb-empty-act="all"]').click();
  await new Promise(r => setTimeout(r, 40));
  const lastPostAll = postLog[postLog.length - 1];
  assert.equal(lastPostAll.body.chains.length, dh.DEBOT_SUPPORTED_CHAINS.length, 'Viewing all chains must pass all supported chains');
  assert.deepEqual(plain(symsAfterEth()), ['WARREN', 'PEPEETH']);

  // Switch back to solana then click 切回跟随 (auto = robinhood page chain) -> loads Robinhood row
  aside.querySelector('[data-xxdb-sb-part="chain-btn"]').click();
  aside.querySelector('[data-xxdb-sb-part="chain-menu"] [data-xxdb-chain-opt="solana"]').click();
  await new Promise(r => setTimeout(r, 40));
  aside.querySelector('[data-xxdb-empty-act="auto"]').click();
  await new Promise(r => setTimeout(r, 40));
  assert.equal(aside.querySelector('[data-xxdb-sb-part="chain-btn"]').dataset.pinned, 'false', '切回跟随 must unpin chainFilter back to auto');
  assert.deepEqual(plain(symsAfterEth()), ['WARREN'], 'Unpinning back to auto on Robinhood page must immediately render WARREN');

  // Verify HTTP 500 fallback mounts /popout/track iframe cleanly without crashing
  forceTrackFail = true;
  dh.triggerDebotSpaNav?.('/token/robinhood/100001_0xRobinToken1');
  aside.querySelector('[data-xxdb-sb-part="actions"] [data-xxdb-sb-act="refresh"]').click();
  await new Promise(r => setTimeout(r, 40));
  const fbFrames = doc.querySelectorAll('iframe[data-xxdb-sb-frame]').filter(f => String(f.src || '').includes('/popout/track'));
  assert.equal(fbFrames.length, 1, 'HTTP 500 on /api/wallet/track/transactions must fall back to /popout/track iframe');
});

// 44. Single-row Track Filter Drawer on tabs-row (GMGN & DeBot): collapsed by default, toggle open/close, outside click & Escape, badge state, filter persistence
await checkAsync('Single-row Track Filter Drawer sits on tabs-row, defaults collapsed (0 extra rows), and retains active filters', async () => {
  const gmgnCss = fs.readFileSync(path.join(ROOT, 'sidebar.css'), 'utf8');
  const debotCss = fs.readFileSync(path.join(ROOT, 'debot-sidebar.css'), 'utf8');

  const gTabsRowCss = cssBlockAfter(gmgnCss, 'aside[data-xxsb] [data-xxsb-part="tabs-row"] {');
  assert.ok(gTabsRowCss && /display\s*:\s*flex/i.test(gTabsRowCss) && /flex-wrap\s*:\s*nowrap/i.test(gTabsRowCss));
  const gTrbarCss = cssBlockAfter(gmgnCss, 'aside[data-xxsb] [data-xxsb-part="trbar"] {');
  assert.ok(gTrbarCss && /position\s*:\s*absolute/i.test(gTrbarCss));

  const dTabsRowCss = cssBlockAfter(debotCss, 'aside[data-xxdb-sb] [data-xxdb-sb-part="tabs-row"] {');
  assert.ok(dTabsRowCss && /display\s*:\s*flex/i.test(dTabsRowCss) && /flex-wrap\s*:\s*nowrap/i.test(dTabsRowCss));
  const dTrbarCss = cssBlockAfter(debotCss, 'aside[data-xxdb-sb] [data-xxdb-sb-part="trbar"] {');
  assert.ok(dTrbarCss && /position\s*:\s*absolute/i.test(dTrbarCss));

  const attachDocEvents = (env) => {
    const docListeners = {};
    env.doc.addEventListener = (ev, fn) => { (docListeners[ev] ||= []).push(fn); };
    env.doc.removeEventListener = (ev, fn) => {
      if (docListeners[ev]) docListeners[ev] = docListeners[ev].filter(f => f !== fn);
    };
    env.doc.dispatchEvent = (ev) => {
      const eObj = typeof ev === 'string' ? { type: ev } : ev;
      for (const fn of [...(docListeners[eObj.type] || [])]) fn(eObj);
    };
  };

  // GMGN Track Filter Drawer check
  {
    const env = createTestDomEnv({ pathname: '/sol/token/So111' });
    attachDocEvents(env);
    const { ctx, doc, bodyEl, makeEl } = env;
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.sessionStorage.setItem('xxsb_cache_v7', JSON.stringify({
      'sol:track': [
        { kind: 'track', time: '12:00:01', maker: 'W1', dir: 'buy', amount: '5 SOL', symbol: 'AAA', href: '/sol/token/1' },
        { kind: 'track', time: '12:00:02', maker: 'W2', dir: 'sell', amount: '2 SOL', symbol: 'BBB', href: '/sol/token/2' }
      ],
      'sol:fav': []
    }));
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    bodyEl.append(makeEl('main', { clientWidth: 1440 }));

    await ctx.xxPrefs.setCols([
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'track', collapsed: false, width: 260, xSub: 'all', cfg: false },
      { id: 'c2', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'fav', collapsed: false, width: 260, xSub: 'all', cfg: false }
    ]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));

    const asides = doc.querySelectorAll('aside[data-xxsb]');
    const trackAside = asides[0];
    const favAside = asides[1];
    const tabsRow = trackAside.querySelector('[data-xxsb-part="tabs-row"]');
    const trToggle = tabsRow.querySelector('[data-xxsb-part="tr-toggle"]');
    const trbar = trackAside.querySelector('[data-xxsb-part="trbar"]');
    assert.ok(tabsRow && trToggle && trbar);
    assert.equal(tabsRow.firstElementChild.dataset.xxsbPart, 'tabs');
    assert.equal(tabsRow.children.length, 2, 'GMGN tabs-row holds tabs grid and tr-toggle on 1 row');
    assert.equal(trToggle.hidden, false, 'tr-toggle visible on 追踪');
    assert.equal(favAside.querySelector('[data-xxsb-part="tr-toggle"]').hidden, true, 'tr-toggle hidden on non-track tab');
    assert.equal(trbar.hidden, true, 'GMGN trbar drawer collapsed by default');
    assert.equal(trToggle.getAttribute('aria-expanded'), 'false');
    assert.equal(trToggle.dataset.filtered, 'false');

    // Open drawer, toggle sell off + minAmt >= 3, close drawer -> filter persists & badge highlighted
    trToggle.click();
    assert.equal(trbar.hidden, false);
    assert.equal(trToggle.getAttribute('aria-expanded'), 'true');
    trbar.querySelector('[data-xxsb-tr-side="sell"]').click();
    const minIn = trbar.querySelector('[data-xxsb-tr-min]');
    minIn.value = '3';
    minIn.dispatchEvent('input');
    assert.equal(trToggle.dataset.filtered, 'true');
    assert.equal(trackAside.querySelectorAll('[data-xxsb-kind="track"]').length, 1);

    trToggle.click();
    assert.equal(trbar.hidden, true);
    assert.equal(trToggle.getAttribute('aria-expanded'), 'false');
    assert.equal(trToggle.dataset.filtered, 'true', 'Active filter dot/state persists after closing drawer');
    assert.equal(trackAside.querySelectorAll('[data-xxsb-kind="track"]').length, 1);

    // Outside click & Escape close open drawer
    trToggle.click();
    assert.equal(trbar.hidden, false);
    doc.dispatchEvent({ type: 'click', target: favAside });
    assert.equal(trbar.hidden, true, 'Outside document click closes open GMGN trbar drawer');

    trToggle.click();
    assert.equal(trbar.hidden, false);
    doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
    assert.equal(trbar.hidden, true, 'Escape closes open GMGN trbar drawer');

    // Switching away to fav hides tr-toggle & drawer, switching back keeps trbar closed & filter active
    trackAside.querySelector('[data-xxsb-part="tabs"] button[data-xxsb-key="fav"]').click();
    assert.equal(trToggle.hidden, true);
    assert.equal(trbar.hidden, true);
    trackAside.querySelector('[data-xxsb-part="tabs"] button[data-xxsb-key="track"]').click();
    assert.equal(trToggle.hidden, false);
    assert.equal(trbar.hidden, true);
    assert.equal(trToggle.dataset.filtered, 'true');
    assert.equal(trackAside.querySelectorAll('[data-xxsb-kind="track"]').length, 1);
  }

  // DeBot Track Filter Drawer check
  {
    const env = createTestDomEnv({ pathname: '/token/solana/So111', origin: 'https://debot.ai', hostname: 'debot.ai' });
    attachDocEvents(env);
    const { ctx, bodyEl, makeEl } = env;
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({
      'solana:track': [
        { kind: 'track', time: '12:00:01', maker: 'W1', dir: 'buy', amount: '4 SOL', symbol: 'DB1', href: '/token/solana/1' },
        { kind: 'track', time: '12:00:02', maker: 'W2', dir: 'sell', amount: '1 SOL', symbol: 'DB2', href: '/token/solana/2' }
      ],
      'solana:trending': []
    }));
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;
    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));

    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'track', collapsed: false, width: 260, xSub: 'all', cfg: false },
      { id: 'c2', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'trending', collapsed: false, width: 260, xSub: 'all', cfg: false }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));

    const asides = rowHost.querySelectorAll('aside[data-xxdb-sb]');
    const trackAside = asides[0];
    const trendAside = asides[1];
    const tabsRow = trackAside.querySelector('[data-xxdb-sb-part="tabs-row"]');
    const trToggle = tabsRow.querySelector('[data-xxdb-sb-part="tr-toggle"]');
    const trbar = trackAside.querySelector('[data-xxdb-sb-part="trbar"]');
    assert.ok(tabsRow && trToggle && trbar);
    assert.equal(tabsRow.firstElementChild.dataset.xxdbSbPart, 'tabs');
    assert.equal(tabsRow.children.length, 2, 'DeBot tabs-row holds tabs grid and tr-toggle on 1 row');
    assert.equal(trToggle.hidden, false);
    assert.equal(trendAside.querySelector('[data-xxdb-sb-part="tr-toggle"]').hidden, true);
    assert.equal(trbar.hidden, true, 'DeBot trbar drawer collapsed by default');
    assert.equal(trToggle.dataset.filtered, 'false');

    // Open drawer, open chainMenu closes drawer; open drawer closes chainMenu
    trToggle.click();
    assert.equal(trbar.hidden, false);
    trackAside.querySelector('[data-xxdb-sb-part="chain-btn"]').click();
    assert.equal(trbar.hidden, true, 'Opening chain menu must close open DeBot trbar drawer');
    assert.equal(trackAside.querySelector('[data-xxdb-sb-part="chain-menu"]').hidden, false);
    trToggle.click();
    assert.equal(trbar.hidden, false);
    assert.equal(trackAside.querySelector('[data-xxdb-sb-part="chain-menu"]').hidden, true, 'Opening tr-toggle closes chain menu');

    // Mutate side filter & amount, check badge + inside-trbar click keeps drawer open, then outside click / Escape closes
    trbar.querySelector('.xxdb-sb-tr-side[data-side="sell"]').click();
    env.doc.dispatchEvent({ type: 'click', target: trbar });
    assert.equal(trbar.hidden, false, 'Clicking inside DeBot trbar must keep drawer open');
    assert.equal(trToggle.dataset.filtered, 'true');
    assert.equal(trackAside.querySelectorAll('[data-xxdb-sb-kind="track"]').length, 1);

    env.doc.dispatchEvent({ type: 'click', target: trendAside });
    assert.equal(trbar.hidden, true, 'Outside click closes DeBot trbar drawer');
    assert.equal(trToggle.dataset.filtered, 'true');

    trToggle.click();
    assert.equal(trbar.hidden, false);
    env.doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
    assert.equal(trbar.hidden, true, 'Escape closes DeBot trbar drawer');

    // Switching away to trending hides tr-toggle & drawer, switching back keeps persisted filter
    trackAside.querySelector('[data-xxdb-sb-part="tabs"] button[data-xxdb-sb-key="trending"]').click();
    assert.equal(trToggle.hidden, true);
    assert.equal(trbar.hidden, true);
    trackAside.querySelector('[data-xxdb-sb-part="tabs"] button[data-xxdb-sb-key="track"]').click();
    assert.equal(trToggle.hidden, false);
    assert.equal(trbar.hidden, true);
    assert.equal(trToggle.dataset.filtered, 'true');
    assert.equal(trackAside.querySelectorAll('[data-xxdb-sb-kind="track"]').length, 1);
  }
});

// 45. Option A SVG Sidebar Header, Gemstone RGBA PNG Icons & GMGN 10-Col Holders Dynamic Grid + Insider Filter Bar Fix
await checkAsync('Option A header (no dup label + SVG ghost actions + concentric tabs), 6 RGBA gemstone icons & GMGN Holders 10-col fix', async () => {
  // (a) Check all 6 gemstone PNG icons in icons/ (IHDR width/height/RGBA)
  for (const s of [16, 24, 32, 48, 64, 128]) {
    const buf = fs.readFileSync(path.join(ROOT, 'icons', `icon-${s}.png`));
    assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `icon-${s}.png must have valid PNG signature`);
    assert.equal(buf.subarray(12, 16).toString('ascii'), 'IHDR');
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    const depth = buf[24];
    const colorType = buf[25];
    assert.equal(w, s, `icon-${s}.png width must be ${s}`);
    assert.equal(h, s, `icon-${s}.png height must be ${s}`);
    assert.equal(depth, 8, `icon-${s}.png bit depth must be 8`);
    assert.equal(colorType, 6, `icon-${s}.png color type must be 6 (RGBA transparent)`);
  }

  // (b) Check Option A CSS invariants (concentric 8px/2px/6px segmented tray, matte surfaces, zero bevel glow)
  const gmgnCss = fs.readFileSync(path.join(ROOT, 'sidebar.css'), 'utf8');
  const debotCss = fs.readFileSync(path.join(ROOT, 'debot-sidebar.css'), 'utf8');
  const gTabsRow = cssBlockAfter(gmgnCss, 'aside[data-xxsb] [data-xxsb-part="tabs-row"] {');
  assert.ok(gTabsRow && /border-radius\s*:\s*8px/i.test(gTabsRow) && /padding\s*:\s*2px/i.test(gTabsRow));
  const dTabsRow = cssBlockAfter(debotCss, 'aside[data-xxdb-sb] [data-xxdb-sb-part="tabs-row"] {');
  assert.ok(dTabsRow && /border-radius\s*:\s*8px/i.test(dTabsRow) && /padding\s*:\s*2px/i.test(dTabsRow));

  // (c) GMGN Option A runtime header checks (left chainBtn, hidden dup label on track, shown label on twitter, SVG ghost buttons)
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/bsc/token/0x123' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    bodyEl.append(makeEl('main', { clientWidth: 1440 }));
    await ctx.xxPrefs.setCols([
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false },
      { id: 'c2', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'twitter', collapsed: false, width: 288, xSub: 'all', cfg: false }
    ]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));

    const asides = doc.querySelectorAll('aside[data-xxsb]');
    const trHeadTop = asides[0].querySelector('.sb-head-top');
    const trChainBtn = asides[0].querySelector('[data-xxsb-part="chain-btn"]');
    const trColLabel = asides[0].querySelector('.sb-head-tag');
    const trActions = asides[0].querySelector('[data-xxsb-part="actions"]');
    assert.ok(trHeadTop.children.includes(trChainBtn), 'GMGN chain-btn must live on the left inside .sb-head-top');
    assert.equal(trChainBtn.hidden, false);
    assert.equal(trColLabel.hidden, true, 'GMGN must hide redundant 追踪 label when chain-btn is shown');
    assert.ok(trChainBtn.querySelector('svg'), 'GMGN chain-btn must render SVG chevron');
    for (const act of ['cfg', 'add', 'refresh', 'open', 'collapse', 'close']) {
      const btn = trActions.querySelector(`[data-xxsb-act="${act}"]`);
      assert.ok(btn?.querySelector('svg'), `GMGN action ${act} must render uniform SVG icon`);
    }
    assert.ok(asides[0].querySelector('[data-xxsb-part="tr-toggle"] svg'), 'GMGN tr-toggle must render SVG filter icon');
    assert.equal(asides[1].querySelector('[data-xxsb-part="chain-btn"]').hidden, true);
    assert.equal(asides[1].querySelector('.sb-head-tag').hidden, false, 'GMGN twitter header keeps colLabel when chain-btn is hidden');
  }

  // (d) DeBot Option A runtime header checks
  {
    const { ctx, bodyEl, makeEl } = createTestDomEnv({ pathname: '/token/solana/So111', origin: 'https://debot.ai', hostname: 'debot.ai' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({});
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;
    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));
    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false },
      { id: 'c2', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'twitter', collapsed: false, width: 288, xSub: 'all', cfg: false }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));

    const asides = rowHost.querySelectorAll('aside[data-xxdb-sb]');
    assert.equal(asides[0].querySelector('[data-xxdb-sb-part="chain-btn"]').hidden, false);
    assert.equal(asides[0].querySelector('.xxdb-sb-head-tag').hidden, true, 'DeBot must hide redundant 追踪 label when chain-btn is shown');
    assert.ok(asides[0].querySelector('[data-xxdb-sb-part="chain-btn"] svg'), 'DeBot chain-btn must render SVG chevron');
    for (const act of ['cfg', 'add', 'refresh', 'open', 'collapse', 'close']) {
      const btn = asides[0].querySelector(`[data-xxdb-sb-part="actions"] [data-xxdb-sb-act="${act}"]`);
      assert.ok(btn?.querySelector('svg'), `DeBot action ${act} must render uniform SVG icon`);
    }
    assert.ok(asides[0].querySelector('[data-xxdb-sb-part="tr-toggle"] svg'), 'DeBot tr-toggle must render SVG filter icon');
    assert.equal(asides[1].querySelector('[data-xxdb-sb-part="chain-btn"]').hidden, true);
    assert.equal(asides[1].querySelector('.xxdb-sb-head-tag').hidden, false);
  }

  // (e) GMGN 10-column Holders dynamic grid + insider filter bar CSS fix
  {
    const env = createTestDomEnv({ pathname: '/bsc/token/0x147777' });
    const { ctx, doc, bodyEl } = env;
    const makeDashEl = (tag, opts = {}, ...kids) => {
      const el = env.makeEl(tag, opts, ...kids);
      el.before = (...nodes) => {
        if (!el.parentElement) return;
        for (const n of nodes) el.parentElement.insertBefore(n, el);
      };
      el.after = (...nodes) => {
        if (!el.parentElement) return;
        const ref = el.nextSibling;
        for (const n of nodes) el.parentElement.insertBefore(n, ref);
      };
      el.toggleAttribute = (k, force) => {
        const has = el.hasAttribute(k);
        const on = force === undefined ? !has : Boolean(force);
        if (on) el.setAttribute(k, ''); else el.removeAttribute(k);
        return on;
      };
      return el;
    };
    const rawCreateEl = doc.createElement;
    doc.createElement = tag => {
      const el = rawCreateEl(tag);
      el.before = (...nodes) => { if (el.parentElement) for (const n of nodes) el.parentElement.insertBefore(n, el); };
      el.after = (...nodes) => { if (el.parentElement) { const ref = el.nextSibling; for (const n of nodes) el.parentElement.insertBefore(n, ref); } };
      el.toggleAttribute = (k, f) => { const on = f === undefined ? !el.hasAttribute(k) : Boolean(f); if (on) el.setAttribute(k, ''); else el.removeAttribute(k); return on; };
      return el;
    };
    const origQsa = doc.querySelectorAll;
    doc.querySelectorAll = sel => {
      if (sel === '.pi-tabs:has(> .pi-tabs-nav [role="tab"])') {
        return origQsa('.pi-tabs').filter(tabs => tabs.children.some(ch => ch.classList.contains('pi-tabs-nav') && ch.querySelector('[role="tab"]')));
      }
      return origQsa(sel);
    };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'contract.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'subview-contract.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'subviews.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'dashboard.js'), 'utf8'), ctx);

    const headers10 = [
      '钱包 追踪 开发者',
      'BNB余额 / 最后活跃',
      '钱包创建时间',
      '总买入 / 平均市值',
      '总卖出 / 平均市值',
      '未实现利润',
      '总利润',
      '持仓占比 · USD',
      '资金来源 / 转入金额',
      '喊单'
    ];
    const dynGrid = ctx.xxResolveDynamicGrid('holders', headers10);
    const tracks = ctx.xxSplitTracks(dynGrid);
    assert.equal(tracks.length, 10, 'Dynamic Holders grid must match 10 live columns');
    assert.equal(/repeat\(10/i.test(dynGrid), false, 'Must NEVER fall back to equal-width repeat(10, ...)');
    assert.equal(tracks[0], 'minmax(240px, 2.15fr)');
    assert.equal(tracks[1], 'minmax(174px, 1.5fr)');
    assert.equal(tracks[3], 'minmax(166px, 1.45fr)');

    const tabTrades = makeDashEl('button', { id: 'rc-tabs-0-tab-activity', attrs: { role: 'tab', 'aria-selected': 'false' } }, makeDashEl('span', { text: '最新成交' }));
    const tabHolders = makeDashEl('button', { id: 'rc-tabs-0-tab-holders', attrs: { role: 'tab', 'aria-selected': 'true', 'aria-controls': 'rc-tabs-0-panel-holders' } }, makeDashEl('span', { text: 'Holders(171)' }));
    const nav = makeDashEl('div', { classes: ['pi-tabs-nav'] }, makeDashEl('div', { classes: ['pi-tabs-nav-list'] }, tabTrades, tabHolders));
    const headCells = headers10.map(h => makeDashEl('div', {}, makeDashEl('span', { text: h })));
    const bodyCells = headers10.map((_, idx) => makeDashEl('div', {}, makeDashEl('span', { text: 'val' + idx })));
    const tableNew = makeDashEl('div', { attrs: { 'data-sentry-component': 'TableNew' } },
      makeDashEl('div', { attrs: { 'data-sentry-component': 'TableHeader' } }, makeDashEl('div', { classes: ['flex-row'] }, ...headCells)),
      makeDashEl('div', { classes: ['g-table-recycler-scroll'] }, makeDashEl('div', { attrs: { 'data-recycler-key': '0' } }, makeDashEl('div', { classes: ['flex-row'] }, ...bodyCells)))
    );
    const pane = makeDashEl('div', { id: 'rc-tabs-0-panel-holders', attrs: { role: 'tabpanel' }, classes: ['pi-tabs-tabpane-active'] }, tableNew);
    const root = makeDashEl('div', { classes: ['pi-tabs'] }, nav, makeDashEl('div', { classes: ['pi-tabs-content-holder'] }, pane));
    bodyEl.append(root);

    ctx.xxDashboardSync(true);
    const colsCss = tableNew.style.getPropertyValue('--xx-cols');
    const minCss = parseInt(tableNew.style.getPropertyValue('--xx-min') || '0', 10);
    assert.equal(ctx.xxSplitTracks(colsCss).length, 10);
    assert.equal(/repeat\(10/i.test(colsCss), false);
    assert.ok(minCss >= 1490, `10-col Holders --xx-min must preserve full column sum (>=1490px), got ${minCss}`);

    const subviewEl = root.querySelector('[data-xx-part="subview"]');
    assert.equal(subviewEl.style.getPropertyValue('--xx-sub-h'), '38px');
    const dashCss = fs.readFileSync(path.join(ROOT, 'dashboard.css'), 'utf8');
    const subCss = fs.readFileSync(path.join(ROOT, 'subviews.css'), 'utf8');
    assert.ok(/\[data-sentry-component=TableNew\]\[data-xx-grid\][\s\S]*overflow-x\s*:\s*auto\s*!important/i.test(dashCss));
    assert.ok(/min-width\s*:\s*var\(--xx-min,\s*0px\)\s*!important/i.test(dashCss));
    assert.ok(/overflow-x\s*:\s*hidden\s*!important;\s*overflow-y\s*:\s*visible\s*!important/i.test(dashCss));
    assert.ok(/\[data-xx-subpage=holders\]\s+\[data-xx-role=item\][\s\S]*height\s*:\s*24px\s*!important/i.test(subCss));
  }
});

// 46. v1.3.2 Instant sidebar load: 0ms localStorage prefs hydration, DeBot Twitter/Fav 1-RTT API + prewarm, unthrottled feeder frames + MutationObserver push
await checkAsync('v1.3.2 Instant sidebar load: 0ms prefs hydration, DeBot Twitter/Fav 1-RTT API + prewarm, unthrottled feeder + MutationObserver', async () => {
  // (a) prefs.js & debot-prefs.js emit synchronously (0ms) from localStorage while chrome.storage.local.get is delayed, and deduplicate identical state
  const makeDelayedStorageCtx = (file, lsSeed, chromeSeed) => {
    const lsMap = new Map(Object.entries(lsSeed || {}));
    const lsMock = {
      getItem: k => (lsMap.has(k) ? lsMap.get(k) : null),
      setItem: (k, v) => lsMap.set(k, String(v)),
      removeItem: k => lsMap.delete(k)
    };
    const ctx = {
      localStorage: lsMock,
      chrome: {
        storage: {
          local: {
            get: (_keys, cb) => {
              const res = { ...(chromeSeed || {}) };
              if (typeof cb === 'function') {
                setTimeout(() => cb(res), 35);
                return;
              }
              return new Promise(resolve => {
                setTimeout(() => resolve(res), 35);
              });
            },
            set: () => {}
          },
          onChanged: { addListener: () => {} }
        }
      },
      navigator: { language: 'zh-CN' },
      globalThis: null
    };
    ctx.globalThis = ctx;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), ctx);
    return ctx;
  };

  const gmgnSameSeed = {
    xxyy_gmgn_prefs_v1: JSON.stringify({
      mode: 'xxyy',
      lang: 'zh',
      sidebar: true,
      sidebarCols: [{ id: 'c1', tabs: ['fav', 'track'], active: 'fav', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto' }]
    })
  };
  const ctxSameG = makeDelayedStorageCtx('prefs.js', gmgnSameSeed, {
    mode: 'xxyy',
    lang: 'zh',
    sidebar: true,
    sidebarCols: [{ id: 'c1', tabs: ['fav', 'track'], active: 'fav', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto' }]
  });
  const gmgnCallsSame = [];
  const pSameG = ctxSameG.xxPrefs.watch((m, l, p, o) => gmgnCallsSame.push({ m, l, active: o.sidebarCols?.[0]?.active }));
  assert.equal(gmgnCallsSame.length, 1, 'prefs.js watch() must emit synchronously at 0ms from localStorage before async chrome.storage.local.get');
  assert.equal(gmgnCallsSame[0].active, 'fav');
  await pSameG;
  await new Promise(r => setTimeout(r, 45));
  assert.equal(gmgnCallsSame.length, 1, 'prefs.js watch() must deduplicate identical chrome.storage.local snapshot');

  const ctxDiffG = makeDelayedStorageCtx('prefs.js', gmgnSameSeed, {
    mode: 'xxyy',
    lang: 'zh',
    sidebar: true,
    sidebarCols: [{ id: 'c1', tabs: ['fav', 'track'], active: 'track', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto' }]
  });
  const gmgnCallsDiff = [];
  const pDiffG = ctxDiffG.xxPrefs.watch((m, l, p, o) => gmgnCallsDiff.push(o.sidebarCols?.[0]?.active));
  assert.deepEqual(plain(gmgnCallsDiff), ['fav'], 'Initial 0ms emission uses cached fav before delayed chrome storage arrives');
  await pDiffG;
  assert.deepEqual(plain(gmgnCallsDiff), ['fav', 'track'], 'Updated chrome storage emits second update cleanly');

  const debotCols = [{ id: 'c1', tabs: ['track', 'fav', 'twitter'], active: 'track', collapsed: false, width: 300, xSub: 'all', cfg: false, chainFilter: 'auto' }];
  const ctxSameD = makeDelayedStorageCtx('debot-prefs.js', {
    xxyy_debot_prefs_v1: JSON.stringify({ mode: 'xxyy', lang: 'zh', sidebar: true }),
    xxyy_debot_sidebar_cols_v1: JSON.stringify(debotCols)
  }, {
    debot_mode: 'xxyy',
    debot_lang: 'zh',
    debot_sidebar: true,
    debot_sidebarCols: debotCols
  });
  const debotCallsSame = [];
  const pSameD = ctxSameD.xxDebotPrefs.watch((m, l, p, o) => debotCallsSame.push({ m, l, active: o.sidebarCols?.[0]?.active }));
  assert.equal(debotCallsSame.length, 1, 'debot-prefs.js watch() must emit synchronously at 0ms from localStorage');
  assert.equal(debotCallsSame[0].active, 'track');
  await pSameD;
  await new Promise(r => setTimeout(r, 45));
  assert.equal(debotCallsSame.length, 1, 'debot-prefs.js watch() must deduplicate identical chrome.storage.local snapshot');

  // (b) DeBot Twitter direct API (twitter_rec, twitter_all, twitter_mine, noSubs, translation, follow card, CA extraction, cursor loadMore, 0 iframes)
  //     + parallel /api/self-select/token/group/list + /api/token/group/list fav API + sibling prewarm
  {
    const { ctx, doc, bodyEl, htmlEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/100001_So11111111111111111111111111111111111111112',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    htmlEl.dataset.xxyyDebotSidebar = 'xxyy';
    ctx.navigator = { language: 'zh-CN' };
    ctx.MutationObserver = class { observe() {} disconnect() {} };
    const apiUrls = [];
    let noSubsMode = false;
    const caSol = '7xKmPumpDemo11111111111111111111111111111111';
    const nowSec = Math.floor(Date.now() / 1000) - 20;

    ctx.fetch = async (url, init = {}) => {
      const u = String(url);
      apiUrls.push(u);
      if (u.includes('/api/social/subscribe/list')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            code: 0,
            data: { list: noSubsMode ? [] : [{ config_id: 290047, status: 'online' }] }
          })
        };
      }
      if (u.includes('/api/social/twitter/hot/timeline')) {
        assert.ok(u.includes('cursor='), `DeBot hot timeline API must always pass cursor= parameter: ${u}`);
        const isPage2 = u.includes('cursor=tw_cursor_2');
        return {
          ok: true, status: 200,
          json: async () => ({
            code: 0,
            data: isPage2 ? {
              feeds: [{
                event_type: 'tweet',
                publish_timestamp: nowSec - 180,
                tweet: {
                  tweet_id: '200002',
                  text: 'Older alpha call',
                  link: 'https://x.com/alpha_older/status/200002',
                  user: { username: 'alpha_older', name: 'AlphaOlder' }
                }
              }],
              has_more: false,
              next_cursor: ''
            } : {
              feeds: [{
                event_type: 'tweet',
                publish_timestamp: nowSec,
                tweet: {
                  tweet_id: '200001',
                  text: `Launching $FASTCA CA ${caSol} right now`,
                  text_translate: { zh: `中文翻译示例 $FASTCA ${caSol}` },
                  link: 'https://x.com/rec_caller/status/200001',
                  user: { username: 'rec_caller', name: 'RecCaller' }
                }
              }],
              has_more: true,
              next_cursor: 'tw_cursor_2'
            }
          })
        };
      }
      if (u.includes('/api/social/twitter/all/timeline')) {
        assert.ok(u.includes('cursor='), `DeBot all timeline API must pass cursor=: ${u}`);
        return {
          ok: true, status: 200,
          json: async () => ({
            code: 0,
            data: {
              feeds: [{
                event_type: 'tweet_user_follow',
                publish_timestamp: nowSec - 5,
                user: { username: 'whale_x', name: 'WhaleX' },
                follow: {
                  username: 'target_dev',
                  name: 'TargetDev',
                  profile_info: { Name: 'TargetDev', Bio: 'Solana builder', Stats: { Followers: 4200 } }
                }
              }],
              has_more: false,
              next_cursor: ''
            }
          })
        };
      }
      if (u.includes('/api/social/twitter/timeline')) {
        assert.ok(u.includes('cursor=') && u.includes('config_ids=290047'), `DeBot subscribed timeline must include config_ids & cursor: ${u}`);
        return {
          ok: true, status: 200,
          json: async () => ({
            code: 0,
            data: {
              feeds: [{
                event_type: 'tweet',
                publish_timestamp: nowSec - 10,
                tweet: {
                  tweet_id: '200003',
                  text: 'Subscribed feed ping',
                  link: 'https://x.com/sub_acc/status/200003',
                  user: { username: 'sub_acc', name: 'SubAcc' }
                }
              }],
              has_more: false,
              next_cursor: ''
            }
          })
        };
      }
      if (u.includes('/api/self-select/token/group/list')) {
        return { ok: true, status: 200, json: async () => ({ code: 0, data: [{ group_id: 41460, group_name: '默认分组' }] }) };
      }
      if (u.includes('/api/token/group/list')) {
        return { ok: true, status: 200, json: async () => ({ code: 0, data: [{ group_id: 50130, group_name: '监控分组' }] }) };
      }
      if (u.includes('/api/self-select/token/group/rank')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            code: 0,
            data: u.includes('group_id=41460')
              ? { tokens: [{ chain: 'solana', address: 'SelfFav111111111111111111111111111111111111', symbol: 'SELFAV', price_change_percent24h: 0.25, market_cap: 520000 }] }
              : { tokens: [] }
          })
        };
      }
      if (u.includes('/api/dashboard/chain/recommend/hot_token')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            code: 0,
            data: { tokens: [{ chain: 'solana', address: 'HotPre1111111111111111111111111111111111111', symbol: 'HOTPRE', market_cap: 990000, price_change_percent24h: 0.18 }] }
          })
        };
      }
      if (u.includes('/api/wallet/group/list')) return { ok: true, status: 200, json: async () => ({ code: 0, data: [] }) };
      if (u.includes('/api/wallet/remark/list')) return { ok: true, status: 200, json: async () => ({ code: 0, data: [] }) };
      if (u.includes('/api/wallet/track/transactions')) return { ok: true, status: 200, json: async () => ({ code: 0, data: { meta: { token: {}, wallet: {} }, transactions: [], next: '' } }) };
      if (u.includes('/api/official/signal/channel/list')) return { ok: true, status: 200, json: async () => ({ code: 0, data: { list: [] } }) };
      return { ok: false, status: 404, json: async () => ({}) };
    };

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));

    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 320, xSub: 'rec', cfg: false, chainFilter: 'auto' },
      { id: 'c2', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'auto' },
      { id: 'c3', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 320, xSub: 'mine', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => dh.renderDeBotSidebar(true, l, o));
    await new Promise(r => setTimeout(r, 45));

    assert.equal(doc.querySelectorAll('iframe[data-xxdb-sb-frame]').length, 0, 'DeBot direct Twitter API must mount ZERO feeder iframes');
    const asides = rowHost.querySelectorAll('aside[data-xxdb-sb]');
    const recCard = asides[0].querySelector('[data-xxdb-sb-kind="twitter"]');
    assert.ok(recCard, 'twitter_rec card rendered via direct API');
    assert.ok(recCard.textContent.includes('中文翻译示例'), 'twitter_rec renders text_translate.zh translation');
    const caBtn = recCard.querySelector('.xxdb-sb-tw-ca');
    assert.ok(caBtn && String(caBtn.href || '').includes(caSol), 'twitter_rec extracts Solana CA pill');

    const lmTw = await dh.loadMoreForScope('twitter_rec', 'all');
    assert.equal(lmTw.ok, true);
    assert.equal(lmTw.appended, 1);
    assert.equal(lmTw.ended, true);
    assert.equal(asides[0].querySelectorAll('[data-xxdb-sb-kind="twitter"]').length, 2, 'Cursor loadMore on twitter_rec appends older tweet');

    const allCard = asides[1].querySelector('[data-xxdb-sb-kind="twitter"]');
    assert.ok(allCard && allCard.textContent.includes('关注') && allCard.textContent.includes('TargetDev'), 'twitter_all renders follow action card');

    const mineCard = asides[2].querySelector('[data-xxdb-sb-kind="twitter"]');
    assert.ok(mineCard && mineCard.textContent.includes('Subscribed feed ping'), 'twitter_mine renders subscribed timeline card');

    // Empty config_ids in twitter_mine should return noSubs empty diagnostic cleanly without calling /api/social/twitter/timeline again
    noSubsMode = true;
    const beforeCalls = apiUrls.filter(u => u.includes('/api/social/twitter/timeline')).length;
    await dh.fetchDeBotFeedViaApi('twitter_mine', 'all', { force: true }).then(res => {
      assert.equal(res.ok, true);
      assert.equal(res.noSubs, true);
      assert.equal(res.items.length, 0);
    });
    const afterCalls = apiUrls.filter(u => u.includes('/api/social/twitter/timeline')).length;
    assert.equal(afterCalls, beforeCalls, 'Empty subscribe/list avoids redundant /api/social/twitter/timeline request');

    // Also wait past 350ms scheduleDeBotTabPrewarm timer to confirm parallel fav + sibling trending caches warm in background
    await new Promise(r => setTimeout(r, 410));
    assert.ok(apiUrls.some(u => u.includes('/api/self-select/token/group/list')), 'Prewarm/fav calls /api/self-select/token/group/list');
    assert.ok(apiUrls.some(u => u.includes('/api/token/group/list')), 'Prewarm/fav calls /api/token/group/list in parallel');
    const warmedFav = dh.getCache('solana', 'fav');
    assert.ok(warmedFav && warmedFav.some(it => it.title === 'SELFAV'), 'Prewarm populates solana:fav from group 41460 in background');
    const warmedHot = dh.getCache('solana', 'trending');
    assert.ok(warmedHot && warmedHot.some(it => it.title === 'HOTPRE'), 'Prewarm populates solana:trending in background');
    dh.renderDeBotSidebar(false);
  }

  // (c) GMGN & DeBot unthrottled feeder iframe CSS (left:0;top:0;opacity:0;z-index:-2147483647, loading=eager),
  //     WARM_FRAME_MAX === 6, and GMGN MutationObserver pushing new iframe row within <80ms without interval polling
  {
    const { ctx, doc, bodyEl, htmlEl, makeEl } = createTestDomEnv({
      pathname: '/sol/token/So11111111111111111111111111111111111111112'
    });
    htmlEl.dataset.xxyySidebar = 'xxyy';
    ctx.navigator = { language: 'zh-CN' };

    const frameDocBody = makeEl('div', {});
    const frameDocObj = {
      body: frameDocBody,
      documentElement: frameDocBody,
      location: { pathname: '/watchlists', search: '?chain=sol', href: 'https://gmgn.ai/watchlists?chain=sol' },
      readyState: 'complete',
      defaultView: { localStorage: ctx.localStorage },
      querySelector: sel => frameDocBody.querySelector(sel),
      querySelectorAll: sel => frameDocBody.querySelectorAll(sel)
    };

    const moObservers = [];
    ctx.MutationObserver = class {
      constructor(cb) { this.cb = cb; this.target = null; }
      observe(target) { this.target = target; moObservers.push(this); }
      disconnect() { moObservers.splice(moObservers.indexOf(this), 1); }
    };

    const noopIntervals = [];
    ctx.setInterval = (fn, ms) => { noopIntervals.push(ms); return noopIntervals.length; };
    ctx.clearInterval = () => {};
    // Attach frame contentDocument immediately upon document.body.append(iframe)
    const origBodyAppend = bodyEl.append.bind(bodyEl);
    bodyEl.append = (...nodes) => {
      origBodyAppend(...nodes);
      for (const n of nodes) {
        if (n?.tagName === 'IFRAME' && String(n.dataset?.xxsbFrame || '') === 'fav') {
          n.contentDocument = frameDocObj;
        }
      }
    };

    const memStoreG = {};
    const listenersG = [];
    ctx.chrome = {
      storage: {
        local: {
          async get(keys) { const out = {}; for (const k of keys) if (k in memStoreG) out[k] = structuredClone(memStoreG[k]); return out; },
          async set(obj) {
            const ch = {};
            for (const [k, v] of Object.entries(obj)) { ch[k] = { oldValue: memStoreG[k], newValue: structuredClone(v) }; memStoreG[k] = structuredClone(v); }
            for (const l of listenersG) l(ch, 'local');
          }
        },
        onChanged: { addListener: fn => listenersG.push(fn) }
      }
    };
    const mainEl = makeEl('main', { clientWidth: 1400 }, makeEl('div', {}));
    bodyEl.append(mainEl);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);

    assert.equal(ctx.xxSidebarHelpers.WARM_FRAME_MAX, 6, 'GMGN WARM_FRAME_MAX increased to 6');
    assert.equal(ctx.xxSidebarHelpers.WARM_FRAME_TTL_MS, 600000, 'GMGN WARM_FRAME_TTL_MS increased to 10m');

    await ctx.xxPrefs.setCols([
      { id: 'c1', tabs: ['fav'], active: 'fav', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));

    const favFrame = doc.querySelector('iframe[data-xxsb-frame="fav"]');
    assert.ok(favFrame, 'GMGN fav feeder iframe mounted');
    assert.equal(favFrame.loading, 'eager', 'GMGN feeder iframe uses loading="eager"');
    assert.match(favFrame.style.cssText, /left:0;top:0/, 'GMGN feeder iframe avoids left:-4000px Blink throttle');
    assert.match(favFrame.style.cssText, /opacity:0/, 'GMGN feeder iframe hides via opacity:0');
    assert.match(favFrame.style.cssText, /z-index:-2147483647/, 'GMGN feeder iframe pushes z-index behind page');
    assert.equal(/left:-4000px/i.test(favFrame.style.cssText), false);

    // Initially empty frameDocBody -> sidebar shows zero tokens, and MutationObserver must already be attached
    const obsForFrame = moObservers.find(o => o.target === frameDocBody);
    assert.ok(obsForFrame, 'GMGN MutationObserver must attach to feeder iframe body once readyLoc matches');
    assert.equal(mainEl.querySelectorAll('a[data-xxsb-kind="token"]').length, 0);

    // Push row into feeder iframe & notify observer; setInterval is a no-op so ONLY MutationObserver push can render within 70ms!
    const pushLink = makeEl('a', { attrs: { href: '/sol/token/PushTok1111111111111111111111111111111' } }, 'PUSHED');
    frameDocBody.append(makeEl('div', { attrs: { 'data-recycler-key': 'w1' } }, pushLink, makeEl('span', { text: '$450K' }), makeEl('span', { text: '+18%' })));
    obsForFrame.cb([{ type: 'childList', target: frameDocBody }]);
    await new Promise(r => setTimeout(r, 70));
    const renderedAfterPush = mainEl.querySelectorAll('a[data-xxsb-kind="token"]');
    assert.equal(renderedAfterPush.length, 1, 'GMGN MutationObserver pushes inserted feeder row within <70ms without polling');
    assert.ok(renderedAfterPush[0].textContent.includes('PUSHED'));
    ctx.xxSidebarSync(false);
  }

  // DeBot fallback feeder iframe CSS check (when fetch is unavailable)
  {
    const { ctx, doc, bodyEl, htmlEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/100001_So11111111111111111111111111111111111111112',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    htmlEl.dataset.xxyyDebotSidebar = 'xxyy';
    ctx.navigator = { language: 'zh-CN' };
    ctx.MutationObserver = class { observe() {} disconnect() {} };
    const memStoreD = {};
    ctx.chrome = {
      storage: {
        local: {
          async get(keys) { const out = {}; for (const k of keys) if (k in memStoreD) out[k] = structuredClone(memStoreD[k]); return out; },
          async set(obj) { for (const [k, v] of Object.entries(obj)) memStoreD[k] = structuredClone(v); }
        },
        onChanged: { addListener: () => {} }
      }
    };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1440 }, makeEl('div'));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header'), makeEl('div', {}, rowHost)));
    await ctx.xxDebotPrefs.setCols([
      { id: 'c1', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxDebotPrefs.watch((m, l, p, o) => ctx.xxDebotSidebarSync(true, l, o));
    const dbFrame = doc.querySelector('iframe[data-xxdb-sb-frame="twitter"]');
    assert.ok(dbFrame, 'DeBot fallback twitter feeder iframe mounted without fetch');
    assert.equal(dbFrame.loading, 'eager', 'DeBot fallback iframe uses loading="eager"');
    assert.match(dbFrame.style.cssText, /left:0;top:0/, 'DeBot fallback iframe avoids left:-4000px Blink throttle');
    assert.match(dbFrame.style.cssText, /opacity:0/, 'DeBot fallback iframe uses opacity:0');
    assert.match(dbFrame.style.cssText, /z-index:-2147483647/, 'DeBot fallback iframe pushes z-index behind page');
    ctx.xxDebotSidebarSync(false);
  }
});

// 47. v1.3.3 Real-Chrome NodeList safety, GMGN trending/twitter_all direct API + DOM fallbacks, NewWatchlist fast empty + prewarm guard, DeBot 429 cooldown + binance_square
await checkAsync('v1.3.3 GMGN NodeList safety, direct trending/twitter_all API & DOM fallbacks, NewWatchlist empty/prewarm guard, and DeBot 429 backoff + binance_square', async () => {
  const toStrictNodeList = list => {
    const arr = Array.from(list || []);
    const nl = {
      length: arr.length,
      item: i => (i >= 0 && i < arr.length ? arr[i] : null),
      forEach: (cb, thisArg) => { for (let i = 0; i < arr.length; i++) cb.call(thisArg, arr[i], i, nl); },
      [Symbol.iterator]: function* () { for (let i = 0; i < arr.length; i++) yield arr[i]; }
    };
    for (let i = 0; i < arr.length; i++) nl[i] = arr[i];
    return nl;
  };
  const enforceStrictNodeLists = root => {
    if (!root || typeof root !== 'object') return root;
    const seen = new Set();
    const walk = node => {
      if (!node || typeof node !== 'object' || seen.has(node)) return;
      seen.add(node);
      if (typeof node.querySelectorAll === 'function' && !node.__strictQsaWrapped) {
        const orig = node.querySelectorAll.bind(node);
        node.querySelectorAll = sel => toStrictNodeList(orig(sel));
        node.__strictQsaWrapped = true;
      }
      for (const ch of node.children || []) walk(ch);
    };
    walk(root);
    return root;
  };
  const makeChromeMemStore = () => {
    const store = {};
    const listeners = [];
    return {
      storage: {
        local: {
          async get(keys) {
            const out = {};
            for (const k of keys) if (k in store) out[k] = structuredClone(store[k]);
            return out;
          },
          async set(obj) {
            const ch = {};
            for (const [k, v] of Object.entries(obj)) {
              ch[k] = { oldValue: store[k], newValue: structuredClone(v) };
              store[k] = structuredClone(v);
            }
            for (const l of listeners) l(ch, 'local');
          }
        },
        onChanged: { addListener: fn => listeners.push(fn) }
      }
    };
  };

  // (a) Real-NodeList safety: strict iterable without .filter/.map/.find into GMGN readWatch (fav) & readTrending (trending)
  {
    const { ctx, makeEl } = createTestDomEnv({
      pathname: '/bsc/token/0x1111111111111111111111111111111111111111'
    });
    ctx.navigator = { language: 'zh-CN' };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    const h = ctx.xxSidebarHelpers;

    const headerRow = makeEl('div', { attrs: { role: 'row' } },
      makeEl('div', { attrs: { role: 'columnheader' } }, 'Token'),
      makeEl('div', { attrs: { role: 'columnheader' } }, 'MC'),
      makeEl('div', { attrs: { role: 'columnheader' } }, '5m'),
      makeEl('div', { attrs: { role: 'columnheader' } }, '1h'),
      makeEl('div', { attrs: { role: 'columnheader' } }, '24h')
    );
    const watchRow = makeEl('div', { attrs: { role: 'row', 'data-recycler-key': 'w1' } },
      makeEl('div', { attrs: { role: 'gridcell' } }, makeEl('a', { attrs: { href: '/bsc/token/0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' } }, 'ALPHABSC')),
      makeEl('div', { attrs: { role: 'gridcell' } }, '$1.25M'),
      makeEl('div', { attrs: { role: 'gridcell' } }, '+5.2%'),
      makeEl('div', { attrs: { role: 'gridcell' } }, '-1.8%'),
      makeEl('div', { attrs: { role: 'gridcell' } }, '+24.5%')
    );
    const watchRoot = makeEl('div', {}, headerRow, watchRow);
    const watchDoc = {
      body: watchRoot,
      documentElement: watchRoot,
      readyState: 'complete',
      querySelector: sel => watchRoot.querySelector(sel),
      querySelectorAll: sel => toStrictNodeList(watchRoot.querySelectorAll(sel))
    };
    enforceStrictNodeLists(watchRoot);
    const rawNl = watchDoc.querySelectorAll('[role="row"]');
    assert.equal(typeof rawNl.filter, 'undefined', 'Strict NodeList must NOT have .filter');
    assert.equal(typeof rawNl.map, 'undefined', 'Strict NodeList must NOT have .map');
    assert.equal(typeof rawNl.find, 'undefined', 'Strict NodeList must NOT have .find');

    const watched = h.readWatch(watchDoc, 'bsc');
    assert.equal(watched.length, 1, 'readWatch parses row cleanly with strict NodeList');
    assert.equal(watched[0].title, 'ALPHABSC');
    assert.equal(watched[0].pcts?.['5m'], '+5.2%');
    assert.equal(watched[0].pcts?.['1h'], '-1.8%');
    assert.equal(watched[0].pcts?.['24h'], '+24.5%');

    const trendHeader = makeEl('div', { attrs: { role: 'row' } },
      makeEl('div', { attrs: { role: 'columnheader' } }, 'Token'),
      makeEl('div', { attrs: { role: 'columnheader' } }, 'MC'),
      makeEl('div', { attrs: { role: 'columnheader' } }, '5m'),
      makeEl('div', { attrs: { role: 'columnheader' } }, '1h'),
      makeEl('div', { attrs: { role: 'columnheader' } }, '24h')
    );
    const trendRow = makeEl('div', { attrs: { role: 'row', 'data-recycler-key': 't1' } },
      makeEl('div', { attrs: { role: 'gridcell' } }, makeEl('a', { attrs: { href: '/bsc/token/0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' } }, 'TRENDBSC')),
      makeEl('div', { attrs: { role: 'gridcell' } }, '$880K'),
      makeEl('div', { attrs: { role: 'gridcell' } }, '+2.1%'),
      makeEl('div', { attrs: { role: 'gridcell' } }, '+9.4%'),
      makeEl('div', { attrs: { role: 'gridcell' } }, '-3.6%')
    );
    const trendBox = makeEl('div', { attrs: { 'data-testid': 'trend-trending-container' } }, trendHeader, trendRow);
    const trendBody = makeEl('div', {}, trendBox);
    const trendDoc = {
      body: trendBody,
      documentElement: trendBody,
      readyState: 'complete',
      querySelector: sel => trendBody.querySelector(sel),
      querySelectorAll: sel => toStrictNodeList(trendBody.querySelectorAll(sel))
    };
    enforceStrictNodeLists(trendBody);
    const trended = h.readTrending(trendDoc, 'bsc');
    assert.equal(trended.length, 1, 'readTrending parses row cleanly with strict NodeList');
    assert.equal(trended[0].title, 'TRENDBSC');
    assert.equal(trended[0].pcts?.['5m'], '+2.1%');
    assert.equal(trended[0].pcts?.['1h'], '+9.4%');
    assert.equal(trended[0].pcts?.['24h'], '-3.6%');
  }

  // (b) GMGN trending direct API (/defi/quotation/v1/rank/{chain}/swaps/24h, 0 iframes) + picks-rank/TokenCellBase DOM fallback + API error fallback
  {
    const { ctx, doc, bodyEl, htmlEl, makeEl } = createTestDomEnv({
      pathname: '/bsc/token/0x1111111111111111111111111111111111111111'
    });
    htmlEl.dataset.xxyySidebar = 'xxyy';
    ctx.navigator = { language: 'zh-CN' };
    ctx.MutationObserver = class { observe() {} disconnect() {} };
    ctx.chrome = makeChromeMemStore();
    ctx.performance = {
      getEntriesByType: type => (type === 'resource' ? [{
        name: 'https://gmgn.ai/api/v1/token_stat/bsc/0x111?device_id=dev_abc&fp_did=fp_xyz&client_id=gmgn_web_v8&from_app=gmgn&app_ver=20260401&tz_name=Asia/Shanghai&tz_offset=28800&app_lang=zh-CN&os=web'
      }] : [])
    };

    const nowSec = Math.floor(Date.now() / 1000);
    const fetchCalls = [];
    let failTrendingApi = false;
    ctx.fetch = async (url, init = {}) => {
      const u = String(url);
      fetchCalls.push({ url: u, init });
      if (u.includes('/defi/quotation/v1/rank/')) {
        if (failTrendingApi) {
          return { ok: false, status: 500, json: async () => ({ code: -1 }) };
        }
        return {
          ok: true, status: 200,
          json: async () => ({
            code: 0,
            data: {
              rank: [
                {
                  chain: 'bsc',
                  address: '0x2222222222222222222222222222222222222222',
                  symbol: 'HOTBSC',
                  name: 'Hot BSC',
                  logo: 'https://gmgn.ai/external-res/hotbsc.png',
                  price: 0.012,
                  market_cap: 1850000,
                  volume: 420000,
                  liquidity: 95000,
                  creation_timestamp: nowSec - 3 * 3600,
                  price_change_percent5m: 4.56,
                  price_change_percent1h: -0.149554,
                  price_change_percent: 17.2681
                },
                {
                  chain: 'sol',
                  address: 'WrongChain111111111111111111111111111111111',
                  symbol: 'SOLSKIP',
                  market_cap: 500000,
                  price_change_percent: 12.5
                }
              ]
            }
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    const mainEl = makeEl('main', { clientWidth: 1400 }, makeEl('div', {}));
    bodyEl.append(mainEl);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    const h = ctx.xxSidebarHelpers;

    const qs = h.buildGmgnCommonQuery();
    assert.ok(qs.includes('device_id=dev_abc') && qs.includes('fp_did=fp_xyz'), `buildGmgnCommonQuery extracts resource query params: ${qs}`);

    await ctx.xxPrefs.setCols([
      { id: 'c1', tabs: ['trending'], active: 'trending', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));
    await new Promise(r => setTimeout(r, 45));

    const rankCall = fetchCalls.find(c => c.url.includes('/defi/quotation/v1/rank/bsc/swaps/24h'));
    assert.ok(rankCall, 'GMGN trending calls /defi/quotation/v1/rank/bsc/swaps/24h');
    assert.equal(rankCall.init?.credentials, 'include', 'GMGN trending API uses credentials: include');
    assert.equal(Boolean(rankCall.init?.headers?.Authorization || rankCall.init?.headers?.authorization), false, 'GMGN trending API must NOT send Bearer Authorization');
    assert.equal(doc.querySelectorAll('iframe[data-xxsb-frame]').length, 0, 'GMGN trending direct API mounts ZERO feeder iframes');

    const cachedTrend = h.getCache('bsc', 'trending');
    assert.equal(cachedTrend?.length, 1, 'Chain filter keeps only BSC trending item');
    assert.equal(cachedTrend[0].title, 'HOTBSC');
    assert.equal(cachedTrend[0].pct5m, '+4.56%');
    assert.equal(cachedTrend[0].pct1h, '-0.15%');
    assert.equal(cachedTrend[0].pct24h, '+17.27%');
    assert.equal(cachedTrend[0].mc, '$1.85M');
    assert.equal(cachedTrend[0].age, '3h');
    assert.ok(cachedTrend[0].avatar.includes('hotbsc.png'), 'Trending item unwraps logo into avatar');
    const renderedTok = mainEl.querySelector('a[data-xxsb-kind="token"]');
    assert.ok(renderedTok && renderedTok.textContent.includes('HOTBSC') && renderedTok.textContent.includes('+17.27%'), 'Trending direct API item rendered in sidebar');

    // DOM fallback readTrending parses GMGN new [data-testid="picks-rank"] + [data-sentry-component="TokenCellBase"]
    const pickRow1 = makeEl('div', { attrs: { 'data-index': '0' } },
      makeEl('div', { attrs: { 'data-sentry-component': 'TokenCellBase' } },
        makeEl('a', { attrs: { href: '/bsc/token/0x3333333333333333333333333333333333333333' } },
          makeEl('img', { attrs: { src: 'https://gmgn.ai/img/p1.png', width: '28' } }),
          makeEl('span', {}, 'PICKONE')
        ),
        makeEl('span', {}, '2h')
      ),
      makeEl('span', {}, '$920K'),
      makeEl('span', {}, '+33.4%')
    );
    const pickRow2 = makeEl('div', { attrs: { 'data-index': '1' } },
      makeEl('div', { attrs: { 'data-sentry-component': 'TokenCellBase' } },
        makeEl('a', { attrs: { href: '/bsc/token/0x4444444444444444444444444444444444444444' } }, 'PICKTWO'),
        makeEl('span', {}, '45m')
      ),
      makeEl('span', {}, '$310K'),
      makeEl('span', {}, '-8.2%')
    );
    const picksContainer = makeEl('div', { attrs: { 'data-testid': 'picks-rank' } }, pickRow1, pickRow2);
    const picksBody = makeEl('div', {}, picksContainer);
    const picksDoc = {
      body: picksBody,
      documentElement: picksBody,
      readyState: 'complete',
      querySelector: sel => picksBody.querySelector(sel),
      querySelectorAll: sel => toStrictNodeList(picksBody.querySelectorAll(sel))
    };
    enforceStrictNodeLists(picksBody);
    const picksParsed = h.readTrending(picksDoc, 'bsc');
    assert.equal(picksParsed.length, 2, 'DOM fallback readTrending parses [data-testid="picks-rank"] + TokenCellBase rows');
    assert.equal(picksParsed[0].title, 'PICKONE');
    assert.equal(picksParsed[0].mc, '$920K');
    assert.equal(picksParsed[0].age, '2h');
    assert.equal(picksParsed[0].value, '+33.4%');
    assert.equal(picksParsed[1].title, 'PICKTWO');

    // On API error, trending cleanly falls back to mounting /trend feeder iframe
    failTrendingApi = true;
    h.triggerFeedLoad('trending', true, 'bsc');
    await new Promise(r => setTimeout(r, 45));
    assert.ok(doc.querySelector('iframe[data-xxsb-frame="trending"]'), 'On trending API error, falls back to mounting /trend feeder iframe');
    ctx.xxSidebarSync(false);
  }

  // (c) GMGN twitter_all direct API (/vas/api/v1/twitter/messages, 20 items, 0 iframes, zh-CN translation, quote, CA pill, platform:2 Binance Square)
  //     + DOM fallback readTwitter with 10x XItemCardComponent without <a href*="/status/">
  {
    const { ctx, doc, bodyEl, htmlEl, makeEl } = createTestDomEnv({
      pathname: '/bsc/token/0x1111111111111111111111111111111111111111'
    });
    htmlEl.dataset.xxyySidebar = 'xxyy';
    ctx.navigator = { language: 'zh-CN' };
    ctx.MutationObserver = class { observe() {} disconnect() {} };
    ctx.chrome = makeChromeMemStore();
    const nowMs = Date.now();
    const apiMessages = [
      {
        id: 'gm_msg_0',
        platform: 0,
        tw_type: 'quote',
        tweet_id: '900001',
        tw_timestamp: String(nowMs - 30000),
        user: { screen_name: 'alpha_kol', name: 'AlphaKOL', avatar: 'https://pbs.twimg.com/profile_images/1/a.jpg' },
        user_tags: ['kol'],
        content: { text: 'Big BSC launch incoming', media: [] },
        source_user: { screen_name: 'orig_dev', name: 'OrigDev' },
        source_content: { text: 'Original dev quote text' },
        token: { chain: 'bsc', symbol: 'QTOK', ca: '0x5555555555555555555555555555555555555555', icon: 'https://gmgn.ai/img/qtok.png' },
        translation: { 'zh-CN': { content: 'BSC大项目即将上线', source_content: '原推中文翻译' } }
      },
      {
        id: 'gm_sq_1',
        platform: 2,
        tw_type: 'tweet',
        tweet_id: 'bsq_778899',
        tw_timestamp: String(nowMs - 60000),
        user: { screen_name: 'binance_news', name: 'Binance News', avatar: '' },
        user_tags: ['binance_square'],
        content: { text: 'Binance Square flash news', media: [] },
        translation: { 'zh-CN': { content: '币安广场快讯' } }
      }
    ];
    for (let i = 2; i < 20; i++) {
      apiMessages.push({
        id: `gm_msg_${i}`,
        platform: 0,
        tw_type: 'tweet',
        tweet_id: String(900000 + i),
        tw_timestamp: String(nowMs - (i + 1) * 45000),
        user: { screen_name: `kol_${i}`, name: `KOL ${i}`, avatar: '' },
        user_tags: ['kol'],
        content: { text: `Alpha signal post #${i}`, media: [] }
      });
    }

    const twFetchCalls = [];
    ctx.fetch = async (url, init = {}) => {
      const u = String(url);
      twFetchCalls.push({ url: u, init });
      if (u.includes('/vas/api/v1/twitter/messages')) {
        return { ok: true, status: 200, json: async () => ({ code: 0, data: apiMessages }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    const mainEl = makeEl('main', { clientWidth: 1400 }, makeEl('div', {}));
    bodyEl.append(mainEl);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    const h = ctx.xxSidebarHelpers;

    await ctx.xxPrefs.setCols([
      { id: 'c1', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));
    await new Promise(r => setTimeout(r, 45));

    const twCall = twFetchCalls.find(c => c.url.includes('/vas/api/v1/twitter/messages'));
    assert.ok(twCall, 'GMGN twitter_all calls /vas/api/v1/twitter/messages');
    assert.equal(twCall.init?.credentials, 'include');
    assert.equal(Boolean(twCall.init?.headers?.Authorization || twCall.init?.headers?.authorization), false, 'GMGN twitter_all API must NOT send Bearer Authorization');
    assert.equal(doc.querySelectorAll('iframe[data-xxsb-frame]').length, 0, 'GMGN twitter_all direct API mounts ZERO feeder iframes');

    const renderedCards = mainEl.querySelectorAll('[data-xxsb-kind="twitter"]');
    assert.equal(renderedCards.length, 20, 'GMGN twitter_all direct API renders all 20 items');
    const card0 = renderedCards[0];
    assert.ok(card0.querySelector('.sb-tw-trans')?.textContent.includes('BSC大项目即将上线'), 'Card renders zh-CN translation');
    assert.ok(card0.querySelector('.sb-tw-quote')?.textContent.includes('OrigDev'), 'Card renders quote source_user');
    assert.ok(card0.querySelector('.sb-tw-quote')?.textContent.includes('Original dev quote text'), 'Card renders quote source_content');
    assert.ok(card0.querySelector('.sb-tw-quote-trans')?.textContent.includes('原推中文翻译'), 'Card renders quote zh-CN translation');
    const tokPill = card0.querySelector('.sb-tw-ca');
    assert.ok(tokPill && (tokPill.href || tokPill.getAttribute('href')) === '/bsc/token/0x5555555555555555555555555555555555555555' && tokPill.textContent.includes('QTOK'), 'Card renders CA token pill');
    const extEl0 = card0.querySelector('.sb-tw-ext');
    assert.equal(extEl0 && (extEl0.href || extEl0.getAttribute('href')), 'https://x.com/alpha_kol/status/900001');

    const cachedTw = h.getCache('', 'twitter_all');
    const sqItem = cachedTw.find(it => it.docId === 'gm_sq_1');
    assert.ok(sqItem, 'Binance Square item present in cache');
    assert.equal(sqItem.action, '广场', 'platform: 2 Binance Square item gets action 广场');
    assert.equal(sqItem.tweetUrl, '', 'platform: 2 Binance Square item has empty tweetUrl (no broken x.com link)');
    const card1 = renderedCards[1];
    assert.ok(card1.textContent.includes('广场') && card1.textContent.includes('币安广场快讯'));
    assert.equal(card1.querySelector('.sb-tw-ext'), null, 'Binance Square card omits empty ↗ external link');

    // DOM fallback readTwitter parses 10x [data-sentry-component="XItemCardComponent"] WITHOUT any <a href*="/status/">
    const domCardEls = [];
    for (let i = 0; i < 10; i++) {
      domCardEls.push(
        makeEl('div', { attrs: { 'data-sentry-component': 'XItemCardComponent' } },
          makeEl('div', { attrs: { 'data-sentry-component': 'XTitleView' } },
            makeEl('span', {}, `Author ${i}`),
            makeEl('span', {}, `@carduser_${i}`),
            makeEl('span', {}, `${i + 1}m`)
          ),
          makeEl('div', { attrs: { 'data-sentry-component': 'CollapsibleText' } },
            makeEl('div', { attrs: { 'data-sentry-element': 'SafeHtml' } }, `Card body without status link #${i}`),
            makeEl('div', {}, `中文卡片翻译 #${i}`)
          )
        )
      );
    }
    const twFallbackBody = makeEl('div', {}, ...domCardEls);
    const twFallbackDoc = {
      body: twFallbackBody,
      documentElement: twFallbackBody,
      readyState: 'complete',
      querySelector: sel => twFallbackBody.querySelector(sel),
      querySelectorAll: sel => toStrictNodeList(twFallbackBody.querySelectorAll(sel))
    };
    enforceStrictNodeLists(twFallbackBody);
    const parsedDomCards = h.readTwitter(twFallbackDoc, 'bsc');
    assert.equal(parsedDomCards.length, 10, 'DOM fallback readTwitter parses all 10 XItemCardComponent cards without /status/ links (fixes 2-card truncation)');
    const mergedDom = h.mergeStreamItems([], parsedDomCards, 100);
    assert.equal(mergedDom.items.length, 10, 'All 10 XItemCardComponent cards have distinct stream keys');
    assert.equal(parsedDomCards[0].handle, '@carduser_0');
    assert.equal(parsedDomCards[0].author, 'Author 0');
    assert.ok(parsedDomCards[0].body.includes('Card body without status link #0'));
    assert.equal(parsedDomCards[0].ago, '1m');
    ctx.xxSidebarSync(false);
  }

  // (d) GMGN isFavConfirmedEmpty on [data-sentry-component="NewWatchlist"] "暂无数据" at tries >= 2
  //     AND scheduleGmgnTabPrewarm NOT spawning background iframes while loadingFeeds.size > 0 (and keeping trending/twitter_all at 0 iframes)
  {
    const { ctx, doc, bodyEl, htmlEl, makeEl } = createTestDomEnv({
      pathname: '/sol/token/So11111111111111111111111111111111111111112'
    });
    htmlEl.dataset.xxyySidebar = 'xxyy';
    ctx.navigator = { language: 'zh-CN' };
    ctx.MutationObserver = class { observe() {} disconnect() {} };
    ctx.chrome = makeChromeMemStore();
    const prewarmApiUrls = [];
    ctx.fetch = async url => {
      const u = String(url);
      prewarmApiUrls.push(u);
      if (u.includes('/defi/quotation/v1/rank/sol/swaps/24h')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            code: 0,
            data: { rank: [{ chain: 'sol', address: 'PreWarmTok111111111111111111111111111111111', symbol: 'PREHOT', market_cap: 420000, price_change_percent: 15.2 }] }
          })
        };
      }
      if (u.includes('/vas/api/v1/twitter/messages')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            code: 0,
            data: [{ id: 'pre_tw_1', platform: 0, tw_type: 'tweet', tweet_id: '888001', tw_timestamp: String(Date.now() - 10000), user: { screen_name: 'pre_kol', name: 'PreKOL' }, content: { text: 'Prewarmed tweet' } }]
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    const mainEl = makeEl('main', { clientWidth: 1400 }, makeEl('div', {}));
    bodyEl.append(mainEl);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8'), ctx);
    const h = ctx.xxSidebarHelpers;

    // Test isFavConfirmedEmpty on NewWatchlist
    const wlEl = makeEl('div', { attrs: { 'data-sentry-component': 'NewWatchlist' } }, makeEl('span', {}, '暂无数据'));
    const wlBody = makeEl('div', {}, wlEl);
    const wlDoc = {
      body: wlBody,
      documentElement: wlBody,
      readyState: 'complete',
      querySelector: sel => wlBody.querySelector(sel),
      querySelectorAll: sel => toStrictNodeList(wlBody.querySelectorAll(sel))
    };
    assert.equal(h.isFavConfirmedEmpty(wlDoc, 1, wlDoc), false, 'NewWatchlist empty returns false at tries=1');
    assert.equal(h.isFavConfirmedEmpty(wlDoc, 2, wlDoc), true, 'NewWatchlist "暂无数据" confirms empty fast at tries=2');

    const spinner = makeEl('div', { classes: ['g-loading'] });
    wlBody.append(spinner);
    assert.equal(h.isFavConfirmedEmpty(wlDoc, 2, wlDoc), false, 'NewWatchlist empty returns false while visible spinner/loading exists');
    spinner.remove();

    const wlTokLink = makeEl('a', { attrs: { href: '/sol/token/HasTok1111111111111111111111111111111111' } }, 'HASTOK');
    wlEl.append(wlTokLink);
    assert.equal(h.isFavConfirmedEmpty(wlDoc, 2, wlDoc), false, 'NewWatchlist with token link is never treated as empty');

    // Test scheduleGmgnTabPrewarm while loadingFeeds.size > 0
    await ctx.xxPrefs.setCols([
      { id: 'c1', tabs: ['fav', 'trending', 'twitter', 'track', 'monitor'], active: 'fav', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));
    assert.ok(h.loadingFeeds.size > 0, 'Active fav feed stays in loadingFeeds while iframe has not loaded yet');
    await new Promise(r => setTimeout(r, 600));

    assert.ok(prewarmApiUrls.some(u => u.includes('/defi/quotation/v1/rank/sol/swaps/24h')), 'Prewarm warms API-managed trending via JSON API');
    assert.ok(prewarmApiUrls.some(u => u.includes('/vas/api/v1/twitter/messages')), 'Prewarm warms API-managed twitter_all via JSON API');
    assert.ok(h.getCache('sol', 'trending')?.some(it => it.title === 'PREHOT'), 'API-prewarmed trending populates cache');
    assert.ok(h.getCache('', 'twitter_all')?.some(it => it.docId === 'pre_tw_1'), 'API-prewarmed twitter_all populates cache');

    const mountedFrames = [...doc.querySelectorAll('iframe[data-xxsb-frame]')].map(f => f.dataset.xxsbFrame);
    assert.deepEqual(mountedFrames, ['fav'], 'scheduleGmgnTabPrewarm spawns ZERO background iframes while loadingFeeds.size > 0 and keeps trending/twitter_all at 0 iframes');
    ctx.xxSidebarSync(false);
  }

  // (e) DeBot enrichMonitorOwnWallets HTTP 429 cooldown backoff (stops further requests, keeps partial results, does NOT negative-cache 429'd tokens)
  //     AND parseTwitterTimelineApiPayload event_type: "binance_square" (action === '广场', no broken https://x.com/... URL)
  {
    const { ctx } = createTestDomEnv({
      pathname: '/token/bsc/0x1111111111111111111111111111111111111111',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    ctx.navigator = { language: 'zh-CN' };
    ctx.MutationObserver = class { observe() {} disconnect() {} };

    const tokAddrs = [
      '0x1000000000000000000000000000000000000001',
      '0x1000000000000000000000000000000000000002',
      '0x1000000000000000000000000000000000000003',
      '0x1000000000000000000000000000000000000004',
      '0x1000000000000000000000000000000000000005',
      '0x1000000000000000000000000000000000000006'
    ];
    const emptyTokAddr = '0x1000000000000000000000000000000000000009';
    const walletReqUrls = [];

    ctx.fetch = async url => {
      const u = String(url);
      if (u.includes('/api/wallet/group/list')) {
        return { ok: true, status: 200, json: async () => ({ code: 0, data: [{ group_id: 55676, group_name: 'Smart' }] }) };
      }
      if (u.includes('/api/wallet/remark/list')) {
        return {
          ok: true, status: 200,
          json: async () => ({ code: 0, data: [{ address: '0xaaaa000000000000000000000000000000000001', remark: 'SmartWhale' }] })
        };
      }
      if (u.includes('/api/wallet/remark/wallets/token/wallets') || u.includes('/api/wallet/track/token/wallets')) {
        walletReqUrls.push(u);
        if (u.includes(tokAddrs[1])) {
          await new Promise(r => setTimeout(r, 10));
          return { ok: false, status: 429, json: async () => ({ code: 429 }) };
        }
        if (u.includes(tokAddrs[0])) {
          return {
            ok: true, status: 200,
            json: async () => ({
              code: 0,
              data: [{ address: '0xaaaa000000000000000000000000000000000001', remark: 'SmartWhale', profit: { buy_volume: 1200, buy_times: 2 } }]
            })
          };
        }
        return { ok: true, status: 200, json: async () => ({ code: 0, data: [] }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-sidebar.js'), 'utf8'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;

    const monItems = tokAddrs.map((addr, idx) => ({
      kind: 'token',
      chain: 'bsc',
      address: addr,
      title: `MON${idx + 1}`,
      href: `/token/bsc/${addr}`
    }));

    await dh.enrichMonitorOwnWallets(monItems, 'bsc');

    assert.ok(monItems[0].wallets?.some(w => w.remark === 'SmartWhale'), 'Partial enrichment result for token 1 is preserved after token 2 hits HTTP 429');
    for (let i = 2; i < tokAddrs.length; i++) {
      assert.equal(walletReqUrls.some(u => u.includes(tokAddrs[i])), false, `HTTP 429 must immediately abort subsequent token #${i + 1} requests`);
    }
    assert.equal(dh.getCachedOwnTokenWallets('bsc', tokAddrs[1]), null, 'HTTP 429 token must NOT be negative-cached as empty');
    assert.ok(Array.isArray(dh.getCachedOwnTokenWallets('bsc', tokAddrs[0])) && dh.getCachedOwnTokenWallets('bsc', tokAddrs[0]).length === 1, 'Successful token 1 is cached');

    const countBeforeCooldownRetry = walletReqUrls.length;
    await dh.enrichMonitorOwnWallets(monItems.slice(2), 'bsc');
    assert.equal(walletReqUrls.length, countBeforeCooldownRetry, 'Subsequent enrichMonitorOwnWallets call during 60s cooldown fires ZERO wallet requests');

    // Non-429 empty token IS negative-cached when explicitly allowed via ignoreCooldown
    await dh.enrichMonitorOwnWallets([{ kind: 'token', chain: 'bsc', address: emptyTokAddr, title: 'EMPTY1', href: `/token/bsc/${emptyTokAddr}` }], 'bsc', { ignoreCooldown: true });
    assert.deepEqual(plain(dh.getCachedOwnTokenWallets('bsc', emptyTokAddr)), [], 'Non-429 0-wallet token is negative-cached');

    // parseTwitterTimelineApiPayload binance_square
    const nowSec = Math.floor(Date.now() / 1000) - 15;
    const sqPayload = {
      code: 0,
      data: {
        feeds: [
          {
            event_type: 'binance_square',
            platform: 1,
            doc_id: '395130513562183',
            publish_timestamp: nowSec,
            tweet: {
              text: 'Binance Square alpha post',
              text_translate: { zh: '币安广场快讯内容' },
              link: '',
              user: { username: 'binance_news', name: 'Binance News' }
            }
          },
          {
            event_type: 'binance_square',
            platform: 1,
            doc_id: '395130513562184',
            publish_timestamp: nowSec - 10,
            tweet: {
              tweet_id: '395130513562184',
              text: 'Square post with numeric id',
              link: '',
              user: { username: 'binance_news', name: 'Binance News' }
            }
          }
        ],
        has_more: false,
        next_cursor: ''
      }
    };
    const sqParsed = dh.parseTwitterTimelineApiPayload(sqPayload, 'bsc', 'https://debot.ai');
    assert.equal(sqParsed.items.length, 2, 'parseTwitterTimelineApiPayload parses binance_square feeds');
    assert.equal(sqParsed.items[0].action, '广场', 'binance_square item gets action === 广场');
    assert.equal(sqParsed.items[0].tweetUrl, '', 'binance_square without link/tweet_id does NOT fabricate broken x.com URL');
    assert.equal(sqParsed.items[0].translation, '币安广场快讯内容');
    assert.equal(sqParsed.items[1].action, '广场');
    assert.equal(sqParsed.items[1].tweetUrl, 'https://www.binance.com/square/post/395130513562184', 'binance_square with numeric tweet_id uses Binance Square post URL, never x.com');
    assert.equal(sqParsed.items.some(it => /x\.com|twitter\.com/i.test(String(it.tweetUrl || ''))), false, 'No binance_square item ever produces an x.com URL');
  }
});

// 48. GMGN MAIN-world network tap (gmgn-tap.js) + sidebar.js tap consumer/parsers + perf-audit regressions
await checkAsync('GMGN MAIN-world tap (gmgn-tap.js), sidebar.js tap consumer/parsers (gmgn_schemas.json), and perf-audit MutationObserver/hidden-tab regressions', async () => {
  const tapSrc = fs.readFileSync(path.join(ROOT, 'gmgn-tap.js'), 'utf8');
  const sidebarSrc = fs.readFileSync(path.join(ROOT, 'sidebar.js'), 'utf8');
  const schemas = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'gmgn_schemas.json'), 'utf8'));

  // Static security & verbatim frameHeight invariants
  assert.equal(/postMessage\([^)]*['"]\*['"]/.test(tapSrc), false, 'gmgn-tap.js must NEVER pass "*" as postMessage targetOrigin');
  assert.equal(tapSrc.includes('setRequestHeader'), false, 'gmgn-tap.js must NEVER call setRequestHeader');
  assert.equal(/getAllResponseHeaders|getResponseHeader/.test(tapSrc), false, 'gmgn-tap.js must NEVER read response headers');
  assert.equal(tapSrc.includes('document.cookie'), false, 'gmgn-tap.js must NEVER access document.cookie');
  assert.equal(tapSrc.includes('localStorage'), false, 'gmgn-tap.js must NEVER access localStorage');
  assert.ok(sidebarSrc.includes("const frameHeight = base === 'twitter' ? 3200 : 4800;"), 'sidebar.js must preserve frameHeight verbatim');

  // (a) Execute gmgn-tap.js in vm with fake XMLHttpRequest, fetch, frameElement, and window.top
  function createTapHarness({ isTop = true, frameFeedAttr = '', activeXTabSel = '' } = {}) {
    const posted = [];
    const headerStats = { setCalls: 0, readCalls: 0, fetchCloneCalls: 0 };
    const topWin = {
      postMessage(msg, targetOrigin) {
        posted.push({ msg, targetOrigin });
      }
    };

    class FakeXHR {
      constructor() {
        this.readyState = 0;
        this.status = 0;
        this.responseType = '';
        this.responseText = '';
        this.response = null;
        this._listeners = {};
        this.onreadystatechange = null;
      }
      open(method, url) {
        this._reqMethod = method;
        this._reqUrl = url;
        return 'orig_open_ret';
      }
      send(body) {
        this._reqBody = body;
        return 'orig_send_ret';
      }
      setRequestHeader() {
        headerStats.setCalls++;
      }
      getAllResponseHeaders() {
        headerStats.readCalls++;
        return '';
      }
      getResponseHeader() {
        headerStats.readCalls++;
        return null;
      }
      addEventListener(type, fn) {
        (this._listeners[type] ||= []).push(fn);
      }
      _finish({ status = 200, responseType = '', responseText = '', response = null } = {}) {
        this.status = status;
        this.responseType = responseType;
        this.responseText = responseText;
        this.response = response;
        this.readyState = 4;
        if (typeof this.onreadystatechange === 'function') this.onreadystatechange();
        for (const fn of this._listeners.readystatechange || []) fn.call(this);
        for (const fn of this._listeners.loadend || []) fn.call(this);
      }
    }

    const fetchHandlers = [];
    const fakeFetch = async function (input, init) {
      const url = typeof input === 'string' ? input : (input instanceof URL ? String(input) : String(input?.url || ''));
      for (const h of fetchHandlers) {
        const res = h(url, init);
        if (res) return res;
      }
      return {
        ok: true,
        status: 200,
        clone() {
          headerStats.fetchCloneCalls++;
          return { text: async () => JSON.stringify({ code: 0, data: [] }) };
        }
      };
    };

    const loc = { origin: 'https://gmgn.ai', href: 'https://gmgn.ai/follow?chain=bsc' };
    const win = {
      location: loc,
      frameElement: isTop ? null : (frameFeedAttr !== null ? { getAttribute: k => (k === 'data-xxsb-frame' ? frameFeedAttr : null) } : null),
      XMLHttpRequest: FakeXHR,
      fetch: fakeFetch,
      document: {
        querySelector: sel => (activeXTabSel && sel === activeXTabSel ? { id: 'x-tab', getAttribute: () => 'true' } : null)
      }
    };
    win.top = isTop ? win : topWin;
    if (isTop) {
      win.postMessage = topWin.postMessage;
    }

    const ctx = {
      window: win,
      location: loc,
      document: win.document,
      XMLHttpRequest: FakeXHR,
      fetch: fakeFetch,
      URL,
      URLSearchParams,
      globalThis: null
    };
    ctx.globalThis = ctx;
    vm.runInNewContext(tapSrc, ctx);
    return { ctx, win, FakeXHR, posted, headerStats, fetchHandlers };
  }

  // Top window: double-install guard, XHR & fetch passthrough, whitelist, query strip, >3MB & binary skip
  {
    const hTop = createTapHarness({ isTop: true, activeXTabSel: '[role="tab"][id$="-tab-user"][aria-selected="true"]' });
    assert.equal(Object.keys(hTop.win).includes('__xxsbTapInstalled'), false, '__xxsbTapInstalled must be non-enumerable');
    const openBefore = hTop.FakeXHR.prototype.open;
    const sendBefore = hTop.FakeXHR.prototype.send;
    const fetchBefore = hTop.win.fetch;
    vm.runInNewContext(tapSrc, hTop.ctx);
    assert.strictEqual(hTop.FakeXHR.prototype.open, openBefore, 'Double-install guard keeps XHR.open identical');
    assert.strictEqual(hTop.FakeXHR.prototype.send, sendBefore, 'Double-install guard keeps XHR.send identical');
    assert.strictEqual(hTop.win.fetch, fetchBefore, 'Double-install guard keeps fetch identical');

    // Non-whitelisted XHR ignored
    const xOther = new hTop.FakeXHR();
    assert.equal(xOther.open('GET', '/api/v1/other?foo=1'), 'orig_open_ret');
    assert.equal(xOther.send(null), 'orig_send_ret');
    xOther._finish({ status: 200, responseText: JSON.stringify({ code: 0, data: [1] }) });
    assert.equal(hTop.posted.length, 0, 'Non-whitelisted XHR emits zero messages');

    // Whitelisted XHR with telemetry query params + user_id stripped
    const xTrack = new hTop.FakeXHR();
    let callerSaw = '';
    xTrack.addEventListener('readystatechange', function () { if (this.readyState === 4) callerSaw = this.responseText; });
    xTrack.open('GET', 'https://gmgn.ai/vas/api/v1/follow/follow_wallet_trade_list?chain=bsc&device_id=dev_1&fp_did=fp_1&client_id=cid_1&tab_id=tid_1&from_app=gmgn&app_ver=9.9&tz_name=Asia/Shanghai&tz_offset=28800&app_lang=zh-CN&os=web&user_id=secret123');
    assert.equal(xTrack.send('payload'), 'orig_send_ret');
    const trackPayload = { code: 0, data: { trades: [schemas.track.sampleFullItem.sample] } };
    xTrack._finish({ status: 200, responseType: '', responseText: JSON.stringify(trackPayload) });
    assert.equal(callerSaw, JSON.stringify(trackPayload), 'XHR caller receives exact responseText passthrough');
    assert.equal(hTop.posted.length, 1, 'Whitelisted XHR posts 1 message');
    assert.equal(hTop.posted[0].targetOrigin, 'https://gmgn.ai', 'targetOrigin strictly equals location.origin');
    assert.equal(hTop.posted[0].msg.__xxsbTap, 1);
    assert.equal(hTop.posted[0].msg.v, 1);
    assert.equal(hTop.posted[0].msg.path, '/vas/api/v1/follow/follow_wallet_trade_list');
    assert.equal(hTop.posted[0].msg.search, '?chain=bsc', 'Sensitive/telemetry query params stripped while preserving chain');
    assert.equal(hTop.posted[0].msg.frameFeed, '');
    assert.equal(hTop.posted[0].msg.xTab, 'user');
    assert.equal(hTop.posted[0].msg.status, 200);
    assert.equal(hTop.headerStats.setCalls, 0, 'setRequestHeader never called by tap');
    assert.equal(hTop.headerStats.readCalls, 0, 'getAllResponseHeaders/getResponseHeader never called by tap');

    // XHR responseType json vs arraybuffer/blob vs >3MB
    const xJson = new hTop.FakeXHR();
    xJson.open('GET', '/vas/api/v1/twitter/messages?limit=20&user_id=99');
    xJson.send();
    xJson._finish({ status: 200, responseType: 'json', response: { code: 0, data: [] } });
    assert.equal(hTop.posted.length, 2, 'XHR responseType=json taps cleanly');
    assert.equal(hTop.posted[1].msg.search, '?limit=20');

    const xBin = new hTop.FakeXHR();
    xBin.open('GET', '/vas/api/v1/follow_cards/cards/bsc/24h');
    xBin.send();
    xBin._finish({ status: 200, responseType: 'arraybuffer', response: new ArrayBuffer(16) });
    const xBlob = new hTop.FakeXHR();
    xBlob.open('GET', '/vas/api/v1/follow_cards/cards/bsc/24h');
    xBlob.send();
    xBlob._finish({ status: 200, responseType: 'blob', response: {} });
    const xHuge = new hTop.FakeXHR();
    xHuge.open('GET', '/vas/api/v1/follow_cards/cards/bsc/24h');
    xHuge.send();
    xHuge._finish({ status: 200, responseType: '', responseText: '{"x":"' + 'a'.repeat(3000010) + '"}' });
    assert.equal(hTop.posted.length, 2, 'arraybuffer, blob, and >3MB XHR responses are skipped');

    // fetch passthrough, whitelist, >3MB skip, non-200 skip
    const exactMonRes = {
      ok: true,
      status: 200,
      clone() {
        hTop.headerStats.fetchCloneCalls++;
        return { text: async () => JSON.stringify({ code: 0, data: { cards: [] } }) };
      }
    };
    const hugeFetchRes = {
      ok: true,
      status: 200,
      clone() {
        hTop.headerStats.fetchCloneCalls++;
        return { text: async () => '{"x":"' + 'b'.repeat(3000010) + '"}' };
      }
    };
    const errFetchRes = {
      ok: false,
      status: 500,
      clone() {
        hTop.headerStats.fetchCloneCalls++;
        return { text: async () => '{}' };
      }
    };
    hTop.fetchHandlers.push(u => {
      if (u.includes('/follow_cards/cards/bsc/24h')) return exactMonRes;
      if (u.includes('/following_group_tokens/sol')) return hugeFetchRes;
      if (u.includes('/following_group_tokens/bsc')) return errFetchRes;
      return null;
    });
    const fRet1 = await hTop.win.fetch('https://gmgn.ai/vas/api/v1/follow_cards/cards/bsc/24h?device_id=x&user_id=y');
    assert.strictEqual(fRet1, exactMonRes, 'fetch returns exact original response object');
    await hTop.win.fetch('https://gmgn.ai/api/v1/follow_token/following_group_tokens/sol');
    await hTop.win.fetch('https://gmgn.ai/api/v1/follow_token/following_group_tokens/bsc');
    await hTop.win.fetch('https://gmgn.ai/api/v1/unrelated?a=1');
    await new Promise(r => setTimeout(r, 15));
    assert.equal(hTop.posted.length, 3, 'Only valid 200 <=3MB whitelisted fetch emits postMessage');
    assert.equal(hTop.posted[2].targetOrigin, 'https://gmgn.ai');
    assert.equal(hTop.posted[2].msg.path, '/vas/api/v1/follow_cards/cards/bsc/24h');
    assert.equal(hTop.posted[2].msg.search, '');
    assert.equal(hTop.headerStats.setCalls, 0);
    assert.equal(hTop.headerStats.readCalls, 0);
  }

  // Feeder subframe (active) vs non-feeder subframe (completely inert)
  {
    const hFeeder = createTapHarness({ isTop: false, frameFeedAttr: 'monitor' });
    const xf = new hFeeder.FakeXHR();
    xf.open('GET', '/vas/api/v1/follow_cards/cards/bsc/24h');
    xf.send();
    xf._finish({ status: 200, responseText: JSON.stringify({ code: 0, data: [] }) });
    assert.equal(hFeeder.posted.length, 1, 'Feeder subframe with data-xxsb-frame forwards to window.top');
    assert.equal(hFeeder.posted[0].targetOrigin, 'https://gmgn.ai');
    assert.equal(hFeeder.posted[0].msg.frameFeed, 'monitor');

    for (const noAttr of [null, '']) {
      const hInert = createTapHarness({ isTop: false, frameFeedAttr: noAttr });
      const xi = new hInert.FakeXHR();
      xi.open('GET', '/vas/api/v1/follow/follow_wallet_trade_list?chain=bsc');
      xi.send();
      xi._finish({ status: 200, responseText: JSON.stringify({ code: 0, data: [schemas.track.sampleFullItem.sample] }) });
      await hInert.win.fetch('https://gmgn.ai/vas/api/v1/follow_cards/cards/bsc/24h');
      await new Promise(r => setTimeout(r, 10));
      assert.equal(hInert.posted.length, 0, 'Non-feeder subframe must remain completely inert (0 postMessage)');
      assert.equal(hInert.headerStats.fetchCloneCalls, 0, 'Non-feeder subframe must NOT even clone fetch response');
    }
  }

  // (b) sidebar.js tap consumer, origin/source/payload checks, live-shaped gmgn_schemas.json fixtures,
  //     monitor period rejection, twitter xTab routing, and pollAll fresh skip (<20s) vs stale fallback (>20s)
  {
    const store = {};
    const listeners = [];
    const { ctx, doc, bodyEl, htmlEl, win, makeEl } = createTestDomEnv({
      pathname: '/bsc/token/0x1111111111111111111111111111111111111111',
      origin: 'https://gmgn.ai',
      hostname: 'gmgn.ai'
    });
    htmlEl.dataset.xxyySidebar = 'xxyy';
    ctx.navigator = { language: 'zh-CN' };
    ctx.MutationObserver = class { observe() {} disconnect() {} };
    ctx.chrome = {
      storage: {
        local: {
          async get(keys) {
            const out = {};
            for (const k of keys) if (k in store) out[k] = structuredClone(store[k]);
            return out;
          },
          async set(obj) {
            const ch = {};
            for (const [k, v] of Object.entries(obj)) {
              ch[k] = { oldValue: store[k], newValue: structuredClone(v) };
              store[k] = structuredClone(v);
            }
            for (const l of listeners) l(ch, 'local');
          }
        },
        onChanged: { addListener: fn => listeners.push(fn) }
      }
    };

    const mainEl = makeEl('main', { clientWidth: 1400 }, makeEl('div', {}));
    bodyEl.append(mainEl);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), ctx);
    vm.runInNewContext(sidebarSrc, ctx);
    const h = ctx.xxSidebarHelpers;

    await ctx.xxPrefs.setCols([
      { id: 'c_mon', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto', tokSort: { period: '24h', dir: 'none' } },
      { id: 'c_tr', tabs: ['track'], active: 'track', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto' },
      { id: 'c_fav', tabs: ['fav'], active: 'fav', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));

    const favFrame = doc.querySelector('iframe[data-xxsb-frame="fav"]');
    assert.ok(favFrame, 'fav feeder frame mounted for bsc');
    const fakeFavWin = { __fakeFav: true };
    let favQsaCalls = 0;
    const favDomRow = makeEl('div', { attrs: { role: 'row', 'data-recycler-key': 'dom_f1' } },
      makeEl('div', { attrs: { role: 'gridcell' } }, makeEl('a', { attrs: { href: '/bsc/token/0xdddddddddddddddddddddddddddddddddddddddd' } }, 'DOMFALLBACK')),
      makeEl('div', { attrs: { role: 'gridcell' } }, '$555K'),
      makeEl('div', { attrs: { role: 'gridcell' } }, '+8.8%')
    );
    const favFrameBody = makeEl('div', {}, favDomRow);
    favFrame.contentWindow = fakeFavWin;
    favFrame.contentDocument = {
      readyState: 'complete',
      location: { pathname: '/watchlists', search: '?chain=bsc' },
      body: favFrameBody,
      documentElement: favFrameBody,
      querySelector: sel => favFrameBody.querySelector(sel),
      querySelectorAll: sel => { favQsaCalls++; return favFrameBody.querySelectorAll(sel); }
    };

    // Origin, source & malformed payload rejection via real window message listener + helper
    const validMonBody = { code: 0, data: { cards: [schemas.monitor.outCards[0].hits[0].sample] } };
    win.dispatchEvent({
      type: 'message',
      origin: 'https://evil.example',
      source: win,
      data: { __xxsbTap: 1, v: 1, status: 200, path: '/vas/api/v1/follow_cards/cards/bsc/24h', search: '', frameFeed: '', xTab: '', ts: Date.now(), body: validMonBody }
    });
    assert.equal(h.getCache('bsc', 'monitor'), null, 'message listener rejects wrong origin');
    assert.equal(h.handleGmgnTapMessage({ __xxsbTap: 1, v: 1, status: 200, path: '/vas/api/v1/follow_cards/cards/bsc/24h', body: validMonBody }, win, 'https://evil.example'), false);
    assert.equal(h.handleGmgnTapMessage({ __xxsbTap: 1, v: 1, status: 200, path: '/vas/api/v1/follow_cards/cards/bsc/24h', body: validMonBody }, { foreign: true }, 'https://gmgn.ai'), false);
    assert.equal(h.handleGmgnTapMessage(null, win, 'https://gmgn.ai'), false);
    assert.equal(h.handleGmgnTapMessage({ __xxsbTap: 2, v: 1, status: 200, path: '/vas/api/v1/follow_cards/cards/bsc/24h', body: validMonBody }, win, 'https://gmgn.ai'), false);
    assert.equal(h.handleGmgnTapMessage({ __xxsbTap: 1, v: 1, status: 500, path: '/vas/api/v1/follow_cards/cards/bsc/24h', body: validMonBody }, win, 'https://gmgn.ai'), false);

    // Track fixture from gmgn_schemas.json + all 4 side/is_open_or_close combinations
    const baseTr = schemas.track.sampleFullItem.sample;
    const trackRows = [
      { ...baseTr, id: 'tr_buy_open', side: 'buy', is_open_or_close: 1, timestamp: baseTr.timestamp + 3 },
      { ...baseTr, id: 'tr_buy_add', side: 'buy', is_open_or_close: 0, timestamp: baseTr.timestamp + 2 },
      { ...baseTr, id: 'tr_sell_reduce', side: 'sell', is_open_or_close: 0, timestamp: baseTr.timestamp + 1 },
      baseTr
    ];
    win.dispatchEvent({
      type: 'message',
      origin: 'https://gmgn.ai',
      source: win,
      data: {
        __xxsbTap: 1, v: 1, status: 200,
        path: '/vas/api/v1/follow/follow_wallet_trade_list',
        search: '?chain=bsc', frameFeed: '', xTab: '', ts: Date.now(),
        body: { code: 0, data: { trades: trackRows } }
      }
    });
    const cachedTrack = h.getCache('bsc', 'track');
    assert.equal(cachedTrack?.length, 4, 'Track tap parses all 4 live-shaped trade rows');
    assert.deepEqual(Array.from(cachedTrack, r => r.sideText), ['买入 (建仓)', '买入 (加仓)', '卖出 (减仓)', '卖出 (清仓)']);
    assert.equal(cachedTrack[3].mc, '$92.7K');
    assert.equal(cachedTrack[3].amount, '$312.13');
    assert.equal(cachedTrack[3].maker, 'Leslie');

    // Monitor fixture from gmgn_schemas.json (priceChangePercent ratio * 100 & netInflow) + period mismatch guard
    const monFrame = doc.querySelector('iframe[data-xxsb-frame="monitor"]');
    const fakeMonWin = { __fakeMon: true };
    if (monFrame) monFrame.contentWindow = fakeMonWin;
    win.dispatchEvent({
      type: 'message',
      origin: 'https://gmgn.ai',
      source: monFrame ? fakeMonWin : win,
      data: {
        __xxsbTap: 1, v: 1, status: 200,
        path: '/vas/api/v1/follow_cards/cards/bsc/24h',
        search: '', frameFeed: 'monitor', xTab: '', ts: Date.now(),
        body: validMonBody
      }
    });
    const cachedMon = h.getCache('bsc', 'monitor');
    assert.equal(cachedMon?.length, 1, 'Monitor tap parses card from feeder frame contentWindow');
    assert.equal(cachedMon[0].title, 'Cake-LP');
    assert.equal(cachedMon[0].pct, '-0.99%', 'priceChangePercent ratio (-0.009907) multiplied by 100 => -0.99%');
    assert.equal(cachedMon[0].value, '-$312.13', 'netInflow formatted as -$312.13');
    assert.equal(cachedMon[0].wallets?.[0]?.action, '清仓');
    assert.equal(cachedMon[0].wallets?.[0]?.buySell, '0 / 1');

    // Period mismatch rejected when monitor column switches to 1h
    await ctx.xxPrefs.setCols([
      { id: 'c_mon', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto', tokSort: { period: '1h', dir: 'desc' } },
      { id: 'c_tr', tabs: ['track'], active: 'track', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto' },
      { id: 'c_fav', tabs: ['fav'], active: 'fav', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto' }
    ]);
    assert.equal(
      h.handleGmgnTapMessage({
        __xxsbTap: 1, v: 1, status: 200,
        path: '/vas/api/v1/follow_cards/cards/bsc/24h',
        search: '', frameFeed: 'monitor', xTab: '', ts: Date.now(),
        body: { code: 0, data: { cards: [{ ...schemas.monitor.outCards[0].hits[0].sample, symbol: 'WRONG_24H' }] } }
      }, win, 'https://gmgn.ai'),
      false,
      'Monitor rejects 24h tap when active monitor column wants 1h'
    );
    assert.equal(h.getCache('bsc', 'monitor')?.[0]?.title, 'Cake-LP', 'Mismatched period tap did not overwrite monitor cache');
    assert.equal(
      h.handleGmgnTapMessage({
        __xxsbTap: 1, v: 1, status: 200,
        path: '/vas/api/v1/follow_cards/cards/bsc/1h',
        search: '', frameFeed: 'monitor', xTab: '', ts: Date.now(),
        body: { code: 0, data: { cards: [{ ...schemas.monitor.outCards[0].hits[0].sample, symbol: 'CAKE_1H' }] } }
      }, win, 'https://gmgn.ai'),
      true,
      'Monitor accepts matching 1h tap'
    );
    assert.equal(h.getCache('bsc', 'monitor')?.[0]?.title, 'CAKE_1H');

    // Fav fixture from gmgn_schemas.json (percent points NOT *100) + pollAll fresh skip (<2s) + stale DOM fallback (>2s) + empty [] -> empty state
    assert.equal(
      h.handleGmgnTapMessage({
        __xxsbTap: 1, v: 1, status: 200,
        path: '/api/v1/follow_token/following_group_tokens/sol',
        search: '', frameFeed: 'fav', xTab: '', ts: Date.now(),
        body: { code: 0, data: [schemas.favSol.sample] }
      }, win, 'https://gmgn.ai'),
      true
    );
    const cachedFavSol = h.getCache('sol', 'fav');
    assert.equal(cachedFavSol?.length, 1);
    assert.equal(cachedFavSol[0].title, 'FTX Token');
    assert.equal(cachedFavSol[0].pct24h, '-3.08%', 'fav price_change_percent24h is already percent points');
    assert.equal(cachedFavSol[0].mc, '$129.8K');

    win.dispatchEvent({
      type: 'message',
      origin: 'https://gmgn.ai',
      source: fakeFavWin,
      data: {
        __xxsbTap: 1, v: 1, status: 200,
        path: '/api/v1/follow_token/following_group_tokens/bsc',
        search: '', frameFeed: 'fav', xTab: '', ts: Date.now(),
        body: { code: 0, data: [{ ...schemas.favSol.sample, chain: 'bsc', symbol: 'TAPFAV', address: '0xeeee000000000000000000000000000000000001' }] }
      }
    });
    assert.equal(h.getCache('bsc', 'fav')?.[0]?.title, 'TAPFAV');

    favQsaCalls = 0;
    h.pollAll();
    assert.equal(favQsaCalls, 0, 'pollAll skips DOM read while tap is fresh (<2s)');

    h.tapFreshAt.set('bsc:fav', Date.now() - 2500);
    favQsaCalls = 0;
    h.pollAll();
    assert.ok(favQsaCalls > 0, 'pollAll falls back to DOM read once tap is stale (>2s)');
    assert.equal(h.getCache('bsc', 'fav')?.[0]?.title, 'DOMFALLBACK');

    // Fav empty [] -> clears cache and renders empty state
    assert.equal(
      h.handleGmgnTapMessage({
        __xxsbTap: 1, v: 1, status: 200,
        path: '/api/v1/follow_token/following_group_tokens/bsc',
        search: '', frameFeed: 'fav', xTab: '', ts: Date.now(),
        body: { code: 0, data: [] }
      }, fakeFavWin, 'https://gmgn.ai'),
      true,
      'Empty fav [] payload handled cleanly'
    );
    assert.equal(h.getCache('bsc', 'fav'), null, 'Empty fav [] clears cache');
    const favColEl = mainEl.querySelector('[data-col-id="c_fav"]');
    assert.ok(favColEl?.textContent.includes('暂无收藏代币'), 'Empty fav [] renders empty state message');

    // Twitter xTab routing ('user' -> twitter_mine, 'recommended' -> twitter_rec, 'featured' -> twitter_all) + mismatch guard
    const mkTwMsg = (id, text) => ({
      id, platform: 0, tw_type: 'tweet', tweet_id: id,
      tw_timestamp: String(Date.now() - 5000),
      user: { screen_name: `u_${id}`, name: `User ${id}` },
      content: { text }
    });
    assert.equal(
      h.handleGmgnTapMessage({
        __xxsbTap: 1, v: 1, status: 200,
        path: '/vas/api/v1/twitter/messages',
        search: '', frameFeed: 'twitter_mine', xTab: 'featured', ts: Date.now(),
        body: { code: 0, data: [mkTwMsg('910', 'wrong tab')] }
      }, win, 'https://gmgn.ai'),
      false,
      'Rejects mismatched xTab=featured from twitter_mine frame'
    );
    assert.equal(
      h.handleGmgnTapMessage({
        __xxsbTap: 1, v: 1, status: 200,
        path: '/vas/api/v1/twitter/messages',
        search: '', frameFeed: 'twitter_mine', xTab: 'user', ts: Date.now(),
        body: { code: 0, data: [mkTwMsg('911', 'mine post')] }
      }, win, 'https://gmgn.ai'),
      true
    );
    assert.equal(
      h.handleGmgnTapMessage({
        __xxsbTap: 1, v: 1, status: 200,
        path: '/vas/api/v1/twitter/messages',
        search: '', frameFeed: 'twitter_rec', xTab: 'recommended', ts: Date.now(),
        body: { code: 0, data: [mkTwMsg('912', 'rec post')] }
      }, win, 'https://gmgn.ai'),
      true
    );
    assert.equal(
      h.handleGmgnTapMessage({
        __xxsbTap: 1, v: 1, status: 200,
        path: '/vas/api/v1/twitter/messages',
        search: '', frameFeed: 'twitter_all', xTab: 'featured', ts: Date.now(),
        body: { code: 0, data: [mkTwMsg('913', 'featured post')] }
      }, win, 'https://gmgn.ai'),
      true
    );
    assert.equal(h.getCache('', 'twitter_mine')?.[0]?.docId, '911');
    assert.equal(h.getCache('', 'twitter_rec')?.[0]?.docId, '912');
    assert.equal(h.getCache('', 'twitter_all')?.[0]?.docId, '913');
    ctx.xxSidebarSync(false);
  }

  // (c) Perf-audit regressions: own-dock/iframe mutations in labels.js & debot.js do NOT trigger rescans
  //     (while records = [] and page mutations still trigger), and document.hidden === true pauses periodic intervals
  {
    // labels.js MutationObserver + hidden test
    const lEnv = createTestDomEnv({ pathname: '/sol/token/So111', origin: 'https://gmgn.ai', hostname: 'gmgn.ai' });
    lEnv.htmlEl.dataset.xxyySidebar = 'xxyy';
    const observers = [];
    const timeouts = [];
    lEnv.ctx.MutationObserver = class {
      constructor(cb) { this.cb = cb; this.targets = []; observers.push(this); }
      observe(target, opts) { this.targets.push({ target, opts }); }
      disconnect() {}
    };
    lEnv.ctx.setTimeout = (fn, ms) => { timeouts.push({ fn, ms }); return timeouts.length; };
    lEnv.ctx.clearTimeout = () => {};
    lEnv.ctx.matchMedia = () => ({ matches: false, addEventListener: () => {} });
    lEnv.ctx.getComputedStyle = () => ({ colorScheme: 'dark', backgroundColor: 'rgb(17, 17, 20)', getPropertyValue: () => '' });
    lEnv.ctx.xxPrefs = {
      parts: ['surface', 'chart', 'dashboard', 'wallet', 'sidebar'],
      watch: cb => cb('xxyy', 'zh', { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', wallet: 'xxyy', sidebar: 'xxyy' }, { forceDark: true })
    };
    lEnv.ctx.xxUiSync = () => {};
    lEnv.ctx.xxDashboardSync = () => {};
    lEnv.ctx.xxSidebarSync = () => {};

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'labels.js'), 'utf8'), lEnv.ctx);
    const rootSubtreeObs = observers.find(o => o.targets.some(t => t.opts?.subtree && t.opts?.childList));
    assert.ok(rootSubtreeObs, 'labels.js registers root subtree MutationObserver');

    const ownDock = lEnv.makeEl('aside', { attrs: { 'data-xxsb-dock': '' } });
    const ownFrame = lEnv.makeEl('iframe', { attrs: { 'data-xxsb-frame': 'fav' } });
    const pageRow = lEnv.makeEl('div', {}, 'new token row');
    lEnv.bodyEl.append(ownDock, ownFrame, pageRow);

    timeouts.length = 0;
    rootSubtreeObs.cb([{ type: 'childList', target: lEnv.bodyEl, addedNodes: [ownDock], removedNodes: [] }]);
    rootSubtreeObs.cb([{ type: 'childList', target: ownFrame, addedNodes: [lEnv.makeEl('div')], removedNodes: [] }]);
    assert.equal(timeouts.length, 0, 'labels.js ignores own-dock & own-iframe mutations');

    rootSubtreeObs.cb([]);
    assert.equal(timeouts.length, 1, 'labels.js still triggers rescan on records = [] mock invocation');
    timeouts.shift().fn();
    timeouts.length = 0;
    rootSubtreeObs.cb([{ type: 'childList', target: lEnv.bodyEl, addedNodes: [pageRow], removedNodes: [] }]);
    assert.equal(timeouts.length, 1, 'labels.js triggers rescan on genuine page mutation');
    timeouts.shift().fn();

    lEnv.doc.hidden = true;
    timeouts.length = 0;
    rootSubtreeObs.cb([]);
    rootSubtreeObs.cb([{ type: 'childList', target: lEnv.bodyEl, addedNodes: [pageRow], removedNodes: [] }]);
    assert.equal(timeouts.length, 0, 'labels.js skips observer rescans while document.hidden === true');
  }

  {
    // debot.js MutationObserver + hidden-tab chartPollTimer pause test
    const dEnv = createTestDomEnv({ pathname: '/token/bsc/0x1111111111111111111111111111111111111111', origin: 'https://debot.ai', hostname: 'debot.ai' });
    const docListeners = {};
    dEnv.doc.addEventListener = (ev, fn) => { (docListeners[ev] ||= []).push(fn); };
    dEnv.doc.removeEventListener = () => {};
    const observers = [];
    const timeouts = [];
    const intervals = new Map();
    let nextIv = 1;
    let clearedIntervals = 0;
    dEnv.ctx.MutationObserver = class {
      constructor(cb) { this.cb = cb; this.targets = []; observers.push(this); }
      observe(target, opts) { this.targets.push({ target, opts }); }
      disconnect() {}
    };
    dEnv.ctx.setTimeout = (fn, ms) => { timeouts.push({ fn, ms }); return timeouts.length; };
    dEnv.ctx.clearTimeout = () => {};
    dEnv.ctx.setInterval = (fn, ms) => { const id = nextIv++; intervals.set(id, { fn, ms }); return id; };
    dEnv.ctx.clearInterval = id => { if (intervals.delete(id)) clearedIntervals++; };
    dEnv.ctx.matchMedia = () => ({ matches: false, addEventListener: () => {} });
    dEnv.ctx.getComputedStyle = () => ({ colorScheme: 'dark', backgroundColor: 'rgb(17, 17, 20)', display: 'flex', position: 'relative', getPropertyValue: () => '' });
    dEnv.ctx.xxDebotSidebarSync = () => {};
    dEnv.ctx.xxDebotPrefs = {
      parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
      defaults: { forceDark: true, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false, navItems: ['recent'] },
      watch: cb => cb('xxyy', 'zh', { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' }, { forceDark: true, chartDensity: true, quickNav: false, sidebarCollapsed: false, sidebarNewTab: false, navItems: ['recent'] })
    };

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot.js'), 'utf8'), dEnv.ctx);
    const rootSubtreeObs = observers.find(o => o.targets.some(t => t.opts?.subtree && t.opts?.childList));
    assert.ok(rootSubtreeObs, 'debot.js registers root subtree MutationObserver');
    assert.equal(intervals.size, 1, 'debot.js starts periodic chartPollTimer when visible and chart=xxyy');

    const ownDock = dEnv.makeEl('aside', { attrs: { 'data-xxdb-sb-dock': '' } });
    const ownFrame = dEnv.makeEl('iframe', { attrs: { 'data-xxdb-sb-frame': 'monitor' } });
    const pageRow = dEnv.makeEl('div', {}, 'debot page node');
    dEnv.bodyEl.append(ownDock, ownFrame, pageRow);

    timeouts.length = 0;
    rootSubtreeObs.cb([{ type: 'childList', target: dEnv.bodyEl, addedNodes: [ownDock], removedNodes: [] }]);
    rootSubtreeObs.cb([{ type: 'childList', target: ownFrame, addedNodes: [dEnv.makeEl('div')], removedNodes: [] }]);
    assert.equal(timeouts.length, 0, 'debot.js ignores own-dock & own-iframe mutations');

    rootSubtreeObs.cb([]);
    assert.equal(timeouts.length, 1, 'debot.js still triggers scan on records = [] mock invocation');
    timeouts.shift().fn();
    timeouts.length = 0;
    rootSubtreeObs.cb([{ type: 'childList', target: dEnv.bodyEl, addedNodes: [pageRow], removedNodes: [] }]);
    assert.equal(timeouts.length, 1, 'debot.js triggers scan on genuine page mutation');
    timeouts.shift().fn();

    dEnv.doc.hidden = true;
    for (const fn of docListeners.visibilitychange || []) fn();
    assert.equal(intervals.size, 0, 'debot.js clears periodic chartPollTimer on document.hidden === true');
    assert.ok(clearedIntervals >= 1);
    timeouts.length = 0;
    rootSubtreeObs.cb([]);
    assert.equal(timeouts.length, 0, 'debot.js skips observer scans while document.hidden === true');

    dEnv.doc.hidden = false;
    for (const fn of docListeners.visibilitychange || []) fn();
    assert.equal(intervals.size, 1, 'debot.js resumes periodic chartPollTimer when tab becomes visible again');
  }

  {
    // chart.js & prefs.js document.hidden interval pause checks
    const cEnv = createTestDomEnv({ pathname: '/sol/token/So111', origin: 'https://gmgn.ai', hostname: 'gmgn.ai' });
    cEnv.htmlEl.dataset.xxyyChart = 'xxyy';
    cEnv.htmlEl.dataset.xxyySidebar = 'xxyy';
    const cDocListeners = {};
    cEnv.doc.addEventListener = (ev, fn) => { (cDocListeners[ev] ||= []).push(fn); };
    const cIntervals = new Map();
    let cIv = 1;
    cEnv.ctx.setInterval = (fn, ms) => { const id = cIv++; cIntervals.set(id, { fn, ms }); return id; };
    cEnv.ctx.clearInterval = id => { cIntervals.delete(id); };
    cEnv.ctx.matchMedia = () => ({ matches: false });
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'chart.js'), 'utf8'), cEnv.ctx);
    assert.equal(cIntervals.size, 1, 'chart.js starts 1600ms interval when visible');
    cEnv.doc.hidden = true;
    for (const fn of cDocListeners.visibilitychange || []) fn();
    assert.equal(cIntervals.size, 0, 'chart.js stops interval when document.hidden === true');

    const pDocListeners = {};
    const pIntervals = new Map();
    let pIv = 1;
    const pDoc = {
      hidden: false,
      addEventListener: (ev, fn) => { (pDocListeners[ev] ||= []).push(fn); }
    };
    const pCtx = {
      location: { hostname: 'gmgn.ai', origin: 'https://gmgn.ai' },
      navigator: { language: 'zh-CN' },
      document: pDoc,
      window: { addEventListener: () => {} },
      indexedDB: { databases: async () => [] },
      fetch: async () => ({ ok: false, status: 404 }),
      setInterval: (fn, ms) => { const id = pIv++; pIntervals.set(id, { fn, ms }); return id; },
      clearInterval: id => { pIntervals.delete(id); },
      globalThis: null
    };
    pCtx.globalThis = pCtx;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), pCtx);
    assert.equal(pIntervals.size, 1, 'prefs.js xxWalletRemarks starts refresh interval when visible');
    pDoc.hidden = true;
    for (const fn of pDocListeners.visibilitychange || []) fn();
    assert.equal(pIntervals.size, 0, 'prefs.js xxWalletRemarks stops interval when document.hidden === true');
    pDoc.hidden = false;
    for (const fn of pDocListeners.visibilitychange || []) fn();
    assert.equal(pIntervals.size, 1, 'prefs.js xxWalletRemarks resumes refresh interval when visible again');
  }
});

// 49. BasedBot Core: basedbot-prefs.js (0ms hydration + isolation), basedbot-chart.js (origin/round-trip/hidden), basedbot.js (classifier + Alt+X + OWN_MUT_SEL + hidden)
await checkAsync('BasedBot core: basedbot-prefs.js 0ms hydration/dedupe, basedbot-chart.js origin/round-trip/pause, and basedbot.js classifier/Alt+X/OWN_MUT_SEL', async () => {
  // (a) basedbot-prefs.js 0ms localStorage hydration + delayed storage dedupe + key isolation + addCol/clamping/reset
  const bbStore = { mode: 'gmgn', debot_mode: 'native', basedbot_mode: 'xxyy', language: 'zh' };
  const bbListeners = [];
  const bbLsMap = new Map();
  bbLsMap.set('xxyy_basedbot_prefs_v1', JSON.stringify({ basedbot_mode: 'xxyy', language: 'zh', basedbot_surface: 'xxyy' }));
  bbLsMap.set('xxyy_basedbot_sidebar_cols_v1', JSON.stringify({
    v: 1,
    t: 1000,
    cols: [{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'monitor', collapsed: false, width: 320, xSub: 'all', cfg: false }]
  }));
  const bbLs = {
    getItem: k => (bbLsMap.has(k) ? bbLsMap.get(k) : null),
    setItem: (k, v) => { bbLsMap.set(k, String(v)); }
  };
  let resolveDelayedGet;
  const delayedGetPromise = new Promise(r => { resolveDelayedGet = r; });
  const bbPrefsCtx = {
    navigator: { language: 'zh-CN' },
    localStorage: bbLs,
    chrome: {
      storage: {
        local: {
          get: keys => delayedGetPromise.then(all => {
            const out = {};
            for (const k of keys) if (k in all) out[k] = structuredClone(all[k]);
            return out;
          }),
          async set(obj) {
            const ch = {};
            for (const [k, v] of Object.entries(obj)) {
              ch[k] = { oldValue: bbStore[k], newValue: structuredClone(v) };
              bbStore[k] = structuredClone(v);
            }
            for (const l of bbListeners) l(ch, 'local');
          }
        },
        onChanged: {
          addListener: fn => bbListeners.push(fn),
          removeListener: fn => {
            const i = bbListeners.indexOf(fn);
            if (i >= 0) bbListeners.splice(i, 1);
          }
        }
      }
    },
    globalThis: null
  };
  bbPrefsCtx.globalThis = bbPrefsCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'basedbot-prefs.js'), 'utf8'), bbPrefsCtx);
  const bp = bbPrefsCtx.xxBasedbotPrefs;
  assert.deepEqual(JSON.parse(JSON.stringify(bp.parts)), ['surface', 'chart', 'dashboard', 'panels', 'sidebar']);
  assert.deepEqual(JSON.parse(JSON.stringify(bp.feeds)), ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent']);

  let syncSnap = null;
  let emitCount = 0;
  const watchPromise = bp.watch((mode, lang, parts, opts) => {
    emitCount++;
    syncSnap = { mode, lang, parts, opts };
  });
  assert.equal(emitCount, 1, 'basedbot-prefs.js watch() must emit synchronously at 0ms from localStorage');
  assert.equal(syncSnap.opts.sidebarCols[0].width, 320);

  resolveDelayedGet({
    basedbot_mode: 'xxyy',
    language: 'zh',
    basedbot_surface: 'xxyy',
    basedbot_sidebarCols: [{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'monitor', collapsed: false, width: 320, xSub: 'all', cfg: false }],
    basedbot_sidebarColsTs: 1000
  });
  await watchPromise;
  assert.equal(emitCount, 1, 'basedbot-prefs.js must deduplicate identical delayed chrome.storage.local hydration');

  await bp.addCol();
  assert.equal(syncSnap.opts.sidebarCols.length, 2);
  await bp.setCols([{ id: 'c1', tabs: ['monitor'], width: 120 }, { id: 'c2', tabs: ['track'], width: 999 }]);
  assert.equal(syncSnap.opts.sidebarCols[0].width, 200);
  assert.equal(syncSnap.opts.sidebarCols[1].width, 620);
  await bp.mode('native');
  assert.equal(bbStore.basedbot_mode, 'native');
  assert.equal(bbStore.mode, 'gmgn', 'GMGN mode key untouched');
  assert.equal(bbStore.debot_mode, 'native', 'DeBot mode key untouched');
  await bp.reset();
  assert.equal(syncSnap.mode, 'xxyy');
  assert.equal(syncSnap.opts.sidebarCols.length, 1);
  assert.equal(syncSnap.opts.sidebarCols[0].width, 288);

  // (b) basedbot-chart.js top-frame *.basedbot.app guard, applyOverrides round-trip, document.hidden pause
  function runBasedbotChartGuard({ hostname, isTop }) {
    let observed = 0, listeners = 0;
    const win = { addEventListener: () => { listeners++; } };
    const c = {
      window: win,
      top: isTop ? win : { other: true },
      location: { hostname, href: `https://${hostname}/token/solana/abc` },
      document: {
        documentElement: { dataset: {}, removeAttribute: () => {}, setAttribute: () => {} },
        visibilityState: 'visible',
        hidden: false,
        querySelectorAll: () => []
      },
      MutationObserver: class { observe() { observed++; } disconnect() {} },
      setInterval: () => 1,
      clearInterval: () => {},
      URL,
      globalThis: null
    };
    c.globalThis = c;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'basedbot-chart.js'), 'utf8'), c);
    return { observed, listeners };
  }
  assert.deepEqual(runBasedbotChartGuard({ hostname: 'basedbot.app', isTop: false }), { observed: 0, listeners: 0 });
  assert.deepEqual(runBasedbotChartGuard({ hostname: 'ave.ai', isTop: true }), { observed: 0, listeners: 0 });
  assert.ok(runBasedbotChartGuard({ hostname: 'basedbot.app', isTop: true }).observed === 1);

  {
    const tvHeadChildren = [];
    const overridesLog = [];
    const propStore = {
      'paneProperties.background': '#000000',
      'paneProperties.backgroundType': 'solid',
      'paneProperties.vertGridProperties.color': '#101010',
      'paneProperties.horzGridProperties.color': '#101010',
      'paneProperties.crossHairProperties.color': '#202020',
      'scalesProperties.fontSize': 12,
      'scalesProperties.lineColor': '#202020',
      'scalesProperties.textColor': '#999999',
      'mainSeriesProperties.candleStyle.upColor': '#00ff00',
      'mainSeriesProperties.candleStyle.downColor': '#ff0000',
      'mainSeriesProperties.candleStyle.borderUpColor': '#00ff00',
      'mainSeriesProperties.candleStyle.borderDownColor': '#ff0000',
      'mainSeriesProperties.candleStyle.wickUpColor': '#00ff00',
      'mainSeriesProperties.candleStyle.wickDownColor': '#ff0000'
    };
    const mkProp = k => ({ value: () => propStore[k] });
    const propTree = {
      paneProperties: {
        background: mkProp('paneProperties.background'),
        backgroundType: mkProp('paneProperties.backgroundType'),
        vertGridProperties: { color: mkProp('paneProperties.vertGridProperties.color') },
        horzGridProperties: { color: mkProp('paneProperties.horzGridProperties.color') },
        crossHairProperties: { color: mkProp('paneProperties.crossHairProperties.color') }
      },
      scalesProperties: {
        fontSize: mkProp('scalesProperties.fontSize'),
        lineColor: mkProp('scalesProperties.lineColor'),
        textColor: mkProp('scalesProperties.textColor')
      },
      mainSeriesProperties: {
        candleStyle: {
          upColor: mkProp('mainSeriesProperties.candleStyle.upColor'),
          downColor: mkProp('mainSeriesProperties.candleStyle.downColor'),
          borderUpColor: mkProp('mainSeriesProperties.candleStyle.borderUpColor'),
          borderDownColor: mkProp('mainSeriesProperties.candleStyle.borderDownColor'),
          wickUpColor: mkProp('mainSeriesProperties.candleStyle.wickUpColor'),
          wickDownColor: mkProp('mainSeriesProperties.candleStyle.wickDownColor')
        }
      }
    };
    const tvDoc = {
      head: { append: node => tvHeadChildren.push(node) },
      createElement: () => ({ dataset: {}, textContent: '', remove() { const idx = tvHeadChildren.indexOf(this); if (idx >= 0) tvHeadChildren.splice(idx, 1); } })
    };
    const tvApi = {
      properties: () => propTree,
      applyOverrides: obj => {
        overridesLog.push(structuredClone(obj));
        for (const [k, v] of Object.entries(obj)) propStore[k] = v;
      },
      getSeries: () => ({ chartStyleProperties: () => ({ upColor: propStore['mainSeriesProperties.candleStyle.upColor'], downColor: propStore['mainSeriesProperties.candleStyle.downColor'], borderUpColor: propStore['mainSeriesProperties.candleStyle.borderUpColor'], borderDownColor: propStore['mainSeriesProperties.candleStyle.borderDownColor'], wickUpColor: propStore['mainSeriesProperties.candleStyle.wickUpColor'], wickDownColor: propStore['mainSeriesProperties.candleStyle.wickDownColor'] }) })
    };
    const tvFrame = {
      isConnected: true,
      attrs: { id: 'tradingview_1', title: 'Financial Chart', src: 'https://basedbot.app/charting_library/' },
      getAttribute: k => tvFrame.attrs[k] ?? null,
      setAttribute: (k, v) => { tvFrame.attrs[k] = String(v); },
      removeAttribute: k => { delete tvFrame.attrs[k]; },
      contentDocument: tvDoc,
      contentWindow: { tradingViewApi: { activeChart: () => tvApi } }
    };
    const rootListeners = {};
    const docListeners = {};
    const intervals = new Map();
    let nextIv = 1;
    let rootObsCb = null;
    const rootEl = {
      dataset: { xxyyBasedbotChart: 'xxyy' },
      getAttribute: k => (k === 'data-xxyy-basedbot-chart' ? rootEl.dataset.xxyyBasedbotChart : null),
      setAttribute: (k, v) => { if (k === 'data-xxbb-spa-nav-ack') rootEl.dataset.xxbbSpaNavAck = v; },
      removeAttribute: () => {},
      addEventListener: (ev, fn) => { (rootListeners[ev] ||= []).push(fn); }
    };
    const cWin = { addEventListener: () => {}, history: { pushState: () => {} }, dispatchEvent: () => {} };
    const cCtx = {
      window: cWin,
      top: cWin,
      location: { hostname: 'basedbot.app', origin: 'https://basedbot.app', pathname: '/token/solana/abc', search: '', hash: '', href: 'https://basedbot.app/token/solana/abc' },
      document: {
        documentElement: rootEl,
        hidden: false,
        visibilityState: 'visible',
        addEventListener: (ev, fn) => { (docListeners[ev] ||= []).push(fn); },
        querySelectorAll: sel => (sel.includes('tradingview') ? [tvFrame] : [])
      },
      MutationObserver: class { constructor(cb) { rootObsCb = cb; } observe() {} disconnect() {} },
      setInterval: (fn, ms) => { const id = nextIv++; intervals.set(id, { fn, ms }); return id; },
      clearInterval: id => { intervals.delete(id); },
      setTimeout,
      clearTimeout,
      URL,
      globalThis: null
    };
    cCtx.globalThis = cCtx;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'basedbot-chart.js'), 'utf8'), cCtx);
    assert.equal(tvHeadChildren.length, 1, 'basedbot-chart.js must inject frameCSS into same-origin TradingView head');
    assert.ok(tvHeadChildren[0].textContent.includes('--tv-color-platform-background:#111114'));
    assert.equal(propStore['paneProperties.background'], '#111114');
    assert.equal(propStore['mainSeriesProperties.candleStyle.upColor'], '#0A9982');
    assert.equal(propStore['mainSeriesProperties.candleStyle.downColor'], '#F33546');
    assert.equal(intervals.size, 1, 'basedbot-chart.js must start timer while visible');

    cCtx.document.hidden = true;
    for (const fn of docListeners.visibilitychange || []) fn();
    assert.equal(intervals.size, 0, 'basedbot-chart.js must pause timer when document.hidden === true');
    cCtx.document.hidden = false;
    for (const fn of docListeners.visibilitychange || []) fn();
    assert.equal(intervals.size, 1, 'basedbot-chart.js must resume timer when tab becomes visible');

    rootEl.dataset.xxyyBasedbotChart = 'native';
    rootObsCb([]);
    assert.equal(tvHeadChildren.length, 0, 'basedbot-chart.js must remove injected style on restore');
    assert.equal(propStore['paneProperties.background'], '#000000', 'basedbot-chart.js must restore original background via applyOverrides');
  }

  // (c) basedbot.js classifier, Alt+X / Alt+Shift+X, OWN_MUT_SEL guard, hidden pause
  {
    const bEnv = createTestDomEnv({ pathname: '/token/solana/So11111111111111111111111111111111111111112', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
    const wrapShadow = el => {
      el.attachShadow = () => {
        const sr = bEnv.makeEl('shadow-root');
        sr.innerHTML = '';
        let _html = '';
        Object.defineProperty(sr, 'innerHTML', {
          get: () => _html,
          set: v => {
            _html = String(v);
            sr.children = [];
            sr.childNodes = [];
            if (_html.includes('id="trigger"')) {
              const tBtn = bEnv.makeEl('button', { id: 'trigger' });
              sr.append(tBtn);
            }
            if (_html.includes('id="close"')) {
              const cBtn = bEnv.makeEl('button', { id: 'close' });
              sr.append(cBtn);
            }
          }
        });
        return sr;
      };
      return el;
    };
    const origCreate = bEnv.doc.createElement;
    bEnv.doc.createElement = tag => wrapShadow(origCreate(tag));
    const docListeners = {};
    bEnv.doc.addEventListener = (ev, fn) => { (docListeners[ev] ||= []).push(fn); };
    const headerRight = bEnv.makeEl('div', { className: 'flex items-center gap-2' });
    const header = bEnv.makeEl('header', { className: 'sticky top-0' }, headerRight);
    const tbl = bEnv.makeEl('table', { className: 'w-full table-fixed' },
      bEnv.makeEl('tbody', {},
        bEnv.makeEl('tr', {}, bEnv.makeEl('td', {}, 'Buy'), bEnv.makeEl('td', {}, '$100')),
        bEnv.makeEl('tr', {}, bEnv.makeEl('td', {}, 'Sell'), bEnv.makeEl('td', {}, '$50'))
      )
    );
    bEnv.bodyEl.append(header, tbl);

    const observers = [];
    const timeouts = [];
    const intervals = new Map();
    let nextIv = 1;
    let modeCalls = [];
    bEnv.ctx.MutationObserver = class {
      constructor(cb) { this.cb = cb; this.targets = []; observers.push(this); }
      observe(target, opts) { this.targets.push({ target, opts }); }
      disconnect() {}
    };
    bEnv.ctx.setTimeout = (fn, ms) => { timeouts.push({ fn, ms }); return timeouts.length; };
    bEnv.ctx.clearTimeout = () => {};
    bEnv.ctx.setInterval = (fn, ms) => { const id = nextIv++; intervals.set(id, { fn, ms }); return id; };
    bEnv.ctx.clearInterval = id => { intervals.delete(id); };
    bEnv.ctx.matchMedia = () => ({ matches: false, addEventListener: () => {} });
    bEnv.ctx.getComputedStyle = () => ({ colorScheme: 'dark', backgroundColor: 'rgb(17, 17, 20)', display: 'flex', position: 'relative', getPropertyValue: () => '' });
    bEnv.ctx.xxBasedbotSidebarSync = () => {};
    bEnv.ctx.xxBasedbotPrefs = {
      parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
      defaults: { forceDark: true, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false },
      mode: v => { modeCalls.push(v); },
      watch: cb => cb('xxyy', 'zh', { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' }, { forceDark: true, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false })
    };

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'basedbot.js'), 'utf8'), bEnv.ctx);
    const { classifyActivityRow } = bEnv.ctx.xxBasedbotHelpers;
    assert.equal(classifyActivityRow(bEnv.makeEl('tr', {}, bEnv.makeEl('td', {}, 'Buy'))), 'buy');
    assert.equal(classifyActivityRow(bEnv.makeEl('tr', {}, bEnv.makeEl('td', {}, '买入'))), 'buy');
    assert.equal(classifyActivityRow(bEnv.makeEl('tr', {}, bEnv.makeEl('td', { className: 'text-buy' }, ''))), 'buy');
    assert.equal(classifyActivityRow(bEnv.makeEl('tr', {}, bEnv.makeEl('td', {}, 'Sell'))), 'sell');
    assert.equal(classifyActivityRow(bEnv.makeEl('tr', {}, bEnv.makeEl('td', {}, '卖出'))), 'sell');
    assert.equal(classifyActivityRow(bEnv.makeEl('tr', {}, bEnv.makeEl('td', { className: 'text-sell' }, ''))), 'sell');
    assert.equal(classifyActivityRow(bEnv.makeEl('tr', {}, bEnv.makeEl('td', {}, 'Transfer'))), '');

    const trs = tbl.querySelectorAll('tr');
    assert.equal(trs[0].getAttribute('data-xxbb-side'), 'buy');
    assert.equal(trs[1].getAttribute('data-xxbb-side'), 'sell');

    // Alt+X opens popover, editable guard ignores Alt+X, Escape closes, Alt+Shift+X toggles mode
    const keyHandlers = docListeners.keydown || [];
    const inputEl = bEnv.makeEl('input');
    for (const fn of keyHandlers) fn({ code: 'KeyX', altKey: true, ctrlKey: false, metaKey: false, shiftKey: false, composedPath: () => [inputEl], preventDefault() {} });
    assert.equal(bEnv.htmlEl.querySelector('[data-xxyy-basedbot-ui="popover"]'), null, 'Alt+X inside input must not open popover');

    let prevented = false;
    for (const fn of keyHandlers) fn({ code: 'KeyX', altKey: true, ctrlKey: false, metaKey: false, shiftKey: false, composedPath: () => [bEnv.bodyEl], preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    const popHost = bEnv.htmlEl.querySelector('[data-xxyy-basedbot-ui="popover"]');
    assert.ok(popHost && popHost.style.display === 'block', 'Alt+X must open BasedBot popover');
    for (const fn of keyHandlers) fn({ key: 'Escape', composedPath: () => [bEnv.bodyEl] });
    assert.equal(popHost.style.display, 'none', 'Escape must close BasedBot popover');
    for (const fn of keyHandlers) fn({ code: 'KeyX', altKey: true, ctrlKey: false, metaKey: false, shiftKey: true, composedPath: () => [bEnv.bodyEl], preventDefault() {} });
    assert.deepEqual(modeCalls, ['native']);

    // OWN_MUT_SEL guard & document.hidden pause
    const rootSubtreeObs = observers.find(o => o.targets.some(t => t.opts?.subtree && t.opts?.childList));
    assert.ok(rootSubtreeObs, 'basedbot.js must register root subtree MutationObserver');
    assert.equal(intervals.size, 1, 'basedbot.js starts chartPollTimer when visible');

    const ownDock = bEnv.makeEl('div', { attrs: { 'data-xxbb-sb-dock': '' } });
    const ownFrame = bEnv.makeEl('iframe', { attrs: { 'data-xxbb-sb-frame': 'monitor' } });
    const pageNode = bEnv.makeEl('div', {}, 'page mutation');
    bEnv.bodyEl.append(ownDock, ownFrame, pageNode);

    timeouts.length = 0;
    rootSubtreeObs.cb([{ type: 'childList', target: bEnv.bodyEl, addedNodes: [ownDock], removedNodes: [] }]);
    rootSubtreeObs.cb([{ type: 'childList', target: ownFrame, addedNodes: [bEnv.makeEl('div')], removedNodes: [] }]);
    assert.equal(timeouts.length, 0, 'basedbot.js must ignore own-dock & own-frame mutations');

    rootSubtreeObs.cb([]);
    assert.equal(timeouts.length, 1, 'basedbot.js must still trigger scan on records = [] mock');
    timeouts.shift().fn();

    bEnv.doc.hidden = true;
    for (const fn of docListeners.visibilitychange || []) fn();
    assert.equal(intervals.size, 0, 'basedbot.js pauses chartPollTimer when document.hidden === true');
    timeouts.length = 0;
    rootSubtreeObs.cb([]);
    assert.equal(timeouts.length, 0, 'basedbot.js skips observer rescans while hidden');
    bEnv.doc.hidden = false;
    for (const fn of docListeners.visibilitychange || []) fn();
    assert.equal(intervals.size, 1, 'basedbot.js resumes chartPollTimer when visible again');
  }
});

// 50. BasedBot Sidebar & Tap: basedbot-tap.js security, basedbot-sidebar.css Option A layout, basedbot-sidebar.js SWR/parsers/SPA/visibility
await checkAsync('BasedBot sidebar & tap: basedbot-tap.js security/stripping, basedbot-sidebar.css Option A layout, and basedbot-sidebar.js VM suite', async () => {
  const tapSrc = fs.readFileSync(path.join(ROOT, 'basedbot-tap.js'), 'utf8');
  assert.equal(/postMessage\([^)]*,\s*['"]\*['"]\s*\)/.test(tapSrc), false, 'basedbot-tap.js must NEVER use wildcard "*" targetOrigin');
  assert.equal(/\bsetRequestHeader\b|\bgetAllResponseHeaders\b|\bgetResponseHeader\b|document\.cookie|\blocalStorage\b/.test(tapSrc), false, 'basedbot-tap.js must never access headers, cookies, or localStorage');

  // (a) basedbot-tap.js runtime interception & query stripping
  const posted = [];
  const winObj = {
    location: { origin: 'https://basedbot.app', href: 'https://basedbot.app/token/solana/abc' },
    fetch: async () => new Response(JSON.stringify({ data: [{ symbol: 'LAVA', address: '0x1', chain: 'elysium', mc: 500000 }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    }),
    XMLHttpRequest: class {
      open() {}
      send() {}
      addEventListener() {}
    },
    postMessage: (msg, origin) => { posted.push({ msg, origin }); }
  };
  winObj.top = winObj;
  const tapCtx = {
    window: winObj,
    fetch: winObj.fetch,
    XMLHttpRequest: winObj.XMLHttpRequest,
    URL,
    URLSearchParams,
    Response,
    globalThis: null
  };
  tapCtx.globalThis = tapCtx;
  vm.runInNewContext(tapSrc, tapCtx);
  assert.equal(winObj.__xxbbTapInstalled, true);
  // Second run must be idempotent
  vm.runInNewContext(tapSrc, tapCtx);

  await tapCtx.fetch('https://api.basedbot.app/api/tokens?chain=solana&signature=secret&token=jwt123&user_id=u9');
  await tapCtx.fetch('https://evil.example/api/tokens?chain=solana');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(posted.length, 1, 'basedbot-tap.js must emit only whitelisted origin/prefix');
  assert.equal(posted[0].origin, 'https://basedbot.app');
  assert.equal(posted[0].msg.__xxbbTap, 1);
  assert.equal(posted[0].msg.search.includes('signature'), false);
  assert.equal(posted[0].msg.search.includes('token='), false);
  assert.equal(posted[0].msg.search.includes('user_id'), false);
  assert.ok(posted[0].msg.search.includes('chain=solana'));

  // (b) basedbot-sidebar.css Option A invariants
  const sbCss = fs.readFileSync(path.join(ROOT, 'basedbot-sidebar.css'), 'utf8');
  assert.ok(sbCss.includes('container-name: xxbb-col'), 'basedbot-sidebar.css must define @container xxbb-col');
  assert.ok(sbCss.includes('min-width: 200px') && sbCss.includes('max-width: 620px'), 'basedbot-sidebar.css must enforce 200..620px width');
  assert.ok(sbCss.includes('--xxbb-surface: #111114'), 'basedbot-sidebar.css must use #111114 surface');
  assert.ok(sbCss.includes('border-radius: 8px') && sbCss.includes('padding: 2px') && sbCss.includes('border-radius: 6px'), 'basedbot-sidebar.css must define 8px/2px/6px concentric tabs-row');

  // (c) basedbot-sidebar.js Option A DOM, dock hostWidth >= 720, SWR quota fallback, tap consumer, sort, SPA nav, visibility
  const sbEnv = createTestDomEnv({ pathname: '/token/solana/So11111111111111111111111111111111111111112', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
  const sbDocListeners = {};
  sbEnv.doc.addEventListener = (ev, fn) => { (sbDocListeners[ev] ||= []).push(fn); };
  const sbIntervals = new Map();
  let sbIv = 1;
  sbEnv.ctx.setInterval = (fn, ms) => { const id = sbIv++; sbIntervals.set(id, { fn, ms }); return id; };
  sbEnv.ctx.clearInterval = id => { sbIntervals.delete(id); };
  sbEnv.ctx.fetch = async url => {
    if (String(url).includes('/api/tokens')) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({
          data: [
            { symbol: 'LAVA', address: '0x111', chain: 'elysium', mc: 450000, pct5m: 12, pct24h: 25, createdAt: Date.now() - 120000 },
            { symbol: 'SOLMEME', address: 'So222', chain: 'solana', mc: 1200000, pct5m: -5, pct24h: 80, createdAt: Date.now() - 60000 }
          ]
        })
      };
    }
    return { ok: false, status: 404, headers: { get: () => 'application/json' }, json: async () => ({}) };
  };
  const dockHost = sbEnv.makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1', clientWidth: 600 }, sbEnv.makeEl('div', { className: 'flex-1' }));
  sbEnv.bodyEl.append(dockHost);

  const colsState = [{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
  sbEnv.ctx.xxBasedbotPrefs = {
    parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
    feeds: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'],
    defaults: { forceDark: false, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false },
    getCols: () => colsState,
    cleanCols: c => c,
    cleanChainFilter: v => v || 'auto',
    cleanTrFilter: v => v || { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' },
    cleanTokSort: v => v || { period: '24h', dir: 'none' },
    clampWidth: w => Math.max(200, Math.min(620, Number(w) || 288)),
    setCols: next => { colsState.splice(0, colsState.length, ...next); },
    addCol: () => {},
    part: () => {}
  };

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'basedbot-sidebar.js'), 'utf8'), sbEnv.ctx);
  const h = sbEnv.ctx.xxBasedbotSidebarHelpers;
  assert.equal(h.WARM_CACHE_KEY, 'xxyy_basedbot_warm_v1');
  assert.equal(h.WARM_CACHE_TTL_MS, 24 * 60 * 60 * 1000);

  // Refuse docking when hostWidth < 720
  assert.equal(h.ensureDock(), false, 'basedbot-sidebar.js must refuse docking when hostWidth < 720');
  dockHost.clientWidth = 1280;
  assert.equal(h.ensureDock(), true, 'basedbot-sidebar.js must dock when hostWidth >= 720');

  sbEnv.doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
  sbEnv.ctx.xxBasedbotSidebarSync(true, 'en', { sidebarCols: colsState, sidebarNewTab: false });
  await new Promise(r => setTimeout(r, 20));

  const dock = sbEnv.doc.querySelector('[data-xxbb-sb-dock]');
  assert.ok(dock && dock.parentElement === dockHost && dockHost.firstElementChild === dock);
  assert.ok(dock.querySelector('.xxbb-chain-btn'), 'Option A header must render .xxbb-chain-btn');
  assert.equal(dock.querySelectorAll('[data-xxbb-sb-act]').length >= 6, true, 'Option A header must render 6 SVG action buttons');
  const trBar = dock.querySelector('.xxbb-trbar');
  assert.ok(dock.querySelector('.xxbb-tr-toggle') && trBar && trBar.hidden === true, 'tr-toggle + collapsed-by-default trbar must exist');

  // Tap consumer origin & source guard
  assert.equal(h.handleBasedbotTapMessage(posted[0].msg, sbEnv.ctx.window, 'https://evil.example'), false, 'Reject cross-origin tap message');
  assert.equal(h.handleBasedbotTapMessage(posted[0].msg, null, 'https://basedbot.app'), true, 'Accept same-origin tap message');

  // Sort, track filter, SPA nav, isOwnMutRecord, hidden pause
  const sorted = h.sortTokenItems([
    { title: 'A', pct24h: '+10%' },
    { title: 'B', pct24h: '+80%' }
  ], { period: '24h', dir: 'desc' });
  assert.equal(sorted[0].title, 'B');
  assert.equal(h.isOwnMutRecord({ target: dock, addedNodes: [], removedNodes: [] }), true);
  assert.equal(h.isOwnMutRecord({ target: sbEnv.bodyEl, addedNodes: [sbEnv.makeEl('div')], removedNodes: [] }), false);
  assert.equal(h.triggerBasedbotSpaNav('/token/solana/So111'), true);
  assert.equal(sbEnv.doc.documentElement.getAttribute('data-xxbb-spa-nav'), '/token/solana/So111');

  sbEnv.doc.hidden = true;
  for (const fn of sbDocListeners.visibilitychange || []) fn();
  assert.equal(sbIntervals.size, 0, 'basedbot-sidebar.js pauses timers when document.hidden === true');
});

// 51. Ave.ai Core: ave-prefs.js (0ms hydration + isolation), ave-chart.js (blob TV iframe + origin/round-trip/hidden), ave.js (classifier + Alt+X + OWN_MUT_SEL + hidden)
await checkAsync('Ave.ai core: ave-prefs.js 0ms hydration/dedupe, ave-chart.js blob iframe/origin/round-trip, and ave.js classifier/Alt+X/OWN_MUT_SEL', async () => {
  // (a) ave-prefs.js 0ms localStorage hydration + delayed storage dedupe + isolation
  const avStore = { mode: 'gmgn', debot_mode: 'native', basedbot_mode: 'native', ave_mode: 'xxyy', language: 'zh' };
  const avListeners = [];
  const avLsMap = new Map();
  avLsMap.set('xxyy_ave_prefs_v1', JSON.stringify({ ave_mode: 'xxyy', language: 'zh', ave_surface: 'xxyy' }));
  avLsMap.set('xxyy_ave_sidebar_cols_v1', JSON.stringify({
    v: 1,
    t: 2000,
    cols: [{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'monitor', collapsed: false, width: 340, xSub: 'all', cfg: false }]
  }));
  const avLs = {
    getItem: k => (avLsMap.has(k) ? avLsMap.get(k) : null),
    setItem: (k, v) => { avLsMap.set(k, String(v)); }
  };
  let resolveDelayedAv;
  const delayedAvPromise = new Promise(r => { resolveDelayedAv = r; });
  const avPrefsCtx = {
    navigator: { language: 'zh-CN' },
    localStorage: avLs,
    chrome: {
      storage: {
        local: {
          get: keys => delayedAvPromise.then(all => {
            const out = {};
            for (const k of keys) if (k in all) out[k] = structuredClone(all[k]);
            return out;
          }),
          async set(obj) {
            const ch = {};
            for (const [k, v] of Object.entries(obj)) {
              ch[k] = { oldValue: avStore[k], newValue: structuredClone(v) };
              avStore[k] = structuredClone(v);
            }
            for (const l of avListeners) l(ch, 'local');
          }
        },
        onChanged: {
          addListener: fn => avListeners.push(fn),
          removeListener: fn => {
            const i = avListeners.indexOf(fn);
            if (i >= 0) avListeners.splice(i, 1);
          }
        }
      }
    },
    globalThis: null
  };
  avPrefsCtx.globalThis = avPrefsCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave-prefs.js'), 'utf8'), avPrefsCtx);
  const ap = avPrefsCtx.xxAvePrefs;
  let avSnap = null;
  let avEmits = 0;
  const avWatchPromise = ap.watch((mode, lang, parts, opts) => {
    avEmits++;
    avSnap = { mode, lang, parts, opts };
  });
  assert.equal(avEmits, 1, 'ave-prefs.js watch() must emit synchronously at 0ms from localStorage');
  assert.equal(avSnap.opts.sidebarCols[0].width, 340);

  resolveDelayedAv({
    ave_mode: 'xxyy',
    language: 'zh',
    ave_surface: 'xxyy',
    ave_sidebarCols: [{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'monitor', collapsed: false, width: 340, xSub: 'all', cfg: false }],
    ave_sidebarColsTs: 2000
  });
  await avWatchPromise;
  assert.equal(avEmits, 1, 'ave-prefs.js must deduplicate identical delayed chrome.storage.local hydration');

  await ap.addCol();
  assert.equal(avSnap.opts.sidebarCols.length, 2);
  await ap.setCols([{ id: 'c1', tabs: ['monitor'], width: 100 }, { id: 'c2', tabs: ['track'], width: 900 }]);
  assert.equal(avSnap.opts.sidebarCols[0].width, 200);
  assert.equal(avSnap.opts.sidebarCols[1].width, 620);
  await ap.mode('native');
  assert.equal(avStore.ave_mode, 'native');
  assert.equal(avStore.mode, 'gmgn');
  assert.equal(avStore.debot_mode, 'native');
  assert.equal(avStore.basedbot_mode, 'native');
  await ap.reset();
  assert.equal(avSnap.mode, 'xxyy');
  assert.equal(avSnap.opts.sidebarCols.length, 1);

  // (b) ave-chart.js top-frame *.ave.ai guard, blob:https://ave.ai/ iframe & blob:null rejection, applyOverrides restore, hidden pause
  function runAveChartGuard({ hostname, isTop }) {
    let observed = 0, listeners = 0;
    const win = { addEventListener: () => { listeners++; } };
    const c = {
      window: win,
      top: isTop ? win : { other: true },
      location: { hostname, origin: `https://${hostname}`, href: `https://${hostname}/token/So111-solana` },
      document: {
        documentElement: { dataset: {}, removeAttribute: () => {}, setAttribute: () => {} },
        visibilityState: 'visible',
        hidden: false,
        querySelectorAll: () => []
      },
      MutationObserver: class { observe() { observed++; } disconnect() {} },
      setInterval: () => 1,
      clearInterval: () => {},
      URL,
      globalThis: null
    };
    c.globalThis = c;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave-chart.js'), 'utf8'), c);
    return { observed, listeners };
  }
  assert.deepEqual(runAveChartGuard({ hostname: 'ave.ai', isTop: false }), { observed: 0, listeners: 0 });
  assert.deepEqual(runAveChartGuard({ hostname: 'basedbot.app', isTop: true }), { observed: 0, listeners: 0 });
  assert.ok(runAveChartGuard({ hostname: 'ave.ai', isTop: true }).observed === 1);

  {
    const tvHead = [];
    const blobNullHead = [];
    const propStore = {
      'paneProperties.background': '#050505',
      'paneProperties.backgroundType': 'solid',
      'paneProperties.vertGridProperties.color': '#101010',
      'paneProperties.horzGridProperties.color': '#101010',
      'paneProperties.crossHairProperties.color': '#202020',
      'scalesProperties.fontSize': 12,
      'scalesProperties.lineColor': '#202020',
      'scalesProperties.textColor': '#999999',
      'mainSeriesProperties.candleStyle.upColor': '#00ff00',
      'mainSeriesProperties.candleStyle.downColor': '#ff0000',
      'mainSeriesProperties.candleStyle.borderUpColor': '#00ff00',
      'mainSeriesProperties.candleStyle.borderDownColor': '#ff0000',
      'mainSeriesProperties.candleStyle.wickUpColor': '#00ff00',
      'mainSeriesProperties.candleStyle.wickDownColor': '#ff0000'
    };
    const mkProp = k => ({ value: () => propStore[k] });
    const propTree = {
      paneProperties: {
        background: mkProp('paneProperties.background'),
        backgroundType: mkProp('paneProperties.backgroundType'),
        vertGridProperties: { color: mkProp('paneProperties.vertGridProperties.color') },
        horzGridProperties: { color: mkProp('paneProperties.horzGridProperties.color') },
        crossHairProperties: { color: mkProp('paneProperties.crossHairProperties.color') }
      },
      scalesProperties: {
        fontSize: mkProp('scalesProperties.fontSize'),
        lineColor: mkProp('scalesProperties.lineColor'),
        textColor: mkProp('scalesProperties.textColor')
      },
      mainSeriesProperties: {
        candleStyle: {
          upColor: mkProp('mainSeriesProperties.candleStyle.upColor'),
          downColor: mkProp('mainSeriesProperties.candleStyle.downColor'),
          borderUpColor: mkProp('mainSeriesProperties.candleStyle.borderUpColor'),
          borderDownColor: mkProp('mainSeriesProperties.candleStyle.borderDownColor'),
          wickUpColor: mkProp('mainSeriesProperties.candleStyle.wickUpColor'),
          wickDownColor: mkProp('mainSeriesProperties.candleStyle.wickDownColor')
        }
      }
    };
    const tvApi = {
      properties: () => propTree,
      applyOverrides: obj => { for (const [k, v] of Object.entries(obj)) propStore[k] = v; },
      getSeries: () => ({ chartStyleProperties: () => ({ upColor: propStore['mainSeriesProperties.candleStyle.upColor'], downColor: propStore['mainSeriesProperties.candleStyle.downColor'], borderUpColor: propStore['mainSeriesProperties.candleStyle.borderUpColor'], borderDownColor: propStore['mainSeriesProperties.candleStyle.borderDownColor'], wickUpColor: propStore['mainSeriesProperties.candleStyle.wickUpColor'], wickDownColor: propStore['mainSeriesProperties.candleStyle.wickDownColor'] }) })
    };
    const mkTvFrame = (id, src, headArr) => ({
      isConnected: true,
      attrs: { id, title: 'Financial Chart', src },
      getAttribute: k => (k === 'id' ? id : k === 'title' ? 'Financial Chart' : k === 'src' ? src : null),
      setAttribute: () => {},
      removeAttribute: () => {},
      contentDocument: {
        head: { append: n => headArr.push(n) },
        createElement: () => ({ dataset: {}, textContent: '', remove() { const idx = headArr.indexOf(this); if (idx >= 0) headArr.splice(idx, 1); } })
      },
      contentWindow: { tradingViewApi: { activeChart: () => tvApi } }
    });
    const validFrame = mkTvFrame('tradingview_1', 'blob:https://ave.ai/chart-blob-id', tvHead);
    const nullFrame = mkTvFrame('tradingview_2', 'blob:null/opaque', blobNullHead);
    const docListeners = {};
    const intervals = new Map();
    let nextIv = 1;
    let rootObsCb = null;
    const rootEl = {
      dataset: { xxyyAveChart: 'xxyy' },
      getAttribute: () => rootEl.dataset.xxyyAveChart,
      setAttribute: () => {},
      removeAttribute: () => {},
      addEventListener: () => {}
    };
    const aWin = { addEventListener: () => {}, history: { pushState: () => {} }, dispatchEvent: () => {} };
    const aCtx = {
      window: aWin,
      top: aWin,
      location: { hostname: 'ave.ai', origin: 'https://ave.ai', pathname: '/token/So111-solana', search: '', hash: '', href: 'https://ave.ai/token/So111-solana' },
      document: {
        documentElement: rootEl,
        hidden: false,
        visibilityState: 'visible',
        addEventListener: (ev, fn) => { (docListeners[ev] ||= []).push(fn); },
        querySelectorAll: sel => (sel.includes('tradingview') ? [validFrame, nullFrame] : [])
      },
      MutationObserver: class { constructor(cb) { rootObsCb = cb; } observe() {} disconnect() {} },
      setInterval: (fn, ms) => { const id = nextIv++; intervals.set(id, { fn, ms }); return id; },
      clearInterval: id => { intervals.delete(id); },
      setTimeout,
      clearTimeout,
      URL,
      globalThis: null
    };
    aCtx.globalThis = aCtx;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave-chart.js'), 'utf8'), aCtx);
    assert.equal(tvHead.length, 1, 'ave-chart.js must inject style into blob:https://ave.ai/ iframe');
    assert.equal(blobNullHead.length, 0, 'ave-chart.js must reject blob:null iframe');
    assert.equal(propStore['paneProperties.background'], '#111114');
    assert.equal(intervals.size, 1);

    aCtx.document.hidden = true;
    for (const fn of docListeners.visibilitychange || []) fn();
    assert.equal(intervals.size, 0, 'ave-chart.js pauses timer when hidden');
    aCtx.document.hidden = false;
    for (const fn of docListeners.visibilitychange || []) fn();
    assert.equal(intervals.size, 1);

    rootEl.dataset.xxyyAveChart = 'native';
    rootObsCb([]);
    assert.equal(tvHead.length, 0);
    assert.equal(propStore['paneProperties.background'], '#050505', 'ave-chart.js must restore original background');
  }

  // (c) ave.js .el-table-v2__row classifier, Alt+X / Alt+Shift+X, OWN_MUT_SEL guard, hidden pause
  {
    const aEnv = createTestDomEnv({ pathname: '/token/So111-solana', origin: 'https://ave.ai', hostname: 'ave.ai' });
    const wrapShadow = el => {
      el.attachShadow = () => {
        const sr = aEnv.makeEl('shadow-root');
        let _html = '';
        Object.defineProperty(sr, 'innerHTML', {
          get: () => _html,
          set: v => {
            _html = String(v);
            sr.children = [];
            sr.childNodes = [];
            if (_html.includes('id="trigger"')) sr.append(aEnv.makeEl('button', { id: 'trigger' }));
            if (_html.includes('id="close"')) sr.append(aEnv.makeEl('button', { id: 'close' }));
          }
        });
        return sr;
      };
      return el;
    };
    const origCreate = aEnv.doc.createElement;
    aEnv.doc.createElement = tag => wrapShadow(origCreate(tag));
    const docListeners = {};
    aEnv.doc.addEventListener = (ev, fn) => { (docListeners[ev] ||= []).push(fn); };
    const hdRight = aEnv.makeEl('div', { className: 'ave-hd-right' });
    const header = aEnv.makeEl('header', {}, hdRight);
    const v2Buy = aEnv.makeEl('div', { className: 'el-table-v2__row' }, aEnv.makeEl('div', { className: 'el-table-v2__row-cell' }, '买入'));
    const v2Sell = aEnv.makeEl('div', { className: 'el-table-v2__row' }, aEnv.makeEl('div', { className: 'el-table-v2__row-cell' }, '卖出'));
    aEnv.bodyEl.append(header, aEnv.makeEl('div', { className: 'ave-table-on-page' }, v2Buy, v2Sell));

    const observers = [];
    const timeouts = [];
    const intervals = new Map();
    let nextIv = 1;
    let modeCalls = [];
    aEnv.ctx.MutationObserver = class {
      constructor(cb) { this.cb = cb; this.targets = []; observers.push(this); }
      observe(target, opts) { this.targets.push({ target, opts }); }
      disconnect() {}
    };
    aEnv.ctx.setTimeout = (fn, ms) => { timeouts.push({ fn, ms }); return timeouts.length; };
    aEnv.ctx.clearTimeout = () => {};
    aEnv.ctx.setInterval = (fn, ms) => { const id = nextIv++; intervals.set(id, { fn, ms }); return id; };
    aEnv.ctx.clearInterval = id => { intervals.delete(id); };
    aEnv.ctx.matchMedia = () => ({ matches: false, addEventListener: () => {} });
    aEnv.ctx.getComputedStyle = () => ({ colorScheme: 'dark', backgroundColor: 'rgb(17, 17, 20)', display: 'flex', position: 'relative', getPropertyValue: () => '' });
    aEnv.ctx.xxAveSidebarSync = () => {};
    aEnv.ctx.xxAvePrefs = {
      parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
      defaults: { forceDark: true, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false },
      mode: v => { modeCalls.push(v); },
      watch: cb => cb('xxyy', 'zh', { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' }, { forceDark: true, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false })
    };

    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave.js'), 'utf8'), aEnv.ctx);
    const { classifyActivityRow } = aEnv.ctx.xxAveHelpers;
    assert.equal(classifyActivityRow(v2Buy), 'buy');
    assert.equal(classifyActivityRow(v2Sell), 'sell');
    assert.equal(classifyActivityRow(aEnv.makeEl('div', { className: 'el-table-v2__row' }, aEnv.makeEl('div', { className: 'el-table-v2__row-cell text-rise' }, ''))), 'buy');
    assert.equal(classifyActivityRow(aEnv.makeEl('div', { className: 'el-table-v2__row' }, aEnv.makeEl('div', { className: 'el-table-v2__row-cell text-fall' }, ''))), 'sell');
    assert.equal(v2Buy.getAttribute('data-xxav-side'), 'buy');
    assert.equal(v2Sell.getAttribute('data-xxav-side'), 'sell');

    const keyHandlers = docListeners.keydown || [];
    const inputEl = aEnv.makeEl('textarea');
    for (const fn of keyHandlers) fn({ code: 'KeyX', altKey: true, ctrlKey: false, metaKey: false, shiftKey: false, composedPath: () => [inputEl], preventDefault() {} });
    assert.equal(aEnv.doc.querySelector('[data-xxyy-ave-popover-host]'), null, 'Alt+X inside textarea must not open popover');

    for (const fn of keyHandlers) fn({ code: 'KeyX', altKey: true, ctrlKey: false, metaKey: false, shiftKey: false, composedPath: () => [aEnv.bodyEl], preventDefault() {} });
    const popHost = aEnv.htmlEl.querySelector('[data-xxyy-ave-popover-host]');
    assert.ok(popHost && popHost.style.display === 'block', 'Alt+X must open Ave popover');
    for (const fn of keyHandlers) fn({ key: 'Escape', composedPath: () => [aEnv.bodyEl] });
    assert.equal(popHost.style.display, 'none', 'Escape must close Ave popover');
    for (const fn of keyHandlers) fn({ code: 'KeyX', altKey: true, ctrlKey: false, metaKey: false, shiftKey: true, composedPath: () => [aEnv.bodyEl], preventDefault() {} });
    assert.deepEqual(modeCalls, ['native']);

    const rootSubtreeObs = observers.find(o => o.targets.some(t => t.opts?.subtree && t.opts?.childList));
    assert.ok(rootSubtreeObs);
    assert.equal(intervals.size, 1);

    const ownDock = aEnv.makeEl('div', { attrs: { 'data-xxav-sb-dock': '' } });
    const ownFrame = aEnv.makeEl('iframe', { attrs: { 'data-xxav-sb-frame': 'monitor' } });
    aEnv.bodyEl.append(ownDock, ownFrame);

    timeouts.length = 0;
    rootSubtreeObs.cb([{ type: 'childList', target: aEnv.bodyEl, addedNodes: [ownDock], removedNodes: [] }]);
    rootSubtreeObs.cb([{ type: 'childList', target: ownFrame, addedNodes: [aEnv.makeEl('div')], removedNodes: [] }]);
    assert.equal(timeouts.length, 0, 'ave.js must ignore own-dock & own-frame mutations');

    rootSubtreeObs.cb([]);
    assert.equal(timeouts.length, 1, 'ave.js must trigger scan on records = [] mock');
    timeouts.shift().fn();

    aEnv.doc.hidden = true;
    for (const fn of docListeners.visibilitychange || []) fn();
    assert.equal(intervals.size, 0, 'ave.js pauses chartPollTimer when hidden');
    timeouts.length = 0;
    rootSubtreeObs.cb([]);
    assert.equal(timeouts.length, 0, 'ave.js skips observer rescans while hidden');
    aEnv.doc.hidden = false;
    for (const fn of docListeners.visibilitychange || []) fn();
    assert.equal(intervals.size, 1);
  }
});

// 52. Ave.ai Sidebar & ccwlsc.com Tap: ave-tap.js security, ave-sidebar.css Option A layout, ave-sidebar.js SWR/parsers/SPA/visibility
await checkAsync('Ave.ai sidebar & ccwlsc.com tap: ave-tap.js security/10001-skip, ave-sidebar.css Option A layout, and ave-sidebar.js VM suite', async () => {
  const tapSrc = fs.readFileSync(path.join(ROOT, 'ave-tap.js'), 'utf8');
  assert.equal(/postMessage\([^)]*,\s*['"]\*['"]\s*\)/.test(tapSrc), false, 'ave-tap.js must NEVER use wildcard "*" targetOrigin');
  assert.equal(/\bsetRequestHeader\b|\bgetAllResponseHeaders\b|\bgetResponseHeader\b|document\.cookie|\blocalStorage\b/.test(tapSrc), false, 'ave-tap.js must never access headers, cookies, or localStorage');

  // (a) ave-tap.js ccwlsc.com interception, { status: 10001 } skip, query stripping
  const posted = [];
  const winObj = {
    location: { origin: 'https://ave.ai', href: 'https://ave.ai/token/So111-solana' },
    fetch: async url => {
      if (String(url).includes('fail=1')) {
        return new Response(JSON.stringify({ status: 10001, msg: 'authorization failure' }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response(JSON.stringify({ status: 1, data: { list: [{ symbol: 'AVEBONK', token: 'So111', chain: 'solana', market_cap: 750000 }] } }), { status: 200, headers: { 'content-type': 'application/json' } });
    },
    XMLHttpRequest: class { open() {} send() {} addEventListener() {} },
    postMessage: (msg, origin) => { posted.push({ msg, origin }); }
  };
  winObj.top = winObj;
  const tapCtx = {
    window: winObj,
    fetch: winObj.fetch,
    XMLHttpRequest: winObj.XMLHttpRequest,
    URL,
    URLSearchParams,
    Response,
    globalThis: null
  };
  tapCtx.globalThis = tapCtx;
  vm.runInNewContext(tapSrc, tapCtx);
  assert.equal(winObj.__xxavTapInstalled, true);

  await tapCtx.fetch('https://ccwlsc.com/v2api/token/v1/hot?chain=solana&self_address=0xabc&ave_token=secret');
  await tapCtx.fetch('https://ccwlsc.com/v2api/signals/v2/timeline?fail=1');
  await tapCtx.fetch('https://evil.example/v2api/token/v1/hot');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(posted.length, 1, 'ave-tap.js must forward valid ccwlsc.com response and skip status 10001 & unknown origins');
  assert.equal(posted[0].origin, 'https://ave.ai');
  assert.equal(posted[0].msg.__xxavTap, 1);
  assert.equal(posted[0].msg.search.includes('self_address'), false);
  assert.equal(posted[0].msg.search.includes('ave_token'), false);
  assert.ok(posted[0].msg.search.includes('chain=solana'));

  // (b) ave-sidebar.css Option A invariants
  const sbCss = fs.readFileSync(path.join(ROOT, 'ave-sidebar.css'), 'utf8');
  assert.ok(sbCss.includes('container-name: xxav-col'), 'ave-sidebar.css must define @container xxav-col');
  assert.ok(sbCss.includes('min-width: 200px') && sbCss.includes('max-width: 620px'), 'ave-sidebar.css must enforce 200..620px width');
  assert.ok(sbCss.includes('--xxav-surface: #111114'), 'ave-sidebar.css must use #111114 surface');
  assert.ok(sbCss.includes('border-radius: 8px') && sbCss.includes('padding: 2px') && sbCss.includes('border-radius: 6px'), 'ave-sidebar.css must define 8px/2px/6px concentric tabs-row');

  // (c) ave-sidebar.js Option A DOM, dock host, SWR quota fallback, tap consumer, sort, SPA nav, visibility
  const avEnv = createTestDomEnv({ pathname: '/token/So111-solana', origin: 'https://ave.ai', hostname: 'ave.ai' });
  avEnv.doc.createElementNS = (_ns, tag) => avEnv.makeEl(tag);
  const avDocListeners = {};
  avEnv.doc.addEventListener = (ev, fn) => { (avDocListeners[ev] ||= []).push(fn); };
  const avIntervals = new Map();
  let avIv = 1;
  avEnv.ctx.setInterval = (fn, ms) => { const id = avIv++; avIntervals.set(id, { fn, ms }); return id; };
  avEnv.ctx.clearInterval = id => { avIntervals.delete(id); };
  avEnv.ctx.fetch = async () => ({ ok: false, status: 404, headers: { get: () => 'application/json' }, json: async () => ({}) });

  const flexAnchor = avEnv.makeEl('div', { className: 'flex-1 min-w-0' });
  const aveHost = avEnv.makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1280 }, flexAnchor);
  const mainEl = avEnv.makeEl('main', { clientWidth: 1280 }, aveHost);
  avEnv.bodyEl.append(mainEl);

  const colsState = [{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
  avEnv.ctx.xxAvePrefs = {
    parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
    feeds: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'],
    defaults: { forceDark: false, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false },
    getCols: () => colsState,
    cleanCols: c => c,
    cleanChainFilter: v => v || 'auto',
    cleanTrFilter: v => v || { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' },
    cleanTokSort: v => v || { period: '24h', dir: 'none' },
    clampWidth: w => Math.max(200, Math.min(620, Number(w) || 288)),
    setCols: next => { colsState.splice(0, colsState.length, ...next); },
    addCol: () => {},
    part: () => {}
  };

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave-sidebar.js'), 'utf8'), avEnv.ctx);
  const ah = avEnv.ctx.xxAveSidebarHelpers;
  assert.equal(ah.WARM_CACHE_KEY, 'xxyy_ave_warm_v1');
  assert.equal(ah.WARM_CACHE_TTL_MS, 24 * 60 * 60 * 1000);
  assert.equal(ah.findDockHost(), aveHost);

  avEnv.doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
  avEnv.ctx.xxAveSidebarSync(true, 'en', { sidebarCols: colsState, sidebarNewTab: false });
  await new Promise(r => setTimeout(r, 20));

  const dock = avEnv.doc.querySelector('[data-xxav-sb-dock]');
  assert.ok(dock && dock.parentElement === aveHost && dock.nextElementSibling === flexAnchor, 'ave-sidebar.js must dock before div.flex-1.min-w-0');
  assert.ok(dock.querySelector('.xxav-chain-btn'), 'Option A header must render .xxav-chain-btn');
  assert.equal(dock.querySelectorAll('[data-xxav-sb-act]').length >= 6, true, 'Option A header must render 6 SVG action buttons');
  const trBar = dock.querySelector('.xxav-trbar');
  assert.ok(dock.querySelector('.xxav-tr-toggle') && trBar && trBar.hidden === true, 'tr-toggle + collapsed-by-default trbar must exist');

  // Tap consumer origin guard, 10001 skip, multi-shape payload parsing
  ah.handleTapMessage({ origin: 'https://evil.example', source: avEnv.ctx.window, data: posted[0].msg });
  assert.equal(ah.getCache('solana', 'trending'), null, 'ave-sidebar.js must reject cross-origin tap message');
  ah.handleTapMessage({ origin: '', source: avEnv.ctx.window, data: posted[0].msg });
  assert.equal(ah.getCache('solana', 'trending'), null, 'ave-sidebar.js must reject empty-origin tap message');
  ah.handleTapMessage({ origin: 'https://ave.ai', source: avEnv.ctx.window, data: posted[0].msg });
  assert.equal(ah.getCache('solana', 'trending')?.length, 1, 'ave-sidebar.js must parse and cache same-origin tap payload');
  assert.equal(ah.parseAveTokenPayload([{ symbol: 'RAW', token: '0x222', chain: 'bsc', market_cap: 120000 }], 'bsc').length, 1);

  const sorted = ah.sortTokenItems([{ title: 'A', pct24h: '+5%' }, { title: 'B', pct24h: '+50%' }], { period: '24h', dir: 'desc' });
  assert.equal(sorted[0].title, 'B');
  assert.equal(ah.triggerAveSpaNav('/token/So111-solana'), true);
  assert.equal(avEnv.doc.documentElement.getAttribute('data-xxav-spa-nav'), '/token/So111-solana');
  assert.equal(ah.isOwnMutRecord({ target: dock, addedNodes: [], removedNodes: [] }), true);
  assert.equal(ah.isOwnMutRecord({ target: avEnv.bodyEl, addedNodes: [avEnv.makeEl('div')], removedNodes: [] }), false);

  avEnv.doc.hidden = true;
  for (const fn of avDocListeners.visibilitychange || []) fn();
  assert.equal(avIntervals.size, 0, 'ave-sidebar.js pauses timers when document.hidden === true');
});

// 53. Parity & Bug-Fix Regressions across BasedBot, Ave.ai, and 4-site Popup Auto-Selection
await checkAsync('Parity audit regressions: 6-col/8-col row classifiers, non-token horizontal docking, metadata enrichment, feeder lifecycles, scroll append & popup auto-select', async () => {
  // (a) Real 6-col BasedBot row + 8-col Ave row classifiers & basedbot.css column targets
  const bbCss = fs.readFileSync(path.join(ROOT, 'basedbot.css'), 'utf8');
  assert.equal(bbCss.includes('tr[data-xxbb-side="buy"] td:nth-child(1)'), false, 'basedbot.css must not tint Time col 1');
  assert.ok(bbCss.includes('tr[data-xxbb-side="buy"] td:nth-child(2)'), 'basedbot.css must target Type col 2');
  assert.ok(bbCss.includes('tr[data-xxbb-side="buy"] td:nth-child(5)'), 'basedbot.css must target Total USD col 5');

  const bbClsEnv = createTestDomEnv({ pathname: '/token/elysium/0x49c', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
  bbClsEnv.ctx.location = { hostname: 'localhost', pathname: '/' };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'basedbot.js'), 'utf8'), bbClsEnv.ctx);
  const { classifyActivityRow: classifyBb } = bbClsEnv.ctx.xxBasedbotHelpers;
  const bbBuy6 = bbClsEnv.makeEl(
    'tr',
    {},
    bbClsEnv.makeEl('td', {}, bbClsEnv.makeEl('a', {}, '1m')),
    bbClsEnv.makeEl('td', {}, bbClsEnv.makeEl('span', { className: 'text-[var(--buy)]' }, '买入')),
    bbClsEnv.makeEl('td', {}, '$5.8M'),
    bbClsEnv.makeEl('td', {}, '1.03K'),
    bbClsEnv.makeEl('td', {}, '$6'),
    bbClsEnv.makeEl('td', {}, '0x2460...63e4')
  );
  const bbSell6 = bbClsEnv.makeEl(
    'tr',
    {},
    bbClsEnv.makeEl('td', {}, bbClsEnv.makeEl('a', {}, '2m')),
    bbClsEnv.makeEl('td', {}, bbClsEnv.makeEl('span', { className: 'text-[var(--sell)]' }, '卖出')),
    bbClsEnv.makeEl('td', {}, '$5.8M'),
    bbClsEnv.makeEl('td', {}, '500'),
    bbClsEnv.makeEl('td', {}, '$3'),
    bbClsEnv.makeEl('td', {}, '0x2460...63e4')
  );
  assert.equal(classifyBb(bbBuy6), 'buy', 'BasedBot 6-col row must classify buy on td[1]');
  assert.equal(classifyBb(bbSell6), 'sell', 'BasedBot 6-col row must classify sell on td[1]');

  const avClsEnv = createTestDomEnv({ pathname: '/token/So111-solana', origin: 'https://ave.ai', hostname: 'ave.ai' });
  avClsEnv.ctx.location = { hostname: 'localhost', pathname: '/' };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave.js'), 'utf8'), avClsEnv.ctx);
  const { classifyActivityRow: classifyAv } = avClsEnv.ctx.xxAveHelpers;
  const avBuy8 = avClsEnv.makeEl(
    'div',
    { className: 'el-table-v2__row' },
    avClsEnv.makeEl('div', { className: 'el-table-v2__row-cell' }, '1s'),
    avClsEnv.makeEl('div', { className: 'el-table-v2__row-cell color-[--rise-one]' }, '买入'),
    avClsEnv.makeEl('div', { className: 'el-table-v2__row-cell' }, '$352K'),
    avClsEnv.makeEl('div', { className: 'el-table-v2__row-cell' }, '1.2K'),
    avClsEnv.makeEl('div', { className: 'el-table-v2__row-cell' }, '$420'),
    avClsEnv.makeEl('div', { className: 'el-table-v2__row-cell' }, '*ecaoT2'),
    avClsEnv.makeEl('div', { className: 'el-table-v2__row-cell' }, '6.33'),
    avClsEnv.makeEl('div', { className: 'el-table-v2__row-cell' }, 'Raydium')
  );
  assert.equal(classifyAv(avBuy8), 'buy', 'Ave.ai 8-col row must classify buy on cell[1]');

  // (b) BasedBot /base grid workspace docking + metadata/metrics enrichment + unauth Hot quick-switch + scroll pagination
  const bbListEnv = createTestDomEnv({ pathname: '/base', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
  const bbGrid = bbListEnv.makeEl('div', { className: 'relative grid flex-1 min-h-0', clientWidth: 1280 });
  const bbVertCol = bbListEnv.makeEl('div', { className: 'flex flex-col flex-1' }, bbListEnv.makeEl('div', {}, 'Discover feed'));
  bbGrid.append(bbVertCol);
  const hdrConnect = bbListEnv.makeEl('header', {}, bbListEnv.makeEl('button', {}, '连接'));
  bbListEnv.bodyEl.append(hdrConnect, bbGrid);

  let bbCols = [{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
  bbListEnv.ctx.xxBasedbotPrefs = {
    parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
    feeds: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'],
    defaults: { forceDark: false, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false },
    getCols: () => bbCols,
    cleanCols: c => c,
    cleanChainFilter: v => v || 'auto',
    cleanTrFilter: v => v || { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' },
    cleanTokSort: v => v || { period: '24h', dir: 'none' },
    clampWidth: w => Math.max(200, Math.min(620, Number(w) || 288)),
    setCols: next => { bbCols = next; },
    addCol: () => {},
    part: () => {}
  };
  bbListEnv.ctx.fetch = async url => {
    const u = String(url);
    const isPage2 = u.includes('page=2');
    const data = isPage2
      ? Array.from({ length: 12 }, (_, i) => ({ symbol: 'P2_' + i, address: '0xp2_' + i, chain: 'base', mc: 250000 + i * 1000 }))
      : [{ address: '0xbase111', chain: 'base' }];
    return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({ data }) };
  };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'basedbot-sidebar.js'), 'utf8'), bbListEnv.ctx);
  const bh = bbListEnv.ctx.xxBasedbotSidebarHelpers;
  bbListEnv.doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
  bbListEnv.ctx.xxBasedbotSidebarSync(true, 'zh', { sidebarCols: bbCols, sidebarNewTab: false });
  await new Promise(r => setTimeout(r, 30));

  const bbDock = bbListEnv.doc.querySelector('[data-xxbb-sb-dock]');
  assert.ok(bbDock && bbDock.parentElement === bbGrid, 'BasedBot /base must dock on grid, never inside vertical flex-col child');
  assert.equal(bbGrid.getAttribute('data-xxbb-grid-host'), 'true');

  // Verify prewarmed trending cache was enriched cleanly by metadata + metrics batch object maps without overwriting
  assert.equal(bh.getCache('base', 'trending')?.length, 1);
  assert.equal(bh.handleBasedbotTapMessage({
    __xxbbTap: 1, v: 1, status: 200, path: '/api/tokens/metadata', search: '?chain=8453',
    body: { data: { '0xbase111': { symbol: 'BASEGEM', chain: 'base', logo: 'https://basedbot.app/gem.png' } } }
  }, null, 'https://basedbot.app'), true);
  assert.equal(bh.handleBasedbotTapMessage({
    __xxbbTap: 1, v: 1, status: 200, path: '/api/tokens/metrics/batch', search: '?chain=8453',
    body: { data: { '0xbase111': { marketCap: 910000, priceChange24h: 42.5 } } }
  }, null, 'https://basedbot.app'), true);
  const enrichedTrending = bh.getCache('base', 'trending');
  assert.equal(enrichedTrending?.length, 1);
  assert.equal(enrichedTrending[0].title, 'BASEGEM');
  assert.equal(enrichedTrending[0].mc, '$910K');
  assert.equal(enrichedTrending[0].pct24h, '+42.5%');

  // Unauthenticated monitor empty state must offer quick-switch-to-Hot button
  const quickHotBtn = bbDock.querySelector('.xxbb-sb-empty-btn');
  assert.ok(quickHotBtn, 'Unauth BasedBot empty state must render quick-switch button to Hot');
  quickHotBtn.click();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(bbCols[0].active, 'trending', 'Clicking quick-switch button activates Hot tab immediately');

  // Bottom scroll loadMore on trending fetches & appends page=2
  const bbListEl = bbDock.querySelector('[data-xxbb-sb-part="list"]');
  Object.defineProperty(bbListEl, 'scrollHeight', { value: 1200, configurable: true });
  Object.defineProperty(bbListEl, 'clientHeight', { value: 400, configurable: true });
  bbListEl.scrollTop = 760;
  bbListEl.dispatchEvent({ type: 'scroll' });
  await new Promise(r => setTimeout(r, 30));
  assert.equal(bh.getCache('base', 'trending')?.length, 13, 'Scrolling trending list bottom must append page=2 tokens');

  // (c) Ave /markets skipping flex-col + feeder frame mounting/cleanup + pageNO=2 append
  const avListEnv = createTestDomEnv({ pathname: '/markets', origin: 'https://ave.ai', hostname: 'ave.ai' });
  avListEnv.doc.createElementNS = (_ns, tag) => avListEnv.makeEl(tag);
  const avDocListeners = {};
  avListEnv.doc.addEventListener = (ev, fn) => { (avDocListeners[ev] ||= []).push(fn); };
  const avMain = avListEnv.makeEl('main', { className: 'relative flex flex-1 min-h-0 min-w-0', clientWidth: 1280 });
  const avVert = avListEnv.makeEl('div', { className: 'flex flex-col flex-1' }, avListEnv.makeEl('div', {}, 'Markets table'));
  avMain.append(avVert);
  avListEnv.bodyEl.append(avMain);
  let avCols = [{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
  avListEnv.ctx.xxAvePrefs = {
    parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
    feeds: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'],
    defaults: { forceDark: false, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false },
    getCols: () => avCols,
    cleanCols: c => c,
    cleanChainFilter: v => v || 'auto',
    cleanTrFilter: v => v || { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' },
    cleanTokSort: v => v || { period: '24h', dir: 'none' },
    clampWidth: w => Math.max(200, Math.min(620, Number(w) || 288)),
    setCols: next => { avCols = next; },
    addCol: () => {},
    part: () => {}
  };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave-sidebar.js'), 'utf8'), avListEnv.ctx);
  const avh = avListEnv.ctx.xxAveSidebarHelpers;
  avListEnv.doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
  avListEnv.ctx.xxAveSidebarSync(true, 'zh', { sidebarCols: avCols, sidebarNewTab: false });
  await new Promise(r => setTimeout(r, 20));

  const avDock = avListEnv.doc.querySelector('[data-xxav-sb-dock]');
  assert.ok(avDock && avDock.parentElement === avMain, 'Ave /markets must skip flex-col child and dock horizontally on main');
  assert.equal(avMain.getAttribute('data-xxav-row-host'), 'true');
  assert.equal(avh.getActiveAveFrames().length, 0, 'Ave cold load must NEVER spawn offscreen data-xxav-frame iframes');
  assert.equal(avListEnv.doc.querySelectorAll('[data-xxav-frame]').length, 0, 'Ave DOM must contain zero [data-xxav-frame] elements');
  assert.equal(avh.ensureAveFeederFrame('monitor', 'solana', true), null, 'ensureAveFeederFrame must be a safe no-op returning null');

  // pageNO=1 + pageNO=2 tap messages append without overwriting
  avh.handleTapMessage({
    origin: 'https://ave.ai',
    source: avListEnv.ctx.window,
    data: { __xxavTap: 1, v: 1, status: 200, path: '/v1api/v4/tokens/treasure/list', search: '?category=hot&pageNO=1', body: { data: { list: [{ symbol: 'P1', token: 'SoP1', chain: 'solana', market_cap: 100000 }] } } }
  });
  avh.handleTapMessage({
    origin: 'https://ave.ai',
    source: avListEnv.ctx.window,
    data: { __xxavTap: 1, v: 1, status: 200, path: '/v1api/v4/tokens/treasure/list', search: '?category=hot&pageNO=2', body: { data: { list: [{ symbol: 'P2', token: 'SoP2', chain: 'solana', market_cap: 200000 }] } } }
  });
  assert.equal(avh.getCache('solana', 'trending')?.length, 2, 'Ave pageNO=2 tap must append unique items instead of overwriting page 1');

  avListEnv.doc.hidden = true;
  for (const fn of avDocListeners.visibilitychange || []) fn();
  assert.equal(avh.getActiveAveFrames().length, 0, 'Ave hidden tab keeps zero feeder frames');
  const hiddenApiRes = await avh.fetchAveFeedApi('trending', 'solana', 1, { force: true });
  assert.equal(hiddenApiRes.ok, false, 'Ave fetchAveFeedApi must skip when document.hidden === true');
  avListEnv.doc.hidden = false;

  // (d) popup.js zero-permission active_terminal_site auto-selection
  const popStore = { popup_site: 'gmgn', popup_site_ts: 1000, active_terminal_site: 'basedbot', active_terminal_ts: 2000 };
  const popEls = {};
  const mkPopEl2 = id => {
    const attrs = {};
    const el = {
      id, textContent: '', disabled: false, dataset: {}, children: [], onclick: null,
      append(...nodes) { this.children.push(...nodes); },
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k] ?? null; },
      removeAttribute(k) { delete attrs[k]; },
      hasAttribute(k) { return k in attrs; }
    };
    popEls[id] = el;
    return el;
  };
  for (const id of ['language', 'label', 'xxyy', 'original', 'detail', 'modules', 'tip', 'reset', 'version', 'site-switch', 'site-gmgn', 'site-debot', 'site-basedbot', 'site-ave']) {
    mkPopEl2(id);
  }
  const popCtx = {
    navigator: { language: 'en-US' },
    chrome: {
      runtime: { getManifest: () => ({ version: '1.4.2' }) },
      storage: {
        local: {
          get: async keys => {
            const out = {};
            for (const k of keys) if (k in popStore) out[k] = structuredClone(popStore[k]);
            return out;
          },
          set: async obj => Object.assign(popStore, obj)
        },
        onChanged: { addListener: () => {} }
      }
    },
    document: { documentElement: mkPopEl2('__docEl'), getElementById: id => popEls[id] || null, createElement: () => mkPopEl2('dyn_' + Math.random()) },
    globalThis: null
  };
  popCtx.globalThis = popCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'prefs.js'), 'utf8'), popCtx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'debot-prefs.js'), 'utf8'), popCtx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'basedbot-prefs.js'), 'utf8'), popCtx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave-prefs.js'), 'utf8'), popCtx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'popup.js'), 'utf8'), popCtx);
  await new Promise(r => setTimeout(r, 15));
  assert.equal(popEls['site-basedbot'].getAttribute('aria-selected'), 'true', 'popup.js must auto-select active_terminal_site when active_terminal_ts > popup_site_ts');
});

// 54. Live-Audit Fix Regressions (BasedBot header visibility/footer/quickNav/20 chains/direct tracker+fomo APIs + Ave footer/quickNav/4-mirror tap/feeder frame source/searchHistoryList)
await checkAsync('Live-audit fix regressions: BasedBot header/footer/quickNav/20-chain APIs & Ave footer/quickNav/mirror-tap/feeder source', async () => {
  // (a) BasedBot header skips display:none md:hidden button, mounts footer switch in .footer-bar, and renders 6-row popover with quickNav
  const bbDom = createTestDomEnv({ pathname: '/token/elysium/0x49c08c6bb912f512a467a2973fb93cb2c91436de', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
  const hiddenMobileBtn = bbDom.makeEl('button', {
    className: 'md:hidden flex',
    style: { display: 'none' },
    getBoundingClientRect: () => ({ width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 })
  }, 'M');
  const deskWalletBtn = bbDom.makeEl('button', {
    className: 'wallet-btn',
    getBoundingClientRect: () => ({ width: 96, height: 32, top: 8, left: 1120, right: 1216, bottom: 40 })
  }, 'Wallet');
  const spacerDiv = bbDom.makeEl('div', {
    className: 'flex-1',
    getBoundingClientRect: () => ({ width: 400, height: 32, top: 8, left: 400, right: 800, bottom: 40 })
  });
  const bbHeader = bbDom.makeEl('header', {
    getBoundingClientRect: () => ({ width: 1280, height: 48, top: 0, left: 0, right: 1280, bottom: 48 })
  }, spacerDiv, deskWalletBtn, hiddenMobileBtn);
  const bbFooterStrip = bbDom.makeEl('div', { className: 'footer-prices-strip' }, 'ETH $3000');
  const bbFooter = bbDom.makeEl('div', { className: 'footer-bar' }, bbDom.makeEl('button', {}, 'Discover'), bbFooterStrip);
  bbDom.bodyEl.append(bbHeader, bbFooter);

  bbDom.ctx.getComputedStyle = el => {
    if (el === hiddenMobileBtn) return { display: 'none', visibility: 'visible', backgroundColor: 'rgb(17, 17, 20)' };
    return { display: 'flex', visibility: 'visible', backgroundColor: 'rgb(17, 17, 20)', position: 'relative' };
  };
  bbDom.ctx.matchMedia = () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} });
  const bbStore54 = {};
  const bbWatch54 = [];
  bbDom.ctx.chrome = {
    storage: {
      local: {
        get: async keys => {
          const out = {};
          for (const k of (Array.isArray(keys) ? keys : Object.keys(bbStore54))) {
            if (k in bbStore54) out[k] = structuredClone(bbStore54[k]);
          }
          return out;
        },
        set: async obj => {
          const changes = {};
          for (const [k, v] of Object.entries(obj || {})) {
            const oldValue = bbStore54[k];
            bbStore54[k] = structuredClone(v);
            changes[k] = { oldValue, newValue: structuredClone(v) };
          }
          for (const fn of bbWatch54) fn(changes, 'local');
        }
      },
      onChanged: { addListener: fn => bbWatch54.push(fn) }
    }
  };

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'basedbot-prefs.js'), 'utf8'), bbDom.ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'basedbot.js'), 'utf8'), bbDom.ctx);
  await new Promise(r => setTimeout(r, 15));

  const bbTrigger = bbDom.doc.querySelector('[data-xxyy-basedbot-trigger]');
  assert.ok(bbTrigger && bbTrigger.parentElement === bbHeader, 'BasedBot trigger must mount inside visible <header> instead of floating');
  assert.equal(bbTrigger.nextElementSibling, deskWalletBtn, 'BasedBot trigger must insert before visible desktop wallet button, skipping md:hidden button');
  assert.equal(bbTrigger.style.cssText.includes('position:static'), true, 'BasedBot trigger in <header> must use static inline layout');

  const bbFooterSw = bbDom.doc.querySelector('[data-xxbb-footer-switch]');
  assert.ok(bbFooterSw && bbFooterSw.parentElement === bbFooter && bbFooterSw.nextElementSibling === bbFooterStrip, 'BasedBot footer switch must mount inside .footer-bar before .footer-prices-strip');

  // Enable quickNav via basedbot-prefs while sidebar is off and check quickNav
  await bbDom.ctx.xxBasedbotPrefs.setPart('sidebar', 'native');
  await bbDom.ctx.xxBasedbotPrefs.setOpt('quickNav', true);
  await new Promise(r => setTimeout(r, 15));
  const bbQn = bbDom.doc.querySelector('[data-xxbb-quicknav]');
  assert.ok(bbQn && bbQn.innerHTML.includes('data-qn-key="recent"') && bbQn.innerHTML.includes('data-qn-cfg="1"'), 'BasedBot quickNav bar must render when sidebar=native and quickNav=true');
  assert.ok(Array.isArray(bbDom.ctx.xxBasedbotPrefs.navPool) && bbDom.ctx.xxBasedbotPrefs.navPool.includes('social'));

  // (b) BasedBot 20-chain anti-poisoning, Solana=-1, tracker/monitor, tracker/trades UTC+volumeNative, social-posts platform=fomo, market_cap_usd + uuid icon
  const bbSbEnv = createTestDomEnv({ pathname: '/token/elysium/0x49c08c6bb912f512a467a2973fb93cb2c91436de', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
  bbSbEnv.doc.createElementNS = (_ns, tag) => bbSbEnv.makeEl(tag);
  const lsBacking54 = new Map();
  bbSbEnv.ctx.localStorage = {
    getItem: k => (lsBacking54.has(k) ? lsBacking54.get(k) : null),
    setItem: (k, v) => { lsBacking54.set(String(k), String(v)); },
    removeItem: k => { lsBacking54.delete(String(k)); },
    key: i => [...lsBacking54.keys()][i] ?? null,
    get length() { return lsBacking54.size; }
  };
  bbSbEnv.ctx.localStorage.setItem('xxyy_basedbot_chain_ids_v1', JSON.stringify({ elysium: 9745, customchain: 12345 }));
  bbSbEnv.ctx.localStorage.setItem('trackerBoot:w:0xW1', JSON.stringify([{ address: '0xWallet1', name: 'AlphaDesk', emoji: '🐺' }]));
  bbSbEnv.ctx.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes('/api/tracker/monitor')) {
      return {
        ok: true, status: 200, headers: { get: () => 'application/json' },
        json: async () => ({
          tokens: [{
            uuid: '11111111-2222-3333-4444-555555555555',
            address: '0xAnTs0000000000000000000000000000000001',
            symbol: 'ANTS',
            chain: 99901,
            media_version: 2,
            market_cap_usd: 1500000,
            wallets: [{ address: '0xWallet1', buyTotalUsd: 1200, sellTotalUsd: 0, lastTradeTimestamp: '2026-12-03 15:14:53' }],
            last_trade_ts: Math.floor(Date.now() / 1000) - 30
          }]
        })
      };
    }
    if (u.includes('/api/tracker/trades')) {
      return {
        ok: true, status: 200, headers: { get: () => 'application/json' },
        json: async () => ({
          trades: [{
            txHash: '0xTx1',
            walletAddress: '0xWallet1',
            tokenAddress: '0xAnTs0000000000000000000000000000000001',
            tokenSymbol: 'ANTS',
            chain: 99901,
            type: 'buy',
            actionLabel: 'Buy More',
            volumeNative: '12.5',
            marketCap: 1500000,
            timestamp: '2026-12-03 15:14:53'
          }]
        })
      };
    }
    if (u.includes('/api/social-posts/feed?platform=fomo')) {
      return {
        ok: true, status: 200, headers: { get: () => 'application/json' },
        json: async () => ({
          platform: 'fomo',
          items: [{
            id: 'fomo-1',
            author: { handle: 'fomo_alpha', displayName: 'Fomo Alpha' },
            text: 'Checking $ANTS on Elysium',
            createdAt: '2026-12-03 15:00:00',
            tokens: [{ address: '0xAnTs0000000000000000000000000000000001', symbol: 'ANTS', chain: 99901 }]
          }]
        })
      };
    }
    if (u.includes('/api/tokens/trending')) {
      return {
        ok: true, status: 200, headers: { get: () => 'application/json' },
        json: async () => ({ tokens: [{ uuid: 'aaaa-bbbb', address: 'SoHot1', symbol: 'SOHOT', chain: -1, market_cap_usd: 250000 }] })
      };
    }
    return { ok: false, status: 404, headers: { get: () => 'application/json' }, json: async () => ({}) };
  };
  const bbCols54 = [{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
  bbSbEnv.ctx.xxBasedbotPrefs = {
    parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
    feeds: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'],
    defaults: { forceDark: false, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false },
    getCols: () => bbCols54,
    cleanCols: c => c,
    cleanChainFilter: v => v || 'auto',
    cleanTrFilter: v => v || { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' },
    cleanTokSort: v => v || { period: '24h', dir: 'none' },
    clampWidth: w => Math.max(200, Math.min(620, Number(w) || 288)),
    setCols: next => { bbCols54.splice(0, bbCols54.length, ...next); },
    addCol: () => {},
    part: () => {}
  };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'basedbot-sidebar.js'), 'utf8'), bbSbEnv.ctx);
  const bh54 = bbSbEnv.ctx.xxBasedbotSidebarHelpers;
  assert.equal(bh54.BASEDBOT_CHAIN_ID_KNOWN.elysium, 99901, 'Elysium chain ID must be verified 99901');
  assert.equal(bh54.BASEDBOT_CHAIN_ID_KNOWN.solana, -1, 'Solana BasedBot chain ID must be -1');
  bh54.recordDiscoveredChainId('elysium', 9745);
  assert.equal(bh54.normalizeBasedbotChainKey(99901), 'elysium', 'Anti-poisoning must preserve elysium => 99901');
  assert.equal(bh54.normalizeBasedbotChainKey(9745), 'plasma', 'Anti-poisoning must preserve plasma => 9745');
  const healedMap = JSON.parse(bbSbEnv.ctx.localStorage.getItem('xxyy_basedbot_chain_ids_v1') || '{}');
  assert.equal(healedMap.elysium, 99901, 'Poisoned known chain entry must be auto-healed to 99901');
  assert.equal(bh54.resolveBasedbotTokenIcon({ uuid: '11111111-2222-3333-4444-555555555555', media_version: 2 }), 'https://storage.basedbot.app/token/11111111-2222-3333-4444-555555555555/icon?v=2');

  const monParsed = bh54.parseBasedbotMonitorPayload({ tokens: [{ uuid: 'u-1', address: '0xAnt', symbol: 'ANTS', chain: 99901, market_cap_usd: 1500000, wallets: [{ address: '0xWallet1', buyTotalUsd: 1200, sellTotalUsd: 0, lastTradeTimestamp: '2026-12-03 15:14:53' }] }] }, 'elysium');
  assert.equal(monParsed.length, 1);
  assert.equal(monParsed[0].mc, '$1.5M');
  assert.equal(monParsed[0].wallets[0].remark, '🐺 AlphaDesk');

  const trParsed = bh54.parseBasedbotTrackPayload({ trades: [{ txHash: '0xT1', walletAddress: '0xWallet1', tokenAddress: '0xAnt', tokenSymbol: 'ANTS', chain: 99901, type: 'buy', actionLabel: 'Buy More', volumeNative: '12.5', marketCap: 1500000, timestamp: '2026-12-03 15:14:53' }] }, 'elysium');
  assert.equal(trParsed.length, 1);
  assert.equal(trParsed[0].tsMs, Date.parse('2026-12-03T15:14:53Z'), 'UTC space-separated timestamp must parse as UTC');
  assert.ok(trParsed[0].amount.includes('12.5') && trParsed[0].amount.includes('HYPE'), 'Track volumeNative must format with native Elysium HYPE unit');

  const fomoParsed = bh54.parseBasedbotTwitterPayload({ platform: 'fomo', items: [{ id: 'f1', author: { handle: 'desk', displayName: 'Fomo Desk' }, text: 'Checking $ANTS', postedAt: '2026-12-03 15:00:00', tokens: [{ address: '0xAnt', symbol: 'ANTS', chain: 99901 }] }] });
  assert.equal(fomoParsed.length, 1);
  assert.equal(fomoParsed[0].handle, '@desk');

  const bbRoot = bbSbEnv.makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1', clientWidth: 1280 }, bbSbEnv.makeEl('div', { className: 'flex-1' }));
  bbSbEnv.bodyEl.append(bbRoot);
  bbSbEnv.doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
  bbSbEnv.ctx.xxBasedbotSidebarSync(true, 'zh', { sidebarCols: bbCols54, sidebarNewTab: false });
  await new Promise(r => setTimeout(r, 40));
  assert.ok((bh54.getCache('elysium', 'monitor')?.length || 0) >= 1, 'BasedBot direct /api/tracker/monitor must populate monitor cache cleanly');
  assert.ok(bbSbEnv.doc.querySelectorAll('[data-xxbb-sb-part="row"]').length >= 1, 'BasedBot monitor view must render live token rows');

  // (c) Ave.ai footer switch, quickNav, 4 mirror origins in ave-tap.js, feeder frame e.source acceptance, and searchHistoryList merge
  const avDom = createTestDomEnv({ pathname: '/token/So111-solana', origin: 'https://ave.ai', hostname: 'ave.ai' });
  const avRight = avDom.makeEl('div', { className: 'ave-hd-right' }, avDom.makeEl('button', {}, 'Connect'));
  const avOverlayHidden = avDom.makeEl('div', { className: 'el-overlay', style: { display: 'none' } });
  const avHdr = avDom.makeEl('header', { getBoundingClientRect: () => ({ width: 1280, height: 52, top: 0, left: 0, right: 1280, bottom: 52 }) }, avRight, avOverlayHidden);
  const avStripWrap = avDom.makeEl('div', { className: 'strip-wrap' }, avDom.makeEl('div', { getBoundingClientRect: () => ({ left: 20, width: 300 }) }, 'P1'), avDom.makeEl('div', { getBoundingClientRect: () => ({ left: 1000, width: 200 }) }, 'RPC'));
  const avFooter = avDom.makeEl('footer', { className: 'footer' }, avStripWrap);
  avDom.bodyEl.append(avHdr, avFooter);
  avDom.ctx.getComputedStyle = el => (el === avOverlayHidden ? { display: 'none', visibility: 'hidden' } : { display: 'flex', visibility: 'visible', backgroundColor: 'rgb(17, 17, 20)' });
  avDom.ctx.matchMedia = () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} });
  const avStore54 = {};
  const avWatch54 = [];
  avDom.ctx.chrome = {
    storage: {
      local: {
        get: async keys => {
          const out = {};
          for (const k of (Array.isArray(keys) ? keys : Object.keys(avStore54))) {
            if (k in avStore54) out[k] = structuredClone(avStore54[k]);
          }
          return out;
        },
        set: async obj => {
          const changes = {};
          for (const [k, v] of Object.entries(obj || {})) {
            const oldValue = avStore54[k];
            avStore54[k] = structuredClone(v);
            changes[k] = { oldValue, newValue: structuredClone(v) };
          }
          for (const fn of avWatch54) fn(changes, 'local');
        }
      },
      onChanged: { addListener: fn => avWatch54.push(fn) }
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave-prefs.js'), 'utf8'), avDom.ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave.js'), 'utf8'), avDom.ctx);
  await new Promise(r => setTimeout(r, 15));
  const avFooterSw = avDom.doc.querySelector('[data-xxav-footer-switch]');
  assert.ok(avFooterSw && avFooterSw.parentElement === avStripWrap, 'Ave footer switch must mount inside footer .strip-wrap');
  await avDom.ctx.xxAvePrefs.setPart('sidebar', 'native');
  await avDom.ctx.xxAvePrefs.setOpt('quickNav', true);
  await new Promise(r => setTimeout(r, 15));
  const avQn = avDom.doc.querySelector('[data-xxav-quicknav]');
  assert.ok(avQn && avQn.innerHTML.includes('data-qn-key="recent"') && avQn.innerHTML.includes('data-qn-cfg="1"'), 'Ave quickNav bar must render when sidebar=native and quickNav=true');

  // Ave tap 4 mirror origins + xxavApiOrigins dataset
  const avTapPosts = [];
  const avTapWin = {
    location: { href: 'https://ave.ai/token/So111-solana', origin: 'https://ave.ai' },
    postMessage: (msg, origin) => avTapPosts.push({ msg, origin }),
    fetch: async () => new Response(JSON.stringify({ status: 1, data: { list: [{ symbol: 'MIR', token: 'SoMir', chain: 'solana' }] } }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    XMLHttpRequest: class { open() {} send() {} addEventListener() {} }
  };
  avTapWin.top = avTapWin;
  const avTapCtx = {
    window: avTapWin,
    document: { documentElement: { dataset: { xxavApiOrigins: 'https://custom-ave.example' } } },
    fetch: avTapWin.fetch,
    XMLHttpRequest: avTapWin.XMLHttpRequest,
    URL, URLSearchParams, Response, globalThis: null
  };
  avTapWin.document = avTapCtx.document;
  avTapCtx.globalThis = avTapCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave-tap.js'), 'utf8'), avTapCtx);
  await avTapCtx.fetch('https://hbhuixinkx.com/v2api/token/v1/hot?chain=solana');
  await avTapCtx.fetch('https://primpom.com/v2api/token/v1/hot?chain=solana');
  await avTapCtx.fetch('https://ft367.com/v2api/token/v1/hot?chain=solana');
  await avTapCtx.fetch('https://custom-ave.example/v2api/token/v1/hot?chain=solana');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(avTapPosts.length, 4, 'ave-tap.js must forward mirror origins (hbhuixinkx, primpom, ft367) and dataset.xxavApiOrigins');

  // Ave sidebar feeder frame e.source acceptance + searchHistoryList merge in readAveRecent
  const avSbEnv = createTestDomEnv({ pathname: '/token/So111-solana', origin: 'https://ave.ai', hostname: 'ave.ai' });
  avSbEnv.doc.createElementNS = (_ns, tag) => avSbEnv.makeEl(tag);
  if (!avSbEnv.doc.documentElement.dataset) avSbEnv.doc.documentElement.dataset = {};
  avSbEnv.ctx.localStorage.setItem('searchHistoryList', JSON.stringify([{ type: 'token', text: 'MIC', query: '0xdce1000000000000000000000000000000000001', chain: 'eth', icon: 'https://www.iconaves.com/mic.png' }]));
  avSbEnv.ctx.localStorage.setItem('apiList1', JSON.stringify(['https://hbhuixinkx.com', 'https://primpom.com']));
  const avHost54 = avSbEnv.makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1280 }, avSbEnv.makeEl('div', { className: 'flex-1 min-w-0' }));
  avSbEnv.bodyEl.append(avSbEnv.makeEl('main', { clientWidth: 1280 }, avHost54));
  const avCols54 = [{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
  avSbEnv.ctx.xxAvePrefs = {
    parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
    feeds: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'],
    defaults: { forceDark: false, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false },
    getCols: () => avCols54,
    cleanCols: c => c,
    cleanChainFilter: v => v || 'auto',
    cleanTrFilter: v => v || { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' },
    cleanTokSort: v => v || { period: '24h', dir: 'none' },
    clampWidth: w => Math.max(200, Math.min(620, Number(w) || 288)),
    setCols: next => { avCols54.splice(0, avCols54.length, ...next); },
    addCol: () => {},
    part: () => {}
  };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ave-sidebar.js'), 'utf8'), avSbEnv.ctx);
  avSbEnv.doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
  avSbEnv.ctx.xxAveSidebarSync(true, 'zh', { sidebarCols: avCols54, sidebarNewTab: false });
  await new Promise(r => setTimeout(r, 20));
  const avh54 = avSbEnv.ctx.xxAveSidebarHelpers;
  const recentMerged = avh54.readAveRecent(avSbEnv.doc, 'solana');
  assert.ok(recentMerged.some(it => it.symbol === 'MIC' && it.chain === 'eth'), 'readAveRecent must merge localStorage[searchHistoryList] token entries');
  assert.ok(String(avSbEnv.doc.documentElement.dataset?.xxavApiOrigins || '').includes('hbhuixinkx.com'), 'ave-sidebar must publish apiList1 origins to dataset.xxavApiOrigins');
  assert.equal(avh54.getActiveAveFrames().length, 0, 'ave-sidebar must NOT spawn frame-busting <iframe data-xxav-frame> elements');
  assert.equal(avSbEnv.doc.querySelectorAll('[data-xxav-frame]').length, 0, 'ave-sidebar must leave zero [data-xxav-frame] in DOM');
  avh54.handleTapMessage({
    origin: 'https://ave.ai',
    source: avSbEnv.ctx.window,
    data: { __xxavTap: 1, v: 1, status: 200, path: '/v2api/token/v1/hot', search: '?chain=solana', body: { data: { list: [{ symbol: 'WINOK', token: 'SoWin1', chain: 'solana', market_cap: 500000 }] } } }
  });
  assert.equal(avh54.getCache('solana', 'trending')?.some(x => x.symbol === 'WINOK'), true, 'ave-sidebar must accept same-window postMessage from ave-tap.js');

  // Direct API fetchAveFeedApi verification (headers + fav/trending/monitor/track/twitter)
  avSbEnv.ctx.localStorage.setItem('ave_token', 'tok_ave_54');
  avSbEnv.ctx.localStorage.setItem('bot_accessToken', 'bot_jwt_54');
  avSbEnv.ctx.localStorage.setItem('device_id', 'udid_54');
  const aveFetchLog = [];
  avSbEnv.ctx.fetch = async (url, init = {}) => {
    aveFetchLog.push({ url: String(url), headers: init?.headers || {} });
    const u = String(url);
    if (u.includes('/v2api/uniform_monitor/v1/tokens/favorite')) {
      return {
        ok: true, status: 200,
        json: async () => ({
          status: 1,
          data: {
            list: [{
              symbol: 'FAVIPFS',
              token_address: 'SoFav54',
              token_chain: 'solana',
              m_price_change_24h: '18.5',
              logo_url: 'ipfs/thumbs/temp_fav54.png',
              market_cap: 880000
            }]
          }
        })
      };
    }
    if (u.includes('/v1api/v4/tokens/treasure/list')) {
      return {
        ok: true, status: 200,
        json: async () => ({ status: 1, data: { list: [{ symbol: 'HOT54', token: 'SoHot54', chain: 'solana', market_cap: 990000 }] } })
      };
    }
    if (u.includes('/v2api/signals/v2/timeline')) {
      return {
        ok: true, status: 200,
        json: async () => ({ status: 1, data: { golds: [{ symbol: 'GLD54', token_address: 'SoGld54', token_chain: 'solana', market_cap: 420000 }] } })
      };
    }
    if (u.includes('/v2api/fav_users/v1/user/historyMonitorv2')) {
      return {
        ok: true, status: 200,
        json: async () => ({ status: 1, data: { list: [{ wallet_address: '0xWallet54', token_address: 'SoTrk54', token_symbol: 'TRK54', chain: 'solana', action: 'buy', amount_usd: 1500, created_at: Math.floor(Date.now() / 1000) }] } })
      };
    }
    if (u.includes('/v2api/social/v1/post/homepage')) {
      return {
        ok: true, status: 200,
        json: async () => ({ status: 1, data: { list: [{ id: 'tw54', author_name: 'AveDesk', handle: 'avedesk', content: 'Watching $HOT54', created_at: Math.floor(Date.now() / 1000), tokens: [{ symbol: 'HOT54', token: 'SoHot54', chain: 'solana' }] }] } })
      };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  await avh54.fetchAveFeedApi('fav', 'solana', 1, { force: true });
  const favEntry = avh54.getCache('all', 'fav')?.find(x => x.symbol === 'FAVIPFS');
  assert.ok(favEntry && favEntry.chain === 'solana' && favEntry.pct24h === '+18.5%' && favEntry.avatar === 'https://www.iconaves.com/ipfs/thumbs/temp_fav54.png', 'fetchAveFeedApi(fav) must normalize token_chain, m_price_change_24h, and ipfs/ icon URL');
  const favReqHeaders = aveFetchLog.find(x => x.url.includes('/tokens/favorite'))?.headers || {};
  assert.equal(favReqHeaders['Ave-Platform'], 'web');
  assert.equal(favReqHeaders['X-Auth'], 'tok_ave_54');
  assert.equal(favReqHeaders['Authorization'], 'Bearer bot_jwt_54');
  assert.equal(favReqHeaders['Ave-Udid'], 'udid_54');

  await avh54.fetchAveFeedApi('trending', 'solana', 1, { force: true });
  assert.equal(avh54.getCache('solana', 'trending')?.some(x => x.symbol === 'HOT54'), true, 'fetchAveFeedApi(trending) must populate trending cache');
  await avh54.fetchAveFeedApi('track', 'solana', 1, { force: true });
  assert.equal(avh54.getCache('all', 'track')?.some(x => x.symbol === 'TRK54'), true, 'fetchAveFeedApi(track) must populate track cache');
  assert.equal(avh54.getCache('all', 'monitor')?.some(x => x.symbol === 'TRK54'), true, 'fetchAveFeedApi(track) must aggregate into monitor cache when monitor is empty');
  await avh54.fetchAveFeedApi('monitor', 'solana', 1, { force: true });
  assert.equal(avh54.getCache('all', 'monitor')?.some(x => x.symbol === 'GLD54'), true, 'fetchAveFeedApi(monitor) must extract golds timeline entries');
  await avh54.fetchAveFeedApi('twitter', 'solana', 1, { force: true });
  assert.equal(avh54.getCache('all', 'twitter')?.some(x => x.handle === '@avedesk'), true, 'fetchAveFeedApi(twitter) must populate twitter cache');
});

// 55. Cross-site 4-bug regressions (BasedBot /portfolio non-dock, SPA non-flash K-line, Ave anti-flicker, Mac/Windows parity & CI CRLF safety)
await checkAsync('4-bug regression suite: BasedBot non-docking, SPA/K-line non-flash, Ave anti-flicker & Mac/Windows parity', async () => {
  // (a) BasedBot /portfolio & /settings non-docking + scoped basedbot.css selectors
  {
    const bbEnv = createTestDomEnv({ pathname: '/token/solana/So11111111111111111111111111111111111111112', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
    bbEnv.doc.createElementNS = (_ns, tag) => bbEnv.makeEl(tag);
    if (!bbEnv.doc.documentElement.dataset) bbEnv.doc.documentElement.dataset = {};
    const bbHost = bbEnv.makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1', clientWidth: 1280 }, bbEnv.makeEl('div', { className: 'flex-1' }));
    bbEnv.bodyEl.append(bbHost);
    const bbCols55 = [{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    bbEnv.ctx.xxBasedbotPrefs = {
      parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
      feeds: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'],
      defaults: { forceDark: false, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false },
      getCols: () => bbCols55,
      cleanCols: c => c,
      cleanChainFilter: v => v || 'auto',
      cleanTrFilter: v => v || { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' },
      cleanTokSort: v => v || { period: '24h', dir: 'none' },
      clampWidth: w => Math.max(200, Math.min(620, Number(w) || 288)),
      setCols: next => { bbCols55.splice(0, bbCols55.length, ...next); },
      addCol: () => {},
      part: () => {}
    };
    vm.runInNewContext(readText('basedbot-sidebar.js'), bbEnv.ctx);
    const bh = bbEnv.ctx.xxBasedbotSidebarHelpers;
    assert.equal(bh.isBasedbotDockableRoute('/portfolio'), false, '/portfolio must not be dockable');
    assert.equal(bh.isBasedbotDockableRoute('/settings'), false, '/settings must not be dockable');
    assert.equal(bh.isBasedbotDockableRoute('/token/solana/So11111111111111111111111111111111111111112'), true);
    assert.equal(bh.isBasedbotDockableRoute('/pulse'), true);
    assert.equal(bh.isBasedbotDockableRoute('/'), true);

    bbEnv.doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    bbEnv.ctx.xxBasedbotSidebarSync(true, 'zh', { sidebarCols: bbCols55, sidebarNewTab: false });
    assert.ok(bbEnv.doc.querySelector('[data-xxbb-sb-dock]'), 'BasedBot dock must mount on /token/ route');
    assert.equal(bbEnv.doc.querySelectorAll('[data-xxbb-grid-host], [data-xxbb-row-host]').length, 1, 'BasedBot host marker must be stamped on dockable route');

    bbEnv.ctx.location.pathname = '/portfolio';
    bbEnv.ctx.location.href = 'https://basedbot.app/portfolio';
    bbEnv.ctx.xxBasedbotSidebarSync(true, 'zh', { sidebarCols: bbCols55, sidebarNewTab: false });
    assert.equal(bbEnv.doc.querySelector('[data-xxbb-sb-dock]'), null, 'BasedBot dock must detach cleanly on /portfolio');
    assert.equal(bbEnv.doc.querySelectorAll('[data-xxbb-grid-host], [data-xxbb-row-host]').length, 0, 'No data-xxbb-grid-host or data-xxbb-row-host may remain on /portfolio');

    const bbCssText = readText('basedbot.css');
    assert.equal(bbCssText.includes('#__next > div > div:nth-child(2)'), false, 'basedbot.css must not target bare #__next > div > div:nth-child(2)');
    const bbCssNoComments = bbCssText.replace(/\/\*[\s\S]*?\*\//g, '');
    const tableBlocks = bbCssNoComments.match(/[^{}]*table\.w-full\.table-fixed[^{]*\{/g) || [];
    assert.ok(tableBlocks.length > 0, 'Expected scoped table.w-full.table-fixed rules in basedbot.css');
    for (const sel of tableBlocks) {
      assert.ok(sel.includes('[data-xxbb-dashboard="true"]'), `Unscoped table.w-full.table-fixed selector in basedbot.css: ${sel.trim()}`);
    }
  }

  // (b) BasedBot & Ave SPA internal nav (no synchronous raw a.click() / duplicate pushState) + 4-site K-line prev.doc === doc in-place update
  {
    const bbSpaEnv = createTestDomEnv({ pathname: '/token/solana/SoStart', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
    bbSpaEnv.doc.createElementNS = (_ns, tag) => bbSpaEnv.makeEl(tag);
    if (!bbSpaEnv.doc.documentElement.dataset) bbSpaEnv.doc.documentElement.dataset = {};
    let bbPushCount = 0;
    let bbPopCount = 0;
    bbSpaEnv.ctx.history = { pushState: () => { bbPushCount++; } };
    bbSpaEnv.ctx.PopStateEvent = class { constructor(type) { this.type = type; } };
    bbSpaEnv.ctx.window.dispatchEvent = ev => { if (ev?.type === 'popstate') bbPopCount++; };
    const dispatchedBb = [];
    const origBbRootDispatch = bbSpaEnv.htmlEl.dispatchEvent;
    bbSpaEnv.htmlEl.dispatchEvent = ev => {
      if (ev?.type === 'xxbb:spa-nav') dispatchedBb.push(ev);
      return origBbRootDispatch(ev);
    };
    vm.runInNewContext(readText('basedbot-sidebar.js'), bbSpaEnv.ctx);
    const bbTarget = '/token/solana/SoNextSpa';
    const bbNavOk = bbSpaEnv.ctx.xxBasedbotSidebarHelpers.triggerBasedbotSpaNav(bbTarget);
    assert.equal(bbNavOk, true);
    assert.equal(bbSpaEnv.htmlEl.getAttribute('data-xxbb-spa-nav'), bbTarget, 'triggerBasedbotSpaNav must stamp data-xxbb-spa-nav');
    assert.equal(dispatchedBb.length, 1, 'triggerBasedbotSpaNav must dispatch xxbb:spa-nav');
    assert.equal(bbPushCount, 0, 'triggerBasedbotSpaNav must not synchronously call history.pushState');
    assert.equal(bbPopCount, 0, 'triggerBasedbotSpaNav must not synchronously dispatch duplicate popstate');
    bbSpaEnv.htmlEl.setAttribute('data-xxbb-spa-nav-ack', bbTarget);
    await new Promise(r => setTimeout(r, 150));
    assert.equal(bbPushCount, 0, 'triggerBasedbotSpaNav must skip pushState fallback when data-xxbb-spa-nav-ack matches');
    const bbSidebarSrc = readText('basedbot-sidebar.js');
    const bbSpaFn = bbSidebarSrc.match(/function triggerBasedbotSpaNav\([\s\S]*?\n  \}/)?.[0] || '';
    assert.ok(bbSpaFn.length > 0);
    assert.equal(/\.click\s*\(/.test(bbSpaFn), false, 'triggerBasedbotSpaNav must not fall back to raw a.click()');

    const avSpaEnv = createTestDomEnv({ pathname: '/token/SoStart-solana', origin: 'https://ave.ai', hostname: 'ave.ai' });
    avSpaEnv.doc.createElementNS = (_ns, tag) => avSpaEnv.makeEl(tag);
    if (!avSpaEnv.doc.documentElement.dataset) avSpaEnv.doc.documentElement.dataset = {};
    let avPushCount = 0;
    let avPopCount = 0;
    avSpaEnv.ctx.history = { pushState: () => { avPushCount++; } };
    avSpaEnv.ctx.PopStateEvent = class { constructor(type) { this.type = type; } };
    avSpaEnv.ctx.window.dispatchEvent = ev => { if (ev?.type === 'popstate') avPopCount++; };
    const dispatchedAv = [];
    const origAvRootDispatch = avSpaEnv.htmlEl.dispatchEvent;
    avSpaEnv.htmlEl.dispatchEvent = ev => {
      if (ev?.type === 'xxav:spa-nav') dispatchedAv.push(ev);
      return origAvRootDispatch(ev);
    };
    vm.runInNewContext(readText('ave-sidebar.js'), avSpaEnv.ctx);
    const avTarget = '/token/SoNextSpa-solana';
    const avNavOk = avSpaEnv.ctx.xxAveSidebarHelpers.triggerAveSpaNav(avTarget);
    assert.equal(avNavOk, true);
    assert.equal(avSpaEnv.htmlEl.getAttribute('data-xxav-spa-nav'), avTarget, 'triggerAveSpaNav must stamp data-xxav-spa-nav');
    assert.equal(dispatchedAv.length, 1, 'triggerAveSpaNav must dispatch xxav:spa-nav');
    assert.equal(avPushCount, 0, 'triggerAveSpaNav must not synchronously call history.pushState');
    assert.equal(avPopCount, 0, 'triggerAveSpaNav must not synchronously dispatch duplicate popstate');
    avSpaEnv.htmlEl.setAttribute('data-xxav-spa-nav-ack', avTarget);
    await new Promise(r => setTimeout(r, 150));
    assert.equal(avPushCount, 0, 'triggerAveSpaNav must skip pushState fallback when data-xxav-spa-nav-ack matches');

    function verifyChartInPlaceUpdate(file, hostname, origin, pathname, rootAttrs) {
      const env = createTestDomEnv({ pathname, origin, hostname });
      for (const [k, v] of Object.entries(rootAttrs)) env.htmlEl.setAttribute(k, v);
      let styleCreateCount = 0;
      let styleRemoveCount = 0;
      const headChildren = [];
      const propStore = {
        'paneProperties.background': '#000000',
        'paneProperties.backgroundType': 'solid',
        'paneProperties.vertGridProperties.color': '#101010',
        'paneProperties.horzGridProperties.color': '#101010',
        'paneProperties.crossHairProperties.color': '#202020',
        'scalesProperties.fontSize': 12,
        'scalesProperties.lineColor': '#202020',
        'scalesProperties.textColor': '#999999',
        'mainSeriesProperties.candleStyle.upColor': '#00ff00',
        'mainSeriesProperties.candleStyle.downColor': '#ff0000',
        'mainSeriesProperties.candleStyle.borderUpColor': '#00ff00',
        'mainSeriesProperties.candleStyle.borderDownColor': '#ff0000',
        'mainSeriesProperties.candleStyle.wickUpColor': '#00ff00',
        'mainSeriesProperties.candleStyle.wickDownColor': '#ff0000'
      };
      const mkProp = k => ({ value: () => propStore[k] });
      const propTree = {
        paneProperties: {
          background: mkProp('paneProperties.background'),
          backgroundType: mkProp('paneProperties.backgroundType'),
          vertGridProperties: { color: mkProp('paneProperties.vertGridProperties.color') },
          horzGridProperties: { color: mkProp('paneProperties.horzGridProperties.color') },
          crossHairProperties: { color: mkProp('paneProperties.crossHairProperties.color') }
        },
        scalesProperties: {
          fontSize: mkProp('scalesProperties.fontSize'),
          lineColor: mkProp('scalesProperties.lineColor'),
          textColor: mkProp('scalesProperties.textColor')
        },
        mainSeriesProperties: {
          candleStyle: {
            upColor: mkProp('mainSeriesProperties.candleStyle.upColor'),
            downColor: mkProp('mainSeriesProperties.candleStyle.downColor'),
            borderUpColor: mkProp('mainSeriesProperties.candleStyle.borderUpColor'),
            borderDownColor: mkProp('mainSeriesProperties.candleStyle.borderDownColor'),
            wickUpColor: mkProp('mainSeriesProperties.candleStyle.wickUpColor'),
            wickDownColor: mkProp('mainSeriesProperties.candleStyle.wickDownColor')
          }
        }
      };
      const mkApi = () => ({
        properties: () => propTree,
        applyOverrides: obj => { for (const [k, v] of Object.entries(obj)) propStore[k] = v; },
        getSeries: () => ({
          chartStyleProperties: () => ({
            upColor: propStore['mainSeriesProperties.candleStyle.upColor'],
            downColor: propStore['mainSeriesProperties.candleStyle.downColor'],
            borderUpColor: propStore['mainSeriesProperties.candleStyle.borderUpColor'],
            borderDownColor: propStore['mainSeriesProperties.candleStyle.borderDownColor'],
            wickUpColor: propStore['mainSeriesProperties.candleStyle.wickUpColor'],
            wickDownColor: propStore['mainSeriesProperties.candleStyle.wickDownColor']
          })
        })
      });
      const tvDoc = {
        head: {
          append: node => {
            node.isConnected = true;
            headChildren.push(node);
          }
        },
        createElement: () => {
          styleCreateCount++;
          const st = {
            dataset: {},
            textContent: '',
            isConnected: false,
            remove() {
              styleRemoveCount++;
              st.isConnected = false;
              const i = headChildren.indexOf(st);
              if (i >= 0) headChildren.splice(i, 1);
            }
          };
          return st;
        }
      };
      let currentApi = mkApi();
      const tvFrame = env.makeEl('iframe', { id: 'tradingview_1', attrs: { title: 'Financial Chart', src: origin + '/tv.html' } });
      tvFrame.contentDocument = tvDoc;
      tvFrame.contentWindow = { tradingViewApi: { activeChart: () => currentApi } };
      env.bodyEl.append(tvFrame);

      const obsCallbacks = [];
      env.ctx.MutationObserver = class {
        constructor(cb) { obsCallbacks.push(cb); }
        observe() {}
        disconnect() {}
      };
      env.ctx.navigator = { language: 'zh-CN' };
      env.ctx.setInterval = () => 1;
      env.ctx.clearInterval = () => {};
      env.ctx.matchMedia = () => ({ matches: false });

      vm.runInNewContext(readText(file), env.ctx);
      assert.equal(styleCreateCount, 1, `${file}: initial sync must inject <style> once`);
      assert.equal(styleRemoveCount, 0, `${file}: initial sync must not remove <style>`);
      assert.equal(headChildren.length, 1);
      const firstStyle = headChildren[0];

      // Simulate SPA chart instance swap inside same contentDocument (prev.doc === doc)
      currentApi = mkApi();
      for (const cb of obsCallbacks) cb([]);
      assert.equal(styleRemoveCount, 0, `${file}: prev.doc === doc sync must NOT call drop(f)/remove()`);
      assert.equal(styleCreateCount, 1, `${file}: prev.doc === doc sync must keep style in-place`);
      assert.equal(headChildren[0], firstStyle);
      assert.equal(firstStyle.isConnected, true);
    }

    verifyChartInPlaceUpdate('chart.js', 'gmgn.ai', 'https://gmgn.ai', '/sol/token/So111', { 'data-xxyy-chart': 'xxyy' });
    verifyChartInPlaceUpdate('debot-chart.js', 'debot.ai', 'https://debot.ai', '/token/sol/So111', { 'data-xxyy-debot-chart': 'xxyy' });
    verifyChartInPlaceUpdate('basedbot-chart.js', 'basedbot.app', 'https://basedbot.app', '/token/solana/So111', { 'data-xxyy-basedbot-chart': 'xxyy' });
    verifyChartInPlaceUpdate('ave-chart.js', 'ave.ai', 'https://ave.ai', '/token/So111-solana', { 'data-xxyy-ave-chart': 'xxyy' });
  }

  // (c) Ave anti-flicker: ave.js top === window guard, throttled MutationObserver & no xxAveSidebarSync spam, tagActivityRows memoization, ave.css no transition on .el-table-v2__row, ave-sidebar.js framesByFeed >= 4 & cooldown
  {
    const nonTopEnv = createTestDomEnv({ pathname: '/token/So111-solana', origin: 'https://ave.ai', hostname: 'ave.ai' });
    nonTopEnv.ctx.top = { otherFrame: true };
    vm.runInNewContext(readText('ave.js'), nonTopEnv.ctx);
    assert.equal(nonTopEnv.ctx.xxAveSync, undefined, 'ave.js must exit immediately when top !== window');

    const avEnv = createTestDomEnv({ pathname: '/token/So111-solana', origin: 'https://ave.ai', hostname: 'ave.ai' });
    const observers = [];
    const timeouts = [];
    let sidebarSyncCalls = 0;
    let computedStyleCalls = 0;
    const dockEl = avEnv.makeEl('div', { attrs: { 'data-xxav-sb-dock': '' } });
    const rowEl = avEnv.makeEl('div', { className: 'el-table-v2__row' }, avEnv.makeEl('div', { className: 'el-table-v2__row-cell' }, '买入'));
    const dashWrap = avEnv.makeEl('div', { className: 'ave-table-on-page' }, rowEl);
    avEnv.bodyEl.append(dashWrap, dockEl);

    avEnv.ctx.MutationObserver = class {
      constructor(cb) { this.cb = cb; this.targets = []; observers.push(this); }
      observe(target, opts) { this.targets.push({ target, opts }); }
      disconnect() {}
    };
    avEnv.ctx.setTimeout = (fn, ms) => { timeouts.push({ fn, ms }); return timeouts.length; };
    avEnv.ctx.clearTimeout = () => {};
    avEnv.ctx.setInterval = () => 1;
    avEnv.ctx.clearInterval = () => {};
    avEnv.ctx.matchMedia = () => ({ matches: false, addEventListener: () => {} });
    avEnv.ctx.getComputedStyle = () => {
      computedStyleCalls++;
      return { colorScheme: 'dark', backgroundColor: 'rgb(17, 17, 20)', display: 'flex', position: 'relative', getPropertyValue: () => '' };
    };
    avEnv.ctx.xxAveSidebarSync = () => { sidebarSyncCalls++; };
    avEnv.ctx.xxAvePrefs = {
      parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
      defaults: { forceDark: true, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false },
      mode: () => {},
      watch: cb => cb('xxyy', 'zh', { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' }, { forceDark: true, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false })
    };
    vm.runInNewContext(readText('ave.js'), avEnv.ctx);

    const rootSubtreeObs = observers.find(o => o.targets.some(t => t.opts?.subtree && t.opts?.childList));
    assert.ok(rootSubtreeObs, 'ave.js must observe root subtree mutations');
    assert.equal(rowEl.getAttribute('data-xxav-side'), 'buy');
    assert.equal(rowEl._xxLastSide, 'buy', 'ave.js tagActivityRows must memoize row._xxLastSide');

    sidebarSyncCalls = 0;
    computedStyleCalls = 0;
    timeouts.length = 0;
    const extNode = avEnv.makeEl('div', {}, 'tick');
    rootSubtreeObs.cb([{ type: 'childList', target: avEnv.bodyEl, addedNodes: [extNode], removedNodes: [] }]);
    assert.equal(timeouts.length, 1);
    assert.equal(timeouts[0].ms, 250, 'ave.js must throttle unchanged-URL MutationObserver scans to 250ms when dock is connected');
    timeouts.shift().fn();
    assert.equal(sidebarSyncCalls, 0, 'ave.js must not spam xxAveSidebarSync on unchanged URL when dock is connected');
    assert.equal(computedStyleCalls, 0, 'ave.js tagActivityRows must skip getComputedStyle on memoized unchanged rows');

    const avCssNoComments = readText('ave.css').replace(/\/\*[\s\S]*?\*\//g, '');
    const v2RowBlocks = avCssNoComments.match(/[^}]*\.el-table-v2__row[^}]*\{[^}]*\}/g) || [];
    assert.ok(v2RowBlocks.length > 0);
    for (const blk of v2RowBlocks) {
      assert.equal(/\btransition\s*:/i.test(blk), false, `ave.css must not define transition on .el-table-v2__row: ${blk}`);
    }

    const avSbEnv = createTestDomEnv({ pathname: '/token/So111-solana', origin: 'https://ave.ai', hostname: 'ave.ai' });
    avSbEnv.doc.createElementNS = (_ns, tag) => avSbEnv.makeEl(tag);
    if (!avSbEnv.doc.documentElement.dataset) avSbEnv.doc.documentElement.dataset = {};
    const avHost55 = avSbEnv.makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1280 }, avSbEnv.makeEl('div', { className: 'flex-1 min-w-0' }));
    avSbEnv.bodyEl.append(avSbEnv.makeEl('main', { clientWidth: 1280 }, avHost55));
    const avCols55 = [
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'monitor', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } },
      { id: 'c2', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } },
      { id: 'c3', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } },
      { id: 'c4', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'twitter', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
    ];
    avSbEnv.ctx.xxAvePrefs = {
      parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
      feeds: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'],
      defaults: { forceDark: false, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false },
      getCols: () => avCols55,
      cleanCols: c => c,
      cleanChainFilter: v => v || 'auto',
      cleanTrFilter: v => v || { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' },
      cleanTokSort: v => v || { period: '24h', dir: 'none' },
      clampWidth: w => Math.max(200, Math.min(620, Number(w) || 288)),
      setCols: next => { avCols55.splice(0, avCols55.length, ...next); },
      addCol: () => {},
      part: () => {}
    };
    let avFetchCount55 = 0;
    avSbEnv.ctx.fetch = async url => {
      avFetchCount55++;
      const u = String(url);
      if (u.includes('/v2api/token/v1/hot')) {
        return { ok: true, status: 200, json: async () => ({ status: 1, data: { list: [{ symbol: 'FB55', token: 'SoFb55', chain: 'solana', market_cap: 300000 }] } }) };
      }
      if (u.includes('/v1api/v4/tokens/treasure/list')) {
        return { ok: false, status: 503, json: async () => ({}) };
      }
      return { ok: true, status: 200, json: async () => ({ status: 1, data: { list: [] } }) };
    };
    vm.runInNewContext(readText('ave-sidebar.js'), avSbEnv.ctx);
    avSbEnv.doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
    avSbEnv.ctx.xxAveSidebarSync(true, 'zh', { sidebarCols: avCols55, sidebarNewTab: false });
    await new Promise(r => setTimeout(r, 20));
    const avh55 = avSbEnv.ctx.xxAveSidebarHelpers;
    assert.equal(avh55.getActiveAveFrames().length, 0, 'ave-sidebar.js must never spawn frame-busting <iframe data-xxav-frame> across 4 columns');
    assert.equal(avSbEnv.doc.querySelectorAll('[data-xxav-frame]').length, 0, 'ave-sidebar.js must leave zero [data-xxav-frame] elements in DOM');
    assert.equal(avh55.ensureAveFeederFrame('trending', 'solana', true), null, 'ensureAveFeederFrame must safely return null');
    assert.equal(avh55.getCache('solana', 'trending')?.some(x => x.symbol === 'FB55'), true, 'fetchAveFeedApi must fall back to /v2api/token/v1/hot when treasure/list fails');
    const throttledRes = await avh55.fetchAveFeedApi('monitor', 'solana', 1, { force: false });
    assert.equal(throttledRes.throttled, true, 'ave-sidebar.js must throttle duplicate non-forced fetchAveFeedApi calls within AVE_API_REFRESH_MS');
    const fetchCountBefore = avFetchCount55;
    avSbEnv.ctx.xxAveSidebarSync(true, 'zh', { sidebarCols: avCols55, sidebarNewTab: false });
    assert.equal(avFetchCount55, fetchCountBefore, 'ave-sidebar.js re-sync within AVE_API_REFRESH_MS throttle window must not spam direct API fetches');
    assert.match(readText('ave-sidebar.js'), /AVE_API_REFRESH_MS[\s\S]*lastApiAttemptAt[\s\S]*minInterval/, 'ave-sidebar.js must define AVE_API_REFRESH_MS non-forced API attempt throttle');
  }

  // (d) Mac vs Windows shortcut hints, 5px dark scrollbars, Windows/Mac CJK/Mono font stacks, and .gitattributes
  {
    function checkSiteShortcutHints(scriptFile, origin, hostname, pathname, platform) {
      const env = createTestDomEnv({ pathname, origin, hostname });
      const capturedHtml = [];
      const wrapShadow = el => {
        let _elHtml = '';
        Object.defineProperty(el, 'innerHTML', {
          configurable: true,
          get: () => _elHtml,
          set: v => {
            _elHtml = String(v);
            capturedHtml.push(_elHtml);
          }
        });
        el.attachShadow = () => {
          const sr = env.makeEl('shadow-root');
          let _html = '';
          Object.defineProperty(sr, 'innerHTML', {
            get: () => _html,
            set: v => {
              _html = String(v);
              capturedHtml.push(_html);
              sr.children = [];
              sr.childNodes = [];
              if (_html.includes('id="trigger"')) sr.append(env.makeEl('button', { id: 'trigger' }));
              if (_html.includes('id="close"')) sr.append(env.makeEl('button', { id: 'close' }));
            }
          });
          sr.append = (...ns) => {
            for (const n of ns) {
              if (!n) continue;
              n.parentElement = sr;
              sr.children.push(n);
              sr.childNodes.push(n);
            }
          };
          return sr;
        };
        return el;
      };
      const origCreate = env.doc.createElement;
      env.doc.createElement = tag => wrapShadow(origCreate(tag));
      const docListeners = {};
      env.doc.addEventListener = (ev, fn) => { (docListeners[ev] ||= []).push(fn); };
      env.ctx.navigator = { platform, language: 'zh-CN' };
      env.ctx.getComputedStyle = () => ({ colorScheme: 'dark', backgroundColor: 'rgb(17, 17, 20)', display: 'flex', position: 'relative', getPropertyValue: () => '' });
      env.ctx.matchMedia = () => ({ matches: false, addEventListener: () => {} });
      env.ctx.setInterval = () => 1;
      env.ctx.clearInterval = () => {};
      env.ctx.chrome = { runtime: { getManifest: () => ({ version: '1.4.2' }) }, storage: { local: { set: async () => {}, get: async () => ({}) }, onChanged: { addListener: () => {} } } };
      if (scriptFile === 'ui.js') {
        env.htmlEl.classList.add('dark');
        env.ctx.xxPrefs = { parts: ['surface', 'chart', 'dashboard', 'wallet', 'sidebar'], defaults: { forceDark: false, chartMarks: true, chartDensity: true, chartWatermark: true, walletCompact: true, sidebarCollapsed: false, sidebarNewTab: false }, mode: () => {}, part: () => {}, opt: () => {}, lang: () => {}, reset: () => {}, addCol: () => {} };
      } else if (scriptFile === 'debot.js') {
        env.htmlEl.dataset.theme = 'dark';
        env.ctx.xxDebotPrefs = { parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'], defaults: { forceDark: true, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false }, mode: () => {}, watch: cb => cb('xxyy', 'zh', { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' }, { forceDark: true, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false }) };
      } else if (scriptFile === 'basedbot.js') {
        env.ctx.xxBasedbotPrefs = { parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'], defaults: { forceDark: true, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false }, mode: () => {}, watch: cb => cb('xxyy', 'zh', { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' }, { forceDark: true, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false }) };
      } else if (scriptFile === 'ave.js') {
        env.ctx.xxAvePrefs = { parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'], defaults: { forceDark: true, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false }, mode: () => {}, watch: cb => cb('xxyy', 'zh', { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', panels: 'xxyy', sidebar: 'xxyy' }, { forceDark: true, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false }) };
      }
      vm.runInNewContext(readText(scriptFile), env.ctx);
      if (scriptFile === 'ui.js') {
        env.ctx.xxUiSync({ allowed: true, mode: 'xxyy', language: 'zh', parts: { surface: 'xxyy', chart: 'xxyy', dashboard: 'xxyy', wallet: 'xxyy', sidebar: 'xxyy' }, opts: { forceDark: false, chartMarks: true, chartDensity: true, chartWatermark: true, walletCompact: true, sidebarCollapsed: false, sidebarNewTab: false, sidebarCols: [] } });
      }
      for (const fn of docListeners.keydown || []) {
        fn({ code: 'KeyX', altKey: true, ctrlKey: false, metaKey: false, shiftKey: false, composedPath: () => [env.bodyEl], preventDefault() {} });
      }
      const combined = capturedHtml.join('\n');
      if (platform === 'MacIntel') {
        assert.ok(combined.includes('⌥+X') && combined.includes('⌥+⇧+X'), `${scriptFile} on MacIntel must show ⌥+X and ⌥+⇧+X`);
        assert.equal(combined.includes('Alt+X'), false, `${scriptFile} on MacIntel must not show Alt+X`);
      } else {
        assert.ok(combined.includes('Alt+X') && combined.includes('Alt+Shift+X'), `${scriptFile} on Win32 must show Alt+X and Alt+Shift+X`);
        assert.equal(combined.includes('⌥+X'), false, `${scriptFile} on Win32 must not show ⌥+X`);
      }
    }

    for (const platform of ['MacIntel', 'Win32']) {
      checkSiteShortcutHints('ui.js', 'https://gmgn.ai', 'gmgn.ai', '/sol/token/So111', platform);
      checkSiteShortcutHints('debot.js', 'https://debot.ai', 'debot.ai', '/token/sol/So111', platform);
      checkSiteShortcutHints('basedbot.js', 'https://basedbot.app', 'basedbot.app', '/token/solana/So111', platform);
      checkSiteShortcutHints('ave.js', 'https://ave.ai', 'ave.ai', '/token/So111-solana', platform);

      const popEls55 = {};
      const mkPopEl55 = (tag = 'div', id = '') => {
        const attrs = {};
        const el = {
          tagName: tag.toUpperCase(), id, className: '', type: '', value: '', disabled: false, dataset: {}, children: [], _text: '',
          get textContent() { return el._text; },
          set textContent(v) { el._text = String(v); if (v === '') el.children = []; },
          setAttribute: (k, v) => { attrs[k] = String(v); },
          getAttribute: k => (Object.hasOwn(attrs, k) ? attrs[k] : null),
          append: (...ns) => { for (const n of ns) if (n) { el.children.push(n); if (n.id) popEls55[n.id] = n; } },
          onclick: null
        };
        if (id) popEls55[id] = el;
        return el;
      };
      for (const id of ['version', 'language', 'label', 'reset', 'xxyy', 'original', 'modules', 'detail', 'tip', 'site-switch', 'site-gmgn', 'site-debot', 'site-basedbot', 'site-ave']) mkPopEl55('div', id);
      const popStore55 = {};
      const popCtx55 = {
        navigator: { platform, language: 'zh-CN' },
        chrome: {
          runtime: { getManifest: () => ({ version: '1.4.2' }) },
          storage: {
            local: {
              get: async keys => { const out = {}; for (const k of keys) if (k in popStore55) out[k] = popStore55[k]; return out; },
              set: async obj => Object.assign(popStore55, obj)
            },
            onChanged: { addListener: () => {} }
          }
        },
        document: { documentElement: mkPopEl55('html', '__docEl'), getElementById: id => popEls55[id] || null, createElement: tag => mkPopEl55(tag) },
        globalThis: null
      };
      popCtx55.globalThis = popCtx55;
      vm.runInNewContext(readText('prefs.js'), popCtx55);
      vm.runInNewContext(readText('debot-prefs.js'), popCtx55);
      vm.runInNewContext(readText('basedbot-prefs.js'), popCtx55);
      vm.runInNewContext(readText('ave-prefs.js'), popCtx55);
      vm.runInNewContext(readText('popup.js'), popCtx55);
      await new Promise(r => setTimeout(r, 20));
      const tipText = popEls55.tip.textContent;
      if (platform === 'MacIntel') {
        assert.ok(tipText.includes('⌥+X') && tipText.includes('⌥+⇧+X'), 'popup.js on MacIntel must show ⌥+X and ⌥+⇧+X');
        assert.equal(tipText.includes('Alt+X'), false, 'popup.js on MacIntel must not show Alt+X');
      } else {
        assert.ok(tipText.includes('Alt+X') && tipText.includes('Alt+Shift+X'), 'popup.js on Win32 must show Alt+X and Alt+Shift+X');
        assert.equal(tipText.includes('⌥+X'), false, 'popup.js on Win32 must not show ⌥+X');
      }
    }

    for (const cssFile of ['sidebar.css', 'debot-sidebar.css', 'basedbot-sidebar.css', 'ave-sidebar.css', 'popup.css']) {
      const css = readText(cssFile);
      assert.match(css, /scrollbar-width\s*:\s*thin/i, `${cssFile} must set scrollbar-width: thin`);
      assert.match(css, /::-webkit-scrollbar\b/, `${cssFile} must define ::-webkit-scrollbar`);
      assert.match(css, /width\s*:\s*5px/i, `${cssFile} must define 5px scrollbar width`);
      assert.match(css, /::-webkit-scrollbar-thumb/, `${cssFile} must define ::-webkit-scrollbar-thumb`);
      assert.match(css, /"Cascadia Mono"\s*,\s*Consolas/, `${cssFile} must include Cascadia Mono & Consolas mono fallback`);
    }
    for (const uiCssFile of ['theme.css', 'sidebar.css', 'debot.css', 'debot-sidebar.css', 'basedbot.css', 'basedbot-sidebar.css', 'ave.css', 'ave-sidebar.css', 'popup.css']) {
      const css = readText(uiCssFile);
      for (const fontName of ['"Segoe UI Variable Text"', '"Segoe UI"', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei UI"', '"Microsoft YaHei"']) {
        assert.ok(css.includes(fontName), `${uiCssFile} must include cross-platform font ${fontName}`);
      }
    }
    assert.ok(fs.existsSync(path.join(ROOT, '.gitattributes')), '.gitattributes must exist');
    const gitAttr = readText('.gitattributes');
    assert.match(gitAttr, /eol=lf/, '.gitattributes must enforce eol=lf');
  }
});

// 56. Cross-site sort reset, recent/trending sort cycling, BasedBot/Ave enrichment, and 0%/null display regressions
await checkAsync('Sort reset on recent/trending, pill cycling, BasedBot BLOB & Ave recent enrich, and 0%/null display across 4 platforms', async () => {
  const tick = (ms = 20) => new Promise(r => setTimeout(r, ms));
  const plainClone = v => JSON.parse(JSON.stringify(v));

  const mkNativeTokens = (prefix, makeHref) => ([
    {
      addr: `${prefix}Addr1111111111111111111111111111111111`,
      title: 'N1',
      href: makeHref(`${prefix}Addr1111111111111111111111111111111111`),
      mc: '$100K',
      pct5m: '-5%',
      pct1h: '+30%',
      pct24h: '+2%',
      p5: -5,
      p1: 30,
      p24: 2
    },
    {
      addr: `${prefix}Addr2222222222222222222222222222222222`,
      title: 'N2',
      href: makeHref(`${prefix}Addr2222222222222222222222222222222222`),
      mc: '$200K',
      pct5m: '+25%',
      pct1h: '-10%',
      pct24h: '+15%',
      p5: 25,
      p1: -10,
      p24: 15
    },
    {
      addr: `${prefix}Addr3333333333333333333333333333333333`,
      title: 'N3',
      href: makeHref(`${prefix}Addr3333333333333333333333333333333333`),
      mc: '$300K',
      pct5m: '+5%',
      pct1h: '+5%',
      pct24h: '+50%',
      p5: 5,
      p1: 5,
      p24: 50
    }
  ]);

  const verifySortResetAndCycle = async ({
    platform,
    aside,
    getCol,
    tabSel,
    pillSel,
    defSel,
    rowSel,
    titleSel
  }) => {
    const rowTitles = () => aside.querySelectorAll(rowSel).map(r => r.querySelector(titleSel)?.textContent || '');
    const defBtn = () => aside.querySelector(defSel);
    const pillBtn = p => aside.querySelector(pillSel(p));
    const tabBtn = k => aside.querySelector(tabSel(k));

    // Switch from sorted fav (5m desc) -> recent: must reset tokSort to 24h none & preserve native order
    assert.deepEqual(plainClone(getCol().tokSort), { period: '5m', dir: 'desc' }, `${platform}: pre-switch fav must stay 5m desc`);
    assert.deepEqual(rowTitles(), ['N2', 'N3', 'N1'], `${platform}: pre-switch fav must render 5m desc order`);

    tabBtn('recent').click();
    await tick();
    assert.deepEqual(plainClone(getCol().tokSort), { period: '24h', dir: 'none' }, `${platform}: switching fav->recent must reset tokSort`);
    assert.equal(defBtn()?.getAttribute('aria-pressed'), 'true', `${platform}: recent 默认 button must be aria-pressed="true"`);
    assert.deepEqual(rowTitles(), ['N1', 'N2', 'N3'], `${platform}: switching fav->recent must preserve native order`);

    // Cycle 5m while on recent: desc -> asc -> none
    pillBtn('5m').click();
    await tick();
    assert.deepEqual(plainClone(getCol().tokSort), { period: '5m', dir: 'desc' }, `${platform}: recent 5m 1st click -> desc`);
    assert.deepEqual(rowTitles(), ['N2', 'N3', 'N1'], `${platform}: recent 5m desc order`);

    pillBtn('5m').click();
    await tick();
    assert.deepEqual(plainClone(getCol().tokSort), { period: '5m', dir: 'asc' }, `${platform}: recent 5m 2nd click -> asc`);
    assert.deepEqual(rowTitles(), ['N1', 'N3', 'N2'], `${platform}: recent 5m asc order`);

    pillBtn('5m').click();
    await tick();
    assert.deepEqual(plainClone(getCol().tokSort), { period: '5m', dir: 'none' }, `${platform}: recent 5m 3rd click -> none`);
    assert.deepEqual(rowTitles(), ['N1', 'N2', 'N3'], `${platform}: recent 5m none restores native order`);

    // Switch back to fav, sort 5m desc, then switch -> trending: must reset tokSort & render native order
    tabBtn('fav').click();
    await tick();
    pillBtn('5m').click();
    await tick();
    assert.deepEqual(plainClone(getCol().tokSort), { period: '5m', dir: 'desc' }, `${platform}: fav sorted 5m desc before trending switch`);

    tabBtn('trending').click();
    await tick();
    assert.deepEqual(plainClone(getCol().tokSort), { period: '24h', dir: 'none' }, `${platform}: switching fav->trending must reset tokSort`);
    assert.equal(defBtn()?.getAttribute('aria-pressed'), 'true', `${platform}: trending 默认 button must be aria-pressed="true"`);
    assert.deepEqual(rowTitles(), ['N1', 'N2', 'N3'], `${platform}: switching fav->trending must preserve native order`);

    // Cycle 1h & 24h while on trending: desc -> asc -> none
    pillBtn('1h').click();
    await tick();
    assert.deepEqual(plainClone(getCol().tokSort), { period: '1h', dir: 'desc' }, `${platform}: trending 1h 1st click -> desc`);
    assert.deepEqual(rowTitles(), ['N1', 'N3', 'N2'], `${platform}: trending 1h desc order`);

    pillBtn('24h').click();
    await tick();
    assert.deepEqual(plainClone(getCol().tokSort), { period: '24h', dir: 'desc' }, `${platform}: trending 24h 1st click -> desc`);
    assert.deepEqual(rowTitles(), ['N3', 'N2', 'N1'], `${platform}: trending 24h desc order`);

    pillBtn('24h').click();
    await tick();
    assert.deepEqual(plainClone(getCol().tokSort), { period: '24h', dir: 'asc' }, `${platform}: trending 24h 2nd click -> asc`);
    assert.deepEqual(rowTitles(), ['N1', 'N2', 'N3'], `${platform}: trending 24h asc order`);

    pillBtn('24h').click();
    await tick();
    assert.deepEqual(plainClone(getCol().tokSort), { period: '24h', dir: 'none' }, `${platform}: trending 24h 3rd click -> none`);
    assert.deepEqual(rowTitles(), ['N1', 'N2', 'N3'], `${platform}: trending 24h none restores native order`);
  };

  // --- (1a) GMGN (sidebar.js) ---
  {
    const gmTokens = mkNativeTokens('Gm56', addr => `/sol/token/${addr}`);
    const gmItems = gmTokens.map(t => ({
      kind: 'token', title: t.title, avatar: '', age: '1m', mc: t.mc, value: t.pct24h, pct: t.pct24h,
      down: false, pctDown: false, href: t.href,
      pcts: { '5m': t.pct5m, '1h': t.pct1h, '24h': t.pct24h },
      pctNums: { '5m': t.p5, '1h': t.p1, '24h': t.p24 }
    }));
    const runGmgnEnv = async initialCols => {
      const { ctx, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/' + gmTokens[0].addr, origin: 'https://gmgn.ai', hostname: 'gmgn.ai' });
      const store = { sidebarColsVer: 3, sidebarCols: plainClone(initialCols) };
      ctx.navigator = { language: 'zh-CN' };
      ctx.chrome = makeChromeStore(store);
      ctx.localStorage.setItem('KEY_RECENT_VIEW_TOKENS', JSON.stringify(gmTokens.map(t => ({
        address: t.addr, chain: 'sol', symbol: t.title, mcp: 100000,
        price_change_percent5m: t.p5, price_change_percent1h: t.p1, price_change_percent24h: t.p24
      }))));
      ctx.sessionStorage.setItem('xxsb_cache_v7', JSON.stringify({
        'sol:recent': plainClone(gmItems),
        'sol:trending': plainClone(gmItems),
        'sol:fav': plainClone(gmItems)
      }));
      ctx.fetch = async url => {
        if (String(url).includes('/defi/quotation/v1/rank/')) {
          return {
            ok: true, status: 200,
            json: async () => ({
              code: 0,
              data: {
                rank: gmTokens.map(t => ({
                  address: t.addr, chain: 'sol', symbol: t.title, market_cap: 100000,
                  price_change_percent5m: t.p5, price_change_percent1h: t.p1, price_change_percent24h: t.p24
                }))
              }
            })
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      };
      vm.runInNewContext(readText('prefs.js'), ctx);
      vm.runInNewContext(readText('sidebar.js'), ctx);
      const mainEl = makeEl('main', { clientWidth: 1600 });
      bodyEl.append(mainEl);
      await ctx.xxPrefs.watch((m, l, p, opts) => ctx.xxSidebarSync(p.sidebar === 'xxyy', l, opts));
      await tick();
      return { ctx, store, asides: mainEl.querySelectorAll('aside[data-xxsb]') };
    };

    const gmTitles = a => a.querySelectorAll('a[data-xxsb-kind="token"]').map(r => r.querySelector('[data-xxsb-part="title"]')?.textContent || '');
    const gmEnv1 = await runGmgnEnv([
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } },
      { id: 'c2', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } }
    ]);
    assert.equal(gmEnv1.asides.length, 2);
    assert.deepEqual(plainClone(gmEnv1.store.sidebarCols[0].tokSort), { period: '24h', dir: 'none' }, 'GMGN cold-open recent resets stale tokSort');
    assert.equal(gmEnv1.asides[0].querySelector('[data-xxsb-sort-reset]')?.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(gmTitles(gmEnv1.asides[0]), ['N1', 'N2', 'N3'], 'GMGN cold-open recent preserves native order');

    const gmEnv2 = await runGmgnEnv([
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } }
    ]);
    assert.deepEqual(plainClone(gmEnv2.store.sidebarCols[0].tokSort), { period: '24h', dir: 'none' }, 'GMGN cold-open trending resets stale tokSort');
    assert.equal(gmEnv2.asides[0].querySelector('[data-xxsb-sort-reset]')?.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(gmTitles(gmEnv2.asides[0]), ['N1', 'N2', 'N3'], 'GMGN cold-open trending preserves native order');

    const { ctx, store, asides } = gmEnv1;
    await verifySortResetAndCycle({
      platform: 'GMGN',
      aside: asides[1],
      getCol: () => store.sidebarCols[1],
      tabSel: k => `[data-xxsb-key="${k}"]`,
      pillSel: p => `[data-xxsb-sort-period="${p}"]`,
      defSel: '[data-xxsb-sort-reset]',
      rowSel: 'a[data-xxsb-kind="token"]',
      titleSel: '[data-xxsb-part="title"]'
    });

    // GMGN 0% and null display check
    const gh = ctx.xxSidebarHelpers;
    assert.equal(gh.formatSignedPct(0), '0%', 'GMGN formatSignedPct(0) must return "0%"');
    assert.deepEqual(
      { text: gh.resolveTokenDisplayPct({ pctNums: { '24h': 0 }, pcts: { '24h': '0%' } }, '24h').text, missing: gh.resolveTokenDisplayPct({ pctNums: { '24h': 0 }, pcts: { '24h': '0%' } }, '24h').missing },
      { text: '0%', missing: false },
      'GMGN numeric 0 resolves to 0% (missing: false)'
    );
    assert.equal(gh.resolveTokenDisplayPct({ pctNums: { '24h': null }, pcts: {} }, '24h').missing, true, 'GMGN null resolves to missing: true');

    const zeroNullItems = [
      { kind: 'token', title: 'Z0', avatar: '', age: '1m', mc: '$100K', value: '', pct: '', down: false, pctDown: false, href: '/sol/token/GmZero111111111111111111111111111111', pcts: { '24h': '0%' }, pctNums: { '24h': 0 } },
      { kind: 'token', title: 'ZN', avatar: '', age: '1m', mc: '$200K', value: '', pct: '', down: false, pctDown: false, href: '/sol/token/GmNull111111111111111111111111111111', pcts: {}, pctNums: {} }
    ];
    gh.saveCache('sol', 'fav', zeroNullItems);
    asides[1].querySelector('[data-xxsb-key="fav"]').click();
    await tick();
    const gmZeroRow = asides[1].querySelectorAll('a[data-xxsb-kind="token"]').find(r => r.querySelector('[data-xxsb-part="title"]')?.textContent === 'Z0');
    const gmNullRow = asides[1].querySelectorAll('a[data-xxsb-kind="token"]').find(r => r.querySelector('[data-xxsb-part="title"]')?.textContent === 'ZN');
    const gmZeroBadge = gmZeroRow?.querySelector('[data-xxsb-pct="true"]');
    const gmNullBadge = gmNullRow?.querySelector('[data-xxsb-pct="true"]');
    assert.equal(gmZeroBadge?.textContent, '0%', 'GMGN DOM renders numeric 0 as "0%"');
    assert.equal(gmZeroBadge?.getAttribute('data-missing'), null, 'GMGN DOM 0% must not have data-missing="true"');
    assert.equal(gmNullBadge?.textContent, '--', 'GMGN DOM renders null/missing as "--"');
    assert.equal(gmNullBadge?.getAttribute('data-missing'), 'true', 'GMGN DOM null/missing sets data-missing="true"');
  }

  // --- (1b) DeBot (debot-sidebar.js) ---
  {
    const dbTokens = mkNativeTokens('Db56', addr => `/token/solana/100001_${addr}`);
    const dbItems = dbTokens.map(t => ({
      kind: 'token', chain: 'solana', address: t.addr, title: t.title, avatar: '', age: '1m', mc: t.mc,
      value: t.pct24h, pct: t.pct24h, pct5m: t.pct5m, pct1h: t.pct1h, pct24h: t.pct24h,
      pct5mNum: t.p5, pct1hNum: t.p1, pct24hNum: t.p24,
      pcts: { '5m': t.pct5m, '1h': t.pct1h, '24h': t.pct24h },
      pctNums: { '5m': t.p5, '1h': t.p1, '24h': t.p24 },
      down: false, pctDown: false, href: t.href
    }));
    const runDebotEnv = async initialCols => {
      const { ctx, bodyEl, makeEl } = createTestDomEnv({
        pathname: `/token/solana/100001_${dbTokens[0].addr}`,
        origin: 'https://debot.ai',
        hostname: 'debot.ai'
      });
      const store = { debot_sidebarColsVer: 1, debot_sidebarCols: plainClone(initialCols) };
      ctx.navigator = { language: 'zh-CN' };
      ctx.chrome = makeChromeStore(store);
      ctx.localStorage.setItem('history_bar', JSON.stringify(dbTokens.map(t => ({
        chain: 'solana', address: t.addr, symbol: t.title, mc: 100000, price_change_24h: t.p24
      }))));
      const dbMetricsMap = {};
      for (const t of dbTokens) {
        dbMetricsMap['solana:' + t.addr] = {
          ts: Date.now(), mc: t.mc, mcNum: 100000,
          pct5m: t.pct5m, pct5mNum: t.p5, pct1h: t.pct1h, pct1hNum: t.p1, pct24h: t.pct24h, pct24hNum: t.p24
        };
      }
      ctx.sessionStorage.setItem('xxdb_tok_metrics_v1', JSON.stringify(dbMetricsMap));
      ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({
        'solana:recent': plainClone(dbItems),
        'solana:trending': plainClone(dbItems),
        'solana:fav': plainClone(dbItems)
      }));
      ctx.fetch = async url => {
        if (String(url).includes('/hot_token')) {
          return {
            ok: true, status: 200,
            json: async () => ({
              code: 0,
              data: dbTokens.map(t => ({
                chain: 'solana', address: t.addr, symbol: t.title,
                market_info: { mkt_cap: 100000, percent_5m: t.p5 / 100, percent_1h: t.p1 / 100, percent_24h: t.p24 / 100 }
              }))
            })
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      };
      const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1400 }, makeEl('div', {}));
      bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header', {}), makeEl('div', {}, rowHost)));
      vm.runInNewContext(readText('debot-prefs.js'), ctx);
      vm.runInNewContext(readText('debot-sidebar.js'), ctx);
      await ctx.xxDebotPrefs.watch((m, l, p, opts) => ctx.xxDebotSidebarSync(p.sidebar === 'xxyy', l, opts));
      await tick();
      return { ctx, store, asides: rowHost.querySelectorAll('aside[data-xxdb-sb]') };
    };

    const dbTitles = a => a.querySelectorAll('a[data-xxdb-sb-kind="token"]').map(r => r.querySelector('[data-xxdb-sb-part="title"]')?.textContent || '');
    const dbEnv1 = await runDebotEnv([
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } },
      { id: 'c2', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } }
    ]);
    assert.equal(dbEnv1.asides.length, 2);
    assert.deepEqual(plainClone(dbEnv1.store.debot_sidebarCols[0].tokSort), { period: '24h', dir: 'none' }, 'DeBot cold-open recent resets stale tokSort');
    assert.equal(dbEnv1.asides[0].querySelector('[data-xxdb-sort-reset="true"]')?.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(dbTitles(dbEnv1.asides[0]), ['N1', 'N2', 'N3'], 'DeBot cold-open recent preserves native order');

    const dbEnv2 = await runDebotEnv([
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } }
    ]);
    assert.deepEqual(plainClone(dbEnv2.store.debot_sidebarCols[0].tokSort), { period: '24h', dir: 'none' }, 'DeBot cold-open trending resets stale tokSort');
    assert.equal(dbEnv2.asides[0].querySelector('[data-xxdb-sort-reset="true"]')?.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(dbTitles(dbEnv2.asides[0]), ['N1', 'N2', 'N3'], 'DeBot cold-open trending preserves native order');

    const { ctx, store, asides } = dbEnv1;
    await verifySortResetAndCycle({
      platform: 'DeBot',
      aside: asides[1],
      getCol: () => store.debot_sidebarCols[1],
      tabSel: k => `[data-xxdb-sb-key="${k}"]`,
      pillSel: p => `[data-xxdb-sort-period="${p}"]`,
      defSel: '[data-xxdb-sort-reset="true"]',
      rowSel: 'a[data-xxdb-sb-kind="token"]',
      titleSel: '[data-xxdb-sb-part="title"]'
    });

    // DeBot 0% and null display check
    const dh = ctx.xxDebotSidebarHelpers;
    const dbZero = dh.resolveTokenDisplayPct({ pct24h: 0 }, '24h');
    assert.equal(dbZero.text, '0%', 'DeBot numeric 0 resolves to "0%"');
    assert.equal(dbZero.missing, false, 'DeBot numeric 0 has missing: false');
    const dbNull = dh.resolveTokenDisplayPct({ pct24h: null }, '24h');
    assert.equal(dbNull.missing, true, 'DeBot null resolves to missing: true');

    dh.saveCache('solana', 'fav', [
      { kind: 'token', chain: 'solana', address: 'DbZero111', title: 'Z0', mc: '$100K', pct24h: 0, pct24hNum: 0, href: '/token/solana/100001_DbZero111' },
      { kind: 'token', chain: 'solana', address: 'DbNull111', title: 'ZN', mc: '$200K', pct24h: null, href: '/token/solana/100001_DbNull111' }
    ]);
    asides[1].querySelector('[data-xxdb-sb-key="fav"]').click();
    await tick();
    const dbZeroRow = asides[1].querySelectorAll('a[data-xxdb-sb-kind="token"]').find(r => r.querySelector('[data-xxdb-sb-part="title"]')?.textContent === 'Z0');
    assert.equal(dbZeroRow?.querySelector('[data-xxdb-sb-part="pct"]')?.textContent, '0%', 'DeBot DOM renders numeric 0 as "0%"');
  }

  // --- (1c) & (2) BasedBot (basedbot-sidebar.js) ---
  {
    const bbTokens = mkNativeTokens('Bb56', addr => `/token/solana/${addr}`);
    const bbItems = bbTokens.map(t => ({
      kind: 'token', id: 'solana:' + t.addr, chain: 'solana', addr: t.addr, title: t.title, href: t.href,
      avatar: 'https://basedbot.app/a.png', mc: t.mc,
      pct5m: t.pct5m, pct1h: t.pct1h, pct24h: t.pct24h, pct: t.pct24h,
      down: false, tsMs: 0, age: ''
    }));
    const runBasedbotEnv = async initialCols => {
      const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
        pathname: '/token/solana/' + bbTokens[0].addr,
        origin: 'https://basedbot.app',
        hostname: 'basedbot.app'
      });
      doc.createElementNS = (_ns, tag) => makeEl(tag);
      const store = { basedbot_sidebarColsVer: 1, basedbot_sidebarCols: plainClone(initialCols) };
      ctx.navigator = { language: 'zh-CN' };
      ctx.chrome = makeChromeStore(store);
      ctx.localStorage.setItem('xxyy_basedbot_recent_v1', JSON.stringify(bbItems.map((it, i) => ({ ...it, tsMs: 3000 - i }))));
      ctx.sessionStorage.setItem('xxyy_basedbot_sb_cache_v1', JSON.stringify({
        'solana:recent': plainClone(bbItems),
        'solana:trending': plainClone(bbItems),
        'solana:fav': plainClone(bbItems)
      }));

      const bbFetchUrls = [];
      let bbTrendingEmptyOnce = false;
      ctx.fetch = async (url, init = {}) => {
        const u = String(url);
        bbFetchUrls.push({ url: u, method: init?.method || 'GET', body: init?.body ? String(init.body) : '' });
        if (u.includes('/api/tokens') && (!init?.method || init.method === 'GET')) {
          if (bbTrendingEmptyOnce && u.includes('tab=top')) {
            return { ok: true, status: 200, json: async () => ({ data: [] }) };
          }
          return {
            ok: true, status: 200,
            json: async () => ({
              data: bbTokens.map(t => ({
                chain: 'solana', address: t.addr, symbol: t.title, market_cap_usd: 100000,
                priceChange5m: t.p5, priceChange1h: t.p1, priceChange24h: t.p24
              }))
            })
          };
        }
        if (u.includes('/api/tokens') && init?.method === 'POST') {
          return {
            ok: true, status: 200,
            json: async () => ({
              data: [{ chain: 'solana', address: 'SoBlob56', symbol: 'BLOB', market_cap_usd: 450000, logo: 'https://basedbot.app/blob.png', price_change_24h: 33.4 }]
            })
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      };

      const host = makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1 w-full', clientWidth: 1600 }, makeEl('div', { className: 'flex-1 min-w-0' }));
      bodyEl.append(makeEl('main', { clientWidth: 1600 }, host));
      vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
      vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
      doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
      await ctx.xxBasedbotPrefs.watch((m, l, p, opts) => ctx.xxBasedbotSidebarSync(p.sidebar === 'xxyy', l, opts));
      await tick(30);
      return {
        ctx, store, bbFetchUrls,
        setTrendingEmptyOnce: v => { bbTrendingEmptyOnce = v; },
        asides: host.querySelectorAll('aside[data-xxbb-sb]')
      };
    };

    const bbTitles = a => a.querySelectorAll('a[data-xxbb-sb-kind="token"]').map(r => r.querySelector('[data-xxbb-sb-part="title"]')?.textContent || '');
    const bbEnv1 = await runBasedbotEnv([
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } },
      { id: 'c2', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } }
    ]);
    assert.equal(bbEnv1.asides.length, 2);
    assert.deepEqual(plainClone(bbEnv1.store.basedbot_sidebarCols[0].tokSort), { period: '24h', dir: 'none' }, 'BasedBot cold-open recent resets stale tokSort');
    assert.equal(bbEnv1.asides[0].querySelector('[data-sort-default="true"]')?.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(bbTitles(bbEnv1.asides[0]), ['N1', 'N2', 'N3'], 'BasedBot cold-open recent preserves native order');

    const bbEnv2 = await runBasedbotEnv([
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } }
    ]);
    assert.deepEqual(plainClone(bbEnv2.store.basedbot_sidebarCols[0].tokSort), { period: '24h', dir: 'none' }, 'BasedBot cold-open trending resets stale tokSort');
    assert.equal(bbEnv2.asides[0].querySelector('[data-sort-default="true"]')?.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(bbTitles(bbEnv2.asides[0]), ['N1', 'N2', 'N3'], 'BasedBot cold-open trending preserves native order');

    const { ctx, store, asides, bbFetchUrls, setTrendingEmptyOnce } = bbEnv1;
    await verifySortResetAndCycle({
      platform: 'BasedBot',
      aside: asides[1],
      getCol: () => store.basedbot_sidebarCols[1],
      tabSel: k => `[data-xxbb-sb-key="${k}"]`,
      pillSel: p => `[data-xxbb-sort-period="${p}"]`,
      defSel: '[data-sort-default="true"]',
      rowSel: 'a[data-xxbb-sb-kind="token"]',
      titleSel: '[data-xxbb-sb-part="title"]'
    });

    const bh = ctx.xxBasedbotSidebarHelpers;

    // (2a) fetchBasedbotTrendingApi requests tab=top before tab=trending & preserves API order
    bbFetchUrls.length = 0;
    const trendRes1 = await bh.fetchBasedbotTrendingApi('solana', '1h', 1);
    assert.equal(trendRes1.ok, true);
    assert.deepEqual(Array.from(trendRes1.items, x => x.title), ['N1', 'N2', 'N3'], 'fetchBasedbotTrendingApi preserves exact API order');
    assert.ok(bbFetchUrls[0]?.url.includes('tab=top') && bbFetchUrls[0]?.url.includes('timeframe=1h'), 'fetchBasedbotTrendingApi requests tab=top & timeframe=1h first');

    bbFetchUrls.length = 0;
    setTrendingEmptyOnce(true);
    const trendRes2 = await bh.fetchBasedbotTrendingApi('solana', '1h', 1);
    setTrendingEmptyOnce(false);
    assert.equal(trendRes2.ok, true);
    assert.equal(bbFetchUrls.length >= 2, true, 'fetchBasedbotTrendingApi falls back to tab=trending when tab=top is empty');
    assert.ok(bbFetchUrls[0].url.includes('tab=top') && bbFetchUrls[1].url.includes('tab=trending'), 'fetchBasedbotTrendingApi requests tab=top before tab=trending');

    // (2b) parseBasedbotTokensPayload maps price_change_24h into pct5m/pct1h/pct24h by timeframe
    const tfPayload = { data: [{ chain: 'solana', address: 'SoTf56', symbol: 'TF56', market_cap_usd: 150000, price_change_24h: 12.5 }] };
    const tf5m = bh.parseBasedbotTokensPayload(tfPayload, 'solana', '5m');
    assert.equal(tf5m[0].pct5m, '+12.5%');
    assert.equal(tf5m[0].pct24h, '');
    const tf1h = bh.parseBasedbotTokensPayload(tfPayload, 'solana', '1h');
    assert.equal(tf1h[0].pct1h, '+12.5%');
    assert.equal(tf1h[0].pct24h, '');
    const tf24h = bh.parseBasedbotTokensPayload(tfPayload, 'solana', '24h');
    assert.equal(tf24h[0].pct24h, '+12.5%');
    assert.equal(tf24h[0].pct, '+12.5%');

    // (2c) BLOB bug reproduction: tsnap item with mc/avatar/title but no pct24h/pct is enriched by enrichTokensPostApi & updates DOM % without reordering
    bh.ingestBasedbotTokenMeta({
      data: { SoOther56: { chain: 'solana', symbol: 'OTHER', logo: 'https://basedbot.app/other.png', market_cap_usd: 120000, price_change_24h: 10 } }
    }, 'solana');
    const blobRecentList = [
      { kind: 'token', id: 'solana:SoOther56', chain: 'solana', addr: 'SoOther56', title: 'OTHER', href: '/token/solana/SoOther56', avatar: 'https://basedbot.app/other.png', mc: '$120K', pct5m: '', pct1h: '', pct24h: '+10%', pct: '+10%', down: false, tsMs: 2000 },
      { kind: 'token', id: 'solana:SoBlob56', chain: 'solana', addr: 'SoBlob56', title: 'BLOB', href: '/token/solana/SoBlob56', avatar: 'https://basedbot.app/blob.png', mc: '$450K', pct5m: '', pct1h: '', pct24h: '', pct: '', down: false, tsMs: 1000 }
    ];
    bbFetchUrls.length = 0;
    const enrichedBlobList = await bh.enrichTokensPostApi(blobRecentList, '24h');
    const postReq = bbFetchUrls.find(r => r.method === 'POST' && r.url.includes('/api/tokens'));
    assert.ok(postReq && postReq.body.includes('SoBlob56') && !postReq.body.includes('SoOther56'), 'enrichTokensPostApi must fetch BLOB lacking pct24h even when mc/avatar/title exist');
    assert.deepEqual(Array.from(enrichedBlobList, x => x.title), ['OTHER', 'BLOB'], 'enrichTokensPostApi must not reorder list');
    assert.equal(enrichedBlobList[1].pct24h, '+33.4%');

    const blobEnv = createTestDomEnv({ pathname: '/pulse/solana', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
    blobEnv.doc.createElementNS = (_ns, tag) => blobEnv.makeEl(tag);
    const blobStore = {
      basedbot_sidebarColsVer: 1,
      basedbot_sidebarCols: [
        { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'solana', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    };
    blobEnv.ctx.navigator = { language: 'zh-CN' };
    blobEnv.ctx.chrome = makeChromeStore(blobStore);
    blobEnv.ctx.localStorage.setItem('basedbot_recently_viewed', JSON.stringify([
      { address: 'SoOther56', chain: -1, viewedAt: 2000 },
      { address: 'SoBlob56', chain: -1, viewedAt: 1000 }
    ]));
    blobEnv.ctx.localStorage.setItem('tsnap:v1:-1:SoOther56', JSON.stringify({ d: { symbol: 'OTHER', market_cap_usd: 120000, logo: 'https://basedbot.app/other.png', price_change_24h: 10 } }));
    blobEnv.ctx.localStorage.setItem('tsnap:v1:-1:SoBlob56', JSON.stringify({ d: { symbol: 'BLOB', market_cap_usd: 450000, logo: 'https://basedbot.app/blob.png' } }));
    blobEnv.ctx.fetch = async (url, init = {}) => {
      if (String(url).includes('/api/tokens') && init?.method === 'POST') {
        return {
          ok: true, status: 200,
          json: async () => ({
            data: [{ chain: 'solana', address: 'SoBlob56', symbol: 'BLOB', market_cap_usd: 450000, logo: 'https://basedbot.app/blob.png', price_change_24h: 33.4 }]
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };
    const blobHost = blobEnv.makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1 w-full', clientWidth: 1600 }, blobEnv.makeEl('div', { className: 'flex-1 min-w-0' }));
    blobEnv.bodyEl.append(blobEnv.makeEl('main', { clientWidth: 1600 }, blobHost));
    vm.runInNewContext(readText('basedbot-prefs.js'), blobEnv.ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), blobEnv.ctx);
    blobEnv.doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    await blobEnv.ctx.xxBasedbotPrefs.watch((m, l, p, opts) => blobEnv.ctx.xxBasedbotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);
    const bbRecRows = blobHost.querySelectorAll('aside[data-xxbb-sb] a[data-xxbb-sb-kind="token"]');
    assert.deepEqual(bbRecRows.map(r => r.querySelector('[data-xxbb-sb-part="title"]')?.textContent), ['OTHER', 'BLOB'], 'BasedBot recent DOM preserves order after BLOB enrich');
    assert.equal(bbRecRows[1].querySelector('[data-xxbb-sb-part="pct"]')?.textContent, '+33.4%', 'BasedBot recent DOM updates BLOB % after enrich');

    // BasedBot 0% and null display check
    const bbZero = bh.resolveTokenDisplayPct({ pct24h: 0 }, '24h');
    assert.deepEqual({ text: bbZero.text, missing: bbZero.missing }, { text: '0%', missing: false }, 'BasedBot numeric 0 resolves to 0% (missing: false)');
    assert.equal(bh.resolveTokenDisplayPct({ pct24h: null }, '24h').missing, true, 'BasedBot null resolves to missing: true');
    bh.saveCache('solana', 'fav', [
      { kind: 'token', id: 'solana:BbZero1', chain: 'solana', addr: 'BbZero1', title: 'Z0', href: '/token/solana/BbZero1', mc: '$100K', pct24h: 0, pct: 0 },
      { kind: 'token', id: 'solana:BbNull1', chain: 'solana', addr: 'BbNull1', title: 'ZN', href: '/token/solana/BbNull1', mc: '$200K', pct24h: null, pct: null }
    ]);
    asides[1].querySelector('[data-xxbb-sb-key="fav"]').click();
    await tick();
    const bbZeroRow = asides[1].querySelectorAll('a[data-xxbb-sb-kind="token"]').find(r => r.querySelector('[data-xxbb-sb-part="title"]')?.textContent === 'Z0');
    const bbNullRow = asides[1].querySelectorAll('a[data-xxbb-sb-kind="token"]').find(r => r.querySelector('[data-xxbb-sb-part="title"]')?.textContent === 'ZN');
    assert.equal(bbZeroRow?.querySelector('[data-xxbb-sb-part="pct"]')?.textContent, '0%', 'BasedBot DOM renders numeric 0 as "0%"');
    assert.equal(bbZeroRow?.querySelector('[data-xxbb-sb-part="pct"]')?.getAttribute('data-missing'), 'false');
    assert.equal(bbNullRow?.querySelector('[data-xxbb-sb-part="pct"]')?.textContent, '--', 'BasedBot DOM renders null as "--"');
    assert.equal(bbNullRow?.querySelector('[data-xxbb-sb-part="pct"]')?.getAttribute('data-missing'), 'true');
  }

  // --- (1d), (3), & (4) Ave.ai (ave-sidebar.js) ---
  {
    const avTokens = mkNativeTokens('Av56', addr => `/token/${addr}-solana`);
    const avItems = avTokens.map((t, i) => ({
      kind: 'token', title: t.title, symbol: t.title, address: t.addr, chain: 'solana', href: t.href,
      avatar: 'https://www.iconaves.com/a.png', mc: t.mc,
      pct: t.pct24h, pct5m: t.pct5m, pct1h: t.pct1h, pct24h: t.pct24h,
      pcts: { '5m': t.pct5m, '1h': t.pct1h, '24h': t.pct24h },
      value: t.pct24h, down: false, ts: 3000 - i, age: ''
    }));
    const runAveEnv = async initialCols => {
      const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
        pathname: '/markets',
        search: '?chain=solana',
        origin: 'https://ave.ai',
        hostname: 'ave.ai'
      });
      doc.createElementNS = (_ns, tag) => makeEl(tag);
      const store = { ave_sidebarColsVer: 1, ave_sidebarCols: plainClone(initialCols) };
      ctx.navigator = { language: 'zh-CN' };
      ctx.chrome = makeChromeStore(store);
      ctx.localStorage.setItem('xxyy_ave_recent_v1', JSON.stringify(avItems));
      ctx.sessionStorage.setItem('xxyy_ave_sb_cache_v1', JSON.stringify({
        'solana:recent': plainClone(avItems),
        'solana:trending': plainClone(avItems),
        'solana:fav': plainClone(avItems)
      }));
      ctx.fetch = async url => {
        const u = String(url);
        if (u.includes('/v1api/v4/tokens/treasure/list') || u.includes('/v2api/token/v1/hot')) {
          return {
            ok: true, status: 200,
            json: async () => ({
              status: 1,
              data: {
                list: avTokens.map(t => ({
                  symbol: t.title, token: t.addr, chain: 'solana', market_cap: 100000,
                  price_change_5m: t.p5, price_change_1h: t.p1, price_change_24h: t.p24
                }))
              }
            })
          };
        }
        if (u.includes('/v2api/token_info/v1/token/detail')) {
          return {
            ok: true, status: 200,
            json: async () => ({
              status: 1,
              msg: 'SUCCESS',
              data: {
                token: { symbol: 'BNEW', token: 'SoAveEnrichB', chain: 'solana', market_cap: 650000, price_change: 17.5 },
                pairs: [{ volume_u_24h: 1000, price_change_5m: 1.1, price_change_1h: 4.2, price_change_24h: 17.5 }]
              }
            })
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      };
      const avHost = makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, makeEl('div', { className: 'flex-1 min-w-0' }));
      bodyEl.append(makeEl('main', { clientWidth: 1400 }, avHost));
      vm.runInNewContext(readText('ave-prefs.js'), ctx);
      vm.runInNewContext(readText('ave-sidebar.js'), ctx);
      doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
      await ctx.xxAvePrefs.watch((m, l, p, opts) => ctx.xxAveSidebarSync(p.sidebar === 'xxyy', l, opts));
      await tick(30);
      return { ctx, store, asides: avHost.querySelectorAll('aside[data-xxav-sb]') };
    };

    const avTitles = a => a.querySelectorAll('a[data-xxav-sb-kind="token"]').map(r => r.querySelector('[data-xxav-sb-part="title"]')?.textContent || '');
    const avEnv1 = await runAveEnv([
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } },
      { id: 'c2', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } }
    ]);
    assert.equal(avEnv1.asides.length, 2);
    assert.deepEqual(plainClone(avEnv1.store.ave_sidebarCols[0].tokSort), { period: '24h', dir: 'none' }, 'Ave.ai cold-open recent resets stale tokSort');
    assert.equal(avEnv1.asides[0].querySelector('.xxav-sb-sort-def')?.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(avTitles(avEnv1.asides[0]), ['N1', 'N2', 'N3'], 'Ave.ai cold-open recent preserves native order');

    const avEnv2 = await runAveEnv([
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } }
    ]);
    assert.deepEqual(plainClone(avEnv2.store.ave_sidebarCols[0].tokSort), { period: '24h', dir: 'none' }, 'Ave.ai cold-open trending resets stale tokSort');
    assert.equal(avEnv2.asides[0].querySelector('.xxav-sb-sort-def')?.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(avTitles(avEnv2.asides[0]), ['N1', 'N2', 'N3'], 'Ave.ai cold-open trending preserves native order');

    const { ctx, store, asides } = avEnv1;
    await verifySortResetAndCycle({
      platform: 'Ave.ai',
      aside: asides[1],
      getCol: () => store.ave_sidebarCols[1],
      tabSel: k => `[data-xxav-sb-key="${k}"]`,
      pillSel: p => `[data-sort-period="${p}"]`,
      defSel: '.xxav-sb-sort-def',
      rowSel: 'a[data-xxav-sb-kind="token"]',
      titleSel: '[data-xxav-sb-part="title"]'
    });

    const ah = ctx.xxAveSidebarHelpers;

    // (3a) rememberTokenMeta preserves cached pct24h/mc/title when called with '' fields & enrichAveRecentTokensApi enriches without reordering
    ah.rememberTokenMeta({
      address: 'SoAveEnrichA', chain: 'solana', href: '/token/SoAveEnrichA-solana',
      title: 'AVECACHE', mc: '$550K', pct5m: '+1.2%', pct1h: '+8.4%', pct24h: '+24.5%', pct: '+24.5%'
    });
    ah.rememberTokenMeta({
      address: 'SoAveEnrichA', chain: 'solana', href: '/token/SoAveEnrichA-solana',
      title: '', mc: '', pct5m: '', pct1h: '', pct24h: '', pct: ''
    });
    const restoredA = ah.applyRememberedTokenMeta({
      address: 'SoAveEnrichA', chain: 'solana', href: '/token/SoAveEnrichA-solana',
      title: '', mc: '', pct5m: '', pct1h: '', pct24h: '', pct: ''
    });
    assert.equal(restoredA.title, 'AVECACHE', 'rememberTokenMeta must preserve title across empty updates');
    assert.equal(restoredA.mc, '$550K', 'rememberTokenMeta must preserve mc across empty updates');
    assert.equal(restoredA.pct24h, '+24.5%', 'rememberTokenMeta must preserve pct24h across empty updates');

    const aveRecEnrich = await ah.enrichAveRecentTokensApi([
      { kind: 'token', address: 'SoAveEnrichA', chain: 'solana', href: '/token/SoAveEnrichA-solana', title: '', mc: '', pct24h: '', pct: '' },
      { kind: 'token', address: 'SoAveEnrichB', chain: 'solana', href: '/token/SoAveEnrichB-solana', title: 'BNEW', mc: '', pct24h: '', pct: '' }
    ]);
    assert.equal(aveRecEnrich.ok, true);
    assert.deepEqual(Array.from(aveRecEnrich.items, x => x.address), ['SoAveEnrichA', 'SoAveEnrichB'], 'enrichAveRecentTokensApi must preserve item order');
    assert.equal(aveRecEnrich.items[0].pct24h, '+24.5%');
    assert.equal(aveRecEnrich.items[1].pct24h, '+17.5%');

    // Ave.ai 0% and null display check
    const avZero = ah.resolveTokenDisplayPct({ pct24h: 0 }, '24h');
    assert.deepEqual({ text: avZero.text, missing: avZero.missing }, { text: '0%', missing: false }, 'Ave.ai numeric 0 resolves to 0% (missing: false)');
    assert.equal(ah.resolveTokenDisplayPct({ pct24h: null }, '24h').missing, true, 'Ave.ai null resolves to missing: true');
    ah.saveCache('solana', 'fav', [
      { kind: 'token', address: 'AvZero1', chain: 'solana', title: 'Z0', href: '/token/AvZero1-solana', mc: '$100K', pct24h: 0, pct: 0 },
      { kind: 'token', address: 'AvNull1', chain: 'solana', title: 'ZN', href: '/token/AvNull1-solana', mc: '$200K', pct24h: null, pct: null }
    ]);
    asides[1].querySelector('[data-xxav-sb-key="fav"]').click();
    await tick();
    const avZeroRow = asides[1].querySelectorAll('a[data-xxav-sb-kind="token"]').find(r => r.querySelector('[data-xxav-sb-part="title"]')?.textContent === 'Z0');
    const avNullRow = asides[1].querySelectorAll('a[data-xxav-sb-kind="token"]').find(r => r.querySelector('[data-xxav-sb-part="title"]')?.textContent === 'ZN');
    assert.equal(avZeroRow?.querySelector('[data-xxav-sb-part="pct"]')?.textContent, '0%', 'Ave.ai DOM renders numeric 0 as "0%"');
    assert.equal(avZeroRow?.querySelector('[data-xxav-sb-part="pct"]')?.getAttribute('data-missing'), 'false');
    assert.equal(avNullRow?.querySelector('[data-xxav-sb-part="pct"]')?.textContent, '--', 'Ave.ai DOM renders null as "--"');
    assert.equal(avNullRow?.querySelector('[data-xxav-sb-part="pct"]')?.getAttribute('data-missing'), 'true');
  }
});

// 57. Deep audit fixes: BasedBot tap isolation, timeframe race guard, native discover_panel_timeframe, Ave real token_info detail & p24h priority
await checkAsync('Audit fixes: BasedBot tap guard/race/discover_panel_timeframe & Ave token_info detail + p24h priority', async () => {
  const tick = (ms = 20) => new Promise(r => setTimeout(r, ms));
  const plainClone = v => JSON.parse(JSON.stringify(v));

  // (1) BasedBot tap guard (tab=top vs tab=trending/surge/POST), timeframe race guard, discover_panel_timeframe
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/base',
      origin: 'https://basedbot.app',
      hostname: 'basedbot.app'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.localStorage.setItem('discover_panel_timeframe', '"1h"');
    const store = {
      basedbot_sidebarColsVer: 1,
      basedbot_sidebarCols: [
        { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } },
        { id: 'c2', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '5m', dir: 'desc' } }
      ]
    };
    ctx.chrome = makeChromeStore(store);

    let resolveSlow24 = null;
    ctx.fetch = async url => {
      const u = String(url);
      if (u.includes('/api/tokens') && u.includes('timeframe=1h')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            data: [{ chain: 'base', address: '0xInit1h', symbol: 'INIT1H', market_cap_usd: 500000, price_change_24h: 11.5 }]
          })
        };
      }
      if (u.includes('/api/tokens') && u.includes('timeframe=24h')) {
        return await new Promise(resolve => {
          resolveSlow24 = () => resolve({
            ok: true, status: 200,
            json: async () => ({
              data: [{ chain: 'base', address: '0xSlow24', symbol: 'SLOW24', market_cap_usd: 750000, price_change_24h: 99 }]
            })
          });
        });
      }
      if (u.includes('/api/tokens') && u.includes('timeframe=5m')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            data: [{ chain: 'base', address: '0xFast5m', symbol: 'FAST5M', market_cap_usd: 300000, price_change_24h: 4.5 }]
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    const host = makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1 w-full', clientWidth: 1600 }, makeEl('div', { className: 'flex-1 min-w-0' }));
    bodyEl.append(makeEl('main', { clientWidth: 1600 }, host));
    vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    await ctx.xxBasedbotPrefs.watch((m, l, p, opts) => ctx.xxBasedbotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    // Cold-open discover_panel_timeframe="1h" on trending, recent stays 24h
    assert.deepEqual(plainClone(store.basedbot_sidebarCols[0].tokSort), { period: '1h', dir: 'none' }, 'BasedBot trending resets to discover_panel_timeframe="1h"');
    assert.deepEqual(plainClone(store.basedbot_sidebarCols[1].tokSort), { period: '24h', dir: 'none' }, 'BasedBot recent resets to 24h regardless of discover_panel_timeframe');

    const bh = ctx.xxBasedbotSidebarHelpers;
    const trAside = host.querySelectorAll('aside[data-xxbb-sb]')[0];
    const recAside = host.querySelectorAll('aside[data-xxbb-sb]')[1];
    const titles = a => a.querySelectorAll('a[data-xxbb-sb-kind="token"]').map(r => r.querySelector('[data-xxbb-sb-part="title"]')?.textContent || '');

    // Seed recent item missing mc, then test POST batch enrichment without overwriting trending list
    bh.saveCache('base', 'recent', [
      { kind: 'token', id: 'base:0xbatchpost', chain: 'base', addr: '0xBatchPost', title: 'BPOST', href: '/token/base/0xBatchPost', mc: '', pct5m: '', pct1h: '', pct24h: '+8%', pct: '+8%' }
    ]);
    recAside.querySelector('[data-xxbb-sb-key="recent"]').click();
    await tick();

    // Switch trending period to 24h (starts slow fetch), then quickly switch to 5m before slow 24h resolves
    trAside.querySelector('[data-xxbb-sort-period="24h"]').click();
    await tick(10);
    assert.ok(resolveSlow24, 'Slow 24h trending request must be in-flight');
    trAside.querySelector('[data-xxbb-sort-period="5m"]').click();
    await tick(25);
    assert.deepEqual(titles(trAside), ['FAST5M'], '5m trending list must render');
    resolveSlow24();
    await tick(25);
    assert.deepEqual(titles(trAside), ['FAST5M'], 'Stale 24h response must NOT overwrite active 5m trending list');

    // Switch trending to 24h for tap tests
    bh.saveCache('base', 'trending', [
      { kind: 'token', id: 'base:0xinit1h', chain: 'base', addr: '0xInit1h', title: 'KEEPME', href: '/token/base/0xInit1h', mc: '$500K', pct5m: '', pct1h: '', pct24h: '+5%', pct: '+5%' }
    ]);
    // Set column sort to 24h without clearing KEEPME
    await ctx.xxBasedbotPrefs.setCols([
      { ...plainClone(store.basedbot_sidebarCols[0]), tokSort: { period: '24h', dir: 'none' } },
      plainClone(store.basedbot_sidebarCols[1])
    ]);
    await tick(10);

    // Non-top tabs & untagged POST batches must NOT replace trending cache/list
    for (const badSearch of ['?chain=8453&timeframe=24h&tab=trending', '?chain=8453&timeframe=24h&tab=surge', '']) {
      bh.handleBasedbotTapMessage({
        __xxbbTap: 1, v: 1, status: 200, path: '/api/tokens', search: badSearch,
        body: { data: [{ chain: 8453, address: '0xBatchPost', symbol: 'BPOST', market_cap_usd: 990000, price_change_24h: 15 }] }
      }, null, 'https://basedbot.app');
      assert.deepEqual(Array.from(bh.getCache('base', 'trending'), x => x.title), ['KEEPME'], `Tap /api/tokens "${badSearch}" must NOT overwrite trending`);
    }
    // Untyped POST batch above must still enrich missing mc on cached recent item without touching trending
    const recentAfterPost = bh.getCache('base', 'recent') || [];
    assert.equal(recentAfterPost[0]?.mc, '$990K', 'POST batch /api/tokens tap must enrich missing mc on cached rows');

    // Valid tab=top matching chain & active timeframe=24h MUST update trending
    bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, path: '/api/tokens', search: '?chain=8453&timeframe=24h&tab=top',
      body: { data: [{ chain: 8453, address: '0xTopReal', symbol: 'TOPREAL', market_cap_usd: 1200000, price_change_24h: 22.5 }] }
    }, null, 'https://basedbot.app');
    assert.deepEqual(Array.from(bh.getCache('base', 'trending'), x => x.title), ['TOPREAL'], 'Matching tab=top tap updates trending');
  }

  // (2) Ave real /v2api/token_info/v1/token/detail + max-volume pair selection + price_change over since-launch m_price_change_24h
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/markets',
      search: '?chain=solana',
      origin: 'https://ave.ai',
      hostname: 'ave.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.chrome = makeChromeStore({
      ave_sidebarColsVer: 1,
      ave_sidebarCols: [
        { id: 'c1', tabs: ['recent'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    const jesusAddr = 'DfeN5vFzXsSam7EqKr8X87Ddi6eVSMo3aWjGuRpqJj15';
    const reqUrls = [];
    ctx.fetch = async url => {
      const u = String(url);
      reqUrls.push(u);
      if (u.includes('/v2api/token_info/v1/token/detail')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            status: 1,
            msg: 'SUCCESS',
            data: {
              token: {
                token: jesusAddr, chain: 'solana', symbol: 'Jesus',
                logo_url: 'ipfs/thumbs/jesus.png',
                price_change: 544.88,
                price_change_v2: 544.88,
                t_price_change_24h: 138169219.83,
                m_price_change_24h: 138169219.83
              },
              pairs: [
                { volume_u_24h: 5, price_change_5m: 1, price_change_1h: 2, price_change_24h: 99 },
                { volume_u_24h: 50000, price_change_5m: 0, price_change_1h: 3.5, price_change_24h: 329.35 }
              ],
              is_audited: true
            }
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };
    const avHost = makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, makeEl('div', { className: 'flex-1 min-w-0' }));
    bodyEl.append(makeEl('main', { clientWidth: 1400 }, avHost));
    vm.runInNewContext(readText('ave-prefs.js'), ctx);
    vm.runInNewContext(readText('ave-sidebar.js'), ctx);
    const ah = ctx.xxAveSidebarHelpers;

    const jesusEnriched = await ah.enrichAveRecentTokensApi([
      { kind: 'token', address: jesusAddr, chain: 'solana', href: `/token/${jesusAddr}-solana`, title: 'Jesus', mc: '', pct24h: '', pct: '' }
    ]);
    assert.equal(jesusEnriched.ok, true);
    assert.equal(jesusEnriched.items[0].pct5m, '0%');
    assert.equal(jesusEnriched.items[0].pct1h, '+3.5%');
    assert.equal(jesusEnriched.items[0].pct24h, '+329%', 'enrichAveRecentTokensApi picks max-volume pair price_change_24h and never 138169219%');
    assert.ok(reqUrls.length > 0 && reqUrls.every(u => !u.includes('/v2api/tokens/detail') && !u.includes('/v2api/token/v1/search')), 'Only calls verified token_info detail endpoint');

    const directNorm = ah.normalizeAveTokenRecord({
      token: 'SoDirectNorm57', chain: 'solana', symbol: 'Jesus',
      price_change: 544.88,
      m_price_change_24h: 138169219.83,
      t_price_change_24h: 138169219.83
    }, 'solana');
    assert.equal(directNorm.pct24h, '+545%', 'normalizeAveTokenRecord must prefer price_change over since-launch m_price_change_24h');
  }
});

// 58. BasedBot sidebar BLOB market cap staleness fix (tsnap override + LIVE_META_FRESH_MS refresh)
await checkAsync('BasedBot sidebar live market cap overrides stale tsnap snapshot and refreshes after LIVE_META_FRESH_MS', async () => {
  const tick = (ms = 20) => new Promise(r => setTimeout(r, ms));
  const plainClone = v => JSON.parse(JSON.stringify(v));
  const blobAddr = '0x547a2a9c5af6e4372ead794e80eaf3f42dbbaaac';
  let fakeNow = 1000000;
  let mcNow = 607628.36;
  let postCount = 0;

  const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
    pathname: `/token/elysium/${blobAddr}`,
    origin: 'https://basedbot.app',
    hostname: 'basedbot.app'
  });
  doc.createElementNS = (_ns, tag) => makeEl(tag);
  const HostDate = Date;
  ctx.Date = class extends HostDate {
    static now() { return fakeNow; }
  };
  ctx.navigator = { language: 'zh-CN' };
  ctx.chrome = makeChromeStore({
    basedbot_sidebarColsVer: 1,
    basedbot_sidebarCols: [
      { id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
    ]
  });
  ctx.localStorage.setItem('axiom_watchlist', JSON.stringify([
    { address: blobAddr, chain: 99901, symbol: 'BLOB', addedAt: 1 }
  ]));
  ctx.localStorage.setItem(`tsnap:v1:99901:${blobAddr}`, JSON.stringify({
    t: 1,
    d: { symbol: 'BLOB', market_cap_usd: 581651.5, price_usd: 0.00058, icon_url: 'https://basedbot.app/b.png' }
  }));

  ctx.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.includes('/api/tokens') && init?.method === 'POST') {
      postCount++;
      return {
        ok: true, status: 200,
        json: async () => ({
          data: [{
            chain: 99901,
            address: blobAddr,
            symbol: 'BLOB',
            market_cap_usd: mcNow,
            price_change_24h: 68.5,
            icon_url: 'https://basedbot.app/b.png'
          }]
        })
      };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };

  const host = makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1 w-full', clientWidth: 1600 }, makeEl('div', { className: 'flex-1 min-w-0' }));
  bodyEl.append(makeEl('main', { clientWidth: 1600 }, host));
  vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
  vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
  doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
  await ctx.xxBasedbotPrefs.watch((m, l, p, opts) => ctx.xxBasedbotSidebarSync(p.sidebar === 'xxyy', l, opts));
  await tick(30);

  const aside = host.querySelector('aside[data-xxbb-sb]');
  const subText = aside.querySelector('a[data-xxbb-sb-kind="token"] [data-xxbb-sb-part="sub"]')?.textContent || '';
  const pctText = aside.querySelector('a[data-xxbb-sb-kind="token"] [data-xxbb-sb-part="pct"]')?.textContent || '';
  assert.ok(subText.includes('$607.6K'), `Expected live mc $607.6K (not stale $581.7K), got "${subText}"`);
  assert.equal(subText.includes('$581.7K'), false, 'Stale $581.7K snapshot must not persist');
  assert.equal(pctText, '+68.5%');

  const bh = ctx.xxBasedbotSidebarHelpers;
  const cachedFav = plainClone(bh.getCache('all', 'fav') || []);
  const postsBefore = postCount;
  await bh.enrichTokensPostApi(cachedFav, '24h');
  assert.equal(postCount, postsBefore, 'Within LIVE_META_FRESH_MS, enrichTokensPostApi must not re-POST');

  fakeNow += 25000;
  mcNow = 650000;
  const refreshed = await bh.enrichTokensPostApi(cachedFav, '24h');
  assert.equal(postCount, postsBefore + 1, 'After LIVE_META_FRESH_MS elapses, enrichTokensPostApi must re-POST');
  assert.equal(refreshed[0]?.mc, '$650K', 'Fresh POST response updates market cap to $650K');

  // Verify enrichTokenItem keeps an API-list item own newer mc when meta is older
  const olderMetaAddr = '0xNewerApiItemTest58';
  bh.ingestBasedbotTokenMeta({ data: { [olderMetaAddr]: { chain: 'elysium', symbol: 'NEWI', market_cap_usd: 111000 } } }, 'elysium');
  fakeNow += 10000;
  const apiNewerItem = { kind: 'token', id: `elysium:${olderMetaAddr.toLowerCase()}`, chain: 'elysium', addr: olderMetaAddr, title: 'NEWI', mc: '$222K', mcAt: fakeNow };
  const kept = bh.enrichTokenItem(apiNewerItem);
  assert.equal(kept.mc, '$222K', 'enrichTokenItem must keep API-list item own newer mc when meta is older');
});

// 59. Native real-time WebSocket tap + main-doc/feeder MutationObserver push across BasedBot, Ave.ai, GMGN, and DeBot
await checkAsync('Native real-time WS tap and live DOM MutationObserver updates across all 4 platforms (zero polling lag)', async () => {
  const tick = (ms = 25) => new Promise(r => setTimeout(r, ms));
  const makeMockWsClass = () => {
    class MockWS {
      constructor(url) {
        this.url = url;
        this._listeners = {};
        MockWS.instances.push(this);
      }
      addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); }
      emitMessage(data) {
        for (const fn of this._listeners.message || []) fn({ data });
      }
    }
    MockWS.CONNECTING = 0;
    MockWS.OPEN = 1;
    MockWS.CLOSING = 2;
    MockWS.CLOSED = 3;
    MockWS.instances = [];
    return MockWS;
  };

  // (1) basedbot-tap.js WebSocket interception + security/filtering
  {
    const posted = [];
    const MockWS = makeMockWsClass();
    const winObj = {
      location: { origin: 'https://basedbot.app', href: 'https://basedbot.app/token/elysium/0x547a2a9c5af6e4372ead794e80eaf3f42dbbaaac', hostname: 'basedbot.app' },
      fetch: async () => ({ ok: true, status: 200, clone() { return this; }, text: async () => '{}' }),
      XMLHttpRequest: class { open() {} send() {} addEventListener() {} },
      WebSocket: MockWS,
      postMessage: (msg, origin) => posted.push({ msg, origin })
    };
    winObj.top = winObj;
    const tapCtx = { window: winObj, fetch: winObj.fetch, XMLHttpRequest: winObj.XMLHttpRequest, WebSocket: MockWS, URL, URLSearchParams, Response, globalThis: null };
    tapCtx.globalThis = tapCtx;
    vm.runInNewContext(readText('basedbot-tap.js'), tapCtx);

    assert.equal(tapCtx.window.WebSocket.OPEN, 1, 'Wrapped WebSocket preserves static OPEN constant');
    const wsOk = new tapCtx.window.WebSocket('wss://ws.basedbot.app/stream?token=secret123&chain=elysium');
    assert.equal(wsOk instanceof MockWS, true, 'Wrapped WebSocket preserves instanceof');
    const wsForeign = new tapCtx.window.WebSocket('wss://evil.example/ws');
    wsForeign.emitMessage(JSON.stringify({ address: '0x547a2a9c5af6e4372ead794e80eaf3f42dbbaaac', market_cap_usd: 999999 }));
    assert.equal(posted.length, 0, 'Foreign WebSocket messages must never be emitted');

    wsOk.emitMessage(JSON.stringify({ type: 'ping' }));
    assert.equal(posted.length, 0, 'Heartbeat ping frames must be ignored');

    wsOk.emitMessage('42["token_tick",{"address":"0x547a2a9c5af6e4372ead794e80eaf3f42dbbaaac","market_cap_usd":612400,"price_change_24h":71.2}]');
    assert.equal(posted.length, 1, 'Socket.IO WS tick emitted immediately');
    assert.equal(posted[0].msg.transport, 'ws');
    assert.equal(posted[0].msg.event, 'token_tick');
    assert.equal(posted[0].msg.search.includes('token='), false, 'WS tap strips secret query params');
  }

  // (2) basedbot-sidebar.js WS tick + native token header MutationObserver + price vs MC disambiguation (setInterval is no-op!)
  {
    const blobAddr = '0x547a2a9c5af6e4372ead794e80eaf3f42dbbaaac';
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: `/token/elysium/${blobAddr}`,
      origin: 'https://basedbot.app',
      hostname: 'basedbot.app'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    const moObservers = [];
    ctx.MutationObserver = class {
      constructor(cb) { this.cb = cb; this.target = null; }
      observe(target) { this.target = target; moObservers.push(this); }
      disconnect() {}
    };
    ctx.chrome = makeChromeStore({
      basedbot_sidebarColsVer: 1,
      basedbot_sidebarCols: [
        { id: 'c1', tabs: ['fav', 'trending'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    ctx.localStorage.setItem('axiom_watchlist', JSON.stringify([{ address: blobAddr, chain: 99901, symbol: 'BLOB', addedAt: 1 }]));
    ctx.localStorage.setItem(`tsnap:v1:99901:${blobAddr}`, JSON.stringify({
      t: 1,
      d: { symbol: 'BLOB', market_cap_usd: 581651.5, icon_url: 'https://basedbot.app/b.png' }
    }));
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });

    const mcValueEl = makeEl('span', { text: '$581.7K' });
    const headerWrap = makeEl('div', {}, makeEl('h1', { text: 'BLOB' }), makeEl('div', {}, makeEl('span', { text: '市值' }), mcValueEl));
    const watchBar = makeEl('div', {}, makeEl('a', { attrs: { href: `/token/elysium/${blobAddr}` } }, 'BLOB $0.00058 +60%'));
    const rowHost = makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1', clientWidth: 1600 }, makeEl('div', { className: 'flex-1 min-w-0' }, headerWrap));
    const nextRoot = makeEl('div', { attrs: { id: '__next' } }, makeEl('div', {}, makeEl('div', {}), watchBar, rowHost));
    bodyEl.append(nextRoot);

    vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    await ctx.xxBasedbotPrefs.watch((m, l, p, opts) => ctx.xxBasedbotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    const bh = ctx.xxBasedbotSidebarHelpers;
    const aside = rowHost.querySelector('aside[data-xxbb-sb]');
    const readSub = () => aside.querySelector('a[data-xxbb-sb-kind="token"] [data-xxbb-sb-part="sub"]')?.textContent || '';

    // WS tick updates sidebar immediately without HTTP poll
    assert.equal(bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'token_tick',
      body: { address: blobAddr, chain: 'elysium', market_cap_usd: 612400, price_change_24h: 71.2 }
    }, ctx.window, 'https://basedbot.app'), true);
    assert.ok(readSub().includes('$612.4K'), `Expected WS live mc $612.4K, got "${readSub()}"`);

    // Native token header DOM mutation pushes updated MC within ~60ms (with setInterval disabled)
    mcValueEl.textContent = '$635K';
    const rootObs = moObservers.find(o => o.target === nextRoot || o.target === bodyEl);
    assert.ok(rootObs, 'BasedBot sidebar must attach MutationObserver on #__next');
    rootObs.cb([{ type: 'characterData', target: mcValueEl }]);
    await tick(60);
    assert.ok(readSub().includes('$635K'), `Expected MutationObserver live header mc $635K (not $0.00058), got "${readSub()}"`);
    assert.equal(readSub().includes('$0.00058'), false, 'Low token price must never be misparsed as MC');

    // Switching to off-page trending column mounts feeder frame with MutationObserver
    aside.querySelector('[data-xxbb-sb-key="trending"]').click();
    await tick(20);
    assert.ok(doc.querySelector('iframe[data-xxbb-sb-frame="trending"]'), 'Off-page BasedBot trending column mounts native feeder iframe');
    ctx.xxBasedbotSidebarSync(false);
  }

  // (3) ave-tap.js WS + ave-sidebar.js live WS/MutationObserver token header update (zero iframes!)
  {
    const avPosted = [];
    const MockAvWS = makeMockWsClass();
    const avTapWin = {
      location: { origin: 'https://ave.ai', href: 'https://ave.ai/token/SoAve59-solana', hostname: 'ave.ai' },
      fetch: async () => ({ ok: true, status: 200, clone() { return this; }, text: async () => '{}' }),
      XMLHttpRequest: class { open() {} send() {} addEventListener() {} },
      WebSocket: MockAvWS,
      postMessage: (msg, origin) => avPosted.push({ msg, origin })
    };
    avTapWin.top = avTapWin;
    const avTapCtx = { window: avTapWin, fetch: avTapWin.fetch, XMLHttpRequest: avTapWin.XMLHttpRequest, WebSocket: MockAvWS, URL, URLSearchParams, Response, globalThis: null };
    avTapCtx.globalThis = avTapCtx;
    vm.runInNewContext(readText('ave-tap.js'), avTapCtx);

    const avWsOk = new avTapCtx.window.WebSocket('wss://ccwlsc.com/ws?ave_token=secret');
    const avWsBad = new avTapCtx.window.WebSocket('wss://evil.example/ws');
    avWsBad.emitMessage('{"token":"SoAve59","market_cap":999}');
    avWsOk.emitMessage('{"token":"SoAve59","chain":"solana","market_cap":420000,"price_change":15.5}');
    assert.equal(avPosted.length, 1);
    assert.equal(avPosted[0].msg.transport, 'ws');
    assert.equal(avPosted[0].msg.search.includes('ave_token'), false);

    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/SoAve59-solana',
      origin: 'https://ave.ai',
      hostname: 'ave.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    const avMos = [];
    ctx.MutationObserver = class {
      constructor(cb) { this.cb = cb; this.target = null; }
      observe(target) { this.target = target; avMos.push(this); }
      disconnect() {}
    };
    ctx.chrome = makeChromeStore({
      ave_sidebarColsVer: 1,
      ave_sidebarCols: [
        { id: 'c1', tabs: ['recent'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    const avMcSpan = makeEl('span', { text: '$400K' });
    const avHdr = makeEl('div', { className: 'token-header' }, makeEl('h1', { text: 'AVETOK' }), makeEl('span', { text: 'Market Cap' }), avMcSpan);
    const avHost = makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, makeEl('div', { className: 'flex-1 min-w-0' }, avHdr));
    bodyEl.append(makeEl('main', { clientWidth: 1400 }, avHost));

    vm.runInNewContext(readText('ave-prefs.js'), ctx);
    vm.runInNewContext(readText('ave-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
    await ctx.xxAvePrefs.watch((m, l, p, opts) => ctx.xxAveSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    const ah = ctx.xxAveSidebarHelpers;
    assert.equal(ah.getActiveAveFrames().length, 0, 'Ave must still keep zero feeder iframes');
    ah.handleTapMessage({
      origin: 'https://ave.ai',
      source: ctx.window,
      data: { __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', body: { token: 'SoAve59', chain: 'solana', symbol: 'AVETOK', market_cap: 510000, price_change: 21 } }
    });
    assert.ok((avHost.querySelector('[data-xxav-sb-part="sub"]')?.textContent || '').includes('$510K'), 'Ave WS tick updates sidebar MC immediately');

    avMcSpan.textContent = '$540K';
    assert.ok(avMos.length >= 1);
    avMos[0].cb([{ type: 'characterData', target: avMcSpan }]);
    await tick(60);
    assert.ok((avHost.querySelector('[data-xxav-sb-part="sub"]')?.textContent || '').includes('$540K'), 'Ave live token header MutationObserver updates sidebar MC without polling');
    ctx.xxAveSidebarSync(false);
  }

  // (4) gmgn-tap.js WS + sidebar.js attachFeederObserver works even during HTTP tapFresh window (<20s)
  {
    const gPosted = [];
    const MockGWS = makeMockWsClass();
    const gTapWin = {
      location: { origin: 'https://gmgn.ai', href: 'https://gmgn.ai/sol/token/SoGmgn59', hostname: 'gmgn.ai' },
      fetch: async () => ({ ok: true, status: 200, clone() { return this; }, text: async () => '{}' }),
      XMLHttpRequest: class { open() {} send() {} addEventListener() {} },
      WebSocket: MockGWS,
      postMessage: (msg, origin) => gPosted.push({ msg, origin })
    };
    gTapWin.top = gTapWin;
    const gTapCtx = { window: gTapWin, fetch: gTapWin.fetch, XMLHttpRequest: gTapWin.XMLHttpRequest, WebSocket: MockGWS, URL, URLSearchParams, Response, globalThis: null };
    gTapCtx.globalThis = gTapCtx;
    vm.runInNewContext(readText('gmgn-tap.js'), gTapCtx);
    const gWs = new gTapCtx.window.WebSocket('wss://gmgn.ai/ws?device_id=abc');
    gWs.emitMessage('{"address":"SoGmgn59","market_cap":880000}');
    assert.equal(gPosted.length, 1);
    assert.equal(gPosted[0].msg.transport, 'ws');
    assert.equal(gPosted[0].msg.search.includes('device_id'), false);

    // Also verify sidebar.js consumes GMGN WS tick and updates cached fav row immediately
    const { ctx: gSbCtx, doc: gDoc, bodyEl: gBody, makeEl: gMake } = createTestDomEnv({
      pathname: '/sol/token/SoGmgn59',
      origin: 'https://gmgn.ai',
      hostname: 'gmgn.ai'
    });
    gDoc.createElementNS = (_ns, tag) => gMake(tag);
    gSbCtx.navigator = { language: 'zh-CN' };
    gSbCtx.setInterval = () => 1;
    gSbCtx.clearInterval = () => {};
    gSbCtx.chrome = makeChromeStore({
      sidebarColsVer: 1,
      sidebarCols: [{ id: 'c1', tabs: ['fav'], active: 'fav', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }]
    });
    gSbCtx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    const gMain = gMake('main', { clientWidth: 1400 }, gMake('div', {}));
    gBody.append(gMain);
    vm.runInNewContext(readText('prefs.js'), gSbCtx);
    vm.runInNewContext(readText('sidebar.js'), gSbCtx);
    await gSbCtx.xxPrefs.watch((m, l, p, o) => gSbCtx.xxSidebarSync(true, l, o));
    const gh = gSbCtx.xxSidebarHelpers;
    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200,
      path: '/api/v1/follow_token/following_group_tokens/sol',
      search: '', frameFeed: 'fav', xTab: '', ts: Date.now(),
      body: { code: 0, data: [{ chain: 'sol', address: 'SoGmgn59', symbol: 'GM59', market_cap: 500000, price_change_percent24h: 10 }] }
    }, gSbCtx.window, 'https://gmgn.ai');
    assert.equal(gh.getCache('sol', 'fav')?.[0]?.mc, '$500K');
    assert.equal(gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200, transport: 'ws',
      path: '/ws', search: '', frameFeed: '', xTab: '', ts: Date.now(),
      body: { chain: 'sol', address: 'SoGmgn59', market_cap: 880000, price_change_percent24h: 35 }
    }, gSbCtx.window, 'https://gmgn.ai'), true);
    assert.equal(gh.getCache('sol', 'fav')?.[0]?.mc, '$880K', 'GMGN WS tick updates fav token MC from $500K to $880K');
    assert.equal(gh.getCache('sol', 'fav')?.[0]?.pct24h, '+35%', 'GMGN WS tick updates fav token 24h pct');
    gSbCtx.xxSidebarSync(false);
  }

  // (5) debot-chart.js WS tap + debot-sidebar.js __xxdbTap + live token header MutationObserver
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/SoDb59',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    const dbMos = [];
    ctx.MutationObserver = class {
      constructor(cb) { this.cb = cb; this.target = null; }
      observe(target) { this.target = target; dbMos.push(this); }
      disconnect() {}
    };
    ctx.chrome = makeChromeStore({
      debot_sidebarColsVer: 1,
      debot_sidebarCols: [
        { id: 'c1', tabs: ['recent'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    ctx.localStorage.setItem('history_bar', JSON.stringify([{ chain: 'solana', address: 'SoDb59', symbol: 'DB59' }]));
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });

    const dbMcSpan = makeEl('span', { text: '$310K' });
    const dbHdr = makeEl('div', {}, makeEl('span', { text: '市值' }), dbMcSpan);
    const dbRowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1400 }, makeEl('div', { className: 'flex-1' }, dbHdr));
    const dbWrapper = makeEl('div', { className: 'page-wrapper' }, dbRowHost);
    bodyEl.append(dbWrapper);

    vm.runInNewContext(readText('debot-prefs.js'), ctx);
    vm.runInNewContext(readText('debot-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-debot-sidebar', 'xxyy');
    await ctx.xxDebotPrefs.watch((m, l, p, opts) => ctx.xxDebotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    const dbAside = dbRowHost.querySelector('aside[data-xxdb-sb]');
    const readDbSub = () => dbAside.querySelector('[data-xxdb-sb-part="sub"]')?.textContent || '';
    assert.ok(readDbSub().includes('$310K'), `Initial live header MC $310K, got "${readDbSub()}"`);

    // Dispatch __xxdbTap WS update
    ctx.window.dispatchEvent({
      type: 'message',
      origin: 'https://debot.ai',
      data: { __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', body: { chain: 'solana', address: 'SoDb59', mkt_cap: 365000, percent_24h: 0.25 } }
    });
    assert.ok(readDbSub().includes('$365K'), `DeBot __xxdbTap WS tick updates MC to $365K, got "${readDbSub()}"`);

    // Live token header DOM mutation pushes updated MC within ~60ms
    dbMcSpan.textContent = '$392K';
    const dbMainObs = dbMos.find(o => o.target === dbWrapper || o.target === bodyEl);
    assert.ok(dbMainObs, 'DeBot sidebar attaches MutationObserver on .page-wrapper');
    dbMainObs.cb([{ type: 'characterData', target: dbMcSpan }]);
    await tick(60);
    assert.ok(readDbSub().includes('$392K'), `DeBot MutationObserver pushes live header MC $392K, got "${readDbSub()}"`);
    ctx.xxDebotSidebarSync(false);
  }
});

// 60. Audit regressions: WS/DOM ping-pong, frameFeed chain guard, Ave WS list classification, GMGN mainDoc/recent ticks, DeBot SharedWorker + WS streams
await checkAsync('Audit regressions: WS/DOM ping-pong guards, BasedBot frameFeed/ca/track-down, Ave WS list isolation & row reuse, GMGN liveWsMetrics, DeBot SharedWorker', async () => {
  const tick = (ms = 25) => new Promise(r => setTimeout(r, ms));

  // (1) BasedBot: frameFeed='trending' must NOT become chain='trending'; unchanged DOM must NOT overwrite newer WS; track/monitor down preserved; raw.ca supported; row DOM reused
  {
    const blobAddr = '0x547a2a9c5af6e4372ead794e80eaf3f42dbbaaac';
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: `/token/elysium/${blobAddr}`,
      origin: 'https://basedbot.app',
      hostname: 'basedbot.app'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    const mos = [];
    ctx.MutationObserver = class {
      constructor(cb) { this.cb = cb; this.target = null; }
      observe(target) { this.target = target; mos.push(this); }
      disconnect() {}
    };
    ctx.chrome = makeChromeStore({
      basedbot_sidebarColsVer: 1,
      basedbot_sidebarCols: [
        { id: 'c1', tabs: ['fav', 'trending', 'track', 'monitor'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    ctx.localStorage.setItem('axiom_watchlist', JSON.stringify([{ address: blobAddr, chain: 99901, symbol: 'BLOB', addedAt: 1 }]));
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });

    const mcSpan = makeEl('span', { text: '$581.7K' });
    const hdrWrap = makeEl('div', {}, makeEl('h1', { text: 'BLOB' }), makeEl('span', { text: '市值' }), mcSpan);
    const rowHost = makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1', clientWidth: 1600 }, makeEl('div', { className: 'flex-1 min-w-0' }, hdrWrap));
    const nextRoot = makeEl('div', { attrs: { id: '__next' } }, makeEl('div', {}, makeEl('div', {}), makeEl('div', {}), rowHost));
    bodyEl.append(nextRoot);

    vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    await ctx.xxBasedbotPrefs.watch((m, l, p, opts) => ctx.xxBasedbotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    const bh = ctx.xxBasedbotSidebarHelpers;
    const aside = rowHost.querySelector('aside[data-xxbb-sb]');
    const firstRowBefore = aside.querySelector('a[data-xxbb-sb-kind="token"]');

    // Seed track & monitor caches with positive buy / inflow
    bh.saveCache('elysium', 'track', [{ kind: 'track', id: 'tr60', chain: 'elysium', addr: blobAddr, symbol: 'BLOB', href: `/token/elysium/${blobAddr}`, side: 'buy', down: false, amount: '1 HYPE', mc: '$581.7K', tsMs: Date.now() }]);
    bh.saveCache('elysium', 'monitor', [{ kind: 'monitor', id: `elysium:${blobAddr}`, chain: 'elysium', addr: blobAddr, title: 'BLOB', href: `/token/elysium/${blobAddr}`, value: '+$5K', pct: '+$5K', down: false, mc: '$581.7K', wallets: [{ address: '0xW1', remark: 'W1', action: 'Buy' }] }]);

    // WS tick with raw.ca and negative 24h pct + frameFeed='trending' (must resolve chain to elysium, NOT 'trending')
    assert.equal(bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', frameFeed: 'trending',
      body: { ca: blobAddr, market_cap_usd: 612400, price_change_24h: -15 }
    }, ctx.window, 'https://basedbot.app'), true);

    assert.equal(bh.getCache('trending', 'trending'), null, 'frameFeed="trending" must NEVER pollute chain="trending"');
    const favRowAfterWs = aside.querySelector('a[data-xxbb-sb-kind="token"]');
    assert.equal(favRowAfterWs, firstRowBefore, 'BasedBot live WS update must patch token row DOM node in-place');
    assert.ok((favRowAfterWs.querySelector('[data-xxbb-sb-part="sub"]')?.textContent || '').includes('$612.4K'));
    assert.equal(bh.getCache('elysium', 'track')?.[0]?.down, false, 'WS negative token pct must NOT flip track buy down=false');
    assert.equal(bh.getCache('elysium', 'monitor')?.[0]?.down, false, 'WS negative token pct must NOT flip monitor positive inflow down=false');

    // Unrelated DOM mutation where header still shows unchanged $581.7K must NOT overwrite fresher WS $612.4K
    const rootObs = mos.find(o => o.target === nextRoot || o.target === bodyEl);
    rootObs.cb([{ type: 'childList', target: hdrWrap }]);
    await tick(60);
    assert.ok((aside.querySelector('a[data-xxbb-sb-kind="token"] [data-xxbb-sb-part="sub"]')?.textContent || '').includes('$612.4K'), 'Unchanged DOM header must NOT clobber fresher WS $612.4K');

    // Real DOM header change to $635K DOES update sidebar
    mcSpan.textContent = '$635K';
    rootObs.cb([{ type: 'characterData', target: mcSpan }]);
    await tick(60);
    assert.ok((aside.querySelector('a[data-xxbb-sb-kind="token"] [data-xxbb-sb-part="sub"]')?.textContent || '').includes('$635K'), 'Genuine DOM header change updates sidebar to $635K');
    ctx.xxBasedbotSidebarSync(false);
  }

  // (2) Ave.ai: subdomain WS host allowed, WS token array must NOT pollute track/monitor/twitter, DOM ping-pong prevented, 5m/1h header parsed, row DOM reused
  {
    const avPosted = [];
    class MockAvWS {
      constructor(url) { this.url = url; this._l = {}; }
      addEventListener(t, fn) { (this._l[t] ||= []).push(fn); }
      emitMessage(data) { for (const fn of this._l.message || []) fn({ data }); }
    }
    const avTapWin = {
      location: { origin: 'https://ave.ai', href: 'https://ave.ai/token/SoAve60-solana', hostname: 'ave.ai' },
      fetch: async () => ({ ok: true, status: 200, clone() { return this; }, text: async () => '{}' }),
      XMLHttpRequest: class { open() {} send() {} addEventListener() {} },
      WebSocket: MockAvWS,
      postMessage: (msg, origin) => avPosted.push({ msg, origin })
    };
    avTapWin.top = avTapWin;
    const avTapCtx = { window: avTapWin, fetch: avTapWin.fetch, XMLHttpRequest: avTapWin.XMLHttpRequest, WebSocket: MockAvWS, URL, URLSearchParams, Response, globalThis: null };
    avTapCtx.globalThis = avTapCtx;
    vm.runInNewContext(readText('ave-tap.js'), avTapCtx);

    const subWs = new avTapCtx.window.WebSocket('wss://wss.ccwlsc.com/ws');
    subWs.emitMessage('{"token":"SoAve60","market_cap":450000}');
    assert.equal(avPosted.length, 1, 'ave-tap.js allows subdomain of AVE_API_ORIGINS');

    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/SoAve60-solana',
      origin: 'https://ave.ai',
      hostname: 'ave.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    const avMos = [];
    ctx.MutationObserver = class {
      constructor(cb) { this.cb = cb; this.target = null; }
      observe(target) { this.target = target; avMos.push(this); }
      disconnect() {}
    };
    ctx.chrome = makeChromeStore({
      ave_sidebarColsVer: 1,
      ave_sidebarCols: [
        { id: 'c1', tabs: ['recent', 'track', 'monitor'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    const avMcSpan = makeEl('span', { text: '$400K' });
    const avHdr = makeEl('div', { className: 'token-header' },
      makeEl('h1', { text: 'AV60' }),
      makeEl('span', { text: 'Market Cap' }), avMcSpan,
      makeEl('span', { text: '5m' }), makeEl('span', { text: '+3.2%' }),
      makeEl('span', { text: '1h' }), makeEl('span', { text: '+9.5%' }),
      makeEl('span', { text: '24h' }), makeEl('span', { text: '+18%' })
    );
    const avHost = makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, makeEl('div', { className: 'flex-1 min-w-0' }, avHdr));
    bodyEl.append(makeEl('main', { clientWidth: 1400 }, avHost));

    vm.runInNewContext(readText('ave-prefs.js'), ctx);
    vm.runInNewContext(readText('ave-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
    await ctx.xxAvePrefs.watch((m, l, p, opts) => ctx.xxAveSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    const ah = ctx.xxAveSidebarHelpers;
    const rowBefore = avHost.querySelector('a[data-xxav-sb-kind="token"]');
    const recent0 = ah.getCache('all', 'recent')?.[0];
    assert.equal(recent0?.pct5m, '+3.2%', 'Ave header parses 5m %');
    assert.equal(recent0?.pct1h, '+9.5%', 'Ave header parses 1h %');

    // Batch WS token list must update token meta WITHOUT creating fake track/monitor/twitter entries
    ah.handleTapMessage({
      origin: 'https://ave.ai',
      source: ctx.window,
      data: {
        __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
        body: { data: [{ token: 'SoAve60', chain: 'solana', symbol: 'AV60', title: 'AV60', market_cap: 510000, price_change: 21 }] }
      }
    });
    assert.equal(ah.getCache('all', 'track'), null, 'Batch token WS list must NOT fabricate track rows');
    assert.equal(ah.getCache('all', 'monitor'), null, 'Batch token WS list must NOT fabricate monitor rows');
    assert.equal(ah.getCache('all', 'twitter'), null, 'Batch token WS list must NOT fabricate twitter rows');
    const rowAfter = avHost.querySelector('a[data-xxav-sb-kind="token"]');
    assert.equal(rowAfter, rowBefore, 'Ave live WS update must patch token row DOM node in-place');
    assert.ok((rowAfter.querySelector('[data-xxav-sb-part="sub"]')?.textContent || '').includes('$510K'));

    // Unrelated DOM mutation where header still shows $400K must NOT clobber WS $510K
    avMos[0].cb([{ type: 'childList', target: avHdr }]);
    await tick(60);
    assert.ok((avHost.querySelector('[data-xxav-sb-part="sub"]')?.textContent || '').includes('$510K'), 'Unchanged Ave DOM header must NOT overwrite fresher WS $510K');
    ctx.xxAveSidebarSync(false);
  }

  // (3) GMGN: WS ticks update value/down & survive pollAll(recent), mainDocObserver watches data-xx-metrics, pollAll(canUseMainDocTrack) not blocked 20s
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/sol/token/SoGmgn60',
      origin: 'https://gmgn.ai',
      hostname: 'gmgn.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    let moInitOpts = null;
    ctx.MutationObserver = class {
      constructor(cb) { this.cb = cb; }
      observe(_t, opts) { moInitOpts = opts; }
      disconnect() {}
    };
    ctx.localStorage.setItem('KEY_RECENT_VIEW_TOKENS', JSON.stringify([{ chain: 'sol', address: 'SoGmgn60', symbol: 'GM60', mcp: 500000, price_change_percent24h: 10 }]));
    ctx.chrome = makeChromeStore({
      sidebarColsVer: 1,
      sidebarCols: [{ id: 'c1', tabs: ['recent'], active: 'recent', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }]
    });
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    bodyEl.append(makeEl('main', { clientWidth: 1400 }, makeEl('div', {})));

    vm.runInNewContext(readText('prefs.js'), ctx);
    vm.runInNewContext(readText('sidebar.js'), ctx);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));
    const gh = ctx.xxSidebarHelpers;

    assert.equal(Boolean(moInitOpts?.attributes && moInitOpts?.attributeFilter?.includes('data-xx-metrics')), true, 'GMGN mainDocObserver must observe data-xx-metrics attributes');
    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200, transport: 'ws',
      path: '/ws', search: '', frameFeed: '', xTab: '', ts: Date.now(),
      body: { chain: 'sol', address: 'SoGmgn60', mc: 880000, price_change_percent24h: -12 }
    }, ctx.window, 'https://gmgn.ai');
    const recItem = gh.getCache('sol', 'recent')?.[0];
    assert.equal(recItem?.mc, '$880K');
    assert.equal(recItem?.value, '-12%', 'GMGN WS tick updates value alongside pct24h');
    assert.equal(recItem?.down, true, 'GMGN WS tick updates down flag');

    // pollAll() on recent must preserve fresher WS $880K over stale KEY_RECENT_VIEW_TOKENS ($500K)
    gh.pollAll();
    assert.equal(gh.getCache('sol', 'recent')?.[0]?.mc, '$880K', 'pollAll(recent) must retain live WS MC');
    ctx.xxSidebarSync(false);
  }

  // (4) DeBot: SharedWorker tap + WS track/monitor/twitter handling + DOM ping-pong guard
  {
    const swPosted = [];
    class MockPort {
      constructor() { this._l = {}; }
      addEventListener(t, fn) { (this._l[t] ||= []).push(fn); }
      emit(data) { for (const fn of this._l.message || []) fn({ data }); }
    }
    class MockSharedWorker {
      constructor(url) { this.url = url; this.port = new MockPort(); }
    }
    class MockDbWS {
      constructor(url) { this.url = url; this._l = {}; }
      addEventListener(t, fn) { (this._l[t] ||= []).push(fn); }
    }
    const dbChartEnv = createTestDomEnv({ pathname: '/token/solana/SoDb60', origin: 'https://debot.ai', hostname: 'debot.ai' });
    dbChartEnv.ctx.window.WebSocket = MockDbWS;
    dbChartEnv.ctx.window.SharedWorker = MockSharedWorker;
    dbChartEnv.ctx.window.postMessage = (msg, origin) => swPosted.push({ msg, origin });
    dbChartEnv.ctx.WebSocket = MockDbWS;
    dbChartEnv.ctx.SharedWorker = MockSharedWorker;
    vm.runInNewContext(readText('debot-chart.js'), dbChartEnv.ctx);

    const sw = new dbChartEnv.ctx.window.SharedWorker('/portal-ws');
    sw.port.emit(JSON.stringify({ address: 'SoDb60', mkt_cap: 420000 }));
    assert.equal(swPosted.length, 1, 'debot-chart.js must passively tap same-origin SharedWorker port messages');
    assert.equal(swPosted[0].msg.__xxdbTap, 1);

    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/SoDb60',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      debot_sidebarColsVer: 1,
      debot_sidebarCols: [
        { id: 'c1', tabs: ['recent', 'track'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    ctx.localStorage.setItem('history_bar', JSON.stringify([{ chain: 'solana', address: 'SoDb60', symbol: 'DB60' }]));
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });

    const dbMcSpan = makeEl('span', { text: '$310K' });
    const dbRowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1400 }, makeEl('div', { className: 'flex-1' }, makeEl('div', {}, makeEl('span', { text: '市值' }), dbMcSpan)));
    bodyEl.append(makeEl('div', { className: 'page-wrapper' }, dbRowHost));

    vm.runInNewContext(readText('debot-prefs.js'), ctx);
    vm.runInNewContext(readText('debot-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-debot-sidebar', 'xxyy');
    await ctx.xxDebotPrefs.watch((m, l, p, opts) => ctx.xxDebotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    const dh = ctx.xxDebotSidebarHelpers;
    ctx.window.dispatchEvent({
      type: 'message',
      origin: 'https://debot.ai',
      data: { __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', body: { chain: 'solana', address: 'SoDb60', mkt_cap: 365000, percent_24h: 0.25 } }
    });
    // pollAll() seeing unchanged $310K DOM must NOT clobber fresher WS $365K
    dh.pollAll();
    const dbSub = dbRowHost.querySelector('[data-xxdb-sb-part="sub"]')?.textContent || '';
    assert.ok(dbSub.includes('$365K'), `DeBot pollAll() with unchanged DOM must retain WS $365K, got "${dbSub}"`);

    // WS track payload must NOT synthesize rows directly into track cache
    ctx.window.dispatchEvent({
      type: 'message',
      origin: 'https://debot.ai',
      data: {
        __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
        body: { transactions: [{ chain: 'solana', token: 'SoDb60', token_symbol: 'DB60', trader: 'SolWallet60', op: 'buy', amount_sol: 2.5, timestamp: Math.floor(Date.now() / 1000) }] }
      }
    });
    assert.equal(dh.getCache('solana', 'track'), null, 'DeBot WS track trade must NOT synthesize bare rows directly in track cache');
    ctx.xxDebotSidebarSync(false);
  }
});

// 61. Live Chrome bundle transport parity: BasedBot Worker batch & pool map, Ave Comlink MessageChannel/pricev2/tx, DeBot document_start tap & JS Object SharedWorker.port
await checkAsync('Live Worker/Comlink/SharedWorker JS-object streams across BasedBot, Ave.ai, and DeBot', async () => {
  const tick = (ms = 25) => new Promise(r => setTimeout(r, ms));

  // (1) BasedBot dedicated Worker ({ t: "init", url } + { t: "messages", batch }) + pool->token map + tracked from_address + untracked SWAP_INSERT + SOCIAL_POST
  {
    const bbPosted = [];
    class MockWorker {
      constructor(url) {
        this.url = url;
        this._l = {};
        MockWorker.instances.push(this);
      }
      postMessage(msg) { this._lastOut = msg; }
      addEventListener(t, fn) { (this._l[t] ||= []).push(fn); }
      emit(data) { for (const fn of this._l.message || []) fn({ data }); }
    }
    MockWorker.instances = [];
    const bbWin = {
      location: { origin: 'https://basedbot.app', href: 'https://basedbot.app/token/elysium/0xTok61', hostname: 'basedbot.app' },
      fetch: async () => ({ ok: true, status: 200, clone() { return this; }, text: async () => '{}' }),
      XMLHttpRequest: class { open() {} send() {} addEventListener() {} },
      Worker: MockWorker,
      postMessage: (msg, origin) => bbPosted.push({ msg, origin })
    };
    bbWin.top = bbWin;
    const bbTapCtx = { window: bbWin, fetch: bbWin.fetch, XMLHttpRequest: bbWin.XMLHttpRequest, Worker: MockWorker, URL, URLSearchParams, Response, globalThis: null };
    bbTapCtx.globalThis = bbTapCtx;
    vm.runInNewContext(readText('basedbot-tap.js'), bbTapCtx);

    const wOk = new bbTapCtx.window.Worker('/_next/static/chunks/ws-worker.js');
    assert.equal(wOk instanceof MockWorker, true, 'Wrapped BasedBot Worker preserves instanceof');
    wOk.postMessage({ t: 'init', url: 'wss://ws.basedbot.app?token=secret61', binaryV3: true });

    const wBad = new bbTapCtx.window.Worker('/_next/static/chunks/ws-worker.js');
    wBad.postMessage({ t: 'init', url: 'wss://evil.example/ws' });
    wBad.emit({ t: 'messages', batch: [{ type: 'POOL_UPDATE', data: { address: '0xTok61', market_cap_usd: 999999 } }] });
    assert.equal(bbPosted.length, 0, 'Worker initialized with foreign WS URL must be blocked');

    wOk.emit({
      t: 'messages',
      batch: [
        { type: 'PING' },
        { type: 'POOL_INSERT', data: { pool_address: '0xPool61', token_address: '0xTok61', chain_id: 99901, symbol: 'B61', market_cap_usd: 400000, price_usd: 0.0004 } },
        { type: 'POOL_UPDATE', data: { address: '0xPool61', market_cap_usd: 485000, price_change_24h: 22.5 } },
        { type: 'SWAP_INSERT', data: { pool_address: '0xPool61', token_address: '0xTok61', from_address: '0xTracked61', side: 'buy', valueUsd: 950, market_cap_usd: 490000 } },
        { type: 'SWAP_INSERT', data: { pool_address: '0xPool61', token_address: '0xTok61', from_address: '0xRandomTrader61', maker: '0xRandomMaker61', side: 'sell', valueUsd: 100, price_usd: 0.00051 } },
        { type: 'SWAP_INSERT', data: { pool_address: '0xPool61', token_address: '0xTok61', from_address: '0xOther61', recipient: '0xTracked61', side: 'buy', valueUsd: 420, transactionHash: '0xTxRecip61', price_usd: 0.00051 } },
        { type: 'TOKEN_METADATA_UPDATE', data: { token_address: '0xTok61', symbol: 'BLOB61' } },
        { type: 'SOCIAL_POST', data: { author: { displayName: 'AlphaX', handle: 'alphax' }, text: 'Watching $BLOB61', postedAt: Date.now() } }
      ]
    });
    assert.equal(bbPosted.length, 1, 'basedbot-tap.js must forward Worker { t: "messages", batch }');
    assert.equal(bbPosted[0].msg.transport, 'ws');
    assert.equal(bbPosted[0].msg.search.includes('token='), false, 'BasedBot Worker WS URL strips secret query keys');
    assert.equal(bbPosted[0].msg.body.batch.some(x => x.type === 'PING'), false, 'PING items stripped from Worker batch');

    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/elysium/0xTok61',
      origin: 'https://basedbot.app',
      hostname: 'basedbot.app'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      basedbot_sidebarColsVer: 1,
      basedbot_sidebarCols: [
        { id: 'c1', tabs: ['fav', 'track', 'twitter'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    const lsStore = new Map();
    ctx.localStorage = {
      get length() { return lsStore.size; },
      key: i => Array.from(lsStore.keys())[i] ?? null,
      getItem: k => (lsStore.has(k) ? lsStore.get(k) : null),
      setItem: (k, v) => { lsStore.set(k, String(v)); },
      removeItem: k => { lsStore.delete(k); }
    };
    ctx.window.localStorage = ctx.localStorage;
    ctx.localStorage.setItem('trackerBoot:w:1', JSON.stringify([{ address: '0xTracked61', label: 'AlphaWallet61' }]));
    ctx.localStorage.setItem('axiom_watchlist', JSON.stringify([{ address: '0xTok61', chain: 99901, symbol: 'B61', addedAt: 1 }]));
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    const rowHost = makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1', clientWidth: 1600 }, makeEl('div', { className: 'flex-1 min-w-0' }));
    bodyEl.append(makeEl('div', { attrs: { id: '__next' } }, rowHost));

    vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    await ctx.xxBasedbotPrefs.watch((m, l, p, opts) => ctx.xxBasedbotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    const bh = ctx.xxBasedbotSidebarHelpers;
    assert.equal(bh.handleBasedbotTapMessage(bbPosted[0].msg, ctx.window, 'https://basedbot.app'), true);
    const favSub = rowHost.querySelector('a[data-xxbb-sb-kind="token"] [data-xxbb-sb-part="sub"]')?.textContent || '';
    const favPct = rowHost.querySelector('a[data-xxbb-sb-kind="token"] [data-xxbb-sb-part="pct"]')?.textContent || '';
    assert.ok(favSub.includes('$510K'), `Expected pool->token & price_usd*supply MC $510K, got "${favSub}"`);
    assert.equal(favPct, '+22.5%', 'POOL_UPDATE price_change_24h updates pct24h');
    const trCache = bh.getCache('all', 'track') || [];
    assert.equal(trCache.length, 0, 'BasedBot WS SWAP_INSERT must NOT synthesize track rows into Track cache');
    assert.equal((bh.getCache('all', 'twitter_all') || []).length, 1, 'Worker SOCIAL_POST populates twitter_all');
    ctx.xxBasedbotSidebarSync(false);
  }

  // (2) Ave.ai Comlink Worker (MessageChannel/MessagePort) + pricev2/tx/simple_tx/gold_signal + React MessageChannel isolation
  {
    const avTapSrc = readText('ave-tap.js');
    assert.equal(/postMessage\([^)]*,\s*['"]\*['"]\s*\)/.test(avTapSrc), false, 'ave-tap.js must NEVER use wildcard "*"');
    assert.equal(/\bsetRequestHeader\b|\bgetAllResponseHeaders\b|\bgetResponseHeader\b|document\.cookie|\blocalStorage\b/.test(avTapSrc), false, 'ave-tap.js must never access headers, cookies, or localStorage');

    const avPosted = [];
    class MockPort {
      constructor() { this._l = {}; this.started = false; }
      postMessage() {}
      addEventListener(t, fn) { (this._l[t] ||= []).push(fn); }
      start() { this.started = true; }
      emit(data) { for (const fn of this._l.message || []) fn({ data }); }
    }
    class MockMC {
      constructor() { this.port1 = new MockPort(); this.port2 = new MockPort(); }
    }
    class MockAvWorker {
      constructor(url) { this.url = url; this._l = {}; }
      postMessage() {}
      addEventListener(t, fn) { (this._l[t] ||= []).push(fn); }
    }
    const avTapWin = {
      location: { origin: 'https://ave.ai', href: 'https://ave.ai/token/SoAve61-solana', hostname: 'ave.ai' },
      fetch: async () => ({ ok: true, status: 200, clone() { return this; }, text: async () => '{}' }),
      XMLHttpRequest: class { open() {} send() {} addEventListener() {} },
      MessageChannel: MockMC,
      Worker: MockAvWorker,
      postMessage: (msg, origin) => avPosted.push({ msg, origin })
    };
    avTapWin.top = avTapWin;
    const avTapCtx = { window: avTapWin, fetch: avTapWin.fetch, XMLHttpRequest: avTapWin.XMLHttpRequest, MessageChannel: MockMC, Worker: MockAvWorker, URL, URLSearchParams, Response, globalThis: null };
    avTapCtx.globalThis = avTapCtx;
    vm.runInNewContext(avTapSrc, avTapCtx);

    // Unrelated React scheduler MessageChannel must NOT be tapped
    const reactMc = new avTapCtx.window.MessageChannel();
    reactMc.port1.emit({ type: 'APPLY', argumentList: [{ event: 'pricev2', data: { prices: [{ token: 'SoReact', price_change: 99 }] } }] });
    assert.equal(avPosted.length, 0, 'Non-Worker MessageChannel ports must never be tapped');

    // Comlink Worker channel
    const wsMc = new avTapCtx.window.MessageChannel();
    const avWorker = new avTapCtx.window.Worker('/assets/ws.worker-C4rGGbZb.js');
    avWorker.postMessage({ id: 1, type: 'APPLY', argumentList: [{ type: 'HANDLER', value: wsMc.port2 }] }, [wsMc.port2]);
    assert.equal(wsMc.port1.started, false, 'ave-tap.js must NOT call port.start()');

    // Skips Comlink RETURN, auth, and error 10001 envelopes
    wsMc.port1.emit({ id: 1, type: 'RETURN', value: { type: 'RAW', value: true } });
    wsMc.port1.emit({ type: 'APPLY', argumentList: [{ event: 'auth', data: { ave_token: 'secret' } }] });
    wsMc.port1.emit({ type: 'APPLY', argumentList: [{ event: 'pricev2', status: 10001, data: '10001' }] });
    assert.equal(avPosted.length, 0, 'Comlink RETURN, auth, and 10001 error frames must be ignored');

    // Emits pricev2, tx, simple_tx, gold_signal
    wsMc.port1.emit({
      type: 'APPLY',
      argumentList: [{
        event: 'pricev2',
        data: {
          prices: [
            { token: 'SoAve61', chain: 'solana', pair: 'Pair61', uprice: 0.0006, price_change: 40, is_main_pair: true },
            { token: 'SoAve61', chain: 'solana', pair: 'PairLow61', uprice: 0.0001, price_change: -90, is_main_pair: false }
          ]
        }
      }]
    });
    wsMc.port1.emit({ type: 'APPLY', argumentList: [{ event: 'tx', data: { tx: { token: 'SoAve61', chain: 'solana', mcap: 625000, side: 'buy', maker: 'Random61', amount_usd: 400 } } }] });
    wsMc.port1.emit({ type: 'APPLY', argumentList: [{ event: 'simple_tx', data: { msg: { token: 'SoAve61', chain: 'solana', symbol: 'AV61', wallet_address: 'FavWallet61', address_remark: 'Fav61', side: 'buy', native_amount: 4.5, tx_hash: 'tx61' } } }] });
    wsMc.port1.emit({ type: 'APPLY', argumentList: [{ event: 'gold_signal', data: { token: 'SoAve61', chain: 'solana', symbol: 'AV61', signal_type: 'Gold', inflow_usd: 12000 } }] });

    // Multi-arg Comlink APPLY + RAW JSON string + chained sub-proxy MessagePort transfer
    const subMc = new avTapCtx.window.MessageChannel();
    const cbMc = new avTapCtx.window.MessageChannel();
    avWorker.postMessage({ id: 2, type: 'GET', path: ['socket'] }, [subMc.port2]);
    subMc.port1.postMessage({ id: 3, type: 'APPLY', argumentList: [{ type: 'HANDLER', value: cbMc.port2 }] }, [cbMc.port2]);
    cbMc.port1.emit({
      type: 'APPLY',
      argumentList: [
        { type: 'RAW', value: 'mcap_notify' },
        { type: 'RAW', value: { data: { token: 'SoAve61', chain: 'solana', market_cap: 650000 } } }
      ]
    });
    cbMc.port1.emit({
      type: 'APPLY',
      argumentList: [{
        type: 'RAW',
        value: JSON.stringify({ event: 'monitor_unified', data: { msg: JSON.stringify({ token: 'SoAve61', chain: 'solana', symbol: 'AV61', wallet_address: 'FavWallet61', side: 'sell', native_amount: 1.5, tx_hash: 'txMon61' }) } })
      }]
    });
    assert.equal(avPosted.length, 6, 'ave-tap.js must unwrap Comlink APPLY, multi-arg, RAW string, and chained MessagePort');
    assert.equal(avPosted[0].msg.event, 'pricev2');
    assert.equal(avPosted[4].msg.event, 'mcap_notify');

    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/SoAve61-solana',
      origin: 'https://ave.ai',
      hostname: 'ave.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      ave_sidebarColsVer: 1,
      ave_sidebarCols: [
        { id: 'c1', tabs: ['recent', 'track', 'monitor'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    const avHost = makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, makeEl('div', { className: 'flex-1 min-w-0' }));
    bodyEl.append(makeEl('main', { clientWidth: 1400 }, avHost));
    vm.runInNewContext(readText('ave-prefs.js'), ctx);
    vm.runInNewContext(readText('ave-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
    await ctx.xxAvePrefs.watch((m, l, p, opts) => ctx.xxAveSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    const ah = ctx.xxAveSidebarHelpers;
    // Seed initial recent token with market_cap & current_price_usd (supply = 1e9)
    const seeded = ah.normalizeAveTokenRecord({ token: 'SoAve61', chain: 'solana', symbol: 'AV61', market_cap: 500000, current_price_usd: 0.0005, price_change: 10 }, 'solana');
    ah.saveCache('all', 'recent', [seeded]);
    ah.pollAll();

    // 1. pricev2 updates MC via uprice*supply ($600K) and pct24h (+40%) while ignoring is_main_pair: false (-90%)
    ah.handleTapMessage({ origin: 'https://ave.ai', source: ctx.window, data: avPosted[0].msg });
    const recAfterPrice = ah.getCache('all', 'recent')?.[0];
    assert.equal(recAfterPrice?.mc, '$600K', 'Ave pricev2 updates MC via uprice * implied supply');
    assert.equal(recAfterPrice?.pct24h, '+40%', 'Ave pricev2 updates pct24h and ignores is_main_pair:false');
    assert.ok((avHost.querySelector('[data-xxav-sb-part="sub"]')?.textContent || '').includes('$600K'), 'Ave rendered DOM row updates to $600K');
    assert.equal(ah.getCache('all', 'track'), null, 'pricev2 must never fabricate Track rows');

    // 2. untracked tx updates MC ($625K) without polluting Track
    ah.handleTapMessage({ origin: 'https://ave.ai', source: ctx.window, data: avPosted[1].msg });
    assert.equal(ah.getCache('all', 'recent')?.[0]?.mc, '$625K', 'Ave tx data.tx updates MC via tx traversal');
    assert.equal(ah.getCache('all', 'track'), null, 'Untracked pair tx must NOT pollute favorite-wallet Track');

    // 3. simple_tx, gold_signal, monitor_unified, and tracked tx must NOT fabricate WS Track/Monitor rows while mcap_notify still updates token meta/recent
    ah.handleTapMessage({ origin: 'https://ave.ai', source: ctx.window, data: avPosted[2].msg });
    assert.equal(ah.getCache('all', 'track'), null, 'simple_tx must NOT fabricate synthetic Track rows');
    ah.handleTapMessage({ origin: 'https://ave.ai', source: ctx.window, data: avPosted[3].msg });
    assert.equal(ah.getCache('all', 'monitor'), null, 'gold_signal must NOT fabricate synthetic Monitor rows');
    ah.handleTapMessage({ origin: 'https://ave.ai', source: ctx.window, data: avPosted[4].msg });
    assert.equal(ah.getCache('all', 'recent')?.[0]?.mc, '$650K', 'Multi-arg Comlink mcap_notify updates MC to $650K');
    assert.equal(ah.getCache('all', 'recent')?.[0]?.mcNum, 650000, 'applyRememberedTokenMeta updates mcNum consistently');
    ah.handleTapMessage({ origin: 'https://ave.ai', source: ctx.window, data: avPosted[5].msg });
    assert.equal(ah.getCache('all', 'track'), null, 'Stringified monitor_unified must NOT fabricate synthetic Track rows');
    ah.handleTapMessage({
      origin: 'https://ave.ai',
      source: ctx.window,
      data: { __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'tx', body: { event: 'tx', data: { tx: { pair: 'Pair61', chain: 'solana', wallet_address: 'FavWallet61', side: 'buy', native_amount: 2.0, tx_hash: 'txPair61' } } } }
    });
    assert.equal(ah.getCache('all', 'track'), null, 'Pair-only WS tx must NOT fabricate synthetic Track rows');
    ctx.xxAveSidebarSync(false);
  }

  // (3) DeBot debot-tap.js (document_start) + JS Object SharedWorker.port + debot-chart.js no double-wrap + debot-sidebar.js args traversal & price ratio MC
  {
    const dbTapSrc = readText('debot-tap.js');
    assert.equal(/postMessage\([^)]*,\s*['"]\*['"]\s*\)/.test(dbTapSrc), false, 'debot-tap.js must NEVER use wildcard "*"');
    assert.equal(/\bsetRequestHeader\b|\bgetAllResponseHeaders\b|\bgetResponseHeader\b|document\.cookie|\blocalStorage\b/.test(dbTapSrc), false, 'debot-tap.js must never access headers, cookies, or localStorage');

    const dbPosted = [];
    class MockDbPort {
      constructor() { this._l = {}; this.started = false; }
      addEventListener(t, fn) { (this._l[t] ||= []).push(fn); }
      start() { this.started = true; }
      emit(data) { for (const fn of this._l.message || []) fn({ data }); }
    }
    class MockDbSW {
      constructor(url) { this.url = url; this.port = new MockDbPort(); }
    }
    class MockDbWS {
      constructor(url) { this.url = url; this._l = {}; }
      addEventListener(t, fn) { (this._l[t] ||= []).push(fn); }
    }
    const dbEnv = createTestDomEnv({ pathname: '/token/solana/SoDb61', origin: 'https://debot.ai', hostname: 'debot.ai' });
    dbEnv.ctx.window.top = dbEnv.ctx.window;
    dbEnv.ctx.window.WebSocket = MockDbWS;
    dbEnv.ctx.window.SharedWorker = MockDbSW;
    dbEnv.ctx.window.postMessage = (msg, origin) => dbPosted.push({ msg, origin });
    dbEnv.ctx.WebSocket = MockDbWS;
    dbEnv.ctx.SharedWorker = MockDbSW;

    // Load debot-tap.js at document_start, then debot-chart.js at document_idle
    vm.runInNewContext(dbTapSrc, dbEnv.ctx);
    vm.runInNewContext(readText('debot-chart.js'), dbEnv.ctx);

    const sw = new dbEnv.ctx.window.SharedWorker('/assets/sharedSocketWorker-D21-8GFi.js', { name: 'portal-ws-shared-v2', type: 'module' });
    assert.equal(sw.port.started, false, 'debot-tap.js must NOT call port.start() on SharedWorker.port');
    sw.port.emit({ type: 'socket-event', kind: 'main', event: 'ping', args: [1] });
    assert.equal(dbPosted.length, 0, 'Heartbeat socket-event must be ignored');

    sw.port.emit({
      type: 'socket-event',
      kind: 'main',
      event: 'price-update',
      args: [[{ address: '501_SoDb61', mkt_cap: 450000, price: 0.0045, percent_24h: 0.15 }]]
    });
    assert.equal(dbPosted.length, 1, 'JS object socket-event emitted ONCE (no double-wrap between debot-tap.js and debot-chart.js)');
    assert.equal(dbPosted[0].msg.event, 'price-update');

    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/SoDb61',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      debot_sidebarColsVer: 1,
      debot_sidebarCols: [
        { id: 'c1', tabs: ['recent', 'track'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    ctx.localStorage.setItem('history_bar', JSON.stringify([{ chain: 'solana', address: 'SoDb61', symbol: 'DB61' }]));
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    const dbRowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1400 }, makeEl('div', { className: 'flex-1' }));
    bodyEl.append(makeEl('div', { className: 'page-wrapper' }, dbRowHost));

    vm.runInNewContext(readText('debot-prefs.js'), ctx);
    vm.runInNewContext(readText('debot-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-debot-sidebar', 'xxyy');
    await ctx.xxDebotPrefs.watch((m, l, p, opts) => ctx.xxDebotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    // 1. Dispatch price-update JS object envelope with args & 501_ chain prefix
    ctx.window.dispatchEvent({ type: 'message', origin: 'https://debot.ai', source: ctx.window, data: dbPosted[0].msg });
    const dbSub1 = dbRowHost.querySelector('[data-xxdb-sb-part="sub"]')?.textContent || '';
    const dbPct1 = dbRowHost.querySelector('[data-xxdb-sb-part="pct"]')?.textContent || '';
    assert.ok(dbSub1.includes('$450K'), `DeBot args traversal updates MC to $450K, got "${dbSub1}"`);
    assert.equal(dbPct1, '+15%', 'DeBot args traversal updates pct24h to +15%');

    // 2. Dispatch price-only update (0.0045 -> 0.0054 = +20% -> $540K) and verify pct24h (+15%) is preserved!
    ctx.window.dispatchEvent({
      type: 'message',
      origin: 'https://debot.ai',
      source: ctx.window,
      data: {
        __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'price-update',
        body: { type: 'socket-event', kind: 'main', event: 'price-update', args: [[{ address: '501_SoDb61', price: 0.0054 }]] }
      }
    });
    const dbSub2 = dbRowHost.querySelector('[data-xxdb-sb-part="sub"]')?.textContent || '';
    const dbPct2 = dbRowHost.querySelector('[data-xxdb-sb-part="pct"]')?.textContent || '';
    assert.ok(dbSub2.includes('$540K'), `DeBot price-only update derives MC $540K, got "${dbSub2}"`);
    assert.equal(dbPct2, '+15%', 'DeBot partial price update preserves existing +15% pct24h');

    // 3. Dispatch JSON-stringified price-update inside args with node.percent5m & uprice
    ctx.window.dispatchEvent({
      type: 'message',
      origin: 'https://debot.ai',
      source: ctx.window,
      data: {
        __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'price-update',
        body: { type: 'socket-event', kind: 'main', event: 'price-update', args: [JSON.stringify([{ address: '501_SoDb61', market_info: { uprice: 0.0063 }, percent5m: 0.08 }])] }
      }
    });
    const dbSub3 = dbRowHost.querySelector('[data-xxdb-sb-part="sub"]')?.textContent || '';
    assert.ok(dbSub3.includes('$630K'), `DeBot stringified args + uprice derives MC $630K, got "${dbSub3}"`);

    // 4. Dispatch portal wallet-tx inside args (must NOT fabricate synthetic Track rows)
    ctx.window.dispatchEvent({
      type: 'message',
      origin: 'https://debot.ai',
      source: ctx.window,
      data: {
        __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'wallet-tx',
        body: { type: 'socket-event', kind: 'portal', event: 'wallet-tx', args: [[{ chain: 'solana', token: 'SoDb61', token_symbol: 'DB61', trader: 'SolWallet61', op: 'buy', amount_sol: 3.2, timestamp: Math.floor(Date.now() / 1000) }]] }
      }
    });
    assert.equal(ctx.xxDebotSidebarHelpers.getCache('solana', 'track'), null, 'DeBot portal args wallet-tx must NOT synthesize Track rows from WS');
    ctx.xxDebotSidebarSync(false);
  }
});

// 62. GMGN TAP_FRESH_TTL_MS=2000, 300-item WS batch (newest wins), 1500ms storage memo, and touched-row rAF coalescing
await checkAsync('GMGN TAP_FRESH_TTL_MS=2000, WS/DOM ping-pong guard, 300-item WS batch, 1500ms storage memo & rAF row-patch coalescing', async () => {
  const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
    pathname: '/sol/token/SoGmgn62x0',
    origin: 'https://gmgn.ai',
    hostname: 'gmgn.ai'
  });
  doc.createElementNS = (_ns, tag) => makeEl(tag);
  ctx.navigator = { language: 'zh-CN' };
  ctx.setInterval = () => 1;
  ctx.clearInterval = () => {};

  const rafQueue = [];
  ctx.requestAnimationFrame = cb => { rafQueue.push(cb); return rafQueue.length; };
  ctx.cancelAnimationFrame = id => {
    const idx = id - 1;
    if (idx >= 0 && idx < rafQueue.length) rafQueue[idx] = null;
  };

  let warmGetCalls = 0;
  const origGetItem = ctx.localStorage.getItem;
  ctx.localStorage.getItem = k => {
    if (k === 'xxsb_warm_v2') warmGetCalls++;
    return origGetItem.call(ctx.localStorage, k);
  };

  const tokens62 = Array.from({ length: 10 }, (_, i) => ({
    chain: 'sol',
    address: `SoGmgn62x${i}`,
    symbol: `G62x${i}`,
    market_cap: 100000 + i * 1000,
    price_change_percent24h: 5 + i
  }));
  ctx.sessionStorage.setItem('xxsb_cache_v7', JSON.stringify({
    'sol:fav': tokens62.map((t, i) => ({
      kind: 'token', chain: 'sol', title: t.symbol, avatar: '', age: '1m',
      mc: `$${100 + i}K`, mcNum: 100000 + i * 1000,
      pct24h: `+${5 + i}%`, pct24hNum: 5 + i,
      pcts: { '24h': `+${5 + i}%` }, pctNums: { '24h': 5 + i },
      value: `+${5 + i}%`, pct: '', down: false, pctDown: false,
      href: `/sol/token/${t.address}`
    }))
  }));

  ctx.chrome = makeChromeStore({
    sidebarColsVer: 1,
    sidebarCols: [{
      id: 'c1', tabs: ['fav', 'track'], active: 'fav', collapsed: false, width: 296, xSub: 'all', cfg: false,
      chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' },
      tokSort: { period: '24h', dir: 'none' }
    }]
  });
  ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });

  let watchDomReads = 0;
  const watchDoc = {
    location: { pathname: '/watchlists', search: '?chain=sol' },
    readyState: 'complete',
    body: makeEl('body', {}, makeEl('main', {},
      makeEl('a', { attrs: { href: '/sol/token/SoGmgn62x0' } }, 'G62x0 $50K -9%')
    )),
    querySelector: s => watchDoc.body.querySelector(s),
    querySelectorAll: s => { watchDomReads++; return watchDoc.body.querySelectorAll(s); }
  };
  watchDoc.defaultView = ctx.window;

  const mainEl = makeEl('main', { clientWidth: 1400 }, makeEl('div', {}));
  bodyEl.append(mainEl);

  vm.runInNewContext(readText('prefs.js'), ctx);
  vm.runInNewContext(readText('sidebar.js'), ctx);
  await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));

  const gh = ctx.xxSidebarHelpers;
  assert.equal(gh.TAP_FRESH_TTL_MS, 2000, 'TAP_FRESH_TTL_MS must be 2000');

  // Verify frame DOM fallback at >2s vs skip at <2s, and WS/DOM ping-pong guard
  gh.frames.set('https://gmgn.ai/watchlists?chain=sol', {
    dataset: { xxsbFrame: 'fav', xxsbChain: 'sol', xxsbUrl: 'https://gmgn.ai/watchlists?chain=sol' },
    contentDocument: watchDoc,
    isConnected: true,
    remove() {}
  });
  gh.tapFreshAt.set('sol:fav', Date.now() - 1500);
  watchDomReads = 0;
  gh.pollAll();
  assert.equal(watchDomReads, 0, 'pollAll skips DOM read when tap age is 1.5s (< 2s)');

  // Send fresher WS tick for SoGmgn62x0 before tap expires
  assert.equal(gh.handleGmgnTapMessage({
    __xxsbTap: 1, v: 1, status: 200, transport: 'ws',
    path: '/ws', search: '', frameFeed: '', xTab: '', ts: Date.now(),
    body: { chain: 'sol', address: 'SoGmgn62x0', market_cap: 777000, price_change_percent24h: 44 }
  }, ctx.window, 'https://gmgn.ai'), true);

  // Expire tap (> 2s): DOM read runs, but older DOM $50K must NOT overwrite newer WS $777K
  gh.tapFreshAt.set('sol:fav', Date.now() - 2500);
  watchDomReads = 0;
  gh.pollAll();
  assert.ok(watchDomReads > 0, 'pollAll resumes DOM read after 2s TTL');
  const afterDomPoll = gh.getCache('sol', 'fav')?.find(it => it.href === '/sol/token/SoGmgn62x0');
  assert.equal(afterDomPoll?.mc, '$777K', 'WS/DOM ping-pong guard keeps newer WS $777K over stale DOM $50K');

  // Drain pending rAF before testing coalesced row-only patch
  while (rafQueue.length) {
    const fn = rafQueue.shift();
    if (typeof fn === 'function') fn();
  }

  const aside = mainEl.querySelector('aside[data-xxsb]');
  const rowsBefore = aside.querySelectorAll('a[data-xxsb-kind="token"]');
  assert.equal(rowsBefore.length, 10);
  const untouchedRow = rowsBefore[5];
  const untouchedSub = untouchedRow.querySelector('[data-xxsb-part="sub"]');
  let untouchedSubWrites = 0;
  let untouchedSubVal = untouchedSub.textContent;
  Object.defineProperty(untouchedSub, 'textContent', {
    configurable: true,
    get: () => untouchedSubVal,
    set: v => { untouchedSubWrites++; untouchedSubVal = v; }
  });

  // Send 2 WS ticks in same frame for rows 0 and 1 -> must coalesce into 1 rAF & leave untouched rows untouched
  gh.handleGmgnTapMessage({
    __xxsbTap: 1, v: 1, status: 200, transport: 'ws',
    path: '/ws', search: '', frameFeed: '', xTab: '', ts: Date.now(),
    body: { chain: 'sol', address: 'SoGmgn62x0', market_cap: 810000 }
  }, ctx.window, 'https://gmgn.ai');
  gh.handleGmgnTapMessage({
    __xxsbTap: 1, v: 1, status: 200, transport: 'ws',
    path: '/ws', search: '', frameFeed: '', xTab: '', ts: Date.now(),
    body: { chain: 'sol', address: 'SoGmgn62x1', market_cap: 820000 }
  }, ctx.window, 'https://gmgn.ai');
  assert.equal(rafQueue.length, 1, 'Multiple WS ticks in one frame schedule a single rAF flush');
  rafQueue.shift()();
  const rowsAfter = aside.querySelectorAll('a[data-xxsb-kind="token"]');
  assert.equal(rowsAfter[0], rowsBefore[0], 'Touched row 0 DOM node is preserved');
  assert.equal(rowsAfter[5], untouchedRow, 'Untouched row 5 DOM node is preserved');
  assert.equal(untouchedSubWrites, 0, 'Untouched row 5 is not re-rendered during touched-row flush');
  assert.ok((rowsAfter[0].querySelector('[data-xxsb-part="sub"]')?.textContent || '').includes('$810K'));
  assert.ok((rowsAfter[1].querySelector('[data-xxsb-part="sub"]')?.textContent || '').includes('$820K'));

  // 300-item WS batch: all 300 processed oldest->newest, duplicate -> newest wins
  const batch300 = Array.from({ length: 300 }, (_, i) => ({
    chain: 'sol',
    address: i === 299 ? 'SoGmgn62x2' : `SoBatch62x${i}`,
    market_cap: 200000 + i * 1000,
    price_change_percent24h: i
  }));
  batch300[0] = { chain: 'sol', address: 'SoGmgn62x2', market_cap: 111000, price_change_percent24h: 1 };
  // Inject cached entry for SoBatch62x298 so applyGmgnLiveTokenTicks checks end of 300-element batch too
  const curFav = gh.getCache('sol', 'fav') || [];
  gh.saveCache('sol', 'fav', [...curFav, {
    kind: 'token', chain: 'sol', title: 'B298', avatar: '', age: '', mc: '$10K', mcNum: 10000,
    pct24h: '+1%', pct24hNum: 1, pcts: { '24h': '+1%' }, pctNums: { '24h': 1 },
    value: '+1%', pct: '', down: false, pctDown: false, href: '/sol/token/SoBatch62x298'
  }]);
  assert.equal(gh.handleGmgnTapMessage({
    __xxsbTap: 1, v: 1, status: 200, transport: 'ws',
    path: '/ws', search: '', frameFeed: '', xTab: '', ts: Date.now(),
    body: { data: batch300 }
  }, ctx.window, 'https://gmgn.ai'), true);
  while (rafQueue.length) {
    const fn = rafQueue.shift();
    if (typeof fn === 'function') fn();
  }
  const favAfterBatch = gh.getCache('sol', 'fav') || [];
  const item2 = favAfterBatch.find(it => it.href === '/sol/token/SoGmgn62x2');
  const item298 = favAfterBatch.find(it => it.href === '/sol/token/SoBatch62x298');
  assert.equal(item2?.mc, '$499K', 'Duplicate in 300-item batch keeps newest (index 299) over oldest (index 0)');
  assert.equal(item298?.mc, '$498K', 'Element 298 of 300-item WS batch is not truncated');

  // Per-message localStorage scan memoisation: 20 stream messages for uncached chain must NOT call localStorage.getItem(WARM_CACHE_KEY) 20 times
  warmGetCalls = 0;
  for (let i = 0; i < 20; i++) {
    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200,
      path: '/vas/api/v1/follow/follow_wallet_trade_list',
      search: '?chain=arb', frameFeed: 'track', xTab: '', ts: Date.now(),
      body: { code: 0, data: [{ chain: 'arb', maker: '0xMaker62', base_address: `0xTok62x${i}`, side: 'buy', quote_amount: 1, quote_symbol: 'ETH', timestamp: Math.floor(Date.now() / 1000), base_token: { symbol: `T62x${i}` } }] }
    }, ctx.window, 'https://gmgn.ai');
  }
  assert.ok(warmGetCalls <= 1, `Expected <= 1 WARM_CACHE_KEY localStorage.getItem across 20 stream msgs, got ${warmGetCalls}`);

  ctx.xxSidebarSync(false);
});

function runStandaloneScript(relPath) {
  const scriptPath = path.join(ROOT, relPath);
  const res = spawnSync(process.execPath, [scriptPath], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
  if (res.status !== 0) {
    if (res.stderr) console.error(res.stderr);
    else if (res.error) console.error(res.error);
  }
  assert.equal(res.status, 0, `${relPath} exited with ${res.status}${res.stderr ? `: ${res.stderr.trim()}` : ''}`);
}

// 63. Standalone BasedBot real-time Worker/stream suite
check('Standalone BasedBot real-time stream suite (tests/rt_basedbot.mjs)', () => {
  runStandaloneScript('tests/rt_basedbot.mjs');
});

// 64. Standalone Ave.ai & DeBot real-time Comlink/SharedWorker/stream suite
check('Standalone Ave.ai & DeBot real-time stream suite (tests/rt_ave_debot.mjs)', () => {
  runStandaloneScript('tests/rt_ave_debot.mjs');
});

// 65. Native Track/Monitor refresh (no WS row synthesis), DeBot synthetic cache purge, 1200ms leading+trailing debounce & WS Twitter author filter across 4 platforms
await checkAsync('Native track/monitor refresh without WS row synthesis, DeBot cache purge, 1200ms debounce & WS Twitter author filter', async () => {
  const tick = (ms = 25) => new Promise(r => setTimeout(r, ms));

  // (1) DeBot: token-position-update triggers 1 leading + <=1 trailing /api/wallet/track/transactions, renders native meta, purges bare cached rows
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/robinhood/214612_0x39dbed3a2bd333467115de45665cc57f813c4571',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      debot_sidebarColsVer: 1,
      debot_sidebarCols: [
        { id: 'c1', tabs: ['track', 'twitter'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'all', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    const bareSynRow = { kind: 'track', chain: 'robinhood', maker: '0x1042...16d3', walletAddress: '0x1042abcdef1234567890abcdef123456789016d3', mc: '—' };
    const domRowWithTime = { kind: 'track', chain: 'robinhood', maker: 'DomKol', walletAddress: '0x9999abcdef', mc: '$50K', time: '23:10:00' };
    ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({ 'all:track': [bareSynRow, domRowWithTime] }));
    ctx.localStorage.setItem('wallet_remarks_cache', JSON.stringify({
      '0x1042abcdef1234567890abcdef123456789016d3': { remark: 'AlphaTracked', color: '#25ad75' }
    }));

    let trackApiCalls = 0;
    let mockNativeEnabled = false;
    ctx.fetch = async (url, init) => {
      const u = String(url || '');
      if (u.includes('/api/wallet/group/list') || u.includes('/api/wallet/remark/list')) {
        return { ok: true, status: 200, json: async () => ({ code: 0, data: [] }) };
      }
      if (u.includes('/api/wallet/track/transactions')) {
        let reqBody = null;
        try { reqBody = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body; } catch {}
        if (Array.isArray(reqBody?.chains) && reqBody.chains.length > 1) {
          trackApiCalls++;
        }
        if (!mockNativeEnabled) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              code: 0,
              data: {
                transactions: [{
                  uuid: 'tx_boot_65',
                  chain: 'robinhood',
                  token: '0x9999',
                  trader: '0x9999abcdef',
                  op: 'buy',
                  base_token_amount: 1,
                  price: 0.01,
                  mc: 50000,
                  time: Math.floor(Date.now() / 1000) - 60
                }],
                meta: {
                  token: { '0x9999': { chain: 'robinhood', symbol: 'BOOT' } },
                  wallet: {}
                }
              }
            })
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            code: 0,
            data: {
              transactions: [{
                uuid: 'tx_pons_65',
                chain: 'robinhood',
                token: '0x39dbed3a2bd333467115de45665cc57f813c4571',
                trader: '0x1042abcdef1234567890abcdef123456789016d3',
                position_action: 'reduce',
                base_token_amount: 1.5,
                price: 0.065,
                mc: 65000000,
                time: Math.floor(Date.now() / 1000)
              }],
              meta: {
                token: {
                  '0x39dbed3a2bd333467115de45665cc57f813c4571': { chain: 'robinhood', symbol: 'PONS', logo: 'https://sgrs.debot.ai/pons.png' }
                },
                wallet: {
                  '0x1042abcdef1234567890abcdef123456789016d3': { kol_smart_wallet: { alias: 'AlphaTracked' } }
                }
              }
            }
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    const dbRowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1400 }, makeEl('div', { className: 'flex-1' }));
    bodyEl.append(makeEl('div', { className: 'page-wrapper' }, dbRowHost));

    vm.runInNewContext(readText('debot-prefs.js'), ctx);
    vm.runInNewContext(readText('debot-sidebar.js'), ctx);

    const dh = ctx.xxDebotSidebarHelpers;
    const sanitized = dh.getCache('all', 'track') || [];
    assert.equal(sanitized.some(x => x.maker === '0x1042...16d3'), false, 'DeBot sanitizeCachedFeedItems purges cached bare synthetic row');
    assert.equal(sanitized.some(x => x.maker === 'DomKol'), true, 'DeBot sanitizeCachedFeedItems preserves DOM/API track rows with time');

    doc.documentElement.setAttribute('data-xxyy-debot-sidebar', 'xxyy');
    await ctx.xxDebotPrefs.watch((m, l, p, opts) => ctx.xxDebotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(50);

    trackApiCalls = 0;
    mockNativeEnabled = true;
    for (let i = 0; i < 5; i++) {
      ctx.window.dispatchEvent({
        type: 'message',
        origin: 'https://debot.ai',
        source: ctx.window,
        data: {
          __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'token-position-update',
          body: {
            type: 'socket-event', kind: 'main', event: 'token-position-update',
            args: [{ chain: 'robinhood', token: '214612_0x39dbed3a2bd333467115de45665cc57f813c4571', wallet: '0x1042abcdef1234567890abcdef123456789016d3', block: 100 + i, position: 10, position_action: 'reduce' }]
          }
        }
      });
      await tick(15);
    }
    const listTextSync = dh.getCache('all', 'track') || [];
    assert.equal(listTextSync.some(x => x.maker === '0x1042...16d3'), false, 'DeBot WS push never creates bare synthetic row');
    assert.equal(trackApiCalls, 1, 'DeBot 5 bursts within 100ms fire exactly 1 immediate leading /api/wallet/track/transactions call');

    await tick(1280);
    assert.equal(trackApiCalls, 2, 'DeBot 5 bursts within 100ms trigger at most 1 trailing API refresh after 1200ms window');
    const finalText = dbRowHost.textContent || '';
    assert.ok(finalText.includes('PONS') && finalText.includes('AlphaTracked'), `Rendered DeBot track row must show native PONS & AlphaTracked, got "${finalText}"`);
    assert.equal(finalText.includes('0x1042...16d3') || finalText.includes('0x1042…16d3'), false, 'Rendered track row must not fall back to bare short wallet address');

    ctx.window.dispatchEvent({
      type: 'message',
      origin: 'https://debot.ai',
      source: ctx.window,
      data: {
        __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'tweet',
        body: {
          type: 'socket-event', kind: 'portal', event: 'tweet',
          args: [
            { event_type: 'tweet', doc_id: 'db_bad_0x', user: { name: '0x1042...16d3' }, tweet: { text: 'Spam addr', tweet_id: '1' } },
            { event_type: 'tweet', doc_id: 'db_bad_b58', user: { name: 'DfeN5vFzXsSam7EqKr8X87Ddi6eVSMo3aWjGuRpqJj15' }, tweet: { text: 'Spam sol', tweet_id: '2' } },
            { event_type: 'tweet', doc_id: 'db_ok', user: { name: '0xSun' }, tweet: { text: 'Valid alpha note', tweet_id: '3' } }
          ]
        }
      }
    });
    const dbTw = dh.getCache('all', 'twitter_all') || [];
    assert.equal(dbTw.some(x => x.author === '0x1042...16d3'), false, 'DeBot drops 0x-address WS tweet author');
    assert.equal(dbTw.some(x => x.author === 'DfeN5vFzXsSam7EqKr8X87Ddi6eVSMo3aWjGuRpqJj15'), false, 'DeBot drops long base58 WS tweet author');
    assert.equal(dbTw.some(x => x.author === '0xSun'), true, 'DeBot keeps normal short crypto handle 0xSun');

    ctx.xxDebotSidebarSync(false);
  }

  // (2) GMGN: WS track/monitor bursts create 0 synthetic rows, debounce poll <= once per 1200ms, keep MC ticks, filter address WS tweets
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/sol/token/SoGmgn65',
      origin: 'https://gmgn.ai',
      hostname: 'gmgn.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      sidebarColsVer: 1,
      sidebarCols: [
        { id: 'c1', tabs: ['track', 'fav'], active: 'track', collapsed: false, width: 296, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    let gmgnPollDomReads = 0;
    const trackDoc = {
      location: { pathname: '/follow', search: '?chain=sol' },
      readyState: 'complete',
      body: makeEl('body'),
      querySelector: s => trackDoc.body.querySelector(s),
      querySelectorAll: s => {
        gmgnPollDomReads++;
        return trackDoc.body.querySelectorAll(s);
      }
    };
    trackDoc.defaultView = ctx.window;
    const mainEl = makeEl('main', { clientWidth: 1400 }, makeEl('div', {}));
    bodyEl.append(mainEl);
    vm.runInNewContext(readText('prefs.js'), ctx);
    vm.runInNewContext(readText('sidebar.js'), ctx);
    await ctx.xxPrefs.watch((m, l, p, o) => ctx.xxSidebarSync(true, l, o));
    const gh = ctx.xxSidebarHelpers;
    gh.frames.set('https://gmgn.ai/follow?chain=sol', {
      dataset: { xxsbFrame: 'track', xxsbChain: 'sol', xxsbUrl: 'https://gmgn.ai/follow?chain=sol' },
      contentDocument: trackDoc,
      isConnected: true,
      remove() {}
    });
    gh.saveCache('sol', 'fav', [{ kind: 'token', chain: 'sol', title: 'GM65', avatar: '', age: '', mc: '$100K', mcNum: 100000, pct24h: '+1%', pct24hNum: 1, pcts: { '24h': '+1%' }, pctNums: { '24h': 1 }, value: '+1%', pct: '', down: false, pctDown: false, href: '/sol/token/SoGmgn65' }]);

    gmgnPollDomReads = 0;
    for (let i = 0; i < 4; i++) {
      gh.handleGmgnTapMessage({
        __xxsbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', search: '', frameFeed: '', xTab: '', ts: Date.now(),
        body: { chain: 'sol', maker: `0xMaker65_${i}`, base_address: 'SoGmgn65', side: 'buy', quote_amount: 1 }
      }, ctx.window, 'https://gmgn.ai');
    }
    assert.equal(gh.getCache('', 'track'), null, 'GMGN WS track msg creates 0 synthetic track rows');
    assert.equal(gh.getCache('sol', 'track'), null, 'GMGN WS track msg creates 0 synthetic sol track rows');
    assert.ok(gmgnPollDomReads >= 1, 'GMGN WS track signal triggers leading pollAll');
    const afterLead = gmgnPollDomReads;
    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', search: '', frameFeed: '', xTab: '', ts: Date.now(),
      body: { chain: 'sol', address: 'SoGmgn65', wallets: [{ wallet_address: 'W1' }] }
    }, ctx.window, 'https://gmgn.ai');
    assert.equal(gmgnPollDomReads, afterLead, 'GMGN monitor WS burst inside 1200ms window does not double-poll immediately');
    assert.equal(gh.getCache('sol', 'monitor'), null, 'GMGN WS monitor signal creates 0 synthetic monitor rows');

    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', search: '', frameFeed: '', xTab: '', ts: Date.now(),
      body: { chain: 'sol', address: 'SoGmgn65', market_cap: 250000 }
    }, ctx.window, 'https://gmgn.ai');
    assert.equal(gh.getCache('sol', 'fav')?.[0]?.mc, '$250K', 'GMGN WS token MC tick still updates fav row');

    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', search: '', frameFeed: '', xTab: '', ts: Date.now(),
      body: {
        data: [
          { tw_type: 'tweet', tweet_id: 'g1', user: { name: '0x47761324d1de07c9cd3ac3f3a686957212ee9b48' }, content: { text: 'Drop 0x' } },
          { tw_type: 'tweet', tweet_id: 'g2', user: { name: 'NormalKol' }, content: { text: 'Keep kol' } }
        ]
      }
    }, ctx.window, 'https://gmgn.ai');
    const gTw = gh.getCache('', 'twitter_all') || [];
    assert.equal(gTw.some(x => x.author === '0x47761324d1de07c9cd3ac3f3a686957212ee9b48'), false, 'GMGN drops address-like WS tweet author');
    assert.equal(gTw.some(x => x.author === 'NormalKol'), true, 'GMGN keeps normal WS tweet author');
    ctx.xxSidebarSync(false);
  }

  // (3) BasedBot: WS SWAP_INSERT creates 0 synthetic Track rows, debounce poll, keeps token MC ticks, filters address WS social author
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/elysium/0xTok65',
      origin: 'https://basedbot.app',
      hostname: 'basedbot.app'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      basedbot_sidebarColsVer: 1,
      basedbot_sidebarCols: [
        { id: 'c1', tabs: ['track', 'fav'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    const bbLs = new Map();
    ctx.localStorage = {
      get length() { return bbLs.size; },
      key: i => Array.from(bbLs.keys())[i] ?? null,
      getItem: k => (bbLs.has(k) ? bbLs.get(k) : null),
      setItem: (k, v) => { bbLs.set(k, String(v)); },
      removeItem: k => { bbLs.delete(k); }
    };
    ctx.window.localStorage = ctx.localStorage;
    ctx.localStorage.setItem('trackerBoot:w:1', JSON.stringify([{ address: '0xTracked65', label: 'BBAlpha65' }]));
    ctx.localStorage.setItem('axiom_watchlist', JSON.stringify([{ address: '0xTok65', chain: 99901, symbol: 'BB65', addedAt: 1 }]));
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    let bbDomPollReads = 0;
    const rowHost = makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1', clientWidth: 1600 }, makeEl('div', { className: 'flex-1 min-w-0' }));
    bodyEl.append(makeEl('div', { attrs: { id: '__next' } }, rowHost));
    vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    await ctx.xxBasedbotPrefs.watch((m, l, p, opts) => ctx.xxBasedbotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    const bh = ctx.xxBasedbotSidebarHelpers;
    const trFrame = doc.querySelector('iframe[data-xxbb-sb-frame="track"]');
    assert.ok(trFrame, 'BasedBot mounts track feeder iframe');
    const trBody = makeEl('body');
    const origTrQsa = trBody.querySelectorAll.bind(trBody);
    trBody.querySelectorAll = s => {
      bbDomPollReads++;
      return origTrQsa(s);
    };
    trFrame.contentDocument = {
      location: { pathname: '/trackers', search: '' },
      body: trBody
    };
    bbDomPollReads = 0;
    for (let i = 0; i < 4; i++) {
      bh.handleBasedbotTapMessage({
        __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'worker_batch',
        body: { t: 'messages', batch: [{ type: 'SWAP_INSERT', data: { pool_address: '0xPool65', token_address: '0xTok65', from_address: '0xTracked65', side: 'buy', valueUsd: 500 + i, market_cap_usd: 333000 + i * 1000 } }] }
      }, ctx.window, 'https://basedbot.app');
    }
    assert.equal(bh.getCache('all', 'track'), null, 'BasedBot WS SWAP_INSERT creates 0 synthetic Track rows');
    assert.ok(bbDomPollReads >= 1, 'BasedBot WS track signal triggers leading pollAll');
    const bbAfterLead = bbDomPollReads;
    bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'worker_batch',
      body: { t: 'messages', batch: [{ type: 'SWAP_INSERT', data: { pool_address: '0xPool65', token_address: '0xTok65', from_address: '0xTracked65', side: 'buy', valueUsd: 900 } }] }
    }, ctx.window, 'https://basedbot.app');
    assert.equal(bbDomPollReads, bbAfterLead, 'BasedBot bursts within 1200ms debounce do not re-poll immediately');
    assert.equal(bh.basedbotTokenMeta.get('elysium:0xtok65')?.mc, '$336K', 'BasedBot WS token MC tick still updates metadata');

    bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
      body: {
        t: 'messages',
        batch: [
          { type: 'SOCIAL_POST', data: { author: { displayName: '0x1042...16d3', handle: 'addr1' }, text: 'Bad addr tweet', postedAt: Date.now() } },
          { type: 'SOCIAL_POST', data: { author: { displayName: 'CleanAuthor65', handle: 'clean65' }, text: 'Valid post', postedAt: Date.now() } }
        ]
      }
    }, ctx.window, 'https://basedbot.app');
    const bbTw = bh.getCache('all', 'twitter_all') || [];
    assert.equal(bbTw.some(x => x.author === '0x1042...16d3'), false, 'BasedBot drops address WS social author');
    assert.equal(bbTw.some(x => x.author === 'CleanAuthor65'), true, 'BasedBot keeps normal WS social author');
    ctx.xxBasedbotSidebarSync(false);
  }

  // (4) Ave.ai: WS track/monitor create 0 synthetic rows, debounce poll, filter base58 WS social author
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/SoAve65-solana',
      origin: 'https://ave.ai',
      hostname: 'ave.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      ave_sidebarColsVer: 1,
      ave_sidebarCols: [
        { id: 'c1', tabs: ['track', 'monitor', 'recent'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    let aveFetchCalls = 0;
    ctx.fetch = async () => {
      aveFetchCalls++;
      return { ok: false, status: 404, json: async () => ({}) };
    };
    const avHost = makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, makeEl('div', { className: 'flex-1 min-w-0' }));
    bodyEl.append(makeEl('main', { clientWidth: 1400 }, avHost));
    vm.runInNewContext(readText('ave-prefs.js'), ctx);
    vm.runInNewContext(readText('ave-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
    await ctx.xxAvePrefs.watch((m, l, p, opts) => ctx.xxAveSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    const ah = ctx.xxAveSidebarHelpers;
    aveFetchCalls = 0;
    ah.handleTapMessage({
      origin: 'https://ave.ai',
      source: ctx.window,
      data: { __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'simple_tx', body: { event: 'simple_tx', data: { msg: { token: 'SoAve65', chain: 'solana', wallet_address: 'FavW65', side: 'buy', native_amount: 2, tx_hash: 't65' } } } }
    });
    assert.equal(ah.getCache('all', 'track'), null, 'Ave WS simple_tx creates 0 synthetic Track rows');
    assert.ok(aveFetchCalls >= 1, 'Ave WS track signal triggers leading pollAll');
    const avAfterLead = aveFetchCalls;
    ah.handleTapMessage({
      origin: 'https://ave.ai',
      source: ctx.window,
      data: { __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'simple_tx', body: { event: 'simple_tx', data: { msg: { token: 'SoAve65b', chain: 'solana', wallet_address: 'FavW65', side: 'sell', native_amount: 1, tx_hash: 't65b' } } } }
    });
    assert.equal(aveFetchCalls, avAfterLead, 'Ave WS track burst inside 1200ms window does not re-poll immediately');
    ah.handleTapMessage({
      origin: 'https://ave.ai',
      source: ctx.window,
      data: { __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'gold_signal', body: { event: 'gold_signal', data: { token: 'SoAve65', chain: 'solana', signal_type: 'Gold', inflow_usd: 9000 } } }
    });
    assert.equal(ah.getCache('all', 'monitor'), null, 'Ave WS gold_signal creates 0 synthetic Monitor rows');

    ah.handleTapMessage({
      origin: 'https://ave.ai',
      source: ctx.window,
      data: {
        __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'public_twitter',
        body: {
          event: 'public_twitter',
          data: {
            posts: [
              { tweet_id: 'av_bad', author: { name: 'DfeN5vFzXsSam7EqKr8X87Ddi6eVSMo3aWjGuRpqJj15', username: 'soladdr' }, content: 'Drop base58' },
              { tweet_id: 'av_ok', author: { name: 'AveAlpha', username: 'avealpha' }, content: 'Keep normal' }
            ]
          }
        }
      }
    });
    const avTw = ah.getCache('all', 'twitter') || [];
    assert.equal(avTw.some(x => x.author === 'DfeN5vFzXsSam7EqKr8X87Ddi6eVSMo3aWjGuRpqJj15'), false, 'Ave drops long base58 WS twitter author');
    assert.equal(avTw.some(x => x.author === 'AveAlpha'), true, 'Ave keeps normal WS twitter author');
    ctx.xxAveSidebarSync(false);
  }
});

// 66. Real-time parity audit: BasedBot fake-DOM track guard, DeBot/Ave 450ms post-WS DB-lag catchup, object-token WS & GMGN price*supply MC ticks
await checkAsync('Real-time parity audit: BasedBot fake-DOM track guard, DeBot/Ave 450ms post-WS DB-lag catchup, object-token WS & GMGN price*supply MC ticks', async () => {
  const tick = (ms = 25) => new Promise(r => setTimeout(r, ms));

  // (1) BasedBot: sanitizeCachedItems strips cached dom: + Tracker rows on boot & readBasedbotTrackDom skips token-only /trackers links
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/trackers',
      origin: 'https://basedbot.app',
      hostname: 'basedbot.app'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      basedbot_sidebarColsVer: 1,
      basedbot_sidebarCols: [
        { id: 'c1', tabs: ['track', 'fav'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    ctx.sessionStorage.setItem('xxyy_basedbot_sb_cache_v1', JSON.stringify({
      'all:track': [
        { kind: 'track', id: 'dom:solana:SoFake66', chain: 'solana', addr: 'SoFake66', symbol: 'FAKE66', maker: 'Tracker', side: 'buy', amount: '$99K', age: '1s' },
        { kind: 'track', id: 'api:tx66', chain: 'solana', addr: 'SoReal66', symbol: 'REAL66', maker: 'Whale66', side: 'buy', amount: '2 SOL', mc: '$99K', age: '5s', tsMs: Date.now() - 5000 }
      ]
    }));
    const tokenOnlyLink = makeEl('a', { attrs: { href: '/token/solana/SoNoTrade66' }, text: 'NOTRD' });
    const rowEl = makeEl('tr', {}, makeEl('td', {}, tokenOnlyLink), makeEl('td', {}, makeEl('span', { text: '$120K' })));
    bodyEl.append(makeEl('div', { attrs: { id: '__next' } }, rowEl));
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });

    vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
    const bh = ctx.xxBasedbotSidebarHelpers;
    const trBootCache = bh.getCache('all', 'track') || [];
    assert.equal(trBootCache.some(x => x.id === 'dom:solana:SoFake66'), false, 'BasedBot boot cache purges fake dom: + Tracker rows');
    assert.equal(trBootCache.some(x => x.id === 'api:tx66'), true, 'BasedBot boot cache keeps real API track rows');
    const domRead = bh.FEEDS.track.read(doc, 'solana');
    assert.equal(Array.isArray(domRead) && domRead.length === 0, true, 'readBasedbotTrackDom must return [] when /trackers row lacks wallet & trade action');
    ctx.xxBasedbotSidebarSync(false);
  }

  // (2) DeBot: object-shaped node.token triggers track signal & single +450ms catchup catches lagging REST API without 2nd WS push
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/robinhood/214612_0xLagTok66',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      debot_sidebarColsVer: 1,
      debot_sidebarCols: [
        { id: 'c1', tabs: ['track', 'twitter'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'all', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    let lagApiCalls = 0;
    let commitAt = Infinity;
    ctx.fetch = async (url, init) => {
      const u = String(url || '');
      if (u.includes('/api/wallet/group/list') || u.includes('/api/wallet/remark/list')) {
        return { ok: true, status: 200, json: async () => ({ code: 0, data: [] }) };
      }
      if (u.includes('/api/wallet/track/transactions')) {
        let reqBody = null;
        try { reqBody = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body; } catch {}
        if (Array.isArray(reqBody?.chains) && reqBody.chains.length > 1) {
          lagApiCalls++;
          if (Date.now() < commitAt) {
            return { ok: true, status: 200, json: async () => ({ code: 0, data: { transactions: [], meta: { token: {}, wallet: {} } } }) };
          }
          return {
            ok: true,
            status: 200,
            json: async () => ({
              code: 0,
              data: {
                transactions: [{
                  uuid: 'tx_lag_66',
                  chain: 'robinhood',
                  token: '0xlagtok66',
                  trader: '0xwallet66',
                  op: 'buy',
                  base_token_amount: 2,
                  price: 0.05,
                  mc: 500000,
                  time: Math.floor(Date.now() / 1000)
                }],
                meta: {
                  token: { '0xlagtok66': { chain: 'robinhood', symbol: 'LAG66' } },
                  wallet: { '0xwallet66': { kol_smart_wallet: { alias: 'LagWallet66' } } }
                }
              }
            })
          };
        }
        return { ok: true, status: 200, json: async () => ({ code: 0, data: { transactions: [], meta: { token: {}, wallet: {} } } }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };
    const hostEl = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1400 }, makeEl('div', { className: 'flex-1' }));
    bodyEl.append(makeEl('div', { className: 'page-wrapper' }, hostEl));
    vm.runInNewContext(readText('debot-prefs.js'), ctx);
    vm.runInNewContext(readText('debot-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-debot-sidebar', 'xxyy');
    await ctx.xxDebotPrefs.watch((m, l, p, opts) => ctx.xxDebotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(45);

    const dh = ctx.xxDebotSidebarHelpers;
    lagApiCalls = 0;
    commitAt = Date.now() + 120;
    ctx.window.dispatchEvent({
      type: 'message',
      origin: 'https://debot.ai',
      source: ctx.window,
      data: {
        __xxdbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'token-position-update',
        body: {
          type: 'socket-event',
          kind: 'main',
          event: 'token-position-update',
          args: [{ chain: 'robinhood', token: { address: '0xLagTok66' }, wallet: '0xWallet66', position_action: 'add' }]
        }
      }
    });
    await tick(30);
    assert.equal(lagApiCalls, 1, 'DeBot object-token WS trade triggers leading native track fetch');
    assert.equal((dh.getCache('all', 'track') || []).length, 0, 'DeBot track still empty before REST commits');
    await tick(600);
    assert.equal(lagApiCalls, 2, 'DeBot schedules one +450ms catchup retry when leading fetch returns unchanged');
    assert.equal((dh.getCache('all', 'track') || []).some(x => x.symbol === 'LAG66' && x.maker === 'LagWallet66'), true, 'DeBot +450ms catchup loads committed LAG66 track row');
    await tick(550);
    assert.equal(lagApiCalls, 2, 'DeBot catchup retry does not chain additional polls');
    ctx.xxDebotSidebarSync(false);
  }

  // (3) Ave.ai: single +450ms catchup catches lagging REST API & pagehide cancels pending native poll timers
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/SoAve66-solana',
      origin: 'https://ave.ai',
      hostname: 'ave.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      ave_sidebarColsVer: 1,
      ave_sidebarCols: [
        { id: 'c1', tabs: ['track', 'recent'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    let aveTrackApiCalls = 0;
    let aveCommitAt = Infinity;
    ctx.fetch = async url => {
      const u = String(url || '');
      if (u.includes('/v2api/fav_users/v1/user/historyMonitorv2')) {
        aveTrackApiCalls++;
        if (Date.now() < aveCommitAt) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              status: 1,
              data: {
                list: [{
                  wallet_address: 'FavW66',
                  token_address: 'SoAveOld66',
                  token_symbol: 'AVEOLD66',
                  chain: 'solana',
                  action: 'buy',
                  amount_usd: 100,
                  created_at: Math.floor(Date.now() / 1000) - 60
                }]
              }
            })
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            status: 1,
            data: {
              list: [
                {
                  wallet_address: 'FavW66',
                  wallet_name: 'AveWhale66',
                  token_address: 'SoAveLag66',
                  token_symbol: 'AVELAG66',
                  chain: 'solana',
                  action: 'buy',
                  amount_usd: 3500,
                  tx_hash: 'av_lag_66',
                  created_at: Math.floor(Date.now() / 1000)
                },
                {
                  wallet_address: 'FavW66',
                  token_address: 'SoAveOld66',
                  token_symbol: 'AVEOLD66',
                  chain: 'solana',
                  action: 'buy',
                  amount_usd: 100,
                  created_at: Math.floor(Date.now() / 1000) - 60
                }
              ]
            }
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };
    const avHost = makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, makeEl('div', { className: 'flex-1 min-w-0' }));
    bodyEl.append(makeEl('main', { clientWidth: 1400 }, avHost));
    vm.runInNewContext(readText('ave-prefs.js'), ctx);
    vm.runInNewContext(readText('ave-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
    await ctx.xxAvePrefs.watch((m, l, p, opts) => ctx.xxAveSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(45);

    const ah = ctx.xxAveSidebarHelpers;
    aveTrackApiCalls = 0;
    aveCommitAt = Date.now() + 120;
    ah.handleTapMessage({
      origin: 'https://ave.ai',
      source: ctx.window,
      data: { __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'simple_tx', body: { event: 'simple_tx', data: { msg: { token: 'SoAveLag66', chain: 'solana', wallet_address: 'FavW66', side: 'buy', native_amount: 3.5, tx_hash: 'av_lag_66' } } } }
    });
    await tick(30);
    assert.equal(aveTrackApiCalls, 1, 'Ave simple_tx triggers leading historyMonitorv2 fetch');
    await tick(600);
    assert.equal(aveTrackApiCalls, 2, 'Ave schedules one +450ms catchup retry when leading fetch sees stale response');
    assert.equal((ah.getCache('all', 'track') || []).some(x => x.symbol === 'AVELAG66'), true, 'Ave +450ms catchup loads committed AVELAG66 row');

    // Verify pagehide cancels queued 1200ms trailing poll timer
    await tick(1150);
    aveTrackApiCalls = 0;
    ah.handleTapMessage({
      origin: 'https://ave.ai',
      source: ctx.window,
      data: { __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'simple_tx', body: { event: 'simple_tx', data: { msg: { token: 'SoAve66b', chain: 'solana', wallet_address: 'FavW66', side: 'buy', native_amount: 1, tx_hash: 'av_ph_1' } } } }
    });
    await tick(20);
    ah.handleTapMessage({
      origin: 'https://ave.ai',
      source: ctx.window,
      data: { __xxavTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws', event: 'simple_tx', body: { event: 'simple_tx', data: { msg: { token: 'SoAve66c', chain: 'solana', wallet_address: 'FavW66', side: 'sell', native_amount: 1, tx_hash: 'av_ph_2' } } } }
    });
    const afterBurst = aveTrackApiCalls;
    assert.equal(afterBurst, 1, 'Leading burst fires before pagehide');
    ctx.window.dispatchEvent({ type: 'pagehide' });
    await tick(1300);
    assert.equal(aveTrackApiCalls, afterBurst, 'Ave pagehide must cancel pending trailing native poll timer');
    ctx.xxAveSidebarSync(false);
  }

  // (4) GMGN: applyGmgnLiveTokenTicks computes price*total_supply MC and reuses remembered supply on price-only ticks
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/SoSupply66' });
    ctx.fetch = undefined;
    ctx.chrome = makeChromeStore({
      sidebarColsVer: 2,
      sidebarCols: [{ id: 'c1', tabs: ['trending'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false }]
    });
    bodyEl.append(makeEl('main', {}, makeEl('div', {}, makeEl('div', {}))));
    vm.runInNewContext(readText('prefs.js'), ctx);
    vm.runInNewContext(readText('sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-sidebar', 'xxyy');
    await ctx.xxPrefs.watch((m, l, p, opts) => ctx.xxSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(25);

    const gh = ctx.xxSidebarHelpers;
    gh.saveCache('sol', 'trending', [{
      kind: 'token', title: 'SUP66', href: '/sol/token/SoSupply66', mc: '$100K', value: '+1%', pct24h: '+1%', down: false
    }]);
    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
      body: { chain: 'sol', address: 'SoSupply66', price: 0.0004, total_supply: 1000000000 }
    }, ctx.window, 'https://gmgn.ai');
    assert.equal(gh.getCache('sol', 'trending')?.[0]?.mc, '$400K', 'GMGN computes MC from price * total_supply');
    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
      body: { chain: 'sol', address: 'SoSupply66', price: 0.00065 }
    }, ctx.window, 'https://gmgn.ai');
    assert.equal(gh.getCache('sol', 'trending')?.[0]?.mc, '$650K', 'GMGN reuses remembered supply on subsequent price-only WS tick');
    ctx.xxSidebarSync(false);
  }
});

// 67. Claude Opus cross-audit fixes: H1 BasedBot track MC, H2 Ave trending category guard, H3/L4/M1 GMGN WS tick isolation & REST overlay, M2 forced in-flight chain, L1-L3 recency/observer/mcNum
await checkAsync('Claude Opus cross-audit fixes: H1 BasedBot track MC, H2 Ave trending category guard, H3/L4/M1 GMGN WS tick isolation & REST overlay, M2 forced in-flight chain, L1-L3 recency/observer/mcNum', async () => {
  const tick = (ms = 25) => new Promise(r => setTimeout(r, ms));

  // (1) H1: BasedBot track rows preserve execution-time mc when /api/tokens?tab=gainers updates live token meta
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/elysium/0xH1Tok67',
      origin: 'https://basedbot.app',
      hostname: 'basedbot.app'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      basedbot_sidebarColsVer: 1,
      basedbot_sidebarCols: [
        { id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } },
        { id: 'c2', tabs: ['fav'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    const rowHost = makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1', clientWidth: 1600 }, makeEl('div', { className: 'flex-1 min-w-0' }));
    bodyEl.append(makeEl('div', { attrs: { id: '__next' } }, rowHost));
    vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    await ctx.xxBasedbotPrefs.watch((m, l, p, opts) => ctx.xxBasedbotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    const bh = ctx.xxBasedbotSidebarHelpers;
    bh.saveCache('elysium', 'track', [{
      kind: 'track', id: 'tx_h1_67', chain: 'elysium', addr: '0xH1Tok67', symbol: 'H1T', href: '/token/elysium/0xH1Tok67',
      maker: 'ExecWallet', side: 'buy', sideText: '买入', amount: '1.5 ETH', mc: '$50K', tsMs: Date.now() - 3000, age: '3s'
    }]);
    bh.saveCache('elysium', 'fav', [{
      kind: 'token', id: 'elysium:0xh1tok67', chain: 'elysium', addr: '0xH1Tok67', title: 'H1T', href: '/token/elysium/0xH1Tok67',
      mc: '$50K', mcAt: 1, pct24h: '+5%', pct: '+5%'
    }]);
    bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, path: '/api/tokens', search: '?tab=gainers&chain=elysium&timeframe=24h',
      body: [{ address: '0xH1Tok67', chain: 'elysium', symbol: 'H1T', market_cap_usd: 900000, price_change_24h: 120 }]
    }, ctx.window, 'https://basedbot.app');
    assert.equal(bh.getCache('elysium', 'track')?.[0]?.mc, '$50K', 'H1: BasedBot track row must keep execution-time MC ($50K), not live $900K');
    assert.equal(bh.getCache('elysium', 'fav')?.[0]?.mc, '$900K', 'H1: BasedBot fav token row must update to live $900K');
    ctx.xxBasedbotSidebarSync(false);
  }

  // (2) H2 + M2: Ave ignores /v2api/pump/v1/list & non-hot treasure/list for trending, and chains forced fetch after in-flight request
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/SoAve67-solana',
      origin: 'https://ave.ai',
      hostname: 'ave.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      ave_sidebarColsVer: 1,
      ave_sidebarCols: [
        { id: 'c1', tabs: ['trending', 'track'], active: 'trending', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    let slowResolve = null;
    let trackFetchNum = 0;
    ctx.fetch = async url => {
      const u = String(url || '');
      if (u.includes('/v2api/fav_users/v1/user/historyMonitorv2')) {
        const myCall = ++trackFetchNum;
        if (myCall === 1) {
          await new Promise(r => { slowResolve = r; });
          return {
            ok: true, status: 200,
            json: async () => ({ status: 1, data: { list: [{ wallet_address: 'W67', token_address: 'SoOld67', token_symbol: 'OLD67', chain: 'solana', action: 'buy', amount_usd: 100, created_at: Math.floor(Date.now() / 1000) - 20 }] } })
          };
        }
        return {
          ok: true, status: 200,
          json: async () => ({ status: 1, data: { list: [{ wallet_address: 'W67', token_address: 'SoNew67', token_symbol: 'NEW67', chain: 'solana', action: 'buy', amount_usd: 999, created_at: Math.floor(Date.now() / 1000) }] } })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };
    const avHost = makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, makeEl('div', { className: 'flex-1 min-w-0' }));
    bodyEl.append(makeEl('main', { clientWidth: 1400 }, avHost));
    vm.runInNewContext(readText('ave-prefs.js'), ctx);
    vm.runInNewContext(readText('ave-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
    await ctx.xxAvePrefs.watch((m, l, p, opts) => ctx.xxAveSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(25);

    const ah = ctx.xxAveSidebarHelpers;
    ah.saveCache('solana', 'trending', [{ kind: 'token', chain: 'solana', title: 'HOT67', href: '/token/SoHot67-solana', mc: '$500K', pct24h: '+20%' }]);
    ah.handleTapMessage({
      origin: 'https://ave.ai', source: ctx.window,
      data: { __xxavTap: 1, v: 1, status: 200, path: '/v2api/pump/v1/list', search: '?chain=solana', body: { status: 1, data: { list: [{ symbol: 'PUMP67', token: 'SoPump67', chain: 'solana', market_cap: 111000 }] } } }
    });
    ah.handleTapMessage({
      origin: 'https://ave.ai', source: ctx.window,
      data: { __xxavTap: 1, v: 1, status: 200, path: '/v1api/v4/tokens/treasure/list', search: '?category=gainers&chain=solana', body: { status: 1, data: { list: [{ symbol: 'GAIN67', token: 'SoGain67', chain: 'solana', market_cap: 222000 }] } } }
    });
    const trendAfter = ah.getCache('solana', 'trending') || [];
    assert.equal(trendAfter.some(x => x.title === 'HOT67'), true, 'H2: Ave keeps original trending list');
    assert.equal(trendAfter.some(x => x.title === 'PUMP67' || x.title === 'GAIN67'), false, 'H2: pump/list and category=gainers must NOT overwrite Ave trending column');

    const p1 = ah.fetchAveFeedApi('track', 'solana', 1, { force: false });
    await tick(10);
    assert.equal(trackFetchNum, 1, 'First Ave track fetch in flight');
    const p2 = ah.fetchAveFeedApi('track', 'solana', 1, { force: true });
    slowResolve();
    await Promise.all([p1, p2]);
    assert.equal(trackFetchNum, 2, 'M2: forced fetchAveFeedApi during in-flight request chains a fresh follow-up fetch');
    assert.equal((ah.getCache('all', 'track') || []).some(x => x.symbol === 'NEW67'), true, 'M2: chained forced fetch populates NEW67');
    ctx.xxAveSidebarSync(false);
  }

  // (3) H3 + M1 + L4: gmgn-tap skips querySelector on WS, GMGN isolates explicit chain ticks, preserves WS over older REST, skips storage writes when hidden
  {
    let tapQsaCount = 0;
    class TapMockWS {
      constructor() { this._l = {}; }
      addEventListener(t, fn) { (this._l[t] ||= []).push(fn); }
      emit(raw) { for (const fn of this._l.message || []) fn({ data: raw }); }
    }
    const gPosted = [];
    const gWin = {
      location: { origin: 'https://gmgn.ai', href: 'https://gmgn.ai/sol/token/SoTap67', hostname: 'gmgn.ai' },
      document: {
        querySelector: () => { tapQsaCount++; return null; }
      },
      fetch: async () => ({ ok: true, status: 200, clone() { return this; }, text: async () => '{"code":0}' }),
      XMLHttpRequest: class { open() {} send() {} addEventListener() {} },
      WebSocket: TapMockWS,
      postMessage: (m, o) => gPosted.push({ m, o })
    };
    gWin.top = gWin;
    const gTapCtx = { window: gWin, document: gWin.document, fetch: gWin.fetch, XMLHttpRequest: gWin.XMLHttpRequest, WebSocket: TapMockWS, URL, URLSearchParams, Response, globalThis: null };
    gTapCtx.globalThis = gTapCtx;
    vm.runInNewContext(readText('gmgn-tap.js'), gTapCtx);
    const ws67 = new gTapCtx.window.WebSocket('wss://ws.gmgn.ai/ws');
    ws67.emit('{"address":"SoTap67","market_cap":123000}');
    assert.equal(tapQsaCount, 0, 'H3: gmgn-tap must NOT call querySelector (detectActiveXTab) on WS frames');
    assert.equal(gPosted.length, 1);

    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/sol/token/SoFav67' });
    ctx.fetch = undefined;
    let warmSetCount = 0;
    const gmLs = new Map();
    ctx.localStorage = {
      get length() { return gmLs.size; },
      key: i => Array.from(gmLs.keys())[i] ?? null,
      getItem: k => (gmLs.has(k) ? gmLs.get(k) : null),
      setItem: (k, v) => { if (k === 'xxsb_warm_v2') warmSetCount++; gmLs.set(k, String(v)); },
      removeItem: k => { gmLs.delete(k); }
    };
    ctx.window.localStorage = ctx.localStorage;
    ctx.chrome = makeChromeStore({
      sidebarColsVer: 2,
      sidebarCols: [{ id: 'c1', tabs: ['fav'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false }]
    });
    bodyEl.append(makeEl('main', {}, makeEl('div', {}, makeEl('div', {}))));
    vm.runInNewContext(readText('prefs.js'), ctx);
    vm.runInNewContext(readText('sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-sidebar', 'xxyy');
    await ctx.xxPrefs.watch((m, l, p, opts) => ctx.xxSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(25);

    const gh = ctx.xxSidebarHelpers;
    gh.saveCache('eth', 'fav', [{ kind: 'token', chain: 'eth', title: 'SAMEETH', href: '/eth/token/0xsameaddr67', mc: '$100K', value: '+1%', pct24h: '+1%', down: false }]);
    gh.saveCache('bsc', 'fav', [{ kind: 'token', chain: 'bsc', title: 'SAMEBSC', href: '/bsc/token/0xsameaddr67', mc: '$100K', value: '+1%', pct24h: '+1%', down: false }]);
    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
      body: { chain: 'bsc', address: '0xSameAddr67', market_cap: 555000 }
    }, ctx.window, 'https://gmgn.ai');
    assert.equal(gh.getCache('bsc', 'fav')?.[0]?.mc, '$555K', 'L4: explicit bsc tick updates bsc fav row');
    assert.equal(gh.getCache('eth', 'fav')?.[0]?.mc, '$100K', 'L4: explicit bsc tick must NOT leak onto eth row with same address');

    gh.saveCache('sol', 'fav', [{ kind: 'token', chain: 'sol', title: 'OVL67', href: '/sol/token/SoOvl67', mc: '$200K', value: '+2%', pct24h: '+2%', down: false }]);
    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
      body: { chain: 'sol', address: 'SoOvl67', market_cap: 777000, price_change_percent24h: 45 }
    }, ctx.window, 'https://gmgn.ai');
    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200, path: '/api/v1/follow_token/following_group_tokens/sol',
      body: { code: 0, data: [{ chain: 'sol', address: 'SoOvl67', symbol: 'OVL67', market_cap: 300000, price_change_percent24h: 5 }] }
    }, ctx.window, 'https://gmgn.ai');
    assert.equal(gh.getCache('sol', 'fav')?.[0]?.mc, '$777K', 'M1: REST fav snapshot must NOT roll back fresher <60s WS tick');
    assert.equal(gh.getCache('sol', 'fav')?.[0]?.pct24h, '+45%', 'M1: REST fav snapshot must preserve fresher WS pct24h');

    const warmBeforeHidden = warmSetCount;
    doc.hidden = true;
    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
      body: { chain: 'sol', address: 'SoOvl67', market_cap: 888000 }
    }, ctx.window, 'https://gmgn.ai');
    await tick(30);
    assert.equal(warmSetCount, warmBeforeHidden, 'H3: WS tick while document.hidden must NOT write localStorage immediately');
    doc.hidden = false;
    doc.dispatchEvent?.({ type: 'visibilitychange' });
    // Also trigger listeners registered on doc.addEventListener if present
    ctx.xxSidebarSync(false);
  }

  // (4) L1 + L3: DeBot warm cache trims by warmCacheTs recency & readCurrentDeBotTokenDomMeta updates mcNum on mcChanged
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/SoDb67',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.chrome = makeChromeStore({
      debot_sidebarColsVer: 1,
      debot_sidebarCols: [
        { id: 'c1', tabs: ['recent'], active: 'recent', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
      ]
    });
    ctx.localStorage.setItem('history_bar', JSON.stringify([{ chain: 'solana', address: 'SoDb67', symbol: 'DB67' }]));
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });

    const mcSpan = makeEl('span', { text: '$200K' });
    const hdr = makeEl('div', {}, makeEl('span', { text: '市值' }), mcSpan);
    const dbRowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1400 }, makeEl('div', { className: 'flex-1' }, hdr));
    bodyEl.append(makeEl('div', { className: 'page-wrapper' }, dbRowHost));

    vm.runInNewContext(readText('debot-prefs.js'), ctx);
    vm.runInNewContext(readText('debot-sidebar.js'), ctx);
    doc.documentElement.setAttribute('data-xxyy-debot-sidebar', 'xxyy');
    await ctx.xxDebotPrefs.watch((m, l, p, opts) => ctx.xxDebotSidebarSync(p.sidebar === 'xxyy', l, opts));
    await tick(30);

    const dh = ctx.xxDebotSidebarHelpers;
    assert.equal(dh.getCache('solana', 'recent')?.[0]?.mcNum, 200000, 'Initial header MC populates mcNum = 200000');
    mcSpan.textContent = '$850K';
    dh.pollAll();
    assert.equal(dh.getCache('solana', 'recent')?.[0]?.mc, '$850K', 'L3: pollAll updates header MC to $850K');
    assert.equal(dh.getCache('solana', 'recent')?.[0]?.mcNum, 850000, 'L3: readCurrentDeBotTokenDomMeta must update mcNum when header DOM MC changes');

    // L1: Insert an early key ('all:track'), then 25 newer keys, then re-touch 'all:track' so it stays newest by warmCacheTs
    dh.saveCache('all', 'track', [{ kind: 'track', chain: 'solana', maker: 'KeepMe', symbol: 'KEEP67', href: '/token/solana/SoKeep67' }]);
    const chains7 = ['solana', 'bsc', 'eth', 'base', 'arbitrum', 'optimism', 'polygon'];
    const feeds5 = ['trending', 'monitor', 'fav', 'recent'];
    for (const c of chains7) {
      for (const f of feeds5) {
        dh.saveCache(c, f, [{ kind: 'token', chain: c, title: 'T', href: `/token/${c}/Tok_${c}_${f}`, mc: '$10K' }], { immediate: false });
      }
    }
    await tick(5);
    dh.saveCache('all', 'track', [{ kind: 'track', chain: 'solana', maker: 'KeepMe', symbol: 'KEEP67', href: '/token/solana/SoKeep67' }], { immediate: true });
    const warmObj = JSON.parse(ctx.localStorage.getItem('xxdb_warm_v2') || '{}');
    assert.ok(warmObj['all:track'], 'L1: warmCacheTs recency trimming preserves actively updated early-inserted key all:track');
    assert.ok(Object.keys(warmObj).length <= 24, 'L1: warm cache remains bounded at <= 24 entries');
    ctx.xxDebotSidebarSync(false);
  }
});

// 68. Track cards render platform-native default SVG wallet avatars (address & remark) across all 4 sidebars while upgrading to real avatars & falling back on error
await checkAsync('68. Track cards render native default SVG wallet avatars across all 4 sidebars & upgrade cleanly', async () => {
  for (const [file, cls] of [
    ['debot-sidebar.css', '.xxdb-sb-av-wallet'],
    ['basedbot-sidebar.css', '.xxbb-sb-av-wallet'],
    ['ave-sidebar.css', '.xxav-sb-av-wallet'],
    ['sidebar.css', '.sb-av-wallet']
  ]) {
    const css = readText(file);
    const escaped = cls.replace('.', '\\.');
    assert.equal(new RegExp(`${escaped}\\[data-empty="true"\\]\\s*\\{\\s*display\\s*:\\s*none`).test(css), false, `${file} must NOT hide ${cls} when empty`);
    assert.ok(new RegExp(`${escaped}\\[data-default="true"\\]`).test(css), `${file} must style ${cls}[data-default="true"]`);
    assert.ok(new RegExp(`${escaped}\\s+svg\\s*\\{`).test(css), `${file} must size ${cls} svg`);
  }

  // DeBot: empty walletAvatar renders native 5x5 blockie <svg> with data-default="true", upgrades in-place to <img>, falls back on onerror
  {
    const { ctx, doc, makeEl } = createTestDomEnv({
      pathname: '/token/eth/0xreact68',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    const trRemark = {
      id: 'tx68-db-1',
      kind: 'track',
      chain: 'eth',
      maker: '砸盘波段rootai地址',
      walletAddress: '0xAbCd1234567890abcdef1234567890abcdef1234',
      side: 'buy',
      dir: 'buy',
      sideText: '买入',
      amount: '0.01755 ETH',
      symbol: 'REACT',
      mc: '$256.1K',
      walletAvatar: '',
      href: '/token/eth/0xreact68'
    };
    const trAddr = {
      ...trRemark,
      id: 'tx68-db-2',
      maker: '0x9999…8888',
      walletAddress: '0x9999000011112222333344445555666677778888'
    };
    ctx.sessionStorage.setItem('xxdb_sb_cache_v2', JSON.stringify({ 'all:track': [trRemark, trAddr] }));
    vm.runInNewContext(readText('debot-sidebar.js'), ctx);
    const mainPane = makeEl('div', { style: { flex: '1 1 0%' } });
    const rowHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1280 }, mainPane);
    doc.body.append(makeEl('div', { classes: ['page-wrapper'] }, makeEl('header', {}), makeEl('div', {}, rowHost)));
    const cols = [{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'all', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    ctx.xxDebotSidebarHelpers.renderDeBotSidebar(true, 'zh', { sidebarCols: cols });
    const avBoxes = rowHost.querySelectorAll('[data-xxdb-sb-kind="track"] .xxdb-sb-av-wallet');
    assert.equal(avBoxes.length, 2, 'DeBot renders wallet avatar container for both remarked and plain-address track cards');
    for (const avBox of avBoxes) {
      assert.equal(avBox.dataset.default, 'true', 'DeBot empty walletAvatar marks data-default="true"');
      assert.notEqual(avBox.dataset.empty, 'true', 'DeBot empty walletAvatar does not mark data-empty');
      assert.ok(avBox.querySelector('svg'), 'DeBot empty walletAvatar renders native default <svg>');
      assert.equal(avBox.querySelector('img'), null, 'DeBot empty walletAvatar has no <img>');
      assert.equal(avBox.querySelector('i'), null, 'DeBot empty walletAvatar has no black initial circle <i>');
    }

    const realUrl = 'https://cdn.debot.ai/ava/wallet68.png';
    ctx.xxDebotSidebarHelpers.saveCache('all', 'track', [{ ...trRemark, walletAvatar: realUrl }]);
    ctx.xxDebotSidebarHelpers.renderDeBotSidebar(true, 'zh', { sidebarCols: cols });
    const updatedBox = rowHost.querySelector('[data-xxdb-sb-kind="track"] .xxdb-sb-av-wallet');
    assert.notEqual(updatedBox?.dataset?.default, 'true', 'DeBot real walletAvatar clears data-default on in-place update');
    assert.equal(updatedBox?.querySelector('svg'), null, 'DeBot real walletAvatar replaces default <svg> with <img>');
    const dbImg = updatedBox?.querySelector('img');
    assert.equal(dbImg?.getAttribute('src'), realUrl, 'DeBot real walletAvatar renders <img> on in-place update');
    dbImg.onerror();
    assert.equal(updatedBox?.dataset?.default, 'true', 'DeBot img.onerror restores native default avatar');
    assert.ok(updatedBox?.querySelector('svg'), 'DeBot img.onerror inserts default <svg>');
  }

  // GMGN: empty walletAvatar renders Jazzicon <svg> (no black initial circle <i>); real avatar renders <img>
  {
    const { ctx, doc, makeEl } = createTestDomEnv({
      pathname: '/eth/token/0xreact68',
      origin: 'https://gmgn.ai',
      hostname: 'gmgn.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    vm.runInNewContext(readText('prefs.js'), ctx);
    vm.runInNewContext(readText('sidebar.js'), ctx);
    doc.body.append(makeEl('main', { clientWidth: 1440 }));
    doc.documentElement.setAttribute('data-xxyy-sidebar', 'xxyy');
    const gh = ctx.xxSidebarHelpers;
    const gmgnTrItem = {
      id: 'tx68-gm',
      kind: 'track',
      chain: 'eth',
      maker: '砸盘波段rootai地址',
      walletAddress: '0xGmgn68abcdef',
      dir: 'buy',
      sideText: '买入',
      amount: '0.01755 ETH',
      symbol: 'REACT',
      mc: '$256.1K',
      walletAvatar: '',
      href: '/eth/token/0xreact68'
    };
    gh.saveCache('eth', 'track', [gmgnTrItem]);
    const cols = [{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'eth', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    ctx.xxSidebarSync(true, 'zh', { sidebarCols: cols });
    const avBox = doc.querySelector('aside[data-xxsb] [data-xxsb-kind="track"] .sb-av-wallet');
    assert.ok(avBox, 'GMGN track card builds .sb-av-wallet container');
    assert.equal(avBox.dataset.default, 'true', 'GMGN empty walletAvatar sets data-default="true"');
    assert.ok(avBox.querySelector('svg'), 'GMGN empty walletAvatar renders native Jazzicon <svg>');
    assert.equal(avBox.querySelector('img'), null, 'GMGN empty walletAvatar has no <img>');
    assert.equal(avBox.querySelector('i'), null, 'GMGN empty walletAvatar has no initial-letter circle <i>');

    const realGmUrl = 'https://cdn.gmgn.ai/ava/wallet68.png';
    gh.saveCache('eth', 'track', [{ ...gmgnTrItem, walletAvatar: realGmUrl }]);
    ctx.xxSidebarSync(true, 'zh', { sidebarCols: cols });
    const updatedGmBox = doc.querySelector('aside[data-xxsb] [data-xxsb-kind="track"] .sb-av-wallet');
    assert.notEqual(updatedGmBox?.dataset?.default, 'true', 'GMGN real walletAvatar clears data-default on in-place update');
    assert.equal(updatedGmBox?.querySelector('img')?.getAttribute('src'), realGmUrl, 'GMGN real walletAvatar renders <img> on in-place update');
    ctx.xxSidebarSync(false);
  }

  // BasedBot: empty walletAvatar renders native orb <svg> for remarked & address wallets, updates via itemSig when real avatar arrives
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/SoBb68',
      origin: 'https://basedbot.app',
      hostname: 'basedbot.app'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    bodyEl.append(makeEl('div', { id: '__next' }, makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1', clientWidth: 1280 }, makeEl('div', { className: 'flex-1' }))));
    vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
    const bh = ctx.xxBasedbotSidebarHelpers;
    const bbItem = {
      id: 'tx68-bb',
      kind: 'track',
      chain: 'solana',
      maker: '砸盘波段rootai地址',
      walletAddress: 'SolBb68Wallet',
      dir: 'buy',
      side: 'buy',
      sideText: '买入',
      amount: '1.5 SOL',
      symbol: 'BB68',
      mc: '$180K',
      walletAvatar: '',
      href: '/token/solana/SoBb68'
    };
    bh.saveCache('all', 'track', [bbItem]);
    const cols = [{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'all', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    ctx.xxBasedbotSidebarSync(true, 'zh', { sidebarCols: cols });
    const bbAv = doc.querySelector('aside[data-xxbb-sb] [data-xxbb-sb-kind="track"] .xxbb-sb-av-wallet');
    assert.ok(bbAv && bbAv.dataset.default === 'true' && bbAv.querySelector('svg'), 'BasedBot renders native default wallet <svg>');
    assert.equal(bbAv.querySelector('i'), null, 'BasedBot has no fallback <i>');
    const bbRealUrl = 'https://cdn.basedbot.app/ava/w68.png';
    bh.saveCache('all', 'track', [{ ...bbItem, walletAvatar: bbRealUrl }]);
    ctx.xxBasedbotSidebarSync(true, 'zh', { sidebarCols: cols });
    const bbUpdated = doc.querySelector('aside[data-xxbb-sb] [data-xxbb-sb-kind="track"] .xxbb-sb-av-wallet');
    assert.equal(bbUpdated?.querySelector('img')?.getAttribute('src'), bbRealUrl, 'BasedBot updates wallet avatar to <img> when walletAvatar arrives');
    ctx.xxBasedbotSidebarSync(false);
  }

  // Ave: empty walletAvatar renders native hex-badge <svg> for remarked & address wallets, updates via itemSig when real avatar arrives
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/SoAv68-solana',
      origin: 'https://ave.ai',
      hostname: 'ave.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    const avHost = makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, makeEl('div', { className: 'flex-1 min-w-0' }));
    bodyEl.append(makeEl('main', { clientWidth: 1400 }, avHost));
    vm.runInNewContext(readText('ave-prefs.js'), ctx);
    vm.runInNewContext(readText('ave-sidebar.js'), ctx);
    const ah = ctx.xxAveSidebarHelpers;
    const avItem = {
      id: 'tx68-av',
      kind: 'track',
      chain: 'solana',
      maker: '砸盘波段rootai地址',
      walletAddress: 'SolAv68Wallet',
      dir: 'buy',
      side: 'buy',
      sideText: '买入',
      amount: '2 SOL',
      symbol: 'AV68',
      mc: '$210K',
      walletAvatar: '',
      href: '/token/SoAv68-solana'
    };
    ah.saveCache('all', 'track', [avItem]);
    const cols = [{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'all', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
    ctx.xxAveSidebarSync(true, 'zh', { sidebarCols: cols });
    const avAv = doc.querySelector('aside[data-xxav-sb] [data-xxav-sb-kind="track"] .xxav-sb-av-wallet');
    assert.ok(avAv && avAv.dataset.default === 'true' && avAv.querySelector('svg'), 'Ave renders native default wallet <svg>');
    assert.equal(avAv.querySelector('i'), null, 'Ave has no fallback <i>');
    const avRealUrl = 'https://cdn.ave.ai/ava/w68.png';
    ah.saveCache('all', 'track', [{ ...avItem, walletAvatar: avRealUrl }]);
    ctx.xxAveSidebarSync(true, 'zh', { sidebarCols: cols });
    const avUpdated = doc.querySelector('aside[data-xxav-sb] [data-xxav-sb-kind="track"] .xxav-sb-av-wallet');
    assert.equal(avUpdated?.querySelector('img')?.getAttribute('src'), avRealUrl, 'Ave updates wallet avatar to <img> when walletAvatar arrives');
    ctx.xxAveSidebarSync(false);
  }
});

// 69. 4-DEX per-column width controls (*prefs.js, popup.js, Alt+X popovers, and live --xx*-sb-w sidebar sync)
await checkAsync('69. 4-DEX per-column width controls in *prefs.js, popup.js, Alt+X popovers & live --xx*-sb-w sidebars', async () => {
  const tick = (ms = 10) => new Promise(r => setTimeout(r, ms));
  // (1) Uniform *prefs.js API, clamping, collapsed preservation, chrome-extension: localStorage skip, and onChanged ts ordering
  const prefsSpecs = [
    {
      name: 'gmgn', file: 'prefs.js', globalKey: 'xxPrefs', lsColsKey: 'xxyy_gmgn_sidebar_cols_v1',
      colsKey: 'sidebarCols', tsKey: 'sidebarColsTs', verKey: 'sidebarColsVer'
    },
    {
      name: 'debot', file: 'debot-prefs.js', globalKey: 'xxDebotPrefs', lsColsKey: 'xxyy_debot_sidebar_cols_v1',
      colsKey: 'debot_sidebarCols', tsKey: 'debot_sidebarColsTs', verKey: 'debot_sidebarColsVer'
    },
    {
      name: 'basedbot', file: 'basedbot-prefs.js', globalKey: 'xxBasedbotPrefs', lsColsKey: 'xxyy_basedbot_sidebar_cols_v1',
      colsKey: 'basedbot_sidebarCols', tsKey: 'basedbot_sidebarColsTs', verKey: 'basedbot_sidebarColsVer'
    },
    {
      name: 'ave', file: 'ave-prefs.js', globalKey: 'xxAvePrefs', lsColsKey: 'xxyy_ave_sidebar_cols_v1',
      colsKey: 'ave_sidebarCols', tsKey: 'ave_sidebarColsTs', verKey: 'ave_sidebarColsVer'
    }
  ];

  for (const spec of prefsSpecs) {
    // (a) Page context: updateCol/setColWidth/removeCol + clamping + collapsed preservation + onChanged ts ordering
    const store = {
      [spec.colsKey]: [
        { id: 'c1', tabs: ['monitor', 'track'], active: 'monitor', collapsed: true, width: 288, xSub: 'all', cfg: false },
        { id: 'c2', tabs: ['twitter', 'trending'], active: 'twitter', collapsed: false, width: 320, xSub: 'mine', cfg: false }
      ],
      [spec.tsKey]: 1000,
      [spec.verKey]: 3
    };
    const listeners = [];
    const lsMap = new Map();
    const ctx = {
      navigator: { language: 'zh-CN' },
      location: { protocol: 'https:', hostname: 'example.com' },
      localStorage: {
        getItem: k => (lsMap.has(k) ? lsMap.get(k) : null),
        setItem: (k, v) => { lsMap.set(String(k), String(v)); },
        removeItem: k => { lsMap.delete(String(k)); }
      },
      chrome: {
        storage: {
          local: {
            async get(ks) {
              const out = {};
              for (const k of ks) if (k in store) out[k] = structuredClone(store[k]);
              return out;
            },
            async set(obj) {
              const ch = {};
              for (const [k, v] of Object.entries(obj)) {
                ch[k] = { oldValue: store[k], newValue: structuredClone(v) };
                store[k] = structuredClone(v);
              }
              for (const fn of listeners) fn(ch, 'local');
            }
          },
          onChanged: {
            addListener: fn => listeners.push(fn),
            removeListener: fn => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }
          }
        }
      },
      globalThis: null
    };
    ctx.globalThis = ctx;
    vm.runInNewContext(readText(spec.file), ctx);
    const p = ctx[spec.globalKey];
    assert.equal(p.MIN_COL_WIDTH, 200, `${spec.file}: MIN_COL_WIDTH === 200`);
    assert.equal(p.MAX_COL_WIDTH, 620, `${spec.file}: MAX_COL_WIDTH === 620`);
    assert.equal(p.DEFAULT_COL_WIDTH, 288, `${spec.file}: DEFAULT_COL_WIDTH === 288`);
    assert.equal(typeof p.updateCol, 'function', `${spec.file}: updateCol exported`);
    assert.equal(typeof p.setColWidth, 'function', `${spec.file}: setColWidth exported`);
    assert.equal(typeof p.removeCol, 'function', `${spec.file}: removeCol exported`);

    let latestOpts = null;
    await p.watch((_m, _l, _parts, opts) => { latestOpts = opts; });
    assert.equal(latestOpts.sidebarCols.length, 2);

    await p.setColWidth('c1', 120); // clamp low -> 200, keep collapsed: true
    assert.equal(latestOpts.sidebarCols[0].width, 200, `${spec.file}: low clamp -> 200`);
    assert.equal(latestOpts.sidebarCols[0].collapsed, true, `${spec.file}: setColWidth preserves collapsed=true`);
    assert.equal(latestOpts.sidebarCols[0].id, 'c1');

    await p.setColWidth(1, 999); // numeric index + high clamp -> 620
    assert.equal(latestOpts.sidebarCols[1].width, 620, `${spec.file}: numeric index + high clamp -> 620`);
    assert.equal(latestOpts.sidebarCols[1].xSub, 'mine', `${spec.file}: preserves unrelated col fields`);

    await p.setColWidth('c1', 'not-a-number'); // fallback -> 288
    assert.equal(latestOpts.sidebarCols[0].width, 288, `${spec.file}: invalid width fallback -> 288`);

    // Simulate external popup update where *sidebarCols precedes *sidebarColsTs in object key order
    const incomingTs = 88888888;
    const chOrdered = {
      [spec.colsKey]: { newValue: [{ id: 'c1', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 416 }, { id: 'c2', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 320 }] },
      [spec.tsKey]: { newValue: incomingTs }
    };
    for (const fn of listeners) fn(chOrdered, 'local');
    const lsColsSaved = JSON.parse(lsMap.get(spec.lsColsKey) || '{}');
    assert.equal(lsColsSaved.t, incomingTs, `${spec.file}: onChanged must write incoming ${spec.tsKey} even when ${spec.colsKey} precedes it`);
    assert.equal(lsColsSaved.cols?.[0]?.width, 416, `${spec.file}: onChanged updates localStorage col width`);

    await p.removeCol('c2');
    assert.equal(latestOpts.sidebarCols.length, 1, `${spec.file}: removeCol removes c2`);

    // (b) chrome-extension: protocol skips stale localStorage in getLs()
    const extLs = new Map([[spec.lsColsKey, JSON.stringify({ v: 1, t: 999999999999, cols: [{ id: 'c1', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 612 }] })]]);
    const extCtx = {
      navigator: { language: 'en-US' },
      location: { protocol: 'chrome-extension:', hostname: 'ext-id' },
      localStorage: {
        getItem: k => (extLs.has(k) ? extLs.get(k) : null),
        setItem: (k, v) => { extLs.set(String(k), String(v)); }
      },
      chrome: {
        storage: {
          local: {
            async get() {
              return {
                [spec.colsKey]: [{ id: 'c1', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 344 }],
                [spec.tsKey]: 5000
              };
            },
            async set() {}
          },
          onChanged: { addListener: () => {} }
        }
      },
      globalThis: null
    };
    extCtx.globalThis = extCtx;
    vm.runInNewContext(readText(spec.file), extCtx);
    const extCols = await extCtx[spec.globalKey].getCols();
    assert.equal(extCols[0].width, 344, `${spec.file}: chrome-extension: protocol must ignore stale localStorage and read chrome.storage.local`);
  }

  // (2) popup.css + popup.js 4-site per-column width controls, focus/DOM preservation, and reset
  const popupCss = readText('popup.css');
  for (const cls of ['.col-widths', '.col-width-row', '.col-width-range', '.col-width-num', '.col-width-reset']) {
    assert.ok(popupCss.includes(cls), `popup.css must define ${cls}`);
  }
  const popEnv = createTestDomEnv({ pathname: '/popup.html', origin: 'chrome-extension://ext', hostname: 'ext' });
  popEnv.ctx.navigator = { language: 'zh-CN', platform: 'MacIntel' };
  popEnv.ctx.location.protocol = 'chrome-extension:';
  const popById = new Map();
  const regTreeId = node => {
    if (!node || typeof node !== 'object') return;
    if (node.id) popById.set(node.id, node);
    for (const ch of node.children || []) regTreeId(ch);
  };
  const origPopCreate = popEnv.doc.createElement;
  popEnv.doc.createElement = tag => {
    const el = origPopCreate(tag);
    const origSetAttr = el.setAttribute;
    el.setAttribute = (k, v) => { origSetAttr(k, v); if (k === 'id') popById.set(String(v), el); };
    const origAppend = el.append;
    el.append = (...ns) => { origAppend(...ns); for (const n of ns) regTreeId(n); };
    return el;
  };
  popEnv.doc.getElementById = id => popById.get(id) || null;
  for (const id of ['site-switch', 'site-gmgn', 'site-debot', 'site-basedbot', 'site-ave', 'language', 'label', 'xxyy', 'original', 'detail', 'modules', 'tip', 'reset', 'version']) {
    const tag = id.startsWith('site-') && id !== 'site-switch' ? 'button' : 'div';
    const el = popEnv.doc.createElement(tag);
    el.id = id;
    popById.set(id, el);
    popEnv.bodyEl.append(el);
  }
  const popStore = {
    popup_site: 'gmgn',
    popup_site_ts: 1000,
    sidebarCols: [{ id: 'c1', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 312 }],
    sidebarColsTs: 1000,
    debot_sidebarCols: [{ id: 'd1', tabs: ['track'], active: 'track', collapsed: false, width: 336 }],
    debot_sidebarColsTs: 1000,
    basedbot_sidebarCols: [{ id: 'b1', tabs: ['fav'], active: 'fav', collapsed: false, width: 352 }],
    basedbot_sidebarColsTs: 1000,
    ave_sidebarCols: [{ id: 'a1', tabs: ['trending'], active: 'trending', collapsed: false, width: 376 }],
    ave_sidebarColsTs: 1000
  };
  popEnv.ctx.chrome = makeChromeStore(popStore);
  popEnv.ctx.chrome.runtime = { getManifest: () => ({ version: '1.4.2' }) };
  vm.runInNewContext(readText('prefs.js'), popEnv.ctx);
  vm.runInNewContext(readText('debot-prefs.js'), popEnv.ctx);
  vm.runInNewContext(readText('basedbot-prefs.js'), popEnv.ctx);
  vm.runInNewContext(readText('ave-prefs.js'), popEnv.ctx);
  vm.runInNewContext(readText('popup.js'), popEnv.ctx);
  await tick(25);

  const modulesEl = popById.get('modules');
  for (const [site, colId, initW, nextW, labelNeed] of [
    ['gmgn', 'c1', 312, 424, '监控'],
    ['debot', 'd1', 336, 448, '追踪'],
    ['basedbot', 'b1', 352, 468, '收藏'],
    ['ave', 'a1', 376, 492, '热门']
  ]) {
    popById.get('site-' + site).onclick();
    const wrap = modulesEl.querySelector('[data-part="col-widths"]');
    assert.ok(wrap, `popup.js (${site}) must render [data-part="col-widths"]`);
    const rangeEl = wrap.querySelector(`[data-col-width-range="${colId}"]`);
    const numEl = wrap.querySelector(`[data-col-width-num="${colId}"]`);
    const resetEl = wrap.querySelector(`[data-col-width-reset="${colId}"]`);
    const labelEl = wrap.querySelector('.col-width-label');
    assert.ok(rangeEl && numEl && resetEl && labelEl, `popup.js (${site}) must render range, num, reset, and label`);
    assert.ok(labelEl.textContent.includes(labelNeed), `popup.js (${site}) label should include ${labelNeed}, got ${labelEl.textContent}`);
    assert.equal(rangeEl.getAttribute('min'), '200');
    assert.equal(rangeEl.getAttribute('max'), '620');
    assert.equal(rangeEl.getAttribute('step'), '4');
    assert.equal(rangeEl.value, String(initW));
    assert.equal(numEl.value, String(initW));

    rangeEl.value = String(nextW);
    await rangeEl.oninput();
    await tick(15);
    assert.equal(numEl.value, String(nextW), `popup.js (${site}) range input syncs number input`);
    assert.equal(wrap.querySelector(`[data-col-width-range="${colId}"]`), rangeEl, `popup.js (${site}) updates width rows in place without replacing range node`);

    numEl.value = '999';
    await numEl.onkeydown({ key: 'Enter', preventDefault() {} });
    await tick(15);
    assert.equal(numEl.value, '620', `popup.js (${site}) Enter clamps number input to 620`);

    await resetEl.onclick();
    await tick(15);
    assert.equal(numEl.value, '288', `popup.js (${site}) reset button restores 288`);
    assert.equal(rangeEl.value, '288', `popup.js (${site}) reset button updates range to 288`);
  }

  // Disabled state when sidebar !== 'xxyy'
  await popEnv.ctx.xxPrefs.part('sidebar', 'gmgn');
  popById.get('site-gmgn').onclick();
  await tick(15);
  assert.equal(modulesEl.querySelector('[data-part="col-widths"]')?.getAttribute('data-disabled'), 'true', 'popup.js disables col-widths when sidebar is native');
  assert.equal(modulesEl.querySelector('[data-col-width-range="c1"]')?.disabled, true);

  // (3) Alt+X popovers in ui.js, debot.js, basedbot.js, ave.js
  for (const spec of [
    {
      file: 'ui.js', origin: 'https://gmgn.ai', hostname: 'gmgn.ai', pathname: '/sol/token/So111',
      prefsName: 'xxPrefs', colId: 'c1', partNames: ['surface', 'chart', 'dashboard', 'wallet', 'sidebar']
    },
    {
      file: 'debot.js', origin: 'https://debot.ai', hostname: 'debot.ai', pathname: '/token/solana/So111',
      prefsName: 'xxDebotPrefs', colId: 'd1', partNames: ['surface', 'chart', 'dashboard', 'panels', 'sidebar']
    },
    {
      file: 'basedbot.js', origin: 'https://basedbot.app', hostname: 'basedbot.app', pathname: '/token/solana/So111',
      prefsName: 'xxBasedbotPrefs', colId: 'b1', partNames: ['surface', 'chart', 'dashboard', 'panels', 'sidebar']
    },
    {
      file: 'ave.js', origin: 'https://ave.ai', hostname: 'ave.ai', pathname: '/token/So111-solana',
      prefsName: 'xxAvePrefs', colId: 'a1', partNames: ['surface', 'chart', 'dashboard', 'panels', 'sidebar']
    }
  ]) {
    const env = createTestDomEnv({ pathname: spec.pathname, origin: spec.origin, hostname: spec.hostname });
    const docListeners = {};
    env.doc.addEventListener = (ev, fn) => { (docListeners[ev] ||= []).push(fn); };
    env.ctx.navigator = { platform: 'Win32', language: 'zh-CN' };
    env.ctx.getComputedStyle = () => ({ colorScheme: 'dark', backgroundColor: 'rgb(17, 17, 20)', display: 'flex', position: 'relative', getPropertyValue: () => '' });
    env.ctx.matchMedia = () => ({ matches: false, addEventListener: () => {} });
    env.ctx.setInterval = () => 1;
    env.ctx.clearInterval = () => {};
    env.ctx.chrome = { runtime: { getManifest: () => ({ version: '1.4.2' }) }, storage: { local: { get: async () => ({}), set: async () => {} }, onChanged: { addListener: () => {} } } };
    env.htmlEl.classList.add('dark');
    env.htmlEl.dataset.theme = 'dark';

    let shadowRef = null;
    const origCreate = env.doc.createElement;
    env.doc.createElement = tag => {
      const el = origCreate(tag);
      el.attachShadow = () => {
        const sr = env.makeEl('shadow-root');
        sr.activeElement = null;
        shadowRef = sr;
        const srAppend = sr.append;
        sr.append = (...ns) => {
          for (const n of ns) {
            if (!n) continue;
            if (n.tagName === 'SECTION') {
              let _html = '';
              let _sets = 0;
              Object.defineProperty(n, 'innerHTML', {
                configurable: true,
                get: () => _html,
                set: v => {
                  _html = String(v);
                  _sets++;
                  n._innerHtmlSetCount = _sets;
                }
              });
            }
          }
          srAppend(...ns);
        };
        return sr;
      };
      return el;
    };

    let cols = [{ id: spec.colId, tabs: ['monitor'], active: 'monitor', collapsed: false, width: 312 }];
    const widthCalls = [];
    const watchCbs = [];
    const modesObj = Object.fromEntries(spec.partNames.map(p => [p, 'xxyy']));
    const optsObj = { forceDark: true, chartMarks: true, chartDensity: true, chartWatermark: true, walletCompact: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false, sidebarCols: cols };
    env.ctx[spec.prefsName] = {
      parts: spec.partNames,
      defaults: { forceDark: true, chartMarks: true, chartDensity: true, chartWatermark: true, walletCompact: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false },
      MIN_COL_WIDTH: 200,
      MAX_COL_WIDTH: 620,
      DEFAULT_COL_WIDTH: 288,
      mode: () => {},
      part: () => {},
      opt: () => {},
      lang: () => {},
      reset: () => {},
      addCol: () => {},
      setColWidth: (id, w) => {
        widthCalls.push({ id, w });
        cols = cols.map(c => (c.id === id ? { ...c, width: w } : c));
        optsObj.sidebarCols = cols;
        for (const cb of watchCbs) cb('xxyy', 'zh', modesObj, optsObj);
      },
      watch: cb => {
        watchCbs.push(cb);
        cb('xxyy', 'zh', modesObj, optsObj);
      }
    };
    vm.runInNewContext(readText(spec.file), env.ctx);
    if (spec.file === 'ui.js') {
      env.ctx.xxUiSync({ allowed: true, mode: 'xxyy', language: 'zh', parts: modesObj, opts: optsObj });
    }
    for (const fn of docListeners.keydown || []) {
      fn({ code: 'KeyX', altKey: true, ctrlKey: false, metaKey: false, shiftKey: false, composedPath: () => [env.bodyEl], preventDefault() {} });
    }
    const popoverBox = shadowRef?.children?.find(c => c.tagName === 'SECTION');
    assert.ok(popoverBox && popoverBox.innerHTML.includes('data-part="col-widths"'), `${spec.file} Alt+X popover must render [data-part="col-widths"]`);
    assert.ok(popoverBox.innerHTML.includes(`data-col-width-range="${spec.colId}"`), `${spec.file} Alt+X popover must render range input for ${spec.colId}`);
    assert.ok(popoverBox.innerHTML.includes('data-action="colWidthReset"'), `${spec.file} Alt+X popover must render colWidthReset button`);

    const fakeRange = env.makeEl('input', { value: '460', dataset: { action: 'colWidth', colWidthRange: spec.colId, colId: spec.colId } });
    fakeRange.closest = sel => (sel === '[data-col-width-range]' ? fakeRange : null);
    popoverBox.dispatchEvent({ type: 'input', target: fakeRange, isTrusted: false });
    assert.equal(widthCalls.length, 0, `${spec.file} popover must ignore untrusted input events`);

    popoverBox.dispatchEvent({ type: 'input', target: fakeRange, isTrusted: true });
    assert.deepEqual(widthCalls[0], { id: spec.colId, w: 460 }, `${spec.file} trusted range input calls setColWidth(${spec.colId}, 460)`);

    // Active-input guard: while an <input> inside popoverBox is active, innerHTML must NOT be wiped on prefs re-render
    popoverBox.append(fakeRange);
    shadowRef.activeElement = fakeRange;
    const setCountBefore = popoverBox._innerHtmlSetCount;
    env.ctx[spec.prefsName].setColWidth(spec.colId, 500);
    assert.equal(popoverBox._innerHtmlSetCount, setCountBefore, `${spec.file} must not wipe popoverBox.innerHTML while an input inside popoverBox is focused`);
    shadowRef.activeElement = null;

    const fakeReset = env.makeEl('button', { dataset: { action: 'colWidthReset', colWidthReset: spec.colId, colId: spec.colId } });
    fakeReset.closest = sel => (sel === 'button' ? fakeReset : null);
    popoverBox.dispatchEvent({ type: 'click', target: fakeReset, isTrusted: true });
    assert.deepEqual(widthCalls[widthCalls.length - 1], { id: spec.colId, w: 288 }, `${spec.file} colWidthReset restores 288`);
  }

  // (4) Live --xx*-sb-w width propagation across all 4 sidebars
  {
    // GMGN
    const gmEnv = createTestDomEnv({ pathname: '/sol/token/SoW69', origin: 'https://gmgn.ai', hostname: 'gmgn.ai' });
    gmEnv.doc.createElementNS = (_ns, tag) => gmEnv.makeEl(tag);
    gmEnv.ctx.navigator = { language: 'zh-CN' };
    gmEnv.ctx.setInterval = () => 1;
    gmEnv.ctx.clearInterval = () => {};
    gmEnv.ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    gmEnv.ctx.chrome = makeChromeStore({
      sidebar: 'xxyy',
      sidebarColsVer: 3,
      sidebarCols: [{ id: 'c1', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 356, xSub: 'all', cfg: false }]
    });
    gmEnv.bodyEl.append(gmEnv.makeEl('main', { clientWidth: 1400 }));
    vm.runInNewContext(readText('prefs.js'), gmEnv.ctx);
    vm.runInNewContext(readText('sidebar.js'), gmEnv.ctx);
    await gmEnv.ctx.xxPrefs.watch((_m, l, p, o) => gmEnv.ctx.xxSidebarSync(p.sidebar === 'xxyy', l, o));
    assert.equal(gmEnv.doc.querySelector('aside[data-xxsb]')?.style.getPropertyValue('--xxsb-w'), '356px');
    await gmEnv.ctx.xxPrefs.setColWidth('c1', 444);
    assert.equal(gmEnv.doc.querySelector('aside[data-xxsb]')?.style.getPropertyValue('--xxsb-w'), '444px');
    gmEnv.ctx.xxSidebarSync(false);

    // DeBot
    const dbEnv = createTestDomEnv({ pathname: '/token/solana/SoW69', origin: 'https://debot.ai', hostname: 'debot.ai' });
    dbEnv.doc.createElementNS = (_ns, tag) => dbEnv.makeEl(tag);
    dbEnv.ctx.navigator = { language: 'zh-CN' };
    dbEnv.ctx.setInterval = () => 1;
    dbEnv.ctx.clearInterval = () => {};
    dbEnv.ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    dbEnv.ctx.chrome = makeChromeStore({
      debot_sidebar: 'xxyy',
      debot_sidebarColsVer: 1,
      debot_sidebarCols: [{ id: 'c1', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 356 }]
    });
    dbEnv.bodyEl.append(dbEnv.makeEl('div', { className: 'page-wrapper' }, dbEnv.makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1400 }, dbEnv.makeEl('div', { className: 'flex-1' }))));
    vm.runInNewContext(readText('debot-prefs.js'), dbEnv.ctx);
    vm.runInNewContext(readText('debot-sidebar.js'), dbEnv.ctx);
    await dbEnv.ctx.xxDebotPrefs.watch((_m, l, p, o) => dbEnv.ctx.xxDebotSidebarSync(p.sidebar === 'xxyy', l, o));
    assert.equal(dbEnv.doc.querySelector('aside[data-xxdb-sb]')?.style.getPropertyValue('--xxdb-sb-w'), '356px');
    await dbEnv.ctx.xxDebotPrefs.setColWidth('c1', 444);
    assert.equal(dbEnv.doc.querySelector('aside[data-xxdb-sb]')?.style.getPropertyValue('--xxdb-sb-w'), '444px');
    dbEnv.ctx.xxDebotSidebarSync(false);

    // BasedBot
    const bbEnv = createTestDomEnv({ pathname: '/token/solana/SoW69', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
    bbEnv.doc.createElementNS = (_ns, tag) => bbEnv.makeEl(tag);
    bbEnv.ctx.navigator = { language: 'zh-CN' };
    bbEnv.ctx.setInterval = () => 1;
    bbEnv.ctx.clearInterval = () => {};
    bbEnv.ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    bbEnv.ctx.chrome = makeChromeStore({
      basedbot_sidebar: 'xxyy',
      basedbot_sidebarColsVer: 1,
      basedbot_sidebarCols: [{ id: 'c1', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 356 }]
    });
    bbEnv.bodyEl.append(bbEnv.makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1', clientWidth: 1400 }, bbEnv.makeEl('div', { className: 'flex-1' })));
    vm.runInNewContext(readText('basedbot-prefs.js'), bbEnv.ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), bbEnv.ctx);
    await bbEnv.ctx.xxBasedbotPrefs.watch((_m, l, p, o) => bbEnv.ctx.xxBasedbotSidebarSync(p.sidebar === 'xxyy', l, o));
    assert.equal(bbEnv.doc.querySelector('aside[data-xxbb-sb]')?.style.getPropertyValue('--xxbb-sb-w'), '356px');
    await bbEnv.ctx.xxBasedbotPrefs.setColWidth('c1', 444);
    assert.equal(bbEnv.doc.querySelector('aside[data-xxbb-sb]')?.style.getPropertyValue('--xxbb-sb-w'), '444px');
    bbEnv.ctx.xxBasedbotSidebarSync(false);

    // Ave
    const avEnv = createTestDomEnv({ pathname: '/token/SoW69-solana', origin: 'https://ave.ai', hostname: 'ave.ai' });
    avEnv.doc.createElementNS = (_ns, tag) => avEnv.makeEl(tag);
    avEnv.ctx.navigator = { language: 'zh-CN' };
    avEnv.ctx.setInterval = () => 1;
    avEnv.ctx.clearInterval = () => {};
    avEnv.ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
    avEnv.ctx.chrome = makeChromeStore({
      ave_sidebar: 'xxyy',
      ave_sidebarColsVer: 1,
      ave_sidebarCols: [{ id: 'c1', tabs: ['monitor'], active: 'monitor', collapsed: false, width: 356 }]
    });
    avEnv.bodyEl.append(avEnv.makeEl('main', { clientWidth: 1400 }, avEnv.makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, avEnv.makeEl('div', { className: 'flex-1 min-w-0' }))));
    vm.runInNewContext(readText('ave-prefs.js'), avEnv.ctx);
    vm.runInNewContext(readText('ave-sidebar.js'), avEnv.ctx);
    await avEnv.ctx.xxAvePrefs.watch((_m, l, p, o) => avEnv.ctx.xxAveSidebarSync(p.sidebar === 'xxyy', l, o));
    assert.equal(avEnv.doc.querySelector('aside[data-xxav-sb]')?.style.getPropertyValue('--xxav-sb-w'), '356px');
    await avEnv.ctx.xxAvePrefs.setColWidth('c1', 444);
    assert.equal(avEnv.doc.querySelector('aside[data-xxav-sb]')?.style.getPropertyValue('--xxav-sb-w'), '444px');
    avEnv.ctx.xxAveSidebarSync(false);
  }
});

// 70. BasedBot /trackers right-pane native content visibility, multi-child grid/flex docking, and SPA nav
await checkAsync('70. BasedBot /trackers multi-child grid docking, native visibility CSS, feeder exclusion & SPA nav', async () => {
  const tick = (ms = 10) => new Promise(r => setTimeout(r, ms));
  // (1) CSS rules in basedbot-sidebar.css prevent row-2 clipping/collapsing on multi-child grid hosts
  const bbSbCss = readText('basedbot-sidebar.css');
  assert.match(bbSbCss, /\[data-xxbb-grid-host="true"\]\s*\{[^}]*grid-template-columns\s*:\s*auto\s+minmax\(0,\s*1fr\)/, 'basedbot-sidebar.css must define 2-col grid template on grid-host');
  assert.match(bbSbCss, /\[data-xxbb-grid-host="true"\]\s*\{[^}]*grid-template-rows\s*:\s*minmax\(0,\s*1fr\)/, 'basedbot-sidebar.css must define minmax(0, 1fr) row height on grid-host');
  assert.match(bbSbCss, /\[data-xxbb-grid-host="true"\]\s*>\s*\[data-xxbb-sb-dock\]\s*\{[^}]*grid-column\s*:\s*1\s*!important[^}]*grid-row\s*:\s*1\s*!important/s, 'dock must pin to grid-column:1 grid-row:1');
  assert.match(bbSbCss, /\[data-xxbb-grid-host="true"\]\s*>\s*:not\(\[data-xxbb-sb-dock\]\)\s*\{[^}]*grid-column\s*:\s*2\s*!important[^}]*grid-row\s*:\s*1\s*!important/s, 'all native non-dock children must pin to grid-column:2 grid-row:1');

  // (2) Unauthenticated /trackers with multi-child grid + inner flex-row child + Chinese label (no /token/ links)
  {
    const env = createTestDomEnv({ pathname: '/trackers', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
    env.doc.createElementNS = (_ns, tag) => env.makeEl(tag);
    env.ctx.navigator = { language: 'zh-CN' };
    env.ctx.setInterval = () => 1;
    env.ctx.clearInterval = () => {};
    env.ctx.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });

    const innerFlexRow = env.makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1' }, env.makeEl('div', {}, '钱包追踪器'));
    const absOverlay = env.makeEl('div', { className: 'absolute inset-0 pointer-events-none' }, env.makeEl('div', {}, 'X Tracker'));
    const gridHost = env.makeEl('div', { className: 'relative grid flex-1 min-h-0', clientWidth: 1440 }, innerFlexRow, absOverlay);
    const appShell = env.makeEl('div', { className: 'flex flex-col md:h-screen md:overflow-hidden' }, env.makeEl('header', {}), gridHost);
    const nextRoot = env.makeEl('div', { id: '__next' }, appShell);
    env.bodyEl.append(nextRoot);

    let cols = [{ id: 'c1', tabs: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'], active: 'track', collapsed: false, width: 412, xSub: 'all', cfg: false, chainFilter: 'auto', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    env.ctx.xxBasedbotPrefs = {
      parts: ['surface', 'chart', 'dashboard', 'panels', 'sidebar'],
      feeds: ['monitor', 'track', 'fav', 'twitter', 'trending', 'recent'],
      defaults: { forceDark: false, chartDensity: true, sidebarCollapsed: false, sidebarNewTab: false, quickNav: false },
      getCols: () => cols,
      cleanCols: c => c,
      cleanChainFilter: v => v || 'auto',
      cleanTrFilter: v => v || { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' },
      cleanTokSort: v => v || { period: '24h', dir: 'none' },
      clampWidth: w => Math.max(200, Math.min(620, Number(w) || 288)),
      setCols: next => { cols = next; },
      addCol: () => {},
      part: () => {}
    };
    vm.runInNewContext(readText('basedbot-sidebar.js'), env.ctx);
    const bh = env.ctx.xxBasedbotSidebarHelpers;
    assert.equal(bh.isBasedbotDockableRoute('/trackers'), true, '/trackers must be dockable');
    assert.equal(bh.findDockHost(env.doc), gridHost, '/trackers must dock on div.relative.grid.flex-1.min-h-0, NOT inner flex-row child');

    env.doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    env.ctx.xxBasedbotSidebarSync(true, 'zh', { sidebarCols: cols, sidebarNewTab: false });
    await tick(20);

    const dock = env.doc.querySelector('[data-xxbb-sb-dock]');
    assert.ok(dock && dock.parentElement === gridHost && gridHost.firstElementChild === dock, 'dock must be first child of gridHost');
    assert.equal(gridHost.getAttribute('data-xxbb-grid-host'), 'true');
    assert.equal(gridHost.getAttribute('data-xxbb-row-host'), null);
    assert.equal(innerFlexRow.parentElement, gridHost, 'native tracker wrapper remains child of gridHost');
    assert.equal(absOverlay.parentElement, gridHost, 'native tracker overlay layer remains child of gridHost');
    assert.equal(env.doc.querySelector('aside[data-xxbb-sb]')?.style.getPropertyValue('--xxbb-sb-w'), '412px');
    assert.equal(env.doc.querySelectorAll('[data-xxbb-sb-frame]').length, 0, '/trackers must not spawn redundant /trackers feeder iframes for track/monitor/twitter');
    const multiTrackCols = [
      { ...cols[0], id: 'c1', active: 'track' },
      { ...cols[0], id: 'c2', active: 'monitor' },
      { ...cols[0], id: 'c3', active: 'twitter' }
    ];
    env.ctx.xxBasedbotSidebarSync(true, 'zh', { sidebarCols: multiTrackCols, sidebarNewTab: false });
    await tick(15);
    assert.equal(env.doc.querySelectorAll('[data-xxbb-sb-frame]').length, 0, '/trackers covers track, monitor, and twitter with zero feeder frames');
    const feeder = bh.ensureBasedbotFeederFrame('trending', 'solana', false);
    assert.equal(feeder?.style?.zIndex, '-1', 'feeder iframe must stay at z-index: -1');

    env.ctx.xxBasedbotSidebarSync(false);
    assert.equal(gridHost.getAttribute('data-xxbb-grid-host'), null, 'unmount clears data-xxbb-grid-host');
  }

  // (3) SPA nav to /trackers across basedbot-chart.js (upward .return walk + async link safety), basedbot.js QuickNav, and basedbot-sidebar.js
  {
    const chartEnv = createTestDomEnv({ pathname: '/base', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
    const pushCalls = [];
    const assignCalls = [];
    const pushStateCalls = [];
    const routerObj = { push: href => { pushCalls.push(href); return Promise.resolve(true); }, replace: () => {}, prefetch: () => {}, pathname: '/base', events: {} };
    const routerFiber = { memoizedProps: { value: routerObj }, return: null };
    const trackersLink = chartEnv.makeEl('a', { attrs: { href: '/trackers' } }, '追踪器');
    trackersLink.__reactFiber$test = { return: { memoizedProps: {}, return: routerFiber } };
    chartEnv.bodyEl.append(chartEnv.makeEl('div', { id: '__next' }, chartEnv.makeEl('header', {}, trackersLink)));
    chartEnv.ctx.location.assign = href => assignCalls.push(href);
    chartEnv.ctx.history = { pushState: (_s, _t, u) => pushStateCalls.push(u) };
    vm.runInNewContext(readText('basedbot-chart.js'), chartEnv.ctx);

    const navigated = chartEnv.ctx.xxBasedbotChartHelpers.spaNavigateBasedbot('/trackers');
    assert.equal(navigated, true);
    assert.deepEqual(pushCalls, ['/trackers'], 'basedbot-chart.js upward .return fiber walk must invoke Next.js router.push("/trackers")');
    assert.equal(pushStateCalls.length, 0, 'router.push must not fall back to bare history.pushState');
    assert.equal(assignCalls.length, 0, 'router.push must not trigger location.assign');

    // When no fiber router is present on #__next, clicking existing <a href="/trackers"> must NOT immediately overwrite with history.pushState
    const linkEnv = createTestDomEnv({ pathname: '/base', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
    let linkClicks = 0;
    const linkPushStates = [];
    const linkAssigns = [];
    const linkEl = linkEnv.makeEl('a', { attrs: { href: '/trackers' } }, '追踪器');
    linkEl.click = () => { linkClicks++; };
    linkEnv.bodyEl.append(linkEnv.makeEl('div', { id: '__next' }, linkEnv.makeEl('header', {}, linkEl)));
    linkEnv.ctx.history = { pushState: (_s, _t, u) => linkPushStates.push(u) };
    linkEnv.ctx.location.assign = href => linkAssigns.push(href);
    vm.runInNewContext(readText('basedbot-chart.js'), linkEnv.ctx);
    linkEnv.ctx.xxBasedbotChartHelpers.spaNavigateBasedbot('/trackers');
    assert.equal(linkClicks, 1, 'basedbot-chart.js falls back to clicking existing a[href="/trackers"]');
    assert.equal(linkPushStates.length, 0, 'async <Link> click must not synchronously invoke bare history.pushState');
  }

  {
    const navEnv = createTestDomEnv({ pathname: '/base', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
    navEnv.ctx.navigator = { platform: 'MacIntel', language: 'zh-CN' };
    navEnv.ctx.getComputedStyle = () => ({ colorScheme: 'dark', backgroundColor: 'rgb(17, 17, 20)', display: 'flex', position: 'relative', getPropertyValue: () => '' });
    navEnv.ctx.matchMedia = () => ({ matches: false, addEventListener: () => {} });
    navEnv.ctx.setInterval = () => 1;
    navEnv.ctx.clearInterval = () => {};
    navEnv.ctx.chrome = makeChromeStore({ basedbot_sidebar: 'native', basedbot_quickNav: true });
    const nativeTrackerLink = navEnv.makeEl('a', { attrs: { href: '/trackers' } }, '追踪器');
    const footerStrip = navEnv.makeEl('div', { className: 'footer-prices-strip' }, 'ETH $3000');
    const footerBar = navEnv.makeEl('div', { className: 'footer-bar' }, navEnv.makeEl('button', {}, 'Discover'), nativeTrackerLink, footerStrip);
    navEnv.bodyEl.append(navEnv.makeEl('header', {}, navEnv.makeEl('a', { attrs: { href: '/trackers' } }, '追踪器')), footerBar);
    let spaEvents = [];
    navEnv.htmlEl.addEventListener('xxbb:spa-nav', ev => spaEvents.push(ev.detail?.href || navEnv.htmlEl.getAttribute('data-xxbb-spa-nav')));
    vm.runInNewContext(readText('basedbot-prefs.js'), navEnv.ctx);
    vm.runInNewContext(readText('basedbot.js'), navEnv.ctx);
    await tick(20);
    const qnHost = navEnv.doc.querySelector('[data-xxbb-quicknav]');
    assert.ok(qnHost && qnHost.innerHTML.includes('data-qn-key="track"'), 'basedbot.js QuickNav renders track button');
    const fakeTrackBtn = navEnv.makeEl('button', { dataset: { qnKey: 'track' } });
    fakeTrackBtn.closest = sel => (sel === 'button' ? fakeTrackBtn : null);
    qnHost.dispatchEvent({ type: 'click', target: fakeTrackBtn, isTrusted: true, stopPropagation() {} });
    assert.equal(navEnv.htmlEl.getAttribute('data-xxbb-spa-nav'), '/trackers', 'QuickNav track button dispatches SPA nav to /trackers');
    assert.ok(spaEvents.includes('/trackers'), 'QuickNav track button emits xxbb:spa-nav for /trackers');

    // Also test direct spec.href fallback when footer has no matching label
    nativeTrackerLink.remove();
    navEnv.htmlEl.removeAttribute('data-xxbb-spa-nav');
    spaEvents = [];
    qnHost.dispatchEvent({ type: 'click', target: fakeTrackBtn, isTrusted: true, stopPropagation() {} });
    assert.equal(navEnv.htmlEl.getAttribute('data-xxbb-spa-nav'), '/trackers', 'QuickNav track button falls back to spec.href=/trackers');
    assert.ok(spaEvents.includes('/trackers'), 'QuickNav fallback emits xxbb:spa-nav for /trackers');
  }
});

// 71. Anti-stale & real-time latency fixes across DeBot, GMGN, BasedBot, and Ave
await checkAsync('71. Anti-stale & real-time latency fixes: DeBot HTTP tap/cooldown/strip-bypass, GMGN Worker/tapFresh bypass, BasedBot poll starvation, Ave fast refresh', async () => {
  const tick = (ms = 10) => new Promise(r => setTimeout(r, ms));

  // (a) debot-tap.js security + read-only fetch/XHR tap & mutation tagging + gmgn-tap.js Worker/mutation
  {
    const dbTapSrc = readText('debot-tap.js');
    assert.equal(/postMessage\([^)]*['"]\*['"]/.test(dbTapSrc), false, 'debot-tap.js must NEVER use wildcard "*" targetOrigin');
    assert.equal(/\bsetRequestHeader\b|\bgetAllResponseHeaders\b|\bgetResponseHeader\b|document\.cookie|\blocalStorage\b/.test(dbTapSrc), false, 'debot-tap.js must never access headers, cookies, or localStorage');

    const posted = [];
    const topWin = { postMessage(msg, targetOrigin) { posted.push({ msg, targetOrigin }); } };
    class FakeXHR {
      constructor() { this.readyState = 0; this.status = 0; this.responseType = ''; this.responseText = ''; this._ls = {}; }
      open(_m, u) { this._url = u; }
      send() {}
      addEventListener(t, fn) { (this._ls[t] ||= []).push(fn); }
      _finish(status, text) {
        this.status = status; this.responseText = text; this.readyState = 4;
        for (const fn of this._ls.readystatechange || []) fn.call(this);
      }
    }
    const fakeFetch = async () => ({
      ok: true, status: 200,
      clone() { return { text: async () => JSON.stringify({ code: 0, data: { result: 'ok' } }) }; }
    });
    const loc = { origin: 'https://debot.ai', href: 'https://debot.ai/track' };
    const win = { location: loc, frameElement: null, XMLHttpRequest: FakeXHR, fetch: fakeFetch };
    win.top = win;
    win.postMessage = topWin.postMessage;
    const ctx = { window: win, location: loc, XMLHttpRequest: FakeXHR, fetch: fakeFetch, URL, URLSearchParams, globalThis: null };
    ctx.globalThis = ctx;
    vm.runInNewContext(dbTapSrc, ctx);

    const x = new FakeXHR();
    x.open('POST', 'https://debot.ai/api/wallet/track/transactions?chain=solana&user_id=secret');
    x.send('{}');
    x._finish(200, JSON.stringify({ code: 0, data: { list: [{ hash: 'h1' }] } }));
    assert.equal(posted.length, 1, 'debot-tap.js captures XHR track response');
    assert.equal(posted[0].msg.transport, 'http');
    assert.equal(posted[0].msg.path, '/api/wallet/track/transactions');
    assert.equal(posted[0].msg.search, '?chain=solana', 'debot-tap.js strips user_id');

    await ctx.fetch('https://debot.ai/api/wallet/remark/update', { method: 'POST', body: '{}' });
    await tick(5);
    assert.equal(posted.length, 2, 'debot-tap.js captures mutation fetch');
    assert.equal(posted[1].msg.event, 'mutation');

    const gmTapSrc = readText('gmgn-tap.js');
    assert.equal(/\bsetRequestHeader\b|\bgetAllResponseHeaders\b|\bgetResponseHeader\b|document\.cookie|\blocalStorage\b/.test(gmTapSrc), false, 'gmgn-tap.js remains strictly header/cookie/localStorage free');
    assert.ok(/OrigWorker/.test(gmTapSrc) && /OrigSW/.test(gmTapSrc), 'gmgn-tap.js wraps Worker and SharedWorker');
  }

  // (b) DeBot: .favorite-bar-virtual-scroller strip does NOT starve fav API polling & fallback recovers after 20s cooldown
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/token/solana/SoStrip71',
      origin: 'https://debot.ai',
      hostname: 'debot.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    let favApiCalls = 0;
    let shouldFailFav = false;
    ctx.fetch = async url => {
      const u = String(url || '');
      if (u.includes('/api/self-select/token/group/list') || u.includes('/api/token/group/list')) {
        return { ok: true, status: 200, json: async () => ({ code: 0, data: [{ group_id: 101, group_name: 'Default' }] }) };
      }
      if (u.includes('/api/self-select/token/group/rank')) {
        favApiCalls++;
        if (shouldFailFav) return { ok: false, status: 500, json: async () => ({}) };
        return {
          ok: true, status: 200,
          json: async () => ({
            code: 0,
            data: [{ chain: 'solana', address: 'SoApiFav71', symbol: 'APIFAV71', market_cap: 500000, percent_24h: 0.25 }]
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ code: 0, data: [] }) };
    };
    const stripTab = makeEl('div', { attrs: { role: 'tab', 'aria-selected': 'true' }, text: '观察代币' });
    const stripLink = makeEl('a', { attrs: { href: '/token/solana/SoStripOnly71' }, text: 'STRIP71 $10K +1%' });
    const stripScroller = makeEl('div', { className: 'favorite-bar-virtual-scroller' }, stripLink);
    const dbHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1280 }, makeEl('div', { className: 'flex-1' }));
    bodyEl.append(makeEl('div', { className: 'page-wrapper' }, stripTab, stripScroller, dbHost));
    vm.runInNewContext(readText('debot-sidebar.js'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;
    const cols = [{ id: 'c1', tabs: ['fav'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'solana', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    doc.documentElement.setAttribute('data-xxyy-debot-sidebar', 'xxyy');
    dh.renderDeBotSidebar(true, 'zh', { sidebarCols: cols });
    await tick(30);
    assert.equal(favApiCalls >= 1, true, 'DeBot loads fav API initially');
    assert.equal((dh.getCache('solana', 'fav') || []).some(x => x.title === 'APIFAV71'), true, 'DeBot stores API fav items');
    // Trigger pollAll with strip present — must NOT clobber APIFAV71 cache with strip-only row
    dh.pollAll();
    assert.equal((dh.getCache('solana', 'fav') || []).some(x => x.title === 'APIFAV71'), true, 'DeBot DOM strip must not clobber richer API fav cache');

    // Simulate API failure -> fallback -> cooldown recovery after 21s
    const realNow = Date.now;
    let fakeNow = realNow();
    ctx.Date = class extends Date {
      constructor(...args) { return args.length ? new realNow(...args) : new realNow(fakeNow); }
      static now() { return fakeNow; }
    };
    shouldFailFav = true;
    fakeNow += 4500;
    dh.pollAll();
    await tick(30);
    shouldFailFav = false;
    const callsAfterFail = favApiCalls;
    fakeNow += 4500;
    dh.pollAll();
    await tick(15);
    assert.equal(favApiCalls, callsAfterFail, 'DeBot skips failed scope during 20s cooldown');
    fakeNow += 21000;
    dh.pollAll();
    await tick(25);
    assert.equal(favApiCalls > callsAfterFail, true, 'DeBot auto-recovers from apiFallbackScopes after 20s cooldown without manual refresh');
    ctx.xxDebotSidebarSync(false);
  }

  // (c) GMGN: scheduleGmgnNativePoll clears tapFreshAt so WS-triggered DOM poll is never suppressed within 2s
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/sol/token/SoGmgn71',
      origin: 'https://gmgn.ai',
      hostname: 'gmgn.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.fetch = undefined;
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    let trackDomReads = 0;
    const trackDoc = {
      location: { pathname: '/follow', search: '?chain=sol' },
      readyState: 'complete',
      body: makeEl('body'),
      querySelector: s => trackDoc.body.querySelector(s),
      querySelectorAll: s => {
        trackDomReads++;
        return trackDoc.body.querySelectorAll(s);
      }
    };
    trackDoc.defaultView = ctx.window;
    bodyEl.append(makeEl('main', { clientWidth: 1400 }, makeEl('div', {})));
    vm.runInNewContext(readText('prefs.js'), ctx);
    vm.runInNewContext(readText('sidebar.js'), ctx);
    const gh = ctx.xxSidebarHelpers;
    gh.frames.set('https://gmgn.ai/follow?chain=sol', {
      dataset: { xxsbFrame: 'track', xxsbChain: 'sol', xxsbUrl: 'https://gmgn.ai/follow?chain=sol' },
      contentDocument: trackDoc,
      isConnected: true,
      remove() {}
    });
    const cols = [{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'sol', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    doc.documentElement.setAttribute('data-xxyy-sidebar', 'xxyy');
    ctx.xxSidebarSync(true, 'zh', { sidebarCols: cols });
    // Simulate recent HTTP tap marking tapFreshAt for sol:track
    gh.tapFreshAt.set('sol:track', Date.now());
    const readsBefore = trackDomReads;
    gh.handleGmgnTapMessage({
      __xxsbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
      body: { chain: 'sol', maker: '0xW71', base_address: 'SoFresh71', side: 'buy', quote_amount: 2 }
    }, ctx.window, 'https://gmgn.ai');
    assert.equal(gh.tapFreshAt.has('sol:track'), false, 'GMGN WS track signal clears stale tapFreshAt');
    assert.ok(trackDomReads > readsBefore, 'GMGN WS track signal clears tapFreshAt and polls DOM immediately even inside 2s HTTP tapFresh window');
    ctx.xxSidebarSync(false);
  }

  // (d) BasedBot: DOM rows on /trackers no longer reset lastLiveFeedAt to starve API polling
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/trackers',
      origin: 'https://basedbot.app',
      hostname: 'basedbot.app'
    });
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    let bbTrackApiCalls = 0;
    ctx.fetch = async url => {
      const u = String(url || '');
      if (u.includes('/api/tracker/trades')) {
        bbTrackApiCalls++;
        return {
          ok: true, status: 200,
          json: async () => ({
            trades: [{
              txHash: 'bbTx71_' + bbTrackApiCalls,
              walletAddress: 'SoBbW71',
              walletName: 'SmartBb71',
              tokenAddress: 'SoBbTok71',
              tokenSymbol: 'BB71',
              chain: 'solana',
              type: 'buy',
              volumeNative: '3.2',
              marketCap: 220000,
              timestamp: Math.floor(Date.now() / 1000)
            }]
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };
    const realNow = Date.now;
    let fakeNow = realNow();
    ctx.Date = class extends Date {
      constructor(...args) { return args.length ? new realNow(...args) : new realNow(fakeNow); }
      static now() { return fakeNow; }
    };
    const bbLs = new Map();
    ctx.localStorage = {
      get length() { return bbLs.size; },
      key: i => Array.from(bbLs.keys())[i] ?? null,
      getItem: k => (bbLs.has(k) ? bbLs.get(k) : null),
      setItem: (k, v) => { bbLs.set(String(k), String(v)); },
      removeItem: k => { bbLs.delete(k); }
    };
    ctx.window.localStorage = ctx.localStorage;
    ctx.localStorage.setItem('trackerBoot:w:1', JSON.stringify([{ address: 'SoBbW71', label: 'SmartBb71' }]));
    bodyEl.append(makeEl('div', { attrs: { id: '__next' } }, makeEl('div', { className: 'relative grid flex-1 min-h-0', clientWidth: 1280 }, makeEl('div', { className: 'flex-1' }))));
    vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
    const bh = ctx.xxBasedbotSidebarHelpers;
    bh.FEEDS.track.read = () => [{ id: 'dom_only_71', kind: 'track', chain: 'solana', maker: 'DomOnly', dir: 'buy', side: 'buy', sideText: '买入', amount: '1 SOL', symbol: 'DOM71', mc: '$100K', age: '5s', href: '/token/solana/SoDom71' }];
    const cols = [{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'all', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    ctx.xxBasedbotSidebarSync(true, 'zh', { sidebarCols: cols });
    await tick(25);
    const firstCalls = bbTrackApiCalls;
    assert.ok(firstCalls >= 1, 'BasedBot loads /api/tracker/trades initially');
    // Advance clock past 2500ms while DOM rows exist every pollAll()
    fakeNow += 2600;
    bh.pollAll();
    fakeNow += 2600;
    bh.pollAll();
    await tick(25);
    assert.ok(bbTrackApiCalls > firstCalls, 'BasedBot DOM rows must NOT starve periodic /api/tracker/trades API polling');
    ctx.xxBasedbotSidebarSync(false);
  }

  // (e) Ave: per-feed refresh < 15s (2.5s track) & DOM fast path on /follow/addr does not block API refresh
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/follow/addr',
      origin: 'https://ave.ai',
      hostname: 'ave.ai'
    });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    let avTrackCalls = 0;
    ctx.fetch = async url => {
      const u = String(url || '');
      if (u.includes('historyMonitorv2')) {
        avTrackCalls++;
        return {
          ok: true, status: 200,
          json: async () => ({
            status: 1,
            data: [{
              tx_hash: 'av71_' + avTrackCalls,
              chain: 'solana',
              token: 'SoAv71',
              symbol: 'AVAPI71',
              wallet_address: 'AvW71',
              side: 'buy',
              native_amount: 1.8,
              market_cap: 300000,
              created_at: Math.floor(Date.now() / 1000)
            }]
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ status: 1, data: { list: [] } }) };
    };
    const realNow = Date.now;
    let fakeNow = realNow();
    ctx.Date = class extends Date {
      constructor(...args) { return args.length ? new realNow(...args) : new realNow(fakeNow); }
      static now() { return fakeNow; }
    };
    const avHost = makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, makeEl('div', { className: 'flex-1 min-w-0' }));
    const trDomRow = makeEl('tr', {},
      makeEl('td', {}, makeEl('a', { attrs: { href: '/follow/addr?address=AvDom71' } }, 'AvDom71')),
      makeEl('td', {}, makeEl('span', { text: '买 1 SOL' })),
      makeEl('td', {}, makeEl('a', { attrs: { href: '/token/SoAvDom71-solana' } }, 'AVDOM71'))
    );
    bodyEl.append(makeEl('main', { clientWidth: 1400 }, trDomRow, avHost));
    vm.runInNewContext(readText('ave-prefs.js'), ctx);
    vm.runInNewContext(readText('ave-sidebar.js'), ctx);
    const ah = ctx.xxAveSidebarHelpers;
    const cols = [{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'solana', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
    ctx.xxAveSidebarSync(true, 'zh', { sidebarCols: cols });
    await tick(25);
    assert.ok(avTrackCalls >= 1, 'Ave fetches historyMonitorv2 even when /follow/addr DOM fast path has rows');
    const c1 = avTrackCalls;
    fakeNow += 2600;
    ah.pollAll();
    await tick(25);
    assert.ok(avTrackCalls > c1, 'Ave refreshes track API after 2.6s (< old 15s throttle)');
    ctx.xxAveSidebarSync(false);
  }
});

// 72. Cross-platform tap/cache/remark edge cases: GMGN Worker objects + 204 mutations + remark refresh, DeBot fav rank tap + remark deletion + superseded guard, Ave SharedWorker/mutation/empty-clear/wallets-skip, BasedBot 204/empty-fav/rerun
await checkAsync('72. Cross-platform tap, mutation, empty-cache clear, remark reversion, and race-guard regressions', async () => {
  const tick = (ms = 10) => new Promise(r => setTimeout(r, ms));

  // (a) gmgn-tap.js captures Worker/SharedWorker object frames & 204 follow_token mutations; sidebar.js triggers xxWalletRemarks.refresh() & rejects "null" avatar URLs
  {
    const posted = [];
    class FakeWorker {
      constructor() { this._ls = []; }
      addEventListener(t, fn) { if (t === 'message') this._ls.push(fn); }
      _emit(data) { for (const fn of this._ls) fn({ data }); }
    }
    class FakeSW {
      constructor() { this.port = new FakeWorker(); this.port.started = false; this.port.start = () => { this.port.started = true; }; }
    }
    const fakeFetch = async () => ({
      ok: true, status: 204,
      clone() { return { text: async () => '' }; }
    });
    const loc = { origin: 'https://gmgn.ai', href: 'https://gmgn.ai/sol/token/So1' };
    const win = { location: loc, frameElement: null, fetch: fakeFetch, Worker: FakeWorker, SharedWorker: FakeSW };
    win.top = win;
    win.postMessage = (msg, targetOrigin) => posted.push({ msg, targetOrigin });
    const ctx = { window: win, location: loc, fetch: fakeFetch, Worker: FakeWorker, SharedWorker: FakeSW, URL, URLSearchParams, globalThis: null };
    ctx.globalThis = ctx;
    vm.runInNewContext(readText('gmgn-tap.js'), ctx);

    const w = new ctx.Worker('https://gmgn.ai/ws-worker.js');
    w._emit({ channel: 'token_price', data: [{ address: 'So72', market_cap: 123456 }] });
    assert.equal(posted.length, 1, 'gmgn-tap.js must forward JS object Worker messages');
    assert.equal(posted[0].msg.transport, 'ws');

    const sw = new ctx.SharedWorker('https://gmgn.ai/shared.js');
    assert.equal(sw.port.started, false, 'gmgn-tap.js must NOT call port.start() on SharedWorker.port');
    sw.port._emit({ type: 'track_tx', data: [{ maker: 'W72' }] });
    assert.equal(posted.length, 2, 'gmgn-tap.js must forward JS object SharedWorker.port messages');

    await ctx.fetch('https://gmgn.ai/api/v1/follow_token/follow', { method: 'POST', body: '{}' });
    await tick(5);
    assert.equal(posted.length, 3, 'gmgn-tap.js must capture 204 follow_token mutation');
    assert.equal(posted[2].msg.event, 'mutation');

    const gmEnv = createTestDomEnv({ pathname: '/sol/token/So72', origin: 'https://gmgn.ai', hostname: 'gmgn.ai' });
    gmEnv.doc.createElementNS = (_ns, tag) => gmEnv.makeEl(tag);
    gmEnv.ctx.navigator = { language: 'zh-CN' };
    gmEnv.ctx.setInterval = () => 1;
    gmEnv.ctx.clearInterval = () => {};
    gmEnv.ctx.fetch = undefined;
    gmEnv.bodyEl.append(gmEnv.makeEl('main', { clientWidth: 1400 }, gmEnv.makeEl('div', {})));
    vm.runInNewContext(readText('prefs.js'), gmEnv.ctx);
    let remarkRefreshes = 0;
    const origRefresh = gmEnv.ctx.xxWalletRemarks.refresh;
    gmEnv.ctx.xxWalletRemarks.refresh = () => { remarkRefreshes++; return Promise.resolve(0); };
    vm.runInNewContext(readText('sidebar.js'), gmEnv.ctx);
    const gh = gmEnv.ctx.xxSidebarHelpers;
    gmEnv.doc.documentElement.setAttribute('data-xxyy-sidebar', 'xxyy');
    const cols = [{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'sol', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    gh.saveCache('sol', 'track', [{ id: 't72', kind: 'track', chain: 'sol', maker: 'W72', walletAddress: 'SolW72', walletAvatar: 'null', dir: 'buy', sideText: '买入', amount: '1 SOL', symbol: 'S72', mc: '$100K', href: '/sol/token/So72' }]);
    gmEnv.ctx.xxSidebarSync(true, 'zh', { sidebarCols: cols });
    const badAvBox = gmEnv.doc.querySelector('aside[data-xxsb] [data-xxsb-kind="track"] .sb-av-wallet');
    assert.equal(badAvBox?.dataset?.default, 'true', 'GMGN makeWalletAvatarBox must treat "null" URL as empty and render Jazzicon SVG immediately');
    assert.equal(badAvBox?.querySelector('img'), null, 'GMGN makeWalletAvatarBox must NOT render <img src="null">');
    gh.tapFreshAt.set('sol:track', Date.now());
    gh.handleGmgnTapMessage({ __xxsbTap: 1, v: 1, status: 200, transport: 'http', event: 'mutation', path: '/api/v1/wallet_remark', body: { ok: true } }, gmEnv.ctx.window, 'https://gmgn.ai');
    assert.ok(remarkRefreshes >= 1, 'GMGN mutation tap triggers immediate xxWalletRemarks.refresh()');
    assert.equal(gh.tapFreshAt.has('sol:track'), false, 'GMGN mutation tap clears tapFreshAt');
    void origRefresh;
    gmEnv.ctx.xxSidebarSync(false);
  }

  // (b) DeBot: 201 mutation tap, fav rank HTTP tap ingestion, remark deletion reversion, and superseded out-of-order guard
  {
    const dbPosted = [];
    const dbLoc = { origin: 'https://debot.ai', href: 'https://debot.ai/token/solana/So72' };
    const dbWin = {
      location: dbLoc, frameElement: null,
      fetch: async () => ({ ok: true, status: 201, clone() { return { text: async () => '' }; } })
    };
    dbWin.top = dbWin;
    dbWin.postMessage = (msg, targetOrigin) => dbPosted.push({ msg, targetOrigin });
    const dbTapCtx = { window: dbWin, location: dbLoc, fetch: dbWin.fetch, URL, URLSearchParams, globalThis: null };
    dbTapCtx.globalThis = dbTapCtx;
    vm.runInNewContext(readText('debot-tap.js'), dbTapCtx);
    await dbTapCtx.fetch('https://debot.ai/api/wallet/remark/add', { method: 'POST', body: '{}' });
    await tick(5);
    assert.equal(dbPosted.length, 1, 'debot-tap.js captures 201 mutation responses');
    assert.equal(dbPosted[0].msg.event, 'mutation');

    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/token/solana/So72', origin: 'https://debot.ai', hostname: 'debot.ai' });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    let resolveReq1;
    let callIdx = 0;
    ctx.fetch = url => {
      const u = String(url || '');
      if (u.includes('/api/dashboard/chain/recommend/hot_token')) {
        callIdx++;
        if (callIdx === 1) {
          return new Promise(r => { resolveReq1 = () => r({ ok: true, status: 200, json: async () => ({ code: 0, data: [{ chain: 'solana', address: 'SoOld72', symbol: 'OLD72', market_cap: 10000 }] }) }); });
        }
        return Promise.resolve({ ok: true, status: 200, json: async () => ({ code: 0, data: [{ chain: 'solana', address: 'SoNew72', symbol: 'NEW72', market_cap: 99000 }] }) });
      }
      if (u.includes('/api/wallet/remark/list')) {
        return Promise.resolve({ ok: true, status: 200, json: async () => ({ code: 0, data: [] }) });
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ code: 0, data: [] }) });
    };
    const dbHost = makeEl('div', { style: { display: 'flex', flexDirection: 'row' }, clientWidth: 1280 }, makeEl('div', { className: 'flex-1' }));
    bodyEl.append(makeEl('div', { classes: ['page-wrapper'] }, dbHost));
    vm.runInNewContext(readText('debot-sidebar.js'), ctx);
    const dh = ctx.xxDebotSidebarHelpers;
    doc.documentElement.setAttribute('data-xxyy-debot-sidebar', 'xxyy');
    const cols = [
      { id: 'c1', tabs: ['fav', 'track'], active: 'fav', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'solana', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } },
      { id: 'c2', tabs: ['fav', 'track'], active: 'track', collapsed: false, width: 288, xSub: 'all', cfg: false, chainFilter: 'solana', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }
    ];
    dh.renderDeBotSidebar(true, 'zh', { sidebarCols: cols });

    // Ingest fav rank HTTP tap directly
    ctx.window.dispatchEvent({
      type: 'message',
      data: {
        __xxdbTap: 1, v: 1, status: 200, transport: 'http',
        path: '/api/self-select/token/group/rank', search: '?group_id=1&chain=solana',
        body: { code: 0, data: [{ chain: 'solana', address: 'SoTapFav72', symbol: 'TAPFAV72', market_cap: 420000, percent_24h: 0.12 }] }
      },
      origin: 'https://debot.ai', source: ctx.window
    });
    assert.equal((dh.getCache('solana', 'fav') || []).some(x => x.title === 'TAPFAV72'), true, 'DeBot fav rank HTTP tap updates fav cache immediately');

    // Out-of-order concurrent request guard
    const p1 = dh.fetchDeBotFeedViaApi('trending', 'solana', { bypassInFlight: true });
    const p2 = dh.fetchDeBotFeedViaApi('trending', 'solana', { bypassInFlight: true });
    const r2 = await p2;
    resolveReq1();
    const r1 = await p1;
    assert.equal(r2.items?.[0]?.title, 'NEW72', 'Newer concurrent request returns NEW72');
    assert.equal(r1.superseded, true, 'Superseded older concurrent request is flagged superseded: true');

    // Remark hydration + deletion reverts fromRemark track item back to KOL/shortAddr + track HTTP tap ingestion
    ctx.window.dispatchEvent({
      type: 'message',
      data: { __xxdbTap: 1, v: 1, status: 200, transport: 'http', path: '/api/wallet/remark/list', search: '', body: { code: 0, data: [{ wallet: 'SoAddr72xxxxxxxxxxxxxx', remark: 'TempRemark72', color: '#22c55e' }] } },
      origin: 'https://debot.ai', source: ctx.window
    });
    const parsedWithRemark = dh.parseTrackTransactionsApiPayload({
      code: 0,
      data: {
        transactions: [{ chain: 'solana', token: 'SoTk72', trader: 'SoAddr72xxxxxxxxxxxxxx', op: 'buy', volume: 500, price: 0.1, time: 1700000000 }],
        meta: {
          token: { SoTk72: { symbol: 'TK72', chain: 'solana', total_supply: 1000000 } },
          wallet: { SoAddr72xxxxxxxxxxxxxx: { kol_smart_wallet: { alias: 'KolFallback72' } } }
        }
      }
    }, 'solana');
    dh.saveCache('solana', 'track', parsedWithRemark.items);
    assert.equal(dh.getCache('solana', 'track')[0].maker, 'TempRemark72');
    // Simulate remark deletion via empty remark/list HTTP tap
    ctx.window.dispatchEvent({
      type: 'message',
      data: { __xxdbTap: 1, v: 1, status: 200, transport: 'http', path: '/api/wallet/remark/list', search: '', body: { code: 0, data: [] } },
      origin: 'https://debot.ai', source: ctx.window
    });
    assert.equal(dh.getCache('solana', 'track')[0].maker, 'KolFallback72', 'Deleting remark reverts cached track item maker to KOL alias');

    // Track HTTP tap ingestion (no TDZ error, no mutation-loop)
    ctx.window.dispatchEvent({
      type: 'message',
      data: {
        __xxdbTap: 1, v: 1, status: 200, transport: 'http',
        path: '/api/wallet/track/transactions', search: '?chain=solana',
        body: {
          code: 0,
          data: {
            transactions: [{ chain: 'solana', token: 'SoTapTr72', trader: 'SoTrader72xxxxxxxxxxxx', op: 'buy', volume: 300, price: 0.1, time: 1700000010 }],
            meta: { token: { SoTapTr72: { symbol: 'TAPTR72', chain: 'solana', total_supply: 1000000 } } }
          }
        }
      },
      origin: 'https://debot.ai', source: ctx.window
    });
    assert.equal((dh.getCache('solana', 'track') || []).some(x => x.symbol === 'TAPTR72'), true, 'DeBot /api/wallet/track/transactions HTTP tap ingests TAPTR72 immediately');
    ctx.xxDebotSidebarSync(false);
  }

  // (c) Ave: SharedWorker Comlink tap + mutation tap + wallets/favorite skip + empty fav cache clear
  {
    const avPosted = [];
    class FakePort {
      constructor() { this._ls = []; this.started = false; }
      addEventListener(t, fn) { if (t === 'message') this._ls.push(fn); }
      start() { this.started = true; }
      _emit(data) { for (const fn of this._ls) fn({ data }); }
    }
    class FakeSW { constructor() { this.port = new FakePort(); } }
    const avLoc = { origin: 'https://ave.ai', href: 'https://ave.ai/token/So72-solana' };
    const avFetch = async () => ({ ok: true, status: 204, clone() { return { text: async () => '' }; } });
    const avWin = { location: avLoc, frameElement: null, fetch: avFetch, SharedWorker: FakeSW };
    avWin.top = avWin;
    avWin.postMessage = (msg, targetOrigin) => avPosted.push({ msg, targetOrigin });
    const avTapCtx = { window: avWin, location: avLoc, fetch: avFetch, SharedWorker: FakeSW, URL, URLSearchParams, globalThis: null };
    avTapCtx.globalThis = avTapCtx;
    vm.runInNewContext(readText('ave-tap.js'), avTapCtx);

    const sw = new avTapCtx.SharedWorker('https://ave.ai/comlink-sw.js');
    assert.equal(sw.port.started, false, 'ave-tap.js must NOT call port.start() on SharedWorker.port');
    sw.port._emit({ type: 'APPLY', argumentList: ['pricev2', { prices: [{ token: 'So72', price: 1.2 }] }] });
    assert.equal(avPosted.length, 1, 'ave-tap.js captures SharedWorker Comlink stream messages');

    await avTapCtx.fetch('https://ccwlsc.com/v2api/uniform_monitor/v1/tokens/add', { method: 'POST', body: '{}' });
    await tick(5);
    assert.equal(avPosted.length, 2, 'ave-tap.js captures watchlist mutation endpoint');
    assert.equal(avPosted[1].msg.event, 'mutation');

    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/token/So72-solana', origin: 'https://ave.ai', hostname: 'ave.ai' });
    doc.createElementNS = (_ns, tag) => makeEl(tag);
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    let returnEmptyFav = false;
    ctx.fetch = async url => {
      const u = String(url || '');
      if (u.includes('/v2api/uniform_monitor/v1/tokens/favorite')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            status: 1,
            data: returnEmptyFav ? [] : [{ token: 'SoFav72', chain: 'solana', symbol: 'AVFAV72', market_cap: 150000 }]
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ status: 1, data: [] }) };
    };
    const avHost = makeEl('div', { className: 'flex gap-1px min-w-0 w-full', clientWidth: 1400 }, makeEl('div', { className: 'flex-1 min-w-0' }));
    bodyEl.append(makeEl('main', { clientWidth: 1400 }, avHost));
    vm.runInNewContext(readText('ave-prefs.js'), ctx);
    vm.runInNewContext(readText('ave-sidebar.js'), ctx);
    const ah = ctx.xxAveSidebarHelpers;
    // wallets/favorite wallet-only payload must NOT produce fake "TOKEN" track cards
    const fakeParsed = ah.parseAveTrackPayload({ status: 1, data: [{ wallet_address: 'AvOnlyWallet72', remark: 'Whale72' }] }, 'solana');
    assert.equal(fakeParsed.length, 0, 'Ave parseAveTrackPayload skips wallet-only entries without token/href');

    doc.documentElement.setAttribute('data-xxyy-ave-sidebar', 'xxyy');
    const cols = [{ id: 'c1', tabs: ['fav'], active: 'fav', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'solana', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    ctx.xxAveSidebarSync(true, 'zh', { sidebarCols: cols });
    await tick(20);
    assert.equal((ah.getCache('all', 'fav') || []).length, 1, 'Ave loads fav initially');
    returnEmptyFav = true;
    ah.handleTapMessage({
      data: { __xxavTap: 1, v: 1, status: 200, transport: 'http', event: 'mutation', path: '/v2api/uniform_monitor/v1/tokens/delete', body: { status: 1 } },
      origin: 'https://ave.ai', source: ctx.window
    });
    await tick(25);
    assert.equal(ah.getCache('all', 'fav'), null, 'Ave mutation + empty fav API response clears stale fav cache');
    ctx.xxAveSidebarSync(false);
  }

  // (d) BasedBot: DELETE /api/watchlist 204 mutation, empty watchlist tap clear, and apiPendingRerun when WS arrives mid-flight
  {
    const bbPosted = [];
    const bbLoc = { origin: 'https://basedbot.app', href: 'https://basedbot.app/base' };
    const bbFetch = async () => ({ ok: true, status: 204, clone() { return { text: async () => '' }; } });
    const bbWin = { location: bbLoc, frameElement: null, fetch: bbFetch };
    bbWin.top = bbWin;
    bbWin.postMessage = (msg, targetOrigin) => bbPosted.push({ msg, targetOrigin });
    const bbTapCtx = { window: bbWin, location: bbLoc, fetch: bbFetch, URL, URLSearchParams, globalThis: null };
    bbTapCtx.globalThis = bbTapCtx;
    vm.runInNewContext(readText('basedbot-tap.js'), bbTapCtx);

    await bbTapCtx.fetch('https://api.basedbot.app/api/watchlist/So72', { method: 'DELETE' });
    await tick(5);
    assert.equal(bbPosted.length, 1, 'basedbot-tap.js captures DELETE /api/watchlist 204 mutation');
    assert.equal(bbPosted[0].msg.event, 'mutation');

    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({ pathname: '/token/solana/SoBb72', origin: 'https://basedbot.app', hostname: 'basedbot.app' });
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    let resolveFirstTr;
    let trCalls = 0;
    ctx.fetch = url => {
      const u = String(url || '');
      if (u.includes('/api/tracker/trades')) {
        trCalls++;
        if (trCalls === 1) {
          return new Promise(r => {
            resolveFirstTr = () => r({ ok: true, status: 200, json: async () => ({ trades: [{ txHash: 't1', walletAddress: 'W72', tokenAddress: 'Tk1', tokenSymbol: 'OLD72', chain: 'solana', type: 'buy', volumeNative: '1', marketCap: 50000, timestamp: 1700000000 }] }) });
          });
        }
        return Promise.resolve({ ok: true, status: 200, json: async () => ({ trades: [{ txHash: 't2', walletAddress: 'W72', tokenAddress: 'Tk2', tokenSymbol: 'NEW72', chain: 'solana', type: 'buy', volumeNative: '2', marketCap: 90000, timestamp: 1700000005 }] }) });
      }
      return Promise.resolve({ ok: false, status: 404, json: async () => ({}) });
    };
    const bbLs = new Map();
    ctx.localStorage = {
      get length() { return bbLs.size; },
      key: i => Array.from(bbLs.keys())[i] ?? null,
      getItem: k => (bbLs.has(k) ? bbLs.get(k) : null),
      setItem: (k, v) => { bbLs.set(String(k), String(v)); },
      removeItem: k => { bbLs.delete(k); }
    };
    ctx.window.localStorage = ctx.localStorage;
    ctx.localStorage.setItem('trackerBoot:w:1', JSON.stringify([{ address: 'W72', label: 'Smart72' }]));
    bodyEl.append(makeEl('div', { attrs: { id: '__next' } }, makeEl('div', { className: 'flex flex-col md:flex-row md:flex-1', clientWidth: 1280 }, makeEl('div', { className: 'flex-1' }))));
    vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
    const bh = ctx.xxBasedbotSidebarHelpers;
    doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    bh.saveCache('solana', 'fav', [{ kind: 'token', id: 'solana:tk72', chain: 'solana', title: 'FAV72', href: '/token/solana/Tk72' }]);
    bh.handleBasedbotTapMessage({ __xxbbTap: 1, v: 1, status: 200, path: '/api/watchlist', search: '?chain=solana', body: { tokens: [] } }, ctx.window, 'https://basedbot.app');
    assert.equal(bh.getCache('solana', 'fav'), null, 'BasedBot empty /api/watchlist tap clears stale fav cache');

    const cols = [{ id: 'c1', tabs: ['track'], active: 'track', collapsed: false, width: 320, xSub: 'all', cfg: false, chainFilter: 'all', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];
    ctx.xxBasedbotSidebarSync(true, 'zh', { sidebarCols: cols });
    await tick(10);
    assert.equal(trCalls, 1, 'BasedBot starts first /api/tracker/trades request');
    // WS trade arrives while first request is still in flight
    bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
      body: { type: 'trade', data: { chain: 'solana', walletAddress: 'W72', tokenAddress: 'Tk2', side: 'buy', volumeNative: 2 } }
    }, ctx.window, 'https://basedbot.app');
    resolveFirstTr();
    await tick(25);
    assert.equal(trCalls >= 2, true, 'BasedBot apiPendingRerun triggers immediate follow-up fetch when WS arrives mid-flight');
    assert.equal((bh.getCache('all', 'track') || []).some(x => x.symbol === 'NEW72'), true, 'BasedBot follow-up fetch ingests NEW72');
    ctx.xxBasedbotSidebarSync(false);
  }
});

// 73. BasedBot 推特 → 关注 (xSub === 'mine' / twitter_mine) zero-fallthrough, strict isolation & stale cache purge
await checkAsync('73. BasedBot twitter_mine zero-fallthrough, strict WS/HTTP/DOM isolation & stale cache purge', async () => {
  const tick = (ms = 10) => new Promise(r => setTimeout(r, ms));
  const makeStorage = () => {
    const map = new Map();
    return {
      get length() { return map.size; },
      key: i => Array.from(map.keys())[i] ?? null,
      getItem: k => (map.has(String(k)) ? map.get(String(k)) : null),
      setItem: (k, v) => { map.set(String(k), String(v)); },
      removeItem: k => { map.delete(String(k)); },
      clear: () => { map.clear(); }
    };
  };

  // (a) basedbot-tap.js security invariants, /api/x-tracker/ HTTP capture & Worker socials/posts/tweets pass-through
  {
    const bbTapSrc = readText('basedbot-tap.js');
    assert.equal(/\bsetRequestHeader\b|\bgetAllResponseHeaders\b|\bgetResponseHeader\b|document\.cookie|\blocalStorage\b|\bsessionStorage\b|postMessage\([^)]*['"]\*['"]/.test(bbTapSrc), false, 'basedbot-tap.js has zero header/cookie/storage/wildcard-origin violations');
    const posted = [];
    class FakeWorker {
      constructor() { this._ls = []; }
      addEventListener(t, fn) { if (t === 'message') this._ls.push(fn); }
      _emit(data) { for (const fn of this._ls) fn({ data }); }
    }
    const loc = { origin: 'https://basedbot.app', href: 'https://basedbot.app/trackers' };
    const fakeFetch = async () => ({
      ok: true, status: 200,
      clone() { return { text: async () => JSON.stringify({ posts: [{ id: 'xt1', author: { handle: 'Followed73' }, text: 'X tracker post' }] }) }; }
    });
    const win = { location: loc, frameElement: null, fetch: fakeFetch, Worker: FakeWorker };
    win.top = win;
    win.postMessage = (msg, targetOrigin) => posted.push({ msg, targetOrigin });
    const tapCtx = { window: win, location: loc, fetch: fakeFetch, Worker: FakeWorker, URL, URLSearchParams, globalThis: null };
    tapCtx.globalThis = tapCtx;
    vm.runInNewContext(bbTapSrc, tapCtx);

    await tapCtx.fetch('https://basedbot.app/api/x-tracker/handles', { method: 'POST', body: '{}' });
    await tick(5);
    assert.equal(posted.length, 1, 'basedbot-tap.js captures POST /api/x-tracker/ as read-post');
    assert.equal(posted[0].msg.path, '/api/x-tracker/handles');
    assert.equal(posted[0].msg.transport, undefined);
    assert.notEqual(posted[0].msg.event, 'mutation');

    const wk = new tapCtx.Worker('https://basedbot.app/ws-worker.js');
    wk._emit({ socials: ['@Followed73'], posts: [{ id: 'w1', author: { handle: 'Followed73' }, text: 'worker post' }] });
    assert.equal(posted.length, 2, 'basedbot-tap.js passes Worker objects carrying socials/posts without init handshake');
    assert.equal(posted[1].msg.transport, 'ws');
  }

  // (b) Boot cache sanitization + xSub === 'mine' zero-fallthrough + WS/HTTP/DOM isolation + render purge
  {
    const { ctx, doc, bodyEl, makeEl } = createTestDomEnv({
      pathname: '/trackers',
      origin: 'https://basedbot.app',
      hostname: 'basedbot.app'
    });
    ctx.navigator = { language: 'zh-CN' };
    ctx.setInterval = () => 1;
    ctx.clearInterval = () => {};
    ctx.localStorage = makeStorage();
    ctx.sessionStorage = makeStorage();
    ctx.window.localStorage = ctx.localStorage;
    ctx.window.sessionStorage = ctx.sessionStorage;

    // Seed polluted warm/session caches simulating older global tweets stuck in twitter_mine
    const pollutedMine = [{
      kind: 'twitter',
      id: 'tw:polluted-global-73',
      author: 'Stranger',
      handle: '@Stranger73',
      body: 'Global tweet leaked into mine',
      tweetUrl: 'https://x.com/Stranger73/status/1',
      tsMs: 1700000000000
    }];
    const validAll = [{
      kind: 'twitter',
      id: 'tw:global-all-73',
      author: 'Global',
      handle: '@Global73',
      body: 'Legit global tweet',
      tweetUrl: 'https://x.com/Global73/status/2',
      tsMs: 1700000001000
    }];
    ctx.localStorage.setItem('xxyy_basedbot_warm_v1', JSON.stringify({
      'all:twitter_mine': { ts: Date.now(), items: pollutedMine },
      'all:twitter_all': { ts: Date.now(), items: validAll }
    }));
    ctx.sessionStorage.setItem('xxyy_basedbot_sb_cache_v1', JSON.stringify({
      'all:twitter_mine': pollutedMine,
      'all:twitter_all': validAll
    }));

    const fetchLog = [];
    let walletsMode = 'empty'; // 'empty' | 'fail' | 'ok'
    ctx.fetch = async url => {
      const u = String(url || '');
      fetchLog.push(u);
      if (u.includes('/api/social-posts/wallets')) {
        if (walletsMode === 'fail') return { ok: false, status: 500, json: async () => ({ error: 'boom' }) };
        if (walletsMode === 'empty') return { ok: true, status: 200, json: async () => ({ platform: 'fomo', items: [] }) };
        return {
          ok: true, status: 200,
          json: async () => ({
            platform: 'fomo',
            items: [{ id: 'wal-73', platform: 'fomo', text: 'Wallet tracked post', postedAt: '2026-12-05T07:00:00Z', author: { handle: 'WalletAlpha73', displayName: 'WalletAlpha' } }]
          })
        };
      }
      if (u.includes('/api/social-posts/feed')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            platform: 'fomo',
            items: [{ id: 'feed-leak-73', platform: 'fomo', text: 'Global fomo feed tweet', postedAt: '2026-12-05T07:01:00Z', author: { handle: 'Stranger73', displayName: 'Stranger' } }]
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };

    const host = makeEl('div', { className: 'relative grid flex-1 min-h-0', clientWidth: 1280 }, makeEl('div', { className: 'flex flex-1 min-h-0' }));
    bodyEl.append(makeEl('div', { attrs: { id: '__next' } }, host));

    vm.runInNewContext(readText('basedbot-prefs.js'), ctx);
    vm.runInNewContext(readText('basedbot-sidebar.js'), ctx);
    const bh = ctx.xxBasedbotSidebarHelpers;

    // Polluted twitter_mine cache must be purged at boot, while twitter_all remains intact
    assert.equal(bh.getCache('all', 'twitter_mine'), null, 'Boot sanitization purges polluted unfollowed items from twitter_mine');
    assert.equal((bh.getCache('all', 'twitter_all') || []).length, 1, 'Boot sanitization preserves twitter_all cache');

    doc.documentElement.setAttribute('data-xxyy-basedbot-sidebar', 'xxyy');
    const mineCols = [{ id: 'c1', tabs: ['twitter'], active: 'twitter', collapsed: false, width: 320, xSub: 'mine', cfg: false, chainFilter: 'all', trFilter: { sides: ['buy', 'sell', 'transfer_in', 'transfer_out'], amtOn: false, minAmt: '' }, tokSort: { period: '24h', dir: 'none' } }];

    // 1) Empty followed list -> zero fetch to /api/social-posts/feed & honest empty state
    ctx.xxBasedbotSidebarSync(true, 'zh', { sidebarCols: mineCols });
    await tick(25);
    assert.equal(fetchLog.some(u => u.includes('/api/social-posts/feed')), false, 'xSub=mine with empty followed list must NEVER call /api/social-posts/feed');
    assert.equal(bh.getCache('all', 'twitter_mine'), null, 'twitter_mine cache stays empty when nothing followed');
    assert.ok(/暂无已关注的推特动态/.test(doc.querySelector('.xxbb-sb-empty-text')?.textContent || ''), 'Honest Chinese empty state shown for twitter_mine');

    // Also test direct fetchBasedbotTwitterApi('mine') on empty list, empty wallets API, and failed wallets API
    const resNoWallets = await bh.fetchBasedbotTwitterApi('mine');
    assert.equal(resNoWallets.ok, true);
    assert.equal(resNoWallets.items.length, 0);
    assert.equal(resNoWallets.confirmedEmpty, true);
    assert.equal(fetchLog.some(u => u.includes('/api/social-posts/feed')), false, 'fetchBasedbotTwitterApi("mine") with no wallets must NEVER call /api/social-posts/feed');

    ctx.localStorage.setItem('trackerBoot:w:1', JSON.stringify([{ address: 'SoWal73', label: 'W73' }]));
    walletsMode = 'empty';
    const resEmptyApi = await bh.fetchBasedbotTwitterApi('mine');
    assert.equal(resEmptyApi.ok, true);
    assert.equal(resEmptyApi.items.length, 0);
    assert.equal(resEmptyApi.confirmedEmpty, true);
    assert.equal(fetchLog.some(u => u.includes('/api/social-posts/feed')), false, 'fetchBasedbotTwitterApi("mine") with empty wallets API must NEVER fall through to /api/social-posts/feed');

    walletsMode = 'fail';
    const resFailApi = await bh.fetchBasedbotTwitterApi('mine');
    assert.equal(resFailApi.ok, false);
    assert.equal(resFailApi.items.length, 0);
    assert.equal(fetchLog.some(u => u.includes('/api/social-posts/feed')), false, 'fetchBasedbotTwitterApi("mine") with 500 wallets API must NEVER fall through to /api/social-posts/feed');

    // 2) Injecting unfollowed item into saveCache('all', 'twitter_mine') is immediately rejected
    bh.saveCache('all', 'twitter_mine', pollutedMine);
    assert.equal(bh.getCache('all', 'twitter_mine'), null, 'saveCache("all", "twitter_mine") rejects unfollowed global tweets');

    // 3) WS bb:subscribed sets authoritative handles & purges unfollowed items; WS socialRecords isolates twitter_mine vs twitter_all
    bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
      body: { type: 'bb:subscribed', socials: ['@Followed73'], social_all: true }
    }, ctx.window, 'https://basedbot.app');
    assert.deepEqual(Array.from(bh.readBasedbotFollowedXHandles().handles), ['followed73']);

    bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
      body: {
        type: 'SOCIAL_POST',
        data: [
          { id: 'ws-f73', author: { handle: 'Followed73', displayName: 'Followed' }, text: 'Followed WS tweet', postedAt: '2026-12-05T07:05:00Z' },
          { id: 'ws-s73', author: { handle: 'Stranger73', displayName: 'Stranger' }, text: 'Unfollowed WS tweet', postedAt: '2026-12-05T07:05:01Z' }
        ]
      }
    }, ctx.window, 'https://basedbot.app');
    const mineAfterWs = bh.getCache('all', 'twitter_mine') || [];
    const allAfterWs = bh.getCache('all', 'twitter_all') || [];
    assert.equal(mineAfterWs.length, 1, 'WS socialRecords routes only followed handle to twitter_mine');
    assert.equal(mineAfterWs[0].handle, '@Followed73');
    assert.equal(allAfterWs.some(x => x.handle === '@Stranger73') && allAfterWs.some(x => x.handle === '@Followed73'), true, 'WS socialRecords routes all tweets to twitter_all');

    // Re-subscribing with empty socials: [] must purge previously followed @Followed73 from twitter_mine
    bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'ws', path: '/ws',
      body: { type: 'bb:subscribed', socials: [], social_all: false }
    }, ctx.window, 'https://basedbot.app');
    assert.equal(bh.getCache('all', 'twitter_mine'), null, 'Authoritative empty bb:subscribed socials purges stale twitter_mine items');
    assert.ok(/暂无已关注的推特动态/.test(doc.querySelector('.xxbb-sb-empty-text')?.textContent || ''), 'View re-renders honest empty state after purge');

    // Re-follow @Followed73 and verify HTTP /api/social-posts/feed NEVER leaks into twitter_mine even if handle matches
    bh.recordFollowedXHandles(['@Followed73'], { replace: true, known: true });
    bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'http', path: '/api/social-posts/feed', search: '?platform=fomo&limit=40',
      body: {
        platform: 'fomo',
        items: [{ id: 'http-feed-73', platform: 'fomo', text: 'Global fomo feed post', postedAt: '2026-12-05T07:06:00Z', author: { handle: 'Followed73', displayName: 'Followed' } }]
      }
    }, ctx.window, 'https://basedbot.app');
    assert.equal(bh.getCache('all', 'twitter_mine'), null, 'HTTP /api/social-posts/feed must NEVER leak into twitter_mine');
    assert.equal((bh.getCache('all', 'twitter_all') || []).some(x => x.id === 'tw:http-feed-73' || x.body === 'Global fomo feed post'), true, 'HTTP /api/social-posts/feed populates twitter_all');

    // HTTP /api/social-posts/wallets routes strictly to twitter_mine and NOT twitter_all
    bh.handleBasedbotTapMessage({
      __xxbbTap: 1, v: 1, status: 200, transport: 'http', path: '/api/social-posts/wallets', search: '',
      body: {
        platform: 'fomo',
        items: [{ id: 'http-wal-73', platform: 'fomo', text: 'Wallet-only tweet', postedAt: '2026-12-05T07:07:00Z', author: { handle: 'WalletOnly73', displayName: 'WalletOnly' } }]
      }
    }, ctx.window, 'https://basedbot.app');
    assert.equal((bh.getCache('all', 'twitter_mine') || []).some(x => x.body === 'Wallet-only tweet'), true, 'HTTP /api/social-posts/wallets populates twitter_mine');
    assert.equal((bh.getCache('all', 'twitter_all') || []).some(x => x.body === 'Wallet-only tweet'), false, 'HTTP /api/social-posts/wallets does not leak into twitter_all');

    // 4) readBasedbotTwitterDom: login gate ignored, strictly gated to twitter_mine, parses real X 追踪器 card
    const xLoginBtn = makeEl('button', { text: '连接' });
    const xHeading = makeEl('h2', { text: 'X 追踪器' });
    const xSub = makeEl('p', { text: '你关注的 X 账号的推文，实时显示在图表旁边。' });
    const xBox = makeEl('div', {}, xHeading, xSub, xLoginBtn);
    host.append(xBox);
    assert.deepEqual(Array.from(bh.readBasedbotTwitterDom(doc, 'twitter_mine')), [], 'Disconnected X 追踪器 login gate yields []');

    const cardLink = makeEl('a', { attrs: { href: 'https://x.com/NativeDom73/status/99973' }, text: '@NativeDom73' });
    const cardBody = makeEl('p', { attrs: { 'data-testid': 'tweetText' }, text: 'Alpha tweet from native X tracker' });
    const cardAuthor = makeEl('strong', { text: 'NativeAlpha' });
    const cardEl = makeEl('article', {}, cardAuthor, cardLink, cardBody);
    xBox.append(cardEl);
    assert.deepEqual(Array.from(bh.readBasedbotTwitterDom(doc, 'twitter_all')), [], 'readBasedbotTwitterDom refuses to populate twitter_all');
    const domParsed = bh.readBasedbotTwitterDom(doc, 'twitter_mine');
    assert.equal(domParsed.length, 1, 'readBasedbotTwitterDom extracts native X 追踪器 card for twitter_mine');
    assert.equal(domParsed[0].handle, '@nativedom73');
    assert.equal(domParsed[0].mineVerified, true);
    assert.equal(domParsed[0].followedSource, 'dom');

    assert.equal(fetchLog.some(u => u.includes('/api/social-posts/feed')), false, 'Throughout entire xSub=mine session /api/social-posts/feed was never called');
    ctx.xxBasedbotSidebarSync(false);
  }
});

const failed = results.filter(r => !r.ok);
if (failed.length) {
  console.error(`\n${failed.length} verification check(s) failed.`);
  process.exit(1);
}
console.log(`\nAll ${results.length} verification checks passed.`);
