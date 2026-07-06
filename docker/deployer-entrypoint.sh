#!/bin/sh
# deployer-entrypoint.sh — Deploy smart contract ke Ganache
# Dijalankan satu kali saat container contract-deployer start

set -e

GANACHE_URL="${GANACHE_URL:-http://ganache:8545}"
OUTPUT_DIR="/contract-data"

echo "[DEPLOYER] Menunggu Ganache siap di $GANACHE_URL ..."
until wget -qO- "$GANACHE_URL" \
  --post-data='{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
  --header="Content-Type: application/json" >/dev/null 2>&1; do
  echo "[DEPLOYER] Ganache belum siap, retry dalam 3 detik..."
  sleep 3
done
echo "[DEPLOYER] Ganache siap!"

# Compile kontrak
echo "[DEPLOYER] Mengkompilasi smart contract..."
npx hardhat compile --quiet

# Deploy kontrak
echo "[DEPLOYER] Men-deploy DocumentRegistry ke Ganache..."
npx hardhat run scripts/deploy.js --network ganache

# Salin artifact ke shared volume
ABI_SRC="artifacts/contracts/DocumentRegistry.sol/DocumentRegistry.json"
if [ -f "$ABI_SRC" ]; then
  cp "$ABI_SRC" "$OUTPUT_DIR/DocumentRegistry.artifact.json"
  echo "[DEPLOYER] ABI disalin ke $OUTPUT_DIR/"
fi

# Salin contract-address.txt ke shared volume
if [ -f "contract-address.txt" ]; then
  cp "contract-address.txt" "$OUTPUT_DIR/contract-address.txt"
  echo "[DEPLOYER] Contract info disalin ke $OUTPUT_DIR/"
else
  echo "[DEPLOYER] WARN: contract-address.txt tidak ditemukan"
fi

echo "[DEPLOYER] Deploy selesai!"
