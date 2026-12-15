// js/katalog.js — kurslar katalogi, endi ma'lumotlar o'z REST API'ingizdan keladi
// (4-amaliyda bu yerda data.js massivi bor edi). Backend: backend/server.js (node server.js)
//
//   GET    /api/kurslar[?q=]  — ro'yxat va qidiruv        → yukla(), qidirishYubor()
//   POST   /api/kurslar       — yangi kurs qo'shish       → forma "submit"
//   DELETE /api/kurslar/:id   — kursni o'chirish          → event delegation, "ochirish"

const API_URL = "http://localhost:3000/api/kurslar";
const KUTISH_MS = 8000; // server javob bermasa, 8 soniyadan keyin so'rov bekor qilinadi

const konteyner = document.querySelector("#katalog-konteyner");
const qidiruv = document.querySelector("#qidiruv");
const kategoriyaSelect = document.querySelector("#kategoriya");
const saralashSelect = document.querySelector("#saralash");
const sonEl = document.querySelector("#natija-soni");
const bosh = document.querySelector("#bosh-xabar");

const holatEl = document.querySelector("#api-holat");
const holatMatn = document.querySelector("#api-holat-matn");
const spinner = document.querySelector("#api-spinner");
const qaytaTugma = document.querySelector("#qayta-urinish");
const toastEl = document.querySelector("#toast");

const kategoriyaRang = {
  "IT va dasturlash": "blue",
  "Xorijiy tillar": "amber",
  "Aniq fanlar": "slate"
};

// Holat (state): serverdan kelgan ma'lumotlar shu ikkita o'zgaruvchida turadi
let hammasi = [];  // barcha kurslar (statistika va yo'nalishlar ro'yxati uchun)
let kurslar = [];  // qidiruvga mos kelgan kurslar (filtr va saralash shundan olinadi)

function narxMatni(n) {
  return n.toLocaleString("ru-RU") + " so'm/oy";
}

/* ===================================================================
   Tarmoq qatlami: bitta yordamchi funksiya (fetch + res.ok + xato turlari)
   =================================================================== */
async function sorov(url, sozlama = {}) {
  const nazorat = new AbortController();
  const taymer = setTimeout(() => nazorat.abort(), KUTISH_MS);
  let res;
  try {
    res = await fetch(url, { ...sozlama, signal: nazorat.signal });
  } catch (e) {
    // fetch faqat tarmoq xatosida (server o'chiq, CORS, internet yo'q) catch'ga tushadi
    const xato = new Error(
      e.name === "AbortError"
        ? "Server javob bermadi. Biroz kutib, qayta urinib ko'ring."
        : "Serverga ulanib bo'lmadi. Backend ishga tushirilganini tekshiring (backend papkasida: node server.js)."
    );
    xato.tarmoq = true;
    throw xato;
  } finally {
    clearTimeout(taymer);
  }

  // Server JSON qaytarmagan bo'lishi ham mumkin (masalan, 500) — shuning uchun ehtiyotkorlik bilan
  let tana = null;
  try {
    tana = await res.json();
  } catch (e) { /* bo'sh yoki JSON emas */ }

  // 400/404/500 da fetch xato TASHLAMAYDI, shuning uchun res.ok ni o'zimiz tekshiramiz
  if (!res.ok) {
    const xato = new Error((tana && tana.xato) || "Server xatosi (" + res.status + ")");
    xato.status = res.status;
    xato.xatolar = tana && tana.xatolar; // 400 da: maydon bo'yicha xabarlar
    throw xato;
  }
  return tana;
}

/* ===================================================================
   Holat paneli va xabarlar
   =================================================================== */
function holatKorsat(matn, { yuklanmoqda = false, xato = false, qayta = false } = {}) {
  holatEl.hidden = false;
  holatEl.classList.toggle("xato", xato);
  spinner.hidden = !yuklanmoqda;
  qaytaTugma.hidden = !qayta;
  holatMatn.textContent = matn;
}
function holatYashir() {
  holatEl.hidden = true;
}

let toastTaymer = null;
function toast(matn, xato = false) {
  toastEl.textContent = matn;
  toastEl.classList.toggle("xato", xato);
  toastEl.hidden = false;
  clearTimeout(toastTaymer);
  toastTaymer = setTimeout(() => (toastEl.hidden = true), 4000);
}

