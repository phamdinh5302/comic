import base64, json, re, subprocess, threading, uuid, webbrowser
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qs

ROOT = Path(__file__).resolve().parent
DOCS = ROOT / 'docs'
HOST = '127.0.0.1:8765'
lock = threading.Lock()

def save(data):
    catalog = DOCS / 'books.json'
    books = json.loads(catalog.read_text())
    if not data['chapter'] or bool(data['drive']) == bool(data['pages']):
        raise ValueError('Nhập tên chương và chọn ảnh hoặc một link Drive.')
    chapter = dict(name=data['chapter'])
    names = []
    if '/folders/' in urlsplit(data['drive']).path:
        from drive_folder import import_images
        data['pages'], names = import_images(data['drive'], data['cover'])
    elif data['drive']:
        u = urlsplit(data['drive'])
        params = parse_qs(u.query)
        match = re.fullmatch(r'/file/d/([\w-]+)(?:/.*)?', u.path)
        fid = match[1] if match else params.get('id',[''])[0] if u.path in ('/open','/uc') else ''
        key = params.get('resourcekey',[''])[0]
        if u.scheme!='https' or u.hostname!='drive.google.com' or not re.fullmatch('[a-zA-Z0-9_-]{10,}',fid) or not re.fullmatch('[a-zA-Z0-9_-]*',key):
            raise ValueError('Cần link chia sẻ một tệp Drive. Hoặc dán link thư mục dạng /drive/folders/…')
        chapter.update(drive=fid, query='?resourcekey='+key if key else '')
    if data['book']:
        book = next(b for b in books if b['id']==data['book'])
        if any(c['name']==data['chapter'] for c in book['chapters']):
            raise ValueError('Tên chương đã tồn tại.')
        books.remove(book)
    else:
        if not data['title']:
            raise ValueError('Thiếu tên truyện.')
        book = dict(id=uuid.uuid4().hex,name=data['title'],desc=data['desc'],chapters=[])
    pending = {}
    def image(encoded):
        raw = base64.b64decode(encoded,validate=True)
        ext = 'png' if raw.startswith(b'\x89PNG\r\n\x1a\n') else 'jpg' if raw.startswith(b'\xff\xd8\xff') else 'webp' if raw.startswith(b'RIFF') and raw[8:12]==b'WEBP' else None
        if not ext:
            raise ValueError('Chỉ nhận JPG, PNG, WebP.')
        path = 'images/'+uuid.uuid4().hex+'.'+ext
        pending[path] = raw
        return path
    pages = [image(x) for x in data['pages']]
    if pages:
        chapter['pages'] = pages
    if not data['book']:
        book['cover'] = image(data['cover']) if data['cover'] else (pages or ['night.svg'])[0]
    book['chapters'].append(chapter)
    books.insert(0,book)
    for path,raw in pending.items():
        (DOCS/'images').mkdir(exist_ok=True)
        (DOCS/path).write_bytes(raw)
    tmp = catalog.with_suffix('.tmp')
    tmp.write_text(json.dumps(books,ensure_ascii=False,indent=2))
    tmp.replace(catalog)
    if names:
        return f'Đã lưu {len(names)} ảnh thành một chương. Kiểm tra thứ tự trước khi đẩy lên GitHub.\n' + ' → '.join(names)
    return 'Đã lưu. Xem thư viện trước khi đẩy lên GitHub.'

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
