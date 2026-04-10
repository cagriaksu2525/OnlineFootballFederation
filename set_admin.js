const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';

const supabase = createClient(supabaseUrl, supabaseKey);

const userId = process.argv[2];
const role = process.argv[3] || 'admin';

if (!userId) {
    console.error("Usage: node set_admin.js <USER_ID> [role]");
    console.error("Example: node set_admin.js f3ff07f8-6688-4b78-81a2-6387dd8c4b24 admin");
    process.exit(1);
}

async function setRole() {
    console.log(`Setting role '${role}' for user ${userId}...`);

    // Check if user exists first
    const { data: user, error: fetchError } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (fetchError || !user) {
        console.error("User not found or error:", fetchError);
        return;
    }

    console.log(`Found user: ${user.full_name || user.team_name || 'No Name'} (${user.email || 'No Email'})`);

    const { data, error } = await supabase
        .from('profiles')
        .update({ role: role })
        .eq('id', userId)
        .select();

    if (error) {
        console.error("Error updating role:", error);
    } else {
        if (data && data.length > 0) {
            console.log("Success! New role:", data[0].role);
        } else {
            console.log("Update sent, but no data returned (RLS or implicit success). Assuming success.");
        }
        console.log("Please restart the app or refresh the dashboard to see changes.");
    }
}

setRole();
