import { gzipSync } from 'node:zlib';
import { Body, Controller, INestApplication, Module, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { useJsonBody } from 'src/common/middleware/body-parser-error.middleware';

const received: unknown[] = [];

@Controller()
class EchoController {
  @Post('echo')
  echo(@Body() body: unknown) {
    received.push(body);
    return { ok: true };
  }
}

@Module({ controllers: [EchoController] })
class EchoModule {}

// Phần đọc phần thân dùng đúng cấu hình của main.ts
describe('Đọc phần thân JSON (main.ts)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [EchoModule] }).compile();
    const nest = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false, logger: false });
    useJsonBody(nest);
    app = await nest.init();
  });

  afterAll(() => app.close());
  beforeEach(() => (received.length = 0));

  it('JSON thường được nhận', async () => {
    await request(app.getHttpServer()).post('/echo').send({ a: 1 }).expect(201);
    expect(received).toEqual([{ a: 1 }]);
  });

  // GHSA-27r3-jxmh-p828: body-parser trước 2.4.0 có thể sập tiến trình khi giải nén phần thân có byte thừa
  it('phần thân nén (Content-Encoding: gzip) bị từ chối 400, không giải nén, không tới controller', async () => {
    const res = await request(app.getHttpServer())
      .post('/echo')
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'gzip')
      // Gửi nguyên byte đã nén (mặc định supertest đổi Buffer thành chuỗi JSON)
      .serialize((body: Buffer) => body as unknown as string)
      .send(gzipSync(JSON.stringify({ a: 1 })))
      .expect(400);

    expect(res.body.error).toMatchObject({ code: 'VALIDATION_ERROR', message: 'Không nhận dữ liệu gửi lên ở dạng nén' });
    expect(received).toEqual([]);
  });

  it('JSON sai cú pháp trả 400, quá 1 MB trả 413', async () => {
    const bad = await request(app.getHttpServer()).post('/echo').set('Content-Type', 'application/json').send('{"a":').expect(400);
    expect(bad.body.error).toMatchObject({ code: 'VALIDATION_ERROR', message: 'Dữ liệu gửi lên không đúng định dạng JSON' });

    const big = await request(app.getHttpServer())
      .post('/echo')
      .send({ text: 'x'.repeat(1024 * 1024 + 1) })
      .expect(413);
    expect(big.body.error).toMatchObject({ code: 'PAYLOAD_TOO_LARGE' });
    expect(received).toEqual([]);
  });
});
