/* Isle with You - Replies Leaves
   Step 4: sending a letter and showing the Letter ID.
   Step 5: picking up a letter and sending a reply.
   Step 6: the Replies Leaves screens (replies you received and replies you sent).
   Needs supabase-config.js to be loaded first. */

const ISLE_MAX_CHARS = 1500;
const ISLE_MAX_STICKERS = 10;

// The website knows stickers by their Giphy code; the database only knows these short names.
const ISLE_STICKER_IDS = {
    "A6rQs1LuEYRsOYGtRU": "heart",
    "ysE3dOXxJdhvK7z6vC": "plant",
    "Pkl4gaW7ZLvLNKl8Hb": "dino",
    "TYIBVkg579oxHUzCFG": "strawberry",
    "lJtzeyJCf9sDB5MhJs": "chill"
};

// The letter being read and replied to right now: { reply_id, until }
let isleCurrent = null;


/* ---------- Talking to Supabase ---------- */

function isleConfigured() {
    return typeof SUPABASE_URL === "string" && SUPABASE_URL.startsWith("https://") &&
           typeof SUPABASE_KEY === "string" && SUPABASE_KEY.length > 20 &&
           !SUPABASE_URL.includes("PASTE") && !SUPABASE_KEY.includes("PASTE");
}

// Calls one of the database functions. Throws an Error whose message is a short code.
async function isleCall(functionName, args) {
    if (!isleConfigured()) {
        throw new Error("not_configured");
    }

    const headers = {
        "Content-Type": "application/json",
        "apikey": SUPABASE_KEY
    };
    // Older Supabase keys are long tokens starting with "eyJ" and are also sent this way.
    if (SUPABASE_KEY.startsWith("eyJ")) {
        headers["Authorization"] = "Bearer " + SUPABASE_KEY;
    }

    let response;
    try {
        response = await fetch(
            SUPABASE_URL.replace(/\/+$/, "") + "/rest/v1/rpc/" + functionName,
            { method: "POST", headers: headers, body: JSON.stringify(args) }
        );
    } catch (e) {
        throw new Error("network");
    }

    let data = null;
    try {
        data = await response.json();
    } catch (e) {}

    if (!response.ok) {
        console.error("Isle: " + functionName + " failed", response.status, data);
        throw new Error((data && data.message) || "server_error");
    }
    return data;
}

function isleFriendlyError(code) {
    switch (code) {
        case "not_configured":
            console.error("Isle: fill in SUPABASE_URL and SUPABASE_KEY in supabase-config.js");
            return "The island's post office isn't connected yet.";
        case "network":
            return "Couldn't reach the island just now. Please try again in a moment.";
        case "slow_down":
            return "Things are moving a little fast. Please come back in a little while ♡";
        case "invalid_body":
            return "This needs between 1 and " + ISLE_MAX_CHARS.toLocaleString() + " characters.";
        case "invalid_stickers":
            return "One of the stickers couldn't be sent. Try removing it and sending again.";
        case "reservation_not_found":
        case "letter_no_longer_available":
            return "This letter has found another reader, or its hour has passed. " +
                   "Please pick up another one from Letter Corner.";
        default:
            return "Something went wrong on the island. Please try again in a moment.";
    }
}


/* ---------- What this browser remembers ---------- */

// The key ring: Letter IDs (to read replies) and Reply IDs (to see replies you sent).
function isleLoadKeyring() {
    try {
        const raw = localStorage.getItem("isleKeyring");
        const ring = raw ? JSON.parse(raw) : null;
        if (ring && Array.isArray(ring.letters) && Array.isArray(ring.replies)) {
            return ring;
        }
    } catch (e) {}
    return { letters: [], replies: [] };
}

// listName is "letters" or "replies". Returns true if the browser really saved it.
function isleRemember(listName, id) {
    try {
        const ring = isleLoadKeyring();
        if (!ring[listName].some(item => item.id === id)) {
            ring[listName].push({ id: id, saved_at: new Date().toISOString() });
        }
        localStorage.setItem("isleKeyring", JSON.stringify(ring));
        return true;
    } catch (e) {
        return false;
    }
}

