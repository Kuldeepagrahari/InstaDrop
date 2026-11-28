import Item from "../models/items.js";

export default async function downloadFile(req, res, next) {
    try {
        const { itemId, roomId } = req.params;
        if (!/^[a-f0-9]{24}$/i.test(itemId)) {
            return res.status(404).json({ message: "File not found" });
        }
        const item = await Item.findOne({
            _id: itemId, roomId: roomId.toUpperCase(), type: "file"
        }).select("+fileData");

        if (!item?.fileData || (item.expiresAt && item.expiresAt.getTime() <= Date.now())) {
            return res.status(404).json({ message: "File not found" });
        }
        res.attachment(item.fileName);
        res.set("Cache-Control", "private, no-store");
        return res.type("application/octet-stream").send(item.fileData);
    } catch (error) {
        next(error);
    }
}
