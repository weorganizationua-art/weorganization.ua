// Скрипти сайту ГО «МИ»

// «Печатка» на першому екрані: «ГРОМАДСЬКА • ОРГАНІЗАЦІЯ •» рівно по колу
// і «МИ» в центрі. Скрипт підбирає розмір літер так, щоб напис заповнив усе коло,
// а між словами й крапками були однакові відступи.
const SEAL_RADIUS = 400; // радіус кола у viewBox (див. <path id="seal-path"> в index.html)
const SEAL_GAP_EM = 0.8; // відступ між словами й крапкою, у висотах літери
const MI_WIDTH = 0.5; // яку частину ширини кола займає «МИ» (рахуючи від краю до краю картинки)

const SEAL_LETTER_EM = 0.22; // проміжок між літерами, у розмірах літери
let sealWords; // слова й крапки з index.html

// Кожну літеру ставимо на коло окремо, з власним поворотом. Напис по кривій (textPath)
// Safari на iPhone міряє інакше, і слова з крапками там налазили одне на одне.
function layoutSeal() {
  const ring = document.querySelector(".seal__ring");
  const mi = document.querySelector(".seal__mi");
  if (!ring) return;
  sealWords = sealWords || [...ring.querySelectorAll("[data-seal-word]")].map((w) => w.textContent.trim());

  const sample = ring.querySelector(".seal__text");
  const style = getComputedStyle(sample);
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = `${style.fontWeight} 100px ${style.fontFamily}`;
  const width = (s) => ctx.measureText(s).width;

  // Ширина слів при розмірі 100 разом із проміжками між літерами.
  const step = 100 * SEAL_LETTER_EM;
  const widths100 = sealWords.map((w) => width(w) + step * (w.length - 1));
  const sum100 = widths100.reduce((a, b) => a + b, 0);

  // Розмір літер, за якого слова + відступи займають рівно все коло.
  const circumference = 2 * Math.PI * SEAL_RADIUS;
  const size = (100 * circumference) / (sum100 + 100 * SEAL_GAP_EM * sealWords.length);
  const k = size / 100;

  const letters = [];
  let start = 0; // де на колі починається слово
  sealWords.forEach((word, w) => {
    [...word].forEach((ch, i) => {
      const middle = start + (width(word.slice(0, i + 1)) - width(ch) / 2 + step * i) * k;
      const angle = (middle / circumference) * 360 - 90; // напис починається з лівого краю кола
      const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
      t.setAttribute("class", "seal__text");
      t.setAttribute("x", "500");
      t.setAttribute("y", String(500 - SEAL_RADIUS));
      t.setAttribute("text-anchor", "middle");
      t.setAttribute("font-size", size.toFixed(2));
      t.setAttribute("transform", `rotate(${angle.toFixed(3)} 500 500)`);
      t.textContent = ch;
      letters.push(t);
    });
    start += (widths100[w] + 100 * SEAL_GAP_EM) * k;
  });
  ring.replaceChildren(...letters);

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
  // вибрали розділ або мову — меню закривається
  nav.addEventListener("click", (e) => {
    if (!e.target.closest("a")) return;
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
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
  const dark = hexToRgb(css.getPropertyValue("--sky-dark").trim());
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
      // «Проєкти», «Події», «Опитування», «Партнери» й «Контакти»: світліше під заголовком, темніше під папками та книжками
      document.querySelectorAll(".projects, .events, .survey, .partners, .contacts").forEach((s) => {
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
  const dark = hexToRgb(css.getPropertyValue("--dots").trim());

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
// коло з'являється, коли завантажився шрифт (або за секунду, якщо інтернет повільний)
(function showSeal() {
  const seal = document.querySelector(".seal");
  if (!seal) return;
  const show = () => seal.classList.add("is-ready");
  setTimeout(show, 1000);
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('300 20px "Inter Tight"', "ГО"), document.fonts.load('900 20px "Inter Tight"', "МИ")]).then(() => {
      layoutSeal();
      show();
    }, show);
  } else show();
})();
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
      big.removeAttribute("srcset"); // у віконці фото велике, тож беремо повний файл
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
    if (!f.matches(".folder--locked")) f.querySelector("button").setAttribute("aria-expanded", String(open));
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

  // папка з класом folder--locked лежить позаду й не відкривається
  order.filter((f) => !f.matches(".folder--locked")).forEach((f) => f.addEventListener("click", () => open(f)));
  place();
})();

