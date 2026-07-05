# Proof of Concept (PoC): Protokol Pengamanan Pertukaran Dokumen Digital Berbasis Ephemeral TTL via Hybrid Blockchain-IPFS

Aplikasi ini merupakan prototipe teknis (*Proof of Concept*) sistem pengamanan dokumen dinas berkualifikasi rahasia/sensitif. Menggunakan kombinasi enkripsi simetris di sisi klien (*Client-Side AES-GCM 256-bit*) dan pengelolaan siklus hidup data (*Data Lifecycle Management*) menggunakan gerbang otorisasi *Smart Contract* yang berjalan di atas jaringan Blockchain lokal (Hardhat Node).

---

## 🗺️ Alur Kerja Sistem

Gambar berikut mengilustrasikan keseluruhan alur data dari proses pengiriman hingga penerimaan dokumen secara aman.

![Alur Kerja Sistem](./Deskripsi.jpeg)

**Penjelasan alur:**

1. **Pengirim** mengupload dokumen PDF melalui portal web (`http://localhost:10001`).
2. Browser mengenkripsi dokumen menggunakan **AES-GCM 256-bit** langsung di RAM (tidak ada data plaintext yang keluar dari sisi klien).
3. **Dokumen terenkripsi (`.enc`)** diunggah ke storage (IPFS/Local), menghasilkan *storage pointer*.
4. **Kunci AES** + *storage pointer* + alamat penerima + TTL didaftarkan ke *Smart Contract* di jaringan Hardhat (port `9988`).
5. **Penerima** memasukkan Document ID dan alamat wallet-nya untuk mengambil kunci dari kontrak — kontrak memvalidasi identitas penerima dan memastikan TTL belum kedaluwarsa.
6. Setelah TTL habis, kunci **dimusnahkan secara permanen** dan dokumen tidak bisa lagi didekripsi.

---

## 🛠️ Arsitektur Jaringan Jalur Data

Sistem ini memisahkan jalur distribusi data menjadi dua lini (*Hybrid Architecture*) untuk menjamin efisiensi beban komputasi on-chain:

| Jalur | Lapisan | Keterangan |
|-------|---------|------------|
| **Jalur A** | Off-Chain Storage | Dokumen PDF dienkripsi di RAM browser menjadi ciphertext `.enc`, kemudian disimpan secara terdesentralisasi (IPFS/Local Storage). |
| **Jalur B** | On-Chain Registry | Kunci kriptografi AES diisolasi dan didaftarkan ke *Smart Contract* di port `9988` dengan kebijakan *Ephemeral TTL*. Kunci dimusnahkan otomatis saat TTL habis. |

---

## 📂 Struktur Repositori Proyek

```text
secure-pdf-docker/
├── contracts/
│   └── SecureDataExchange.sol      # Smart Contract: pengelola TTL, otorisasi, & registry kunci
├── scripts/
│   └── deploy.js                   # Script deployment otomasi kontrak ke Hardhat Node
├── src/
│   ├── index.html                  # Portal Utama: Sisi Pengirim (Upload & Enkripsi) & Sisi Penerima (Dekripsi)
│   └── monitoring-blockchain.html  # Konsol Audit Forensik Metadata & Live TTL Blockchain
├── artifacts/                      # Output kompilasi kontrak (ABI + bytecode) — di-generate otomatis
├── Dockerfile                      # Instruksi build image untuk Hardhat Node Environment
├── docker-compose.yml              # Konfigurator orkestrasi Multi-Container (Hardhat + Nginx)
├── hardhat.config.cjs              # Konfigurasi port RPC jaringan Hardhat lokal (Port 9988)
└── README.md                       # Dokumentasi teknis pengoperasian sistem (Berkas Ini)
```

---

## ⚙️ Prasyarat

