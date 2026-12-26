<script lang="ts">
	import LedraWordEditor from '$lib/components/editor/LedraWordEditor.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const SAMPLE = `GSTIN: 27AABCA1234F1Z5 | Period: Nov 2026
Outward Intra-state B2B Sales: Taxable ₹36,00,000 | CGST 9% ₹3,24,000 | SGST 9% ₹3,24,000
Outward Inter-state B2B Sales: Taxable ₹22,50,000 | IGST 18% ₹4,05,000
Zero-rated Export (LUT): ₹8,00,000
Inward ITC:
- Raw Material (in GSTR-2B): IGST ₹2,70,000
- Office Rent & SaaS (in GSTR-2B): CGST ₹54,000 | SGST ₹54,000
- SUV Car for Director (Blocked u/s 17(5)): CGST ₹1,40,000 | SGST ₹1,40,000
- Legal Advocate Fees (RCM u/s 9(3)): ₹1,50,000 (IGST 18% = ₹27,000)
- Kiran Enterprises Invoice #KE-409: Books ITC ₹62,000 missing in GSTR-2B.`;
</script>

<svelte:head>
	<title>GST Return Drafting — Ledra</title>
</svelte:head>

<LedraWordEditor
	workflowType="gst_return"
	title="GST Return Draft"
	filename="GSTR_3B_Draft.docx"
	subType="GSTR-3B"
	subTypeOptions={['GSTR-3B', 'GSTR-1', 'GSTR-2B Recon']}
	clientId={data.preselectedClientId || ''}
	clients={data.clients}
	initialContent="GSTR-3B / GSTR-1 Working Draft&#10;&#10;Paste sales & purchase registers or attach a GST PDF in Conductor (right) to compute tax liability, eligible ITC, and Section 17(5) flags."
	samplePrompt={SAMPLE}
	placeholderPrompt="Paste sales/purchase register or attach GST PDF..."
/>
