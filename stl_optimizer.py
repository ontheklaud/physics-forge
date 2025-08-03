#!/usr/bin/env python3
"""
STL 파일 최적화 및 샘플링 도구
큰 STL 파일을 브라우저에서 사용할 수 있도록 최적화합니다.

설치 필요 라이브러리:
pip install numpy-stl trimesh scipy open3d matplotlib

사용법:
python stl_optimizer.py input.stl --output optimized.stl --target-faces 5000
"""

import argparse
import os
import sys
import time
from pathlib import Path
import numpy as np
import warnings
warnings.filterwarnings("ignore")

try:
    from stl import mesh
    import trimesh
    import open3d as o3d
    from scipy.spatial.distance import cdist
    import matplotlib.pyplot as plt
except ImportError as e:
    print(f"❌ 필수 라이브러리가 없습니다: {e}")
    print("다음 명령어로 설치하세요:")
    print("pip install numpy-stl trimesh scipy open3d matplotlib")
    sys.exit(1)

class STLOptimizer:
    """STL 파일 최적화 클래스"""
    
    def __init__(self, input_file, verbose=True):
        self.input_file = Path(input_file)
        self.verbose = verbose
        self.original_mesh = None
        self.optimized_mesh = None
        
        if not self.input_file.exists():
            raise FileNotFoundError(f"STL 파일을 찾을 수 없습니다: {input_file}")
        
        self.log(f"🔧 STL Optimizer 초기화: {self.input_file.name}")
        
    def log(self, message):
        """로깅 함수"""
        if self.verbose:
            print(f"[{time.strftime('%H:%M:%S')}] {message}")
    
    def load_stl(self):
        """STL 파일 로드"""
        try:
            self.log("📂 STL 파일 로딩 중...")
            
            # numpy-stl로 로드
            self.original_mesh = mesh.Mesh.from_file(str(self.input_file))
            
            # trimesh로도 로드 (더 많은 기능용)
            self.trimesh_obj = trimesh.load_mesh(str(self.input_file))
            
            # 통계 출력
            num_faces = len(self.original_mesh.vectors)
            num_vertices = len(np.unique(self.original_mesh.vectors.reshape(-1, 3), axis=0))
            
            self.log(f"✅ 로딩 완료:")
            self.log(f"   • 면(Faces): {num_faces:,}개")
            self.log(f"   • 정점(Vertices): {num_vertices:,}개")
            self.log(f"   • 파일 크기: {self.input_file.stat().st_size / 1024 / 1024:.2f} MB")
            
            return True
            
        except Exception as e:
            self.log(f"❌ STL 로딩 실패: {e}")
            return False
    
    def analyze_mesh(self):
        """메시 분석"""
        self.log("🔍 메시 분석 중...")
        
        # 바운딩 박스
        vertices = self.original_mesh.vectors.reshape(-1, 3)
        bbox_min = vertices.min(axis=0)
        bbox_max = vertices.max(axis=0)
        bbox_size = bbox_max - bbox_min
        
        # 표면적 및 부피
        try:
            volume = self.trimesh_obj.volume
            surface_area = self.trimesh_obj.area
            is_watertight = self.trimesh_obj.is_watertight
        except:
            volume = "계산 불가"
            surface_area = "계산 불가"
            is_watertight = False
        
        # 면 품질 분석
        face_areas = []
        aspect_ratios = []
        
        for triangle in self.original_mesh.vectors:
            # 면적
            v1, v2, v3 = triangle
            area = 0.5 * np.linalg.norm(np.cross(v2 - v1, v3 - v1))
            face_areas.append(area)
            
            # 종횡비 (가장 긴 변 / 가장 짧은 변)
            edges = [
                np.linalg.norm(v2 - v1),
                np.linalg.norm(v3 - v2),
                np.linalg.norm(v1 - v3)
            ]
            aspect_ratio = max(edges) / min(edges) if min(edges) > 0 else float('inf')
            aspect_ratios.append(aspect_ratio)
        
        face_areas = np.array(face_areas)
        aspect_ratios = np.array(aspect_ratios[aspect_ratios != float('inf')])
        
        self.log(f"📊 메시 분석 결과:")
        self.log(f"   • 바운딩 박스: {bbox_size[0]:.2f} × {bbox_size[1]:.2f} × {bbox_size[2]:.2f}")
        self.log(f"   • 부피: {volume}")
        self.log(f"   • 표면적: {surface_area}")
        self.log(f"   • 방수성: {'✅' if is_watertight else '❌'}")
        self.log(f"   • 평균 면적: {face_areas.mean():.6f}")
        self.log(f"   • 평균 종횡비: {aspect_ratios.mean():.2f}")
        self.log(f"   • 최대 종횡비: {aspect_ratios.max():.2f}")
        
        return {
            'bbox_size': bbox_size,
            'volume': volume,
            'surface_area': surface_area,
            'is_watertight': is_watertight,
            'face_areas': face_areas,
            'aspect_ratios': aspect_ratios
        }
    
    def uniform_sampling(self, target_faces):
        """균등 샘플링 (간단한 방법)"""
        self.log(f"🎯 균등 샘플링: {target_faces:,}개 면으로 축소")
        
        current_faces = len(self.original_mesh.vectors)
        if current_faces <= target_faces:
            self.log("⚠️ 이미 목표 면 수보다 적습니다.")
            return self.original_mesh.copy()
        
        # 샘플링 비율
        sampling_ratio = target_faces / current_faces
        indices = np.random.choice(current_faces, target_faces, replace=False)
        
        # 새 메시 생성
        sampled_vectors = self.original_mesh.vectors[indices]
        sampled_mesh = mesh.Mesh(np.zeros(target_faces, dtype=mesh.Mesh.dtype))
        sampled_mesh.vectors = sampled_vectors
        
        self.log(f"✅ 균등 샘플링 완료: {len(sampled_mesh.vectors):,}개 면")
        return sampled_mesh
    
    def quadric_decimation(self, target_faces):
        """Quadric Error Metrics를 사용한 고급 데시메이션"""
        self.log(f"🧮 Quadric 데시메이션: {target_faces:,}개 면으로 축소")
        
        try:
            # Open3D로 변환
            vertices = self.trimesh_obj.vertices
            faces = self.trimesh_obj.faces
            
            o3d_mesh = o3d.geometry.TriangleMesh()
            o3d_mesh.vertices = o3d.utility.Vector3dVector(vertices)
            o3d_mesh.triangles = o3d.utility.Vector3iVector(faces)
            
            # 법선 계산
            o3d_mesh.compute_vertex_normals()
            o3d_mesh.compute_triangle_normals()
            
            # Quadric 데시메이션
            decimated = o3d_mesh.simplify_quadric_decimation(target_faces)
            
            # numpy-stl 형식으로 변환
            decimated_vertices = np.asarray(decimated.vertices)
            decimated_faces = np.asarray(decimated.triangles)
            
            # 새 메시 생성
            simplified_mesh = mesh.Mesh(np.zeros(len(decimated_faces), dtype=mesh.Mesh.dtype))
            for i, face in enumerate(decimated_faces):
                simplified_mesh.vectors[i] = decimated_vertices[face]
            
            self.log(f"✅ Quadric 데시메이션 완료: {len(simplified_mesh.vectors):,}개 면")
            return simplified_mesh
            
        except Exception as e:
            self.log(f"❌ Quadric 데시메이션 실패, 균등 샘플링으로 폴백: {e}")
            return self.uniform_sampling(target_faces)
    
    def adaptive_sampling(self, target_faces, curvature_weight=0.7):
        """곡률 기반 적응적 샘플링"""
        self.log(f"🌊 적응적 샘플링: {target_faces:,}개 면으로 축소")
        
        try:
            # 각 면의 곡률 계산
            curvatures = self.calculate_face_curvatures()
            
            # 곡률이 높은 면일수록 보존 확률이 높도록 가중치 설정
            max_curvature = curvatures.max()
            if max_curvature > 0:
                normalized_curvatures = curvatures / max_curvature
            else:
                normalized_curvatures = np.ones_like(curvatures)
            
            # 가중치 계산 (곡률 + 무작위)
            weights = curvature_weight * normalized_curvatures + (1 - curvature_weight) * np.random.random(len(curvatures))
            
            # 상위 가중치를 가진 면들 선택
            indices = np.argsort(weights)[-target_faces:]
            
            # 새 메시 생성
            sampled_vectors = self.original_mesh.vectors[indices]
            sampled_mesh = mesh.Mesh(np.zeros(target_faces, dtype=mesh.Mesh.dtype))
            sampled_mesh.vectors = sampled_vectors
            
            self.log(f"✅ 적응적 샘플링 완료: {len(sampled_mesh.vectors):,}개 면")
            return sampled_mesh
            
        except Exception as e:
            self.log(f"❌ 적응적 샘플링 실패, 균등 샘플링으로 폴백: {e}")
            return self.uniform_sampling(target_faces)
    
    def calculate_face_curvatures(self):
        """각 면의 곡률 계산"""
        curvatures = []
        
        for i, triangle in enumerate(self.original_mesh.vectors):
            v1, v2, v3 = triangle
            
            # 면의 법선 벡터
            normal = np.cross(v2 - v1, v3 - v1)
            normal = normal / (np.linalg.norm(normal) + 1e-8)
            
            # 인접 면들과의 각도 차이로 곡률 근사
            curvature = 0
            count = 0
            
            # 간단한 곡률 근사: 면의 중심점에서 가장 가까운 점들과의 거리 변화율
            center = (v1 + v2 + v3) / 3
            
            # 삼각형의 변 길이들
            edge_lengths = [
                np.linalg.norm(v2 - v1),
                np.linalg.norm(v3 - v2),
                np.linalg.norm(v1 - v3)
            ]
            
            # 곡률 근사: 변 길이의 분산 (불규칙한 삼각형일수록 높은 곡률)
            curvature = np.var(edge_lengths)
            curvatures.append(curvature)
        
        return np.array(curvatures)
    
    def progressive_sampling(self, target_faces, steps=5):
        """점진적 샘플링 (여러 단계로 나누어 수행)"""
        self.log(f"📈 점진적 샘플링: {steps}단계로 {target_faces:,}개 면까지 축소")
        
        current_mesh = self.original_mesh.copy()
        current_faces = len(current_mesh.vectors)
        
        # 각 단계별 목표 면 수 계산
        reduction_ratio = (target_faces / current_faces) ** (1.0 / steps)
        
        for step in range(steps):
            step_target = int(current_faces * (reduction_ratio ** (step + 1)))
            if step == steps - 1:  # 마지막 단계는 정확한 목표값
                step_target = target_faces
            
            self.log(f"   단계 {step + 1}/{steps}: {len(current_mesh.vectors):,} → {step_target:,} 면")
            
            # 임시로 메시 설정
            temp_original = self.original_mesh
            self.original_mesh = current_mesh
            
            # Quadric 데시메이션 적용
            current_mesh = self.quadric_decimation(step_target)
            
            # 원본 복원
            self.original_mesh = temp_original
        
        self.log(f"✅ 점진적 샘플링 완료: {len(current_mesh.vectors):,}개 면")
        return current_mesh
    
    def optimize(self, target_faces=5000, method='quadric', output_file=None):
        """메시 최적화 수행"""
        if not self.load_stl():
            return False
        
        # 메시 분석
        analysis = self.analyze_mesh()
        
        # 최적화 방법 선택
        self.log(f"🚀 최적화 시작: {method} 방법")
        start_time = time.time()
        
        if method == 'uniform':
            self.optimized_mesh = self.uniform_sampling(target_faces)
        elif method == 'quadric':
            self.optimized_mesh = self.quadric_decimation(target_faces)
        elif method == 'adaptive':
            self.optimized_mesh = self.adaptive_sampling(target_faces)
        elif method == 'progressive':
            self.optimized_mesh = self.progressive_sampling(target_faces)
        else:
            self.log(f"❌ 알 수 없는 방법: {method}")
            return False
        
        optimization_time = time.time() - start_time
        
        # 결과 통계
        original_faces = len(self.original_mesh.vectors)
        optimized_faces = len(self.optimized_mesh.vectors)
        reduction_ratio = (original_faces - optimized_faces) / original_faces * 100
        
        self.log(f"⏱️  최적화 시간: {optimization_time:.2f}초")
        self.log(f"📊 최적화 결과:")
        self.log(f"   • 원본: {original_faces:,}개 면")
        self.log(f"   • 최적화: {optimized_faces:,}개 면")
        self.log(f"   • 축소율: {reduction_ratio:.1f}%")
        
        # 저장
        if output_file:
            self.save_optimized(output_file)
        
        return True
    
    def save_optimized(self, output_file):
        """최적화된 메시 저장"""
        if self.optimized_mesh is None:
            self.log("❌ 최적화된 메시가 없습니다.")
            return False
        
        try:
            output_path = Path(output_file)
            self.optimized_mesh.save(str(output_path))
            
            # 파일 크기 비교
            original_size = self.input_file.stat().st_size / 1024 / 1024
            optimized_size = output_path.stat().st_size / 1024 / 1024
            size_reduction = (original_size - optimized_size) / original_size * 100
            
            self.log(f"💾 저장 완료: {output_path.name}")
            self.log(f"   • 원본 크기: {original_size:.2f} MB")
            self.log(f"   • 최적화 크기: {optimized_size:.2f} MB")
            self.log(f"   • 크기 축소: {size_reduction:.1f}%")
            
            return True
            
        except Exception as e:
            self.log(f"❌ 저장 실패: {e}")
            return False
    
    def create_comparison_plot(self, output_dir=None):
        """최적화 전후 비교 플롯 생성"""
        if self.optimized_mesh is None:
            self.log("❌ 최적화된 메시가 없습니다.")
            return
        
        try:
            fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(15, 6))
            
            # 원본 메시 플롯
            vertices_orig = self.original_mesh.vectors.reshape(-1, 3)
            ax1.scatter(vertices_orig[:, 0], vertices_orig[:, 1], s=0.1, alpha=0.6, c='blue')
            ax1.set_title(f'원본 ({len(self.original_mesh.vectors):,} faces)')
            ax1.set_xlabel('X')
            ax1.set_ylabel('Y')
            ax1.axis('equal')
            
            # 최적화된 메시 플롯
            vertices_opt = self.optimized_mesh.vectors.reshape(-1, 3)
            ax2.scatter(vertices_opt[:, 0], vertices_opt[:, 1], s=0.1, alpha=0.6, c='red')
            ax2.set_title(f'최적화 ({len(self.optimized_mesh.vectors):,} faces)')
            ax2.set_xlabel('X')
            ax2.set_ylabel('Y')
            ax2.axis('equal')
            
            plt.tight_layout()
            
            if output_dir:
                plot_path = Path(output_dir) / f"{self.input_file.stem}_comparison.png"
                plt.savefig(plot_path, dpi=150, bbox_inches='tight')
                self.log(f"📈 비교 플롯 저장: {plot_path.name}")
            else:
                plt.show()
                
        except Exception as e:
            self.log(f"❌ 플롯 생성 실패: {e}")

