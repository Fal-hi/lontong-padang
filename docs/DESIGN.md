# Desain Antarmuka Lonpad Jauh

Dokumen ini adalah sumber kebenaran tampilan aplikasi kasir Lonpad Jauh: inventaris layar, masalah UX, tema, token, dan pola komponen. Logika bisnis, layanan Supabase, store, tipe data, payload RPC, dan aturan peran tidak diatur di sini dan tidak diubah oleh redesign ini.

Redesign dikerjakan dengan Hallmark v2.0.0 (mode `redesign`, kedalaman `full`, cakupan `app`).

---

## 1. Inventaris layar dan alur

Frekuensi di bawah adalah perkiraan dari peran dan alur kerja warung, bukan hasil pengukuran.

| Layar | File | Pemakai | Frekuensi | Alur utama |
| :--- | :--- | :--- | :--- | :--- |
| Login | `features/auth/LoginPage.tsx` | Semua | Sekali per shift | Email + kata sandi, ingat saya |
| Dasbor (Beranda) | `features/dashboard/DashboardPage.tsx` | Semua | Sering dilirik | Ringkasan hari ini, aksi cepat, **tutup hari** (pemilik) |
| Daftar Pesanan | `features/orders/OrdersPage.tsx` | Staff, pemilik | Sangat sering (tiap pesanan) | Cari, saring, buka detail, batalkan |
| Pesanan Baru | `features/orders/NewOrderPage.tsx` | Staff, pemilik | Sangat sering, terutama jam ramai | Pilih menu, jumlah, sumber, pembayaran, simpan |
| Detail Pesanan | `features/orders/OrderDetailPage.tsx` | Staff, pemilik | Sangat sering | Proses, selesai, bayar, batal, koreksi (pemilik) |
| Menu | `features/menu/MenuPage.tsx` | Staff, pemilik | Beberapa kali sehari | Tandai habis/tersedia, aktifkan, tambah produk |
| Kalkulator | `features/calculator/CalculatorPage.tsx` | Staff | Sesekali | Hitung kembalian |
| Laporan | `features/reports/ReportsPage.tsx` | Pemilik harian, staff sesekali | Harian | Omzet (staff: penjualan saja; pemilik: keuangan) |
| Pengaturan | `features/settings/SettingsPage.tsx` | Semua | Jarang | Profil toko, mode gelap, keluar |
| Tutup hari | bagian dari Dasbor | Pemilik | Sekali sehari | Tutup buku harian |
| Pengeluaran | **tidak ada di frontend** | Pemilik | | Tabel `expenses` ada di basis data, tetapi belum ada layar. Tidak dibuat dalam redesign ini (lihat § 9). |

## 2. Masalah UX per layar (sebelum redesign)

Diukur di browser pada 390 x 844 dengan data mock; angka target tap dihitung skrip (elemen interaktif di bawah 44 x 44 px).

**Semua layar (shell)**
- Navigasi bawah berisi 6 item dengan label 10 px; target sempit dan label sulit dibaca di bawah matahari.
- Header memuat sapaan, nama toko, tanggal (digabung titik tengah), dan 3 ikon; titik merah pada lonceng adalah hiasan, bukan notifikasi nyata.
- Warna tombol berganti per aksi (hijau, biru, ungu, kuning, merah, gradien) sehingga tidak ada hierarki aksi.
- Ikon emoji (📋, ⚠️, ⚡), titik berdenyut dan `animate-ping`/`animate-bounce` tanpa fallback `prefers-reduced-motion`.
- `user-scalable=no` di viewport memblokir zoom; `lang="en"` untuk UI berbahasa Indonesia.
- Tidak ada tanda saat offline.
- Logo pihak ketiga (GrabFood, GoFood, ShopeeFood) dipakai sebagai lencana.

