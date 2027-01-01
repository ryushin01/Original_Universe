// 우주선의 발사일·도착일·지금 상태입니다(2027-01-02에 확인). 이름과 설명, 자리는 craft-list.mjs에 있습니다.
// 줄 형식: 식별자|상태|발사일|도착한 곳@날짜|지금 상태(한국어)|지금 상태(영어)|다음에 할 일(한국어)|다음에 할 일(영어)|임무 소개 주소
// 상태: on 일하는 중, off 멈춤, gone 타 버렸거나 부딪혀 사라짐. 날짜를 달까지만 알면 달까지만 적음
// 확인한 곳: NASA·ESA·JAXA·ISRO의 임무 소개, NASA NSSDC, 영어 위키백과의 임무 문서
export const FACTS = `
voyager-1|on|1977-09-05||신호가 오갑니다. 2026년 11월 14일부터 24일 동안 자료가 끊겼다가 12월 8일에 돌아왔고, 관측은 아직 쉬고 있습니다.|In touch. Its data stopped for 24 days from 14 November 2026 and came back on 8 December. Science is still paused.|태양계를 아주 떠나는 길입니다. 약 4만 년 뒤에는 태양보다 별 글리제 445에 더 가까워집니다.|It is leaving the Solar System for good. In about 40,000 years it will be nearer to the star Gliese 445 than to the Sun.|https://science.nasa.gov/mission/voyager/
voyager-2|on|1977-08-20||관측기 세 대로 일하고 있습니다. 2018년 11월에 태양권을 벗어났습니다.|Working, with three instruments on. It left the heliosphere in November 2018.|태양계를 아주 떠나는 길입니다.|It is leaving the Solar System for good.|https://science.nasa.gov/mission/voyager/
pioneer-10|off|1972-03-02||2003년 1월이 마지막 신호였습니다.|Silent since January 2003.|황소자리 쪽으로 계속 멀어집니다.|It keeps drifting towards Taurus.|https://science.nasa.gov/mission/pioneer-10/
pioneer-11|off|1973-04-05||1995년에 마지막으로 연락이 닿았습니다.|Last heard from in 1995.|방패자리 쪽으로 계속 멀어집니다.|It keeps drifting towards Scutum.|https://science.nasa.gov/mission/pioneer-11/
new-horizons|on|2006-01-19||카이퍼 벨트를 지나며 일하고 있습니다.|Working, on its way through the Kuiper belt.|2020년대 끝 무렵 카이퍼 벨트를 벗어납니다.|It should leave the Kuiper belt near the end of the 2020s.|https://science.nasa.gov/mission/new-horizons/
ulysses|off|1990-10-06||2009년 6월 30일에 껐습니다.|Switched off on 30 June 2009.|||https://www.esa.int/Science_Exploration/Space_Science/Ulysses_overview
parker|on|2018-08-12||일하고 있습니다. 88일마다 태양을 한 바퀴 돕니다.|Working. It rounds the Sun every 88 days.|같은 길로 태양 곁을 되풀이해 지나갑니다.|It keeps passing close to the Sun on the same path.|https://science.nasa.gov/mission/parker-solar-probe/
solar-orbiter|on|2020-02-10||일하고 있습니다.|Working.|금성을 지날 때마다 궤도를 더 기울여 태양의 극을 더 잘 봅니다.|Each Venus flyby tilts its orbit further, for a better view of the Sun's poles.|https://www.esa.int/Science_Exploration/Space_Science/Solar_Orbiter
soho|on|1995-12-02||30년 넘게 일하고 있습니다.|Working, after more than 30 years.|||https://soho.nascom.nasa.gov/
ace|on|1997-08-25||일하고 있습니다.|Working.|||https://science.nasa.gov/mission/ace/
wind|on|1994-11-01||일하고 있습니다.|Working.|||https://science.nasa.gov/mission/wind/
dscovr|on|2015-02-11||일하고 있습니다.|Working.|||https://science.nasa.gov/mission/dscovr/
stereo-a|on|2006-10-26||일하고 있습니다.|Working.|||https://science.nasa.gov/mission/stereo/
stereo-b|off|2006-10-26||2014년 10월 1일에 연락이 끊겼고, 2016년에 잠깐 잡힌 것이 마지막입니다.|Contact was lost on 1 October 2014. It was last heard, briefly, in 2016.|||https://science.nasa.gov/mission/stereo/
aditya-l1|on|2023-09-02|l1@2024-01-06|일하고 있습니다.|Working.|||https://www.isro.gov.in/Aditya_L1.html
imap|on|2025-09-24|l1@2026-01|일하고 있습니다.|Working.|||https://science.nasa.gov/mission/imap/
ice|off|1978-08-12||2014년에 민간 팀이 잠깐 깨웠지만 다시 연락이 끊겼습니다.|A volunteer team briefly woke it in 2014, then contact was lost again.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1978-079A
jwst|on|2021-12-25|l2@2022-01-24|일하고 있습니다.|Working.|지구와 나란히 태양을 돌며 이 자리를 지킵니다.|It keeps this place as it goes round the Sun with the Earth.|https://science.nasa.gov/mission/webb/
hubble|on|1990-04-24||일하고 있습니다. 2024년부터 자이로 하나로 방향을 잡습니다.|Working. Since 2024 it has pointed itself with a single gyroscope.|||https://science.nasa.gov/mission/hubble/
gaia|off|2013-12-19||2025년 3월 27일에 껐습니다.|Switched off on 27 March 2025.|||https://www.esa.int/Science_Exploration/Space_Science/Gaia
euclid|on|2023-07-01|l2@2023-07-28|일하고 있습니다.|Working.|||https://www.esa.int/Science_Exploration/Space_Science/Euclid
kepler|off|2009-03-07||2018년 10월에 연료가 떨어져 멈췄습니다.|Out of fuel since October 2018.|||https://science.nasa.gov/mission/kepler/
tess|on|2018-04-18||일하고 있습니다.|Working.|||https://science.nasa.gov/mission/tess/
chandra|on|1999-07-23||일하고 있습니다.|Working.|||https://science.nasa.gov/mission/chandra/
spitzer|off|2003-08-25||2020년 1월 30일에 껐습니다.|Switched off on 30 January 2020.|||https://science.nasa.gov/mission/spitzer/
herschel|off|2009-05-14||2013년 4월에 냉각재가 떨어졌고 6월 17일에 껐습니다.|Its coolant ran out in April 2013 and it was switched off on 17 June.|||https://www.esa.int/Science_Exploration/Space_Science/Herschel
planck|off|2009-05-14||2013년 10월 23일에 껐습니다.|Switched off on 23 October 2013.|||https://www.esa.int/Science_Exploration/Space_Science/Planck
wmap|off|2001-06-30||2010년 8월에 관측을 마치고 태양을 도는 길로 물러났습니다.|It finished in August 2010 and moved to an orbit round the Sun.|||https://science.nasa.gov/mission/wmap/
wise|gone|2009-12-14||2024년 8월 8일에 껐고, 11월 2일에 지구 대기에서 탔습니다. 남은 것은 마지막으로 돌던 궤도입니다.|Switched off on 8 August 2024. It burned up in the Earth's air on 2 November. Shown on its last orbit.|||https://science.nasa.gov/mission/neowise/
integral|off|2002-10-17||2025년 2월 28일에 관측을 마쳤습니다.|It stopped observing on 28 February 2025.|2029년에 지구 대기로 들어와 탑니다.|It will fall into the Earth's air and burn up in 2029.|https://www.esa.int/Science_Exploration/Space_Science/Integral
roman|on|2026-08-30||막 떠난 새 망원경입니다. 2026년 12월에 첫 시험 사진을 보냈습니다.|Newly launched. It sent its first test images in December 2026.|2027년 초에 첫 관측 사진이 나올 예정입니다.|Its first science images are due in early 2027.|https://science.nasa.gov/mission/roman-space-telescope/
messenger|gone|2004-08-03|mercury@2011-03-18|연료를 다 쓰고 2015년 4월 30일에 수성에 부딪혔습니다.|Out of fuel, it crashed on Mercury on 30 April 2015.|||https://science.nasa.gov/mission/messenger/
bepicolombo|on|2018-10-20|mercury@2026-11-21|수성을 돌고 있습니다. 2026년 12월 9일에 일본의 궤도선 미오를 떼어 놓았습니다.|In orbit round Mercury. It let go of Japan's orbiter Mio on 9 December 2026.|2027년 봄에 본격적인 관측을 시작합니다.|Full science is due to begin in spring 2027.|https://www.esa.int/Science_Exploration/Space_Science/BepiColombo
venera-7|off|1970-08-17|venus@1970-12-15|내려앉은 뒤 23분 동안 신호를 보냈습니다.|It sent signals for 23 minutes after landing.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1970-060A
venera-9|off|1975-06-08|venus@1975-10-22|땅 위에서 53분 동안 일했습니다.|It worked for 53 minutes on the ground.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1975-050D
venera-13|off|1981-10-30|venus@1982-03-01|땅 위에서 127분 동안 일했습니다.|It worked for 127 minutes on the ground.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1981-106D
magellan|gone|1989-05-04|venus@1990-08-10|1994년 10월에 금성 대기로 들여보내 대부분 탔습니다. 보이는 자리는 어림입니다.|Sent into the air of Venus in October 1994, where most of it burned up. The spot shown is a guess.|||https://science.nasa.gov/mission/magellan/
venus-express|gone|2005-11-09|venus@2006-04-11|2014년 11월에 연락이 끊긴 뒤 금성 대기로 떨어졌습니다.|Contact was lost in November 2014 and it fell into the air of Venus.|||https://www.esa.int/Science_Exploration/Space_Science/Venus_Express
akatsuki|off|2010-05-20|venus@2015-12-07|2024년 4월에 연락이 끊겼고 2025년 9월에 임무를 마쳤습니다. 마지막으로 잰 궤도에 놓았습니다.|Contact was lost in April 2024 and the mission ended in September 2025. Shown on its last tracked orbit.|||https://global.jaxa.jp/projects/sas/planet_c/
luna-9|off|1966-01-31|moon@1966-02-03|사흘 동안 일했습니다.|It worked for three days.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1966-006A
surveyor-1|off|1966-05-30|moon@1966-06-02|1967년 1월이 마지막 연락이었습니다.|Last heard from in January 1967.|||https://science.nasa.gov/mission/surveyor-1/
apollo-11|off|1969-07-16|moon@1969-07-20|착륙선의 아래쪽이 그대로 있습니다. 위쪽은 두 사람을 태우고 떠났고, 7월 24일에 지구로 돌아왔습니다.|The lower half of the lander is still there. The top half took the crew off, and they were home on 24 July.|||https://www.nasa.gov/mission/apollo-11/
apollo-12|off|1969-11-14|moon@1969-11-19|착륙선의 아래쪽이 그대로 있습니다. 승무원은 11월 24일에 돌아왔습니다.|The lower half of the lander is still there. The crew were home on 24 November.|||https://www.nasa.gov/mission/apollo-12/
apollo-14|off|1971-01-31|moon@1971-02-05|착륙선의 아래쪽이 그대로 있습니다. 승무원은 2월 9일에 돌아왔습니다.|The lower half of the lander is still there. The crew were home on 9 February.|||https://www.nasa.gov/mission/apollo-14/
apollo-15|off|1971-07-26|moon@1971-07-30|착륙선의 아래쪽과 월면차가 그대로 있습니다. 승무원은 8월 7일에 돌아왔습니다.|The lower half of the lander and the rover are still there. The crew were home on 7 August.|||https://www.nasa.gov/mission/apollo-15/
apollo-16|off|1972-04-16|moon@1972-04-21|착륙선의 아래쪽과 월면차가 그대로 있습니다. 승무원은 4월 27일에 돌아왔습니다.|The lower half of the lander and the rover are still there. The crew were home on 27 April.|||https://www.nasa.gov/mission/apollo-16/
apollo-17|off|1972-12-07|moon@1972-12-11|착륙선의 아래쪽과 월면차가 그대로 있습니다. 승무원은 12월 19일에 돌아왔습니다.|The lower half of the lander and the rover are still there. The crew were home on 19 December.|||https://www.nasa.gov/mission/apollo-17/
luna-16|off|1970-09-12|moon@1970-09-20|아래쪽이 그대로 있습니다. 위쪽은 흙을 싣고 9월 24일에 지구로 돌아왔습니다.|The lower half is still there. The top half brought soil home on 24 September.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1970-072A
lunokhod-1|off|1970-11-10|moon@1970-11-17|1971년 9월이 마지막 연락이었습니다.|Last heard from in September 1971.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1970-095A
lunokhod-2|off|1973-01-08|moon@1973-01-15|1973년 5월이 마지막 연락이었습니다.|Last heard from in May 1973.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1973-001A
change-3|off|2013-12-01|moon@2013-12-14|탐사차 위투는 2016년에 멈췄습니다.|Its rover, Yutu, stopped in 2016.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=2013-070A
change-4|off|2018-12-07|moon@2019-01-03|정해진 수명을 한참 넘겼습니다. 아직 움직이는지는 확인하지 못했습니다.|Long past its planned life. We could not confirm whether it still works.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=2018-103A
change-5|off|2020-11-23|moon@2020-12-01|아래쪽이 그대로 있습니다. 모은 흙은 12월 16일에 지구에 닿았습니다.|The lower half is still there. Its samples reached the Earth on 16 December.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=2020-087A
change-6|off|2024-05-03|moon@2024-06-01|아래쪽이 그대로 있습니다. 달 뒷면의 흙이 6월 25일에 지구에 닿았습니다.|The lower half is still there. Soil from the far side reached the Earth on 25 June.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=2024-083A
chandrayaan-2|on|2019-07-22|moon@2019-08-20|궤도선이 일하고 있습니다. 함께 간 착륙선은 내려앉다 부서졌습니다.|The orbiter is working. Its lander crashed while touching down.|||https://www.isro.gov.in/
chandrayaan-3|off|2023-07-14|moon@2023-08-23|달의 낮 한 번, 약 두 주 동안 일했습니다.|It worked for one lunar day, about two weeks.|||https://www.isro.gov.in/Chandrayaan3.html
slim|off|2023-09-06|moon@2024-01-19|2024년 4월이 마지막 연락이었습니다.|Last heard from in April 2024.|||https://www.isas.jaxa.jp/en/missions/spacecraft/current/slim.html
odysseus|off|2024-02-15|moon@2024-02-22|옆으로 누운 채 약 한 주 동안 일했습니다.|Lying on its side, it worked for about a week.|||https://www.intuitivemachines.com/im-1
blue-ghost|off|2025-01-15|moon@2025-03-02|해가 질 때까지 두 주 동안 일했습니다.|It worked for two weeks, until night fell.|||https://fireflyspace.com/missions/blue-ghost-mission-1/
lro|on|2009-06-18|moon@2009-06-23|일하고 있습니다.|Working.|||https://science.nasa.gov/mission/lro/
danuri|on|2022-08-04|moon@2022-12-16|일하고 있습니다.|Working.|||https://www.kari.re.kr/eng/
artemis-1|gone|2022-11-16|moon@2022-11-21|25일 만인 2022년 12월 11일에 태평양으로 돌아왔습니다. 달로 가던 길에 놓았습니다.|It came home to the Pacific after 25 days, on 11 December 2022. Shown on its way to the Moon.|||https://www.nasa.gov/mission/artemis-i/
mariner-9|off|1971-05-30|mars@1971-11-14|1972년 10월 27일에 연료가 떨어져 껐습니다. 2022년 무렵 화성 대기로 떨어졌을 것으로 보입니다.|Out of fuel, it was switched off on 27 October 1972. It was expected to fall to Mars around 2022.|||https://science.nasa.gov/mission/mariner-9/
mars-3|off|1971-05-28|mars@1971-12-02|내려앉은 지 2분도 안 되어 조용해졌습니다.|It went quiet less than two minutes after landing.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=1971-049F
viking-1|off|1975-08-20|mars@1976-07-20|1982년 11월이 마지막 연락이었습니다.|Last heard from in November 1982.|||https://science.nasa.gov/mission/viking-1/
viking-2|off|1975-09-09|mars@1976-09-03|1980년 4월이 마지막 연락이었습니다.|Last heard from in April 1980.|||https://science.nasa.gov/mission/viking-2/
pathfinder|off|1996-12-04|mars@1997-07-04|1997년 9월이 마지막 연락이었습니다.|Last heard from in September 1997.|||https://science.nasa.gov/mission/mars-pathfinder/
spirit|off|2003-06-10|mars@2004-01-04|2010년 3월이 마지막 연락이었습니다.|Last heard from in March 2010.|||https://science.nasa.gov/mission/mer-spirit/
opportunity|off|2003-07-08|mars@2004-01-25|2018년 6월의 먼지 폭풍 뒤로 조용합니다.|Silent since a dust storm in June 2018.|||https://science.nasa.gov/mission/mer-opportunity/
beagle-2|off|2003-06-02|mars@2003-12-25|한 번도 연락이 오지 않았습니다. 2015년에 사진에서 찾았습니다.|It never called home. It was spotted in pictures in 2015.|||https://www.esa.int/Science_Exploration/Space_Science/Mars_Express/Beagle-2_lander_found_on_Mars
phoenix|off|2007-08-04|mars@2008-05-25|2008년 11월이 마지막 연락이었습니다.|Last heard from in November 2008.|||https://science.nasa.gov/mission/mars-phoenix/
curiosity|on|2011-11-26|mars@2012-08-06|일하고 있습니다. 샤프산을 오르고 있습니다.|Working its way up Mount Sharp.|||https://science.nasa.gov/mission/msl-curiosity/
insight|off|2018-05-05|mars@2018-11-26|태양 전지판에 먼지가 쌓여 2022년 12월에 멈췄습니다.|Dust covered its solar panels and it ran out of power in December 2022.|||https://science.nasa.gov/mission/insight/
perseverance|on|2020-07-30|mars@2021-02-18|일하고 있습니다. 지구로 가져올 돌을 모으고 있습니다.|Working, and collecting rocks that may one day be brought home.|||https://science.nasa.gov/mission/mars-2020-perseverance/
ingenuity|off|2020-07-30|mars@2021-02-18|72번째 비행인 2024년 1월 18일에 날개가 부러졌습니다.|It broke its blades on its 72nd flight, on 18 January 2024.|||https://science.nasa.gov/mission/mars-2020-perseverance/ingenuity-mars-helicopter/
zhurong|off|2020-07-23|mars@2021-05-14|2022년 5월에 잠든 뒤 겨울이 지나도 깨어나지 않았습니다.|Asleep since May 2022. It did not wake after the winter.|||https://nssdc.gsfc.nasa.gov/nmc/spacecraft/display.action?id=2020-049A
mars-odyssey|off|2001-04-07|mars@2001-10-24|25년을 일하고 연료가 떨어져 2026년 12월 7일에 임무를 마쳤습니다.|Out of fuel after 25 years, its mission ended on 7 December 2026.|||https://science.nasa.gov/mission/odyssey/
mars-express|on|2003-06-02|mars@2003-12-25|일하고 있습니다.|Working.|||https://www.esa.int/Science_Exploration/Space_Science/Mars_Express
mro|on|2005-08-12|mars@2006-03-10|일하고 있습니다.|Working.|||https://science.nasa.gov/mission/mars-reconnaissance-orbiter/
maven|off|2013-11-18|mars@2014-09-22|2025년 12월에 연락이 끊겼고 2026년 6월 3일에 임무를 마쳤습니다.|Contact was lost in December 2025 and the mission was ended on 3 June 2026.|||https://science.nasa.gov/mission/maven/
tgo|on|2016-03-14|mars@2016-10-19|일하고 있습니다.|Working.|||https://www.esa.int/Science_Exploration/Human_and_Robotic_Exploration/Exploration/ExoMars
hope|on|2020-07-19|mars@2021-02-09|일하고 있습니다.|Working.|||https://www.emiratesmarsmission.ae/
rosetta|off|2004-03-02|comet-67p@2014-08-06|2016년 9월 30일에 혜성에 내려앉으며 껐습니다.|It set down on its comet on 30 September 2016 and was switched off.|||https://www.esa.int/Science_Exploration/Space_Science/Rosetta
philae|off|2004-03-02|comet-67p@2014-11-12|2015년 7월이 마지막 연락이었습니다.|Last heard from in July 2015.|||https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Philae_found
near|off|1996-02-17|eros@2000-02-14|2001년 2월 12일에 에로스에 내려앉았고 같은 달 28일에 연락을 마쳤습니다.|It landed on Eros on 12 February 2001 and was last heard from on the 28th.|||https://science.nasa.gov/mission/near-shoemaker/
hayabusa-2|on|2014-12-03|ryugu@2018-06-27|일하고 있습니다. 2026년 7월에 소행성 도리후네를 지나갔습니다.|Working. It flew past the asteroid Torifune in July 2026.|2031년 7월에 소행성 1998 KY26에 닿을 예정입니다.|It is due to reach the asteroid 1998 KY26 in July 2031.|https://www.hayabusa2.jaxa.jp/en/
osiris-rex|on|2016-09-08|bennu@2018-12-03|베누의 흙을 2023년 9월 24일에 지구로 보내고, 아포피스로 가고 있습니다.|It dropped samples of Bennu home on 24 September 2023 and is now on its way to Apophis.|2029년 4월에 아포피스에 닿습니다.|It reaches Apophis in April 2029.|https://science.nasa.gov/mission/osiris-apex/
dawn|off|2007-09-27|ceres@2015-03-06|2018년 10월에 연료가 떨어져 멈췄고, 지금도 세레스를 돕니다.|Out of fuel since October 2018. It still circles Ceres.|||https://science.nasa.gov/mission/dawn/
lucy|on|2021-10-16||첫 트로이 소행성으로 가고 있습니다.|On its way to its first Trojan asteroid.|2027년 8월에 에우리바테스에 닿고, 2033년까지 트로이 소행성 여섯을 지나갑니다.|It reaches Eurybates in August 2027 and visits the Trojans until 2033.|https://science.nasa.gov/mission/lucy/
psyche|on|2023-10-13||소행성 프시케로 가고 있습니다. 2026년 5월에 화성을 지나갔습니다.|On its way to the asteroid Psyche. It swung past Mars in May 2026.|2029년 8월에 프시케에 닿습니다.|It reaches Psyche in August 2029.|https://science.nasa.gov/mission/psyche/
hera|on|2024-10-07|didymos@2026-11|일하고 있습니다. 2026년 11월에 디디모스에 닿았습니다.|Working. It reached Didymos in November 2026.|DART가 부딪힌 디모르포스를 가까이서 살핍니다.|It is studying Dimorphos, the moonlet that DART hit, from close up.|https://www.esa.int/Space_Safety/Hera
tianwen-2|on|2025-05-28|kamooalewa@2026-07-04|일하고 있습니다. 2026년 12월 5일에 첫 흙을 모았습니다.|Working. It collected its first samples on 5 December 2026.|2027년 말에 흙을 지구로 보내고, 2035년에 혜성 311P로 갑니다.|It sends its samples home in late 2027, then goes on to the comet 311P, arriving in 2035.|https://en.wikipedia.org/wiki/Tianwen-2
mmx|on|2026-10-19||화성으로 가고 있습니다.|On its way to Mars.|2027년에 화성에 닿고, 2031년에 포보스의 흙을 가지고 돌아옵니다.|It reaches Mars in 2027 and brings a piece of Phobos home in 2031.|https://www.mmx.jaxa.jp/en/
roadster|off|2018-02-06||연락하는 사람 없이 태양을 돌고 있습니다.|Nobody is in touch with it. It simply circles the Sun.|||https://ssd.jpl.nasa.gov/horizons/
galileo|gone|1989-10-18|jupiter@1995-12-07|2003년 9월 21일에 목성으로 들어가 탔습니다.|Burned up in Jupiter on 21 September 2003.|||https://science.nasa.gov/mission/galileo/
juno|on|2011-08-05|jupiter@2016-07-05|일하고 있습니다.|Working.|||https://science.nasa.gov/mission/juno/
cassini|gone|1997-10-15|saturn@2004-07-01|2017년 9월 15일에 토성으로 들어가 탔습니다.|Burned up in Saturn on 15 September 2017.|||https://science.nasa.gov/mission/cassini/
huygens|off|1997-10-15|titan@2005-01-14|땅 위에서 약 72분 동안 신호를 보냈습니다.|It sent signals from the ground for about 72 minutes.|||https://www.esa.int/Science_Exploration/Space_Science/Cassini-Huygens
europa-clipper|on|2024-10-14||목성으로 가고 있습니다. 2026년 12월에 지구를 지나갔습니다.|On its way to Jupiter. It swung past the Earth in December 2026.|2030년 4월에 목성에 닿아 유로파 곁을 되풀이해 지나갑니다.|It reaches Jupiter in April 2030 and will fly past Europa again and again.|https://science.nasa.gov/mission/europa-clipper/
juice|on|2023-04-14||목성으로 가고 있습니다. 2026년 9월에 지구를 지나갔습니다.|On its way to Jupiter. It swung past the Earth in September 2026.|2031년 7월에 목성에 닿아 얼음 위성들을 살핍니다.|It reaches Jupiter in July 2031 to study the icy moons.|https://www.esa.int/Science_Exploration/Space_Science/Juice
`

