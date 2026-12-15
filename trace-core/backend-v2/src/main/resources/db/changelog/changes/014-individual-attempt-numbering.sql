--liquibase formatted sql

--changeset trace:035-individual-attempt-constraint
ALTER TABLE submission_attempt
    DROP CONSTRAINT uq_submission_assignment_attempt;

WITH numbered_attempts AS (
    SELECT
        submission.id,
        row_number() OVER (
            PARTITION BY submission.team_task_id, submission.submitted_by
            ORDER BY submission.submitted_at, submission.id
        )::INTEGER AS attempt_number
    FROM submission_attempt submission
    JOIN team_task assignment ON assignment.id = submission.team_task_id
    JOIN task ON task.id = assignment.task_id
    WHERE task.execution_mode = 'INDIVIDUAL'
)
UPDATE submission_attempt submission
SET attempt_number = numbered_attempts.attempt_number
FROM numbered_attempts
WHERE submission.id = numbered_attempts.id;

ALTER TABLE submission_attempt
    ADD CONSTRAINT uq_submission_assignment_author_attempt
        UNIQUE (team_task_id, submitted_by, attempt_number);

--rollback ALTER TABLE submission_attempt DROP CONSTRAINT uq_submission_assignment_author_attempt;
--rollback ALTER TABLE submission_attempt ADD CONSTRAINT uq_submission_assignment_attempt UNIQUE (team_task_id, attempt_number);

--changeset trace:036-individual-attempt-numbering splitStatements:false
CREATE OR REPLACE FUNCTION submit_task(
    p_team_task_id UUID,
    p_submitted_by UUID,
    p_content TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
    v_submission_id UUID;
    v_next_attempt INTEGER;
    v_project_status VARCHAR(30);
    v_team_id UUID;
    v_execution_mode VARCHAR(30);
BEGIN
    SELECT p.status, tt.team_id, t.execution_mode
    INTO v_project_status, v_team_id, v_execution_mode
    FROM team_task tt
    JOIN task t ON t.id = tt.task_id
    JOIN project p ON p.id = t.project_id
    WHERE tt.id = p_team_task_id
    FOR UPDATE OF tt, p;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1001',
            MESSAGE = format('Assignment with id=%s does not exist', p_team_task_id);
    END IF;

    IF v_project_status <> 'ACTIVE' THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1003',
            MESSAGE = 'Submissions are accepted only for active projects';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM team_member
        WHERE team_id = v_team_id
          AND user_id = p_submitted_by
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1002',
            MESSAGE = 'Submission author must be a member of the assigned team';
    END IF;

    IF v_execution_mode = 'INDIVIDUAL' THEN
        SELECT COALESCE(MAX(attempt_number), 0) + 1
        INTO v_next_attempt
        FROM submission_attempt
        WHERE team_task_id = p_team_task_id
          AND submitted_by = p_submitted_by;
    ELSE
        SELECT COALESCE(MAX(attempt_number), 0) + 1
        INTO v_next_attempt
        FROM submission_attempt
        WHERE team_task_id = p_team_task_id;
    END IF;

    v_submission_id := uuidv7();

    INSERT INTO submission_attempt (
        id,
        team_task_id,
        submitted_by,
        attempt_number,
        content
    )
    VALUES (
        v_submission_id,
        p_team_task_id,
        p_submitted_by,
        v_next_attempt,
        nullif(btrim(p_content), '')
    );

    RETURN v_submission_id;
END;
$$;

--rollback DROP FUNCTION IF EXISTS submit_task(UUID, UUID, TEXT);
