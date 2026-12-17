// PM2 process file for a VPS: pm2 start deploy/ecosystem.config.cjs
// Settings are read from the .env file in the repository root.
module.exports = {
  apps: [
    {
      name: 'flowsketch',
      cwd: __dirname + '/..',
      script: 'server.js',
      instances: 1, // one process: file writes are serialised in-process
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '300M',
      env: { NODE_ENV: 'production' },
    },
  ],
};
