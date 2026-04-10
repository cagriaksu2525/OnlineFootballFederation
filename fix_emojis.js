const fs = require('fs');
let content = fs.readFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx');
let hex = content.toString('hex');

const replaceHexStr = (bad, good) => {
    const bHex = Buffer.from(bad, 'utf8').toString('hex');
    const gHex = Buffer.from(good, 'utf8').toString('hex');
    hex = hex.split(bHex).join(gHex);
}

replaceHexStr('DEVAM ââ€“Â¶', 'DEVAM ▶');
replaceHexStr('KATILDIN ğÅ¸â€ºÂ¡Ã¯Â¸Â ', 'KATILDIN 🛡️');
replaceHexStr('KATIL ğÅ¸â€ºÂ¡Ã¯Â¸Â ', 'KATIL 🛡️');
replaceHexStr('KATIL âÅ¡Â½', 'KATIL ⚽');
replaceHexStr('DOLDU ğÅ¸â€ â€™', 'DOLDU ➡');

fs.writeFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', Buffer.from(hex, 'hex'));
console.log('Fixed emojis dynamically via hex replacement!');
