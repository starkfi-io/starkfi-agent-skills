#!/usr/bin/env node
import { mainCli } from "../scripts/setup.mjs";

const argv = process.argv.slice(2);
await mainCli(argv);
