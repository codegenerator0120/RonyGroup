// Lets `node --test` load the app's TypeScript modules, which import each other without extensions
// (Next.js style). Tries "<specifier>.ts" for relative imports that don't resolve as written.
import { register } from "node:module";

register(
  "data:text/javascript," +
    encodeURIComponent(`
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (err) {
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\\.[cm]?[jt]sx?$/.test(specifier))
      return next(specifier + ".ts", context);
    throw err;
  }
}`),
  import.meta.url,
);
