import * as THREE from 'three';

/**
 * 유동 물리 계산 엔진
 * 베르누이 원리, 압력 그라디언트, 난류 등을 시뮬레이션
 */
export class FlowPhysics {
    constructor(config = {}) {
        this.config = {
            windSpeed: config.windSpeed || 25,
            reynoldsNumber: config.reynoldsNumber || 2000,
            turbulenceIntensity: config.turbulenceIntensity || 0.05,
            surfaceRoughness: config.surfaceRoughness || 0.1,
            tunnelSize: config.tunnelSize || { width: 60, height: 25, depth: 25 },
            turbulenceModel: config.turbulenceModel || 'k-epsilon',
            ...config
        };

        // 객체별 항력계수
        this.dragCoefficients = {
            ahmed: 0.25,
            cylinder: 1.2,
            sphere: 0.47,
            airfoil: 0.05,
            car: 0.35,
            building: 2.1,
            wing: 0.03,
            aircraft: 0.15
        };

        // 현재 객체 참조
        this.currentObject = null;
        this.currentObjectType = 'ahmed';
    }

    /**
     * 주어진 위치에서의 유동 벡터 계산
     */
    calculateFlow(x, y, z, object, objectType = 'ahmed') {
        let vx = this.config.windSpeed;
        let vy = 0;
        let vz = 0;

        if (!object) return { x: vx, y: vy, z: vz };

        // 객체 중심으로부터의 상대 위치
        const dx = x - object.position.x;
        const dy = y - object.position.y;
        const dz = z - object.position.z;
        const distance = Math.sqrt(dx*dx + dy*dy + dz*dz);

        // 객체 스케일 고려
        const scale = object.scale.x;
        const dragCoeff = this.dragCoefficients[objectType] || 1.0;

        // 충돌 검사
        if (this.isInsideObject(dx, dy, dz, objectType, scale)) {
            return { x: 0, y: 0, z: 0 };
        }

        // 영향 반경 계산
        const characteristicLength = this.getCharacteristicLength(objectType, scale);
        const influenceRadius = Math.max(15 * scale, characteristicLength * 3);

        if (distance < influenceRadius) {
            const result = this.calculateObjectFlow(
                dx, dy, dz, distance, 
                objectType, scale, 
                dragCoeff, influenceRadius, 
                characteristicLength
            );
            vx = result.vx;
            vy = result.vy;
            vz = result.vz;
        }

        // 경계층 효과
        const boundaryLayerEffect = this.calculateBoundaryLayerEffect(y);
        vx *= boundaryLayerEffect;

        // 난류 추가
        if (this.config.turbulenceIntensity > 0) {
            const turbulence = this.addTurbulence();
            vx += turbulence.x;
            vy += turbulence.y;
            vz += turbulence.z;
        }

        return { x: vx, y: vy, z: vz };
    }

    /**
     * 객체 주변의 유동 계산
     */
    calculateObjectFlow(dx, dy, dz, distance, objectType, scale, dragCoeff, influenceRadius, characteristicLength) {
        const normalizedDistance = distance / influenceRadius;
        const influence = Math.exp(-normalizedDistance * 2);
        const Re = this.config.reynoldsNumber;
        const viscosityFactor = Math.min(1000 / Re, 1);

        let vx = this.config.windSpeed;
        let vy = 0;
        let vz = 0;

        // 베르누이 효과와 압력 그라디언트
        const pressureGradient = influence * dragCoeff;

        // 물체 앞쪽 - 정체점 효과
        if (dx < 0) {
            const stagnationEffect = influence * (1 + pressureGradient);
            vx *= (1 - stagnationEffect * 0.9);

            // 압력 증가로 인한 방향 전환
            const deflectionStrength = stagnationEffect * this.config.windSpeed * 0.4;
            vy += Math.sign(dy) * deflectionStrength * Math.abs(dy) / distance;
            vz += Math.sign(dz) * deflectionStrength * Math.abs(dz) / distance;
        }

        // 물체 뒤쪽 - 후류 및 와류 효과
        if (dx > 0) {
            const wakeStrength = 0.1 + 0.9 * (1 - influence);
            vx *= wakeStrength;

            // 객체별 특별한 후류 패턴
            const wakeEffect = this.calculateWakePattern(
                dx, dy, dz, influence, objectType, characteristicLength
            );
            vy += wakeEffect.vy;
            vz += wakeEffect.vz;
        }

        // 물체 측면 - 가속 효과
        const sideDistance = Math.sqrt(dy*dy + dz*dz);
        if (sideDistance > 0 && (Math.abs(dy) > Math.abs(dx) * 0.3 || Math.abs(dz) > Math.abs(dx) * 0.3)) {
            const accelerationFactor = 1 + influence * 0.6 * (1 + dragCoeff * 0.2);
            vx *= accelerationFactor;
        }

        // 레이놀즈 수 효과
        vx *= (0.8 + 0.2 * viscosityFactor);

        return { vx, vy, vz };
    }

