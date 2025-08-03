/**
 * 브라우저용 STL 최적화 라이브러리
 * 큰 STL 파일을 클라이언트 사이드에서 실시간으로 최적화
 */

class BrowserSTLOptimizer {
    constructor() {
        this.worker = null;
        this.initializeWorker();
    }

    initializeWorker() {
        // Web Worker를 사용하여 메인 스레드 블로킹 방지
        const workerCode = `
            class STLOptimizer {
                static simplifyMesh(vertices, faces, targetFaceCount) {
                    if (faces.length <= targetFaceCount) {
                        return { vertices, faces };
                    }

                    // Quadric Error Metrics 간소화 버전
                    const quadrics = new Map();
                    const edges = new Map();
                    
                    // 1. 각 정점의 quadric 계산
                    for (let i = 0; i < faces.length; i++) {
                        const face = faces[i];
                        const v1 = vertices[face[0]];
                        const v2 = vertices[face[1]];
                        const v3 = vertices[face[2]];
                        
                        // 면의 평면 방정식 계산
                        const normal = this.calculateNormal(v1, v2, v3);
                        const d = -(normal[0] * v1[0] + normal[1] * v1[1] + normal[2] * v1[2]);
                        const plane = [normal[0], normal[1], normal[2], d];
                        
                        // 각 정점에 quadric 누적
                        for (let j = 0; j < 3; j++) {
                            const vertexIndex = face[j];
                            if (!quadrics.has(vertexIndex)) {
                                quadrics.set(vertexIndex, this.createQuadric());
                            }
                            this.addPlaneToQuadric(quadrics.get(vertexIndex), plane);
                        }
                    }
                    
                    // 2. 엣지 생성 및 오류 계산
                    const edgeList = [];
                    const edgeSet = new Set();
                    
                    for (let i = 0; i < faces.length; i++) {
                        const face = faces[i];
                        for (let j = 0; j < 3; j++) {
                            const v1 = face[j];
                            const v2 = face[(j + 1) % 3];
                            const edgeKey = v1 < v2 ? \`\${v1}-\${v2}\` : \`\${v2}-\${v1}\`;
                            
                            if (!edgeSet.has(edgeKey)) {
                                edgeSet.add(edgeKey);
                                const error = this.calculateEdgeError(
                                    vertices[v1], vertices[v2], 
                                    quadrics.get(v1), quadrics.get(v2)
                                );
                                edgeList.push({ v1, v2, error, key: edgeKey });
                            }
                        }
                    }
                    
                    // 3. 오류가 작은 엣지부터 제거
                    edgeList.sort((a, b) => a.error - b.error);
                    
                    const newVertices = [...vertices];
                    const newFaces = [];
                    const removedVertices = new Set();
                    
                    let collapsedEdges = 0;
                    const maxCollapses = faces.length - targetFaceCount;
                    
                    for (const edge of edgeList) {
                        if (collapsedEdges >= maxCollapses) break;
                        
                        const { v1, v2 } = edge;
                        if (removedVertices.has(v1) || removedVertices.has(v2)) continue;
                        
                        // 엣지 축약: v2를 v1으로 병합
                        const newPos = this.calculateOptimalPosition(
                            newVertices[v1], newVertices[v2],
                            quadrics.get(v1), quadrics.get(v2)
                        );
                        
                        newVertices[v1] = newPos;
                        removedVertices.add(v2);
                        collapsedEdges++;
                    }
                    
                    // 4. 새로운 면 생성 (제거되지 않은 정점만 사용)
                    for (const face of faces) {
                        if (!face.some(v => removedVertices.has(v))) {
                            newFaces.push(face);
                        }
                    }
                    
                    return { vertices: newVertices, faces: newFaces };
                }
                
                static calculateNormal(v1, v2, v3) {
                    const edge1 = [v2[0] - v1[0], v2[1] - v1[1], v2[2] - v1[2]];
                    const edge2 = [v3[0] - v1[0], v3[1] - v1[1], v3[2] - v1[2]];
                    
                    const normal = [
                        edge1[1] * edge2[2] - edge1[2] * edge2[1],
                        edge1[2] * edge2[0] - edge1[0] * edge2[2],
                        edge1[0] * edge2[1] - edge1[1] * edge2[0]
                    ];
                    
                    const length = Math.sqrt(normal[0]**2 + normal[1]**2 + normal[2]**2);
                    return length > 0 ? [normal[0]/length, normal[1]/length, normal[2]/length] : [0, 0, 1];
                }
                
                static createQuadric() {
                    return new Array(10).fill(0); // 4x4 대칭 행렬을 1차원 배열로 표현
                }
                
                static addPlaneToQuadric(quadric, plane) {
                    const [a, b, c, d] = plane;
                    
                    quadric[0] += a * a;  // a²
                    quadric[1] += a * b;  // ab
                    quadric[2] += a * c;  // ac
                    quadric[3] += a * d;  // ad
                    quadric[4] += b * b;  // b²
                    quadric[5] += b * c;  // bc
                    quadric[6] += b * d;  // bd
                    quadric[7] += c * c;  // c²
                    quadric[8] += c * d;  // cd
                    quadric[9] += d * d;  // d²
                }
                
                static calculateEdgeError(v1, v2, q1, q2) {
                    // 중점에서의 quadric error 계산
                    const midpoint = [
                        (v1[0] + v2[0]) / 2,
                        (v1[1] + v2[1]) / 2,
                        (v1[2] + v2[2]) / 2
                    ];
                    
                    const combinedQuadric = q1.map((val, i) => val + q2[i]);
                    return this.evaluateQuadric(combinedQuadric, midpoint);
                }
                
                static calculateOptimalPosition(v1, v2, q1, q2) {
                    // 간단화: 중점 사용 (실제로는 quadric의 최소값을 구해야 함)
                    return [
                        (v1[0] + v2[0]) / 2,
                        (v1[1] + v2[1]) / 2,
                        (v1[2] + v2[2]) / 2
                    ];
                }
                
                static evaluateQuadric(quadric, vertex) {
                    const [x, y, z] = vertex;
                    return quadric[0] * x * x + 2 * quadric[1] * x * y + 2 * quadric[2] * x * z + 
                           2 * quadric[3] * x + quadric[4] * y * y + 2 * quadric[5] * y * z + 
                           2 * quadric[6] * y + quadric[7] * z * z + 2 * quadric[8] * z + quadric[9];
                }
                
                static uniformSampling(vertices, faces, targetFaceCount) {
                    if (faces.length <= targetFaceCount) {
                        return { vertices, faces };
                    }
                    
                    // 균등 샘플링
                    const samplingRatio = targetFaceCount / faces.length;
                    const sampledFaces = [];
                    
                    for (let i = 0; i < faces.length; i += Math.floor(1 / samplingRatio)) {
                        if (sampledFaces.length >= targetFaceCount) break;
                        sampledFaces.push(faces[i]);
                    }
                    
                    return { vertices, faces: sampledFaces };
                }
                
                static adaptiveSampling(vertices, faces, targetFaceCount) {
                    if (faces.length <= targetFaceCount) {
                        return { vertices, faces };
                    }
                    
                    // 면적 기반 적응적 샘플링
                    const faceData = faces.map((face, index) => {
                        const v1 = vertices[face[0]];
                        const v2 = vertices[face[1]];
                        const v3 = vertices[face[2]];
                        
                        // 면적 계산
                        const edge1 = [v2[0] - v1[0], v2[1] - v1[1], v2[2] - v1[2]];
                        const edge2 = [v3[0] - v1[0], v3[1] - v1[1], v3[2] - v1[2]];
                        const cross = [
                            edge1[1] * edge2[2] - edge1[2] * edge2[1],
                            edge1[2] * edge2[0] - edge1[0] * edge2[2],
                            edge1[0] * edge2[1] - edge1[1] * edge2[0]
                        ];
                        const area = 0.5 * Math.sqrt(cross[0]**2 + cross[1]**2 + cross[2]**2);
                        
                        return { face, area, index };
                    });
                    
                    // 면적에 따라 정렬 (큰 면적부터)
                    faceData.sort((a, b) => b.area - a.area);
                    
                    // 상위 면들 선택
                    const selectedFaces = faceData.slice(0, targetFaceCount).map(data => data.face);
                    
                    return { vertices, faces: selectedFaces };
                }
            }
            
            self.onmessage = function(e) {
                const { vertices, faces, targetFaceCount, method, id } = e.data;
                
                let result;
                switch (method) {
                    case 'quadric':
                        result = STLOptimizer.simplifyMesh(vertices, faces, targetFaceCount);
                        break;
                    case 'uniform':
                        result = STLOptimizer.uniformSampling(vertices, faces, targetFaceCount);
                        break;
                    case 'adaptive':
                        result = STLOptimizer.adaptiveSampling(vertices, faces, targetFaceCount);
                        break;
                    default:
                        result = STLOptimizer.uniformSampling(vertices, faces, targetFaceCount);
                }
                
                self.postMessage({
                    id,
                    vertices: result.vertices,
                    faces: result.faces,
                    originalFaceCount: faces.length,
                    optimizedFaceCount: result.faces.length
                });
            };
        `;

        const blob = new Blob([workerCode], { type: 'application/javascript' });
        this.worker = new Worker(URL.createObjectURL(blob));
    }

