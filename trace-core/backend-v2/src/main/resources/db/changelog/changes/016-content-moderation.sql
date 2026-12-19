--liquibase formatted sql

--changeset maxkarn:016-content-moderation
ALTER TABLE submission_attempt
    ADD COLUMN moderation_status VARCHAR(20) NOT NULL DEFAULT 'VISIBLE',
    ADD COLUMN moderation_reason VARCHAR(1000),
    ADD COLUMN moderated_by UUID,
    ADD COLUMN moderated_at TIMESTAMPTZ,
    ADD CONSTRAINT fk_submission_attempt_moderator
        FOREIGN KEY (moderated_by) REFERENCES app_user(id) ON DELETE RESTRICT,
    ADD CONSTRAINT chk_submission_attempt_moderation
        CHECK (
            (
                moderation_status = 'VISIBLE'
                AND moderation_reason IS NULL
                AND moderated_by IS NULL
                AND moderated_at IS NULL
            )
            OR
            (
                moderation_status = 'BLOCKED'
                AND nullif(btrim(moderation_reason), '') IS NOT NULL
                AND moderated_by IS NOT NULL
                AND moderated_at IS NOT NULL
            )
        );

ALTER TABLE review
    ADD COLUMN moderation_status VARCHAR(20) NOT NULL DEFAULT 'VISIBLE',
    ADD COLUMN moderation_reason VARCHAR(1000),
    ADD COLUMN moderated_by UUID,
    ADD COLUMN moderated_at TIMESTAMPTZ,
    ADD CONSTRAINT fk_review_moderator
        FOREIGN KEY (moderated_by) REFERENCES app_user(id) ON DELETE RESTRICT,
    ADD CONSTRAINT chk_review_moderation
        CHECK (
            (
                moderation_status = 'VISIBLE'
                AND moderation_reason IS NULL
                AND moderated_by IS NULL
                AND moderated_at IS NULL
            )
            OR
            (
                moderation_status = 'BLOCKED'
                AND nullif(btrim(moderation_reason), '') IS NOT NULL
                AND moderated_by IS NOT NULL
                AND moderated_at IS NOT NULL
            )
        );

ALTER TABLE discussion_message
    ADD COLUMN moderation_status VARCHAR(20) NOT NULL DEFAULT 'VISIBLE',
    ADD COLUMN moderation_reason VARCHAR(1000),
    ADD COLUMN moderated_by UUID,
    ADD COLUMN moderated_at TIMESTAMPTZ,
    ADD CONSTRAINT fk_discussion_message_moderator
        FOREIGN KEY (moderated_by) REFERENCES app_user(id) ON DELETE RESTRICT,
    ADD CONSTRAINT chk_discussion_message_moderation
        CHECK (
            (
                moderation_status = 'VISIBLE'
                AND moderation_reason IS NULL
                AND moderated_by IS NULL
                AND moderated_at IS NULL
            )
            OR
            (
                moderation_status = 'BLOCKED'
                AND nullif(btrim(moderation_reason), '') IS NOT NULL
                AND moderated_by IS NOT NULL
                AND moderated_at IS NOT NULL
            )
        );
