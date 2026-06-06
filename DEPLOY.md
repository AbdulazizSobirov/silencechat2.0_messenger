# SilenceChat — Production (domen + SSL + PWA)

Prod'da **bitta Node server** ham API/Socket.IO, ham tayyor frontend'ni beradi.
Oldida **nginx** (domen + HTTPS), tepada **PM2** (doimiy ishlash).

## 1) Kodni olish
```bash
cd /root
git clone <REPO> silencechat && cd silencechat
```

## 2) Frontend build
```bash
cd client
npm install
npm run build          # -> client/dist
```

## 3) Backend build + .env
```bash
cd ../server
npm install
npm run build          # -> dist (sql migratsiyalar ham ko'chiriladi)
cp .env.example .env
nano .env
```
`.env` da (prod uchun **shart**):
```
PORT=3000
NODE_ENV=production
CORS_ORIGIN=https://silencechat.duckdns.org
JWT_ACCESS_SECRET=<openssl rand -hex 32>
JWT_REFRESH_SECRET=<openssl rand -hex 32>
```
> `NODE_ENV=production` da `dev_...` kalitlar bilan server ishlamaydi (himoya).

## 4) PM2 bilan ishga tushirish
```bash
NODE_ENV=production pm2 start dist/index.js --name silencechat
pm2 save
pm2 startup     # chiqgan buyruqni bajaring (reboot'da avtomatik)
```
Server `localhost:3000` da. U `../client/dist` ni avtomatik topib beradi
(log'da “frontend build beriladi: …” ko'rinadi).

## 5) nginx (domen + WebSocket)
`/etc/nginx/sites-available/silencechat`:
```nginx
server {
  listen 80;
  server_name silencechat.duckdns.org;
  client_max_body_size 30M;

  location / {
    proxy_pass http://localhost:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/silencechat /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo ufw allow 'Nginx Full'
```

## 6) HTTPS (Let's Encrypt)
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d silencechat.duckdns.org
```
Certbot 80 -> 443 redirect'ni o'zi sozlaydi. Endi: **https://silencechat.duckdns.org**

## 7) PWA / "ilovadek" o'rnatish
HTTPS yoqilgach, telefon brauzerida saytni oching → menyudan **"Bosh ekranga qo'shish"**.
Ikonka chiqadi, to'liq ekran, oflayn qobiq — App Store'siz.

## Yangilash (keyingi safar)
```bash
cd /root/silencechat && git pull
cd client && npm install && npm run build
cd ../server && npm install && npm run build
pm2 restart silencechat
```

## Android (keyingi qadam)
HTTPS domen tayyor bo'lgach, **Capacitor** bilan shu web ilovani Android APK/AAB ga o'rab,
push-bildirishnoma (FCM) qo'shib, Play Store'ga joylash mumkin. Buni alohida bosqichda qilamiz.