// ---------- Фотострічка ----------
// Повторюємо кадри ще двічі, щоб плівка рухалася по колу без розривів (навіть на широких екранах).
(function setupFilm() {
  const track = document.querySelector(".film__track");
  if (!track) return;
  const frames = [...track.children];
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

  // Плівка сама їде праворуч, а рукою (мишкою, пальцем, тачпадом) її можна гортати в обидва боки.
  // Відпустили — вона ще трохи котиться за рухом руки й плавно повертається до свого ходу.
  const strip = track.parentElement;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let loop = 0; // довжина одного набору фото
  let x = 0; // зсув плівки, завжди в межах одного набору: від -loop до 0
  let speed = 0; // px за мс
  let held = false;
  let handX = 0;
  let handTime = 0;
  let last = 0;
  let raf = 0;

  const measure = () => {
    const next = track.children[frames.length].offsetLeft - track.children[0].offsetLeft;
    x = loop ? (x / loop) * next : -next;
    loop = next;
  };
  const cruise = () => (calm.matches ? 0 : loop / (frames.length * 6000)); // 6 секунд на кадр
  const shift = (dx) => {
    x = ((x + dx) % loop) - loop;
    x %= loop;
    track.style.transform = `translate3d(${x}px, 0, 0)`;
  };
  const tick = (now) => {
    const dt = Math.min(now - last, 50);
    last = now;
    if (!held) {
      speed += (cruise() - speed) * (1 - Math.exp(-dt / 450));
      shift(speed * dt);
    }
    raf = requestAnimationFrame(tick);
  };

  strip.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    held = true;
    speed = 0;
    handX = e.clientX;
    handTime = e.timeStamp;
    strip.setPointerCapture(e.pointerId);
    strip.classList.add("is-held");
  });
  strip.addEventListener("pointermove", (e) => {
    if (!held || !e.isPrimary) return;
    const dx = e.clientX - handX;
    const dt = Math.max(e.timeStamp - handTime, 1);
    handX = e.clientX;
    handTime = e.timeStamp;
    shift(dx);
    speed += (dx / dt - speed) * Math.min(1, dt / 40); // згладжена швидкість руки
  });
  const release = (e) => {
    if (!held || !e.isPrimary) return;
    held = false;
    strip.classList.remove("is-held");
    // рука зупинилася перед тим, як відпустити, або сторінку гортають угору-вниз — не котимо
    if (e.type === "pointercancel" || e.timeStamp - handTime > 80) speed = 0;
    speed = Math.max(-3, Math.min(3, speed));
  };
  strip.addEventListener("pointerup", release);
  strip.addEventListener("pointercancel", release);
  strip.addEventListener("dragstart", (e) => e.preventDefault()); // щоб не «витягувалося» саме фото
  strip.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // звичайне гортання сторінки
    e.preventDefault();
    shift(-e.deltaX);
  }, { passive: false });

  measure();
  shift(0);
  window.addEventListener("resize", () => { measure(); shift(0); });
  // рухаємо плівку лише тоді, коли її видно
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(raf);
    if (!entry.isIntersecting) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }).observe(strip);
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
    const title = section.querySelector(".team__title, .events__ribbon");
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
  setup(events, events && events.querySelector(".books"), (h, fromTitleTop) =>
    fromTitleTop + 24 + h + 12 <= window.innerHeight
      ? fromTitleTop + 24
      : Math.max(12, Math.min((window.innerHeight - h) / 2, 40))
  );
})();


