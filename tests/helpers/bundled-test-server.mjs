import {createServer as createViteServer} from "vite";
import {build} from "esbuild";
import {mkdir, mkdtemp} from "node:fs/promises";
import {resolve, basename} from "node:path";
import {pathToFileURL} from "node:url";

// Optional local SSR alternative. The same source modules and test assertions
// are used. Bundles live in a unique workspace directory for inspection.
export async function createServer(options) {
  if(process.env.ORGORUSH_BUNDLED_TEST_LOADER!=="1") return createViteServer(options);
  await mkdir(".tmp",{recursive:true});
  const directory=await mkdtemp(resolve(".tmp/a3-test-"));
  const modules=new Map();
  return {
    async ssrLoadModule(path) {
      if(!modules.has(path)) modules.set(path,(async()=>{
        const outfile=resolve(directory,basename(path).replace(/\.[^.]+$/,"")+".mjs");
        await build({entryPoints:[resolve("."+path)],outfile,bundle:true,platform:"node",
          format:"esm",packages:"external",loader:{".css":"empty"},logLevel:"silent"});
        return import(pathToFileURL(outfile).href);
      })());
      return modules.get(path);
    },
    async close() {}
  };
}
