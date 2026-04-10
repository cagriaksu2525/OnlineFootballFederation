const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
    console.log("Fetching latest tournament...");
    const { data: tourneys, error: tErr } = await supabase
        .from('tournaments')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1);

    if (tErr || !tourneys || tourneys.length === 0) {
        console.error("No tournaments found.");
        return;
    }

    const tourney = tourneys[0];
    console.log(`Found tournament: ${tourney.name} (${tourney.id}) - Type: ${tourney.type}`);

    console.log("Fetching profiles...");
    const { data: profiles, error: pErr } = await supabase
        .from('profiles')
        .select('id, full_name')
        .limit(8);

    if (pErr || !profiles) {
        console.error("Error fetching profiles:", pErr);
        return;
    }

    console.log(`Adding ${profiles.length} participants...`);
    const partEntries = profiles.map(p => ({
        tournament_id: tourney.id,
        profile_id: p.id,
        status: 'confirmed'
    }));

    const { error: iErr } = await supabase
        .from('tournament_participants')
        .insert(partEntries);

    if (iErr) {
        console.log("Some participants might already exist, continuing...");
    }

    if (tourney.type === 'league') {
        console.log("Populating standings for league tournament...");
        const groupEntries = profiles.map(p => ({
            tournament_id: tourney.id,
            group_name: 'Lig',
            team_id: p.id,
            played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0
        }));

        await supabase.from('tournament_groups').delete().eq('tournament_id', tourney.id);
        const { error: gErr } = await supabase.from('tournament_groups').insert(groupEntries);

        if (gErr) {
            console.error("Error creating standings:", gErr);
        } else {
            // Set status to active
            await supabase.from('tournaments').update({ status: 'active' }).eq('id', tourney.id);
            console.log("Success! League tournament is now active with standings.");
        }
    } else {
        console.log("Non-league tournament, participants added.");
    }
}

run();
