const hre = require("hardhat");
const readline = require("readline");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const question = (query) => new Promise((resolve) => rl.question(query, resolve));

async function main() {
    console.log("\n============================================================");
    console.log("   SIMULASI INTERAKTIF ALUR ETHEREUM & DECENTRALIZED STORAGE");
    console.log("============================================================\n");

    // 0. Hubungkan ke Smart Contract yang ada di Docker Port 9988
    const [pengirim, penerima] = await hre.ethers.getSigners();
    const SecureDataExchange = await hre.ethers.getContractFactory("SecureDataExchange");
    
    console.log("-> Deploy Smart Contract ke Docker Node...");
    const contract = await SecureDataExchange.deploy();
    await contract.waitForDeployment();
    console.log(`   [SUKSES] Contract terpasang pada alamat: ${await contract.getAddress()}\n`);

    // =====================================================================
    // FASE 1: PERSIAPAN & ENKRIPSI LOKAL (MINTA INPUT)
    // =====================================================================
    console.log("[FASE 1] MINTA INPUT DOKUMEN");
    const namaFile = await question(" Masukkan nama file PDF (contoh: invoice.pdf): ");
    const isiFile = await question(" Masukkan isi teks rahasia di dalam PDF tersebut: ");

    console.log(`\n-> Memproses file: ${namaFile || "dokumen.pdf"}`);
    console.log("-> Mengunci file secara lokal menggunakan Kunci Simetris AES...");
    
    // Simulasi Enkripsi AES Lokal
    const mockAesKey = "KUNCI_AES_RAHASIA_12345";
    const ciphertext = `AES_ENCRYPTED_DATA[[${isiFile || "Data Kosong"}]]`;
    console.log(`   [HASIL ENKRIPSI]: ${ciphertext}\n`);

    // =====================================================================
    // FASE 2 & 3: PEMISAHAN JALUR & PENCATATAN TRANSAKSI (ON-CHAIN)
    // =====================================================================
    console.log("[FASE 2 & 3] PEMISAHAN JALUR & RECORD KE BLOCKCHAIN DOCKER");
    console.log("-> [Jalur A] Mengunggah ciphertext ke Decentralized Storage (IPFS)...");
    const mockStoragePointer = `ipfs://QmXoypizjW3WknFiJnKLwHCnL72v_${Date.now()}`;
    console.log(`   [SUKSES] Storage Pointer diperoleh: ${mockStoragePointer}`);

    console.log("-> [Jalur B] Mengunci Kunci AES dengan Kunci Publik Penerima...");
    const mockEncryptedAesKey = `WrappedBy(PublicKeyPenerima)[${mockAesKey}]`;

    console.log(`-> Mengirim transaksi 'registerDocument' ke Blockchain Docker (Port 9988)...`);
    // Menembak fungsi smart contract di blockchain
    const tx = await contract.connect(pengirim).registerDocument(
        mockStoragePointer,
        mockEncryptedAesKey,
        penerima.address,
        60 // Set TTL cepat: 60 detik untuk simulasi
    );
    await tx.wait();
    console.log(`   [SUKSES ON-CHAIN] Metadata berhasil dicatat di Blockchain!\n`);

    // =====================================================================
    // FASE 4: AKSES DAN DEKRIPSI (SISI PENERIMA)
    // =====================================================================
    console.log("[FASE 4] AKSES DAN PENGAMBILAN DATA (SISI PENERIMA)");
    console.log(`Alamat Dompet Penerima yang Sah: ${penerima.address}`);
    
    const konfirmasi = await question("\n Apakah Anda ingin mengunduh & membuka file ini sebagai Penerima? (y/n): ");
    
    if (konfirmasi.toLowerCase() === 'y') {
        console.log("\n-> Penerima meminta data ke Smart Contract di Blockchain...");
        
        // Memanggil fungsi smart contract untuk mengambil data berkas
        const [pointerDariBlockchain, kunciDariBlockchain] = await contract.connect(penerima).getDocumentData(1);
        
        console.log(`   [DATA DIDAPAT DARI BLOCKCHAIN]:`);
        console.log(`   - Alamat IPFS : ${pointerDariBlockchain}`);
        console.log(`   - Kunci Terkunci: ${kunciDariBlockchain}`);

        console.log("\n-> Mengunduh berkas terenkripsi dari IPFS menggunakan pointer...");
        console.log(`   [MENDOWNLOAD]: ${ciphertext}`);

        console.log("-> Mendekripsi Kunci AES memakai Kunci Privat Penerima...");
        console.log("-> Membuka berkas asli menggunakan Kunci AES yang sudah terbuka...");
        
        console.log("\n============================================================");
        console.log("🎉 [HASIL AKHIR] FILE BERHASIL DIBUKA OLEH PENERIMA SAH 🎉");
        console.log(` Nama File : ${namaFile || "dokumen.pdf"}`);
        console.log(` Isi Konten: \x1b[32m%s\x1b[0m`, isiFile || "Data Kosong");
        console.log("============================================================\n");
    } else {
        console.log("Akses dibatalkan.\n");
    }

    // =====================================================================
    // FASE 5: PEMBERSIHAN JEJAK (MEMORY SCRUBBING)
    // =====================================================================
    console.log("[FASE 5] PEMBERSIHAN JEJAK (MEMORY SCRUBBING)");
    console.log("-> Menghancurkan variabel teks asli dan kunci AES dari memori RAM...");
    rl.close();
    console.log("   [BERSIH] RAM dikosongkan. Jejak forensik hilang. Aman!\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
