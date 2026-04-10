const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function checkAndFix() {
    console.log("Checking Kamil participants...");
    const { data: t } = await supabase.from('tournaments').select('id').eq('name', 'Kamil').single();
    if (!t) return;

    const { data: participants } = await supabase
        .from('tournament_participants')
        .select('profile_id, profiles(full_name, team_name)')
        .eq('tournament_id', t.id);

    console.log(`Found ${participants.length} participants.`);
    for (let i = 0; i < participants.length; i++) {
        const p = participants[i];
        if (!p.profiles?.full_name && !p.profiles?.team_name) {
            const nick = `Oyuncu ${i + 1}`;
            console.log(`Fixing NULL name for ID ${p.profile_id} -> ${nick}`);
            await supabase.from('profiles').update({ full_name: nick, team_name: nick }).eq('id', p.profile_id);
        }
    }

    console.log("Resetting Kamil tree to be PERFECT...");
    await supabase.from('tournament_fixtures').delete().eq('tournament_id', t.id);

    const pids = participants.slice(0, 8).map(x => x.profile_id);
    const fixes = [];

    // Çeyrek Final
    for (let i = 0; i < 4; i++) {
        fixes.push({
            tournament_id: t.id, home_team_id: pids[i * 2] || null, away_team_id: pids[i * 2 + 1] || null,
            stage: 'Çeyrek Final', week: i, status: 'scheduled'
        });
    }
    // Yarı Final
    for (let i = 0; i < 2; i++) {
        fixes.push({
            tournament_id: t.id, home_team_id: null, away_team_id: null,
            stage: 'Yarı Final', week: i, status: 'scheduled'
        });
    }
    // Final
    fixes.push({
        tournament_id: t.id, home_team_id: null, away_team_id: null,
        stage: 'Final', week: 0, status: 'scheduled'
    });

    await supabase.from('tournament_fixtures').insert(fixes);
    await supabase.from('tournaments').update({ status: 'active' }).eq('id', t.id);
    console.log("Done! Kamil is ready for a perfect demo.");
}

checkAndFix();
