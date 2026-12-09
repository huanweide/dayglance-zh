// 本地自动更新构建配置：在原有配置上只改两处。
// 1) 输出到纯 ASCII 路径，避开中文/空格路径导致 NSIS 生成卸载器失败；
// 2) 更新源改成本机 generic feed，便于离线演示自动更新。
// 用法：npx electron-builder --prepackaged "dist-app\win-unpacked" --config electron-builder.local.cjs --win nsis --publish never
const base = require('./electron-builder.config.cjs');

module.exports = {
  ...base,
  directories: {
    ...base.directories,
    output: 'C:/dg-dist',
  },
  publish: {
    provider: 'generic',
    url: 'http://127.0.0.1:5200/',
  },
};
