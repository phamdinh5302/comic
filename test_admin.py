import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import admin


class Library(unittest.TestCase):
    def test_crud(self):
        with tempfile.TemporaryDirectory() as root, patch.object(admin, 'DOCS', Path(root)/'docs'):
            admin.DOCS.mkdir()
            catalog = admin.DOCS/'books.json'
            catalog.write_text('[]')
            read = lambda: json.loads(catalog.read_text())
            data = dict(action='book', title='Test', book='', desc='', cover='', pages=[])
            admin.save(data)
            self.assertEqual(read()[0]['chapters'], [])
            data.update(book=read()[0]['id'], title='Updated')
            admin.save(data)
            self.assertEqual(read()[0]['name'], 'Updated')
            data.update(action='chapter', chapter='Chương 1', drive='https://drive.google.com/file/d/abcdefghijk/view')
            admin.save(data)
            data.update(index=0, chapter='Đổi tên', drive='')
            admin.save(data)
            self.assertEqual(read()[0]['chapters'][0]['drive'], 'abcdefghijk')
            data.update(drive='https://drive.google.com/file/d/abcdefghijkl/view')
            admin.save(data)
            self.assertEqual(read()[0]['chapters'][0]['drive'], 'abcdefghijkl')
            with self.assertRaises(ValueError):
                admin.save(dict(data, snapshot=[]))
            admin.save(dict(data, action='deleteChapter'))
            self.assertEqual(read()[0]['chapters'], [])
            admin.save(dict(data, index=None, action='deleteBook'))
            self.assertEqual(read(), [])
