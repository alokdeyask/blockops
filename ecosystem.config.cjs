module.exports = {
  apps: [
    {
      name: 'blockops',
      script: 'dist-server/server.js',
      instances: 1, // Single instance required for in-memory rooms & WebSocket state
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '750M',
      kill_timeout: 5000,
      listen_timeout: 10000,
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
        TRUST_PROXY: 'true',
      },
    },
  ],
};
