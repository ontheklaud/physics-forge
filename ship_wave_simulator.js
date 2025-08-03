// KVLCC2 Ship-Wave Interaction Simulator
// Advanced Marine Hydrodynamics Simulation

let scene, camera, renderer;
let ship, water, waves = [];
let particles = [];

// Camera control variables
let mouseDown = false;
let mouseX = 0, mouseY = 0;
let cameraDistance = 400;
let cameraAngleX = 0, cameraAngleY = 0;
let cameraTarget = new THREE.Vector3(0, 0, 0);
let shipMotion = {
    surge: 0, sway: 0, heave: 0,
    roll: 0, pitch: 0, yaw: 0,
    surgeVel: 0, swayVel: 0, heaveVel: 0,
    rollVel: 0, pitchVel: 0, yawVel: 0
};

// KVLCC2 Ship dimensions (scaled)
const shipDimensions = {
    length: 320,  // Length overall (m)
    beam: 58,     // Beam (m)
    draft: 20.8,  // Draft (m)
    displacement: 312600, // Displacement (tonnes)
    blockCoeff: 0.81,
    waterplaneArea: 0,
    metacentricHeight: 7.5
};

// Wave parameters
let waveParams = {
    height: 2.0,
    period: 10.0,
    direction: 0,
    type: 'regular',
    time: 0
};

// Forces
let forces = {
    wave: { x: 0, y: 0, z: 0 },
    buoyancy: 0,
    drag: 0,
    restoring: { x: 0, y: 0, z: 0, roll: 0, pitch: 0, yaw: 0 }
};

// Visualization options
let showStress = true;
let showPressure = true;
let showStreamlines = false;
let showMotionPath = false;
let isPaused = false;

