<script lang="ts">
	import { goto } from '$app/navigation';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let docs = $state(data.documents);
	let activeNav = $state<'all' | 'pinned' | 'drafts' | 'reviewed'>('all');
	let search = $state('');
	let creatingBlank = $state(false);

	const TEMPLATES = [
		{
			badge: 'GSTR-3B / 1',
			title: 'GST Return Draft',
			sub: 'ITC & 2B Recon',
			href: '/draft-gst',
			dot: 'bg-amber-400'
		},
		{
			badge: 'FORM 3CD',
			title: 'Tax Audit Report',
			sub: 'Clause 44 & 43B',
			href: '/draft-audit',
			dot: 'bg-sky-400'
		},
		{
			badge: 'ITD / GST',
			title: 'Notice Reply',
			sub: '143(1), 148, ASMT-10',
			href: '/draft-reply',
			dot: 'bg-indigo-400'
		},
		{
			badge: '24Q / 26Q',
			title: 'TDS & Payroll',
			sub: 'Challans & FVU',
			href: '/draft-tds',
			dot: 'bg-emerald-400'
		},
		{
			badge: 'ADVISORY',
			title: 'Client MIS Memo',
			sub: 'P&L & Cash Flow',
			href: '/draft-mis',
			dot: 'bg-violet-400'
		}
	];

	const TYPE_LABELS: Record<string, string> = {
		notice_reply: 'Notice Reply',
		form_3cd: 'Form 3CD',
		gst_return: 'GST Return',
		tds_return: 'TDS Return',
		mis_memo: 'MIS Memo'
	};

	let clientMap = $derived(new Map(data.clients.map((c) => [c.id, c.name])));

	let filteredDocs = $derived.by(() => {
		const q = search.trim().toLowerCase();
		return docs.filter((d) => {
			if (activeNav === 'pinned' && !d.isPinned) return false;
			if (activeNav === 'drafts' && d.status !== 'draft') return false;
			if (activeNav === 'reviewed' && d.status === 'draft') return false;
			if (q) {
				const clientName = (d.clientId && clientMap.get(d.clientId)) || '';
				const hay = `${d.title} ${d.filename} ${d.subType || ''} ${clientName}`.toLowerCase();
				if (!hay.includes(q)) return false;
			}
			return true;
		});
	});

	let recentSidebarDocs = $derived(docs.slice(0, 10));
	let pinnedCount = $derived(docs.filter((d) => d.isPinned).length);
	let reviewedCount = $derived(docs.filter((d) => d.status !== 'draft').length);

	function relativeTime(val: Date | string | number): string {
		const ms = Date.now() - new Date(val).getTime();
		const mins = Math.max(1, Math.floor(ms / 60000));
		if (mins < 60) return `${mins}m ago`;
		const hrs = Math.floor(mins / 60);
		if (hrs < 24) return `${hrs}h ago`;
		const days = Math.floor(hrs / 24);
		return `${days}d ago`;
	}

	async function createBlankDoc() {
		if (creatingBlank) return;
		creatingBlank = true;
		try {
			const res = await fetch('/api/documents', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					type: 'notice_reply',
					title: 'Untitled Compliance Document',
					filename: 'Untitled.docx',
					content:
						'Untitled Compliance Document\n\nStart typing or ask Conductor on the right to draft.'
				})
			});
			const payload = await res.json();
			if (res.ok && payload.id) {
				await goto(`/documents/${payload.id}`);
			}
		} finally {
			creatingBlank = false;
		}
	}

	async function togglePin(e: MouseEvent, docId: string, currentPinned: boolean) {
		e.preventDefault();
		e.stopPropagation();
		const res = await fetch(`/api/documents/${docId}`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ isPinned: !currentPinned })
		});
		if (res.ok) {
			docs = docs.map((d) => (d.id === docId ? { ...d, isPinned: !currentPinned } : d));
		}
	}

	async function deleteDoc(e: MouseEvent, docId: string) {
		e.preventDefault();
		e.stopPropagation();
		if (!confirm('Delete this document?')) return;
		const res = await fetch(`/api/documents/${docId}`, { method: 'DELETE' });
		if (res.ok) {
			docs = docs.filter((d) => d.id !== docId);
		}
	}
