const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

const WINNER_ID = 'a5a2eed5-4d31-44d6-a711-f5bba012608f'; // Efootball Federation
const LOSER_ID = 'f3ff07f8-6688-4b78-81a2-6387dd8c4b24'; // Alper

async function run() {
    console.log("Başlatılıyor...");

    // 1. Ensure History Tournament Exists
    let { data: historyTourney } = await supabase
        .from('tournaments')
        .select('id')
        .eq('name', 'ŞAMPİYONLAR TARİHÇESİ (SİLME)')
        .single();

    if (!historyTourney) {
        console.log("Tarihçe turnuvası oluşturuluyor...");
        const { data: newHist, error: hErr } = await supabase
            .from('tournaments')
            .insert([{
                name: 'ŞAMPİYONLAR TARİHÇESİ (SİLME)',
                status: 'archived',
                max_participants: 1000
            }])
            .select()
            .single();
        if (hErr) { console.error("History Create Error:", hErr); return; }
        historyTourney = newHist;
    }

    // 2. RESTORE LOST CHAMPION (Insert 1 match into History)
    console.log("Eski şampiyonluk geri getiriliyor...");
    await supabase.from('tournament_fixtures').insert([{
        tournament_id: historyTourney.id,
        home_team_id: WINNER_ID,
        away_team_id: LOSER_ID,
        home_score: 3,
        away_score: 0,
        status: 'finished',
        stage: 'Final',
        week: 0
    }]);

    // 3. CREATE TEST TOURNAMENT (Active, with a Finished Final)
    console.log("Test Turnuvası oluşturuluyor...");
    const { data: testTourney, error: tErr } = await supabase
        .from('tournaments')
        .insert([{
            name: 'Test Turnuvası (SİL)',
            status: 'active',
            max_participants: 2,
            type: 'knockout'
        }])
        .select()
        .single();

    if (tErr) { console.error("Test Tourney Create Error:", tErr); return; }

    // Insert Final Match for Test
    await supabase.from('tournament_fixtures').insert([{
        tournament_id: testTourney.id,
        home_team_id: WINNER_ID,
        away_team_id: LOSER_ID,
        home_score: 5,
        away_score: 0,
        status: 'finished', // IMPORTANT: Must be finished to have a winner
        stage: 'Final',
        week: 0
    }]);

    console.log("✅ İşlem Tamam!");
    console.log("1. Eski kupanız geri geldi.");
    console.log("2. 'Test Turnuvası (SİL)' oluşturuldu.");
}

run();
