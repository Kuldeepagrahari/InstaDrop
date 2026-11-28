import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
    const [preferred, setPreferred] = useState(() => localStorage.getItem("instadrop-theme"));
    const [systemDark, setSystemDark] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches);
    const dark = preferred === "dark" || (preferred !== "light" && systemDark);

    useEffect(() => {
        const query = matchMedia("(prefers-color-scheme: dark)");
        const update = (event) => setSystemDark(event.matches);
        query.addEventListener("change", update);
        return () => query.removeEventListener("change", update);
    }, []);

    useEffect(() => {
        document.documentElement.dataset.theme = dark ? "dark" : "light";
    }, [dark]);

    function toggle() {
        const next = dark ? "light" : "dark";
        localStorage.setItem("instadrop-theme", next);
        setPreferred(next);
    }

    const label = dark ? "Switch to light mode" : "Switch to dark mode";
    return (
        <button type="button" className="logout-button" aria-label={label} title={label} onClick={toggle}>
            {dark ? <Sun size={17} /> : <Moon size={17} />}
        </button>
    );
}
