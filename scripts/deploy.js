// Script deploy DocumentRegistry ke Ganache via Hardhat
// Jalankan dengan: npx hardhat run scripts/deploy.js --network ganache

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
    console.log("============================================================");
    console.log("  DEPLOY DocumentRegistry → Ganache (localhost:7545)");
    console.log("============================================================\n");

    // Ambil daftar akun dari Ganache
    const accounts = await ethers.getSigners();
    const deployer = accounts[0];

    console.log(`[INFO] Deployer address : ${deployer.address}`);

    const balance = await ethers.provider.getBalance(deployer.address);
    console.log(`[INFO] Balance deployer : ${ethers.formatEther(balance)} ETH\n`);

    // Compile dan deploy kontrak
    console.log("[DEPLOY] Mengkompilasi dan men-deploy DocumentRegistry...");
    const DocumentRegistry = await ethers.getContractFactory("DocumentRegistry");
    const contract = await DocumentRegistry.deploy();

    // Tunggu sampai ter-deploy
    await contract.waitForDeployment();
    const contractAddress = await contract.getAddress();

    // Ambil info deployment
    const deployTx = contract.deploymentTransaction();
    const receipt = await deployTx.wait();

    console.log(`\n[SUCCESS] Kontrak berhasil di-deploy!`);
    console.log(`[INFO] Contract Address : ${contractAddress}`);
    console.log(`[INFO] TX Hash          : ${receipt.hash}`);
    console.log(`[INFO] Block Number     : ${receipt.blockNumber}`);
    console.log(`[INFO] Gas Used         : ${receipt.gasUsed.toString()}`);

    // Simpan contract address ke file
    const contractInfo = {
        contractAddress,
        deployerAddress: deployer.address,
        txHash: receipt.hash,
        blockNumber: receipt.blockNumber.toString(),
        gasUsed: receipt.gasUsed.toString(),
        network: "ganache",
        networkId: "5777",
        deployedAt: new Date().toISOString()
    };

    // Tulis ke contract-address.txt
    const contractAddressFile = path.join(__dirname, "..", "contract-address.txt");
    fs.writeFileSync(contractAddressFile, JSON.stringify(contractInfo, null, 2));
    console.log(`\n[INFO] Info kontrak disimpan ke: contract-address.txt`);

    // Update .env file dengan contract address
    const envFile = path.join(__dirname, "..", ".env");
    if (fs.existsSync(envFile)) {
        let envContent = fs.readFileSync(envFile, "utf8");
        envContent = envContent
            .replace(/^CONTRACT_ADDRESS=.*/m, `CONTRACT_ADDRESS=${contractAddress}`)
            .replace(/^DEPLOYER_ADDRESS=.*/m, `DEPLOYER_ADDRESS=${deployer.address}`);
        fs.writeFileSync(envFile, envContent);
        console.log("[INFO] File .env diperbarui dengan CONTRACT_ADDRESS");
    }

    // Update .env di folder backend jika ada
    const backendEnv = path.join(__dirname, "..", "backend", ".env");
    if (fs.existsSync(backendEnv)) {
        let envContent = fs.readFileSync(backendEnv, "utf8");
        envContent = envContent
            .replace(/^CONTRACT_ADDRESS=.*/m, `CONTRACT_ADDRESS=${contractAddress}`)
            .replace(/^DEPLOYER_ADDRESS=.*/m, `DEPLOYER_ADDRESS=${deployer.address}`);
        fs.writeFileSync(backendEnv, envContent);
        console.log("[INFO] File backend/.env diperbarui dengan CONTRACT_ADDRESS");
    }

    // Simpan ABI ke backend/src/config/
    const artifactsPath = path.join(
        __dirname, "..", "artifacts", "contracts", "DocumentRegistry.sol", "DocumentRegistry.json"
    );
    const backendAbiPath = path.join(__dirname, "..", "backend", "src", "config", "DocumentRegistry.abi.json");

    if (fs.existsSync(artifactsPath)) {
        const artifact = JSON.parse(fs.readFileSync(artifactsPath, "utf8"));
        const abiDir = path.dirname(backendAbiPath);
        if (!fs.existsSync(abiDir)) fs.mkdirSync(abiDir, { recursive: true });
        fs.writeFileSync(backendAbiPath, JSON.stringify({ abi: artifact.abi }, null, 2));
        console.log("[INFO] ABI kontrak disalin ke backend/src/config/DocumentRegistry.abi.json");
    }

    console.log("\n============================================================");
    console.log("  DEPLOYMENT SELESAI! ✅");
    console.log("============================================================");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("[ERROR] Deploy gagal:", error);
        process.exit(1);
    });
