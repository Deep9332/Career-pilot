import { extractText } from 'unpdf';
import { AppError } from '../middleware/error.js';

const PDF_MAGIC_HEADER = '%PDF-';

/** Checks that a buffer begins with the standard %PDF- magic bytes. */
export function assertPdfMagicBytes(buffer: Buffer): void {
  if (buffer.length < PDF_MAGIC_HEADER.length) {
    throw new AppError(400, 'INVALID_PDF', 'Uploaded file is empty or corrupted');
  }
  const header = buffer.subarray(0, PDF_MAGIC_HEADER.length).toString('ascii');
  if (header !== PDF_MAGIC_HEADER) {
    throw new AppError(400, 'INVALID_PDF', 'Only valid PDF files are accepted');
  }
}

/** Extracts normalized plain text from a PDF buffer and rejects image-only/empty PDFs. */
export async function extractPdfText(buffer: Buffer): Promise<string> {
  assertPdfMagicBytes(buffer);

  try {
    const result = await extractText(new Uint8Array(buffer), { mergePages: true });
    const rawText = Array.isArray(result.text) ? result.text.join('\n') : result.text;
    const normalized = rawText.replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').trim();

    if (normalized.length < 20) {
      throw new AppError(
        400,
        'EMPTY_PDF_TEXT',
        'Could not extract selectable text from this PDF. If it is a scanned image PDF, please upload a text-based PDF.'
      );
    }

    return normalized;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(400, 'PDF_PARSE_ERROR', 'Unable to read text from the uploaded PDF');
  }
}