// 가는 길에 들른 곳: 식별자|곳@날짜,… 날짜 뒤의 !는 지나가지 않고 머문 곳. 오늘보다 뒤면 앞으로 들를 곳
// 행성을 스친 날짜는 모두 JPL 길과 행성 자리를 견주어 맞는 것을 확인함(2027-01-02)
export const STOPS = `
akatsuki|venus@2010-12-07
bepicolombo|earth@2020-04-10,venus@2020-10-15,venus@2021-08-10,mercury@2021-10-01,mercury@2022-06-23,mercury@2023-06-19,mercury@2024-09-04,mercury@2024-12-01,mercury@2025-01-08
cassini|venus@1998-04-26,venus@1999-06-24,earth@1999-08-18,jupiter@2000-12-30
dawn|mars@2009-02-18,vesta@2011-07-16!
europa-clipper|mars@2025-03-01,earth@2026-12-03,jupiter@2030-04!
galileo|venus@1990-02-10,earth@1990-12-08,gaspra@1991-10-29,earth@1992-12-08,ida@1993-08-28
hayabusa-2|earth@2015-12-03,earth@2020-12-05,torifune@2026-07-05
hera|mars@2025-03-12
huygens|venus@1998-04-26,venus@1999-06-24,earth@1999-08-18,jupiter@2000-12-30,saturn@2004-07-01
ice|giacobini-zinner@1985-09-11
juice|earth@2024-08-20,venus@2025-08-31,earth@2026-09-28,earth@2029-01,jupiter@2031-07!
juno|earth@2013-10-09
lucy|earth@2022-10-16,dinkinesh@2023-11-01,earth@2024-12-13,donaldjohanson@2025-04-20,eurybates@2027-08,polymele@2027-09,leucus@2028-04,orus@2028-11,earth@2030-12,patroclus@2033-03
messenger|earth@2005-08-02,venus@2006-10-24,venus@2007-06-05,mercury@2008-01-14,mercury@2008-10-06,mercury@2009-09-29
near|mathilde@1997-06-27,earth@1998-01-23
new-horizons|jupiter@2007-02-28,pluto@2015-07-14,arrokoth@2019-01-01
osiris-rex|earth@2017-09-22,earth@2023-09-24,earth@2025-09-23,earth@2027-03,earth@2029-04-13,apophis@2029-04!
parker|venus@2018-10-03,venus@2019-12-26,venus@2020-07-11,venus@2021-02-20,venus@2021-10-16,venus@2023-08-21,venus@2024-11-06
philae|earth@2005-03-04,mars@2007-02-25,earth@2007-11-13,steins@2008-09-05,earth@2009-11-13,lutetia@2010-07-10
pioneer-10|jupiter@1973-12-04
pioneer-11|jupiter@1974-12-03,saturn@1979-09-01
psyche|mars@2026-05-15,psyche@2029-08!
rosetta|earth@2005-03-04,mars@2007-02-25,earth@2007-11-13,steins@2008-09-05,earth@2009-11-13,lutetia@2010-07-10
solar-orbiter|venus@2020-12-27,venus@2021-08-09,earth@2021-11-27,venus@2022-09-04,venus@2025-02-18,venus@2026-12-24
ulysses|jupiter@1992-02-08
voyager-1|jupiter@1979-03-05,saturn@1980-11-12
voyager-2|jupiter@1979-07-09,saturn@1981-08-26,uranus@1986-01-24,neptune@1989-08-25
`
