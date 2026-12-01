--liquibase formatted sql

--changeset trace:014-user-search-trigram-indexes
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX idx_app_user_username_trgm
    ON app_user USING gin (lower(username) gin_trgm_ops);

CREATE INDEX idx_app_user_display_name_trgm
    ON app_user USING gin (lower(display_name) gin_trgm_ops);