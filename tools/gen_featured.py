#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""トップの大きな枠（ゲームが横に切り替わる）の素材を作る。

作る物:
  1) assets/featured/<slug>-{480,768,1200}.webp … 3:2 に切り抜いた絵（原画は親リポジトリの各作品）
  2) トップ index.html の i18n に feat_* のキー（12言語）… 作品ページの一言を写す

  3) トップの枠に、最初の1枚（最新作＝一覧の先頭のカード）の HTML … JS が動かなくても見える
2枚目からの題・配信バッジ・リンクは、assets/featured.js が画面上のカード（.game-card）から写す。
最新作のカードを直した時も、ここを実行し直す（ずれていると check_site.py がエラーを出す）。
新しい作品を足したら ART に1行足して実行する（足りないと、ここと check_site.py がエラーを出す）。
続けて gen_i18n_pages.py home を実行する。

使い方: /usr/bin/python3 tools/gen_featured.py            （全部）
        /usr/bin/python3 tools/gen_featured.py --text     （文だけ）
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_i18n_pages import extract_i18n, ROOT, LANGS

REPO = os.path.join(ROOT, "..")
SIZES = (480, 768, 1200)

# slug: (原画。親リポジトリからのパス, 切り抜く中心 x, y（0〜1）, 使う幅の割合, 一言のキー)
#   一言は、トップの題と同じ文になる作品だけ subtitle を使う。
ART = {
    "narimono": ("PixelRyu/narimono/key_hero.png", .5, .5, 1, "tagline"),
    "kado": ("0018_kado/assets/images/key_hero_org.png", .5, .664, 1, "tagline"),
    "hanko": ("PixelRyu/hanko/key_hero.png", .5, .5, 1, "tagline"),
    "hoshikari": ("PixelRyu/hoshikari/og.png", .5, .5, 1, "subtitle"),
    "okaeri": ("PixelRyu/okaeri/key_hero.png", .5, .5, 1, "tagline"),
    "shizuku": ("0014_shizuku/store/key_hero_org.png", .5, .5, 1, "subtitle"),
    "senko": ("0013_senko/store/key_visual_a_org.png", .5, .5, 1, "subtitle"),
    "wagashi": ("PixelRyu/wagashi/og.png", .6, .5, 1, "subtitle"),
    "counterparts": ("0011_counterparts/store/promo_src/p1_03_org.png", .5, .5, 1, "subtitle"),
    "tatami": ("0010_tatami/store/promo_src/02_samurai_carry.png", .5, .5, 1, "subtitle"),
    "temari": ("PixelRyu/temari/key_hero.jpg", .5, .5, 1, "subtitle"),
    "bounce-cat": ("0008_bounce_cat/assets/launcher_icons/icon_1024.png", .5, .5, 1, "subtitle"),
    "hayate": ("0007_hayate/assets/keyart_title.png", .5, .5, 1, "subtitle"),
    "sumlings": ("0006_sumlings/store/roblox/thumb_01_hero_1920x1080.png", .5, .5, 1, "subtitle"),
    "parcel-pals": ("0005_parcel_pals/store/feature_graphic_org.png", .42, .5, 1, "subtitle"),
    "issen": ("0004_issen/store/youtube_thumbnails/_work/base_B_cut.png", .5, .5, 1, "subtitle"),
    "hotaru": ("0003_hotaru/store/roblox/_trailer_work/region1.png", .5, .5, 1, "subtitle"),
    "liquid-glow-cosmic": ("0002_liquid_glow/store/roblox/thumb_3.png", .48, .507, .79, "tagline"),
    "mole-whack": ("0001_first_trial/assets/icon.png", .5, .5, 1, "subtitle"),
}

LABEL = {"en": "Featured game", "ja": "注目のゲーム", "zh": "精选游戏", "ko": "추천 게임", "hi": "चुनिंदा गेम",
         "id": "Game pilihan", "de": "Spiel im Fokus", "fr": "Jeu à découvrir", "it": "Gioco in evidenza",
         "es": "Juego destacado", "pt": "Jogo em destaque", "ru": "Избранная игра"}
