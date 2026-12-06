# Panduan Setup Deploy Produksi — `vr-geonusa-frontend`

Dokumen ini berisi langkah setup **satu kali** di VPS dan GitHub agar setiap push ke branch `main` otomatis membangun static SPA (`dist/`), mengemasnya ke image Nginx non-root (`ghcr.io`), lalu deploy ke VPS dengan verifikasi healthcheck `/health`.

---

## Ringkasan Arsitektur Produksi

| Service | Image | Port (Host `127.0.0.1`) | Healthcheck | Volume |
| :--- | :--- | :--- | :--- | :--- |
| `frontend` (React + Vite + Nginx unprivileged) | `ghcr.io/<owner>/vr-geonusa-frontend:${TAG:-latest}` | `8080` | `GET /health` (`{"status":"ok"}`) | `frontend_nginx_cache` (`/var/cache/nginx`) |

---

## Langkah Setup Satu Kali

### 1. Siapkan Direktori Deploy di VPS

Jika Docker & user `deploy` sudah dibuat saat setup backend, cukup buat direktori frontend:

```bash
sudo mkdir -p /opt/vr-geonusa/frontend
sudo chown -R deploy:deploy /opt/vr-geonusa/frontend
```

Buat file `.env` dari `.env.prod.example`:

```bash
cd /opt/vr-geonusa/frontend
cat <<'EOF' > .env
COMPOSE_PROJECT_NAME=vr-geonusa-frontend
REGISTRY=ghcr.io
IMAGE_OWNER=demuth666
TAG=latest
FRONTEND_HOST_PORT=8080
EOF
chmod 600 .env
```

### 2. Konfigurasi GitHub Secrets & Variables

Buka repositori `vr-geonusa-frontend` di GitHub -> **Settings -> Secrets and variables -> Actions**:

#### Tab **Secrets** (Repository secrets)
| Nama Secret | Contoh Nilai | Keterangan |
| :--- | :--- | :--- |
| `VPS_HOST` | `203.0.113.10` | IP publik atau domain SSH VPS |
| `VPS_PORT` | `22` | Port SSH VPS (opsional, default `22`) |
| `VPS_USER` | `deploy` | User SSH di VPS (anggota grup `docker`) |
| `VPS_SSH_KEY` | `-----BEGIN OPENSSH PRIVATE KEY-----...` | Private key SSH khusus deploy (boleh sama atau terpisah dari backend) |
| `VPS_APP_DIR` | `/opt/vr-geonusa/frontend` | Direktori tujuan file compose & `.env` di VPS |

#### Tab **Variables** (Repository variables — nilai build-time Vite non-secret)
| Nama Variable | Contoh Nilai | Keterangan |
| :--- | :--- | :--- |
| `VITE_API_MODE` | `real` | Mode API produksi (default `real`) |
| `VITE_API_BASE_URL` | `https://admin.example.com` atau kosong | Kosongkan jika reverse proxy mengarahkan `/api/v1` pada domain yang sama |

### 3. Login GHCR di VPS (Opsional, untuk Rollback Manual jika Package Private)

```bash
echo "<GHCR_READ_PACKAGES_PAT>" | docker login ghcr.io -u demuth666 --password-stdin
```

### 4. Reverse Proxy di VPS (Contoh Nginx)

Arahkan domain utama siswa (mis. `vr-geonusa.my.id`) ke `127.0.0.1:8080`, dan opsional proxy `/api/v1` serta `/media/` ke backend/MinIO bila menggunakan satu domain:

```nginx
server {
    listen 443 ssl http2;
    server_name vr-geonusa.example.com;

    location /api/v1/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## Cara Menguji Deploy Pertama Kali

1. Push commit ke branch `main` (atau jalankan manual dari **Actions -> Build & Deploy Frontend -> Run workflow**).
2. Di VPS, cek status container dan endpoint `/health`:
   ```bash
   cd /opt/vr-geonusa/frontend
   docker compose ps
   curl -i http://127.0.0.1:8080/health
   ```

---

## Cara Rollback

```bash
cd /opt/vr-geonusa/frontend

# Lihat riwayat tag yang pernah di-deploy
./rollback.sh --list

# Rollback ke commit SHA sebelumnya
./rollback.sh <commit-sha-sebelumnya>
```
