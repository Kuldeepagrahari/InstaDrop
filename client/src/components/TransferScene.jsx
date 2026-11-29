import { useEffect, useRef } from "react";
import "./TransferScene.css";

export default function TransferScene({ hero = false }) {
    const host = useRef(null);

    useEffect(() => {
        const element = host.current;
        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        let stopScene;
        let generation = 0;

        function startScene() {
            const attempt = ++generation;
            // Keep Three.js off the critical path and skip it on devices without WebGL 2.
            const canvas = document.createElement("canvas");
            const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
            if (!context) return;

            import("./transferScene3d.js").then(({ mountTransferScene }) => {
                if (attempt === generation) {
                    stopScene = mountTransferScene(element, canvas, context, hero);
                } else {
                    context.getExtension("WEBGL_lose_context")?.loseContext();
                }
            }).catch(() => {
                context.getExtension("WEBGL_lose_context")?.loseContext();
            });
        }

        function handleMotionChange() {
            if (motion.matches) {
                generation++;
                stopScene?.();
                stopScene = undefined;
            } else {
                startScene();
            }
        }
        if (!motion.matches) startScene();
        motion.addEventListener("change", handleMotionChange);

        return () => {
            generation++;
            motion.removeEventListener("change", handleMotionChange);
            stopScene?.();
        };
    }, [hero]);

    return <div ref={host} className={hero ? "transfer-scene transfer-scene-hero" : "transfer-scene transfer-scene-page"} aria-hidden="true" />;
}
