package org.example.backendv2.dto.review.request

import jakarta.validation.constraints.Size
import org.example.backendv2.entity.enums.ReviewDecision

data class ReviewSubmissionRequest(
    val decision: ReviewDecision,

    @field:Size(max = 10_000)
    val comment: String? = null,
)