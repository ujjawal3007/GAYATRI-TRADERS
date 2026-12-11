const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");
const storePages = {
  "/": { sections: ["home-hero", "trust-strip"], title: "Gayatri Traders | Premium Rice" },
  "/products": { sections: ["products"], title: "Our Rice | Gayatri Traders" },
  "/wishlist": { sections: ["wishlist"], title: "Wishlist | Gayatri Traders" },
  "/process": { sections: ["process"], title: "Our Process | Gayatri Traders" },
  "/about": { sections: ["about"], title: "About Us | Gayatri Traders" },
  "/contact": { sections: ["contact"], title: "Contact | Gayatri Traders" },
  "/track-order": { sections: ["track-order"], title: "Track Order | Gayatri Traders" },
};

function showStorePage(pathname = window.location.pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  const page = storePages[path] || storePages["/"];
  document.querySelectorAll("main > section").forEach((section) => {
    section.hidden = !page.sections.includes(section.id);
  });
  mainNav.querySelectorAll("a[data-page-link]").forEach((link) => {
    link.classList.toggle("active", link.pathname === path);
  });
  if (path === "/track-order") {
    const orderId = new URLSearchParams(window.location.search).get("orderId");
    const orderIdInput = document.querySelector("#track-order-id");
    if (orderIdInput && /^[a-f\d]{24}$/i.test(orderId || "")) orderIdInput.value = orderId;
  }
  document.title = page.title;
  window.scrollTo(0, 0);
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest("a[data-page-link]");
  if (!link || link.origin !== window.location.origin) return;

  event.preventDefault();
  const destination = `${link.pathname}${link.search}`;
  if (`${window.location.pathname}${window.location.search}` !== destination) {
    window.history.pushState({}, "", destination);
  }
  showStorePage(link.pathname);
});

window.addEventListener("popstate", () => showStorePage());
showStorePage();

function closeNavigation() {
  mainNav.classList.remove("open");
  menuToggle?.setAttribute("aria-expanded", "false");
  menuToggle?.setAttribute("aria-label", "Open menu");
}

menuToggle?.addEventListener("click", () => {
  const isOpen = mainNav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
});

mainNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", closeNavigation);
});

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element) || !mainNav.classList.contains("open")) return;
  if (!mainNav.contains(event.target) && !menuToggle.contains(event.target)) closeNavigation();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mainNav.classList.contains("open")) closeNavigation();
});

const productShelves = [
  {
    title: "Basmati Rice",
    products: [
      {
        name: "1121 Basmati Rice",
        image: "basmati",
        rate: 160,
        photos: {
          1: "../images/basmati%201121%201kg.jpg",
          5: "../images/basmati%201121%205kg.jpg",
          10: "../images/basmati%201121%2010kg.jpg",
          20: "../images/basmati%201121%2020kg.jpg",
          30: "../images/basmati%201121%2030kg.jpg",
        },
      },
      { name: "1509 Basmati Rice", image: "sella", rate: 135 },
      { name: "Pusa Basmati Rice", image: "sona", rate: 110 },
      { name: "Traditional Basmati Rice", image: "tibar", rate: 190 },
    ],
  },
  {
    title: "Basmati Grades",
    products: [
      { name: "Tibar", image: "tibar", rate: 105 },
      { name: "Dubar", image: "dubar", rate: 85 },
      { name: "Mogra", image: "rozana", rate: 70 },
    ],
  },
  {
    title: "Biryani Special",
    products: [
      { name: "1121 Basmati Biryani", image: "basmati", rate: 180 },
      { name: "1121 Golden Sella", image: "sella", rate: 165 },
      { name: "1121 Steam", image: "sona", rate: 170 },
      { name: "1509 Basmati", image: "tibar", rate: 135 },
    ],
  },
  {
    title: "Non-Basmati Rice",
    products: [
      { name: "Sona Masoori", image: "sona", rate: 75 },
      { name: "IR 64", image: "dubar", rate: 58 },
      { name: "PR 11", image: "rozana", rate: 65 },
    ],
  },
];

