// 우주 모드에 놓는 우주선 100대. 위치는 NASA JPL Horizons(jpl 번호)나 내려앉은 곳의 위도·경도로 정합니다.
// 줄 형식: 식별자|JPL 번호 또는 천체@위도,경도|한국어 이름|영어 이름|기관|발사 연도|묶음|모양|한국어 설명|영어 설명
// 묶음: out 태양계 밖으로, sun 태양 관측, eyes 망원경, inner 수성·금성, moon 달, mars 화성, rocks 소행성·혜성, giants 목성·토성
// 모양: dish 큰 접시 안테나 탐사선, orbiter 궤도선, scope 망원경, lander 착륙선, rover 탐사차, shield 열 방패 탐사선
export const CRAFT = `
voyager-1|-31|보이저 1호|Voyager 1|NASA|1977|out|dish|목성과 토성을 지나 2012년에 태양권을 벗어난, 지구에서 가장 먼 인공물입니다.|The farthest human-made object. It passed Jupiter and Saturn and left the heliosphere in 2012.
voyager-2|-32|보이저 2호|Voyager 2|NASA|1977|out|dish|목성·토성·천왕성·해왕성을 모두 찾아간 유일한 탐사선입니다.|The only spacecraft to have visited Jupiter, Saturn, Uranus and Neptune.
pioneer-10|-23|파이어니어 10호|Pioneer 10|NASA|1972|out|dish|소행성대를 처음 건너고 목성을 처음 가까이서 본 탐사선입니다. 2003년에 신호가 끊겼습니다.|The first to cross the asteroid belt and to see Jupiter up close. Its signal was lost in 2003.
pioneer-11|-24|파이어니어 11호|Pioneer 11|NASA|1973|out|dish|토성을 처음 가까이서 지나간 탐사선입니다. 1995년에 임무를 마쳤습니다.|The first to fly past Saturn. Its mission ended in 1995.
new-horizons|-98|뉴허라이즌스|New Horizons|NASA|2006|out|dish|2015년에 명왕성을, 2019년에 카이퍼 벨트의 아로코스를 지나갔습니다.|It flew past Pluto in 2015 and Arrokoth in the Kuiper belt in 2019.
ulysses|-55|율리시스|Ulysses|ESA·NASA|1990|sun|dish|태양의 남극과 북극 위를 처음으로 지나며 관측했습니다.|The first to fly over the poles of the Sun.
parker|-96|파커 태양 탐사선|Parker Solar Probe|NASA|2018|sun|shield|태양의 바깥 대기 속으로 들어간 첫 탐사선이고, 가장 빠른 인공물입니다.|The first to enter the Sun's outer atmosphere, and the fastest human-made object.
solar-orbiter|-144|솔라 오비터|Solar Orbiter|ESA·NASA|2020|sun|shield|태양의 극지방을 비스듬한 궤도에서 내려다봅니다.|It looks down on the Sun's poles from a tilted orbit.
soho|-21|소호|SOHO|ESA·NASA|1995|sun|orbiter|30년 넘게 태양을 지켜보며 혜성도 5천 개 넘게 찾았습니다.|It has watched the Sun for over 30 years and found more than 5,000 comets.
ace|-92|에이스|ACE|NASA|1997|sun|orbiter|태양풍이 지구에 닿기 전에 미리 재는 관측선입니다.|It samples the solar wind before it reaches Earth.
wind|-8|윈드|Wind|NASA|1994|sun|orbiter|태양풍의 입자와 자기장을 재고 있습니다.|It measures the particles and fields of the solar wind.
dscovr|-78|디스커버|DSCOVR|NOAA·NASA|2015|sun|orbiter|태양풍을 재고, 해가 비치는 지구 전체를 사진으로 찍습니다.|It watches the solar wind and photographs the whole sunlit Earth.
stereo-a|-234|스테레오 A|STEREO-A|NASA|2006|sun|orbiter|지구보다 앞서 태양을 돌며 태양 폭풍을 옆에서 봅니다.|It orbits the Sun ahead of Earth and sees solar storms from the side.
stereo-b|-235|스테레오 B|STEREO-B|NASA|2006|sun|orbiter|지구 뒤를 따라 돌던 쌍둥이입니다. 2014년에 연락이 끊겼습니다.|The twin that trailed Earth. Contact was lost in 2014.
aditya-l1|-156|아디티야 L1|Aditya-L1|ISRO|2023|sun|orbiter|인도의 첫 태양 관측선입니다.|India's first solar observatory.
imap|-43|아이맵|IMAP|NASA|2025|sun|orbiter|태양권의 가장자리를 지도로 그리려고 떠난 관측선입니다.|It set out to map the edge of the heliosphere.
ice|-111|아이스|ICE|NASA·ESA|1978|sun|orbiter|1985년에 혜성의 꼬리를 처음으로 지나간 탐사선입니다.|The first to fly through the tail of a comet, in 1985.
jwst|-170|제임스 웹 우주 망원경|James Webb Space Telescope|NASA·ESA·CSA|2021|eyes|scope|금을 입힌 6.5미터 거울로 첫 은하들의 적외선을 봅니다.|Its 6.5-metre gold mirror sees the infrared glow of the first galaxies.
hubble|earth@28.5,-80,540|허블 우주 망원경|Hubble Space Telescope|NASA·ESA|1990|eyes|scope|대기 위에서 30년 넘게 우주를 찍어 온 망원경입니다.|It has photographed the universe from above the air for over 30 years.
gaia|earth@10,40,1500000|가이아|Gaia|ESA|2013|eyes|scope|별 약 20억 개의 자리와 움직임을 잰 지도 제작자입니다. 2025년에 임무를 마쳤습니다.|The map-maker that measured about two billion stars. Retired in 2025.
euclid|-680|유클리드|Euclid|ESA|2023|eyes|scope|암흑 물질과 암흑 에너지를 알아보려고 은하 수십억 개를 찍고 있습니다.|It is imaging billions of galaxies to study dark matter and dark energy.
kepler|-227|케플러|Kepler|NASA|2009|eyes|scope|외계 행성 2,600개 넘게 찾아낸 망원경입니다.|The telescope that found over 2,600 planets round other stars.
tess|-95|테스|TESS|NASA|2018|eyes|scope|가까운 밝은 별 둘레의 행성을 찾고 있습니다.|It looks for planets round bright stars near us.
chandra|-151|찬드라|Chandra|NASA|1999|eyes|scope|블랙홀과 폭발한 별의 엑스선을 봅니다.|It sees X-rays from black holes and exploded stars.
spitzer|-79|스피처 우주 망원경|Spitzer Space Telescope|NASA|2003|eyes|scope|먼지 너머를 적외선으로 본 망원경입니다. 2020년에 꺼졌습니다.|An infrared telescope that saw through dust. Switched off in 2020.
herschel|-486|허셜|Herschel|ESA|2009|eyes|scope|차가운 우주를 본 3.5미터 적외선 망원경입니다.|A 3.5-metre infrared telescope for the cold universe.
planck|-489|플랑크|Planck|ESA|2009|eyes|scope|이 지도의 끝에 있는 우주 배경 복사를 그린 관측선입니다.|It drew the oldest light, at the edge of this map.
wmap|-165|더블유맵|WMAP|NASA|2001|eyes|scope|우주의 나이를 137억 년으로 좁힌 관측선입니다.|It pinned the age of the universe to about 13.7 billion years.
wise|earth@-30,110,500|와이즈|WISE|NASA|2009|eyes|scope|온 하늘을 적외선으로 찍고 소행성을 찾았습니다. 2024년에 대기에서 사라졌습니다.|It mapped the sky in infrared and hunted asteroids until 2024.
integral|-198|인테그랄|INTEGRAL|ESA|2002|eyes|scope|감마선 폭발을 지켜본 관측선입니다.|It watched for bursts of gamma rays.
roman|-211|로먼 우주 망원경|Roman Space Telescope|NASA|2026|eyes|scope|허블보다 100배 넓은 하늘을 한 번에 찍습니다.|It sees a patch of sky 100 times wider than Hubble's.
messenger|mercury@54.4,-149.9|메신저|MESSENGER|NASA|2004|inner|orbiter|수성을 처음으로 돈 탐사선입니다. 2015년에 수성에 떨어졌습니다.|The first to orbit Mercury. It fell to the surface in 2015.
bepicolombo|-121|베피콜롬보|BepiColombo|ESA·JAXA|2018|inner|orbiter|수성을 도는 두 궤도선을 싣고 갔습니다.|It carried two orbiters to Mercury.
venera-7|venus@-5,-9|베네라 7호|Venera 7|소련|1970|inner|lander|다른 행성의 땅에서 처음으로 신호를 보냈습니다.|The first to send a signal from the surface of another planet.
venera-9|venus@31,-69|베네라 9호|Venera 9|소련|1975|inner|lander|다른 행성의 땅을 찍은 첫 사진을 보냈습니다.|It sent the first picture from the surface of another planet.
venera-13|venus@-7.5,-57|베네라 13호|Venera 13|소련|1981|inner|lander|457도의 금성 땅에서 127분을 버티며 소리까지 녹음했습니다.|It lasted 127 minutes on Venus at 457 degrees, and recorded sound.
magellan|venus@10,20,300|마젤란|Magellan|NASA|1989|inner|dish|레이더로 금성 땅의 98퍼센트를 그렸습니다.|Its radar mapped 98 per cent of Venus.
venus-express|venus@70,60,300|비너스 익스프레스|Venus Express|ESA|2005|inner|orbiter|8년 동안 금성의 구름을 지켜보았습니다.|It watched the clouds of Venus for eight years.
akatsuki|venus@0,120,1000|아카쓰키|Akatsuki|JAXA|2010|inner|orbiter|한 번 놓친 금성 궤도에 5년 뒤 다시 들어간 탐사선입니다.|It missed Venus once, then got into orbit five years later.
luna-9|moon@7.1,-64.4|루나 9호|Luna 9|소련|1966|moon|lander|달에 처음으로 사뿐히 내려앉았습니다.|The first soft landing on the Moon.
surveyor-1|moon@-2.5,-43.3|서베이어 1호|Surveyor 1|NASA|1966|moon|lander|아폴로보다 먼저 달 땅이 단단한지 알아보았습니다.|It checked that the ground was firm before Apollo.
apollo-11|moon@0.67,23.47|아폴로 11호|Apollo 11|NASA|1969|moon|lander|사람이 처음으로 달에 발을 디딘 곳입니다.|Where people first stepped onto the Moon.
apollo-12|moon@-3.01,-23.42|아폴로 12호|Apollo 12|NASA|1969|moon|lander|서베이어 3호 바로 옆에 내려앉았습니다.|It landed right beside Surveyor 3.
apollo-14|moon@-3.65,-17.47|아폴로 14호|Apollo 14|NASA|1971|moon|lander|달에서 골프공을 친 비행입니다.|The flight that hit golf balls on the Moon.
apollo-15|moon@26.13,3.63|아폴로 15호|Apollo 15|NASA|1971|moon|lander|달 탐사 자동차를 처음으로 몰았습니다.|The first to drive a car on the Moon.
apollo-16|moon@-8.97,15.5|아폴로 16호|Apollo 16|NASA|1972|moon|lander|달의 고원 지대에 처음 내렸습니다.|The first landing in the lunar highlands.
apollo-17|moon@20.19,30.77|아폴로 17호|Apollo 17|NASA|1972|moon|lander|지금까지 사람이 마지막으로 달을 걸은 비행입니다.|The last time people walked on the Moon so far.
luna-16|moon@-0.51,56.36|루나 16호|Luna 16|소련|1970|moon|lander|사람 없이 달 흙을 떠서 지구로 돌려보낸 첫 탐사선입니다.|The first robot to bring Moon soil back to Earth.
lunokhod-1|moon@38.24,-35.0|루노호트 1호|Lunokhod 1|소련|1970|moon|rover|다른 천체를 처음으로 달린 탐사차입니다.|The first rover on another world.
lunokhod-2|moon@25.83,30.92|루노호트 2호|Lunokhod 2|소련|1973|moon|rover|달에서 39킬로미터를 달렸습니다.|It drove 39 kilometres across the Moon.
change-3|moon@44.12,-19.51|창어 3호|Chang'e 3|CNSA|2013|moon|lander|37년 만에 달에 사뿐히 내려앉았습니다.|The first soft landing on the Moon in 37 years.
change-4|moon@-45.44,177.6|창어 4호|Chang'e 4|CNSA|2018|moon|lander|달의 뒷면에 처음으로 내려앉았습니다.|The first landing on the far side of the Moon.
change-5|moon@43.06,-51.92|창어 5호|Chang'e 5|CNSA|2020|moon|lander|달의 흙 1.7킬로그램을 지구로 가져왔습니다.|It brought home 1.7 kilograms of the Moon.
change-6|moon@-41.64,-153.99|창어 6호|Chang'e 6|CNSA|2024|moon|lander|달 뒷면의 흙을 처음으로 가져왔습니다.|The first to bring back soil from the far side.
chandrayaan-2|moon@80,60,100|찬드라얀 2호|Chandrayaan-2|ISRO|2019|moon|orbiter|착륙선은 잃었지만 궤도선은 지금도 달을 돕니다.|Its lander was lost, but the orbiter still circles the Moon.
chandrayaan-3|moon@-69.37,32.32|찬드라얀 3호|Chandrayaan-3|ISRO|2023|moon|lander|달 남극 가까이에 처음으로 내려앉았습니다.|The first landing near the Moon's south pole.
slim|moon@-13.32,25.25|슬림|SLIM|JAXA|2023|moon|lander|목표에서 55미터 안에 내려앉은 정밀 착륙선입니다.|A precision lander that touched down within 55 metres of its target.
odysseus|moon@-80.13,1.44|오디세우스|Odysseus|Intuitive Machines|2024|moon|lander|민간 회사가 달에 내려놓은 첫 착륙선입니다. 한쪽으로 기울어 섰습니다.|The first private lander to reach the Moon. It came to rest tilted over.
blue-ghost|moon@18.56,61.81|블루 고스트|Blue Ghost|Firefly|2025|moon|lander|달에 똑바로 내려앉아 두 주 동안 일한 민간 착륙선입니다.|A private lander that touched down upright and worked for two weeks.
lro|moon@80,10,100|달 정찰 궤도선|Lunar Reconnaissance Orbiter|NASA|2009|moon|orbiter|아폴로의 발자국까지 찍은 달의 지도 제작자입니다.|The Moon's map-maker. It can even see Apollo's footprints.
danuri|moon@-60,-100,100|다누리|Danuri|KARI|2022|moon|orbiter|우리나라의 첫 달 탐사선입니다.|South Korea's first mission to the Moon.
artemis-1|earth@28.6,-120,70000|아르테미스 1호|Artemis I|NASA|2022|moon|orbiter|사람 없이 달을 돌아온 오리온 우주선의 첫 비행입니다.|The first flight of Orion, round the Moon and back without a crew.
mariner-9|mars@20,60,1600|마리너 9호|Mariner 9|NASA|1971|mars|orbiter|다른 행성을 처음으로 돈 탐사선입니다.|The first to orbit another planet.
mars-3|mars@-45,-158|마르스 3호|Mars 3|소련|1971|mars|lander|화성에 처음으로 사뿐히 내렸지만 곧 소식이 끊겼습니다.|The first soft landing on Mars. It fell silent soon after.
viking-1|mars@22.48,-49.97|바이킹 1호|Viking 1|NASA|1975|mars|lander|화성 땅에서 6년 동안 일했습니다.|It worked on the surface of Mars for six years.
viking-2|mars@47.97,134.26|바이킹 2호|Viking 2|NASA|1975|mars|lander|겨울 아침 화성 땅의 서리를 찍었습니다.|It photographed frost on a Martian winter morning.
pathfinder|mars@19.13,-33.22|패스파인더|Mars Pathfinder|NASA|1996|mars|rover|소저너가 화성을 달린 첫 탐사차가 되었습니다.|Its Sojourner was the first rover to drive on Mars.
spirit|mars@-14.57,175.47|스피릿|Spirit|NASA|2003|mars|rover|석 달 예정이던 임무를 6년 넘게 이어 갔습니다.|Planned for three months, it worked for over six years.
opportunity|mars@-1.95,-5.53|오퍼튜니티|Opportunity|NASA|2003|mars|rover|화성에서 45킬로미터를 달린 기록을 가졌습니다.|It holds the record: 45 kilometres on Mars.
beagle-2|mars@11.53,90.43|비글 2호|Beagle 2|영국|2003|mars|lander|내려앉고도 소식이 없다가 2015년에 사진으로 찾은 착륙선입니다.|It landed, never called home, and was found in a photo in 2015.
phoenix|mars@68.22,-125.75|피닉스|Phoenix|NASA|2007|mars|lander|화성 북극 가까운 땅에서 물 얼음을 찾았습니다.|It found water ice near the north pole of Mars.
curiosity|mars@-4.59,137.44|큐리오시티|Curiosity|NASA|2011|mars|rover|옛 호수였던 게일 분화구의 산을 오르고 있습니다.|It is climbing a mountain inside Gale crater, once a lake.
insight|mars@4.5,135.62|인사이트|InSight|NASA|2018|mars|lander|화성의 지진 1,300번을 들었습니다.|It listened to over 1,300 marsquakes.
perseverance|mars@18.44,77.45|퍼서비어런스|Perseverance|NASA|2020|mars|rover|옛 삼각주에서 지구로 가져올 돌을 모으고 있습니다.|It is collecting rocks from an ancient delta to bring home.
ingenuity|mars@18.48,77.35|인저뉴어티|Ingenuity|NASA|2020|mars|rover|다른 행성에서 처음 난 헬리콥터입니다. 다섯 번 날 계획이었지만 일흔두 번 날았습니다.|The first aircraft to fly on another planet. Planned for five flights, it made 72.
zhurong|mars@25.07,109.93|주룽|Zhurong|CNSA|2020|mars|rover|중국의 첫 화성 탐사차입니다.|China's first Mars rover.
mars-odyssey|mars@60,-30,400|마스 오디세이|Mars Odyssey|NASA|2001|mars|orbiter|20년 넘게 화성을 돌며 땅속 얼음을 찾았습니다.|Over 20 years in orbit, it mapped ice under the ground.
mars-express|mars@-50,20,700|마스 익스프레스|Mars Express|ESA|2003|mars|orbiter|레이더로 남극 얼음 아래를 들여다봅니다.|Its radar looks beneath the southern ice.
mro|mars@30,-140,300|화성 정찰 궤도선|Mars Reconnaissance Orbiter|NASA|2005|mars|orbiter|책상만 한 것도 구별하는 사진기로 화성을 찍습니다.|Its camera can pick out something the size of a desk.
maven|mars@-20,170,900|메이븐|MAVEN|NASA|2013|mars|orbiter|화성의 대기가 우주로 새어 나간 까닭을 알아냈습니다.|It found out how Mars lost its air to space.
tgo|mars@10,-80,400|엑소마스 가스 추적 궤도선|ExoMars Trace Gas Orbiter|ESA|2016|mars|orbiter|대기 속 아주 적은 기체를 찾습니다.|It sniffs out the rarest gases in the Martian air.
hope|mars@0,40,20000|아말|Hope|UAE|2020|mars|orbiter|화성의 하루와 사계절 날씨를 한눈에 봅니다.|It sees the weather of a whole Martian day.
mmx|=mmx|엠엠엑스|MMX|JAXA|2026|mars|orbiter|화성의 위성 포보스에서 흙을 떠 지구로 가져올 탐사선입니다.|It is off to scoop soil from Mars's moon Phobos and bring it home.
rosetta|-226|로제타|Rosetta|ESA|2004|rocks|orbiter|혜성을 처음으로 따라 돌고 착륙선을 내려보냈습니다.|The first to orbit a comet and set down a lander.
philae|=philae|필레|Philae|ESA|2004|rocks|lander|혜성에 내려앉은 첫 착륙선입니다. 튕겨 올랐다가 그늘진 틈에 멈췄습니다.|The first lander on a comet. It bounced, and came to rest in a shady crack.
near|=near|니어 슈메이커|NEAR Shoemaker|NASA|1996|rocks|orbiter|소행성을 처음으로 돌고, 처음으로 내려앉았습니다.|The first to orbit an asteroid, and the first to land on one.
hayabusa-2|-37|하야부사 2호|Hayabusa2|JAXA|2014|rocks|orbiter|류구의 흙을 가져오고 다음 소행성으로 가고 있습니다.|It brought home a piece of Ryugu and is on its way to another asteroid.
osiris-rex|-64|오시리스 렉스|OSIRIS-REx|NASA|2016|rocks|orbiter|베누의 흙을 가져오고 아포피스로 가고 있습니다.|It brought home a piece of Bennu and is heading for Apophis.
dawn|-203|돈|Dawn|NASA|2007|rocks|orbiter|베스타와 세레스, 두 천체를 차례로 돈 유일한 탐사선입니다.|The only one to orbit two worlds: Vesta, then Ceres.
lucy|-49|루시|Lucy|NASA|2021|rocks|orbiter|목성과 함께 도는 트로이 소행성들을 찾아갑니다.|It is on a tour of the Trojan asteroids that share Jupiter's orbit.
psyche|-255|프시케|Psyche|NASA|2023|rocks|orbiter|쇠로 된 소행성 프시케로 가고 있습니다.|It is on its way to the metal asteroid Psyche.
hera|-91|헤라|Hera|ESA|2024|rocks|orbiter|다트가 부딪힌 소행성을 살피러 갔습니다.|It went to inspect the asteroid that DART struck.
tianwen-2|=tianwen-2|톈원 2호|Tianwen-2|CNSA|2025|rocks|orbiter|지구 곁을 맴도는 작은 소행성 카모오알레바에서 흙을 떠 올 탐사선입니다.|It is to bring home a piece of Kamoʻoalewa, a small asteroid that keeps the Earth company.
roadster|=roadster|테슬라 로드스터|Tesla Roadster|SpaceX|2018|rocks|orbiter|팰컨 헤비의 첫 비행에 실려 태양을 도는 자동차입니다.|A car sent round the Sun on the first Falcon Heavy flight.
galileo|jupiter@0,30,200|갈릴레오|Galileo|NASA|1989|giants|dish|목성을 처음으로 돈 탐사선입니다. 2003년에 목성 속으로 들어갔습니다.|The first to orbit Jupiter. It plunged in, in 2003.
juno|-61|주노|Juno|NASA|2011|giants|orbiter|목성의 극지방 위를 지나며 구름 속을 들여다봅니다.|It passes over Jupiter's poles and looks beneath the clouds.
cassini|saturn@9.4,-53,1000|카시니|Cassini|NASA·ESA|1997|giants|dish|13년 동안 토성을 돌고 2017년에 토성 속으로 들어갔습니다.|Thirteen years round Saturn, then a last dive into it in 2017.
huygens|titan@-10.25,167.66|하위헌스|Huygens|ESA|1997|giants|lander|타이탄에 내려앉은 탐사선입니다. 지금까지 가장 먼 착륙입니다.|It landed on Titan, the most distant landing ever made.
europa-clipper|-159|유로파 클리퍼|Europa Clipper|NASA|2024|giants|orbiter|얼음 아래 바다가 있는 유로파로 가고 있습니다.|It is on its way to Europa, and the ocean under its ice.
juice|-28|주스|JUICE|ESA|2023|giants|orbiter|목성의 얼음 위성 셋을 찾아가고 있습니다.|It is heading for three icy moons of Jupiter.
`
  .trim()
  .split('\n')
  .map((line) => {
    const [id, at, ko, en, agency, year, group, shape, aboutKo, aboutEn] =
      line.split('|')
    return {
      id,
      at,
      ko,
      en,
      agency,
      year: +year,
      group,
      shape,
      aboutKo,
      aboutEn,
    }
  })
