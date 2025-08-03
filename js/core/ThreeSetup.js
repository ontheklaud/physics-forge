import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/**
 * Three.js 기본 설정 모듈
 * 씬, 카메라, 렌더러, 컨트롤 등 공통 설정을 처리
 */
export class ThreeSetup {
    constructor(config = {}) {
        this.config = {
            backgroundColor: config.backgroundColor || 0x000000,
            fogColor: config.fogColor || 0x000000,
            fogNear: config.fogNear || 40,
            fogFar: config.fogFar || 120,
            cameraPosition: config.cameraPosition || { x: 35, y: 15, z: 35 },
            enableShadows: config.enableShadows !== undefined ? config.enableShadows : true,
            antialias: config.antialias !== undefined ? config.antialias : true,
            ...config
        };

        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
    }

    /**
     * Three.js 환경 초기화
     */
    initialize() {
        this.createScene();
        this.createCamera();
        this.createRenderer();
        this.createControls();
        this.setupLighting();
        this.handleResize();

        return {
            scene: this.scene,
            camera: this.camera,
            renderer: this.renderer,
            controls: this.controls
        };
    }

    /**
     * 씬 생성
     */
    createScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(this.config.backgroundColor);
        
        if (this.config.fogNear && this.config.fogFar) {
            this.scene.fog = new THREE.Fog(
                this.config.fogColor,
                this.config.fogNear,
                this.config.fogFar
            );
        }
    }

    /**
     * 카메라 생성
     */
    createCamera() {
        const aspect = window.innerWidth / window.innerHeight;
        this.camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 1000);
        this.camera.position.set(
            this.config.cameraPosition.x,
            this.config.cameraPosition.y,
            this.config.cameraPosition.z
        );
    }

    /**
     * 렌더러 생성
     */
    createRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            antialias: this.config.antialias,
            preserveDrawingBuffer: true // 스크린샷 지원
        });
        
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        
        if (this.config.enableShadows) {
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        }
        
        // v1 uses SRGBColorSpace, v2 doesn't specify - we'll make it configurable
        if (this.config.outputColorSpace) {
            this.renderer.outputColorSpace = this.config.outputColorSpace;
        }
        
        document.body.appendChild(this.renderer.domElement);
    }

    /**
     * 카메라 컨트롤 생성
     */
    createControls() {
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.target.set(0, 0, 0);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        
        // 컨트롤 제한 설정
        if (this.config.maxDistance) {
            this.controls.maxDistance = this.config.maxDistance;
        }
        if (this.config.minDistance) {
            this.controls.minDistance = this.config.minDistance;
        }
    }

    /**
     * 기본 조명 설정
     */
    setupLighting() {
        // 주변광
        const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
        this.scene.add(ambientLight);

        // 주 방향광
        const mainLight = new THREE.DirectionalLight(0xffffff, 1.5);
        mainLight.position.set(-20, 30, 20);
        
        if (this.config.enableShadows) {
            mainLight.castShadow = true;
            mainLight.shadow.mapSize.width = 4096;
            mainLight.shadow.mapSize.height = 4096;
            mainLight.shadow.camera.near = 0.5;
            mainLight.shadow.camera.far = 100;
        }
        
        this.scene.add(mainLight);

        // 보조 방향광들
        const fillLight1 = new THREE.DirectionalLight(0x6688aa, 0.4);
        fillLight1.position.set(20, 15, -20);
        this.scene.add(fillLight1);

        const fillLight2 = new THREE.DirectionalLight(0xaa8866, 0.3);
        fillLight2.position.set(-10, 10, 30);
        this.scene.add(fillLight2);

        // 포인트 라이트 (선택적)
        if (this.config.usePointLights) {
            const pointLight1 = new THREE.PointLight(0xff6666, 1.0, 40);
            pointLight1.position.set(0, 10, 0);
            this.scene.add(pointLight1);

            const pointLight2 = new THREE.PointLight(0x66ffaa, 0.6, 30);
            pointLight2.position.set(15, 5, 15);
            this.scene.add(pointLight2);
        }
    }

    /**
     * 창 크기 변경 처리
     */
    handleResize() {
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }

    /**
     * 배경색 업데이트
     */
    updateBackgroundColor(color) {
        this.scene.background = new THREE.Color(color);
        if (this.scene.fog) {
            this.scene.fog.color = new THREE.Color(color);
        }
    }

    /**
     * 카메라 위치 리셋
     */
    resetCamera() {
        this.camera.position.set(
            this.config.cameraPosition.x,
            this.config.cameraPosition.y,
            this.config.cameraPosition.z
        );
        this.controls.target.set(0, 0, 0);
        this.controls.update();
    }

    /**
     * 렌더링 수행
     */
    render() {
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }

    /**
     * 스크린샷 캡처
     */
    captureScreenshot(filename = 'screenshot.png') {
        const link = document.createElement('a');
        link.download = filename;
        link.href = this.renderer.domElement.toDataURL();
        link.click();
    }
}