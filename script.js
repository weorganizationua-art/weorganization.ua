// Скрипти сайту ГО «МИ»

// «Печатка» на першому екрані: «ГРОМАДСЬКА • ОРГАНІЗАЦІЯ •» рівно по колу
// і «МИ» в центрі. Скрипт підбирає розмір літер так, щоб напис заповнив усе коло,
// а між словами й крапками були однакові відступи.
const SEAL_RADIUS = 400; // радіус кола у viewBox (див. <path id="seal-path"> в index.html)
const SEAL_GAP_EM = 0.8; // відступ між словами й крапкою, у висотах літери
const MI_WIDTH = 0.5; // яку частину ширини кола займає «МИ» (рахуючи від краю до краю картинки)

function layoutSeal() {
  const seal = document.querySelector(".seal");
  const words = [...document.querySelectorAll("[data-seal-word]")];
  const mi = document.querySelector(".seal__mi");
  if (!seal || !words.length) return;

  const texts = words.map((w) => w.parentElement);
  const circumference = 2 * Math.PI * SEAL_RADIUS;

  // Міряємо слова при розмірі 100 і віднімаємо зайвий проміжок після останньої літери.
  texts.forEach((t) => t.setAttribute("font-size", "100"));
  const letterGap = parseFloat(getComputedStyle(texts[0]).letterSpacing) || 0;
  const widths100 = texts.map((t) => t.getComputedTextLength() - letterGap);
  const sum100 = widths100.reduce((a, b) => a + b, 0);

  // Розмір літер, за якого слова + відступи займають рівно все коло.
  const size = (100 * circumference) / (sum100 + 100 * SEAL_GAP_EM * words.length);
  const gap = SEAL_GAP_EM * size;

  let offset = 0;
  texts.forEach((t, i) => {
    t.setAttribute("font-size", size.toFixed(2));
    words[i].setAttribute("startOffset", offset.toFixed(2));
    offset += (widths100[i] * size) / 100 + gap;
  });

  // «МИ» — заданої ширини й рівно по центру кола. Центруємо саме намальовані
  // літери (а не рядок тексту з запасом під хвостики літер), тому міряємо їх на canvas.
  if (mi) centerMi(mi);
}

function centerMi(mi) {
  const style = getComputedStyle(mi);
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = `${style.fontWeight} 100px ${style.fontFamily}`;
  const m = ctx.measureText(mi.textContent);
  const inkWidth = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  if (!inkWidth) return;

  const k = (1000 * MI_WIDTH) / inkWidth; // у скільки разів збільшити від 100px
  const size = 100 * k;
  const left = m.actualBoundingBoxLeft * k;
  const right = m.actualBoundingBoxRight * k;
  const ascent = m.actualBoundingBoxAscent * k;
  const descent = m.actualBoundingBoxDescent * k;

  mi.setAttribute("font-size", size.toFixed(2));
  mi.style.fontSize = size.toFixed(2) + "px";
  mi.style.textAnchor = "start";
  mi.style.dominantBaseline = "alphabetic";
  mi.setAttribute("x", (500 - (right - left) / 2).toFixed(2));
  mi.setAttribute("y", (500 + (ascent - descent) / 2).toFixed(2));
}

// Меню на телефоні
const toggle = document.querySelector(".menu-toggle");
const nav = document.getElementById("nav");
if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
}

// ---------- Тло в стилі коміксів (halftone) ----------
// Замість гладкого градієнта — темно-зелені крапки на світло-зеленому тлі.
// Де тло має бути темнішим, крапки більші й зливаються; де світлим — дрібні або зникають.
const HALFTONE_CELL = 26; // крок сітки крапок, px (більше — рідші крапки)

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

// Наскільки темним має бути тло на висоті y сторінки: 0 — світлий, 1 — темний.
function halftoneShade(y, marks) {
  const pts = marks;
  if (y <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [y0, s0] = pts[i - 1];
    const [y1, s1] = pts[i];
    if (y <= y1) {
      const t = y1 === y0 ? 1 : (y - y0) / (y1 - y0);
      const e = t * t * (3 - 2 * t); // плавний перехід
      return s0 + (s1 - s0) * e;
    }
  }
  return pts[pts.length - 1][1];
}

