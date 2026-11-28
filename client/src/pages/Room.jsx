import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
    ArrowLeft,
    Check,
    Download,
    Clipboard,
    Copy,
    Link as LinkIcon,
    MoreHorizontal,
    Send,
    ShieldCheck,
    Trash2,
    Users,
    Code2,
    FileText
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";
import {
    clearRoom,
    deleteRoom,
    downloadItem,
    getItems,
    getRoom,
    sendItem
} from "../services/api.js";
import { mergeItems, subscribeToRoomItems } from "../services/roomItems.js";
import "./Room.css"

const tabs = [
    { id: "text", label: "Text", icon: FileText },
    { id: "link", label: "Link", icon: LinkIcon },
    { id: "code", label: "Code", icon: Code2 },
    { id: "file", label: "File", icon: FileText }
];

const MAX_FILE_SIZE = 1024 * 1024;

const encodeFile = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () => reject(new Error("Could not read the file"));
    reader.readAsDataURL(file);
});

const formatTime = (dateValue) => {
    if (!dateValue) return "Just now";

    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return "Just now";

    const diff = Date.now() - date.getTime();

    if (diff < 60 * 1000) return "Just now";
    if (diff < 60 * 60 * 1000) {
        return `${Math.floor(diff / (60 * 1000))}m ago`;
    }
    if (diff < 24 * 60 * 60 * 1000) {
        return `${Math.floor(diff / (60 * 60 * 1000))}h ago`;
    }

    return date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short"
    });
};

const isProbablyUrl = (value) => {
    try {
        const url = new URL(value.trim());
        return ["http:", "https:"].includes(url.protocol);
    } catch {
        return false;
    }
};

