/* ============================================================
   images.js — bring a picked photo down to size in the browser.

   Needs: nothing. uploadImage needs online.js and auth.js.
   Gives: imageWidth, shrinkImage, imageDataUrl, uploadImage.
   Server: supabase/functions/image (checks and re-encodes it again).
   ============================================================ */

/* The width of a picked image, in pixels, as it stands upright. */
function imageWidth(file) {
    return createImageBitmap(file).then(function (bitmap) { return bitmap.width; });
}

/* Scale to at most `maxWidth` pixels wide and re-encode as JPEG.
   createImageBitmap applies the photo's EXIF rotation, so phone pictures
   arrive upright. */
function shrinkImage(file, maxWidth, quality) {
    return createImageBitmap(file).then(function (bitmap) {
        var width = Math.round(bitmap.width * Math.min(1, maxWidth / bitmap.width));
        var height = Math.max(1, Math.round(bitmap.height * width / bitmap.width));
        // halve step by step, then the last step to size: one big jump
        // skips pixels and breaks up fine lines
        var source = bitmap, sw = bitmap.width, sh = bitmap.height;
        while (sw / 2 >= width) {
            var half = document.createElement("canvas");
            half.width = Math.round(sw / 2);
            half.height = Math.max(1, Math.round(sh / 2));
            var hc = half.getContext("2d");
            hc.imageSmoothingQuality = "high";
            hc.drawImage(source, 0, 0, sw, sh, 0, 0, half.width, half.height);
            source = half; sw = half.width; sh = half.height;
        }
        var canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff";                  // a transparent PNG goes on white, not black
        ctx.fillRect(0, 0, width, height);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(source, 0, 0, sw, sh, 0, 0, width, height);
        return new Promise(function (resolve, reject) {
            canvas.toBlob(function (blob) {
                if (blob) resolve(blob); else reject(new Error("encode"));
            }, "image/jpeg", quality || 0.9);
        });
    });
}

/* The offline build keeps a small picture in localStorage as a data URL. */
function imageDataUrl(blob) {
    return new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onload = function () { resolve(reader.result); };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

/* Shrink, send, and get back where it is kept: { image }. Offline,
   `image` is a small data URL; online, a public URL. */
function uploadImage(file, maxWidth) {
    return shrinkImage(file, maxWidth || 1200, 0.9).then(function (blob) {
        //online-start
        var form = new FormData();
        form.append("env", DB_ENV);
        form.append("file", blob, "image.jpg");
        return accessToken().then(function (token) { return callFunction("image", form, token); });
        //online-end
        return shrinkImage(blob, 400, 0.8).then(imageDataUrl).then(function (url) { return { image: url }; });
    });
}
