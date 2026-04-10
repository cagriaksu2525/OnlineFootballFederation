const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function repair() {
    console.log("Starting repair of missing representative IDs...");

    // 1. Fetch fixtures with missing team IDs for Clan tournaments
    const { data: fixtures, error: fixErr } = await supabase
        .from('tournament_fixtures')
        .select('id, tournament_id, home_clan_id, away_clan_id, home_team_id, away_team_id')
        .or('home_team_id.is.null,away_team_id.is.null');

    if (fixErr) {
        console.error("Error fetching fixtures:", fixErr);
        return;
    }

    console.log(`Found ${fixtures.length} fixtures to check.`);

    for (const fix of fixtures) {
        const updates = {};

        // Find representative for home clan
        if (!fix.home_team_id && fix.home_clan_id) {
            const { data: p } = await supabase
                .from('tournament_participants')
                .select('profile_id')
                .eq('tournament_id', fix.tournament_id)
                .eq('clan_id', fix.home_clan_id)
                .limit(1)
                .single();
            if (p) updates.home_team_id = p.profile_id;
        }

        // Find representative for away clan
        if (!fix.away_team_id && fix.away_clan_id) {
            const { data: p } = await supabase
                .from('tournament_participants')
                .select('profile_id')
                .eq('tournament_id', fix.tournament_id)
                .eq('clan_id', fix.away_clan_id)
                .limit(1)
                .single();
            if (p) updates.away_team_id = p.profile_id;
        }

        if (Object.keys(updates).length > 0) {
            const { error: updErr } = await supabase
                .from('tournament_fixtures')
                .update(updates)
                .eq('id', fix.id);

            if (updErr) {
                console.error(`Error updating fixture ${fix.id}:`, updErr);
            } else {
                console.log(`Updated fixture ${fix.id} with ${JSON.stringify(updates)}`);
            }
        }
    }

    console.log("Repair finished.");
}

repair();
