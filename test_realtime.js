const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.log("Missing Supabase credentials in .env");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

console.log("Connecting to Supabase realtime...");
const channel = supabase.channel('test-channel')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'duels' }, payload => {
    console.log("REALTIME EVENT RECEIVED (DUELS):", payload.eventType, payload.new?.id);
  })
  .subscribe(status => {
    console.log("Subscription status:", status);
    if (status === 'SUBSCRIBED') {
      console.log("Waiting for events for 15 seconds...");
      
      // Simulate an update
      setTimeout(async () => {
        console.log("Triggering a dummy update via API...");
        // Fetch a duel to update
        const { data: duels } = await supabase.from('duels').select('id, amount').limit(1);
        if (duels && duels.length > 0) {
            const duelId = duels[0].id;
            console.log(`Updating duel ${duelId} to trigger realtime event...`);
            const { error } = await supabase.from('duels').update({ amount: duels[0].amount }).eq('id', duelId);
            if (error) console.error("Update failed:", error.message);
        } else {
            console.log("No duels found to update.");
        }
      }, 5000);
      
      setTimeout(() => {
        console.log("Test finished.");
        process.exit(0);
      }, 15000);
    }
  });
