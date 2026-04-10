const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function checkColumns() {
    // We can't query information_schema easily with anon key usually.
    // simpler: select one row and log keys.
    const { data: p, error: pe } = await supabase.from('profiles').select('*').limit(1);
    const { data: c, error: ce } = await supabase.from('clans').select('*').limit(1);

    console.log("Profiles Columns:", p ? Object.keys(p[0] || {}) : pe);
    console.log("Clans Columns:", c ? Object.keys(c[0] || {}) : ce);
}

checkColumns();