// A letter picked up but not answered yet, so closing the page doesn't lose it.
function isleLoadPending() {
    try {
        const pending = JSON.parse(localStorage.getItem("islePending"));
        if (pending && pending.reply_id && new Date(pending.until) > new Date()) {
            return pending;
        }
    } catch (e) {}
    return null;
}

function isleSavePending(pending) {
    try {
        localStorage.setItem("islePending", JSON.stringify(pending));
    } catch (e) {}
}

function isleClearPending() {
    try {
        localStorage.removeItem("islePending");
    } catch (e) {}
}


/* ---------- Writing tools: counter, messages, stickers ---------- */

// Counting characters the same way the database does (an emoji counts as one)
function isleCount(text) {
    return Array.from(text).length;
}

function isleUpdateCounter(textareaId, counterId) {
    const box = document.getElementById(textareaId);
    const counter = document.getElementById(counterId);
    if (!box || !counter) return;

    const count = isleCount(box.value.trim());
    counter.textContent = count.toLocaleString() + " / " + ISLE_MAX_CHARS.toLocaleString();
    counter.classList.toggle("too-long", count > ISLE_MAX_CHARS);
}

function isleSetStatus(statusId, message) {
    const status = document.getElementById(statusId);
    if (status) status.textContent = message || "";
}

function isleStickerName(url) {
    for (const code in ISLE_STICKER_IDS) {
        if (url.includes(code)) return ISLE_STICKER_IDS[code];
    }
    return null;
}

function isleStickerUrl(name) {
    for (const code in ISLE_STICKER_IDS) {
        if (ISLE_STICKER_IDS[code] === name) {
            return "https://media.giphy.com/media/" + code + "/giphy.gif";
        }
    }
    return null;
}

function isleToPercent(value, total) {
    const percent = Math.round((value / total) * 1000) / 10;
    return Math.min(100, Math.max(0, percent));
}

// Turns each sticker into { id, x, y } where x and y are percentages of the paper.
function isleCollectStickers(containerId) {
    const box = document.getElementById(containerId);
    const width = box.clientWidth || 1;
    const height = box.clientHeight || 1;
    const found = [];

    box.querySelectorAll(".sticker-wrapper").forEach(wrapper => {
        const image = wrapper.querySelector(".letter-sticker");
        const name = image ? isleStickerName(image.src) : null;
        if (!name) return;

        found.push({
            id: name,
            x: isleToPercent(wrapper.offsetLeft, width),
            y: isleToPercent(wrapper.offsetTop, height)
        });
    });

    return found;
}

// Checks text and stickers. Returns { text, stickers } or null (after showing a gentle message).
function isleCheckWriting(textareaId, stickersId, statusId, emptyMessage) {
    const text = document.getElementById(textareaId).value.trim();
    const count = isleCount(text);

    if (count === 0) {
        isleSetStatus(statusId, emptyMessage);
        return null;
    }
    if (count > ISLE_MAX_CHARS) {
        isleSetStatus(statusId, "That's a little too long. Please keep it under " +
                                ISLE_MAX_CHARS.toLocaleString() + " characters.");
        return null;
    }

    const stickers = isleCollectStickers(stickersId);
    if (stickers.length > ISLE_MAX_STICKERS) {
        isleSetStatus(statusId, "You can add up to " + ISLE_MAX_STICKERS + " stickers.");
        return null;
    }

    return { text: text, stickers: stickers };
}


/* ---------- Copying an ID ---------- */

async function isleCopyId(valueId, buttonId) {
    const idElement = document.getElementById(valueId);
    const button = document.getElementById(buttonId);

    try {
        // Some browsers never answer when the page is opened straight from a file,
        // so give up waiting after a moment and use the manual way instead.
        const waitedTooLong = new Promise((resolve, reject) =>
            setTimeout(() => reject(new Error("clipboard_timeout")), 1500));
        await Promise.race([navigator.clipboard.writeText(idElement.textContent), waitedTooLong]);
        button.textContent = "Copied ♡";
    } catch (e) {
        // Fallback: highlight the ID so it can be copied by hand
        const range = document.createRange();
        range.selectNodeContents(idElement);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.textContent = "Press Ctrl+C to copy";
    }
}


/* ---------- Step 4: sending a letter ---------- */

