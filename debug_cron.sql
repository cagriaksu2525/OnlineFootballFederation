-- 1. Check if jobs are scheduled
SELECT * FROM cron.job;

-- 2. Check run details (logs) for the last few runs
-- This table exists if pg_cron is fully set up
SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;

-- 3. Check if the tournament was actually created but maybe not visible?
SELECT * FROM tournaments WHERE name LIKE 'Fast Cup%' ORDER BY created_at DESC LIMIT 5;

-- 4. Try to manually run the creation function to see if it errors
-- Uncomment the line below to test manually if needed, but for now just checking logs.
-- SELECT create_daily_fast_tournament();