// Initialize the simulation
function init() {
    console.log('Initializing ship-wave simulator...');
    // Scene setup
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x001122, 100, 5000);
    
    // Camera setup
    camera = new THREE.PerspectiveCamera(
        60,
        window.innerWidth / window.innerHeight,
        1,
        10000
    );
    camera.position.set(200, 100, 300);
    camera.lookAt(0, 0, 0);
    
    // Simple camera controls
    setupCameraControls();
    
    // Renderer setup
    renderer = new THREE.WebGLRenderer({
        canvas: document.getElementById('canvas'),
        antialias: true,
        alpha: true
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    
    // Lighting
    const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
    scene.add(ambientLight);
    
    const sunLight = new THREE.DirectionalLight(0xffffff, 1);
    sunLight.position.set(200, 500, 200);
    sunLight.castShadow = true;
    sunLight.shadow.camera.near = 0.1;
    sunLight.shadow.camera.far = 2000;
    sunLight.shadow.camera.left = -1000;
    sunLight.shadow.camera.right = 1000;
    sunLight.shadow.camera.top = 1000;
    sunLight.shadow.camera.bottom = -1000;
    scene.add(sunLight);
    
    // Create KVLCC2 ship
    createKVLCC2Ship();
    
    // Create water particles
    createWaterParticles();
    
    // Create water surface
    createWaterSurface();
    
    // Setup controls
    setupControls();
    
    // Calculate initial ship properties
    calculateShipProperties();
    
    // Start animation
    animate();
}

// Create KVLCC2 ship hull
function createKVLCC2Ship() {
    const shipGroup = new THREE.Group();
    
    // Hull geometry - simplified KVLCC2 shape
    const hullGeometry = new THREE.BufferGeometry();
    const vertices = [];
    const normals = [];
    const uvs = [];
    
    // Generate more accurate KVLCC2 hull shape
    const sections = 60;
    const frames = 30;
    
    for (let i = 0; i <= sections; i++) {
        const x = (i / sections - 0.5) * shipDimensions.length;
        const sectionRatio = i / sections;
        
        // More accurate KVLCC2 section parameters
        const beamAtSection = shipDimensions.beam * getKVLCC2BeamFunction(sectionRatio);
        const draftAtSection = shipDimensions.draft * getKVLCC2DraftFunction(sectionRatio);
        
        for (let j = 0; j <= frames; j++) {
            const angle = (j / frames) * Math.PI;
            
            // KVLCC2 specific hull form
            let y, z;
            if (j < frames / 2) {
                // Bottom part - U-shaped
                const t = j / (frames / 2);
                const radius = beamAtSection / 2 * (0.8 + 0.2 * Math.cos(t * Math.PI));
                y = Math.cos(angle) * radius;
                z = -Math.sin(angle) * draftAtSection * (0.9 + 0.1 * Math.sin(t * Math.PI)) + 10;
            } else {
                // Upper part - more vertical sides
                const t = (j - frames / 2) / (frames / 2);
                y = Math.cos(angle) * beamAtSection / 2;
                z = -Math.sin(angle) * draftAtSection * (1.0 - 0.3 * t) + 10;
            }
            
            vertices.push(x, y, z);
            
            // More accurate normals
            const dx = getKVLCC2BeamFunction(Math.min(1, sectionRatio + 0.01)) - getKVLCC2BeamFunction(Math.max(0, sectionRatio - 0.01));
            const nx = -dx * 50;
            const ny = Math.cos(angle);
            const nz = Math.sin(angle);
            const len = Math.sqrt(nx*nx + ny*ny + nz*nz);
            normals.push(nx/len, ny/len, nz/len);
            
            uvs.push(i / sections, j / frames);
        }
    }
    
    // Create faces
    const indices = [];
    for (let i = 0; i < sections; i++) {
        for (let j = 0; j < frames; j++) {
            const a = i * (frames + 1) + j;
            const b = a + frames + 1;
            const c = a + 1;
            const d = b + 1;
            
            indices.push(a, b, c);
            indices.push(b, d, c);
        }
    }
    
    hullGeometry.setIndex(indices);
    hullGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    hullGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    hullGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    
    // Material with stress visualization
    const hullMaterial = new THREE.ShaderMaterial({
        uniforms: {
            time: { value: 0 },
            showStress: { value: 1.0 },
            showPressure: { value: 1.0 },
            waveHeight: { value: 2.0 },
            flowVelocity: { value: new THREE.Vector3(10, 0, 0) }
        },
        vertexShader: `
            varying vec3 vNormal;
            varying vec3 vPosition;
            varying vec2 vUv;
            varying float vStress;
            varying float vPressure;
            
            uniform float time;
            uniform vec3 flowVelocity;
            uniform float waveHeight;
            
            void main() {
                vNormal = normalize(normalMatrix * normal);
                vPosition = (modelMatrix * vec4(position, 1.0)).xyz;
                vUv = uv;
                
                // Calculate wall shear stress
                float velocity = length(flowVelocity);
                float reynoldsNumber = velocity * 320.0 / 1.0e-6;
                float cf = 0.075 / pow(log10(reynoldsNumber) - 2.0, 2.0);
                vStress = 0.5 * 1025.0 * velocity * velocity * cf;
                
                // Modify stress based on position
                vStress *= (1.0 + 0.5 * sin(position.x * 0.02));
                vStress *= (1.0 + 0.3 * abs(vNormal.z));
                
                // Calculate pressure
                vPressure = 1025.0 * 9.81 * (waveHeight - vPosition.z);
                vPressure += 0.5 * 1025.0 * velocity * velocity * (1.0 - dot(vNormal, normalize(flowVelocity)));
                
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            varying vec3 vNormal;
            varying vec3 vPosition;
            varying vec2 vUv;
            varying float vStress;
            varying float vPressure;
            
            uniform float showStress;
            uniform float showPressure;
            
            vec3 stressToColor(float stress) {
                float normalizedStress = clamp(stress / 100.0, 0.0, 1.0);
                vec3 color;
                
                if (normalizedStress < 0.25) {
                    color = mix(vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 1.0), normalizedStress * 4.0);
                } else if (normalizedStress < 0.5) {
                    color = mix(vec3(0.0, 1.0, 1.0), vec3(0.0, 1.0, 0.0), (normalizedStress - 0.25) * 4.0);
                } else if (normalizedStress < 0.75) {
                    color = mix(vec3(0.0, 1.0, 0.0), vec3(1.0, 1.0, 0.0), (normalizedStress - 0.5) * 4.0);
                } else {
                    color = mix(vec3(1.0, 1.0, 0.0), vec3(1.0, 0.0, 0.0), (normalizedStress - 0.75) * 4.0);
                }
                
                return color;
            }
            
            void main() {
                vec3 baseColor = vec3(0.7, 0.7, 0.7);
                vec3 finalColor = baseColor;
                
                if (showStress > 0.5) {
                    vec3 stressColor = stressToColor(vStress);
                    finalColor = mix(finalColor, stressColor, 0.7);
                }
                
                if (showPressure > 0.5) {
                    float pressureIntensity = clamp(vPressure / 50000.0, 0.0, 1.0);
                    vec3 pressureColor = vec3(1.0 - pressureIntensity, 0.0, pressureIntensity);
                    finalColor = mix(finalColor, pressureColor, 0.3);
                }
                
                // Lighting
                vec3 lightDir = normalize(vec3(1.0, 1.0, 0.5));
                float diff = max(dot(vNormal, lightDir), 0.0);
                finalColor *= (0.3 + 0.7 * diff);
                
                gl_FragColor = vec4(finalColor, 1.0);
            }
        `,
        side: THREE.DoubleSide
    });
    
    const hull = new THREE.Mesh(hullGeometry, hullMaterial);
    hull.castShadow = true;
    hull.receiveShadow = true;
    shipGroup.add(hull);
    
    // Add superstructure
    const bridgeGeometry = new THREE.BoxGeometry(40, 30, 40);
    const bridgeMaterial = new THREE.MeshPhongMaterial({ color: 0xffffff });
    const bridge = new THREE.Mesh(bridgeGeometry, bridgeMaterial);
    bridge.position.set(-100, 30, 30);
    bridge.castShadow = true;
    shipGroup.add(bridge);
    
    ship = shipGroup;
    scene.add(ship);
}

// Accurate KVLCC2 beam distribution function
function getKVLCC2BeamFunction(x) {
    // Based on actual KVLCC2 hull lines
    if (x < 0.05) {
        // Bow section - sharp entry
        return 0.1 + 18 * x;
    } else if (x < 0.15) {
        // Forward shoulder
        return 0.9 + (x - 0.05) * 1.0;
    } else if (x < 0.85) {
        // Parallel middle body
        return 1.0;
    } else if (x < 0.95) {
        // Stern shoulder
        return 1.0 - 2.0 * (x - 0.85);
    } else {
        // Stern - gradual taper
        return 0.8 - 16 * (x - 0.95);
    }
}

// Accurate KVLCC2 draft distribution function
function getKVLCC2DraftFunction(x) {
    // Based on actual KVLCC2 hull lines
    if (x < 0.05) {
        // Bow - rising keel
        return 0.6 + 8 * x;
    } else if (x < 0.1) {
        // Bow transition
        return 1.0;
    } else if (x < 0.9) {
        // Parallel middle body
        return 1.0;
    } else {
        // Stern - slightly rising
        return 1.0 + 0.5 * (x - 0.9);
    }
}

// Create water surface
function createWaterSurface() {
    const waterGeometry = new THREE.PlaneGeometry(5000, 5000, 128, 128);
    
    const waterMaterial = new THREE.ShaderMaterial({
        uniforms: {
            time: { value: 0 },
            waveHeight: { value: 2.0 },
            waveLength: { value: 100.0 },
            waveDirection: { value: new THREE.Vector2(1, 0) }
        },
        vertexShader: `
            varying vec3 vPosition;
            varying vec3 vNormal;
            
            uniform float time;
            uniform float waveHeight;
            uniform float waveLength;
            uniform vec2 waveDirection;
            
            void main() {
                vPosition = position;
                
                // Linear wave theory
                float k = 2.0 * 3.14159 / waveLength;
                float omega = sqrt(9.81 * k);
                float phase = k * dot(position.xy, waveDirection) - omega * time;
                
                vPosition.z = waveHeight * 0.5 * sin(phase);
                
                // Calculate normal
                vec3 tangentX = vec3(1.0, 0.0, waveHeight * 0.5 * k * waveDirection.x * cos(phase));
                vec3 tangentY = vec3(0.0, 1.0, waveHeight * 0.5 * k * waveDirection.y * cos(phase));
                vNormal = normalize(cross(tangentX, tangentY));
                
                gl_Position = projectionMatrix * modelViewMatrix * vec4(vPosition, 1.0);
            }
        `,
        fragmentShader: `
            varying vec3 vPosition;
            varying vec3 vNormal;
            
            void main() {
                vec3 oceanColor = vec3(0.0, 0.3, 0.5);
                vec3 foamColor = vec3(1.0, 1.0, 1.0);
                
                float fresnel = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.0);
                vec3 color = mix(oceanColor, foamColor, fresnel * 0.5);
                
                gl_FragColor = vec4(color, 0.9);
            }
        `,
        transparent: true,
        side: THREE.DoubleSide
    });
    
    water = new THREE.Mesh(waterGeometry, waterMaterial);
    water.rotation.x = -Math.PI / 2;
    scene.add(water);
}

// Create water particles around ship
function createWaterParticles() {
    const particleCount = 2000;
    const particleGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);
    
    for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        // Distribute particles around ship
        positions[i3] = (Math.random() - 0.5) * 1000;
        positions[i3 + 1] = (Math.random() - 0.5) * 500;
        positions[i3 + 2] = Math.random() * 50 - 10;
        
        // Initial velocities
        velocities[i3] = 0;
        velocities[i3 + 1] = 0;
        velocities[i3 + 2] = 0;
        
        particles.push({
            x: positions[i3],
            y: positions[i3 + 1],
            z: positions[i3 + 2],
            vx: velocities[i3],
            vy: velocities[i3 + 1],
            vz: velocities[i3 + 2],
            life: 1.0
        });
    }
    
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    
    const particleMaterial = new THREE.PointsMaterial({
        color: 0x88ccff,
        size: 2,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending
    });
    
    const particleSystem = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particleSystem);
    
    return particleSystem;
}

