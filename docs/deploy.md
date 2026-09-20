# Tezxarid — production deploy (qo'lda, bitta server)

Sxema (spec §3): `nginx` → `/api` va `/admin` → Django (gunicorn, 127.0.0.1:8000); `/static/` → `STATIC_ROOT`; `/media/` → `MEDIA_ROOT`; qolgan hamma narsa → Angular statik build (`index.html` fallback bilan). Ma'lumotlar bazasi — PostgreSQL.

Hozirgi backend domeni: **`xorjin.toyxat.uz`**. Domen faqat ikki joyda yoziladi — `DJANGO_ALLOWED_HOSTS` muhit o'zgaruvchisi (default `prod.py` da) va `frontend/src/environments/environment.prod.ts` dagi `apiUrl`. Almashtirish tartibi 6-bo'limda.

## 1. Backend

Talablar: Python 3.12+, PostgreSQL 14+ (baza va foydalanuvchi yaratilgan).

```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
```

Muhit o'zgaruvchilari (masalan `/etc/tezxarid.env`, systemd `EnvironmentFile=`):

| O'zgaruvchi | Majburiy | Izoh |
|---|---|---|
| `DJANGO_SETTINGS_MODULE` | ha | `config.settings.prod` |
| `DJANGO_SECRET_KEY` | ha | uzun tasodifiy satr |
| `TELEGRAM_BOT_TOKEN` | ha | BotFather tokeni (Telegram auth 3c da; hozir ham talab qilinadi) |
| `DJANGO_ALLOWED_HOSTS` | yo'q | default `xorjin.toyxat.uz` (vergul bilan bir nechta) |
| `DB_NAME` `DB_USER` `DB_PASSWORD` `DB_HOST` `DB_PORT` | ha | default host `db`, port `5432` |
| `DJANGO_STATIC_ROOT` / `DJANGO_MEDIA_ROOT` | yo'q | default `backend/staticfiles` va `backend/media` |
| `DJANGO_SECURE_SSL_REDIRECT` | yo'q | default `1`. HTTPS'siz sinov uchun `0` |
| `DJANGO_CORS_ALLOWED_ORIGINS` | frontend boshqa domenda bo'lsa — ha | frontend saytining to'liq origin(lar)i, masalan `https://tezxarid.uz,https://www.tezxarid.uz`. Bo'lmasa brauzer `X-City-Id` bilan so'rovlarni bloklaydi |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | yo'q | default `https://<har bir ALLOWED_HOST>` |

Birinchi ishga tushirish:

```bash
python manage.py check --deploy
python manage.py migrate
python manage.py collectstatic --noinput
python manage.py createsuperuser
gunicorn config.wsgi:application --bind 127.0.0.1:8000 --workers 3
```

Boshlang'ich katalog uchun tayyor buyruq bor — faol shaharlarni oladi va ularga 9 kategoriya, ~50 mahsulot, narxlar va 4 ta yetkazish oralig'ini qo'shadi (qayta ishga tushirish xavfsiz, adminda o'zgartirilgan narxlarni buzmaydi):

```bash
python manage.py seed_catalog
```

Qo'lda to'ldirish tartibi (`/admin/`): **Cities** (kamida bitta faol shahar) → **Categories** → **Products** → **City products** (narx, mavjudlik) → **Delivery slots** (har shahar uchun 2–4 ta oraliq, masalan 09–12, 12–15, 16–19, 19–22). Oraliq bo'lmasa checkout "Bu shaharda yetkazish vaqtlari hali sozlanmagan" deb turadi. Shahar admini uchun foydalanuvchi: `is_staff`, `role = city_admin`, `city` to'ldirilgan, `orders`/`catalog` ruxsatlari berilgan.

## 2. Frontend

Talab: Node 22.

```bash
cd frontend
npm ci
npx ng build            # production konfiguratsiya default; apiUrl = https://xorjin.toyxat.uz/api
# natija: frontend/dist/frontend/browser/
```

API manzili `src/environments/environment.prod.ts` da. Boshqa domen kerak bo'lsa shu faylni o'zgartirib qayta build qiling.

## 3. nginx (namuna)

