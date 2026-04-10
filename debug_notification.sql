-- 1. Check if the notification was actually inserted for ANY user in the last 15 minutes
SELECT * FROM notifications 
WHERE title LIKE '%Turnuva Başlıyor%' 
AND created_at > (now() - interval '15 minutes')
LIMIT 5;

-- 2. Check Cron Run Details for the notification job
SELECT jobid, runid, command, status, return_message, start_time
FROM cron.job_run_details
WHERE command LIKE '%notify_fast_cup_starting%'
ORDER BY start_time DESC
LIMIT 5;

-- 3. Check Server Time to be absolutely sure
SELECT now() AS server_time;
