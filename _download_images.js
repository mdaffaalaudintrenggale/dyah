const https = require('https');
const fs = require('fs');
const path = require('path');

const outDir = path.join('assets', 'img');
fs.mkdirSync(outDir, { recursive: true });

const images = [
  ['hero', 900, 1100, 'portrait1'],
  ['about', 900, 1000, 'studio2'],
  ['org-1', 1200, 800, 'team3'],
  ['org-2', 1200, 800, 'meeting4'],
  ['org-3', 1200, 800, 'volunteer5'],
  ['project-1', 1200, 630, 'project11'],
  ['project-2', 1200, 630, 'project12'],
  ['project-3', 1200, 630, 'project13'],
  ['project-4', 1200, 630, 'project14'],
  ['project-5', 1200, 630, 'project15'],
  ['project-6', 1200, 630, 'project16'],
  ['gallery-1', 800, 1000, 'gallery21'],
  ['gallery-2', 800, 1000, 'gallery22'],
  ['gallery-3', 800, 1000, 'gallery23'],
  ['gallery-4', 800, 1000, 'gallery24'],
  ['cert-1', 1200, 800, 'cert31'],
  ['cert-2', 1200, 800, 'cert32'],
  ['cert-3', 1200, 800, 'cert33'],
];

function get(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 5) {
          res.resume();
          return resolve(get(res.headers.location, redirects + 1));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(url + ' -> ' + res.statusCode));
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
      })
      .on('error', reject);
  });
}

(async () => {
  for (const [name, w, h, seed] of images) {
    const url = `https://picsum.photos/seed/${seed}/${w}/${h}`;
    const file = path.join(outDir, name + '.jpg');
    try {
      const buf = await get(url);
      fs.writeFileSync(file, buf);
      console.log('ok', name, Math.round(buf.length / 1024) + 'KB');
    } catch (e) {
      console.log('fail', name, e.message);
    }
  }
})();
