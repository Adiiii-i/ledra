<script lang="ts">
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const ACTION_LABELS: Record<string, string> = {
		'document.create': 'Created Document',
		'document.refine': 'AI Refined Document',
		'document.status': 'Updated Status',
		'document.delete': 'Deleted Document',
		'client.create': 'Added Client',
		'client.delete': 'Removed Client'
	};

	function formatTime(val: Date | string | number) {
		return new Date(val).toLocaleString('en-IN', {
			day: '2-digit',
			month: 'short',
			hour: '2-digit',
			minute: '2-digit'
		});
	}
</script>

<svelte:head>
	<title>Audit Logs & Usage — Ledra</title>
</svelte:head>

<div class="min-h-screen bg-[#0c0c10] px-4 pt-24 pb-16 sm:px-8">
	<div class="mx-auto max-w-5xl space-y-8">
		<div class="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
			<div>
				<a href="/dashboard" class="text-xs text-zinc-400 hover:text-white">← Back to Workspace</a>
				<h1 class="mt-2 text-3xl font-medium tracking-tight text-white">
					Activity & Compliance Audit Logs
				</h1>
				<p class="mt-1 text-sm text-zinc-400">
					Track AI draft usage quotas and every client or document change across your workspace.
				</p>
			</div>
		</div>

		<!-- Usage Cards -->
		<div class="grid gap-4 sm:grid-cols-3">
			<div class="rounded-xl border border-white/10 bg-[#14141a] p-5">
				<div class="text-xs font-medium text-zinc-400 uppercase">AI Drafts Today</div>
				<div class="mt-2 text-2xl font-semibold text-white">
					{data.usage.usedToday} <span class="text-sm font-normal text-zinc-500">/ {data.usage.dailyLimit}</span>
				</div>
			</div>
			<div class="rounded-xl border border-white/10 bg-[#14141a] p-5">
				<div class="text-xs font-medium text-zinc-400 uppercase">AI Drafts This Month</div>
				<div class="mt-2 text-2xl font-semibold text-indigo-300">{data.usage.usedThisMonth}</div>
			</div>
			<div class="rounded-xl border border-white/10 bg-[#14141a] p-5">
				<div class="text-xs font-medium text-zinc-400 uppercase">Account Tier</div>
				<div class="mt-2 text-2xl font-semibold text-emerald-400">
					{data.isGuest ? 'Access Code (25/day)' : 'Standard (100/day)'}
				</div>
			</div>
		</div>

		<!-- Audit Log Feed -->
		<div class="rounded-xl border border-white/10 bg-[#14141a]">
			<div class="border-b border-white/10 px-5 py-3.5 text-xs font-medium text-white">
				Recent Activity ({data.logs.length})
			</div>

			{#if data.logs.length === 0}
				<div class="px-6 py-12 text-center text-xs text-zinc-500">
					No activity recorded yet. Create a client or generate a draft to see audit logs here.
				</div>
			{:else}
				<div class="divide-y divide-white/5">
					{#each data.logs as log (log.id)}
						<div class="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center">
							<div class="min-w-0">
								<div class="flex flex-wrap items-center gap-2">
									<span class="rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-zinc-200">
										{ACTION_LABELS[log.action] || log.action}
									</span>
									{#if log.targetTitle}
										{#if log.targetType === 'document' && log.targetId && log.action !== 'document.delete'}
											<a href="/documents/{log.targetId}" class="truncate text-sm font-medium text-white hover:text-indigo-300">
												{log.targetTitle}
											</a>
										{:else}
											<span class="truncate text-sm font-medium text-white">{log.targetTitle}</span>
										{/if}
									{/if}
								</div>
								{#if log.details}
									<p class="mt-1 text-xs text-zinc-400">{log.details}</p>
								{/if}
							</div>
							<div class="shrink-0 text-right text-[11px] text-zinc-500">
								<div>{log.actorName}</div>
								<div>{formatTime(log.createdAt)}</div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</div>
