import type { Handler, HandlerEvent, HandlerContext } from "@netlify/functions";
import { getPcConfig, logCommand } from "../../lib/db";
import wol from "wake_on_lan";

interface WakeRequest {
    userId?: string;
    macAddress?: string;
}

const handler: Handler = async (event: HandlerEvent, context: HandlerContext) => {
    // CORS headers
    const headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Content-Type": "application/json",
    };

    // Handle preflight
    if (event.httpMethod === "OPTIONS") {
        return { statusCode: 200, headers, body: "" };
    }

    // Only POST allowed
    if (event.httpMethod !== "POST") {
        return {
            statusCode: 405,
            headers,
            body: JSON.stringify({ error: "Method not allowed" }),
        };
    }

    try {
        // Parse body
        const body: WakeRequest = event.body ? JSON.parse(event.body) : {};

        // Get user ID from auth header or body (simplified for now)
        // In production, validate JWT token here
        const userId = body.userId || event.headers.authorization?.replace("Bearer ", "") || "default-user";

        // Fetch PC config from database
        const pcConfig = await getPcConfig(userId);

        if (!pcConfig) {
            // Fallback to env vars if no config in DB
            const fallbackMac = process.env.DEFAULT_MAC;
            if (!fallbackMac) {
                return {
                    statusCode: 404,
                    headers,
                    body: JSON.stringify({
                        error: "No PC configured for this user",
                        message: "Configure your PC first or set DEFAULT_MAC env var"
                    }),
                };
            }

            // Use fallback MAC
            return await sendWakePacket(fallbackMac, null, headers);
        }

        // Send Wake-on-LAN packet
        return await sendWakePacket(pcConfig.mac_address, pcConfig.id, headers);

    } catch (error) {
        console.error("Wake error:", error);
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                error: "Failed to send wake packet",
                details: error instanceof Error ? error.message : "Unknown error"
            }),
        };
    }
};

async function sendWakePacket(
    macAddress: string,
    pcId: string | null,
    headers: Record<string, string>
): Promise<{ statusCode: number; headers: Record<string, string>; body: string }> {

    return new Promise((resolve) => {
        wol.wake(macAddress, { address: "255.255.255.255", port: 9 }, async (error: Error | null) => {
            if (error) {
                console.error("WOL error:", error);

                // Log failure
                if (pcId) {
                    await logCommand(pcId, "WAKE", "FAILED").catch(console.error);
                }

                resolve({
                    statusCode: 500,
                    headers,
                    body: JSON.stringify({
                        success: false,
                        error: "Failed to send magic packet",
                        details: error.message
                    }),
                });
                return;
            }

            // Log success
            if (pcId) {
                await logCommand(pcId, "WAKE", "SUCCESS").catch(console.error);
            }

            resolve({
                statusCode: 202,
                headers,
                body: JSON.stringify({
                    success: true,
                    message: "Magic packet sent successfully",
                    mac: macAddress,
                    timestamp: new Date().toISOString(),
                }),
            });
        });
    });
}

export { handler };
