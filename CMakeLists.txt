cmake_minimum_required(VERSION 3.24)
project(WASMZint LANGUAGES C CXX)
if(NOT EMSCRIPTEN)
    message(FATAL_ERROR "Use build.sh or build.bat to configure the Emscripten toolchain")
endif()

# Redirect upstream find_package() calls to the pinned, in-tree WASM targets.
set(CMAKE_POLICY_DEFAULT_CMP0077 NEW)
function(provide_package package target)
    string(TOLOWER "${package}" config)
    file(WRITE "${CMAKE_FIND_PACKAGE_REDIRECTS_DIR}/${config}-config.cmake"
        "add_library(${package}::${package} INTERFACE IMPORTED)\n"
        "target_link_libraries(${package}::${package} INTERFACE ${target})\n")
endfunction()

set(ZLIB_BUILD_SHARED OFF)
set(ZLIB_BUILD_TESTING OFF)
add_subdirectory(deps/zlib EXCLUDE_FROM_ALL)
provide_package(ZLIB zlibstatic)

set(PNG_SHARED OFF)
set(PNG_TESTS OFF)
set(PNG_TOOLS OFF)
set(PNG_HARDWARE_OPTIMIZATIONS OFF)
add_subdirectory(deps/libpng EXCLUDE_FROM_ALL)
provide_package(PNG png_static)

set(ZINT_STATIC ON)
set(ZINT_SHARED OFF)
set(ZINT_FRONTEND OFF)
set(ZINT_USE_GS1SE OFF)
set(ZINT_USE_QT OFF)
set(ZINT_UNINSTALL OFF)
add_subdirectory(deps/zint EXCLUDE_FROM_ALL)

add_library(bindings OBJECT src/zintbindings.cpp)
target_compile_features(bindings PRIVATE cxx_std_17)
target_link_libraries(bindings PRIVATE zint-static)

function(wasmzint_module name)
    add_executable(${name} $<TARGET_OBJECTS:bindings>)
    set_target_properties(${name} PROPERTIES
        RUNTIME_OUTPUT_DIRECTORY "${PROJECT_SOURCE_DIR}/dist"
        SUFFIX ".js")
    target_link_libraries(${name} PRIVATE zint-static)
    # Zint's PDF417 encoders need more than Emscripten's default 64 KiB stack.
    target_link_options(${name} PRIVATE -lembind -sMODULARIZE -sEXPORT_NAME=wasmzint
        -sSTACK_SIZE=5242880 -sALLOW_MEMORY_GROWTH -sFILESYSTEM=0 --emit-tsd ${name}.d.ts ${ARGN})
    set(outputs "${PROJECT_SOURCE_DIR}/dist/${name}.d.ts")
    if(name STREQUAL "wasmzint")
        list(APPEND outputs "${PROJECT_SOURCE_DIR}/dist/wasmzint.wasm")
    endif()
    add_custom_command(TARGET ${name} POST_BUILD BYPRODUCTS ${outputs}
        COMMAND ${CMAKE_COMMAND} -E true)
endfunction()

wasmzint_module(wasmzint)
wasmzint_module(wasmzint_sf -sSINGLE_FILE -sSINGLE_FILE_BINARY_ENCODE=0)
wasmzint_module(wasmzint_sf_es6 -sSINGLE_FILE -sSINGLE_FILE_BINARY_ENCODE=0 -sEXPORT_ES6)
