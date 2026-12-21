import * as z from '../dist/constants.js';

const gtin = '[01]09501101530003';
const samples = new Map([
    [z.BARCODE_EAN13, '5901234123457'],
    [z.BARCODE_EAN8, '96385074'],
    [z.BARCODE_CODE128, 'WASM-2026'],
    [z.BARCODE_QRCODE, 'https://github.com/oreons/WASMZint'],
    [z.BARCODE_DATAMATRIX, 'WASMZint'],
    [z.BARCODE_GS1_128, gtin + '[10]ABC123'],
    [z.BARCODE_DBAR_EXP, gtin],
    [z.BARCODE_DBAR_EXPSTK, gtin],
    [z.BARCODE_AUSPOST, '12345678'],
    [z.BARCODE_AZRUNE, '123'],
    [z.BARCODE_CEPNET, '12345678'],
    [z.BARCODE_CODABAR, 'A123456B'],
    [z.BARCODE_DAFT, 'DAFTDAFT'],
    [z.BARCODE_DPD, '123456789012345678901234567'],
    [z.BARCODE_DXFILMEDGE, '1234'],
    [z.BARCODE_EAN_2ADDON, '12'],
    [z.BARCODE_EAN_5ADDON, '12345'],
    [z.BARCODE_FIM, 'A'],
    [z.BARCODE_BC412, '12345678'],
    [z.BARCODE_ISBNX, '9780306406157'],
    [z.BARCODE_MAILMARK_2D, 'JGB 012100123412345678AB19XY1A 0AB18XY'],
    [z.BARCODE_MAILMARK_4S, '1100000000000XY11'],
    [z.BARCODE_UPCA_CHK, '036000291452'],
    [z.BARCODE_UPCE_CHK, '123457'],
    [z.BARCODE_POSTNET, '12345'],
    [z.BARCODE_USPS_IMAIL, '01234567094987654321'],
    [z.BARCODE_PLANET, '12345678901'],
    [z.BARCODE_UPU_S10, 'EE876543216CA'],
    [z.BARCODE_VIN, '1M8GDM9AXKP042788'],
]);

const primary = new Map([
    [z.BARCODE_EAN13_CC, '5901234123457'],
    [z.BARCODE_EAN8_CC, '96385074'],
    [z.BARCODE_UPCA_CC, '036000291452'],
    [z.BARCODE_UPCE_CC, '123456'],
    [z.BARCODE_GS1_128_CC, gtin],
    [z.BARCODE_DBAR_EXP_CC, gtin],
    [z.BARCODE_DBAR_EXPSTK_CC, gtin],
]);

export function sample(id, composite) {
    if (composite) return { data: '[10]ABC123', primary: primary.get(id) ?? '09501101530003' };
    return { data: samples.get(id) ?? '123456', primary: '' };
}
