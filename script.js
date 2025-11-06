document.addEventListener('DOMContentLoaded', () => {

    // --- Global UI Elements ---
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
    
    // NEW element
    const pseudocodeDisplay = document.getElementById('pseudocode-display');

    // --- Configuration & State Variables ---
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

    // --- Graph Initialization ---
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

    // --- Drawing Functions ---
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

    // --- NEW: Pseudo-code Display Function ---
    function displayPseudoCode() {
        pseudocodeDisplay.innerHTML = ''; // Clear old code
        let code = '';

        if (currentMode === 'bfs') {
            code = `
<p id="line-0">BFS(G, startNode):</p>
<p id="line-1">  1. create a queue Q</p>
<p id="line-2">  2. create a set visited</p>
<p id="line-3">  3. add startNode to Q</p>
<p id="line-4">  4. add startNode to visited</p>
<p id="line-5">  5. while Q is not empty:</p>
<p id="line-6">  6.   currentNode = Q.dequeue()</p>
<p id="line-7">  7.   process(currentNode)</p>
<p id="line-8">  8.   for each neighbor of currentNode:</p>
<p id="line-9">  9.     if neighbor is not in visited:</p>
<p id="line-10"> 10.       add neighbor to visited</p>
<p id="line-11"> 11.       add neighbor to Q</p>
<p id="line-12"> 12. End (BFS Complete)</p>
`;
        } else { // dfs
            code = `
<p id="line-0">DFS(G, startNode):</p>
<p id="line-1">  1. create a stack S</p>
<p id="line-2">  2. create a set visited</p>
<p id="line-3">  3. push startNode onto S</p>
<p id="line-4">  4. while S is not empty:</p>
<p id="line-5">  5.   currentNode = S.pop()</p>
<p id="line-6">  6.   if currentNode is in visited:</p>
<p id="line-7">  7.     continue</p>
<p id="line-8">  8.   add currentNode to visited</p>
<p id="line-9">  9.   process(currentNode)</p>
<p id="line-10"> 10.  for each neighbor of currentNode:</p>
<p id="line-11"> 11.    if neighbor is not in visited:</p>
<p id="line-12"> 12.      push neighbor onto S</p>
<p id="line-13"> 13. End (DFS Complete)</p>
`;
        }
        pseudocodeDisplay.innerHTML = code;
    }

    // --- UPDATED: Algorithm Snapshot Generators ---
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
            codeLine: 4
        });

        let head = 0;
        while (head < queue.length) {
            snapshots.push({
                nodeStates: { ...currentStates },
                queueState: queue.slice(head),
                message: `Checking if queue is empty...`,
                codeLine: 5
            });
            
            const currentNodeId = queue[head++];
            currentStates[currentNodeId] = 'visited';
            
            snapshots.push({
                nodeStates: { ...currentStates },
                queueState: queue.slice(head),
                message: `Visited node ${currentNodeId}. Checking its neighbors.`,
                codeLine: 6
            });

            const neighbors = graph.edges
                .filter(e => e.from === currentNodeId || e.to === currentNodeId)
                .map(e => (e.from === currentNodeId ? e.to : e.from));
                
            for (const neighborId of neighbors) {
                snapshots.push({
                    nodeStates: { ...currentStates },
                    queueState: queue.slice(head),
                    message: `Checking neighbor ${neighborId}...`,
                    codeLine: 8
                });

                if (!visitedSet.has(neighborId)) {
                    visitedSet.add(neighborId);
                    queue.push(neighborId);
                    currentStates[neighborId] = 'visiting';
                    snapshots.push({
                        nodeStates: { ...currentStates },
                        queueState: queue.slice(head),
                        message: `Found unvisited neighbor ${neighborId}. Adding it to queue.`,
                        codeLine: 11
                    });
                } else {
                    snapshots.push({
                        nodeStates: { ...currentStates },
                        queueState: queue.slice(head),
                        message: `Neighbor ${neighborId} already visited.`,
                        codeLine: 9
                    });
                }
            }
        }
        snapshots.push({
            nodeStates: { ...currentStates },
            queueState: [],
            message: 'BFS complete. No more nodes to visit.',
            codeLine: 12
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
            codeLine: 3
        });

        while (stack.length > 0) {
            snapshots.push({
                nodeStates: { ...currentStates },
                queueState: [...stack],
                message: `Checking if stack is empty...`,
                codeLine: 4
            });

            const currentNodeId = stack.pop();
            snapshots.push({
                nodeStates: { ...currentStates },
                queueState: [...stack],
                message: `Popped node ${currentNodeId}. Checking if visited...`,
                codeLine: 5
            });

            if (visitedSet.has(currentNodeId)) {
                snapshots.push({
                    nodeStates: { ...currentStates },
                    queueState: [...stack],
                    message: `Node ${currentNodeId} already visited. Continuing.`,
                    codeLine: 7
                });
                continue;
            }
            
            visitedSet.add(currentNodeId);
            currentStates[currentNodeId] = 'visited';
            snapshots.push({
                nodeStates: { ...currentStates },
                queueState: [...stack],
                message: `Visited node ${currentNodeId}. Checking its neighbors.`,
                codeLine: 8
            });

            const neighbors = graph.edges
                .filter(e => e.from === currentNodeId || e.to === currentNodeId)
                .map(e => (e.from === currentNodeId ? e.to : e.from));
                
            for (let i = neighbors.length - 1; i >= 0; i--) {
                const neighborId = neighbors[i];
                
                snapshots.push({
                    nodeStates: { ...currentStates },
                    queueState: [...stack],
                    message: `Checking neighbor ${neighborId}...`,
                    codeLine: 10
                });

                if (!visitedSet.has(neighborId)) {
                    stack.push(neighborId);
                    snapshots.push({
                        nodeStates: { ...currentStates },
                        queueState: [...stack],
                        message: `Found unvisited neighbor ${neighborId}. Pushing it to stack.`,
                        codeLine: 12
                    });
                }
            }
        }
        snapshots.push({
            nodeStates: { ...currentStates },
            queueState: [],
            message: 'DFS complete. No more nodes to visit.',
            codeLine: 13
        });
        return snapshots;
    }

    // --- UPDATED: Visualization Player Logic ---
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

        // NEW: Update Pseudo-code Highlight
        pseudocodeDisplay.querySelectorAll('p').forEach(p => p.classList.remove('highlight'));
        if (snapshot.codeLine !== undefined) {
            const lineId = `line-${snapshot.codeLine}`;
            const lineElement = document.getElementById(lineId);
            if (lineElement) {
                lineElement.classList.add('highlight');
            }
        }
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
    
    // --- Event Listeners ---
    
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
        
        displayPseudoCode(); // Update code
        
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
    
    // --- UPDATED: Initialization ---
    function initialize() {
        currentMode = localStorage.getItem('algoType') || 'bfs';
        numNodes = parseInt(localStorage.getItem('numNodes')) || 6;
        visualizerTitle.textContent = `${currentMode.toUpperCase()} Graph Traversal Visualizer`;
        animationSpeed = 2100 - parseInt(animationSpeedSlider.value);
        
        displayPseudoCode(); // Add code to panel
        
        generateRandomGraph(numNodes);
        populateStartVertexList();
        const defaultNodeId = graph.nodes.length > 0 ? graph.nodes[0].id : '';
        startVertexInput.value = defaultNodeId;
        runAlgorithmFromStart();
    }

    initialize();

});