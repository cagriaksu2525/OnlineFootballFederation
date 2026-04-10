const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

const WINNER_ID = 'ccd620e6-d025-4386-8d9e-f4c13f670bc9'; // Alp3raksu
const LOSER_ID = 'a5a2eed5-4d31-44d6-a711-f5bba012608f'; // Efootball Federation

async function run() {
    console.log("Test Turnuvası oluşturuluyor...");

    // 1. Create Tournament
    const { data: tourney, error: tErr } = await supabase
        .from('tournaments')
        .insert([{
            name: 'SİL BENİ (Test)',
            status: 'active',
            max_participants: 2
        }])
        .select()
        .single();

    if (tErr) { console.error("Create Error:", tErr); return; }
    console.log("Turnuva oluşturuldu:", tourney.id);

    // 2. Create Finished Final Match
    const { error: fErr } = await supabase.from('tournament_fixtures').insert([{
        tournament_id: tourney.id,
        home_team_id: WINNER_ID,
        away_team_id: LOSER_ID,
        home_score: 5,
        away_score: 0,
        status: 'finished',
        stage: 'Final',
        week: 0
    }]);

    if (fErr) console.error("Match Create Error:", fErr);
    else console.log("Final maçı oluşturuldu. Şampiyon: Alp3raksu");
}

run();
