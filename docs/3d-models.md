# 천체 3D 모델 바꾸기

지구·달·화성 같은 천체를 직접 구한 3D 모델(glTF)로 바꾸는 방법입니다. 저장소 맨 위 `models/bodies/` 폴더에 파일을 넣기만 하면 `pnpm dev`와 `pnpm build` 모두 자동으로 알아봅니다. 따로 등록하거나 스크립트를 돌릴 필요는 없습니다.

모델의 **모양과 텍스처**만 바꾸고, 빛·그림자·실제 고도 울퉁불퉁함·구름·밤 불빛·바다 반짝임·일식·재해 흔적 같은 효과는 지금처럼 입힙니다.

## 1. 넣는 법

1. 모델 파일을 `models/bodies/<천체 id>.glb`나 `models/bodies/<천체 id>.gltf`로 넣습니다.
2. 같은 폴더의 `models/bodies/sources.json`에 출처를 적습니다(아래 4절).
3. `pnpm dev`(http://localhost:3100)로 모양·크기·방향을 확인합니다. 방향이 틀리면 `sources.json`의 `turn`·`tilt`를 고칩니다.
4. 파일이 크면 `pnpm bodies`로 줄입니다(아래 5절, 선택).
5. README [출처](../README.md#출처) 표에 한 줄 더하고, 브랜치·PR로 올립니다. `main`에 병합하면 GitHub Pages에 배포됩니다.

되돌리려면 그 파일을 지우면 됩니다(`sources.json`의 줄도 함께 지웁니다).

### 천체 id

`sun`, `mercury`, `venus`, `earth`, `moon`, `mars`, `ceres`, `jupiter`, `io`, `europa`, `ganymede`, `callisto`, `saturn`, `titan`, `uranus`, `neptune`, `pluto`, `halley`, `apophis`

- 파일 이름은 소문자 천체 id 그대로입니다(`Earth.glb`, `earth-4k.glb`는 쓰지 않음).
- 천체 id가 아닌 이름의 모델은 쓰지 않고, 개발자 도구 콘솔에 `models/bodies: 이름이 천체 id와 다른 파일은 쓰지 않습니다 (…)` 경고를 남깁니다.
- 같은 천체에 `.glb`와 `.gltf`가 함께 있으면 `.glb`를 씁니다.
- 모델 파일은 폴더 바로 아래에 둡니다. 하위 폴더의 `.glb`·`.gltf`는 모델로 보지 않습니다.

## 2. 지원 형식

| 형식              | 설명                                                                                                                                                                                                                                   |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.glb`            | 권장. 모양·텍스처가 한 파일에 들어 있습니다.                                                                                                                                                                                           |
| `.gltf`           | 함께 오는 `.bin`·이미지(`.png`, `.jpg`, `.jpeg`, `.webp`, `.ktx2`)도 `models/bodies/` 아래(하위 폴더 가능)에 둡니다. 장면은 **파일 이름**으로 찾으므로, 여러 모델을 넣을 때는 `earth.bin`, `earth-color.jpg`처럼 겹치지 않게 짓습니다. |
| meshopt 압축      | 지원(`EXT_meshopt_compression`, `pnpm bodies`가 만드는 형식)                                                                                                                                                                           |
| WebP 텍스처       | 지원(`EXT_texture_webp`)                                                                                                                                                                                                               |
| Draco·KTX2(Basis) | 해독기를 싣지 않아 **지원하지 않습니다**. 이런 모델은 기본 모습으로 돌아갑니다. Blender 등에서 압축 없이 다시 내보내고 필요하면 `pnpm bodies`로 줄입니다.                                                                              |

## 3. 장면에 맞추는 규칙

장면이 모델을 받으면 다음처럼 맞춥니다. 모델을 미리 손볼 필요는 없습니다.

- **위치:** 모든 메시를 하나로 합친 뒤 경계 상자의 가운데를 천체 중심에 맞춥니다. 노드의 이동·회전·크기도 반영합니다.
- **크기:** 가운데에서 가장 먼 점이 천체 반지름이 되도록 키우거나 줄입니다. 그래서 모델 단위(m, km)는 상관없습니다.
- **방향:** 북극이 위(+Y)이고 경도 0°가 +X 쪽인 모델을 기준으로 합니다. 다르면 `sources.json`에서 `tilt`(가로축 회전, 도)로 세우고 `turn`(세로축 회전, 도)으로 돌립니다. 자전축 기울기와 자전은 장면이 따로 줍니다.
- **고리:** 장면이 고리를 따로 그리므로, 위아래 두께가 가로 폭의 10%보다 얇은 납작한 부분(고리 원판 등)은 기본으로 뺍니다. 남기려면 `keepRings: true`.
- **텍스처:** 모델 재질의 기본 색 지도(`baseColorTexture`) 중 처음 것 하나를 모델 UV로 입힙니다. 노멀·거칠기 지도 등 나머지 재질은 쓰지 않습니다. 텍스처가 없으면 지금 천체 텍스처를 경위도로 입힙니다.
- **효과:** 실제 고도·구름·밤 불빛 같은 효과 지도는 모델 UV와 상관없이 정점 방향의 경위도로 입힙니다. 모델 텍스처에 이미 지형 음영이 있고 그 천체에 실제 고도 지도가 없으면 울퉁불퉁함은 끕니다.
- 모델을 넣으면 고해상도 낮 지도(`textures-hd/`)와 핼리·아포피스의 실제 모양 모델은 쓰지 않습니다(밤 불빛·구름 고해상도는 그대로).
- 애니메이션·뼈대는 쓰지 않습니다.

### 블랙홀 모델 (`blackhole`)

천체는 아니지만 같은 폴더에 `models/bodies/blackhole.glb`(또는 `.gltf`)로 넣으면, 블랙홀이 나오는 세 곳(태양을 블랙홀로 바꿨을 때, 곁을 지나가는 블랙홀, 우리 은하 중심)에서 셰이더로 그린 블랙홀 그림 대신 이 모델을 보여 줍니다.

- 천체 모델과 달리 **모양·재질·애니메이션을 모델 그대로** 씁니다. 가운데를 맞추고 가장 긴 쪽이 블랙홀 그림 크기에 맞도록 크기만 조절합니다. 원반은 모델의 XZ 평면(위가 +Y)에 놓여 있어야 황도면·은하면과 나란합니다.
- 장면에 조명이 없으므로 **스스로 빛나는 재질(emissive 색·지도)**로 모습이 정해진 모델이어야 합니다. 빛을 받아야 보이는 재질, 뒤 배경을 휘게 하는 굴절 재질, 빛 번짐(bloom) 같은 뷰어 효과에 기대는 모델은 다르게 보입니다.
- 애니메이션(원반 회전 등)은 그대로 재생합니다. `pnpm bodies`로 줄일 때 `sources.json`에 `"keepAnimations": true`를 적어야 남습니다.
- 모델이 없거나 받지 못하면 지금의 블랙홀 그림을 그대로 씁니다.

## 4. 출처·라이선스 기록

`models/bodies/sources.json`에 모델마다 한 항목을 적습니다. 폴더에 있는 모델의 `title`·`author`·`license`·`url` 중 하나라도 빠지면 테스트(`bodyFiles.test.ts`)가 실패해 CI를 통과하지 못합니다.

```json
{
  "bodies": [
    {
      "id": "earth",
      "title": "모델 이름",
      "author": "만든 사람",
      "license": "CC BY 4.0",
      "url": "https://…",
      "turn": 0,
      "tilt": 0,
      "keepRings": false,
      "textureSize": 2048
    }
  ]
}
```

- 필수: `id`, `title`, `author`, `license`, `url`
- 선택: `turn`·`tilt`(도, 기본 0), `keepRings`(기본 `false`), `textureSize`(`pnpm bodies`가 줄일 텍스처 가로 크기, 기본 2048), `vertices`(`pnpm bodies`가 줄일 정점 수, 기본 30000), `keepAnimations`(`pnpm bodies`가 애니메이션을 남길지, 기본 `false`. 블랙홀 모델용)
- README [출처](../README.md#출처) 표에도 같은 내용을 한 줄 더합니다. 자세한 출처 원칙은 [data-sources.md](data-sources.md).
- 라이선스는 상업 이용 제한이 없는 것(CC0, CC BY 등)을 권합니다. CC BY는 작가 표기를 지켜야 하고, 비상업(NC)·변경 금지(ND)·출처 불명 모델은 넣지 않습니다.

## 5. 파일 크기와 압축

모델은 빌드 결과 `assets/`에 들어가고 서비스 워커가 설치 때 모두 미리 받으므로(오프라인용), 모델 크기만큼 첫 방문과 설치가 무거워집니다.

- 권장: 한 천체에 **5 MB 이하**, 정점 수만 개 이하, 텍스처 가로 2048~4096. 장면이 정점을 삼각형마다 풀어 쓰므로(약 6배) 정점이 십만 개를 넘으면 GPU 없는 환경(CI의 SwiftShader E2E)과 느린 기기에서 장면이 버거워집니다(달 17만 개로 CI E2E가 시간 초과한 적이 있음).
- 큰 모델은 `pnpm bodies`(일부만: `pnpm bodies earth moon`)로 줄입니다. `cwebp`가 필요합니다(macOS: `brew install webp`).
  - 정점이 `vertices`보다 많으면 그 수까지 줄이기(오차는 반지름의 0.1%까지) + 같은 정점 합치기 + meshopt 압축
  - 텍스처는 `textureSize`보다 크면 그 크기로 줄여 WebP로(작은 텍스처를 키우지는 않음)
  - 법선·접선, 애니메이션·뼈대 지우기(법선은 장면이 모양에서 다시 계산)
  - 옛 재질 형식(`KHR_materials_pbrSpecularGlossiness`)은 색과 색 지도만 기본 재질로 옮기기
  - 결과는 `models/bodies/<id>.glb` 한 파일이고, 원본(`.gltf`의 `.bin`·이미지 포함)은 `.cache/bodies-originals/<id>-<시각>/`로 옮겨 둡니다(커밋 안 됨).
- 예: 블랙홀(Theia Prime F)은 원본 약 16 MB(정점 36만 개) → 정점을 줄이지 않고(`vertices: 400000`) 약 2.9 MB.
- 예: 달(NASA CGI Moon Kit)은 원본 약 93 MB(정점 206만 개, 텍스처 8192×4096) → 정점 약 5만 개, `textureSize: 4096`으로 약 1.6 MB.
- 이 모델들은 묶음 크기 예산(`.size-limit.cjs`) 밖이라 예산 검사가 막지 않습니다. 대신 PR 본문에 파일 크기를 적습니다.

## 6. 없거나 깨졌을 때

- 파일이 없으면 지금 기본 모습(구 + 텍스처, 핼리·아포피스는 실제 모양)을 씁니다.
- 파일이 깨졌거나 받지 못하면(지원하지 않는 압축, 잘못된 JSON 등) 오류를 삼키고 기본 모습을 그대로 둡니다. 화면이 멈추거나 오류 안내가 뜨지 않습니다.
- 오프라인: 모델도 서비스 워커가 미리 받으므로 설치 뒤에는 오프라인에서도 보입니다. 받기 전에 끊기면 기본 모습입니다.

## 7. 배포 때 주의

- 모델 파일·`sources.json`·README 출처 표를 같은 PR에 함께 올립니다.
- 커밋 전 husky가 Prettier를 돌리므로 `.gltf`(JSON)는 제외해 두었습니다(`.prettierignore`).
- 운영 주소는 하위 경로(`/Original_Universe/`)지만, 모델 주소는 Vite가 빌드 때 붙여 주므로 신경 쓸 것이 없습니다.
- 배포 뒤 https://ryushin01.github.io/Original_Universe/ 에서 그 천체로 가 모델이 보이는지 확인합니다.

## 8. 안 되는 것

- 천체 id 목록에 없는 새 천체(예: 다른 위성)를 모델만으로 더하기 — 천체 자료(`model/solar/bodies.ts`)를 먼저 더해야 합니다.
- 고리·대기·구름을 모델로 바꾸기 — 장면이 따로 그립니다.
- 노멀·거칠기·발광 지도 등 모델 재질 그대로 쓰기, 애니메이션
- Draco·KTX2(Basis) 압축 모델
- 블랙홀 말고 다른 효과(성운·초신성 등)를 모델로 바꾸기
- 소개 화면의 은하·태양계 전경, 우주적 존재의 몸(`public/models/`, `pnpm models`)은 이 방식 밖입니다.

## 9. 코드 위치

- 파일 찾기: `src/pages/universe/ui/scene/solar/bodyFiles.ts`(`import.meta.glob`)
- 맞추기·불러오기: `src/pages/universe/ui/scene/solar/bodyModel.ts`
- 장면에 넣기: `src/pages/universe/ui/scene/solar/SolarScene.ts`(`loadBodyModel`), 셰이더 `lib/shaders.ts`의 `uModelMap`
- 블랙홀 모델: `src/pages/universe/ui/scene/blackHoleModel.ts`(다듬기·복제·애니메이션), `common.ts`의 `blackHoleSlot`(그림 대신 모델 보여 주기)
- 줄이기: `scripts/optimize-bodies.mjs`(`pnpm bodies`)
- 서비스 워커 목록: `scripts/finalize-sw.mjs`(하위 폴더까지)
