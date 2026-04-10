const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function verifyRobustSafeDelete() {
    console.log("🛡️ Verifying ROBUST Safe Delete Logic (Multiple Finals)...");

    try {
        // 1. Create Tournament
        const { data: t, error: tErr } = await supabase.from('tournaments')
            .insert([{ name: 'Robust Test Turnuvası', status: 'active', max_participants: 2 }])
            .select().single();
        if (tErr) throw tErr;
        console.log("✅ Created T:", t.id);

        // 2. Insert TWO Finished Finals (Duplicate scenario)
        const { data: fixtures } = await supabase.from('tournament_fixtures').insert([
            { tournament_id: t.id, stage: 'Final', status: 'finished', home_score: 1, away_score: 0, week: 0 },
            { tournament_id: t.id, stage: 'Final', status: 'finished', home_score: 2, away_score: 0, week: 1 }
        ]).select();
        console.log("✅ Created 2 Finals.");

        // 3. EXECUTE LOGIC (Simulation of updated dashboard code)
        console.log("🔄 Running Updated Logic...");

        // --- UPDATED LOGIC START ---
        const { data: finalMatches } = await supabase
            .from('tournament_fixtures')
            .select('*')
            .eq('tournament_id', t.id)
            .eq('stage', 'Final')
            .eq('status', 'finished');

        if (finalMatches && finalMatches.length > 0) {
            console.log(`   -> Found ${finalMatches.length} champions, archiving...`);

            let archiveId = null;
            const { data: archiveTourney } = await supabase
                .from('tournaments')
                .select('id')
                .eq('status', 'archived')
                .ilike('name', '%Geçmiş%')
                .limit(1)
                .maybeSingle(); // Changed from single()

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

            if (archiveId) {
                for (const match of finalMatches) {
                    await supabase
                        .from('tournament_fixtures')
                        .update({ tournament_id: archiveId })
                        .eq('id', match.id);
                    console.log(`   -> Moved match ${match.id} to Archive`);
                }
            }
        }
        // --- UPDATED LOGIC END ---

        // 4. Delete Tournament
        await supabase.from('tournament_participants').delete().eq('tournament_id', t.id);
        await supabase.from('tournament_fixtures').delete().eq('tournament_id', t.id);
        await supabase.from('tournaments').delete().eq('id', t.id);
        console.log("✅ Tournament Deleted.");

        // 5. Verify ALL matches exist
        let allSaved = true;
        for (const f of fixtures) {
            const { data: check } = await supabase.from('tournament_fixtures').select('*').eq('id', f.id).single();
            if (check) {
                console.log(`🏆 Saved: ${f.id} (Tournament: ${check.tournament_id})`);
            } else {
                console.error(`❌ LOST: ${f.id}`);
                allSaved = false;
            }
        }

        if (allSaved) console.log("🎉 SUCCESS: All champions preserved!");

    } catch (e) {
        console.error("FAIL:", e);
    }
}

verifyRobustSafeDelete();
