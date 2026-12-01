import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
})

describe('App CI/CD Demo', () => {
  it('renders the main pipeline title and default metadata', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: /Pipeline CI\/CD Hoàn Chỉnh/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('meta-version')).toHaveTextContent('v1.0.0')
    expect(screen.getByTestId('meta-sha')).toHaveTextContent('local-dev')
  })

  it('switches stage details when clicking another pipeline stage', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('tab', { name: /Security Scan/i }))
    expect(screen.getByRole('tabpanel', { name: /Security Scan/i })).toHaveTextContent(
      /Trivy/i,
    )

    await user.click(screen.getByRole('tab', { name: /Deploy to VM/i }))
    expect(screen.getByRole('tabpanel', { name: /Deploy to VM/i })).toHaveTextContent(
      /Docker Compose/i,
    )
  })

  it('toggles between Continuous Delivery and Continuous Deployment explanations', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Continuous Delivery' }))
    expect(screen.getByText(/phê duyệt thủ công/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Continuous Deployment' }))
    expect(screen.getByText(/tự động đẩy image lên Docker Hub/i)).toBeInTheDocument()
  })
})
