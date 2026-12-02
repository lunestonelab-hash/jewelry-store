const client = supabase.createClient(STORE_CONFIG.SUPABASE_URL, STORE_CONFIG.SUPABASE_ANON_KEY);
const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#dashboard");
const loginMessage = document.querySelector("#login-message");
const adminOrders = document.querySelector("#admin-orders");
const ordersMessage = document.querySelector("#orders-message");
const statusFilter = document.querySelector("#status-filter");
const ordersCount = document.querySelector("#orders-count");

const statusLabels = {
  new: "Нове",
  confirmed: "Підтверджено",
  shipped: "Відправлено",
  completed: "Виконано",
  cancelled: "Скасовано"
};

// Усі дати показуємо за часовим поясом Києва.
// У базі час зберігається як UTC ISO timestamp, а тут коректно
// переводиться в Europe/Kyiv з автоматичним урахуванням літнього часу.
const kyivDateTime = value => {
  if (!value) return "Час не збережено";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Час не визначено";
  return new Intl.DateTimeFormat("uk-UA", {
    timeZone: "Europe/Kyiv",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(date);
};
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[c]));
}
function money(n) {
  return new Intl.NumberFormat("uk-UA").format(Number(n) || 0) + " грн";
}
function showDashboard() {
  loginPanel.classList.add("hidden");
  dashboard.classList.remove("hidden");
  document.querySelector("#logout-button").classList.remove("hidden");
  loadOrders();
}
async function checkSession() {
  const { data } = await client.auth.getSession();
  if (data.session) showDashboard();
}
document.querySelector("#login-form").addEventListener("submit", async e => {
  e.preventDefault();
  loginMessage.textContent = "Перевіряємо дані…";
  const fd = new FormData(e.currentTarget);
  const { error } = await client.auth.signInWithPassword({
    email: fd.get("email"), password: fd.get("password")
  });
  if (error) {
    loginMessage.textContent = "Не вдалося увійти. Перевір email, пароль і налаштування Supabase.";
    return;
  }
  showDashboard();
});
document.querySelector("#logout-button").addEventListener("click", async () => {
  await client.auth.signOut();
  location.reload();
});
document.querySelector("#refresh-orders").addEventListener("click", loadOrders);
statusFilter.addEventListener("change", loadOrders);

async function loadOrders() {
  adminOrders.innerHTML = '<p class="muted">Завантаження замовлень…</p>';
  ordersMessage.textContent = "";
  const { data: orders, error } = await client.from("orders")
    .select("*").order("created_at", { ascending: false }).limit(100);
  if (error) {
    adminOrders.innerHTML = '<p class="message">Не вдалося завантажити замовлення. Перевірте права адміністратора.</p>';
    return;
  }
  const filter = statusFilter.value;
  const visible = (orders || []).filter(o => filter === "all" || o.status === filter);
  ordersCount.textContent = `Показано: ${visible.length} із ${(orders || []).length}`;
  if (!visible.length) {
    adminOrders.innerHTML = '<p class="muted">Замовлень із таким статусом поки немає.</p>';
    return;
  }
  adminOrders.innerHTML = visible.map(o => {
    const items = Array.isArray(o.items) ? o.items : [];
    const itemRows = items.map(item =>
      `<li>${esc(item.name)} × ${Number(item.quantity) || 0} <span class="muted">(${money(Number(item.price) * Number(item.quantity))})</span></li>`
    ).join("");
    const status = statusLabels[o.status] || o.status || "Нове";
    return `
      <article class="order-card">
        <div class="order-top">
          <div><p class="eyebrow">Замовлення</p><strong>${esc(o.customer_name)}</strong></div>
          <strong>${money(o.total)}</strong>
        </div>
        <p><strong>Телефон:</strong> ${esc(o.phone)}</p>
        <p><strong>Доставка:</strong> ${esc(o.delivery_address)}</p>
        <div><strong>Склад замовлення:</strong><ul>${itemRows || "<li>Немає даних про товари</li>"}</ul></div>
        ${o.comment ? `<p><strong>Коментар:</strong> ${esc(o.comment)}</p>` : ""}
        <div class="order-actions">
          <small>${o.status === "new"
            ? `Створено: ${kyivDateTime(o.created_at)}`
            : `Статус змінено: ${kyivDateTime(o.changed_at || o.status_changed_at || o.updated_at)}`}</small>
          <label>Статус
            <select data-order-status="${esc(o.id)}">
              ${Object.entries(statusLabels).map(([value, label]) =>
                `<option value="${value}" ${o.status === value ? "selected" : ""}>${label}</option>`
              ).join("")}
            </select>
          </label>
        </div>
      </article>`;
  }).join("");

  adminOrders.querySelectorAll("[data-order-status]").forEach(select => {
    select.addEventListener("change", () => updateStatus(select.dataset.orderStatus, select.value, select));
  });
}
async function updateStatus(id, status, select) {
  select.disabled = true;
  ordersMessage.textContent = "Оновлюємо статус…";
  // Date.now() бере поточний момент із системного годинника комп'ютера.
  // ISO зберігаємо в UTC; відображення нижче завжди виконується в Europe/Kyiv.
  const changedAt = new Date().toISOString();
  const { error } = await client.from("orders")
    .update({ status, changed_at: changedAt })
    .eq("id", id);
  select.disabled = false;
  if (error) {
    ordersMessage.textContent = "Не вдалося змінити статус. Потрібно додати дозвіл на оновлення замовлень у Supabase.";
    await loadOrders();
    return;
  }
  ordersMessage.textContent = "Статус замовлення оновлено.";
  await loadOrders();
}
checkSession();