/* ---------- Пошта й «Поділитися з другом»: натиснули — адреса скопіювалася ---------- */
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
      // «Поділитися з другом»: на телефоні — меню із застосунками, на комп'ютері копіюємо адресу
      if (link.dataset.share && navigator.share && matchMedia("(pointer: coarse)").matches) {
        try {
          await navigator.share({ title: document.title, text: link.dataset.share, url: link.dataset.copy });
          return;
        } catch (err) {
          if (err.name === "AbortError") return; // людина сама закрила меню
        }
      }
      let ok = false;
      try {
        await navigator.clipboard.writeText(link.dataset.copy);
        ok = true;
      } catch (err) {
        ok = copyOld(link.dataset.copy);
        link.focus({ preventScroll: true });
      }
      if (!ok && link.dataset.share) {
        window.prompt("Скопіюйте посилання:", link.dataset.copy);
        return;
      }
      if (!ok) {
        location.href = link.href; // скопіювати не вийшло — відкриваємо поштову програму
        return;
      }
      done.textContent = link.dataset.done || "Скопійовано!";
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
// Працює для кожної кнопки з data-join; посилання на форму — в її href (index.html).
// Форму завантажуємо лише після натиску; закрите віконце зберігає вже введений текст.
(function setupJoin() {
  const btns = document.querySelectorAll("[data-join]");
  const dlg = document.getElementById("join");
  if (!btns.length || !dlg || typeof dlg.showModal !== "function") return;
  const body = dlg.querySelector(".join__body");
  let loaded = "";

  const open = (e) => {
    const url = e.currentTarget.href;
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const from = e.currentTarget.closest("dialog"); // натиснули у віконці «Вагаєшся?» — спершу закриваємо його
    if (from) from.close();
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
  };
  btns.forEach((btn) => btn.addEventListener("click", open));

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

/* ---------- Події: одна книжка, яку гортають і закривають ----------
   Гортати можна стрілками під книжкою, змахом пальця чи мишки вбік або натиском мишкою на сторінку.
   Перед першою подією — обкладинка: якщо гортати назад, книжка закривається. */
(function setupBook() {
  const book = document.querySelector(".book");
  const nav = document.querySelector(".book-nav");
  if (!book || !nav) return;
  const spreads = [...book.querySelectorAll(".book__spread")];
  const cover = book.querySelector(".book__cover");
  const leftHalf = book.querySelector(".book__half--left");
  const now = nav.querySelector(".book-nav__now");
  const closeBtn = nav.querySelector(".book-nav__close");
  const openBtn = document.querySelector(".book-open");
  const topRings = book.querySelector(".book__rings--top");
  const [prevBtn, nextBtn] = nav.querySelectorAll("[data-turn]");
  const page = (i, side) => spreads[i].querySelector(".book__page--" + side);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;
  let closed = false;
  let turning = false;

  // поки подія лише одна, стрілочки не потрібні; додасте другий розворот — вони з'являться самі
  prevBtn.hidden = nextBtn.hidden = spreads.length < 2;

  function mark() {
    const last = current === spreads.length - 1;
    now.textContent = `Подія ${current + 1} з ${spreads.length}`;
    prevBtn.setAttribute("aria-label", current ? "Попередня подія" : "Закрити книжку");
    nextBtn.disabled = last;
    book.classList.toggle("has-next", !closed && !last);
    spreads.forEach((s, i) => (s.inert = closed || i !== current));
  }

  // Усе обертається навколо корінця: кут 0 — лежить праворуч, 180 — ліворуч.
  // Кільце — коло довкола того самого корінця, тож дірки весь час їдуть по кільцю:
  // ближча до корінця частина кільця лишається над аркушем, решта ховається під ним.
  const HOLE = 16; // від корінця до дірок
  const RISE = 8.5; // наскільки кільце вигинається
  const STRIPS = 14; // паперовий аркуш складений із вузьких смужок, тому гнеться
  const LAP = 2; // смужки трохи перекриваються, щоб між ними не було видно швів
  const px = (n) => n + "px";
  const sin = (deg) => Math.sin((deg * Math.PI) / 180);
  const cos = (deg) => Math.cos((deg * Math.PI) / 180);
  const clamp = (n) => Math.min(1, Math.max(0, n));

  // вигин аркуша: корінь повертається рівно, вільний край спершу випереджає його, а наприкінці відстає
  const paper = (p, i) =>
    90 * (1 - Math.cos(Math.PI * p)) +
    (125 * Math.sin(Math.PI * p) * (1 - p / 0.62) * (p > 0.62 ? 1.7 : 1) * i) / (STRIPS - 1);
  // наскільки сторінка чи обкладинка вже піднята під мишкою
  const tiltOf = (el) => {
    const t = getComputedStyle(el).transform;
    if (t === "none") return 0;
    const m = new DOMMatrix(t);
    return (Math.acos(Math.min(1, m.m11 / Math.hypot(m.m11, m.m12, m.m13))) * 180) / Math.PI;
  };

  // Сцена з об'ємними аркушами на час одного руху. t усюди йде від 0 до 1.
  function makeStage(time) {
    // на телефоні книжка — блокнот: аркуш перегортається вгору-вниз, на ПК — убік
    const flat = window.matchMedia("(max-width: 760px)").matches;
    const size = (el) => {
      const s = getComputedStyle(el);
      return { w: parseFloat(s.width), h: parseFloat(s.height) };
    };
    const [f, b] = [size(page(current, "right")), size(page(current, "left"))];
    const pad = getComputedStyle(book);
    const spine = flat ? parseFloat(pad.paddingTop) + b.h : parseFloat(pad.paddingLeft) + b.w;
    const edge = parseFloat(flat ? pad.paddingLeft : pad.paddingTop); // де починається сторінка вздовж корінця
    const count = Math.round(time / 28);
    const steps = Array.from({ length: count + 1 }, (_, i) => i / count);
    const moves = [];
    const extras = [];
    const run = (el, frame) => moves.push(el.animate(steps.map(frame), { duration: time, fill: "both" }));
    const turn = (deg) => (flat ? `rotateX(${deg}deg)` : `rotateY(${-deg}deg)`);
    // дірки їдуть по кільцях, тому все трохи підіймається разом із ними
    const lift = (deg) => `translate${flat ? "X" : "Y"}(${-RISE * sin(deg)}px) `;
    const make = (cls) => {
      const el = document.createElement("div");
      el.className = cls;
      return el;
    };
    const stage = make("book__curl");
    stage.setAttribute("aria-hidden", "true");
    stage.inert = true;
    Object.assign(stage.style, flat ? { top: px(spine), left: px(edge) } : { left: px(spine), top: px(edge) });

    function copyOf(source, box, opacity) {
      const copy = source.cloneNode(true);
      copy.removeAttribute("style");
      copy.querySelectorAll("img").forEach((img) => ((img.loading = "eager"), (img.decoding = "sync")));
      Object.assign(copy.style, { width: px(box.w), height: px(box.h) });
      const shade = make("book__shade");
      copy.append(shade);
      run(shade, (t) => ({ opacity: opacity(t) }));
      return copy;
    }

    // гнучкий аркуш: angle(t, i) — кут i-ї смужки, dim(t) — додаткова тінь від обкладинки
    function addPaper(front, back, angle, dim = () => 0) {
      const strip = Math.ceil((flat ? Math.max(f.h, b.h) : Math.max(f.w, b.w)) / STRIPS); // цілі пікселі, щоб смужки не розсувалися
      function face(source, box, isBack, i) {
        // віконце, крізь яке видно свою частину сторінки
        const pane = make("book__pane" + (isBack ? " book__pane--back" : ""));
        const shift = isBack ? (flat ? box.h : box.w) - (i + 1) * strip - LAP : i * strip;
        Object.assign(pane.style, flat ? { width: px(box.w), height: px(strip + LAP) } : { width: px(strip + LAP), height: px(box.h) });
        const copy = copyOf(source, box, (t) => clamp((isBack ? 0.15 : 0.2) * Math.max(0, sin(angle(t, i))) + dim(t)));
        copy.style[flat ? "top" : "left"] = px(-shift);
        pane.append(copy);
        // на телефоні верхня сторінка довша за нижню: зайва частина висувається, коли аркуш уже перевернувся
        if (isBack && flat && (i + 0.5) * strip > f.h)
          run(pane, (t) => ({ opacity: angle(t, 0) > 88 + 9 * (i - f.h / strip) ? 1 : 0 }));
        return pane;
      }
      let parent = stage;
      for (let i = 0; i < STRIPS; i++) {
        const part = make("book__strip");
        if (i) part.style[flat ? "top" : "left"] = px(strip);
        Object.assign(part.style, flat ? { width: px(f.w), height: px(strip) } : { width: px(strip), height: px(f.h) });
        part.append(face(front, f, false, i), face(back, b, true, i));
        run(part, (t) => ({ transform: i ? turn(angle(t, i) - angle(t, i - 1)) : lift(angle(t, 0)) + turn(angle(t, 0)) }));
        parent.append(part);
        parent = part;
      }
      castShadow((t) => angle(t, STRIPS / 2), [f, b]);
    }

    // тінь від аркуша чи палітурки на сторінках під ними
    function castShadow(angle, boxes) {
      boxes.forEach((box, onLeft) => {
        const cast = make("book__cast" + (onLeft ? " book__cast--left" : ""));
        Object.assign(cast.style, { width: px(box.w), height: px(box.h) });
        Object.assign(cast.style, flat
          ? { left: px(edge), top: px(onLeft ? spine - box.h : spine) }
          : { top: px(edge), left: px(onLeft ? spine - box.w : spine) });
        run(cast, (t) => {
          const a = angle(t);
          const over = Math.max(0, onLeft ? -cos(a) : cos(a));
          return { opacity: 0.75 * Math.sqrt(over) * Math.min(1, 2.2 * Math.max(0, sin(a))), transform: `scale${flat ? "Y" : "X"}(${Math.min(1, 0.35 + 0.85 * over)})` };
        });
        extras.push(cast);
      });
    }

    // тверда палітурка: зовні обкладинка, зсередини — ліва половина книжки, збоку видно товщину картону
    function addBoard(angle, first) {
      const board = make("book__strip book__board");
      board.style[flat ? "left" : "top"] = px(-edge);
      const [out, inn] = [size(cover), size(leftHalf)];
      const front = make("book__pane");
      const back = make("book__pane book__pane--back");
      const rim = make("book__rim");
      [[front, out], [back, inn]].forEach(([el, box]) => Object.assign(el.style, { width: px(box.w), height: px(box.h) }));
      Object.assign(rim.style, flat ? { top: px(out.h - 2), width: px(out.w), height: "4px" } : { left: px(out.w - 2), width: "4px", height: px(out.h) });
      front.append(copyOf(cover, out, (t) => 0.4 * Math.max(0, sin(angle(t)))));
      back.append(copyOf(leftHalf, inn, (t) => 0.14 * Math.max(0, sin(angle(t)))));
      const sheet = copyOf(first, b, (t) => 0.14 * Math.max(0, sin(angle(t)))); // перша сторінка лежить на звороті обкладинки
      Object.assign(sheet.style, flat ? { top: "auto", bottom: 0, left: px(edge) } : { left: "auto", right: 0, top: px(edge) });
      back.append(sheet);
      board.append(front, back, rim);
      run(board, (t) => ({ transform: lift(angle(t)) + turn(angle(t)) }));
      stage.append(board);
      castShadow(angle, [f]);
    }

    // кільця видно між тим, що вже лежить ліворуч, і тим, що ще праворуч
    function cutRings(angles) {
      const at = (a) => 22 + HOLE * cos(a);
      run(topRings, (t) => {
        const all = angles.map((angle) => angle(t));
        const right = all.filter((a) => a < 90);
        const left = all.filter((a) => a >= 90);
        const far = right.length ? px(44 - at(Math.max(...right)) - 1.5) : "-9px";
        const near = left.length ? px(at(Math.min(...left)) - 1.5) : "-9px";
        return { clipPath: flat ? `inset(${near} -9px ${far} -9px)` : `inset(-9px ${far} -9px ${near})` };
      });
    }

    // hide і show — справжні сторінки, які на час руху ховаємо чи показуємо під аркушем
    async function play(hide, show, done) {
      turning = true;
      book.classList.add("is-turning");
      hide.forEach((el) => (el.style.visibility = "hidden"));
      show.forEach((el) => (el.style.visibility = "visible"));
      book.append(...extras, stage);
      // якщо вкладка схована, анімація завмирає, тому чекаємо не довше, ніж вона мала б тривати
      await Promise.race([Promise.all(moves.map((m) => m.finished)), new Promise((r) => setTimeout(r, time + 500))]);
      done();
      [...hide, ...show].forEach((el) => (el.style.visibility = ""));
      [stage, ...extras].forEach((el) => el.remove());
      moves.forEach((m) => m.cancel());
      book.classList.remove("is-turning");
      turning = false;
    }
    return { addPaper, addBoard, cutRings, play };
  }

  // перегорнути один аркуш; side: 1 — справа наліво, -1 — назад
  function curl(from, next, side, done) {
    if (calm.matches) return done();
    const [front, back] = side > 0 ? [page(from, "right"), page(next, "left")] : [page(next, "right"), page(from, "left")];
    const tilt = side > 0 ? tiltOf(front) : 0;
    const stage = makeStage(1150);
    const angle = (t, i) => (side > 0 ? paper(t, i) + tilt * (1 - t) ** 3 : 180 - paper(t, i));
    stage.addPaper(front, back, angle);
    stage.cutRings([(t) => angle(t, 0)]);
    return stage.play([page(from, side > 0 ? "right" : "left")], [page(next, side > 0 ? "right" : "left")], done);
  }

  // Відкрити чи закрити книжку: важка палітурка разом із першою сторінкою падає і ледь підскакує.
  // Решта аркушів лежить на місці, тож книжка відразу відкрита на події.
  function swing(opening, done) {
    if (calm.matches) return done();
    const TIME = 1300;
    const tilt = opening ? tiltOf(cover) : 0;
    const part = (t, from, to) => clamp((t * TIME - from) / (to - from));
    const fall = (x) => (1 - Math.cos(0.8 * Math.PI * x)) / (1 - Math.cos(0.8 * Math.PI));
    const board = (t) => {
      const x = part(t, 0, 1070);
      const hop = 3.5 * Math.sin(Math.PI * part(t, 1070, TIME));
      return opening ? tilt + (180 - tilt) * fall(x) - hop : 180 * (1 - fall(x)) + hop;
    };
    const stage = makeStage(TIME);
    stage.addBoard(board, page(current, "left"));
    stage.cutRings([board]);
    return stage.play([cover, leftHalf, page(current, "left")], [], done);
  }

  function setClosed(value) {
    if (turning || closed === value) return;
    const focused = value ? nav.contains(document.activeElement) : document.activeElement === openBtn;
    closed = value;
    mark();
    // закрита книжка вдвічі вужча, тому одразу під'їжджає на середину
    book.parentElement.classList.toggle("is-centered", closed);
    if (focused) (closed ? openBtn : closeBtn).focus({ preventScroll: true });
    swing(!closed, () => {
      book.classList.toggle("is-closed", closed);
      if (!closed) return;
      // під обкладинкою завжди перша подія
      current = 0;
      spreads.forEach((s, i) => s.classList.toggle("is-open", i === 0));
      mark();
    });
  }

  function go(step) {
    if (turning) return;
    if (closed) {
      if (step > 0) setClosed(false);
      return;
    }
    const from = current;
    const next = from + step;
    if (next < 0) {
      setClosed(true);
      return;
    }
    if (!spreads[next]) return;
    current = next;
    mark();
    curl(from, next, step, () => {
      spreads[from].classList.remove("is-open");
      spreads[next].classList.add("is-open");
    });
  }

  prevBtn.addEventListener("click", () => go(-1));
  nextBtn.addEventListener("click", () => go(1));
  closeBtn.addEventListener("click", () => setClosed(true));
  openBtn.addEventListener("click", () => setClosed(false));

  // змах убік: ліворуч — далі, праворуч — назад
  let start = null;
  book.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button, .gallery")) return; // кнопки й фото в книжці сторінку не гортають
    start = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
  });
  window.addEventListener("pointercancel", () => (start = null));
  window.addEventListener("pointerup", (e) => {
    if (!start || !e.isPrimary) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      go(dx < 0 ? 1 : -1);
      return;
    }
    if (Math.hypot(dx, dy) > 8) return;
    if (closed) {
      if (cover.contains(e.target)) setClosed(false); // натиск на обкладинку відкриває книжку
    } else if (e.pointerType === "mouse" && window.innerWidth > 760 && book.contains(e.target)) {
      const box = book.getBoundingClientRect();
      go(e.clientX > box.left + box.width / 2 ? 1 : -1);
    }
  });
  book.addEventListener("dragstart", (e) => e.preventDefault());
  mark();
})();

