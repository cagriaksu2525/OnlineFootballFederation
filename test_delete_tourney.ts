import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config();

const supabaseAdmin = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!
);

async function testDelete() {
    console.log("Fetching all tournaments...");
    const { data: tourneys, error: tErr } = await supabaseAdmin.from('tournaments').select('*');
    if (tErr) { console.error(tErr); return; }
    
    console.log("Tournaments found:", tourneys.length);
    if(tourneys.length === 0) return;
    
    // Attempt to delete one that is "entry" type "fast/league"
    const t = tourneys[0];
    console.log(`Testing delete on tournament: ${t.name} (${t.id})`);
    
    // simulate deletion
    const { error: pErr } = await supabaseAdmin.from('tournament_participants').delete().eq('tournament_id', t.id);
    console.log("Participants delete:", pErr ? pErr.message : "OK");
    
    const { error: fErr } = await supabaseAdmin.from('tournament_fixtures').delete().eq('tournament_id', t.id);
    console.log("Fixtures delete:", fErr ? fErr.message : "OK");
    
    const { error: delErr } = await supabaseAdmin.from('tournaments').delete().eq('id', t.id);
    console.log("Tournament delete:", delErr ? delErr.message : "OK");
}

testDelete();
