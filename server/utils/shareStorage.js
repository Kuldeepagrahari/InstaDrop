import ShareBudget from "../models/shareBudget.js";

export const SHARE_LIFETIME = 24 * 60 * 60 * 1000;
export const MAX_FILE_BYTES = 1024 * 1024;
export const MAX_TEXT_BYTES = 64 * 1024;
const DAILY_BUDGET = 64 * 1024 * 1024;

export async function reserveShareStorage(payloadBytes, now) {
    const day = Math.floor(now / SHARE_LIFETIME);
    const id = String(day);
    // Include space for document metadata and indexes, even for empty files.
    const charge = payloadBytes + 1024;
    await ShareBudget.updateOne({ _id: id }, {
        $setOnInsert: { bytes: 0, expiresAt: new Date((day + 2) * SHARE_LIFETIME) }
    }, { upsert: true });
    const reservation = await ShareBudget.updateOne({
        _id: id, bytes: { $lte: DAILY_BUDGET - charge }
    }, { $inc: { bytes: charge } });
    return reservation.modifiedCount === 1;
}
