/* ---------- Стрілочка внизу праворуч: меню сторінок (для index.html і en.html) ---------- */
(function setupJump() {
  const btn = document.querySelector(".to-top");
  const menu = document.querySelector(".jump");
  if (!btn || !menu) return;
  const links = [...menu.querySelectorAll("a")];

  // сторінка, яка зараз займає середину екрана
  function markCurrent() {
    let current = links[0];
    links.forEach((a) => {
      const s = a.hash.length > 1 && document.querySelector(a.hash);
      if (s && s.getBoundingClientRect().top <= window.innerHeight / 2) current = a;
    });
    links.forEach((a) => (a === current ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  }
  function toggle(open) {
    if (open) markCurrent();
    menu.classList.toggle("is-open", open);
    btn.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", String(open));
  }
  const isOpen = () => menu.classList.contains("is-open");

  function update() {
    const shown = window.scrollY > window.innerHeight * 0.6;
    btn.classList.toggle("is-shown", shown);
    if (isOpen()) shown ? markCurrent() : toggle(false);
  }
  update();
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);

  btn.addEventListener("click", () => toggle(!isOpen()));
  menu.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    toggle(false);
    if (!a.hasAttribute("data-top")) return; // решту переносить саме посилання
    e.preventDefault();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
    // прибираємо #events тощо з адреси, щоб після оновлення сторінка відкрилася згори
    history.replaceState(null, "", location.pathname + location.search);
  });
  // натиснули повз меню або Esc — закриваємо
  document.addEventListener("pointerdown", (e) => {
    if (isOpen() && !menu.contains(e.target) && !btn.contains(e.target)) toggle(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !isOpen()) return;
    toggle(false);
    btn.focus();
  });
})();
