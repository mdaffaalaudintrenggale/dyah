const fs = require('fs');
const s = fs.readFileSync('_src/app.js', 'utf8');
const re = /\/img\/[^"\x60]+/g;
let m;
const u = new Set();
while ((m = re.exec(s))) u.add(m[0]);
console.log([...u].join('\n'));
