const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkLeagues() {
    console.log("Fetching by name 'Efootball Master Cup'");
    const { data: leagues, error } = await supabase
        .from('custom_leagues')
        .select('*')
        .eq('name', 'Efootball Master Cup');

    fs.writeFileSync('db-out-name.json', JSON.stringify(leagues || [], null, 2));
    if (error) console.error("Error:", error);
}

checkLeagues();
