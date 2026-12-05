--liquibase formatted sql

--changeset trace:025-team-member-role
ALTER TABLE team_member
    ADD COLUMN membership_role VARCHAR(30) NOT NULL DEFAULT 'MEMBER',
    ADD CONSTRAINT chk_team_member_role
        CHECK (membership_role IN ('MEMBER', 'CAPTAIN'));

--rollback ALTER TABLE team_member DROP CONSTRAINT chk_team_member_role, DROP COLUMN membership_role;

--changeset trace:026-captain-review-team-application splitStatements:false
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
