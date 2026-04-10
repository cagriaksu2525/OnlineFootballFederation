-- 1. Check if the tournament was created for today
SELECT * FROM tournaments 
WHERE name LIKE 'Fast Cup ' || to_char(now() AT TIME ZONE 'UTC', 'DD/MM') || '%'
ORDER BY created_at DESC;

-- 2. Check Cron run details for the last 5 minutes
-- This will show if the create (00:38 UTC) and start (00:40 UTC) jobs ran successfully
SELECT jobid, runid, job_pid, database, username, command, status, return_message, start_time, end_time
FROM cron.job_run_details 
WHERE start_time > (now() - interval '15 minutes')
ORDER BY start_time DESC;

-- 3. Check if there are any pending jobs
SELECT * FROM cron.job;
