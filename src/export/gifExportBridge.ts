export interface GifOptions {
  fps: number;
  quality: number;
  loop: boolean;
  transparent: boolean;
}

export interface SpriteSheetOptions {
  fps: number;
  columns: number;
}

export type OnProgress    = (current: number, total: number) => void;
export type GifExportFn   = (options: GifOptions,         onProgress: OnProgress) => Promise<void>;
export type SheetExportFn = (options: SpriteSheetOptions, onProgress: OnProgress) => Promise<void>;

let _gifFn:   GifExportFn   | null = null;
let _sheetFn: SheetExportFn | null = null;

export const registerGifExport     = (fn: GifExportFn)   => { _gifFn   = fn; };
export const unregisterGifExport   = ()                   => { _gifFn   = null; };
export const callGifExport         = (o: GifOptions,         p: OnProgress) =>
  _gifFn   ? _gifFn(o, p)   : Promise.reject(new Error("Canvas not ready"));

export const registerSheetExport   = (fn: SheetExportFn) => { _sheetFn = fn; };
export const unregisterSheetExport = ()                   => { _sheetFn = null; };
export const callSheetExport       = (o: SpriteSheetOptions, p: OnProgress) =>
  _sheetFn ? _sheetFn(o, p) : Promise.reject(new Error("Canvas not ready"));
