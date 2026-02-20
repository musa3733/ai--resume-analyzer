export interface PdfConversionResult {
    imageUrl: string;
    file: File | null;
    error?: string;
}

let pdfjsLib: any = null;
let isLoading = false;
let loadPromise: Promise<any> | null = null;

async function loadPdfJs(): Promise<any> {
    if (pdfjsLib) return pdfjsLib;
    if (loadPromise) return loadPromise;

    isLoading = true;
    try {
        const pdfjsModule = await import('pdfjs-dist');
        const pdfjsWorker = await import('pdfjs-dist/build/pdf.worker.mjs');
        
        if (!pdfjsModule || !pdfjsWorker) {
            throw new Error('Failed to load PDF.js or its worker');
        }

        // Create a Blob containing the worker code
        const workerBlob = new Blob([pdfjsWorker.default], { type: 'text/javascript' });
        const workerUrl = URL.createObjectURL(workerBlob);

        // Configure PDF.js
        pdfjsModule.GlobalWorkerOptions.workerSrc = workerUrl;
        pdfjsLib = pdfjsModule;
        isLoading = false;

        return pdfjsLib;
    } catch (error) {
        isLoading = false;
        console.error('Error in loadPdfJs:', error);
        throw new Error('Failed to initialize PDF.js');
    }
}

export async function convertPdfToImage(
    file: File
): Promise<PdfConversionResult> {
    try {
        console.log('Starting PDF conversion...', file.name, file.size);
        
        const lib = await loadPdfJs();
        if (!lib) {
            throw new Error('PDF.js library failed to load');
        }
        console.log('PDF.js loaded successfully');

        const arrayBuffer = await file.arrayBuffer();
        console.log('File converted to ArrayBuffer');

        const loadingTask = lib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        console.log('PDF document loaded');

        const page = await pdf.getPage(1);
        console.log('First page retrieved');

        // Use a more modest scale to ensure better performance and compatibility
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement("canvas");
        
        // Limit maximum dimensions to prevent memory issues
        const MAX_DIMENSION = 4096;
        const scale = Math.min(
            1,
            MAX_DIMENSION / viewport.width,
            MAX_DIMENSION / viewport.height
        );
        
        canvas.width = viewport.width * scale;
        canvas.height = viewport.height * scale;
        
        const context = canvas.getContext("2d", { 
            alpha: false,
            willReadFrequently: true 
        });

        if (!context) {
            throw new Error('Failed to get canvas context');
        }

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        console.log('Canvas configured:', canvas.width, 'x', canvas.height);

        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";

        try {
            await page.render({ canvasContext: context, viewport }).promise;
            console.log('Page rendered to canvas');
        } catch (renderError) {
            console.error('Render error:', renderError);
            throw new Error(`Failed to render PDF page: ${renderError}`);
        }

        return new Promise((resolve, reject) => {
            try {
                canvas.toBlob(
                    (blob) => {
                        if (blob) {
                            console.log('Blob created successfully:', blob.size, 'bytes');
                            // Create a File from the blob with the same name as the pdf
                            const originalName = file.name.replace(/\.pdf$/i, "");
                            const imageFile = new File([blob], `${originalName}.png`, {
                                type: "image/png",
                            });

                            resolve({
                                imageUrl: URL.createObjectURL(blob),
                                file: imageFile,
                            });
                        } else {
                            reject(new Error('Failed to create image blob'));
                        }
                    },
                    "image/png",
                    0.95  // Slightly reduced quality for better performance
                );
            } catch (blobError) {
                reject(new Error(`Failed to create blob: ${blobError}`));
            }
        });
    } catch (err) {
        console.error('PDF conversion error:', err);
        return {
            imageUrl: "",
            file: null,
            error: err instanceof Error ? err.message : 'Unknown error during PDF conversion',
        };
    }
}