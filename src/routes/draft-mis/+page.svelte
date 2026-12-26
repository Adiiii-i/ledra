<script lang="ts">
	import LedraWordEditor from '$lib/components/editor/LedraWordEditor.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const SAMPLE = `Client: Nimbus SaaS Technologies Pvt Ltd
Nov 2026 P&L & Cash Flow Snapshot (INR Lakhs):
Revenue from Operations: ₹84.5L (Oct: ₹76.0L)
COGS / Cloud Infra: ₹19.2L (Oct: ₹18.5L)
Employee Payroll: ₹38.0L
Sales & Marketing: ₹12.5L
G&A + Office Rent: ₹7.8L
Cash & Bank Balance (30-Nov): ₹112.0L
Accounts Receivable (>60 days overdue): ₹21.4L (Oct: ₹12.0L)
Accounts Payable: ₹9.6L
Upcoming GST + TDS Statutory Outflow (20-Dec): ₹11.2L`;
</script>

<svelte:head>
	<title>Client MIS & Memos — Ledra</title>
</svelte:head>

<LedraWordEditor
	workflowType="mis_memo"
	title="Client MIS Memo"
	filename="Monthly_MIS_Report.docx"
	subType="Monthly MIS Report"
	subTypeOptions={['Monthly MIS Report', 'Cash Flow & Runway Memo', 'Working Capital Review']}
	clientId={data.preselectedClientId || ''}
	clients={data.clients}
	initialContent="Monthly MIS & Advisory Memo&#10;&#10;Paste monthly P&L, cash balances, and AR/AP aging in Conductor (right) to generate a client-ready MIS memo."
	samplePrompt={SAMPLE}
	placeholderPrompt="Paste monthly P&L, cash flow, or trial balance..."
/>
