export interface BuildMetadata {
  version: string
  gitSha: string
  buildTime: string
  environment: string
  githubRepo: string
}

export interface PipelineStage {
  id: 'build' | 'test' | 'scan' | 'push' | 'deploy'
  stepNumber: number
  name: string
  category: 'CI' | 'CD'
  tool: string
  summary: string
  gateRule: string
}

export interface ToolComparison {
  id: 'github-actions' | 'gitlab-ci' | 'jenkins'
  name: string
  hosting: string
  configFile: string
  ecosystem: string
  bestFor: string
}

export function formatShortSha(sha: string): string {
  const trimmed = sha.trim()
  if (!trimmed || trimmed === 'local-dev') {
    return 'local-dev'
  }
  return trimmed.slice(0, 7)
}

export function getBuildMetadata(
  env: Record<string, string | undefined> = import.meta.env,
): BuildMetadata {
  return {
    version: env.VITE_APP_VERSION?.trim() || '1.0.0',
    gitSha: formatShortSha(env.VITE_GIT_SHA || 'local-dev'),
    buildTime: env.VITE_BUILD_TIME?.trim() || 'Local Development',
    environment: env.VITE_ENVIRONMENT?.trim() || 'development',
    githubRepo: env.VITE_GITHUB_REPO?.trim() || '',
  }
}

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    id: 'build',
    stepNumber: 1,
    name: 'Build & Lint',
    category: 'CI',
    tool: 'TypeScript + ESLint + Vite',
    summary:
      'Cài đặt dependencies sạch bằng npm ci, kiểm tra chuẩn code ESLint, biên dịch TypeScript và đóng gói static bundle (dist/).',
    gateRule: 'Dừng pipeline ngay nếu có lỗi cú pháp, lỗi type hoặc build thất bại.',
  },
  {
    id: 'test',
    stepNumber: 2,
    name: 'Unit Test',
    category: 'CI',
    tool: 'Vitest + Testing Library',
    summary:
      'Chạy toàn bộ bộ kiểm thử đơn vị cho logic xử lý và giao diện React để phát hiện lỗi hồi quy sớm.',
    gateRule: 'Yêu cầu 100% test case pass mới được phép sang stage bảo mật.',
  },
  {
    id: 'scan',
    stepNumber: 3,
    name: 'Security Scan',
    category: 'CI',
    tool: 'Docker Build + Trivy',
    summary:
      'Đóng gói Docker image multi-stage (Nginx Alpine) và quét lỗ hổng CVE trong OS packages & dependencies bằng Trivy.',
    gateRule: 'Chặn pipeline nếu phát hiện lỗ hổng CRITICAL có bản vá.',
  },
  {
    id: 'push',
    stepNumber: 4,
    name: 'Push Image',
    category: 'CD',
    tool: 'Docker Buildx → Docker Hub',
    summary:
      'Đẩy Docker image đã kiểm định lên Docker Hub với 2 tag: :latest và :sha-<commit> để hỗ trợ rollback.',
    gateRule: 'Chỉ thực thi khi push vào nhánh main và mọi stage CI đều đạt.',
  },
  {
    id: 'deploy',
    stepNumber: 5,
    name: 'Deploy to VM',
    category: 'CD',
    tool: 'SSH + Docker Compose',
    summary:
      'Kết nối SSH tới VM, kéo image mới nhất từ Docker Hub, khởi động lại container và kiểm tra endpoint /healthz.',
    gateRule: 'Xác nhận HTTP 200 tại /healthz sau khi cập nhật container.',
  },
]

export const TOOL_COMPARISONS: ToolComparison[] = [
  {
    id: 'github-actions',
    name: 'GitHub Actions',
    hosting: 'Cloud SaaS tích hợp sẵn trong GitHub (hỗ trợ self-hosted runner)',
    configFile: '.github/workflows/*.yml',
    ecosystem: 'Marketplace hàng nghìn actions có sẵn (Trivy, Docker, SSH...)',
    bestFor: 'Dự án host trên GitHub, cần triển khai nhanh, ít tốn công bảo trì server CI.',
  },
  {
    id: 'gitlab-ci',
    name: 'GitLab CI/CD',
    hosting: 'Tích hợp sẵn trong GitLab (SaaS hoặc Self-hosted GitLab Runner)',
    configFile: '.gitlab-ci.yml',
    ecosystem: 'Tích hợp đồng bộ Git, Container Registry, Environment & Security.',
    bestFor: 'Tổ chức muốn một nền tảng DevSecOps khép kín từ mã nguồn đến triển khai.',
  },
  {
    id: 'jenkins',
    name: 'Jenkins',
    hosting: 'Self-hosted hoàn toàn (Java server + agent nodes)',
    configFile: 'Jenkinsfile (Groovy DSL)',
    ecosystem: 'Hơn 1.800 plugin, tùy biến sâu với hạ tầng on-premise phức tạp.',
    bestFor: 'Doanh nghiệp cần toàn quyền kiểm soát hạ tầng nội bộ và quy trình đặc thù.',
  },
]
