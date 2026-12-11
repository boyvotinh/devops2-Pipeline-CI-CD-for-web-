# DevOps CI/CD Demo — Web App Pipeline (GitHub Actions / GitLab CI / Jenkins + Docker Hub + VM / K8S)

Dự án minh họa một **pipeline CI/CD hoàn chỉnh** cho ứng dụng web React + TypeScript + Vite theo 5 giai đoạn:

`Build & Lint` → `Unit Test` → `Security Scan (Trivy)` → `Push Image (Docker Hub)` → `Deploy (VM Docker Compose / Kubernetes)`

---

## 1. Cấu trúc dự án

```text
devops-cicd-demo/
├── .github/workflows/ci-cd.yml   # Pipeline 5 stage trên GitHub Actions (chạy thực tế)
├── .gitlab-ci.yml                # Pipeline 5 stage tương đương cho GitLab CI/CD
├── Jenkinsfile                   # Declarative Pipeline 5 stage cho Jenkins
├── k8s/
│   ├── 00-namespace.yaml         # Namespace devops-demo
│   ├── 01-deployment.yaml        # Deployment (2 replicas, RollingUpdate, /healthz probes)
│   ├── 02-service.yaml           # Service NodePort (port 80 -> nodePort 30080)
│   └── 03-ingress.yaml           # Ingress (Nginx Ingress Controller)
├── src/
│   ├── App.tsx                   # Dashboard hiển thị version, commit SHA, pipeline stages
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

### Bước 2A: Nếu Deploy lên VM (Ubuntu/Debian + Docker Compose)
Trên máy ảo VM (VPS/EC2/Local VM có SSH truy cập được từ Internet):
1. Cài Docker & Docker Compose plugin:
   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER
   newgrp docker
   docker compose version
   ```
2. Mở cổng **80** (HTTP) và **22** (SSH) trong firewall/Security Group (`sudo ufw allow 22,80/tcp`).
3. Đảm bảo public key nằm trong `~/.ssh/authorized_keys` của user trên VM.

### Bước 2B: Nếu Deploy lên Kubernetes (k3s trên VM / Cloud K8S)
Nếu muốn demo deploy lên Kubernetes (cách nhanh nhất trên 1 VM Ubuntu là cài `k3s`): 
```bash
curl -sfL https://get.k3s.io | sh -
sudo cat /etc/rancher/k3s/k3s.yaml
```
- Copy nội dung file kubeconfig (nhớ đổi `127.0.0.1` thành IP public của VM và mở cổng `6443`, `30080` trên firewall/Security Group).
- Khi chạy xong, ứng dụng truy cập được qua `http://<VM_IP>:30080`.

### Bước 3: Khai báo GitHub Secrets & Variables
Vào repo trên GitHub → **Settings** → **Secrets and variables** → **Actions**:

#### Secrets bắt buộc (cho Registry)
| Tên Secret | Giá trị |
| --- | --- |
| `DOCKERHUB_USERNAME` | Tên tài khoản Docker Hub của bạn |
| `DOCKERHUB_TOKEN` | Personal Access Token vừa tạo ở Bước 1 |

#### Secrets cho VM (nếu deploy VM)
| Tên Secret | Giá trị |
| --- | --- |
| `VM_HOST` | IP public hoặc domain của VM |
| `VM_USER` | Tên user SSH trên VM (ví dụ: `ubuntu` hoặc `root`) |
| `VM_SSH_KEY` | Nội dung Private Key SSH (`-----BEGIN ... PRIVATE KEY-----`) |
| `VM_PORT` *(tuỳ chọn)* | Cổng SSH nếu khác `22` |

#### Secrets & Variables cho Kubernetes (nếu deploy K8S)
| Loại | Tên | Giá trị |
| --- | --- | --- |
| Secret | `KUBECONFIG` | Toàn bộ nội dung YAML của file kubeconfig truy cập được cluster |
| Variable *(tuỳ chọn)* | `DEPLOY_TARGET` | `vm` (mặc định nếu bỏ trống), `k8s`, hoặc `both` |

> Bạn cũng có thể chọn trực tiếp `vm`, `k8s`, hoặc `both` khi bấm **Run workflow** (`workflow_dispatch`) trong tab **Actions**.

---

## 4. Kịch bản Demo khi bảo vệ bài tập lớn

1. Đẩy code lên nhánh `main`:
   ```bash
   git add .
   git commit -m "feat: add k8s manifests, gitlab ci, and jenkinsfile"
   git push -u origin main
   ```
2. Mở tab **Actions** trên GitHub để quan sát sơ đồ 5 stage chạy tuần tự:
   - **1. Build & Lint**: `npm ci`, `npm run lint`, `npm run build`
   - **2. Unit Test**: `npm test` (7 test cases)
   - **3. Security Scan (Trivy)**: Build Docker image và quét lỗ hổng CVE (`CRITICAL`)
   - **4. Push Image to Docker Hub**: Đẩy image lên Docker Hub với tag `:latest` và `:sha-<commit>`
   - **5a. Deploy to VM** và/hoặc **5b. Deploy to K8S**: Cập nhật container/pod và kiểm tra `/healthz`.
3. Truy cập `http://<VM_HOST>` (VM Docker Compose) hoặc `http://<NODE_IP>:30080` (Kubernetes NodePort) để xem **Phiên bản** (`v1.0.<run_number>`) và **Commit SHA** mới nhất.
4. Sửa một dòng chữ trên giao diện (ví dụ trong `src/App.tsx`), `git commit` và `git push` lại → F5 trình duyệt sau khi pipeline xong để chứng minh **Continuous Deployment**.
5. Khi thuyết trình phần **So sánh GitHub Actions, GitLab CI và Jenkins**, có thể mở trực tiếp 3 file cấu hình trong repo để đối chiếu cú pháp:
   - [.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml)
   - [.gitlab-ci.yml](.gitlab-ci.yml)
   - [Jenkinsfile](Jenkinsfile)
