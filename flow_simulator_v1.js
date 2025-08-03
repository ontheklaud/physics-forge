import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// 전역 변수
let scene, camera, renderer, controls;
let currentObject, windTunnel;
let particles = [], streamlines = [], vectorArrows = [];
let particleSystem, streamlineSystem;
let animationId;
let isPaused = false;

// 고급 설정값
const config = {
    windSpeed: 25,
    reynoldsNumber: 2000,
    turbulenceIntensity: 0.05,
    particleCount: 5000,
    particleLife: 100,
    particleSize: 1.2,
    particleShape: 'circle',
    trailLength: 25,
    timeStep: 0.012,
    colorIntensity: 1.0,
    surfaceRoughness: 0.1,
    tunnelSize: { width: 60, height: 25, depth: 25 },
    objectScale: 1.0,
    objectRotation: 0,
    visualMode: 'streamlines',
    colorMode: 'velocity',
    backgroundColor: '#001122'
};

// 확장된 객체 정의
const objectTypes = {
    ahmed: { width: 6, height: 3, length: 5, dragCoeff: 0.25 },
    cylinder: { radius: 2, height: 8, dragCoeff: 1.2 },
    sphere: { radius: 3, dragCoeff: 0.47 },
    airfoil: { width: 8, height: 0.8, length: 2, dragCoeff: 0.05 },
    car: { width: 4, height: 2, length: 8, dragCoeff: 0.35 },
    building: { width: 6, height: 12, length: 6, dragCoeff: 2.1 },
    wing: { width: 12, height: 0.6, length: 3, dragCoeff: 0.03 }
};

// 파티클 셰이프 정의
const particleShapes = {
    circle: '●',
    square: '■',
    triangle: '▲',
    diamond: '♦',
    star: '★',
    cross: '✚'
};

function init() {
    console.log('🚀 Ultimate Flow Simulator 초기화 시작...');

    // Scene 생성
    scene = new THREE.Scene();
    updateBackgroundColor();
    scene.fog = new THREE.Fog(new THREE.Color(config.backgroundColor), 40, 120);

    // Camera 생성
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(35, 15, 35);

    // Renderer 생성
    renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true // 스크린샷용
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.body.appendChild(renderer.domElement);

    // Controls 생성
    controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 150;
    controls.minDistance = 3;

    // 조명 설정
    setupLighting();

    // 풍동 생성
    createWindTunnel();

    // 초기 객체 생성
    createObject('ahmed');

    // 파티클 시스템 초기화
    initializeParticleSystem();
    initializeStreamlineSystem();
    initializeVectorField();

    // 이벤트 리스너
    setupEventListeners();

    console.log('✅ 초기화 완료, 고급 물리 시뮬레이션 시작');
    animate();
}

function updateBackgroundColor() {
    scene.background = new THREE.Color(config.backgroundColor);
    if (scene.fog) {
        scene.fog.color = new THREE.Color(config.backgroundColor);
    }
}

function setupLighting() {
    // 주변광
    const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
    scene.add(ambientLight);

    // 주 방향광
    const mainLight = new THREE.DirectionalLight(0xffffff, 1.5);
    mainLight.position.set(-20, 30, 20);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 4096;
    mainLight.shadow.mapSize.height = 4096;
    mainLight.shadow.camera.near = 0.5;
    mainLight.shadow.camera.far = 100;
    scene.add(mainLight);

    // 보조 방향광들
    const fillLight1 = new THREE.DirectionalLight(0x6688aa, 0.4);
    fillLight1.position.set(20, 15, -20);
    scene.add(fillLight1);

    const fillLight2 = new THREE.DirectionalLight(0xaa8866, 0.3);
    fillLight2.position.set(-10, 10, 30);
    scene.add(fillLight2);

    // 포인트 라이트 (객체 강조)
    const pointLight1 = new THREE.PointLight(0xff6666, 1.0, 40);
    pointLight1.position.set(0, 10, 0);
    scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(0x66ffaa, 0.6, 30);
    pointLight2.position.set(15, 5, 15);
    scene.add(pointLight2);
}

