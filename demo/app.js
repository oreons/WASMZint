import { translator, tr } from 'js-tr-simple';
import * as z from '../dist/constants.js';
import { version } from '../package.json';
import { sample } from './samples.js';

const phrases = {
    'Barcode generator': 'Генератор штрихкодов',
    'Settings': 'Настройки',
    'Reset': 'Сбросить',
    'Barcode type': 'Тип штрихкода',
    'Primary data': 'Данные линейной части',
    'Data': 'Данные',
    'Use example': 'Вставить пример',
    'Scale': 'Масштаб',
    'Height': 'Высота',
    'Auto': 'Авто',
    'Rotation': 'Поворот',
    'Foreground': 'Цвет штрихкода',
    'Background': 'Цвет фона',
    'Show readable text': 'Показывать текст',
    'Preview': 'Предпросмотр',
    'Loading…': 'Загрузка…',
    'Ready': 'Готово',
    'Warning': 'Предупреждение',
    'Error': 'Ошибка',
    'Enter data to generate a barcode.': 'Введите данные для генерации штрихкода.',
    'Enter a height from 1 to 200.': 'Укажите высоту от 1 до 200.',
    'Choose two different colours.': 'Выберите два разных цвета.',
    'Check your input': 'Проверьте данные',
    'Download PNG': 'Скачать PNG',
    'Download SVG': 'Скачать SVG',
    'Data stays in your browser.': 'Данные остаются в вашем браузере.',
    'Could not load WASMZint.': 'Не удалось загрузить WASMZint.',
};
translator.init({
    localStorageName: 'wasmzint.language',
    languages: [{
        id: 'russian', short: 'ru', title: 'Русский',
        translations: Object.entries(phrases).map(([en, ru]) => ({ en, tr: ru })),
    }],
});

const $ = id => document.getElementById(id);
const editor = $('editor');
const type = $('type');
const fields = [...document.querySelectorAll('[data-tr]')].map(el => [el, el.textContent]);
const presets = new Map([
    [z.BARCODE_EAN13, 'EAN-13'], [z.BARCODE_CODE128, 'Code 128'],
    [z.BARCODE_QRCODE, 'QR Code'], [z.BARCODE_DATAMATRIX, 'Data Matrix'],
]);
let wrapper;
let modified = false;
let timer;

function translate() {
    document.documentElement.lang = translator.short();
    document.title = `WASMZint · ${tr('Barcode generator')}`;
    for (const [el, key] of fields) el.textContent = tr(key);
    for (const button of $('languages').children) {
        button.setAttribute('aria-pressed', button.dataset.lang === translator.currentId());
    }
    $('height').placeholder = tr('Auto');
}

function clearPreview() {
    for (const link of [$('png'), $('svg')]) {
        if (link.hasAttribute('href')) URL.revokeObjectURL(link.href);
        link.removeAttribute('href');
    }
    $('image').hidden = true;
    $('image').removeAttribute('src');
    $('size').textContent = '';
}

function status(kind, message = '') {
    document.querySelector('.preview').dataset.state = kind;
    $('state').textContent = tr({ ok: 'Ready', warning: 'Warning', error: 'Error' }[kind]);
    $('message').hidden = !message;
    $('message').textContent = message;
    $('empty').hidden = kind !== 'error';
    $('empty').textContent = tr('Check your input');
}

