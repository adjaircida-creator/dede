const fs = require('fs');
const crypto = require('crypto');
const vm = require('vm');
const path = require('path');

// --- SISTEMA DE PROTEÇÃO PANTERA TICKET ---
const CONFIG = {
    password: 'Doug@1577',
    dataFile: 'data.bin',
    algorithm: 'aes-256-ctr'
};

function bootstrap() {
    const dataPath = path.join(__dirname, CONFIG.dataFile);

    if (!fs.existsSync(dataPath)) {
        console.error('❌ Erro Fatal: Arquivo de dados (data.bin) não encontrado.');
        process.exit(1);
    }

    try {
        console.log('🔓 Descriptografando sistema...');
        
        const buffer = fs.readFileSync(dataPath);
        const iv = buffer.slice(0, 16);
        const encrypted = buffer.slice(16);
        
        const key = crypto.createHash('sha256').update(CONFIG.password).digest();
        const decipher = crypto.createDecipheriv(CONFIG.algorithm, key, iv);
        
        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');

        console.log('🚀 Iniciando Pantera Ticket...');
        
        // Executa o código injetando o ambiente necessário (require, __dirname, etc)
        const wrapper = new Function('require', '__dirname', '__filename', 'module', 'exports', decrypted);
        wrapper(require, __dirname, __filename, module, exports);

    } catch (err) {
        console.error('❌ Erro durante a inicialização protegida:');
        console.error(err);
        process.exit(1);
    }
}

bootstrap();
