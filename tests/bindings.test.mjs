import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';
import { runInNewContext } from 'node:vm';
import init, { BARCODE_EAN13 } from 'wasmzint';
import * as c from 'wasmzint/constants';
import { sample } from '../demo/samples.js';

const module = await init();
const z = new module.ZintWrapper();
after(() => z.delete());

function success(output) {
    assert.equal(output.result, true, output.error);
    return output;
}

test('package root and constants-only entry point agree', () => {
    assert.equal(BARCODE_EAN13, c.BARCODE_EAN13);
    assert.equal(z.barcodeName(BARCODE_EAN13), 'BARCODE_EAN13');
});

test('all demo examples including PDF417 and composites generate PNG and SVG', () => {
    for (const [name, symbology] of c.barcode_items) {
        const { data, primary } = sample(symbology, z.cap(symbology, c.ZINT_CAP_COMPOSITE));
        for (const ext of ['png', 'svg']) {
            const out = z.encodeAndPrint({
                symbology, primary, outfile: `out.${ext}`, scale: 2, input_mode: c.UNICODE_MODE,
                output_options: c.BARCODE_QUIET_ZONES | c.COMPLIANT_HEIGHT,
            }, data);
            assert.ok(out.result && out.file.length && !out.warning, `${name}: ${out.error ?? out.warning}`);
        }
    }
});

test('classic scripts expose a global factory and generate the same PNG as ESM', async () => {
    const png = success(z.encodeAndPrint({}, '123456')).file;
    assert.equal(z.version(), 21600);
    for (const file of ['wasmzint.js', 'wasmzint_sf.js']) {
        const requests = [];
        const context = {
            window: {}, URL, TextDecoder, TextEncoder, console, atob,
            document: { currentScript: { src: `https://example.test/assets/${file}` } },
            fetch: async url => {
                requests.push(url);
                const bytes = readFileSync(new URL('../dist/wasmzint.wasm', import.meta.url));
                return new Response(bytes, { headers: { 'Content-Type': 'application/wasm' } });
            },
        };
        runInNewContext(readFileSync(new URL(`../dist/${file}`, import.meta.url), 'utf8'), context);
        const other = new (await context.wasmzint()).ZintWrapper();
        try {
            assert.deepEqual(requests, file === 'wasmzint.js' ? ['https://example.test/assets/wasmzint.wasm'] : []);
            assert.equal(other.version(), z.version());
            assert.deepEqual(Uint8Array.from(success(other.encodeAndPrint({}, '123456')).file), png);
        } finally {
            other.delete();
        }
    }
});

test('owned file, RGB and alpha buffers survive subsequent encodes and deletion', () => {
    const instance = new module.ZintWrapper();
    const opts = { symbology: c.BARCODE_CODE128, fgcolour: '00000080', outfile: 'out.svg' };
    const encode = data => {
        const { file } = success(instance.encodeAndPrint(opts, data));
        const { bitmap, alphamap, bitmap_width, bitmap_height } = success(instance.encodeAndBuffer(opts, data));
        assert.equal(bitmap.length, bitmap_width * bitmap_height * 3);
        assert.equal(alphamap.length, bitmap_width * bitmap_height);
        return [file, bitmap, alphamap];
    };
    const first = encode('123456');
    const snapshot = first.map(bytes => bytes.slice());
    const second = encode('654321');
    instance.delete();
    first.forEach((bytes, i) => {
        assert.ok(bytes instanceof Uint8Array);
        assert.deepEqual(bytes, snapshot[i]);
        assert.notDeepEqual(bytes, second[i]);
    });
});

test('all eight file formats are returned in memory', () => {
    const formats = {
        png: '89504e470d0a1a0a', gif: '474946', bmp: '424d', emf: '01000000',
        eps: '25215053', pcx: '0a05', svg: '3c3f786d6c', tif: '49492a00',
    };
    for (const [extension, signature] of Object.entries(formats)) {
        const { file } = success(z.encodeAndPrint({ outfile: `no-directory/out.${extension}` }, '123456'));
        assert.equal(Buffer.from(file.subarray(0, signature.length / 2)).toString('hex'), signature);
    }
});

