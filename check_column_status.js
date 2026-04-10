const { createClient } = require('@supabase/supabase-client');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkColumn() {
    // We'll try to insert a dummy (it will fail if column missing or due to RLS, but the error message is what we want)
    const { data, error } = await supabase
        .from('custom_leagues')
        .select('participant_limit')
        .limit(1);

    if (error) {
        console.error('Error fetching participant_limit:', error.message);
        if (error.message.includes('column "participant_limit" does not exist')) {
            console.log('COLUMN_MISSING');
        }
    } else {
        console.log('COLUMN_EXISTS');
        console.log('Data sample:', data);
    }
}

checkColumn();
