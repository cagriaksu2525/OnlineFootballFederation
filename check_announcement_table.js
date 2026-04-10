const { supabase } = require('./lib/supabase');

async function checkTable() {
    const { data, error } = await supabase
        .from('system_announcements')
        .select('*')
        .limit(1);
    
    if (error && error.code === '42P01') {
        console.log('Table system_announcements does not exist. Creating...');
        // Create table logic
        const sql = `
            CREATE TABLE IF NOT EXISTS public.system_announcements (
                id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                image_url TEXT,
                active BOOLEAN DEFAULT true,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
            );
            
            -- Enable RLS
            ALTER TABLE public.system_announcements ENABLE ROW LEVEL SECURITY;
            
            -- Everyone can read
            CREATE POLICY "Allow public read system_announcements" ON public.system_announcements
                FOR SELECT USING (true);
                
            -- Only admins can insert/update (assuming role check)
            -- Note: We'll rely on our service role or app logic for management for now, 
            -- or create a specific policy if needed.
        `;
        console.log('Please execute this SQL in Supabase Dashboard:\n', sql);
    } else if (error) {
        console.error('Error checking table:', error);
    } else {
        console.log('Table system_announcements already exists.');
    }
}

checkTable();
