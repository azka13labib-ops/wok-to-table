# Audit UI Royal Oriental

## Metode
- Membaca CSS, markup dan runtime asli serta adapter Next.js.
- Edge headless pada 1920x1080, 1440x900, 1024x768, 768x1024, 390x844, 320x740.
- Klik hero Next dan ukur bounding box. Catat error browser dan gambar gagal.
- Screenshot pengguna menunjukkan nav putih di atas porselen dan teks hero melintasi pinggir roda.

## Terbukti
1. P0 visual: navbar transparan memakai warna berdasarkan tone hero, sementara roda terang berada di bawah link. `.site-nav[data-tone=dark]` memberi teks putih. `setNavTone` mengikuti tone hidangan. Beri permukaan navbar yang konsisten atau pisahkan area roda dari navbar.
2. P1 layout: pada 1440px wheel mulai x=456, hero copy x=60 dengan lebar 620. Area saling berpotongan. Pada 1024px wheel x=353 dan copy berakhir x=524. Batasi ruang visual roda dan lebar teks.
3. P1 mobile: pada viewport 390px tombol Overview berakhir x=400, di luar lebar konten 375px. Pada 320px Overview berakhir x=104 pada baris berikutnya. Atur wrapping dan jarak tombol.
4. P1 gambar: browser mencatat 404 untuk station-steamer-98.jpg. zone-indoor.jpg dan zone-vip.jpg juga tidak ada di public/images.
5. P1 data: badge Synced Live dan slot 19:30 FULL memakai data tetap. API belum mengambil kapasitas POS nyata.
6. P1 tabel: tableLayout dan renderTable membatasi tampilan 13 jenis. Jumlah pada judul memakai total porsi, sedangkan visual memakai satu piring per jenis.
7. P2 copy: kicker Hainan Heritage tetap tampil untuk Nasi Goreng dan hidangan lain. Sesuaikan dengan hidangan.
8. P2 copy: DANGEROUSLY DELICIOUS dan One more glass never hurt anybody kurang spesifik terhadap rasa.
9. P2 aset: banyak menu memakai foto yang sama, termasuk beberapa hidangan nasi dengan foto nasi goreng.
10. P2 implementasi: interaksi masih disimpan sebagai string JavaScript; komponen TSX menyajikan HTML statis. Migrasi state React belum selesai.

## Perlu pengujian lanjutan
- Fokus modal dan keyboard dengan pembaca layar, termasuk pemulihan fokus setelah penutupan.
- Drag dan swipe pada perangkat sentuh nyata.
- Alur booking lintas zona, slot, tanggal, perubahan keranjang dan kegagalan API.
- Perbandingan visual seluruh halaman pada zoom 200% dan layar pendek.
- Klaim tahun 1968, alamat, kapasitas, nomor WA dan No Pork/No Lard perlu konfirmasi pemilik.

## Batas audit
Pengukuran bounding box menunjukkan potensi tumpang tindih, termasuk ruang kosong dalam elemen. Screenshot pengguna mengonfirmasi tabrakan visual pada state tersebut. Pengujian headless belum mencakup semua interaksi. Tidak ada perubahan desain aplikasi dalam audit ini.

## Perbaikan sesudah audit
- Navbar mendapat latar tetap agar link terbaca di atas roda.
- Ukuran roda dan lebar copy desktop dibatasi.
- Roda mobile ditempatkan dalam alur halaman.
- Foto yang hilang ditampilkan sebagai status tidak tersedia tanpa request 404.
- Klaim live diganti dengan label demo atau listed price.
- Copy minuman dan label jumlah porsi diperbarui.
- Build dan typecheck lulus. Pengujian Edge enam viewport mencatat nol error dan nol gambar rusak pada pemuatan awal.
- Pada 768 dan 390px pengukuran tombol Overview masih mencapai x=402. Perlu pemeriksaan layout lanjutan pada lebar tersebut.
- Foto asli dan integrasi POS masih memerlukan materi dari pemilik.
- Runtime React penuh serta pengujian keyboard dan booking menyeluruh masih belum selesai.
