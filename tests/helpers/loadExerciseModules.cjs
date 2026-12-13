const { readFileSync, existsSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function loadExerciseModules(overrides = {}) {
  const root = path.resolve(__dirname, '../..');
  const modules = new Map(), assetIds = new Map();
  const load = file => {
    if (modules.has(file)) return modules.get(file);
    if (/\.(gif|png)$/.test(file)) {
      if (!existsSync(file)) throw Error(`Missing asset ${file}`);
      if (!assetIds.has(file)) assetIds.set(file, assetIds.size + 1);
      return assetIds.get(file);
    }
    if (file.endsWith('.json')) {
      const json = JSON.parse(readFileSync(file, 'utf8'));
      return { default: json, ...json };
    }
    const exports = {};
    modules.set(file, exports);
    const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021,
    } }).outputText;
    vm.runInNewContext(code, { exports, require: name => {
      if (Object.hasOwn(overrides, name)) return overrides[name];
      if (!name.startsWith('.')) throw Error(`Unexpected unmocked dependency: ${name}`);
      const target = path.resolve(path.dirname(file), name);
      return load(existsSync(target) ? target : target + '.ts');
    } });
    return exports;
  };
  return file => load(path.join(root, file));
}
module.exports = { loadExerciseModules };
