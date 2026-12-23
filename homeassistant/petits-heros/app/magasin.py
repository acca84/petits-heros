"""Fichiers et données de l'addon : jeu, jeux ajoutés, images, tablettes, familles."""
import hashlib
import json
import os
import re
import secrets
import shutil
import tempfile
import threading
import time
import unicodedata
import zipfile
from pathlib import Path

import apk

PACKAGE = "fr.petitsheros.kiosk"
MAX_UNZIPPED = 300 * 1024 * 1024
MAX_FILES = 3000
COMMANDS = ("lock", "unlock", "resetPin")
CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # sans I, O, 0 ni 1
HERO_ID = re.compile(r"[a-z0-9-]{1,40}")


class Refused(Exception):
    """Demande refusée, avec un message pour le parent."""


def version_key(v):
    return tuple(int(x) if x.isdigit() else 0 for x in (str(v).split(".") + ["0", "0"])[:3])


def slug(text):
    t = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:40] or "jeu"


def image_ext(path):
    with open(path, "rb") as f:
        head = f.read(12)
    if head.startswith(b"\x89PNG"):
        return "png"
    if head.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if head.startswith(b"GIF8"):
        return "gif"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    raise Refused("Image non reconnue. Utilise un fichier PNG, JPG, WEBP ou GIF.")


def game_version(path):
    """Version du jeu, ou refus si ce n'est pas la page complète."""
    html = Path(path).read_text("utf-8", "replace")
    m = re.search(r"GAME_VERSION = '([0-9.]+)'", html)
    if not m or 'id="gameCards"' not in html or "</html>" not in html:
        raise Refused("Ce fichier n'est pas le jeu « petits-heros.html » complet.")
    return m.group(1)


