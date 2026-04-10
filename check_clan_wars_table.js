const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function check() {
    console.log("Checking clan_wars table...");
    const { count, error } = await supabase.from('clan_wars').select('*', { count: 'exact', head: true });

    if (error) {
        if (error.code === '42P01') { // undefined_table
            console.log("MISSING: Table clan_wars does not exist.");
        } else {
            console.log("ERROR: " + error.message);
        }
    } else {
        console.log("EXISTS: Table found.");
    }
}

check();
