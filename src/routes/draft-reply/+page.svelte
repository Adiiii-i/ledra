<script lang="ts">
	import LedraWordEditor from '$lib/components/editor/LedraWordEditor.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const SAMPLE = `DIN: ITBA/AST/S/143(1)/2025-26/1064829104(1)
PAN: AABCA1234F | Assessment Year: 2025-26 | Notice Date: 18-Nov-2025

Intimation u/s 143(1) of the Income-tax Act, 1961:
1. Disallowance u/s 36(1)(va) of ₹2,45,000 for alleged late deposit of Employee PF/ESI for Oct 2024 (bank NEFT debited on 14-Nov-2024).
2. Disallowance of Chapter VI-A deduction u/s 80G of ₹1,00,000 due to mismatch in Form 10BE ARN.
3. Short credit of TDS of ₹85,000 claimed under Schedule TDS-2.
Total proposed demand: ₹1,48,500.`;
</script>

<svelte:head>
	<title>ITD & GST Notice Reply — Ledra</title>
</svelte:head>

<LedraWordEditor
	workflowType="notice_reply"
	title="Notice Reply"
	filename="Reply_Sec143_1.docx"
	subType="Section 143(1) Intimation"
	subTypeOptions={[
		'Section 143(1) Intimation',
		'Section 148 Reassessment',
		'GST ASMT-10',
		'Section 139(9) Defective Return',
		'Other'
	]}
	clientId={data.preselectedClientId || ''}
	clients={data.clients}
	initialContent="Notice Reply Draft&#10;&#10;Paste your Income Tax or GST notice in Conductor (right) or attach a PDF to generate a formal statutory reply, then edit directly here."
	samplePrompt={SAMPLE}
	placeholderPrompt="Paste ITD/GST notice text or attach PDF..."
/>
