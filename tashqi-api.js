// js/tashqi-api.js — tashqi ochiq API (REST Countries, kalit talab qilmaydi)
// Hujjat: https://restcountries.com   Manzil: /v3.1/name/{nom}
//
// Ishlash tartibi:
//   1) foydalanuvchi davlat nomini kiritadi
//   2) fetch bilan so'rov ketadi → "Yuklanmoqda..." + spinner, tugma o'chiriladi
//   3) response.ok tekshiriladi (404 da fetch xato TASHLAMAYDI — o'zimiz tashlaymiz)
//   4) natija kartalar ko'rinishida chiqadi; xato bo'lsa try/catch tushunarli xabar beradi

const API_MANZIL = "https://restcountries.com/v3.1/name/";
// Faqat kerakli maydonlarni so'raymiz — javob kichik va tez bo'ladi
const MAYDONLAR = "name,capital,region,subregion,population,area,languages,currencies,flags,timezones";
const KUTISH_MS = 8000; // 8 soniyada javob kelmasa so'rov bekor qilinadi

const forma = document.querySelector("#davlat-forma");
const kirish = document.querySelector("#davlat-nomi");
const tugma = document.querySelector("#davlat-tugma");
const tugmaMatn = document.querySelector("#davlat-tugma-matn");
const inputXato = document.querySelector("#davlat-xato");
const holat = document.querySelector("#davlat-holat");
const holatMatn = document.querySelector("#davlat-holat-matn");
const spinner = document.querySelector("#davlat-spinner");
const natijaEl = document.querySelector("#davlat-natija");
const soniEl = document.querySelector("#davlat-soni");
const soniQiymat = document.querySelector("#davlat-soni-qiymat");

let oxirgiSorov = 0; // eskirgan javob yangisini bosib ketmasligi uchun

/* ===== Holat paneli: yuklanmoqda / xato / bo'sh ===== */
function holatKorsat(matn, yuklanmoqda = false, xato = false) {
  holat.hidden = false;
  spinner.hidden = !yuklanmoqda;
  holat.classList.toggle("xato", xato);
  holatMatn.textContent = matn;
}
function holatYashir() {
  holat.hidden = true;
  holat.classList.remove("xato");
}
function bandlik(band) {
  tugma.disabled = band;          // so'rov ketayotganda qayta bosib bo'lmaydi
  kirish.disabled = band;
  tugmaMatn.textContent = band ? "Yuklanmoqda..." : "Qidirish";
}

/* ===== Xato turini aniqlash ===== */
function xatoMatni(xato) {
  if (xato.name === "AbortError") return "Server javob bermadi (8 soniya o'tdi). Keyinroq urinib ko'ring.";
  if (xato.name === "TypeError") return "Internetga ulanib bo'lmadi. Tarmoqni tekshirib, qayta urinib ko'ring.";
  return xato.message; // biz o'zimiz tashlagan xabarlar (topilmadi, server xatosi)
}

/* ===== Asosiy funksiya: async/await + fetch ===== */
async function qidir(nom) {
  const raqam = ++oxirgiSorov;
  natijaEl.replaceChildren();
  soniEl.hidden = true;
  holatKorsat("Yuklanmoqda...", true);
  bandlik(true);

  const nazorat = new AbortController();
  const taymer = setTimeout(() => nazorat.abort(), KUTISH_MS);

  try {
    const res = await fetch(API_MANZIL + encodeURIComponent(nom) + "?fields=" + MAYDONLAR, {
      signal: nazorat.signal
    });

    // MUHIM: 404/500 da fetch catch'ga TUSHMAYDI, shuning uchun res.ok ni o'zimiz tekshiramiz
    if (res.status === 404) throw new Error("“" + nom + "” nomli davlat topilmadi. Inglizcha yozib ko'ring.");
    if (!res.ok) throw new Error("Server xatosi (" + res.status + "). Keyinroq urinib ko'ring.");

    const data = await res.json();
    if (raqam !== oxirgiSorov) return; // bu orada yangi so'rov yuborilgan bo'lsa, eskisini tashlab yuboramiz

    chiqar(data);
    holatYashir();
  } catch (xato) {
    if (raqam !== oxirgiSorov) return;
    holatKorsat(xatoMatni(xato), false, true);
  } finally {
    clearTimeout(taymer);
    if (raqam === oxirgiSorov) bandlik(false); // har qanday holatda tugma qayta yoqiladi
  }
}

