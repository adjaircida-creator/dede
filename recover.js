const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const CONFIG = {
    password: 'Doug@1577',
    dataFile: 'data.bin',
    algorithm: 'aes-256-ctr'
};

function recover() {
    const dataPath = path.join(__dirname, CONFIG.dataFile);
    const outputPath = path.join(__dirname, 'recovered_code.js');

    if (!fs.existsSync(dataPath)) {
        console.error('❌ Data file not found.');
        return;
    }

    try {
        console.log('🔓 Decrypting...');
        const buffer = fs.readFileSync(dataPath);
        const iv = buffer.slice(0, 16);
        const encrypted = buffer.slice(16);
        
        const key = crypto.createHash('sha256').update(CONFIG.password).digest();
        const decipher = crypto.createDecipheriv(CONFIG.algorithm, key, iv);
        
        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');

        fs.writeFileSync(outputPath, decrypted);
        console.log(`✅ Code recovered to ${outputPath}`);
    } catch (err) {
        console.error('❌ Recovery failed:', err);
    }
}

recover();
