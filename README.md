# Discord Local Music Bot

> This project (code + docs) was built with the help of AI.

Note: I made this because the existing Discord music bots I found didn't support options i wanted (playing from a file) so I built my own instead.
description - A private, local Discord bot that plays music from a local folder in a voice channel. Runs entirely on your own machin.

## Features

- Reads audio files (`.mp3`, `.wav`, `.ogg`, `.flac`, `.m4a`) from a local `music/` folder
- Slash commands: `/play`, `/skip`, `/pause`, `/resume`, `/stop`, `/queue`
- Automatically loops the playlist
- Picks up new files added to `music/` on the next `/play`

## Setup

1. Clone the repo and install dependencies:

   ```
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your own values:

   ```
   DISCORD_TOKEN=your_bot_token_here
   CLIENT_ID=your_application_client_id_here
   GUILD_ID=your_server_id_here
   ```

   - `DISCORD_TOKEN` — Bot tab of your application on the [Discord Developer Portal](https://discord.com/developers/applications)
   - `CLIENT_ID` — General Information tab, "Application ID"
   - `GUILD_ID` — your server's ID (right-click server icon in Discord with Developer Mode enabled → Copy Server ID)

3. Invite the bot to your server via OAuth2 URL Generator with scopes `bot` + `applications.commands`, and permissions `Connect`, `Speak`, `Use Slash Commands`, `View Channels`.

4. Register the slash commands (run once, and again whenever commands change):
   ```
   npm run deploy
   ```

## Usage

1. Drop your audio files into the `music/` folder.
2. Start the bot:
   ```
   npm start
   ```
3. In Discord, join a voice channel and run:
   - `/play` — bot joins and starts the playlist
   - `/skip` — next track
   - `/pause` / `/resume`
   - `/stop` — stops and leaves the voice channel
   - `/queue` — shows the current playlist and what's playing

The bot only runs while `npm start` is active in a terminal — closing it takes the bot offline.
