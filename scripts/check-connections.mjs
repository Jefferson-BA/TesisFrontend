import ts from 'typescript';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const backend = resolve(
  process.env.BACKEND_PROJECT_DIR ||
    (existsSync(resolve(root, '../backend/package.json'))
      ? resolve(root, '../backend')
      : resolve(root, '../../backend/backend')),
);
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(resolve(dir, entry.name))
      : [resolve(dir, entry.name)],
  );
}
if (!existsSync(resolve(backend, 'src')))
  throw new Error('No se encontró el backend. Configura BACKEND_PROJECT_DIR.');
const problems = [];
const routes = [];
const verbNames = new Map(
  ['Get', 'Post', 'Patch', 'Put', 'Delete'].map((name) => [
    name,
    name.toUpperCase(),
  ]),
);
function decorators(node) {
  return ts.canHaveDecorators(node) ? ts.getDecorators(node) || [] : [];
}
function annotation(node, name) {
  return decorators(node)
    .map((d) => d.expression)
    .find((e) => ts.isCallExpression(e) && e.expression.getText() === name);
}
function literal(node) {
  if (!node) return '';
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateExpression(node))
    return (
      node.head.text +
      node.templateSpans.map((s) => ':dynamic' + s.literal.text).join('')
    );
  return null;
}
function join(a, b) {
  return (
    '/' +
    [a, b]
      .filter(Boolean)
      .join('/')
      .replace(/^\/+|\/+$/g, '')
  );
}
for (const file of files(resolve(backend, 'src')).filter(
  (p) => p.endsWith('.ts') && !p.endsWith('.spec.ts'),
)) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  for (const node of source.statements) {
    if (!ts.isClassDeclaration(node)) continue;
    const controller = annotation(node, 'Controller');
    if (!controller) continue;
    const prefix = literal(controller.arguments[0]);
    for (const member of node.members)
      for (const [name, verb] of verbNames) {
        const route = annotation(member, name);
        if (route)
          routes.push({
            verb,
            path: join(prefix, literal(route.arguments[0])),
          });
      }
  }
}
const apiCalls = [];
const pageRoutes = new Set(
  files(resolve(root, 'src/pages'))
    .filter((p) => p.endsWith('.astro'))
    .map(
      (p) =>
        '/' +
        relative(resolve(root, 'src/pages'), p)
          .replaceAll('\\', '/')
          .replace(/(?:^|\/)index\.astro$/, '')
          .replace(/\.astro$/, '')
          .replace(/\/$/, ''),
    ),
);
let links = 0;
for (const file of files(resolve(root, 'src')).filter((p) =>
  /\.(ts|tsx|astro)$/.test(p),
)) {
  const text = readFileSync(file, 'utf8');
  if (/\.tsx?$/.test(file)) {
    const source = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const apiAlias =
      /import\s*\{\s*api\s+as\s+axios\s*\}\s*from\s*['"]@\/api\/axios/.test(
        text,
      );
    function visit(node) {
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression)
      ) {
        const receiver = node.expression.expression.getText(source),
          verb = node.expression.name.text.toUpperCase();
        if (
          ['api', 'publicApi', 'sessionApi', 'axios'].includes(receiver) &&
          ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'].includes(verb)
        ) {
          const path = literal(node.arguments[0]);
          if (path === null)
            problems.push(
              `${relative(root, file)}: llamada HTTP sin ruta comprobable`,
            );
          else if (
            receiver === 'sessionApi' ||
            (receiver === 'axios' && !apiAlias && path.startsWith('/api/'))
          ) {
            if (!['/session', '/api/session'].includes(path))
              problems.push(`Ruta Astro desconocida: ${path}`);
          } else apiCalls.push({ verb, path, file });
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  for (const match of text.matchAll(
    /(?:href|url)\s*(?:=|:)\s*['"](\/[^'" ]*)['"]/g,
  )) {
    const path = match[1].split(/[?#]/)[0] || '/';
    if (path.startsWith('//')) {
      problems.push(`${relative(root, file)}: enlace sin protocolo ${path}`);
      continue;
    }
    links++;
    if (
      !pageRoutes.has(path) &&
      !existsSync(resolve(root, 'public', path.slice(1)))
    )
      problems.push(
        `${relative(root, file)}: página o recurso inexistente ${path}`,
      );
  }
  for (const match of text.matchAll(/href=\{`(\/[^`]+)`\}/g)) {
    const path = match[1].split(/[?#]/)[0];
    if (path.includes('${')) continue; // El identificador de la entidad se valida al consultar Nest.
    links++;
    if (!pageRoutes.has(path))
      problems.push(
        `${relative(root, file)}: ruta dinámica sin página ${path}`,
      );
  }
  if (/href=['"]#['"]/.test(text))
    problems.push(`${relative(root, file)}: enlace vacío #`);
}
for (const call of apiCalls)
  if (
    !routes.some(
      (route) =>
        route.verb === call.verb &&
        route.path.split('/').length === call.path.split('/').length &&
        route.path
          .split('/')
          .every(
            (segment, index) =>
              segment.startsWith(':') ||
              call.path.split('/')[index].startsWith(':') ||
              segment === call.path.split('/')[index],
          ),
    )
  )
    problems.push(
      `${relative(root, call.file)}: ${call.verb} ${call.path} no existe en Nest`,
    );
// Check the browser proxy too: a Nest route alone does not make it reachable from Astro.
const policySource = ts.transpileModule(
  readFileSync(resolve(root, 'src/server/proxy-policy.ts'), 'utf8'),
  {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
    },
  },
).outputText;
const { proxyPolicy } = await import(
  'data:text/javascript;base64,' + Buffer.from(policySource).toString('base64')
);
for (const call of apiCalls) {
  const sample = call.path
    .split(/[?#]/)[0]
    .replace(/^\/+/, '')
    .replace(/:dynamic/g, '1');
  if (!proxyPolicy(sample, call.verb))
    problems.push(
      `${relative(root, call.file)}: ${call.verb} ${call.path} no esta permitido en el proxy Astro`,
    );
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
} else
  console.log(
    `Conexiones comprobadas: ${apiCalls.length} llamadas API, ${routes.length} rutas Nest, ${links} enlaces internos. Sin rutas huérfanas detectadas por el análisis estático.`,
  );
