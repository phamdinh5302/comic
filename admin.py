import base64, json, re, subprocess, threading, uuid, webbrowser
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qs

ROOT = Path(__file__).resolve().parent
DOCS = ROOT / 'docs'
HOST = '127.0.0.1:8765'
lock = threading.Lock()

def assets(books):
    paths = set()
    for b in books:
        paths.update([b.get('cover',''), b.get('banner','')])
        for c in b['chapters']:
            paths.update(c.get('pages', []))
    return {p for p in paths if re.fullmatch(r'images/[\w-]+\.(png|jpg|webp)', p)}

def save(data):
    catalog = DOCS / 'books.json'
    books = json.loads(catalog.read_text())
    if 'snapshot' in data and data['snapshot'] != books:
        raise ValueError('Dữ liệu đã thay đổi ở cửa sổ khác. Tải lại trước khi sửa.')
    before = assets(books)
    pending = {}
    names = []
    def image(encoded):
        raw = base64.b64decode(encoded, validate=True)
        ext = 'png' if raw.startswith(b'\x89PNG\r\n\x1a\n') else 'jpg' if raw.startswith(b'\xff\xd8\xff') else 'webp' if raw.startswith(b'RIFF') and raw[8:12]==b'WEBP' else None
        if not ext:
            raise ValueError('Chỉ nhận JPG, PNG, WebP.')
        path = 'images/'+uuid.uuid4().hex+'.'+ext
        pending[path] = raw
        return path

    action = data.get('action', 'chapter')
    book = next((b for b in books if b['id']==data['book']), None)
    if not book:
        if data['book'] or action not in ('book','chapter'):
            raise ValueError('Không tìm thấy truyện.')
        book = dict(id=uuid.uuid4().hex, chapters=[], cover='mountains.svg')
        books.insert(0, book)
    if action=='book' or not data['book']:
        if not data['title'].strip():
            raise ValueError('Thiếu tên truyện.')
        book.update(name=data['title'].strip(), desc=data['desc'], author=data.get('author',''), genre=data.get('genre',''))
        for field in ('cover','banner'):
            if data.get(field):
                book[field]=image(data[field])
    chapters = book['chapters']
    index = data.get('index')
    if index is not None and (type(index)!=int or not 0<=index<len(chapters)):
        raise ValueError('Không tìm thấy chương.')
    if action=='deleteBook':
        books.remove(book)
    elif action=='deleteChapter' and index is not None:
        chapters.pop(index)
    elif action=='chapter':
        name = data['chapter'].strip()
        if not name or any(c['name']==name for j,c in enumerate(chapters) if j!=index):
            raise ValueError('Tên chương trống hoặc đã tồn tại.')
        if data['drive'] and data['pages']:
            raise ValueError('Chọn ảnh hoặc một link Drive.')
        chapter = dict(name=name)
        if '/folders/' in urlsplit(data['drive']).path:
            from drive_folder import list_images
            files = list_images(data['drive'])
            by_name = {}
            for filename, fid in files:
                by_name.setdefault(filename, fid)
            names = list(by_name)
            u = urlsplit(data['drive'])
            key = parse_qs(u.query).get('resourcekey',[''])[0]
            folder = 'https://drive.google.com/drive/folders/'+u.path.rstrip('/').split('/')[-1]
            if key and re.fullmatch('[A-Za-z0-9_-]+',key):
                folder += '?resourcekey='+key
            chapter.update(folder=folder, drivePages=list(by_name.values()))
        elif data['drive']:
            u = urlsplit(data['drive'])
            params = parse_qs(u.query)
            match = re.fullmatch(r'/file/d/([\w-]+)(?:/.*)?', u.path)
            fid = match[1] if match else params.get('id',[''])[0] if u.path in ('/open','/uc') else ''
            key = params.get('resourcekey',[''])[0]
            if u.scheme!='https' or u.hostname!='drive.google.com' or not re.fullmatch('[a-zA-Z0-9_-]{10,}',fid) or not re.fullmatch('[a-zA-Z0-9_-]*',key):
                raise ValueError('Link Google Drive không hợp lệ.')
            chapter.update(drive=fid, query='?resourcekey='+key if key else '')
        elif data['pages']:
            chapter['pages'] = [image(x) for x in data['pages']]
        elif index is not None:
            chapter = dict(chapters[index], name=name)
        else:
            raise ValueError('Hãy chọn ảnh hoặc nhập link Drive.')
        if index is None:
            if not chapters and book['cover']=='mountains.svg' and chapter.get('pages'):
                book['cover']=chapter['pages'][0]
            chapters.append(chapter)
        else:
            chapters[index]=chapter
        books.remove(book)
        books.insert(0,book)
    elif action!='book':
        raise ValueError('Thao tác không hợp lệ.')
    for path,raw in pending.items():
        (DOCS/'images').mkdir(exist_ok=True)
        (DOCS/path).write_bytes(raw)
    tmp = catalog.with_suffix('.tmp')
    tmp.write_text(json.dumps(books,ensure_ascii=False,indent=2)+'\n')
    tmp.replace(catalog)
    for path in before-assets(books):
        source = DOCS / path
        if source.is_file():
            trash = DOCS.parent/'.trash'/DOCS.name
            trash.mkdir(parents=True, exist_ok=True)
            source.replace(trash/(uuid.uuid4().hex+'-'+source.name))
    if names:
        return f'Đã lưu {len(names)} liên kết ảnh Drive thành một chương.\n' + ' → '.join(names)
    return 'Đã lưu trên máy. Nhấn Xuất bản để cập nhật website.'

def publish():
    def git(*args):
        return subprocess.run(['git',*args],cwd=ROOT,check=True,timeout=180,capture_output=True)
    paths = ['docs/books.json']
    if (DOCS/'images').exists():
        paths.append('docs/images')
    git('add','--',*paths)
    if git('diff','--cached','--name-only','--',*paths).stdout:
        git('commit','-m','Cập nhật chương truyện','--',*paths)
    git('push','origin','main')
    return 'Đã đẩy lên GitHub. Chờ Pages cập nhật.'

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args):
        super().__init__(*args,directory=str(DOCS))
    def end_headers(self):
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Cache-Control','no-store')
        super().end_headers()
    def reply(self,text,status=200,mime='text/plain'):
        self.send_response(status)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.end_headers()
        self.wfile.write(text.encode())
    def do_GET(self):
        if self.headers.get('Host')!=HOST:
            return self.send_error(403)
        if self.path=='/admin':
            return self.reply((ROOT/'admin.html').read_text(),200,'text/html')
        super().do_GET()
    def do_POST(self):
        if self.headers.get('Host')!=HOST or self.headers.get('Origin')!='http://'+HOST or self.headers.get('Content-Type')!='application/json':
            return self.send_error(403)
        if self.path not in ('/save','/push'):
            return self.send_error(404)
        try:
            size=int(self.headers['Content-Length'])
            if not 0<size<=100000000:
                raise ValueError('Dữ liệu quá lớn.')
            data=json.loads(self.rfile.read(size))
            with lock:
                result=save(data) if self.path=='/save' else publish()
        except ValueError as e:
            return self.reply(str(e),400)
        except subprocess.SubprocessError:
            return self.reply('Lỗi Git. Kiểm tra kết nối, quyền SSH và nhánh main. Dữ liệu vẫn còn trên máy.',500)
        except Exception:
            return self.reply('Kiểm tra dữ liệu và quyền ghi, sau đó tải lại trang.',400)
        self.reply(result)

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',8765),Handler)
    webbrowser.open('http://'+HOST+'/admin')
    server.serve_forever()
