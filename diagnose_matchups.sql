-- 1. Get the latest 'Fast Cup' tournament
SELECT id, name, status, created_at, max_participants 
FROM tournaments 
WHERE name LIKE 'Fast Cup%' 
ORDER BY created_at DESC 
LIMIT 1;

-- 2. Check how many participants are in it
SELECT count(*) as participant_count 
FROM tournament_participants 
WHERE tournament_id = (SELECT id FROM tournaments WHERE name LIKE 'Fast Cup%' ORDER BY created_at DESC LIMIT 1);

-- 3. Check if any fixtures were created
SELECT count(*) as fixture_count, stage, status 
FROM tournament_fixtures 
WHERE tournament_id = (SELECT id FROM tournaments WHERE name LIKE 'Fast Cup%' ORDER BY created_at DESC LIMIT 1)
GROUP BY stage, status;

-- 4. Check Cron Logs for the start job
SELECT start_time, command, status, return_message 
FROM cron.job_run_details 
WHERE command LIKE '%start_daily_fast_tournament%' 
ORDER BY start_time DESC 
LIMIT 3;
