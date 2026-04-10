const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';

const supabase = createClient(supabaseUrl, supabaseKey);

const ALLOWED_ADMINS = ['alp3raksu@gmail.com', 'cagriaksu25@gmail.com'];

async function enforceAdmins() {
    console.log("Enforcing admin rules...");

    // Fetch all profiles
    const { data: profiles, error } = await supabase.from('profiles').select('*');
    if (error) return console.error("Error fetching profiles:", error);

    for (const p of profiles) {
        const email = p.email || '';
        const isAllowed = ALLOWED_ADMINS.some(allowed => email.toLowerCase().includes(allowed.toLowerCase()));

        if (isAllowed) {
            if (p.role !== 'admin') {
                console.log(`Promoting ${p.full_name || p.team_name} (${email}) to ADMIN`);
                await supabase.from('profiles').update({ role: 'admin' }).eq('id', p.id);
            } else {
                console.log(`Verified ADMIN: ${p.full_name || p.team_name} (${email})`);
            }
        } else {
            if (p.role === 'admin') {
                console.log(`RESTRICTING unauthorized admin ${p.full_name || p.team_name} (${email}) -> USER`);
                await supabase.from('profiles').update({ role: 'user' }).eq('id', p.id);
            } else {
                // Should we verify they are not assistant? User said "only ... admin". 
                // Assumed standard user is fine.
            }
        }
    }
    console.log("Admin enforcement complete.");
}

enforceAdmins();
