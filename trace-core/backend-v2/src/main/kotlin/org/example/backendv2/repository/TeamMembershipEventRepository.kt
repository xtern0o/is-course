package org.example.backendv2.repository

import org.example.backendv2.entity.TeamMembershipEvent
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface TeamMembershipEventRepository :
    JpaRepository<TeamMembershipEvent, UUID>
