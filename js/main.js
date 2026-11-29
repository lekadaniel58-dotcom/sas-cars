/* ==========================================================================
   Sasà Cars — script del sito
   Niente librerie: ogni effetto è scritto qui sotto, sezione per sezione.

   1. Configurazione e piccoli aiuti
   2. Sipario d'apertura + entrata dell'hero
   3. Titoli che si ribaltano in 3D
   4. Header e menu
   5. Parole che ruotano (cubo 3D)
   6. Palco 3D dell'hero
   7. Inclinazione 3D di carte e foto
   8. Carte auto che si girano
   9. Nastro cinetico legato allo scroll
  10. Galleria ad anello 3D
  11. Frase 3D legata allo scroll
  12. Bottoni magnetici
  13. Lightbox
  14. Richiesta informazioni
   ========================================================================== */


/* --------------------------------------------------------------------------
   1. Configurazione e piccoli aiuti
   -------------------------------------------------------------------------- */

// Inserire qui solo recapiti aziendali confermati, senza credenziali.
// whatsapp: numero internazionale, solo cifre (es. 39...). email: indirizzo reale.
const CONTACT = { whatsapp: '', email: '', address: '' };

// Le 16 foto: descrizione (anche come testo alternativo) e categoria.
const PHOTOS = [
  ['Tetto panoramico Volkswagen, vista dall’interno', 'inside'],
  ['Sedili anteriori Volkswagen', 'inside'],
  ['Volkswagen Golf, vista anteriore', 'outside'],
  ['Volante e quadro strumenti Volkswagen', 'inside'],
  ['Volkswagen Golf, vista anteriore laterale', 'outside'],
  ['Volkswagen Golf, vista laterale', 'outside'],
  ['Dettaglio del tetto panoramico Volkswagen', 'inside'],
  ['Volkswagen Golf, vista posteriore laterale', 'outside'],
  ['Abitacolo e volante Lancia', 'inside'],
  ['Lancia Delta, vista posteriore laterale', 'outside'],
  ['Volkswagen Golf, vista posteriore', 'outside'],
  ['Plancia e quadro strumenti Lancia', 'inside'],
  ['Lancia Delta, vista posteriore', 'outside'],
  ['Sedili e abitacolo Lancia', 'inside'],
  ['Lancia Delta, vista anteriore', 'outside'],
  ['Lancia Delta, vista anteriore laterale', 'outside'],
];

const pad = n => String(n).padStart(2, '0');
// Cambia PHOTO_VERSION quando sostituisci le foto: i browser scaricano quelle nuove.
const PHOTO_VERSION = 2;
const photoSrc = i => `img/auto-${pad(i + 1)}.jpeg?v=${PHOTO_VERSION}`;
const thumbSrc = i => `img/thumbs/auto-${pad(i + 1)}.jpg?v=${PHOTO_VERSION}`;

const $ = sel => document.querySelector(sel);
const $$ = sel => [...document.querySelectorAll(sel)];
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

$('#year').textContent = new Date().getFullYear();


/* --------------------------------------------------------------------------
   2. Sipario d'apertura + entrata dell'hero
   Il sipario si vede una volta per visita e si salta con un clic.
   -------------------------------------------------------------------------- */

(function curtain() {
  const curtainEl = $('#curtain');
  const hero = $('.hero');

  const showHero = () => {
    hero.classList.add('is-in');
    $('#heroTitle').classList.add('is-in');
    countUp();
  };

  let seen = false;
  try { seen = sessionStorage.getItem('sasa-intro') === '1'; } catch (e) { /* storage bloccato: pazienza */ }

  if (reduceMotion.matches || seen) {
    curtainEl.classList.add('gone');
    showHero();
    return;
  }

  try { sessionStorage.setItem('sasa-intro', '1'); } catch (e) {}

  let opened = false;
  const open = () => {
    if (opened) return;
    opened = true;
    curtainEl.classList.add('open');
    showHero();
    setTimeout(() => curtainEl.classList.add('gone'), 950);
  };

  setTimeout(open, 1150);
  curtainEl.addEventListener('click', open);
  window.addEventListener('keydown', open, { once: true });
})();

