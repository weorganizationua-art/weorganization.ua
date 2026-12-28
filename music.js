/* ---------- Кнопка музики внизу ліворуч (для index.html і en.html) ----------
   Музика сама не вмикається: браузери це блокують, та й не всі хочуть звук. Грає по колу, тихо.
   Якщо музику ввімкнули й перейшли на іншу мову — вона грає далі з того самого місця.
   Трек: Komiku — Bleu (альбом “It’s time for adventure”), ліцензія CC0, https://opengameart.org/content/bleu
   Щоб змінити трек, покладіть новий файл у папку audio й впишіть його назву в TRACK. */
(function setupMusic() {
  const TRACK = "audio/bleu.mp3";
  const LOUD = 0.45; // гучність від 0 до 1
  const FADE = 900; // за скільки мс музика з'являється
  const KEY = "mi-music"; // тут пам'ятаємо, на якій секунді грала музика

  // напису на кнопці немає; ці слова чують лише люди з програмами читання з екрана
  const words =
    document.documentElement.lang === "en"
      ? { name: "Music", bad: "Music is unavailable" }
      : { name: "Музика", bad: "Музика зараз недоступна" };

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "music";
  btn.setAttribute("aria-label", words.name);
  btn.innerHTML =
    '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></svg>' +
    '<span class="music__bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';

  const audio = document.createElement("audio");
  audio.className = "music__audio";
  audio.preload = "none"; // файл завантажується лише після натискання
  audio.loop = true;
  audio.src = TRACK;
  document.body.append(btn, audio);

  let on = false;
  let raf = 0;

  // у приватному режимі сховище може бути закрите — тоді просто не запам'ятовуємо
  const store = {
    get() { try { return sessionStorage.getItem(KEY); } catch (e) { return null; } },
    set(v) { try { v === null ? sessionStorage.removeItem(KEY) : sessionStorage.setItem(KEY, v); } catch (e) {} },
  };

  function show() {
    btn.classList.toggle("is-on", on);
    btn.setAttribute("aria-pressed", String(on));
  }
  async function start() {
    cancelAnimationFrame(raf);
    audio.volume = 0;
    try {
      await audio.play();
    } catch (e) {
      if (e.name === "AbortError") return; // встигли вимкнути раніше, ніж заграло
      on = false;
      show();
      if (e.name === "NotAllowedError") return; // браузер чекає натискання — кнопка просто лишається вимкненою
      btn.setAttribute("aria-label", words.bad);
      btn.title = words.bad;
      return;
    }
    const t0 = performance.now();
    (function louder(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / FADE));
      audio.volume = LOUD * k;
      if (k < 1 && on) raf = requestAnimationFrame(louder);
    })(t0);
  }
  function resume() {
    const at = store.get();
    if (at === null) return false;
    audio.currentTime = parseFloat(at) || 0;
    on = true;
    show();
    start();
    return true;
  }
  show();
  resume();

  btn.addEventListener("click", () => {
    on = !on;
    show();
    if (on) start();
    else {
      audio.pause();
      store.set(null);
    }
  });
  // перейшли на іншу вкладку — тиша, повернулися — грає далі
  document.addEventListener("visibilitychange", () => {
    if (!on) return;
    if (document.hidden) audio.pause();
    else start();
  });
  // йдемо на іншу сторінку — запам'ятовуємо секунду
  window.addEventListener("pagehide", () => {
    if (on) store.set(String(audio.currentTime));
    audio.pause();
  });
  // повернулися кнопкою «Назад»: браузер показує сторінку такою, якою ми її лишили
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    if (!resume()) {
      on = false;
      audio.pause();
      show();
    }
  });
})();