const Room = ({ roomId }) => {
    const navigate = useNavigate();
    const { user } = useAuth();

    const [room, setRoom] = useState(null);
    const [items, setItems] = useState([]);
    const [content, setContent] = useState("");
    const [file, setFile] = useState(null);
    const [connectionStatus, setConnectionStatus] = useState("Connecting…");
    const [activeTab, setActiveTab] = useState("text");

    const canSend = activeTab === "file" ? Boolean(file) : Boolean(content.trim());

    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [clearing, setClearing] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [error, setError] = useState("");
    const [copied, setCopied] = useState("");
    const [menuOpen, setMenuOpen] = useState(false);

    const isOwner = useMemo(
        () => Boolean(room?.ownerId && user?.uid && room.ownerId === user.uid),
        [room, user]
    );

    useEffect(() => {
        let cancelled = false;
        const loadRoom = async () => {
            try {
                setLoading(true);
                setError("");

                const [roomData, itemData] = await Promise.all([
                    getRoom(roomId),
                    getItems(roomId)
                ]);

                if (!cancelled) {
                    setRoom(roomData);
                    setItems(itemData);
                }
            } catch (err) {
                if (!cancelled) setError(err.message || "Could not load this room");
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        loadRoom();
        return () => { cancelled = true; };
    }, [roomId]);

    const loadedRoomId = room?.roomId;
    useEffect(() => {
        if (loadedRoomId !== roomId.toUpperCase()) return;
        return subscribeToRoomItems(loadedRoomId, setItems, setConnectionStatus);
    }, [loadedRoomId, roomId]);

    useEffect(() => {
        const nextExpiry = items.reduce(
            (earliest, item) => item.expiresAt ? Math.min(earliest, Date.parse(item.expiresAt)) : earliest,
            Infinity
        );
        if (!Number.isFinite(nextExpiry)) return;
        const timer = window.setTimeout(() => {
            setItems((current) => current.filter((item) => !item.expiresAt || Date.parse(item.expiresAt) > Date.now()));
        }, Math.max(0, nextExpiry - Date.now()));
        return () => window.clearTimeout(timer);
    }, [items]);

    useEffect(() => {
        const handleKeyDown = (event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                event.preventDefault();

                if (canSend && !sending) {
                    document.getElementById("quickdrop-send-form")?.requestSubmit();
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [canSend, sending]);

    const handleSend = async (event) => {
        event.preventDefault();

        if (!canSend || sending) return;
        const fileInput = event.currentTarget.elements.namedItem("sharedFile");

        try {
            setSending(true);
            setError("");

            if (activeTab === "file" && file.size > MAX_FILE_SIZE) {
                throw new Error("Files must be 1 MiB or smaller");
            }
            const payload = activeTab === "file"
                ? { file: { name: file.name, data: await encodeFile(file) } }
                : { content };
            const item = await sendItem(roomId, payload);
            setItems((current) => mergeItems(current, [item]));
            if (fileInput) {
                fileInput.value = "";
                setFile(null);
            } else {
                setContent("");
            }
        } catch (err) {
            setError(err.message || "Could not send item");
        } finally {
            setSending(false);
        }
    };

    const handleClear = async () => {
        if (!isOwner || clearing) return;

        const confirmed = window.confirm(
            "Clear all shared items from this room?"
        );

        if (!confirmed) return;

        try {
            setClearing(true);
            setError("");

            await clearRoom(roomId);
            setItems([]);
            setMenuOpen(false);
        } catch (err) {
            setError(err.message || "Could not clear room");
        } finally {
            setClearing(false);
        }
    };

    const handleDeleteRoom = async () => {
        if (!isOwner || deleting) return;

        const confirmed = window.confirm(
            `Delete "${room?.name || `Room ${room?.roomId || roomId}`}"?\\n\\nAll shared items in this room will also be deleted.`
        );

        if (!confirmed) return;

        try {
            setDeleting(true);
            setError("");

            await deleteRoom(roomId);

            navigate("/join-room");
        } catch (err) {
            setError(
                err.message ||
                "Could not delete room"
            );
        } finally {
            setDeleting(false);
            setMenuOpen(false);
        }
    };

    const handleCopy = async (value, key) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(key);

            window.setTimeout(() => {
                setCopied("");
            }, 1500);
        } catch {
            setError("Could not copy to clipboard");
        }
    };

    const handleTabChange = (tab) => {
        if (tab === activeTab) return;
        setActiveTab(tab);
        setFile(null);
    };

    const placeholder = {
        text: "Paste text, notes, commands, or anything you want to share...",
        link: "Paste a URL to share it with everyone in the room...",
        code: "Paste code, configuration, SQL, JSON, or commands..."
    }[activeTab];

    if (loading) {
        return (
            <div className="center-page">
                <div className="page-loader">
                    <div className="loader" />
                    <p>Opening your room...</p>
                </div>
            </div>
        );
    }

    if (error && !room) {
        return (
            <div className="center-page">
                <div className="room-error-card">
                    <div className="room-error-icon">!</div>
                    <h2>Room unavailable</h2>
                    <p>{error}</p>
                    <button
                        className="room-back-action"
                        onClick={() => navigate("/")}
                    >
                        <ArrowLeft size={16} />
                        Back to InstaDrop
                    </button>
                </div>
            </div>
        );
    }

    return (
        <main className="page room-page room-page-redesign">
            <div className="room-breadcrumb">
                <button
                    className="room-back-link"
                    onClick={() => navigate(-1)}
                >
                    <ArrowLeft size={15} />
                    Back
                </button>

                <span className="breadcrumb-separator">/</span>
                <span>Room</span>
            </div>

            <motion.section
                className="room-hero-card"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
            >
                <div>
                    <div className="room-eyebrow">
                        <span className="room-live-dot" />
                        Private room
                    </div>

                    <div className="room-heading-row">
                        <h1>
                            {room?.name || `Room ${room?.roomId || roomId}`}
                        </h1>

                        <button
                            className="room-code-copy"
                            onClick={() =>
                                handleCopy(room?.roomId || roomId, "room")
                            }
                            title="Copy room code"
                        >
                            {copied === "room" ? (
                                <Check size={15} />
                            ) : (
                                <Copy size={15} />
                            )}
                            {copied === "room" ? "Copied" : "Copy code"}
                        </button>
                    </div>

                    <p className="room-subtitle">
                        Room code: {room?.roomId || roomId}
                        <br />
                        Share text, links, code and files instantly with everyone in
                        this room.
                    </p>
                </div>

                <div className="room-meta">
                    <div className="connection-pill" role="status">
                        {connectionStatus === "Live connection" && <span className="room-live-dot" />}
                        {connectionStatus}
                    </div>

                    {isOwner && (
                        <div className="owner-pill">
                            <ShieldCheck size={14} />
                            Owner
                        </div>
                    )}

                    <div className="room-menu-wrap">
                        <button
                            className="room-icon-button"
                            onClick={() => setMenuOpen((value) => !value)}
                            aria-label="Room actions"
                        >
                            <MoreHorizontal size={18} />
                        </button>

                        <AnimatePresence>
                            {menuOpen && (
                                <motion.div
                                    className="room-menu"
                                    initial={{ opacity: 0, y: -5, scale: 0.98 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -5, scale: 0.98 }}
                                >
                                    <button
                                        onClick={() =>
                                            handleCopy(
                                                room?.roomId || roomId,
                                                "room"
                                            )
                                        }
                                    >
                                        <Copy size={15} />
                                        Copy room code
                                    </button>

                                    {isOwner && (
                                        <>
                                            <button
                                                className="danger-menu-item"
                                                onClick={handleClear}
                                                disabled={clearing || deleting}
                                            >
                                                <Trash2 size={15} />
                                                {clearing
                                                    ? "Clearing..."
                                                    : "Clear shared items"}
                                            </button>

                                            <button
                                                className="danger-menu-item"
                                                onClick={handleDeleteRoom}
                                                disabled={clearing || deleting}
                                            >
                                                <Trash2 size={15} />
                                                {deleting
                                                    ? "Deleting room..."
                                                    : "Delete room"}
                                            </button>
                                        </>
                                    )}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </motion.section>

            <AnimatePresence>
                {error && (
                    <motion.div
                        className="room-inline-error"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        {error}
                    </motion.div>
                )}
            </AnimatePresence>

            <motion.section
                className="share-composer"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.05 }}
            >
                <div className="composer-top">
                    <div>
                        <span className="composer-label">Share something</span>
                        <p>Drop it here and send it to the room.</p>
                    </div>

                    <div className="composer-shortcut">
                        <span>⌘</span>
                        <span>Enter</span>
                    </div>
                </div>

                <div className="composer-tabs">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;

                        return (
                            <button
                                key={tab.id}
                                className={`composer-tab ${
                                    active ? "active" : ""
                                }`}
                                onClick={() => handleTabChange(tab.id)}
                                type="button"
                                disabled={sending}
                            >
                                <Icon size={15} />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                <form
                    id="quickdrop-send-form"
                    className={`composer-input-wrap composer-${activeTab}`}
                    onSubmit={handleSend}
                >
                    {activeTab === "file" ? (
                        <input
                            name="sharedFile"
                            type="file"
                            aria-label="File to share"
                            disabled={sending}
                            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                        />
                    ) : (
                        <textarea
                            className="composer-textarea"
                            value={content}
                            onChange={(event) => setContent(event.target.value)}
                            placeholder={placeholder}
                            spellCheck={activeTab !== "code"}
                            disabled={sending}
                            autoComplete="off"
                        />
                    )}

                    <div className="composer-footer">
                        <div className="composer-info">
                            <span>{activeTab === "file" ? "Up to 1 MiB" : content.length.toLocaleString() + " characters"}</span>

                            {activeTab === "link" && content.trim() && (
                                <span
                                    className={
                                        isProbablyUrl(content)
                                            ? "input-valid"
                                            : "input-warning"
                                    }
                                >
                                    {isProbablyUrl(content)
                                        ? "Valid URL"
                                        : "Enter a valid URL"}
                                </span>
                            )}
                        </div>

                        <button
                            className="send-button"
                            type="submit"
                            disabled={!canSend || sending}
                        >
                            <Send size={16} />
                            {sending ? "Sending..." : "Send"}
                        </button>
                    </div>
                </form>
            </motion.section>

            <section className="shared-section">
                <div className="shared-section-header">
                    <div>
                        <div className="shared-title-row">
                            <h2>Shared items</h2>
                            <span className="item-count-badge">
                                {items.length}
                            </span>
                        </div>
                        <p>New shares expire after 24 hours. Save anything you need before then.</p>
                    </div>

                    <div className="shared-online">
                        <Users size={15} />
                        <span>{connectionStatus === "Live connection" ? "Live" : connectionStatus}</span>
                    </div>
                </div>

                {items.length === 0 ? (
                    <motion.div
                        className="premium-empty-state"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                    >
                        <div className="empty-orbit">
                            <Clipboard size={24} />
                        </div>

                        <h3>Your room is ready</h3>
                        <p>
                            Share text, links, code, or files above to send them
                            instantly with everyone in this room.
                        </p>
                    </motion.div>
                ) : (
                    <div className="premium-items-list">
                        <AnimatePresence initial={false}>
                            {items.map((item, index) => (
                                <motion.article
                                    className="premium-item-card"
                                    key={item._id || `${item.createdAt}-${index}`}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{
                                        duration: 0.25,
                                        delay: Math.min(index * 0.025, 0.2)
                                    }}
                                >
                                    <div className="item-card-top">
                                        <div className="sender-info">
                                            <div className="sender-avatar">
                                                {(item.senderName || "U")
                                                    .charAt(0)
                                                    .toUpperCase()}
                                            </div>

                                            <div>
                                                <strong>
                                                    {item.senderName || "Unknown sender"}
                                                </strong>
                                                <span>
                                                    {formatTime(
                                                        item.createdAt
                                                    )}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="item-actions">
                                            <span className="item-type-badge">
                                                {item.type === "text"
                                                    ? "TEXT"
                                                    : item.type?.toUpperCase()}
                                            </span>

                                            {item.type === "file" ? (
                                                <button
                                                    className="item-copy-button"
                                                    type="button"
                                                    aria-label={"Download " + item.fileName}
                                                    title="Download file"
                                                    onClick={() => downloadItem(roomId, item).catch((err) => setError(err.message))}
                                                >
                                                    <Download size={15} />
                                                </button>
                                            ) : (
                                                <button
                                                    className="item-copy-button"
                                                    onClick={() =>
                                                        handleCopy(
                                                            item.content,
                                                            item._id || index
                                                        )
                                                    }
                                                    title="Copy item"
                                                >
                                                    {copied ===
                                                    (item._id || index) ? (
                                                        <Check size={15} />
                                                    ) : (
                                                        <Copy size={15} />
                                                    )}
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div
                                        className={`premium-item-content ${
                                            activeTab === "code"
                                                ? "looks-like-code"
                                                : ""
                                        }`}
                                    >
                                        {item.type === "file" ? (
                                            <span>{item.fileName} ({item.fileSize.toLocaleString()} bytes)</span>
                                        ) : isProbablyUrl(item.content) ? (
                                            <a
                                                href={item.content}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="shared-link"
                                            >
                                                {item.content}
                                            </a>
                                        ) : (
                                            item.content
                                        )}
                                    </div>
                                </motion.article>
                            ))}
                        </AnimatePresence>
                    </div>
                )}
            </section>
        </main>
    );
};

export default function RoomPage() {
    const { roomId } = useParams();
    return <Room key={roomId} roomId={roomId} />;
}
