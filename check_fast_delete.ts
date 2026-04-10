import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config();

const supabaseAdmin = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!
);

async function testDelete() {
    const { data: tourneys, error: tErr } = await supabaseAdmin.from('tournaments').select('*');
    if(!tourneys || tourneys.length === 0) return;
    
    const t = tourneys[0];
    const { data: delData, error: delErr } = await supabaseAdmin.from('tournaments').delete().eq('id', t.id).select();
    console.log("Deleted data length:", delData?.length);
    console.log("Tournament delete error:", delErr ? delErr.message : "None");
}
testDelete();
