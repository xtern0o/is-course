--liquibase formatted sql

--changeset trace:015-team-membership-events
CREATE TABLE team_membership_event (
    id UUID PRIMARY KEY,
    team_id UUID NOT NULL,
    user_id UUID NOT NULL,
    performed_by UUID NOT NULL,
    event_type VARCHAR(30) NOT NULL,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT fk_team_membership_event_team
        FOREIGN KEY (team_id) REFERENCES team(id) ON DELETE CASCADE,
    CONSTRAINT fk_team_membership_event_user
        FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE RESTRICT,
    CONSTRAINT fk_team_membership_event_performed_by
        FOREIGN KEY (performed_by) REFERENCES app_user(id) ON DELETE RESTRICT,
    CONSTRAINT chk_team_membership_event_type
        CHECK (event_type IN ('LEFT', 'KICKED')),
    CONSTRAINT chk_team_membership_event_reason
        CHECK (
            (event_type = 'LEFT' AND reason IS NULL)
            OR
            (event_type = 'KICKED' AND btrim(reason) <> '')
        )
);

CREATE INDEX idx_team_membership_event_team_created
    ON team_membership_event(team_id, created_at DESC);
CREATE INDEX idx_team_membership_event_user
    ON team_membership_event(user_id);

--rollback DROP TABLE team_membership_event;
