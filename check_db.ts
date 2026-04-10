import { supabase } from './lib/supabase';

async function checkFederationTables() {
  console.log('--- DB SCHEMA CHECK ---');
  
  // 1. Check federation_settings
  const { data: settings, error: settingsError } = await supabase
    .from('federation_settings')
    .select('*');
  console.log('federation_settings:', settings ? 'FOUND' : 'NOT FOUND', settingsError?.message || 'OK');
  if (settings) console.log('Settings columns:', Object.keys(settings[0] || {}));

  // 2. Check federation_participants
  const { data: participants, error: participantsError } = await supabase
    .from('federation_participants')
    .select('*')
    .limit(1);
  console.log('federation_participants:', participants ? 'FOUND' : 'NOT FOUND', participantsError?.message || 'OK');
  if (participants && participants.length > 0) {
    console.log('Participant columns:', Object.keys(participants[0]));
  }

  // 3. Check federation_teams
  const { data: teams, error: teamsError } = await supabase
    .from('federation_teams')
    .select('*')
    .limit(1);
  console.log('federation_teams:', teams ? 'FOUND' : 'NOT FOUND', teamsError?.message || 'OK');
  
  // 4. Check if we can reach the table directly via SQL-like select to see count
  const { count, error: countError } = await supabase
    .from('federation_participants')
    .select('*', { count: 'exact', head: true });
  console.log('Actual participant count:', count, countError?.message || '');
}

checkFederationTables();
