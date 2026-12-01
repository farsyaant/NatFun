# Peran & Siklus Keluarga — NatFun

Dokumen ini meringkas model peran NatFun (Child/Parent/Admin), alur pengajuan
dan tautan keluarga, model kepercayaan yang menegakkannya, dan keterbatasan
yang sudah diketahui. Sumber kebenaran untuk aturan izin adalah
`src/lib/permissions.ts` — dokumen ini **tidak** menulis ulang aturan yang
berbeda, hanya meringkasnya.

## 1. Peran × kemampuan

| Aksi (`Action` di `permissions.ts`) | Child (belum tertaut) | Child (tertaut ke Parent) | Parent | Admin |
|---|:-:|:-:|:-:|:-:|
| `view` — jelajahi katalog | ✓ | ✓ | ✓ | ✓ |
| `like` — suka entri | ✗ | ✓ | ✓ | ✗ |
| `comment` — komentar | ✗ | ✓ | ✓ | ✗ |
| `follow` — ikuti pengguna lain | ✗ | ✓ | ✓ | ✗ |
| `chat` — kirim/baca pesan | ✗ | ✓ | ✓ | ✗ |
| `profile` — halaman profil sendiri | ✗ | ✓ | ✓ | ✗ |
| `upload` — unggah observasi | ✗ | ✗ | ✓ | ✓ |
| `family` — buka halaman Keluarga | ✓ | ✓ | ✓ | ✗ |
| `requestParent` — ajukan jadi Parent (KTP) | ✓ | ✓ | ✗ | ✗ |
| `requestLink` — ajukan tautan ke Parent | ✓ | ✗ | ✗ | ✗ |
| `manageChildren` — terima/tolak/putus tautan anak | ✗ | ✗ | ✓ | ✗ |
| `monitorChildren` — pantau suka/komentar/chat anak | ✗ | ✗ | ✓ | ✗ |
| `moderate` — moderasi entri & pengajuan Parent | ✗ | ✗ | ✗ | ✓ |

Catatan yang mungkin tidak intuitif tapi sesuai kode saat ini:
- `like`/`comment`/`follow`/`chat`/`profile` memakai aturan `interactive` yang
  sama: `role === "Parent"` ATAU (`role === "Child"` DAN `parentWebId` terisi).
  **Admin tidak termasuk** — Admin tidak bisa menyukai/berkomentar/mengikuti/
  chat/membuka halaman profil sendiri sama sekali (Admin hanya mengunggah
  entri resmi dan memoderasi).
- `requestParent` hanya mensyaratkan `role === "Child"`, **tidak peduli**
  apakah `parentWebId` sudah terisi atau belum — Child yang sudah tertaut pun
  secara aturan boleh mengajukan jadi Parent.
- `manageChildren` dan `monitorChildren` sama-sama hanya `role === "Parent"`
  (tidak memverifikasi anak mana pun di level aturan ini — verifikasi "anak
  ini benar anak saya" dilakukan di dalam fungsi `family.ts`/`monitoring.ts`,
  bukan di `permissions.ts`).

Peran (`Role` di `src/lib/appState.ts`) ditentukan oleh `resolveRole`:
`Admin` (WebID == env `VITE_NATFUN_ADMIN_WEBID`) → `Parent` (ada dokumen
`${officialRoot}parents/<docId>.jsonld` berstatus `"approved"` milik WebID
ini) → `Child` (default, fail-closed).

## 2. Alur (teks)

### 2.1 Pengajuan Parent (Child → Admin)

1. Child membuka `/apply-parent`, unggah foto KTP.
2. `submitApplication` (`src/lib/parentApplication.ts`): PUT foto KTP ke
   `ktp/` **di Pod Child sendiri**, PUT `ktp/application.jsonld` (catatan
   lokal: `requestId`, `ktpUrl`), lalu POST pointer (requestId, WebID
   pemohon, URL KTP — **bukan isi KTP**) ke
   `${officialRoot}parent-requests/`.
3. Admin membuka `/admin/parents`, melihat pratinjau KTP (Admin punya Read
   khusus ke `ktp/` lewat `readAgents`), klik Setujui/Tolak.
4. `decideRequest`: PUT `${officialRoot}parents/<docId>.jsonld` (docId =
   SHA-256 WebID pemohon tanpa fragment — satu dokumen status per pemohon),
   lalu hapus dokumen pengajuan.