    /**
     * STL 지오메트리를 비동기적으로 최적화
     * @param {THREE.BufferGeometry} geometry - Three.js 지오메트리
     * @param {number} targetFaceCount - 목표 면 수
     * @param {string} method - 최적화 방법 ('uniform', 'quadric', 'adaptive')
     * @param {function} progressCallback - 진행 상황 콜백
     * @returns {Promise<THREE.BufferGeometry>} 최적화된 지오메트리
     */
    async optimizeGeometry(geometry, targetFaceCount = 5000, method = 'uniform', progressCallback = null) {
        return new Promise((resolve, reject) => {
            // 지오메트리를 정점과 면으로 변환
            const vertices = [];
            const faces = [];
            
            const positionAttribute = geometry.attributes.position;
            const indexAttribute = geometry.index;
            
            // 정점 추출
            for (let i = 0; i < positionAttribute.count; i++) {
                vertices.push([
                    positionAttribute.getX(i),
                    positionAttribute.getY(i),
                    positionAttribute.getZ(i)
                ]);
            }
            
            // 면 추출
            if (indexAttribute) {
                for (let i = 0; i < indexAttribute.count; i += 3) {
                    faces.push([
                        indexAttribute.getX(i),
                        indexAttribute.getX(i + 1),
                        indexAttribute.getX(i + 2)
                    ]);
                }
            } else {
                for (let i = 0; i < positionAttribute.count; i += 3) {
                    faces.push([i, i + 1, i + 2]);
                }
            }

            const id = Date.now();
            
            // Worker에 작업 전송
            this.worker.postMessage({
                id,
                vertices,
                faces,
                targetFaceCount,
                method
            });

            // 진행 상황 시뮬레이션
            if (progressCallback) {
                const progressInterval = setInterval(() => {
                    const progress = Math.min(Math.random() * 0.1 + 0.1, 0.9);
                    progressCallback(progress);
                }, 100);

                const cleanup = () => clearInterval(progressInterval);
                this.worker.addEventListener('message', cleanup, { once: true });
            }

            // 결과 처리
            const handleMessage = (e) => {
                if (e.data.id === id) {
                    this.worker.removeEventListener('message', handleMessage);
                    
                    if (progressCallback) {
                        progressCallback(1.0);
                    }

                    try {
                        const optimizedGeometry = this.createThreeGeometry(e.data.vertices, e.data.faces);
                        resolve({
                            geometry: optimizedGeometry,
                            stats: {
                                originalFaces: e.data.originalFaceCount,
                                optimizedFaces: e.data.optimizedFaceCount,
                                reductionRatio: ((e.data.originalFaceCount - e.data.optimizedFaceCount) / e.data.originalFaceCount * 100).toFixed(1)
                            }
                        });
                    } catch (error) {
                        reject(error);
                    }
                }
            };

            this.worker.addEventListener('message', handleMessage);

            // 타임아웃 설정
            setTimeout(() => {
                this.worker.removeEventListener('message', handleMessage);
                reject(new Error('최적화 시간 초과'));
            }, 30000);
        });
    }

