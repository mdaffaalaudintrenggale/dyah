const puppeteer = require(process.env.APPDATA + '\\npm\\node_modules\\puppeteer-core');
(async () => {
  const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto('file:///C:/Ndak%20Jelas/Dyah2/index.html', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 800));

  const info = () => page.evaluate(() => {
    const n = document.querySelector('.nav');
    const b = getComputedStyle(n, '::before');
    const r = n.getBoundingClientRect();
    return {
      cls: n.className,
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) },
      glass: b.backgroundColor,
      blur: b.backdropFilter || b.webkitBackdropFilter,
      beforeOpacity: b.opacity,
    };
  });

  console.log('TOP', JSON.stringify(await info()));
  await page.screenshot({ path: '_navcheck_top.png' });

  // Scroll down, lalu naik sedikit supaya navbar tampil dalam state terpisah.
  await page.evaluate(() => window.scrollTo(0, 1400));
  await new Promise(r => setTimeout(r, 400));
  await page.evaluate(() => window.scrollTo(0, 1250));
  await new Promise(r => setTimeout(r, 900));
  console.log('SPLIT', JSON.stringify(await info()));
  await page.screenshot({ path: '_navcheck_split.png' });

  await browser.close();
})();
