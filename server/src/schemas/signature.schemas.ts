import { z } from 'zod';
import { enumError } from './zod-compat';

export const submitSignatureSchema = z.object({
  params: z.object({
    token: z.string().regex(/^[0-9a-fA-F]{64}$/, 'Invalid token format.')
  }),
  body: z.object({
    signatureType: z.enum(['DRAWN', 'UPLOADED', 'DIGITAL_CERTIFICATE'], {
      error: enumError(['DRAWN', 'UPLOADED', 'DIGITAL_CERTIFICATE'], {
        required: 'Valid signatureType is required (DRAWN, UPLOADED, or DIGITAL_CERTIFICATE).'
      })
    }),
    signatureData: z.string().optional()
  }).refine((data) => {
    // signatureData is required for DRAWN and UPLOADED signatures
    if (data.signatureType !== 'DIGITAL_CERTIFICATE' && !data.signatureData) {
      return false;
    }
    return true;
  }, {
    message: 'signatureData is required for DRAWN and UPLOADED signatures.',
    path: ['signatureData']
  }).refine((data) => {
    if (data.signatureData) {
      // 1. Validate data URL format and match MIME types (png, jpeg, jpg)
      const regex = /^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/;
      const match = data.signatureData.match(regex);
      if (!match) return false;

      const mimeType = match[1];
      const base64Content = match[2];

      // 2. Safely decode base64 into a binary Buffer
      let buffer: Buffer;
      try {
        buffer = Buffer.from(base64Content, 'base64');
      } catch {
        return false;
      }

      // 3. Enforce decoded binary size <= 1 MB (1,048,576 bytes)
      if (buffer.length > 1024 * 1024) return false;

      // 4. Verify actual image magic bytes
      if (mimeType === 'png') {
        const isPng = buffer.length >= 8 &&
          buffer.readUInt32BE(0) === 0x89504E47 &&
          buffer.readUInt32BE(4) === 0x0D0A1A0A;
        if (!isPng) return false;
      } else if (mimeType === 'jpeg' || mimeType === 'jpg') {
        const isJpeg = buffer.length >= 3 &&
          buffer[0] === 0xFF &&
          buffer[1] === 0xD8 &&
          buffer[2] === 0xFF;
        if (!isJpeg) return false;
      } else {
        return false;
      }

      // 5. Reject HTML/SVG polyglot script vectors
      try {
        const decoded = buffer.toString('utf8');
        if (/<svg|<html|<script|<xml/i.test(decoded)) {
          return false;
        }
      } catch {
        // Safe to ignore string conversion failures (e.g. invalid utf8 in binary)
      }
    }
    return true;
  }, {
    message: 'Signature payload must be a valid PNG or JPEG/JPG image under 1MB with correct magic bytes and no code content.',
    path: ['signatureData']
  })
});

export const declineSignatureSchema = z.object({
  params: z.object({
    token: z.string().regex(/^[0-9a-fA-F]{64}$/, 'Invalid token format.')
  }),
  body: z.object({
    declineReason: z.string()
      .max(1000, 'Decline reason cannot exceed 1000 characters.')
      .optional()
  })
});
