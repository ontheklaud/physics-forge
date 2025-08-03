import * as THREE from 'three';

/**
 * 스트림라인 시스템 관리 모듈
 * 유선(Streamline) 시각화를 담당
 */
export class StreamlineSystem {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.config = {
            streamlineCount: config.streamlineCount || 5000,
            trailLength: config.trailLength || 25,
            particleLife: config.particleLife || 100,
            timeStep: config.timeStep || 0.012,
            windSpeed: config.windSpeed || 25,
            tunnelSize: config.tunnelSize || { width: 60, height: 25, depth: 25 },
            opacity: config.opacity || 0.7,
            lineWidth: config.lineWidth || 2,
            particleSource: config.particleSource || 'inlet',
            sourceX: config.sourceX || -30,
            sourceYSize: config.sourceYSize || 15,
            sourceZSize: config.sourceZSize || 15,
            ...config
        };

        this.streamlines = [];
    }

    /**
     * 스트림라인 시스템 초기화
     */
    initialize() {
        // 기존 스트림라인 제거
        this.dispose();

        // 새 스트림라인 생성
        for (let i = 0; i < this.config.streamlineCount; i++) {
            const streamline = this.createStreamline();
            this.streamlines.push(streamline);
            this.scene.add(streamline.line);
        }
    }

    /**
     * 단일 스트림라인 생성
     */
    createStreamline() {
        // 포인트 배열 생성
        const points = [];
        for (let j = 0; j < this.config.trailLength; j++) {
            points.push(new THREE.Vector3());
        }

        // 지오메트리 생성
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const colorsArray = new Float32Array(this.config.trailLength * 3);
        geometry.setAttribute('color', new THREE.BufferAttribute(colorsArray, 3));

        // 머티리얼 생성
        const material = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: this.config.opacity,
            blending: THREE.AdditiveBlending,
            linewidth: this.config.lineWidth
        });

        const line = new THREE.Line(geometry, material);
        
        // 초기 위치 설정
        const spawnPos = this.getSpawnPosition();

        return {
            line: line,
            points: points,
            currentIndex: 0,
            position: new THREE.Vector3(spawnPos.x, spawnPos.y, spawnPos.z),
            velocity: new THREE.Vector3(this.config.windSpeed, 0, 0),
            age: Math.random() * this.config.particleLife
        };
    }

    /**
     * 스트림라인 생성 위치 계산
     */
    getSpawnPosition() {
        let x, y, z;

        switch(this.config.particleSource) {
            case 'inlet':
                x = -this.config.tunnelSize.width/2 + Math.random() * 8;
                y = (Math.random() - 0.5) * this.config.tunnelSize.height * 0.8;
                z = (Math.random() - 0.5) * this.config.tunnelSize.depth * 0.8;
                break;

            case 'custom-plane':
                x = this.config.sourceX;
                y = (Math.random() - 0.5) * this.config.sourceYSize;
                z = (Math.random() - 0.5) * this.config.sourceZSize;
                break;

            case 'sphere':
                const radius = Math.min(this.config.sourceYSize, this.config.sourceZSize) / 2;
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.acos(1 - 2 * Math.random());
                const r = radius * Math.cbrt(Math.random());

                x = this.config.sourceX + r * Math.sin(phi) * Math.cos(theta);
                y = r * Math.sin(phi) * Math.sin(theta);
                z = r * Math.cos(phi);
                break;

            case 'line':
                x = this.config.sourceX;
                y = (Math.random() - 0.5) * this.config.sourceYSize;
                z = 0;
                break;

            default:
                x = -this.config.tunnelSize.width/2 + Math.random() * 6;
                y = (Math.random() - 0.5) * this.config.tunnelSize.height * 0.85;
                z = (Math.random() - 0.5) * this.config.tunnelSize.depth * 0.85;
        }

        return { x, y, z };
    }

    /**
     * 스트림라인 업데이트
     */
    update(flowPhysics, colorMode, colorModes = null, colorIntensity = 1.0) {
        for (let i = 0; i < this.streamlines.length; i++) {
            const streamline = this.streamlines[i];
            
            if (!streamline.line.visible) continue;

            streamline.age++;

            // 수명 종료 또는 경계 이탈 체크
            if (this.shouldResetStreamline(streamline)) {
                this.resetStreamline(streamline);
            }

            // 유동 계산
            const flow = flowPhysics.calculateFlow(
                streamline.position.x,
                streamline.position.y,
                streamline.position.z,
                flowPhysics.currentObject,
                flowPhysics.currentObjectType
            );

            // 속도 업데이트 (더 부드러운 전환)
            const smoothingFactor = 0.85;
            streamline.velocity.x = streamline.velocity.x * smoothingFactor + flow.x * (1 - smoothingFactor);
            streamline.velocity.y = streamline.velocity.y * smoothingFactor + flow.y * (1 - smoothingFactor);
            streamline.velocity.z = streamline.velocity.z * smoothingFactor + flow.z * (1 - smoothingFactor);

            // 위치 업데이트
            streamline.position.x += streamline.velocity.x * this.config.timeStep;
            streamline.position.y += streamline.velocity.y * this.config.timeStep;
            streamline.position.z += streamline.velocity.z * this.config.timeStep;

            // 현재 위치를 스트림라인에 추가
            streamline.currentIndex = (streamline.currentIndex + 1) % this.config.trailLength;
            streamline.points[streamline.currentIndex].copy(streamline.position);

            // 색상 계산
            const speed = streamline.velocity.length();
            const color = this.calculateColor(speed, streamline.position, colorMode, colorModes, colorIntensity);

            // 지오메트리 업데이트
            this.updateStreamlineGeometry(streamline, color);
        }
    }

    /**
     * 스트림라인 지오메트리 업데이트
     */
    updateStreamlineGeometry(streamline, baseColor) {
        const positions = streamline.line.geometry.attributes.position.array;
        const colors = streamline.line.geometry.attributes.color.array;

        for (let j = 0; j < this.config.trailLength; j++) {
            const idx = (streamline.currentIndex - j + this.config.trailLength) % this.config.trailLength;
            const ageFactor = (this.config.trailLength - j) / this.config.trailLength;

            // 위치 업데이트
            positions[j * 3] = streamline.points[idx].x;
            positions[j * 3 + 1] = streamline.points[idx].y;
            positions[j * 3 + 2] = streamline.points[idx].z;

            // 색상 업데이트 (나이에 따른 페이드)
            colors[j * 3] = baseColor.r * ageFactor;
            colors[j * 3 + 1] = baseColor.g * ageFactor;
            colors[j * 3 + 2] = baseColor.b * ageFactor;
        }

        streamline.line.geometry.attributes.position.needsUpdate = true;
        streamline.line.geometry.attributes.color.needsUpdate = true;
    }

    /**
     * 스트림라인 리셋 여부 확인
     */
    shouldResetStreamline(streamline) {
        return streamline.age > this.config.particleLife ||
               streamline.position.x > this.config.tunnelSize.width/2 ||
               Math.abs(streamline.position.y) > this.config.tunnelSize.height/2 ||
               Math.abs(streamline.position.z) > this.config.tunnelSize.depth/2;
    }

    /**
     * 스트림라인 리셋
     */
    resetStreamline(streamline) {
        const spawnPos = this.getSpawnPosition();
        streamline.position.x = spawnPos.x;
        streamline.position.y = spawnPos.y;
        streamline.position.z = spawnPos.z;
        streamline.age = 0;
        streamline.currentIndex = 0;
        streamline.velocity.set(this.config.windSpeed, 0, 0);

        // 모든 포인트를 시작 위치로 초기화
        for (let j = 0; j < this.config.trailLength; j++) {
            streamline.points[j].copy(streamline.position);
        }
    }

    /**
     * 색상 계산 (ColorModes 모듈과 연동)
     */
    calculateColor(speed, position, colorMode, colorModes, intensity = 1.0) {
        if (colorModes && colorModes.calculateColor) {
            return colorModes.calculateColor(colorMode, speed, position, this.config.windSpeed, { intensity });
        }
        
        // 폴백: 기본 속도 기반 색상
        const normalizedSpeed = Math.min(speed / (this.config.windSpeed * 1.8), 1);
        return {
            r: normalizedSpeed * intensity,
            g: (1 - normalizedSpeed * 0.6) * intensity,
            b: 0.4 * intensity
        };
    }

    /**
     * 가시성 설정
     */
    setVisible(visible) {
        this.streamlines.forEach(streamline => {
            streamline.line.visible = visible;
        });
    }

    /**
     * 투명도 설정
     */
    setOpacity(opacity) {
        this.config.opacity = opacity;
        this.streamlines.forEach(streamline => {
            streamline.line.material.opacity = opacity;
        });
    }

    /**
     * 꼬리 길이 변경
     */
    setTrailLength(length) {
        if (length !== this.config.trailLength) {
            this.config.trailLength = length;
            // 꼬리 길이가 변경되면 재초기화 필요
            this.initialize();
        }
    }

    /**
     * 설정 업데이트
     */
    updateConfig(newConfig) {
        const oldStreamlineCount = this.config.streamlineCount;
        const oldTrailLength = this.config.trailLength;
        
        Object.assign(this.config, newConfig);
        
        // 스트림라인 수나 꼬리 길이가 변경된 경우 재초기화
        if ((newConfig.streamlineCount !== undefined && newConfig.streamlineCount !== oldStreamlineCount) ||
            (newConfig.trailLength !== undefined && newConfig.trailLength !== oldTrailLength)) {
            this.initialize();
        }
    }

    /**
     * 정리
     */
    dispose() {
        this.streamlines.forEach(streamline => {
            if (streamline.line) {
                this.scene.remove(streamline.line);
                streamline.line.geometry.dispose();
                streamline.line.material.dispose();
            }
        });
        this.streamlines = [];
    }
}