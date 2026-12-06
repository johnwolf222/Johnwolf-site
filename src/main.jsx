import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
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

function Contact(){
 const [status,setStatus]=useState(''),[sending,setSending]=useState(false);
 const [projectFiles,setProjectFiles]=useState([]),[fileNotice,setFileNotice]=useState('');
 const filePickerRef=useRef(null);
 const drawerRef=useRef(null),tabRef=useRef(null),dragRef=useRef(null),closeTimer=useRef(null);
 const [drawerOpen,setDrawerOpen]=useState(false),[drawerClosing,setDrawerClosing]=useState(false);
 const openDrawer=()=>{
  const dialog=drawerRef.current;
  if(!dialog||dialog.open)return;
  dialog.showModal();
  setDrawerOpen(true);setDrawerClosing(false);
  dialog.scrollTop=0;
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
 const endpoint=import.meta.env.VITE_CONTACT_ENDPOINT?.trim();
 const email=import.meta.env.VITE_CONTACT_EMAIL?.trim() || 'johnwolf.connect@gmail.com';
 const canContact=Boolean(endpoint||email);
 const submit=async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  if(sending||!canContact)return;
  const inquiry=Object.fromEntries(new FormData(form));
  if(!endpoint){
   const subject=encodeURIComponent(`Project inquiry — ${inquiry.projectType}`);
   const fileInstructions=projectFiles.length
    ? `\r\n\r\nProject files to attach (${projectFiles.length}):\r\n${projectFiles.map(file=>'- '+file.name).join('\r\n')}\r\n\r\nPlease attach these files before sending.`
    : '';
   const body=encodeURIComponent(`Name: ${inquiry.name}\r\nEmail: ${inquiry.email}\r\n\r\n${inquiry.message}${fileInstructions}`);
   window.location.href=`mailto:${email}?subject=${subject}&body=${body}`;
   setStatus(projectFiles.length
    ? 'Attach your selected files in your email app before sending. They have not been uploaded.'
    : 'Finish sending your inquiry in your email app.');
   return;
  }
  setSending(true);setStatus('');
  try{
   const hasAttachments=projectFiles.length>0;
   const payload=hasAttachments?new FormData(form):JSON.stringify(inquiry);
   if(hasAttachments){
    projectFiles.forEach(file=>payload.append('attachments',file,file.name));
   }
   // Multipart boundaries are supplied by the browser; JSON remains the
   // unchanged format for inquiries without project files.
   const headers=hasAttachments?{Accept:'application/json'}:{'Content-Type':'application/json',Accept:'application/json'};
   const response=await fetch(endpoint,{method:'POST',headers,body:payload});
   if(!response.ok)throw new Error('Delivery failed');
   setStatus(hasAttachments?'Thank you. Your inquiry and project files have been submitted.':'Thank you. Your inquiry has been submitted.');
   form.reset();setProjectFiles([]);setFileNotice('');
   if(filePickerRef.current)filePickerRef.current.value='';
  }catch{setStatus('Your inquiry could not be sent. Your details are still here so you can try again.')}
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
    <button type="button" autoFocus className="contact-drawer__close" aria-label="Close project form" onClick={closeDrawer}>×</button>
   </div>
  <form className="contact-form" onSubmit={submit} aria-busy={sending} aria-labelledby="contact-form-heading">
   <div className="contact-form__intro">
    <div className="contact-form__eyebrow"><span className="contact-form__pulse" aria-hidden="true" /> PROJECT INQUIRY</div>
    <h3 id="contact-form-heading">Start a Project</h3>
    <p>Share a little about your idea to get the conversation started.</p>
   </div>
   <div className="contact-field-pair">
    <label>Name<input name="name" autoComplete="name" required maxLength={120} placeholder="Your name"/></label>
    <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com"/></label>
   </div>
   <label>What do you have in mind?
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
   <label>Project details<textarea name="message" rows={5} required maxLength={6000} placeholder="A little about your project, goals, and timing."/></label>
   <div className="contact-files" aria-label="Project attachments">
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
     <span className="contact-files__symbol" aria-hidden="true">↑</span>
     <div className="contact-files__prompt">
      <strong>Add your project files</strong>
      <span>Drag files here, or browse your device</span>
      <span>Images, PDFs, design files or ZIP archives</span>
     </div>
     <button type="button" className="contact-files__browse"
      disabled={sending||projectFiles.length===MAX_PROJECT_FILES}
      onClick={()=>filePickerRef.current?.click()}>Choose files</button>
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
     {fileNotice||(!endpoint
      ? 'Selected files stay on your device. Attach them in your email app after it opens.'
      : 'Up to three files can be included with your submission.')}
    </p>
   </div>
   <button className="contact-submit" type="submit" disabled={sending||!canContact}>{sending?'Sending…':'Submit Project'} <span aria-hidden="true">↗</span></button>
   <p className="contact-status" role="status">{canContact ? (status || (!endpoint ? 'Opens your email app to complete sending.' : '')) : 'Project inquiries will open once a contact address is available.'}</p>
  </form>
  </dialog>
 </section>;
}


function App(){
 useEffect(() => installSectionBoundarySnap(), []);
 return <div>
  <VisualContinuity/>
  <PurpleCursor/>
  <header className="header">
   <a href="#home" className="wordmark">JOHN<span>WOLF</span><b>.</b></a>
   <nav aria-label="Main navigation">
    <a href="#home">Home</a>
    <a href="#work">Selected Work</a>
    <a href="#about">About</a>
    <a href="#contact">Contact</a>
   </nav>
  </header>
  <main id="top">
   <NewHomepage/>
   <ProjectsSequence/>
   <AboutExperience/>
   <Contact/>
  </main>
  <footer><span>JOHN WOLF © {new Date().getFullYear()}</span><a href="#home">Back to top ↑</a></footer>
 </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
