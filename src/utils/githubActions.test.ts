import { describe, expect, it, vi } from 'vitest'
import {
  fetchPipelineSnapshot,
  getStatusBadge,
  parseRepoSlug,
} from './githubActions'

describe('githubActions helpers', () => {
  it('parses owner/repo from slug or full GitHub URL', () => {
    expect(parseRepoSlug('octocat/devops-cicd-demo')).toBe('octocat/devops-cicd-demo')
    expect(parseRepoSlug('https://github.com/octocat/devops-cicd-demo.git')).toBe(
      'octocat/devops-cicd-demo',
    )
    expect(parseRepoSlug('invalid-slug')).toBeNull()
    expect(parseRepoSlug('')).toBeNull()
  })

  it('maps GitHub status and conclusion to readable Vietnamese labels', () => {
    expect(getStatusBadge('in_progress', null)).toEqual({
      label: 'Đang chạy',
      tone: 'running',
    })
    expect(getStatusBadge('completed', 'success')).toEqual({
      label: 'Thành công',
      tone: 'success',
    })
    expect(getStatusBadge('completed', 'failure')).toEqual({
      label: 'Thất bại',
      tone: 'failure',
    })
    expect(getStatusBadge('queued', null)).toEqual({
      label: 'Đang chờ',
      tone: 'pending',
    })
  })

  it('fetches workflow runs and jobs for latest run', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            workflow_runs: [
              {
                id: 101,
                run_number: 12,
                name: 'CI/CD Pipeline',
                head_branch: 'main',
                head_sha: 'abcdef123456',
                status: 'completed',
                conclusion: 'success',
                html_url: 'https://github.com/octocat/demo/actions/runs/101',
                created_at: '2026-12-09T10:00:00Z',
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            jobs: [
              {
                id: 201,
                name: '1. Build & Lint',
                status: 'completed',
                conclusion: 'success',
                html_url: 'https://github.com/octocat/demo/actions/runs/101/job/201',
                started_at: '2026-12-09T10:00:05Z',
                completed_at: '2026-12-09T10:00:35Z',
              },
            ],
          }),
          { status: 200 },
        ),
      )

    const result = await fetchPipelineSnapshot('octocat/demo', mockFetch)
    expect(result.repo).toBe('octocat/demo')
    expect(result.runs).toHaveLength(1)
    expect(result.latestJobs).toHaveLength(1)
    expect(result.latestJobs[0].name).toBe('1. Build & Lint')
  })

  it('throws clear error when repo is not found or private', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('{}', { status: 404 }))

    await expect(
      fetchPipelineSnapshot('octocat/private-repo', mockFetch),
    ).rejects.toThrow(/Private/i)
  })
})