**Daftar Pesanan**: 32 target tap di bawah 44 px. Empat baris chip filter (tanggal, platform, status, pembayaran) mendorong daftar ke layar kedua. Kartu memuat tombol "Batalkan" di dalam area kartu yang bisa diketuk (salah ketuk = batal). Status dibedakan terutama dengan warna garis kiri.

**Pesanan Baru**: menu baru muncul setelah formulir sumber, ref, nama, waktu, dan pembayaran, jadi hal pertama yang dibutuhkan kasir ada di layar kedua. Setiap ketukan menu memunculkan toast (gangguan saat ramai). Input 14 px memicu zoom di iOS. Daftar menu digulir di dalam kotak bertinggi tetap (gulir di dalam gulir). Add-on belum bisa dipilih.

**Detail Pesanan**: lima gaya tombol berbeda bertumpuk; aksi utama tidak berada di zona jempol. Banner menggunakan emoji dan animasi ping. Dialog koreksi berbentuk modal di tengah layar dengan `<select>` kecil. Koreksi menghapus add-on yang sudah ada pada pesanan (item dipetakan dengan `addons: []`).

**Dasbor**: enam kartu statistik dengan ikon berwarna dan panah tren yang tidak diukur; aksi cepat duplikat navigasi; kartu platform memakai logo pihak ketiga.

**Laporan**: pola kartu statistik yang sama; grafik di dalam kartu.

**Menu**: 38 target tap kecil; dua sakelar per baris tanpa label yang jelas untuk pembaca layar; tombol tambah mengambang menutupi konten.

**Pengaturan**: kartu bertumpuk; tombol simpan bergradien.

**Login**: kartu di tengah dengan logo gradien; tombol "Tampilkan" kata sandi kecil.

## 3. Tema

**Dose** (dibagikan Hallmark, 1 dari 3, seed `mobile-cashier-order-bookkeeping-462a·1c0d3bc6·2026-12-10·r0`), dipakai sebagai material, bukan tata letak.

Alasan: kertas terang yang hangat tetap terbaca di warung yang terang; satu hijau "apotek" meneruskan hijau emerald yang sudah dikenal pengguna; kontrol "plastik cetak" yang turun 3 px saat ditekan memberi umpan balik sentuh yang jelas; label bergaya etiket apotek (DM Mono) cocok untuk nomor pesanan `LP-20261210-0006`, jam, dan nominal. Dua tema lain ditolak: Dusk gelap (pudar di bawah matahari), Sticker terlalu ramai untuk alat kasir.

Yang diambil dari Dose: palet, tiga huruf, radius, permukaan plastik bening, cap "Dibayar". Yang tidak diambil: cahaya jendela yang bergerak, butiran kertas, tata letak halaman pemasaran.

**Tanda tangan layar**: menu Pesanan Baru sebagai baki kompartemen plastik (satu warna plastik pucat per kategori, seperti kotak obat harian) dan detail pesanan sebagai etiket kertas dengan cap pembayaran.

**Penyimpangan yang disengaja dari Dose**
- Dose melarang merah untuk keadaan. Di sini merah (`--color-error`) dipakai **hanya** untuk pesan error server dan tombol konfirmasi pembatalan. Keadaan pesanan tetap tanpa merah/kuning: status dibedakan dengan ikon dan teks.
- "Belum dibayar" memakai tinta gelap terisi (bukan abu-abu) karena uang yang belum ditagih harus paling terlihat di kasir.
- Font dipasang lokal (`public/fonts`) dengan `font-display: optional` dan preload, bukan dari CDN, supaya tidak ada pergeseran tata letak dan tidak bergantung koneksi.

## 4. Floor dan gate Hallmark yang berlaku

Seluruh Floor berlaku untuk layar aplikasi, antara lain: semua warna dan font lewat token; tanpa `transition: all`; `overflow-x: clip` pada `html` dan `body`; `:focus-visible` instan di semua kontrol; fallback `prefers-reduced-motion`; tanpa angka karangan; tanpa label huruf kapital berjarak; tanpa string meta bertitik tengah, panah menempel, atau titik status hiasan; tanpa emoji sebagai ikon; tanpa kartu di dalam kartu; kontras AA; tanpa em dash.

