// Bundles lambda/index.mjs (plus the shared solver it imports) into one file and zips it.
// Run: npm run package-lambda   ->   lambda/dist/lambda.zip   (upload this to AWS Lambda)
import { build } from "esbuild";
import AdmZip from "adm-zip";
import { mkdirSync, readFileSync, rmSync } from "node:fs";

rmSync("lambda/dist", { recursive: true, force: true });
mkdirSync("lambda/dist", { recursive: true });

await build({
  entryPoints: ["lambda/index.mjs"],
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  outfile: "lambda/dist/index.mjs",
  external: ["@aws-sdk/*"], // already in the Lambda runtime
  minify: false,
});

const zip = new AdmZip();
zip.addFile("index.mjs", readFileSync("lambda/dist/index.mjs"));
zip.addFile("package.json", Buffer.from(JSON.stringify({ type: "module" })));
zip.writeZip("lambda/dist/lambda.zip");
console.log("Wrote lambda/dist/lambda.zip (handler: index.handler)");
