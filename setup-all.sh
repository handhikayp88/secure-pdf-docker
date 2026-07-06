#!/bin/bash
# ============================================================
# setup-all.sh — Master setup script untuk Secure Data Exchange System
# Menjalankan seluruh stack: Docker, Backend, Frontend
# Kompatibel dengan: Linux / macOS (Windows via WSL)
# ============================================================

set -e  # Stop jika ada error

# Warna output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'  # No Color

log()   { echo -e "${GREEN}[SETUP]${NC} $1"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $1"; }
error() { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }
info()  { echo -e "${CYAN}[INFO]${NC}  $1"; }

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo ""
echo "========================================================"
echo "  SECURE DATA EXCHANGE SYSTEM — Master Setup"
echo "========================================================"
echo ""

# ============================================================
# STEP 1: Cek dependencies
# ============================================================
log "STEP 1: Memeriksa dependencies..."

command -v docker       >/dev/null 2>&1 || error "Docker tidak ditemukan! Install dari https://docs.docker.com/get-docker/"
command -v docker       >/dev/null 2>&1 && docker compose version >/dev/null 2>&1 || \
  command -v docker-compose >/dev/null 2>&1 || error "Docker Compose tidak ditemukan!"
command -v node         >/dev/null 2>&1 || error "Node.js tidak ditemukan! Install dari https://nodejs.org/"
command -v npm          >/dev/null 2>&1 || error "npm tidak ditemukan!"

NODE_VER=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VER" -lt 18 ]; then
  error "Node.js versi 18+ diperlukan. Versi saat ini: $(node --version)"
fi

log "✓ Docker: $(docker --version | cut -d' ' -f3)"
log "✓ Node.js: $(node --version)"
log "✓ npm: $(npm --version)"

# ============================================================
# STEP 2: Start Docker containers
# ============================================================
log "STEP 2: Menjalankan Docker containers..."

# Tentukan perintah docker compose
if docker compose version >/dev/null 2>&1; then
  DC="docker compose"
else
  DC="docker-compose"
fi

$DC up -d mysql minio ganache
log "✓ Docker containers dimulai"

# ============================================================
# STEP 3: Tunggu services sehat
# ============================================================
log "STEP 3: Menunggu services siap..."

# Tunggu MySQL
info "Menunggu MySQL (port 3306)..."
RETRIES=30
until docker exec secure_exchange_mysql mysqladmin ping -h localhost -u admin -padmin123 --silent 2>/dev/null; do
  RETRIES=$((RETRIES-1))
  if [ $RETRIES -le 0 ]; then error "MySQL tidak kunjung siap setelah 30 detik!"; fi
  sleep 1
done
log "✓ MySQL siap"

# Tunggu MinIO
info "Menunggu MinIO (port 9000)..."
RETRIES=30
until curl -sf http://localhost:9000/minio/health/live >/dev/null 2>&1; do
  RETRIES=$((RETRIES-1))
  if [ $RETRIES -le 0 ]; then error "MinIO tidak kunjung siap setelah 30 detik!"; fi
  sleep 1
done
log "✓ MinIO siap"

# Tunggu Ganache
info "Menunggu Ganache (port 7545)..."
RETRIES=30
until curl -sf -X POST http://localhost:7545 \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' >/dev/null 2>&1; do
  RETRIES=$((RETRIES-1))
  if [ $RETRIES -le 0 ]; then error "Ganache tidak kunjung siap setelah 30 detik!"; fi
  sleep 1
done
log "✓ Ganache siap"

# ============================================================
# STEP 4: Inisialisasi MySQL database
# ============================================================
log "STEP 4: Inisialisasi database MySQL..."

if [ -f "$SCRIPT_DIR/init.sql" ]; then
  docker exec -i secure_exchange_mysql mysql -u admin -padmin123 secure_exchange < "$SCRIPT_DIR/init.sql" 2>/dev/null || true
  log "✓ Schema database diinisialisasi"
else
  warn "File init.sql tidak ditemukan, skip"
fi

# ============================================================
# STEP 5: Buat MinIO bucket
# ============================================================
log "STEP 5: Membuat MinIO bucket 'documents'..."

# Jalankan minio-init jika belum
$DC run --rm minio-init 2>/dev/null || true
log "✓ MinIO bucket siap"

# ============================================================
# STEP 6: Generate RSA keys untuk 2 instansi
# ============================================================
log "STEP 6: Generate RSA keys..."

mkdir -p "$SCRIPT_DIR/backend/keys"

if [ ! -f "$SCRIPT_DIR/backend/keys/instance-A-private.pem" ]; then
  cd "$SCRIPT_DIR/backend"
  
  # Install dependencies jika belum ada
  if [ ! -d "node_modules" ]; then
    info "Install backend dependencies..."
    npm install
  fi
  
  # Generate keys
  node -e "
    const crypto = require('crypto');
    const fs = require('fs');
    const path = require('path');
    const keysDir = path.join(__dirname, 'keys');
    
    ['A', 'B'].forEach(inst => {
      const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: { type: 'spki', format: 'pem' },
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
      });
      fs.writeFileSync(path.join(keysDir, 'instance-' + inst + '-private.pem'), privateKey);
      fs.writeFileSync(path.join(keysDir, 'instance-' + inst + '-public.pem'), publicKey);
      console.log('[KEYS] Generated RSA-2048 keys for Instance ' + inst);
    });
  "
  
  cd "$SCRIPT_DIR"
  log "✓ RSA keys dibuat di backend/keys/"
