import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const cssColorProps = new Set([
  'color','background','backgroundColor','border','borderColor','borderTop','borderTopColor',
  'borderRight','borderRightColor','borderBottom','borderBottomColor','borderLeft','borderLeftColor',
  'outline','outlineColor','boxShadow','textShadow','fill','stroke','caretColor','accentColor',
]);
const colorRe = /#[\da-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g;

function rgbOf(hex) {
  let h = hex.slice(1);
  if (h.length === 3 || h.length === 4) h = [...h.slice(0, 3)].map(c => c + c).join('');
  if (h.length === 8) h = h.slice(0, 6);
  if (h.length !== 6) return null;
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
}

function info(value) {
  const match = value.match(/#[\da-fA-F]{3,8}/);
  let rgb = match ? rgbOf(match[0]) : null;
  const alphaMatch = value.match(/rgba?\([^)]*,\s*([\d.]+)\s*\)/i);
  const alpha = alphaMatch && value.toLowerCase().startsWith('rgba') ? Number(alphaMatch[1]) : null;
  if (!rgb) {
    const channels = value.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
    if (channels) rgb = channels.slice(1, 4).map(channel => Number(channel) / 255);
  }
  if (!rgb) return { category: 'neutral', l: 1, alpha };
  const [r,g,b] = rgb, max = Math.max(r,g,b), min = Math.min(r,g,b), d = max-min;
  const l=(max+min)/2;
  let h=0;
  if (d) {
    if (max===r) h=((g-b)/d)%6;
    else if (max===g) h=(b-r)/d+2;
    else h=(r-g)/d+4;
    h=(h*60+360)%360;
  }
  const s=d===0?0:d/(1-Math.abs(2*l-1));
  if (l<.12 || s<.12) return { category:'neutral',l,alpha };
  if (h>=340 || h<15) return { category:'danger',l,alpha };
  if (h>=15 && h<68) return { category:'warning',l,alpha };
  if (h>=68 && h<165) return { category:'success',l,alpha };
  return { category:'brand',l,alpha };
}

function tokenFor(property, value) {
  const {category,l,alpha}=info(value);
  const name=property.toLowerCase();
  if (name.includes('shadow')) return 'var(--ui-shadow)';
  if (name.includes('outline') || name.includes('accent') || name.includes('caret')) return 'var(--ui-focus)';
  if (name.includes('border')) {
    if (category==='success' || category==='warning' || category==='danger') return `var(--ui-${category}-border)`;
    if (category==='brand') return 'var(--ui-border-strong)';
    return l<.18 ? 'var(--ui-border-strong)' : l>.82 ? 'var(--ui-border-subtle)' : 'var(--ui-border)';
  }
  if (name==='color' || name==='fill' || name==='stroke' || name==='caretcolor') {
    if (category==='success' || category==='warning' || category==='danger') return `var(--ui-${category}-fg)`;
    if (category==='brand') return 'var(--ui-link)';
    return l>.84 ? 'var(--ui-on-primary)' : l>.32 ? 'var(--ui-muted)' : 'var(--ui-text)';
  }
  if (category==='overlay' || (category==='neutral' && alpha !== null && alpha < .65)) return 'var(--ui-overlay)';
  if (category==='success' || category==='warning' || category==='danger') {
    if (l>.76) return `var(--ui-${category}-bg)`;
    return `var(--ui-${category}-strong)`;
  }
  if (category==='brand') return l>.72 ? 'var(--ui-selected)' : 'var(--ui-primary)';
  if (l>.94) return 'var(--ui-surface-raised)';
  if (l>.78) return 'var(--ui-canvas)';
  if (l<.17) return 'var(--ui-inverse-surface)';
  return 'var(--ui-surface-subtle)';
}

function replaceColors(value, property) {
  if (/^(?:none|transparent|currentColor|inherit)$/i.test(value.trim())) return value;
  return value.replace(colorRe, color => tokenFor(property, color));
}

