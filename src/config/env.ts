import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 3000),
  authStateDir: process.env.AUTH_STATE_DIR || '.auth_info',
  webhookUrl: process.env.WEBHOOK_URL || '',
};