/* ===== A qism: statistika (reduce / find / filter) ===== */
function statistikaChiqar() {
  const jami = hammasi.reduce((son) => son + 1, 0);
  const ortacha = jami ? hammasi.reduce((s, k) => s + k.narx, 0) / jami : 0;
  const maxNarx = hammasi.reduce((max, k) => (k.narx > max ? k.narx : max), 0);
  const engQimmat = hammasi.find((k) => k.narx === maxNarx);
  const ochiq = hammasi.filter((k) => k.mavjud).length;

  document.querySelector("#stat-jami").textContent = jami;
  document.querySelector("#stat-ortacha").textContent = narxMatni(Math.round(ortacha));
  document.querySelector("#stat-qimmat").textContent = engQimmat ? engQimmat.nomi : "—";
  document.querySelector("#stat-ochiq").textContent = ochiq;
}

/* ===== Yo'nalishlar: filtr select'i va forma datalist'i (map + Set) ===== */
function kategoriyalarToldir() {
  const tanlangan = kategoriyaSelect.value;
  const noyob = [...new Set(hammasi.map((k) => k.kategoriya))];

  // select: birinchi variant ("Barcha yo'nalishlar") qoladi, qolganlari qayta quriladi
  [...kategoriyaSelect.options].slice(1).forEach((o) => o.remove());
  noyob.forEach((nom) => {
    const opt = document.createElement("option");
    opt.value = nom;
    opt.textContent = nom;
    kategoriyaSelect.append(opt);
  });
  // tanlangan yo'nalish hali bor bo'lsa — saqlab qolamiz, yo'q bo'lsa — "hammasi"
  kategoriyaSelect.value = noyob.includes(tanlangan) ? tanlangan : "hammasi";

  // formadagi <datalist> ham shu ro'yxat bilan to'ladi
  const dl = document.querySelector("#kategoriya-royxat");
  dl.replaceChildren(
    ...noyob.map((nom) => {
      const o = document.createElement("option");
      o.value = nom;
      return o;
    })
  );
}

/* ===== Bitta karta yasash ===== */
function ikonka(nom) {
  const s = document.createElement("span");
  s.className = "material-symbols-outlined i-18";
  s.textContent = nom;
  return s;
}

function kartaYasash(k) {
  const karta = document.createElement("article");
  karta.className = "card kat-card";
  karta.dataset.id = k.id;

  const rasm = document.createElement("img");
  rasm.src = k.rasm;
  rasm.alt = k.nomi + " kursi";
  rasm.loading = "lazy";
  rasm.width = 600;
  rasm.height = 360;

  const tana = document.createElement("div");
  tana.className = "kat-tana";

  const tepa = document.createElement("div");
  tepa.className = "course-top";
  const tag = document.createElement("span");
  tag.className = "tag label-md " + (kategoriyaRang[k.kategoriya] || "blue");
  tag.textContent = k.kategoriya;
  const davomiylik = document.createElement("span");
  davomiylik.className = "duration";
  davomiylik.textContent = k.davomiylik + " oy";
  tepa.append(tag, davomiylik);

  const h3 = document.createElement("h3");
  h3.className = "title-md";
  h3.textContent = k.nomi;

  const teglar = document.createElement("div");
  teglar.className = "kat-teglar";
  k.teglar.forEach((t) => {
    const s = document.createElement("span");
    s.className = "kat-teg";
    s.textContent = t;
    teglar.append(s);
  });

  const narx = document.createElement("p");
  narx.className = "kat-narx";
  narx.textContent = narxMatni(k.narx);

  const holat = document.createElement("p");
  holat.className = "kat-holat " + (k.mavjud ? "ochiq" : "yopiq");
  holat.textContent = k.mavjud ? "Qabul ochiq" : "Hozircha guruh to'lgan";

  const tugmalar = document.createElement("div");
  tugmalar.className = "kat-tugmalar";

  const batafsil = document.createElement("button");
  batafsil.type = "button";
  batafsil.className = "btn btn-navy";
  batafsil.dataset.amal = "batafsil";
  batafsil.textContent = "Batafsil";

  const sevimli = document.createElement("button");
  sevimli.type = "button";
  sevimli.className = "fav-btn";
  sevimli.dataset.amal = "sevimli";
  sevimliTugmaYangila(sevimli, k.id);

  const ochirish = document.createElement("button");
  ochirish.type = "button";
  ochirish.className = "btn btn-danger";
  ochirish.dataset.amal = "ochirish";
  ochirish.append(ikonka("delete"), document.createTextNode(" O'chirish"));

  tugmalar.append(batafsil, sevimli, ochirish);
  tana.append(tepa, h3, teglar, narx, holat, tugmalar);
  karta.append(rasm, tana);
  return karta;
}

