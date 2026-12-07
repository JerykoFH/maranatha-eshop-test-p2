# Panduan Testing — Maranatha E-Shop

Dokumentasi ini menjelaskan peta test, cara menjalankan, cara menulis test baru, konvensi, kontrak error API, dan pemecahan masalah umum di repositori ini.

---

## 1. Peta Test

### A. Unit Test API (`apps/api/tests/unit/`)
Berjalan cepat tanpa database maupun jaringan (`bun:test`).

| File | Yang Diuji | Jenis | Kebutuhan |
|---|---|---|---|
| `apps/api/tests/unit/order-code.test.ts` | `generateOrderCode`: prefix `ORD-` + 8 karakter tanpa `I/O/0/1` | Unit | Tidak ada |
| `apps/api/tests/unit/auth.test.ts` | `adminToken` (konsistensi/beda secret) & `adminPasswordMatches` (benar, salah, length mismatch) | Unit | Tidak ada |
| `apps/api/tests/unit/member-session.test.ts` | `memberToken` & `memberIdFromCookie` (cookie valid, kosong, salah) | Unit | Tidak ada |
| `apps/api/tests/unit/s3.test.ts` | `createS3Presigner` via mock: tolak non-gambar (`INVALID_CONTENT_TYPE`) & format key `products/<uuid>-<nama>` | Unit | Tidak ada (mock S3) |
| `apps/api/tests/unit/env.test.ts` | `envFromProcess`: env lengkap valid & throw `env <KEY> is required` jika ada yang hilang | Unit | Tidak ada |
| `apps/api/tests/unit/shared.test.ts` | `createOrderSchema`: validasi email, `qty > 99`, `address < 10`, dan strip field harga client | Unit | Tidak ada |

### B. Integration Test API (`apps/api/tests/`)
Menguji endpoint Hono (`buildApp` + `app.request`) dengan database MySQL nyata di port `3308`.

| File | Yang Diuji | Jenis | Kebutuhan |
|---|---|---|---|
| `apps/api/tests/setup.ts` | Helper DB test: `setupTestDb`, `getTestPool`, `resetToSeed`, `teardownTestDb` | Helper | MySQL test (`:3308`) |
| `apps/api/tests/db.test.ts` | Skema Drizzle, 8 produk seed, idempotensi seed, keunikan `orders.code`, verifikasi member demo | Integration | MySQL test (`:3308`) |
| `apps/api/tests/products.test.ts` | `GET /api/products`, `GET /api/products/:id` (aktif, nonaktif 404, unknown 404), `GET /health` | Integration | MySQL test (`:3308`) |
| `apps/api/tests/orders.test.ts` | `POST /api/orders` & `GET /api/orders/:code` (kalkulasi server, member vs guest, stok, validasi edge case) | Integration | MySQL test (`:3308`) |
| `apps/api/tests/member-auth.test.ts` | Register, login, `/me`, dan logout member dengan cookie `member_session` | Integration | MySQL test (`:3308`) |
| `apps/api/tests/admin-auth.test.ts` | Login, guard middleware, proteksi secret, dan logout admin (`admin_session`) | Integration | MySQL test (`:3308`) |
| `apps/api/tests/admin-orders.test.ts` | List order admin, `approve` (kurangi stok, set `paidAt`), `cancel`, dan `INVALID_STATE` | Integration | MySQL test (`:3308`) |
| `apps/api/tests/admin-products.test.ts` | CRUD produk admin, arsip produk (`isActive: false`), dan presigned upload | Integration | MySQL test (`:3308`) |

### C. E2E Test Web (`apps/web/e2e/`)
Menguji alur pengguna nyata di browser menggunakan Playwright (`*.spec.ts`).

