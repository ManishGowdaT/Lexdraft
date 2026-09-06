import mammoth from 'mammoth';
const pdfParse = require('pdf-parse');

export interface ExtractedTemplateVariable {
  key: string;
  label: string;
  type: 'text' | 'number' | 'currency' | 'date' | 'multiline';
  required: boolean;
  defaultValue?: string;
}

export interface ExtractedTemplateResponse {
  name: string;
  description: string;
  contentTemplate: string;
  variables: ExtractedTemplateVariable[];
  formattingFlags?: string;
}

/**
 * Extracts raw text from a document buffer based on its mime-type.
 */
export async function extractTextFromBuffer(buffer: Buffer, mimeType: string): Promise<string> {
  if (mimeType === 'application/pdf' || mimeType.endsWith('/pdf')) {
    const data = await pdfParse(buffer);
    return data.text || '';
  } else if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mimeType.endsWith('/docx') ||
    mimeType.endsWith('/zip')
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return result.value || '';
  } else {
    return buffer.toString('utf8');
  }
}

/**
 * Processes extracted raw text through the AI engine to generate variables and a template.
 */
export async function extractTemplateSchema(extractedText: string): Promise<ExtractedTemplateResponse> {
  const prompt = `You are a Senior Principal Indian Legal Counsel and Master Legal Draftsman.
You are tasked with analyzing the raw text content of a legal document (agreement/contract) to build a reusable Document Template.

Your instructions are CRITICAL and MANDATORY:
1. Preserve the EXACT legal wording, phrasing, grammar, formatting, and clause order of the original source text.
2. Under NO circumstances should you rewrite, summarize, modernize, or invent any legal text. The wording MUST remain 100% faithful to the original text.
3. Identify all dynamic variables (like names, addresses, dates, rates, amounts) in the text.
4. Replace each dynamic variable instance in the text with a clear, placeholder key wrapped in double curly braces, e.g. {{variableKey}} in camelCase or snake_case (e.g. {{propertyAddress}}).
5. Extract the definitions of these variables in the "variables" array, specifying:
   - "key": the camelCase variable identifier (e.g. "propertyAddress")
   - "label": a user-friendly field label (e.g. "Rental Property Address")
   - "type": one of "text" | "number" | "currency" | "date" | "multiline"
   - "required": true if the field is mandatory (which is true for essential names, addresses, and dates)
   - "defaultValue": an optional default string
6. Return the parsed document body text wrapped in clean HTML (using paragraph tags, headers, lists, and tables) as the "contentTemplate". Placeholders like {{propertyAddress}} must be preserved inside this HTML template.
7. Flag any complex layout, multi-column tables, signatures, or formatting that may not be perfectly represented in plain HTML inside a "formattingFlags" warning note so the Associate/Partner can review it.

Original Legal Document Text:
---
${extractedText}
---

Respond ONLY with a valid JSON object matching this schema (do NOT wrap in markdown code fences, do NOT include explanations outside JSON):
{
  "name": "Template Title/Name (e.g. Residential Tenancy Agreement)",
  "description": "Short description of the contract template",
  "contentTemplate": "Complete contract body in HTML, keeping the exact clause order and original text, with variables injected as {{placeholderName}}.",
  "variables": [
    {
      "key": "variableKey",
      "label": "User-Friendly Label",
      "type": "text | number | currency | date | multiline",
      "required": true,
      "defaultValue": ""
    }
  ],
  "formattingFlags": "List any unsupported formatting differences or table complexities that need Partner manual review."
}
`;

  return await callGenericCompletion(prompt);
}

/**
 * Invokes the configured LLM API key for a generic JSON completion.
 */
async function callGenericCompletion(prompt: string): Promise<ExtractedTemplateResponse> {
  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  let raw = '';
  let errorMsg = '';

  if (groqKey && groqKey.trim() !== '') {
    // Use openai/gpt-oss-120b — the most capable OpenAI-compatible model on this Groq API key.
    // qwen/qwen3.6-27b does not reliably produce structured JSON for this prompt.
    // llama3-70b-8192, llama-3.3-70b-versatile, llama-3.3-70b-specdec are all decommissioned.
    // GROQ_MODEL env var can override for future model updates.
    const groqModel = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey.trim()}`,
        },
        body: JSON.stringify({
          model: groqModel,
          messages: [
            { role: 'system', content: 'You are a Senior Principal Indian Legal Counsel and Master Legal Draftsman. Always respond with raw valid JSON.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0,
          response_format: { type: 'json_object' },
        }),
      });
      if (!response.ok) {
        throw new Error(`Groq API error: ${await response.text()}`);
      }
      const data = await response.json() as any;
      raw = data?.choices?.[0]?.message?.content ?? '';
    } catch (err: any) {
      console.warn(`[Groq Ingestion Fallback] Groq/${groqModel} failed: ${err.message}. Trying next provider...`);
      errorMsg = err.message;
    }
  }

  if (!raw && geminiKey && geminiKey.trim() !== '') {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${geminiKey.trim()}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt }
              ]
            }
          ],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json'
          }
        }),
      });
      if (!response.ok) {
        throw new Error(`Gemini API error: ${await response.text()}`);
      }
      const data = await response.json() as any;
      raw = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    } catch (err: any) {
      console.warn(`[Gemini Ingestion Fallback] Gemini failed: ${err.message}. Trying next provider...`);
      errorMsg = err.message;
    }
  }

  if (!raw && openaiKey && openaiKey.trim() !== '') {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey.trim()}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o',
          messages: [
            { role: 'system', content: 'You are a Senior Principal Indian Legal Counsel and Master Legal Draftsman. Always respond with raw valid JSON.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0,
          response_format: { type: 'json_object' },
        }),
      });
      if (!response.ok) {
        throw new Error(`OpenAI API error: ${await response.text()}`);
      }
      const data = await response.json() as any;
      raw = data?.choices?.[0]?.message?.content ?? '';
    } catch (err: any) {
      console.warn(`[OpenAI Ingestion Fallback] OpenAI failed: ${err.message}.`);
      errorMsg = err.message;
    }
  }

  if (!raw) {
    if (groqKey || geminiKey || openaiKey) {
      throw new Error(`All configured AI providers failed. Last error: ${errorMsg}`);
    }
    return getDeterministicFallback(prompt);
  }

  // Parse extracted JSON
  try {
    const cleaned = raw.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned) as ExtractedTemplateResponse;
  } catch {
    console.error('Failed to parse AI template extraction JSON. Provider returned invalid structured output.');
    throw new Error('AI returned an invalid JSON schema format for the extracted template.');
  }
}

function getDeterministicFallback(text: string): ExtractedTemplateResponse {
  return {
    name: 'Parsed Contract Document',
    description: 'Extracted template from parsed document text.',
    contentTemplate: `<p><strong>AGREEMENT</strong></p><p>This agreement is entered into on this day by and between the parties.</p><p>${text.slice(0, 1500)}</p>`,
    variables: [
      {
        key: 'documentTitle',
        label: 'Agreement Title',
        type: 'text',
        required: true,
        defaultValue: 'Legal Document'
      }
    ],
    formattingFlags: 'Deterministic fallback mode. Formatting and variable extraction should be verified manually.'
  };
}
