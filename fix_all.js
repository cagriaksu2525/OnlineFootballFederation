const fs = require('fs');
let content = fs.readFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', 'utf8');

// The mapping is explicitly known:
const fixMap = {
    'Ã§': 'ç', 'Ã‡': 'Ç',
    'ÄŸ': 'ğ', 'Äž': 'Ğ',
    'Ä±': 'ı', 'Ä°': 'İ',
    'Ã¶': 'ö', 'Ã–': 'Ö',
    'ÅŸ': 'ş', 'Åž': 'Ş',
    'Ã¼': 'ü', 'Ãœ': 'Ü',
    'Ã¢': 'â', 'Ã®': 'î', 'Ã»': 'û',
    'Ã…Å¸': 'ş', 'Ã…Âž': 'Ş',
    'Ã„Â±': 'ı', 'Ã„Â°': 'İ',
    'ÃƒÂ§': 'ç', 'Ãƒâ€¡': 'Ç',
    'ÃƒÂ¼': 'ü', 'ÃƒÅ“': 'Ü',
    'ÃƒÂ¶': 'ö', 'Ãƒâ€“': 'Ö',
    'Ã„Å¸': 'ğ', 'Ã„ž': 'Ğ'
};

let oldContent = '';
// Repeat replacing until stable since there might be nested double encodings
while(oldContent !== content) {
    oldContent = content;
    for (const [bad, good] of Object.entries(fixMap)) {
        content = content.split(bad).join(good);
    }
}

// Special case for emojis that were broken
content = content.split('ÄŸÅ¸Å¡â‚¬').join('🚀');
content = content.split('Ã¢Å¡Â½Ã¢Å“Â¨').join('⚽✨');
content = content.split('ÄŸÅ¸â€ â€™').join('➡');
content = content.split('ÄŸÅ¸â€ºÂ¡Ã¯Â¸Â ').join('🛡️');
content = content.split('ÄŸÅ¸Ëœâ€ ').join('😔');

// The exact string the user reported
content = content.split('BOŞ SLOT').join('BOŞ SLOT');

fs.writeFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', content, 'utf8');
console.log('Cleared ALL double encoded characters via exhaustive map!');