let dotsLayer = null; // шар ромбиків на всю висоту сторінки

// ---------- Градієнт, що йде за нами ----------
// Два шари закріплені на екрані: «перший екран» (світло біля «МИ») і «решта сторінок»
// (темніше посередині, де текст). Поки гортаємо перший екран, один плавно переходить в інший.
(function setupSky() {
  if (!document.querySelector(".hero")) return;
  const css = getComputedStyle(document.documentElement);
  const light = hexToRgb(css.getPropertyValue("--lime").trim());
  const dark = hexToRgb(css.getPropertyValue("--lime-dark").trim());
  function layer(marks) {
    const el = document.createElement("div");
    el.className = "sky";
    el.setAttribute("aria-hidden", "true");
    const stops = [];
    for (let p = 0; p <= 100; p += 4) {
      const s = halftoneShade(p, marks);
      stops.push(`rgb(${light.map((v, i) => Math.round(v + (dark[i] - v) * s)).join(",")}) ${p}%`);
    }
    el.style.backgroundImage = `linear-gradient(180deg, ${stops.join(",")})`;
    return el;
  }
  // [висота екрана у %, темрява 0…1]
  const page = layer([[-12, 0.42], [50, 0.93], [112, 0.42]]); // довгі м’які переходи на весь екран
  const first = layer([[0, 1], [48, 0.12], [100, 0.75]]);
  document.body.prepend(page, first);
  function update() {
    const t = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.8)));
    first.style.opacity = 1 - t * t * (3 - 2 * t);
  }
  update();
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
})();