5. Pemohon login berikutnya: `getApplicationStatus` mencocokkan `requestId`
   lokal vs dokumen status (bukan timestamp — aman lintas perangkat). Bila
   `approved`/`rejected`, `cleanupOwnApplication` menghapus KTP + catatan
   lokal **dari Pod pemohon sendiri** (Admin tidak punya hak hapus di sana).
   `rejected`/`revoked` boleh mengajukan ulang (requestId baru).

### 2.2 Tautan Child ↔ Parent

1. Child (belum tertaut) membuka `/family`, masukkan WebID Parent.
2. `requestParentLink`: validasi target benar-benar berperan Parent → PUT
   catatan permintaan ke `family/requests/<linkId>.jsonld` **di Pod Child
   sendiri**, lalu POST indeks (TIDAK OTORITATIF) ke
   `${officialRoot}child-links/`.
3. Parent membuka `/family`: `listIncomingRequests` membaca indeks di
   `child-links/`, lalu **memverifikasi balik** ke
   `family/requests/<linkId>.jsonld` di Pod Child (linkId/childWebId/
   parentWebId harus cocok) — indeks yang tidak terverifikasi dibuang diam-diam.
4. Parent klik Terima/Tolak → `decideLink`: PUT
   `family/acceptances/<linkId>.jsonld` **di Pod Parent sendiri** dengan
   status `"accepted"`/`"declined"` — ini satu-satunya keputusan yang sah.
5. Child login berikutnya: `resolveParentOf` membaca permintaan di Pod
   sendiri, menemukan keputusan `"accepted"` di Pod Parent (dan memastikan
   Parent itu **masih** berperan Parent sekarang), lalu mengisi
   `parentWebId`. `initUserPod` kemudian memasang Parent sebagai
   `readAgents` pada `inbox/` + `messages/sent/` Child.

### 2.3 Pemutusan oleh Parent

1. Parent membuka `/family`, pilih anak terhubung, klik "Putus tautan"
   (konfirmasi dua langkah di UI).
2. `disconnectChild`: PUT ULANG `family/acceptances/<linkId>.jsonld`
   **miliknya sendiri** menjadi status `"revoked"` + `revokedAt` (field lain
   dipertahankan) — dokumen **tidak dihapus**.
3. Child login berikutnya: `resolveParentOf` tidak lagi menemukan keputusan
   `"accepted"` → `parentWebId` jadi `null` → `initUserPod` mencabut
   `readAgents` Parent dari `inbox/`+`sent/` Child.
4. Child boleh mengajukan tautan baru (linkId baru, ke Parent yang sama atau
   lain) kapan pun.

### 2.4 Pencabutan status Parent oleh Admin

1. Admin membuka `/admin/parents` bagian "Parent aktif", klik "Cabut status
   Parent" (konfirmasi dua langkah).
2. `revokeParent`: PUT ULANG `${officialRoot}parents/<docId>.jsonld`
   **miliknya sendiri** (Official Pod) menjadi status `"revoked"` + `revokedAt`
   (field lain dipertahankan) — dokumen **tidak dihapus**.
3. Efek berantai pada SEMUA anak yang tertaut ke Parent ini: `resolveRole`
   Parent itu sekarang kembali `Child`; syarat "parent masih Parent" di
   `resolveParentOf` otomatis gagal untuk setiap anaknya pada login
   berikutnya masing-masing anak → `parentWebId` jadi `null`,
   `readAgents` dicabut.
4. Mantan Parent (sekarang Child lagi) boleh mengajukan jadi Parent lagi
   lewat `/apply-parent` (requestId baru).

## 3. Model kepercayaan

- **Permintaan tautan sah hanya jika ada di Pod CHILD sendiri**
  (`family/requests/`). Dokumen di Pod lain tidak pernah dianggap permintaan
  yang sah.
- **Keputusan tautan sah hanya jika ada di Pod PARENT sendiri**
  (`family/acceptances/`). Status "accepted" di tempat lain tidak dipercaya.
- `${officialRoot}child-links/` hanyalah **kotak surat tak tepercaya**
  (append-only, authenticated read+append) — siapa pun yang login bisa
  menulis indeks palsu di sana. Kode SELALU memverifikasi balik ke Pod
  pemilik berwenang (child untuk permintaan, parent untuk keputusan) sebelum
  mempercayai apa pun dari container ini.
