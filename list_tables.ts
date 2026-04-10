import { supabase } from './lib/supabase';

async function listTables() {
    console.log('--- TABLE LISTING ---');
    // We can't directly list tables easily without rpc or high privileges, 
    // but we can try common names to see which ones exist.
    const tables = [
        'federation_participants',
        'federation_participant',
        'league_participants',
        'custom_league_participants',
        'federation_teams',
        'federation_settings'
    ];

    for (const table of tables) {
        const { error } = await supabase.from(table).select('*', { count: 'exact', head: true }).limit(0);
        if (error) {
            console.log(`Table [${table}]: FAILED (${error.message}, code: ${error.code})`);
        } else {
            console.log(`Table [${table}]: EXISTS ✅`);
        }
    }
}

listTables();
