-- Read-only facade over the Multica database for multica-console.
-- Owned by the `multica` role; the console reads through a dedicated
-- `console_ro` role that only has USAGE on this schema and SELECT on views.
-- Sensitive columns (tokens, agent env, integration secrets, ...) are
-- deliberately excluded.

CREATE SCHEMA IF NOT EXISTS console_ro;
REVOKE ALL ON SCHEMA console_ro FROM PUBLIC;

CREATE OR REPLACE VIEW console_ro.workspaces AS
SELECT
    w.id,
    w.name,
    w.slug,
    w.description,
    w.avatar_url,
    w.issue_prefix,
    w.created_at,
    w.updated_at,
    (SELECT count(*) FROM member m WHERE m.workspace_id = w.id)::int AS member_count,
    (SELECT count(*) FROM agent a WHERE a.workspace_id = w.id AND a.archived_at IS NULL AND a.kind = 'user')::int AS agent_count,
    (SELECT count(*) FROM skill s WHERE s.workspace_id = w.id)::int AS skill_count,
    (SELECT count(*) FROM issue i WHERE i.workspace_id = w.id)::int AS issue_count,
    (SELECT count(*) FROM project p WHERE p.workspace_id = w.id AND p.archived_at IS NULL)::int AS project_count,
    (SELECT count(*) FROM agent_runtime r WHERE r.workspace_id = w.id AND r.status = 'online')::int AS runtime_online_count,
    (SELECT count(*) FROM agent_runtime r WHERE r.workspace_id = w.id)::int AS runtime_count,
    (SELECT max(t.created_at) FROM agent_task_queue t JOIN agent a2 ON a2.id = t.agent_id WHERE a2.workspace_id = w.id) AS last_task_at
FROM workspace w
WHERE w.deletion_pending_at IS NULL;

CREATE OR REPLACE VIEW console_ro.users AS
SELECT
    u.id,
    u.name,
    u.email,
    u.avatar_url,
    u.created_at,
    u.updated_at,
    u.onboarded_at,
    u.language,
    u.timezone,
    u.deleted_at,
    ca.last_active_at,
    ca.client_type AS last_client_type,
    ca.client_version AS last_client_version,
    ca.os AS last_os,
    ca.runtime_count AS last_runtime_count,
    cu.active_days_30d
FROM "user" u
LEFT JOIN LATERAL (
    SELECT c.last_active_at, c.client_type, c.client_version, c.os, c.runtime_count
    FROM client_usage_daily c
    WHERE c.user_id = u.id
    ORDER BY c.last_active_at DESC
    LIMIT 1
) ca ON true
LEFT JOIN LATERAL (
    SELECT count(DISTINCT c.activity_date)::int AS active_days_30d
    FROM client_usage_daily c
    WHERE c.user_id = u.id AND c.activity_date >= current_date - 29
) cu ON true;

CREATE OR REPLACE VIEW console_ro.members AS
SELECT
    m.id,
    m.workspace_id,
    w.name AS workspace_name,
    w.slug AS workspace_slug,
    m.user_id,
    u.name AS user_name,
    u.email AS user_email,
    u.avatar_url AS user_avatar_url,
    m.role,
    m.created_at
FROM member m
JOIN workspace w ON w.id = m.workspace_id
JOIN "user" u ON u.id = m.user_id;

