const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

// Try to use service role key if available in env, otherwise anon key (likely to fail for bucket creation if not admin)
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function createBucket() {
    console.log("Attempting to create 'proofs' bucket...");

    // Check if exists first
    const { data: buckets } = await supabase.storage.listBuckets();
    if (buckets && buckets.find(b => b.name === 'proofs')) {
        console.log("Bucket 'proofs' already exists.");
        return;
    }

    const { data, error } = await supabase.storage.createBucket('proofs', {
        public: true,
        allowedMimeTypes: ['image/jpeg', 'image/png'],
        fileSizeLimit: 5242880 // 5MB
    });

    if (error) {
        console.error('Error creating bucket:', error);
        console.log("\nIf this failed due to permissions, please go to your Supabase Dashboard -> Storage -> Create a new public bucket named 'proofs'.");
    } else {
        console.log('Bucket created successfully:', data);
    }
}

createBucket();
