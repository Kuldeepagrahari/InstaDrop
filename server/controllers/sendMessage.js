import Room from "../models/rooms.js";
import Item from "../models/items.js";

const sendMessage = async (req, res) => {
    try {
        const roomId = req.params.roomId.toUpperCase();
        const { content, file } = req.body ?? {};
        let fields;

        if (file) {
            const { name, data } = file;
            if (typeof name !== "string" || !name.trim() || name.length > 255 ||
                /[\x00-\x1f\x7f/\\]/.test(name) || typeof data !== "string") {
                return res.status(400).json({ message: "Invalid file" });
            }
            const bytes = Buffer.from(data, "base64");
            if (bytes.length > 1024 * 1024) {
                return res.status(413).json({ message: "Files must be 1 MiB or smaller" });
            }
            if (bytes.toString("base64") !== data) {
                return res.status(400).json({ message: "Invalid file data" });
            }
            fields = { type: "file", fileName: name, fileSize: bytes.length, fileData: bytes };
        } else if (typeof content === "string" && content.trim()) {
            fields = { type: "text", content: content.trim() };
        } else {
            return res.status(400).json({
                message: "Content is required"
            });
        }

        const room = await Room.findOne({
            roomId
        });

        if (!room) {
            return res.status(404).json({
                message: "Room not found"
            });
        }

        const item = await Item.create({
            roomId,
            senderName: req.user.name,
            ...fields
        });

        const shared = item.toObject();
        delete shared.fileData;
        req.app.locals.publishRoomItem(roomId, shared);
        return res.status(201).json(shared);
    } catch (error) {
        console.error("Send message error:", error);

        return res.status(500).json({
            message: "Could not send item"
        });
    }
};

export default sendMessage;
