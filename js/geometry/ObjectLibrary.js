import * as THREE from 'three';

/**
 * 내장 객체 라이브러리
 * 다양한 기본 지오메트리를 생성하고 관리
 */
export class ObjectLibrary {
    /**
     * Ahmed Body 생성 (v1 스타일)
     */
    static createAhmedBodyV1(scale = 1.0) {
        const group = new THREE.Group();
        
        // 메인 바디
        const bodyGeometry = new THREE.BoxGeometry(5 * scale, 3 * scale, 6 * scale);
        const bodyMaterial = new THREE.MeshPhongMaterial({
            color: 0x666666,
            transparent: true,
            opacity: 0.92,
            shininess: 30,
            specular: 0x444444
        });
        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        group.add(body);

        // 후면 경사
        const rampGeometry = new THREE.ConeGeometry(1.8 * scale, 2.5 * scale, 6);
        const rampMaterial = new THREE.MeshPhongMaterial({
            color: 0x888888,
            transparent: true,
            opacity: 0.92,
            shininess: 30,
            specular: 0x444444
        });
        const ramp = new THREE.Mesh(rampGeometry, rampMaterial);
        ramp.position.set((5 * scale)/2 + 1.2 * scale, (3 * scale)/2, 0);
        ramp.rotation.z = -Math.PI/4;
        group.add(ramp);

        return group;
    }

    /**
     * Ahmed Body 생성 (v2 스타일)
     */
    static createAhmedBodyV2(scale = 1.0) {
        const group = new THREE.Group();

        // 메인 바디 (둥근 모서리)
        const mainBody = new THREE.BoxGeometry(8 * scale, 3 * scale, 4 * scale);
        const mainMesh = new THREE.Mesh(mainBody, new THREE.MeshPhongMaterial({
            color: 0x666666, transparent: true, opacity: 0.9
        }));
        group.add(mainMesh);

        // 프론트 노즈 (둥근 형태)
        const noseGeometry = new THREE.SphereGeometry(1.5 * scale, 16, 8, 0, Math.PI);
        const noseMesh = new THREE.Mesh(noseGeometry, new THREE.MeshPhongMaterial({
            color: 0x666666, transparent: true, opacity: 0.9
        }));
        noseMesh.position.set(-4 * scale, 0, 0);
        noseMesh.rotation.y = -Math.PI/2;
        group.add(noseMesh);

        // 후면 경사면 (25도 각도)
        const rampGeometry = new THREE.PlaneGeometry(3 * scale, 4 * scale);
        const rampMesh = new THREE.Mesh(rampGeometry, new THREE.MeshPhongMaterial({
            color: 0x777777, transparent: true, opacity: 0.9, side: THREE.DoubleSide
        }));
        rampMesh.position.set(2.5 * scale, 0.75 * scale, 0);
        rampMesh.rotation.z = Math.PI * 25 / 180;
        group.add(rampMesh);

        // 언더바디
        const underBodyGeometry = new THREE.BoxGeometry(7 * scale, 0.2 * scale, 3.8 * scale);
        const underBodyMesh = new THREE.Mesh(underBodyGeometry, new THREE.MeshPhongMaterial({
            color: 0x555555, transparent: true, opacity: 0.9
        }));
        underBodyMesh.position.set(0, -1.6 * scale, 0);
        group.add(underBodyMesh);

        return group;
    }

