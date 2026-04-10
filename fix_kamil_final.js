const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function fixKamil() {
    console.log("Fixing Kamil tournament...");
    const { data: t } = await supabase.from('tournaments').select('*').eq('name', 'Kamil').single();
    if (!t) return console.error("Kamil not found");

    // 1. Fix participants (keep top 8)
    const { data: p, error: pErr } = await supabase.from('tournament_participants').select('id').eq('tournament_id', t.id);
    if (pErr) return console.error("P error:", pErr);
    if (!p) return console.error("No participants found");
    if (p.length > 8) {
        const toDelete = p.slice(8).map(x => x.id);
        await supabase.from('tournament_participants').delete().in('id', toDelete);
        console.log(`Deleted ${toDelete.length} extra participants.`);
    }

    // 2. Clear fixtures and re-generate clean 8-team tree
    await supabase.from('tournament_fixtures').delete().eq('tournament_id', t.id);

    const { data: freshP } = await supabase.from('tournament_participants').select('profile_id').eq('tournament_id', t.id);
    const pids = freshP ? freshP.map(x => x.profile_id) : [];

    const fixes = [];
    // Çeyrek Final
    for (let i = 0; i < 4; i++) {
        fixes.push({
            tournament_id: t.id,
            home_team_id: pids[i * 2] || null,
            away_team_id: pids[i * 2 + 1] || null,
            stage: 'Çeyrek Final',
            week: i,
            status: 'scheduled'
        });
    }
    // Yarı Final
    for (let i = 0; i < 2; i++) {
        fixes.push({
            tournament_id: t.id,
            home_team_id: null,
            away_team_id: null,
            stage: 'Yarı Final',
            week: i,
            status: 'scheduled'
        });
    }
    // Final
    fixes.push({
        tournament_id: t.id,
        home_team_id: null,
        away_team_id: null,
        stage: 'Final',
        week: 0,
        status: 'scheduled'
    });

    const { error: insErr } = await supabase.from('tournament_fixtures').insert(fixes);
    if (insErr) console.error("Insert error:", insErr);

    await supabase.from('tournaments').update({ status: 'active' }).eq('id', t.id);
    console.log("Kamil tournament fixed and active with 8 participants.");
}

fixKamil();
