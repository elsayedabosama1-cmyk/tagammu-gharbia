#!/usr/bin/env python3
"""يحدّث قسم الأخبار (fbFeed) في data/public-data.json من ملف بوستات صفحة الحزب.

الاستخدام:
    python3 tools/fb_ingest.py /path/to/tagammu-feed-YYYY-MM-DD-*.json
    python3 tools/fb_ingest.py --check /path/to/tagammu-feed-YYYY-MM-DD-*.json

الملف المدخل لازم يبقى فيه دليل إن القراءة نجحت وحصلت دلوقتي: page_id،
retrieved_at (أو fetched_at)، وcount. السكربت بيرفض أي ملف مالوش الدليل ده،
أو قراءته أقدم من --max-age-hours، أو http_status مش 200، أو راجع صفر بوست.
الرفض معناه «مش قادر أشوف الصفحة» وبيطلع بكود خروج 2 من غير ما يكتب أي حاجة،
عشان قراءة فاشلة ما تتحولش أبدًا لتقرير «مفيش تغيير».

السكربت مش بيغيّر شكل البوستات: بيحطها زي ما هي تحت fbFeed.posts مرتّبة من الأحدث.
كمان بيحدّث نسخة البيانات المدمجة جوه index.html و app/src/main/assets/index.html،
وبيزوّد رقم version عشان التطبيقات اللي عندها نسخة قديمة تحدّث نفسها.
"""
import json, os, re, sys, datetime, urllib.request

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(REPO, 'data', 'public-data.json')
PAGES = [os.path.join(REPO, 'index.html'), os.path.join(REPO, 'app', 'src', 'main', 'assets', 'index.html')]

DEFAULT_MAX_AGE_HOURS = 6


class SyncReadError(Exception):
    """القراءة من الصفحة فشلت أو مش مثبتة، فمينفعش نعتبر الحالة «مفيش تغيير»."""


def parse_when(ts):
    if not ts or not isinstance(ts, str):
        raise SyncReadError('مفيش retrieved_at/fetched_at في الملف، فمش مثبت إن القراءة حصلت دلوقتي')
    try:
        when = datetime.datetime.fromisoformat(ts.strip().replace('Z', '+00:00'))
    except Exception:
        raise SyncReadError('تاريخ القراءة مش مفهوم: %r' % (ts,))
    if when.tzinfo is None:
        when = when.replace(tzinfo=datetime.timezone.utc)
    return when


def validate_dump(raw, max_age_hours=DEFAULT_MAX_AGE_HOURS, now=None):
    """يتأكد إن الملف دليل على قراءة ناجحة حديثة، ويرجّع البوستات."""
    if not isinstance(raw, dict):
        raise SyncReadError('الملف قائمة بوستات من غير أي بيانات عن القراءة (page_id/retrieved_at/count)')
    if not raw.get('page_id'):
        raise SyncReadError('مفيش page_id في الملف')
    status = raw.get('http_status')
    if status is not None and str(status) != '200':
        raise SyncReadError('Graph رجع http_status %s' % (status,))
    when = parse_when(raw.get('retrieved_at') or raw.get('fetched_at'))
    now = now or datetime.datetime.now(datetime.timezone.utc)
    age_hours = (now - when).total_seconds() / 3600.0
    if age_hours > max_age_hours:
        raise SyncReadError('القراءة قديمة: اتعملت قبل %.1f ساعة (الحد %s ساعة)' % (age_hours, max_age_hours))
    posts = raw.get('posts')
    if posts is None:
        posts = raw.get('data')
    if not isinstance(posts, list) or not posts:
        raise SyncReadError('Graph رجع صفر بوست')
    if raw.get('count') is not None:
        try:
            declared = int(raw['count'])
        except Exception:
            raise SyncReadError('count مش رقم: %r' % (raw.get('count'),))
        if declared != len(posts):
            raise SyncReadError('count بيقول %d والملف فيه %d بوست' % (declared, len(posts)))
    return posts


def load_posts(raw):
    posts = raw if isinstance(raw, list) else (raw.get('posts') or raw.get('data') or [])
    good = [p for p in posts if isinstance(p, dict) and (p.get('message') or p.get('created_time'))]
    dropped = len(posts) - len(good)
    good.sort(key=lambda p: p.get('created_time') or '', reverse=True)
    return good, dropped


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


def main(argv):
    args = [a for a in argv[1:] if not a.startswith('--')]
    check_only = '--check' in argv
    max_age = DEFAULT_MAX_AGE_HOURS
    for a in argv[1:]:
        if a.startswith('--max-age-hours='):
            max_age = float(a.split('=', 1)[1])
    if not args:
        raise SystemExit('usage: python3 tools/fb_ingest.py [--check] [--max-age-hours=N] <feed.json>')
    path = args[0]
    raw = json.load(open(path, encoding='utf-8'))

    try:
        raw_posts = validate_dump(raw, max_age)
    except SyncReadError as e:
        print('READ FAILED: %s' % e)
        print('القراءة من صفحة الحزب مش متحققة، فمفيش تقرير «مفيش تغيير» ومفيش كتابة.')
        return 2

    posts, dropped = load_posts(raw_posts)
    if not posts:
        print('READ FAILED: كل البوستات الراجعة اتفلترت (مفيش message ولا created_time)')
        return 2
    newest = posts[0].get('created_time') or ''
    print('OK: قراءة ناجحة من الصفحة %s، %d بوست، أحدث بوست %s' % (raw.get('page_id'), len(posts), newest))
    if dropped:
        print('ملاحظة: %d بوست اتفلتر (مفيش رسالة ولا تاريخ)' % dropped)
    if check_only:
        return 0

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
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