// Setup camera controls
function setupCameraControls() {
    const canvas = document.getElementById('canvas');
    
    canvas.addEventListener('mousedown', (event) => {
        mouseDown = true;
        mouseX = event.clientX;
        mouseY = event.clientY;
    });
    
    canvas.addEventListener('mouseup', () => {
        mouseDown = false;
    });
    
    canvas.addEventListener('mousemove', (event) => {
        if (!mouseDown) return;
        
        const deltaX = event.clientX - mouseX;
        const deltaY = event.clientY - mouseY;
        
        cameraAngleY -= deltaX * 0.01;
        cameraAngleX -= deltaY * 0.01;
        
        // Limit vertical rotation
        cameraAngleX = Math.max(-Math.PI/2, Math.min(Math.PI/2, cameraAngleX));
        
        updateCameraPosition();
        
        mouseX = event.clientX;
        mouseY = event.clientY;
    });
    
    canvas.addEventListener('wheel', (event) => {
        event.preventDefault();
        cameraDistance += event.deltaY * 0.5;
        cameraDistance = Math.max(20, Math.min(2000, cameraDistance));
        updateCameraPosition();
    });
}

// Update camera position based on angles
function updateCameraPosition() {
    const x = cameraDistance * Math.cos(cameraAngleX) * Math.sin(cameraAngleY);
    const y = cameraDistance * Math.sin(cameraAngleX);
    const z = cameraDistance * Math.cos(cameraAngleX) * Math.cos(cameraAngleY);
    
    camera.position.set(x, y, z);
    camera.lookAt(cameraTarget);
}

