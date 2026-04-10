const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function fixProgression() {
    console.log("Fixing progression for Kamil...");
    const { data: t } = await supabase.from('tournaments').select('id').eq('name', 'Kamil').single();
    if (!t) return console.log("Kamil not found");

    const { data: f } = await supabase.from('tournament_fixtures').select('*').eq('tournament_id', t.id).eq('stage', 'Çeyrek Final').eq('status', 'finished');

    const nextStageMap = {
        'Son 32': 'Son 16',
        'Son 16': 'Çeyrek Final',
        'Çeyrek Final': 'Yarı Final',
        'Yarı Final': 'Final'
    };

    for (const fix of f) {
        const winnerId = fix.home_score > fix.away_score ? fix.home_team_id : fix.away_team_id;
        if (winnerId) {
            const nextStage = nextStageMap[fix.stage];
            const nextWeek = Math.floor(fix.week / 2);
            const slot = fix.week % 2;
            const updateData = slot === 0 ? { home_team_id: winnerId } : { away_team_id: winnerId };

            console.log(`Advancing ${winnerId} window ${fix.stage} Week ${fix.week} -> ${nextStage} Week ${nextWeek} Slot ${slot === 0 ? 'Home' : 'Away'}`);

            await supabase.from('tournament_fixtures')
                .update(updateData)
                .eq('tournament_id', t.id)
                .eq('stage', nextStage)
                .eq('week', nextWeek);
        }
    }
    console.log("Done fixing progression.");
}

fixProgression();
