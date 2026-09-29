import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const prefixes = ['placeholder', 'decoration', 'outline', 'accent', 'caret', 'divide', 'shadow', 'stroke', 'border', 'ring', 'fill', 'from', 'via', 'text', 'bg', 'to'];
const utilityRe = new RegExp(`^((?:(?:[\\w-]+|\\[[^\\]]+\\]):)*?)(${prefixes.join('|')})-(.+)$`);
const tokenRe = /(?<![\w-])((?:(?:[\w-]+|\[[^\]]+\]):)*(?:placeholder|decoration|outline|accent|caret|divide|shadow|stroke|border|ring|fill|from|via|text|bg|to)-[^\s"'`<>{}]+)/g;
const palette = new Set(['slate','gray','zinc','stone','neutral','red','rose','pink','fuchsia','purple','violet','indigo','blue','sky','cyan','teal','emerald','green','lime','yellow','amber','orange']);
const neutral = new Set(['slate','gray','zinc','stone','neutral']);
const danger = new Set(['red','rose']);
const success = new Set(['green','emerald','lime']);
const warning = new Set(['yellow','amber','orange']);
const brand = new Set(['blue','sky','cyan','teal','indigo','violet','purple','pink','fuchsia']);
const semanticNames = ['canvas-white','paper-white','ink-black','paper-mist','ash','smoke','pebble','midnight-ink','charcoal','graphite','steel','fog','silver','electric-blue','deep-sapphire','soft-mint','vivid-green','tangerine','lavender','primary-action-fill'];

function rgbOf(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3 || h.length === 4) h = [...h.slice(0, 3)].map(x => x + x).join('');
  if (h.length === 8) h = h.slice(0, 6);
  if (h.length !== 6) return null;
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
}

function hueInfo(hex) {
  const rgb = rgbOf(hex);
  if (!rgb) return { h: 0, s: 0, l: 1 };
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h, s, l };
}