Gate pemasaran (hero, fold, anggaran kata per layar, ritme seksi) tidak berlaku untuk layar aplikasi (`sloplint --scope app`).

## 5. Token desain

Satu sumber kebenaran: `src/styles/tokens.css` (blok `@theme` Tailwind 4, sehingga setiap token juga menjadi utilitas, misalnya `bg-paper`, `text-ink`, `rounded-card`). Mode gelap menimpa token yang sama di `.dark`.

### Warna (OKLCH)

| Token | Terang | Gelap | Peran |
| :--- | :--- | :--- | :--- |
| `--color-paper` | 97.6% 0.011 88 | 16% 0.01 170 | Latar aplikasi |
| `--color-surface` | 99.3% 0.006 88 | 21% 0.012 170 | Kartu, etiket, sheet |
| `--color-paper-2` / `-3` | 96.5% 0.02 160 / 93% 0.036 160 | 20% / 25% | Sumur bertint, tag "Diproses" |
| `--color-ink` / `-2` | 21% 0.025 170 / 31% | 95% / 86% | Teks utama |
| `--color-muted` | 49% 0.024 165 | 72% | Teks sekunder, tepi input (3:1) |
| `--color-rule` | 86.5% 0.022 140 | 32% | Garis rambut |
| `--color-accent` | 50% 0.13 160 | 72% 0.13 160 | Aksi utama, tab aktif, fokus |
| `--color-accent-soft` | 88% 0.08 160 | 34% 0.07 160 | Terpilih ("mint"), tag Selesai |
| `--color-accent-ink` | 99% 0.006 160 | 18% 0.03 165 | Teks di atas aksen |
| `--color-error` / `-soft` | 52% 0.19 27 / 95% 0.03 27 | 74% / 28% | Error server, konfirmasi batal |
| `--p-tue`, `--p-wed`, `--p-fri` | plastik pucat | plastik 40% | Kompartemen kategori Lontong, Tambahan, Minuman |

Postur warna: **committed** (kertas hangat dan plastik membawa warna; hijau hanya untuk sinyal).

### Status: ikon + teks, tidak hanya warna

| Status | Tampilan | Ikon (lucide) |
| :--- | :--- | :--- |
| Baru | Garis tepi muted, teks tinta | `CircleDashed` |
| Diproses | Sumur hijau pucat | `CookingPot` |
| Selesai | Mint, teks hijau tua | `CircleCheck` |
| Dibatalkan | Abu, teks muted | `CircleX` |
| Dibayar | Teks hijau tua tanpa isi | `BadgeCheck` |
| Belum dibayar | Tinta gelap terisi, teks kertas | `Wallet` |
| Sumber (Grab, GoFood, ShopeeFood, Manual) | Chip teks bergaris, tanpa logo | none |

### Tipografi

| Peran | Huruf | Ukuran |
| :--- | :--- | :--- |
| Judul layar, total | Schibsted Grotesk 700, tracking -0.03em | 23 / 27.6 px |
| Teks, tombol, label | Instrument Sans 400/500 | 16 px (label 14 px, meta 13 px) |
| Nomor pesanan, jam, ref | DM Mono 400/500 | sesuai teks sekitarnya |

Angka uang selalu `tabular-nums`. Skala 1.2 dari 16 px. Input minimal 16 px. Tiga bobot: 400, 500, 700.

### Spasi, radius, elevasi, gerak

