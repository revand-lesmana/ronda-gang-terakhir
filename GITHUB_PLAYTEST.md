# RONDA — GitHub Pages playtest (v0.3.0-alpha.1)

## Setup pertama
1. Buat repository `ronda-gang-terakhir` di akun GitHub Anda. Pilih Private bila ingin melindungi source; GitHub Pages untuk private repository membutuhkan plan yang mendukungnya. Pages biasa tetap dapat diakses publik. Jangan publish sebelum menyetujui visibilitas dan memeriksa hak penggunaan aset hasil ekspor Tesana.
2. Extract ZIP ini. Pastikan folder tersembunyi `.github` ikut terunggah; jangan upload ZIP saja. Commit file project ke `main` menggunakan Git atau GitHub Desktop.
3. Settings > Pages > Build and deployment > Source: GitHub Actions.
4. Releases > Draft a new release. Tag `v0.3.0-alpha.1`, target `main`, pilih Set as a pre-release, lalu Publish pre-release.
5. Tab Actions: periksa workflow RONDA - Release Playtest. Jika sukses, klik URL deployment. Manual rerun melalui Run workflow juga tersedia.

## Playtest
URL yang direncanakan (belum aktif): https://revand-lesmana.github.io/ronda-gang-terakhir/
- Model baru: `?perf=1&worldSeed=42`
- Model lama: `?perf=1&worldSeed=42&legacyModels=1`
- Cek start/pause, audio setelah klik, pergerakan, collision, rute, keenam anomali, graphics preset dan FPS.
- Setiap rilis mengganti website Pages terakhir. Tag dan riwayat rilis tetap tersedia; URL build historis belum dibuat.

## Build dan keterbatasan
Vite sudah menggunakan base `./` dan menyalin assets ke dist. Workflow memeriksa TypeScript, build, dan kelengkapan aset sebelum deploy. Belum ada package-lock.json; workflow memakai npm install untuk build awal dan npm ci jika lockfile ditambahkan. Buat dan commit lockfile setelah instalasi pertama berhasil agar build reproducible.
Build lokal belum bisa diuji: registry npm tidak dapat diakses dari lingkungan pembuatan paket. Deployment belum dijalankan. Hak distribusi aset Tesana belum diverifikasi. Jangan klaim rilis stabil sebelum smoke test runtime.

Referensi: https://vite.dev/guide/static-deploy dan https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
