// Registers the slash commands (/play, /skip, /stop, /pause, /resume, /queue)
// with your Discord server. Run this once, and again any time you change
// the command list below.

require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder().setName('play').setDescription('Join your voice channel and start the playlist'),
  new SlashCommandBuilder().setName('skip').setDescription('Skip the current song'),
  new SlashCommandBuilder().setName('stop').setDescription('Stop playback and leave the voice channel'),
  new SlashCommandBuilder().setName('pause').setDescription('Pause the current song'),
  new SlashCommandBuilder().setName('resume').setDescription('Resume the current song'),
  new SlashCommandBuilder().setName('queue').setDescription('Show the current playlist and what is playing'),
].map(command => command.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log(`Registering ${commands.length} slash commands...`);

    // Guild-scoped registration: commands appear instantly in your one server.
    // (Global registration can take up to an hour to propagate.)
    await rest.put(
      Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
      { body: commands }
    );

    console.log('Slash commands registered successfully.');
  } catch (error) {
    console.error('Failed to register commands:', error);
  }
})();
