#!/usr/bin/env python3
"""Independent structural validation for exported STL, 3MF, OBJ/MTL and PLY fixtures."""
import math, pathlib, struct, sys, zipfile, xml.etree.ElementTree as ET
root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else "/tmp/stl-generators-export-validation")
checks=[]
def ok(name, condition, detail=""):
    if not condition: raise AssertionError(f"{name}: {detail or 'validation failed'}")
    checks.append(name)
# STL binary structure
stl=(root/"fixture.stl").read_bytes()
ok("STL header/size",len(stl)>=84 and len(stl)==84+struct.unpack_from("<I",stl,80)[0]*50,f"bytes={len(stl)}")
triangles=struct.unpack_from("<I",stl,80)[0]
ok("STL triangle count",triangles==2,f"triangles={triangles}")
for offset in range(84,len(stl),50):
    values=struct.unpack_from("<12f",stl,offset)
    ok("STL finite coordinates",all(math.isfinite(v) for v in values))
# ZIP CRC and 3MF package structure
with zipfile.ZipFile(root/"fixture.3mf") as archive:
    ok("3MF ZIP integrity",archive.testzip() is None)
    names=set(archive.namelist())
    ok("3MF required package parts",{"[Content_Types].xml","_rels/.rels","3D/3dmodel.model"}.issubset(names),str(names))
    types=ET.fromstring(archive.read("[Content_Types].xml"))
    rels=ET.fromstring(archive.read("_rels/.rels"))
    model=ET.fromstring(archive.read("3D/3dmodel.model"))
    ok("3MF content types XML",types.tag.endswith("Types"))
    ok("3MF relationships XML",rels.tag.endswith("Relationships"))
    ok("3MF model XML",model.tag.endswith("model"))
    ok("3MF unit is millimeter",model.attrib.get("unit")=="millimeter")
    ns={"m":"http://schemas.microsoft.com/3dmanufacturing/core/2015/02"}
    vertices=model.findall(".//m:vertices/m:vertex",ns)
    tris=model.findall(".//m:triangles/m:triangle",ns)
    mats=model.findall(".//m:basematerials/m:base",ns)
    ok("3MF vertex/triangle counts",len(vertices)==6 and len(tris)==2,f"{len(vertices)} vertices, {len(tris)} triangles")
    ok("3MF material references",all(int(t.attrib["p1"])<len(mats) for t in tris))
    ok("3MF vertex indices",all(0<=int(t.attrib[k])<len(vertices) for t in tris for k in ("v1","v2","v3")))
    ok("3MF finite coordinates",all(all(math.isfinite(float(v.attrib[k])) for k in ("x","y","z")) for v in vertices))
    ok("3MF materials",len(mats)>=2)
# OBJ and MTL references / indices
obj=(root/"fixture.obj").read_text()
mtl=(root/"fixture.mtl").read_text()
ok("OBJ references MTL","mtllib fixture.mtl" in obj)
ok("OBJ MTL materials", "newmtl Blue" in mtl and "newmtl Orange" in mtl)
vertex_count=sum(1 for line in obj.splitlines() if line.startswith("v "))
face_lines=[line for line in obj.splitlines() if line.startswith("f ")]
ok("OBJ vertex/face counts",vertex_count==6 and len(face_lines)==2)
ok("OBJ face indices",all(0<int(token.split("/")[0])<=vertex_count for line in face_lines for token in line.split()[1:]))
# Binary PLY header and exact record sizes
ply=(root/"fixture.ply").read_bytes()
marker=b"end_header\n"; end=ply.find(marker)
ok("PLY header",ply.startswith(b"ply\n") and end>=0)
header=ply[:end+len(marker)].decode("ascii")
ok("PLY binary format","format binary_little_endian 1.0" in header)
ok("PLY declared counts","element vertex 6" in header and "element face 2" in header)
has_normals="property float nx" in header
has_colors="property uchar red" in header
alpha="property uchar alpha" in header
stride=12+(12 if has_normals else 0)+(4 if alpha else (3 if has_colors else 0))
expected=end+len(marker)+6*stride+2*13
ok("PLY binary payload size",len(ply)==expected,f"expected={expected}, actual={len(ply)}")
# ASCII PLY parse
ascii_ply=(root/"fixture.ascii.ply").read_text().splitlines()
ok("PLY ASCII header",ascii_ply[0]=="ply" and "format ascii 1.0" in ascii_ply)
h_end=ascii_ply.index("end_header")
v_count=int(next(x.split()[-1] for x in ascii_ply if x.startswith("element vertex ")))
f_count=int(next(x.split()[-1] for x in ascii_ply if x.startswith("element face ")))
body=ascii_ply[h_end+1:]
ok("PLY ASCII record counts",len(body)==v_count+f_count and v_count==6 and f_count==2)
for line in body[:v_count]:
    ok("PLY ASCII finite vertices",all(math.isfinite(float(x)) for x in line.split()[:3]))
print("Independent export validation passed:")
for name in dict.fromkeys(checks): print(f"  PASS {name}")
print(f"Total checks: {len(checks)}")