function createWindTunnel() {
    // 기존 풍동 제거
    if (windTunnel) scene.remove(windTunnel);

    const group = new THREE.Group();

    // 풍동 경계
    const tunnelGeometry = new THREE.BoxGeometry(
        config.tunnelSize.width,
        config.tunnelSize.height,
        config.tunnelSize.depth
    );

    const tunnelMaterial = new THREE.MeshBasicMaterial({
        color: 0x333333,
        wireframe: true,
        transparent: true,
        opacity: 0.1
    });

    const tunnel = new THREE.Mesh(tunnelGeometry, tunnelMaterial);
    group.add(tunnel);

    // 바닥 그리드
    const gridHelper = new THREE.GridHelper(
        config.tunnelSize.width,
        30,
        0x555555,
        0x222222
    );
    gridHelper.position.y = -config.tunnelSize.height/2;
    group.add(gridHelper);

    // 입구 표시 (녹색)
    const inletGeometry = new THREE.PlaneGeometry(config.tunnelSize.height-2, config.tunnelSize.depth-2);
    const inletMaterial = new THREE.MeshBasicMaterial({
        color: 0x00ff88,
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide
    });
    const inlet = new THREE.Mesh(inletGeometry, inletMaterial);
    inlet.position.set(-config.tunnelSize.width/2 + 0.1, 0, 0);
    inlet.rotation.y = Math.PI/2;
    group.add(inlet);

    // 출구 표시 (빨간색)
    const outletMaterial = new THREE.MeshBasicMaterial({
        color: 0xff4444,
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide
    });
    const outlet = new THREE.Mesh(inletGeometry, outletMaterial);
    outlet.position.set(config.tunnelSize.width/2 - 0.1, 0, 0);
    outlet.rotation.y = -Math.PI/2;
    group.add(outlet);

    // 측면 벽 표시
    const wallGeometry = new THREE.PlaneGeometry(config.tunnelSize.width-2, config.tunnelSize.height-2);
    const wallMaterial = new THREE.MeshBasicMaterial({
        color: 0x666666,
        transparent: true,
        opacity: 0.05,
        side: THREE.DoubleSide
    });

    const leftWall = new THREE.Mesh(wallGeometry, wallMaterial);
    leftWall.position.set(0, 0, -config.tunnelSize.depth/2 + 0.1);
    group.add(leftWall);

    const rightWall = new THREE.Mesh(wallGeometry, wallMaterial);
    rightWall.position.set(0, 0, config.tunnelSize.depth/2 - 0.1);
    group.add(rightWall);

    windTunnel = group;
    scene.add(windTunnel);
}