CREATE OR REPLACE VIEW console_ro.agents AS
SELECT
    a.id,
    a.workspace_id,
    w.name AS workspace_name,
    a.name,
    a.description,
    a.avatar_url,
    a.runtime_mode,
    a.status,
    a.model,
    a.thinking_level,
    a.visibility,
    a.permission_mode,
    a.kind,
    a.owner_id,
    u.name AS owner_name,
    a.runtime_id,
    r.name AS runtime_name,
    r.status AS runtime_status,
    r.provider AS runtime_provider,
    a.created_at,
    a.updated_at,
    a.archived_at,
    (SELECT count(*) FROM agent_skill ask WHERE ask.agent_id = a.id)::int AS skill_count,
    (SELECT count(*) FROM issue i WHERE i.workspace_id = a.workspace_id AND i.assignee_type = 'agent' AND i.assignee_id = a.id)::int AS assigned_issue_count,
    (SELECT count(*) FROM issue i JOIN issue_status st ON st.workspace_id = i.workspace_id AND st.key = i.status WHERE i.workspace_id = a.workspace_id AND i.assignee_type = 'agent' AND i.assignee_id = a.id AND st.category = 'done')::int AS done_issue_count
FROM agent a
JOIN workspace w ON w.id = a.workspace_id
LEFT JOIN "user" u ON u.id = a.owner_id
LEFT JOIN agent_runtime r ON r.id = a.runtime_id;

CREATE OR REPLACE VIEW console_ro.skills AS
SELECT
    s.id,
    s.workspace_id,
    w.name AS workspace_name,
    s.name,
    s.description,
    s.content,
    s.created_by,
    u.name AS creator_name,
    s.created_at,
    s.updated_at,
    s.revision,
    s.visibility,
    (SELECT count(*) FROM skill_file f WHERE f.skill_id = s.id)::int AS file_count,
    (SELECT count(*) FROM agent_skill ask WHERE ask.skill_id = s.id)::int AS agent_count,
    (SELECT count(*) FROM agent_skill ask WHERE ask.skill_id = s.id AND ask.enabled)::int AS enabled_agent_count,
    GREATEST(1, (SELECT count(*) FROM skill_version sv WHERE sv.skill_id = s.id))::int AS version_count,
    octet_length(s.content)::int AS content_bytes,
    COALESCE((SELECT sum(octet_length(f.content)) FROM skill_file f WHERE f.skill_id = s.id), 0)::bigint AS files_bytes,
    (octet_length(s.content) + COALESCE((SELECT sum(octet_length(f.content)) FROM skill_file f WHERE f.skill_id = s.id), 0))::bigint AS total_bytes,
    CASE WHEN s.content = '' THEN 0 ELSE array_length(string_to_array(s.content, E'\n'), 1) END::int AS line_count
FROM skill s
JOIN workspace w ON w.id = s.workspace_id
LEFT JOIN "user" u ON u.id = s.created_by;

CREATE OR REPLACE VIEW console_ro.skill_files AS
SELECT
    f.id,
    f.skill_id,
    f.path,
    f.content,
    f.created_at,
    f.updated_at
FROM skill_file f;

CREATE OR REPLACE VIEW console_ro.agent_skills AS
SELECT
    ask.agent_id,
    a.name AS agent_name,
    a.workspace_id,
    ask.skill_id,
    s.name AS skill_name,
    ask.enabled,
    ask.created_at
FROM agent_skill ask
JOIN agent a ON a.id = ask.agent_id
JOIN skill s ON s.id = ask.skill_id;

CREATE OR REPLACE VIEW console_ro.runtimes AS
SELECT
    r.id,
    r.workspace_id,
    w.name AS workspace_name,
    r.daemon_id,
    r.name,
    r.custom_name,
    r.runtime_mode,
    r.provider,
    r.status,
    r.device_info,
    r.last_seen_at,
    r.owner_id,
    u.name AS owner_name,
    r.visibility,
    r.created_at,
    r.updated_at
FROM agent_runtime r
JOIN workspace w ON w.id = r.workspace_id
LEFT JOIN "user" u ON u.id = r.owner_id;

CREATE OR REPLACE VIEW console_ro.usage_hourly AS
SELECT
    u.bucket_hour,
    u.workspace_id,
    w.name AS workspace_name,
    u.runtime_id,
    u.agent_id,
    a.name AS agent_name,
    u.project_id,
    p.title AS project_name,
    u.provider,
    u.model,
    u.input_tokens,
    u.output_tokens,
    u.cache_read_tokens,
    u.cache_write_tokens,
    u.task_count,
    u.event_count,
    u.cost_usd_ticks,
    u.squad_id
