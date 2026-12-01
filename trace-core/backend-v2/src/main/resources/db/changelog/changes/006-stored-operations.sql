--liquibase formatted sql

--changeset trace:015-apply-to-team splitStatements:false
CREATE OR REPLACE FUNCTION apply_to_team(
    p_team_id UUID,
    p_applicant_id UUID,
    p_message TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
    v_application_id UUID;
    v_recruitment_open BOOLEAN;
    v_project_status VARCHAR(30);
BEGIN
    SELECT t.recruitment_open, p.status
    INTO v_recruitment_open, v_project_status
    FROM team t
    JOIN project p ON p.id = t.project_id
    WHERE t.id = p_team_id
    FOR UPDATE OF t, p;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1001',
            MESSAGE = format('Team with id=%s does not exist', p_team_id);
    END IF;

    IF v_project_status <> 'ACTIVE' THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1003',
            MESSAGE = 'Applications are accepted only for active projects';
    END IF;

    IF NOT v_recruitment_open THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1003',
            MESSAGE = 'Team recruitment is closed';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM team_member
        WHERE team_id = p_team_id
          AND user_id = p_applicant_id
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1003',
            MESSAGE = 'User is already a member of this team';
    END IF;

    v_application_id := uuidv7();

    INSERT INTO team_application (
        id,
        team_id,
        applicant_id,
        status,
        message
    )
    VALUES (
        v_application_id,
        p_team_id,
        p_applicant_id,
        'PENDING',
        nullif(btrim(p_message), '')
    );

    RETURN v_application_id;
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION USING
            ERRCODE = '23505',
            MESSAGE = 'User already has a pending application for this team';
END;
$$;

--rollback DROP FUNCTION IF EXISTS apply_to_team(UUID, UUID, TEXT);

--changeset trace:016-review-team-application splitStatements:false
CREATE OR REPLACE PROCEDURE review_team_application(
    p_application_id UUID,
    p_reviewer_id UUID,
    p_decision VARCHAR(30),
    p_review_comment TEXT DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_team_id UUID;
    v_applicant_id UUID;
    v_application_status VARCHAR(30);
    v_project_manager_id UUID;
    v_project_status VARCHAR(30);
    v_project_type VARCHAR(30);
    v_applicant_role VARCHAR(30);
    v_decision VARCHAR(30) := upper(btrim(p_decision));
BEGIN
    IF v_decision IS NULL OR v_decision NOT IN ('ACCEPTED', 'REJECTED') THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'Decision must be ACCEPTED or REJECTED';
    END IF;

    SELECT
        ta.team_id,
        ta.applicant_id,
        ta.status,
        p.manager_id,
        p.status,
        p.type,
        u.role
    INTO
        v_team_id,
        v_applicant_id,
        v_application_status,
        v_project_manager_id,
        v_project_status,
        v_project_type,
        v_applicant_role
    FROM team_application ta
    JOIN team t ON t.id = ta.team_id
    JOIN project p ON p.id = t.project_id
    JOIN app_user u ON u.id = ta.applicant_id
    WHERE ta.id = p_application_id
    FOR UPDATE OF ta;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1001',
            MESSAGE = format('Application with id=%s does not exist', p_application_id);
    END IF;

    IF v_application_status <> 'PENDING' THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1003',
            MESSAGE = 'Application has already been reviewed';
    END IF;

    IF v_project_manager_id <> p_reviewer_id THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1002',
            MESSAGE = 'Only the project manager may review this application';
    END IF;

    IF v_decision = 'ACCEPTED' THEN
        IF v_project_status <> 'ACTIVE' THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P1003',
                MESSAGE = 'Applications can be accepted only for active projects';
        END IF;

        IF v_project_type = 'EDUCATIONAL' AND v_applicant_role <> 'STUDENT' THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P1003',
                MESSAGE = 'Only students may join educational project teams';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM team_member
            WHERE team_id = v_team_id
              AND user_id = v_applicant_id
        ) THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P1003',
                MESSAGE = 'User is already a member of this team';
        END IF;

        INSERT INTO team_member (
            id,
            team_id,
            user_id
        )
        VALUES (
            uuidv7(),
            v_team_id,
            v_applicant_id
        );
    END IF;

    UPDATE team_application
    SET status = v_decision,
        review_comment = nullif(btrim(p_review_comment), ''),
        reviewed_at = now(),
        reviewed_by = p_reviewer_id
    WHERE id = p_application_id;
END;
$$;

--rollback DROP PROCEDURE IF EXISTS review_team_application(UUID, UUID, VARCHAR, TEXT);

--changeset trace:017-submit-task splitStatements:false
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
BEGIN
    SELECT p.status, tt.team_id
    INTO v_project_status, v_team_id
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

    SELECT COALESCE(MAX(attempt_number), 0) + 1
    INTO v_next_attempt
    FROM submission_attempt
    WHERE team_task_id = p_team_task_id;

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

--changeset trace:018-review-submission splitStatements:false
CREATE OR REPLACE FUNCTION review_submission(
    p_submission_id UUID,
    p_reviewer_id UUID,
    p_decision VARCHAR(30),
    p_comment TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
    v_review_id UUID;
    v_project_status VARCHAR(30);
    v_project_manager_id UUID;
    v_decision VARCHAR(30) := upper(btrim(p_decision));
    v_comment TEXT := nullif(btrim(p_comment), '');
BEGIN
    IF v_decision IS NULL OR v_decision NOT IN ('ACCEPTED', 'REVISION_REQUIRED') THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'Decision must be ACCEPTED or REVISION_REQUIRED';
    END IF;

    IF v_decision = 'REVISION_REQUIRED' AND v_comment IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'Comment is required when revision is requested';
    END IF;

    SELECT p.status, p.manager_id
    INTO v_project_status, v_project_manager_id
    FROM submission_attempt sa
    JOIN team_task tt ON tt.id = sa.team_task_id
    JOIN task t ON t.id = tt.task_id
    JOIN project p ON p.id = t.project_id
    WHERE sa.id = p_submission_id
    FOR UPDATE OF sa, p;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1001',
            MESSAGE = format('Submission with id=%s does not exist', p_submission_id);
    END IF;

    IF v_project_status <> 'ACTIVE' THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1003',
            MESSAGE = 'Submissions can be reviewed only in active projects';
    END IF;

    IF v_project_manager_id <> p_reviewer_id THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1002',
            MESSAGE = 'Only the project manager may review a submission';
    END IF;

    v_review_id := uuidv7();

    INSERT INTO review (
        id,
        submission_id,
        reviewer_id,
        decision,
        comment
    )
    VALUES (
        v_review_id,
        p_submission_id,
        p_reviewer_id,
        v_decision,
        v_comment
    );

    RETURN v_review_id;
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION USING
            ERRCODE = '23505',
            MESSAGE = 'Submission has already been reviewed';
END;
$$;

--rollback DROP FUNCTION IF EXISTS review_submission(UUID, UUID, VARCHAR, TEXT);
