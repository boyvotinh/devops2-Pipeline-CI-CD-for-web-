import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  fetchPipelineSnapshot,
  getStatusBadge,
  type PipelineSnapshot,
} from './utils/githubActions'
import {
  PIPELINE_STAGES,
  TOOL_COMPARISONS,
  formatShortSha,
  getBuildMetadata,
  type PipelineStage,
} from './utils/pipelineInfo'
import './App.css'

type CdMode = 'delivery' | 'deployment'

function App() {
  const buildInfo = getBuildMetadata()
  const [selectedStageId, setSelectedStageId] = useState<PipelineStage['id']>('build')
  const [cdMode, setCdMode] = useState<CdMode>('deployment')

  const [repoInput, setRepoInput] = useState(buildInfo.githubRepo)
  const [activeRepo, setActiveRepo] = useState(buildInfo.githubRepo)
  const [snapshot, setSnapshot] = useState<PipelineSnapshot | null>(null)
  const [loadingRuns, setLoadingRuns] = useState(Boolean(buildInfo.githubRepo))
  const [runsError, setRunsError] = useState<string | null>(null)
  const [autoRefresh, setAutoRefresh] = useState(false)

  const loadPipeline = useCallback(async (repoToFetch: string) => {
    if (!repoToFetch.trim()) {
      return
    }
    setLoadingRuns(true)
    setRunsError(null)
    try {
      const data = await fetchPipelineSnapshot(repoToFetch)
      setSnapshot(data)
      setActiveRepo(data.repo)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Không thể tải dữ liệu GitHub Actions.'
      setRunsError(message)
    } finally {
      setLoadingRuns(false)
    }
  }, [])

  useEffect(() => {
    if (!buildInfo.githubRepo) {
      return
    }
    let cancelled = false
    fetchPipelineSnapshot(buildInfo.githubRepo)
      .then((data) => {
        if (!cancelled) {
          setSnapshot(data)
          setActiveRepo(data.repo)
          setRunsError(null)
        }
      })
      .catch((error) => {
        if (!cancelled) {
          const message =
            error instanceof Error ? error.message : 'Không thể tải dữ liệu GitHub Actions.'
          setRunsError(message)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingRuns(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [buildInfo.githubRepo])

  useEffect(() => {
    if (!autoRefresh || !activeRepo) {
      return
    }
    const timer = window.setInterval(() => {
      void loadPipeline(activeRepo)
    }, 15000)
    return () => window.clearInterval(timer)
  }, [autoRefresh, activeRepo, loadPipeline])

  const handleFetchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void loadPipeline(repoInput)
  }

  const activeStage =
    PIPELINE_STAGES.find((stage) => stage.id === selectedStageId) ?? PIPELINE_STAGES[0]

  return (
    <div className="app-shell">
      <header className="hero-banner">
        <div className="badge-row">
          <span className="pill pill-accent">DevOps CI/CD Demo</span>
          <span className="pill pill-env">Env: {buildInfo.environment}</span>
        </div>
        <h1>Pipeline CI/CD Hoàn Chỉnh cho Ứng Dụng Web(Live Demo)</h1>
        <p className="subtitle">
          Tự động hóa từ lúc <code>git push</code> lên GitHub qua 5 giai đoạn{' '}
          <strong>Build → Test → Scan → Push Image → Deploy VM</strong>.
        </p>

        <section className="meta-grid" aria-label="Thông tin bản dựng hiện tại">
          <div className="meta-card">
            <span className="meta-label">Phiên bản</span>
            <strong className="meta-value" data-testid="meta-version">
              v{buildInfo.version}
            </strong>
          </div>
          <div className="meta-card">
            <span className="meta-label">Commit SHA</span>
            <strong className="meta-value mono" data-testid="meta-sha">
              {buildInfo.gitSha}
            </strong>
          </div>
          <div className="meta-card">
            <span className="meta-label">Thời điểm Build</span>
            <strong className="meta-value" data-testid="meta-build-time">
              {buildInfo.buildTime}
            </strong>
          </div>
          <div className="meta-card">
            <span className="meta-label">Container Runtime</span>
            <strong className="meta-value">Nginx + Docker</strong>
          </div>
        </section>
      </header>

      <main className="main-content">
        <section className="panel" aria-labelledby="live-pipeline-heading">
          <div className="panel-header cd-header">
            <div>
              <h2 id="live-pipeline-heading">Trạng thái Pipeline Trực tiếp (GitHub Actions)</h2>
              <p className="panel-desc">
                Gọi trực tiếp GitHub REST API (áp dụng cho repo Public) để hiển thị các lần
                chạy và từng stage thực tế.
              </p>
            </div>
            {snapshot && (
              <span className="live-updated">Cập nhật lúc {snapshot.fetchedAt}</span>
            )}
          </div>

          <form className="live-form" onSubmit={handleFetchSubmit}>
            <input
              type="text"
              className="live-input"
              aria-label="GitHub repository"
              placeholder="Nhập owner/repo (vd: octocat/devops-cicd-demo)"
              value={repoInput}
              onChange={(event) => setRepoInput(event.target.value)}
            />
            <button type="submit" className="btn-primary" disabled={loadingRuns}>
              {loadingRuns ? 'Đang tải...' : 'Tải trạng thái'}
            </button>
            <label className="auto-refresh-toggle">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(event) => setAutoRefresh(event.target.checked)}
              />
              Tự động làm mới (15s)
            </label>
          </form>

          {runsError && (
            <div className="live-alert is-error" role="alert">
              {runsError}
            </div>
          )}

          {!runsError && !snapshot && !loadingRuns && (
            <p className="live-empty">
              Nhập tên GitHub repository (chế độ Public) và bấm <strong>Tải trạng thái</strong>{' '}
              để xem pipeline chạy thật.
            </p>
          )}

          {snapshot && snapshot.runs.length === 0 && (
            <p className="live-empty">
              Repo <code>{snapshot.repo}</code> chưa có lần chạy GitHub Actions nào.
            </p>
          )}

          {snapshot && snapshot.runs.length > 0 && (
            <div className="live-results">
              <div className="live-jobs-header">
                <div>
                  <strong>Lần chạy mới nhất:</strong> #{snapshot.runs[0].run_number} ·{' '}
                  <code>{formatShortSha(snapshot.runs[0].head_sha)}</code> (
                  {snapshot.runs[0].head_branch || 'main'})
                </div>
                <a
                  href={snapshot.runs[0].html_url}
                  target="_blank"
                  rel="noreferrer"
                  className="live-link"
                >
                  Mở trên GitHub ↗
                </a>
              </div>

              {snapshot.latestJobs.length > 0 && (
                <div className="jobs-grid" aria-label="Chi tiết các stage của lần chạy mới nhất">
                  {snapshot.latestJobs.map((job) => {
                    const badge = getStatusBadge(job.status, job.conclusion)
                    return (
                      <a
                        key={job.id}
                        href={job.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className={`job-card tone-${badge.tone}`}
                      >
                        <span className="job-name">{job.name}</span>
                        <span className={`status-pill tone-${badge.tone}`}>{badge.label}</span>
                      </a>
                    )
                  })}
                </div>
              )}

              <div className="table-wrap">
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th>Run</th>
                      <th>Tiêu đề / Commit</th>
                      <th>Nhánh</th>
                      <th>Trạng thái</th>
                      <th>Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.runs.map((run) => {
                      const badge = getStatusBadge(run.status, run.conclusion)
                      return (
                        <tr key={run.id}>
                          <td>
                            <strong>#{run.run_number}</strong>
                          </td>
                          <td>{run.display_title || run.name || 'CI/CD Pipeline'}</td>
                          <td>
                            <code>{run.head_branch || '-'}</code>
                          </td>
                          <td>
                            <span className={`status-pill tone-${badge.tone}`}>
                              {badge.label}
                            </span>
                          </td>
                          <td>
                            <a
                              href={run.html_url}
                              target="_blank"
                              rel="noreferrer"
                              className="live-link"
                            >
                              Xem log ↗
                            </a>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="pipeline-heading">
          <div className="panel-header">
            <div>
              <h2 id="pipeline-heading">1. Kiến trúc 5 Stage của Pipeline</h2>
              <p className="panel-desc">
                Chọn từng stage bên dưới để xem công cụ sử dụng và điều kiện Quality Gate.
              </p>
            </div>
          </div>

          <div className="stages-track" role="tablist" aria-label="Các stage trong pipeline">
            {PIPELINE_STAGES.map((stage, index) => {
              const isActive = stage.id === activeStage.id
              return (
                <div className="stage-node-wrapper" key={stage.id}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`stage-node ${isActive ? 'is-active' : ''}`}
                    onClick={() => setSelectedStageId(stage.id)}
                  >
                    <span className={`stage-tag ${stage.category === 'CI' ? 'tag-ci' : 'tag-cd'}`}>
                      {stage.category}
                    </span>
                    <span className="stage-step">Stage {stage.stepNumber}</span>
                    <strong className="stage-name">{stage.name}</strong>
                    <span className="stage-tool">{stage.tool}</span>
                  </button>
                  {index < PIPELINE_STAGES.length - 1 && (
                    <span className="stage-arrow" aria-hidden="true">
                      →
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          <article className="stage-detail" role="tabpanel" aria-label={activeStage.name}>
            <div className="stage-detail-top">
              <span className="detail-badge">
                Stage {activeStage.stepNumber} · {activeStage.category}
              </span>
              <h3>{activeStage.name}</h3>
            </div>
            <p className="detail-summary">{activeStage.summary}</p>
            <div className="detail-meta">
              <div>
                <span className="detail-label">Công cụ:</span>{' '}
                <code>{activeStage.tool}</code>
              </div>
              <div>
                <span className="detail-label">Quality Gate:</span> {activeStage.gateRule}
              </div>
            </div>
          </article>
        </section>

        <section className="panel" aria-labelledby="cd-heading">
          <div className="panel-header cd-header">
            <div>
              <h2 id="cd-heading">2. Continuous Delivery vs Continuous Deployment</h2>
              <p className="panel-desc">
                Chuyển đổi giữa hai mô hình CD để thấy khác biệt ở bước Deploy lên Production.
              </p>
            </div>
            <div className="segmented" role="group" aria-label="Chọn mô hình CD">
              <button
                type="button"
                className={cdMode === 'delivery' ? 'is-selected' : ''}
                onClick={() => setCdMode('delivery')}
              >
                Continuous Delivery
              </button>
              <button
                type="button"
                className={cdMode === 'deployment' ? 'is-selected' : ''}
                onClick={() => setCdMode('deployment')}
              >
                Continuous Deployment
              </button>
            </div>
          </div>

          {cdMode === 'delivery' ? (
            <div className="cd-box">
              <strong>Continuous Delivery (Chuyển giao liên tục):</strong>
              <p>
                Mọi thay đổi đều tự động chạy qua Build → Test → Scan → Push Image lên
                Docker Hub. Tuy nhiên, bước Deploy lên Production cần{' '}
                <em>phê duyệt thủ công (Manual Approval)</em> từ DevOps/Tech Lead trước khi phát
                hành.
              </p>
            </div>
          ) : (
            <div className="cd-box is-auto">
              <strong>Continuous Deployment (Triển khai liên tục — Mô hình của Demo này):</strong>
              <p>
                Khi tất cả các stage CI & Security Scan đều đạt trên nhánh <code>main</code>,
                pipeline tự động đẩy image lên Docker Hub và SSH vào VM để cập nhật container
                ngay lập tức mà không cần thao tác tay.
              </p>
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="compare-heading">
          <h2 id="compare-heading">3. So sánh GitHub Actions, GitLab CI và Jenkins</h2>
          <div className="table-wrap">
            <table className="compare-table">
              <thead>
                <tr>
                  <th>Công cụ</th>
                  <th>Mô hình vận hành</th>
                  <th>File cấu hình</th>
                  <th>Hệ sinh thái</th>
                  <th>Phù hợp khi nào?</th>
                </tr>
              </thead>
              <tbody>
                {TOOL_COMPARISONS.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                    </td>
                    <td>{item.hosting}</td>
                    <td>
                      <code>{item.configFile}</code>
                    </td>
                    <td>{item.ecosystem}</td>
                    <td>{item.bestFor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="footer">
        <span>
          Health endpoint: <code>/healthz</code> · Docker Hub + GitHub Actions + VM Deploy
        </span>
      </footer>
    </div>
  )
}

export default App
