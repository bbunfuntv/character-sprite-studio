declare module "gif-encoder-2" {
  class GIFEncoder {
    constructor(width: number, height: number, algorithm?: string, useGlobalPalette?: boolean, maxColors?: number);
    start(): void;
    finish(): void;
    setRepeat(repeat: number): void;
    setDelay(delay: number): void;
    setQuality(quality: number): void;
    setTransparent(color: number | boolean): void;
    addFrame(ctx: CanvasRenderingContext2D): void;
    out: { getData(): Uint8Array<ArrayBuffer> };
  }
  export = GIFEncoder;
}