function isJsxStyleAttribute(node) {
  let current=node;
  while(current) {
    if (ts.isJsxAttribute(current)) return current.name.getText()==='style';
    current=current.parent;
  }
  return false;
}

function isReferencedStyleObject(node, styleIdentifiers) {
  let current=node;
  while(current){
    if(ts.isVariableDeclaration(current)){
      return ts.isIdentifier(current.name) && styleIdentifiers.has(current.name.text);
    }
    if(ts.isFunctionLike(current) || ts.isSourceFile(current)) return false;
    current=current.parent;
  }
  return false;
}

function getTextRange(node, source) {
  const start=node.getStart(source), end=node.end;
  if (ts.isStringLiteralLike(node)) return [start+1,end-1];
  if (ts.isTemplateHead(node)||ts.isTemplateMiddle(node)) return [start+1,end-2];
  if (ts.isTemplateTail(node)) return [start+1,end-1];
  return null;
}

function filesIn(dir) {
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const file=path.join(dir,entry.name);
    return entry.isDirectory()?filesIn(file):/\.tsx$/.test(entry.name)?[file]:[];
  });
}

let changedFiles=0, changedValues=0;
for(const file of filesIn(path.join(root,'src'))){
  // This file paints source PDF content; those colors belong to the document.
  if(file.endsWith(path.join('generation','PdfTemplateGenerator.tsx'))) continue;
  const text=fs.readFileSync(file,'utf8');
  const source=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  const edits=[];
  const styleIdentifiers=new Set();
  function collectStyleReferences(node){
    if(ts.isJsxAttribute(node) && node.name.getText(source)==='style' && node.initializer && ts.isJsxExpression(node.initializer) && node.initializer.expression && ts.isIdentifier(node.initializer.expression)) styleIdentifiers.add(node.initializer.expression.text);
    ts.forEachChild(node,collectStyleReferences);
  }
  collectStyleReferences(source);
  function visit(node){
    if(ts.isPropertyAssignment(node)&&cssColorProps.has(node.name.getText(source).replace(/["']/g,''))){
      const inStyle=isJsxStyleAttribute(node) || isReferencedStyleObject(node,styleIdentifiers);
      if(inStyle){
        function visitValue(valueNode){
          const range=getTextRange(valueNode,source);
          if(range){
            const [start,end]=range, raw=text.slice(start,end);
            if(colorRe.test(raw)){
              colorRe.lastIndex=0;
              const updated=replaceColors(raw,node.name.getText(source));
              colorRe.lastIndex=0;
              if(updated!==raw){edits.push({start,end,value:updated});changedValues++;}
            }
          }
          ts.forEachChild(valueNode,visitValue);
        }
        visitValue(node.initializer);
      }
    }
    if(ts.isBinaryExpression(node) && node.operatorToken.kind===ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(node.left) && ts.isPropertyAccessExpression(node.left.expression) && node.left.expression.name.text==='style' && cssColorProps.has(node.left.name.text) && ts.isStringLiteralLike(node.right)){
      const owner=node.left.expression.expression.getText(source);
      if(owner!=='ctx' && colorRe.test(node.right.text)){
        colorRe.lastIndex=0;
        const updated=replaceColors(node.right.text,node.left.name.text);
        colorRe.lastIndex=0;
        if(updated!==node.right.text){const start=node.right.getStart(source)+1,end=node.right.end-1;edits.push({start,end,value:updated});changedValues++;}
      }
    }
    ts.forEachChild(node,visit);
  }
  visit(source);
  if(!edits.length)continue;
  edits.sort((a,b)=>b.start-a.start);
  let updated=text;
  for(const edit of edits)updated=updated.slice(0,edit.start)+edit.value+updated.slice(edit.end);
  fs.writeFileSync(file,updated,'utf8');
  changedFiles++;
}
console.log(`Updated ${changedValues} inline color values in ${changedFiles} TSX files.`);