    /**
     * 실린더 생성
     */
    static createCylinder(scale = 1.0, color = 0x4466aa) {
        const geometry = new THREE.CylinderGeometry(2 * scale, 2 * scale, 8 * scale, 32);
        const material = new THREE.MeshPhongMaterial({
            color: color,
            transparent: true,
            opacity: 0.9,
            shininess: 50
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.rotation.z = Math.PI/2;
        return mesh;
    }

    /**
     * 구체 생성
     */
    static createSphere(scale = 1.0, color = 0xaa4466) {
        const geometry = new THREE.SphereGeometry(3 * scale, 32, 16);
        const material = new THREE.MeshPhongMaterial({
            color: color,
            transparent: true,
            opacity: 0.9,
            shininess: 50
        });
        return new THREE.Mesh(geometry, material);
    }

    /**
     * 에어포일 생성 (v1 스타일)
     */
    static createAirfoilV1(scale = 1.0) {
        const airfoilShape = new THREE.Shape();
        const width = 8 * scale;
        const height = 0.8 * scale;

        // NACA 에어포일 근사
        airfoilShape.moveTo(-width/2, 0);
        airfoilShape.quadraticCurveTo(-width/4, height, 0, height*0.6);
        airfoilShape.quadraticCurveTo(width/4, height*0.3, width/2, 0);
        airfoilShape.quadraticCurveTo(width/4, -height*0.2, 0, -height*0.1);
        airfoilShape.quadraticCurveTo(-width/4, -height*0.05, -width/2, 0);

        const extrudeSettings = { 
            depth: 2 * scale, 
            bevelEnabled: true, 
            bevelSize: 0.1 * scale, 
            bevelThickness: 0.1 * scale 
        };
        
        const geometry = new THREE.ExtrudeGeometry(airfoilShape, extrudeSettings);
        const material = new THREE.MeshPhongMaterial({
            color: 0x66aa44,
            transparent: true,
            opacity: 0.9,
            shininess: 50
        });
        
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.z = -scale;
        return mesh;
    }

    /**
     * 에어포일 생성 (v2 스타일 - NACA 0012)
     */
    static createAirfoilV2(scale = 1.0) {
        const points = [];
        const chord = 8 * scale;
        const thickness = 0.12;

        // 윗면
        for (let i = 0; i <= 30; i++) {
            const x = (i / 30) * chord;
            const xc = x / chord;
            const yt = thickness * chord * (0.2969 * Math.sqrt(xc) - 0.1260 * xc - 
                      0.3516 * xc * xc + 0.2843 * xc * xc * xc - 0.1015 * xc * xc * xc * xc);
            points.push(new THREE.Vector2(x - chord/2, yt));
        }

        // 아랫면 (역순)
        for (let i = 29; i >= 1; i--) {
            const x = (i / 30) * chord;
            const xc = x / chord;
            const yt = thickness * chord * (0.2969 * Math.sqrt(xc) - 0.1260 * xc - 
                      0.3516 * xc * xc + 0.2843 * xc * xc * xc - 0.1015 * xc * xc * xc * xc);
            points.push(new THREE.Vector2(x - chord/2, -yt));
        }

        const shape = new THREE.Shape(points);
        const geometry = new THREE.ExtrudeGeometry(shape, {
            depth: 6 * scale,
            bevelEnabled: false
        });

        const material = new THREE.MeshPhongMaterial({
            color: 0xffaa66, transparent: true, opacity: 0.9
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.rotation.x = 0;
        mesh.rotation.z = Math.PI/2;
        mesh.position.set(0, 0, 0);

        geometry.computeBoundingBox();
        const bbox = geometry.boundingBox;
        const center = bbox.getCenter(new THREE.Vector3());
        geometry.translate(-center.x, -center.y, -center.z);

        return mesh;
    }

    /**
     * 자동차 생성 (v1 스타일)
     */
    static createCarV1(scale = 1.0) {
        const carGroup = new THREE.Group();

        // 메인 바디
        const bodyGeometry = new THREE.BoxGeometry(8 * scale, 2 * scale, 4 * scale);
        const bodyMaterial = new THREE.MeshPhongMaterial({
            color: 0xaa6644, transparent: true, opacity: 0.92
        });
        const mainBody = new THREE.Mesh(bodyGeometry, bodyMaterial);
        carGroup.add(mainBody);

        // 캐빈
        const cabinGeometry = new THREE.BoxGeometry(4.8 * scale, 1.6 * scale, 3.6 * scale);
        const cabinMaterial = new THREE.MeshPhongMaterial({
            color: 0x888844, transparent: true, opacity: 0.92
        });
        const cabin = new THREE.Mesh(cabinGeometry, cabinMaterial);
        cabin.position.set(-0.8 * scale, 1.2 * scale, 0);
        carGroup.add(cabin);

        // 바퀴들
        const wheelGeometry = new THREE.CylinderGeometry(0.5 * scale, 0.5 * scale, 0.3 * scale, 16);
        const wheelMaterial = new THREE.MeshPhongMaterial({ color: 0x333333 });

        const wheelPositions = [
            [-2.4 * scale, -1.4 * scale, 2.4 * scale],
            [2.4 * scale, -1.4 * scale, 2.4 * scale],
            [-2.4 * scale, -1.4 * scale, -2.4 * scale],
            [2.4 * scale, -1.4 * scale, -2.4 * scale]
        ];

        wheelPositions.forEach(pos => {
            const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
            wheel.position.set(pos[0], pos[1], pos[2]);
            wheel.rotation.x = Math.PI/2;
            carGroup.add(wheel);
        });

        return carGroup;
    }

    /**
     * 자동차 생성 (v2 스타일)
     */
    static createCarV2(scale = 1.0) {
        const group = new THREE.Group();

        // 메인 바디
        const bodyGeometry = new THREE.BoxGeometry(8 * scale, 2.5 * scale, 3.5 * scale);
        const bodyMesh = new THREE.Mesh(bodyGeometry, new THREE.MeshPhongMaterial({
            color: 0x0066cc, transparent: true, opacity: 0.9
        }));
        bodyMesh.position.set(0, 0.5 * scale, 0);
        group.add(bodyMesh);

        // 캐빈 (운전석)
        const cabinGeometry = new THREE.BoxGeometry(4 * scale, 2 * scale, 3.2 * scale);
        const cabinMesh = new THREE.Mesh(cabinGeometry, new THREE.MeshPhongMaterial({
            color: 0x004499, transparent: true, opacity: 0.8
        }));
        cabinMesh.position.set(-0.5 * scale, 2 * scale, 0);
        group.add(cabinMesh);

        // 프론트 범퍼
        const frontBumperGeometry = new THREE.SphereGeometry(1.2 * scale, 16, 8, 0, Math.PI);
        const frontBumperMesh = new THREE.Mesh(frontBumperGeometry, new THREE.MeshPhongMaterial({
            color: 0x0066cc, transparent: true, opacity: 0.9
        }));
        frontBumperMesh.position.set(-4.2 * scale, 0.5 * scale, 0);
        frontBumperMesh.rotation.y = -Math.PI/2;
        group.add(frontBumperMesh);

        // 바퀴들
        const wheelGeometry = new THREE.CylinderGeometry(0.8 * scale, 0.8 * scale, 0.3 * scale, 16);
        const wheelMaterial = new THREE.MeshPhongMaterial({ color: 0x333333 });

        const wheelPositions = [
            [-2.5 * scale, -1 * scale, -2 * scale],
            [-2.5 * scale, -1 * scale, 2 * scale],
            [2.5 * scale, -1 * scale, -2 * scale],
            [2.5 * scale, -1 * scale, 2 * scale]
        ];

        wheelPositions.forEach(pos => {
            const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
            wheel.position.set(pos[0], pos[1], pos[2]);
            wheel.rotation.z = Math.PI/2;
            group.add(wheel);
        });

        return group;
    }

    /**
     * 건물 생성 (v1 스타일)
     */
    static createBuildingV1(scale = 1.0) {
        const buildingGeometry = new THREE.BoxGeometry(6 * scale, 12 * scale, 6 * scale);
        const buildingMaterial = new THREE.MeshPhongMaterial({
            color: 0x666699, transparent: true, opacity: 0.92
        });
        const building = new THREE.Mesh(buildingGeometry, buildingMaterial);

        // 창문 디테일
        const windowGeometry = new THREE.BoxGeometry(0.8 * scale, 1.2 * scale, 0.1 * scale);
        const windowMaterial = new THREE.MeshBasicMaterial({ 
            color: 0x88ccff, transparent: true, opacity: 0.7 
        });

        for (let i = 0; i < 6; i++) {
            for (let j = 0; j < 4; j++) {
                const window = new THREE.Mesh(windowGeometry, windowMaterial);
                window.position.set(
                    3 * scale + 0.05, 
                    -6 * scale + 1 + j*2.5 * scale, 
                    -3 * scale + 1 + i * scale
                );
                building.add(window);
            }
        }

        return building;
    }

    /**
     * 건물 생성 (v2 스타일)
     */
    static createBuildingV2(scale = 1.0) {
        const group = new THREE.Group();

        // 메인 건물
        const buildingGeometry = new THREE.BoxGeometry(6 * scale, 12 * scale, 6 * scale);
        const buildingMesh = new THREE.Mesh(buildingGeometry, new THREE.MeshPhongMaterial({
            color: 0x888888, transparent: true, opacity: 0.9
        }));
        buildingMesh.position.set(0, 0, 0);
        group.add(buildingMesh);

        // 지붕
        const roofGeometry = new THREE.ConeGeometry(4.5 * scale, 3 * scale, 4);
        const roofMesh = new THREE.Mesh(roofGeometry, new THREE.MeshPhongMaterial({
            color: 0x666666, transparent: true, opacity: 0.9
        }));
        roofMesh.position.set(0, 7.5 * scale, 0);
        roofMesh.rotation.y = Math.PI/4;
        group.add(roofMesh);

        // 전체 그룹을 바닥에 맞춰 이동
        group.position.y = 6 * scale;

        return group;
    }

    /**
     * 날개 생성 (v1 스타일)
     */
    static createWing(scale = 1.0) {
        const wingShape = new THREE.Shape();
        const wingWidth = 12 * scale;
        const wingHeight = 0.6 * scale;

        wingShape.moveTo(-wingWidth/2, 0);
        wingShape.quadraticCurveTo(-wingWidth/3, wingHeight, 0, wingHeight*0.8);
        wingShape.quadraticCurveTo(wingWidth/3, wingHeight*0.5, wingWidth/2, 0);
        wingShape.quadraticCurveTo(wingWidth/3, -wingHeight*0.15, 0, -wingHeight*0.1);
        wingShape.quadraticCurveTo(-wingWidth/3, -wingHeight*0.05, -wingWidth/2, 0);

        const wingExtrudeSettings = {
            depth: 3 * scale,
            bevelEnabled: true,
            bevelSize: 0.05 * scale,
            bevelThickness: 0.05 * scale,
            bevelSegments: 3
        };
        
        const geometry = new THREE.ExtrudeGeometry(wingShape, wingExtrudeSettings);
        const material = new THREE.MeshPhongMaterial({
            color: 0x44aa88, transparent: true, opacity: 0.92
        });
        
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.z = -1.5 * scale;
        return mesh;
    }

    /**
     * 항공기 생성 (v2 전용)
     */
    static createAircraft(scale = 1.0) {
        const group = new THREE.Group();

        // 동체 (Fuselage)
        const fuselageGeometry = new THREE.CylinderGeometry(0.8 * scale, 0.3 * scale, 12 * scale, 16);
        const fuselageMesh = new THREE.Mesh(fuselageGeometry, new THREE.MeshPhongMaterial({
            color: 0x4488aa, transparent: true, opacity: 0.9
        }));
        fuselageMesh.rotation.z = Math.PI/2;
        group.add(fuselageMesh);

        // 메인 날개
        const wingGeometry = new THREE.BoxGeometry(1.5 * scale, 0.2 * scale, 10 * scale);
        const wingMesh = new THREE.Mesh(wingGeometry, new THREE.MeshPhongMaterial({
            color: 0x5599bb, transparent: true, opacity: 0.9
        }));
        wingMesh.position.set(-1 * scale, 0, 0);
        group.add(wingMesh);

        // 수직 꼬리날개
        const verticalTailGeometry = new THREE.BoxGeometry(0.2 * scale, 3 * scale, 2 * scale);
        const verticalTailMesh = new THREE.Mesh(verticalTailGeometry, new THREE.MeshPhongMaterial({
            color: 0x5599bb, transparent: true, opacity: 0.9
        }));
        verticalTailMesh.position.set(5 * scale, 1.5 * scale, 0);
        group.add(verticalTailMesh);

        // 수평 꼬리날개
        const horizontalTailGeometry = new THREE.BoxGeometry(0.2 * scale, 0.2 * scale, 4 * scale);
        const horizontalTailMesh = new THREE.Mesh(horizontalTailGeometry, new THREE.MeshPhongMaterial({
            color: 0x5599bb, transparent: true, opacity: 0.9
        }));
        horizontalTailMesh.position.set(5.5 * scale, 0, 0);
        group.add(horizontalTailMesh);

        // 노즈 콘
        const noseGeometry = new THREE.ConeGeometry(0.8 * scale, 2 * scale, 16);
        const noseMesh = new THREE.Mesh(noseGeometry, new THREE.MeshPhongMaterial({
            color: 0x3377aa, transparent: true, opacity: 0.9
        }));
        noseMesh.position.set(-7 * scale, 0, 0);
        noseMesh.rotation.z = -Math.PI/2;
        group.add(noseMesh);

        return group;
    }

    /**
     * 객체 생성 팩토리 메서드
     */
    static createObject(type, version = 'v1', scale = 1.0) {
        switch(type) {
            case 'ahmed':
                return version === 'v1' ? 
                    ObjectLibrary.createAhmedBodyV1(scale) : 
                    ObjectLibrary.createAhmedBodyV2(scale);
                    
            case 'cylinder':
                return ObjectLibrary.createCylinder(scale);
                
            case 'sphere':
                return ObjectLibrary.createSphere(scale);
                
            case 'airfoil':
                return version === 'v1' ? 
                    ObjectLibrary.createAirfoilV1(scale) : 
                    ObjectLibrary.createAirfoilV2(scale);
                    
            case 'car':
                return version === 'v1' ? 
                    ObjectLibrary.createCarV1(scale) : 
                    ObjectLibrary.createCarV2(scale);
                    
            case 'building':
                return version === 'v1' ? 
                    ObjectLibrary.createBuildingV1(scale) : 
                    ObjectLibrary.createBuildingV2(scale);
                    
            case 'wing':
                return ObjectLibrary.createWing(scale);
                
            case 'aircraft':
                return ObjectLibrary.createAircraft(scale);
                
            default:
                // 기본 박스
                const geometry = new THREE.BoxGeometry(6 * scale, 3 * scale, 4 * scale);
                const material = new THREE.MeshPhongMaterial({
                    color: 0x666666, transparent: true, opacity: 0.9
                });
                return new THREE.Mesh(geometry, material);
        }
    }
}