def batch_optimize(input_dir, output_dir, target_faces=5000, method='quadric'):
    """디렉토리 내 모든 STL 파일 일괄 최적화"""
    input_path = Path(input_dir)
    output_path = Path(output_dir)
    output_path.mkdir(exist_ok=True)
    
    stl_files = list(input_path.glob("*.stl"))
    if not stl_files:
        print(f"❌ {input_dir}에서 STL 파일을 찾을 수 없습니다.")
        return
    
    print(f"🔄 일괄 최적화 시작: {len(stl_files)}개 파일")
    
    for i, stl_file in enumerate(stl_files, 1):
        print(f"\n{'='*50}")
        print(f"📁 처리 중 ({i}/{len(stl_files)}): {stl_file.name}")
        print(f"{'='*50}")
        
        optimizer = STLOptimizer(stl_file)
        output_file = output_path / f"{stl_file.stem}_optimized.stl"
        
        if optimizer.optimize(target_faces=target_faces, method=method, output_file=output_file):
            print(f"✅ 완료: {output_file.name}")
        else:
            print(f"❌ 실패: {stl_file.name}")
    
    print(f"\n🎉 일괄 최적화 완료: {output_path}")

def main():
    parser = argparse.ArgumentParser(
        description="STL 파일 최적화 및 샘플링 도구",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
사용 예시:
  python stl_optimizer.py model.stl --output optimized.stl --faces 5000
  python stl_optimizer.py model.stl --faces 2000 --method quadric --plot
  python stl_optimizer.py --batch input_dir output_dir --faces 3000

지원하는 최적화 방법:
  uniform     : 균등 샘플링 (빠름)
  quadric     : Quadric Error Metrics (권장)
  adaptive    : 곡률 기반 적응적 샘플링
  progressive : 점진적 샘플링 (고품질)
        """
    )
    
    parser.add_argument('input', nargs='?', help='입력 STL 파일')
    parser.add_argument('--output', '-o', help='출력 STL 파일')
    parser.add_argument('--faces', '-f', type=int, default=5000, help='목표 면 수 (기본: 5000)')
    parser.add_argument('--method', '-m', choices=['uniform', 'quadric', 'adaptive', 'progressive'], 
                       default='quadric', help='최적화 방법 (기본: quadric)')
    parser.add_argument('--plot', '-p', action='store_true', help='비교 플롯 생성')
    parser.add_argument('--batch', nargs=2, metavar=('INPUT_DIR', 'OUTPUT_DIR'), 
                       help='디렉토리 일괄 처리')
    parser.add_argument('--quiet', '-q', action='store_true', help='조용한 모드')
    
    args = parser.parse_args()
    
    # 일괄 처리 모드
    if args.batch:
        batch_optimize(args.batch[0], args.batch[1], args.faces, args.method)
        return
    
    # 단일 파일 처리
    if not args.input:
        parser.print_help()
        return
    
    if not args.output:
        input_path = Path(args.input)
        args.output = input_path.parent / f"{input_path.stem}_optimized.stl"
    
    # 최적화 실행
    optimizer = STLOptimizer(args.input, verbose=not args.quiet)
    
    if optimizer.optimize(target_faces=args.faces, method=args.method, output_file=args.output):
        if args.plot:
            optimizer.create_comparison_plot()
        print(f"\n🎉 최적화 완료! {args.output}")
    else:
        print(f"\n❌ 최적화 실패!")
        sys.exit(1)

if __name__ == "__main__":
    main()