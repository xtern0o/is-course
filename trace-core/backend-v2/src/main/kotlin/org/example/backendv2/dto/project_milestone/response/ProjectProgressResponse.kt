package org.example.backendv2.dto.project_milestone.response

data class ProjectProgressResponse(
    val completedCount: Int,
    val totalCount: Int,
    val progressPercent: Int,
    val currentMilestone: ProjectMilestoneResponse?,
    val milestones: List<ProjectMilestoneResponse>,
)