import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';

let Reader, pending;
function loadReader() {
  if (!pending) {
    pending = import('./CaseStudyReader.jsx').then(module => {
      Reader = module.default;
      return Reader;
    }).catch(error => {
      pending = undefined;
      throw error;
    });
  }
  return pending;
}

export function warmReader() {
  if (!Reader && !pending && !navigator.connection?.saveData) {
    loadReader().catch(() => {}); // Opening the reader retries a failed warm-up.
  }
}

function Waiting({failed, onClose}) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={dialog} className="jw-case-reader" aria-label="Case studies"
    style={{border:0,borderRadius:12,padding:24,margin:'auto',width:'fit-content',
      height:'fit-content',maxWidth:'90vw',animation:'none'}}
    onCancel={event=>{event.preventDefault();onClose();}}>
    <p role="status">{failed?'Unable to load this case study. Check your connection and reload.':'Loading case study…'}</p>
    {failed && <button type="button" onClick={()=>window.location.reload()}>Reload</button>}
    <button type="button" onClick={onClose}>Close</button>
  </dialog>;
}

export default function ReaderGate(props) {
  const [View,setView] = useState(()=>Reader);
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    if (View) return;
    let active = true;
    loadReader().then(component=>{
      if (active) setView(()=>component);
    },()=>{ if (active) setFailed(true); });
    return ()=>{active=false;};
  },[View]);
  return View ? <View {...props}/> : <Waiting failed={failed} onClose={props.onClose}/>;
}
