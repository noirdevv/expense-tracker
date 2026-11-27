# Panduan Setup
1. Buat proyek Supabase, lalu jalankan `supabase.sql` di SQL Editor.
2. `cp .env.example .env` lalu isi URL + anon key (Project Settings > API).
3. `npm install && npm run dev`
4. Deploy: push ke GitHub, impor di Vercel/Netlify, tambahkan dua variabel env.

Catatan: timestamp disimpan sebagai UTC `timestamptz` dan selalu ditampilkan dalam zona waktu Asia/Jakarta; nominal berupa Rupiah bulat.

## Akses Admin
Klik tombol **Masuk Admin** di kanan atas, lalu masukkan password admin. Setelah masuk, tombol edit dan hapus transaksi akan muncul. Password admin diatur pada konstanta `ADMIN_PASSWORD` di `src/App.jsx`.

Pembatasan admin ini hanya berlaku di tampilan aplikasi (client-side). Untuk keamanan penuh, gunakan Supabase Auth dan atur Row Level Security.

## Ekspor Otomatis Tiap Jam
Buka halaman **Pengaturan**, lalu aktifkan **Ekspor Otomatis Tiap Jam**. Selama halaman web tetap terbuka, semua transaksi akan diunduh sebagai file Excel setiap jam ke folder unduhan browser. Waktu ekspor terakhir disimpan di browser agar tidak terjadi ekspor ganda saat halaman di-refresh.

Catatan: fitur ini berjalan di browser dan berhenti jika tab ditutup. Jika membutuhkan ekspor 24 jam tanpa membuka web, perlu dibuatkan cron job di server atau Supabase Edge Function + pg_cron.
