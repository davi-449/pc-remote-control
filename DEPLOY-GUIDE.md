# Guia de Deploy: PC Remote Control

## Passo 1: Configurar NeonDB

### 1.1 Acesse o Console Neon
1. Vá em [console.neon.tech](https://console.neon.tech)
2. Selecione seu projeto
3. Clique em **SQL Editor**

### 1.2 Execute o SQL
Cole e execute este SQL:

```sql
-- Criar tabelas
CREATE TABLE IF NOT EXISTS pc_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    pc_name TEXT NOT NULL,
    mac_address TEXT NOT NULL,
    ip_address TEXT NOT NULL,
    ssh_user TEXT,
    ssh_port INTEGER DEFAULT 22,
    last_seen TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(user_id, mac_address)
);

CREATE TABLE IF NOT EXISTS pc_commands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pc_id UUID REFERENCES pc_configs(id) ON DELETE CASCADE,
    command_type TEXT NOT NULL CHECK (command_type IN ('SHUTDOWN', 'RESTART', 'SLEEP')),
    status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'FAILED')),
    executed_at TIMESTAMPTZ DEFAULT now(),
    error_log TEXT
);

-- Inserir seu PC (EDITE OS VALORES!)
INSERT INTO pc_configs (user_id, pc_name, mac_address, ip_address)
VALUES ('default-user', 'Meu PC', '22:01:4D:10:61:78', '192.168.15.9');
```

---

## Passo 2: Configurar SSH no Windows

### 2.1 Verificar OpenSSH Server
Abra PowerShell como Admin e execute:

```powershell
# Verificar se OpenSSH Server está instalado
Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH.Server*'

# Se não estiver, instalar:
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0

# Iniciar e habilitar o serviço
Start-Service sshd
Set-Service -Name sshd -StartupType 'Automatic'
```

### 2.2 Gerar Par de Chaves SSH
No PowerShell:

```powershell
# Gerar chave (aperte Enter para todas perguntas)
ssh-keygen -t ed25519 -f "$env:USERPROFILE\.ssh\id_ed25519_netlify"

# Copiar chave pública para authorized_keys
Get-Content "$env:USERPROFILE\.ssh\id_ed25519_netlify.pub" >> "$env:USERPROFILE\.ssh\authorized_keys"
```

### 2.3 Converter Chave Privada para Base64
```powershell
# Copiar o resultado - você vai usar no Netlify
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\.ssh\id_ed25519_netlify"))
```

**GUARDE O RESULTADO!** Você vai colar no Netlify.

---

## Passo 3: Configurar Cloudflare Tunnel

### 3.1 Instalar Cloudflared (se não tiver)
```powershell
winget install Cloudflare.cloudflared
```

### 3.2 Criar Túnel SSH
```powershell
# Login (abre navegador)
cloudflared tunnel login

# Criar túnel
cloudflared tunnel create pc-ssh

# Configurar rota para SSH
cloudflared tunnel route dns pc-ssh pc.davicode.me
```

### 3.3 Criar Arquivo de Configuração
Crie o arquivo `%USERPROFILE%\.cloudflared\config.yml`:

```yaml
tunnel: pc-ssh
credentials-file: C:\Users\User\.cloudflared\<ID-DO-TUNEL>.json

ingress:
  - hostname: pc.davicode.me
    service: ssh://localhost:22
  - service: http_status:404
```

### 3.4 Iniciar Túnel
```powershell
cloudflared tunnel run pc-ssh
```

---

## Passo 4: Push para GitHub

### 4.1 Criar Repositório
1. Vá em [github.com/new](https://github.com/new)
2. Nome: `pc-remote-control`
3. Privado ✓
4. Clique **Create repository**

### 4.2 Push do Código
No terminal, na pasta do projeto:

```bash
cd C:\Users\User\Desktop\vscode\pc-remote-control

git init
git add .
git commit -m "feat: PC Remote Control with heartbeat and SSH"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/pc-remote-control.git
git push -u origin main
```

---

## Passo 5: Deploy no Netlify

### 5.1 Conectar Repositório
1. Vá em [app.netlify.com](https://app.netlify.com)
2. Clique **Add new site** → **Import an existing project**
3. Conecte com GitHub
4. Selecione `pc-remote-control`

### 5.2 Configurar Build
- **Build command:** `npm run build`
- **Publish directory:** `dist`

### 5.3 Adicionar Variáveis de Ambiente
Em **Site settings** → **Environment variables**, adicione:

| Variável | Valor |
|----------|-------|
| `NEON_DATABASE_URL` | `postgresql://user:pass@host/db` (do console Neon) |
| `SSH_HOST` | `pc.davicode.me` |
| `SSH_USER` | `User` (seu usuário Windows) |
| `SSH_PRIVATE_KEY` | (cole o base64 do Passo 2.3) |
| `HEARTBEAT_TOKEN` | `pc-heartbeat-secret-2024` |

### 5.4 Deploy!
Clique **Deploy site** e aguarde.

---

## Passo 6: Testar

### 6.1 Iniciar Heartbeat no PC
Edite `heartbeat-client/heartbeat.bat`:
- Troque `SEU-APP.netlify.app` pela URL do seu site
- Troque `SEU-PC-ID-DO-NEONDB` pelo ID do PC (consulte com `SELECT id FROM pc_configs`)

Execute o `.bat` (pode deixar minimizado).

### 6.2 Acessar Dashboard
Abra `https://seu-site.netlify.app` no celular.
- Status deve mostrar **ONLINE** após heartbeat
- Clique em **Desligar** para testar

---

## Checklist Final

- [ ] SQL executado no NeonDB
- [ ] OpenSSH Server rodando no Windows
- [ ] Chave SSH gerada e autorizada
- [ ] Cloudflare Tunnel rodando
- [ ] Repo no GitHub
- [ ] Site no Netlify com env vars
- [ ] Heartbeat rodando no PC
- [ ] Dashboard acessível
