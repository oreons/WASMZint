import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { zipSync } from 'fflate';

const { version, files } = JSON.parse(readFileSync('package.json', 'utf8'));
const archive = `WASMZint-${version}.zip`;
const entries = {};
for (const path of [
    ...files, 'dist/wasmzint.d.ts', 'dist/wasmzint_sf.d.ts',
    'demo.html', 'demo/style.css', 'dist/demo.js', 'README.md', 'LICENSE',
]) {
    entries[path] = readFileSync(path);
}

// Only the demo uses js-tr-simple. Keep it out of the library's runtime dependencies.
entries['dist/THIRD_PARTY_NOTICES.txt'] = Buffer.concat([
    entries['dist/THIRD_PARTY_NOTICES.txt'],
    readFileSync('demo/NOTICE.txt'),
]);
writeFileSync(archive, zipSync(entries));

// The same offline demo, with index.html as the GitHub Pages entry point.
const site = 'build/pages';
for (const path of [
    'demo.html', 'demo/style.css', 'dist/demo.js', 'dist/wasmzint_sf.js',
    'LICENSE', 'dist/THIRD_PARTY_NOTICES.txt',
]) {
    const target = join(site, path === 'demo.html' ? 'index.html' : path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, entries[path]);
}
writeFileSync(join(site, '.nojekyll'), '');
console.log(`${archive}: ${Object.keys(entries).length} files; static site: ${site}`);
