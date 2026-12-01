const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');

/** Ejecuta módulos reales de TypeScript y sustituye solo dependencias de plataforma. */
function loader(mocks = {}) {
  const cache = new Map();
  function load(name) {
    let filename = path.isAbsolute(name) ? name : path.join(root, name);
    if (!path.extname(filename)) filename += fs.existsSync(filename + '.ts') ? '.ts' : '.tsx';
    if (cache.has(filename)) return cache.get(filename).exports;
    const mod = { exports: {} }; cache.set(filename, mod);
    const nativeRequire = createRequire(filename);
    const localRequire = specifier => {
      if (Object.hasOwn(mocks, specifier)) return mocks[specifier];
      if (specifier.startsWith('@/')) return load(path.join(root, 'src', specifier.slice(2)));
      if (specifier.startsWith('.')) return load(path.resolve(path.dirname(filename), specifier));
      if (specifier === 'expo-crypto') return require('node:crypto');
      return nativeRequire(specifier);
    };
    const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
    vm.runInThisContext(`(function(require,module,exports){${outputText}\n})`, { filename })(localRequire, mod, mod.exports);
    return mod.exports;
  }
  return load;
}
module.exports = { loader };
