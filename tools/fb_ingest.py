#!/usr/bin/env python3
"""يحدّث قسم الأخبار (fbFeed) في data/public-data.json من ملف بوستات صفحة الحزب.

الاستخدام:
    python3 tools/fb_ingest.py /path/to/party_last30_YYYYMMDD.json

الملف المدخل بنفس شكل Facebook Graph: قائمة فيها id, created_time, message,
permalink_url, full_picture, type. السكربت مش بيغيّر شكل البوستات: بيحطها زي ما هي
تحت fbFeed.posts مرتّبة من الأحدث، والتطبيق هو اللي بيحوّلها لعرض (عنوان + صورة + تاريخ + رابط).
كمان بيحدّث نسخة البيانات المدمجة جوه index.html و app/src/main/assets/index.html،
وبيزوّد رقم version عشان التطبيقات اللي عندها نسخة قديمة تحدّث نفسها.
"""
import json, os, re, sys, datetime, urllib.request

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(REPO, 'data', 'public-data.json')
PAGES = [os.path.join(REPO, 'index.html'), os.path.join(REPO, 'app', 'src', 'main', 'assets', 'index.html')]

def load_posts(path):
    raw = json.load(open(path, encoding='utf-8'))
    posts = raw if isinstance(raw, list) else (raw.get('posts') or raw.get('data') or [])
    posts = [p for p in posts if isinstance(p, dict) and (p.get('message') or p.get('created_time'))]
    posts.sort(key=lambda p: p.get('created_time') or '', reverse=True)
    return posts

def grab(url, dest):
    """ينزّل صورة البوست محلياً في photos/ عشان متضيعش لما رابط فيسبوك ينتهي."""
    if not url or not str(url).startswith('http'):
        return False
    if os.path.exists(dest) and os.path.getsize(dest) > 1000:
        return True
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
        if len(data) < 1000:
            return False
        with open(dest, 'wb') as f:
            f.write(data)
        return True
    except Exception:
        return False


def localize_photos(repo, posts):
    photo_dir = os.path.join(repo, 'photos')
    os.makedirs(photo_dir, exist_ok=True)
    saved = 0
    for p in posts:
        url = p.get('full_picture') or p.get('picture') or ''
        pid = re.sub(r'[^0-9A-Za-z]', '', str(p.get('id') or ''))[-24:] or str(abs(hash(url)))[-12:]
        name = 'fb-%s.jpg' % pid
        dest = os.path.join(photo_dir, name)
        if grab(url, dest):
            p['photo'] = 'photos/' + name
            saved += 1
    return saved


def embed(html, db):
    tag = '<script type="application/json" id="embedded-data">'
    i = html.find(tag)
    if i < 0:
        raise SystemExit('embedded-data tag not found')
    start = i + len(tag)
    end = html.find('</script>', start)
    return html[:start] + json.dumps(db, ensure_ascii=False, separators=(',', ':')) + html[end:]

def main():
    if len(sys.argv) < 2:
        raise SystemExit('usage: python3 tools/fb_ingest.py <posts.json>')
    posts = load_posts(sys.argv[1])
    saved = localize_photos(REPO, posts)
    db = json.load(open(DATA, encoding='utf-8'))
    social = db.get('social') or {}
    db['fbFeed'] = {
        'page': 'tagammu-gharbia',
        'pageName': 'حزب التجمع – محافظة الغربية',
        'pageUrl': social.get('party', ''),
        'source': 'facebook',
        'count': len(posts),
        'updated': datetime.datetime.now().astimezone().isoformat(timespec='seconds'),
        'posts': posts,
    }
    db['version'] = int(db.get('version') or 0) + 1
    db['updated'] = datetime.date.today().isoformat()
    with open(DATA, 'w', encoding='utf-8') as f:
        json.dump(db, f, ensure_ascii=False, separators=(',', ':'))
    for p in PAGES:
        html = open(p, encoding='utf-8').read()
        open(p, 'w', encoding='utf-8').write(embed(html, db))
    print('fbFeed: %d posts (%d صور محفوظة محلياً), version %s, updated %s'
          % (len(posts), saved, db['version'], db['updated']))

if __name__ == '__main__':
    main()
