// Disegno SVG del circuito della QFT. Funzione pura: ritorna una stringa SVG,
// usata sia dall'app (con evidenziazione del passo corrente) sia dalla guida.

import { costruisciPorte } from './qft.js';

const SUB = '₀₁₂₃₄₅₆₇₈₉';
export const pedice = (n) => String(n).split('').map((c) => SUB[+c]).join('');

const COLORI = ['#4a5de8', '#2e8b8b', '#c2562a', '#8e44ad', '#b8860b'];
export const coloreQubit = (q) => COLORI[q % COLORI.length];

const X0 = 64, DX = 54, Y0 = 30, DY = 40, MARG = 24;

/**
 * @param {number} n numero di qubit
 * @param {object} [opz]
 * @param {number} [opz.attiva] indice della porta evidenziata (-1 = nessuna)
 * @param {number} [opz.fatte] numero di porte già applicate (le successive sono attenuate)
 * @param {boolean} [opz.interattivo] aggiunge data-g per rendere cliccabili le porte
 */
export function circuitoSVG(n, opz = {}) {
  const { attiva = -1, fatte = Infinity, interattivo = false } = opz;
  const porte = costruisciPorte(n);
  const larg = X0 + porte.length * DX + MARG;
  const alt = Y0 + (n - 1) * DY + 34;
  const y = (q) => Y0 + q * DY;
  const out = [];
  out.push(
    `<svg viewBox="0 0 ${larg} ${alt}" width="${Math.round(larg * 1.25)}" xmlns="http://www.w3.org/2000/svg" role="img" ` +
    `aria-label="Circuito della QFT su ${n} qubit" font-family="'IBM Plex Sans',Arial,sans-serif">`,
  );
  for (let q = 0; q < n; q++) {
    out.push(`<line x1="${X0 - 14}" y1="${y(q)}" x2="${larg - 10}" y2="${y(q)}" stroke="#9aa0ad" stroke-width="1.4"/>`);
    out.push(`<text x="8" y="${y(q) + 5}" font-size="13" font-weight="600" fill="${coloreQubit(q)}">q${pedice(q)}</text>`);
  }
  porte.forEach((p, g) => {
    const x = X0 + g * DX + DX / 2 - 8;
    const stato = g === attiva ? 'att' : g < fatte ? 'fatta' : 'futura';
    const op = stato === 'futura' ? 0.45 : 1;
    const fill = stato === 'att' ? '#fff0c2' : '#fffdf0';
    const stroke = stato === 'att' ? '#c98a00' : '#e6a817';
    const sw = stato === 'att' ? 2.6 : 1.8;
    const dg = interattivo ? ` data-g="${g}" style="cursor:pointer"` : '';
    out.push(`<g opacity="${op}"${dg}>`);
    if (stato === 'att') out.push(`<rect x="${x - 22}" y="${Y0 - 22}" width="44" height="${(n - 1) * DY + 44}" rx="6" fill="#e6a817" opacity="0.10"/>`);
    if (p.tipo === 'H') {
      out.push(`<rect x="${x - 15}" y="${y(p.bersaglio) - 15}" width="30" height="30" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
      out.push(`<text x="${x}" y="${y(p.bersaglio) + 5}" font-size="14" font-weight="700" text-anchor="middle" fill="#1a1a1a">H</text>`);
    } else if (p.tipo === 'CR') {
      const ya = y(p.controllo), yb = y(p.bersaglio);
      out.push(`<line x1="${x}" y1="${ya}" x2="${x}" y2="${yb}" stroke="#555" stroke-width="1.4"/>`);
      out.push(`<circle cx="${x}" cy="${ya}" r="4.5" fill="#1a1a1a"/>`);
      out.push(`<rect x="${x - 15}" y="${yb - 15}" width="30" height="30" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
      out.push(`<text x="${x}" y="${yb + 5}" font-size="13" font-weight="700" text-anchor="middle" fill="#1a1a1a">R${pedice(p.k)}</text>`);
    } else {
      p.coppie.forEach(([a, b], i) => {
        const xs = x - 8 + i * 12;
        out.push(`<line x1="${xs}" y1="${y(a)}" x2="${xs}" y2="${y(b)}" stroke="#555" stroke-width="1.4"/>`);
        for (const q of [a, b]) {
          out.push(`<path d="M${xs - 6} ${y(q) - 6} L${xs + 6} ${y(q) + 6} M${xs + 6} ${y(q) - 6} L${xs - 6} ${y(q) + 6}" stroke="${stroke}" stroke-width="2.4" fill="none"/>`);
        }
      });
    }
    out.push('</g>');
  });
  out.push('</svg>');
  return out.join('');
}
