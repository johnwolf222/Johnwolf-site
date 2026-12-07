import * as THREE from 'three';

// A diagnostic only: not part of ordinary loading or timed benchmarks.
// The exact texture objects attached to the rendered head are sampled on
// their existing GPU, with no replacement model or material.
export function installDeviceTextureEvidence(renderer, geometry, isLive) {
  if (new URLSearchParams(location.search).get('jwv-device-qa') !== '1') return;
  const gl=renderer.getContext();
  async function probe(){
    if(!isLive()||gl.isContextLost())throw new Error('Head renderer unavailable');
    const maps=new Set();
    geometry.traverse(node=>{
      if(node.isMesh)for(const material of Array.isArray(node.material)?node.material:[node.material])
        if(material?.map?.isTexture)maps.add(material.map);
    });
    if(!maps.size)throw new Error('No bound head color textures');
    const evidence=[];
    for(const map of maps){
      const image=map.image;
      const width=image?.width||image?.naturalWidth||0,height=image?.height||image?.naturalHeight||0;
      const target=new THREE.WebGLRenderTarget(5,4,{format:THREE.RGBAFormat,type:THREE.UnsignedByteType,
        depthBuffer:false,stencilBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
      const material=new THREE.RawShaderMaterial({
        glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,
        uniforms:{sourceMap:{value:map},srgb:{value:map.colorSpace===THREE.SRGBColorSpace?1:0}},
        vertexShader:'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`precision highp float;
          precision highp int;
          uniform sampler2D sourceMap;
          uniform int srgb;
          out vec4 outColor;
          vec3 encodeSRGB(vec3 v){return mix(v*12.92,1.055*pow(max(v,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),v));}
          void main(){
            ivec2 size=textureSize(sourceMap,0);
            ivec2 p=ivec2(gl_FragCoord.xy);
            if(p.x==0){
              outColor=vec4(float(size.x/256),float(size.x%256),float(size.y/256),float(size.y%256))/255.;
            }else{
              ivec2 q=ivec2(size.x*p.x/5,size.y*(p.y+1)/5);
              vec4 c=texelFetch(sourceMap,q,0);
              if(srgb==1)c.rgb=encodeSRGB(c.rgb);
              outColor=c;
            }
          }`
      });
      const plane=new THREE.PlaneGeometry(2,2);
      const scene=new THREE.Scene();
      const quad=new THREE.Mesh(plane,material);quad.frustumCulled=false;scene.add(quad);
      const camera=new THREE.Camera();
      const previous=renderer.getRenderTarget();
      const pixels=new Uint8Array(5*4*4);
      try{
        renderer.setRenderTarget(target);
        renderer.render(scene,camera);
        renderer.readRenderTargetPixels(target,0,0,5,4,pixels);
      }finally{
        renderer.setRenderTarget(previous);
        target.dispose();plane.dispose();material.dispose();
      }
      const gpuWidth=pixels[0]*256+pixels[1],gpuHeight=pixels[2]*256+pixels[3];
      const canvas=document.createElement('canvas');canvas.width=canvas.height=1;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      if(!ctx)throw new Error('CPU reference pixel sampling unavailable');
      const comparisons=[];
      for(let y=0;y<4;y++)for(let x=1;x<=4;x++){
        const px=Math.floor(width*x/5),py=Math.floor(height*(y+1)/5);
        const gpu=Array.from(pixels.slice((y*5+x)*4,(y*5+x+1)*4));
        const reference=flip=>{
          ctx.clearRect(0,0,1,1);
          ctx.drawImage(image,px,flip?height-1-py:py,1,1,0,0,1,1);
          return Array.from(ctx.getImageData(0,0,1,1).data);
        };
        comparisons.push({x:px,y:py,gpu,top:reference(false),bottom:reference(true)});
      }
      const stats=key=>{
        const opaque=comparisons.filter(c=>c.gpu[3]>=250&&c[key][3]>=250);
        return {count:opaque.length,maxError:opaque.length?Math.max(...opaque.flatMap(c=>c.gpu.map((v,i)=>Math.abs(v-c[key][i])))):255,
          distinct:new Set(opaque.map(c=>c.gpu.slice(0,3).join(','))).size};
      };
      const top=stats('top'),bottom=stats('bottom');
      const matched=[top,bottom].some(s=>s.count>=8&&s.distinct>=4&&s.maxError<=8);
      evidence.push({sourceDimensions:[width,height],gpuDimensions:[gpuWidth,gpuHeight],top,bottom,matched,comparisons,
        pass:width===4096&&height===4096&&gpuWidth===width&&gpuHeight===height&&matched});
    }
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    return {version:1,textureEvidence:evidence,pass:evidence.every(e=>e.pass),
      renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
      glVersion:gl.getParameter(gl.VERSION),userAgent:navigator.userAgent,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
      contextLost:gl.isContextLost(),at:performance.now()};
  }
  window.__jwvDeviceQA={probe};
}
