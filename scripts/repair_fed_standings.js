const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function repairStandings() {
    const affectedTeamIds = [
        '77c5705a-8bfe-46f2-8959-708a49a26467', // Algan_60
        '49454130-9b4e-4f05-891d-06892e8a1564'  // bcb_mehmet
    ];

    console.log("Repairing standings for affected teams...");

    // 1. Fetch ALL finished and pending fixtures
    const { data: allFixtures, error: fError } = await supabase
        .from('fixtures')
        .select('*');

    if (fError) {
        console.error("Error fetching fixtures:", fError.message);
        return;
    }

    for (const teamId of affectedTeamIds) {
        console.log(`\nProcessing Team ID: ${teamId}`);
        
        // Filter in JS to avoid 'or' filter issues
        const teamFixtures = allFixtures.filter(f => 
            (f.home_team_id === teamId || f.away_team_id === teamId) && f.status === 'finished'
        );

        console.log(`Found ${teamFixtures.length} finished fixtures for this team.`);

        let played = 0;
        let won = 0;
        let drawn = 0;
        let lost = 0;
        let gf = 0;
        let ga = 0;
        let points = 0;

        teamFixtures.forEach(match => {
            played++;
            const isHome = match.home_team_id === teamId;
            const hScore = match.home_score || 0;
            const aScore = match.away_score || 0;

            if (isHome) {
                gf += hScore;
                ga += aScore;
                if (hScore > aScore) { won++; points += 3; }
                else if (hScore === aScore) { drawn++; points += 1; }
                else { lost++; }
            } else {
                gf += aScore;
                ga += hScore;
                if (aScore > hScore) { won++; points += 3; }
                else if (aScore === hScore) { drawn++; points += 1; }
                else { lost++; }
            }
        });

        console.log(`Recalculated Stats -> Played: ${played}, Won: ${won}, Drawn: ${drawn}, Lost: ${lost}, GF: ${gf}, GA: ${ga}, Points: ${points}`);

        // 2. Update federation_teams with correct stats
        const { error: uError } = await supabase
            .from('federation_teams')
            .update({
                played,
                won,
                drawn,
                lost,
                goals_for: gf,
                goals_against: ga,
                points
            })
            .eq('id', teamId);

        if (uError) {
            console.error(`Error updating team ${teamId}:`, uError.message);
        } else {
            console.log(`Team ${teamId} statistics successfully repaired! ✅`);
        }
    }
}

repairStandings();
