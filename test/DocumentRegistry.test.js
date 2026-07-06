// Test file untuk DocumentRegistry Smart Contract
// Gunakan: npx hardhat test test/DocumentRegistry.test.js --network ganache
// Atau: npx hardhat test (menggunakan Hardhat Network default)

const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DocumentRegistry", function () {
    let DocumentRegistry;
    let contract;
    let owner;
    let institutionA;
    let institutionB;
    let unauthorized;

    // Konstanta untuk test
    const TEST_DOC_HASH = ethers.id("test-document-sha256");
    const TEST_MINIO_PATH = "documents/2024/test-document.pdf.enc";
    const TEST_DOC_TYPE = "confidential";
    const TEST_FILE_SIZE = 1024 * 1024; // 1 MB
    const TTL_1_HOUR = 3600;
    const TTL_1_DAY = 86400;

    beforeEach(async function () {
        // Ambil test accounts dari Hardhat/Ganache
        [owner, institutionA, institutionB, unauthorized] = await ethers.getSigners();

        // Deploy kontrak baru sebelum setiap test
        DocumentRegistry = await ethers.getContractFactory("DocumentRegistry");
        contract = await DocumentRegistry.deploy();
        await contract.waitForDeployment();
    });

    // ============================================================
    // TEST 1: Upload Dokumen Berhasil
    // ============================================================
    describe("1. Upload Dokumen", function () {
        it("Harus berhasil mengupload dokumen dengan parameter valid", async function () {
            const tx = await contract.connect(owner).uploadDocument(
                TEST_DOC_HASH,
                TEST_MINIO_PATH,
                [institutionA.address],
                TTL_1_DAY,
                TEST_DOC_TYPE,
                TEST_FILE_SIZE
            );

            const receipt = await tx.wait();
            expect(receipt.status).to.equal(1);

            // Verifikasi dokumen tersimpan
            const doc = await contract.connect(owner).getDocument(TEST_DOC_HASH);
            expect(doc.owner).to.equal(owner.address);
            expect(doc.minioPath).to.equal(TEST_MINIO_PATH);
            expect(doc.isActive).to.be.true;
            expect(doc.docType).to.equal(TEST_DOC_TYPE);
            expect(doc.fileSize).to.equal(TEST_FILE_SIZE);
        });

        it("Harus emit event DocumentUploaded saat upload", async function () {
            await expect(
                contract.connect(owner).uploadDocument(
                    TEST_DOC_HASH,
                    TEST_MINIO_PATH,
                    [],
                    TTL_1_DAY,
                    TEST_DOC_TYPE,
                    TEST_FILE_SIZE
                )
            )
                .to.emit(contract, "DocumentUploaded")
                .withArgs(TEST_DOC_HASH, owner.address, TEST_MINIO_PATH, TEST_DOC_TYPE, await getBlockTimestamp());
        });

        it("Harus gagal jika docHash sudah terdaftar (duplicate)", async function () {
            // Upload pertama kali
            await contract.connect(owner).uploadDocument(
                TEST_DOC_HASH, TEST_MINIO_PATH, [], TTL_1_DAY, TEST_DOC_TYPE, TEST_FILE_SIZE
            );

            // Upload kedua kali dengan hash yang sama
            await expect(
                contract.connect(owner).uploadDocument(
                    TEST_DOC_HASH, TEST_MINIO_PATH, [], TTL_1_DAY, TEST_DOC_TYPE, TEST_FILE_SIZE
                )
            ).to.be.revertedWith("Dokumen sudah terdaftar sebelumnya");
        });

        it("Harus gagal jika docHash kosong (bytes32(0))", async function () {
            await expect(
                contract.connect(owner).uploadDocument(
                    ethers.ZeroHash, TEST_MINIO_PATH, [], TTL_1_DAY, TEST_DOC_TYPE, TEST_FILE_SIZE
                )
            ).to.be.revertedWith("docHash tidak boleh kosong");
        });
    });

    // ============================================================
    // TEST 2: Grant Access Berhasil
    // ============================================================
    describe("2. Grant Access", function () {
        beforeEach(async function () {
            // Upload dokumen terlebih dahulu
            await contract.connect(owner).uploadDocument(
                TEST_DOC_HASH, TEST_MINIO_PATH, [], TTL_1_DAY, TEST_DOC_TYPE, TEST_FILE_SIZE
            );
        });

        it("Owner harus bisa memberikan akses ke instansi lain", async function () {
            const tx = await contract.connect(owner).grantAccess(
                TEST_DOC_HASH,
                institutionA.address,
                TTL_1_HOUR,
                false
            );

            const receipt = await tx.wait();
            expect(receipt.status).to.equal(1);

            // Verifikasi akses diberikan
            const perm = await contract.getPermission(TEST_DOC_HASH, institutionA.address);
            expect(perm.isActive).to.be.true;
            expect(perm.canRead).to.be.true;
            expect(perm.institution).to.equal(institutionA.address);
        });

        it("Harus emit event AccessGranted saat grant access", async function () {
            await expect(
                contract.connect(owner).grantAccess(TEST_DOC_HASH, institutionA.address, TTL_1_HOUR, true)
            ).to.emit(contract, "AccessGranted");
        });

        it("Non-owner TIDAK BOLEH memberikan akses", async function () {
            await expect(
                contract.connect(unauthorized).grantAccess(
                    TEST_DOC_HASH, institutionB.address, TTL_1_HOUR, false
                )
            ).to.be.revertedWith("Akses ditolak: bukan pemilik dokumen");
        });

        it("Instansi yang sudah diberi akses saat upload harus langsung bisa akses", async function () {
            // Upload dengan authorized org langsung
            const docHash2 = ethers.id("doc-with-preauth");
            await contract.connect(owner).uploadDocument(
                docHash2, TEST_MINIO_PATH, [institutionA.address], TTL_1_DAY, "general", TEST_FILE_SIZE
            );

            // institutionA harus punya permission
            const perm = await contract.getPermission(docHash2, institutionA.address);
            expect(perm.isActive).to.be.true;
        });
    });

    // ============================================================
    // TEST 3: Revoke Access Berhasil
    // ============================================================
    describe("3. Revoke Access", function () {
        beforeEach(async function () {
            // Upload dan grant akses
            await contract.connect(owner).uploadDocument(
                TEST_DOC_HASH, TEST_MINIO_PATH, [], TTL_1_DAY, TEST_DOC_TYPE, TEST_FILE_SIZE
            );
            await contract.connect(owner).grantAccess(
                TEST_DOC_HASH, institutionA.address, TTL_1_HOUR, false
            );
        });

        it("Owner harus bisa mencabut akses dari instansi", async function () {
            await contract.connect(owner).revokeAccess(TEST_DOC_HASH, institutionA.address);

            const perm = await contract.getPermission(TEST_DOC_HASH, institutionA.address);
            expect(perm.isActive).to.be.false;
        });

        it("Harus emit event AccessRevoked saat revoke", async function () {
            await expect(
                contract.connect(owner).revokeAccess(TEST_DOC_HASH, institutionA.address)
            ).to.emit(contract, "AccessRevoked")
             .withArgs(TEST_DOC_HASH, institutionA.address, owner.address);
        });

        it("Non-owner TIDAK BOLEH mencabut akses", async function () {
            await expect(
                contract.connect(unauthorized).revokeAccess(TEST_DOC_HASH, institutionA.address)
            ).to.be.revertedWith("Akses ditolak: bukan pemilik dokumen");
        });
    });

    // ============================================================
    // TEST 4: Verify Access (Authorized & Unauthorized)
    // ============================================================
    describe("4. Verify Access", function () {
        beforeEach(async function () {
            await contract.connect(owner).uploadDocument(
                TEST_DOC_HASH, TEST_MINIO_PATH, [institutionA.address], TTL_1_DAY, TEST_DOC_TYPE, TEST_FILE_SIZE
            );
        });

        it("Owner harus selalu punya akses", async function () {
            const result = await contract.connect(owner).verifyAccess(TEST_DOC_HASH);
            expect(result.hasAccess).to.be.true;
            expect(result.reason).to.include("pemilik");
        });

        it("Instansi yang diberi akses harus punya akses", async function () {
            const result = await contract.connect(institutionA).verifyAccess(TEST_DOC_HASH);
            expect(result.hasAccess).to.be.true;
        });

        it("Instansi yang TIDAK diberi akses harus ditolak", async function () {
            const result = await contract.connect(unauthorized).verifyAccess(TEST_DOC_HASH);
            expect(result.hasAccess).to.be.false;
        });

        it("Akses harus ditolak setelah revoke", async function () {
            await contract.connect(owner).revokeAccess(TEST_DOC_HASH, institutionA.address);
            const result = await contract.connect(institutionA).verifyAccess(TEST_DOC_HASH);
            expect(result.hasAccess).to.be.false;
        });
    });

    // ============================================================
    // TEST 5: TTL Expiration Check
    // ============================================================
    describe("5. TTL Expiration", function () {
        it("Dokumen harus tercatat sebagai kadaluwarsa setelah TTL habis", async function () {
            // Upload dengan TTL 1 detik
            const shortTTL = 1;
            await contract.connect(owner).uploadDocument(
                TEST_DOC_HASH, TEST_MINIO_PATH, [institutionA.address], shortTTL, TEST_DOC_TYPE, TEST_FILE_SIZE
            );

            // Manipulasi waktu blockchain maju 10 detik
            await ethers.provider.send("evm_increaseTime", [10]);
            await ethers.provider.send("evm_mine");

            // Verifikasi akses harus ditolak karena dokumen kadaluwarsa
            const result = await contract.connect(institutionA).verifyAccess(TEST_DOC_HASH);
            expect(result.hasAccess).to.be.false;
            expect(result.reason).to.include("kedaluwarsa");
        });

        it("Grant access dengan TTL pendek harus kadaluwarsa setelah TTL habis", async function () {
            // Upload dengan TTL panjang
            await contract.connect(owner).uploadDocument(
                TEST_DOC_HASH, TEST_MINIO_PATH, [], TTL_1_DAY, TEST_DOC_TYPE, TEST_FILE_SIZE
            );

            // Grant dengan TTL 1 detik
            await contract.connect(owner).grantAccess(TEST_DOC_HASH, institutionA.address, 1, false);

            // Maju 10 detik
            await ethers.provider.send("evm_increaseTime", [10]);
            await ethers.provider.send("evm_mine");

            // Akses harus ditolak
            const result = await contract.connect(institutionA).verifyAccess(TEST_DOC_HASH);
            expect(result.hasAccess).to.be.false;
        });
    });

    // ============================================================
    // TEST 6: Audit Log & Statistics
    // ============================================================
    describe("6. Audit Log & Statistics", function () {
        it("Audit log harus tercatat setelah upload dan grant", async function () {
            await contract.connect(owner).uploadDocument(
                TEST_DOC_HASH, TEST_MINIO_PATH, [institutionA.address], TTL_1_DAY, TEST_DOC_TYPE, TEST_FILE_SIZE
            );

            const logs = await contract.getAccessLogs(TEST_DOC_HASH);
            // Minimal 2 log: UPLOAD + GRANT untuk institutionA
            expect(logs.length).to.be.greaterThanOrEqual(2);
            expect(logs[0].eventType).to.equal("UPLOAD");
        });

        it("Statistics harus menghitung total dokumen dengan benar", async function () {
            await contract.connect(owner).uploadDocument(
                TEST_DOC_HASH, TEST_MINIO_PATH, [], TTL_1_DAY, TEST_DOC_TYPE, TEST_FILE_SIZE
            );

            const stats = await contract.getStatistics();
            expect(stats.totalDocs).to.equal(1);
            expect(stats.activeDocs).to.equal(1);
        });
    });
});

// Helper: Ambil timestamp block terbaru
async function getBlockTimestamp() {
    const block = await ethers.provider.getBlock("latest");
    return block.timestamp;
}
