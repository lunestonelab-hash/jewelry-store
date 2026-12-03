const { createClient } = supabase;
const client = createClient(STORE_CONFIG.SUPABASE_URL, STORE_CONFIG.SUPABASE_ANON_KEY);
const CART_KEY = "jewelry_store_cart_v2";

let products = [];
let cart = readCart();

const productList = document.querySelector("#product-list");
const searchInput = document.querySelector("#search");
const cartItems = document.querySelector("#cart-items");
const cartCount = document.querySelector("#cart-count");
const cartTotal = document.querySelector("#cart-total");
const cartTotalRow = document.querySelector("#cart-total-row");
const checkoutForm = document.querySelector("#checkout-form");
const checkoutMessage = document.querySelector("#checkout-message");

function readCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; }
  catch { return {}; }
}
function saveCart() { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }
function money(n) { return new Intl.NumberFormat("uk-UA").format(n) + " грн"; }
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[c]));
}
function getCartEntries() {
  return Object.entries(cart).filter(([id, qty]) =>
    products.some(p => String(p.id) === String(id)) && Number(qty) > 0
  );
}
function updateCartCount() {
  if (!cartCount) return;
  cartCount.textContent = Object.values(cart).reduce((sum, qty) => sum + Math.max(0, Number(qty) || 0), 0);
}
function renderProducts() {
  if (!productList) return;
  const q = (searchInput?.value || "").trim().toLocaleLowerCase("uk");
  const list = products.filter(p =>
    `${p.name} ${p.description || ""} ${p.category || ""}`.toLocaleLowerCase("uk").includes(q)
  );
  if (!list.length) {
    productList.innerHTML = '<p class="empty-state">Поки що товарів немає.</p>';
    return;
  }
  productList.innerHTML = list.map(p => `
    <article class="product-card">
      <a class="product-detail-link product-image-link" href="product.html?id=${encodeURIComponent(p.id)}" aria-label="Переглянути ${esc(p.name)}">
        ${p.image_url ? `<img class="product-image" src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy">` : '<div class="product-image image-placeholder">Фото товару</div>'}
      </a>
      <div class="product-info">
        <p class="category">${esc(p.category || "Прикраси")}</p>
        <h3><a class="product-detail-link" href="product.html?id=${encodeURIComponent(p.id)}">${esc(p.name)}</a></h3>
        <p class="product-description">${esc(p.description || "")}</p>
        <p class="product-price">${money(Number(p.price))}</p>
        <button class="primary-button" data-add="${esc(p.id)}" type="button">Додати в кошик</button>
      </div>
    </article>`).join("");
}
function renderCart() {
  updateCartCount();
  if (!cartItems) return;
  const entries = getCartEntries();
  const total = entries.reduce((sum, [id, qty]) => {
    const p = products.find(product => String(product.id) === String(id));
    return sum + Number(p.price) * Number(qty);
  }, 0);
  if (cartTotal) cartTotal.textContent = money(total);

  if (!entries.length) {
    cartItems.innerHTML = `<div class="empty-cart">
      <p class="empty-state">Ваш кошик поки порожній.</p>
      <a class="primary-button" href="index.html">Перейти до каталогу</a>
    </div>`;
    cartTotalRow?.classList.add("hidden");
    checkoutForm?.classList.add("hidden");
    return;
  }
  cartTotalRow?.classList.remove("hidden");
  checkoutForm?.classList.remove("hidden");
  cartItems.innerHTML = entries.map(([id, qty]) => {
    const p = products.find(product => String(product.id) === String(id));
    return `<article class="cart-row">
      <div class="cart-product">
        ${p.image_url ? `<img class="cart-product-image" src="${esc(p.image_url)}" alt="${esc(p.name)}">`
          : '<div class="cart-product-image image-placeholder">Фото</div>'}
        <div><strong>${esc(p.name)}</strong><small>${money(Number(p.price))} за одиницю</small></div>
      </div>
      <div class="quantity-control" aria-label="Кількість товару">
        <button data-minus="${esc(id)}" type="button" aria-label="Зменшити кількість">−</button>
        <span>${Number(qty)}</span>
        <button data-plus="${esc(id)}" type="button" aria-label="Збільшити кількість">+</button>
      </div>
      <strong class="cart-line-total">${money(Number(p.price) * Number(qty))}</strong>
      <button class="text-button danger" data-remove="${esc(id)}" type="button">Видалити</button>
    </article>`;
  }).join("");
}
function changeQty(id, delta) {
  cart[id] = (Number(cart[id]) || 0) + delta;
  if (cart[id] <= 0) delete cart[id];
  saveCart();
  renderCart();
  updateCartCount();
}

productList?.addEventListener("click", e => {
  const button = e.target.closest("[data-add]");
  if (!button) return;
  const id = button.dataset.add;
  cart[id] = (Number(cart[id]) || 0) + 1;
  saveCart();
  updateCartCount();
  button.textContent = "Додано";
  setTimeout(() => { if (button.isConnected) button.textContent = "Додати в кошик"; }, 900);
});
cartItems?.addEventListener("click", e => {
  const target = e.target.closest("button");
  if (!target) return;
  if (target.dataset.plus) changeQty(target.dataset.plus, 1);
  if (target.dataset.minus) changeQty(target.dataset.minus, -1);
  if (target.dataset.remove) {
    delete cart[target.dataset.remove];
    saveCart();
    renderCart();
  }
});
searchInput?.addEventListener("input", renderProducts);

async function loadProducts() {
  if (productList) productList.innerHTML = '<p class="muted">Завантаження каталогу…</p>';
  const { data, error } = await client.from("products").select("*")
    .eq("available", true).order("created_at", { ascending: false });
  if (error) {
    if (productList) productList.innerHTML = '<p class="empty-state">Не вдалося завантажити каталог. Перевірте налаштування Supabase.</p>';
    if (cartItems) cartItems.innerHTML = '<p class="empty-state">Не вдалося завантажити товари кошика. Оновіть сторінку.</p>';
    console.error(error);
    return;
  }
  products = data || [];
  renderProducts();
  renderCart();
}
checkoutForm?.addEventListener("submit", async e => {
  e.preventDefault();
  const rows = getCartEntries();
  if (!rows.length) {
    if (checkoutMessage) checkoutMessage.textContent = "Спочатку додайте товар у кошик.";
    return;
  }
  const submitButton = checkoutForm.querySelector('button[type="submit"]');
  const fd = new FormData(checkoutForm);
  const items = rows.map(([id, quantity]) => {
    const p = products.find(product => String(product.id) === String(id));
    return { product_id: id, name: p.name, price: Number(p.price), quantity: Number(quantity) };
  });
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  submitButton.disabled = true;
  if (checkoutMessage) checkoutMessage.textContent = "Надсилаємо замовлення…";
  const { error } = await client.from("orders").insert({
    customer_name: String(fd.get("customerName")).trim(),
    phone: String(fd.get("phone")).trim(),
    delivery_address: String(fd.get("address")).trim(),
    comment: String(fd.get("comment") || "").trim(),
    items, total, status: "new"
  });
  submitButton.disabled = false;
  if (error) {
    if (checkoutMessage) checkoutMessage.textContent = "Не вдалося надіслати замовлення. Перевірте підключення або напишіть магазину напряму.";
    console.error(error);
    return;
  }
  cart = {};
  saveCart();
  renderCart();
  checkoutForm.reset();
  if (checkoutMessage) checkoutMessage.textContent = "Дякуємо! Замовлення отримано. Ми зв’яжемося з вами.";
});

const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();
updateCartCount();
loadProducts();