// Calculate ship hydrostatic properties
function calculateShipProperties() {
    // Waterplane area calculation
    shipDimensions.waterplaneArea = shipDimensions.length * shipDimensions.beam * 0.85;
    
    // Mass properties
    const mass = shipDimensions.displacement * 1000; // Convert to kg
    
    // Moments of inertia (simplified)
    const Ixx = mass * Math.pow(shipDimensions.beam, 2) / 12;
    const Iyy = mass * Math.pow(shipDimensions.length, 2) / 12;
    const Izz = (Ixx + Iyy) / 2;
    
    return { mass, Ixx, Iyy, Izz };
}

// Calculate hydrodynamic forces
function calculateForces(time) {
    const { mass } = calculateShipProperties();
    
    // Wave excitation forces (Froude-Krylov + Diffraction)
    const waveNumber = 2 * Math.PI / (waveParams.period * waveParams.period * 9.81 / (2 * Math.PI));
    const waveFreq = 2 * Math.PI / waveParams.period;
    const encounterFreq = waveFreq + waveNumber * (parseFloat(document.getElementById('shipSpeed').value) * 0.514);
    
    // Heave force
    forces.wave.z = mass * 9.81 * waveParams.height * 0.5 * Math.sin(encounterFreq * time);
    
    // Pitch moment
    forces.wave.y = forces.wave.z * shipDimensions.length * 0.1;
    
    // Roll moment (if waves from side)
    const waveAngle = waveParams.direction * Math.PI / 180;
    forces.wave.x = forces.wave.z * Math.sin(waveAngle) * shipDimensions.beam * 0.1;
    
    // Buoyancy (hydrostatic restoring)
    const submergedVolume = shipDimensions.displacement / 1.025; // m³
    forces.buoyancy = 1025 * 9.81 * submergedVolume;
    
    // Restoring forces/moments
    forces.restoring.z = -1025 * 9.81 * shipDimensions.waterplaneArea * shipMotion.heave;
    forces.restoring.roll = -mass * 9.81 * shipDimensions.metacentricHeight * shipMotion.roll;
    forces.restoring.pitch = -mass * 9.81 * shipDimensions.metacentricHeight * shipDimensions.length / shipDimensions.beam * shipMotion.pitch;
    
    // Damping
    const dampingCoeff = 0.05;
    forces.drag = dampingCoeff * Math.pow(shipMotion.surgeVel, 2);
}

