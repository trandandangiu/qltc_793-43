import 'dotenv/config';

const DEFAULT_PORT = 3003;
const DEFAULT_FRONTEND_URL = 'http://localhost:5138';

export const env = {
  port: Number(process.env.PORT) || DEFAULT_PORT,
  frontendUrl: process.env.FRONTEND_URL || DEFAULT_FRONTEND_URL,
  databaseUrl: process.env.DATABASE_URL || '',
};