Pastikan perangkat sudah terpasang:

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (v24+ direkomendasikan)
- [Docker Compose](https://docs.docker.com/compose/) (sudah termasuk di Docker Desktop)
- [Node.js](https://nodejs.org/) v20+ (hanya diperlukan jika menjalankan di luar Docker)
- Git

---

## 🚀 Step-by-Step: Menjalankan Sistem

### Langkah 1 — Clone Repositori

```bash
git clone <url-repositori>
cd secure-pdf-docker
```

### Langkah 2 — Build & Jalankan Semua Container

Satu perintah untuk menyalakan seluruh stack (Hardhat Node + Nginx Web Server):

```bash
docker compose up --build
```

> Flag `--build` memastikan image di-rebuild dari awal. Untuk run berikutnya tanpa rebuild, cukup `docker compose up`.

Tunggu hingga terminal menampilkan output seperti ini, yang menandakan Hardhat Node sudah berjalan:

```
secure_pdf_container  | Started HTTP and WebSocket JSON-RPC server at http://0.0.0.0:9988/
secure_pdf_container  |
secure_pdf_container  | Accounts
secure_pdf_container  | ========
secure_pdf_container  | Account #0: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 (10000 ETH)
secure_pdf_container  | ...
```

### Langkah 3 — Deploy Smart Contract ke Hardhat Node

Buka terminal baru (biarkan docker compose tetap berjalan), lalu jalankan:

```bash
# Install dependencies jika belum
npm install

# Deploy kontrak ke jaringan Hardhat lokal
npx hardhat run scripts/deploy.js --network localhost
```

Salin **contract address** yang muncul di output, contoh:

```
SecureDataExchange deployed to: 0x5FbDB2315678afecb367f032d93F642f64180aa3
```

> Contract address ini akan digunakan di antarmuka web untuk menghubungkan frontend ke smart contract.

### Langkah 4 — Akses Antarmuka Web

| Antarmuka | URL | Fungsi |
|-----------|-----|--------|
| Portal Utama (Kirim & Terima) | `http://localhost:10001` | Upload dokumen, enkripsi, kirim, dan dekripsi |
| Konsol Monitoring Blockchain | `http://localhost:10001/monitoring-blockchain.html` | Audit metadata & pantau TTL live |

### Langkah 5 — Alur Pengiriman Dokumen (Sisi Pengirim)

1. Buka `http://localhost:10001`.
2. Di bagian **Pengirim**, masukkan:
   - File PDF yang ingin dikirim.
   - Alamat wallet penerima (gunakan salah satu akun dari output Hardhat Node).
   - Durasi TTL dalam detik (misal: `3600` untuk 1 jam).
3. Klik **Enkripsi & Kirim** — browser akan mengenkripsi file menggunakan AES-GCM 256-bit.
4. Catat **Document ID** yang dihasilkan — ID ini diberikan ke penerima.

### Langkah 6 — Alur Pengambilan Dokumen (Sisi Penerima)

1. Di bagian **Penerima** pada halaman yang sama, masukkan:
   - **Document ID** yang diterima dari pengirim.
   - **Alamat wallet** penerima (harus cocok dengan yang didaftarkan pengirim).
2. Klik **Ambil & Dekripsi** — kontrak memvalidasi identitas dan TTL.
3. Jika valid, file PDF asli akan otomatis diunduh.

> ⚠️ Jika TTL sudah habis, transaksi akan di-revert oleh kontrak dengan pesan: `"Akses hangus! Waktu tunggu (TTL) telah kedaluwarsa."`

### Langkah 7 — Monitoring & Audit

Buka `http://localhost:10001/monitoring-blockchain.html` untuk:
- Melihat seluruh metadata dokumen yang terdaftar di blockchain.
- Memantau countdown TTL secara live.
- Melakukan audit forensik transaksi.

### Langkah 8 — Menghentikan Sistem

```bash
# Hentikan container (data on-chain akan hilang karena Hardhat bersifat ephemeral)
docker compose down

# Atau, untuk menghapus volume juga
docker compose down -v
```

---

## 🔐 Mekanisme Smart Contract

Kontrak `SecureDataExchange.sol` memiliki dua fungsi utama:

```solidity
// Mendaftarkan dokumen baru dengan TTL
function registerDocument(
    string memory _pointer,       // Storage pointer (lokasi file .enc)
    string memory _encryptedKey,  // Kunci AES terenkripsi
    address _recipient,           // Alamat wallet penerima
    uint256 _ttlSeconds           // Durasi akses dalam detik
) public returns (uint256)        // Mengembalikan Document ID

// Mengambil data dokumen (hanya oleh penerima sah & sebelum TTL habis)
function getDocumentData(
    uint256 _docId
) public view returns (string memory, string memory)
```

Kontrak menolak akses apabila:
- `msg.sender` bukan alamat penerima yang terdaftar → `"Bukan penerima sah (Akses Ditolak)!"`
- `block.timestamp > expirationTime` → `"Akses hangus! Waktu tunggu (TTL) telah kedaluwarsa."`

---

## 🐛 Troubleshooting

| Masalah | Kemungkinan Penyebab | Solusi |
|---------|---------------------|--------|
| Port `9988` tidak bisa diakses | Container belum sepenuhnya start | Tunggu output "Started HTTP and WebSocket JSON-RPC server" |
| Deploy kontrak gagal (`connection refused`) | Hardhat Node belum jalan | Pastikan `docker compose up` sudah berjalan |
| Halaman web tidak terbuka di `10001` | Container Nginx belum start | Cek status dengan `docker compose ps` |
| Akses dokumen ditolak | Alamat wallet salah atau TTL habis | Verifikasi alamat penerima dan waktu TTL |
| `npm install` gagal | Versi Node tidak kompatibel | Gunakan Node.js v20+ |

---

## 📋 Port & Endpoint Ringkasan

| Layanan | Port Host | Keterangan |
|---------|-----------|------------|
| Hardhat RPC Node | `9988` | JSON-RPC endpoint untuk transaksi blockchain |
| Nginx Web Server | `10001` | Antarmuka pengguna (UI) |
