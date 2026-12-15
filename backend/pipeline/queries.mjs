import {stageGraph,orderedStages} from '../../shared/pipeline.mjs'

export const ordered=orderedStages(stageGraph)
const dependencyRows=ordered.flatMap(key=>stageGraph[key].map(dependency=>"('"+key+"','"+dependency+"')")).join(',')
export const claimQuery="WITH dependency(stage, prerequisite) AS (VALUES "+dependencyRows+") "+
 "SELECT s.id,s.run_id FROM pipeline_stages s JOIN pipeline_runs r ON r.id=s.run_id JOIN projects p ON p.id=r.project "+
 "WHERE r.state='RUNNING' AND p.status='ACTIVE' AND s.state IN ('PENDING','READY','RETRYING') "+
 "AND (s.next_at IS NULL OR s.next_at<=?) "+
 "AND NOT EXISTS (SELECT 1 FROM pipeline_stages running WHERE running.run_id=s.run_id AND running.state='RUNNING') "+
 "AND NOT EXISTS (SELECT 1 FROM dependency d WHERE d.stage=s.stage AND NOT EXISTS "+
 "(SELECT 1 FROM pipeline_stages prerequisite WHERE prerequisite.run_id=s.run_id AND prerequisite.stage=d.prerequisite "+
 "AND prerequisite.state IN ('COMPLETED','SKIPPED'))) "+
 "ORDER BY r.updated,s.position,s.run_id LIMIT 1"
export const expiredQuery="SELECT * FROM pipeline_stages WHERE state='RUNNING' AND expires<=?"
export const historyQuery='SELECT stage,state,message,created FROM pipeline_events WHERE run_id=? ORDER BY created DESC,id DESC LIMIT 160'
