import type { Config } from 'jest';
import { pathsToModuleNameMapper } from 'ts-jest';
import ts from 'typescript';

// Path aliases (e.g. the ones added by `nest g library`) live in tsconfig.json,
// so they are read from there instead of being duplicated here.
const { config: tsconfig } = ts.readConfigFile(
  './tsconfig.json',
  ts.sys.readFile,
);
const paths = tsconfig?.compilerOptions?.paths ?? {};

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  moduleNameMapper: pathsToModuleNameMapper(paths, { prefix: '<rootDir>/' }),
  collectCoverageFrom: [
    'src/**/*.(t|j)s',
    'libs/**/*.(t|j)s',
    'apps/**/*.(t|j)s',
  ],
  coverageDirectory: './coverage',
  testEnvironment: 'node',
  // Mỗi bộ test PGlite chạy toàn bộ migration trong beforeAll; quá nhiều worker cùng lúc làm cả bộ chậm hơn
  // (máy 12 luồng: 4 worker khoảng 48 giây, mặc định 11 worker khoảng 121 giây)
  maxWorkers: 4,
  // Khi máy bận, dựng CSDL PGlite và băm mật khẩu có thể vượt 5 giây mặc định
  testTimeout: 60_000,
};

export default config;
