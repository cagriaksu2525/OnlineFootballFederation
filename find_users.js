const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';

const supabase = createClient(supabaseUrl, supabaseKey);

async function findUsers() {
    console.log("Searching for specific users...");

    // Fetch all profiles again to iterate
    const { data: profiles, error } = await supabase.from('profiles').select('*');

    if (error) {
        console.error("Error:", error);
        return;
    }

    const targets = ['alp3raksu@gmail.com', 'cagriaksu25@gmail.com'];

    console.log(`Scanning ${profiles.length} profiles...`);

    const matches = profiles.filter(p => {
        // We know profiles table has email column because previous script showed it in console log: "Found user: Alper (alperaksu25@gmail.com)"
        // Wait, did it? set_admin.js printed it. 
        // "Found user: Alper (alperaksu25@gmail.com)" code was: 
        // console.log(`Found user: ${user.full_name ...} (${user.email || 'No Email'})`);
        // So yes, `user.email` exists on the profile object returned.

        const email = p.email || '';
        return targets.some(t => email.includes(t)) || p.role === 'admin';
    });

    console.log("\n--- RESULTS ---");
    matches.forEach(p => {
        console.log(`ID: ${p.id}`);
        console.log(`Name: ${p.full_name || p.team_name}`);
        console.log(`Email: ${p.email}`);
        console.log(`Role: ${p.role}`);
        console.log('----------------');
    });
}

findUsers();
