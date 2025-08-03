/**
 * 성능 통계 모니터링 모듈
 * FPS 및 기타 성능 지표를 추적하고 표시
 */
export class Stats {
    constructor(config = {}) {
        this.config = {
            updateInterval: config.updateInterval || 1000, // 1초마다 업데이트
            displayElement: config.displayElement || null,
            particleCount: config.particleCount || 0,
            ...config
        };

        this.frameCount = 0;
        this.lastTime = performance.now();
        this.fps = 60;
        this.frameTime = 0;
        this.minFps = Infinity;
        this.maxFps = 0;
        
        // 추가 통계
        this.updateCount = 0;
        this.averageFps = 0;
        this.totalFrames = 0;
        
        // 성능 기록
        this.performanceHistory = [];
        this.historySize = 60; // 최근 60개 샘플 저장
    }

    /**
     * 프레임 업데이트
     */
    update() {
        this.frameCount++;
        this.totalFrames++;
        
        const now = performance.now();
        const delta = now - this.lastTime;
        
        if (delta >= this.config.updateInterval) {
            // FPS 계산
            this.fps = Math.round((this.frameCount * 1000) / delta);
            this.frameTime = delta / this.frameCount;
            
            // 최소/최대 FPS 추적
            if (this.fps < this.minFps) this.minFps = this.fps;
            if (this.fps > this.maxFps) this.maxFps = this.fps;
            
            // 평균 FPS 계산
            this.updateCount++;
            this.averageFps = ((this.averageFps * (this.updateCount - 1)) + this.fps) / this.updateCount;
            
            // 성능 기록 저장
            this.recordPerformance({
                fps: this.fps,
                frameTime: this.frameTime,
                timestamp: now
            });
            
            // 디스플레이 업데이트
            this.updateDisplay();
            
            // 리셋
            this.frameCount = 0;
            this.lastTime = now;
        }
    }

    /**
     * 성능 기록 저장
     */
    recordPerformance(data) {
        this.performanceHistory.push(data);
        
        // 히스토리 크기 제한
        if (this.performanceHistory.length > this.historySize) {
            this.performanceHistory.shift();
        }
    }

    /**
     * 디스플레이 업데이트
     */
    updateDisplay() {
        if (this.config.displayElement) {
            const element = document.getElementById(this.config.displayElement);
            if (element) {
                element.textContent = this.getStatsText();
            }
        }
    }

    /**
     * 통계 텍스트 생성
     */
    getStatsText() {
        return `파티클: ${this.config.particleCount} | FPS: ${this.fps}`;
    }

    /**
     * 상세 통계 텍스트 생성
     */
    getDetailedStatsText() {
        return `FPS: ${this.fps} (평균: ${Math.round(this.averageFps)}, 최소: ${this.minFps}, 최대: ${this.maxFps}) | 프레임시간: ${this.frameTime.toFixed(2)}ms`;
    }

    /**
     * 성능 보고서 생성
     */
    generateReport() {
        const report = {
            current: {
                fps: this.fps,
                frameTime: this.frameTime
            },
            average: {
                fps: Math.round(this.averageFps),
                frameTime: 1000 / this.averageFps
            },
            range: {
                minFps: this.minFps,
                maxFps: this.maxFps
            },
            totalFrames: this.totalFrames,
            uptime: (performance.now() / 1000).toFixed(2) + 's',
            history: this.performanceHistory
        };
        
        return report;
    }

    /**
     * 성능 경고 확인
     */
    checkPerformanceWarnings() {
        const warnings = [];
        
        if (this.fps < 30) {
            warnings.push({
                level: 'critical',
                message: 'FPS가 30 미만입니다. 성능 최적화가 필요합니다.'
            });
        } else if (this.fps < 45) {
            warnings.push({
                level: 'warning',
                message: 'FPS가 45 미만입니다. 일부 설정을 낮추는 것을 고려하세요.'
            });
        }
        
        if (this.frameTime > 33.33) {
            warnings.push({
                level: 'warning',
                message: '프레임 시간이 33ms를 초과합니다.'
            });
        }
        
        return warnings;
    }

    /**
     * 파티클 수 업데이트
     */
    setParticleCount(count) {
        this.config.particleCount = count;
    }

    /**
     * 통계 리셋
     */
    reset() {
        this.frameCount = 0;
        this.fps = 60;
        this.frameTime = 0;
        this.minFps = Infinity;
        this.maxFps = 0;
        this.updateCount = 0;
        this.averageFps = 0;
        this.totalFrames = 0;
        this.performanceHistory = [];
        this.lastTime = performance.now();
    }

    /**
     * 성능 히스토리 가져오기
     */
    getPerformanceHistory() {
        return this.performanceHistory;
    }

    /**
     * 평균 성능 계산
     */
    getAveragePerformance(sampleCount = 10) {
        const recentSamples = this.performanceHistory.slice(-sampleCount);
        
        if (recentSamples.length === 0) {
            return { fps: 0, frameTime: 0 };
        }
        
        const avgFps = recentSamples.reduce((sum, sample) => sum + sample.fps, 0) / recentSamples.length;
        const avgFrameTime = recentSamples.reduce((sum, sample) => sum + sample.frameTime, 0) / recentSamples.length;
        
        return {
            fps: Math.round(avgFps),
            frameTime: avgFrameTime.toFixed(2)
        };
    }
}