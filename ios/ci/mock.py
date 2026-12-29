"""앱 시험용 가짜 검색 서버. python3 mock.py 인증서.pem 열쇠.pem"""
import json, ssl, sys, zlib, struct
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def png():
    row = b'\0' + bytes((178, 38, 46)) * 100
    part = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + part(b'IHDR', struct.pack('>IIBBBBB', 100, 150, 8, 2, 0, 0, 0)) + part(b'IDAT', zlib.compress(row * 150)) + part(b'IEND', b'')


BOOK = dict(id='1387488', title='Test Book', author='Tester', publisher='Mock', year='2020', pages=300, tall=210, price=0, genre='')
FILM = dict(id='20183782', title='Test Film', author='Director', maker='Studio', year='2019', open='2019-05-30', pages=120, genre='Drama')


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        cover = self.path.startswith('/api/cover')
        body = png() if cover else json.dumps({'items': [FILM if '/api/films' in self.path else BOOK] if 'q=Test' in self.path or 'id=' in self.path else []}).encode()
        self.send_response(404 if 'part=side' in self.path else 200)
        self.send_header('Content-Type', 'image/png' if cover else 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


server = ThreadingHTTPServer(('localhost', 8443), Handler)
context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
context.load_cert_chain(sys.argv[1], sys.argv[2])
server.socket = context.wrap_socket(server.socket, server_side=True)
server.serve_forever()