```nginx
server {
    listen 443 ssl http2;
    server_name xorjin.toyxat.uz;
    # ssl_certificate ... (certbot)

    root /srv/tezxarid/frontend/dist/frontend/browser;
    index index.html;
    client_max_body_size 10m;

    location /api/   { proxy_pass http://127.0.0.1:8000; include /etc/nginx/proxy_params; proxy_set_header X-Forwarded-Proto $scheme; }
    location /admin/ { proxy_pass http://127.0.0.1:8000; include /etc/nginx/proxy_params; proxy_set_header X-Forwarded-Proto $scheme; }
    location /static/ { alias /srv/tezxarid/backend/staticfiles/; expires 30d; }
    location /media/  { alias /srv/tezxarid/backend/media/;       expires 30d; }

    location / { try_files $uri $uri/ /index.html; }
}
server { listen 80; server_name xorjin.toyxat.uz; return 301 https://$host$request_uri; }
```

Frontend boshqa domenda (masalan `tezxarid.uz`) turadigan bo'lsa, yuqoridagi `root`/`location /` bloklari o'sha domen serveriga ko'chadi, backend serverida esa faqat `/api/`, `/admin/`, `/static/`, `/media/` qoladi; backend muhitida `DJANGO_CORS_ALLOWED_ORIGINS=https://tezxarid.uz` bo'lishi shart.

`X-Forwarded-Proto` majburiy: `SECURE_PROXY_SSL_HEADER` shunga tayanadi. Telegram Web (web.telegram.org) Mini App'ni iframe'da ochadi — SPA javoblariga `X-Frame-Options: DENY` qo'ymang (Django faqat `/api` va `/admin` uchun javob beradi, bu ularga ta'sir qilmaydi).

## 3a. Apache (shared hosting, cPanel)

Angular — bitta sahifali ilova: diskda faqat `index.html` bor, `/category/2` yoki `/order-admin` degan papka yo'q. Server har qanday manzilga `index.html` qaytarishi kerak, aks holda ichki sahifalarga to'g'ridan-to'g'ri kirganda **404 Not Found** chiqadi (bosh sahifa esa ishlayveradi).

Buning uchun `frontend/public/.htaccess` fayli bor va u build paytida `dist/frontend/browser/.htaccess` bo'lib ko'chiriladi. Unda: mavjud fayllar o'zicha beriladi, qolgan hamma manzil `index.html` ga yo'naltiriladi; hashli fayllar uzoq keshlanadi, `index.html` keshlanmaydi; `X-Frame-Options` olib tashlanadi (Telegram Web iframe uchun).

**Muhim:** `.htaccess` nuqta bilan boshlanadi, shuning uchun FTP/fayl menejeri va arxivlash dasturlari uni ko'pincha **yashirin fayl** deb tashlab ketadi. Yuklagandan keyin serverda shu fayl borligini albatta tekshiring (cPanel File Manager → Settings → *Show Hidden Files*).

Agar hosting'da `mod_rewrite` o'chiq bo'lsa, xosting qo'llab-quvvatlashiga yozing yoki `.htaccess` oxiridagi `ErrorDocument 404 /index.html` qatori zaxira sifatida ishlaydi.

Qaysi server ekanini bilish: 404 sahifasida "Additionally, a 404 Not Found error was encountered while trying to use an ErrorDocument" yozuvi — Apache; "nginx/1.x" yozuvi — nginx (u holda `.htaccess` ishlamaydi, yuqoridagi `try_files $uri $uri/ /index.html;` qatori kerak).

## 4. Deploy'dan keyingi tekshiruv

1. `https://xorjin.toyxat.uz/api/cities/` — faol shaharlar ro'yxati.
2. `https://xorjin.toyxat.uz/api/delivery-slots/` (`X-City-Id: <id>` sarlavhasi bilan) — 7 kunlik ro'yxat.
3. Saytda: kategoriya → `+` → savat → "Buyurtma berish" → kun/oraliq → ism, telefon, manzil → yuborish → "Buyurtma qabul qilindi"; adminda buyurtma sana va oraliq bilan ko'rinadi.
4. Mobil kenglikda: 64px ikonkali pastki navigatsiya (Bosh sahifa / Qidiruv / Buyurtmalar / Profil), suzuvchi savat, checkout tugmasi nav ustida.
5. Bosh sahifadan boshqa har bir sahifada chap-pastda dumaloq "Orqaga" tugmasi (Telegram ichida tizim BackButton ham); `/search?q=ol` qidiradi; `/orders` va `/profil` mehmon rejimida ham ochiladi.

## 5. Yangilash

```bash
git pull
cd backend && source venv/bin/activate && pip install -r requirements.txt && python manage.py migrate && python manage.py collectstatic --noinput && sudo systemctl restart tezxarid
cd ../frontend && npm ci && npx ng build && sudo systemctl reload nginx
```

## 6. Domenni almashtirish