REGION = {"en": "Featured games", "ja": "注目のゲーム", "zh": "精选游戏", "ko": "추천 게임", "hi": "चुनिंदा गेम",
          "id": "Game pilihan", "de": "Spiele im Fokus", "fr": "Jeux à découvrir", "it": "Giochi in evidenza",
          "es": "Juegos destacados", "pt": "Jogos em destaque", "ru": "Избранные игры"}
PREV = {"en": "Previous game", "ja": "前のゲーム", "zh": "上一款游戏", "ko": "이전 게임", "hi": "पिछला गेम",
        "id": "Game sebelumnya", "de": "Vorheriges Spiel", "fr": "Jeu précédent", "it": "Gioco precedente",
        "es": "Juego anterior", "pt": "Jogo anterior", "ru": "Предыдущая игра"}
NEXT = {"en": "Next game", "ja": "次のゲーム", "zh": "下一款游戏", "ko": "다음 게임", "hi": "अगला गेम",
        "id": "Game berikutnya", "de": "Nächstes Spiel", "fr": "Jeu suivant", "it": "Gioco successivo",
        "es": "Juego siguiente", "pt": "Próximo jogo", "ru": "Следующая игра"}
PAUSE = {"en": "Pause the slideshow", "ja": "自動の切り替えを止める", "zh": "暂停自动切换", "ko": "자동 전환 멈추기",
         "hi": "स्लाइड शो रोकें", "id": "Jeda pergantian otomatis", "de": "Automatischen Wechsel anhalten",
         "fr": "Mettre le défilement en pause", "it": "Metti in pausa lo scorrimento",
         "es": "Pausar el cambio automático", "pt": "Pausar a troca automática", "ru": "Остановить автосмену"}
PLAY = {"en": "Start the slideshow", "ja": "自動で切り替える", "zh": "开始自动切换", "ko": "자동 전환 시작",
        "hi": "स्लाइड शो शुरू करें", "id": "Mulai pergantian otomatis", "de": "Automatischen Wechsel starten",
        "fr": "Lancer le défilement", "it": "Avvia lo scorrimento",
        "es": "Iniciar el cambio automático", "pt": "Iniciar a troca automática", "ru": "Включить автосмену"}

LATEST = {"en": "Latest release", "ja": "最新作", "zh": "最新作品", "ko": "최신작", "hi": "नवीनतम रिलीज़", "id": "Rilis terbaru", "de": "Neuester Titel", "fr": "Dernière sortie", "it": "Ultima uscita", "es": "Último lanzamiento", "pt": "Lançamento mais recente", "ru": "Последний релиз"}


def home_slugs(src):
    return re.findall(r'<li class="game-card"[^>]*>.*?<a href="([a-z0-9-]+)/"', src, re.S)


def make_images():
    from PIL import Image
    out = os.path.join(ROOT, "assets", "featured")
    os.makedirs(out, exist_ok=True)
    for slug, (path, cx, cy, frac, _k) in ART.items():
        im = Image.open(os.path.join(REPO, path))
        if im.mode in ("RGBA", "LA", "P"):
            im = im.convert("RGBA")
            bg = Image.new("RGBA", im.size, (0, 0, 0, 255))
            im = Image.alpha_composite(bg, im)
        im = im.convert("RGB")
        W, H = im.size
        w = min(W, H * 1.5) * frac
        h = w / 1.5
        x = min(max(cx * W - w / 2, 0), W - w)
        y = min(max(cy * H - h / 2, 0), H - h)
        im = im.crop((round(x), round(y), round(x + w), round(y + h)))
        for s in SIZES:
            im.resize((s, round(s / 1.5)), Image.LANCZOS).save(
                os.path.join(out, "%s-%d.webp" % (slug, s)), "WEBP", quality=80, method=6)
        print("  %-20s %dx%d -> 3:2" % (slug, W, H))


