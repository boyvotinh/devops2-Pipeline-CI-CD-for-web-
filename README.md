# DevOps CI/CD Demo — Web App Pipeline (GitHub Actions + Docker Hub + VM)

Dự án minh họa một **pipeline CI/CD hoàn chỉnh** cho ứng dụng web React + TypeScript + Vite theo 5 giai đoạn:

`Build & Lint` → `Unit Test` → `Security Scan (Trivy)` → `Push Image (Docker Hub)` → `Deploy to VM (SSH + Docker Compose)`

---

## 1. Cấu trúc dự án

```text
devops-cicd-demo/
├── .github/workflows/ci-cd.yml   # Pipeline 5 stage trên GitHub Actions
├── src/
│   ├── App.tsx                   # Giao diện dashboard hiển thị version, commit SHA, pipeline stages
│   ├── App.test.tsx              # Unit test component bằng Vitest + Testing Library
│   └── utils/
│       ├── pipelineInfo.ts       # Đọc metadata build & dữ liệu so sánh CI/CD
│       └── pipelineInfo.test.ts  # Unit test logic
├── Dockerfile                    # Multi-stage build (Node 22 Alpine -> Nginx 1.27 Alpine)
├── nginx.conf                    # Cấu hình Nginx SPA + endpoint /healthz
├── docker-compose.yml            # Cấu hình chạy container trên VM
└── vitest.config.ts              # Cấu hình Vitest
```

---

## 2. Chạy và kiểm thử tại máy local

```bash
npm install
npm run lint     # Kiểm tra ESLint
npm test         # Chạy unit test (Vitest)
npm run build    # Kiểm tra TypeScript & build thư mục dist/
npm run dev      # Chạy dev server tại http://localhost:5173
```

---

## 3. Chuẩn bị trước khi chạy Demo trên GitHub

### Bước 1: Tạo Docker Hub Access Token
1. Đăng nhập [Docker Hub](https://hub.docker.com/) → **Account Settings** → **Personal access tokens**.
2. Tạo token mới với quyền **Read, Write, Delete** và lưu lại giá trị token.

### Bước 2: Chuẩn bị VM (Ubuntu/Debian)
Trên máy ảo VM (VPS/EC2/Local VM có SSH truy cập được từ Internet):
1. Cài Docker & Docker Compose plugin:
   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER
   newgrp docker
   docker compose version
   ```
2. Mở cổng **80** (HTTP) và **22** (SSH) trong firewall/Security Group (`sudo ufw allow 22,80/tcp`).
3. Tạo cặp SSH key (hoặc dùng key sẵn có) và đảm bảo public key nằm trong `~/.ssh/authorized_keys` của user trên VM.

### Bước 3: Khai báo GitHub Repository Secrets
Vào repo trên GitHub → **Settings** → **Secrets and variables** → **Actions** → **New repository secret** và thêm:

| Tên Secret | Giá trị |
| --- | --- |
| `DOCKERHUB_USERNAME` | Tên tài khoản Docker Hub của bạn |
| `DOCKERHUB_TOKEN` | Personal Access Token vừa tạo ở Bước 1 |
| `VM_HOST` | IP public hoặc domain của VM |
| `VM_USER` | Tên user SSH trên VM (ví dụ: `ubuntu` hoặc `root`) |
| `VM_SSH_KEY` | Nội dung Private Key SSH (bắt đầu bằng `-----BEGIN ... PRIVATE KEY-----`) |
| `VM_PORT` *(tuỳ chọn)* | Cổng SSH nếu khác `22` |

---

## 4. Kịch bản Demo khi bảo vệ bài tập lớn

1. Đẩy code lên nhánh `main`:
   ```bash
   git init
   git add .
   git commit -m "feat: initial CI/CD pipeline demo"
   git branch -M main
   git remote add origin <URL_GITHUB_REPO_CUA_BAN>
   git push -u origin main
   ```
2. Mở tab **Actions** trên GitHub để quan sát sơ đồ 5 stage chạy tuần tự:
   - **1. Build & Lint**: `npm ci`, `npm run lint`, `npm run build`
   - **2. Unit Test**: `npm test` (7 test cases)
   - **3. Security Scan (Trivy)**: Build Docker image và quét lỗ hổng CVE (`CRITICAL`)
   - **4. Push Image to Docker Hub**: Đẩy image lên Docker Hub với tag `:latest` và `:sha-<commit>`
   - **5. Deploy to VM**: SSH vào VM, kéo image mới bằng `docker compose pull`, khởi động lại container và gọi `http://127.0.0.1/healthz` kiểm tra `{"status":"ok"}`.
3. Truy cập `http://<VM_HOST>` trên trình duyệt để xem ứng dụng web đang chạy cùng **Phiên bản** (`v1.0.<run_number>`) và **Commit SHA** mới nhất.
4. Sửa một dòng chữ trên giao diện (ví dụ trong `src/App.tsx`), `git commit` và `git push` lại → mở trình duyệt F5 sau khi pipeline xong để chứng minh **Continuous Deployment** tự động cập nhật phiên bản mới.