function createObject(type) {
    // 기존 객체 제거
    if (currentObject) {
        scene.remove(currentObject);
    }

    let geometry, material;
    const objectData = objectTypes[type];

    // 기본 머티리얼
    const baseMaterial = new THREE.MeshPhongMaterial({
        transparent: true,
        opacity: 0.92,
        shininess: 30,
        specular: 0x444444
    });

    switch(type) {
        case 'ahmed':
            geometry = new THREE.BoxGeometry(objectData.length, objectData.height, objectData.width);
            material = baseMaterial.clone();
            material.color = new THREE.Color(0x666666);
            currentObject = new THREE.Mesh(geometry, material);

            // Ahmed Body 특징적인 후면 경사
            const rampGeometry = new THREE.ConeGeometry(1.8, 2.5, 6);
            const rampMaterial = baseMaterial.clone();
            rampMaterial.color = new THREE.Color(0x888888);
            const ramp = new THREE.Mesh(rampGeometry, rampMaterial);
            ramp.position.set(objectData.length/2 + 1.2, objectData.height/2, 0);
            ramp.rotation.z = -Math.PI/4;
            currentObject.add(ramp);
            break;

        case 'cylinder':
            geometry = new THREE.CylinderGeometry(objectData.radius, objectData.radius, objectData.height, 32);
            material = baseMaterial.clone();
            material.color = new THREE.Color(0x4466aa);
            currentObject = new THREE.Mesh(geometry, material);
            currentObject.rotation.z = Math.PI/2;
            break;

        case 'sphere':
            geometry = new THREE.SphereGeometry(objectData.radius, 32, 16);
            material = baseMaterial.clone();
            material.color = new THREE.Color(0xaa4466);
            currentObject = new THREE.Mesh(geometry, material);
            break;

        case 'airfoil':
            // 더 정교한 에어포일 형상
            const airfoilShape = new THREE.Shape();
            const width = objectData.width;
            const height = objectData.height;

            // NACA 에어포일 근사
            airfoilShape.moveTo(-width/2, 0);
            airfoilShape.quadraticCurveTo(-width/4, height, 0, height*0.6);
            airfoilShape.quadraticCurveTo(width/4, height*0.3, width/2, 0);
            airfoilShape.quadraticCurveTo(width/4, -height*0.2, 0, -height*0.1);
            airfoilShape.quadraticCurveTo(-width/4, -height*0.05, -width/2, 0);

            const extrudeSettings = { depth: objectData.length, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1 };
            geometry = new THREE.ExtrudeGeometry(airfoilShape, extrudeSettings);
            material = baseMaterial.clone();
            material.color = new THREE.Color(0x66aa44);
            currentObject = new THREE.Mesh(geometry, material);
            currentObject.position.z = -objectData.length/2;
            break;

        case 'car':
            const carGroup = new THREE.Group();

            // 메인 바디
            geometry = new THREE.BoxGeometry(objectData.length, objectData.height, objectData.width);
            material = baseMaterial.clone();
            material.color = new THREE.Color(0xaa6644);
            const mainBody = new THREE.Mesh(geometry, material);
            carGroup.add(mainBody);

            // 캐빈
            const cabinGeometry = new THREE.BoxGeometry(objectData.length*0.6, objectData.height*0.8, objectData.width*0.9);
            const cabinMaterial = baseMaterial.clone();
            cabinMaterial.color = new THREE.Color(0x888844);
            const cabin = new THREE.Mesh(cabinGeometry, cabinMaterial);
            cabin.position.set(-objectData.length*0.1, objectData.height*0.6, 0);
            carGroup.add(cabin);

            // 바퀴들
            const wheelGeometry = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16);
            const wheelMaterial = baseMaterial.clone();
            wheelMaterial.color = new THREE.Color(0x333333);

            const positions = [
                [-objectData.length*0.3, -objectData.height*0.7, objectData.width*0.6],
                [objectData.length*0.3, -objectData.height*0.7, objectData.width*0.6],
                [-objectData.length*0.3, -objectData.height*0.7, -objectData.width*0.6],
                [objectData.length*0.3, -objectData.height*0.7, -objectData.width*0.6]
            ];

            positions.forEach(pos => {
                const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
                wheel.position.set(pos[0], pos[1], pos[2]);
                wheel.rotation.x = Math.PI/2;
                carGroup.add(wheel);
            });

            currentObject = carGroup;
            break;

        case 'building':
            geometry = new THREE.BoxGeometry(objectData.width, objectData.height, objectData.length);
            material = baseMaterial.clone();
            material.color = new THREE.Color(0x666699);
            currentObject = new THREE.Mesh(geometry, material);

            // 건물 디테일
            const windowGeometry = new THREE.BoxGeometry(0.8, 1.2, 0.1);
            const windowMaterial = new THREE.MeshBasicMaterial({ color: 0x88ccff, transparent: true, opacity: 0.7 });

            for (let i = 0; i < 6; i++) {
                for (let j = 0; j < 4; j++) {
                    const window1 = new THREE.Mesh(windowGeometry, windowMaterial);
                    window1.position.set(objectData.width/2 + 0.05, -objectData.height/2 + 1 + j*2.5, -objectData.length/2 + 1 + i*1);
                    currentObject.add(window1);
                }
            }
            break;

        case 'wing':
            // 날개 형상
            const wingShape = new THREE.Shape();
            const wingWidth = objectData.width;
            const wingHeight = objectData.height;

            wingShape.moveTo(-wingWidth/2, 0);
            wingShape.quadraticCurveTo(-wingWidth/3, wingHeight, 0, wingHeight*0.8);
            wingShape.quadraticCurveTo(wingWidth/3, wingHeight*0.5, wingWidth/2, 0);
            wingShape.quadraticCurveTo(wingWidth/3, -wingHeight*0.15, 0, -wingHeight*0.1);
            wingShape.quadraticCurveTo(-wingWidth/3, -wingHeight*0.05, -wingWidth/2, 0);

            const wingExtrudeSettings = {
                depth: objectData.length,
                bevelEnabled: true,
                bevelSize: 0.05,
                bevelThickness: 0.05,
                bevelSegments: 3
            };
            geometry = new THREE.ExtrudeGeometry(wingShape, wingExtrudeSettings);
            material = baseMaterial.clone();
            material.color = new THREE.Color(0x44aa88);
            currentObject = new THREE.Mesh(geometry, material);
            currentObject.position.z = -objectData.length/2;
            break;
    }

    currentObject.position.set(0, 0, 0);
    currentObject.castShadow = true;
    currentObject.receiveShadow = true;
    updateObjectTransform();
    scene.add(currentObject);

    console.log(`🎯 ${type} 객체 생성 완료 (항력계수: ${objectData.dragCoeff})`);
}

function updateObjectTransform() {
    if (currentObject) {
        currentObject.scale.setScalar(config.objectScale);
        currentObject.rotation.y = (config.objectRotation * Math.PI) / 180;
    }
}