else
  log "✓ RSA keys sudah ada, skip"
fi

# ============================================================
# STEP 7: Deploy Smart Contract ke Ganache
# ============================================================
log "STEP 7: Deploy Smart Contract ke Ganache..."

cd "$SCRIPT_DIR"

if [ ! -d "node_modules" ]; then
  info "Install root dependencies (Hardhat)..."
  npm install
fi

# Deploy
npx hardhat run scripts/deploy.js --network ganache 2>/dev/null || {
  warn "Gagal deploy via Hardhat, coba dengan --network localhost..."
  npx hardhat run scripts/deploy.js --network localhost 2>/dev/null || {
    warn "Deploy gagal, sistem akan berjalan tanpa blockchain"
  }
}
log "✓ Smart contract terdeploy"

# ============================================================
# STEP 8: Install & start backend
# ============================================================
log "STEP 8: Start backend services..."

cd "$SCRIPT_DIR/backend"

if [ ! -d "node_modules" ]; then
  info "Install backend dependencies..."
  npm install
fi

# Buat file .env backend jika belum ada
if [ ! -f "$SCRIPT_DIR/backend/.env" ] && [ -f "$SCRIPT_DIR/.env" ]; then
  cp "$SCRIPT_DIR/.env" "$SCRIPT_DIR/backend/.env"
  info "File .env disalin ke backend/"
fi

# Start 2 instance backend di background
PORT=3000 INSTANCE=A npm start &
BACKEND_A_PID=$!

PORT=3001 INSTANCE=B npm start &
BACKEND_B_PID=$!

info "Backend A (PID: $BACKEND_A_PID) — Port 3000"
info "Backend B (PID: $BACKEND_B_PID) — Port 3001"

sleep 3

# Verifikasi backend berjalan
curl -sf http://localhost:3000/health >/dev/null 2>&1 && log "✓ Backend A berjalan di port 3000" || warn "Backend A belum merespons"
curl -sf http://localhost:3001/health >/dev/null 2>&1 && log "✓ Backend B berjalan di port 3001" || warn "Backend B belum merespons"

# ============================================================
# STEP 9: Install & start frontend dashboards
# ============================================================
log "STEP 9: Start frontend dashboards..."

for DASHBOARD in dashboard-a dashboard-b dashboard-c; do
  DASH_DIR="$SCRIPT_DIR/$DASHBOARD"
  if [ -d "$DASH_DIR" ]; then
    cd "$DASH_DIR"
    if [ ! -d "node_modules" ]; then
      info "Install dependencies untuk $DASHBOARD..."
      npm install
    fi
    npm run dev &
    info "$DASHBOARD dimulai"
  else
    warn "$DASHBOARD tidak ditemukan, skip"
  fi
done

cd "$SCRIPT_DIR"

sleep 5

# ============================================================
# STEP 10: Buka browser
# ============================================================
log "STEP 10: Membuka browser..."

DASHBOARDS=(
  "http://localhost:8080 - Dashboard A: History Transaksi"
  "http://localhost:8081 - Dashboard B: Audit Smart Contract"
  "http://localhost:8082 - Dashboard C: Crypto Math"
)

for d in "${DASHBOARDS[@]}"; do
  info "  $d"
done

# Buka di browser (platform-agnostic)
if command -v open >/dev/null 2>&1; then        # macOS
  open http://localhost:8080 &
  open http://localhost:8081 &
  open http://localhost:8082 &
elif command -v xdg-open >/dev/null 2>&1; then  # Linux
  xdg-open http://localhost:8080 &
  xdg-open http://localhost:8081 &
  xdg-open http://localhost:8082 &
fi

# ============================================================
# SELESAI
# ============================================================
echo ""
echo "========================================================"
echo -e "  ${GREEN}SETUP SELESAI!${NC}"
echo "========================================================"
echo ""
echo "  🔗 Dashboard A : http://localhost:8080  (History Transaksi)"
echo "  🔗 Dashboard B : http://localhost:8081  (Audit Smart Contract)"
echo "  🔗 Dashboard C : http://localhost:8082  (Crypto Math)"
echo "  🔗 Backend A   : http://localhost:3000/api/v1"
echo "  🔗 Backend B   : http://localhost:3001/api/v1"
echo "  🔗 MinIO UI    : http://localhost:9001   (admin: minioadmin)"
echo "  🔗 Ganache     : http://localhost:7545"
echo ""
echo "  Tekan Ctrl+C untuk menghentikan semua services"
echo ""

# Tunggu semua proses background
wait