| File | Yang Diuji | Jenis | Kebutuhan |
|---|---|---|---|
| `apps/web/e2e/eshop.spec.ts` | SSR home & produk, cart + reload (`localStorage`), checkout → `/order/:code` (`Menunggu Pembayaran`) → admin approve (`Sudah Dibayar`), register → login → logout member | E2E | MySQL dev (`:3306`), API (`:8787`), Web (`:5173`) |

---

## 2. Cara Menjalankan Test

### Prasyarat
- **Unit test API**: cukup Bun (`>= 1.1`), tidak butuh Docker/MySQL.
- **Integration test API**: nyalakan MySQL test di port `3308`:
  ```powershell
  docker compose up -d mysql-test
  ```
  DSN test di `apps/api/tests/setup.ts` menggunakan `mysql://root:root@localhost:3308/maranatha_test` (sesuai `DATABASE_URL_TEST` di `.env.example`).
- **E2E Playwright**: nyalakan MySQL dev (`:3306`), migrasi & seed database, serta jalankan API (`:8787`):
  ```powershell
  docker compose up -d mysql
  $env:DATABASE_URL="mysql://root:root@localhost:3306/maranatha"
  cd apps/api
  bun run src/db/migrate.ts
  bun run src/seed.ts
  bun run dev
  ```

### Perintah Menjalankan
```powershell
# 1. Semua unit test API (tanpa DB)
cd apps/api
bun test tests/unit

# 2. Semua test API (unit + integration, butuh mysql-test di :3308)
cd apps/api
bun test

# 3. Filter satu file test API
cd apps/api
bun test tests/orders.test.ts

# 4. Typecheck API dan Web
bun run typecheck
bun run --filter web check

# 5. E2E test Web (Playwright; pastikan API :8787 & MySQL :3306 sudah aktif)
cd apps/web
bunx playwright test
```

> **Penting:** Selalu jalankan `bun test` dari direktori `apps/api` (bukan dari root repo), karena `runMigrations()` membaca folder `./drizzle` relatif terhadap working directory saat ini.

---

## 3. Cara Menulis Test Baru

### Pola Integration Test API (`apps/api/tests/`)
Gunakan pola yang sama seperti di `apps/api/tests/admin-auth.test.ts`:
1. Inisialisasi DB test lewat `setupTestDb()`, `getTestPool()`, `resetToSeed()`, dan `teardownTestDb()` dari `./setup`.
2. Bangun instance aplikasi tanpa membuka port jaringan menggunakan `buildApp({ pool, env })` dari `../src/app`.
3. Panggil endpoint langsung lewat `app.request("/api/...", { ... })`.
4. Palsukan cookie autentikasi memakai `adminToken` + `ADMIN_COOKIE` (atau `memberToken` + `MEMBER_COOKIE`) tanpa perlu round-trip login jika menguji endpoint terproteksi.

Contoh ringkas (mengikuti `apps/api/tests/admin-auth.test.ts`):
```ts
import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { setupTestDb, getTestPool, teardownTestDb } from "./setup";
import { buildApp } from "../src/app";
import { adminToken, ADMIN_COOKIE } from "../src/lib/auth";
import type { Env } from "../src/env";

let pool: ReturnType<typeof getTestPool>;

beforeAll(async () => {
  await setupTestDb();
  pool = getTestPool();
});

afterAll(async () => {
  await teardownTestDb();
});

// Definisikan objek env sesuai kebutuhan test
const cookie = `${ADMIN_COOKIE}=${adminToken(env.adminSessionSecret)}`;

test("contoh endpoint terproteksi admin", async () => {
  const app = buildApp({ pool, env });
  const res = await app.request("/api/admin/orders", {
    headers: { cookie },
  });
  expect(res.status).toBe(200);
});
```

### Pola Unit Test API (`apps/api/tests/unit/`)
- Jangan menyentuh database, jaringan, atau mengimpor `src/index.ts`.
- Jika modul bergantung pada SDK eksternal (seperti `@aws-sdk/*` di `s3.ts`), mock modul dengan `mock.module(...)` lalu lakukan dynamic `await import(...)` setelah mock terdaftar.

