import { supabase } from './lib/supabase';

const debugFetch = async () => {
    console.log('--- DEBUG: FEDERATION PARTICIPANTS ---');
    const { data, error } = await supabase
        .from('federation_participants')
        .select('*');
    
    if (error) {
        console.error('Fetch error:', error);
    } else {
        console.log('Count:', data?.length);
        console.log('Data:', JSON.stringify(data, null, 2));
    }

    const { data: profiles, error: pError } = await supabase
        .from('profiles')
        .select('id, full_name')
        .limit(5);
    console.log('Profiles check:', profiles?.length, pError?.message);
};

debugFetch();
