const fs = require('fs');
let html = fs.readFileSync('index.html', 'utf8');
const inject = `
    <script>
      window.addEventListener('load', function () {
        var id = new URLSearchParams(location.search).get('view');
        if (!id) return;
        document.documentElement.style.scrollBehavior = 'auto';
        var target = document.getElementById(id);
        if (!target) return;
        var main = document.querySelector('main');
        var found = false;
        Array.prototype.forEach.call(main.children, function (node) {
          if (node === target) { found = true; return; }
          if (!found) node.style.display = 'none';
        });
        var nav = document.getElementById('nav');
        if (nav) nav.classList.add('is-scrolled');
        window.scrollTo(0, 0);
      });
    </script>
`;
html = html.replace('</body>', inject + '  </body>');
fs.writeFileSync('_preview.html', html);
console.log('preview written');
