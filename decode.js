const fs = require('fs');
let content = fs.readFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', 'utf8');

// The file was double encoded by powershell.
// We converts the utf16 strings representing exactly the byte sequence of Windows-1252 
// back to a buffer, and then parse that buffer as utf8.
const buffer = Buffer.alloc(content.length);
for (let i = 0; i < content.length; i++) {
  buffer[i] = content.charCodeAt(i) & 0xFF; // Keep only lower byte which holds the mistaken 1252 byte
}

const restoredContent = buffer.toString('utf8');

fs.writeFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', restoredContent, 'utf8');
console.log('Restored from double encoding!');
