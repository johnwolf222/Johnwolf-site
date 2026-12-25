const allowedOrigins = new Set(['https://johnwolfvision.com','https://www.johnwolfvision.com']);
const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u;
const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const limit = 20_000;
const fieldLengths = {name:120,email:254,projectType:120,message:6000};
const json = (status, data, headers={}) => Response.json(data,{status,headers:{'cache-control':'no-store',...headers}});
function resendKey(config) { return config.CONTACT_RESEND_API_KEY || config.RESEND_API_KEY; }
function originAllowed(config, origin) {
 if (config.CONTACT_QA_ORIGIN) return /^https:\/\/[a-z0-9-]+\.netlify\.app$/i.test(config.CONTACT_QA_ORIGIN) && origin === config.CONTACT_QA_ORIGIN;
 return allowedOrigins.has(origin) || (config.VERCEL_ENV==='preview' && /^[a-z0-9-]+\.vercel\.app$/i.test(config.VERCEL_URL||'') && origin==='https://'+config.VERCEL_URL);
}
function allow(config) {
 return config.CONTACT_DIRECT_ENABLED==='true' && config.CONTACT_RATE_LIMIT_READY==='true'
   && resendKey(config) && config.CONTACT_INQUIRY_FROM && config.CONTACT_INQUIRY_TO;
}
async function boundedJson(request) {
 const reader=request.body?.getReader(), chunks=[];
 if(!reader) throw Error('missing body');
 let size=0;
 while(true){
  const {value,done}=await reader.read();
  if(done)break;
  size+=value.byteLength;
  if(size>limit){await reader.cancel();return null;}
  chunks.push(value);
 }
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function chooseInquiryHandler({ env=process.env, transport=globalThis.fetch }={}) {
 return async function inquiry(request){
  const ready=Boolean(allow(env));
  if(request.method==='GET') return json(200,{ready});
  if(request.method!=='POST') return json(405,{accepted:false},{allow:'GET, POST'});
  if(!ready) return json(503,{accepted:false,code:'unavailable'});
  if(!originAllowed(env, request.headers.get('origin')) ||
    (request.headers.get('sec-fetch-site') && request.headers.get('sec-fetch-site')!=='same-origin'))
    return json(403,{accepted:false,code:'origin'});
  if(request.headers.get('content-type')?.split(';')[0].toLowerCase()!=='application/json')
    return json(415,{accepted:false,code:'text_only'});
  if(Number(request.headers.get('content-length'))>limit)
    return json(413,{accepted:false,code:'too_large'});
  const key=request.headers.get('idempotency-key')||'';
  if(!uuidPattern.test(key)) return json(400,{accepted:false,code:'request_id'});
  let input;
  try{input=await boundedJson(request);}catch{return json(400,{accepted:false,code:'invalid'});}
  if(input===null)return json(413,{accepted:false,code:'too_large'});
  if(!input || Array.isArray(input) || typeof input!=='object' ||
    Object.keys(input).some(k=>!Object.hasOwn(fieldLengths,k)&&k!=='faxNumber') ||
    (input.faxNumber!==undefined&&input.faxNumber!==''))
    return json(400,{accepted:false,code:'invalid'});
  const fields={};
  for(const [field,max] of Object.entries(fieldLengths)){
   const value=typeof input[field]==='string'&&input[field].trim();
   if(!value||value.length>max||(field!=='message'&&/[\r\n\u0000]/u.test(value)))
    return json(400,{accepted:false,code:'invalid'});
   fields[field]=value;
  }
  if(!emailPattern.test(fields.email)) return json(400,{accepted:false,code:'invalid'});
  try{
   const upstream=await transport('https://api.resend.com/emails',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(6500),
    headers:{Authorization:'Bearer '+resendKey(env),'Content-Type':'application/json','Idempotency-Key':'jwv-inquiry/'+key},
    body:JSON.stringify({from:env.CONTACT_INQUIRY_FROM,to:[env.CONTACT_INQUIRY_TO],
     reply_to:fields.email,subject:'New John Wolf Vision project inquiry',
     text: 'Name: '+fields.name+'\nEmail: '+fields.email+'\nProject type: '+fields.projectType+'\n\n'+fields.message})
   });
   const receipt=upstream.ok ? await upstream.json() : null;
   if(typeof receipt?.id!=='string'||!receipt.id.trim()) return json(502,{accepted:false,code:'delivery_unconfirmed'});
   return json(202,{accepted:true});
  }catch{
   return json(502,{accepted:false,code:'delivery_unconfirmed'});
  }
 };
}

