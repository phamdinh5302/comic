import unittest
from tempfile import TemporaryDirectory
from pathlib import Path
from unittest.mock import patch
import crawl as c

def soup(text):
    return c.BeautifulSoup(text,'html.parser')

class Catalog(unittest.TestCase):
    def test_extract(self):
        url='https://www.zettruyen6.com/truyen-tranh/a'
        s=soup(f'<meta property="og:image" content="/x.jpg"><h1>Tên</h1><a href="{url}/chuong-3">3</a><a href="{url}/chuong-1">1</a>')
        self.assertEqual([x for x,u in c.detail(s,url)[1]],[1,2,3])
        self.assertEqual(c.key('12 Nữ Thần!'),c.key('12-nu-than'))
        self.assertEqual(c.pages(soup('<img data-src="/2.jpg"><img src="javascript:bad"><img src="/2.jpg"><img src="/1.jpg">'),url,'img'),['https://www.zettruyen6.com/2.jpg','https://www.zettruyen6.com/1.jpg'])

    def test_incremental(self):
        base='https://example.org/'
        class Mock:
            def __init__(self,base): pass
            def html(self,u):
                if u==base: return soup('<a href="/a/chuong-2">A</a><a href="/b/chuong-2">B</a>')
                if '/chuong-' in u: return soup('<img src="/page.jpg">')
                return soup(f'<meta property="og:image" content="/cover.jpg"><h1>Truyện</h1><a href="{u}/chuong-1">1</a><a href="{u}/chuong-2">2</a>')
        with TemporaryDirectory() as folder:
            p=Path(folder)
            with patch.multiple(c,DOC=p,DATA=p/'data',INDEX=p/'feed.json',QUEUE=p/'pending.json',Client=Mock,SOURCES=[(base,'a','img')]),patch.dict(c.os.environ,CHAPTER_BUDGET='1'):
                for n in [1,2,2]:
                    c.main()
                    self.assertEqual([b['count'] for b in c.read(c.INDEX,[])],[n])

class ArchiveTests(unittest.TestCase):
    def test_sitemap_only_new_titles(self):
        class Source:
            base='https://www.zettruyen6.com/'
            def get(self,url,xml):
                if url.endswith('/sitemap.xml'):
                    return f'<loc>{self.base}sitemap-comic-1.xml</loc>'
                return ''.join(f'<loc>{self.base}truyen-tranh/{name}</loc>' for name in ['a','b','b'])
        queue,cursor={},{}
        c.archive(Source(),None,queue,{Source.base+'truyen-tranh/a':{}},cursor)
        self.assertEqual(queue,{Source.base+'truyen-tranh/b':0})
        self.assertIn('scanned',cursor)

    def test_qq_resumes(self):
        class Source:
            base='https://truyenqq.com.vn/'
            def html(self,url):
                self.last=url
                return soup('<h3><a href="/truyen-a">A</a></h3><div class="pagination"><a href="?page=2">2</a></div>')
        source=Source()
        home=soup('<a href="/the-loai/action">Action</a>')
        queue,cursor={},{}
        with patch.dict(c.os.environ,LIST_BUDGET='1'):
            for _ in range(2):c.archive(source,home,queue,{},cursor)
        self.assertEqual(source.last,source.base+'the-loai/action?page=2')
        self.assertEqual(queue,{source.base+'truyen-a':0})

    def test_metrics(self):
        self.assertEqual(c.counters('Lượt view: 2.634 Đã theo dõi bởi 7 người'),dict(importedViews=2634,importedFollowers=7))
        self.assertEqual(c.counters('Lượt xem 17,799,691 lượt thích: 99'),dict(importedViews=17799691,importedLikes=99))

    def test_backfill_to_daily(self):
        base='https://example.org/'
        class Mock:
            def __init__(self,base): self.base=base
            def html(self,u):
                if u==base: return soup('<a href="/a/chuong-1">A</a>')
                if '/chuong-' in u: return soup('<img src="/page.jpg">')
                return soup(f'<meta property="og:image" content="/cover.jpg"><h1>Truyện</h1><a href="{u}/chuong-1">1</a>')
        with TemporaryDirectory() as folder:
            p=Path(folder)
            with patch.multiple(c,DOC=p,DATA=p/'data',INDEX=p/'feed.json',QUEUE=p/'pending.json',Client=Mock,SOURCES=[(base,'a','img')]),patch.dict(c.os.environ,BACKFILL='1'):
                c.write(c.QUEUE,{base:{base+'a':0}})
                c.write(p/'discovery.json',{base:{'complete':True}})
                c.main()
                self.assertTrue(c.read(p/'discovery.json',{})['status']['done'])
                self.assertEqual(c.read(c.INDEX,[])[0]['count'],1)

    def test_exact_page_sequences(self):
        c1=dict(name='First',source='https://example.org',pages=['https://cdn.test/1.jpg','https://cdn.test/2.jpg'])
        self.assertEqual(c.compact(c1)['sequence'],['https://cdn.test/',1,'.jpg',2])
        c1['pages'].append('https://cdn.test/4.jpg')
        self.assertEqual(c.compact(c1),c1)