</script>

<svelte:head>
	<title>Workspace — Ledra</title>
</svelte:head>

<div class="flex min-h-screen bg-[#0c0c10] pt-[57px] text-zinc-200">
	<!-- Left Workspace Sidebar -->
	<aside class="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#111116] p-4 md:flex">
		<button
			type="button"
			onclick={createBlankDoc}
			disabled={creatingBlank}
			class="flex w-full items-center justify-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-black transition hover:bg-zinc-200 disabled:opacity-60"
		>
			<span>+</span>
			<span>{creatingBlank ? 'Creating...' : 'New Blank Document'}</span>
		</button>

		<div class="mt-6 px-2 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
			Workspace
		</div>
		<nav class="mt-1.5 space-y-0.5 text-xs">
			<button
				type="button"
				onclick={() => (activeNav = 'all')}
				class="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition {activeNav === 'all'
					? 'bg-white/10 font-medium text-white'
					: 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'}"
			>
				<span>All Documents</span>
				<span class="text-[11px] text-zinc-500">{docs.length}</span>
			</button>
			<button
				type="button"
				onclick={() => (activeNav = 'pinned')}
				class="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition {activeNav === 'pinned'
					? 'bg-white/10 font-medium text-white'
					: 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'}"
			>
				<span>★ Pinned</span>
				<span class="text-[11px] text-zinc-500">{pinnedCount}</span>
			</button>
			<button
				type="button"
				onclick={() => (activeNav = 'drafts')}
				class="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition {activeNav === 'drafts'
					? 'bg-white/10 font-medium text-white'
					: 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'}"
			>
				<span>Drafts</span>
				<span class="text-[11px] text-zinc-500">{docs.length - reviewedCount}</span>
			</button>
			<button
				type="button"
				onclick={() => (activeNav = 'reviewed')}
				class="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition {activeNav === 'reviewed'
					? 'bg-white/10 font-medium text-white'
					: 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'}"
			>
				<span>Reviewed / Filed</span>
				<span class="text-[11px] text-zinc-500">{reviewedCount}</span>
			</button>
			<a
				href="/clients"
				class="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-zinc-400 transition hover:bg-white/5 hover:text-white"
			>
				<span>Clients</span>
				<span class="text-[11px] text-zinc-500">{data.clients.length}</span>
			</a>
			<a
				href="/team"
				class="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-zinc-400 transition hover:bg-white/5 hover:text-white"
			>
				<span>Team & RBAC</span>
				<span class="text-[11px] text-zinc-500">→</span>
			</a>
		</nav>

		<div class="mt-6 flex items-center justify-between px-2">
			<span class="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
				Recent Docs
			</span>
			<span class="text-[10px] text-zinc-600">{recentSidebarDocs.length}</span>
		</div>

		<div class="mt-1.5 flex-1 space-y-0.5 overflow-y-auto pr-1">
			{#if recentSidebarDocs.length === 0}
				<p class="px-2.5 py-2 text-[11px] text-zinc-600">No recent documents yet.</p>
			{:else}
				{#each recentSidebarDocs as doc (doc.id)}
					<a
						href="/documents/{doc.id}"
						class="group flex items-start justify-between gap-2 rounded-lg px-2.5 py-2 transition hover:bg-white/5"
					>
						<div class="min-w-0 flex-1">
							<div class="truncate text-xs font-medium text-zinc-200 group-hover:text-white">
								{doc.title}
							</div>
							<div class="truncate text-[10px] text-zinc-500">
								{TYPE_LABELS[doc.type] || doc.type} · {relativeTime(doc.updatedAt)}
							</div>
						</div>
						<div class="flex shrink-0 items-center gap-1 opacity-0 transition group-hover:opacity-100">
							<button
								type="button"
								onclick={(e) => togglePin(e, doc.id, doc.isPinned)}
								class="text-xs {doc.isPinned ? 'text-amber-400' : 'text-zinc-500 hover:text-amber-400'}"
								title={doc.isPinned ? 'Unpin' : 'Pin'}
							>
								{doc.isPinned ? '★' : '☆'}
							</button>
							<button
								type="button"
								onclick={(e) => deleteDoc(e, doc.id)}
								class="text-xs text-zinc-500 hover:text-red-400"
								title="Delete"
							>
								×
							</button>
						</div>
					</a>
				{/each}
			{/if}
		</div>

		<div class="mt-4 space-y-2 border-t border-white/10 pt-3 text-[11px] text-zinc-400">
			<div class="flex items-center justify-between">
				<span>Daily AI Quota</span>
				<span class="font-medium text-zinc-200">
					{data.usage.usedToday} / {data.usage.dailyLimit}
				</span>
			</div>
			<div class="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
				<div
					class="h-full rounded-full bg-emerald-400 transition-all"
					style="width: {Math.min(100, Math.round((data.usage.usedToday / data.usage.dailyLimit) * 100))}%"
				></div>
			</div>
			<a href="/activity" class="block pt-1 text-[11px] text-zinc-400 hover:text-white">
				View Audit Logs →
			</a>
		</div>
	</aside>

	<!-- Main Workspace Area -->
	<main class="flex-1 overflow-y-auto px-4 py-5 sm:px-8 sm:py-7">
		<div class="mx-auto max-w-6xl space-y-6 sm:space-y-8">
			<!-- Header + Search -->
			<div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
				<div>
					<h1 class="text-xl font-medium tracking-tight text-white sm:text-2xl">
						{data.user ? `${data.user.name}'s Workspace` : 'Ledra CA Workspace'}
					</h1>
					<p class="mt-0.5 text-xs text-zinc-400">
						Start a compliance draft in the MS Word editor or resume a client file.
					</p>
				</div>

				<div class="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:gap-2.5">
					<div class="flex flex-1 items-center gap-2 rounded-lg border border-white/10 bg-[#14141a] px-3 py-2 focus-within:border-indigo-500/60 sm:flex-none">
						<svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4 shrink-0 text-zinc-500">
							<path
								fill-rule="evenodd"
								d="M9 3.5a5.5 5.5 0 1 0 3.546 9.71l3.122 3.122a.75.75 0 1 0 1.06-1.06l-3.122-3.122A5.5 5.5 0 0 0 9 3.5ZM5 9a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z"
								clip-rule="evenodd"
							/>
						</svg>
						<input
							type="text"
							bind:value={search}
							placeholder="Search documents or clients..."
							class="w-full min-w-0 bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none sm:w-64"
						/>
					</div>
					<a
						href="/clients"
						class="shrink-0 whitespace-nowrap rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 md:hidden"
					>
						Clients ({data.clients.length})
					</a>
				</div>
			</div>

			<!-- Mobile Quick Quota Strip -->
			<div class="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#14141a] px-3.5 py-2.5 text-[11px] text-zinc-400 md:hidden">
				<span>Daily AI Quota: <strong class="text-zinc-200">{data.usage.usedToday}/{data.usage.dailyLimit}</strong></span>
				<div class="flex items-center gap-3">
					<a href="/team" class="text-zinc-300 hover:text-white">Team</a>
					<a href="/activity" class="text-zinc-300 hover:text-white">Logs</a>
				</div>
			</div>

			<!-- Quick Start: 5 CA AI Workspaces -->
			<section>
				<div class="mb-3 flex items-center justify-between">
					<h2 class="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
						Start a New AI Draft
					</h2>
					<button
						type="button"
						onclick={createBlankDoc}
						disabled={creatingBlank}
						class="text-xs text-zinc-400 hover:text-white"
					>
						+ Open Blank Word Doc
					</button>
				</div>

				<div class="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-5">
					{#each TEMPLATES as tpl}
						<a
							href={tpl.href}
							class="group flex flex-col justify-between rounded-xl border border-white/10 bg-[#14141a] p-3 transition hover:border-white/25 hover:bg-[#191922] sm:p-4"
						>
							<div>
								<div class="flex items-center justify-between">
									<span class="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
										{tpl.badge}
									</span>
									<span class="h-2 w-2 rounded-full {tpl.dot}"></span>
								</div>
								<div class="mt-2.5 text-sm font-medium text-white group-hover:text-indigo-300">
									{tpl.title}
								</div>
								<div class="mt-0.5 text-xs text-zinc-500">{tpl.sub}</div>
							</div>
							<div class="mt-4 text-[11px] font-medium text-zinc-400 group-hover:text-white">
								Open editor →
							</div>
						</a>
					{/each}
				</div>
			</section>

			<!-- Documents Table -->
			<section class="rounded-xl border border-white/10 bg-[#14141a]">
				<div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
					<div class="flex items-center gap-2 text-xs font-medium text-white">
						<span>
							{activeNav === 'all'
								? 'All Documents'
								: activeNav === 'pinned'
									? 'Pinned Documents'
									: activeNav === 'drafts'
										? 'Drafts'
										: 'Reviewed & Filed'}
						</span>
						<span class="rounded bg-white/5 px-2 py-0.5 text-[11px] text-zinc-400">
							{filteredDocs.length}
						</span>
					</div>

					<div class="flex gap-1 text-[11px] md:hidden">
						{#each [['all', 'All'], ['pinned', 'Pinned'], ['drafts', 'Drafts'], ['reviewed', 'Reviewed']] as [key, label]}
							<button
								type="button"
								onclick={() => (activeNav = key as typeof activeNav)}
								class="rounded px-2 py-1 {activeNav === key ? 'bg-white text-black font-medium' : 'text-zinc-400'}"
							>
								{label}
							</button>
						{/each}
					</div>
				</div>

				{#if filteredDocs.length === 0}
					<div class="px-6 py-14 text-center">
						<p class="text-sm text-zinc-300">No documents found</p>
						<p class="mt-1 text-xs text-zinc-500">
							Pick any compliance tool above to draft and save your first document.
						</p>
					</div>
				{:else}
					<div class="divide-y divide-white/5">
						{#each filteredDocs as doc (doc.id)}
							<div class="flex flex-col justify-between gap-3 px-5 py-3.5 transition hover:bg-white/[0.02] sm:flex-row sm:items-center">
								<div class="min-w-0 flex-1">
									<div class="flex flex-wrap items-center gap-2">
										<a
											href="/documents/{doc.id}"
											class="truncate text-sm font-medium text-white hover:text-indigo-300"
										>
											{doc.title}
										</a>
										<span class="rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-zinc-300">
											{TYPE_LABELS[doc.type] || doc.type}
										</span>
										<span
											class="rounded px-2 py-0.5 text-[10px] font-medium uppercase {doc.status === 'filed'
												? 'bg-emerald-500/15 text-emerald-300'
												: doc.status === 'reviewed'
													? 'bg-indigo-500/15 text-indigo-300'
													: 'bg-zinc-800 text-zinc-400'}"
										>
											{doc.status}
										</span>
									</div>
									<div class="mt-1 flex flex-wrap gap-3 text-xs text-zinc-500">
										<span>{doc.filename}</span>
										{#if doc.clientId && clientMap.get(doc.clientId)}
											<span class="text-zinc-400">Client: {clientMap.get(doc.clientId)}</span>
										{/if}
										<span>{doc.wordCount} words</span>
										<span>Updated {relativeTime(doc.updatedAt)}</span>
									</div>
								</div>

								<div class="flex shrink-0 items-center gap-2">
									<button
										type="button"
										onclick={(e) => togglePin(e, doc.id, doc.isPinned)}
										class="rounded-md border border-white/10 px-2.5 py-1.5 text-xs transition hover:bg-white/5 {doc.isPinned
											? 'text-amber-400'
											: 'text-zinc-400'}"
										title={doc.isPinned ? 'Unpin' : 'Pin'}
									>
										{doc.isPinned ? '★' : '☆'}
									</button>
									<a
										href="/documents/{doc.id}"
										class="rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
									>
										Open Editor
									</a>
									<button
										type="button"
										onclick={(e) => deleteDoc(e, doc.id)}
										class="rounded-md border border-red-500/20 px-2.5 py-1.5 text-xs text-red-400 transition hover:bg-red-500/10"
									>
										Delete
									</button>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</section>
		</div>
	</main>
</div>
