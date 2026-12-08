--liquibase formatted sql

--changeset trace:030-assignment-progress
CREATE TABLE assignment_progress (
    id UUID PRIMARY KEY,
    team_task_id UUID NOT NULL,
    user_id UUID NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ASSIGNED',
    completed_at TIMESTAMPTZ,

    CONSTRAINT fk_assignment_progress_assignment
        FOREIGN KEY (team_task_id) REFERENCES team_task(id) ON DELETE CASCADE,
    CONSTRAINT fk_assignment_progress_user
        FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE,
    CONSTRAINT uq_assignment_progress_assignment_user
        UNIQUE (team_task_id, user_id),
    CONSTRAINT chk_assignment_progress_status
        CHECK (status IN ('ASSIGNED', 'SUBMITTED', 'REVISION_REQUIRED', 'COMPLETED')),
    CONSTRAINT chk_assignment_progress_completion
        CHECK (
            (status = 'COMPLETED' AND completed_at IS NOT NULL)
            OR (status <> 'COMPLETED' AND completed_at IS NULL)
        )
);

CREATE INDEX idx_assignment_progress_user_status
    ON assignment_progress(user_id, status);

--rollback DROP TABLE assignment_progress;

--changeset trace:031-backfill-assignment-progress
INSERT INTO assignment_progress (
    id,
    team_task_id,
    user_id,
    status,
    completed_at
)
SELECT
    uuidv7(),
    latest.team_task_id,
    latest.submitted_by,
    CASE
        WHEN submission_review.decision = 'ACCEPTED' THEN 'COMPLETED'
        WHEN submission_review.decision = 'REVISION_REQUIRED' THEN 'REVISION_REQUIRED'
        ELSE 'SUBMITTED'
    END,
    CASE
        WHEN submission_review.decision = 'ACCEPTED' THEN submission_review.reviewed_at
        ELSE NULL
    END
FROM (
    SELECT DISTINCT ON (submission.team_task_id, submission.submitted_by)
        submission.id,
        submission.team_task_id,
        submission.submitted_by
    FROM submission_attempt submission
    JOIN team_task assignment ON assignment.id = submission.team_task_id
    JOIN task ON task.id = assignment.task_id
    WHERE task.execution_mode = 'INDIVIDUAL'
    ORDER BY
        submission.team_task_id,
        submission.submitted_by,
        submission.attempt_number DESC
) latest
LEFT JOIN review submission_review ON submission_review.submission_id = latest.id;

--changeset trace:032-mark-individual-assignment-submitted splitStatements:false
CREATE OR REPLACE FUNCTION mark_team_task_submitted()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_execution_mode VARCHAR(30);
BEGIN
    SELECT task.execution_mode
    INTO v_execution_mode
    FROM team_task assignment
    JOIN task ON task.id = assignment.task_id
    WHERE assignment.id = NEW.team_task_id;

    IF v_execution_mode = 'INDIVIDUAL' THEN
        INSERT INTO assignment_progress (
            id,
            team_task_id,
            user_id,
            status,
            completed_at
        )
        VALUES (
            uuidv7(),
            NEW.team_task_id,
            NEW.submitted_by,
            'SUBMITTED',
            NULL
        )
        ON CONFLICT (team_task_id, user_id)
        DO UPDATE SET
            status = 'SUBMITTED',
            completed_at = NULL;
    ELSE
        UPDATE team_task
        SET status = 'SUBMITTED',
            completed_at = NULL
        WHERE id = NEW.team_task_id;
    END IF;

    RETURN NEW;
END;
$$;

--changeset trace:033-update-individual-assignment-status splitStatements:false
CREATE OR REPLACE FUNCTION update_team_task_status()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_team_task_id UUID;
    v_submitted_by UUID;
    v_attempt_number INTEGER;
    v_execution_mode VARCHAR(30);
BEGIN
    SELECT
        submission.team_task_id,
        submission.submitted_by,
        submission.attempt_number,
        task.execution_mode
    INTO
        v_team_task_id,
        v_submitted_by,
        v_attempt_number,
        v_execution_mode
    FROM submission_attempt submission
    JOIN team_task assignment ON assignment.id = submission.team_task_id
    JOIN task ON task.id = assignment.task_id
    WHERE submission.id = NEW.submission_id;

    IF EXISTS (
        SELECT 1
        FROM submission_attempt newer
        WHERE newer.team_task_id = v_team_task_id
          AND newer.attempt_number > v_attempt_number
          AND (
              v_execution_mode = 'TEAM'
              OR newer.submitted_by = v_submitted_by
          )
    ) THEN
        RETURN NEW;
    END IF;

    IF v_execution_mode = 'INDIVIDUAL' THEN
        INSERT INTO assignment_progress (
            id,
            team_task_id,
            user_id,
            status,
            completed_at
        )
        VALUES (
            uuidv7(),
            v_team_task_id,
            v_submitted_by,
            CASE
                WHEN NEW.decision = 'ACCEPTED' THEN 'COMPLETED'
                ELSE 'REVISION_REQUIRED'
            END,
            CASE
                WHEN NEW.decision = 'ACCEPTED' THEN NEW.reviewed_at
                ELSE NULL
            END
        )
        ON CONFLICT (team_task_id, user_id)
        DO UPDATE SET
            status = EXCLUDED.status,
            completed_at = EXCLUDED.completed_at;
    ELSE
        UPDATE team_task
        SET status = CASE
                WHEN NEW.decision = 'ACCEPTED' THEN 'COMPLETED'
                ELSE 'REVISION_REQUIRED'
            END,
            completed_at = CASE
                WHEN NEW.decision = 'ACCEPTED' THEN NEW.reviewed_at
                ELSE NULL
            END
        WHERE id = v_team_task_id;
    END IF;

    RETURN NEW;
END;
$$;

--changeset trace:034-captain-reviewer-validation splitStatements:false
CREATE OR REPLACE FUNCTION validate_reviewer()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM submission_attempt submission
        JOIN team_task assignment ON assignment.id = submission.team_task_id
        JOIN task ON task.id = assignment.task_id
        JOIN project ON project.id = task.project_id
        WHERE submission.id = NEW.submission_id
          AND submission.submitted_by <> NEW.reviewer_id
          AND (
              project.manager_id = NEW.reviewer_id
              OR EXISTS (
                  SELECT 1
                  FROM team_member member
                  WHERE member.team_id = assignment.team_id
                    AND member.user_id = NEW.reviewer_id
                    AND member.membership_role = 'CAPTAIN'
              )
          )
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = 'check_violation',
            MESSAGE = 'Only the project manager or team captain may review another user submission';
    END IF;

    RETURN NEW;
END;
$$;
