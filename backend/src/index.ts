import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

app.listen(env.port, () => {
  process.stdout.write(`QLTC Backend API running at http://localhost:${env.port}\n`);
});
