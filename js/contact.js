/* =========================================================
   contact.js  (Contact page only)
   Client-side validation for the feedback form.
   There is no backend, so a valid form only shows a
   DEMO confirmation. It never claims the message was sent.
   ========================================================= */
(function () {
  "use strict";

  const form = document.getElementById("contact-form") || document.querySelector(".contact-form-card form");
  if (!form) return;

  form.noValidate = true; // we show our own messages instead of the browser's pop-ups

  const SHOP_PHONE = "+63 960 863 6821";
  const OPENED_ON = "2023-01-01"; // Raine's opened in 2023, so earlier dates make no sense
  const MESSAGE_MAX = 500;

  // ---------- helpers ----------
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function field(name) {
    // look fields up by their name="" attribute so a changed id cannot break the script
    return form.elements.namedItem(name);
  }

  function todayString() {
    const now = new Date();
    return now.getFullYear() + "-" +
      String(now.getMonth() + 1).padStart(2, "0") + "-" +
      String(now.getDate()).padStart(2, "0");
  }

  function currentTimeString() {
    const now = new Date();
    return String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  }

  const nameInput = field("name");
  const emailInput = field("email");
  const branchSelect = field("branch");
  const ratingRadios = form.querySelectorAll('input[name="rating"]');
  const dateInput = field("date");
  const timeInput = field("time");
  const messageInput = field("message");

  // ---------- 1. Error message holders (created by JS, so the HTML does not need editing) ----------
  const errorBoxes = {};

  function makeErrorBox(key, parent, describedBy) {
    const box = el("small", "field-error");
    box.id = "error-" + key;
    parent.append(box);
    errorBoxes[key] = box;
    describedBy.forEach(function (input) {
      input.setAttribute("aria-describedby", box.id);
    });
  }

  makeErrorBox("name", nameInput.closest(".form-group"), [nameInput]);
  makeErrorBox("email", emailInput.closest(".form-group"), [emailInput]);
  makeErrorBox("branch", branchSelect.closest(".form-group"), [branchSelect]);
  makeErrorBox("rating", ratingRadios[0].closest("fieldset"), Array.from(ratingRadios));
  makeErrorBox("date", dateInput.closest(".form-group"), [dateInput]);
  makeErrorBox("time", timeInput.closest(".form-group"), [timeInput]);
  makeErrorBox("message", messageInput.closest(".form-group"), [messageInput]);

  // live character counter for the message box
  messageInput.maxLength = MESSAGE_MAX;
  const counter = el("small", "field-counter", "0 / " + MESSAGE_MAX);
  messageInput.closest(".form-group").append(counter);

  // short, clear notice BEFORE the visitor submits
  const demoNote = el("p", "form-demo-note", "This is a demo form: we check your answers, but nothing is sent or saved.");
  const buttons = form.querySelector(".form-buttons");
  if (buttons) {
    buttons.before(demoNote);
  } else {
    form.append(demoNote);
  }

  // one status line under the buttons (announced to screen readers)
  const status = el("p", "form-status");
  status.id = "form-status";
  status.setAttribute("role", "alert");
  form.append(status);

  // date picker limits
  dateInput.min = OPENED_ON;
  dateInput.max = todayString();

  // ---------- 2. Validation rules ----------
  // Each rule returns an error message, or "" if the value is fine.
  const rules = {
    name: function () {
      const value = nameInput.value.trim();
      if (value === "") return "Please enter your name.";
      if (!/^[\p{L}][\p{L} .'-]{1,59}$/u.test(value)) return "Use letters only (2 to 60 characters).";
      return "";
    },
    email: function () {
      const value = emailInput.value.trim();
      if (value === "") return "Please enter your email address.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return "Enter a valid email, like name@example.com.";
      return "";
    },
    branch: function () {
      return branchSelect.value === "" ? "Please choose the branch you visited." : "";
    },
    rating: function () {
      return form.querySelector('input[name="rating"]:checked') ? "" : "Please rate your experience.";
    },
    date: function () {
      const value = dateInput.value;
      if (value === "") return "Please choose the date of your visit.";
      if (value > todayString()) return "The date cannot be in the future.";
      if (value < OPENED_ON) return "Raine's opened in 2023, so please choose a later date.";
      return "";
    },
    time: function () {
      const value = timeInput.value;
      if (value === "") return "Please choose the time of your visit.";
      if (dateInput.value === todayString() && value > currentTimeString()) return "That time has not happened yet today.";
      return "";
    },
    message: function () {
      const length = messageInput.value.trim().length;
      if (length === 0) return "Please tell us what you think.";
      if (length < 10) return "Please write at least 10 characters (" + length + " so far).";
      return "";
    }
  };

  // the inputs to focus when a rule fails, in page order
  const focusTargets = {
    name: nameInput,
    email: emailInput,
    branch: branchSelect,
    rating: ratingRadios[0],
    date: dateInput,
    time: timeInput,
    message: messageInput
  };
  const order = ["name", "email", "branch", "rating", "date", "time", "message"];

  function showFieldError(key, message) {
    errorBoxes[key].textContent = message;
    const target = focusTargets[key];
    if (key === "rating") {
      ratingRadios.forEach(function (radio) { radio.setAttribute("aria-invalid", message ? "true" : "false"); });
    } else {
      target.setAttribute("aria-invalid", message ? "true" : "false");
    }
    return message === "";
  }

  function validateField(key) {
    return showFieldError(key, rules[key]());
  }

  function clearAllErrors() {
    order.forEach(function (key) { showFieldError(key, ""); });
    status.textContent = "";
    status.className = "form-status";
  }

  function showStatus(message, isError) {
    status.textContent = message;
    status.className = "form-status " + (isError ? "error" : "success");
  }

  function updateCounter() {
    counter.textContent = messageInput.value.length + " / " + MESSAGE_MAX;
  }

  // ---------- 3. Live feedback while typing ----------
  order.forEach(function (key) {
    const inputs = key === "rating" ? Array.from(ratingRadios) : [focusTargets[key]];
    inputs.forEach(function (input) {
      // check when the visitor leaves the field, then re-check as they fix it
      input.addEventListener("blur", function () {
        if (key !== "rating" && input.value !== "") validateField(key);
      });
      input.addEventListener("input", function () {
        if (errorBoxes[key].textContent !== "") validateField(key);
      });
      input.addEventListener("change", function () {
        if (errorBoxes[key].textContent !== "") validateField(key);
        if (key === "date" && timeInput.value !== "" && errorBoxes.time.textContent !== "") validateField("time");
      });
    });
  });

  messageInput.addEventListener("input", updateCounter);

  // ---------- 4. Submit ----------
  form.addEventListener("submit", function (event) {
    event.preventDefault();

    const failed = order.filter(function (key) { return !validateField(key); });

    if (failed.length > 0) {
      focusTargets[failed[0]].focus();
      showStatus(
        failed.length === 1
          ? "Please fix the highlighted field and try again."
          : "Please fix the " + failed.length + " highlighted fields and try again.",
        true
      );
      return;
    }

    const name = nameInput.value.trim();
    const branchName = branchSelect.options[branchSelect.selectedIndex].text;

    showStatus(
      "Thank you, " + name + "! Your answers for " + branchName + " look complete. " +
      "This is a demo, so your message was NOT sent or saved. " +
      "To reach Raine's, call " + SHOP_PHONE + " or message us on Facebook.",
      false
    );

    // clear the fields but keep the confirmation visible
    const message = status.textContent;
    form.reset();
    order.forEach(function (key) { showFieldError(key, ""); });
    updateCounter();
    status.textContent = message;
    status.className = "form-status success";
  });

  // ---------- 5. Reset button ----------
  form.addEventListener("reset", function () {
    clearAllErrors();
    window.setTimeout(updateCounter, 0); // wait until the browser has emptied the fields
  });
})();