/* ===== Natijani kartalar ko'rinishida chiqarish ===== */
function qiymatlar(obj) {
  return obj ? Object.values(obj) : [];
}

function satr(nom, qiymat) {
  const s = document.createElement("div");
  s.className = "modal-satr";
  const a = document.createElement("span");
  a.textContent = nom;
  const b = document.createElement("b");
  b.textContent = qiymat;
  s.append(a, b);
  return s;
}

function davlatKarta(d) {
  const karta = document.createElement("article");
  karta.className = "card davlat-karta";

  const bayroq = document.createElement("img");
  bayroq.src = d.flags && d.flags.png ? d.flags.png : "";
  bayroq.alt = (d.flags && d.flags.alt) || d.name.common + " bayrog'i";
  bayroq.loading = "lazy";
  bayroq.width = 320;
  bayroq.height = 200;

  const tana = document.createElement("div");
  tana.className = "davlat-tana";

  const h3 = document.createElement("h3");
  h3.className = "title-md";
  h3.textContent = d.name.common;

  const rasmiy = document.createElement("p");
  rasmiy.className = "davlat-rasmiy";
  rasmiy.textContent = d.name.official;

  const tillar = qiymatlar(d.languages);
  const valyutalar = qiymatlar(d.currencies).map((v) => v.name + (v.symbol ? " (" + v.symbol + ")" : ""));

  const jadval = document.createElement("div");
  jadval.className = "modal-malumot";
  // kamida 4 ta maydon: poytaxt, hudud, aholi, maydon, tillar, valyuta, vaqt mintaqasi
  jadval.append(
    satr("Poytaxt", (d.capital || []).join(", ") || "—"),
    satr("Hudud", [d.region, d.subregion].filter(Boolean).join(" / ") || "—"),
    satr("Aholi", d.population.toLocaleString("ru-RU") + " kishi"),
    satr("Maydoni", d.area ? Math.round(d.area).toLocaleString("ru-RU") + " km²" : "—"),
    satr("Rasmiy tillar", tillar.join(", ") || "—"),
    satr("Valyuta", valyutalar.join(", ") || "—"),
    satr("Vaqt mintaqasi", (d.timezones || [])[0] || "—")
  );

  tana.append(h3, rasmiy, jadval);
  karta.append(bayroq, tana);
  return karta;
}

function chiqar(royxat) {
  // eng ko'p aholili davlat birinchi chiqadi (masalan, "united" so'rovi bir nechta natija beradi)
  const tartiblangan = [...royxat].sort((a, b) => b.population - a.population);
  tartiblangan.forEach((d) => natijaEl.append(davlatKarta(d)));
  soniQiymat.textContent = tartiblangan.length;
  soniEl.hidden = false;
}

/* ===== Hodisalar ===== */
forma.addEventListener("submit", (e) => {
  e.preventDefault();
  const nom = kirish.value.trim();
  if (nom.length < 2) {
    inputXato.textContent = "Davlat nomini kiriting (kamida 2 ta harf)";
    kirish.classList.add("invalid");
    kirish.focus();
    return;
  }
  inputXato.textContent = "";
  kirish.classList.remove("invalid");
  qidir(nom);
});

kirish.addEventListener("input", () => {
  inputXato.textContent = "";
  kirish.classList.remove("invalid");
});

// tezkor tugmalar (event delegation: bitta tinglovchi)
document.querySelector(".api-tezkor").addEventListener("click", (e) => {
  const t = e.target.closest("button[data-davlat]");
  if (!t || tugma.disabled) return;
  kirish.value = t.dataset.davlat;
  qidir(t.dataset.davlat);
});
