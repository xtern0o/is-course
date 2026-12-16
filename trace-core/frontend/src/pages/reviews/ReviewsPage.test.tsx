// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { reviewKeys } from '../../entities/review/api/useSubmissionReviews'
import { ReviewsPage } from './ReviewsPage'

vi.mock('../../entities/user/api/useCurrentUser', () => ({
  useCurrentUser: () => ({ data: { id: 'manager' } }),
}))
vi.mock('../../entities/review/api/review-api', () => ({}))
vi.mock('../../entities/submission/api/submission-api', () => ({
  getSubmission: async (id: string) => ({ id, content: id, attachments: [] }),
}))

function queue(...ids: string[]) {
  const content = ids.map((id) => ({
    id,
    taskTitle: id,
    assignmentId: 'assignment',
    submittedAt: '2026-12-01T12:00:00Z',
    submittedBy: { id: 'author', displayName: 'Илья Котов' },
    attemptNumber: 1,
    projectName: 'ИС',
    teamName: 'Вектор',
  }))
  return { pages: [{ content, last: true }], pageParams: [0] }
}

afterEach(() => vi.unstubAllGlobals())

it.each(['/reviews', '/reviews?submission=first'])(
  'привязывает черновик решения к попытке при обновлении очереди %s',
  async (url) => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity } },
    })
    client.setQueryData(reviewKeys.pending(), queue('first', 'second'))
    const view = render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[url]}>
          <ReviewsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    fireEvent.change(await screen.findByRole('textbox'), {
      target: { value: 'Исправьте схему' },
    })
    expect(
      screen
        .getByRole('link', { name: 'Открыть задание и обсуждение' })
        .getAttribute('href'),
    ).toBe('/assignments/assignment?submission=first')
    client.setQueryData(reviewKeys.pending(), queue('second'))
    await screen.findByText('Выберите работу из очереди')
    expect(screen.queryByRole('textbox')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /second/ }))
    expect(
      (await screen.findByRole<HTMLTextAreaElement>('textbox')).value,
    ).toBe('')
    view.unmount()
    client.clear()
  },
)
