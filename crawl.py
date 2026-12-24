"""Incremental public HTML -> JSON. Never request images or execute upstream code."""
import hashlib, json, os, re, time, unicodedata
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.robotparser import RobotFileParser
import requests
from bs4 import BeautifulSoup

DOC = Path(__file__).resolve().parent / 'docs'
LIVE = DOC / 'direct'
DATA = LIVE / 'catalog'
INDEX = LIVE / 'feed.json'
QUEUE = DOC.parent / 'direct' / 'pending.json'
NET='https://nettruyenus.monster/'
BAO='https://www.baotangtruyen.vip/'
SOURCES=[(base,'.items h3 a[href]','.page-chapter img') for base in (NET,BAO)]
AGENT = 'KeTruyenCatalog/1.0 (+https://phamdinh5302.github.io/comic/)'

def read(p, default):
    return json.loads(p.read_text()) if p.exists() else default

def write(p, data):
    tmp = p.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n')
    tmp.replace(p)

def key(name):
    text = unicodedata.normalize('NFD', name.lower().replace('đ', 'd'))
    return ''.join(c for c in text if c.isalnum())

def clean(node):
    return ' '.join(node.stripped_strings) if node else ''

def image(base, value):
    url = urljoin(base, value.strip()) if value else ''
    parsed = urlsplit(url)
    if parsed.scheme == 'https' and parsed.hostname and not parsed.username and not re.search(r"""["'<>\\\s]""", url):
        return url
    return ''

def number(a):
    m=re.match(r'(?:chapter|chương|chap)\s*(\d+(?:[.-]\d+)?)',clean(a),re.I)
    return float(m[1].replace('-','.')) if m else None

def discover(html,base,selector):
    found={}
    for a in html.select(selector):
        url=urljoin(base,a['href']).split('?')[0]
        if not re.fullmatch(re.escape(base)+('truyen-tranh/' if base==BAO else '')+r'[a-z0-9-]+',url):continue
        item=a.find_parent(class_='item')
        found[url]=max([number(x) or 0 for x in item.select('.chapter a')] or [0]) if item else 0
    return found

def counters(text):
    result={}
    for field,label in [('importedViews',r'Lượt (?:xem|view)'),('importedLikes',r'Lượt (?:thích|like)'),('importedFollowers',r'Đã theo dõi bởi')]:
        match=re.search(label+r'\s*:?\s*(\d+(?:[,.]\d{3})*)(?![\d.,kKmM])',text,re.I)
        if match: result[field]=int(re.sub(r'\D','',match[1]))
    return result

def detail(s, url):
    title = clean(s.h1)
    cover = image(url,(s.select_one('.col-image img') or {}).get('src'))
    if not title or not key(title) or not cover:
        raise ValueError('missing title/cover')
    info = s.select_one('.list-info,.book-info') or next(iter(list(s.h1.parents)[4:]), s)
    text = clean(info)
    genres = list(dict.fromkeys(clean(a) for a in info.select('a[href*="/tim-truyen/"],a[href*="/the-loai/"]') if clean(a)))
    author = re.search(r'Tác giả\s*:?\s*(.+?)\s+(?:Tình trạng|Trạng thái|Lượt xem)', text, re.I)
    desc = clean(s.select_one('.detail-content .shortened,.detail-content,.comic-content,.book-description,.book-detail .content,.story-detail'))
    if not desc:
        desc = (s.select_one('meta[name="description"]') or {}).get('content','')
    desc = re.split(r'Nhấn Theo dõi|Đọc ngay tại',desc,flags=re.I)[0]
    if re.search(r'nettruyen|baotangtruyen',desc,re.I):
        desc = ''
    if author and re.search('nettruyen|baotangtruyen',author[1],re.I):
        author = None
    links = {}
    for a in s.select('.list-chapter a[href]'):
        link=urljoin(url,a['href']).split('?')[0]
        n=number(a)
        if n is not None and re.fullmatch(re.escape(url)+r'/[a-zA-Z0-9._-]+',link):
            links.setdefault(n,link)
    if not links:raise ValueError('no chapter links')
    return dict(name=title,cover=cover,author=author[1] if author else '',genre=' · '.join(genres),
                desc=desc[:1600],source=url,**counters(clean(s))), sorted(links.items())

def pages(s, url, selector):
    return list(dict.fromkeys(v for img in s.select(selector) if (v:=image(url,img.get('data-src') or img.get('src')))))

def compact(chapter):
    urls=chapter.get('pages')
    if not urls:return chapter
    match=re.fullmatch(r'(.+?)(\d{1,8})(\.\w+)',urls[0])
    if not match:return chapter
    prefix,start,suffix=match.groups()
    start=int(start)
    if any(url!=f'{prefix}{start+i}{suffix}' for i,url in enumerate(urls)):
        return chapter
    return dict(name=chapter['name'],source=chapter['source'],sequence=[prefix,start,suffix,len(urls)])