function sevimliTugmaYangila(tugma, id) {
  const bor = sevimlilarOl().includes(id);
  tugma.replaceChildren(ikonka("favorite"));
  tugma.classList.toggle("faol", bor);
  tugma.setAttribute("aria-pressed", bor);
  tugma.setAttribute("aria-label", bor ? "Sevimlilardan olib tashlash" : "Sevimlilarga qo'shish");
}

/* ===== B qism: ro'yxatni chiqarish ===== */
function chiqar(royxat) {
  konteyner.innerHTML = ""; // faqat tozalash — serverdan kelgan matn textContent orqali qo'yiladi (XSS yo'q)
  royxat.forEach((k) => konteyner.append(kartaYasash(k)));
  sonEl.textContent = royxat.length;
  bosh.hidden = royxat.length !== 0; // «Hech narsa topilmadi»
}

/* ===== Filtr (yo'nalish) + saralash — qidiruv serverda (?q=), qolganlari brauzerda ===== */
function yangila() {
  const kat = kategoriyaSelect.value;
  const natija = kurslar.filter((k) => kat === "hammasi" || k.kategoriya === kat);

  switch (saralashSelect.value) {
    case "narx-osish":
      natija.sort((a, b) => a.narx - b.narx);
      break;
    case "narx-kamayish":
      natija.sort((a, b) => b.narx - a.narx);
      break;
    case "nom":
      natija.sort((a, b) => a.nomi.localeCompare(b.nomi, "uz"));
      break;
  }
  chiqar(natija);
}

/* ===================================================================
   Serverdan o'qish (GET)
   =================================================================== */
// Hamma kurslarni va (agar qidiruv matni bo'lsa) qidiruv natijasini yuklaydi
async function yukla() {
  const q = qidiruv.value.trim();
  hammasi = await sorov(API_URL);
  kurslar = q ? await sorov(API_URL + "?q=" + encodeURIComponent(q)) : hammasi;
  statistikaChiqar();
  kategoriyalarToldir();
  yangila();
}

// Birinchi yuklash (va "Qayta urinish" tugmasi): yuklanish va xato holatlari bilan
async function boshlash() {
  holatKorsat("Kurslar serverdan yuklanmoqda...", { yuklanmoqda: true });
  try {
    await yukla();
    holatYashir();
  } catch (xato) {
    // server o'chiq bo'lsa ham sahifa "qotib" qolmaydi: tushunarli xabar + qayta urinish tugmasi
    konteyner.replaceChildren();
    sonEl.textContent = 0;
    bosh.hidden = true;
    holatKorsat(xato.message, { xato: true, qayta: true });
  }
}

// Qidiruv: har bir harfda emas, yozish to'xtagandan 300 ms keyin serverga so'rov ketadi (debounce)
let qidiruvTaymer = null;
let qidiruvRaqami = 0;
async function qidirishYubor() {
  const raqam = ++qidiruvRaqami; // eskirgan javob yangisini bosib ketmasligi uchun
  const q = qidiruv.value.trim();
  try {
    const natija = q ? await sorov(API_URL + "?q=" + encodeURIComponent(q)) : hammasi;
    if (raqam !== qidiruvRaqami) return;
    kurslar = natija;
    holatYashir();
    yangila();
  } catch (xato) {
    if (raqam !== qidiruvRaqami) return;
    holatKorsat(xato.message, { xato: true, qayta: true });
  }
}

/* ===================================================================
   O'chirish (DELETE) — event delegation: bitta tinglovchi hamma kartalar uchun
   =================================================================== */
async function kursniOchir(id, tugma) {
  const k = hammasi.find((x) => x.id === id);
  const nom = k ? k.nomi : "Kurs #" + id;
  if (!confirm("“" + nom + "” kursini o'chirishni xohlaysizmi?\nBu amalni qaytarib bo'lmaydi.")) return;

  tugma.disabled = true;
  try {
    await sorov(API_URL + "/" + id, { method: "DELETE" });
    saqlash("sevimliKurslar", sevimlilarOl().filter((x) => x !== id)); // sevimlilardan ham olib tashlaymiz
    sevimliSonYangila();
    toast("“" + nom + "” o'chirildi");
  } catch (xato) {
    toast(xato.message, true);
    // 404 — kurs allaqachon o'chirilgan (masalan, boshqa oynada): ro'yxatni yangilab qo'yamiz.
    // Boshqa xatolarda (server o'chiq, 500) tugma qayta yoqiladi va foydalanuvchi qayta urinib ko'radi.
    if (xato.status !== 404) {
      tugma.disabled = false;
      return;
    }
  }
  try {
    await yukla(); // ro'yxat serverdan qayta o'qiladi
  } catch (xato) {
    holatKorsat(xato.message, { xato: true, qayta: true });
  }
}

