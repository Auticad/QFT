# Materiale della guida su Shor

Sorgenti della guida `../public/guide/guida_algoritmo_di_shor.html` (algoritmo di Shor, N = 15 con a = 7 come esempio guida).

| File | Contenuto |
|---|---|
| `part1.html`, `part2.html`, `part3.html` | Template della guida (testo, formule con i marcatori `<m>…</m>` e `<mm>…</mm>`, segnaposto per figure e codice) |
| `build.js` | Concatena le parti, converte le formule in MathML con KaTeX, genera le figure SVG, evidenzia il codice Python, incorpora `widget.js` |
| `widget.js` | Calcolatore interattivo (funzioni pure e interfaccia), esportato anche per i test |
| `shor_demo.py` | Pipeline di Shor in Python (periodo, frazioni continue, fattori), inclusa nella guida |
| `verify.py`, `verify2.py` | Verifiche numeriche usate per controllare i calcoli della guida |
| `test_widget.js` | Test Node delle funzioni pure del calcolatore |
| `test_dom.js` | Prova dell'interfaccia con jsdom (richiede `npm install --no-save jsdom`) |

## Rigenerare la guida

Dalla cartella `materiale-shor` (KaTeX viene risolto dalla cartella superiore, dopo `npm install` nella radice del progetto):

```bash
node build.js
copy guida_algoritmo_di_shor.html ..\public\guide\      # Windows
```

La cartella ha un proprio `package.json` con `"type": "commonjs"` perché questi script usano `require`,
mentre il progetto principale usa moduli ES.

```bash
node test_widget.js
python verify.py
python shor_demo.py
```
