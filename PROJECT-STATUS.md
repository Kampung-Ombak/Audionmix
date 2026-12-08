# AUDIONMIX — PROJECT STATUS & HANDOFF

> Dokumen serah-terima untuk melanjutkan AUDIONMIX tanpa mengulang audit dari awal.
> Terakhir diperiksa: 8 Desember 2026.
> Repository: https://github.com/Kampung-Ombak/Audionmix
> Hosting: https://kampung-ombak.github.io/Audionmix/

## 1. Aturan pemeliharaan

1. Pertahankan mesin timeline, audio playlist, visualizer/effects, subtitle/lyric editor, audio/video import, encoder, MP4 renderer, PWA dan service worker yang sudah ada.
2. Jangan menulis ulang renderer atau mengubah ukuran/tata letak menu, efek, playlist, preview, bitrate, atau kontrol render kecuali diminta secara khusus.
3. Pertahankan data lirik lokal dengan prefix `tnc7_lyrics_`. Jangan menghapus atau memigrasikan key tersebut sebagai bagian dari integrasi CORE.
4. Perubahan harus dilakukan pada branch terpisah dan diajukan melalui PR. Jangan langsung mengubah `main`; GitHub Pages menerbitkan perubahan dari branch utama.
5. Jangan menambahkan Firebase, token CORE, API backend, penyimpanan cloud, bucket, DNS, atau layanan berbayar tanpa rencana dan persetujuan tersendiri.
6. Setiap perubahan kode/konfigurasi harus dicatat di dokumen ini beserta commit, PR, tes, deployment, dan keterbatasannya.

## 2. Snapshot yang diverifikasi

- Branch utama: `main`.
- Commit main saat audit: `a45cb23a68784f306c10be07633c1af9646c1174`.
- File utama: `index.html` (blob `4fb6876d7485945745fc2ae20fdbaafe6ec8c318`).
- PWA service worker: `sw.js` (blob `08f5b6ace56db87fe8436167e04c842e5b530659`).
- PWA manifest: `manifest.json`.
- Aplikasi merupakan halaman statis satu file besar dengan JavaScript inline. Komponen eksternal utama yang terlihat mencakup mp4-muxer, Tailwind CDN dan Font Awesome.
- Tidak ditemukan Firebase Auth, login anggota, client CORE, atau panggilan ke Worker akun SONGNMFY pada snapshot yang diperiksa.

## 3. Fitur yang harus tetap berjalan

- Impor audio melalui `audioInput` dan pengelolaan audio playlist.
- Impor gambar/video overlay, playlist gambar, dan efek visual.
- Pengelolaan lirik, impor/ekspor SRT/LRC, serta backup dan pemulihan JSON lirik.
- Visualizer, timeline, preview, render control bar, opsi bitrate, dan proses render video.
- Ekspor MP4 dan output lokal lain yang tersedia.
- Penyimpanan lirik di localStorage menggunakan prefix `tnc7_lyrics_`.
- PWA offline shell dengan service worker `./sw.js`, scope relatif aplikasi, dan cache app shell.

Jangan mengubah cache/service-worker scope saat menambahkan fitur transfer metadata. Pemeriksaan statis bukan bukti seluruh renderer berfungsi pada semua browser/perangkat.

## 4. Batas integrasi tiga aplikasi

Alur target proyek adalah SONGNMFY → AUDIO MIXER → AUDIONMIX. AUDIONMIX tetap pemilik mesin video editing/rendering.

AUDIONMIX dan AUDIO MIXER saat ini berada pada alamat berbeda tetapi berbagi satu browser origin:

`https://kampung-ombak.github.io`

Path `/Audionmix/` dan `/MixNmix/` bukan security origin terpisah. Sebelum menambahkan account bearer token ke kedua aplikasi, pemilik harus memilih origin terpisah atau secara eksplisit menerima satu trust boundary. Sampai itu diputuskan:

- Jangan menambahkan client Firebase/CORE ke AUDIONMIX.
- Jangan menyimpan token di localStorage, sessionStorage, IndexedDB, atau Cache Storage.
- Jangan mengubah key lirik `tnc7_lyrics_*`, service worker, atau offline cache untuk integrasi akun.
- Audio import, pengeditan lirik/timeline, dan render harus tetap berjalan tanpa login.
- File sumber dan output render harus dipertahankan terpisah.

CORE memiliki draft kontrak metadata handoff, tetapi belum ada provider storage atau transfer file live. Lihat [CORE integration audit](https://github.com/Kampung-Ombak/SONGNMFY-CORE/blob/feat/handoff-metadata-service/docs/APP-INTEGRATION-AUDIT.md).

## 5. Validasi dan deployment

- Static validation: [GitHub Actions run 48024466451](https://github.com/Kampung-Ombak/Audionmix/actions/runs/48024466451) completed/success pada commit main terkini. Workflow memeriksa sintaks JavaScript inline dan keberadaan asset; ini bukan tes browser/video runtime.
- GitHub Pages deployment: [run 48024465303](https://github.com/Kampung-Ombak/Audionmix/actions/runs/48024465303) completed/success pada commit `a45cb23a68784f306c10be07633c1af9646c1174`.
- Static validation sebelumnya pada commit `9d4162cd9d8f62b4632ada224bf6ed5bd88a4f46` gagal (run `48024374292`), kemudian commit berikutnya `a45cb23...` lulus static validation dan Pages deployment. Gunakan hasil HEAD terbaru, bukan kegagalan lama, sebagai status utama.
- Tidak ada perubahan source atau deployment Production dalam PR dokumentasi handoff ini.

## 6. Langkah berikutnya

1. Pertahankan mesin render/video dan alur file lokal ketika menambahkan dukungan metadata handoff.
2. Rancang validasi transfer menggunakan SHA-256, ukuran dan MIME type; manifest lokal hanya membantu memeriksa integritas file dan bukan bukti identitas/otorisasi.
3. Jangan aktifkan sesi CORE sebelum batas origin diputuskan dan Preview auth E2E selesai.
4. Uji impor audio, lirik, visualizer, offline/PWA, serta ekspor MP4 secara terpisah setelah perubahan apa pun yang menyentuh jalur terkait.
5. Jangan memilih storage provider, memindahkan hosting, mengubah DNS, atau mengaktifkan billing tanpa review dan persetujuan.

## 7. Log perubahan

### 2026-12-08 — Menambahkan dokumen status/handoff proyek
- Branch: `docs/project-handoff-status`.
- Perubahan: menambahkan dokumen ini berdasarkan audit read-only main.
- Kode aplikasi: tidak diubah.
- Pengujian: GitHub Actions [run 48040992093](https://github.com/Kampung-Ombak/Audionmix/actions/runs/48040992093) completed/success pada commit `9a7966554566910127cdf4b6ea28b36a0babe20d`; syntax inline JavaScript dan asset checks lulus. Ini static validation, bukan tes browser/video render runtime.
- Deployment: tidak dilakukan; PR belum digabung.
- Risiko tersisa: belum ada browser runtime/video render regression test pada audit ini; integrasi akun dan storage belum aktif.
