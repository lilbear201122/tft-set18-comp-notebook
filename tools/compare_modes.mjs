// 三處版面比對：用同一個陣容量本機／雲端版／分享頁的版面數字，差超過 1px 就失敗（介面三處共用.md「驗收」）。
//
//   node tools/compare_modes.mjs --page cloud=http://127.0.0.1:8801/index.html --page local=... \
//        --share http://127.0.0.1:8802/index.html --comp <陣容id> [--comp <id>…] [--base cloud] [--shot <資料夾>]
//
// --page：筆記本型的頁面（本機、雲端版），開 `#comp=<id>` 打開指定陣容。
// --share：分享頁；分享連結在 --base 那頁裡用 shareEncode 現做（附上筆記），所以三處一定是同一份陣容。
// 比的是：頁面寬、各區塊位置大小、兩排高度、羈絆清單（這頁幾個、翻頁鈕位置）、組法格寬度、評分列、分級表列數、滾輪三個停點。
// 要用 Playwright（雲端測試機內建；本機沒有就 npm i -D playwright）。
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');   // 用 require 才找得到全域安裝的

const args = process.argv.slice(2);
const pages = [], comps = [];
let share = null, base = null, shot = null, width = 1440, height = 900;
for (let i = 0; i < args.length; i++) {
  const a = args[i], v = args[i + 1];
  if (a === '--page') { const [n, ...u] = v.split('='); pages.push({ name: n, url: u.join('=') }); i++; }
  else if (a === '--share') { share = v; i++; }
  else if (a === '--comp') { comps.push(v); i++; }
  else if (a === '--base') { base = v; i++; }
  else if (a === '--shot') { shot = v; i++; }
  else if (a === '--size') { [width, height] = v.split('x').map(Number); i++; }
}
if (!pages.length || !comps.length) { console.error('要給 --page 和 --comp'); process.exit(2); }
base = base || pages[0].name;

