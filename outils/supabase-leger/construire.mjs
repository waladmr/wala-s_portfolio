import * as esbuild from 'esbuild';
import path from 'path';
import { fileURLToPath } from 'url';
const ici = path.dirname(fileURLToPath(import.meta.url));
const cales = { '@supabase/realtime-js': path.join(ici, 'cales/realtime.js'), '@supabase/functions-js': path.join(ici, 'cales/functions.js') };
await esbuild.build({
  entryPoints: [path.join(ici, 'node_modules/@supabase/supabase-js/dist/index.mjs')], bundle: true, minify: true, format: 'iife', globalName: 'supabase',
  platform: 'browser', target: 'es2020', legalComments: 'none', outfile: path.join(ici, '../../js/vendor/supabase-2.120.0-leger.js'),
  plugins: [{ name: 'cales', setup(b) { b.onResolve({ filter: /^@supabase\/(realtime|functions)-js$/ }, a => ({ path: cales[a.path] })); } }]
});
await esbuild.build({
  entryPoints: [path.join(ici, 'node_modules/@supabase/realtime-js/dist/module/index.js')], bundle: true, minify: true, format: 'iife', globalName: 'YARealtime',
  platform: 'browser', target: 'es2020', legalComments: 'none', outfile: path.join(ici, '../../js/vendor/supabase-realtime-2.120.0.js')
});
