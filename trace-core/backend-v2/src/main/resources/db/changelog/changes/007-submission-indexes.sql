--liquibase formatted sql

--changeset trace:019-submission-attachment-submission-index
CREATE INDEX idx_submission_attachment_submission_id
    ON submission_attachment (submission_id);

--rollback DROP INDEX IF EXISTS idx_submission_attachment_submission_id;
