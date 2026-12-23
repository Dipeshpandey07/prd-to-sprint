// Lets Node resolve the app's extensionless imports, such as "./workspace".
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const needsExtension = specifier.startsWith("./") && !/\.\w+$/.test(specifier) && context.parentURL?.endsWith(".ts");
    return nextResolve(needsExtension ? `${specifier}.ts` : specifier, context);
  },
});
