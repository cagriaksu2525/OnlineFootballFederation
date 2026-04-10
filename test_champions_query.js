const { createClient } = require('@supabase/supabase-js');

// Config from other files
const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkChampions() {
    console.log("Fetching champions...");

    // Fetch all FINAL matches that are FINISHED
    const { data: finals, error } = await supabase
        .from('tournament_fixtures')
        .select(`
            id,
            home_score,
            away_score,
            home:profiles!home_team_id(id, team_name, full_name),
            away:profiles!away_team_id(id, team_name, full_name)
        `)
        .eq('stage', 'Final')
        .eq('status', 'finished');

    if (error) {
        console.error("Error:", error);
        return;
    }

    console.log(`Found ${finals.length} finished finals.`);

    const winners = {};

    finals.forEach(match => {
        let winner = null;
        if (match.home_score > match.away_score) winner = match.home;
        else if (match.away_score > match.home_score) winner = match.away;

        if (winner) {
            if (!winners[winner.id]) {
                winners[winner.id] = {
                    ...winner,
                    count: 0
                };
            }
            winners[winner.id].count++;
        }
    });

    const sortedWinners = Object.values(winners).sort((a, b) => b.count - a.count);
    console.log("Champions Leaderboard:", JSON.stringify(sortedWinners, null, 2));
}

checkChampions();
