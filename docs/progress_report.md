# Progress Report — NatFun (National Flora & Fauna)

**Tanggal:** 12 November 2026
**Revisi terakhir:** `22297a5` — "update province map ver1"
**Dokumen acuan:** `docs/NatFun_PRD.md`, `docs/NatFun_SRS.md`

---

## 1. Ringkasan Progress

| Kategori | Progress | Keterangan |
|---|---|---|
| **Fungsional inti (login, katalog, browse, unggah, moderasi, interaksi, DM)** | **± 85%** | Semua modul utama terimplementasi, namun sebagian masih memiliki bug yang perlu diperbaiki |
| **Peran & keluarga (Child/Parent/Admin)** | **± 50%** | Berjalan, tetapi alurnya akan **dirombak** sesuai arah produk baru (lihat §4) |
| **Fitur baru yang disepakati** | **0%** | Belum diimplementasi (lihat §5) |
| **Infrastruktur & QA** | **100%** | Build ✓, lint 0 warning ✓, 123 test hijau ✓, deploy config ✓ |
| **Keseluruhan proyek** | **≈ 75%** | Terhadap scope prototipe yang diperluas |

> **Catatan:** Progress diturunkan dari ~92% menjadi **~75%** karena (a) masih banyak
> fitur yang memiliki bug di lapangan, dan (b) ada tambahan scope fitur baru yang belum
> diimplementasi sama sekali (§5). Validasi ML pre-upload (F-06/FR-VAL) **dihapus dari
> scope** — moderasi sepenuhnya bergantung pada persetujuan Admin.

## 2. Kondisi Kualitas (terverifikasi saat laporan dibuat)

- **Build produksi:** `tsc -b && vite build` ✓ lolos (Vite 8 + Rolldown, ~129 KB gzip utama)
- **Lint:** oxlint ✓ **0 warning**
- **Test otomatis:** **123 test / 25 file — semua lulus** (Vitest + Testing Library)
- **Git:** working tree bersih, semua commit di `main`

## 3. Modul/Fungsional Selesai ✅ (dengan catatan bug)

### Core (`src/lib/` — lapisan akses data Solid)

| Modul | File | Status |
|---|---|---|
| Solid-OIDC login/logout/restore (F-01) | `lib/auth.ts` | ✅ + test |
| Profil WebID (nama, `pim:storage`) | `lib/profile.ts` | ✅ + test |
| Struktur container + ACL WAC (Appendix A) | `lib/acl.ts`, `lib/podInit.ts` | ✅ + test |
| Primitif LDP (list/put/post/delete) | `lib/ldp.ts` | ✅ + test |
| Resolusi peran Child/Parent/Admin | `lib/appState.ts` | ✅ + test — *alur peran akan dirombak, lihat §4* |
| Katalog, submission, decision, report | `lib/catalog.ts` | ✅ + test |
| Unggah observasi + strip EXIF | `lib/observations.ts` | ✅ + test |
| Like/komentar + verifikasi lazy | `lib/interactions.ts` | ✅ + test — *masih ada bug tampilan entri* |
| Follow + perhitungan mutual | `lib/social.ts` | ✅ + test — *bug pada bagian following sudah diperbaiki (`6f5628b`)* |
| DM pod-to-pod inbox/sent | `lib/messages.ts` | ✅ |
| Child link + acceptance | `lib/family.ts` | ✅ + test — *alur akan diubah, lihat §4* |
| Strip EXIF & thumbnail | `lib/image.ts` | ✅ |
| Concurrency (ETag/If-Match), retry fetch, cache gambar | `lib/concurrency.ts`, `lib/fetchRetry.ts`, `lib/imageCache.ts` | ✅ + test |

### Halaman (`src/pages/`)

Landing/login · Browse + filter + pencarian + **peta provinsi SVG interaktif** (diperbarui
di commit terakhir `22297a5`) · EntryDetail · Upload (Parent) · MySubmissions ·
AdminQueue (moderasi approve/reject/unlist) · Following · Messages · Family · Profile —
semuanya terimplementasi beserta test-nya.

### Infrastruktur & Tooling

- **Seed data resmi:** `scripts/fetchSeedPhotos.mjs` (foto berlisensi Wikimedia Commons) dan `scripts/seedOfficialPod.mjs`
- **Deployment:** `Dockerfile` (Nginx), `Dockerfile.css` (Community Solid Server lokal), `vercel.json` (SPA fallback)
- **Dokumen:** PRD, SRS (IEEE 830) dengan traceability matrix

## 4. Perubahan Arah Produk: Alur Peran Baru 🔁

Keputusan produk terbaru mengubah fundamental alur peran. Implementasi saat ini
(`lib/family.ts`, `lib/appState.ts`, halaman Family) **perlu didesain ulang**:

