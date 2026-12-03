--liquibase formatted sql

--changeset trace:021-team-application-manager-function splitStatements:false
CREATE OR REPLACE FUNCTION reject_project_manager_application()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM team t
        JOIN project p ON p.id = t.project_id
        WHERE t.id = NEW.team_id
          AND p.manager_id = NEW.applicant_id
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1003',
            MESSAGE = 'Project manager cannot apply to a team in their own project';
    END IF;

    RETURN NEW;
END;
$$;

--rollback DROP FUNCTION IF EXISTS reject_project_manager_application();

--changeset trace:022-team-application-manager-trigger
CREATE TRIGGER trg_team_application_manager_guard
BEFORE INSERT OR UPDATE OF team_id, applicant_id
ON team_application
FOR EACH ROW
EXECUTE FUNCTION reject_project_manager_application();

--rollback DROP TRIGGER IF EXISTS trg_team_application_manager_guard ON team_application;

--changeset trace:023-team-member-manager-function splitStatements:false
CREATE OR REPLACE FUNCTION reject_project_manager_membership()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM team t
        JOIN project p ON p.id = t.project_id
        WHERE t.id = NEW.team_id
          AND p.manager_id = NEW.user_id
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = 'P1003',
            MESSAGE = 'Project manager cannot be a member of a team in their own project';
    END IF;

    RETURN NEW;
END;
$$;

--rollback DROP FUNCTION IF EXISTS reject_project_manager_membership();

--changeset trace:024-team-member-manager-trigger
CREATE TRIGGER trg_team_member_manager_guard
BEFORE INSERT OR UPDATE OF team_id, user_id
ON team_member
FOR EACH ROW
EXECUTE FUNCTION reject_project_manager_membership();

--rollback DROP TRIGGER IF EXISTS trg_team_member_manager_guard ON team_member;
