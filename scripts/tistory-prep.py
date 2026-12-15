#!/usr/bin/env python3
"""티스토리에 붙여넣을 본문 HTML을 만든다.

실속 가이드 페이지의 <article> 안쪽 HTML을 그대로 가져와
  1) 상대 링크(href="../../x/")를 https://silsoocalc.com/x/ 로 절대화하고
  2) 사이트 내비게이션(nav.guide-nav)을 지우고
  3) 티스토리에서 스타일이 살아남도록 <div class="kcalc"> + <style> 블록으로 감싸고
  4) 맨 위에 원문 안내·OG 이미지, 맨 아래에 원문·목록 링크를 붙인다.

결과는 docs/tistory-copy-tmp.txt 로 쓰고, 커밋·푸시한 뒤
https://silsoocalc.com/tistory-copy-tmp.txt 를 새 탭에서 열어 Ctrl+A → Ctrl+C 로 복사한다.
발행이 끝나면 그 파일을 git rm 으로 지우고 다시 배포해 404를 확인한다.

사용법:
  python3 scripts/tistory-prep.py <slug> "<H1 제목>" "<기준일 YYYY-MM-DD>"
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = 'https://silsoocalc.com'

STYLE = """<style>
.kcalc{font-size:15px;line-height:1.8;color:#333b47;word-break:keep-all}
.kcalc p.lead{font-size:16px;color:#333b47;margin:0 0 20px}
.kcalc nav.toc{border:1px solid #e3e6ea;background:#fafbfc;border-radius:8px;padding:14px 18px;margin:22px 0;font-size:14px;line-height:1.9}
.kcalc nav.toc a{color:#2f6feb;text-decoration:none}
.kcalc h2{font-size:20px;line-height:1.45;margin:34px 0 12px;padding-bottom:8px;border-bottom:2px solid #eef1f5;color:#1d2430}
.kcalc h3{font-size:17px;line-height:1.5;margin:24px 0 10px;color:#1d2430}
.kcalc .steps-wrap{overflow-x:auto;margin:18px 0}
.kcalc table{width:100%;border-collapse:collapse;font-size:14px;background:#fff;margin:18px 0}
.kcalc th{background:#f4f6f9;border:1px solid #e0e4e9;padding:9px 10px;font-weight:700;text-align:center;color:#2b3440}
.kcalc td{border:1px solid #e0e4e9;padding:9px 10px;vertical-align:middle}
.kcalc td.val{text-align:right;white-space:nowrap}
.kcalc td.note{color:#5b6470;font-size:13px;line-height:1.6}
.kcalc tr.hl{background:#eef4ff}
.kcalc p.table-note{font-size:12px;color:#6b7480;line-height:1.7;margin:6px 0 20px}
.kcalc .callout{background:#f5f8ff;border-left:4px solid #2f6feb;border-radius:4px;padding:14px 16px;margin:20px 0;font-size:14px}
.kcalc .notes{background:#f8f9fb;border:1px solid #e6e9ee;border-radius:8px;padding:14px 16px;margin:20px 0;font-size:14px}
.kcalc .checklist{background:#fbfcfd;border:1px solid #e6e9ee;border-radius:8px;padding:14px 16px;margin:20px 0;font-size:14px;line-height:1.9}
.kcalc details{border:1px solid #e3e6ea;border-radius:8px;padding:12px 14px;margin:10px 0;background:#fff}
.kcalc summary{font-weight:700;cursor:pointer;font-size:15px;color:#1d2430}
.kcalc details .a{margin-top:10px;color:#3a4250;font-size:14px;line-height:1.8}
.kcalc .related a{display:inline-block;margin:4px 6px 4px 0;padding:7px 12px;border:1px solid #d8dee6;border-radius:18px;font-size:13px;color:#2f6feb;text-decoration:none;background:#fff}
.kcalc .guide-cta{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;background:#f2f6ff;border:1px solid #d9e4fb;border-radius:10px;padding:16px 18px;margin:26px 0}
.kcalc a.btn{display:inline-block;background:#2f6feb;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:700;font-size:14px;white-space:nowrap}
.kcalc p.disclaimer{font-size:12px;color:#7a828c;line-height:1.8;margin:30px 0 0;padding-top:14px;border-top:1px solid #eceff3}
.kcalc a{color:#2f6feb}
.kcalc .topnote{font-size:13px;color:#6b7480;line-height:1.7;margin:0 0 18px}
.kcalc .ogimg{text-align:center;margin:0 0 22px}
.kcalc .ogimg img{max-width:100%;height:auto;border-radius:10px;border:1px solid #eceff3}
.kcalc .footer-note{font-size:13px;color:#6b7480;line-height:1.8;margin:22px 0 0}
</style>"""


def absolutize(html: str) -> str:
    html = re.sub(r'<nav class="guide-nav"[\s\S]*?</nav>\s*', '', html)
    html = html.replace('href="../../"', f'href="{BASE}/"')
    # 가이드 페이지 기준 ../ 는 /guides/ 다 — 글 안의 '가이드 전체' 링크
    html = html.replace('href="../"', f'href="{BASE}/guides/"')
    # ../<다른 가이드 slug>/ — 가이드끼리 잇는 링크
    html = re.sub(r'href="\.\./([a-z0-9-]+)/"', rf'href="{BASE}/guides/\1/"', html)
    html = re.sub(r'href="\.\./\.\./([^"]+)"', rf'href="{BASE}/\1"', html)
    html = re.sub(r'src="\.\./\.\./([^"]+)"', rf'src="{BASE}/\1"', html)
    return html


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    slug, title, as_of = sys.argv[1:4]
    # 면책 문구는 글 본문(build.mjs 템플릿 + guides.js의 disclaimer)에 이미 들어 있으므로 여기서 넣지 않는다.
    page = (ROOT / 'docs' / 'guides' / slug / 'index.html').read_text(encoding='utf-8')
    start = page.index('<article class="article">') + len('<article class="article">')
    end = page.index('</article>', start)
    body = absolutize(page[start:end].strip())

    url = f'{BASE}/guides/{slug}/'
    parts = [
        '<div class="kcalc">',
        STYLE,
        f'<p class="topnote">이 글은 <a href="{url}" target="_blank" rel="noopener">실속계산기 원문 가이드</a>를 '
        f'티스토리에 옮긴 것입니다. 숫자는 {as_of} 기준 제도이고, '
        f'<a href="{BASE}/" target="_blank" rel="noopener">실속계산기</a>에서 내 조건으로 직접 바꿔 볼 수 있습니다.</p>',
        f'<p class="ogimg"><img src="{BASE}/og/{slug}.png" alt="{title}"></p>',
        body,
        # '이 글에서 쓰는 계산기' 목록은 글 본문 템플릿이 이미 넣고 있다(링크도 절대화됨).
        f'<p class="footer-note">원문: <a href="{url}" target="_blank" rel="noopener">{title} — 실속계산기</a> · '
        f'<a href="{BASE}/guides/" target="_blank" rel="noopener">가이드 전체 보기</a> · '
        f'<a href="{BASE}/" target="_blank" rel="noopener">계산기 모음</a></p>',
        '</div>',
    ]
    out = ROOT / 'docs' / 'tistory-copy-tmp.txt'
    text = '\n'.join(p if i < 2 else p for i, p in enumerate(parts)) + '\n'
    out.write_text(text, encoding='utf-8')
    print(f'{out.relative_to(ROOT)}  {len(text):,}자')
    return 0


if __name__ == '__main__':
    sys.exit(main())
