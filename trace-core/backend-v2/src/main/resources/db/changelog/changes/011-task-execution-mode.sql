--liquibase formatted sql

--changeset trace:027-task-execution-mode
ALTER TABLE task
    ADD COLUMN execution_mode VARCHAR(30) NOT NULL DEFAULT 'TEAM';

ALTER TABLE task
    ADD CONSTRAINT chk_task_execution_mode
        CHECK (execution_mode IN ('TEAM', 'INDIVIDUAL'));

--rollback ALTER TABLE task DROP CONSTRAINT chk_task_execution_mode;
--rollback ALTER TABLE task DROP COLUMN execution_mode;
