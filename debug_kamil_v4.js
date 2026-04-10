const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function debugV4() {
    console.log("=== DEBUG V4 ===");
    const { data: t } = await supabase.from('tournaments').select('*').ilike('name', 'Kamil').single();
    if (!t) return console.log("Kamil not found");

    const { data: qf } = await supabase.from('tournament_fixtures').select('*').eq('tournament_id', t.id).eq('stage', 'Çeyrek Final').order('week');

    console.log(`Found ${qf.length} QF matches.`);

    for (const fix of qf) {
        if (fix.home_score !== null && fix.away_score !== null) {
            const winnerId = fix.home_score > fix.away_score ? fix.home_team_id : fix.away_team_id;
            const nextStage = 'Yarı Final';
            const nextWeek = Math.floor(fix.week / 2);
            const slot = fix.week % 2;
            const updateData = slot === 0 ? { home_team_id: winnerId } : { away_team_id: winnerId };

            console.log(`Advancing winner of QF W${fix.week} to ${nextStage} W${nextWeek} Slot ${slot}`);

            const { error, count, data } = await supabase
                .from('tournament_fixtures')
                .update(updateData, { count: 'exact' })
                .eq('tournament_id', t.id)
                .eq('stage', nextStage)
                .eq('week', nextWeek)
                .select();

            if (error) console.error("ERROR:", error);
            else {
                console.log(`Update result: ${count} rows affected.`);
                if (count > 0) console.log(`New SF Data: H:${data[0].home_team_id}, A:${data[0].away_team_id}`);
            }
        }
    }
}

debugV4();
