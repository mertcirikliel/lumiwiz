// Starts Vite and opens Electron on it. UI edits reload live; restart after editing src/main.
import { spawn } from 'node:child_process';
import electron from 'electron';
import { createServer } from 'vite';

const server = await createServer();
await server.listen();

const app = spawn(electron, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, LUMIWIZ_DEV_URL: server.resolvedUrls.local[0] },
});
app.on('exit', async (code) => {
  await server.close();
  process.exit(code ?? 0);
});
