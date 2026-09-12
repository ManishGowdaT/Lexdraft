import React from 'react';
import { AbsoluteFill, Composition, Img, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig, staticFile, registerRoot } from 'remotion';

const navy = '#10233f';
const blue = '#2563eb';
const scenes = [
  {title:'One controlled workspace for legal work', sub:'Draft. Review. Approve. Deliver.', duration:450, script:'LexDraft brings the legal document lifecycle into one controlled workspace, helping firms move from first draft to client-ready agreement with clarity and confidence.', image:null},
  {title:'Start with a governed template', sub:'Reusable templates. Consistent outcomes.', duration:450, script:'Begin with a reusable master template. LexDraft keeps templates, variables, versions, and document records connected so every agreement follows the firm’s process.', image:'01_manual_upload.png'},
  {title:'Manual DOCX selection', sub:'Turn existing documents into reusable templates.', duration:600, script:'Upload an existing DOCX, select the text that should become a field, create a field token, and repeat. Save the template once, then reuse it for future matters.', image:'03_manual_fields.png'},
  {title:'Guide the agreement with smart inputs', sub:'Capture the details that matter.', duration:450, script:'Use the guided agreement workflow to capture parties, property details, terms, dates, rent, deposits, and other clauses while seeing the agreement update in real time.', image:'02_manual_select.png'},
  {title:'Control lawyer permissions', sub:'Firm-level control over invitations and downloads.', duration:450, script:'Partners can decide which lawyers may invite clients and download agreements. Clear permission controls keep access aligned with firm policy.', image:'04_permissions.png'},
  {title:'Secure client review', sub:'Verify first. Reveal the agreement second.', duration:450, script:'When a document is sent for review, the client receives a secure link. The client verifies the registered security code before the agreement and decision actions are shown.', image:'05_security_code.png'},
  {title:'Make decisions with an audit trail', sub:'Approve clearly. Reject with context.', duration:450, script:'Clients can approve, or reject with a reason. The decision, status, notifications, and audit history stay connected to the same document workflow.', image:'07_rejection_reason.png'},
  {title:'Keep the workflow moving', sub:'See what needs attention next.', duration:450, script:'Workflow Kanban makes the next action visible. Partners can monitor review, approval, rejection, and revision states without losing the document context.', image:'06_lawyer_limit.png'},
  {title:'LexDraft', sub:'A clearer way to move legal work forward.', duration:450, script:'From template to final agreement, LexDraft gives legal teams a more consistent, secure, and reviewable way to work. Explore the workspace and start your next document.', image:null},
];

const totalFrames = scenes.reduce((sum, scene) => sum + scene.duration, 0);

function Fade({children, delay=0}:{children:React.ReactNode;delay?:number}) {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig();
  const opacity = interpolate(frame, [delay, delay+18], [0,1], {extrapolateLeft:'clamp',extrapolateRight:'clamp'});
  const y = interpolate(frame, [delay, delay+24], [24,0], {extrapolateLeft:'clamp',extrapolateRight:'clamp'});
  return <div style={{opacity,translate:`0px ${y}px`}}>{children}</div>;
}

function Brand() { return <div style={{display:'flex',alignItems:'center',gap:14,fontWeight:800,fontSize:26,letterSpacing:-1}}><div style={{width:40,height:40,borderRadius:12,background:blue,display:'grid',placeItems:'center',color:'#fff'}}>L</div>LexDraft</div>; }

function Scene({scene,index}:{scene:typeof scenes[number];index:number}) {
  const frame = useCurrentFrame(); const {fps} = useVideoConfig();
  const progress = interpolate(frame,[0,scene.duration],[0,100],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
  const pulse = spring({frame, fps, config:{damping:18,stiffness:80}});
  return <AbsoluteFill style={{background:'#f7f9fc',fontFamily:'Arial, sans-serif',color:navy,padding:'64px 82px',boxSizing:'border-box'}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><Brand/><div style={{fontSize:16,color:'#667085'}}>LEXDRAFT PRODUCT DEMO · {String(index+1).padStart(2,'0')}</div></div>
    <div style={{display:'flex',gap:70,alignItems:'center',flex:1}}>
      <div style={{width:scene.image?'38%':'70%'}}><Fade><div style={{fontSize:18,color:blue,fontWeight:700,letterSpacing:1.2,textTransform:'uppercase',marginBottom:20}}>Legal work, made clear</div><h1 style={{fontSize:60,lineHeight:1.04,letterSpacing:-2.5,margin:'0 0 22px',maxWidth:700}}>{scene.title}</h1><p style={{fontSize:27,lineHeight:1.25,color:'#53657d',margin:0,maxWidth:650}}>{scene.sub}</p><div style={{marginTop:42,width:160,height:7,borderRadius:8,background:'#dbe6ff',overflow:'hidden'}}><div style={{width:`${progress}%`,height:'100%',background:blue}}/></div></Fade></div>
      {scene.image ? <Fade delay={12}><div style={{width:'62%',height:590,borderRadius:24,background:'#fff',boxShadow:'0 24px 60px rgba(16,35,63,.16)',padding:14,boxSizing:'border-box',scale:pulse}}><Img src={staticFile(scene.image)} style={{width:'100%',height:'100%',objectFit:'contain',borderRadius:15}}/></div></Fade> : <div style={{width:360,height:360,borderRadius:'50%',background:'radial-gradient(circle at 35% 30%, #bcd2ff, #2563eb 52%, #10233f)',boxShadow:'0 30px 80px rgba(37,99,235,.28)',scale:pulse,opacity:.95}}/>}
    </div>
    <div style={{borderTop:'1px solid #d9e2ec',paddingTop:18,display:'flex',justifyContent:'space-between',fontSize:15,color:'#667085'}}><span>Secure document lifecycle</span><span>Templates · Review · Workflow</span></div>
    <div style={{position:'absolute',left:82,right:82,bottom:72,fontSize:0}}><div style={{height:3,background:'#e5eaf1'}}><div style={{width:`${progress}%`,height:3,background:blue}}/></div></div>
  </AbsoluteFill>;
}

export function LexDraftDemo() { let from=0; return <AbsoluteFill>{scenes.map((scene,index)=>{const start=from; from+=scene.duration; return <Sequence key={scene.title} from={start} durationInFrames={scene.duration}><Scene scene={scene} index={index}/></Sequence>;})}</AbsoluteFill>; }

export const Root = () => <><Composition id="LexDraftDemo" component={LexDraftDemo} durationInFrames={totalFrames} fps={30} width={1920} height={1080}/></>;
registerRoot(Root);