    /**
     * 정점과 면 데이터로부터 Three.js 지오메트리 생성
     */
    createThreeGeometry(vertices, faces) {
        const geometry = new THREE.BufferGeometry();
        
        // 면에서 사용되는 정점만 추출
        const usedVertices = new Set();
        faces.forEach(face => {
            face.forEach(vertexIndex => usedVertices.add(vertexIndex));
        });
        
        const newVertices = [];
        const vertexMapping = new Map();
        let newIndex = 0;
        
        // 정점 재정렬
        for (const oldIndex of usedVertices) {
            vertexMapping.set(oldIndex, newIndex);
            newVertices.push(...vertices[oldIndex]);
            newIndex++;
        }
        
        // 면 인덱스 업데이트
        const newFaces = [];
        faces.forEach(face => {
            newFaces.push(
                vertexMapping.get(face[0]),
                vertexMapping.get(face[1]),
                vertexMapping.get(face[2])
            );
        });
        
        // Three.js 지오메트리 설정
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(newVertices, 3));
        geometry.setIndex(newFaces);
        geometry.computeVertexNormals();
        geometry.computeBoundingBox();
        
        return geometry;
    }

    /**
     * 메시 품질 분석
     */
    analyzeMeshQuality(geometry) {
        const positionAttribute = geometry.attributes.position;
        const indexAttribute = geometry.index;
        
        const aspectRatios = [];
        const faceAreas = [];
        
        for (let i = 0; i < indexAttribute.count; i += 3) {
            const i1 = indexAttribute.getX(i);
            const i2 = indexAttribute.getX(i + 1);
            const i3 = indexAttribute.getX(i + 2);
            
            const v1 = new THREE.Vector3().fromBufferAttribute(positionAttribute, i1);
            const v2 = new THREE.Vector3().fromBufferAttribute(positionAttribute, i2);
            const v3 = new THREE.Vector3().fromBufferAttribute(positionAttribute, i3);
            
            // 면적 계산
            const edge1 = v2.clone().sub(v1);
            const edge2 = v3.clone().sub(v1);
            const area = edge1.cross(edge2).length() * 0.5;
            faceAreas.push(area);
            
            // 종횡비 계산
            const a = v1.distanceTo(v2);
            const b = v2.distanceTo(v3);
            const c = v3.distanceTo(v1);
            
            const maxEdge = Math.max(a, b, c);
            const minEdge = Math.min(a, b, c);
            const aspectRatio = minEdge > 0 ? maxEdge / minEdge : Infinity;
            
            if (aspectRatio !== Infinity) {
                aspectRatios.push(aspectRatio);
            }
        }
        
        return {
            faceCount: indexAttribute.count / 3,
            vertexCount: positionAttribute.count,
            averageAspectRatio: aspectRatios.reduce((a, b) => a + b, 0) / aspectRatios.length,
            maxAspectRatio: Math.max(...aspectRatios),
            averageFaceArea: faceAreas.reduce((a, b) => a + b, 0) / faceAreas.length,
            totalSurfaceArea: faceAreas.reduce((a, b) => a + b, 0)
        };
    }

    /**
     * 실시간 LOD (Level of Detail) 계산
     */
    calculateLOD(geometry, camera, object) {
        // 카메라로부터의 거리 기반 LOD
        const distance = camera.position.distanceTo(object.position);
        const boundingSphere = geometry.boundingSphere;
        
        if (!boundingSphere) {
            geometry.computeBoundingSphere();
        }
        
        const radius = geometry.boundingSphere.radius;
        const screenSize = (radius / distance) * camera.zoom;
        
        // 화면 크기에 따른 적정 면 수 계산
        let targetFaces;
        if (screenSize > 0.5) {
            targetFaces = 10000; // 가까이: 고품질
        } else if (screenSize > 0.1) {
            targetFaces = 5000;  // 중간: 중품질
        } else {
            targetFaces = 1000;  // 멀리: 저품질
        }
        
        return targetFaces;
    }

    /**
     * Worker 정리
     */
    dispose() {
        if (this.worker) {
            this.worker.terminate();
            this.worker = null;
        }
    }
}

