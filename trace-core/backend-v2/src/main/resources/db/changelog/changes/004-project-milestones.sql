--changeset trace:013-project-milestones
CREATE TABLE project_milestone (
   id UUID PRIMARY KEY,
   project_id UUID NOT NULL,
   title VARCHAR(255) NOT NULL,
   description TEXT,
   position INTEGER NOT NULL,
   completed BOOLEAN NOT NULL DEFAULT FALSE,
   completed_at TIMESTAMPTZ,
   created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

   CONSTRAINT fk_project_milestone_project
       FOREIGN KEY (project_id)
           REFERENCES project(id)
           ON DELETE CASCADE,

   CONSTRAINT uq_project_milestone_position
       UNIQUE (project_id, position),

   CONSTRAINT chk_project_milestone_title
       CHECK (btrim(title) <> ''),

   CONSTRAINT chk_project_milestone_position
       CHECK (position >= 0),

   CONSTRAINT chk_project_milestone_completion
       CHECK (
           (completed = TRUE AND completed_at IS NOT NULL)
               OR
           (completed = FALSE AND completed_at IS NULL)
           )
);

CREATE INDEX idx_project_milestone_project
    ON project_milestone(project_id);