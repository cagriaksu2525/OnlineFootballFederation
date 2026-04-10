const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
    process.env.EXPO_PUBLIC_SUPABASE_URL,
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
);

async function checkSchema() {
    console.log("Checking columns for Champions League support...");

    // Check custom_leagues for type 'champions' consistency
    const { data: leagues, error: lErr } = await supabase.from('custom_leagues').select('*').limit(1);
    const hasType = leagues && leagues.length > 0 ? 'type' in leagues[0] : false;
    console.log("- custom_leagues has 'type' column:", hasType);

    // Check participants for group_name
    const { data: parts, error: pErr } = await supabase.from('custom_league_participants').select('*').limit(1);
    const hasGroupNameP = parts && parts.length > 0 ? 'group_name' in parts[0] : false;
    console.log("- custom_league_participants has 'group_name' column:", hasGroupNameP);

    // Check fixtures for group_name and stage
    const { data: fixes, error: fErr } = await supabase.from('custom_league_fixtures').select('*').limit(1);
    const hasGroupNameF = fixes && fixes.length > 0 ? 'group_name' in fixes[0] : false;
    const hasStage = fixes && fixes.length > 0 ? 'stage' in fixes[0] : false;
    console.log("- custom_league_fixtures has 'group_name' column:", hasGroupNameF);
    console.log("- custom_league_fixtures has 'stage' column:", hasStage);

    if (!hasGroupNameP || !hasGroupNameF || !hasStage) {
        console.log("\n[ACTION REQUIRED] Please run the following SQL in Supabase Dashboard:");
        console.log(`
ALTER TABLE public.custom_league_participants ADD COLUMN IF NOT EXISTS group_name TEXT;
ALTER TABLE public.custom_league_fixtures ADD COLUMN IF NOT EXISTS group_name TEXT;
ALTER TABLE public.custom_league_fixtures ADD COLUMN IF NOT EXISTS stage TEXT DEFAULT 'league';
ALTER TABLE public.custom_leagues DROP CONSTRAINT IF EXISTS custom_leagues_type_check;
ALTER TABLE public.custom_leagues ADD CONSTRAINT custom_leagues_type_check CHECK (type IN ('league', 'cup', 'champions'));
        `);
    } else {
        console.log("\nSchema is ready for Champions League!");
    }
}

checkSchema();
