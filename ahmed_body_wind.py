import folium
from folium.plugins import Velocity
import numpy as np

# --- 1. 2D 벡터 필드 생성 (Ahmed Body Top-down view) ---
# 가상의 지도 좌표계를 생성. (경도, 위도처럼 사용)
nx, ny = 100, 50  # 그리드 해상도
x = np.linspace(-20, 40, nx)
y = np.linspace(-20, 20, ny)
X, Y = np.meshgrid(x, y)

# 벡터 필드(u, v) 초기화. 기본적으로는 오른쪽으로 부는 바람.
u = np.full_like(X, 15.0) # float 타입으로 생성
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


# --- 2. leaflet-velocity가 요구하는 JSON 형식으로 데이터 변환 ---
wind_data = [
    {
        "header": {
            "parameterCategory": 2, "parameterNumber": 2, # u-component
            "lo1": x.min(), "la1": y.max(),
            "dx": np.diff(x)[0], "dy": -np.diff(y)[0],
            "nx": nx, "ny": ny
        },
        "data": u.flatten().tolist()
    },
    {
        "header": {
            "parameterCategory": 2, "parameterNumber": 3, # v-component
            "lo1": x.min(), "la1": y.max(),
            "dx": np.diff(x)[0], "dy": -np.diff(y)[0],
            "nx": nx, "ny": ny
        },
        "data": v.flatten().tolist()
    }
]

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

# Velocity 레이어 추가
Velocity(
    data=wind_data,
    name='Airflow',
    min_velocity=0.0,
    max_velocity=20.0,
    velocity_scale=0.1,  # 입자 꼬리 길이
    particle_age=60,
    particle_width=2
).add_to(m)

# HTML 파일로 저장
output_file = "ahmed_body_airflow_map.html"
m.save(output_file)

print(f"'{output_file}' 파일이 성공적으로 생성되었습니다. 이 파일을 웹 브라우저에서 열어보세요.")
