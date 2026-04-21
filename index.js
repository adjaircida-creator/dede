const { Client, GatewayIntentBits, Partials, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionsBitField, EmbedBuilder, REST, Routes, SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, AttachmentBuilder } = require('discord.js');
const transcript = require('discord-html-transcripts');
require('dotenv').config();
const fs = require('fs');
const path = require('path');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Channel],
});

const settingsPath = path.join(__dirname, 'settings.json');
const cooldowns = new Map(); // Mapa para sistema Anti-Spam
const openingTickets = new Set(); // Trava global para evitar duplicatas simultâneas
const OWNER_ID = '700474422095511552';

// Função para ler as configurações
function getSettings() {
    if (!fs.existsSync(settingsPath)) {
        const defaultSettings = {
            ticketTitle: '🎫 Suporte Ticket',
            ticketDescription: 'Precisa de ajuda? Clique no botão abaixo para abrir um ticket e falar com nossa equipe!',
            ticketColor: 'Blue',
            ticketFooter: 'Sistema de Tickets',
            buttonLabel: 'Abrir Ticket',
            buttonEmoji: '✉️',
            staffRoleId: null
        };
        fs.writeFileSync(settingsPath, JSON.stringify(defaultSettings, null, 4));
        return defaultSettings;
    }
    return JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
}

// Função para salvar as configurações
function saveSettings(settings) {
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 4));
}

// Chaves/Licenças
const keysPath = path.join(__dirname, 'keys.json');
function getKeys() { return !fs.existsSync(keysPath) ? [] : JSON.parse(fs.readFileSync(keysPath, 'utf8')); }
function saveKeys(keys) { fs.writeFileSync(keysPath, JSON.stringify(keys, null, 4)); }

// Anti-Link Offenses
const offensesPath = path.join(__dirname, 'offenses.json');
function getOffenses() { return !fs.existsSync(offensesPath) ? {} : JSON.parse(fs.readFileSync(offensesPath, 'utf8')); }
function saveOffenses(offenses) { fs.writeFileSync(offensesPath, JSON.stringify(offenses, null, 4)); }

// Função de Log
async function sendLog(guild, embed, files = []) {
    const settings = getSettings();
    if (!settings.logChannelId) return;
    const channel = await guild.channels.fetch(settings.logChannelId).catch(() => null);
    if (channel) channel.send({ embeds: [embed], files: files }).catch(() => { });
}

function generateKeyString() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let key = 'RMD-STORE-';
    for (let i = 0; i < 8; i++) {
        key += chars.charAt(Math.floor(Math.random() * chars.length));
        if (i === 3) key += '-';
    }
    return key;
}

const commands = [
    new SlashCommandBuilder()
        .setName('setup-ticket')
        .setDescription('Cria o painel de tickets neste canal')
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('setpainelticket')
        .setDescription('Muda a imagem gigante (Banner) e pequena (Thumbnail) do Painel')
        .addStringOption(option => option.setName('banner').setDescription('A URL da imagem que vai ficar deitada/grande no painel (Ou digite "remover").').setRequired(false))
        .addStringOption(option => option.setName('thumbnail').setDescription('A URL da imagem pequena que fica em cima à direita (Ou digite "remover").').setRequired(false))
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('botconfig')
        .setDescription('Edita as mensagens e cores do painel de tickets')
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('add')
        .setDescription('Adiciona um membro ou cargo a este ticket')
        .addUserOption(option => option.setName('usuario').setDescription('O membro que você quer adicionar').setRequired(true))
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('remove')
        .setDescription('Remove um membro deste ticket')
        .addUserOption(option => option.setName('usuario').setDescription('O membro que você quer remover').setRequired(true))
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('rename')
        .setDescription('Renomeia este ticket')
        .addStringOption(option => option.setName('nome').setDescription('O novo nome do ticket').setRequired(true))
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('close')
        .setDescription('Fecha este ticket')
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('claim')
        .setDescription('Avisa ao usuário que você assumiu este ticket')
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('gerarkey')
        .setDescription('Gera uma chave de acesso (Admin apenas)')
        .addStringOption(option =>
            option.setName('plano')
                .setDescription('Tipo de plano')
                .setRequired(true)
                .addChoices(
                    { name: 'Mensal', value: 'mensal' },
                    { name: 'Lifetime', value: 'lifetime' }
                ))
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('resgatarkey')
        .setDescription('Resgata uma chave de acesso')
        .addStringOption(option => option.setName('key').setDescription('A chave que você comprou').setRequired(true))
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('painelpago')
        .setDescription('Envia o painel de vendas interativo')
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('ajuda-ia')
        .setDescription('Pergunte à IA como configurar ou usar o bot')
        .addStringOption(option => option.setName('pergunta').setDescription('O que você quer saber?').setRequired(true))
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('setbotname')
        .setDescription('Muda o nome (Username) do Bot (Dono apenas)')
        .addStringOption(option => option.setName('nome').setDescription('O novo nome do bot').setRequired(true))
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('setbotavatar')
        .setDescription('Muda a foto de perfil do Bot (Dono apenas)')
        .addStringOption(option => option.setName('url').setDescription('A URL da nova imagem de perfil').setRequired(true))
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('setpainelvendas')
        .setDescription('Define o Banner ou GIF do painel de vendas')
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('managekey')
        .setDescription('Gerencia uma chave de licença (Dono apenas)')
        .addStringOption(option => option.setName('key').setDescription('A chave para gerenciar').setRequired(true))
        .addStringOption(option =>
            option.setName('acao')
                .setDescription('O que fazer com a chave')
                .setRequired(true)
                .addChoices(
                    { name: 'Pausar', value: 'pausar' },
                    { name: 'Despausar', value: 'despausar' },
                    { name: 'Banir (Bloqueio Total)', value: 'banir' },
                    { name: 'Desbanir (Remover Banimento)', value: 'desbanir' },
                    { name: 'Excluir (Remover da lista)', value: 'excluir' }
                ))
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('setlogs')
        .setDescription('Configura o canal de logs do bot')
        .addChannelOption(option => option.setName('canal').setDescription('O canal onde as logs serão enviadas').setRequired(true).addChannelTypes(ChannelType.GuildText))
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('help')
        .setDescription('Lista todos os comandos disponíveis do bot')
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('painelkeys')
        .setDescription('Lista todas as chaves geradas e seus planos (Dono apenas)')
        .setDMPermission(false)
        .toJSON(),
    new SlashCommandBuilder()
        .setName('setstaff')
        .setDescription('Define o cargo que terá acesso ao painel staff nos tickets')
        .addRoleOption(option => option.setName('cargo').setDescription('O cargo de staff').setRequired(true))
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
        .setDMPermission(false)
        .toJSON()
];