// 개선된 물리 기반 벡터 계산
function calculateVectorAtPosition(x, y, z) {
    let vx = config.windSpeed;
    let vy = 0;
    let vz = 0;

    if (!currentObject) return { x: vx, y: vy, z: vz };

    const dx = x;
    const dy = y;
    const dz = z;
    const distance = Math.sqrt(dx*dx + dy*dy + dz*dz);

    // 현재 객체 정보
    const objectType = document.getElementById('objectType').value;
    const objectData = objectTypes[objectType];
    const scale = config.objectScale;
    const dragCoeff = objectData.dragCoeff;

    // 레이놀즈 수 효과
    const Re = config.reynoldsNumber;
    const viscosityFactor = Math.min(1000 / Re, 1);

    // 충돌 검사
    let insideObject = false;
    let characteristicLength = 1;

    switch(objectType) {
        case 'ahmed':
        case 'car':
        case 'building':
            characteristicLength = objectData.length * scale;
            insideObject = Math.abs(dx) < (objectData.length * scale)/2 &&
                          Math.abs(dy) < (objectData.height * scale)/2 &&
                          Math.abs(dz) < (objectData.width * scale)/2;
            break;
        case 'cylinder':
            characteristicLength = objectData.radius * 2 * scale;
            const radialDist = Math.sqrt(dy*dy + dz*dz);
            insideObject = radialDist < (objectData.radius * scale) &&
                          Math.abs(dx) < (objectData.height * scale)/2;
            break;
        case 'sphere':
            characteristicLength = objectData.radius * 2 * scale;
            insideObject = distance < (objectData.radius * scale);
            break;
        case 'airfoil':
        case 'wing':
            characteristicLength = objectData.width * scale;
            insideObject = Math.abs(dx) < (objectData.width * scale)/2 &&
                          Math.abs(dy) < (objectData.height * scale) &&
                          Math.abs(dz) < (objectData.length * scale)/2;
            break;
    }

    if (insideObject) {
        return { x: 0, y: 0, z: 0 };
    }

    // 물체 주변 유동 효과 (개선된 물리 모델)
    const influenceRadius = Math.max(15 * scale, characteristicLength * 3);

    if (distance < influenceRadius) {
        const normalizedDistance = distance / influenceRadius;
        const influence = Math.exp(-normalizedDistance * 2);

        // 베르누이 효과와 압력 그라디언트
        const pressureGradient = influence * dragCoeff;

        // 물체 앞쪽 - 정체점 효과 (베르누이 방정식)
        if (dx < 0) {
            const stagnationEffect = influence * (1 + pressureGradient);
            vx *= (1 - stagnationEffect * 0.9);

            // 압력 증가로 인한 방향 전환
            const deflectionStrength = stagnationEffect * config.windSpeed * 0.4;
            vy += Math.sign(dy) * deflectionStrength * Math.abs(dy) / distance;
            vz += Math.sign(dz) * deflectionStrength * Math.abs(dz) / distance;
        }

        // 물체 뒤쪽 - 후류 및 와류 효과
        if (dx > 0) {
            const wakeStrength = 0.1 + 0.9 * (1 - influence);
            vx *= wakeStrength;

            // 객체별 특별한 후류 패턴 (레이놀즈 수 의존)
            const time = performance.now() * 0.001;
            const turbulentIntensity = config.turbulenceIntensity * (1 + 2000/Re);

            switch(objectType) {
                case 'cylinder':
                    // 카르만 와류 (Karman vortex street)
                    const strouhalNumber = 0.2; // 실린더의 스트루할 수
                    const vortexFreq = strouhalNumber * config.windSpeed / characteristicLength;
                    const vortexPhase = time * vortexFreq * 2 * Math.PI;

                    const vortexStrength = influence * Math.sin(vortexPhase + dz * 0.5) * turbulentIntensity;
                    vy += vortexStrength * config.windSpeed * 0.8;
                    vz += Math.cos(vortexPhase + dy * 0.3) * influence * config.windSpeed * 0.6;
                    break;

                case 'sphere':
                    // 구형 후류의 난류
                    const sphereWake = Math.sin(dx * 0.4 + time * 2) * influence;
                    vy += sphereWake * config.windSpeed * 0.5 * turbulentIntensity;
                    vz += Math.cos(dy * 0.3 + time * 1.5) * influence * config.windSpeed * 0.4;
                    break;

                case 'airfoil':
                case 'wing':
                    // 에어포일의 양력 효과 (Kutta-Joukowski theorem)
                    const liftCoeff = 0.8 * Math.sin(config.objectRotation * Math.PI / 180);
                    const liftForce = influence * config.windSpeed * liftCoeff;
                    vy += liftForce * 0.7;

                    // 날개 끝 와류
                    if (Math.abs(dz) > objectData.length * scale * 0.3) {
                        const tipVortex = Math.sign(dz) * influence * config.windSpeed * 0.3;
                        vy += tipVortex * Math.cos(dx * 0.2 + time);
                        vz -= tipVortex * 0.5;
                    }
                    break;

                case 'building':
                    // 건물 주변의 복잡한 와류
                    const buildingWake = influence * turbulentIntensity;
                    vy += Math.sin(dx * 0.2 + time * 0.5) * buildingWake * config.windSpeed * 0.6;
                    vz += Math.cos(dy * 0.15 + time * 0.3) * buildingWake * config.windSpeed * 0.5;

                    // 빌딩 후류의 다운워시
                    if (dy > objectData.height * scale * 0.3) {
                        vy -= influence * config.windSpeed * 0.2;
                    }
                    break;

                default:
                    // 일반적인 후류 패턴
                    vy += Math.sin(dx * 0.4 + time) * influence * config.windSpeed * 0.4 * turbulentIntensity;
                    vz += Math.cos(dy * 0.3 + time * 0.7) * influence * config.windSpeed * 0.3;
            }
        }

        // 물체 측면 - 가속 효과 (베르누이 원리)
        const sideDistance = Math.sqrt(dy*dy + dz*dz);
        if (sideDistance > 0 && (Math.abs(dy) > Math.abs(dx) * 0.3 || Math.abs(dz) > Math.abs(dx) * 0.3)) {
            const accelerationFactor = 1 + influence * 0.6 * (1 + dragCoeff * 0.2);
            vx *= accelerationFactor;
        }
    }

    // 경계층 효과 (표면 거칠기 고려)
    const wallDistance = Math.abs(y + config.tunnelSize.height/2);
    const boundaryLayerThickness = 2 * (1 + config.surfaceRoughness * 5);
    if (wallDistance < boundaryLayerThickness) {
        const boundaryLayerEffect = Math.pow(wallDistance / boundaryLayerThickness, 1/7); // 1/7 법칙
        vx *= (0.3 + 0.7 * boundaryLayerEffect);
    }

    // 압축성 효과 (고속 유동에서)
    const machNumber = config.windSpeed / 343; // 음속을 343 m/s로 가정
    if (machNumber > 0.3) {
        const compressibilityFactor = 1 / Math.sqrt(1 - machNumber*machNumber);
        vx *= compressibilityFactor;
    }

    // 난류 추가
    if (config.turbulenceIntensity > 0) {
        const turbulence = config.turbulenceIntensity * config.windSpeed;
        vx += (Math.random() - 0.5) * turbulence * 0.5;
        vy += (Math.random() - 0.5) * turbulence;
        vz += (Math.random() - 0.5) * turbulence;
    }

    return { x: vx, y: vy, z: vz };
}

