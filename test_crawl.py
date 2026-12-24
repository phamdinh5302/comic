import unittest
from tempfile import TemporaryDirectory
from pathlib import Path
from unittest.mock import patch
import crawl as c

def soup(text):
    return c.BeautifulSoup(text,'html.parser')

class Catalog(unittest.TestCase):
    def test_extract(self):
        for url in (c.NET+'hello',c.BAO+'truyen-tranh/hello'):
            s=soup(f'<h1>Tên</h1><div class="col-image"><img src="/cover.jpg"></div><div class="list-chapter"><a href="{url}/1234">Chapter 2.1</a><a href="{url}/chapter-1">Chapter 1</a><a href="https://other.test">Chapter 3</a></div>')
            self.assertEqual([n for n,u in c.detail(s,url)[1]],[1,2.1])
        self.assertEqual(c.key('12 Nữ Thần!'),c.key('12-nu-than'))
        self.assertTrue(c.due('https://example.org/a?expires=12345'))
        self.assertFalse(c.due('https://example.org/a'))
        self.assertEqual(c.pages(soup('<img data-src="/2.jpg"><img src="javascript:bad"><img src="/2.jpg"><img src="/1.jpg">'),'https://example.org','img'),['https://example.org/2.jpg','https://example.org/1.jpg'])

    def test_archive(self):
        class Mock:
            base=c.BAO
            def html(self,url):
                self.last=url
                return soup('<div class="items"><h3><a href="/truyen-tranh/b">B</a></h3></div>')
        client=Mock()
        home=soup('<div class="items"><h3><a href="/truyen-tranh/a">A</a></h3></div><a href="?page=2">2</a>')
        queue,cursor={},{}
        with patch.dict(c.os.environ,LIST_BUDGET='2'):
            c.archive(client,home,queue,{},cursor)
        self.assertEqual(len(queue),2)
        self.assertTrue(cursor['complete'])
        self.assertEqual(client.last,c.BAO+'?page=2')

    def test_metrics(self):
        self.assertEqual(c.counters('Lượt view: 2.634 Đã theo dõi bởi 7 người'),dict(importedViews=2634,importedFollowers=7))
        self.assertEqual(c.counters('Lượt xem 17,799,691 lượt thích: 99'),dict(importedViews=17799691,importedLikes=99))

    def test_backfill_to_daily(self):
        base='https://example.org/'
        class Mock:
            def __init__(self,base): self.base=base
            def html(self,u):
                if u==base: return soup('<a href="/a">A</a>')
                if '/chuong-' in u: return soup('<img src="/page.jpg">')
                return soup(f'<div class="col-image"><img src="/cover.jpg"></div><h1>Truyện</h1><div class="list-chapter"><a href="{u}/chuong-1">Chapter 1</a></div>')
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
