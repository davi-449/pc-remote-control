import type { Handler, HandlerEvent } from "@netlify/functions";
import { Client } from "ssh2";
import { sql, getPcConfig } from "../../lib/db";

interface ShutdownRequest {
    userId?: string;
    action: "shutdown" | "restart";
}

// SSH Config from environment
const SSH_HOST = process.env.SSH_HOST || "pc.davicode.me";
const SSH_PORT = parseInt(process.env.SSH_PORT || "22");
const SSH_USER = process.env.SSH_USER || "User";
const SSH_PRIVATE_KEY = process.env.SSH_PRIVATE_KEY || "";

const handler: Handler = async (event: HandlerEvent) => {
    const headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Content-Type": "application/json",
    };

    if (event.httpMethod === "OPTIONS") {
        return { statusCode: 200, headers, body: "" };
    }

    if (event.httpMethod !== "POST") {
        return {
            statusCode: 405,
            headers,
            body: JSON.stringify({ error: "Method not allowed" }),
        };
    }

    try {
        const body: ShutdownRequest = event.body ? JSON.parse(event.body) : {};
        const { action } = body;

        if (!action || !["shutdown", "restart"].includes(action)) {
            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({ error: "Invalid action. Use 'shutdown' or 'restart'" }),
            };
        }

        const userId = body.userId || event.headers.authorization?.replace("Bearer ", "") || "default-user";
        const pcConfig = await getPcConfig(userId);

        // Get PC ID for audit logging
        const pcId = pcConfig?.id || null;
        const commandType = action.toUpperCase() as "SHUTDOWN" | "RESTART";

        // Insert PENDING command record
        let commandId: string | null = null;
        if (pcId) {
            const insertResult = await sql`
        INSERT INTO pc_commands (pc_id, command_type, status)
        VALUES (${pcId}, ${commandType}, 'PENDING')
        RETURNING id
      `;
            commandId = insertResult[0]?.id;
        }

        // Windows shutdown commands
        const command = action === "shutdown"
            ? "shutdown /s /t 0"
            : "shutdown /r /t 0";

        // Validate SSH config
        if (!SSH_PRIVATE_KEY) {
            if (commandId) {
                await sql`UPDATE pc_commands SET status = 'FAILED', error_log = 'SSH_PRIVATE_KEY not configured' WHERE id = ${commandId}`;
            }
            return {
                statusCode: 500,
                headers,
                body: JSON.stringify({ error: "SSH not configured", hint: "Set SSH_PRIVATE_KEY env var" }),
            };
        }

        // Execute SSH command via Cloudflare Tunnel
        try {
            await executeSSHCommand(command);

            // Update to SENT
            if (commandId) {
                await sql`UPDATE pc_commands SET status = 'SENT' WHERE id = ${commandId}`;
            }

            return {
                statusCode: 200,
                headers,
                body: JSON.stringify({
                    success: true,
                    message: `${action} command sent successfully via SSH`,
                    action,
                    commandId,
                    timestamp: new Date().toISOString(),
                }),
            };

        } catch (sshError) {
            const errorMsg = sshError instanceof Error ? sshError.message : "Unknown SSH error";

            // Update to FAILED
            if (commandId) {
                await sql`UPDATE pc_commands SET status = 'FAILED', error_log = ${errorMsg} WHERE id = ${commandId}`;
            }

            return {
                statusCode: 500,
                headers,
                body: JSON.stringify({
                    success: false,
                    error: "SSH command failed",
                    details: errorMsg,
                    hint: "Check SSH config and Cloudflare Tunnel status",
                }),
            };
        }

    } catch (error) {
        console.error("Shutdown error:", error);
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                error: "Internal server error",
                details: error instanceof Error ? error.message : "Unknown error",
            }),
        };
    }
};

/**
 * Execute command via SSH through Cloudflare Tunnel
 */
function executeSSHCommand(command: string): Promise<string> {
    return new Promise((resolve, reject) => {
        const conn = new Client();
        let output = "";

        // Timeout after 8 seconds (Netlify limit is 10s)
        const timeout = setTimeout(() => {
            conn.end();
            reject(new Error("SSH connection timeout"));
        }, 8000);

        conn.on("ready", () => {
            console.log("SSH Connected to", SSH_HOST);

            conn.exec(command, (err, stream) => {
                if (err) {
                    clearTimeout(timeout);
                    conn.end();
                    reject(err);
                    return;
                }

                stream.on("close", (code: number) => {
                    clearTimeout(timeout);
                    conn.end();
                    if (code === 0 || code === null) {
                        resolve(output);
                    } else {
                        reject(new Error(`Command exited with code ${code}`));
                    }
                });

                stream.on("data", (data: Buffer) => {
                    output += data.toString();
                });

                stream.stderr.on("data", (data: Buffer) => {
                    output += data.toString();
                });
            });
        });

        conn.on("error", (err) => {
            clearTimeout(timeout);
            reject(err);
        });

        // Decode base64 private key if needed
        let privateKey = SSH_PRIVATE_KEY;
        if (SSH_PRIVATE_KEY && !SSH_PRIVATE_KEY.includes("-----BEGIN")) {
            try {
                privateKey = Buffer.from(SSH_PRIVATE_KEY, "base64").toString("utf-8");
            } catch {
                // Already plain text
            }
        }

        conn.connect({
            host: SSH_HOST,
            port: SSH_PORT,
            username: SSH_USER,
            privateKey: privateKey,
            readyTimeout: 5000,
            keepaliveInterval: 1000,
        });
    });
}

export { handler };
