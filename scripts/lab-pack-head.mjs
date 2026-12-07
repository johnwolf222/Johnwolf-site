import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
const source=readFileSync('public/about/head-interactive.glb');
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(sha(source),'ff224134d9e690c946e2121a5187588f6fe0dff5e2daa379f18de29889fa7c2f');
const size=source.readUInt32LE(12);
assert.equal(source.readUInt32LE(16),0x4e4f534a);
const doc=JSON.parse(source.subarray(20,20+size).toString());
assert.equal(source.readUInt32LE(24+size),0x004e4942);
const binary=source.subarray(28+size,28+size+source.readUInt32LE(20+size));
assert.equal(doc.buffers.length,1);
assert.equal(doc.images.length,1);
assert.ok(!doc.extensionsUsed?.includes('EXT_meshopt_compression'));
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const texture=readFileSync('asset-lab/head-texture-0.webp');
const imageView=doc.images[0].bufferView;
const chunks=[];let length=0,decodedLength=0;
const append=bytes=>{const offset=length;const b=Buffer.from(bytes);chunks.push(b);length+=b.length;const pad=(4-length%4)%4;if(pad){chunks.push(Buffer.alloc(pad));length+=pad;}return offset;};
const widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
const components={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
const indexAccessors=new Set(doc.meshes.flatMap(m=>m.primitives.map(p=>p.indices)).filter(Number.isInteger));
const report=[];
for(const [i,v] of doc.bufferViews.entries()){
  const offset=v.byteOffset||0;
  const raw=binary.subarray(offset,offset+v.byteLength);
  assert.equal(raw.length,v.byteLength);
  if(i===imageView){
    assert.equal(v.buffer,0);v.byteOffset=append(texture);v.byteLength=texture.length;
    doc.images[0].mimeType='image/webp';
    report.push({view:i,kind:'texture',before:raw.length,after:texture.length});
    continue;
  }
  const uses=doc.accessors.map((a,index)=>({a,index})).filter(x=>x.a.bufferView===i);
  const first=uses[0]?.a;
  const stride=v.byteStride||(first?widths[first.type]*components[first.componentType]:0);
  const isIndex=uses.length===1&&indexAccessors.has(uses[0].index);
  const mode=isIndex?'INDICES':'ATTRIBUTES';
  const count=stride?raw.length/stride:0;
  const eligible=uses.length>0&&Number.isInteger(count)&&count>0&&(isIndex?[2,4].includes(stride):stride%4===0&&stride<=256)&&uses.every(({a})=>!a.sparse);
  let encoded;
  if(eligible){
    encoded=MeshoptEncoder.encodeGltfBuffer(raw,count,stride,mode);
    const decoded=new Uint8Array(raw.length);
    MeshoptDecoder.decodeGltfBuffer(decoded,count,stride,encoded,mode,'NONE');
    assert.ok(raw.equals(Buffer.from(decoded)),'Geometry round trip mismatch view '+i);
  }
  if(encoded&&encoded.length<raw.length){
    const compressedOffset=append(encoded);
    v.buffer=1;v.byteOffset=decodedLength;decodedLength+=Math.ceil(raw.length/4)*4;
    v.extensions={...v.extensions,EXT_meshopt_compression:{buffer:0,byteOffset:compressedOffset,byteLength:encoded.length,byteStride:stride,count,mode,filter:'NONE'}};
    report.push({view:i,kind:mode,before:raw.length,after:encoded.length,exact:true});
  }else{
    v.byteOffset=append(raw);report.push({view:i,kind:'unchanged',before:raw.length,after:raw.length,exact:true});
  }
}
for(const t of doc.textures){if(t.source===0){delete t.source;t.extensions={...t.extensions,EXT_texture_webp:{source:0}};}}
assert.ok(doc.textures.some(t=>t.extensions?.EXT_texture_webp?.source===0));
doc.extensionsUsed=[...new Set([...(doc.extensionsUsed||[]),'EXT_texture_webp',...(decodedLength?['EXT_meshopt_compression']:[])])];
doc.extensionsRequired=[...new Set([...(doc.extensionsRequired||[]),'EXT_texture_webp',...(decodedLength?['EXT_meshopt_compression']:[])])];
doc.buffers=[{byteLength:length},...(decodedLength?[{byteLength:decodedLength,extensions:{EXT_meshopt_compression:{fallback:true}}}]:[])];
const js=Buffer.from(JSON.stringify(doc));const json=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,0x20)]);
const bin=Buffer.concat(chunks);const h=Buffer.alloc(12),j=Buffer.alloc(8),b=Buffer.alloc(8);
h.writeUInt32LE(0x46546c67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(12+8+json.length+8+bin.length,8);
j.writeUInt32LE(json.length,0);j.writeUInt32LE(0x4e4f534a,4);b.writeUInt32LE(bin.length,0);b.writeUInt32LE(0x004e4942,4);
const derived=Buffer.concat([h,j,json,b,bin]);
mkdirSync('asset-lab',{recursive:true});
writeFileSync('asset-lab/head-delivery.glb',derived);
const gz=gzipSync(derived,{level:9});
const result={sourceSha256:sha(source),derivedSha256:sha(derived),sourceBytes:source.length,derivedBytes:derived.length,gzipBytes:gz.length,geometryViews:report,extensions:doc.extensionsRequired};
console.log('PACKED_HEAD',JSON.stringify(result));
writeFileSync('asset-lab/packed-head.json',JSON.stringify(result,null,2));