function initializeParticleSystem() {
    particles = [];

    // 기존 파티클 시스템 제거
    if (particleSystem) scene.remove(particleSystem);

    const positions = new Float32Array(config.particleCount * 3);
    const colors = new Float32Array(config.particleCount * 3);

    for (let i = 0; i < config.particleCount; i++) {
        const i3 = i * 3;

        const x = -config.tunnelSize.width/2 + Math.random() * 6;
        const y = (Math.random() - 0.5) * config.tunnelSize.height * 0.85;
        const z = (Math.random() - 0.5) * config.tunnelSize.depth * 0.85;

        positions[i3] = x;
        positions[i3 + 1] = y;
        positions[i3 + 2] = z;

        colors[i3] = 0.5;
        colors[i3 + 1] = 0.8;
        colors[i3 + 2] = 1.0;

        particles.push({
            position: new THREE.Vector3(x, y, z),
            velocity: new THREE.Vector3(config.windSpeed, 0, 0),
            age: Math.random() * config.particleLife
        });
    }

    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // 파티클 셰이프에 따른 머티리얼 생성
    let particleMaterial;

    if (config.particleShape === 'circle') {
        particleMaterial = new THREE.PointsMaterial({
            size: config.particleSize,
            vertexColors: true,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true
        });
    } else {
        // 커스텀 셰이프를 위한 sprite 기반 파티클
        const canvas = document.createElement('canvas');
        const size = 64;
        canvas.width = canvas.height = size;
        const context = canvas.getContext('2d');

        // 셰이프별 그리기
        context.fillStyle = '#ffffff';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `${size*0.8}px Arial`;
        context.fillText(particleShapes[config.particleShape], size/2, size/2);

        const texture = new THREE.CanvasTexture(canvas);

        particleMaterial = new THREE.PointsMaterial({
            size: config.particleSize * 2,
            map: texture,
            vertexColors: true,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true
        });
    }

    particleSystem = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particleSystem);
}

function initializeStreamlineSystem() {
    // 기존 스트림라인 제거
    streamlines.forEach(s => scene.remove(s.line));
    streamlines = [];

    for (let i = 0; i < config.particleCount; i++) {
        const points = [];
        const colors = [];

        for (let j = 0; j < config.trailLength; j++) {
            points.push(new THREE.Vector3());
            colors.push(new THREE.Color());
        }

        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const colorsArray = new Float32Array(config.trailLength * 3);
        geometry.setAttribute('color', new THREE.BufferAttribute(colorsArray, 3));

        const material = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.7,
            blending: THREE.AdditiveBlending,
            linewidth: 2
        });

        const line = new THREE.Line(geometry, material);

        streamlines.push({
            line: line,
            points: points,
            colors: colors,
            currentIndex: 0,
            position: new THREE.Vector3(
                -config.tunnelSize.width/2 + Math.random() * 6,
                (Math.random() - 0.5) * config.tunnelSize.height * 0.85,
                (Math.random() - 0.5) * config.tunnelSize.depth * 0.85
            ),
            velocity: new THREE.Vector3(config.windSpeed, 0, 0),
            age: Math.random() * config.particleLife
        });

        scene.add(line);
    }
}

