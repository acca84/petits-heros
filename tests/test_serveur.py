"""Essais de l'addon : python3 tests/test_serveur.py"""
import io
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "homeassistant/petits-heros"
PUB, ADM, OLD = 13100, 18099, 13000
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 40
TAB = {"X-PP-Id": "0123abcd", "X-PP-Model": "Test", "X-PP-Lock": "full"}


def call(method, path, body=None, port=PUB, headers=None):
    if isinstance(body, dict):
        body = json.dumps(body).encode()
    r = urllib.request.Request(f"http://127.0.0.1:{port}{path}", body, headers or {}, method=method)
    try:
        with urllib.request.urlopen(r, timeout=10) as f:
            data, status = f.read(), f.status
    except urllib.error.HTTPError as e:
        data, status = e.read(), e.code
    try:
        return status, json.loads(data)
    except ValueError:
        return status, data


def zipped(files):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        for k, v in files.items():
            z.writestr(k, v)
    return b.getvalue()


class Addon(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dir = tempfile.TemporaryDirectory()
        # données laissées par la version 1.7.0
        (Path(cls.dir.name) / "families.json").write_text(json.dumps(
            {"OLD234": {"settings": {"on": True, "daily": 45}, "settingsAt": 7, "usage": None, "usageAt": 0}}))
        cls.p = cls.run_server("*")

    @classmethod
    def run_server(cls, ingress):
        env = {**os.environ, "PP_DATA": cls.dir.name, "PP_WWW": str(ROOT / "www"), "PP_INGRESS_IP": ingress,
               "PP_PORT": str(PUB), "PP_ADMIN_PORT": str(ADM), "PP_OLD_PORT": str(OLD), "PYTHONDONTWRITEBYTECODE": "1"}
        p = subprocess.Popen([sys.executable, str(ROOT / "app/serveur.py")], env=env)
        for _ in range(50):
            try:
                call("GET", "/api/ping")
                break
            except OSError:
                time.sleep(0.1)
        return p

    @classmethod
    def tearDownClass(cls):
        cls.p.terminate()
        cls.p.wait()
        cls.dir.cleanup()

    def adm(self, *a, **k):
        return call(*a, port=ADM, **k)

    def files(self):
        return {f["path"]: f for f in call("GET", "/api/manifest")[1]["files"]}

    def test_game_is_served(self):
        self.assertEqual(call("GET", "/api/version")[1], {"version": "1.8.0"})
        self.assertIn(b"gameCards", call("GET", "/")[1])
        self.assertIn(b"gameCards", call("GET", "/contenu/petits-heros.html")[1])
        self.assertEqual(call("GET", "/../../etc/passwd")[0], 404)
        self.assertEqual(call("GET", "/%2e%2e/%2e%2e/etc/passwd")[0], 404)

    def test_family(self):
        code = call("POST", "/api/family", {})[1]["code"]
        u = {"day": "2026-12-23", "daySec": 60, "bonusDay": 90, "week": "2026-12-21", "sec": 60, "bonusWeek": 90}
        call("PATCH", f"/api/family/{code}", {"settings": {"on": True}, "settingsAt": 50, "usage": u, "usageAt": 1})
        call("PATCH", f"/api/family/{code}", {"settings": {"on": False}, "settingsAt": 40, "usage": {**u, "bonusDay": 30}})
        f = call("GET", f"/api/family/{code}")[1]
        self.assertTrue(f["settings"]["on"])
        self.assertEqual(f["usage"]["bonusDay"], 90)
        self.assertEqual(call("GET", "/api/family/ZZZZZ9")[0], 404)

    def test_old_family_and_port(self):
        for code in ("OLD234", "old234"):
            s, f = call("GET", "/api/family/" + code, port=OLD)
            self.assertEqual((s, f["settings"]["daily"], f["settingsAt"]), (200, 45, 7))
        s, f = call("PATCH", "/api/family/OLD234", {"settings": {"daily": 50}, "settingsAt": 9}, port=OLD)
        self.assertEqual((s, f["settings"]["daily"]), (200, 50))
        self.assertIn(b"GAME_VERSION", call("GET", "/index.html", port=OLD)[1])

    def test_games(self):
        before = call("GET", "/api/manifest")[1]["hash"]
        z = zipped({"mon-jeu/index.html": "<p>x", "mon-jeu/son.mp3": "s", "mon-jeu/jeu.json": '{"titre":"Été à la mer","type":"educatif"}'})
        s, r = self.adm("PUT", "/api/jeux?fichier=a.zip", z)
        self.assertEqual((s, r["id"]), (200, "ete-a-la-mer"))
        self.assertIn("jeux/ete-a-la-mer/son.mp3", self.files())
        extras = call("GET", "/extras.json")[1]
        self.assertEqual(extras["jeux"][0]["type"], "educatif")
        self.assertNotEqual(before, call("GET", "/api/manifest")[1]["hash"])
        self.adm("PATCH", "/api/jeux/ete-a-la-mer", {"actif": False})
        self.assertNotIn("jeux/ete-a-la-mer/index.html", self.files())
        self.assertEqual(self.adm("DELETE", "/api/jeux/ete-a-la-mer")[0], 200)
        self.assertEqual(before, call("GET", "/api/manifest")[1]["hash"])

    def test_bad_games(self):
        self.assertEqual(self.adm("PUT", "/api/jeux?fichier=a.zip", zipped({"../x": "1", "index.html": "x"}))[0], 400)
        self.assertEqual(self.adm("PUT", "/api/jeux?fichier=a.zip", zipped({"a.txt": "1"}))[0], 400)
        self.assertEqual(self.adm("PUT", "/api/jeux?fichier=a.zip", b"non")[0], 400)
        self.assertEqual(self.adm("PUT", "/api/jeux?fichier=a.exe", b"non")[0], 400)
        self.assertEqual(self.adm("DELETE", "/api/jeux/..")[0], 400)
        self.assertEqual(self.adm("PUT", "/api/jeu", b"<html></html>")[0], 400)
        self.assertEqual(self.adm("PUT", "/api/app", b"non")[0], 400)

    def test_images(self):
        self.assertEqual(self.adm("PUT", "/api/images/heros/lettres", PNG)[0], 200)
        self.assertEqual(self.adm("PUT", "/api/images/heros/lettres", b"\xff\xd8\xff" + b"0" * 9)[0], 200)
        self.assertEqual(call("GET", "/extras.json")[1]["heros"], {"lettres": "images/heros/lettres.jpg"})
        self.assertEqual(self.adm("PUT", "/api/images/photos/Ma%20photo.png", PNG)[1]["path"], "images/photos/ma-photo.png")
        self.assertEqual(self.adm("PUT", "/api/images/heros/..%2Fx", PNG)[0], 404)
        self.assertEqual(self.adm("PUT", "/api/images/heros/a", b"<svg onload=x>")[0], 400)
        self.adm("DELETE", "/api/images/heros/lettres")
        self.adm("DELETE", "/api/images/photos/ma-photo.png")
        self.assertEqual(len(self.files()), 2)

    def test_chunked_upload(self):
        body = iter([PNG[:10], PNG[10:]])
        self.assertEqual(self.adm("PUT", "/api/images/fond/fond", body, headers={"Transfer-Encoding": "chunked"})[0], 200)
        self.assertEqual(call("GET", "/images/fond.png")[1], PNG)
        self.adm("DELETE", "/api/images/fond/fond")

    def test_tablet_commands_run_once(self):
        call("GET", "/api/tablette", headers=TAB)
        self.adm("POST", "/api/tablettes/0123abcd", {"type": "resetPin"})
        c = call("GET", "/api/tablette", headers=TAB)[1]["commands"]
        self.assertEqual(c[0]["type"], "resetPin")
        call("POST", "/api/tablette/fait", {"id": c[0]["id"]}, headers=TAB)
        self.assertEqual(call("GET", "/api/tablette", headers=TAB)[1]["commands"], [])
        self.assertEqual(self.adm("POST", "/api/tablettes/0123abcd", {"type": "rm"})[0], 400)

    def test_words(self):
        self.assertEqual(self.adm("PUT", "/api/contenu", {"mots": []})[0], 200)
        self.assertEqual(call("GET", "/content.json")[1], {"mots": []})
        self.assertEqual(self.adm("PUT", "/api/contenu", {"mots": 3})[0], 400)
        self.adm("PUT", "/api/contenu", {})

    def test_z_admin_only_from_home_assistant(self):
        type(self).p.terminate()
        type(self).p.wait()
        type(self).p = self.run_server("172.30.32.2")
        self.assertEqual(self.adm("GET", "/api/etat")[0], 403)
        self.assertEqual(call("PUT", "/api/jeux", b"x")[0], 404)


if __name__ == "__main__":
    unittest.main()
