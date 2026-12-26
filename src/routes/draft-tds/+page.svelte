<script lang="ts">
	import LedraWordEditor from '$lib/components/editor/LedraWordEditor.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const SAMPLE = `TAN: MUMA12345B | Vendor Payments Q3 FY 2025-26:
1. Apex Logistics Pvt Ltd (PAN: AABCA9988K) - Sec 194C - Gross ₹6,50,000 - TDS @2% = ₹13,000
2. Rao & Associates (PAN: AABFR4421M) - Sec 194J - Gross ₹4,00,000 - TDS @10% = ₹40,000
3. Metro Office Spaces (PAN: AAACM1122P) - Sec 194I(b) Rent - Gross ₹9,00,000 - TDS @10% = ₹90,000
4. Consultant Vikram (PAN missing/inoperative) - Sec 194J - Gross ₹1,00,000 - TDS ₹10,000 (Flag Sec 206AA)
Challans Deposited: Challan #281 (07-Nov): ₹13,000; Challan #281 (07-Dec): ₹70,000; Balance ₹70,000 due 07-Jan.`;
</script>

<svelte:head>
	<title>TDS Returns & Payroll — Ledra</title>
</svelte:head>

<LedraWordEditor
	workflowType="tds_return"
	title="TDS Return Working"
	filename="Form_26Q_Q3.docx"
	subType="Form 26Q"
	subTypeOptions={['Form 24Q', 'Form 26Q', 'Form 27Q']}
	clientId={data.preselectedClientId || ''}
	clients={data.clients}
	initialContent="TDS Return & Challan Reconciliation&#10;&#10;Paste payroll, vendor payment ledger, or challan summary in Conductor (right) to compute section-wise TDS and FVU readiness checks."
	samplePrompt={SAMPLE}
	placeholderPrompt="Paste payroll / deductee & challan data..."
/>
