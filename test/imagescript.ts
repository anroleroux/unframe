// Stands in for ImageScript where deno.land can't be reached: enough to
// type-check the image function, and to let the others load beside it.
export class Image {
  bitmap: Uint8ClampedArray;
  constructor(public width: number, public height: number) { this.bitmap = new Uint8ClampedArray(width * height * 4); }
  encodeJPEG(_quality: number): Promise<Uint8Array> { return Promise.resolve(new Uint8Array([255, 216])); }
  static decode(_bytes: Uint8Array): Promise<Image | { frames: number }> { return Promise.resolve(new Image(1, 1)); }
}
