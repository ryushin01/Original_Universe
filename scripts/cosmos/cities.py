"""우주 여행 영상의 출발지 그림을 만듭니다: 건물 높이를 살린 지도 한 장과 위성 사진 다섯 장(4·20·110·700·3,500km 너비).

쓰는 법: python3 -I scripts/cosmos/cities.py <자료를 둘 폴더> public/cosmos/cities
건물·길: OpenStreetMap(ODbL, Overpass API로 도시마다 한 번만 받음), 위성 사진: Sentinel-2 cloudless 2016 by EOX(CC BY 4.0).
"""
import io
import json
import math
import os
import subprocess
import sys
import time
import urllib.parse
import urllib.request

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(f"{SRC}/tiles", exist_ok=True)
os.makedirs(OUT, exist_ok=True)
AGENT = {"User-Agent": "original-universe-city-build/1.0"}
CITIES = {
    "seoul": (37.5725, 126.9769, "ko"),
    "busan": (35.1603, 129.1620, "ko"),
    "jeju": (33.5125, 126.5250, "ko"),
    "newyork": (40.7580, -73.9855, "en"),
    "london": (51.5007, -0.1280, "en"),
    "tokyo": (35.6595, 139.7005, "en"),
}
R = 6378137.0
SIZE = 1024
GROUND = 1100  # 건물 지도의 너비(m)


def fetch(url, path, data=None, wait=0.15):
    if not os.path.exists(path):
        for turn in range(5):
            try:
                body = urllib.request.urlopen(urllib.request.Request(url, data=data, headers=AGENT), timeout=90).read()
                open(path, "wb").write(body)
                time.sleep(wait)
                break
            except OSError as error:
                print("다시 시도", error)
                time.sleep(6 * (turn + 1))
    return path


def webp(image, name, quality=74):
    image.convert("RGB").save(f"{SRC}/t.ppm")
    subprocess.run(["cwebp", "-quiet", "-q", str(quality), "-m", "6", f"{SRC}/t.ppm", "-o", f"{OUT}/{name}.webp"], check=True)


