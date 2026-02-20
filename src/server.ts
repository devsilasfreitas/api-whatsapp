import express from 'express';
import { env } from './config/env';
import { whatsappRouter } from './routes/whatsapp.routes';
import { whatsappService } from './services/whatsapp.service';

const app = express();

app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'api-whatsapp', timestamp: new Date().toISOString() });
});

app.use('/whatsapp', whatsappRouter);

whatsappService.events.on('connected', () => {
  console.log('[whatsapp] conexão aberta');
});

whatsappService.events.on('disconnected', (payload) => {
  console.log('[whatsapp] desconectado', payload);
});

whatsappService.events.on('message.received', (payload) => {
  console.log('[whatsapp] mensagem recebida', payload);
});

app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(500).json({
    message: 'Erro interno',
    error: error.message,
  });
});

app.listen(env.port, () => {
  console.log(`Servidor iniciado em http://localhost:${env.port}`);
  console.log('Use POST /whatsapp/connect para gerar QR e conectar.');
});