// I numeri dell'hero contano da zero: piccolo, ma fa "vivo".
function countUp() {
  if (reduceMotion.matches) return;
  $$('[data-count]').forEach(el => {
    const target = Number(el.dataset.count);
    const start = performance.now();
    const duration = 1200;
    const tick = now => {
      const t = clamp((now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * eased);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}


/* --------------------------------------------------------------------------
   3. Titoli che si ribaltano in 3D
   Ogni parola viene avvolta in uno span; l'ingresso parte quando il titolo
   entra nello schermo, una volta sola.
   -------------------------------------------------------------------------- */

function splitWords(root) {
  let index = 0;

  const walk = node => {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = child.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.append(document.createTextNode(' '));
            return;
          }
          const outer = document.createElement('span');
          const inner = document.createElement('span');
          outer.className = 'split-word';
          inner.textContent = part;
          inner.style.setProperty('--i', index++);
          outer.append(inner);
          frag.append(outer);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
      }
    });
  };

  walk(root);
}

$$('[data-split]').forEach(splitWords);

const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-in');
    revealObserver.unobserve(entry.target);
  });
}, { threshold: 0.35 });

$$('[data-split]:not(#heroTitle)').forEach(el => revealObserver.observe(el));
$$('.step').forEach((el, i) => {
  el.style.setProperty('--i', i);
  revealObserver.observe(el);
});


/* --------------------------------------------------------------------------
   4. Header e menu
   L'header si nasconde quando scendi e torna appena risali.
   -------------------------------------------------------------------------- */

(function header() {
  const headerEl = $('#header');
  const menuBtn = $('#menuBtn');
  const nav = $('#nav');
  let lastY = window.scrollY;

  const setMenu = open => {
    nav.classList.toggle('open', open);
    headerEl.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.querySelector('.menu-label').textContent = open ? 'Chiudi' : 'Menu';
    document.body.style.overflow = open ? 'hidden' : '';
  };

  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    headerEl.classList.toggle('scrolled', y > 20);
    // Si nasconde solo dopo un po' di scroll e mai con il menu aperto.
    const goingDown = y > lastY && y > 400;
    headerEl.classList.toggle('hidden', goingDown && !nav.classList.contains('open'));
    lastY = y;
  }, { passive: true });

  // Se il focus da tastiera arriva nell'header, l'header deve vedersi.
  headerEl.addEventListener('focusin', () => headerEl.classList.remove('hidden'));
})();


/* --------------------------------------------------------------------------
   5. Parole che ruotano (cubo 3D)
   -------------------------------------------------------------------------- */

(function rotator() {
  const words = $$('.rotator-track > span');
  if (!words.length) return;

  let current = 0;
  words[0].classList.add('on');

  // Il contenitore prende la larghezza della parola attiva, così il testo non salta.
  const box = $('.rotator');
  const fit = () => { box.style.width = words[current].scrollWidth + 'px'; };
  fit();
  box.style.transition = 'width .6s cubic-bezier(.16,1,.3,1)';
  window.addEventListener('resize', fit);

  if (reduceMotion.matches) return;

  setInterval(() => {
    if (document.hidden) return;
    const prev = words[current];
    current = (current + 1) % words.length;
    const next = words[current];

    prev.classList.remove('on');
    prev.classList.add('off');
    next.classList.remove('off');
    next.classList.add('on');
    fit();

    // Dopo l'uscita la parola torna "sotto", pronta per il prossimo giro.
    setTimeout(() => prev.classList.remove('off'), 750);
  }, 2800);
})();


/* --------------------------------------------------------------------------
   6. Palco 3D dell'hero
   L'immagine ruota leggermente verso il puntatore; la scritta di sfondo
   si sposta in senso contrario per dare profondità.
   -------------------------------------------------------------------------- */

(function heroStage() {
  const hero = $('.hero');
  const card = $('.stage-card');
  const ghost = $('.hero-ghost');
  if (!card) return;

  hero.addEventListener('pointermove', e => {
    if (reduceMotion.matches || !finePointer.matches) return;
    const r = hero.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;   // da -0.5 a 0.5
    const y = (e.clientY - r.top) / r.height - 0.5;

    card.style.setProperty('--ry', `${x * 16}deg`);
    card.style.setProperty('--rx', `${-y * 10}deg`);
    card.style.setProperty('--gx', `${(x + 0.5) * 100}%`);
    card.style.setProperty('--gy', `${(y + 0.5) * 100}%`);
    ghost.style.transform = `translate3d(${x * -40}px, ${y * -24}px, 0)`;
  });

  hero.addEventListener('pointerleave', () => {
    card.style.setProperty('--ry', '0deg');
    card.style.setProperty('--rx', '0deg');
    ghost.style.transform = '';
  });
})();


/* --------------------------------------------------------------------------
   7. Inclinazione 3D di carte e foto
   -------------------------------------------------------------------------- */