- Spasi: `--space-2xs` 4, `xs` 8, `sm` 12, `md` 16, `lg` 24, `xl` 40 px.
- Radius: kontrol 10 px, kartu 14 px, sheet 20 px, chip 999.
- Elevasi: kartu memakai garis rambut (tanpa bayangan); sheet memakai `--shadow-lift`; bar menempel memakai garis rambut atas.
- Gerak: `--dur-micro` 120 ms (tekan), `--dur-short` 200 ms (warna, chip), `--dur-sheet` 240 ms (sheet naik). Hanya `transform` dan `opacity`. Semua animasi mati di `prefers-reduced-motion: reduce`.
- Z: konten 1, bar menempel 300, sheet 400 (top layer `<dialog>`), toast 500.

### Ukuran sentuh

Target minimal 48 x 48 px dan jarak 8 px. Chip setinggi 40 px diperluas ke 48 px dengan `::before`. Tombol 48 px; tombol utama di bar bawah 56 px.

## 6. Pola komponen

| Pola | Komponen | Catatan |
| :--- | :--- | :--- |
| Navigasi bawah | `components/BottomNavbar.tsx` | 5 slot: Beranda, Pesanan, **Baru** (tombol plastik hijau di tengah), lalu item sesuai peran, lalu Lainnya. Pemilik: Laporan di bar, Menu di Lainnya. Staff: Menu di bar (tandai habis), Laporan di Lainnya. Tujuan tetap sama untuk kedua peran; tidak ada menu keuangan terpisah di navigasi. |
| Top bar ringkas | `components/AppHeader.tsx` | 56 px + safe area. Avatar (ke Pengaturan), nama toko, tanggal pendek, suara, cari, notifikasi. |
| Bar tugas | `components/ui/TaskBar.tsx` | Untuk Pesanan Baru dan Detail: tombol kembali + judul; navigasi bawah disembunyikan agar zona jempol milik aksi layar. |
| Bottom sheet | `components/ui/BottomSheet.tsx` | `<dialog>` native: kunci fokus, Escape, backdrop, kembali fokus. Header, isi bergulir, footer menempel. Tidak bisa ditutup saat proses berjalan. |
| Stepper jumlah | `components/ui/Stepper.tsx` | − nilai +, tombol 48 px, label aria per menu. |
| Chip filter | `components/FilterChip.tsx` | `aria-pressed`; terpilih = mint + ikon centang. Satu baris bergulir samping. |
| Kartu pesanan | `components/OrderCard.tsx` | Nomor (mono), jam, nama, jumlah item, sumber, status, bayar, total, satu tombol aksi berikutnya, tombol "Lainnya" untuk aksi destruktif. Tanpa tabel. |
| Skeleton | `components/ui/Skeleton.tsx` | Bentuk daftar/layar; dipakai saat route lazy dimuat. |
| Empty state | `components/EmptyState.tsx` | Apa yang kosong, kenapa, satu aksi. |
| Toast | `components/ToastContainer.tsx` | Di atas, di bawah safe area. Ikon + judul + pesan. Hanya untuk hasil yang tidak terlihat di layar. |
| Banner koneksi | `components/ConnectionBanner.tsx` | Muncul saat `navigator.onLine` false; `role="status"`. |

Aksi destruktif (batal, koreksi, ubah pembayaran di hari tutup) selalu lewat bottom sheet dengan alasan wajib.

## 7. Perubahan teks

Kata-kata dipertahankan kecuali gate menyebutnya. Baris yang diubah:

