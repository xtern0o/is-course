import { useQueryClient } from '@tanstack/react-query'
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { announcementKeys } from '../../entities/announcement/api/useTeamAnnouncements'
import { assignmentKeys } from '../../entities/assignment/api/useTeamAssignments'
import { discussionKeys } from '../../entities/discussion/api/useDiscussionMessages'
import { projectKeys } from '../../entities/project/api/useProjectCatalog'
import { reviewKeys } from '../../entities/review/api/useSubmissionReviews'
import { submissionKeys } from '../../entities/submission/api/useSubmissionHistory'
import { teamApplicationKeys } from '../../entities/team-application/api/useCurrentUserApplications'
import { teamKeys } from '../../entities/team/api/useProjectTeams'
import { subscribeRealtime } from '../../shared/realtime/api/realtime-api'
import type { RealtimeEvent } from '../../shared/realtime/model/realtime-event'
import { publishRealtimeEvent } from '../../shared/realtime/model/realtime-store'
import { useAuth } from '../auth/model/useAuth'

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function RealtimeSync() {
  const { pathname } = useLocation()
  const { status } = useAuth()
  const queryClient = useQueryClient()
  const authenticated = status === 'authenticated'
  const contextPath = getContextSubscriptionPath(pathname)

  const handleEvent = useCallback(
    (event: RealtimeEvent) => {
      publishRealtimeEvent(event)
      invalidateEventQueries(queryClient, event)
    },
    [queryClient],
  )

  useRealtimeSubscription('/api/events/me', authenticated, handleEvent)
  useRealtimeSubscription(contextPath, authenticated, handleEvent)

  return null
}

function useRealtimeSubscription(
  path: string | null,
  enabled: boolean,
  onEvent: (event: RealtimeEvent) => void,
) {
  useEffect(() => {
    if (!enabled || !path) return

    const controller = new AbortController()
    void subscribeRealtime(path, controller.signal, onEvent).catch(() => {
      // Контекст мог стать недоступен; следующая страница создаст новую подписку
    })

    return () => controller.abort()
  }, [enabled, onEvent, path])
}

function getContextSubscriptionPath(pathname: string) {
  const segments = pathname.split('/').filter(Boolean)

  if (segments[0] === 'assignments' && isUuid(segments[1])) {
    return `/api/events/assignments/${segments[1]}`
  }

  if (segments[0] === 'projects' && isUuid(segments[1])) {
    return `/api/events/projects/${segments[1]}`
  }

  return null
}

function isUuid(value: string | undefined): value is string {
  return Boolean(value && UUID_PATTERN.test(value))
}

function invalidateEventQueries(
  queryClient: QueryClient,
  event: RealtimeEvent,
) {
  const invalidate = (queryKey: QueryKey) => {
    void queryClient.invalidateQueries({ queryKey }, { cancelRefetch: false })
  }

  switch (event.type) {
    case 'ASSIGNMENT_CHANGED':
      invalidate(assignmentKeys.all)
      break

    case 'DISCUSSION_CHANGED':
      invalidate(discussionKeys.assignment(getAssignmentId(event)))
      break

    case 'SUBMISSIONS_CHANGED':
      invalidate(submissionKeys.history(getAssignmentId(event)))
      invalidate(assignmentKeys.all)
      invalidate(reviewKeys.pending())
      break

    case 'REVIEW_CHANGED':
      invalidate(reviewKeys.all)
      invalidate(submissionKeys.history(getAssignmentId(event)))
      invalidate(assignmentKeys.all)
      break

    case 'ANNOUNCEMENTS_CHANGED':
      invalidate(announcementKeys.all)
      break

    case 'TEAM_APPLICATIONS_CHANGED':
      invalidate(teamApplicationKeys.all)
      break

    case 'TEAM_MEMBERS_CHANGED':
      invalidate(teamKeys.detail(event.aggregateId))
      invalidate(teamKeys.currentUser())
      if (event.scope === 'PROJECT') {
        invalidate(teamKeys.project(event.scopeId))
      }
      invalidate(projectKeys.currentUser('participating'))
      break

    case 'MILESTONES_CHANGED': {
      const projectId =
        event.scope === 'PROJECT' ? event.scopeId : event.aggregateId
      invalidate(projectKeys.detail(projectId))
      invalidate(projectKeys.progress(projectId))
      break
    }
  }
}

function getAssignmentId(event: RealtimeEvent) {
  return event.scope === 'ASSIGNMENT' ? event.scopeId : event.aggregateId
}