async function isleSendLetter() {
    const button = document.getElementById("send-letter");
    isleSetStatus("send-status", "");

    const writing = isleCheckWriting("letter-content", "letter-stickers", "send-status",
                                     "Write a little something first ♡");
    if (!writing) return;

    button.disabled = true;
    button.textContent = "Sending...";

    try {
        const result = await isleCall("send_letter", { p_body: writing.text, p_stickers: writing.stickers });
        if (!result || !result.letter_id) {
            throw new Error("server_error");
        }

        const saved = isleRemember("letters", result.letter_id);

        // The letter has left: clear the page for the next one.
        document.getElementById("letter-content").value = "";
        document.getElementById("letter-stickers").innerHTML = "";
        isleUpdateCounter("letter-content", "letter-counter");

        isleShowId("letter", result.letter_id, saved);
    } catch (e) {
        isleSetStatus("send-status", isleFriendlyError(e.message));
    } finally {
        button.disabled = false;
        button.textContent = "Send Letter";
    }
}

// kind is "letter" or "reply": fills in and opens the matching "keep your ID" screen.
function isleShowId(kind, id, savedOnThisDevice) {
    document.getElementById(kind + "-id-value").textContent = id;
    document.getElementById("copy-" + kind + "-id").textContent = "Copy ID";

    let note;
    if (kind === "letter") {
        note = savedOnThisDevice
            ? "This device will remember it for you, but it's still wise to keep a copy."
            : "This browser couldn't save it, so please copy it somewhere safe now.";
    } else {
        note = savedOnThisDevice
            ? "This device will remember it for you."
            : "This browser couldn't save it. Copy it now if you'd like to find your reply later.";
    }
    document.getElementById(kind + "-id-saved").textContent = note;

    showScene(kind + "-sent-page");
}


/* ---------- Step 5: picking up a letter ---------- */

