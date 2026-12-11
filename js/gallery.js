/* =========================================================
   gallery.js  (Gallery page only)
   Features: photo lightbox, like buttons with saved likes,
   "Share your photo" dialog with preview / remove / cancel.
   Shared photos are LOCAL PREVIEWS only (no backend), and
   the page tells the visitor so.
   ========================================================= */
(function () {
  "use strict";

  const modal = document.querySelector(".gallery-modal");
  if (!modal) return;

  const LIKES_KEY = "raineGalleryLikes";
  const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
  const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

  // ---------- helpers ----------
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function readLikes() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(LIKES_KEY) || "{}");
      return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    } catch (error) {
      return {};
    }
  }

  function writeLikes(map) {
    try {
      window.localStorage.setItem(LIKES_KEY, JSON.stringify(map));
    } catch (error) {
      // blocked storage: likes still work until the page is closed
    }
  }

  function likesText(n) {
    return n + (n === 1 ? " like" : " likes");
  }

  // ---------- 1. Lightbox (the <dialog> already in the HTML) ----------
  const modalImg = modal.querySelector("img");
  const modalUser = document.getElementById("modal-username");
  const modalCaption = modal.querySelector(".gallery-modal-caption");
  const modalLikes = modal.querySelector(".gallery-modal-likes");
  const modalClose = modal.querySelector(".gallery-modal-close");
  // the heart inside the popup has no class in the HTML, so find it as "the other button"
  const modalHeart = Array.from(modal.querySelectorAll("button")).find(function (b) { return b !== modalClose; });
  const defaultCaption = modalCaption ? modalCaption.textContent : "";

  if (modalClose) modalClose.textContent = "\u00D7"; // fixes the garbled "Ã—" if the file was saved with the wrong encoding

  let currentCard = null; // the customer card shown in the popup (null for featured photos)

  function syncModalLikes() {
    if (!currentCard) return;
    modalLikes.textContent = likesText(currentCard.count());
    if (modalHeart) {
      modalHeart.textContent = currentCard.liked ? "\u2665" : "\u2661";
      modalHeart.setAttribute("aria-pressed", String(currentCard.liked));
    }
  }

  function openModal(src, alt) {
    modalImg.src = src;
    modalImg.alt = alt || "Selected photo";
    modal.showModal();
  }

  if (modalClose) {
    modalClose.addEventListener("click", function () { modal.close(); });
  }
  modal.addEventListener("click", function (event) {
    if (event.target === modal) modal.close(); // click on the dark backdrop
  });
  if (modalHeart) {
    modalHeart.addEventListener("click", function () {
      if (currentCard) currentCard.toggle();
    });
  }

  // make a non-button element behave like a button for keyboard users
  function makeActivatable(node, label, action) {
    node.tabIndex = 0;
    node.setAttribute("role", "button");
    node.setAttribute("aria-label", label);
    node.style.cursor = "pointer";
    node.addEventListener("click", action);
    node.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        action();
      }
    });
  }

  // ---------- 2. Featured photos open the lightbox (no likes on these) ----------
  document.querySelectorAll(".gallery-item").forEach(function (figure) {
    const img = figure.querySelector("img");
    if (!img) return;
    const tag = figure.querySelector(".gallery-overlay span");
    const title = figure.querySelector(".gallery-overlay h3");

    makeActivatable(figure, "View larger photo: " + (img.alt || "gallery photo"), function () {
      currentCard = null;
      modalUser.textContent = title ? title.textContent : "Raine's";
      if (modalCaption) modalCaption.textContent = tag ? tag.textContent : "";
      modalLikes.hidden = true;
      if (modalHeart) modalHeart.hidden = true;
      openModal(img.src, img.alt);
    });
  });

  // ---------- 3. Customer cards: open lightbox + like ----------
  const savedLikes = readLikes();

  // Turns one .customer-card into a working card. Used for the cards in the HTML AND for newly posted ones.
  function setupCard(card, caption) {
    const photo = card.querySelector("img");
    const texts = card.querySelectorAll(".customer-card-info p");
    const likeButton = card.querySelector(".customer-card-info button");
    if (!photo || texts.length < 2 || !likeButton) return;

    const userEl = texts[0];
    const likesEl = texts[1];
    const key = photo.getAttribute("src");
    const canSave = key.indexOf("blob:") !== 0; // uploaded previews are not remembered

    const state = {
      base: parseInt(likesEl.textContent, 10) || 0,
      liked: canSave && savedLikes[key] === true,
      count: function () { return this.base + (this.liked ? 1 : 0); },
      toggle: function () {
        this.liked = !this.liked;
        if (canSave) {
          if (this.liked) savedLikes[key] = true; else delete savedLikes[key];
          writeLikes(savedLikes);
        }
        render();
        syncModalLikes();
      }
    };

    function render() {
      likesEl.textContent = likesText(state.count());
      likeButton.textContent = state.liked ? "\u2665" : "\u2661";
      likeButton.setAttribute("aria-pressed", String(state.liked));
    }

    likeButton.addEventListener("click", function () { state.toggle(); });

    makeActivatable(photo, "View larger photo by " + userEl.textContent.trim(), function () {
      currentCard = state;
      modalUser.textContent = userEl.textContent;
      if (modalCaption) modalCaption.textContent = caption || defaultCaption;
      modalLikes.hidden = false;
      if (modalHeart) modalHeart.hidden = false;
      syncModalLikes();
      openModal(photo.src, photo.alt);
    });

    render();
  }

  document.querySelectorAll(".customer-card").forEach(function (card) { setupCard(card); });

  // ---------- 4. Share your photo ----------
  const shareButton = document.querySelector(".share-moment button");
  const customerGrid = document.querySelector(".customer-gallery .gallery-grid");
  if (!shareButton || !customerGrid) return;

  const shareStatus = el("p", "share-status");
  shareStatus.setAttribute("role", "status");
  shareButton.after(shareStatus);

  // Build the dialog once. Static text only; visitor text is added later with textContent.
  const dialog = el("dialog", "share-dialog");
  dialog.setAttribute("aria-labelledby", "share-title");

  const closeX = el("button", "share-close", "\u00D7");
  closeX.type = "button";
  closeX.setAttribute("aria-label", "Close");

  const title = el("h2", "share-title", "Share your Raine's moment");
  title.id = "share-title";
  const intro = el("p", "share-intro", "Choose a photo, add your name, then post it to this page.");

  const form = el("form", "share-form");
  form.noValidate = true;

  const drop = el("label", "share-drop");
  drop.append(el("span", "share-drop-text", "Choose a photo"), el("span", "share-drop-hint", "JPG, PNG, WEBP or GIF, up to 5 MB"));
  const fileInput = el("input", "share-file");
  fileInput.type = "file";
  fileInput.accept = ALLOWED_TYPES.join(",");
  drop.append(fileInput);

  const preview = el("figure", "share-preview");
  preview.hidden = true;
  const previewImg = el("img");
  previewImg.alt = "Preview of the photo you chose";
  const previewName = el("figcaption", "share-preview-name");
  const removeButton = el("button", "share-remove", "Remove photo");
  removeButton.type = "button";
  preview.append(previewImg, previewName, removeButton);

  const nameLabel = el("label", "", "Your name or @handle");
  const nameInput = el("input");
  nameInput.type = "text";
  nameInput.name = "handle";
  nameInput.maxLength = 21;
  nameInput.autocomplete = "off";
  nameInput.placeholder = "@yourname";
  nameLabel.append(nameInput);

  const captionLabel = el("label", "", "Caption (optional)");
  const captionInput = el("input");
  captionInput.type = "text";
  captionInput.name = "caption";
  captionInput.maxLength = 80;
  captionInput.placeholder = "What was the moment?";
  captionLabel.append(captionInput);

  const errorText = el("p", "share-error");
  errorText.setAttribute("role", "alert");
  const note = el("p", "share-note", "Preview only: your photo is shown on this page but is not uploaded or saved, and it disappears when you refresh.");

  const actions = el("div", "share-actions");
  const cancelButton = el("button", "share-cancel", "Cancel");
  cancelButton.type = "button";
  const postButton = el("button", "share-post", "Post photo");
  postButton.type = "submit";
  actions.append(cancelButton, postButton);

  form.append(drop, preview, nameLabel, captionLabel, errorText, note, actions);
  dialog.append(closeX, title, intro, form);
  document.body.append(dialog);

  let previewUrl = null; // blob: URL of the chosen photo

  function showError(message) {
    errorText.textContent = message;
  }

  function releasePreview() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl); // free the memory the old preview used
      previewUrl = null;
    }
  }

  function clearPhoto() {
    releasePreview();
    fileInput.value = "";
    previewImg.removeAttribute("src");
    preview.hidden = true;
    drop.hidden = false;
  }

  function resetDialog() {
    clearPhoto();
    form.reset();
    showError("");
  }

  // returns an error message, or "" when the file is acceptable
  function checkFile(file) {
    if (!file) return "Please choose a photo first.";
    if (ALLOWED_TYPES.indexOf(file.type) === -1) return "Please choose a JPG, PNG, WEBP or GIF image.";
    if (file.size > MAX_FILE_BYTES) return "That photo is larger than 5 MB. Please choose a smaller one.";
    return "";
  }

  shareButton.addEventListener("click", function () {
    shareStatus.textContent = "";
    dialog.showModal();
  });

  fileInput.addEventListener("change", function () {
    const file = fileInput.files[0];
    if (!file) return;

    const problem = checkFile(file);
    if (problem) {
      clearPhoto();
      showError(problem);
      return;
    }

    releasePreview(); // keep the chosen file in the input, only drop the previous preview
    previewUrl = URL.createObjectURL(file);
    previewImg.src = previewUrl;
    previewName.textContent = file.name;
    preview.hidden = false;
    drop.hidden = true;
    showError("");
  });

  removeButton.addEventListener("click", function () {
    clearPhoto();
    showError("");
    fileInput.focus();
  });

  closeX.addEventListener("click", function () { dialog.close(); });
  cancelButton.addEventListener("click", function () { dialog.close(); });
  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", resetDialog); // runs for Cancel, X, Esc and after posting

  function createCard(src, handle, caption) {
    const card = el("article", "customer-card");
    const img = el("img");
    img.src = src;
    img.alt = (caption || "Photo") + " shared by " + handle + " at Raine's";

    const info = el("div", "customer-card-info");
    const user = el("p", "", handle);
    const likes = el("p", "", "0 likes");
    const heart = el("button", "", "\u2661");
    heart.type = "button";
    heart.setAttribute("aria-label", "Like photo shared by " + handle);

    info.append(user, likes, heart);
    card.append(img, info);
    return card;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    const file = fileInput.files[0];
    const fileProblem = checkFile(file);
    if (fileProblem) {
      showError(fileProblem);
      return;
    }

    const rawHandle = nameInput.value.trim().replace(/^@/, "");
    if (!/^[A-Za-z0-9._]{2,20}$/.test(rawHandle)) {
      showError("Use 2 to 20 letters, numbers, dots or underscores for your name.");
      nameInput.focus();
      return;
    }

    const handle = "@" + rawHandle;
    const caption = captionInput.value.trim();

    // the card keeps using the preview URL, so do not revoke it in resetDialog
    const keepUrl = previewUrl;
    previewUrl = null;

    const card = createCard(keepUrl, handle, caption);
    customerGrid.prepend(card);
    setupCard(card, caption || undefined);

    dialog.close();
    shareStatus.textContent = "Your photo is now showing on this page. Preview only: it is not uploaded or saved, and it disappears when you refresh.";
    card.scrollIntoView({ behavior: "smooth", block: "center" });
  });
})();
