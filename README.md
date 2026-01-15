# PC Remote Control

Interface web mobile-first para controlar seu PC remotamente via Wake-on-LAN e SSH.

## Features

- **Ligar PC** - Wake-on-LAN Magic Packet
- **Desligar PC** - Comando SSH remoto
- **Reiniciar PC** - Comando SSH remoto
- **Status em tempo real** - Verificação via ping

## Stack

- **Frontend**: React + Vite + TypeScript + Tailwind CSS
- **Backend**: Netlify Functions (Serverless)
- **Database**: NeonDB (PostgreSQL)

## Setup

### 1. Clone e instale
```bash
npm install
```

### 2. Configure o banco NeonDB
Execute o script `scripts/setup-neon.sql` no console do NeonDB.

### 3. Configure variáveis de ambiente
Copie `.env.example` para `.env` e preencha:
```bash
cp .env.example .env
```

### 4. Execute localmente
```bash
npm run dev
```

## Deploy no Netlify

1. Push para GitHub
2. Conecte o repo no Netlify
3. Configure as env vars no Netlify Dashboard
4. Deploy automático!

## Requisitos do PC Alvo

### Wake-on-LAN
- WOL habilitado na BIOS
- Placa de rede com suporte a WOL
- PC na mesma rede ou via VPN

### SSH (para shutdown/restart)
- OpenSSH Server instalado e rodando
- Firewall permitindo porta 22
- Usuário com permissão de shutdown
