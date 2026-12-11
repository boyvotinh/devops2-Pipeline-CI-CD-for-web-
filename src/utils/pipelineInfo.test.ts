import { describe, expect, it } from 'vitest'
import {
  PIPELINE_STAGES,
  TOOL_COMPARISONS,
  formatShortSha,
  getBuildMetadata,
} from './pipelineInfo'

describe('pipelineInfo utilities', () => {
  it('formats git commit SHA to 7 characters or keeps local-dev', () => {
    expect(formatShortSha('a1b2c3d4e5f67890')).toBe('a1b2c3d')
    expect(formatShortSha('  local-dev  ')).toBe('local-dev')
    expect(formatShortSha('')).toBe('local-dev')
  })

  it('reads build metadata from environment with sensible defaults', () => {
    const fallback = getBuildMetadata({})
    expect(fallback).toEqual({
      version: '1.0.0',
      gitSha: 'local-dev',
      buildTime: 'Local Development',
      environment: 'development',
      githubRepo: '',
    })

    const custom = getBuildMetadata({
      VITE_APP_VERSION: '2.1.0',
      VITE_GIT_SHA: '9f8e7d6c5b4a',
      VITE_BUILD_TIME: '2026-12-01T10:00:00Z',
      VITE_ENVIRONMENT: 'production',
      VITE_GITHUB_REPO: 'demo-user/devops-cicd-demo',
    })
    expect(custom).toEqual({
      version: '2.1.0',
      gitSha: '9f8e7d6',
      buildTime: '2026-12-01T10:00:00Z',
      environment: 'production',
      githubRepo: 'demo-user/devops-cicd-demo',
    })
  })

  it('defines all 5 CI/CD pipeline stages in order', () => {
    expect(PIPELINE_STAGES.map((stage) => stage.id)).toEqual([
      'build',
      'test',
      'scan',
      'push',
      'deploy',
    ])
  })

  it('includes GitHub Actions, GitLab CI, and Jenkins comparisons', () => {
    expect(TOOL_COMPARISONS.map((tool) => tool.name)).toEqual([
      'GitHub Actions',
      'GitLab CI/CD',
      'Jenkins',
    ])
  })
})
