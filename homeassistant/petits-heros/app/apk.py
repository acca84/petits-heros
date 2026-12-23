"""Lit le nom et la version d'un APK (manifeste binaire d'Android)."""
import struct
import zipfile

VERSION_CODE = 0x0101021B
VERSION_NAME = 0x0101021C


def _strings(d, at):
    count, _, flags, start = struct.unpack_from("<IIII", d, at + 8)
    out = []
    for i in range(count):
        p = at + start + struct.unpack_from("<I", d, at + 28 + 4 * i)[0]
        if flags & 0x100:  # UTF-8 : longueur en caractères, puis en octets
            p += 2 if d[p] & 0x80 else 1
            n = d[p]
            p += 1
            if n & 0x80:
                n = (n & 0x7F) << 8 | d[p]
                p += 1
            out.append(d[p:p + n].decode("utf-8", "replace"))
        else:
            n = struct.unpack_from("<H", d, p)[0]
            out.append(d[p + 2:p + 2 + 2 * n].decode("utf-16le", "replace"))
    return out


def read(path):
    """Renvoie {package, versionCode, versionName} ; ValueError si ce n'est pas un APK."""
    try:
        with zipfile.ZipFile(path) as z:
            d = z.read("AndroidManifest.xml")
        strings, ids = [], ()
        at = struct.unpack_from("<H", d, 2)[0]
        while at < len(d):
            kind, head, size = struct.unpack_from("<HHI", d, at)
            if kind == 0x0001:
                strings = _strings(d, at)
            elif kind == 0x0180:
                ids = struct.unpack_from(f"<{(size - head) // 4}I", d, at + head)
            elif kind == 0x0102:  # première balise : <manifest>
                body = at + head
                first, step, count = struct.unpack_from("<HHH", d, body + 8)
                info = {}
                for i in range(count):
                    _, name, raw, _, _, _, value = struct.unpack_from("<iiiHBBI", d, body + first + i * step)
                    rid = ids[name] if name < len(ids) else 0
                    if rid == VERSION_CODE:
                        info["versionCode"] = value
                    elif rid == VERSION_NAME:
                        info["versionName"] = strings[raw if raw >= 0 else value]
                    elif strings[name] == "package":
                        info["package"] = strings[raw if raw >= 0 else value]
                return {k: info[k] for k in ("package", "versionCode", "versionName")}
            if size <= 0:
                break
            at += size
    except (KeyError, IndexError, struct.error, zipfile.BadZipFile) as e:
        raise ValueError("APK illisible") from e
    raise ValueError("APK illisible")
