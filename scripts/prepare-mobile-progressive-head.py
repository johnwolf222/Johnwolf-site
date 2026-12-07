"""Experimental: retain exact mesh bytes, stream the original texture separately."""
from pathlib import Path
from io import BytesIO
import hashlib, json, struct
from PIL import Image

root = Path(__file__).resolve().parents[1] / "public/about"
source = (root / "head-qualified-64641f9d.glb").read_bytes()
sha = lambda b: hashlib.sha256(b).hexdigest()
assert sha(source) == "64641f9d906c3b91daaa987d5353aba7f3a20e5fb55aac65dbfcffdec97c5d06"
magic, version, length = struct.unpack_from("<4sII", source)
assert (magic, version, length) == (b"glTF", 2, len(source))
jlen, jtype = struct.unpack_from("<I4s", source, 12)
assert jtype == b"JSON"
doc = json.loads(source[20:20+jlen])
blen, btype = struct.unpack_from("<I4s", source, 20+jlen)
assert btype == b"BIN\x00"
binary = source[28+jlen:28+jlen+blen]
assert len(binary) == blen and 28+jlen+blen == len(source)
assert len(doc["images"]) == 1
image = doc["images"][0]
assert image["mimeType"] == "image/webp"
idx = image["bufferView"]
view = doc["bufferViews"][idx]
assert view["buffer"] == 0
start = view.get("byteOffset", 0)
end = start + view["byteLength"]
aligned_end = (end+3)//4*4
assert start % 4 == 0 and aligned_end <= len(binary)
full = binary[start:end]
assert len(full) == 9357996
with Image.open(BytesIO(full)) as im:
    assert im.size == (4096,4096)
    reduced = im.resize((1024,1024), Image.Resampling.LANCZOS)
    stream = BytesIO()
    reduced.save(stream, format="WEBP", lossless=True, method=6,
                 **{k: im.info[k] for k in ("icc_profile","exif") if k in im.info})
    preview = stream.getvalue()
padded = preview + b"\0"*((-len(preview))%4)
delta = len(padded)-(aligned_end-start)
newbin = binary[:start]+padded+binary[aligned_end:]
# Move every non-image physical range, including meshopt streams, without
# modifying bytes. Reject overlapping ranges rather than guessing.
def relocate(v):
    if v.get("buffer",0) != 0:
        return
    offset = v.get("byteOffset",0)
    size = v["byteLength"]
    assert offset+size <= start or offset >= aligned_end, (offset,size)
    newoffset = offset+delta if offset >= aligned_end else offset
    assert binary[offset:offset+size] == newbin[newoffset:newoffset+size]
    v["byteOffset"] = newoffset
for i, v in enumerate(doc["bufferViews"]):
    if i == idx:
        assert not v.get("extensions")
        v["byteLength"] = len(preview)
    else:
        relocate(v)
        ext = v.get("extensions",{}).get("EXT_meshopt_compression")
        if ext: relocate(ext)
doc["buffers"][0]["byteLength"] = len(newbin)
j = json.dumps(doc,separators=(",",":"),ensure_ascii=True).encode()
j += b" "*((-len(j))%4)
out = struct.pack("<4sII",b"glTF",2,28+len(j)+len(newbin))
out += struct.pack("<I4s",len(j),b"JSON")+j
out += struct.pack("<I4s",len(newbin),b"BIN\x00")+newbin
assert len(out) < len(source)*0.6
(root/"mobile-head-first.glb").write_bytes(out)
(root/"mobile-head-full.webp").write_bytes(full)
manifest = {"sourceSha256":sha(source),"firstSha256":sha(out),
            "fullTextureSha256":sha(full),"firstBytes":len(out),
            "fullTextureBytes":len(full),"sourceBytes":len(source),
            "previewDimensions":[1024,1024],"fullDimensions":[4096,4096],
            "geometryAndOtherPhysicalRangesExact":True}
(root/"mobile-head-experiment.json").write_text(json.dumps(manifest,indent=2)+"\n")
print("PROGRESSIVE_HEAD",json.dumps(manifest))
