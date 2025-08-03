// KVLCC2 Ship-Wave Interaction Simulator
// Advanced Marine Hydrodynamics Simulation

let scene, camera, renderer;
let ship, water, waves = [];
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
    camera.position.set(500, 300, 800);
    camera.lookAt(0, 0, 0);
    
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
    
    // Generate hull shape
    const sections = 40;
    const frames = 20;
    
    for (let i = 0; i <= sections; i++) {
        const x = (i / sections - 0.5) * shipDimensions.length;
        const sectionRatio = i / sections;
        
        // KVLCC2 section shape
        const beamAtSection = shipDimensions.beam * getBeamFunction(sectionRatio);
        const draftAtSection = shipDimensions.draft * getDraftFunction(sectionRatio);
        
        for (let j = 0; j <= frames; j++) {
            const angle = (j / frames) * Math.PI;
            const y = Math.cos(angle) * beamAtSection / 2;
            const z = -Math.sin(angle) * draftAtSection + 10;
            
            vertices.push(x, y, z);
            
            // Calculate normals
            const nx = 0.1;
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

// KVLCC2 beam distribution function
function getBeamFunction(x) {
    // Simplified KVLCC2 beam distribution
    if (x < 0.05) return 0.3 + 14 * x;
    if (x < 0.95) return 1.0;
    return 1.0 - 20 * (x - 0.95);
}

// KVLCC2 draft distribution function
function getDraftFunction(x) {
    // Simplified KVLCC2 draft distribution
    if (x < 0.05) return 0.5 + 10 * x;
    if (x < 0.95) return 1.0;
    return 0.9 - 2 * (x - 0.95);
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
                camera.position.set(0, 50, 800);
                break;
            case 'top':
                camera.position.set(0, 800, 0);
                break;
            case 'front':
                camera.position.set(800, 50, 0);
                break;
            default:
                camera.position.set(500, 300, 800);
        }
        camera.lookAt(0, 0, 0);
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
    }
    
    // Update FPS
    if (currentTime % 1000 < 16) {
        document.getElementById('stats').textContent = `FPS: ${Math.round(1 / deltaTime)}`;
    }
    
    renderer.render(scene, camera);
}

// Handle window resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Initialize on load
window.addEventListener('load', init);