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
- `img/`: le 16 foto ritoccate, logo e immagine promozionale. Gli scatti originali, mai modificati, sono in `img/originali/`; `img/thumbs/` contiene copie leggere per la galleria 3D.
- `strumenti/ritocco.py`: ritocco fotografico (rumore, bilanciamento del bianco, ombre, contrasto, toni, nitidezza, inquadratura). Per nuove foto: metterle in `img/originali/` con lo stesso schema di nome, poi `pip install opencv-python-headless numpy` e `python3 strumenti/ritocco.py`; infine aumentare `PHOTO_VERSION` in `js/main.js` e il `?v=` delle immagini in `index.html`. Il ritocco non cambia l'auto: niente graffi cancellati o colori diversi.
- `css/style.css`: colori, font e animazioni sono in cima al file come variabili; layout responsive con supporto al movimento ridotto.

Prima dell’uso commerciale completare recapiti e dati aziendali effettivi. Non sono presenti prezzi, garanzie, recensioni o informazioni societarie inventati.
