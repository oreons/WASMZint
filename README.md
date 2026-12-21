# wasmzint

[English](#english) · [Русский](#русский) · [Live demo / Демо](https://oreons.github.io/WASMZint/) · [npm](https://www.npmjs.com/package/wasmzint)

## English

`wasmzint` generates barcodes in the browser and Node.js using [Zint](https://zint.org.uk/)
compiled to WebAssembly. It supports QR Code, Data Matrix, EAN-13, Code 128,
GS1-128, PDF417, Aztec and other linear and two-dimensional symbologies.
Get an SVG or PNG file, raw pixels for a canvas, or shapes and text for your own renderer.

The npm package includes the WASM binary in the ES module, TypeScript declarations
and named Zint constants. No server, native library or runtime npm dependencies are required.

### Quick start

```sh
npm install wasmzint
```

This ES module creates an EAN-13 barcode with a five-digit add-on. The extension
of `outfile` selects the format. No file is written to disk.

```js
import wasmzint, { BARCODE_EAN13 } from 'wasmzint'

const { ZintWrapper } = await wasmzint()
const zint = new ZintWrapper()
try {
  const out = zint.encodeAndPrint({
    symbology: BARCODE_EAN13,
    outfile: 'label.svg',
    scale: 1.5,
    fgcolour: '006400'
  }, '123456789012+12345')

  if (!out.result) throw new Error(out.error)
  if (out.warning) console.warn(out.warning)
  const svg = new TextDecoder().decode(out.file)
  console.log(svg)
} finally {
  zint.delete()
}
```

Initialise the module once. For a batch of labels, reuse the wrapper and call
`delete()` after the loop. Each call starts with fresh Zint defaults. The returned
byte arrays are independent copies: subsequent calls and `delete()` do not change them.

### TypeScript and constants

```ts
import { BARCODE_QRCODE, UNICODE_MODE, type ZintOptions } from 'wasmzint'

const options: ZintOptions = {
  symbology: BARCODE_QRCODE,
  input_mode: UNICODE_MODE,
  eci: 26,
  outfile: 'qr.png'
}
```

Pass these options to `zint.encodeAndPrint(options, 'Привет')`. ECI 26 explicitly
specifies UTF-8. The result type depends on the method: `FileResult`, `BufferResult`
or `VectorResult`. Check `out.result` before accessing its output.

To populate a selector without importing the WASM module, use
`import { barcode_items } from 'wasmzint/constants'`. Each item is a pair
`[displayName, symbologyId]`. The same module exports individual constants.

### Encoding API

All three methods take `(options, data)` and return synchronously. Pass `{}` for
the default options. See the generated `ZintOptions` and [Zint API](https://zint.org.uk/manual/chapter/5)
for symbol-specific fields such as `option_1`, `option_2` and `option_3`.

| Method | Fields on success |
| --- | --- |
| `encodeAndPrint` | `file`: a `Uint8Array` containing PNG (default), SVG, GIF, BMP, EMF, EPS, PCX or TIF bytes. |
| `encodeAndBuffer` | `bitmap_width`, `bitmap_height`, `bitmap` (RGB) and `alphamap` (one byte per pixel or `null`). `OUT_BUFFER_INTERMEDIATE` changes the bitmap to one ASCII byte per pixel. |
| `encodeAndVector` | `vector` with `width`, `height`, `rectangles`, `hexagons`, `strings` and `circles`. |

- `data` accepts a string or a byte array. `length` counts **bytes**, not JavaScript
  characters. Zero or an omitted length stops at the first NUL. For binary input
  containing NUL, pass `length: bytes.byteLength`. A length beyond the input is rejected.
- `rotate_angle` accepts 0, 90, 180 or 270 degrees.
- Warnings (codes 1–4) keep `result: true` and add `warningCode` and `warning`.
  Set `warn_level: WARN_FAIL_ALL` to treat warnings as errors. On failure the
  return value is `{ result: false, errorCode, error }` with no output.

| Helper | Returns |
| --- | --- |
| `barcodeName(symbolId)` | Zint constant name or an empty string for an unknown ID. |
| `cap(symbolId, flags)` | Requested capability flags supported by this symbology. |
| `defaultXdim(symbolId)` | Default module width in millimetres. |
| `scaleFromXdimDp(symbolId, xDimMm, dpmm, filetype)` | Scale for the requested width, dots per mm and format. |
| `xdimDpFromScale(symbolId, scale, xDimMmOrDpmm, filetype)` | Module width or resolution calculated from scale and the other known value. |
| `version()` | Numeric Zint version, e.g. `21600` for 2.16.0, not the npm package version. |

### Browser scripts and upgrading from 1.0.1

The default import `import wasmzint from 'wasmzint'` still works. Since 1.1.0,
`file` uses unsigned bytes (`Uint8Array`) and warnings no longer discard a valid barcode.
If you copy assets directly from `node_modules/wasmzint` or use a CDN, use the new `dist/` paths:

| Files | Usage |
| --- | --- |
| `dist/wasmzint_sf.js` | Classic script with embedded WASM. Include `<script src="./dist/wasmzint_sf.js"></script>` and call the global `wasmzint()`. |
| `dist/wasmzint.js` + `dist/wasmzint.wasm` | Serve both over HTTP(S). To relocate the binary, call `wasmzint({ locateFile: name => '/assets/' + name })`. |
| `dist/wasmzint_sf_es6.js` | Standalone ES module with embedded WASM and a default export. For named constants, use `dist/constants.js` or import from the package root. |

### Interactive demo

[Try the demo online](https://oreons.github.io/WASMZint/) or download
[WASMZint-1.1.1.zip](https://github.com/oreons/WASMZint/releases/download/v1.1.1/WASMZint-1.1.1.zip),
extract the entire archive and open `demo.html` offline. Select a
barcode type, use its example or enter your own data, adjust the colours, size
and rotation, then download PNG or SVG. Switch between English and Russian at
the top of the page. Input is processed locally.

For PDF417, Compact PDF417 and HIBC PDF417, use npm **1.1.1 or later** or the ZIP
above. Both use a 5 MiB WASM stack to prevent the failure in npm 1.1.0.

### Build from source

Only contributors need Git, Python 3.10+, CMake 3.24+ and Ninja. If Ninja is missing,
run `python -m pip install --target build/tools ninja` in the repository root.
For the npm commands use Node.js 22 or 24 and npm.

```sh
npm ci
npm test
```

`npm test` builds the library, type-checks the examples and runs the tests.
`npm run build` builds and checks the declarations without running the runtime tests.
Open `demo.html` after the build. Use `npm run demo` to rebuild the interface
only, or `npm run release` to run the tests and produce `WASMZint-<version>.zip`
and the static site in `build/pages/`. The commands below without npm build
only the library, not the demo.

The first build downloads the pinned submodules and installs the SDK locally:
Zint 2.16.0, Emscripten 6.0.13, libpng 1.6.59 and zlib 1.4.

| Platform | Full build without npm | Incremental, no downloads |
| --- | --- | --- |
| Windows | `.\build.bat` | `.\build_nodeps.bat` |
| Linux | `./build.sh` | `./build_nodeps.sh` |

Embind generates the signatures from `src/zintbindings.cpp`. `scripts/constants.py`
reads `zint.h`; `scripts/package.py` adds the package entry point, bilingual editor help
and third-party notices. Edit the sources, not `dist/`.

Run `npm pack --dry-run` to inspect the package or `npm pack` to create the archive.
Both use `prepack` to build the library. The archive contains the runtime files,
types, notices, README, licence and package metadata, not the SDK or build tree.

The wrapper is released under the [Unlicense](https://github.com/oreons/WASMZint/blob/main/LICENSE). The Zint backend uses BSD-3-Clause.
See `dist/THIRD_PARTY_NOTICES.txt` for the bundled components.

---

## Русский

`wasmzint` создаёт штрихкоды в браузере и Node.js с помощью библиотеки
[Zint](https://zint.org.uk/), скомпилированной в WebAssembly. Поддерживаются
QR Code, Data Matrix, EAN-13, Code 128, GS1-128, PDF417, Aztec и другие линейные
и двумерные коды. Можно получить готовый файл SVG или PNG, пиксели для canvas
либо фигуры и текст для собственной отрисовки.

В npm-пакет входят ES-модуль со встроенным WASM, декларации TypeScript
и именованные константы Zint. Для работы не нужны сервер, нативная библиотека
или дополнительные npm-пакеты.

### Быстрый старт

```sh
npm install wasmzint
```

Пример для ES-модуля создаёт EAN-13 с дополнительным пятизначным кодом.
Расширение `outfile` задаёт формат изображения. На диск файл не записывается.

```js
import wasmzint, { BARCODE_EAN13 } from 'wasmzint'

const { ZintWrapper } = await wasmzint()
const zint = new ZintWrapper()
try {
  const out = zint.encodeAndPrint({
    symbology: BARCODE_EAN13,
    outfile: 'label.svg',
    scale: 1.5,
    fgcolour: '006400'
  }, '123456789012+12345')

  if (!out.result) throw new Error(out.error)
  if (out.warning) console.warn(out.warning)
  const svg = new TextDecoder().decode(out.file)
  console.log(svg)
} finally {
  zint.delete()
}
```

Инициализируйте модуль один раз. Для печати серии этикеток используйте один
экземпляр `ZintWrapper` и вызывайте `delete()` после цикла. Параметры каждого
штрихкода задаются заново. Возвращаемые массивы байтов — независимые копии:
последующие вызовы и `delete()` их не меняют.

### TypeScript и константы

```ts
import { BARCODE_QRCODE, UNICODE_MODE, type ZintOptions } from 'wasmzint'

const options: ZintOptions = {
  symbology: BARCODE_QRCODE,
  input_mode: UNICODE_MODE,
  eci: 26,
  outfile: 'qr.png'
}
```

Передайте эти параметры в `zint.encodeAndPrint(options, 'Привет')`. Значение
ECI 26 явно задаёт UTF-8. В зависимости от метода результат имеет тип `FileResult`,
`BufferResult` или `VectorResult`. Перед обращением к данным проверьте `out.result`.

Чтобы заполнить список типов штрихкодов без загрузки WASM, используйте
`import { barcode_items } from 'wasmzint/constants'`. Каждый элемент — пара
`[название, идентификатор]`. Из этого же модуля можно импортировать отдельные константы.

### Генерация штрихкодов

Все три метода принимают `(options, data)` и возвращают результат синхронно.
Для параметров по умолчанию передайте `{}`. Доступные поля описаны в типе
`ZintOptions`, а значения `option_1`, `option_2` и `option_3` для разных типов
штрихкодов — в [документации Zint](https://zint.org.uk/manual/chapter/5).

| Метод | Поля при успешном выполнении |
| --- | --- |
| `encodeAndPrint` | `file` — массив `Uint8Array` с файлом в формате PNG (по умолчанию), SVG, GIF, BMP, EMF, EPS, PCX или TIF. |
| `encodeAndBuffer` | `bitmap_width`, `bitmap_height`, `bitmap` (RGB) и `alphamap` (один байт на пиксель или `null`). С флагом `OUT_BUFFER_INTERMEDIATE` в `bitmap` возвращается один ASCII-байт на пиксель. |
| `encodeAndVector` | Объект `vector` с полями `width`, `height`, `rectangles`, `hexagons`, `strings` и `circles`. |

- `data` — строка или массив байтов. `length` задаётся **в байтах**, а не в символах
  JavaScript. Если длина не указана или равна нулю, Zint читает данные до первого
  нулевого байта. Для двоичных данных с нулевыми байтами укажите `length: bytes.byteLength`.
  Длина больше размера входных данных считается ошибкой.
- `rotate_angle` — угол поворота: 0, 90, 180 или 270 градусов.
- При предупреждении (коды 1–4) сохраняется `result: true` и добавляются поля
  `warningCode` и `warning`. Чтобы считать предупреждения ошибками, укажите
  `warn_level: WARN_FAIL_ALL`. При ошибке возвращается `{ result: false, errorCode, error }`
  без изображения.

| Вспомогательный метод | Что возвращает |
| --- | --- |
| `barcodeName(symbolId)` | Имя константы Zint или пустую строку для неизвестного идентификатора. |
| `cap(symbolId, flags)` | Те из запрошенных флагов, которые поддерживает данный тип штрихкода. |
| `defaultXdim(symbolId)` | Ширину модуля по умолчанию в миллиметрах. |
| `scaleFromXdimDp(symbolId, xDimMm, dpmm, filetype)` | Масштаб по ширине модуля, числу точек на миллиметр и формату файла. |
| `xdimDpFromScale(symbolId, scale, xDimMmOrDpmm, filetype)` | Ширину модуля или разрешение по масштабу и второй известной величине. |
| `version()` | Числовую версию Zint, например `21600` для 2.16.0. Это не версия npm-пакета. |

### Подключение в браузере и переход с 1.0.1

Прежний импорт `import wasmzint from 'wasmzint'` работает без изменений.
Начиная с 1.1.0 поле `file` содержит беззнаковые байты (`Uint8Array`), а при
предупреждении можно получить готовый штрихкод. Если вы копируете файлы из
`node_modules/wasmzint` вручную или используете CDN, укажите новые пути через `dist/`:

| Файлы | Подключение |
| --- | --- |
| `dist/wasmzint_sf.js` | Обычный скрипт со встроенным WASM. Подключите `<script src="./dist/wasmzint_sf.js"></script>` и вызовите глобальную функцию `wasmzint()`. |
| `dist/wasmzint.js` + `dist/wasmzint.wasm` | Раздавайте оба файла по HTTP(S). Если бинарный файл лежит отдельно, используйте `wasmzint({ locateFile: name => '/assets/' + name })`. |
| `dist/wasmzint_sf_es6.js` | Самостоятельный ES-модуль со встроенным WASM и экспортом по умолчанию. Именованные константы доступны из `dist/constants.js` или корня npm-пакета. |

### Интерактивное демо

[Откройте демо в браузере](https://oreons.github.io/WASMZint/). Для работы без интернета
скачайте [WASMZint-1.1.1.zip](https://github.com/oreons/WASMZint/releases/download/v1.1.1/WASMZint-1.1.1.zip),
распакуйте архив целиком и откройте `demo.html`.
Выберите тип штрихкода, подставьте пример или введите свои данные, настройте
цвета, размер и угол поворота. Результат можно скачать в PNG или SVG.
Вверху страницы переключается язык интерфейса. Данные обрабатываются локально.

Для PDF417, Compact PDF417 и HIBC PDF417 используйте npm-пакет **версии 1.1.1 или новее**
либо ZIP по ссылке выше. В обеих сборках стек WASM увеличен до 5 МиБ, что устраняет сбой в npm-пакете 1.1.0.

### Сборка из исходников

Только для сборки нужны Git, Python 3.10+, CMake 3.24+ и Ninja. Если Ninja
не установлен, выполните `python -m pip install --target build/tools ninja`
в корне репозитория. Для команд npm используйте Node.js 22 или 24 и npm.

```sh
npm ci
npm test
```

`npm test` собирает библиотеку, проверяет типы и запускает тесты.
`npm run build` собирает библиотеку и проверяет декларации без запуска тестов.
После сборки откройте `demo.html`. Команда `npm run demo` пересобирает только
интерфейс, а `npm run release` запускает тесты, создаёт `WASMZint-<версия>.zip`
и готовит статический сайт в `build/pages/`. Команды без npm из таблицы ниже
собирают только библиотеку, без демо.

При первой сборке загружаются подмодули и локально устанавливается SDK.
Версии зафиксированы: Zint 2.16.0, Emscripten 6.0.13, libpng 1.6.59 и zlib 1.4.

| Платформа | Полная сборка без npm | Повторная сборка без скачивания |
| --- | --- | --- |
| Windows | `.\build.bat` | `.\build_nodeps.bat` |
| Linux | `./build.sh` | `./build_nodeps.sh` |

Embind генерирует сигнатуры методов из `src/zintbindings.cpp`. Скрипт
`scripts/constants.py` читает `zint.h`, а `scripts/package.py` добавляет точку входа
пакета, двуязычные подсказки редактора и уведомления о сторонних компонентах.
Вносите изменения в исходники, а не в `dist/`.

Команда `npm pack --dry-run` показывает состав пакета, а `npm pack` создаёт архив.
Обе команды запускают сборку через `prepack`. В архив входят файлы библиотеки,
типы, уведомления, README, лицензия и метаданные пакета. SDK и промежуточные
результаты сборки в него не попадают.

Лицензия обёртки — [Unlicense](https://github.com/oreons/WASMZint/blob/main/LICENSE), библиотеки Zint — BSD-3-Clause.
Условия распространения встроенных компонентов приведены в `dist/THIRD_PARTY_NOTICES.txt`.
