SELECT event_object_table, trigger_name, event_manipulation, action_statement, action_timing
FROM information_schema.triggers
WHERE event_object_table = 'custom_league_participants' OR event_object_table = 'custom_league_fixtures';
