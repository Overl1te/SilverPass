import Tesseract from 'tesseract.js/dist/tesseract.esm.min.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';

const { createWorker, OEM, PSM } = Tesseract;
const absolute = (url) => new URL(url, window.location.href).href;

export async function createImageWorker() {
    const worker = await createWorker('eng+rus', OEM.LSTM_ONLY, {
        workerPath: absolute(workerPath),
        corePath: absolute(corePath),
        langPath: absolute('/ocr'),
        workerBlobURL: false,
        cacheMethod: 'none',
    });
    try {
        await worker.setParameters({tessedit_pageseg_mode: PSM.SPARSE_TEXT});
        return worker;
    } catch (error) {
        await worker.terminate();
        throw error;
    }
}

export async function prepareImage(file) {
    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const {naturalWidth: width, naturalHeight: height} = image;
        if (!width || !height || width * height > 50_000_000) throw new Error('Image too large');
        const scale = Math.min(1.5, 2400 / Math.max(width, height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const cx = canvas.getContext('2d');
        if (!cx) throw new Error('Canvas unavailable');
        cx.fillStyle = '#fff';
        cx.fillRect(0, 0, canvas.width, canvas.height);
        cx.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas;
    } finally { URL.revokeObjectURL(url); }
}
