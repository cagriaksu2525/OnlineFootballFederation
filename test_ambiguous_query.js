const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function checkQuery() {
    console.log("Testing profiles query...");
    // We need a user ID. Let's try to find one.
    const { data: users } = await supabase.from('profiles').select('id').limit(1);
    if (!users || users.length === 0) {
        console.log("No users found to test.");
        return;
    }
    const userId = users[0].id;
    console.log("Testing with user:", userId);

    const { data, error } = await supabase
        .from('profiles')
        .select('*, clans(*)') // This is the suspicious query
        .eq('id', userId)
        .single();

    if (error) {
        console.error("QUERY FAILED:", error);
    } else {
        console.log("Query success! Data:", data ? "Found" : "Null");
    }
}

checkQuery();
