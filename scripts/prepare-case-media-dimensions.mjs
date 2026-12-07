import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

// Read metadata only. Never decode, resize, rewrite, or replace approved media.
function orientation(bytes){
  let b=bytes;
  if(b.subarray(0,6).toString('ascii')==='Exif\0\0')b=b.subarray(6);
  if(b.length<8)return 1;
  const order=b.subarray(0,2).toString('ascii');
  if(order!=='II'&&order!=='MM')return 1;
  const le=order==='II',u16=i=>le?b.readUInt16LE(i):b.readUInt16BE(i),
    u32=i=>le?b.readUInt32LE(i):b.readUInt32BE(i);
  if(u16(2)!==42)return 1;
  const start=u32(4);
  if(start+2>b.length)return 1;
  const count=u16(start);
  for(let i=0;i<count;i++){
    const p=start+2+i*12;
    if(p+12>b.length)break;
    if(u16(p)===274&&u16(p+2)===3&&u32(p+4)===1)return u16(p+8);
  }
  return 1;
}
function imageSize(b){
  let w=0,h=0,rotate=1;
  if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))){
    w=b.readUInt32BE(16);h=b.readUInt32BE(20);
    for(let p=8;p+12<=b.length;){
      const n=b.readUInt32BE(p),tag=b.toString('ascii',p+4,p+8);
      if(p+12+n>b.length)throw Error('Invalid PNG chunk');
      if(tag==='eXIf')rotate=orientation(b.subarray(p+8,p+8+n));
      p+=12+n;
      if(tag==='IEND')break;
    }
  }else if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'){
    for(let p=12;p+8<=b.length;){
      const tag=b.toString('ascii',p,p+4),n=b.readUInt32LE(p+4),i=p+8;
      if(i+n>b.length)throw Error('Invalid WebP chunk');
      if(tag==='VP8X'){w=1+b.readUIntLE(i+4,3);h=1+b.readUIntLE(i+7,3);}
      else if(tag==='VP8L'&&!w){const bits=b.readUInt32LE(i+1);w=1+(bits&16383);h=1+((bits>>>14)&16383);}
      else if(tag==='VP8 '&&!w){w=b.readUInt16LE(i+6)&16383;h=b.readUInt16LE(i+8)&16383;}
      else if(tag==='EXIF')rotate=orientation(b.subarray(i,i+n));
      p=i+n+(n&1);
    }
  }else throw Error('Unsupported image format');
  if([5,6,7,8].includes(rotate))[w,h]=[h,w];
  return [w,h];
}
function boxes(b,start=0,end=b.length){
  const out=[];
  for(let p=start;p+8<=end;){
    let size=b.readUInt32BE(p),header=8;
    const type=b.toString('ascii',p+4,p+8);
    if(size===1){if(p+16>end)throw Error('Truncated MP4 box');size=Number(b.readBigUInt64BE(p+8));header=16;}
    else if(size===0)size=end-p;
    if(!Number.isSafeInteger(size)||size<header||p+size>end)throw Error('Invalid MP4 box '+type);
    out.push({type,start:p+header,end:p+size});
    p+=size;
  }
  return out;
}
function videoSize(b){
  const moov=boxes(b).find(x=>x.type==='moov');
  if(!moov)throw Error('MP4 movie metadata missing');
  for(const t of boxes(b,moov.start,moov.end).filter(x=>x.type==='trak')){
    const children=boxes(b,t.start,t.end),mdia=children.find(x=>x.type==='mdia');
    if(!mdia)continue;
    const handler=boxes(b,mdia.start,mdia.end).find(x=>x.type==='hdlr');
    if(!handler||b.toString('ascii',handler.start+8,handler.start+12)!=='vide')continue;
    const tkhd=children.find(x=>x.type==='tkhd');
    if(!tkhd)throw Error('Video track header missing');
    const version=b[tkhd.start],matrix=tkhd.start+(version===1?52:40);
    if((version!==0&&version!==1)||matrix+44>tkhd.end)throw Error('Unsupported video track header');
    let w=b.readUInt32BE(matrix+36)/65536,h=b.readUInt32BE(matrix+40)/65536;
    const a=b.readInt32BE(matrix),c=b.readInt32BE(matrix+12);
    if(Math.abs(c)>Math.abs(a))[w,h]=[h,w];
    return [w,h];
  }
  throw Error('No video track found');
}
export function measureCaseMedia(bytes,kind){
  const [width,height]=kind==='video'?videoSize(bytes):imageSize(bytes);
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid media dimensions');
  return {width,height,kind};
}
export function prepareCaseMediaDimensions(root){
  const content=JSON.parse(readFileSync(join(root,'src/content/approved-case-studies.json'),'utf8'));
  const urls=new Set();
  const add=url=>{if(typeof url==='string'&&url.startsWith('/'))urls.add(url);};
  for(const study of content.studies){
    add(study.cover);add(study.tileCover);
    for(const section of study.sections){
      for(const url of [section.src,section.before,section.after,section.poster,...(section.srcs||[])])add(url);
    }
  }
  for(const study of content.upcoming||[])add(study.tileCover);
  const manifest={};
  for(const url of [...urls].sort()){
    if(url.split('/').includes('..'))throw Error('Unsafe media path');
    const path=join(root,'public',url.slice(1));
    if(!existsSync(path))throw Error('Approved case media missing: '+url);
    const bytes=readFileSync(path);
    try{
      manifest[url]={...measureCaseMedia(bytes,/\.mp4$/i.test(url)?'video':'image'),sha256:createHash('sha256').update(bytes).digest('hex')};
    }catch(error){throw new Error('Cannot measure approved case media '+url+': '+error.message);}
  }
  const target=join(root,'src/content/case-study-media-dimensions.json');
  const serialized=JSON.stringify(manifest,null,2)+'\n';
  if(!existsSync(target)||readFileSync(target,'utf8')!==serialized)writeFileSync(target,serialized);
  console.info('MEDIA_DIMENSION_SUMMARY',JSON.stringify({count:urls.size,videos:Object.values(manifest).filter(m=>m.kind==='video').length}));
  return manifest;
}
