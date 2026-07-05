const { expect } = require("chai");
const { ethers, network } = require("hardhat");

describe("Sistem Pengamanan Pertukaran Data (Docker Mode)", function () {
  async function deployFixture() {
    const [pengirim, penerima, peretas] = await ethers.getSigners();
    const SecureDataExchange = await ethers.getContractFactory("SecureDataExchange");
    const contract = await SecureDataExchange.deploy();
    return { contract, pengirim, penerima, peretas };
  }

  it("Harus sukses menjalankan Fase 2 hingga Fase 4", async function () {
    const { contract, penerima, peretas } = await deployFixture();

    const ipfsPointer = "ipfs://QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco";
    const encryptedKey = "WrappedBy(PublicKeyPenerima)[KUNCI_AES_TERSEMBUNYI]";
    const ttl = 3600; 

    const tx = await contract.registerDocument(ipfsPointer, encryptedKey, penerima.address, ttl);
    await tx.wait();

    const [pointer, key] = await contract.connect(penerima).getDocumentData(1);
    expect(pointer).to.equal(ipfsPointer);
    expect(key).to.equal(encryptedKey);

    await expect(contract.connect(peretas).getDocumentData(1))
      .to.be.revertedWith("Bukan penerima sah (Akses Ditolak)!");
  });

  it("Harus memblokir akses jika Ephemeral TTL telah kedaluwarsa", async function () {
    const { contract, penerima } = await deployFixture();

    const ttl = 60; 
    await contract.registerDocument("ipfs://test", "encrypted-key", penerima.address, ttl);

    await network.provider.send("evm_increaseTime", [61]);
    await network.provider.send("evm_mine"); 

    await expect(contract.connect(penerima).getDocumentData(1))
      .to.be.revertedWith("Akses hangus! Waktu tunggu (TTL) telah kedaluwarsa.");
  });
});