konteyner.addEventListener("click", (e) => {
  const tugma = e.target.closest("button[data-amal]");
  if (!tugma) return;
  const id = Number(tugma.closest(".kat-card").dataset.id);

  if (tugma.dataset.amal === "batafsil") {
    modalOchish(hammasi.find((k) => k.id === id), tugma);
  } else if (tugma.dataset.amal === "sevimli") {
    sevimliAlmashtir(id);
    sevimliTugmaYangila(tugma, id);
  } else if (tugma.dataset.amal === "ochirish") {
    kursniOchir(id, tugma);
  }
});

/* ===================================================================
   Yangi kurs qo'shish (POST)
   Eslatma: forma ataylab `novalidate` — majburiy maydonlarni SERVER tekshiradi,
   400 javobdagi xabar foydalanuvchiga shu yerda ko'rsatiladi.
   =================================================================== */
const forma = document.querySelector("#kurs-forma");
const formaXato = document.querySelector("#forma-xato");
const formaOk = document.querySelector("#forma-muvaffaqiyat");
const formaOkMatn = document.querySelector("#forma-muvaffaqiyat-matn");
const formaTugma = document.querySelector("#forma-tugma");
const formaTugmaMatn = document.querySelector("#forma-tugma-matn");

function formaXatolarniTozala() {
  formaXato.hidden = true;
  formaXato.textContent = "";
  forma.querySelectorAll("[data-error]").forEach((el) => (el.textContent = ""));
  forma.querySelectorAll(".invalid").forEach((el) => el.classList.remove("invalid"));
}

// Maydondagi qiymatlarni server kutgan JSON ko'rinishiga keltiradi
function formaMalumoti() {
  const f = new FormData(forma);
  const son = (v) => (v === "" ? "" : Number(v)); // bo'sh bo'lsa — "" yuboramiz, server "majburiy" deydi
  return {
    nomi: f.get("nomi"),
    kategoriya: f.get("kategoriya"),
    narx: son(f.get("narx")),
    davomiylik: son(f.get("davomiylik")),
    daraja: f.get("daraja"),
    rasm: f.get("rasm"),
    teglar: f.get("teglar").split(",").map((t) => t.trim()).filter(Boolean),
    tavsif: f.get("tavsif"),
    mavjud: forma.elements.mavjud.checked
  };
}

forma.addEventListener("submit", async (e) => {
  e.preventDefault();
  formaXatolarniTozala();
  formaOk.classList.remove("show");

  formaTugma.disabled = true;
  formaTugmaMatn.textContent = "Yuborilmoqda...";
  try {
    const yangi = await sorov(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formaMalumoti())
    });
    // 201 — yaratildi: forma tozalanadi, ro'yxat serverdan qayta o'qiladi
    forma.reset();
    formaOkMatn.textContent = "“" + yangi.nomi + "” qo'shildi (id: " + yangi.id + ").";
    formaOk.classList.add("show");
    await yukla();
  } catch (xato) {
    if (xato.status === 400) {
      // server xabarini ko'rsatamiz: umumiy qutida va har bir maydon ostida
      formaXato.textContent = "Server xatosi (400): " + xato.message;
      formaXato.hidden = false;
      Object.entries(xato.xatolar || {}).forEach(([maydon, matn]) => {
        const el = forma.querySelector('[data-error="' + maydon + '"]');
        if (el) el.textContent = matn;
        const input = forma.elements[maydon];
        if (input) input.classList.add("invalid");
      });
      const birinchi = forma.querySelector(".invalid");
      if (birinchi) birinchi.focus();
    } else {
      formaXato.textContent = xato.message;
      formaXato.hidden = false;
    }
  } finally {
    formaTugma.disabled = false;
    formaTugmaMatn.textContent = "Serverga yuborish";
  }
});

// yozishni boshlaganda shu maydonning xatosi tozalanadi
forma.addEventListener("input", (e) => {
  const el = forma.querySelector('[data-error="' + e.target.name + '"]');
  if (el) el.textContent = "";
  e.target.classList.remove("invalid");
  formaOk.classList.remove("show");
});

/* ===== Hodisalar va ishga tushirish ===== */
qidiruv.addEventListener("input", () => {
  clearTimeout(qidiruvTaymer);
  qidiruvTaymer = setTimeout(qidirishYubor, 300);
});
kategoriyaSelect.addEventListener("change", yangila);
saralashSelect.addEventListener("change", yangila);
qaytaTugma.addEventListener("click", boshlash);

boshlash();
