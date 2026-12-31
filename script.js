function enterIsland() {
    console.log("Entering Island...");

    const pier = document.getElementById("pier");
    const island = document.getElementById("island");

    console.log("Pier:", pier);
    console.log("Island:", island);

    pier.classList.remove("active");
    island.classList.add("active");

    console.log("Island activated!");
}


let isDay = true;

function toggleDayNight() {

    const day_house = document.getElementById("day_house");
    const sky = document.getElementById("sky");
    const island = document.getElementById("island-ground");

    console.log("sunflower clicked!");
    console.log("house element:", day_house);
    console.log("sky element:", sky);
    console.log("island element:", island);

    if (isDay) {

        // Change to Night
        day_house.src = "assets/illustrations/night_house.png";
        sky.src = "assets/backgrounds/night_sky.png";
        island.src = "assets/backgrounds/night_is.png";

        isDay = false;

        console.log("Changed to Night");

    } else {

        // Change to Day
        day_house.src = "assets/illustrations/day_house.png";
        sky.src = "assets/backgrounds/day_sky.png";
        island.src = "assets/backgrounds/day_is.png";

        isDay = true;

        console.log("Changed to Day");

    }
}
  
let isLetter = true;

function toggleLetterMenu() {
    const letterLeaves = 
    document.getElementById("letter_leaves");

    if (isLetter) {
        letterLeaves.src = "assets/illustrations/replies.png";
        letterLeaves.alt = "Replies";
        isLetter = false;
    } else {
        letterLeaves.src = "assets/illustrations/letter.png";
        letterLeaves.alt = "Letter";
        isLetter = true;
    }
}

function openLetters(event) {
    event.stopPropagation();

    const letter = document.getElementById("letter_leaves");
    const replies = document.getElementById("replies_leaves");

    const isOpen = letter.style.display === "block";

    letter.style.display = isOpen ? "none" : "block";
    replies.style.display = isOpen ? "none" : "block";
}
document.addEventListener("click", function(event) {
    const letter = document.getElementById("letter_leaves");
    const replies = document.getElementById("replies_leaves");

    if (
        !event.target.closest("#tree") &&
        !event.target.closest("#letter_leaves") &&
        !event.target.closest("#replies_leaves")
    ) {
        letter.style.display = "none";
        replies.style.display = "none";
    }
});


const stickers = [
    {
        name: "Heart Lovely",
        url: "https://media.giphy.com/media/A6rQs1LuEYRsOYGtRU/giphy.gif"
    },
    {
        name: "Lucky Plant",
        url: "https://media.giphy.com/media/ysE3dOXxJdhvK7z6vC/giphy.gif"
    },
    {
        name: "Rawr Dinosaur",
        url: "https://media.giphy.com/media/Pkl4gaW7ZLvLNKl8Hb/giphy.gif"
    },
    {
        name: "Transparent",
        url: "https://media.giphy.com/media/TYIBVkg579oxHUzCFG/giphy.gif"
    },
    {
        name: "Chill Day",
        url: "https://media.giphy.com/media/lJtzeyJCf9sDB5MhJs/giphy.gif"
    },
    {
        name: "ice cream",
        url: "https://media.giphy.com/media/MPru0TPbixAKECqlwT/giphy.gif"
    }

];

function showScene(sceneId) {
    document.querySelectorAll(".scene").forEach(scene => {
        scene.classList.remove("active");
    });

    document.getElementById(sceneId).classList.add("active");
}

function openLetterPage() {
    showScene("letter-page");
}

function openWritePage() {
    showScene("write-page");
}

function openStickerWall(target) {
    stickerTarget = target || "letter";
    showScene("sticker-page");
}

function closeStickerWall() {
    showScene(stickerTarget === "reply" ? "reply-page" : "write-page");
}

function backToIsland() {
    showScene("island");
}

