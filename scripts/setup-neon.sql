-- PC Remote Control Schema
-- Execute no console do NeonDB

-- Tabela de configuração do PC
CREATE TABLE IF NOT EXISTS pc_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    pc_name TEXT NOT NULL,
    mac_address TEXT NOT NULL,
    ip_address TEXT NOT NULL,
    ssh_user TEXT,
    ssh_password_hash TEXT,
    ssh_port INTEGER DEFAULT 22,
    last_seen TIMESTAMPTZ,  -- Heartbeat timestamp
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(user_id, mac_address)
);

-- Tabela de logs de comandos
CREATE TABLE IF NOT EXISTS pc_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pc_id UUID REFERENCES pc_configs(id) ON DELETE CASCADE,
    command TEXT NOT NULL,
    status TEXT NOT NULL,
    executed_at TIMESTAMPTZ DEFAULT now()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_pc_configs_user ON pc_configs(user_id);
CREATE INDEX IF NOT EXISTS idx_pc_last_seen ON pc_configs(last_seen);
CREATE INDEX IF NOT EXISTS idx_pc_logs_pc ON pc_logs(pc_id);
CREATE INDEX IF NOT EXISTS idx_pc_logs_executed ON pc_logs(executed_at DESC);

-- Para adicionar a coluna em tabela existente:
-- ALTER TABLE pc_configs ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ;

-- Tabela de comandos pendentes/executados (audit log)
CREATE TABLE IF NOT EXISTS pc_commands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pc_id UUID REFERENCES pc_configs(id) ON DELETE CASCADE,
    command_type TEXT NOT NULL CHECK (command_type IN ('SHUTDOWN', 'RESTART', 'SLEEP')),
    status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'FAILED')),
    executed_at TIMESTAMPTZ DEFAULT now(),
    error_log TEXT
);

CREATE INDEX IF NOT EXISTS idx_pc_commands_status ON pc_commands(status);
CREATE INDEX IF NOT EXISTS idx_pc_commands_executed ON pc_commands(executed_at DESC);
