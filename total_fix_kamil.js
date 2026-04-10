const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function totalFix() {
    console.log("Starting TOTAL FIX for Kamil...");
    const { data: t } = await supabase.from('tournaments').select('*').ilike('name', 'Kamil').single();
    if (!t) return console.log("Kamil not found");

    // 1. Ensure tournament is active
    await supabase.from('tournaments').update({ status: 'active' }).eq('id', t.id);

    // 2. Fix Profil names for participants
    const { data: participants } = await supabase.from('tournament_participants').select('profile_id').eq('tournament_id', t.id);
    for (let i = 0; i < participants.length; i++) {
        const pid = participants[i].profile_id;
        const { data: p } = await supabase.from('profiles').select('*').eq('id', pid).single();
        if (!p.full_name || !p.team_name) {
            const name = `Oyuncu ${i + 1}`;
            console.log(`Fixing profile ${pid} -> ${name}`);
            await supabase.from('profiles').update({ full_name: name, team_name: name }).eq('id', pid);
        }
    }

    // 3. Process all finished matches to ensure progression
    const { data: fixtures } = await supabase.from('tournament_fixtures').select('*').eq('tournament_id', t.id).eq('status', 'finished');

    const nextStageMap = {
        'Çeyrek Final': 'Yarı Final',
        'Yarı Final': 'Final'
    };

    for (const fix of fixtures) {
        // Enforce a winner (knockout rules)
        let winnerId = null;
        if (fix.home_score > fix.away_score) winnerId = fix.home_team_id;
        else if (fix.away_score > fix.home_score) winnerId = fix.away_team_id;
        else {
            // Draw? Force home team to advance for now to unblock
            winnerId = fix.home_team_id;
            console.log(`Draw in ${fix.stage} W${fix.week}, forcing Home team to advance.`);
        }

        if (winnerId) {
            const nextStage = nextStageMap[fix.stage];
            if (nextStage) {
                const nextWeek = Math.floor(fix.week / 2);
                const slot = fix.week % 2;
                const updateData = slot === 0 ? { home_team_id: winnerId } : { away_team_id: winnerId };

                console.log(`Advancing ${winnerId} to ${nextStage} W${nextWeek} Slot ${slot}`);
                await supabase.from('tournament_fixtures').update(updateData).eq('tournament_id', t.id).eq('stage', nextStage).eq('week', nextWeek);
            }
        }
    }

    console.log("TOTAL FIX COMPLETED.");
}

totalFix();
