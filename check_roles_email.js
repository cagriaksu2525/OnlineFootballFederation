const { createClient } = require('@supabase/supabase-js');

// Using keys found in existing files
const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkRolesWithEmail() {
    console.log("Fetching profiles to check for emails...");

    // Try to select email if it exists in profiles, otherwise we rely on other fields
    const { data: profiles, error } = await supabase
        .from('profiles')
        .select('*');

    if (error) {
        console.error("Error fetching profiles:", error);
        return;
    }

    console.log(`Found ${profiles.length} profiles.`);

    // Print details trying to find the specific emails or names
    profiles.forEach(p => {
        // Check if email column exists or if we can infer from other data
        const email = p.email || p.username || "No Email Field";
        console.log(`ID: ${p.id}`);
        console.log(`   Role: ${p.role}`);
        console.log(`   Name: ${p.full_name || p.team_name}`);
        console.log(`   Email (in profiles?): ${email}`);
        console.log('-----------------------------------');
    });

    const specificUsers = profiles.filter(p =>
        (p.email && (p.email.includes('alp3raksu') || p.email.includes('cagriaksu25'))) ||
        (p.full_name && (p.full_name.includes('Alper') || p.full_name.includes('Cagri'))) ||
        (p.team_name && (p.team_name.includes('Alper') || p.team_name.includes('Cagri')))
    );

    if (specificUsers.length > 0) {
        console.log("\nPossible matches for requested users:");
        specificUsers.forEach(p => {
            console.log(`MATCH -> ID: ${p.id}, Role: ${p.role}, Name: ${p.full_name || p.team_name}`);
        });
    }
}

checkRolesWithEmail();