// 전역 최적화 인스턴스
window.BrowserSTLOptimizer = BrowserSTLOptimizer;

// 사용 예시 및 유틸리티 함수들
window.STLUtils = {
    /**
     * 파일 크기를 사람이 읽기 쉬운 형태로 변환
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },

    /**
     * 최적화 진행 상황 표시 UI
     */
    createProgressIndicator(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return null;

        const progressBar = document.createElement('div');
        progressBar.style.cssText = `
            width: 100%;
            height: 20px;
            background: #f0f0f0;
            border-radius: 10px;
            overflow: hidden;
            margin: 10px 0;
        `;

        const progressFill = document.createElement('div');
        progressFill.style.cssText = `
            height: 100%;
            background: linear-gradient(90deg, #4CAF50, #45a049);
            width: 0%;
            transition: width 0.3s ease;
        `;

        const progressText = document.createElement('div');
        progressText.style.cssText = `
            text-align: center;
            font-size: 12px;
            margin-top: 5px;
        `;
        progressText.textContent = '준비 중...';

        progressBar.appendChild(progressFill);
        container.appendChild(progressBar);
        container.appendChild(progressText);

        return {
            update: (progress, text) => {
                progressFill.style.width = `${progress * 100}%`;
                progressText.textContent = text || `${(progress * 100).toFixed(1)}% 완료`;
            },
            remove: () => {
                container.removeChild(progressBar);
                container.removeChild(progressText);
            }
        };
    },

    /**
     * 자동 LOD 관리자
     */
    createLODManager(scene, camera, optimizer) {
        const lodObjects = new Map();
        let lastUpdate = 0;
        
        return {
            addObject: (object, originalGeometry) => {
                lodObjects.set(object, {
                    original: originalGeometry,
                    current: originalGeometry,
                    lastLOD: -1
                });
            },
            
            update: () => {
                const now = performance.now();
                if (now - lastUpdate < 1000) return; // 1초마다 업데이트
                lastUpdate = now;
                
                lodObjects.forEach(async (data, object) => {
                    const targetFaces = optimizer.calculateLOD(data.original, camera, object);
                    
                    if (Math.abs(targetFaces - data.lastLOD) > 500) {
                        data.lastLOD = targetFaces;
                        
                        try {
                            const result = await optimizer.optimizeGeometry(
                                data.original, 
                                targetFaces, 
                                'uniform'
                            );
                            
                            object.geometry.dispose();
                            object.geometry = result.geometry;
                            data.current = result.geometry;
                        } catch (error) {
                            console.warn('LOD 업데이트 실패:', error);
                        }
                    }
                });
            }
        };
    }
};

export { BrowserSTLOptimizer };