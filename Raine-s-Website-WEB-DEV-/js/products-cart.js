(() => {
    "use strict";

    const CART_STORAGE_KEY = "rainesCart";
    const DELIVERY_FEE = 50; // Change this to your actual delivery fee.
    const peso = amount => `₱${Number(amount).toLocaleString("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })}`;

    const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[character]);

    document.addEventListener("DOMContentLoaded", () => {
        const productCards = [...document.querySelectorAll(".product-card")];
        if (!productCards.length) return;

        let cart = loadCart();
        let checkoutMode = false;

        function loadCart() {
            try {
                const saved = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");
                return Array.isArray(saved) ? saved.filter(item =>
                    item && typeof item.name === "string" &&
                    Number.isFinite(Number(item.price)) &&
                    Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0
                ) : [];
            } catch {
                return [];
            }
        }

        function saveCart() {
            localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
        }

        // Read product information from the existing HTML cards.
        productCards.forEach((card, index) => {
            const name = card.querySelector("h4")?.textContent.trim();
            const priceText = card.querySelector("p")?.textContent || "";
            const price = Number(priceText.replace(/[^\d.]/g, ""));
            const image = card.querySelector("img")?.getAttribute("src") || "";

            if (!name || !Number.isFinite(price) || price <= 0) return;

            card.dataset.productId = `product-${index}`;
            card.dataset.productName = name;
            card.dataset.productPrice = String(price);
            card.dataset.productImage = image;

            if (!card.querySelector(".add-to-cart-button")) {
                const addButton = document.createElement("button");
                addButton.type = "button";
                addButton.className = "add-to-cart-button";
                addButton.textContent = "Add to cart";
                addButton.setAttribute("aria-label", `Add ${name} to cart`);
                card.append(addButton);
            }
        });

        // Add a cart shortcut to the menu heading.
        const menuHeader = document.querySelector(".menu-header");
        if (menuHeader && !document.querySelector(".cart-open-button")) {
            const cartButton = document.createElement("button");
            cartButton.type = "button";
            cartButton.className = "cart-open-button";
            cartButton.innerHTML = `♡ Cart <span class="cart-count" aria-live="polite">0</span>`;
            menuHeader.append(cartButton);
        }

        // Cart drawer and checkout form are created here so the original page
        // does not need a large HTML rewrite.
        const cartLayer = document.createElement("div");
        cartLayer.className = "cart-layer";
        cartLayer.innerHTML = `
            <button class="cart-backdrop" type="button" aria-label="Close shopping cart"></button>
            <aside class="cart-drawer" role="dialog" aria-modal="true"
                aria-labelledby="cart-title" aria-hidden="true">
                <div class="cart-heading">
                    <div>
                        <span class="cart-eyebrow">RAINE'S CAKES AND PASTRIES</span>
                        <h2 id="cart-title">Your Cart</h2>
                    </div>
                    <button class="cart-close-button" type="button" aria-label="Close cart">×</button>
                </div>

                <section class="cart-view">
                    <div class="cart-items" aria-live="polite"></div>
                    <div class="cart-empty" hidden>
                        <span class="empty-cart-icon">♡</span>
                        <h3>Your cart is waiting</h3>
                        <p>Add something delicious from our menu.</p>
                        <button class="continue-shopping-button" type="button">Continue shopping</button>
                    </div>
                    <div class="cart-summary">
                        <div class="summary-line"><span>Subtotal</span><strong class="cart-subtotal">₱0.00</strong></div>
                        <div class="summary-line"><span>Delivery</span><strong class="cart-delivery">₱0.00</strong></div>
                        <div class="summary-line summary-total"><span>Total</span><strong class="cart-total">₱0.00</strong></div>
                        <button class="checkout-button" type="button">Proceed to checkout</button>
                        <p class="cart-note">Your order total updates automatically.</p>
                    </div>
                </section>

                <section class="checkout-view" hidden>
                    <button class="back-to-cart-button" type="button">← Back to cart</button>
                    <h3>Checkout details</h3>
                    <p class="checkout-intro">Please provide your details to complete your order.</p>
                    <form class="checkout-form">
                        <label>Full name
                            <input name="customerName" type="text" autocomplete="name" required maxlength="80" placeholder="Enter your name">
                        </label>
                        <label>Contact number
                            <input name="phone" type="tel" autocomplete="tel" required maxlength="20" placeholder="09XX XXX XXXX">
                        </label>
                        <label>Order type
                            <select name="fulfillment" required>
                                <option value="pickup">Store pickup — Free</option>
                                <option value="delivery">Delivery — ₱${DELIVERY_FEE.toFixed(2)}</option>
                            </select>
                        </label>
                        <label class="delivery-address-field" hidden>Delivery address
                            <textarea name="address" rows="3" maxlength="250" placeholder="House number, street, barangay, city"></textarea>
                        </label>
                        <label>Payment method
                            <select name="payment" required>
                                <option value="Cash on pickup/delivery">Cash on pickup/delivery</option>
                                <option value="GCash (manual confirmation)">GCash (manual confirmation)</option>
                            </select>
                        </label>
                        <div class="checkout-order-summary">
                            <h4>Order summary</h4>
                            <div class="checkout-items"></div>
                            <div class="summary-line"><span>Subtotal</span><strong class="checkout-subtotal">₱0.00</strong></div>
                            <div class="summary-line"><span>Delivery</span><strong class="checkout-delivery">₱0.00</strong></div>
                            <div class="summary-line summary-total"><span>Total to pay</span><strong class="checkout-total">₱0.00</strong></div>
                        </div>
                        <button class="place-order-button" type="submit">Place order</button>
                        <p class="checkout-disclaimer">Demo checkout: this page records a confirmation on screen only. It does not process real payments or send orders to a store.</p>
                    </form>
                </section>

                <section class="order-success" hidden aria-live="polite">
                    <span class="success-heart">♡</span>
                    <h3>Thank you for your order!</h3>
                    <p class="success-message"></p>
                    <p class="success-reference"></p>
                    <button class="success-done-button" type="button">Back to products</button>
                </section>
            </aside>`;
        document.body.append(cartLayer);

        const drawer = cartLayer.querySelector(".cart-drawer");
        const cartView = cartLayer.querySelector(".cart-view");
        const checkoutView = cartLayer.querySelector(".checkout-view");
        const successView = cartLayer.querySelector(".order-success");
        const cartItems = cartLayer.querySelector(".cart-items");
        const checkoutItems = cartLayer.querySelector(".checkout-items");
        const fulfillmentSelect = cartLayer.querySelector('[name="fulfillment"]');
        const addressField = cartLayer.querySelector(".delivery-address-field");
        const addressInput = cartLayer.querySelector('[name="address"]');

        function subtotal() {
            return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
        }

        function deliveryCost() {
            return fulfillmentSelect.value === "delivery" ? DELIVERY_FEE : 0;
        }

        function total() {
            return subtotal() + (checkoutMode ? deliveryCost() : 0);
        }

        function updateCount() {
            const count = cart.reduce((sum, item) => sum + item.quantity, 0);
            document.querySelectorAll(".cart-count").forEach(element => {
                element.textContent = count;
            });
        }

        function renderCart() {
            cartItems.innerHTML = "";
            checkoutItems.innerHTML = "";

            cart.forEach(item => {
                const row = document.createElement("article");
                row.className = "cart-item";
                const imageMarkup = item.image
                    ? `<img src="${escapeHTML(item.image)}" alt="">`
                    : `<div class="cart-item-placeholder">♡</div>`;
                row.innerHTML = `
                    ${imageMarkup}
                    <div class="cart-item-details">
                        <h3>${escapeHTML(item.name)}</h3>
                        <p>${peso(item.price)}</p>
                        <div class="quantity-controls">
                            <button type="button" data-action="decrease" data-id="${escapeHTML(item.id)}" aria-label="Decrease ${escapeHTML(item.name)} quantity">−</button>
                            <span>${item.quantity}</span>
                            <button type="button" data-action="increase" data-id="${escapeHTML(item.id)}" aria-label="Increase ${escapeHTML(item.name)} quantity">+</button>
                        </div>
                    </div>
                    <div class="cart-item-end">
                        <strong>${peso(item.price * item.quantity)}</strong>
                        <button class="remove-item-button" type="button" data-action="remove" data-id="${escapeHTML(item.id)}">Remove</button>
                    </div>`;
                cartItems.append(row);

                const summaryRow = document.createElement("div");
                summaryRow.className = "checkout-summary-item";
                summaryRow.innerHTML = `<span>${escapeHTML(item.name)} × ${item.quantity}</span><strong>${peso(item.price * item.quantity)}</strong>`;
                checkoutItems.append(summaryRow);
            });

            const empty = cart.length === 0;
            cartItems.hidden = empty;
            cartLayer.querySelector(".cart-empty").hidden = !empty;
            cartLayer.querySelector(".cart-summary").hidden = empty;
            cartLayer.querySelector(".cart-subtotal").textContent = peso(subtotal());
            cartLayer.querySelector(".cart-delivery").textContent = "Calculated at checkout";
            cartLayer.querySelector(".cart-total").textContent = peso(subtotal());
            cartLayer.querySelector(".checkout-subtotal").textContent = peso(subtotal());
            cartLayer.querySelector(".checkout-delivery").textContent = peso(deliveryCost());
            cartLayer.querySelector(".checkout-total").textContent = peso(total());
            updateCount();
            saveCart();
        }

        function openCart() {
            checkoutMode = false;
            cartView.hidden = false;
            checkoutView.hidden = true;
            successView.hidden = true;
            cartLayer.classList.add("is-open");
            drawer.setAttribute("aria-hidden", "false");
            document.body.classList.add("cart-is-open");
            cartLayer.querySelector(".cart-close-button").focus();
            renderCart();
        }

        function closeCart() {
            cartLayer.classList.remove("is-open");
            drawer.setAttribute("aria-hidden", "true");
            document.body.classList.remove("cart-is-open");
            checkoutMode = false;
        }

        function showCheckout() {
            if (!cart.length) return;
            checkoutMode = true;
            cartView.hidden = true;
            checkoutView.hidden = false;
            successView.hidden = true;
            updateAddressVisibility();
            renderCart();
            cartLayer.querySelector('[name="customerName"]').focus();
        }

        function updateAddressVisibility() {
            const isDelivery = fulfillmentSelect.value === "delivery";
            addressField.hidden = !isDelivery;
            addressInput.required = isDelivery;
        }

        function addToCart(card) {
            const id = card.dataset.productId;
            const existing = cart.find(item => item.id === id);
            if (existing) {
                existing.quantity += 1;
            } else {
                cart.push({
                    id,
                    name: card.dataset.productName,
                    price: Number(card.dataset.productPrice),
                    image: card.dataset.productImage,
                    quantity: 1
                });
            }
            renderCart();
            const button = card.querySelector(".add-to-cart-button");
            if (button) {
                const original = button.textContent;
                button.textContent = "Added ✓";
                window.setTimeout(() => button.textContent = original, 900);
            }
        }

        document.addEventListener("click", event => {
            const addButton = event.target.closest(".add-to-cart-button");
            if (addButton) {
                addToCart(addButton.closest(".product-card"));
                return;
            }

            if (event.target.closest(".cart-open-button") ||
                event.target.closest(".order-now-cta")) {
                openCart();
                return;
            }

            if (event.target.closest(".cart-close-button") ||
                event.target.closest(".cart-backdrop") ||
                event.target.closest(".continue-shopping-button") ||
                event.target.closest(".success-done-button")) {
                closeCart();
                return;
            }

            if (event.target.closest(".checkout-button")) {
                showCheckout();
                return;
            }

            if (event.target.closest(".back-to-cart-button")) {
                checkoutMode = false;
                checkoutView.hidden = true;
                cartView.hidden = false;
                renderCart();
                return;
            }

            const quantityButton = event.target.closest("[data-action]");
            if (quantityButton) {
                const item = cart.find(entry => entry.id === quantityButton.dataset.id);
                if (!item) return;
                if (quantityButton.dataset.action === "increase") item.quantity += 1;
                if (quantityButton.dataset.action === "decrease") item.quantity -= 1;
                if (quantityButton.dataset.action === "remove" || item.quantity <= 0) {
                    cart = cart.filter(entry => entry.id !== item.id);
                }
                renderCart();
            }
        });

        fulfillmentSelect.addEventListener("change", () => {
            updateAddressVisibility();
            renderCart();
        });

        cartLayer.querySelector(".checkout-form").addEventListener("submit", event => {
            event.preventDefault();
            if (!cart.length) return;

            const form = event.currentTarget;
            if (!form.reportValidity()) return;

            const formData = new FormData(form);
            const customerName = String(formData.get("customerName")).trim();
            const reference = `RN-${Date.now().toString().slice(-7)}`;
            const orderTotal = total();

            checkoutView.hidden = true;
            successView.hidden = false;
            cartLayer.querySelector(".success-message").textContent =
                `Thank you, ${customerName}! Your order request has been prepared.`;
            cartLayer.querySelector(".success-reference").textContent =
                `Demo order reference: ${reference} · Total: ${peso(orderTotal)}`;

            cart = [];
            saveCart();
            updateCount();
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && cartLayer.classList.contains("is-open")) {
                closeCart();
            }
        });

        renderCart();
    });
})();