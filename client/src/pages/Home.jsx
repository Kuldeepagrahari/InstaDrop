import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowRight, Clock3, Download, FileText, Hash, Link2, Send, Sparkles, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import TransferScene from "../components/TransferScene.jsx";
import "./Home.css";

const steps = [
    {
        title: "Open a room", icon: Hash, action: "Copy room code",
        description: "Sign in, create a room, and copy its code. On another device, sign in and enter the code under Join Room.",
        example: "A7F2C1"
    },
    {
        title: "Share something", icon: Send, action: "Send to the room",
        description: "Choose Text, Link, Code, or File. People with the room open receive your item immediately. Files can be up to 1 MiB.",
        example: "meeting-notes.txt"
    },
    {
        title: "Save what you need", icon: Download, action: "Download or copy",
        description: "Copy a message or download a file you need to keep. New shares expire after 24 hours.",
        example: "meeting-notes.txt"
    }
];

function RoomGuide() {
    const [active, setActive] = useState(0);
    const reduceMotion = useReducedMotion();
    const step = steps[active];
    const Icon = step.icon;

    return (
        <section className="room-guide" id="room-guide" aria-labelledby="guide-title">
            <h2 id="guide-title" tabIndex={-1}>Try the room walkthrough</h2>
            <div className="guide-grid">
                <ol className="guide-steps" aria-label="Walkthrough steps">
                    {steps.map(({ title, icon: StepIcon }, index) => (
                        <li key={title}>
                            <button type="button" aria-pressed={index === active} onClick={() => setActive(index)}>
                                <StepIcon size={19} aria-hidden="true" />
                                {title}
                                <ArrowRight size={16} aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ol>
                <div className="guide-panel" aria-live="polite">
                    <AnimatePresence initial={false} mode="wait">
                        <motion.div key={step.title} initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0 }}
                            transition={{ duration: 0.17 }}>
                            <h3>{step.title}</h3>
                            <p>{step.description}</p>
                            <div className="guide-example">
                                <Icon size={19} aria-hidden="true" />
                                <span>{step.example}</span>
                                <small>{step.action}</small>
                            </div>
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>
        </section>
    );
}

const storageTips = [
    { icon: Link2, title: "Share links for large files", body: "If a file already lives online, share its link. For a new upload, pick a smaller version or compress it first." },
    { icon: Trash2, title: "Clear items when you’re done", body: "Room owners can clear the shared items or delete the room. Give everyone time to save what they need first." },
    { icon: Clock3, title: "Save important items early", body: "Download your files or copy your notes within 24 hours. Keep long-term copies on your own device." }
];

export default function Home() {
    const { user } = useAuth();
    const reduceMotion = useReducedMotion();

    return (
        <main className="home-page">
            <section className="drop-hero">
                <motion.div className="drop-hero-copy" initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
                    <h1>From this device <span>to that one.</span></h1>
                    <p>Share text, links, code, and small files in a live room. Sign in and use the same room code on each device.</p>
                    <div className="drop-actions">
                        <Link className="drop-primary" to={user ? "/create-room" : "/login"}>
                            {user ? "Create a room" : "Sign in to get started"} <ArrowRight size={18} />
                        </Link>
                        <Link className="drop-secondary" to={user ? "/join-room" : "/login"}>Join a room</Link>
                    </div>
                    <a className="drop-guide-link" href="#room-guide" onClick={(event) => {
                        event.preventDefault();
                        document.getElementById("guide-title")?.focus({ preventScroll: true });
                        document.getElementById("room-guide")?.scrollIntoView({ behavior: reduceMotion ? "instant" : "smooth" });
                    }}>
                        See how it works <ArrowDown size={16} />
                    </a>
                </motion.div>

                <div className="drop-demo" aria-hidden="true">
                    <div className="drop-ambient" />
                    <div className="drop-demo-header"><Sparkles size={17} /> Live room</div>
                    <TransferScene hero />
                    <div className="drop-transfer">
                        <div className="drop-device">
                            <span>Sending device</span>
                            <div className="drop-file"><FileText size={19} /><span>notes.txt</span></div>
                        </div>
                        <div className="drop-beam"><Send size={18} /></div>
                        <div className="drop-device drop-receiver">
                            <span>Receiving device</span>
                            <div className="drop-file"><Download size={19} /><span>notes.txt</span></div>
                        </div>
                    </div>
                    <div className="drop-demo-footer"><span /> File ready to download</div>
                </div>
            </section>
            <RoomGuide />
            <section className="storage-guide" aria-labelledby="storage-title">
                <h2 id="storage-title">Help keep sharing free</h2>
                <div className="storage-tips">
                    {storageTips.map(({ icon: Icon, title, body }) => (
                        <article key={title}>
                            <Icon size={23} aria-hidden="true" />
                            <h3>{title}</h3>
                            <p>{body}</p>
                        </article>
                    ))}
                </div>
            </section>
        </main>
    );
}