// Update ship motion (6DOF)
function updateShipMotion(deltaTime) {
    if (isPaused) return;
    
    const { mass, Ixx, Iyy } = calculateShipProperties();
    
    // Heave motion
    const heaveAccel = (forces.wave.z + forces.restoring.z - mass * 9.81 + forces.buoyancy) / mass;
    shipMotion.heaveVel += heaveAccel * deltaTime;
    shipMotion.heaveVel *= 0.98; // Damping
    shipMotion.heave += shipMotion.heaveVel * deltaTime;
    
    // Roll motion
    const rollAccel = (forces.wave.x + forces.restoring.roll) / Ixx;
    shipMotion.rollVel += rollAccel * deltaTime;
    shipMotion.rollVel *= 0.95; // Damping
    shipMotion.roll += shipMotion.rollVel * deltaTime;
    
    // Pitch motion
    const pitchAccel = (forces.wave.y + forces.restoring.pitch) / Iyy;
    shipMotion.pitchVel += pitchAccel * deltaTime;
    shipMotion.pitchVel *= 0.95; // Damping
    shipMotion.pitch += shipMotion.pitchVel * deltaTime;
    
    // Apply motion to ship
    if (ship) {
        ship.position.z = shipMotion.heave;
        ship.rotation.x = shipMotion.roll;
        ship.rotation.y = shipMotion.pitch;
    }
    
    // Update display
    updateMotionDisplay();
}

