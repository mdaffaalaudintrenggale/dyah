const https = require('https');
const fs = require('fs');
const path = require('path');

const outDir = path.join('assets', 'img');

const images = {
  hero: 'photo-1494790108377-be9c29b29330?w=900&h=1100&fit=crop&crop=faces&q=80',
  about: 'photo-1524758631624-e2822e304c36?w=900&h=680&fit=crop&q=80',
  'org-1': 'photo-1522071820081-009f0129c71c?w=1200&h=800&fit=crop&q=80',
  'org-2': 'photo-1521737604893-d14cc237f11d?w=1200&h=800&fit=crop&q=80',
  'org-3': 'photo-1559027615-cd4628902d4a?w=1200&h=800&fit=crop&q=80',
  'project-1': 'photo-1551288049-bebda4e38f71?w=1200&h=630&fit=crop&q=80',
  'project-2': 'photo-1561070791-2526d30994b5?w=1200&h=630&fit=crop&q=80',
  'project-3': 'photo-1498050108023-c5249f4df085?w=1200&h=630&fit=crop&q=80',
  'project-4': 'photo-1456513080510-7bf3a84b82f8?w=1200&h=630&fit=crop&q=80',
  'project-5': 'photo-1492691527719-9d1e07e534b4?w=1200&h=630&fit=crop&q=80',
  'project-6': 'photo-1460925895917-afdab827c52f?w=1200&h=630&fit=crop&q=80',
  'gallery-1': 'photo-1517457373958-b7bdd4587205?w=800&h=1000&fit=crop&q=80',
  'gallery-2': 'photo-1531058020387-3be344556be6?w=800&h=1000&fit=crop&q=80',
  'gallery-3': 'photo-1528605248644-14dd04022da1?w=800&h=1000&fit=crop&q=80',
  'gallery-4': 'photo-1511632765486-a01980e01a18?w=800&h=1000&fit=crop&q=80',
  'cert-1': 'photo-1589330694653-ded6df03f754?w=1200&h=800&fit=crop&q=80',
  'cert-2': 'photo-1524995997946-a1c2e315a42f?w=1200&h=800&fit=crop&q=80',
  'cert-3': 'photo-1450101499163-c8848c66ca85?w=1200&h=800&fit=crop&q=80',
};

function get(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'image/*' } }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 5) {
          res.resume();
          return resolve(get(res.headers.location, redirects + 1));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error('status ' + res.statusCode));
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
      })
      .on('error', reject);
  });
}

(async () => {
  for (const [name, q] of Object.entries(images)) {
    const url = 'https://images.unsplash.com/' + q;
    try {
      const buf = await get(url);
      if (buf.length < 15000) throw new Error('too small: ' + buf.length);
      fs.writeFileSync(path.join(outDir, name + '.jpg'), buf);
      console.log('ok', name, Math.round(buf.length / 1024) + 'KB');
    } catch (e) {
      console.log('skip', name, e.message);
    }
  }
})();
