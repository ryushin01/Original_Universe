// 묶음 크기 예산(brotli, size-limit 기본): 처음 넣을 때(1.13.3) 잰 값을 1KB 단위로 올린 숫자입니다.
// 넘으면 pnpm size가 실패합니다. 숫자를 올려야 하면 이유를 PR에 적습니다.
module.exports = [
  {
    name: '첫 화면 메인 스레드 JS (index·app)',
    path: ['dist/client/assets/index-*.js', 'dist/client/assets/app-*.js'],
    limit: '130 kB',
  },
  {
    name: '첫 화면 CSS',
    path: 'dist/client/assets/app-*.css',
    limit: '9 kB',
  },
  {
    name: '3D 렌더링 워커',
    path: 'dist/client/assets/render.worker-*.js',
    limit: '205 kB',
  },
  {
    // 1.19.0에서 일식·월식, 가스 행성 대기 흐름 셰이더를 넣으려고 169 → 172 kB로 올림(사용자 결정, 1.18.0 168.6 kB)
    name: '3D 엔진(워커를 못 쓸 때 메인 스레드용)',
    path: [
      'dist/client/assets/Engine-*.js',
      // 1.24.0부터 우주 지도와 함께 쓰려고 three.js가 한 조각으로 모임(전에는 three.core)
      'dist/client/assets/three.module-*.js',
    ],
    limit: '172 kB',
  },
  {
    name: '나중에 받는 조각(전승·존재 모델·실제 모양)',
    path: [
      'dist/client/assets/lore-*.js',
      'dist/client/assets/bodies-*.js',
      'dist/client/assets/GLTFLoader-*.js',
      'dist/client/assets/SkeletonUtils-*.js',
      'dist/client/assets/meshopt_decoder.module-*.js',
      'dist/client/assets/shapeData-*.js',
    ],
    limit: '188 kB',
  },
  {
    // 1.14.0에서 별·은하 설명을 첫 화면·워커 묶음에서 떼어 이 조각으로 옮김(처음 잰 값 13.13 kB)
    // 1.17.0에서 별 5곳을 더해 14.95 kB가 되어 14 → 16 kB로 올림(사용자 결정, 정보 카드를 열 때만 받는 조각)
    name: '나중에 받는 조각(천체 설명·전승)',
    path: 'dist/client/assets/details-*.js',
    limit: '16 kB',
  },
  {
    name: '나중에 받는 조각(처음 고르지 않는 패널 8개, 1.15.4)',
    path: 'dist/client/assets/*Panel-*.js',
    limit: '14 kB',
  },
  {
    // 우주 지도(/cosmos/)에서만 받음. 처음 잰 값을 1KB 단위로 올린 숫자 (1.24.0)
    name: '우주 지도 페이지',
    path: 'dist/client/assets/cosmos-*.js',
    limit: '60 kB',
  },
  {
    // 지도가 뜬 뒤에 받음. 처음 잰 값을 1KB 단위로 올린 숫자 (1.26.0)
    name: '우주 지도의 정보 창',
    path: 'dist/client/assets/Card-*.js',
    limit: '18 kB',
  },
]
