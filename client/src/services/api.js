import { auth } from "./firebase.js";

const API_URL = (import.meta.env.VITE_API_URL || "https://instadrop-1z5y.onrender.com/api").replace(/\/$/, "");

export const connectRoomItems = async (roomId) => {
    const headers = await getAuthHeaders();
    const url = new URL(`${API_URL}/rooms/live`, window.location.origin);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(url);
    socket.addEventListener("open", () => {
        socket.send(JSON.stringify({ roomId, token: headers.Authorization.slice(7) }));
    });
    return socket;
};

const getAuthHeaders = async () => {
    const user = auth.currentUser;

    if (!user) {
        throw new Error("You must be logged in");
    }

    const token = await user.getIdToken();

    return {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
    };
};

export const createRoom = async (name = "") => {
    const headers = await getAuthHeaders();

    const response = await fetch(`${API_URL}/rooms`, {
        method: "POST",
        headers,
        body: JSON.stringify({ name })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Could not create room"
        );
    }

    return data;
};

export const getRoom = async (roomId) => {
    const headers = await getAuthHeaders();

    const response = await fetch(
        `${API_URL}/rooms/${roomId}`,
        {
            method: "GET",
            headers
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Room not found"
        );
    }

    return data;
};

export const getCreatedRooms = async () => {
    const headers = await getAuthHeaders();

    const response = await fetch(
        `${API_URL}/rooms/created`,
        {
            method: "GET",
            headers
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Could not load your rooms"
        );
    }

    return data;
};

export const deleteRoom = async (roomId) => {
    const headers = await getAuthHeaders();

    const response = await fetch(
        `${API_URL}/rooms/${roomId}`,
        {
            method: "DELETE",
            headers
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Could not delete room"
        );
    }

    return data;
};

export const getItems = async (roomId) => {
    const headers = await getAuthHeaders();

    const response = await fetch(
        `${API_URL}/rooms/${roomId}/items`,
        {
            method: "GET",
            headers
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Could not load items"
        );
    }

    return data;
};

export const sendItem = async (roomId, payload) => {
    const headers = await getAuthHeaders();

    const response = await fetch(
        `${API_URL}/rooms/${roomId}/items`,
        {
            method: "POST",
            headers,
            body: JSON.stringify(payload)
        }
    );

    if (response.status === 413) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || (payload.file ? "Files must be 1 MiB or smaller" : "Message is too large"));
    }

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Could not send item"
        );
    }

    return data;
};

export const downloadItem = async (roomId, item) => {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_URL}/rooms/${roomId}/items/${item._id}/file`, { headers });
    if (!response.ok) throw new Error("Could not download file");

    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = item.fileName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const clearRoom = async (roomId) => {
    const headers = await getAuthHeaders();

    const response = await fetch(
        `${API_URL}/rooms/${roomId}/items`,
        {
            method: "DELETE",
            headers
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Could not clear room"
        );
    }

    return data;
};