function render() {
    clearTimeout(timer);
    clearPreview();
    const id = Number(type.value);
    const data = $('data').value;
    const height = $('height');
    $('name').textContent = presets.get(id) ?? type.selectedOptions[0].textContent;
    if (!data) return status('error', tr('Enter data to generate a barcode.'));
    if (!height.validity.valid) return status('error', tr('Enter a height from 1 to 200.'));
    if ($('fg').value === $('bg').value) return status('error', tr('Choose two different colours.'));

    const options = {
        symbology: id, scale: Number($('scale').value),
        rotate_angle: Number(editor.elements.rotation.value),
        fgcolour: $('fg').value.slice(1), bgcolour: $('bg').value.slice(1),
        input_mode: z.UNICODE_MODE,
        output_options: z.BARCODE_QUIET_ZONES | z.COMPLIANT_HEIGHT,
        show_hrt: $('text').checked,
    };
    if (!height.disabled && height.value) options.height = height.valueAsNumber;
    if (!$('primary-field').hidden) options.primary = $('primary').value;
    if (/[^\x00-\x7f]/.test(data) && wrapper.cap(id, z.ZINT_CAP_ECI)) options.eci = 26;

    try {
        const png = wrapper.encodeAndPrint({ ...options, outfile: 'out.png' }, data);
        if (!png.result) return status('error', png.error);
        const svg = wrapper.encodeAndPrint({ ...options, outfile: 'out.svg' }, data);
        if (!svg.result) return status('error', svg.error);
        const name = wrapper.barcodeName(id).replace(/^BARCODE_/, '').toLowerCase();
        for (const [ext, out, mime] of [['png', png, 'image/png'], ['svg', svg, 'image/svg+xml']]) {
            $(ext).href = URL.createObjectURL(new Blob([out.file], { type: mime }));
            $(ext).download = `${name}.${ext}`;
        }
        // PNG's IHDR stores the actual post-rotation dimensions as big-endian integers.
        const bytes = new DataView(png.file.buffer, png.file.byteOffset);
        $('size').textContent = `${bytes.getUint32(16)} × ${bytes.getUint32(20)} px`;
        $('image').alt = $('name').textContent;
        $('image').src = $('png').href;
        $('image').hidden = false;
        const warning = png.warning || svg.warning;
        status(warning ? 'warning' : 'ok', warning);
    } catch (error) {
        clearPreview();
        status('error', error.message);
    }
}

function configure(useExample) {
    const id = Number(type.value);
    const composite = wrapper.cap(id, z.ZINT_CAP_COMPOSITE);
    $('primary-field').hidden = !composite;
    $('height').disabled = Boolean(wrapper.cap(id, z.ZINT_CAP_FIXED_RATIO));
    $('text').disabled = !wrapper.cap(id, z.ZINT_CAP_HRT);
    for (const button of $('presets').children) {
        button.setAttribute('aria-pressed', Number(button.value) === id);
    }
    if (useExample) {
        const example = sample(id, composite);
        $('data').value = example.data;
        $('primary').value = example.primary;
        modified = false;
    }
    for (const input of [$('fg'), $('bg')]) input.nextElementSibling.textContent = input.value.toUpperCase();
    render();
}

async function start() {
    translate();
    $('version').textContent = `v${version}`;
    const { ZintWrapper } = await window.wasmzint();
    wrapper = new ZintWrapper();
    const v = wrapper.version();
    $('engine').textContent = `Zint ${Math.floor(v / 10000)}.${Math.floor(v / 100) % 100}.${v % 100} · WebAssembly`;
    for (const [name, id] of z.barcode_items) {
        type.add(new Option(name, id, id === z.BARCODE_EAN13, id === z.BARCODE_EAN13));
    }
    for (const [id, title] of presets) {
        const button = document.createElement('button');
        button.type = 'button';
        button.value = id;
        button.textContent = title;
        button.onclick = () => { type.value = id; configure(!modified); };
        $('presets').append(button);
    }
    for (const button of $('languages').children) {
        button.onclick = () => { translator.set(button.dataset.lang); translate(); render(); };
    }
    $('sample').onclick = () => configure(true);
    editor.onsubmit = event => event.preventDefault();
    editor.onreset = () => queueMicrotask(() => configure(true));
    editor.oninput = ({ target }) => {
        if (target === type) return configure(!modified);
        if (target === $('data') || target === $('primary')) modified = true;
        if (target.type === 'color') target.nextElementSibling.textContent = target.value.toUpperCase();
        clearTimeout(timer);
        clearPreview();
        timer = setTimeout(render, 100);
    };
    window.addEventListener('pagehide', event => {
        if (!event.persisted) {
            clearTimeout(timer);
            clearPreview();
            wrapper.delete();
        }
    });
    configure(true);
}

start().catch(error => status('error', `${tr('Could not load WASMZint.')} ${error.message}`));
