// 第 89 批：轻量静态检查（只启用高价值正确性规则；不做风格强制）
// 经典 <script> 拼接共享全局作用域：每个文件把「其他文件」的顶层声明视为只读全局，
// 文件自身声明由解析器处理 —— 这样 no-redeclare 能抓同文件重复声明，no-undef 能抓跨文件拼写错误。
import globals from 'globals';
import fs from 'node:fs';

const SRC = ['g1_data.js', 'g2_world.js', 'g3_actors.js', 'g8_render.js', 'g8_tacz_core.js', 'g8_tacz.js', 'g4_setup.js', 'g4_game.js', 'g4_vehicles.js', 'g4_util.js', 'g6_account.js', 'g5_defs.js', 'g5_ui.js', 'g5_art.js', 'g5_boot.js'];
const own = new Map();
const all = new Set(['THREE', '_e2', '_e3']);
const re = /^(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm;
for (const f of SRC) {
  const names = new Set();
  try {
    const txt = fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8');
    let m; re.lastIndex = 0; while ((m = re.exec(txt))) { names.add(m[1]); all.add(m[1]); }
  } catch (e) { /* 文件可能尚未生成 */ }
  own.set(f, names);
}
const RULES = {
  'no-redeclare': 'error',
  'no-dupe-keys': 'error',
  'no-unreachable': 'error',
  'no-constant-condition': ['error', { checkLoops: false }],
  'no-func-assign': 'error',
  'no-obj-calls': 'error',
  'no-unsafe-negation': 'error',
  'valid-typeof': 'error',
  'no-undef': 'error'
};
export default SRC.map(f => {
  const gl = Object.assign({}, globals.browser);
  for (const n of all) { if (f === 'g3_actors.js' && (n === '_e2' || n === '_e3')) continue; if (n === 'THREE' || n === '_e2' || n === '_e3' || !own.get(f).has(n)) gl[n] = 'readonly'; }
  return {
    files: ['src/' + f],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'script', globals: gl },
    rules: RULES
  };
});
