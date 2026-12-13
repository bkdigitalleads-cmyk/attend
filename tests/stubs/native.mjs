// Stand-in for native modules the pure-TS checks never call.
const stub = new Proxy({}, { get: () => () => { throw new Error('native module called in a test'); } });
export default stub;
export const printToFileAsync = stub.printToFileAsync;
export const isAvailableAsync = stub.isAvailableAsync;
export const shareAsync = stub.shareAsync;
export const openDatabaseAsync = stub.openDatabaseAsync;
export const useColorScheme = stub.useColorScheme;
