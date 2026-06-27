(function () {
  "use strict";

  const PRODUCTS = {
    250: { label: "250mg", basePrice: 1100, capsules: 30 },
    500: { label: "500mg", basePrice: 2880, capsules: 30 },
    1000: { label: "1000mg", basePrice: 4800, capsules: 30 },
  };

  const TIERS = [
    { min: 1, max: 1, percent: 0, label: "1 bottle" },
    { min: 2, max: 3, percent: 10, label: "2\u20133 bottles" },
    { min: 4, max: 5, percent: 18, label: "4\u20135 bottles" },
    { min: 6, max: 99, percent: 25, label: "6+ bottles" },
  ];

  const MIN_QTY = 1;
  const MAX_QTY = 99;

  function formatRupee(amount) {
    if (!Number.isFinite(amount)) return "\u20B9\u2014";
    return "\u20B9" + Math.round(amount).toLocaleString("en-IN");
  }

  function getPricing(strength, qty) {
    const product = PRODUCTS[strength];
    if (!product) return null;

    let tierIdx = 0;
    for (let i = 0; i < TIERS.length; i++) {
      if (qty >= TIERS[i].min && qty <= TIERS[i].max) {
        tierIdx = i;
        break;
      }
    }

    const tier = TIERS[tierIdx];
    const originalTotal = product.basePrice * qty;
    const discountedTotal = originalTotal * (1 - tier.percent / 100);

    return {
      strength,
      label: product.label,
      qty,
      tierIdx,
      discountPercent: tier.percent,
      unitPrice: product.basePrice,
      originalTotal,
      discountedTotal,
      savings: originalTotal - discountedTotal,
      perCapsule: discountedTotal / (qty * product.capsules),
    };
  }

  let strength = 250;
  let qty = 1;
  const cart = [];

  const els = {
    strengthBtns: document.querySelectorAll(".strength-option"),
    strengthLabel: document.getElementById("strengthLabel"),
    bottleText: document.getElementById("bottleStrengthText"),
    qtyInput: document.getElementById("qtyInput"),
    qtyMinus: document.getElementById("qtyMinus"),
    qtyPlus: document.getElementById("qtyPlus"),
    tierLadder: document.getElementById("tierLadder"),
    tierNudge: document.getElementById("tierNudge"),
    priceCurrent: document.getElementById("priceCurrent"),
    priceOriginal: document.getElementById("priceOriginal"),
    priceBadge: document.getElementById("priceBadge"),
    pricePerCapsule: document.getElementById("pricePerCapsule"),
    priceSavings: document.getElementById("priceSavingsAmount"),
    addBtn: document.getElementById("addToCartBtn"),
    cartFab: document.getElementById("cartFab"),
    cartCount: document.getElementById("cartCount"),
    cartOverlay: document.getElementById("cartOverlay"),
    cartDrawer: document.getElementById("cartDrawer"),
  };

  function clampQty(raw) {
    const n = parseInt(raw, 10);
    if (Number.isNaN(n)) return MIN_QTY;
    return Math.min(MAX_QTY, Math.max(MIN_QTY, n));
  }

  function renderTierLadder(tierIdx) {
    const product = PRODUCTS[strength];
    if (!product) return;

    let html = "";
    for (let i = 0; i < TIERS.length; i++) {
      const tier = TIERS[i];
      let state = "upcoming";
      if (i < tierIdx) state = "done";
      else if (i === tierIdx) state = "active";

      const atQty = tier.min;
      const savings = (product.basePrice * atQty * tier.percent) / 100;
      const savingsLabel =
        tier.percent === 0 ? "Full price" : "Save " + formatRupee(savings);

      html +=
        '<li class="tier" data-state="' +
        state +
        '">' +
        '<span class="tier__range">' +
        tier.label +
        "</span>" +
        '<span class="tier__discount">' +
        tier.percent +
        "% off</span>" +
        '<span class="tier__savings">' +
        savingsLabel +
        "</span>" +
        "</li>";
    }
    els.tierLadder.innerHTML = html;
  }

  function syncPdp() {
    const p = getPricing(strength, qty);
    if (!p) {
      els.priceCurrent.textContent = "Price unavailable";
      return;
    }

    els.strengthLabel.innerHTML = "Strength: <strong>" + p.label + "</strong>";
    const imageMap = {
      250: "https://decodeage.com/cdn/shop/files/75.webp?v=1777037934",
      500: "https://decodeage.com/cdn/shop/files/406619190.webp?v=1777037609",
      1000: "https://decodeage.com/cdn/shop/files/01.webp?v=1777291728",
    };

    const img = document.getElementById("productImage");
    img.src = imageMap[p.strength];
    img.alt = "Decode Age NMN " + p.label;

    els.priceCurrent.textContent = formatRupee(p.discountedTotal);
    const hasDiscount = p.discountPercent > 0;
    els.priceOriginal.style.display = hasDiscount ? "" : "none";
    els.priceBadge.style.display = hasDiscount ? "" : "none";

    if (hasDiscount) {
      els.priceOriginal.textContent = formatRupee(p.originalTotal);
      els.priceBadge.textContent = "SAVE " + p.discountPercent + "%";
      els.priceSavings.textContent =
        "You save " + formatRupee(p.savings) + " on this order";
    } else {
      els.priceSavings.textContent = "";
    }
    els.pricePerCapsule.textContent = formatRupee(p.perCapsule) + " / capsule";

    renderTierLadder(p.tierIdx);

    if (p.tierIdx >= TIERS.length - 1) {
      els.tierNudge.textContent =
        "You've unlocked our best rate \u2014 " + p.discountPercent + "% off.";
    } else {
      const next = TIERS[p.tierIdx + 1];
      const need = next.min - p.qty;
      els.tierNudge.textContent =
        "Add " +
        need +
        " more bottle" +
        (need === 1 ? "" : "s") +
        " to unlock " +
        next.percent +
        "% off.";
    }

    els.qtyInput.value = qty;
    els.qtyMinus.disabled = qty <= MIN_QTY;
  }

  function cartHeaderHtml() {
    return (
      '<div class="cart-drawer__header">' +
      "<h2>Your Cart</h2>" +
      '<button type="button" class="cart-drawer__close" data-action="close" aria-label="Close cart">&times;</button>' +
      "</div>"
    );
  }

  function syncCart() {
    let totalBottles = 0;
    for (let i = 0; i < cart.length; i++) {
      totalBottles += cart[i].qty;
    }
    els.cartCount.textContent = totalBottles;

    if (cart.length === 0) {
      els.cartDrawer.innerHTML =
        cartHeaderHtml() +
        '<div class="cart-empty">' +
        "<p>Your cart is empty.</p>" +
        '<p class="cart-empty__hint">Pick a strength and quantity, then add to cart.</p>' +
        "</div>";
      return;
    }

    let subOriginal = 0;
    let subDiscounted = 0;
    let linesHtml = "";

    for (let i = 0; i < cart.length; i++) {
      const line = cart[i];
      const p = getPricing(line.strength, line.qty);
      if (!p) continue;

      subOriginal += p.originalTotal;
      subDiscounted += p.discountedTotal;

      const tag =
        p.discountPercent > 0
          ? '<span class="cart-line__discount-tag">' +
            p.discountPercent +
            "% off</span>"
          : "";
      const savingsRow =
        p.savings > 0
          ? '<p class="cart-line__savings">You save ' +
            formatRupee(p.savings) +
            "</p>"
          : "";

      linesHtml +=
        '<li class="cart-line" data-strength="' +
        p.strength +
        '">' +
        '<div class="cart-line__info">' +
        '<p class="cart-line__title">NMN ' +
        p.label +
        "</p>" +
        '<p class="cart-line__meta">' +
        p.qty +
        " &times; " +
        formatRupee(p.unitPrice) +
        " " +
        tag +
        "</p>" +
        '<div class="cart-line__qty">' +
        '<button type="button" class="cart-line__qty-btn" data-action="dec" data-strength="' +
        p.strength +
        '" aria-label="Decrease quantity">&minus;</button>' +
        '<span class="cart-line__qty-value">' +
        p.qty +
        "</span>" +
        '<button type="button" class="cart-line__qty-btn" data-action="inc" data-strength="' +
        p.strength +
        '" aria-label="Increase quantity">+</button>' +
        "</div>" +
        "</div>" +
        '<div class="cart-line__price">' +
        '<p class="cart-line__total">' +
        formatRupee(p.discountedTotal) +
        "</p>" +
        savingsRow +
        '<button type="button" class="cart-line__remove" data-action="remove" data-strength="' +
        p.strength +
        '">Remove</button>' +
        "</div>" +
        "</li>";
    }

    const bulkSavings = subOriginal - subDiscounted;

    els.cartDrawer.innerHTML =
      cartHeaderHtml() +
      '<ul class="cart-lines">' +
      linesHtml +
      "</ul>" +
      '<div class="cart-summary">' +
      '<div class="cart-summary__row"><span>Subtotal</span><span>' +
      formatRupee(subOriginal) +
      "</span></div>" +
      '<div class="cart-summary__row cart-summary__row--savings"><span>Bulk savings</span><span>&minus;' +
      formatRupee(bulkSavings) +
      "</span></div>" +
      '<div class="cart-summary__row cart-summary__row--total"><span>Total</span><span>' +
      formatRupee(subDiscounted) +
      "</span></div>" +
      "</div>" +
      '<button type="button" class="checkout-btn" data-action="checkout">Checkout</button>' +
      '<p class="cart-summary__note">Demo cart \u2014 checkout isn\u2019t wired to a real payment flow.</p>';
  }

  function setQty(next) {
    qty = clampQty(next);
    syncPdp();
  }

  function addToCart(strengthKey, addQty) {
    const safeQty = clampQty(addQty);
    if (safeQty < 1) return;

    let found = false;
    for (let i = 0; i < cart.length; i++) {
      if (cart[i].strength === strengthKey) {
        cart[i].qty = clampQty(cart[i].qty + safeQty);
        found = true;
        break;
      }
    }
    if (!found) {
      cart.push({ strength: strengthKey, qty: safeQty });
    }
    syncCart();
  }

  function changeCartQty(strengthKey, delta) {
    for (let i = 0; i < cart.length; i++) {
      if (cart[i].strength !== strengthKey) continue;
      cart[i].qty = clampQty(cart[i].qty + delta);
      syncCart();
      return;
    }
  }

  function removeFromCart(strengthKey) {
    for (let i = cart.length - 1; i >= 0; i--) {
      if (cart[i].strength === strengthKey) {
        cart.splice(i, 1);
        break;
      }
    }
    syncCart();
  }

  function openCart() {
    els.cartDrawer.setAttribute("aria-hidden", "false");
    els.cartOverlay.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeCart() {
    els.cartDrawer.setAttribute("aria-hidden", "true");
    els.cartOverlay.hidden = true;
    document.body.style.overflow = "";
  }

  for (let i = 0; i < els.strengthBtns.length; i++) {
    els.strengthBtns[i].addEventListener("click", function () {
      const picked = Number(this.dataset.strength);
      if (!PRODUCTS[picked]) return;

      strength = picked;

      for (let j = 0; j < els.strengthBtns.length; j++) {
        els.strengthBtns[j].setAttribute(
          "aria-pressed",
          els.strengthBtns[j] === this ? "true" : "false"
        );
      }
      syncPdp();
    });
  }

  els.qtyMinus.addEventListener("click", function () {
    setQty(qty - 1);
  });
  els.qtyPlus.addEventListener("click", function () {
    setQty(qty + 1);
  });

  els.qtyInput.addEventListener("input", function () {
    const val = parseInt(els.qtyInput.value, 10);
    if (!Number.isNaN(val)) {
      qty = Math.min(MAX_QTY, Math.max(MIN_QTY, val));
      syncPdp();
    }
  });

  els.qtyInput.addEventListener("blur", function () {
    setQty(els.qtyInput.value);
  });

  els.addBtn.addEventListener("click", function () {
    if (!getPricing(strength, qty)) return;
    addToCart(strength, qty);
    openCart();
  });

  els.cartDrawer.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;

    const action = btn.dataset.action;
    if (action === "close") {
      closeCart();
      return;
    }
    if (action === "checkout") return;

    const lineStrength = Number(btn.dataset.strength);
    if (!PRODUCTS[lineStrength]) return;

    if (action === "inc") changeCartQty(lineStrength, 1);
    else if (action === "dec") changeCartQty(lineStrength, -1);
    else if (action === "remove") removeFromCart(lineStrength);
  });

  els.cartFab.addEventListener("click", openCart);
  els.cartOverlay.addEventListener("click", closeCart);
  document.addEventListener("keydown", function (e) {
    if (
      e.key === "Escape" &&
      els.cartDrawer.getAttribute("aria-hidden") === "false"
    ) {
      closeCart();
    }
  });

  syncPdp();
  syncCart();
})();
