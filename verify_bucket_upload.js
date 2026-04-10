const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function checkUpload() {
    console.log("Checking if 'proofs' bucket exists by attempting upload...");

    // Create a dummy file buffer
    const buffer = Buffer.from('test proof content');

    const { data, error } = await supabase.storage
        .from('proofs')
        .upload('test_check.txt', buffer, { upsert: true });

    if (error) {
        console.log("Upload failed. Error:", error.message);
        if (error.message.includes('Bucket not found')) {
            console.log("VERDICT: Bucket DEFINITELY does not exist.");
        } else if (error.message.includes('violates row-level security policy')) {
            console.log("VERDICT: Bucket exists but RLS prevents upload (or creation).");
        } else {
            console.log("VERDICT: Unknown error.");
        }
    } else {
        console.log("Upload SUCCESS! Bucket exists and is working.");
        // Cleanup
        await supabase.storage.from('proofs').remove(['test_check.txt']);
    }
}

checkUpload();