/* 在頁面裡量：只用三處共有的 class，不靠 id（舊分享頁的 id 不一樣） */
function measure() {
  const r = el => { if (!el) return null; const b = el.getBoundingClientRect(); return b.width || b.height ? [Math.round(b.left), Math.round(b.top + scrollY), Math.round(b.width), Math.round(b.height)] : null; };
  const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
  const grid = q('.main-grid');
  const top = el => el.getBoundingClientRect().top + scrollY;
  const max = document.documentElement.scrollHeight - innerHeight;
  const stops = [0, top(q('.topbar')) - 6, top(q('.tabbed')) - 12].map(y => Math.round(Math.max(0, Math.min(max, y))));
  const pager = q('.trait-pager');
  const pagerVisible = pager && getComputedStyle(pager).display !== 'none' && getComputedStyle(pager).visibility !== 'hidden'
    && [...pager.querySelectorAll('button')].some(b => getComputedStyle(b).visibility !== 'hidden');
  return {
    pageWidth: document.documentElement.scrollWidth,
    app: r(q('.app')),
    topbar: r(q('.topbar')),
    compBar: r(q('.comp-bar')),
    varChips: qa('.var-chip').map(c => Math.round(c.getBoundingClientRect().width)),
    mainGrid: r(grid),
    row1h: grid && getComputedStyle(grid).getPropertyValue('--row1-h').trim(),
    row2h: grid && getComputedStyle(grid).getPropertyValue('--row2-h').trim(),
    traitsPanel: r(q('.traits-panel')),
    traitRows: qa('.traits-list .trait-row').length,
    traitNames: qa('.traits-list .trait-row .trait-name').map(e => e.textContent),
    pagerVisible: !!pagerVisible,
    pagerBox: pagerVisible ? r(pager) : null,
    boardPanel: r(q('.board-panel')),
    notesCard: r(q('.notes-card')),
    sidebar: r(q('.sidebar')),
    ratingRows: qa('#compRating .rating-row').length,
    ratingOn: qa('#compRating .rating-btn.on').map(b => b.textContent).join(','),
    tierRows: qa('.tier-board .tier-row').length,
    tierAugs: qa('.tier-board .tier-row .tier-aug').length,
    tabbed: r(q('.tabbed')),
    stops,
  };
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
let failed = false;
const SKIP_EXACT = new Set(['traitNames']);   // 名稱另外比（印出來），不算 px
// 分享頁照設計少掉的東西（介面三處共用.md「分享模式顯示什麼」）：海克斯只列有分級的、沒有「未分級」列，所以分級表和頁面總高度本來就不同。
// 滾輪停點（stops）照樣要一樣。
const SHARE_EXPECTED = new Set(['tierRows', 'tierAugs', 'tabbed', 'app']);
for (const compId of comps) {
  const results = {};
  let shareUrl = null;
  for (const p of pages) {
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    page.on('response', r => { if (r.status() >= 400 && !/\/api\/|share-config\.js/.test(r.url())) errs.push(r.status() + ' ' + r.url()); });   // 缺檔（例如部署漏帶圖片）
    await page.goto(p.url + '#comp=' + encodeURIComponent(compId));
    await page.waitForTimeout(1200);
    results[p.name] = await page.evaluate(measure);
    if (errs.length) { console.log(`[${p.name}] 主控台錯誤：`, errs); failed = true; }
    if (p.name === base && share) {
      const code = await page.evaluate(async () => shareEncode(activeComp(), (window.SHARE_CONFIG && window.SHARE_CONFIG.season) || '19', true));
      shareUrl = share + '#' + code;
    }
    if (shot) await page.screenshot({ path: `${shot}/${compId}-${p.name}.png`, fullPage: true });
    await page.close();
  }
  if (shareUrl) {
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    page.on('response', r => { if (r.status() >= 400 && !/\/api\/|share-config\.js/.test(r.url())) errs.push(r.status() + ' ' + r.url()); });   // 缺檔（例如部署漏帶圖片）
    await page.goto(shareUrl);
    await page.waitForTimeout(1200);
    results.share = await page.evaluate(measure);
    if (errs.length) { console.log('[share] 主控台錯誤：', errs); failed = true; }
    if (shot) await page.screenshot({ path: `${shot}/${compId}-share.png`, fullPage: true });   // 亂點測試之前拍，畫面才是原樣
    // 唯讀檢查：亂點、亂拖、打字、Ctrl+Z 一輪，資料要一模一樣；不准打 /api/、不准寫瀏覽器存放區
    const apiCalls = []; page.on('request', r => { if (r.url().includes('/api/')) apiCalls.push(r.url()); });
    const snap = () => page.evaluate(() => { const c = JSON.parse(JSON.stringify(activeComp())); delete c.activeVariationId; return JSON.stringify(c); });
    const before = await snap();
    const hit = async (sel, how) => {
      for (const el of (await page.$$(sel)).slice(0, 6)) {
        try {
          if (how === 'dbl') await el.dblclick({ timeout: 300, force: true });
          else await el.click({ timeout: 300, force: true, button: how === 'right' ? 'right' : 'left' });
        } catch (e) {}
      }
    };
    for (const sel of ['#board .hex.filled', '#bench .bench-slot.filled', '.item-dot', '.rating-btn', '.tier-aug', '.trait-row',
                       '#compPick', '#compTierBadge', '.collab-strip', '.var-tools .plus']) await hit(sel);
    await hit('.var-chip', 'dbl'); await hit('#board .hex.filled', 'right'); await hit('.tier-aug', 'right');
    const from = await page.$('#board .hex.filled'), to = await page.$('#board .hex:not(.filled)');
    if (from && to) { try { await from.dragTo(to, { timeout: 500, force: true }); } catch (e) {} }
    try { await page.click('#notesArea2', { force: true, timeout: 300 }); await page.keyboard.type('xyz'); } catch (e) {}
    await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await page.keyboard.press('Backquote');
    const after = await snap();
    const host = new URL(shareUrl).host;
    const real = (await ctx.storageState()).origins.filter(o => o.origin.includes(host) && o.localStorage.length);
    if (before !== after) { console.log('✗ 分享頁的資料被改到了'); failed = true; }
    if (apiCalls.length) { console.log('✗ 分享頁打了 /api/：', apiCalls); failed = true; }
    if (real.length) { console.log('✗ 分享頁寫了 localStorage：', JSON.stringify(real)); failed = true; }
    if (before === after && !apiCalls.length && !real.length) console.log('✓ 分享頁唯讀：亂點一輪資料沒變、沒打 /api/、沒寫 localStorage');
    await page.close();
  }
  console.log(`\n=== 陣容 ${compId}（基準：${base}）===`);
  const ref = results[base];
  for (const [name, m] of Object.entries(results)) {
    if (name === base) continue;
    const diffs = [];
    for (const k of Object.keys(ref)) {
      if (SKIP_EXACT.has(k) || (name === 'share' && SHARE_EXPECTED.has(k))) continue;
      const a = JSON.stringify(ref[k]), b = JSON.stringify(m[k]);
      if (a === b) continue;
      // 數字陣列允許差 1px
      if (Array.isArray(ref[k]) && Array.isArray(m[k]) && ref[k].length === m[k].length &&
          ref[k].every((x, i) => typeof x === 'number' && Math.abs(x - m[k][i]) <= 1)) continue;
      diffs.push(`${k}: ${base}=${a}  ${name}=${b}`);
    }
    if (JSON.stringify(ref.traitNames) !== JSON.stringify(m.traitNames)) diffs.push(`traitNames: ${base}=${ref.traitNames.join('、')}  ${name}=${m.traitNames.join('、')}`);
    console.log(diffs.length ? `✗ ${name} 跟 ${base} 不一樣：\n  ` + diffs.join('\n  ') : `✓ ${name} 跟 ${base} 一樣`);
    if (diffs.length) failed = true;
  }
  console.log(`  ${base}：寬 ${ref.pageWidth}、第一排 ${ref.row1h}、第二排 ${ref.row2h}、羈絆 ${ref.traitRows} 個${ref.pagerVisible ? '（有翻頁）' : ''}、停點 ${ref.stops.join(' / ')}`);
}
await browser.close();
process.exit(failed ? 1 : 0);
