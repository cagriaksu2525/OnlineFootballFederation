const fs = require('fs');
let content = fs.readFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', 'utf8');

const mapping = {
    'Ã…Âž': 'Ş',
    'Ã…ÂŸ': 'ş',
    'Ã„Â°': 'İ',
    'Ã„Â±': 'ı',
    'Ã„ÂŸ': 'ğ',
    'Ãœ': 'Ü',
    'Ã¼': 'ü',
    'Ã–': 'Ö',
    'Ã¶': 'ö',
    'Ã‡': 'Ç',
    'Ã§': 'ç',
    'Ã¢': 'â',
    'Ã®': 'î',
    'â˜…': '⭐',
    'âÂ Â¯': '⚡',
    'ââ€“Â¶': '▶',
    'âÅ¡Â½': '⚽',
    'ğÅ¸â€ºÂ¡Ã¯Â¸Â ': '🛡️',
    'âÅ¡Â¡': '🏆'
};

for (const [bad, good] of Object.entries(mapping)) {
    content = content.split(bad).join(good);
}

// Fix common corrupted phrases seen in previous dumps
content = content.split('FAST ŞAMPİYONLARI').join('FAST ŞAMPİYONLARI'); 
content = content.split('KLAN ŞAMPİYONLARI').join('KLAN ŞAMPİYONLARI');

fs.writeFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', content, 'utf8');
console.log('Final encoding cleanup complete!');