| Sebelum | Sesudah | Alasan |
| :--- | :--- | :--- |
| "Selesai — Belum Bayar" (kartu) | "Selesai, belum dibayar" | Em dash (gate 19) |
| "⚠️ Pesanan Selesai — Belum Dibayar!" | "Selesai, belum dibayar" | Emoji + em dash (30a, 19) |
| "⚡ Pesanan Sedang Diproses di Dapur!" | "Sedang diproses di dapur" | Emoji (30a) |
| "⚡ Segera selesaikan pesanan" | "{n} diproses" | Emoji (30a) |
| "Perhatian Antrean: … Menu yang diberi highlight biru …" | "Ada {n} pesanan sedang diproses di dapur. Menu bertanda "diproses" masih punya pesanan aktif." | Penanda biru tidak ada lagi |
| "Dasbor" (navigasi) | "Beranda" | Bahasa aplikasi sehari-hari |
| Toast setiap ketuk menu ("Menu Dipilih", "Item Ditambahkan", "Item Dihapus") | Dihapus; diumumkan ke pembaca layar via `aria-live` | Hasil sudah terlihat di layar (gate 16) |
| "Tandai Sudah Dibayar (Wajib Bayar)" | "Tandai dibayar" | Tombol pendek |
| "baru → diproses" (riwayat) | "Baru ke Diproses" | Panah dan nilai mentah |
| Salam + tanggal lengkap di header ("Selamat pagi, …", "Kamis, 10 Desember 2026") | Nama toko + "Kamis, 10 Des" | Muat di 360px bersama tiga tombol ikon |
| Tombol batal pesanan selesai (staff, nonaktif) | Tidak tampil; hanya catatan "Hanya super admin yang dapat membatalkan pesanan selesai" | Brief: tombol tidak tampil untuk staff |
| "Klik untuk menyalin hasil" (Kalkulator) | "Ketuk layar untuk salin" | Layar sentuh; layar hasil sendiri yang diketuk |
| "Mata uang: IDR · Zona waktu: … · ID toko: …" (Pengaturan) | Daftar tiga baris: Mata uang, Zona waktu, ID toko | Meta yang digabung titik tengah (gate 63) |
| "{nama toko} · versi …" (Pengaturan) | "{nama toko}, versi …" | Titik tengah (gate 63) |
| "Pemilik: …", "Staf: …" (Pengaturan) | Label "Pemilik" / "Staf" di daftar definisi, teks keterangan sama | Titik dua diganti struktur |
| Tag status Supabase dengan emoji (Login) | "Supabase Aktif" / "Mode Demo (Offline)" dengan ikon | Emoji sebagai ikon (gate 30a) |
| "Gunakan Akun Demo (email / sandi)" satu baris | Kata yang sama, dua baris | Meluap di 360px; tetap hanya tampil saat DEV + `VITE_USE_MOCK='true'` |
| "Menyiapkan dasbor Anda..." | "Menyiapkan dasbor Anda…" | Elipsis tiga titik (F2) |
| "Pesanan Selesai" (kartu statistik Laporan) | "Selesai" (sel ringkasan) | Muat di empat kolom |
| Kartu statistik "Rata-rata Pesanan" | Catatan di bawah angka utama: "Rata-rata pesanan Rp …" | Satu angka utama per layar |
| Bagian "Aksi Cepat" (Beranda) | Dihapus | Semua tujuannya sudah ada di tab bar dan "Lainnya" |
| Label "Agregat RPC get_sales_summary" (Laporan) | Dihapus; nama RPC tetap di catatan periode panjang | Duplikat |

Teks baru tanpa sumber lama: "Hari berjalan" / "Hari ditutup" (tag Beranda), "Semua lancar" (baris platform tanpa pembatalan), "Lihat sebagai tabel" (tampilan tabel grafik), label aksesibel tombol kalkulator ("Hapus semua", "Bagi", …) dan saklar menu ("Tersedia: {nama}", "Aktif: {nama}"). Semuanya label dari data yang sudah ada, bukan fitur baru.

## 8. Status implementasi

| Tahap | Cakupan | Status |
| :--- | :--- | :--- |
| 1 | Analisis, token, pola (dokumen ini) | Selesai |
| 2 | Shell, Pesanan Baru, Daftar Pesanan, Detail Pesanan | Selesai; disetujui ("add-on tetap dikirim, Laporan tetap untuk staff") |
| 3 | Login, Beranda + tutup hari, Laporan, Menu, Kalkulator, Pengaturan, konsistensi | Selesai dibangun dan diverifikasi di mode mock (layar Pengeluaran tidak ada di kode, lihat §9) |

