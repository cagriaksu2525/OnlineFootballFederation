
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Supabase URL or Key missing in .env");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkAvatars() {
    console.log("Checking profiles table...");

    const { data: profiles, error } = await supabase
        .from('profiles')
        .select('id, full_name, team_name, avatar_url')
        .limit(10); // Check first 10

    if (error) {
        console.error("Error fetching profiles:", error);
        return;
    }

    if (!profiles || profiles.length === 0) {
        console.log("No profiles found.");
        return;
    }

    console.log(`Found ${profiles.length} profiles.`);
    let hasAvatars = false;
    profiles.forEach(p => {
        console.log(`- ${p.full_name || p.team_name}: ${p.avatar_url ? p.avatar_url : 'NO AVATAR URL'}`);
        if (p.avatar_url) hasAvatars = true;
    });

    if (hasAvatars) {
        console.log("\nSome profiles have avatars. The data seems to exist.");
    } else {
        console.log("\nNo avatars found in the first 10 profiles. Maybe that's why they don't show up?");
    }
}

checkAvatars();