const weights = [1, 5, 10, 20, 30];
const productShelvesElement = document.querySelector("#product-shelves");
const wishlistCount = document.querySelector("#wishlist-count");
const wishlistItemsElement = document.querySelector("#wishlist-items");
const wishlistEmptyMessage = document.querySelector("#wishlist-empty");
const wishlistStatus = document.querySelector("#wishlist-status");
const wishlistToggle = document.querySelector(".wishlist-toggle");
const wishlistStorageKey = "gayatriWishlist";

function readWishlist() {
  try {
    const savedItems = JSON.parse(window.localStorage.getItem(wishlistStorageKey) || "[]");
    if (!Array.isArray(savedItems)) throw new TypeError("Saved wishlist data is not a list.");
    const knownNames = new Set(productShelves.flatMap((shelf) => shelf.products.map((product) => product.name)));
    return new Set(savedItems.filter((name) => typeof name === "string" && knownNames.has(name)));
  } catch (error) {
    console.error("Could not read the saved wishlist:", error.message);
    return new Set();
  }
}

const wishlist = readWishlist();

function formatPrice(amount) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

productShelvesElement.innerHTML = productShelves.map((shelf) => `
  <section class="product-shelf" aria-label="${shelf.title}">
    <h3 class="shelf-title">${shelf.title}</h3>
    <div class="product-grid">
      ${shelf.products.map((product) => `
        <article class="product-card" data-rate="${product.rate}" data-search="${`${shelf.title} ${product.name}`.toLowerCase()}">
          <button class="product-image product-image-button ${product.image}${product.photos ? " has-photo" : ""}" type="button" aria-label="View ${product.name}, 1 kg pack image full size">
            ${product.photos
              ? `<img class="product-photo" src="${product.photos[1]}" alt="${product.name}, 1 kg pack" loading="lazy">`
              : `<div class="grain-bowl" aria-hidden="true"><i></i><i></i><i></i></div>`}
          </button>
          <div class="product-info">
            <p>${shelf.title}</p>
            <h4>${product.name}</h4>
            <div class="weight-options" aria-label="Choose packet weight for ${product.name}">
              ${weights.map((weight, index) => `<button class="${index === 0 ? "active" : ""}" type="button" data-weight="${weight}"${product.photos ? ` data-image-src="${product.photos[weight]}"` : ""} aria-pressed="${index === 0}">${weight} kg</button>`).join("")}
            </div>
            <div class="product-buy">
              <div class="price-block">
                <strong>${formatPrice(product.rate)} / kg</strong>
                <span class="pack-price">Pack: ${formatPrice(product.rate)}</span>
              </div>
              <div class="product-shortcuts">
                <button class="wishlist-button" type="button" aria-pressed="false" aria-label="Add ${product.name} to wishlist">♡</button>
                <a href="/contact" data-page-link aria-label="Contact us about ${product.name}">Details ↗</a>
              </div>
            </div>
            <div class="product-actions">
              <button class="add-to-cart" type="button">Add to Cart</button>
              <button class="buy-now" type="button">Buy Now</button>
            </div>
          </div>
        </article>
      `).join("")}
    </div>
  </section>
`).join("");

function saveWishlist() {
  try {
    window.localStorage.setItem(wishlistStorageKey, JSON.stringify([...wishlist]));
    wishlistStatus.textContent = "";
    return true;
  } catch (error) {
    console.error("Could not save the wishlist:", error.message);
    wishlistStatus.textContent = "Could not save your wishlist on this device.";
    return false;
  }
}

