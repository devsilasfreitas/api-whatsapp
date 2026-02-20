export type ConnectionState = 'disconnected' | 'connecting' | 'connected';

export interface IncomingMessage {
  id: string;
  from: string;
  fromMe: boolean;
  timestamp: number;
  text: string;
}

export interface WhatsAppStatus {
  state: ConnectionState;
  isSocketReady: boolean;
  hasQrCode: boolean;
  lastQrAt: number | null;
  lastDisconnectReason: string | null;
}