FROM task_usage_hourly u
JOIN workspace w ON w.id = u.workspace_id
LEFT JOIN agent a ON a.id = u.agent_id
LEFT JOIN project p ON p.id = u.project_id;

CREATE OR REPLACE VIEW console_ro.tasks AS
SELECT
    t.id,
    t.agent_id,
    a.name AS agent_name,
    a.workspace_id,
    w.name AS workspace_name,
    t.issue_id,
    t.status,
    t.created_at,
    t.started_at,
    t.completed_at,
    t.failure_reason,
    t.runtime_id,
    t.initiator_user_id,
    t.originator_user_id,
    t.trigger_summary,
    t.chat_session_id,
    t.autopilot_run_id,
    EXTRACT(EPOCH FROM (t.completed_at - t.started_at))::bigint AS duration_seconds
FROM agent_task_queue t
JOIN agent a ON a.id = t.agent_id
JOIN workspace w ON w.id = a.workspace_id;

CREATE OR REPLACE VIEW console_ro.issues AS
SELECT
    i.id,
    i.workspace_id,
    w.name AS workspace_name,
    i.number,
    i.title,
    i.status,
    i.priority,
    i.project_id,
    p.title AS project_name,
    i.assignee_type,
    i.assignee_id,
    i.creator_type,
    i.creator_id,
    i.created_at,
    i.updated_at,
    i.last_activity_at,
    COALESCE(st.category, 'unstarted') AS status_category
FROM issue i
JOIN workspace w ON w.id = i.workspace_id
LEFT JOIN project p ON p.id = i.project_id
LEFT JOIN issue_status st ON st.workspace_id = i.workspace_id AND st.key = i.status;

CREATE OR REPLACE VIEW console_ro.projects AS
SELECT
    p.id,
    p.workspace_id,
    w.name AS workspace_name,
    p.title,
    p.description,
    p.status,
    p.priority,
    p.created_at,
    p.updated_at,
    p.archived_at,
    (SELECT count(*) FROM issue i WHERE i.project_id = p.id)::int AS issue_count,
    (SELECT count(*) FROM issue i JOIN issue_status st ON st.workspace_id = i.workspace_id AND st.key = i.status WHERE i.project_id = p.id AND st.category = 'done')::int AS done_issue_count
FROM project p
JOIN workspace w ON w.id = p.workspace_id;

CREATE OR REPLACE VIEW console_ro.client_usage_daily AS
SELECT
    c.activity_date,
    c.user_id,
    u.name AS user_name,
    c.workspace_id,
    w.name AS workspace_name,
    c.client_type,
    c.client_version,
    c.os,
    c.first_active_at,
    c.last_active_at,
    c.runtime_count,
    c.online_count,
    c.offline_count
FROM client_usage_daily c
JOIN "user" u ON u.id = c.user_id
LEFT JOIN workspace w ON w.id = c.workspace_id;

CREATE OR REPLACE VIEW console_ro.rollup_state AS
SELECT
    id,
    watermark_at,
    last_run_started_at,
    last_run_finished_at,
    last_run_rows,
    last_error
FROM task_usage_hourly_rollup_state;

CREATE OR REPLACE VIEW console_ro.comments AS
SELECT
    c.id,
    c.workspace_id,
    w.name AS workspace_name,
    c.issue_id,
    c.parent_id,
    c.author_type,
    c.author_id,
    c.type,
    c.created_at,
    c.resolved_at,
    c.deleted_at
FROM comment c
JOIN workspace w ON w.id = c.workspace_id;

CREATE OR REPLACE VIEW console_ro.docs AS
SELECT
    d.id,
    d.workspace_id,
    w.name AS workspace_name,
    d.title,
    d.folder_id,
    d.created_by_type,
    d.created_by_id,
    d.updated_by_type,
    d.updated_by_id,
    d.version_count,
    d.visibility,
    d.created_at,
    d.updated_at