function initializeVectorField() {
    // 기존 벡터 화살표 제거
    vectorArrows.forEach(arrow => scene.remove(arrow));
    vectorArrows = [];

    if (config.visualMode !== 'field') return;

    const resolution = 8;
    const spacing = config.tunnelSize.width / resolution;

    for (let i = 0; i < resolution; i++) {
        for (let j = 0; j < resolution/2; j++) {
            for (let k = 0; k < resolution/2; k++) {
                const x = -config.tunnelSize.width/2 + i * spacing;
                const y = -config.tunnelSize.height/4 + j * spacing;
                const z = -config.tunnelSize.depth/4 + k * spacing;

                const vector = calculateVectorAtPosition(x, y, z);
                const magnitude = Math.sqrt(vector.x*vector.x + vector.y*vector.y + vector.z*vector.z);

                if (magnitude > 1) {
                    const arrowHelper = new THREE.ArrowHelper(
                        new THREE.Vector3(vector.x, vector.y, vector.z).normalize(),
                        new THREE.Vector3(x, y, z),
                        magnitude * 0.3,
                        0xffffff,
                        magnitude * 0.1,
                        magnitude * 0.05
                    );

                    scene.add(arrowHelper);
                    vectorArrows.push(arrowHelper);
                }
            }
        }
    }
}

function getColorByMode(speed, position, vorticity = 0) {
    const normalizedSpeed = Math.min(speed / (config.windSpeed * 1.8), 1);
    const intensity = config.colorIntensity;

    switch(config.colorMode) {
        case 'velocity':
            return {
                r: normalizedSpeed * intensity,
                g: (1 - normalizedSpeed * 0.6) * intensity,
                b: 0.4 * intensity
            };
        case 'pressure':
            const pressure = 1 - normalizedSpeed;
            return {
                r: pressure * 0.4 * intensity,
                g: 0.6 * intensity,
                b: pressure * intensity
            };
        case 'vorticity':
            const vort = Math.abs(vorticity) / 10;
            return {
                r: vort * intensity,
                g: 0.3 * intensity,
                b: (1 - vort) * intensity
            };
        case 'rainbow':
            const hue = (normalizedSpeed * 300) / 360;
            const color = new THREE.Color().setHSL(hue, 1, 0.5);
            return {
                r: color.r * intensity,
                g: color.g * intensity,
                b: color.b * intensity
            };
        case 'temperature':
            // 온도 기반 색상 (빨강=뜨거움, 파랑=차가움)
            const temp = normalizedSpeed;
            return {
                r: temp * intensity,
                g: (1 - Math.abs(temp - 0.5) * 2) * intensity,
                b: (1 - temp) * intensity
            };
        default:
            return { r: 0.5, g: 0.8, b: 1.0 };
    }
}

function updateParticles() {
    if (config.visualMode === 'streamlines' || config.visualMode === 'field') return;

    const positions = particleSystem.geometry.attributes.position.array;
    const colors = particleSystem.geometry.attributes.color.array;

    for (let i = 0; i < particles.length; i++) {
        const particle = particles[i];
        const i3 = i * 3;

        particle.age++;

        if (particle.age > config.particleLife ||
            particle.position.x > config.tunnelSize.width/2 ||
            Math.abs(particle.position.y) > config.tunnelSize.height/2 ||
            Math.abs(particle.position.z) > config.tunnelSize.depth/2) {

            particle.position.x = -config.tunnelSize.width/2 + Math.random() * 6;
            particle.position.y = (Math.random() - 0.5) * config.tunnelSize.height * 0.85;
            particle.position.z = (Math.random() - 0.5) * config.tunnelSize.depth * 0.85;
            particle.age = 0;
        }

        const vector = calculateVectorAtPosition(
            particle.position.x,
            particle.position.y,
            particle.position.z
        );

        // 관성과 유동장의 혼합 (더 부드러운 전환)
        const inertia = 0.92;
        particle.velocity.x = particle.velocity.x * inertia + vector.x * (1-inertia);
        particle.velocity.y = particle.velocity.y * inertia + vector.y * (1-inertia);
        particle.velocity.z = particle.velocity.z * inertia + vector.z * (1-inertia);

        particle.position.x += particle.velocity.x * config.timeStep;
        particle.position.y += particle.velocity.y * config.timeStep;
        particle.position.z += particle.velocity.z * config.timeStep;

        positions[i3] = particle.position.x;
        positions[i3 + 1] = particle.position.y;
        positions[i3 + 2] = particle.position.z;

        const speed = particle.velocity.length();
        const color = getColorByMode(speed, particle.position);
        const ageFactor = 1 - (particle.age / config.particleLife);

        colors[i3] = color.r * ageFactor;
        colors[i3 + 1] = color.g * ageFactor;
        colors[i3 + 2] = color.b * ageFactor;
    }

    particleSystem.geometry.attributes.position.needsUpdate = true;
    particleSystem.geometry.attributes.color.needsUpdate = true;
}