$$('[data-tilt]').forEach(el => {
  // Sulle carte auto ruota il "flip", altrove l'elemento stesso.
  const target = el.querySelector('.car-flip') || el;

  el.addEventListener('pointermove', e => {
    if (reduceMotion.matches || !finePointer.matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    target.style.setProperty('--ry', `${x * 10}deg`);
    target.style.setProperty('--rx', `${-y * 8}deg`);
  });

  el.addEventListener('pointerleave', () => {
    target.style.setProperty('--ry', '0deg');
    target.style.setProperty('--rx', '0deg');
  });
});


/* --------------------------------------------------------------------------
   8. Carte auto che si girano: fuori / dentro
   -------------------------------------------------------------------------- */

$$('.car').forEach(car => {
  const btn = car.querySelector('.flip-btn');
  btn.addEventListener('click', () => {
    const flipped = car.classList.toggle('flipped');
    btn.setAttribute('aria-pressed', String(flipped));
    btn.firstChild.textContent = flipped ? 'Fuori ' : 'Gira ';
  });
});


/* --------------------------------------------------------------------------
   9. Nastro cinetico
   Scorre da solo e accelera con la velocità dello scroll; si inclina un po'
   quando lo scroll è veloce, poi torna dritto.
   -------------------------------------------------------------------------- */

(function ticker() {
  const rows = $$('.ticker-row');
  if (!rows.length || reduceMotion.matches) return;

  // Duplico il contenuto così il giro è senza cuciture.
  rows.forEach(row => { row.innerHTML += row.innerHTML; });

  const state = rows.map(row => ({ row, x: 0, dir: Number(row.dataset.speed) || 1 }));
  let lastScroll = window.scrollY;
  let velocity = 0;
  let visible = true;

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; })
    .observe($('.ticker'));

  const frame = () => {
    const y = window.scrollY;
    const delta = y - lastScroll;
    lastScroll = y;
    velocity = lerp(velocity, delta, 0.12);

    if (visible) {
      state.forEach(s => {
        const half = s.row.scrollWidth / 2;
        const speed = 0.6 + Math.abs(velocity) * 0.35;
        s.x -= speed * s.dir;
        if (s.x <= -half) s.x += half;
        if (s.x > 0) s.x -= half;
        const skew = clamp(velocity * -0.25, -12, 12);
        s.row.style.transform = `translate3d(${s.x}px,0,0) skewX(${skew}deg)`;
      });
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();


/* --------------------------------------------------------------------------
   10. Galleria ad anello 3D
   Le foto stanno su un cilindro. Si ruota trascinando, con le frecce o con
   la tastiera; la foto davanti si apre a tutto schermo.
   -------------------------------------------------------------------------- */

(function ringGallery() {
  const viewport = $('#ringViewport');
  const ringEl = $('#ring');
  const caption = $('#ringCaption');

  let items = [];          // indici delle foto visibili
  let step = 0;            // gradi tra una foto e l'altra
  let angle = 0;           // angolo attuale
  let target = 0;          // angolo verso cui andiamo
  let frontIndex = -1;
  let running = false;

  function size() {
    const w = viewport.clientWidth;
    const cardW = w < 600 ? 170 : w < 1000 ? 210 : 250;
    // Raggio che lascia un piccolo spazio tra le carte.
    const radius = Math.round((cardW / 2 + 14) / Math.tan(Math.PI / Math.max(items.length, 3)));
    ringEl.style.setProperty('--card-w', cardW + 'px');
    ringEl.style.setProperty('--radius-ring', radius + 'px');
  }

  function build(filter) {
    items = PHOTOS.map((p, i) => i).filter(i => filter === 'all' || PHOTOS[i][1] === filter);
    step = 360 / items.length;

    ringEl.innerHTML = items.map((photo, n) => `
      <button type="button" class="ring-item${reduceMotion.matches ? '' : ' entering'}"
              style="--a:${n * step}deg; --n:${n}"
              data-n="${n}" data-photo="${photo}"
              aria-label="${PHOTOS[photo][0]}">
        <img src="${thumbSrc(photo)}" alt="" width="420" height="560" loading="lazy" draggable="false">
      </button>`).join('');

    angle = target = 0;
    frontIndex = -1;
    size();
    render();
  }

  function goTo(n) {
    // Strada più corta verso la foto n.
    const wanted = -n * step;
    let diff = ((wanted - target) % 360 + 540) % 360 - 180;
    target += diff;
    kick();
  }

  function snap() {
    target = Math.round(target / step) * step;
    kick();
  }

  function render() {
    ringEl.style.setProperty('--angle', angle + 'deg');

    const n = ((Math.round(-angle / step) % items.length) + items.length) % items.length;
    if (n !== frontIndex) {
      frontIndex = n;
      ringEl.querySelectorAll('.ring-item').forEach(el => {
        el.classList.toggle('front', Number(el.dataset.n) === n);
      });
      const photo = items[n];
      caption.innerHTML = `<small>${pad(n + 1)} / ${pad(items.length)}</small>${PHOTOS[photo][0]}`;
    }
  }

  // Animazione morbida verso il bersaglio; si ferma da sola quando arriva.
  function kick() {
    if (reduceMotion.matches) {
      angle = target;
      render();
      return;
    }
    if (running) return;
    running = true;
    const loop = () => {
      angle = lerp(angle, target, 0.1);
      if (Math.abs(target - angle) < 0.05) angle = target;
      render();
      if (angle !== target || dragging) requestAnimationFrame(loop);
      else running = false;
    };
    requestAnimationFrame(loop);
  }

  /* Trascinamento con inerzia */
  let dragging = false;
  let startX = 0;
  let moved = 0;
  let lastX = 0;
  let speed = 0;
  let wasDrag = false;

  viewport.addEventListener('pointerdown', e => {
    dragging = true;
    startX = lastX = e.clientX;
    moved = 0;
    speed = 0;
    wasDrag = false;
    kick();
  });

  viewport.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    moved = Math.max(moved, Math.abs(e.clientX - startX));
    // Catturo il puntatore solo quando è davvero un trascinamento:
    // così un semplice clic arriva ancora alla foto.
    if (moved >= 6 && !viewport.hasPointerCapture(e.pointerId)) {
      viewport.setPointerCapture(e.pointerId);
      viewport.classList.add('dragging');
    }
    speed = dx;
    target += dx * 0.25;
  });

  const release = e => {
    if (!dragging) return;
    dragging = false;
    viewport.classList.remove('dragging');
    target += speed * 3;   // un po' di slancio
    snap();

    // Se c'è stato un vero trascinamento, il clic che segue va ignorato.
    wasDrag = moved >= 6;
  };
  viewport.addEventListener('pointerup', release);
  viewport.addEventListener('pointercancel', release);

  // Clic (mouse, dito o Invio): la foto davanti si apre, le altre vengono davanti.
  // Lo gestisco sul "click" e non sul pointerup, altrimenti il clic finirebbe
  // sullo sfondo del dialog appena aperto e lo richiuderebbe.
  ringEl.addEventListener('click', e => {
    if (wasDrag) { wasDrag = false; return; }
    const item = e.target.closest('.ring-item');
    if (!item) return;
    const n = Number(item.dataset.n);
    if (n === frontIndex) openPhoto(Number(item.dataset.photo));
    else goTo(n);
  });
  ringEl.addEventListener('focusin', e => {
    // Solo per la tastiera: con il mouse il focus arriva già al pointerdown.
    const item = e.target.closest('.ring-item');
    if (item && item.matches(':focus-visible')) goTo(Number(item.dataset.n));
  });
  viewport.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(frontIndex - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(frontIndex + 1); }
  });

  $('#ringPrev').addEventListener('click', () => goTo(frontIndex - 1));
  $('#ringNext').addEventListener('click', () => goTo(frontIndex + 1));

  $$('[data-filter]').forEach(button => button.addEventListener('click', () => {
    $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    build(button.dataset.filter);
  }));

  window.addEventListener('resize', size);

  // L'anello entra in scena quando la sezione diventa visibile.
  build('all');
  ringEl.querySelectorAll('.ring-item').forEach(el => el.classList.remove('entering'));
  new IntersectionObserver((entries, obs) => {
    if (!entries[0].isIntersecting) return;
    obs.disconnect();
    if (reduceMotion.matches) return;
    ringEl.querySelectorAll('.ring-item').forEach(el => el.classList.add('entering'));
    angle = 140;           // arriva girando
    target = 0;
    kick();
  }, { threshold: 0.3 }).observe(viewport);

})();


