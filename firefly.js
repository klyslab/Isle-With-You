// Firefly Corner (a scene inside index.html)
// Step 3: messages are saved in Supabase as "pending" and only "approved" ones are shown.
// Uses SUPABASE_URL and SUPABASE_KEY from supabase-config.js, and your showScene().

const FF_MAX_LENGTH = 250;
const FF_MAX_SHOWN = 80;          // how many approved fireflies to load at once
const FF_COOLDOWN_MS = 15000;     // small pause between sends from the same browser
let ffNextAllowed = 0;

// The three kinds of fireflies. Colours live in firefly.css.
const FF_KINDS = {
  thought: { label: 'Your thoughts of the island', short: 'A thought of the island', placeholder: 'What do you think of the island?' },
  words:   { label: 'Leave positive words for others', short: 'Positive words', placeholder: 'Write a few kind words...' },
  wish:    { label: 'Make a wish', short: 'A wish', placeholder: 'Make a wish...' }
};
let ffKind = '';   // the kind chosen in the writing box


/* ---------- Opening the page ---------- */

function openSupportPage() {
  showScene('support-page');
  ffSetStatus('');
  ffLoadApproved();
}


/* ---------- Talking to Supabase (the fireflies table) ---------- */

function ffConfigured() {
  return typeof SUPABASE_URL === 'string' && SUPABASE_URL.startsWith('https://') &&
         typeof SUPABASE_KEY === 'string' && SUPABASE_KEY.length > 20 &&
         !SUPABASE_URL.includes('PASTE') && !SUPABASE_KEY.includes('PASTE');
}

async function ffRequest(path, options) {
  if (!ffConfigured()) throw new Error('not_configured');

  const headers = Object.assign({
    'Content-Type': 'application/json',
    'apikey': SUPABASE_KEY
  }, options.headers || {});
  // Older Supabase keys are long tokens starting with "eyJ" and are also sent this way.
  if (SUPABASE_KEY.startsWith('eyJ')) headers['Authorization'] = 'Bearer ' + SUPABASE_KEY;

  let response;
  try {
    response = await fetch(SUPABASE_URL.replace(/\/+$/, '') + '/rest/v1/' + path, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body
    });
  } catch (e) {
    throw new Error('network');
  }

  let data = null;
  try { data = await response.json(); } catch (e) {}

  if (!response.ok) {
    console.error('Firefly: request failed', response.status, data);
    throw new Error((data && data.message) || 'server_error');
  }
  return data;
}

function ffFriendlyError(code) {
  if (code === 'not_configured') return "The island's post office isn't connected yet.";
  if (code === 'network') return "Couldn't reach the island just now. Please try again in a moment.";
  if (code === 'slow_down') return 'Things are moving a little fast. Please come back in a little while ♡';
  if (code === 'invalid_body') return 'This needs between 1 and ' + FF_MAX_LENGTH + ' characters.';
  return 'Something went wrong on the island. Please try again in a moment.';
}


/* ---------- Small helpers ---------- */

function ffSetStatus(message) {
  const status = document.getElementById('ff-status');
  if (status) status.textContent = message || '';
}

function ffSetSendStatus(message) {
  const status = document.getElementById('ff-send-status');
  if (status) status.textContent = message || '';
}

function ffRandom(min, max) {
  return Math.random() * (max - min) + min;
}

function ffCountChars(text) {
  return Array.from(text).length;   // an emoji counts as one, like the database
}


/* ---------- Fireflies on the screen ---------- */

// isRemote = true for fireflies loaded from Supabase (they get refreshed each visit)
function ffCreate(text, kind, isNew, isRemote, fromKeeper) {
  const box = document.getElementById('ff-fireflies');
  if (!box) return;

  const fly = document.createElement('button');
  fly.type = 'button';
  if (!FF_KINDS[kind]) kind = 'words';
  fly.className = 'ff-fly ff-kind-' + kind + (isNew ? ' ff-new' : '') + (isRemote ? ' ff-remote' : '');
  fly.setAttribute('aria-label', 'Read a firefly message');

  fly.style.left = ffRandom(5, 92) + '%';
  fly.style.top  = ffRandom(14, 90) + '%';
  fly.style.setProperty('--dx', ffRandom(-60, 60) + 'px');
  fly.style.setProperty('--dy', ffRandom(-50, 50) + 'px');
  fly.style.setProperty('--dur', ffRandom(5, 10) + 's');
  fly.style.setProperty('--delay', ffRandom(0, 3) + 's');

  fly.addEventListener('click', () => ffOpenRead(text, kind, fromKeeper));
  box.appendChild(fly);
}

