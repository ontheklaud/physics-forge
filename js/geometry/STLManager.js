import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';

/**
 * STL 파일 로딩 및 관리 모듈
 */
export class STLManager {
    constructor() {
        this.loader = new STLLoader();
        this.currentGeometry = null;
        this.currentMesh = null;
    }

    /**
     * STL 파일 로드
     */
    async loadSTLFile(file) {
        console.log(`📁 STL 파일 로딩: ${file.name}`);
        
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = (event) => {
                try {
                    const arrayBuffer = event.target.result;
                    const geometry = this.loader.parse(arrayBuffer);

                    // 지오메트리 정규화
                    this.normalizeGeometry(geometry);

                    // 머티리얼 생성
                    const material = new THREE.MeshPhongMaterial({
                        color: 0x4488ff,
                        transparent: true,
                        opacity: 0.9,
                        shininess: 50
                    });

                    // 메시 생성
                    const mesh = new THREE.Mesh(geometry, material);
                    mesh.castShadow = true;
                    mesh.receiveShadow = true;

                    this.currentGeometry = geometry;
                    this.currentMesh = mesh;

                    console.log('✅ STL 파일 로딩 완료');
                    resolve({
                        geometry,
                        mesh,
                        fileName: file.name
                    });

                } catch (error) {
                    console.error('❌ STL 파일 로딩 실패:', error);
                    reject(error);
                }
            };

            reader.onerror = () => {
                reject(new Error('파일 읽기 실패'));
            };

            reader.readAsArrayBuffer(file);
        });
    }

    /**
     * 지오메트리 정규화
     */
    normalizeGeometry(geometry) {
        geometry.computeBoundingBox();
        geometry.computeVertexNormals();

        const bbox = geometry.boundingBox;
        const center = bbox.getCenter(new THREE.Vector3());
        const size = bbox.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);

        // 스케일링 (최대 10 단위로 정규화)
        const scale = 10 / maxDim;
        geometry.scale(scale, scale, scale);
        geometry.translate(-center.x * scale, -center.y * scale, -center.z * scale);
    }

    /**
     * 현재 지오메트리 가져오기
     */
    getCurrentGeometry() {
        return this.currentGeometry;
    }

    /**
     * 현재 메시 가져오기
     */
    getCurrentMesh() {
        return this.currentMesh;
    }

    /**
     * 정리
     */
    dispose() {
        if (this.currentGeometry) {
            this.currentGeometry.dispose();
            this.currentGeometry = null;
        }
        
        if (this.currentMesh) {
            if (this.currentMesh.material) {
                this.currentMesh.material.dispose();
            }
            this.currentMesh = null;
        }
    }
}