| Aspek | Lama (implementasi saat ini) | Baru (akan diimplementasi) |
|---|---|---|
| Registrasi pengguna baru | Langsung dianggap Parent (A-03) | Pengguna baru masuk sebagai **Child** terlebih dahulu |
| Menjadi Parent | Default untuk semua orang dewasa | Child mengajukan **request upgrade ke Parent → dimoderasi Admin** |
| Verifikasi Parent | Tidak ada | Parent mengunggah **KTP**; **hanya Admin** yang punya akses *read* ke URI KTP (URI tidak dibagikan ke user lain) |
| Menghubungkan anak | Parent mengirim link ke WebID anak | **Child mengirim request "menjadi child" ke Parent** → Parent menyetujui (accept) |
| Hak unggah | Parent bisa unggah | **Child sama sekali tidak bisa mengunggah** — tujuan utama NatFun adalah *mengontrol aktivitas anak di internet*; hanya konten flora/fauna relevan yang masuk, melalui Parent + moderasi Admin |

**Keuntungan baru untuk Parent (belum diimplementasi):** dashboard monitoring aktivitas
anak — postingan apa yang di-*like* anak, komentar apa yang anak tulis di suatu postingan,
dan akun apa saja yang di-*follow* oleh anak.

## 5. Fitur Baru — Belum Diimplementasi 🔴

| # | Fitur | Deskripsi |
|---|---|---|
| N-01 | **Konteks status konservasi** | Orang awam harus paham maksud status konservasi (CR, EN, VU, dll.) — tambahkan penjelasan/tooltip edukatif di seluruh aplikasi |
| N-02 | **Fitur komunitas** | Ruang komunitas bagi pengguna (mis. diskusi, berbagi temuan) — belum ada sama sekali |
| N-03 | **Visual peta provinsi** | Riset referensi desain peta provinsi yang bagus dan informatif (saat ini masih tile-grid SVG versi 1) |
| N-04 | **Copywriting** | Perbaikan seluruh teks UI agar komunikatif dan ramah pengguna awam |
| N-05 | **Penjelasan lisensi** | Pengguna awam tidak paham arti pilihan lisensi (CC BY, dll.) — perlu penjelasan sederhana saat memilih lisensi unggahan |
| N-06 | **Monitoring aktivitas anak oleh Parent** | Like, komentar, dan follow anak terlihat oleh Parent-nya (terkait §4) |
| N-07 | **Alur request Child→Parent & verifikasi KTP** | Moderasi upgrade peran oleh Admin + penyimpanan KTP dengan ACL ketat (terkait §4) |
| N-08 | **Alur request "menjadi child"** | Child mengirim request ke Parent, Parent yang menyetujui (terkait §4) |
| N-09 | **Kualitas foto seed** | Ganti foto yang bermasalah: moncong terpotong, lukisan/ilustrasi, blur, foto orang tidak relevan — cari foto Commons yang bersih dan bagus |

## 6. Bug yang Diketahui 🐞

Masih banyak fitur memiliki bug di lapangan; perbaikan didahului test regresi (RED)
sebelum fix (GREEN) sesuai konvensi proyek. Bug yang baru diperbaiki:

- Entri tidak muncul (`dd45dd5`, `cec0985`)
- Bagian following (`6f5628b`)

Pencatatan bug berikutnya akan ditambahkan ke bagian ini.

## 7. Batasan Prototipe yang Disengaja (SRS Appendix E)

| ID | Batasan | Mitigasi |
|---|---|---|
| L-02 | Moderasi mengontrol *discoverability*, bukan akses | Diterima untuk prototipe; didokumentasikan |
| L-03 | Pembatasan Child di level aplikasi, bukan server Solid | Konten Child tidak bisa masuk katalog |
| L-05 | Inbox menerima Append dari siapa pun → spam mungkin | Filter receiver-side hanya mutual (FR-DM-04) |
| L-06 | Interaksi Append-only, tidak bisa dihapus aktor | Verifikasi lazy (FR-INT-05) |
| L-09 | DM tidak terenkripsi | Diungkapkan ke pengguna (FR-DM-08) |

## 8. Langkah Selanjutnya (prioritas)

1. **Perbaikan bug** fitur yang ada (didahului test regresi)
2. **Desain ulang alur peran** (§4): Child-first → request Parent via moderasi Admin → verifikasi KTP dengan ACL ketat; request child dari anak ke Parent
3. **Implementasi N-06** monitoring aktivitas anak oleh Parent
4. **Konteks edukatif** (N-01, N-05): penjelasan status konservasi & lisensi untuk awam
5. **Fitur komunitas** (N-02) — riset & desain terlebih dahulu
6. **Riset visual peta provinsi** (N-03) dan **copywriting** (N-04)
7. **Refresh foto seed** (N-09)
8. Demo acceptance SRS Appendix C end-to-end