def mercator(lat, lon):
    return R * math.radians(lon), R * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def satellite(lat, lon, width):
    """가운데에서 width(m) 너비의 위성 사진"""
    x, y = mercator(lat, lon)
    span = width / math.cos(math.radians(lat))
    world = 2 * math.pi * R
    z = min(14, max(2, math.ceil(math.log2(world / span * SIZE / 256))))
    tile = world / 2**z
    left, top = (x - span / 2 + world / 2) / tile, (world / 2 - y - span / 2) / tile
    n = span / tile
    x0, y0, x1, y1 = math.floor(left), math.floor(top), math.floor(left + n), math.floor(top + n)
    sheet = Image.new("RGB", ((x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256))
    for i in range(x0, x1 + 1):
        for j in range(y0, y1 + 1):
            k = i % 2**z
            path = fetch(f"https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{j}/{k}.jpg", f"{SRC}/tiles/{z}-{j}-{k}.jpg")
            sheet.paste(Image.open(path), ((i - x0) * 256, (j - y0) * 256))
    a, b = (left - x0) * 256, (top - y0) * 256
    return sheet.resize((SIZE, SIZE), Image.LANCZOS, (a, b, a + n * 256, b + n * 256))


def relief(name, lat, lon, language):
    half = GROUND / 2
    dlat = half * 1.3 / 111320
    dlon = dlat / math.cos(math.radians(lat))
    box = f"{lat - dlat},{lon - dlon},{lat + dlat},{lon + dlon}"
    query = f"[out:json][timeout:90];(way[building]({box});relation[building]({box});way[highway]({box});way[natural=water]({box});way[waterway]({box});way[leisure=park]({box}););out geom;"
    path = fetch("https://overpass-api.de/api/interpreter", f"{SRC}/{name}.json", urllib.parse.urlencode({"data": query}).encode(), 4)
    S = SIZE * 2
    k = S / GROUND
    spot = lambda p: ((p["lon"] - lon) * 111320 * math.cos(math.radians(lat)) * k + S / 2, S / 2 - (p["lat"] - lat) * 111320 * k)
    height = Image.new("F", (S, S), 0)
    draw = ImageDraw.Draw(height)
    ground = satellite(lat, lon, GROUND).resize((S, S), Image.LANCZOS).filter(ImageFilter.GaussianBlur(14))
    paint = ImageDraw.Draw(ground)
    roads, names = [], {}
    for item in json.load(open(path))["elements"]:
        tags = item.get("tags", {})
        shapes = [item["geometry"]] if "geometry" in item else [m["geometry"] for m in item.get("members", []) if m.get("role") == "outer" and "geometry" in m]
        for geometry in shapes:
            points = [spot(p) for p in geometry if p]
            if len(points) < 2:
                continue
            if "building" in tags:
                try:
                    h = float(tags.get("height", "").split()[0].replace("m", ""))
                except (ValueError, IndexError):
                    try:
                        h = float(tags.get("building:levels", "3")) * 3.4
                    except ValueError:
                        h = 10
                if len(points) > 2:
                    draw.polygon(points, fill=min(h, 260))
            elif "highway" in tags:
                wide = {"motorway": 20, "trunk": 20, "primary": 18, "secondary": 14, "tertiary": 10, "residential": 6, "unclassified": 6}.get(tags["highway"], 2.5)
                roads.append((points, wide, tags["highway"]))
                label = tags.get("name:en" if language == "en" else "name")
                if label and wide >= 6:
                    length = sum(math.dist(a, b) for a, b in zip(points, points[1:]))
                    if length > names.get(label, (0,))[0]:
                        names[label] = (length, points)
            elif (tags.get("natural") == "water" or "waterway" in tags) and len(points) > 2:
                if points[0] == points[-1]:
                    paint.polygon(points, fill=(38, 104, 178))
                else:
                    paint.line(points, fill=(38, 104, 178), width=int(9 * k))
    H = np.asarray(height).copy()
    base = np.asarray(ground).astype(np.float32) / 255
    base = np.clip(base * np.array([1.0, 1.1, 0.95]) * 1.2 + 0.03, 0, 1)
    light = Image.new("L", (S, S), 0)
    glow = ImageDraw.Draw(light)
    for points, wide, _ in roads:
        glow.line(points, fill=255, width=max(2, int(wide * k * 0.8)), joint="curve")
    road = np.asarray(light.filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32)[..., None] / 255
    base = base * (1 - 0.6 * road) + np.array([0.52, 0.68, 0.86]) * 0.6 * road
    # 햇빛은 북서쪽에서: 높이만큼 남동쪽으로 그림자를 밀어 가림
    shade = np.zeros_like(H)
    for step in range(1, 90):
        shifted = np.roll(np.roll(H, step, 0), step, 1) - step * 1.5 / k * 1.2
        shade = np.maximum(shade, shifted)
    dark = np.clip((shade - H) / 5, 0, 1)
    dark = np.asarray(Image.fromarray((dark * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32)[..., None] / 255
    roof = (H > 0)[..., None].astype(np.float32)
    tall = np.clip(H / 90, 0, 1)[..., None]
    color = base * (1 - roof) + (np.array([0.66, 0.56, 0.43]) + tall * np.array([0.26, 0.24, 0.2])) * roof
    gy, gx = np.gradient(np.asarray(Image.fromarray(np.clip(H * 2, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32))
    edge = np.clip((gx + gy) / 46, -0.5, 0.5)[..., None]
    color = np.clip(color * (1 - 0.55 * dark) + edge * 0.5, 0, 1)
    im = Image.fromarray((color * 255).astype(np.uint8))
    # 긴 길부터 이름을 길을 따라 기울여 적음. 겹치면 건너뜀
    font = ImageFont.truetype("/System/Library/Fonts/AppleSDGothicNeo.ttc", 34, index=6)
    taken = Image.new("L", (S, S), 0)
    for label, (length, points) in sorted(names.items(), key=lambda n: -n[1][0]):
        w = font.getlength(label)
        if length < w * 1.2:
            continue
        run = 0
        for a, b in zip(points, points[1:]):
            run += math.dist(a, b)
            if run >= length / 2:
                break
        angle = math.degrees(math.atan2(a[1] - b[1], b[0] - a[0]))
        angle = (angle + 90) % 180 - 90
        text = Image.new("L", (int(w) + 20, 60), 0)
        ImageDraw.Draw(text).text((10, 8), label, font=font, fill=255, stroke_width=0)
        edge_text = Image.new("L", text.size, 0)
        ImageDraw.Draw(edge_text).text((10, 8), label, font=font, fill=255, stroke_width=5)
        text, edge_text = (t.rotate(angle, expand=True, resample=Image.BICUBIC) for t in (text, edge_text))
        at = (int((a[0] + b[0] - text.width) / 2), int((a[1] + b[1] - text.height) / 2))
        full = Image.new("L", (S, S), 0)
        full.paste(edge_text, at)
        if at[0] < 20 or at[1] < 20 or at[0] + text.width > S - 20 or at[1] + text.height > S - 20 or ImageChops.multiply(full.filter(ImageFilter.MaxFilter(9)), taken).getbbox():
            continue
        taken = ImageChops.lighter(taken, full)
        im.paste((18, 26, 44), at, edge_text)
        im.paste((240, 246, 255), at, text)
    return im.resize((SIZE, SIZE), Image.LANCZOS)


for name, (lat, lon, language) in CITIES.items():
    # 이미 만든 그림은 건너뜀 (다시 만들려면 파일을 지움)
    if not os.path.exists(f"{OUT}/{name}-0.webp"):
        webp(relief(name, lat, lon, language), f"{name}-0", 72)
    for i, width in enumerate((4000, 20000, 110000, 700000, 3500000), 1):
        if not os.path.exists(f"{OUT}/{name}-{i}.webp"):
            webp(satellite(lat, lon, width), f"{name}-{i}", 70)
    print(name, sum(os.path.getsize(f"{OUT}/{name}-{i}.webp") for i in range(6)) // 1024, "KB", flush=True)

# 서울의 시작 사진: "Sejong-daero in September 2020"(서울연구원, CC BY 4.0, 위키미디어 공용)
if os.path.exists(f"{SRC}/a.jpg"):
    webp(Image.open(f"{SRC}/a.jpg"), "seoul-street", 74)