## 9. Butuh logika baru (dilaporkan, tidak dikerjakan)

- **Pembaruan optimistis di store**: `togglePayment`, `correctOrder`, `closeDay`, `updateStore` (profil toko), `addProduct`, dan toggle menu di store memperbarui state lokal dulu lalu memanggil Supabase tanpa menunggu (`void ...`). UI tidak bisa menampilkan "hasil sebenarnya" untuk aksi ini tanpa mengubah store agar menunggu RPC dan mengembalikan errornya. `addOrder` dan `changeStatus` sudah menunggu RPC.
- **Loading dan error sinkronisasi**: `syncOrdersFromSupabase` menelan error dan tidak punya status loading, jadi skeleton data dan tombol "Coba lagi" untuk daftar tidak punya sinyal nyata. Skeleton saat ini hanya untuk pemuatan route.
- **Tombol kembali Android**: navigasi disimpan di Zustand, bukan URL/history, jadi tombol kembali perangkat keluar dari aplikasi. Butuh sinkronisasi `navStore` dengan `history`.
- **Layar Pengeluaran**: belum ada di frontend.
- **Waktu pesanan**: RPC `create_order` mengisi waktu dari server; isian "Waktu pesanan" hanya berlaku di mode mock.
- **Menu "keuangan" untuk staff**: di kode sebelum redesign, navigasi menampilkan keenam tujuan untuk semua peran; pembatasan staff ada di dalam layar (periode panjang di Laporan, tutup hari di Beranda, isian Pengaturan read-only). Redesign mempertahankan itu: Laporan tetap bisa dibuka staff lewat "Lainnya". Jika staff memang tidak boleh membuka Laporan sama sekali, itu aturan baru yang perlu diputuskan.
- **Chunk `charts` dimuat di awal**: `manualChunks` di `vite.config.ts` membuat `index` dan `vendor` mengimpor modul bersama dari chunk `charts` (127 KB gzip), sehingga grafik tetap diunduh di layar pertama walau route sudah lazy. Perbaikannya di konfigurasi build, bukan lapisan tampilan.
- **Laporan tanpa status loading/error**: efek RPC `get_sales_summary` dan `get_best_selling` di `ReportsPage` tidak menyimpan status loading atau error, jadi layar menampilkan data terakhir tanpa skeleton atau "Coba lagi". Butuh status dari layanan/efek tersebut.
- **Tutup hari tanpa alasan**: brief meminta konfirmasi destruktif dengan alasan, tetapi `closeDay` (dan RPC-nya) tidak menerima alasan. Sheet konfirmasi tetap ada; isian alasan tidak ditambahkan agar tidak ada data yang dibuang diam-diam.
- **Bahasa dan Notifikasi push**: kedua pengaturan hanya mengubah state lokal dan menampilkan toast (sudah begitu sebelum redesign); tidak ada terjemahan atau langganan push di baliknya.
- **Komponen tak terpakai (sudah dihapus atas persetujuan)**: `StatCard.tsx`, `QuickActionButton.tsx`, ekspornya di `src/components/index.ts`, dan blok palet lama di `src/index.css` telah dihapus. Tuple warna Mantine di `ThemeProvider.tsx` (primary, secondary, danger, …) tetap ada karena itu palet internal Mantine, terpisah dari blok tersebut.
- **Chunk `mock`**: dengan route lazy, Vite memisahkan modul bersama (klien Supabase + `src/mock/index.ts`) ke chunk bernama `mock-*.js` yang dimuat di awal. Isinya sama dengan yang dulu ada di `index-*.js`; data contoh dari `src/mock` memang ikut terbundel di produksi sejak sebelum redesign. Kredensial demo tidak ada di `dist/` (grep kosong).
- **Teks "pengeluaran"**: keterangan peran Pemilik di Pengaturan menyebut "pengeluaran", padahal layarnya belum ada. Teks lama dipertahankan.
