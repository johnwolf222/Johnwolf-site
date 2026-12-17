import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createPortal} from 'react-dom';
import './style.css';
import './ContactCard.css';
import {MAX_PROJECT_FILES,mergeProjectFiles,formatProjectFileSize} from './contact-file-utils.js';
import NewHomepage from './NewHomepage.jsx';
import ProjectsSequence from './ProjectsSequence.jsx';
import VisualContinuity from './VisualContinuity.jsx';
import AboutExperience from './AboutExperience.jsx';
import { installSectionBoundarySnap } from './about/section-boundary-snap.js';

function PurpleCursor(){
 useEffect(()=>{
  const html=document.documentElement;
  const point=event=>html.classList.toggle('purple-native-cursor',event.pointerType==='mouse');
  document.addEventListener('pointerover',point,{passive:true});
  return()=>{
   html.classList.remove('purple-native-cursor');
   document.removeEventListener('pointerover',point);
  };
 },[]);
 return null;
}
// Client-friendly groupings of the services already presented across About.
// Native optgroups keep keyboard, screen-reader and phone pickers accessible.
const contactProjectGroups = [
 [
  "Branding & strategy",
  [
   "Logo design",
   "Brand identity",
   "Brand strategy",
   "Brand evaluation",
   "Concept development",
   "Design systems",
   "Creative direction"
  ]
 ],
 [
  "Web & product",
  [
   "Website design",
   "Website development",
   "UI/UX design",
   "Product design",
   "Product research",
   "Digital prototyping",
   "AI prompt development"
  ]
 ],
 [
  "Visual & print",
  [
   "Visual design",
   "Illustration",
   "Packaging design",
   "Stationery design",
   "Print design & prepress",
   "Typography",
   "Marketing collateral",
   "Art direction"
  ]
 ],
 [
  "Content & consulting",
  [
   "Content creation",
   "Content guidelines",
   "Visual storytelling",
   "Creative consulting"
  ]
 ]
];

const contactServices = [
 ['Logo design', 'A distinctive mark for a new business or a brand ready for a refresh, with versions that work across print and digital.'],
 ['Brand identity', 'A visual system that brings your logo, color, typography, and imagery together, with guidelines your team can use.'],
 ['Websites', 'A responsive website that presents your work or business clearly and makes it easy for visitors to take the next step.'],
];

function ContactIcon({kind}){
 const paths={
  name:<><circle cx="12" cy="7" r="4"/><path d="M3 21v-2a7 7 0 0 1 7-7h4a7 7 0 0 1 7 7v2"/></>,
  email:<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></>,
  type:<><path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/></>,
  message:<><path d="m4 15 12-12 5 5L9 20l-6 1zM13 6l5 5"/></>,
  attach:<path d="M20 11 11 20a6 6 0 0 1-8-8l10-10a4 4 0 0 1 6 6L9 18a2 2 0 0 1-3-3l9-9"/>,
 };
 return <svg className="contact-field__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[kind]}</svg>;
}

