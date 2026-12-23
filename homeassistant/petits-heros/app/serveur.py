"""Addon « Petits Héros ».

Port 3100 : lecture du jeu par la tablette et les téléphones, code de famille.
Port 3000 : la même chose, à l'adresse des versions 1.7.0 et plus anciennes.
Port 8099 : page du parent, ouverte seulement depuis Home Assistant (ingress).
"""
import json
import mimetypes
import os
import re
import shutil
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlsplit

from magasin import Refused, Store

INGRESS = os.environ.get("PP_INGRESS_IP", "172.30.32.2")  # adresse fixe de Home Assistant
MAX_JSON = 1024 * 1024
MAX_UPLOAD = 300 * 1024 * 1024
mimetypes.add_type("application/vnd.android.package-archive", ".apk")
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("application/wasm", ".wasm")

store = Store(os.environ.get("PP_DATA", "/data"), os.environ.get("PP_WWW", "/www"))


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    cors = False

    def log_message(self, fmt, *args):
        pass

    # ------------------------------------------------------------ réponses

    def reply(self, status, body=b"", mime="application/json", extra=()):
        self.send_response(status)
        self.common(mime, len(body), extra)
        if self.command != "HEAD":
            self.wfile.write(body)

    def common(self, mime, size, extra=()):
        if mime.startswith("text/") or mime == "application/json":
            mime += "; charset=utf-8"
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(size))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if self.cors:
            self.send_header("Access-Control-Allow-Origin", "*")
        for k, v in extra:
            self.send_header(k, v)
        self.end_headers()

    def json(self, value, status=200):
        self.reply(status, json.dumps(value, ensure_ascii=False).encode())

    def file(self, src, name, extra=()):
        mime = mimetypes.guess_type(name)[0] or "application/octet-stream"
        if isinstance(src, bytes):
            self.reply(200, src, mime, extra)
            return
        with open(src, "rb") as f:
            self.send_response(200)
            self.common(mime, os.fstat(f.fileno()).st_size, extra)
            if self.command != "HEAD":
                shutil.copyfileobj(f, self.wfile, 1 << 16)

    # ------------------------------------------------------------ demandes

    def chunks(self, limit):
        """Corps de la demande ; Home Assistant peut l'envoyer en morceaux."""
        total = 0
        if "chunked" in self.headers.get("Transfer-Encoding", "").lower():
            while n := int(self.rfile.readline().split(b";")[0], 16):
                total += n
                if total > limit:
                    self.too_big()
                while n:
                    part = self.rfile.read(min(n, 1 << 16))
                    if not part:
                        raise ConnectionError
                    n -= len(part)
                    yield part
                self.rfile.readline()
            while self.rfile.readline().strip():
                pass
        else:
            left = int(self.headers.get("Content-Length") or 0)
            if left > limit:
                self.too_big()
            while left:
                part = self.rfile.read(min(left, 1 << 16))
                if not part:
                    raise ConnectionError
                left -= len(part)
                yield part

    def too_big(self):
        self.close_connection = True
        raise Refused("Ce fichier est trop gros.")

    def body_json(self):
        try:
            v = json.loads(b"".join(self.chunks(MAX_JSON)) or b"{}")
        except ValueError as e:
            raise Refused("JSON illisible : " + str(e)) from e
        if not isinstance(v, dict):
            raise Refused("Un objet JSON est attendu.")
        return v

    def upload(self, use):
        """Range l'envoi dans un fichier provisoire, puis le donne à « use »."""
        tmp = store.tmp()
        try:
            with open(tmp, "wb") as f:
                for part in self.chunks(MAX_UPLOAD):
                    f.write(part)
            return use(tmp)
        finally:
            tmp.unlink(missing_ok=True)

    def handle_any(self):
        url = urlsplit(self.path)
        path, query = unquote(url.path), dict(parse_qsl(url.query))
        try:
            if not self.route(self.command, path, query):
                self.close_connection = True  # un corps non lu ne doit pas gêner la suite
                self.json({"error": "introuvable"}, 404)
        except Refused as e:
            self.close_connection = True
            self.json({"error": str(e)}, 400)
        except (ConnectionError, TimeoutError):
            self.close_connection = True

    do_GET = do_HEAD = do_POST = do_PUT = do_PATCH = do_DELETE = handle_any


