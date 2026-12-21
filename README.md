# QFT sulle sfere di Bloch

Simulatore 3D interattivo della **Trasformata di Fourier Quantistica** (QFT), da 2 a 5 qubit.
Ogni sfera di Bloch è un qubit; il circuito (porte H e rotazioni di fase controllate CR<sub>k</sub>)
viene eseguito passo dopo passo, con la freccia di stato, la traiettoria, il circuito evidenziato
e l'istogramma delle probabilità di misura colorato per fase.

**Provalo online:** <https://auticad.github.io/QFT/>

![QFT su 3 qubit: la freccia di ogni sfera di Bloch ruota passo dopo passo, il circuito si illumina e l'istogramma si colora per fase](docs/demo.gif)

Il progetto accompagna due guide HTML nella cartella `public/guide/`:

- `guida_qft.html`: la QFT dalla definizione al circuito, con calcoli svolti, tabelle generate dal codice ed esercizi;
- `guida_algoritmo_di_shor.html`: l'algoritmo di Shor, con calcolatore interattivo (la QFT ne è il cuore).

## Requisiti

- Node.js 20.19 o superiore (testato con Node 22). Nessun altro strumento.
- Un browser con WebGL.

## Avvio

```bash
npm install
npm run dev        # sviluppo: apri l'indirizzo mostrato (di solito http://localhost:5173)
npm test           # test della matematica contro la DFT (node:test, nessuna dipendenza extra)
npm run build      # versione statica in dist/
npm run preview    # serve dist/ in locale
```

`dist/index.html` non si apre con doppio clic: i moduli JavaScript non vengono caricati dal protocollo
`file://`. Usa `npm run preview` oppure un qualunque server statico.

## Che cosa mostra

| Elemento | Significato |
|---|---|
| Sfera | Stato ridotto di un qubit (vettore di Bloch). Polo nord = \|0⟩, polo sud = \|1⟩, equatore = sovrapposizioni con uguali probabilità. |
| Freccia | Vettore di Bloch. Se è più corta del raggio il qubit è entangled con gli altri; il filo sottile indica la direzione sulla superficie. |
| Linea colorata | Traiettoria del qubit lungo tutto il circuito (la parte piena è quella già percorsa). |
| Arco sopra le sfere | Qubit coinvolti da una fase controllata o dallo scambio finale. |
| Istogramma | Probabilità di misurare ciascun k; il colore è la fase dell'ampiezza. |

Stati iniziali disponibili: tutti gli stati di base e lo **stato periodico di Shor**
(1/√M) Σ |x₀ + m·r⟩, con preset r = 4 (N = 15, a = 7), r = 6 (N = 21, a = 2), r = 3 (N = 7, a = 2) e r, x₀ a scelta.

Per uno stato di base, dopo la QFT il qubit di indice l (l = 1 per q₀) sta sull'equatore con fase 2π·j/2^l.
Per uno stato periodico con r che divide Q = 2ⁿ lo stato resta un prodotto di qubit; altrimenti è entangled
e i vettori di Bloch ridotti si accorciano. Le sfere mostrano solo le marginali: le correlazioni tra qubit
sono visibili soltanto nell'istogramma.

## Struttura

```
index.html            pagina dell'app
src/qft.js            matematica pura (stato, porte anche frazionarie, vettori di Bloch, DFT di riferimento)
src/circuit.js        disegno SVG del circuito (usato anche dalla guida)
src/scene.js          scena Three.js (sfere, frecce, traiettorie, archi)
src/main.js           interfaccia, animazione, istogramma
src/style.css         stile
tests/qft.test.js     13 test: QFT = DFT, formula a prodotto, stati periodici, porte frazionarie
guide-src/            template e generatore della guida alla QFT (npm run guida)
public/guide/         guide HTML (servite dall'app a ./guide/)
materiale-shor/       sorgenti della guida su Shor (template, widget JS, demo Python, verifiche)
.github/workflows/    pubblicazione su GitHub Pages
```

## Convenzioni

- Qubit q₀ … q_{n−1}, con **q₀ = bit più significativo**: |k⟩ = |b₀ b₁ … b_{n−1}⟩.
- Circuito standard: per j = 0 … n−1, H su q_j e poi CR_{m−j+1} con controllo q_m (m > j); infine gli scambi
  q_a ↔ q_{n−1−a}. In totale n(n+1)/2 porte più un passo di scambio.
- Mappatura Bloch → Three.js: x → z (verso l'osservatore), y → x (destra), z → y (alto): terna destrorsa.
- L'animazione interpola ogni porta: H come rotazione attorno all'asse (X+Z)/√2, CR come fase graduale,
  SWAP come fase graduale sulla componente di singoletto. Alle porte intere coincidono con quelle esatte
  (a meno di una fase globale, irrilevante).

## Rigenerare la guida alla QFT

```bash
npm run guida
```

Rigenera `public/guide/guida_qft.html` dal template: le formule sono convertite in MathML a build time
(KaTeX), le tabelle e le figure sono calcolate con `src/qft.js` e `src/circuit.js`, e lo script si interrompe
se un valore non coincide con quello atteso.

## Pubblicazione su GitHub Pages

Il workflow `.github/workflows/pages.yml` esegue test e build a ogni push su `main` e pubblica `dist/`.
Il sito è attivo su <https://auticad.github.io/QFT/>. Per ripetere la pubblicazione in un repository nuovo: Settings → Pages → Source: **GitHub Actions**.
La configurazione di Vite usa `base: './'`, quindi funziona da qualunque sottocartella.

## Limiti

- Simulazione esatta con vettore di stato di 2ⁿ ampiezze complesse (n ≤ 5): non modella rumore né errori di porta.
- Con Q = 2ⁿ ≤ 32 gli stati periodici di Shor sono solo illustrativi: nell'algoritmo reale serve Q ≥ N².
- La visualizzazione a sfere non mostra l'entanglement oltre alla lunghezza del vettore ridotto.

## Riferimenti

- Nielsen, Chuang, *Quantum Computation and Quantum Information*, cap. 5.
- Coppersmith, *An approximate Fourier transform useful in quantum factoring*, IBM RC 19642 (1994), arXiv:quant-ph/0201067.
- Barenco, Ekert, Suominen, Törmä, *Approximate quantum Fourier transform and decoherence*, Phys. Rev. A 54, 139 (1996), arXiv:quant-ph/9601018.
- Shor, *Polynomial-time algorithms for prime factorization and discrete logarithms on a quantum computer*, SIAM J. Comput. 26, 1484 (1997), arXiv:quant-ph/9508027.

## Licenza

Distribuito con licenza MIT: vedi il file [LICENSE](LICENSE).
