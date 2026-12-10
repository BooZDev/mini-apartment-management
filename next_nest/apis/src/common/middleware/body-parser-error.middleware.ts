import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { ERROR_CODES, ErrorCode } from '../constants/error-codes';

/**
 * Đọc phần thân JSON tối đa 1 MB; lỗi đọc trả cùng khuôn lỗi của API.
 * Không giải nén phần thân (inflate: false): giao diện không gửi dữ liệu nén, và body-parser
 * trước 2.4.0 có thể sập cả tiến trình khi giải nén phần thân có byte thừa (GHSA-27r3-jxmh-p828).
 */
export function useJsonBody(app: NestExpressApplication) {
  app.useBodyParser('json', { limit: '1mb', inflate: false });
  app.use(bodyParserErrorHandler);
}

// Lỗi đọc phần thân (JSON sai, quá 1 MB, dữ liệu nén) xảy ra trước Nest: trả cùng khuôn lỗi của API
export function bodyParserErrorHandler(
  err: { type?: string; status?: number },
  req: Request,
  res: Response,
  next: NextFunction,
) {
  let code: ErrorCode | null = null;
  let message: string | undefined;
  if (err?.type === 'entity.too.large') code = 'PAYLOAD_TOO_LARGE';
  else if (err?.type === 'encoding.unsupported') {
    code = 'VALIDATION_ERROR';
    message = 'Không nhận dữ liệu gửi lên ở dạng nén';
  } else if (err?.type === 'entity.parse.failed' || err?.status === 400) {
    code = 'VALIDATION_ERROR';
    message = 'Dữ liệu gửi lên không đúng định dạng JSON';
  }
  if (!code) return next(err);

  res.status(ERROR_CODES[code].status).json({
    error: {
      code,
      message: message ?? ERROR_CODES[code].message,
      details: [],
      requestId: req.requestId,
    },
  });
}
