import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image
import admin
import drive_folder as drive


class FolderTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        docs = patch.object(admin, 'DOCS', self.root)
        docs.start()
        self.addCleanup(docs.stop)
        self.catalog = self.root / 'books.json'
        self.catalog.write_text('[]')
        self.data = dict(book='', title='A', desc='', chapter='1', cover='', pages=[],
                         drive='https://drive.google.com/drive/u/0/folders/example12345?usp=sharing')
        req = patch.object(drive.requests, 'get')
        req.start().return_value.content = ''.join(
            f'<a href="https://drive.google.com/file/d/examplefile{i}/view">{name}</a>'
            for i, name in enumerate(['10.jpg', '2.PNG', '1.webp', 'notes.txt'])
        ).encode()
        self.addCleanup(req.stop)

    @patch.object(drive.gdown, 'download')
    def test_chapter(self, download):
        def write(id, output, **kwargs):
            Image.new('RGB', (int(id[-1])+1, 1)).save(output, 'PNG')
        download.side_effect = write
        self.assertIn('1.webp → 2.PNG → 10.jpg', admin.save(self.data))
        book = json.loads(self.catalog.read_text())[0]
        self.assertEqual(len(book['chapters']), 1)
        pages = book['chapters'][0]['pages']
        self.assertEqual(book['cover'], pages[0])
        for path, width in zip(pages, [3, 2, 1], strict=True):
            with Image.open(self.root / path) as img:
                self.assertEqual(img.width, width)

    @patch.object(drive.gdown, 'download')
    def test_bad_image(self, download):
        with self.assertRaisesRegex(ValueError, '1.webp'):
            admin.save(self.data)
        self.assertEqual(self.catalog.read_text(), '[]')
        self.assertFalse((self.root/'images').exists())

    def test_limits(self):
        with self.assertRaises(drive.TooLarge):
            drive.Buffer(2).write(b'123')
        with self.assertRaises(ValueError):
            drive.list_images('https://example.com/drive/folders/example12345')
