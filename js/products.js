/* 
   products.js  (Products page only)
   Features: search, category filter, product
   details popup, floating "order now" button.
   Cart + checkout live in products-cart.js.*/

(function () {
  "use strict";

  const menuContent = document.querySelector(".menu-content");
  const categories = Array.from(document.querySelectorAll(".product-category"));
  if (!menuContent || categories.length === 0) {
    return; // not the products page (or the markup changed): do nothing
  }

  // ---------- small helpers ----------
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // lowercase + remove accents so "cafe" finds "café"
  function normalize(text) {
    return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  }

  function titleCase(text) {
    return text.toLowerCase().replace(/(^|[\s\/-])([a-z])/g, function (m, sep, ch) {
      return sep + ch.toUpperCase();
    });
  }

  //  1. Read every product from the existing HTML 
  // The HTML stays the single source of truth for names and prices.
  const products = [];

  categories.forEach(function (category) {
    const heading = category.querySelector("h3");
    const description = category.querySelector(".category-description");
    const categoryName = heading ? titleCase(heading.textContent.trim()) : "Menu";

    category.querySelectorAll(".product-card").forEach(function (card) {
      const nameEl = card.querySelector("h4");
      const priceEl = card.querySelector("p");
      const imageEl = card.querySelector("img");
      if (!nameEl) return;

      const name = nameEl.textContent.trim();
      products.push({
        card: card,
        category: category,
        categoryName: categoryName,
        categoryNote: description ? description.textContent.trim() : "",
        name: name,
        priceText: priceEl ? priceEl.textContent.trim() : "",
        imageSrc: imageEl ? imageEl.getAttribute("src") : "",
        imageAlt: imageEl ? imageEl.getAttribute("alt") || name : name,
        searchText: normalize(name + " " + categoryName)
      });
    });
  });

  // 2. Search + category filter toolbar 
  const toolbar = el("form", "product-toolbar");
  toolbar.setAttribute("role", "search");
  toolbar.setAttribute("aria-label", "Search and filter products");
  toolbar.noValidate = true;

  const searchField = el("div", "toolbar-field toolbar-search");
  const searchLabel = el("label", "", "Search the menu");
  searchLabel.htmlFor = "product-search";
  const searchInput = el("input");
  searchInput.type = "search";
  searchInput.id = "product-search";
  searchInput.placeholder = "Try \u201Clatte\u201D, \u201Ccake\u201D or \u201Cpasta\u201D";
  searchInput.autocomplete = "off";
  searchInput.maxLength = 40;
  searchField.append(searchLabel, searchInput);

  const filterField = el("div", "toolbar-field");
  const filterLabel = el("label", "", "Category");
  filterLabel.htmlFor = "product-filter";
  const categorySelect = el("select");
  categorySelect.id = "product-filter";
  const allOption = el("option", "", "All categories");
  allOption.value = "all";
  categorySelect.append(allOption);
  categories.forEach(function (category) {
    const heading = category.querySelector("h3");
    const option = el("option", "", heading ? titleCase(heading.textContent.trim()) : category.id);
    option.value = category.id;
    categorySelect.append(option);
  });
  filterField.append(filterLabel, categorySelect);

  const clearButton = el("button", "toolbar-clear", "Clear");
  clearButton.type = "button";
  clearButton.hidden = true;

  const countText = el("p", "toolbar-count");
  countText.setAttribute("role", "status");
  countText.setAttribute("aria-live", "polite");

  toolbar.append(searchField, filterField, clearButton, countText);

  // put the toolbar between the page heading and the sticky category bar
  const categoryNav = document.querySelector(".category-nav");
  const toolbarAnchor = categoryNav || menuContent;
  toolbarAnchor.parentNode.insertBefore(toolbar, toolbarAnchor);

  // message shown when nothing matches
  const emptyState = el("div", "product-empty");
  emptyState.hidden = true;
  const emptyText = el("p", "product-empty-text");
  const emptyButton = el("button", "product-empty-button", "Show all products");
  emptyButton.type = "button";
  emptyState.append(emptyText, emptyButton);
  menuContent.prepend(emptyState);

  function applyFilters() {
    const query = normalize(searchInput.value);
    const words = query === "" ? [] : query.split(/\s+/);
    const wantedCategory = categorySelect.value;
    let visibleTotal = 0;

    categories.forEach(function (category) {
      const categoryAllowed = wantedCategory === "all" || category.id === wantedCategory;
      let visibleInCategory = 0;

      products.forEach(function (product) {
        if (product.category !== category) return;
        // every typed word must appear in the name or category
        const matches = categoryAllowed && words.every(function (word) {
          return product.searchText.indexOf(word) !== -1;
        });
        product.card.classList.toggle("is-hidden", !matches);
        if (matches) visibleInCategory += 1;
      });

      category.classList.toggle("is-hidden", visibleInCategory === 0);
      visibleTotal += visibleInCategory;
    });

    const isFiltering = query !== "" || wantedCategory !== "all";
    // CSS reveals every matching card (not just the first 3) while filtering
    menuContent.classList.toggle("is-filtering", isFiltering);
    clearButton.hidden = !isFiltering;

    emptyState.hidden = visibleTotal !== 0;
    if (visibleTotal === 0) {
      emptyText.textContent = query !== ""
        ? "No items match \u201C" + searchInput.value.trim() + "\u201D. Try another word or clear the filters."
        : "No items in this category.";
    }

    countText.textContent = isFiltering
      ? "Showing " + visibleTotal + " of " + products.length + " items"
      : products.length + " items on the menu";
  }

  function resetFilters() {
    searchInput.value = "";
    categorySelect.value = "all";
    applyFilters();
  }

  searchInput.addEventListener("input", applyFilters);
  categorySelect.addEventListener("change", applyFilters);
  clearButton.addEventListener("click", function () {
    resetFilters();
    searchInput.focus();
  });
  emptyButton.addEventListener("click", resetFilters);
  toolbar.addEventListener("submit", function (event) {
    event.preventDefault(); // pressing Enter in the search box must not reload the page
  });

  // If someone clicks a sticky category link while that category is filtered out, clear the filter first
  document.querySelectorAll(".category-nav a").forEach(function (link) {
    link.addEventListener("click", function () {
      const target = document.getElementById(link.hash.slice(1));
      if (target && target.classList.contains("is-hidden")) {
        resetFilters();
      }
    });
  });

  applyFilters();

  // 3. Product details popup 
  const dialog = el("dialog", "product-dialog");
  dialog.setAttribute("aria-labelledby", "product-dialog-title");

  const closeButton = el("button", "product-dialog-close", "\u00D7");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Close details");

  const media = el("div", "product-dialog-media");
  const body = el("div", "product-dialog-body");
  const dialogCategory = el("p", "product-dialog-category");
  const dialogTitle = el("h2", "product-dialog-title");
  dialogTitle.id = "product-dialog-title";
  const dialogPrice = el("p", "product-dialog-price");
  const dialogNote = el("p", "product-dialog-note");
  const actions = el("div", "product-dialog-actions");
  const favButton = el("button", "dialog-fav");
  favButton.type = "button";
  const addButton = el("button", "dialog-add", "Add to cart");
  addButton.type = "button";
  const feedback = el("p", "product-dialog-feedback");
  feedback.setAttribute("role", "status");

  actions.append(favButton, addButton);
  body.append(dialogCategory, dialogTitle, dialogPrice, dialogNote, actions, feedback);
  dialog.append(closeButton, media, body);
  document.body.append(dialog);

  let openProduct = null;

  function syncFavoriteLabel() {
    // the real favorite button is created by sidebar-modals.js
    const real = openProduct && openProduct.card.querySelector("[data-favorite-toggle]");
    favButton.hidden = !real;
    if (real) {
      const saved = real.getAttribute("aria-pressed") === "true";
      favButton.textContent = saved ? "\u2665 Saved to favorites" : "\u2661 Add to favorites";
    }
  }

  function openDetails(product) {
    openProduct = product;
    media.replaceChildren();

    if (product.imageSrc) {
      const img = el("img");
      img.src = product.imageSrc;
      img.alt = product.imageAlt;
      media.append(img);
    } else {
      media.append(el("div", "product-dialog-placeholder", "Raine's"));
    }

    dialogCategory.textContent = product.categoryName;
    dialogTitle.textContent = product.name;
    dialogPrice.textContent = product.priceText;
    dialogNote.textContent = product.categoryNote; // existing text from the page, nothing invented
    feedback.textContent = "";

    // the real "Add to cart" button is created by products-cart.js
    addButton.hidden = !product.card.querySelector(".add-to-cart-button");
    syncFavoriteLabel();

    dialog.showModal();
  }

  addButton.addEventListener("click", function () {
    const real = openProduct && openProduct.card.querySelector(".add-to-cart-button");
    if (!real) return;
    real.click(); // reuse the cart's own logic instead of duplicating it
    feedback.textContent = "Added " + openProduct.name + " to your cart.";
  });

  favButton.addEventListener("click", function () {
    const real = openProduct && openProduct.card.querySelector("[data-favorite-toggle]");
    if (!real) return;
    real.click();
    syncFavoriteLabel();
  });

  closeButton.addEventListener("click", function () {
    dialog.close();
  });
  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) dialog.close(); // click on the dark backdrop
  });

  // clicking a card (but not its buttons) opens the popup; Enter/Space works when the card is focused
  products.forEach(function (product) {
    const card = product.card;
    card.tabIndex = 0;
    card.classList.add("is-clickable");
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", product.name + (product.priceText ? ", " + product.priceText : "") + ". Press Enter for details.");

    card.addEventListener("click", function (event) {
      if (event.target.closest("button")) return;
      openDetails(product);
    });
    card.addEventListener("keydown", function (event) {
      if ((event.key === "Enter" || event.key === " ") && event.target === card) {
        event.preventDefault();
        openDetails(product);
      }
    });
  });

  //  4. Floating "order now" button 
  const orderAnchor = document.querySelector(".order-now-anchor");
  const orderButton = document.querySelector(".order-now-cta");
  if (orderAnchor && orderButton && "IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      // when the button's resting place scrolls off screen, let it float at the bottom
      orderButton.classList.toggle("is-floating", !entries[0].isIntersecting);
    }).observe(orderAnchor);
  }
})();
