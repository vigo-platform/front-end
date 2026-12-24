"""Regenerate Vigo favicons, app icons, Open Graph cover, and responsive hero WebP files.

Requires Pillow and a local Chrome/Chromium binary (set CHROME_PATH to override).
"""
import os
import re
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CHROME = os.environ.get('CHROME_PATH') or (
    r'C:\Program Files\Google\Chrome\Application\chrome.exe'
    if Path(r'C:\Program Files\Google\Chrome\Application\chrome.exe').exists()
    else r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
)
BRAND_GREEN = '#236b48'
FOREST = '#14221b'
MINT = '#a8e3a9'


def chrome_screenshot(html: str, out_path: Path, width: int, height: int, transparent: bool = False) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        html_path = Path(tmp) / 'render.html'
        html_path.write_text(html, encoding='utf-8')
        cmd = [
            CHROME, '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
            '--allow-file-access-from-files', f'--window-size={width},{height}',
            f'--screenshot={out_path}',
        ]
        if transparent:
            cmd.append('--default-background-color=00000000')
        cmd.append(html_path.as_uri())
        subprocess.run(cmd, check=True, capture_output=True, timeout=60)
    with Image.open(out_path) as img:
        if img.size != (width, height):
            resized = img.convert('RGBA').resize((width, height), Image.Resampling.LANCZOS)
            resized.save(out_path)


def build_mark_svg(path_d: str, fill: str, background: str | None = None, rounded: int = 0) -> str:
    bg = ''
    if background:
        bg = f'<rect width="480" height="480" rx="{rounded}" fill="{background}"/>'
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480">'
        f'{bg}<g transform="translate(28 41)"><path fill="{fill}" fill-rule="evenodd" d="{path_d}"/></g></svg>'
    )


