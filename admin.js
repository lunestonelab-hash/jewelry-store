const client = supabase.createClient(STORE_CONFIG.SUPABASE_URL, STORE_CONFIG.SUPABASE_ANON_KEY);
const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#dashboard");
const loginMessage = document.querySelector("#login-message");
const productForm = document.querySelector("#product-form");
const productMessage = document.querySelector("#product-message");
const adminProducts = document.querySelector("#admin-products");
const adminOrders = document.querySelector("#admin-orders");
let editingImageUrl = "";

function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c])); }
function money(n) { return new Intl.NumberFormat("uk-UA").format(n) + " грн"; }
function showDashboard(user) {
  loginPanel.classList.add("hidden"); dashboard.classList.remove("hidden");
  document.querySelector("#logout-button").classList.remove("hidden");
  loadAdminData();
}
async function checkSession() {
  const { data } = await client.auth.getSession();
  if (data.session) showDashboard(data.session.user);
}
document.querySelector("#login-form").addEventListener("submit", async e => {
  e.preventDefault(); loginMessage.textContent = "Перевіряємо дані…";
  const fd = new FormData(e.currentTarget);
  const { data, error } = await client.auth.signInWithPassword({ email: fd.get("email"), password: fd.get("password") });
  if (error) { loginMessage.textContent = "Не вдалося увійти. Перевір email, пароль і налаштування Supabase."; return; }
  showDashboard(data.user);
});
document.querySelector("#logout-button").addEventListener("click", async () => {
  await client.auth.signOut(); location.reload();
});
document.querySelector("#new-product-button").addEventListener("click", () => openForm());
document.querySelector("#cancel-edit").addEventListener("click", closeForm);

function openForm(product = null) {
  productForm.reset(); productForm.classList.remove("hidden"); productMessage.textContent = "";
  productForm.elements.id.value = product?.id || "";
  productForm.elements.name.value = product?.name || "";
  productForm.elements.description.value = product?.description || "";
  productForm.elements.price.value = product?.price ?? "";
  productForm.elements.category.value = product?.category || "";
  productForm.elements.available.checked = product ? product.available : true;
  editingImageUrl = product?.image_url || "";
  document.querySelector("#product-form-title").textContent = product ? "Редагувати товар" : "Новий товар";
  productForm.scrollIntoView({ behavior: "smooth", block: "start" });
}
function closeForm() { productForm.classList.add("hidden"); editingImageUrl = ""; }
async function uploadImage(file) {
  if (!file) return editingImageUrl;
  if (file.size > 5 * 1024 * 1024) throw new Error("Файл завеликий. Максимальний розмір — 5 МБ.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Дозволені JPG, PNG або WebP.");
  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await client.storage.from("product-images").upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  const { data } = client.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
}
productForm.addEventListener("submit", async e => {
  e.preventDefault(); productMessage.textContent = "Зберігаємо товар…";
  const fd = new FormData(productForm);
  try {
    const imageUrl = await uploadImage(fd.get("image"));
    const payload = {
      name: String(fd.get("name")).trim(),
      description: String(fd.get("description") || "").trim(),
      price: Number(fd.get("price")),
      category: String(fd.get("category") || "").trim(),
      available: fd.get("available") === "on",
      image_url: imageUrl
    };
    const id = String(fd.get("id") || "");
    const result = id
      ? await client.from("products").update(payload).eq("id", id)
      : await client.from("products").insert(payload);
    if (result.error) throw result.error;
    productMessage.textContent = "Товар збережено.";
    closeForm(); await loadAdminData();
  } catch (err) {
    productMessage.textContent = `Помилка: ${err.message || "не вдалося зберегти товар"}`;
  }
});
async function deleteProduct(id) {
  if (!confirm("Видалити цей товар?")) return;
  const { error } = await client.from("products").delete().eq("id", id);
  if (error) alert("Не вдалося видалити товар. Перевір права адміністратора.");
  await loadAdminData();
}
async function loadAdminData() {
  const [{ data: products, error: pError }, { data: orders, error: oError }] = await Promise.all([
    client.from("products").select("*").order("created_at", { ascending: false }),
    client.from("orders").select("*").order("created_at", { ascending: false }).limit(50)
  ]);
  if (pError) adminProducts.innerHTML = '<p class="message">Не вдалося завантажити товари. Перевірте, чи додано ваш обліковий запис до admin_users.</p>';
  else if (!products.length) adminProducts.innerHTML = '<p class="muted">Товарів поки немає. Натисніть «Додати товар».</p>';
  else adminProducts.innerHTML = products.map(p => `
    <div class="admin-product">
      ${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : '<div class="admin-thumb">Фото</div>'}
      <div class="admin-product-info"><strong>${esc(p.name)}</strong><small>${money(p.price)} · ${p.available ? "В наявності" : "Немає в наявності"}</small></div>
      <button class="secondary-button" data-edit="${esc(p.id)}" type="button">Змінити</button>
      <button class="text-button danger" data-delete="${esc(p.id)}" type="button">Видалити</button>
    </div>`).join("");
  adminProducts.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => openForm(products.find(p => p.id === b.dataset.edit))));
  adminProducts.querySelectorAll("[data-delete]").forEach(b => b.addEventListener("click", () => deleteProduct(b.dataset.delete)));

  if (oError) adminOrders.innerHTML = '<p class="muted">Не вдалося завантажити замовлення.</p>';
  else if (!orders.length) adminOrders.innerHTML = '<p class="muted">Нових замовлень поки немає.</p>';
  else adminOrders.innerHTML = orders.map(o => `
    <article class="order-card">
      <div class="order-top"><strong>${esc(o.customer_name)}</strong><strong>${money(o.total)}</strong></div>
      <p>${esc(o.phone)} · ${esc(o.delivery_address)}</p>
      <ul>${(o.items || []).map(i => `<li>${esc(i.name)} × ${Number(i.quantity)}</li>`).join("")}</ul>
      ${o.comment ? `<p>Коментар: ${esc(o.comment)}</p>` : ""}
      <small>${new Date(o.created_at).toLocaleString("uk-UA")} · ${esc(o.status)}</small>
    </article>`).join("");
}
checkSession();
