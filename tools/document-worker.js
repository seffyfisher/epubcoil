// Bundled for use in a dedicated worker. No document data leaves this device.
import { toMarkdown as readDoc } from '@mdgate/doc';
import { toMarkdown as readRtf } from '@mdgate/rtf';
import { toMarkdown as readOdt } from '@mdgate/odf';
import mammoth from 'mammoth/mammoth.browser.js';
import { marked } from 'marked';

function decode(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Older Hebrew Windows text files often have neither a BOM nor a charset label.
    return new TextDecoder('windows-1255').decode(bytes);
  }
}

async function convert(file, format) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (format === 'docx') {
    const result = await mammoth.convertToHtml({ arrayBuffer: buffer }, {
      externalFileAccess: false,
      idPrefix: 'word-',
    });
    return { html: result.value };
  }
  const read = { doc: readDoc, rtf: readRtf, odt: readOdt }[format];
  if (read) return { html: marked.parse(await read(bytes)) };
  const text = decode(bytes).replace(/\r\n?/g, '\n');
  if (/[\x00-\x08\x0e-\x1f]/.test(text)) throw new Error('Not a text file');
  if (format === 'txt') return { text };
  if (format === 'html') return { html: text };
  if (format === 'md') return { html: marked.parse(text) };
  throw new Error('Unknown format');
}

self.onmessage = async ({ data: { file, format } }) => {
  try {
    self.postMessage(await convert(file, format));
  } catch (error) {
    self.postMessage({ error: /encrypted|password.protected/i.test(error?.message) ? 'locked-document' : 'invalid-document' });
  }
};
