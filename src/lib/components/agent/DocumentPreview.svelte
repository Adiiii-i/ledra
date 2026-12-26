<script lang="ts">
	import { diffLines } from 'diff';

	let {
		draftText = '',
		previousDraftText = '',
		filename = 'Reply.docx',
		citations = [],
		isActive = false,
	}: {
		draftText: string;
		previousDraftText: string;
		filename: string;
		citations: { text: string; confidence: 'high' | 'medium' | 'low' }[];
		isActive: boolean;
	} = $props();

	type DiffLine = {
		text: string;
		type: 'added' | 'removed' | 'unchanged';
	};

	let diffResult: DiffLine[] = $derived.by(() => {
		if (!draftText) return [];
		if (!previousDraftText || previousDraftText === draftText) {
			// No previous draft — show all as unchanged
			return draftText.split('\n').map((line) => ({
				text: line,
				type: 'unchanged' as const,
			}));
		}

		const changes = diffLines(previousDraftText, draftText);
		const lines: DiffLine[] = [];

		for (const change of changes) {
			const changeLines = change.value.split('\n');
			// Remove trailing empty string from split
			if (changeLines[changeLines.length - 1] === '') changeLines.pop();

			for (const line of changeLines) {
				if (change.added) {
					lines.push({ text: line, type: 'added' });
				} else if (change.removed) {
					lines.push({ text: line, type: 'removed' });
				} else {
					lines.push({ text: line, type: 'unchanged' });
				}
			}
		}

		return lines;
	});

	let docContainer: HTMLDivElement;
</script>

<div class="doc-preview">
	<!-- Document header -->
	<div class="doc-header">
		<div class="doc-title-section">
			<svg width="14" height="14" viewBox="0 0 24 24" fill="#3b82f6">
				<path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"/>
			</svg>
			<span class="doc-filename">{filename}</span>
		</div>
		{#if isActive}
			<div class="status-active">
				<span class="status-dot"></span>
				AI Drafting Active
			</div>
		{/if}
	</div>

	<!-- Document content -->
	<div class="doc-content" bind:this={docContainer}>
		{#if draftText}
			<div class="doc-body">
				{#each diffResult as line}
					{#if line.type === 'added'}
						<div class="line line-added">
							<div class="line-border"></div>
							<span>{line.text || '\u00A0'}</span>
						</div>
					{:else if line.type === 'removed'}
						<div class="line line-removed">
							<span>{line.text || '\u00A0'}</span>
						</div>
					{:else}
						<div class="line">
							<span>{line.text || '\u00A0'}</span>
						</div>
					{/if}
				{/each}
			</div>
		{:else}
			<div class="empty-state">
				<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">
					<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
					<polyline points="14 2 14 8 20 8"/>
					<line x1="16" y1="13" x2="8" y2="13"/>
					<line x1="16" y1="17" x2="8" y2="17"/>
					<polyline points="10 9 9 9 8 9"/>
				</svg>
				<p>Send a message to start drafting</p>
				<span>Your document preview will appear here</span>
			</div>
		{/if}
	</div>

	<!-- Citations -->
	{#if citations.length > 0}
		<div class="citations-section">
			<h4>Citations used</h4>
			<div class="citations-list">
				{#each citations as c}
					<div class="citation-item">
						<span class="citation-text">{c.text}</span>
						{#if c.confidence !== 'high'}
							<span class="warn-badge">⚠ Verify</span>
						{/if}
					</div>
				{/each}
			</div>
		</div>
	{/if}
</div>

<style>
	.doc-preview {
		display: flex;
		flex-direction: column;
		height: 100%;
		background: var(--color-surface);
	}

	.doc-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 12px 20px;
		border-bottom: 1px solid var(--color-border);
		background: var(--color-surface-raised);
	}

	.doc-title-section {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.doc-filename {
		font-size: 13px;
		color: var(--color-text-muted);
		font-weight: 400;
	}

	.status-active {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		font-weight: 500;
		color: var(--color-indigo-400);
	}

	.status-dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--color-indigo-400);
		animation: pulse 2s ease-in-out infinite;
	}

	@keyframes pulse {
		0%, 100% { opacity: 1; }
		50% { opacity: 0.4; }
	}

	.doc-content {
		flex: 1;
		overflow-y: auto;
		padding: 24px;
		scrollbar-width: none;
	}
	.doc-content::-webkit-scrollbar { display: none; }

	.doc-body {
		font-family: 'SF Mono', 'Fira Code', 'Cascadia Code', Menlo, monospace;
		font-size: 12.5px;
		line-height: 1.75;
		color: var(--color-text-secondary);
	}

	.line {
		padding: 1px 8px;
		min-height: 1.75em;
	}

	.line-added {
		background: rgba(46, 160, 67, 0.12);
		position: relative;
		padding-left: 14px;
	}

	.line-border {
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		width: 3px;
		background: #2ea043;
		border-radius: 0 2px 2px 0;
	}

	.line-removed {
		background: rgba(248, 81, 73, 0.08);
		text-decoration: line-through;
		color: var(--color-text-muted);
		opacity: 0.6;
	}

	/* Empty state */
	.empty-state {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		height: 100%;
		color: var(--color-text-muted);
		text-align: center;
		gap: 12px;
		padding-bottom: 60px;
	}
	.empty-state p {
		font-size: 15px;
		color: var(--color-text-muted);
		margin: 0;
	}
	.empty-state span {
		font-size: 12px;
		color: var(--color-text-muted);
	}

	/* Citations */
	.citations-section {
		border-top: 1px solid var(--color-border);
		padding: 16px 20px;
		max-height: 180px;
		overflow-y: auto;
	}

	.citations-section h4 {
		font-size: 11px;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--color-text-muted);
		margin: 0 0 10px;
		font-weight: 500;
	}

	.citations-list {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.citation-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 8px 12px;
		background: var(--color-surface-raised);
		border: 1px solid var(--color-border-subtle);
		border-radius: 6px;
		font-size: 12px;
	}

	.citation-text {
		color: var(--color-text-secondary);
	}

	.warn-badge {
		font-size: 10px;
		color: #fbbf24;
		white-space: nowrap;
	}
</style>
