(() => {
    const sidebar = document.querySelector(".sidebar");
    if (!sidebar) {
        return;
    }

    const storageKeys = {
        profile: "raineProfile",
        address: "raineDeliveryAddress",
        favorites: "raineFavoriteProducts",
        settings: "raineSettings",
        orders: "raineOrders"
    };
    const defaultSettings = {
        keepSidebarCollapsed: false,
        emailNews: false,
        orderUpdates: true,
        largerText: false,
        reduceMotion: false
    };
    const views = {
        profile: "My Profile",
        favorites: "My Favorite Products",
        orders: "My Orders",
        branches: "Our Branches",
        settings: "Settings",
        help: "Help & Support",
        logout: "Log Out"
    };
    const sidebarViews = {
        "my profile": "profile",
        favorites: "favorites",
        "my orders": "orders",
        "our branches": "branches",
        settings: "settings",
        "help & support": "help",
        "log out": "logout"
    };
    const emptyProfile = { fullName: "", username: "", email: "", phone: "" };
    const emptyAddress = {
        street: "",
        barangay: "",
        city: "",
        province: "",
        postalCode: ""
    };
    let activeView = "";
    let previousFocus = null;
    let closeTimer = 0;
    let toastTimer = 0;

    const overlay = document.createElement("div");
    overlay.className = "account-modal-backdrop";
    overlay.hidden = true;

    const modal = document.createElement("section");
    modal.className = "account-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "account-modal-title");
    modal.setAttribute("tabindex", "-1");

    const modalHeader = document.createElement("header");
    modalHeader.className = "account-modal-header";
    const heading = document.createElement("h2");
    heading.className = "account-modal-title";
    heading.id = "account-modal-title";
    const closeButton = document.createElement("button");
    closeButton.className = "account-modal-close";
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Close window");
    closeButton.textContent = "×";
    modalHeader.append(heading, closeButton);

    const content = document.createElement("div");
    content.className = "account-modal-content";
    modal.append(modalHeader, content);
    overlay.append(modal);
    document.body.append(overlay);

    const toast = document.createElement("div");
    toast.className = "account-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.append(toast);

    function showNotice(message) {
        toast.textContent = message;
        toast.classList.add("is-visible");
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 4200);
    }

    function readStorage(key, fallback, isValid) {
        try {
            const rawValue = window.localStorage.getItem(key);
            if (rawValue === null) {
                return fallback;
            }
            const parsed = JSON.parse(rawValue);
            return isValid(parsed) ? parsed : fallback;
        } catch (error) {
            console.error(`Unable to read ${key} from localStorage.`, error);
            showNotice("Saved information could not be read from this browser.");
            return fallback;
        }
    }

    function writeStorage(key, value) {
        try {
            window.localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error(`Unable to save ${key} to localStorage.`, error);
            showNotice("Your changes could not be saved in this browser.");
            return false;
        }
    }

    function readProfile() {
        const profile = readStorage(storageKeys.profile, emptyProfile, value =>
            value && typeof value === "object" && !Array.isArray(value));
        return {
            fullName: typeof profile.fullName === "string" ? profile.fullName : "",
            username: typeof profile.username === "string" ? profile.username : "",
            email: typeof profile.email === "string" ? profile.email : "",
            phone: typeof profile.phone === "string" ? profile.phone : ""
        };
    }

    function readAddress() {
        const address = readStorage(storageKeys.address, emptyAddress, value =>
            value && typeof value === "object" && !Array.isArray(value));
        return Object.keys(emptyAddress).reduce((result, key) => {
            result[key] = typeof address[key] === "string" ? address[key] : "";
            return result;
        }, {});
    }

    function readFavorites() {
        return readStorage(storageKeys.favorites, [], value =>
            Array.isArray(value) && value.every(item =>
                item && typeof item.id === "string" && typeof item.name === "string"));
    }

    function readOrders() {
        return readStorage(storageKeys.orders, [], value =>
            Array.isArray(value) && value.every(order =>
                order && typeof order.reference === "string" && Array.isArray(order.items)));
    }

    function readSettings() {
        const saved = readStorage(storageKeys.settings, {}, value =>
            value && typeof value === "object" && !Array.isArray(value));
        const settings = { ...defaultSettings };
        Object.keys(settings).forEach(key => {
            if (typeof saved[key] === "boolean") {
                settings[key] = saved[key];
            }
        });
        return settings;
    }

    function node(tagName, className, text) {
        const item = document.createElement(tagName);
        if (className) {
            item.className = className;
        }
        if (text !== undefined) {
            item.textContent = text;
        }
        return item;
    }

    function makeButton(text, className, onClick) {
        const button = node("button", className, text);
        button.type = "button";
        button.addEventListener("click", onClick);
        return button;
    }

    function getProductId(name) {
        return name.trim().toLocaleLowerCase().replace(/\s+/g, "-");
    }

    function syncProductButtons() {
        const savedIds = new Set(readFavorites().map(product => product.id));
        document.querySelectorAll(".product-card").forEach(card => {
            const name = card.querySelector("h4");
            const button = card.querySelector("[data-favorite-toggle]");
            if (!name || !button) {
                return;
            }
            const isFavorite = savedIds.has(getProductId(name.textContent));
            button.setAttribute("aria-pressed", String(isFavorite));
            button.setAttribute("aria-label", `${isFavorite ? "Remove" : "Add"} ${name.textContent.trim()} ${isFavorite ? "from" : "to"} favorites`);
            button.textContent = isFavorite ? "♥ Favorited" : "♡ Add to favorites";
        });
    }

    function addProductFavoriteButtons() {
        document.querySelectorAll(".product-card").forEach(card => {
            if (card.querySelector("[data-favorite-toggle]")) {
                return;
            }
            const name = card.querySelector("h4");
            if (!name) {
                return;
            }
            const button = node("button", "product-favorite-toggle", "♡ Add to favorites");
            button.type = "button";
            button.dataset.favoriteToggle = "true";
            button.setAttribute("aria-pressed", "false");
            button.setAttribute("aria-label", `Add ${name.textContent.trim()} to favorites`);
            card.append(button);
        });
        syncProductButtons();
    }

    function toggleFavorite(card) {
        const name = card.querySelector("h4");
        if (!name) {
            return;
        }
        const productName = name.textContent.trim();
        const id = getProductId(productName);
        const favorites = readFavorites();
        const existingIndex = favorites.findIndex(product => product.id === id);
        if (existingIndex >= 0) {
            favorites.splice(existingIndex, 1);
        } else {
            const image = card.querySelector("img");
            const price = card.querySelector("p");
            favorites.push({
                id,
                name: productName,
                price: price ? price.textContent.trim() : "",
                image: image ? image.getAttribute("src") : ""
            });
        }

        if (writeStorage(storageKeys.favorites, favorites)) {
            syncProductButtons();
            if (activeView === "favorites") {
                renderFavorites();
            }
            showNotice(existingIndex >= 0 ? "Removed from your favorites." : "Added to your favorites.");
        }
    }

    function renderFavorites() {
        content.replaceChildren();
        const favorites = readFavorites();
        if (favorites.length === 0) {
            content.append(node("p", "account-empty-state", "You haven't saved any favorites yet. Explore the Products page and tap “Add to favorites” to keep a treat close at hand."));
            return;
        }

        const list = node("div", "favorite-list");
        favorites.forEach(product => {
            const card = node("article", "favorite-item");
            const imagePath = typeof product.image === "string" &&
                /^(?:\.\.\/)?assets\/productsss\//.test(product.image);
            if (imagePath) {
                const image = node("img", "favorite-item-image");
                image.src = product.image;
                image.alt = product.name;
                image.loading = "lazy";
                card.append(image);
            } else {
                card.append(node("div", "favorite-item-placeholder", "Raine's"));
            }

            const details = node("div", "favorite-item-details");
            details.append(node("h3", "", product.name));
            if (typeof product.price === "string" && product.price) {
                details.append(node("p", "favorite-item-price", product.price));
            }
            const removeButton = makeButton("Remove", "account-button account-button-secondary", () => {
                const updated = readFavorites().filter(item => item.id !== product.id);
                if (writeStorage(storageKeys.favorites, updated)) {
                    renderFavorites();
                    syncProductButtons();
                    showNotice("Removed from your favorites.");
                }
            });
            details.append(removeButton);
            card.append(details);
            list.append(card);
        });
        content.append(list);
    }

    function initials(name) {
        const words = name.trim().split(/\s+/).filter(Boolean);
        return words.length
            ? words.slice(0, 2).map(word => word.charAt(0).toUpperCase()).join("")
            : "RC";
    }

    function renderProfile(mode) {
        content.replaceChildren();
        const profile = readProfile();
        const address = readAddress();

        if (mode === "view") {
            const profileView = node("div", "profile-view");
            const header = node("section", "profile-header");
            const avatar = node("div", "account-avatar", initials(profile.fullName));
            avatar.setAttribute("aria-label", "Profile avatar");
            const heading = node("div", "profile-heading");
            heading.append(
                node("h3", "", profile.fullName || "Your profile"),
                node("p", "profile-username", profile.username ? `@${profile.username}` : "Username not added"),
                node("p", "profile-email", profile.email || "Email not added")
            );
            header.append(avatar, heading);
            profileView.append(header);

            const contactCard = node("section", "profile-card");
            contactCard.append(node("h3", "", "Contact number"));
            contactCard.append(node("p", "profile-card-value", profile.phone || "Not provided"));
            contactCard.append(makeButton("Edit Profile", "account-button account-button-primary", () => renderProfile("edit-profile")));
            profileView.append(contactCard);

            const addressCard = node("section", "profile-card");
            const addressHeader = node("div", "profile-card-header");
            addressHeader.append(node("h3", "", "Default delivery address"));
            addressHeader.append(makeButton(
                Object.values(address).some(value => value.trim()) ? "Edit Address" : "Add Address",
                "account-button account-button-secondary",
                () => renderProfile("edit-address")
            ));
            addressCard.append(addressHeader);
            if (Object.values(address).some(value => value.trim())) {
                addressCard.append(node("p", "profile-address-lines", [
                    address.street,
                    `Barangay ${address.barangay}, ${address.city}, ${address.province} ${address.postalCode}`
                ].filter(Boolean).join("\n")));
            } else {
                addressCard.append(node("p", "profile-address-empty", "No delivery address added. This is optional."));
            }
            profileView.append(addressCard);
            content.append(profileView);
            return;
        }

        const form = node("form", "account-form");
        if (mode === "edit-profile") {
            const fields = [
                ["fullName", "Full name", "text", "name"],
                ["username", "Username", "text", "username"],
                ["email", "Email address", "email", "email"],
                ["phone", "Contact number", "tel", "tel"]
            ];
            fields.forEach(([key, labelText, type, autocomplete]) => {
                const field = node("div", "account-field");
                const id = `profile-${key}`;
                const label = node("label", "", labelText);
                label.htmlFor = id;
                const input = node("input");
                input.id = id;
                input.name = key;
                input.type = type;
                input.autocomplete = autocomplete;
                input.required = key !== "phone";
                input.value = profile[key];
                field.append(label, input);
                form.append(field);
            });
        } else {
            const addressFields = [
                ["street", "House or unit number and street", "address-line1", "text"],
                ["barangay", "Barangay", "address-level3", "text"],
                ["city", "City or municipality", "address-level2", "text"],
                ["province", "Province", "address-level1", "text"],
                ["postalCode", "Postal code", "postal-code", "text"]
            ];
            const fieldGrid = node("div", "profile-address-fields");
            addressFields.forEach(([key, labelText, autocomplete, type]) => {
                const field = node("div", `account-field${key === "street" ? " profile-address-street" : ""}`);
                const id = `address-${key}`;
                const label = node("label", "", labelText);
                label.htmlFor = id;
                const input = node("input");
                input.id = id;
                input.name = key;
                input.type = type;
                input.autocomplete = autocomplete;
                input.value = address[key];
                field.append(label, input);
                fieldGrid.append(field);
            });
            form.append(fieldGrid);
        }
        const actions = node("div", "account-actions");
        const saveButton = node("button", "account-button account-button-primary", mode === "edit-profile" ? "Save Changes" : "Save Address");
        saveButton.type = "submit";
        actions.append(saveButton, makeButton("Cancel", "account-button account-button-secondary", () => renderProfile("view")));
        form.append(actions);
        form.addEventListener("submit", event => {
            event.preventDefault();
            const formData = new FormData(form);
            if (mode === "edit-profile") {
                ["fullName", "username", "email"].forEach(key => {
                    const input = form.elements.namedItem(key);
                    input.setCustomValidity(input.value.trim() ? "" : "This field is required.");
                });
                if (!form.reportValidity()) {
                    return;
                }
                const updated = {
                    fullName: String(formData.get("fullName") || "").trim(),
                    username: String(formData.get("username") || "").trim(),
                    email: String(formData.get("email") || "").trim(),
                    phone: String(formData.get("phone") || "").trim()
                };
                if (writeStorage(storageKeys.profile, updated)) {
                    renderProfile("view");
                    showNotice("Your profile has been saved on this device.");
                }
                return;
            }

            const updatedAddress = Object.keys(emptyAddress).reduce((result, key) => {
                result[key] = String(formData.get(key) || "").trim();
                return result;
            }, {});
            const hasAddress = Object.values(updatedAddress).some(value => value.length > 0);
            if (hasAddress) {
                Object.keys(updatedAddress).forEach(key => {
                    const input = form.elements.namedItem(key);
                    input.required = true;
                    input.setCustomValidity(input.value.trim() ? "" : "Complete all address fields or leave the address blank.");
                });
                if (!form.reportValidity()) {
                    return;
                }
            }
            if (writeStorage(storageKeys.address, updatedAddress)) {
                renderProfile("view");
                showNotice("Your delivery address has been saved on this device.");
            }
        });
        form.addEventListener("input", event => {
            if (event.target instanceof HTMLInputElement) {
                event.target.setCustomValidity("");
            }
        });
        content.append(form);
    }

    function renderOrders() {
        content.replaceChildren();
        const orders = readOrders();

        if (orders.length === 0) {
            content.append(node("p", "account-empty-state", "No demo orders yet. Add items on the Products page and place a demo order to see it here."));
            content.append(makeButton("Explore Products", "account-button account-button-primary", () => {
                window.location.href = "Products.html";
            }));
            return;
        }

        const list = node("div", "branch-list");
        orders.forEach(order => {
            const item = node("article", "branch-item");
            const when = order.date ? new Date(order.date).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" }) : "";
            item.append(node("h3", "", `Order ${order.reference}`));
            if (when) {
                item.append(node("p", "", when));
            }
            order.items.forEach(line => {
                item.append(node("p", "", `${line.quantity} × ${line.name}`));
            });
            item.append(node("p", "", `Total: ₱${Number(order.total || 0).toLocaleString("en-PH")}`));
            if (order.branch) {
                item.append(node("p", "", `Pickup: ${order.branch}`));
            }
            list.append(item);
        });
        content.append(list);
        content.append(node("p", "account-help-text", "Demo orders are saved on this device only. They were not sent to the bakery."));
        content.append(makeButton("Clear order history", "account-button account-button-secondary", () => {
            if (writeStorage(storageKeys.orders, [])) {
                renderOrders();
                showNotice("Order history cleared.");
            }
        }));
    }

    function renderBranches() {
        content.replaceChildren();
        const locations = [
            ["Molo", "Infante St., Molo, Iloilo City"],
            ["Jaro", "Gate 4 CPU Lopez Jaena St., Brgy. San Isidro, Jaro, Iloilo City"]
        ];
        const list = node("div", "branch-list");
        locations.forEach(([name, address]) => {
            const item = node("article", "branch-item");
            item.append(node("h3", "", name), node("p", "", address));
            list.append(item);
        });
        content.append(list);
        const contactLink = node("a", "account-button account-button-primary", "Contact Us");
        contactLink.href = "Contact.html";
        content.append(contactLink);
    }

    function applySettings(settings) {
        document.body.classList.toggle("account-large-text", Boolean(settings.largerText));
        document.body.classList.toggle("account-reduced-motion", Boolean(settings.reduceMotion));
        if (!window.matchMedia("(max-width: 900px)").matches) {
            document.body.classList.toggle("sidebar-collapsed", Boolean(settings.keepSidebarCollapsed));
        }
        const collapseButton = sidebar.querySelector(".sidebar-collapse-toggle");
        if (collapseButton) {
            const isCollapsed = document.body.classList.contains("sidebar-collapsed");
            collapseButton.setAttribute("aria-expanded", String(!isCollapsed));
            collapseButton.setAttribute("aria-label", isCollapsed ? "Expand sidebar" : "Collapse sidebar");
            collapseButton.title = isCollapsed ? "Expand sidebar" : "Collapse sidebar";
        }
    }

    function renderSettings() {
        content.replaceChildren();
        const settings = readSettings();
        const form = node("form", "settings-form");
        const groups = [
            {
                title: "Account preferences",
                options: [["keepSidebarCollapsed", "Keep the sidebar collapsed on desktop"]]
            },
            {
                title: "Notification preferences",
                options: [
                    ["emailNews", "Email me about new treats and updates"],
                    ["orderUpdates", "Order status notifications"]
                ]
            },
            {
                title: "Display preferences",
                options: [
                    ["largerText", "Use larger text"],
                    ["reduceMotion", "Reduce animations"]
                ]
            }
        ];
        groups.forEach(group => {
            const fieldset = node("fieldset", "settings-group");
            fieldset.append(node("legend", "", group.title));
            group.options.forEach(([key, labelText]) => {
                const label = node("label", "settings-option");
                const checkbox = node("input");
                checkbox.type = "checkbox";
                checkbox.name = key;
                checkbox.checked = Boolean(settings[key]);
                label.append(checkbox, node("span", "", labelText));
                fieldset.append(label);
            });
            form.append(fieldset);
        });
        form.append(node("p", "account-help-text", "Preferences are stored on this device. Notification options are saved for your reference; this website does not currently send notifications."));
        const actions = node("div", "account-actions");
        const save = node("button", "account-button account-button-primary", "Save Settings");
        save.type = "submit";
        actions.append(save, makeButton("Reset Settings", "account-button account-button-secondary", () => {
            if (writeStorage(storageKeys.settings, defaultSettings)) {
                applySettings(defaultSettings);
                renderSettings();
                showNotice("Settings have been reset.");
            }
        }));
        form.append(actions);
        form.addEventListener("submit", event => {
            event.preventDefault();
            const updated = {};
            form.querySelectorAll('input[type="checkbox"]').forEach(input => {
                updated[input.name] = input.checked;
            });
            if (writeStorage(storageKeys.settings, updated)) {
                applySettings(updated);
                showNotice("Your settings have been saved.");
            }
        });
        content.append(form);
    }

    function renderHelp() {
        content.replaceChildren();
        const faq = node("section", "support-section");
        faq.append(node("h3", "", "Frequently Asked Questions"));
        const questions = [
            ["How can I ask about an order?", "The checkout on this website is a demonstration and does not send orders to the bakery. To order, call +63 960 863 6821 or message Raine's on Facebook."],
            ["Where can I find Raine's branches?", "Raine's locations are listed in the Our Branches window in the sidebar."],
            ["How can I share feedback or ask a question?", "Use the inquiry form on the Contact Us page and select your preferred branch."]
        ];
        questions.forEach(([question, answer]) => {
            const item = node("details", "support-faq");
            item.append(node("summary", "", question), node("p", "", answer));
            faq.append(item);
        });
        const contact = node("section", "support-section");
        contact.append(node("h3", "", "Business contact"));
        contact.append(node("p", "", "Phone: +63 960 863 6821"));
        contact.append(node("p", "", "For branch addresses, see Our Branches."));
        const contactLink = node("a", "account-button account-button-primary", "Contact Support");
        contactLink.href = "Contact.html#contact-form";
        contact.append(contactLink);
        content.append(faq, contact);
    }

    function renderLogout() {
        content.replaceChildren();
        content.append(node("p", "logout-question", "Are you sure you want to log out?"));
        content.append(node("p", "account-help-text", "This demo website has no sign-in session connected. Confirming will close this prompt; your saved profile and favorites will remain on this device."));
        const actions = node("div", "account-actions");
        actions.append(
            makeButton("Confirm Logout", "account-button account-button-danger", () => {
                closeModal();
                showNotice("This demo has no account session to end. Your saved information is unchanged.");
            }),
            makeButton("Cancel", "account-button account-button-secondary", closeModal)
        );
        content.append(actions);
    }

    function renderView(view) {
        if (view === "profile") {
            renderProfile("view");
        } else if (view === "favorites") {
            renderFavorites();
        } else if (view === "orders") {
            renderOrders();
        } else if (view === "branches") {
            renderBranches();
        } else if (view === "settings") {
            renderSettings();
        } else if (view === "help") {
            renderHelp();
        } else if (view === "logout") {
            renderLogout();
        }
    }

    function openModal(view, trigger) {
        if (!views[view]) {
            return;
        }
        let restoreFocusTarget = trigger;
        if (document.body.classList.contains("sidebar-open")) {
            const mobileToggle = document.querySelector(".mobile-menu-toggle");
            if (mobileToggle) {
                mobileToggle.click();
                restoreFocusTarget = mobileToggle;
            }
        }
        window.clearTimeout(closeTimer);
        previousFocus = restoreFocusTarget || document.activeElement;
        activeView = view;
        heading.textContent = views[view];
        renderView(view);
        overlay.hidden = false;
        document.body.classList.add("account-modal-open");
        window.requestAnimationFrame(() => overlay.classList.add("is-open"));
        closeButton.focus();
    }

    function closeModal() {
        if (overlay.hidden) {
            return;
        }
        overlay.classList.remove("is-open");
        document.body.classList.remove("account-modal-open");
        activeView = "";
        closeTimer = window.setTimeout(() => {
            overlay.hidden = true;
        }, 180);
        if (previousFocus && previousFocus.isConnected) {
            previousFocus.focus();
        }
    }

    closeButton.addEventListener("click", closeModal);
    overlay.addEventListener("click", event => {
        if (event.target === overlay) {
            closeModal();
        }
    });

    document.addEventListener("keydown", event => {
        if (overlay.hidden) {
            return;
        }
        if (event.key === "Escape") {
            event.preventDefault();
            closeModal();
            return;
        }
        if (event.key === "Tab") {
            const focusable = Array.from(modal.querySelectorAll(
                'a[href], button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
            )).filter(item => item.getClientRects().length > 0);
            if (focusable.length === 0) {
                event.preventDefault();
                modal.focus();
                return;
            }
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

    document.addEventListener("click", event => {
        const sidebarButton = event.target.closest(".sidebar button[data-tooltip]");
        if (sidebarButton) {
            const label = (sidebarButton.getAttribute("aria-label") || sidebarButton.textContent).trim();
            const view = sidebarViews[label.toLocaleLowerCase()];
            if (view) {
                openModal(view, sidebarButton);
            }
            return;
        }
        const favoriteButton = event.target.closest("[data-favorite-toggle]");
        if (favoriteButton) {
            const card = favoriteButton.closest(".product-card");
            if (card) {
                toggleFavorite(card);
            }
        }
    });

    window.addEventListener("storage", event => {
        if (event.key === storageKeys.profile || event.key === storageKeys.address) {
            if (activeView === "profile") {
                renderProfile("view");
            }
        } else if (event.key === storageKeys.favorites) {
            syncProductButtons();
            if (activeView === "favorites") {
                renderFavorites();
            }
        } else if (event.key === storageKeys.settings) {
            applySettings(readSettings());
        } else if (event.key === storageKeys.orders && activeView === "orders") {
            renderOrders();
        }
    });

    window.matchMedia("(max-width: 900px)").addEventListener("change", () => applySettings(readSettings()));
    applySettings(readSettings());
    addProductFavoriteButtons();
})();
