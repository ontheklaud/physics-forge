import * as THREE from 'three';

/**
 * 풍동(Wind Tunnel) 생성 및 관리 모듈
 * 시뮬레이션 환경의 경계와 시각적 가이드를 제공
 */
export class WindTunnel {
    constructor(config = {}) {
        this.config = {
            width: config.width || 60,
            height: config.height || 25,
            depth: config.depth || 25,
            wireframeColor: config.wireframeColor || 0x333333,
            wireframeOpacity: config.wireframeOpacity || 0.1,
            gridColor: config.gridColor || 0x555555,
            gridColorCenterLine: config.gridColorCenterLine || 0x222222,
            gridDivisions: config.gridDivisions || 30,
            inletColor: config.inletColor || 0x00ff88,
            outletColor: config.outletColor || 0xff4444,
            showWalls: config.showWalls !== undefined ? config.showWalls : false,
            wallColor: config.wallColor || 0x666666,
            wallOpacity: config.wallOpacity || 0.05,
            ...config
        };

        this.group = null;
    }

    /**
     * 풍동 생성
     */
    create() {
        this.group = new THREE.Group();

        // 풍동 경계 (와이어프레임)
        this.createTunnelBoundary();

        // 바닥 그리드
        this.createFloorGrid();

        // 입구/출구 표시
        this.createInletOutlet();

        // 측면 벽 (선택적)
        if (this.config.showWalls) {
            this.createSideWalls();
        }

        return this.group;
    }

    /**
     * 풍동 경계 생성
     */
    createTunnelBoundary() {
        const geometry = new THREE.BoxGeometry(
            this.config.width,
            this.config.height,
            this.config.depth
        );

        const material = new THREE.MeshBasicMaterial({
            color: this.config.wireframeColor,
            wireframe: true,
            transparent: true,
            opacity: this.config.wireframeOpacity
        });

        const tunnel = new THREE.Mesh(geometry, material);
        this.group.add(tunnel);
    }

    /**
     * 바닥 그리드 생성
     */
    createFloorGrid() {
        const gridHelper = new THREE.GridHelper(
            this.config.width,
            this.config.gridDivisions,
            this.config.gridColor,
            this.config.gridColorCenterLine
        );
        
        gridHelper.position.y = -this.config.height / 2;
        this.group.add(gridHelper);
    }

    /**
     * 입구/출구 평면 생성
     */
    createInletOutlet() {
        const planeHeight = this.config.height - 2;
        const planeDepth = this.config.depth - 2;
        const planeGeometry = new THREE.PlaneGeometry(planeHeight, planeDepth);

        // 입구 (녹색)
        const inletMaterial = new THREE.MeshBasicMaterial({
            color: this.config.inletColor,
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide
        });
        
        const inlet = new THREE.Mesh(planeGeometry, inletMaterial);
        inlet.position.set(-this.config.width / 2 + 0.1, 0, 0);
        inlet.rotation.y = Math.PI / 2;
        this.group.add(inlet);

        // 출구 (빨간색)
        const outletMaterial = new THREE.MeshBasicMaterial({
            color: this.config.outletColor,
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide
        });
        
        const outlet = new THREE.Mesh(planeGeometry, outletMaterial);
        outlet.position.set(this.config.width / 2 - 0.1, 0, 0);
        outlet.rotation.y = -Math.PI / 2;
        this.group.add(outlet);
    }

    /**
     * 측면 벽 생성 (선택적)
     */
    createSideWalls() {
        const wallWidth = this.config.width - 2;
        const wallHeight = this.config.height - 2;
        const wallGeometry = new THREE.PlaneGeometry(wallWidth, wallHeight);
        
        const wallMaterial = new THREE.MeshBasicMaterial({
            color: this.config.wallColor,
            transparent: true,
            opacity: this.config.wallOpacity,
            side: THREE.DoubleSide
        });

        // 왼쪽 벽
        const leftWall = new THREE.Mesh(wallGeometry, wallMaterial);
        leftWall.position.set(0, 0, -this.config.depth / 2 + 0.1);
        this.group.add(leftWall);

        // 오른쪽 벽
        const rightWall = new THREE.Mesh(wallGeometry, wallMaterial);
        rightWall.position.set(0, 0, this.config.depth / 2 - 0.1);
        this.group.add(rightWall);
    }

    /**
     * 풍동 크기 업데이트
     */
    updateSize(width, height, depth) {
        this.config.width = width;
        this.config.height = height;
        this.config.depth = depth;

        // 기존 풍동 제거하고 새로 생성
        if (this.group.parent) {
            const parent = this.group.parent;
            parent.remove(this.group);
            this.create();
            parent.add(this.group);
        }
    }

    /**
     * 풍동 가시성 토글
     */
    setVisible(visible) {
        if (this.group) {
            this.group.visible = visible;
        }
    }

    /**
     * 입구 위치 가져오기 (파티클 생성용)
     */
    getInletPosition() {
        return {
            x: -this.config.width / 2,
            y: 0,
            z: 0
        };
    }

    /**
     * 출구 위치 가져오기
     */
    getOutletPosition() {
        return {
            x: this.config.width / 2,
            y: 0,
            z: 0
        };
    }

    /**
     * 경계 확인 (파티클이 풍동 내부에 있는지)
     */
    isInsideTunnel(x, y, z) {
        return Math.abs(x) < this.config.width / 2 &&
               Math.abs(y) < this.config.height / 2 &&
               Math.abs(z) < this.config.depth / 2;
    }

    /**
     * 풍동 경계 정보 가져오기
     */
    getBounds() {
        return {
            minX: -this.config.width / 2,
            maxX: this.config.width / 2,
            minY: -this.config.height / 2,
            maxY: this.config.height / 2,
            minZ: -this.config.depth / 2,
            maxZ: this.config.depth / 2
        };
    }
}