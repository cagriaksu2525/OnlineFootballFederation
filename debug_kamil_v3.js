const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function debugV3() {
    console.log("=== DEBUG V3 ===");
    const { data: t } = await supabase.from('tournaments').select('*').ilike('name', 'Kamil').single();
    if (!t) return console.log("Kamil not found");

    const { data: fixes } = await supabase.from('tournament_fixtures').select('*').eq('tournament_id', t.id);
    console.log(`Found ${fixes.length} fixtures for Kamil`);

    const qf = fixes.filter(f => f.stage === 'Çeyrek Final');
    const sf = fixes.filter(f => f.stage === 'Yarı Final');
    const fin = fixes.filter(f => f.stage === 'Final');

    console.log(`QF: ${qf.length}, SF: ${sf.length}, Final: ${fin.length}`);

    // Try a manual progression for one match and LOG ERROR
    if (qf.length > 0 && sf.length > 0) {
        const firstQF = qf[0];
        console.log(`Testing progression for QF W${firstQF.week} -> SF W0 Slot 0`);
        const { error } = await supabase
            .from('tournament_fixtures')
            .update({ home_team_id: firstQF.home_team_id })
            .eq('tournament_id', t.id)
            .eq('stage', 'Yarı Final')
            .eq('week', 0);

        if (error) console.error("TEST PROGRESSION ERROR:", error);
        else console.log("TEST PROGRESSION SUCCESS (Local)");
    }
}

debugV3();
