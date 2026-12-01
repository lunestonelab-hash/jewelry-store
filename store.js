const { createClient } = supabase;
const client = createClient(STORE_CONFIG.SUPABASE_URL, STORE_CONFIG.SUPABASE_ANON_KEY);
const CART_KEY = "jewelry_store_cart_v2";
let products = [];
let cart = readCart();

const productList = document.querySelector("#product-list");
const cartItems = document.querySelector("#cart-items");
const cartCount = document.querySelector("#cart-count");
const cartTotal = document.querySelector("#cart-total");
const checkoutMessage = document.querySelector("#checkout-message");

function readCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch { return {}; }
}
function saveCart() { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }
function money(n) { return new Intl.NumberFormat("uk-UA").format(n) + " грн"; }
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c])); }

async function loadProducts() {
  productList.innerHTML = '<p class="muted">Завантаження каталогу…</p>';
  const { data, error } = await client.from("products").select("*").eq("available", true).order("created_at", { ascending: false });
  if (error) {
    productList.innerHTML = '<p class="empty-state">Не вдалося завантажити каталог. Перевірте налаштування Supabase.</p>';
    console.error(error); return;
  }
  products = data || [];
  renderProducts();
  renderCart();
}
function renderProducts() {
  const q = document.querySelector("#search").value.trim().toLocaleLowerCase("uk");
  const list = products.filter(p => `${p.name} ${p.description || ""} ${p.category || ""}`.toLocaleLowerCase("uk").includes(q));
  if (!list.length) { productList.innerHTML = '<p class="empty-state">Поки що товарів немає.</p>'; return; }
  productList.innerHTML = list.map(p => `
    <article class="product-card">
      ${p.image_url ? `<img class="product-image" src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy">` : '<div class="product-image image-placeholder">Фото товару</div>'}
      <div class="product-info">
        <p class="category">${esc(p.category || "Прикраси")}</p>
        <h3>${esc(p.name)}</h3><p class="product-description">${esc(p.description || "")}</p>
        <p class="product-price">${money(Number(p.price))}</p>
        <button class="primary-button" data-add="${esc(p.id)}" type="button">Додати в кошик</button>
      </div>
    </article>`).join("");
}
function renderCart() {
  const entries = Object.entries(cart).filter(([id, qty]) => products.some(p => p.id === id) && qty > 0);
  const totalQty = entries.reduce((s, [, q]) => s + q, 0);
  const total = entries.reduce((s, [id, q]) => s + Number(products.find(p => p.id === id).price) * q, 0);
  cartCount.textContent = totalQty; cartTotal.textContent = money(total);
  if (!entries.length) { cartItems.innerHTML = '<p class="empty-state">Кошик поки порожній.</p>'; return; }
  cartItems.innerHTML = entries.map(([id, qty]) => {
    const p = products.find(x => x.id === id);
    return `<div class="cart-row"><div><strong>${esc(p.name)}</strong><small>${money(Number(p.price))} за одиницю</small></div>
      <div class="quantity-control"><button data-minus="${esc(id)}" type="button">−</button><span>${qty}</span><button data-plus="${esc(id)}" type="button">+</button></div>
      <strong>${money(Number(p.price) * qty)}</strong><button class="text-button" data-remove="${esc(id)}" type="button">Видалити</button></div>`;
  }).join("");
}
function changeQty(id, delta) { cart[id] = (cart[id] || 0) + delta; if (cart[id] <= 0) delete cart[id]; saveCart(); renderCart(); }

productList.addEventListener("click", e => {
  const b = e.target.closest("[data-add]"); if (!b) return;
  cart[b.dataset.add] = (cart[b.dataset.add] || 0) + 1; saveCart(); renderCart();
});
cartItems.addEventListener("click", e => {
  const t = e.target;
  if (t.dataset.plus) changeQty(t.dataset.plus, 1);
  if (t.dataset.minus) changeQty(t.dataset.minus, -1);
  if (t.dataset.remove) { delete cart[t.dataset.remove]; saveCart(); renderCart(); }
});
document.querySelector("#search").addEventListener("input", renderProducts);

document.querySelector("#checkout-form").addEventListener("submit", async e => {
  e.preventDefault();
  const rows = Object.entries(cart).filter(([id, qty]) => products.some(p => p.id === id) && qty > 0);
  if (!rows.length) { checkoutMessage.textContent = "Спочатку додайте товар у кошик."; return; }
  const fd = new FormData(e.currentTarget);
  const items = rows.map(([id, quantity]) => {
    const p = products.find(x => x.id === id);
    return { product_id: id, name: p.name, price: Number(p.price), quantity };
  });
  const total = items.reduce((s, x) => s + x.price * x.quantity, 0);
  checkoutMessage.textContent = "Надсилаємо замовлення…";
  const { error } = await client.from("orders").insert({
    customer_name: String(fd.get("customerName")).trim(),
    phone: String(fd.get("phone")).trim(),
    delivery_address: String(fd.get("address")).trim(),
    comment: String(fd.get("comment") || "").trim(),
    items,
    total,
    status: "new"
  });
  if (error) {
    checkoutMessage.textContent = "Не вдалося надіслати замовлення. Перевірте підключення або напишіть магазину напряму.";
    console.error(error); return;
  }
  cart = {}; saveCart(); renderCart(); e.currentTarget.reset();
  checkoutMessage.textContent = "Дякуємо! Замовлення отримано. Ми зв’яжемося з вами.";
});
document.querySelector("#year").textContent = new Date().getFullYear();
renderCart();
loadProducts();
