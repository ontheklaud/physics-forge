import * as THREE from 'three';

/**
 * 파티클 시스템 관리 모듈
 * 파티클 생성, 업데이트, 시각화를 담당
 */
export class ParticleSystem {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.config = {
            particleCount: config.particleCount || 5000,
            particleLife: config.particleLife || 100,
            particleSize: config.particleSize || 1.2,
            particleShape: config.particleShape || 'circle',
            timeStep: config.timeStep || 0.012,
            windSpeed: config.windSpeed || 25,
            tunnelSize: config.tunnelSize || { width: 60, height: 25, depth: 25 },
            particleSource: config.particleSource || 'inlet',
            sourceX: config.sourceX || -30,
            sourceYSize: config.sourceYSize || 15,
            sourceZSize: config.sourceZSize || 15,
            ...config
        };

        this.particles = [];
        this.particleSystem = null;
        this.particleGeometry = null;
        this.particleMaterial = null;

        // 파티클 모양 정의 (v1 기능)
        this.particleShapes = {
            circle: '●',
            square: '■',
            triangle: '▲',
            diamond: '♦',
            star: '★',
            cross: '✚'
        };
    }

    /**
     * 파티클 시스템 초기화
     */
    initialize() {
        this.particles = [];

        // 기존 시스템 제거
        if (this.particleSystem) {
            this.scene.remove(this.particleSystem);
            this.particleGeometry?.dispose();
            this.particleMaterial?.dispose();
        }

        // 버퍼 생성
        const positions = new Float32Array(this.config.particleCount * 3);
        const colors = new Float32Array(this.config.particleCount * 3);

        // 파티클 초기화
        for (let i = 0; i < this.config.particleCount; i++) {
            const i3 = i * 3;
            
            const spawnPos = this.getSpawnPosition();
            
            positions[i3] = spawnPos.x;
            positions[i3 + 1] = spawnPos.y;
            positions[i3 + 2] = spawnPos.z;

            colors[i3] = 0.5;
            colors[i3 + 1] = 0.8;
            colors[i3 + 2] = 1.0;

            this.particles.push({
                position: new THREE.Vector3(spawnPos.x, spawnPos.y, spawnPos.z),
                velocity: new THREE.Vector3(this.config.windSpeed, 0, 0),
                age: Math.random() * this.config.particleLife
            });
        }

        // 지오메트리 생성
        this.particleGeometry = new THREE.BufferGeometry();
        this.particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.particleGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        // 머티리얼 생성
        this.createParticleMaterial();

        // 파티클 시스템 생성
        this.particleSystem = new THREE.Points(this.particleGeometry, this.particleMaterial);
        this.scene.add(this.particleSystem);
    }

    /**
     * 파티클 머티리얼 생성
     */
    createParticleMaterial() {
        if (this.config.particleShape === 'circle') {
            // 기본 원형 파티클
            this.particleMaterial = new THREE.PointsMaterial({
                size: this.config.particleSize,
                vertexColors: true,
                transparent: true,
                opacity: 0.8,
                blending: THREE.AdditiveBlending,
                sizeAttenuation: true
            });
        } else {
            // 커스텀 모양 파티클 (v1 기능)
            const canvas = document.createElement('canvas');
            const size = 64;
            canvas.width = canvas.height = size;
            const context = canvas.getContext('2d');

            // 모양 그리기
            context.fillStyle = '#ffffff';
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.font = `${size*0.8}px Arial`;
            context.fillText(this.particleShapes[this.config.particleShape], size/2, size/2);

            const texture = new THREE.CanvasTexture(canvas);

            this.particleMaterial = new THREE.PointsMaterial({
                size: this.config.particleSize * 2,
                map: texture,
                vertexColors: true,
                transparent: true,
                opacity: 0.8,
                blending: THREE.AdditiveBlending,
                sizeAttenuation: true
            });
        }
    }

    /**
     * 파티클 생성 위치 계산
     */
    getSpawnPosition() {
        let x, y, z;

        switch(this.config.particleSource) {
            case 'inlet':
                // 입구면에서 생성
                x = -this.config.tunnelSize.width/2 + Math.random() * 8;
                y = (Math.random() - 0.5) * this.config.tunnelSize.height * 0.8;
                z = (Math.random() - 0.5) * this.config.tunnelSize.depth * 0.8;
                break;

            case 'custom-plane':
                // 사용자 정의 평면에서 생성 (v2 기능)
                x = this.config.sourceX;
                y = (Math.random() - 0.5) * this.config.sourceYSize;
                z = (Math.random() - 0.5) * this.config.sourceZSize;
                break;

            case 'sphere':
                // 구형 영역에서 생성 (v2 기능)
                const radius = Math.min(this.config.sourceYSize, this.config.sourceZSize) / 2;
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.acos(1 - 2 * Math.random());
                const r = radius * Math.cbrt(Math.random());

                x = this.config.sourceX + r * Math.sin(phi) * Math.cos(theta);
                y = r * Math.sin(phi) * Math.sin(theta);
                z = r * Math.cos(phi);
                break;

            case 'line':
                // 선형 발생 (v2 기능)
                x = this.config.sourceX;
                y = (Math.random() - 0.5) * this.config.sourceYSize;
                z = 0;
                break;

            default:
                // 기본값 (입구)
                x = -this.config.tunnelSize.width/2 + Math.random() * 6;
                y = (Math.random() - 0.5) * this.config.tunnelSize.height * 0.85;
                z = (Math.random() - 0.5) * this.config.tunnelSize.depth * 0.85;
        }

        return { x, y, z };
    }

    /**
     * 파티클 업데이트
     */
    update(flowPhysics, colorMode, colorModes = null, colorIntensity = 1.0) {
        if (!this.particleSystem || !this.particleSystem.visible) return;

        const positions = this.particleGeometry.attributes.position.array;
        const colors = this.particleGeometry.attributes.color.array;

        for (let i = 0; i < this.particles.length; i++) {
            const particle = this.particles[i];
            const i3 = i * 3;

            particle.age++;

            // 수명 종료 또는 경계 이탈 체크
            if (this.shouldResetParticle(particle)) {
                this.resetParticle(particle);
            }

            // 유동 계산
            const flow = flowPhysics.calculateFlow(
                particle.position.x,
                particle.position.y,
                particle.position.z,
                flowPhysics.currentObject,
                flowPhysics.currentObjectType
            );

            // 관성 효과
            const inertia = 0.92;
            particle.velocity.x = particle.velocity.x * inertia + flow.x * (1-inertia);
            particle.velocity.y = particle.velocity.y * inertia + flow.y * (1-inertia);
            particle.velocity.z = particle.velocity.z * inertia + flow.z * (1-inertia);

            // 위치 업데이트
            particle.position.x += particle.velocity.x * this.config.timeStep;
            particle.position.y += particle.velocity.y * this.config.timeStep;
            particle.position.z += particle.velocity.z * this.config.timeStep;

            // 버퍼 업데이트
            positions[i3] = particle.position.x;
            positions[i3 + 1] = particle.position.y;
            positions[i3 + 2] = particle.position.z;

            // 색상 계산
            const speed = particle.velocity.length();
            const color = this.calculateColor(speed, particle.position, colorMode, colorModes, colorIntensity);
            const ageFactor = 1 - (particle.age / this.config.particleLife);

            colors[i3] = color.r * ageFactor;
            colors[i3 + 1] = color.g * ageFactor;
            colors[i3 + 2] = color.b * ageFactor;
        }

        this.particleGeometry.attributes.position.needsUpdate = true;
        this.particleGeometry.attributes.color.needsUpdate = true;
    }

    /**
     * 파티클 리셋 여부 확인
     */
    shouldResetParticle(particle) {
        return particle.age > this.config.particleLife ||
               particle.position.x > this.config.tunnelSize.width/2 ||
               Math.abs(particle.position.y) > this.config.tunnelSize.height/2 ||
               Math.abs(particle.position.z) > this.config.tunnelSize.depth/2;
    }

    /**
     * 파티클 리셋
     */
    resetParticle(particle) {
        const spawnPos = this.getSpawnPosition();
        particle.position.x = spawnPos.x;
        particle.position.y = spawnPos.y;
        particle.position.z = spawnPos.z;
        particle.age = 0;
        particle.velocity.set(this.config.windSpeed, 0, 0);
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
     * 파티클 모양 변경 (v1 기능)
     */
    setParticleShape(shape) {
        if (this.particleShapes[shape]) {
            this.config.particleShape = shape;
            this.createParticleMaterial();
            if (this.particleSystem) {
                this.particleSystem.material = this.particleMaterial;
            }
        }
    }

    /**
     * 파티클 크기 변경
     */
    setParticleSize(size) {
        this.config.particleSize = size;
        if (this.particleMaterial) {
            this.particleMaterial.size = this.config.particleShape === 'circle' ? size : size * 2;
        }
    }

    /**
     * 가시성 설정
     */
    setVisible(visible) {
        if (this.particleSystem) {
            this.particleSystem.visible = visible;
        }
    }

    /**
     * 투명도 설정
     */
    setOpacity(opacity) {
        if (this.particleMaterial) {
            this.particleMaterial.opacity = opacity;
        }
    }

    /**
     * 설정 업데이트
     */
    updateConfig(newConfig) {
        Object.assign(this.config, newConfig);
        
        // 파티클 수가 변경된 경우 재초기화
        if (newConfig.particleCount !== undefined && 
            newConfig.particleCount !== this.particles.length) {
            this.initialize();
        }
    }

    /**
     * 정리
     */
    dispose() {
        if (this.particleSystem) {
            this.scene.remove(this.particleSystem);
            this.particleGeometry?.dispose();
            this.particleMaterial?.dispose();
            if (this.particleMaterial.map) {
                this.particleMaterial.map.dispose();
            }
        }
        this.particles = [];
    }
}