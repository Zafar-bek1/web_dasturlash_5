// backend/server.js — Xorazm Bilim Markazi: kurslar REST API (Node.js + Express)
// Ishga tushirish:  npm install  →  node server.js   (http://localhost:3000)

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
// data.json yo'li server.js ga nisbatan olinadi, shuning uchun serverni qaysi papkadan
// ishga tushirishingizdan qat'i nazar ishlaydi
const FAYL = path.join(__dirname, "data.json");

/* ===== Middleware ===== */
app.use(cors());          // boshqa origin (masalan, Live Server :5500) dan so'rovga ruxsat beradi
app.use(express.json());  // so'rov tanasidagi JSON'ni o'qib, req.body ga obyekt qilib qo'yadi

/* ===== data.json bilan ishlash (ma'lumotlar server o'chsa ham saqlanadi) ===== */
const oqi = () => JSON.parse(fs.readFileSync(FAYL, "utf8"));

const yoz = (d) => {
  // avval vaqtinchalik faylga yozamiz, keyin nomini almashtiramiz:
  // yozish paytida xato bo'lsa, asl data.json buzilmaydi
  const vaqtincha = FAYL + ".tmp";
  fs.writeFileSync(vaqtincha, JSON.stringify(d, null, 2) + "\n");
  fs.renameSync(vaqtincha, FAYL);
};

const keyingiId = (d) => d.reduce((max, k) => Math.max(max, k.id), 0) + 1;

/* ===== Validatsiya ===== */
const DARAJALAR = ["Boshlang'ich", "O'rta", "Yuqori"];

// Kiruvchi ma'lumotni tekshiradi. Natija: { xatolar: {maydon: matn}, toza: {...} }
// "toza" — faqat ruxsat etilgan maydonlar (req.body dagi ortiqcha maydonlar saqlanmaydi)
function tekshir(b) {
  const xatolar = {};
  b = b && typeof b === "object" && !Array.isArray(b) ? b : {};

  const nomi = typeof b.nomi === "string" ? b.nomi.trim() : "";
  if (!nomi) xatolar.nomi = "nomi majburiy";
  else if (nomi.length < 3 || nomi.length > 80) xatolar.nomi = "nomi 3 dan 80 gacha belgi bo'lsin";

  const kategoriya = typeof b.kategoriya === "string" ? b.kategoriya.trim() : "";
  if (!kategoriya) xatolar.kategoriya = "kategoriya majburiy";
  else if (kategoriya.length > 40) xatolar.kategoriya = "kategoriya 40 belgidan oshmasin";

  // narx: son bo'lishi shart (matn "500000" qabul qilinmaydi), musbat
  if (b.narx === undefined || b.narx === null || b.narx === "") xatolar.narx = "narx majburiy";
  else if (typeof b.narx !== "number" || !Number.isFinite(b.narx) || b.narx <= 0)
    xatolar.narx = "narx musbat son bo'lishi kerak";
  else if (b.narx > 100000000) xatolar.narx = "narx juda katta (100 000 000 so'mdan oshmasin)";

  if (b.davomiylik === undefined || b.davomiylik === null || b.davomiylik === "")
    xatolar.davomiylik = "davomiylik majburiy";
  else if (!Number.isInteger(b.davomiylik) || b.davomiylik < 1 || b.davomiylik > 24)
    xatolar.davomiylik = "davomiylik 1 dan 24 gacha butun son (oy) bo'lsin";

  const daraja = b.daraja === undefined || b.daraja === "" ? DARAJALAR[0] : b.daraja;
  if (!DARAJALAR.includes(daraja)) xatolar.daraja = "daraja: " + DARAJALAR.join(", ") + " dan biri bo'lsin";

  const mavjud = b.mavjud === undefined ? true : b.mavjud;
  if (typeof mavjud !== "boolean") xatolar.mavjud = "mavjud true yoki false bo'lsin";

  const teglar = b.teglar === undefined ? [] : b.teglar;
  if (!Array.isArray(teglar) || !teglar.every((t) => typeof t === "string" && t.trim() && t.length <= 30))
    xatolar.teglar = "teglar — matnlar massivi bo'lsin (har biri 30 belgigacha)";
  else if (teglar.length > 8) xatolar.teglar = "teglar 8 tadan oshmasin";

  const rasm = b.rasm === undefined || b.rasm === "" ? "rasmlar/hero.jpg" : b.rasm;
  if (typeof rasm !== "string" || !/^rasmlar\/[\w.-]+\.(jpg|jpeg|png|webp)$/i.test(rasm))
    xatolar.rasm = "rasm yo'li 'rasmlar/fayl.jpg' ko'rinishida bo'lsin";

  const tavsif = b.tavsif === undefined ? "" : b.tavsif;
  if (typeof tavsif !== "string" || tavsif.length > 500) xatolar.tavsif = "tavsif matn bo'lsin (500 belgigacha)";

  const kod = b.kod === undefined ? "" : b.kod;
  if (typeof kod !== "string" || !/^[a-z0-9-]*$/.test(kod)) xatolar.kod = "kod faqat kichik lotin harf, raqam va '-' dan iborat bo'lsin";

  return {
    xatolar,
    toza: {
      kod,
      nomi,
      kategoriya,
      narx: b.narx,
      mavjud,
      davomiylik: b.davomiylik,
      daraja,
      rasm,
      teglar: Array.isArray(teglar) ? teglar.map((t) => String(t).trim()) : [],
      tavsif: typeof tavsif === "string" ? tavsif.trim() : ""
    }
  };
}

