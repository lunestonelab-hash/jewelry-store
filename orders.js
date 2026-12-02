const client = supabase.createClient(STORE_CONFIG.SUPABASE_URL, STORE_CONFIG.SUPABASE_ANON_KEY);
const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#dashboard");
const loginMessage = document.querySelector("#login-message");
const adminOrders = document.querySelector("#admin-orders");
const ordersMessage = document.querySelector("#orders-message");
const statusFilter = document.querySelector("#status-filter");
const ordersCount = document.querySelector("#orders-count");

const statusLabels = {
  new: "Нове", confirmed: "Підтверджено", shipped: "Відправлено",
  completed: "Виконано", cancelled: "Скасовано"
};
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;"
  }[c]));
}
function money(n) { return new Intl.NumberFormat("uk-UA").format(Number(n) || 0) + " грн"; }
function showDashboard() {
  loginPanel.classList.add("hidden");
  dashboard.classList.remove("hidden");
  document.querySelector("#logout-button").classList.remove("hidden");
  loadOrders();
}
async function checkSession() {
  const { data, error } = await client.auth.getSession();
  if (error) loginMessage.textContent = "Не вдалося перевірити сесію адміністратора.";
  if (data?.session) showDashboard();
}
document.querySelector("#login-form").addEventListener("submit", async e => {
  e.preventDefault();
  loginMessage.textContent = "Перевіряємо дані…";
  const fd = new FormData(e.currentTarget);
  const { error } = await client.auth.signInWithPassword({
    email: fd.get("email"), password: fd.get("password")
  });
  if (error) { loginMessage.textContent = "Не вдалося увійти. Перевір email і пароль."; return; }
  showDashboard();
});
document.querySelector("#logout-button").addEventListener("click", async () => {
  await client.auth.signOut(); location.reload();
});
document.querySelector("#refresh-orders").addEventListener("click", loadOrders);
statusFilter.addEventListener("change", loadOrders);

async function loadOrders() {
  adminOrders.innerHTML = '<p class="muted">Завантаження замовлень…</p>';
  ordersMessage.textContent = "";
  const { data: orders, error } = await client.from("orders")
    .select("*").order("created_at", { ascending:false }).limit(100);
  if (error) {
    adminOrders.innerHTML = '<p class="message">Не вдалося завантажити замовлення. Перевір права адміністратора.</p>';
    ordersMessage.textContent = error.message;
    return;
  }
  const filter = statusFilter.value;
  const visible = (orders || []).filter(o => filter === "all" || o.status === filter);
  ordersCount.textContent = `Показано: ${visible.length} із ${(orders || []).length}`;
  if (!visible.length) {
    adminOrders.innerHTML = '<p class="muted">Замовлень із таким статусом поки немає.</p>'; return;
  }
  adminOrders.innerHTML = visible.map(o => {
    const items = Array.isArray(o.items) ? o.items : [];
    const itemRows = items.map(item =>
      `<li>${esc(item.name)} × ${Number(item.quantity)||0} <span class="muted">(${money(Number(item.price)*Number(item.quantity))})</span></li>`
    ).join("");
    return `<article class="order-card" data-order-card="${esc(o.id)}">
      <div class="order-top"><div><p class="eyebrow">Замовлення</p><strong>${esc(o.customer_name)}</strong></div><strong>${money(o.total)}</strong></div>
      <p><strong>Телефон:</strong> ${esc(o.phone)}</p>
      <p><strong>Доставка:</strong> ${esc(o.delivery_address)}</p>
      <div><strong>Склад замовлення:</strong><ul>${itemRows || "<li>Немає даних про товари</li>"}</ul></div>
      ${o.comment ? `<p><strong>Коментар:</strong> ${esc(o.comment)}</p>` : ""}
      <div class="order-actions">
        <small>${new Date(o.created_at).toLocaleString("uk-UA")}</small>
        <label>Статус
          <select data-order-status="${esc(o.id)}" data-current-status="${esc(o.status || "new")}">
            ${Object.entries(statusLabels).map(([value,label]) => `<option value="${value}" ${o.status===value?"selected":""}>${label}</option>`).join("")}
          </select>
        </label>
      </div></article>`;
  }).join("");
  adminOrders.querySelectorAll("[data-order-status]").forEach(select => {
    select.addEventListener("change", () => updateStatus(select.dataset.orderStatus, select.value, select));
  });
}
async function updateStatus(id, nextStatus, select) {
  const previousStatus = select.dataset.currentStatus || "new";
  if (!statusLabels[nextStatus]) { select.value = previousStatus; return; }
  select.disabled = true;
  ordersMessage.textContent = "Зберігаємо новий статус…";
  const { data, error } = await client.from("orders")
    .update({ status: nextStatus })
    .eq("id", id)
    .select("id,status")
    .maybeSingle();
  select.disabled = false;

  if (error || !data) {
    select.value = previousStatus;
    ordersMessage.textContent = error
      ? `Статус не збережено: ${error.message}. Перевір SQL-права для адміністратора.`
      : "Статус не збережено: база не повернула оновлений запис. Перевір політику доступу.";
    return;
  }
  select.dataset.currentStatus = data.status;
  ordersMessage.textContent = `Статус замовлення змінено: «${statusLabels[data.status] || data.status}».`;
}
checkSession();
