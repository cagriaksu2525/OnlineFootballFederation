const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function diagnose() {
    console.log("--- DIAGNOSIS STARTED ---");

    // 1. Try to set a role to 'kaptan' for a dummy ID to see the Exact Error
    // We won't actually change anything because the ID is fake, but we want to see if it catches a CONSTRAINT error
    // or if it returns count=0 (RLS).
    const { error, count } = await supabase
        .from('profiles')
        .update({ role: 'kaptan' })
        .eq('id', '00000000-0000-0000-0000-000000000000') // Fake ID
        .select();

    if (error) {
        console.log("UPDATE ERROR:", error);
        // code '23514' is Check Constraint
    } else {
        console.log("UPDATE result (dummy): No error, check constraint might be OK or RLS masked it.");
    }

    // 2. Check if we can fetch policies (needs admin/service key usually, but let's try via rpc if available, or just guess)
    // Since we don't have service key in env usually for client apps (only ANON), we rely on behavioral checks.

    // 3. Attempt to fetch a profile and see if 'role' is returned (Permissions check)
    const { data: profile } = await supabase.from('profiles').select('role').limit(1).single();
    if (profile) {
        console.log("Read access OK. Sample role:", profile.role);
    } else {
        console.log("Read access FAILED or table empty.");
    }

    console.log("--- DIAGNOSIS END ---");
}

diagnose();
