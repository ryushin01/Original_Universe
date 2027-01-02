# 데이터 출처

## 텍스처 (`public/textures/`)

| 파일                                                                                               | 출처                                                                                                                                                                                                                                             | 라이선스                                        |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| `mercury`, `venus`, `moon`, `mars`, `jupiter`, `saturn`, `saturn-ring`, `uranus`, `neptune`, `sun` | [Solar System Scope](https://www.solarsystemscope.com/textures/) 2K 텍스처                                                                                                                                                                       | CC BY 4.0                                       |
| `ceres`                                                                                            | [USGS Astrogeology: Ceres Dawn FC Global Mosaic 400m](https://astrogeology.usgs.gov/search/map/ceres_dawn_fc_global_mosaic_400m) (NASA/JPL-Caltech/UCLA/MPS/DLR/IDA, 지도 제작 DLR)                                                              | 저작자 표기 (Roatsch 외 2016, Preusker 외 2016) |
| `io`, `europa`, `ganymede`, `callisto`, `titan`, `pluto`                                           | [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) (Images and Textures)                                                                                                                                                             | NASA 미디어 이용 지침 (출처 표기)               |
| `enceladus`, `triton`, `charon`                                                                    | NASA Photojournal [PIA18435](https://photojournal.jpl.nasa.gov/catalog/PIA18435)(JPL·SSI·LPI), [PIA18668](https://photojournal.jpl.nasa.gov/catalog/PIA18668)(JPL·LPI), [PIA19866](https://photojournal.jpl.nasa.gov/catalog/PIA19866)(APL·SwRI) | NASA 미디어 이용 지침 (출처 표기)               |
| `earth-albedo`, `earth-lights`                                                                     | [three.js 예제 텍스처](https://github.com/mrdoob/three.js/tree/r160/examples/textures/planets) (r160)                                                                                                                                            | MIT                                             |
| `earth-clouds` (1.19.0부터)                                                                        | Solar System Scope 8K 구름 지도를 2048×1024로 줄여 밝기를 알파 채널에 담음(`pnpm textures:hd earth-clouds`)                                                                                                                                      | CC BY 4.0                                       |

Solar System Scope 텍스처는 NASA 고도·영상 자료를 바탕으로 만들어졌고(미탐사 지역은 비슷한 지형으로 채움), 1024×512 WebP로 줄였습니다(`cwebp -q 78 -resize 1024 512`). 토성 고리는 알파를 살려 1024×64로 줄였습니다. 지구 색·불빛은 2048×1024와 작은 화면용 1024×512(`-1024`) 두 벌이고, 구름(1024×512)은 알파 채널에 구름 양이 들어 있습니다. 태양(`2k_sun`)은 밝기만 따서 온도에 따른 색에 곱하고(쌀알 무늬·활동 영역), 세레스는 돈(Dawn) 탐사선 프레이밍 카메라의 전 지구 모자이크(DLR, 2015년 10월, 400 m/픽셀, 흑백 GeoTIFF)입니다. `sips`로 PNG로 바꿔 쓰고, 왼쪽 끝이 경도 0°라 반 바퀴 돌려 경도 0°를 가운데에 둔 뒤 밝기는 그대로 둔 채 옅은 잿빛 갈색을 입혔습니다(크레이터 그림자가 짙게 찍혀 있어 빈 곳 채우기는 하지 않음). 위성·왜행성·태양 텍스처는 `pnpm textures`(`scripts/build-textures.mjs`, libwebp의 `cwebp`·`dwebp` 필요)가 원본을 내려받아 1024×512 WebP로 만듭니다. NASA 3D Resources의 위성·명왕성 지도는 이때 손봅니다: 흑백인 유로파·가니메데·칼리스토는 밝기에 따라 실제 빛깔(유로파의 붉은 갈색 줄무늬, 어두운 칼리스토 등)로 칠했고, 지나치게 짙은 주황인 타이탄은 옅은 황갈색 안개로 바꿨으며, 자료가 빈 곳(이오의 검은 극지방, 칼리스토의 흐린 회색 부분)은 가장 가까운 경계에 비춘 주변 지형으로 채웠습니다. 핼리 혜성 핵과 아포피스는 NASA PDS의 실제 모양 모델을 씁니다: 아포피스 레이더 모양 모델(Brozović 외 2018, Lawrence·Benner, 꼭짓점 2000·면 3996, DOI 10.26033/ydyq-5756)과 Giotto·Vega 영상으로 만든 핼리 핵의 Stooke·Abergel 모델(경도·위도 5° 간격 반지름, DOI 10.26033/yt84-5y91)입니다. 자료실이 사람 확인으로 자동 내려받기를 막아, 브라우저로 받은 파일을 `pnpm shapes <OBJ> <TAB>`(`scripts/build-shapes.mjs`)로 16비트 자료(`ui/scene/solar/shapeData.ts`, 따로 불러오는 조각)로 만듭니다. 아포피스는 꼭짓점·삼각형을, 핼리는 규칙적인 격자라 반지름만 담고 메시는 풀 때 짭니다(1.16.2). 불러오기 전에는 탐사·레이더로 알려진 크기 비율(핼리 약 15×8×8 km의 땅콩 모양, 아포피스 약 450×370 m의 길쭉한 모양)에 맞춰 언덕과 충돌구를 더한 근사 모양을 그리고, 두 모양 모두 셰이더 잡음으로 칠합니다(`ui/scene/solar/shapes.ts`).

### 높이 지도와 고해상도 텍스처 (1.18.0)

| 파일                                                            | 출처                                                                                                                                                                                                                      | 라이선스                                        |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `moon-height`                                                   | LRO LOLA 고도, [NASA SVS CGI Moon Kit](https://svs.gsfc.nasa.gov/4720) `ldem_4.tif` (4픽셀/도, km)                                                                                                                        | NASA 미디어 이용 지침                           |
| `mars-height`                                                   | MGS MOLA MEGDR, [PDS Geosciences](https://pds-geosciences.wustl.edu/missions/mgs/megdr.html) `megt90n000cb.img` (4픽셀/도, m, Smith et al. 2003)                                                                          | 퍼블릭 도메인 (NASA PDS)                        |
| `earth-height`                                                  | [NOAA ETOPO5](https://www.ngdc.noaa.gov/mgg/global/etopo5.HTML) (5분 격자, m, 바다 밑은 0으로 누름)                                                                                                                       | 퍼블릭 도메인 (NOAA)                            |
| `mercury-height` (1.19.0)                                       | MESSENGER 전 지구 DEM, [USGS Astrogeology](https://astrogeology.usgs.gov/search/map/mercury_messenger_global_dem_665m) `Mercury_Messenger_USGS_DEM_Global_665m_v2.tif` (665 m/픽셀, Becker et al. 2016)                   | 퍼블릭 도메인 (USGS·NASA)                       |
| `ceres-height` (1.19.0)                                         | Dawn HAMO DTM, [USGS Astrogeology](https://astrogeology.usgs.gov/search/map/ceres_dawn_fc_hamo_dtm_dlr_global_60ppd_oct2016) `Ceres_Dawn_FC_HAMO_DTM_DLR_Global_60ppd_Oct2016.tif` (DLR, 60픽셀/도, Preusker et al. 2016) | 저작자 표기 (NASA/JPL-Caltech/UCLA/MPS/DLR/IDA) |
| `textures-hd/mercury`, `moon`, `mars`, `jupiter`                | [Solar System Scope](https://www.solarsystemscope.com/textures/) 2K 텍스처 (2048×1024)                                                                                                                                    | CC BY 4.0                                       |
| `textures-hd/earth`                                             | Solar System Scope 8K 낮 지도를 4096×2048로 줄이고, 기본 지구 텍스처와 채널별 평균·표준편차를 맞춤                                                                                                                        | CC BY 4.0                                       |
| `textures-hd/earth-lights`, `textures-hd/earth-clouds` (1.19.0) | Solar System Scope 8K 밤 불빛·구름 지도를 4096×2048로(불빛은 기본 불빛 지도에 색감을 맞춤, 구름은 밝기를 알파로)                                                                                                          | CC BY 4.0                                       |

- 높이 지도는 `pnpm heights`(`scripts/build-heights.mjs`)가 원본을 받아 1024×512 흑백 손실 없는 WebP로 만듭니다(가장 낮은 곳 0, 가장 높은 곳 255). 표면 사진과 같게 가운데가 경도 0°이고, 만들 때 표면 사진과의 상관(달 0.65, 화성 0.36, 지구 육지·바다 −0.82)으로 경도가 맞는지 확인했습니다. 셰이더가 이웃 텍셀 차이로 법선을 기울여 낮밤 경계에 지형 굴곡을 그립니다. 높이 지도가 없는 수성·세레스·목성 위성·명왕성은 표면 사진의 밝기로 굴곡을 어림합니다(실제 고도가 아님). 수성·세레스 원본(약 500 MB)은 통째로 풀지 않고 읽으면서 줄이며, 미리 받아 둔 폴더를 `HEIGHTS_DIR`로 넘길 수 있습니다. 수성·세레스 TIFF는 좌표 태그가 왼쪽 끝을 −180°로 적고 있지만 실제 자료는 표면 사진과 반 바퀴 어긋나 있어 돌려 맞췄습니다(높이 기울기와 사진 밝기의 상관이 그대로 0.00·0.01, 반 바퀴 0.15·0.23. 같은 방법으로 이미 정렬된 달은 그대로 0.19). 세레스 사진은 가장 밝은 점이 오카토르 자리(북위 20°·동경 239°)에 있어 사진이 맞음을 확인했습니다.
- 고해상도 텍스처는 `pnpm textures:hd`(`scripts/build-hd-textures.mjs`)가 만들고, 카메라가 천체 반지름의 8배 안으로 다가가면 받아 바꿔 끼웁니다. 서비스 워커가 미리 받지 않고 처음 쓸 때만 캐시에 남기므로, 오프라인에서 처음 다가가면 기본 텍스처로 보입니다. 금성·토성·천왕성·해왕성은 원본이 매끈해 만들지 않았습니다.

### 사용자 천체 3D 모델 (1.21.0)

`models/bodies/`에 넣은 천체 모델의 출처(제목·작가·라이선스·주소)는 같은 폴더 `models/bodies/sources.json`에 적고(빠지면 테스트 `bodyFiles.test.ts`가 실패, 넣는 법은 [3d-models.md](3d-models.md)), README [출처](../README.md#출처) 표에도 한 줄 더합니다. 지금 넣은 모델:

- **달:** "🌑 NASA CGI Moon Kit", Thomas Flynn, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [Sketchfab](https://sketchfab.com/3d-models/nasa-cgi-moon-kit-1c496b3b57304526b5b9d1cf9c1087fc). NASA SVS CGI Moon Kit(LRO 사진·LOLA 고도)으로 만든 모델입니다. `pnpm bodies`로 정점을 줄이고(206만 → 약 5만 개) 텍스처를 4096 WebP로 바꿨습니다(1.22.0).
- **블랙홀:** "Theia Prime F - The Black Hole", ADITYA 3D, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [Sketchfab](https://sketchfab.com/3d-models/theia-prime-f-the-black-hole-ebe9353f4766419e8b52ff0243e749a2). 모양·애니메이션은 그대로 두고 `pnpm bodies`로 텍스처를 WebP로, 모양을 meshopt로 압축했습니다. 옛 재질 형식의 색은 기본 재질로 옮겼고, 장면에서는 스스로 내는 빛만 색으로 씁니다(1.23.0).

출처 표기(CC BY 4.0 포함)는 README의 [출처](../README.md#출처) 표에 있고, 화면에는 그곳으로 가는 링크만 둡니다.

## 궤도 요소

| 자료                                           | 출처                                                                                                                                                             |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 행성·명왕성 (평균 궤도 요소와 세기당 변화율)   | E. M. Standish, [Keplerian Elements for Approximate Positions of the Major Planets](https://ssd.jpl.nasa.gov/planets/approx_pos.html), NASA JPL (1800~2050년 표) |
| 세레스, 아포피스, 핼리 혜성, 유성우 모천체 7개 | [JPL Small-Body Database API](https://ssd-api.jpl.nasa.gov/doc/sbdb.html) (`full-prec=1`, 2026년 11월 조회)                                                      |
| 자전축·본초 자오선                             | IAU WGCCRE 2015 보고서 (Archinal et al. 2018)                                                                                                                    |
| 달                                             | 평균 궤도 요소와 교점·근지점 세차 (Meeus, _Astronomical Algorithms_ 기반 근사)                                                                                   |
| 갈릴레이 위성                                  | Meeus의 평균 경도 (1976년 기준)                                                                                                                                  |

핼리 혜성은 1968년 접촉 궤도 요소의 모양(e, i, Ω, ω)에 1986→2061년 평균 주기에 맞춘 긴반지름(17.857 AU)을 써서 2061년 7월 28일 근일점을 기준으로 삼았습니다.

## 천체 자료

| 자료                       | 내용                                                                                                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 행성 물리량                | NASA Planetary Fact Sheet의 반지름·질량·중력·자전·평균 기온 (위성 수는 2025년 기준)                                                                                                                    |
| 이웃 별 40곳               | 위치·시차·분광형·V등급은 SIMBAD 조회값, 질량·반지름·광도·온도는 문헌 대략값 (아래 ‘이웃 별 검증과 추가’)                                                                                               |
| 우리 은하·국부 은하군 천체 | 위치는 SIMBAD 조회값, 국부 은하군 거리는 McConnachie (2012), 크기는 대략값. 은하 좌표 변환은 ICRS → 은하 좌표 회전 행렬(J2000)                                                                         |
| 우주 거대 구조 17곳        | 방향·공동 거리·크기 대략값, 구조마다 원 논문은 아래 ‘우주 거대 구조 출처’. 분류는 [나무위키 ‘우주 거대 구조’](https://namu.wiki/w/%EC%9A%B0%EC%A3%BC%20%EA%B1%B0%EB%8C%80%20%EA%B5%AC%EC%A1%B0)를 참고 |
| 유성우 9개                 | 극대 태양 황경·ZHR·복사점·속도 (국제유성기구 IMO 값 기준)                                                                                                                                              |

## 모델 근거

| 모델           | 참고                                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 태양 진화      | Sackmann, Boothroyd & Kraemer (1993) _Our Sun III_; Schröder & Smith (2008) _Distant future of the Sun and Earth revisited_ |
| 거주 가능 영역 | Kopparapu et al. (2013)                                                                                                     |
| 충돌 크레이터  | Collins, Melosh & Marcus (2005) _Earth Impact Effects Program_                                                              |
| 궤도 편향      | DART 운동량 증폭 β(약 3.6), 중력 견인선(Lu & Love 2005)                                                                     |
| 초신성 오존    | Gehrels et al. (2003), 감마선 폭발은 Thomas et al. (2005), 킬로노바는 Perkins et al. (2024)                                 |
| 지구 궤도 이동 | Korycansky, Laughlin & Adams (2001) _Astronomical engineering_                                                              |
| 은하 충돌      | Toomre & Toomre (1972)의 제한된 N체 방식                                                                                    |
| 우주 거미줄    | Zel'dovich (1970) 근사, 성장 인자는 평탄 ΛCDM 적분 해 (Heath 1977)                                                          |

수치는 모두 교육용으로 단순화했습니다. 피해 규모와 구조물 효과는 대략적인 크기만 보여 줍니다.

## 성운 (우리 은하 규모)

석호(M8)·삼렬(M20)·용골자리(NGC 3372)·장미(NGC 2237)·북아메리카(NGC 7000)·말머리(B33)·고리(M57)·나선(NGC 7293)·고양이 눈(NGC 6543)·아령(M27)·베일(백조자리 고리)·타란툴라(30 Doradus) 성운 12곳을 더했습니다. 위치(적경·적위)와 거리는 SIMBAD·NASA·ESA 공개 자료의 대략값이고, 3D 구름의 빛깔은 성운 종류(발광·행성상·반사·암흑·초신성 잔해)에 따라 이 프로젝트에서 정했습니다. 설명은 직접 썼습니다.

## 우주적 존재 (신화 모드)

과학 모델 밖의 신화 모드입니다. 존재 94종의 이름·출전은 아래 원전과 전승에서 가져왔고, 설명(전승 한두 문장)은 모두 이 프로젝트에서 직접 썼습니다.

| 묶음                 | 출전                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 아우터 갓, 옛 지배자 | H. P. 러브크래프트(1890~1937)의 작품. 저작권 보호 기간이 끝난 퍼블릭 도메인                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 코스믹 호러          | 러브크래프트 「우주에서 온 색채」(1927), R. W. 체임버스(1865~1933) 『노란 옷의 왕』(1895, 퍼블릭 도메인). 감기지 않는 눈·별 없는 허기·울부짖는 성운은 이 프로젝트의 창작                                                                                                                                                                                                                                                                                                                                                                 |
| 엘더 갓              | 러브크래프트 작품에 나오는 옛 신(노덴스·히프노스·바스트)과 동아시아 창세 신화(여와·반고·마고)로 이 프로젝트가 꾸린 진영. 오거스트 덜레스 이후의 ‘엘더 갓 대 옛 지배자’ 설정 문장과 상표(Call of Cthulhu 등)는 쓰지 않음                                                                                                                                                                                                                                                                                                                  |
| 신들, 천사, 악마     | 이집트·바빌로니아·그리스·북유럽·중국 신화, 아브라함 계통 전승의 천사 품계, 서양 악마학(『솔로몬의 작은 열쇠』 등), 인도·불교 신화. 지금 믿는 사람이 많은 종교의 중심 신격은 넣지 않음                                                                                                                                                                                                                                                                                                                                                    |
| 신수 40종            | 동아시아 사신·사령·오방, 한국 설화, 『산해경』·『회남자』·『장자』, 『고사기』, 『리그베다』, 『에누마 엘리시』, 히브리 전승, 『샤나메』, 그리스 신화, 『에다』. 후보는 [나무위키 ‘상상의 동물’](https://namu.wiki/w/%EC%83%81%EC%83%81%EC%9D%98%20%EB%8F%99%EB%AC%BC)과 [‘상상의 동물/목록’](https://namu.wiki/w/%EC%83%81%EC%83%81%EC%9D%98%20%EB%8F%99%EB%AC%BC/%EB%AA%A9%EB%A1%9D)을 참고해 골랐고(CC BY-NC-SA 2.0 KR이라 문장은 옮기지 않음), 살아 있는 신앙의 성스러운 존재(가루다·나가·케찰코아틀·천둥새·무지개뱀 등)는 넣지 않음 |
| 영수 12종            | 동아시아 전승(『산해경』의 구미호·정위·필방, 비휴, 악몽을 먹는 맥, 달의 옥토끼·두꺼비 섬여, 신라 천마도의 천마), 일본 전승(누에, 뇌수 라이주), 유럽·서아시아 전승(유니콘, 그리핀). 이름과 줄거리만 참고하고 설명은 직접 씀                                                                                                                                                                                                                                                                                                               |
| 몬스터               | 크라켄(유럽 전승), 키메라(그리스 신화). 별고래·성운 해파리·별갉이는 이 프로젝트의 창작                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 거대 로봇            | 모두 이 프로젝트의 창작. 침묵의 거신은 ‘잠들어 있다 깨어나 기계만 멈추는 고대 거대 기계’라는 SF 개념만 참고했고(특정 게임의 이름·모습·설정은 쓰지 않음), 자기 복제 탐사선·항성 채굴은 SF 일반 개념                                                                                                                                                                                                                                                                                                                                       |

상성은 동아시아 오행의 상극(목→토→수→화→금→목)을 따르고, 빛(엘더 갓)과 혼돈의 관계는 이 프로젝트에서 정했습니다. 별자리 모습과, 모델이 없는 존재의 3D 몸(뱀·동양 용·고리 뱀·히드라, 공허, 구체 무리, 촉수 덩어리, 눈, 바퀴, 수확기, 날개 무리, 색채)은 이 프로젝트에서 계산으로 직접 만들었고, 나머지는 아래 3D 모델을 가공해 그립니다.

### 3D 모델 (`public/models/`)

우주적 존재의 3D 몸과 우주 대전의 작은 함선(전투기·호위함·구축함·순양함·무인기·비행접시 등)에 쓰는 모델 45종입니다. [Poly Pizza](https://poly.pizza)에서 받은 원본을 `pnpm models`(`scripts/build-models.mjs`)로 가공했습니다. 색·텍스처·UV·정점 색·법선을 지우고, 쓰지 않는 움직임과 작은 뼈를 덜고, 면을 줄여 meshopt로 압축했습니다. 장면은 이 모양을 빛나는 면과 선(홀로그램)으로만 그립니다. 원본 주소와 가공 설정은 `scripts/models/sources.json`에 있습니다. 우주전함·우주항공모함·드레드노트·궤도 요새 정거장·고대 요새·생체 모함은 모델을 받지 않고 이 프로젝트에서 계산으로 지었습니다(`ui/scene/solar/war/ships.ts`).

| 파일             | 쓰는 곳        | 모델                    | 저작자                | 사용 허락                                                     | 원본                                           |
| ---------------- | -------------- | ----------------------- | --------------------- | ------------------------------------------------------------- | ---------------------------------------------- |
| `eagle.glb`      | 우주적 존재    | Flying Eagle            | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/Ug45M2A4Vv)  |
| `raven.glb`      | 우주적 존재    | Flying Raven            | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/p4puYPVor6)  |
| `parrot.glb`     | 우주적 존재    | Flying Parrot           | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/3wCiMpao0L)  |
| `stork.glb`      | 우주적 존재    | Flying Stork            | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/iO3aMS7KK8)  |
| `panther.glb`    | 우주적 존재    | Black Panther           | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/JcAlAQynld)  |
| `chowchow.glb`   | 우주적 존재    | Running Chow Chow       | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/DLocG67Tsn)  |
| `wolf.glb`       | 우주적 존재    | Running Wolf            | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/MyLvUaAaXO)  |
| `dog.glb`        | 우주적 존재    | Running Dog             | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/kv5eequb67)  |
| `horse.glb`      | 우주적 존재    | Galloping Horse         | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/idqRg0ucZ7)  |
| `elk.glb`        | 우주적 존재    | Running Elk             | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/nIkXY821lD)  |
| `deer.glb`       | 우주적 존재    | Leaping Deer            | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/BIq8fPvPeN)  |
| `bear.glb`       | 우주적 존재    | Running Brown Bear      | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/Coppphok4P)  |
| `goat.glb`       | 우주적 존재    | Charging Goat           | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/EHW8HuR2d7)  |
| `buffalo.glb`    | 우주적 존재    | Tar Buffalo             | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/hqvlYnTeQX)  |
| `spider.glb`     | 우주적 존재    | Black Widow Spider      | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/5YUViJK0lc)  |
| `centipede.glb`  | 우주적 존재    | Centipede               | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/3Yjp5vVR8L)  |
| `crawler.glb`    | 우주적 존재    | Crawling Shadow Man     | Google Data Arts Team | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/NNGmzNAiUX)  |
| `wizard.glb`     | 우주적 존재    | Evil Wizard             | AliceCassie           | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/bdxawstqtq)  |
| `dragon.glb`     | 우주적 존재    | Dragon                  | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/VBvzjFIYws)  |
| `anglerfish.glb` | 우주적 존재    | Anglerfish              | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/MRjSlwCjHM)  |
| `whale.glb`      | 우주적 존재    | Whale                   | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/JGFwp6xWgk)  |
| `wasp.glb`       | 우주적 존재    | Wasp                    | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/3aQgc75sUR)  |
| `spaceship.glb`  | 우주적 존재    | Spaceship               | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/uCeLfsdmNP)  |
| `mech.glb`       | 우주적 존재    | Mech                    | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/4UvIHxnoSR)  |
| `human.glb`      | 우주적 존재    | Animated Human          | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/c3Ibh9I3udk) |
| `woman.glb`      | 우주적 존재    | Animated Woman          | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/9kF7eTDbhO)  |
| `king.glb`       | 우주적 존재    | King                    | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/I1gTjmuK2m)  |
| `octopus.glb`    | 우주적 존재    | Octopus                 | Poly by Google        | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/9F8QJKUT77V) |
| `squid.glb`      | 우주적 존재    | Squid                   | Poly by Google        | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/aOY1Ae28E9k) |
| `jellyfish.glb`  | 우주적 존재    | Jellyfish               | Poly by Google        | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/dA5osnS0Rzj) |
| `turtle.glb`     | 우주적 존재    | Turtle                  | Poly by Google        | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/fklSEvGm1Q8) |
| `colossus.glb`   | 우주적 존재    | Giant Robot             | Dann Beeson           | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/1kbGZOnhOwf) |
| `fighter-a.glb`  | 우주 대전 함선 | Spaceship               | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/xNbtFQwirO)  |
| `fighter-b.glb`  | 우주 대전 함선 | Spaceship               | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/DbGajMHrvp)  |
| `fighter-c.glb`  | 우주 대전 함선 | Spaceship               | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/Jqfed124pQ)  |
| `frigate-a.glb`  | 우주 대전 함선 | Spaceship               | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/PQzePrvBCD)  |
| `frigate-b.glb`  | 우주 대전 함선 | Spaceship               | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/htfBk9vPfw)  |
| `pod.glb`        | 우주 대전 함선 | Spaceship               | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/u105mYHLHU)  |
| `gunship.glb`    | 우주 대전 함선 | Spaceship               | Quaternius            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/VSxUAFhzbA)  |
| `speeder-a.glb`  | 우주 대전 함선 | Space Craft Speeder     | Kenney                | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/mlQBUQRUpM)  |
| `speeder-b.glb`  | 우주 대전 함선 | Spacecraft Speeder      | Kenney                | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Poly Pizza](https://poly.pizza/m/PbD0M5Y6pS)  |
| `saucer.glb`     | 우주 대전 함선 | Flying saucer           | Poly by Google        | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/6hu2h8v78mO) |
| `scout.glb`      | 우주 대전 함선 | Venom Scout             | Aaron Clifford        | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/244-CCESo-F) |
| `concept.glb`    | 우주 대전 함선 | Spaceship Concept       | Yogoshimo 2.0         | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/9pBgIlbtj3F) |
| `starship.glb`   | 우주 대전 함선 | Starship McStarshipface | Jason Neufeld         | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     | [Poly Pizza](https://poly.pizza/m/eMrqcfO5i9p) |

## 이름난 별·신성·초신성·이웃 은하 (1.14.0)

위치(적경·적위, J2000)는 2026년 11월 CDS SIMBAD를 Sesame 이름 해석(`vizier.cfa.harvard.edu/viz-bin/nph-sesame`, SIMBAD 미러)으로 조회한 값을 소수 셋째 자리로 반올림했습니다. 거리는 시차의 역수이거나 아래 문헌의 대략값이며, 화면에는 대략값으로 보입니다. 설명·전승 문장은 모두 이 프로젝트에서 직접 썼습니다.

| 천체                  | 위치    | 거리                                                       | 그 밖의 값                                                                               |
| --------------------- | ------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 폴룩스 (쌍둥이자리 β) | SIMBAD  | 33.8광년 (Hipparcos 신판 시차 96.54 mas, van Leeuwen 2007) | K0III, V 1.14, 질량 1.91·반지름 9.06·광도 32.7(태양 = 1)·4,586 K (대략값, 문헌값 모음)   |
| 레굴루스 (사자자리 α) | SIMBAD  | 79.3광년 (시차 41.13 mas, van Leeuwen 2007)                | B8IVn, V 1.35, 질량 3.8·적도 반지름 4.16·광도 341·12,460 K (Che et al. 2011 등의 대략값) |
| 북쪽왕관자리 T        | SIMBAD  | 약 3,000광년 (Gaia DR3 시차 1.09 mas)                      | 반복 신성, 1866·1946년, 최대 약 2등급 (AAVSO)                                            |
| 뱀주인자리 RS         | SIMBAD  | 약 8,700광년 (Gaia DR3 시차 0.37 mas, 문헌마다 차이가 큼)  | 반복 신성, 1898·1933·1958·1967·1985·2006·2021년, 최대 약 4.5등급                         |
| V1500 Cyg (1975)      | SIMBAD  | 약 5,100광년 (Gaia DR3 시차 0.64 mas)                      | 고전 신성, 최대 약 1.7등급                                                               |
| GK Per (1901)         | SIMBAD  | 약 1,410광년 (Gaia DR3 시차 2.31 mas)                      | 고전 신성, 최대 약 0.2등급                                                               |
| V603 Aql (1918)       | SIMBAD  | 약 1,050광년 (Gaia DR3 시차 3.11 mas)                      | 고전 신성, 최대 약 −0.5등급                                                              |
| SN 1006               | SIMBAD  | 약 7,200광년 (2.2 kpc, Winkler et al. 2003)                | Ia형, 최대 약 −7.5등급 (역사 기록 추정)                                                  |
| SN 1572 (티코)        | SIMBAD  | 약 9,000광년 (문헌값 2.5~3.8 kpc)                          | Ia형 (Krause et al. 2008, 메아리 빛 분광), 최대 약 −4등급                                |
| SN 1604 (케플러)      | SIMBAD  | 약 17,000광년 (5.1 kpc, Sankrit et al. 2016)               | Ia형, 최대 약 −2.5등급                                                                   |
| 카시오페이아 A        | SIMBAD  | 약 11,000광년 (3.4 kpc, Reed et al. 1995)                  | IIb형 (Krause et al. 2008), 빛이 닿은 해 약 1680년 (팽창 추정), 최대 밝기는 모름         |
| SN 1987A              | SIMBAD  | 약 168,000광년 (대마젤란 은하, 51.4 kpc)                   | II형(특이), 1987년 2월 23일, 최대 약 2.9등급                                             |
| 게 성운 (SN 1054)     | 기존 값 | 기존 값                                                    | 중력 붕괴 초신성, 최대 약 −6등급 (송나라 기록에서 추정)                                  |
| 센타우루스 A          | SIMBAD  | 약 1,240만 광년 (3.8 Mpc)                                  | 중심 블랙홀 약 5,500만 M☉ (Cappellari et al. 2009)                                       |
| 바람개비 은하 M101    | SIMBAD  | 약 2,090만 광년 (6.4 Mpc)                                  | SN 2011fe (Ia형, 2011년 8월 24일 발견, 최대 약 10등급, Nugent et al. 2011)               |
| 소용돌이 은하 M51     | SIMBAD  | 약 2,800만 광년 (8.58 Mpc, McQuinn et al. 2016)            | 지름 약 7.6만 광년                                                                       |
| 솜브레로 은하 M104    | SIMBAD  | 약 3,110만 광년 (9.55 Mpc, McQuinn et al. 2016)            | 중심 블랙홀 약 10억 M☉ (Kormendy et al. 1996)                                            |
| M87                   | SIMBAD  | 약 5,350만 광년 (16.4 Mpc)                                 | M87* 약 65억 M☉ (EHT Collaboration 2019)                                                 |

- 별자리는 IAU 별자리 경계, 동양 이름은 중국·한국 전통 별 이름(28수·삼원) 표기를 따랐습니다.
- 역사 기록(정보 카드의 '기록 출처'에도 적음):
  - SN 1054: 『송회요』·『송사』(송나라), 일본 후지와라노 데이카의 『명월기』(13세기). 낮에 23일 보였고 밤하늘에는 642일 남았다는 내용은 『송회요』·『송사』를 따른 정리(Stephenson & Green 2002)를 참고했습니다.
  - SN 1006: 『송사』, 알리 이븐 리드완의 『테트라비블로스』 주해(크기가 금성의 2.5~3배). 중국·일본·이라크·이집트·유럽 기록.
  - SN 1572: 율곡 이이의 『석담일기』, 1572년(선조 5) 음력 10월 “객성이 책성 옆에 나타났고 크기가 금성보다 컸다”. 2차 출처: 주간경향 [「초신성 폭발, 조선이 케플러보다 먼저 관측했다」](https://weekly.khan.co.kr/article/202207221116151)(이기환, 2022). 1.14.0에서 『선조실록』으로 잘못 적었던 것을 1.14.1에서 바로잡았습니다. 『선조수정실록』 등 실록에 같은 기록이 있는지는 확인하지 못해(조선왕조실록 DB가 자동 접속을 막음) 적지 않았습니다.
  - SN 1604: 『선조실록』 선조 37년(1604) 음력 9월 21일(양력 10월 13일) 기사, “객성이 미수 10도에 있었고 목성보다 작으며 황적색”. 2차 출처는 위 주간경향 기사이고, 실록 DB 원문은 같은 이유로 직접 보지 못했습니다.
  - 카시오페이아 A: 1680년 플램스티드의 6등성(카시오페이아자리 3)이 이 초신성이었을 수 있다는 해석(확정 아님).
- 사진은 쓰지 않았습니다. 별은 분광형 온도의 흑체 색으로, 신성은 밝은 별빛 표지로, 초신성 잔해는 기존 초신성 잔해 구름(입자)으로, 이웃 은하는 기존 은하 입자 모델로 그립니다.
- 별·은하 설명, 별자리·동양 이름·전승은 3D 워커와 첫 화면 묶음에 싣지 않고 정보 카드가 처음 필요할 때 받는 조각(`model/details.ts` → `details-*.js`)에 있습니다. 서비스 워커가 설치 때 미리 받으므로 오프라인에서도 보입니다.

## 이웃 별 검증과 추가 (1.17.0)

2026년 12월에 이웃 별 35곳을 CDS SIMBAD(Sesame 이름 해석, `vizier.cfa.harvard.edu/viz-bin/nph-sesame`)와 맞춰 보았습니다. 시차는 Gaia EDR3(Gaia Collaboration 2021)와, 밝은 별은 Hipparcos 신판(van Leeuwen 2007)입니다.

- **맞음:** 위치는 모두 0.01° 안에서 같고, 거리는 아래 예외 말고는 3% 안입니다.
- **고침:** 알데바란 65 → 66.6광년(Hipparcos 신판 시차 48.94 mas), IK 페가시 154 → 150광년(Gaia EDR3), 글리제 710 위치(적경 274.0° → 274.962°)·거리 62.2광년·9.66등급(Gaia EDR3).
- **문헌값을 그대로 둠:**
  - 알파 센타우리 −0.27등급은 A·B를 합친 밝기입니다. SIMBAD 값 0.01은 A만입니다.
  - 베텔게우스 548광년은 Joyce et al. (2020)의 168 pc입니다. Hipparcos는 약 498광년입니다.
  - 데네브 2,600광년은 Schiller & Przybilla (2008)의 802 pc입니다. 초거성이라 Hipparcos 시차는 믿기 어렵습니다.

새로 넣은 별 5곳입니다. 위치·시차·분광형·V등급은 SIMBAD 값이고, 물리량은 아래 문헌의 대략값입니다.

| 별          | 거리                                                | 물리량 출처                                                                           |
| ----------- | --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 카스토르    | 50.9광년 (Hipparcos 신판)                           | Aa의 질량 등 대략값 (Torres & Ribas 2002)                                             |
| 알골        | 89.9광년 (Hipparcos 신판)                           | Aa1의 질량 3.17·반지름 2.73·광도 182·12,550 K (Baron et al. 2012)                     |
| 아케르나르  | 139광년 (Hipparcos 신판)                            | 적도 반지름 약 11.6(극보다 크게 부풂, Domiciano de Souza et al. 2014), 그 밖은 대략값 |
| 미라        | 299광년 (Hipparcos 신판)                            | 맥동으로 크게 바뀌는 값의 대략값, 13광년 꼬리는 GALEX 자외선 관측(Martin et al. 2007) |
| 큰개자리 VY | 3,820광년 (메이저 시차 1.17 kpc, Zhang et al. 2012) | 질량 17·반지름 1,420·광도 27만·3,490 K (Wittkowski et al. 2012)                       |

## 우주 거대 구조 출처 (1.17.0)

| 구조                         | 원 논문·자료                                                       |
| ---------------------------- | ------------------------------------------------------------------ |
| 국부 은하군                  | McConnachie (2012)                                                 |
| 처녀자리 은하단              | 거리 16.5 Mpc (Mei et al. 2007)                                    |
| 국부 공동                    | Tully & Fisher (1987), Tully et al. (2008)                         |
| 라니아케아 초은하단          | Tully, Courtois, Hoffman & Pomarède (2014), _Nature_ 513, 71       |
| 거대 인력체                  | Lynden-Bell et al. (1988), Dressler et al. (1987)                  |
| 페르세우스-물고기 초은하단   | Haynes & Giovanelli (1986)                                         |
| 머리털자리 은하단            | Abell 1656, 거리는 대략값                                          |
| 섀플리 초은하단              | Shapley (1930), Raychaudhury (1989)                                |
| 목동자리 공동                | Kirshner, Oemler, Schechter & Shectman (1981)                      |
| 물고기-고래 초은하단 복합체  | Tully (1987)                                                       |
| 슬론 장성                    | Gott et al. (2005)                                                 |
| KBC 공동                     | Keenan, Barger & Cowie (2013)                                      |
| 거대 호(Giant Arc)           | Lopez, Clowes & Williger (2022), _MNRAS_ 516, 1557                 |
| 거대 고리(Big Ring)          | Lopez et al. (2024), _JCAP_                                        |
| Huge-LQG                     | Clowes et al. (2013), _MNRAS_ 429, 2910                            |
| 헤르쿨레스-북쪽왕관자리 장성 | Horváth, Hakkila & Bagoly (2014), _A&A_ 561, L12                   |
| 우주 배경 복사               | 관측 가능한 우주 반지름 약 465억 광년, Planck Collaboration (2020) |

## 우주 지도 (`public/cosmos/`, 1.24.0부터)

`scripts/cosmos/`가 아래 공개 자료를 받아 만듭니다. 실행 중에는 저장소의 파일만 씁니다.

| 파일                                     | 내용                                          | 원본                                                                                                                                                                                                            | 이용 조건                         |
| ---------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `stars.bin`, `star-names.json`           | 별 109,400개의 자리·밝기·색, 이름 2,360개     | [HYG 별 목록](https://codeberg.org/astronexus/hyg)(Hipparcos·Yale·Gliese, David Nash)                                                                                                                           | CC BY-SA 4.0 (이 두 파일도 같음)  |
| `worlds.json`, `hosts.json`              | 외계 행성 6,461개와, HYG에 없는 그 별 3,947개 | [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/)                                                                                                                                            | 출처 표시                         |
| `galaxies-near.bin`, `galaxy-names.json` | 가까운 은하 43,335개                          | [2MASS Redshift Survey](http://tdc-www.harvard.edu/2mrs/) (Huchra et al. 2012)                                                                                                                                  | 출처 표시                         |
| `galaxies-far.bin`                       | 먼 은하 174,132개                             | [SDSS DR18](https://www.sdss.org/dr18/) SkyServer                                                                                                                                                               | 출처 표시(공개)                   |
| `quasars.bin`                            | 퀘이사 65,697개                               | [Milliquas v8](https://quasars.org/milliquas.htm) (Flesch 2023)                                                                                                                                                 | 출처 표시                         |
| `places.json`의 구상성단                 | 157개의 자리와 밝기                           | [Harris (1996, 2010판)](https://physics.mcmaster.ca/~harris/mwgc.dat)                                                                                                                                           | 출처 표시                         |
| `dwarfs.json`                            | 가까운 왜소은하 697개                         | [Local Volume Database v1.1.3](https://github.com/apace7/local_volume_database) (A. Pace 2025)                                                                                                                  | 출처 표시                         |
| `craft.json`, `paths/`                   | 우주선 100대의 자리와 지나온 길               | [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/)                                                                                                                                                              | 공개(NASA)                        |
| `pictures/`의 성운·은하                  | 사진과 실제 크기·방향                         | [ESO](https://www.eso.org/public/), [NSF NOIRLab](https://noirlab.edu/public/)(1.27.0에 더한 성운, 목록은 `scripts/cosmos/nebulae-list.txt`), [ESA/Hubble](https://esahubble.org/), 안드로메다은하는 Adam Evans | CC BY 4.0, 안드로메다는 CC BY 2.0 |
| `pictures/`의 우리 은하                  | 밖에서 본 상상도                              | [NASA/JPL-Caltech/R. Hurt](https://images.nasa.gov/details/PIA10748)                                                                                                                                            | 공개(NASA)                        |
| `pictures/`의 하늘                       | 지구에서 본 온 하늘                           | [NASA/Goddard SVS Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851), Gaia DR2                                                                                                                                | 공개(NASA)                        |
| `pictures/`의 배경 복사                  | 빅뱅의 잔광                                   | [Planck 2018 SMICA](https://irsa.ipac.caltech.edu/data/Planck/release_3/), ESA와 Planck Collaboration                                                                                                           | 출처 표시                         |
| `cities/`                                | 출발 도시의 하늘에서 본 땅                    | [EOX Sentinel-2 cloudless 2016](https://s2maps.eu)(Copernicus Sentinel 자료 수정), 길과 건물은 [OpenStreetMap](https://www.openstreetmap.org/copyright)                                                         | CC BY 4.0, ODbL                   |

- 사진 한 장마다의 저작자와 원본 주소는 `places.json`의 `credit`·`src`에 있고, 정보 창 아래에 보입니다.
- 우주선의 상태·날짜(`scripts/cosmos/craft-facts.mjs`)는 NASA·ESA·JAXA·ISRO의 임무 소개와 NSSDC, 위키백과의 임무 문서에서 확인했습니다(2027-01-02). 행성을 스친 날짜는 시험(`data.test.ts`)이 JPL 길과 행성 자리로 대조합니다.
- 미션 "보이저의 길"의 날짜와 발견(중력 도움, 고리의 얼음, 천왕성의 기운 축, 해왕성의 바람)은 [NASA 보이저 임무](https://science.nasa.gov/mission/voyager/)와 [NASA 행성 소개](https://science.nasa.gov/solar-system/)의 값입니다.
- 미션 "소행성 막기"의 방법은 [NASA 행성 방위](https://science.nasa.gov/planetary-defense/)의 설명을, 충돌 결과는 [DART](https://science.nasa.gov/mission/dart/)의 값(디모르포스의 궤도가 33분 짧아짐)을 따랐습니다. 소행성 이름과 이야기는 지어냈습니다.
- JPL에 길이 없는 우주선(`paths/`의 `kind`가 `sketch`)은 떠난 날과 닿은 날의 자리를 잇는 궤도를 풀어 그리고, 창에 어림한 길이라고 적습니다.
- 행성의 기온·중력·공기(`planet-facts.ts`)는 [NASA 행성 자료표](https://nssdc.gsfc.nasa.gov/planetary/factsheet/)와 임무 결과, 이름난 별의 잰 값(`stars.ts`)은 각 별의 논문값을 반올림한 것입니다.
- 적색이동은 H0 = 70, Ωm = 0.3의 공변 거리로 바꿨습니다. 은하단 안에서 시선 방향으로 늘어나는 모양은 은하단의 실제 크기로 되돌렸습니다.
- 다시 만들 때: 원본을 한 폴더에 받아 `pictures.py` → `paths.py` → `build-data.mjs` → `cities.py` 순서로 돌립니다.