def make_text(src):
    pages = {s: extract_i18n(open(os.path.join(ROOT, s, "index.html"), encoding="utf-8").read()) for s in ART}
    # 前に作った feat_* を消してから、featured_label の行の前に入れ直す
    src = re.sub(r'(?m)^      feat_\w+: "(?:[^"\\]|\\.)*",\n', "", src)
    marks = list(re.finditer(r'(?m)^      featured_label: ', src))
    assert len(marks) == len(LANGS), len(marks)
    q = lambda v: json.dumps(v, ensure_ascii=False)
    for l, m in reversed(list(zip(LANGS, marks))):
        rows = [("feat_region", REGION[l]), ("feat_prev", PREV[l]), ("feat_next", NEXT[l]),
                ("feat_pause", PAUSE[l]), ("feat_play", PLAY[l]), ("feat_latest", LATEST[l]),
                # App Store がまだの作品に出す文。その状態の作品ページ（narimono）の文を写す
                ("feat_avail_ios_soon", pages["narimono"][l]["soon_note"])]
        for s, a in ART.items():
            v = pages[s][l].get(a[4])
            assert v, (s, l, a[4])
            rows.append(("feat_" + s.replace("-", "_"), v))
        src = src[:m.start()] + "".join("      %s: %s,\n" % (k, q(v)) for k, v in rows) + src[m.start():]
    it = iter(LANGS)
    src = re.sub(r'(?m)^      featured_label: ".*?",$', lambda _m: '      featured_label: %s,' % q(LABEL[next(it)]), src)
    return src


def first_slide(src, en):
    """一覧の先頭のカード（最新作）から、枠の最初の1枚を作る。"""
    card = re.search(r'<li class="game-card"[^>]*>(.*?)</li>', src, re.S).group(1)
    slug, title_key = re.search(r'<a href="([a-z0-9-]+)/" data-i18n="(\w+)"', card).groups()
    m = re.search(r'<div class="store-badges[^>]*>(.*?)\n?\s*</div>', card, re.S)
    badges = "\n".join("            " + l.strip() for l in m.group(1).strip().splitlines())
    soon = re.search(r'soon-cell"><span class="appstore-badge', badges)
    avail = "feat_avail_ios_soon" if soon else "featured_avail"
    line = "feat_" + slug.replace("-", "_")
    img = "assets/featured/" + slug
    esc = lambda k: en[k].replace("&", "&amp;").replace("<", "&lt;")
    return """      <article class="pr-featured" data-game="%s">
        <div class="pr-featured-art"><a class="pr-feat-art-link" href="%s/" tabindex="-1" aria-hidden="true"><img src="%s-768.webp" srcset="%s-480.webp 480w, %s-768.webp 768w, %s-1200.webp 1200w" sizes="(max-width: 760px) calc(100vw - 36px), (max-width: 1168px) 56vw, 620px" alt="" width="768" height="512" decoding="async" draggable="false"></a></div>
        <div class="pr-featured-body">
          <span class="pr-badge-new" data-i18n="feat_latest">%s</span>
          <h3><a href="%s/" data-i18n="%s">%s</a></h3>
          <p class="pr-poetic" data-i18n="%s">%s</p>
          <div class="store-badges">
%s
          </div>
          <p class="pr-feat-avail" data-i18n="%s">%s</p>
        </div>
      </article>
""" % (slug, slug, img, img, img, img, esc("feat_latest"), slug, title_key, esc(title_key),
       line, esc(line), badges, avail, esc(avail))


FIRST = re.compile(r"(<!-- feat:first start -->\n).*?(      <!-- feat:first end -->)", re.S)


def put_first(src):
    en = extract_i18n(src)["en"]
    assert len(FIRST.findall(src)) == 1
    return FIRST.sub(lambda m: m.group(1) + first_slide(src, en) + m.group(2), src)


def main():
    p = os.path.join(ROOT, "index.html")
    src = open(p, encoding="utf-8").read()
    slugs = home_slugs(src)
    miss, extra = [s for s in slugs if s not in ART], [s for s in ART if s not in slugs]
    if miss or extra:
        sys.exit("ERROR ART に無い: %s / トップに無い: %s" % (miss, extra))
    if "--text" not in sys.argv:
        make_images()
    new = make_text(src)
    new = put_first(new)
    d = extract_i18n(new)
    assert list(d) == LANGS and all(set(d[l]) == set(d["en"]) for l in LANGS)
    open(p, "w", encoding="utf-8").write(new)
    print("OK: %d 作品・12言語" % len(ART))


if __name__ == "__main__":
    main()