function updateStreamlines() {
    if (config.visualMode === 'particles' || config.visualMode === 'field') return;

    for (let i = 0; i < streamlines.length; i++) {
        const streamline = streamlines[i];

        streamline.age++;

        if (streamline.age > config.particleLife ||
            streamline.position.x > config.tunnelSize.width/2 ||
            Math.abs(streamline.position.y) > config.tunnelSize.height/2 ||
            Math.abs(streamline.position.z) > config.tunnelSize.depth/2) {

            streamline.position.x = -config.tunnelSize.width/2 + Math.random() * 6;
            streamline.position.y = (Math.random() - 0.5) * config.tunnelSize.height * 0.85;
            streamline.position.z = (Math.random() - 0.5) * config.tunnelSize.depth * 0.85;
            streamline.age = 0;
            streamline.currentIndex = 0;

            for (let j = 0; j < config.trailLength; j++) {
                streamline.points[j].copy(streamline.position);
            }
        }

        const vector = calculateVectorAtPosition(
            streamline.position.x,
            streamline.position.y,
            streamline.position.z
        );

        streamline.velocity.x = streamline.velocity.x * 0.88 + vector.x * 0.12;
        streamline.velocity.y = streamline.velocity.y * 0.88 + vector.y * 0.12;
        streamline.velocity.z = streamline.velocity.z * 0.88 + vector.z * 0.12;

        streamline.position.x += streamline.velocity.x * config.timeStep;
        streamline.position.y += streamline.velocity.y * config.timeStep;
        streamline.position.z += streamline.velocity.z * config.timeStep;

        streamline.currentIndex = (streamline.currentIndex + 1) % config.trailLength;
        streamline.points[streamline.currentIndex].copy(streamline.position);

        const speed = streamline.velocity.length();
        const color = getColorByMode(speed, streamline.position);

        const positions = streamline.line.geometry.attributes.position.array;
        const colors = streamline.line.geometry.attributes.color.array;

        for (let j = 0; j < config.trailLength; j++) {
            const idx = (streamline.currentIndex - j + config.trailLength) % config.trailLength;
            const ageFactor = (config.trailLength - j) / config.trailLength;

            positions[j * 3] = streamline.points[idx].x;
            positions[j * 3 + 1] = streamline.points[idx].y;
            positions[j * 3 + 2] = streamline.points[idx].z;

            colors[j * 3] = color.r * ageFactor;
            colors[j * 3 + 1] = color.g * ageFactor;
            colors[j * 3 + 2] = color.b * ageFactor;
        }

        streamline.line.geometry.attributes.position.needsUpdate = true;
        streamline.line.geometry.attributes.color.needsUpdate = true;
    }
}