// Update motion display
function updateMotionDisplay() {
    document.getElementById('surge').textContent = shipMotion.surge.toFixed(1);
    document.getElementById('sway').textContent = shipMotion.sway.toFixed(1);
    document.getElementById('heave').textContent = shipMotion.heave.toFixed(1);
    document.getElementById('roll').textContent = (shipMotion.roll * 180 / Math.PI).toFixed(1);
    document.getElementById('pitch').textContent = (shipMotion.pitch * 180 / Math.PI).toFixed(1);
    document.getElementById('yaw').textContent = (shipMotion.yaw * 180 / Math.PI).toFixed(1);
    
    document.getElementById('waveForce').textContent = (forces.wave.z / 1000).toFixed(1);
    document.getElementById('buoyancy').textContent = (forces.buoyancy / 1000).toFixed(1);
    document.getElementById('drag').textContent = (forces.drag / 1000).toFixed(1);
}

// Setup controls
function setupControls() {
    // Wave controls
    document.getElementById('waveHeight').addEventListener('input', (e) => {
        waveParams.height = parseFloat(e.target.value);
        document.getElementById('waveHeightValue').textContent = waveParams.height.toFixed(1);
        if (water) water.material.uniforms.waveHeight.value = waveParams.height;
    });
    
    document.getElementById('wavePeriod').addEventListener('input', (e) => {
        waveParams.period = parseFloat(e.target.value);
        document.getElementById('wavePeriodValue').textContent = waveParams.period.toFixed(1);
        if (water) water.material.uniforms.waveLength.value = 9.81 * waveParams.period * waveParams.period / (2 * Math.PI);
    });
    
    document.getElementById('waveDirection').addEventListener('input', (e) => {
        waveParams.direction = parseFloat(e.target.value);
        document.getElementById('waveDirectionValue').textContent = waveParams.direction;
        const rad = waveParams.direction * Math.PI / 180;
        if (water) water.material.uniforms.waveDirection.value = new THREE.Vector2(Math.cos(rad), Math.sin(rad));
    });
    
    document.getElementById('waveType').addEventListener('change', (e) => {
        waveParams.type = e.target.value;
    });
    
    // Ship controls
    document.getElementById('shipSpeed').addEventListener('input', (e) => {
        document.getElementById('shipSpeedValue').textContent = parseFloat(e.target.value).toFixed(1);
    });
    
    // Visualization controls
    document.getElementById('showStress').addEventListener('change', (e) => {
        showStress = e.target.checked;
        if (ship) ship.children[0].material.uniforms.showStress.value = showStress ? 1.0 : 0.0;
    });
    
    document.getElementById('showPressure').addEventListener('change', (e) => {
        showPressure = e.target.checked;
        if (ship) ship.children[0].material.uniforms.showPressure.value = showPressure ? 1.0 : 0.0;
    });
    
    // Buttons
    document.getElementById('resetSimulation').addEventListener('click', () => {
        shipMotion = {
            surge: 0, sway: 0, heave: 0,
            roll: 0, pitch: 0, yaw: 0,
            surgeVel: 0, swayVel: 0, heaveVel: 0,
            rollVel: 0, pitchVel: 0, yawVel: 0
        };
        waveParams.time = 0;
    });
    
    document.getElementById('pauseSimulation').addEventListener('click', (e) => {
        isPaused = !isPaused;
        e.target.textContent = isPaused ? '▶️ Play' : '⏸️ Pause';
    });
    
    // View mode
    document.getElementById('viewMode').addEventListener('change', (e) => {
        switch(e.target.value) {
            case 'side':
                cameraAngleX = 0;
                cameraAngleY = Math.PI / 2;
                cameraDistance = 400;
                break;
            case 'top':
                cameraAngleX = Math.PI / 2;
                cameraAngleY = 0;
                cameraDistance = 500;
                break;
            case 'front':
                cameraAngleX = 0;
                cameraAngleY = 0;
                cameraDistance = 400;
                break;
            default:
                cameraAngleX = 0.2;
                cameraAngleY = 0.5;
                cameraDistance = 400;
        }
        updateCameraPosition();
    });
}

