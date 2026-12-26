<script lang="ts">
	import LedraWordEditor, {
		type EditorMessage,
		type WorkflowKind
	} from '$lib/components/editor/LedraWordEditor.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let parsedStructured = $derived.by(() => {
		if (!data.document.structuredData) return null;
		try {
			return JSON.parse(data.document.structuredData);
		} catch {
			return null;
		}
	});

	let initialCitations = $derived(
		Array.isArray(parsedStructured?.citations) ? parsedStructured.citations : []
	);
	let initialGstnJson = $derived(parsedStructured?.gstnJson || null);
	let initialFvuText = $derived(
		typeof parsedStructured?.fvuText === 'string' ? parsedStructured.fvuText : ''
	);
	let initialStructured = $derived(parsedStructured);

	let initialMessages: EditorMessage[] = $derived(
		data.messages.map((m) => {
			let thoughtSteps: string[] | undefined;
			let diffStats: EditorMessage['diffStats'];
			try {
				if (m.thoughtSteps) thoughtSteps = JSON.parse(m.thoughtSteps);
			} catch {
				// ignore
			}
			try {
				if (m.diffStats) diffStats = JSON.parse(m.diffStats);
			} catch {
				// ignore
			}
			return {
				id: m.id,
				role: m.role === 'agent' ? 'agent' : 'user',
				content: m.content,
				timestamp: new Date(m.createdAt).getTime(),
				attachmentName: m.attachmentName ?? undefined,
				thoughtSteps,
				diffStats
			};
		})
	);

	const subTypeByKind: Record<string, string[]> = {
		notice_reply: [
			'Section 143(1) Intimation',
			'Section 148 Reassessment',
			'GST ASMT-10',
			'Section 139(9) Defective Return',
			'Other'
		],
		gst_return: ['GSTR-3B', 'GSTR-1', 'GSTR-2B Recon'],
		tds_return: ['Form 24Q', 'Form 26Q', 'Form 27Q'],
		mis_memo: ['Monthly MIS Report', 'Cash Flow & Runway Memo', 'Working Capital Review'],
		form_3cd: []
	};
</script>

<svelte:head>
	<title>{data.document.title} — Ledra</title>
</svelte:head>

<LedraWordEditor
	documentId={data.document.id}
	workflowType={data.document.type as WorkflowKind}
	title={data.document.title}
	filename={data.document.filename}
	subType={data.document.subType || ''}
	status={data.document.status}
	isPinned={data.document.isPinned}
	clientId={data.document.clientId || ''}
	clients={data.clients}
	initialContent={data.document.content}
	initialHtml={data.document.htmlContent || ''}
	{initialMessages}
	{initialCitations}
	{initialGstnJson}
	{initialFvuText}
	{initialStructured}
	subTypeOptions={subTypeByKind[data.document.type] || []}
/>
