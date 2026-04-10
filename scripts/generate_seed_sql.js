const fs = require('fs');
const crypto = require('crypto');

const CLAN_COUNT = 32;
const PLAYERS_PER_CLAN = 15; // 1 Captain + 14 Players

const adjectives = ['Red', 'Blue', 'Golden', 'Iron', 'Mystic', 'Dark', 'Light', 'Rapid', 'Storm', 'Elite', 'Royal', 'Super', 'Mega', 'Ultra', 'Night', 'Solar', 'Lunar', 'Cyber', 'Atomic', 'Neon', 'Cosmic', 'Turbo', 'Hyper', 'Giga', 'Alpha', 'Beta', 'Omega', 'Prime', 'Supreme', 'Grand', 'Master', 'Pro'];
const nouns = ['Lions', 'Tigers', 'Eagles', 'Wolves', 'Bears', 'Sharks', 'Dragons', 'Falcons', 'Hawks', 'Panthers', 'Cobras', 'Vipers', 'Knights', 'Kings', 'Warriors', 'Titans', 'Giants', 'Stars', 'Comets', 'Rockets', 'Jets', 'Raiders', 'Stormers', 'Strikers', 'Kickers', 'Ballers', 'United', 'City', 'Rovers', 'Rangers', 'Athletic', 'Sporting'];

function getUUID() {
    return crypto.randomUUID();
}

function getRandomName() {
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    // Remove used to avoid dupes? Nah, random is fine for now, or ensure unique later.
    return `${adj} ${noun}`;
}

const clans = [];

// Generate Unique Clan Names
const clanNames = new Set();
while (clanNames.size < CLAN_COUNT) {
    clanNames.add(getRandomName());
}

let sql = `
-- Generated Seed Data for 32 Clans and Rosters

BEGIN;

`;

let clanIndex = 0;
for (const clanName of clanNames) {
    clanIndex++;
    const clanId = getUUID();
    const captainId = getUUID();

    // Clan Insert (Captain ID will be valid after profiles insert, but we are inside transaction so order matters for FKs usually. 
    // Profiles depend on Auth. Clans depend on Captain (Profile). Profiles depend on Clan (optional usually, or circular).
    // Circular dependency: Clan->Captain(Profile)->Clan.
    // Solution: Insert Clan with NULL captain first. Insert Profiles with Clan ID. Update Clan with Captain ID.

    sql += `\n-- Clan ${clanIndex}: ${clanName}\n`;

    // 1. Insert Clan (Empty Captain)
    // Assuming generated ID
    sql += `INSERT INTO public.clans (id, name, total_points, logo_url) VALUES ('${clanId}', '${clanName}', ${Math.floor(Math.random() * 1000)}, 'https://ui-avatars.com/api/?name=${encodeURIComponent(clanName)}&background=random');\n`;

    // 2. Create Captain and Players (Auth + Profile)
    const players = [];

    const firstNames = ['Ahmet', 'Mehmet', 'Mustafa', 'Ali', 'Hüseyin', 'Hasan', 'İbrahim', 'İsmail', 'Osman', 'Yusuf', 'Murat', 'Ömer', 'Ramazan', 'Halil', 'Süleyman', 'Abdullah', 'Mahmut', 'Salih', 'Recep', 'Fatih', 'Kadir', 'Emre', 'Mehmet Ali', 'Hakan', 'Adem', 'Kemal', 'Yaşar', 'Bekir', 'Musa', 'Metin', 'Bayram', 'Serkan', 'Orhan', 'Burak', 'Furkan', 'Gökhan', 'Uğur', 'Mert', 'Yasin', 'Volkan', 'Deniz', 'Onur', 'Enes', 'Yunus', 'Emirhan', 'Kaan', 'Arda', 'Semih', 'Oğuzhan', 'Batuhan', 'Kerem', 'Eren', 'Ozan', 'Taha', 'Barış', 'Alper', 'Berkay'];
    const lastNames = ['Yılmaz', 'Kaya', 'Demir', 'Çelik', 'Şahin', 'Yıldız', 'Yıldırım', 'Öztürk', 'Aydın', 'Özdemir', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Kara', 'Koç', 'Kurt', 'Özkan', 'Şimşek', 'Polat', 'Özcan', 'Korkmaz', 'Çakır', 'Erdoğan', 'Yavuz', 'Can', 'Acar', 'Şen', 'Aktaş', 'Güler', 'Yalçın', 'Güneş', 'Bozkurt', 'Bulut', 'Keskin', 'Ünal', 'Turan', 'Gül', 'Özer', 'Işık', 'Kaplan', 'Avcı', 'Sarı', 'Tekin', 'Taş', 'Kose', 'Yüksel', 'Ateş', 'Aksoy'];

    function getRandomPlayerName() {
        const first = firstNames[Math.floor(Math.random() * firstNames.length)];
        const last = lastNames[Math.floor(Math.random() * lastNames.length)];
        return `${first} ${last}`;
    }

    // Captain
    players.push({ id: captainId, role: 'kaptan', name: getRandomPlayerName(), team: `${clanName} FC` });

    // Members
    for (let i = 0; i < PLAYERS_PER_CLAN - 1; i++) {
        players.push({
            id: getUUID(),
            role: 'user',
            name: getRandomPlayerName(),
            team: `${clanName} ${i + 1}`
        });
    }

    for (const p of players) {
        const email = `dummy_${p.id.substring(0, 8)}@example.com`;

        // Auth User
        // Note: 'encrypted_password' is required usually. We use a dummy bcrypt hash or similar string if strict.
        // Supabase/GoTrue usually handles hashing. Direct SQL insert might fail login but works for FKs.
        sql += `INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, recovery_sent_at, last_sign_in_at, created_at, updated_at) VALUES 
        ('${p.id}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '${email}', '$2a$10$dummyhashdummyhashdummyha', NOW(), NOW(), NOW(), NOW(), NOW()) ON CONFLICT (id) DO NOTHING;\n`;

        // Profile
        sql += `INSERT INTO public.profiles (id, email, full_name, team_name, role, clan_id, avatar_url) VALUES 
        ('${p.id}', '${email}', '${p.name.replace(/'/g, "''")}', '${p.team.replace(/'/g, "''")}', '${p.role}', '${clanId}', 'https://ui-avatars.com/api/?name=${encodeURIComponent(p.name)}&background=random') ON CONFLICT (id) DO UPDATE SET clan_id = '${clanId}', role = '${p.role}';\n`;
    }

    // 3. Update Clan Captain
    sql += `UPDATE public.clans SET captain_id = '${captainId}' WHERE id = '${clanId}';\n`;
}

sql += `
COMMIT;
`;

fs.writeFileSync('seed_clans_rosters.sql', sql);
console.log('SQL file generated: seed_clans_rosters.sql');
