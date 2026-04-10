const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
    console.log("Creating NEW League tournament...");
    const { data: tourney, error: tErr } = await supabase
        .from('tournaments')
        .insert([{
            name: "Test Ligi (8 Oyuncu)",
            max_participants: 8,
            type: 'league',
            status: 'entry'
        }])
        .select()
        .single();

    if (tErr) {
        console.error("Error creating tournament:", tErr);
        return;
    }

    console.log(`Created tournament: ${tourney.name} (${tourney.id})`);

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

    await supabase.from('tournament_participants').insert(partEntries);

    console.log("Populating standings for league tournament...");
    const groupEntries = profiles.map(p => ({
        tournament_id: tourney.id,
        group_name: 'Lig',
        team_id: p.id,
        played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0
    }));

    const { error: gErr } = await supabase.from('tournament_groups').insert(groupEntries);

    if (gErr) {
        console.error("Error creating standings:", gErr);
    } else {
        // Set status to active
        await supabase.from('tournaments').update({ status: 'active' }).eq('id', tourney.id);
        console.log("Success! Test League tournament is now active with 8 players and standings table.");
    }
}

run();
