const { JSDOM } = require('jsdom');
const fs = require('fs');
const html = fs.readFileSync('guida_algoritmo_di_shor.html', 'utf8');
const errs = [];
const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/' });
dom.window.addEventListener('error', e => errs.push(e.message));
const d = dom.window.document;
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await wait(200);
  const out = () => d.getElementById('sh-out').textContent.replace(/\s+/g, ' ');
  console.log('INIT N=15,a=7:', d.getElementById('sh-a').value, '|', out().slice(0, 330));
  console.log('svg in out:', !!d.querySelector('#sh-out svg'), 'rects:', d.querySelectorAll('#sh-out rect').length);
  d.getElementById('sh-shot').click();
  console.log('SHOT:', d.getElementById('sh-shot-out').textContent.replace(/\s+/g, ' ').slice(0, 400));
  d.getElementById('sh-many').click();
  console.log('STATS:', d.getElementById('sh-stats').textContent.replace(/\s+/g, ' '));
  // N=21
  const sel = d.getElementById('sh-N'); sel.value = '21'; sel.dispatchEvent(new dom.window.Event('change'));
  console.log('N=21 a=', d.getElementById('sh-a').value, '|', out().slice(0, 260));
  // a=5 -> failure
  const a = d.getElementById('sh-a'); a.value = '5'; a.dispatchEvent(new dom.window.Event('change'));
  console.log('N=21 a=5:', out().slice(0, 420));
  d.getElementById('sh-many').click(); console.log('STATS a=5:', d.getElementById('sh-stats').textContent.replace(/\s+/g, ' '));
  // gcd>1
  a.value = '7'; a.dispatchEvent(new dom.window.Event('change'));
  console.log('N=21 a=7 msg:', d.getElementById('sh-msg').textContent);
  // invalid a
  a.value = '99'; a.dispatchEvent(new dom.window.Event('change')); console.log('a=99 msg:', d.getElementById('sh-msg').textContent);
  // N=63
  sel.value = '63'; sel.dispatchEvent(new dom.window.Event('change')); console.log('N=63 a=', a.value, out().slice(0, 200));
  d.getElementById('sh-rand').click(); console.log('rand a=', a.value, 'msg:', d.getElementById('sh-msg').textContent);
  // all N x all a: no exception
  for (const N of [15,21,33,35,39,51,55,57,63]) { sel.value = String(N); sel.dispatchEvent(new dom.window.Event('change'));
    for (let aa = 2; aa < N; aa++) { a.value = String(aa); a.dispatchEvent(new dom.window.Event('change')); if (d.getElementById('sh-actions').style.display === 'block') d.getElementById('sh-shot').click(); } }
  console.log('errors:', errs);
})();
