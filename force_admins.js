const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function verifyAndPromote() {
    const admins = ['cagriaksu25@gmail.com', 'alp3raksu@gmail.com'];

    console.log("Verifying Admin status for the requested accounts...");

    for (const email of admins) {
        const { data, error } = await supabase.from('profiles').select('id, email, role').eq('email', email).single();
        if (error) {
            console.log(`Error checking ${email}: ${error.message}`);
        } else {
            console.log(`User: ${data.email} | Current Role: ${data.role}`);
            if (data.role !== 'admin') {
                console.log(`Promoting ${email} to admin...`);
                // Note: This might still fail if RLS for 'update' is strict, 
                // but sometimes anon keys have weird permissions or some profiles were manually edited.
                await supabase.from('profiles').update({ role: 'admin' }).eq('id', data.id);
            }
        }
    }
}

verifyAndPromote();
