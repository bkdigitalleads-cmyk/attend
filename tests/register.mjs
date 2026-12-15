// Lets `node --test` load the app's plain .ts modules (Node strips the types).
// Native modules are swapped for an empty stub, and extensionless relative
// imports ('./db') are resolved to their .ts file. See tests/README.md.
import { register } from 'node:module';

register('./hooks.mjs', import.meta.url);
