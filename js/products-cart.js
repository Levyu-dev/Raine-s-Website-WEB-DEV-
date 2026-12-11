/* 
   products-cart.js  (Products page only)
   Add to cart, quantity controls, validated checkout form.
   IMPORTANT: there is no backend, so checkout is a DEMO.
   It never sends an order and the page says so.*/
(function () {
  "use strict";

  // settings to confirm with the owner 
  // Do not claim services the bakery does not offer.
  const OFFER_DELIVERY = false;   // set true ONLY if Raine's really delivers
  const DELIVERY_FEE = 0;         // peso amount, only used when OFFER_DELIVERY is true
  const SHOP_PHONE = "+63 960 863 6821";
  const BRANCHES = [
    "Molo - Infante St., Molo, Iloilo City",
    "Jaro - Gate 4 CPU Lopez Jaena St., Brgy. San Isidro, Jaro, Iloilo City"
  ];

  const CART_KEY = "rainesCart";
  const ORDERS_KEY = "raineOrders";   // read by sidebar-modals.js ("My Orders")

  // ---------- helpers ----------
  function readJSON(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (error) {
      return fallback; // blocked or corrupted storage: start fresh instead of crashing
    }
  }

  function writeJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      // storage blocked: the cart still works until the page is closed
    }
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function peso(amount) {
    const n = Number(amount) || 0;
    return "\u20B1" + n.toLocaleString("en-PH", {
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2
    });
  }

  function slug(text) {
    return text.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function init() {
    const cards = Array.from(document.querySelectorAll(".product-card"));
    if (cards.length === 0) return;

    // ---------- cart data ----------
    // Each item: { id, name, price, image, quantity }
    let cart = readJSON(CART_KEY, []);
    if (!Array.isArray(cart)) cart = [];
    cart = cart.filter(function (item) {
      return item && typeof item.id === "string" && typeof item.name === "string" &&
        Number.isFinite(item.price) && Number.isInteger(item.quantity) && item.quantity > 0;
    });

    function saveCart() {
      writeJSON(CART_KEY, cart);
    }

    function subtotal() {
      return cart.reduce(function (sum, item) { return sum + item.price * item.quantity; }, 0);
    }

    function itemCount() {
      return cart.reduce(function (sum, item) { return sum + item.quantity; }, 0);
    }

    // ---------- 1. "Add to cart" button on each card ----------
    cards.forEach(function (card) {
      const nameEl = card.querySelector("h4");
      const priceEl = card.querySelector("p");
      const imgEl = card.querySelector("img");
      if (!nameEl || !priceEl) return;

      const name = nameEl.textContent.trim();
      const price = parseFloat(priceEl.textContent.replace(/[^\d.]/g, ""));
      if (!name || !Number.isFinite(price) || price <= 0) return;

      // data-* attributes keep the info on the card itself
      card.dataset.productId = slug(name);
      card.dataset.productName = name;
      card.dataset.productPrice = String(price);
      card.dataset.productImage = imgEl ? imgEl.getAttribute("src") : "";

      if (!card.querySelector(".add-to-cart-button")) {
        const button = el("button", "add-to-cart-button", "Add to cart");
        button.type = "button";
        button.setAttribute("aria-label", "Add " + name + " to cart");
        card.append(button);
      }
    });

    // ---------- 2. Cart button next to the search bar (falls back to the page heading) ----------
    const buttonHost = document.querySelector(".product-toolbar") || document.querySelector(".menu-header");
    if (buttonHost && !document.querySelector(".cart-open-button")) {
      const cartButton = el("button", "cart-open-button", "View cart ");
      cartButton.type = "button";
      const badge = el("span", "cart-count", "0");
      badge.setAttribute("aria-live", "polite");
      cartButton.append(badge);
      buttonHost.append(cartButton);
    }

    // ---------- 3. Build the drawer (cart + checkout + success screens) ----------
    const layer = el("div", "cart-layer");

    const backdrop = el("button", "cart-backdrop");
    backdrop.type = "button";
    backdrop.setAttribute("aria-label", "Close shopping cart");

    const drawer = el("aside", "cart-drawer");
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-modal", "true");
    drawer.setAttribute("aria-labelledby", "cart-title");
    drawer.setAttribute("aria-hidden", "true");

    // The markup below is fixed text written by us (no user data), so innerHTML is safe here.
    // Anything the visitor or localStorage provides is added later with textContent.
    drawer.innerHTML =
      '<div class="cart-heading">' +
        '<div><span class="cart-eyebrow">RAINE\'S CAKES AND PASTRIES</span><h2 id="cart-title">Your Cart</h2></div>' +
        '<button class="cart-close-button" type="button" aria-label="Close cart">\u00D7</button>' +
      '</div>' +

      '<section class="cart-view">' +
        '<div class="cart-items" aria-live="polite"></div>' +
        '<div class="cart-empty" hidden>' +
          '<h3>Your cart is empty</h3>' +
          '<p>Add something delicious from our menu.</p>' +
          '<button class="continue-shopping-button" type="button">Continue shopping</button>' +
        '</div>' +
        '<div class="cart-summary">' +
          '<div class="summary-line summary-total"><span>Subtotal</span><strong class="cart-subtotal">\u20B10</strong></div>' +
          '<button class="checkout-button" type="button">Proceed to checkout</button>' +
          '<p class="cart-note">Demo checkout only: nothing is sent to the bakery.</p>' +
        '</div>' +
      '</section>' +

      '<section class="checkout-view" hidden>' +
        '<button class="back-to-cart-button" type="button">\u2190 Back to cart</button>' +
        '<h3>Checkout details</h3>' +
        '<p class="checkout-intro">Fill in your details to see how ordering would work.</p>' +
        '<form class="checkout-form" novalidate>' +
          '<label>Full name<input name="customerName" type="text" autocomplete="name" maxlength="60" placeholder="Enter your name"><small class="field-error" role="alert"></small></label>' +
          '<label>Mobile number<input name="phone" type="tel" autocomplete="tel" maxlength="20" placeholder="0912 345 6789"><small class="field-error" role="alert"></small></label>' +
          '<label class="fulfillment-field">Order type<select name="fulfillment"></select></label>' +
          '<label class="pickup-field">Pickup branch<select name="branch"></select><small class="field-error" role="alert"></small></label>' +
          '<label class="delivery-address-field" hidden>Delivery address<textarea name="address" rows="3" maxlength="250" placeholder="House number, street, barangay, city"></textarea><small class="field-error" role="alert"></small></label>' +
          '<label>Notes (optional)<textarea name="notes" rows="2" maxlength="200" placeholder="Allergies, cake message, etc."></textarea></label>' +
          '<div class="checkout-order-summary">' +
            '<h4>Order summary</h4>' +
            '<div class="checkout-items"></div>' +
            '<div class="summary-line"><span>Subtotal</span><strong class="checkout-subtotal">\u20B10</strong></div>' +
            '<div class="summary-line delivery-line" hidden><span>Delivery</span><strong class="checkout-delivery">\u20B10</strong></div>' +
            '<div class="summary-line summary-total"><span>Total</span><strong class="checkout-total">\u20B10</strong></div>' +
          '</div>' +
          '<button class="place-order-button" type="submit">Place demo order</button>' +
          '<p class="checkout-disclaimer">Demo checkout: this page only shows a confirmation on screen. It does not take payment or send your order to Raine\'s.</p>' +
        '</form>' +
      '</section>' +

      '<section class="order-success" hidden aria-live="polite">' +
        '<h3>Demo order complete</h3>' +
        '<p class="success-message"></p>' +
        '<p class="success-reference"></p>' +
        '<p class="success-warning"></p>' +
        '<button class="success-done-button" type="button">Back to products</button>' +
      '</section>';

    layer.append(backdrop, drawer);
    document.body.append(layer);

    const cartView = drawer.querySelector(".cart-view");
    const checkoutView = drawer.querySelector(".checkout-view");
    const successView = drawer.querySelector(".order-success");
    const cartItemsBox = drawer.querySelector(".cart-items");
    const checkoutItemsBox = drawer.querySelector(".checkout-items");
    const form = drawer.querySelector(".checkout-form");
    const fulfillmentSelect = form.elements.fulfillment;
    const branchSelect = form.elements.branch;
    const addressLabel = drawer.querySelector(".delivery-address-field");
    const deliveryLine = drawer.querySelector(".delivery-line");

    // fill the dropdowns from the settings at the top of this file
    function addOption(select, value, label) {
      const option = el("option", "", label);
      option.value = value;
      select.append(option);
    }
    addOption(fulfillmentSelect, "pickup", "Store pickup \u2013 Free");
    if (OFFER_DELIVERY) {
      addOption(fulfillmentSelect, "delivery", "Delivery \u2013 " + peso(DELIVERY_FEE));
    } else {
      drawer.querySelector(".fulfillment-field").hidden = true; // only one choice, so hide the question
    }
    addOption(branchSelect, "", "Select a branch");
    BRANCHES.forEach(function (branch) { addOption(branchSelect, branch, branch); });

    function isDelivery() {
      return OFFER_DELIVERY && fulfillmentSelect.value === "delivery";
    }

    function deliveryCost() {
      return isDelivery() ? DELIVERY_FEE : 0;
    }

    // ---------- 4. Draw the cart ----------
    function updateCounters() {
      const count = itemCount();
      document.querySelectorAll(".cart-count").forEach(function (badge) {
        badge.textContent = String(count);
      });
      const orderNow = document.querySelector(".order-now-cta");
      if (orderNow) {
        orderNow.textContent = count > 0 ? "order now! (" + count + ")" : "order now!";
      }
    }

    function makeQtyButton(symbol, action, item, label) {
      const button = el("button", "", symbol);
      button.type = "button";
      button.dataset.action = action;
      button.dataset.id = item.id;
      button.setAttribute("aria-label", label + " " + item.name);
      return button;
    }

    function renderCart() {
      cartItemsBox.replaceChildren();
      checkoutItemsBox.replaceChildren();

      cart.forEach(function (item) {
        const row = el("article", "cart-item");

        // only trust image paths that point to our own assets folder
        if (typeof item.image === "string" && item.image.indexOf("../assets/") === 0) {
          const img = el("img");
          img.src = item.image;
          img.alt = "";
          row.append(img);
        } else {
          row.append(el("div", "cart-item-placeholder", "R"));
        }

        const details = el("div", "cart-item-details");
        details.append(el("h3", "", item.name), el("p", "", peso(item.price)));
        const controls = el("div", "quantity-controls");
        controls.append(
          makeQtyButton("\u2212", "decrease", item, "Decrease quantity of"),
          el("span", "", String(item.quantity)),
          makeQtyButton("+", "increase", item, "Increase quantity of")
        );
        details.append(controls);

        const end = el("div", "cart-item-end");
        end.append(el("strong", "", peso(item.price * item.quantity)));
        const removeButton = el("button", "remove-item-button", "Remove");
        removeButton.type = "button";
        removeButton.dataset.action = "remove";
        removeButton.dataset.id = item.id;
        removeButton.setAttribute("aria-label", "Remove " + item.name + " from cart");
        end.append(removeButton);

        row.append(details, end);
        cartItemsBox.append(row);

        const line = el("div", "checkout-summary-item");
        line.append(el("span", "", item.name + " \u00D7 " + item.quantity), el("strong", "", peso(item.price * item.quantity)));
        checkoutItemsBox.append(line);
      });

      const empty = cart.length === 0;
      cartItemsBox.hidden = empty;
      drawer.querySelector(".cart-empty").hidden = !empty;
      drawer.querySelector(".cart-summary").hidden = empty;

      drawer.querySelector(".cart-subtotal").textContent = peso(subtotal());
      drawer.querySelector(".checkout-subtotal").textContent = peso(subtotal());
      drawer.querySelector(".checkout-delivery").textContent = peso(deliveryCost());
      drawer.querySelector(".checkout-total").textContent = peso(subtotal() + deliveryCost());
      deliveryLine.hidden = !isDelivery();
      addressLabel.hidden = !isDelivery();
      drawer.querySelector(".pickup-field").hidden = isDelivery();
      updateCounters();
    }

    function commit() {
      saveCart();
      renderCart();
    }

    // ---------- 5. Open / close with focus handling ----------
    let lastFocused = null;

    function showView(name) {
      cartView.hidden = name !== "cart";
      checkoutView.hidden = name !== "checkout";
      successView.hidden = name !== "success";
    }

    function openCart() {
      lastFocused = document.activeElement;
      showView("cart");
      renderCart();
      layer.classList.add("is-open");
      drawer.setAttribute("aria-hidden", "false");
      document.body.classList.add("cart-is-open");
      drawer.querySelector(".cart-close-button").focus();
    }

    function closeCart() {
      layer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
      document.body.classList.remove("cart-is-open");
      if (lastFocused && lastFocused.isConnected) lastFocused.focus();
    }

    function isOpen() {
      return layer.classList.contains("is-open");
    }

    // ---------- 6. Add to cart ----------
    function addToCart(card) {
      const id = card.dataset.productId;
      const existing = cart.find(function (item) { return item.id === id; });
      if (existing) {
        existing.quantity += 1;
      } else {
        cart.push({
          id: id,
          name: card.dataset.productName,
          price: Number(card.dataset.productPrice),
          image: card.dataset.productImage,
          quantity: 1
        });
      }
      commit();

      const button = card.querySelector(".add-to-cart-button");
      if (button) {
        button.textContent = "Added \u2713";
        window.setTimeout(function () { button.textContent = "Add to cart"; }, 900);
      }
    }

    // One click listener for the whole page (event delegation)
    document.addEventListener("click", function (event) {
      const addButton = event.target.closest(".add-to-cart-button");
      if (addButton) {
        addToCart(addButton.closest(".product-card"));
        return;
      }

      if (event.target.closest(".cart-open-button") || event.target.closest(".order-now-cta")) {
        openCart();
        return;
      }

      if (event.target.closest(".cart-close-button") || event.target.closest(".cart-backdrop") ||
          event.target.closest(".continue-shopping-button") || event.target.closest(".success-done-button")) {
        closeCart();
        return;
      }

      if (event.target.closest(".checkout-button")) {
        if (cart.length === 0) return;
        showView("checkout");
        renderCart();
        clearErrors();
        form.elements.customerName.focus();
        return;
      }

      if (event.target.closest(".back-to-cart-button")) {
        showView("cart");
        return;
      }

      const control = event.target.closest(".cart-drawer [data-action]");
      if (control) {
        const item = cart.find(function (entry) { return entry.id === control.dataset.id; });
        if (!item) return;
        if (control.dataset.action === "increase") item.quantity += 1;
        if (control.dataset.action === "decrease") item.quantity -= 1;
        if (control.dataset.action === "remove" || item.quantity <= 0) {
          cart = cart.filter(function (entry) { return entry.id !== item.id; });
        }
        commit();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (!isOpen()) return;

      if (event.key === "Escape") {
        closeCart();
        return;
      }

      // keep Tab inside the open drawer
      if (event.key === "Tab") {
        const focusable = Array.from(drawer.querySelectorAll("button, input, select, textarea"))
          .filter(function (node) { return node.getClientRects().length > 0 && !node.disabled; });
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    fulfillmentSelect.addEventListener("change", renderCart);

    // ---------- 7. Checkout validation ----------
    function fieldError(field) {
      return field.closest("label").querySelector(".field-error");
    }

    function setError(field, message) {
      const box = fieldError(field);
      if (box) box.textContent = message;
      field.setAttribute("aria-invalid", message ? "true" : "false");
      return message === "";
    }

    function clearErrors() {
      Array.from(form.elements).forEach(function (field) {
        if (field.name) setError(field, "");
      });
    }

    function validateCheckout() {
      const name = form.elements.customerName.value.trim();
      const phone = form.elements.phone.value.replace(/[\s()-]/g, "");
      const results = [];

      // letters (including accents), spaces, dots, apostrophes and hyphens; 2-60 characters
      const nameOk = /^[\p{L}][\p{L} .'-]{1,59}$/u.test(name);
      results.push(setError(form.elements.customerName, nameOk ? "" : "Please enter your full name (letters only)."));

      // Philippine mobile: 09XXXXXXXXX, +639XXXXXXXXX or 639XXXXXXXXX
      const phoneOk = /^(09\d{9}|\+?639\d{9})$/.test(phone);
      results.push(setError(form.elements.phone, phoneOk ? "" : "Enter a valid mobile number, e.g. 0912 345 6789."));

      if (isDelivery()) {
        const address = form.elements.address.value.trim();
        results.push(setError(form.elements.address, address.length >= 10 ? "" : "Please enter your full delivery address."));
        setError(form.elements.branch, "");
      } else {
        results.push(setError(form.elements.branch, branchSelect.value !== "" ? "" : "Please choose a pickup branch."));
        setError(form.elements.address, "");
      }

      const firstBad = results.indexOf(false);
      if (firstBad !== -1) {
        const order = [form.elements.customerName, form.elements.phone, isDelivery() ? form.elements.address : branchSelect];
        order[firstBad].focus();
      }
      return results.every(Boolean);
    }

    // clear an error as soon as the visitor starts fixing it
    form.addEventListener("input", function (event) {
      if (event.target.name) setError(event.target, "");
    });
    form.addEventListener("change", function (event) {
      if (event.target.name) setError(event.target, "");
    });

    // ---------- 8. Place the DEMO order ----------
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (cart.length === 0) return;
      if (!validateCheckout()) return;

      const customerName = form.elements.customerName.value.trim();
      const reference = "DEMO-" + Date.now().toString().slice(-6);
      const total = subtotal() + deliveryCost();

      // keep the last 10 demo orders so the sidebar's "My Orders" can show them
      const orders = readJSON(ORDERS_KEY, []);
      const list = Array.isArray(orders) ? orders : [];
      list.unshift({
        reference: reference,
        date: new Date().toISOString(),
        items: cart.map(function (item) {
          return { name: item.name, price: item.price, quantity: item.quantity };
        }),
        total: total,
        branch: isDelivery() ? "" : branchSelect.value
      });
      writeJSON(ORDERS_KEY, list.slice(0, 10));

      successView.querySelector(".success-message").textContent =
        "Thank you, " + customerName + "! Here is your order summary.";
      successView.querySelector(".success-reference").textContent =
        "Reference: " + reference + " \u00B7 Total: " + peso(total);
      successView.querySelector(".success-warning").textContent =
        "This is a demonstration: your order was NOT sent to Raine's. To really order, call " + SHOP_PHONE + " or message us on Facebook.";

      showView("success");
      cart = [];
      form.reset();
      clearErrors();
      commit();
    });

    renderCart();
  }

  // the script is loaded with "defer", but this keeps it safe if that is ever removed
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
