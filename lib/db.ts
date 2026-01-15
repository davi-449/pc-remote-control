import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.NEON_DATABASE_URL!);

export interface PcConfig {
    id: string;
    user_id: string;
    pc_name: string;
    mac_address: string;
    ip_address: string;
    ssh_user: string | null;
    ssh_password_hash: string | null;
    ssh_port: number;
    created_at: string;
}

export interface PcLog {
    id: string;
    pc_id: string;
    command: 'WAKE' | 'SHUTDOWN' | 'RESTART';
    status: 'SUCCESS' | 'FAILED';
    executed_at: string;
}

// Get PC config for a user
export async function getPcConfig(userId: string): Promise<PcConfig | null> {
    const result = await sql`
    SELECT * FROM pc_configs 
    WHERE user_id = ${userId}
    LIMIT 1
  `;
    return result[0] as PcConfig || null;
}

// Get all PCs for a user
export async function getUserPcs(userId: string): Promise<PcConfig[]> {
    const result = await sql`
    SELECT * FROM pc_configs 
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
  `;
    return result as PcConfig[];
}

// Log a command
export async function logCommand(
    pcId: string,
    command: 'WAKE' | 'SHUTDOWN' | 'RESTART',
    status: 'SUCCESS' | 'FAILED'
): Promise<void> {
    await sql`
    INSERT INTO pc_logs (pc_id, command, status)
    VALUES (${pcId}, ${command}, ${status})
  `;
}

// Create or update PC config
export async function upsertPcConfig(
    userId: string,
    pcName: string,
    macAddress: string,
    ipAddress: string,
    sshUser?: string,
    sshPort?: number
): Promise<PcConfig> {
    const result = await sql`
    INSERT INTO pc_configs (user_id, pc_name, mac_address, ip_address, ssh_user, ssh_port)
    VALUES (${userId}, ${pcName}, ${macAddress}, ${ipAddress}, ${sshUser || null}, ${sshPort || 22})
    ON CONFLICT (user_id, mac_address) 
    DO UPDATE SET 
      pc_name = EXCLUDED.pc_name,
      ip_address = EXCLUDED.ip_address,
      ssh_user = EXCLUDED.ssh_user,
      ssh_port = EXCLUDED.ssh_port
    RETURNING *
  `;
    return result[0] as PcConfig;
}

// Get recent logs for a PC
export async function getRecentLogs(pcId: string, limit = 10): Promise<PcLog[]> {
    const result = await sql`
    SELECT * FROM pc_logs 
    WHERE pc_id = ${pcId}
    ORDER BY executed_at DESC
    LIMIT ${limit}
  `;
    return result as PcLog[];
}

export { sql };
