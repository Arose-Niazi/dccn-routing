/* ========================================================
   Routing Algorithm Visualizer — app.js
   Pure JS, no frameworks. Canvas-based graph visualization.
   ======================================================== */

(function () {
    'use strict';

    // ── State ────────────────────────────────────────────
    const state = {
        nodes: [],          // { id, label, x, y }
        edges: [],          // { from, to, weight }
        nextId: 0,
        tool: 'addNode',    // addNode | addEdge | move | delete
        edgeDrag: null,     // { fromId, x, y } while dragging edge
        moveDrag: null,     // { nodeId, offsetX, offsetY }
        algorithm: 'dijkstra',
        source: '',
        dest: '',
        speed: 800,
        running: false,
        paused: false,
        steps: [],
        currentStep: -1,
        history: [],
        // Visual state per step
        nodeColors: {},     // nodeId → color
        edgeColors: {},     // 'from-to' → color
        pathEdges: new Set(),
        pathNodes: new Set(),
    };

    // ── DOM refs ─────────────────────────────────────────
    const $ = (s) => document.querySelector(s);
    const canvas = $('#graphCanvas');
    const ctx = canvas.getContext('2d');
    const algoSelect = $('#algorithmSelect');
    const sourceSelect = $('#sourceSelect');
    const destSelect = $('#destSelect');
    const destGroup = $('#destGroup');
    const speedRange = $('#speedRange');
    const speedLabel = $('#speedLabel');
    const runBtn = $('#runBtn');
    const stepBtn = $('#stepBtn');
    const resetBtn = $('#resetBtn');
    const shareBtn = $('#shareBtn');
    const themeToggle = $('#themeToggle');
    const importModal = $('#importModal');
    const exampleModal = $('#exampleModal');
    const toast = $('#toast');

    // ── Constants ─────────────────────────────────────────
    const NODE_RADIUS = 22;
    const INF = Infinity;
    const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    // ── Examples ──────────────────────────────────────────
    const EXAMPLES = [
        {
            name: 'Simple 5-Node',
            desc: '5 nodes, 7 edges. Classic Dijkstra example.',
            nodes: [
                { id: 0, label: 'A', x: 150, y: 100 },
                { id: 1, label: 'B', x: 400, y: 80 },
                { id: 2, label: 'C', x: 150, y: 350 },
                { id: 3, label: 'D', x: 400, y: 350 },
                { id: 4, label: 'E', x: 600, y: 220 },
            ],
            edges: [
                { from: 0, to: 1, weight: 4 },
                { from: 0, to: 2, weight: 2 },
                { from: 1, to: 3, weight: 3 },
                { from: 1, to: 4, weight: 1 },
                { from: 2, to: 1, weight: 1 },
                { from: 2, to: 3, weight: 5 },
                { from: 3, to: 4, weight: 2 },
            ],
        },
        {
            name: '6-Node Ring',
            desc: '6 nodes in a ring with shortcuts.',
            nodes: [
                { id: 0, label: 'A', x: 450, y: 60 },
                { id: 1, label: 'B', x: 700, y: 200 },
                { id: 2, label: 'C', x: 630, y: 420 },
                { id: 3, label: 'D', x: 270, y: 420 },
                { id: 4, label: 'E', x: 200, y: 200 },
                { id: 5, label: 'F', x: 450, y: 260 },
            ],
            edges: [
                { from: 0, to: 1, weight: 2 },
                { from: 1, to: 2, weight: 3 },
                { from: 2, to: 3, weight: 1 },
                { from: 3, to: 4, weight: 4 },
                { from: 4, to: 0, weight: 5 },
                { from: 0, to: 5, weight: 1 },
                { from: 5, to: 2, weight: 2 },
                { from: 5, to: 3, weight: 6 },
            ],
        },
        {
            name: 'Negative Weights',
            desc: '5 nodes with negative edges. Try Bellman-Ford!',
            nodes: [
                { id: 0, label: 'S', x: 100, y: 220 },
                { id: 1, label: 'A', x: 300, y: 80 },
                { id: 2, label: 'B', x: 300, y: 360 },
                { id: 3, label: 'C', x: 550, y: 80 },
                { id: 4, label: 'T', x: 700, y: 220 },
            ],
            edges: [
                { from: 0, to: 1, weight: 6 },
                { from: 0, to: 2, weight: 7 },
                { from: 1, to: 2, weight: -2 },
                { from: 1, to: 3, weight: 5 },
                { from: 2, to: 3, weight: -3 },
                { from: 2, to: 4, weight: 9 },
                { from: 3, to: 4, weight: 2 },
            ],
        },
        {
            name: '7-Node Network',
            desc: '7 nodes, 10 edges. Good for Floyd-Warshall.',
            nodes: [
                { id: 0, label: 'A', x: 100, y: 150 },
                { id: 1, label: 'B', x: 300, y: 60 },
                { id: 2, label: 'C', x: 500, y: 60 },
                { id: 3, label: 'D', x: 700, y: 150 },
                { id: 4, label: 'E', x: 600, y: 350 },
                { id: 5, label: 'F', x: 350, y: 400 },
                { id: 6, label: 'G', x: 150, y: 350 },
            ],
            edges: [
                { from: 0, to: 1, weight: 2 },
                { from: 0, to: 6, weight: 6 },
                { from: 1, to: 2, weight: 3 },
                { from: 1, to: 6, weight: 8 },
                { from: 2, to: 3, weight: 7 },
                { from: 2, to: 5, weight: 1 },
                { from: 3, to: 4, weight: 2 },
                { from: 4, to: 5, weight: 4 },
                { from: 5, to: 6, weight: 3 },
                { from: 6, to: 0, weight: 6 },
            ],
        },
        {
            name: '8-Node Mesh',
            desc: '8 nodes, 14 edges. Dense interconnected mesh.',
            nodes: [
                { id: 0, label: 'A', x: 200, y: 60 },
                { id: 1, label: 'B', x: 450, y: 60 },
                { id: 2, label: 'C', x: 680, y: 60 },
                { id: 3, label: 'D', x: 680, y: 260 },
                { id: 4, label: 'E', x: 680, y: 430 },
                { id: 5, label: 'F', x: 450, y: 430 },
                { id: 6, label: 'G', x: 200, y: 430 },
                { id: 7, label: 'H', x: 200, y: 260 },
            ],
            edges: [
                { from: 0, to: 1, weight: 3 },
                { from: 1, to: 2, weight: 2 },
                { from: 2, to: 3, weight: 1 },
                { from: 3, to: 4, weight: 5 },
                { from: 4, to: 5, weight: 2 },
                { from: 5, to: 6, weight: 4 },
                { from: 6, to: 7, weight: 3 },
                { from: 7, to: 0, weight: 1 },
                { from: 0, to: 3, weight: 7 },
                { from: 1, to: 5, weight: 6 },
                { from: 7, to: 3, weight: 4 },
                { from: 7, to: 5, weight: 8 },
                { from: 1, to: 7, weight: 2 },
                { from: 2, to: 5, weight: 9 },
            ],
        },
    ];

    // ── Algorithm Info ────────────────────────────────────
    const ALGO_INFO = {
        dijkstra: {
            title: "ℹ️ Dijkstra's Algorithm",
            desc: "Finds the shortest path from a single source to all other nodes. Works only with non-negative edge weights. Uses a greedy approach — always processes the closest unvisited node. Time complexity: O((V + E) log V) with a min-heap.",
        },
        'bellman-ford': {
            title: "ℹ️ Bellman-Ford Algorithm",
            desc: "Finds shortest paths from a single source, even with negative edge weights. Relaxes all edges V−1 times. Can detect negative-weight cycles. Time complexity: O(V × E).",
        },
        'floyd-warshall': {
            title: "ℹ️ Floyd-Warshall Algorithm",
            desc: "Computes shortest paths between all pairs of nodes. Uses dynamic programming with intermediate nodes k = 0, 1, …, V−1. Shows the full distance matrix at each iteration. Time complexity: O(V³).",
        },
    };

    // ── Theme ─────────────────────────────────────────────
    function initTheme() {
        const saved = localStorage.getItem('routing-theme');
        if (saved) document.documentElement.setAttribute('data-theme', saved);
        updateThemeIcon();
    }
    function toggleTheme() {
        const curr = document.documentElement.getAttribute('data-theme');
        const next = curr === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('routing-theme', next);
        updateThemeIcon();
        drawGraph();
    }
    function updateThemeIcon() {
        const dark = document.documentElement.getAttribute('data-theme') === 'dark';
        themeToggle.textContent = dark ? '☀️' : '🌙';
    }

    // ── Toast ─────────────────────────────────────────────
    function showToast(msg) {
        toast.textContent = msg;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2500);
    }

    // ── Canvas DPI ────────────────────────────────────────
    function resizeCanvas() {
        const wrapper = canvas.parentElement;
        const w = wrapper.clientWidth;
        const h = Math.max(400, Math.min(500, w * 0.55));
        const dpr = window.devicePixelRatio || 1;
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawGraph();
    }

    // ── Utility ───────────────────────────────────────────
    function dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }
    function nodeAt(x, y) { return state.nodes.find(n => dist(n.x, n.y, x, y) <= NODE_RADIUS); }
    function edgeKey(a, b) { return a + '-' + b; }
    function getCanvasPos(e) {
        const rect = canvas.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    function nextLabel() {
        const used = new Set(state.nodes.map(n => n.label));
        for (const ch of ALPHABET) { if (!used.has(ch)) return ch; }
        return 'N' + state.nextId;
    }

    // ── Graph Drawing ─────────────────────────────────────
    function drawGraph() {
        const w = canvas.width / (window.devicePixelRatio || 1);
        const h = canvas.height / (window.devicePixelRatio || 1);
        const style = getComputedStyle(document.documentElement);
        const canvasBg = style.getPropertyValue('--canvas-bg').trim();
        const textColor = style.getPropertyValue('--text').trim();
        const accent = style.getPropertyValue('--accent').trim();
        const edgeDefault = style.getPropertyValue('--edge-default').trim();

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = canvasBg;
        ctx.fillRect(0, 0, w, h);

        // Draw edges
        for (const edge of state.edges) {
            const from = state.nodes.find(n => n.id === edge.from);
            const to = state.nodes.find(n => n.id === edge.to);
            if (!from || !to) continue;

            const key = edgeKey(edge.from, edge.to);
            let color = edgeDefault;
            let width = 2;

            if (state.pathEdges.has(key)) {
                color = accent;
                width = 4;
            } else if (state.edgeColors[key]) {
                color = state.edgeColors[key];
                width = 3;
            }

            // Draw line
            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(to.x, to.y);
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.stroke();

            // Arrowhead
            const angle = Math.atan2(to.y - from.y, to.x - from.x);
            const arrLen = 12;
            const arrX = to.x - NODE_RADIUS * Math.cos(angle);
            const arrY = to.y - NODE_RADIUS * Math.sin(angle);
            ctx.beginPath();
            ctx.moveTo(arrX, arrY);
            ctx.lineTo(arrX - arrLen * Math.cos(angle - 0.35), arrY - arrLen * Math.sin(angle - 0.35));
            ctx.lineTo(arrX - arrLen * Math.cos(angle + 0.35), arrY - arrLen * Math.sin(angle + 0.35));
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();

            // Weight label
            const mx = (from.x + to.x) / 2;
            const my = (from.y + to.y) / 2;
            const offsetX = -12 * Math.sin(angle);
            const offsetY = 12 * Math.cos(angle);
            ctx.fillStyle = textColor;
            ctx.font = 'bold 13px -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(edge.weight), mx + offsetX, my + offsetY);
        }

        // Draw edge drag preview
        if (state.edgeDrag) {
            const from = state.nodes.find(n => n.id === state.edgeDrag.fromId);
            if (from) {
                ctx.beginPath();
                ctx.moveTo(from.x, from.y);
                ctx.lineTo(state.edgeDrag.x, state.edgeDrag.y);
                ctx.strokeStyle = accent;
                ctx.lineWidth = 2;
                ctx.setLineDash([6, 4]);
                ctx.stroke();
                ctx.setLineDash([]);
            }
        }

        // Draw nodes
        for (const node of state.nodes) {
            let fillColor = '#9ca3af';

            if (state.pathNodes.has(node.id)) {
                fillColor = accent;
            } else if (state.nodeColors[node.id]) {
                fillColor = state.nodeColors[node.id];
            }

            // Shadow
            ctx.beginPath();
            ctx.arc(node.x, node.y, NODE_RADIUS, 0, Math.PI * 2);
            ctx.fillStyle = fillColor;
            ctx.shadowColor = 'rgba(0,0,0,0.2)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetY = 2;
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
            ctx.shadowOffsetY = 0;

            // Border
            ctx.strokeStyle = fillColor === '#9ca3af' ? '#6b7280' : fillColor;
            ctx.lineWidth = 2.5;
            ctx.stroke();

            // Label
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 14px -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(node.label, node.x, node.y);
        }
    }

    // ── Node/Edge management ──────────────────────────────
    function addNode(x, y) {
        const label = nextLabel();
        state.nodes.push({ id: state.nextId++, label, x, y });
        updateSelects();
        drawGraph();
    }

    function addEdge(fromId, toId, weight) {
        // Check duplicate
        if (state.edges.some(e => e.from === fromId && e.to === toId)) {
            showToast('Edge already exists');
            return;
        }
        state.edges.push({ from: fromId, to: toId, weight });
        drawGraph();
    }

    function removeNode(id) {
        state.nodes = state.nodes.filter(n => n.id !== id);
        state.edges = state.edges.filter(e => e.from !== id && e.to !== id);
        updateSelects();
        drawGraph();
    }

    function removeEdgeAt(x, y) {
        let closest = null, minD = 15;
        for (const e of state.edges) {
            const from = state.nodes.find(n => n.id === e.from);
            const to = state.nodes.find(n => n.id === e.to);
            if (!from || !to) continue;
            const d = pointToSegDist(x, y, from.x, from.y, to.x, to.y);
            if (d < minD) { minD = d; closest = e; }
        }
        if (closest) {
            state.edges = state.edges.filter(e => e !== closest);
            drawGraph();
        }
    }

    function pointToSegDist(px, py, x1, y1, x2, y2) {
        const dx = x2 - x1, dy = y2 - y1;
        const lenSq = dx * dx + dy * dy;
        if (lenSq === 0) return dist(px, py, x1, y1);
        let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
        t = Math.max(0, Math.min(1, t));
        return dist(px, py, x1 + t * dx, y1 + t * dy);
    }

    function clearGraph() {
        state.nodes = [];
        state.edges = [];
        state.nextId = 0;
        resetViz();
        updateSelects();
        drawGraph();
    }

    function loadExample(ex) {
        state.nodes = JSON.parse(JSON.stringify(ex.nodes));
        state.edges = JSON.parse(JSON.stringify(ex.edges));
        state.nextId = Math.max(...ex.nodes.map(n => n.id)) + 1;
        // Scale positions to canvas
        const w = canvas.width / (window.devicePixelRatio || 1);
        const h = canvas.height / (window.devicePixelRatio || 1);
        const maxX = Math.max(...state.nodes.map(n => n.x));
        const maxY = Math.max(...state.nodes.map(n => n.y));
        if (maxX > w - 40 || maxY > h - 40) {
            const sx = (w - 80) / maxX;
            const sy = (h - 80) / maxY;
            const s = Math.min(sx, sy);
            for (const n of state.nodes) {
                n.x = 40 + (n.x - 40) * s;
                n.y = 40 + (n.y - 40) * s;
            }
        }
        resetViz();
        updateSelects();
        drawGraph();
    }

    // ── Import ────────────────────────────────────────────
    function importEdgeList(text) {
        const lines = text.trim().split('\n').filter(l => l.trim());
        const nodeMap = {};
        const edges = [];
        let id = 0;
        for (const line of lines) {
            const parts = line.trim().split(/[\s,]+/);
            if (parts.length < 3) continue;
            const [a, b, wStr] = parts;
            const w = parseFloat(wStr);
            if (isNaN(w)) continue;
            if (!(a in nodeMap)) nodeMap[a] = id++;
            if (!(b in nodeMap)) nodeMap[b] = id++;
            edges.push({ from: nodeMap[a], to: nodeMap[b], weight: w });
        }
        const labels = Object.keys(nodeMap);
        const n = labels.length;
        if (n === 0) { showToast('No valid edges found'); return; }
        state.nodes = labels.map((label, i) => ({
            id: nodeMap[label], label,
            x: 100 + 250 * Math.cos(2 * Math.PI * i / n),
            y: 250 + 180 * Math.sin(2 * Math.PI * i / n),
        }));
        state.edges = edges;
        state.nextId = id;
        resetViz(); updateSelects(); drawGraph();
        showToast(`Imported ${n} nodes, ${edges.length} edges`);
    }

    function importMatrix(text) {
        const lines = text.trim().split('\n').filter(l => l.trim());
        if (lines.length < 2) { showToast('Need at least 2 rows'); return; }
        const firstRow = lines[0].split(',').map(s => s.trim());
        const hasLabels = isNaN(parseFloat(firstRow[0])) && firstRow[0] !== 'INF';
        let labels, dataLines;
        if (hasLabels) {
            labels = firstRow;
            dataLines = lines.slice(1);
        } else {
            dataLines = lines;
            labels = dataLines.map((_, i) => ALPHABET[i] || 'N' + i);
        }
        const n = labels.length;
        const edges = [];
        let id = 0;
        for (let i = 0; i < dataLines.length && i < n; i++) {
            const vals = dataLines[i].split(',').map(s => s.trim());
            for (let j = 0; j < vals.length && j < n; j++) {
                if (i === j) continue;
                const v = vals[j].toUpperCase();
                if (v === 'INF' || v === '∞' || v === '-') continue;
                const w = parseFloat(v);
                if (isNaN(w)) continue;
                edges.push({ from: i, to: j, weight: w });
            }
        }
        state.nodes = labels.map((label, i) => ({
            id: i, label,
            x: 100 + 250 * Math.cos(2 * Math.PI * i / n),
            y: 250 + 180 * Math.sin(2 * Math.PI * i / n),
        }));
        state.edges = edges;
        state.nextId = n;
        resetViz(); updateSelects(); drawGraph();
        showToast(`Imported ${n}×${n} matrix, ${edges.length} edges`);
    }

    // ── Selects ───────────────────────────────────────────
    function updateSelects() {
        const prev = { src: sourceSelect.value, dst: destSelect.value };
        sourceSelect.innerHTML = '<option value="">— select —</option>';
        destSelect.innerHTML = '<option value="">— select —</option>';
        for (const n of state.nodes) {
            const o1 = new Option(n.label, n.id);
            const o2 = new Option(n.label, n.id);
            sourceSelect.add(o1);
            destSelect.add(o2);
        }
        if (state.nodes.find(n => String(n.id) === prev.src)) sourceSelect.value = prev.src;
        if (state.nodes.find(n => String(n.id) === prev.dst)) destSelect.value = prev.dst;
        state.source = sourceSelect.value;
        state.dest = destSelect.value;
        updateRunBtn();
    }

    function updateRunBtn() {
        const algo = algoSelect.value;
        const hasSrc = sourceSelect.value !== '';
        const hasDst = destSelect.value !== '';
        const hasNodes = state.nodes.length >= 2;
        if (algo === 'floyd-warshall') {
            runBtn.disabled = !hasNodes;
        } else {
            runBtn.disabled = !(hasNodes && hasSrc);
        }
        stepBtn.disabled = runBtn.disabled;
    }

    // ── Reset viz state ───────────────────────────────────
    function resetViz() {
        state.running = false;
        state.paused = false;
        state.steps = [];
        state.currentStep = -1;
        state.nodeColors = {};
        state.edgeColors = {};
        state.pathEdges = new Set();
        state.pathNodes = new Set();
        runBtn.textContent = '▶ Run';
        $('#stepSection').style.display = 'none';
        $('#fwSection').style.display = 'none';
        $('#routingSection').style.display = 'none';
        $('#stepTableHead').innerHTML = '';
        $('#stepTableBody').innerHTML = '';
        drawGraph();
    }

    // ── Algorithms ────────────────────────────────────────

    function buildAdj() {
        const adj = {};
        for (const n of state.nodes) adj[n.id] = [];
        for (const e of state.edges) {
            adj[e.from].push({ to: e.to, weight: e.weight });
        }
        return adj;
    }

    // Dijkstra
    function dijkstraSteps(srcId) {
        const adj = buildAdj();
        const ids = state.nodes.map(n => n.id);
        const dist = {}, prev = {}, visited = new Set();
        for (const id of ids) { dist[id] = INF; prev[id] = null; }
        dist[srcId] = 0;
        const steps = [];

        steps.push({
            type: 'init',
            desc: `Initialize: dist[${labelOf(srcId)}]=0, all others=∞`,
            dist: { ...dist }, prev: { ...prev },
            nodeColors: { [srcId]: '#facc15' },
            edgeColors: {},
        });

        for (let i = 0; i < ids.length; i++) {
            // Pick min unvisited
            let u = null, minD = INF;
            for (const id of ids) {
                if (!visited.has(id) && dist[id] < minD) { minD = dist[id]; u = id; }
            }
            if (u === null) break;
            visited.add(u);

            const nc = {};
            for (const id of ids) {
                if (visited.has(id)) nc[id] = '#22c55e';
            }
            nc[u] = '#facc15';

            steps.push({
                type: 'visit',
                desc: `Visit ${labelOf(u)} (dist=${dist[u]})`,
                dist: { ...dist }, prev: { ...prev },
                nodeColors: { ...nc },
                edgeColors: {},
                current: u,
            });

            for (const { to, weight } of adj[u]) {
                const newDist = dist[u] + weight;
                const ec = {};
                ec[edgeKey(u, to)] = '#f59e0b';
                const oldDist = dist[to];
                const relaxed = newDist < oldDist;
                if (relaxed) {
                    dist[to] = newDist;
                    prev[to] = u;
                }
                const oldDisplay = oldDist === INF ? '∞' : oldDist;
                steps.push({
                    type: 'relax',
                    desc: `Relax ${labelOf(u)}→${labelOf(to)}: ${dist[u]}+${weight}=${newDist} ${relaxed ? '< ' + oldDisplay + ' ✓ updated' : '>= ' + oldDisplay + ' (skip)'}`,
                    dist: { ...dist }, prev: { ...prev },
                    nodeColors: { ...nc },
                    edgeColors: ec,
                    current: u,
                    relaxedEdge: relaxed ? edgeKey(u, to) : null,
                });
            }
        }

        steps.push({
            type: 'done',
            desc: 'Algorithm complete!',
            dist: { ...dist }, prev: { ...prev },
            nodeColors: {},
            edgeColors: {},
        });

        return { steps, dist, prev };
    }

    // Bellman-Ford
    function bellmanFordSteps(srcId) {
        const ids = state.nodes.map(n => n.id);
        const V = ids.length;
        const dist = {}, prev = {};
        for (const id of ids) { dist[id] = INF; prev[id] = null; }
        dist[srcId] = 0;
        const steps = [];

        steps.push({
            type: 'init',
            desc: `Initialize: dist[${labelOf(srcId)}]=0, all others=∞`,
            dist: { ...dist }, prev: { ...prev },
            nodeColors: { [srcId]: '#facc15' },
            edgeColors: {},
        });

        for (let i = 0; i < V - 1; i++) {
            let changed = false;
            for (const e of state.edges) {
                if (dist[e.from] === INF) continue;
                const newDist = dist[e.from] + e.weight;
                const relaxed = newDist < dist[e.to];
                if (relaxed) {
                    dist[e.to] = newDist;
                    prev[e.to] = e.from;
                    changed = true;
                }
                const nc = {};
                for (const id of ids) {
                    if (dist[id] < INF) nc[id] = '#22c55e';
                }
                nc[e.from] = '#facc15';
                steps.push({
                    type: 'relax',
                    desc: `Iteration ${i + 1}: Relax ${labelOf(e.from)}→${labelOf(e.to)}: ${dist[e.from] === INF ? '∞' : dist[e.from]}+${e.weight}=${newDist} ${relaxed ? '(updated)' : '(no change)'}`,
                    dist: { ...dist }, prev: { ...prev },
                    nodeColors: nc,
                    edgeColors: { [edgeKey(e.from, e.to)]: relaxed ? '#f59e0b' : '' },
                    iteration: i + 1,
                });
            }
            if (!changed) break;
        }

        // Check negative cycle
        let negativeCycle = false;
        for (const e of state.edges) {
            if (dist[e.from] !== INF && dist[e.from] + e.weight < dist[e.to]) {
                negativeCycle = true;
                break;
            }
        }

        steps.push({
            type: 'done',
            desc: negativeCycle ? '⚠️ Negative-weight cycle detected!' : 'Algorithm complete!',
            dist: { ...dist }, prev: { ...prev },
            nodeColors: {}, edgeColors: {},
            negativeCycle,
        });

        return { steps, dist, prev, negativeCycle };
    }

    // Floyd-Warshall
    function floydWarshallSteps() {
        const ids = state.nodes.map(n => n.id);
        const V = ids.length;
        const idx = {};
        ids.forEach((id, i) => idx[id] = i);

        // Init distance matrix
        const d = Array.from({ length: V }, () => Array(V).fill(INF));
        const next = Array.from({ length: V }, () => Array(V).fill(null));
        for (let i = 0; i < V; i++) d[i][i] = 0;
        for (const e of state.edges) {
            const i = idx[e.from], j = idx[e.to];
            d[i][j] = e.weight;
            next[i][j] = j;
        }

        const steps = [];
        steps.push({
            type: 'init',
            desc: 'Initial distance matrix',
            matrix: d.map(r => [...r]),
            k: -1,
            nodeColors: {}, edgeColors: {},
        });

        for (let k = 0; k < V; k++) {
            for (let i = 0; i < V; i++) {
                for (let j = 0; j < V; j++) {
                    if (d[i][k] !== INF && d[k][j] !== INF && d[i][k] + d[k][j] < d[i][j]) {
                        d[i][j] = d[i][k] + d[k][j];
                        next[i][j] = next[i][k];
                    }
                }
            }
            const nc = {};
            nc[ids[k]] = '#facc15';
            steps.push({
                type: 'iteration',
                desc: `k = ${labelOf(ids[k])}: checking all pairs through ${labelOf(ids[k])}`,
                matrix: d.map(r => [...r]),
                k,
                nodeColors: nc,
                edgeColors: {},
                intermediateNode: ids[k],
            });
        }

        steps.push({
            type: 'done',
            desc: 'Floyd-Warshall complete!',
            matrix: d.map(r => [...r]),
            k: V,
            nodeColors: {}, edgeColors: {},
        });

        return { steps, dist: d, next, ids, idx };
    }

    // ── Label helper ──────────────────────────────────────
    function labelOf(id) {
        const n = state.nodes.find(nd => nd.id === id);
        return n ? n.label : '?';
    }

    // ── Path reconstruction ───────────────────────────────
    function reconstructPath(prev, srcId, destId) {
        if (prev[destId] === null && destId !== srcId) return [];
        const path = [];
        let cur = destId;
        while (cur !== null) {
            path.unshift(cur);
            if (cur === srcId) break;
            cur = prev[cur];
        }
        return path[0] === srcId ? path : [];
    }

    function reconstructFWPath(next, idx, src, dst) {
        if (next[src][dst] === null) return [];
        const path = [src];
        let cur = src;
        while (cur !== dst) {
            cur = next[cur][dst];
            if (cur === null) return [];
            path.push(cur);
        }
        return path;
    }

    // ── Render step ───────────────────────────────────────
    function renderStep(stepIdx) {
        if (stepIdx < 0 || stepIdx >= state.steps.length) return;
        state.currentStep = stepIdx;
        const step = state.steps[stepIdx];

        $('#stepNum').textContent = stepIdx + 1;
        $('#totalSteps').textContent = state.steps.length;

        state.nodeColors = step.nodeColors || {};
        state.edgeColors = step.edgeColors || {};
        state.pathEdges = new Set();
        state.pathNodes = new Set();

        const algo = state.algorithm;
        if (algo === 'floyd-warshall') {
            renderFWStep(step);
        } else {
            renderDijkBFStep(step, stepIdx);
        }

        // If done, highlight path
        if (step.type === 'done' && algo !== 'floyd-warshall') {
            const result = state._result;
            const destId = parseInt(state.dest);
            const srcId = parseInt(state.source);
            if (result && !isNaN(destId)) {
                const path = reconstructPath(result.prev, srcId, destId);
                for (const nid of path) state.pathNodes.add(nid);
                for (let i = 0; i < path.length - 1; i++) {
                    state.pathEdges.add(edgeKey(path[i], path[i + 1]));
                }
            }
            showRoutingTable(result, algo);
        }

        if (step.type === 'done' && algo === 'floyd-warshall') {
            const result = state._result;
            const srcId = parseInt(state.source);
            const destId = parseInt(state.dest);
            if (result && !isNaN(srcId) && !isNaN(destId)) {
                const si = result.idx[srcId], di = result.idx[destId];
                const pathIdx = reconstructFWPath(result.next, result.idx, si, di);
                for (const pi of pathIdx) state.pathNodes.add(result.ids[pi]);
                for (let i = 0; i < pathIdx.length - 1; i++) {
                    state.pathEdges.add(edgeKey(result.ids[pathIdx[i]], result.ids[pathIdx[i + 1]]));
                }
            }
            showFWRoutingTable(result);
        }

        drawGraph();
    }

    function renderDijkBFStep(step) {
        const section = $('#stepSection');
        section.style.display = '';
        const head = $('#stepTableHead');
        const body = $('#stepTableBody');

        const ids = state.nodes.map(n => n.id);
        head.innerHTML = '<tr><th>Step</th>' + ids.map(id => `<th>${labelOf(id)}</th>`).join('') + '<th>Description</th></tr>';

        // Build rows up to current step
        body.innerHTML = '';
        for (let i = 0; i <= state.currentStep; i++) {
            const s = state.steps[i];
            if (!s.dist) continue;
            const tr = document.createElement('tr');
            let cells = `<td>${i + 1}</td>`;
            for (const id of ids) {
                const val = s.dist[id];
                const display = val === INF ? '∞' : val;
                const prevVal = i > 0 && state.steps[i - 1].dist ? state.steps[i - 1].dist[id] : null;
                const changed = prevVal !== null && prevVal !== val;
                cells += `<td class="${changed ? 'highlight' : ''}">${display}${s.prev && s.prev[id] !== null ? ' (' + labelOf(s.prev[id]) + ')' : ''}</td>`;
            }
            cells += `<td style="text-align:left;font-size:0.8rem">${s.desc}</td>`;
            tr.innerHTML = cells;
            body.appendChild(tr);
        }
    }

    function renderFWStep(step) {
        const section = $('#fwSection');
        section.style.display = '';
        const ids = state.nodes.map(n => n.id);
        $('#fwK').textContent = step.k === -1 ? 'init' : step.k >= ids.length ? 'done' : labelOf(ids[step.k]);

        const head = $('#fwTableHead');
        const body = $('#fwTableBody');
        head.innerHTML = '<tr><th></th>' + ids.map(id => `<th>${labelOf(id)}</th>`).join('') + '</tr>';
        body.innerHTML = '';

        if (!step.matrix) return;
        for (let i = 0; i < ids.length; i++) {
            const tr = document.createElement('tr');
            let cells = `<th>${labelOf(ids[i])}</th>`;
            for (let j = 0; j < ids.length; j++) {
                const val = step.matrix[i][j];
                const display = val === INF ? '∞' : val;
                cells += `<td>${display}</td>`;
            }
            tr.innerHTML = cells;
            body.appendChild(tr);
        }

        // Also show in step table
        const stepSection = $('#stepSection');
        stepSection.style.display = '';
        const stepBody = $('#stepTableBody');
        const stepHead = $('#stepTableHead');
        stepHead.innerHTML = '<tr><th>#</th><th>k (intermediate)</th><th>Description</th></tr>';
        stepBody.innerHTML = '';
        for (let i = 0; i <= state.currentStep; i++) {
            const s = state.steps[i];
            const tr = document.createElement('tr');
            const kLabel = s.k === -1 ? '—' : s.k >= ids.length ? 'done' : labelOf(ids[s.k]);
            tr.innerHTML = `<td>${i + 1}</td><td>${kLabel}</td><td style="text-align:left">${s.desc}</td>`;
            stepBody.appendChild(tr);
        }
    }

    function showRoutingTable(result, algo) {
        if (!result) return;
        const section = $('#routingSection');
        section.style.display = '';
        const head = $('#routingTableHead');
        const body = $('#routingTableBody');
        const srcId = parseInt(state.source);

        head.innerHTML = '<tr><th>Destination</th><th>Distance</th><th>Previous Hop</th><th>Path</th></tr>';
        body.innerHTML = '';
        for (const n of state.nodes) {
            const tr = document.createElement('tr');
            const d = result.dist[n.id];
            const path = reconstructPath(result.prev, srcId, n.id);
            const pathStr = path.length > 0 ? path.map(id => labelOf(id)).join(' → ') : '—';
            tr.innerHTML = `<td>${n.label}</td><td>${d === INF ? '∞' : d}</td><td>${result.prev[n.id] !== null ? labelOf(result.prev[n.id]) : '—'}</td><td>${pathStr}</td>`;
            body.appendChild(tr);
        }
    }

    function showFWRoutingTable(result) {
        if (!result) return;
        const section = $('#routingSection');
        section.style.display = '';
        const head = $('#routingTableHead');
        const body = $('#routingTableBody');
        const ids = result.ids;
        const V = ids.length;

        head.innerHTML = '<tr><th>From</th><th>To</th><th>Distance</th><th>Path</th></tr>';
        body.innerHTML = '';
        for (let i = 0; i < V; i++) {
            for (let j = 0; j < V; j++) {
                if (i === j) continue;
                const d = result.dist[i][j];
                const pathIdx = reconstructFWPath(result.next, result.idx, i, j);
                const pathStr = pathIdx.length > 0 ? pathIdx.map(pi => labelOf(ids[pi])).join(' → ') : '—';
                const tr = document.createElement('tr');
                tr.innerHTML = `<td>${labelOf(ids[i])}</td><td>${labelOf(ids[j])}</td><td>${d === INF ? '∞' : d}</td><td>${pathStr}</td>`;
                body.appendChild(tr);
            }
        }
    }

    // ── Run / Step ────────────────────────────────────────
    async function runAlgorithm(stepMode = false) {
        if (state.running && !stepMode) {
            // Pause
            state.paused = true;
            state.running = false;
            runBtn.textContent = '▶ Run';
            return;
        }

        const algo = algoSelect.value;
        state.algorithm = algo;
        const srcId = parseInt(sourceSelect.value);
        const destId = parseInt(destSelect.value);

        // Validate
        if (algo !== 'floyd-warshall' && isNaN(srcId)) {
            showToast('Select a source node'); return;
        }
        if (algo === 'dijkstra') {
            const hasNeg = state.edges.some(e => e.weight < 0);
            if (hasNeg) { showToast('Dijkstra does not support negative weights. Use Bellman-Ford.'); return; }
        }

        if (state.currentStep === -1 || (!state.paused && state.steps.length === 0)) {
            // Fresh run — generate steps
            resetViz();
            let result;
            if (algo === 'dijkstra') {
                result = dijkstraSteps(srcId);
            } else if (algo === 'bellman-ford') {
                result = bellmanFordSteps(srcId);
            } else {
                result = floydWarshallSteps();
            }
            state.steps = result.steps;
            state._result = result;
            state.source = String(srcId);
            state.dest = String(destId);
        }

        if (stepMode) {
            // Single step
            const next = state.currentStep + 1;
            if (next < state.steps.length) {
                renderStep(next);
            }
            if (next >= state.steps.length - 1) {
                addHistoryEntry();
            }
            return;
        }

        // Animate
        state.running = true;
        state.paused = false;
        runBtn.textContent = '⏸ Pause';
        const startFrom = state.currentStep + 1;

        for (let i = startFrom; i < state.steps.length; i++) {
            if (!state.running) break;
            renderStep(i);
            await sleep(state.speed);
        }

        state.running = false;
        runBtn.textContent = '▶ Run';
        if (state.currentStep >= state.steps.length - 1) {
            addHistoryEntry();
        }
    }

    function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

    // ── History ───────────────────────────────────────────
    function addHistoryEntry() {
        const algo = state.algorithm;
        const srcLabel = labelOf(parseInt(state.source));
        const destLabel = state.dest ? labelOf(parseInt(state.dest)) : '—';
        const ts = new Date().toLocaleTimeString();
        const entry = { algo, src: srcLabel, dest: destLabel, time: ts, nodes: state.nodes.length, edges: state.edges.length };

        // Avoid duplicate
        if (state.history.length > 0) {
            const last = state.history[state.history.length - 1];
            if (last.algo === entry.algo && last.src === entry.src && last.dest === entry.dest && last.time === entry.time) return;
        }

        state.history.push(entry);
        renderHistory();
    }

    function renderHistory() {
        const list = $('#historyList');
        if (state.history.length === 0) {
            list.innerHTML = '<p class="hint">Run an algorithm to see history entries here.</p>';
            return;
        }
        list.innerHTML = state.history.map((h, i) =>
            `<div class="history-entry">
                <span class="algo">${h.algo}</span>
                <span>${h.src}→${h.dest} (${h.nodes}N, ${h.edges}E)</span>
                <span class="meta">${h.time}</span>
            </div>`
        ).reverse().join('');
    }

    // ── Share ─────────────────────────────────────────────
    function shareGraph() {
        const data = {
            n: state.nodes.map(n => ({ i: n.id, l: n.label, x: Math.round(n.x), y: Math.round(n.y) })),
            e: state.edges.map(e => ({ f: e.from, t: e.to, w: e.weight })),
        };
        const encoded = btoa(JSON.stringify(data));
        const url = window.location.origin + window.location.pathname + '?g=' + encoded;
        navigator.clipboard.writeText(url).then(() => {
            showToast('Share URL copied to clipboard!');
        }).catch(() => {
            prompt('Copy this URL:', url);
        });
    }

    function loadFromURL() {
        const params = new URLSearchParams(window.location.search);
        const g = params.get('g');
        if (!g) return false;
        try {
            const data = JSON.parse(atob(g));
            state.nodes = data.n.map(n => ({ id: n.i, label: n.l, x: n.x, y: n.y }));
            state.edges = data.e.map(e => ({ from: e.f, to: e.t, weight: e.w }));
            state.nextId = Math.max(0, ...state.nodes.map(n => n.id)) + 1;
            updateSelects();
            drawGraph();
            showToast('Graph loaded from URL');
            return true;
        } catch (e) {
            console.error('Failed to load graph from URL:', e);
            return false;
        }
    }

    // ── Algorithm Info Update ─────────────────────────────
    function updateAlgoInfo() {
        const algo = algoSelect.value;
        const info = ALGO_INFO[algo];
        $('#algoInfoTitle').textContent = info.title;
        $('#algoInfoDesc').textContent = info.desc;
        destGroup.style.display = algo === 'floyd-warshall' ? 'none' : '';
        // For FW, source is optional for highlighting but we still show it
        updateRunBtn();
    }

    // ── Canvas Events ─────────────────────────────────────
    canvas.addEventListener('mousedown', (e) => {
        const pos = getCanvasPos(e);
        const node = nodeAt(pos.x, pos.y);

        if (state.tool === 'addNode') {
            if (!node) addNode(pos.x, pos.y);
        } else if (state.tool === 'addEdge') {
            if (node) {
                state.edgeDrag = { fromId: node.id, x: pos.x, y: pos.y };
            }
        } else if (state.tool === 'move') {
            if (node) {
                state.moveDrag = { nodeId: node.id, offsetX: pos.x - node.x, offsetY: pos.y - node.y };
                canvas.style.cursor = 'grabbing';
            }
        } else if (state.tool === 'delete') {
            if (node) {
                removeNode(node.id);
            } else {
                removeEdgeAt(pos.x, pos.y);
            }
        }
    });

    canvas.addEventListener('mousemove', (e) => {
        const pos = getCanvasPos(e);
        if (state.edgeDrag) {
            state.edgeDrag.x = pos.x;
            state.edgeDrag.y = pos.y;
            drawGraph();
        }
        if (state.moveDrag) {
            const node = state.nodes.find(n => n.id === state.moveDrag.nodeId);
            if (node) {
                node.x = pos.x - state.moveDrag.offsetX;
                node.y = pos.y - state.moveDrag.offsetY;
                drawGraph();
            }
        }
    });

    canvas.addEventListener('mouseup', (e) => {
        const pos = getCanvasPos(e);
        if (state.edgeDrag) {
            const target = nodeAt(pos.x, pos.y);
            if (target && target.id !== state.edgeDrag.fromId) {
                const wStr = prompt('Edge weight:', '1');
                if (wStr !== null) {
                    const w = parseFloat(wStr);
                    if (!isNaN(w)) {
                        addEdge(state.edgeDrag.fromId, target.id, w);
                    }
                }
            }
            state.edgeDrag = null;
            drawGraph();
        }
        if (state.moveDrag) {
            state.moveDrag = null;
            canvas.style.cursor = state.tool === 'move' ? 'grab' : 'crosshair';
        }
    });

    canvas.addEventListener('mouseleave', () => {
        if (state.edgeDrag) { state.edgeDrag = null; drawGraph(); }
    });

    // ── Tool buttons ──────────────────────────────────────
    const toolBtns = { addNode: '#addNodeBtn', addEdge: '#addEdgeBtn', move: '#moveBtn', delete: '#deleteBtn' };
    function setTool(tool) {
        state.tool = tool;
        for (const [t, sel] of Object.entries(toolBtns)) {
            $(sel).classList.toggle('active', t === tool);
        }
        canvas.style.cursor = tool === 'move' ? 'grab' : tool === 'delete' ? 'pointer' : 'crosshair';
    }
    for (const [tool, sel] of Object.entries(toolBtns)) {
        $(sel).addEventListener('click', () => setTool(tool));
    }

    // ── UI Events ─────────────────────────────────────────
    themeToggle.addEventListener('click', toggleTheme);
    algoSelect.addEventListener('change', () => { updateAlgoInfo(); resetViz(); });
    sourceSelect.addEventListener('change', () => { state.source = sourceSelect.value; updateRunBtn(); resetViz(); });
    destSelect.addEventListener('change', () => { state.dest = destSelect.value; updateRunBtn(); });
    speedRange.addEventListener('input', () => { state.speed = parseInt(speedRange.value); speedLabel.textContent = state.speed + 'ms'; });
    runBtn.addEventListener('click', () => runAlgorithm(false));
    stepBtn.addEventListener('click', () => runAlgorithm(true));
    resetBtn.addEventListener('click', resetViz);
    shareBtn.addEventListener('click', shareGraph);
    $('#clearGraphBtn').addEventListener('click', clearGraph);

    // Import modal
    $('#importBtn').addEventListener('click', () => importModal.classList.add('active'));
    $('#importCancelBtn').addEventListener('click', () => importModal.classList.remove('active'));
    $('#importConfirmBtn').addEventListener('click', () => {
        const activeTab = importModal.querySelector('.import-tab.active');
        if (activeTab.id === 'edgelistTab') {
            importEdgeList($('#edgeListInput').value);
        } else {
            importMatrix($('#matrixInput').value);
        }
        importModal.classList.remove('active');
    });
    importModal.querySelectorAll('.import-tabs .btn').forEach(btn => {
        btn.addEventListener('click', () => {
            importModal.querySelectorAll('.import-tabs .btn').forEach(b => b.classList.remove('active'));
            importModal.querySelectorAll('.import-tab').forEach(t => t.classList.remove('active'));
            btn.classList.add('active');
            $(`#${btn.dataset.tab}Tab`).classList.add('active');
        });
    });

    // Example modal
    $('#loadExampleBtn').addEventListener('click', () => {
        const grid = $('#exampleGrid');
        grid.innerHTML = EXAMPLES.map((ex, i) =>
            `<div class="example-card" data-idx="${i}"><h4>${ex.name}</h4><p>${ex.desc}</p></div>`
        ).join('');
        grid.querySelectorAll('.example-card').forEach(card => {
            card.addEventListener('click', () => {
                loadExample(EXAMPLES[parseInt(card.dataset.idx)]);
                exampleModal.classList.remove('active');
                showToast('Example loaded!');
            });
        });
        exampleModal.classList.add('active');
    });
    $('#exampleCancelBtn').addEventListener('click', () => exampleModal.classList.remove('active'));

    // Close modals on overlay click
    [importModal, exampleModal].forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.remove('active');
        });
    });

    // ── Init ──────────────────────────────────────────────
    initTheme();
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    updateAlgoInfo();
    if (!loadFromURL()) {
        // Load first example by default
        loadExample(EXAMPLES[0]);
    }

})();
