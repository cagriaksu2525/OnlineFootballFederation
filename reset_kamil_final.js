const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function surgicalReset() {
    console.log("SURGICAL RESET for Kamil...");
    const { data: t } = await supabase.from('tournaments').select('*').ilike('name', 'Kamil').single();
    if (!t) return console.log("Kamil not found");

    // 1. Get 8 participants
    const { data: participants } = await supabase.from('tournament_participants').select('profile_id').eq('tournament_id', t.id).limit(8);
    if (participants.length < 8) return console.log("Not enough participants:", participants.length);

    const ids = participants.map(p => p.profile_id);

    // 2. Clear all fixtures for this tournament
    await supabase.from('tournament_fixtures').delete().eq('tournament_id', t.id);

    // 3. Create 4 Quarter Finals
    for (let i = 0; i < 4; i++) {
        await supabase.from('tournament_fixtures').insert({
            tournament_id: t.id,
            stage: 'Çeyrek Final',
            week: i,
            home_team_id: ids[i * 2],
            away_team_id: ids[i * 2 + 1],
            status: 'scheduled'
        });
    }

    // 4. Create 2 Semi Finals (Empty)
    for (let i = 0; i < 2; i++) {
        await supabase.from('tournament_fixtures').insert({
            tournament_id: t.id,
            stage: 'Yarı Final',
            week: i,
            status: 'scheduled'
        });
    }

    // 5. Create 1 Final (Empty)
    await supabase.from('tournament_fixtures').insert({
        tournament_id: t.id,
        stage: 'Final',
        week: 0,
        status: 'scheduled'
    });

    console.log("SURGICAL RESET COMPLETED. Tournament is now fresh with 8 participants in Quarter Finals.");
}

surgicalReset();