// [NOTA SOBRE A BIO]: 
// O Discord NÃO PERMITE que a "Bio" (Sobre Mim) do bot seja alterada por código.
// Para colocar o texto "para comprar entrar em contato no discord https://discord.gg/spe3TNSZ7y"
// Você DEVE ir no site: https://discord.com/developers/applications 
// Clicar no seu bot, colar esse texto no campo "DESCRIPTION" e salvar!

client.once('ready', async () => {
    console.log(`✅ Bot logado com sucesso como ${client.user.tag}`);

    // Força o bot a mudar o status visual para "Online" e colocar uma atividade
    client.user.setPresence({
        activities: [{ name: 'Tickets e Comodidade', type: 3 }],
        status: 'online',
    });

    const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
    try {
        console.log('⏳ Começando a sincronizar os comandos de barra (/)');

        // LIMPA os comandos globais (para evitar duplicidade)
        await rest.put(
            Routes.applicationCommands(client.user.id),
            { body: [] },
        );

        // Registra em cada guilda para ser INSTANTÂNEO e ÚNICO
        const guilds = await client.guilds.fetch();
        for (const [guildId, guild] of guilds) {
            await rest.put(
                Routes.applicationGuildCommands(client.user.id, guildId),
                { body: commands },
            ).catch(() => { });
        }

        console.log('✅ Comandos sincronizados com sucesso! (Apenas 1 versão aparecerá)');
    } catch (error) {
        console.error('❌ Erro ao registrar comandos:', error);
    }
});

client.on('messageCreate', async message => {
    if (message.author.bot) return;

    if (message.author.id === OWNER_ID) return; // O dono ignora o anti-link

    // SISTEMA ANTI-LINK BLINDADO (Detecta espaços, pontos e variações)
    const linkPatterns = [
        /https?:\/\/[^\s]+/gi,
        /discord\.gg\/[^\s]+/gi,
        /discord\s*\.\s*gg/gi, // discord . gg
        /https?\s*:\s*\/\s*\//gi, // http : //
        /[a-z0-9]+\s*\.\s*(com|net|org|io|me|tk|gg)/gi // google . com etc
    ];

    const isLink = linkPatterns.some(pattern => message.content.match(pattern));
    const isAutorizado = message.member?.permissions.has(PermissionsBitField.Flags.Administrator);

    if (isLink && !isAutorizado) {
        try {
            await message.delete();
            const offenses = getOffenses();
            const userId = message.author.id;
            offenses[userId] = (offenses[userId] || 0) + 1;
            saveOffenses(offenses);

            if (offenses[userId] === 1) {
                // 1º Erro: Timeout
                await message.member.timeout(3600000, 'Anti-Link: 1ª infração');
                const aviso = await message.channel.send(`⛔ ${message.author}, links não são permitidos! Você foi silenciado por 1 hora (1/2).`);
                setTimeout(() => aviso.delete().catch(() => { }), 10000);

                const logEmbed = new EmbedBuilder()
                    .setTitle('🔕 Usuário Silenciado (Link)')
                    .setColor('Yellow')
                    .addFields(
                        { name: '👤 Usuário', value: `${message.author.tag} (${message.author.id})`, inline: true },
                        { name: '📜 Motivo', value: 'Envio de link não autorizado (1ª vez)', inline: true },
                        { name: '💬 Mensagem', value: `\`${message.content.substring(0, 500)}\`` }
                    )
                    .setTimestamp();
                sendLog(message.guild, logEmbed);

            } else if (offenses[userId] >= 2) {
                // 2º Erro: Ban
                await message.member.ban({ reason: 'Anti-Link: 2ª infração (Banimento Automático)' });
                await message.channel.send(`🚨 ${message.author.tag} foi **BANIDO PERMANENTEMENTE** por insistir no envio de links (2/2).`);

                const logEmbed = new EmbedBuilder()
                    .setTitle('🔨 Usuário Banido (Link)')
                    .setColor('Red')
                    .addFields(
                        { name: '👤 Usuário', value: `${message.author.tag} (${message.author.id})`, inline: true },
                        { name: '📜 Motivo', value: 'Envio de link não autorizado (REINCIDENTE)', inline: true },
                        { name: '💬 Mensagem Final', value: `\`${message.content.substring(0, 500)}\`` }
                    )
                    .setTimestamp();
                sendLog(message.guild, logEmbed);
            }
        } catch (err) {
            console.error("Erro no Anti-Link/Log:", err);
        }
    }
});

