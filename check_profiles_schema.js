const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function checkProfilesSchema() {
    const { data, error } = await supabase.from('profiles').select('*').limit(1);
    if (error) {
        console.error('Error fetching profiles:', error);
        return;
    }
    if (data && data.length > 0) {
        console.log('Profile columns:', Object.keys(data[0]));
    } else {
        console.log('No profiles found to check schema.');
    }
}

checkProfilesSchema();
