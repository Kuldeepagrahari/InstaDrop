import { connectRoomItems, getItems } from "./api.js";

export function mergeItems(current, incoming) {
    const items = new Map(current.map((item) => [item._id, item]));
    for (const item of incoming) items.set(item._id, item);
    return [...items.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function subscribeToRoomItems(roomId, setItems, setStatus) {
    let stopped = false;
    let socket;
    let timer;
    let retryDelay = 1000;

    function retry() {
        if (stopped) return;
        setStatus("Reconnecting…");
        timer = window.setTimeout(connect, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 30000);
    }

    async function connect() {
        try {
            const connection = await connectRoomItems(roomId);
            if (stopped) {
                connection.close();
                return;
            }
            socket = connection;
            let pending = [];

            connection.addEventListener("message", async ({ data }) => {
                if (stopped) return;
                const event = JSON.parse(data);
                if (event.type === "item:shared") {
                    pending?.push(event.item);
                    setItems((current) => mergeItems(current, [event.item]));
                }
                if (event.type === "ready") {
                    retryDelay = 1000;
                    setStatus("Live connection");
                    try {
                        const history = await getItems(roomId);
                        if (!stopped && connection.readyState === WebSocket.OPEN) {
                            setItems(mergeItems(history, pending));
                        }
                    } catch {
                        // Keep the current items if history is temporarily unavailable.
                    } finally {
                        pending = null;
                    }
                }
            });
            connection.addEventListener("close", retry);
        } catch {
            retry();
        }
    }

    setStatus("Connecting…");
    connect();
    return () => {
        stopped = true;
        window.clearTimeout(timer);
        socket?.close();
    };
}