1. `frontend/src/environments/environment.prod.ts` → `apiUrl: 'https://<yangi-domen>/api'`, keyin `npx ng build` (build vaqtida bundle'ga yoziladi, qayta build shart).
2. Backend muhitida `DJANGO_ALLOWED_HOSTS=<yangi-domen>` (yoki `prod.py` dagi defaultni yangilang). `CSRF_TRUSTED_ORIGINS` shundan avtomatik hosil bo'ladi.
3. nginx `server_name` va TLS sertifikati (certbot) yangi domenga.
4. Frontend boshqa domenda bo'lsa `DJANGO_CORS_ALLOWED_ORIGINS` ni ham tekshiring.
5. Tekshiruv: `curl https://<yangi-domen>/api/cities/` va saytda bitta sinov buyurtmasi.

## 7. Telegram Mini App

1. `@BotFather` → `/newbot` → token → serverda `TELEGRAM_BOT_TOKEN` (haqiqiy token, aks holda `initData` tekshiruvi 400 qaytaradi va ilova mehmon rejimida qoladi).
2. `/mybots` → bot → *Bot Settings* → *Menu Button* → frontend URL (`https://writing.sefr.uz/`). Ixtiyoriy: `/newapp` → `https://t.me/<bot>/<app>` havolasi.
3. Frontend nginx'ida `X-Frame-Options: DENY` bo'lmasin (Telegram Web iframe'da ochadi).
4. `frontend/src/environments/environment.prod.ts` → `supportUrl: 'https://t.me/<bot_username>'` (Profil'dagi "Qo'llab-quvvatlash"), kerak bo'lsa `offerUrl`; keyin `npx ng build`.
5. Tekshiruv: Telegram'da botni oching → menyu tugmasi → Profil'da ismingiz Telegram'dan chiqadi → buyurtma bering → Buyurtmalar'da "Faol" ro'yxatida ko'rinadi.
6. Brauzerda (Telegram'siz) ilova mehmon rejimida ishlaydi: ism/telefon/manzil qurilmada saqlanadi, Buyurtmalar sahifasi shu qurilmadan berilgan buyurtmalarni ko'rsatadi ("Holat yangilanmaydi").

## 8. Operator konsoli (/order-admin)

1. Migratsiya majburiy: `python manage.py migrate` (buyurtma holatlari endi `OrderStage` jadvalida; eski `status` qiymatlari avtomatik ko'chiriladi).
2. Django adminda har shahar uchun operator yarating: *Users* → *Add user* → login va parol → keyin `role = City admin`, `city = <shahar>`, `is_staff = ✓`. Superadmin (`role = Superadmin` yoki superuser) barcha shaharlarni ko'radi va `X-City-Id` orqali shahar almashtiradi.
3. Bosqichlar: har shaharga avtomatik 6 ta bosqich yaratiladi — Yangi, Tasdiqlandi, Yig'ilmoqda, Yo'lda, Yetkazildi, Bekor qilindi. *Order stages* bo'limida nomini, tartibini o'zgartirish yoki keraksizini `is_active` orqali o'chirish mumkin. Har shaharda bitta `is_initial` va bitta `is_canceled` bosqich bo'lishi kerak.
4. Operator `https://<frontend>/order-admin` manzilidan login va parol bilan kiradi. Konsol ommaviy saytda joylashgan, shuning uchun parollar kuchli bo'lsin va login urinishlari daqiqasiga 10 tadan oshmaydi.
5. Ish tartibi: yangi buyurtma kelganda ro'yxat o'zi yangilanadi va ovozli signal chiqadi → operator mijozga qo'ng'iroq qiladi (qo'ng'iroq jurnalga yoziladi) → kerak bo'lsa mahsulot, miqdor, manzil va yetkazish vaqtini o'zgartiradi → "Tasdiqlash" bosadi. Bekor qilish uchun sabab yozish majburiy.
6. Chek: buyurtma sahifasidagi "Chekni chop etish" brauzer print oynasini ochadi. Printer qog'ozi 80mm qilib sozlansa chek to'g'ri chiqadi; oddiy printerda ham chop etiladi.
7. Mijozlar: *Mijozlar* bo'limida shu shaharda buyurtma bergan foydalanuvchilar, ularning telefoni, buyurtmalar soni va umumiy summasi, har birining to'liq buyurtmalari ko'rinadi. Mehmon buyurtmalari (ro'yxatdan o'tmagan) faqat buyurtmalar ro'yxatida telefon bilan ko'rinadi.
8. Mijoz ilovasida buyurtma holati shahar bosqichining nomi va progress chizig'i bilan ko'rinadi.
