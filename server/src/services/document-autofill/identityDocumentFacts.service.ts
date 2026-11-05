import type { ExtractedDocument } from './documentExtractionPipeline.service';

export interface IdentityDocumentBlock {
  text: string;
  source: { kind: 'line'; line: number };
  sourceExcerpt: string;
}

const personName = (value: string) => /^[A-Za-z][A-Za-z .'-]{1,99}$/.test(value)
  && !/\b(?:government|india|authority|identification|department|income|signature|information|download|issue|address|male|female|name|enrolment|enrollment)\b/i.test(value);
const stopAddress = /^(?:download|issue|date of birth|dob|gender|male|female|name|signature|your aadhaar|aadhaar no|uid|www\.|https?:|help@|\d{4}\s+\d{4}\s+\d{4}|[Xx*]{4}\s+[Xx*]{4}\s+\d{4})\b/i;

/** Read explicit identity-card structures; values remain suggestions for a user-confirmed party. */
export function identityDocumentBlocks(document: ExtractedDocument): IdentityDocumentBlock[] {
  const blocks = document.blocks.slice(0, 5000);
  const text = blocks.map(block => block.text).join('\n');
  const aadhaar = /\baadhaa?r\b/i.test(text)
    || /\benrol[l]?ment\s*(?:no\.?|number)/i.test(text) && /\b(?:DOB|date of birth)\b/i.test(text) && /\b(?:address|pin code)\b/i.test(text);
  const pan = /\b(?:income\s*tax\s*department|permanent\s*account\s*number)\b/i.test(text) && /\b[A-Z]{5}\d{4}[A-Z]\b/.test(text);
  const result: IdentityDocumentBlock[] = [];
  const add = (label: string, value: string, start: number, end = start) => {
    const clean = value.trim();
    if (!clean || clean.length > 2000) return;
    result.push({ text: `${label}: ${clean}`, source: blocks[start].source,
      sourceExcerpt: blocks.slice(start, end + 1).map(block => block.text).join('\n').slice(0, 240) });
  };
  for (let index = 0; index < blocks.length; index += 1) {
    const line = blocks[index].text.trim();
    // Aadhaar letters identify their recipient after "To"; cards repeat the name immediately before DOB.
    if (aadhaar && /^to\s*:?[\s]*$/i.test(line)) {
      const names: number[] = [];
      for (let next = index + 1; next < Math.min(index + 5, blocks.length); next += 1) {
        if (/^(?:[SDWC]\s*\/\s*O|address|DOB)\s*:/i.test(blocks[next].text.trim())) break;
        if (personName(blocks[next].text.trim())) names.push(next);
      }
      if (names.length === 1) add('Full name', blocks[names[0]].text, names[0]);
    }
    if (aadhaar && /\b(?:DOB|date of birth)\s*:/i.test(line)) {
      for (let previous = index - 1; previous >= Math.max(0, index - 3); previous -= 1) {
        const name = blocks[previous].text.trim();
        if (personName(name)) { add('Full name', name, previous, index); break; }
        if (/[A-Za-z]{2,}/.test(name)) break;
      }
    }
    // Labels and values often occupy different OCR runs or lines on an ID card.
    const nameLabel = /^(?:name|full name|name as per aadhaar|name as per pan|cardholder name|holder name|applicant name|customer name|consumer name)\s*:?\s*$/i.test(line);
    if (nameLabel && index + 1 < blocks.length && personName(blocks[index + 1].text.trim())) {
      add('Full name', blocks[index + 1].text, index, index + 1);
    }
    const address = /^(?:full address|address|residential address|permanent address|current address|postal address|correspondence address)\s*(?::\s*(.*))?$/i.exec(line);
    if (address) {
      const parts = address[1]?.trim() ? [address[1].trim()] : [];
      let last = index;
      for (let next = index + 1; next < Math.min(index + 9, blocks.length) && !parts.some(part => /\b[1-9]\d{5}\b/.test(part)); next += 1) {
        const continuation = blocks[next].text.trim();
        if (stopAddress.test(continuation) || !/[A-Za-z0-9]/.test(continuation)
          || /^(?:phone|mobile|email|account|customer|consumer|passport|licen[cs]e|nationality|occupation|age|father|mother|spouse|husband)\b.*[:=]/i.test(continuation)) break;
        parts.push(continuation); last = next;
      }
      if (parts.length) add('Full address', parts.join('\n'), index, last);
    }
    // PAN cards commonly place the holder and father's names below bilingual
    // labels. Only the explicit Name label identifies the holder.
    if (pan && /(?:^|\/)\s*name\s*:?\s*$/i.test(line) && !/father|mother|spouse|husband/i.test(line)) {
      const next = blocks[index + 1]?.text.trim();
      if (next && personName(next)) add('Full name', next, index, index + 1);
    }
    if (pan) {
      // Bilingual cards can put the English label after a slash and print its
      // value on the same line or on the next line.
      const father = /(?:^|\/)\s*father(?:\s*['’]?\s*s)?\s*name\b\s*[:=–—-]?\s*(.*)$/i.exec(line);
      const birth = /(?:^|\/)\s*(?:date\s*of\s*birth|d\.?\s*o\.?\s*b\.?)\b\s*[:.=–—-]?\s*(.*)$/i.exec(line);
      const next = blocks[index + 1]?.text.trim() ?? '';
      const fatherName = father?.[1].trim();
      if (father && personName(fatherName || next)) {
        add("Father's name", fatherName || next, index, fatherName ? index : index + 1);
      }
      const birthValue = birth?.[1].trim();
      const date = /^(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4})$/.exec(birthValue || next);
      if (birth && date) {
        add('Date of birth', `${date[3]}-${date[2].padStart(2, '0')}-${date[1].padStart(2, '0')}`, index, birthValue ? index : index + 1);
      }
    }
    const relation = /^([SDW])\s*\/\s*O\b\s*[:=\u2013\u2014-]?\s*([^,]*)/i.exec(line);
    const relative = relation?.[2].trim() || (relation ? blocks[index + 1]?.text.trim() : undefined);
    const relationEnd = relation?.[2].trim() ? index : index + 1;
    if (relation && relative && personName(relative)) {
      add('Relation type', `${relation[1].toUpperCase()}/o`, index);
      add("Relative's name", relative, index, relationEnd);
    }
  }
  // Bilingual Aadhaar copies can yield a spurious Latin name from the regional
  // script. Resolve only independently repeated OCR readings, never a tie or
  // a single reading. Native text and ordinary agreements retain strict conflicts.
  if (aadhaar && ['image-ocr', 'pdf-ocr', 'pdf-mixed'].includes(document.method)) {
    const names = result.filter(block => block.text.startsWith("Relative's name: "));
    const readings = new Map<string, Set<number>>();
    for (const block of names) {
      const key = block.text.slice("Relative's name: ".length).toLowerCase().replace(/\s+/g, ' ').trim();
      const lines = readings.get(key) ?? new Set<number>();
      lines.add(block.source.line); readings.set(key, lines);
    }
    const ranked = [...readings].sort((a, b) => b[1].size - a[1].size);
    if (ranked.length > 1 && ranked[0][1].size >= 2 && ranked.slice(1).every(([, lines]) => lines.size === 1)) {
      return result.filter(block => !block.text.startsWith("Relative's name: ")
        || block.text.slice("Relative's name: ".length).toLowerCase().replace(/\s+/g, ' ').trim() === ranked[0][0]);
    }
  }
  return result;
}
