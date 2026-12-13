const https = require('https');
const fs = require('fs');
function get(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400) return get(res.headers.location).then(resolve, reject);
      if (res.statusCode !== 200) return reject(new Error(url + ' status ' + res.statusCode));
      let d = [];
      res.on('data', (c) => d.push(c));
      res.on('end', () => resolve(Buffer.concat(d)));
    }).on('error', reject);
  });
}
(async () => {
  const cssUrl = 'https://rinlayheang.me/assets/index-DsfB4g9N.css';
  const css = await get(cssUrl);
  fs.writeFileSync('site.css', css);
  console.log('css bytes', css.length);
  // find image urls in css
  const text = css.toString('utf8');
  const re = /url\(([^)]+)\)/g;
  let m;
  const urls = new Set();
  while ((m = re.exec(text))) {
    const u = m[1].replace(/['"]/g, '').trim();
    if (u.startsWith('/')) urls.add(u);
  }
  console.log('urls', [...urls]);
})();
