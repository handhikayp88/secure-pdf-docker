#!/bin/bash

# ============================================================
# Secure Data Exchange System — Infrastructure Setup Script
# Mendukung: Linux, macOS, Windows (via WSL/Git Bash)
# ============================================================

set -e  # Hentikan skrip jika ada error

# --- Konfigurasi Warna Output ---
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# --- Fungsi Logging ---
log_info()    { echo -e "${BLUE}[INFO]${NC}    $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
log_warn()    { echo -e "${YELLOW}[WARN]${NC}    $1"; }
log_error()   { echo -e "${RED}[ERROR]${NC}   $1"; exit 1; }
log_step()    { echo -e "\n${CYAN}========== $1 ==========${NC}"; }

# --- Banner ---
echo -e "${CYAN}"
cat << 'EOF'
╔══════════════════════════════════════════════════════╗
║     SECURE DATA EXCHANGE SYSTEM — INFRASTRUCTURE    ║
║     Phase 1: Docker Services Setup                  ║
╚══════════════════════════════════════════════════════╝
EOF
echo -e "${NC}"

# ============================================================
# STEP 1: Cek Dependencies
# ============================================================
log_step "STEP 1: Mengecek Dependencies"

# Cek Docker
if ! command -v docker &> /dev/null; then
    log_error "Docker tidak terinstall! Silakan install Docker Desktop dari https://docker.com"
fi
log_success "Docker ditemukan: $(docker --version)"

# Cek Docker Compose
if ! command -v docker compose &> /dev/null && ! command -v docker-compose &> /dev/null; then
    log_error "Docker Compose tidak ditemukan!"
fi
log_success "Docker Compose ditemukan!"

# Cek Node.js
if ! command -v node &> /dev/null; then
    log_warn "Node.js tidak terinstall. Backend tidak akan bisa dijalankan."
else
    NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        log_warn "Node.js versi $NODE_VERSION terdeteksi. Disarankan versi 18+."
    else
        log_success "Node.js ditemukan: $(node --version)"
    fi
fi

# ============================================================
# STEP 2: Buat file .env jika belum ada
# ============================================================
log_step "STEP 2: Setup Environment Variables"

if [ ! -f ".env" ]; then
    log_warn "File .env tidak ditemukan. Membuat dari template..."
    cat > .env << 'ENVEOF'
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_DATABASE=secure_exchange
MYSQL_USER=admin
MYSQL_PASSWORD=admin123
MYSQL_ROOT_PASSWORD=rootpassword
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=minioadmin
MINIO_BUCKET=documents
MINIO_USE_SSL=false
GANACHE_URL=http://localhost:7545
GANACHE_NETWORK_ID=5777
GANACHE_MNEMONIC="test test test test test test test test test test test junk"
PORT_A=3000
PORT_B=3001
NODE_ENV=development
CONTRACT_ADDRESS=
DEPLOYER_ADDRESS=
ENVEOF
    log_success "File .env berhasil dibuat"
else
    log_info "File .env sudah ada, skip."
fi

# ============================================================
# STEP 3: Stop container yang mungkin sudah berjalan
# ============================================================
log_step "STEP 3: Membersihkan Container Lama"

if docker ps -a --format '{{.Names}}' | grep -q "secure_exchange"; then
    log_warn "Container lama ditemukan. Menghentikan..."
    docker compose down --remove-orphans 2>/dev/null || docker-compose down --remove-orphans 2>/dev/null
    log_success "Container lama dihentikan"
else
    log_info "Tidak ada container lama yang perlu dihentikan"
fi

# ============================================================
# STEP 4: Start Docker Services
# ============================================================
log_step "STEP 4: Menjalankan Docker Services"

log_info "Memulai MySQL, MinIO, dan Ganache..."
if command -v docker compose &> /dev/null; then
    docker compose up -d --build
else
    docker-compose up -d --build
fi
log_success "Docker services berhasil dijalankan!"

# ============================================================
# STEP 5: Tunggu Semua Service Healthy
# ============================================================
log_step "STEP 5: Menunggu Services Siap"

wait_for_service() {
    local service_name=$1
    local max_wait=${2:-60}
    local waited=0

    log_info "Menunggu $service_name siap..."
    while [ $waited -lt $max_wait ]; do
        STATUS=$(docker inspect --format='{{.State.Health.Status}}' "secure_exchange_${service_name}" 2>/dev/null || echo "unknown")
        if [ "$STATUS" = "healthy" ]; then
            log_success "$service_name siap! ✓"
            return 0
        fi
        sleep 3
        waited=$((waited + 3))
        echo -n "."
    done
    echo ""
    log_warn "$service_name belum healthy setelah ${max_wait}s. Melanjutkan..."
}

wait_for_service "mysql" 90
wait_for_service "minio" 60
wait_for_service "ganache" 30

# ============================================================
# STEP 6: Verifikasi Koneksi Services
# ============================================================
log_step "STEP 6: Verifikasi Koneksi"

# Cek MySQL
log_info "Memverifikasi koneksi MySQL..."
if docker exec secure_exchange_mysql mysqladmin ping -h localhost -u admin -padmin123 --silent 2>/dev/null; then
    log_success "MySQL terkoneksi! Database 'secure_exchange' siap."
else
    log_warn "MySQL belum siap. Mungkin masih inisialisasi."
fi

# Cek MinIO
log_info "Memverifikasi koneksi MinIO..."
if curl -sf "http://localhost:9000/minio/health/live" > /dev/null 2>&1; then
    log_success "MinIO terkoneksi! API berjalan di port 9000"
else
    log_warn "MinIO belum merespons. Coba buka http://localhost:9001 manual."
fi

# Cek Ganache
log_info "Memverifikasi koneksi Ganache..."
GANACHE_RESPONSE=$(curl -sf -X POST http://localhost:7545 \
    -H "Content-Type: application/json" \
    -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' 2>/dev/null || echo "")
if [ -n "$GANACHE_RESPONSE" ]; then
    log_success "Ganache terkoneksi! Local Ethereum node siap di port 7545"
else
    log_warn "Ganache belum merespons. Tunggu beberapa detik."
fi

# ============================================================
# STEP 7: Tampilkan Ringkasan
# ============================================================
log_step "RINGKASAN INFRASTRUCTURE"

echo -e "${GREEN}"
cat << 'EOF'
┌─────────────────────────────────────────────────────┐
│              SERVICES BERJALAN                      │
├─────────────────┬───────────────────────────────────┤
│ Service         │ URL/Port                           │
├─────────────────┼───────────────────────────────────┤
│ MySQL           │ localhost:3306                     │
│ MinIO API       │ http://localhost:9000              │
│ MinIO Console   │ http://localhost:9001              │
│                 │  User: minioadmin / minioadmin     │
│ Ganache         │ http://localhost:7545              │
│                 │  Network ID: 5777                  │
└─────────────────┴───────────────────────────────────┘
EOF
echo -e "${NC}"

echo -e "${YELLOW}LANGKAH SELANJUTNYA:${NC}"
echo "  1. Deploy Smart Contract: cd blockchain-simulation && npx hardhat run scripts/deploy.js --network ganache"
echo "  2. Start Backend:         cd backend && npm install && npm start"
echo "  3. Start Dashboard A:     cd dashboard-a && npm install && npm run dev"
echo "  4. Start Dashboard B:     cd dashboard-b && npm install && npm run dev"
echo "  5. Start Dashboard C:     cd dashboard-c && npm install && npm run dev"
echo ""
echo -e "${CYAN}Atau gunakan: ./setup-all.sh untuk setup otomatis semua komponen${NC}"
echo ""
log_success "Phase 1 Infrastructure selesai! 🚀"
