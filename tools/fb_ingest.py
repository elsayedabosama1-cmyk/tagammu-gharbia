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
# صفحة حزب التجمع بالغربية. أي ملف بيقول page_id تاني بيترفض، عشان ملف صفحة
# غلط مايتحولش لـ«مفيش تغيير» على صفحتنا.
EXPECTED_PAGE_ID = '1171295809393770'
CLOCK_SKEW = datetime.timedelta(minutes=5)


class SyncReadError(Exception):
    """القراءة من الصفحة فشلت أو مش مثبتة، فمينفعش نعتبر الحالة «مفيش تغيير»."""


def normalize_ts(ts):
    """Graph بيبعت +0000 من غير نقطتين، وfromisoformat قبل 3.11 بيرفضها."""
    ts = ts.strip().replace('Z', '+00:00')
    return re.sub(r'([+-]\d{2})(\d{2})$', r'\1:\2', ts)


def parse_when(ts, label='retrieved_at/fetched_at'):
    if not ts or not isinstance(ts, str):
        raise SyncReadError('مفيش %s في الملف، فمش مثبت إن القراءة حصلت دلوقتي' % label)
    try:
        when = datetime.datetime.fromisoformat(normalize_ts(ts))
    except Exception:
        raise SyncReadError('تاريخ القراءة مش مفهوم: %r' % (ts,))
    if when.tzinfo is None:
        when = when.replace(tzinfo=datetime.timezone.utc)
    return when


def check_post(post, now, expected_page_id):
    if not isinstance(post, dict):
        raise SyncReadError('بوست مش كائن: %r' % (post,))
    pid = post.get('id')
    if not isinstance(pid, str) or not pid.strip():
        raise SyncReadError('بوست بدون id ثابت')
    if expected_page_id and expected_page_id not in pid:
        raise SyncReadError('البوست %s مش تابع للصفحة %s' % (pid, expected_page_id))
    created = post.get('created_time')
    if not isinstance(created, str) or not created.strip():
        raise SyncReadError('البوست %s بدون created_time' % pid)
    try:
        when = datetime.datetime.fromisoformat(normalize_ts(created))
    except Exception:
        raise SyncReadError('تاريخ بوست مش مفهوم في %s: %r' % (pid, created))
    if when.tzinfo is None:
        when = when.replace(tzinfo=datetime.timezone.utc)
    if when - now > CLOCK_SKEW:
        raise SyncReadError('البوست %s بتاريخ في المستقبل: %s' % (pid, created))
    if post.get('message') is not None and not isinstance(post.get('message'), str):
        raise SyncReadError('نص البوست %s مش نص' % pid)
    link = post.get('permalink_url')
    if link:
        if not isinstance(link, str) or not link.startswith('https://'):
            raise SyncReadError('رابط البوست %s مش https' % pid)
        host = link.split('/')[2].lower() if link.count('/') >= 2 else ''
        if not (host == 'facebook.com' or host.endswith('.facebook.com')):
            raise SyncReadError('رابط البوست %s من دومين غير فيسبوك: %s' % (pid, host))


def validate_dump(raw, max_age_hours=DEFAULT_MAX_AGE_HOURS, now=None, expected_page_id=EXPECTED_PAGE_ID):
    """يتأكد إن الملف دليل على قراءة ناجحة حديثة من الصفحة الصح، ويرجّع البوستات."""
    if not isinstance(raw, dict):
        raise SyncReadError('الملف قائمة بوستات من غير أي بيانات عن القراءة (page_id/retrieved_at/count/http_status)')
    page_id = raw.get('page_id')
    if not page_id:
        raise SyncReadError('مفيش page_id في الملف')
    if expected_page_id and str(page_id) != str(expected_page_id):
        raise SyncReadError('الملف من صفحة %s والمتوقع %s' % (page_id, expected_page_id))
    status = raw.get('http_status')
    if status is None:
        raise SyncReadError('مفيش http_status في الملف، فمش مثبت إن Graph رد بنجاح')
    if str(status) != '200':
        raise SyncReadError('Graph رجع http_status %s' % (status,))
    when = parse_when(raw.get('retrieved_at') or raw.get('fetched_at'))
    now = now or datetime.datetime.now(datetime.timezone.utc)
    if when - now > CLOCK_SKEW:
        raise SyncReadError('تاريخ القراءة في المستقبل: %s' % (when.isoformat(),))
    age_hours = (now - when).total_seconds() / 3600.0
    if age_hours > max_age_hours:
        raise SyncReadError('القراءة قديمة: اتعملت قبل %.1f ساعة (الحد %s ساعة)' % (age_hours, max_age_hours))
    if 'count' not in raw:
        raise SyncReadError('مفيش count في الملف، فمش مثبت إن الملف كامل')
    declared = raw.get('count')
    if isinstance(declared, bool) or not isinstance(declared, int):
        raise SyncReadError('count لازم يكون رقم صحيح: %r' % (declared,))
    posts = raw.get('posts')
    if posts is None:
        posts = raw.get('data')
    if not isinstance(posts, list) or not posts:
        raise SyncReadError('Graph رجع صفر بوست')
    if declared != len(posts):
        raise SyncReadError('count بيقول %d والملف فيه %d بوست' % (declared, len(posts)))
    seen = set()
    for post in posts:
        check_post(post, now, expected_page_id)
        if post['id'] in seen:
            raise SyncReadError('البوست %s مكرر في الملف' % post['id'])
        seen.add(post['id'])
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
    if dropped:
        print('READ FAILED: %d بوست في الملف ناقص بيانات (message/created_time) — الملف مش سليم' % dropped)
        return 2
    newest = posts[0].get('created_time') or ''
    print('OK: قراءة ناجحة من الصفحة %s، %d بوست، أحدث بوست %s' % (raw.get('page_id'), len(posts), newest))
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