async function ffLoadApproved() {
  ffSetStatus('Looking for fireflies...');
  try {
    const list = '&status=eq.approved&order=created_at.desc&limit=' + FF_MAX_SHOWN;
    let rows;
    try {
      rows = await ffRequest('fireflies?select=id,message,kind,from_keeper' + list, { method: 'GET' });
    } catch (firstError) {
      // If the from_keeper column is not there yet, load without it so nothing disappears
      rows = await ffRequest('fireflies?select=id,message,kind' + list, { method: 'GET' });
    }

    // Replace the old loaded fireflies with the fresh list
    document.querySelectorAll('#ff-fireflies .ff-remote').forEach(el => el.remove());
    (Array.isArray(rows) ? rows : []).forEach(row => ffCreate(row.message, row.kind, false, true, row.from_keeper === true));

    const ownCount = document.querySelectorAll('#ff-fireflies .ff-fly:not(.ff-remote)').length;
    ffSetStatus((rows && rows.length) || ownCount ? '' : 'No fireflies yet. Be the first ♡');
  } catch (e) {
    ffSetStatus(ffFriendlyError(e.message));
  }
}


/* ---------- Pop-ups ---------- */

function ffOpenWrite() {
  const input = document.getElementById('ff-input');
  input.value = '';
  document.getElementById('ff-count').textContent = '0';
  ffSetSendStatus('');
  ffChooseKind('');
  document.getElementById('ff-write-modal').classList.remove('ff-hidden');
  input.focus();
}
function ffCloseWrite() {
  document.getElementById('ff-write-modal').classList.add('ff-hidden');
}

function ffChooseKind(kind) {
  ffKind = kind;
  document.querySelectorAll('#ff-kinds .ff-kind-btn').forEach(b => {
    b.classList.toggle('ff-selected', b.dataset.kind === kind);
    b.setAttribute('aria-pressed', b.dataset.kind === kind ? 'true' : 'false');
  });
  const input = document.getElementById('ff-input');
  if (input) input.placeholder = (FF_KINDS[kind] || FF_KINDS.words).placeholder;
}

function ffOpenRead(text, kind, fromKeeper) {
  if (!FF_KINDS[kind]) kind = 'words';
  const tag = document.getElementById('ff-read-kind');
  if (tag) {
    tag.className = 'ff-read-kind ff-kind-' + kind;
    tag.textContent = '';
    const dot = document.createElement('span');
    dot.className = 'ff-dot';
    tag.appendChild(dot);
    tag.appendChild(document.createTextNode(FF_KINDS[kind].short));
  }
  document.getElementById('ff-read-text').textContent = text;   // plain text only (safe)
  const from = document.getElementById('ff-read-from');
  if (from) {
    from.textContent = fromKeeper ? '\u2014 Isle Keeper' : '';
    from.hidden = !fromKeeper;
  }
  document.getElementById('ff-read-modal').classList.remove('ff-hidden');
}
function ffCloseRead() {
  document.getElementById('ff-read-modal').classList.add('ff-hidden');
}


/* ---------- Privacy information ---------- */

function openFireflyPrivacy() {
  const d = document.getElementById('firefly-privacy-dialog');
  if (!d) return;
  if (d.showModal) { d.showModal(); } else { d.setAttribute('open', ''); }
  d.scrollTop = 0;
}
function closeFireflyPrivacy() {
  const d = document.getElementById('firefly-privacy-dialog');
  if (!d) return;
  if (d.close) { d.close(); } else { d.removeAttribute('open'); }
}


/* ---------- Sending a message ---------- */

