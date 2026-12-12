# DESIGN.md - Studio Foto Kalumbang (Reservasi & POS)

## Design Read

Reading this as: ultra-minimalist multi-branch photo studio reservation storefront and operational POS back-office in an Apple Liquid Glass visual language with generous breathing whitespace, cool `#F8FAFC` / `#0B3B60` / `#0F4C81` Light Mode, and Apple Midnight `#0B1120` Dark Mode, dial ENERGY 2 / RHYTHM 2 / MOTION 1.

Dial: ENERGY 2 / RHYTHM 2 / MOTION 1

## Brand Identity & Visual Direction

- **Brand Name**: Studio Foto Kalumbang (2 studio dalam 1 bangunan: Studio Self Foto & Studio Photobox; akses `/admin` terpisah dan disembunyikan dari halaman publik)
- **Visual Language**: Clean Minimalist + Apple Liquid Glass (`backdrop-blur-xl`, `backdrop-saturate-150`, subtle inner specular highlight) with centered generous whitespace and concise editorial copy.
- **Core Palette**:
  - **Light Mode (Clean Ice & Navy)**:
    - Latar utama: `#F8FAFC` dengan ambient wash lembut biru es (`#E0F2FE`) dan indigo (`#EEF2FF`)
    - Permukaan tabel/konten solid: `#FFFFFF` dan `#EEF3F9`
    - Permukaan kaca: `rgba(255, 255, 255, 0.70)` dengan border `rgba(255, 255, 255, 0.60)` dan shadow `0 8px 30px rgba(11, 59, 96, 0.06)`
    - Teks utama: `#0F172A`, teks sekunder: `#475569`
    - Aksen utama: `#0B3B60` dengan hover `#0F4C81` dan teks `#FFFFFF`
  - **Dark Mode (Apple Midnight / Deep Slate)**:
    - Latar utama: `#0B1120` (tanpa hitam pekat `#000000` atau neon mencolok)
    - Permukaan tabel/konten solid: `#111827` dan `#1E293B`
    - Permukaan kaca: `rgba(30, 41, 59, 0.55)` dengan border tipis `rgba(255, 255, 255, 0.10)`
    - Teks utama: `#F1F5F9` (putih gading lembut), teks sekunder: `#94A3B8`
    - Aksen utama: `#38BDF8` dengan hover `#60A5FA` dan teks gelap `#0B1120`
  - **Admin Left Sidebar (Deep Midnight Navy Rail)**:
    - Latar sidebar: `#0F172A`, border `rgba(255, 255, 255, 0.10)`, penanda aktif `#0F4C81` + teks `#FFFFFF` dengan bilah kiri `#38BDF8`.

## One-Line Reasons for Major Visual Decisions (R-31)

- **Whitespace & Concise Copy**: Hero, galeri, direktori cabang, kontak, dan kemitraan dipangkas ke komposisi terpusat yang lega agar pengunjung langsung fokus ke pilihan cabang dan aksi reservasi.
- **Theme Switch**: `ThemeToggle` memakai switch kapsul animasi mulus antara ikon Matahari (Light) dan Bulan (Dark) di navbar publik maupun topbar admin.
- **Typography**: `Plus Jakarta Sans` dan `Inter` menjaga tipografi bersih; `IBM Plex Mono` dipakai khusus untuk invoice, nominal rupiah, dan kode QRIS.
- **Liquid Glass Restraint**: Efek kaca diterapkan pada navbar melayang, floating booking bar, filter pill kota, kartu cabang/ruang/kontak, panel filter, dan modal, sementara seluruh `<table>`, baris transaksi, dan angka keuangan tetap memakai latar solid berkontras tinggi.
