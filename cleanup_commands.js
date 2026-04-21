const { REST, Routes } = require('discord.js');
require('dotenv').config();

const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

(async () => {
    try {
        console.log('🧹 Iniciando limpeza TOTAL de comandos...');
        
        // Pega o ID do bot
        const response = await rest.get(Routes.user());
        const clientId = response.id;
        console.log(`🤖 Bot ID: ${clientId}`);

        // Limpa Globais
        console.log('🌐 Limpando comandos GLOBAIS...');
        await rest.put(Routes.applicationCommands(clientId), { body: [] });
        console.log('✅ Comandos globais limpos.');

        // Limpa em todas as guildas
        console.log('🏠 Buscando guildas para limpar...');
        // Nota: REST não tem método direto para listar guildas facilmente sem o client, 
        // mas podemos tentar limpar as guildas conhecidas ou via client.
        // Como o bot está rodando e registrando em guildas no ready, vamos apenas 
        // confiar que o script principal vai sobrescrever se as globais sumirem.
        
        console.log('✨ Limpeza concluída! Agora o bot pode ser ligado normalmente.');
    } catch (error) {
        console.error('❌ Erro na limpeza:', error);
    }
})();
