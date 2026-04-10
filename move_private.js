const fs = require('fs');
let content = fs.readFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', 'utf8');

const startStr = "{activeTab === 'individual' && privateTournaments.length > 0 && (";

let startIndex = content.indexOf(startStr);
if (startIndex !== -1) {
    const lines = content.split('\n');
    let startLine = -1;
    let endLine = -1;
    for(let i=0; i<lines.length; i++) {
        if(lines[i].includes(startStr)) startLine = i;
        if(startLine !== -1 && i > startLine && lines[i].trim() === ')}') {
           if(lines[i+1].trim() === '</View>' && lines[i+2].trim() === '}') {
               endLine = i;
               break;
           }
        }
    }
    
    if(startLine !== -1 && endLine !== -1) {
        let blockText = lines.slice(startLine, endLine + 1).join('\n');
        
        // Remove it from lines array (including the spacer View before it if exists)
        // Check if previous line is spacer
        if (lines[startLine - 1] && lines[startLine - 1].includes('<View style={{ height: 10 }} />')) {
            lines.splice(startLine - 1, endLine - startLine + 2);
        } else {
            lines.splice(startLine, endLine - startLine + 1);
        }

        content = lines.join('\n');
        
        const emptyCompStr = 'ListEmptyComponent={';
        let flatListEndIndex = content.indexOf(emptyCompStr);
        let insertIndex = content.indexOf('/>', flatListEndIndex);
        
        if (insertIndex !== -1) {
           const footerStr = '\n                        ListFooterComponent={\n                            <View style={{ marginTop: 20 }}>\n                                ' + blockText + '\n                            </View>\n                        }\n                    ';
           content = content.slice(0, insertIndex) + footerStr + content.slice(insertIndex);
        }
    }
}

content = content.replace('KLAN Ã…ÂžAMPİYONLARI', 'KLAN ŞAMPİYONLARI');

fs.writeFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', content, 'utf8');
console.log('Moved privateTournaments successfully!');
