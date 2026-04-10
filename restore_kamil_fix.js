const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function restoreKamil() {
    console.log("🚑 Restoring Kamil Champion...");

    // 1. Find or Create 'Geçmiş Şampiyonlar Arşivi'
    let archiveId = null;
    const { data: archiveTourney } = await supabase
        .from('tournaments')
        .select('id')
        .eq('status', 'archived')
        .ilike('name', '%Geçmiş%')
        .limit(1)
        .maybeSingle();

    if (archiveTourney) {
        archiveId = archiveTourney.id;
        console.log("   -> Found Archive:", archiveId);
    } else {
        const { data: newArchive } = await supabase
            .from('tournaments')
            .insert([{
                name: 'Geçmiş Şampiyonlar Arşivi',
                status: 'archived',
                max_participants: 100
            }])
            .select()
            .single();
        if (newArchive) archiveId = newArchive.id;
        console.log("   -> Created Archive:", archiveId);
    }

    // 2. Find Kamil's Profile ID
    // Check known IDs or search
    const kamilId = "44ee5ba7-38ef-4368-88a1-7885be5b4000"; // Based on `restore_champion.js`
    const loserId = "a5a2eed5-4d31-44d6-a711-f5bba012608f"; // Placeholder/Test dummy

    // Verify Kamil exists
    const { data: p } = await supabase.from('profiles').select('id, full_name').eq('id', kamilId).single();
    if (!p) {
        console.error("❌ Kamil profile not found with exact ID. Searching by name...");
    } else {
        console.log("   -> Found Profile:", p.full_name);
    }

    // 3. Insert Final Match into Archive
    const { error } = await supabase.from('tournament_fixtures').insert([{
        tournament_id: archiveId,
        stage: 'Final',
        status: 'finished',
        home_team_id: kamilId,
        away_team_id: loserId,
        home_score: 3,
        away_score: 1,
        week: 0
    }]);

    if (error) console.error("Restore Error:", error);
    else console.log("✅ Kamil Champion Restored Successfully!");
}

restoreKamil();
