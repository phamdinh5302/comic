import re
import unicodedata
from urllib.parse import parse_qs, urlsplit

import requests
from bs4 import BeautifulSoup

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
