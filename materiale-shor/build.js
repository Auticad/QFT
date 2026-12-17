const fs = require('fs');
const katex = require('katex');
const Shor = require('./widget.js');

const read = f => fs.readFileSync(f, 'utf8');
let html = read('part1.html') + read('part2.html') + read('part3.html');

/* ---------- formule: <mm>..</mm> display, <m>..</m> inline ---------- */
let nMath = 0;
function tex(src, display) {
  nMath++;
  const out = katex.renderToString(src.trim(), { output: 'mathml', displayMode: display, throwOnError: true, strict: 'error' });
  return display ? '<div class="formula">' + out + '</div>' : out;
}
html = html.replace(/<mm>([\s\S]*?)<\/mm>/g, (_, s) => tex(s, true));
html = html.replace(/<m>([\s\S]*?)<\/m>/g, (_, s) => tex(s, false));

/* ---------- codice Python evidenziato ---------- */
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function highlightPy(code) {
  const re = /(#[^\n]*)|("""[\s\S]*?"""|"[^"\n]*"|'[^'\n]*')|\b(def|return|if|while|for|in|import|from|continue|yield|and|or|not|is|None|True|False|else|elif|range|with)\b|\b(\d+)\b|\b([A-Za-z_]\w*)(?=\()|\b(N|Q|a|r|x|y|p|q|g|h|k|m|P|M|t)\b/g;
  let out = '', last = 0, m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index));
    const [tok, com, str, kw, num, fn, v] = m;
    if (com) out += '<span class="com">' + esc(tok) + '</span>';
    else if (str) out += '<span class="str">' + esc(tok) + '</span>';
    else if (kw) out += '<span class="kw">' + tok + '</span>';
    else if (num) out += '<span class="num">' + tok + '</span>';
    else if (fn) out += '<span class="kw">' + tok + '</span>';
    else if (v) out += '<span class="var">' + tok + '</span>';
    last = m.index + tok.length;
  }
  return out + esc(code.slice(last));
}
const pyBlock = '<pre><code>' + highlightPy(read('shor_demo.py').trimEnd()) + '</code></pre>';
html = html.replace('{{PY_CODE}}', () => pyBlock);

/* ---------- figure SVG ---------- */
const F = "font-family=\"'IBM Plex Sans',Arial,sans-serif\"";
const ACC = '#e6a817', INK = '#1a1a1a', MUT = '#6a6a6a', FLAG = '#1565c0';

function figCircuit() {
  return `<svg viewBox="0 0 800 236" ${F} role="img" aria-label="Schema del circuito: Hadamard, U_f, misura del secondo registro, QFT, misura del primo registro">
<line x1="44" y1="76" x2="706" y2="76" stroke="${MUT}" stroke-width="1.5"/>
<line x1="44" y1="168" x2="364" y2="168" stroke="${MUT}" stroke-width="1.5"/>
<text x="6" y="38" font-size="13" fill="${INK}" font-weight="600">Registro 1 (t = 8 qubit)</text>
<text x="6" y="80" font-size="14" fill="${INK}">|0⟩</text>
<text x="6" y="132" font-size="13" fill="${INK}" font-weight="600">Registro 2 (n = 4 qubit)</text>
<text x="6" y="172" font-size="14" fill="${INK}">|0⟩</text>
<rect x="70" y="56" width="60" height="40" fill="#fffdf0" stroke="${ACC}" stroke-width="2"/>
<text x="100" y="81" font-size="14" text-anchor="middle" fill="${INK}">H<tspan font-size="10" dy="-6">⊗t</tspan></text>
<rect x="160" y="40" width="170" height="152" fill="#fffdf0" stroke="${ACC}" stroke-width="2"/>
<text x="245" y="100" font-size="16" text-anchor="middle" fill="${INK}" font-weight="700">U<tspan font-size="11" dy="4">f</tspan></text>
<text x="245" y="124" font-size="11" text-anchor="middle" fill="${INK}">|x⟩|0⟩ → |x⟩|aˣ mod N⟩</text>
<text x="245" y="140" font-size="11" text-anchor="middle" fill="${MUT}">(esponenziazione modulare)</text>
<rect x="336" y="148" width="38" height="40" fill="#fff" stroke="${INK}" stroke-width="1.5"/>
<path d="M342 175 A13 13 0 0 1 368 175" fill="none" stroke="${INK}" stroke-width="1.5"/><line x1="355" y1="175" x2="364" y2="160" stroke="${INK}" stroke-width="1.5"/>
<text x="355" y="208" font-size="11" text-anchor="middle" fill="${MUT}">misura b</text>
<text x="355" y="221" font-size="11" text-anchor="middle" fill="${MUT}">(facoltativa)</text>
<rect x="410" y="56" width="90" height="40" fill="#fffdf0" stroke="${ACC}" stroke-width="2"/>
<text x="455" y="82" font-size="14" text-anchor="middle" fill="${INK}" font-weight="700">QFT</text>
<rect x="548" y="56" width="38" height="40" fill="#fff" stroke="${INK}" stroke-width="1.5"/>
<path d="M554 83 A13 13 0 0 1 580 83" fill="none" stroke="${INK}" stroke-width="1.5"/><line x1="567" y1="83" x2="576" y2="68" stroke="${INK}" stroke-width="1.5"/>
<text x="567" y="116" font-size="11" text-anchor="middle" fill="${MUT}">misura y</text>
<text x="720" y="70" font-size="12" fill="${FLAG}" font-weight="600">classico:</text>
<text x="720" y="86" font-size="11" fill="${FLAG}">frazioni continue</text>
<text x="720" y="101" font-size="11" fill="${FLAG}">→ r → MCD</text>
<text x="100" y="114" font-size="11" fill="${MUT}" text-anchor="middle">1 sovrapposizione</text>
<text x="245" y="32" font-size="11" fill="${MUT}" text-anchor="middle">2 calcolo di f(x)</text>
<text x="455" y="32" font-size="11" fill="${MUT}" text-anchor="middle">4 Fourier quantistica</text>
<text x="567" y="32" font-size="11" fill="${MUT}" text-anchor="middle">5 misura</text>
<text x="355" y="140" font-size="11" fill="${MUT}" text-anchor="middle">3</text>
</svg>
<figcaption>Struttura dell'algoritmo. Le linee orizzontali sono i due registri; i riquadri con bordo giallo sono porte unitarie, quelli con il contatore sono misure. Tutto ciò che sta a destra della misura di y è classico.</figcaption>`;
}

