#!/usr/bin/env python3
"""
OG 이미지(공유 썸네일) 생성 — Chrome 없는 환경용.

scripts/og.mjs 는 시스템 Chrome 을 헤드리스로 띄워 HTML 카드를 굽는다. 이 환경에는 Chrome 이 없으므로
같은 시각 언어(다크 배경 · 우상단 광원 · 파란 강조 · 굵은 제목)를 Pillow 로 재현한다.
두 생성기의 결과물은 같은 자리(src/assets/og/*.png)를 쓰고, 디자인은 같다.

카드 목록·제목·부제는 손으로 적지 않고 src/site.js 에서 그대로 가져온다(node 필요).
계산기를 추가하면 이 스크립트를 다시 돌리기만 하면 된다.

사용:
  python3 scripts/og.py              # 전체
  python3 scripts/og.py dividend salary   # 골라서
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "assets" / "og"
# 이 환경에는 같은 글꼴의 .ttf 만 있고 .otf 가 빠져 있는 경우가 있다. 있는 것을 쓴다.
FONT_CANDIDATES = [
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf",
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
]
FONT = next((f for f in FONT_CANDIDATES if Path(f).exists()), FONT_CANDIDATES[0])

W, H = 1200, 630
BG = (15, 19, 25)
FG = (232, 236, 242)
MUTED = (154, 165, 180)
FAINT = (109, 119, 135)
ACCENT = (111, 155, 255)
ACCENT_TEXT = (155, 186, 255)
ACCENT_DIM = (24, 35, 56)

BRAND_HEAD = "실속"
BRAND_DOT = "."
BRAND_TAIL = "계산기"

LEFT = 76
RULE_Y = 218
TITLE_Y = 246
TITLE_MAX_W = 660
SUB_MAX_W = 900
FOOT_Y = 528


def manifest() -> dict:
    """src/site.js 에서 사이트 정보와 계산기 목록을 JSON 으로 받아온다."""
    script = """
      const { SITE, CALCULATORS } = await import('./src/site.js');
      const { GUIDES } = await import('./src/guides.js');
      console.log(JSON.stringify({
        site: { name: SITE.name, tagline: SITE.tagline, domain: SITE.domain, baseUrl: SITE.baseUrl, year: SITE.year },
        calcs: CALCULATORS.map((c) => ({ slug: c.slug, h1: c.h1, summary: c.summary })),
        guides: GUIDES.map((g) => ({ slug: g.slug, h1: g.h1, summary: g.summary })),
      }));
    """
    out = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        cwd=ROOT, check=True, capture_output=True, text=True,
    ).stdout
    return json.loads(out)


def first_sentence(s: str) -> str:
    """og.mjs 와 같은 규칙 — '다.' 뒤에서만 자른다. '15.4%' 의 소수점에 걸리지 않게."""
    head = s.split("다. ")[0].rstrip()
    if not head.endswith("다."):
        head += "다." if head.endswith("다") else "."
    return head


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT, size)


def draw_bold(draw, xy, text, fnt, fill, stroke=1.4):
    """Bold 폰트가 없어 같은 색 외곽선으로 굵기를 흉내낸다."""
    draw.text(xy, text, font=fnt, fill=fill, stroke_width=int(round(stroke)), stroke_fill=fill)


def wrap(draw, text, fnt, max_w):
    """띄어쓰기를 우선해 줄을 나눈다. 한 단어가 폭을 넘으면 글자 단위로 쪼갠다.

    글자 단위로만 나누면 'DSR 대출한도 계산기'가 '...계산' / '기'처럼
    마지막 한 글자만 다음 줄로 떨어지는 일이 생긴다.
    """
    lines, cur = [], ""
    for word in text.split(" "):
        trial = f"{cur} {word}".strip()
        if draw.textlength(trial, font=fnt) <= max_w:
            cur = trial
            continue

        if cur:
            lines.append(cur.rstrip())
            cur = ""

        if draw.textlength(word, font=fnt) <= max_w:
            cur = word
            continue

        # 단어 하나가 폭을 넘을 때만 글자 단위로 나눈다.
        for ch in word:
            if not cur or draw.textlength(cur + ch, font=fnt) <= max_w:
                cur += ch
            else:
                lines.append(cur.rstrip())
                cur = ch

    if cur:
        lines.append(cur.rstrip())
    return lines


def fit_title(draw, title):
    """제목은 76px 이 기본. 두 줄에 안 들어가면 줄여서 두 줄로 만든다."""
    for size in (76, 70, 64, 58):
        f = font(size) if size != 76 else font(76)
        lines = wrap(draw, title, f, TITLE_MAX_W)
        if len(lines) <= 2:
            return f, lines, size
    return font(58), wrap(draw, title, font(58), TITLE_MAX_W)[:2], 58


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


def card(out: Path, title: str, subtitle: str, badge: str, host: str, tagline: str) -> None:
    img = glow_canvas()
    draw = ImageDraw.Draw(img)

    # 상단 브랜드 — 실속.계산기
    x, y = LEFT, 62
    f_brand = font(27)
    head_w = draw.textlength(BRAND_HEAD, font=f_brand)
    dot_w = draw.textlength(BRAND_DOT, font=f_brand)
    draw_bold(draw, (x, y), BRAND_HEAD, f_brand, FG)
    draw_bold(draw, (x + head_w, y), BRAND_DOT, f_brand, ACCENT)
    draw_bold(draw, (x + head_w + dot_w, y), BRAND_TAIL, f_brand, FG)

    # 우상단 배지
    f_badge = font(21)
    pad_x, pad_y = 20, 9
    bw = draw.textlength(badge, font=f_badge) + pad_x * 2
    bh = 21 + pad_y * 2 + 4
    bx, by = W - LEFT - bw, 58
    draw.rounded_rectangle((bx, by, bx + bw, by + bh), radius=bh / 2, fill=ACCENT_DIM,
                           outline=(64, 92, 156), width=2)
    draw.text((bx + pad_x, by + pad_y - 1), badge, font=f_badge, fill=ACCENT_TEXT)

    # 파란 규칙선
    draw.rounded_rectangle((LEFT, RULE_Y, LEFT + 96, RULE_Y + 5), radius=3, fill=ACCENT)

    # 제목
    f_title, title_lines, size = fit_title(draw, title)
    line_h = int(round(size * 1.10))
    for i, line in enumerate(title_lines):
        draw_bold(draw, (LEFT - 4, TITLE_Y + i * line_h), line, f_title, FG, stroke=2)

    # 부제 — 제목이 두 줄이면 두 줄까지만, 한 줄이면 세 줄까지
    f_sub = font(27)
    sub_y = TITLE_Y + len(title_lines) * line_h + 20
    max_sub = 2 if len(title_lines) >= 2 else 3
    sub_lines = wrap(draw, subtitle, f_sub, SUB_MAX_W)
    if len(sub_lines) > max_sub:
        sub_lines = sub_lines[:max_sub]
        sub_lines[-1] = sub_lines[-1].rstrip(" ,.") + "…"
    for i, line in enumerate(sub_lines):
        draw.text((LEFT, sub_y + i * 44), line, font=f_sub, fill=MUTED)

    # 하단 — 주소 · 태그라인
    f_foot = font(23)
    draw_bold(draw, (LEFT, FOOT_Y), host, f_foot, ACCENT, stroke=0.8)
    host_w = draw.textlength(host, font=f_foot)
    draw.text((LEFT + host_w + 14, FOOT_Y), "·  " + tagline, font=f_foot, fill=FAINT)

    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "PNG")
    print(f"  og/{out.name}")


def main() -> None:
    data = manifest()
    site = data["site"]
    host = site["domain"] or site["baseUrl"].split("://", 1)[-1].rstrip("/")
    tagline = site["tagline"]

    targets = [
        {
            "slug": "default",
            "title": "답만 주는 계산기는 믿을 근거가 없습니다",
            "subtitle": "연봉 실수령액부터 취득세까지, 숫자가 어떤 식으로 나왔고 어느 법령에 근거했는지 한 줄씩 보여줍니다.",
            "badge": f"{site['year']}년 기준",
        },
        *[
            {
                "slug": c["slug"],
                "title": c["h1"],
                "subtitle": first_sentence(c["summary"]),
                "badge": f"{site['year']}년 기준",
            }
            for c in data["calcs"]
        ],
        {
            "slug": "salary-table",
            "title": "2026년 연봉별 실수령액표",
            "subtitle": "연봉 2,000만원부터 1억원까지 100만원 단위로, 2026년 요율을 적용해 정리했습니다.",
            "badge": "자료",
        },
        {
            "slug": "rates",
            "title": "2026년 요율 총정리",
            "subtitle": "4대보험·최저임금·소득세·실업급여 요율을 출처와 함께 모았습니다.",
            "badge": "자료",
        },
        *[
            {
                "slug": g["slug"],
                "title": g["h1"],
                "subtitle": g["summary"],
                "badge": "가이드",
            }
            for g in data["guides"]
        ],
    ]

    only = set(sys.argv[1:])
    if only:
        targets = [t for t in targets if t["slug"] in only]

    for t in targets:
        card(OUT / f"{t['slug']}.png", t["title"], t["subtitle"], t["badge"], host, tagline)
    print(f"✓ OG 이미지 {len(targets)}장 → src/assets/og/")


if __name__ == "__main__":
    main()