function isleFormatDate(dateText) {
    const parts = String(dateText || "").split("-");
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(date.getTime())) return "a while ago";
    return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function isleFormatTime(isoText) {
    const date = new Date(isoText);
    if (isNaN(date.getTime())) return "a little while";
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

// Shows the picked-up letter. Text is always put in with textContent, never as HTML.
function isleShowPickedLetter(result) {
    const letter = result.letter;

    document.getElementById("pickup-content").textContent = letter.body;
    document.getElementById("pickup-meta").textContent = "Sent on " + isleFormatDate(letter.sent_on);

    const layer = document.getElementById("pickup-stickers");
    layer.innerHTML = "";
    (Array.isArray(letter.stickers) ? letter.stickers : []).forEach(sticker => {
        const url = isleStickerUrl(sticker.id);
        if (!url) return;

        const image = document.createElement("img");
        image.src = url;
        image.alt = "";
        image.className = "read-sticker";
        image.style.left = Number(sticker.x) + "%";
        image.style.top = Number(sticker.y) + "%";
        layer.appendChild(image);
    });

    document.getElementById("pickup-hold").textContent =
        "Saved just for you until " + isleFormatTime(result.reserved_until) +
        ". After that, someone else may find it.";

    showScene("pickup-page");
}

async function isleStartPickUp() {
    const button = document.getElementById("pickup-letter");
    isleSetStatus("pickup-status", "");

    button.disabled = true;
    button.textContent = "Looking...";

    try {
        // Your own letters are never offered back to you (the most recent 50 are sent).
        const mine = isleLoadKeyring().letters.slice(-50).map(item => item.id);
        const pending = isleLoadPending();

        const result = await isleCall("pick_up_letter", {
            p_exclude: mine,
            p_resume: pending ? pending.reply_id : null
        });

        if (!result || !result.letter) {
            isleSetStatus("pickup-status",
                "No letters are drifting by right now. Please check again a little later ♡");
            return;
        }

        isleCurrent = { reply_id: result.reply_id, until: result.reserved_until };
        isleSavePending(isleCurrent);
        isleShowPickedLetter(result);
    } catch (e) {
        isleSetStatus("pickup-status", isleFriendlyError(e.message));
    } finally {
        button.disabled = false;
        button.textContent = "Pick up a letter";
    }
}

function isleStartReply() {
    if (!isleCurrent) {
        isleSetStatus("pickup-status", "Please pick up a letter first.");
        showScene("letter-page");
        return;
    }
    isleSetStatus("reply-status", "");
    showScene("reply-page");
    document.getElementById("reply-content").focus();
}


/* ---------- Step 5: sending a reply ---------- */

async function isleSendReply() {
    const button = document.getElementById("send-reply");
    isleSetStatus("reply-status", "");

    if (!isleCurrent) {
        isleSetStatus("reply-status",
            "This letter is no longer here. Please pick up another one from Letter Corner.");
        return;
    }

    const writing = isleCheckWriting("reply-content", "reply-stickers", "reply-status",
                                     "Write a few words first ♡");
    if (!writing) return;

    button.disabled = true;
    button.textContent = "Sending...";

    try {
        await isleCall("send_reply", {
            p_reply_id: isleCurrent.reply_id,
            p_body: writing.text,
            p_stickers: writing.stickers
        });

        const replyId = isleCurrent.reply_id;
        const saved = isleRemember("replies", replyId);

        isleClearPending();
        isleCurrent = null;

        document.getElementById("reply-content").value = "";
        document.getElementById("reply-stickers").innerHTML = "";
        isleUpdateCounter("reply-content", "reply-counter");

        isleShowId("reply", replyId, saved);
    } catch (e) {
        if (e.message === "reservation_not_found" || e.message === "letter_no_longer_available") {
            // This letter can't be answered any more, so let it go.
            isleClearPending();
            isleCurrent = null;
        }
        isleSetStatus("reply-status", isleFriendlyError(e.message));
    } finally {
        button.disabled = false;
        button.textContent = "Send Reply";
    }
}


/* ---------- Step 6: Replies Leaves ---------- */

let isleIncoming = null;                  // latest "Replies from Someone" list from the server
let isleOutgoing = null;                  // latest "Replies to Someone" list from the server
let isleThreadBackAction = function () {};

function isleNormalizeId(text) {
    return String(text || "").toUpperCase().replace(/[^0-9A-Z]/g, "")
        .replace(/O/g, "0").replace(/[IL]/g, "1");
}

// Returns an ID like K7Q2-9XMD-4WPF, or null if it can't be an ID.
function isleFormatId(text) {
    const clean = isleNormalizeId(text);
    if (!/^[0-9A-HJKMNP-TV-Z]{12}$/.test(clean)) return null;
    return clean.slice(0, 4) + "-" + clean.slice(4, 8) + "-" + clean.slice(8);
}

// An ID the server no longer knows has left the island, so this device lets it go too.
// Only call this after the server answered successfully.
function isleForgetMissing(listName, sentIds, foundIds) {
    try {
        const sent = new Set(sentIds.map(isleNormalizeId));
        const found = new Set(foundIds.map(isleNormalizeId));
        const ring = isleLoadKeyring();
        ring[listName] = ring[listName].filter(item => {
            const key = isleNormalizeId(item.id);
            return !sent.has(key) || found.has(key);
        });
        localStorage.setItem("isleKeyring", JSON.stringify(ring));
    } catch (e) {}
}

function isleFormatDay(isoText) {
    const date = new Date(isoText);
    if (isNaN(date.getTime())) return "a while ago";
    return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function isleFormatDayTime(isoText) {
    const date = new Date(isoText);
    if (isNaN(date.getTime())) return "soon";
    return date.toLocaleDateString(undefined, { day: "numeric", month: "short" }) + ", " +
           date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function isleExcerpt(text, limit) {
    const letters = Array.from(String(text || ""));
    return letters.slice(0, limit).join("") + (letters.length > limit ? "…" : "");
}

// Puts stickers (names and percentages from the server) onto a read-only layer.
function isleRenderStickers(layerId, stickers) {
    const layer = document.getElementById(layerId);
    layer.innerHTML = "";
    (Array.isArray(stickers) ? stickers : []).forEach(sticker => {
        const url = isleStickerUrl(sticker.id);
        if (!url) return;

        const image = document.createElement("img");
        image.src = url;
        image.alt = "";
        image.className = "read-sticker";
        image.style.left = Number(sticker.x) + "%";
        image.style.top = Number(sticker.y) + "%";
        layer.appendChild(image);
    });
}

/* --- the Replies Leaves screen (two leaves) --- */

function isleUpdateStar() {
    const star = document.getElementById("from-star");
    if (star) star.hidden = !(isleIncoming || []).some(item => item.unread);
}

// The Replies leaf on the island already calls this.
async function openRepliesPage() {
    showScene("replies-page");
    isleUpdateStar();
    try {
        await isleLoadIncoming();
    } catch (e) {}
    isleUpdateStar();
}

async function isleLoadIncoming() {
    const ids = isleLoadKeyring().letters.slice(-50).map(item => item.id);
    if (ids.length === 0) {
        isleIncoming = [];
        return isleIncoming;
    }
    const list = await isleCall("get_incoming", { p_letter_ids: ids });
    isleForgetMissing("letters", ids, list.map(item => item.letter_id));
    isleIncoming = list;
    return list;
}

async function isleLoadOutgoing() {
    const ids = isleLoadKeyring().replies.slice(-50).map(item => item.id);
    if (ids.length === 0) {
        isleOutgoing = [];
        return isleOutgoing;
    }
    const list = await isleCall("get_outgoing", { p_reply_ids: ids });
    isleForgetMissing("replies", ids, list.map(item => item.reply_id));
    isleOutgoing = list;
    return list;
}

/* --- Replies from Someone --- */

function isleIncomingStatus(item) {
    if (item.has_reply) {
        const who = item.reply_from === "keeper" ? "the Isle Keeper" : "someone";
        return item.unread
            ? "A reply from " + who + " is waiting for you"
            : "Reply from " + who + ", " + isleFormatDay(item.replied_at);
    }
    if (item.status === "with_keeper") {
        return "With the Isle Keeper. A reply is expected by " + isleFormatDayTime(item.keeper_due_at);
    }
    return "Still drifting, waiting for someone to find it";
}

function isleMakeItem(clickable, unread) {
    const row = document.createElement(clickable ? "button" : "div");
    row.className = "reply-item" + (unread ? " unread" : "");
    if (clickable) row.type = "button";
    return row;
}

function isleAddLine(row, className, text) {
    const line = document.createElement("span");
    line.className = className;
    line.textContent = text;
    row.appendChild(line);
}

function isleRenderIncoming() {
    const list = document.getElementById("incoming-list");
    list.innerHTML = "";

    const items = isleIncoming || [];
    if (items.length === 0) {
        isleAddLine(list, "list-empty",
            "No letters here yet. When you send a letter, it will wait here for its reply.");
        return;
    }

    items.forEach(item => {
        const row = isleMakeItem(item.has_reply, item.unread);

        if (item.unread) {
            const star = document.createElement("span");
            star.className = "item-star";
            star.textContent = "★";
            star.setAttribute("aria-label", "Unread reply");
            row.appendChild(star);
        }

        isleAddLine(row, "item-meta", "Sent " + isleFormatDay(item.sent_at));
        isleAddLine(row, "item-excerpt", "“" + isleExcerpt(item.excerpt, 60) + "”");
        isleAddLine(row, "item-status", isleIncomingStatus(item));

        if (item.has_reply) {
            row.addEventListener("click", () => isleOpenIncoming(item.letter_id));
        }
        list.appendChild(row);
    });
}

async function openIncomingPage() {
    isleSetStatus("incoming-status", "");
    showScene("incoming-page");
    isleRenderIncoming();

    isleSetStatus("incoming-status", "Looking for your letters...");
    try {
        await isleLoadIncoming();
        isleSetStatus("incoming-status", "");
    } catch (e) {
        isleSetStatus("incoming-status", isleFriendlyError(e.message));
    }
    isleRenderIncoming();
    isleUpdateStar();
}

async function isleOpenIncoming(letterId) {
    isleSetStatus("incoming-status", "");
    try {
        const data = await isleCall("open_reply", { p_letter_id: letterId });
        if (!data || !data.found || !data.reply) {
            isleSetStatus("incoming-status", "That reply isn't available any more.");
            return;
        }

        // Reading it removes the star right away.
        (isleIncoming || []).forEach(item => {
            if (isleNormalizeId(item.letter_id) === isleNormalizeId(letterId)) {
                item.unread = false;
                item.delete_on = data.reply.delete_on;
            }
        });
        isleUpdateStar();

        const fromKeeper = data.reply.from === "keeper";
        isleShowThread({
            title: "A reply for you",
            sub: "Replied on " + isleFormatDay(data.reply.replied_at),
            firstLabel: "Your letter",
            first: data.letter,
            firstSign: "With care,\nSomeone on this island",
            secondLabel: fromKeeper ? "Reply from the Isle Keeper" : "Reply from someone on the island",
            second: data.reply,
            secondSign: fromKeeper ? "With care,\nThe Isle Keeper" : "With care,\nSomeone on this island",
            note: data.reply.delete_on
                ? "This letter and its reply will be deleted from the island on " +
                  isleFormatDay(data.reply.delete_on) + ". Keep a copy if you'd like to remember it."
                : "",
            copyLabel: "Copy reply",
            back: function () {
                isleRenderIncoming();
                showScene("incoming-page");
            }
        });
    } catch (e) {
        isleSetStatus("incoming-status", isleFriendlyError(e.message));
    }
}

/* --- Replies to Someone --- */

function isleRenderOutgoing() {
    const list = document.getElementById("outgoing-list");
    list.innerHTML = "";

    const items = isleOutgoing || [];
    if (items.length === 0) {
        isleAddLine(list, "list-empty",
            "No replies yet. When you reply to a letter, it will appear here next to the letter it answers.");
        return;
    }

    items.forEach(item => {
        const row = isleMakeItem(true, false);
        isleAddLine(row, "item-meta", "You replied on " + isleFormatDay(item.replied_at));
        isleAddLine(row, "item-excerpt", "Their letter: “" + isleExcerpt(item.letter_body, 60) + "”");
        isleAddLine(row, "item-status", "Your reply: “" + isleExcerpt(item.reply_body, 60) + "”");

        row.addEventListener("click", () => {
            isleShowThread({
                title: "Your reply",
                sub: "Sent on " + isleFormatDay(item.replied_at),
                firstLabel: "The letter you answered",
                first: { body: item.letter_body, stickers: item.letter_stickers },
                firstSign: "With care,\nSomeone on this island",
                secondLabel: "Your reply",
                second: { body: item.reply_body, stickers: item.reply_stickers },
                secondSign: "With care,\nSomeone on this island",
                note: "Your reply has been delivered. A letter and its reply leave the island 60 days after the writer has read the reply.",
                copyLabel: "Copy my reply",
                back: function () {
                    isleRenderOutgoing();
                    showScene("outgoing-page");
                }
            });
        });
        list.appendChild(row);
    });
}

async function openOutgoingPage() {
    isleSetStatus("outgoing-status", "");
    showScene("outgoing-page");
    isleRenderOutgoing();

    isleSetStatus("outgoing-status", "Looking for your replies...");
    try {
        await isleLoadOutgoing();
        isleSetStatus("outgoing-status", "");
    } catch (e) {
        isleSetStatus("outgoing-status", isleFriendlyError(e.message));
    }
    isleRenderOutgoing();
}

/* --- Reading a letter and its reply together --- */

function isleShowThread(options) {
    document.getElementById("thread-title").textContent = options.title;
    document.getElementById("thread-sub").textContent = options.sub;

    document.getElementById("thread-first-label").textContent = options.firstLabel;
    document.getElementById("thread-first-content").textContent = options.first.body;
    document.getElementById("thread-first-sign").textContent = options.firstSign;
    isleRenderStickers("thread-first-stickers", options.first.stickers);

    document.getElementById("thread-second-label").textContent = options.secondLabel;
    document.getElementById("thread-second-content").textContent = options.second.body;
    document.getElementById("thread-second-sign").textContent = options.secondSign;
    isleRenderStickers("thread-second-stickers", options.second.stickers);

    document.getElementById("thread-note").textContent = options.note;
    document.getElementById("thread-copy").textContent = options.copyLabel;
    isleThreadBackAction = options.back;

    showScene("thread-page");
}

/* --- Adding an ID from another device --- */

// listName is "letters" (Replies from Someone) or "replies" (Replies to Someone)
async function isleAddId(listName) {
    const prefix = listName === "letters" ? "incoming" : "outgoing";
    const input = document.getElementById(prefix + "-add-id");
    const button = document.getElementById(prefix + "-add");
    const statusId = prefix + "-status";
    isleSetStatus(statusId, "");

    const id = isleFormatId(input.value);
    if (!id) {
        isleSetStatus(statusId, "That doesn't look like an ID. It has 12 letters and numbers, like K7Q2-9XMD-4WPF.");
        return;
    }
    if (isleLoadKeyring()[listName].some(item => isleNormalizeId(item.id) === isleNormalizeId(id))) {
        isleSetStatus(statusId, "This device already knows that ID.");
        return;
    }

    button.disabled = true;
    try {
        const found = listName === "letters"
            ? await isleCall("get_incoming", { p_letter_ids: [id] })
            : await isleCall("get_outgoing", { p_reply_ids: [id] });

        if (!found || found.length === 0) {
            isleSetStatus(statusId, "We couldn't find anything with that ID. It may have left the island, " +
                                    "or it may belong in the other list.");
            return;
        }

        isleRemember(listName, id);
        input.value = "";
        if (listName === "letters") {
            await isleLoadIncoming();
            isleRenderIncoming();
            isleUpdateStar();
        } else {
            await isleLoadOutgoing();
            isleRenderOutgoing();
        }
        isleSetStatus(statusId, "Found it ♡");
    } catch (e) {
        isleSetStatus(statusId, isleFriendlyError(e.message));
    } finally {
        button.disabled = false;
    }
}

function isleOnEnter(id, action) {
    const element = document.getElementById(id);
    if (element) {
        element.addEventListener("keydown", event => {
            if (event.key === "Enter") action();
        });
    }
}


/* ---------- Switch everything on ---------- */

// Adds a "0 / 1,500" counter under a writing box and a message area under its button.
function isleAttachWritingTools(textareaId, buttonId, counterId, statusId) {
    const box = document.getElementById(textareaId);
    const button = document.getElementById(buttonId);
    if (!box || !button) return;

    const counter = document.createElement("p");
    counter.id = counterId;
    box.insertAdjacentElement("afterend", counter);

    const status = document.createElement("p");
    status.id = statusId;
    status.setAttribute("role", "status");
    button.insertAdjacentElement("afterend", status);

    box.addEventListener("input", () => isleUpdateCounter(textareaId, counterId));
    isleUpdateCounter(textareaId, counterId);
}

// Connects a button if it exists on the page (so a missing piece never breaks the rest).
function isleOnClick(id, action) {
    const element = document.getElementById(id);
    if (element) element.addEventListener("click", action);
}

(function setUpReplies() {
    isleAttachWritingTools("letter-content", "send-letter", "letter-counter", "send-status");
    isleAttachWritingTools("reply-content", "send-reply", "reply-counter", "reply-status");

    // A message area under the Pick up button in Letter Corner
    const pickup = document.getElementById("pickup-letter");
    if (pickup) {
        const status = document.createElement("p");
        status.id = "pickup-status";
        status.setAttribute("role", "status");
        pickup.insertAdjacentElement("afterend", status);
    }

    isleOnClick("send-letter", isleSendLetter);
    isleOnClick("send-reply", isleSendReply);
    isleOnClick("pickup-letter", isleStartPickUp);
    isleOnClick("start-reply", isleStartReply);
    isleOnClick("copy-letter-id", () => isleCopyId("letter-id-value", "copy-letter-id"));
    isleOnClick("copy-reply-id", () => isleCopyId("reply-id-value", "copy-reply-id"));

    // Step 6: Replies Leaves
    isleOnClick("leaf-from", openIncomingPage);
    isleOnClick("leaf-to", openOutgoingPage);
    isleOnClick("incoming-add", () => isleAddId("letters"));
    isleOnClick("outgoing-add", () => isleAddId("replies"));
    isleOnEnter("incoming-add-id", () => isleAddId("letters"));
    isleOnEnter("outgoing-add-id", () => isleAddId("replies"));
    isleOnClick("thread-copy", () => isleCopyId("thread-second-content", "thread-copy"));
    isleOnClick("thread-back", () => isleThreadBackAction());
})();