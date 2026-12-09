# AUDIONMIX — PROJECT STATUS & HANDOFF

> Dokumen serah-terima untuk melanjutkan AUDIONMIX tanpa mengulang audit dari awal.
> Terakhir diperiksa: 9 Desember 2026.

## 9 DESEMBER 2026 — PERBAIKAN AUDIONMIX PREVIEW YANG MASIH MENAMPILKAN VERSI LAMA

**Status terbaru ini melengkapi dan mengesampingkan catatan lama pada bagian 2, 4, dan 6 yang menyebut bahwa autentikasi/integrasi CORE belum aktif.** PR Preview #4 tetap open/draft dan branch utama belum diubah.

- Gejala yang dilaporkan: saat AUDIONMIX dibuka dari menu SONGNMFY, browser masih menampilkan tampilan AUDIONMIX versi lama.
- Audit parent shell memastikan pemetaan menu AUDIONMIX sudah menunjuk ke origin Preview terpisah yang benar: `https://songnmfy-audionmix-preview.pages.dev/`; tidak ditemukan pertukaran URL AUDIO MIXER/AUDIONMIX.
- Audit `sw.js` pada branch Preview menemukan `CACHE_NAME = audionmix-pwa-v79` dan strategi cache-first untuk seluruh GET. App shell memuat `./` dan `./index.html`. Karena service worker lama tidak berubah sementara URL Preview tetap sama, cache browser lama berpotensi terus menyajikan HTML lama setelah deployment baru.
- Perbaikan hanya pada `sw.js` branch `feature/songnmfy-single-login-sso-preview`: nama cache dinaikkan ke `audionmix-pwa-v80` agar worker baru memasang app shell terbaru dan menghapus cache app shell lama saat aktivasi. Scope relatif, asset list, `skipWaiting()`, `clients.claim()`, renderer, playlist, efek, timeline, subtitle/SRT, PWA, dan engine WebCodecs tetap dipertahankan.
- Regression assertion ditambahkan pada `tests/core-app-auth-browser.test.mjs` untuk memastikan Preview tidak kembali memakai key cache v79 dan worker baru mengaktifkan app shell.
- Source commits: `c40e294cf447796cd3fec6ab782df152b35b96d3` (cache v80) dan `76f03fe405b13782c89eb47e333ba9caf221a8c2` (regression assertion).
- Cloudflare Pages Preview deploy diperbarui melalui parent workflow [run 48201391848](https://github.com/Kampung-Ombak/SONGNMFY-PRODUCTION/actions/runs/48201391848), job terbaru `148365742979` — **success**. Log menyatakan source revision tepat `76f03fe405b13782c89eb47e333ba9caf221a8c2`, 2 file baru diunggah, deployment selesai untuk project `songnmfy-audionmix-preview`.
- Live Preview smoke ulang [run 48320088641](https://github.com/Kampung-Ombak/SONGNMFY-PRODUCTION/actions/runs/48320088641), job `148366826418` — **success**: SONGNMFY, AUDIO MIXER, AUDIONMIX root HTTP 200; AUDIONMIX session bridge published; app origins, CORE Worker Preview, staging D1, exact-origin CORS dan cross-app rejection lulus. Smoke ini bukan screenshot viewport dan tidak memastikan cache v80 di browser pengguna.
- Batas verifikasi: perubahan source dan deploy Preview terbukti. Regression assertion telah ditulis tetapi tidak ada hasil child CI baru yang diklaim untuk commit tersebut. Tampilan setelah worker baru mengambil alih masih memerlukan pemeriksaan manual pemilik pada browser.
- Tidak ada perubahan pada `main`, GitHub Pages Production, Firebase, Worker, D1, akun, credential, atau mesin aplikasi.
- Langkah berikutnya: buka URL AUDIONMIX Preview, lakukan hard refresh sekali atau periksa melalui jendela private/incognito untuk membandingkan cache profile. Pastikan tampilan terbaru muncul, lalu lanjutkan uji media nyata; jangan mengulang SSO atau integrasi.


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

## 10 DESEMBER 2026 — STATUS PIPELINE: FILE SUMBER SUDAH DITERIMA AUDIO MIXER, AUDIONMIX MENUNGGU HASIL MASTERING

- Pemilik mengonfirmasi file `hatiku` dari SONGNMFY sudah muncul di antrean AUDIO MIXER melalui handoff otomatis. Belum ada laporan bahwa proses mastering sudah selesai atau hasilnya telah dikirim ke AUDIONMIX.
- Karena itu belum ada acceptance inbound file untuk AUDIONMIX pada tahap ini. Jangan mencatat audio/SRT pairing, playback, renderer, MP4 output, atau export ZIP sebagai lulus.
- Langkah berikutnya setelah AUDIO MIXER menghasilkan output mastering: buka AUDIONMIX dari Studio host, terima file hasil mastering melalui handoff, pastikan playlist append dan Project ID dipertahankan, kemudian uji playback dan render single-track.
- Branch Preview `feature/songnmfy-single-login-sso-preview` dan PR #4 tetap menjadi target integrasi. Tidak ada perubahan source, service worker, playlist, subtitle/SRT, renderer, PWA, konfigurasi, atau Pages deployment saat mencatat status ini.

## 10 DESEMBER 2026 — KONTRAK LIBRARY: MASTERING MEMULAI HANDOFF, UNDUH HANYA LOKAL

- Pemilik menetapkan Library Mastering di SONGNMFY sebagai aksi kirim audio ke AUDIO MIXER tanpa download; Unduh hanya download MP3 lokal. Hasil mastering di AUDIO MIXER tetap menjadi input yang diteruskan ke AUDIONMIX.
- Perubahan kode saat ini hanya di parent SONGNMFY Preview. Repository Audionmix, pairing SRT, playlist, PWA, renderer, service worker dan export tidak diubah.
- Acceptance lama membuktikan file SONGNMFY dapat muncul di antrean AUDIO MIXER melalui perilaku Unduh yang lama, tetapi perilaku itu kini dihapus. Acceptance baru perlu menggunakan tombol Mastering.
- Setelah Mastering handoff diuji dan audio berhasil dimaster/export dari AUDIO MIXER, tahap berikutnya baru menerima hasil tersebut di AUDIONMIX, memeriksa Project ID/playlist/SRT pairing, playback dan render single-track.


## 10 DESEMBER 2026 — UPDATE ACCEPTANCE: LIBRARY MASTERING SUDAH BERHASIL HANDOFF KE AUDIO MIXER

- Pemilik mengonfirmasi tombol Mastering versi baru di Library SONGNMFY berhasil mengirim audio ke AUDIO MIXER tanpa download MP3.
- Ini menyelesaikan acceptance tombol Library → Mixer saja; belum ada file hasil mastering yang dikonfirmasi masuk ke AUDIONMIX.
- **Belum PASS:** inbound handoff ke AUDIONMIX, Project ID/playlist/SRT pairing, playback, render single-track, output MP4, dan ZIP.
- Langkah berikutnya berada di AUDIO MIXER: playback item yang diterima, lalu mastering/export. Setelah output siap, lanjutkan uji penerimaan di AUDIONMIX.
- Tidak ada perubahan source, service worker, playlist, subtitle/SRT, renderer, PWA, konfigurasi, atau deployment AUDIONMIX saat mencatat update ini.


## 10 DESEMBER 2026 — ACCEPTANCE PEMILIK: HASIL EKSPOR AUDIO MIXER MASUK KE AUDIONMIX

- Pemilik mengonfirmasi ekspor dari AUDIO MIXER berhasil dan hasil ekspor masuk ke AUDIONMIX.
- **PASS manual:** inbound handoff file hasil ekspor AUDIO MIXER ke AUDIONMIX, sesuai konfirmasi pemilik.
- **Belum diverifikasi:** apakah item telah diputar normal di AUDIONMIX; Project ID/metadata; playlist append/retensi item lama; SRT pairing; render single-track/gabungan; output MP4; dan ZIP Production Proof.
- Tahap berikutnya: periksa item hasil ekspor pada AUDIONMIX, pastikan tampil di playlist, putar audionya, lalu uji render single-track. Jangan mengubah renderer, playlist, subtitle, PWA, atau service worker sebelum ada masalah yang teramati.
- Tidak ada perubahan source, konfigurasi, service worker, renderer, atau deployment AUDIONMIX ketika acceptance ini dicatat.


## 10 DESEMBER 2026 — ACCEPTANCE PLAYBACK AUDIONMIX PASS; MASALAH RENDER MASIH OPEN

- Pemilik mengonfirmasi hasil ekspor AUDIO MIXER sudah dapat diputar normal di AUDIONMIX. PASS manual: playback pada playlist AUDIONMIX.
- Pengujian render belum diterima: (1) dialog pemilihan folder tidak muncul; (2) proses render terasa lambat.
- Audit menemukan handler btnRekam hanya mencoba window.showDirectoryPicker() bila API tersedia, lalu menangkap error dan diam-diam menggunakan fallback browser download. Karena Preview AUDIONMIX dibuka sebagai iframe lintas-origin di parent SONGNMFY Studio, browser membatasi folder picker File System Access dari iframe pihak ketiga. Dalam mode Studio, hasil render masuk ke unduhan browser. Pengaturan Chrome “Ask where to save each file before downloading” dapat meminta lokasi untuk setiap MP4.
- Default render yang ditemukan: 2K/2560×1440, 30 FPS, mode gabung. Setiap frame dibangkitkan dengan drawCanvas(), disinkronkan via OfflineAudioContext suspend()/resume() per frame, lalu dikirim ke WebCodecs. Banyaknya kerja frame/pixel berat terutama untuk PC rendah. Tes awal: 1080p + 24 FPS (tanpa mengubah visualizer/efek) dan catat durasi render. Belum ada benchmark pada perangkat pemilik.
- Initial state bitrate 16 Mbps tidak cocok dengan UI default 5 Mbps. Nilai internal awal kini mengikuti kontrol 5 Mbps. Ini memperbaiki konsistensi, bukan bukti bahwa render lebih cepat.
- Source commits pada branch feature/songnmfy-single-login-sso-preview: 105090fbaa062348decd8272924a1e3914addfd6 (folder fallback + bitrate), 6cb70447248ebf3bec488d6eaadb2b6e99f1c39b (SW v81), 9a7ce5ef7fc5aeac0915e7e0ab68b41451ec099f (test guard). CI [48366842743](https://github.com/Kampung-Ombak/Audionmix/actions/runs/48366842743) SUCCESS.
- Dedicated Pages Preview branch preview/cloudflare-pages-origin diperbarui: index.html 021e54fb99438ed60aa38acc2ebca2919e096b5c; sw.js 30865f9c82327e79ed957b1f5cbdf61c479e9209. Validasi Preview [48367278455](https://github.com/Kampung-Ombak/Audionmix/actions/runs/48367278455) dan [48367286784](https://github.com/Kampung-Ombak/Audionmix/actions/runs/48367286784) SUCCESS.
- Live deploy belum boleh dianggap sukses hanya dari CI: fetch pada https://songnmfy-audionmix-preview.pages.dev/sw.js masih mengembalikan cache v80 saat audit. Workflow dedicated Preview [48367689239](https://github.com/Kampung-Ombak/SONGNMFY-PRODUCTION/actions/runs/48367689239) dipicu untuk memperbarui child preview; verifikasi final menunggu hasil dan pemeriksaan sw.js live v81.
- Tidak ada perubahan mesin render, visualizer, codec/encoder, playlist, subtitle/SRT, SSO, CORE Worker, D1, Firebase atau Production. PR #4 tetap open/draft.
- Berikutnya: verifikasi deployment Preview; lalu hard refresh, cek notifikasi folder fallback, uji satu lagu 1080p/24 FPS. Bila masih lambat, kumpulkan durasi lagu, resolusi/FPS, efek, metode render, dan spesifikasi PC sebelum menyentuh frame scheduler/encoder. Jangan menulis ulang renderer.


## 10 DESEMBER 2026 — DEPLOYMENT PERBAIKAN RENDER KE PAGES PREVIEW TERVERIFIKASI

- Deployment dedicated Pages Preview workflow [48367689239](https://github.com/Kampung-Ombak/SONGNMFY-PRODUCTION/actions/runs/48367689239) SUCCESS, job AUDIONMIX mengunggah source revision 9a7ce5ef7fc5aeac0915e7e0ab68b41451ec099f dari branch feature/songnmfy-single-login-sso-preview.
- Deployment immutable: https://0fd0905a.songnmfy-audionmix-preview.pages.dev. Named Preview: https://songnmfy-audionmix-preview.pages.dev.
- Live fetch pada named Preview memastikan sw.js telah berubah ke CACHE_NAME audionmix-pwa-v81. Status sebelumnya “deployment belum terverifikasi” kini superseded.
- Ini hanya membuktikan source asset terbit pada dedicated Preview; belum membuktikan pemilih folder, kecepatan render, atau hasil video telah diuji langsung oleh pemilik.
- Pemilik melaporkan playback hasil ekspor sudah normal di AUDIONMIX. Render tetap OPEN sampai pengujian folder/fallback dan video output dilakukan.
- Instruksi acceptance: hard refresh halaman Studio Preview, buka AUDIONMIX, tekan Start Render dan pastikan notifikasi menjelaskan bahwa folder picker tidak dapat digunakan dari iframe. Output jatuh ke Downloads browser; aktifkan Chrome Settings → Downloads → Ask where to save each file untuk memilih lokasi setiap MP4.
- Benchmark awal: render satu lagu pada 1080p/24 FPS dan catat durasi serta kualitas. Jangan mengubah renderer/visualizer/encoder sebelum hasil tes perangkat tersedia.


## 10 DESEMBER 2026 — NOTIFIKASI FOLDER DIPERBAIKI; FRAME RENDER OPTIMIZED DENGAN DURASI MP4 TETAP

- Pemilik meminta render dipercepat tetapi menegaskan output MP4 harus tetap video normal (durasi audio tidak boleh dipercepat). Resolusi/FPS yang biasa dipakai: 2K/30 FPS.
- Penyebab toast tidak terlihat: #notification-modal z-index 1000 dan top 20px, kalah dari header kuning z-index 10000. Perbaikan: z-index 10050, top 66px, text wrap, max-width, long message 8 detik. Notifikasi harus tampak di bawah header.
- Folder picker tetap tidak bisa dibuka dari iframe lintas-origin Studio karena pembatasan browser; toast menjelaskan hasil render jatuh ke Downloads browser. Chrome Settings → Downloads → Ask where to save each file meminta lokasi untuk tiap MP4, bukan folder handle permanen.
- Mesin render kedua mode kini tidak lagi menunggu OfflineAudioContext suspend/resume satu kali per frame. Visualizer spectrum langsung dihitung dari PCM asli memakai FFT 2048-point (1024 bins), Blackman window dan smoothing 0.68. Sampling window berakhir pada timestamp frame.
- MP4 tetap CFR: frameCount = ceil(duration × FPS), currentTime = frameIdx/FPS, video frame duration = 1/FPS; mode combined memakai totalVideoFramesEncoded/FPS untuk continuous timestamps. AudioEncoder dan jumlah PCM samples tetap menggunakan originalAudioBuffer. Tidak ada skip frames, mempercepat audio, atau menyingkat durasi output. Kualitas spektrum/visualizer runtime tetap harus dicek manual.
- Source feature branch commit `84e714a0a8135f98de2583fc76397894028843f2` (frame loop + toast), `14382334eb69a0dd8ebcc60e3568a91b3a6f9bd7` (time-aligned FFT window), `8d0bb0549b7dbb5f3e01c72337b65636c45898b3` (SW v82), `088d4417f415255ff23a3878ffc2de3791b66ea7` (browser test expectations).
- Tests [48370873354](https://github.com/Kampung-Ombak/Audionmix/actions/runs/48370873354) SUCCESS: inline app syntax/assets, CFR/duration invariants, toast visibility, FFT peak/bin count, and Playwright CORE SSO/import.
- Dedicated Pages Preview deploy [48371152812](https://github.com/Kampung-Ombak/SONGNMFY-PRODUCTION/actions/runs/48371152812) SUCCESS. Source revision 088d4417f415255ff23a3878ffc2de3791b66ea7. Immutable URL https://42f4e9cc.songnmfy-audionmix-preview.pages.dev; named Preview https://songnmfy-audionmix-preview.pages.dev. Live sw.js confirms CACHE_NAME audionmix-pwa-v82.
- **Manual render acceptance remains OPEN**: pemilik perlu Ctrl+F5 pada Studio Preview, pastikan toast folder terlihat, render satu lagu full pada 2K/30 FPS, lalu cek durasi MP4 normal, A/V sync, visualizer, serta waktu render dibanding sebelumnya. Jangan tulis “lebih cepat” sebagai PASS sampai ada hasil uji langsung.
- Tidak ada perubahan Mixer, Production, SSO/CORE Worker/D1/Firebase, playlist, SRT pairing, Production Proof atau ZIP. PR #4 open/draft.


## 10 DESEMBER 2026 — HASIL RENDER OK; NOTIFIKASI FOLDER DIPERBAIKI ULANG DAN PREVIEW DIPERBARUI

- Pemilik melaporkan hasil render terbaru sudah OK. Status manual: **hasil render AUDIONMIX — PASS menurut konfirmasi pemilik**. Jangan meminta pemilik mengulang tes durasi/render penuh hanya untuk memverifikasi notifikasi.
- Masalah yang tersisa: pesan folder masih tidak muncul. Audit menemukan notifikasi sebelumnya dipanggil pada event klik yang sama dengan awal renderer. Browser belum tentu sempat menggambar toast sebelum setup render mulai bekerja. Update tampilan juga perlu diikuti kenaikan cache karena service worker AUDIONMIX memakai strategi cache-first.
- Perbaikan terbatas pada notifikasi dan waktu mulai render: elemen notifikasi kini secara eksplisit memakai display:block, visibility:visible, opacity:1, dan z-index 2147483647 dengan prioritas important; posisinya 82px di bawah header; role=status/aria-live ditambahkan; pesan panjang bertahan 10 detik. Mulai render ditunda 180 ms setelah pesan ditampilkan agar browser sempat paint; flag renderStartPending mencegah klik ganda. Mesin render, FFT, WebCodecs, audio PCM, frame clock, resolusi/FPS dan output MP4 tidak diubah.
- Service worker dinaikkan dari cache v82 ke **audionmix-pwa-v83** agar browser memasang app shell/HTML terbaru.
- Source commits pada branch feature/songnmfy-single-login-sso-preview: index.html `e858a898a176658bef3eb12c0092fc0044a7df04`; tests notification `102c53dfe1b4f7a2789dbed284ef78de5ea25896`; sw.js v83 `69ee777d22d691592f7f23d452816e792a7d0048`; cache assertion `22c20f40db1cd4c2eeea64e3d8a5be41f391a59c`.
- CI [48375578847](https://github.com/Kampung-Ombak/Audionmix/actions/runs/48375578847) **SUCCESS** pada source commit `22c20f40db1cd4c2eeea64e3d8a5be41f391a59c`.
- Dedicated Pages Preview deployment [48375817743](https://github.com/Kampung-Ombak/SONGNMFY-PRODUCTION/actions/runs/48375817743) **SUCCESS**. Log deployment AUDIONMIX memastikan source revision `22c20f40db1cd4c2eeea64e3d8a5be41f391a59c` dipublikasikan. Immutable URL: https://2323e887.songnmfy-audionmix-preview.pages.dev; named Preview: https://songnmfy-audionmix-preview.pages.dev. Deployment workflow sukses; live HTTP fetch langsung dari lingkungan audit tidak tersedia, jadi cache v83 masih perlu terlihat pada browser setelah worker baru aktif.
- **Manual acceptance notifikasi masih OPEN**: pemilik perlu hard-refresh parent SONGNMFY Preview, buka AUDIONMIX, tekan Start Render sekali, dan pastikan pesan folder tampil sebelum/selama render. Hasil render sudah diterima; cukup hentikan proses setelah toast terlihat bila tidak perlu output baru.
- Pemilihan folder OS tetap tidak tersedia saat child berada dalam iframe lintas-origin Studio. File MP4 tetap masuk ke Downloads browser; Chrome “Tanyakan lokasi penyimpanan setiap file” hanya meminta folder untuk tiap unduhan.
- Tidak ada perubahan Production, main branch, AUDIO MIXER source, CORE Worker, D1, Firebase, akun, credentials, atau shared services. PR AUDIONMIX #4 tetap open/draft.


## ACCEPTANCE PEMILIK: NOTIFIKASI FOLDER SUDAH TERLIHAT — 10 DESEMBER 2026

- Pemilik mengirim screenshot AUDIONMIX Preview yang memperlihatkan toast folder tampil jelas di bawah header: pesan menjelaskan bahwa folder tidak dapat dipilih dari Studio karena AUDIONMIX berada di iframe dan hasil render akan disimpan ke Unduhan browser.
- **PASS manual: notifikasi folder terlihat** setelah perbaikan display/visibility/z-index, jeda paint 180 ms, dan cache PWA v83.
- **PASS manual sebelumnya: hasil render OK** menurut konfirmasi pemilik pada pesan sebelum screenshot. Screenshot ini membuktikan toast tampil; tampilan “DEKODE AUDIO...” di tengah hanya menunjukkan status proses saat screenshot dan tidak dipakai sebagai bukti render tambahan.
- Gabungan status untuk masalah yang sedang ditangani: notifikasi folder terlihat — PASS; hasil MP4/render — PASS menurut pemilik. Pemilih folder permanen tetap tidak didukung ketika AUDIONMIX dijalankan sebagai iframe lintas-origin; browser Downloads fallback adalah perilaku yang dijelaskan toast.
- Tidak ada perubahan kode baru setelah source v83 dan deployment Preview [48375817743](https://github.com/Kampung-Ombak/SONGNMFY-PRODUCTION/actions/runs/48375817743). Tidak ada perubahan Production, shared services, atau mesin render.
