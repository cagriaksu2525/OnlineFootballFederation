const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function fixBalances() {
    try {
        console.log('Fetching top 2 players...');
        const { data, error } = await supabase
            .from('profiles')
            .select('id, full_name, virtual_balance')
            .order('virtual_balance', { ascending: false })
            .limit(2);

        if (error) throw error;
        if (!data || data.length < 2) {
            console.log('Not enough players found.');
            return;
        }

        console.log('Top 2 players before fix:', data);

        for (const player of data) {
            const newBalance = (player.virtual_balance || 0) - 400;
            const { error: updateError } = await supabase
                .from('profiles')
                .update({ virtual_balance: newBalance })
                .eq('id', player.id);
            
            if (updateError) {
                console.error(`Failed to update ${player.full_name}:`, updateError);
            } else {
                console.log(`Successfully deducted 400 from ${player.full_name}. New balance: ${newBalance}`);
            }
        }
    } catch (err) {
        console.error('Error:', err);
    }
}

fixBalances();
