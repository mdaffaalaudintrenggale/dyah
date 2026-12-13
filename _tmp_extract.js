const fs = require('fs');
const s = fs.readFileSync('_src/app.js', 'utf8');
const words = ['Home','About','Skills','Projects','Contact','Nav','Explore','Selected','Let us','Hire','Work','Blog','Gallery','Achievements','Services','Research','Portfolio','Experience','Writing','Resume','Hi, I'];
for (const w of words) {
  const i = s.indexOf(w);
  if (i >= 0) { console.log('WORD ' + w + ' >>> ' + JSON.stringify(s.substr(Math.max(0, i - 90), 230))); }
  else console.log('WORD ' + w + ' not found');
}
