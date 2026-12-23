import base64
import io
import re
import unicodedata
from urllib.parse import parse_qs, urlsplit

import gdown
import requests
from bs4 import BeautifulSoup
from PIL import Image

LIMIT = 70_000_000
ACCESS = 'Không đọc được thư mục. Kiểm tra quyền xem và tải cho bất kỳ ai có liên kết, rồi thử lại.'


def order(item):
    name, fid = item
    normalized = unicodedata.normalize('NFC', name).casefold()
    parts = tuple(int(x) if x.isdecimal() else x for x in re.split(r'(\d+)', normalized))
    return parts, name, fid


def list_images(link):
    url = urlsplit(link)
    match = re.fullmatch(r'/drive/(?:u/\d+/)?folders/([A-Za-z0-9_-]{10,})/?', url.path)
    if url.scheme != 'https' or url.hostname != 'drive.google.com' or not match:
        raise ValueError('Link thư mục Google Drive không hợp lệ.')
    params = {'id': match[1]}
    key = parse_qs(url.query).get('resourcekey', [''])[0]
    if key and re.fullmatch('[A-Za-z0-9_-]+', key):
        params['resourcekey'] = key
    try:
        response = requests.get('https://drive.google.com/embeddedfolderview',
                                params=params, timeout=(10, 30))
        response.raise_for_status()
    except requests.RequestException as exc:
        raise ValueError(ACCESS) from exc
    soup = BeautifulSoup(response.content, 'html.parser', from_encoding='utf-8')
    images = {}
    for a in soup.select('a[href]'):
        file = re.match(r'https://drive\.google\.com/file/d/([A-Za-z0-9_-]{10,})/', a['href'])
        name = a.get_text(strip=True)
        if file and re.search(r'\.(jpe?g|png|webp)$', name, re.I):
            images[file[1]] = name
    if not images:
        raise ValueError('Không thấy ảnh JPG, PNG, WebP trực tiếp trong thư mục. ' + ACCESS)
    return sorted(((name, fid) for fid, name in images.items()), key=order)


class TooLarge(Exception):
    pass


class Buffer(io.BytesIO):
    def __init__(self, remaining):
        super().__init__()
        self.remaining = remaining

    def write(self, chunk):
        if self.tell() + len(chunk) > self.remaining:
            raise TooLarge
        return super().write(chunk)


def import_images(link, cover):
    remaining = LIMIT - len(base64.b64decode(cover, validate=True))
    pages, names = [], []
    for name, fid in list_images(link):
        with Buffer(remaining) as stream:
            try:
                gdown.download(id=fid, output=stream, quiet=True, use_cookies=False,
                               timeout=(10, 45))
                stream.seek(0)
                with Image.open(stream, formats=['JPEG', 'PNG', 'WEBP']) as img:
                    img.verify()
                raw = stream.getvalue()
            except TooLarge as exc:
                raise ValueError('Tổng ảnh vượt 70 MB. Hãy chia nhỏ chương hoặc dùng PDF Drive.') from exc
            except Exception as exc:
                raise ValueError(f'Không tải hoặc đọc được {name}. Chưa lưu chương. Kiểm tra quyền tải ảnh.') from exc
        remaining -= len(raw)
        pages.append(base64.b64encode(raw).decode())
        names.append(name)
    return pages, names
