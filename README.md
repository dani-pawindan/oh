# ON HAND Alfamart v2

Aplikasi responsif yang meminta data melalui backend Node/Express. Tampilan hanya menampilkan PLU, barcode, deskripsi, planogram, dan on_hand.

## Temuan dari APK yang dibongkar
- Database `MS_ITEM` memiliki kolom `plu`, `barcode`, `descp`, `planogram`, `subdept`.
- Database `MS_REPORT` memiliki kolom `plu`, `barcode`, `descp`, `tag`, `planogram`, `on_hand`, dll.
- String endpoint dalam APK mencakup:
  `https://app.alfastore.co.id/prd/api/cex/get_product_list/?storeId=`
  `https://app.alfastore.co.id/prd/api/cex/get_product_detail/?storeId=`
- Kode yang ditempel pengguna menunjukkan pola header API-Key/x-api-key, App-Name, Platform, User-Agent.

## Jalankan
Node.js 18+:
1. `npm install express vite`
2. Atur environment variable dari `.env.example` pada server (jangan commit secret).
3. `npm start`

## Catatan integrasi
Implementasi ini memanggil endpoint `get_product_list` yang ditemukan di APK dan hanya menampilkan record yang memiliki field on_hand. APK string dan contoh server belum memberikan kontrak JSON lengkap untuk memastikan apakah endpoint tersebut benar-benar menyertakan on_hand. Jika endpoint hanya mengembalikan master barang, adapter perlu memanggil `get_product_detail` sesuai format respons/request resmi. Tidak ada stok yang direkayasa atau disimulasikan.
