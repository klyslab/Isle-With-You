// The Wishing Bottle: a page of polaroid tiles that opens when the bottle is tapped.
// It builds its own pages, so nothing has to be pasted into index.html.
// Load it AFTER script.js, firefly.js and chalkboard.js.
// Uses your existing showScene() and backToIsland().

/* ---------- EDIT HERE ---------- */

const BOTTLE_TITLE = 'The Wishing Bottle';
const BOTTLE_SUBTITLE = 'Little things kept inside.';

/* A sentence shown under the tiles. Change the words, or leave '' to hide it. */
const BOTTLE_NOTE = 'Stay tuned for more little things.';

/* The little "i" guidebook: what is inside each polaroid.
   title : the name shown in bold
   about : the words under it (the page adds BOTTLE_GUIDE_LEAD in front) */
const BOTTLE_GUIDE_TITLE = 'Inside the Bottle';
const BOTTLE_GUIDE_INTRO = 'Each polaroid opens a little corner of the island.';
const BOTTLE_GUIDE_LEAD = 'Tap ';     // goes before every line. Use '' for nothing.

const BOTTLE_GUIDE_ITEMS = [
  { title: 'Poo-Diary',      about: 'to visit the Poo-Diary, where you can record your daily adventures.' },
  { title: 'Chalkboard',     about: 'to visit the classroom chalkboard, where the Isle Keeper leaves updates and a daily homework list.' },
  { title: 'Firefly Corner', about: 'to visit the Firefly Corner, where you can write a few kind words and send them as a firefly.' },
  { title: 'Contact',        about: 'to contact the Isle Keeper directly.' },
  { title: 'Little happiness', about: 'to find happiness in the little things' }
];

/* The tiles.
   title : the words under the picture
   image : the drawing shown in the polaroid (a file in your assets folder)
   scene : the id of a page to open        (use this OR fn OR url)
   fn    : the name of a function to run   (use this OR scene OR url)
   url   : another website, opened in a new tab (use this OR scene OR fn)

   The Chalkboard and Contact pictures are stand-ins. Change the file
   names to the drawings you want. */
const BOTTLE_TILES = [
  { title: 'Poo-Diary',      image: 'assets/polaroid/shit_happy.png', url: 'https://klyslab.github.io/Poo-Diary/' },
  { title: 'Chalkboard',     image: 'assets/polaroid/chalkboard.png',      fn: 'openChalkboard' },
  { title: 'Firefly Corner', image: 'assets/polaroid/fire.png',      fn: 'openSupportPage' },
  { title: 'Contact',        image: 'assets/polaroid/contact.png',    fn: 'openContact' },
  { title: 'Little happiness', image: 'assets/polaroid/little.png', url: 'https://klyslab.github.io/Little-happiness/'}
];

/* Your Google Form. The page shows it inside the site. */
const CONTACT_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLScskbGeey1NYcRV5tHEJruWbn8gY_Di41hMkwP8C93xlmwmhw/viewform';

/* These Back buttons return to the bottle, but only when you came from the bottle.
   (If you open them another way, such as the rainbow, they still go to the island.) */
const BOTTLE_BACK_BUTTONS = [
  '#genially-page .back-button',
  '#chalkboard-page .cb-back',
  '#support-page .ff-center .back-button'
];

/* The words on the Contact page's Back button, depending on where you came from */
const CONTACT_BACK_LABELS = {
  'bottle-page':  '← Back to the Bottle',
  'letter-page':  '← Back to Letter Corner',
  'replies-page': '← Back to Replies Leaves',
  'island':       '← Back to Island'
};


/* ---------- Where did we come from? ---------- */

let bottleReturn = false;   // true while a tile's page is open

function openBottlePage(event) {
  if (event && event.stopPropagation) event.stopPropagation();
  bottleReturn = false;
  bottleSetStatus('');
  showScene('bottle-page');
}

// Used by the Back buttons of the Gallery, Chalkboard and Firefly Corner
function bottleGoBack() {
  if (bottleReturn) {
    openBottlePage();
  } else {
    backToIsland();
  }
}

function bottleSetStatus(message) {
  const status = document.getElementById('bottle-status');
  if (status) status.textContent = message || '';
}


/* ---------- Opening one tile ---------- */