// Animation loop
let lastTime = 0;
function animate(currentTime) {
    requestAnimationFrame(animate);
    
    const deltaTime = (currentTime - lastTime) / 1000;
    lastTime = currentTime;
    
    if (!isPaused && deltaTime < 0.1) {
        waveParams.time += deltaTime;
        
        // Update water
        if (water) {
            water.material.uniforms.time.value = waveParams.time;
        }
        
        // Update ship
        if (ship) {
            ship.children[0].material.uniforms.time.value = waveParams.time;
            ship.children[0].material.uniforms.waveHeight.value = waveParams.height;
            
            // Calculate and apply forces
            calculateForces(waveParams.time);
            updateShipMotion(deltaTime);
        }
        
        // Update water particles
        updateWaterParticles(deltaTime);
    }
    
    // Update FPS
    if (currentTime % 1000 < 16) {
        document.getElementById('stats').textContent = `FPS: ${Math.round(1 / deltaTime)}`;
    }
    
    renderer.render(scene, camera);
}

// Update water particles with wave interaction
function updateWaterParticles(deltaTime) {
    if (!particles.length) return;
    
    const particleSystem = scene.children.find(child => child.isPoints);
    if (!particleSystem) return;
    
    const positions = particleSystem.geometry.attributes.position.array;
    
    for (let i = 0; i < particles.length; i++) {
        const particle = particles[i];
        const i3 = i * 3;
        
        // Wave influence on particles
        const waveNumber = 2 * Math.PI / (waveParams.period * waveParams.period * 9.81 / (2 * Math.PI));
        const waveFreq = 2 * Math.PI / waveParams.period;
        const wavePhase = waveNumber * particle.x - waveFreq * waveParams.time;
        
        // Particle motion from waves
        const waveHeight = waveParams.height * 0.5 * Math.sin(wavePhase);
        const waveVelocityZ = waveParams.height * 0.5 * waveFreq * Math.cos(wavePhase);
        
        // Ship interaction - particles get disturbed near ship
        const distToShip = Math.sqrt(
            particle.x * particle.x + 
            particle.y * particle.y + 
            (particle.z - shipMotion.heave) * (particle.z - shipMotion.heave)
        );
        
        if (distToShip < 200) {
            // Ship wake effect
            const influence = 1.0 - distToShip / 200;
            particle.vx += influence * 10 * deltaTime;
            particle.vy += influence * (Math.random() - 0.5) * 5 * deltaTime;
            particle.vz += influence * 2 * deltaTime;
        }
        
        // Update particle velocity and position
        particle.vz += (waveVelocityZ - particle.vz) * 0.1;
        particle.z += particle.vz * deltaTime;
        particle.x += particle.vx * deltaTime;
        particle.y += particle.vy * deltaTime;
        
        // Apply damping
        particle.vx *= 0.98;
        particle.vy *= 0.98;
        particle.vz *= 0.95;
        
        // Reset particles that go too far
        if (Math.abs(particle.x) > 500 || Math.abs(particle.y) > 250) {
            particle.x = (Math.random() - 0.5) * 400;
            particle.y = (Math.random() - 0.5) * 200;
            particle.z = Math.random() * 20 - 5;
            particle.vx = particle.vy = particle.vz = 0;
        }
        
        // Update buffer
        positions[i3] = particle.x;
        positions[i3 + 1] = particle.y;
        positions[i3 + 2] = particle.z + waveHeight;
    }
    
    particleSystem.geometry.attributes.position.needsUpdate = true;
}

// Handle window resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Initialize on load
window.addEventListener('load', init);