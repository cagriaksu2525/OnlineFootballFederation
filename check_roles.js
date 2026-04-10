const { createClient } = require('@supabase/supabase-js');

// Using keys found in fix_kamil_final.js
const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkRoles() {
    console.log("Fetching profiles...");

    // Select all profiles with their roles
    const { data: profiles, error } = await supabase
        .from('profiles')
        .select('*');

    if (error) {
        console.error("Error fetching profiles:", error);
        return;
    }

    if (!profiles || profiles.length === 0) {
        console.log("No profiles found.");
        return;
    }

    console.log(`Found ${profiles.length} profiles.`);

    // Filter for admins or assistants
    const admins = profiles.filter(p => p.role === 'admin' || p.role === 'assistant');
    console.log("\n--- ADMINS & ASSISTANTS ---");
    if (admins.length === 0) {
        console.log("No admins or assistants found in the database.");
    } else {
        admins.forEach(p => {
            console.log(`ID: ${p.id}, Role: ${p.role}, Name: ${p.full_name || p.team_name || 'N/A'}`);
        });
    }

    console.log("\n--- OTHER USERS (First 10) ---");
    const others = profiles.filter(p => p.role !== 'admin' && p.role !== 'assistant');
    others.slice(0, 10).forEach(p => {
        console.log(`ID: ${p.id}, Role: ${p.role || 'null'}, Name: ${p.full_name || p.team_name || 'N/A'}`);
    });
}

checkRoles();
