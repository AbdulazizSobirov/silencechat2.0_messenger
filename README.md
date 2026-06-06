# SilenceChat

Pufakchali real-time web-messenger — **neo-brutalist dizayn**. Svelte + Vite (frontend), Node + Express + Socket.IO + SQLite (backend), PWA.

> **Bosqich 9 — Xabar amallari + yangi dizayn:**
> xabarni **tahrirlash** (✎), **o‘chirish** (🗑), **nusxalash** (⧉), **reaksiyalar** (emoji),
> hammasi qalin chiziqli, qattiq soyali, yorqin **neo-brutalist** uslubda.
> Avvalgilar: auth · 1-ga-1 va guruh · pufakchalar + imzo animatsiya · online/typing/o‘qildi ·
> o‘qilmagan · media/stiker/reply/forward · profil/avatar/bio · mavzu · qidiruv · PWA · prod.

## Ishga tushirish (dev)
```bash
cd server && cp .env.example .env && npm install && npm run dev          # :3000
cd client && cp .env.example .env && npm install && npm run dev -- --host # :5173
```

## Xabar amallari (Bosqich 9)
Xabar ustiga **bosing** — tepasida amal paneli chiqadi:
- tezkor reaksiyalar ❤️ 👍 😂 🔥 👏 (yoki reaksiya chipiga bosib o‘zgartirish)
- ↩ javob · ⤳ yo‘naltirish · ⧉ nusxa
- o‘zingiznikida: ✎ tahrirlash · 🗑 o‘chirish (hammadan)
Tahrirlangan xabarda "tahrirlandi" belgisi chiqadi.

## Yangilashda
- Migratsiya **004** (reaksiyalar jadvali) avtomatik qo‘llanadi; eski ma’lumotlar saqlanadi.
- Yangi paket yo‘q — `npm install` keyin `pm2 restart all` yetarli.
- Brauzerda **Ctrl+Shift+R** (yangi dizayn keshi uchun).

## Production
Domen + SSL + PWA + PM2: **`DEPLOY.md`** ga qarang.

## Keyingi (oxirgi feature qadam)
Ovozli xabar (mikrofon) · eski xabarlarni asta yuklash (pagination) · oflayn navbat. Keyin Android (Capacitor).
