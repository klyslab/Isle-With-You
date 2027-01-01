// Chalkboard feature: opens when the rainbow on the island is clicked.
// Uses showScene() from script.js, so this file must load after script.js.

// ---------- Language (English / 中文) ----------
// The board remembers the visitor's choice. Chinese text is written by you
// in index.html (data-zh="...") and chalkboard-content.js (titleZh, bodyZh, dateZh).
let cbLang = "en";

try {
    const saved = localStorage.getItem("chalkboardLanguage") || localStorage.getItem("guidebookLanguage");
    if (saved === "zh" || saved === "en") cbLang = saved;
} catch (e) { /* storage blocked: just start in English */ }

// Little words that JavaScript itself writes (not found in index.html)
const CB_WORDS = {
    en: { openUpdate: "Open update: ", missing: "Can't find chalkboard-content.js", button: "\u4E2D\u6587", buttonLabel: "Switch to Chinese" },
    zh: { openUpdate: "\u6253\u958B\u6D88\u606F\uFF1A", missing: "\u627E\u4E0D\u5230 chalkboard-content.js", button: "English", buttonLabel: "Switch to English" }
};

// Shows today's date from the visitor's device.
//   English: "Tue" / "17 Nov 2026"      Chinese: "星期二" / "2026年11月17日"
function updateChalkboardDate() {
    const el = document.getElementById("cb-date");
    if (!el) return;

    const now = new Date();
    if (cbLang === "zh") {
        const weekday = now.toLocaleDateString("zh-HK", { weekday: "long" });
        const date = now.getFullYear() + "\u5E74" + (now.getMonth() + 1) + "\u6708" + now.getDate() + "\u65E5";
        el.textContent = weekday + "\n" + date;
        return;
    }

    const weekday = now.toLocaleDateString("en-GB", { weekday: "short" });
    const day = now.getDate();
    const month = now.toLocaleDateString("en-GB", { month: "short" });
    const year = now.getFullYear();

    // weekday on the first line, date on the second (keeps clear of the heading)
    el.textContent = weekday + "\n" + day + " " + month + " " + year;
}

// Turns an update's date into the right language.
// "2026-11-18" (year-month-day) is formatted automatically; any other text is shown as written.
function formatUpdateDate(update) {
    if (cbLang === "zh" && update.dateZh) return update.dateZh;

    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(update.date || "");
    if (!m) return update.date || "";

    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (cbLang === "zh") return y + "\u5E74" + mo + "\u6708" + d + "\u65E5";
    const monthName = new Date(y, mo - 1, d).toLocaleDateString("en-GB", { month: "short" });
    return d + " " + monthName + " " + y;
}

// Picks the Chinese version of a field if there is one, otherwise the English one.
function pickUpdateText(update, key) {
    if (cbLang === "zh") {
        const zh = update[key + "Zh"];
        const parts = Array.isArray(zh) ? zh : [zh];
        // empty ("" or [] or [""]) means "no Chinese yet": fall back to English
        if (parts.some(function (t) { return t !== undefined && t !== null && String(t).trim() !== ""; })) return zh;
    }
    return update[key];
}

// Swaps every element that has data-zh="..." between its English and Chinese text.
function applyChalkboardLanguage() {
    const page = document.getElementById("chalkboard-page");
    if (!page) return;

    page.setAttribute("data-lang", cbLang);
    page.setAttribute("lang", cbLang === "zh" ? "zh-Hant" : "en");

    page.querySelectorAll("[data-zh]").forEach(function (el) {
        // remember the English the first time
        if (!el.hasAttribute("data-en-html")) el.setAttribute("data-en-html", el.innerHTML);
        const zh = el.getAttribute("data-zh");
        // an empty data-zh="" means "no Chinese yet": keep the English
        el.innerHTML = (cbLang === "zh" && zh.trim() !== "") ? zh : el.getAttribute("data-en-html");
    });

    const btn = document.getElementById("cb-lang-button");
    if (btn) {
        btn.textContent = CB_WORDS[cbLang].button;
        btn.setAttribute("aria-label", CB_WORDS[cbLang].buttonLabel);
        btn.setAttribute("data-current", cbLang);
    }

    updateChalkboardDate();
    renderChalkboardUpdates();

    // if a letter is open, refresh it into the new language
    const overlay = document.getElementById("cb-letter-overlay");
    if (overlay && !overlay.hidden && cbOpenIndex !== null) fillChalkboardLetter(cbOpenIndex);
}

