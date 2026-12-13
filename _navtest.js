const puppeteer = require(process.env.APPDATA + '\\npm\\node_modules\\puppeteer-core');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  await page.goto('file:///C:/Ndak%20Jelas/Dyah2/index.html', { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 400));

  const grab = () => page.evaluate(() => {
    const n = document.querySelector('.nav');
    const b = n.querySelector('.nav-brand');
    const c = n.querySelector('.nav-cta');
    const cs = getComputedStyle(n);
    const before = getComputedStyle(n, '::before');
    const nb = n.getBoundingClientRect();
    return {
      navWidth: Math.round(nb.width),
      navBg: cs.backgroundColor,
      beforeOpacity: before.opacity,
      beforeFilter: before.backdropFilter || before.webkitBackdropFilter,
      brandBg: getComputedStyle(b).backgroundColor,
      brandLeft: Math.round(b.getBoundingClientRect().left - nb.left),
      ctaRight: Math.round(nb.right - c.getBoundingClientRect().right),
    };
  });

  console.log('TOP', JSON.stringify(await grab()));

  await page.evaluate(() => window.scrollTo(0, 600));
  await new Promise((r) => setTimeout(r, 120));
  console.log('MID', JSON.stringify(await grab()));
  await new Promise((r) => setTimeout(r, 900));
  console.log('SCROLLED', JSON.stringify(await grab()));

  await page.evaluate(() => window.scrollTo(0, 0));
  await new Promise((r) => setTimeout(r, 120));
  console.log('MID-BACK', JSON.stringify(await grab()));
  await new Promise((r) => setTimeout(r, 700));
  console.log('TOP-BACK', JSON.stringify(await grab()));

  await page.screenshot({ path: '_nav_top.png' });
  await page.evaluate(() => window.scrollTo(0, 600));
  await new Promise((r) => setTimeout(r, 900));
  await page.screenshot({ path: '_nav_split.png' });

  await browser.close();
})();