FROM doc d
JOIN workspace w ON w.id = d.workspace_id;

CREATE OR REPLACE VIEW console_ro.chat_sessions AS
SELECT
    cs.id,
    cs.workspace_id,
    w.name AS workspace_name,
    cs.agent_id,
    a.name AS agent_name,
    cs.creator_id,
    u.name AS creator_name,
    cs.status,
    cs.project_id,
    cs.created_at,
    cs.updated_at,
    (SELECT count(*) FROM chat_message cm WHERE cm.chat_session_id = cs.id)::int AS message_count,
    cs.title
FROM chat_session cs
JOIN workspace w ON w.id = cs.workspace_id
LEFT JOIN agent a ON a.id = cs.agent_id
LEFT JOIN "user" u ON u.id = cs.creator_id;

CREATE OR REPLACE VIEW console_ro.attachments AS
SELECT
    a.id,
    a.workspace_id,
    w.name AS workspace_name,
    a.issue_id,
    a.comment_id,
    a.uploader_type,
    a.uploader_id,
    a.filename,
    a.content_type,
    a.size_bytes,
    a.created_at
FROM attachment a
JOIN workspace w ON w.id = a.workspace_id;

CREATE OR REPLACE VIEW console_ro.task_usage AS
SELECT
    tu.task_id,
    t.agent_id,
    a.name AS agent_name,
    a.workspace_id,
    w.name AS workspace_name,
    t.issue_id,
    t.initiator_user_id,
    t.originator_user_id,
    COALESCE(t.initiator_user_id, t.originator_user_id) AS user_id,
    tu.provider,
    tu.model,
    tu.input_tokens,
    tu.output_tokens,
    tu.cache_read_tokens,
    tu.cache_write_tokens,
    tu.cost_usd_ticks,
    tu.created_at
FROM task_usage tu
JOIN agent_task_queue t ON t.id = tu.task_id
JOIN agent a ON a.id = t.agent_id
JOIN workspace w ON w.id = a.workspace_id;

CREATE OR REPLACE VIEW console_ro.usage_events AS
SELECT
    tu.task_id,
    tu.created_at,
    a.workspace_id,
    w.name AS workspace_name,
    t.runtime_id,
    t.agent_id,
    a.name AS agent_name,
    t.issue_id,
    i.project_id,
    p.title AS project_name,
    COALESCE(t.initiator_user_id, t.originator_user_id) AS user_id,
    tu.provider,
    tu.model,
    tu.input_tokens,
    tu.output_tokens,
    tu.cache_read_tokens,
    tu.cache_write_tokens,
    tu.cost_usd_ticks,
    1::bigint AS task_count,
    1::bigint AS event_count
FROM task_usage tu
JOIN agent_task_queue t ON t.id = tu.task_id
JOIN agent a ON a.id = t.agent_id
JOIN workspace w ON w.id = a.workspace_id
LEFT JOIN issue i ON i.id = t.issue_id
LEFT JOIN project p ON p.id = i.project_id;

CREATE OR REPLACE VIEW console_ro.activity_log AS
SELECT
    al.id,
    al.workspace_id,
    w.name AS workspace_name,
    al.issue_id,
    al.actor_type,
    al.actor_id,
    al.action,
    al.created_at
FROM activity_log al
JOIN workspace w ON w.id = al.workspace_id;

-- Permissions: console_ro can only read the views above.
REVOKE ALL ON ALL TABLES IN SCHEMA console_ro FROM PUBLIC;
REVOKE ALL ON SCHEMA public FROM console_ro;
GRANT USAGE ON SCHEMA console_ro TO console_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA console_ro TO console_ro;
ALTER DEFAULT PRIVILEGES IN SCHEMA console_ro GRANT SELECT ON TABLES TO console_ro;
