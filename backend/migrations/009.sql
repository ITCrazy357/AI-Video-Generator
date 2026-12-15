CREATE INDEX pipeline_runs_state_updated ON pipeline_runs(state,updated DESC,id DESC);
CREATE INDEX pipeline_stage_running ON pipeline_stages(run_id,expires) WHERE state='RUNNING';
CREATE INDEX pipeline_stage_expiry ON pipeline_stages(expires) WHERE state='RUNNING';
DROP INDEX pipeline_events_run;
CREATE INDEX pipeline_events_run ON pipeline_events(run_id,created DESC,id DESC);
