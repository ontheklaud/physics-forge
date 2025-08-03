import * as THREE from 'three';

/**
 * 메시 분석 도구
 * STL 파일 및 지오메트리의 품질을 분석
 */
export class MeshAnalyzer {
    /**
     * 지오메트리 분석
     */
    static analyze(geometry) {
        const vertices = geometry.attributes.position.array;
        const vertexCount = vertices.length / 3;

        // 바운딩 박스 계산
        geometry.computeBoundingBox();
        const bbox = geometry.boundingBox;
        const size = {
            x: bbox.max.x - bbox.min.x,
            y: bbox.max.y - bbox.min.y,
            z: bbox.max.z - bbox.min.z
        };

        // 표면적 및 부피 근사 계산
        const surfaceArea = this.calculateSurfaceArea(geometry);
        const volume = this.calculateVolume(geometry);

        // 메시 품질 분석
        const quality = this.assessMeshQuality(geometry);

        return {
            vertexCount,
            faceCount: vertexCount / 3,
            surfaceArea: surfaceArea.toFixed(2),
            volume: volume.toFixed(2),
            boundingBox: size,
            quality
        };
    }

    /**
     * 표면적 계산
     */
    static calculateSurfaceArea(geometry) {
        const vertices = geometry.attributes.position.array;
        let area = 0;

        for (let i = 0; i < vertices.length; i += 9) {
            const v1 = new THREE.Vector3(vertices[i], vertices[i+1], vertices[i+2]);
            const v2 = new THREE.Vector3(vertices[i+3], vertices[i+4], vertices[i+5]);
            const v3 = new THREE.Vector3(vertices[i+6], vertices[i+7], vertices[i+8]);

            const edge1 = v2.clone().sub(v1);
            const edge2 = v3.clone().sub(v1);
            const cross = edge1.cross(edge2);
            area += cross.length() * 0.5;
        }

        return area;
    }

    /**
     * 부피 계산 (근사)
     */
    static calculateVolume(geometry) {
        // 간단한 부피 근사 (볼록 껍질 기반)
        const bbox = geometry.boundingBox;
        return (bbox.max.x - bbox.min.x) *
               (bbox.max.y - bbox.min.y) *
               (bbox.max.z - bbox.min.z) * 0.5; // 근사값
    }

    /**
     * 메시 품질 평가
     */
    static assessMeshQuality(geometry) {
        const vertices = geometry.attributes.position.array;
        let aspectRatios = [];

        for (let i = 0; i < vertices.length; i += 9) {
            const v1 = new THREE.Vector3(vertices[i], vertices[i+1], vertices[i+2]);
            const v2 = new THREE.Vector3(vertices[i+3], vertices[i+4], vertices[i+5]);
            const v3 = new THREE.Vector3(vertices[i+6], vertices[i+7], vertices[i+8]);

            const a = v1.distanceTo(v2);
            const b = v2.distanceTo(v3);
            const c = v3.distanceTo(v1);

            const maxEdge = Math.max(a, b, c);
            const minEdge = Math.min(a, b, c);
            
            if (minEdge > 0) {
                aspectRatios.push(maxEdge / minEdge);
            }
        }

        if (aspectRatios.length === 0) return '분석 불가';

        const avgAspectRatio = aspectRatios.reduce((a, b) => a + b, 0) / aspectRatios.length;

        if (avgAspectRatio < 2) return '우수';
        if (avgAspectRatio < 4) return '양호';
        if (avgAspectRatio < 8) return '보통';
        return '개선 필요';
    }

    /**
     * 상세 분석 리포트 생성
     */
    static generateDetailedReport(geometry) {
        const basicAnalysis = this.analyze(geometry);
        
        return {
            ...basicAnalysis,
            timestamp: new Date().toISOString(),
            recommendations: this.generateRecommendations(basicAnalysis),
            metrics: {
                densityScore: this.calculateDensityScore(basicAnalysis),
                qualityScore: this.calculateQualityScore(basicAnalysis.quality)
            }
        };
    }

    /**
     * 개선 권장사항 생성
     */
    static generateRecommendations(analysis) {
        const recommendations = [];

        if (analysis.faceCount > 100000) {
            recommendations.push('메시 최적화: 면의 수가 많습니다. 데시메이션을 고려하세요.');
        }

        if (analysis.quality === '개선 필요') {
            recommendations.push('메시 품질: 삼각형의 종횡비가 높습니다. 리메싱을 권장합니다.');
        }

        if (analysis.faceCount < 1000) {
            recommendations.push('세부 사항: 메시 해상도가 낮을 수 있습니다.');
        }

        return recommendations;
    }

    /**
     * 밀도 점수 계산
     */
    static calculateDensityScore(analysis) {
        const volume = parseFloat(analysis.volume);
        const faceCount = analysis.faceCount;
        
        if (volume === 0) return 0;
        
        const density = faceCount / volume;
        
        // 정규화된 점수 (0-100)
        return Math.min(Math.max((density / 1000) * 100, 0), 100);
    }

    /**
     * 품질 점수 계산
     */
    static calculateQualityScore(quality) {
        const scores = {
            '우수': 95,
            '양호': 80,
            '보통': 60,
            '개선 필요': 30,
            '분석 불가': 0
        };
        
        return scores[quality] || 0;
    }
}