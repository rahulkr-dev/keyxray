/** Browser capabilities for sharing an image. Call only in the browser. */
export function shareSupport(file: File): { copy: boolean; share: boolean } {
	return {
		copy: typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function',
		share: typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
	};
}

export function downloadBlob(blob: Blob, filename: string): void {
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = filename;
	link.click();
	// Give the browser a moment to start the download before releasing the blob.
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyImage(blob: Blob): Promise<void> {
	await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
}

/** Opens the native share sheet. Resolves `false` if the person dismissed it. */
export async function shareFile(file: File, text: string): Promise<boolean> {
	try {
		await navigator.share({ files: [file], text });
		return true;
	} catch (error) {
		if (error instanceof DOMException && error.name === 'AbortError') return false;
		throw error;
	}
}