function setChalkboardLanguage(lang) {
    cbLang = lang === "zh" ? "zh" : "en";
    try { localStorage.setItem("chalkboardLanguage", cbLang); } catch (e) { /* ignore */ }
    applyChalkboardLanguage();
}

// The little language button (made here, so index.html needs no extra code)
function addChalkboardLanguageButton() {
    const page = document.getElementById("chalkboard-page");
    if (!page || document.getElementById("cb-lang-button")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "cb-lang-button";
    btn.className = "cb-lang";
    btn.addEventListener("click", function () {
        setChalkboardLanguage(cbLang === "zh" ? "en" : "zh");
    });
    page.appendChild(btn);
}

function openChalkboard(event) {
    if (event) event.stopPropagation();

    // Refresh the date every time the board opens (so it is always today)
    updateChalkboardDate();

    // Pick up anything new the Keeper posted
    loadChalkboardUpdates();

    // Never reopen with a letter still showing from last time
    closeChalkboardLetter();

    // On phones the board is wider than the screen: start at the left edge
    const scroller = document.querySelector("#chalkboard-page .cb-scroll");
    if (scroller) scroller.scrollLeft = 0;

    showScene("chalkboard-page");
}

// ---------- Chalk grain filter ----------
// A tiny invisible SVG that the CSS uses as filter: url(#cb-chalk).
// It wobbles the letters slightly and breaks them up like real chalk.
function addChalkFilter() {
    if (document.getElementById("cb-chalk")) return;

    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.setAttribute("aria-hidden", "true");
    svg.style.position = "absolute";

    svg.innerHTML =
        '<filter id="cb-chalk" x="-2%" y="-2%" width="104%" height="104%">' +
            '<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="noise"/>' +
            // wobble the edges a little
            '<feDisplacementMap in="SourceGraphic" in2="noise" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="rough"/>' +
            // grain: knock tiny specks out of the chalk
            '<feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.6 2.55" result="grain"/>' +
            '<feComposite in="rough" in2="grain" operator="in"/>' +
        '</filter>';

    document.body.appendChild(svg);
}

// ---------- Updates list and old-letter pop-up ----------
// The updates come from the Keeper desk (Supabase). chalkboard-content.js is the backup.

let cbLastUpdateButton = null;
let cbOpenIndex = null;   // which update the open letter shows

// The updates shown on the board. They are loaded from the Keeper desk (Supabase).
// The list in chalkboard-content.js is only a backup, used if the Keeper desk can't be reached.
let cbBackupMissing = (typeof CHALKBOARD_UPDATES === "undefined");
let cbUpdates = cbBackupMissing ? [] : CHALKBOARD_UPDATES;
let cbLoadFailed = false;

// One update per line  ->  a list of paragraphs
function cbParagraphs(text) {
    return String(text || "").split(/\r?\n/).map(function (t) { return t.trim(); }).filter(Boolean);
}

async function loadChalkboardUpdates() {
    if (typeof SUPABASE_URL === "undefined" || typeof SUPABASE_KEY === "undefined") return;
    try {
        const url = SUPABASE_URL.replace(/\/+$/, "") +
            "/rest/v1/chalkboard_updates?select=id,posted_on,title_en,title_zh,body_en,body_zh" +
            "&visible=eq.true&order=posted_on.desc,created_at.desc&limit=50";
        const response = await fetch(url, {
            cache: "no-store",
            headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY }
        });
        if (!response.ok) throw new Error("status " + response.status);
        const rows = await response.json();
        if (!Array.isArray(rows)) throw new Error("not a list");

        // Same shape as chalkboard-content.js, so the rest of this file works unchanged.
        // (If an update has no English, the Chinese is shown in both languages.)
        cbUpdates = rows.map(function (row) {
            const bodyEn = cbParagraphs(row.body_en);
            const bodyZh = cbParagraphs(row.body_zh);
            return {
                date: row.posted_on,                       // "2026-11-18" is formatted for the language automatically
                title: row.title_en || row.title_zh || "",
                titleZh: row.title_zh || "",
                body: bodyEn.length ? bodyEn : bodyZh,
                bodyZh: bodyZh
            };
        });
        cbLoadFailed = false;
    } catch (e) {
        console.warn("Chalkboard: could not load updates from the Keeper desk, using the backup list.", e);
        cbLoadFailed = true;
    }
    renderChalkboardUpdates();
    // if a letter is open while the list refreshes, keep it up to date
    const overlay = document.getElementById("cb-letter-overlay");
    if (overlay && !overlay.hidden && cbOpenIndex !== null) {
        if (cbUpdates[cbOpenIndex]) fillChalkboardLetter(cbOpenIndex); else closeChalkboardLetter();
    }
}

