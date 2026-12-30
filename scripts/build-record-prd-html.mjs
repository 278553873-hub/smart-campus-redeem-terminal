import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const galleryDir = path.resolve(__dirname, 'prd-record-gallery');
const tmpOutDir = path.resolve(rootDir, '.tmp-prd-record-build');
const targetHtmlPath = path.resolve(rootDir, 'docs/演示项目/教师手机端/PRD-记录页卡片与弹窗样式规范.html');

const inlineBottomSheetPath = path.resolve(galleryDir, 'InlineBottomSheet.tsx');
const realBottomSheetPath = path.resolve(rootDir, 'mobile-app/components/ui/MobileBottomSheet.tsx');
const realAssetsImagesPath = path.resolve(rootDir, 'mobile-app/assets/images.ts');
const realAssetsImagesNoExt = path.resolve(rootDir, 'mobile-app/assets/images');

// 轻量图片资源桩：PRD 不依赖真实大 PNG，防止把无关大图打进离线单文件 HTML
const assetsStubPlugin = {
  name: 'prd-assets-stub',
  enforce: 'pre',
  resolveId(source, importer) {
    if (source.endsWith('MobileBottomSheet') || source.endsWith('MobileBottomSheet.tsx')) {
      if (importer && !importer.includes('InlineBottomSheet')) {
        return inlineBottomSheetPath;
      }
    }
    if (importer) {
      const resolved = path.resolve(path.dirname(importer), source);
      if (resolved === realBottomSheetPath) {
        return inlineBottomSheetPath;
      }
      if (resolved === realAssetsImagesPath || resolved === realAssetsImagesNoExt) {
        return '\0prd-assets-stub';
      }
    }
    if (/\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(source)) {
      return '\0prd-empty-img';
    }
    return null;
  },
  load(id) {
    if (id === '\0prd-assets-stub') {
      return `
        const emptyProxy = new Proxy({}, { get: () => '' });
        export const ASSETS = new Proxy({ HIGHLIGHT_DEFAULTS: emptyProxy }, {
          get(target, prop) { return prop in target ? target[prop] : emptyProxy; }
        });
      `;
    }
    if (id === '\0prd-empty-img') {
      return 'export default "";';
    }
    return null;
  },
};

import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

async function run() {
  fs.rmSync(tmpOutDir, { recursive: true, force: true });

  await build({
    root: rootDir,
    configFile: false,
    logLevel: 'warn',
    plugins: [assetsStubPlugin, react()],
    css: {
      postcss: {
        plugins: [
          tailwindcss({
            content: [
              path.resolve(rootDir, 'mobile-app/**/*.{js,ts,jsx,tsx}'),
              path.resolve(galleryDir, '**/*.{js,ts,jsx,tsx}'),
            ],
            future: { hoverOnlyWhenSupported: true },
          }),
          autoprefixer(),
        ],
      },
    },
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    build: {
      outDir: tmpOutDir,
      emptyOutDir: true,
      cssCodeSplit: false,
      assetsInlineLimit: 0,
      minify: 'esbuild',
      lib: {
        entry: path.resolve(galleryDir, 'main.tsx'),
        name: 'RecordPrdGallery',
        formats: ['iife'],
        fileName: () => 'bundle.js',
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
          assetFileNames: 'bundle.[ext]',
        },
      },
    },
  });

  const jsCode = fs.readFileSync(path.resolve(tmpOutDir, 'bundle.js'), 'utf8');
  const cssFile = fs.readdirSync(tmpOutDir).find(name => name.endsWith('.css'));
  const cssCode = cssFile ? fs.readFileSync(path.resolve(tmpOutDir, cssFile), 'utf8') : '';

  // 防止 JS 字符串内的 </script> 提前闭合 script 标签
  const safeJs = jsCode.replace(/<\/script>/gi, '<\\/script>');
  const safeCss = cssCode.replace(/<\/style>/gi, '<\\/style>');

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>教师手机端 · 记录页卡片与弹窗样式核对清单</title>
  <style>
${safeCss}
  </style>
</head>
<body>
  <div id="root"></div>
  <script>
${safeJs}
  </script>
</body>
</html>
`;

  fs.writeFileSync(targetHtmlPath, html, 'utf8');
  fs.rmSync(tmpOutDir, { recursive: true, force: true });

  const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(`✅ 已生成真实组件交互版 PRD HTML：${targetHtmlPath} (${sizeKb} KB)`);
}

run().catch(err => {
  fs.rmSync(tmpOutDir, { recursive: true, force: true });
  console.error(err);
  process.exit(1);
});
