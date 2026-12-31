// index.html loads these dual browser/CommonJS scripts as classic scripts.
// Use the same exports for editor checks without adding runtime imports.
declare const Infantry: typeof import('./infantry')
declare const FieldGuide: typeof import('./field-guide')
declare const createTrials: typeof import('./trial')
declare const createReport: typeof import('./report')
