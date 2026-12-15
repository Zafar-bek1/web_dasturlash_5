# Topshirish va himoya uchun qo'llanma (GitHub'ga yuklash shart emas)

## 1. Commitlar (kamida 6 ta)

`web-dasturlash` repozitoriyangizga `amaliy-05` papkasini nusxalang va shu tartibda commit qiling:

```bash
git add amaliy-05/.gitignore amaliy-05/frontend/index.html amaliy-05/frontend/batafsil.html amaliy-05/frontend/aloqa.html amaliy-05/frontend/css amaliy-05/frontend/rasmlar amaliy-05/frontend/js/ui.js
git commit -m "amaliy-05: 4-amaliy ish saytini frontend papkasiga ko'chirish, .gitignore"

git add amaliy-05/frontend/api-sahifa.html amaliy-05/frontend/js/tashqi-api.js
git commit -m "A qism: REST Countries tashqi API sahifasi (fetch, yuklanish, xato holatlari)"

git add amaliy-05/backend/package.json amaliy-05/backend/package-lock.json amaliy-05/backend/data.json
git commit -m "B qism: backend loyihasi (express, cors) va data.json"

git add amaliy-05/backend/server.js
git commit -m "B qism: 5 ta endpoint, qidiruv (?q=), validatsiya va status kodlar"

git add amaliy-05/frontend/katalog.html amaliy-05/frontend/js/katalog.js
git commit -m "C qism: katalog o'z API'dan o'qiydi, qo'shish va o'chirish"

git add amaliy-05/frontend/css
git commit -m "Spinner, xato paneli, toast va yangi forma uchun stillar"

git add amaliy-05/README.md
git commit -m "README: ishga tushirish va endpointlar jadvali"

git push
```
(Bitta commit'ga bir nechta o'zgarish tushib qolsa, buyruqlarni o'zingizga moslang.)

## 2. Himoyadan oldin

- `cd backend && npm install && node server.js` — ishlashini tekshiring.
- Postman/Thunder Client'da 5 ta endpoint uchun so'rovlar tayyorlab qo'ying (200, 201, 400, 404 holatlari).
- **Kodni o'zingiz tushuning.** Ikki talabaning kodi bir xil bo'lsa, ikkalasi ham 0 ball oladi, joyida kichik o'zgartirish kirita olmasangiz ish qabul qilinmaydi. Shuning uchun tavsiya: resurs nomini, maydonlarni (masalan, yangi maydon qo'shing) va matnlarni o'zingizga moslang, har bir funksiyani o'qib chiqing.

## 3. Himoya savollariga qisqa javoblar

1. **Sinxron va asinxron:** sinxron kod qator-qator, oldingisi tugamaguncha keyingisi kutadi; asinxron kod (tarmoq, taymer) kutish paytida boshqa ishlarni bloklamaydi.
2. **Promise holatlari:** `pending` (kutilmoqda), `fulfilled` (muvaffaqiyatli), `rejected` (xato bilan tugagan).
3. **`await` oddiy funksiyada:** `SyntaxError` — `await` faqat `async` funksiya ichida (yoki module'ning yuqori darajasida) ishlaydi.
4. **fetch 404 qaytarsa:** `catch` ishlamaydi, chunki so'rov texnik jihatdan bajarilgan; `catch` faqat tarmoq xatosida ishlaydi. Shuning uchun `res.ok` (status 200–299) ni o'zimiz tekshirib, `throw` qilamiz.
5. **REST:** URL — resurs (`/api/kurslar`), HTTP metod — amal (GET o'qish, POST yaratish, PUT almashtirish, DELETE o'chirish).
6. **PUT va PATCH:** PUT obyektni to'liq almashtiradi, PATCH faqat yuborilgan maydonlarni o'zgartiradi.
7. **Status kodlar:** 201 — resurs yaratildi (POST); 400 — so'rov noto'g'ri (majburiy maydon yo'q, narx manfiy); 404 — bunday id/manzil topilmadi.
8. **`express.json()`:** so'rov tanasidagi JSON matnni o'qib, `req.body` obyektiga aylantiradi.
9. **CORS:** frontend va backend origin'i (protokol/domen/port) har xil bo'lsa brauzer javobni bloklaydi; `cors()` ruxsat sarlavhasini qo'shadi.
10. **`node_modules` nega yuklanmaydi:** hajmi katta, `package.json` dan `npm install` bilan qayta tiklanadi, va u kompyuterga bog'liq fayllarni o'z ichiga oladi.
