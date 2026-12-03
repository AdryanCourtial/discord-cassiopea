require('dotenv').config();

module.exports = {
  apps: [
    {
      name: 'bot-discord',
      script: './dist/index.js',
      instances: 1,
      exec_mode: 'cluster',
      env_production: {
        NODE_ENV: 'production',
        TOKEN: process.env.TOKEN,
        PRIVATE_KEY: process.env.PRIVATE_KEY,
        CLIENT_ID: process.env.CLIENT_ID,
        DISCORD_API_URL: process.env.DISCORD_API_URL,
        TWITCH_CLIENT_ID: process.env.TWITCH_CLIENT_ID,
        TWITCH_CLIENT_SECRET: process.env.TWITCH_CLIENT_SECRET,
        TWITCH_ACCESS_TOKEN: process.env.TWITCH_ACCESS_TOKEN,
        TWITCH_REFRESH_TOKEN: process.env.TWITCH_REFRESH_TOKEN,
        TWITCH_USERNAME: process.env.TWITCH_USERNAME,
        DISCORD_LIVE_CHANNEL_ID: process.env.DISCORD_LIVE_CHANNEL_ID,
      },
      // Configuration optionnelle
      max_memory_restart: '1G',
      error_file: './logs/err.log',
      out_file: './logs/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
    },
  ],
};