function figPhasors() {
  const s = 5.5, M = 64, th = 2 * Math.PI / M;
  // pannello sinistro: catena rettilinea (z = 1)
  let x0 = 28, y0 = 170, left = '';
  left += `<line x1="${x0}" y1="${y0}" x2="${x0 + s * M}" y2="${y0}" stroke="${ACC}" stroke-width="2.5"/>`;
  for (let j = 0; j <= M; j++) left += `<circle cx="${(x0 + s * j).toFixed(2)}" cy="${y0}" r="1.6" fill="${INK}"/>`;
  left += `<polygon points="${x0 + s * M + 8},${y0} ${x0 + s * M},${y0 - 4} ${x0 + s * M},${y0 + 4}" fill="${ACC}"/>`;
  // pannello destro: poligonale chiusa (z = e^{2 pi i / 64})
  let px = 0, py = 0, pts = [[0, 0]];
  for (let j = 0; j < M; j++) { px += s * Math.cos(j * th); py += s * Math.sin(j * th); pts.push([px, py]); }
  const closure = Math.hypot(px, py);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const ox = 595, oy = 165;
  const poly = pts.map(p => `${(ox + p[0] - cx).toFixed(2)},${(oy + p[1] - cy).toFixed(2)}`).join(' ');
  let right = `<polyline points="${poly}" fill="none" stroke="${ACC}" stroke-width="2.5"/>`;
  pts.forEach(p => right += `<circle cx="${(ox + p[0] - cx).toFixed(2)}" cy="${(oy + p[1] - cy).toFixed(2)}" r="1.4" fill="${INK}"/>`);
  right += `<circle cx="${(ox - cx).toFixed(2)}" cy="${(oy - cy).toFixed(2)}" r="4" fill="${FLAG}"/>`;
  if (closure > 1e-9) throw new Error('poligonale non chiusa: ' + closure);
  return `<svg viewBox="0 0 800 270" ${F} role="img" aria-label="Somma di 64 vettori: allineati a sinistra, poligonale chiusa a destra">
<text x="28" y="40" font-size="14" font-weight="700" fill="${INK}">y = 64: z = 1</text>
<text x="28" y="60" font-size="12" fill="${MUT}">64 passi nella stessa direzione</text>
${left}
<text x="${x0 + s * M / 2}" y="212" font-size="13" text-anchor="middle" fill="${INK}" font-weight="600">somma = 64  →  |α| = 64/128 = 1/2</text>
<text x="440" y="40" font-size="14" font-weight="700" fill="${INK}">y = 1: z = e<tspan font-size="10" dy="-5">2πi/64</tspan></text>
<text x="440" y="60" font-size="12" fill="${MUT}">64 passi, ognuno ruotato di 2π/64 (5,6°)</text>
${right}
<text x="595" y="250" font-size="13" text-anchor="middle" fill="${INK}" font-weight="600">somma = 0 (arriva dove è partita)  →  α = 0</text>
</svg>`;
}

