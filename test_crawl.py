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