function bottleOpenTile(tile) {
  bottleSetStatus('');

  // Another website: open it in a new tab and stay on the bottle page
  if (tile.url) {
    if (!/^https:\/\//i.test(tile.url) || /PASTE/i.test(tile.url)) {
      bottleSetStatus('This corner is not connected yet.');
      return;
    }
    // A real link click is the most reliable way to open a new tab (pop-up blockers allow it)
    const link = document.createElement('a');
    link.href = tile.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    bottleSetStatus('Opening ' + tile.title + ' in a new tab...');
    return;
  }

  bottleReturn = true;
  try {
    if (tile.scene) {
      if (!document.getElementById(tile.scene)) {
        console.warn('Wishing Bottle: no page with id "' + tile.scene + '"');
        bottleReturn = false;
        bottleSetStatus('This corner is not connected yet.');
        return;
      }
      showScene(tile.scene);
      return;
    }
    if (tile.fn) {
      if (typeof window[tile.fn] !== 'function') {
        console.warn('Wishing Bottle: no function called "' + tile.fn + '"');
        bottleReturn = false;
        bottleSetStatus('This corner is not connected yet.');
        return;
      }
      window[tile.fn]();
    }
  } catch (e) {
    console.error('Wishing Bottle: could not open', tile.title, e);
    bottleReturn = false;
    bottleSetStatus('Something went wrong. Please try again.');
  }
}


/* ---------- The Contact page (the form, inside the site) ---------- */

let contactReturn = 'island';

function openContactPage() {
  // Remember which page we were on, so Back can return there
  const active = Array.from(document.querySelectorAll('.scene.active')).map(s => s.id);
  let previous = active.length ? active[active.length - 1] : 'island';
  if (!document.getElementById(previous) || previous === 'contact-page' ||
      previous === 'pop_up-page' || previous === 'pier') {
    previous = 'island';
  }
  contactReturn = previous;

  const back = document.getElementById('contact-back');
  if (back) back.textContent = CONTACT_BACK_LABELS[previous] || '← Back';

  // Load the form the first time only (so Google isn't contacted until it is needed)
  const frame = document.getElementById('contact-frame');
  if (frame && !frame.dataset.loaded) {
    frame.src = CONTACT_FORM_URL + '?embedded=true';
    frame.dataset.loaded = 'yes';
  }

  showScene('contact-page');
}

function contactGoBack() {
  if (contactReturn === 'bottle-page') {
    openBottlePage();
  } else if (document.getElementById(contactReturn)) {
    showScene(contactReturn);
  } else {
    backToIsland();
  }
}

// Every place that used to open the form in a new tab (the Report buttons,
// the pop-up) now opens this page instead.
window.openContact = openContactPage;


/* ---------- Building the pages ---------- */

