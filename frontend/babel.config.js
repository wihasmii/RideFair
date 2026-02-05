// Replace import.meta.env (and .MODE) in dependencies like zustand so Expo web bundle works.
// Without this, code that checks import.meta.env.MODE throws "import.meta may only appear in a module".
function getTypes() {
  return require('@babel/core').types;
}

module.exports = function (api) {
  api.cache(true);

  const replaceImportMetaEnv = () => ({
    name: 'replace-import-meta-env',
    visitor: {
      MemberExpression(path) {
        const t = getTypes();
        const obj = path.node.object;
        const prop = path.node.property;
        // import.meta.env
        if (
          obj.type === 'MetaProperty' &&
          obj.meta.name === 'import' &&
          obj.property.name === 'meta' &&
          prop.name === 'env'
        ) {
          path.replaceWith(
            t.objectExpression([
              t.objectProperty(
                t.identifier('MODE'),
                t.logicalExpression(
                  '||',
                  t.memberExpression(t.memberExpression(t.identifier('process'), t.identifier('env')), t.identifier('NODE_ENV')),
                  t.stringLiteral('development')
                )
              ),
            ])
          );
          return;
        }
        // import.meta.env.MODE
        if (
          obj.type === 'MemberExpression' &&
          obj.property.name === 'env' &&
          obj.object.type === 'MetaProperty' &&
          obj.object.meta.name === 'import' &&
          obj.object.property.name === 'meta' &&
          prop.name === 'MODE'
        ) {
          path.replaceWith(
            t.logicalExpression(
              '||',
              t.memberExpression(t.memberExpression(t.identifier('process'), t.identifier('env')), t.identifier('NODE_ENV')),
              t.stringLiteral('development')
            )
          );
        }
      },
    },
  });

  return {
    presets: ['babel-preset-expo'],
    plugins: ['@babel/plugin-syntax-import-meta', replaceImportMetaEnv],
  };
};