function addStickerToLetter(stickerUrl) {
    const container = document.getElementById(stickerTarget === "reply" ? "reply-stickers" : "letter-stickers");

    const wrapper = document.createElement("div");
    wrapper.className = "sticker-wrapper";

    const sticker = document.createElement("img");
    sticker.src = stickerUrl;
    sticker.className = "letter-sticker";
    sticker.draggable = false;

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-sticker";
    deleteBtn.textContent = "×";
    deleteBtn.type = "button";

    deleteBtn.addEventListener("pointerdown", function(event) {
    event.stopPropagation();
});

deleteBtn.addEventListener("click", function(event) {
    event.preventDefault();
    event.stopPropagation();
    wrapper.remove();
});

    wrapper.appendChild(sticker);
    wrapper.appendChild(deleteBtn);
    container.appendChild(wrapper);

    const stickerCount = container.children.length - 1;

const column = stickerCount % 3;
const row = Math.floor(stickerCount / 3);

wrapper.style.left = (30 + column * 110) + "px";
wrapper.style.top = (30 + row * 110) + "px";

    showScene(stickerTarget === "reply" ? "reply-page" : "write-page");

    // Dragging
    let startX, startY;
    let originalLeft, originalTop;

    wrapper.addEventListener("pointerdown", function(event) {
        if (event.target === deleteBtn) return;

        event.preventDefault();

        startX = event.clientX;
        startY = event.clientY;

        originalLeft = wrapper.offsetLeft;
        originalTop = wrapper.offsetTop;

        wrapper.setPointerCapture(event.pointerId);
    });

    wrapper.addEventListener("pointermove", function(event) {
        if (!wrapper.hasPointerCapture(event.pointerId)) return;

        wrapper.style.left =
            originalLeft + event.clientX - startX + "px";

        wrapper.style.top =
            originalTop + event.clientY - startY + "px";
    });

    wrapper.addEventListener("pointerup", function(event) {
        if (wrapper.hasPointerCapture(event.pointerId)) {
            wrapper.releasePointerCapture(event.pointerId);
        }
    });
}

function openLetterPreview() {
    const content = document.getElementById("letter-content").value;
    const previewContent = document.getElementById("preview-content");

    previewContent.textContent = content;

    const originalStickers = document.getElementById("letter-stickers");
    const previewStickers = document.getElementById("preview-stickers");

    previewStickers.innerHTML = "";

    originalStickers.querySelectorAll(".sticker-wrapper").forEach(wrapper => {
        const copy = wrapper.cloneNode(true);

        // Remove the delete button from preview
        const deleteBtn = copy.querySelector(".delete-sticker");
        if (deleteBtn) deleteBtn.remove();

        copy.style.pointerEvents = "none";

        previewStickers.appendChild(copy);
    });

    showScene("preview-page");
}

function backToEdit() {
    showScene("write-page");
}

function openGenially(event) {
    event.stopPropagation();
    showScene("genially-page");
}

function openPopup(event) {
    event.stopPropagation();
    const popup = document.getElementById("pop_up-page");
    popup.classList.add("active");
}

function closePopup(event) {
    event.stopPropagation();
    const popup = document.getElementById("pop_up-page");
    popup.classList.remove("active");
}
function openContact() {
    window.open("https://docs.google.com/forms/d/e/1FAIpQLScskbGeey1NYcRV5tHEJruWbn8gY_Di41hMkwP8C93xlmwmhw/viewform?usp=publish-editor");
}

let currentPage = 1;
// How many pages each language has. Change a number when you add or finish a page.
const GUIDEBOOK_PAGES = { en: 9, zh: 8 };
let isTurning = false;
let queuedDirection = null;
let turnTimer = null;

let guidebookLanguage = "en";
try {
    guidebookLanguage = localStorage.getItem("guidebookLanguage") || "en";
} catch (e) {}
let totalPages = GUIDEBOOK_PAGES[guidebookLanguage] || GUIDEBOOK_PAGES.en;

function pagePath(pageNumber) {
    const folder = guidebookLanguage === "zh" ? "assets/information/ZH/" : "assets/information/";
    return folder + "page-" + pageNumber + ".png";
}

