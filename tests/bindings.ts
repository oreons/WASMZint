import create, { BARCODE_DATAMATRIX, type ZintOptions, type ZintWrapper } from 'wasmzint';
import { barcode_items, UNICODE_MODE } from 'wasmzint/constants';

const options: ZintOptions = {
    symbology: BARCODE_DATAMATRIX, input_mode: UNICODE_MODE, rotate_angle: 90, dpmm: 12,
};
const code: 71 = BARCODE_DATAMATRIX;
const items: [string, number][] = barcode_items;
async function generate() {
    const z: ZintWrapper = new (await create()).ZintWrapper();
    const output = z.encodeAndPrint(options, 'Привет');
    if (output.result) {
        const file: Uint8Array = output.file;
        output.warning?.toUpperCase();
        // @ts-expect-error A successful file result is not a bitmap.
        output.bitmap;
    } else {
        output.error.toLowerCase();
        output.errorCode.toFixed();
        // @ts-expect-error No file on failure.
        output.file;
    }
    const raster = z.encodeAndBuffer(options, new Uint8Array([1, 2]));
    if (raster.result) raster.alphamap?.slice();
    const vector = z.encodeAndVector(options, '123');
    if (vector.result) vector.vector.strings.map(s => s.width);
    // @ts-expect-error Only right angles are supported.
    z.encodeAndPrint({ rotate_angle: 45 }, 'abc');
    z.delete();
}
