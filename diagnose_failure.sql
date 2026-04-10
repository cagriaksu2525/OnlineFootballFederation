-- 1. Check Server Time (Critical for Cron)
SELECT now() AS server_time, current_setting('TIMEZONE') AS timezone;

-- 2. Check Cron History (Why did it fail?)
SELECT 
    start_time, 
    end_time, 
    jobid, 
    status, 
    return_message 
FROM cron.job_run_details 
ORDER BY start_time DESC 
LIMIT 5;

-- 3. Check Tournaments Table
SELECT id, name, status, created_at 
FROM tournaments 
ORDER BY created_at DESC 
LIMIT 5;

-- 4. Check Scheduled Jobs
SELECT jobid, jobname, schedule, command, active 
FROM cron.job;