def main() -> None:
    logo_svg = (ROOT / 'public/vigo-logo.svg').read_text(encoding='utf-8')
    full_d = re.search(r'd="([^"]+)"', logo_svg).group(1)
    subpaths = [s for s in re.split(r'(?=M )', full_d) if s.strip()]
    v_d = subpaths[-1].strip()

    mark_path = ROOT / 'public/brand/vigo-mark.svg'
    mark_path.write_text(build_mark_svg(v_d, BRAND_GREEN), encoding='utf-8')
    (ROOT / 'public/favicon.svg').write_text(build_mark_svg(v_d, BRAND_GREEN), encoding='utf-8')

    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        square_svg = tmp_path / 'mark.svg'
        square_svg.write_text(build_mark_svg(v_d, '#ffffff', BRAND_GREEN), encoding='utf-8')
        square_html = f'<!doctype html><html><body style="margin:0;background:#236b48">{square_svg.read_text(encoding="utf-8")}</body></html>'
        square_html = square_html.replace('<svg ', '<svg style="display:block;width:512px;height:512px" ')
        master_png = tmp_path / 'icon-master.png'
        chrome_screenshot(square_html, master_png, 512, 512)

        with Image.open(master_png).convert('RGB') as master:
            master.resize((180, 180), Image.Resampling.LANCZOS).save(ROOT / 'public/apple-touch-icon.png', optimize=True)
            for size in (192, 512):
                master.resize((size, size), Image.Resampling.LANCZOS).save(ROOT / f'public/icon-{size}.png', optimize=True)

        # Transparent green V favicons (browser tabs, light & dark chrome).
        fav_html = (
            '<!doctype html><html><body style="margin:0;background:transparent">'
            + (ROOT / 'public/favicon.svg').read_text(encoding='utf-8').replace('<svg ', '<svg style="display:block;width:512px;height:512px" ')
            + '</body></html>'
        )
        fav_master = tmp_path / 'fav-master.png'
        chrome_screenshot(fav_html, fav_master, 512, 512, transparent=True)
        with Image.open(fav_master).convert('RGBA') as master:
            for size in (32, 48, 96):
                master.resize((size, size), Image.Resampling.LANCZOS).save(ROOT / f'public/favicon-{size}x{size}.png', optimize=True)
            master.save(ROOT / 'public/favicon.ico', format='ICO', sizes=[(16, 16), (32, 32), (48, 48)])

        font_uri = (ROOT / 'public/fonts/iranyekanx/IRANYekanXVF.woff2').as_uri()
        logo_white = logo_svg.replace('fill="#000"', 'fill="#ffffff"').replace('<svg ', '<svg class="logo" width="200" style="width:200px;height:auto;display:block" ')
        og_html = f'''<!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>
@font-face {{ font-family: IRANYekanX; src: url("{font_uri}") format("woff2"); font-weight: 100 1000; }}
* {{ box-sizing: border-box; }}
html, body {{ margin: 0; width: 1200px; height: 630px; overflow: hidden; font-family: IRANYekanX, sans-serif; background: {FOREST}; color: #f5f8f6; }}
.card {{ position: relative; width: 1200px; height: 630px; padding: 64px 76px; overflow: hidden;
  background: radial-gradient(900px 520px at 85% 15%, rgba(35,107,72,.42), transparent 65%), linear-gradient(135deg, #14221b 0%, #182d23 58%, #1b3a2b 100%); }}
.track {{ position: absolute; inset: 0; width: 1200px; height: 630px; pointer-events: none; }}
.logo {{ width: 210px; height: auto; display: block; }}
.kicker {{ margin-top: 58px; display: inline-flex; align-items: center; gap: 12px; font-size: 25px; font-weight: 600; color: {MINT}; }}
.kicker::before {{ content: ""; display: inline-block; width: 34px; height: 3px; border-radius: 4px; background: {MINT}; }}
h1 {{ margin: 18px 0 0; font-size: 64px; line-height: 1.3; font-weight: 850; letter-spacing: -0.5px; color: #ffffff; }}
h1 span {{ color: {MINT}; }}
p {{ margin: 20px 0 0; max-width: 880px; font-size: 27px; line-height: 1.7; font-weight: 400; color: #d3e0d8; }}
.footer {{ position: absolute; bottom: 44px; right: 76px; left: 76px; display: flex; align-items: center; justify-content: space-between; font-size: 23px; color: #b9cbc1; }}
.badge {{ padding: 10px 22px; border-radius: 999px; border: 1px solid rgba(168,227,169,.35); background: rgba(35,107,72,.25); color: {MINT}; font-weight: 600; }}
</style></head><body><div class="card">
<svg class="track" viewBox="0 0 1200 630" fill="none" preserveAspectRatio="none">
  <path d="M1200 520 C 950 520, 980 360, 740 360 S 430 520, 0 520" stroke="rgba(168,227,169,0.13)" stroke-width="2"/>
  <path d="M1200 560 C 930 560, 990 405, 750 405 S 420 560, 0 560" stroke="rgba(168,227,169,0.09)" stroke-width="2"/>
  <path d="M1200 480 C 970 480, 970 315, 730 315 S 450 480, 0 480" stroke="rgba(168,227,169,0.08)" stroke-width="1.5"/>
  <circle cx="742" cy="360" r="7" fill="{MINT}" opacity="0.55"/>
</svg>
{logo_white}
<div class="kicker">پلتفرم مربیگری و تمرین</div>
<h1>روی مربیگری تمرکز کن. <span>مدیریت با ویگو.</span></h1>
<p>کشف مربی، برنامه‌های تخصصی و مدیریت شاگردان — از انتخاب مربی تا دریافت برنامه، یکجا در ویگو.</p>
<div class="footer"><span class="badge" dir="ltr">vigoapp.ir</span><span dir="ltr">Vigo · Train with purpose</span></div>
</div></body></html>'''
        og_png = tmp_path / 'og.png'
        chrome_screenshot(og_html, og_png, 1200, 630)
        og_dir = ROOT / 'public/images/og'
        og_dir.mkdir(parents=True, exist_ok=True)
        with Image.open(og_png).convert('RGB') as og:
            og.save(og_dir / 'vigo-og.jpg', quality=90, optimize=True, progressive=True)

    heroes = [
        ('public/landing-hero.webp', 'landing-hero'),
        ('public/tennis.webp', 'tennis'),
        ('public/images/landing/feature-workout-builder.webp', 'workout-builder'),
    ]
    for rel, stem in heroes:
        with Image.open(ROOT / rel) as im:
            for width in (480, 640, 960, 1440):
                if width >= im.width:
                    continue
                height = round(im.height * width / im.width)
                im.resize((width, height), Image.Resampling.LANCZOS).save(
                    ROOT / f'public/images/hero/{stem}-{width}.webp', 'WEBP', quality=80, method=6,
                )
            full_height = round(im.height * 1600 / im.width)
            im.resize((1600, full_height), Image.Resampling.LANCZOS).save(
                ROOT / f'public/images/hero/{stem}-1600.webp', 'WEBP', quality=82, method=6,
            )

    for p in sorted((ROOT / 'public').glob('**/*')):
        if p.is_file() and ('favicon' in p.name or 'icon' in p.name or 'vigo-og' in p.name or 'vigo-mark' in p.name or 'images/hero' in p.as_posix()):
            print(p.relative_to(ROOT), p.stat().st_size)


if __name__ == '__main__':
    main()