/* --------------------------------------------------------------------------
   11. Frase 3D legata allo scroll
   Ogni parola arriva dal fondo, una dopo l'altra, mentre scorri.
   -------------------------------------------------------------------------- */

(function statement() {
  const section = $('#statement');
  const words = $$('.statement-text span');
  if (!section || reduceMotion.matches) return;

  let ticking = false;
  const update = () => {
    ticking = false;
    const r = section.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    const p = clamp(-r.top / total);
    words.forEach((w, i) => {
      const local = clamp((p * 1.5 - i * 0.16) / 0.45);
      w.style.setProperty('--p', local.toFixed(3));
    });
  };

  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
})();


/* --------------------------------------------------------------------------
   12. Bottoni magnetici
   Si avvicinano un poco al puntatore. Uso `translate` così il `transform`
   del :active resta libero.
   -------------------------------------------------------------------------- */

$$('.magnetic').forEach(el => {
  el.addEventListener('pointermove', e => {
    if (reduceMotion.matches || !finePointer.matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left - r.width / 2) * 0.25;
    const y = (e.clientY - r.top - r.height / 2) * 0.35;
    el.style.transition = 'translate .2s ease-out';
    el.style.translate = `${x}px ${y}px`;
  });
  el.addEventListener('pointerleave', () => {
    el.style.transition = 'translate .6s cubic-bezier(.34,1.56,.64,1)';
    el.style.translate = '0 0';
  });
});


