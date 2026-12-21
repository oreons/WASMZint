#include <emscripten/bind.h>
#include <zint.h>

#include <cmath>
#include <cstring>
#include <limits>
#include <memory>
#include <string>
#include <type_traits>

using namespace emscripten;

namespace {
EMSCRIPTEN_DECLARE_VAL_TYPE(ZintOptions)
EMSCRIPTEN_DECLARE_VAL_TYPE(FileResult)
EMSCRIPTEN_DECLARE_VAL_TYPE(BufferResult)
EMSCRIPTEN_DECLARE_VAL_TYPE(VectorResult)

// Keep the optional JS properties and their generated TS declarations in sync.
#define SYMBOL_OPTIONS(X) \
    X(symbology, number) X(height, number) X(scale, number) \
    X(whitespace_width, number) X(whitespace_height, number) X(border_width, number) \
    X(output_options, number) X(fgcolour, string) X(bgcolour, string) \
    X(outfile, string) X(primary, string) X(option_1, number) X(option_2, number) \
    X(option_3, number) X(show_hrt, boolean) X(input_mode, number) X(eci, number) \
    X(dpmm, number) X(dot_size, number) X(text_gap, number) X(guard_descent, number) \
    X(warn_level, number) X(debug, number)

val error(int code, const std::string &message) {
    auto result = val::object();
    result.set("result", false);
    result.set("errorCode", code);
    result.set("error", message);
    return result;
}

template<typename T>
bool readOption(const val &props, const char *key, T &out) {
    if (!props.hasOwnProperty(key)) return true;
    const val value = props[key];
    if (value.isUndefined()) return true;
    if constexpr (std::is_array_v<T>) {
        if (!value.isString()) return false;
        const auto text = value.as<std::string>();
        // Structured Append IDs may occupy all 32 bytes, unlike other strings.
        const size_t capacity = sizeof(out) - (std::strcmp(key, "id") != 0);
        if (text.size() > capacity || text.find('\0') != std::string::npos) return false;
        std::memset(out, 0, sizeof(out));
        std::memcpy(out, text.data(), text.size());
    } else {
        if (std::strcmp(key, "show_hrt") == 0 && (value.isTrue() || value.isFalse())) {
            out = value.isTrue();
            return true;
        }
        if (!value.isNumber()) return false;
        const double n = value.as<double>();
        if (!std::isfinite(n) || n < std::numeric_limits<T>::lowest() || n > std::numeric_limits<T>::max()
                || (std::is_integral_v<T> && std::trunc(n) != n)) return false;
        out = static_cast<T>(n);
    }
    return true;
}

// A typed_memory_view is borrowed WASM memory. Slice before ZBarcode_Delete().
val copyBytes(const unsigned char *data, size_t size) {
    return val(typed_memory_view(size, data)).call<val>("slice");
}

template<typename T, typename Fill>
val elements(const T *item, Fill fill) {
    auto list = val::array();
    for (; item; item = item->next) {
        auto obj = val::object();
        obj.set("x", item->x);
        obj.set("y", item->y);
        fill(obj, *item);
        list.call<void>("push", obj);
    }
    return list;
}

val vectorData(const zint_vector &v) {
    auto out = val::object();
    out.set("width", v.width);
    out.set("height", v.height);
    out.set("rectangles", elements(v.rectangles, [](val &o, const auto &r) {
        o.set("height", r.height);
        o.set("width", r.width);
        o.set("colour", r.colour);
    }));
    out.set("hexagons", elements(v.hexagons, [](val &o, const auto &h) {
        o.set("diameter", h.diameter);
        o.set("rotation", h.rotation);
    }));
    out.set("strings", elements(v.strings, [](val &o, const auto &s) {
        o.set("fsize", s.fsize);
        o.set("width", s.width);
        o.set("rotation", s.rotation);
        o.set("halign", s.halign);
        o.set("length", s.length);
        o.set("text", std::string(reinterpret_cast<const char *>(s.text), s.length));
    }));
    out.set("circles", elements(v.circles, [](val &o, const auto &c) {
        o.set("diameter", c.diameter);
        o.set("width", c.width);
        o.set("colour", c.colour);
    }));
    return out;
}

enum class Output { File, Buffer, Vector };

val encode(const val &props, const std::string &data, Output output) {
    std::unique_ptr<zint_symbol, decltype(&ZBarcode_Delete)> symbol(ZBarcode_Create(), ZBarcode_Delete);
    if (!symbol) return error(ZINT_ERROR_MEMORY, "Cannot create Zint symbol");
    if (props.isNull() || props.typeOf().as<std::string>() != "object")
        return error(ZINT_ERROR_INVALID_OPTION, "Expected an options object");
    auto &s = *symbol;
#define READ(name, type) if (!readOption(props, #name, s.name)) return error(ZINT_ERROR_INVALID_OPTION, "Invalid " #name);
    SYMBOL_OPTIONS(READ)
#undef READ
    if (props.hasOwnProperty("structapp") && !props["structapp"].isUndefined()) {
        const val sa = props["structapp"];
        if (sa.isNull() || sa.typeOf().as<std::string>() != "object"
                || !readOption(sa, "index", s.structapp.index) || !readOption(sa, "count", s.structapp.count)
                || !readOption(sa, "id", s.structapp.id))
            return error(ZINT_ERROR_INVALID_OPTION, "Invalid structapp");
    }
    int length = 0, angle = 0;
    if (!readOption(props, "length", length) || length < 0 || static_cast<size_t>(length) > data.size())
        return error(ZINT_ERROR_INVALID_DATA, "Invalid length in bytes");
    if (!readOption(props, "rotate_angle", angle))
        return error(ZINT_ERROR_INVALID_OPTION, "Invalid rotate_angle");

    const auto *bytes = reinterpret_cast<const unsigned char *>(data.c_str());
    int code;
    if (output == Output::File) {
        s.output_options = (s.output_options & ~BARCODE_STDOUT) | BARCODE_MEMORY_FILE;
        code = ZBarcode_Encode_and_Print(&s, bytes, length, angle);
    } else if (output == Output::Vector) {
        code = ZBarcode_Encode_and_Buffer_Vector(&s, bytes, length, angle);
    } else {
        code = ZBarcode_Encode_and_Buffer(&s, bytes, length, angle);
    }
    if (code >= ZINT_ERROR) return error(code, s.errtxt);

    auto result = val::object();
    result.set("result", true);
    if (code != 0) {
        result.set("warningCode", code);
        result.set("warning", std::string(s.errtxt));
    }
    if (output == Output::File && s.memfile && s.memfile_size > 0) {
        result.set("file", copyBytes(s.memfile, s.memfile_size));
    } else if (output == Output::Vector && s.vector) {
        result.set("vector", vectorData(*s.vector));
    } else if (output == Output::Buffer && s.bitmap) {
        const size_t pixels = static_cast<size_t>(s.bitmap_width) * s.bitmap_height;
        const size_t channels = s.output_options & OUT_BUFFER_INTERMEDIATE ? 1 : 3;
        result.set("bitmap_width", s.bitmap_width);
        result.set("bitmap_height", s.bitmap_height);
        result.set("bitmap", copyBytes(s.bitmap, pixels * channels));
        result.set("alphamap", s.alphamap ? copyBytes(s.alphamap, pixels) : val::null());
    } else {
        return error(ZINT_ERROR_ENCODING_PROBLEM, "Zint returned no output");
    }
    return result;
}

struct ZintWrapper {
    FileResult encodeAndPrint(ZintOptions props, const std::string &data) const {
        return FileResult(encode(props, data, Output::File));
    }
    VectorResult encodeAndVector(ZintOptions props, const std::string &data) const {
        return VectorResult(encode(props, data, Output::Vector));
    }
    BufferResult encodeAndBuffer(ZintOptions props, const std::string &data) const {
        return BufferResult(encode(props, data, Output::Buffer));
    }
    std::string barcodeName(int id) const {
        char name[32];
        return ZBarcode_BarcodeName(id, name) == 0 ? name : "";
    }
    unsigned cap(int id, unsigned flags) const { return ZBarcode_Cap(id, flags); }
    float defaultXdim(int id) const { return ZBarcode_Default_Xdim(id); }
    float scaleFromXdimDp(int id, float x, float dpmm, const std::string &type) const {
        return ZBarcode_Scale_From_XdimDp(id, x, dpmm, type.c_str());
    }
    float xdimDpFromScale(int id, float scale, float xOrDpmm, const std::string &type) const {
        return ZBarcode_XdimDp_From_Scale(id, scale, xOrDpmm, type.c_str());
    }
    int version() const { return ZBarcode_Version(); }
};
} // namespace