function barSvg(Q, P, r, opts) {
  const W = 800, H = 250, L = 56, R = 16, T = 18, B = 52, pw = W - L - R, ph = H - T - B;
  const maxP = opts.maxP;
  let s = `<svg viewBox="0 0 ${W} ${H}" ${F} role="img" aria-label="${opts.aria}">`;
  // griglia orizzontale
  for (const g of opts.grid) {
    const yy = T + ph - (g / maxP) * ph;
    s += `<line x1="${L}" y1="${yy.toFixed(1)}" x2="${L + pw}" y2="${yy.toFixed(1)}" stroke="#eee"/>`;
    s += `<text x="${L - 8}" y="${(yy + 4).toFixed(1)}" font-size="11" text-anchor="end" fill="${MUT}">${(g * 100).toFixed(g < 0.1 ? 0 : 0)}%</text>`;
  }
  s += `<line x1="${L}" y1="${T + ph}" x2="${L + pw}" y2="${T + ph}" stroke="${MUT}"/><line x1="${L}" y1="${T}" x2="${L}" y2="${T + ph}" stroke="${MUT}"/>`;
  const bw = opts.barW;
  for (let y = 0; y < Q; y++) {
    if (P[y] < 1e-4) continue;
    const h = (P[y] / maxP) * ph, x = L + (y / Q) * pw;
    s += `<rect x="${(x - bw / 2 + (opts.shift || 0)).toFixed(2)}" y="${(T + ph - h).toFixed(2)}" width="${bw}" height="${h.toFixed(2)}" fill="${ACC}"/>`;
  }
  for (const t of opts.ticks) {
    const x = L + (t.y / Q) * pw;
    s += `<line x1="${x.toFixed(2)}" y1="${T + ph}" x2="${x.toFixed(2)}" y2="${T + ph + 6}" stroke="${t.color || MUT}"/>`;
    s += `<text x="${x.toFixed(2)}" y="${T + ph + 20}" font-size="11" text-anchor="middle" fill="${t.color || MUT}">${t.label}</text>`;
  }
  if (opts.labels) for (const l of opts.labels) {
    const x = L + (l.y / Q) * pw, h = (l.p / maxP) * ph;
    s += `<text x="${x.toFixed(2)}" y="${(T + ph - h - 6).toFixed(1)}" font-size="12" text-anchor="middle" fill="${INK}" font-weight="600">${l.t}</text>`;
  }
  s += `<text x="${L + pw / 2}" y="${H - 6}" font-size="12" text-anchor="middle" fill="${MUT}">${opts.xlabel}</text></svg>`;
  return s;
}

function figBars15() {
  const Q = 256, P = new Float64Array(Q); [0, 64, 128, 192].forEach(y => P[y] = 0.25);
  return barSvg(Q, P, 4, {
    aria: 'Distribuzione di misura per N=15: quattro picchi da 1/4', maxP: 0.3, grid: [0.1, 0.2, 0.3], barW: 10, shift: 5,
    ticks: [0, 64, 128, 192, 256].map(y => ({ y, label: String(y) })),
    labels: [0, 64, 128, 192].map(y => ({ y, p: 0.25, t: '1/4', })),
    xlabel: 'y (primo registro, Q = 256)'
  });
}

function figBars21() {
  const N = 21, a = 2, Q = 512, d = Shor.distribution(N, a, Q), r = d.r;
  const ticks = [];
  for (let k = 0; k < r; k++) ticks.push({ y: k * Q / r, label: 'k=' + k, color: FLAG });
  return barSvg(Q, d.P, r, {
    aria: 'Distribuzione di misura per N=21, a=2: picchi vicino a k Q / r', maxP: 0.18, grid: [0.05, 0.10, 0.15], barW: 2.4, shift: 1.2,
    ticks, labels: [], xlabel: 'y (primo registro, Q = 512); tacche blu: y = k·Q/r con r = 6'
  });
}

html = html.replace('{{FIG_CIRCUIT}}', '<figure>' + figCircuit() + '</figure>')
  .replace('{{FIG_PHASORS}}', figPhasors())
  .replace('{{FIG_BARS15}}', figBars15())
  .replace('{{FIG_BARS21}}', figBars21());

/* ---------- widget ---------- */
const widget = read('widget.js');
if (/<\/script>/i.test(widget)) throw new Error('</script> nel widget');
html = html.replace('{{WIDGET_JS}}', () => widget);

/* ---------- controlli ---------- */
const left = html.match(/\{\{[A-Z_0-9]+\}\}/g);
if (left) throw new Error('placeholder rimasti: ' + left.join(', '));
if (/<mm?>/.test(html)) throw new Error('tag formula rimasti');
fs.writeFileSync('guida_algoritmo_di_shor.html', html);
console.log('ok, formule:', nMath, 'byte:', Buffer.byteLength(html));
