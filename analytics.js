const client = supabase.createClient(STORE_CONFIG.SUPABASE_URL, STORE_CONFIG.SUPABASE_ANON_KEY);
const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#dashboard");
const loginMessage = document.querySelector("#login-message");
const analyticsMessage = document.querySelector("#analytics-message");
const periodFilter = document.querySelector("#period-filter");

const statusLabels = {
  new: "Нові",
  confirmed: "Підтверджені",
  shipped: "Відправлені",
  completed: "Виконані",
  cancelled: "Скасовані"
};
const revenueStatuses = new Set(["confirmed", "shipped", "completed"]);
const activeStatuses = new Set(["new", "confirmed", "shipped", "completed"]);

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[c]));
}
function money(n) {
  return new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 }).format(Number(n) || 0) + " грн";
}
function showDashboard() {
  loginPanel.classList.add("hidden");
  dashboard.classList.remove("hidden");
  document.querySelector("#logout-button").classList.remove("hidden");
  loadAnalytics();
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
document.querySelector("#refresh-analytics").addEventListener("click", loadAnalytics);
periodFilter.addEventListener("change", loadAnalytics);

function getPeriodStart(value) {
  const now = new Date();
  if (value === "all") return null;
  if (value === "month") return new Date(now.getFullYear(), now.getMonth(), 1);
  const start = new Date(now);
  start.setDate(start.getDate() - (Number(value) - 1));
  start.setHours(0, 0, 0, 0);
  return start;
}
async function fetchAllOrders() {
  const all = [];
  const pageSize = 500;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client.from("orders")
      .select("id, created_at, total, status, items")
      .order("created_at", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    all.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  return all;
}
async function loadAnalytics() {
  analyticsMessage.textContent = "Завантажуємо статистику…";
  document.querySelector("#refresh-analytics").disabled = true;
  try {
    const [allOrders, productsResult] = await Promise.all([
      fetchAllOrders(),
      client.from("products").select("id", { count: "exact", head: true })
    ]);
    if (productsResult.error) throw productsResult.error;

    const start = getPeriodStart(periodFilter.value);
    const orders = allOrders.filter(o => !start || new Date(o.created_at) >= start);
    const validOrders = orders.filter(o => activeStatuses.has(o.status));
    const revenueOrders = orders.filter(o => revenueStatuses.has(o.status));
    const revenue = revenueOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const soldUnits = validOrders.reduce((sum, o) => {
      const items = Array.isArray(o.items) ? o.items : [];
      return sum + items.reduce((n, item) => n + (Number(item.quantity) || 0), 0);
    }, 0);
    const average = validOrders.length
      ? validOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0) / validOrders.length
      : 0;

    document.querySelector("#metric-revenue").textContent = money(revenue);
    document.querySelector("#metric-orders").textContent = validOrders.length.toLocaleString("uk-UA");
    document.querySelector("#metric-average").textContent = money(average);
    document.querySelector("#metric-items").textContent = soldUnits.toLocaleString("uk-UA");

    renderRevenueChart(revenueOrders, periodFilter.value);
    renderStatuses(orders);
    renderTopProducts(validOrders);
    analyticsMessage.textContent = `Усього товарів у каталозі: ${productsResult.count ?? "—"}. Дані оновлено ${new Date().toLocaleString("uk-UA")}.`;
  } catch (error) {
    console.error(error);
    analyticsMessage.textContent = "Не вдалося завантажити статистику. Перевірте, чи адміністратор має доступ до перегляду таблиць orders і products.";
  } finally {
    document.querySelector("#refresh-analytics").disabled = false;
  }
}
function renderRevenueChart(orders, period) {
  const host = document.querySelector("#revenue-chart");
  const daily = period === "7" || period === "30";
  const buckets = new Map();
  for (const order of orders) {
    const d = new Date(order.created_at);
    const key = daily
      ? `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`
      : `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
    buckets.set(key, (buckets.get(key) || 0) + (Number(order.total) || 0));
  }
  let keys = [...buckets.keys()].sort();
  if (period === "7" || period === "30") {
    const days = Number(period);
    keys = [];
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      keys.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`);
    }
  } else if (period === "month") {
    const now = new Date();
    keys = [];
    for (let i = 1; i <= now.getDate(); i++) keys.push(`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(i).padStart(2,"0")}`);
  }
  if (!keys.length) {
    host.innerHTML = '<p class="muted">Поки що немає даних для графіка.</p>';
    return;
  }
  const values = keys.map(k => buckets.get(k) || 0);
  const max = Math.max(...values, 1);
  const width = Math.max(560, keys.length * (daily ? 24 : 54));
  const height = 220, pad = { t: 12, r: 12, b: 42, l: 12 };
  const plotH = height - pad.t - pad.b;
  const gap = daily ? 5 : 12;
  const barW = Math.max(4, (width - pad.l - pad.r - gap * (keys.length - 1)) / keys.length);
  const bars = values.map((v, i) => {
    const h = v ? Math.max(2, (v / max) * plotH) : 2;
    const x = pad.l + i * (barW + gap);
    const y = pad.t + plotH - h;
    const label = daily ? keys[i].slice(8,10) : keys[i];
    return `<g><title>${esc(keys[i])}: ${money(v)}</title><rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="3" fill="#292929" opacity="${v ? 0.88 : 0.12}"/><text x="${x + barW/2}" y="${height - 15}" text-anchor="middle" font-size="10" fill="#777">${esc(label)}</text></g>`;
  }).join("");
  host.innerHTML = `<div class="chart-scroll"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Графік виторгу">${bars}</svg></div><p class="chart-footnote">Максимум за один ${daily ? "день" : "місяць"}: ${money(max)}</p>`;
}
function renderStatuses(orders) {
  const counts = Object.keys(statusLabels).map(key => ({
    key, label: statusLabels[key], count: orders.filter(o => o.status === key).length
  }));
  const total = orders.length || 1;
  document.querySelector("#status-breakdown").innerHTML = counts.map(s => `
    <div class="status-row">
      <div><span>${s.label}</span><strong>${s.count}</strong></div>
      <div class="status-track"><span style="width:${(s.count / total) * 100}%"></span></div>
    </div>`).join("");
}
function renderTopProducts(orders) {
  const tally = new Map();
  for (const order of orders) {
    const items = Array.isArray(order.items) ? order.items : [];
    for (const item of items) {
      const name = String(item.name || "Товар без назви");
      const entry = tally.get(name) || { quantity: 0, revenue: 0 };
      const qty = Number(item.quantity) || 0;
      entry.quantity += qty;
      entry.revenue += qty * (Number(item.price) || 0);
      tally.set(name, entry);
    }
  }
  const rows = [...tally.entries()].sort((a,b) => b[1].quantity - a[1].quantity).slice(0, 5);
  const host = document.querySelector("#top-products");
  if (!rows.length) {
    host.innerHTML = '<p class="muted">Поки що немає продажів за вибраний період.</p>';
    return;
  }
  host.innerHTML = `<div class="top-products-list">${rows.map(([name, stats], i) => `
    <div class="top-product-row"><span class="top-product-rank">${i + 1}</span><strong>${esc(name)}</strong><span>${stats.quantity} шт.</span><b>${money(stats.revenue)}</b></div>
  `).join("")}</div>`;
}
checkSession();
