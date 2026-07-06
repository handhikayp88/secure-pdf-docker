#!/bin/sh
# backend-entrypoint.sh — Tunggu contract deploy, lalu jalankan backend

set -e

OUTPUT_DIR="/contract-data"
ABI_DEST="./src/config/DocumentRegistry.abi.json"

echo "[BACKEND] Instance: ${INSTANCE:-A} | Port: ${PORT:-3000}"

# Tunggu sampai contract-deployer selesai
echo "[BACKEND] Menunggu contract deployment selesai..."
RETRIES=60
until [ -f "$OUTPUT_DIR/contract-address.txt" ]; do
  RETRIES=$((RETRIES - 1))
  if [ "$RETRIES" -le 0 ]; then
    echo "[BACKEND] WARN: Contract tidak kunjung di-deploy setelah 60 detik, lanjut tanpa blockchain..."
    break
  fi
  sleep 2
done

# Proses ABI dan contract address
if [ -f "$OUTPUT_DIR/DocumentRegistry.artifact.json" ] && [ -f "$OUTPUT_DIR/contract-address.txt" ]; then
  echo "[BACKEND] Memproses ABI dan contract address..."

  # Extract ABI dari artifact
  node -e "
    const fs = require('fs');
    const artifact = JSON.parse(fs.readFileSync('$OUTPUT_DIR/DocumentRegistry.artifact.json', 'utf8'));
    fs.mkdirSync('./src/config', { recursive: true });
    fs.writeFileSync('$ABI_DEST', JSON.stringify({ abi: artifact.abi }, null, 2));
    console.log('[BACKEND] ABI disalin ke src/config/DocumentRegistry.abi.json');
  "

  # Extract dan export CONTRACT_ADDRESS
  CONTRACT_ADDR=$(node -e "
    const data = JSON.parse(require('fs').readFileSync('$OUTPUT_DIR/contract-address.txt', 'utf8'));
    console.log(data.contractAddress);
  " 2>/dev/null || echo "")

  if [ -n "$CONTRACT_ADDR" ]; then
    export CONTRACT_ADDRESS="$CONTRACT_ADDR"
    echo "[BACKEND] CONTRACT_ADDRESS=$CONTRACT_ADDRESS"

    # Update .env jika ada
    if [ -f ".env" ]; then
      if grep -q "^CONTRACT_ADDRESS=" .env; then
        sed -i "s|^CONTRACT_ADDRESS=.*|CONTRACT_ADDRESS=$CONTRACT_ADDRESS|" .env
      else
        echo "CONTRACT_ADDRESS=$CONTRACT_ADDRESS" >> .env
      fi
    fi
  fi
else
  echo "[BACKEND] WARN: Contract data tidak tersedia, berjalan tanpa blockchain"
fi

# Generate RSA keys jika belum ada
mkdir -p ./keys
if [ ! -f "./keys/instance-${INSTANCE:-A}-private.pem" ]; then
  echo "[BACKEND] Generate RSA keys untuk Instance ${INSTANCE:-A}..."
  node -e "
    const crypto = require('crypto');
    const fs = require('fs');
    const inst = process.env.INSTANCE || 'A';
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
    });
    fs.writeFileSync('./keys/instance-' + inst + '-private.pem', privateKey);
    fs.writeFileSync('./keys/instance-' + inst + '-public.pem', publicKey);
    console.log('[BACKEND] RSA keys dibuat untuk Instance', inst);
  "
fi

echo "[BACKEND] Memulai server..."
exec node server.js
