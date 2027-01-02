import { mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('.tmp-tests', { recursive: true });
writeFileSync('.tmp-tests/package.json', '{"type":"commonjs"}');