function setupEventListeners() {
    // 창 크기 변경
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // 배경 색상 변경
    document.getElementById('backgroundColor').addEventListener('input', (e) => {
        config.backgroundColor = e.target.value;
        updateBackgroundColor();
    });

    // 색상 프리셋
    document.querySelectorAll('.color-preset').forEach(preset => {
        preset.addEventListener('click', (e) => {
            const color = e.target.dataset.color;
            config.backgroundColor = color;
            document.getElementById('backgroundColor').value = color;
            updateBackgroundColor();
        });
    });

    // 시뮬레이션 설정
    document.getElementById('windSpeed').addEventListener('input', (e) => {
        config.windSpeed = parseFloat(e.target.value);
        document.getElementById('windSpeedValue').textContent = config.windSpeed;
    });

    document.getElementById('reynoldsNumber').addEventListener('input', (e) => {
        config.reynoldsNumber = parseInt(e.target.value);
        document.getElementById('reynoldsNumberValue').textContent = config.reynoldsNumber;
    });

    document.getElementById('turbulenceIntensity').addEventListener('input', (e) => {
        config.turbulenceIntensity = parseFloat(e.target.value);
        document.getElementById('turbulenceIntensityValue').textContent = config.turbulenceIntensity;
    });

    document.getElementById('particleCount').addEventListener('input', (e) => {
        config.particleCount = parseInt(e.target.value);
        document.getElementById('particleCountValue').textContent = config.particleCount;
        scene.remove(particleSystem);
        streamlines.forEach(s => scene.remove(s.line));
        initializeParticleSystem();
        initializeStreamlineSystem();
        updateVisualMode();
    });

    document.getElementById('particleSize').addEventListener('input', (e) => {
        config.particleSize = parseFloat(e.target.value);
        document.getElementById('particleSizeValue').textContent = config.particleSize;
        if (particleSystem) {
            particleSystem.material.size = config.particleSize * (config.particleShape === 'circle' ? 1 : 2);
        }
    });

    document.getElementById('particleShape').addEventListener('change', (e) => {
        config.particleShape = e.target.value;
        initializeParticleSystem();
        updateVisualMode();
    });

    document.getElementById('particleLife').addEventListener('input', (e) => {
        config.particleLife = parseInt(e.target.value);
        document.getElementById('particleLifeValue').textContent = config.particleLife;
    });

    document.getElementById('trailLength').addEventListener('input', (e) => {
        config.trailLength = parseInt(e.target.value);
        document.getElementById('trailLengthValue').textContent = config.trailLength;
        streamlines.forEach(s => scene.remove(s.line));
        initializeStreamlineSystem();
        updateVisualMode();
    });

    document.getElementById('visualMode').addEventListener('change', (e) => {
        config.visualMode = e.target.value;
        updateVisualMode();
    });

    document.getElementById('colorMode').addEventListener('change', (e) => {
        config.colorMode = e.target.value;
    });

    document.getElementById('colorIntensity').addEventListener('input', (e) => {
        config.colorIntensity = parseFloat(e.target.value);
        document.getElementById('colorIntensityValue').textContent = config.colorIntensity.toFixed(1);
    });

    document.getElementById('objectType').addEventListener('change', (e) => {
        createObject(e.target.value);
    });

    document.getElementById('objectScale').addEventListener('input', (e) => {
        config.objectScale = parseFloat(e.target.value);
        document.getElementById('objectScaleValue').textContent = config.objectScale.toFixed(1);
        updateObjectTransform();
    });

    document.getElementById('objectRotation').addEventListener('input', (e) => {
        config.objectRotation = parseFloat(e.target.value);
        document.getElementById('objectRotationValue').textContent = config.objectRotation + '°';
        updateObjectTransform();
    });

    document.getElementById('surfaceRoughness').addEventListener('input', (e) => {
        config.surfaceRoughness = parseFloat(e.target.value);
        document.getElementById('surfaceRoughnessValue').textContent = config.surfaceRoughness.toFixed(2);
    });

    document.getElementById('resetView').addEventListener('click', () => {
        camera.position.set(35, 15, 35);
        controls.target.set(0, 0, 0);
        controls.update();
    });

    document.getElementById('pausePlay').addEventListener('click', (e) => {
        isPaused = !isPaused;
        e.target.textContent = isPaused ? '▶️ 재생' : '⏸️ 일시정지';
    });

    document.getElementById('exportImage').addEventListener('click', () => {
        const link = document.createElement('a');
        link.download = 'flow_simulation.png';
        link.href = renderer.domElement.toDataURL();
        link.click();
    });

    document.getElementById('resetSimulation').addEventListener('click', () => {
        scene.remove(particleSystem);
        streamlines.forEach(s => scene.remove(s.line));
        vectorArrows.forEach(arrow => scene.remove(arrow));
        vectorArrows = [];
        initializeParticleSystem();
        initializeStreamlineSystem();
        initializeVectorField();
        updateVisualMode();
    });
}

function updateVisualMode() {
    switch(config.visualMode) {
        case 'particles':
            if (particleSystem) particleSystem.visible = true;
            streamlines.forEach(s => s.line.visible = false);
            vectorArrows.forEach(arrow => arrow.visible = false);
            break;
        case 'streamlines':
            if (particleSystem) particleSystem.visible = false;
            streamlines.forEach(s => s.line.visible = true);
            vectorArrows.forEach(arrow => arrow.visible = false);
            break;
        case 'both':
            if (particleSystem) {
                particleSystem.visible = true;
                particleSystem.material.opacity = 0.4;
            }
            streamlines.forEach(s => s.line.visible = true);
            vectorArrows.forEach(arrow => arrow.visible = false);
            break;
        case 'field':
            if (particleSystem) particleSystem.visible = false;
            streamlines.forEach(s => s.line.visible = false);
            initializeVectorField();
            vectorArrows.forEach(arrow => arrow.visible = true);
            break;
    }
}

// 성능 모니터링
let frameCount = 0;
let lastTime = performance.now();

function updateStats() {
    frameCount++;
    const now = performance.now();
    if (now - lastTime >= 1000) {
        const fps = Math.round((frameCount * 1000) / (now - lastTime));
        frameCount = 0;
        lastTime = now;

        document.getElementById('stats').textContent =
            `파티클: ${config.particleCount} | FPS: ${fps}`;
    }
}

function animate() {
    animationId = requestAnimationFrame(animate);

    if (!isPaused) {
        updateParticles();
        updateStreamlines();
    }

    controls.update();
    renderer.render(scene, camera);
    updateStats();
}

// 초기화 실행
init();

// 초기 시각화 모드 설정
setTimeout(() => {
    updateVisualMode();
}, 200);

// Export functions for global access
window.flowSimulator = {
    init,
    config,
    createObject,
    updateVisualMode
};