import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  jidNormalizedUser,
  useMultiFileAuthState,
  WAMessage,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import type { Boom } from '@hapi/boom';
import { EventEmitter } from 'events';
import { env } from '../config/env';
import { IncomingMessage, WhatsAppStatus } from '../types/whatsapp';

const logger = pino({ level: 'silent' });

export class WhatsAppService {
  private socket: ReturnType<typeof makeWASocket> | null = null;
  private state: WhatsAppStatus['state'] = 'disconnected';
  private isSocketReady = false;
  private lastQrCode: string | null = null;
  private lastQrAt: number | null = null;
  private lastDisconnectReason: string | null = null;
  private manualDisconnect = false;
  private incomingMessages: IncomingMessage[] = [];

  readonly events = new EventEmitter();

  getStatus(): WhatsAppStatus {
    return {
      state: this.state,
      isSocketReady: this.isSocketReady,
      hasQrCode: Boolean(this.lastQrCode),
      lastQrAt: this.lastQrAt,
      lastDisconnectReason: this.lastDisconnectReason,
    };
  }

  getQrCode() {
    return this.lastQrCode;
  }

  getIncomingMessages(limit = 50): IncomingMessage[] {
    return this.incomingMessages.slice(-Math.max(1, Math.min(limit, 200))).reverse();
  }

  async connect() {
    if (this.socket && this.isSocketReady) {
      return this.getStatus();
    }

    this.state = 'connecting';
    this.manualDisconnect = false;

    const { state, saveCreds } = await useMultiFileAuthState(env.authStateDir);
    const { version } = await fetchLatestBaileysVersion();

    this.socket = makeWASocket({
      auth: state,
      version,
      printQRInTerminal: false,
      browser: Browsers.ubuntu('Baileys API'),
      logger,
    });

    this.socket.ev.on('creds.update', saveCreds);

    this.socket.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        this.lastQrCode = qr;
        this.lastQrAt = Date.now();
        qrcode.generate(qr, { small: true });
        this.events.emit('qr', { qr, generatedAt: this.lastQrAt });
      }

      if (connection === 'open') {
        this.state = 'connected';
        this.isSocketReady = true;
        this.lastDisconnectReason = null;
        this.events.emit('connected');
      }

      if (connection === 'close') {
        this.state = 'disconnected';
        this.isSocketReady = false;

        const boomError = lastDisconnect?.error as Boom | undefined;
        const disconnectCode = Number(boomError?.output?.statusCode);
        const isLoggedOut = disconnectCode === DisconnectReason.loggedOut;

        this.lastDisconnectReason = isLoggedOut
          ? 'Sessão desconectada (logged out). Escaneie novamente o QR para reconectar.'
          : `Conexão fechada (code: ${disconnectCode || 'unknown'})`;

        this.events.emit('disconnected', {
          reasonCode: disconnectCode || null,
          reason: this.lastDisconnectReason,
        });

        if (!this.manualDisconnect && !isLoggedOut) {
          await this.connect();
        }
      }
    });

    this.socket.ev.on('messages.upsert', (payload) => {
      if (payload.type !== 'notify') {
        return;
      }

      for (const message of payload.messages) {
        const parsed = this.parseMessage(message);
        if (!parsed) {
          continue;
        }

        this.incomingMessages.push(parsed);
        if (this.incomingMessages.length > 200) {
          this.incomingMessages = this.incomingMessages.slice(-200);
        }

        this.events.emit('message.received', parsed);
        this.deliverWebhook('message.received', parsed).catch(() => undefined);
      }
    });

    return this.getStatus();
  }

  async disconnect() {
    this.manualDisconnect = true;

    if (!this.socket) {
      this.state = 'disconnected';
      this.isSocketReady = false;
      return;
    }

    await this.socket.logout();
    this.socket = null;
    this.state = 'disconnected';
    this.isSocketReady = false;
    this.lastQrCode = null;
  }

  async sendMessage(to: string, text: string) {
    if (!this.socket || !this.isSocketReady) {
      throw new Error('WhatsApp não está conectado.');
    }

    const jid = this.normalizeRecipient(to);
    const result = await this.socket.sendMessage(jid, { text });

    return {
      id: result?.key?.id || `sent-${Date.now()}`,
      to: jid,
      status: 'sent',
      timestamp: Date.now(),
    };
  }

  private normalizeRecipient(to: string): string {
    const cleaned = to.replace(/\D/g, '');
    const target = to.includes('@') ? to : `${cleaned}@s.whatsapp.net`;
    return jidNormalizedUser(target);
  }

  private parseMessage(message: WAMessage): IncomingMessage | null {
    if (!message.key.remoteJid) {
      return null;
    }

    const text =
      message.message?.conversation ||
      message.message?.extendedTextMessage?.text ||
      message.message?.imageMessage?.caption ||
      message.message?.videoMessage?.caption ||
      '';

    if (!text) {
      return null;
    }

    return {
      id: message.key.id || `msg-${Date.now()}`,
      from: message.key.remoteJid,
      fromMe: Boolean(message.key.fromMe),
      timestamp: Number(message.messageTimestamp || Date.now()),
      text,
    };
  }

  private async deliverWebhook(event: string, payload: unknown) {
    if (!env.webhookUrl) {
      return;
    }

    await fetch(env.webhookUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ event, payload, sentAt: new Date().toISOString() }),
    });
  }
}

export const whatsappService = new WhatsAppService();
