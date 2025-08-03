import * as THREE from 'three';

/**
 * 색상 모드 계산 모듈
 * 다양한 물리량에 따른 색상 매핑을 제공
 */
export class ColorModes {
    /**
     * 색상 강도 설정
     */
    static intensity = 1.0;

    /**
     * 속도 기반 색상
     */
    static velocity(speed, windSpeed, intensity = ColorModes.intensity) {
        const normalizedSpeed = Math.min(speed / (windSpeed * 1.8), 1);
        return {
            r: normalizedSpeed * intensity,
            g: (1 - normalizedSpeed * 0.6) * intensity,
            b: 0.4 * intensity
        };
    }

    /**
     * 압력 기반 색상
     */
    static pressure(speed, windSpeed, intensity = ColorModes.intensity) {
        const normalizedSpeed = Math.min(speed / (windSpeed * 1.8), 1);
        const pressure = 1 - normalizedSpeed;
        return {
            r: pressure * 0.4 * intensity,
            g: 0.6 * intensity,
            b: pressure * intensity
        };
    }

    /**
     * 와도(Vorticity) 기반 색상
     */
    static vorticity(position, speed, windSpeed, intensity = ColorModes.intensity) {
        const normalizedSpeed = Math.min(speed / (windSpeed * 1.8), 1);
        
        // v1 style vorticity calculation
        const vort = Math.abs(Math.sin(position.x * 0.2) * Math.cos(position.z * 0.2)) * normalizedSpeed;
        
        return {
            r: vort * 0.8 * intensity,
            g: 0.4 * intensity,
            b: (1 - vort * 0.6) * intensity
        };
    }

    /**
     * 무지개 색상 (v1 전용)
     */
    static rainbow(speed, windSpeed, intensity = ColorModes.intensity) {
        const normalizedSpeed = Math.min(speed / (windSpeed * 1.8), 1);
        const hue = (normalizedSpeed * 300) / 360;
        const color = new THREE.Color().setHSL(hue, 1, 0.5);
        
        return {
            r: color.r * intensity,
            g: color.g * intensity,
            b: color.b * intensity
        };
    }

    /**
     * 온도 기반 색상 (v1 스타일)
     */
    static temperature(speed, windSpeed, intensity = ColorModes.intensity) {
        const normalizedSpeed = Math.min(speed / (windSpeed * 1.8), 1);
        const temp = normalizedSpeed;
        
        return {
            r: temp * intensity,
            g: (1 - Math.abs(temp - 0.5) * 2) * intensity,
            b: (1 - temp) * intensity
        };
    }

    /**
     * 난류 기반 색상 (v2 스타일)
     */
    static turbulence(position, speed, windSpeed, intensity = ColorModes.intensity) {
        const normalizedSpeed = Math.min(speed / (windSpeed * 1.8), 1);
        const turb = Math.abs(Math.sin(position.x * 0.1) * Math.cos(position.y * 0.1)) * normalizedSpeed;
        
        return {
            r: turb * intensity,
            g: 0.5 * intensity,
            b: (1 - turb) * intensity
        };
    }

    /**
     * ML 신뢰도 색상 (v2 전용)
     */
    static mlConfidence(confidence, intensity = ColorModes.intensity) {
        return {
            r: confidence * intensity,
            g: confidence * 0.8 * intensity,
            b: (1 - confidence) * intensity
        };
    }

    /**
     * 온도 분포 색상 (v2 스타일)
     */
    static temperatureDistribution(speed, windSpeed, intensity = ColorModes.intensity) {
        const normalizedSpeed = Math.min(speed / (windSpeed * 1.8), 1);
        const temp = normalizedSpeed * 0.7 + 0.3;
        
        return {
            r: temp * intensity,
            g: (1 - temp * 0.5) * intensity,
            b: (1 - temp) * intensity
        };
    }

    /**
     * 색상 모드별 계산 함수 가져오기
     */
    static getColorFunction(mode) {
        const colorFunctions = {
            'velocity': ColorModes.velocity,
            'pressure': ColorModes.pressure,
            'vorticity': ColorModes.vorticity,
            'rainbow': ColorModes.rainbow,
            'temperature': ColorModes.temperature,
            'turbulence': ColorModes.turbulence,
            'ml-confidence': ColorModes.mlConfidence,
            'temperature-distribution': ColorModes.temperatureDistribution
        };

        return colorFunctions[mode] || ColorModes.velocity;
    }

    /**
     * 통합 색상 계산 함수
     */
    static calculateColor(mode, speed, position, windSpeed, additionalParams = {}) {
        const colorFunc = ColorModes.getColorFunction(mode);
        
        // ML confidence 모드는 특별 처리
        if (mode === 'ml-confidence' && additionalParams.confidence !== undefined) {
            return colorFunc(additionalParams.confidence, additionalParams.intensity || ColorModes.intensity);
        }
        
        // 위치 정보가 필요한 모드들
        if (mode === 'vorticity' || mode === 'turbulence') {
            return colorFunc(position, speed, windSpeed, additionalParams.intensity || ColorModes.intensity);
        }
        
        // 기본 속도 기반 모드들
        return colorFunc(speed, windSpeed, additionalParams.intensity || ColorModes.intensity);
    }

    /**
     * 색상 강도 설정
     */
    static setIntensity(intensity) {
        ColorModes.intensity = intensity;
    }

    /**
     * 색상을 THREE.Color 객체로 변환
     */
    static toThreeColor(colorData) {
        return new THREE.Color(colorData.r, colorData.g, colorData.b);
    }

    /**
     * 색상에 에이징 효과 적용
     */
    static applyAgeFactor(color, ageFactor) {
        return {
            r: color.r * ageFactor,
            g: color.g * ageFactor,
            b: color.b * ageFactor
        };
    }
}