function drawHalftone() {
  const hero = document.querySelector(".hero");
  const about = document.querySelector(".about");
  if (!hero) return; // тло малюємо лише на сторінці з першим екраном
  if (!dotsLayer) {
    dotsLayer = document.createElement("div");
    dotsLayer.className = "page-dots";
    dotsLayer.setAttribute("aria-hidden", "true");
    document.body.prepend(dotsLayer);
  }
  dotsLayer.style.height = "0"; // щоб старий шар не заважав виміряти висоту сторінки

  const width = document.documentElement.clientWidth;
  const height = document.documentElement.scrollHeight;
  const vh = window.innerHeight;

  // Опорні точки: темний верх першого екрана → світло під «МИ» → темно під текстом «Про нас» → світло внизу.
  // Усі переходи (світле↔темне) однакової довжини T і з однаковим згладжуванням,
  // тому жоден не починається різкіше за інший.
  let T = vh * 0.75;
  const marks = [[0, 1]];
  let dotsFade = null; // [звідки, докуди] ромбики плавно зникають
  let dotsGap = null; // [почали зникати, зникли, почали з'являтися, з'явилися]
  let booksFrom = Infinity; // нижче цієї висоти (сторінка «Команда») малюємо книжки
  let booksZone = 1;
  let booksTo = Infinity; // звідси («Проєкти») знову ромбики
  const seal = document.querySelector(".seal");
  const sr = seal ? seal.getBoundingClientRect() : null;
  const miCenter = sr
    ? { x: sr.left + sr.width / 2, y: sr.top + window.scrollY + sr.height / 2, r: sr.width / 2 }
    : null;
  if (about) {
    const aTop = about.offsetTop;
    const aH = about.offsetHeight;
    const riseEnd = aTop + vh * 0.3; // темно вже біля початку тексту
    // Найсвітліша точка першого екрана — рівно на «МИ» в центрі кола:
    // згори до неї тло світлішає, від неї до «Про нас» — темнішає.
    const valley = miCenter ? miCenter.y : riseEnd / 2;
    T = Math.min(T, riseEnd / 2);
    const fallStart = Math.max(riseEnd, aTop + aH - T);
    // Смуги без ромбиків немає: у найсвітлішій точці ромбики лише найдрібніші.
    const MIN_SHADE = 0.12;
    marks.push([valley, MIN_SHADE], [riseEnd, 1], [fallStart, 1]);

    // На «Про нас» під текстом ромбиків немає — вони з'являються ближче до кінця тексту.
    const inner = about.querySelector(".about__inner");
    if (inner) {
      const textEnd = inner.offsetTop + inner.offsetHeight;
      dotsGap = [aTop - vh * 0.25, aTop + vh * 0.05, textEnd - vh * 0.4, textEnd - vh * 0.05];
    }

    // «Команда»: між блоками світлішає, на полароїдах знову темно, унизу сторінки — світло.
    const team = document.querySelector(".team");
    if (team) {
      const tTop = team.offsetTop;
      const tH = team.offsetHeight;
      // Довші, м'якші переходи, ніж на попередніх сторінках.
      const TT = vh * 0.9;
      const between = Math.min(Math.max(fallStart + TT * 0.6, tTop), tTop + tH * 0.2);
      const tRise = Math.min(Math.max(between + TT, tTop + vh * 0.45), tTop + tH * 0.65);
      const tFall = Math.max(tRise, tTop + tH - TT * 0.5); // темне тягнеться майже до самого низу
      marks.push([between, 0.3], [tRise, 0.9], [tFall, 0.9], [tTop + tH, 0.45]);
      // «Проєкти», «Події», «Опитування» й «Контакти»: світліше під заголовком, темніше під папками та книжками
      document.querySelectorAll(".projects, .events, .survey, .contacts").forEach((s) => {
        const top = s.offsetTop;
        const h = s.offsetHeight;
        const rise = top + Math.min(vh * 0.6, h * 0.45);
        marks.push([rise, 0.9], [Math.max(rise, top + h - vh * 0.4), 0.9], [top + h, 0.45]);
      });
      // перехід книжки → ромбики ховається за фотострічкою
      const film = document.querySelector(".film");
      const projects = document.querySelector(".projects");
      if (film) booksTo = film.offsetTop + film.offsetHeight / 2;
      else if (projects) booksTo = projects.offsetTop;
      // тут замість ромбиків — маленькі розкриті книжки
      // перехід ромбики → книжки ховається під біжучими стрічками «Молодь для молоді» / «МИ»
      const rib = document.querySelector(".ribbons");
      if (rib) {
        const rr = rib.getBoundingClientRect();
        booksFrom = rr.top + window.scrollY + rr.height / 2;
        booksZone = rr.height * 0.35;
      } else {
        booksFrom = between;
        booksZone = vh * 0.4;
      }
    } else {
      marks.push([fallStart + T, 0]);
    }
  } else {
    marks.push([T, 0]);
  }

  // телефони не малюють надто великі полотна, тому на довгій сторінці зменшуємо чіткість
  const maxArea = width <= 760 ? 16e6 : 48e6;
  const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(maxArea / (width * height)), 16000 / height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  const css = getComputedStyle(document.documentElement);
  const light = hexToRgb(css.getPropertyValue("--lime").trim());
  const dark = hexToRgb(css.getPropertyValue("--lime-dark").trim());

  // 1) Плавний градієнт не малюємо на полотні: він закріплений на екрані й іде за нами
  //    під час гортання (setupSky). На полотні лише сяйво й ромбики, що гортаються зі сторінкою.

  // М'яке світле сяйво навколо «МИ» — центр кола найсвітліший на екрані.
  if (miCenter) {
    const glow = ctx.createRadialGradient(miCenter.x, miCenter.y, 0, miCenter.x, miCenter.y, miCenter.r * 1.3);
    const lighter = light.map((v) => Math.round(v + (255 - v) * 0.3));
    glow.addColorStop(0, `rgba(${lighter.join(",")},0.9)`);
    glow.addColorStop(0.5, `rgba(${lighter.join(",")},0.35)`);
    glow.addColorStop(1, `rgba(${lighter.join(",")},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  // 2) Поверх — рідкі дрібні крапки в стилі коміксів, найпомітніші в зонах переходу.
  // Сітка під кутом 45°, як у друкованих коміксах: кожен другий ряд зсунутий на пів кроку.
  ctx.fillStyle = `rgb(${dark.join(",")})`;
  const step = HALFTONE_CELL;
  const rowStep = step / 2;
  const maxR = step * 0.24; // ромбики дрібні й не зливаються
  for (let row = 0, y = 0; y <= height + step; row++, y += rowStep) {
    const shade = halftoneShade(y, marks);
    let fade = 1;
    if (dotsGap) {
      const [a0, a1, b0, b1] = dotsGap;
      const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
      if (y > a0 && y < b1) fade = Math.max(1 - ss((y - a0) / (a1 - a0)), ss((y - b0) / (b1 - b0)));
    }
    if (dotsFade) {
      const t = Math.min(1, Math.max(0, (y - dotsFade[0]) / (dotsFade[1] - dotsFade[0])));
      fade = 1 - t * t * (3 - 2 * t);
    }
    const r = maxR * Math.sqrt(shade) * fade;
    if (r < 0.5) continue;
    const shift = row % 2 ? step / 2 : 0;
    // плавний перехід: ромбики поступово зменшуються, а книжки так само поступово з'являються
    let tb = (y - (booksFrom - booksZone)) / (2 * booksZone);
    tb = Math.min(1, Math.max(0, tb));
    tb = tb * tb * (3 - 2 * tb);
    let te = Math.min(1, Math.max(0, (y - (booksTo - vh * 0.2)) / (vh * 0.4)));
    tb *= 1 - te * te * (3 - 2 * te);
    const rd = r * (1 - tb); // ромбик
    const rb = r * tb; // книжка
    ctx.beginPath();
    for (let x = shift; x <= width + step; x += step) {
      if (rb >= 0.5) {
        // розкрита книжка: дві сторінки, що сходяться до корінця
        const b = rb * 1.15;
        const g = b * 0.12; // щілина-корінець
        ctx.moveTo(x - g, y - b * 0.45);
        ctx.quadraticCurveTo(x - b * 0.7, y - b * 0.85, x - b * 1.35, y - b * 0.6);
        ctx.lineTo(x - b * 1.35, y + b * 0.55);
        ctx.quadraticCurveTo(x - b * 0.7, y + b * 0.3, x - g, y + b * 0.7);
        ctx.closePath();
        ctx.moveTo(x + g, y - b * 0.45);
        ctx.quadraticCurveTo(x + b * 0.7, y - b * 0.85, x + b * 1.35, y - b * 0.6);
        ctx.lineTo(x + b * 1.35, y + b * 0.55);
        ctx.quadraticCurveTo(x + b * 0.7, y + b * 0.3, x + g, y + b * 0.7);
        ctx.closePath();
      }
      if (rd >= 0.5) {
        // ромбик
        ctx.moveTo(x, y - rd);
        ctx.lineTo(x + rd, y);
        ctx.lineTo(x, y + rd);
        ctx.lineTo(x - rd, y);
        ctx.closePath();
      }
    }
    ctx.fill();
  }

  dotsLayer.style.height = height + "px";
  dotsLayer.style.backgroundImage = `url(${canvas.toDataURL("image/png")})`;
  dotsLayer.style.backgroundSize = `${width}px ${height}px`;
}

// ---------- Вступ «Ми — команда…» на всю ширину ----------
// Підбираємо найбільший розмір шрифту, за якого текст вміщається в задану кількість
// рядків. Тоді кожен рядок майже повний, і вирівнювання по ширині не дає великих дірок.
function fitLead() {
  const lead = document.querySelector(".about__lead");
  if (!lead) return;
  // На телефоні рядки короткі — розтягування дає дірки, тому там звичайний текст.
  if (window.innerWidth <= 760) {
    lead.style.fontSize = "";
    return;
  }
  const lines = 3;
  const lineCount = () => Math.round(lead.offsetHeight / parseFloat(getComputedStyle(lead).lineHeight));

  let lo = 16;
  let hi = 160;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    lead.style.fontSize = mid + "px";
    if (lineCount() <= lines) lo = mid;
    else hi = mid;
  }
  // 0.7 — зменшення шрифту відносно «рівно в три рядки»
  lead.style.fontSize = (Math.floor(lo * 10) / 10) * 0.7 + "px";
}

// ---------- Проявлення слів вступу під час прокрутки ----------
// Кожне слово загортаємо в <span>; що далі прокручено, то більше слів «загоряється».
function setupReveal() {
  const el = document.querySelector("[data-reveal]");
  if (!el) return [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    const parts = node.textContent.split(/(\s+)/);
    const frag = document.createDocumentFragment();
    parts.forEach((p) => {
      if (!p) return;
      if (/^\s+$/.test(p)) {
        frag.appendChild(document.createTextNode(p));
      } else {
        const span = document.createElement("span");
        span.className = "reveal-word";
        span.textContent = p;
        frag.appendChild(span);
      }
    });
    node.parentNode.replaceChild(frag, node);
  });
  return [...el.querySelectorAll(".reveal-word")];
}

const revealWords = setupReveal();

function updateReveal() {
  if (!revealWords.length) return;
  const lead = revealWords[0].closest("[data-reveal]");
  const r = lead.getBoundingClientRect();
  const vh = window.innerHeight;
  // починає проявлятися, коли вступ у нижній частині екрана, і повністю — коли він у верхній третині
  const start = vh * 0.9;
  const end = vh * 0.35;
  const progress = Math.min(1, Math.max(0, (start - r.top) / (start - end)));
  const on = Math.round(progress * revealWords.length);
  revealWords.forEach((w, i) => w.classList.toggle("is-on", i < on));
}

window.addEventListener("scroll", updateReveal, { passive: true });
function layoutAll() {
  layoutSeal();
  fitLead();
  updateReveal();
  drawHalftone();
}

let resizeTimer;
layoutAll();
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(layoutAll);
}
window.addEventListener("resize", () => {
  layoutSeal();
  clearTimeout(resizeTimer);
  fitLead();
  updateReveal();
  resizeTimer = setTimeout(drawHalftone, 150);
});

// ---------- Віконце з інформацією про учасника ----------
// Натиск на полароїд відкриває <dialog> з фото, ім'ям, роллю та розповіддю
// (роль і розповідь беруться з атрибутів data-role / data-bio у картки).
(function setupPersonDialog() {
  const dlg = document.getElementById("person");
  if (!dlg || typeof dlg.showModal !== "function") return;
  const photo = dlg.querySelector(".person__photo");
  const name = dlg.querySelector(".person__name");
  const role = dlg.querySelector(".person__role");
  const bio = dlg.querySelector(".person__bio");
  const quote = dlg.querySelector(".person__quote");

  function open(card) {
    const img = card.querySelector(".member__photo img");
    const initial = card.querySelector(".member__photo--empty span");
    photo.innerHTML = "";
    if (img) {
      const big = img.cloneNode();
      big.removeAttribute("loading");
      // кадр у віконці: --dx/--dy — куди наближаємо, --dz — наскільки (задано в style картки)
      ["--dx", "--dy", "--dz"].forEach((v) => big.style.setProperty(v, card.style.getPropertyValue(v)));
      photo.appendChild(big);
      photo.classList.remove("person__photo--empty");
    } else {
      photo.textContent = initial ? initial.textContent : "";
      photo.classList.add("person__photo--empty");
    }
    name.innerHTML = card.querySelector(".member__name").innerHTML; // ім'я зверху, прізвище знизу
    role.textContent = card.dataset.role || "";
    role.hidden = !card.dataset.role;
    // кожен рядок data-quote — окремий абзац цитати
    quote.replaceChildren(
      ...(card.dataset.quote || "").split("\n").map((text) => {
        const p = document.createElement("p");
        p.textContent = text.trim();
        return p;
      })
    );
    quote.hidden = !card.dataset.quote;
    // кожен рядок data-bio — окремий пункт списку
    const facts = (card.dataset.bio || "").split("\n").map((s) => s.trim()).filter(Boolean);
    bio.classList.toggle("person__bio--empty", !facts.length);
    bio.replaceChildren(
      ...(facts.length ? facts : ["Скоро тут з'явиться розповідь про цю людину."]).map((text) => {
        const li = document.createElement("li");
        li.textContent = text;
        return li;
      })
    );
    dlg.showModal();
    dlg.scrollTop = 0;
  }

  document.querySelectorAll(".member").forEach((card) => {
    card.addEventListener("click", () => open(card));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open(card);
      }
    });
  });

  dlg.querySelector(".person__close").addEventListener("click", () => dlg.close());
  // клік по затемненню навколо віконця — теж закриває
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) dlg.close();
  });
})();

// ---------- Перехід на «Команду» показує й біжучі стрічки ----------
// Відступ прокрутки для #team рахуємо так, щоб угорі екрана було видно стрічки
// «МИ» / «Молодь для молоді», але щоб полароїди внизу при цьому не обрізалися.
(function teamScrollMargin() {
  const team = document.querySelector(".team");
  const rib = document.querySelector(".ribbons");
  if (!team || !rib) return;
  function update() {
    const t = team.getBoundingClientRect().top;
    const ribUp = t - rib.getBoundingClientRect().top; // наскільки стрічки вище за початок «Команди»
    const cards = [...team.querySelectorAll(".member")].map((m) => m.getBoundingClientRect().bottom - t);
    const cardsDown = cards.length ? Math.max(...cards) : 0;
    const room = window.innerHeight - cardsDown - 16; // скільки місця лишається над «Командою»
    team.style.scrollMarginTop = Math.max(0, Math.min(ribUp + 8, room)) + "px";
  }
  update();
  window.addEventListener("resize", update);
  window.addEventListener("load", update);
})();

// ---------- Папки з проєктами ----------
// Відкрита папка лежить спереду (--d: 0), решта — за нею. Після натиску папки, що лежать
// перед обраною, плавно з'їжджають униз і тануть, обрана стає на їхнє місце,
// а вони так само плавно виринають уже позаду неї.
(function setupFolders() {
  const box = document.querySelector(".folders");
  if (!box) return;
  let order = [...box.querySelectorAll(".folder")];
  let busy = false;
  let next = null; // натиснули під час руху — перемкнемо одразу після нього
  box.style.setProperty("--n", order.length);

  const setOpen = (f, open) => {
    f.querySelector("button").setAttribute("aria-expanded", String(open));
    f.querySelector(".folder__body").setAttribute("aria-hidden", String(!open));
  };
  function place() {
    order.forEach((f, d) => {
      f.style.setProperty("--d", d);
      f.style.setProperty("--z", 20 - d);
      setOpen(f, d === 0);
    });
  }

  async function open(f) {
    if (busy) {
      next = f;
      return;
    }
    const i = order.indexOf(f);
    if (i === 0) return;
    const front = order.slice(0, i);
    order = [f, ...front, ...order.slice(i + 1)];
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      place();
      return;
    }
    busy = true;
    const peek = parseFloat(getComputedStyle(box).getPropertyValue("--peek"));
    const at = (d, shift) => `translateY(${-d * peek + shift}px)`;

    // 1) передні папки з'їжджають і тануть, обрана тим часом стає на місце
    setOpen(f, true);
    f.style.setProperty("--d", 0);
    front.forEach((x) => (x.style.transition = "none"));
    const out = front.map((x, d) =>
      x.animate(
        [{ transform: at(d, 0), opacity: 1 }, { transform: at(d, 70), opacity: 0 }],
        { duration: 420, easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "forwards" }
      )
    );
    await Promise.allSettled(out.map((a) => a.finished));

    // 2) поки їх не видно, кладемо їх назад — і вони виринають позаду
    place();
    const back = front.map((x, k) =>
      x.animate(
        [{ transform: at(k + 1, 30), opacity: 0 }, { transform: at(k + 1, 0), opacity: 1 }],
        { duration: 420, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" }
      )
    );
    out.forEach((a) => a.cancel());
    await Promise.allSettled(back.map((a) => a.finished));
    front.forEach((x) => (x.style.transition = ""));
    busy = false;
    if (next) {
      const n = next;
      next = null;
      open(n);
    }
  }

  order.forEach((f) => f.addEventListener("click", () => open(f)));
  place();
})();

// ---------- Фотострічка ----------
// Повторюємо кадри ще двічі, щоб плівка рухалася по колу без розривів (навіть на широких екранах).
(function setupFilm() {
  const track = document.querySelector(".film__track");
  if (!track) return;
  const frames = [...track.children];
  track.style.setProperty("--frames", frames.length);
  track.style.setProperty("--wides", frames.filter((f) => f.classList.contains("film__frame--wide")).length);
  // копій стільки, щоб плівки вистачало на весь екран навіть із кількома фото (180 — найменший крок кадру)
  const screenWidth = Math.max(window.innerWidth, screen.width, 2560) * 1.1;
  const copies = Math.ceil(screenWidth / (frames.length * 180)) + 1;
  for (let i = 0; i < copies; i++) {
    frames.forEach((f) => {
      const copy = f.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      track.appendChild(copy);
    });
  }
  track.classList.add("is-running");
})();

/* ---------- Замкнена книжка: смикається при наведенні або дотику, але не відкривається ---------- */
(function setupLockedBooks() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll(".closed-book").forEach((book) => {
    const tug = () => book.classList.add("is-tugged");
    book.addEventListener("pointerenter", tug);
    book.addEventListener("click", tug);
    // найдовше гойдається замок: коли він спинився, книжку можна смикнути знову
    book.addEventListener("animationend", (e) => {
      if (e.animationName === "lock-swing") book.classList.remove("is-tugged");
    });
  });
})();

/* ---------- Розповіді про країни: кнопка з data-story відкриває віконце з таким id ---------- */
(function setupStories() {
  document.querySelectorAll("[data-story]").forEach((btn) => {
    const dlg = document.getElementById(btn.dataset.story);
    if (!dlg || typeof dlg.showModal !== "function") return;
    btn.addEventListener("click", () => {
      dlg.showModal();
      dlg.scrollTop = 0;
    });
    dlg.querySelector(".story__close").addEventListener("click", () => dlg.close());
    // клік по затемненню навколо віконця — теж закриває
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close();
    });
  });
})();

/* ---------- Перехід «А що думаєш ти?»: кожна бульбашка вискакує у свій момент гортання ----------
   Гортаємо вниз — бульбашки з'являються одна за одною, вертаємося вгору — так само ховаються. */
(function setupAsk() {
  const ask = document.querySelector(".ask");
  if (!ask || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const items = [...ask.querySelectorAll(".ask__row")].flatMap((row) =>
    [...row.children].map((el, i) => ({ el, row, i }))
  );
  let queued = false;
  function update() {
    queued = false;
    const vh = window.innerHeight;
    const narrow = window.innerWidth <= 960; // бульбашки одна під одною
    items.forEach(({ el, row, i }) => {
      // місце в розкладці, без зсуву від самої анімації
      const y = row.getBoundingClientRect().top + el.offsetTop - row.offsetTop;
      const line = vh * (0.86 - (narrow ? 0 : i * 0.06));
      if (y < line) el.classList.add("is-in");
      else if (y > line + 24) el.classList.remove("is-in"); // запас, щоб не блимало на межі
    });
  }
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }
  ask.classList.add("is-live");
  update();
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  window.addEventListener("load", queue);
})();

/* ---------- Куди переносить меню «Проєкти» й «Події» ----------
   «Проєкти» — одразу на папки, без заголовка. «Події» — нижче, щоб першу книжку було видно цілою:
   заголовок лишається вгорі, лише якщо книжка вміщається під ним. */
(function sectionScrollMargins() {
  function setup(section, target, place) {
    if (!section || !target) return;
    const title = section.querySelector(".team__title");
    function update() {
      const top = section.getBoundingClientRect().top;
      const t = title.getBoundingClientRect();
      const box = target.getBoundingClientRect();
      // place повертає, на якій висоті екрана має опинитися верх папок чи книжки
      const y = place(box.height, box.top - t.top, box.top - t.bottom);
      section.style.scrollMarginTop = Math.round(y - (box.top - top)) + "px";
    }
    update();
    window.addEventListener("resize", update);
    window.addEventListener("load", update);
    if (document.fonts) document.fonts.ready.then(update);
  }
  const projects = document.querySelector("#projects");
  const events = document.querySelector("#events");
  setup(projects, projects && projects.querySelector(".folders"), (h, fromTitleTop, fromTitleBottom) =>
    Math.max(12, Math.min((window.innerHeight - h) / 2, fromTitleBottom - 8))
  );
  setup(events, events && events.querySelector(".book"), (h, fromTitleTop) =>
    fromTitleTop + 24 + h + 12 <= window.innerHeight
      ? fromTitleTop + 24
      : Math.max(12, Math.min((window.innerHeight - h) / 2, 40))
  );
})();

/* ---------- Стрілочка внизу праворуч: меню сторінок ---------- */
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

/* ---------- Пошта: натиснули — адреса скопіювалася ---------- */
(function setupCopy() {
  // запасний спосіб для старих браузерів і сторінок без https
  function copyOld(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.readOnly = true;
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
    document.body.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (err) {}
    area.remove();
    return ok;
  }
  document.querySelectorAll("[data-copy]").forEach((link) => {
    const done = link.querySelector(".reach__done");
    let timer;
    link.addEventListener("click", async (e) => {
      e.preventDefault();
      let ok = false;
      try {
        await navigator.clipboard.writeText(link.dataset.copy);
        ok = true;
      } catch (err) {
        ok = copyOld(link.dataset.copy);
        link.focus({ preventScroll: true });
      }
      if (!ok) {
        location.href = link.href; // скопіювати не вийшло — відкриваємо поштову програму
        return;
      }
      done.textContent = "Скопійовано!";
      link.classList.add("is-copied");
      clearTimeout(timer);
      timer = setTimeout(() => {
        link.classList.remove("is-copied");
        setTimeout(() => {
          if (!link.classList.contains("is-copied")) done.textContent = "";
        }, 250);
      }, 2000);
    });
  });
})();

// ---------- «Долучитися»: Google Форма у віконці ----------
// Посилання на форму — в index.html, в атрибуті data-join кнопки «Долучитися».
// Форму завантажуємо лише після натиску; закрите віконце зберігає вже введений текст.
(function setupJoin() {
  const btn = document.querySelector("[data-join]");
  const dlg = document.getElementById("join");
  if (!btn || !dlg || typeof dlg.showModal !== "function") return;
  const body = dlg.querySelector(".join__body");
  let loaded = "";

  btn.addEventListener("click", (e) => {
    const url = btn.dataset.join.trim();
    if (!url) return; // форми ще немає — звичайний перехід до «Про нас»
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (loaded !== url) {
      loaded = url;
      dlg.classList.remove("is-ready");
      dlg.querySelector(".join__tab").href = url;
      const old = body.querySelector("iframe");
      if (old) old.remove();
      const frame = document.createElement("iframe");
      const src = new URL(url);
      src.searchParams.set("embedded", "true");
      frame.title = "Форма «Долучитися»";
      frame.addEventListener("load", () => dlg.classList.add("is-ready"));
      frame.src = src.href;
      body.appendChild(frame);
    }
    dlg.showModal();
  });

  dlg.querySelector(".join__close").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) dlg.close();
  });
})();

// Сторінка може вирости вже після малювання тла (дозавантажились шрифти чи фото) —
// тоді домальовуємо ромбики до самого низу.
if ("ResizeObserver" in window) {
  let growTimer;
  new ResizeObserver(() => {
    clearTimeout(growTimer);
    growTimer = setTimeout(() => {
      if (!dotsLayer) return;
      if (Math.abs(document.body.offsetHeight - dotsLayer.offsetHeight) > 2) drawHalftone();
    }, 200);
  }).observe(document.body);
}
