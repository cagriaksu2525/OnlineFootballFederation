require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
    const { data, error } = await supabase
        .from('clans')
        .select('*, captain:profiles!captain_id(phone_number, full_name, team_name)')
        .limit(1);

    if (error) {
        console.error("Error:", error);
    } else {
        console.log("Success:", JSON.stringify(data, null, 2));
    }
}
check();