class Client:
    def __init__(self, base):
        self.base = base
        self.session = requests.Session()
        self.session.headers['User-Agent'] = AGENT
        self.rules = RobotFileParser()
        self.rules.parse(self.get(urljoin(base,'/robots.txt'),True).splitlines())
        self.delay = max(1.5,self.rules.crawl_delay(AGENT) or 0)
    def get(self, url, robots=False, xml=False):
        if urlsplit(url).netloc != urlsplit(self.base).netloc or not url.startswith('https://'):
            raise ValueError('unexpected host')
        if not robots:
            if not self.rules.can_fetch(AGENT,url):
                raise ValueError('robots exclusion')
            time.sleep(self.delay)
        with self.session.get(url,timeout=20,allow_redirects=False,stream=True) as r:
            if r.status_code!=200 or (not robots and ('xml' if xml else 'text/html') not in r.headers.get('Content-Type','')):
                raise ValueError('HTTP '+str(r.status_code))
            return r.content.decode('utf8',errors='replace')
    def html(self,url):
        return BeautifulSoup(self.get(url),'html.parser')

def genre_list(s):
    return list(dict.fromkeys(clean(a) for a in s.select('a[href*="/the-loai/"],a[href*="/tim-truyen/"]') if clean(a)))

def archive(client,home,pending,catalog,cursor):
    base=client.base
    if cursor.get('complete'):return
    for _ in range(int(os.getenv('LIST_BUDGET','4'))):
        n=cursor.get('page',1)
        page=home if n==1 else client.html(base+'?page='+str(n))
        items=discover(page,base,'.items h3 a[href]')
        if not items:raise ValueError('empty archive page')
        for url,latest in items.items():
            if url not in catalog:pending.setdefault(url,latest)
        cursor['page']=n+1
        if not page.select_one(f'a[href$="?page={n+1}"]'):
            cursor['complete']=True
            break

def due(url):
    match=re.search(r'[?&]expires=(\d+)',url)
    return bool(match and int(match[1])<time.time()+2*86400)

def refresh(client,catalog,deadline):
    # Renew public links separately from the chapter cursor. Keep old data on error.
    for book in sorted(catalog.values(),key=lambda x:x.get('renewed',0)):
        if not book['source'].startswith(NET):continue
        if time.monotonic()>=deadline:break
        if due(book['cover']):
            meta,_=detail(client.html(book['source']),book['source'])
            if not due(meta['cover']):book['cover']=meta['cover']
        path=DATA/(book['id']+'.json')
        chapters=read(path,[])
        dirty=False
        try:
            for ch in chapters:
                if time.monotonic()>=deadline:return
                if not any(due(url) for url in ch.get('pages',[])):continue
                urls=pages(client.html(ch['source']),ch['source'],'.page-chapter img')
                if len(urls)==len(ch['pages']) and not any(map(due,urls)):
                    ch['pages']=urls
                    dirty=True
        finally:
            if dirty:
                write(path,chapters)
                book['updated']=int(time.time())
                book['renewed']=book['updated']

