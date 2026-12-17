/* Calcolatore interattivo per la guida all'algoritmo di Shor.
   Parte "pura" (testabile con Node) + collegamento al DOM (solo nel browser).
   Nota: la distribuzione di misura e' quella IDEALE, ricavata in forma chiusa
   (sezione 4.7 della guida). Non e' una simulazione del circuito quantistico. */
(function (root) {
  'use strict';

  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }

  function powmod(a, e, n) {
    var r = 1 % n; a = a % n;
    while (e > 0) {
      if (e % 2 === 1) r = (r * a) % n;
      a = (a * a) % n;
      e = Math.floor(e / 2);
    }
    return r;
  }

  function order(a, N) {
    var r = 1, x = a % N;
    while (x !== 1) { x = (x * a) % N; r++; if (r > N) return null; }
    return r;
  }

  function isPrime(n) {
    if (n < 2) return false;
    for (var d = 2; d * d <= n; d++) if (n % d === 0) return false;
    return true;
  }

  function isPrimePower(n) {
    for (var p = 2; p <= n; p++) {
      if (n % p === 0) { while (n % p === 0) n = n / p; return n === 1; }
    }
    return false;
  }

  /* Ritorna una stringa con il motivo se N non e' ammesso, altrimenti null. */
  function checkN(N) {
    if (!Number.isInteger(N)) return 'N deve essere un intero.';
    if (N < 15 || N > 63) return 'In questo calcolatore N deve stare tra 15 e 63 (Q cresce come N\u00b2).';
    if (N % 2 === 0) return 'N pari: il fattore 2 si trova senza Shor.';
    if (isPrime(N)) return 'N primo: non c\u2019\u00e8 nulla da fattorizzare.';
    if (isPrimePower(N)) return 'N \u00e8 potenza di un primo: si fattorizza classicamente con una radice intera.';
    return null;
  }

  function chooseQ(N) { var Q = 1; while (Q < N * N) Q *= 2; return Q; }

  /* P(y) = (1/Q^2) * sum_{x0=0}^{r-1} | sum_{j=0}^{M_x0 - 1} e^{2 pi i y r j / Q} |^2,
     con M_x0 = numero di x in [0,Q) congrui a x0 modulo r. */
  function distribution(N, a, Q) {
    var r = order(a, N);
    var P = new Float64Array(Q);
    var Ms = [];
    for (var x0 = 0; x0 < r; x0++) Ms.push(Math.ceil((Q - x0) / r));
    for (var y = 0; y < Q; y++) {
      var yr = (y * r) % Q, tot = 0;
      for (var i = 0; i < r; i++) {
        var M = Ms[i];
        if (yr === 0) tot += M * M;
        else {
          var t = yr / Q;
          var s = Math.sin(Math.PI * M * t) / Math.sin(Math.PI * t);
          tot += s * s;
        }
      }
      P[y] = tot / (Q * Q);
    }
    return { P: P, r: r };
  }

  function cfExpand(num, den) {
    var out = [];
    while (den) { var q = Math.floor(num / den); out.push(q); var t = num - q * den; num = den; den = t; }
    return out;
  }

  function convergents(cf) {
    var h0 = 0, h1 = 1, k0 = 1, k1 = 0, out = [];
    for (var i = 0; i < cf.length; i++) {
      var q = cf[i], h = q * h1 + h0, k = q * k1 + k0;
      h0 = h1; h1 = h; k0 = k1; k1 = k;
      out.push({ h: h, k: k });
    }
    return out;
  }

  /* Dalla misura y al candidato r: ultimo convergente con denominatore < N,
     poi multipli m = 1..maxMult del suo denominatore. */
  function recoverR(y, Q, a, N, maxMult) {
    var cf = cfExpand(y, Q), cv = convergents(cf), cand = null;
    var res = { cf: cf, cv: cv, cand: null, m: null, r: null };
    if (y === 0) return res; /* y = 0 corrisponde a k = 0: nessuna informazione su r */
    for (var i = 0; i < cv.length; i++) if (cv[i].k > 0 && cv[i].k < N) cand = cv[i];
    res.cand = cand;
    if (!cand) return res;
    for (var m = 1; m <= maxMult; m++) {
      if (powmod(a, m * cand.k, N) === 1) { res.m = m; res.r = m * cand.k; break; }
    }
    return res;
  }

  /* Post-elaborazione classica dato r. */
  function postprocess(a, r, N) {
    if (r % 2 !== 0) return { ok: false, reason: 'r = ' + r + ' \u00e8 dispari: si sceglie un altro a.' };
    var x = powmod(a, r / 2, N);
    if (x === N - 1) return { ok: false, x: x, reason: 'a^(r/2) \u2261 \u22121 (mod N): si sceglie un altro a.' };
    var p = gcd(x - 1, N), q = gcd(x + 1, N);
    if (p === 1 || p === N) return { ok: false, x: x, reason: 'MCD banali: si sceglie un altro a.' };
    return { ok: true, x: x, p: p, q: q, other: N / p };
  }

  function sample(P, rnd) {
    var u = rnd(), c = 0;
    for (var y = 0; y < P.length; y++) { c += P[y]; if (u < c) return y; }
    return P.length - 1;
  }

  var Shor = { gcd: gcd, powmod: powmod, order: order, checkN: checkN, chooseQ: chooseQ,
    distribution: distribution, cfExpand: cfExpand, convergents: convergents,
    recoverR: recoverR, postprocess: postprocess, sample: sample };

  if (typeof module !== 'undefined' && module.exports) module.exports = Shor;
  root.Shor = Shor;

  /* ---------- parte DOM ---------- */
  if (typeof document === 'undefined') return;

  function $(id) { return document.getElementById(id); }
  var state = null;

  function frac(h, k) { return h + '/' + k; }

  function drawChart(N, a, Q, r, P) {
    var W = 780, H = 190, L = 40, B = 34, T = 10, plotW = W - L - 10, plotH = H - B - T;
    var maxP = 0; for (var y = 0; y < Q; y++) if (P[y] > maxP) maxP = P[y];
    var bw = Math.max(1, plotW / Q);
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Distribuzione di probabilit\u00e0 della misura del primo registro">';
    s += '<line x1="' + L + '" y1="' + (T + plotH) + '" x2="' + (L + plotW) + '" y2="' + (T + plotH) + '" stroke="#6a6a6a"/>';
    s += '<line x1="' + L + '" y1="' + T + '" x2="' + L + '" y2="' + (T + plotH) + '" stroke="#6a6a6a"/>';
    for (var y2 = 0; y2 < Q; y2++) {
      if (P[y2] < maxP * 0.004) continue;
      var h = (P[y2] / maxP) * plotH, x = L + (y2 / Q) * plotW;
      s += '<rect x="' + x.toFixed(2) + '" y="' + (T + plotH - h).toFixed(2) + '" width="' + bw.toFixed(2) + '" height="' + h.toFixed(2) + '" fill="#e6a817"/>';
    }
    if (r <= 16) {
      for (var k = 0; k <= r; k++) {
        var xx = L + (k / r) * plotW;
        s += '<line x1="' + xx.toFixed(2) + '" y1="' + (T + plotH) + '" x2="' + xx.toFixed(2) + '" y2="' + (T + plotH + 5) + '" stroke="#1565c0"/>';
        if (k < r) s += '<text x="' + xx.toFixed(2) + '" y="' + (T + plotH + 18) + '" font-size="11" text-anchor="middle" fill="#1565c0">k=' + k + '</text>';
      }
    }
    s += '<text x="' + (L + plotW / 2) + '" y="' + (H - 2) + '" font-size="11" text-anchor="middle" fill="#6a6a6a">y (da 0 a ' + (Q - 1) + ')  \u2014  tacche blu: y = k\u00b7Q/r</text>';
    s += '<text x="' + (L - 6) + '" y="' + (T + 8) + '" font-size="11" text-anchor="end" fill="#6a6a6a">' + (maxP * 100).toFixed(1) + '%</text>';
    s += '<text x="' + (L - 6) + '" y="' + (T + plotH) + '" font-size="11" text-anchor="end" fill="#6a6a6a">0</text>';
    s += '</svg>';
    return s;
  }

  function topPeaks(P, n) {
    var idx = []; for (var y = 0; y < P.length; y++) idx.push(y);
    idx.sort(function (u, v) { return P[v] - P[u]; });
    return idx.slice(0, n);
  }

  function describeShot(y) {
    var st = state, Q = st.Q, N = st.N, a = st.a;
    var rec = Shor.recoverR(y, Q, a, N, 6);
    var h = '<table class="sh-table"><tbody>';
    h += '<tr><th>Misura y</th><td>' + y + ' su Q = ' + Q + ' \u2192 y/Q = ' + y + '/' + Q + ' \u2248 ' + (y / Q).toFixed(5) + '</td></tr>';
    if (y === 0) {
      h += '<tr><th>Esito</th><td>y = 0 non contiene informazione su r (corrisponde a k = 0). Si ripete il run.</td></tr></tbody></table>';
      return { html: h, r: null, ok: false };
    }
    h += '<tr><th>Frazione continua</th><td>[' + rec.cf[0] + '; ' + rec.cf.slice(1).join(', ') + ']</td></tr>';
    h += '<tr><th>Convergenti</th><td>' + rec.cv.map(function (c) { return frac(c.h, c.k); }).join(' , ') + '</td></tr>';
    if (!rec.cand) {
      h += '<tr><th>Esito</th><td>Nessun convergente con denominatore &lt; N. Si ripete il run.</td></tr></tbody></table>';
      return { html: h, r: null, ok: false };
    }
    h += '<tr><th>Ultimo con denominatore &lt; N</th><td>' + frac(rec.cand.h, rec.cand.k) + ' \u2192 candidato r\u2032 = ' + rec.cand.k + '</td></tr>';
    if (rec.r === null) {
      h += '<tr><th>Verifica</th><td>a<sup>' + rec.cand.k + '</sup> mod N = ' + Shor.powmod(a, rec.cand.k, N) + ' \u2260 1 e nessun multiplo fino a 6\u00b7r\u2032 funziona. Si ripete il run.</td></tr></tbody></table>';
      return { html: h, r: null, ok: false };
    }
    h += '<tr><th>Verifica</th><td>' + (rec.m === 1 ? 'a<sup>' + rec.r + '</sup> mod N = 1' : 'r\u2032 = ' + rec.cand.k + ' non basta; il multiplo ' + rec.m + '\u00b7r\u2032 = ' + rec.r + ' s\u00ec: a<sup>' + rec.r + '</sup> mod N = 1') + ' \u2192 r = ' + rec.r + '</td></tr>';
    var pp = Shor.postprocess(a, rec.r, N);
    if (pp.ok) {
      h += '<tr><th>Post-elaborazione</th><td>x = a<sup>r/2</sup> mod N = ' + pp.x + '; MCD(x\u22121, N) = ' + pp.p + ', MCD(x+1, N) = ' + pp.q + ' \u2192 <strong>' + N + ' = ' + pp.p + ' \u00d7 ' + pp.other + '</strong></td></tr>';
    } else {
      h += '<tr><th>Post-elaborazione</th><td>' + pp.reason + '</td></tr>';
    }
    h += '</tbody></table>';
    return { html: h, r: rec.r, ok: pp.ok };
  }

  function compute() {
    var N = parseInt($('sh-N').value, 10), a = parseInt($('sh-a').value, 10);
    var out = $('sh-out'), msg = $('sh-msg');
    state = null; $('sh-actions').style.display = 'none'; $('sh-shot-out').innerHTML = ''; $('sh-stats').innerHTML = '';
    var err = Shor.checkN(N);
    if (err) { msg.className = 'warn'; msg.textContent = err; out.innerHTML = ''; return; }
    if (!Number.isInteger(a) || a < 2 || a > N - 1) { msg.className = 'warn'; msg.textContent = 'a deve essere un intero tra 2 e N\u22121.'; out.innerHTML = ''; return; }
    var g = Shor.gcd(a, N);
    if (g > 1) {
      msg.className = 'ok';
      msg.innerHTML = 'MCD(' + a + ', ' + N + ') = ' + g + ' &gt; 1: colpo di fortuna, ' + N + ' = ' + g + ' \u00d7 ' + (N / g) + ' senza alcuna parte quantistica.';
      out.innerHTML = ''; return;
    }
    msg.className = ''; msg.textContent = '';
    var Q = Shor.chooseQ(N), t = Math.round(Math.log2(Q)), n = Math.ceil(Math.log2(N));
    var d = Shor.distribution(N, a, Q), r = d.r;
    state = { N: N, a: a, Q: Q, r: r, P: d.P };
    var seq = []; for (var x = 0; x < Math.min(2 * r + 2, 28); x++) seq.push(Shor.powmod(a, x, N));
    var pp = Shor.postprocess(a, r, N);
    var h = '<table class="sh-table"><tbody>';
    h += '<tr><th>Registri</th><td>primo registro t = ' + t + ' qubit (Q = 2<sup>' + t + '</sup> = ' + Q + ', con N\u00b2 = ' + (N * N) + ' \u2264 Q &lt; 2N\u00b2); secondo registro n = ' + n + ' qubit</td></tr>';
    h += '<tr><th>a<sup>x</sup> mod N</th><td>' + seq.join(', ') + ', \u2026</td></tr>';
    h += '<tr><th>Periodo r</th><td><strong>' + r + '</strong> (calcolato per ricerca esaustiva: \u00e8 il passo che Shor affida al computer quantistico)</td></tr>';
    h += '<tr><th>Se conoscessimo r</th><td>' + (pp.ok ? 'x = a<sup>r/2</sup> mod N = ' + pp.x + '; MCD(' + (pp.x - 1) + ', ' + N + ') = ' + pp.p + ', MCD(' + (pp.x + 1) + ', ' + N + ') = ' + pp.q + ' \u2192 ' + N + ' = ' + pp.p + ' \u00d7 ' + pp.other : 'questo a non funziona: ' + pp.reason) + '</td></tr>';
    h += '<tr><th>Picchi della misura</th><td>i valori di y pi\u00f9 probabili: ' + topPeaks(d.P, 8).sort(function (u, v) { return u - v; }).map(function (y) { return y + ' (' + (d.P[y] * 100).toFixed(1) + '%)'; }).join(', ') + '</td></tr>';
    h += '</tbody></table>';
    h += drawChart(N, a, Q, r, d.P);
    out.innerHTML = h;
    $('sh-actions').style.display = 'block';
  }

  function oneShot() {
    if (!state) return;
    var y = Shor.sample(state.P, Math.random);
    $('sh-shot-out').innerHTML = describeShot(y).html;
  }

  function manyShots() {
    if (!state) return;
    var runs = 1000, rFound = 0, direct = 0, fact = 0;
    for (var i = 0; i < runs; i++) {
      var y = Shor.sample(state.P, Math.random);
      var rec = Shor.recoverR(y, state.Q, state.a, state.N, 6);
      if (rec.r === state.r) { rFound++; if (rec.m === 1) direct++; if (Shor.postprocess(state.a, rec.r, state.N).ok) fact++; }
    }
    var pc = function (v) { return (100 * v / runs).toFixed(1) + '%'; };
    $('sh-stats').innerHTML = '<table class="sh-table"><tbody>'
      + '<tr><th>Run simulati</th><td>' + runs + ' (campionando la distribuzione ideale)</td></tr>'
      + '<tr><th>r ricavato direttamente (m = 1)</th><td>' + pc(direct) + '</td></tr>'
      + '<tr><th>r ricavato provando i multipli</th><td>' + pc(rFound) + '</td></tr>'
      + '<tr><th>Fattorizzazione riuscita</th><td>' + pc(fact) + (Shor.postprocess(state.a, state.r, state.N).ok ? '' : ' (con questo a il periodo non consente di fattorizzare: serve un altro a)') + '</td></tr>'
      + '</tbody></table>';
  }

  function fillA() {
    var N = parseInt($('sh-N').value, 10), sel = $('sh-a');
    var def = { 15: 7, 21: 2, 33: 5, 35: 3, 39: 5, 51: 5, 55: 3, 57: 5, 63: 5 };
    sel.value = def[N] || 2;
  }

  function randA() {
    var N = parseInt($('sh-N').value, 10), a;
    do { a = 2 + Math.floor(Math.random() * (N - 3)); } while (Shor.gcd(a, N) !== 1);
    $('sh-a').value = a; compute();
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!$('sh-N')) return;
    $('sh-N').addEventListener('change', function () { fillA(); compute(); });
    $('sh-a').addEventListener('change', compute);
    $('sh-calc').addEventListener('click', compute);
    $('sh-rand').addEventListener('click', randA);
    $('sh-shot').addEventListener('click', oneShot);
    $('sh-many').addEventListener('click', manyShots);
    fillA(); compute();
  });
})(typeof window !== 'undefined' ? window : globalThis);