EMSCRIPTEN_BINDINGS(wasmzint) {
#define FIELD(name, type) "  " #name "?: " #type ";\n"
    register_type<ZintOptions>("ZintOptions", "{\n" SYMBOL_OPTIONS(FIELD)
        "  length?: number;\n  rotate_angle?: 0 | 90 | 180 | 270;\n"
        "  structapp?: { index: number; count: number; id?: string };\n}");
#undef FIELD
#define RESULT "{ result: false; errorCode: number; error: string } |\n  { result: true; warningCode?: number; warning?: string; "
    register_type<FileResult>("FileResult", RESULT "file: Uint8Array }");
    register_type<BufferResult>("BufferResult", RESULT
        "bitmap_width: number; bitmap_height: number; bitmap: Uint8Array; alphamap: Uint8Array | null }");
    register_type<VectorResult>("VectorResult", RESULT R"(vector: {
    width: number; height: number;
    rectangles: { x: number; y: number; height: number; width: number; colour: number }[];
    hexagons: { x: number; y: number; diameter: number; rotation: number }[];
    strings: { x: number; y: number; fsize: number; width: number; rotation: number; halign: number; length: number; text: string }[];
    circles: { x: number; y: number; diameter: number; width: number; colour: number }[];
  } })");
#undef RESULT
    class_<ZintWrapper>("ZintWrapper")
        .constructor<>()
        .function("encodeAndPrint(options, data)", &ZintWrapper::encodeAndPrint)
        .function("encodeAndVector(options, data)", &ZintWrapper::encodeAndVector)
        .function("encodeAndBuffer(options, data)", &ZintWrapper::encodeAndBuffer)
        .function("barcodeName(symbolId)", &ZintWrapper::barcodeName)
        .function("cap(symbolId, flags)", &ZintWrapper::cap)
        .function("defaultXdim(symbolId)", &ZintWrapper::defaultXdim)
        .function("scaleFromXdimDp(symbolId, xDimMm, dpmm, filetype)", &ZintWrapper::scaleFromXdimDp)
        .function("xdimDpFromScale(symbolId, scale, xDimMmOrDpmm, filetype)", &ZintWrapper::xdimDpFromScale)
        .function("version", &ZintWrapper::version);
}