function categoryFor(value) {
  const lower = value.toLowerCase();
  if (lower.includes('success') || lower.includes('vivid-green') || lower.includes('soft-mint')) return 'success';
  if (lower.includes('warning') || lower.includes('amber') || lower.includes('tangerine')) return 'warning';
  if (lower.includes('danger') || lower.includes('error') || lower.includes('rose') || lower.includes('red') || lower.includes('lavender')) return 'danger';
  if (lower.includes('cyan') || lower.includes('blue') || lower.includes('teal') || lower.includes('sapphire') || lower.includes('indigo')) return 'brand';
  if (/#[0-9a-f]{3,8}/i.test(value)) {
    const { h, s } = hueInfo(value.match(/#[0-9a-f]{3,8}/i)[0]);
    if (s < .12) return 'neutral';
    if (h >= 340 || h < 18) return 'danger';
    if (h >= 15 && h < 68) return 'warning';
    if (h >= 68 && h < 165) return 'success';
    return 'brand';
  }
  return 'neutral';
}

function semanticFor(part, category, shade, opacity, variant, context, value, wholeString) {
  const isDark = variant.includes('dark:') || context === 'dark';
  const isLight = context === 'light';
  if (category === 'danger' || category === 'success' || category === 'warning') {
    if (part === 'bg') {
      const kind = category;
      const strong = shade !== null ? (shade >= 400 && (opacity === null || opacity >= 40)) : (opacity === null && hueInfo(value).l < .70);
      return `ui-${kind}-${strong ? 'strong' : 'bg'}`;
    }
    if (part === 'text' || part === 'placeholder') return `ui-${category}-fg`;
    if (part === 'border' || part === 'divide') return `ui-${category}-border`;
    if (part === 'ring' || part === 'outline' || part === 'accent' || part === 'caret') return 'ui-focus';
    if (part === 'fill' || part === 'stroke') return `ui-${category}-fg`;
    if (part === 'shadow') return 'ui-shadow';
    if (['from','via','to'].includes(part)) return `ui-${category}-bg`;
  }
  if (category === 'brand') {
    if (part === 'bg') {
      if (shade !== null && shade >= 400 && (opacity === null || opacity >= 40)) return 'ui-primary';
      if (shade === null && opacity === null && hueInfo(value).l < .58) return 'ui-primary';
      return 'ui-selected';
    }
    if (part === 'text' || part === 'placeholder') {
      if (shade !== null && shade < 400) return 'ui-link';
      if (shade === null && hueInfo(value).l > .82) return 'ui-on-primary';
      return 'ui-link';
    }
    if (part === 'border' || part === 'divide') return 'ui-border-strong';
    if (part === 'ring' || part === 'outline' || part === 'accent' || part === 'caret') return 'ui-focus';
    if (part === 'fill' || part === 'stroke') return 'ui-teal';
    if (part === 'shadow') return 'ui-shadow';
    if (['from','via','to'].includes(part)) return 'ui-selected';
  }
  if (part === 'bg') {
    if (value === 'white') return isDark ? 'ui-primary' : 'ui-surface-raised';
    if (value === 'canvas-white') return 'ui-surface-raised';
    if (value === 'paper-white') return isDark ? 'ui-primary' : 'ui-surface-raised';
    if (value === 'black' || value === 'ink-black') return 'ui-primary';
    if (value.includes('paper-mist')) return 'ui-surface-subtle';
    if (!isDark && shade !== null && shade >= 500 && opacity === null && /(?:^|\s)(?:[\w-]+:)*text-[^\s]*white(?:\/\d+)?(?:\s|$)/i.test(wholeString)) return 'ui-primary';
    if (shade !== null && shade >= 800 && opacity !== null) return isDark ? 'ui-surface-strong' : 'ui-overlay';
    if (isDark && shade !== null && shade >= 900) return 'ui-canvas';
    if (isDark && shade !== null && shade >= 700) return 'ui-surface-strong';
    if (shade !== null) {
      if (shade >= 900) return isDark ? 'ui-canvas' : 'ui-primary';
      if (shade >= 700) return 'ui-surface-strong';
      if (shade >= 200) return 'ui-surface-subtle';
      return 'ui-surface';
    }
    const luminance = hueInfo(value).l;
    if (luminance > .88) return isLight ? 'ui-canvas' : 'ui-surface-raised';
    if (luminance < .16) return isDark ? 'ui-canvas' : 'ui-primary';
    if (luminance < .38) return 'ui-surface-strong';
    return 'ui-surface-subtle';
  }
  if (part === 'text' || part === 'placeholder') {
    if (value === 'white') return context === 'dark' || isDark ? 'ui-text' : 'ui-on-primary';
    if (value === 'paper-white') return context === 'dark' || isDark ? 'ui-text' : 'ui-on-primary';
    if (value === 'black' || value === 'ink-black') return 'ui-text';
    if (value.includes('fog') || value.includes('steel') || value.includes('graphite')) return 'ui-muted';
    if (shade !== null && shade <= 300) return 'ui-muted';
    if (shade !== null && shade <= 600) return 'ui-muted';
    if (shade !== null) return 'ui-text';
    const luminance = hueInfo(value).l;
    return luminance > .82 ? 'ui-on-primary' : luminance > .50 ? 'ui-muted' : 'ui-text';
  }
  if (part === 'border' || part === 'divide') {
    if (shade !== null && shade <= 200) return 'ui-border-subtle';
    if (shade !== null && shade >= 700) return 'ui-border-strong';
    if (value.includes('ash') || value.includes('smoke') || value.includes('pebble')) return 'ui-border-subtle';
    if (value.includes('transparent')) return 'transparent';
    return 'ui-border';
  }
  if (part === 'ring' || part === 'outline' || part === 'accent' || part === 'caret') return 'ui-focus';
  if (part === 'shadow') return 'ui-shadow';
  if (part === 'fill' || part === 'stroke') return 'ui-text';
  if (['from','via','to'].includes(part)) return 'ui-surface-subtle';
  return null;
}

function parseSemanticValue(value) {
  let opacity = null;
  const slash = value.match(/\/(\d{1,3})$/);
  if (slash) { opacity = Number(slash[1]); value = value.slice(0, -slash[0].length); }
  if (value.startsWith('[') && value.endsWith(']')) {
    const raw = value.slice(1, -1);
    const varName = raw.match(/--([\w-]+)/)?.[1] || '';
    const family = semanticNames.find(name => varName.endsWith(name));
    if (family) value = family;
    else if (raw.startsWith('#')) value = raw;
    else if (/^(?:rgb|hsl|color):/i.test(raw)) value = raw;
    else return null;
    return { family: null, shade: null, opacity, value };
  }
  if (['white','black','transparent','current','inherit'].includes(value)) return { family: null, shade: null, opacity, value };
  if (value === 'blush-peach') return { family: 'amber', shade: 100, opacity, value };
  if (value === 'sienna-brown') return { family: 'amber', shade: 700, opacity, value };
  const appName = semanticNames.find(name => value === name || value.startsWith(name + '-'));
  if (appName) return { family: null, shade: null, opacity, value: appName };
  const m = value.match(/^([a-z]+)-(\d{2,3})$/);
  if (m && palette.has(m[1])) return { family: m[1], shade: Number(m[2]), opacity, value };
  return null;
}

function mapToken(token, wholeString, context) {
  const match = token.match(utilityRe);
  if (!match) return token;
  const [, variantsText, part, rawValue] = match;
  const variants = variantsText || '';
  const parsed = parseSemanticValue(rawValue);
  if (!parsed) return token;
  if (parsed.value === 'transparent' || parsed.value === 'current' || parsed.value === 'inherit') return token;
  if (parsed.value.startsWith('ui-')) return token;
  let category = parsed.family && danger.has(parsed.family) ? 'danger'
    : parsed.family && success.has(parsed.family) ? 'success'
    : parsed.family && warning.has(parsed.family) ? 'warning'
    : parsed.family && brand.has(parsed.family) ? 'brand'
    : parsed.family && neutral.has(parsed.family) ? 'neutral'
    : categoryFor(parsed.value);
  const isSolidFill = /(?:^|\s)(?:(?:[\w-]+:)*bg-(?:[\w-]+-)?(?:[4-9]\d\d|\[#(?:0[0-9a-f]{5}|[1-9][0-9a-f]{5})\]))(?:\s|$)/i.test(wholeString);
  let mapped;
  if ((part === 'text' || part === 'placeholder') && parsed.value === 'ink-black' && variants.includes('dark:') && /(?:^|\s)dark:bg-(?:paper-white|white)(?:\s|$)/.test(wholeString)) {
    mapped = 'ui-on-primary';
  } else if ((part === 'text' || part === 'placeholder') && parsed.value === 'white') {
    const backgrounds = [...wholeString.matchAll(/(?<![\w-])((?:(?:[\w-]+|\[[^\]]+\]):)*bg-[^\s"'`<>{}]+)/g)].map(match => match[1]);
    const requestedTheme = variants.includes('dark:') ? 'dark' : variants.includes('light:') ? 'light' : 'shared';
    const ranked = backgrounds.map(background => {
      const parsedBackground = mapParts(background);
      if (!parsedBackground) return null;
      const [bgVariants, bgPart, bgValue] = parsedBackground;
      const parsedColor = parseSemanticValue(bgValue);
      if (!parsedColor) return null;
      const bgCategory = parsedColor.family && danger.has(parsedColor.family) ? 'danger'
        : parsedColor.family && success.has(parsedColor.family) ? 'success'
        : parsedColor.family && warning.has(parsedColor.family) ? 'warning'
        : parsedColor.family && brand.has(parsedColor.family) ? 'brand'
        : parsedColor.family && neutral.has(parsedColor.family) ? 'neutral'
        : categoryFor(parsedColor.value);
      const theme = bgVariants.includes('dark:') ? 'dark' : bgVariants.includes('light:') ? 'light' : 'shared';
      const status = ['danger','success','warning'].includes(bgCategory) ? bgCategory : null;
      const solidBrand = bgCategory === 'brand' && (parsedColor.shade === null ? hueInfo(parsedColor.value).l < .58 : parsedColor.shade >= 400 && (parsedColor.opacity === null || parsedColor.opacity >= 40));
      const solidNeutral = bgCategory === 'neutral' && (parsedColor.value === 'black' || parsedColor.value === 'ink-black' || (theme === 'dark' && ['white','paper-white'].includes(parsedColor.value)) || (theme !== 'dark' && parsedColor.shade !== null && parsedColor.shade >= 500));
      const role = status || (solidBrand || solidNeutral ? 'primary' : null);
      const score = theme === requestedTheme ? 3 : theme === 'shared' ? 2 : 0;
      return { role, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
    const backgroundRole = ranked.find(item => item.role && item.score > 0)?.role;
    if (backgroundRole === 'danger' || backgroundRole === 'success' || backgroundRole === 'warning') mapped = `ui-on-${backgroundRole}`;
    else if (backgroundRole === 'primary' || (context !== 'dark' && !variants.includes('dark:'))) mapped = 'ui-on-primary';
    else mapped = 'ui-text';
  } else {
    mapped = semanticFor(part, category, parsed.shade, parsed.opacity, variants, context, parsed.value, wholeString);
  }
  if (part === 'bg' && (category === 'brand' || category === 'neutral') && mapped === 'ui-primary' && /(?:^|:)hover:|(?:^|:)active:/.test(variants)) mapped = 'ui-primary-hover';
  if (!mapped) return token;
  const alpha = parsed.opacity === null ? '' : `/${parsed.opacity}`;
  return `${variants}${part}-${mapped}${alpha}`;
}

function mapParts(token) {
  const match = token.match(utilityRe);
  return match ? [match[1] || '', match[2], match[3]] : null;
}

function isThemeCondition(expression) {
  const text = expression.getText().replace(/\s+/g, ' ');
  return /\bisDark\b|\btheme\s*===?\s*['"]dark['"]|['"]dark['"]\s*===?\s*theme/.test(text);
}

function themeContext(node, sourceFile) {
  let current = node;
  while (current && current !== sourceFile) {
    const parent = current.parent;
    if (parent && ts.isConditionalExpression(parent) && isThemeCondition(parent.condition)) {
      if (current.pos >= parent.whenTrue.pos && current.end <= parent.whenTrue.end) return 'dark';
      if (current.pos >= parent.whenFalse.pos && current.end <= parent.whenFalse.end) return 'light';
    }
    current = parent;
  }
  return 'shared';
}

function contentRange(node, sourceFile) {
  const start = node.getStart(sourceFile), end = node.end;
  if (ts.isStringLiteralLike(node)) return [start + 1, end - 1];
  if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node)) return [start + 1, end - 2];
  if (ts.isTemplateTail(node)) return [start + 1, end - 1];
  return null;
}

function isClassAttribute(node) {
  let current = node;
  while (current) {
    if (ts.isJsxAttribute(current)) return current.name.getText() === 'className';
    current = current.parent;
  }
  return false;
}

function collectFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? collectFiles(full) : /\.(tsx|jsx)$/.test(entry.name) ? [full] : [];
  });
}

let changedFiles = 0, changedTokens = 0;
for (const file of collectFiles(path.join(root, 'src'))) {
  const text = fs.readFileSync(file, 'utf8');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  function visit(node) {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const range = contentRange(node, source);
      if (range) {
        const [start, end] = range;
        const raw = text.slice(start, end);
        const inClass = isClassAttribute(node);
        if ((inClass || (raw.length < 400 && !raw.includes('<'))) && tokenRe.test(raw)) {
          tokenRe.lastIndex = 0;
          const context = themeContext(node, source);
          const replaced = raw.replace(tokenRe, (_all, token) => {
            const mapped = mapToken(token, raw, context);
            if (mapped !== token) changedTokens++;
            return mapped;
          });
          tokenRe.lastIndex = 0;
          if (replaced !== raw) edits.push({ start, end, value: replaced });
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (!edits.length) continue;
  edits.sort((a, b) => b.start - a.start);
  let updated = text;
  for (const edit of edits) updated = updated.slice(0, edit.start) + edit.value + updated.slice(edit.end);
  fs.writeFileSync(file, updated, 'utf8');
  changedFiles++;
}
console.log(`Updated ${changedTokens} color utilities in ${changedFiles} TSX files.`);
