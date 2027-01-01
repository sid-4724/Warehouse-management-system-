"""Local HTTP boundary checks using an ephemeral loopback port."""
from http.server import ThreadingHTTPServer
from http.client import HTTPConnection
from threading import Thread
import unittest

from scripts.serve import Handler


class LocalServerTest(unittest.TestCase):
    def test_headers_host_and_path(self):
        server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            connection = HTTPConnection('127.0.0.1', server.server_port, timeout=5)
            connection.request('GET', '/', headers={'Host': '127.0.0.1:3000'})
            with connection.getresponse() as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(response.getheader('Server'), 'WarehouseMS')
                self.assertNotIn('unsafe-inline', response.getheader('Content-Security-Policy'))
                self.assertEqual(response.getheader('X-Content-Type-Options'), 'nosniff')
                response.read()
            connection.close()
            for path, host, expected in [('/', 'wrong.test', 403), ('/%2e%2e/package.json', '127.0.0.1:3000', 404)]:
                connection = HTTPConnection('127.0.0.1', server.server_port, timeout=5)
                connection.request('GET', path, headers={'Host': host})
                with connection.getresponse() as response:
                    self.assertEqual(response.status, expected)
                    response.read()
                connection.close()
        finally:
            server.shutdown()
            server.server_close()
            thread.join()


if __name__ == '__main__':
    unittest.main()
