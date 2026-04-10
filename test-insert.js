const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function testInsert() {
    console.log("Attempting to insert a mastercup type...");
    const { data, error } = await supabase
        .from('custom_leagues')
        .insert([{
            name: "Test Enums",
            created_by: "44ee5ba7-38ef-4368-88a1-7885be5b4000",
            type: 'mastercup',
            image_url: 'LOCAL_UCL_BANNER',
            status: 'active'
        }])
        .select();

    if (error) {
        console.error("Supabase Error:", JSON.stringify(error, null, 2));
    } else {
        console.log("Success! Data:", data);

        // Cleanup
        await supabase.from('custom_leagues').delete().eq('id', data[0].id);
    }
}

testInsert();
