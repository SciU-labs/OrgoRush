import {build} from "esbuild";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
await mkdir(".tmp",{recursive:true});
const root=process.env.A3_BASELINE==="1"?(process.env.A3_BASELINE_ROOT??".tmp/a3-baseline"):".";
await build({entryPoints:[resolve(root,"app/page.tsx")],outfile:".tmp/a3-audit-page.mjs",bundle:true,platform:"node",format:"esm",packages:"external",loader:{".css":"empty"},logLevel:"warning"});
