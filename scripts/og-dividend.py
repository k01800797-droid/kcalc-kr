#!/usr/bin/env python3
"""
OG 이미지(공유 썸네일) 생성 — 배당 계산기 카드.

scripts/og.mjs 는 Chrome 헤드리스로 굽지만, 이 환경에는 Chrome 이 없다.
같은 시각 언어(다크 배경 · 파란 강조 · 큰 제목)를 Pillow 로 재현한다.
결과물은 src/assets/og/dividend.png 이고, build.mjs 가 docs/og/ 로 복사한다.

사용: python3 scripts/og-dividend.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "assets" / "og" / "dividend.png"
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"

W, H = 1200, 630
BG = (15, 19, 25)
FG = (232, 236, 242)
MUTED = (154, 165, 180)
FAINT = (109, 119, 135)
ACCENT = (111, 155, 255)
ACCENT_TEXT = (155, 186, 255)
ACCENT_DIM = (24, 35, 56)

BRAND = "근거있는"
BRAND_DOT = "."
BRAND_TAIL = "계산기"
BADGE = "2026년 기준"
TITLE = "배당금 실수령액 계산기"
SUB = [
    "국내·해외 배당금에서 세금을 떼고 실제로 들어오는 금액을",
    "계산합니다. 2,000만원을 넘으면 금융소득 전액이 합산됩니다.",
]
URL = "calc.log8.kr"
TAGLINE = "계산 과정과 법령 근거를 함께 보여줍니다"


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT, size)


def glow_canvas() -> Image.Image:
    """우상단 원형 광원. og.mjs 의 radial-gradient 와 같은 느낌."""
    img = Image.new("RGB", (W, H), BG)
    yy, xx = np.mgrid[0:H, 0:W]
    cx, cy, r = 1020, -60, 720
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / r
    strength = np.clip(1 - dist, 0, 1) ** 2.2
    arr = np.array(img, dtype=np.float64)
    target = np.array(ACCENT, dtype=np.float64)
    for c in range(3):
        arr[:, :, c] = arr[:, :, c] * (1 - 0.28 * strength) + target[c] * 0.28 * strength
    return Image.fromarray(arr.clip(0, 255).astype(np.uint8))


def draw_bold(draw, xy, text, fnt, fill, stroke=1.4):
    """Bold 폰트가 없어 같은 색 외곽선으로 굵기를 흉내낸다."""
    draw.text(xy, text, font=fnt, fill=fill, stroke_width=int(round(stroke)), stroke_fill=fill)


def main() -> None:
    img = glow_canvas()
    draw = ImageDraw.Draw(img)

    # 상단 브랜드
    x, y = 76, 62
    f_brand = font(27)
    brand_w = draw.textlength(BRAND, font=f_brand)
    dot_w = draw.textlength(BRAND_DOT, font=f_brand)
    draw_bold(draw, (x, y), BRAND, f_brand, FG)
    draw_bold(draw, (x + brand_w, y), BRAND_DOT, f_brand, ACCENT)
    draw_bold(draw, (x + brand_w + dot_w, y), BRAND_TAIL, f_brand, FG)

    # 우상단 배지
    f_badge = font(21)
    pad_x, pad_y = 20, 9
    bw = draw.textlength(BADGE, font=f_badge) + pad_x * 2
    bh = 21 + pad_y * 2 + 4
    bx, by = W - 76 - bw, 58
    draw.rounded_rectangle((bx, by, bx + bw, by + bh), radius=bh / 2, fill=ACCENT_DIM, outline=(64, 92, 156), width=2)
    draw.text((bx + pad_x, by + pad_y - 1), BADGE, font=f_badge, fill=ACCENT_TEXT)

    # 파란 규칙선
    draw.rounded_rectangle((76, 218, 76 + 96, 223), radius=3, fill=ACCENT)

    # 제목
    draw_bold(draw, (72, 246), TITLE, font(76), FG, stroke=2)

    # 부제
    f_sub = font(27)
    for i, line in enumerate(SUB):
        draw.text((76, 372 + i * 44), line, font=f_sub, fill=MUTED)

    # 하단
    f_foot = font(23)
    draw_bold(draw, (76, 528), URL, f_foot, ACCENT, stroke=0.8)
    url_w = draw.textlength(URL, font=f_foot)
    draw.text((76 + url_w + 14, 528), "·  " + TAGLINE, font=f_foot, fill=FAINT)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, "PNG")
    print(f"✓ {OUT.relative_to(ROOT)} ({img.width}x{img.height})")


if __name__ == "__main__":
    main()
