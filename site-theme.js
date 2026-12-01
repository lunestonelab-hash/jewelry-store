(function () {
  const root = document.documentElement;
  const defaults = {
    headingFont: "Cormorant Garamond", bodyFont: "Montserrat",
    background: "#FAF9F6", text: "#222222", muted: "#666666",
    button: "#292929", buttonText: "#FFFFFF", soft: "#EFEDE8", line: "#E5E5E5"
  };
  const fontLink = document.createElement("link");
  fontLink.rel = "stylesheet";
  fontLink.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Montserrat:wght@400;500;600&family=Playfair+Display:wght@400;500;600&family=Inter:wght@400;500;600&family=Lato:wght@400;500;600&display=swap";
  document.head.appendChild(fontLink);

  function applyTheme(saved) {
    const t = { ...defaults, ...(saved || {}) };
    root.style.setProperty("--page-bg", t.background);
    root.style.setProperty("--text-color", t.text);
    root.style.setProperty("--muted-text", t.muted);
    root.style.setProperty("--button-bg", t.button);
    root.style.setProperty("--button-text", t.buttonText);
    root.style.setProperty("--soft-bg", t.soft);
    root.style.setProperty("--line-color", t.line);
    root.style.setProperty("--heading-font", `"${t.headingFont}", Georgia, serif`);
    root.style.setProperty("--body-font", `"${t.bodyFont}", Arial, sans-serif`);
  }
  applyTheme(defaults);

  // STORE_CONFIG is declared by config.js and is shared with later classic scripts.
  try {
    if (window.supabase && typeof STORE_CONFIG !== "undefined" &&
        STORE_CONFIG.SUPABASE_URL && STORE_CONFIG.SUPABASE_ANON_KEY) {
      const client = window.supabase.createClient(
        STORE_CONFIG.SUPABASE_URL, STORE_CONFIG.SUPABASE_ANON_KEY
      );
      client.from("site_settings").select("theme").eq("id", 1).maybeSingle()
        .then(({ data, error }) => {
          if (!error && data && data.theme) applyTheme(data.theme);
        })
        .catch(error => console.warn("Не вдалося завантажити загальний стиль LUNÉ:", error));
    }
  } catch (error) {
    console.warn("Загальний стиль LUNÉ використовує стандартні налаштування:", error);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const current = location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".site-header nav a").forEach(link => {
      if (link.getAttribute("href") === current) link.setAttribute("aria-current", "page");
    });
    const year = document.querySelector("#year");
    if (year) year.textContent = new Date().getFullYear();
  });
})();