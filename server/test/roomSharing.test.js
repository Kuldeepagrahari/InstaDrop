import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";
import express from "express";
import WebSocket from "ws";
import { attachRoomSocket } from "../utils/roomSocket.js";

process.env.FIREBASE_PROJECT_ID = "quickdrop-test";
process.env.FIREBASE_CLIENT_EMAIL = "test@quickdrop-test.iam.gserviceaccount.com";
process.env.FIREBASE_PRIVATE_KEY = generateKeyPairSync("rsa", { modulusLength: 2048 })
    .privateKey.export({ type: "pkcs8", format: "pem" });

const { adminAuth } = await import("../config/firebaseAdmin.js");
const { default: router } = await import("../routes/roomRoutes.js");
const { default: Room } = await import("../models/rooms.js");
const { default: Item } = await import("../models/items.js");
const { default: User } = await import("../models/users.js");
const { default: ShareBudget } = await import("../models/shareBudget.js");

test("shares saved text and files only with authenticated clients in the same room", { timeout: 10000 }, async (t) => {
    const roomId = "ABCDEF";
    const otherRoom = "123456";
    const origin = "http://localhost:5173";
    const stored = new Map();
    let reservedBytes = 0;
    const lookup = (filter) => [roomId, otherRoom].includes(filter.roomId);

    t.mock.method(adminAuth, "verifyIdToken", async (token) => {
        if (token !== "test-token") throw new Error("Invalid token");
        return { uid: "test-user", exp: Math.floor(Date.now() / 1000) + 60 };
    });
    t.mock.method(User, "findOne", async () => ({ name: "Sender" }));
    t.mock.method(Room, "findOne", async (filter) => lookup(filter) ? filter : null);
    t.mock.method(Room, "exists", async (filter) => lookup(filter));
    t.mock.method(ShareBudget, "updateOne", async (filter, update) => {
        if (update.$setOnInsert) return { modifiedCount: 0 };
        if (reservedBytes > filter.bytes.$lte) return { modifiedCount: 0 };
        reservedBytes += update.$inc.bytes;
        return { modifiedCount: 1 };
    });
    t.mock.method(Item, "create", async (fields) => {
        const item = new Item(fields);
        await item.validate();
        stored.set(item.id, item);
        return item;
    });
    t.mock.method(Item, "findOne", ({ _id, roomId, type }) => ({
        select: async () => {
            const item = stored.get(_id);
            return item?.roomId === roomId && item.type === type ? item : null;
        }
    }));

    const app = express();
    const server = createServer(app);
    app.locals.publishRoomItem = attachRoomSocket(server, {
        verifyToken: (token) => adminAuth.verifyIdToken(token),
        roomExists: (roomId) => Room.exists({ roomId }),
        allowedOrigins: [origin]
    });
    app.use("/api/rooms", router);
    const clients = [];
    t.after(async () => {
        for (const client of clients) client.terminate();
        await new Promise((resolve) => server.close(resolve));
    });

    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const host = `127.0.0.1:${server.address().port}`;
    const wsUrl = `ws://${host}/api/rooms/live`;
    const uploadUrl = `http://${host}/api/rooms/${roomId}/items`;
    const headers = { Authorization: "Bearer test-token", "Content-Type": "application/json" };

    async function connect() {
        const socket = new WebSocket(wsUrl, { origin });
        clients.push(socket);
        await once(socket, "open");
        return socket;
    }

    async function subscribe(roomId) {
        const socket = await connect();
        const ready = once(socket, "message");
        socket.send(JSON.stringify({ roomId, token: "test-token" }));
        assert.deepEqual(JSON.parse((await ready)[0]), { type: "ready" });
        return socket;
    }

    const rejected = await connect();
    const closed = once(rejected, "close");
    rejected.send(JSON.stringify({ roomId, token: "invalid" }));
    assert.equal((await closed)[0], 1008);

    const sender = await subscribe(roomId);
    const recipient = await subscribe(roomId.toLowerCase());
    const unrelated = await subscribe(otherRoom);
    const unrelatedEvents = [];
    unrelated.on("message", (data) => unrelatedEvents.push(JSON.parse(data)));

    async function share(body) {
        const updates = [once(sender, "message"), once(recipient, "message")];
        const response = await fetch(uploadUrl, { method: "POST", headers, body: JSON.stringify(body) });
        assert.equal(response.status, 201);
        const item = await response.json();
        assert.ok(stored.has(item._id));
        for (const [data] of await Promise.all(updates)) {
            assert.deepEqual(JSON.parse(data), { type: "item:shared", item });
        }
        return item;
    }

    const message = await share({ content: " Hello room " });
    assert.equal(message.content, "Hello room");
    assert.equal(message.senderName, "Sender");
    assert.equal(Date.parse(message.expiresAt) - Date.parse(message.createdAt), 86400000);

    const bytes = Buffer.from([0x00, 0x10, 0xff]);
    const file = await share({ file: { name: "example.bin", data: bytes.toString("base64") } });
    assert.equal(file.type, "file");
    assert.equal(file.fileSize, bytes.length);
    assert.equal(file.fileData, undefined);

    const downloadUrl = `${uploadUrl}/${file._id}/file`;
    assert.equal((await fetch(downloadUrl)).status, 401);
    assert.equal((await fetch(downloadUrl.replace(roomId, otherRoom), { headers })).status, 404);
    const download = await fetch(downloadUrl, { headers });
    assert.equal(download.status, 200);
    assert.match(download.headers.get("content-disposition"), /attachment; filename="example.bin"/);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), bytes);
    assert.equal(reservedBytes, 2048 + bytes.length + Buffer.byteLength(message.content));

    const oversized = await fetch(uploadUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({ file: { name: "large.bin", data: Buffer.alloc(1024 * 1024 + 1).toString("base64") } })
    });
    assert.equal(oversized.status, 413);
    await oversized.arrayBuffer();
    assert.equal(stored.size, 2);

    stored.get(file._id).expiresAt = new Date(0);
    assert.equal((await fetch(downloadUrl, { headers })).status, 404);

    reservedBytes = 64 * 1024 * 1024;
    const overBudget = await fetch(uploadUrl, {
        method: "POST", headers, body: JSON.stringify({ content: "At capacity" })
    });
    assert.equal(overBudget.status, 429);
    await overBudget.arrayBuffer();
    assert.equal(stored.size, 2);

    // A marker acts as a barrier on the unrelated socket, whose frames arrive in order.
    const marker = once(unrelated, "message");
    app.locals.publishRoomItem(otherRoom, { _id: "marker" });
    await marker;
    assert.deepEqual(unrelatedEvents, [{ type: "item:shared", item: { _id: "marker" } }]);
});