// Щойно сторінка завантажилась, тихо довантажуємо великі портрети команди,
// щоб віконечко про людину відкривалося одразу з фото.
addEventListener("load", () => {
  if (navigator.connection && navigator.connection.saveData) return; // людина економить трафік
  document.querySelectorAll(".member__photo img").forEach((img) => { new Image().src = img.getAttribute("src"); });
});

// ---------- Фото події: гортаються в одній рамці на сторінці книжки ----------
// Стрілочки, натиск на саме фото або змах пальцем. Після останнього фото — знову перше.
document.querySelectorAll(".gallery").forEach((box) => {
  const photos = [...box.querySelectorAll("img")];
  const count = box.querySelector(".gallery__count");
  let shown = 0;
  function show(step) {
    photos[shown].classList.remove("is-shown");
    shown = (shown + step + photos.length) % photos.length;
    photos[shown].classList.add("is-shown");
    mark();
  }
  function mark() {
    count.textContent = `${shown + 1} / ${photos.length}`;
    photos.forEach((p, i) => p.setAttribute("aria-hidden", String(i !== shown)));
  }
  box.querySelectorAll("[data-photo]").forEach((b) => b.addEventListener("click", () => show(Number(b.dataset.photo))));
  let start = null;
  box.addEventListener("pointerdown", (e) => {
    start = !e.target.closest("button") && e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
  });
  window.addEventListener("pointercancel", () => (start = null));
  window.addEventListener("pointerup", (e) => {
    if (!start || !e.isPrimary) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy) * 1.4) show(dx < 0 ? 1 : -1);
    else if (Math.hypot(dx, dy) < 8) show(1);
  });
  mark();
});