function syncWishlistControls() {
  wishlistCount.textContent = String(wishlist.size);
  wishlistToggle.setAttribute("aria-label", `Wishlist, ${wishlist.size} saved product${wishlist.size === 1 ? "" : "s"}`);
  productShelvesElement.querySelectorAll(".product-card").forEach((card) => {
    const name = card.querySelector("h4").textContent;
    const button = card.querySelector(".wishlist-button");
    const isSaved = wishlist.has(name);
    button.setAttribute("aria-pressed", String(isSaved));
    button.setAttribute("aria-label", `${isSaved ? "Remove" : "Add"} ${name} ${isSaved ? "from" : "to"} wishlist`);
    button.textContent = isSaved ? "♥" : "♡";
    button.classList.toggle("saved", isSaved);
  });
}

function renderWishlist() {
  wishlistItemsElement.replaceChildren();
  wishlistEmptyMessage.hidden = wishlist.size > 0;
  [...wishlist].forEach((name) => {
    const product = productShelves.flatMap((shelf) => shelf.products).find((item) => item.name === name);
    if (!product) return;

    const card = document.createElement("article");
    card.className = "wishlist-item";
    const details = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = product.name;
    const price = document.createElement("p");
    price.textContent = `${formatPrice(product.rate)} per kg`;
    details.append(title, price);

    const actions = document.createElement("div");
    actions.className = "wishlist-item-actions";
    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.dataset.wishlistAdd = product.name;
    addButton.textContent = "Add to cart";
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.dataset.wishlistRemove = product.name;
    removeButton.textContent = "Remove";
    actions.append(addButton, removeButton);
    card.append(details, actions);
    wishlistItemsElement.append(card);
  });
}

function filterProducts() {
  const query = document.querySelector("#product-search-input").value.trim().toLowerCase();
  let visibleCount = 0;
  productShelvesElement.querySelectorAll(".product-shelf").forEach((shelf) => {
    let shelfCount = 0;
    shelf.querySelectorAll(".product-card").forEach((card) => {
      const matches = card.dataset.search.includes(query);
      card.hidden = !matches;
      if (matches) shelfCount += 1;
    });
    shelf.hidden = shelfCount === 0;
    visibleCount += shelfCount;
  });
  document.querySelector("#product-search-status").textContent = query
    ? `${visibleCount} rice variety${visibleCount === 1 ? "" : "ies"} found.`
    : `${visibleCount} rice varieties available.`;
}

document.querySelector("#product-search-input").addEventListener("input", filterProducts);
filterProducts();
renderWishlist();
syncWishlistControls();

const cart = [];
let pendingOrderItems = [];

const cartDialog = document.querySelector("#cart-dialog");
const cartItemsElement = document.querySelector("#cart-items");
const cartCount = document.querySelector("#cart-count");
const cartTotal = document.querySelector("#cart-total");
const checkoutCart = document.querySelector("#checkout-cart");
const orderDialog = document.querySelector("#order-dialog");
const orderForm = document.querySelector("#order-form");
const orderSummary = document.querySelector("#order-summary");
const orderStatus = document.querySelector("#order-status");
const orderSubmit = orderForm.querySelector('button[type="submit"]');
const photoDialog = document.querySelector("#photo-dialog");
const imagePreview = document.querySelector("#image-preview");
const photoCaption = document.querySelector("#photo-caption");
const trackOrderForm = document.querySelector("#track-order-form");
const trackOrderMessage = document.querySelector("#track-order-message");
const trackOrderResult = document.querySelector("#track-order-result");
const trackOrderSubmit = trackOrderForm.querySelector('button[type="submit"]');

function getSelectedProduct(card) {
  return {
    name: card.querySelector("h4").textContent,
    weight: Number(card.querySelector(".weight-options button.active").dataset.weight),
    rate: Number(card.dataset.rate),
  };
}