async function ffSend() {
  const input = document.getElementById('ff-input');
  const button = document.getElementById('ff-send');
  ffSetSendStatus('');

  if (!FF_KINDS[ffKind]) {
    ffSetSendStatus('Please choose what kind of firefly this is ♡');
    return;
  }
  const kind = ffKind;
  const text = input.value.trim();
  if (text === '') {
    ffSetSendStatus('Write a few words first ♡');
    input.focus();
    return;
  }
  if (ffCountChars(text) > FF_MAX_LENGTH) {
    ffSetSendStatus('That is a little too long. Please keep it under ' + FF_MAX_LENGTH + ' characters.');
    return;
  }
  if (Date.now() < ffNextAllowed) {
    ffSetSendStatus('Please wait a moment before sending another firefly ♡');
    return;
  }

  button.disabled = true;
  button.textContent = 'Sending...';

  try {
    // New messages always start as "pending" until the Isle Keeper approves them
    // Goes through a database function that limits how fast one person can send
    await ffRequest('rpc/send_firefly', {
      method: 'POST',
      body: JSON.stringify({ p_message: text, p_kind: kind })
    });

    ffNextAllowed = Date.now() + FF_COOLDOWN_MS;
    ffCloseWrite();

    // The sender sees their own firefly right away (only on their screen for now)
    ffCreate(text, kind, true, false);
    ffSetStatus('Your firefly is on its way. It will join the island once the Isle Keeper has read it ♡');
  } catch (e) {
    ffSetSendStatus(ffFriendlyError(e.message));
  } finally {
    button.disabled = false;
    button.textContent = 'Send a firefly';
  }
}


/* ---------- Switch everything on ---------- */

