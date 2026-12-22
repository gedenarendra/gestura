# Gestura Touchless Smart Concierge

Sistem panel dinding pramutamu cerdas multimoda (**Sentuh, Gestur ToF/MediaPipe, dan Perintah Suara Lokal**) dengan **Privasi Fisik Tiga Lapis** untuk hotel dan vila di Bali, disusun sesuai laporan **Template-Laporan-Diginov**.

## Struktur Repositori

| Folder | Peran | Teknologi | Port |
| --- | --- | --- | --- |
| `gestura-fe/` | Panel Kiosk Tamu 7" (`1024×600`) | React 19, Vite, Tailwind CSS, WebSocket, WebRTC | `5000` |
| `gestura-be/` | Backend API, 8 Tabel Database & WebSocket/WebRTC Hub | Node.js, Express, Prisma ORM, PostgreSQL, `ws` | `4000` |
| `gestura-staff/` | Dasbor Staf Hotel (Dapur/Bar, Resepsionis, Manajer) & Konsol Teknisi | React 19, Vite, Tailwind CSS, RBAC | `5173` |
| `gestura-edge/` | Layanan Edge AI Lokal (MediaPipe, Vosk, Kontrol GPIO/IR, Simulasi) | Python 3, WebSockets, OpenCV/MediaPipe | `8765` |

## Cara Menjalankan Semua Layanan dengan Docker Compose (Disarankan)

Cukup jalankan satu perintah dari root proyek:

```bash
docker compose up --build
```

Docker Compose akan otomatis:
1. Menjalankan **PostgreSQL** (`5432`) hingga sehat (*healthy*).
2. Menjalankan **gestura-be** (`4000`), melakukan `prisma db push` & `seed` data awal otomatis.
3. Menjalankan **gestura-fe** (`5000`) & **gestura-staff** (`5173`) dalam mode development (*hot-reload*).
4. Jika ingin menjalankan simulator `gestura-edge` (*headless-safe*) di dalam Docker, gunakan `docker compose --profile sim up --build`. Untuk demo webcam & mikrofon lokal (Vosk/MediaPipe), jalankan `gestura-edge` langsung di host sesuai panduan di bawah.

### Akses Aplikasi
- **Panel Kamar Tamu**: `http://localhost:5000`
- **Dasbor Staf & Konsol Teknisi**: `http://localhost:5173`
  * Akun demo (password `gestura123`): `dapur`, `resepsionis`, `manajer`, `teknisi`
- **Backend API & Health Check**: `http://localhost:4000/health`

## Menjalankan Tanpa Docker (Opsional)

Jika ingin menjalankan `gestura-edge` langsung di laptop dengan akses webcam/mikrofon fisik:
```bash
cd gestura-edge
cp .env.example .env
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python3 main.py
```
