export interface TaskSummary {
  id: string
  projectId: string
  templateId: string
  title: string
  deadlineAt: string | null
  createdAt: string
}
