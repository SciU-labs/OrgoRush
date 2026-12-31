import { register } from "node:module";
register("./test-bundled-loader.mjs", import.meta.url);
