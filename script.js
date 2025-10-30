document.addEventListener('DOMContentLoaded', () => {

    const canvas = document.getElementById('graph-canvas');
    const ctx = canvas.getContext('2d');
    const visualizerTitle = document.getElementById('visualizer-title');
    const startAutoBtn = document.getElementById('start-auto-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const prevStepBtn = document.getElementById('prev-step-btn');
    const nextStepBtn = document.getElementById('next-step-btn');
    const animationSpeedSlider = document.getElementById('animation-speed');
    const queueStackDisplay = document.getElementById('queue-stack-display');
    const nodeStatusDisplay = document.getElementById('node-status-display');
    const logMessage = document.getElementById('log-message');
    const startVertexInput = document.getElementById('start-vertex-input');
    const regenerateGraphBtn = document.getElementById('regenerate-graph-btn');

    const NODE_RADIUS = 25;
    const MAX_EDGES_PER_NODE = 3;
    const MIN_DISTANCE_BETWEEN_NODES = NODE_RADIUS * 4;

    const STATE_COLORS = {
        unvisited: '#FFFFFF',
        visiting: '#FFFF00',
        visited: '#90EE90',
    };

    let graph = { nodes: [], edges: [] };
    let visualizationSnapshots = [];
    let currentStep = 0;
    let currentMode = '';
    let numNodes = 6;
    let animationInterval = null;
    let animationSpeed = 500;
    
    let currentStartNode = '';

    function generateRandomGraph(nodeCount) {
        graph.nodes = [];
        graph.edges = [];
        const newNodes = [];
        const newEdges = new Set();
        for (let i = 0; i < nodeCount; i++) {
            let newNode;
            let overlap;
            do {
                overlap = false;
                newNode = {
                    id: String.fromCharCode(65 + i),
                    x: Math.random() * (canvas.width - NODE_RADIUS * 2) + NODE_RADIUS,
                    y: Math.random() * (canvas.height - NODE_RADIUS * 2) + NODE_RADIUS,
                    state: 'unvisited'
                };
                for (const existingNode of newNodes) {
                    const dx = newNode.x - existingNode.x;
                    const dy = newNode.y - existingNode.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    if (distance < MIN_DISTANCE_BETWEEN_NODES) {
                        overlap = true;
                        break;
                    }
                }
            } while (overlap);
            newNodes.push(newNode);
        }
        for (let i = 0; i < nodeCount; i++) {
            let edgesMade = 0;
            for (let j = 0; j < nodeCount; j++) {
                if (i === j) continue;
                if (Math.random() < 0.3 && edgesMade < MAX_EDGES_PER_NODE) {
                    const fromNodeId = newNodes[i].id;
                    const toNodeId = newNodes[j].id;
                    const edgeKey1 = `${fromNodeId}-${toNodeId}`;
                    const edgeKey2 = `${toNodeId}-${fromNodeId}`;
                    if (!newEdges.has(edgeKey1) && !newEdges.has(edgeKey2)) {
                        newEdges.add(edgeKey1);
                        graph.edges.push({ from: fromNodeId, to: toNodeId });
                        edgesMade++;
                    }
                }
            }
        }
        graph.nodes = newNodes;
    }

    function drawNode(node) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, NODE_RADIUS, 0, 2 * Math.PI);
        ctx.fillStyle = STATE_COLORS[node.state];
        ctx.fill();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.closePath();
        ctx.fillStyle = '#000000';
        ctx.font = '16px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(node.id, node.x, node.y);
    }
    function drawEdge(edge) {
        const fromNode = graph.nodes.find(n => n.id === edge.from);
        const toNode = graph.nodes.find(n => n.id === edge.to);
        if (!fromNode || !toNode) return;
        ctx.beginPath();
        ctx.moveTo(fromNode.x, fromNode.y);
        ctx.lineTo(toNode.x, toNode.y);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.closePath();
    }
    function drawGraph() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        graph.edges.forEach(drawEdge);
        graph.nodes.forEach(drawNode);
    }

    function generateBfsSnapshots(startNodeId) {
        const snapshots = [];
        const queue = [startNodeId];
        const visitedSet = new Set([startNodeId]);
        const currentStates = {};
        graph.nodes.forEach(n => currentStates[n.id] = 'unvisited');
        currentStates[startNodeId] = 'visiting';
        snapshots.push({
            nodeStates: { ...currentStates },
            queueState: [...queue],
            message: `Start BFS at node ${startNodeId}. Add it to the queue.`,
        });
        let head = 0;
        while (head < queue.length) {
            const currentNodeId = queue[head++];
            currentStates[currentNodeId] = 'visited';
            snapshots.push({
                nodeStates: { ...currentStates },
                queueState: queue.slice(head),
                message: `Visited node ${currentNodeId}. Checking its neighbors.`,
            });
            const neighbors = graph.edges
                .filter(e => e.from === currentNodeId || e.to === currentNodeId)
                .map(e => (e.from === currentNodeId ? e.to : e.from));
            for (const neighborId of neighbors) {
                if (!visitedSet.has(neighborId)) {
                    visitedSet.add(neighborId);
                    queue.push(neighborId);
                    currentStates[neighborId] = 'visiting';
                    snapshots.push({
                        nodeStates: { ...currentStates },
                        queueState: queue.slice(head),
                        message: `Found unvisited neighbor ${neighborId}. Adding it to queue.`,
                    });
                }
            }
        }
        snapshots.push({
            nodeStates: { ...currentStates },
            queueState: [],
            message: 'BFS complete. No more nodes to visit.',
        });
        return snapshots;
    }
    function generateDfsSnapshots(startNodeId) {
        const snapshots = [];
        const stack = [startNodeId];
        const visitedSet = new Set();
        const currentStates = {};
        graph.nodes.forEach(n => currentStates[n.id] = 'unvisited');
        snapshots.push({
            nodeStates: { ...currentStates },
            queueState: [...stack],
            message: `Start DFS at node ${startNodeId}. Add it to the stack.`,
        });
        while (stack.length > 0) {
            const currentNodeId = stack.pop();
            if (visitedSet.has(currentNodeId)) continue;
            visitedSet.add(currentNodeId);
            currentStates[currentNodeId] = 'visited';
            snapshots.push({
                nodeStates: { ...currentStates },
                queueState: [...stack],
                message: `Visited node ${currentNodeId}. Checking its neighbors.`,
            });
            const neighbors = graph.edges
                .filter(e => e.from === currentNodeId || e.to === currentNodeId)
                .map(e => (e.from === currentNodeId ? e.to : e.from));
            for (let i = neighbors.length - 1; i >= 0; i--) {
                const neighborId = neighbors[i];
                if (!visitedSet.has(neighborId)) {
                    stack.push(neighborId);
                    snapshots.push({
                        nodeStates: { ...currentStates },
                        queueState: [...stack],
                        message: `Found unvisited neighbor ${neighborId}. Pushing it to stack.`,
                    });
                }
            }
        }
        snapshots.push({
            nodeStates: { ...currentStates },
            queueState: [],
            message: 'DFS complete. No more nodes to visit.',
        });
        return snapshots;
    }

    function renderStep(stepIndex) {
        if (stepIndex < 0 || stepIndex >= visualizationSnapshots.length) return;
        const snapshot = visualizationSnapshots[stepIndex];
        for (const nodeId in snapshot.nodeStates) {
            const node = graph.nodes.find(n => n.id === nodeId);
            if (node) node.state = snapshot.nodeStates[nodeId];
        }
        drawGraph();
        queueStackDisplay.innerHTML = '';
        queueStackDisplay.className = `data-structure-box display-${currentMode === 'bfs' ? 'queue' : 'stack'}`;
        snapshot.queueState.forEach(nodeId => {
            const item = document.createElement('div');
            item.className = 'ds-item';
            item.textContent = nodeId;
            queueStackDisplay.appendChild(item);
        });
        nodeStatusDisplay.innerHTML = '';
        graph.nodes.forEach(node => {
            const item = document.createElement('div');
            item.className = 'node-status-item';
            const idSpan = document.createElement('span');
            idSpan.className = 'node-status-id';
            idSpan.textContent = node.id;
            const stateSpan = document.createElement('span');
            const state = snapshot.nodeStates[node.id] || 'unvisited';
            stateSpan.className = `node-status-state ${state}`;
            stateSpan.textContent = state;
            item.appendChild(idSpan);
            item.appendChild(stateSpan);
            nodeStatusDisplay.appendChild(item);
        });
        logMessage.textContent = snapshot.message;
    }

    function runAlgorithmFromStart() {
        pauseAutoPlay();
        currentStep = 0;
        let startNodeId = startVertexInput.value.toUpperCase();
        const nodeIds = graph.nodes.map(n => n.id);
        
        if (!nodeIds.includes(startNodeId)) {
            const defaultNodeId = nodeIds.length > 0 ? nodeIds[0] : null;
            logMessage.textContent = `Invalid start node '${startNodeId}'. Defaulting to '${defaultNodeId}'.`;
            startNodeId = defaultNodeId;
            startVertexInput.value = startNodeId;
        }

        if (!startNodeId) {
            logMessage.textContent = "Error: Cannot run algorithm on an empty graph.";
            return;
        }

        currentStartNode = startNodeId;

        visualizationSnapshots = currentMode === 'bfs'
            ? generateBfsSnapshots(startNodeId)
            : generateDfsSnapshots(startNodeId);
        
        renderStep(0);
    }
    
    startAutoBtn.addEventListener('click', () => {
        runAlgorithmFromStart();
        animationSpeed = 2100 - parseInt(animationSpeedSlider.value);
        if (animationInterval) clearInterval(animationInterval);
        animationInterval = setInterval(() => {
            if (currentStep < visualizationSnapshots.length - 1) {
                currentStep++;
                renderStep(currentStep);
            } else {
                clearInterval(animationInterval);
                animationInterval = null;
                logMessage.textContent = `${currentMode.toUpperCase()} complete. Auto-play finished.`;
            }
        }, animationSpeed);
    });

    function pauseAutoPlay() {
        if (animationInterval) {
            clearInterval(animationInterval);
            animationInterval = null;
            logMessage.textContent += "\n(Paused)";
        }
    }
    
    // --- THIS IS THE NEW LINE THAT FIXES THE BUTTON ---
    pauseBtn.addEventListener('click', pauseAutoPlay);

    function populateStartVertexList() {
        startVertexInput.innerHTML = '';
        graph.nodes.forEach(node => {
            const option = document.createElement('option');
            option.value = node.id;
            option.textContent = node.id;
            startVertexInput.appendChild(option);
        });
    }

    nextStepBtn.addEventListener('click', () => {
        pauseAutoPlay();
        const newStartNode = startVertexInput.value.toUpperCase();
        
        if (newStartNode !== currentStartNode) {
            runAlgorithmFromStart();
        } else if (currentStep < visualizationSnapshots.length - 1) {
            currentStep++;
            renderStep(currentStep);
        }
    });

    prevStepBtn.addEventListener('click', () => {
        pauseAutoPlay();
        const newStartNode = startVertexInput.value.toUpperCase();
        
        if (newStartNode !== currentStartNode) {
            runAlgorithmFromStart();
        } else if (currentStep > 0) {
            currentStep--;
            renderStep(currentStep);
        }
    });

    regenerateGraphBtn.addEventListener('click', () => {
        pauseAutoPlay();
        generateRandomGraph(numNodes);
        populateStartVertexList();
        const defaultNodeId = graph.nodes.length > 0 ? graph.nodes[0].id : '';
        startVertexInput.value = defaultNodeId;
        runAlgorithmFromStart();
    });

    animationSpeedSlider.addEventListener('input', (event) => {
        animationSpeed = 2100 - parseInt(event.target.value);
        if (animationInterval) {
            startAutoBtn.click();
        }
    });
    
    function initialize() {
        currentMode = localStorage.getItem('algoType') || 'bfs';
        numNodes = parseInt(localStorage.getItem('numNodes')) || 6;
        visualizerTitle.textContent = `${currentMode.toUpperCase()} Graph Traversal Visualizer`;
        animationSpeed = 2100 - parseInt(animationSpeedSlider.value);
        generateRandomGraph(numNodes);
        populateStartVertexList();
        const defaultNodeId = graph.nodes.length > 0 ? graph.nodes[0].id : '';
        startVertexInput.value = defaultNodeId;
        runAlgorithmFromStart();
    }

    initialize();

});