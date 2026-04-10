const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function verifySafeDelete() {
    console.log("🚀 Verifying Safe Delete Logic...");

    try {
        // 1. Create a Test Tournament
        const { data: t, error: tErr } = await supabase.from('tournaments')
            .insert([{ name: 'Silinecek Test Turnuvası', status: 'active', max_participants: 2 }])
            .select()
            .single();

        if (tErr) throw tErr;
        console.log("✅ Created Tournament:", t.id);

        // 2. Add Participants (Using existing profiles for simplicity, or dummy IDs if allowed)
        // Ideally we need valid profile IDs. I'll pick two from the DB.
        const { data: profiles } = await supabase.from('profiles').select('id').limit(2);
        if (!profiles || profiles.length < 2) throw new Error("Not enough profiles for test.");

        const p1 = profiles[0].id;
        const p2 = profiles[1].id;

        // 3. Create a Finished Final Match (Champion)
        const { data: m, error: mErr } = await supabase.from('tournament_fixtures')
            .insert([{
                tournament_id: t.id,
                stage: 'Final',
                status: 'finished',
                home_team_id: p1,
                away_team_id: p2,
                home_score: 5,
                away_score: 2,
                week: 0
            }])
            .select()
            .single();

        if (mErr) throw mErr;
        console.log("✅ Created Final Match (Champion):", m.id, "Winner:", p1);

        // --- SIMULATE CLIENT-SIDE LOGIC ---
        console.log("🔄 Running Safe Delete Logic...");

        // A. Check for Champion
        const { data: finalMatch } = await supabase
            .from('tournament_fixtures')
            .select('*')
            .eq('tournament_id', t.id)
            .eq('stage', 'Final')
            .eq('status', 'finished')
            .single();

        if (finalMatch) {
            console.log("   -> Champion found. Archiving...");

            // B. Find/Create Archive
            let archiveId = null;
            const { data: archiveTourney } = await supabase
                .from('tournaments')
                .select('id')
                .eq('status', 'archived')
                .ilike('name', '%Geçmiş%')
                .limit(1)
                .single();

            if (archiveTourney) {
                archiveId = archiveTourney.id;
            } else {
                const { data: newArchive } = await supabase
                    .from('tournaments')
                    .insert([{
                        name: 'Geçmiş Şampiyonlar Arşivi',
                        status: 'archived',
                        max_participants: 1000
                    }])
                    .select()
                    .single();
                if (newArchive) archiveId = newArchive.id;
            }

            // C. Move Match
            if (archiveId) {
                await supabase
                    .from('tournament_fixtures')
                    .update({ tournament_id: archiveId })
                    .eq('id', finalMatch.id);
                console.log("   -> Moved match to Archive:", archiveId);
            }
        }

        // D. Delete Original Tournament
        // Clean up children first (mimicking cascading delete or manual cleanup)
        await supabase.from('tournament_participants').delete().eq('tournament_id', t.id);
        await supabase.from('tournament_fixtures').delete().eq('tournament_id', t.id); // This deletes NON-archived matches

        const { error: delErr } = await supabase.from('tournaments').delete().eq('id', t.id);
        if (delErr) throw delErr;

        console.log("✅ Tournament Deleted.");

        // --- VERIFY ---
        const { data: checkMatch } = await supabase.from('tournament_fixtures').select('*').eq('id', m.id).single();
        if (checkMatch) {
            console.log("🏆 SUCCESS: Champion match still exists!");
            console.log("   New Tournament ID:", checkMatch.tournament_id);
        } else {
            console.error("❌ FAILED: Champion match was deleted!");
        }

    } catch (error) {
        console.error("Test Failed:", error);
    }
}

verifySafeDelete();