function renderCart() {
  const totalItems = cart.reduce((total, item) => total + item.quantity, 0);
  const estimatedTotal = cart.reduce((total, item) => total + item.rate * item.weight * item.quantity, 0);
  cartCount.textContent = String(totalItems);
  cartTotal.textContent = formatPrice(estimatedTotal);
  checkoutCart.disabled = cart.length === 0;
  cartItemsElement.replaceChildren();

  if (cart.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "cart-empty";
    emptyMessage.textContent = "Your cart is empty. Choose a rice variety to get started.";
    cartItemsElement.append(emptyMessage);
    return;
  }

  cart.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "cart-item";
    const details = document.createElement("div");
    details.className = "cart-item-details";
    const name = document.createElement("strong");
    name.textContent = item.name;
    const pack = document.createElement("span");
    pack.textContent = `${item.quantity} × ${item.weight} kg · ${formatPrice(item.rate * item.weight * item.quantity)}`;
    details.append(name, pack);

    const quantity = document.createElement("div");
    quantity.className = "cart-quantity";
    const decrement = document.createElement("button");
    decrement.type = "button";
    decrement.dataset.cartAction = "decrement";
    decrement.dataset.cartIndex = String(index);
    decrement.setAttribute("aria-label", `Remove one ${item.name}`);
    decrement.textContent = "−";
    const quantityValue = document.createElement("span");
    quantityValue.textContent = String(item.quantity);
    const increment = document.createElement("button");
    increment.type = "button";
    increment.dataset.cartAction = "increment";
    increment.dataset.cartIndex = String(index);
    increment.setAttribute("aria-label", `Add one ${item.name}`);
    increment.textContent = "+";
    quantity.append(decrement, quantityValue, increment);
    row.append(details, quantity);
    cartItemsElement.append(row);
  });
}

function renderOrderSummary(items) {
  orderSummary.replaceChildren();
  const list = document.createElement("div");
  list.className = "order-summary-list";
  let total = 0;

  items.forEach((item) => {
    const lineTotal = item.rate * item.weight * item.quantity;
    total += lineTotal;
    const line = document.createElement("p");
    line.textContent = `${item.quantity} × ${item.name}, ${item.weight} kg — ${formatPrice(lineTotal)}`;
    list.append(line);
  });

  const totalLine = document.createElement("strong");
  totalLine.textContent = `Estimated total: ${formatPrice(total)}`;
  orderSummary.append(list, totalLine);
}

function openOrderForm(items) {
  pendingOrderItems = items.map((item) => ({ ...item }));
  orderStatus.textContent = "";
  orderSubmit.disabled = false;
  renderOrderSummary(pendingOrderItems);
  orderDialog.showModal();
}

function showOrderConfirmation(orderId) {
  orderStatus.replaceChildren(document.createTextNode(`Order saved successfully. Reference: ${orderId} `));
  const link = document.createElement("a");
  link.href = `/track-order?orderId=${encodeURIComponent(orderId)}`;
  link.dataset.pageLink = "";
  link.textContent = "Track this order";
  orderStatus.append(link);
}

function renderTrackedOrder(order) {
  trackOrderResult.replaceChildren();
  const heading = document.createElement("h3");
  heading.textContent = `Order ${order.orderId}`;
  const summary = document.createElement("p");
  summary.className = "tracked-order-meta";
  summary.textContent = `Status: ${order.status} · Payment: ${order.paymentStatus} · ${formatPrice(order.totalAmount)}`;
  trackOrderResult.append(heading, summary);

  if (order.status === "cancelled") {
    const cancelled = document.createElement("p");
    cancelled.className = "tracking-cancelled";
    cancelled.textContent = "This order has been cancelled.";
    trackOrderResult.append(cancelled);
  } else {
    const statusOrder = ["pending", "shipped", "delivered"];
    const currentStep = statusOrder.indexOf(order.status);
    const timeline = document.createElement("ol");
    timeline.className = "tracking-steps";
    statusOrder.forEach((status, index) => {
      const step = document.createElement("li");
      step.textContent = status === "pending" ? "Order received" : status.charAt(0).toUpperCase() + status.slice(1);
      if (currentStep >= index) step.classList.add("complete");
      timeline.append(step);
    });
    trackOrderResult.append(timeline);
  }

  const items = document.createElement("p");
  items.className = "tracked-order-items";
  items.textContent = order.items.map((item) => `${item.quantity} × ${item.name}, ${item.weight} kg`).join(" · ");
  trackOrderResult.append(items);
  trackOrderResult.hidden = false;
}

