import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import { compileHtml, getExecutablePath } from './pdf.service';
import { sanitizeHtml } from '../utils/sanitize';
import { normalizePageSetup, pageSetupDimensions } from '../../../shared/pageSetup';

export interface WordLayoutNode {
  tag: string;
  text?: string;
  style: Record<string, string>;
  width: number;
  height: number;
  attributes: Record<string, string>;
  children: WordLayoutNode[];
}

/** Resolve the same stylesheet used by PDF without executing scripts or fetching resources. */
export async function readWordLayout(html: string, pageSetup?: unknown): Promise<WordLayoutNode> {
  const setup = normalizePageSetup(pageSetup);
  const compiled = compileHtml(html, undefined, setup);
  const styles = Array.from(compiled.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi), match => match[1]).join('\n');
  const body = /<body\b([^>]*)>([\s\S]*?)<\/body>/i.exec(compiled);
  const bodyClass = /class=["']([^"']*)["']/i.exec(body?.[1] || '')?.[1] || '';
  const bodyStyle = /style=["']([^"']*)["']/i.exec(body?.[1] || '')?.[1] || '';
  const browser = await puppeteer.launch({
    executablePath: await getExecutablePath(),
    args: process.platform === 'win32' ? ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] : chromium.args,
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on('request', request => { void request.abort(); });
    const dimensions = pageSetupDimensions(setup);
    await page.setViewport({ width: Math.ceil(dimensions.widthPx), height: Math.ceil(dimensions.heightPx) });
    // Style contents are inert CSS in an isolated page. All network/file requests are blocked.
    await page.setContent(`<html><head><style>${styles.replace(/<\/?(?:style|script)\b[^>]*>/gi, '')}</style></head><body>${sanitizeHtml(`<div class="${bodyClass}" style="${bodyStyle}">${body?.[2] || compiled}</div>`)}</body></html>`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    return await page.evaluate(`(() => {
      const properties = ['fontFamily','fontSize','fontWeight','fontStyle','textDecorationLine','textTransform','color','backgroundColor','verticalAlign','letterSpacing','textAlign','textIndent','lineHeight','marginTop','marginRight','marginBottom','marginLeft','paddingTop','paddingRight','paddingBottom','paddingLeft','breakBefore','breakAfter','breakInside','display','whiteSpace','borderTopStyle','borderTopWidth','borderTopColor'];
      const visit = node => {
        if (node.nodeType === 3) return { tag: '#text', text: node.nodeValue, style: {}, width: 0, height: 0, attributes: {}, children: [] };
        const computed = getComputedStyle(node);
        const rect = node.getBoundingClientRect();
        const style = Object.fromEntries(properties.map(key => [key, computed[key]]));
        const attributes = Object.fromEntries(['colspan','rowspan','start','value','class'].map(key => [key, node.getAttribute(key) || '']));
        return { tag: node.tagName.toLowerCase(), style, width: rect.width, height: rect.height, attributes, children: Array.from(node.childNodes).filter(child => child.nodeType === 1 || child.nodeType === 3).map(visit) };
      };
      return visit(document.body.firstElementChild);
    })()`) as WordLayoutNode;
  } finally { await browser.close(); }
}