client.on('interactionCreate', async interaction => {
    try {
        const now = Date.now();

        // TRAVA DE LICENÇA GLOBAL
        const keys = getKeys();
        const dateNow = new Date();

        const license = keys.find(k => k.usada && k.guildId === interaction.guildId);
        let isLicensed = false;
        let licenseError = 'Este servidor não possui uma licença ativa do **RMD STORE Ticket**.';

        if (license) {
            const isExpired = license.expiresAt && new Date(license.expiresAt) < dateNow;
            const isPaused = license.status === 'pausado';
            const isBanned = license.status === 'banido';

            if (isExpired) {
                licenseError = '⚠️ **SUA LICENÇA EXPIROU!**\nO prazo do seu plano acabou. Para renovar, entre em contato com o dono.';
                const updatedKeys = keys.filter(k => k.key !== license.key);
                saveKeys(updatedKeys);
            } else if (isPaused) {
                licenseError = '⛔ **LICENÇA PAUSADA!**\nPara saber o porquê sua key está pausada, entre em contato com o dono.';
            } else if (isBanned) {
                licenseError = '🚫 **LICENÇA BANIDA!**\nPara saber o motivo que você foi banido, entre em contato com o dono.';
            } else {
                isLicensed = true;
            }
        }

        const bypassCommands = ['resgatarkey', 'gerarkey', 'painelpago'];

        if (!isLicensed && interaction.isChatInputCommand() && !bypassCommands.includes(interaction.commandName)) {
            if (interaction.user.id !== OWNER_ID) {
                const supportServer = 'https://discord.gg/gJgfc8mysd';
                return interaction.reply({
                    content: `❌ **ACESSO NEGADO!**\n\n${licenseError}\n\n🔗 **Suporte:** ${supportServer}\n\nPara ativar ou renovar, utilize o comando \`/resgatarkey <chave>\` ou entre em contato no servidor acima.`,
                    flags: ['Ephemeral']
                });
            }
        }

        if (interaction.isChatInputCommand()) {
            if (interaction.commandName === 'setup-ticket') {
                await interaction.deferReply({ flags: ['Ephemeral'] });

                const settings = getSettings();

                // Tenta criar a embed com a cor das configurações.
                let embed;
                try {
                    embed = new EmbedBuilder()
                        .setTitle(settings.ticketTitle || 'Suporte')
                        .setDescription(settings.ticketDescription || 'Abra um ticket')
                        .setColor(settings.ticketColor || 'Blue')
                        .setFooter({ text: settings.ticketFooter || 'Tickets' });
                } catch (e) {
                    // Caso a cor inserida seja inválida (ex: uma palavra que nao seja cor)
                    embed = new EmbedBuilder()
                        .setTitle(settings.ticketTitle || 'Suporte')
                        .setDescription(settings.ticketDescription || 'Abra um ticket')
                        .setColor('Blue')
                        .setFooter({ text: settings.ticketFooter || 'Tickets' });
                }

                // O SEGREDINHO DAS IMAGENS: Se a imagem existir no BD de `settings`, o discord aplica o link dela!        
                if (settings.ticketBanner) {
                    embed.setImage(settings.ticketBanner);
                }
                if (settings.ticketThumbnail) {
                    embed.setThumbnail(settings.ticketThumbnail);
                }

                const button = new ActionRowBuilder()
                    .addComponents(
                        new ButtonBuilder()
                            .setCustomId('open_ticket')
                            .setLabel(settings.buttonLabel || 'Abrir Ticket')
                            .setStyle(ButtonStyle.Primary)
                            .setEmoji(settings.buttonEmoji || '✉️')
                    );

                try {
                    // Envia o painel real no canal buscando de forma assíncrona para garantir (Fetch ao invés de Cache)
                    const canalDestino = await interaction.client.channels.fetch(interaction.channelId);
                    await canalDestino.send({ embeds: [embed], components: [button] });
                    // Edita a resposta inicial (efêmera) dizendo que deu tudo certo
                    await interaction.editReply({ content: '✅ Painel gerado com sucesso logo abaixo!' });
                } catch (err) {
                    // Caso o bot não consiga enviar a mensagem neste canal (ex: Tópicos restritos)
                    console.error("Erro ao enviar embed no canal:", err);
                    await interaction.editReply({ content: '❌ Ocorreu um erro. Verifique se eu tenho permissão para enviar mensagens neste canal!' });
                }
            }

            if (interaction.commandName === 'setpainelticket') {
                const bannerOpt = interaction.options.getString('banner');
                const thumbOpt = interaction.options.getString('thumbnail');
                let mudouAlgo = false;

                const settings = getSettings();

                if (bannerOpt === 'remover') {
                    settings.ticketBanner = null; // CÓDIGO INTERNO: Limpa o banner e retira do banco
                    mudouAlgo = true;
                } else if (bannerOpt && (bannerOpt.startsWith('http://') || bannerOpt.startsWith('https://'))) { // Checa se é um link real
                    settings.ticketBanner = bannerOpt; // CÓDIGO INTERNO: Salva a Imagem no JSON de settings
                    mudouAlgo = true;
                } else if (bannerOpt) {
                    return interaction.reply({ content: '❌ O link do Banner deve ser uma URL válida começando com hhtp ou https. Ou escreva "remover".', flags: ['Ephemeral'] });
                }

                if (thumbOpt === 'remover') {
                    settings.ticketThumbnail = null; // CÓDIGO INTERNO: Limpa
                    mudouAlgo = true;
                } else if (thumbOpt && (thumbOpt.startsWith('http://') || thumbOpt.startsWith('https://'))) { // Checa se é um link real
                    settings.ticketThumbnail = thumbOpt; // CÓDIGO INTERNO: Salva no json
                    mudouAlgo = true;
                } else if (thumbOpt) {
                    return interaction.reply({ content: '❌ O link da Thumbnail deve ser uma URL válida começando com hhtp ou https. Ou escreva "remover".', flags: ['Ephemeral'] });
                }

                if (mudouAlgo) {
                    saveSettings(settings); // GRAVA AS MUDANÇAS!
                    return interaction.reply({ content: '🖼️ Imagens do painel atualizadas! Delete o painel antigo e use o comando `/setup-ticket` para gerar um novo.', flags: ['Ephemeral'] });
                } else {
                    return interaction.reply({ content: 'Você não forneceu nenhum link válido de imagem. Digite algo nas opções.', flags: ['Ephemeral'] });
                }
            }

            if (interaction.commandName === 'botconfig') {
                const settings = getSettings();

                // Cria um Modal (Janela Pop-up no Discord)
                const modal = new ModalBuilder()
                    .setCustomId('config_modal')
                    .setTitle('Configurar Painel de Tickets');

                const titleInput = new TextInputBuilder()
                    .setCustomId('config_title')
                    .setLabel('Título do Painel')
                    .setStyle(TextInputStyle.Short)
                    .setValue(settings.ticketTitle)
                    .setRequired(true);

                const descInput = new TextInputBuilder()
                    .setCustomId('config_desc')
                    .setLabel('Descrição do Painel')
                    .setStyle(TextInputStyle.Paragraph)
                    .setValue(settings.ticketDescription)
                    .setRequired(true);

                const colorInput = new TextInputBuilder()
                    .setCustomId('config_color')
                    .setLabel('Cor (Ex: Blue, Red, Green, #FF0000)')
                    .setStyle(TextInputStyle.Short)
                    .setValue(settings.ticketColor)
                    .setRequired(true);

                const buttonInput = new TextInputBuilder()
                    .setCustomId('config_button')
                    .setLabel('Texto do Botão de Abrir')
                    .setStyle(TextInputStyle.Short)
                    .setValue(settings.buttonLabel || 'Abrir Ticket')
                    .setRequired(true);

                const categoryInput = new TextInputBuilder()
                    .setCustomId('config_category')
                    .setLabel('ID da Categoria dos Tickets (Opcional)')
                    .setStyle(TextInputStyle.Short)
                    .setValue(settings.ticketCategory || '')
                    .setPlaceholder('Ex: 123456789012345678')
                    .setRequired(false);

                modal.addComponents(
                    new ActionRowBuilder().addComponents(titleInput),
                    new ActionRowBuilder().addComponents(descInput),
                    new ActionRowBuilder().addComponents(colorInput),
                    new ActionRowBuilder().addComponents(buttonInput),
                    new ActionRowBuilder().addComponents(categoryInput)
                );

                // Mostra a janela pop-up pro usuário
                await interaction.showModal(modal);
            }

            // COMANDOS DE GERENCIAMENTO DE TICKET
            const isTicketChannel = interaction.channel.name.startsWith('ticket-') || interaction.channel.name.startsWith('resolvido-');

            if (['add', 'remove', 'rename', 'close', 'claim'].includes(interaction.commandName)) {
                if (!isTicketChannel) {
                    return interaction.reply({ content: '❌ Este comando só pode ser usado dentro de um canal de ticket.', flags: ['Ephemeral'] });
                }
            }

            if (interaction.commandName === 'add') {
                const usuario = interaction.options.getUser('usuario');
                if (!usuario) return interaction.reply({ content: 'Usuário não encontrado.', flags: ['Ephemeral'] });

                await interaction.channel.permissionOverwrites.edit(usuario.id, {
                    ViewChannel: true,
                    SendMessages: true,
                    ReadMessageHistory: true
                });
                await interaction.reply(`✅ O usuário ${usuario} foi adicionado a este ticket por ${interaction.user}.`);
            }

            if (interaction.commandName === 'remove') {
                const usuario = interaction.options.getUser('usuario');
                if (!usuario) return interaction.reply({ content: 'Usuário não encontrado.', flags: ['Ephemeral'] });

                await interaction.channel.permissionOverwrites.delete(usuario.id);
                await interaction.reply(`🗑️ O usuário ${usuario} foi removido deste ticket por ${interaction.user}.`);
            }

            if (interaction.commandName === 'rename') {
                const novoNome = interaction.options.getString('nome');
                await interaction.channel.setName(novoNome);
                await interaction.reply(`✏️ O nome do ticket foi alterado para \`${novoNome}\` por ${interaction.user}.`);
            }

            if (interaction.commandName === 'close') {
                await interaction.reply('🔒 Este ticket foi fechado por comando e será deletado em 5 segundos...');
                setTimeout(() => {
                    interaction.channel.delete().catch(console.error);
                }, 5000);
            }

            if (interaction.commandName === 'claim') {
                // Verifica permissão pra claim (Requer admin ou pode ser modificado no futuro para Staff)
                if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
                    return interaction.reply({ content: '❌ Apenas administradores/staff podem assumir um ticket.', flags: ['Ephemeral'] });
                }

                const claimEmbed = new EmbedBuilder()
                    .setTitle('✋ Ticket Assumido')
                    .setDescription(`Este ticket agora está sendo atendido por **${interaction.user.tag}**.\nPor favor, aguarde suas instruções.`)
                    .setColor('Yellow')
                    .setTimestamp();

                await interaction.reply({ embeds: [claimEmbed] });
            }

            if (interaction.commandName === 'gerarkey') {
                if (interaction.user.id !== OWNER_ID) {
                    return interaction.reply({ content: '❌ Apenas o dono do bot pode gerar novas chaves!', flags: ['Ephemeral'] });
                }

                const plano = interaction.options.getString('plano');
                const newKey = generateKeyString();

                const keys = getKeys();
                keys.push({
                    key: newKey,
                    plano: plano,
                    usada: false,
                    por: null,
                    data: new Date().toISOString()
                });
                saveKeys(keys);

                await interaction.reply({ content: `🔑 **Nova Chave Gerada!**\n\n**Chave:** \`${newKey}\`\n**Plano:** \`${plano}\`\n\n*Envie este código para o comprador.*`, flags: ['Ephemeral'] });
            }

            if (interaction.commandName === 'resgatarkey') {
                const userKey = interaction.options.getString('key').toUpperCase();
                const keys = getKeys();
                const keyIndex = keys.findIndex(k => k.key === userKey && !k.usada);

                if (keyIndex === -1) {
                    return interaction.reply({ content: '❌ Chave inválida ou já utilizada.', flags: ['Ephemeral'] });
                }

                keys[keyIndex].usada = true;
                keys[keyIndex].por = interaction.user.id;
                keys[keyIndex].guildId = interaction.guildId;
                keys[keyIndex].dataResgate = new Date().toISOString();
                keys[keyIndex].status = 'ativo';

                const plano = keys[keyIndex].plano;
                if (plano === 'mensal') {
                    const expiryDate = new Date();
                    expiryDate.setDate(expiryDate.getDate() + 30);
                    keys[keyIndex].expiresAt = expiryDate.toISOString();
                } else {
                    keys[keyIndex].expiresAt = null; // Lifetime
                }

                saveKeys(keys);

                const expiryText = keys[keyIndex].expiresAt ? `\n📅 **Expira em:** <t:${Math.floor(new Date(keys[keyIndex].expiresAt).getTime() / 1000)}:R>` : '\n📅 **Plano:** Vitalício';
                await interaction.reply({ content: `✅ **LICENÇA ATIVADA!**\n\nEste servidor agora possui acesso ao plano **${plano.toUpperCase()}**. ${expiryText}\nObrigado por utilizar o RMD STORE Ticket!` });
            }

            if (interaction.commandName === 'managekey') {
                if (interaction.user.id !== OWNER_ID) {
                    return interaction.reply({ content: '❌ Apenas o dono do bot pode gerenciar chaves!', flags: ['Ephemeral'] });
                }

                const keyInput = interaction.options.getString('key');
                const acao = interaction.options.getString('acao');
                const keys = getKeys();
                const keyIndex = keys.findIndex(k => k.key === keyInput);

                if (keyIndex === -1) {
                    return interaction.reply({ content: '❌ Chave não encontrada.', flags: ['Ephemeral'] });
                }

                if (acao === 'pausar') {
                    keys[keyIndex].status = 'pausado';
                    await interaction.reply({ content: `⏸️ Chave \`${keyInput}\` foi **PAUSADA**. O servidor perderá acesso até que seja despausada.`, flags: ['Ephemeral'] });
                } else if (acao === 'despausar') {
                    keys[keyIndex].status = 'ativo';
                    await interaction.reply({ content: `▶️ Chave \`${keyInput}\` foi **REATIVADA**.`, flags: ['Ephemeral'] });
                } else if (acao === 'banir') {
                    keys[keyIndex].status = 'banido';
                    await interaction.reply({ content: `🚫 Chave \`${keyInput}\` foi **BANIDA** permanentemente.`, flags: ['Ephemeral'] });
                } else if (acao === 'desbanir') {
                    keys[keyIndex].status = 'ativo';
                    await interaction.reply({ content: `🔓 Banimento da chave \`${keyInput}\` foi **REMOVIDO**.`, flags: ['Ephemeral'] });
                } else if (acao === 'excluir') {
                    keys.splice(keyIndex, 1);
                    await interaction.reply({ content: `🗑️ Chave \`${keyInput}\` foi **DELETADA** permanentemente.`, flags: ['Ephemeral'] });
                }

                saveKeys(keys);
            }

            if (interaction.commandName === 'painelpago') {
                const settings = getSettings();

                const embed = new EmbedBuilder()
                    .setTitle('🛒 PAINEL DE VENDAS - RMD STORE TICKET')
                    .setDescription('Seja bem-vindo à nossa loja! Escolha um dos planos abaixo para ver mais detalhes e como adquirir sua licença.')
                    .setColor('Orange')
                    .addFields(
                        { name: '⭐ Plano Mensal', value: 'Acesso completo por 30 dias.', inline: true },
                        { name: '💎 Plano Lifetime', value: 'Acesso vitalício ao sistema.', inline: true }
                    )
                    .setFooter({ text: 'Selecione abaixo o seu plano desejado' });

                if (settings.salesBanner) {
                    embed.setImage(settings.salesBanner);
                }

                const selectMenu = new ActionRowBuilder()
                    .addComponents(
                        new StringSelectMenuBuilder()
                            .setCustomId('venda_options')
                            .setPlaceholder('Escolha um plano para comprar')
                            .addOptions(
                                new StringSelectMenuOptionBuilder()
                                    .setLabel('Plano Mensal')
                                    .setDescription('R$ 65,00 - Acesso por 30 dias')
                                    .setValue('compra_mensal')
                                    .setEmoji('⭐'),
                                new StringSelectMenuOptionBuilder()
                                    .setLabel('Plano Lifetime')
                                    .setDescription('R$ 165,00 - Acesso vitalício')
                                    .setValue('compra_lifetime')
                                    .setEmoji('👑')
                            )
                    );

                await interaction.channel.send({ embeds: [embed], components: [selectMenu] });
                await interaction.reply({ content: '✅ Painel de vendas enviado!', flags: ['Ephemeral'] });
            }

            if (interaction.commandName === 'ajuda-ia') {
                const pergunta = interaction.options.getString('pergunta').toLowerCase();
                let resposta = "Lamento, não entendi sua pergunta. Tente perguntar sobre 'banner', 'categoria', 'keys', 'venda' ou 'commands'.";

                if (pergunta.includes('banner') || pergunta.includes('imagem')) {
                    resposta = "📸 **Como configurar o Banner:**\nUse `/setpainelticket banner:URL` para trocar a imagem grande e `/setpainelticket thumbnail:URL` para a pequena. Para remover, digite 'remover' no lugar da URL.";
                } else if (pergunta.includes('categoria')) {
                    resposta = "📁 **Como configurar a Categoria:**\nUse `/botconfig`, e no final do formulário, coloque o **ID da Categoria**. Os novos tickets serão criados lá!";
                } else if (pergunta.includes('key') || pergunta.includes('chave') || pergunta.includes('gerar') || pergunta.includes('resgatar') || pergunta.includes('expira') || pergunta.includes('validade')) {
                    resposta = "🔑 **Gerenciamento de Keys:**\n- Para **GERAR**: Use `/gerarkey` (Apenas o dono).\n- Para **RESGATAR**: O cliente usa `/resgatarkey <chave>`.\n- **Validade**: Chaves mensais expiram em 30 dias e são bloqueadas automaticamente.";
                } else if (pergunta.includes('manage') || pergunta.includes('controlar') || pergunta.includes('pausar') || pergunta.includes('bloquear') || pergunta.includes('deletar')) {
                    resposta = "🎛️ **Controle de Licenças (Dono apenas):**\nUse `/managekey` para:\n- **Pausar**: Bloqueia o acesso do servidor na hora.\n- **Despausar**: Reativa a licença.\n- **Bloquear/Excluir**: Remove a chave do sistema.";
                } else if (pergunta.includes('venda') || pergunta.includes('painel')) {
                    resposta = "🛒 **Painel de Vendas:**\nUse `/painelpago` para enviar o menu de vendas. Use `/setpainelvendas <url>` para colocar um Banner ou GIF no painel.";
                } else if (pergunta.includes('nome') || pergunta.includes('foto') || pergunta.includes('avatar') || pergunta.includes('perfil')) {
                    resposta = "🎭 **Personalização do Bot:**\nUse `/setbotname <nome>` para mudar o nome do bot e `/setbotavatar <url>` para mudar a foto de perfil. *Apenas o dono pode usar esses comandos.*";
                } else if (pergunta.includes('link') || pergunta.includes('segurança') || pergunta.includes('bypass') || pergunta.includes('ban') || pergunta.includes('punir')) {
                    resposta = "🛡️ **Segurança e Anti-Link:**\nO bot bloqueia links. 1ª vez dá **Silêncio (1h)** e a 2ª vez dá **BANIMENTO**. Tudo é registrado se as logs estiverem ativas!";
                } else if (pergunta.includes('log') || pergunta.includes('registro') || pergunta.includes('canal')) {
                    resposta = "📜 **Sistema de Logs:**\nUse `/setlogs <canal>` para definir onde o bot avisará sobre ações. Requer permissão de Administrador e Licença ativa.";
                } else if (pergunta.includes('spam') || pergunta.includes('delay') || pergunta.includes('cooldown') || pergunta.includes('esperar')) {
                    resposta = "⏳ **Sistema Anti-Spam:**\nPara evitar poluição, os botões (como 'Pedir Ajuda') têm um cooldown de **30 segundos**. Se clicar muito rápido, o bot pedirá para você esperar.";
                } else if (pergunta.includes('commands') || pergunta.includes('comandos') || pergunta.includes('ajuda')) {
                    resposta = "📜 **Principais Comandos:**\n`/setup-ticket`: Inicia o painel.\n`/botconfig`: Muda textos.\n`/add`/`/remove`: Gerencia membros.\n`/setbotname`/`/setbotavatar`: Muda nome/foto.";
                }

                const iaEmbed = new EmbedBuilder()
                    .setTitle('🤖 Assistente IA - RMD STORE Ticket')
                    .setDescription(resposta)
                    .setColor('Aqua')
                    .setFooter({ text: 'Dica: Seja específico em sua pergunta!' });

                await interaction.reply({ embeds: [iaEmbed], flags: ['Ephemeral'] });
            }

            if (interaction.commandName === 'setpainelvendas') {
                const url = interaction.options.getString('url');
                const settings = getSettings();

                if (url === 'remover') {
                    settings.salesBanner = null;
                    saveSettings(settings);
                    return interaction.reply({ content: '✅ Banner do painel de vendas removido!', flags: ['Ephemeral'] });
                }

                if (!url.startsWith('http')) {
                    return interaction.reply({ content: '❌ Forneça uma URL válida!', flags: ['Ephemeral'] });
                }

                settings.salesBanner = url;
                saveSettings(settings);
                await interaction.reply({ content: '✅ Banner/GIF do painel de vendas atualizado!', flags: ['Ephemeral'] });
            }

            if (interaction.commandName === 'setbotname') {
                if (interaction.user.id !== OWNER_ID) {
                    return interaction.reply({ content: '❌ Apenas o dono do bot pode mudar o nome!', flags: ['Ephemeral'] });
                }

                const novoNome = interaction.options.getString('nome');
                try {
                    await client.user.setUsername(novoNome);
                    await interaction.reply({ content: `✅ Nome do bot alterado para **${novoNome}** com sucesso!`, flags: ['Ephemeral'] });
                } catch (error) {
                    console.error(error);
                    await interaction.reply({ content: '❌ Erro ao mudar o nome. O Discord limita mudanças de nome a 2 vezes por hora.', flags: ['Ephemeral'] });
                }
            }

            if (interaction.commandName === 'setbotavatar') {
                if (interaction.user.id !== OWNER_ID) {
                    return interaction.reply({ content: '❌ Apenas o dono do bot pode mudar o avatar!', flags: ['Ephemeral'] });
                }

                const url = interaction.options.getString('url');
                try {
                    await client.user.setAvatar(url);
                    await interaction.reply({ content: '✅ Foto de perfil do bot alterada com sucesso!', flags: ['Ephemeral'] });
                } catch (error) {
                    console.error(error);
                    await interaction.reply({ content: '❌ Erro ao mudar o avatar. Verifique se o link é uma imagem válida ou se atingiu o limite de trocas do Discord.', flags: ['Ephemeral'] });
                }
            }

            if (interaction.commandName === 'help') {
                const helpEmbed = new EmbedBuilder()
                    .setTitle('📚 Central de Ajuda - RMD STORE Ticket')
                    .setDescription('Confira abaixo todos os comandos disponíveis organizados por categoria.')
                    .setColor('Orange')
                    .setThumbnail(client.user.displayAvatarURL())
                    .addFields(
                        {
                            name: '🎫 Comandos de Ticket',
                            value: '`/setup-ticket` - Cria o painel de atendimento\n`/botconfig` - Personaliza textos/ID da categoria\n`/add` - Adiciona membro ao ticket\n`/remove` - Remove membro do ticket\n`/rename` - Muda o nome do canal\n`/close` - Fecha o ticket\n`/claim` - Assume o atendimento'
                        },
                        {
                            name: '🛒 Comandos de Venda',
                            value: '`/painelpago` - Envia o menu de vendas\n`/resgatarkey` - Ativa uma licença\n`/setpainelvendas` - Muda o banner do painel de vendas'
                        },
                        {
                            name: '🛡️ Comandos de Gestão (Dono)',
                            value: '`/gerarkey` - Gera novas licenças\n`/managekey` - Pausa/Bloqueia/Exclui keys\n`/setbotname` - Muda nome do bot\n`/setbotavatar` - Muda foto do bot\n`/setlogs` - Configura o canal de logs'
                        },
                        {
                            name: '🤖 Utilitários',
                            value: '`/ajuda-ia` - Tira dúvidas com a IA\n`/help` - Mostra este menu'
                        }
                    )
                    .setFooter({ text: 'RMD STORE Ticket - Transformando seu atendimento' })
                    .setTimestamp();

                await interaction.reply({ embeds: [helpEmbed], flags: ['Ephemeral'] });
            }

            if (interaction.commandName === 'setlogs') {
                const canal = interaction.options.getChannel('canal');
                const settings = getSettings();
                settings.logChannelId = canal.id;
                saveSettings(settings);

                await interaction.reply({ content: `✅ Canal de logs definido para ${canal} com sucesso!`, flags: ['Ephemeral'] });

                const testEmbed = new EmbedBuilder()
                    .setTitle('⚙️ Sistema de Logs Ativado')
                    .setDescription(`As logs do **RMD STORE Ticket** serão enviadas aqui a partir de agora.`)
                    .setColor('Green')
                    .setTimestamp();
                canal.send({ embeds: [testEmbed] });
            }

            if (interaction.commandName === 'painelkeys') {
                if (interaction.user.id !== OWNER_ID) {
                    return interaction.reply({ content: '❌ Apenas o dono do bot pode visualizar todas as chaves!', flags: ['Ephemeral'] });
                }

                const keys = getKeys();
                if (keys.length === 0) {
                    return interaction.reply({ content: '📭 Nenhuma chave foi gerada ainda.', flags: ['Ephemeral'] });
                }

                const embed = new EmbedBuilder()
                    .setTitle('🔑 Painel de Chaves Geradas')
                    .setColor('Blue')
                    .setTimestamp()
                    .setFooter({ text: 'RMD STORE - Gestão de Licenças' });

                let keyList = '';
                keys.forEach((k, index) => {
                    const status = k.usada ? '✅ Usada' : '⏳ Disponível';
                    const plano = k.plano === 'lifetime' ? '💎 Vitalício' : '⭐ Mensal';
                    const resgatadaPor = k.por ? `\n   👤 Por: <@${k.por}>` : '';
                    
                    keyList += `**${index + 1}.** \`${k.key}\`\n   Plano: ${plano} | Status: ${status}${resgatadaPor}\n\n`;
                });

                embed.setDescription(keyList.substring(0, 4000));

                await interaction.reply({ embeds: [embed], flags: ['Ephemeral'] });
            }

            if (interaction.commandName === 'setstaff') {
                const cargo = interaction.options.getRole('cargo');
                const settings = getSettings();
                settings.staffRoleId = cargo.id;
                saveSettings(settings);

                await interaction.reply({ content: `✅ Cargo de staff definido para ${cargo} com sucesso!`, flags: ['Ephemeral'] });
            }
        }

        // Quando o usuário envia a janela pop-up (Modal)
        if (interaction.isModalSubmit()) {
            if (interaction.customId === 'config_modal') {
                const settings = getSettings();

                settings.ticketTitle = interaction.fields.getTextInputValue('config_title');
                settings.ticketDescription = interaction.fields.getTextInputValue('config_desc');
                settings.ticketColor = interaction.fields.getTextInputValue('config_color');
                settings.buttonLabel = interaction.fields.getTextInputValue('config_button');
                settings.ticketCategory = interaction.fields.getTextInputValue('config_category') || null;

                saveSettings(settings);

                await interaction.reply({ content: '✅ Configurações salvas com sucesso! Use `/setup-ticket` para criar o novo painel preenchido com suas modificações.', flags: ['Ephemeral'] }).catch(() => { });
            }
        }

        // Gerenciamento de Menus Suspensos (Select Menus)
        if (interaction.isStringSelectMenu()) {
            if (interaction.customId === 'ticket_options') {
                const escolha = interaction.values[0];

                // Já manda o sinal pro Discord que recebemos o clique (Evita "Não respondeu")
                await interaction.deferUpdate().catch(() => { });

                if (escolha === 'painel_membro') {
                    const memberRow = new ActionRowBuilder()
                        .addComponents(
                            new ButtonBuilder()
                                .setCustomId('member_close_ticket')
                                .setLabel('Fechar Ticket')
                                .setStyle(ButtonStyle.Danger)
                                .setEmoji('🔒'),
                            new ButtonBuilder()
                                .setCustomId('member_help')
                                .setLabel('Pedir Ajuda')
                                .setStyle(ButtonStyle.Primary)
                                .setEmoji('🙋')
                        );

                    await interaction.followUp({ content: '👤 **Opções do Membro**\nSelecione a ação desejada abaixo:', components: [memberRow], flags: ['Ephemeral'] }).catch(() => { });
                }

                if (escolha === 'painel_staff') {
                    const settings = getSettings();
                    const hasRole = settings.staffRoleId && interaction.member.roles.cache.has(settings.staffRoleId);
                    const isOwner = interaction.user.id === OWNER_ID;

                    if (!hasRole && !isOwner) {
                        return interaction.followUp({ content: '❌ Acesso negado. Apenas usuários com o cargo de Staff definido no `/setstaff` podem acessar este painel!', flags: ['Ephemeral'] }).catch(() => { });
                    }

                    const staffRow = new ActionRowBuilder()
                        .addComponents(
                            new ButtonBuilder()
                                .setCustomId('staff_claim')
                                .setLabel('Assumir Ticket')
                                .setStyle(ButtonStyle.Success)
                                .setEmoji('✋'),
                            new ButtonBuilder()
                                .setCustomId('staff_force_close')
                                .setLabel('Forçar Fechamento')
                                .setStyle(ButtonStyle.Danger)
                                .setEmoji('🛑')
                        );

                    await interaction.followUp({ content: '🕴️ **Painel de Controle Staff**\nOpções restritas ativadas:', components: [staffRow], flags: ['Ephemeral'] }).catch(() => { });
                }
            }

            if (interaction.customId === 'venda_options') {
                const escolha = interaction.values[0];
                await interaction.deferUpdate().catch(() => { });

                let planoNome = escolha === 'compra_mensal' ? 'Mensal' : 'Lifetime';
                let valor = escolha === 'compra_mensal' ? 'R$ 65,00' : 'R$ 165,00';

                const instrucoes = new EmbedBuilder()
                    .setTitle(`Pedido de Licença: ${planoNome}`)
                    .setDescription(`Você escolheu o plano **${planoNome}**.\n\n💵 **Valor:** \`${valor}\`\n\nPara finalizar sua compra, abra um **TICKET DE SUPORTE** aqui no servidor e informe o plano desejado.\n\n*A entrega da Key é feita manualmente pela nossa equipe após o pagamento.*`)
                    .setColor('Green');

                await interaction.followUp({ embeds: [instrucoes], flags: ['Ephemeral'] }).catch(() => { });
            }
        }

        // Gerenciamento de Botões
        if (interaction.isButton()) {
            const cooldownKey = `${interaction.user.id}-${interaction.customId}`;
            const cooldownAmount = 30000; // 30 segundos

            if (cooldowns.has(cooldownKey)) {
                const expirationTime = cooldowns.get(cooldownKey) + cooldownAmount;
                if (now < expirationTime) {
                    const timeLeft = Math.ceil((expirationTime - now) / 1000);
                    return interaction.reply({ content: `⚠️ Aguarde **${timeLeft}s** antes de clicar novamente!`, flags: ['Ephemeral'] }).catch(() => { });
                }
            }

            // Define o cooldown IMEDIATAMENTE para evitar race conditions
            cooldowns.set(cooldownKey, now);
            // Remove o cooldown após o tempo passar (opcional, mas limpa memória)
            setTimeout(() => cooldowns.delete(cooldownKey), cooldownAmount);

            if (interaction.customId === 'open_ticket') {
                if (openingTickets.has(interaction.user.id)) return; // Já está abrindo um ticket, ignora o segundo clique
                openingTickets.add(interaction.user.id);

                try {
                    await interaction.deferReply({ flags: ['Ephemeral'] }).catch(() => { });

                    // Busca todos os canais para garantir que não haverá duplicatas
                    const allChannels = await interaction.guild.channels.fetch().catch(() => new Map());

                    // CHECAGEM DEFINITIVA: Olha o nome E o tópico (onde guardaremos o ID)
                    const existingChannel = allChannels.find(c =>
                        (c.topic && c.topic.includes(interaction.user.id)) ||
                        (c.name.includes(interaction.user.id)) ||
                        (c.name === `ticket-${interaction.user.username.toLowerCase()}`)
                    );

                    if (existingChannel) {
                        return interaction.editReply(`❌ Você já possui um ticket aberto em ${existingChannel}. Encerre o atual antes de abrir outro!`).catch(() => { });
                    }

                    const nomeCanal = `ticket-${interaction.user.username.toLowerCase()}`;
                    const settings = getSettings();
                    const channelOptions = {
                        name: nomeCanal,
                        type: ChannelType.GuildText,
                        topic: `ID do Usuário: ${interaction.user.id}`, // Guardamos o ID aqui para sempre achar!
                        permissionOverwrites: [
                            {
                                id: interaction.guild.id,
                                deny: [PermissionsBitField.Flags.ViewChannel],
                            },
                            {
                                id: interaction.user.id,
                                allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory],
                            },
                        ],
                    };

                    if (settings.ticketCategory) {
                        channelOptions.parent = settings.ticketCategory;
                    }

                    const channel = await interaction.guild.channels.create(channelOptions);

                    const dataDeAbertura = `<t:${Math.floor(Date.now() / 1000)}:R>`;

                    const embed = new EmbedBuilder()
                        .setDescription(`🔔 **Olá ${interaction.user}! Seja bem-vindo(a) ao seu ticket.**\n\n⚡ Os **TICKETS** são totalmente privados, apenas membros da STAFF possuem acesso a este canal.\n\n🚨 Evite **MARCAÇÕES**. Aguarde até que um **STAFF** te atenda.\n\n🕴️ Staff que assumiu o ticket: **Ninguém ainda**\n📩 Motivo do Ticket: **Não Escolhido**\n\n⏰ Horário de abertura: **${dataDeAbertura}** (agora)`)
                        .setColor('#5865F2')
                        .setTimestamp();

                    const selectMenu = new ActionRowBuilder()
                        .addComponents(
                            new StringSelectMenuBuilder()
                                .setCustomId('ticket_options')
                                .setPlaceholder('📃 Selecione um painel')
                                .addOptions(
                                    new StringSelectMenuOptionBuilder()
                                        .setLabel('Painel Membro')
                                        .setDescription('Acesse as opções do membro')
                                        .setValue('painel_membro')
                                        .setEmoji('👤'),
                                    new StringSelectMenuOptionBuilder()
                                        .setLabel('Painel Staff')
                                        .setDescription('Acesse as opções da staff')
                                        .setValue('painel_staff')
                                        .setEmoji('🕴️')
                                )
                        );

                    await channel.send({
                        content: `Bem-vindo(a) a ${channel}・${interaction.user.username}-ticket!\n${interaction.user}`,
                        embeds: [embed],
                        components: [selectMenu]
                    });

                    const logEmbed = new EmbedBuilder()
                        .setTitle('📩 Ticket Aberto')
                        .setColor('Blue')
                        .addFields(
                            { name: '👤 Usuário', value: `${interaction.user.tag} (${interaction.user.id})`, inline: true },
                            { name: '📁 Canal', value: `${channel}`, inline: true },
                            { name: '⏰ Horário', value: dataDeAbertura }
                        )
                        .setTimestamp();
                    sendLog(interaction.guild, logEmbed);

                    await interaction.editReply(`✅ Seu ticket foi criado com sucesso em ${channel}!`);

                } catch (err) {
                    console.error("Erro ao criar ticket:", err);
                    if (interaction.deferred || interaction.replied) {
                        await interaction.editReply("❌ Ocorreu um erro ao criar seu ticket. Verifique as permissões do bot.").catch(() => { });
                    }
                } finally {
                    openingTickets.delete(interaction.user.id); // Libera a trava sempre
                }
            }

            if (interaction.customId === 'member_close_ticket' || interaction.customId === 'staff_force_close' || interaction.customId === 'close_ticket') {
                try {
                    await interaction.reply('🔒 Gerando transcript e fechando ticket em 5 segundos...').catch(() => { });

                    // Gerar Transcript
                    const attachment = await transcript.createTranscript(interaction.channel, {
                        limit: -1, // Sem limite de mensagens
                        fileName: `transcript-${interaction.channel.name}.html`,
                        returnType: 'attachment',
                        poweredBy: false
                    });

                    const logEmbed = new EmbedBuilder()
                        .setTitle('🔒 Ticket Fechado')
                        .setColor('Red')
                        .addFields(
                            { name: '👤 Fechado por', value: `${interaction.user.tag} (${interaction.user.id})`, inline: true },
                            { name: '📂 Canal', value: `\`${interaction.channel.name}\``, inline: true }
                        )
                        .setTimestamp();

                    await sendLog(interaction.guild, logEmbed, [attachment]);

                } catch (err) {
                    console.error("Erro ao gerar transcript:", err);
                }

                setTimeout(() => {
                    if (interaction.channel) {
                        interaction.channel.delete().catch(() => { });
                    }
                }, 5000);
            }

            if (interaction.customId === 'staff_claim') {
                // Responde logo pro Discord não dar timeout
                await interaction.reply({ content: `✅ Você assumiu este ticket!`, flags: ['Ephemeral'] }).catch(() => { });

                const embedOriginal = interaction.message.embeds[0];
                if (!embedOriginal) return;

                const oldDesc = embedOriginal.description || '';
                const newDesc = oldDesc.replace(/🕴️ Staff que assumiu o ticket: \*\*.*?\*\*/, `🕴️ Staff que assumiu o ticket: **${interaction.user.tag}**`);

                const newEmbed = EmbedBuilder.from(embedOriginal)
                    .setDescription(newDesc)
                    .setColor('Yellow');

                await interaction.message.edit({ embeds: [newEmbed] }).catch(() => { });

                // Muda o nome do canal para indicar que foi assumido
                const nomeBase = interaction.channel.name.replace('ticket-', 'assumido-');
                await interaction.channel.setName(nomeBase).catch(() => { });
            }

            if (interaction.customId === 'member_help') {
                await interaction.reply({ content: '🔔 Notificamos a Staff! Em breve alguém virá aqui.', flags: ['Ephemeral'] }).catch(() => { });
                await interaction.channel.send(`🚨 **Atenção Staff**, o usuário ${interaction.user} está solicitando ajuda neste ticket!`).catch(() => { });
            }
        }
    } catch (err) {
        console.error("ERRO CRÍTICO NA INTERAÇÃO:", err);
        if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({ content: '❌ Ocorreu um erro interno ao processar sua solicitação.', flags: ['Ephemeral'] }).catch(() => { });
        }
    }
});

client.login(process.env.TOKEN);
