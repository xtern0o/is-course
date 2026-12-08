import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PropsWithChildren } from 'react'
import { ErrorToastStack } from '../../components/feedback/ErrorToastStack'
import { AuthProvider } from '../../features/auth/model/AuthProvider'
import { ThemeProvider } from './ThemeProvider'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 30_000,
    },
  },
})

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          {children}
          <ErrorToastStack />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