    /**
     * 객체별 후류 패턴 계산
     */
    calculateWakePattern(dx, dy, dz, influence, objectType, characteristicLength) {
        const time = performance.now() * 0.001;
        const Re = this.config.reynoldsNumber;
        const turbulentIntensity = this.config.turbulenceIntensity * (1 + 2000/Re);
        
        let vy = 0;
        let vz = 0;

        switch(objectType) {
            case 'cylinder':
                // 카르만 와류 (Karman vortex street)
                const strouhalNumber = 0.2;
                const vortexFreq = strouhalNumber * this.config.windSpeed / characteristicLength;
                const vortexPhase = time * vortexFreq * 2 * Math.PI;
                
                const vortexStrength = influence * Math.sin(vortexPhase + dz * 0.5) * turbulentIntensity;
                vy = vortexStrength * this.config.windSpeed * 0.8;
                vz = Math.cos(vortexPhase + dy * 0.3) * influence * this.config.windSpeed * 0.6;
                break;

            case 'sphere':
                // 구형 후류의 난류
                const sphereWake = Math.sin(dx * 0.4 + time * 2) * influence;
                vy = sphereWake * this.config.windSpeed * 0.5 * turbulentIntensity;
                vz = Math.cos(dy * 0.3 + time * 1.5) * influence * this.config.windSpeed * 0.4;
                break;

            case 'airfoil':
            case 'wing':
                // 에어포일의 양력 효과
                const attackAngle = (this.config.objectRotation || 0) * Math.PI / 180;
                const liftCoeff = 0.8 * Math.sin(attackAngle);
                const liftForce = influence * this.config.windSpeed * liftCoeff;
                vy = liftForce * 0.7;
                
                // 날개 끝 와류
                if (Math.abs(dz) > characteristicLength * 0.3) {
                    const tipVortex = Math.sign(dz) * influence * this.config.windSpeed * 0.3;
                    vy += tipVortex * Math.cos(dx * 0.2 + time);
                    vz -= tipVortex * 0.5;
                }
                break;

            case 'building':
                // 건물 주변의 복잡한 와류
                const buildingWake = influence * turbulentIntensity;
                vy = Math.sin(dx * 0.2 + time * 0.5) * buildingWake * this.config.windSpeed * 0.6;
                vz = Math.cos(dy * 0.15 + time * 0.3) * buildingWake * this.config.windSpeed * 0.5;
                
                // 빌딩 후류의 다운워시
                if (dy > characteristicLength * 0.3) {
                    vy -= influence * this.config.windSpeed * 0.2;
                }
                break;

            default:
                // 일반적인 후류 패턴
                vy = Math.sin(dx * 0.4 + time) * influence * this.config.windSpeed * 0.4 * turbulentIntensity;
                vz = Math.cos(dy * 0.3 + time * 0.7) * influence * this.config.windSpeed * 0.3;
        }

        // 난류 모델에 따른 조정
        const turbulenceAdjustment = this.getTurbulenceModelAdjustment(time, dx, dy, dz, influence);
        vy += turbulenceAdjustment.vy;
        vz += turbulenceAdjustment.vz;

        return { vy, vz };
    }