test('warnings retain output; strict warnings and invalid data are errors', () => {
    const options = { symbology: c.BARCODE_EAN13, output_options: c.COMPLIANT_HEIGHT, height: 1 };
    for (const [method, key] of [['encodeAndPrint', 'file'], ['encodeAndBuffer', 'bitmap'], ['encodeAndVector', 'vector']]) {
        const output = success(z[method](options, '123456789012'));
        assert.ok(output[key]);
        assert.equal(output.warningCode, c.ZINT_WARN_NONCOMPLIANT);
        assert.match(output.warning, /Warning/);
        const strict = z[method]({ ...options, warn_level: c.WARN_FAIL_ALL }, '123456789012');
        assert.equal(strict.result, false);
        assert.equal(strict.errorCode, c.ZINT_ERROR_NONCOMPLIANT);
        const invalid = z[method](options, 'abc');
        assert.equal(invalid.result, false);
        assert.equal(invalid.errorCode, c.ZINT_ERROR_INVALID_DATA);
        assert.ok(invalid.error);
    }
});

test('intermediate rasters have one byte per pixel, and options do not leak', () => {
    const a = success(z.encodeAndBuffer({ output_options: c.OUT_BUFFER_INTERMEDIATE }, '123'));
    const b = success(z.encodeAndBuffer({ rotate_angle: 90 }, '123'));
    assert.equal(a.bitmap.length, a.bitmap_width * a.bitmap_height);
    assert.equal(a.alphamap, null);
    assert.equal(a.bitmap_width, b.bitmap_height);
    assert.equal(a.bitmap_height, b.bitmap_width);
    assert.equal(b.bitmap.length, 3 * a.bitmap.length);
});

test('byte lengths, embedded NULs, Unicode and vector text widths', () => {
    const text = data => success(z.encodeAndVector({ length: 3 }, data)).vector.strings[0];
    assert.equal(text('A\0B').text, 'A B');
    assert.ok(text('123456').width > 0);
    assert.equal(text('123456').text, '123');
    assert.deepEqual(text(new Uint8Array([65, 0, 66])), text('A\0B'));
    const qr = { symbology: c.BARCODE_QRCODE, input_mode: c.UNICODE_MODE, eci: 26, length: 12 };
    assert.ok(success(z.encodeAndVector(qr, 'Привет')).vector.rectangles.length);
});

test('invalid options fail without affecting later results', () => {
    for (const options of [
        { length: 4 }, { length: -1 }, { length: 2.5 }, { length: 2 ** 32 },
        { fgcolour: '0'.repeat(16) }, { primary: 'а'.repeat(64) }, { outfile: 'bad\0.svg' },
        { outfile: 'a'.repeat(256) }, { structapp: { id: 'x'.repeat(33) } }, { rotate_angle: 45 },
    ]) {
        const output = z.encodeAndPrint(options, 'abc');
        assert.equal(output.result, false, JSON.stringify(options));
        assert.ok(output.errorCode >= c.ZINT_ERROR);
    }
    success(z.encodeAndPrint({}, 'abc'));
});

test('generated constants, capabilities and scale helpers agree with Zint', () => {
    assert.ok(c.barcode_items.length > 90);
    for (const [name, id] of c.barcode_items) assert.ok(z.barcodeName(id), name);
    const id = c.BARCODE_DATAMATRIX;
    assert.equal(z.barcodeName(id), 'BARCODE_DATAMATRIX');
    assert.equal(z.cap(id, c.ZINT_CAP_GS1), c.ZINT_CAP_GS1);
    assert.ok(z.defaultXdim(id) > 0);
    const scale = z.scaleFromXdimDp(id, 0.5, 12, 'PNG');
    assert.equal(z.xdimDpFromScale(id, scale, 12, 'PNG'), 0.5);
});
