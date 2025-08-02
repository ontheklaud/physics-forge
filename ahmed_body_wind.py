import folium
import numpy as np
import math

# --- 1. 2D 벡터 필드 생성 (Ahmed Body Top-down view) ---
# 가상의 지도 좌표계를 생성. (경도, 위도처럼 사용)
nx, ny = 100, 50  # 그리드 해상도
x = np.linspace(-20, 40, nx)
y = np.linspace(-20, 20, ny)
X, Y = np.meshgrid(x, y)

# 벡터 필드(u, v) 초기화. 기본적으로는 오른쪽으로 부는 바람.
u = np.full_like(X, 15.0)  # float 타입으로 생성
v = np.zeros_like(Y, dtype=float)

# Ahmed Body의 2D 영역 정의
body_x_min, body_x_max = 0, 10
body_y_min, body_y_max = -4, 4

# Body 내부 영역은 바람이 없다고 가정 (속도 0)
body_mask = (X >= body_x_min) & (X <= body_x_max) & \
            (Y >= body_y_min) & (Y <= body_y_max)
u[body_mask] = 0
v[body_mask] = 0

# Body 뒤쪽 Slipstream (와류) 효과 생성
slipstream_mask = (X > body_x_max) & (X <= 30) & (np.abs(Y) < 10)
# Body 바로 뒤쪽은 속도가 줄어듦
u[slipstream_mask] *= 0.3
# y좌표에 따라 v(수직) 방향 속도를 주어 와류 생성
v[slipstream_mask] = -3 * np.sin(Y[slipstream_mask] * np.pi / 4)

# --- 2. 화살표로 바람 방향 시각화를 위한 샘플링 ---
# 그리드를 줄여서 화살표가 너무 많지 않도록 함
sample_step = 5
x_sample = x[::sample_step]
y_sample = y[::sample_step]
X_sample, Y_sample = np.meshgrid(x_sample, y_sample)
u_sample = u[::sample_step, ::sample_step]
v_sample = v[::sample_step, ::sample_step]

# --- 3. Folium 지도 생성 및 시각화 ---
# 지도를 생성하고, 좌표계를 일반 공간처럼 보이게 설정
m = folium.Map(location=[0, 10], zoom_start=6, tiles='cartodbdark_matter',
               crs='Simple', attr='Local Coordinate System')

# Ahmed Body 형상을 사각형으로 지도에 추가
folium.Rectangle(
    bounds=[[body_y_min, body_x_min], [body_y_max, body_x_max]],
    color='#cccccc',
    fill=True,
    fill_color='#cccccc',
    fill_opacity=1.0,
    popup='Ahmed Body'
).add_to(m)

# 화살표로 바람 방향 시각화
for i in range(len(y_sample)):
    for j in range(len(x_sample)):
        x_pos = X_sample[i, j]
        y_pos = Y_sample[i, j]
        u_val = u_sample[i, j]
        v_val = v_sample[i, j]

        # 속도가 0인 곳은 화살표를 그리지 않음
        if abs(u_val) < 0.1 and abs(v_val) < 0.1:
            continue

        # 화살표의 크기와 방향 계산
        magnitude = math.sqrt(u_val ** 2 + v_val ** 2)
        if magnitude > 0:
            # 화살표 끝점 계산 (스케일링)
            scale = 2.0  # 화살표 길이 조정
            end_x = x_pos + (u_val / magnitude) * scale
            end_y = y_pos + (v_val / magnitude) * scale

            # 색상은 속도에 따라 결정
            if magnitude > 10:
                color = '#ff0000'  # 빨간색 (빠른 바람)
            elif magnitude > 5:
                color = '#ffff00'  # 노란색 (보통 바람)
            else:
                color = '#00ff00'  # 녹색 (약한 바람)

            # 화살표를 선으로 표현
            folium.PolyLine(
                locations=[[y_pos, x_pos], [end_y, end_x]],
                color=color,
                weight=2,
                opacity=0.8
            ).add_to(m)

            # 화살표 머리 부분 (간단한 점으로 표현)
            folium.CircleMarker(
                location=[end_y, end_x],
                radius=2,
                color=color,
                fill=True,
                fillColor=color,
                fillOpacity=0.8
            ).add_to(m)

# HTML 파일로 저장
output_file = "ahmed_body_airflow_map.html"
m.save(output_file)

print(f"'{output_file}' 파일이 성공적으로 생성되었습니다. 이 파일을 웹 브라우저에서 열어보세요.")