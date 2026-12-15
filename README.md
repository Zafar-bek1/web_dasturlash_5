# 5-amaliy ish — Tashqi API bilan ishlash va o'z REST API'ingizni yaratish

**Loyiha:** Xorazm Bilim Markazi (Urganch) — kurslar katalogi. 4-amaliy ishdagi `data.js` massivi endi **o'z serverimizdan** keladi.

## Ishga tushirish

Kerak: Node.js (LTS). Tekshirish: `node -v`, `npm -v`.

```bash
# 1) Backend (REST API) — http://localhost:3000
cd backend
npm install
node server.js          # yoki: npm start

# 2) Frontend — alohida terminalda yoki VS Code Live Server bilan
cd frontend
python -m http.server 8080     # keyin http://localhost:8080/katalog.html
```

Server o'chiq bo'lsa, katalog sahifasi "Serverga ulanib bo'lmadi" xabarini va «Qayta urinish» tugmasini ko'rsatadi.

## Fayl tuzilmasi

```
amaliy-05/
├── frontend/
│   ├── index.html, batafsil.html, aloqa.html   ← 4-amaliy ishdagi sayt
│   ├── katalog.html            ← o'z API'dan o'qiydi, qo'shish formasi bor
│   ├── api-sahifa.html         ← tashqi API (REST Countries)
│   ├── css/style.css
│   ├── rasmlar/
│   └── js/
│       ├── ui.js               ← modal, menyu, sevimlilar (o'zgarmagan)
│       ├── tashqi-api.js       ← A qism
│       └── katalog.js          ← C qism: GET / POST / DELETE
├── backend/
│   ├── package.json
│   ├── server.js               ← B qism: Express REST API
│   └── data.json               ← ma'lumotlar (12 ta kurs)
├── .gitignore
└── README.md
```

## A qism — tashqi API (`api-sahifa.html`)

[REST Countries](https://restcountries.com) (kalit talab qilmaydi): `GET /v3.1/name/{nom}`.
Xorijiy tillar markazi uchun mos: davlatning rasmiy tillari va valyutasi ko'rsatiladi.

- `async/await` + `fetch`, `response.ok` tekshiriladi (404 va 500 alohida xabar bilan)
- **Yuklanish:** «Yuklanmoqda...» + spinner, so'rov paytida tugma va input o'chiriladi
- **Xato:** `try/catch/finally` — davlat topilmadi, server xatosi, internet yo'q, 8 soniyada javob kelmadi
- **Natija:** bayroq kartasi, 7 ta maydon (poytaxt, hudud, aholi, maydon, tillar, valyuta, vaqt mintaqasi)

## B qism — REST API (`backend/server.js`)

Resurs: `/api/kurslar`. Ma'lumotlar `data.json` faylida saqlanadi — server qayta ishga tushsa ham o'zgarishlar yo'qolmaydi.

| Metod | URL | Tavsif | Muvaffaqiyatli javob | Xato javoblari |
|---|---|---|---|---|
| GET | `/api/kurslar` | Barcha kurslar. `?q=matn` — nomi, yo'nalishi yoki tegi bo'yicha qidiruv | **200** | — |
| GET | `/api/kurslar/:id` | Bitta kurs | **200** | 400 (id son emas), 404 (topilmadi) |
| POST | `/api/kurslar` | Yangi kurs yaratish | **201** + yaratilgan obyekt | 400 (validatsiya) |
| PUT | `/api/kurslar/:id` | Kursni to'liq almashtirish | **200** + yangilangan obyekt | 400, 404 |
| DELETE | `/api/kurslar/:id` | Kursni o'chirish | **200** `{xabar, ochirilgan}` | 400, 404 |

Mavjud bo'lmagan manzil → **404**, noto'g'ri JSON → **400**, kutilmagan xato → **500** (hammasi JSON: `{ "xato": "..." }`).

### Validatsiya (POST va PUT)

| Maydon | Qoida |
|---|---|
| `nomi` | majburiy, 3–80 belgi |
| `kategoriya` | majburiy, 40 belgigacha |
| `narx` | majburiy, **son** (matn emas) va **> 0** |
| `davomiylik` | majburiy, 1–24 oraliqdagi butun son (oy) |
| `daraja` | ixtiyoriy: `Boshlang'ich` / `O'rta` / `Yuqori` (standart: Boshlang'ich) |
| `mavjud` | ixtiyoriy, `true`/`false` (standart: true) |
| `teglar` | ixtiyoriy, matnlar massivi (8 tagacha) |
| `rasm` | ixtiyoriy, `rasmlar/fayl.jpg` ko'rinishida |
| `tavsif`, `kod` | ixtiyoriy |

Xatoda javob: `{ "xato": "nomi majburiy; narx musbat son bo'lishi kerak", "xatolar": { "nomi": "...", "narx": "..." } }`.
Faqat ro'yxatdagi maydonlar saqlanadi (ortiqcha maydonlar tashlab yuboriladi).

### curl bilan tekshirish

```bash
curl http://localhost:3000/api/kurslar
curl "http://localhost:3000/api/kurslar?q=python"
curl http://localhost:3000/api/kurslar/2
curl -i http://localhost:3000/api/kurslar/999                         # 404

curl -i -X POST http://localhost:3000/api/kurslar \
  -H "Content-Type: application/json" \
  -d '{"nomi":"Data Science","kategoriya":"IT va dasturlash","narx":650000,"davomiylik":4,"teglar":["Python","pandas"]}'   # 201

curl -i -X POST http://localhost:3000/api/kurslar \
  -H "Content-Type: application/json" -d '{"nomi":"","narx":-5}'      # 400

curl -i -X PUT http://localhost:3000/api/kurslar/13 \
  -H "Content-Type: application/json" \
  -d '{"nomi":"Data Science PRO","kategoriya":"IT va dasturlash","narx":700000,"davomiylik":5}'   # 200

curl -i -X DELETE http://localhost:3000/api/kurslar/13                # 200
```
(Windows PowerShell'da `curl` o'rniga `curl.exe` yozing yoki Postman / Thunder Client'dan foydalaning.)

## C qism — frontend'ni API'ga ulash (`katalog.html`)

- Kurslar `fetch("http://localhost:3000/api/kurslar")` orqali o'qiladi; statistika, yo'nalish filtri va saralash avvalgidek ishlaydi.
- **Qidiruv** serverga `?q=` bilan boradi (yozish to'xtagandan 300 ms keyin — debounce).
- **Qo'shish:** forma POST yuboradi; muvaffaqiyatda ro'yxat yangilanadi, **400** da server xabari umumiy qutida va har bir maydon ostida ko'rsatiladi (forma ataylab `novalidate` — tekshiruv serverda).
- **O'chirish:** har bir kartada «O'chirish» tugmasi → `confirm` → DELETE → ro'yxat yangilanadi.
- **Server o'chiq:** sahifa qotmaydi — tushunarli xabar va «Qayta urinish» tugmasi chiqadi.
- Serverdan kelgan matn faqat `textContent` orqali qo'yiladi (XSS xavfi yo'q).

## CORS haqida

Frontend (`localhost:8080` yoki `127.0.0.1:5500`) va backend (`localhost:3000`) turli *origin* hisoblanadi, shuning uchun brauzer so'rovni bloklaydi. `app.use(cors())` server javobiga `Access-Control-Allow-Origin` sarlavhasini qo'shib, bunga ruxsat beradi.