(function ffSetUp() {
  const openWriteBtn = document.getElementById('ff-open-write');
  const writeModal   = document.getElementById('ff-write-modal');
  const readModal    = document.getElementById('ff-read-modal');
  const input        = document.getElementById('ff-input');
  const counter      = document.getElementById('ff-count');
  const sendBtn      = document.getElementById('ff-send');
  const cancelBtn    = document.getElementById('ff-cancel');
  const closeReadBtn = document.getElementById('ff-close-read');

  // If any part is missing from index.html, stop quietly instead of breaking the site
  if (!openWriteBtn || !writeModal || !readModal || !input || !counter ||
      !sendBtn || !cancelBtn || !closeReadBtn ||
      !document.getElementById('ff-read-text') || !document.getElementById('ff-fireflies')) {
    console.warn('Firefly Corner: some parts are missing in index.html');
    return;
  }

  // The "i" button and its privacy dialog. They are added here if they are
  // not already in index.html, so nothing has to be pasted by hand.
  const stage = document.querySelector('#support-page .ff-stage');
  if (stage && !stage.querySelector('.info-button')) {
    const infoBtn = document.createElement('button');
    infoBtn.type = 'button';
    infoBtn.className = 'info-button';
    infoBtn.setAttribute('aria-label', 'Privacy information');
    infoBtn.textContent = 'i';
    infoBtn.addEventListener('click', openFireflyPrivacy);
    stage.insertBefore(infoBtn, stage.firstChild);
  }

  if (!document.getElementById('firefly-privacy-dialog')) {
    const dialog = document.createElement('dialog');
    dialog.id = 'firefly-privacy-dialog';
    dialog.className = 'privacy-dialog';

    const title = document.createElement('h2');
    title.textContent = 'About your privacy';
    dialog.appendChild(title);

    [
      'No account, email or name is needed to leave a firefly.',
      'There are three kinds of fireflies, each with its own colour: your thoughts of the island, positive words for others, and wishes. A wish is only a wish. The island cannot promise it will come true.',
      "Your message is anonymous. After the Isle Keeper has read it, it becomes a public firefly that anyone can open, and it stays on the island. You can't edit or take it back later, because the island doesn't know who wrote it.",
      "Please don't share personal details such as your real name, address, phone number or links. If something unsafe appears, the Isle Keeper may hide it.",
      'To stop spam, the island keeps a scrambled code based on your internet connection and uses it only to limit how often messages can be sent. It is cleared after about a day and is not shown to anyone.',
      'The Isle Keeper can technically read messages stored on the island, but cannot see who wrote them.',
      'To ask for a firefly to be hidden, contact the Isle Keeper and describe the message.',
      'Isle with You is not a counselling or emergency service. If you are struggling, please see Policies and Rules for helplines.',
      'The Ko-fi button is optional and comes from Ko-fi, a separate website with its own privacy policy. Supporting changes nothing about your firefly.'
    ].forEach(text => {
      const p = document.createElement('p');
      p.textContent = text;
      dialog.appendChild(p);
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'privacy-close';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', closeFireflyPrivacy);
    dialog.appendChild(closeBtn);

    document.body.appendChild(dialog);
  }

  // Extra ways to close the privacy dialog: a "x" at the top, and clicking outside the box
  const privacyDialog = document.getElementById('firefly-privacy-dialog');
  if (privacyDialog) {
    // Add the line about the three kinds if the dialog was written by hand in index.html
    if (!/three kinds/.test(privacyDialog.textContent)) {
      const note = document.createElement('p');
      note.textContent = 'There are three kinds of fireflies, each with its own colour: your thoughts of the island, positive words for others, and wishes. A wish is only a wish. The island cannot promise it will come true.';
      const paragraphs = privacyDialog.querySelectorAll('p');
      if (paragraphs.length > 1) paragraphs[0].insertAdjacentElement('afterend', note);
      else privacyDialog.appendChild(note);
    }

    // An "i" button doesn't belong inside the dialog, so remove any that ended up there
    privacyDialog.querySelectorAll('.info-button').forEach(b => b.remove());

    if (!privacyDialog.querySelector('.ff-privacy-x')) {
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'ff-privacy-x';
      x.setAttribute('aria-label', 'Close');
      x.textContent = '×';
      x.addEventListener('click', closeFireflyPrivacy);
      privacyDialog.insertBefore(x, privacyDialog.firstChild);
    }
    privacyDialog.addEventListener('click', (e) => {
      const box = privacyDialog.getBoundingClientRect();
      const outside = e.clientX < box.left || e.clientX > box.right ||
                      e.clientY < box.top || e.clientY > box.bottom;
      if (outside) closeFireflyPrivacy();
    });
  }

  // A message line under the Write button, and one inside the writing box
  const status = document.createElement('p');
  status.id = 'ff-status';
  status.className = 'ff-status';
  status.setAttribute('role', 'status');
  openWriteBtn.insertAdjacentElement('afterend', status);

  const sendStatus = document.createElement('p');
  sendStatus.id = 'ff-send-status';
  sendStatus.className = 'ff-send-status';
  sendStatus.setAttribute('role', 'status');
  counter.parentElement.insertAdjacentElement('afterend', sendStatus);

  // The three choices, shown at the top of the writing box
  if (!document.getElementById('ff-kinds')) {
    const kinds = document.createElement('div');
    kinds.id = 'ff-kinds';
    kinds.className = 'ff-kinds';
    kinds.setAttribute('role', 'group');
    kinds.setAttribute('aria-label', 'What kind of firefly?');
    Object.keys(FF_KINDS).forEach(key => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ff-kind-btn ff-kind-' + key;
      b.dataset.kind = key;
      b.setAttribute('aria-pressed', 'false');
      const dot = document.createElement('span');
      dot.className = 'ff-dot';
      b.appendChild(dot);
      b.appendChild(document.createTextNode(FF_KINDS[key].label));
      b.addEventListener('click', () => { ffChooseKind(key); input.focus(); });
      kinds.appendChild(b);
    });
    input.insertAdjacentElement('beforebegin', kinds);
  }

  // A small label in the reading box
  const readText = document.getElementById('ff-read-text');
  if (!document.getElementById('ff-read-kind')) {
    const tag = document.createElement('p');
    tag.id = 'ff-read-kind';
    tag.className = 'ff-read-kind';
    readText.insertAdjacentElement('beforebegin', tag);
  }

  // "— Isle Keeper" under the words of a firefly written from the Keeper desk
  if (!document.getElementById('ff-read-from')) {
    const from = document.createElement('p');
    from.id = 'ff-read-from';
    from.className = 'ff-read-from';
    from.hidden = true;
    readText.insertAdjacentElement('afterend', from);
  }

  // A small colour guide under the Write button
  if (!document.getElementById('ff-legend')) {
    const legend = document.createElement('div');
    legend.id = 'ff-legend';
    legend.className = 'ff-legend';
    Object.keys(FF_KINDS).forEach(key => {
      const item = document.createElement('span');
      item.className = 'ff-kind-' + key;
      const dot = document.createElement('i');
      dot.className = 'ff-dot';
      item.appendChild(dot);
      item.appendChild(document.createTextNode(FF_KINDS[key].short));
      legend.appendChild(item);
    });
    status.insertAdjacentElement('afterend', legend);
  }

  openWriteBtn.addEventListener('click', ffOpenWrite);
  cancelBtn.addEventListener('click', ffCloseWrite);
  closeReadBtn.addEventListener('click', ffCloseRead);
  sendBtn.addEventListener('click', ffSend);

  writeModal.addEventListener('click', (e) => { if (e.target === writeModal) ffCloseWrite(); });
  readModal.addEventListener('click', (e) => { if (e.target === readModal) ffCloseRead(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { ffCloseWrite(); ffCloseRead(); }
  });

  input.addEventListener('input', () => {
    counter.textContent = ffCountChars(input.value);
  });
})();