function renderChalkboardUpdates() {
    const panel = document.getElementById("cb-updates");
    const list = document.getElementById("cb-updates-list");
    if (!panel || !list) {
        console.warn("Chalkboard: the Updates box is missing from index.html. Please use the latest index.html.");
        return;
    }

    list.textContent = "";

    // chalkboard-content.js was not loaded: say so, instead of failing silently
    if (cbBackupMissing && cbLoadFailed) {
        console.warn("Chalkboard: chalkboard-content.js was not found. Put it in the same folder as index.html.");
        const note = document.createElement("p");
        note.className = "cb-updates-missing";
        note.textContent = CB_WORDS[cbLang].missing;
        list.appendChild(note);
        panel.hidden = false;
        return;
    }

    const updates = cbUpdates;
    panel.hidden = updates.length === 0;   // nothing to show: hide the whole area

    updates.forEach(function (update, index) {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "cb-update";
        const rowTitle = pickUpdateText(update, "title") || "";
        row.setAttribute("aria-label", CB_WORDS[cbLang].openUpdate + rowTitle);

        const date = document.createElement("span");
        date.className = "cb-update-date";
        date.textContent = formatUpdateDate(update);

        const title = document.createElement("span");
        title.className = "cb-update-title";
        title.textContent = rowTitle;

        const icon = document.createElement("span");
        icon.className = "cb-update-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = "\u2709\uFE0E";   // envelope

        row.append(date, title, icon);
        row.addEventListener("click", function () {
            openChalkboardLetter(index, row);
        });
        list.appendChild(row);
    });
}

// Writes one update into the letter (in the current language)
function fillChalkboardLetter(index) {
    const update = cbUpdates[index];
    if (!update) return;

    document.getElementById("cb-letter-date").textContent = formatUpdateDate(update);
    document.getElementById("cb-letter-title").textContent = pickUpdateText(update, "title") || "";

    // Body: an array of paragraphs (or one string). textContent keeps it safe.
    const body = document.getElementById("cb-letter-body");
    body.textContent = "";
    const raw = pickUpdateText(update, "body");
    const paragraphs = Array.isArray(raw) ? raw : [String(raw || "")];
    paragraphs.forEach(function (text) {
        const p = document.createElement("p");
        p.textContent = text;
        body.appendChild(p);
    });
}

function openChalkboardLetter(index, fromButton) {
    if (!cbUpdates[index]) return;
    cbOpenIndex = index;
    fillChalkboardLetter(index);

    const overlay = document.getElementById("cb-letter-overlay");
    cbLastUpdateButton = fromButton || null;
    overlay.hidden = false;

    // restart the unfold animation each time
    const letter = overlay.querySelector(".cb-letter");
    letter.style.animation = "none";
    void letter.offsetWidth;
    letter.style.animation = "";

    overlay.querySelector(".cb-letter-scroll").scrollTop = 0;
    document.getElementById("cb-letter-close").focus({ preventScroll: true });
}

function closeChalkboardLetter() {
    const overlay = document.getElementById("cb-letter-overlay");
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    cbOpenIndex = null;
    if (cbLastUpdateButton) cbLastUpdateButton.focus({ preventScroll: true });
}

const cbCloseButton = document.getElementById("cb-letter-close");
const cbOverlay = document.getElementById("cb-letter-overlay");

if (cbCloseButton) cbCloseButton.addEventListener("click", closeChalkboardLetter);

// Click the dark area around the letter to close it
if (cbOverlay) {
    cbOverlay.addEventListener("click", function (event) {
        if (event.target === this) closeChalkboardLetter();
    });
}

document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeChalkboardLetter();
});

addChalkFilter();
addChalkboardLanguageButton();
applyChalkboardLanguage();   // also writes the date and the updates (the backup list first)
loadChalkboardUpdates();     // then the Keeper desk's updates 