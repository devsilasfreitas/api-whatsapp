import { Router } from 'express';
import { whatsappService } from '../services/whatsapp.service';

export const whatsappRouter = Router();

whatsappRouter.get('/status', (_req, res) => {
  res.json(whatsappService.getStatus());
});

whatsappRouter.get('/qr', (_req, res) => {
  const qr = whatsappService.getQrCode();
  if (!qr) {
    return res.status(404).json({ message: 'QR code não disponível no momento.' });
  }

  return res.json({ qr });
});

whatsappRouter.post('/connect', async (_req, res, next) => {
  try {
    const status = await whatsappService.connect();
    res.json({ message: 'Conexão iniciada.', status });
  } catch (error) {
    next(error);
  }
});

whatsappRouter.post('/disconnect', async (_req, res, next) => {
  try {
    await whatsappService.disconnect();
    res.json({ message: 'Desconectado com sucesso.' });
  } catch (error) {
    next(error);
  }
});

whatsappRouter.post('/messages/send', async (req, res, next) => {
  try {
    const { to, text } = req.body as { to?: string; text?: string };

    if (!to || !text) {
      return res.status(400).json({ message: 'Campos obrigatórios: to, text' });
    }

    const result = await whatsappService.sendMessage(to, text);
    return res.json(result);
  } catch (error) {
    next(error);
  }
});

whatsappRouter.get('/messages/incoming', (req, res) => {
  const limit = Number(req.query.limit || 50);
  const messages = whatsappService.getIncomingMessages(limit);
  res.json({ total: messages.length, messages });
});