class Store:
    def __init__(self, data, www):
        self.data, self.www = Path(data), Path(www)
        self.lock = threading.RLock()
        self._sha = {}
        for d in ("jeux", "images/heros", "images/photos", "jeu", "app", "tmp"):
            (self.data / d).mkdir(parents=True, exist_ok=True)
        for f in (self.data / "tmp").iterdir():  # restes d'un envoi interrompu
            shutil.rmtree(f) if f.is_dir() else f.unlink()
        self._import_old_families()

    def _import_old_families(self):
        """Les versions 1.7.0 et plus anciennes rangeaient les familles dans families.json."""
        if (self.data / "familles.json").exists():
            return
        try:
            old = self._load("families.json", {})
        except ValueError:
            return
        empty = {"settings": None, "settingsAt": 0, "usage": None, "usageAt": 0}
        if isinstance(old, dict) and old:
            self._save("familles.json", {c: {"code": c, **empty, **f} for c, f in old.items() if isinstance(f, dict)})

    # ---------------------------------------------------------------- outils

    def tmp(self):
        fd, path = tempfile.mkstemp(dir=self.data / "tmp")
        os.close(fd)
        return Path(path)

    def _load(self, name, default):
        try:
            return json.loads((self.data / name).read_text("utf-8"))
        except FileNotFoundError:
            return default

    def _save(self, name, value):
        t = self.tmp()
        t.write_text(json.dumps(value, ensure_ascii=False), "utf-8")
        os.replace(t, self.data / name)

    def sha(self, path):
        st = path.stat()
        key = (st.st_mtime_ns, st.st_size)
        known = self._sha.get(path)
        if not known or known[0] != key:
            h = hashlib.sha256()
            with open(path, "rb") as f:
                while chunk := f.read(1 << 20):
                    h.update(chunk)
            known = self._sha[path] = (key, h.hexdigest())
        return known[1]

    # ---------------------------------------------------------------- jeu

    def game(self):
        """La version la plus récente entre celle de l'addon et celle envoyée."""
        own, sent = self.www / "petits-heros.html", self.data / "jeu/petits-heros.html"
        if sent.exists() and version_key(game_version(sent)) >= version_key(game_version(own)):
            return sent, game_version(sent), "envoyé"
        return own, game_version(own), "addon"

    def set_game(self, tmp):
        v = game_version(tmp)
        if "window.PPN" not in tmp.read_text("utf-8", "replace"):
            raise Refused("Cette version du jeu ne connaît pas la tablette. Pars du fichier « petits-heros.html » 1.8.0 ou plus récent.")
        os.replace(tmp, self.data / "jeu/petits-heros.html")
        return v

    def reset_game(self):
        (self.data / "jeu/petits-heros.html").unlink(missing_ok=True)

    # ---------------------------------------------------------------- application

    def app(self):
        best = None
        for p in (self.www / "petits-heros.apk", self.data / "app/petits-heros.apk"):
            if p.exists():
                info = apk.read(p)
                if not best or info["versionCode"] > best[1]["versionCode"]:
                    best = (p, info)
        if not best:
            return None
        p, info = best
        return {"path": p, "versionCode": info["versionCode"], "versionName": info["versionName"],
                "sha256": self.sha(p), "size": p.stat().st_size}

    def set_app(self, tmp):
        try:
            info = apk.read(tmp)
        except ValueError as e:
            raise Refused("Ce fichier n'est pas une application Android lisible.") from e
        if info["package"] != PACKAGE:
            raise Refused("Cet APK n'est pas l'application « Petits Héros ».")
        now = self.app()
        if now and info["versionCode"] <= now["versionCode"]:
            raise Refused(f"La version {now['versionName']} est déjà là. L'APK envoyé n'est pas plus récent.")
        os.replace(tmp, self.data / "app/petits-heros.apk")
        return info["versionName"]

    # ---------------------------------------------------------------- jeux ajoutés

    def games(self):
        out = []
        for d in sorted((self.data / "jeux").iterdir()):
            if (d / "jeu.json").exists():
                out.append({"id": d.name, **json.loads((d / "jeu.json").read_text("utf-8"))})
        return out

    @staticmethod
    def _meta(raw, old):
        text = lambda k, n: str(raw.get(k, old.get(k, "")) or "").strip()[:n]
        m = {
            "titre": text("titre", 40),
            "emoji": text("emoji", 8) or "🎮",
            "couleur": text("couleur", 7),
            "description": text("description", 120),
            "type": "educatif" if raw.get("type", old.get("type")) == "educatif" else "surprise",
            "actif": bool(raw.get("actif", old.get("actif", True))),
        }
        if not m["titre"]:
            raise Refused("Donne un titre au jeu.")
        if not re.fullmatch(r"#[0-9a-fA-F]{6}", m["couleur"]):
            m["couleur"] = "#4dd0e1"
        return m

    def add_game(self, tmp, filename, form):
        """Un jeu est une page .html seule, ou un .zip avec index.html."""
        work = Path(tempfile.mkdtemp(dir=self.data / "tmp"))
        try:
            if filename.lower().endswith(".zip"):
                self._unzip(tmp, work)
            elif filename.lower().endswith((".html", ".htm")):
                shutil.copyfile(tmp, work / "index.html")
            else:
                raise Refused("Envoie un fichier .html ou .zip.")
            src = work
            if not (src / "index.html").exists():
                kids = [k for k in work.iterdir() if k.name != "__MACOSX"]
                if len(kids) != 1 or not (kids[0] / "index.html").exists():
                    raise Refused("Il manque « index.html » dans le fichier .zip.")
                src = kids[0]
            meta = {}
            if (src / "jeu.json").exists():
                try:
                    meta = json.loads((src / "jeu.json").read_text("utf-8"))
                except ValueError as e:
                    raise Refused("Le fichier jeu.json du .zip est illisible.") from e
                if not isinstance(meta, dict):
                    raise Refused("Le fichier jeu.json du .zip est illisible.")
            sent = {k: v for k, v in form.items() if v}
            meta = self._meta({**meta, **sent}, {"titre": Path(filename).stem})
            with self.lock:
                name = slug(meta["titre"])
                dest = self.data / "jeux" / name
                if dest.exists():  # même titre : c'est une mise à jour
                    shutil.rmtree(dest)
                shutil.move(src, dest)
                self._write_meta(name, meta)
            return name
        finally:
            shutil.rmtree(work, ignore_errors=True)

    @staticmethod
    def _unzip(path, to):
        try:
            with zipfile.ZipFile(path) as z:
                items = [i for i in z.infolist() if not i.is_dir()]
                if len(items) > MAX_FILES or sum(i.file_size for i in items) > MAX_UNZIPPED:
                    raise Refused("Ce fichier .zip est trop gros.")
                for i in items:
                    parts = i.filename.replace("\\", "/").split("/")
                    if ".." in parts or i.filename.startswith("/"):
                        raise Refused("Ce fichier .zip contient un nom de fichier interdit.")
                    z.extract(i, to)
        except (zipfile.BadZipFile, NotImplementedError, RuntimeError) as e:
            raise Refused("Ce fichier .zip est illisible.") from e

    def _write_meta(self, name, meta):
        (self.data / "jeux" / name / "jeu.json").write_text(json.dumps(meta, ensure_ascii=False), "utf-8")

    def _game_dir(self, name):
        d = self.data / "jeux" / name
        if not re.fullmatch(r"[a-z0-9-]{1,40}", name) or not d.is_dir():
            raise Refused("Ce jeu n'existe plus.")
        return d

    def edit_game(self, name, form):
        with self.lock:
            old = json.loads((self._game_dir(name) / "jeu.json").read_text("utf-8"))
            self._write_meta(name, self._meta(form, old))

    def delete_game(self, name):
        with self.lock:
            shutil.rmtree(self._game_dir(name))

    # ---------------------------------------------------------------- images

    def images(self):
        base = self.data / "images"
        heros = {p.stem: f"images/heros/{p.name}" for p in sorted((base / "heros").iterdir())}
        fond = next((f"images/{p.name}" for p in base.glob("fond.*")), "")
        photos = [f"images/photos/{p.name}" for p in sorted((base / "photos").iterdir())]
        return {"heros": heros, "fond": fond, "photos": photos}

    def set_image(self, kind, name, tmp):
        ext = image_ext(tmp)
        with self.lock:
            if kind == "photos":
                dest = self.data / f"images/photos/{slug(Path(name).stem)}.{ext}"
            else:
                self.delete_image(kind, name)
                dest = self.data / ("images/fond." + ext if kind == "fond" else f"images/heros/{name}.{ext}")
            os.replace(tmp, dest)
        return str(dest.relative_to(self.data))

    def delete_image(self, kind, name):
        base = self.data / "images"
        if kind == "fond":
            found = list(base.glob("fond.*"))
        elif kind == "heros" and HERO_ID.fullmatch(name):
            found = [p for p in (base / "heros").iterdir() if p.stem == name]
        elif kind == "photos":
            found = [p for p in (base / "photos").iterdir() if p.name == name]
        else:
            raise Refused("Image inconnue.")
        for p in found:
            p.unlink()

    # ---------------------------------------------------------------- lettres, mots…

    def words(self):
        return self._load("content.json", {})

    def set_words(self, value):
        if not isinstance(value, dict):
            raise Refused("Le contenu doit être un objet JSON : { … }.")
        for k in ("lettres", "mots", "objets", "questions"):
            if k in value and not isinstance(value[k], list):
                raise Refused(f"« {k} » doit être une liste.")
        self._save("content.json", value)

    # ---------------------------------------------------------------- envoi à la tablette

    def tree(self):
        """Tous les fichiers du jeu : chemin -> fichier, ou octets créés ici."""
        with self.lock:
            files = {"petits-heros.html": self.game()[0]}
            img = self.images()
            for rel in [*img["heros"].values(), *img["photos"], *filter(None, [img["fond"]])]:
                files[rel] = self.data / rel
            jeux = []
            for g in self.games():
                if not g["actif"]:
                    continue
                d = self.data / "jeux" / g["id"]
                own = {f"jeux/{g['id']}/{p.relative_to(d).as_posix()}": p
                       for p in sorted(d.rglob("*")) if p.is_file() and p != d / "jeu.json"}
                files.update(own)
                mark = hashlib.sha256("".join(self.sha(p) for p in own.values()).encode()).hexdigest()[:12]
                jeux.append({k: g[k] for k in ("id", "titre", "emoji", "couleur", "description", "type")}
                            | {"version": mark})
            extras = {"jeux": jeux, "heros": img["heros"], "fond": img["fond"]}
            files["extras.json"] = json.dumps(extras, ensure_ascii=False, sort_keys=True).encode()
            return files

    def manifest(self):
        with self.lock:
            files = []
            for path, src in sorted(self.tree().items()):
                raw = isinstance(src, bytes)
                files.append({"path": path,
                              "sha256": hashlib.sha256(src).hexdigest() if raw else self.sha(src),
                              "size": len(src) if raw else src.stat().st_size})
            total = hashlib.sha256("\n".join(f"{f['path']}\t{f['sha256']}" for f in files).encode())
            return {"hash": total.hexdigest(), "version": self.game()[1], "files": files}

    # ---------------------------------------------------------------- tablettes

    def tablet_seen(self, tid, info):
        with self.lock:
            all_ = self._load("tablettes.json", {})
            t = all_.setdefault(tid, {"commands": []})
            t.update(info, seen=int(time.time() * 1000))
            self._save("tablettes.json", all_)
            return t["commands"]

    def tablets(self):
        return self._load("tablettes.json", {})

    def tablet_command(self, tid, kind):
        if kind not in COMMANDS:
            raise Refused("Demande inconnue.")
        with self.lock:
            all_ = self._load("tablettes.json", {})
            if tid not in all_:
                raise Refused("Cette tablette n'est plus dans la liste.")
            c = all_[tid]["commands"]
            if kind in ("lock", "unlock"):  # la dernière demande remplace la précédente
                c[:] = [x for x in c if x["type"] not in ("lock", "unlock")]
            if not any(x["type"] == kind for x in c):
                c.append({"id": secrets.token_hex(6), "type": kind})
            self._save("tablettes.json", all_)

    def tablet_done(self, tid, cid):
        with self.lock:
            all_ = self._load("tablettes.json", {})
            if tid in all_:
                all_[tid]["commands"] = [x for x in all_[tid]["commands"] if x["id"] != cid]
                self._save("tablettes.json", all_)

    def tablet_forget(self, tid):
        with self.lock:
            all_ = self._load("tablettes.json", {})
            all_.pop(tid, None)
            self._save("tablettes.json", all_)

    # ---------------------------------------------------------------- familles

    def family_new(self):
        with self.lock:
            all_ = self._load("familles.json", {})
            code = "".join(secrets.choice(CODE_CHARS) for _ in range(6))
            while code in all_:
                code = "".join(secrets.choice(CODE_CHARS) for _ in range(6))
            all_[code] = {"code": code, "settings": None, "settingsAt": 0, "usage": None, "usageAt": 0}
            self._save("familles.json", all_)
            return all_[code]

    def family(self, code):
        return self._load("familles.json", {}).get(code)

    def family_update(self, code, body):
        with self.lock:
            all_ = self._load("familles.json", {})
            f = all_.get(code)
            if not f:
                return None
            number = lambda v: v if isinstance(v, (int, float)) and not isinstance(v, bool) else 0
            if isinstance(body.get("settings"), dict) and number(body.get("settingsAt")) >= f["settingsAt"]:
                f["settings"], f["settingsAt"] = body["settings"], number(body.get("settingsAt"))
            if isinstance(body.get("usage"), dict):
                new, old = dict(body["usage"]), f["usage"] or {}
                # le temps gagné sur un appareil vaut aussi pour l'autre
                for period, bonus in (("day", "bonusDay"), ("week", "bonusWeek")):
                    if new.get(period) == old.get(period):
                        new[bonus] = max(number(new.get(bonus)), number(old.get(bonus)))
                f["usage"], f["usageAt"] = new, number(body.get("usageAt"))
            self._save("familles.json", all_)
            return f
