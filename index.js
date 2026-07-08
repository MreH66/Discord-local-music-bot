require('dotenv').config();
const fs = require('fs');
const path = require('path');
const {
  Client,
  GatewayIntentBits,
  MessageFlags,
} = require('discord.js');
const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  entersState,
  StreamType,
} = require('@discordjs/voice');

const MUSIC_DIR = path.join(__dirname, 'music');
const SUPPORTED_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.flac', '.m4a'];

// ---- Client setup ----
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

// ---- Per-guild playback state ----
// Keyed by guildId so the bot could technically run in more than one
// server at once, even though you're only using it in one.
const guildStates = new Map();

function getGuildState(guildId) {
  if (!guildStates.has(guildId)) {
    const state = {
      connection: null,
      player: createAudioPlayer(),
      playlist: [],
      currentIndex: 0,
      voiceChannelId: null,
    };

    // Auto-advance to the next track whenever the current one finishes.
    // AudioPlayerStatus.Idle fires both on natural end-of-track and after
    // player.stop(), so only auto-advance if we still have an active
    // connection (i.e. we didn't just run /stop).
    state.player.on(AudioPlayerStatus.Idle, () => {
      if (state.connection) {
        advanceAndPlay(guildId);
      }
    });

    guildStates.set(guildId, state);
  }
  return guildStates.get(guildId);
}

// ---- Playlist scanning ----
function scanMusicFolder() {
  if (!fs.existsSync(MUSIC_DIR)) {
    fs.mkdirSync(MUSIC_DIR, { recursive: true });
    return [];
  }

  return fs
    .readdirSync(MUSIC_DIR)
    .filter(file => SUPPORTED_EXTENSIONS.includes(path.extname(file).toLowerCase()))
    .sort();
}

// ---- Playback ----
function playSongAtIndex(guildId) {
  const state = getGuildState(guildId);

  if (state.playlist.length === 0) {
    console.log('Playlist is empty. Add files to the music/ folder.');
    return;
  }

  // Loop back to the start when we reach the end.
  if (state.currentIndex >= state.playlist.length) {
    state.currentIndex = 0;
  }

  const songFile = state.playlist[state.currentIndex];
  const songPath = path.join(MUSIC_DIR, songFile);

  const resource = createAudioResource(songPath, {
    inputType: StreamType.Arbitrary,
  });

  state.player.play(resource);
  console.log(`Now playing: ${songFile} (${state.currentIndex + 1}/${state.playlist.length})`);
}

function advanceAndPlay(guildId) {
  const state = getGuildState(guildId);
  state.currentIndex++;
  if (state.currentIndex >= state.playlist.length) {
    state.currentIndex = 0; // loop the playlist
  }
  playSongAtIndex(guildId);
}

// ---- Bot ready ----
client.once('clientReady', () => {
  console.log(`Logged in as ${client.user.tag}`);
  console.log('Scanning music folder...');
  const files = scanMusicFolder();
  console.log(`Found ${files.length} track(s):`, files);
});

// ---- Slash command handling ----
client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const { commandName, guildId, member } = interaction;
  const state = getGuildState(guildId);

  switch (commandName) {
    case 'play': {
      const voiceChannel = member.voice.channel;
      if (!voiceChannel) {
        await interaction.reply({ content: 'Join a voice channel first.', flags: MessageFlags.Ephemeral });
        return;
      }

      // Joining voice can take a couple seconds, which can exceed Discord's
      // 3-second initial response window. Defer immediately so Discord
      // shows "Bot is thinking..." and keeps the interaction alive while
      // we do the slower work below.
      await interaction.deferReply();

      // Refresh the playlist each time /play is used, so newly added
      // files in the music folder get picked up without a restart.
      state.playlist = scanMusicFolder();
      if (state.playlist.length === 0) {
        await interaction.editReply('No supported audio files found in the music/ folder.');
        return;
      }

      state.voiceChannelId = voiceChannel.id;

      const connection = joinVoiceChannel({
        channelId: voiceChannel.id,
        guildId: guildId,
        adapterCreator: interaction.guild.voiceAdapterCreator,
        debug: true,
      });

      connection.on('stateChange', (oldState, newState) => {
        console.log(`Voice connection: ${oldState.status} -> ${newState.status}`);
      });

      connection.on('debug', message => {
        console.log(`[voice debug] ${message}`);
      });

      connection.on('error', err => {
        console.error('Voice connection error event:', err);
      });

      try {
        await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
      } catch (err) {
        console.error('Voice connection failed to become ready:', err);
        console.error('Connection state at failure:', connection.state.status);
        connection.destroy();
        await interaction.editReply('Could not join the voice channel in time. Check the terminal for the detailed error.');
        return;
      }

      state.connection = connection;
      connection.subscribe(state.player);

      state.currentIndex = 0;
      playSongAtIndex(guildId);

      await interaction.editReply(`Playing: **${state.playlist[state.currentIndex]}**`);
      break;
    }

    case 'skip': {
      if (!state.connection) {
        await interaction.reply({ content: 'Nothing is playing.', flags: MessageFlags.Ephemeral });
        return;
      }
      advanceAndPlay(guildId);
      await interaction.reply(`Skipped to: **${state.playlist[state.currentIndex]}**`);
      break;
    }

    case 'stop': {
      if (state.connection) {
        state.player.stop();
        state.connection.destroy();
        state.connection = null;
      }
      state.playlist = [];
      state.currentIndex = 0;
      await interaction.reply('Stopped playback and left the voice channel.');
      break;
    }

    case 'pause': {
      if (state.player.state.status === AudioPlayerStatus.Playing) {
        state.player.pause();
        await interaction.reply('Paused.');
      } else {
        await interaction.reply({ content: 'Nothing is playing.', flags: MessageFlags.Ephemeral });
      }
      break;
    }

    case 'resume': {
      if (state.player.state.status === AudioPlayerStatus.Paused) {
        state.player.unpause();
        await interaction.reply('Resumed.');
      } else {
        await interaction.reply({ content: 'Playback is not paused.', flags: MessageFlags.Ephemeral });
      }
      break;
    }

    case 'queue': {
      if (state.playlist.length === 0) {
        await interaction.reply({ content: 'Playlist is empty.', flags: MessageFlags.Ephemeral });
        return;
      }
      const list = state.playlist
        .map((song, i) => `${i === state.currentIndex ? '**▶ ' : ''}${i + 1}. ${song}${i === state.currentIndex ? '**' : ''}`)
        .join('\n');
      await interaction.reply(list);
      break;
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
