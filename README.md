# API WhatsApp com Baileys

Servidor em Node.js + TypeScript usando Baileys para:
- conectar sessão via QR Code
- enviar mensagens
- receber mensagens
- consultar status e mensagens recebidas

## Requisitos
- Node.js 18+

## Setup
```bash
npm install
cp .env.example .env
npm run dev
```

## Endpoints
Base URL: `http://localhost:3000`

- `GET /health`
- `POST /whatsapp/connect`
- `POST /whatsapp/disconnect`
- `GET /whatsapp/status`
- `GET /whatsapp/qr`
- `POST /whatsapp/messages/send`
- `GET /whatsapp/messages/incoming?limit=50`

### Exemplo: conectar
```bash
curl -X POST http://localhost:3000/whatsapp/connect
```

### Exemplo: enviar mensagem
```bash
curl -X POST http://localhost:3000/whatsapp/messages/send \
  -H "Content-Type: application/json" \
  -d '{"to":"5511999999999","text":"Olá do Baileys"}'
```

## Observações
- O QR também aparece no terminal para facilitar o pareamento.
- Credenciais de sessão são salvas em `AUTH_STATE_DIR` (padrão: `.auth_info`).
- Se quiser receber eventos em outro serviço, configure `WEBHOOK_URL` no `.env`.
