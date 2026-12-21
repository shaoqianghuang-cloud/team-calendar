/* CDP：云托管重新部署（更新服务 → 部署 → 发布并自动切换流量） */
const { chromium } = require('C:/Users/Huang ShaoQiang/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright-core');
const LIST = 'https://tcb.cloud.tencent.com/dev?envId=team-calendar-d3g9v44pne9dddae4#/platform-run';

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const ctx = browser.contexts()[0];
  const page = ctx.pages().find(p => /tcb\.cloud/.test(p.url())) || ctx.pages()[0];
  await page.bringToFront();

  const clickText = async (text, opts = {}) => {
    const { nth = 0, wait = 3000, exact = true } = opts;
    const r = await page.evaluate(({ t, ex, n }) => {
      const els = [...document.querySelectorAll('button,a,span,div')].filter(x => {
        const s = (x.textContent || '').trim();
        if (ex ? s !== t : !s.includes(t)) return false;
        const b = x.getBoundingClientRect();
        return b.width > 0 && b.height > 0;
      });
      if (!els.length) return false;
      const el = els[n] || els[els.length - 1];
      el.click();
      return true;
    }, { t: text, ex: exact, n: nth });
    if (r) { console.log('  点击:', text); await page.waitForTimeout(wait); }
    else console.log('  未找到:', text);
    return r;
  };

  // 1) 服务列表 → 详情
  await page.goto(LIST, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  const svc = await page.evaluate(() => {
    const c = [...document.querySelectorAll('tr')].filter(tr => /team-calendar/.test(tr.innerText || ''));
    if (!c.length) return null;
    const a = [...c[0].querySelectorAll('button,a,span')].filter(x => (x.textContent || '').trim() === 'team-calendar');
    const el = a[a.length - 1] || c[0];
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  if (svc) { await page.mouse.click(svc.x, svc.y); console.log('  点击服务名'); }
  await page.waitForTimeout(7000);

  // 2) 更新服务
  await clickText('更新服务', { wait: 6000 });
  console.log('  URL:', page.url());

  // 3) 部署
  await clickText('部署', { exact: false, wait: 3500 });
  // 4) 发布方式
  await clickText('发布版本并自动切换流量至新版本', { wait: 1500 });
  // 5) 确定
  await clickText('确定', { wait: 9000 });
  console.log('  最终 URL:', page.url());
  const t = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(-260));
  console.log('  结果:', t);
  await browser.close().catch(() => {});
})().catch(e => { console.error('失败:', e.message); process.exit(1); });
