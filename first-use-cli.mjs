#!/usr/bin/env node
import {readFile} from 'node:fs/promises';
import {firstUseReport} from './first-use.mjs';
try {
  if (process.argv.length!==3) throw new Error('Usage: node first-use-cli.mjs trace.json');
  const input=JSON.parse(await readFile(process.argv[2],'utf8'));
  console.log(JSON.stringify(firstUseReport(input),null,2));
} catch (error) {
  console.error(error.message);
  process.exitCode=2;
}