- **ACL dibentuk ulang deterministik dari state setiap login**
  (`initUserPod`/`initOfficialPod`), bukan dibaca lalu ditambal — jadi
  pemberian maupun pencabutan akses (mis. `readAgents` Parent pada
  `inbox/`+`sent/` Child) selalu konsisten dengan status Pod SAAT INI, bukan
  riwayat ACL sebelumnya.

## 4. Keterbatasan yang diketahui

1. **Jeda pencabutan akses chat**: pencabutan tautan (oleh Parent atau lewat
   pencabutan status Parent oleh Admin) baru benar-benar mencabut akses baca
   `inbox/`+`messages/sent/` Child pada **login berikutnya Child** — karena
   hanya Child yang bisa menulis ACL Pod miliknya sendiri. Sebelum Child
   login ulang, Parent (lama) masih bisa membaca chat itu.
2. **Pemeriksaan aplikasi tidak mengikat server**: `assertCan`, verifikasi
   `listMyChildren`, dsb. berjalan di kode klien (browser), bukan di server
   Solid. Satu-satunya yang benar-benar mengikat adalah ACL WAC tiap Pod —
   siapa pun dengan kredensial WebID bisa menulis langsung ke Pod miliknya
   sendiri lewat klien Solid lain (curl, SolidOS), melewati semua
   pemeriksaan aplikasi ini.
3. **`child-links/` menumpuk**: setiap pengajuan tautan menambah satu
   dokumen append-only baru; hanya Admin (pemilik ACL container itu) yang
   punya hak hapus. Aplikasi tidak pernah membersihkannya otomatis.
4. **KTP tersisa sampai pemohon login lagi**: Admin tidak punya hak hapus di
   Pod pemohon, jadi foto KTP + catatan lokal baru terhapus saat pemohon
   sendiri login (`cleanupOwnApplication`) setelah pengajuannya diputuskan.
5. **Suka/komentar anak terbaca semua pengguna login**: `activities/likes/`
   dan `activities/comments/` memakai ACL authenticated-read umum (bukan
   hanya Parent) sejak awal — Parent memantau lewat akses yang sama ini,
   bukan akses khusus baru.
6. **Dua implementasi ACL Turtle yang bisa berbeda**: `src/lib/acl.ts`
   (dipakai aplikasi, mendukung `readAgents`/pola append-only per fitur) dan
   `scripts/aclTurtle.mjs` (dipakai skrip seed, lebih sederhana — tidak
   mendukung `readAgents`). Mengubah salah satu tanpa yang lain bisa membuat
   ACL hasil seed berbeda dari ACL hasil login aplikasi normal.

## 5. Panduan uji manual (3 akun, 8 langkah)

Siapkan 3 WebID: **Admin** (sesuai `VITE_NATFUN_ADMIN_WEBID`), **P** (calon
Parent), **C** (anak).

1. Login **Admin** sekali dulu (Official Pod + container peran ter-init).
2. Login **C** → peran `Child`. Coba suka/komentar/ikuti/chat/unggah → semua
   ditolak; hanya Jelajahi yang berfungsi.
3. Login **P** → `/apply-parent` → unggah foto KTP → status "Menunggu".
4. Login **Admin** → `/admin/parents` → Setujui pengajuan P. Login **P**
   lagi → peran `Parent`; foto KTP sudah hilang dari Pod P; unggah observasi
   berhasil.
5. Login **C** → `/family` → ajukan tautan ke WebID P → "Menunggu". Login
   **P** → `/family` → Terima permintaan C. Login **C** lagi → tertaut ke P;
   suka/komentar/ikuti/chat kini terbuka.
6. Login **P** → `/monitor` → pilih C → lihat tab Aktivitas dan Chat C.
7. Login **P** → `/family` → anak C → "Putus tautan" (konfirmasi dua
   langkah). Login **C** lagi → kembali baca-saja; bisa ajukan tautan baru.
8. Login **Admin** → `/admin/parents` bagian "Parent aktif" → Cabut status
   P. Login **P** lagi → kembali `Child`; bisa ajukan `/apply-parent` lagi.

## 6. Persyaratan Node

Vitest di proyek ini butuh **Node ≥ 22.15** (lihat `.nvmrc` dan
`engines.node` di `package.json`) — versi Node yang lebih lama gagal start
test worker karena dependensi `jsdom`/`undici`. `npx tsc -b` dan
`npm run lint` tidak punya batasan ini.
