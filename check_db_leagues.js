
const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkLeagues() {
    const { data, error } = await supabase.from('custom_leagues').select('*');
    if (error) {
        console.error('Error:', error);
        return;
    }
    console.log('--- Custom Leagues ---');
    data.forEach(l => {
        console.log(`ID: ${l.id}, Name: ${l.name}, Type: ${l.type}, CreatedBy: ${l.created_by}`);
    });
}
checkLeagues();