function addToCart(selection) {
  const existingItem = cart.find((item) => item.name === selection.name && item.weight === selection.weight);
  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({ ...selection, quantity: 1 });
  }
  renderCart();
  cartDialog.showModal();
}

productShelvesElement.querySelectorAll(".product-card").forEach((card) => {
  const productName = card.querySelector("h4").textContent;
  const productPhoto = card.querySelector(".product-photo");
  const imageButton = card.querySelector(".product-image-button");
  const packPrice = card.querySelector(".pack-price");
  const rate = Number(card.dataset.rate);

  card.querySelectorAll(".weight-options button").forEach((button) => {
    button.addEventListener("click", () => {
      card.querySelectorAll(".weight-options button").forEach((item) => {
        item.classList.remove("active");
        item.setAttribute("aria-pressed", "false");
      });
      button.classList.add("active");
      button.setAttribute("aria-pressed", "true");

      const weight = Number(button.dataset.weight);
      packPrice.textContent = `Pack: ${formatPrice(rate * weight)}`;
      imageButton.setAttribute("aria-label", `View ${productName}, ${weight} kg pack image full size`);
      if (productPhoto && button.dataset.imageSrc) {
        productPhoto.src = button.dataset.imageSrc;
        productPhoto.alt = `${productName}, ${weight} kg pack`;
      }
    });
  });

  imageButton.addEventListener("click", () => {
    const selectedWeight = Number(card.querySelector(".weight-options button.active").dataset.weight);
    imagePreview.replaceChildren();
    if (productPhoto) {
      const enlargedImage = document.createElement("img");
      enlargedImage.className = "zoomed-product-photo";
      enlargedImage.src = productPhoto.currentSrc || productPhoto.src;
      enlargedImage.alt = productPhoto.alt;
      imagePreview.append(enlargedImage);
    } else {
      const visual = document.createElement("div");
      const visualClass = [...imageButton.classList]
        .filter((name) => !["product-image", "product-image-button", "has-photo"].includes(name))
        .join(" ");
      visual.className = `zoomed-placeholder ${visualClass}`;
      const bowl = imageButton.querySelector(".grain-bowl")?.cloneNode(true);
      if (bowl) visual.append(bowl);
      imagePreview.append(visual);
    }
    photoCaption.textContent = `${productName} · ${selectedWeight} kg pack`;
    photoDialog.showModal();
  });

  card.querySelector(".add-to-cart").addEventListener("click", () => {
    addToCart(getSelectedProduct(card));
  });

  card.querySelector(".wishlist-button").addEventListener("click", () => {
    if (wishlist.has(productName)) wishlist.delete(productName);
    else wishlist.add(productName);
    saveWishlist();
    renderWishlist();
    syncWishlistControls();
  });

  card.querySelector(".buy-now").addEventListener("click", () => {
    openOrderForm([{ ...getSelectedProduct(card), quantity: 1 }]);
  });
});

wishlistItemsElement.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const removeButton = event.target.closest("button[data-wishlist-remove]");
  if (removeButton) {
    wishlist.delete(removeButton.dataset.wishlistRemove);
    saveWishlist();
    renderWishlist();
    syncWishlistControls();
    return;
  }
  const addButton = event.target.closest("button[data-wishlist-add]");
  if (!addButton) return;
  const product = productShelves.flatMap((shelf) => shelf.products)
    .find((item) => item.name === addButton.dataset.wishlistAdd);
  if (product) addToCart({ name: product.name, weight: 1, rate: product.rate });
});

