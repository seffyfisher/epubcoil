// PDFs keep their own pages. Only comics need the image archive worker.
import { ReaderError, validateEpubFile } from '../../js/errors.js';
import { detectFileFormat } from '../../js/format-router.js';
import { layoutFor, readingOptions } from './reading-options.js';

async function comic(file) {
  const title = file.name.replace(/\.[^.]+$/, '') || file.name;
  const worker = new Worker(new URL('./type/worker.js', import.meta.url), { type: 'module' });
  let timer;
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new ReaderError('slow-document')), 90000);
    worker.onerror = event => reject(new ReaderError('invalid-document', event.message));
    worker.onmessage = ({ data }) => data.error
      ? reject(new ReaderError('invalid-document', data.error))
      : resolve(data);
    worker.postMessage({ file, title });
  }).finally(() => {
    clearTimeout(timer);
    worker.terminate();
  });
}

export async function prepareFile(file, format, options = readingOptions(), progress, signal) {
  format ||= await detectFileFormat(file);
  if (format === 'pdf') return { pdf: await file.arrayBuffer() };
  if (format === 'unknown') throw new ReaderError('unsupported-file');
  if (format === 'locked-document') throw new ReaderError(format);
  if (/\.pdf$/i.test(file.name)) throw new ReaderError(format === 'epub' ? 'wrong-kind-epub' : 'not-pdf');
  if (format === 'epub') await validateEpubFile(file);
  const made = format === 'cbz' ? await comic(file)
    : await (await import('./html-pages.js')).printBook(file, format, layoutFor(options), progress, signal);
  return { ...made, sourceFormat: format };
}
