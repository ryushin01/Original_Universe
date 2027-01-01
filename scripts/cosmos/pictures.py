"""우주 모드의 그림을 만듭니다: 성운·은하 사진(북쪽을 위로 돌리고 정사각형으로 자른 뒤 가장자리를 검게 흐림),
우리 은하 상상도, 온 하늘, 우주 배경 복사.

쓰는 법: python3 -I scripts/cosmos/pictures.py <내려받은 자료 폴더> public/cosmos
원본 주소와 라이선스는 docs/data-sources.md의 "우주 모드"에 있습니다. 필요한 것: numpy, Pillow, cwebp.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(f"{OUT}/pictures", exist_ok=True)

# 이름 줄: 파일 → (우리 이름, 한국어 이름, 영어 이름, 거리(파섹), 종류, 실제 반지름(파섹), 한 번 더 자르는 비율)
NEBULAE = {
    "eso1723a": ("orion", "오리온 성운 (M42)", "Orion Nebula (M42)", 412, "nursery", 3.7, 0.8),
    "eso0907a": ("helix", "나선 성운 (NGC 7293)", "Helix Nebula (NGC 7293)", 200, "dying", 0.45, 1),
    "heic1307a": ("horsehead", "말머리성운 (B33)", "Horsehead Nebula (B33)", 400, "dark", 0.3, 1),
    "eso1238a": ("thor", "토르의 투구 성운 (NGC 2359)", "Thor's Helmet (NGC 2359)", 3670, "wind", 4.5, 1),
    "eso0905a": ("carina", "용골자리 성운 (NGC 3372)", "Carina Nebula (NGC 3372)", 2300, "nursery", 10.5, 1),
    "eso0925a": ("omega", "오메가 성운 (M17)", "Omega Nebula (M17)", 1680, "nursery", 2.0, 1),
    "eso0926a": ("eagle", "독수리 성운 (M16)", "Eagle Nebula (M16)", 1740, "nursery", 8.0, 1),
    "eso1403a": ("lagoon", "석호 성운 (M8)", "Lagoon Nebula (M8)", 1250, "nursery", 7.0, 1),
    "eso0930a": ("trifid", "삼렬 성운 (M20)", "Trifid Nebula (M20)", 1260, "nursery", 2.4, 1),
    "eso1236a": ("pencil", "연필 성운 (NGC 2736)", "Pencil Nebula (NGC 2736)", 250, "remnant", 1.1, 1),
    "heic0515a": ("crab", "게성운 (M1)", "Crab Nebula (M1)", 2000, "remnant", 1.7, 1),
    "eso1913a": ("seagull", "갈매기 성운 (IC 2177)", "Seagull Nebula (IC 2177)", 1120, "nursery", 18, 1),
    "eso1105a": ("m78", "메시에 78", "Messier 78", 390, "reflection", 1.9, 1),
    "eso0949a": ("flame", "불꽃 성운 (NGC 2024)", "Flame Nebula (NGC 2024)", 420, "nursery", 2.6, 1),
    "eso9846a": ("dumbbell", "아령 성운 (M27)", "Dumbbell Nebula (M27)", 389, "dying", 0.38, 1),
    "eso1520a": ("medusa", "메두사 성운 (Abell 21)", "Medusa Nebula (Abell 21)", 460, "dying", 0.48, 1),
    "eso1343a": ("tobyjug", "토비 저그 성운 (IC 2220)", "Toby Jug Nebula (IC 2220)", 370, "reflection", 0.18, 1),
    "eso2215a": ("cone", "원뿔 성운 (NGC 2264)", "Cone Nebula (NGC 2264)", 760, "dark", 0.78, 1),
    "eso1510a": ("ngc6188", "NGC 6188", "NGC 6188", 1170, "nursery", 11, 1),
    "eso1003a": ("catspaw", "고양이 발 성운 (NGC 6334)", "Cat's Paw Nebula (NGC 6334)", 1700, "nursery", 7.6, 1),
    "eso2012a": ("ngc2899", "NGC 2899", "NGC 2899", 1900, "dying", 1.0, 1),
    "eso2019a": ("skull", "해골 성운 (NGC 246)", "Skull Nebula (NGC 246)", 540, "dying", 0.34, 1),
    "eso1412a": ("abell33", "에이벨 33", "Abell 33", 850, "dying", 0.56, 1),
    "eso1317a": ("ic1295", "IC 1295", "IC 1295", 1020, "dying", 0.26, 1),
    "eso1207a": ("ngc3324", "NGC 3324", "NGC 3324", 2300, "nursery", 8.8, 1),
    "potw1847a": ("rosette", "장미 성운 (NGC 2237)", "Rosette Nebula (NGC 2237)", 1550, "nursery", 1.6, 1),
    "heic0414a": ("catseye", "고양이 눈 성운 (NGC 6543)", "Cat's Eye Nebula (NGC 6543)", 1300, "dying", 0.11, 1),
    "heic0910h": ("butterfly", "나비 성운 (NGC 6302)", "Butterfly Nebula (NGC 6302)", 1040, "dying", 0.3, 1),
}
# 은하: (우리 이름, 한국어, 영어, 거리 pc, 반지름 pc, 기울기를 펴는 타원율, 방향각°, 원반인가, 밝기(절대 등급))
GALAXIES = {
    "m31": ("m31", "안드로메다은하 (M31)", "Andromeda Galaxy (M31)", 778000, 23000, 0.72, 38, True, -21.5),
    "eso1424a": ("m33", "삼각형자리은하 (M33)", "Triangulum Galaxy (M33)", 840000, 9000, 0.41, 22, True, -18.9),
    "eso1914a": ("lmc", "대마젤란은하", "Large Magellanic Cloud", 49970, 4900, 0, 0, False, -18.1),
    "eso1714a": ("smc", "소마젤란은하", "Small Magellanic Cloud", 62100, 2900, 0, 0, False, -16.8),
    "eso0903a": ("cena", "센타우루스자리 A (NGC 5128)", "Centaurus A (NGC 5128)", 3800000, 9200, 0, 0, False, -21.3),
    "eso0902c": ("ngc253", "조각가자리은하 (NGC 253)", "Sculptor Galaxy (NGC 253)", 3500000, 13000, 0.75, 52, True, -20.9),
    "eso0825a": ("m83", "남쪽바람개비은하 (M83)", "Southern Pinwheel (M83)", 4610000, 8500, 0.1, 45, True, -20.9),
    "opo0328a": ("m104", "솜브레로은하 (M104)", "Sombrero Galaxy (M104)", 9550000, 12000, 0, 90, False, -22.3),
    "eso9845d": ("ngc1232", "NGC 1232", "NGC 1232", 18400000, 18000, 0.12, 108, True, -20.9),
    "eso0221a": ("ngc300", "NGC 300", "NGC 300", 1880000, 5800, 0.29, 111, True, -17.9),
    "eso0931a": ("ngc4945", "NGC 4945", "NGC 4945", 3720000, 10800, 0, 43, False, -20.6),
    "eso1107a": ("ngc247", "NGC 247", "NGC 247", 3600000, 11000, 0.65, 174, True, -18.8),
    "eso0914a": ("ngc55", "NGC 55", "NGC 55", 1940000, 8800, 0, 108, False, -18.4),
    "heic0506a": ("m51", "소용돌이은하 (M51)", "Whirlpool Galaxy (M51)", 8580000, 11500, 0.15, 10, True, -21.4),
    "heic0602a": ("m101", "바람개비은하 (M101)", "Pinwheel Galaxy (M101)", 6700000, 24000, 0.05, 39, True, -21.1),
    "heic0710a": ("m81", "보데은하 (M81)", "Bode's Galaxy (M81)", 3630000, 13500, 0.48, 157, True, -21.2),
    "heic0604a": ("m82", "시가은하 (M82)", "Cigar Galaxy (M82)", 3530000, 5800, 0, 65, False, -19.9),
}


def webp(image, path, quality=78):
    """PPM으로 넘겨 cwebp로 압축 (Pillow의 WebP보다 작음)"""
    tmp = path + ".ppm"
    image.convert("RGB").save(tmp)
    subprocess.run(["cwebp", "-quiet", "-q", str(quality), "-m", "6", tmp, "-o", path], check=True)
    os.remove(tmp)


def sexagesimal(text, hours=False):
    n = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", text)]
    value = n[0] + n[1] / 60 + n[2] / 3600
    return value * 15 if hours else (-value if text.strip().startswith("-") else value)


def square(path, fov_w, north_left, crop):
    """북쪽을 위로 돌린 정사각형 그림과 그 반쪽 시야각(도). 밤하늘 밝기를 빼고 둘레를 검게 흐려
    더하기 합성에서 네모 테두리가 보이지 않게 함"""
    im = Image.open(path).convert("RGB")
    scale = fov_w / im.width  # 픽셀당 각분
    im.thumbnail((2600, 2600), Image.LANCZOS)
    scale *= 1
    px = fov_w / im.width
    im = im.rotate(-north_left, expand=False, resample=Image.BICUBIC)
    side = int(min(im.width, im.height) * crop)
    if abs((abs(north_left) % 90) - 45) < 44:  # 비스듬하면 모서리가 비므로 더 안쪽만 씀
        side = int(side * 0.86)
    x, y = (im.width - side) // 2, (im.height - side) // 2
    im = im.crop((x, y, x + side, y + side)).resize((1024, 1024), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255
    floor = np.percentile(a.reshape(-1, 3), 6, axis=0)
    a = np.clip((a - floor) / (1 - floor), 0, 1)
    gy, gx = np.mgrid[-1:1:1024j, -1:1:1024j]
    r = np.hypot(gx, gy)
    t = np.clip((0.99 - r) / 0.34, 0, 1)
    a *= (t * t * (3 - 2 * t))[..., None]
    return Image.fromarray((a * 255).astype(np.uint8)), side * px / 120


def patch(path, m, fx, fy, share):
    """사진의 한 곳(너비·높이의 fx·fy 자리)을 가운데로, 너비의 share만큼을 반지름으로 잘라 북쪽을 위로 돌린 그림.
    NOIRLab이 적은 사진의 좌표는 가운데와 어긋난 것이 많아, 천체의 자리는 사진을 보고 짚음(시야와 방향만 적힌 값을 씀).
    원 안에 사진의 가장자리가 들어오지 않게 반지름을 줄이고, 실제로 쓴 반지름(도)을 함께 돌려줌"""
    im = Image.open(path).convert("RGB")
    im.thumbnail((3200, 3200), Image.LANCZOS)
    px = float(re.search(r"[\d.]+", m["fov"])[0]) / im.width  # 픽셀당 각분
    turn = np.radians(float(re.search(r"[\d.]+", m["ori"])[0]) * (1 if "left" in m["ori"] else -1))
    x, y = im.width * fx, im.height * fy
    room = min(x, im.width - x, y, im.height - y)
    half = min(im.width * share, room * 1.06)
    box = int(half * 1.5)
    im = im.crop((int(x) - box, int(y) - box, int(x) + box, int(y) + box))
    im = im.rotate(-np.degrees(turn), resample=Image.BICUBIC)
    side = int(half)
    im = im.crop((box - side, box - side, box + side, box + side)).resize((1024, 1024), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255
    floor = np.percentile(a.reshape(-1, 3), 6, axis=0)
    a = np.clip((a - floor) / (1 - floor), 0, 1)
    gy, gx = np.mgrid[-1:1:1024j, -1:1:1024j]
    t = np.clip((0.94 - np.hypot(gx, gy)) / 0.36, 0, 1)
    a *= (t * t * (3 - 2 * t))[..., None]
    return Image.fromarray((a * 255).astype(np.uint8)), half * px / 60


def more():
    """nebulae-list.txt의 성운"""
    meta = json.load(open(f"{SRC}/neb/more.json"))
    meta["eso1033a"] = next(m for m in json.load(open(f"{SRC}/neb/meta.json")) if m["id"] == "eso1033a")
    found = []
    for line in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "nebulae-list.txt")):
        if line.startswith("#") or not line.strip():
            continue
        file, name, ko, en, d, kind, wide, ra, dec, fx, fy, share = line.split("|")[:12]
        m, d = meta[file], float(d)
        im, half = patch(f"{SRC}/neb/{file}.jpg", m, float(fx), float(fy), float(share))
        webp(im, f"{OUT}/pictures/{name}-1024.webp", 70)
        webp(im.resize((256, 256), Image.LANCZOS), f"{OUT}/pictures/{name}-256.webp", 72)
        credit = re.sub(r"\s*/\s*", "/", re.sub(r"\s+", " ", m["credit"])).strip(" /")
        found.append(dict(
            file=name, ko=ko, en=en, ra=float(ra), dec=float(dec), d=d, type=kind,
            half=float(f"{d * np.tan(np.radians(half)):.5g}"), r=float(f"{d * np.tan(np.radians(float(wide) / 120)):.3g}"),
            credit=credit if len(credit) <= 120 else credit[:credit.rfind(" ", 0, 118)] + " …",
            src=("https://www.eso.org/public/images/" if file.startswith("eso") else "https://noirlab.edu/public/images/") + file + "/"))
        print(name, f"{half * 60:.1f}각분, 천체 {wide}각분")
    return found


def main():
    if "more" in sys.argv[3:]:  # 더한 성운만: pictures.json의 나머지는 그대로 둠
        result = json.load(open(f"{SRC}/pictures.json"))
        added = more()
        names = {n["file"] for n in added}
        result["nebulae"] = [n for n in result["nebulae"] if n["file"] not in names] + added
        json.dump(result, open(f"{SRC}/pictures.json", "w"), ensure_ascii=False)
        return
    meta = {m["id"]: m for m in json.load(open(f"{SRC}/neb/meta.json"))}
    meta["m31"] = dict(ra="0 42 44.3", dec="41 16 9", fov="200 x 131 arcminutes", ori="North is 0 left",
                       credit="Adam Evans, CC BY 2.0")
    result = {"nebulae": [], "galaxies": []}
    for table, key in ((NEBULAE, "nebulae"), (GALAXIES, "galaxies")):
        for file, row in table.items():
            m = meta[file]
            angle = float(re.search(r"-?\d+(?:\.\d+)?", m["ori"])[0]) * (1 if "left" in m["ori"] else -1)
            fov = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", m["fov"])]
            im, half_deg = square(f"{SRC}/neb/{file}.jpg", fov[0], angle, row[6] if key == "nebulae" else 1)
            name = row[0]
            webp(im, f"{OUT}/pictures/{name}-1024.webp", 76)
            webp(im.resize((256, 256), Image.LANCZOS), f"{OUT}/pictures/{name}-256.webp", 74)
            credit = re.sub(r"\s+", " ", m["credit"]).replace(" ,", ",").strip() or "NASA, ESA/Hubble"
            base = dict(file=name, ko=row[1], en=row[2], ra=round(sexagesimal(m["ra"], True), 5),
                        dec=round(sexagesimal(m["dec"]), 5), d=row[3],
                        half=float(f"{row[3] * np.tan(np.radians(half_deg)):.5g}"), credit=credit[:120],
                        src="https://commons.wikimedia.org/wiki/File:Andromeda_Galaxy_(with_h-alpha).jpg" if file == "m31"
                        else (f"https://www.eso.org/public/images/{file}/" if m["src"] == "eso" else f"https://esahubble.org/images/{file}/"))
            if key == "nebulae":
                base.update(type=row[4], r=row[5])
            else:
                base.update(r=row[4], e=row[5], pa=row[6], flat=row[7], M=row[8])
            result[key].append(base)
            print(name, round(half_deg * 60, 1), "각분", credit[:50])
    result["nebulae"] += more()
    json.dump(result, open(f"{SRC}/pictures.json", "w"), ensure_ascii=False)

    mw = Image.open(f"{SRC}/neb/mw.jpg").convert("RGB")
    a = np.asarray(mw.resize((2048, 2048), Image.LANCZOS)).astype(np.float32) / 255
    gy, gx = np.mgrid[-1:1:2048j, -1:1:2048j]
    t = np.clip((0.99 - np.hypot(gx, gy)) / 0.2, 0, 1)
    a = np.clip((a - 0.02) / 0.98, 0, 1) * (t * t * (3 - 2 * t))[..., None]
    mw = Image.fromarray((a * 255).astype(np.uint8))
    webp(mw, f"{OUT}/pictures/milkyway-2048.webp", 74)
    webp(mw.resize((512, 512), Image.LANCZOS), f"{OUT}/pictures/milkyway-512.webp", 74)

    # 우주 배경 복사: FITS(은하 좌표 정거원통, 오른쪽으로 갈수록 은경이 줄어듦)를 읽어 Planck 그림과 같은 색으로
    raw = open(f"{SRC}/cmb/cmb.fits", "rb").read()
    end = raw.index(b"END" + b" " * 77)
    start = (end // 2880 + 1) * 2880
    t = np.frombuffer(raw[start:start + 4096 * 2048 * 4], dtype=">f4").reshape(2048, 4096)[::-1].astype(np.float32)
    t = np.nan_to_num(t - np.nanmedian(t))
    v = np.clip(t / (3.0 * np.percentile(np.abs(t), 68)) * 0.5 + 0.5, 0, 1)
    stops = np.array([0, .25, .45, .5, .58, .75, 1])
    colors = np.array([[0, 20, 160], [30, 105, 225], [165, 215, 240], [235, 232, 205], [250, 205, 130], [225, 95, 25], [115, 15, 5]])
    rgb = np.stack([np.interp(v, stops, colors[:, c]) for c in range(3)], -1).astype(np.uint8)
    im = Image.fromarray(rgb)
    webp(im.resize((3072, 1536), Image.LANCZOS), f"{OUT}/pictures/cmb-3072.webp", 62)
    webp(im.resize((1536, 768), Image.LANCZOS), f"{OUT}/pictures/cmb-1536.webp", 66)

    if os.path.exists(f"{SRC}/sky/sky.npy"):
        s = np.load(f"{SRC}/sky/sky.npy")
        s = np.clip(s / np.percentile(s, 99.7), 0, None)
        s = np.clip(s, 0, 1) ** 0.5
        im = Image.fromarray((s * 255).astype(np.uint8))
        webp(im, f"{OUT}/pictures/sky-4096.webp", 66)
        webp(im.resize((1024, 512), Image.LANCZOS), f"{OUT}/pictures/sky-1024.webp", 74)


main()