window.addEventListener("storage", (event) => {
  if (event.key !== wishlistStorageKey) return;
  wishlist.clear();
  readWishlist().forEach((name) => wishlist.add(name));
  renderWishlist();
  syncWishlistControls();
});

cartItemsElement.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest("button[data-cart-action]");
  if (!button) return;

  const item = cart[Number(button.dataset.cartIndex)];
  if (!item) return;

  if (button.dataset.cartAction === "increment") {
    item.quantity += 1;
  } else {
    item.quantity -= 1;
    if (item.quantity <= 0) cart.splice(cart.indexOf(item), 1);
  }
  renderCart();
});

document.querySelector("#cart-toggle").addEventListener("click", () => cartDialog.showModal());
document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});

checkoutCart.addEventListener("click", () => {
  if (cart.length === 0) return;
  cartDialog.close();
  openOrderForm(cart);
});

trackOrderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  trackOrderSubmit.disabled = true;
  trackOrderResult.hidden = true;
  trackOrderMessage.textContent = "Looking up your order...";
  const formData = new FormData(trackOrderForm);

  try {
    const result = await postJson("/api/orders/track", {
      orderId: String(formData.get("orderId")).trim(),
      email: String(formData.get("email")).trim(),
    });
    renderTrackedOrder(result.order);
    trackOrderMessage.textContent = "";
  } catch (error) {
    trackOrderMessage.textContent = error.message;
  } finally {
    trackOrderSubmit.disabled = false;
  }
});

orderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  orderStatus.textContent = "Submitting your order...";
  orderSubmit.disabled = true;

  const formData = new FormData(orderForm);
  const checkout = {
    customer: {
      name: String(formData.get("name")).trim(),
      email: String(formData.get("email")).trim(),
      phone: String(formData.get("phone")).trim(),
      street: String(formData.get("street")).trim(),
      city: String(formData.get("city")).trim(),
      postalCode: String(formData.get("postalCode")).trim(),
    },
    paymentMethod: String(formData.get("paymentMethod")),
    items: pendingOrderItems.map(({ name, weight, quantity }) => ({ name, weight, quantity })),
  };

  try {
    let orderId;
    if (checkout.paymentMethod === "ONLINE") {
      const paymentOrder = await postJson("/api/payment/order", checkout);
      await loadRazorpayScript();
      await new Promise((resolve, reject) => {
        const razorpay = new window.Razorpay({
          key: paymentOrder.keyId,
          amount: paymentOrder.amount,
          currency: paymentOrder.currency,
          name: "Gayatri Traders",
          description: "Rice order",
          order_id: paymentOrder.razorpayOrderId,
          prefill: {
            name: checkout.customer.name,
            email: checkout.customer.email,
            contact: checkout.customer.phone,
          },
          handler: async (paymentResult) => {
            try {
              await postJson("/api/payment/verify", {
                orderId: paymentOrder.orderId,
                ...paymentResult,
              });
              orderId = paymentOrder.orderId;
              resolve();
            } catch (error) {
              reject(error);
            }
          },
          modal: {
            ondismiss: () => reject(new Error("Payment was cancelled. Your order remains unpaid.")),
          },
        });
        razorpay.on("payment.failed", (paymentError) => {
          reject(new Error(paymentError.error?.description || "Payment failed. Please try again."));
        });
        razorpay.open();
      });
    } else {
      const result = await postJson("/api/orders", checkout);
      orderId = result.orderId;
    }

    if (!orderId) throw new Error("The server did not return an order reference.");
    showOrderConfirmation(orderId);
    cart.splice(0, cart.length);
    pendingOrderItems = [];
    renderCart();
    orderForm.reset();
  } catch (error) {
    orderStatus.textContent = `Could not complete the order: ${error.message}`;
    orderSubmit.disabled = false;
  }
});

async function postJson(url, body) {
  const token = window.localStorage.getItem("userToken");
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "The server could not complete the request.");
  return result;
}

function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load the payment service."));
    document.head.append(script);
  });
}

renderCart();