### Pola E2E Playwright (`apps/web/e2e/`)
- Fokus pada interaksi pengguna nyata (klik, isi form, cek teks/URL yang tampil di layar), jangan meng-assert state internal.
- Setelah `page.goto(...)`, tunggu halaman terhidrasi (`await page.waitForLoadState("networkidle")`) sebelum menekan tombol interaktif agar event handler Svelte 5 sudah terpasang.

---

## 4. Konvensi Penamaan & Struktur

- **Unit test API**: `apps/api/tests/unit/<nama-modul>.test.ts` (satu file per modul sumber).
- **Integration test API**: `apps/api/tests/<fitur>.test.ts`.
- **E2E test Web**: `apps/web/e2e/<skenario>.spec.ts` (ekstensi `*.spec.ts` untuk Playwright).

---

## 5. Kontrak Error API

Semua error API selalu dikembalikan dalam bentuk JSON:
```json
{ "error": "KODE_ERROR" }
```
Saat menulis assertion di test, pastikan memeriksa HTTP status sekaligus nilai persis `body.error`:

| Kode Error | HTTP Status | Kapan Terjadi |
|---|---|---|
| `VALIDATION` | `400` | Payload JSON tidak valid atau gagal validasi skema Zod |
| `PRODUCT_UNAVAILABLE` | `400` | Produk tidak ditemukan atau sedang nonaktif (`isActive: false`) saat checkout |
| `INVALID_CONTENT_TYPE` | `400` | Tipe file upload bukan `image/jpeg`, `image/png`, atau `image/webp` |
| `UNAUTHORIZED` | `401` | Cookie sesi admin/member tidak ada atau tidak valid |
| `WRONG_PASSWORD` | `401` | Password admin salah saat login |
| `WRONG_CREDENTIALS` | `401` | Email atau password member salah saat login |
| `NOT_FOUND` | `404` | Produk atau order tidak ditemukan |
| `OUT_OF_STOCK` | `409` | Stok tidak mencukupi saat checkout (`items: [{ productId, available }]`) atau saat approve |
| `INVALID_STATE` | `409` | Transisi status order tidak valid (mis. approve/cancel order yang sudah `paid` atau `cancelled`) |
| `EMAIL_TAKEN` | `409` | Email sudah terdaftar saat registrasi member |
| `INTERNAL` | `500` | Kesalahan internal tak terduga (mis. gagal membuat kode order unik setelah retry) |

---

## 6. Pemecahan Masalah Umum

- **`ECONNREFUSED` pada port `3308` saat menjalankan `bun test`**:
  Container `mysql-test` belum menyala. Pastikan Docker Desktop berjalan, lalu jalankan `docker compose up -d mysql-test`.
- **`ER_ACCESS_DENIED_ERROR` saat koneksi MySQL**:
  Pastikan kredensial DSN (`root:root`) cocok dengan container Docker yang berjalan, atau hentikan MySQL lokal lain yang memakai port `3306`/`3308`.
- **Migrasi tidak ditemukan (`No file ./drizzle/meta/_journal.json`)**:
  Anda menjalankan `bun test` dari root repo. Masuk ke `apps/api` terlebih dahulu (`cd apps/api && bun test`).
- **Port `3308` atau `3306` bentrok**:
  Cek service MySQL lain di host Windows (`Get-Service *mysql*`) atau container Docker lain yang sedang memakai port tersebut.
- **Test integrasi flaky (jumlah produk/order sisa dari file test lain)**:
  Panggil `await resetToSeed()` di awal test yang sensitif terhadap jumlah/keadaan data awal, atau di `afterAll` sebelum `teardownTestDb()`.
- **Playwright gagal klik tombol setelah `goto()` di SvelteKit**:
  Tambahkan `await page.waitForLoadState("networkidle")` agar SvelteKit selesai melakukan *client-side hydration* sebelum aksi klik.
