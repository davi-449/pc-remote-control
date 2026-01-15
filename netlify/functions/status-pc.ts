import type { Handler, HandlerEvent } from "@netlify/functions";
import { sql } from "../../lib/db";

// Threshold: PC is considered offline if no heartbeat for 2 minutes
const OFFLINE_THRESHOLD_SECONDS = 120;

interface StatusResponse {
    online: boolean;
    lastSeen: string | null;
    secondsAgo: number | null;
    pcName?: string;
}

const handler: Handler = async (event: HandlerEvent) => {
    const headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Content-Type": "application/json",
    };

    if (event.httpMethod === "OPTIONS") {
        return { statusCode: 200, headers, body: "" };
    }

    if (event.httpMethod !== "GET") {
        return {
            statusCode: 405,
            headers,
            body: JSON.stringify({ error: "Method not allowed" }),
        };
    }

    try {
        const userId = event.headers.authorization?.replace("Bearer ", "") ||
            event.queryStringParameters?.userId ||
            "default-user";

        // Query last_seen from database
        const result = await sql`
      SELECT id, pc_name, last_seen 
      FROM pc_configs 
      WHERE user_id = ${userId}
      LIMIT 1
    `;

        if (result.length === 0) {
            return {
                statusCode: 404,
                headers,
                body: JSON.stringify({
                    online: false,
                    error: "No PC configured",
                    lastSeen: null,
                    secondsAgo: null
                }),
            };
        }

        const pc = result[0];
        const lastSeen = pc.last_seen ? new Date(pc.last_seen) : null;

        // Calculate if online based on last_seen
        let online = false;
        let secondsAgo: number | null = null;

        if (lastSeen) {
            secondsAgo = Math.floor((Date.now() - lastSeen.getTime()) / 1000);
            online = secondsAgo < OFFLINE_THRESHOLD_SECONDS;
        }

        const response: StatusResponse = {
            online,
            lastSeen: lastSeen?.toISOString() || null,
            secondsAgo,
            pcName: pc.pc_name,
        };

        return {
            statusCode: 200,
            headers,
            body: JSON.stringify(response),
        };

    } catch (error) {
        console.error("Status check error:", error);
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                online: false,
                error: "Failed to check status",
                details: error instanceof Error ? error.message : "Unknown error",
            }),
        };
    }
};

export { handler };