// 400 javobi: "xato" — bitta o'qiladigan matn, "xatolar" — maydon bo'yicha tafsilot
function xato400(res, xatolar) {
  return res.status(400).json({ xato: Object.values(xatolar).join("; "), xatolar });
}

// :id ni tekshiradi: musbat butun son bo'lmasa undefined qaytaradi
function idOl(req) {
  return /^\d+$/.test(req.params.id) ? Number(req.params.id) : undefined;
}

/* ===== Endpointlar: /api/kurslar ===== */

// 1) GET /api/kurslar            — ro'yxat; ?q=matn bo'yicha qidiruv (nomi, yo'nalishi, teglari)
app.get("/api/kurslar", (req, res) => {
  let royxat = oqi();
  const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
  if (q) {
    royxat = royxat.filter(
      (k) =>
        k.nomi.toLowerCase().includes(q) ||
        k.kategoriya.toLowerCase().includes(q) ||
        k.teglar.some((t) => t.toLowerCase().includes(q))
    );
  }
  res.status(200).json(royxat);
});

// 2) GET /api/kurslar/:id        — bitta kurs
app.get("/api/kurslar/:id", (req, res) => {
  const id = idOl(req);
  if (id === undefined) return res.status(400).json({ xato: "id butun son bo'lishi kerak" });
  const k = oqi().find((x) => x.id === id);
  if (!k) return res.status(404).json({ xato: "Kurs topilmadi (id: " + id + ")" });
  res.status(200).json(k);
});

// 3) POST /api/kurslar           — yangi kurs yaratish (201)
app.post("/api/kurslar", (req, res) => {
  const { xatolar, toza } = tekshir(req.body);
  if (Object.keys(xatolar).length) return xato400(res, xatolar);

  const d = oqi();
  const yangi = { id: keyingiId(d), ...toza };
  d.push(yangi);
  yoz(d);
  res.status(201).json(yangi);
});

// 4) PUT /api/kurslar/:id        — kursni to'liq almashtirish (hamma majburiy maydonlar kerak)
app.put("/api/kurslar/:id", (req, res) => {
  const id = idOl(req);
  if (id === undefined) return res.status(400).json({ xato: "id butun son bo'lishi kerak" });

  const d = oqi();
  const i = d.findIndex((x) => x.id === id);
  if (i === -1) return res.status(404).json({ xato: "Kurs topilmadi (id: " + id + ")" });

  const { xatolar, toza } = tekshir(req.body);
  if (Object.keys(xatolar).length) return xato400(res, xatolar);

  d[i] = { id, ...toza }; // id o'zgarmaydi
  yoz(d);
  res.status(200).json(d[i]);
});

// 5) DELETE /api/kurslar/:id     — kursni o'chirish
app.delete("/api/kurslar/:id", (req, res) => {
  const id = idOl(req);
  if (id === undefined) return res.status(400).json({ xato: "id butun son bo'lishi kerak" });

  const d = oqi();
  const i = d.findIndex((x) => x.id === id);
  if (i === -1) return res.status(404).json({ xato: "Kurs topilmadi (id: " + id + ")" });

  const [ochirilgan] = d.splice(i, 1);
  yoz(d);
  res.status(200).json({ xabar: "Kurs o'chirildi", ochirilgan });
});

/* ===== Xatolarni ushlash ===== */

// mavjud bo'lmagan manzil → 404 (HTML emas, JSON)
app.use((req, res) => {
  res.status(404).json({ xato: "Bunday manzil yo'q: " + req.method + " " + req.originalUrl });
});

// 4 argumentli funksiya — Express uni xato ushlagich deb taniydi
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed")
    return res.status(400).json({ xato: "So'rov tanasi noto'g'ri JSON formatda" });
  console.error(err);
  res.status(500).json({ xato: "Serverda kutilmagan xatolik" });
});

app.listen(PORT, () => console.log("Server ishga tushdi: http://localhost:" + PORT));
