# Sasà Cars

Sito statico per la vendita auto, con identità Sasà Cars, due auto in evidenza, 16 fotografie originali e richieste di informazioni.

Effetti, tutti scritti a mano in JavaScript e CSS (nessuna libreria):

- sipario d'apertura con il logo (una volta per visita, si salta con un clic);
- titoli che entrano parola per parola ribaltandosi in 3D;
- parole che ruotano su un cubo 3D nell'hero e palco 3D che segue il puntatore;
- nastro cinetico che accelera e si inclina con lo scroll;
- carte auto che si girano per mostrare gli interni;
- galleria ad anello 3D (trascina, frecce, tastiera) con filtri esterni/interni e lightbox;
- frase finale che arriva dal fondo, legata allo scroll;
- bottoni magnetici e micro-animazioni al passaggio del mouse.

Con «riduci movimento» attivo nel sistema tutto resta fermo e visibile.

## Avvio

```sh
python3 -m http.server 8000 --bind 0.0.0.0
```

Non servono dipendenze npm o compilazione. Per GitHub Pages usare il ramo `gh-pages`, cartella `/ (root)`.

## Personalizzazione

- `index.html`: testi e schede auto. Prezzi e disponibilità sono su richiesta; confermare modelli e dati commerciali con il titolare.
- `js/main.js`: configurazione `CONTACT` per WhatsApp (numero internazionale, solo cifre), email e indirizzo confermati. Se non sono compilati, la richiesta si scarica come file di testo e non viene inviata. Con WhatsApp/email configurati si apre il servizio per confermare l’invio. Nessun dato viene conservato dal sito.
- `img/`: le 16 foto usate dal sito, logo e immagine promozionale. Negli esterni la strada è sostituita da uno showroom con il logo; l'auto resta quella della foto vera (stessa posizione, nessun ritocco locale, solo una correzione uniforme di luce). Gli scatti originali sono in `img/originali/`, i ritagli delle auto in `img/maschere/`, copie leggere per la galleria 3D in `img/thumbs/`.
- `strumenti/showroom.py`: crea le foto in showroom (`pip install opencv-python-headless numpy`, poi `python3 strumenti/showroom.py`). Per una foto nuova: originale in `img/originali/`, maschera con `rembg` (modello `birefnet-general`) in `img/maschere/`, poi aumentare `PHOTO_VERSION` in `js/main.js` e il `?v=` delle immagini in `index.html`.
- `css/style.css`: colori, font e animazioni sono in cima al file come variabili; layout responsive con supporto al movimento ridotto.

Prima dell’uso commerciale completare recapiti e dati aziendali effettivi. Non sono presenti prezzi, garanzie, recensioni o informazioni societarie inventati.
