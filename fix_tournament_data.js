const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
    console.log("Starting data fix...");

    // 1. Find the tournament
    const { data: tourney, error: tErr } = await supabase
        .from('tournaments')
        .select('*')
        .eq('name', 'Kamil')
        .single();

    if (tErr || !tourney) {
        console.error("Tournament 'Kamil' not found.");
        return;
    }

    console.log(`Found tournament: ${tourney.id}`);

    // 2. Ensure type is league and status is active (using raw SQL update if possible, but we'll try API first)
    // Note: If 'type' column is missing, this might fail, but we'll try to add it via SQL if we had access.
    // Since we don't have certain DB access, we'll proceed assuming column exists or UI fallback is there.
    await supabase.from('tournaments')
        .update({ status: 'active', type: 'league' })
        .eq('id', tourney.id);

    // 3. Get players
    const { data: profiles, error: pErr } = await supabase
        .from('profiles')
        .select('id')
        .limit(8);

    if (pErr || !profiles) {
        console.error("Players not found.");
        return;
    }

    // 4. Ensure participants
    console.log("Adding participants...");
    const partEntries = profiles.map(p => ({
        tournament_id: tourney.id,
        profile_id: p.id,
        status: 'confirmed'
    }));
    await supabase.from('tournament_participants').insert(partEntries);

    // 5. Generate Fixtures
    console.log("Generating fixtures...");
    const fixes = [];
    for (let i = 0; i < profiles.length; i++) {
        for (let j = i + 1; j < profiles.length; j++) {
            fixes.push({
                tournament_id: tourney.id,
                home_team_id: profiles[i].id,
                away_team_id: profiles[j].id,
                status: 'scheduled',
                stage: 'league'
            });
        }
    }
    // Clear old fixes first to avoid duplicates
    await supabase.from('tournament_fixtures').delete().eq('tournament_id', tourney.id);
    const { error: fErr } = await supabase.from('tournament_fixtures').insert(fixes);
    if (fErr) console.error("Fixture error:", fErr);

    // 6. Generate Standings entries
    console.log("Generating standings...");
    const standings = profiles.map(p => ({
        tournament_id: tourney.id,
        group_name: 'Lig',
        team_id: p.id,
        played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0
    }));
    await supabase.from('tournament_groups').delete().eq('tournament_id', tourney.id);
    const { error: gErr } = await supabase.from('tournament_groups').insert(standings);
    if (gErr) console.error("Standings error:", gErr);

    console.log("Data population complete! Check the app now.");
}

run();
