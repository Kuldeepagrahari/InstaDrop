import { WebSocket, WebSocketServer } from "ws";

export function attachRoomSocket(server, { verifyToken, roomExists, allowedOrigins }) {
    const sockets = new WebSocketServer({
        server,
        path: "/api/rooms/live",
        maxPayload: 8192,
        verifyClient: ({ origin }) => allowedOrigins.includes(origin)
    });
    const subscriptions = new Map();

    sockets.on("connection", (socket) => {
        const timeout = setTimeout(() => socket.close(1008, "Subscription timed out"), 10000);
        socket.on("error", () => socket.terminate());
        socket.on("pong", () => { socket.alive = true; });
        socket.on("close", () => {
            clearTimeout(timeout);
            subscriptions.delete(socket);
        });
        socket.once("message", async (data, binary) => {
            try {
                if (binary) throw new Error();
                const { token, roomId } = JSON.parse(data.toString());
                if (typeof token !== "string" || typeof roomId !== "string" ||
                    !/^[a-f0-9]{6}$/i.test(roomId)) throw new Error();

                const normalizedRoom = roomId.toUpperCase();
                const identity = await verifyToken(token);
                if (!await roomExists(normalizedRoom)) throw new Error();
                if (socket.readyState !== WebSocket.OPEN) return;

                clearTimeout(timeout);
                subscriptions.set(socket, { roomId: normalizedRoom, expires: identity.exp * 1000 });
                socket.send(JSON.stringify({ type: "ready" }));
            } catch {
                socket.close(1008, "Subscription rejected");
            }
        });
    });

    const heartbeat = setInterval(() => {
        for (const socket of sockets.clients) {
            if (socket.alive === false) {
                socket.terminate();
            } else if (subscriptions.get(socket)?.expires <= Date.now()) {
                socket.close(4001, "Token expired");
            } else if (socket.readyState === WebSocket.OPEN) {
                socket.alive = false;
                socket.ping();
            }
        }
    }, 30000);
    heartbeat.unref();
    server.once("close", () => clearInterval(heartbeat));

    return (roomId, item) => {
        const event = JSON.stringify({ type: "item:shared", item });
        for (const [socket, subscription] of subscriptions) {
            if (subscription.roomId === roomId && subscription.expires > Date.now() &&
                socket.readyState === WebSocket.OPEN) {
                if (socket.bufferedAmount > 1024 * 1024) socket.terminate();
                else socket.send(event, (error) => { if (error) socket.terminate(); });
            }
        }
    };
}
