const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function reconcile() {
    console.log("Reconciling Kamil Tournament Data...");
    const { data: t } = await supabase.from('tournaments').select('id').ilike('name', 'Kamil').single();
    if (!t) return console.log("Kamil not found");

    // 1. Ensure all participants have names
    const { data: participants } = await supabase.from('tournament_participants').select('profile_id').eq('tournament_id', t.id);
    for (let i = 0; i < participants.length; i++) {
        const pid = participants[i].profile_id;
        const { data: p } = await supabase.from('profiles').select('*').eq('id', pid).single();
        if (!p.full_name && !p.team_name) {
            const nick = `Oyuncu ${i + 1}`;
            console.log(`Setting nickname for ${pid} -> ${nick}`);
            await supabase.from('profiles').update({ full_name: nick, team_name: nick }).eq('id', pid);
        }
    }

    // 2. Re-calculate Bracket Progression based on current scores
    const stages = ['Çeyrek Final', 'Yarı Final'];
    const nextStageMap = { 'Çeyrek Final': 'Yarı Final', 'Yarı Final': 'Final' };

    for (const stage of stages) {
        const { data: fixtures } = await supabase.from('tournament_fixtures').select('*').eq('tournament_id', t.id).eq('stage', stage).eq('status', 'finished');

        for (const fix of fixtures) {
            let winnerId = null;
            if (fix.home_score > fix.away_score) winnerId = fix.home_team_id;
            else if (fix.away_score > fix.home_score) winnerId = fix.away_team_id;
            else winnerId = fix.home_team_id; // Tie break fallback

            if (winnerId) {
                const ns = nextStageMap[stage];
                const nw = Math.floor(fix.week / 2);
                const slot = fix.week % 2;
                const updateData = slot === 0 ? { home_team_id: winnerId } : { away_team_id: winnerId };

                console.log(`Updating ${ns} W${nw} Slot ${slot} with winner ${winnerId}`);
                await supabase.from('tournament_fixtures').update(updateData).eq('tournament_id', t.id).eq('stage', ns).eq('week', nw);
            }
        }
    }

    console.log("RECONCILE DONE.");
}

reconcile();
