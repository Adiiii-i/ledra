<script lang="ts">
	import LedraWordEditor from '$lib/components/editor/LedraWordEditor.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const SAMPLE = `Apex Precision Components Pvt Ltd (PAN: AABCA9821K) — FY 2024-25 (AY 2025-26)
Revenue from Operations: ₹8,40,00,000 | Other Income: ₹12,50,000
Purchases & Raw Material Consumed: ₹4,95,00,000
Employee Benefit Expenses: ₹1,12,00,000 (PF/ESI ₹35,000 deposited 3 days late in Dec 2024)
Depreciation claimed (Books): ₹38,00,000 | WDV Plant & Machinery (15%): Opening ₹1,80,00,000, Additions >180 days ₹40,00,000
Related Party Payments u/s 40A(2)(b): Director Remuneration ₹48,00,000; Factory Rent to Director HUF ₹18,00,000
Unpaid Bonus u/s 43B as on 31-Mar-2025: ₹3,10,000 (paid 15-Oct-2025)
Contractor payments ₹24,00,000 — TDS u/s 194C not deducted on ₹2,50,000 invoice.`;
</script>

<svelte:head>
	<title>Form 3CD Tax Audit — Ledra</title>
</svelte:head>

<LedraWordEditor
	workflowType="form_3cd"
	title="Form 3CD Audit Report"
	filename="Form_3CD_Audit.docx"
	subType="Form 3CD"
	clientId={data.preselectedClientId || ''}
	clients={data.clients}
	initialContent="Form 3CD - Statement of Particulars&#10;&#10;Paste P&L statement / trial balance in Conductor (right) or attach a PDF to draft Part A, Part B (Clause 44, Sec 43B), and Part C."
	samplePrompt={SAMPLE}
	placeholderPrompt="Paste P&L / Trial Balance / ledger summary..."
/>