function Contact(){
 const [status,setStatus]=useState(''),[sending,setSending]=useState(false);
 const [projectFiles,setProjectFiles]=useState([]),[fileNotice,setFileNotice]=useState('');
 const filePickerRef=useRef(null),pendingInquiry=useRef(null);
 const [directReady,setDirectReady]=useState(false);

 const drawerRef=useRef(null),tabRef=useRef(null),dragRef=useRef(null),closeTimer=useRef(null);
 const [drawerOpen,setDrawerOpen]=useState(false),[drawerClosing,setDrawerClosing]=useState(false);
 useEffect(()=>{
  if(!drawerOpen || import.meta.env.VITE_CONTACT_DIRECT_ENABLED!=='true')return;
  const ctrl=new AbortController();
  const timeout=setTimeout(()=>ctrl.abort(),3000);
  fetch('/api/project-inquiry',{headers:{Accept:'application/json'},signal:ctrl.signal,cache:'no-store'})
   .then(r=>r.ok?r.json():null).then(data=>{if(!ctrl.signal.aborted)setDirectReady(data?.ready===true);})
   .catch(()=>{}).finally(()=>clearTimeout(timeout));
  return()=>{ctrl.abort();clearTimeout(timeout);setDirectReady(false);};
 },[drawerOpen]);
 const openDrawer=()=>{
  const dialog=drawerRef.current;
  if(!dialog||dialog.open)return;
  dialog.showModal();
  setDrawerOpen(true);setDrawerClosing(false);
  dialog.querySelector('.contact-form__body')?.scrollTo(0,0);
  dialog.querySelector('#contact-form-heading')?.focus({preventScroll:true});
 };
 const finishClose=()=>{
  clearTimeout(closeTimer.current);
  drawerRef.current?.close();
  setDrawerOpen(false);setDrawerClosing(false);
  tabRef.current?.focus({preventScroll:true});
 };
 const closeDrawer=()=>{
  if(!drawerRef.current?.open||drawerClosing)return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){finishClose();return;}
  setDrawerClosing(true);
  closeTimer.current=window.setTimeout(finishClose,320);
 };
 useEffect(()=>()=>clearTimeout(closeTimer.current),[]);
 const onTabDown=event=>{
  if(!event.isPrimary||event.button!==0)return;
  dragRef.current={id:event.pointerId,x:event.clientX,y:event.clientY};
  event.currentTarget.setPointerCapture(event.pointerId);
 };
 const onTabUp=event=>{
  const start=dragRef.current;dragRef.current=null;
  if(!start||start.id!==event.pointerId)return;
  const rise=start.y-event.clientY;
  if(rise>=32&&rise>Math.abs(start.x-event.clientX))openDrawer();
 };
 const addProjectFiles=incoming=>{
  const result=mergeProjectFiles(projectFiles,incoming);
  setProjectFiles(result.files);
  setFileNotice(result.error);
 };
 const removeProjectFile=index=>{
  setProjectFiles(current=>current.filter((_,item)=>item!==index));
  setFileNotice('');
 };
 const endpoint=directReady&&projectFiles.length===0?'/api/project-inquiry':null;
 const email=import.meta.env.VITE_CONTACT_EMAIL?.trim() || 'johnwolf.connect@gmail.com';
 const canContact=Boolean(endpoint||email);
 const submit=async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  if(sending||!canContact)return;
  const inquiry=Object.fromEntries(new FormData(form));
  if(inquiry.faxNumber && !endpoint)return;
  if(!endpoint){
   const subject=encodeURIComponent(`Project inquiry — ${inquiry.projectType}`);
   const fileInstructions=projectFiles.length
    ? `\r\n\r\nProject files to attach (${projectFiles.length}):\r\n${projectFiles.map(file=>'- '+file.name).join('\r\n')}\r\n\r\nPlease attach these files before sending.`
    : '';
   const body=encodeURIComponent(`Name: ${inquiry.name}\r\nEmail: ${inquiry.email}\r\n\r\n${inquiry.message}${fileInstructions}`);
   window.location.href=`mailto:${email}?subject=${subject}&body=${body}`;
   setStatus(projectFiles.length
    ? 'Not sent yet. Attach your selected files in the email draft, then send it.'
    : 'Not sent yet. Send the draft from your email app.');
   return;
  }
  setSending(true);setStatus('');
  try{
   const body=JSON.stringify(inquiry);
   if(pendingInquiry.current?.body!==body)pendingInquiry.current={body,key:crypto.randomUUID()};
   const headers={'Content-Type':'application/json',Accept:'application/json','Idempotency-Key':pendingInquiry.current.key};
   const response=await fetch(endpoint,{method:'POST',headers,body,signal:AbortSignal.timeout(9000)});
   const receipt=await response.json();
   if(response.status!==202||receipt.accepted!==true)throw new Error('Delivery unconfirmed');
   pendingInquiry.current=null;
   setStatus('Thanks. The email service accepted your inquiry for delivery.');
   form.reset();setProjectFiles([]);setFileNotice('');
   if(filePickerRef.current)filePickerRef.current.value='';
  }catch{setStatus('We couldn’t confirm your inquiry was sent. Your details are still here so you can retry.')}
  finally{setSending(false)}
 };
 return <section id="contact" className="contact-section" aria-labelledby="contact-heading">
  <div className="contact-copy"><span className="kicker">LET’S WORK TOGETHER</span><h2 id="contact-heading">An idea worth<br/><i>bringing to life.</i></h2><p>Tell me what you’re building, what you need, and when you’d like to launch.</p>
   <div className="contact-explore" aria-label="Explore ways to work together">
    {contactServices.map(([label,description])=><details key={label} className="contact-explore-option"><summary>{label}<span aria-hidden="true">+</span></summary><div className="contact-explore-reveal"><p>{description}</p></div></details>)}
   </div>
  </div>
  <button ref={tabRef} type="button" className="contact-drawer-tab" aria-haspopup="dialog"
   aria-expanded={drawerOpen} aria-controls="contact-project-drawer"
   onClick={openDrawer} onPointerDown={onTabDown} onPointerUp={onTabUp}
   onPointerCancel={()=>{dragRef.current=null;}}>
   <span className="contact-drawer-tab__chevrons" aria-hidden="true"/>
   {'Start a Project'}
   <span className="contact-drawer-tab__chevrons" aria-hidden="true"/>
  </button>
  <dialog ref={drawerRef} id="contact-project-drawer" className={'contact-drawer'+(drawerClosing?' is-closing':'')}
   aria-labelledby="contact-form-heading" onCancel={event=>{event.preventDefault();closeDrawer();}}>
   <div className="contact-drawer__top">
    <span className="contact-drawer__grip" aria-hidden="true"/>
    <button type="button" className="contact-drawer__close" aria-label="Close project form" onClick={closeDrawer}>×</button>
   </div>
  <form className="contact-form" onSubmit={submit} aria-busy={sending} aria-labelledby="contact-form-heading">
   <div className="contact-form__body">
   <div className="contact-form__intro">
    <h3 id="contact-form-heading" tabIndex={-1}>Start a Project</h3>
    <p>Tell me about your vision. I’ll be in touch to explore the details.</p>
   </div>
   <div className="contact-field-pair">
    <label className="contact-field"><span className="contact-field__sr">Name</span><ContactIcon kind="name"/><input name="name" autoComplete="name" required maxLength={120} placeholder="Name"/></label>
    <label className="contact-field"><span className="contact-field__sr">Email</span><ContactIcon kind="email"/><input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="Email"/></label>
   </div>
   <label className="contact-field"><span className="contact-field__sr">Project Type</span><ContactIcon kind="type"/>
    <select name="projectType" defaultValue="" required>
     <option value="" disabled>Select a project type</option>
     {contactProjectGroups.map(([group, options]) =>
      <optgroup key={group} label={group}>
       {options.map(option => <option key={option} value={option}>{option}</option>)}
      </optgroup>
     )}
     <option value="Something else">Something else</option>
    </select>
   </label>
   <label className="contact-field contact-field--message"><span className="contact-field__title"><ContactIcon kind="message"/>Project Details</span><textarea name="message" rows={3} required maxLength={6000} placeholder="Share your goals, ideas, timeline, or anything else you’d like me to know…"/></label>
   <input type="text" name="faxNumber" autoComplete="off" hidden tabIndex={-1}/>
   {endpoint?<p className="contact-files__help">This sends your contact details and project message for John Wolf Vision to respond. Don’t include sensitive information. Send any files separately by email.</p>:<div className="contact-files" aria-label="Project attachments">
    <div className="contact-files__header">
     <span className="contact-files__label">Project files <span>(optional)</span></span>
     <span className="contact-files__count">{projectFiles.length} / {MAX_PROJECT_FILES}</span>
    </div>
    <div className="contact-files__dropzone"
      onDragOver={event=>event.preventDefault()}
      onDrop={event=>{event.preventDefault();addProjectFiles(event.dataTransfer.files);}}>
     <input ref={filePickerRef} className="contact-files__input" type="file" multiple tabIndex={-1}
       aria-label="Select up to three project files"
       onChange={event=>{addProjectFiles(event.target.files);event.target.value='';}}/>
     <button type="button" className="contact-files__browse"
      disabled={sending||projectFiles.length===MAX_PROJECT_FILES}
      onClick={()=>filePickerRef.current?.click()}>
      <ContactIcon kind="attach"/>
      <span className="contact-files__prompt"><strong>Add Attachments (Optional)</strong><span>Drag &amp; drop files here or click to browse</span></span>
     </button>
    </div>
    {projectFiles.length>0&&<ul className="contact-files__selected" aria-label="Selected project files">
     {projectFiles.map((file,index)=><li key={file.name+'-'+file.size+'-'+file.lastModified}>
      <span className="contact-files__file-name" title={file.name}>{file.name}</span>
      <span className="contact-files__file-size">{formatProjectFileSize(file.size)}</span>
      <button type="button" disabled={sending} onClick={()=>removeProjectFile(index)}
       aria-label={'Remove '+file.name} title="Remove file">×</button>
     </li>)}
    </ul>}
    <p className={'contact-files__help'+(fileNotice?' contact-files__help--error':'')} aria-live="polite">
     {fileNotice||'Selected files stay on your device. Attach them in your email app after it opens.'}
    </p>
   </div>}
   </div>
   <div className="contact-form__action">
   <button className="contact-submit" type="submit" disabled={sending||!canContact} aria-describedby="contact-submit-status">{sending?'Sending…':endpoint?'Submit Project':'Open email draft'}</button>
   <p className="contact-status" id="contact-submit-status" role="status">{canContact ? (status || (!endpoint ? 'This site won’t send your inquiry or files. Attach any files in your email draft, then send it.' : '')) : 'Project inquiries will open once a contact address is available.'}</p>
   </div>
  </form>
  </dialog>
 </section>;
}


function App(){
 useEffect(() => installSectionBoundarySnap(), []);
 return <div>
  <VisualContinuity/>
  <PurpleCursor/>
  {createPortal(<header className="header">
   <a href="#top" className="wordmark">JOHN<span>WOLF</span><b>.</b></a>
   <nav aria-label="Main navigation">
    <a href="#top">Home</a>
    <a href="#work">Work</a>
    <a href="#about">About</a>
    <a href="#about-tools">Tools</a>
    <a href="#contact">Contact</a>
   </nav>
  </header>, document.body)}
  <main id="top">
   <NewHomepage/>
   <ProjectsSequence/>
   <AboutExperience/>
   <Contact/>
  </main>
  <footer><span>JOHN WOLF © {new Date().getFullYear()}</span><a href="#top">Back to top ↑</a></footer>
 </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
