type Cover = 'property' | 'trust' | 'gift' | 'legacy' | 'authority' | 'folio';

/** Display-only motif. Never used for document identity, fields or eligibility. */
function coverFor(title: string): Cover {
  if (/trust/i.test(title)) return 'trust';
  if (/gift/i.test(title)) return 'gift';
  if (/\bwill\b/i.test(title)) return 'legacy';
  if (/attorney|authority/i.test(title)) return 'authority';
  if (/rent|lease|sale|property|mortgage|release/i.test(title)) return 'property';
  return 'folio';
}

/** Original abstract cover illustration, not a rendering or preview of legal content. */
export function AgreementArtwork({ title = '', className = '' }: { title?: string; className?: string }) {
  const cover = coverFor(title);
  return <div className={`agreement-art agreement-art-${cover} ${className}`} aria-hidden="true">
    <svg viewBox="0 0 600 400" fill="none" focusable="false">
      <path className="art-orbit" d="M-30 335C130 125 397 493 644 145M-10 350C154 145 415 505 662 164" />
      <circle className="art-orbit" cx="302" cy="204" r="159" />
      <path className="art-ground" d="M99 333h402" />
      <g className="art-paper-back"><path d="m182 82 233 25-24 243-233-25z" /></g>
      <g className="art-paper-front"><path d="M207 63h208v275H207z" /><path className="art-fold" d="M385 63v30h30" />
        <path className="art-hairline" d="M233 303h153M233 312h91" />
      </g>
      <g className="art-emblem">
        {cover === 'property' && <><path d="M255 256V167a52 52 0 0 1 104 0v89z" /><path d="M272 256v-87a35 35 0 0 1 70 0v87M307 133v123M254 213h105" /><path d="m238 270 69-14 69 14M238 279h138" /></>}
        {cover === 'trust' && <><path d="M252 252V162a39 39 0 0 1 78 0v90M284 252V162a39 39 0 0 1 78 0v90M252 206h110" /><path d="M252 252c27-30 83-30 110 0M252 268h110" /></>}
        {cover === 'gift' && <><path d="m247 174 61-37 61 37-61 37zM247 174v71l61 37 61-37v-71M308 211v71M276 155l62 38v71" /><path d="M309 138c-68-4-48-46-23-20l23 20Zm0 0c65-13 37-51 15-21l-15 21Z" /></>}
        {cover === 'legacy' && <><path d="M308 277V133M308 224c-50 0-54-40-54-40 48-2 54 40 54 40ZM308 192c48 0 54-40 54-40-48-2-54 40-54 40ZM308 258c48 0 54-40 54-40-48-2-54 40-54 40ZM308 162c-35-12-27-49-27-49 37 9 27 49 27 49ZM275 278h66" /></>}
        {cover === 'authority' && <><circle cx="309" cy="204" r="64" /><circle cx="309" cy="204" r="49" /><path d="m309 145 18 59-18 59-18-59zM250 204h118M309 129v17M309 263v17M234 204h17M368 204h17" /><circle cx="309" cy="204" r="8" /></>}
        {cover === 'folio' && <><path d="M254 143h105v123H254zM270 126h105v123M280 170h53M280 184h35M280 221h53M280 235h35" /><circle cx="306" cy="203" r="7" /></>}
      </g>
      <g className="art-binding"><path d="M190 79v242M198 79v242" /><circle cx="194" cy="291" r="12" /></g>
      <path className="art-spark" d="M128 127v24m-12-12h24M466 253v18m-9-9h18" />
    </svg>
    <span className="agreement-art-caption">LexDraft / {cover === 'folio' ? 'Your legal chapter' : cover === 'property' ? 'Spaces & foundations' : cover === 'trust' ? 'Continuity & care' : cover === 'gift' ? 'Meaningful beginnings' : cover === 'legacy' ? 'What matters, preserved' : 'Clarity & direction'}</span>
  </div>;
}
