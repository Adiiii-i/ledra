<script lang="ts">
	let {
		onExtracted,
	}: {
		onExtracted: (text: string, filename: string) => void;
	} = $props();

	let fileInput: HTMLInputElement;
	let extracting = $state(false);

	function triggerUpload() {
		fileInput?.click();
	}

	async function handleFile(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		const ext = file.name.split('.').pop()?.toLowerCase() || '';
		const isPdf = file.type === 'application/pdf' || ext === 'pdf';
		const isExcel = ['xlsx', 'xls', 'ods'].includes(ext);
		const isTextLike = ['csv', 'tsv', 'txt', 'json', 'xml'].includes(ext);

		if (!isPdf && !isExcel && !isTextLike) {
			alert('Please upload a PDF, Excel (.xlsx/.xls), CSV, TXT, JSON (GSTR-2B), or XML file.');
			input.value = '';
			return;
		}

		extracting = true;
		try {
			if (isExcel) {
				const buffer = await file.arrayBuffer();
				const XLSX = await import('xlsx');
				const workbook = XLSX.read(buffer, { type: 'array' });
				const parts: string[] = [];
				for (const sheetName of workbook.SheetNames) {
					const sheet = workbook.Sheets[sheetName];
					const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false }).trim();
					if (csv) {
						parts.push(`--- Sheet: ${sheetName} ---\n${csv}`);
					}
				}
				const combined = parts.join('\n\n').slice(0, 250000);
				if (!combined) {
					alert('Uploaded Excel workbook appears to be empty.');
					return;
				}
				onExtracted(combined, file.name);
				return;
			}

			if (isTextLike) {
				const rawText = await file.text();
				const trimmed = rawText.trim().slice(0, 250000);
				if (!trimmed) {
					alert('Uploaded file appears to be empty.');
					return;
				}
				onExtracted(trimmed, file.name);
				return;
			}

			const arrayBuffer = await file.arrayBuffer();
			const pdfjsLib = await import('pdfjs-dist');
			pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

			const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
			let fullText = '';

			for (let i = 1; i <= pdf.numPages; i++) {
				const page = await pdf.getPage(i);
				const content = await page.getTextContent();
				const pageText = content.items
					.map((item: unknown) =>
						typeof item === 'object' && item !== null && 'str' in item
							? String((item as { str: unknown }).str)
							: ''
					)
					.join(' ');
				fullText += pageText + '\n\n';
			}

			onExtracted(fullText.trim(), file.name);
		} catch (err) {
			console.error('File extraction failed:', err);
			alert('Failed to read file. Please try pasting the text manually.');
		} finally {
			extracting = false;
			input.value = '';
		}
	}
</script>

<input
	type="file"
	accept=".pdf,.xlsx,.xls,.ods,.csv,.tsv,.txt,.json,.xml"
	class="hidden-input"
	bind:this={fileInput}
	onchange={handleFile}
/>

<button
	type="button"
	class="upload-btn"
	onclick={triggerUpload}
	disabled={extracting}
	title="Attach PDF, Excel (.xlsx), CSV, JSON, or TXT"
	aria-label="Attach PDF, Excel (.xlsx), CSV, JSON, or TXT"
>
	{#if extracting}
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="spin">
			<path d="M21 12a9 9 0 11-6.219-8.56"/>
		</svg>
	{:else}
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
			<path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/>
		</svg>
	{/if}
</button>

<style>
	.hidden-input {
		display: none;
	}

	.upload-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 30px;
		height: 30px;
		background: none;
		border: none;
		color: var(--color-text-muted);
		cursor: pointer;
		border-radius: 6px;
		transition: all 0.15s;
		flex-shrink: 0;
	}
	.upload-btn:hover:not(:disabled) {
		color: var(--color-text-primary);
		background: var(--color-surface-overlay);
	}
	.upload-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.spin {
		animation: spin 1s linear infinite;
	}

	@keyframes spin {
		from { transform: rotate(0deg); }
		to { transform: rotate(360deg); }
	}
</style>