def main():
    DATA.mkdir(exist_ok=True)
    manual = read(DOC/'books.json',[])
    feed = read(INDEX,[])
    queued = read(QUEUE,{})
    progress = QUEUE.with_name('discovery.json')
    cursors = read(progress,{})
    bulk=os.getenv('BACKFILL')=='1'
    state=cursors.setdefault('status',{}) if bulk else {}
    if bulk and state.get('done'):return
    known = {key(b['name']):b.get('source') for b in feed+manual}
    catalog = {b['source']:b for b in feed}
    aliases=read(QUEUE.with_name('legacy-ids.json'),{})
    ok = 0
    for base,selector,images in SOURCES:
        try:
            cursor=cursors.setdefault(base,{}) if bulk else {}
            if bulk and cursor.get('complete') and not queued.get(base) and base!=NET:continue
            if time.time()<cursor.get('resume',0):continue
            deadline=time.monotonic()+int(os.getenv('SOURCE_SECONDS','1200')) if bulk else float('inf')
            client = Client(base)
            if base==NET:
                refresh(client,catalog,min(deadline,time.monotonic()+300))
            home = client.html(base)
            fresh = discover(home,base,selector)
            gp=INDEX.parent/'genres.json'
            all_genres=read(gp,{})
            names=genre_list(home)
            if names:
                all_genres[urlsplit(base).hostname]=names
                write(gp,all_genres)
            if not fresh:
                raise ValueError('empty listing')
            pending = queued.setdefault(base,{})
            if not bulk:
                deferred=cursors.get(base,{}).get('deferred',{})
                for link in list(deferred)[:3]:pending.setdefault(link,deferred.pop(link))
            for url, latest in ([] if bulk else fresh.items()):
                old = catalog.get(url)
                if not old or latest>old['last']:
                    pending[url] = latest
            if bulk:
                try:
                    archive(client,home,pending,catalog,cursor)
                except ValueError as exc:
                    if str(exc).startswith(('HTTP 403','HTTP 429','HTTP 5')): raise
                    print('Archive skipped',base,exc)
                write(progress,cursors)
                write(QUEUE,queued)
                print(base,'queued',len(pending),flush=True)
            limit = int(os.getenv('CHAPTER_BUDGET','120'))
            details = int(os.getenv('DETAIL_BUDGET','24'))
            # Resume partial titles and periodically revisit titles missing from the front page.
            existing = [b for b in feed if urlsplit(b['source']).netloc==urlsplit(base).netloc]
            for b in [] if bulk else sorted(existing,key=lambda b:b.get('checked',0))[:3]:
                pending.setdefault(b['source'],b['last'])
            def priority(u):
                old = catalog.get(u)
                if bulk:return 0 if old and old['id'] in aliases.values() else 1
                if old and pending[u]>old['last']: return 0
                if old: return 1
                return 2
            order = sorted(pending,key=lambda u:(priority(u),pending[u] if os.getenv('SEED') else 0))
            # Alternate archive work and updates so a long series cannot starve new titles.
            changes=[u for u in order if u in catalog]
            unseen=[u for u in order if u not in catalog]
            # Mix new front-page releases with older discoveries.
            if bulk:fresh={}
            latest_new=[u for u in unseen if u in fresh]
            backlog=[u for u in unseen if u not in fresh]
            unseen=[]
            for i in range(max(len(latest_new),len(backlog))):
                if i<len(latest_new): unseen.append(latest_new[i])
                if i<len(backlog): unseen.append(backlog[i])
            order=[]
            for i in range(max(len(changes),len(unseen))):
                if i<len(changes):order.append(changes[i])
                if i<len(unseen):order.append(unseen[i])
            if bulk:
                order.sort(key=lambda u:0 if catalog.get(u,{}).get('id') in aliases.values() else 1)
                # FIFO rotates stalled titles, while partial series receive a share.
                failures=cursor.setdefault('retries',{})
            for url in order:
                if time.monotonic()>=deadline or limit<=0 or details<=0: break
                # Rotate a stalled URL behind other work for the next run.
                pending[url]=pending.pop(url)
                details-=1
                stalled=False
                try:
                    meta, links = detail(client.html(url),url)
                    name = key(meta['name'])
                    if name in known and known[name]!=url:
                        del pending[url]
                        continue
                    old = catalog.get(url)
                    uid = aliases.get(name) or 'web-'+hashlib.sha256(url.encode()).hexdigest()[:16]
                    path = DATA/(uid+'.json')
                    chapters = read(path,[])
                    if old and len(chapters)!=old['count']: raise ValueError('chapter file mismatch')
                    last = old['last'] if old else -1
                    before = len(chapters)
                    stop=None
                    for num,link in links:
                        if num<=last: continue
                        if time.monotonic()>=deadline or limit<=0 or len(chapters)-before>=int(os.getenv('PER_TITLE','25')): break
                        limit-=1
                        try:
                            chapter = client.html(link)
                        except (requests.RequestException,ValueError) as err:
                            stop=err
                            break
                        canonical = chapter.select_one('link[rel="canonical"]')
                        if canonical and canonical.get('href','').rstrip('/')!=link.rstrip('/'):
                            stalled=True
                            break
                        urls = pages(chapter,link,images)
                        if not urls:
                            stalled=True
                            print('No images',link)
                            break
                        chapters.append(dict(name=f'Chương {num:g}',pages=urls,source=link))
                        last = num
                    if chapters:
                        now = int(time.time())
                        if before<len(chapters): write(path,[compact(c) for c in chapters])
                        item = dict(meta,id=uid,count=len(chapters),last=last,checked=now,
                                    updated=now if before<len(chapters) else old['updated'])
                        known[name]=url
                        catalog[url]=item
                        print(meta['name'],len(chapters),len(links),flush=True)
                        if last>=links[-1][0]: del pending[url]
                        else: pending[url]=links[-1][0]
                    if stop:raise stop
                    if bulk and not stalled:failures.pop(url,None)
                except ValueError as e:
                    print(url,e)
                    if str(e).startswith(('HTTP 403','HTTP 429','HTTP 5')):
                        if bulk:cursor['resume']=int(time.time())+1800
                        break
                    stalled=True
                if bulk and stalled:
                    failures[url]=failures.get(url,0)+1
                    if failures[url]>=3:
                        cursor.setdefault('deferred',{})[url]=pending.pop(url)
                        failures.pop(url)
            ok+=1
        except (requests.RequestException,ValueError) as e:
            print(base,e)
            if bulk:cursor['resume']=int(time.time())+1800
        write(INDEX,sorted(catalog.values(),key=lambda b:-b['updated']))
        write(QUEUE,queued)
        if cursors:write(progress,cursors)
    if bulk:
        state['done']=all(cursors.get(base,{}).get('complete') and not queued.get(base) for base,*_ in SOURCES)
        write(progress,cursors)
        print('Archive',state,'titles',len(catalog),'chapters',sum(b['count'] for b in catalog.values()))
    elif not ok: raise SystemExit('No source available')

if __name__=='__main__':
    main()
