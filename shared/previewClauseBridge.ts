const escapeAttribute = (value: string): string => value
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

/** Standard inline controls for a supported clause in an iframe preview. */
export function renderInlineClauseControls(clauseId: string): string {
  return `<span class="preview-clause-actions" contenteditable="false" data-control-clause="${escapeAttribute(clauseId)}"><button type="button" data-clause-action="insert" aria-label="Insert clause after this clause">+</button><button type="button" data-clause-action="delete" aria-label="Delete this clause">Delete</button></span>`;
}

/** Shared delegated event bridge; each host still validates its own iframe source and IDs. */
export const PREVIEW_CLAUSE_BRIDGE_SCRIPT = `<script>(function(){
function sendEdit(e){
  var sub=e.target.closest('.preview-inserted-subclause');
  if(sub){var sid=sub.dataset.controlSubclause;if(sid)window.parent.postMessage({type:'preview-subclause-edit',subclauseId:sid,parentClauseId:sub.dataset.parentClause,text:sub.innerText,commit:e.type==='focusout'},'*');return}
  var t=e.target.closest('.preview-inserted-text');
  if(!t)return;
  var id=t.dataset.controlClause;
  if(id)window.parent.postMessage({type:'preview-clause-edit',clauseId:id,text:t.innerText,commit:e.type==='focusout'},'*');
}
document.addEventListener('click',function(e){
  var sb=e.target.closest('[data-subclause-action]');
  if(sb){e.preventDefault();var sc=sb.closest('[data-control-subclause]');if(sc)window.parent.postMessage({type:'preview-subclause-action',action:sb.dataset.subclauseAction,subclauseId:sc.dataset.controlSubclause,parentClauseId:sc.dataset.parentClause},'*');return}
  var b=e.target.closest('[data-clause-action]');
  if(!b)return;
  e.preventDefault();
  var c=b.closest('[data-control-clause]');
  if(c)window.parent.postMessage({type:'preview-clause-action',action:b.dataset.clauseAction,clauseId:c.dataset.controlClause},'*');
});
document.addEventListener('input',sendEdit);
document.addEventListener('focusout',sendEdit);
window.addEventListener('message',function(e){
  if(e.source!==window.parent||e.data?.type!=='preview-clause-focus')return;
  document.querySelectorAll('.preview-inserted-text,.preview-inserted-subclause').forEach(function(t){
    if((t.dataset.controlClause||t.dataset.controlSubclause)===e.data.clauseId)t.focus();
  });
});
})();</script>`;
