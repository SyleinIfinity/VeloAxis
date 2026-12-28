import { writeFile } from "node:fs/promises";
import openapiTS, { astToString } from "openapi-typescript";

const schema = new URL("../contracts/openapi/openapi.json", import.meta.url);
const target = new URL("./packages/api-client/generated/schema.ts", import.meta.url);
const header = "// Generated from contracts/openapi/openapi.json. Do not edit.\n\n";
await writeFile(target, header + astToString(await openapiTS(schema)));
