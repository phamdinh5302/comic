import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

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

    def test_links_only(self):
        self.assertIn('1.webp → 2.PNG → 10.jpg', admin.save(self.data))
        c = json.loads(self.catalog.read_text())[0]['chapters'][0]
        self.assertEqual(c['drivePages'], ['examplefile2','examplefile1','examplefile0'])
        self.assertEqual(c['folder'], 'https://drive.google.com/drive/folders/example12345')
        self.assertNotIn('pages', c)
        self.assertFalse((self.root/'images').exists())

    def test_reject_foreign_host(self):
        with self.assertRaises(ValueError):
            drive.list_images('https://example.com/drive/folders/example12345')