function toggleGuidebookLanguage() {
    guidebookLanguage = guidebookLanguage === "en" ? "zh" : "en";
    totalPages = GUIDEBOOK_PAGES[guidebookLanguage];
    if (currentPage > totalPages) currentPage = totalPages;
    try {
        localStorage.setItem("guidebookLanguage", guidebookLanguage);
    } catch (e) {}
    updateGuidebook();
}
function updateGuidebook() {

    const image = document.getElementById("guidebook-image");
    const prevImage = document.getElementById("prev-guidebook-image");
    const nextImage = document.getElementById("next-guidebook-image");

    const pageNumber = document.getElementById("page-number");
    const previousButton = document.getElementById("previous-page");
    const nextButton = document.getElementById("next-page");
    const startButton = document.getElementById("start-exploring");
    const languageButton = document.getElementById("language-toggle");

    image.src = pagePath(currentPage);
    
    if (currentPage > 1) {
    prevImage.src = pagePath(currentPage - 1);
}

if (currentPage < totalPages) {
    nextImage.src = pagePath(currentPage + 1);
}
    prevImage.hidden = currentPage === 1;
    nextImage.hidden = currentPage === totalPages;

    if (currentPage > 1) {
        prevImage.src = pagePath(currentPage - 1);
    }

    if (currentPage < totalPages) {
        nextImage.src = pagePath(currentPage + 1);
    }

    pageNumber.textContent = `${currentPage} / ${totalPages}`;

    previousButton.style.visibility = 
        currentPage === 1 ? "hidden" : "visible";
    nextButton.style.display =
    currentPage === totalPages ? "none" : "";
    
    startButton.hidden = currentPage !== totalPages;
    languageButton.textContent =
    guidebookLanguage === "en" ? "中文" : "English";
    languageButton.dataset.lang = guidebookLanguage;
}

function turnPage(direction) {

    if (isTurning) {
        queuedDirection = direction;
        return;
    }

    if (direction === 1 && currentPage >= totalPages) return;
    if (direction === -1 && currentPage <= 1) return;

    isTurning = true;

    const image = document.getElementById("guidebook-image");

    image.classList.remove("slide-next", "slide-prev");

    void image.offsetWidth;

    image.classList.add(
        direction === 1 ? "slide-next" : "slide-prev"
    );
    turnTimer = setTimeout(() => {

        currentPage += direction;

        updateGuidebook();

        image.classList.remove("slide-next", "slide-prev");
        
    isTurning = false;
        turnTimer = null;

        if (queuedDirection !== null) {

            const nextDirection = queuedDirection;
            queuedDirection = null;

            turnPage(nextDirection);
        }

    }, 350);
}

function nextPage() {
    turnPage(1);
}

function previousPage() {
    turnPage(-1);
}

function openGuidebook(event) {
    event.stopPropagation();

    clearTimeout(turnTimer);

    currentPage = 1;
    isTurning = false;
    queuedDirection = null;
    
    const image = document.getElementById("guidebook-image");
    image.classList.remove("slide-next", "slide-prev");

    showScene("information-page");
    updateGuidebook();
}

const MAGNIFIER_ZOOM = 2.0;     
const MAGNIFIER_SIZE = 150;     
let magnifierOn = false;

function toggleMagnifier() {
    magnifierOn = !magnifierOn;
    document.getElementById("magnifier-toggle").classList.toggle("on", magnifierOn);
    document.getElementById("guidebook-image").classList.toggle("magnify", magnifierOn);
    if (!magnifierOn) hideMagnifier();
}

function hideMagnifier() {
    document.getElementById("magnifier-lens").style.display = "none";
}

function moveMagnifier(event) {
    if (!magnifierOn) return;

    const image = document.getElementById("guidebook-image");
    const lens = document.getElementById("magnifier-lens");
    if (!image.naturalWidth) return;

    const rect = image.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const fit = getComputedStyle(image).objectFit === "cover" ? Math.max : Math.min;
    const scale = fit(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
    const shownW = image.naturalWidth * scale;
    const shownH = image.naturalHeight * scale;
    const offsetX = (rect.width - shownW) / 2;
    const offsetY = (rect.height - shownH) / 2;

    lens.style.width = MAGNIFIER_SIZE + "px";
    lens.style.height = MAGNIFIER_SIZE + "px";
    lens.style.left = (event.clientX - MAGNIFIER_SIZE / 2) + "px";
    lens.style.top = (event.clientY - MAGNIFIER_SIZE / 2) + "px";
    lens.style.backgroundImage = 'url("' + image.src + '")';
    lens.style.backgroundSize = (shownW * MAGNIFIER_ZOOM) + "px " + (shownH * MAGNIFIER_ZOOM) + "px";
    lens.style.backgroundPosition =
        -((x - offsetX) * MAGNIFIER_ZOOM - MAGNIFIER_SIZE / 2) + "px " +
        -((y - offsetY) * MAGNIFIER_ZOOM - MAGNIFIER_SIZE / 2) + "px";
    lens.style.display = "block";
}

const guidebookImageEl = document.getElementById("guidebook-image");
guidebookImageEl.addEventListener("pointermove", moveMagnifier);
guidebookImageEl.addEventListener("pointerdown", moveMagnifier);
guidebookImageEl.addEventListener("pointerleave", hideMagnifier);
