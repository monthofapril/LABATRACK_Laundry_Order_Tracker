import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The folder that contains "api" (one level above "frontend")
const backendRoot = fileURLToPath(new URL('..', import.meta.url));
const xamppPhp = 'C:\\xampp\\php\\php.exe';

function phpServer() {
  return {
    name: 'php-server',
    apply: 'serve', // only for npm run dev, not for build
    configureServer() {
      // Don't start a second copy when Vite restarts itself
      if (globalThis.phpProcess) return;

      const phpPath = existsSync(xamppPhp) ? xamppPhp : 'php';
      const php = spawn(phpPath, ['-S', 'localhost:8000', '-t', backendRoot], {
        stdio: 'inherit',
      });
      globalThis.phpProcess = php;

      php.on('error', (err) => console.error('Could not start PHP:', err.message));
      php.on('exit', () => { globalThis.phpProcess = null; });
      process.once('exit', () => php.kill());
    },
  };
}

export default defineConfig({
  plugins: [react(), phpServer()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
});