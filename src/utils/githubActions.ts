export type RunTone = 'success' | 'failure' | 'running' | 'pending' | 'neutral'

export interface WorkflowRun {
  id: number
  run_number: number
  name: string | null
  head_branch: string | null
  head_sha: string
  status: string | null
  conclusion: string | null
  html_url: string
  created_at: string
  display_title?: string
}

export interface WorkflowJob {
  id: number
  name: string
  status: string
  conclusion: string | null
  html_url: string
  started_at: string | null
  completed_at: string | null
}

export interface PipelineSnapshot {
  repo: string
  runs: WorkflowRun[]
  latestJobs: WorkflowJob[]
  fetchedAt: string
}

export function parseRepoSlug(rawInput: string): string | null {
  const trimmed = rawInput.trim()
  if (!trimmed) {
    return null
  }

  const withoutProtocol = trimmed
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '')

  const parts = withoutProtocol.split('/').filter(Boolean)
  if (parts.length !== 2) {
    return null
  }

  const [owner, repo] = parts
  const validSegment = /^[a-zA-Z0-9._-]+$/
  if (!validSegment.test(owner) || !validSegment.test(repo)) {
    return null
  }

  return `${owner}/${repo}`
}

export function getStatusBadge(
  status: string | null,
  conclusion: string | null,
): { label: string; tone: RunTone } {
  if (status === 'in_progress') {
    return { label: 'Đang chạy', tone: 'running' }
  }
  if (status === 'queued' || status === 'waiting' || status === 'pending') {
    return { label: 'Đang chờ', tone: 'pending' }
  }
  if (status === 'completed') {
    switch (conclusion) {
      case 'success':
        return { label: 'Thành công', tone: 'success' }
      case 'failure':
      case 'timed_out':
        return { label: 'Thất bại', tone: 'failure' }
      case 'cancelled':
        return { label: 'Đã hủy', tone: 'neutral' }
      case 'skipped':
        return { label: 'Bỏ qua', tone: 'neutral' }
      default:
        return { label: conclusion || 'Hoàn tất', tone: 'neutral' }
    }
  }
  return { label: status || 'Không rõ', tone: 'neutral' }
}

export async function fetchPipelineSnapshot(
  repoInput: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PipelineSnapshot> {
  const repo = parseRepoSlug(repoInput)
  if (!repo) {
    throw new Error('Tên repo không hợp lệ. Hãy nhập dạng owner/repo (vd: user/devops-cicd-demo).')
  }

  const headers = {
    Accept: 'application/vnd.github+json',
  }

  const runsRes = await fetchImpl(
    `https://api.github.com/repos/${repo}/actions/runs?per_page=5`,
    { headers },
  )

  if (runsRes.status === 404) {
    throw new Error(
      `Không tìm thấy repo "${repo}" hoặc repo đang ở chế độ Private.`,
    )
  }
  if (runsRes.status === 403) {
    throw new Error(
      'GitHub API đã chạm giới hạn truy cập (60 req/giờ cho IP công cộng). Hãy thử lại sau ít phút.',
    )
  }
  if (!runsRes.ok) {
    throw new Error(`Không thể tải dữ liệu GitHub Actions (HTTP ${runsRes.status}).`)
  }

  const runsPayload = (await runsRes.json()) as { workflow_runs?: WorkflowRun[] }
  const runs = runsPayload.workflow_runs ?? []

  let latestJobs: WorkflowJob[] = []
  if (runs.length > 0) {
    const jobsRes = await fetchImpl(
      `https://api.github.com/repos/${repo}/actions/runs/${runs[0].id}/jobs`,
      { headers },
    )
    if (jobsRes.ok) {
      const jobsPayload = (await jobsRes.json()) as { jobs?: WorkflowJob[] }
      latestJobs = jobsPayload.jobs ?? []
    }
  }

  return {
    repo,
    runs,
    latestJobs,
    fetchedAt: new Date().toLocaleTimeString('vi-VN'),
  }
}
