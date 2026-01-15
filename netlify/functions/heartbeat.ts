import type { Handler, HandlerEvent } from "@netlify/functions";
import { sql } from "../../lib/db";

interface HeartbeatRequest {
    id: string;      // PC ID from pc_configs
    token: string;   // Security token
}

// Simple token validation (use env var in production)
const HEARTBEAT_TOKEN = process.env.HEARTBEAT_TOKEN || "pc-heartbeat-secret-2024";

const handler: Handler = async (event: HandlerEvent) => {
    const headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type",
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
        const body: HeartbeatRequest = event.body ? JSON.parse(event.body) : {};
        const { id, token } = body;

        // Validate request
        if (!id) {
            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({ error: "Missing PC ID" }),
            };
        }

        if (token !== HEARTBEAT_TOKEN) {
            return {
                statusCode: 401,
                headers,
                body: JSON.stringify({ error: "Invalid token" }),
            };
        }

        // Update last_seen timestamp
        const result = await sql`
      UPDATE pc_configs 
      SET last_seen = now() 
      WHERE id = ${id}
      RETURNING id, pc_name, last_seen
    `;

        if (result.length === 0) {
            return {
                statusCode: 404,
                headers,
                body: JSON.stringify({ error: "PC not found" }),
            };
        }

        return {
            statusCode: 200,
            headers,
            body: JSON.stringify({
                success: true,
                message: "Heartbeat received",
                pc: result[0],
                timestamp: new Date().toISOString(),
            }),
        };

    } catch (error) {
        console.error("Heartbeat error:", error);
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

export { handler };