/* --------------------------------------------------------------------------
   13. Lightbox
   -------------------------------------------------------------------------- */

const photoDialog = $('#photoDialog');
let photoIndex = 0;

function showPhoto(index) {
  photoIndex = (index + PHOTOS.length) % PHOTOS.length;
  const img = $('#fullPhoto');
  img.src = photoSrc(photoIndex);
  img.alt = PHOTOS[photoIndex][0];
  $('#photoCounter').textContent = `${pad(photoIndex + 1)} / ${PHOTOS.length} · ${PHOTOS[photoIndex][0]}`;
}

function openPhoto(index) {
  showPhoto(index);
  photoDialog.showModal();
}

$$('.photo-open').forEach(btn => btn.addEventListener('click', () => openPhoto(Number(btn.dataset.photo))));
$('#closePhoto').addEventListener('click', () => photoDialog.close());
$('#prevPhoto').addEventListener('click', () => showPhoto(photoIndex - 1));
$('#nextPhoto').addEventListener('click', () => showPhoto(photoIndex + 1));

photoDialog.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') { e.preventDefault(); showPhoto(photoIndex - 1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); showPhoto(photoIndex + 1); }
});


/* --------------------------------------------------------------------------
   14. Richiesta informazioni
   Senza recapiti configurati la richiesta si scarica come file di testo:
   il sito non invia né conserva dati.
   -------------------------------------------------------------------------- */

const requestDialog = $('#requestDialog');

$$('.request').forEach(btn => btn.addEventListener('click', () => {
  $('#interest').value = btn.dataset.car;
  $('#requestResult').hidden = true;
  requestDialog.showModal();
}));
$('#closeRequest').addEventListener('click', () => requestDialog.close());

// Clic fuori dal riquadro: chiude.
[photoDialog, requestDialog].forEach(dialog => dialog.addEventListener('click', e => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  if (outside) dialog.close();
}));

if (CONTACT.whatsapp || CONTACT.email) {
  $('#contactStatus').textContent = 'Il messaggio si aprirà nel tuo servizio di contatto. Potrai rileggerlo prima di inviarlo.';
  $('#sendRequest').textContent = CONTACT.whatsapp ? 'Continua su WhatsApp ↗' : 'Continua via email ↗';

  if (CONTACT.whatsapp) {
    const a = document.createElement('a');
    a.href = `https://wa.me/${CONTACT.whatsapp}`;
    a.className = 'link-draw';
    a.textContent = 'Scrivici su WhatsApp ↗';
    $('#directContacts').append(a);
  }
  if (CONTACT.email) {
    const a = document.createElement('a');
    a.href = `mailto:${CONTACT.email}`;
    a.className = 'link-draw';
    a.textContent = CONTACT.email;
    $('#directContacts').append(a);
  }
}
if (CONTACT.address) {
  const p = document.createElement('p');
  p.textContent = CONTACT.address;
  $('#directContacts').append(p);
}

$('#requestForm').addEventListener('submit', e => {
  e.preventDefault();
  const car = $('#interest').value;
  const text = `Ciao Sasà Cars! Sono ${$('#customerName').value.trim()}.\nAuto di interesse: ${car}.\n${$('#message').value.trim()}`;

  if (CONTACT.whatsapp) {
    window.location.href = `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;
    return;
  }
  if (CONTACT.email) {
    window.location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent('Richiesta informazioni · ' + car)}&body=${encodeURIComponent(text)}`;
    return;
  }

  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'richiesta-sasa-cars.txt';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  $('#requestResult').textContent = 'Richiesta salvata nel file. Nessun messaggio è stato inviato.';
  $('#requestResult').hidden = false;
});
