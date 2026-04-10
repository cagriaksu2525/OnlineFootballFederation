const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkColumns() {
    console.log('--- CHECKING COLUMNS ---');
    // Try to select each potential column individually to see which ones fail
    const columns = ['short_code', 'join_code', 'code'];
    for (const col of columns) {
        const { data, error } = await supabase.from('federation_settings').select(col).limit(1);
        if (error) {
            console.log(`Column ${col}: FAILED (${error.message})`);
        } else {
            console.log(`Column ${col}: SUCCESS`);
        }
    }
}

checkColumns();
