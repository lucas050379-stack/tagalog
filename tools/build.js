// 받은 아티팩트 HTML(raw/*, 스크래치패드 artifact-files/*)을 lessons/NNN.html 로 모으고
// 목록 버튼 · 다음 레슨 · 점수 저장을 붙인 뒤 lessons.json 과 sw.js 캐시 목록을 만든다.
// 사용: node tools/build.js [추가 원본 폴더...]
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const srcDirs = [path.join(root, 'raw'), ...process.argv.slice(2)];
const out = path.join(root, 'lessons');
fs.mkdirSync(out, { recursive: true });

const found = {};
for (const dir of srcDirs) {
  if (!fs.existsSync(dir)) continue;
  for (const sub of fs.readdirSync(dir)) {
    const f = path.join(dir, sub, 'index.html');
    if (!fs.existsSync(f)) continue;
    const html = fs.readFileSync(f, 'utf8');
    const m = html.match(/<title>따갈로그 #(\d+) ([^<]+)<\/title>/);
    if (!m) { console.warn('제목 없음:', f); continue; }
    found[+m[1]] = { html, topic: m[2].trim() };
  }
}

const pad = n => String(n).padStart(3, '0');
const inject = n => `
<style>.tlnav{position:sticky;top:0;z-index:9;display:flex;justify-content:space-between;gap:8px;max-width:560px;margin:0 auto;padding:10px 16px;background:var(--bg,#f3f5fb);font:700 15px "Noto Sans KR",sans-serif}
.tlnav a{color:var(--accent,#1f4fa8);text-decoration:none;padding:6px 4px}</style>
<script>
(function(){
  var N=${n};
  var nav=document.createElement('nav');nav.className='tlnav';
  nav.innerHTML='<a href="../index.html">← 목록</a>'+(N<100?'<a href="${pad(n + 1)}.html">다음 #'+(N+1)+' →</a>':'');
  document.body.prepend(nav);
  try{localStorage.setItem('tl-last',N)}catch(e){}
  if(typeof finish==='function'){
    var f=finish;
    finish=function(){f();try{
      var k='tl-'+N,o=JSON.parse(localStorage.getItem(k)||'{}');
      localStorage.setItem(k,JSON.stringify({score:score,total:Q.length,best:Math.max(o.best||0,score),t:Date.now()}));
    }catch(e){}};
  }
})();
</script>`;

const list = [], missing = [], noFinish = [];
for (let n = 1; n <= 100; n++) {
  const l = found[n];
  if (!l) { missing.push(n); continue; }
  if (!/function finish\(/.test(l.html) || !/let i=0, score=0/.test(l.html)) noFinish.push(n);
  const html = l.html.replace(/<\/body>\s*<\/html>\s*$/, inject(n) + '\n</body></html>');
  if (html === l.html) throw new Error('#' + n + ' 끝 태그 못 찾음');
  fs.writeFileSync(path.join(out, pad(n) + '.html'), html);
  list.push({ n, topic: l.topic });
}
fs.writeFileSync(path.join(root, 'lessons.json'), JSON.stringify(list));

const files = ['./', 'index.html', 'lessons.json', 'manifest.webmanifest', 'icon.svg', ...list.map(l => `lessons/${pad(l.n)}.html`)];
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8')
  .replace(/const FILES = \[[^\]]*\];/, 'const FILES = ' + JSON.stringify(files) + ';')
  .replace(/const V = '[^']*';/, `const V = 'v${Date.now()}';`);
fs.writeFileSync(path.join(root, 'sw.js'), sw);

console.log('레슨', list.length, '개');
if (missing.length) console.log('없는 번호:', missing.join(','));
if (noFinish.length) console.log('점수 저장 못 붙은 번호:', noFinish.join(','));
if (missing.length) process.exit(1);