(function bottleSetUp() {
  if (document.getElementById('bottle-page')) return;   // never build it twice

  /* The bottle page */
  const page = document.createElement('section');
  page.id = 'bottle-page';
  page.className = 'scene';

  const wrap = document.createElement('div');
  wrap.className = 'bottle-wrap';

  const title = document.createElement('h1');
  title.textContent = BOTTLE_TITLE;
  wrap.appendChild(title);

  const subtitle = document.createElement('p');
  subtitle.className = 'bottle-subtitle';
  subtitle.textContent = BOTTLE_SUBTITLE;
  wrap.appendChild(subtitle);

  const grid = document.createElement('div');
  grid.className = 'bottle-grid';

  BOTTLE_TILES.forEach(tile => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'polaroid';
    button.setAttribute('aria-label', 'Open ' + tile.title);

    const picture = document.createElement('span');
    picture.className = 'polaroid-picture';

    const img = document.createElement('img');
    img.src = tile.image;
    img.alt = '';
    img.draggable = false;
    // If the drawing isn't there yet, the soft empty square stays
    img.addEventListener('error', () => { img.remove(); });
    picture.appendChild(img);
    button.appendChild(picture);

    const caption = document.createElement('span');
    caption.className = 'polaroid-title';
    caption.textContent = tile.title;
    button.appendChild(caption);

    button.addEventListener('click', () => bottleOpenTile(tile));
    grid.appendChild(button);
  });
  wrap.appendChild(grid);

  if (BOTTLE_NOTE) {
    const note = document.createElement('p');
    note.className = 'bottle-note';
    note.textContent = BOTTLE_NOTE;
    wrap.appendChild(note);
  }

  const status = document.createElement('p');
  status.id = 'bottle-status';
  status.className = 'bottle-status';
  status.setAttribute('role', 'status');
  wrap.appendChild(status);

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'back-button';
  back.textContent = '← Back to Island';
  back.addEventListener('click', () => { bottleReturn = false; backToIsland(); });
  wrap.appendChild(back);

  page.appendChild(wrap);

  /* The "i" button and its guidebook */
  const infoBtn = document.createElement('button');
  infoBtn.type = 'button';
  infoBtn.className = 'bottle-info';
  infoBtn.setAttribute('aria-label', 'What is inside the bottle');
  infoBtn.textContent = 'i';
  page.appendChild(infoBtn);

  const guide = document.createElement('dialog');
  guide.id = 'bottle-guide';
  guide.className = 'bottle-guide';

  const guideClose = document.createElement('button');
  guideClose.type = 'button';
  guideClose.className = 'bottle-guide-x';
  guideClose.setAttribute('aria-label', 'Close');
  guideClose.textContent = '×';
  guide.appendChild(guideClose);

  const guideTitle = document.createElement('h2');
  guideTitle.textContent = BOTTLE_GUIDE_TITLE;
  guide.appendChild(guideTitle);

  if (BOTTLE_GUIDE_INTRO) {
    const intro = document.createElement('p');
    intro.className = 'bottle-guide-intro';
    intro.textContent = BOTTLE_GUIDE_INTRO;
    guide.appendChild(intro);
  }

  BOTTLE_GUIDE_ITEMS.forEach(tile => {
    if (!tile.about) return;
    const item = document.createElement('div');
    item.className = 'bottle-guide-item';
    const name = document.createElement('strong');
    name.textContent = tile.title;
    const text = document.createElement('span');
    text.textContent = BOTTLE_GUIDE_LEAD + tile.about;
    item.appendChild(name);
    item.appendChild(text);
    guide.appendChild(item);
  });

  const guideDone = document.createElement('button');
  guideDone.type = 'button';
  guideDone.className = 'bottle-guide-done';
  guideDone.textContent = 'Close';
  guide.appendChild(guideDone);

  const openGuide = () => {
    if (guide.showModal) guide.showModal(); else guide.setAttribute('open', '');
    guide.scrollTop = 0;
  };
  const closeGuide = () => {
    if (guide.close) guide.close(); else guide.removeAttribute('open');
  };
  infoBtn.addEventListener('click', openGuide);
  guideClose.addEventListener('click', closeGuide);
  guideDone.addEventListener('click', closeGuide);
  guide.addEventListener('click', (e) => {
    const r = guide.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeGuide();
  });

  document.body.appendChild(guide);
  document.body.appendChild(page);

  /* The contact page */
  const contact = document.createElement('section');
  contact.id = 'contact-page';
  contact.className = 'scene';

  const contactBack = document.createElement('button');
  contactBack.id = 'contact-back';
  contactBack.type = 'button';
  contactBack.className = 'back-button';
  contactBack.textContent = '← Back';
  contactBack.addEventListener('click', contactGoBack);
  contact.appendChild(contactBack);

  const holder = document.createElement('div');
  holder.className = 'contact-container';

  const frame = document.createElement('iframe');
  frame.id = 'contact-frame';
  frame.title = 'Contact the Isle Keeper';
  holder.appendChild(frame);
  contact.appendChild(holder);

  const note = document.createElement('p');
  note.className = 'contact-note';
  note.append('Form not showing? ');
  const link = document.createElement('a');
  link.href = CONTACT_FORM_URL;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Open it in a new tab';
  note.appendChild(link);
  contact.appendChild(note);

  document.body.appendChild(contact);

  /* Make the Back buttons of the tiles' pages return to the bottle */
  BOTTLE_BACK_BUTTONS.forEach(selector => {
    const button = document.querySelector(selector);
    if (!button) return;
    button.onclick = bottleGoBack;
    if (bottleBackLabel(button)) button.textContent = '← Back to the Bottle';
  });
})();

// Only rename a Back button if it still says "Back to Island"
function bottleBackLabel(button) {
  return /back to island/i.test(button.textContent);
}