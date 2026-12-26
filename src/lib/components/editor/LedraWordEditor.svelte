<script lang="ts">
	import { onDestroy } from 'svelte';
	import { diffLines } from 'diff';
	import { page } from '$app/stores';
	import PdfUploader from '$lib/components/agent/PdfUploader.svelte';

	export type EditorClient = {
		id: string;
		name: string;
		pan: string | null;
		gstin: string | null;
		tan: string | null;
		financialYear: string;
	};

	export type EditorMessage = {
		id?: string;
		role: 'user' | 'agent';
		content: string;
		timestamp: number;
		attachmentName?: string;
		thoughtSteps?: string[];
		diffStats?: { filename: string; label: string; added: number; removed: number };
	};

	export type WorkflowKind = 'notice_reply' | 'form_3cd' | 'gst_return' | 'tds_return' | 'mis_memo';

	type ModelOption = {
		id: string;
		label: string;
		available: boolean;
		note: string;
	};

	const MODELS: ModelOption[] = [
		{ id: 'GPT-4o Mini', label: 'GPT-4o Mini', available: true, note: 'Available' },
		{ id: 'GPT-4o', label: 'GPT-4o', available: false, note: 'Credits required' },
		{ id: 'Claude 3.5', label: 'Claude 3.5', available: false, note: 'Credits required' }
	];

	let {
		documentId = $bindable<string | null>(null),
		workflowType,
		title = $bindable('Untitled.docx'),
		filename = $bindable('Untitled.docx'),
		subType = $bindable(''),
		status = $bindable('draft'),
		isPinned = $bindable(false),
		clientId = $bindable(''),
		clients = [],
		initialContent = '',
		initialHtml = '',
		initialMessages = [],
		initialCitations = [],
		initialGstnJson = null,
		initialFvuText = '',
		initialStructured = null,
		subTypeOptions = [],
		samplePrompt = '',
		placeholderPrompt = 'Paste notice, ledger, or ask Conductor to draft...'
	}: {
		documentId?: string | null;
		workflowType: WorkflowKind;
		title?: string;
		filename?: string;
		subType?: string;
		status?: string;
		isPinned?: boolean;
		clientId?: string;
		clients?: EditorClient[];
		initialContent?: string;
		initialHtml?: string;
		initialMessages?: EditorMessage[];
		initialCitations?: Array<{ text: string; confidence: 'high' | 'medium' | 'low'; verified?: boolean }>;
		initialGstnJson?: Record<string, unknown> | null;
		initialFvuText?: string;
		initialStructured?: Record<string, unknown> | null;
		subTypeOptions?: string[];
		samplePrompt?: string;
		placeholderPrompt?: string;
	} = $props();

	let editorRef: HTMLDivElement | undefined = $state();
	let chatScroller: HTMLDivElement | undefined = $state();

	let showToolbar = $state(true);
	let showRuler = $state(true);
	let showChat = $state(true);
	let activeMenu = $state<string | null>(null);
	let modelMenuOpen = $state(false);
	let modeMenuOpen = $state(false);

	let selectedModel = $state('GPT-4o Mini');
	let selectedMode = $state('Agent');
	let mobileTab = $state<'doc' | 'chat'>('doc');
	let selectedSnippet = $state('');

	let plainContent = $state(initialContent);
	let editorHtml = $state(initialHtml || textToHtml(initialContent));
	let editorKey = $state(0);
	let previousContent = $state('');
	let showDiffOverlay = $state(false);
	let saveState = $state<'saved' | 'saving' | 'unsaved'>('saved');
	let loading = $state(false);
	let inputText = $state('');
	let pendingPdfText = $state('');
	let pendingPdfName = $state('');
	let periodOrFy = $state('FY 2025-26');
	let citations = $state(initialCitations);
	let gstnJson = $state<Record<string, unknown> | null>(initialGstnJson);
	let fvuText = $state<string>(initialFvuText);
	let structuredMeta = $state<Record<string, unknown> | null>(initialStructured);
	let statusError = $state('');
	let reconOpen = $state(false);
	let reconBooks = $state('');
	let recon2b = $state('');
	let reconLoading = $state(false);
	let reconError = $state('');
	let reconResult = $state<{
		summary: {
			matchedCount: number;
			missingIn2bCount: number;
			onlyIn2bCount: number;
			varianceCount: number;
			matchedItc: number;
			missingIn2bItc: number;
			onlyIn2bItc: number;
			varianceDiff: number;
		};
		rows: Array<{
			key: string;
			gstin: string;
			invoiceNo: string;
			booksTax: number;
			gstr2bTax: number;
			diff: number;
			status: string;
		}>;
		promptSummary: string;
	} | null>(null);
	let messages = $state<EditorMessage[]>(initialMessages);
	let expandedThoughts = $state<Record<number, boolean>>({});

	let fontFamily = $state('Georgia');
	let fontSize = $state('14');
	let boldActive = $state(false);
	let italicActive = $state(false);
	let underlineActive = $state(false);
	let strikeActive = $state(false);

	let saveTimer: ReturnType<typeof setTimeout> | null = null;

	onDestroy(() => {
		if (saveTimer) clearTimeout(saveTimer);
	});

	let wordCount = $derived(
		plainContent.trim() ? plainContent.trim().split(/\s+/).length : 0
	);

	let letterhead = $derived(
		($page.data?.firmLetterhead as {
			name: string;
			frn: string | null;
			address: string | null;
			partnerName: string | null;
			membershipNo: string | null;
			tagline: string | null;
		} | null) ?? null
	);

	type KpiCard = { label: string; value: string; tone?: 'default' | 'good' | 'warn' };
	let kpiStrip = $derived.by((): KpiCard[] => {
		const fmtINR = (v: unknown) =>
			new Intl.NumberFormat('en-IN', {
				style: 'currency',
				currency: 'INR',
				maximumFractionDigits: 0
			}).format(Number(v || 0));

		const s = structuredMeta as Record<string, any> | null;
		if (!s) return [];

		if (workflowType === 'gst_return' && s.gstrSummary) {
			return [
				{ label: 'Outward Taxable', value: fmtINR(s.gstrSummary.outwardTaxable) },
				{ label: 'Eligible ITC', value: fmtINR(s.gstrSummary.eligibleItc), tone: 'good' },
				{ label: 'Blocked ITC 17(5)', value: fmtINR(s.gstrSummary.blockedItc), tone: 'warn' },
				{ label: 'Net Cash Payable', value: fmtINR(s.gstrSummary.netPayable) }
			];
		}
		if (workflowType === 'tds_return' && s.totals) {
			return [
				{ label: 'Gross Paid', value: fmtINR(s.totals.totalGrossAmount) },
				{ label: 'TDS Deducted', value: fmtINR(s.totals.totalTdsDeducted), tone: 'good' },
				{ label: 'Deposited', value: fmtINR(s.totals.totalDeposited) },
				{ label: 'Shortfall', value: fmtINR(s.totals.shortfallOrInterest), tone: Number(s.totals.shortfallOrInterest) > 0 ? 'warn' : 'good' }
			];
		}
		if (workflowType === 'mis_memo' && Array.isArray(s.kpis) && s.kpis.length > 0) {
			return s.kpis.slice(0, 4).map((k: { label: string; value: string; trend?: string }) => ({
				label: k.label,
				value: k.value,
				tone: k.trend === 'up' ? 'good' : k.trend === 'down' ? 'warn' : 'default'
			}));
		}
		if (workflowType === 'form_3cd' && Array.isArray(s.findings)) {
			return [
				{ label: 'Company', value: String(s.companyName || title) },
				{ label: 'Audit Period', value: String(s.auditPeriod || periodOrFy) },
				{ label: 'Audit Findings', value: String(s.findings.length), tone: s.findings.length > 0 ? 'warn' : 'good' },
				{ label: 'Word Count', value: String(wordCount) }
			];
		}
		return [];
	});

	let diffLinesList = $derived.by(() => {
		if (!showDiffOverlay || !previousContent || previousContent === plainContent) return [];
		const changes = diffLines(previousContent, plainContent);
		const out: Array<{ text: string; kind: 'added' | 'removed' | 'same' }> = [];
		for (const part of changes) {
			const lines = part.value.split('\n');
			if (lines[lines.length - 1] === '') lines.pop();
			for (const l of lines) {
				out.push({
					text: l,
					kind: part.added ? 'added' : part.removed ? 'removed' : 'same'
				});
			}
		}
		return out;
	});

	function textToHtml(text: string): string {
		if (!text) return '<p><br></p>';
		const esc = (s: string) =>
			s
				.replace(/&/g, '&amp;')
				.replace(/</g, '&lt;')
				.replace(/>/g, '&gt;')
				.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
		return text
			.split('\n')
			.map((line) => {
				const t = line.trim();
				if (!t) return '<p><br></p>';
				if (
					/^(PART\s+[A-C]|CLAUSE\s+\d+|SECTION\s+\d+|SUMMARY|PRAYER|CONCLUSION|EXECUTIVE SUMMARY)/i.test(t) ||
					t.startsWith('## ')
				) {
					return `<h2>${esc(t.replace(/^##+\s*/, ''))}</h2>`;
				}
				if (t.startsWith('# ')) return `<h1>${esc(t.slice(2))}</h1>`;
				if (/^[-*•]\s+/.test(t)) return `<p>• ${esc(t.replace(/^[-*•]\s+/, ''))}</p>`;
				return `<p>${esc(line)}</p>`;
			})
			.join('');
	}

	function setEditorFromText(newText: string) {
		plainContent = newText;
		editorHtml = textToHtml(newText);
		editorKey += 1;
	}

	function execFmt(cmd: string, value?: string) {
		editorRef?.focus();
		document.execCommand(cmd, false, value);
		syncToolbarState();
		scheduleSave();
	}

	function applyFontSize(px: string) {
		fontSize = px;
		editorRef?.focus();
		document.execCommand('fontSize', false, '4');
		const fonts = editorRef?.querySelectorAll('font[size="4"]');
		fonts?.forEach((el) => {
			el.removeAttribute('size');
			(el as HTMLElement).style.fontSize = `${px}px`;
		});
		scheduleSave();
	}

	function syncToolbarState() {
		try {
			boldActive = document.queryCommandState('bold');
			italicActive = document.queryCommandState('italic');
			underlineActive = document.queryCommandState('underline');
			strikeActive = document.queryCommandState('strikeThrough');
			const sel = window.getSelection()?.toString().trim() || '';
			selectedSnippet = sel.length >= 12 && sel.length <= 1200 ? sel : '';
		} catch {
			// ignore when selection is outside
		}
	}

	async function runQuickRewrite(actionLabel: string, instruction: string) {
		if (!selectedSnippet || loading) return;
		inputText = `${instruction}\n\nSelected excerpt:\n"${selectedSnippet}"`;
		selectedSnippet = '';
		mobileTab = 'chat';
		showChat = true;
		await handleSend();
		void actionLabel;
	}

	function onPaperInput() {
		if (!editorRef) return;
		plainContent = editorRef.innerText || '';
		scheduleSave();
	}

	function scheduleSave() {
		if (!documentId) return;
		saveState = 'unsaved';
		if (saveTimer) clearTimeout(saveTimer);
		saveTimer = setTimeout(() => {
			void persistManualEdit();
		}, 1200);
	}

	async function persistManualEdit() {
		if (!documentId || !editorRef) return;
		saveState = 'saving';
		statusError = '';
		try {
			const res = await fetch(`/api/documents/${documentId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					content: editorRef.innerText || plainContent,
					htmlContent: editorRef.innerHTML,
					title,
					status,
					isPinned,
					clientId: clientId || null
				})
			});
			if (!res.ok) {
				const err = await res.json().catch(() => ({}));
				if (res.status === 403 && err?.error) {
					statusError = err.error;
					status = 'reviewed';
				}
				saveState = 'unsaved';
				return;
			}
			saveState = 'saved';
		} catch {
			saveState = 'unsaved';
		}
	}

	async function togglePin() {
		isPinned = !isPinned;
		if (documentId) await persistManualEdit();
	}

	async function handleMetadataChange() {
		if (documentId) await persistManualEdit();
	}

	function scrollChatToBottom() {
		setTimeout(() => {
			if (chatScroller) chatScroller.scrollTop = chatScroller.scrollHeight;
		}, 40);
	}

	async function handleSend() {
		const raw = inputText.trim();
		if (loading || (!raw && !pendingPdfText)) return;

		const previousUserInputs = messages
			.filter((m) => m.role === 'user')
			.map((m) => m.content)
			.join('\n\n');

		const combinedText = pendingPdfText
			? `${raw || 'Draft from attached PDF'}\n\n--- ATTACHED PDF (${pendingPdfName}) ---\n${pendingPdfText}\n--- END PDF ---`
			: !documentId && previousUserInputs
				? previousUserInputs
				: raw;

		messages = [
			...messages,
			{
				role: 'user',
				content: raw || `Uploaded ${pendingPdfName}`,
				timestamp: Date.now(),
				attachmentName: pendingPdfName || undefined
			}
		];
		inputText = '';
		const usedAttachment = pendingPdfName;
		pendingPdfText = '';
		pendingPdfName = '';
		scrollChatToBottom();

		loading = true;
		try {
			if (documentId && plainContent.trim().length > 20) {
				// Refine existing saved document
				const res = await fetch(`/api/documents/${documentId}/refine`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						instruction: combinedText,
						mode: selectedMode,
						model: selectedModel
					})
				});
				const payload = await res.json();
				if (!res.ok) {
					messages = [
						...messages,
						{ role: 'agent', content: payload.error || 'Could not update document.', timestamp: Date.now() }
					];
					return;
				}
				const didModify =
					payload.didModify !== false &&
					Boolean(payload.updatedContent) &&
					payload.updatedContent.trim() !== plainContent.trim();
				if (didModify) {
					previousContent = plainContent;
					setEditorFromText(payload.updatedContent);
					showDiffOverlay = true;
				} else {
					showDiffOverlay = false;
				}
				messages = [
					...messages,
					{
						role: 'agent',
						content: payload.changeSummary || 'Updated document.',
						timestamp: Date.now(),
						thoughtSteps: payload.thoughtSteps,
						diffStats: didModify ? payload.diffStats : undefined
					}
				];
				saveState = 'saved';
			} else {
				// First-time generation routed by workflowType
				await runInitialWorkflow(combinedText, usedAttachment);
			}
		} catch {
			messages = [
				...messages,
				{ role: 'agent', content: 'Network error. Please try again.', timestamp: Date.now() }
			];
		} finally {
			loading = false;
			scrollChatToBottom();
		}
	}

	async function runInitialWorkflow(combinedText: string, attachmentName?: string) {
		previousContent = plainContent;
		const clientObj = clients.find((c) => c.id === clientId);

		let endpoint = '/api/draft-reply';
		let body: Record<string, unknown> = {
			clientId: clientId || null,
			model: selectedModel
		};

		if (workflowType === 'notice_reply') {
			endpoint = '/api/draft-reply';
			body = {
				...body,
				noticeType: subType || 'Section 143(1) Intimation',
				noticeText: combinedText,
				attachmentName
			};
		} else if (workflowType === 'form_3cd') {
			endpoint = '/api/draft-audit';
			body = {
				...body,
				companyName: clientObj?.name || '',
				fy: periodOrFy,
				financialData: combinedText
			};
		} else if (workflowType === 'gst_return') {
			endpoint = '/api/draft-gst';
			body = {
				...body,
				returnType: subType || 'GSTR-3B',
				period: periodOrFy,
				gstin: clientObj?.gstin || '',
				invoiceData: combinedText
			};
		} else if (workflowType === 'tds_return') {
			endpoint = '/api/draft-tds';
			body = {
				...body,
				formType: subType || 'Form 24Q',
				quarter: periodOrFy,
				tan: clientObj?.tan || '',
				payrollData: combinedText
			};
		} else if (workflowType === 'mis_memo') {
			endpoint = '/api/draft-mis';
			body = {
				...body,
				reportType: subType || 'Monthly MIS Report',
				period: periodOrFy,
				companyName: clientObj?.name || '',
				financialData: combinedText
			};
		}

		const res = await fetch(endpoint, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body)
		});
		const payload = await res.json();

		if (!res.ok) {
			messages = [
				...messages,
				{ role: 'agent', content: payload.error || 'AI drafting failed.', timestamp: Date.now() }
			];
			return;
		}

		if (payload.isValidNotice === false || payload.isValidFinancialData === false || payload.isValidInput === false) {
			messages = [
				...messages,
				{
					role: 'agent',
					content: payload.rejectionReason || 'Input did not match expected compliance format.',
					timestamp: Date.now()
				}
			];
			return;
		}

		const generatedText =
			payload.draftText || payload.auditReport || payload.memoText || '';
		if (payload.documentId) documentId = payload.documentId;
		if (payload.filename) filename = payload.filename;
		if (payload.citations) citations = payload.citations;
		if (payload.gstnJson) gstnJson = payload.gstnJson;
		if (payload.fvuText) fvuText = payload.fvuText;

		const detectedPeriod = payload.auditPeriod || payload.quarter || payload.period;
		if (typeof detectedPeriod === 'string' && detectedPeriod.trim() && !/not specified/i.test(detectedPeriod)) {
			periodOrFy = detectedPeriod.trim();
		}
		const detectedSubType = payload.formType || payload.returnType || payload.reportType;
		if (typeof detectedSubType === 'string' && subTypeOptions.includes(detectedSubType)) {
			subType = detectedSubType;
		}

		structuredMeta = {
			...(structuredMeta || {}),
			...(payload.gstrSummary ? { gstrSummary: payload.gstrSummary } : {}),
			...(payload.totals ? { totals: payload.totals } : {}),
			...(payload.kpis ? { kpis: payload.kpis } : {}),
			...(payload.findings ? { findings: payload.findings } : {}),
			...(payload.companyName ? { companyName: payload.companyName } : {}),
			...(payload.auditPeriod ? { auditPeriod: payload.auditPeriod } : {})
		};

		setEditorFromText(generatedText);
		mobileTab = 'doc';
		const lineCount = generatedText ? generatedText.split('\n').length : 0;

		messages = [
			...messages,
			{
				role: 'agent',
				content:
					payload.noticeSummary ||
					payload.auditSummary ||
					payload.summary ||
					payload.executiveSummary ||
					'Draft generated and saved to cloud.',
				timestamp: Date.now(),
				thoughtSteps: payload.thoughtSteps || [
					`Read ${subType || workflowType} input`,
					clientObj ? `Injected ${clientObj.name} PAN/GSTIN/TAN` : 'Applied Indian statutory rules',
					`Drafted ${filename}`
				],
				diffStats: { filename, label: 'new file', added: lineCount, removed: 0 }
			}
		];
		saveState = 'saved';
	}

	function loadSampleIntoChat() {
		if (!samplePrompt) return;
		inputText = samplePrompt;
	}

	function acceptDiff() {
		previousContent = plainContent;
		showDiffOverlay = false;
	}

	function rejectDiff() {
		if (previousContent) {
			setEditorFromText(previousContent);
			scheduleSave();
		}
		showDiffOverlay = false;
	}

	async function exportAsDocx() {
		const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } = await import('docx');
		const children: InstanceType<typeof Paragraph>[] = [];

		if (letterhead?.name) {
			children.push(
				new Paragraph({
					alignment: AlignmentType.CENTER,
					spacing: { after: 60 },
					children: [new TextRun({ text: letterhead.name.toUpperCase(), bold: true, size: 28 })]
				})
			);
			const subParts = [letterhead.tagline || 'Chartered Accountants', letterhead.frn ? `FRN: ${letterhead.frn}` : null]
				.filter(Boolean)
				.join(' | ');
			children.push(
				new Paragraph({
					alignment: AlignmentType.CENTER,
					spacing: { after: 60 },
					children: [new TextRun({ text: subParts, size: 20, color: '555555' })]
				})
			);
			if (letterhead.address) {
				children.push(
					new Paragraph({
						alignment: AlignmentType.CENTER,
						spacing: { after: 240 },
						children: [new TextRun({ text: letterhead.address, size: 18, color: '666666' })]
					})
				);
			}
		}

		const parseInlineRuns = (line: string) => {
			const parts = line.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
			return parts.map((part) => {
				if (part.startsWith('**') && part.endsWith('**')) {
					return new TextRun({ text: part.slice(2, -2), bold: true });
				}
				return new TextRun({ text: part });
			});
		};

		const lines = (editorRef?.innerText || plainContent || '').split('\n');
		for (const raw of lines) {
			const trimmed = raw.trim();
			if (!trimmed) {
				children.push(new Paragraph({ text: '' }));
				continue;
			}
			const cleanHeading = trimmed.replace(/\*\*/g, '');
			if (
				/^(PART\s+[A-C]|CLAUSE\s+\d+|SECTION\s+\d+|SUMMARY|PRAYER|CONCLUSION|EXECUTIVE SUMMARY)/i.test(
					cleanHeading
				)
			) {
				children.push(
					new Paragraph({
						heading: HeadingLevel.HEADING_2,
						spacing: { before: 240, after: 120 },
						children: [new TextRun({ text: cleanHeading, bold: true })]
					})
				);
			} else {
				children.push(
					new Paragraph({
						spacing: { after: 120 },
						children: parseInlineRuns(raw)
					})
				);
			}
		}

		if (letterhead?.partnerName) {
			children.push(
				new Paragraph({ text: '' }),
				new Paragraph({
					spacing: { before: 240 },
					children: [new TextRun({ text: `For ${letterhead.name}`, bold: true })]
				}),
				new Paragraph({
					children: [new TextRun({ text: letterhead.partnerName, bold: true })]
				}),
				new Paragraph({
					children: [
						new TextRun({
							text: [
								'Partner',
								letterhead.membershipNo ? `M.No: ${letterhead.membershipNo}` : null,
								letterhead.frn ? `FRN: ${letterhead.frn}` : null
							]
								.filter(Boolean)
								.join(' | ')
						})
					]
				})
			);
		}

		const doc = new Document({
			sections: [{ properties: {}, children }]
		});
		const blob = await Packer.toBlob(doc);
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename.endsWith('.docx')
			? filename
			: filename.replace(/\.(doc|txt|json)$/i, '') + '.docx';
		a.click();
		URL.revokeObjectURL(url);
	}

	function loadReconSample() {
		reconBooks = `GSTIN,InvoiceNo,Tax\n27AABCM1234F1Z5,INV-101,36000\n27AABCK9988A1Z2,KE-409,62000\n27AABCR5544M1Z9,INV-205,18000`;
		recon2b = `GSTIN,InvoiceNo,Tax\n27AABCM1234F1Z5,INV-101,36000\n27AABCR5544M1Z9,INV-205,15000\n27AABCZ7711K1Z1,INV-310,9000`;
	}

	async function runTwoFileRecon() {
		reconError = '';
		if (!reconBooks.trim() || !recon2b.trim()) {
			reconError = 'Upload or paste both Purchase Register and GSTR-2B files.';
			return;
		}
		reconLoading = true;
		try {
			const res = await fetch('/api/reconcile-gst', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ booksData: reconBooks, gstr2bData: recon2b })
			});
			const payload = await res.json();
			if (!res.ok) {
				reconError = payload.error || 'Reconciliation failed.';
				return;
			}
			reconResult = payload;
		} catch {
			reconError = 'Network error running reconciliation.';
		} finally {
			reconLoading = false;
		}
	}

	function sendReconToConductor() {
		if (!reconResult) return;
		if (workflowType === 'gst_return') subType = 'GSTR-2B Recon';
		inputText = reconResult.promptSummary;
		reconOpen = false;
	}

	function insertCaSignature() {
		const firm = letterhead?.name || '[FIRM NAME]';
		const tagline = letterhead?.tagline || 'Chartered Accountants';
		const partner = letterhead?.partnerName || 'Authorised Signatory';
		const frn = letterhead?.frn || '[FRN_NO]';
		const mno = letterhead?.membershipNo || '[MEM_NO]';
		execFmt(
			'insertHTML',
			`<p><br><strong>For ${firm}</strong><br>${tagline}<br><strong>${partner}</strong><br>FRN: ${frn} | M.No: ${mno}</p>`
		);
	}

	function exportAsTxt() {
		const blob = new Blob([plainContent], { type: 'text/plain;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename.replace(/\.(docx?|json)$/i, '') + '.txt';
		a.click();
		URL.revokeObjectURL(url);
	}

	function exportGstnJson() {
		if (!gstnJson) return;
		const blob = new Blob([JSON.stringify(gstnJson, null, 2)], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `GSTN_GSTR3B_${periodOrFy.replace(/[^a-zA-Z0-9]+/g, '_')}.json`;
		a.click();
		URL.revokeObjectURL(url);
	}

	function exportFvuTxt() {
		if (!fvuText) return;
		const blob = new Blob([fvuText], { type: 'text/plain;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `TRACES_FVU_${periodOrFy.replace(/[^a-zA-Z0-9]+/g, '_')}.txt`;
		a.click();
		URL.revokeObjectURL(url);
	}

	function printDoc() {
		window.print();
	}

	function closeMenus(e: MouseEvent) {
		const t = e.target as HTMLElement;
		if (!t.closest('.menu-wrap')) activeMenu = null;
		if (!t.closest('.model-wrap')) modelMenuOpen = false;
		if (!t.closest('.mode-wrap')) modeMenuOpen = false;
	}
</script>

<svelte:window onclick={closeMenus} />

<div class="editor-shell flex h-[100dvh] flex-col overflow-hidden bg-[#121216] pt-[57px] text-zinc-200 select-none">
	<!-- Top MS Word Window Bar -->
	<div class="no-print flex h-10 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#18181d] px-2.5 sm:px-3">
		<div class="flex min-w-0 items-center gap-1.5 sm:gap-3">
			<div class="hidden items-center gap-1.5 sm:flex">
				<span class="h-2.5 w-2.5 rounded-full bg-[#ff5f57]"></span>
				<span class="h-2.5 w-2.5 rounded-full bg-[#febc2e]"></span>
				<span class="h-2.5 w-2.5 rounded-full bg-[#28c840]"></span>
			</div>
			<a href="/dashboard" class="shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 text-xs text-zinc-400 hover:bg-white/5 hover:text-white sm:px-2">
				← <span class="hidden sm:inline">Start</span>
			</a>
			<span class="truncate text-xs font-medium text-zinc-200"><span class="hidden sm:inline">Ledra — </span>{filename}</span>
			<button
				type="button"
				onclick={togglePin}
				title={isPinned ? 'Unpin document' : 'Pin to Start'}
				class="shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 text-xs transition {isPinned ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-300'}"
			>
				{isPinned ? '★' : '☆'}<span class="hidden lg:inline"> {isPinned ? 'Pinned' : 'Pin'}</span>
			</button>
		</div>

		<div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
			<select
				bind:value={clientId}
				onchange={handleMetadataChange}
				class="hidden max-w-[150px] shrink-0 whitespace-nowrap rounded border border-white/10 bg-black/40 px-2 py-1 text-[11px] text-zinc-200 focus:outline-none lg:block"
			>
				<option value="">No client</option>
				{#each clients as c}
					<option value={c.id}>{c.name}</option>
				{/each}
			</select>

			<select
				bind:value={status}
				onchange={handleMetadataChange}
				class="shrink-0 whitespace-nowrap rounded border border-white/10 bg-black/40 px-2 py-1 text-[11px] text-zinc-200 focus:outline-none"
			>
				<option value="draft">Draft</option>
				<option value="reviewed">Reviewed</option>
				<option value="filed">Filed</option>
			</select>

			<button
				type="button"
				onclick={() => (showToolbar = !showToolbar)}
				class="hidden shrink-0 whitespace-nowrap rounded border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/10 md:inline-flex"
			>
				Toolbar
			</button>
			<button
				type="button"
				onclick={() => (showChat = !showChat)}
				class="hidden shrink-0 whitespace-nowrap rounded border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/10 md:inline-flex"
			>
				Conductor
			</button>
			<span class="flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] {saveState === 'saved' ? 'text-emerald-400' : saveState === 'saving' ? 'text-amber-300' : 'text-zinc-400'}">
				<span class="h-1.5 w-1.5 rounded-full {saveState === 'saved' ? 'bg-emerald-400' : saveState === 'saving' ? 'bg-amber-300' : 'bg-zinc-400'}"></span>
				<span class="hidden sm:inline">{saveState === 'saved' ? 'Saved' : saveState === 'saving' ? 'Saving...' : 'Unsaved'}</span>
			</span>
		</div>
	</div>

	<!-- Mobile View Switcher (Document vs Conductor AI) -->
	<div class="no-print flex shrink-0 border-b border-white/10 bg-[#15151a] p-1.5 md:hidden">
		<button
			type="button"
			onclick={() => (mobileTab = 'doc')}
			class="flex-1 rounded-md py-1.5 text-xs font-medium transition {mobileTab === 'doc'
				? 'bg-white text-black'
				: 'text-zinc-400 hover:text-white'}"
		>
			📄 Document ({wordCount}w)
		</button>
		<button
			type="button"
			onclick={() => { mobileTab = 'chat'; showChat = true; }}
			class="flex-1 rounded-md py-1.5 text-xs font-medium transition {mobileTab === 'chat'
				? 'bg-indigo-500 text-white'
				: 'text-zinc-400 hover:text-white'}"
		>
			✨ Conductor AI
		</button>
	</div>

	<!-- Word Menu Bar -->
	<div class="no-print flex h-8 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-white/10 bg-[#15151a] px-2.5 text-xs text-zinc-300 sm:px-3">
		<div class="menu-wrap flex items-center gap-1">
			<div class="relative">
				<button type="button" onclick={() => (activeMenu = activeMenu === 'file' ? null : 'file')} class="rounded px-2.5 py-1 hover:bg-white/5">File</button>
				{#if activeMenu === 'file'}
					<div class="absolute top-full left-0 z-40 mt-1 w-44 rounded-lg border border-white/10 bg-[#1e1e26] p-1 shadow-xl">
						<button type="button" onclick={() => { void persistManualEdit(); activeMenu = null; }} class="block w-full rounded px-3 py-1.5 text-left hover:bg-white/10">Save now</button>
						<button type="button" onclick={() => { void exportAsDocx(); activeMenu = null; }} class="block w-full rounded px-3 py-1.5 text-left hover:bg-white/10">Export .docx (Word)</button>
						<button type="button" onclick={() => { exportAsTxt(); activeMenu = null; }} class="block w-full rounded px-3 py-1.5 text-left hover:bg-white/10">Export .txt</button>
						<button type="button" onclick={() => { printDoc(); activeMenu = null; }} class="block w-full rounded px-3 py-1.5 text-left hover:bg-white/10">Print / Save PDF</button>
					</div>
				{/if}
			</div>
			<div class="relative">
				<button type="button" onclick={() => (activeMenu = activeMenu === 'edit' ? null : 'edit')} class="rounded px-2.5 py-1 hover:bg-white/5">Edit</button>
				{#if activeMenu === 'edit'}
					<div class="absolute top-full left-0 z-40 mt-1 w-40 rounded-lg border border-white/10 bg-[#1e1e26] p-1 shadow-xl">
						<button type="button" onclick={() => { execFmt('undo'); activeMenu = null; }} class="block w-full rounded px-3 py-1.5 text-left hover:bg-white/10">Undo</button>
						<button type="button" onclick={() => { execFmt('redo'); activeMenu = null; }} class="block w-full rounded px-3 py-1.5 text-left hover:bg-white/10">Redo</button>
						<button type="button" onclick={() => { navigator.clipboard.writeText(plainContent); activeMenu = null; }} class="block w-full rounded px-3 py-1.5 text-left hover:bg-white/10">Copy All</button>
					</div>
				{/if}
			</div>
			<div class="relative">
				<button type="button" onclick={() => (activeMenu = activeMenu === 'view' ? null : 'view')} class="rounded px-2.5 py-1 hover:bg-white/5">View</button>
				{#if activeMenu === 'view'}
					<div class="absolute top-full left-0 z-40 mt-1 w-44 rounded-lg border border-white/10 bg-[#1e1e26] p-1 shadow-xl">
						<button type="button" onclick={() => { showRuler = !showRuler; activeMenu = null; }} class="block w-full rounded px-3 py-1.5 text-left hover:bg-white/10">{showRuler ? '✓ ' : ''}Ruler</button>
						<button type="button" onclick={() => { showDiffOverlay = !showDiffOverlay; activeMenu = null; }} class="block w-full rounded px-3 py-1.5 text-left hover:bg-white/10">{showDiffOverlay ? '✓ ' : ''}Tracked Diff</button>
					</div>
				{/if}
			</div>
				<div class="relative">
				<button type="button" onclick={() => (activeMenu = activeMenu === 'insert' ? null : 'insert')} class="rounded px-2.5 py-1 hover:bg-white/5">Insert</button>
				{#if activeMenu === 'insert'}
					<div class="absolute top-full left-0 z-40 mt-1 w-48 rounded-lg border border-white/10 bg-[#1e1e26] p-1 shadow-xl">
						<button type="button" onclick={() => { insertCaSignature(); activeMenu = null; }} class="block w-full rounded px-3 py-1.5 text-left hover:bg-white/10">CA Signature Block</button>
						<button type="button" onclick={() => { execFmt('insertHTML', '<p><strong>Prayer:</strong> In view of the above submissions, it is humbly prayed that the proceedings be dropped.</p>'); activeMenu = null; }} class="block w-full rounded px-3 py-1.5 text-left hover:bg-white/10">Prayer Clause</button>
					</div>
				{/if}
			</div>
			<span class="hidden px-2 text-zinc-500 sm:inline">|</span>
			<span class="hidden text-[11px] text-zinc-500 sm:inline">{wordCount} words</span>
		</div>

		{#if subTypeOptions.length > 0}
			<div class="flex items-center gap-1.5 overflow-x-auto">
				{#each subTypeOptions as opt}
					<button
						type="button"
						onclick={() => (subType = opt)}
						class="whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] transition {subType === opt
							? 'bg-white text-black font-medium'
							: 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'}"
					>
						{opt}
					</button>
				{/each}
			</div>
		{/if}
	</div>

	<!-- Formatting Ribbon Toolbar -->
	{#if showToolbar}
		<div class="no-print {mobileTab === 'chat' ? 'hidden md:flex' : 'flex'} shrink-0 flex-nowrap items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#1b1b22] px-2.5 py-1.5 text-xs md:flex-wrap md:px-3">
			<select
				bind:value={fontFamily}
				onchange={() => execFmt('fontName', fontFamily)}
				class="rounded border border-white/10 bg-black/40 px-2 py-1 text-xs text-zinc-200 focus:outline-none"
			>
				<option value="Georgia">Georgia</option>
				<option value="Inter">Inter</option>
				<option value="Times New Roman">Times New Roman</option>
				<option value="monospace">Monospace</option>
			</select>

			<select
				value={fontSize}
				onchange={(e) => applyFontSize((e.currentTarget as HTMLSelectElement).value)}
				class="rounded border border-white/10 bg-black/40 px-2 py-1 text-xs text-zinc-200 focus:outline-none"
			>
				<option value="12">12</option>
				<option value="14">14</option>
				<option value="16">16</option>
				<option value="18">18</option>
				<option value="22">22</option>
			</select>

			<div class="mx-1 h-4 w-px bg-white/10"></div>

			<button type="button" onclick={() => execFmt('bold')} class="rounded px-2 py-1 font-bold {boldActive ? 'bg-indigo-600 text-white' : 'text-zinc-300 hover:bg-white/10'}">B</button>
			<button type="button" onclick={() => execFmt('italic')} class="rounded px-2 py-1 italic {italicActive ? 'bg-indigo-600 text-white' : 'text-zinc-300 hover:bg-white/10'}">I</button>
			<button type="button" onclick={() => execFmt('underline')} class="rounded px-2 py-1 underline {underlineActive ? 'bg-indigo-600 text-white' : 'text-zinc-300 hover:bg-white/10'}">U</button>
			<button type="button" onclick={() => execFmt('strikeThrough')} class="rounded px-2 py-1 line-through {strikeActive ? 'bg-indigo-600 text-white' : 'text-zinc-300 hover:bg-white/10'}">S</button>

			<div class="mx-1 h-4 w-px bg-white/10"></div>

			<button type="button" onclick={() => execFmt('formatBlock', 'H1')} class="rounded px-2 py-1 text-zinc-300 hover:bg-white/10">H1</button>
			<button type="button" onclick={() => execFmt('formatBlock', 'H2')} class="rounded px-2 py-1 text-zinc-300 hover:bg-white/10">H2</button>
			<button type="button" onclick={() => execFmt('formatBlock', 'P')} class="rounded px-2 py-1 text-zinc-300 hover:bg-white/10">P</button>
			<button type="button" onclick={() => execFmt('insertUnorderedList')} class="rounded px-2 py-1 text-zinc-300 hover:bg-white/10">• List</button>
			<button type="button" onclick={() => execFmt('insertOrderedList')} class="rounded px-2 py-1 text-zinc-300 hover:bg-white/10">1. List</button>

			<div class="mx-1 h-4 w-px bg-white/10"></div>

			<button type="button" onclick={() => execFmt('justifyLeft')} class="rounded px-2 py-1 text-zinc-300 hover:bg-white/10">Left</button>
			<button type="button" onclick={() => execFmt('justifyCenter')} class="rounded px-2 py-1 text-zinc-300 hover:bg-white/10">Center</button>

			<div class="ml-auto flex items-center gap-2">
				{#if workflowType === 'gst_return'}
					<button type="button" onclick={() => (reconOpen = true)} class="rounded border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-[11px] text-indigo-200 hover:bg-indigo-500/25">
						2-File GSTR-2B Recon
					</button>
				{/if}
				{#if gstnJson}
					<button type="button" onclick={exportGstnJson} class="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-200 hover:bg-amber-500/20">
						Export GSTN JSON
					</button>
				{/if}
				{#if fvuText}
					<button type="button" onclick={exportFvuTxt} class="rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/20">
						Export FVU .txt
					</button>
				{/if}
				<button type="button" onclick={printDoc} class="shrink-0 whitespace-nowrap rounded border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-white/10">
					PDF
				</button>
				<button type="button" onclick={() => void exportAsDocx()} class="shrink-0 whitespace-nowrap rounded border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-white hover:bg-white/10">
					Export .docx
				</button>
			</div>
		</div>
	{/if}

	<!-- Main Workspace: Editable Word Paper (left/center) + Conductor AI (right) -->
	<div class="flex min-h-0 flex-1 flex-col md:flex-row">
		<!-- Center Document Canvas -->
		<div class="doc-canvas {mobileTab === 'chat' ? 'hidden md:flex' : 'flex'} min-w-0 flex-1 flex-col overflow-hidden bg-[#0e0e12]">
			{#if showRuler}
				<div class="no-print hidden h-5 shrink-0 items-center border-b border-white/10 bg-[#141419] px-10 text-[9px] text-zinc-600 sm:flex">
					<div class="flex w-full justify-between font-mono">
						{#each Array.from({ length: 13 }, (_, idx) => idx) as tick}
							<span>| {tick}</span>
						{/each}
					</div>
				</div>
			{/if}

			{#if statusError}
				<div class="flex items-center justify-between border-b border-red-500/30 bg-red-500/10 px-6 py-2 text-xs text-red-300">
					<span>{statusError}</span>
					<button type="button" onclick={() => (statusError = '')} class="text-red-200 hover:text-white">×</button>
				</div>
			{/if}

			{#if showDiffOverlay && diffLinesList.length > 0}
				<div class="flex items-center justify-between border-b border-emerald-500/20 bg-emerald-500/10 px-6 py-2 text-xs">
					<span class="text-emerald-300">Showing AI tracked changes (Red = removed, Green = added)</span>
					<div class="flex items-center gap-2">
						<button type="button" onclick={acceptDiff} class="rounded bg-emerald-500 px-2.5 py-1 text-[11px] font-medium text-black">Accept Changes</button>
						<button type="button" onclick={rejectDiff} class="rounded border border-red-400/30 bg-red-500/10 px-2.5 py-1 text-[11px] text-red-300">Revert</button>
					</div>
				</div>
			{/if}

			<div class="flex-1 overflow-y-auto px-2.5 py-3 sm:px-8 sm:py-6">
				{#if selectedSnippet}
					<div class="no-print mx-auto mb-3 flex max-w-[820px] flex-wrap items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-2 text-[11px]">
						<span class="mr-1 font-medium text-indigo-300">✨ AI Rewrite selection:</span>
						<button type="button" onclick={() => void runQuickRewrite('Formalize', 'Rewrite the following excerpt in crisp, formal legal/CA tone without changing any figures.')} class="rounded bg-white/10 px-2 py-0.5 text-white hover:bg-white/20">Formalize</button>
						<button type="button" onclick={() => void runQuickRewrite('Case Law', 'Strengthen the following excerpt with relevant Indian Income Tax/CGST statutory sections and case law references.')} class="rounded bg-white/10 px-2 py-0.5 text-white hover:bg-white/20">Add Case Law</button>
						<button type="button" onclick={() => void runQuickRewrite('Shorten', 'Make the following excerpt more concise and punchy while keeping all numbers intact.')} class="rounded bg-white/10 px-2 py-0.5 text-white hover:bg-white/20">Shorten</button>
						<button type="button" onclick={() => void runQuickRewrite('Client Email', 'Convert the following excerpt into a crisp client-friendly WhatsApp/email summary.')} class="rounded bg-white/10 px-2 py-0.5 text-white hover:bg-white/20">Client Summary</button>
						<button type="button" onclick={() => (selectedSnippet = '')} class="ml-auto text-zinc-400 hover:text-white">×</button>
					</div>
				{/if}

				{#if kpiStrip.length > 0}
					<div class="mx-auto mb-3 grid max-w-[820px] grid-cols-2 gap-2 sm:mb-4 sm:gap-2.5 sm:grid-cols-4">
						{#each kpiStrip as card}
							<div class="rounded-lg border border-white/10 bg-[#18181f] px-3 py-2 sm:px-3.5 sm:py-2.5">
								<div class="text-[10px] font-medium uppercase tracking-wider text-zinc-400">{card.label}</div>
								<div class="mt-0.5 text-xs font-semibold sm:mt-1 sm:text-sm {card.tone === 'good' ? 'text-emerald-400' : card.tone === 'warn' ? 'text-amber-300' : 'text-white'}">{card.value}</div>
							</div>
						{/each}
					</div>
				{/if}

				<div class="paper-sheet mx-auto max-w-[820px] rounded-lg border border-white/10 bg-[#18181f] p-4 shadow-2xl sm:p-10 md:p-12">
			{#if showDiffOverlay && diffLinesList.length > 0}
						<div class="space-y-1 font-serif text-[14.5px] leading-relaxed">
							{#each diffLinesList as line}
								{#if line.kind === 'removed'}
									<div class="rounded bg-red-500/15 px-3 py-0.5 text-red-300 line-through">{line.text || '\u00A0'}</div>
								{:else if line.kind === 'added'}
									<div class="rounded border-l-2 border-emerald-400 bg-emerald-500/15 px-3 py-0.5 text-emerald-200">+ {line.text || '\u00A0'}</div>
								{:else}
									<div class="px-3 py-0.5 text-zinc-300">{line.text || '\u00A0'}</div>
								{/if}
							{/each}
						</div>
					{:else}
						{#key editorKey}
							<div
								bind:this={editorRef}
								contenteditable="true"
								role="textbox"
								tabindex="0"
								aria-multiline="true"
								oninput={onPaperInput}
								onkeyup={syncToolbarState}
								onmouseup={syncToolbarState}
								class="word-paper min-h-[420px] select-text text-zinc-100 outline-none md:min-h-[680px]"
								style="font-family: {fontFamily}; font-size: {fontSize}px;"
							>{@html editorHtml}</div>
						{/key}
					{/if}
					<div class="mt-8 border-t border-white/10 pt-3 text-[10px] leading-relaxed text-zinc-500">
						AI-assisted working draft generated by Ledra. Verify all tax computations, statutory citations, GSTN JSON, and TRACES FVU outputs with a practicing Chartered Accountant before filing.
					</div>
				</div>

				{#if citations.length > 0}
					<div class="mx-auto mt-4 max-w-[820px] rounded-lg border border-white/10 bg-[#18181f] p-4">
						<div class="mb-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400">Statutory Citations</div>
						<div class="flex flex-wrap gap-2">
							{#each citations as c}
								<span class="rounded-md border border-white/10 bg-black/40 px-2.5 py-1 text-xs text-zinc-300">
									{c.text}
									{#if c.verified}
										<span class="ml-1 text-emerald-400">✓ Verified</span>
									{:else if c.confidence !== 'high'}
										<span class="ml-1 text-amber-400">⚠ Verify</span>
									{/if}
								</span>
							{/each}
						</div>
					</div>
				{/if}
			</div>
		</div>

		<!-- Right Sidebar: Conductor AI -->
		{#if showChat}
			<aside class="no-print {mobileTab === 'doc' ? 'hidden md:flex' : 'flex'} min-h-0 flex-1 w-full shrink-0 flex-col border-t border-white/10 bg-[#141418] md:h-full md:w-[370px] md:flex-none md:border-t-0 md:border-l">
				<div class="flex items-center justify-between border-b border-white/10 px-4 py-3">
					<div class="flex items-center gap-2">
						<span class="text-sm font-medium text-white">Conductor</span>
						<span class="flex items-center gap-1 text-[11px] text-emerald-400">
							<span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
							Online
						</span>
					</div>
					{#if samplePrompt}
						<button
							type="button"
							onclick={loadSampleIntoChat}
							class="rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/10"
						>
							Load Sample
						</button>
					{/if}
				</div>

				<!-- Messages -->
				<div bind:this={chatScroller} class="flex-1 space-y-4 overflow-y-auto p-4 select-text">
					{#if messages.length === 0}
						<div class="rounded-xl border border-dashed border-white/10 bg-black/25 p-4 text-xs text-zinc-400">
							<p class="font-medium text-zinc-200">Ready in {selectedMode} mode</p>
							<p class="mt-1">Paste your notice, P&L, invoice register, or attach a PDF below — or click directly on the paper to edit.</p>
						</div>
					{/if}

					{#each messages as msg, idx}
						{#if msg.role === 'user'}
							<div class="ml-6 rounded-xl border border-white/10 bg-[#1e1e26] p-3 text-xs leading-relaxed text-zinc-200">
								{#if msg.attachmentName}
									<div class="mb-1.5 inline-block rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] text-indigo-300">
										📎 {msg.attachmentName}
									</div>
								{/if}
								<div class="whitespace-pre-wrap">{msg.content}</div>
							</div>
						{:else}
							<div class="space-y-2">
								{#if msg.thoughtSteps && msg.thoughtSteps.length > 0}
									<button
										type="button"
										onclick={() => (expandedThoughts[idx] = !expandedThoughts[idx])}
										class="flex w-full items-center justify-between rounded-lg border border-white/10 bg-black/30 px-3 py-1.5 text-left text-[11px] text-zinc-400 hover:text-zinc-200"
									>
										<span>◷ Thought {msg.thoughtSteps.length} steps</span>
										<span>{expandedThoughts[idx] ? '▾' : '▸'}</span>
									</button>
									{#if expandedThoughts[idx] !== false}
										<div class="space-y-1 rounded-lg border border-white/5 bg-black/20 px-3 py-2 font-mono text-[11px] text-zinc-500">
											{#each msg.thoughtSteps as step}
												<div>· {step}</div>
											{/each}
										</div>
									{/if}
								{/if}

								<div class="text-xs leading-relaxed text-zinc-300 whitespace-pre-wrap">{msg.content}</div>

								{#if msg.diffStats}
									<button
										type="button"
										onclick={() => (showDiffOverlay = !showDiffOverlay)}
										class="flex w-full items-center justify-between rounded-lg border border-white/10 bg-[#1c1c24] px-3 py-2 text-[11px] hover:border-white/25"
									>
										<span class="truncate font-mono text-zinc-200">📄 {msg.diffStats.filename}</span>
										<span class="ml-2 shrink-0 font-mono">
											<span class="text-zinc-500">{msg.diffStats.label}</span>
											<span class="ml-1.5 text-emerald-400">+{msg.diffStats.added}</span>
											<span class="ml-1 text-red-400">-{msg.diffStats.removed}</span>
										</span>
									</button>
								{/if}
							</div>
						{/if}
					{/each}

					{#if loading}
						<div class="space-y-2 rounded-lg border border-white/10 bg-black/30 p-3 text-xs text-zinc-400">
							<div class="flex items-center gap-2">
								<span class="h-2 w-2 animate-pulse rounded-full bg-emerald-400"></span>
								<span>Conductor is drafting with {selectedModel}...</span>
							</div>
						</div>
					{/if}
				</div>

				<!-- Prompt Box -->
				<div class="border-t border-white/10 p-3 space-y-2">
					{#if workflowType !== 'notice_reply'}
						<div class="flex items-center gap-2 text-[11px]">
							<span class="text-zinc-500">Period / FY:</span>
							<input
								type="text"
								bind:value={periodOrFy}
								class="flex-1 rounded border border-white/10 bg-black/40 px-2 py-1 text-[11px] text-zinc-200 focus:outline-none"
							/>
						</div>
					{/if}

					{#if pendingPdfName}
						<div class="flex items-center justify-between rounded border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] text-indigo-200">
							<span class="truncate">📎 {pendingPdfName}</span>
							<button type="button" onclick={() => { pendingPdfText = ''; pendingPdfName = ''; }} class="ml-2 text-zinc-400 hover:text-white">×</button>
						</div>
					{/if}

					<div class="rounded-xl border border-white/10 bg-[#1a1a22] p-2">
						<textarea
							bind:value={inputText}
							rows="2"
							placeholder={placeholderPrompt}
							onkeydown={(e) => {
								if (e.key === 'Enter' && !e.shiftKey) {
									e.preventDefault();
									void handleSend();
								}
							}}
							class="w-full resize-none bg-transparent px-1 text-xs text-white placeholder-zinc-500 focus:outline-none"
						></textarea>

						<div class="mt-2 flex items-center justify-between">
							<div class="flex items-center gap-1.5">
								<PdfUploader onExtracted={(txt, name) => { pendingPdfText = txt; pendingPdfName = name; }} />

								<div class="mode-wrap relative">
									<button
										type="button"
										onclick={() => { modeMenuOpen = !modeMenuOpen; modelMenuOpen = false; }}
										class="rounded-md border border-white/10 bg-black/40 px-2 py-1 text-[11px] text-zinc-300 hover:text-white"
									>
										{selectedMode} ▾
									</button>
									{#if modeMenuOpen}
										<div class="absolute bottom-full left-0 z-40 mb-1 w-28 rounded-lg border border-white/10 bg-[#1e1e26] p-1 shadow-xl">
											{#each ['Agent', 'Review'] as m}
												<button type="button" onclick={() => { selectedMode = m; modeMenuOpen = false; }} class="block w-full rounded px-2.5 py-1 text-left text-xs text-zinc-200 hover:bg-white/10">{m}</button>
											{/each}
										</div>
									{/if}
								</div>

								<!-- Model selector with Green dot (GPT-4o Mini) and Red dots (GPT-4o, Claude 3.5) -->
								<div class="model-wrap relative">
									<button
										type="button"
										onclick={() => { modelMenuOpen = !modelMenuOpen; modeMenuOpen = false; }}
										class="flex items-center gap-1.5 rounded-md border border-white/10 bg-black/40 px-2.5 py-1 text-[11px] text-zinc-200 hover:text-white"
									>
										<span class="h-2 w-2 rounded-full {MODELS.find((m) => m.id === selectedModel)?.available ? 'bg-emerald-400' : 'bg-red-500'}"></span>
										<span>{selectedModel}</span>
										<span class="text-zinc-500">▾</span>
									</button>
									{#if modelMenuOpen}
										<div class="absolute bottom-full left-0 z-40 mb-1 w-48 rounded-lg border border-white/10 bg-[#1e1e26] p-1 shadow-xl">
											{#each MODELS as m}
												<button
													type="button"
													onclick={() => { selectedModel = m.id; modelMenuOpen = false; }}
													class="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs hover:bg-white/10 {selectedModel === m.id ? 'bg-white/5 text-white' : 'text-zinc-300'}"
												>
													<span class="flex items-center gap-2">
														<span class="h-2 w-2 rounded-full {m.available ? 'bg-emerald-400' : 'bg-red-500'}"></span>
														<span>{m.label}</span>
													</span>
													<span class="text-[10px] {m.available ? 'text-emerald-400' : 'text-red-400'}">{m.note}</span>
												</button>
											{/each}
										</div>
									{/if}
								</div>
							</div>

							<button
								type="button"
								aria-label="Send message to Conductor"
								disabled={loading || (!inputText.trim() && !pendingPdfText)}
								onclick={handleSend}
								class="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-black transition hover:bg-zinc-200 disabled:opacity-30"
							>
								➤
							</button>
						</div>
					</div>
				</div>
			</aside>
		{/if}
	</div>
</div>

<!-- 2-File GSTR-2B vs Purchase Register Reconciliation Modal -->
{#if reconOpen}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
		<div class="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141418] shadow-2xl">
			<div class="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
				<div>
					<h2 class="text-sm font-semibold text-white">2-File GSTR-2B vs Purchase Register Reconciliation</h2>
					<p class="text-[11px] text-zinc-400">Deterministic invoice-by-invoice matching by GSTIN + Invoice No.</p>
				</div>
				<div class="flex items-center gap-2">
					<button type="button" onclick={loadReconSample} class="rounded border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-white/10">
						Load Recon Sample
					</button>
					<button type="button" onclick={() => (reconOpen = false)} class="rounded px-2 py-1 text-sm text-zinc-400 hover:text-white">×</button>
				</div>
			</div>

			<div class="flex-1 space-y-4 overflow-y-auto p-5">
				<div class="grid gap-4 sm:grid-cols-2">
					<div class="space-y-1.5">
						<div class="flex items-center justify-between text-xs text-zinc-300">
							<span>1. Books Purchase Register (CSV / Excel / JSON)</span>
							<PdfUploader onExtracted={(txt) => (reconBooks = txt)} />
						</div>
						<textarea
							bind:value={reconBooks}
							rows="5"
							placeholder="GSTIN,InvoiceNo,Tax&#10;27AABCM1234F1Z5,INV-101,36000"
							class="w-full rounded-lg border border-white/10 bg-black/50 p-2.5 font-mono text-[11px] text-white placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
						></textarea>
					</div>
					<div class="space-y-1.5">
						<div class="flex items-center justify-between text-xs text-zinc-300">
							<span>2. GSTR-2B Portal File (JSON / CSV / Excel)</span>
							<PdfUploader onExtracted={(txt) => (recon2b = txt)} />
						</div>
						<textarea
							bind:value={recon2b}
							rows="5"
							placeholder="Paste GSTN GSTR-2B JSON or CSV..."
							class="w-full rounded-lg border border-white/10 bg-black/50 p-2.5 font-mono text-[11px] text-white placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
						></textarea>
					</div>
				</div>

				{#if reconError}
					<div class="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300">{reconError}</div>
				{/if}

				<div class="flex items-center gap-3">
					<button
						type="button"
						disabled={reconLoading}
						onclick={runTwoFileRecon}
						class="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
					>
						{reconLoading ? 'Matching invoices...' : 'Run Deterministic Recon'}
					</button>
					{#if reconResult}
						<button
							type="button"
							onclick={sendReconToConductor}
							class="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
						>
							Send Mismatches to Conductor →
						</button>
					{/if}
				</div>

				{#if reconResult}
					<div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
						<div class="rounded-lg border border-white/10 bg-black/40 p-3">
							<div class="text-[10px] text-zinc-400 uppercase">Matched ({reconResult.summary.matchedCount})</div>
							<div class="mt-1 text-sm font-semibold text-emerald-400">₹{reconResult.summary.matchedItc.toLocaleString('en-IN')}</div>
						</div>
						<div class="rounded-lg border border-white/10 bg-black/40 p-3">
							<div class="text-[10px] text-zinc-400 uppercase">Missing in 2B ({reconResult.summary.missingIn2bCount})</div>
							<div class="mt-1 text-sm font-semibold text-red-400">₹{reconResult.summary.missingIn2bItc.toLocaleString('en-IN')}</div>
						</div>
						<div class="rounded-lg border border-white/10 bg-black/40 p-3">
							<div class="text-[10px] text-zinc-400 uppercase">Only in 2B ({reconResult.summary.onlyIn2bCount})</div>
							<div class="mt-1 text-sm font-semibold text-amber-300">₹{reconResult.summary.onlyIn2bItc.toLocaleString('en-IN')}</div>
						</div>
						<div class="rounded-lg border border-white/10 bg-black/40 p-3">
							<div class="text-[10px] text-zinc-400 uppercase">Variances ({reconResult.summary.varianceCount})</div>
							<div class="mt-1 text-sm font-semibold text-indigo-300">₹{reconResult.summary.varianceDiff.toLocaleString('en-IN')}</div>
						</div>
					</div>

					<div class="max-h-56 overflow-auto rounded-xl border border-white/10">
						<table class="w-full text-left text-xs">
							<thead class="bg-black/60 text-zinc-400">
								<tr>
									<th class="px-3 py-2">GSTIN</th>
									<th class="px-3 py-2">Invoice</th>
									<th class="px-3 py-2">Books ITC</th>
									<th class="px-3 py-2">GSTR-2B</th>
									<th class="px-3 py-2">Diff</th>
									<th class="px-3 py-2">Status</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-white/5 text-zinc-200">
								{#each reconResult.rows as row}
									<tr>
										<td class="px-3 py-2 font-mono text-[11px]">{row.gstin || '—'}</td>
										<td class="px-3 py-2 font-mono text-[11px]">{row.invoiceNo}</td>
										<td class="px-3 py-2">₹{row.booksTax.toLocaleString('en-IN')}</td>
										<td class="px-3 py-2">₹{row.gstr2bTax.toLocaleString('en-IN')}</td>
										<td class="px-3 py-2">₹{row.diff.toLocaleString('en-IN')}</td>
										<td class="px-3 py-2">
											<span class="rounded px-1.5 py-0.5 text-[10px] uppercase {row.status === 'matched'
												? 'bg-emerald-500/15 text-emerald-300'
												: row.status === 'missing_in_2b'
													? 'bg-red-500/15 text-red-300'
													: 'bg-amber-500/15 text-amber-300'}">
												{row.status.replace(/_/g, ' ')}
											</span>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}

<style>
	.word-paper :global(h1) {
		font-size: 1.55em;
		font-weight: 700;
		margin: 0 0 0.6em;
		color: #ffffff;
	}
	.word-paper :global(h2) {
		font-size: 1.15em;
		font-weight: 600;
		margin: 1.1em 0 0.45em;
		color: #f4f4f5;
	}
	.word-paper :global(p) {
		margin: 0 0 0.55em;
		line-height: 1.7;
		color: #e4e4e7;
	}
	@media print {
		:global(nav),
		.no-print,
		aside {
			display: none !important;
		}
		.editor-shell,
		.doc-canvas,
		.paper-sheet {
			display: block !important;
			height: auto !important;
			overflow: visible !important;
			padding: 0 !important;
			margin: 0 !important;
			background: #ffffff !important;
			color: #000000 !important;
			border: none !important;
			box-shadow: none !important;
		}
		.word-paper :global(h1),
		.word-paper :global(h2),
		.word-paper :global(p),
		.word-paper :global(strong) {
			color: #111827 !important;
		}
	}
</style>