class Public(Handler):
    cors = True

    def do_OPTIONS(self):
        self.reply(204, extra=[
            ("Access-Control-Allow-Methods", "GET, HEAD, POST, PATCH"),
            ("Access-Control-Allow-Headers", "Content-Type"),
            ("Access-Control-Allow-Private-Network", "true"),
            ("Access-Control-Max-Age", "600")])

    def route(self, method, path, query):
        if method in ("GET", "HEAD"):
            return self.read(path)
        if method == "POST" and path == "/api/family":
            self.body_json()
            self.json(store.family_new())
            return True
        if method == "PATCH" and (m := re.fullmatch(r"/api/family/([A-Z0-9]{4,8})", path.upper().replace("/API/FAMILY/", "/api/family/"))):
            f = store.family_update(m[1], self.body_json())
            self.json(f or {"error": "code inconnu"}, 200 if f else 404)
            return True
        if method == "POST" and path == "/api/tablette/fait":
            store.tablet_done(self.headers.get("X-PP-Id", ""), self.body_json().get("id"))
            self.json({"ok": True})
            return True
        return False

    def read(self, path):
        if path == "/index.html":
            path = "/"
        if path == "/api/ping":
            self.json({"ok": True, "service": "petits-heros"})
        elif path == "/api/version":
            self.json({"version": store.game()[1]})
        elif path == "/api/manifest":
            self.json(store.manifest())
        elif path == "/api/tablette":
            self.tablet()
        elif path == "/content.json":
            self.json(store.words())
        elif path == "/app/petits-heros.apk":
            a = store.app()
            if not a:
                return False
            self.file(a["path"], "petits-heros.apk",
                      [("Content-Disposition", 'attachment; filename="petits-heros.apk"')])
        elif m := re.fullmatch(r"/api/family/([A-Z0-9]{4,8})", path.upper().replace("/API/FAMILY/", "/api/family/")):
            f = store.family(m[1])
            self.json(f or {"error": "code inconnu"}, 200 if f else 404)
        else:
            rel = path.removeprefix("/contenu").lstrip("/") or "petits-heros.html"
            src = store.tree().get(rel)
            if src is None:
                return False
            self.file(src, rel)
        return True

    def tablet(self):
        h = lambda k: self.headers.get(k, "")[:80]
        tid, commands = h("X-PP-Id"), []
        if re.fullmatch(r"[0-9a-f]{8}", tid):
            commands = store.tablet_seen(tid, {
                "model": h("X-PP-Model"), "android": h("X-PP-Android"), "app": h("X-PP-App"),
                "content": h("X-PP-Content"), "lock": h("X-PP-Lock")})
        m, a = store.manifest(), store.app()
        self.json({"content": {"hash": m["hash"], "version": m["version"]},
                   "app": a and {k: a[k] for k in ("versionCode", "versionName", "sha256", "size")},
                   "commands": commands})


class Admin(Handler):
    def route(self, method, path, query):
        if INGRESS != "*" and self.client_address[0] != INGRESS:
            self.close_connection = True
            self.json({"error": "Ouvre cette page depuis Home Assistant."}, 403)
            return True
        path = "/" + path.lstrip("/")
        if method in ("GET", "HEAD"):
            return self.read(path)
        if not path.startswith("/api/"):
            return False
        return self.write(method, path[5:].split("/"), query)

    def read(self, path):
        if path == "/":
            self.file(Path(__file__).with_name("admin.html"), "admin.html")
        elif path == "/api/etat":
            _, version, source = store.game()
            a, m = store.app(), store.manifest()
            self.json({
                "jeu": {"version": version, "source": source},
                "app": a and {"version": a["versionName"], "taille": a["size"]},
                "hash": m["hash"], "jeux": store.games(), "images": store.images(),
                "contenu": store.words(), "tablettes": store.tablets()})
        elif path.startswith("/apercu/"):
            src = store.tree().get(path[8:])
            if src is None or not path.startswith("/apercu/images/"):
                return False
            self.file(src, path)
        else:
            return False
        return True

    def write(self, method, p, query):
        done = {"ok": True}
        match (method, *p):
            case ("PUT", "jeu"):
                done["version"] = self.upload(store.set_game)
            case ("DELETE", "jeu"):
                store.reset_game()
            case ("PUT", "app"):
                done["version"] = self.upload(store.set_app)
            case ("PUT", "jeux"):
                done["id"] = self.upload(lambda t: store.add_game(t, query.pop("fichier", ""), query))
            case ("PATCH", "jeux", name):
                store.edit_game(name, self.body_json())
            case ("DELETE", "jeux", name):
                store.delete_game(name)
            case ("PUT", "images", ("heros" | "fond" | "photos") as kind, name):
                done["path"] = self.upload(lambda t: store.set_image(kind, name, t))
            case ("DELETE", "images", ("heros" | "fond" | "photos") as kind, name):
                store.delete_image(kind, name)
            case ("PUT", "contenu"):
                store.set_words(self.body_json())
            case ("POST", "tablettes", tid):
                store.tablet_command(tid, self.body_json().get("type"))
            case ("DELETE", "tablettes", tid):
                store.tablet_forget(tid)
            case _:
                return False
        self.json(done)
        return True


def main():
    public = ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PP_PORT", 3100))), Public)
    admin = ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PP_ADMIN_PORT", 8099))), Admin)
    old = ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PP_OLD_PORT", 3000))), Public)
    for s in (admin, old):
        threading.Thread(target=s.serve_forever, daemon=True).start()
    a = store.app()
    print(f"Petits Héros : jeu v{store.game()[1]}, application {'v' + a['versionName'] if a else 'absente'}")
    public.serve_forever()


if __name__ == "__main__":
    main()
