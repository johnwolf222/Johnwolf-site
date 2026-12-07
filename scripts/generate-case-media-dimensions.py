"""Generate exact media dimensions from restored, approved local assets."""
import hashlib,json,subprocess
from pathlib import Path
from PIL import Image,ImageOps

root=Path(__file__).resolve().parents[1]
content=json.loads((root/'src/content/approved-case-studies.json').read_text())
paths=set()
for study in content['studies']:
    paths.update(x for x in (study.get('cover'),study.get('tileCover')) if x)
    for section in study['sections']:
        paths.update(x for x in (section.get('src'),section.get('before'),section.get('after'),section.get('poster'),*section.get('srcs',[])) if x)
for study in content.get('upcoming',[]):
    if study.get('tileCover'): paths.add(study['tileCover'])
result={}
for url in sorted(paths):
    assert url.startswith('/') and '..' not in Path(url).parts,url
    path=root/'public'/url.lstrip('/')
    assert path.is_file(),url
    if path.suffix.lower() in ('.mp4','.webm','.mov'):
        info=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_streams','-of','json',str(path)]))
        stream=info['streams'][0]
        width,height=stream['width'],stream['height']
        rotation=next((int(x.get('rotation',0)) for x in stream.get('side_data_list',[]) if 'rotation' in x),0)
        if abs(rotation)%180==90: width,height=height,width
        sar=stream.get('sample_aspect_ratio','1:1')
        assert sar in ('1:1','0:1','N/A'),f'Non-square video pixels need explicit handling: {url} {sar}'
        kind='video'
    else:
        with Image.open(path) as im:
            width,height=ImageOps.exif_transpose(im).size
        kind='image'
    assert width>0 and height>0,url
    result[url]={'width':width,'height':height,'kind':kind,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
    print('MEDIA_DIMENSIONS',url,width,height)
target=root/'src/content/case-study-media-dimensions.json'
target.write_text(json.dumps(result,indent=2,sort_keys=True)+'\n')
print('MEDIA_DIMENSION_SUMMARY',json.dumps({'count':len(result),'videos':sum(x['kind']=='video' for x in result.values()),'manifestBytes':target.stat().st_size}))
