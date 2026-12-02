--liquibase formatted sql

--changeset trace:020-project-catalog-indexes
CREATE INDEX idx_project_catalog_filter
    ON project (status, type, created_at DESC);

CREATE INDEX idx_project_name_trgm
    ON project USING gin (lower(name) gin_trgm_ops);

CREATE INDEX idx_project_description_trgm
    ON project USING gin (lower(description) gin_trgm_ops);

--rollback DROP INDEX IF EXISTS idx_project_description_trgm;
--rollback DROP INDEX IF EXISTS idx_project_name_trgm;
--rollback DROP INDEX IF EXISTS idx_project_catalog_filter;