    /**
     * 난류 모델별 조정
     */
    getTurbulenceModelAdjustment(time, dx, dy, dz, influence) {
        const distance = Math.sqrt(dx*dx + dy*dy + dz*dz);
        let vy = 0, vz = 0;

        switch(this.config.turbulenceModel) {
            case 'k-epsilon':
                vy = Math.sin(time * 2 + distance * 0.5) * influence * this.config.windSpeed * 0.4;
                vz = Math.cos(time * 1.5 + dy * 0.3) * influence * this.config.windSpeed * 0.3;
                break;
                
            case 'k-omega':
                vy = Math.sin(time * 3 + distance * 0.3) * influence * this.config.windSpeed * 0.35;
                vz = Math.cos(time * 2.2 + dz * 0.25) * influence * this.config.windSpeed * 0.25;
                break;
                
            case 'sst':
                // SST 모델 - k-epsilon과 k-omega의 혼합
                const blendFactor = Math.min(distance / 10, 1);
                vy = Math.sin(time * 2.5 + distance * 0.4) * influence * this.config.windSpeed * (0.35 + 0.05 * blendFactor);
                vz = Math.cos(time * 1.8 + dy * 0.28) * influence * this.config.windSpeed * (0.25 + 0.05 * blendFactor);
                break;
                
            case 'les':
                // LES - 높은 주파수 난류
                vy = (Math.random() - 0.5) * influence * this.config.windSpeed * 0.6;
                vz = (Math.random() - 0.5) * influence * this.config.windSpeed * 0.5;
                break;
                
            case 'dns':
                // DNS - 매우 높은 주파수 난류
                vy = (Math.random() - 0.5) * influence * this.config.windSpeed * 0.8;
                vz = (Math.random() - 0.5) * influence * this.config.windSpeed * 0.7;
                break;
        }

        return { vy, vz };
    }

    /**
     * 경계층 효과 계산
     */
    calculateBoundaryLayerEffect(y) {
        const wallDistance = Math.abs(y + this.config.tunnelSize.height/2);
        const boundaryLayerThickness = 2 * (1 + this.config.surfaceRoughness * 5);
        
        if (wallDistance < boundaryLayerThickness) {
            // 1/7 법칙
            return 0.3 + 0.7 * Math.pow(wallDistance / boundaryLayerThickness, 1/7);
        }
        
        return 1.0;
    }

    /**
     * 난류 추가
     */
    addTurbulence() {
        const turbulence = this.config.turbulenceIntensity * this.config.windSpeed;
        return {
            x: (Math.random() - 0.5) * turbulence * 0.5,
            y: (Math.random() - 0.5) * turbulence,
            z: (Math.random() - 0.5) * turbulence
        };
    }

    /**
     * 객체 내부 판정
     */
    isInsideObject(dx, dy, dz, objectType, scale) {
        switch(objectType) {
            case 'ahmed':
            case 'car':
            case 'building':
                return Math.abs(dx) < 3 * scale &&
                       Math.abs(dy) < 1.5 * scale &&
                       Math.abs(dz) < 2 * scale;
                       
            case 'cylinder':
                const radialDist = Math.sqrt(dy*dy + dz*dz);
                return radialDist < 2 * scale && Math.abs(dx) < 4 * scale;
                
            case 'sphere':
                const sphereDist = Math.sqrt(dx*dx + dy*dy + dz*dz);
                return sphereDist < 3 * scale;
                
            case 'airfoil':
            case 'wing':
                return Math.abs(dx) < 4 * scale &&
                       Math.abs(dy) < 0.4 * scale &&
                       Math.abs(dz) < 1 * scale;
                       
            default:
                return false;
        }
    }

    /**
     * 특성 길이 계산
     */
    getCharacteristicLength(objectType, scale) {
        const baseLengths = {
            ahmed: 5,
            cylinder: 4,
            sphere: 6,
            airfoil: 8,
            car: 8,
            building: 6,
            wing: 12,
            aircraft: 12
        };
        
        return (baseLengths[objectType] || 5) * scale;
    }

    /**
     * 현재 객체 설정
     */
    setCurrentObject(object, objectType) {
        this.currentObject = object;
        this.currentObjectType = objectType;
    }

    /**
     * 설정 업데이트
     */
    updateConfig(newConfig) {
        Object.assign(this.config, newConfig);
    }
}