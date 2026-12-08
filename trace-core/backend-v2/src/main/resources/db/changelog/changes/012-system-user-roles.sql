--liquibase formatted sql

--changeset trace:028-system-user-roles
ALTER TABLE app_user
    DROP CONSTRAINT chk_app_user_role;

UPDATE app_user
SET role = 'USER'
WHERE role IN ('STUDENT', 'TEACHER');

ALTER TABLE app_user
    ALTER COLUMN role SET DEFAULT 'USER',
    ADD CONSTRAINT chk_app_user_role
        CHECK (role IN ('USER', 'ADMIN'));

--rollback ALTER TABLE app_user DROP CONSTRAINT chk_app_user_role;
--rollback UPDATE app_user SET role = 'STUDENT' WHERE role = 'USER';
--rollback ALTER TABLE app_user ALTER COLUMN role SET DEFAULT 'STUDENT', ADD CONSTRAINT chk_app_user_role CHECK (role IN ('STUDENT', 'TEACHER', 'ADMIN'));

--changeset trace:029-review-application-with-contextual-roles splitStatements:false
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
        p.status
    INTO
        v_team_id,
        v_applicant_id,
        v_application_status,
        v_project_manager_id,
        v_project_status
    FROM team_application ta
    JOIN team t ON t.id = ta.team_id
    JOIN project p ON p.id = t.project_id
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

    IF v_project_manager_id <> p_reviewer_id
        AND NOT EXISTS (
            SELECT 1
            FROM team_member tm
            WHERE tm.team_id = v_team_id
              AND tm.user_id = p_reviewer_id
              AND tm.membership_role = 'CAPTAIN'
        )
    THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1002',
            MESSAGE = 'Only the project manager or team captain may review this application';
    END IF;

    IF v_decision = 'ACCEPTED' THEN
        IF v_project_status <> 'ACTIVE' THEN
            RAISE EXCEPTION USING
                ERRCODE = 'P1003',
                MESSAGE = 'Applications can be accepted only for active projects';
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

