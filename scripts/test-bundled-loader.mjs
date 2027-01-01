// Route test-only Vite server imports through the existing bundled SSR helper.
export async function resolve(specifier, context, nextResolve) {
  if (specifier === "vite" && /\/tests\/[^/]+\.test\.mjs$/.test(context.parentURL ?? "")) {
    return { url: new URL("../tests/helpers/vite-test-adapter.mjs", import.meta.url).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
