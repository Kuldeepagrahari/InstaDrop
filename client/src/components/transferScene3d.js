import {
    AmbientLight, DirectionalLight, EdgesGeometry, Group, LineBasicMaterial, LineSegments,
    Mesh, MeshBasicMaterial, MeshPhongMaterial, OctahedronGeometry, PerspectiveCamera,
    Scene, TorusGeometry, WebGLRenderer
} from "three";

export function mountTransferScene(host, canvas, context, hero) {
    const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    const scene = new Scene();
    const camera = new PerspectiveCamera(36, 1, 0.1, 30);
    camera.position.z = 8;

    const rig = new Group();
    scene.add(rig);
    const gemShape = new OctahedronGeometry(0.76);
    const gem = new Mesh(gemShape, new MeshPhongMaterial({
        color: 0x7869ef, shininess: 75, specular: 0xaecaff, flatShading: true
    }));
    const edges = new LineSegments(
        new EdgesGeometry(gemShape), new LineBasicMaterial({ color: 0xc3b9ff, transparent: true, opacity: 0.68 })
    );
    gem.add(edges);
    rig.add(gem);

    const orbits = [];
    for (const [index, color] of [0xaa96ff, 0x72baff, 0xd39eff].entries()) {
        const orbit = new Group();
        orbit.rotation.set(0.82 + index * 0.36, 0.37, index * Math.PI / 3);
        const radius = 1.15 + index * 0.21;
        const trail = new Mesh(
            new TorusGeometry(radius, 0.012, 6, 72),
            new MeshBasicMaterial({ color, transparent: true, opacity: 0.57 })
        );
        const node = new Mesh(new OctahedronGeometry(0.075), new MeshBasicMaterial({ color }));
        orbit.add(trail, node);
        rig.add(orbit);
        orbits.push({ node, radius });
    }

    const key = new DirectionalLight(0xf5eaff, 2.5);
    key.position.set(-3, 5, 5);
    const rim = new DirectionalLight(0x67b6ff, 2);
    rim.position.set(3, -2, 1);
    scene.add(new AmbientLight(0xd2cdff, 1.15), key, rim);

    let frame = 0;
    let elapsed = 0;
    let previous = 0;
    let visible = false;
    let disposed = false;
    const duration = 4650;

    function draw() {
        const phase = elapsed / 1000;
        gem.rotation.set(0.28 + phase * 0.32, 0.5 + phase * 0.52, 0.17);
        rig.rotation.y = 0.15 + Math.sin(phase * 0.7) * 0.22;
        orbits.forEach(({ node, radius }, index) => {
            const angle = phase * (1.1 + index * 0.21) + index * 2;
            node.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
        });
        renderer.render(scene, camera);
    }

    function animate(time) {
        frame = 0;
        elapsed = Math.min(duration, elapsed + (previous ? time - previous : 0));
        previous = time;
        draw();
        if (elapsed < duration) frame = requestAnimationFrame(animate);
    }

    function updatePlayback() {
        if (disposed) return;
        if (visible && !document.hidden && elapsed < duration) {
            if (!frame) frame = requestAnimationFrame(animate);
        } else {
            cancelAnimationFrame(frame);
            frame = 0;
            previous = 0;
        }
    }

    function resize() {
        if (disposed) return;
        const { clientWidth, clientHeight } = host;
        if (!clientWidth || !clientHeight) return;
        camera.aspect = clientWidth / clientHeight;
        camera.updateProjectionMatrix();
        rig.scale.setScalar(hero ? Math.min(1.2, camera.aspect * 1.2) : 1.36);
        renderer.setSize(clientWidth, clientHeight, false);
        draw();
    }

    const sizeObserver = new ResizeObserver(resize);
    const viewObserver = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        updatePlayback();
    });

    function dispose() {
        if (disposed) return;
        disposed = true;
        cancelAnimationFrame(frame);
        sizeObserver.disconnect();
        viewObserver.disconnect();
        document.removeEventListener("visibilitychange", updatePlayback);
        canvas.removeEventListener("webglcontextlost", dispose);
        scene.traverse((object) => {
            object.geometry?.dispose();
            object.material?.dispose();
        });
        renderer.dispose();
        context.getExtension("WEBGL_lose_context")?.loseContext();
        canvas.remove();
    }

    host.append(canvas);
    canvas.addEventListener("webglcontextlost", dispose);
    sizeObserver.observe(host);
    viewObserver.observe(host);
    document.addEventListener("visibilitychange", updatePlayback);
    resize();
    return dispose;
}
