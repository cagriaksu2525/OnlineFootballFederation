const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkState() {
    console.log("🔍 Checking Champions State...");

    // 1. Check for Archive Tournament
    const { data: archives } = await supabase.from('tournaments').select('*').eq('status', 'archived');
    console.log(`\n📂 Archives Found: ${archives ? archives.length : 0}`);
    if (archives) archives.forEach(a => console.log(` - [${a.id}] ${a.name}`));

    // 2. Check for Finished Finals (Champions)
    const { data: finals } = await supabase
        .from('tournament_fixtures')
        .select(`
            id, tournament_id, home_score, away_score, status,
            home:profiles!home_team_id(full_name, team_name),
            away:profiles!away_team_id(full_name, team_name),
            tournament:tournaments(name)
        `)
        .eq('stage', 'Final')
        .eq('status', 'finished');

    console.log(`\n🏆 Champions Found (Finished Finals): ${finals ? finals.length : 0}`);

    if (finals) {
        finals.forEach(f => {
            const winner = f.home_score > f.away_score ? f.home : f.away;
            const winnerName = winner ? (winner.team_name || winner.full_name) : "Unknown";
            const tourneyName = f.tournament ? f.tournament.name : "Deleted/Unknown";
            console.log(` - Winner: ${winnerName} (Tourney: ${tourneyName}) [Match ID: ${f.id}]`);
        });
    }

    // 3. Check for specific "Kamil" tournament if relevant
    const { data: kamil } = await supabase.from('tournaments').select('*').ilike('name', '%Kamil%');
    console.log(`\n🔎 'Kamil' Tournaments: ${kamil ? kamil.length : 0}`);
    if (kamil && kamil.length > 0) console.log(kamil);

}

checkState();
