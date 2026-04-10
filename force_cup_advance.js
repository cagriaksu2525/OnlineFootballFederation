const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const envPath = './.env';
let SUPABASE_URL = '';
let SUPABASE_ANON_KEY = '';

if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    const urlMatch = envContent.match(/EXPO_PUBLIC_SUPABASE_URL=(.*)/);
    const keyMatch = envContent.match(/EXPO_PUBLIC_SUPABASE_ANON_KEY=(.*)/);
    if (urlMatch) SUPABASE_URL = urlMatch[1].trim();
    if (keyMatch) SUPABASE_ANON_KEY = keyMatch[1].trim();
} else {
    // Fallback from db_check.js
    SUPABASE_URL = 'https://dlquyfscokvgtckbcudj.supabase.co';
    SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function advanceCups() {
    console.log("Checking for cups that need to advance...");

    // Get all custom cups
    const { data: leagues, error: le } = await supabase.from('custom_leagues').select('*').eq('type', 'cup');
    if (le) { console.error(le); return; }

    for (const league of leagues) {
        console.log(`\nChecking Cup: ${league.name} (ID: ${league.id})`);

        const { data: fixtures, error: fe } = await supabase.from('custom_league_fixtures').select('*').eq('league_id', league.id);
        if (fe) { console.error(fe); continue; }

        if (!fixtures || fixtures.length === 0) {
            console.log("  No matches found.");
            continue;
        }

        const maxWeek = Math.max(...fixtures.map(f => f.week));
        console.log(`  Current Max Week: ${maxWeek}`);

        const currentWeekFixtures = fixtures.filter(f => f.week === maxWeek);
        const allFinished = currentWeekFixtures.every(f => f.status === 'finished');

        console.log(`  Week ${maxWeek} Matches: ${currentWeekFixtures.length}`);
        console.log(`  All finished? ${allFinished}`);

        if (allFinished) {
            // Check if next week already exists
            const nextWeekExists = fixtures.some(f => f.week === maxWeek + 1);
            if (nextWeekExists) {
                console.log(`  Next week (${maxWeek + 1}) matches already exist. Skipping.`);
                continue;
            }

            console.log(`  -> Advancing Cup to week ${maxWeek + 1}...`);

            // Get winners
            const sortedFixtures = currentWeekFixtures.sort((a, b) => a.id.localeCompare(b.id)); // keep same bracket order match
            const winners = [];
            for (const match of sortedFixtures) {
                if (match.home_score > match.away_score) winners.push(match.home_profile_id);
                else winners.push(match.away_profile_id);
            }

            let matchCount = winners.length / 2;
            let stageName = '';
            if (matchCount >= 32) stageName = 'Son 64';
            else if (matchCount >= 16) stageName = 'Son 32';
            else if (matchCount >= 8) stageName = 'Son 16';
            else if (matchCount >= 4) stageName = 'Çeyrek Final';
            else if (matchCount >= 2) stageName = 'Yarı Final';
            else if (matchCount === 1) stageName = 'Final';
            else {
                console.log("  Cup has ended (Champion determined).");
                continue;
            }

            console.log(`  New Stage: ${stageName} with ${matchCount} matches.`);

            const newFixtures = [];
            for (let i = 0; i < matchCount; i++) {
                newFixtures.push({
                    league_id: league.id,
                    home_profile_id: winners[2 * i],
                    away_profile_id: winners[2 * i + 1],
                    week: maxWeek + 1,
                    stage: stageName,
                    status: 'scheduled'
                });
            }

            const { error: insertError } = await supabase.from('custom_league_fixtures').insert(newFixtures);
            if (insertError) {
                console.error("  Error inserting next round:", insertError);
            } else {
                console.log("  Successfully created next round!");
            }
        }
    }
}

advanceCups();
